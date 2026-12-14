// Acceptancetests for den byggede side. Se SPEC.md afsnit 2 og 3.
// Må kun importere @playwright/test.
import { expect, test, type Page } from '@playwright/test';

const opgaver = (page: Page) => page.locator('[data-testid="tidsplan"] [data-testid="opgave"]');
const opgave = (page: Page, dish: string, kind: 'prep' | 'cook' | 'rest') =>
  page.locator(`[data-testid="tidsplan"] [data-testid="opgave"][data-dish="${dish}"][data-kind="${kind}"]`);

async function fresh(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

async function setEatAt(page: Page, hhmm: string) {
  await page.getByLabel('Spisetid', { exact: true }).fill(hhmm);
}

async function addDish(
  page: Page,
  d: { name: string; prep: number; cook: number; rest: number; temp: number | null },
) {
  const form = page.getByTestId('egen-ret');
  await form.getByLabel('Navn på retten', { exact: true }).fill(d.name);
  await form.getByLabel('Forberedelse (minutter)', { exact: true }).fill(String(d.prep));
  await form.getByLabel('Tilberedning (minutter)', { exact: true }).fill(String(d.cook));
  await form.getByLabel('Hviletid (minutter)', { exact: true }).fill(String(d.rest));
  const oven = form.getByLabel('Bruger ovnen', { exact: true });
  if (d.temp === null) {
    await oven.uncheck();
  } else {
    await oven.check();
    await form.getByLabel('Ovntemperatur (°C)', { exact: true }).fill(String(d.temp));
  }
  await form.getByRole('button', { name: 'Tilføj ret' }).click();
}

async function addGuest(page: Page, name: string, hhmm: string) {
  const g = page.getByTestId('gaester');
  await g.getByLabel('Gæstens navn', { exact: true }).fill(name);
  await g.getByLabel('Ankomst', { exact: true }).fill(hhmm);
  await g.getByRole('button', { name: 'Tilføj gæst' }).click();
}

const toMin = (s: string | null) => {
  const m = /^(\d{2}):(\d{2})$/.exec(s ?? '');
  if (!m) throw new Error(`ugyldigt tidspunkt: ${s}`);
  return Number(m[1]) * 60 + Number(m[2]);
};

test('T0-1: kataloget har mindst 15 danske juleretter med tider og ovnbehov', async ({ page }) => {
  await fresh(page);
  const katalog = page.getByTestId('katalog');
  const retter = katalog.getByTestId('katalog-ret');
  expect(await retter.count()).toBeGreaterThanOrEqual(15);
  for (const navn of ['And', 'Flæskesteg', 'Brunede kartofler', 'Risalamande']) {
    await expect(katalog.getByRole('checkbox', { name: navn, exact: true })).toHaveCount(1);
  }
  const n = await retter.count();
  for (let i = 0; i < n; i++) {
    const tekst = (await retter.nth(i).innerText()).replace(/\s+/g, ' ');
    expect(tekst).toMatch(/\d+\s?min/);
    expect(tekst).toMatch(/\d+\s?°C|Ingen ovn/);
  }
});

test('T0-1: en valgt katalogret kommer med i tidsplanen', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('[data-testid="tidsplan"] [data-testid="opgave"][data-dish="Flæskesteg"]')).toHaveCount(0);
  await page.getByTestId('katalog').getByRole('checkbox', { name: 'Flæskesteg', exact: true }).check();
  await expect(opgave(page, 'Flæskesteg', 'cook')).toHaveCount(1);
  await expect(opgave(page, 'Flæskesteg', 'cook')).not.toHaveAttribute('data-temp', '');
});

test('T0-2: en egen ret med ovn og temperatur kommer i tidsplanen', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:00');
  await addDish(page, { name: 'Testgås', prep: 10, cook: 60, rest: 0, temp: 180 });
  const prep = opgave(page, 'Testgås', 'prep');
  const cook = opgave(page, 'Testgås', 'cook');
  await expect(prep).toHaveAttribute('data-start', '16:50');
  await expect(prep).toHaveAttribute('data-end', '17:00');
  await expect(cook).toHaveAttribute('data-start', '17:00');
  await expect(cook).toHaveAttribute('data-end', '18:00');
  await expect(cook).toHaveAttribute('data-temp', '180');
  await expect(cook).toContainText('17:00');
  await expect(cook).toContainText('Testgås');
});

test('T0-2: en egen ret uden ovn har ingen temperatur', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:00');
  await addDish(page, { name: 'Hjemmesovs', prep: 5, cook: 20, rest: 0, temp: null });
  const cook = opgave(page, 'Hjemmesovs', 'cook');
  await expect(cook).toHaveAttribute('data-start', '17:40');
  await expect(cook).toHaveAttribute('data-temp', '');
});

