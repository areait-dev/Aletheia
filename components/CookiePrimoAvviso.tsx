import type { ReactNode } from 'react';

/**
 * Markup del PRIMO avviso sui cookie, condiviso da due punti:
 *  - pages/_document.js lo scrive nell'HTML del server (senza gestori), nascosto: lo script iniziale lo mostra solo se manca un consenso valido;
 *  - components/CookieConsent.tsx lo usa dopo l'idratazione, con i gestori, al posto della copia del server.
 * Testi, classi e pulsanti stanno solo qui: le due copie non possono divergere. Perché esiste: il testo del banner era l'elemento LCP
 * delle pagine interne e compariva solo dopo l'idratazione (vedi MIGRAZIONE.md, Core Web Vitals).
 */

export const ETICHETTA_CHIUDI_PRIMO = 'Chiudi e continua con i soli cookie tecnici';

/** Contenitore: finestra modale a tutto schermo, oppure barra in basso (solo su /privacy-cookie, così la policy resta leggibile). */
export const classiContenitoreCookie = (modale: boolean) =>
  modale
    ? 'fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/60'
    : 'fixed inset-x-0 bottom-0 z-[10000] p-3 sm:p-4';

export const classiScatolaCookie =
  'relative w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-card text-gray-900 dark:text-gray-50 shadow-2xl p-5 sm:p-8 outline-none';

type Gestori = {
  onChiudi?: () => void;
  onAccetta?: () => void;
  onRifiuta?: () => void;
  onPersonalizza?: () => void;
};

export function BottoneChiudiCookie({ etichetta, onClick }: { etichetta: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      data-cookie-azione="chiudi"
      onClick={onClick}
      aria-label={etichetta}
      className="absolute top-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-700 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/10"
    >
      <i className="fas fa-xmark text-lg" aria-hidden="true" />
    </button>
  );
}

export function TestoPrimoAvviso() {
  return (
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
  );
}

/** Tre pulsanti con la stessa evidenza (stesso stile, dimensione e peso): nessuna scelta è spinta più delle altre. Il contenitore flex lo scrive chi li usa. */
export function PulsantiPrimoAvviso({ onAccetta, onRifiuta, onPersonalizza }: Gestori) {
  return (
    <>
      <button type="button" data-cookie-azione="accetta" className="btn btn-outline btn-md sm:flex-1" onClick={onAccetta}>Accetta tutti</button>
      <button type="button" data-cookie-azione="rifiuta" className="btn btn-outline btn-md sm:flex-1" onClick={onRifiuta}>Rifiuta</button>
      <button type="button" data-cookie-azione="personalizza" className="btn btn-outline btn-md sm:flex-1" onClick={onPersonalizza}>Personalizza</button>
    </>
  );
}

/**
 * Copia scritta dal server (pages/_document.js): stesso albero della finestra reale, senza gestori e senza ref.
 * È dentro #cookie-ssr, che resta nascosto (display: none) finché lo script iniziale non aggiunge `cookie-mostra` a <html>.
 */
export function PrimoAvvisoServer({ modale }: { modale: boolean }): ReactNode {
  return (
    <div id="cookie-ssr" data-nosnippet>
      <div className={classiContenitoreCookie(modale)}>
        <div
          role="dialog"
          aria-modal={modale ? 'true' : 'false'}
          aria-labelledby="cookie-titolo"
          aria-describedby="cookie-testo"
          tabIndex={-1}
          className={`${classiScatolaCookie} ${modale ? '' : 'mx-auto'}`}
        >
          <BottoneChiudiCookie etichetta={ETICHETTA_CHIUDI_PRIMO} />
          <TestoPrimoAvviso />
          <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
            <PulsantiPrimoAvviso />
          </div>
        </div>
      </div>
    </div>
  );
}
