import { apriPreferenzeCookie } from '../lib/cookie-consenso';

/**
 * «Gestisci preferenze cookie»: apre il pannello per categorie (statistici, contenuti incorporati) per cambiare o revocare
 * il consenso. Niente ricarica della pagina: il banner (CookieConsent) salva la scelta e Google Analytics e la mappa reagiscono.
 * variante 'bottone' = pulsante (pagina privacy); 'link' = testo sottolineato (piè di pagina).
 */
export default function GestisciCookie({ variante = 'bottone', className = '' }: { variante?: 'bottone' | 'link'; className?: string }) {
  return (
    <button
      type="button"
      className={variante === 'bottone' ? `btn btn-outline btn-md ${className}` : `cookie-gestisci-link ${className}`}
      onClick={apriPreferenzeCookie}
    >
      Gestisci preferenze cookie
    </button>
  );
}
