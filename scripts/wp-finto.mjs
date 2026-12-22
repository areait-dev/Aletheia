#!/usr/bin/env node
// WordPress FINTO per le prove: non scrive MAI su un WordPress vero. Due usi.
//
//  1) Prova dello script di aggiornamento / test:   node scripts/wp-finto.mjs --porta 4010 --fixture <backup.json>
//     Serve solo i corsi del file (come la copia di WordPress): lettura, filtro per slug/_fields e scrittura in memoria (POST /wp/v2/corso/<id>).
//  2) Simulazione del sito:  node scripts/wp-finto.mjs --porta 4010 --origine https://wp.aletheiasrl.it [--piano <piano.json> --stato nuovo]
//     Ogni GET passa a WordPress vero (SOLO lettura); le risposte dei corsi si sovrappongono ai valori del piano (--stato nuovo = correzioni già applicate,
//     --stato attuale = com'è oggi). I POST sul corso cambiano solo la memoria di questo programma. Ogni altro metodo → 405.
//  3) Snapshot fisso per i test:  --registra <file> (con --origine: salva ogni risposta GET di WordPress com'è, senza correzioni)
//     e poi  --snapshot <file> [--piano <correzioni.json> --stato nuovo]  (nessuna rete: serve solo le risposte salvate, con le correzioni dei corsi sovrapposte in memoria; 404 per il resto). Dati identici a ogni prova, anche se WordPress cambia.
// Poi: WP_URL=http://127.0.0.1:4010 npm run build:test. Si ferma con Ctrl+C (o dal PID, se lanciato in background).
import http from 'node:http';
import fs from 'node:fs';

