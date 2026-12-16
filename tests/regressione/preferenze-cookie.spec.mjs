import { test, expect } from '@playwright/test';

test('cookie: «Gestisci preferenze cookie» cancella la scelta e fa ricomparire il banner @rapido', async ({ page }) => {
  await page.goto('/privacy-cookie');
  const banner = page.getByRole('dialog', { name: 'Consenso cookie' });
  await banner.getByRole('button').last().click();
  await expect(banner).toHaveCount(0);
  await page.getByRole('button', { name: 'Gestisci preferenze cookie' }).click();
  await expect(banner).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('cookie-consent'))).toBeNull();
});
