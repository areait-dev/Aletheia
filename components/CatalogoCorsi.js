import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Link from 'next/link';
import { getLenis } from '../lib/lenis';
import { buildCourseFamilies } from '../data/courseFamilies';
import CourseFamilyCard from '../components/CourseFamilyCard';
import CourseSkeleton from '../components/CourseSkeleton';
import Reveal from '../components/Reveal';
import HeroTitle from '../components/HeroTitle';

import { useSiteOptions } from '../context/SiteOptionsContext';
import { CATEGORIE_CORSI, LINK_DIRETTI_MACRO } from '../data/categorie-corsi';

const GRID_SPRING = { type: 'spring', stiffness: 500, damping: 40 };

const categoryMeta = {
  'sicurezza-lavoro':    { name: 'Sicurezza sul Lavoro', icon: 'fas fa-hard-hat' },
  'decreto-attrezzature':{ name: 'Decreto Attrezzature', icon: 'fas fa-tools' },
  fitosanitario:         { name: 'Fitosanitario', icon: 'fas fa-leaf' },
  'sicurezza-alimentare':{ name: 'Sicurezza Alimentare', icon: 'fas fa-utensils' },
  professionale:         { name: 'Formazione Professionale', icon: 'fas fa-briefcase' },
  digitali:              { name: 'Certificazioni Digitali', icon: 'fas fa-laptop-code' },
  agricolo:              { name: 'Settore Agricolo', icon: 'fas fa-seedling' },
};

// Gruppi della ricerca in homepage (HeroSearch in pages/index.js): ?gruppo= raggruppa più sotto-categorie, come nel menu Formazione.
const gruppiRicerca = {
  fse:           { name: 'Formazione Finanziata', subs: ['fse-plus', 'fondi-interprofessionali', 'fondo-nuove-competenze'] },
  obbligatoria:  { name: 'Formazione Obbligatoria', subs: ['sicurezza-lavoro', 'decreto-attrezzature', 'fitosanitario', 'sicurezza-alimentare'] },
  professionale: { name: 'Formazione Professionale e PA', subs: ['certificazione', 'corsi-pa', 'ecm', 'icdl', 'certificazioni-informatiche'] },
};

// Categoria "grande" della sidebar -> pagina di categoria con gli stessi corsi (link diretto, senza passare da redirect).
const hrefMacro = { ...Object.fromEntries(Object.values(CATEGORIE_CORSI).map((c) => [c.macroKey, `/corsi/${c.slug}`])), ...LINK_DIRETTI_MACRO };

/**
 * Catalogo corsi. Senza `categoria` è la pagina /corsi (tutti i corsi, ricerca e filtro per categoria "grande");
 * con `categoria` (una voce di data/categorie-corsi.js) è la pagina di quella categoria, con il suo H1, titolo e descrizione.
 */