test('T0-2: et retnavn med HTML vises som ren tekst', async ({ page }) => {
  await fresh(page);
  const navn = '<img src=x onerror="window.__xss=1">Gås';
  await addDish(page, { name: navn, prep: 5, cook: 30, rest: 0, temp: null });
  const plan = page.getByTestId('tidsplan');
  await expect(plan).toContainText(navn);
  await expect(plan.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

test('T0-3: tidsplanen regnes baglæns fra spisetid', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:30');
  await addDish(page, { name: 'Steg', prep: 15, cook: 90, rest: 20, temp: 180 });
  await expect(opgave(page, 'Steg', 'prep')).toHaveAttribute('data-start', '16:25');
  await expect(opgave(page, 'Steg', 'cook')).toHaveAttribute('data-start', '16:40');
  await expect(opgave(page, 'Steg', 'cook')).toHaveAttribute('data-end', '18:10');
  await expect(opgave(page, 'Steg', 'rest')).toHaveAttribute('data-start', '18:10');
  await expect(opgave(page, 'Steg', 'rest')).toHaveAttribute('data-end', '18:30');

  // Ændres spisetiden, flytter hele planen med.
  await setEatAt(page, '19:00');
  await expect(opgave(page, 'Steg', 'prep')).toHaveAttribute('data-start', '16:55');
  await expect(opgave(page, 'Steg', 'rest')).toHaveAttribute('data-end', '19:00');
});

test('T0-3: en katalogret alene er klar præcis ved spisetid', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:30');
  await page.getByTestId('katalog').getByRole('checkbox', { name: 'Flæskesteg', exact: true }).check();
  const rows = page.locator('[data-testid="tidsplan"] [data-testid="opgave"][data-dish="Flæskesteg"]');
  await expect(rows.first()).toBeVisible();
  const ends = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-end')));
  const starts = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-start')));
  const endMin = ends.map(toMin);
  expect(Math.max(...endMin)).toBe(toMin('18:30'));
  for (const s of starts) expect(toMin(s)).toBeLessThan(toMin('18:30'));
});

test('T0-4: to retter ved forskellig temperatur kommer ikke i ovnen samtidig', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:00');
  await addDish(page, { name: 'Ret A', prep: 0, cook: 60, rest: 0, temp: 200 });
  await addDish(page, { name: 'Ret B', prep: 0, cook: 120, rest: 30, temp: 160 });
  await expect(opgave(page, 'Ret A', 'cook')).toHaveAttribute('data-start', '17:00');
  await expect(opgave(page, 'Ret A', 'cook')).toHaveAttribute('data-end', '18:00');
  await expect(opgave(page, 'Ret B', 'cook')).toHaveAttribute('data-start', '15:00');
  await expect(opgave(page, 'Ret B', 'cook')).toHaveAttribute('data-end', '17:00');
  const flytninger = page.getByTestId('flytninger').getByTestId('flytning');
  await expect(flytninger).toHaveCount(1);
  await expect(flytninger.first()).toContainText('Ret B');
  await expect(flytninger.first()).toContainText('Ret A');
});

test('T0-4: and og flæskesteg fra kataloget overlapper ikke i ovnen', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:30');
  const katalog = page.getByTestId('katalog');
  await katalog.getByRole('checkbox', { name: 'And', exact: true }).check();
  await katalog.getByRole('checkbox', { name: 'Flæskesteg', exact: true }).check();
  await expect(opgave(page, 'And', 'cook')).toHaveCount(1);
  await expect(opgave(page, 'Flæskesteg', 'cook')).toHaveCount(1);
  const cook = await page
    .locator('[data-testid="tidsplan"] [data-testid="opgave"][data-kind="cook"]')
    .evaluateAll((els) =>
      els.map((e) => ({ s: e.getAttribute('data-start'), e: e.getAttribute('data-end'), t: e.getAttribute('data-temp') })),
    );
  const oven = cook.filter((c) => c.t !== '' && c.t !== null);
  expect(oven.length).toBe(2);
  const [a, b] = oven as [(typeof oven)[number], (typeof oven)[number]];
  expect(a.t).not.toBe(b.t);
  const overlap = toMin(a.s) < toMin(b.e) && toMin(b.s) < toMin(a.e);
  expect(overlap).toBe(false);
  for (const c of oven) expect(toMin(c.e)).toBeLessThanOrEqual(toMin('18:30'));
  await expect(page.getByTestId('flytninger').getByTestId('flytning')).not.toHaveCount(0);
});

