CLAUDE.md
Questo file guida Claude Code (claude.ai/code) nel lavoro su questo repository. Tutto in italiano.

Panoramica del progetto
Sito ufficiale di Alètheia Srl (ente di formazione professionale e Agenzia per il Lavoro, sedi in Sicilia): corsi, calendario, aiuti di Stato, news, agenzia per il lavoro, moduli di contatto e iscrizione. È in produzione (Vercel, aletheiasrl.vercel.app; il dominio aletheiasrl.it passa ai DNS di Vercel seguendo la checklist in MIGRAZIONE.md). Il tema grafico nasce da iTeach, ma il sito non è più un mockup.
Next.js 16 con Pages Router, React 19, Tailwind CSS. La build di produzione usa webpack (`next build --webpack`).
Dati: WordPress headless opzionale tramite `WP_URL` (senza, il sito usa i dati locali). Moduli: invio email con Resend. Chatbot: risposte da FAQ locali con ripiego su Gemini (`pages/api/chatbot-ai.js`). Redirect 301 dal vecchio sito Joomla (`docs/mappa-redirect-301.md` → `lib/redirect-vecchio-sito.js` → `next.config.js`).
Per lo stato del lancio, le decisioni passate e le cose da fare al passaggio dei DNS: `MIGRAZIONE.md` (sezione «Stato finale» in cima).

Comandi
```bash
npm run dev               # server di sviluppo (localhost:3000, in ascolto su tutta la rete locale)
npm run build             # build di produzione (webpack)
npm start                 # avvia la build di produzione in locale
npm run build:test        # build di prova in .next-test (data congelata, dati locali): serve ai test, sempre questa e mai npm run build
npm run test:regressione  # suite Playwright completa (circa 18 minuti, 1 worker)
npm run test:rapido       # build:test + solo i test marcati @rapido
```

Struttura del progetto
```
pages/        Pagine e rotte (Pages Router); pages/api/ = moduli, chatbot, anteprima/revalidate di WordPress; _app.js, _document.js
components/   Componenti React condivisi (Header, Footer, Chatbot, moduli, SeoCentrale, CtaFinale, ...)
lib/          Logica condivisa: dati da WordPress (wp*.ts), SEO, moduli, calendario, redirect, font
data/         Dati locali del sito (corsi, schede, sedi, FAQ, SEO per pagina, contenuti dei corsi in data/content/)
context/      Contesti React (tema chiaro/scuro, opzioni del sito)
styles/       globals.css: variabili CSS, classi condivise (.btn, .page-hero, .badge-*, ...)
wordpress/    Plugin e campi ACF per il WordPress headless, script di migrazione, README di collegamento
tests/        Suite Playwright (regressione/), riferimenti (JSON, rete, Lighthouse; le immagini di riferimento NON sono in Git)
docs/         Documenti di progetto: mappa dei redirect, meta description, rapporto licenze immagini, riepiloghi di sessione
scripts/      Script di utilità (archivio, immagine OG, ...); i temporanei vanno in scripts/tmp/ (ignorata da Git)
public/       Immagini, logo (/public/logo.png), file statici
```
File di configurazione nella radice: `next.config.js` (redirect, header, NEXT_DIST_DIR), `proxy.ts` (redirect /corsi?categoria=), `tailwind.config.js`, `playwright.config.mjs`, `tsconfig.json`, `.env.example`.

