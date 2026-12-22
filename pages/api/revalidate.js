import { isAuthConfigured, verifyWebhookSecret } from '../../lib/wp-auth';
import { isWpEnabled, wpGet } from '../../lib/wp';
import { azzeraCacheCalendario, percorsiCalendario } from '../../lib/wp-calendario';
import { getCoursesRaw } from '../../lib/wp-corsi';
import { buildCourseFamilies } from '../../data/courseFamilies';

/**
 * Webhook di pubblicazione istantanea (ISR on-demand), chiamato dal plugin WordPress al salvataggio.
 * Contratto in wordpress/README.md §7:
 *   POST /api/revalidate   header x-aletheia-secret: <WP_SHARED_SECRET>
 *   body { paths: string[] }  oppure  { scope: "all" }  oppure  { scope: "calendario" }
 * scope "calendario" (pulsante "Sito → Pubblica aggiornamenti" del foglio, docs/apps-script-pubblica-aggiornamenti.md): rilegge il foglio e rigenera
 * le pagine con le date dei corsi (home, calendario, Formazione obbligatoria, schede corso).
 */

const MAX_PATHS = 300;
const CONCURRENCY = 5;
/** Attese (ms) prima di ogni nuovo tentativo su un percorso che non si è rigenerato; REVALIDATE_ATTESE_MS="0,0" nei test. */
const attese = () => (process.env.REVALIDATE_ATTESE_MS ?? '1000,3000').split(',').filter((n) => n.trim() !== '').map((n) => Math.max(0, Number(n) || 0));

/** Su Vercel la funzione ha il tempo per rigenerare decine di pagine e riprovare (il predefinito, 10 s, può interromperla a metà). */
export const config = { maxDuration: 60 };
const PATH_RE = /^\/[A-Za-z0-9\-._~/]*$/;
/** Percorso interno ammesso: solo caratteri sicuri, niente "//" (protocol-relative) né segmenti "..". */
const isValidPath = (p) => typeof p === 'string' && p.length <= 200 && PATH_RE.test(p) && !p.includes('//') && !p.includes('..');

/** WordPress segnala /corsi/<variante>, ma la pagina è quella del corso (famiglia): si rigenera quella. */
async function paginaDelCorso(percorsi) {
  if (!percorsi.some((p) => String(p).startsWith('/corsi/'))) return percorsi;
  let famiglie;
  try {
    famiglie = buildCourseFamilies(await getCoursesRaw(), {}, { quiet: true });
  } catch (err) {
    // Catalogo non leggibile (WordPress irraggiungibile, titolo senza slug fissato): si rigenerano i percorsi come sono arrivati e si segnala.
    console.warn(`[revalidate] conversione delle varianti nelle schede di famiglia non riuscita: ${err.message}`);
    return percorsi;
  }
  return percorsi.map((p) => {
    const fam = famiglie.find((f) => f.varianti.some((v) => `/corsi/${v.slug}` === p));
    return fam ? `/corsi/${fam.slug}` : p;
  });
}

/** Le schede dei corsi per prime: sono ciò che il salvataggio vuole aggiornare; le pagine di elenco vengono dopo. */
const schedeAlPrimoPosto = (percorsi) => [...percorsi.filter((p) => p.startsWith('/corsi/')), ...percorsi.filter((p) => !p.startsWith('/corsi/'))];

const attendi = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/** Rigenera un gruppo di percorsi, CONCURRENCY alla volta. Restituisce { riusciti, falliti: [{ path, error }] }. */
async function rigenera(res, percorsi) {
  const riusciti = [];
  const falliti = [];
  for (let i = 0; i < percorsi.length; i += CONCURRENCY) {
    const chunk = percorsi.slice(i, i + CONCURRENCY);
    const risultati = await Promise.allSettled(chunk.map((p) => res.revalidate(p)));
    risultati.forEach((r, j) => {
      if (r.status === 'fulfilled') riusciti.push(chunk[j]);
      else falliti.push({ path: chunk[j], error: String(r.reason?.message || r.reason) });
    });
  }
  return { riusciti, falliti };
}

async function allPaths() {
  const paths = ['/'];
  if (isWpEnabled()) {
    const routes = await wpGet('/aletheia/v1/routes');
    for (const r of Array.isArray(routes) ? routes : []) paths.push(r.path);
  }
  return paths;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Metodo non consentito' });
  }
  if (!isAuthConfigured()) {
    return res.status(503).json({ error: 'WP_SHARED_SECRET non configurato' });
  }
  if (!verifyWebhookSecret(req.headers['x-aletheia-secret'])) {
    return res.status(401).json({ error: 'Secret non valido' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  let requested;
  try {
    if (body.scope === 'calendario') azzeraCacheCalendario(); // lettura fresca del foglio, non la copia in memoria
    requested = body.scope === 'calendario' ? percorsiCalendario() : body.scope === 'all' ? await allPaths() : body.paths;
  } catch (err) {
    return res.status(502).json({ error: `Elenco rotte non disponibile: ${err.message}` });
  }
  if (!Array.isArray(requested) || requested.length === 0) {
    return res.status(400).json({ error: 'Servono "paths" (array) oppure "scope": "all"' });
  }

  const paths = schedeAlPrimoPosto([...new Set(await paginaDelCorso(requested.filter(isValidPath)))]).slice(0, MAX_PATHS);
  const inizio = Date.now();
  const tentativi = {}; // percorso → numero di tentativi, solo per quelli che ne hanno avuti più di uno
  const { riusciti, falliti: primiFalliti } = await rigenera(res, paths);
  const revalidated = [...riusciti];
  let failed = primiFalliti;
  // Nuovi tentativi: un percorso che non si è rigenerato (pagina occupata, WordPress lento) si riprova dopo una breve attesa.
  const pause = attese();
  for (let giro = 0; giro < pause.length && failed.length > 0; giro++) {
    await attendi(pause[giro]);
    const ancora = await rigenera(res, failed.map((f) => f.path));
    for (const f of failed) tentativi[f.path] = giro + 2;
    revalidated.push(...ancora.riusciti);
    failed = ancora.falliti;
  }
  // Una riga nei log di Vercel per ogni chiamata: cosa è stato chiesto, cosa si è rigenerato, cosa no.
  console.log('[revalidate]', JSON.stringify({ richiesti: paths.length, prima: paths[0], rigenerati: revalidated.length, falliti: failed, ripetuti: tentativi, ms: Date.now() - inizio }));

  return res.status(200).json({ revalidated, failed, ...(Object.keys(tentativi).length ? { retried: tentativi } : {}) });
}
