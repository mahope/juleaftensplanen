// Ventetid og genopvarmning for retter, der flyttes tidligere på grund af ovnen (SPEC.md 1.3a).
import { describe, expect, it } from 'vitest';
import { buildIcs } from '../../src/tool/ics';
import { DISHES, buildPlan, createCustomDish, parseTime, type Dish, type Guest, type Plan, type Task } from '../../src/tool/plan';
import { text } from '../../src/tool/text';

/** Tærskel for synlig ventetid, ikke for sikker opbevaring. */
const MAX_WAIT = 45;

const byId = (id: string): Dish => {
  const d = DISHES.find((x) => x.id === id);
  if (!d) throw new Error(`mangler ret ${id}`);
  return d;
};

/** Menuen fra fundet 14/12-2026. */
const FUND = () => ['and', 'flaeskesteg', 'brunede-kartofler', 'risalamande'].map(byId);

const hhmm = (min: number): string => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const span = (t: Task): [string, string] => [hhmm(t.startMin), hhmm(t.endMin)];

const kinds = (plan: Plan, dishId: string): string[] => plan.tasks.filter((t) => t.dishId === dishId).map((t) => t.kind);
const one = (plan: Plan, dishId: string, kind: string): Task => {
  const found = plan.tasks.filter((t) => t.dishId === dishId && t.kind === kind);
  if (found.length !== 1) throw new Error(`forventede ét ${kind}-trin for ${dishId}, fandt ${found.length}`);
  return found[0] as Task;
};

/** Trin, der optager ovnen: tilberedning og genopvarmning. */
const ovenSteps = (tasks: Task[]): Task[] =>
  tasks.filter((t) => (t.kind === 'cook' || t.kind === 'reheat') && t.ovenTempC !== null);

/** Par af ovntrin, der overlapper ved forskellig temperatur. */
function doubleBooked(tasks: Task[]): [Task, Task][] {
  const steps = ovenSteps(tasks);
  const out: [Task, Task][] = [];
  for (let i = 0; i < steps.length; i++) {
    for (let j = i + 1; j < steps.length; j++) {
      const a = steps[i] as Task;
      const b = steps[j] as Task;
      if (a.ovenTempC !== b.ovenTempC && a.startMin < b.endMin && b.startMin < a.endMin) out.push([a, b]);
    }
  }
  return out;
}

/** Hvornår retten er færdig: slutningen af den sidste forberedelse, tilberedning eller hvile. */
const doneAt = (plan: Plan, dishId: string): number =>
  Math.max(
    ...plan.tasks
      .filter((t) => t.dishId === dishId && (t.kind === 'prep' || t.kind === 'cook' || t.kind === 'rest'))
      .map((t) => t.endMin),
  );

/** Kontrollér at ventetiden vises; dette siger intet om madens temperatur. */
function waitsAreVisible(plan: Plan, dishes: Dish[], eatAtMin: number): string[] {
  const problems: string[] = [];
  for (const d of dishes) {
    if (!plan.tasks.some((t) => t.dishId === d.id)) continue;
    const wait = eatAtMin - doneAt(plan, d.id);
    const steps = kinds(plan, d.id).filter((k) => k === 'reheat' || k === 'hold');
    if (wait > MAX_WAIT && steps.length === 0) {
      problems.push(`${d.name} er færdig ${hhmm(doneAt(plan, d.id))} og har ${wait} min ventetid uden synligt ventetrin eller ovnslot`);
    }
  }
  return problems;
}

