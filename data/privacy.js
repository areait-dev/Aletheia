// Tabelle della pagina /privacy-cookie. Sorgente locale: se la pagina WordPress "privacy-cookie" ha un contenuto,
// prevale quello (vedi pages/privacy-cookie.js); queste tabelle servono anche alla migrazione (wordpress/privacy-html.mjs).

export const finalitaTrattamento = [
  {
    finalita: 'Riscontro a richieste inviate tramite sito, e-mail o recapiti pubblicati',
    dati: 'Dati identificativi, contatti, contenuto della richiesta',
    base: 'Esecuzione di misure precontrattuali o contrattuali; legittimo interesse al riscontro',
    conservazione: 'Per il tempo necessario al riscontro e, se rilevante, secondo i termini contrattuali/amministrativi applicabili.',
  },
  {
    finalita: 'Gestione iscrizioni, richieste informative, servizi formativi e rapporti con utenti/clienti',
    dati: 'Dati anagrafici, contatti, dati professionali, dati necessari all’erogazione del servizio',
    base: 'Contratto, misure precontrattuali, obbligo di legge',
    conservazione: 'Per la durata del rapporto e per i termini di legge applicabili.',
  },
  {
    finalita: 'Adempimenti amministrativi, fiscali e contabili',
    dati: 'Dati anagrafici, fiscali, contabili, documentazione amministrativa',
    base: 'Obbligo di legge',
    conservazione: 'Secondo i termini civilistici, fiscali e contabili applicabili.',
  },
  {
    finalita: 'Invio di comunicazioni promozionali/newsletter, ove attivo',
    dati: 'Nome, e-mail, preferenze, eventuale storico consenso',
    base: 'Consenso dell’interessato, revocabile in ogni momento',
    conservazione: 'Fino a revoca del consenso o disiscrizione.',
  },
  {
    finalita: 'Sicurezza del sito, prevenzione abusi e gestione tecnica',
    dati: 'Indirizzi IP, log tecnici, dati di navigazione strettamente necessari',
    base: 'Legittimo interesse alla sicurezza e al corretto funzionamento del sito; obbligo di legge ove applicabile',
    conservazione: 'Per tempi tecnici proporzionati, salvo necessità di accertamento illeciti.',
  },
  {
    finalita: 'Cookie e strumenti di tracciamento',
    dati: 'Identificativi online, preferenze cookie, dati di navigazione secondo le categorie indicate nella Cookie Policy',
    base: 'Cookie tecnici: legittimo interesse/funzionamento del sito; cookie non tecnici: consenso',
    conservazione: 'Secondo la durata indicata nella tabella cookie.',
  },
];

// ── Cookie Policy ───────────────────────────────────────────────────────────────────────────
// Dati ricavati dal codice e da una scansione a browser pulito (17/12/2026) sulla build del sito: senza consenso non viene
// impostato nessun cookie, solo due voci di localStorage; con tutti i consensi compaiono solo _ga e _ga_NSW74E2HE9 (395 giorni).
// Le categorie sono le stesse del pannello «Personalizza» (components/CookiePreferenze.tsx).

export const premessaCookie =
  'Il sito usa cookie e strumenti analoghi (come la memoria locale del browser) per funzionare, per misurare le visite con Google Analytics e per mostrare contenuti di terze parti come la mappa di Google Maps. I cookie tecnici non richiedono consenso; tutto il resto si attiva solo se lo scegli. Chiudere la finestra con la X o con Esc, rifiutare, scorrere la pagina o continuare a navigare NON costituisce consenso: equivale a rifiutare e il sito resta interamente utilizzabile.';

export const categorieCookie = [
  { nome: 'Tecnici', nota: 'sempre attivi, non richiedono consenso' },
  { nome: 'Statistici (Google Analytics 4)', nota: 'richiedono consenso, spenti per impostazione predefinita' },
  { nome: 'Contenuti incorporati (Google Maps)', nota: 'richiedono consenso, oppure il clic su «Mostra la mappa»; spenti per impostazione predefinita' },
];

export const notaMarketing =
  'Il sito non utilizza cookie di marketing, di profilazione né di retargeting: per questo nel pannello delle preferenze non esiste una categoria dedicata.';

