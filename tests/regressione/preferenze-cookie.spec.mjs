import { test, expect } from '@playwright/test';

// Parte senza nessuna scelta sui cookie: la finestra deve comparire.
test.use({ storageState: { cookies: [], origins: [] } });

// «Gestisci preferenze cookie» apre il pannello per categorie (senza ricaricare la pagina) e parte dalle scelte salvate.
test('cookie: «Gestisci preferenze cookie» riapre il pannello con le scelte salvate @rapido', async ({ page }) => {
  await page.goto('/privacy-cookie');
  const banner = page.getByRole('dialog', { name: 'Cookie e privacy' });
  await banner.getByRole('button', { name: 'Accetta tutti' }).click();
  await expect(banner).toHaveCount(0);
  await page.getByRole('button', { name: 'Gestisci preferenze cookie' }).first().click();
  const pannello = page.getByRole('dialog', { name: 'Preferenze cookie' });
  await expect(pannello).toBeVisible();
  await expect(pannello.getByRole('switch', { name: 'Statistici' })).toBeChecked();
  await expect(pannello.getByRole('switch', { name: 'Contenuti incorporati' })).toBeChecked();
  await pannello.getByRole('button', { name: 'Rifiuta tutti' }).click();
  const salvato = await page.evaluate(() => JSON.parse(window.localStorage.getItem('cookie-consent')));
  expect(salvato).toMatchObject({ stats: false, embeds: false, marketing: false, version: 1 });
});

test('cookie: il pulsante «Gestisci preferenze cookie» c\'è nel piè di pagina @rapido', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cookie-consent', 'rejected'));
  await page.goto('/chi-siamo');
  await page.getByRole('contentinfo').getByRole('button', { name: 'Gestisci preferenze cookie' }).click();
  await expect(page.getByRole('dialog', { name: 'Preferenze cookie' })).toBeVisible();
});
