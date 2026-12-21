# Aggiornamento di Next (Pages Router) – ex "Migrazione ad App Router"

## Core Web Vitals (21 dicembre 2026) – branch `seo-redirect-cwv` (Fase 4 del brief SEO)

**Fatto** (un commit per intervento, tutti annullabili con `git revert`):
- **Banner cookie scritto nell'HTML del server** (`pages/_document.js`, `components/CookiePrimoAvviso.tsx`, `lib/cookie-script-iniziale.ts`): era l'elemento LCP delle pagine interne e compariva solo dopo l'idratazione. Uno script nell'`<head>` lo mostra prima del primo disegno solo se manca un consenso valido (stesse regole di `leggiConsenso`, costanti condivise); i clic prima dell'idratazione sono ricordati e applicati da `CookieConsent`. Nessuno script di tracciamento prima del consenso. Test: `cookie-prima-idratazione.spec.mjs`. LCP mobile (throttling del browser, mediana di 5): `/corsi` 4748 → 2622 ms, pagina lavoratori 5754 → 2306, `/contatti` 4234 → 2329.
- **Immagine di testata delle news con `preload`** (non più lazy): LCP dell'articolo 3,9 → 2,4 s, Performance 78–81 → 91.
- **Prefetch automatico delle schede corso tolto** (card e sidebar di `/corsi`; resta al mouse e al tocco): 0 richieste al chunk `[slug]` senza interazione (prima 2), chunk JS caricati 22 → 13, navigazione al clic invariata (~100 ms mobile, ~66 desktop).
- **`ThemeContext`**: `localStorage` bloccato dal browser fermava l'idratazione di tutto il sito (SecurityError non gestito); ora `try/catch`.

**Misurato e NON adottato:** Font Awesome self-hosted (con e senza preload). Con il banner sistemato non è migliore di cdnjs sull'LCP (media delle 5 pagine: cdnjs 2666 ms, locale 2734/2724; sulle news il preload è peggiore, 4166 contro 3817) e i dati sono in `scripts/tmp/confronto-fa2.json`. Se si riprova: servire solo `fa-solid-900` e `fa-brands-400`, nomi versionati, cache lunga, e aggiornare `data/privacy.js` (cita cdnjs/Cloudflare).

**CLS:** 240 caricamenti (20 passate × home, `/corsi`, pagina lavoratori × mobile e desktop × prima visita e ritorno, con scorrimento fino in fondo) più 10+10 passate della home a 1440 e 1920 px: massimo 0,002, nessuna passata sopra 0,1. Picchi isolati (0,06–0,24, una passata su 25) visti una volta nelle prove con proxy non si sono riprodotti: causa non trovata. Search Console riporta CLS 0,11 su desktop per il gruppo della home: **non spiegato** da quello che si misura in laboratorio (può riguardare il vecchio sito o condizioni di rete reali); da ricontrollare in Search Console 28 giorni dopo il deploy.

**Rimandato a dopo la pubblicazione (nessuna modifica fatta):**
- **framer-motion**: 40 KB compressi (121 KB raw) caricati su `/corsi` e sulla pagina lavoratori; si può sostituire con CSS o caricare dopo l'idratazione. TBT di `/corsi` ≈ 800 ms con CPU 4x.
- **Chatbot**: 9 KB compressi caricati subito dopo l'idratazione (`dynamic`, `ssr: false`); si può rimandare all'inattività o al primo tocco.
- **Suddivisione dei contenuti dei corsi**: `pages/corsi/[slug]` pesa 513 KB raw / 122 KB compressi perché contiene i contenuti di tutti i corsi; si possono caricare per famiglia.
- ESLint: nel progetto non c'è `eslint.config.*`, quindi non gira. Non aggiunto.

## Stato finale (17 novembre 2026) – pulizia finale, branch `pulizia-finale`

**Cosa è online.** Il sito è in produzione su Vercel (`aletheiasrl.vercel.app`, build di `master`). Il dominio `aletheiasrl.it` non punta ancora a Vercel. Next 16 (Pages Router, build con webpack), dati locali con WordPress headless opzionale (`WP_URL`), moduli via Resend, chatbot Gemini, redirect 301 dal vecchio sito (`docs/mappa-redirect-301.md`). **Esito dei test su questo branch (17 novembre 2026):** `npm run build:test` riuscita; suite completa `npm run test:regressione`: 391 passati su 393 al primo giro; i 2 falliti erano i test del calendario (`calendario-foglio-pagine.spec.mjs`), che costruiscono due build proprie e a volte si fermano per un controllo di sicurezza di Next che interroga il registro npm (fallimento intermittente della build, non del codice). Rilanciato il solo file: 7 su 7 passati (1 con ripetizione). Nessun test rosso. Se capita di nuovo, rilanciare il comando; non è un difetto del sito.

**Fatto nella pulizia finale.** Tolte le pagine `/diagnostica`, `/diagnostica-b`, `/diagnostica-c`, `components/DiagnosticaPagina.js` e i test collegati (`diagnostica.spec.mjs`, `rotazione-larghezza.spec.mjs`); i tre indirizzi ora rispondono 404 (verificato in `pagina-404.spec.mjs`). Tolto il componente obsoleto `SeoHead` (la SEO la emette `SeoCentrale`). Tolti anche sei componenti mai importati (`AppleStyleNavbar`, `FormazioneValoreSection`, `JobOfferCard`, `PricingHeader`, `PricingSidebar`, `ServiceCard`). Cartella principale ripulita: documenti di design in `docs/design-system/`, script di verifica in `scripts/`, build di prova, log e file di lavoro eliminati. `CLAUDE.md` e `README.md` riallineati allo stato reale (regola dei verdi compresa); `.gitignore` aggiornato.

**Da fare SOLO al passaggio dei DNS** (le istruzioni di dettaglio sono già in questo file, non sono state ripetute qui):
- Resend: account, dominio `aletheiasrl.it` verificato, chiave API, variabili su Vercel e prove dei moduli: «Checklist lancio moduli» (sezione «Invio dei moduli via email»).
- Rilanciare `node tests/regressione/audit-segnaposto.mjs <indirizzo>` e `node tests/regressione/audit-dati-schede.mjs <indirizzo>` (sezione «Blocchi per il lancio»).
- Prova su un iPad vero, Safari compreso (sezione «iPad: viewport e scorrimento laterale»).
- Dopo il cambio dei DNS: record della posta, redirect da apex a `www`, `URL_BASE=https://… npx playwright test tests/regressione/font.spec.mjs` contro la produzione.
- Dal riepilogo del 12 novembre (`docs/riepilogo-sessione-2026-11-12.md`), da riverificare se ancora aperti: immagini che arrivano dal vecchio sito (news e avvisi) da scaricare in `public/images`; revisione della bozza privacy; «Prossimamente» in `/formazione/regionale`; loghi clienti in home (disattivati, serve il consenso).

**Diagnostica e rotazione iPad (decisione del 17 novembre 2026).** La decisione del 13 novembre (tenere `/diagnostica*` fino a 14 giorni dopo il lancio) è **superata**: le pagine sono state tolte nella pulizia finale. Il rimedio «d» per la rotazione dell'iPad è **abbandonato**: eliminati anche `lib/rotazione-larghezza.js` e il suo test, e il branch `rotazione-script-d` è **abbandonato** (non va unito: si appoggia a pagine che non esistono più). Il problema della rotazione su iPad resta quindi non risolto e non in programma; il «primo punto da riprendere dopo il lancio» più sotto è annullato.

**Punti lasciati aperti volutamente.**
- ESLint non è installato (`next lint` non esiste più in Next 16).
- 6 vulnerabilità non critiche nelle dipendenze (`npm audit`), da valutare dopo il lancio.
- Stili inline (`style={{}}`, `<style jsx>`, `onMouseEnter`) e colori esadecimali nel codice esistente: si convertono solo quando si tocca il file (regola in `CLAUDE.md`).
- File `.js` non convertiti a TypeScript.

Branch di lavoro: `migrazione-app-router` (creato da `master`). Il ramo principale del repository si chiama **`master`**, non `main`: non si fa merge né push su `master`. Si pusha solo il branch.

**Decisione del 2 novembre 2026: la migrazione all'App Router è SOSPESA.** Si fa solo la **Fase 1b**: aggiornare Next da 13.4.0 a 16 restando in Pages Router. Le Fasi 2–5 sono "rimandate" (vedi la sezione dedicata in fondo, con le note per riprenderle).

## Stato al rientro (5 novembre 2026) – da leggere per primo

