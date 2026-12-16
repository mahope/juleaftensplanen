// Ren logik for Juleaftensplanen (SPEC.md afsnit 1). Ingen React, DOM eller localStorage.
import { CHECKLIST, DISHES, type ChecklistItem, type Dish } from './dishes';

export { CHECKLIST, DISHES };
export type { ChecklistItem, Dish };

export interface Guest {
  name: string;
  arrivalMin: number;
}

/**
 * reheat: genopvarmning i ovnen lige før servering. hold: en færdig ret holdes varm under folie, til den skal
 * serveres (eller genopvarmes).
 */
export type TaskKind = 'prep' | 'cook' | 'rest' | 'reheat' | 'hold';

/** Passive trin (hvile og varmholdelse) har ingen ansvarlig. */
export function isPassive(kind: TaskKind): boolean {
  return kind === 'rest' || kind === 'hold';
}

export interface Task {
  id: string;
  dishId: string;
  dishName: string;
  kind: TaskKind;
  startMin: number;
  endMin: number;
  ovenTempC: number | null;
  assignee: string | null;
}

export interface Move {
  dishId: string;
  dishName: string;
  shiftMin: number;
  reason: string;
  /** Den ret, der optager ovnen, og dens temperatur (til oversat visning). */
  otherDishName: string;
  /** Alle retter, der skubbede retten tidligere, i den rækkefølge de blev mødt. */
  blockers: { name: string; tempC: number }[];
  otherTempC: number;
  tempC: number;
  /** Hvornår retten er helt færdig (tilberedning og hvile), før den skal serveres. */
  doneMin: number;
  /** Minutter fra retten er færdig, til der skal spises. */
  waitMin: number;
  /** Genopvarmning i ovnen lige før servering. null, hvis ventetiden er kort, eller ovnen ikke er fri. */
  reheat: { startMin: number; endMin: number } | null;
}

export interface Plan {
  tasks: Task[];
  moves: Move[];
}

export const MAX_MIN = 600;
export const MAX_NAME = 80;
export const DEFAULT_BASE_PEOPLE = 6;
/** Længste tid, en færdig ret må vente før servering, uden at den genopvarmes eller holdes varm som eget trin. */
export const MAX_WAIT_MIN = 45;
/** Genopvarmning i ovnen varer så længe (dog aldrig længere end retten selv er i ovnen). */
export const REHEAT_MIN = 15;

