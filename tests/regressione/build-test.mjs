// Build di produzione per i test di regressione: cartella separata (.next-test) e data "di oggi" congelata,
// così il sito costruito è riproducibile (sezione "Corsi in partenza" della home).
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { OFFERTE_DI_PROVA } from './offerte-di-prova.mjs';
import { usaSnapshot, comandoWpFinto, URL_WP_FINTO, URL_PRONTO } from './wp-snapshot.mjs';

const radice = path.resolve(import.meta.dirname, '..', '..');
// Dati di WordPress: lo snapshot fisso (vedi wp-snapshot.mjs), servito da un WordPress finto avviato solo per la durata della build.
let finto;
if (usaSnapshot()) {
  finto = spawn(process.execPath, comandoWpFinto().split(' ').slice(1).map((a) => a.replace(/^"|"$/g, '')), { cwd: radice, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(URL_PRONTO)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
}
const r = spawnSync(process.execPath, [path.join(radice, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build', '--webpack'], {
  cwd: radice,
  stdio: 'inherit',
  env: { ...process.env, ...(finto ? { WP_URL: URL_WP_FINTO } : {}), NEXT_DIST_DIR: '.next-test', CALENDARIO_FONTE: 'locale', DATA_FISSA_TEST: process.env.DATA_FISSA_TEST || '2026-08-10', JOBS_API_URL: process.env.JOBS_API_URL || OFFERTE_DI_PROVA },
});
finto?.kill();
process.exit(r.status ?? 1);
