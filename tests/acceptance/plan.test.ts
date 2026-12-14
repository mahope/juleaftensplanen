// Acceptancetests for logikken i src/tool/plan.ts. Se SPEC.md afsnit 1.
import { describe, expect, it } from 'vitest';
import {
  CHECKLIST,
  DISHES,
  buildPlan,
  createCustomDish,
  formatTime,
  parseTime,
  type Dish,
  type Task,
} from '../../src/tool/plan';

const byId = (id: string): Dish => {
  const d = DISHES.find((x) => x.id === id);
  if (!d) throw new Error(`mangler ret ${id}`);
  return d;
};

const find = (tasks: Task[], dishId: string, kind: Task['kind']): Task => {
  const t = tasks.find((x) => x.dishId === dishId && x.kind === kind);
  if (!t) throw new Error(`mangler ${kind} for ${dishId}`);
  return t;
};

/** Par af ovn-opgaver, der overlapper ved forskellig temperatur. */
function ovenClashes(tasks: Task[]): [Task, Task][] {
  const oven = tasks.filter((t) => t.kind === 'cook' && t.ovenTempC !== null);
  const out: [Task, Task][] = [];
  for (let i = 0; i < oven.length; i++) {
    for (let j = i + 1; j < oven.length; j++) {
      const a = oven[i]!;
      const b = oven[j]!;
      if (a.ovenTempC !== b.ovenTempC && a.startMin < b.endMin && b.startMin < a.endMin) out.push([a, b]);
    }
  }
  return out;
}

/** Hver ret er færdig (tilberedt) senest spisetid minus hviletid. */
function allReady(tasks: Task[], dishes: Dish[], eatAtMin: number): boolean {
  return dishes.every((d) => {
    const cook = tasks.find((t) => t.dishId === d.id && t.kind === 'cook');
    if (!cook) return true;
    return cook.endMin <= eatAtMin - d.restMin;
  });
}

describe('T0-1 katalog', () => {
  it('T0-1: har mindst 15 retter med unikke id og gyldige tider og ovnbehov', () => {
    expect(DISHES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(DISHES.map((d) => d.id)).size).toBe(DISHES.length);
    for (const d of DISHES) {
      expect(d.name.trim().length).toBeGreaterThan(0);
      for (const n of [d.prepMin, d.cookMin, d.restMin]) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(600);
      }
      expect(d.prepMin + d.cookMin).toBeGreaterThan(0);
      if (d.ovenTempC !== null) {
        expect(Number.isInteger(d.ovenTempC)).toBe(true);
        expect(d.ovenTempC).toBeGreaterThanOrEqual(50);
        expect(d.ovenTempC).toBeLessThanOrEqual(300);
      }
    }
    expect(DISHES.filter((d) => d.ovenTempC !== null).length).toBeGreaterThanOrEqual(3);
    expect(DISHES.filter((d) => d.ovenTempC === null).length).toBeGreaterThanOrEqual(3);
  });

  it('T0-1: indeholder and, flæskesteg, brunede kartofler og risalamande med de krævede egenskaber', () => {
    const and = byId('and');
    const fl = byId('flaeskesteg');
    const bk = byId('brunede-kartofler');
    const ris = byId('risalamande');
    expect(and.name).toBe('And');
    expect(fl.name).toBe('Flæskesteg');
    expect(bk.name).toBe('Brunede kartofler');
    expect(ris.name).toBe('Risalamande');
    expect(and.ovenTempC).not.toBeNull();
    expect(fl.ovenTempC).not.toBeNull();
    expect(and.ovenTempC).not.toBe(fl.ovenTempC);
    expect(and.cookMin).toBeGreaterThanOrEqual(90);
    expect(and.restMin).toBeLessThanOrEqual(30);
    expect(fl.cookMin).toBeGreaterThanOrEqual(60);
    expect(fl.restMin).toBeLessThanOrEqual(30);
    expect(bk.ovenTempC).toBeNull();
    expect(ris.ovenTempC).toBeNull();
  });
});

