import Head from 'next/head';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { withSiteOptions } from '../lib/wp-site';
import { useSiteOptions } from '../context/SiteOptionsContext';
import {
  DATA_DICHIARAZIONE, STATO_CONFORMITA, CONTENUTI_NON_ACCESSIBILI, METODO_VALUTAZIONE, STRUMENTI_VERIFICA,
} from '../data/accessibilita';

// Dichiarazione di accessibilità del sito (WCAG 2.1 AA / EN 301 549). I testi stanno in data/accessibilita.js:
// si aggiornano lì dopo ogni verifica, insieme alla data.

function Titolo({ children, id }) {
  return <h2 id={id} className="text-xl md:text-2xl font-bold text-gray-900 dark:text-gray-50 mb-4 scroll-mt-24">{children}</h2>;
}

const LINK = 'font-bold underline text-primary-text dark:text-primary-on-dark';

export default function Accessibilita() {
  const { identita } = useSiteOptions();
  return (
    <>
      <Head>
        <title>Dichiarazione di accessibilità | Alètheia S.r.l.</title>
        <meta name="description" content="Dichiarazione di accessibilità del sito di Alètheia S.r.l.: stato di conformità alle WCAG 2.1 livello AA, contenuti non accessibili, metodo di valutazione e come segnalare un problema." />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <Header />

      <main id="contenuto" className="bg-white dark:bg-gray-900 min-h-screen">
        <section className="max-w-4xl mx-auto px-6 sm:px-12 pt-40 pb-24">
          <span className="text-primary-text dark:text-primary-on-dark font-bold text-xs tracking-widest uppercase mb-4 block">Trasparenza</span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-gray-50 mb-3">Dichiarazione di accessibilità</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-10">Dichiarazione redatta il {DATA_DICHIARAZIONE}</p>

          <div className="space-y-12 text-gray-600 dark:text-gray-300 leading-relaxed">
            <div>
              <p>
                Alètheia S.r.l. si impegna a rendere il proprio sito <strong>www.aletheiasrl.it</strong> utilizzabile da tutte le persone,
                comprese quelle con disabilità, secondo le Linee guida per l’accessibilità dei contenuti web <strong>WCAG 2.1 livello AA</strong>,
                richiamate dalla norma europea <strong>EN 301 549</strong>. Questa dichiarazione è pubblicata su base volontaria e segue lo
                schema indicato da AgID (Agenzia per l’Italia Digitale).
              </p>
            </div>

            <div>
              <Titolo id="conformita">Stato di conformità</Titolo>
              <p>{STATO_CONFORMITA}</p>
            </div>

            <div>
              <Titolo id="non-accessibili">Contenuti non accessibili</Titolo>
              <p className="mb-3">Questi sono i limiti noti alla data della dichiarazione, con il motivo e, dove c’è, l’alternativa:</p>
              <ul className="list-disc pl-6 space-y-2">
                {CONTENUTI_NON_ACCESSIBILI.map((c) => (
                  <li key={c.titolo}><strong className="text-gray-800 dark:text-gray-100">{c.titolo}.</strong> {c.testo}</li>
                ))}
              </ul>
            </div>

            <div>
              <Titolo id="metodo">Metodo di valutazione</Titolo>
              <p className="mb-3">{METODO_VALUTAZIONE}</p>
              <ul className="list-disc pl-6 space-y-1.5">
                {STRUMENTI_VERIFICA.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>

            <div>
              <Titolo id="feedback">Feedback e contatti</Titolo>
              <p className="mb-3">
                Se incontri un ostacolo nell’uso del sito, o ti serve un contenuto in un formato diverso, scrivici: indica la pagina, il problema
                e, se vuoi, il dispositivo o l’ausilio che usi. Rispondiamo il prima possibile.
              </p>
              <ul className="list-disc pl-6 space-y-1.5">
                <li>E-mail: <a className={LINK} href={`mailto:${identita.email}`}>{identita.email}</a></li>
                <li>Telefono: <a className={LINK} href={`tel:${identita.telefono.replace(/[^+\d]/g, '')}`}>{identita.telefono}</a></li>
                <li>Modulo: <a className={LINK} href="/contatti">pagina Contatti</a></li>
              </ul>
            </div>

            <div>
              <Titolo id="agid">Riferimenti e segnalazione ad AgID</Titolo>
              <p>
                Le indicazioni di riferimento sono quelle di AgID sull’accessibilità degli strumenti informatici
                (<a className={LINK} href="https://www.agid.gov.it/it/design-servizi/accessibilita" target="_blank" rel="noopener noreferrer">
                  agid.gov.it, sezione Accessibilità<span className="sr-only"> (si apre in una nuova scheda)</span></a>).
                Se la risposta alla tua segnalazione non ti soddisfa, puoi rivolgerti ad AgID attraverso gli strumenti che l’Agenzia mette a disposizione
                sullo stesso sito.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

export const getStaticProps = withSiteOptions(async () => ({ props: {} }));