Schemi architetturali principali
Stili e CSS
Variabili CSS (`--primary`, `--text-dark`, `--shadow-md`, ...) in `globals.css`; Tailwind via direttive `@tailwind`.
Stile statico: sempre con classi (Tailwind o classi condivise di `globals.css`). `style={{}}` solo per valori calcolati a runtime (percentuali, posizioni, colori che arrivano dai dati). Hover e focus solo in CSS, mai con `onMouseEnter`/`onMouseLeave` che cambiano lo stile. Nessun `<style jsx>` nei componenti nuovi. Nessun colore esadecimale nei componenti nuovi: si usano i token (classi Tailwind del DS o variabili CSS). Il codice esistente si converte solo quando lo si tocca per altro motivo, non in blocco.
Font: Nunito (testo) e Viga (titoli) con `next/font/google` (`lib/fonts.js`, self-hosted), mai un `font-family` per nome: si usa sempre `var(--font-nunito)` / `var(--font-viga)`. Le variabili sono definite anche sul `:root` in `globals.css` (`:where(:root)`, rete di sicurezza): in produzione (Vercel) le classi `.variable` di next/font su `<html>` possono non coincidere con quelle del CSS e senza quella riga il testo ricade nel font predefinito del browser. `tests/regressione/font.spec.mjs` controlla il font realmente usato; con `URL_BASE=https://…` si esegue contro l'anteprima o la produzione
Icone: Font Awesome 6.4.0 da CDN, caricato in `pages/_document.js`

Architettura dei componenti
Componenti per lo più senza stato o con stato minimo di interfaccia (hover, menu aperto/chiuso).
`Header` gestisce lo stato di navigazione (`menuOpen`, `formazioneOpen`, `dropdownOpen`) e il rilevamento dello scroll; le voci di menu sono negli array di link di `Header.js`.
Nessuna libreria di componenti (Shadcn, MUI, ...): design personalizzato con CSS e Tailwind.

Struttura delle pagine
Le pagine importano `Header`/`Footer` e usano `getStaticProps`; le rotte dinamiche usano `[slug].js` (`corsi/[slug].js`, `news/[slug].js`, ...) con `getStaticPaths`.
Dati: WordPress headless predisposto ma opzionale. Senza `WP_URL` le pagine usano i dati locali (`data/*`, `lib/newsData.js`); con `WP_URL` leggono da WordPress con ripiego locale (`lib/wp.ts`, `lib/wp-auth.ts`, `lib/wp-news.ts`, API `pages/api/preview|exit-preview|revalidate`). Per collegare un nuovo tipo di contenuto seguire lo schema in `wordpress/README.md` §7 (già collegati: news, calendario, catalogo corsi, aiuti di Stato; migrazione con `wordpress/migrate-local-to-wp.mjs`; anteprima live in `lib/live-preview.ts`). Le props di `getStaticProps` non devono contenere `undefined`. Variabili in `.env.example`
Linguaggio grafico
Tema ispirato a iTeach: ombre morbide, angoli arrotondati, colore primario turchese/verde (`#008C95`)
Palette: colori secondari per categorie e badge `#F59E0B` e `#6366F1`; per i verdi vale la regola «Verdi» più sotto (`#10B981`/`#6EE7B7` solo dove già presenti su foto e sezioni scure).
Layout responsive con media query CSS e flexbox/grid
Stati hover e transizioni per l'interattività

