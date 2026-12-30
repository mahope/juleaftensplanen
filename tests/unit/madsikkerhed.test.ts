// Stegetid for fjerkræ, lang ventetid og råd i planen, kalenderfilen og på engelsk (SPEC.md 1.3a og T1-3).
import { describe, expect, it } from 'vitest';
import { buildIcs } from '../../src/tool/ics';
import { DISHES, buildPlan, createCustomDish, parseTime, scaledAmount, scaledCookMin, type Dish, type Plan } from '../../src/tool/plan';
import { parseState } from '../../src/tool/storage';
import { taskNote, taskTitle, text } from '../../src/tool/text';

const byId = (id: string): Dish => DISHES.find((d) => d.id === id)!;
const eat = parseTime('18:00');
const langs = ['da', 'en'] as const;
/** Alt, hvad brugeren kan læse om planen på ét sprog. */
const alt = (plan: Plan, lang: (typeof langs)[number]): string =>
  [...plan.tasks.map((t) => `${taskTitle(t, text[lang])} ${taskNote(t, plan.tasks, text[lang])}`), ...plan.moves.map((m) => text[lang].moveText(m))].join('\n');
const kalender = (plan: Plan, lang: (typeof langs)[number]): string =>
  buildIcs(plan.tasks, {
    year: 2026,
    now: new Date(Date.UTC(2026, 11, 1)),
    summary: (t) => taskTitle(t, text[lang]),
    description: (t) => taskNote(t, plan.tasks, text[lang]),
  }).replace(/\r\n /g, '');

describe('hel and og kalkun', () => {
  for (const [id, min, kg] of [['and', 210, 3.5], ['kalkun', 205, 4.5]] as const) {
    it.each([1, 2, 4, 5, 6])(`${id} får aldrig under ${min} min (%i personer), og vægten er den, tiden gælder`, (people) => {
      expect(scaledCookMin(byId(id), people)).toBe(min);
      expect(scaledAmount(byId(id), people)).toBe(kg);
      const cook = buildPlan({ dishes: [byId(id)], eatAtMin: eat, people }).tasks.find((t) => t.kind === 'cook')!;
      expect(cook.endMin - cook.startMin).toBe(min);
      expect(cook.birds).toEqual({ count: 1, kg, cookMin: min });
      expect(taskNote(cook, [cook], text.da)).toContain(`højst ${String(kg).replace('.', ',')} kg`);
      expect(taskNote(cook, [cook], text.da)).toContain('helt gennemstegt');
      expect(taskNote(cook, [cook], text.en)).toContain(`at most ${kg} kg`);
      expect(taskNote(cook, [cook], text.en)).toContain('cooked all the way through');
    });
  }
  it('flere personer giver stadig længere tid og større vægt', () => {
    expect(scaledCookMin(byId('and'), 12)).toBe(297);
    expect(scaledAmount(byId('and'), 12)).toBe(7);
  });
  it('flæskesteg skaleres som før, også ned', () => {
    expect(scaledCookMin(byId('flaeskesteg'), 2)).toBe(52);
    expect(scaledAmount(byId('flaeskesteg'), 2)).toBe(0.7);
  });
});

const medPlads = () => buildPlan({ dishes: ['and', 'flaeskesteg'].map(byId), eatAtMin: eat });
const udenPlads = () => buildPlan({ dishes: ['and', 'flaeskesteg', 'kalkun', 'floedekartofler'].map(byId), eatAtMin: eat });
/** Retten ved 50 °C bliver skubbet af en ret ved 200 °C og venter længe. */
const lav = () => {
  const kold = createCustomDish({ name: 'Lun ret', prepMin: 0, cookMin: 120, restMin: 60, ovenTempC: 50 });
  const varm = createCustomDish({ name: 'Varm ret', prepMin: 0, cookMin: 60, restMin: 60, ovenTempC: 200 });
  return { kold, plan: buildPlan({ dishes: [varm, kold], eatAtMin: eat }) };
};

describe('genopvarmning', () => {
  it('intet sted står et fast minuttal eller en ovntemperatur for genopvarmning', () => {
    for (const plan of [medPlads(), udenPlads(), lav().plan])
      for (const lang of langs) {
        const linjer = `${alt(plan, lang)}\n${kalender(plan, lang)}`;
        expect(linjer).not.toMatch(/15 min\b/);
        for (const t of plan.tasks.filter((x) => x.kind === 'reheat')) {
          expect(`${taskTitle(t, text[lang])} ${taskNote(t, plan.tasks, text[lang])}`).not.toMatch(/°C|\d+ min/);
        }
      }
  });
  it('trinnet siger, hvad man skal gøre, og at tidsrummet kun er plads i ovnen', () => {
    const plan = medPlads();
    const t = plan.tasks.find((x) => x.kind === 'reheat')!;
    expect(taskTitle(t, text.da)).toBe('And: Varm retten helt igennem ved høj varme, til den er rygende varm');
    expect(taskNote(t, plan.tasks, text.da)).toContain('plads i ovnen, ikke den tid, det tager');
    expect(taskTitle(t, text.en)).toBe('And: Heat the dish all the way through on high heat until it is steaming hot');
    expect(taskNote(t, plan.tasks, text.en)).toContain('space in the oven, not the time it takes');
  });
  it('en ret ved 50 °C varmes aldrig sammen med en anden ret ved 50 °C', () => {
    // Ovnen står på 50 °C til en anden ret helt frem til spisning, så der kan ikke varmes op ved høj varme.
    const varm = createCustomDish({ name: 'Varm', prepMin: 0, cookMin: 60, restMin: 60, ovenTempC: 200 });
    const lun = createCustomDish({ name: 'Lun', prepMin: 0, cookMin: 120, restMin: 60, ovenTempC: 50 });
    const optaget = createCustomDish({ name: 'Optager', prepMin: 0, cookMin: 60, restMin: 0, ovenTempC: 50 });
    const plan = buildPlan({ dishes: [varm, lun, optaget], eatAtMin: eat });
    expect(plan.moves.find((m) => m.dishId === lun.id)!.waitMin).toBeGreaterThan(45);
    expect(plan.moves.find((m) => m.dishId === lun.id)!.reheat).toBeNull();
    expect(plan.tasks.some((t) => t.kind === 'reheat' && t.dishId === lun.id)).toBe(false);
  });
  it('får en ret ved lav temperatur en tom ovn, står der ingen temperatur på trinnet', () => {
    const { kold, plan } = lav();
    const move = plan.moves.find((m) => m.dishId === kold.id)!;
    expect(move.waitMin).toBeGreaterThan(45);
    expect(plan.tasks.find((x) => x.dishId === kold.id && x.kind === 'reheat')!.ovenTempC).toBeNull();
  });
});

