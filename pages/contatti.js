import Head from 'next/head';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { darkTokens } from '../lib/darkTokens';
import { useConsenso } from '../lib/use-consenso';
import { getSedi } from '../lib/wp-sedi';
import { isrOptions } from '../lib/wp';
import { useSiteOptions } from '../context/SiteOptionsContext';
import { getPagina } from '../lib/wp-pagine';
import HeroTitle from '../components/HeroTitle';
import { withSiteOptions } from '../lib/wp-site';
import { validaModulo } from '../lib/moduli';
import { useInvioModulo } from '../lib/use-invio-modulo';
import { useFocusPrimoErrore } from '../lib/campo-accessibile';
import EsitoModulo from '../components/EsitoModulo';
import CampoTrappola from '../components/CampoTrappola';

// Telefono ed email seguono l'identità del sito (opzioni globali); gli orari, in questa pagina, hanno un formato proprio.
function buildInfoItems(identita) {
  return [
    {
      icon: 'fas fa-phone',
      label: 'Telefono',
      value: identita.telefono,
      href: `tel:${identita.telefono.replace(/[^+\d]/g, '')}`,
      linkLabel: 'Chiama ora',
    },
    {
      icon: 'fas fa-envelope',
      label: 'Email',
      value: identita.email,
      href: `mailto:${identita.email}`,
      linkLabel: 'Scrivi ora',
    },
    {
      icon: 'fas fa-clock',
      label: 'Orari',
      value: 'Lun - Ven: 9:00-13:00 / 14:00-18:00',
      href: null,
      linkLabel: null,
    },
  ];
}

// Unica fonte per title/description della pagina: usati sia nel <title> reale
// sia nei dati SEO della pagina (SeoCentrale), così il testo non è scritto due volte nel markup.
const PAGE_TITLE = 'Contatti - Alètheia Srl';
const PAGE_DESCRIPTION = "Contatta Alètheia Srl: sede a Vittoria (RG), telefono +39 0932 862613, email info@aletheiasrl.it. Formazione professionale e agenzia per il lavoro in Sicilia.";

// Sedi: WordPress (CPT sede) se WP_URL è impostato, altrimenti data/sedi.js (vedi lib/wp-sedi.ts).
async function getPageStaticProps() {
  return { props: { pagina: await getPagina('contatti'), sedi: await getSedi() }, ...isrOptions() };
}

