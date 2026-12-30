// Hele fugle, råd ved trinnene, nedkølet steg og besked om en gammel gemt plan (SPEC.md 1.3a og T1-3, research.md "Hele fugle").
import { describe, expect, it } from 'vitest';
import { DISHES, birdsFor, buildPlan, parseTime, scaledAmount, type Dish } from '../../src/tool/plan';
import * as lager from '../../src/tool/storage';
import { taskNote, text } from '../../src/tool/text';

const byId = (id: string): Dish => DISHES.find((d) => d.id === id)!;
const eat = parseTime('18:00');
const raad = (id: string, people: number, lang: 'da' | 'en', kind = 'cook') => {
  const plan = buildPlan({ dishes: [byId(id)], eatAtMin: eat, people });
  const t = plan.tasks.find((x) => x.kind === kind)!;
  return { note: taskNote(t, plan.tasks, text[lang]), min: t.endMin - t.startMin };
};

describe('hele fugle: én til hver 6 personer', () => {
  it.each([
    ['and', 1, 1, 210],
    ['and', 2, 1, 210],
    ['and', 6, 1, 210],
    ['and', 7, 2, 227],
    ['and', 12, 2, 297],
    ['and', 20, 4, 383],
    ['kalkun', 1, 1, 205],
    ['kalkun', 2, 1, 205],
    ['kalkun', 6, 1, 205],
    ['kalkun', 7, 2, 221],
    ['kalkun', 12, 2, 290],
    ['kalkun', 20, 4, 374],
  ] as const)('%s til %i personer: %i fugl(e) og %i min i planen', (id, people, antal, min) => {
    const kg = byId(id).amount!.value;
    const da = raad(id, people, 'da');
    const en = raad(id, people, 'en');
    expect(da.min).toBe(min);
    expect(birdsFor(byId(id), people)).toEqual({ count: antal, kg, cookMin: byId(id).cookMin });
    expect(scaledAmount(byId(id), people)).toBe(antal * kg);
    for (const s of [`højst ${kg.toLocaleString('da-DK')} kg`, 'skøn', 'sæt ekstra tid af', 'helt op først.', 'En fyldt fugl skal have længere tid, og fyldet skal også være mindst 75 °C.']) expect(da.note).toContain(s);
    for (const s of [`at most ${kg.toLocaleString('en-GB')} kg`, 'estimate', 'allow extra time', 'completely first.', 'A stuffed bird needs more time, and the stuffing must also reach at least 75 °C.']) expect(en.note).toContain(s);
    if (antal > 1) {
      for (const s of [`Regn med ${antal} fugle`, 'Tiden gælder én ovn med alle fuglene i', `Én fugl er sat til ${text.da.duration(byId(id).cookMin)}`, `planen sætter ${text.da.duration(min)} af`, 'ved siden af hinanden', 'en ovn mere eller en ret færre', 'Tjek altid hver fugl']) expect(da.note).toContain(s);
      for (const s of [`Plan for ${antal} birds`, 'one oven with all the birds in it', `One bird is set to ${text.en.duration(byId(id).cookMin)}`, `sets aside ${text.en.duration(min)}`, 'side by side', 'another oven or one dish less', 'Always check every bird']) expect(en.note).toContain(s);
    }
  });
  it('ingen fugl er større end den vægt, tiden er regnet for, og alle får mindst tid nok til én', () => {
    expect(byId('and').cookMin).toBeGreaterThanOrEqual(60 * 3.5); // 60 min pr. kg, research.md
    expect(byId('kalkun').cookMin).toBeGreaterThanOrEqual(45 * 4.5); // 45 min pr. kg, research.md
    for (const id of ['and', 'kalkun'])
      for (let people = 1; people <= 50; people++) {
        const b = birdsFor(byId(id), people)!;
        expect(b.kg).toBe(byId(id).amount!.value);
        expect(b.count * 6).toBeGreaterThanOrEqual(people);
        expect((b.count - 1) * 6).toBeLessThan(people);
        expect(raad(id, people, 'da').min).toBeGreaterThanOrEqual(b.cookMin);
      }
  });
  it.each([2, 6, 12])('tegnet på, at fuglen er færdig, står ved trinnet til %i personer', (people) => {
    for (const id of ['and', 'kalkun']) {
      const da = raad(id, people, 'da').note;
      for (const s of ['Mål i den tykkeste del af låret uden at røre benet; der skal være mindst 75 °C.', 'Tjek også helt inde ved lårbenet.', 'Er kødet rødt eller lyserødt dér, eller er der under 75 °C, skal fuglen have længere tid.', 'helt gennemstegt']) expect(da).toContain(s);
      const en = raad(id, people, 'en').note;
      for (const s of ['Measure in the thickest part of the thigh without touching the bone; it must be at least 75 °C.', 'Also check right in by the thigh bone.', 'If the meat there is red or pink, or it is below 75 °C, the bird needs more time.']) expect(en).toContain(s);
    }
  });
  it('75 °C tilskrives ikke Fødevarestyrelsen', () => {
    expect(text.da.birdLink).toContain('vores råd');
    expect(text.en.birdLink).toContain('our advice');
    for (const lang of ['da', 'en'] as const) expect(text[lang].birdLink).not.toMatch(/Fødevarestyrelsen|Danish food/);
  });
});

