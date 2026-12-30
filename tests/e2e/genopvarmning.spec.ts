// Den flyttede rets ventetid og mulige genopvarmningsslot vises i den byggede side (SPEC.md 1.3a).
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const trin = (page: Page, dish: string, kind: string) =>
  page.locator(`[data-testid="tidsplan"] [data-testid="opgave"][data-dish="${dish}"][data-kind="${kind}"]`);

async function vaelgMenuFraFundet(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const katalog = page.getByTestId('katalog');
  for (const navn of ['And', 'Flæskesteg', 'Brunede kartofler', 'Risalamande']) {
    await katalog.getByRole('checkbox', { name: navn, exact: true }).check();
  }
  await expect(page.getByLabel('Spisetid', { exact: true })).toHaveValue('18:00');
}

test('and og flæskesteg kl. 18:00: den flyttede ret får synlig ventetid og et foreslået genopvarmningsslot', async ({ page }) => {
  await vaelgMenuFraFundet(page);

  // Flæskestegen står i ovnen til sidst. Anden flyttes og får et muligt ovnslot sidst.
  await expect(trin(page, 'Flæskesteg', 'cook')).toHaveAttribute('data-start', '16:10');
  await expect(trin(page, 'Flæskesteg', 'cook')).toHaveAttribute('data-end', '17:40');
  await expect(trin(page, 'Flæskesteg', 'reheat')).toHaveCount(0);
  await expect(trin(page, 'And', 'cook')).toHaveAttribute('data-end', '16:10');

  const hold = trin(page, 'And', 'hold');
  await expect(hold).toHaveCount(1);
  await expect(hold).toHaveAttribute('data-start', '16:30');
  await expect(hold).toHaveAttribute('data-end', '17:45');
  await expect(hold).toContainText('And venter: Hold den ordentligt varm, eller køl den hurtigt ned');
  await expect(hold).toContainText('Lad den ikke stå ved stuetemperatur.');

  const reheat = trin(page, 'And', 'reheat');
  await expect(reheat).toHaveCount(1);
  await expect(reheat).toHaveAttribute('data-start', '17:45');
  await expect(reheat).toHaveAttribute('data-end', '18:00');
  await expect(reheat).toHaveAttribute('data-temp', '160');
  await expect(reheat).toContainText('And: Varm retten helt igennem ved høj varme, til den er rygende varm');
  await expect(reheat).toContainText('Tidsrummet er plads i ovnen, ikke den tid, det tager.');
  await expect(reheat).not.toContainText('°C');

  // Advarslen øverst vises også, når der er plads i ovnen; kun konflikten kræver, at der ikke er.
  await expect(page.getByTestId('foedevaresikkerhed').getByRole('alert')).toContainText('Lang ventetid for And');
  await expect(page.getByTestId('ovnkonflikt')).toHaveCount(0);
  const flytninger = page.getByTestId('flytninger').getByTestId('flytning');
  await expect(flytninger).toHaveCount(1);
  await expect(flytninger.first()).toContainText('And: tilberedning og hvile slutter ifølge planen kl. 16:30, 1 time og 30 min før spisetid kl. 18:00.');
  await expect(flytninger.first()).toContainText('Der er plads i ovnen til at varme maden igen kl. 17:45–18:00.');
});

test('forklaringen og trinnene findes også på engelsk', async ({ page }) => {
  await vaelgMenuFraFundet(page);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(trin(page, 'And', 'reheat')).toContainText('And: Heat the dish all the way through on high heat until it is steaming hot');
  await expect(page.getByTestId('foedevaresikkerhed').getByRole('alert')).toContainText('Long wait for And');
  await expect(trin(page, 'And', 'hold')).toContainText('And is waiting: Keep it properly hot, or cool it down quickly');
  const flytning = page.getByTestId('flytninger').getByTestId('flytning').first();
  await expect(flytning).toContainText('And: cooking and resting are scheduled to finish at 16:30, 1 hour 30 min before dinner at 18:00.');
  await expect(flytning).toContainText('There is space in the oven to heat the food again at 17:45–18:00.');
});

