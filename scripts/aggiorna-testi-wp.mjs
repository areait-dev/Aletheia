#!/usr/bin/env node
// Aggiorna su WordPress SOLO i campi testo_* elencati nel piano (e il titolo del corso elettrico), con backup, controlli prima e dopo e ritorno indietro.
//
//   node scripts/aggiorna-testi-wp.mjs --genera-piano          crea piano.json confrontando il backup con data/content/ (non scrive su WordPress)
//   node scripts/aggiorna-testi-wp.mjs                         ANTEPRIMA: mostra cosa cambierebbe (valore attuale → nuovo). Non scrive, non serve la password
//   node scripts/aggiorna-testi-wp.mjs --applica               scrive (serve la password), solo dopo i controlli
//   node scripts/aggiorna-testi-wp.mjs --ripristina            ANTEPRIMA del ritorno indietro;  con --applica scrive i valori del backup
//
// Regole:
//  - scrive soltanto i campi del piano e, per il solo corso elettrico, il titolo; mai slug, stato, categorie, immagini o altri campi (lo verifica dopo);
//  - PRIMA di scrivere rilegge TUTTI i corsi del piano: se un valore è diverso dal backup si ferma senza scrivere niente;
//  - prima di ogni singola scrittura rilegge il corso, dopo la scrittura lo rilegge e confronta: al primo scarto si ferma;
//  - --ripristina riporta i valori del backup, ma solo dove WordPress ha ancora i valori nuovi del piano (altrimenti si ferma: qualcuno ha modificato).
// Opzioni: --piano <file>  --backup <file>  --url <https://…>  --pausa <secondi> (attesa tra una scrittura e la successiva, predefinita 8; vedi sotto). Il backup sta FUORI dal repository e dalla cartella temporanea.
// Credenziali: SOLO in .env.local → WP_SCRITTURA_URL (indirizzo di WordPress), WP_USER, WP_APP_PASSWORD. Non vengono mai stampate.
// Nota: la variabile si chiama WP_SCRITTURA_URL e non WP_URL apposta: con WP_URL in .env.local anche `npm run dev` e i test leggerebbero WordPress.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = process.argv.slice(2);
const ha = (f) => ARGS.includes(f);
const valore = (f) => (ARGS.includes(f) ? ARGS[ARGS.indexOf(f) + 1] : undefined);

