// Google Analytics: si carica solo sul dominio vero e solo dopo il consenso alla categoria «Statistici». Il dominio è simulato servendo la build locale;
// la richiesta a Google è intercettata (nessuna visita registrata davvero).
import { test, expect } from '@playwright/test';

// Parte senza nessuna scelta sui cookie: la finestra deve comparire.
test.use({ storageState: { cookies: [], origins: [] } });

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
  const banner = page.getByRole('dialog', { name: 'Cookie e privacy' });
  await expect(banner).toBeVisible();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
  await banner.getByRole('button', { name: 'Rifiuta' }).click();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
});

test('analytics: dopo «Accetta» si carica con l\'ID del sito @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('https://www.aletheiasrl.it/contatti');
  await page.getByRole('dialog', { name: 'Cookie e privacy' }).getByRole('button', { name: 'Accetta tutti' }).click();
  await expect.poll(() => chiamate).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-NSW74E2HE9']);
});

test('analytics: fuori dal dominio vero non si carica, anche con il consenso @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('/contatti');
  await page.getByRole('dialog', { name: 'Cookie e privacy' }).getByRole('button', { name: 'Accetta tutti' }).click();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
});

test('analytics: solo «Contenuti incorporati» acceso non carica Analytics; con «Statistici» sì @rapido', async ({ page, baseURL }) => {
  const chiamate = await prepara(page, baseURL);
  await page.goto('https://www.aletheiasrl.it/contatti');
  const finestra = page.getByRole('dialog', { name: 'Cookie e privacy' });
  await finestra.getByRole('button', { name: 'Personalizza' }).click();
  const pref = page.getByRole('dialog', { name: 'Preferenze cookie' });
  await pref.getByRole('switch', { name: 'Contenuti incorporati' }).check();
  await pref.getByRole('button', { name: 'Salva preferenze' }).click();
  await page.waitForTimeout(1000);
  expect(chiamate).toEqual([]);
  await page.getByRole('button', { name: 'Gestisci preferenze cookie' }).click();
  await page.getByRole('switch', { name: 'Statistici' }).check();
  await page.getByRole('button', { name: 'Salva preferenze' }).click();
  await expect.poll(() => chiamate).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-NSW74E2HE9']);
});
