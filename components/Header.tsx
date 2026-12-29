import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useTheme } from '../context/ThemeContext';
import ThemeToggle from './ThemeToggle';
import { useSiteOptions } from '../context/SiteOptionsContext';
import { getLenis } from '../lib/lenis';

interface HeaderProps {
  active?: string;
  solid?: boolean;
}

// Voci di menu, gruppi del mega-menu "Formazione" e pulsanti arrivano dalle opzioni globali (WordPress o data/site-options.js).
// I gruppi sono l'unica fonte dati condivisa tra il mega-menu desktop e la schermata Formazione del menu mobile
// (sotto i 1024px il mega-menu passa a position:static e finisce dietro l'overlay fisso del menu mobile, non
// cliccabile, quindi su mobile serve una resa alternativa).

const isExternal = (href: string) => /^https?:\/\//.test(href);

// Elementi raggiungibili con Tab e davvero visibili dentro un contenitore.
const visibili = (radice: Element) =>
  Array.from(radice.querySelectorAll<HTMLElement>('a[href], button')).filter(
    (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
  );

export default function Header({ active, solid = false }: HeaderProps) {
  const { header } = useSiteOptions();
  const FORMAZIONE_GROUPS = header.formazione;
  const themeCtx = useTheme();
  const theme = themeCtx?.theme;
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [formazioneOpen, setFormazioneOpen] = useState(false);
  // Solo mobile: "Formazione" apre una seconda schermata dedicata dentro il menu
  // a tutto schermo (con pulsante "Torna al menu"), invece di un accordion inline
  // che allungherebbe troppo il menu principale.
  const [mobileFormazioneScreen, setMobileFormazioneScreen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Un solo sottomenu aperto alla volta: si memorizza l'href del gruppo aperto.
  const [openSub, setOpenSub] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleSubDropdown = (key: string) => {
    setOpenSub((prev) => (prev === key ? null : key)); // apre quella cliccata e chiude le altre
  };

  useEffect(() => {
    function handleClickOutside(e: Event) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      const headerEl = document.querySelector('.site-header');
      if (headerEl && !headerEl.contains(e.target as Node)) setFormazioneOpen(false);
    }
    // 'pointerdown' e non 'mousedown': su iOS/iPadOS Safari i tocchi su elementi non interattivi non generano
    // mousedown, quindi toccando fuori il mega-menu e il menu "Piattaforma" restavano aperti. pointerdown scatta
    // per mouse, tocco e penna.
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  // Menu mobile aperto: la pagina sotto non deve scorrere (prima scorreva di centinaia di px) e Escape lo chiude
  // restituendo il focus all'hamburger. Lenis muove la pagina con scroll programmatico, che overflow:hidden non
  // ferma: va fermato anche lui (stop/start).
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const html = document.documentElement;
    const overflowPrima = html.style.overflow;
    html.style.overflow = 'hidden';
    getLenis()?.stop();
    // Il resto della pagina è coperto dal menu: non deve ricevere il focus né essere letto.
    const header = hamburgerRef.current?.closest('header');
    const coperti = Array.from(document.querySelectorAll('main, footer, .chatbot-root')).filter(
      (el) => header && !el.contains(header) && !el.hasAttribute('inert'),
    );
    coperti.forEach((el) => el.setAttribute('inert', ''));
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileFormazioneScreen(false);
        hamburgerRef.current?.focus();
        return;
      }
      // Tab gira tra la X e le voci del menu (nel DOM la X viene dopo il menu).
      const nav = document.getElementById('mainNav');
      if (e.key !== 'Tab' || !nav || !hamburgerRef.current) return;
      const voci = [hamburgerRef.current, ...visibili(nav)];
      const i = voci.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      voci[(i + (e.shiftKey ? -1 : 1) + voci.length) % voci.length].focus();
    }
    // Se la finestra diventa larga il menu mobile sparisce: va chiuso, altrimenti la pagina resta inerte.
    const largo = window.matchMedia('(min-width: 1024px)');
    const alCambio = () => { if (largo.matches) setMenuOpen(false); };
    largo.addEventListener('change', alCambio);
    document.addEventListener('keydown', onKey);
    return () => {
      coperti.forEach((el) => el.removeAttribute('inert'));
      largo.removeEventListener('change', alCambio);
      html.style.overflow = overflowPrima;
      getLenis()?.start();
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Passando dalla schermata principale a «Formazione» (e ritorno) la voce col focus sparisce: il focus va nella nuova schermata.
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const indietroRef = useRef<HTMLButtonElement>(null);
  const schermataPrima = useRef(false);
  useEffect(() => {
    if (schermataPrima.current === mobileFormazioneScreen) return;
    schermataPrima.current = mobileFormazioneScreen;
    if (menuOpen) (mobileFormazioneScreen ? indietroRef : triggerRef).current?.focus();
  }, [mobileFormazioneScreen, menuOpen]);

  // Mega-menu e menu «Piattaforma»: Esc li chiude e riporta il focus al loro pulsante. Il mega-menu nel DOM sta dopo tutta la barra:
  // Tab dal pulsante «Formazione» vi entra subito e all'ultima voce prosegue con la voce di menu successiva.
  const megaRef = useRef<HTMLDivElement>(null);
  const piattaformaRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!formazioneOpen && !dropdownOpen) return;
    function onKey(e: KeyboardEvent) {
      const attivo = document.activeElement as HTMLElement | null;
      if (e.key === 'Escape') {
        if (formazioneOpen) {
          if (megaRef.current?.contains(attivo)) triggerRef.current?.focus();
          setFormazioneOpen(false);
        }
        if (dropdownOpen) {
          if (dropdownRef.current?.contains(attivo)) piattaformaRef.current?.focus();
          setDropdownOpen(false);
        }
        return;
      }
      const mega = megaRef.current;
      const trigger = triggerRef.current;
      const header = trigger?.closest('header');
      if (e.key !== 'Tab' || !formazioneOpen || !mega || !trigger || !header) return;
      const voci = visibili(mega);
      const barra = visibili(header).filter((el) => !mega.contains(el));
      const dopo = barra[barra.indexOf(trigger) + 1];
      let meta: HTMLElement | undefined;
      if (!e.shiftKey && attivo === trigger) meta = voci[0];
      else if (e.shiftKey && attivo === voci[0]) meta = trigger;
      else if (!e.shiftKey && attivo === voci[voci.length - 1]) { meta = dopo; setFormazioneOpen(false); }
      else if (e.shiftKey && attivo === dopo) meta = voci[voci.length - 1];
      if (meta) { e.preventDefault(); meta.focus(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [formazioneOpen, dropdownOpen]);

  useEffect(() => {
    function handleScroll() { setScrolled(window.scrollY > 60); }
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isLight = scrolled || formazioneOpen || solid;
  // Colore icone/hamburger: la CSS gestisce già i link nav e il telefono (classi
  // .scrolled / --solid, con varianti html.dark dedicate). Le icone sciolte (tema,
  // carrello, hamburger) non hanno equivalente CSS, quindi vanno calcolate qui
  // tenendo conto sia dello stato scrolled/solid sia del tema attivo.
  const iconColor = isLight ? (theme === 'dark' ? '#F8FAFC' : '#0F172A') : '#FFFFFF';

  const links = header.links;

  return (
    <>
    <header
      className={`site-header${isLight ? ' scrolled' : ''}${formazioneOpen ? ' menu-is-open' : ''}${solid ? ' site-header--solid' : ''}${menuOpen ? ' mobile-nav-open' : ''}`}
      onBlur={(e) => {
        // Il focus esce dall'header: i menu a tendina si chiudono.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) { setFormazioneOpen(false); setDropdownOpen(false); }
      }}
      style={solid ? { background: '#ffffff', backdropFilter: 'none', WebkitBackdropFilter: 'none', boxShadow: '0 2px 20px rgba(0,0,0,0.08)' } : undefined}
    >
      <div className="container">
        {/* LOGO */}
        <div className="logo">
          <a href="/" aria-label="Vai alla homepage" style={{ display: 'inline-flex' }}>
            <Image
              src={theme === 'dark' ? '/logo-white.png' : '/logo.png'}
              alt="Alètheia"
              width={200}
              height={80}
              priority
              style={{ height: '80px', width: 'auto' }}
            />
          </a>
        </div>

        {/* NAV */}
        <nav
          className={`navbar${menuOpen ? ' navbar-open' : ''}${mobileFormazioneScreen ? ' navbar-screen-formazione' : ''}`}
          id="mainNav"
        >
          {/* Schermata principale: su desktop è la barra orizzontale normale (i
              wrapper spariscono via display:contents), su mobile è la lista di
              link a tutto schermo. Nascosta su mobile mentre è attiva la
              sotto-schermata "Formazione" (vedi .navbar-screen-formazione in CSS). */}
          <div className="navbar-screen-main">
            {links.map((link) => {
              if (!link.href) {
                // Voce senza URL = apre il mega-menu Formazione
                return (
                  <a
                    key={link.label}
                    href="/#formazione"
                    ref={triggerRef}
                    role="button"
                    className=""
                    onKeyDown={(e) => { if (e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
                    aria-expanded={formazioneOpen}
                    aria-haspopup="true"
                    onClick={(e) => {
                      e.preventDefault();
                      if (menuOpen) {
                        // Mobile: apre la sotto-schermata dedicata invece del mega-menu
                        // desktop (che sotto i 1024px finirebbe nascosto dietro l'overlay).
                        setMobileFormazioneScreen(true);
                      } else {
                        setFormazioneOpen(!formazioneOpen);
                      }
                    }}
                  >
                    {link.label}
                    <i className="fas fa-chevron-right navbar-formazione-caret" aria-hidden="true"></i>
                  </a>
                );
              }
              return (
                <a
                  key={link.label}
                  href={link.href}
                  className={active === link.href ? 'active' : ''}
                  onClick={() => {
                    setMenuOpen(false);
                    setFormazioneOpen(false);
                  }}
                >
                  {link.label}
                </a>
              );
            })}
            <a
              href={header.ctaLavoro.href}
              {...(isExternal(header.ctaLavoro.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="navbar-mobile-cta"
              onClick={() => { setMenuOpen(false); setFormazioneOpen(false); }}
            >
              {header.ctaLavoro.label}
            </a>
          </div>

          {/* Sotto-schermata "Formazione": solo mobile, sostituisce la lista
              principale invece di espandersi in un accordion (che allungherebbe
              troppo il menu). Nascosta di default via CSS, mostrata solo sotto i
              1024px quando .navbar-screen-formazione è attiva. */}
          <div className="navbar-screen-formazione-panel">
            <button
              type="button"
              ref={indietroRef}
              className="navbar-back-btn"
              onClick={() => setMobileFormazioneScreen(false)}
            >
              <i className="fas fa-arrow-left" aria-hidden="true"></i> Torna al menu
            </button>
            {/* Come nel mega-menu desktop (colonna Calendario): link alla pagina con tutti i corsi. In CIMA alla schermata: in fondo alla lista lunga (~760px) restava fuori vista e andava cercato scorrendo */}
            <a
              href={header.megaCorsiBtn.href}
              className="navbar-formazione-calendar navbar-formazione-corsi"
              onClick={() => { setMenuOpen(false); setMobileFormazioneScreen(false); }}
            >
              {header.megaCorsiBtn.label} <i className="fas fa-arrow-right" aria-hidden="true"></i>
            </a>
            {FORMAZIONE_GROUPS.map((group) => (
              <div key={group.href} className="navbar-formazione-group">
                <a
                  href={group.href}
                  onClick={() => { setMenuOpen(false); setMobileFormazioneScreen(false); }}
                >
                  {group.title}
                </a>
                <div className="navbar-formazione-sublinks">
                  {group.items.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => { setMenuOpen(false); setMobileFormazioneScreen(false); }}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>
            ))}
            <a
              href={header.megaCalendario.btn.href}
              className="navbar-formazione-calendar"
              onClick={() => { setMenuOpen(false); setMobileFormazioneScreen(false); }}
            >
              {header.megaCalendario.btn.label} <i className="fas fa-arrow-right" aria-hidden="true"></i>
            </a>
          </div>
        </nav>

        {/* HEADER RIGHT */}
        <div className="header-right">
          <ThemeToggle color={iconColor} />
          <a
            href={header.ctaLavoro.href}
            {...(isExternal(header.ctaLavoro.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="cta-nav-btn-outline"
            style={{ color: iconColor }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#027F87'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = iconColor; }}
          >
            {header.ctaLavoro.label}
          </a>
          <div className="cta-dropdown" ref={dropdownRef}>
            <button
              ref={piattaformaRef}
              aria-expanded={dropdownOpen}
              className="cta-nav-btn-outline"
              style={{ color: iconColor }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#027F87'; e.currentTarget.style.color = '#fff'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = iconColor; }}
              onClick={() => setDropdownOpen(!dropdownOpen)}
            >
              Piattaforma
            </button>
            {dropdownOpen && (
              <div className="cta-dropdown-menu">
                <a
                  href={header.elearning.href}
                  {...(isExternal(header.elearning.href) ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="cta-dropdown-item"
                >
                  {header.elearning.label}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* HAMBURGER */}
        <button
          ref={hamburgerRef}
          className={`hamburger${menuOpen ? ' hamburger-open' : ''}`}
          onClick={() => {
            setMenuOpen(!menuOpen);
            setMobileFormazioneScreen(false);
          }}
          aria-label={menuOpen ? 'Chiudi menu' : 'Apri menu'}
          aria-expanded={menuOpen}
          aria-controls="mainNav"
          style={{ zIndex: 200 }}
        >
          {/* A menu aperto la "X" sta sempre sopra l'overlay scuro a schermo intero
              (stesso gradiente in entrambi i temi, vedi .navbar), quindi va sempre
              chiara - non dipende da `theme` come nello stato chiuso, dove invece
              l'icona sta sopra l'header e ne segue lo sfondo variabile. */}
          <span style={{ background: menuOpen ? '#FFFFFF' : iconColor }}></span>
          <span style={{ background: menuOpen ? '#FFFFFF' : iconColor }}></span>
          <span style={{ background: menuOpen ? '#FFFFFF' : iconColor }}></span>
        </button>
      </div>

      {/* MEGA MENU */}
      {formazioneOpen && (
        <div className="mega-menu-dropdown" ref={megaRef}>
          <div className="mega-menu-container">
            {FORMAZIONE_GROUPS.map((group) => (
              <div key={group.href} className="mega-col-links">
                <div className="sub-dropdown-wrapper">
                  <div className="sub-dropdown-toggle-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <a
                      href={group.href}
                      onClick={() => setFormazioneOpen(false)}
                      className="text-slate-900 dark:text-white"
                      style={{ fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem' }}
                    >
                      {group.title}
                    </a>
                    <button
                      className="sub-dropdown-toggle-icon text-primary-text dark:text-primary-on-dark"
                      onClick={() => toggleSubDropdown(group.href)}
                      aria-label={`Espandi sottomenu ${group.title}`}
                      aria-expanded={openSub === group.href}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
                    >
                      ▾
                    </button>
                  </div>
                  <div className={`sub-dropdown-menu${openSub === group.href ? ' open' : ''}`}>
                    {group.items.map((item) => (
                      <a key={item.href} href={item.href} onClick={() => setFormazioneOpen(false)}>{item.label}</a>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            {/* Col 4: Calendario */}
            <div className="mega-col-info">
              <h3>{header.megaCalendario.titolo}</h3>
              <p>{header.megaCalendario.testo}</p>
              <a href={header.megaCalendario.btn.href} className="mega-calendar-btn" onClick={() => setFormazioneOpen(false)}>
                {header.megaCalendario.btn.label}
              </a>
              <a
                href={header.megaCorsiBtn.href}
                onClick={() => setFormazioneOpen(false)}
                className="text-primary-text dark:text-primary-on-dark"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.85rem', fontSize: '0.85rem', fontWeight: 700, textDecoration: 'none' }}
              >
                {header.megaCorsiBtn.label} <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>

    </>
  );
}
