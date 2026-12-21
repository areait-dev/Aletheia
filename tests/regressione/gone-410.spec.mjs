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
