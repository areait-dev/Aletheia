// Primo avviso sui cookie scritto nell'HTML del server (pages/_document.js, lib/cookie-script-iniziale.ts):
// visibile prima dell'idratazione solo se manca un consenso valido, clic non persi, nessun lampeggio, CLS 0, niente tracciamento prima del consenso.
// L'idratazione ritardata si simula tenendo fermi i file JavaScript di Next finché il test non li rilascia.
import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const FINESTRA = (page) => page.getByRole('dialog', { name: 'Cookie e privacy' });
const salvato = (page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('cookie-consent')));
const giorni = (n) => new Date(Date.now() - n * 864e5).toISOString();
const consenso = (over = {}) => ({ stats: true, embeds: true, marketing: false, date: giorni(1), version: 1, ...over });

/** Tiene fermi gli script di Next: restituisce `rilascia()` che li lascia partire (la pagina si idrata solo allora). */
async function tieniFermaLIdratazione(page) {
  let rilascia;
  const cancello = new Promise((r) => { rilascia = r; });
  await page.route('**/_next/static/**/*.js', async (route) => { await cancello; await route.continue().catch(() => {}); });
  return rilascia;
}
const seme = (page, valore) => page.addInitScript((v) => localStorage.setItem('cookie-consent', v), valore);
const SSR = (page) => page.locator('#cookie-ssr');

test('cookie SSR: il banner è nell\'HTML del server ma nascosto di base @rapido', async ({ request }) => {
  const html = await (await request.get('/contatti')).text();
  expect(html).toContain('id="cookie-ssr"');
  expect(html).toContain('Cookie e privacy');
  expect(html).toContain('#cookie-ssr{display:none}');
  expect((html.match(/role="dialog"/g) || []).length).toBe(1);
});

test('cookie SSR: senza JavaScript non resta nessun overlay @rapido', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/contatti');
  await expect(SSR(page)).toBeHidden();
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
  await ctx.close();
});

test('cookie SSR: prima visita, il banner è visibile e modale già prima dell\'idratazione @rapido', async ({ page }) => {
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/contatti', { waitUntil: 'commit' });
  await expect(FINESTRA(page)).toBeVisible();
  await expect(FINESTRA(page)).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('#__next')).toHaveAttribute('inert', '');
  const testoServer = await FINESTRA(page).innerText();
  rilascia();
  // dopo l'idratazione: una sola finestra, la copia del server è sparita, stesso testo
  await expect(SSR(page)).toHaveCount(0);
  await expect(FINESTRA(page)).toHaveCount(1);
  await expect(FINESTRA(page)).toBeVisible();
  expect(await FINESTRA(page).innerText()).toBe(testoServer);
  await expect(page.locator('#__next')).toHaveAttribute('inert', '');
});

test('cookie SSR: su /privacy-cookie il banner del server è una barra non modale @rapido', async ({ page }) => {
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/privacy-cookie', { waitUntil: 'commit' });
  await expect(FINESTRA(page)).toBeVisible();
  await expect(FINESTRA(page)).toHaveAttribute('aria-modal', 'false');
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
  rilascia();
  await expect(SSR(page)).toHaveCount(0);
  await expect(FINESTRA(page)).toHaveAttribute('aria-modal', 'false');
});