describe('menuen fra fundet: and, flæskesteg, brunede kartofler og risalamande kl. 18:00', () => {
  const eat = parseTime('18:00');
  const dishes = FUND();
  const plan = buildPlan({ dishes, eatAtMin: eat });

  it('ventetid over 45 min er synlig i tidsplanen', () => {
    expect(waitsAreVisible(plan, dishes, eat)).toEqual([]);
  });

  it('ovnen bruges ikke ved to temperaturer på samme tid', () => {
    expect(doubleBooked(plan.tasks)).toEqual([]);
  });

  it('den flyttede ret får et foreslået genopvarmningsslot ved spisetid', () => {
    expect(plan.moves).toHaveLength(1);
    const move = plan.moves[0]!;
    const dish = byId(move.dishId);
    const reheat = one(plan, dish.id, 'reheat');
    expect(reheat.ovenTempC).toBe(dish.ovenTempC);
    expect(reheat.endMin).toBe(eat);
    expect(reheat.endMin - reheat.startMin).toBeGreaterThanOrEqual(15);
    expect(reheat.endMin - reheat.startMin).toBeLessThanOrEqual(20);
    expect(reheat.startMin).toBeGreaterThanOrEqual(doneAt(plan, dish.id));
    expect(reheat.assignee).toBeNull();
  });

  it('flytter retten, der tåler at vente bedst (anden), og lader flæskestegen stå i ovnen til sidst', () => {
    const move = plan.moves[0]!;
    expect(move.dishId).toBe('and');
    expect(move.shiftMin).toBe(90);
    expect(span(one(plan, 'flaeskesteg', 'cook'))).toEqual(['16:10', '17:40']);
    expect(span(one(plan, 'flaeskesteg', 'rest'))).toEqual(['17:40', '18:00']);
    expect(span(one(plan, 'and', 'cook'))).toEqual(['12:40', '16:10']);
    expect(span(one(plan, 'and', 'rest'))).toEqual(['16:10', '16:30']);
    expect(span(one(plan, 'and', 'hold'))).toEqual(['16:30', '17:45']);
    expect(span(one(plan, 'and', 'reheat'))).toEqual(['17:45', '18:00']);
    expect(one(plan, 'and', 'reheat').ovenTempC).toBe(160);
    expect(kinds(plan, 'flaeskesteg')).not.toContain('reheat');
  });

  it('forklaringen på dansk fortæller, hvad der sker med den flyttede ret', () => {
    const move = plan.moves[0]!;
    expect(move.reason).toContain('And er flyttet 1 time og 30 min tidligere, fordi ovnen bruges til Flæskesteg ved 200 °C.');
    expect(move.reason).toContain('And: tilberedning og hvile slutter ifølge planen kl. 16:30, 1 time og 30 min før spisetid kl. 18:00.');
    expect(move.reason).toContain('Der er plads i ovnen til at varme maden igen kl. 17:45–18:00. Følg rådene i tidsplanen.');
    expect(move.waitMin).toBe(90);
    expect(move.reheat).toEqual({ startMin: parseTime('17:45'), endMin: eat });
    expect(text.da.moveText(move)).toBe(move.reason);
  });

  it('forklaringen findes også på engelsk', () => {
    const en = text.en.moveText(plan.moves[0]!);
    expect(en).toContain('And has been moved 1 hour 30 min earlier because the oven is used for Flæskesteg at 200 °C.');
    expect(en).toContain('And: cooking and resting are scheduled to finish at 16:30, 1 hour 30 min before dinner at 18:00.');
    expect(en).toContain('There is space in the oven to heat the food again at 17:45–18:00. Follow the advice in the schedule.');
  });

  it('trinnene har tekster på begge sprog', () => {
    for (const lang of ['da', 'en'] as const) {
      expect(text[lang].advice.heat.length).toBeGreaterThan(0);
      expect(text[lang].kind.hold.length).toBeGreaterThan(0);
    }
  });

  it('genopvarmning og ventetid kommer med i kalenderfilen, hvile gør ikke', () => {
    const ics = buildIcs(plan.tasks, { year: 2026, now: new Date(Date.UTC(2026, 11, 1)), summary: (t) => `${t.kind} ${t.dishName}` });
    expect(ics).toContain('SUMMARY:reheat And');
    expect(ics).toContain('DTSTART:20261224T174500');
    expect(ics).toContain('SUMMARY:hold And');
    expect(ics).not.toContain('SUMMARY:rest');
  });
});

describe('ventetid under grænsen', () => {
  it('en ret, der venter 30 min, får ingen ekstra plantrin, men skal holdes varm', () => {
    const a = createCustomDish({ name: 'Ret A', prepMin: 0, cookMin: 60, restMin: 0, ovenTempC: 200 });
    const b = createCustomDish({ name: 'Ret B', prepMin: 0, cookMin: 120, restMin: 30, ovenTempC: 160 });
    const plan = buildPlan({ dishes: [a, b], eatAtMin: parseTime('18:00') });
    expect(kinds(plan, b.id)).toEqual(['cook', 'rest']);
    expect(kinds(plan, a.id)).toEqual(['cook']);
    const move = plan.moves[0]!;
    expect(move.waitMin).toBe(30);
    expect(move.reheat).toBeNull();
    expect(move.reason).toContain('Ret B er flyttet 30 min tidligere, fordi ovnen bruges til Ret A ved 200 °C.');
    expect(move.reason).toContain('Ret B: tilberedning og hvile slutter ifølge planen kl. 17:30, 30 min før spisetid kl. 18:00. Hold maden på mindst 65 °C, til I spiser.');
  });
});

