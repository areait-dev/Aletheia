// Pulsante del Fondo Nuove Competenze, ricerca in homepage, "Scopri tutti i corsi" nel menu hamburger.
import { test, expect } from '@playwright/test';

const consenso = async (page) => page.addInitScript(() => { try { localStorage.setItem('cookie-consent', 'rejected'); } catch {} });

test('FNC: "Verifica se la tua azienda può accedere" porta al form sotto @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/formazione/fondo-nuove-competenze', { waitUntil: 'networkidle' });
  const cta = page.getByRole('link', { name: /Verifica se la tua azienda/ });
  await expect(cta).toHaveAttribute('href', '#contatta-azienda');
  await cta.click();
  await expect.poll(async () => page.evaluate(() => Math.round(document.getElementById('contatta-azienda').getBoundingClientRect().top)), { timeout: 8000 }).toBeLessThan(300);
  expect(new URL(page.url()).pathname).toBe('/formazione/fondo-nuove-competenze');
});

test('Home: la ricerca porta al catalogo e filtra @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByPlaceholder(/Cerca un corso/).fill('antincendio');
  await page.getByRole('button', { name: 'Cerca', exact: true }).click();
  await page.waitForURL(/\/corsi\?q=antincendio/);
  await expect(page.getByPlaceholder(/cerca/i).first()).toHaveValue('antincendio');
  await expect(page.locator('a[href^="/corsi/antincendio"]').first()).toBeVisible();
  const filtrati = await page.locator('a[href^="/corsi/"]:visible').count();
  await page.goto('/corsi', { waitUntil: 'networkidle' });
  expect(filtrati).toBeLessThan(await page.locator('a[href^="/corsi/"]:visible').count());
});

test('Home: ricerca per categoria senza testo @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/corsi?gruppo=fse', { waitUntil: 'networkidle' });
  await expect(page.getByText('in "Formazione Finanziata"')).toBeVisible();
});

for (const tema of ['light', 'dark']) {
  test(`Home: elenco categorie da tastiera, tema ${tema} @rapido`, async ({ page }) => {
    await consenso(page);
    await page.addInitScript((t) => localStorage.setItem('theme', t), tema);
    await page.goto('/', { waitUntil: 'networkidle' });
    const pulsante = page.locator('button[aria-haspopup="listbox"]');
    const voce = (nome) => page.getByRole('option', { name: nome, exact: true });
    const chiuso = async () => {
      await expect(pulsante).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByRole('listbox')).toBeHidden();
    };

    await pulsante.focus();
    for (const tasto of ['Enter', 'Space', 'ArrowDown']) {
      await page.keyboard.press(tasto);
      await expect(pulsante).toHaveAttribute('aria-expanded', 'true');
      await expect(voce('Tutte le categorie')).toBeFocused();
      await page.keyboard.press('Escape');
      await chiuso();
      await expect(pulsante).toBeFocused();
    }

    await page.keyboard.press('ArrowDown');
    for (const [tasto, attesa] of [['ArrowUp', 'Tutte le categorie'], ['ArrowDown', 'Formazione Finanziata'], ['End', 'Offerte di lavoro'], ['ArrowDown', 'Offerte di lavoro'], ['Home', 'Tutte le categorie']]) {
      await page.keyboard.press(tasto);
      await expect(voce(attesa)).toBeFocused();
    }
    await expect(voce('Tutte le categorie')).toHaveCSS('outline-style', 'solid'); // focus visibile anche con tabindex="-1"

    for (const [tasto, scelta] of [['Enter', 'Formazione Finanziata'], ['Space', 'Formazione Obbligatoria']]) {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press(tasto);
      await chiuso();
      await expect(pulsante).toBeFocused();
      await expect(pulsante).toHaveAccessibleName(`Categoria di ricerca: ${scelta}`);
      await page.keyboard.press('Enter');
      await expect(voce(scelta)).toBeFocused();
      await expect(voce(scelta)).toHaveAttribute('aria-selected', 'true');
    }

    // Esc non cambia la scelta; Tab chiude e passa a «Cerca».
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(pulsante).toHaveAccessibleName('Categoria di ricerca: Formazione Obbligatoria');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await chiuso();
    await expect(page.getByRole('button', { name: 'Cerca', exact: true })).toBeFocused();
  });
}

test('Menu mobile: "Scopri tutti i corsi" si vede senza scorrere @rapido', async ({ page }) => {
  await consenso(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.click('.hamburger');
  await page.getByRole('link', { name: /^Formazione/ }).first().click();
  const l = page.getByRole('link', { name: /Scopri tutti i corsi/ });
  await expect(l).toBeVisible();
  const b = await l.boundingBox();
  expect(b.y + b.height).toBeLessThanOrEqual(700);
});
