// Webhook di rigenerazione (/api/revalidate) e plugin WordPress che lo chiama. Nessuna rete: la rigenerazione è simulata, i dati sono quelli locali.
// Caso di partenza (22 dic 2026): salvando i testi dei corsi su WordPress le schede del corso elettrico e dei carriponti non si sono aggiornate.
import { test, expect } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SEGRETO = 'segreto-di-prova-lungo-0123456789';
// Quello che il plugin manda salvando un corso: i percorsi di elenco e, in coda o in testa, /corsi/<slug del post> (qui in testa, come dopo la correzione).
const ELENCHI = ['/', '/corsi', '/calendario-corsi', '/formazione/obbligatoria', '/formazione/professionale-specialistica', '/formazione/regionale', '/formazione/regionale-fse', '/formazione/ecm'];

async function chiama(body, { rifiuta = {} } = {}) {
  const modulo = await import('../../pages/api/revalidate.js');
  const handler = typeof modulo.default === 'function' ? modulo.default : modulo.default.default; // interoperabilità ESM/CJS del trasformatore dei test
  const chiamate = [];
  const res = {
    code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; },
    // rifiuta: { '/percorso': n } = quante volte la rigenerazione di quel percorso fallisce prima di riuscire
    revalidate: async (p) => { chiamate.push(p); if ((rifiuta[p] ?? 0) > 0) { rifiuta[p]--; throw new Error('pagina occupata'); } },
  };
  await handler({ method: 'POST', headers: { 'x-aletheia-secret': SEGRETO }, body }, res);
  return { codice: res.code, corpo: res.body, chiamate };
}

test.describe('webhook di rigenerazione', () => {
  let segreto, attese;
  test.beforeEach(() => { segreto = process.env.WP_SHARED_SECRET; attese = process.env.REVALIDATE_ATTESE_MS; process.env.WP_SHARED_SECRET = SEGRETO; process.env.REVALIDATE_ATTESE_MS = '0,0'; });
  test.afterEach(() => {
    if (segreto === undefined) delete process.env.WP_SHARED_SECRET; else process.env.WP_SHARED_SECRET = segreto;
    if (attese === undefined) delete process.env.REVALIDATE_ATTESE_MS; else process.env.REVALIDATE_ATTESE_MS = attese;
  });

  for (const [post, famiglia] of [
    ['pes-pav-lavori-elettrici-sotto-tensione', 'pes-pav-lavori-elettrici'],
    ['addetti-conduzione-carriponti-pensile-cabina', 'addetti-alla-conduzione-di-carriponti-pensile-cabina'],
    ['aggiornamento-conduzione-carriponti-pensile-cabina', 'addetti-alla-conduzione-di-carriponti-pensile-cabina'],
    ['formazione-dei-lavoratori-parte-generale', 'formazione-dei-lavoratori'],
  ]) {
    test(`salvando il corso «${post}» si rigenera per prima la scheda di famiglia «/corsi/${famiglia}», poi gli elenchi @rapido`, async () => {
      const r = await chiama({ paths: [`/corsi/${post}`, ...ELENCHI] });
      expect(r.codice).toBe(200);
      expect(r.chiamate[0], 'la scheda del corso è la prima ad essere rigenerata').toBe(`/corsi/${famiglia}`);
      expect(r.chiamate, 'il percorso della variante non esiste come pagina: non va rigenerato').not.toContain(`/corsi/${post}`);
      for (const e of ELENCHI) expect(r.chiamate, e).toContain(e);
      expect(r.corpo.failed).toEqual([]);
      expect(r.corpo.revalidated).toEqual(expect.arrayContaining([`/corsi/${famiglia}`, ...ELENCHI]));
    });
  }

  test('la scheda è la prima anche se il plugin la manda in fondo all\'elenco (ordine del plugin precedente) @rapido', async () => {
    const r = await chiama({ paths: [...ELENCHI, '/corsi/pes-pav-lavori-elettrici-sotto-tensione'] });
    expect(r.chiamate[0]).toBe('/corsi/pes-pav-lavori-elettrici');
  });

  test('se la rigenerazione della scheda fallisce, si riprova e l\'esito lo dice @rapido', async () => {
    const r = await chiama({ paths: ['/corsi/pes-pav-lavori-elettrici-sotto-tensione', ...ELENCHI] }, { rifiuta: { '/corsi/pes-pav-lavori-elettrici': 1 } });
    expect(r.codice).toBe(200);
    expect(r.chiamate.filter((p) => p === '/corsi/pes-pav-lavori-elettrici')).toHaveLength(2);
    expect(r.corpo.failed, 'riuscita al secondo tentativo: nessun fallimento').toEqual([]);
    expect(r.corpo.revalidated).toContain('/corsi/pes-pav-lavori-elettrici');
    expect(r.corpo.retried).toEqual({ '/corsi/pes-pav-lavori-elettrici': 2 });
  });

  test('se la rigenerazione continua a fallire, il percorso resta tra i falliti dopo i tentativi previsti @rapido', async () => {
    const r = await chiama({ paths: ['/corsi/pes-pav-lavori-elettrici-sotto-tensione', '/corsi'] }, { rifiuta: { '/corsi/pes-pav-lavori-elettrici': 99 } });
    expect(r.codice).toBe(200);
    expect(r.chiamate.filter((p) => p === '/corsi/pes-pav-lavori-elettrici')).toHaveLength(3); // 1 + 2 nuovi tentativi
    expect(r.corpo.failed.map((f) => f.path)).toEqual(['/corsi/pes-pav-lavori-elettrici']);
    expect(r.corpo.failed[0].error).toContain('pagina occupata');
    expect(r.corpo.revalidated).toContain('/corsi');
  });

  test('senza nuovi tentativi (nessuna attesa configurata) il comportamento è quello di prima @rapido', async () => {
    process.env.REVALIDATE_ATTESE_MS = '';
    const r = await chiama({ paths: ['/corsi/pes-pav-lavori-elettrici-sotto-tensione'] }, { rifiuta: { '/corsi/pes-pav-lavori-elettrici': 1 } });
    expect(r.chiamate).toEqual(['/corsi/pes-pav-lavori-elettrici']);
    expect(r.corpo.failed).toHaveLength(1);
  });
});

// Plugin WordPress: la sintassi si controlla con php -l se PHP c'è; la logica della coda con un piccolo programma di prova che finge le funzioni di WordPress.
const PLUGIN = path.resolve(import.meta.dirname, '..', '..', 'wordpress', 'aletheia-headless', 'inc', 'revalidate.php');
const php = spawnSync('php', ['-v'], { encoding: 'utf8' });
test.describe('plugin WordPress (inc/revalidate.php)', () => {
  test.skip(php.status !== 0, 'PHP non installato su questo computer');

  test('la sintassi è valida @rapido', () => {
    expect(execFileSync('php', ['-l', PLUGIN], { encoding: 'utf8' })).toContain('No syntax errors');
  });

  test('un salvataggio che fa scattare due hook manda UNA chiamata con la pagina del corso per prima, e riprova se il sito non risponde 200 @rapido', () => {
    const prova = path.resolve(import.meta.dirname, 'plugin-revalidate-prova.php');
    const out = execFileSync('php', [prova, PLUGIN], { encoding: 'utf8' });
    expect(JSON.parse(out)).toEqual({ ok: true });
  });
});