export default function CatalogoCorsi({ coursesRaw, pagina, categoria = null }) {
  const T = categoria ? { hero_eyebrow: categoria.eyebrow, hero_titolo: categoria.h1, hero_sottotitolo: categoria.sottotitolo } : pagina.testi;
  const { seo } = useSiteOptions(); // immagine OG predefinita (opzioni globali)
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  // Riferimento alla griglia corsi: usato per riportare in cima ai primi corsi al cambio categoria
  const gridRef = useRef(null);

  // framer-motion (motion.div/AnimatePresence) va renderizzato SOLO lato client: eseguirlo
  // durante il prerendering Node (SSG) manda in crash il build su alcuni ambienti
  // ("Cannot read properties of null (reading 'useContext')" dentro framer-motion).
  // Il server/primo paint mostra quindi la stessa griglia senza motion; dopo l'hydration
  // subentra la versione animata, senza mismatch (la struttura DOM di partenza è identica).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Skeleton di cortesia sui cambi di filtro "macro" (categoria/sotto-categoria),
  // non sulla ricerca testuale: digitare deve restare istantaneo.
  const [isFiltering, setIsFiltering] = useState(false);
  const filterMountRef = useRef(true);
  useEffect(() => {
    if (filterMountRef.current) {
      filterMountRef.current = false;
      return;
    }
    setIsFiltering(true);
    const t = setTimeout(() => setIsFiltering(false), 350);
    return () => clearTimeout(t);
  }, [selectedCategory, selectedGroup]);

  // Riporta in cima alla pagina in modo ISTANTANEO. Lo scroll fluido qui è
  // controproducente: partendo dal fondo, mentre la lista si accorcia il browser
  // "clampa" l'animazione in corso sul footer per un istante (flash). Saltando
  // subito a top:0 prima del re-render, la pagina è già in cima quando la lista
  // si accorcia e il footer non compare mai.
  const scrollToCourses = () => {
    // Lo scroll del sito è gestito da Lenis (lib/lenis.js), che mantiene un proprio
    // target interno e pilota la posizione via il suo loop RAF. Usare window.scrollTo
    // non basta: Lenis, che aveva il target in fondo, lo ri-applica dopo
    // l'accorciamento della lista e riporta la pagina sul footer.
    // lenis.scrollTo(0, { immediate: true }) salta in cima E aggiorna il target di Lenis.
    const lenis = getLenis();
    if (lenis) {
      // resize() PRIMA dello scrollTo: dopo l'accorciamento della lista Lenis ha
      // ancora in cache le vecchie dimensioni del documento e il suo loop RAF
      // riporterebbe la pagina verso il fondo. resize() ricalcola i limiti, poi
      // scrollTo(0, immediate) salta in cima aggiornando il target interno.
      lenis.resize();
      lenis.scrollTo(0, { immediate: true });
    } else {
      // Fallback se Lenis non è attivo: behavior:'instant' ignora lo
      // scroll-behavior:smooth globale (globals.css) ed è sincrono.
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  // useLayoutEffect: scatta DOPO l'aggiornamento del DOM ma PRIMA che il browser
  // dipinga. Passando da molti corsi a pochi (es. GOL, Settore Agricolo) la pagina
  // si accorcia e il browser "clampa" la posizione sul footer: riposizionando qui
  // (prima del paint) quel frame sul footer non viene mai mostrato.
  // Il flag evita lo scroll indesiderato al primo caricamento.
  const skipNextScroll = useRef(true);
  useLayoutEffect(() => {
    if (skipNextScroll.current) {
      skipNextScroll.current = false;
      return;
    }
    // Scroll in cima subito (prima del paint).
    scrollToCourses();
    // Dopo l'accorciamento della lista il browser clampa window.scrollY verso il fondo
    // (per ~1 frame) e il loop RAF di Lenis lo adotta. L'evento 'scroll' scatta PRIMA
    // del paint: ri-fissando in cima ad ogni scroll spurio per una breve finestra,
    // quel frame sul footer non viene mai dipinto. Trascorsa la finestra Lenis ha
    // ormai adottato la posizione 0 e resta stabile.
    const pinTop = () => {
      if (window.scrollY !== 0) scrollToCourses();
    };
    window.addEventListener('scroll', pinTop);
    const release = setTimeout(() => window.removeEventListener('scroll', pinTop), 250);
    return () => {
      clearTimeout(release);
      window.removeEventListener('scroll', pinTop);
    };
  }, [selectedCategory, selectedGroup]);

  // Ricerca dalla homepage: ?q=testo&gruppo=fse|obbligatoria|professionale (solo su /corsi). Il vecchio ?categoria= non c'è più:
  // next.config.js lo reindirizza (301) alla pagina di categoria o a /formazione/...
  useEffect(() => {
    if (!router.isReady || categoria) return;
    const { q, gruppo } = router.query;
    if (typeof q === 'string') setSearchTerm(q.slice(0, 100));
    if (typeof gruppo === 'string' && gruppiRicerca[gruppo]) {
      setSelectedGroup(gruppo);
      setSelectedCategory('');
    }
  }, [router.isReady, router.query, categoria]);

  // Reset di tutti i filtri senza ricaricare la pagina (pulisco anche il query param in modo shallow)
  const resetFilters = () => {
    scrollToCourses();
    setSearchTerm('');
    setSelectedCategory('');
    setSelectedGroup('');
    if (router.query.q || router.query.gruppo) {
      router.replace('/corsi', undefined, { shallow: true });
    }
  };

  // Selezione di una macro-categoria dalla sidebar: azzera gli altri filtri
  const selectCategory = (key) => {
    scrollToCourses();
    setSelectedCategory(key);
    setSelectedGroup('');
    if (router.query.q || router.query.gruppo) {
      router.replace('/corsi', undefined, { shallow: true });
    }
  };

  // Corsi raggruppati per famiglia (es. Antincendio Livello 1/2/3 + Aggiornamenti = 1 sola card)
  const courseFamilies = buildCourseFamilies(coursesRaw);

  // Conta le famiglie raggruppate (una card = una famiglia), non i corsi grezzi:
  // coursesData.length include separatamente ogni corso/aggiornamento che invece
  // viene mostrato come un'unica card, causando in sidebar un totale ("102") che
  // non corrispondeva al numero di card realmente in griglia ("51").
  const categoryCounts = {};
  courseFamilies.forEach((f) => {
    categoryCounts[f.categoryKey] = (categoryCounts[f.categoryKey] || 0) + 1;
  });

  const filteredFamilies = courseFamilies.filter((family) => {
    const matchSearch =
      searchTerm === '' ||
      family.titolo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      family.provider.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategory = selectedCategory === '' || family.categoryKey === selectedCategory;
    const matchSub = !categoria || family.subKey === categoria.subKey;
    const matchGroup = selectedGroup === '' || gruppiRicerca[selectedGroup].subs.includes(family.subKey);
    return matchSearch && matchCategory && matchSub && matchGroup;
  });

  return (
    <>
      <Head>
        <title>{categoria ? categoria.title : pagina.seo.titolo || "Corsi di formazione - Alètheia Srl"}</title>
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <Header active="/corsi" />

      {/* HERO */}
      {/* Hero compatta comune (.page-hero in globals.css): stesso gradiente teal di prima */}
      <section className="page-hero page-hero--left">
        <div className="container">
          <div className="page-hero-badge">{T.hero_eyebrow}</div>
          <h1>
              <HeroTitle text={T.hero_titolo} renderHighlight={(w) => <span className="hero-title-mark">{w}</span>} />
            </h1>
          <p>{T.hero_sottotitolo}</p>
        </div>
      </section>

      {/* MAIN CONTENT - wrapper full width con margine laterale DS (120px ≥1280px) */}
      <div className="dark:bg-dark-bg xl:px-[120px]">
      {/* Contenitore DS: max-width 1440px centrato + sidebar 260px sticky + gap 40px + griglia card */}
      <div className="max-w-[1680px] mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-10" style={{ minHeight: '100vh' }}>

        {/* SIDEBAR */}
        {/* Sticky e scorrimento interno solo da 1024px (regola .catalog-sidebar in globals.css): sotto, il layout è a una
            colonna e una sidebar sticky inline copriva le card (telefono, iPad in verticale). */}
        <aside className="catalog-sidebar space-y-4" style={{ height: 'fit-content' }}>
          {/* Search */}
          <div className="bg-white dark:bg-dark-card rounded-2xl p-4 shadow-sm border border-slate-100 dark:border-[rgba(255,255,255,0.08)]">
            <div className="flex items-center gap-3 border border-slate-200 dark:border-gray-600 rounded-xl px-4 py-3 transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
              <i className="fas fa-search text-slate-600 text-sm"></i>
              <input
                type="text"
                placeholder="Cerca corsi..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Cerca un corso"
                className="flex-1 border-none outline-none text-sm text-slate-700 dark:text-gray-200 bg-transparent placeholder:text-slate-600"
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} aria-label="Cancella ricerca" className="text-slate-600 hover:text-slate-600 bg-transparent border-none cursor-pointer">
                  <i className="fas fa-times text-xs"></i>
                </button>
              )}
            </div>
          </div>

          {/* Categories */}
          <div className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-sm border border-slate-100 dark:border-[rgba(255,255,255,0.08)]">
            <h2 className="text-xs font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider mb-4">
              Categorie
            </h2>
            <ul className="space-y-1">
              <li>
                {categoria ? (
                  <Link href="/corsi" className="flex justify-between items-center px-3 py-2.5 rounded-xl cursor-pointer text-sm font-medium transition-colors no-underline text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700">
                    <span className="flex items-center gap-2">Tutti i corsi</span>
                    <span className="text-xs bg-slate-100 dark:bg-gray-700 text-slate-600 dark:text-gray-300 px-2 py-0.5 rounded-full font-semibold">{courseFamilies.length}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={resetFilters}
                    aria-pressed={selectedCategory === '' && selectedGroup === ''}
                    className={`w-full border-0 bg-transparent font-sans text-left flex justify-between items-center px-3 py-2.5 rounded-xl cursor-pointer text-sm font-medium transition-colors ${
                      selectedCategory === '' && selectedGroup === '' ? 'bg-[#018891]/10 dark:bg-[#018891]/10 text-[#006066] dark:text-[#99D1D5]' : 'text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">Tutti i corsi</span>
                    <span className="text-xs bg-slate-100 dark:bg-gray-700 text-slate-600 dark:text-gray-300 px-2 py-0.5 rounded-full font-semibold">{courseFamilies.length}</span>
                  </button>
                )}
              </li>
              {/* Separatore */}
              <li className="border-t border-slate-100 dark:border-gray-700 my-1.5 pointer-events-none" />
              {Object.entries(categoryMeta).map(([key, cat]) => {
                const href = hrefMacro[key];
                const attiva = href ? categoria?.macroKey === key : selectedCategory === key;
                const classi = `flex justify-between items-center px-3 py-2.5 rounded-xl cursor-pointer text-sm font-medium transition-colors ${
                  attiva ? 'bg-[#018891]/10 dark:bg-[#018891]/10 text-[#006066] dark:text-[#99D1D5]' : 'text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-700'
                }`;
                const contenuto = (
                  <>
                    <span className="flex items-center gap-2">{cat.name}</span>
                    <span className="text-xs bg-slate-100 dark:bg-gray-700 text-slate-600 dark:text-gray-300 px-2 py-0.5 rounded-full font-semibold">
                      {categoryCounts[key] || 0}
                    </span>
                  </>
                );
                return (
                  <li key={key}>
                    {href ? (
                      // prefetch={false}: due categorie (patentino fitosanitario, alimentarista) sono schede di /corsi/[slug], il cui chunk pesa 122 KB
                      // compressi; senza questo Next lo scaricava comunque da qui. Resta il prefetch al mouse e al tocco.
                      <Link href={href} prefetch={false} className={`${classi} no-underline`} aria-current={attiva ? 'page' : undefined}>{contenuto}</Link>
                    ) : (
                      <button type="button" onClick={() => selectCategory(key)} aria-pressed={attiva} className={`w-full border-0 bg-transparent font-sans text-left ${classi}`}>{contenuto}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* CTA box */}
          <div
            className="rounded-2xl p-5 text-white text-center"
            style={{ background: 'linear-gradient(135deg, var(--primary-fill) 0%, #006B73 100%)' }}
          >
            <p className="text-sm font-semibold mb-1">Hai bisogno di aiuto?</p>
            <p className="text-xs text-white/75 mb-4">Il nostro team è a tua disposizione</p>
            <a
              href="tel:+390932862613"
              className="inline-flex items-center justify-center bg-white text-primary-text text-xs font-bold px-4 min-h-9 rounded-full hover:bg-slate-50 transition-colors no-underline whitespace-nowrap"
            >
              <i className="fas fa-phone mr-1.5"></i> Chiamaci
            </a>
          </div>
        </aside>

        {/* COURSE GRID - min-height: garantisce spazio sufficiente per portare la
            griglia in cima anche con pochi corsi, evitando il "clamp" sul footer */}
        <main id="contenuto" ref={gridRef} style={{ scrollMarginTop: '100px' }}>
          {/* Result header */}
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-slate-600 dark:text-gray-400">
              <span className="font-bold text-slate-800 dark:text-gray-100">{filteredFamilies.length}</span>{' '}
              {filteredFamilies.length === 1 ? 'corso trovato' : 'corsi trovati'}
              {selectedCategory && ` in "${categoryMeta[selectedCategory]?.name}"`}
              {categoria && ` in "${categoria.nome}"`}
              {selectedGroup && ` in "${gruppiRicerca[selectedGroup].name}"`}
            </p>
            {(searchTerm || selectedCategory || selectedGroup) && (
              <button
                onClick={resetFilters}
                className="text-xs text-primary font-semibold hover:underline bg-transparent border-none cursor-pointer"
              >
                Rimuovi filtri
              </button>
            )}
          </div>

          {isFiltering ? (
            <div className="catalog-grid grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
              {Array.from({ length: Math.min(filteredFamilies.length || 6, 6) }).map((_, i) => (
                <CourseSkeleton key={i} />
              ))}
            </div>
          ) : filteredFamilies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <p className="text-slate-600 dark:text-gray-300 text-lg font-medium">Nessun corso trovato</p>
              <p className="text-slate-600 dark:text-gray-500 text-sm mt-1">Prova a modificare i filtri di ricerca</p>
            </div>
          ) : (
            // Raggruppa per categoria (nell'ordine di categoryMeta) con un'intestazione di
            // sezione per gruppo, invece di un'unica griglia indistinta. Quando è attivo un
            // filtro di categoria specifico il risultato è un solo gruppo, quindi
            // l'intestazione è comunque coerente col titolo mostrato sopra.
            Object.entries(categoryMeta)
              .map(([key, meta]) => ({ key, meta, items: filteredFamilies.filter((f) => f.categoryKey === key) }))
              .filter((g) => g.items.length > 0)
              .map((group) => (
                <div key={group.key} className="mb-10 last:mb-0">
                  <h2 className="flex items-center gap-2.5 text-slate-900 dark:text-white" style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '1.1rem' }}>
                    <i className={`${group.meta.icon} text-primary-text dark:text-primary-on-dark`} style={{ fontSize: '0.95rem' }} aria-hidden="true"></i>
                    {group.meta.name}
                    <span className="text-slate-600 dark:text-gray-400" style={{ fontSize: '0.85rem', fontWeight: 600 }}>({group.items.length})</span>
                  </h2>
                  {mounted ? (
                    <motion.div layout className="catalog-grid grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
                      <AnimatePresence mode="popLayout">
                        {group.items.map((family, i) => (
                          <motion.div
                            key={family.slug}
                            layout
                            className="h-full"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{
                              layout: GRID_SPRING,
                              opacity: { duration: 0.25, ease: 'easeOut', delay: Math.min(i, 8) * 0.03 },
                            }}
                          >
                            <Reveal className="h-full">
                              <CourseFamilyCard family={family} />
                            </Reveal>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </motion.div>
                  ) : (
                    // Prerendering (SSG) e primo paint prima dell'hydration: stessa griglia,
                    // senza framer-motion (vedi commento su `mounted` sopra).
                    <div className="catalog-grid grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
                      {group.items.map((family) => (
                        <div key={family.slug} className="h-full">
                          <Reveal className="h-full">
                            <CourseFamilyCard family={family} />
                          </Reveal>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
          )}
        </main>
      </div>
      </div>
      <Footer />
    </>
  );
}
