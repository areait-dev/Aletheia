import { isWpEnabled, wpGet } from './wp';
import { testiDaAcf } from './testi-scheda';
import type { TestiScheda } from './testi-scheda';

/** Testi della scheda scritti in WordPress, per slug di variante. SOLO lato server. Senza WordPress (o se non risponde): {}. */
export async function getTestiCorsi(slugs: string[]): Promise<Record<string, { id: number; testi: TestiScheda }>> {
  if (!isWpEnabled('corsi') || slugs.length === 0) return {};
  try {
    const posts = await wpGet<{ id: number; slug: string; acf?: Record<string, unknown> | unknown[] }[]>(
      `/wp/v2/corso?slug=${slugs.map(encodeURIComponent).join(',')}&per_page=100&_fields=id,slug,acf`,
    );
    return Object.fromEntries(posts.map((p) => [p.slug, { id: p.id, testi: testiDaAcf(Array.isArray(p.acf) ? null : p.acf) }]));
  } catch (err) {
    console.warn(`[wp] testi dei corsi non disponibili, uso quelli locali: ${(err as Error).message}`);
    return {};
  }
}
