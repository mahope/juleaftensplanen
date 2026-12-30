// Besked om en ældre gemt plan og flere fugle ved mange personer i den byggede side.
import { expect, test, type Page } from '@playwright/test';

const KEY = 'juleaftensplanen:v1';
const GAMMEL = { selected: ['and', 'flaeskesteg'], custom: [], eatAt: '18:00', guests: [], checked: ['is'], people: 2 };

async function aabnMed(page: Page, plan: object | null) {
  await page.goto('/');
  await page.evaluate(([k, v]) => (v === null ? localStorage.clear() : localStorage.setItem(k as string, v as string)), [KEY, plan && JSON.stringify(plan)]);
  await page.reload();
}

test('en gammel gemt plan giver besked, til gæsten har set den', async ({ page }) => {
  await aabnMed(page, GAMMEL);
  const besked = page.getByTestId('gammel-plan');
  await expect(besked).toContainText('Tiderne i din gemte plan kan være ændret');
  await expect(besked).toContainText('hent eller print den igen');
  // Planen selv er uændret, og beskeden overlever både en ændring og en genindlæsning.
  await expect(page.getByLabel('Antal personer', { exact: true })).toHaveValue('2');
  await page.getByLabel('Antal personer', { exact: true }).fill('4');
  await page.reload();
  await expect(page.getByLabel('Antal personer', { exact: true })).toHaveValue('4');
  await expect(besked).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(besked).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'English' }).click();
  await expect(besked).toContainText('The times in your saved plan may have changed');
  await besked.getByRole('button', { name: 'OK, I have seen it' }).click();
  await expect(besked).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('tidsplan').getByTestId('opgave').first()).toBeVisible();
  await expect(besked).toHaveCount(0);
});

test('en ny gæst og en ny plan får ingen besked', async ({ page }) => {
  await aabnMed(page, null);
  await expect(page.getByTestId('gammel-plan')).toHaveCount(0);
  await page.getByTestId('katalog').getByRole('checkbox', { name: 'And', exact: true }).check();
  await page.reload();
  await expect(page.getByTestId('katalog').getByRole('checkbox', { name: 'And', exact: true })).toBeChecked();
  await expect(page.getByTestId('gammel-plan')).toHaveCount(0);
});

test('12 personer får to fugle i kataloget, planen og på print', async ({ page }) => {
  await aabnMed(page, null);
  const and = page.getByTestId('katalog').getByTestId('katalog-ret').filter({ has: page.getByRole('checkbox', { name: 'And', exact: true }) });
  await and.getByRole('checkbox').check();
  await page.getByLabel('Antal personer', { exact: true }).fill('12');
  await expect(and).toContainText('ca. 2 × 3,5 kg');
  const cook = page.locator('[data-testid="opgave"][data-dish="And"][data-kind="cook"]');
  await expect(cook).toContainText('Regn med 2 fugle på højst 3,5 kg');
  await expect(cook).toContainText('Tjek også helt inde ved lårbenet');
  await page.emulateMedia({ media: 'print' });
  await expect(cook.getByTestId('raad')).toBeVisible();
});
