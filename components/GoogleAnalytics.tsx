import { useEffect, useState } from 'react';
import Script from 'next/script';
import { getCookieConsent } from './CookieConsent';

/** ID della proprietà Google Analytics 4 (lo stesso del vecchio sito, così le statistiche continuano). È pubblico, non è un segreto. */
const GA_ID = 'G-NSW74E2HE9';

/** Solo sul dominio vero: anteprime Vercel, localhost e test non finiscono nelle statistiche. */
const DOMINIO = /(^|\.)aletheiasrl\.it$/;

/**
 * Google Analytics, caricato SOLO dopo il consenso ai cookie ("Accetta" sul banner).
 * I cambi di pagina senza ricarica li conta la misurazione avanzata di GA4 (attiva per impostazione predefinita).
 */
export default function GoogleAnalytics() {
  const [attivo, setAttivo] = useState(false);

  useEffect(() => {
    if (!DOMINIO.test(window.location.hostname)) return;
    const aggiorna = () => setAttivo(getCookieConsent() === 'accepted');
    aggiorna();
    window.addEventListener('cookie-consent-change', aggiorna);
    return () => window.removeEventListener('cookie-consent-change', aggiorna);
  }, []);

  if (!attivo) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
      </Script>
    </>
  );
}
