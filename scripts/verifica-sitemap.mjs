// Controlla tutte le URL della sitemap: stato 200 senza redirect, canonical uguale all'URL, nessun noindex (meta robots e X-Robots-Tag),
// title unico, meta description presente, un solo H1, JSON-LD valido (JSON ben formato, @context schema.org, campi obbligatori per tipo).
// Uso:  node scripts/verifica-sitemap.mjs [baseUrl]
//   senza argomento: http://localhost:3102 (server di prova), con https://www.aletheiasrl.it controlla il sito pubblicato.
// La sitemap elenca sempre gli indirizzi di produzione (https://www.aletheiasrl.it/...): si confrontano per percorso e si chiedono a baseUrl.
// Esce con codice 1 se trova anomalie. Non scrive nulla sul disco.
const base = (process.argv[2] || 'http://localhost:3102').replace(/\/$/, '');
const PRODUZIONE = 'https://www.aletheiasrl.it';

const get = (url) => fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'verifica-sitemap' } });
const anomalie = [];
const segnala = (url, testo) => anomalie.push(`${url}  →  ${testo}`);

const xml = await (await get(`${base}/sitemap.xml`)).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
console.log(`Sitemap: ${urls.length} URL (${base}/sitemap.xml)`);
if (urls.length === 0) { console.error('Nessuna URL nella sitemap'); process.exit(1); }

// Campi obbligatori per tipo (quelli che Google richiede o consiglia per i tipi usati dal sito).
const OBBLIGATORI = {
  Course: ['name', 'description', 'provider'],
  BreadcrumbList: ['itemListElement'],
  Organization: ['name'],
  EducationalOrganization: ['name'],
  LocalBusiness: ['name'],
  WebSite: ['url'],
  FAQPage: ['mainEntity'],
  Article: ['headline'],
  NewsArticle: ['headline'],
  BlogPosting: ['headline'],
  Event: ['name', 'startDate'],
  JobPosting: ['title', 'description', 'datePosted'],
};

function nodi(json) {
  const lista = Array.isArray(json) ? json : [json];
  return lista.flatMap((n) => (n && n['@graph'] ? n['@graph'] : [n]));
}

const titoli = new Map();
const descrizioni = new Map();
const tipiVisti = new Map();

for (const loc of urls) {
  const percorso = new URL(loc).pathname + new URL(loc).search;
  const url = `${base}${percorso}`;
  let r;
  try { r = await get(url); } catch (e) { segnala(loc, `richiesta fallita: ${e.message}`); continue; }
  if (r.status !== 200) { segnala(loc, `stato ${r.status}${r.headers.get('location') ? ` → ${r.headers.get('location')}` : ''} (atteso 200)`); continue; }
  const xrobots = r.headers.get('x-robots-tag') || '';
  // Sulle anteprime e in locale l'intestazione noindex è voluta (host diverso dal dominio definitivo): conta solo su www.aletheiasrl.it.
  if (/noindex/i.test(xrobots) && base === PRODUZIONE) segnala(loc, `X-Robots-Tag: ${xrobots}`);
  const html = await r.text();

  const canonical = /<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i.exec(html)?.[1] ?? /<link[^>]+href="([^"]*)"[^>]+rel="canonical"/i.exec(html)?.[1];
  if (!canonical) segnala(loc, 'canonical mancante');
  else if (canonical !== loc) segnala(loc, `canonical diverso: ${canonical}`);

  const robots = [...html.matchAll(/<meta[^>]+name="robots"[^>]*>/gi)].map((m) => m[0]);
  if (robots.some((t) => /noindex/i.test(t))) segnala(loc, `meta robots noindex: ${robots.join(' ')}`);

  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim();
  if (!title) segnala(loc, 'title mancante');
  else titoli.set(title, [...(titoli.get(title) || []), loc]);

  const descr = /<meta[^>]+name="description"[^>]+content="([^"]*)"/i.exec(html)?.[1] ?? /<meta[^>]+content="([^"]*)"[^>]+name="description"/i.exec(html)?.[1];
  if (!descr) segnala(loc, 'meta description mancante');
  else descrizioni.set(descr, [...(descrizioni.get(descr) || []), loc]);

  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1 !== 1) segnala(loc, `H1 trovati: ${h1} (atteso 1)`);

  const blocchi = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const b of blocchi) {
    let json;
    try { json = JSON.parse(b); } catch (e) { segnala(loc, `JSON-LD non valido: ${e.message}`); continue; }
    for (const n of nodi(json)) {
      const ctx = JSON.stringify(n['@context'] ?? json['@context'] ?? '');
      if (!/schema\.org/.test(ctx)) segnala(loc, `JSON-LD senza @context schema.org (${n['@type']})`);
      const tipi = [].concat(n['@type'] || []);
      if (tipi.length === 0) segnala(loc, 'JSON-LD senza @type');
      for (const t of tipi) {
        tipiVisti.set(t, (tipiVisti.get(t) || 0) + 1);
        for (const campo of OBBLIGATORI[t] || []) if (n[campo] == null || n[campo] === '' || (Array.isArray(n[campo]) && n[campo].length === 0)) segnala(loc, `JSON-LD ${t}: manca «${campo}»`);
        if (t === 'BreadcrumbList') {
          (n.itemListElement || []).forEach((v, i) => {
            if (v.position !== i + 1) segnala(loc, `BreadcrumbList: position ${v.position} alla voce ${i + 1}`);
            if (!v.name && !v.item?.name) segnala(loc, `BreadcrumbList: voce ${i + 1} senza nome`);
          });
        }
      }
    }
  }
}

for (const [t, lista] of titoli) if (lista.length > 1) segnala(lista.join('  |  '), `title duplicato: «${t}»`);
for (const [d, lista] of descrizioni) if (lista.length > 1) segnala(lista.join('  |  '), `meta description duplicata: «${d.slice(0, 80)}…»`);

console.log(`Title distinti: ${titoli.size} · description distinte: ${descrizioni.size} · tipi JSON-LD: ${[...tipiVisti].map(([t, n]) => `${t}×${n}`).join(', ') || 'nessuno'}`);
if (anomalie.length) {
  console.log(`\n${anomalie.length} anomalie:`);
  for (const a of anomalie) console.log(' - ' + a);
  process.exit(1);
}
console.log('Nessuna anomalia.');