const A = process.argv.slice(2);
const val = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : undefined);
const PORTA = Number(val('--porta') || 4010);
const ORIGINE = (val('--origine') || '').replace(/\/+$/, '');
const fixture = val('--fixture') ? JSON.parse(fs.readFileSync(val('--fixture'), 'utf8')) : [];
const piano = val('--piano') ? JSON.parse(fs.readFileSync(val('--piano'), 'utf8')) : null;
const STATO = val('--stato') || 'attuale';
const FILE_REGISTRA = val('--registra');
const SNAPSHOT = val('--snapshot') ? JSON.parse(fs.readFileSync(val('--snapshot'), 'utf8')) : null;
const registrate = FILE_REGISTRA && fs.existsSync(FILE_REGISTRA) ? JSON.parse(fs.readFileSync(FILE_REGISTRA, 'utf8')) : {};
/** Chiave di una richiesta: percorso + parametri in ordine alfabetico. */
const chiave = (u) => u.pathname + '?' + [...u.searchParams.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&');

/** Sovrapposizione in memoria, per slug: { acf: {campo: valore}, title: 'testo' }. */
const sovra = new Map();
const perId = new Map(); // la risposta può non contenere lo slug (_fields): si riconosce anche dall'id
if (piano) for (const v of piano.voci) perId.set(v.id, v.slug);
if (piano && STATO === 'nuovo') for (const v of piano.voci) sovra.set(v.slug, { acf: Object.fromEntries(Object.entries(v.campi).map(([k, c]) => [k, c.nuovo])), title: v.titolo?.nuovo });

function applica(p) {
  const s = sovra.get(p.slug ?? perId.get(p.id));
  if (!s) return p;
  return { ...p, acf: { ...(Array.isArray(p.acf) ? {} : p.acf || {}), ...s.acf }, ...(s.title !== undefined ? { title: { ...p.title, rendered: s.title } } : {}) };
}
const filtra = (p, campi) => (campi ? Object.fromEntries(campi.split(',').filter((c) => c in p).map((c) => [c, p[c]])) : p);
const json = (res, stato, corpo, extra = {}) => { res.writeHead(stato, { 'Content-Type': 'application/json; charset=UTF-8', ...extra }); res.end(JSON.stringify(corpo)); };

http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORTA}`);
  const m = /^\/wp-json\/wp\/v2\/corso(?:\/(\d+))?$/.exec(u.pathname);
  try {
    if (req.method === 'POST' && m?.[1]) {
      if (!req.headers.authorization) return json(res, 401, { code: 'rest_forbidden' });
      const corpo = JSON.parse(await new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => ok(b || '{}')); }));
      const base = fixture.find((p) => p.id === Number(m[1])) ?? (ORIGINE ? { id: Number(m[1]), slug: `id-${m[1]}`, title: { rendered: '' }, acf: {} } : null);
      if (!base) return json(res, 404, { code: 'rest_post_invalid_id' });
      const s = sovra.get(base.slug) ?? { acf: {} };
      sovra.set(base.slug, { acf: { ...s.acf, ...(corpo.acf || {}) }, title: corpo.title !== undefined ? corpo.title : s.title });
      return json(res, 200, applica(base));
    }
    if (req.method !== 'GET') return json(res, 405, { code: 'solo_lettura_o_post_su_corso' });
    if (SNAPSHOT) {
      const r = SNAPSHOT[chiave(u)];
      if (!r) return json(res, 404, { code: 'non_nello_snapshot', message: chiave(u) });
      if (m && r.corso) { // lo snapshot tiene la risposta di WordPress com'è; le correzioni dei corsi (--piano, --stato nuovo) si applicano qui, solo in memoria
        const dati = JSON.parse(r.corpo);
        const resa = (p) => filtra(applica(p), r.campi);
        res.writeHead(r.stato, r.intestazioni);
        return res.end(JSON.stringify(Array.isArray(dati) ? dati.map(resa) : resa(dati)));
      }
      res.writeHead(r.stato, r.intestazioni);
      return res.end(r.corpo);
    }
    if (m && !ORIGINE) { // modalità con file
      let lista = fixture;
      const slug = u.searchParams.get('slug');
      if (m[1]) lista = lista.filter((p) => p.id === Number(m[1]));
      else if (slug) lista = lista.filter((p) => slug.split(',').includes(p.slug));
      const per = Number(u.searchParams.get('per_page') || 10), pag = Number(u.searchParams.get('page') || 1);
      const pezzo = m[1] ? lista : lista.slice((pag - 1) * per, pag * per);
      const out = pezzo.map((p) => filtra(applica(p), u.searchParams.get('_fields')));
      return json(res, 200, m[1] ? out[0] ?? {} : out, { 'X-WP-Total': String(lista.length), 'X-WP-TotalPages': String(Math.max(1, Math.ceil(lista.length / per))) });
    }
    if (!ORIGINE) return json(res, 404, { code: 'rest_no_route' });
    // Per riconoscere il corso servono id e slug anche se la richiesta non li chiede (_fields): li chiedo io e li tolgo dopo.
    const campi = u.searchParams.get('_fields');
    const chiaveOriginale = chiave(u);
    const invia = (stato, intestazioni, corpo) => {
      if (FILE_REGISTRA && stato === 200) { registrate[chiaveOriginale] = { stato, intestazioni, corpo }; fs.writeFileSync(FILE_REGISTRA, JSON.stringify(registrate)); }
      res.writeHead(stato, intestazioni);
      res.end(corpo);
    };
    if (m && campi) u.searchParams.set('_fields', `id,slug,${campi}`);
    const r = await fetch(ORIGINE + u.pathname + u.search, { headers: { Accept: 'application/json' } }); // SOLO lettura dal WordPress vero
    const testo = await r.text();
    const intest = { 'Content-Type': r.headers.get('content-type') || 'application/json', ...(r.headers.get('x-wp-total') ? { 'X-WP-Total': r.headers.get('x-wp-total'), 'X-WP-TotalPages': r.headers.get('x-wp-totalpages') } : {}) };
    if (m && r.ok) {
      const dati = JSON.parse(testo);
      const resa = (p) => filtra(applica(p), campi);
      if (FILE_REGISTRA) { registrate[chiaveOriginale] = { stato: r.status, intestazioni: intest, corpo: testo, corso: true, campi }; fs.writeFileSync(FILE_REGISTRA, JSON.stringify(registrate)); } // risposta di WordPress senza correzioni
      res.writeHead(r.status, intest);
      return res.end(JSON.stringify(Array.isArray(dati) ? dati.map(resa) : resa(dati)));
    }
    invia(r.status, intest, testo);
  } catch (e) {
    json(res, 500, { code: 'errore', message: String(e.message) });
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`WordPress finto su http://127.0.0.1:${PORTA} (${ORIGINE ? `lettura da ${ORIGINE}, stato ${STATO}` : `${fixture.length} corsi dal file`})`));
