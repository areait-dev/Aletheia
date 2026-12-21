// Segue a mano i redirect di ogni vecchio URL (mappa docs/mappa-redirect-301.md + casi extra) e riporta:
// URL vecchio | stato iniziale | passaggi | URL finale | stato finale.   Uso: node scripts/verifica-redirect.mjs [https://www.aletheiasrl.it] [--csv file]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { leggiMappa } = require('../lib/redirect-vecchio-sito.js');

const base = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:3100').replace(/\/$/, '');
const csv = process.argv.includes('--csv') ? process.argv[process.argv.indexOf('--csv') + 1] : null;
const EXTRA = ['/elearning2', '/elearning2/', '/elearning2/login/index.php', '/elearning3', '/elearning3/', '/elearning3/?lang=en', '/elearning3/login/index.php',
  '/images/corsi/Eserciziario.pdf', '/index.php/news/item/306-career-tips-and-tricks-cos-e-il-lavoro-autonomo'];
const urls = [...new Set([...leggiMappa().map((r) => r.da).filter((u) => u !== '/'), ...EXTRA])];

async function segui(u) {
  let corrente = new URL(u, base).toString(), passi = 0, primo = null;
  for (; passi < 10; passi++) {
    const r = await fetch(corrente, { redirect: 'manual' });
    if (primo === null) primo = r.status;
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) { corrente = new URL(loc, corrente).toString(); continue; }
    if (/^https?:/.test(corrente) && !corrente.startsWith(base)) return { primo, passi, fin: corrente, stato: 'esterno' };
    return { primo, passi, fin: corrente.replace(base, '') || '/', stato: r.status };
  }
  return { primo, passi, fin: corrente, stato: 'LOOP' };
}
const righe = [];
for (const u of urls) { const r = await segui(u); righe.push([u, r.primo, r.passi, r.fin, r.stato]); }
const brutti = righe.filter((r) => r[2] > 1 || (r[4] !== 200 && r[4] !== 'esterno' && r[4] !== 410));
if (csv) fs.writeFileSync(csv, ['vecchio;stato;passaggi;finale;stato finale', ...righe.map((r) => r.join(';'))].join('\n'));
else righe.forEach((r) => console.log(r.join(' | ')));
console.log(`\n${righe.length} URL: ${righe.filter((r) => r[2] === 1).length} con un solo passaggio, ${righe.filter((r) => r[4] === 410).length} 410, ${brutti.length} anomali`);
brutti.forEach((r) => console.log('ANOMALO', r.join(' | ')));