export const censimentoCookie = [
  {
    categoria: 'Tecnico',
    nome: 'cookie-consent (memoria locale del browser)',
    fornitore: 'Alètheia S.r.l. (questo sito)',
    finalita: 'Ricorda le tue scelte sui cookie (categorie, data e versione della policy)',
    durata: '6 mesi, poi la finestra si ripropone',
    base: 'Non richiede consenso',
    note: '-',
  },
  {
    categoria: 'Tecnico',
    nome: 'theme (memoria locale del browser)',
    fornitore: 'Alètheia S.r.l. (questo sito)',
    finalita: 'Ricorda il tema chiaro o scuro, se lo cambi con il pulsante dedicato',
    durata: 'Fino a quando cancelli i dati del sito dal browser',
    base: 'Non richiede consenso',
    note: 'Compare solo dopo la tua scelta del tema.',
  },
  {
    categoria: 'Tecnico',
    nome: 'chatbot-opened (memoria di sessione del browser)',
    fornitore: 'Alètheia S.r.l. (questo sito)',
    finalita: 'Ricorda che l’assistente virtuale è già stato aperto in questa visita, per non ripetere l’animazione di invito',
    durata: 'Fino alla chiusura della scheda',
    base: 'Non richiede consenso',
    note: 'Compare solo dopo l’apertura dell’assistente.',
  },
  {
    categoria: 'Statistico',
    nome: '_ga',
    fornitore: 'Google Ireland Ltd. (Google Analytics 4)',
    finalita: 'Distingue le visite e produce statistiche sull’uso del sito',
    durata: '13 mesi',
    base: 'Consenso (categoria «Statistici»)',
    note: 'Impostato solo dopo il consenso; si cancella se lo revochi.',
  },
  {
    categoria: 'Statistico',
    nome: '_ga_NSW74E2HE9',
    fornitore: 'Google Ireland Ltd. (Google Analytics 4)',
    finalita: 'Mantiene lo stato della sessione di navigazione per le statistiche',
    durata: '13 mesi',
    base: 'Consenso (categoria «Statistici»)',
    note: 'Impostato solo dopo il consenso; si cancella se lo revochi.',
  },
  {
    categoria: 'Contenuti incorporati',
    nome: 'Google Maps (mappa delle sedi nella pagina Contatti)',
    fornitore: 'Google Ireland Ltd.',
    finalita: 'Mostra la mappa interattiva della sede selezionata',
    durata: 'Stabilita da Google, vedi la sua informativa',
    base: 'Consenso (categoria «Contenuti incorporati») oppure clic su «Mostra la mappa»',
    // TODO (consulente privacy): la scansione a browser pulito NON ha rilevato cookie di Google Maps (solo richieste a
    // google.com, maps.googleapis.com e maps.gstatic.com). Verificare nomi e durate in un browser reale e completare.
    note: 'Senza consenso al suo posto compare un segnaposto e nessuna richiesta a Google.',
  },
];

export const risorseEsterne =
  'Le icone del sito sono caricate da Font Awesome tramite cdnjs.cloudflare.com (Cloudflare, Inc.). È una risorsa necessaria alla visualizzazione e non imposta cookie, ma il tuo browser comunica a quel servizio il proprio indirizzo IP per scaricarle.';

export const gestioneConsenso =
  'Per impostazione predefinita sono attivi solo i cookie tecnici e tutti gli interruttori non tecnici partono spenti. Puoi cambiare o revocare le tue scelte in qualsiasi momento con il pulsante «Gestisci preferenze cookie» qui sotto o nel piè di pagina di ogni pagina. La scelta vale 6 mesi: dopo, o se cambia questa policy, la finestra ti viene riproposta.';

export const cronologiaRevisioni = [
  { rev: 'Rev. 00', data: '10/01/2022', descrizione: 'Versione pubblicata sul sito.' },
  { rev: 'Rev. 01', data: '30/04/2026', descrizione: 'Aggiornamento GDPR, Cookie Policy, consenso, tabella cookie e indicazioni operative.' },
  { rev: 'Rev. 02', data: '17/12/2026', descrizione: 'Consenso ai cookie per categoria (statistici, contenuti incorporati), tabella con i cookie realmente presenti, Google Analytics 4 e Google Maps.' },
];
