# News: testi da sistemare su WordPress dopo la pubblicazione

Controllo del 22 dicembre 2026, in sola lettura, delle 17 news su WordPress contro i dati locali (`lib/newsData.js`). Non è stato modificato nulla su WordPress e **nessuno di questi punti blocca la pubblicazione dei testi dei corsi**. Sulle altre 13 news non ci sono perdite di testo, link rotti o immagini mancanti (il PDF della news sull'AI esiste in `public/pdf/news`).

Differenze accettabili, non segnalate: titoli in `<h2>` al posto del grassetto, apostrofi e trattini tipografici. Il sito usa i dati locali come ripiego per titolo SEO, scadenza, fonti, corsi collegati e tag, quindi i campi `seo_titolo`, `scadenza`, `fonti`, `corsi_collegati` vuoti su WordPress non cambiano ciò che si vede.

Su WordPress la news ha un titolo `<h2>` seguito subito dalla lista. In tre news la frase che introduce la lista è sparita; nella quarta è finita dentro la lista.

## 1. `lavoratori-stranieri-alloggi-ddl-semplificazioni` (post 244)
Frase mancante: **La disposizione definisce standard minimi di abitabilità su tre dimensioni:**
Dove: subito sotto il titolo «I nuovi criteri», come paragrafo, prima della lista che inizia con «Salubrità ambientale: presenza di impianti di riscaldamento…».

## 2. `intelligenza-artificiale-obbligo-formazione-2025` (post 247)
Frase mancante: **La norma non fissa un numero minimo di ore né un programma standardizzato, ma richiede che i lavoratori comprendano:**
Dove: subito sotto il titolo «Cosa prevede l'obbligo di formazione», come paragrafo, prima della lista che inizia con «I principi di funzionamento dei sistemi di IA utilizzati in azienda».

## 3. `corsi-gratuiti-progetto-gol-sicilia` (post 253)
Frase mancante: **Possono beneficiare dei percorsi formativi gratuiti GOL i lavoratori che:**
Dove: subito sotto il titolo «Chi può iscriversi», come paragrafo, prima della lista che inizia con «Sono stati presi in carico da un Centro per l'Impiego (CPI)…».

## 4. `accordo-stato-regioni-formazione-sicurezza-2025` (post 246)
Frase finita nella lista: **Il nuovo accordo ridisegna l'architettura della formazione obbligatoria su tre livelli:**
Dove: è oggi il primo punto (`<li>`) della lista numerata sotto «Le principali novità». Va tolta dalla lista e messa come paragrafo sopra la lista, che deve iniziare con «Formazione generale: obbligatoria per tutti i lavoratori (min. 4 ore)…» (3 punti numerati, non 4).
