// Lokal lagring under én nøgle. Ødelagte data giver en frisk start uden fejl.
import { DISHES, MAX_MIN, MAX_NAME, isValidOvenTemp, parseTime, type Dish } from './plan';

export const STORAGE_KEY = 'juleaftensplanen:v1';
/** Højst så mange egne retter og gæster; UI'en håndhæver samme grænse, så intet tabes ved genindlæsning. */
export const MAX_ITEMS = 100;

export interface StoredGuest {
  id: string;
  name: string;
  arrival: string; // 'HH:MM'
}

/** Hæves, når stegetider eller råd rettes, så en gæst med en ældre gemt plan får besked. Planer uden feltet er ældre. */
export const RULES_VERSION = 2;

export interface AppState {
  selected: string[];
  custom: Dish[];
  eatAt: string; // 'HH:MM'
  guests: StoredGuest[];
  checked: string[];
  people: number;
  /** Den udgave af reglerne, gæsten har set planen med. */
  rules: number;
}

export const DEFAULT_STATE: AppState = {
  selected: [],
  custom: [],
  eatAt: '18:00',
  guests: [],
  checked: [],
  people: 6,
  rules: RULES_VERSION,
};

/** En gemt plan med retter fra før de seneste rettelser. */
export function isOldPlan(s: AppState): boolean {
  return s.rules < RULES_VERSION && s.selected.length + s.custom.length > 0;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isMin = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_MIN;
const isTime = (v: unknown): v is string => {
  if (!isStr(v)) return false;
  try {
    parseTime(v);
    return true;
  } catch {
    return false;
  }
};

function toDish(v: unknown): Dish | null {
  if (!isObj(v)) return null;
  const { id, name, prepMin, cookMin, ovenTempC } = v;
  // ovenTempC gemmes altid (null = ingen ovn). Mangler den, er data ødelagt, og vi gætter ikke:
  // en ovnret gjort til en ret uden ovn ville skjule en ovnkonflikt. Retten kasseres i stedet.
  if (ovenTempC === undefined) return null;
  // restMin er 0 som standard (SPEC), så en gemt ret uden hviletid ikke kasseres.
  const restMin = v.restMin === undefined ? 0 : v.restMin;
  if (!isStr(id) || id.length === 0 || id.length > 100) return null;
  if (!isStr(name) || name.trim().length === 0 || name.length > MAX_NAME) return null;
  if (!isMin(prepMin) || !isMin(cookMin) || !isMin(restMin) || prepMin + cookMin === 0) return null;
  if (ovenTempC !== null && !(typeof ovenTempC === 'number' && isValidOvenTemp(ovenTempC))) return null;
  return { id, name, prepMin, cookMin, restMin, ovenTempC };
}

/** Sammenligningsnøgle for gæstenavne: to gæster må ikke have samme navn. */
export function guestKey(name: string): string {
  return name.trim().toLocaleLowerCase('da-DK');
}

export function parseState(raw: string | null): AppState {
  if (raw === null) return DEFAULT_STATE;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return DEFAULT_STATE;
  }
  if (!isObj(v)) return DEFAULT_STATE;
  const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
  // Id'er skal være unikke og må ikke ramme et katalog-id; navne på gæster skal være unikke.
  const usedIds = new Set(DISHES.map((d) => d.id));
  const custom = arr(v.custom)
    .map((x) => toDish(x))
    .filter((d): d is Dish => d !== null && !usedIds.has(d.id) && (usedIds.add(d.id), true))
    .slice(0, MAX_ITEMS);
  const guestIds = new Set<string>();
  const guestNames = new Set<string>();
  const guests = arr(v.guests)
    .filter(
      (g): g is StoredGuest =>
        isObj(g) && isStr(g.id) && g.id.length > 0 && g.id.length <= 100 && isStr(g.name) && g.name.trim().length > 0 && g.name.length <= MAX_NAME && isTime(g.arrival),
    )
    .filter((g) => {
      const key = guestKey(g.name);
      if (guestIds.has(g.id) || guestNames.has(key)) return false;
      guestIds.add(g.id);
      guestNames.add(key);
      return true;
    })
    .map((g) => ({ id: g.id, name: g.name, arrival: g.arrival }))
    .slice(0, MAX_ITEMS);
  const people = typeof v.people === 'number' && Number.isInteger(v.people) && v.people >= 1 && v.people <= 50 ? v.people : DEFAULT_STATE.people;
  return {
    // Kun valg, der peger på en kendt ret; en kasseret egen ret efterlader intet hængende valg.
    selected: [...new Set(arr(v.selected).filter(isStr))].filter((id) => DISHES.some((d) => d.id === id) || custom.some((d) => d.id === id)),
    custom,
    eatAt: isTime(v.eatAt) ? v.eatAt : DEFAULT_STATE.eatAt,
    guests,
    checked: [...new Set(arr(v.checked).filter(isStr))],
    people,
    rules: typeof v.rules === 'number' && Number.isInteger(v.rules) && v.rules >= 0 ? v.rules : 0,
  };
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined): AppState {
  try {
    return parseState(storage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(storage: Pick<Storage, 'setItem'> | undefined, s: AppState): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Fuld eller blokeret lagring: planen virker stadig, den bliver bare ikke gemt.
  }
}
