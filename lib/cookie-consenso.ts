// Consenso ai cookie per categoria: lettura, salvataggio, scadenza, revoca.
// Sta in localStorage come cookie tecnico di preferenza ("cookie-consent"), in formato JSON.
// Nessun componente React qui: lo usano il banner, Google Analytics, la mappa e il pulsante «Gestisci preferenze cookie».

export const COOKIE_CONSENT_KEY = 'cookie-consent';

/** Da aumentare ogni volta che cambia la Privacy e Cookie Policy: chi aveva scelto con una versione vecchia rivede la finestra. */
export const VERSIONE_POLICY = 1;

/** Dopo quanti mesi la scelta scade e la finestra si ripropone (indicazione del Garante: non prima di 6 mesi). */
export const MESI_VALIDITA = 6;

/** Evento sulla window a ogni cambio: `detail` è il consenso nuovo (null = nessuna scelta). */
export const EVENTO_CONSENSO = 'cookie-consent-change';
/** Evento che chiede al banner di aprire il pannello delle preferenze (lo lancia «Gestisci preferenze cookie»). */
export const EVENTO_APRI_PREFERENZE = 'cookie-apri-preferenze';

/** ID della proprietà Google Analytics 4: serve qui per cancellare i suoi cookie. È pubblico, non è un segreto. */
export const GA_ID = 'G-NSW74E2HE9';

export type Consenso = {
  stats: boolean;
  embeds: boolean;
  /** Nessuno strumento di marketing/profilazione è attivo sul sito: resta sempre false e non compare nel pannello. */
  marketing: boolean;
  /** Data della scelta, ISO 8601. */
  date: string;
  version: number;
};

type Scelta = Pick<Consenso, 'stats' | 'embeds'>;

function crea({ stats, embeds }: Scelta): Consenso {
  return { stats, embeds, marketing: false, date: new Date().toISOString(), version: VERSIONE_POLICY };
}

function scaduto(c: Consenso): boolean {
  const data = new Date(c.date);
  if (Number.isNaN(data.getTime())) return true;
  const limite = new Date(data);
  limite.setMonth(limite.getMonth() + MESI_VALIDITA);
  return Date.now() >= limite.getTime();
}

function scrivi(c: Consenso) {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(c));
  } catch {
    // localStorage non disponibile (es. modalità privata restrittiva): la scelta vale solo per questa pagina.
  }
}

/**
 * Legge la scelta salvata. Restituisce null se manca, è scaduta (6 mesi), è di una versione vecchia della policy
 * o non è leggibile: in tutti questi casi la finestra va riproposta.
 * Migra i vecchi valori: 'accepted' → tutte le categorie esistenti accettate, 'rejected' → tutte rifiutate
 * (la data di migrazione è oggi, quindi i 6 mesi partono da ora).
 */
export function leggiConsenso(): Consenso | null {
  if (typeof window === 'undefined') return null;
  let grezzo: string | null = null;
  try {
    grezzo = window.localStorage.getItem(COOKIE_CONSENT_KEY);
  } catch {
    return null;
  }
  if (!grezzo) return null;
  if (grezzo === 'accepted' || grezzo === 'rejected') {
    const migrato = crea({ stats: grezzo === 'accepted', embeds: grezzo === 'accepted' });
    scrivi(migrato);
    return migrato;
  }
  try {
    const c = JSON.parse(grezzo);
    if (!c || typeof c.stats !== 'boolean' || typeof c.embeds !== 'boolean' || c.version !== VERSIONE_POLICY) return null;
    const consenso: Consenso = { stats: c.stats, embeds: c.embeds, marketing: false, date: String(c.date), version: c.version };
    return scaduto(consenso) ? null : consenso;
  } catch {
    return null;
  }
}

/** Cancella i cookie di Google Analytics (_ga e _ga_<ID>), sul dominio e sul dominio padre. */
export function cancellaCookieAnalytics() {
  const nomi = ['_ga', `_ga_${GA_ID.replace(/^G-/, '')}`];
  const host = window.location.hostname;
  const padre = host.replace(/^www\./, '');
  const domini = ['', `; domain=${host}`, `; domain=.${padre}`];
  document.cookie
    .split(';')
    .map((c) => c.split('=')[0].trim())
    .filter((n) => nomi.includes(n) || /^_ga(_|$)/.test(n))
    .forEach((n) => domini.forEach((d) => { document.cookie = `${n}=; path=/; max-age=0${d}`; }));
}

/** Salva la scelta, avvisa il resto della pagina e, se le statistiche sono spente, cancella i cookie di Google Analytics. */
export function salvaConsenso(scelta: Scelta): Consenso {
  const consenso = crea(scelta);
  scrivi(consenso);
  if (!consenso.stats) cancellaCookieAnalytics();
  window.dispatchEvent(new CustomEvent<Consenso | null>(EVENTO_CONSENSO, { detail: consenso }));
  return consenso;
}

/** Chiede al banner di aprire il pannello delle preferenze. */
export function apriPreferenzeCookie() {
  window.dispatchEvent(new CustomEvent(EVENTO_APRI_PREFERENZE));
}
