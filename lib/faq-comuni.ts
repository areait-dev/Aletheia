// FAQ che stanno nel CODICE e si aggiungono sempre alle FAQ della scheda, comunque arrivino (data/content/ o campo testo_faq di WordPress).
// Non si scrivono in testo_faq: lì stanno solo le FAQ proprie della scheda. Si aggiungono DOPO l'unione con WordPress (unisciTesti) e senza duplicati
// (stessa domanda, ignorando maiuscole, spazi e apostrofi), così se un giorno la stessa FAQ viene scritta anche in WordPress non compare due volte.
import FAQ_ART_36_37 from '../data/content/faq-art-36-37';

export type Faq = { domanda: string; risposta: string };

/** Chiave = id della famiglia (slug della scheda). */
export const FAQ_COMUNI: Record<string, Faq[]> = {
  'formazione-dei-lavoratori': FAQ_ART_36_37 as Faq[],
};

const chiave = (d: string) => d.toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();

export function conFaqComuni<T extends { faq?: Faq[] } | null | undefined>(famigliaId: string, contenuto: T, comuni: Record<string, Faq[]> = FAQ_COMUNI): T {
  const extra = comuni[famigliaId];
  if (!contenuto || !extra?.length) return contenuto;
  const proprie = contenuto.faq ?? [];
  const viste = new Set(proprie.map((f) => chiave(f.domanda)));
  const nuove = extra.filter((f) => !viste.has(chiave(f.domanda)));
  return nuove.length ? { ...contenuto, faq: [...proprie, ...nuove] } : contenuto;
}
