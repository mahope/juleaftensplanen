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