// Public reproduction: a 5 h 40 min gap is not safe storage. Check screen and printed timetable.
test('lang ventetid uden ledig ovn: advarsel på dansk, engelsk og print', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const safety = page.getByTestId('foedevaresikkerhed');
  await expect(safety).toHaveCount(0);
  for (const navn of ['And', 'Flæskesteg', 'Kalkun', 'Flødekartofler']) {
    await page.getByTestId('katalog').getByRole('checkbox', { name: navn, exact: true }).check();
  }
  const hold = trin(page, 'Kalkun', 'hold');
  const entry = page.getByTestId('flytning').filter({ hasText: /5 timer og 40 min|5 hours 40 min/ });
  await expect(hold).toHaveAttribute('data-start', '12:20');
  await expect(hold).toHaveAttribute('data-end', '18:00');
  await expect(trin(page, 'Kalkun', 'reheat')).toHaveCount(0);
  await expect(entry).toContainText('Advarsel: Der er ikke plads i ovnen til at varme maden igen.');
  await expect(hold).toContainText('tag en ret af menuen, eller lav en ret dagen før, og køl den hurtigt ned');
  await expect(trin(page, 'Kalkun', 'cook')).toContainText('Tiden er et skøn for en fugl på højst 4,5 kg');
  await expect(safety).toBeVisible();
  await expect(safety).toContainText('ikke en fødevaresikkerhedsvurdering');
  await expect(safety.getByRole('alert')).toContainText('Ovnkonflikt for Flæskesteg, And og Kalkun');
  const adresse = 'https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne';
  await expect(safety.getByRole('link', { name: 'Fødevarestyrelsens råd' })).toHaveAttribute('href', adresse);
  await expect(page.getByTestId('fugl-kilde').getByRole('link')).toHaveAttribute('href', /^https:\/\/www\.sahealth\.sa\.gov\.au\//);
  await expect(page.getByTestId('link-adresse')).toBeHidden();
  const printArea = page.locator('[data-print-area]');
  await expect(printArea).not.toContainText('holdes varm under folie');
  await page.emulateMedia({ media: 'print' });
  await expect(safety).toBeVisible();
  await expect(entry).toBeVisible();
  await expect(hold).toBeVisible();
  await expect(hold.getByTestId('raad')).toBeVisible();
  await expect(trin(page, 'Kalkun', 'cook').getByTestId('raad')).toBeVisible();
  await expect(page.getByTestId('link-adresse')).toBeVisible();
  await expect(page.getByTestId('link-adresse')).toHaveText(adresse);
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: 'English' }).click();
  await expect(hold).toContainText('take a dish off the menu, or make a dish the day before and cool it down quickly');
  await expect(entry).toContainText('Warning: There is no space in the oven to heat the food again.');
  await expect(trin(page, 'Kalkun', 'cook')).toContainText('The time is an estimate for a bird of at most 4.5 kg');
  await expect(safety).toContainText('not a food safety assessment');
  await expect(safety.getByRole('alert')).toContainText('Oven conflict for Flæskesteg, And and Kalkun');
  await expect(printArea).not.toContainText('kept warm under foil');
  await page.emulateMedia({ media: 'print' });
  await expect(safety).toBeVisible();
  await expect(entry).toBeVisible();
  await expect(hold).toBeVisible();
});

test('to personer får fuglens fulde tid og vægt i plan, katalog og på print', async ({ page }) => {
  await vaelgMenuFraFundet(page);
  await page.getByLabel('Antal personer', { exact: true }).fill('2');
  const cook = trin(page, 'And', 'cook');
  const [start, slut] = [await cook.getAttribute('data-start'), await cook.getAttribute('data-end')];
  const min = (t: string | null) => Number(t!.slice(0, 2)) * 60 + Number(t!.slice(3));
  expect(min(slut) - min(start)).toBe(210);
  await expect(cook).toContainText('Tiden er et skøn for en fugl på højst 3,5 kg');
  await expect(cook).toContainText('Fjerkræ skal være helt gennemstegt');
  await expect(page.getByTestId('katalog').getByTestId('katalog-ret').filter({ hasText: /^And/ })).toContainText('210 min');
  await page.emulateMedia({ media: 'print' });
  await expect(cook.getByTestId('raad')).toBeVisible();
});

for (const [sprog, raad, hold] of [
  ['da', 'Lad den ikke stå ved stuetemperatur.', 'And venter: Hold den ordentligt varm'],
  ['en', 'Do not leave it at room temperature.', 'And is waiting: Keep it properly hot'],
] as const) {
  test(`køkkenvisningen og kalenderfilen har ventetiden og advarslen med (${sprog})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 24, 17, 0));
    await vaelgMenuFraFundet(page);
    if (sprog === 'en') await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('button', { name: sprog === 'da' ? 'Køkkenvisning' : 'Kitchen view' }).click();
    const koekken = page.locator('[aria-live="polite"]').filter({ hasText: '17:00' });
    await expect(koekken).toContainText(hold);
    await expect(koekken).toContainText(raad);

    const hent = page.waitForEvent('download');
    await page.getByRole('button', { name: sprog === 'da' ? 'Hent .ics' : 'Download .ics' }).click();
    const ics = readFileSync(await (await hent).path(), 'utf8').replace(/\r\n /g, '');
    const event = ics.split('BEGIN:VEVENT').find((e) => e.includes('and:hold'))!;
    expect(event).toContain(`SUMMARY:${hold}`);
    expect(event).toContain(`DESCRIPTION:${raad}`);
    expect(event).toContain('DTSTART:20261224T163000');
    expect(ics).toContain(sprog === 'da' ? 'plads i ovnen\\, ikke den tid\\, det tager' : 'space in the oven\\, not the time it takes');
  });
}