describe('T0-2 egen ret', () => {
  it('T0-2: opretter en egen ret med forberedelse, tilberedning og ovntemperatur', () => {
    const d = createCustomDish({ name: '  Testgås  ', prepMin: 10, cookMin: 60, ovenTempC: 180 });
    expect(d.name).toBe('Testgås');
    expect(d.prepMin).toBe(10);
    expect(d.cookMin).toBe(60);
    expect(d.restMin).toBe(0);
    expect(d.ovenTempC).toBe(180);
    expect(d.id.length).toBeGreaterThan(0);
    expect(DISHES.some((x) => x.id === d.id)).toBe(false);

    const uden = createCustomDish({ name: 'Sovs', prepMin: 5, cookMin: 20, restMin: 0, ovenTempC: null });
    expect(uden.ovenTempC).toBeNull();
  });

  it('T0-2: en egen ret indgår i planen med korrekte tider', () => {
    const d = createCustomDish({ name: 'Testgås', prepMin: 10, cookMin: 60, ovenTempC: 180 });
    const plan = buildPlan({ dishes: [d], eatAtMin: parseTime('18:00') });
    const prep = find(plan.tasks, d.id, 'prep');
    const cook = find(plan.tasks, d.id, 'cook');
    expect([formatTime(prep.startMin), formatTime(prep.endMin)]).toEqual(['16:50', '17:00']);
    expect([formatTime(cook.startMin), formatTime(cook.endMin)]).toEqual(['17:00', '18:00']);
    expect(cook.ovenTempC).toBe(180);
    expect(prep.ovenTempC).toBeNull();
    expect(cook.dishName).toBe('Testgås');
    expect(plan.tasks.some((t) => t.dishId === d.id && t.kind === 'rest')).toBe(false);
  });

  it('T0-2: afviser ugyldigt input', () => {
    expect(() => createCustomDish({ name: '   ', prepMin: 10, cookMin: 10, ovenTempC: null })).toThrow();
    expect(() => createCustomDish({ name: 'X', prepMin: -5, cookMin: 10, ovenTempC: null })).toThrow();
    expect(() => createCustomDish({ name: 'X', prepMin: 5, cookMin: 10, ovenTempC: 20 })).toThrow();
    expect(() => createCustomDish({ name: 'X', prepMin: 5, cookMin: 10, ovenTempC: 400 })).toThrow();
  });
});

describe('T0-3 baglæns tidsplan', () => {
  it('T0-3: parseTime og formatTime', () => {
    expect(parseTime('18:30')).toBe(1110);
    expect(parseTime('07:05')).toBe(425);
    expect(formatTime(1110)).toBe('18:30');
    expect(formatTime(425)).toBe('07:05');
    expect(formatTime(0)).toBe('00:00');
  });

  it('T0-3: regner baglæns fra spisetid 18:30', () => {
    const d = createCustomDish({ name: 'Steg', prepMin: 15, cookMin: 90, restMin: 20, ovenTempC: 180 });
    const eat = parseTime('18:30');
    const plan = buildPlan({ dishes: [d], eatAtMin: eat });
    const prep = find(plan.tasks, d.id, 'prep');
    const cook = find(plan.tasks, d.id, 'cook');
    const rest = find(plan.tasks, d.id, 'rest');
    expect([prep.startMin, prep.endMin]).toEqual([985, 1000]);
    expect([cook.startMin, cook.endMin]).toEqual([1000, 1090]);
    expect([rest.startMin, rest.endMin]).toEqual([1090, 1110]);
    expect(formatTime(prep.startMin)).toBe('16:25');
    expect(formatTime(cook.startMin)).toBe('16:40');
    expect(formatTime(rest.startMin)).toBe('18:10');
    expect(plan.moves).toEqual([]);
    expect(plan.tasks).toHaveLength(3);
  });

  it('T0-3: hver katalogret alene er klar præcis ved spisetid', () => {
    const eat = parseTime('18:30');
    for (const d of DISHES) {
      const plan = buildPlan({ dishes: [d], eatAtMin: eat });
      expect(plan.tasks.length).toBeGreaterThan(0);
      expect(Math.max(...plan.tasks.map((t) => t.endMin))).toBe(eat);
      expect(plan.moves).toEqual([]);
    }
  });

  it('T0-3: opgaverne er sorteret efter starttid', () => {
    const dishes = DISHES.slice(0, 8);
    const plan = buildPlan({ dishes, eatAtMin: parseTime('18:00') });
    for (let i = 1; i < plan.tasks.length; i++) {
      const a = plan.tasks[i - 1]!;
      const b = plan.tasks[i]!;
      expect(a.startMin < b.startMin || (a.startMin === b.startMin && a.endMin <= b.endMin)).toBe(true);
    }
  });
});

