import { useEffect, useState } from 'react';
import Script from 'next/script';
import { GA_ID, cancellaCookieAnalytics } from '../lib/cookie-consenso';
import { useConsenso } from '../lib/use-consenso';

/** Solo sul dominio vero: anteprime Vercel, localhost e test non finiscono nelle statistiche. */
const DOMINIO = /(^|\.)aletheiasrl\.it$/;

/** 13 mesi in secondi: durata dei cookie _ga e _ga_<ID> (il predefinito di Google sarebbe 2 anni). */
const DURATA_COOKIE = 34128000;

type Finestra = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void } & Record<string, unknown>;

/**
 * Google Analytics 4, caricato SOLO se l'utente ha acconsentito alla categoria «Statistici».
 * Se il consenso viene tolto: invii bloccati con il flag ufficiale `ga-disable-<ID>` e cookie _ga* cancellati.
 * I cambi di pagina senza ricarica li conta la misurazione avanzata di GA4 (attiva per impostazione predefinita).
 */
export default function GoogleAnalytics() {
  const consenso = useConsenso();
  const [dominioOk, setDominioOk] = useState(false);
  const attivo = dominioOk && !!consenso?.stats;

  useEffect(() => { setDominioOk(DOMINIO.test(window.location.hostname)); }, []);

  useEffect(() => {
    if (!dominioOk) return;
    const w = window as unknown as Finestra;
    if (attivo) {
      w[`ga-disable-${GA_ID}`] = false;
      // Se Analytics era già stato caricato e poi spento in questa pagina, lo si riaccende senza ricaricare lo script.
      if (typeof w.gtag === 'function') w.gtag('config', GA_ID, { cookie_expires: DURATA_COOKIE });
    } else if (typeof w.gtag === 'function') {
      w[`ga-disable-${GA_ID}`] = true;
      cancellaCookieAnalytics();
    }
  }, [attivo, dominioOk]);

  if (!attivo) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}',{cookie_expires:${DURATA_COOKIE}});`}
      </Script>
    </>
  );
}
