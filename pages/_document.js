import Document, { Html, Head, Main, NextScript } from 'next/document';
import { nunito, viga } from '../lib/fonts';
import { PrimoAvvisoServer } from '../components/CookiePrimoAvviso';
import { scriptCookieIniziale, scriptInertCookie, CSS_COOKIE_INIZIALE } from '../lib/cookie-script-iniziale';

// Classe (non funzione) perché serve la pagina corrente: su /privacy-cookie il primo avviso è una barra non modale.
export default class MyDocument extends Document {
  render() {
    const modale = this.props.__NEXT_DATA__.page !== '/privacy-cookie';
    return (
      <Html lang="it" data-scroll-behavior="smooth" className={`${nunito.variable} ${viga.variable}`}>{/* Next 16 non sovrascrive più scroll-behavior durante le navigazioni: mantiene il "smooth" di globals.css */}
        <Head>
          <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="true" />
          {/* Nunito e Viga: self-hosted con next/font (lib/fonts.js), variabili CSS su <html>: nessun link a Google Fonts. */}

          {/* Font Awesome: link sincrono. Il precedente pattern preload+onLoad non
              attivava sempre lo swap a rel="stylesheet" (icone mancanti in alcuni
              browser), quindi si carica direttamente come stylesheet. */}
          <link
            rel="stylesheet"
            href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
            integrity="sha512-iecdLmaskl7CVkqkXNQ/ZH/XLlvWZOJyj7Yy7tcenmpD1ypASozpmT/E0iPtmFIB46ZmdtAc9eNBvH0H/ZpiBw=="
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
          />
          {/* Primo avviso sui cookie scritto nell'HTML: nascosto di base, lo script lo mostra prima del primo disegno solo se manca un
              consenso valido (vedi lib/cookie-script-iniziale.ts e components/CookiePrimoAvviso.tsx). */}
          <style dangerouslySetInnerHTML={{ __html: CSS_COOKIE_INIZIALE }} />
          <script dangerouslySetInnerHTML={{ __html: scriptCookieIniziale() }} />
        </Head>
        <body>
          <Main />
          <PrimoAvvisoServer modale={modale} />
          {modale && <script dangerouslySetInnerHTML={{ __html: scriptInertCookie }} />}
          <NextScript />
        </body>
      </Html>
    );
  }
}
