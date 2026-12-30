import { useState, useMemo } from 'react';
import Head from 'next/head';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { CATEGORIE } from '../data/calendario';
import { getCalendario, soloFuture, oggiItalia } from '../lib/wp-calendario';
import NuoveDateInArrivo from '../components/NuoveDateInArrivo';
import { isrOptions } from '../lib/wp';
import { withSiteOptions } from '../lib/wp-site';

const MESI = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
];
const MESI_ABBR = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

const categoryColor = {
  'regionale-fse': '#006970',
  'obbligatoria': '#F59E0B',
  'professionale': '#6366F1',
};
// Testo delle etichette: stessi colori, in versione leggibile sulla tinta chiara e sul fondo scuro (styles/globals.css).
const categoryText = {
  'regionale-fse': 'var(--primary-text)',
  'obbligatoria': 'var(--amber-text)',
  'professionale': 'var(--indigo-text)',
};
const categoryLabel = Object.fromEntries(CATEGORIE.map((c) => [c.key, c.label]));

function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m: m - 1, d };
}

// "lunedì 8 giugno 2026"
function formatLongDate(s) {
  const { y, m, d } = parseDate(s);
  const giorni = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  const dow = new Date(y, m, d).getDay();
  return `${giorni[dow]} ${d} ${MESI[m]} ${y}`;
}

function postiStyle(postiDisponibili) {
  // null = posti non indicati nel foglio: la riga non si mostra (vedi sotto), mai "esaurito".
  if (postiDisponibili === 0) return { color: 'var(--red-text)', label: 'Posti esauriti', icon: 'fa-circle-xmark' };
  if (postiDisponibili <= 3) return { color: 'var(--amber-text)', label: `${postiDisponibili} posti rimasti`, icon: 'fa-triangle-exclamation' };
  return { color: 'var(--primary-text)', label: `${postiDisponibili} posti disponibili`, icon: 'fa-circle-check' };
}

/* Calendario: foglio Google, WordPress o dati locali (vedi getCalendario in lib/wp-calendario.ts). Solo edizioni future: soloFuture è lo stesso filtro di home e Formazione obbligatoria. */
async function getPageStaticProps() {
  // `oggi` serve a marcare "In corso" le edizioni già iniziate: calcolato qui (Europe/Rome), non nel browser.
  const oggi = oggiItalia();
  return { props: { calendario: soloFuture(await getCalendario(), oggi), oggi }, ...isrOptions() };
}

