// Den flyttede ret skal være varm ved spisetid: genopvarmning og forklaring i den byggede side (SPEC.md 1.3a).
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

test('and og flæskesteg kl. 18:00: den flyttede ret holdes varm og genopvarmes lige før servering', async ({ page }) => {
  await vaelgMenuFraFundet(page);

  // Flæskestegen står i ovnen til sidst. Anden flyttes og får varmen sidst.
  await expect(trin(page, 'Flæskesteg', 'cook')).toHaveAttribute('data-start', '16:10');
  await expect(trin(page, 'Flæskesteg', 'cook')).toHaveAttribute('data-end', '17:40');
  await expect(trin(page, 'Flæskesteg', 'reheat')).toHaveCount(0);
  await expect(trin(page, 'And', 'cook')).toHaveAttribute('data-end', '16:10');

  const hold = trin(page, 'And', 'hold');
  await expect(hold).toHaveCount(1);
  await expect(hold).toHaveAttribute('data-start', '16:30');
  await expect(hold).toHaveAttribute('data-end', '17:45');
  await expect(hold).toContainText('holdes varm under folie');

  const reheat = trin(page, 'And', 'reheat');
  await expect(reheat).toHaveCount(1);
  await expect(reheat).toHaveAttribute('data-start', '17:45');
  await expect(reheat).toHaveAttribute('data-end', '18:00');
  await expect(reheat).toHaveAttribute('data-temp', '160');
  await expect(reheat).toContainText('Genopvarm');

  const flytninger = page.getByTestId('flytninger').getByTestId('flytning');
  await expect(flytninger).toHaveCount(1);
  await expect(flytninger.first()).toContainText('And er færdig kl. 16:30 og holdes varm under folie.');
  await expect(flytninger.first()).toContainText('Den får 15 min ved 160 °C fra 17:45, så den er varm kl. 18:00.');
});

test('forklaringen og trinnene findes også på engelsk', async ({ page }) => {
  await vaelgMenuFraFundet(page);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(trin(page, 'And', 'reheat')).toContainText('Reheat');
  await expect(trin(page, 'And', 'hold')).toContainText('kept warm under foil');
  const flytning = page.getByTestId('flytninger').getByTestId('flytning').first();
  await expect(flytning).toContainText('And is done at 16:30 and is kept warm under foil.');
  await expect(flytning).toContainText('It gets 15 min at 160 °C from 17:45, so it is hot at 18:00.');
});