describe('lang ventetid', () => {
  it('advarslen siger konkret, hvad man gør, både med og uden plads i ovnen', () => {
    const med = medPlads();
    const uden = udenPlads();
    const hold = (p: Plan, id: string) => p.tasks.find((t) => t.dishId === id && t.kind === 'hold')!;
    for (const [p, id] of [[med, 'and'], [uden, 'kalkun']] as const) {
      expect(taskTitle(hold(p, id), text.da)).toContain('Hold den ordentligt varm, eller køl den hurtigt ned');
      expect(taskNote(hold(p, id), p.tasks, text.da)).toContain('Lad den ikke stå ved stuetemperatur');
      expect(taskTitle(hold(p, id), text.en)).toContain('Keep it properly hot, or cool it down quickly');
      expect(taskNote(hold(p, id), p.tasks, text.en)).toContain('Do not leave it at room temperature');
    }
    const da = taskNote(hold(uden, 'kalkun'), uden.tasks, text.da);
    for (const s of ['samme temperatur', 'tag en ret af menuen', 'lav en ret dagen før, og køl den hurtigt ned', 'rygende varm']) expect(da).toContain(s);
    const en = taskNote(hold(uden, 'kalkun'), uden.tasks, text.en);
    for (const s of ['the same temperature', 'take a dish off the menu', 'make a dish the day before and cool it down quickly', 'steaming hot']) expect(en).toContain(s);
    expect(taskNote(hold(med, 'and'), med.tasks, text.da)).not.toContain('tag en ret af menuen');
  });
  it('lange tider skrives i timer og minutter', () => {
    const m = udenPlads().moves.find((x) => x.dishId === 'kalkun')!;
    expect(m.waitMin).toBe(340);
    expect(text.da.moveText(m)).toContain('5 timer og 40 min før spisetid');
    expect(text.en.moveText(m)).toContain('5 hours 40 min before dinner');
    expect(text.da.moveText(m)).not.toContain('340');
    expect(text.da.duration(60)).toBe('1 time');
    expect(text.da.duration(120)).toBe('2 timer');
    expect(text.da.duration(45)).toBe('45 min');
    expect(text.en.duration(61)).toBe('1 hour 1 min');
  });
});

describe('kalenderfilen', () => {
  it.each(langs)('har ventetiden med og advarslen i beskrivelsen (%s)', (lang) => {
    const plan = udenPlads();
    const ics = kalender(plan, lang);
    const event = ics.split('BEGIN:VEVENT').find((e) => e.includes('kalkun:hold'))!;
    expect(event).toContain('DTSTART:20261224T122000');
    expect(event).toContain('DTEND:20261224T180000');
    expect(event).toContain(lang === 'da' ? 'DESCRIPTION:Lad den ikke stå ved stuetemperatur.' : 'DESCRIPTION:Do not leave it at room temperature.');
    const steg = ics.split('BEGIN:VEVENT').find((e) => e.includes('kalkun:cook'))!;
    expect(steg).toContain(lang === 'da' ? 'helt gennemstegt' : 'cooked all the way through');
    expect(ics).not.toContain(':rest-');
  });
  it('en opgave uden råd får ingen tom beskrivelse', () => {
    const plan = buildPlan({ dishes: [byId('roedkaal')], eatAtMin: eat });
    expect(kalender(plan, 'da')).not.toContain('DESCRIPTION');
  });
});

describe('risalamande', () => {
  it('siger, at grøden skal være kogt og kølet ned forinden', () => {
    const t = buildPlan({ dishes: [byId('risalamande')], eatAtMin: eat }).tasks[0]!;
    expect(taskNote(t, [t], text.da)).toContain('Grøden skal være kogt forinden, kølet hurtigt ned og sat på køl');
    expect(taskNote(t, [t], text.en)).toContain('The rice pudding must be cooked beforehand, cooled quickly and put in the fridge');
  });
});

describe('gemte planer', () => {
  it('en plan gemt før ændringen åbner uændret', () => {
    const gemt = {
      selected: ['and', 'flaeskesteg'],
      custom: [{ id: 'egen-1', name: 'Lun ret', prepMin: 0, cookMin: 120, restMin: 0, ovenTempC: 50 }],
      eatAt: '18:30',
      guests: [{ id: 'g1', name: 'Mormor', arrival: '14:00' }],
      checked: ['mandel'],
      people: 2,
    };
    expect(parseState(JSON.stringify(gemt))).toEqual({ ...gemt, rules: 0 });
  });
});