describe('råd ved andre retter', () => {
  it('flæskestegens vægt følger tiden', () => {
    expect(raad('flaeskesteg', 2, 'da').note).toBe('Tiden er et skøn for en steg på ca. 0,7 kg. En tungere steg skal have længere tid.');
    expect(raad('flaeskesteg', 12, 'da').note).toContain('ca. 4 kg');
    expect(raad('flaeskesteg', 12, 'en').note).toContain('approx. 4 kg');
  });
  it('medisterpølse skal være gennemvarm, og risengrøden hurtigt på køl', () => {
    expect(raad('medisterpoelse', 6, 'da').note).toContain('gennemvarm helt ind i midten');
    expect(raad('medisterpoelse', 6, 'en').note).toContain('hot all the way to the centre');
    expect(raad('risalamande', 6, 'da', 'prep').note).toBe('Grøden skal være kogt forinden, kølet hurtigt ned og sat på køl.');
    expect(raad('risalamande', 6, 'en', 'prep').note).toBe('The rice pudding must be cooked beforehand, cooled quickly and put in the fridge.');
  });
});

describe('ventetid', () => {
  const plan = buildPlan({ dishes: [byId('and'), byId('flaeskesteg')], eatAtMin: eat });
  const t = (kind: string) => plan.tasks.find((x) => x.dishId === 'and' && x.kind === kind)!;
  it.each(['hold', 'reheat'])('en kølet hel steg kan ikke nå at blive varm igen: står ved %s', (kind) => {
    expect(taskNote(t(kind), plan.tasks, text.da)).toContain('En hel steg eller fugl, der er kølet ned, kan ikke nå at blive varm igen på den korte tid. Hold den varm i stedet.');
    expect(taskNote(t(kind), plan.tasks, text.en)).toContain('A whole roast or bird that has been cooled down cannot get hot again in that short time. Keep it hot instead.');
  });
  it('varm mad skal holdes på mindst 65 °C', () => {
    expect(taskNote(t('hold'), plan.tasks, text.da)).toContain('mindst 65 °C hele tiden');
    expect(taskNote(t('hold'), plan.tasks, text.en)).toContain('at least 65 °C the whole time');
    for (const s of [text.da.foodSafety, text.en.foodSafety, text.da.longWait(['And']), text.en.longWait(['And'])]) expect(s).toContain('65 °C');
  });
});

describe('besked om en gammel gemt plan', () => {
  const gammel = { selected: ['and'], custom: [], eatAt: '18:00', guests: [], checked: [], people: 2 };
  it('gives til en plan uden regelnummer, ikke til en ny, en tom eller en ødelagt', () => {
    expect(lager.isOldPlan(lager.parseState(JSON.stringify(gammel)))).toBe(true);
    expect(lager.isOldPlan(lager.parseState(JSON.stringify({ ...gammel, rules: lager.RULES_VERSION })))).toBe(false);
    expect(lager.isOldPlan(lager.parseState(JSON.stringify({ ...gammel, selected: [] })))).toBe(false);
    for (const raw of [null, '{ikke json', '[]']) expect(lager.isOldPlan(lager.parseState(raw))).toBe(false);
  });
  it('et ugyldigt regelnummer regnes for gammelt, og resten af planen læses stadig', () => {
    const s = lager.parseState(JSON.stringify({ ...gammel, rules: 'x' }));
    expect(s.rules).toBe(0);
    expect(s.selected).toEqual(['and']);
    expect(s.people).toBe(2);
  });
});
