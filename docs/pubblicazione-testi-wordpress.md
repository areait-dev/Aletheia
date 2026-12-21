# Pubblicazione dei testi dei corsi su WordPress e ritorno indietro

Riguarda il branch `seo-redirect-cwv`. In produzione i testi delle schede corso arrivano da WordPress (`WP_URL`), e un campo `testo_*` compilato **copre** quello di `data/content/`. Per questo le correzioni ai testi vanno portate anche su WordPress, con `scripts/aggiorna-testi-wp.mjs`.

WordPress è lo stesso per anteprima e produzione: **ogni scrittura è subito pubblica** (a ogni salvataggio il plugin chiama `/api/revalidate` di produzione).

## Cosa cambia su WordPress

- 16 corsi, 31 campi `testo_*` (descrizione, FAQ proprie, modalità, validità) e 1 titolo: «PES/PAV lavori elettrici sotto tensione» → «PES/PAV/PEI lavori elettrici sotto tensione» (lo slug non cambia).
- Non si scrive mai: slug, stato, altri campi, altri corsi.
- Le FAQ art. 36/37 **non** vanno in `testo_faq`: stanno nel codice (`lib/faq-comuni.ts`) e si aggiungono dopo l'unione con WordPress, senza duplicati.
- Il file con ogni campo «attuale → nuovo» è il piano (`piano.json`, vedi sotto), e `node scripts/aggiorna-testi-wp.mjs` lo mostra in anteprima.

## Prima di cominciare (una tantum)

1. In `.env.local` (mai in chat, mai in Git) devono esserci:
   - `WP_USER` e `WP_APP_PASSWORD`: utente WordPress con permesso di modificare i corsi (password applicazione). Già presenti, sono quelle usate da `wordpress/migrate-local-to-wp.mjs`.
   - `WP_SCRITTURA_URL=https://wp.aletheiasrl.it`: l'indirizzo di WordPress per lo script. Si chiama così apposta e non `WP_URL`: con `WP_URL` in `.env.local` anche `npm run dev` e i test leggerebbero WordPress.
   - (facoltativa) `WP_BACKUP_DIR`: cartella di backup e piano. Predefinita: `Documents/aletheia-wp-backup-2026-12-21` (fuori dal repository e dalla cartella temporanea).
2. Nella cartella di backup devono esserci `corsi-backup.json` (lettura di tutti i 91 corsi prima di qualsiasi scrittura), `corsi-backup.sha256` e `piano.json`.
   Il backup si rifà con una lettura pubblica di `/wp-json/wp/v2/corso?per_page=100&_fields=id,slug,title,acf,modified,status,link` e il piano con `node scripts/aggiorna-testi-wp.mjs --genera-piano`: **rifarli solo prima di pubblicare e solo se WordPress non è cambiato** (altrimenti il piano include i testi nuovi di chi ha lavorato).

## Pubblicazione, passo per passo

1. **Merge e deploy del codice** (con l'ok del committente). Il nuovo codice compila sia con il vecchio titolo WordPress del corso elettrico sia con quello nuovo (test `slug-fissi.spec.mjs`).
2. **Verifica della produzione col codice nuovo e WordPress ancora vecchio**: il sito si apre, la scheda lavoratori ha già le 4 FAQ art. 36/37, il corso elettrico ha ancora «PES/PAV» nell'H1 (atteso).
3. **Anteprima dello script**, senza scrivere:
   `node scripts/aggiorna-testi-wp.mjs` → 16 corsi, 31 campi, 1 titolo; controllare a occhio i valori «attuale → nuovo».
   Se lo script si ferma con `STOP`, qualcuno ha modificato WordPress dopo il backup: non si forza, si guarda cosa è cambiato.
4. **Scrittura**: `node scripts/aggiorna-testi-wp.mjs --applica`. Per ogni corso: rilettura, scrittura, rilettura e confronto; al primo scarto si ferma. È ripetibile: i corsi già aggiornati vengono saltati.
5. **Verifica**: attendere la rigenerazione (il plugin la chiede a ogni salvataggio; al più 1 ora per l'ISR) e lanciare
   `URL_BASE=https://www.aletheiasrl.it npx playwright test schede-contenuti-attesi` → 13 su 13 verdi.
   Poi `node scripts/verifica-sitemap.mjs https://www.aletheiasrl.it`.

## Ritorno indietro

Ordine obbligatorio, perché il codice nuovo accetta sia il vecchio sia il nuovo titolo del corso elettrico, ma **il codice vecchio (master precedente) accetta solo il vecchio titolo**: con il titolo nuovo la build fallisce («Nessuno slug fissato»).

- **Solo i testi sbagliati:** `node scripts/aggiorna-testi-wp.mjs --ripristina` (anteprima) e poi `--ripristina --applica`. Riporta i valori del backup, solo dove WordPress ha ancora i valori nuovi del piano; se un valore è stato cambiato da altri si ferma senza toccare nulla.
- **Tornare al vecchio codice dopo aver cambiato WordPress:**
  1. `--ripristina --applica` **prima** (riporta anche il titolo del corso elettrico);
  2. solo dopo, tornare al vecchio commit su Vercel (Promote del deploy precedente o revert del merge).
  Se si è già tornati al vecchio codice con il titolo nuovo e la build è rossa: `--ripristina --applica` e rilanciare il deploy.
- **Se lo script non è usabile:** ripubblicare a mano in WordPress i valori di `corsi-backup.json` (campi `acf.testo_*` e titolo dei corsi elencati nel piano).

## Prove fatte (senza toccare produzione né WordPress)

- Script provato su un WordPress finto (`scripts/wp-finto.mjs`, copia dei 91 corsi reali): anteprima, applica, ripetizione, deriva su un campo del piano, deriva su un campo fuori dal piano, `--ripristina` (copia identica al backup), `--ripristina` con valore cambiato da altri (si ferma), piano di un altro backup (si ferma).
- Prova generale: sito costruito con `WP_URL` verso il WordPress finto che legge il vero in sola lettura e sovrappone le correzioni (stato «nuovo») oppure no (stato «attuale»).
