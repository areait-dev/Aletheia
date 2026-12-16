// Piattaforma e-learning. L'indirizzo vive in un solo punto (ELEARNING_URL in data/site-options.js): i test lo leggono da lì.
import { test, expect } from '@playwright/test';
import * as cheerio from 'cheerio';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ELEARNING_URL } = require('../../data/site-options.js');

test('e-learning: l\'indirizzo è https, su un sottodominio di aletheiasrl.it, senza slash finale @rapido', () => {
  expect(ELEARNING_URL).toMatch(/^https:\/\/[a-z0-9-]+\.aletheiasrl\.it(\/[a-z0-9-]+)?$/);
});

test('e-learning: il link del footer punta alla piattaforma @rapido', async ({ request }) => {
  const $ = cheerio.load(await (await request.get('/')).text());
  const link = $('footer a').filter((_, e) => /piattaforma e-learning/i.test($(e).text()));
  expect(link).toHaveLength(1);
  expect(link.attr('href')).toBe(`${ELEARNING_URL}/`);
});

test('e-learning: il pulsante «Piattaforma» dell\'header apre il link alla piattaforma @rapido', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.cta-dropdown > button').click();
  const link = page.locator('.cta-dropdown-menu a');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('href', `${ELEARNING_URL}/`);
});

test('e-learning: /elearning2/ e ogni suo percorso fanno 301 allo stesso percorso sul nuovo indirizzo, in un solo salto @rapido', async ({ request }) => {
  const casi = [
    ['/elearning2', `${ELEARNING_URL}/`],
    ['/elearning2/', `${ELEARNING_URL}/`],
    ['/elearning2/login/index.php', `${ELEARNING_URL}/login/index.php`],
    ['/elearning2/course/view.php?id=12', `${ELEARNING_URL}/course/view.php?id=12`], // la query si conserva
    ['/elearning2/mod/quiz/view.php?id=3&page=2', `${ELEARNING_URL}/mod/quiz/view.php?id=3&page=2`],
  ];
  for (const [da, a] of casi) {
    const r = await request.get(da, { maxRedirects: 0 });
    expect(r.status(), da).toBe(301);
    // Confronto tra indirizzi normalizzati: Next scrive l'host in minuscolo e senza slash finale sulla radice (stesso indirizzo).
    expect(new URL(r.headers()['location']).href, da).toBe(new URL(a).href);
  }
});

test('e-learning: nessun altro indirizzo del sito è toccato dal redirect (/elearning resta 404, la home 200) @rapido', async ({ request }) => {
  expect((await request.get('/elearning', { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get('/', { maxRedirects: 0 })).status()).toBe(200);
});
