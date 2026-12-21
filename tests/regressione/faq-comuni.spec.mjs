// FAQ comuni nel codice (lib/faq-comuni.ts): si aggiungono dopo l'unione con WordPress, senza duplicati, solo alla famiglia che le prevede.
// Le prove sulla pagina vera (con e senza i testi di WordPress) sono in schede-contenuti-attesi.spec.mjs.
import { test, expect } from '@playwright/test';
import { conFaqComuni, FAQ_COMUNI } from '../../lib/faq-comuni.ts';
import { unisciTesti } from '../../lib/testi-scheda.ts';

const COMUNI = FAQ_COMUNI['formazione-dei-lavoratori'];
const locale = { descrizione: 'x', faq: [{ domanda: 'Quanto dura?', risposta: '4 ore' }] };

test('FAQ comuni: dopo le FAQ proprie, nell\'ordine del codice @rapido', () => {
  const r = conFaqComuni('formazione-dei-lavoratori', locale);
  expect(r.faq.map((f) => f.domanda)).toEqual(['Quanto dura?', ...COMUNI.map((f) => f.domanda)]);
  expect(COMUNI).toHaveLength(4);
});

test('FAQ comuni: sopravvivono a un testo_faq di WordPress che sostituisce l\'elenco @rapido', () => {
  const wp = { faq: [{ domanda: 'Domanda solo di WordPress', risposta: 'r' }] };
  const unito = unisciTesti(locale, wp);
  expect(unito.faq).toHaveLength(1); // l'unione sostituisce l'elenco: le comuni non ci sono ancora
  expect(conFaqComuni('formazione-dei-lavoratori', unito).faq.map((f) => f.domanda)).toEqual(['Domanda solo di WordPress', ...COMUNI.map((f) => f.domanda)]);
});

test('FAQ comuni: nessun duplicato se WordPress ha già la stessa domanda (maiuscole, spazi, apostrofi) @rapido', () => {
  const gia = { faq: [{ domanda: `  ${COMUNI[1].domanda.toUpperCase().replace(/'/g, '’')}  `, risposta: 'versione di WordPress' }] };
  const r = conFaqComuni('formazione-dei-lavoratori', gia);
  expect(r.faq).toHaveLength(1 + 3);
  expect(r.faq[0].risposta).toBe('versione di WordPress'); // resta quella di WordPress
  // idempotente: applicarla due volte non aggiunge nulla
  expect(conFaqComuni('formazione-dei-lavoratori', r).faq).toHaveLength(4);
});

test('FAQ comuni: nessun effetto sulle altre famiglie, su contenuti vuoti o senza FAQ @rapido', () => {
  expect(conFaqComuni('formazione-del-preposto', locale)).toBe(locale);
  expect(conFaqComuni('formazione-dei-lavoratori', null)).toBeNull();
  expect(conFaqComuni('formazione-dei-lavoratori', { descrizione: 'senza faq' }).faq).toHaveLength(4);
});
