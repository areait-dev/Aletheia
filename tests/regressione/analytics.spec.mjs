// Google Analytics: si carica solo sul dominio vero e solo dopo il consenso. Il dominio è simulato servendo la build locale;
// la richiesta a Google è intercettata (nessuna visita registrata davvero).
import { test, expect } from '@playwright/test';

async function prepara(page, baseURL) {
  const chiamate = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'www.googletagmanager.com') { chiamate.push(url.href); return route.fulfill({ contentType: 'text/javascript', body: '' }); }
    if (url.hostname === 'www.aletheiasrl.it') return route.fulfill({ response: await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href }) });
    if (url.hostname === new URL(baseURL).hostname) return route.continue();
    return route.abort();
  });
  return chiamate;
}

test('analytics: senza consenso o con rifiuto non si carica nulla @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('https://www.aletheiasrl.it/contatti');
  const banner = page.getByRole('dialog', { name: 'Consenso cookie' });
  await expect(banner).toBeVisible();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
  await banner.getByRole('button').first().click(); // Rifiuta
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
});

test('analytics: dopo «Accetta» si carica con l\'ID del sito @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('https://www.aletheiasrl.it/contatti');
  await page.getByRole('dialog', { name: 'Consenso cookie' }).getByRole('button').last().click(); // Accetta
  await expect.poll(() => chiamate).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-NSW74E2HE9']);
});

test('analytics: fuori dal dominio vero non si carica, anche con il consenso @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('/contatti');
  await page.getByRole('dialog', { name: 'Consenso cookie' }).getByRole('button').last().click();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
});
