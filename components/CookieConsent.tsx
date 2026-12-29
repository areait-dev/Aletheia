import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/router';
import CookiePreferenze from './CookiePreferenze';
import { BottoneChiudiCookie, ETICHETTA_CHIUDI_PRIMO, PulsantiPrimoAvviso, TestoPrimoAvviso, classiContenitoreCookie, classiScatolaCookie } from './CookiePrimoAvviso';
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

  // useLayoutEffect (non useEffect): la finestra reale sostituisce la copia scritta dal server (#cookie-ssr, vedi pages/_document.js)
  // nello stesso frame, senza lampeggi. Se prima dell'idratazione l'utente ha già cliccato (lo script iniziale ne ricorda il pulsante in
  // window.__cookieClic), il clic si applica ora e non va perso. Il valore non si azzera: in sviluppo (Strict Mode) l'effetto gira due volte.
  useLayoutEffect(() => {
    setMontato(true);
    if (leggiConsenso()) return;
    const clic = (window as unknown as { __cookieClic?: string }).__cookieClic;
    if (clic === 'accetta' || clic === 'rifiuta' || clic === 'chiudi') {
      // Rinviato di un tick: chi ascolta il consenso (Google Analytics, mappa) ha già registrato il proprio gestore.
      const accetta = clic === 'accetta';
      window.setTimeout(() => { if (!leggiConsenso()) salvaConsenso({ stats: accetta, embeds: accetta }); }, 0);
      return;
    }
    if (clic === 'personalizza') { setHaScelta(false); setStats(false); setEmbeds(false); setStato('preferenze'); return; }
    setStato('banner');
  }, []);

  // Tolta la copia del server appena la finestra reale è nel DOM (o se non serve più perché il consenso c'è).
  useLayoutEffect(() => {
    if (montato) document.getElementById('cookie-ssr')?.remove();
  }, [montato, stato]);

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
    const dentro = !!finestra.current?.contains(document.activeElement);
    setStato('chiuso');
    const el = chiamante.current;
    chiamante.current = null;
    window.setTimeout(() => {
      if (el && document.contains(el)) { el.focus(); return; }
      // Primo avviso: nessun pulsante da cui tornare. Il focus va all'inizio della pagina, così il Tab successivo è «Salta al contenuto».
      const radice = dentro ? document.getElementById('__next') : null;
      if (!radice) return;
      radice.tabIndex = -1;
      radice.focus({ preventScroll: true });
      radice.addEventListener('blur', () => radice.removeAttribute('tabindex'), { once: true });
    }, 0);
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

  const contenitore = classiContenitoreCookie(modale);
  const scatola = classiScatolaCookie;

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
        <BottoneChiudiCookie
          onClick={rifiuta}
          etichetta={haScelta ? 'Chiudi senza modificare le preferenze' : ETICHETTA_CHIUDI_PRIMO}
        />

        {!inPreferenze ? (
          <TestoPrimoAvviso />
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

        <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
          {!inPreferenze ? (
            <PulsantiPrimoAvviso
              onAccetta={() => scegli({ stats: true, embeds: true })}
              onRifiuta={rifiuta}
              onPersonalizza={() => { setHaScelta(false); setStats(false); setEmbeds(false); setStato('preferenze'); }}
            />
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