test('T0-5: opgaver fordeles kun til gæster, der er kommet', async ({ page }) => {
  await fresh(page);
  await setEatAt(page, '18:00');
  await addDish(page, { name: 'Kartofler', prep: 20, cook: 40, rest: 0, temp: null });
  await addDish(page, { name: 'Sovs', prep: 10, cook: 30, rest: 0, temp: null });
  await addGuest(page, 'Mormor', '15:00');
  await addGuest(page, 'Onkel', '19:00');
  await addGuest(page, 'Faster', '17:25');
  const gaester = page.getByTestId('gaester');
  await expect(gaester).toContainText('Mormor');
  await expect(gaester).toContainText('Onkel');

  await expect(opgaver(page).first()).toBeVisible();
  const rows = await opgaver(page).evaluateAll((els) =>
    els.map((e) => ({ s: e.getAttribute('data-start'), a: e.getAttribute('data-assignee') ?? '' })),
  );
  const ankomst: Record<string, string> = { Mormor: '15:00', Onkel: '19:00', Faster: '17:25' };
  for (const r of rows) {
    if (r.a === '') continue;
    expect(Object.keys(ankomst)).toContain(r.a);
    expect(toMin(r.s)).toBeGreaterThanOrEqual(toMin(ankomst[r.a]!));
  }
  expect(rows.filter((r) => r.a === 'Mormor').length).toBeGreaterThanOrEqual(1);
  expect(rows.filter((r) => r.a === 'Onkel').length).toBe(0);
});

test('T0-6: tjeklisten over ting, der ofte glemmes, kan krydses af', async ({ page }) => {
  await fresh(page);
  const liste = page.getByTestId('tjekliste');
  for (const re of [/mandel/i, /\bis\b/i, /batteri/i, /affaldss/i]) {
    await expect(liste.getByRole('checkbox', { name: re }).first()).toBeVisible();
  }
  const mandel = liste.getByRole('checkbox', { name: /mandel/i }).first();
  await expect(mandel).not.toBeChecked();
  await mandel.check();
  await expect(mandel).toBeChecked();
  await mandel.uncheck();
  await expect(mandel).not.toBeChecked();
});

test('T0-7: planen overlever en genindlæsning', async ({ page, context }) => {
  await fresh(page);
  await setEatAt(page, '19:00');
  await page.getByTestId('katalog').getByRole('checkbox', { name: 'Risalamande', exact: true }).check();
  await addDish(page, { name: 'Testgås', prep: 10, cook: 60, rest: 0, temp: 180 });
  await addGuest(page, 'Mormor', '14:00');
  await page.getByTestId('tjekliste').getByRole('checkbox', { name: /batteri/i }).first().check();
  await expect(opgave(page, 'Testgås', 'cook')).toHaveAttribute('data-start', '18:00');

  await page.reload();

  await expect(page.getByLabel('Spisetid', { exact: true })).toHaveValue('19:00');
  await expect(page.getByTestId('katalog').getByRole('checkbox', { name: 'Risalamande', exact: true })).toBeChecked();
  await expect(opgave(page, 'Testgås', 'cook')).toHaveAttribute('data-start', '18:00');
  await expect(opgave(page, 'Testgås', 'cook')).toHaveAttribute('data-temp', '180');
  await expect(page.getByTestId('gaester')).toContainText('Mormor');
  await expect(page.getByTestId('tjekliste').getByRole('checkbox', { name: /batteri/i }).first()).toBeChecked();
  expect(await context.cookies()).toEqual([]);
});

test('T0-7: ødelagte data i lagringen giver en tom plan uden fejl', async ({ page }) => {
  const fejl: string[] = [];
  page.on('pageerror', (e) => fejl.push(e.message));
  await fresh(page);
  // Gem noget, så værktøjets egen nøgle findes, og ødelæg derefter alle nøgler.
  await setEatAt(page, '19:00');
  await expect(page.getByLabel('Spisetid', { exact: true })).toHaveValue('19:00');
  await page.evaluate(() => {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!);
    for (const k of keys) localStorage.setItem(k, '{ikke json');
    localStorage.setItem('juleaftensplanen:v1', '{ikke json');
  });
  await page.reload();
  await expect(page.getByTestId('katalog')).toBeVisible();
  expect(fejl).toEqual([]);
});

test('forbud: ingen netværkskald efter indlæsning og ingen eksterne ressourcer', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL ?? page.url() ?? 'http://127.0.0.1').origin;
  const alle: string[] = [];
  page.on('request', (r) => alle.push(r.url()));
  await fresh(page);
  await page.waitForLoadState('networkidle');
  const foer = alle.length;
  await setEatAt(page, '18:30');
  await page.getByTestId('katalog').getByRole('checkbox', { name: 'And', exact: true }).check();
  await addDish(page, { name: 'Testgås', prep: 10, cook: 60, rest: 0, temp: 180 });
  await addGuest(page, 'Mormor', '14:00');
  await page.getByTestId('tjekliste').getByRole('checkbox', { name: /mandel/i }).first().check();
  await expect(opgave(page, 'Testgås', 'cook')).toHaveCount(1);
  const efter = alle
    .slice(foer)
    .filter((u) => !u.startsWith('data:') && !u.startsWith('blob:') && !/favicon/.test(u));
  expect(efter).toEqual([]);
  for (const u of alle) {
    if (u.startsWith('data:') || u.startsWith('blob:')) continue;
    expect(new URL(u).origin).toBe(origin);
  }
  expect(await context.cookies()).toEqual([]);
});
