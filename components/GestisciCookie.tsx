import { COOKIE_CONSENT_KEY } from './CookieConsent';

/** Revoca o cambio del consenso: cancella la scelta salvata e i cookie di Google Analytics, poi ricarica (il banner ricompare). */
export default function GestisciCookie() {
  const azzera = () => {
    try { window.localStorage.removeItem(COOKIE_CONSENT_KEY); } catch { /* memoria non disponibile: non c'è nulla da cancellare */ }
    const domini = ['', `; domain=.${window.location.hostname.replace(/^www\./, '')}`];
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga(_|$)/.test(n)).forEach((n) => {
      domini.forEach((d) => { document.cookie = `${n}=; path=/; max-age=0${d}`; });
    });
    window.location.reload();
  };
  return (
    <button type="button" className="btn btn-outline btn-md" onClick={azzera}>
      Gestisci preferenze cookie
    </button>
  );
}
