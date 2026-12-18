import { PAGINE } from '../data/pagine';
import { isWpEnabled, wpGet } from './wp';
import { paragrafi, unisci } from './testi-pagina';
import type { ImmagineTesto, LinkTesto, Testi, Valore } from './testi-pagina';

/**
 * Testi delle pagine (hero, intro, sezioni di sole parole, CTA finale, SEO) dalla pagina WordPress con lo stesso
 * percorso (`/aletheia/v1/page?path=formazione/ecm`), con ripiego campo per campo sui valori locali di
 * `data/pagine.js`. Layout, stili e ordine delle sezioni restano nel codice: da WP cambiano solo le parole.
 * SOLO lato server (getStaticProps).
 *
 * Tipi di valore (dedotti dal valore locale):
 *  - stringa            → campo testo (nel titolo `*parola*` = parola evidenziata, vedi components/HeroTitle)
 *  - array di stringhe  → paragrafi (campo wysiwyg: un <p> per voce)
 *  - { label, href }    → campo link ACF ({ title, url })
 *  - { src, alt }       → campo immagine ACF (formato array: { url, alt }); l'alt di WordPress, se c'è, sostituisce
 *                         quello locale. Il valore locale è l'URL di ripiego (anche esterno o di `public/`).
 *  Elenchi in un campo testo semplice (es. `numeri`: una riga `Valore|Suffisso|Etichetta` per voce): array di stringhe
 *  come i paragrafi; `paragrafi()` li legge anche senza `<p>` (una voce per riga).
 */

export type { LinkTesto, ImmagineTesto, Valore, Testi };
export type Seo = { titolo: string; descrizione: string; ogImage: string; noindex: boolean };
/** `contenuto` = corpo della pagina WP (editor), HTML già filtrato da WordPress; vuoto se la pagina non ne ha. */
/** `id` = pagina di WordPress da cui arrivano i testi (assente con i soli testi del codice): serve all'anteprima nell'editor. */
export type Pagina = { testi: Testi; seo: Seo; contenuto: string; id?: number };

export { paragrafi };

const SEO_VUOTO: Seo = { titolo: '', descrizione: '', ogImage: '', noindex: false };

const MEMO_TTL_MS = 5000;
const memo = new Map<string, { at: number; value: Promise<Pagina> }>();

async function load(path: string): Promise<Pagina> {
  const local = ((PAGINE as Record<string, Testi>)[path] ?? {}) as Testi;
  if (!isWpEnabled('pagine')) return { testi: local, seo: SEO_VUOTO, contenuto: '' };
  try {
    // La home è la pagina con percorso vuoto (`path=`), non "home"
    const query = path === 'home' ? '' : path;
    const p = await wpGet<{ id?: number; content?: string; acf?: Record<string, unknown> | unknown[] }>(`/aletheia/v1/page?path=${encodeURIComponent(query)}`);
    const acf = p.acf && !Array.isArray(p.acf) ? p.acf : {};
    const og = acf.seo_og_image as { url?: string } | null | undefined;
    return {
      ...(p.id ? { id: p.id } : {}),
      testi: unisci(local, acf),
      contenuto: typeof p.content === 'string' ? p.content.trim() : '',
      seo: {
        titolo: typeof acf.seo_titolo === 'string' ? acf.seo_titolo.trim() : '',
        descrizione: typeof acf.seo_descrizione === 'string' ? acf.seo_descrizione.trim() : '',
        ogImage: og?.url ?? '',
        noindex: acf.seo_noindex === true,
      },
    };
  } catch (err) {
    console.warn(`[wp] pagina "${path}" non disponibile da WordPress, uso i testi locali: ${(err as Error).message}`);
    return { testi: local, seo: SEO_VUOTO, contenuto: '' };
  }
}

/** Testi e SEO della pagina `path` (es. `formazione/ecm`): WordPress se disponibile, altrimenti i valori locali. */
export function getPagina(path: string): Promise<Pagina> {
  const hit = memo.get(path);
  if (hit && Date.now() - hit.at <= MEMO_TTL_MS) return hit.value;
  const value = load(path);
  memo.set(path, { at: Date.now(), value });
  return value;
}
