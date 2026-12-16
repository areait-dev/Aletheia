// Tabelle della pagina /privacy-cookie. Sorgente locale: se la pagina WordPress "privacy-cookie" ha un contenuto,
// prevale quello (vedi pages/privacy-cookie.js); queste tabelle servono anche alla migrazione (wordpress/privacy-html.mjs).

export const finalitaTrattamento = [
  {
    finalita: 'Riscontro a richieste inviate tramite sito, e-mail o recapiti pubblicati',
    dati: 'Dati identificativi, contatti, contenuto della richiesta',
    base: 'Esecuzione di misure precontrattuali o contrattuali; legittimo interesse al riscontro',
    conservazione: 'Per il tempo necessario al riscontro e, se rilevante, secondo i termini contrattuali/amministrativi applicabili.',
  },
  // BOZZA da rivedere (titolare / consulente privacy): invio dei moduli del sito tramite Resend. Le voci tra parentesi quadre sono da confermare.
  {
    finalita: 'Invio dei moduli del sito (preventivo, contatti, candidatura con CV, azienda, formazione obbligatoria, corsi PA, reclami e proposte, iscrizione e pre-iscrizione)',
    dati: 'Nome, cognome, e-mail, telefono, contenuto della richiesta, eventuale CV o allegato inserito dall’utente, indirizzo IP per la prevenzione degli abusi',
    base: 'Misure precontrattuali su richiesta dell’interessato; consenso per i dati contenuti nel CV o negli allegati; legittimo interesse alla sicurezza del modulo',
    conservazione: '[DA DEFINIRE dal Titolare: periodo di conservazione delle e-mail ricevute in info@aletheiasrl.it]. Il sito non conserva i dati dei moduli su proprio database.',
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

// BOZZA da rivedere prima della pubblicazione (NON unire a master senza revisione del Titolare o del consulente privacy).
// Testi su Resend, usati da pages/privacy-cookie.js (sezioni 1.3 e 1.4). Vanno verificati sul contratto e sul DPA di Resend:
// regione, sub-responsabili e tempi di conservazione dei log sono dichiarati dal fornitore, non dal sito.
export const trattamentoModuliResend = {
  destinatari:
    'Le richieste inviate dai moduli del sito sono trasmesse tramite il servizio di invio e-mail Resend (Resend, Inc., Stati Uniti), che agisce come responsabile del trattamento ai sensi dell’art. 28 GDPR in base a un accordo sul trattamento dei dati (DPA) sottoscritto da Alètheia S.r.l. [DA VERIFICARE: DPA accettato nella dashboard di Resend]. Resend trasmette il messaggio alla casella info@aletheiasrl.it; il sito non conserva il contenuto dei moduli su un proprio database.',
  regione:
    'Il servizio è configurato sulla regione dell’Unione Europea [DA VERIFICARE: regione EU selezionata nell’account Resend al momento dell’aggiunta del dominio].',
  conservazione:
    'Resend conserva i registri tecnici di invio per il tempo indicato nella propria informativa [DA VERIFICARE: periodo]. Le e-mail ricevute da Alètheia S.r.l. sono conservate per il tempo indicato nella tabella delle finalità.',
  extraUe:
    'Poiché il fornitore è una società con sede negli Stati Uniti, un accesso o un trasferimento di dati verso Paesi extra UE può avvenire solo con le garanzie previste dal GDPR: decisione di adeguatezza (EU-US Data Privacy Framework, se il fornitore vi aderisce) oppure clausole contrattuali standard incluse nel DPA [DA VERIFICARE: quale garanzia si applica].',
};

// BOZZA da rivedere (titolare / consulente privacy): altri fornitori usati dal sito nuovo (sezioni 1.3 e 1.4 della pagina).
export const altriFornitori = [
  'Il sito è ospitato sulla piattaforma Vercel (Vercel Inc., Stati Uniti), che tratta indirizzi IP e log tecnici necessari a erogare il servizio [DA VERIFICARE: DPA, regione di esecuzione e periodo di conservazione dei log].',
  'Previo consenso, il sito usa Google Analytics 4 (Google Ireland Limited) per statistiche di navigazione. Senza consenso lo strumento non viene caricato [DA VERIFICARE: DPA accettato nell’account Analytics, periodo di conservazione impostato, condivisione dei dati con Google].',
  'L’assistente del sito (chatbot) risponde con domande frequenti predefinite e, quando non bastano, invia il testo della domanda al servizio Gemini di Google per generare la risposta. Si invita a non inserire dati personali nella chat [DA VERIFICARE: piano e condizioni di trattamento del servizio Gemini utilizzato].',
  'Google Ireland e Vercel possono trattare dati anche al di fuori dell’Unione Europea, con le garanzie previste dal GDPR (decisione di adeguatezza EU-US Data Privacy Framework o clausole contrattuali standard) [DA VERIFICARE per ciascun fornitore].',
];

export const categorieCookie = [
  { nome: 'Cookie tecnici o strettamente necessari', nota: 'Non richiedono consenso' },
  { nome: 'Cookie di preferenza', nota: 'Richiedono consenso' },
  { nome: 'Cookie statistici/analytics', nota: 'Richiedono consenso' },
  { nome: 'Cookie di marketing/profilazione o social', nota: 'Richiedono consenso' },
  { nome: 'Contenuti incorporati (video, mappe, plugin)', nota: 'Richiedono consenso' },
];

export const censimentoCookie = [
  {
    categoria: 'Tecnico',
    nome: 'cookie-consent (memoria locale del browser)',
    fornitore: 'Alètheia S.r.l.',
    finalita: 'Memorizza la scelta espressa sul banner (accetta o rifiuta)',
    durata: 'Fino alla cancellazione da parte dell’utente',
    base: 'Non richiede consenso',
    note: '',
  },
  {
    categoria: 'Tecnico / autenticazione',
    nome: 'Cookie di login area riservata, ove utilizzata',
    fornitore: 'Alètheia S.r.l. / piattaforma sito',
    finalita: 'Gestione accesso ad area riservata e mantenimento sessione',
    durata: 'Sessione',
    base: 'Non richiede consenso',
    note: 'Verificare pagine "Accedi", piattaforma e-learning e servizi collegati.',
  },
  {
    categoria: 'Statistico',
    nome: '_ga, _ga_<ID> (Google Analytics 4)',
    fornitore: 'Google Ireland Limited',
    finalita: 'Statistiche di navigazione e prestazioni del sito',
    durata: 'Fino a 2 anni',
    base: 'Consenso preventivo',
    note: 'Caricati solo dopo «Accetta».',
  },
  {
    categoria: 'Terze parti / contenuti incorporati',
    nome: 'Video, mappe, social plugin, contenuti embedded',
    fornitore: 'YouTube/Google, Meta, altri',
    finalita: 'Visualizzazione contenuti esterni, interazione con piattaforme terze',
    durata: 'Secondo policy del terzo fornitore',
    base: 'Consenso preventivo',
    note: '',
  },
  {
    categoria: 'Marketing/profilazione',
    nome: 'Cookie pubblicitari o retargeting',
    fornitore: 'Fornitori advertising da verificare',
    finalita: 'Pubblicità personalizzata, profilazione, retargeting',
    durata: 'Secondo policy',
    base: 'Richiede consenso preventivo',
    note: 'Se assenti indicare "non utilizzati".',
  },
  {
    categoria: 'Antispam / sicurezza moduli',
    nome: 'Servizi antispam o protezione form',
    fornitore: 'Fornitore da verificare',
    finalita: 'Prevenzione spam, sicurezza form contatti o commenti',
    durata: 'Secondo configurazione',
    base: 'Tecnico se strettamente necessario, altrimenti consenso',
    note: '',
  },
];

export const cronologiaRevisioni = [
  { rev: 'Rev. 00', data: '10/01/2022', descrizione: 'Versione pubblicata sul sito.' },
  { rev: 'Rev. 01', data: '30/04/2026', descrizione: 'Aggiornamento GDPR, Cookie Policy, consenso, tabella cookie e indicazioni operative.' },
  { rev: 'Rev. 02 (BOZZA)', data: '16/12/2026', descrizione: 'Bozza: invio dei moduli tramite Resend, Google Analytics con consenso, assistente del sito, hosting, gestione delle preferenze cookie. Da rivedere prima della pubblicazione.' },
];
