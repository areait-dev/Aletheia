// Finestra dei cookie: scelta obbligatoria ma senza cookie wall, consenso per categoria, scadenza, migrazione.
import { test, expect } from '@playwright/test';

// Parte senza nessuna scelta sui cookie: la finestra deve comparire.
test.use({ storageState: { cookies: [], origins: [] } });

const FINESTRA = (page) => page.getByRole('dialog', { name: 'Cookie e privacy' });
const salvato = (page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('cookie-consent')));

test('cookie: alla prima visita la finestra è modale e il resto della pagina è inerte @rapido', async ({ page }) => {
  await page.goto('/contatti');
  const f = FINESTRA(page);
  await expect(f).toBeVisible();
  await expect(f).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('#__next')).toHaveAttribute('inert', '');
  await expect(f).toContainText('con le sole impostazioni predefinite, cioè senza cookie diversi da quelli tecnici');
  await expect(f.getByRole('link', { name: 'Privacy e Cookie Policy' })).toHaveAttribute('href', '/privacy-cookie');
  // tre pulsanti con la stessa evidenza: stesse dimensioni e stessi colori
  const stili = await Promise.all(['Accetta tutti', 'Rifiuta', 'Personalizza'].map((n) =>
    f.getByRole('button', { name: n }).evaluate((el) => { const c = getComputedStyle(el); const r = el.getBoundingClientRect(); return [c.color, c.backgroundColor, c.fontWeight, c.fontSize, Math.round(r.height)].join('|'); })));
  expect(new Set(stili).size).toBe(1);
  // un clic fuori non chiude
  await page.mouse.click(5, 5);
  await expect(f).toBeVisible();
});

test('cookie: la X rifiuta, chiude e dà accesso a tutto il sito @rapido', async ({ page }) => {
  await page.goto('/contatti');
  await FINESTRA(page).getByRole('button', { name: /Chiudi e continua con i soli cookie tecnici/ }).click();
  await expect(FINESTRA(page)).toHaveCount(0);
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
  expect(await salvato(page)).toMatchObject({ stats: false, embeds: false, marketing: false });
  await expect(page.getByRole('button', { name: 'Mostra la mappa' })).toBeVisible(); // segnaposto, niente iframe
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(0);
});

test('cookie: Esc equivale a rifiutare @rapido', async ({ page }) => {
  await page.goto('/contatti');
  await expect(FINESTRA(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(FINESTRA(page)).toHaveCount(0);
  expect(await salvato(page)).toMatchObject({ stats: false, embeds: false });
});

test('cookie: il focus resta dentro la finestra e il Tab fa il giro @rapido', async ({ page }) => {
  await page.goto('/contatti');
  const f = FINESTRA(page);
  await expect(f).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await f.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Shift+Tab');
  expect(await f.evaluate((el) => el.contains(document.activeElement))).toBe(true);
});

test('cookie: «Personalizza» ha gli interruttori spenti, i tecnici fissi e niente marketing @rapido', async ({ page }) => {
  await page.goto('/contatti');
  await FINESTRA(page).getByRole('button', { name: 'Personalizza' }).click();
  const p = page.getByRole('dialog', { name: 'Preferenze cookie' });
  await expect(p.getByRole('switch', { name: /Tecnici/ })).toBeChecked();
  await expect(p.getByRole('switch', { name: /Tecnici/ })).toBeDisabled();
  await expect(p.getByRole('switch', { name: 'Statistici' })).not.toBeChecked();
  await expect(p.getByRole('switch', { name: 'Contenuti incorporati' })).not.toBeChecked();
  await expect(p.getByRole('switch')).toHaveCount(3);
  await p.getByRole('switch', { name: 'Contenuti incorporati' }).check();
  await p.getByRole('button', { name: 'Salva preferenze' }).click();
  expect(await salvato(page)).toMatchObject({ stats: false, embeds: true, marketing: false, version: 1 });
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(1); // mappa subito, senza ricaricare
});

test('cookie: «Mostra la mappa» la apre senza salvare nessun consenso @rapido', async ({ page }) => {
  await page.goto('/contatti');
  await expect(FINESTRA(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(FINESTRA(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Mostra la mappa' }).click();
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(1);
  expect(await salvato(page)).toMatchObject({ embeds: false });
});

test('cookie: su /privacy-cookie il primo avviso non blocca la lettura @rapido', async ({ page }) => {
  await page.goto('/privacy-cookie');
  const f = FINESTRA(page);
  await expect(f).toBeVisible();
  await expect(f).toHaveAttribute('aria-modal', 'false');
  await expect(page.locator('#__next')).not.toHaveAttribute('inert', '');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('cookie: il vecchio valore «accepted» diventa «tutte le categorie accettate» @rapido', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('cookie-consent')) localStorage.setItem('cookie-consent', 'accepted'); });
  await page.goto('/chi-siamo');
  await expect(FINESTRA(page)).toHaveCount(0);
  expect(await salvato(page)).toMatchObject({ stats: true, embeds: true, marketing: false, version: 1 });
});

test('cookie: dopo 6 mesi o con una versione diversa la finestra torna @rapido', async ({ page }) => {
  const seme = (date, version) => page.addInitScript(([d, v]) => localStorage.setItem('cookie-consent', JSON.stringify({ stats: true, embeds: true, marketing: false, date: d, version: v })), [date, version]);
  const giorni = (n) => new Date(Date.now() - n * 864e5).toISOString();
  await seme(giorni(150), 1); // 5 mesi: ancora valida
  await page.goto('/chi-siamo');
  await expect(FINESTRA(page)).toHaveCount(0);
  const p2 = await page.context().newPage();
  await p2.addInitScript(([d]) => localStorage.setItem('cookie-consent', JSON.stringify({ stats: true, embeds: true, marketing: false, date: d, version: 1 })), [giorni(200)]);
  await p2.goto('/chi-siamo');
  await expect(FINESTRA(p2)).toBeVisible(); // oltre 6 mesi
  const p3 = await page.context().newPage();
  await p3.addInitScript(() => localStorage.setItem('cookie-consent', JSON.stringify({ stats: true, embeds: true, marketing: false, date: new Date().toISOString(), version: 0 })));
  await p3.goto('/chi-siamo');
  await expect(FINESTRA(p3)).toBeVisible(); // versione della policy cambiata
});
