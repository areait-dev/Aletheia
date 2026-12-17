// Testi della pagina /accessibilita (dichiarazione di accessibilità). Da aggiornare dopo ogni verifica, insieme alla data.

export const DATA_DICHIARAZIONE = '17 dicembre 2026';

export const STATO_CONFORMITA =
  'Il sito è parzialmente conforme alle WCAG 2.1 livello AA e alla norma EN 301 549 (v3.2.1), per i motivi elencati nella sezione «Contenuti non accessibili». La valutazione è un’autovalutazione di Alètheia S.r.l.: non è stata svolta da un soggetto terzo.';

export const CONTENUTI_NON_ACCESSIBILI = [
  {
    titolo: 'Documenti PDF dell’archivio',
    testo: 'I bandi, gli avvisi e gli altri documenti scaricabili dall’archivio sono file PDF, in parte scansioni o prodotti da enti esterni: non tutti sono marcati per i lettori di schermo. Non sono stati verificati uno per uno. Se ti serve un documento in forma accessibile, scrivici e te lo forniamo in un formato adatto.',
  },
  {
    titolo: 'Mappa di Google Maps',
    testo: 'La mappa interattiva nella pagina Contatti è un servizio di Google e non dipende dal nostro codice. Le stesse informazioni (indirizzo, telefono, orari) sono scritte come testo nella pagina, accanto alla mappa.',
  },
  {
    titolo: 'Pagine non verificate una per una',
    testo: 'Le altre pagine del sito (per esempio le singole schede dei corsi, le notizie e le pagine dell’archivio) usano gli stessi modelli e componenti di quelle verificate, ma non sono state controllate singolarmente: possono esserci difetti non ancora rilevati, soprattutto nei contrasti di colore dei testi più piccoli.',
  },
  {
    titolo: 'Verifica manuale con lettori di schermo',
    testo: 'Le prove con lettori di schermo (NVDA, VoiceOver, TalkBack) non sono ancora state svolte in modo sistematico: la verifica è stata fatta con strumenti automatici e da tastiera.',
  },
];

export const METODO_VALUTAZIONE =
  'La valutazione è stata fatta da Alètheia S.r.l. il 17 dicembre 2026 su un campione di 14 pagine rappresentative (home, Contatti, Privacy e Cookie Policy, scheda e catalogo dei corsi, News, Chi siamo, i moduli di preventivo, iscrizione, reclami, candidatura, richiesta azienda e corsi per la PA, e questa pagina), nei temi chiaro e scuro, con questi strumenti:';

export const STRUMENTI_VERIFICA = [
  'axe-core (verifica automatica dei criteri WCAG 2.1 A e AA)',
  'prove di navigazione solo da tastiera (ordine del focus, focus visibile, finestra dei cookie, moduli)',
  'misura dei rapporti di contrasto di testi e componenti (soglie 4,5:1 e 3:1)',
  'controllo del reflow a 320 px di larghezza e dello zoom al 200%',
];