export function parseTime(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) throw new RangeError(`Ugyldigt klokkeslæt: ${hhmm}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new RangeError(`Ugyldigt klokkeslæt: ${hhmm}`);
  return h * 60 + min;
}

/** Minutter fra midnat juleaften til 'HH:MM'. Negative tal er dagen før. */
export function formatTime(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function checkMinutes(label: string, n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > MAX_MIN) {
    throw new RangeError(`${label} skal være et helt antal minutter fra 0 til ${MAX_MIN}`);
  }
}

export function isValidOvenTemp(t: number): boolean {
  return Number.isInteger(t) && t >= 50 && t <= 300;
}

let customCounter = 0;

export function createCustomDish(input: {
  name: string;
  prepMin: number;
  cookMin: number;
  restMin?: number;
  ovenTempC: number | null;
}): Dish {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length === 0) throw new RangeError('Navnet må ikke være tomt');
  if (name.length > MAX_NAME) throw new RangeError(`Navnet må højst være ${MAX_NAME} tegn`);
  const restMin = input.restMin ?? 0;
  checkMinutes('Forberedelse', input.prepMin);
  checkMinutes('Tilberedning', input.cookMin);
  checkMinutes('Hviletid', restMin);
  if (input.prepMin + input.cookMin === 0) throw new RangeError('Forberedelse og tilberedning kan ikke begge være 0');
  if (input.ovenTempC !== null && !isValidOvenTemp(input.ovenTempC)) {
    throw new RangeError('Ovntemperaturen skal være et helt tal fra 50 til 300 °C');
  }
  customCounter += 1;
  const id = `egen-${Date.now().toString(36)}-${customCounter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  return { id, name, prepMin: input.prepMin, cookMin: input.cookMin, restMin, ovenTempC: input.ovenTempC };
}

/** T1-3: tilberedningstid for en steg ved et givet antal personer. */
export function scaledCookMin(d: Dish, people: number | undefined): number {
  if (!d.scalesWithPeople || people === undefined || !(people > 0)) return d.cookMin;
  const base = d.basePeople ?? DEFAULT_BASE_PEOPLE;
  return Math.round(d.cookMin * Math.sqrt(people / base));
}

/** T1-3: vist mængde skaleret med people / basePeople. */
export function scaledAmount(d: Dish, people: number | undefined): number | null {
  if (!d.amount) return null;
  const base = d.basePeople ?? DEFAULT_BASE_PEOPLE;
  const factor = people !== undefined && people > 0 ? people / base : 1;
  return Math.round(d.amount.value * factor * 10) / 10;
}

/** 'A, B og C' */
export function joinList(parts: string[], and: string): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`;
}

export function moveReason(
  dish: string,
  shiftMin: number,
  blockers: { name: string; tempC: number }[],
  temp: number,
): string {
  const others = joinList(
    blockers.map((b) => `${b.name} ved ${b.tempC} °C`),
    'og',
  );
  return `${dish} er flyttet ${shiftMin} min tidligere, fordi ovnen bruges til ${others}. ${dish} skal bruge ${temp} °C.`;
}

/** Klokkeslæt i en forklaringstekst. Dagen før nævnes, så 23:30 ikke forveksles med aftenen. */
function clock(min: number): string {
  if (min >= 0) return formatTime(min);
  const n = Math.ceil(-min / 1440);
  return `${formatTime(min)} ${n === 1 ? 'dagen før' : `${n} dage før`}`;
}

/** Hvad der sker med en flyttet ret, når den er færdig: den holdes varm og genopvarmes, hvis ovnen er fri. */
export function holdReason(m: Pick<Move, 'dishName' | 'doneMin' | 'waitMin' | 'reheat' | 'tempC'>): string {
  const eat = m.doneMin + m.waitMin;
  const done = `${m.dishName} er færdig kl. ${clock(m.doneMin)} og holdes varm under folie`;
  if (m.waitMin <= MAX_WAIT_MIN) return `${done} til kl. ${clock(eat)}.`;
  if (!m.reheat) return `${done} til kl. ${clock(eat)}. Ovnen er optaget, så den kan ikke varmes op igen før spisning.`;
  const min = m.reheat.endMin - m.reheat.startMin;
  const tail =
    m.reheat.endMin === eat
      ? `, så den er varm kl. ${clock(eat)}`
      : ` og holdes derefter varm under folie til kl. ${clock(eat)}`;
  return `${done}. Den får ${min} min ved ${m.tempC} °C fra ${clock(m.reheat.startMin)}${tail}.`;
}

interface OvenBlock {
  startMin: number;
  endMin: number;
  tempC: number;
}

/**
 * Seneste ledige plads til en genopvarmning, der slutter senest ved spisetid, ikke starter før retten er færdig
 * og ikke slutter mere end MAX_WAIT_MIN før spisetid. Ovnen må ikke bruges ved en anden temperatur samtidig.
 */
function findReheatSlot(
  blocks: OvenBlock[],
  tempC: number,
  lenMin: number,
  doneMin: number,
  eatAtMin: number,
): { startMin: number; endMin: number } | null {
  const earliest = Math.max(doneMin, eatAtMin - MAX_WAIT_MIN - lenMin);
  for (let startMin = eatAtMin - lenMin; startMin >= earliest; startMin--) {
    const endMin = startMin + lenMin;
    if (blocks.every((b) => b.tempC === tempC || endMin <= b.startMin || b.endMin <= startMin)) {
      return { startMin, endMin };
    }
  }
  return null;
}

interface Placed {
  index: number;
  dish: Dish;
  cookMin: number;
  idealEnd: number;
  cookStart: number;
  cookEnd: number;
}

export function buildPlan(input: { dishes: Dish[]; eatAtMin: number; guests?: Guest[]; people?: number }): Plan {
  const { dishes, eatAtMin } = input;
  const items: Placed[] = dishes.map((dish, index) => {
    const cookMin = scaledCookMin(dish, input.people);
    const cookEnd = eatAtMin - dish.restMin;
    return { index, dish, cookMin, idealEnd: cookEnd, cookStart: cookEnd - cookMin, cookEnd };
  });

  // Ovnen: grådig placering, senest færdige først. Ved lighed bliver den korteste ret stående, så den flyttede ret
  // venter mindst muligt, før den skal serveres.
  const oven = items
    .filter((p) => p.dish.ovenTempC !== null && p.cookMin > 0)
    .sort((a, b) => b.idealEnd - a.idealEnd || a.cookMin - b.cookMin || a.index - b.index);
  const placed: Placed[] = [];
  const moved: { p: Placed; blocker: Placed; blockers: Placed[] }[] = [];
  for (const p of oven) {
    let blocker: Placed | null = null;
    // Alle retter, der skubbede retten, så forklaringen dækker hele flytningen.
    const blockers: Placed[] = [];
    for (;;) {
      const clashes = placed.filter(
        (q) => q.dish.ovenTempC !== p.dish.ovenTempC && p.cookStart < q.cookEnd && q.cookStart < p.cookEnd,
      );
      if (clashes.length === 0) break;
      const earliest = clashes.reduce((a, b) => (b.cookStart < a.cookStart ? b : a));
      // Forklaringen nævner den ret, der til sidst bestemmer placeringen.
      blocker = earliest;
      if (!blockers.includes(earliest)) blockers.push(earliest);
      p.cookEnd = earliest.cookStart;
      p.cookStart = p.cookEnd - p.cookMin;
    }
    placed.push(p);
    if (blocker) moved.push({ p, blocker, blockers });
  }

  // En flyttet ret står færdig længe før spisning. Venter den mere end MAX_WAIT_MIN, holdes den varm under folie og
  // varmes op i ovnen lige før servering, så længe ovnen er fri ved dens temperatur. Ellers holdes den bare varm.
  const blocks: OvenBlock[] = placed.map((q) => ({
    startMin: q.cookStart,
    endMin: q.cookEnd,
    tempC: q.dish.ovenTempC as number,
  }));
  const moves: Move[] = [];
  const moveOf = new Map<Placed, Move>();
  for (const { p, blocker, blockers } of moved) {
    const shiftMin = p.idealEnd - p.cookEnd;
    const temp = p.dish.ovenTempC as number;
    const doneMin = p.cookEnd + p.dish.restMin;
    const waitMin = eatAtMin - doneMin;
    const reheat =
      waitMin > MAX_WAIT_MIN ? findReheatSlot(blocks, temp, Math.min(REHEAT_MIN, p.cookMin), doneMin, eatAtMin) : null;
    if (reheat) blocks.push({ ...reheat, tempC: temp });
    const named = blockers.map((b) => ({ name: b.dish.name, tempC: b.dish.ovenTempC as number }));
    const wait = { dishName: p.dish.name, doneMin, waitMin, reheat, tempC: temp };
    const move: Move = {
      dishId: p.dish.id,
      dishName: p.dish.name,
      shiftMin,
      reason: `${moveReason(p.dish.name, shiftMin, named, temp)} ${holdReason(wait)}`,
      otherDishName: blocker.dish.name,
      blockers: named,
      otherTempC: blocker.dish.ovenTempC as number,
      tempC: temp,
      doneMin,
      waitMin,
      reheat,
    };
    moves.push(move);
    moveOf.set(p, move);
  }

  const tasks: Task[] = [];
  for (const p of items) {
    const { dish } = p;
    const base = { dishId: dish.id, dishName: dish.name, assignee: null };
    const prepStart = p.cookStart - dish.prepMin;
    if (dish.prepMin > 0) {
      tasks.push({ ...base, id: `${dish.id}:prep`, kind: 'prep', startMin: prepStart, endMin: p.cookStart, ovenTempC: null });
    }
    if (p.cookMin > 0) {
      tasks.push({ ...base, id: `${dish.id}:cook`, kind: 'cook', startMin: p.cookStart, endMin: p.cookEnd, ovenTempC: dish.ovenTempC });
    }
    if (dish.restMin > 0) {
      tasks.push({ ...base, id: `${dish.id}:rest`, kind: 'rest', startMin: p.cookEnd, endMin: p.cookEnd + dish.restMin, ovenTempC: null });
    }
    const move = moveOf.get(p);
    if (move && move.waitMin > MAX_WAIT_MIN) {
      const holdEnd = move.reheat ? move.reheat.startMin : eatAtMin;
      if (holdEnd > move.doneMin) {
        tasks.push({ ...base, id: `${dish.id}:hold`, kind: 'hold', startMin: move.doneMin, endMin: holdEnd, ovenTempC: null });
      }
      if (move.reheat) {
        tasks.push({ ...base, id: `${dish.id}:reheat`, kind: 'reheat', ...move.reheat, ovenTempC: dish.ovenTempC });
      }
    }
  }
  tasks.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  // Fordeling: værten og gæster, der er kommet; færrest opgaver vinder.
  // Tælles pr. gæst (indeks), ikke pr. navn, så to gæster med samme navn ikke deler tæller.
  const guests = input.guests ?? [];
  let hostCount = 0;
  const counts = guests.map(() => 0);
  for (const t of tasks) {
    if (isPassive(t.kind)) continue;
    let best = -1;
    let bestCount = hostCount;
    guests.forEach((g, i) => {
      // Ugyldig ankomst (NaN) gør aldrig gæsten til kandidat.
      if (!(g.arrivalMin <= t.startMin)) return;
      const c = counts[i] as number;
      if (c < bestCount) {
        best = i;
        bestCount = c;
      }
    });
    if (best < 0) {
      t.assignee = null;
      hostCount += 1;
    } else {
      t.assignee = (guests[best] as Guest).name;
      counts[best] = bestCount + 1;
    }
  }

  return { tasks, moves };
}