export default function CalendarioCorsi({ calendario, oggi }) {
  const [categoriaFiltro, setCategoriaFiltro] = useState(''); // es. "obbligatoria"
  const [meseAperto, setMeseAperto] = useState(null); // indice mese (0-11) espanso in fisarmonica, o null

  // Corsi filtrati per categoria (il mese non è più un filtro ma un accordion nella vista principale)
  const corsiFiltrati = useMemo(() => {
    return calendario
      .filter((c) => categoriaFiltro === '' || c.categoria === categoriaFiltro)
      .sort((a, b) => a.data.localeCompare(b.data));
  }, [calendario, categoriaFiltro]);

  // Solo i mesi che hanno edizioni future (il reparto formazione pubblica il calendario mese per mese): niente finestra fissa di 12 mesi con mesi vuoti.
  const mesiConCorsi = useMemo(() => {
    const map = new Map(); // "y-m" -> corsi[]
    corsiFiltrati.forEach((c) => {
      const { y, m } = parseDate(c.data);
      const key = `${y}-${m}`;
      if (!map.has(key)) map.set(key, { m, y, corsi: [] });
      map.get(key).corsi.push(c);
    });
    return [...map.values()].sort((a, b) => a.y - b.y || a.m - b.m);
  }, [corsiFiltrati]);

  // Raggruppamento per data dei corsi di un singolo mese (usato nell'accordion aperto)
  const gruppiPerMese = (corsiDelMese) => {
    const map = new Map();
    corsiDelMese.forEach((c) => {
      if (!map.has(c.data)) map.set(c.data, []);
      map.get(c.data).push(c);
    });
    return [...map.entries()]; // [ [data, corsi[]], ... ]
  };

  const toggleMese = (chiave) => setMeseAperto((prev) => (prev === chiave ? null : chiave));

  const hasFilters = categoriaFiltro !== '';
  const resetFiltri = () => { setCategoriaFiltro(''); };

  return (
    <>
      <Head>
        <title>Calendario Corsi - Alètheia Srl</title>
        <meta name="description" content="Scopri le date dei prossimi corsi in partenza e iscriviti." />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <Header active="/calendario-corsi" solid />

      {/* HERO - stesso gradiente della pagina news */}
      <section className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-[#004D52] min-h-[320px] flex items-center pt-28 pb-12 px-5 sm:px-6 md:pt-32 md:pb-16">
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--primary-fill)' }} />
        <div className="max-w-6xl mx-auto w-full">
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
            padding: '0.3rem 0.875rem', borderRadius: '999px',
            background: 'rgba(0,140,149,0.16)', border: '1px solid rgba(0,140,149,0.38)',
            fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase',
            color: '#fff', marginBottom: '1rem',
          }}>
            Formazione
          </span>
          <h1 style={{ fontSize: 'clamp(1.9rem, 4.5vw, 3rem)', fontWeight: 900, color: '#fff', lineHeight: 1.12, letterSpacing: '-0.02em', margin: '0 0 0.875rem' }}>
            Calendario <span className="hero-title-mark">Corsi</span>
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', maxWidth: '820px', lineHeight: 1.6, margin: 0 }}>
            Scopri le date dei prossimi corsi in partenza, filtra per mese o categoria e prenota subito il tuo posto.
          </p>
        </div>
      </section>

      {/* CONTENUTO - due colonne */}
      <section className="bg-light dark:bg-dark-bg" style={{ padding: '3.5rem 0 5rem' }}>
        <div className="max-w-6xl mx-auto px-5 sm:px-6 grid grid-cols-1 lg:grid-cols-[25%_1fr] gap-8">

          {/* SIDEBAR FILTRI */}
          <aside className="lg:sticky h-fit" style={{ top: '6rem' }}>
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-[rgba(255,255,255,0.08)] rounded-2xl p-5 shadow-sm">
              <h2 className="text-slate-900 dark:text-gray-50 font-extrabold text-sm uppercase tracking-wider mb-4">
                Filtra i corsi
              </h2>

              {/* Filtro categoria */}
              <div className="mb-5">
                <label className="block text-xs font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                  Categoria
                </label>
                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => setCategoriaFiltro('')}
                    className={`text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      categoriaFiltro === '' ? 'bg-[#018891]/10 dark:bg-[#018891]/10 text-[#006066] dark:text-[#99D1D5]' : 'text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    Tutte le categorie
                  </button>
                  {CATEGORIE.map((cat) => (
                    <button
                      key={cat.key}
                      onClick={() => setCategoriaFiltro(cat.key)}
                      className={`flex items-center gap-2 text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        categoriaFiltro === cat.key ? 'bg-[#018891]/10 dark:bg-[#018891]/10 text-[#006066] dark:text-[#99D1D5]' : 'text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700'
                      }`}
                    >
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: categoryColor[cat.key], flexShrink: 0 }} />
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reset */}
              <button
                onClick={resetFiltri}
                disabled={!hasFilters}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                  hasFilters
                    ? 'border-slate-200 dark:border-gray-600 text-slate-700 dark:text-gray-200 hover:bg-slate-50 dark:hover:bg-gray-700 cursor-pointer'
                    : 'border-slate-100 dark:border-[rgba(255,255,255,0.08)] text-slate-300 dark:text-gray-600 cursor-not-allowed'
                }`}
              >
                <i className="fas fa-rotate-left mr-2" /> Reset filtri
              </button>
            </div>
          </aside>

          {/* LISTA CORSI */}
          <main id="contenuto">
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-slate-600 dark:text-gray-300">
                <span className="font-bold text-slate-800 dark:text-gray-100">{corsiFiltrati.length}</span>{' '}
                {corsiFiltrati.length === 1 ? 'corso in programma' : 'corsi in programma'}
              </p>
            </div>

            {calendario.length === 0 ? (
              <NuoveDateInArrivo />
            ) : corsiFiltrati.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <i className="far fa-calendar-xmark text-4xl text-slate-300 dark:text-gray-600 mb-3" />
                <p className="text-slate-600 dark:text-gray-300 text-lg font-medium">Nessun corso trovato</p>
                <p className="text-slate-600 dark:text-gray-400 text-sm mt-1">Prova a modificare i filtri di ricerca</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {mesiConCorsi.map(({ m, y, corsi }) => {
                  const chiaveMese = `${y}-${m}`;
                  const aperto = meseAperto === chiaveMese;
                  return (
                    <div
                      key={chiaveMese}
                      className="bg-white dark:bg-dark-card border border-slate-200 dark:border-[rgba(255,255,255,0.08)] rounded-2xl shadow-sm overflow-hidden"
                    >
                      {/* Header mese - cliccabile per espandere/chiudere solo se ha corsi in programma */}
                      <button
                        type="button"
                        onClick={() => corsi.length > 0 && toggleMese(chiaveMese)}
                        aria-expanded={aperto}
                        disabled={corsi.length === 0}
                        className={`w-full flex items-center justify-between gap-4 px-5 py-4 text-left transition-colors ${
                          corsi.length > 0 ? 'hover:bg-slate-50 dark:hover:bg-gray-700 cursor-pointer' : 'cursor-default opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center"
                            style={{ background: aperto ? 'var(--primary-fill)' : 'rgba(0,140,149,0.1)' }}
                          >
                            <i
                              className="fas fa-calendar-days"
                              style={{ fontSize: '1.1rem', color: aperto ? '#fff' : 'var(--primary-text)' }}
                            />
                          </div>
                          <div>
                            <h3 className="text-slate-900 dark:text-gray-50 font-extrabold text-base leading-snug">
                              {MESI[m]} {y}
                            </h3>
                            <p className="text-slate-600 dark:text-gray-300 text-sm">
                              {corsi.length === 0 ? 'Nessun corso in programma' : `${corsi.length} ${corsi.length === 1 ? 'corso in programma' : 'corsi in programma'}`}
                            </p>
                          </div>
                        </div>
                        {corsi.length > 0 && (
                          <i aria-hidden="true"
                            className="fas fa-chevron-down text-slate-600 dark:text-gray-300 transition-transform flex-shrink-0"
                            style={{ transform: aperto ? 'rotate(180deg)' : 'rotate(0deg)' }}
                          />
                        )}
                      </button>

                      {/* Corpo mese - giorni con corsi, visibile solo se aperto */}
                      {aperto && corsi.length > 0 && (
                        <div className="px-5 pb-5 pt-1 flex flex-col gap-8 border-t border-slate-100 dark:border-gray-700">
                          {gruppiPerMese(corsi).map(([data, corsiDelGiorno]) => (
                            <div key={data} className="mt-6">
                              {/* Intestazione data gruppo */}
                              <h4 className="text-sm font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider mb-3 pl-1">
                                {formatLongDate(data)}
                              </h4>

                              <div className="flex flex-col gap-4">
                                {corsiDelGiorno.map((corso) => {
                                  const { d, m: meseCorso } = parseDate(corso.data);
                                  const postiNoti = corso.postiDisponibili !== null && corso.postiDisponibili !== undefined;
                                  const posti = postiNoti ? postiStyle(corso.postiDisponibili) : null;
                                  const esaurito = postiNoti && corso.postiDisponibili === 0;
                                  return (
                                    <div
                                      key={corso.id}
                                      className="bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-[rgba(255,255,255,0.08)] rounded-2xl p-5 flex flex-col sm:flex-row gap-5 transition-shadow hover:shadow-md"
                                    >
                                      {/* Data in evidenza */}
                                      <div className="flex sm:flex-col items-center justify-center sm:justify-start flex-shrink-0 sm:w-20 gap-2 sm:gap-0">
                                        <span style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--primary-text)', lineHeight: 1 }}>
                                          {String(d).padStart(2, '0')}
                                        </span>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary-text)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                          {MESI_ABBR[meseCorso]}
                                        </span>
                                      </div>

                                      {/* Separatore verticale (desktop) */}
                                      <div className="hidden sm:block w-px bg-slate-200 dark:bg-gray-700" />

                                      {/* Dettagli */}
                                      <div className="flex-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 mb-2">
                                          <span style={{
                                            display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                            padding: '0.2rem 0.7rem', borderRadius: '999px',
                                            background: `${categoryColor[corso.categoria]}1f`,
                                            border: `1px solid ${categoryColor[corso.categoria]}55`,
                                            fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase',
                                            color: categoryText[corso.categoria],
                                          }}>
                                            {categoryLabel[corso.categoria]}
                                          </span>
                                          {/* Edizione già iniziata ma non finita (data < oggi <= data_fine): resta in calendario fino a data_fine. */}
                                          {corso.data < oggi && (
                                            <span className="in-corso-badge" style={{
                                              display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                              padding: '0.2rem 0.7rem', borderRadius: '999px',
                                              background: '#04767D', color: '#fff', /* bianco su #04767D = 5,38:1, WCAG AA */
                                              fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase',
                                            }}>
                                              In corso
                                            </span>
                                          )}
                                        </div>

                                        <h5 className="text-slate-900 dark:text-gray-50 font-extrabold text-base leading-snug mb-3">
                                          {corso.titolo}
                                        </h5>

                                        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-gray-300">
                                          {corso.sede && (
                                            <span className="inline-flex items-center gap-1.5">
                                              <i className="fas fa-location-dot text-primary dark:text-primary-on-dark" /> {corso.sede}
                                            </span>
                                          )}
                                          {corso.modalita && (
                                            <span className="inline-flex items-center gap-1.5">
                                              <i className="fas fa-laptop-house text-primary dark:text-primary-on-dark" /> {corso.modalita}
                                            </span>
                                          )}
                                          {corso.orario && (
                                            <span className="inline-flex items-center gap-1.5">
                                              <i className="far fa-clock text-primary dark:text-primary-on-dark" /> {corso.orario}
                                            </span>
                                          )}
                                          {corso.durata && (
                                            <span className="inline-flex items-center gap-1.5">
                                              <i className="fas fa-hourglass-half text-primary dark:text-primary-on-dark" /> {corso.durata}
                                            </span>
                                          )}
                                        </div>
                                        {corso.giorni && (
                                          <p className="text-sm text-slate-600 dark:text-gray-300" style={{ margin: '0.6rem 0 0' }}>
                                            <i className="far fa-calendar-check text-primary dark:text-primary-on-dark" /> {corso.giorni}
                                          </p>
                                        )}

                                        {/* Posti */}
                                        {posti && (
                                          <div className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: posti.color }}>
                                            <i className={`fas ${posti.icon}`} /> {posti.label}
                                          </div>
                                        )}
                                      </div>

                                      {/* Azione */}
                                      <div className="flex items-center sm:items-end flex-shrink-0">
                                        {esaurito ? (
                                          <a
                                            href={`/contatti?corso=${encodeURIComponent(corso.titolo)}&intento=lista-attesa`}
                                            className="inline-flex items-center justify-center gap-2 bg-slate-200 dark:bg-gray-700 text-slate-600 dark:text-gray-300 font-bold text-sm px-5 min-h-[44px] rounded-full no-underline hover:bg-slate-300 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
                                          >
                                            <i className="fas fa-clock-rotate-left" /> Lista d'attesa
                                          </a>
                                        ) : (
                                          <a
                                            href={corso.href || `/corsi/${corso.slug}`}
                                            className="inline-flex items-center justify-center text-white font-bold text-sm px-6 min-h-[44px] rounded-full no-underline transition-colors whitespace-nowrap"
                                            style={{ background: 'var(--primary-fill)' }}
                                            onMouseEnter={(e) => (e.currentTarget.style.background = '#006B73')}
                                            onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--primary-fill)')}
                                          >
                                            Prenota il tuo posto
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </section>
      <Footer />
    </>
  );
}

// Aggiunge le opzioni globali (Header/Footer) alle props: vedi lib/wp-site.ts.
export const getStaticProps = withSiteOptions(getPageStaticProps);
