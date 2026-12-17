import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/router';
import CookiePreferenze from './CookiePreferenze';
import { EVENTO_APRI_PREFERENZE, leggiConsenso, salvaConsenso } from '../lib/cookie-consenso';

type Stato = 'chiuso' | 'banner' | 'preferenze';

const FOCALIZZABILI = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Finestra di scelta dei cookie (modello WAI-ARIA «Modal Dialog»), a scelta obbligatoria ma NON cookie wall:
 * «Rifiuta», la X ed Esc chiudono la finestra e danno accesso completo al sito con i soli cookie tecnici.
 * - Alla prima visita (o dopo 6 mesi / cambio di versione della policy) si apre da sola; il resto della pagina è inerte.
 * - Su /privacy-cookie il primo avviso è una barra in basso NON modale, così la policy resta leggibile.
 * - «Gestisci preferenze cookie» (privacy e piè di pagina) la riapre sul pannello per categorie.
 * La scelta sta in lib/cookie-consenso.ts; chi dipende da essa (Google Analytics, mappa) ascolta l'evento che ne segue.
 */
export default function CookieConsent() {
  const { pathname } = useRouter();
  const [stato, setStato] = useState<Stato>('chiuso');
  const [haScelta, setHaScelta] = useState(false);
  const [stats, setStats] = useState(false);
  const [embeds, setEmbeds] = useState(false);
  const [montato, setMontato] = useState(false);
  const finestra = useRef<HTMLDivElement>(null);
  const chiamante = useRef<HTMLElement | null>(null);

  // Modale = il resto della pagina è inerte. Fa eccezione il solo primo avviso su /privacy-cookie.
  const modale = stato === 'preferenze' || (stato === 'banner' && pathname !== '/privacy-cookie');

  useEffect(() => {
    setMontato(true);
    if (!leggiConsenso()) setStato('banner');
  }, []);

  // Apertura del pannello da «Gestisci preferenze cookie»: parte dai valori salvati (o da tutto spento).
  useEffect(() => {
    const apri = () => {
      const c = leggiConsenso();
      chiamante.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      setHaScelta(!!c);
      setStats(!!c?.stats);
      setEmbeds(!!c?.embeds);
      setStato('preferenze');
    };
    window.addEventListener(EVENTO_APRI_PREFERENZE, apri);
    return () => window.removeEventListener(EVENTO_APRI_PREFERENZE, apri);
  }, []);

  const chiudi = useCallback(() => {
    setStato('chiuso');
    const el = chiamante.current;
    chiamante.current = null;
    if (el && document.contains(el)) window.setTimeout(() => el.focus(), 0);
  }, []);

  const scegli = useCallback((scelta: { stats: boolean; embeds: boolean }) => {
    salvaConsenso(scelta);
    chiudi();
  }, [chiudi]);

  // Rifiuta, X ed Esc: con una scelta già fatta (finestra riaperta dal piè di pagina) chiudono senza cambiare nulla.
  const rifiuta = useCallback(() => (haScelta ? chiudi() : scegli({ stats: false, embeds: false })), [haScelta, chiudi, scegli]);

  // Modale: sfondo inerte, focus dentro la finestra all'apertura.
  useEffect(() => {
    if (!modale) return;
    const radice = document.getElementById('__next');
    radice?.setAttribute('inert', '');
    finestra.current?.focus();
    return () => radice?.removeAttribute('inert');
  }, [modale, stato]);

  // Esc = rifiuta; Tab resta dentro la finestra (solo se modale).
  useEffect(() => {
    if (stato === 'chiuso') return;
    const alTasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); rifiuta(); return; }
      if (e.key !== 'Tab' || !modale || !finestra.current) return;
      const el = Array.from(finestra.current.querySelectorAll<HTMLElement>(FOCALIZZABILI));
      if (el.length === 0) return;
      const primo = el[0];
      const ultimo = el[el.length - 1];
      const dentro = finestra.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === primo || document.activeElement === finestra.current || !dentro)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) { e.preventDefault(); primo.focus(); }
    };
    document.addEventListener('keydown', alTasto);
    return () => document.removeEventListener('keydown', alTasto);
  }, [stato, modale, rifiuta]);

  // Barra non modale: comunica la sua altezza al chatbot (variabile CSS), così il pulsante non ci resta dietro.
  useEffect(() => {
    const root = document.documentElement;
    if (stato !== 'banner' || modale || !finestra.current) { root.style.setProperty('--cookie-banner-height', '0px'); return; }
    const el = finestra.current;
    const aggiorna = () => root.style.setProperty('--cookie-banner-height', `${el.offsetHeight}px`);
    aggiorna();
    const osservatore = new ResizeObserver(aggiorna);
    osservatore.observe(el);
    return () => { osservatore.disconnect(); root.style.setProperty('--cookie-banner-height', '0px'); };
  }, [stato, modale]);

  if (!montato || stato === 'chiuso') return null;

  const inPreferenze = stato === 'preferenze';
  const titoloId = inPreferenze ? 'cookie-titolo-pref' : 'cookie-titolo';

  const contenitore = modale
    ? 'fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/60'
    : 'fixed inset-x-0 bottom-0 z-[10000] p-3 sm:p-4';
  const scatola = 'relative w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-card text-gray-900 dark:text-gray-50 shadow-2xl p-5 sm:p-8 outline-none';

  return createPortal(
    <div className={contenitore}>
      <div
        ref={finestra}
        role="dialog"
        aria-modal={modale ? 'true' : 'false'}
        aria-labelledby={titoloId}
        aria-describedby={inPreferenze ? undefined : 'cookie-testo'}
        tabIndex={-1}
        className={`${scatola} ${modale ? '' : 'mx-auto'}`}
      >
        <button
          type="button"
          onClick={rifiuta}
          aria-label={haScelta ? 'Chiudi senza modificare le preferenze' : 'Chiudi e continua con i soli cookie tecnici'}
          className="absolute top-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-700 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/10"
        >
          <i className="fas fa-xmark text-lg" aria-hidden="true" />
        </button>

        {!inPreferenze ? (
          <>
            <h2 id="cookie-titolo" className="pr-12 text-xl font-bold">Cookie e privacy</h2>
            <div id="cookie-testo" className="mt-3 space-y-3 text-sm text-gray-600 dark:text-gray-300">
              <p>
                Questo sito usa cookie tecnici, necessari al suo funzionamento. Con il tuo consenso usa anche Google Analytics
                (statistiche di visita) e mostra contenuti di terze parti, come la mappa di Google Maps.
              </p>
              <p>
                Puoi accettare tutto, rifiutare o scegliere categoria per categoria. Se chiudi con la X, o rifiuti, continui a
                navigare con le sole impostazioni predefinite, cioè senza cookie diversi da quelli tecnici: il sito resta
                interamente accessibile.
              </p>
              <p>
                Puoi cambiare idea in ogni momento da «Gestisci preferenze cookie» nel piè di pagina. Tutti i dettagli sono nella{' '}
                <a href="/privacy-cookie" className="font-bold underline text-primary-text dark:text-primary-on-dark">Privacy e Cookie Policy</a>.
              </p>
            </div>
          </>
        ) : (
          <>
            <h2 id="cookie-titolo-pref" className="pr-12 text-xl font-bold">Preferenze cookie</h2>
            <p className="mt-2 mb-3 text-sm text-gray-600 dark:text-gray-300">
              Scegli quali categorie attivare: sono tutte spente, tranne i cookie tecnici. Puoi cambiare idea quando vuoi. Dettagli nella{' '}
              <a href="/privacy-cookie" className="font-bold underline text-primary-text dark:text-primary-on-dark">Privacy e Cookie Policy</a>.
            </p>
            <CookiePreferenze stats={stats} embeds={embeds} onStats={setStats} onEmbeds={setEmbeds} />
          </>
        )}

        {/* Tre pulsanti con la stessa evidenza (stesso stile, dimensione e peso): nessuna scelta è spinta più delle altre. */}
        <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
          {!inPreferenze ? (
            <>
              <button type="button" className="btn btn-outline btn-md sm:flex-1" onClick={() => scegli({ stats: true, embeds: true })}>Accetta tutti</button>
              <button type="button" className="btn btn-outline btn-md sm:flex-1" onClick={rifiuta}>Rifiuta</button>
              <button
                type="button"
                className="btn btn-outline btn-md sm:flex-1"
                onClick={() => { setHaScelta(false); setStats(false); setEmbeds(false); setStato('preferenze'); }}
              >
                Personalizza
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-outline btn-md sm:flex-1" onClick={() => scegli({ stats: true, embeds: true })}>Accetta tutti</button>
              <button type="button" className="btn btn-outline btn-md sm:flex-1" onClick={() => scegli({ stats: false, embeds: false })}>Rifiuta tutti</button>
              <button type="button" className="btn btn-outline btn-md sm:flex-1" onClick={() => scegli({ stats, embeds })}>Salva preferenze</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