**Branch `layout-scheda-corso` (da `master`, NON ancora unito: in attesa di revisione).** Due correzioni di layout sulle schede corso.
- **Riquadro di richiesta + scheda tecnica.** Cause dello spazio vuoto: (1) sotto i 992 px erano impilati, con il riquadro `max-w-sm ml-auto` spinto a destra (vuoto di 320–410 px a sinistra) e 2rem di margine sotto la scheda; (2) da 992 px il riquadro occupa due righe della griglia e, se più alto (corsi a iscrizione), l'altezza in più si divideva tra scheda tecnica e tab (vuoto di 90–100 px sotto la scheda invece di 52). Ora: **744–1099 px** scheda e riquadro sulla stessa riga, stessa altezza (±0), pulsante in fondo al riquadro, tab sotto a tutta larghezza (nota "Riceverai una conferma" fuori flusso); **sotto 744 px** impilati, riquadro a tutta larghezza (a 390 px identico); **da 1100 px** layout 70/30 sticky invariato con `grid-template-rows: auto auto 1fr` (il vuoto sotto la scheda dell'OSS scende a 52 px). A 1280–1440 px nei corsi a iscrizione la scheda (244 px) resta più bassa del riquadro (572–611 px): non forzata, il riquadro è affiancato anche alle tab.
- **Switch.** Tre tipi nelle schede: A Corso base/Aggiornamento (16 schede), B livello/variante (12 schede, 2–7 opzioni), C tab Panoramica/Moduli. Difetti misurati: pillole alte 38 o 60 px (testo a capo dentro la pillola a 390 px), capsula con raggio 9999 px che su più righe diventa un ovale, opzioni non attive senza sfondo, stato attivo con contrasto 4,05:1. Regola unica `.switch-group` / `.switch-opt` in `styles/globals.css`: altezza 44 px per tutte, una riga (etichetta lunga con "…" e `title`), il gruppo va a capo in righe ordinate, raggio concentrico 22+4=26 px, attivo #04767D con testo bianco (5,38:1).
- **Offerte di lavoro** (`/agenzia-per-il-lavoro`, "Posizioni aperte"). Causa del vuoto in produzione: dopo l'aggiornamento a React 19 il componente `Reveal` perdeva il `ref` interno (`AnimatePresence mode="popLayout"` di framer-motion ne passa uno al figlio e `...rest` lo sostituiva): l'IntersectionObserver non partiva e le schede restavano a `opacity:0`. Ora `Reveal` unisce i `ref`; le offerte sono nell'HTML (`getStaticProps`, `revalidate` 300 s, 60 s se l'API non risponde, timeout 8 s, solo link verso aletheia4job.it); senza offerte compare «Al momento non ci sono posizioni aperte» con «Candidatura spontanea» (→ `/agenzia-per-il-lavoro/servizi-alla-persona#contatta-candidato`) e il link ad aletheia4job.it; **tolto il contatore** delle posizioni. `JOBS_API_URL` (solo test, `.env.example`): la build **e il server** di test usano 2 offerte fisse (`tests/regressione/offerte-di-prova.mjs`): la pagina si rigenera ogni 5 minuti, quindi senza la variabile anche nel server i test cambierebbero col tempo.
- **"Chi siamo" di `/agenzia-per-il-lavoro`** (testo lungo + foto): componente `.split-testo-foto` in `globals.css` (telefono una colonna con foto sopra; 744–1023 px foto sopra e testo su due colonne da almeno ~45 caratteri; da 1024 px testo | foto alta quanto il testo, `object-position: 52% 50%`). Difetto solo-WebKit corretto: un elemento di griglia con `aspect-ratio` ha l'allineamento `normal` = `start`, la foto restava larga 0 su iPad/iPhone (`width:100%; justify-self:stretch`). `/chi-siamo` non ha sezioni testo+foto.
- **Controllo di `Reveal` su tutto il sito** (`node tests/regressione/audit-reveal.mjs <indirizzo> <chromium|webkit> 390,834,1440`): 103 pagine, scorse fino in fondo, Chromium e WebKit: nessun elemento resta a `opacity:0` (solo la lista categorie della ricerca in home, chiusa di proposito). **Regola di sicurezza proposta, NON applicata (in attesa di ok):** in `Reveal.tsx` (1) fail-open se il `ref` manca, (2) visibile subito se manca `IntersectionObserver`, (3) timer di 3 s che mostra gli elementi già dentro o sopra il fondo dello schermo, (4) `<noscript>` che rende visibili i Reveal senza JavaScript (oggi l'HTML ha `opacity:0` inline), (5) riduzione del movimento già gestita. Nessun cambiamento visivo in condizioni normali.
- **Verifica.** `node tests/regressione/schede-corso-layout.mjs <indirizzo>` (WebKit, 39 schede × 12 misure iPad + 390 px = 507 caricamenti): dopo 0 violazioni, sulla build di `master` 405. Suite rapida 191/191 dopo aver rigenerato i due riferimenti visivi locali (antincendio e macchine a 1440 px: +13 px di altezza per le fasce di switch). Confronto prima/dopo: cartella `Desktop\layout-scheda-corso\index.html`.

## Blocchi per il lancio: testi segnaposto e dati da completare (audit del 5 novembre 2026)

Due script a mano, da rilanciare prima dei DNS: `node tests/regressione/audit-segnaposto.mjs <indirizzo>` (testo visibile di 102 pagine + link a `#`) e `node tests/regressione/audit-dati-schede.mjs <indirizzo>` (durata/attestato/modalità di ogni scheda corso per ogni switch). Vanno lanciati su una build in esecuzione (es. `http://localhost:3101`, o l'anteprima Vercel).

**Testi segnaposto da sostituire o togliere**
1. ~~**«Contenuto dettagliato in arrivo. Nel frattempo trovi qui accanto durata, modalità e attestato.»**~~ — **RISOLTO** (5 novembre): arrivati i testi di tutti i corsi che ne erano privi. OSS e ASACOM (cartella `corsi qualificati`); Carriponte Pensile/Cabina corso e aggiornamento, Caricatori CMM aggiornamento e Raccogli frutta aggiornamento (cartella `corsi decreto attrezzature`). Il testo non compare più in nessuna pagina: `node tests/regressione/audit-segnaposto.mjs <indirizzo>` non lo trova (controllato sulla build e, dopo il deploy, sulla produzione).
2. **«Da definire» nella Validità** della scheda tecnica: ~~`patentino-fitosanitario` e `personale-alimentarista-osa`~~ — **RISOLTO** (5 novembre: «Aggiornamento ogni 5 anni» e «Aggiornamento ogni 2 anni»). **Resta `macchine-movimento-terra`** (tutte le 6 varianti: «Da definire — aggiornamento disponibile (4 ore)», e l'aggiornamento «Da ripetere periodicamente…»). Come per CMM (punto sotto) è **in attesa di conferma dal reparto formazione** («Aggiornamento ogni 5 anni» per corso base e aggiornamento): lasciata com'è finché non arriva.
3. ~~**Icone social che non portano da nessuna parte** (`href="#"`)~~ — **RISOLTO** (5 novembre): `components/FormAzienda.tsx` e `components/FormCandidato.tsx` usano `identita.social`, gli stessi quattro link del footer (Facebook, Instagram, LinkedIn, Telegram), con nome accessibile e apertura in nuova scheda; test `social.spec.mjs` sulle 4 pagine (`/agenzia-per-il-lavoro/servizi-alla-persona`, `/servizi-alle-imprese`, `/formazione/fondi-interprofessionali`, `/formazione/fondo-nuove-competenze`).
4. **«Prossimamente»** nelle card dei programmi senza pagina di `/formazione/regionale`: da confermare se è uno stato reale o un segnaposto.
5. **Sezione «Loghi clienti»** della home disattivata con `{false && …}` e un `TODO` («riattivare con loghi reali dopo consenso clienti», `pages/index.js`): non si vede, ma va deciso.
6. **«Partecipanti»** nelle schede: assente su Raccogli frutta (aggiornamento) e sulle altre schede elencate sotto; OSS e ASACOM mostrano «Minimo 15 persone», Carriponte Pensile/Cabina e Caricatori CMM (aggiornamento) «Max 30 persone» ereditato dal base.

Falsi positivi dello script (testo vero, non segnaposto): «le novità in arrivo con il DDL Semplificazioni» (notizia), «per aiutarti a definire il tuo percorso» (servizi alla persona). Nessun «lorem ipsum» nel sito.

**Dati delle schede corso da chiedere al reparto formazione (non inventare le ore)**
- **OSS** — contenuto completo dal documento del 5 novembre. **Durata 1000 ore** (dal documento, prima la pagina mostrava «Qualifica Riconosciuta»). **Ore dei moduli NON pubblicate**: il documento dà «4 ore» all'area socioculturale, «7 ore» a quella tecnico-operativa e nulla a quella relazionale, valori incompatibili con 1000 ore (nei dati di dettaglio i moduli sommavano 800): nella tabella compare «—». **Chiedere la ripartizione ufficiale delle ore.**
- **ASACOM** — contenuto completo dal documento del 5 novembre, ma **il documento non indica la durata**: non viene mostrata (né nella scheda tecnica né sotto il titolo; prima compariva «Qualifica Riconosciuta»), e le ore dei 9 moduli sono «—». Nei dati di dettaglio del sito c'era «600 ore» (moduli 80+150+120+250, diversi dai 9 del documento): **chiedere la durata ufficiale e le ore dei moduli**. L'attestato è ricavato dal testo («qualifica professionale di Assistente all'Autonomia e alla Comunicazione»).
- **ICDL DigComp 2.2** — nessuna durata nella scheda tecnica; sotto il titolo compare «Esame in Sede» (non sono ore). **ICDL Update** — nessuna durata; sotto il titolo «In sede», uguale alla Modalità. **Chiedere la durata della sessione d'esame, o decidere di non mostrarla.**
- ~~**Antincendio, tre varianti «Aggiornamento»** (Livello 1, 2, 3)~~ — **RISOLTO** (5 novembre, dati confermati dal reparto formazione): modalità, attestato, validità e partecipanti max sono quelli del rispettivo corso base, **ereditati dal codice** (regola sotto), non copiati nelle schede.
- **Conduttore d'Impresa Agricola** — attestato **«Conduttore d’Impresa Agricola – Qualifica 3 EQF»** e modalità **FAD** (reparto formazione, 5 novembre). Ha UNA sola variante (niente corso base/aggiornamento), quindi nessuna ereditarietà: il valore è proprio (`data/content/psr-content.js`). Manca ancora il numero di partecipanti.
- **Partecipanti mancante**: BLSD, Conduttore d'Impresa Agricola, DPI 3ª categoria, Formazione per formatore, ICDL DigComp 2.2, ICDL Update, Raccogli frutta (aggiornamento: famiglia separata, non eredita).
- **Carriponte Pensile/Cabina (aggiornamento) e Caricatori CMM (aggiornamento)** — la scheda tecnica ora eredita dal corso base attestato, validità e partecipanti max (regola sotto); la modalità resta la propria («In presenza»). **CMM, validità — IN ATTESA DI CONFERMA del reparto formazione, lasciata com'è:** il base ha «Aggiornamento disponibile (4 ore, pagina dedicata)», che l'aggiornamento eredita e che sull'aggiornamento stesso suona strana; la FAQ del documento dell'aggiornamento parla di «aggiornamento quinquennale», quindi la proposta è «Aggiornamento ogni 5 anni» per corso base e aggiornamento (stessa decisione di Macchine movimento terra). **Raccogli frutta (aggiornamento) — DA CHIEDERE:** è una famiglia separata dalla CRF da 8 ore, non ha un base da cui ereditare, quindi attestato, validità e partecipanti max restano da chiedere al reparto formazione. Il corso base **Carriponte Pensile/Cabina (11 ore)** è completo.
- **Modalità incoerente**: Caricatori CMM, corso base «Aula» e aggiornamento «In presenza».
- Tutte le altre schede (e tutte le combinazioni di switch) hanno durata in ore, attestato e modalità coerenti.

## Contenuti dei corsi decreto attrezzature (5 novembre 2026) – branch `contenuti-corsi`

Arrivati dal reparto formazione (cartella `NUOVO SITO ALETHEIA\CONTENUTI DEF\corsi decreto attrezzature`, 4 file Word). Testi copiati **senza modifiche** (137 frasi controllate in automatico contro il testo estratto dai Word) in `data/content/`:
- `addetti-conduzione-carriponti-pensile-cabina-content.js` (corso 11 ore) e `...-aggiornamento-content.js` (4 ore), famiglia `addetti-alla-conduzione-di-carriponti-pensile-cabina`;
- `addetti-caricatori-movimentazione-di-materiali-cmm-aggiornamento-content.js` (4 ore), aggiunto alla famiglia CMM esistente;
- `addetti-macchina-raccogli-frutta-aggiornamento-content.js` (4 ore), famiglia separata dalla CRF da 8 ore.
Test: `contenuti-attrezzature.spec.mjs`. Ogni file riporta in testa fonte e punti da confermare.

**Regola: gli aggiornamenti ereditano dal corso base** (`lib/ereditarieta-contenuti.ts`, usata da `pages/corsi/[slug].js`; 5 novembre 2026, dati confermati dal reparto formazione per Antincendio). Una variante di AGGIORNAMENTO prende dal corso base dello STESSO livello **modalità, attestato, validità e partecipanti** (massimo o minimo: sono lo stesso dato) quando la sua scheda in `data/content/` non li indica; un valore indicato nell'aggiornamento ha sempre la precedenza (es. «Da ripetere ogni 5 anni», «In presenza»). Durata, descrizione, destinatari, obiettivi, FAQ e programma non si ereditano. Vale per tutte le famiglie con corso e aggiornamento nello stesso livello (16 oggi) e per i corsi futuri, **senza copiare nulla a mano**. Non c'è ereditarietà tra famiglie diverse. Effetti misurati: cambiano 6 schede (3 aggiornamenti Antincendio, Carriponte Pensile/Cabina e Caricatori CMM aggiornamento, Conduttore per l'attestato). Test: `ereditarieta.spec.mjs`.

**Da confermare con il reparto formazione**
- **Abbinamento dei due file «Carroponte»**: il titolo dice «Carroponte», ma il corso dura 11 ore e cita «comando pensile, radiocomando e/o comando in cabina»: l'ho abbinato a **Carriponte Pensile/Cabina (11 ore)**, non al «Carriponte» da 10 ore (che ha già i suoi testi, scritti per il vecchio Accordo: 2 ore giuridico-normative + 2 pratiche). Se i nuovi testi dovevano sostituire anche quelli del «Carriponte» da 10 ore, va deciso.
- **Mancano nei documenti** (non inseriti): attestato, validità e partecipanti max di **Raccogli frutta (aggiornamento)**; per Carriponte Pensile/Cabina e Caricatori CMM (aggiornamento) valgono quelli del corso base (ereditati).
- **Raccogli frutta, aggiornamento**: il 2° punto di «A chi è rivolto» parla di «conseguire l'abilitazione» in un corso di aggiornamento (per chi è già abilitato).
- **«Luogo del corso (click che si apre la mappa)»** (nel documento da 11 ore, «da inserire solo nei corsi in aula»): il sito non ha ancora quel blocco in nessun corso, quindi non è stato inserito.
- **Modalità degli aggiornamenti**: «In presenza», ricavata dal testo («si svolge esclusivamente in presenza»).
- Date normative nei testi (Accordo Stato-Regioni del 17 aprile 2025; «dal 24 maggio 2026» per il carroponte): riportate come nei documenti, non verificate.

## Stato al rientro (5 novembre 2026, mattina)

**Branch `iscrizione-corsi`, unito in `master` il 5 novembre.** Corregge la pre-iscrizione del 4 novembre: i corsi del catalogo sono ISCRIZIONI, solo gli avvisi (se la prevedono) sono PRE-ISCRIZIONI.
- **Iscrizione** (corsi del catalogo con `enrollOnly`: OSS, ASACOM, Conduttore d'Impresa Agricola, BLSD): pulsante "Iscriviti" → `/iscrizione?corso=<titolo>`, oggetto `[Sito] Iscrizione: <corso>`, titolo pagina "Iscrizione al corso". **Pre-iscrizione** (avvisi): `/pre-iscrizione?corso=<avviso>`, oggetto `[Sito] Pre-iscrizione: <avviso>`, con la nota che non garantisce il posto e che seguono requisiti e graduatorie. **Un solo modulo**: `components/ModuloIscrizione.js` (prop `tipo`, testi in `TESTI`), due pagine sottili (`pages/iscrizione.js`, `pages/pre-iscrizione.js`: ognuna ha il proprio H1 nell'HTML pre-renderizzato), due tipi in `lib/moduli.ts` che condividono i campi (`campiIscrizione`), due rotte `pages/api/moduli/iscrizione.ts` e `preiscrizione.ts` (otto moduli in tutto, nove con questo).
- **Avvisi: oggi nessuno prevede la pre-iscrizione** (l'Avviso 1/2026 POC è un bando, non un corso: pulsante e nota tolti). Il campo `preiscrizione` della scheda d'archivio resta, **falso di default** (anche su WordPress: ACF `scheda_preiscrizione`), con `preiscrizioneScadenza` (`AAAA-MM-GG`, inclusa, ora italiana; ACF `scheda_preiscrizione_scadenza`). **Regola automatica**: pre-iscrizione attiva ma scadenza passata → al posto del pulsante "Pre-iscrizioni chiuse", senza link (`lib/preiscrizione.ts`; la pagina è statica/ISR, quindi lo stato si ricalcola anche nel browser). Per attivarla su un avviso: `preiscrizione: true` in `data/archivio-schede.js` (o il campo in WordPress).
- **Link `corsi.aletheiasrl.it`** nel paragrafo dell'Avviso 1/2026 (contenuto storico, lasciato com'è): dal computer di sviluppo risponde 403 (firewall Aruba, anche con Chromium), lo verifica il committente dal browser. Il modulo Google dell'avviso 7/2023 risponde 200.
- **Perché BLSD e Conduttore non avevano il pulsante**: lo slug ricavato dal titolo non coincideva con la chiave dei dati (alias in `ALIAS_TO_DETAILS` di `data/courseFamilies.js`), e il prezzo "Finanziato PSR" del Conduttore cadeva nel CASO 1 della sidebar prima del caso `enrollOnly` (ora lo precede).
- **Numero minimo**: «15 iscritti» solo nei corsi qualificati (OSS e ASACOM, `minimoIscritti: 15` nei dati); gli altri corsi e le FAQ di Primo Soccorso usano la frase generica «numero minimo di iscritti». I «15 partecipanti» dei corsi in azienda restano: sono il massimo per sessione (decisione del committente). BLSD (attestato, non qualifica) usa la frase generica.
- **WhatsApp**: solo nei corsi di formazione obbligatoria (CASO 4A di `pages/corsi/[slug].js`), con il numero del reparto formazione **+39 348 407 2803** (`WHATSAPP_FORMAZIONE` in `lib/whatsapp.ts`, dal 5 novembre; la variabile `NEXT_PUBLIC_WHATSAPP`, se impostata, lo sostituisce; accetta un numero con prefisso internazionale o un link `https://`; mai `href="#"`). "Risposta in 24h" tolto da tutte le schede.
- **Test**: `moduli-ui.spec.mjs` (Iscriviti sulle quattro schede, testo del minimo, nessun Pre-iscriviti negli avvisi, WhatsApp, tre stati dei due moduli), `whatsapp.spec.mjs`, `preiscrizione.spec.mjs` (regola della scadenza, giorno inclusivo, mezzanotte italiana), `moduli-server.spec.mjs` (tipo `iscrizione`). Riferimenti `metadata` rigenerati per le 40 schede corso (cambia solo il testo tolto) e per le pagine di iscrizione.

**In produzione (`master` `81dc56f`, https://aletheiasrl.vercel.app), verificato il 5 novembre.** Rotte `/api/moduli/iscrizione` e `/api/moduli/preiscrizione`: GET 405, modulo vuoto con errori, campo-trappola 200 senza invio, troppo veloce 429 (nessuna email vera). Test nel browser contro la produzione (`URL_BASE`): `moduli-ui`, `font`, `preventivo`, `chatbot-log` **24/24**. Suite rapida locale prima del merge: 191/191. Non provato in produzione: il pulsante WhatsApp con la variabile impostata (oggi non lo è: nessun pulsante, come previsto).

**Da fare, nell'ordine.**
- ~~**WhatsApp:** inserire `NEXT_PUBLIC_WHATSAPP` su Vercel~~ — **non serve più** (5 novembre): il numero `+39 348 407 2803` è nel codice. La variabile resta facoltativa, solo per cambiare numero senza toccare il codice (con redeploy). Da controllare dopo il deploy: `/corsi/antincendio` → il pulsante apre la chat del numero giusto.
- **Resend, solo prima di andare online:** vedi la checklist qui sotto (account, dominio e DNS, variabili su Vercel, privacy policy, prove).
- **Prova su un iPad vero** prima dei DNS.
- **Verificare dal browser** il link `corsi.aletheiasrl.it` (committente).
- `contenuti-immagini-preventivo` non unito, in attesa di revisione; `data/redirect-vecchio-sito.js` non toccare finché non lo dice il committente; banner cookie in pausa.
- `.text-center { margin-top: 3rem }` in `styles/globals.css` sposta 31 elementi del sito: non toccata, si decide a parte.
- Reclami: email facoltativa; la frase sulla privacy c'è solo in Contatti. Decisione su `next/font/local`; branch remoto `ottimizzazione-mobile` indietro di 3 commit già in `master`.

## Stato al rientro (4 novembre 2026, sera)

**In produzione (`master`, https://aletheiasrl.vercel.app).** Tre merge, uno alla volta, ognuno con push, deploy su Vercel e test sulla produzione prima del successivo:
1. `invio-moduli` (`ea84a12`) → i sette moduli inviano via Resend da `pages/api/moduli/<tipo>.ts`. **Senza `RESEND_API_KEY` non c'è nessun invio finto**: il modulo dice che l'invio non è attivo e offre l'email già compilata e il telefono. Verificato in produzione: per tutti e sette GET 405, modulo vuoto 400, campo-trappola 200 senza invio, troppo veloce 429; test nel browser 8/8, font 7/7, preventivo 2/2.
2. `preiscrizione-corsi` (`0a59b5c`) → ottavo modulo `/pre-iscrizione?corso=…` e "Pre-iscriviti" per OSS e ASACOM al posto dell'iscrizione finta in `localStorage`. Verificato in produzione: rotta, pagina, pulsanti, 12/12 test nel browser.
3. `chatbot-log` → `/api/chatbot-unanswered` scrive nei log del server e risponde 200 (prima 500 su Vercel). `e4bd3dc`, in produzione e verificato: POST con domanda vuota 400, con domanda 200, GET 405; `chatbot-log.spec.mjs` e `preventivo.spec.mjs` verdi (5/5).

**Non provato in produzione, e perché.** Il vero "senza chiave": con un modulo compilato bene, se la chiave ci fosse, partirebbe un'email vera (si vede in locale con `npm run test:rapido` o in una Preview senza la variabile). I test `metadata` e `interazioni` non valgono con `URL_BASE` (riferimenti della build di test); con `URL_BASE` valgono `font.spec`, `preventivo.spec`, `moduli-ui.spec`.

**Da fare, nell'ordine.**
- **Resend, solo prima di andare online:** account, dominio e DNS, variabili su Vercel, privacy policy con Resend responsabile del trattamento, prove (checklist qui sotto).
- **Prova su un iPad vero** prima dei DNS.
- **Risposte ancora da dare** (il messaggio aveva i segnaposto): "Pre-iscriviti" anche per Conduttore d'Impresa Agricola e BLSD? (oggi il flag `enrollOnly` è nei dati ma la scheda usa un altro caso); il minimo «15 iscrizioni» nelle schede è corretto?
- **`contenuti-immagini-preventivo`** non unito, in attesa di revisione. **`data/redirect-vecchio-sito.js`**: non toccare finché non lo dice il committente. **Banner cookie** in pausa.
- **`.text-center { margin-top: 3rem }` in `styles/globals.css`** sposta 31 elementi del sito (per esempio i pulsanti "Iscriviti ora" in home e in "Formazione obbligatoria"): non toccata, si decide a parte.
- Reclami: email facoltativa; la frase sulla privacy c'è solo in Contatti. Nota sui font più su da correggere (la differenza dei codici di Nunito si ripete ogni volta); decisione su `next/font/local`; branch remoto `ottimizzazione-mobile` indietro di 3 commit già in `master`.

## Invio dei moduli via email (4 novembre 2026) – branch `invio-moduli`

**Stato.** Fino a questo branch **nessun modulo del sito inviava niente**: tutti mostravano "inviato" dopo un `setTimeout` e i dati restavano nel browser. Ora i sette moduli (preventivo, contatti, candidatura con CV, azienda, formazione obbligatoria, corsi PA, reclami e proposte) passano da `pages/api/moduli/<tipo>.ts` e, con le variabili d'ambiente giuste, arrivano a `info@aletheiasrl.it` tramite **Resend** (REST con `fetch`, nessuna dipendenza nuova). **Senza `RESEND_API_KEY` non si simula l'invio**: il modulo dice che l'invio non è attivo, offre l'email già compilata (mailto verso `info@aletheiasrl.it`) e il telefono, e il server lo annota nei log (`[moduli] <tipo>: RESEND_API_KEY non impostata, richiesta NON inviata`). Finché le variabili non sono su Vercel, **dopo il merge in produzione si vedrà questo stato**: è voluto, è la verità.

**Dove sta il codice.** Regole, campi, oggetti e mailto in `lib/moduli.ts` (usato identico da browser e server); invio, antispam e Resend in `lib/moduli-server.ts`; hook del browser `lib/use-invio-modulo.ts`; riquadro degli stati `components/EsitoModulo.tsx`; honeypot `components/CampoTrappola.tsx`. Oggetti: `[Sito] Preventivo: <corso>`, `[Sito] Contatto: <motivo>`, `[Sito] Candidatura: <servizio>`, `[Sito] Azienda: <ragione sociale>`, `[Sito] Formazione obbligatoria: <ragione sociale>`, `[Sito] Corsi PA: <ente>`, `[Sito] Reclamo/Proposta: <tipologia>`. Reply-To = email di chi scrive (nei reclami nome ed email sono facoltativi: una segnalazione anonima parte senza Reply-To). Allegati: massimo 4 MB, CV in PDF/DOC/DOCX, reclami anche JPG/PNG; il server controlla estensione **e** contenuto (firma del file). Oltre il limite: messaggio che rimanda a `info@aletheiasrl.it`.

**Antispam.** Campo-trappola `contatto_alternativo` (compilato → risposta "ok" finta e nessuna email); tempo minimo di compilazione 3 s (misurato dal browser, non dall'orologio); **3 invii ogni 10 minuti per IP**. Il limite è **in memoria**: su Vercel ogni istanza serverless ha il suo registro, quindi è un freno parziale. Un invio fallito per colpa nostra (Resend, configurazione) non consuma il limite di chi scrive. **Se arriva spam: aggiungere Cloudflare Turnstile oppure un limite persistente** (Upstash/Vercel KV).

### Checklist lancio moduli

Prima del lancio le variabili **non** vanno messe in nessun file del repository: solo nelle impostazioni di Vercel (e in `.env.local` per provare in locale; `.env.local` non si committa).

1. **Creare l'account Resend** (resend.com) con un indirizzo dell'azienda, non personale. Verificare il piano: l'offerta gratuita ha un tetto giornaliero e mensile di email, sufficiente per i moduli di un sito di questa dimensione ma da controllare sulla pagina dei prezzi. Scegliere la regione **EU** quando si aggiunge il dominio (dati in Europa).
2. **Verificare il dominio `aletheiasrl.it`**: Resend → Domains → Add Domain → `aletheiasrl.it`. Resend mostra i record da creare nel DNS del dominio (dove sono gestiti oggi i DNS, da chiedere a chi ha registrato il dominio). Struttura **fissa**:

   | Tipo | Nome (host) | Valore | Note |
   |---|---|---|---|
   | TXT | `resend._domainkey` | `p=MIGf…` (chiave DKIM lunga) | **Il valore è unico per questo dominio e lo genera Resend: copiarlo dalla schermata, non esiste altrove** |
   | MX | `send` | `feedback-smtp.<regione>.amazonses.com`, priorità 10 | il valore esatto (regione compresa) è nella schermata di Resend |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` | SPF del sottodominio `send`: **non** tocca l'SPF della posta normale sul dominio principale |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` | consigliato; se esiste già un record DMARC non crearne un secondo |

   Resend usa il sottodominio `send` proprio per non interferire con le caselle di posta già attive. Dopo aver aggiunto i record premere **Verify** in Resend (da pochi minuti a qualche ora): stato "Verified". Se il dominio punta ancora al vecchio sito, i record si aggiungono comunque: non influiscono sul sito.
3. **Creare la chiave API**: Resend → API Keys → Create → permesso **Sending access**, limitata al dominio `aletheiasrl.it`. La chiave si vede una volta sola.
4. **Variabili su Vercel** (Project → Settings → Environment Variables), per **Preview e Production**:
   - `RESEND_API_KEY` = la chiave del punto 3
   - `MAIL_FROM` = `Alètheia Srl <sito@aletheiasrl.it>` (qualunque indirizzo del dominio verificato)
   - `MAIL_TO` = `info@aletheiasrl.it` (facoltativa: è il valore predefinito; più indirizzi separati da virgola)
   - **Non** impostare `RESEND_API_URL` (serve solo ai test e in produzione viene ignorata).
   Le variabili valgono solo per i **nuovi** deploy: dopo averle inserite rifare il deploy (Redeploy).
5. **Prove da fare, prima in anteprima (Preview) e poi in produzione:**
   - **Preventivo**: da una scheda corso → "Richiedi un preventivo" → compilare con un indirizzo proprio → arriva a `info@` con oggetto `[Sito] Preventivo: <corso>` e tutti i campi.
   - **Contatto**: `/contatti` → oggetto `[Sito] Contatto: <motivo>`. Ripetere con **candidatura + CV** (PDF di prova: il file deve essere allegato all'email) e con un reclamo.
   - **Rispondi**: dalla casella di `info@` premere "Rispondi": il destinatario deve essere l'email scritta nel modulo (Reply-To), non il mittente tecnico.
   - **Spam**: inviare 4 moduli di fila dallo stesso computer → il quarto deve essere rifiutato ("più richieste di recente"); inviare un modulo in meno di 3 secondi (o via script) → rifiutato. Il campo-trappola si prova solo da strumenti per sviluppatori.
   - **Errore con chiave sbagliata**: in Preview inserire per prova una chiave non valida → il modulo deve mostrare "Non siamo riusciti a inviare la richiesta" con telefono ed email, **senza** conferma; poi rimettere la chiave giusta e rifare il deploy.
   - **Errore senza chiave**: in una Preview senza `RESEND_API_KEY` (o in locale senza `.env.local`) → "L'invio dal sito non è ancora attivo" con il pulsante "Apri l'email già compilata", e nei log di Vercel la riga `RESEND_API_KEY non impostata`.
   - Controllare che le email non finiscano in spam (provare un indirizzo Gmail e uno aziendale).
6. **Aggiornare la privacy policy (`data/privacy.js`, pagina `/privacy-cookie`) PRIMA di attivare l'invio**: citare **Resend come responsabile del trattamento** (fornitore che trasmette le email con i dati dei moduli: nome, contatti, messaggio, eventuale CV o allegato), con la finalità (rispondere alla richiesta), il periodo di conservazione, e il luogo del trattamento (regione EU scelta al punto 1; verificare se Resend, società statunitense, comporta un trasferimento extra-UE e il relativo accordo sul trattamento dei dati, il DPA, da accettare nella dashboard). I moduli rimandano già alla Privacy Policy con una casella non preselezionata; sotto il modulo contatti c'è la frase «I tuoi dati sono usati solo per rispondere alla tua richiesta, come descritto nella Privacy Policy»: il testo della policy deve rendere vera questa frase. Il testo legale lo valuta il titolare del trattamento, non il codice.
7. **Test automatici**: `moduli-server.spec.mjs` (14 test: validazione, invio con Resend finto, errore di Resend, senza chiave, antispam, allegati) e `moduli-ui.spec.mjs` (i tre stati nel browser). Nessuna email vera: Resend è un server finto locale, le rotte nel browser sono simulate. Con `URL_BASE` lo scenario "senza chiave" si salta (sull'anteprima la chiave potrebbe esserci e l'invio sarebbe reale).
8. **WhatsApp dei corsi obbligatori (non è un modulo, ma si prova nello stesso lancio)**: il numero del reparto formazione, `+39 348 407 2803`, è già nel codice (`lib/whatsapp.ts`): **non serve impostare nulla su Vercel**. `NEXT_PUBLIC_WHATSAPP` (Production e Preview, con redeploy) resta solo per sostituirlo. Compare solo nelle schede dei corsi di formazione obbligatoria, mai come link `#`. Prova: aprire `/corsi/antincendio` e controllare che il pulsante apra la chat di quel numero. Il numero è stato fornito senza prefisso internazionale (`3484072803`): ho aggiunto `+39`.

**Blocchi da risolvere prima di spostare i DNS (decisi il 4 novembre 2026, ognuno in un branch separato dopo questo):**
- **`EnrollmentProgress`** (corsi OSS, ASACOM, Conduttore d'Impresa Agricola, BLSD) — **RISOLTO nel branch `preiscrizione-corsi`; dal 5 novembre (`iscrizione-corsi`) è "Iscriviti" → `/iscrizione`, la pre-iscrizione resta solo per gli avvisi (vedi la sezione del 5 novembre)**: il pulsante "Iscriviti" incrementava solo un contatore in `localStorage` e non avvisava nessuno. Ora "Pre-iscriviti" porta a `/pre-iscrizione?corso=<titolo>` (nome e cognome, email, telefono, privacy), che arriva a `info@` con oggetto `[Sito] Pre-iscrizione: <corso>` (ottavo modulo, stessa logica degli altri). **Il contatore e la promessa "lo staff viene avvisato a 15 iscritti" sono stati tolti**: oggi non esiste un dato reale da cui leggere il numero di iscritti. **Si può reintrodurre in futuro leggendo il numero dal foglio Google dei corsi** (lo stesso foglio che si collegherà con l'account di servizio per il calendario). Resta in `pages/corsi/[slug].js` il testo informativo «Il corso parte al raggiungimento di 15 iscrizioni: ti contatteremo per definire quota e date»: è una regola commerciale, non un contatore; da confermare che il numero minimo sia davvero 15.
- **`/api/chatbot-unanswered`** — **RISOLTO nel branch `chatbot-log`** (era un errore 500 in produzione: scriveva su `data/chatbot-log/unanswered.jsonl`, e su Vercel il disco è in sola lettura). Ora scrive una riga `[chatbot-unanswered] {json}` nei log del server e risponde 200; email e numeri di telefono eventualmente scritti nella domanda vengono oscurati. **I log di Vercel si conservano per poco tempo: non servono per analizzare le domande nel tempo.** Quando si collegherà il foglio Google del calendario con l'account di servizio, le domande senza risposta andranno salvate in una scheda **"Domande chatbot"** dello stesso foglio, **senza nome né email**.
- Prova su un **iPad vero** (ancora da fare).
- ~~Il form della pagina contatti non legge `?corso=`~~ — **RISOLTO già dal 4 novembre** (`1f592c9`): `pages/contatti.js` precompila oggetto e messaggio da `?corso=`, senza sovrascrivere ciò che l'utente ha scritto; test in `moduli-ui.spec.mjs`. Nota del 12 novembre: i link del calendario aggiungono anche `&intento=lista-attesa`, che il form non legge.

## Ottimizzazione mobile – Fase 1 (4 novembre 2026) – misura e controllo, nessun intervento applicato

Branch `ottimizzazione-mobile` da `master` (`022ae44`, Next 16.4.4 già unito, skill in `.claude/skills/ottimizzazione-mobile-nextjs/`). Il lavoro sul sito della sessione precedente (preventivo, immagini, ricerca, sidebar mobile…) sta in 5 commit su `contenuti-immagini-preventivo`, **non** in `master`: quindi le misure sotto sono sulla base pulita. Report completo con screenshot: `Desktop\ottimizzazione-mobile-fase1\REPORT-fase1.md` (fuori dal repository).

- **Base Lighthouse mobile** (mediana di 3 passate, `tests/riferimenti/lighthouse/mobile-base.json`): home 97, contatti 97, calendario 98, chi-siamo 95, 404 95, antincendio 88, news 81, **/corsi 71 e ?categoria= 68**. CLS 0 ovunque. `tests/lighthouse/lighthouse.mjs` ora accetta `PAGINE` e `FORME` da ambiente (il comportamento predefinito è invariato).
- **LCP, cause dimostrate:** su /corsi, ?categoria= e pagine corso è il **paragrafo del banner cookie** (render delay ≈ 2,3 s; LCP bimodale ≈ 2 s / ≈ 5 s); sulla news è l'**immagine di testata con `loading="lazy"`**; su tutte c'è **CSS bloccante ≈ 1,1 s** (Font Awesome da cdnjs).
- **Mobile 390/768 px (Chromium):** nessun overflow orizzontale. Menu hamburger: nessun blocco dello scroll (+547 px dietro il menu) e Escape non lo chiude. Input < 16 px (contatti, ricerca corsi, chat). 34–49 aree cliccabili < 44 px per pagina. Il solo sticky dannoso è la sidebar di `/corsi` (copre le card sotto i 1024 px).
- **iPad Mini (WebKit 26.5 contro Chromium di controllo, 768×1024 e 1024×768):** i due motori danno gli stessi numeri, zero errori JS. **Difetto di larghezza:** tra ~992 e ~1170 px il pulsante "Piattaforma" dell'header è fuori schermo e non toccabile (tagliato di 118 px a 1024, di 9 px a 1133). Sidebar sovrapposta alle card anche su iPad verticale. Le cause solo-Safari (chiusura dei menu con `mousedown`, zoom al focus, `100vh`, versione di iPadOS) sono **ipotesi dal codice**, non riproducibili con Playwright: serve una prova su un iPad vero e sapere modello e versione di iPadOS (Next 16 assume Safari ≥ 16.4).
- **Prossimo passo:** STOP, aspetto l'approvazione dell'elenco ordinato degli interventi (report §4). Strumenti usati (script di ispezione) in `Desktop\ottimizzazione-mobile-fase1\`; WebKit scaricato in `%LOCALAPPDATA%\ms-playwright\webkit-2311`.

## Bug font Nunito in produzione (4 novembre 2026) – branch `fix-font-nunito`

**Sintomo (iPad, Chrome/WebKit, `https://aletheiasrl.vercel.app`):** navbar, sottotitoli, pulsanti e tutto il testo che eredita da `body` nel font predefinito del browser invece che in Nunito; i titoli (Viga) a posto.

**Causa dimostrata.** In produzione `--font-nunito` è **non definita** su `<html>`, `<body>` e sul contenitore di `_app`: la classe `.variable` di Nunito messa nella pagina (`__variable_e34b07`) non è quella che il CSS emesso definisce (`.__variable_b93571{--font-nunito:…}`); per Viga coincidono (`__variable_7c6f4d`). Senza la variabile `body { font-family: var(--font-nunito), sans-serif }` è non valida in fase di calcolo e il testo ricade nel font predefinito del browser (sul PC di prova Chromium: "Times New Roman"; sull'iPad dipende dal browser); chi dichiara direttamente `var(--font-viga)` funziona. Non c'entrano né un Nunito installato nel sistema (non è installato su questo PC) né `font-family: 'Nunito'` per nome (il CSS usa solo `var(--font-nunito)` / `var(--font-viga)`).

**Perché due hash diversi, solo per Nunito.** Nel codice di `next/font` (Next 16.4.4, `next-font-loader`) il nome della classe è `sha1(css).slice(0, 6)` dove `css` è il CSS generato dal caricatore Google; **server e client compilano e scaricano per conto proprio** (la cache del caricatore Google, `cssCache`/`fontCache`, è in memoria del singolo processo). Misurato: alla **stessa richiesta Google Fonts risponde in due forme diverse per Nunito** (24 richieste → 22 volte la forma B `fonts.gstatic.com/s/nunito/v32/….woff2`, 2 volte la forma A `fonts.gstatic.com/l/font?kit=…&skey=…`; 14763 contro 12929 caratteri) e **sempre allo stesso modo per Viga** (24/24). Se la compilazione del server e quella del client ricevono forme diverse, ottengono hash e quindi classi diverse. Si è visto anche una volta in locale (una build da zero con `NEXT_DIST_DIR` diverso: server `9302a3`, CSS `a1624c`). In produzione l'identificativo di distribuzione (`dpl_6FLKwpe9…`) e i file di font sono coerenti tra HTML e CSS (nessuna cache vecchia), quindi la divergenza sta solo nel testo del CSS. In locale (Windows) le classi coincidevano nelle build normali, per questo nessun test se ne accorgeva.

**Rimedio applicato (`:root`, commit `9889fc6`):** `:where(:root) { --font-nunito: "Nunito", "Nunito Fallback"; --font-viga: "Viga", "Viga Fallback"; }` in `styles/globals.css`, specificità 0: se la classe di next/font coincide vince lei, altrimenti restano queste. **Non sono hash copiati dalla build**: sono i nomi semplici delle famiglie che next/font dichiara nei suoi `@font-face` (verificato su build locale e produzione) e coincidono con `nunito.style.fontFamily` / `viga.style.fontFamily` (`'Nunito', 'Nunito Fallback'` / `'Viga', 'Viga Fallback'`). Sono scritti a mano, non ricavati a runtime: per questo `tests/regressione/font.spec.mjs` controlla che coincidano con i `@font-face` (se una versione futura di Next cambiasse i nomi, il test fallisce).

**Test (`font.spec.mjs`, `font-comune.mjs`, `font-webkit.mjs`; `playwright.config.mjs` accetta `URL_BASE`):** in Chromium si chiede al motore quale font ha disegnato il testo (`CSS.getPlatformFontsForNode`: deve essere un **font web** Nunito/Viga, un Nunito installato nel sistema non passa); nessun elemento con font diverso da Nunito/Viga né `body` in un serif; WebKit in un processo separato (dentro il lanciatore di Playwright Test `webkit.launch()` si chiude subito su questo PC); rete di sicurezza auto-verificante e segnalazione del disallineamento delle classi. Provati: contro la produzione attuale falliscono con il sintomo esatto; sulla build locale passano; con il disallineamento simulato localmente passano **con** il rimedio e falliscono **senza**. Suite rapida: 151/151 (145 + 6).

**Correzione alla radice — NON applicata (decisione aperta).** Per rendere deterministico l'hash servirebbe togliere la variabilità di Google Fonts: (a) `next/font/local` con i file dei font nel repository (Nunito e Viga hanno licenza OFL): nessuna rete in build, stessi byte e stesso CSS per server e client, build riproducibili anche offline; costo: i file nel repository e il rifacimento della dichiarazione dei pesi/subset, da verificare con la suite visiva; (b) fissare le risposte di Google (`NEXT_FONT_GOOGLE_MOCKED_RESPONSES`, pensato per i test, non per la produzione). Finché non si decide, il rimedio sul `:root` basta (il font si vede correttamente anche con classi disallineate) e il test segnala il disallineamento senza far fallire.

**Da fare dopo il merge:** `URL_BASE=https://aletheiasrl.vercel.app npx playwright test tests/regressione/font.spec.mjs` contro la produzione. **La prova su iPad vero resta da fare** (prima del passaggio dei DNS).

## Ottimizzazione mobile – Fase 2 e 3 (4 novembre 2026): layout e touch per telefoni, tablet e laptop da 12-13"

Branch `ottimizzazione-mobile` (HEAD `0c57f25`), 12 commit sopra `master` `022ae44` (8 interventi sul sito, 4 di test e documentazione). Report con screenshot: `Desktop\ottimizzazione-mobile-fase1\REPORT-fase1.md`; confronto visivo prima/dopo a 390 e 768 px: `Desktop\confronto-mobile-ottimizzazione\index.html` (58 coppie, fuori dal repository).

**Interventi applicati (un commit ciascuno, tutti solo CSS/comportamento, nessun cambio di contenuto o SEO)**
1. `31a02cb` + `43b0e63` – **Header**: compatto tra 1024 e 1279 px e **hamburger fino a 1023 px** (era 768 px). Prima, tra 769 e 1170 px "Piattaforma" usciva dallo schermo (118 px a 1024, 312-326 px a 820-844): iPad Air/Pro 11" in verticale, iPad mini/Pro 12.9" in orizzontale, telefoni in orizzontale. *Errore corretto lungo il percorso:* nel primo commit avevo supposto che sotto i 993 px ci fosse già l'hamburger; la verifica a tappeto (24 dimensioni x 7 pagine) ha dimostrato il contrario.
2. `eed3013` – **/corsi**: sidebar sticky solo da 1024 px con altezza massima e scorrimento interno (prima copriva le card su telefono e iPad verticale, e su schermi bassi il fondo era irraggiungibile); griglia a massimo 3 colonne larghe almeno 240 px (a 1024 e 1280 px: 2 colonne da ~330 px invece di 3 da ~210; a 390, 768 e da 1366 px identica a prima).
3. `edbbf34` – **Menu**: blocco dello scroll sotto il menu (anche Lenis, che muove la pagina con scroll programmatico), chiusura con Escape col focus all'hamburger, `pointerdown` al posto di `mousedown` per chiudere mega-menu, "Piattaforma" e dropdown della ricerca toccando fuori (iOS non genera `mousedown` sui tocchi su elementi non interattivi).
4. `ced2cc2` – **Menu mobile**: link "Scopri tutti i corsi" (come nel mega-menu desktop; stesso codice di `contenuti-immagini-preventivo`) e margine in fondo di 12 rem: il banner cookie copriva gli ultimi link del pannello.
5. `5b6e172` + `7b28c9c` – **Touch** (`@media (pointer: coarse)`, il mouse non cambia): campi a 16 px (niente zoom di iOS), token `--btn-height-sm/md/lg` a 44/48/52 px, tema/frecce/schede/opzioni/chat a 44 px, area cliccabile dei link in elenco ampliata con `::after` trasparente. *Errore corretto:* la prima versione (`min-height: 44px` sui link del footer) allungava ogni pagina di ~400 px a 390 px; ora 0-25 px (misurato con e senza puntatore "coarse").
6. `c7b2ced` – **Riferimenti dei test** aggiornati per il solo link "Scopri tutti i corsi": verificato su 113 URL (1 identico, 112 diversi solo per +21 caratteri di testo visibile, in 70 anche `/corsi` nell'elenco link; status, lang, title, description, robots, canonical, OG, Twitter, JSON-LD, H1, immagini invariati).

**Provato e annullato:** `priority` sull'immagine di testata delle news. Resource load delay 307 → 24 ms ma LCP 4841 → 4796 ms, Performance 81 → 79 (rumore): il tempo è tutto nell'*element render delay* (0,4 s oppure 2,3 s a seconda della passata), non nel caricamento pigro. Misura in `tests/riferimenti/lighthouse/mobile-news-priority.json`. Causa da indagare con l'LCP osservato (non simulato) e col costo di idratazione.

**Verifiche finali**
- Suite rapida: 145/145 sul codice prima del ritocco touch; sull'ultimo (`7b28c9c`) **144/145** nella corsa completa, l'unico fallimento è un `page.goto` in timeout (`net::ERR_ABORTED`, 120 s) sulla pagina della news, **non** una differenza visiva; lo stesso test, rilanciato due volte sullo stesso build, passa in 3,7 s.
- Verifica a tappeto 24 dimensioni (telefoni 320-932 px, iPad mini/Air/Pro in entrambe le orientazioni, laptop 1152-1536 px) x 7 pagine: **0 anomalie** (overflow orizzontale, header fuori schermo, sidebar sovrapposta). Menu provato in WebKit (WebKit 26.5 di Playwright) e Chromium: apertura, Formazione, "Scopri tutti i corsi", Escape, "Piattaforma" al tocco.
- Misurato a 390 px: campi sotto i 16 px da 1-7 a 0 per pagina; aree sotto i 44 px da 35-44 a ~10-17; scroll dietro il menu aperto da +547 a 0 px.
- **Lighthouse mobile, mediana di 3 passate, base → finale** (`mobile-base.json` → `mobile-finale.json`, stessa macchina e procedura; codice finale poi ritoccato solo con CSS sotto `pointer: coarse`): JS KB, CLS (0) e Accessibilità **identici su tutte le pagine**; Performance e LCP dentro la dispersione (es. `/corsi` 71 → 83 solo perché la mediana ha pescato due passate "veloci" di ~2 s invece di due "lente" di ~5 s: le singole passate sono le stesse due modalità). Home 97 → 96, contatti 97 → 99, calendario 98 → 94 (TBT 73 → 140), news 81 → 77 (3 passate su 3 più basse: 72/77/79 contro 80/82/81; TBT 89 → 197): non dimostrato come regressione né spiegato, **da ricontrollare con 5 passate** sull'anteprima. Lighthouse desktop **non** rifatto in questa fase (a 1440 px gli screenshot sono identici e sopra i 1280 px il CSS non cambia).

**Verifica iPad in WebKit prima del merge (4 novembre 2026)** — WebKit 26.5 di Playwright (profilo iPad con touch e DPR 2), build di produzione dello stesso codice dell'anteprima (`9b6dedf`; dopo di esso solo documentazione e test). 12 misure x 7 pagine (home, `/corsi` con e senza `?categoria=`, `/corsi/antincendio`, `/calendario-corsi`, `/contatti`, una news) = 84 caricamenti, più le prove di tocco su `/corsi` per ogni misura. **Zero problemi su tutte le righe.** Controlli per riga: nessun overflow orizzontale; header completo dentro lo schermo con "Piattaforma" visibile e toccabile (il punto centrale colpisce il pulsante); sidebar che non copre le card; la chat non si sovrappone al banner né copre elementi cliccabili (a 4 posizioni di scroll); menu al tocco funzionante. Screenshot: `Desktop\ottimizzazione-mobile-fase1\ipad-finale\<larghezza>x<altezza>-corsi.png` (più `-menu-aperto`/`-mega-menu`/`-piattaforma`).

| Misura (px) | Header | Menu al tocco | Spazio libero tra menu e pulsanti | Sidebar | Screenshot |
|---|---|---|---|---|---|
| iPad mini 6 verticale 744x1133 | hamburger | apre, Formazione, Escape e pulsante chiudono, scroll bloccato | – | non sticky, non copre | `744x1133-corsi.png` |
| iPad mini 6 orizzontale 1133x744 | desktop compatto | mega-menu e "Piattaforma" aprono, si chiudono toccando fuori | 111 px | sticky, non copre | `1133x744-corsi.png` |
| iPad 9,7"/mini 5 verticale 768x1024 | hamburger | come sopra | – | non sticky, non copre | `768x1024-corsi.png` |
| iPad 9,7"/mini 5 orizzontale 1024x768 | desktop compatto | come sopra | **26 px** | sticky, non copre | `1024x768-corsi.png` |
| iPad Air verticale 820x1180 | hamburger | come sopra | – | non sticky, non copre | `820x1180-corsi.png` |
| iPad Air orizzontale 1180x820 | desktop compatto | come sopra | 158 px | sticky, non copre | `1180x820-corsi.png` |
| iPad Pro 11" verticale 834x1194 | hamburger | come sopra | – | non sticky, non copre | `834x1194-corsi.png` |
| iPad Pro 11" orizzontale 1194x834 | desktop compatto | come sopra | 172 px | sticky, non copre | `1194x834-corsi.png` |
| iPad Pro 12,9" verticale 1024x1366 | desktop compatto | come sopra | **26 px** | sticky, non copre | `1024x1366-corsi.png` |
| iPad Pro 12,9" orizzontale 1366x1024 | desktop | come sopra | 188 px | sticky, non copre | `1366x1024-corsi.png` |
| iPad Pro 13" verticale 1032x1376 | desktop compatto | come sopra | **34 px** | sticky, non copre | `1032x1376-corsi.png` |
| iPad Pro 13" orizzontale 1376x1032 | desktop | come sopra | 198 px | sticky, non copre | `1376x1032-corsi.png` |

Banner cookie: alto 6-10% dello schermo su tutte le misure. Resta, fino alla scelta, **un solo elemento cliccabile sotto il banner a fine pagina** (il link in fondo al footer): comportamento del banner fisso, non toccato in questa fase. Lo scroll bloccato è verificato con il tasto Fine (che con il menu chiuso scorre la pagina: la prova "sente" lo scroll).

*Header a 1024 e 1032 px (iPad da 13" in verticale e iPad mini 5 in orizzontale), misurato in WebKit:* margine destro 16 px; logo→menu 20 px; **ultimo link→icona tema 26 px a 1024 e 34 px a 1032**; tema→"Sei un docente? Candidati" e questo→"Piattaforma" 8 px (12 px da 1040 px); l'icona del tema sta in un riquadro da 44 px, quindi a vista il distacco da "Contatti" è maggiore dei 26 px. **Giudizio: sta, non è al limite** (nessuna sovrapposizione, nessun elemento tagliato, tutto toccabile), ma senza molta riserva. Il punto più stretto in assoluto non è 1024 ma **1040 px (18 px liberi)**, dove la compattazione cambia livello. Non ho alzato la soglia dell'hamburger (1023 px): lo si farebbe solo se si prevede di aggiungere voci al menu o di allungare le etichette (una voce in più, ~70-90 px, farebbe uscire il gruppo di destra fino a circa 1100-1130 px). Alzarla a 1099 px darebbe l'hamburger a iPad mini 5 e Pro 12,9"/13" in verticale e a iPad 10,2" in orizzontale (1080 px): si perde l'header desktop su quei dispositivi. **Decisione del committente (4 novembre 2026): la soglia resta a 1023 px.** **Promemoria per chi modifica il menu:** se si aggiungono voci al menu o si allungano le etichette (compresi "Sei un docente? Candidati" e "Piattaforma"), **ricontrollare l'header tra 1024 e 1130 px**, in WebKit e in Chromium, prima di pubblicare: oggi lo spazio libero è 26 px a 1024 px, 34 px a 1032 px e 18 px a 1040 px, e una voce in più farebbe uscire il gruppo di destra dallo schermo.

**Non fatto / da decidere**
- **Banner cookie come elemento LCP** (causa dimostrata del 2,3 s su `/corsi` e pagine corso): **approvato, ma su un branch separato** (vedi "Decisioni del 4 novembre" qui sotto).
- Font Awesome da cdnjs bloccante (~1,1 s stimati), `LazyMotion` per la griglia dei corsi (JS 192 KB, TBT 305-469 ms), logo servito a 640 px: non toccati.
- Soglia delle aree cliccabili: la skill dice 48 px, ho usato 44 px (Apple) e per i link in elenco ~32 px senza allungare il footer. **Scelta confermata** (vedi sotto).
- **Safari/iPadOS reale — ANCORA DA FARE, prima del passaggio dei DNS** (il dominio reale non punta ancora a Vercel): il WebKit di Playwright non riproduce alcuni comportamenti di iOS; la chiusura dei menu al tocco fuori (`pointerdown`), lo zoom al focus e `100vh` vanno provati su un iPad vero, in verticale e in orizzontale. Modello di iPad e versione di iPadOS ancora da comunicare (Next 16 assume Safari ≥ 16.4). Esito: *da compilare* (modello ____, iPadOS ____, verticale ____, orizzontale ____). Il merge in `master` è stato autorizzato prima di questa prova perché il sito reale non è ancora esposto.

**Decisioni del 4 novembre 2026**
1. **Pubblicazione:** si pubblica solo il branch `ottimizzazione-mobile` (mai `master`), per la prova su iPad su anteprima Vercel. **Il merge in `master` aspetta l'ok del committente dopo quella prova** (modello di iPad e versione di iPadOS da comunicare: Next 16 assume Safari ≥ 16.4).
2. **Aree cliccabili — scelta di progetto, non un difetto:** pulsanti a **44 px**, link in elenco a circa **32 px** (area ampliata con `::after`, senza sovrapposizioni). **Niente 48 px: il footer non deve crescere.** Questo si discosta dalla soglia di 48 px della skill ed è voluto.
3. **Banner cookie come elemento LCP — approvato su un branch separato** `banner-cookie-lcp`, creato da `master` **dopo** il merge di `ottimizzazione-mobile`. Vincoli: nessun lampeggio all'apertura; comportamento di consenso identico (scelta memorizzata come oggi, il banner non ricompare dopo la scelta); pulsanti Accetta e Rifiuta con lo stesso risalto; nessun cookie non tecnico prima del consenso. Misura LCP prima/dopo con **5 passate** su `/corsi`, su una pagina corso e su una news.
4. **Test instabile noto:** `visivo.spec.mjs` › `/news/bonus-giovani-under-35-aprile-2026 1440px chiaro` è andato una volta in timeout di navigazione (`page.goto`, `net::ERR_ABORTED`, 120 s) in una corsa completa, ed è poi passato due volte su tre da solo (3,7 s) con lo stesso build. È un fallimento intermittente dell'infrastruttura, non una regressione; non richiede interventi.
5. **`contenuti-immagini-preventivo` non va unito:** il committente vuole prima rivederlo (riepilogo dei suoi 5 commit preparato a parte).

**Merge e rollback**
- Conflitti attesi tra `ottimizzazione-mobile` e `contenuti-immagini-preventivo` (prova con `git merge-tree`): un solo file, `pages/corsi/index.js` (la sidebar). `components/Header.tsx`, `pages/index.js` e `styles/globals.css` si uniscono da soli, compreso il link "Scopri tutti i corsi" (identico nei due branch). Risolvere `corsi/index.js` a favore di `ottimizzazione-mobile` (sticky solo da 1024 px + scorrimento interno, classe `catalog-sidebar`) e verificare che la griglia usi `catalog-grid`.
- Dopo l'unione dei due branch rigenerare i riferimenti di metadata con le stesse verifiche di `c7b2ced` (HTML prima/dopo su tutti gli URL, poi aggiornamento con motivazione): `contenuti-immagini-preventivo` cambia pagine e testi alternativi, e non ha aggiornato i riferimenti.
- Rollback: `git revert -m 1 <commit di merge>` e push (o su Vercel: Deployments → deployment precedente → Promote to Production). Ogni intervento è un commit separato e si può annullare da solo (`git revert <hash>`).

## Stato al rientro (3 novembre 2026, sera) – da leggere per primo

**Aggiornamento di fine giornata (3 novembre 2026, 17:30)**
- **Push fatto:** `migrazione-app-router` (HEAD `b97a741`, con `--webpack`, next/font e diagnosi LCP) → anteprima Vercel (build riuscita): https://aletheia-lzkg6hik8-areait-dev.vercel.app . `master` e `migrazione-app-router-backup` mai pushati. Eventuali commit successivi di sola documentazione restano locali finché non si pusha di nuovo.
- **Confronto mobile per il controllo manuale** (fuori dal repository, test e riferimenti non toccati): `C:\Users\VSCODE\Desktop\confronto-mobile\index.html`: 8 pagine a 390 px, tema chiaro, pagina intera, prima (Next 13.4.0, tag `riferimenti-next-13.4.0`) e dopo (Next 16.4.4, webpack), con coppia affiancata e immagine delle differenze. Pixel diversi: home 0,13%, news-bonus-giovani 0,03%, contatti 0,01%, tutte le altre 0,00%; altezze identiche. Nessuna pagina sopra l'1%. Nota di metodo: per la base i file dei font (`fonts.gstatic.com`, woff2 di oggi) sono stati scaricati dalla rete reale perché le copie locali erano di una versione precedente; il resto è servito dalle copie locali.
- Prossimo passo domattina: guardare a occhio `confronto-mobile/index.html` e l'anteprima Vercel, poi decidere la correzione dell'LCP (banner cookie, vedi sotto).

**Diagnosi dell'LCP di `/corsi/antincendio` (fatta con Lighthouse mobile, 3 passate per caso, stesse condizioni, base 13.4.0 rifatta da un worktree del tag)**
- **Non c'è un peggioramento reale dell'LCP.** Rimisurato nelle stesse condizioni, `/corsi/antincendio`: base mediana **3294 ms** (singole passate 1915 / 3294 / 4871), ora **3475 ms** (5288 / 3475 / 3473). `macchine-movimento-terra`: base 3502 (5066 / 2054 / 3502), ora 3549 (5297 / 3476 / 3549). Il "2112 → 4076" della tabella precedente era un confronto tra due estrazioni diverse di una distribuzione molto dispersa (la base del 2 novembre aveva avuto una passata fortunata): valgono per **tutte le pagine corso**, non solo antincendio. FCP uguale (~1,9 s) in tutti i casi; TBT migliore ora.
- **Perché l'LCP è così variabile (1,9 s – 5,3 s, sia sulla base sia ora):** l'elemento LCP **non è il contenuto del corso ma il paragrafo del banner cookie** ("Utilizziamo cookie tecnici e, previo consenso, …", `components/CookieConsent.tsx`), che compare solo dopo l'idratazione (`useEffect` → `setVisible`). Lighthouse parte senza consenso salvato; l'istante in cui il banner appare dipende dalla fine dell'idratazione sotto CPU rallentata 4x (task lunghi di 100–180 ms attorno a 0,8 s e 2,5–3,8 s), quindi l'LCP "salta" tra i due-tre valori. Reveal e CSS bloccante non sono la causa: il "render delay" dell'elemento è 360–1280 ms, il TTFB 8–26 ms. (Nei test automatici il banner è nascosto perché `cookie-consent` è già accettato.)
- **Bundler:** la build attuale usava **Turbopack** (`Next.js 16.4.4 (Turbopack)`).
- **Da dove vengono i +95–104 KB di JavaScript (trasferiti, antincendio mobile: 211 → 315 KB):**
  - chunk della pagina: invariato (102,6 → 99,9 KB);
  - runtime (React-DOM 19 + Next 16): `framework` 44,7 KB → `0z-r5z7i5p1ms.js` 73,4 KB (≈ +29 KB), `main` 26,6 → ~14–19 KB;
  - **chunk aggiuntivi di Turbopack**: `3yhizvc89nfj0.js` 39,9 KB (contiene framer-motion `MotionConfig` e scheduler), `0g4t-29geem8h.js` 17,0 KB, `0jo86oyqcvu1z.js` 13,2 KB (Chatbot, caricato con `dynamic`), più altri piccoli: circa +60 KB.
  - **Prova di controllo:** stessa build con `--webpack`: **253 KB** invece di 315 (base 211): il bundler spiega circa 62 dei +104 KB; i restanti ~42 KB sono il runtime di React 19/Next 16.

**Modifica applicata (solo configurazione, commit separato):** `next build --webpack` (script `build` in `package.json` e `tests/regressione/build-test.mjs`). Verifica: suite rapida **32/32 non-metadata passati** (screenshot, interazioni, chat identici); i 113 riferimenti di metadata cambiano solo per il nome di classe generato da `next/font` (dipende dal bundler), rigenerati e controllati riga per riga. Lighthouse home (3 passate): mobile LCP **1928 ms** (base 1943), CLS **0**, JS 153 KB (Turbopack 161; base 123); desktop LCP **682 ms** (base 775), CLS 0; antincendio mobile JS **253 KB** (Turbopack 315). Nota: `--webpack` è il ripiego previsto da Next 16 (Turbopack è il predefinito): ricontrollare a ogni aggiornamento maggiore se resta disponibile.

**Correzione proposta per domattina (non applicata, tocca il markup/comportamento):** rendere l'LCP stabile non dipendente dal banner cookie, in ordine di preferenza: (1) mostrare il banner senza che sia il candidato LCP più grande (testo più piccolo del contenuto principale, o `position: fixed` con dimensioni contenute) oppure renderlo già nell'HTML del server con un flag in `localStorage` letto prima del paint; (2) ridurre il lavoro di idratazione (lazy `dynamic()` di framer-motion/`ThemeToggle`, `Chatbot` più tardi). Prima di toccare il markup serve misurare l'effetto con Lighthouse (3 passate) e confermare l'aspetto con la suite rapida. Il confronto "base vs ora" per l'LCP va fatto sempre con più passate e sulle mediane, mai con una passata sola.

**Altro rimasto aperto:** controllo manuale mobile (390/768 px) sull'anteprima; `JavaScript +` residuo con webpack (home +30 KB, antincendio +42 KB) dovuto al runtime di React 19/Next 16.

## Stato al rientro (3 novembre 2026)

**Passo 4 – Font con `next/font/google` (3 novembre 2026, commit `ecb3267`)**
- Nunito (300–900, normale) e Viga (400), `display: swap`, self-hosted da `next/font/google` (`lib/fonts.js`); via i link a Google Fonts da `_document`. Variabili `--font-nunito`/`--font-viga` su `<html>` (`_document`) **e** sul wrapper di `_app` (l'import in `_app` è necessario: solo in `_document` il CSS dei font non entra nel bundle e il testo usciva in serif). `globals.css` e `tailwind.config.js` usano `var(--font-nunito)`. `next/font/google` scarica i font da Google **durante la build** (ok su Vercel; una build senza rete fallirebbe).
- Suite rapida: screenshot a 1440 px, interazioni e chat **identici**; cambiano solo i 113 riferimenti di metadata (link font rimossi, classe sull'`<html>`), rigenerati dopo aver controllato il diff riga per riga.
- **Lighthouse base (Next 13.4.0) → Next 16.4.4 con next/font** (mediana di 3 passate):

| Forma | Pagina | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | JS KB |
|---|---|---|---|---|---|---|---|---|---|
| mobile | / | 91 → 97 | 97 → 97 | 100 → 100 | 100 → 100 | 1943 → 1915 | 218 → 110 | 0 → 0 | 123 → 161 |
| mobile | /calendario-corsi | 93 → 97 | 96 → 96 | 100 → 100 | 100 → 100 | 2002 → 1833 | 133 → 68 | 0 → 0 | 119 → 154 |
| mobile | /chi-siamo | 97 → 96 | 97 → 97 | 100 → 100 | 100 → 100 | 1956 → 2015 | 35 → 79 | 0.006 → 0 | 121 → 159 |
| mobile | /corsi/antincendio | 89 → 85 | 97 → 97 | 100 → 100 | 92 → 92 | 2112 → 4076 | 278 → 80 | 0 → 0 | 220 → 315 |
| desktop | / | 99 → 99 | 97 → 97 | 100 → 100 | 100 → 100 | 775 → 690 | 0 → 0 | 0.004 → 0 | 123 → 161 |
| desktop | /calendario-corsi | 100 → 100 | 96 → 96 | 100 → 100 | 100 → 100 | 657 → 657 | 0 → 0 | 0.002 → 0 | 119 → 154 |
| desktop | /chi-siamo | 99 → 99 | 97 → 97 | 100 → 100 | 100 → 100 | 801 → 707 | 0 → 0 | 0.003 → 0 | 121 → 159 |
| desktop | /corsi/antincendio | 97 → 97 | 97 → 97 | 100 → 100 | 92 → 92 | 1187 → 1201 | 0 → 0 | 0.001 → 0 | 220 → 315 |

- **Home:** LCP mobile 1943 → 1915 ms, CLS mobile 0 → 0 (era 0,111 prima del cambio font); desktop LCP 775 → 690 ms, CLS 0,004 → 0. Tornano alla base o migliorano.
- **Ancora peggio della base, spiegazione parziale:** `/corsi/antincendio` mobile LCP 2112 → 4076 ms (Perf 89 → 85): il cambio font **non** lo risolve, quindi la causa NON era (solo) il font; da indagare (elemento LCP = paragrafo di testo; ipotesi non verificate). JavaScript trasferito +30% (123 → 161 KB; 220 → 315 KB) con Next 16/React 19, non scomposto. Migliorano TBT e Perf di calendario e home mobile.

**Passo 3 – Next 16.4.4: suite completa e Lighthouse (3 novembre 2026)**
- **Suite completa** (`npm run test:regressione`, 1 worker, screenshot solo a 1440 px): **199/199 passati** (13,3 min).
- **Lighthouse, base (Next 13.4.0) → finale (Next 16.4.4)**, stessa macchina, mediana di 3 passate:

| Forma | Pagina | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | JS KB |
|---|---|---|---|---|---|---|---|---|---|
| mobile | / | 91 → 93 | 97 → 97 | 100 → 100 | 100 → 100 | 1943 → 1902 | 218 → 80 | 0 → 0.111 | 123 → 161 |
| mobile | /calendario-corsi | 93 → 98 | 96 → 96 | 100 → 100 | 100 → 100 | 2002 → 1826 | 133 → 56 | 0 → 0.001 | 119 → 154 |
| mobile | /chi-siamo | 97 → 93 | 97 → 97 | 100 → 100 | 100 → 100 | 1956 → 2400 | 35 → 123 | 0.006 → 0 | 121 → 159 |
| mobile | /corsi/antincendio | 89 → 83 | 97 → 97 | 100 → 100 | 92 → 92 | 2112 → 4338 | 278 → 115 | 0 → 0.021 | 220 → 315 |
| desktop | / | 99 → 99 | 97 → 97 | 100 → 100 | 100 → 100 | 775 → 728 | 0 → 0 | 0.004 → 0.003 | 123 → 161 |
| desktop | /calendario-corsi | 100 → 100 | 96 → 96 | 100 → 100 | 100 → 100 | 657 → 676 | 0 → 0 | 0.002 → 0.001 | 119 → 154 |
| desktop | /chi-siamo | 99 → 99 | 97 → 97 | 100 → 100 | 100 → 100 | 801 → 717 | 0 → 0 | 0.003 → 0.002 | 121 → 159 |
| desktop | /corsi/antincendio | 97 → 96 | 97 → 97 | 100 → 100 | 92 → 92 | 1187 → 1295 | 0 → 0 | 0.001 → 0.001 | 220 → 315 |

- **Peggioramenti e spiegazione** (non nascosti):
  1. **Foglio Google Fonts non più incorporato nell'HTML** (Next ≤14 lo incorporava in build, da 15 no). Lighthouse lo segnala come risorsa che blocca il rendering (circa 870 ms stimati, più Font Awesome da cdnjs ~1,2 s, già presente prima). Spiega con buona probabilità: LCP mobile di `/corsi/antincendio` 2112 → 4338 ms (Perf 89 → 83; l'elemento LCP è un paragrafo di testo, quindi dipende dal font), `/chi-siamo` mobile 1956 → 2400 ms (Perf 97 → 93) e il **CLS della home mobile 0 → 0,111** (spostamento dell'elemento `section.hero > div > div.container > div.relative`, coerente con lo scambio del font; il legame col font è un'ipotesi, non provato con una prova di controllo).
  2. **JavaScript trasferito +30%** (123 → 161 KB, 219/220 → 315 KB): runtime di React 19 + Next 16 più grande; non scomposto chunk per chunk.
  - Migliorano: TBT (home mobile 218 → 80 ms, calendario 133 → 56 ms, antincendio 278 → 115 ms), Perf calendario mobile 93 → 98.
  - Desktop: nessuna variazione significativa (Perf 96–100).
- **Rimedi possibili, NON applicati (cambiano l'architettura dei font, da decidere):** (a) `next/font/google` (self-hosting, niente richiesta a Google: probabile ritorno alla base; richiede di rivedere `--font-viga`/`_document`); (b) incorporare a mano nello `<head>` il CSS del foglio font (come faceva Next ≤14), con il rischio di URL dei file da aggiornare a mano.

**Passo 2 – Fase 1b**
- **13.4.0 → 13.5.11** (React 18.2): suite rapida 144/145 passati. Unica differenza: la pagina 404 predefinita di Next (altezza di riga diversa: divisore verticale più alto, testo spostato di pochi pixel; stesso testo, status 404). Cambio dovuto a Next, non al sito: riferimento `url-inesistente-404-1440-chiaro.png` aggiornato (gli altri riferimenti non toccati). Se si vuole la 404 identica alla 13.4 serve un `pages/404.js` che riproduca il markup vecchio (non fatto).

- **13.5.11 → 14.2.35**: suite rapida 145/145 passati, nessuna correzione.

- **14.2.35 → 15.5.28 + React 19.3.1** (codemod ufficiale `@next/codemod upgrade`; tipi 19 con `overrides`; build con controllo dei tipi senza errori; il codemod dei tipi non ha modificato file). Tolte dal risultato del codemod le aggiunte non volute: `eslint`, `eslint-config-next`, `eslint.config.mjs`, `--turbopack` nello script `dev`. Suite rapida 145/145 dopo queste correzioni:
  - **Regressione trovata e corretta:** con React 19 un `<title>` con più figli (`{course.title} - Alètheia Srl`) esce **vuoto** (57 URL: `/corsi/*`, `/news/*`, `/aiuti-di-stato/*`). Corretto con un'unica stringa (template literal) in `pages/corsi/[slug].js`, `pages/news/[slug].js`, `pages/aiuti-di-stato/[anno].js`. Il testo del titolo è identico a prima.
  - **Cambio di comportamento di Next 15 (da ricontrollare con Lighthouse):** Next ≤14 *incorporava* nell'HTML il CSS di Google Fonts durante la build (e aggiungeva un secondo `preconnect` a `fonts.gstatic.com`); da 15 questa ottimizzazione non c'è più, quindi il browser richiede il foglio `fonts.googleapis.com/css2?…` a runtime. Aspetto identico, ma una richiesta in più sul percorso di rendering (possibile effetto su LCP/FCP). Alternativa se peggiora: `next/font/google` (self-hosting), che però cambia l'architettura dei font: da decidere, non fatta.
  - Riferimenti di metadata rigenerati (113 JSON): solo `preconnect`/link font e titoli senza i marcatori `<!-- -->` dei commenti React. Copie di rete: aggiunta quella del foglio font (`tests/riferimenti/rete/`); `rete.mjs` con `AGGIORNA_RETE=1` registra ora solo le copie mancanti (`RETE_SOVRASCRIVI=1` per rifare tutte).

- **15.5.28 → 16.4.4** (Pages Router, Turbopack predefinito, nessun `--webpack` necessario: CSS e aspetto invariati). Fatto come concordato: script `lint` rimosso (e riga in `CLAUDE.md`), `images.domains` → `remotePatterns` con gli stessi tre domini (+ host di `WP_URL`), `data-scroll-behavior="smooth"` su `<Html>` in `_document`, `engines.node >=20.9.0` (Vercel: Node 24.x verificato). `tsconfig.json` aggiornato in automatico da Next (`jsx: react-jsx`, `moduleResolution: bundler`).
  - **Cartella `app/` vuota rimossa** (non era tracciata da Git, quindi non esiste su Vercel): con Next 16 la sola presenza di `app/` fa gestire gli URL inesistenti all'App Router, che salta `_app` (niente chat né JSON-LD sulla 404) e mostra un'altra 404.
  - **`pages/404.js` aggiunto**: riproduce esattamente la 404 predefinita di Next 13.4 (markup/stili/testo ripresi dal pacchetto 13.4.0) e passa da `_app` come prima. Riporta anche l'aspetto al look originale (quello di 13.5 aveva altezza di riga diversa): riferimento `url-inesistente-404-1440-chiaro.png` rigenerato con questo look. Se un giorno si vuole una 404 in stile del sito, si cambia solo questo file.
  - Suite rapida: 145/145 dopo queste correzioni.

**Passo 1 – stabilizzazione screenshot (in corso, quasi chiuso)**
- Applicato in `tests/regressione/pagina.mjs`: immagini forzate `loading="eager"` con `naturalWidth > 0` (decode con limite 5 s), `<Reveal>` forzati visibili, attesa dell'idratazione, scatto dopo due letture uguali dell'altezza a 500 ms, 2 worker (default in `playwright.config.mjs`).
- **Causa principale trovata:** l'HTML del server serializza lo stile dei `<Reveal>` senza spazi (`opacity:0`), il selettore e l'attesa cercavano la forma con spazi: se lo scatto partiva prima dell'idratazione i `<Reveal>` restavano invisibili. Corretto.
- Riferimenti rigenerati dal codice del tag (identico al branch salvo `package.json`). Primo confronto dopo la rigenerazione: 221 passati, 9 falliti, tutti a 390/768 px (7) o su `/corsi…` (1 a 1440 scuro); **tutti i 1440 chiaro verdi**. Il secondo confronto è stato interrotto dal sistema per memoria.
- **Decisione per la regola concordata:** 390 e 768 px restano instabili (soprattutto `/corsi`, pagina lenta) → screenshot automatici **solo a 1440 px** (`LARGHEZZE` in `tests/regressione/util.mjs`; `LARGHEZZE_COMPLETE=1` per riprovare tutte). **Mobile (390/768): controllo manuale sull'anteprima Vercel**, da fare a fine aggiornamento.
- **Esito finale del passo 1:** due confronti consecutivi a 1440 px (82 test, 1 worker): 79 e 80 passati. Due fallimenti identici in entrambi erano un **riferimento sbagliato** (un'immagine non caricata nel PNG di riferimento: `/corsi?categoria=sicurezza-lavoro` scuro, `/corsi/antincendio?livello=2` chiaro), rigenerati. Resta un'intermittenza reale: nelle pagine `/corsi/*` l'immagine della card "Formazione Dei Lavoratori" a volte non si carica nel browser di test (alt text al posto della foto): i test ora ritentano fino a 3 volte le immagini rotte prima dello scatto (5 ripetizioni su 5 verdi). Da tenere d'occhio come possibile flake (non verificato se dipende dall'ottimizzatore `/_next/image` sotto carico).
- Nota: le esecuzioni con più worker o in parallelo con altri programmi possono essere fermate dal sistema per memoria; il server di test lasciato sulla porta 3101 va chiuso prima di rilanciare.

## Stato al rientro precedente (2 novembre 2026, sera)

**Cosa è stato fatto oggi**
- Fase 0: analisi (report più sotto).
- Fase 1: rete di sicurezza (Playwright) sul codice di `master` (`f25d7fd`) con Next 13.4.0: 113 URL, 75 redirect, 37 URL con screenshot × 3 larghezze × 2 temi = 222 screenshot, 11 tracce di interazione, test chat, rete simulata (copie locali di font e immagini esterne). Dettagli in "Infrastruttura di test".
- Lighthouse di base su Next 13.4.0 (risultati in `tests/riferimenti/lighthouse/base.json`, tabella qui sotto).
- Commit separati: infrastruttura di test; `DATA_FISSA_TEST` in `pages/index.js` (da solo); riferimenti (JSON, copie di rete, Lighthouse); `MIGRAZIONE.md`. **Gli screenshot PNG non sono mai stati committati nel branch** (cronologia riscritta prima di qualsiasi push; copia di sicurezza del branch originale: `migrazione-app-router-backup`).
- **Non** è stato toccato nulla di `package.json` (a parte lo strumento di test già committato), `node_modules` né la versione di Next. Nessun push.

**Esito dei due confronti consecutivi (stesso codice, nessuna modifica nel mezzo)** — NON verdi
- Esecuzione 1: 317 passati, 30 falliti (45 min). Esecuzione 2: 317 passati, 30 falliti (48 min).
- **Tutti i 60 fallimenti sono screenshot.** Metadata e HTML grezzo (115 test), interazioni (11 tracce), chat (2 test), 404 e redirect sono verdi in entrambe le esecuzioni: la parte SEO/contenuti/comportamento è stabile.
- 16 screenshot falliscono in entrambe le esecuzioni, altri 14 per esecuzione solo in una (instabilità casuale). Per larghezza (somma delle due esecuzioni): 390px → 23, 768px → 31, 1440px → 6.
- Falliscono in entrambe le esecuzioni: `/` 390 chiaro; `/` 768 scuro; `/agenzia-per-il-lavoro/servizi-alla-persona` 768 scuro; `/aiuti-di-stato/2024` 768 chiaro; `/corsi` 390 chiaro, 390 scuro e 768 chiaro; `/corsi/antincendio` 390 chiaro e 768 scuro; `/formazione/avviso-1-2026-poc` 390 chiaro; `/formazione/regionale` 390 chiaro; `/corsi?categoria=sicurezza-lavoro` 768 chiaro, 390 scuro, 768 scuro e 1440 scuro; `/corsi/antincendio?livello=2` 390 scuro.
- A 1440px i fallimenti sono 6 su 120 test-esecuzioni; in tema chiaro: `/corsi?categoria=sicurezza-lavoro`, `/archivio/avviso-7-2023`, `/corsi/antincendio?livello=2` (una volta ciascuno).

**Cause osservate (analisi delle immagini di differenza, non ancora corrette)**
1. **Loghi di certificazione ISO del footer** presenti in uno scatto e assenti nell'altro (regione di circa 87×87 px per logo, in fondo alla pagina): immagini sotto la piega non ancora arrivate o non ancora scambiate (varianti chiaro/scuro) al momento dello scatto.
2. **Card o sezioni intere mancanti** (es. la card "Formazione professionale" della home a 390px nel riferimento, le liste di `/corsi`): contenuto non ancora reso/rivelato quando parte lo scatto. Anche **alcuni riferimenti** sono stati catturati in questo stato.
3. **Altezza di pagina diversa di decine di pixel** (es. `/archivio/avviso-7-2023` 4140 vs 4169 px): layout che si assesta dopo lo scatto (font/immagini).
4. Il carico della CPU con 3 worker peggiora tutto (le esecuzioni isolate sono più stabili).

**Problemi aperti**
- Stabilizzare gli screenshot **prima** di usarli come criterio di accettazione (proposte sotto, in "Primo passo di domani").
- **Suite rapida creata e provata una volta** (`npm run test:rapido`: build di test + `playwright test --grep @rapido`; 145 test = 115 metadata/HTML, 20 screenshot a 1440 px chiaro, 8 interazioni, 2 chat). Tempo misurato: **6 min 17 s** (377 s) build inclusa (stima iniziale: 10-12 min). Esito: **143 passati, 2 falliti**, entrambi screenshot a 1440 px chiaro: `/news` (circa 3,3% dei pixel diversi, regione di circa 400 px di altezza a metà pagina) e `/corsi?categoria=sicurezza-lavoro` (circa 2,7%, stessa natura; già instabile nei due confronti completi). Nessuna copia di rete mancante. Stessa causa delle altre instabilità (contenuto non ancora reso allo scatto): niente è stato corretto né rigenerato.
- Da fare con calma: ridurre le attese fisse (i 5 s di "rete ferma" in `pagina.mjs`), solo se la suite resta stabile su due passaggi.
- Su Vercel, da confermare nel pannello (Settings → Build → Node.js Version) che sia Node 20.9 o superiore; il lockfile va committato e aggiornato prima del push.

**Verifica di fine giornata del diff tra `master` (`f25d7fd`) e il branch** (escludendo `tests/`, `MIGRAZIONE.md`, `.gitattributes`, `package.json`, `package-lock.json`)
- Le modifiche a `data/pagine.js` (riga 220, "Tutti i *Corsi*") e a `pages/corsi/index.js` (`HeroTitle`) **sono già in `master`** (ultimo commit che le tocca: `f25d7fd`); sui due file il diff `master..branch` è vuoto.
- **Non torna con l'aspettativa** "solo `next.config.js` e `pages/index.js`": il diff contiene anche tre file di infrastruttura di test, nessuno dei quali cambia il comportamento del sito: `playwright.config.mjs` (nuovo, 59 righe), `.gitignore` (+5 righe: `.next-test/`, `test-results/`, `playwright-report/`) e `tsconfig.json` (+1 riga: `.next-test/types/**/*.ts`, aggiunta in automatico da `next build` quando si usa `NEXT_DIST_DIR`). Il codice del sito resta quindi solo `next.config.js` (+3 righe, `distDir`) e `pages/index.js` (`DATA_FISSA_TEST`). Nulla è stato corretto.
- `git status`: pulito a parte `pages/formazione/avviso-1-2026-poc.js` (solo fine riga, nessuna differenza di contenuto) e i file non tracciati che abbiamo deciso di non committare (`verify-*.mjs`, `Claude outputs/`, `public/images/courses/immagini corsi/` [spostata il 6 nov 2026 fuori dal progetto, in `../aletheia-immagini-originali/immagini corsi/`: non era usata da nessuna pagina], `Thumbs.db`).
- Il comando in background chiuso per ultimo (`next lint --quiet`) conteneva anche due `sed` su quei file: erano già stati applicati e committati in `master` prima, quindi non hanno lasciato modifiche.

**Primo passo esatto da cui ripartire domattina**
1. *(prima di toccare Next)* Stabilizzare gli screenshot, senza cambiare i riferimenti dei test "buoni" senza autorizzazione. Proposte, in ordine: (a) in `tests/regressione/pagina.mjs`, prima dello scatto forzare via script `loading="eager"` su tutte le `<img>` e attendere `naturalWidth > 0` su ciascuna (non solo `complete`); (b) forzare visibili i `<Reveal>` con uno stile di prova (`[style*="will-change: opacity, transform"] { opacity: 1 !important; transform: none !important; }`); (c) scattare solo dopo due letture uguali dell'altezza a distanza di 500 ms; (d) provare con 2 worker (`WORKERS=2`). Dopo ogni modifica: rigenerare i riferimenti (con autorizzazione) e rifare due confronti.
2. `npm run test:rapido` esiste già (vedi "Problemi aperti"); va solo reso verde stabilizzando gli screenshot del punto 1: finché `/news` e `/corsi?categoria=…` flakano, usarlo come segnale solo per metadata, HTML, interazioni e chat, e guardare gli screenshot a mano.
3. **Step 13.4.0 → 13.5.11**: `npm i next@13.5.11 --save-exact` (React 18.2 resta), poi `npm run build:test` e `npm run test:rapido`. Se passa senza correzioni, un commit e passo al 14.2.x (ultima patch), poi 15.x con React 19 (usare `npx @next/codemod@canary upgrade latest`), poi 16.x. Suite completa solo alla fine su Next 16, Lighthouse alla fine confrontato con la base (`node tests/lighthouse/lighthouse.mjs confronta base finale`).

**Lighthouse di base — Next 13.4.0** (Lighthouse 13.6.0, mediana di 3 passate, build di produzione locale su `127.0.0.1:3101`, Chromium di Playwright; 2026-11-02)

| Forma | Pagina | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | JS KB |
|---|---|---|---|---|---|---|---|---|---|
| mobile | / | 91 | 97 | 100 | 100 | 1943 | 218 | 0 | 123 |
| mobile | /calendario-corsi | 93 | 96 | 100 | 100 | 2002 | 133 | 0 | 119 |
| mobile | /chi-siamo | 97 | 97 | 100 | 100 | 1956 | 35 | 0.006 | 121 |
| mobile | /corsi/antincendio | 89 | 97 | 100 | 92 | 2112 | 278 | 0 | 220 |
| desktop | / | 99 | 97 | 100 | 100 | 775 | 0 | 0.004 | 123 |
| desktop | /calendario-corsi | 100 | 96 | 100 | 100 | 657 | 0 | 0.002 | 119 |
| desktop | /chi-siamo | 99 | 97 | 100 | 100 | 801 | 0 | 0.003 | 121 |
| desktop | /corsi/antincendio | 97 | 97 | 100 | 92 | 1187 | 0 | 0.001 | 220 |

Note: SEO 92 su `/corsi/antincendio` è già nella base (da indagare a parte, non è una regressione). Per il confronto finale: `node tests/lighthouse/lighthouse.mjs esegui finale` e poi `node tests/lighthouse/lighthouse.mjs confronta base finale`, sulla stessa macchina (font e icone di Google/cdnjs arrivano dalla rete reale).


## Fase 1b – Aggiornamento di Next restando in Pages Router (piano)

Step: 13.4.0 → 13.5.11 → 14.2.x → 15.x (React 19) → 16.x. Suite rapida dopo ogni step; se uno step la passa senza correzioni si prosegue subito; ci si ferma solo se qualcosa rompe aspetto o funzionamento in modo non risolvibile.

Dalle guide ufficiali di aggiornamento, ciò che riguarda questo progetto:
- **Requisiti:** Node ≥ 18.17 (14), ≥ 20.9 (16); TypeScript ≥ 5.1 (16). Locale: Node 24.16, TS 5.9. Impostare `engines.node` (≥ 20.9) in `package.json` al momento dell'aggiornamento a 16 e verificare Node su Vercel.
- **React 19:** con Pages Router è facoltativo già da Next 15; si adotta al passo 15 come da piano. Aggiornare anche `@types/react` e `@types/react-dom`; con i tipi 19 possono comparire errori di tipo (es. `useRef()` senza argomento, namespace `JSX`): `next build` esegue il controllo dei tipi.
- **`next lint` rimosso in 16:** nel progetto non c'è ESLint, quindi si toglie lo script `lint` da `package.json` e si aggiorna `CLAUDE.md` (che lo cita).
- **Turbopack è il bundler predefinito di `next build` in 16:** il progetto non ha configurazione webpack. Se gli screenshot cambiano (ordine del CSS, styled-jsx), usare `next build --webpack` come ripiego e **annotarlo qui come cosa da riprovare in futuro**.
- **`images.domains` deprecato:** convertire in `remotePatterns` con **gli stessi tre domini** (`www.aletheiasrl.it`, `images.unsplash.com`, `images.pexels.com`) più l'host di `WP_URL` se impostato; nessun dominio in più o in meno. Verificare che tutte le immagini esterne si carichino (script `tests/regressione/misura-rete.mjs`).
- **Altri default di `next/image` in 16:** `qualities` solo `[75]` (il codice non usa la prop `quality`), `minimumCacheTTL` 4 ore, `imageSizes` senza 16, query string su immagini locali richiedono `localPatterns` (non ce ne sono). `maximumRedirects` 3.
- **`scroll-behavior: smooth`** (CSS, righe 95 e 2423 di `globals.css`): da 16 Next non lo sovrascrive più durante le navigazioni. Per mantenere il comportamento attuale aggiungere `data-scroll-behavior="smooth"` su `<Html>` in `pages/_document.js`.
- **Output della build:** da 16 `next build` non mostra più "First Load JS"; per il peso del JavaScript si usa Lighthouse (voce `javascriptKB`).
- Nessun impatto: AMP, `serverRuntimeConfig` / `publicRuntimeConfig`, `next/legacy/image`, `@next/font`, middleware (non esiste), `getServerSideProps` (non usato).
- **Lockfile:** `package-lock.json` aggiornato e committato prima del push (altrimenti l'anteprima Vercel fallisce).

---

## Fase 0 – Report di analisi

### 1. Versioni
- Next.js **13.4.0 esatto** (senza `^`), React e React-DOM 18.2.0, TypeScript 5.9 (progetto misto `.js` / `.ts` / `.tsx`), Node locale 24.16. Nessun campo `engines`.
- 13.4.0 è la **prima versione in cui l'App Router è stabile**: la soglia "sotto 13.4" non scatta, ma siamo sulla release più acerba. Non è Next 15: `params` e `searchParams` sono sincroni e la cache di `fetch` non è una questione, perché il progetto legge i dati con axios/cheerio e non con `fetch`. La rivalidazione passa dalle opzioni di segmento (`export const revalidate`).
- Limiti noti di 13.4.0 che toccano questo lavoro: vedi D1 e D2.

### 2. Inventario pagine (`pages/`)

| File | URL | Tipo | Dati | revalidate | `next/router` | Head |
|---|---|---|---|---|---|---|
| `index.js` | `/` | statica | getStaticProps | `isrOptions()` | no | Head + SeoHead |
| `chi-siamo.js` | `/chi-siamo` | statica | getStaticProps | `isrOptions()` | no | Head + SeoHead |
| `contatti.js` | `/contatti` | statica | getStaticProps | `isrOptions()` | no | Head + SeoHead |
| `agenzia-per-il-lavoro.js` | `/agenzia-per-il-lavoro` | statica | getStaticProps | `isrOptions()` (300 s) | no | Head + SeoHead |
| `agenzia-per-il-lavoro/servizi-alla-persona.js` | `/agenzia-per-il-lavoro/servizi-alla-persona` | statica | getStaticProps | `isrOptions()` | no | Head |
| `agenzia-per-il-lavoro/servizi-alle-imprese.js` | `/agenzia-per-il-lavoro/servizi-alle-imprese` | statica | getStaticProps | `isrOptions()` | no | Head |
| `calendario-corsi.js` | `/calendario-corsi` | statica | getStaticProps | `isrOptions()` | no | Head |
| `programma-gol.js` | `/programma-gol` | statica | getStaticProps | `isrOptions()` | no | Head |
| `privacy-cookie.js` | `/privacy-cookie` | statica | getStaticProps | `isrOptions()` | no | Head |
| `reclami-proposte.js` | `/reclami-proposte` | statica | getStaticProps | `isrOptions()` | no | Head |
| `formazione/{corsi-pa, ecm, fondi-interprofessionali, fondo-nuove-competenze, obbligatoria, professionale-specialistica, regionale, regionale-fse}.js` | `/formazione/…` (8) | statiche | getStaticProps | `isrOptions()` | no | Head |
| `formazione/avviso-1-2026-poc.js` | `/formazione/avviso-1-2026-poc` | statica | getStaticProps | `isrOptions()` | no | via `ArchivioShell` |
| `news/index.js` | `/news` | statica | getStaticProps | `isrOptions()` | no | Head |
| `news/[slug].js` | `/news/:slug` | dinamica | getStaticProps + getStaticPaths, `fallback` = `isWpEnabled() ? 'blocking' : false`; **preview mode** | `isrOptions()`, 60 s sul 404 | no | Head |
| `corsi/index.js` | `/corsi` (+ `?categoria=`) | statica con query | getStaticProps | `isrOptions()` | **sì** (`query`, `replace` shallow) | Head |
| `corsi/[slug].js` | `/corsi/:slug` (+ `?livello=`) | dinamica | getStaticProps + getStaticPaths, **`fallback: 'blocking'`** | `isrOptions()` | **sì** (`query`, `replace` shallow) | Head |
| `aiuti-di-stato/[anno].js` | `/aiuti-di-stato/:anno` | dinamica | getStaticProps + getStaticPaths, `fallback` = `isWpEnabled()` | `isrOptions()`, 60 s sul 404 | no | Head |
| `archivio/index.js` | `/archivio` | statica | getStaticProps | `isrOptions()` | no | via `ArchivioShell` |
| `archivio/[...slug].js` | `/archivio/*` | catch-all | getStaticProps + getStaticPaths, `fallback` = `isWpEnabled()` | `isrOptions()` | no | via `ArchivioShell` |

- Nessuna pagina usa `getServerSideProps`. Non esistono `pages/404.js` né `pages/500.js`: oggi vale la pagina 404 predefinita di Next.
- `isrOptions()` (`lib/wp.ts`) restituisce `{ revalidate: 300 }` **solo se `WP_URL` è impostato**, altrimenti nulla (pagine puramente statiche).

### 3. Struttura globale (`_app.js` + `_document.js`)
- **`_document`**: `<Html lang="it">`. Nel `<head>`: preconnect a fonts.googleapis.com, fonts.gstatic.com e cdnjs.cloudflare.com; foglio Google Fonts (Nunito + Viga, `display=swap`); Font Awesome 6.4.0 con `integrity`. Nessun attributo su `<body>`.
- **`_app`**: CSS globali (`styles/globals.css`, poi `lenis/dist/lenis.css`); `ThemeProvider`; `SiteOptionsProvider`; wrapper `<div style="--font-viga …; display: contents">`; `Chatbot` con `dynamic(..., { ssr: false })`; `CookieConsent`; `initLenis()` / `destroyLenis()` in `useEffect`; script inline anti-flash del tema (legge `localStorage`) **nel body**; JSON-LD `Organization` globale; `<meta google-site-verification>`, `<meta robots noindex>` (da `pagina.seo.noindex`) e `<meta description>` predefinita, tutti letti da `pageProps` (`siteOptions`, `pagina`).
- Nessun analytics, nessun `next/script`, nessun `next/font`.

### 4. Route API (`pages/api/`) – restano dove sono
`chatbot-ai.js` (Gemini), `chatbot-unanswered.js` (log domande), `preview.js` e `exit-preview.js` (preview mode di WordPress), `revalidate.js` (webhook WordPress → `res.revalidate`).

### 5. Configurazione
- `next.config.js`: `reactStrictMode`, `env.NEXT_PUBLIC_WP_ORIGIN`, `images.domains` (aletheiasrl.it, unsplash, pexels, host di `WP_URL`) e **`redirects()`**: circa 51 redirect 301 generati dal catalogo (`/corsi/<variante>` → `/corsi/<famiglia>?livello=N`), 2 per gli aiuti di Stato, 1 per l'archivio. Nessun rewrite, header, `basePath`, `trailingSlash`, middleware.
- **`i18n`: assente** → nessun blocco.
- Variabili d'ambiente: `WP_URL`, `WP_SHARED_SECRET`, `NEXT_PUBLIC_WP_ORIGIN`, `GEMINI_API_KEY`. Senza `WP_URL` il sito è interamente statico e usa i dati locali.
- Esiste già una cartella `app/` alla radice, **vuota**.

### 6. SEO
- Per pagina: `<Head>` con `<title>` e, nella maggior parte dei casi, `SeoHead` (description, canonical, Open Graph, Twitter; `SITE_URL = https://www.aletheiasrl.it`). Le pagine dell'archivio ricevono i meta da `ArchivioShell`.
- Globali (da `_app`): JSON-LD Organization, verifica Google, noindex condizionale, description predefinita.
- `public/robots.txt` statico (`Disallow: /checkout`, `/carrello`); **nessuna sitemap**; favicon `public/favicon.png`; nessun manifest.

### 7. WordPress headless
- Lettura REST in `lib/wp*.ts` (news, calendario, corsi, aiuti, archivio, pagine, partner, schede, sedi, faq, opzioni del sito) con ripiego sui dati locali se `WP_URL` è vuoto. Cache: ISR di pagina via `isrOptions()` + invalidazione on-demand con `/api/revalidate`. Anteprima: `pages/api/preview` + preview mode nelle sole news (`getNewsArticle(slug, { preview, previewData })`), con anteprima live in `lib/live-preview.ts`.

### 8. Componenti a rischio (→ `"use client"`)
- Hook / API del browser: `Header`, `Chatbot` (usa `router.pathname`), `CookieConsent`, `EnrollmentProgress`, `FormAzienda`, `FormCandidato`, `HeroParallax`, `JobOfferCard`, `NumberCounter`, `Reveal`, `ThemeToggle`, `context/ThemeContext`, `lib/live-preview`, `lib/lenis`.
- **Pagine intere**: quasi tutte usano `useState` / `useEffect` / framer-motion o **`<style jsx>` (21 file)** → vanno marcate `"use client"` per intero; styled-jsx non funziona nei Server Component.
- `next/router` in 3 file: `corsi/index.js`, `corsi/[slug].js`, `components/Chatbot.tsx`.

### 9. Elenco URL (circa 82 + 404)
- **Statiche (22)**: `/`, `/chi-siamo`, `/contatti`, `/calendario-corsi`, `/programma-gol`, `/privacy-cookie`, `/reclami-proposte`, `/news`, `/corsi`, `/archivio`, `/agenzia-per-il-lavoro`, `/agenzia-per-il-lavoro/servizi-alla-persona`, `/agenzia-per-il-lavoro/servizi-alle-imprese`, e le 9 sotto `/formazione/` (corsi-pa, ecm, fondi-interprofessionali, fondo-nuove-competenze, obbligatoria, professionale-specialistica, regionale, regionale-fse, avviso-1-2026-poc).
- **`/corsi/:slug`**: 39 famiglie (da 90 varianti grezze); le altre 51 varianti sono redirect 301.
- **`/news/:slug`**: 15 articoli locali.
- **`/aiuti-di-stato/:anno`**: 2023 e 2024 (più i redirect da `/aiuti-di-stato-2023` e `-2024`).
- **`/archivio/*`**: 2 famiglie + le voci locali `avviso-7-2023` e `avviso-20-2024-fse` (`avviso-1-2026-poc` è un redirect verso `/formazione/…`).
- **Varianti con query**: `/corsi?categoria=<chiave>` (menu) e `/corsi/:slug?livello=N` (redirect e selettore dei livelli).
- Da aggiungere ai test: pagina 404 (`/url-inesistente`), alcuni redirect, `/robots.txt`.
- La lista definitiva la genera lo script della Fase 1, dalle stesse fonti dei `getStaticPaths`.

### 10. Piano (dalla pagina più semplice alla più complessa)
1. `/reclami-proposte` (pilota: semplice, poco stato).
2. `/privacy-cookie`, `/programma-gol`, `/contatti`, `/chi-siamo`.
3. Le 9 pagine `formazione/*` e le 2 `agenzia-per-il-lavoro/servizi-*` (stesso schema: `HeroTitle`, `CtaFinale`, `<style jsx>`).
4. `/calendario-corsi`, **identica a oggi** (nota finale della richiesta).
5. `/news`, `/news/[slug]` (preview mode → D2), `/aiuti-di-stato/[anno]`, `/archivio` e `/archivio/[...slug]`.
6. `/agenzia-per-il-lavoro` e la **home** (la più pesante: parallasse, marquee, ticker, contatori).
7. `/corsi` e `/corsi/[slug]` per ultime (query string, `router.replace` shallow, `fallback: 'blocking'`, 39 famiglie + redirect).
8. `app/not-found.tsx` e `app/error.tsx`; poi Fase 4.

### Rischi
- **R1 – `revalidate` condizionale.** Oggi `isrOptions()` decide a runtime (con o senza WordPress). In `app/`, `export const revalidate` e `dynamicParams` devono essere **letterali statici**: non si può scrivere `isWpEnabled() ? 300 : false`.
- **R2 – styled-jsx.** 21 file; funziona solo in componenti client e richiede il registry di styled-jsx, altrimenti gli stili mancano nell'HTML pre-renderizzato (flash non stilato).
- **R3 – Query string e pre-render.** `useSearchParams` in una pagina statica fa tornare il rendering lato client fino al `<Suspense>` più vicino: se la pagina è tutta client e senza Suspense, l'**HTML pre-renderizzato può svuotarsi** (SEO e un solo H1 nell'HTML). Va confrontato l'HTML di `/corsi` e `/corsi/:slug` con quello attuale.
- **R4 – Head.** `next/head` e `SeoHead` come figlio non esistono in `app/`: i meta passano a `metadata` / `generateMetadata` e devono reggere i dati che oggi arrivano dalle props (`pagina.seo`, `siteOptions`). JSON-LD e noindex per pagina vanno resi nel body o nei metadata.
- **R5 – 404 predefinita.** Oggi è quella di default di Next. `app/not-found.tsx` deve riprodurla (stesso testo e stessi stili) o l'aspetto cambia.
- **R6 – Tema.** Lo script anti-flash è nel body di `_app`: in `app/` va nel layout nello stesso punto, senza warning di idratazione su `<html class>`.
- **R7 – Ordine CSS.** `globals.css`, poi `lenis.css`, poi i `<style jsx>` per pagina: l'ordine di cascata nell'output può cambiare.
- **R8 – Playwright.** Nel progetto c'è solo `playwright-core` (devDependency) e i browser Chromium in `ms-playwright`; manca `@playwright/test`. Si risolve nella Fase 1.

### Decisioni da prendere
- **D1 – Versione di Next.** 13.4.0 è la prima release stabile dell'App Router, con bug noti sulle prime versioni. La regola 3 vieta di aggiornare senza tua conferma. Proposta: portare **solo Next** a 13.5.x (stesso major, stesso React 18.2) prima di iniziare; alternativa: restare a 13.4.0 accettando i rischi.
- **D2 – Preview delle news.** Il preview mode di Pages Router (`res.setPreviewData`) non è leggibile dalle pagine di `app/` in 13.4.0 (servirebbe `draftMode`, arrivato dopo). Opzioni: (a) lasciare `news/[slug]` in `pages/` fino alla fine (convivenza ammessa, mai lo stesso percorso in entrambe); (b) migrarla a `draftMode` dopo l'aggiornamento di D1.
- **D3 – `revalidate` condizionale.** (a) `revalidate = 300` sempre: senza WordPress le pagine si rigenerano ogni 5 minuti restituendo lo stesso HTML; (b) un letterale scelto da una variabile d'ambiente di build. Raccomandato (a): per i visitatori è identico.
- **D4 – `fallback` dinamico.** `dynamicParams` va statico. Con `isWpEnabled() ? 'blocking' : false` si imposta `true` e, se lo slug non esiste, `notFound()` dà 404 come oggi.
- **D5 – Pagine client.** Confermi che le pagine con hook o `<style jsx>` diventano `"use client"` per intero (un `page.tsx` server con `generateMetadata` e dati, che renderizza un componente client con gli stessi props)? È l'unica via senza toccare il markup.
- **D6 – Ramo principale.** Il repository usa `master`: la regola "mai su main" si applica a `master`.
- **D7 – File non committati.** `pages/formazione/avviso-1-2026-poc.js` risulta modificato solo nei fine riga; script `verify-*.mjs` e cartelle di immagini sono non tracciati. Restano fuori dai commit di migrazione.

## Da valutare dopo
- `CLAUDE.md` dice "Next.js 13" e "nessun testing framework": da aggiornare a migrazione finita.
- Nessuna sitemap né manifest.
- `SITE_URL` punta a `www.aletheiasrl.it`, il sito di prova è `aletheiasrl.vercel.app`: i canonical dell'anteprima puntano a un dominio diverso (comportamento attuale, non toccato).
- ~~`images.domains` è deprecato a favore di `remotePatterns`~~ — **GIÀ FATTO**: `next.config.js` usa `images.remotePatterns` (restava solo un commento).
- ~~`components/CourseHero.tsx` non è usato da nessuna pagina~~ — **RIMOSSO** il 12 novembre (branch `pulizia-codice`).
- ~~`iside-bold.svg` e `promesys-rebranding.png` non sono più referenziati~~ — **RIMOSSI** il 12 novembre (branch `pulizia-codice`, verificato con grep su codice, dati e test).
- **Immagini esterne** (misurate il 2 novembre 2026, con server di produzione locale, solo sulle 37 pagine campione): arrivano **tutte da `next/image`** (`/_next/image?url=…`, ottimizzatore lato server, config `images.domains`); nessuna immagine esterna è caricata direttamente dal browser. Domini e pagine: `images.unsplash.com` (`/`, `/agenzia-per-il-lavoro`, `/corsi/icdl-base`, `/formazione/professionale-specialistica`, `/formazione/regionale`, `/formazione/regionale-fse`, `/corsi?categoria=icdl`), `images.pexels.com` (`/agenzia-per-il-lavoro`), `www.aletheiasrl.it` (`/agenzia-per-il-lavoro`, `/news`, due articoli di news). Tempi di caricamento: a freddo (cache dell'ottimizzatore vuota) 180 ms in media per Unsplash (max 308), 234 ms Pexels, 280 ms aletheiasrl.it (max 553); a caldo 30–55 ms. Altre risorse esterne dirette: font e icone (`fonts.googleapis.com`, `fonts.gstatic.com`, `cdnjs.cloudflare.com`, 37 pagine su 37) e Google Maps in `/contatti`. I timeout di 2 minuti visti nei primi test (`/corsi`) non sono dovuti alle immagini esterne e non si riproducono su una pagina alla volta: probabile carico della CPU con più worker in parallelo.
- Dopo gli aggiornamenti di Next, il comportamento di `next/image` può cambiare (vedi i default di Next 16 nel piano della Fase 1b): ricontrollare le immagini esterne con `tests/regressione/misura-rete.mjs`.
- `next build` con `NEXT_DIST_DIR=.next-test` fa aggiungere automaticamente a `tsconfig.json` la riga `.next-test/types/**/*.ts` (innocua).

## Infrastruttura di test (Fase 1)

Tutto sta in `tests/` e `playwright.config.mjs`; i test girano su una **build di produzione** in una cartella separata (`.next-test`), così non pestano `next dev`.

- **Build:** `npm run build:test` (usa `NEXT_DIST_DIR=.next-test` e `DATA_FISSA_TEST=2026-08-10`).
- **Esecuzione:** `npm run test:regressione` (avvia da sé `next start -p 3101` sulla build di test; `PORTA_TEST`, `WORKERS`, `CHROMIUM_PATH` configurabili). Chromium: usa quello già in `ms-playwright`.
- **Contenuto:**
  - `metadata.spec.mjs`: 113 URL (HTML grezzo senza JavaScript: status, lang, title, description, canonical, Open Graph, Twitter, JSON-LD, robots, H1, link interni, testo e immagini), `robots.txt` e i 75 redirect di `next.config.js` (status e `Location`).
  - `visivo.spec.mjs`: screenshot a pagina intera di 37 URL a 390, 768 e 1440 px, in tema chiaro e scuro. Per le famiglie di pagine (corsi, news, archivio, aiuti) si campionano alcune pagine per tipo di layout; tutte le altre sono coperte dal confronto del metadata. Pagine senza screenshot: gli altri 39 corsi (`/corsi/*`), 13 news, 18 voci d'archivio e le restanti varianti `?categoria=` (45 + 18 + 13 URL elencati in `tests/regressione/urls.json`, campo `visivo: false`).
  - `interazioni.spec.mjs`: menu mobile, sottomenu Formazione (desktop e mobile), filtri e contatore di `/calendario-corsi`, filtri di `/corsi` da query string (tutte e 12 le categorie, reset, `?livello=`), 404, campi dei form (senza inviare), sezione "Corsi in partenza" della home con data congelata.
  - `chatbot.spec.mjs`: il pulsante della chat è presente, abilitato, in basso a destra, e apre/chiude la finestra. Negli screenshot di pagina la chat (`.chatbot-root`) è nascosta.
- **Riferimenti.** Versionati in Git: `tests/riferimenti/dati/` (JSON di metadata e interazioni), `tests/riferimenti/rete/` (copie locali di font e immagini esterne), `tests/riferimenti/lighthouse/` e `tests/riferimenti/rete-misura.json`. **NON versionati:** gli screenshot PNG in `tests/riferimenti/immagini/` (228 file, circa 158 MB, cartella in `.gitignore`): vedi la sezione "Screenshot di riferimento (fuori da Git)" qui sotto. Non si rigenerano senza autorizzazione.
- **Test indipendenti dalla rete:** `tests/regressione/rete.mjs` serve da copia locale font, icone, immagini esterne (anche quelle passate da `/_next/image?url=https://…`, di cui si salva l'originale) e blocca Google Maps (l'iframe diventa vuoto: la mappa **non** è nel confronto). Con una copia mancante il test fallisce (non avvisa soltanto). Per registrare nuove copie: `AGGIORNA_RETE=1`.
- **Hook di test nel codice del sito (da riportare identici se si riscrive la home):** in `pages/index.js` la riga `const oggiISO = process.env.DATA_FISSA_TEST || new Date()…` congela "oggi" per la sezione "Corsi in partenza"; in produzione la variabile non esiste. Commit separato e documentato. `next.config.js` ha `distDir: process.env.NEXT_DIST_DIR || '.next'` (stesso valore di sempre senza variabile).
- **Lighthouse:** `tests/lighthouse/lighthouse.mjs` (nessuna dipendenza nel progetto, usa `npx lighthouse@13.6.0`); vedi "Stato al rientro".
- **Suite rapida (`npm run test:rapido`, creata il 2 novembre 2026; i test portano il tag `@rapido` nel titolo):** metadata di tutti gli URL, interazioni, chat e screenshot a 1440 px chiaro di queste 20 pagine: `/`, `/calendario-corsi`, `/corsi`, `/corsi?categoria=sicurezza-lavoro`, `/corsi/antincendio`, `/corsi/macchine-movimento-terra`, `/news`, `/news/bonus-giovani-under-35-aprile-2026`, `/formazione/obbligatoria`, `/formazione/ecm`, `/formazione/avviso-1-2026-poc`, `/chi-siamo`, `/contatti`, `/aiuti-di-stato/2023`, `/archivio`, `/archivio/avviso-7-2023`, `/agenzia-per-il-lavoro`, `/agenzia-per-il-lavoro/servizi-alla-persona`, `/privacy-cookie`, `/url-inesistente-404`. Tempo misurato: 6 min 17 s con la build (la stima era 10–12 minuti). Suite completa (un passaggio): circa 47 minuti.
- **Misura:** 229 test visivi + interazioni in 43,7 min con 3 worker; metadata di 115 test in 7 s.

## Screenshot di riferimento (fuori da Git)

- Stanno in `tests/riferimenti/immagini/` (228 PNG, circa 158 MB), ignorata da Git. Sono il riferimento visivo del sito su **Next 13.4.0** e vivono solo su questo computer: non cancellare la cartella.
- **Come rigenerarli** (solo con autorizzazione, e solo dal commit di partenza: rigenerarli da codice già aggiornato cancellerebbe il riferimento): `git checkout riferimenti-next-13.4.0` (tag sul commit di partenza, Next 13.4.0 + soli hook di test), `npm ci`, `npm run build:test`, poi `AGGIORNA_RIFERIMENTI=1 npx playwright test visivo interazioni --update-snapshots`. I test visivi non sono ancora del tutto stabili (vedi "Stato al rientro"): una rigenerazione non darà pixel identici.
- Con `npm run test:regressione` i test visivi confrontano con questa cartella; se manca, falliscono con "A snapshot doesn't exist".
- Copia di sicurezza della cronologia originale (con i PNG dentro): branch `migrazione-app-router-backup` (si può eliminare, con `git gc --prune=now`, quando non serve più).

## Fasi 2–5: rimandate

La migrazione all'App Router è sospesa. Note utili per riprenderla (decisioni già prese e punti critici, da rivedere alla luce di Next 16):
- **Prerequisito:** Next 16 in Pages Router (Fase 1b) e screenshot stabili.
- **Stabilità dei test (aperto, 13 novembre 2026):** `tests/regressione/scorrimento.spec.mjs:16` ("clic su un corso 500 ms dopo la rotellina, la scheda parte dall'alto") fallisce saltuariamente di un solo fotogramma: 5 fotogrammi con scorrimento > 0 contro la soglia di 4 (su 181). Visto in `npm run test:rapido` completo sul branch `viewport-ipad`; rilanciato da solo (×3) è sempre verde (15/15), nessun legame con il meta viewport. **Da rendere più robusto** (ad esempio contando i fotogrammi dopo che la pagina ha finito di caricare, o ripetendo la misura), **non da allentare a caso** alzando la soglia.
- **D2 – preview delle news:** con Next 16 si usa `draftMode()`; `news/[slug]` va migrata per ultima adattando le route API di preview di WordPress; verificare che la preview funzioni come oggi.
- **D3 – `revalidate`:** non usare 300 a priori: controllare su Vercel (o chiedere) se `WP_URL` è impostato in produzione e usare esattamente il valore che oggi vale in produzione. Senza `WP_URL` le pagine sono statiche pure: cambia cosa significa "identico". Nota: in `app/` `revalidate` e `dynamicParams` devono essere letterali statici (oggi `isrOptions()` decide a runtime).
- **D4 – `fallback`:** `fallback: false` → `dynamicParams = false`; `blocking`/`true` → `dynamicParams = true` con `notFound()` per gli slug inesistenti; gli status HTTP devono restare quelli di oggi.
- **D5 – styled-jsx:** componenti client ammessi, ma `page.tsx` resta sempre Server Component (fetch dati ed export di `metadata`/`generateMetadata`) e renderizza un componente client (es. `XxxClient.tsx`) con il markup attuale; aggiungere il registry di styled-jsx nel layout (`useServerInsertedHTML`) e verificare nei test che non ci sia flash di pagina senza stili.
- **Query string** (`/corsi`, `/corsi/:slug`): l'HTML pre-renderizzato deve contenere gli stessi contenuti di oggi (la pagina statica è generata senza filtri, che si applicano lato client): il fallback di `<Suspense>` attorno a `useSearchParams` deve mostrare l'elenco completo non filtrato, non uno spazio vuoto; verificarlo confrontando l'HTML grezzo (test `metadata.spec.mjs`, campo `testoSha1`) prima e dopo.
- **404:** riprodurre identica quella attuale di default di Next, con screenshot e status 404 (riferimento: test `404` e `/url-inesistente-404`).
- **`DATA_FISSA_TEST`:** riportare identica la logica nella nuova home, altrimenti i test della home falliscono per il motivo sbagliato.
- **Altre decisioni minori:** approvate le proposte del report, salvo quelle che cambiano URL, status HTTP o aspetto (da chiedere).
- **Regole:** un commit per passo, `MIGRAZIONE.md` aggiornato, mai su `master`, nessun redesign né refactoring extra.

## FATTO (17 novembre 2026, pulizia finale): pagine `/diagnostica` tolte (storico del 6 novembre 2026)
Pagine temporanee `/diagnostica`, `/diagnostica-b` (meta viewport senza `initial-scale`) e `/diagnostica-c` (`width=1024`): `pages/diagnostica*.js` + `components/DiagnosticaPagina.js`, test `tests/regressione/diagnostica.spec.mjs` (da eliminare tutti, prima dei DNS). La prima è la pagina originale per misurare sull'iPad vero che larghezza vede il sito (innerWidth, visualViewport, clientWidth/scrollWidth, devicePixelRatio, user agent, maxTouchPoints, pointer/hover, orientamento), perché lo scorrimento orizzontale segnalato su iPad in verticale non si riproduce in Chromium né in WebKit emulato. Ha `noindex`, non è linkata da nessuna parte e il sito non ha una sitemap. **Prima del passaggio dei DNS: eliminare i due file e riavviare la suite.** Se i dati dell'iPad spiegano il problema, annotare qui la causa e la correzione.

## iPad: viewport e scorrimento laterale (13 novembre 2026) – branch `viewport-ipad`, in attesa della prova sull'anteprima

**Sintomo (6 nov).** iPad mini, Chrome, verticale, modalità "sito desktop": il browser disegnava il sito a ~1024 pt su uno schermo da 744 pt e la pagina scorreva di lato, su tutto il sito. Il tentativo con `zoom` via script (`048df30`) non ha funzionato ed è stato annullato (`3497a74`).

**Misure di oggi, sull'iPad vero** (iPad mini, iPadOS 27.0.1, Chrome 157, modalità desktop), su `/diagnostica-b` dell'anteprima `diagnostica-sporgenze` (meta `width=device-width`, senza `initial-scale`):
- aperta in verticale: innerWidth, clientWidth e scrollWidth tutti 744; `max-width:1023` vero; nessuno scorrimento;
- aperta in orizzontale: 1133 (una volta 1015), nessuno scorrimento;
- aperta in orizzontale e girata in verticale: ricalcola da sola a 744, nessuno scorrimento;
- `/chi-siamo` dell'anteprima, che ha ancora `initial-scale=1`, aperta in verticale: non scorre.

**Causa.** Il meta `width=device-width, initial-scale=1` che ogni pagina dichiarava da sé. Senza `initial-scale` l'iPad in modalità desktop fa stare la pagina nello schermo (744 pt, `max-width:1023` vero, quindi il layout tablet con hamburger). Resta da capire perché `/chi-siamo` con `initial-scale=1` non scorra nel test di oggi: non lo so, e non cambia la scelta, perché il sintomo del 6 nov era proprio con `initial-scale=1`.

**Correzione (variante B, scelta dal committente).**
- Un solo punto: `<meta name="viewport" content="width=device-width">` in `pages/_app.js` (vale per tutte le pagine, 404 comprese). Tolte le 26 copie `width=device-width, initial-scale=1` da pagine e componenti (`ArchivioShell`, `CatalogoCorsi`, `ModuloIscrizione`, tutte le `pages/`). Le pagine `/diagnostica*` lo ridefiniscono apposta: `next/head` tiene l'ultimo meta con lo stesso `name`, quindi **non rimetterlo nelle singole pagine**.
- Test: `tests/regressione/viewport.spec.mjs` (ogni pagina, 404 comprese, ha un solo meta viewport e vale `width=device-width`; nessun file di `pages/` o `components/` ne dichiara uno proprio, tranne `_app.js` e `DiagnosticaPagina.js`).
- Riferimenti: i 108 file `tests/riferimenti/dati/metadata/*.json` ora hanno `width=device-width`; in ognuno è cambiata solo quella riga (verificato con `git diff`: 108 file, 108 righe tolte e 108 aggiunte). I 12 file `corsi_categoria_*.json` non sono letti da nessun test (quegli indirizzi ora sono redirect) e non sono stati toccati.
- Suite completa sul branch (build di prova, un worker, 20 min): 295 verdi; gli unici 108 rossi erano questi riferimenti, ora aggiornati, `metadata.spec.mjs` verde (113 test).
- Telefoni (390 px, verticale/orizzontale, zoom al focus, rotazione), iPad in orizzontale e desktop: **non verificati con un confronto a parte**, per scelta: vale l'esito della suite (layout, scorrimento orizzontale, loghi, moduli, SEO, font, 404 verdi). Lo zoom al focus e la rotazione di iPhone non sono riproducibili con Playwright: si provano sull'anteprima.

**I 16 pt (bodyScrollWidth 760 su 744).** Non era un elemento del sito: era l'iframe di "Prova 3 · riquadro stretto" in `/diagnostica*`, largo quanto lo schermo (744) dentro il `<main>` con `padding: 1rem`, quindi bordo destro a 16+744 = 760. Compare solo dopo aver premuto "Prova 3" (da qui "a volte"). Corretto con `marginLeft: -1rem` e `box-sizing: border-box` in `components/DiagnosticaPagina.js`; test in `diagnostica.spec.mjs` (dopo "Prova 3" body e html ≤ innerWidth a 744 pt). Nessun elemento del sito sporge: scansione di tutte le pagine di `urls.json` a 744 px, in Chromium e WebKit, con e senza emulazione mobile e touch (zero elementi liberi oltre la finestra; `html` e `body` valgono 744).

**Ipotesi sul 1133 (DA CONFERMARE sull'anteprima).** Alle 10:19 `/diagnostica-b` in PRODUZIONE dava, in verticale, innerWidth 744 e scrollWidth 1133 (scala 1). Verificato: il meta di quella pagina in produzione è identico a quello dell'anteprima (`width=device-width`); l'unica differenza è che in produzione manca la sezione "Sporgenze" (solo misure, non cambia il layout sopra). Quindi la pagina non spiega il 1133. Ipotesi: layout rimasto a 1133 da un'apertura o da una rotazione precedente in orizzontale (1133 è proprio la larghezza dell'iPad mini in orizzontale), e misurato prima che il browser lo ricalcolasse. Da confermare sull'anteprima del branch: aprire in una scheda NUOVA in orizzontale e girare in verticale, e viceversa, leggendo scrollWidth subito dopo la rotazione e dopo qualche secondo; fare lo stesso su Safari e su iPhone. Se il 1133 ricompare con scala 1 e `scrollX` possibile, la correzione non basta.

**Da fare.** Prova sull'anteprima del branch (iPad Chrome e Safari, aprendo in orizzontale e girando in verticale; iPhone). **Il merge in `master` aspetta l'ok del committente.** Le pagine `/diagnostica*`, i loro test e `DiagnosticaPagina.js` restano fino alla sua conferma; poi eliminarli (vedi la sezione sotto, prima dei DNS).

**Esito della prova sull'iPad vero (13 novembre 2026, iPad mini, iPadOS 27.0.1, Chrome, modalità desktop), anteprima `viewport-ipad` e sito attuale.**
- **Dall'orizzontale al verticale:** con la correzione la pagina si adatta, nessuno scorrimento. È il caso che prima falliva.
- **Dal verticale all'orizzontale:** sia il sito attuale sia la correzione restano più stretti dello schermo (fascia grigia a destra, hamburger). Si sistema ricaricando la pagina. **Difetto già presente prima della correzione, non introdotto da essa.**
- **Decisione:** la correzione va in `master` (merge dopo `test:rapido` completo verde).

**PUNTO APERTO (da valutare DOPO il lancio, non ora): rotazione verticale → orizzontale in Chrome su iPad in modalità desktop.** Il browser non ricalcola la larghezza del layout e la pagina resta a 744 pt su uno schermo da 1133 pt. Idea da provare: uno script che al cambio di orientamento (`orientationchange` / `resize` di `screen.orientation`) riscrive il meta viewport (ad esempio lo rimuove e lo rimette) per costringere il browser a rileggerlo. Va provato sull'iPad vero, in Chrome e Safari, e controllato che non cambi nulla su telefoni e desktop. Non implementato.

**Pagine di diagnostica.** `/diagnostica`, `/diagnostica-b`, `/diagnostica-c` (con `components/DiagnosticaPagina.js` e `tests/regressione/diagnostica.spec.mjs`) restano online fino a **14 giorni dopo il lancio**, come deciso il 13 novembre 2026; poi si eliminano e si riavvia la suite.

**Rotazione su iPad (Chrome, modalità desktop): misure e script (13 novembre 2026) – branch `rotazione-script`, in prova sull'anteprima.**
- **Riferimenti al bug (ricerca del committente):** bug noto di WebKit nelle webview, quindi anche di Chrome su iOS: <https://bugs.webkit.org/show_bug.cgi?id=170595>. L'equivalente di Firefox in modalità desktop: <https://bugzilla.mozilla.org/show_bug.cgi?id=1509552>. Le soluzioni usate da altri progetti: ascoltare `orientationchange` e `resize` (anche con `ResizeObserver` su `documentElement`), ricontrollare dopo l'assestamento (500 ms, 1 s) e riscrivere il meta viewport.
- **Misure sull'iPad vero, `/diagnostica-b` senza rimedio:** orizzontale → verticale: `innerWidth` e `visualViewport` 744, ma `clientWidth`, `scrollWidth` e `bodyScrollWidth` 1133, `(orientation: landscape)` e `(min-width:1024px)` ancora vere: il layout resta largo e la pagina scorre a destra. Con il rimedio **a** (toglie e rimette lo stesso elemento meta) lo stesso passaggio dà 744 su `innerWidth`, `visualViewport`, `clientWidth`, `scrollWidth` e `bodyScrollWidth`, con le media query corrette. Una sola prova (non erano state provate b e c). `screen` resta a 744×1133 in entrambe le orientazioni: non serve per rilevare la rotazione. Nel registro comparivano solo eventi `resize` (raffiche mentre la barra del browser si anima): non risulta che `orientationchange` arrivi in modalità desktop, quindi lo script ascolta anche `screen.orientation` (evento `change`).
- **Script:** `lib/rotazione-viewport.js`, avviato da `pages/_app.js`. Regole decise dal committente: a ogni cambio di orientamento il meta viewport viene riscritto subito, a 500 ms e a 1000 ms (stesso elemento, non uno nuovo: con un elemento nuovo `next/head` ne reinserisce uno suo e restano due meta); nessuna condizione su `innerWidth`/`clientWidth`/`outerWidth` (in quel momento sono inaffidabili); solo dispositivi touch (`pointer: coarse`); nessun intervento sui `resize` normali (tastiera, barra del browser); nessun ciclo (un nuovo cambio riavvia la sequenza, al massimo 3 riscritture per cambio). Log in console solo in sviluppo o con `?diagnostica`.
- **Attenzione quando si prova:** sulle pagine di diagnostica il sito ora corregge da solo la rotazione, quindi "Nessun rimedio" non mostra più il difetto. Per rivederlo (confronto) usare `aletheiasrl.vercel.app/diagnostica-b`, che ha ancora il codice senza script, finché lo script non va in `master`.
- **Test:** `tests/regressione/rotazione-viewport.spec.mjs` (12): scatta a ogni orientamento (0, ~500, ~1000 ms), anche con `screen.orientation`; non scatta su `resize` normali né su desktop; stesse misure, stesso scorrimento e stesso meta su telefono (verticale e orizzontale) e iPad; nessun ciclo; un solo meta dopo un cambio di pagina; log solo con `?diagnostica`. Il difetto vero non si riproduce in Chromium: va provato sull'iPad (Chrome e Safari, entrambi i versi, almeno 10 rotazioni). Se non funziona, si scarta il branch.
- **Correzione dell'innesco (13 novembre 2026, branch `rotazione-script-2`).** Il committente ha provato la prima versione sull'iPad e il difetto è rimasto: probabilmente lo script non partiva, perché il registro di `/diagnostica-b` mostrava solo eventi `resize`, mai `orientationchange` (indizio, non prova: il registro teneva solo le ultime 24 righe). Aggiunto un secondo innesco: su dispositivi touch un `resize` in cui la **larghezza** cambia di almeno 50 px (`LARGHEZZA_MIN_PX`) avvia la stessa sequenza (0, 500, 1000 ms). Tastiera e barra del browser cambiano solo l'altezza e non fanno nulla; con la pagina zoomata (`visualViewport.scale` ≠ 1) il resize non fa partire nulla. Più innesci entro 300 ms (`SEQUENZA_DOPPIA_MS`) sono la stessa rotazione e non riavviano la sequenza: una rotazione = 3 riscritture. Test: `rotazione-viewport.spec.mjs`, 16.
- **Terza versione (13 novembre 2026, branch `rotazione-script-3`).** La seconda versione, in `master` (`491ae9d`), non ha cambiato nulla sull'iPad: orizzontale a posto, verticale che resta largo come in orizzontale. Cause possibili (ipotesi): lo script non partiva, oppure partiva ma le riscritture a 0/500/1000 ms arrivavano prima della fine della raffica di `resize` (1,5–2 s) mentre con il rimedio "a" della diagnostica, applicato a ogni `resize` durante tutta la raffica, il layout era tornato corretto. Modifiche: (1) per 2,5 s dopo un innesco ogni `resize` riscrive il meta 120 ms dopo (la finestra non si allunga con le riscritture: nessun ciclo); (2) ogni evento e riscrittura vanno in `window.__rotazioneLog` e `/diagnostica*` li mostra nella sezione "Script del sito" (e in "Copia i dati", campo `scriptSito`), perché da iPad la console non si legge: se dopo una rotazione la sezione è vuota, lo script non ha ricevuto nessun evento. Test: `rotazione-viewport.spec.mjs` (19).
- **Script di rotazione RIMOSSO da `master` (13 novembre 2026, revert dei merge `54e488b`, `491ae9d`, `d3eb6d7`).** Il registro dello script (`scriptSito`) ha mostrato che l'iPad manda tutti gli eventi (`resize`, `orientationchange`, `screen.orientation`) e che lo script partiva, ma che **riscrivere il meta in orizzontale peggiora le cose**: subito dopo il `resize` si legge `inner 1133` / `client 744`; dopo la riscrittura `inner` torna a 744 mentre `outer` resta 1133 (4 volte su 4). Ipotesi coerente: `width=device-width` viene calcolato dalla larghezza di `screen`, che su questo iPad resta 744×1133 in entrambe le orientazioni, quindi la riscrittura dà sempre 744 (giusto in verticale, sbagliato in orizzontale). L'unico valore che segue la rotazione in tempo reale è `outerWidth` (744 in verticale, 1133 in orizzontale). In `master` resta solo la variante B del meta viewport (`width=device-width`, in `_app.js`) e le pagine di diagnostica con i rimedi a, b e c. Le note qui sopra sulle tre versioni dello script restano come storia. **Ultimo giro (13 novembre 2026):** prova del rimedio "d" nella diagnostica (`width=<outerWidth>` solo se serve); se non funziona in modo pulito in entrambi i versi ci si ferma e resta la variante B, con la fascia grigia in orizzontale annotata come bug noto di Chrome su iPad (WebKit 170595), da rivalutare dopo il lancio.
- **Prova del rimedio "d" (13 novembre 2026, branch `prova-rimedio-d`, pagina `/diagnostica*`, nessuno script sul sito).** `lib/rotazione-larghezza.js` (funzione pura `decidiLarghezza`): il meta diventa `width=<outerWidth>` SOLO se `outerWidth` è disponibile, la pagina non è zoomata, `outerWidth` coincide con `innerWidth` (±20 px: altrimenti potrebbe non essere la larghezza della finestra, es. Split View o Stage Manager, e non interviene) e `clientWidth` differisce da `outerWidth` di più di 20 px. Una decisione dopo ogni raffica di eventi (+150 ms) e due riprove (+650, +1350 ms), al massimo 3 interventi per rotazione, un solo rimedio alla volta (con d non girano a, b, c). Nel registro: valori PRIMA di ogni intervento e DOPO (subito, +400 ms, +1,5 s), oppure il motivo del mancato intervento. Su telefoni e desktop `inner`, `client` e `outer` coincidono: non scatta mai (test). Split View e Stage Manager: provati solo con valori simulati, non su un iPad vero.
- **Scoperta da ricordare per qualsiasi script futuro:** un `setAttribute('content', …)` sul meta viewport viene **rimesso a posto da `next/head` al render successivo** (circa 400 ms dopo, quando la pagina si ridisegna): il valore va tenuto nello stato di React e passato a `<meta content={…}>` (nella diagnostica: `metaAttivo`). Vale anche per il meta di `pages/_app.js`: se si tornerà a uno script sul sito, il meta di `_app.js` dovrà leggere il valore da uno stato/contesto e non essere modificato direttamente nel DOM.
- **Se il rimedio d non funziona in modo pulito in entrambi i versi sull'iPad vero:** ci si ferma. Resta la variante B del meta viewport e la fascia grigia in orizzontale è un bug noto di Chrome su iPad (WebKit 170595), da rivalutare dopo il lancio. Se funziona: lo script del sito su un branch nuovo, anteprima e prova sull'iPad PRIMA del merge.
- **Riscontro sul sito attuale (13 novembre 2026, ore 17:23, screenshot del committente).** `/chi-siamo` su `aletheiasrl.vercel.app` (solo variante B del meta, nessuno script di rotazione), iPad mini, Chrome in modalità desktop: dopo la rotazione **verticale → orizzontale** la pagina resta larga circa 744 px, con una **fascia grigia** a destra e il layout stretto (hamburger); nessuno scorrimento laterale. È il difetto "orizzontale rimasto stretto" descritto sopra; il file dello screenshot non è nel repository.
- **(ANNULLATO il 17 novembre 2026: rimedio «d» abbandonato, vedi «Stato finale» in cima)** **Primo punto da riprendere dopo il lancio:** il rimedio **d** (`width=<outerWidth>` solo se serve, `lib/rotazione-larghezza.js`), da portare in uno script del sito su un **branch nuovo con anteprima**, da provare sull'iPad (Chrome e Safari, entrambi i versi, almeno 10 rotazioni) prima di ogni merge. La prova nella diagnostica è pubblicata (`/diagnostica-b`, `ab8ed2e`) ma **l'esito non è ancora registrato qui**. Ricordare: il valore del meta deve passare dallo stato di React, perché `next/head` riscrive un `setAttribute` sul DOM al render successivo. Fino ad allora la fascia grigia in orizzontale resta come bug noto di Chrome su iPad (WebKit 170595).
- **CORREZIONE (13 novembre 2026, dopo la conferma del committente): la variante B NON risolve il difetto della rotazione.** Nelle note precedenti la B è presentata come soluzione del problema "grave" (scorrimento laterale in verticale). I dati dicono altro: nella copia di `/diagnostica-b` con "Nessun rimedio", dopo la rotazione in verticale `inner` era 744 ma `clientWidth`/`scrollWidth` 1133 e le media query ancora quelle dell'orizzontale; il committente conferma che in verticale **non compare l'hamburger** (layout desktop largo, con scorrimento laterale). Lo screenshot delle 17:23 mostra l'altro verso (orizzontale che resta a ~744 px con fascia grigia). Lettura che spiega tutto: **dopo una rotazione, in Chrome su iPad in modalità desktop, il layout resta quello dell'orientamento precedente, in entrambi i versi.** La B aiuta quando la pagina si apre già nell'orientamento giusto, non quando si ruota. Il difetto NON è solo estetico: in verticale c'è lo scorrimento laterale. Opzioni da valutare: rimedio d (`width=<outerWidth>`, esito della prova non ancora registrato) e, come ripiego, ricaricamento automatico della pagina quando dopo una rotazione `clientWidth` differisce da `outerWidth` di più di 20 px (solo touch, con `outerWidth` coincidente con `innerWidth`; non ricaricare se c'è un campo con testo digitato, per non perdere un modulo a metà).

## PRIMA DEL PASSAGGIO DEI DNS: e-learning, record da conservare, TTL e controlli (aggiornato il 16 dicembre 2026)

### 1. E-learning
- La piattaforma è su `https://corsi.aletheiasrl.it/elearning2/` (verificato il 16/12: pagina e login rispondono 200). L'indirizzo è in un solo punto, `ELEARNING_URL` in `data/site-options.js`; i vecchi `/elearning2/...` fanno 301 allo stesso percorso (`next.config.js`). Test: `elearning.spec.mjs`. Il ramo `elearning-sottodominio` è superato.
- Con `WP_URL` attivo il campo `header_elearning` di WordPress prevale sul valore locale.
- **Chiuso (21/12/2026):** `/elearning3/` (corso ICDL del vecchio sito) non esiste più e non ha un sostituto: risponde 410 Gone, in un solo passaggio e con qualunque sottopercorso o parametro (`proxy.ts`). Nessun redirect né alla home né a `/elearning2/`. Nessun link interno la usa. Test: `gone-410.spec.mjs`.

### 2. Record DNS attuali da conservare TUTTI nella nuova configurazione
Rilevati il 13/11 con una query al DNS pubblico (resolver 8.8.8.8). **Non è l'elenco completo:** da fuori non si vedono i nomi sconosciuti, i selettori DKIM non provati, i record di verifica (Google, Microsoft, ecc.) e le voci SRV. **L'elenco autoritativo è l'esportazione della zona dal pannello DNS** (name server `dns.technorail.com`, `dns2.technorail.com`, `dns3.arubadns.net`, `dns4.arubadns.cz`): chiederla al tecnico PRIMA di cambiare qualunque cosa e confrontarla con questa tabella.

| Nome | Tipo | Valore rilevato | Funzione |
|---|---|---|---|
| `aletheiasrl.it` | A | `89.46.108.59` | sito attuale (sarà sostituito dal nuovo) |
| `aletheiasrl.it` | AAAA | `2a00:6d40:4:1::c279:59` | **da togliere o sostituire con il cambio**: se resta, chi ha IPv6 continua ad andare al vecchio server |
| `www` | A | `89.46.108.59` (non è un CNAME) | sito attuale (sarà sostituito) |
| `aletheiasrl.it` | MX | `10 mx.aletheiasrl.it` | **posta in entrata** |
| `mx` | A | 7 indirizzi `62.149.128.x` (Aruba) | destinazione dell'MX |
| `aletheiasrl.it` | TXT | `v=spf1 include:spf.protection.outlook.com include:_spf.aruba.it ~all` | **SPF** (Microsoft + Aruba) |
| `_dmarc` | TXT | `v=DMARC1; p=none; adkim=r; aspf=r;` | **DMARC** |
| `resend._domainkey` | TXT | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCkNf46KTodifkDlxZ6sm7QfrIj5jpmf0xlFvS7c7goIEDrOKmD28vxeKhqUjBJigHqjtnhr5wp6ZNWuHDG1m5butxyq7ceesAnxPO4Ldpfi707H5ma0Qgu07iun229jU/2zt8kkEAAzdTRQ6KsjlV67ErfcKaHI6DZuI5p0CdabwIDAQAB` | **DKIM di Resend** (verifica Resend) |
| `send` | CNAME | `send.forge.rmta.net` (che a sua volta ha TXT SPF `v=spf1 ip4:52.3.252.119 ip4:44.222.39.36 ip4:199.249.231.0/24 ~all` e MX `10 feedback.forge.rmta.net`) | **sottodominio di invio di Resend** |
| `mail` | A | 7 indirizzi `62.149.128.x` | posta Aruba |
| `webmail` | A | `62.149.158.91`, `62.149.158.92` | webmail Aruba |
| `smtp` | A | `62.149.128.200`–`203` | posta in uscita Aruba |
| `pop3` | A | 8 indirizzi `62.149.128.x` | posta Aruba |
| `imap` | CNAME | `imaps.aruba.it` | posta Aruba |
| `autodiscover` | CNAME | `autodiscover.outlook.com` | configurazione automatica Microsoft 365 |
| `autoconfig` | CNAME | `autodiscover.aruba.it` | configurazione automatica Aruba |
| `ftp` | A | `89.46.104.211` | FTP del vecchio hosting |
| `corsi` | A | `31.11.36.26` | sottodominio già in uso |
| `corsi` | MX | `10 mx.corsi.aletheiasrl.it` | posta del sottodominio `corsi` |
| `corsi` | TXT | `v=spf1 include:_spf.aruba.it ~all` | SPF di `corsi` |
| `mx.corsi` | A | 8 indirizzi `62.149.128.x` | destinazione dell'MX di `corsi` |
| `aletheiasrl.it` | NS | `dns.technorail.com`, `dns2.technorail.com`, `dns3.arubadns.net`, `dns4.arubadns.cz` | **non cambiarli**: si modificano solo i record dentro la zona |

Regole per il cambio: si cambiano **solo** `aletheiasrl.it` (A e AAAA) e `www`; tutti gli altri record restano com'è, a partire da MX, SPF, DMARC, DKIM, `send`, `mail/smtp/imap/pop3/webmail/autodiscover/autoconfig` e `corsi`. Il record SPF resta **uno solo** (non aggiungerne un secondo). Il sito nuovo non usa `ftp`: finché il vecchio hosting è attivo, lasciarlo.

**Differenza con la checklist moduli (sopra):** quella descriveva per `send` un MX verso `amazonses.com` e un TXT SPF; il DNS reale ha invece un **CNAME** `send` → `send.forge.rmta.net`. I record di Resend risultano quindi già pubblicati: nella schermata di Resend (Domains) controllare che lo stato sia «Verified» e che i valori mostrati coincidano con la tabella.

### 3. TTL e controlli
- Il giorno prima del cambio portare a 300 s il TTL di `aletheiasrl.it` (A, AAAA) e `www`; riportarlo su a cambio verificato.
- Dopo il cambio: posta in entrata e in uscita (SPF, DKIM, DMARC «pass»), invio da un modulo, apex → `www` in 301, HTTPS, un vecchio indirizzo Joomla in 301, `/robots.txt` e `/sitemap.xml`, nessun `X-Robots-Tag: noindex` su `www`, login e-learning, `URL_BASE=https://www.aletheiasrl.it npx playwright test font.spec.mjs`.
- La tabella dei record è del 13/11: confrontarla con l'esportazione della zona prima di toccare il DNS.

**Verifica del 16 dicembre 2026:** suite completa 401 passati su 404; i 3 rossi (`scorrimento.spec.mjs:16`, 5 fotogrammi contro 4, sotto carico) rilanciati da soli con un worker: 15/15 (tre giri). Il test resta da rendere più robusto.

**iPad, chiuso il 16 dicembre 2026 (riscontro del committente):** il difetto di rotazione era di Chrome non aggiornato; dopo l'aggiornamento il sito funziona in orizzontale e in verticale. Superate le note precedenti sul difetto e sulla prova su iPad da fare.
