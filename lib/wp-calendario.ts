import { hrefEdizione } from './parametri-scheda';
import { CALENDARIO } from '../data/calendario';
import { coursesData } from '../data/coursesRaw';
import { buildCourseFamilies, resolveCourseImage } from '../data/courseFamilies';
import type { CategoriaCorso, CorsoCalendario } from '../data/calendario';
import { isWpEnabled, wpGet } from './wp';
import { descriviErroreFoglio, foglioGoogleConfigurato, leggiScheda } from './google-sheets';
import { righeFoglioToEdizioni } from './calendario-foglio';
import type { VoceCatalogo } from './calendario-foglio';

/**
 * Calendario corsi: foglio Google o WordPress (Calendario corsi → Importa da Excel), con le stesse regole per entrambi.
 * Restituisce lo stesso formato `CorsoCalendario` di data/calendario.ts, quindi le pagine non cambiano.
 * SOLO lato server (getStaticProps).
 *
 * Da WordPress arrivano righe con le stesse intestazioni del foglio (GET /aletheia/v1/calendario).
 */

/**
 * Categoria di catalogo di un corso → categoria del calendario. Segue la mappatura documentata in data/calendario.ts: le categorie di catalogo della
 * formazione obbligatoria (sicurezza, attrezzature, fitosanitario, alimentare) confluiscono in 'obbligatoria'.
 */
const CATEGORIA_BY_TERM: Record<string, CategoriaCorso> = {
  obbligatoria: 'obbligatoria',
  'sicurezza-lavoro': 'obbligatoria',
  'decreto-attrezzature': 'obbligatoria',
  fitosanitario: 'obbligatoria',
  'sicurezza-alimentare': 'obbligatoria',
  regionale: 'regionale-fse',
  'regionale-fse': 'regionale-fse',
  professionale: 'professionale',
  digitali: 'professionale',
  ecm: 'ecm',
};

