// Title e description scritti a mano per le schede corso con più ricerche (Search Console, 21/12/2026). Hanno la precedenza sui testi
// generati da lib/seo-schede.ts (titoloScheda/descrizioneScheda): la chiave è lo slug della scheda (SLUG_FAMIGLIE), che non cambia mai.
// Regole: title sotto i 60 caratteri, description tra 140 e 160 (le controlla tests/regressione/seo.spec.mjs).
// Ore, aggiornamenti e riferimenti normativi sono quelli già presenti nelle schede e verificati sull'Accordo Stato-Regioni del 17 aprile 2025
// (Rep. atti n. 59/CSR), sul D.Lgs. 81/2008 (Normattiva) e sul D.M. 388/2003. Il primo soccorso non indica le ore dell'aggiornamento:
// il D.M. 388/2003 (art. 3, c. 5) dice solo «cadenza triennale almeno per la capacità di intervento pratico».
const SEO_SCHEDE_MANUALI = {
  'formazione-dei-lavoratori': {
    title: 'Formazione lavoratori art. 37 D.Lgs. 81/08 | Alètheia',
    description: 'Corso formazione lavoratori art. 37 D.Lgs. 81/08: 4 ore generali più 4, 8 o 12 specifiche in base al rischio. Attestato valido in Italia. Richiedi quota e date.',
  },
  'formazione-del-preposto': {
    title: 'Corso preposto 12 ore art. 19 D.Lgs. 81/08 | Alètheia',
    description: 'Corso di formazione per preposti a Vittoria (RG): 12 ore, aggiornamento biennale di 6 ore (Accordo Stato-Regioni del 17 aprile 2025). Richiedi quota e date.',
  },
  'coordinatori-cantieri-cse-csp': {
    title: 'Corso coordinatori sicurezza cantieri CSE CSP | Alètheia',
    description: 'Corso per coordinatori della sicurezza in progettazione ed esecuzione (CSP/CSE): 120 ore in aula virtuale, aggiornamento da 40 ore. Richiedi quota e date.',
  },
  'primo-soccorso-aziendale': {
    title: 'Corso primo soccorso aziendale a Vittoria (RG) | Alètheia',
    description: 'Corso di primo soccorso aziendale a Vittoria (RG), D.M. 388/2003: 16 ore gruppo A, 12 ore gruppi B e C. Aggiornamento triennale. Richiedi quota e date.',
  },
  'pes-pav-lavori-elettrici': {
    title: 'Corso PES PAV PEI a Vittoria (RG) | Alètheia',
    description: 'Corso PES, PAV, PEI per lavori elettrici (CEI 11-27) a Vittoria (RG): 16 ore, 4 di teoria e 12 di pratica, in aula. Richiedi quota e date senza impegno.',
  },
  'ple-piattaforme-di-lavoro-mobili-elevabili': {
    title: 'Corso PLE piattaforme aeree a Vittoria (RG) | Alètheia',
    description: 'Corso PLE piattaforme di lavoro mobili elevabili a Vittoria (RG): da 8 a 10 ore in aula, con o senza stabilizzatori. Aggiornamento ogni 5 anni. Richiedi quota.',
  },
  'lavori-in-quota': {
    title: 'Corso lavori in quota a Vittoria (RG) | Alètheia',
    description: 'Corso lavori in quota e DPI anticaduta di III categoria a Vittoria (RG): 8 ore in aula, aggiornamento da 4 ore. Richiedi quota e date senza impegno.',
  },
  'dpi-3-categoria': {
    title: 'Corso DPI 3ª categoria a Vittoria (RG) | Alètheia',
    description: 'Corso DPI di III categoria a Vittoria (RG): 8 ore in aula con addestramento obbligatorio (art. 77 D.Lgs. 81/08), aggiornamento da 4 ore. Richiedi quota.',
  },
  'spazi-confinati': {
    title: 'Corso spazi confinati a Vittoria (RG) | Alètheia',
    description: 'Corso per lavoratori in ambienti sospetti di inquinamento o confinati (D.P.R. 177/2011): 12 ore in aula, aggiornamento da 4 ore ogni 5 anni. Richiedi quota.',
  },
};

module.exports = { SEO_SCHEDE_MANUALI };
