// Ren logik for Juleaftensplanen (SPEC.md afsnit 1). Ingen React, DOM eller localStorage.
import { CHECKLIST, DISHES, type ChecklistItem, type Dish } from './dishes';

export { CHECKLIST, DISHES };
export type { ChecklistItem, Dish };

export interface Guest {
  name: string;
  arrivalMin: number;
}

/**
 * reheat: foreslået genopvarmningsslot. hold: synlig ventetid, hvor sikker opbevaring skal planlægges separat.
 */
export type TaskKind = 'prep' | 'cook' | 'rest' | 'reheat' | 'hold';

/** Passive trin (hvile og ventetid) har ingen ansvarlig. */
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
  /** Kun på tilberedning af hele fugle. */
  birds?: Birds;
  /** Kun på tilberedning af en steg, der skaleres: den vægt i kg, tiden gælder. */
  roastKg?: number;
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
  /** Planlagt afslutning af tilberedning og hvile før servering. */
  doneMin: number;
  /** Planlagte minutter fra afslutningen af tilberedning og hvile til spisetid. */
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
/** Tærskel for ekstra plantrin, ikke en grænse for sikker opbevaring. */
export const MAX_WAIT_MIN = 45;
/** Plads, der afsættes i ovnen til genopvarmning. Ikke den tid, det tager, og må ikke vises som en varighed. */
export const REHEAT_MIN = 15;
/**
 * Under denne ovntemperatur deler en genopvarmning aldrig ovnen med en anden ret, for så kan der ikke skrues op.
 * Det er et valg i planen, ikke en grænse fra en myndighed.
 */
export const SHARED_REHEAT_MIN_C = 150;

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
  const scaled = Math.round(d.cookMin * Math.sqrt(people / base));
  // En hel fugl bliver ikke mindre, fordi der er få gæster.
  return d.wholeBird ? Math.max(d.cookMin, scaled) : scaled;
}

export interface Birds {
  count: number;
  /** Højeste vægt af hver fugl i kg. */
  kg: number;
  /** Skønnet tid for én fugl på den vægt. Planen sætter længere tid af, når der er flere i ovnen. */
  cookMin: number;
}

/** Hvor mange hele fugle retten kræver: én pr. basePeople personer, aldrig større end grundvægten. null for andre retter. */
export function birdsFor(d: Dish, people: number | undefined): Birds | null {
  if (!d.wholeBird || !d.amount) return null;
  const base = d.basePeople ?? DEFAULT_BASE_PEOPLE;
  const count = Math.ceil((people !== undefined && people > 0 ? people : base) / base);
  return { count, kg: d.amount.value, cookMin: d.cookMin };
}

/** T1-3: vist mængde skaleret med people / basePeople. */
export function scaledAmount(d: Dish, people: number | undefined): number | null {
  if (!d.amount) return null;
  const birds = birdsFor(d, people);
  if (birds) return birds.count * birds.kg;
  const base = d.basePeople ?? DEFAULT_BASE_PEOPLE;
  const factor = people !== undefined && people > 0 ? people / base : 1;
  return Math.round(d.amount.value * factor * 10) / 10;
}

/** '4 timer og 40 min' */
export function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  const hours = h === 1 ? '1 time' : `${h} timer`;
  return m === 0 ? hours : `${hours} og ${m} min`;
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
  return `${dish} er flyttet ${duration(shiftMin)} tidligere, fordi ovnen bruges til ${others}. ${dish} skal bruge ${temp} °C.`;
}

/** Klokkeslæt i en forklaringstekst. Dagen før nævnes, så 23:30 ikke forveksles med aftenen. */
function clock(min: number): string {
  if (min >= 0) return formatTime(min);
  const n = Math.ceil(-min / 1440);
  return `${formatTime(min)} ${n === 1 ? 'dagen før' : `${n} dage før`}`;
}

/** Faste råd på dansk. De engelske står i text.ts og skal sige det samme. */
export const ADVICE = {
  heat: 'Varm retten helt igennem ved høj varme, til den er rygende varm',
  hold: 'Hold den ordentligt varm, eller køl den hurtigt ned',
  notOut: 'Lad den ikke stå ved stuetemperatur. Holdes den varm, skal den være mindst 65 °C hele tiden.',
  slot: 'Tidsrummet er plads i ovnen, ikke den tid, det tager. Det kan tage længere.',
  noRoast: 'En hel steg eller fugl, der er kølet ned, kan ikke nå at blive varm igen på den korte tid. Hold den varm i stedet.',
  noRoom: 'Der er ikke plads i ovnen til at varme maden igen.',
  options:
    'Vælg retter, der kan stå i ovnen ved samme temperatur, tag en ret af menuen, eller lav en ret dagen før, og køl den hurtigt ned. Kølet mad skal varmes helt igennem ved høj varme, til den er rygende varm, før I spiser.',
};

