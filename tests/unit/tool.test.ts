import { describe, expect, it } from 'vitest';
import { buildIcs, escapeIcsText } from '../../src/tool/ics';
import { DISHES, buildPlan, createCustomDish, scaledAmount, scaledCookMin } from '../../src/tool/plan';
import { DEFAULT_STATE, parseState } from '../../src/tool/storage';

const byId = (id: string) => DISHES.find((d) => d.id === id)!;

describe('T1-3 skalering', () => {
  it('flæskesteg til 12 personer får 127 min', () => {
    const fl = byId('flaeskesteg');
    expect(fl.cookMin).toBe(90);
    expect(scaledCookMin(fl, 12)).toBe(127);
    expect(scaledAmount(fl, 12)).toBe(4);
    const plan = buildPlan({ dishes: [fl], eatAtMin: 1080, people: 12 });
    const cook = plan.tasks.find((t) => t.kind === 'cook')!;
    expect(cook.endMin - cook.startMin).toBe(127);
  });
  it('retter uden skalering er uændrede', () => {
    expect(scaledCookMin(byId('roedkaal'), 12)).toBe(byId('roedkaal').cookMin);
  });
});

describe('T1-2 .ics', () => {
  it('escaper efter RFC 5545', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });
  it('laver én VEVENT pr. prep og cook den 24. december', () => {
    const d = createCustomDish({ name: 'Steg, stor', prepMin: 15, cookMin: 90, restMin: 20, ovenTempC: 180 });
    const plan = buildPlan({ dishes: [d], eatAtMin: 1110 });
    const ics = buildIcs(plan.tasks, { year: 2026, now: new Date(Date.UTC(2026, 11, 1)), summary: (t) => t.dishName });
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261224T162500');
    expect(ics).toContain('DTEND:20261224T181000');
    expect(ics).toContain('SUMMARY:Steg\\, stor');
  });
  it('folder lange linjer efter oktetter og deler aldrig et tegn', () => {
    const name = 'Ænder, gæs og flæsk 🎄 '.repeat(3).trim(); // 68 tegn, under navnegrænsen på 80, men over 75 oktetter i SUMMARY
    const d = createCustomDish({ name, prepMin: 0, cookMin: 30, ovenTempC: null });
    const plan = buildPlan({ dishes: [d], eatAtMin: 1080 });
    const ics = buildIcs(plan.tasks, { year: 2026, now: new Date(Date.UTC(2026, 11, 1)), summary: (t) => t.dishName });
    const enc = new TextEncoder();
    for (const line of ics.split('\r\n')) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(ics).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain(`SUMMARY:${name.replace(/,/g, '\\,')}`);
  });
});

describe('lagring', () => {
  it('ødelagte data giver standardtilstand', () => {
    expect(parseState('{ikke json')).toEqual(DEFAULT_STATE);
    expect(parseState('[]')).toEqual(DEFAULT_STATE);
    expect(parseState(null)).toEqual(DEFAULT_STATE);
  });
  it('frasorterer ugyldige retter og gæster', () => {
    const s = parseState(
      JSON.stringify({
        selected: ['and', 3],
        custom: [{ id: 'x', name: 'Gås', prepMin: 5, cookMin: 10, restMin: 0, ovenTempC: 999 }],
        eatAt: '25:99',
        guests: [{ id: 'g', name: 'Mormor', arrival: '14:00' }, { id: 'h', name: '', arrival: '14:00' }],
        checked: ['mandel'],
        people: 8,
      }),
    );
    expect(s.selected).toEqual(['and']);
    expect(s.custom).toEqual([]);
    expect(s.eatAt).toBe('18:00');
    expect(s.guests.map((g) => g.name)).toEqual(['Mormor']);
    expect(s.people).toBe(8);
  });
});

describe('fordeling og lagring, rettelser', () => {
  it('to gæster med samme navn deler ikke tæller', () => {
    const dishes = ['waldorfsalat', 'roedkaalssalat', 'risalamande', 'aebler-svesker'].map(byId);
    const plan = buildPlan({
      dishes,
      eatAtMin: 1080,
      guests: [
        { name: 'Anne', arrivalMin: 900 },
        { name: 'Bo', arrivalMin: 900 },
      ],
    });
    const per = (n: string | null) => plan.tasks.filter((t) => t.assignee === n).length;
    expect(per(null)).toBe(2);
    expect(per('Anne')).toBe(1);
    expect(per('Bo')).toBe(1);
  });
  it('dubletter blandt gæster og egne retter frasorteres ved indlæsning', () => {
    const s = parseState(
      JSON.stringify({
        custom: [
          { id: 'and', name: 'Falsk and', prepMin: 5, cookMin: 10, restMin: 0, ovenTempC: null },
          { id: 'x', name: 'Gås', prepMin: 5, cookMin: 10, restMin: 0, ovenTempC: null },
          { id: 'x', name: 'Gås 2', prepMin: 5, cookMin: 10, restMin: 0, ovenTempC: null },
        ],
        guests: [
          { id: 'a', name: 'Mormor', arrival: '14:00' },
          { id: 'b', name: ' mormor ', arrival: '19:00' },
        ],
      }),
    );
    expect(s.custom.map((d) => d.name)).toEqual(['Gås']);
    expect(s.guests.map((g) => g.arrival)).toEqual(['14:00']);
  });
});