describe('ovnen er optaget helt frem til spisning', () => {
  // Langtidsstegen (130 °C) og ovnkartoflerne (200 °C) fylder ovnen fra 12:45 til 18:30, så den sprøde steg (220 °C)
  // kan ikke få et slot til genopvarmning. Teksten skal vise ventetid og advare om konflikten.
  const lang = createCustomDish({ name: 'Langtidssteg', prepMin: 20, cookMin: 300, restMin: 15, ovenTempC: 130 });
  const steg = createCustomDish({ name: 'Sprød steg', prepMin: 15, cookMin: 90, restMin: 20, ovenTempC: 220 });
  const kart = createCustomDish({ name: 'Ovnkartofler', prepMin: 10, cookMin: 45, restMin: 0, ovenTempC: 200 });
  const dishes = [lang, steg, kart];
  const eat = parseTime('18:30');
  const plan = buildPlan({ dishes, eatAtMin: eat });

  it('retten får synlig ventetid og advarsel om manglende genopvarmningsslot', () => {
    expect(waitsAreVisible(plan, dishes, eat)).toEqual([]);
    expect(kinds(plan, steg.id)).toEqual(['prep', 'cook', 'rest', 'hold']);
    expect(one(plan, steg.id, 'hold').endMin).toBe(eat);
    expect(one(plan, steg.id, 'hold').startMin).toBe(doneAt(plan, steg.id));
    const move = plan.moves.find((m) => m.dishId === steg.id)!;
    expect(move.reheat).toBeNull();
    expect(move.reason).toContain('Advarsel: Der er ikke plads i ovnen til at varme maden igen. Følg rådet ved ventetiden i tidsplanen.');
    expect(text.en.moveText(move)).toContain('Warning: There is no space in the oven to heat the food again. Follow the advice at the waiting time in the schedule.');
  });

  it('ovnen bruges stadig ikke ved to temperaturer på samme tid', () => {
    expect(doubleBooked(plan.tasks)).toEqual([]);
  });
});

describe('genopvarmning ligger kun, hvor ovnen er fri', () => {
  it('to flyttede retter ved hver sin temperatur genopvarmes aldrig samtidig', () => {
    // Tre ovntemperaturer. Ovnen er først fri de sidste 20 min, så kun én af de to flyttede retter kan genopvarmes.
    const a = createCustomDish({ name: 'Steg A', prepMin: 10, cookMin: 120, restMin: 20, ovenTempC: 160 });
    const b = createCustomDish({ name: 'Steg B', prepMin: 10, cookMin: 100, restMin: 20, ovenTempC: 180 });
    const c = createCustomDish({ name: 'Steg C', prepMin: 10, cookMin: 60, restMin: 20, ovenTempC: 200 });
    const eat = parseTime('18:00');
    const plan = buildPlan({ dishes: [a, b, c], eatAtMin: eat });
    expect(doubleBooked(plan.tasks)).toEqual([]);
    expect(waitsAreVisible(plan, [a, b, c], eat)).toEqual([]);
    const reheats = plan.tasks.filter((t) => t.kind === 'reheat');
    expect(reheats.map((t) => t.dishId)).toEqual([b.id]);
    expect(span(reheats[0] as Task)).toEqual(['17:45', '18:00']);
    // Den anden flyttede ret har ingen genopvarmningsslot; ventetiden er synlig.
    expect(span(one(plan, a.id, 'hold'))[1]).toBe('18:00');
  });

  it('genopvarmningen må gerne ligge i en ovn, hvor en anden ret allerede er ved samme temperatur', () => {
    // Sovs Z (160 °C) står i ovnen 17:30-18:00. Steg Q (160 °C) flyttes for Steg P (200 °C) og genopvarmes ved 160 °C
    // oven i Sovs Z, som har samme temperatur. Steg P er færdig i ovnen 17:30.
    const p = createCustomDish({ name: 'Steg P', prepMin: 0, cookMin: 90, restMin: 20, ovenTempC: 200 });
    const q = createCustomDish({ name: 'Steg Q', prepMin: 0, cookMin: 150, restMin: 20, ovenTempC: 160 });
    const z = createCustomDish({ name: 'Sovs Z', prepMin: 0, cookMin: 30, restMin: 0, ovenTempC: 160 });
    const eat = parseTime('18:00');
    const plan = buildPlan({ dishes: [p, q, z], eatAtMin: eat });
    expect(span(one(plan, z.id, 'cook'))).toEqual(['17:30', '18:00']);
    expect(span(one(plan, p.id, 'cook'))).toEqual(['16:00', '17:30']);
    expect(span(one(plan, q.id, 'cook'))).toEqual(['13:30', '16:00']);
    expect(span(one(plan, q.id, 'reheat'))).toEqual(['17:45', '18:00']);
    expect(doubleBooked(plan.tasks)).toEqual([]);
    expect(waitsAreVisible(plan, [p, q, z], eat)).toEqual([]);
  });
});

