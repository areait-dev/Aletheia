/**
 * Unione tra i testi di una pagina e i campi di WordPress. Senza dipendenze dal server: la usano `lib/wp-pagine.ts`
 * (pagina pubblicata) e l'anteprima nell'editor (valori non ancora salvati, `pages/_app.js`).
 */
import { decodeEntities, htmlToText } from './wp';

export type LinkTesto = { label: string; href: string };
export type ImmagineTesto = { src: string; alt: string };
export type Valore = string | string[] | LinkTesto | ImmagineTesto;
export type Testi = Record<string, Valore>;
/** Paragrafi di un campo wysiwyg: un elemento per `<p>`; senza `<p>`, per riga. */
export function paragrafi(html: string): string[] {
  const out: string[] = [];
  const re = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) out.push(htmlToText(m[1]));
  if (out.length === 0) html.split(/\r?\n/).forEach((l) => out.push(htmlToText(l)));
  return out.filter(Boolean);
}

export function unisci(local: Testi, acf: Record<string, unknown>): Testi {
  const out: Testi = {};
  for (const [key, def] of Object.entries(local)) {
    const v = acf[key];
    if (Array.isArray(def)) {
      const p = typeof v === 'string' ? paragrafi(v) : [];
      out[key] = p.length > 0 ? p : def;
    } else if (typeof def === 'object' && 'src' in def) {
      // Immagine: ACF restituisce { url, alt, ... } (o false/'' se il campo è vuoto → resta quella locale)
      const i = v && typeof v === 'object' ? (v as { url?: unknown; alt?: unknown }) : null;
      out[key] = i && typeof i.url === 'string' && i.url ? { src: i.url, alt: typeof i.alt === 'string' && i.alt.trim() ? decodeEntities(i.alt.trim()) : def.alt } : def;
    } else if (typeof def === 'object') {
      const l = v && typeof v === 'object' ? (v as { title?: unknown; url?: unknown }) : null;
      out[key] = l && typeof l.url === 'string' && l.url ? { label: typeof l.title === 'string' && l.title ? decodeEntities(l.title) : (def as LinkTesto).label, href: l.url } : def;
    } else {
      out[key] = typeof v === 'string' && v.trim() ? v.trim() : def;
    }
  }
  return out;
}
