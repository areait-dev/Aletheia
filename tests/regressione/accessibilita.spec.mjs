// Accessibilità (WCAG 2.1 AA): link «Salta al contenuto», moduli, pagina della dichiarazione, chatbot chiuso fuori da Tab.
import { test, expect } from '@playwright/test';

const consenso = (page) => page.addInitScript(() => { try { localStorage.setItem('cookie-consent', 'rejected'); } catch {} });

test('a11y: il primo Tab è «Salta al contenuto» e porta al <main id="contenuto"> @rapido', async ({ page }) => {
  await consenso(page);
  for (const url of ['/', '/contatti', '/privacy-cookie', '/corsi/antincendio']) {
    await page.goto(url);
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name: 'Salta al contenuto' });
    await expect(link, url).toBeFocused();
    await expect(link, url).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page, url).toHaveURL(/#contenuto$/);
    await expect(page.locator('main#contenuto'), url).toHaveCount(1);
  }
});

test('a11y: /accessibilita ha un solo H1, i contatti per le segnalazioni e il link nel piè di pagina @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/accessibilita');
  await expect(page.getByRole('heading', { level: 1, name: 'Dichiarazione di accessibilità' })).toHaveCount(1);
  for (const sezione of ['Stato di conformità', 'Contenuti non accessibili', 'Metodo di valutazione', 'Feedback e contatti']) {
    await expect(page.getByRole('heading', { level: 2, name: sezione })).toBeVisible();
  }
  await expect(page.locator('main').getByRole('link', { name: /agid\.gov\.it/ })).toHaveAttribute('href', /agid\.gov\.it/);
  await page.goto('/chi-siamo');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Accessibilità' })).toHaveAttribute('href', '/accessibilita');
});

test('a11y: modulo contatti con required, aria-invalid, aria-describedby e focus sul primo errore @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/contatti');
  for (const id of ['nome', 'cognome', 'email', 'motivo', 'messaggio', 'privacy']) {
    const c = page.locator(`#${id}`);
    await expect(c, id).toHaveAttribute('aria-required', 'true');
    expect(await c.evaluate((el) => el.required), id).toBe(true);
  }
  // l'etichetta della casella privacy contiene «Informativa privacy» e il link si apre in una nuova scheda
  await expect(page.getByRole('checkbox', { name: /Dichiaro di aver letto l.Informativa privacy/ })).toBeVisible();
  await expect(page.locator('label[for=privacy] a')).toHaveAttribute('target', '_blank');
  await expect(page.getByText('acconsento')).toHaveCount(0);
  await expect(page.locator('#privacy')).not.toBeChecked();
  // invio vuoto: errori collegati ai campi e focus sul primo
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /Invia messaggio/i }).click();
  await expect(page.locator('#nome')).toBeFocused();
  for (const id of ['nome', 'cognome', 'email', 'motivo', 'messaggio', 'privacy']) {
    await expect(page.locator(`#${id}`), id).toHaveAttribute('aria-invalid', 'true');
    const descr = await page.locator(`#${id}`).getAttribute('aria-describedby');
    expect(descr, id).toBeTruthy();
    await expect(page.locator(`[id="${descr}"]`), id).toBeVisible();
  }
});

test('a11y: in ogni modulo i campi hanno un nome accessibile e il campo-trappola resta nascosto @rapido', async ({ page }) => {
  await consenso(page);
  for (const url of ['/richiedi-preventivo', '/reclami-proposte', '/agenzia-per-il-lavoro/servizi-alle-imprese', '/agenzia-per-il-lavoro/servizi-alla-persona', '/formazione/corsi-pa', '/iscrizione', '/contatti']) {
    await page.goto(url);
    const senzaNome = await page.evaluate(() => [...document.querySelectorAll('form input:not([type=hidden]):not([type=file]), form select, form textarea')]
      .filter((el) => !el.closest('[aria-hidden="true"]'))
      .filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby'))
      .map((el) => el.name || el.id || el.type));
    expect(senzaNome, `${url}: campi senza etichetta`).toEqual([]);
    const trappola = page.locator('form [aria-hidden="true"] input[tabindex="-1"]');
    await expect(trappola, url).toHaveCount(1);
  }
});

test('a11y: il chatbot chiuso non è raggiungibile con Tab; aperto sì @rapido', async ({ page }) => {
  await consenso(page);
  await page.goto('/');
  await expect(page.locator('.chatbot-window')).toHaveAttribute('inert', '');
  await page.getByRole('button', { name: 'Apri assistente FAQ' }).click();
  await expect(page.locator('.chatbot-window')).not.toHaveAttribute('inert', '');
  await expect(page.getByRole('region', { name: 'Assistente virtuale Alètheia' })).toBeVisible();
});