describe('gæster og genopvarmning', () => {
  it('genopvarmning er ovnarbejde, der fordeles som tilberedning, mens ventetid er passiv', () => {
    const dishes = ['and', 'flaeskesteg'].map(byId);
    const guests: Guest[] = [
      { name: 'Mormor', arrivalMin: parseTime('08:00') },
      { name: 'Faster', arrivalMin: parseTime('08:00') },
    ];
    const plan = buildPlan({ dishes, eatAtMin: parseTime('18:00'), guests });
    expect(one(plan, 'and', 'reheat').assignee).toBe('Mormor');
    expect(one(plan, 'and', 'hold').assignee).toBeNull();
    expect(one(plan, 'and', 'rest').assignee).toBeNull();
  });

  it('en gæst, der kommer efter genopvarmningens start, får den ikke', () => {
    const plan = buildPlan({
      dishes: FUND(),
      eatAtMin: parseTime('18:00'),
      guests: [{ name: 'Onkel', arrivalMin: parseTime('17:50') }],
    });
    expect(one(plan, 'and', 'reheat').assignee).toBeNull();
  });
});

// Stikprøve: tilfældige menuer, spisetider og antal personer. Samme frø giver samme menuer hver gang.
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('stikprøve over tilfældige menuer', () => {
  const rand = mulberry32(20261214);
  const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)] as T;
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

  const menus = Array.from({ length: 600 }, (_, n) => {
    const dishes: Dish[] = [];
    const size = int(2, 8);
    while (dishes.length < size) {
      if (rand() < 0.3) {
        const oven = rand() < 0.85;
        dishes.push(
          createCustomDish({
            name: `Egen ${n}-${dishes.length}`,
            prepMin: int(0, 45),
            cookMin: int(5, 300),
            restMin: pick([0, 0, 10, 15, 20, 30]),
            ovenTempC: oven ? pick([130, 150, 160, 170, 180, 200, 220, 250]) : null,
          }),
        );
      } else {
        const d = pick(DISHES);
        if (!dishes.some((x) => x.id === d.id)) dishes.push(d);
      }
    }
    return { dishes, eatAtMin: pick(['17:00', '17:30', '18:00', '18:30', '19:00', '20:00'].map(parseTime)), people: pick([undefined, 4, 6, 12]) };
  });

  it('ovnen er aldrig booket til to temperaturer på samme tid, og alt er klart senest ved spisning', () => {
    for (const m of menus) {
      const plan = buildPlan({ dishes: m.dishes, eatAtMin: m.eatAtMin, ...(m.people !== undefined ? { people: m.people } : {}) });
      expect(doubleBooked(plan.tasks)).toEqual([]);
      for (const t of plan.tasks) expect(t.endMin).toBeLessThanOrEqual(m.eatAtMin);
    }
  });

  it('ingen ret står færdig mere end 45 min uden genopvarmning eller varmholdelse', () => {
    for (const m of menus) {
      const plan = buildPlan({ dishes: m.dishes, eatAtMin: m.eatAtMin, ...(m.people !== undefined ? { people: m.people } : {}) });
      expect(waitsAreVisible(plan, m.dishes, m.eatAtMin)).toEqual([]);
    }
  });

  it('genopvarmning ligger efter retten er færdig, slutter højst 45 min før spisning og hører til en flyttet ret', () => {
    let reheats = 0;
    let lave = 0;
    for (const m of menus) {
      const plan = buildPlan({ dishes: m.dishes, eatAtMin: m.eatAtMin, ...(m.people !== undefined ? { people: m.people } : {}) });
      for (const t of plan.tasks.filter((x) => x.kind === 'reheat')) {
        reheats += 1;
        expect(plan.moves.some((mv) => mv.dishId === t.dishId)).toBe(true);
        expect(t.startMin).toBeGreaterThanOrEqual(doneAt(plan, t.dishId));
        expect(t.endMin).toBeLessThanOrEqual(m.eatAtMin);
        expect(t.endMin).toBeGreaterThanOrEqual(m.eatAtMin - MAX_WAIT);
        // Ved lav temperatur er ovnen tom, så der kan skrues op, og trinnet har ingen temperatur.
        const own = m.dishes.find((d) => d.id === t.dishId)!.ovenTempC as number;
        expect(t.ovenTempC).toBe(own >= 150 ? own : null);
        if (own < 150) {
          const samtidig = ovenSteps(plan.tasks).filter((x) => x.dishId !== t.dishId && x.startMin < t.endMin && t.startMin < x.endMin);
          expect(samtidig).toEqual([]);
          lave += 1;
        }
      }
      // Ventetiden hænger sammen: fra færdig til genopvarmning, eller til spisning, når der ikke er plads.
      for (const t of plan.tasks.filter((x) => x.kind === 'hold')) {
        const reheat = plan.tasks.find((x) => x.dishId === t.dishId && x.kind === 'reheat');
        expect(t.startMin).toBe(doneAt(plan, t.dishId));
        expect(t.endMin).toBe(reheat ? reheat.startMin : m.eatAtMin);
        expect(t.assignee).toBeNull();
      }
    }
    // Stikprøven skal faktisk indeholde genopvarmninger, ellers tester den ikke noget.
    expect(reheats).toBeGreaterThan(50);
    expect(lave).toBeGreaterThan(3);
  });

  it('gæster får aldrig opgaver før de er kommet, og passive trin har ingen ansvarlig', () => {
    const guests: Guest[] = [
      { name: 'Mormor', arrivalMin: parseTime('14:00') },
      { name: 'Onkel', arrivalMin: parseTime('17:30') },
    ];
    for (const m of menus.slice(0, 200)) {
      const plan = buildPlan({ dishes: m.dishes, eatAtMin: m.eatAtMin, guests });
      for (const t of plan.tasks) {
        if (t.kind === 'rest' || t.kind === 'hold') expect(t.assignee).toBeNull();
        const g = guests.find((x) => x.name === t.assignee);
        if (g) expect(t.startMin).toBeGreaterThanOrEqual(g.arrivalMin);
      }
    }
  });
});