export default function Contatti({ sedi: SEDI, pagina }) {
  const T = pagina.testi;
  const { identita, contatti, seo } = useSiteOptions();
  const INFO_ITEMS = buildInfoItems(identita);
  const [activeSede, setActiveSede] = useState(0);
  // La mappa Google Maps carica contenuti di terze parti: si vede solo con il consenso alla categoria «Contenuti incorporati»
  // (banner cookie) oppure dopo un clic esplicito su «Mostra la mappa», che vale solo per questa visita e non salva nessun consenso.
  const consenso = useConsenso();
  const [mappaRichiesta, setMappaRichiesta] = useState(false);
  const mapsConsent = !!consenso?.embeds || mappaRichiesta;
  const [form, setForm] = useState({
    nome: '',
    cognome: '',
    email: '',
    telefono: '',
    motivo: '',
    messaggio: '',
    privacy: false,
  });
  const [errors, setErrors] = useState({});
  useFocusPrimoErrore(errors);
  const router = useRouter();

  // ?corso=<titolo>: i corsi finanziati/gratuiti ("Richiedi informazioni") arrivano qui con il titolo nell'indirizzo, come
  // il preventivo. Si precompilano oggetto e messaggio, senza mai sovrascrivere ciò che l'utente ha già scritto.
  useEffect(() => {
    if (!router.isReady) return;
    const { corso } = router.query;
    const titolo = typeof corso === 'string' ? corso.trim().slice(0, 200) : '';
    if (!titolo) return;
    setForm((p) => ({
      ...p,
      motivo: p.motivo || (contatti.motivi.includes('Informazioni su un corso') ? 'Informazioni su un corso' : p.motivo),
      messaggio: p.messaggio || `Buongiorno, vorrei ricevere informazioni sul corso «${titolo}».`,
    }));
  }, [router.isReady, router.query]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hoveredBtn, setHoveredBtn] = useState(false);
  // Invio reale: il server (pages/api/moduli/contatti) risponde "ok" solo se Resend ha accettato l'email.
  const { inviando: isSubmitting, esito, invia, azzera } = useInvioModulo('contatti', identita.email);
  const sent = esito?.stato === 'ok';

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Regole condivise con il server: lib/moduli.ts
    const errs = validaModulo('contatti', form);
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    const r = await invia(e.currentTarget, form);
    if (r.stato === 'errori') setErrors(r.errori);
  };

  return (
    <>
      <Head>
        <title>{PAGE_TITLE}</title>
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <Header active="/contatti" />

      <main id="contenuto">

      <style jsx>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fade-up   { animation: fadeUp 0.55s ease-out forwards; }
        .fade-up-1 { animation-delay: 0.08s; opacity: 0; }
        .fade-up-2 { animation-delay: 0.18s; opacity: 0; }
        .fade-up-3 { animation-delay: 0.28s; opacity: 0; }

        .contatti-layout {
          display: grid;
          grid-template-columns: 1fr 1.6fr;
          gap: 3rem;
          align-items: stretch;
        }
        @media (max-width: 900px) {
          .contatti-layout { grid-template-columns: 1fr; }
        }

        .info-card {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
          padding: 1.25rem;
          border-radius: 1.25rem;
        }

        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
        }
        @media (max-width: 600px) {
          .form-row { grid-template-columns: 1fr; }
        }

        .field label {
          display: block;
          font-size: 0.8rem;
          font-weight: 700;
          margin-bottom: 0.4rem;
        }
        .field input,
        .field select,
        .field textarea {
          width: 100%;
          padding: 0.7rem 1rem;
          border: 1.5px solid #E2E8F0;
          border-radius: 0.75rem;
          font-size: 0.9rem;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          font-family: inherit;
          box-sizing: border-box;
        }
        .field input:focus,
        .field select:focus,
        .field textarea:focus {
          border-color: #008C95;
          box-shadow: 0 0 0 3px rgba(0,140,149,0.12);
        }
        .field input.error,
        .field select.error,
        .field textarea.error {
          border-color: #EF4444;
        }
        .field .err-msg {
          font-size: 0.73rem;
          color: #EF4444;
          margin-top: 0.25rem;
          display: flex;
          align-items: center;
          gap: 0.3rem;
        }
        .field textarea { resize: vertical; min-height: 130px; }
        .field select {
          appearance: none;
          cursor: pointer;
          /* spazio a destra per non far sovrapporre il testo lungo delle option alla freccia */
          padding-right: 2.5rem;
        }
        .field-select-wrap { position: relative; }
        .field-select-wrap::after {
          content: '\f078';
          content: '\f078' / ''; /* freccia decorativa: non letta; dove «/» non è supportato vale la riga sopra */
          font-family: 'Font Awesome 6 Free';
          font-weight: 900;
          position: absolute;
          right: 1rem;
          top: 50%;
          transform: translateY(-50%);
          font-size: 0.7rem;
          color: #94a3b8;
          pointer-events: none;
        }
        :global(html.dark) .field-select-wrap::after {
          color: #64748b;
        }

        .submit-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.55rem;
          height: var(--btn-height-lg);
          padding: 0 2.25rem;
          border-radius: var(--btn-radius);
          background: var(--primary-text-on-light); /* WCAG AA: bianco su #04767D 5,38:1 (su #008C95 4,04:1) */
          color: #fff;
          font-weight: 700;
          font-size: 0.95rem;
          border: none;
          cursor: pointer;
          box-shadow: 0 4px 24px rgba(0,140,149,0.35);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          font-family: inherit;
          width: 100%;
          justify-content: center;
        }
        .submit-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 32px rgba(0,140,149,0.5);
        }
        .submit-btn:disabled {
          cursor: not-allowed;
          opacity: 0.85;
          transform: none;
        }
        .submit-spinner {
          width: 15px;
          height: 15px;
          border: 2px solid rgba(255,255,255,0.4);
          border-top-color: #fff;
          border-radius: 50%;
          animation: submit-spin 0.7s linear infinite;
          flex-shrink: 0;
        }
        @keyframes submit-spin {
          to { transform: rotate(360deg); }
        }

        .sedi-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
        }

        /* Area cliccabile di "Apri in Maps" di almeno 44px di altezza sui telefoni, senza cambiare l'aspetto: la estende un pseudo-elemento
           trasparente (il testo è alto ~17px), come per i link del footer (vedi "Touch" in globals.css). */
        .sede-maps-link { position: relative; }
        @media (max-width: 767.98px) {
          .sede-maps-link::after { content: ''; position: absolute; left: 0; right: -8px; top: -14px; bottom: -14px; }
        }

        .sede-card {
          padding: 1rem 1.1rem;
          border-radius: 1rem;
          border: 2px solid transparent;
          cursor: pointer;
          transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
          text-align: left;
          background: none;
          font-family: inherit;
          width: 100%;
        }
        .sede-card:hover {
          transform: translateY(-2px);
        }
        .sede-select {
          display: block; width: 100%; padding: 0; margin: 0; border: 0; background: none;
          font: inherit; color: inherit; text-align: left; cursor: pointer;
        }
        .sede-select:focus-visible { outline: 2px solid var(--primary-text); outline-offset: 4px; border-radius: 0.5rem; }
        .sede-card.active {
          box-shadow: 0 4px 18px rgba(0,140,149,0.18);
        }
      `}</style>

      {/* ── HERO ── */}
      <section className="page-hero page-hero--dark page-hero--left">
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 60% 50% at 80% 20%, rgba(16,185,129,0.12) 0%, transparent 70%)' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 40% 40% at 10% 80%, rgba(0,140,149,0.1) 0%, transparent 70%)' }} />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <div className="page-hero-badge fade-up">{T.hero_eyebrow}</div>

          <h1 className="fade-up fade-up-1" style={{ maxWidth: '650px' }}>
              <HeroTitle text={T.hero_titolo} renderHighlight={(w) => <span className="hero-title-mark">{w}</span>} />
            </h1>

          <p className="fade-up fade-up-2" style={{
            fontSize: 'clamp(1rem, 2vw, 1.15rem)',
            color: 'rgba(255,255,255,0.68)',
            maxWidth: '800px',
            lineHeight: 1.75,
          }}>{T.hero_sottotitolo}</p>
        </div>
      </section>

      {/* ── CORPO ── */}
      <section className="bg-slate-50 dark:bg-dark-bg" style={{ padding: '5rem 0' }}>
        <div className="container">
          {/* Titolo FUORI dal flex container */}
          <div style={{ marginBottom: '2rem' }}>
            <span className="text-primary-text dark:text-primary-on-dark" style={{ display: 'inline-block', fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Dove siamo
            </span>
            <h2 className="text-slate-900 dark:text-white" style={{ fontSize: '1.4rem', fontWeight: 900, margin: '0 0 0.5rem', lineHeight: 1.25 }}>
              Vieni a trovarci
            </h2>
            <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.88rem', lineHeight: 1.7, margin: 0 }}>
              Siamo presenti in quattro sedi in provincia di Ragusa. Puoi contattarci telefonicamente, via email o compilando il modulo.
            </p>
          </div>

          <div className="contatti-layout">

            {/* ── Colonna sinistra: info ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', alignSelf: 'stretch' }}>

              {/* Info cards: telefono, email, orari */}
              {INFO_ITEMS.map((item, i) => (
                <div key={i} className="info-card bg-white dark:bg-[#1c2423] border border-slate-200 dark:border-[#2a3433]">
                  <div className="bg-[#018891]/10 dark:bg-[#018891]/10" style={{
                    width: '44px', height: '44px', borderRadius: '12px', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <i className={`${item.icon} text-primary-text dark:text-primary-on-dark`} style={{ fontSize: '1rem' }}></i>
                  </div>
                  <div>
                    <p className="text-slate-600 dark:text-gray-300" style={{ margin: '0 0 0.2rem', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                      {item.label}
                    </p>
                    <p className="text-slate-900 dark:text-white" style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600, lineHeight: 1.4 }}>
                      {item.value}
                    </p>
                    {item.href && (
                      <a href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="text-primary-text dark:text-primary-on-dark hover:text-[#04767D] dark:hover:text-[#99D1D5]" style={{ fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none', marginTop: '0.2rem', display: 'inline-block' }}>
                        {item.linkLabel} <span aria-hidden="true">→</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}

              {/* Sedi - griglia 2×2 */}
              <div>
                <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 0.65rem' }}>
                  Le nostre sedi
                </p>
                <div className="sedi-grid">
                  {SEDI.map((sede, i) => (
                    <div
                      key={sede.città}
                      onClick={() => setActiveSede(i)}
                      className={`sede-card ${activeSede === i ? 'active bg-[#018891]/8 dark:bg-[#018891]/10 border-[#018891] dark:border-primary-on-dark' : 'bg-white dark:bg-[#1c2423] border-slate-200 dark:border-[#2a3433] hover:border-[#018891]/50 dark:hover:border-primary-on-dark/50'}`}
                    >
                      {/* Il pulsante di selezione e il link a Maps sono fratelli: un controllo dentro un altro non è accessibile (WCAG 4.1.2) */}
                      <button type="button" className="sede-select" aria-pressed={activeSede === i} onClick={() => setActiveSede(i)}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                        <i
                          className="fas fa-map-marker-alt"
                          style={{ fontSize: '0.8rem', color: activeSede === i ? 'var(--primary-text)' : '#94a3b8', flexShrink: 0, transition: 'color 0.2s' }}
                        ></i>
                        <span
                          className={activeSede === i ? 'text-primary-text dark:text-primary-on-dark' : 'text-slate-900 dark:text-white'}
                          style={{ fontWeight: 800, fontSize: '0.88rem', transition: 'color 0.2s' }}
                        >
                          {sede.città}
                        </span>
                      </span>
                      <span className="text-slate-600 dark:text-gray-300" style={{ display: 'block', margin: 0, fontSize: '0.75rem', lineHeight: 1.45, paddingLeft: '1.3rem' }}>
                        {sede.indirizzo}
                      </span>
                      </button>
                      {/* "Apri in Maps": su tutte le sedi (prima solo sulla selezionata, cioè Vittoria all'apertura della pagina) */}
                      <a
                        href={sede.mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="sede-maps-link text-primary-text dark:text-primary-on-dark"
                        aria-label={`Apri in Maps: sede di ${sede.città}`}
                        style={{ fontSize: '0.7rem', fontWeight: 700, textDecoration: 'none', display: 'inline-block', marginTop: '0.4rem', paddingLeft: '1.3rem' }}
                      >
                        Apri in Maps <span aria-hidden="true">→</span>
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mappa embed - aggiornata in base alla sede selezionata */}
              <div className="border border-slate-200 dark:border-[#2a3433]" style={{ flex: 1, minHeight: '200px', borderRadius: '1.25rem', overflow: 'hidden' }}>
                {mapsConsent ? (
                  <iframe
                    key={activeSede}
                    title={`Sede Alètheia Srl - ${SEDI[activeSede].città}`}
                    src={SEDI[activeSede].mapsEmbed}
                    width="100%"
                    height="100%"
                    style={{ border: 0, display: 'block', minHeight: '200px' }}
                    allowFullScreen=""
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div
                    className="bg-slate-50 dark:bg-[#1c2423] text-slate-600 dark:text-gray-300"
                    style={{ width: '100%', height: '100%', minHeight: '200px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '1.5rem', textAlign: 'center' }}
                  >
                    <i className="fas fa-map-location-dot" style={{ fontSize: '1.5rem', color: 'var(--primary)' }}></i>
                    <p style={{ margin: 0, fontSize: '0.85rem', maxWidth: '280px' }}>
                      La mappa è un contenuto di Google Maps e usa cookie di terze parti: la mostriamo solo se lo vuoi.
                    </p>
                    <button
                      type="button"
                      onClick={() => setMappaRichiesta(true)}
                      className="btn btn-outline btn-sm"
                    >
                      Mostra la mappa
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ── Colonna destra: form ── */}
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-[rgba(255,255,255,0.08)]" style={{
              borderRadius: '1.5rem',
              padding: '2.5rem',
              boxShadow: '0 4px 30px rgba(0,0,0,0.05)',
              alignSelf: 'stretch',
              // Dopo l'invio la scheda resta alta quanto la colonna accanto: il messaggio di conferma si centra, niente vuoto in cima
              ...(sent ? { display: 'flex', flexDirection: 'column', justifyContent: 'center' } : {}),
            }}>
              {sent ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                  <div style={{
                    width: '72px', height: '72px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, #008C95, #10B981)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                    boxShadow: '0 8px 24px rgba(0,140,149,0.3)',
                  }}>
                    <i className="fas fa-check" style={{ color: '#fff', fontSize: '1.75rem' }}></i>
                  </div>
                  <h3 className="text-slate-900 dark:text-white" style={{ fontSize: '1.3rem', fontWeight: 900, marginBottom: '0.75rem' }}>
                    Messaggio inviato!
                  </h3>
                  <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.9rem', lineHeight: 1.7, maxWidth: '380px', margin: '0 auto 2rem' }}>
                    Grazie per averci contattato. Ti risponderemo al più presto all&apos;indirizzo email indicato.
                  </p>
                  <button
                    onClick={() => { azzera(); setForm({ nome: '', cognome: '', email: '', telefono: '', motivo: '', messaggio: '', privacy: false }); }}
                    className="text-primary-text dark:text-primary-on-dark border border-[#018891] dark:border-primary-on-dark"
                    style={{ background: 'none', borderRadius: '999px', padding: '0.6rem 1.5rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.2s' }}
                  >
                    Invia un altro messaggio
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-slate-900 dark:text-white" style={{ fontSize: '1.3rem', fontWeight: 900, marginBottom: '0.4rem' }}>
                    Inviaci un messaggio
                  </h2>
                  <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.85rem', marginBottom: '2rem', lineHeight: 1.6 }}>
                    Compila il modulo e ti ricontatteremo al più presto.
                  </p>

                  <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                    <div className="form-row">
                      <div className="field">
                        <label htmlFor="nome" className="text-slate-700 dark:text-gray-300">Nome <span style={{ color: '#EF4444' }} aria-hidden="true">*</span></label>
                        <input autoComplete="given-name" id="nome" name="nome" required aria-required="true" type="text" placeholder="Mario" value={form.nome} onChange={handleChange} aria-invalid={!!errors.nome} aria-describedby={errors.nome ? 'nome-error' : undefined} className={`${errors.nome ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa8a6]`} />
                        {errors.nome && <p id="nome-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.nome}</p>}
                      </div>
                      <div className="field">
                        <label htmlFor="cognome" className="text-slate-700 dark:text-gray-300">Cognome <span style={{ color: '#EF4444' }} aria-hidden="true">*</span></label>
                        <input autoComplete="family-name" id="cognome" name="cognome" required aria-required="true" type="text" placeholder="Rossi" value={form.cognome} onChange={handleChange} aria-invalid={!!errors.cognome} aria-describedby={errors.cognome ? 'cognome-error' : undefined} className={`${errors.cognome ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa8a6]`} />
                        {errors.cognome && <p id="cognome-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.cognome}</p>}
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="field">
                        <label htmlFor="email" className="text-slate-700 dark:text-gray-300">Email <span style={{ color: '#EF4444' }} aria-hidden="true">*</span></label>
                        <input autoComplete="email" id="email" name="email" required aria-required="true" type="email" placeholder="mario@esempio.it" value={form.email} onChange={handleChange} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} className={`${errors.email ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa8a6]`} />
                        {errors.email && <p id="email-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.email}</p>}
                      </div>
                      <div className="field">
                        <label htmlFor="telefono" className="text-slate-700 dark:text-gray-300">Telefono</label>
                        <input autoComplete="tel" id="telefono" name="telefono" type="tel" placeholder="+39 000 0000000" value={form.telefono} onChange={handleChange} aria-invalid={!!errors.telefono} aria-describedby={errors.telefono ? 'telefono-error' : undefined} className={`${errors.telefono ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa8a6]`} />
                        {errors.telefono && <p id="telefono-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.telefono}</p>}
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="motivo" className="text-slate-700 dark:text-gray-300">Oggetto della richiesta <span style={{ color: '#EF4444' }} aria-hidden="true">*</span></label>
                      <div className="field-select-wrap">
                        <select id="motivo" name="motivo" required aria-required="true" value={form.motivo} onChange={handleChange} aria-invalid={!!errors.motivo} aria-describedby={errors.motivo ? 'motivo-error' : undefined} className={`${errors.motivo ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white`}>
                          <option value="">Seleziona l&apos;oggetto della richiesta…</option>
                          {contatti.motivi.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                      {errors.motivo && <p id="motivo-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.motivo}</p>}
                    </div>

                    <div className="field">
                      <label htmlFor="messaggio" className="text-slate-700 dark:text-gray-300">Messaggio <span style={{ color: '#EF4444' }} aria-hidden="true">*</span></label>
                      <textarea id="messaggio" name="messaggio" required aria-required="true" placeholder="Scrivi il tuo messaggio…" value={form.messaggio} onChange={handleChange} aria-invalid={!!errors.messaggio} aria-describedby={errors.messaggio ? 'messaggio-error' : undefined} className={`${errors.messaggio ? 'error' : ''} bg-white dark:bg-[#1c2423] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-[#9aa8a6]`} />
                      {errors.messaggio && <p id="messaggio-error" role="alert" className="err-msg"><i className="fas fa-exclamation-circle"></i>{errors.messaggio}</p>}
                    </div>

                    {/* Privacy */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <input
                        id="privacy"
                        name="privacy"
                        type="checkbox"
                        required
                        aria-required="true"
                        checked={form.privacy}
                        onChange={handleChange}
                        aria-invalid={!!errors.privacy}
                        aria-describedby={errors.privacy ? 'privacy-error' : undefined}
                        style={{ marginTop: '2px', width: '16px', height: '16px', accentColor: '#008C95', flexShrink: 0, cursor: 'pointer' }}
                      />
                      <label htmlFor="privacy" className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.8rem', lineHeight: 1.6, cursor: 'pointer' }}>
                        Dichiaro di aver letto l&apos;
                        <a href="/privacy-cookie" target="_blank" rel="noopener noreferrer" className="text-primary-text dark:text-primary-on-dark" style={{ fontWeight: 700, textDecoration: 'underline' }}>Informativa privacy</a>
                        {' '}(si apre in una nuova scheda). <span style={{ color: '#EF4444' }} aria-hidden="true">*</span>
                      </label>
                    </div>
                    {errors.privacy && <p id="privacy-error" role="alert" style={{ margin: '-0.5rem 0 0', fontSize: '0.73rem', color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.3rem' }}><i className="fas fa-exclamation-circle"></i>{errors.privacy}</p>}

                    <CampoTrappola />
                    <EsitoModulo esito={esito} tipo="contatti" valori={form} />

                    <button type="submit" className="submit-btn" disabled={isSubmitting} onMouseEnter={() => setHoveredBtn(true)} onMouseLeave={() => setHoveredBtn(false)}>
                      {isSubmitting ? (
                        <>
                          <span className="submit-spinner" aria-hidden="true"></span>
                          Invio in corso…
                        </>
                      ) : (
                        'Invia messaggio'
                      )}
                    </button>

                    <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.72rem', textAlign: 'center', margin: 0 }}>
                      I tuoi dati sono usati solo per rispondere alla tua richiesta, come descritto nella{' '}
                      <a href="/privacy-cookie" className="text-primary-text dark:text-primary-on-dark" style={{ fontWeight: 700 }}>Privacy Policy</a>.
                    </p>

                  </form>
                </>
              )}
            </div>

          </div>
        </div>
      </section>
      </main>
      <Footer />
    </>
  );
}

// Aggiunge le opzioni globali (Header/Footer) alle props: vedi lib/wp-site.ts.
export const getStaticProps = withSiteOptions(getPageStaticProps);