// ── .env.local (solo le quattro chiavi che servono; mai stampate) ──
const ENV = { ...process.env };
try {
  for (const riga of fs.readFileSync(path.join(RADICE, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*(WP_SCRITTURA_URL|WP_USER|WP_APP_PASSWORD|WP_BACKUP_DIR)\s*=\s*(.*?)\s*$/.exec(riga);
    if (m && ENV[m[1]] === undefined) ENV[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* nessun .env.local */ }

const URL_WP = (valore('--url') || ENV.WP_SCRITTURA_URL || '').replace(/\/+$/, '');
const CARTELLA = ENV.WP_BACKUP_DIR || path.join(process.env.USERPROFILE || process.env.HOME || '.', 'Documents', 'aletheia-wp-backup-2026-12-21');
const FILE_BACKUP = valore('--backup') || path.join(CARTELLA, 'corsi-backup.json');
const FILE_PIANO = valore('--piano') || path.join(CARTELLA, 'piano.json');
const APPLICA = ha('--applica');
const RIPRISTINA = ha('--ripristina');
/** Attesa tra una scrittura e la successiva. Ogni salvataggio fa rigenerare al sito le pagine del corso e gli elenchi che lo mostrano, leggendo WordPress
 *  (con una copia in memoria di 5 secondi): scrivere i corsi a raffica sovrappone le rigenerazioni e può lasciare una scheda con i dati vecchi (22 dic 2026). */
const PAUSA_MS = Math.max(0, Number(valore('--pausa') ?? 8)) * 1000;

/** Unico titolo da cambiare (slug del corso su WordPress → titolo nuovo). Lo slug del post non si tocca. */
const TITOLI = { 'pes-pav-lavori-elettrici-sotto-tensione': 'PES/PAV/PEI lavori elettrici sotto tensione' };
const CAMPI = ['testo_descrizione', 'testo_destinatari', 'testo_impari', 'testo_faq', 'testo_moduli', 'testo_durata_ore', 'testo_modalita', 'testo_validita', 'testo_attestato', 'testo_partecipanti'];

const n = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
const decodifica = (s) => n(s).replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#8217;|&rsquo;/g, "'");

class Stop extends Error {}
const stop = (msg) => { throw new Stop(msg); };

// ── lettura/scrittura su WordPress ──
async function leggi(slug) {
  const r = await fetch(`${URL_WP}/wp-json/wp/v2/corso?slug=${encodeURIComponent(slug)}&per_page=1&_fields=id,slug,status,title,acf&x=${Date.now()}`, { headers: { Accept: 'application/json', Connection: 'close' } });
  if (!r.ok) stop(`lettura di ${slug}: HTTP ${r.status}`);
  const p = (await r.json())[0];
  if (!p) stop(`${slug}: il corso non esiste su WordPress`);
  return p;
}
async function scrivi(id, corpo) {
  if (!ENV.WP_USER || !ENV.WP_APP_PASSWORD) stop('mancano WP_USER e WP_APP_PASSWORD in .env.local');
  const auth = `Basic ${Buffer.from(`${ENV.WP_USER}:${ENV.WP_APP_PASSWORD}`).toString('base64')}`;
  const r = await fetch(`${URL_WP}/wp-json/wp/v2/corso/${id}`, { method: 'POST', headers: { Authorization: auth, 'X-Aletheia-Authorization': auth, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) stop(`scrittura del corso ${id}: HTTP ${r.status}`);
}

// ── piano dai file del codice (stessa logica di wordpress/migrate-local-to-wp.mjs) ──
async function caricaTesti() {
  const ts = (await import('typescript')).default; // solo per --genera-piano: caricato qui per non appesantire gli altri usi
  const loadModule = (rel) => {
    const file = path.join(RADICE, rel);
    const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true } });
    const mod = { exports: {} };
    vm.runInNewContext(outputText, { module: mod, exports: mod.exports, require: createRequire(file), console }, { filename: file });
    return mod.exports;
  };
  const { coursesData } = loadModule('data/coursesRaw.js');
  const { acfDaContenuto } = loadModule('lib/testi-scheda.ts');
  const { buildCourseFamilies } = loadModule('data/courseFamilies.js');
  const pagina = fs.readFileSync(path.join(RADICE, 'pages/corsi/[slug].js'), 'utf8').replace(/\r\n/g, '\n');
  const moduli = [...pagina.matchAll(/^import (\w+) from '\.\.\/\.\.\/(data\/content\/[\w/-]+)';$/gm)].map(([, nome, file]) => { const m = loadModule(`${file}.js`); return [nome, m.default ?? m]; });
  const testi = vm.runInNewContext(`(${pagina.match(/^const EDITORIAL_CONTENT = (\{\n[\s\S]*?\n\});$/m)[1]})`, Object.fromEntries(moduli));
  const out = {};
  for (const [id, t] of Object.entries(testi)) {
    const fam = buildCourseFamilies(coursesData, {}, { quiet: true }).find((f) => f.id === id);
    if (!fam) continue;
    const livelli = [...new Set(fam.varianti.map((v) => v.livelloKey))];
    for (const v of fam.varianti) { const c = t[v.tipo]?.[`livello-${livelli.indexOf(v.livelloKey) + 1}`]; if (c) out[v.slug] = acfDaContenuto(c); }
  }
  return out;
}

async function generaPiano() {
  const buf = fs.readFileSync(FILE_BACKUP);
  const backup = JSON.parse(buf.toString('utf8'));
  const codice = await caricaTesti();
  const voci = [];
  for (const p of backup) {
    const acf = Array.isArray(p.acf) ? {} : p.acf || {};
    const campi = {};
    for (const k of CAMPI) if (codice[p.slug] && n(codice[p.slug][k]) !== n(acf[k])) campi[k] = { attuale: acf[k] ?? '', nuovo: codice[p.slug][k] };
    const titolo = TITOLI[p.slug] && decodifica(p.title.rendered) !== TITOLI[p.slug] ? { attuale: p.title.rendered, nuovo: TITOLI[p.slug] } : undefined;
    if (Object.keys(campi).length || titolo) voci.push({ slug: p.slug, id: p.id, campi, ...(titolo ? { titolo } : {}) });
  }
  const piano = { creato: new Date().toISOString(), backupSha256: crypto.createHash('sha256').update(buf).digest('hex'), voci };
  fs.writeFileSync(FILE_PIANO, JSON.stringify(piano, null, 1));
  console.log(`Piano scritto in ${FILE_PIANO}: ${voci.length} corsi, ${voci.reduce((t, v) => t + Object.keys(v.campi).length, 0)} campi, ${voci.filter((v) => v.titolo).length} titolo.`);
}

// ── controlli ──
const campo = (p, k) => (Array.isArray(p.acf) ? '' : p.acf?.[k] ?? '');
function valoriAttesi(voce, verso) { // verso: 'attuale' | 'nuovo'
  return { campi: Object.fromEntries(Object.entries(voce.campi).map(([k, c]) => [k, c[verso]])), titolo: voce.titolo?.[verso] };
}
function differenze(p, voce, verso) {
  const atteso = valoriAttesi(voce, verso);
  const d = [];
  for (const [k, v] of Object.entries(atteso.campi)) if (n(campo(p, k)) !== n(v)) d.push(k);
  if (atteso.titolo !== undefined && decodifica(p.title.rendered) !== decodifica(atteso.titolo)) d.push('titolo');
  return d;
}
function altroInvariato(prima, dopo, voce) { // slug, stato e tutti i campi ACF non toccati devono essere identici
  const toccati = new Set(Object.keys(voce.campi));
  const errori = [];
  if (prima.slug !== dopo.slug) errori.push('slug');
  if (prima.status !== dopo.status) errori.push('stato');
  const a = Array.isArray(prima.acf) ? {} : prima.acf || {}, b = Array.isArray(dopo.acf) ? {} : dopo.acf || {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!toccati.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])) errori.push(`campo ${k}`);
  if (!voce.titolo && decodifica(prima.title.rendered) !== decodifica(dopo.title.rendered)) errori.push('titolo');
  return errori;
}

async function esegui() {
  if (!URL_WP) stop('manca l\'indirizzo di WordPress: --url oppure WP_SCRITTURA_URL in .env.local');
  const piano = JSON.parse(fs.readFileSync(FILE_PIANO, 'utf8'));
  const sha = crypto.createHash('sha256').update(fs.readFileSync(FILE_BACKUP)).digest('hex');
  if (piano.backupSha256 !== sha) stop('il piano non corrisponde a questo backup (impronta diversa): rigenerarlo con --genera-piano');
  const da = RIPRISTINA ? 'nuovo' : 'attuale';      // valori che WordPress deve avere ORA
  const verso = RIPRISTINA ? 'attuale' : 'nuovo';   // valori da scrivere
  console.log(`${RIPRISTINA ? 'RITORNO INDIETRO' : 'AGGIORNAMENTO'} ${APPLICA ? '(SCRITTURA)' : '(anteprima, non scrive)'} su ${new URL(URL_WP).host}: ${piano.voci.length} corsi\n`);

  // 1. controllo preliminare su TUTTI i corsi, prima di scrivere qualsiasi cosa
  const backup = new Map(JSON.parse(fs.readFileSync(FILE_BACKUP, 'utf8')).map((c) => [c.slug, c]));
  const correnti = new Map();
  for (const v of piano.voci) {
    const p = await leggi(v.slug);
    if (p.id !== v.id) stop(`${v.slug}: id diverso dal piano (${p.id} invece di ${v.id})`);
    // Tutto ciò che lo script NON deve toccare (stato, altri campi, titolo salvo il corso elettrico) deve essere ancora come nel backup: se no, qualcuno ha lavorato su questo corso.
    const b = backup.get(v.slug);
    if (!b) stop(`${v.slug}: non è nel backup`);
    const altri = altroInvariato(b, p, v);
    if (altri.length) stop(`${v.slug}: ${altri.join(', ')} diverso dal backup (modificato da altri dopo il backup): non scrivo nulla.`);
    const gia = differenze(p, v, verso).length === 0;
    const d = differenze(p, v, da);
    if (d.length && !gia) stop(`${v.slug}: ${d.join(', ')} diverso da quanto atteso. Qualcuno ha modificato WordPress dopo il backup: non scrivo nulla.`);
    correnti.set(v.slug, { p, gia });
  }
  // 2. anteprima o scrittura
  let scritti = 0;
  for (const v of piano.voci) {
    const { p, gia } = correnti.get(v.slug);
    const nomi = [...Object.keys(v.campi), ...(v.titolo ? ['titolo'] : [])];
    if (gia) { console.log(`= ${v.slug}: già ${verso === 'nuovo' ? 'aggiornato' : 'ripristinato'}, salto`); continue; }
    console.log(`${APPLICA ? '→' : '·'} ${v.slug}: ${nomi.join(', ')}`);
    if (!APPLICA) {
      for (const [k, c] of Object.entries(v.campi)) console.log(`    ${k}: ${JSON.stringify(n(c[da])).slice(0, 110)}  →  ${JSON.stringify(n(c[verso])).slice(0, 110)}`);
      if (v.titolo) console.log(`    titolo: ${JSON.stringify(v.titolo[da])}  →  ${JSON.stringify(v.titolo[verso])}`);
      continue;
    }
    if (scritti > 0 && PAUSA_MS > 0) await new Promise((r) => setTimeout(r, PAUSA_MS)); // lascia finire la rigenerazione del sito prima della scrittura successiva
    const prima = await leggi(v.slug);                                    // rilettura subito prima di scrivere
    if (differenze(prima, v, da).length) stop(`${v.slug}: cambiato mentre lavoravo, mi fermo`);
    const atteso = valoriAttesi(v, verso);
    await scrivi(v.id, { acf: atteso.campi, ...(atteso.titolo !== undefined ? { title: atteso.titolo } : {}) });
    const dopo = await leggi(v.slug);                                     // rilettura e confronto
    const male = [...differenze(dopo, v, verso), ...altroInvariato(prima, dopo, v)];
    if (male.length) stop(`${v.slug}: dopo la scrittura non coincide (${male.join(', ')}). Mi fermo; il ritorno indietro è --ripristina.`);
    console.log('    verificato');
    scritti++;
  }
  console.log(APPLICA ? '\nFatto. Tutto riletto e confrontato.' : '\nAnteprima finita: nulla è stato scritto.');
}

try {
  if (ha('--genera-piano')) await generaPiano();
  else await esegui();
} catch (e) {
  if (e instanceof Stop) { console.error(`\nSTOP: ${e.message}`); process.exitCode = 3; }
  else throw e;
}