/** Beskriv den beregnede ventetid og et eventuelt ovnslot uden at garantere madens temperatur. */
export function holdReason(m: Pick<Move, 'dishName' | 'doneMin' | 'waitMin' | 'reheat'>): string {
  const eat = m.doneMin + m.waitMin;
  const done = `${m.dishName}: tilberedning og hvile slutter ifølge planen kl. ${clock(m.doneMin)}, ${duration(m.waitMin)} før spisetid kl. ${clock(eat)}.`;
  if (m.waitMin <= MAX_WAIT_MIN) return `${done} Hold maden på mindst 65 °C, til I spiser.`;
  if (!m.reheat) return `${done} Advarsel: ${ADVICE.noRoom} Følg rådet ved ventetiden i tidsplanen.`;
  return `${done} Der er plads i ovnen til at varme maden igen kl. ${clock(m.reheat.startMin)}–${clock(m.reheat.endMin)}. Følg rådene i tidsplanen.`;
}

interface OvenBlock {
  startMin: number;
  endMin: number;
  /** null: temperaturen er ikke fastlagt, så ovnen kan ikke deles. */
  tempC: number | null;
}

/**
 * Seneste ledige plads til en genopvarmning, der slutter senest ved spisetid, ikke starter før retten er færdig
 * og ikke slutter mere end MAX_WAIT_MIN før spisetid. Ovnen må ikke bruges ved en anden temperatur samtidig,
 * og tempC null kræver en tom ovn.
 */
function findReheatSlot(
  blocks: OvenBlock[],
  tempC: number | null,
  lenMin: number,
  doneMin: number,
  eatAtMin: number,
): { startMin: number; endMin: number } | null {
  const earliest = Math.max(doneMin, eatAtMin - MAX_WAIT_MIN - lenMin);
  for (let startMin = eatAtMin - lenMin; startMin >= earliest; startMin--) {
    const endMin = startMin + lenMin;
    if (blocks.every((b) => (tempC !== null && b.tempC === tempC) || endMin <= b.startMin || b.endMin <= startMin)) {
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

  // En flyttet ret har ventetid før spisning. Ved mere end MAX_WAIT_MIN vises ventetiden og et muligt
  // genopvarmningsslot; et manglende slot markeres som en uløst konflikt i teksten.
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
    // Ved lav temperatur skal ovnen være tom, så der kan varmes op ved høj varme.
    const reheatTemp = temp >= SHARED_REHEAT_MIN_C ? temp : null;
    const reheat =
      waitMin > MAX_WAIT_MIN ? findReheatSlot(blocks, reheatTemp, Math.min(REHEAT_MIN, p.cookMin), doneMin, eatAtMin) : null;
    if (reheat) blocks.push({ ...reheat, tempC: reheatTemp });
    const named = blockers.map((b) => ({ name: b.dish.name, tempC: b.dish.ovenTempC as number }));
    const wait = { dishName: p.dish.name, doneMin, waitMin, reheat };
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
    const birds = birdsFor(dish, input.people);
    const roastKg = !birds && dish.scalesWithPeople ? scaledAmount(dish, input.people) : null;
    const prepStart = p.cookStart - dish.prepMin;
    if (dish.prepMin > 0) {
      tasks.push({ ...base, id: `${dish.id}:prep`, kind: 'prep', startMin: prepStart, endMin: p.cookStart, ovenTempC: null });
    }
    if (p.cookMin > 0) {
      tasks.push({ ...base, id: `${dish.id}:cook`, kind: 'cook', startMin: p.cookStart, endMin: p.cookEnd, ovenTempC: dish.ovenTempC, ...(birds ? { birds } : {}), ...(roastKg !== null ? { roastKg } : {}) });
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
        tasks.push({ ...base, id: `${dish.id}:reheat`, kind: 'reheat', ...move.reheat, ovenTempC: (dish.ovenTempC as number) >= SHARED_REHEAT_MIN_C ? dish.ovenTempC : null });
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
