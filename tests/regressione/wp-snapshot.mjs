// WordPress FINTO a dati fissi per i test: tests/riferimenti/wp-snapshot-reale.json, risposte pubbliche di WordPress
// registrate il 22 dic 2026 dopo la pubblicazione dei testi dei corsi, senza modifiche.
// Così news, corsi e pagine dei test non cambiano a ogni modifica di WordPress. Per aggiornarli: tests/README.md.
import fs from 'node:fs';
import path from 'node:path';

const radice = path.resolve(import.meta.dirname, '..', '..');
export const FILE_SNAPSHOT = path.join(radice, 'tests', 'riferimenti', 'wp-snapshot-reale.json');
export const PORTA_WP_FINTO = process.env.PORTA_WP_FINTO || '4020';
export const URL_WP_FINTO = `http://127.0.0.1:${PORTA_WP_FINTO}`;
export const usaSnapshot = () => fs.existsSync(FILE_SNAPSHOT) && process.env.WP_SNAPSHOT !== '0';
/** Comando che avvia il WordPress finto in sola riproduzione. */
export const comandoWpFinto = () => `node scripts/wp-finto.mjs --porta ${PORTA_WP_FINTO} --snapshot "${FILE_SNAPSHOT}"`;
// Indirizzo usato da Playwright per capire che il finto è pronto (deve esistere nello snapshot).
export const URL_PRONTO = `${URL_WP_FINTO}/wp-json/aletheia/v1/options`;
