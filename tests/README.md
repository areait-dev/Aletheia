# Test di regressione

Suite Playwright in `tests/regressione/` (comandi in `CLAUDE.md`). Le build di prova si fanno sempre con `npm run build:test`.

## Dati di WordPress nei test: snapshot fisso

I test non leggono mai WordPress dal vivo. `build:test` e `playwright.config.mjs` avviano un WordPress **finto** (`scripts/wp-finto.mjs`, solo lettura, nessuna rete) che serve dati fissi. Così news, corsi, aiuti di Stato e pagine non cambiano a ogni modifica di WordPress, e i riferimenti restano validi.

| File | Che cos'è | Viene da WordPress? |
|---|---|---|
| `tests/riferimenti/wp-snapshot-reale.json` | 96 risposte pubbliche di WordPress registrate il 22 dicembre 2026 (news, corsi, schede, FAQ, sedi, aiuti di Stato, pagine, opzioni). Solo contenuti pubblicati, nessun segreto né dato personale (controllato prima del commit). | Sì, senza alcuna modifica |
| `tests/riferimenti/wp-correzioni-corsi.json` | I nuovi testi dei corsi (16 corsi, 31 campi `testo_*`, 1 titolo) del piano di pubblicazione. Il finto li sovrappone **solo in memoria** alle risposte dei corsi. | No: sono le correzioni da pubblicare (`docs/pubblicazione-testi-wordpress.md`) |

Quindi i riferimenti delle pagine **news** e dei corsi vengono da WordPress (snapshot reale), quelli dei testi dei corsi dallo snapshot più le correzioni. Il calendario resta locale (`CALENDARIO_FONTE=locale`).

- `WP_SNAPSHOT=0` disattiva il finto: la build usa i dati locali, senza WordPress.
- `PORTA_WP_FINTO` cambia la porta del finto (predefinita 4020).
- Con `URL_BASE=https://…` i test girano contro un sito online e il finto non parte.

### Aggiornare lo snapshot (solo con l'ok del committente)

1. Avviare il finto in registrazione, solo lettura, senza correzioni:
   `node scripts/wp-finto.mjs --porta 4021 --origine https://wp.aletheiasrl.it --registra tests/riferimenti/wp-snapshot-reale.json`
   (cancellare prima il file, altrimenti le risposte si aggiungono a quelle vecchie).
2. In un altro terminale: `WP_URL=http://127.0.0.1:4021 npm run build:test`, poi fermare il finto.
3. Controllare il file prima di committarlo: nessun segreto, e-mail o telefono che non siano quelli pubblici del sito, nessuna bozza (`"status":"publish"` ovunque).
4. Quando le correzioni dei corsi sono state pubblicate su WordPress, si rifà lo snapshot e si cancella `wp-correzioni-corsi.json` (e `--piano` in `tests/regressione/wp-snapshot.mjs`).
5. Se cambiano i riferimenti, si rigenerano con `AGGIORNA_RIFERIMENTI=1` solo dopo l'ok.

### Titoli doppi nello snapshot

`node scripts/verifica-sitemap.mjs --snapshot` cerca, senza rete, i titoli uguali tra i contenuti con pagina propria dello snapshot (archivio, corsi, news, pagine, offerte). Esce con codice 1 se ne trova. Non fa parte della suite: finché su WordPress i post 231 e 232 dell'archivio hanno lo stesso titolo lo snapshot lo segnala, ed è corretto. Dopo averlo sistemato su WordPress si rifà lo snapshot e il controllo torna pulito.
