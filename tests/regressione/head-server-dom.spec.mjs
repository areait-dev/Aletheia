// Il <head> (title, description, canonical, Open Graph) deve essere lo stesso nell'HTML del server e nel DOM dopo l'idratazione.
// Bug trovato il 21/12/2026: nelle schede corso un secondo <title> nella pagina vinceva sul browser (e su Googlebot, che esegue il JS):
// il server diceva "Corso X a Vittoria (RG) - Alètheia Srl", il DOM "X - Alètheia Srl". Il punto unico è components/SeoCentrale.tsx.
import { test, expect } from '@playwright/test';
import * as cheerio from 'cheerio';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { urls } = require('./urls.json');

const dalServer = (html) => {
  const $ = cheerio.load(html);
  return {
    title: $('head title').first().text(),
    description: $('meta[name="description"]').attr('content') ?? null,
    canonical: $('link[rel="canonical"]').attr('href') ?? null,
    ogTitle: $('meta[property="og:title"]').attr('content') ?? null,
    ogDescription: $('meta[property="og:description"]').attr('content') ?? null,
    ogUrl: $('meta[property="og:url"]').attr('content') ?? null,
    nTitle: $('head title').length,
  };
};
const dalDom = () => ({
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.content ?? null,
  canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
  ogTitle: document.querySelector('meta[property="og:title"]')?.content ?? null,
  ogDescription: document.querySelector('meta[property="og:description"]')?.content ?? null,
  ogUrl: document.querySelector('meta[property="og:url"]')?.content ?? null,
  nTitle: document.querySelectorAll('head title').length,
});

async function confronta(page, request, url) {
  const server = dalServer(await (await request.get(url)).text());
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800); // dopo l'idratazione
  const dom = await page.evaluate(dalDom);
  return { server, dom };
}

const campione = ['/', '/chi-siamo', '/news', '/corsi', '/corsi/formazione-dei-lavoratori', '/corsi/primo-soccorso-aziendale', '/corsi/antincendio', '/corsi/spazi-confinati'];

for (const url of campione) {
  test(`head uguale tra server e DOM: ${url} @rapido`, async ({ page, request }) => {
    const { server, dom } = await confronta(page, request, url);
    expect(dom).toEqual(server);
    expect(server.nTitle).toBe(1);
  });
}

test('head uguale tra server e DOM su tutte le pagine di urls.json', async ({ page, request }) => {
  test.setTimeout(600_000);
  const errori = [];
  for (const { url } of urls) {
    const { server, dom } = await confronta(page, request, url);
    for (const k of Object.keys(server)) if (server[k] !== dom[k]) errori.push(`${url} ${k}: server «${server[k]}» ≠ DOM «${dom[k]}»`);
  }
  expect(errori, errori.join('\n')).toEqual([]);
});