/** Accetta Y-m-d (formato impostato nel campo ACF), YYYYMMDD e d/m/Y. Restituisce '' se non valida. Usata dagli aiuti di Stato. */
export function normalizeDate(value: unknown): string {
  const s = String(value ?? '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

// ───────── Fonte del calendario ─────────
// UNICA funzione che alimenta tutte le pagine (calendario, "Corsi in partenza" in home, Formazione obbligatoria, schede corso).
// Ordine: file di prova (solo test) > WordPress (Excel importato; se è vuoto o non risponde resta il foglio Google) > foglio Google > dati locali (data/calendario.ts, sviluppo e test).
// CALENDARIO_FONTE=locale forza i dati locali anche se ci sono le credenziali Google (build e server dei test di regressione).
type Fonte = 'file' | 'google' | 'wp' | 'locale';
let memo: { at: number; fonte: Fonte; value: Promise<CorsoCalendario[]> } | null = null;
function fonte(): Fonte {
  if (process.env.CALENDARIO_FOGLIO_FILE) return 'file';
  if (process.env.CALENDARIO_FONTE === 'locale') return 'locale';
  if (isWpEnabled('calendario')) return 'wp';
  if (foglioGoogleConfigurato()) return 'google';
  return 'locale';
}

const NOME_SCHEDA_FOGLIO = 'Corsi';
const MEMO_TTL_WP_MS = 5000; // TTL breve: dopo il webhook non si servono dati vecchi
const MEMO_TTL_FOGLIO_MS = 20_000; // il foglio ha un limite di richieste al minuto: una lettura ogni 20 s al massimo (build e rigenerazioni condividono la copia)
let ultimoFoglioValido: CorsoCalendario[] | null = null;

/** Il catalogo come serve al foglio: famiglie (slug, titolo, categoria del calendario). */
export function catalogoPerFoglio(): VoceCatalogo[] {
  return famiglie().map((f) => ({
    slug: f.slug,
    titolo: f.titolo,
    categoria: CATEGORIA_BY_TERM[f.categoryKey as string] ?? 'professionale',
  }));
}

async function loadFoglio(f: 'file' | 'google' | 'wp'): Promise<CorsoCalendario[]> {
  try {
    const righe =
      f === 'file'
        ? (JSON.parse((await import('node:fs')).readFileSync(process.env.CALENDARIO_FOGLIO_FILE as string, 'utf8')) as string[][])
        : f === 'google'
          ? await leggiScheda(NOME_SCHEDA_FOGLIO)
          : await wpGet<string[][]>('/aletheia/v1/calendario');
    const { edizioni, avvisi } = righeFoglioToEdizioni(righe, catalogoPerFoglio());
    for (const a of avvisi) console.warn(`[calendario] ${a}`);
    ultimoFoglioValido = edizioni;
    return edizioni;
  } catch (err) {
    // Mai date inventate: se il foglio non si legge si tiene l'ultima lettura buona, altrimenti "Nuove date in arrivo". Messaggio senza credenziali.
    const msg = f === 'google' ? descriviErroreFoglio(err) : (err as Error).message;
    const seguito = ultimoFoglioValido ? ': uso la lettura valida precedente' : ': nessuna edizione';
    console.warn(`[calendario] foglio non disponibile (${msg})${seguito}`);
    return ultimoFoglioValido ?? [];
  }
}

/** Finché in WordPress non è stato caricato nessun Excel, le date restano quelle del foglio Google. */
async function loadWpConRipiego(): Promise<CorsoCalendario[]> {
  const daWp = await loadFoglio('wp');
  return daWp.length === 0 && foglioGoogleConfigurato() ? loadFoglio('google') : daWp;
}

/** Tutte le edizioni pubblicate (anche passate: il filtro sul futuro è soloFuture, uguale per tutte le pagine). */
export async function getCalendario(): Promise<CorsoCalendario[]> {
  const f = fonte();
  if (f === 'locale') return CALENDARIO;
  const ttl = f === 'wp' ? MEMO_TTL_WP_MS : MEMO_TTL_FOGLIO_MS;
  if (!memo || memo.fonte !== f || Date.now() - memo.at > ttl) {
    memo = { at: Date.now(), fonte: f, value: f === 'wp' ? loadWpConRipiego() : loadFoglio(f) };
  }
  return memo.value;
}

/** Dimentica la copia in memoria del foglio: la prossima lettura è fresca (pulsante "Pubblica aggiornamenti" del foglio, rotta /api/revalidate). */
export function azzeraCacheCalendario(): void {
  memo = null;
}

/** Pagine che mostrano le date dei corsi: home, calendario, Formazione obbligatoria e la scheda di ogni corso del catalogo. */
export function percorsiCalendario(): string[] {
  return ['/', '/calendario-corsi', '/formazione/obbligatoria', ...famiglie().map((f) => `/corsi/${f.slug}`)];
}

/** "Oggi" come data italiana YYYY-MM-DD (non UTC: tra mezzanotte e le 2 il giorno cambia prima). DATA_FISSA_TEST la congela nei test. */
export function oggiItalia(): string {
  return process.env.DATA_FISSA_TEST || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
}

/**
 * Edizioni ancora visibili: un'edizione si vede finché la sua ultima giornata (data_fine, o la data) non è passata. Lo usa il calendario
 * (/calendario-corsi), dove le edizioni già iniziate restano con l'etichetta "In corso" (vedi inCorso). "Corsi in partenza" della home e le righe di
 * Formazione obbligatoria mostrano invece solo quelle che INIZIANO da oggi in poi (upcomingDays, daysByCategory).
 */
export function soloFuture(calendario: CorsoCalendario[], oggi: string = oggiItalia()): CorsoCalendario[] {
  // `href` serve al calendario (/calendario-corsi); home e Formazione obbligatoria lo ricevono da conFoto, che lo ricalcola allo stesso modo.
  return calendario.filter((c) => (c.dataFine || c.data) >= oggi).map((c) => ({ ...c, href: hrefEdizione(c, famiglie().find((f) => f.slug === c.slug)) }));
}

/** Edizione già iniziata ma non ancora finita (etichetta "In corso" nel calendario). */
export function inCorso(c: CorsoCalendario, oggi: string = oggiItalia()): boolean {
  return c.data < oggi && (c.dataFine || c.data) >= oggi;
}

/** Scheda corso: la prima edizione che INIZIA da oggi in poi per quel corso (slug della famiglia), oppure null (comportamento di prima). */
export function prossimaEdizione(calendario: CorsoCalendario[], slug: string, oggi: string = oggiItalia()): CorsoCalendario | null {
  const prossime = calendario.filter((c) => c.slug === slug && c.data >= oggi).sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);
  return prossime[0] ?? null;
}

export type GiornoCalendario = { data: string; corsi: CorsoCalendario[] };

// Famiglie del catalogo locale: servono solo per trovare la foto di ogni corso (immagini fisse in data/courseImages.js), quindi bastano i
// dati locali anche con WordPress attivo; un corso nuovo non presente nel catalogo locale prende la generica della sua categoria.
let famiglieLocali: ReturnType<typeof buildCourseFamilies> | null = null;
function famiglie() {
  if (!famiglieLocali) famiglieLocali = buildCourseFamilies(coursesData, {}, { quiet: true });
  return famiglieLocali;
}

/** Aggiunge a ogni corso `image` e `imageAlt` (stringhe, mai undefined: le props di getStaticProps non lo ammettono). */
function conFoto(c: CorsoCalendario): CorsoCalendario {
  const { src, alt } = resolveCourseImage(c.slug, c.categoria, famiglie());
  // `href`: la scheda si apre già su livello, tipo ed edizione di questa riga (lib/parametri-scheda.ts).
  const fam = famiglie().find((f) => f.slug === c.slug);
  return { ...c, image: src, imageAlt: alt || c.titolo, href: hrefEdizione(c, fam) };
}

function groupByDay(corsi: CorsoCalendario[], maxDays: number): GiornoCalendario[] {
  return Array.from(new Set(corsi.map((c) => c.data)))
    .slice(0, maxDays)
    .map((data) => ({ data, corsi: corsi.filter((c) => c.data === data).map(conFoto) }));
}

/** Prossimi giorni con corsi a partire da oggi (home "Corsi in partenza"). `oggi` = YYYY-MM-DD. */
export function upcomingDays(calendario: CorsoCalendario[], oggi: string, maxDays = 10): GiornoCalendario[] {
  const ordinati = calendario.filter((c) => c.data >= oggi).sort((a, b) => a.data.localeCompare(b.data)); // solo edizioni che INIZIANO da oggi
  return groupByDay(ordinati, maxDays);
}

/** Giorni con corsi che iniziano da oggi in poi, di una categoria (pagina Formazione obbligatoria). `oggi` = YYYY-MM-DD. */
export function daysByCategory(calendario: CorsoCalendario[], categoria: CategoriaCorso, oggi: string, maxDays = 8): GiornoCalendario[] {
  const ordinati = calendario.filter((c) => c.data >= oggi && c.categoria === categoria).sort((a, b) => a.data.localeCompare(b.data)); // solo edizioni che INIZIANO da oggi
  return groupByDay(ordinati, maxDays);
}
