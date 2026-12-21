// Risorse del vecchio sito senza sostituto: 410 Gone, in un solo passaggio (nessun 308 dello slash prima). Vedi proxy.ts.
import { test, expect } from '@playwright/test';

const casi = [
  '/elearning3', '/elearning3/', '/elearning3/login/index.php', '/elearning3/course/view.php?id=2', '/elearning3/?lang=en',
  '/images/corsi/Eserciziario.pdf',
];

for (const url of casi) {
  test(`410 senza salti: ${url} @rapido`, async ({ request }) => {
    const r = await request.get(url, { maxRedirects: 0 });
    expect(r.status()).toBe(410);
    expect(r.headers()['location']).toBeUndefined();
  });
}

test('/elearning2/ non cambia: 301 alla piattaforma @rapido', async ({ request }) => {
  const r = await request.get('/elearning2/', { maxRedirects: 0 });
  expect(r.status()).toBe(301);
  expect(r.headers()['location']).toContain('corsi.aletheiasrl.it/elearning2/');
});

// Residui di Joomla visti in Search Console: modulo «invia a un amico» (mailto) e feed RSS/Atom (?format=feed). 410 in un solo passaggio,
// anche sotto /index.php e /itemlist/category/..., e senza slash finale intermedi. Le pagine valide senza quella query non cambiano.
const joomlaResidui = [
  '/index.php/component/mailto/?tmpl=component&template=iteach&link=abc123',
  '/index.php/component/mailto/?tmpl=component&template=protostar&link=abc',
  '/index.php/component/mailto', '/component/mailto/?tmpl=component',
  '/index.php/chi-siamo?format=feed', '/index.php/chi-siamo?format=feed&type=rss', '/index.php/chi-siamo?format=feed&type=atom',
  '/index.php/itemlist/category/12-news?format=feed&type=rss', '/itemlist/category/12-news?format=feed&type=atom',
  '/index.php?page=corsi1a&format=feed&type=rss', '/?format=feed&type=rss', '/corsi?format=feed', '/news/?format=feed',
];

for (const url of joomlaResidui) {
  test(`410 senza salti (Joomla): ${url} @rapido`, async ({ request }) => {
    const r = await request.get(url, { maxRedirects: 0 });
    expect(r.status()).toBe(410);
    expect(r.headers()['location']).toBeUndefined();
    expect(r.headers()['x-robots-tag']).toContain('noindex');
  });
}

test('le pagine valide senza ?format=feed non sono toccate @rapido', async ({ request }) => {
  expect((await request.get('/corsi', { maxRedirects: 0 })).status()).toBe(200);
  expect((await request.get('/news', { maxRedirects: 0 })).status()).toBe(200);
  const vecchia = await request.get('/index.php/chi-siamo', { maxRedirects: 0 });
  expect(vecchia.status()).toBe(301);
  expect(vecchia.headers()['location']).toContain('/chi-siamo');
});