// Regression for the live four-oven-dish reproduction: a gap is never a food-safety solution.
it('viser 340 minutters ventetid som en uløst konflikt på begge sprog', () => {
  const plan = buildPlan({ dishes: ['and', 'flaeskesteg', 'kalkun', 'floedekartofler'].map(byId), people: 6, eatAtMin: parseTime('18:00') });
  const move = plan.moves.find((m) => m.dishId === 'kalkun')!;
  expect(move.waitMin).toBe(340);
  expect(move.reheat).toBeNull();
  expect(span(one(plan, 'kalkun', 'hold'))).toEqual(['12:20', '18:00']);
  expect(move.reason).toContain('5 timer og 40 min før spisetid kl. 18:00');
  expect(move.reason).toContain('Der er ikke plads i ovnen til at varme maden igen.');
  expect(text.en.moveText(move)).toContain('5 hours 40 min before dinner at 18:00');
  expect(text.en.moveText(move)).toContain('There is no space in the oven to heat the food again.');
  for (const lang of ['da', 'en'] as const) {
    for (const mv of plan.moves) expect(text[lang].moveText(mv)).not.toMatch(/holdes varm under folie|kept warm under foil|så den er varm|so it is hot/i);
    expect(text[lang].kind.hold).not.toMatch(/folie|foil/i);
  }
});