Note importanti
Il logo sta in `/public/logo.png`
Variabili d'ambiente: vedi `.env.example` (GEMINI, WordPress, e per i moduli `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_TO`; mai segreti nel codice)
Moduli: i sette moduli del sito (preventivo, contatti, candidatura, azienda, formazione obbligatoria, corsi PA, reclami) inviano via Resend da `pages/api/moduli/<tipo>.ts`. Regole, campi e oggetti sono in `lib/moduli.ts` (usato anche dal browser): un nuovo campo si aggiunge lì e basta. Un modulo mostra "inviato" SOLO se il server risponde `ok` (Resend ha accettato l'email); senza `RESEND_API_KEY` mostra `components/EsitoModulo.tsx` (mailto già compilato + telefono), mai un invio simulato. Ogni modulo ha `components/CampoTrappola.tsx` (honeypot) dentro il `<form>`. Test: `moduli-server.spec.mjs`, `moduli-ui.spec.mjs` (nessuna email vera). Checklist di lancio in `MIGRAZIONE.md`
Cookie: il consenso è per categoria (statistici = Google Analytics, contenuti incorporati = Google Maps; nessun marketing) e sta in `lib/cookie-consenso.ts` (localStorage `cookie-consent`, JSON, scade dopo 6 mesi o se si aumenta `VERSIONE_POLICY`). La finestra è `components/CookieConsent.tsx` (modale, `#__next` inerte; su `/privacy-cookie` il primo avviso non è modale); «Rifiuta», X ed Esc = rifiutare e il sito resta intero. Un nuovo strumento di terze parti si carica solo leggendo `useConsenso()` e va aggiunto a `components/CookiePreferenze.tsx` e alla tabella di `data/privacy.js`. Il pulsante «Gestisci preferenze cookie» è in footer e in `/privacy-cookie`. Test: `cookie-finestra.spec.mjs`, `preferenze-cookie.spec.mjs`, `analytics.spec.mjs`
Accessibilità (WCAG 2.1 AA): ogni pagina ha `<main id="contenuto">` (il link «Salta al contenuto» è in `_app.js`); i campi dei moduli passano da `lib/campo-accessibile.tsx` (etichetta, `required`, `aria-invalid`, `aria-describedby`, focus sul primo errore). La dichiarazione è in `pages/accessibilita.js` con i testi in `data/accessibilita.js`: si aggiorna dopo ogni verifica. Testo su chiaro: `text-primary-text`, mai `#008C95`/`#018891` sotto i 18,66px; pulsanti pieni con testo bianco: `var(--primary-text-on-light)`. Test: `accessibilita.spec.mjs`
Test: suite Playwright in `tests/regressione/` (comandi sopra; build di prova sempre `npm run build:test`). I dati di WordPress nei test vengono da uno snapshot fisso servito da un WordPress finto (`tests/README.md`). Le immagini di riferimento in `tests/riferimenti/immagini/` NON sono in Git e servono ai test: tenerne una copia di sicurezza fuori dal repository

Quando si aggiungono pagine o funzioni
Pagine nuove: in `pages/` seguendo le convenzioni di Next (sottocartelle per raggruppare). Ogni pagina nuova va anche in `data/seo-pagine.js` e nei test di `tests/regressione/` (elenco URL in `urls.json`, generato da `genera-urls.mjs`).
Componenti nuovi: in `components/` se riusabili; altrimenti stile e markup restano nella pagina.
Colori e stili nuovi: variabili CSS in `globals.css` o token in `tailwind.config.js`, non esadecimali nel componente.
Navigazione: si modificano gli array di link in `Header.js`.
Dimensione dei file: per i file nuovi la soglia è di circa 300 righe; oltre, si divide in componenti o moduli.
File temporanei (script di prova, schermate, log): in `scripts/tmp/` (ignorata da Git), mai nella radice del progetto.
Chi cambia qualcosa di visibile (testi, layout, colori, URL, dati dei corsi) aggiorna nello stesso branch i riferimenti dei test (screenshot, JSON, elenchi di URL), con l'ok del committente prima di rigenerarli.
Niente merge su `master` con test rossi: prima `npm run build:test` e la suite completa verdi. Il merge e il push su `master` si fanno solo con l'ok esplicito del committente.
Stile di Lavoro
Prima di modificare qualsiasi file, leggi l'intero file per capire il pattern esistente
Quando un problema esiste su più file, risolvi la causa radice — non correggere file per file
Se la homepage funziona correttamente, usala come riferimento esatto e replica il pattern sugli altri file
Prima di scrivere codice, spiega brevemente l'approccio che intendi seguire e perché
Se noti ambiguità o più modi per risolvere un problema, elenca le opzioni e chiedi conferma prima di procedere
Dopo ogni modifica significativa, verifica che non abbia introdotto regressioni in altri componenti
Documenta ogni colore o token aggiunto con un commento che ne spiega il contesto (es. `// WCAG AA 4.5:1`)
Dark Mode — Regole Obbligatorie
Il sito usa Tailwind CSS con la strategia `class` per la dark mode (classe `dark` sul tag `html`).
Token colore standard da usare su tutto il sito:
Ruolo	Light	Dark
Sfondo pagina	`bg-white`	`dark:bg-gray-900` (`#111827`)
Sfondo sezioni alternate	`bg-gray-50`	`dark:bg-gray-950` (`#030712`) — distinto da "Sfondo pagina"; card `gray-800` restano leggibili sopra
Sfondo card / pannelli	`bg-white`	`dark:bg-gray-800` (`#1f2937`)
Sfondo input	`bg-white`	`dark:bg-gray-700` (`#374151`)
Testo primario	`text-gray-900`	`dark:text-gray-50` (`#F8FAFC`)
Testo secondario	`text-gray-600`	`dark:text-gray-300` (`#CBD5E1`)
Testo muted	`text-gray-500` (`#6B7280`, 4,83:1 su bianco)	`dark:text-gray-400` (`#9CA3AF`, 6,99:1 su gray-900)
Bordi e separatori	`border-gray-200`	`dark:border-gray-700` (`#374151`)
Bordo input	`border-gray-300`	`dark:border-gray-500` (`#6B7280`, 3,04:1 su card gray-800 / 3,67:1 su gray-900) — NON gray-700: coincide con lo sfondo input e il contorno sparisce
Placeholder input	`placeholder-gray-400`	`dark:placeholder-gray-500`
Regole:
Mai colori hardcodati inline senza la corrispettiva variante dark
Mai `bg-white` senza `dark:bg-gray-800` (o equivalente)
Mai `text-gray-900` senza `dark:text-gray-50` (o equivalente)
Il colore brand turchese `#008C95` rimane invariato in entrambi i temi
Contrasto minimo WCAG AA: 4.5:1 per testo normale, 3:1 per testo grande (≥18,66px bold o ≥24px regular) e per i bordi dei controlli (input)
Verificare sempre il rapporto con un calcolatore (o misurandolo nel browser), mai a occhio
La homepage (`index.js`) è il riferimento corretto — se un componente non sa come implementare la dark mode, guarda lì
Note sui token (valori reali del sito)
Nel codice le pagine usano i token del Design System in `tailwind.config.js`, non i `gray-*` della tabella: sezioni `bg-white dark:bg-dark-card` (`#004d52`, card/pannelli) alternate a `bg-light dark:bg-dark-bg` (`#F2F2F2` / `#161C1A`); queste due alternano già visivamente. La tabella vale per nuovo codice Tailwind "puro"; per coerenza con la homepage preferire i token DS.
Su FOTO e relative maschere (overlay) non usare mai testo `#04767D` (illeggibile): lì testo bianco o accento originale `#10B981`/`#6EE7B7`, e niente maschere in `#04767D`. Sezioni sempre scure (hero, numeri, CTA, card su foto) e gradienti restano con i verdi originali (`#10B981`, `#6EE7B7`): il testo su superfici chiare usa `#04767D`. `text-gray-500` (#6B7280) su `bg-light` (#F2F2F2) fa solo 4,32:1: su quello sfondo usare `text-gray-600` (6,75:1).
Placeholder: `placeholder-gray-400` fa 2,54:1 su bianco e `dark:placeholder-gray-500` 2,13:1 su input `gray-700`: sotto soglia, da rivedere (aperto).
Token derivati per il contrasto (`styles/globals.css`)
Aggiornamento del 28 dicembre 2026 (prevale sulle note qui sotto su `#008C95`): `--primary` è `#007780` nel tema chiaro (5,32:1 con il bianco) e `#008C95` nello scuro; `--primary-fill` (`#007780` in entrambi i temi) per gli sfondi con testo bianco; `--primary-on-tint` per il testo verde su tinte verdi. Per il TESTO verde usare `var(--primary-text)`, mai `#008C95`/`#018891` scritti a mano.
`#008C95` resta fisso (bottoni pieni, icone, bordi, focus) ma come TESTO su chiaro fa 4,05:1 su bianco e 3,62:1 su `#F2F2F2`. Per testo piccolo su sfondo chiaro usare:
`text-primary-text` (= `var(--primary-text-on-light)`, `#04767D`: 5,38:1 su bianco, 4,81:1 su #F2F2F2), sempre in coppia con `dark:text-primary-on-dark`
`var(--primary-text)` negli stili inline/CSS: `#04767D` in light, `#5FC2C8` in dark (nessuna variante dark da scrivere a mano)
`var(--muted-text)` per testo muted inline/CSS: `#6B7280` in light, `#9CA3AF` in dark
Verdi (decisione del 17 novembre 2026): `#10B981` e `#6EE7B7` restano SOLO dove già esistono su foto e relative maschere, sezioni sempre scure (hero, numeri, CTA, card su foto) e gradienti già presenti; non si estendono ad altri punti. Il testo su sfondo chiaro usa `#04767D`. Nel codice nuovo il verde è `#018891` (fill, bordi, icone, hover, gradienti). Testo su fondo scuro `#5FC2C8` (token `--primary-on-dark` / `text-primary-on-dark`, 4,6:1 su `#004d52`, 8,2:1 su `#161C1A`). Bianco su `#008C95`/`#018891` fa 4,05–4,26:1: accettabile solo per testo grande/bold ≥18,66px
Non usare `#94A3B8` / `text-*-400` come testo su sfondo chiaro (2,4-2,5:1)
Componenti condivisi di layout (`styles/globals.css`) — non ridefinirli nelle pagine
Hero pagine interne: `.page-hero` (+ `--dark` gradiente scuro, `--left` testo a sinistra, `.page-hero-actions` per i bottoni). La hero espansa (`.hero`) è solo in `index.js`
Switch (selettori a pulsanti delle schede corso: Corso base/Aggiornamento, livello, variante): `.switch-group` + `.switch-opt` (+ `aria-selected="true"` per l'opzione attiva), mai stili inline: altezza 44 px per tutte, testo su una riga (con `title` per il testo intero), il gruppo va a capo in righe ordinate, raggio concentrico 22+4 px, attivo #04767D con testo bianco (5,38:1). Le classi Tailwind del JSX danno solo i colori del contenitore e delle opzioni non attive (con la variante dark)
Badge, uno stile per ruolo: `.page-hero-badge` (eyebrow sopra l'H1), `.section-badge` (eyebrow sopra gli H2), `.badge-overlay` (etichette sopra le foto, con `.badge-overlay-dot`), `.badge-solid` (stato/tipologia a tinta piena, colori via `--badge-bg`/`--badge-fg`), `.badge-chip` (micro-tag di livello)
Bottoni, un solo sistema `.btn` (+ `.btn-sm|md|lg`): su sfondo CHIARO `.btn-primary` (pieno teal) e `.btn-outline`; su sfondo SCURO (hero, banner CTA, card su foto) `.btn-light` (primario bianco con testo `#0F172A`, ~17:1; hover verde Alètheia `#018891` con testo bianco, 4,26:1: ok solo per testo bold grande, per AA pieno usare `#04767D`) e `.btn-ghost-light` (secondario con contorno bianco). Freccia animata opzionale: `<i className="fas fa-arrow-right btn-arrow" />`. Un solo primario per sezione. Non ridefinire `.cta-btn-*` nelle pagine (le vecchie copie locali sono state rimosse); `.hero-btn-*`, `.course-btn`, `.cta-btn`, `.premium-card-btn` sono CSS legacy non più usato
CTA di chiusura pagina: componente `components/CtaFinale.tsx` (stili `.cta-final*`), props `eyebrow`, `title`, `text`, `primary`, `secondary` (`{ label, href, icon?, external? }`). Il copy resta sempre quello della pagina: il componente non contiene testi. Usarlo solo per banner a tutta larghezza; le pagine che chiudono con un form (`FormAzienda`, `FormCandidato`, ecc.) o una scheda contatti restano così
Ogni pagina deve avere un solo H1 presente nell'HTML pre-renderizzato (le pagine dinamiche usano getStaticPaths/getStaticProps)
Slug dei corsi: lo slug di una scheda (`/corsi/<slug>`) vive in `SLUG_FAMIGLIE` (`data/courseFamilies.js`) e non si ricava dal titolo. Non cambia mai: se deve cambiare servono un redirect 301 dal vecchio indirizzo e l'ok del committente. Un titolo ritoccato fa fallire la build: si sposta la chiave tenendo lo stesso valore. Una famiglia nuova richiede una riga nuova. Test: `slug-fissi.spec.mjs`, `slug-asacom.spec.mjs`
