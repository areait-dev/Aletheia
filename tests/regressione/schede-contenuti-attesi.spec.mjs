// Contenuti attesi delle schede corso corrette il 21 dicembre 2026 (modalità, ore, titoli, FAQ). Serve a vedere SUBITO se i testi che arrivano
// da WordPress (campi testo_*, che coprono quelli di data/content/) sono quelli giusti: la suite locale legge solo i file del codice e non se ne
// accorge. Si esegue su qualunque indirizzo:
//   URL_BASE=https://www.aletheiasrl.it npx playwright test schede-contenuti-attesi
//   URL_BASE=https://<anteprima>.vercel.app VERCEL_BYPASS=<token> npx playwright test schede-contenuti-attesi   (anteprime con protezione attiva)
// Senza URL_BASE gira sulla build di prova (dati locali). Per riprodurre la produzione in locale: build con WP_URL impostato.
import { test, expect } from '@playwright/test';

if (process.env.VERCEL_BYPASS) test.use({ extraHTTPHeaders: { 'x-vercel-protection-bypass': process.env.VERCEL_BYPASS } });

/** [indirizzo, H1, ore, modalità nella scheda tecnica, frasi che devono esserci, frasi che NON devono esserci] */
const SCHEDE = [
  ['/corsi/formazione-dei-lavoratori', 'Formazione dei lavoratori', '4 ore', 'Aula · Aula virtuale · E-learning', ['Cosa prevedono gli articoli 36 e 37 del D.Lgs. 81/08?', 'Che differenza c\'è tra informazione (art. 36) e formazione (art. 37)?'], ['Aula · Aula virtuale · FAD']],
  ['/corsi/formazione-dei-lavoratori?livello=2', 'Formazione dei lavoratori', '8 ore', 'Aula · Aula virtuale · E-learning', ['anche se l\'azienda è classificata a rischio basso', 'Cosa prevedono gli articoli 36 e 37'], ['Aula · FAD · Aula virtuale']],
  ['/corsi/formazione-dei-lavoratori?livello=3', 'Formazione dei lavoratori', '12 ore', 'Aula · Aula virtuale', ['Cosa prevedono gli articoli 36 e 37'], []],
  ['/corsi/formazione-dei-lavoratori?livello=4', 'Formazione dei lavoratori', '16 ore', 'Aula · Aula virtuale', ['Cosa prevedono gli articoli 36 e 37'], []],
  ['/corsi/formazione-dei-lavoratori?livello=5', 'Formazione dei lavoratori', '6 ore', 'Aula · Aula virtuale · E-learning', ['Ogni quanto va rinnovata?'], ['Aula · Aula virtuale · FAD']],
  ['/corsi/formazione-del-preposto', 'Formazione del preposto', '12 ore', 'Aula · Aula virtuale', ['Aggiornamento biennale, minimo 6 ore'], ['La FAD non è prevista']],
  ['/corsi/formazione-del-preposto?tipo=aggiornamento', 'Formazione del preposto', '6 ore', 'Aula · Aula virtuale', ['Aggiornamento biennale, minimo 6 ore', 'ogni due anni'], ['La FAD non è prevista']],
  ['/corsi/pes-pav-lavori-elettrici', 'PES/PAV/PEI lavori elettrici', '16 ore', 'Aula', ['Corso PES, PAV, PEI per Addetti ai Lavori Elettrici Sotto Tensione'], []],
  // La variante da 12 ore non si tocca: resta com'è.
  ['/corsi/pes-pav-lavori-elettrici?livello=2', 'PES/PAV/PEI lavori elettrici', '12 ore', 'Aula', ['Corso PES, PAV per Addetti ai Lavori Elettrici in Prossimità'], []],
  ['/corsi/primo-soccorso-aziendale', 'Primo soccorso aziendale', '16 ore', 'Aula · Aula virtuale (solo teoria)', ['Per le aziende dei Gruppi B e C il corso dura invece 12 ore'], []],
  ['/corsi/primo-soccorso-aziendale?livello=2', 'Primo soccorso aziendale', '12 ore', 'Aula · Aula virtuale (solo teoria)', ['obbligatorio ogni 3 anni'], ['della durata di 4 ore', 'della durata di 6 ore']],
  ['/corsi/addetti-alla-conduzione-di-carriponte', 'Addetti alla conduzione di carriponte', '10 ore', 'Aula', [], ['Aula virtuale']],
  ['/corsi/addetti-alla-conduzione-di-carriponti-pensile-cabina', 'Addetti alla conduzione di carriponte pensile/cabina', '11 ore', 'Aula', ['Il corso si svolge interamente in presenza'], ['Aula virtuale (solo parte teorica)', 'La parte teorica è disponibile anche in aula virtuale']],
  // L'aggiornamento da 4 ore: modalità «Aula» come le altre schede in aula (prima «In presenza»; su WordPress cambia con lo script, 22 dic 2026).
  ['/corsi/addetti-alla-conduzione-di-carriponti-pensile-cabina?tipo=aggiornamento', 'Addetti alla conduzione di carriponte pensile/cabina', '4 ore', 'Aula', [], ['In presenza ·', 'Aula virtuale']],
];

for (const [url, h1, ore, modalita, presenti, assenti] of SCHEDE) {
  test(`scheda attesa: ${url} @rapido`, async ({ page }) => {
    await page.goto(url, { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first(), `${url}: H1`).toHaveText(h1);
    const scheda = page.locator('.cp-scheda-area');
    await expect(scheda, `${url}: ore`).toContainText(ore);
    // Modalità: l'elenco esatto (stesso ordine della scheda), non solo una parola presente.
    const testoScheda = (await scheda.innerText()).replace(/\s+/g, ' ');
    const riga = /MODALITÀ\s*(.+?)\s*(VALIDITÀ|ATTESTATO|PARTECIPANTI|$)/i.exec(testoScheda)?.[1];
    expect(riga, `${url}: riga Modalità`).toBe(modalita);
    const main = page.locator('main');
    for (const f of presenti) await expect(main, `${url}: deve contenere «${f}»`).toContainText(f);
    for (const f of assenti) await expect(main, `${url}: non deve contenere «${f}»`).not.toContainText(f);
  });
}