describe('T0-4 ovnen', () => {
  it('T0-4: flytter retten med forskellig temperatur og forklarer flytningen', () => {
    const a = createCustomDish({ name: 'Ret A', prepMin: 0, cookMin: 60, restMin: 0, ovenTempC: 200 });
    const b = createCustomDish({ name: 'Ret B', prepMin: 0, cookMin: 120, restMin: 30, ovenTempC: 160 });
    const eat = parseTime('18:00');
    const plan = buildPlan({ dishes: [a, b], eatAtMin: eat });
    const ca = find(plan.tasks, a.id, 'cook');
    const cb = find(plan.tasks, b.id, 'cook');
    expect([formatTime(ca.startMin), formatTime(ca.endMin)]).toEqual(['17:00', '18:00']);
    expect([formatTime(cb.startMin), formatTime(cb.endMin)]).toEqual(['15:00', '17:00']);
    expect(ovenClashes(plan.tasks)).toEqual([]);
    expect(plan.moves).toHaveLength(1);
    const m = plan.moves[0]!;
    expect(m.dishId).toBe(b.id);
    expect(m.dishName).toBe('Ret B');
    expect(m.shiftMin).toBe(30);
    expect(m.reason).toContain('Ret B');
    expect(m.reason).toContain('Ret A');
    // Ret B hviler efter den nye sluttid.
    expect(find(plan.tasks, b.id, 'rest').startMin).toBe(cb.endMin);
  });

  it('T0-4: samme temperatur må overlappe uden flytning', () => {
    const a = createCustomDish({ name: 'Ret A', prepMin: 0, cookMin: 60, ovenTempC: 200 });
    const c = createCustomDish({ name: 'Ret C', prepMin: 0, cookMin: 90, ovenTempC: 200 });
    const plan = buildPlan({ dishes: [a, c], eatAtMin: 1080 });
    expect([find(plan.tasks, a.id, 'cook').startMin, find(plan.tasks, a.id, 'cook').endMin]).toEqual([1020, 1080]);
    expect([find(plan.tasks, c.id, 'cook').startMin, find(plan.tasks, c.id, 'cook').endMin]).toEqual([990, 1080]);
    expect(plan.moves).toEqual([]);
  });

  it('T0-4: and og flæskesteg fra kataloget kommer ikke i ovnen samtidig', () => {
    const dishes = [byId('and'), byId('flaeskesteg'), byId('brunede-kartofler'), byId('risalamande')];
    const eat = parseTime('18:30');
    const plan = buildPlan({ dishes, eatAtMin: eat });
    expect(ovenClashes(plan.tasks)).toEqual([]);
    expect(allReady(plan.tasks, dishes, eat)).toBe(true);
    expect(plan.moves.length).toBeGreaterThanOrEqual(1);
    for (const m of plan.moves) {
      expect(m.shiftMin).toBeGreaterThan(0);
      expect(m.reason).toContain(m.dishName);
    }
  });

  it('T0-4: langtidsstegning ved 130 °C mod 200 °C og 220 °C giver ingen konflikt', () => {
    const lang = createCustomDish({ name: 'Langtidssteg', prepMin: 20, cookMin: 300, restMin: 15, ovenTempC: 130 });
    const fl = createCustomDish({ name: 'Sprød steg', prepMin: 15, cookMin: 90, restMin: 20, ovenTempC: 220 });
    const kart = createCustomDish({ name: 'Ovnkartofler', prepMin: 10, cookMin: 45, restMin: 0, ovenTempC: 200 });
    const kaal = createCustomDish({ name: 'Rødkål', prepMin: 15, cookMin: 60, restMin: 0, ovenTempC: null });
    const dishes = [lang, fl, kart, kaal];
    const eat = parseTime('18:30');
    const plan = buildPlan({ dishes, eatAtMin: eat });
    expect(ovenClashes(plan.tasks)).toEqual([]);
    expect(allReady(plan.tasks, dishes, eat)).toBe(true);
    expect(plan.moves.length).toBeGreaterThanOrEqual(2);
    // Retter uden ovn flyttes aldrig.
    expect(find(plan.tasks, kaal.id, 'cook').endMin).toBe(eat);
    expect(plan.moves.some((m) => m.dishId === kaal.id)).toBe(false);
    // Hver opgave varer stadig sin fulde tid.
    for (const d of dishes) {
      const cook = find(plan.tasks, d.id, 'cook');
      expect(cook.endMin - cook.startMin).toBe(d.cookMin);
      const prep = find(plan.tasks, d.id, 'prep');
      expect(prep.endMin).toBe(cook.startMin);
      expect(prep.endMin - prep.startMin).toBe(d.prepMin);
    }
  });
});

