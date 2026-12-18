/**
 * Testi della scheda corso modificabili da WordPress (campi ACF `testo_*` del CPT `corso`, uno per variante).
 * Funzioni pure, usate dal server, dall'anteprima live nel browser e dalla migrazione.
 * Un campo vuoto in WordPress = resta il testo di data/content/.
 */

export type ModuloScheda = { titolo: string; durataOre?: number; durataOreTeoria?: number; durataOrePratica?: number; argomenti?: string[] };
export type TestiScheda = {
  descrizione?: string;
  aChiERivolto?: string[];
  cosaImparerai?: string[];
  faq?: { domanda: string; risposta: string }[];
  moduli?: ModuloScheda[];
  durataOre?: number;
  modalita?: string[];
  validita?: string;
  attestato?: string;
  partecipantiMax?: number;
};

type Acf = Record<string, unknown>;

const testo = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : '');
const righe = (v: unknown) => testo(v).split('\n').map((r) => r.trim()).filter(Boolean);
const numero = (v: unknown) => {
  const s = String(v ?? '').trim().replace(',', '.');
  const n = Number(s);
  return s !== '' && Number.isFinite(n) ? n : undefined;
};

/** "D: domanda" / "R: risposta" (la risposta può andare a capo). */
function leggiFaq(v: unknown): { domanda: string; risposta: string }[] {
  const out: { domanda: string; risposta: string }[] = [];
  let campo: 'domanda' | 'risposta' | null = null;
  for (const riga of testo(v).split('\n')) {
    const m = /^\s*([DR]):\s?(.*)$/.exec(riga);
    if (m && m[1] === 'D') {
      out.push({ domanda: m[2], risposta: '' });
      campo = 'domanda';
    } else if (m && out.length) {
      out[out.length - 1].risposta = m[2];
      campo = 'risposta';
    } else if (campo) out[out.length - 1][campo] += `\n${riga}`;
  }
  return out.map((f) => ({ domanda: f.domanda.trim(), risposta: f.risposta.trim() })).filter((f) => f.domanda && f.risposta);
}

/** "# Titolo", poi facoltativi "ore: 4" (oppure "teoria: 2" e "pratica: 1") e gli argomenti, una riga "- …" ciascuno. */
function leggiModuli(v: unknown): ModuloScheda[] {
  const out: ModuloScheda[] = [];
  for (const riga of righe(v)) {
    if (riga.startsWith('#')) {
      out.push({ titolo: riga.replace(/^#+\s*/, '') });
      continue;
    }
    const m = out[out.length - 1];
    if (!m) continue;
    const durata = /^(ore|teoria|pratica)\s*:\s*(.+)$/i.exec(riga);
    if (durata) {
      const chiave = ({ ore: 'durataOre', teoria: 'durataOreTeoria', pratica: 'durataOrePratica' } as const)[durata[1].toLowerCase() as 'ore' | 'teoria' | 'pratica'];
      const n = numero(durata[2]);
      if (n !== undefined) m[chiave] = n;
    } else (m.argomenti ??= []).push(riga.replace(/^-\s*/, ''));
  }
  return out;
}

export function testiDaAcf(acf: Acf | null | undefined): TestiScheda {
  if (!acf) return {};
  const t: TestiScheda = {
    descrizione: testo(acf.testo_descrizione),
    aChiERivolto: righe(acf.testo_destinatari),
    cosaImparerai: righe(acf.testo_impari),
    faq: leggiFaq(acf.testo_faq),
    moduli: leggiModuli(acf.testo_moduli),
    durataOre: numero(acf.testo_durata_ore),
    modalita: righe(acf.testo_modalita),
    validita: testo(acf.testo_validita),
    attestato: testo(acf.testo_attestato),
    partecipantiMax: numero(acf.testo_partecipanti),
  };
  // Solo ciò che è compilato.
  return Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))) as TestiScheda;
}

/** Percorso inverso, per la migrazione: dal contenuto di data/content/ ai campi ACF. */
export function acfDaContenuto(c: Acf): Record<string, string> {
  const elenco = (v: unknown) => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '');
  const moduli = ((c.moduli as ModuloScheda[] | undefined) ?? [])
    .map((m) =>
      [
        `# ${m.titolo}`,
        ...(m.durataOre !== undefined ? [`ore: ${m.durataOre}`] : []),
        ...(m.durataOreTeoria !== undefined ? [`teoria: ${m.durataOreTeoria}`] : []),
        ...(m.durataOrePratica !== undefined ? [`pratica: ${m.durataOrePratica}`] : []),
        ...(m.argomenti ?? []).map((a) => `- ${a}`),
      ].join('\n'),
    )
    .join('\n\n');
  const faq = ((c.faq as { domanda: string; risposta: string }[] | undefined) ?? []).map((f) => `D: ${f.domanda}\nR: ${f.risposta}`).join('\n\n');
  return {
    testo_descrizione: testo(c.descrizione),
    testo_destinatari: elenco(c.aChiERivolto),
    testo_impari: elenco(c.cosaImparerai),
    testo_faq: faq,
    testo_moduli: moduli,
    testo_durata_ore: c.durataOre !== undefined ? String(c.durataOre) : '',
    testo_modalita: elenco(c.modalita),
    testo_validita: testo(c.validita),
    testo_attestato: testo(c.attestato),
    testo_partecipanti: c.partecipantiMax !== undefined ? String(c.partecipantiMax) : '',
  };
}

/** Contenuto locale con sopra i campi compilati in WordPress; null se non c'è né l'uno né l'altro. */
export function unisciTesti<T extends Acf>(locale: T | null | undefined, wp: TestiScheda | null | undefined): T | null {
  if (!wp || Object.keys(wp).length === 0) return locale ?? null;
  return { ...(locale ?? {}), ...wp } as unknown as T;
}
