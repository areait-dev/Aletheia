// Slug delle schede corso fissati (SLUG_FAMIGLIE in data/courseFamilies.js): l'URL di /corsi/<slug> non nasce dal titolo,
// quindi un ritocco al titolo non può cambiarlo. Test a livello di dati, senza browser né build.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { buildCourseFamilies } = require('../../data/courseFamilies.js');
const { coursesData } = require('../../data/coursesRaw.js');

const famiglie = () => buildCourseFamilies(coursesData, {}, { quiet: true });
const urls = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'urls.json'), 'utf8')).urls.map((u) => u.url);

test('slug fissi: ogni famiglia ha uno slug nella mappa e ogni voce della mappa è una famiglia @rapido', () => {
  const sorgente = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'data', 'courseFamilies.js'), 'utf8');
  const blocco = sorgente.match(/const SLUG_FAMIGLIE = \{([\s\S]*?)\n\};/)[1];
  const valoriMappa = [...blocco.matchAll(/^\s*'[^']+': '([^']+)',/gm)].map((m) => m[1]).sort();
  const slugFamiglie = famiglie().map((f) => f.slug).sort();
  // Due chiavi possono dare lo stesso slug solo se un titolo di variante è stato ritoccato (PES/PAV/PEI sotto tensione e PES/PAV in prossimità):
  // la famiglia è una sola, quindi l'elenco degli slug distinti deve coincidere con quello delle famiglie.
  expect([...new Set(valoriMappa)].sort()).toEqual(slugFamiglie);
  const doppi = valoriMappa.filter((v, i) => valoriMappa.indexOf(v) !== i);
  expect(doppi).toEqual(['pes-pav-lavori-elettrici']); // l'unico slug con due chiavi, per scelta documentata in courseFamilies.js
});

test('slug fissi: ritoccare il titolo di una famiglia non cambia il suo URL, la build fallisce con un errore chiaro @rapido', () => {
  const ritoccati = JSON.parse(JSON.stringify(coursesData));
  for (const c of ritoccati) if (/lavori in quota/i.test(c.title)) c.title = c.title.replace(/lavori in quota/i, 'Lavori in quota e altezza');
  expect(() => buildCourseFamilies(ritoccati, {}, { quiet: true })).toThrow(/Nessuno slug fissato per la famiglia "Lavori in quota e altezza"/);
});

test('slug fissi: gli URL storici ASACOM e carriponti non dipendono dal titolo @rapido', () => {
  const slug = famiglie().map((f) => f.slug);
  expect(slug).toContain('asacom-assistente-alla-comunicazione');
  expect(slug).toContain('addetti-alla-conduzione-di-carriponti-pensile-cabina');
  expect(slug).not.toContain('asacom-assistente-specialistico-all-autonomia-e-alla-comunicazione');
});

test('slug fissi: ogni scheda famiglia ha il suo indirizzo in urls.json @rapido', () => {
  const mancanti = famiglie().map((f) => `/corsi/${f.slug}`).filter((u) => !urls.includes(u));
  expect(mancanti).toEqual([]);
});

test('slug fissi: titolo ritoccato + chiave spostata nella mappa = stesso URL, stesse varianti @rapido', () => {
  // Si carica una copia in memoria di courseFamilies.js con la chiave della mappa spostata sul nuovo titolo: è l'operazione che
  // il messaggio d'errore chiede a chi ritocca un titolo. Il file su disco non viene toccato.
  const file = path.join(import.meta.dirname, '..', '..', 'data', 'courseFamilies.js');
  const modificato = fs.readFileSync(file, 'utf8').replace(/^(\s*)'lavori-in-quota': /m, "$1'lavori-in-quota-e-altezza': ");
  expect(modificato).not.toBe(fs.readFileSync(file, 'utf8'));
  const m = new Module(file);
  m.filename = file;
  m.paths = Module._nodeModulePaths(path.dirname(file));
  m._compile(modificato, file);

  const ritoccati = JSON.parse(JSON.stringify(coursesData));
  for (const c of ritoccati) if (/lavori in quota/i.test(c.title)) c.title = c.title.replace(/lavori in quota/i, 'Lavori in quota e altezza');
  const prima = famiglie().find((f) => f.slug === 'lavori-in-quota');
  const dopo = m.exports.buildCourseFamilies(ritoccati, {}, { quiet: true }).find((f) => f.titolo.startsWith('Lavori in quota e altezza'));
  expect(dopo.slug).toBe('lavori-in-quota');
  expect(dopo.id).toBe('lavori-in-quota');
  expect(dopo.varianti.map((v) => v.slug)).toEqual(prima.varianti.map((v) => v.slug));
});

// Compatibilità con WordPress durante la pubblicazione: il titolo del corso elettrico in WordPress cambia DOPO il deploy del codice. Il sito deve
// compilare (e dare lo stesso indirizzo e le stesse due varianti) con il titolo VECCHIO e con quello NUOVO, e lo stesso vale se si torna indietro.
test('slug fissi: corso elettrico con titolo WordPress vecchio e nuovo = stesso URL, stesse varianti @rapido', () => {
  const con = (titolo) => {
    const copia = JSON.parse(JSON.stringify(coursesData));
    for (const c of copia) if (c.slug === 'pes-pav-lavori-elettrici-sotto-tensione') c.title = titolo;
    const fam = buildCourseFamilies(copia, {}, { quiet: true }).find((f) => f.slug === 'pes-pav-lavori-elettrici');
    return { slug: fam.slug, titolo: fam.titolo, varianti: fam.varianti.map((v) => v.slug) };
  };
  const vecchio = con('PES/PAV lavori elettrici sotto tensione');
  const nuovo = con('PES/PAV/PEI lavori elettrici sotto tensione');
  expect(vecchio.titolo).toBe('PES/PAV lavori elettrici');
  expect(nuovo.titolo).toBe('PES/PAV/PEI lavori elettrici');
  expect(vecchio.slug).toBe('pes-pav-lavori-elettrici');
  expect(nuovo.slug).toBe(vecchio.slug);
  expect(nuovo.varianti).toEqual(vecchio.varianti);
  expect(nuovo.varianti).toEqual(['pes-pav-lavori-elettrici-sotto-tensione', 'pes-pav-lavori-elettrici-in-prossimita']);
});