describe('T0-5 gæster', () => {
  const kart = () => createCustomDish({ name: 'Kartofler', prepMin: 20, cookMin: 40, ovenTempC: null });
  const sovs = () => createCustomDish({ name: 'Sovs', prepMin: 10, cookMin: 30, ovenTempC: null });

  it('T0-5: kun gæster, der er kommet, får opgaver', () => {
    const dishes = [kart(), sovs()];
    const guests = [
      { name: 'Mormor', arrivalMin: parseTime('15:00') },
      { name: 'Onkel', arrivalMin: parseTime('19:00') },
      { name: 'Faster', arrivalMin: parseTime('17:25') },
    ];
    const plan = buildPlan({ dishes, eatAtMin: parseTime('18:00'), guests });
    const arrival = new Map(guests.map((g) => [g.name, g.arrivalMin]));
    for (const t of plan.tasks) {
      if (t.assignee === null) continue;
      expect(arrival.has(t.assignee)).toBe(true);
      expect(t.startMin).toBeGreaterThanOrEqual(arrival.get(t.assignee)!);
    }
    expect(plan.tasks.filter((t) => t.assignee === 'Mormor').length).toBeGreaterThanOrEqual(1);
    expect(plan.tasks.filter((t) => t.assignee === 'Onkel')).toEqual([]);
    expect(plan.tasks.filter((t) => t.kind === 'rest' && t.assignee !== null)).toEqual([]);
  });

  it('T0-5: en gæst, der kommer præcis ved opgavens start, kan få den', () => {
    const d = createCustomDish({ name: 'Grønt', prepMin: 10, cookMin: 20, ovenTempC: null });
    const plan = buildPlan({ dishes: [d], eatAtMin: 1080, guests: [{ name: 'Mormor', arrivalMin: 1060 }] });
    const prep = find(plan.tasks, d.id, 'prep');
    const cook = find(plan.tasks, d.id, 'cook');
    expect([prep.startMin, cook.startMin]).toEqual([1050, 1060]);
    expect(prep.assignee).toBeNull();
    expect(cook.assignee).toBe('Mormor');
  });

  it('T0-5: uden gæster laver værten alt', () => {
    const plan = buildPlan({ dishes: [kart(), sovs()], eatAtMin: 1080 });
    expect(plan.tasks.every((t) => t.assignee === null)).toBe(true);
  });
});

describe('T0-6 tjekliste', () => {
  it('T0-6: indeholder mandel, is, batterier og affaldssække', () => {
    expect(CHECKLIST.length).toBeGreaterThanOrEqual(8);
    expect(new Set(CHECKLIST.map((c) => c.id)).size).toBe(CHECKLIST.length);
    const text = (id: string) => CHECKLIST.find((c) => c.id === id)?.text ?? '';
    expect(text('mandel')).toMatch(/mandel/i);
    expect(text('is')).toMatch(/\bis\b/i);
    expect(text('batterier')).toMatch(/batteri/i);
    expect(text('affaldssaekke')).toMatch(/affaldss/i);
  });
});
