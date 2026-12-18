import { nunito, viga } from '../lib/fonts';
import '../styles/globals.css';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ThemeProvider } from '../context/ThemeContext';
import TornaSu from '../components/TornaSu';
import AvvisoAnteprima from '../components/AvvisoAnteprima';
import { initLenis, destroyLenis, scrollToTopNow } from '../lib/lenis';
import SeoCentrale from '../components/SeoCentrale';
import CookieConsent from '../components/CookieConsent';
import GoogleAnalytics from '../components/GoogleAnalytics';
import { SITE_OPTIONS } from '../data/site-options';
import { SiteOptionsProvider } from '../context/SiteOptionsContext';
import { useLivePayload } from '../lib/live-preview';
import { unisci } from '../lib/testi-pagina';

// Istante dell'ultimo Indietro/Avanti del browser (vedi il gestore dei cambi di pagina in MyApp).
let ultimoRitornoCronologia = 0;

// Chatbot non contribuisce al first paint: caricato lato client dopo l'idratazione
// per non bloccare il rendering iniziale della pagina.
const Chatbot = dynamic(() => import('../components/Chatbot'), { ssr: false });

function MyApp({ Component, pageProps }) {
  // `siteOptions` arriva da getStaticProps (lib/wp-site.ts → withSiteOptions); se manca, il contesto usa i dati locali.
  const { siteOptions, ...restProps } = pageProps;
  // Anteprima nell'editor di WordPress: i testi della pagina che si sta modificando, anche non salvati, sopra quelli pubblicati.
  const live = useLivePayload();
  if (live?.postType === 'page' && restProps.pagina?.id === live.postId) {
    restProps.pagina = { ...restProps.pagina, testi: unisci(restProps.pagina.testi, live.acf), contenuto: live.content.trim() };
  }
  const { identita, seo } = siteOptions || SITE_OPTIONS;
  // "Nascondi ai motori di ricerca" (campo SEO della pagina WordPress): le pagine collegate ricevono `pagina.seo.noindex`
  // tra le props. In locale è sempre false: nessun tag in più.
  const noindex = pageProps?.pagina?.seo?.noindex === true;
  // Avvia lo smooth scrolling Lenis lato client.
  useEffect(() => {
    initLenis();
    return () => destroyLenis();
  }, []);

  // Ogni pagina nuova parte dall'ALTO, anche se si è cliccato mentre Lenis stava ancora animando lo scorrimento (altrimenti la pagina
  // nuova veniva portata a metà dall'animazione della precedente). Non vale per: cambi di sola query (shallow: filtri, livelli),
  // link con # (ancore) e tasto Indietro/Avanti (lì il ripristino della posizione lo fa Next).
  const router = useRouter();
  useEffect(() => {
    router.beforePopState(() => { ultimoRitornoCronologia = Date.now(); return true; });
    const alCambio = (url, { shallow } = {}) => {
      // Indietro/Avanti: niente reset (la posizione la ripristina il browser). La marca è a livello di MODULO: dentro l'effetto si perdeva,
      // perché useRouter() cambia a ogni navigazione e l'effetto si riesegue. Scade dopo 3s se la navigazione non si completa.
      if (Date.now() - ultimoRitornoCronologia < 3000) { ultimoRitornoCronologia = 0; return; }
      if (shallow || String(url).includes('#')) return;
      scrollToTopNow();
    };
    router.events.on('routeChangeComplete', alCambio);
    return () => router.events.off('routeChangeComplete', alCambio);
  }, [router]);

  return (
    <>
      {/* Meta viewport: UNICO punto per tutte le pagine (404 compresa). Volutamente SENZA initial-scale: su iPad in modalità "sito desktop"
          (Chrome/Safari) con initial-scale=1 il browser disegna a ~1024 pt su uno schermo da 744 pt e la pagina scorre di lato; senza,
          fa stare la pagina nello schermo (misurato sull'iPad mini, 13 nov 2026, vedi MIGRAZIONE.md sezione iPad). Non rimetterlo nelle
          singole pagine: next/head tiene l'ultimo meta con lo stesso name. */}
      <Head>
        <meta name="viewport" content="width=device-width" />
      </Head>
      {/* Verifica proprietà Google Search Console (opzioni globali → SEO) */}
      {seo.verificaGoogle && (
        <Head>
          <meta name="google-site-verification" content={seo.verificaGoogle} />
        </Head>
      )}
      {noindex && (
        <Head>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
      )}
      <script dangerouslySetInnerHTML={{__html: `
        (function() {
          try {
            // Default light al primo accesso: dark solo se l'utente l'ha scelto in precedenza.
            const stored = localStorage.getItem('theme');
            if (stored === 'dark') {
              document.documentElement.classList.add('dark');
            } else {
              document.documentElement.classList.remove('dark');
            }
          } catch (e) {}
        })()
      `}} />
      <ThemeProvider>
          {/* Font Awesome caricato non-bloccante via _document.js (preload+swap):
              qui in _app.js sarebbe HTML statico ma un <link> in mezzo al JSX del body
              resta comunque render-blocking per il browser, oltre a finire fuori posto. */}
          {/* Nunito e Viga: next/font (lib/fonts.js); il CSS dei font entra nel bundle solo se importato qui (non basta _document). Le stesse classi stanno anche su <html> (_document.js) perché il body usa Nunito */}
          <div className={`${nunito.variable} ${viga.variable}`} style={{ display: 'contents' }}>
            <SiteOptionsProvider value={siteOptions}>
              {/* Primo elemento focalizzabile della pagina (WCAG 2.4.1): visibile solo al focus, porta al <main id="contenuto"> */}
              <a href="#contenuto" className="skip-link">Salta al contenuto</a>
              <Component {...restProps} />
              {/* SEO di ogni pagina (title, description, canonical, Open Graph, JSON-LD): DOPO la pagina, così i suoi valori prevalgono. Vedi components/SeoCentrale.tsx */}
              <SeoCentrale
                asPath={router.asPath}
                pathname={router.pathname}
                seo={restProps.seoPagina}
                paginaSeo={restProps.pagina?.seo}
                ogImageGlobale={seo.ogImage}
                descrizioneGlobale={seo.descrizione}
                identita={identita}
              />
              <TornaSu />
              <AvvisoAnteprima />
              <Chatbot />
              <CookieConsent />
              <GoogleAnalytics />
            </SiteOptionsProvider>
          </div>
      </ThemeProvider>
    </>
  );
}

export default MyApp;