for (const [nome, valore] of [
  ['consenso accettato', JSON.stringify(consenso())],
  ['consenso rifiutato', JSON.stringify(consenso({ stats: false, embeds: false }))],
  ['vecchio valore «accepted»', 'accepted'],
  ['vecchio valore «rejected»', 'rejected'],
]) {
  test(`cookie SSR: con ${nome} il banner non compare mai, nemmeno prima dell'idratazione @rapido`, async ({ page }) => {
    await seme(page, valore);
    const rilascia = await tieniFermaLIdratazione(page);
    await page.goto('/chi-siamo', { waitUntil: 'commit' });
    await expect(page.locator('h1')).toBeVisible();
    await expect(SSR(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/cookie-mostra/);
    await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
    rilascia();
    await expect(SSR(page)).toHaveCount(0);
    await expect(FINESTRA(page)).toHaveCount(0);
  });
}

for (const [nome, valore] of [
  ['consenso scaduto (oltre 6 mesi)', JSON.stringify(consenso({ date: giorni(200) }))],
  ['versione della policy diversa', JSON.stringify(consenso({ version: 0 }))],
  ['valore illeggibile', '{non è json'],
  ['data non valida', JSON.stringify(consenso({ date: 'ieri' }))],
]) {
  test(`cookie SSR: con ${nome} il banner torna già prima dell'idratazione @rapido`, async ({ page }) => {
    await seme(page, valore);
    const rilascia = await tieniFermaLIdratazione(page);
    await page.goto('/chi-siamo', { waitUntil: 'commit' });
    await expect(FINESTRA(page)).toBeVisible();
    rilascia();
    await expect(SSR(page)).toHaveCount(0);
    await expect(FINESTRA(page)).toBeVisible();
  });
}

test('cookie SSR: con localStorage non disponibile il banner si mostra e la pagina funziona @rapido', async ({ page }) => {
  await page.addInitScript(() => {
    const errore = () => { throw new DOMException('negato', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: errore, configurable: true });
  });
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/chi-siamo', { waitUntil: 'commit' });
  await expect(FINESTRA(page)).toBeVisible();
  rilascia();
  await expect(SSR(page)).toHaveCount(0);
  await expect(FINESTRA(page)).toBeVisible();
  await page.keyboard.press('Escape'); // rifiutare non deve rompere nulla: la scelta vale solo per questa pagina
  await expect(FINESTRA(page)).toHaveCount(0);
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
});

for (const [pulsante, atteso] of [
  ['Accetta tutti', { stats: true, embeds: true }],
  ['Rifiuta', { stats: false, embeds: false }],
]) {
  test(`cookie SSR: il clic su «${pulsante}» prima dell'idratazione non va perso @rapido`, async ({ page }) => {
    const rilascia = await tieniFermaLIdratazione(page);
    await page.goto('/contatti', { waitUntil: 'commit' });
    await FINESTRA(page).getByRole('button', { name: pulsante }).click();
    await expect(SSR(page)).toBeHidden(); // risposta immediata, senza aspettare React
    await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
    expect(await page.evaluate(() => window.localStorage.getItem('cookie-consent'))).toBeNull(); // lo script non scrive nulla da solo
    rilascia();
    await expect.poll(() => salvato(page)).toMatchObject({ ...atteso, marketing: false, version: 1 });
    await expect(FINESTRA(page)).toHaveCount(0);
    await expect(SSR(page)).toHaveCount(0);
  });
}

test('cookie SSR: la X prima dell\'idratazione equivale a rifiutare @rapido', async ({ page }) => {
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/contatti', { waitUntil: 'commit' });
  await FINESTRA(page).getByRole('button', { name: /Chiudi e continua con i soli cookie tecnici/ }).click();
  await expect(SSR(page)).toBeHidden();
  rilascia();
  await expect.poll(() => salvato(page)).toMatchObject({ stats: false, embeds: false });
  await expect(FINESTRA(page)).toHaveCount(0);
});

test('cookie SSR: «Personalizza» prima dell\'idratazione apre il pannello delle preferenze @rapido', async ({ page }) => {
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/contatti', { waitUntil: 'commit' });
  await FINESTRA(page).getByRole('button', { name: 'Personalizza' }).click();
  rilascia();
  const p = page.getByRole('dialog', { name: 'Preferenze cookie' });
  await expect(p).toBeVisible();
  await expect(p.getByRole('switch', { name: 'Statistici' })).not.toBeChecked();
  expect(await page.evaluate(() => window.localStorage.getItem('cookie-consent'))).toBeNull();
});

test('cookie SSR: dopo l\'idratazione il focus è nella finestra e il lettore di schermo la riconosce @rapido', async ({ page }) => {
  await page.goto('/contatti');
  const f = FINESTRA(page);
  await expect(f).toBeVisible();
  await expect(f).toHaveAttribute('aria-labelledby', 'cookie-titolo');
  await expect(f).toHaveAttribute('aria-describedby', 'cookie-testo');
  await expect.poll(() => f.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))).toBe(true);
  await expect(page.locator('#cookie-titolo')).toHaveCount(1);
  await expect(page.locator('#cookie-testo')).toHaveCount(1);
});

test('cookie SSR: nessun salto di layout e nessun tracciamento prima del consenso @rapido', async ({ page }) => {
  const richieste = [];
  page.on('request', (r) => richieste.push(r.url()));
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/contatti');
  await expect(FINESTRA(page)).toBeVisible();
  await expect(SSR(page)).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__cls)).toBe(0);
  expect(richieste.filter((u) => /googletagmanager|google-analytics|\/g\/collect/.test(u))).toEqual([]);
});

test('cookie SSR: nessun errore di idratazione in console @rapido', async ({ page }) => {
  const errori = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errori.push(m.text()); });
  page.on('pageerror', (e) => errori.push(String(e)));
  for (const url of ['/contatti', '/privacy-cookie', '/corsi']) {
    await page.goto(url);
    await expect(FINESTRA(page)).toBeVisible();
  }
  expect(errori.filter((t) => /hydrat|did not match|server rendered/i.test(t))).toEqual([]);
});

test('cookie SSR: prima dell\'idratazione focus nella finestra, Esc chiude e il Tab riparte da «Salta al contenuto» @rapido', async ({ page }) => {
  const rilascia = await tieniFermaLIdratazione(page);
  await page.goto('/', { waitUntil: 'commit' });
  await expect(FINESTRA(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(SSR(page)).toBeHidden();
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Salta al contenuto' })).toBeFocused();
  rilascia();
  await expect.poll(() => salvato(page)).toMatchObject({ stats: false, embeds: false });
});
