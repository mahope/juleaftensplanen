// Den flyttede rets ventetid og mulige genopvarmningsslot vises i den byggede side (SPEC.md 1.3a).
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
  await expect(hold).toContainText('ventetid (afklar sikker opbevaring)');

  const reheat = trin(page, 'And', 'reheat');
  await expect(reheat).toHaveCount(1);
  await expect(reheat).toHaveAttribute('data-start', '17:45');
  await expect(reheat).toHaveAttribute('data-end', '18:00');
  await expect(reheat).toHaveAttribute('data-temp', '160');
  await expect(reheat).toContainText('Planlagt genopvarmning');

  await expect(page.getByTestId('ovnkonflikt')).toHaveCount(0);
  const flytninger = page.getByTestId('flytninger').getByTestId('flytning');
  await expect(flytninger).toHaveCount(1);
  await expect(flytninger.first()).toContainText('And: tilberedning og hvile slutter ifølge planen kl. 16:30, 90 min før spisetid kl. 18:00.');
  await expect(flytninger.first()).toContainText('Foreslået ovntid til genopvarmning: 15 min ved 160 °C, kl. 17:45–18:00. Tiden garanterer ikke, at retten er gennemvarm.');
});

test('forklaringen og trinnene findes også på engelsk', async ({ page }) => {
  await vaelgMenuFraFundet(page);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(trin(page, 'And', 'reheat')).toContainText('Planned reheating');
  await expect(trin(page, 'And', 'hold')).toContainText('waiting time (plan safe storage)');
  const flytning = page.getByTestId('flytninger').getByTestId('flytning').first();
  await expect(flytning).toContainText('And: cooking and resting are scheduled to finish at 16:30, 90 min before dinner at 18:00.');
  await expect(flytning).toContainText('Suggested oven slot for reheating: 15 min at 160 °C, 17:45–18:00. The time does not guarantee that the dish is heated through.');
});

// Public reproduction: a 4 h 40 min gap is not safe storage. Check screen and printed timetable.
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
  const entry = page.getByTestId('flytning').filter({ hasText: '280 min' });
  await expect(hold).toHaveAttribute('data-start', '13:20');
  await expect(hold).toHaveAttribute('data-end', '18:00');
  await expect(trin(page, 'Kalkun', 'reheat')).toHaveCount(0);
  await expect(entry).toContainText('Ingen ledig ovntid til genopvarmning. Tilpas planen, før du bruger den.');
  await expect(hold).toContainText('afklar sikker opbevaring');
  await expect(safety).toBeVisible();
  await expect(safety).toContainText('ikke en fødevaresikkerhedsvurdering');
  await expect(safety.getByRole('alert')).toContainText('Ovnkonflikt');
  await expect(safety.getByRole('link')).toHaveAttribute('href', /^https:\/\/www\.foedevarestyrelsen\.dk\//);
  const printArea = page.locator('[data-print-area]');
  await expect(printArea).not.toContainText('holdes varm under folie');
  await page.emulateMedia({ media: 'print' });
  await expect(safety).toBeVisible();
  await expect(entry).toBeVisible();
  await expect(hold).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  await page.getByRole('button', { name: 'English' }).click();
  await expect(hold).toContainText('plan safe storage');
  await expect(entry).toContainText('No available oven time for reheating. Adjust the plan before using it.');
  await expect(safety).toContainText('not a food safety assessment');
  await expect(safety.getByRole('alert')).toContainText('Oven conflict');
  await expect(printArea).not.toContainText('kept warm under foil');
  await page.emulateMedia({ media: 'print' });
  await expect(safety).toBeVisible();
  await expect(entry).toBeVisible();
  await expect(hold).toBeVisible();
});
