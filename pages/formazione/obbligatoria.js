import Head from 'next/head';
import Image from 'next/image';
import { useState } from 'react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { getCalendario, daysByCategory, oggiItalia } from '../../lib/wp-calendario';
import NuoveDateInArrivo from '../../components/NuoveDateInArrivo';
import { useCampoAccessibile, useFocusPrimoErrore } from '../../lib/campo-accessibile';
import { isrOptions } from '../../lib/wp';
import { getFaqs } from '../../lib/wp-faq';
import { getSchede } from '../../lib/wp-schede';
import { useTheme } from '../../context/ThemeContext';
import Reveal from '../../components/Reveal';
import { getPagina } from '../../lib/wp-pagine';
import HeroTitle from '../../components/HeroTitle';
import { withSiteOptions } from '../../lib/wp-site';
import RichText from '../../components/RichText';
import EsitoModulo from '../../components/EsitoModulo';
import CampoTrappola from '../../components/CampoTrappola';
import { validaModulo } from '../../lib/moduli';
import { useInvioModulo } from '../../lib/use-invio-modulo';
import { useSiteOptions } from '../../context/SiteOptionsContext';

// Punti di forza: schede di WordPress (lista `obbligatoria-punti`) o data/schede.js; il grassetto nel testo è <strong> (components/RichText).

const EMPTY_FORM = {
  ragioneSociale: '', piva: '', ateco: '', telefono: '', email: '',
  nome: '', cognome: '', sede: '', partecipanti: '', categoriaCorso: '', privacy: false,
};

function AreaCard({ badge, title, text, cta, href, image, imageAlt }) {
  const [hovered, setHovered] = useState(false);
  return (
    <a
      href={href}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        borderRadius: '1.25rem',
        overflow: 'hidden',
        cursor: 'pointer',
        textDecoration: 'none',
        display: 'flex',
        minHeight: '380px',
        // La card sta dentro <Reveal> (elemento della griglia, alto quanto la riga): height 100% la fa riempire
        // la riga, così tutte le card hanno la stessa altezza invece di quella del proprio testo.
        height: '100%',
        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
        transform: hovered ? 'translateY(-6px)' : 'translateY(0)',
        boxShadow: hovered ? '0 20px 48px rgba(0,0,0,0.22)' : '0 4px 18px rgba(0,0,0,0.1)',
      }}
    >
      <Image
        src={image}
        alt={imageAlt}
        fill
        sizes="(max-width: 768px) 100vw, 500px"
        style={{
          objectFit: 'cover',
          transform: hovered ? 'scale(1.06)' : 'scale(1)', transition: 'transform 0.5s ease',
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.85) 20%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0.66) 100%)' }} />

      <div style={{ position: 'relative', zIndex: 1, padding: '1.6rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, justifyContent: 'flex-start' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, lineHeight: 1.3, color: '#fff' }}>{title}</h3>
        <p style={{ fontSize: '0.83rem', lineHeight: 1.65, margin: 0, color: 'rgba(255,255,255,0.85)' }}>{text}</p>
        {/* Riferimento normativo: riga di testo in basso, sopra il link (non più pillola in alto, che sfalsava i titoli).
            Bianco al 75% sul fondo scuro dell'overlay (≈0.85 nero): contrasto > 7:1. */}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.7rem', paddingTop: '0.7rem', borderTop: '1px solid rgba(255,255,255,0.18)' }}>
          {/* minHeight = 2 righe (2 × 1.4em): il badge più corto riserva lo stesso spazio, così la linea sopra è allineata tra le card */}
          <span style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1.4, minHeight: '2.8em', color: 'rgba(255,255,255,0.75)' }}>
            {badge}
          </span>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            {cta} <i aria-hidden="true" className="fas fa-arrow-right" style={{ fontSize: '0.72rem' }}></i>
          </span>
        </div>
      </div>
    </a>
  );
}

const MONTHS_IT_SHORT = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'];

// Selettore di date a pillole orizzontali sopra l'elenco: un giorno può avere più
// corsi, quindi l'utente sceglie la data e sotto compaiono tutte le card di quel
// giorno (card orizzontali compatte, larghe quanto la colonna sinistra).
function CorsiObbligatoriTabs({ giorni, isDark }) {
  const [selectedDate, setSelectedDate] = useState('all');

  // Nessuna edizione futura pubblicata: messaggio unico, sulle due colonne di sinistra (sotto i 992px la grid è a una colonna).
  if (!giorni.length) {
    return (
      <div className="corsi-nuove-date">
        <NuoveDateInArrivo />
      </div>
    );
  }

  const corsi = giorni
    .flatMap(({ data, corsi: c }) => c.map((corso) => ({ ...corso, data })))
    .slice(0, 8);

  const corsiFiltrati = selectedDate === 'all' ? corsi : corsi.filter((c) => c.data === selectedDate);

  return (
    <>
      {/* Sidebar date: colonna verticale a sinistra, terza colonna della grid
          .calendario-form-grid2 (solo desktop/tablet, 992px+). Sotto i 992px lo
          scroll orizzontale nascosto era di difficile scoperta su mobile: al suo
          posto un menu a tendina nativo, compatto e senza interazioni nascoste. */}
      <aside className="corsi-date-sidebar" aria-label="Filtra per data">
        <button
          type="button"
          onClick={() => setSelectedDate('all')}
          aria-pressed={selectedDate === 'all'}
          className={`corso-date-pill${selectedDate === 'all' ? ' active' : ''}`}
        >
          Vedi tutte
        </button>
        {giorni.map(({ data }) => {
          const [y, m, d] = data.split('-').map(Number);
          const mese = MONTHS_IT_SHORT[m - 1];
          const isActive = data === selectedDate;
          return (
            <button
              key={data}
              type="button"
              onClick={() => setSelectedDate(data)}
              aria-pressed={isActive}
              className={`corso-date-pill${isActive ? ' active' : ''}`}
            >
              {d} {mese}
            </button>
          );
        })}
      </aside>

      <label className="corsi-date-select-label" htmlFor="corsi-date-select">
        Filtra per data
        <select
          id="corsi-date-select"
          className="corsi-date-select"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        >
          <option value="all">Vedi tutte le date</option>
          {giorni.map(({ data }) => {
            const [y, m, d] = data.split('-').map(Number);
            const mese = MONTHS_IT_SHORT[m - 1];
            return (
              <option key={data} value={data}>
                {d} {mese}
              </option>
            );
          })}
        </select>
      </label>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '1.5rem' }}>
          <div style={{ width: '40px', height: '40px', minWidth: '40px', borderRadius: '11px', background: 'rgba(0,140,149,0.15)', border: '1px solid rgba(0,140,149,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="fas fa-calendar-days" style={{ color: isDark ? '#5FC2C8' : 'var(--primary)', fontSize: '1rem' }}></i>
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: isDark ? '#fff' : '#0F172A', margin: 0, lineHeight: 1.3 }}>
            Corsi in partenza
          </h3>
        </div>

        <div className="corsi-catalog-list">
        {corsiFiltrati.map((c) => {
          const [y, m, d] = c.data.split('-').map(Number);
          const mese = MONTHS_IT_SHORT[m - 1];
          return (
            <div
              key={c.id}
              className="corso-row-card"
              style={{
                background: isDark ? 'rgba(255,255,255,0.04)' : '#fff',
                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #E2E8F0',
              }}
            >
              <div className="corso-row-thumb">
                <Image
                  src={c.image}
                  alt={c.imageAlt || c.titolo}
                  width={140}
                  height={100}
                  className="w-full h-full object-cover"
                />
                {/* Badge data: bollino sovrapposto all'angolo dell'immagine */}
                <span className="corso-row-date-badge">
                  {d} {mese}
                </span>
              </div>

              <div className="corso-row-body">
                <h3 className="font-bold" style={{ color: isDark ? '#fff' : '#0F172A', fontSize: '0.92rem', lineHeight: 1.35, margin: 0 }}>
                  {c.titolo}
                </h3>
                <span className="inline-flex items-center gap-1.5" style={{ fontSize: '0.75rem', color: isDark ? 'rgba(255,255,255,0.55)' : '#64748B' }}>
                  <i className="fas fa-location-dot" aria-hidden="true" />
                  {c.sede || c.modalita}
                </span>
              </div>

              <a
                href={c.href || `/corsi/${c.slug}`}
                className="bg-[var(--primary-fill)] hover:bg-[#006B73] text-white font-semibold rounded-full text-sm transition-colors text-center corso-row-cta"
              >
                Prenota il tuo posto
              </a>
            </div>
          );
        })}
        {corsiFiltrati.length === 0 && (
          <p style={{ fontSize: '0.85rem', color: isDark ? 'rgba(255,255,255,0.5)' : '#64748B', margin: 0 }}>
            Nessun corso in partenza per questa data.
          </p>
        )}
        </div>

        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <a
            href="/calendario-corsi"
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem',
              padding: '0 2rem', minHeight: 'var(--btn-height-lg)', whiteSpace: 'nowrap', borderRadius: 'var(--btn-radius)', background: 'transparent',
              color: isDark ? 'rgba(255,255,255,0.85)' : '#334155', fontWeight: 700, fontSize: '0.95rem', textDecoration: 'none',
              border: isDark ? '2px solid rgba(255,255,255,0.22)' : '2px solid #CBD5E1', boxSizing: 'border-box',
            }}
          >
            Vedi tutto il calendario
          </a>
        </div>
      </div>
    </>
  );
}

function FormField({ label, required, children, isDark, error }) {
  // collega etichetta, campo e messaggio d'errore (lib/campo-accessibile.tsx)
  const { campo, htmlFor, erroreId } = useCampoAccessibile(children, { required, error });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <label htmlFor={htmlFor} style={{ fontSize: '0.85rem', fontWeight: 700, color: isDark ? 'rgba(255,255,255,0.75)' : '#334155', letterSpacing: '0.02em' }}>
        {label}{required && <span style={{ color: 'var(--primary-text)', marginLeft: '2px' }}>*</span>}
      </label>
      {campo}
      {error && (
        <span id={erroreId} role="alert" style={{ fontSize: '0.75rem', color: isDark ? '#F87171' : '#B91C1C' }}>
          <i className="fas fa-exclamation-circle" style={{ marginRight: '4px' }}></i>{error}
        </span>
      )}
    </div>
  );
}

const getInputStyle = (isDark) => ({
  width: '100%', padding: '0.85rem 1rem', borderRadius: '12px',
  border: isDark ? '1.5px solid rgba(255,255,255,0.12)' : '1.5px solid #E2E8F0',
  background: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
  color: isDark ? '#fff' : '#0F172A',
  fontSize: '1rem', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
  transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
});
const focusOn = (e) => {
  e.target.style.borderColor = '#008C95';
  e.target.style.boxShadow = '0 0 0 4px rgba(0,140,149,0.12)';
};
const focusOff = (isDark) => (e) => {
  e.target.style.borderColor = isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0';
  e.target.style.boxShadow = 'none';
};

function ConsulenzaForm({ isDark }) {
  const [fields, setFields] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  // Invio reale: il server (pages/api/moduli/obbligatoria) risponde "ok" solo se Resend ha accettato l'email.
  const { identita } = useSiteOptions();
  const { inviando, esito, invia, azzera } = useInvioModulo('obbligatoria', identita.email);
  const submitted = esito?.stato === 'ok';
  const set = (k) => (e) => setFields((p) => ({ ...p, [k]: e.target.value }));
  const setCheck = (e) => setFields((p) => ({ ...p, privacy: e.target.checked }));
  const inputStyle = getInputStyle(isDark);
  const groupLabelColor = isDark ? 'rgba(95,194,200,0.8)' : 'var(--primary)';
  useFocusPrimoErrore(errors);

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    // Regole condivise con il server: lib/moduli.ts
    const errs = validaModulo('obbligatoria', fields);
    if (Object.keys(errs).length) {
      setErrors(errs); // il focus passa al primo campo con errore (useFocusPrimoErrore)
      return;
    }
    setErrors({});
    const r = await invia(form, fields);
    if (r.stato === 'errori') setErrors(r.errori);
  }

  if (submitted) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', padding: '3rem 1rem', textAlign: 'center' }}>
        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(0,140,149,0.15)', border: '2px solid #008C95', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', color: 'var(--primary-text)' }}>
          <i className="fas fa-check"></i>
        </div>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: isDark ? '#fff' : '#0F172A', margin: 0 }}>Richiesta inviata!</h3>
        <p style={{ fontSize: '0.9rem', color: isDark ? 'rgba(255,255,255,0.6)' : '#475569', maxWidth: '340px', lineHeight: 1.6, margin: 0 }}>
          Grazie per averci contattato. Ti risponderemo entro 24 ore lavorative per proporti il calendario più adatto.
        </p>
        <button
          onClick={() => { azzera(); setFields(EMPTY_FORM); setErrors({}); }}
          style={{ marginTop: '0.5rem', padding: '0 1.5rem', minHeight: 'var(--btn-height-sm)', whiteSpace: 'nowrap', borderRadius: 'var(--btn-radius)', background: 'rgba(0,140,149,0.12)', border: '1.5px solid rgba(0,140,149,0.35)', color: 'var(--primary-text)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          Invia una nuova richiesta
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: groupLabelColor }}>
          Azienda
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Ragione sociale" required isDark={isDark} error={errors.ragioneSociale}>
            <input autoComplete="organization" type="text" required value={fields.ragioneSociale} onChange={set('ragioneSociale')} placeholder="Azienda S.r.l." style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
          <FormField label="P.IVA / Codice Fiscale" required isDark={isDark} error={errors.piva}>
            <input type="text" required value={fields.piva} onChange={set('piva')} placeholder="IT12345678901" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Codice ATECO" isDark={isDark} error={errors.ateco}>
            <input type="text" value={fields.ateco} onChange={set('ateco')} placeholder="es. 41.20.00" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: groupLabelColor }}>
          Referente
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Nome" required isDark={isDark} error={errors.nome}>
            <input autoComplete="given-name" type="text" required value={fields.nome} onChange={set('nome')} placeholder="Mario" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
          <FormField label="Cognome" required isDark={isDark} error={errors.cognome}>
            <input autoComplete="family-name" type="text" required value={fields.cognome} onChange={set('cognome')} placeholder="Rossi" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Telefono" required isDark={isDark} error={errors.telefono}>
            <input autoComplete="tel" type="tel" required value={fields.telefono} onChange={set('telefono')} placeholder="+39 0932 000000" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
          <FormField label="Email" required isDark={isDark} error={errors.email}>
            <input autoComplete="email" type="email" required value={fields.email} onChange={set('email')} placeholder="info@azienda.it" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: groupLabelColor }}>
          Corso richiesto
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Categoria corso" required isDark={isDark} error={errors.categoriaCorso}>
            <select required value={fields.categoriaCorso} onChange={set('categoriaCorso')} style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)}>
              <option value="" disabled>Seleziona una categoria</option>
              {/* Il valore è il nome leggibile: finisce così nell'email che riceve lo staff */}
              <option value="Sicurezza sul lavoro">Sicurezza sul lavoro</option>
              <option value="Decreto attrezzature">Decreto attrezzature</option>
              <option value="Fitosanitario">Fitosanitario</option>
              <option value="Sicurezza alimentare">Sicurezza alimentare</option>
            </select>
          </FormField>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }} className="obb-form-row">
          <FormField label="Sede" required isDark={isDark} error={errors.sede}>
            <input type="text" required value={fields.sede} onChange={set('sede')} placeholder="Vittoria (RG)" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
          <FormField label="Numero partecipanti" required isDark={isDark} error={errors.partecipanti}>
            <input type="number" min="1" required value={fields.partecipanti} onChange={set('partecipanti')} placeholder="es. 12" style={inputStyle} onFocus={focusOn} onBlur={focusOff(isDark)} />
          </FormField>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
        <input
          id="obb-privacy"
          type="checkbox"
          required
          aria-required="true"
          aria-invalid={errors.privacy ? 'true' : undefined}
          aria-describedby={errors.privacy ? 'obb-privacy-errore' : undefined}
          checked={fields.privacy}
          onChange={setCheck}
          style={{ marginTop: '2px', width: '16px', height: '16px', accentColor: '#008C95', flexShrink: 0, cursor: 'pointer' }}
        />
        <label htmlFor="obb-privacy" style={{ fontSize: '0.8rem', lineHeight: 1.6, cursor: 'pointer', color: isDark ? 'rgba(255,255,255,0.65)' : '#475569' }}>
          Ho letto e accetto la{' '}
          <a href="/privacy-cookie" style={{ color: isDark ? '#5FC2C8' : 'var(--primary-text)', fontWeight: 700, textDecoration: 'none' }}>Privacy Policy</a>
          {' '}e acconsento al trattamento dei dati ai sensi del GDPR. <span style={{ color: 'var(--primary-text)' }}>*</span>
        </label>
      </div>
      {errors.privacy && <p id="obb-privacy-errore" role="alert" style={{ margin: '-0.85rem 0 0', fontSize: '0.75rem', color: '#EF4444' }}><i className="fas fa-exclamation-circle" style={{ marginRight: '4px' }}></i>{errors.privacy}</p>}

      <CampoTrappola />
      <EsitoModulo esito={esito} tipo="obbligatoria" valori={fields} variante={isDark ? 'scura' : 'chiara'} />

      <button
        type="submit"
        disabled={inviando}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem',
          width: '100%', padding: '0 3rem', minHeight: 'var(--btn-height-lg)', whiteSpace: 'nowrap', borderRadius: 'var(--btn-radius)', border: 'none',
          background: 'var(--primary-fill)', opacity: inviando ? 0.7 : 1,
          color: '#fff', fontWeight: 700, fontSize: '1.05rem', cursor: inviando ? 'not-allowed' : 'pointer',
          fontFamily: 'inherit', boxShadow: '0 4px 20px rgba(0,140,149,0.35)',
          marginTop: '0.5rem', boxSizing: 'border-box',
        }}
      >
        <i className="fas fa-paper-plane" style={{ fontSize: '0.9rem' }}></i>
        {inviando ? 'Invio in corso…' : 'Lascia i tuoi dati'}
      </button>
    </form>
  );
}

/* Calendario e FAQ: WordPress se WP_URL è impostato, altrimenti dati locali (vedi lib/wp-calendario.ts). */
async function getPageStaticProps() {
  const calendario = await getCalendario();
  return { props: { pagina: await getPagina('formazione/obbligatoria'), giorniObbligatoria: daysByCategory(calendario, 'obbligatoria', oggiItalia(), 8), faqs: await getFaqs('obbligatoria'), step: await getSchede('step'), aree: await getSchede('aree-obbligatoria'), puntiForza: await getSchede('obbligatoria-punti') }, ...isrOptions() };
}

export default function FormazioneObbligatoria({ giorniObbligatoria, faqs, step, aree, puntiForza, pagina }) {
  const T = pagina.testi;
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  // Solo la sezione "Calendario + Form" in fondo pagina è sensibile al tema chiaro/scuro: le altre
  // sezioni (Hero, CTA finale) restano scure fisse per design, come altrove nel sito.
  const { theme } = useTheme() || { theme: 'light' };
  const isDark = theme === 'dark';

  return (
    <>
      <Head>
        <title>{pagina.seo.titolo || "Formazione Obbligatoria per la Sicurezza sul Lavoro - Alètheia Srl"}</title>
        <meta
          name="description"
          content={pagina.seo.descrizione || "Corsi obbligatori per legge conformi al D.Lgs. 81/08: sicurezza sul lavoro, attrezzature, fitosanitario, HACCP. Attestati validi in tutta Italia. Alètheia S.r.l."}
        />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Head>

      <Header active="/" solid />

      <main id="contenuto">

      <style jsx global>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fade-up { animation: fadeUp 0.55s ease-out forwards; }
        .fade-up-1 { animation-delay: 0.08s; opacity: 0; }
        .fade-up-2 { animation-delay: 0.18s; opacity: 0; }
        .fade-up-3 { animation-delay: 0.28s; opacity: 0; }


        /* minmax(0, 1fr): con 1fr il minimo è la larghezza del contenuto, e il badge .badge-overlay (nowrap) più lungo
           allargava la sua colonna a scapito delle altre. Così le colonne sono sempre uguali. */
        .aree-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.5rem; }
        @media (max-width: 1100px) { .aree-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 600px) { .aree-grid { grid-template-columns: minmax(0, 1fr); } }

        .evidence-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
        @media (max-width: 800px) { .evidence-grid { grid-template-columns: 1fr; } }

        /* "Come lavoriamo": stile Kanban aperto, senza card/bordi/ombre.
           Linea di flusso orizzontale con i numeri, 4 colonne tipografiche sotto. */
        .stream-numbers {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 32px;
          padding-bottom: 0.85rem;
          border-bottom: 1px solid #e2e8f0;
        }
        :global(.dark) .stream-numbers {
          border-bottom-color: rgba(255,255,255,0.1);
        }
        .stream-numbers span {
          display: block;
          font-size: 0.85rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: var(--primary-text);
        }
        :global(.dark) .stream-numbers span {
          color: #6EE7B7;
        }
        .stream-columns {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 32px;
          margin-top: 1.75rem;
        }
        .stream-col h3 {
          font-size: 1.3rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          line-height: 1.3;
        }
        :global(.dark) .stream-col h3 {
          color: #F8FAFC;
        }
        .stream-col-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: linear-gradient(135deg, #008C95, #10B981);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }
        @media (max-width: 768px) {
          .stream-numbers { display: none; }
          .stream-columns { grid-template-columns: 1fr; gap: 2rem; margin-top: 0; }
          .stream-col {
            padding-left: 1.25rem;
            border-left: 1px solid #e2e8f0;
          }
          :global(.dark) .stream-col {
            border-left-color: rgba(255,255,255,0.1);
          }
          .stream-col .stream-n-mobile {
            display: block;
            font-size: 0.85rem;
            font-weight: 700;
            color: var(--primary-text);
            margin-bottom: 0.5rem;
          }
          :global(.dark) .stream-col .stream-n-mobile {
            color: #6EE7B7;
          }
        }
        .stream-n-mobile { display: none; }

        /* "Perché Alètheia": vero bento grid.
           Card scura = hero, in alto, a piena larghezza.
           Le 3 card bianche sotto, in riga, larghezza uguale. */
        .perche-bento {
          display: grid;
          gap: 1.5rem;
        }
        .perche-card.dark-card {
          grid-column: 1 / -1;
          border-radius: 24px;
          padding: 2.5rem;
          display: flex;
          align-items: center;
          gap: 1.75rem;
          flex-wrap: wrap;
          background: #0f172a;
        }
        .perche-card.dark-card .perche-icon {
          width: 56px;
          height: 56px;
          min-width: 56px;
          border-radius: 12px;
          background: rgba(95,194,200, 0.15);
          border: 1px solid rgba(95,194,200, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .perche-card.dark-card .perche-text { flex: 1; min-width: min(260px, 100%); }
        .perche-card.dark-card h3 { font-size: 1.15rem; font-weight: 800; color: #ffffff; margin: 0 0 0.6rem; }
        .perche-card.dark-card p { font-size: 1rem; line-height: 1.75; color: #cbd5e1; margin: 0; }
        .perche-card.dark-card p strong { color: #ffffff; font-weight: 700; }

        .perche-row {
          grid-column: 1 / -1;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.5rem;
        }
        .perche-card.light-card {
          border-radius: 20px;
          padding: 2rem;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
          gap: 0.85rem;
          background: #ffffff;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);
        }
        .perche-card.light-card .perche-icon {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: rgba(0, 140, 149, 0.08);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .perche-card.light-card h3 { font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0; }
        .perche-card.light-card p { font-size: 1rem; line-height: 1.7; color: #64748b; margin: 0; }
        :global(.dark) .perche-card.light-card {
          background: #1f2937;
        }
        :global(.dark) .perche-card.light-card h3 {
          color: #F8FAFC;
        }
        :global(.dark) .perche-card.light-card p {
          color: #CBD5E1;
        }
        @media (max-width: 768px) {
          .perche-card.dark-card { flex-direction: column; align-items: flex-start; padding: 2rem 1.25rem; }
          .perche-bento, .perche-row { grid-template-columns: minmax(0, 1fr); }
        }

        .obb-form-row { grid-template-columns: 1fr 1fr; }
        @media (max-width: 768px) { .obb-form-row { grid-template-columns: 1fr !important; } }


        .faq-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem 1.5rem; align-items: start; }
        @media (max-width: 800px) { .faq-grid { grid-template-columns: 1fr; } }

        /* Date (sidebar) / Corsi / Form: tre colonne, la destra sticky durante lo
           scroll dei corsi. minmax(0, ...) impedisce alle colonne fr di crescere
           oltre la propria quota quando il contenuto (es. .corso-row-thumb a
           larghezza fissa) supera lo spazio disponibile: senza, la colonna spinge
           le altre fuori schermo in tablet (~1024px), causando overflow orizzontale. */
        .calendario-form-grid2 {
          display: grid;
          grid-template-columns: minmax(0, 150px) minmax(0, 3fr) minmax(0, 7fr);
          gap: 32px;
          align-items: start;
          width: 100%;
        }
        .corsi-nuove-date { grid-column: 1 / span 2; }
        .colonna-destra-form {
          position: sticky;
          /* 110px, non 40px: l'header del sito è fixed (~100-120px con logo e
             padding) e senza clearance ci copriva la parte alta del box durante
             lo scroll. */
          top: 110px;
          align-self: start;
        }
        /* Allinea l'inizio del form al top delle card corsi (non all'header
           "Corsi in partenza" sopra di esse): 64px = altezza icona+titolo+margine
           della colonna corsi. Solo nel layout a 3 colonne (992px+); su mobile il
           form segue semplicemente il flusso, senza offset. */
        @media (min-width: 993px) {
          .colonna-destra-form { margin-top: 64px; }
          /* Sticky anche per la sidebar date: quando i corsi sono molti e la lista
             supera l'altezza della sidebar, questa segue lo scroll così le date
             restano sempre selezionabili senza dover risalire alla pagina. */
          .corsi-date-sidebar { position: sticky; top: 110px; align-self: start; }
        }

        /* Selettore date: sidebar verticale, colonna dedicata della grid (992px+).
           Sotto i 992px la grid collassa a 1 colonna e la sidebar lascia il posto
           al menu a tendina .corsi-date-select (vedi media query più sotto):
           su mobile lo scroll orizzontale nascosto era di difficile scoperta. */
        .corsi-date-select-label { display: none; }
        .corsi-date-select { display: none; }
        .corsi-date-sidebar {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .corso-date-pill {
          width: 100%;
          flex-shrink: 0;
          padding: 0.55rem 1rem;
          border-radius: 10px;
          /* Sfondo bianco + bordo sottile invece di #F1F5F9: la sezione ha lo
             stesso colore di sfondo, quindi le pillole inattive risultavano
             pressoché invisibili senza un contrasto proprio. */
          border: 1px solid #E2E8F0;
          background: #ffffff;
          color: #475569;
          font-size: 0.82rem;
          font-weight: 700;
          text-align: left;
          white-space: nowrap;
          cursor: pointer;
          font-family: inherit;
          transition: all 0.2s ease;
        }
        :global(.dark) .corso-date-pill {
          border-color: rgba(255,255,255,0.1);
          background: rgba(255,255,255,0.06);
          color: rgba(255,255,255,0.65);
        }
        .corso-date-pill.active {
          background: var(--primary-fill);
          border-color: #008C95;
          color: #ffffff;
        }
        :global(.dark) .corso-date-pill.active {
          background: var(--primary-fill);
          border-color: #008C95;
          color: #ffffff;
        }
        /* Sotto i 992px: nasconde la sidebar verticale e mostra al suo posto un
           menu a tendina nativo, full width, compatto e senza scroll nascosto. */
        @media (max-width: 992px) {
          .corsi-date-sidebar { display: none; }
          .corsi-date-select-label {
            display: block;
            font-size: 0.78rem;
            font-weight: 800;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: #475569;
            margin-bottom: 1.25rem;
          }
          :global(.dark) .corsi-date-select-label {
            color: rgba(255,255,255,0.6);
          }
          .corsi-date-select {
            display: block;
            width: 100%;
            margin-top: 0.5rem;
            padding: 0.75rem 1rem;
            border-radius: 10px;
            border: 1px solid #E2E8F0;
            background: #ffffff;
            color: #0F172A;
            font-size: 0.9rem;
            font-weight: 700;
            font-family: inherit;
            cursor: pointer;
          }
          :global(.dark) .corsi-date-select {
            border-color: rgba(255,255,255,0.15);
            background: rgba(255,255,255,0.06);
            color: #fff;
          }
        }

        /* Catalogo corsi: card orizzontali compatte, una sotto l'altra.
           container-type: inline-size abilita la container query sotto: il wrap
           delle card dipende dalla larghezza REALE della colonna (che cambia con
           il rapporto della grid, non solo col viewport), non da una soglia fissa
           legata al viewport che può risultare sbagliata a seconda del rapporto. */
        .corsi-catalog-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
          container-type: inline-size;
          container-name: corsi-list;
        }
        .corso-row-card {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 16px;
          border-radius: 16px;
        }
        @container corsi-list (max-width: 380px) {
          .corso-row-card { flex-wrap: wrap; }
          .corso-row-cta { width: 100%; text-align: center; }
        }
        .corso-row-thumb {
          position: relative;
          width: 140px;
          height: 100px;
          min-width: 140px;
          border-radius: 12px;
          overflow: hidden;
          flex-shrink: 0;
        }
        .corso-row-date-badge {
          position: absolute;
          top: 6px;
          left: 6px;
          font-size: 0.62rem;
          font-weight: 700;
          padding: 0.2rem 0.5rem;
          border-radius: 999px;
          background: var(--primary-text-on-light); /* bianco 5,38:1 */
          color: #fff;
          backdrop-filter: blur(2px);
        }
        .corso-row-body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }
        .corso-row-cta {
          flex-shrink: 0;
          padding: 0 1.25rem;
          min-height: var(--btn-height-sm);
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: var(--btn-radius);
        }
        @media (max-width: 992px) {
          /* minmax(0, 1fr) e non il semplice "1fr": senza il floor a 0 la colonna
             cresce oltre il container quando il contenuto interno (es. le pillole
             date con overflow-x) ha un min-content più largo dello spazio disponibile. */
          .calendario-form-grid2 { grid-template-columns: minmax(0, 1fr); }
          .corsi-nuove-date { grid-column: auto; }
          .colonna-destra-form { position: static; top: auto; }
        }
        /* Padding interno del form contatto: 3.25rem è troppo su schermi stretti
           (mangia ~100px di larghezza), rendendo la colonna innaturalmente stretta. */
        .colonna-destra-form-inner { padding: 3.25rem; }
        @media (max-width: 640px) {
          .colonna-destra-form-inner { padding: 1.75rem; }
        }
        @media (max-width: 400px) {
          .colonna-destra-form-inner { padding: 1.25rem; }
        }
      `}</style>

      {/* ══════════════ HERO ══════════════ */}
      <section className="page-hero page-hero--dark page-hero--left">
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 60% 50% at 80% 20%, rgba(16,185,129,0.12) 0%, transparent 70%)' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 40% 40% at 10% 80%, rgba(0,140,149,0.1) 0%, transparent 70%)' }} />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <div className="page-hero-badge fade-up">{T.hero_eyebrow}</div>

          <h1 className="fade-up fade-up-1" style={{ maxWidth: '760px' }}>
              <HeroTitle text={T.hero_titolo} renderHighlight={(w) => <span className="hero-title-mark">{w}</span>} />
            </h1>

          <div className="page-hero-actions fade-up fade-up-3">
            <a href={T.hero_cta1.href} className="btn btn-lg btn-light">{T.hero_cta1.label}</a>
            <a href={T.hero_cta2.href} className="btn btn-lg btn-ghost-light">{T.hero_cta2.label}</a>
          </div>
        </div>
      </section>

      {/* ══════════════ NORMATIVA & NUMERI ══════════════ */}
      <section className="bg-white dark:bg-dark-card border-b border-slate-200 dark:border-[rgba(255,255,255,0.08)]" style={{ padding: '5rem 0' }}>
        <div className="container">
          <span className="section-badge">{T.intro_badge}</span>
          <h2 className="text-slate-900 dark:text-white" style={{ fontSize: 'clamp(1.4rem, 2.8vw, 2rem)', fontWeight: 900, marginBottom: '1rem', lineHeight: 1.25, maxWidth: '760px' }}>{T.intro_titolo}</h2>
          <p className="text-slate-600 dark:text-gray-300" style={{ fontSize: '0.95rem', lineHeight: 1.85, marginBottom: '2rem' }}>{T.intro_testo[0]}</p>

        </div>
      </section>

      {/* ══════════════ PERCHÉ ALÈTHEIA (BENTO GRID) ══════════════ */}
      <section style={{ padding: '5rem 0', background: isDark ? undefined : '#f8fafc' }} className="dark:bg-dark-bg">
        <div className="container">
          <div style={{ marginBottom: '3rem', maxWidth: '760px' }}>
            <span className="section-badge">{T.s1_badge}</span>
            <h2 className="text-slate-900 dark:text-white" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', fontWeight: 900, margin: 0, lineHeight: 1.25 }}>{T.s1_titolo}</h2>
          </div>

          <div className="perche-bento">
            {/* Card scura: hero a piena larghezza, in alto */}
            <div className="perche-card dark-card">
              <span className="perche-icon" aria-hidden="true">
                <i className="fas fa-diagram-project" style={{ color: '#6EE7B7', fontSize: '1.5rem' }}></i>
              </span>
              <div className="perche-text">
                <h3>Una rete di competenze al servizio della tua azienda</h3>
                <p>
                  Alètheia fa parte di <strong>Promotergroup</strong>, un ecosistema di aziende specializzate nella gestione integrata di formazione e sicurezza sul lavoro. Un unico interlocutore per garantirti <strong>competenze coordinate, tempi certi e costi ottimizzati</strong>.
                </p>
              </div>
            </div>

            {/* 3 card bianche: sotto, in riga */}
            <div className="perche-row">
              {puntiForza.map((p) => (
                <div key={p.title} className="perche-card light-card">
                  <span className="perche-icon" aria-hidden="true">
                    <i className={p.icon} style={{ color: 'var(--primary)', fontSize: '1.15rem' }}></i>
                  </span>
                  <h3>{p.title}</h3>
                  <p><RichText html={p.text} strongClassName="text-slate-900 dark:text-white font-bold" /></p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════ AREE DELLA FORMAZIONE ══════════════ */}
      <section id="corsi" className="bg-slate-50 dark:bg-dark-bg" style={{ padding: '5rem 0' }}>
        <div className="container">
          <div style={{ marginBottom: '3rem', maxWidth: '760px' }}>
            <span className="section-badge">{T.s2_badge}</span>
            <h2 className="text-slate-900 dark:text-white" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', fontWeight: 900, margin: 0, lineHeight: 1.25 }}>{T.s2_titolo}</h2>
            <p className="text-slate-600 dark:text-gray-400" style={{ fontSize: '0.95rem', marginTop: '0.75rem', lineHeight: 1.75 }}>{T.s2_testo[0]}</p>
          </div>

          <div className="aree-grid">
            {aree.map((a, i) => (
              <Reveal key={a.title} delay={(i % 3) * 90}>
                <AreaCard {...a} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════ METODOLOGIA (stile Kanban aperto, senza card) ══════════════ */}
      <section className="bg-white dark:bg-dark-card" style={{ padding: '5rem 0' }}>
        <div className="container">
          <div style={{ marginBottom: '3rem', maxWidth: '760px' }}>
            <span className="section-badge">{T.s3_badge}</span>
            <h2 className="text-slate-900 dark:text-white" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', fontWeight: 900, margin: 0, lineHeight: 1.25 }}>{T.s3_titolo}</h2>
          </div>

          {/* Barra di flusso: i 4 numeri sopra la linea orizzontale continua */}
          <div className="stream-numbers">
            {step.map((s) => (
              <span key={s.n}>{s.n.padStart(2, '0')}</span>
            ))}
          </div>

          {/* Colonne aperte: icona in alto, titolo sotto */}
          <div className="stream-columns">
            {step.map((s) => (
              <div key={s.n} className="stream-col">
                <span className="stream-n-mobile">{s.n.padStart(2, '0')}</span>
                <span className="stream-col-icon" aria-hidden="true">
                  <i className={s.icon} style={{ color: '#fff', fontSize: '1rem' }}></i>
                </span>
                <h3>{s.title}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════ FAQ ══════════════ */}
      <section className="bg-white dark:bg-dark-card border-t border-slate-200 dark:border-[rgba(255,255,255,0.08)]" style={{ padding: '5rem 0' }}>
        <div className="container">
          <h2 className="text-slate-900 dark:text-white" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', fontWeight: 900, marginBottom: '2rem', lineHeight: 1.25 }}>
            FAQ - Domande frequenti sulla formazione obbligatoria
          </h2>

          <div className="faq-grid">
            {faqs.map((item, i) => {
              const isOpen = openFaqIndex === i;
              return (
                <div key={item.domanda} className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-[rgba(255,255,255,0.08)]" style={{ borderRadius: '0.75rem', overflow: 'hidden' }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                    className="text-slate-900 dark:text-white"
                    style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '1.1rem 1.4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem' }}
                  >
                    <span>{item.domanda}</span>
                    <i aria-hidden="true" className={`fas fa-chevron-${isOpen ? 'up' : 'down'}`} style={{ color: 'var(--primary)', flexShrink: 0 }}></i>
                  </button>
                  {isOpen && (
                    <p className="text-slate-600 dark:text-gray-300" style={{ margin: 0, padding: '0 1.4rem 1.4rem', lineHeight: 1.75, fontSize: '0.9rem' }}>
                      {item.risposta}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════ CONSULENZA + CALENDARIO + FORM (sensibile al tema chiaro/scuro) ══════════════ */}
      <section id="form-contatto" style={{
        background: isDark ? 'linear-gradient(135deg, #0F172A 0%, #0D1F2D 100%)' : '#F1F5F9',
        padding: '5rem 0',
      }}>
        <div className="container">
          {/* Banner consulenza */}
          <div style={{ marginBottom: '2.5rem' }}>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: isDark ? '#fff' : '#0F172A', margin: '0 0 0.75rem', lineHeight: 1.3 }}>
              Non sai quali corsi obbligatori servono alla tua azienda?
            </h3>
            <p style={{ fontSize: '0.92rem', color: isDark ? 'rgba(255,255,255,0.65)' : '#475569', lineHeight: 1.8, margin: 0 }}>
              Ogni impresa ha obblighi diversi in base al settore, ai lavoratori e alle attività svolte. Contattaci per una verifica gratuita degli obblighi formativi: controlliamo la situazione dei tuoi dipendenti, identifichiamo i corsi necessari e ti proponiamo un calendario su misura.
            </p>
          </div>

          <div className="calendario-form-grid2">
            {/* Sidebar date + catalogo corsi in partenza: due colonne rese da
                CorsiObbligatoriTabs (Fragment con <aside> e <div> come figli
                diretti della grid, così ciascuno ottiene la propria colonna). */}
            <CorsiObbligatoriTabs giorni={giorniObbligatoria} isDark={isDark} />

            {/* Colonna destra: form contatto, sticky durante lo scroll, sfondo grigio/azzurro chiarissimo, nessun bordo */}
            <div
              className="colonna-destra-form"
              style={{
                background: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                borderRadius: '1.5rem', overflow: 'hidden',
              }}
            >
              <div className="colonna-destra-form-inner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
                  <div style={{ width: '52px', height: '52px', minWidth: '52px', borderRadius: '14px', background: 'rgba(0,140,149,0.15)', border: '1px solid rgba(0,140,149,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="fas fa-calendar-check" style={{ color: isDark ? '#5FC2C8' : 'var(--primary)', fontSize: '1.3rem' }}></i>
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: isDark ? '#fff' : '#0F172A', margin: 0, lineHeight: 1.3 }}>
                      Richiedi il tuo calendario su misura
                    </h3>
                    <p style={{ fontSize: '0.88rem', color: isDark ? 'rgba(255,255,255,0.5)' : '#64748B', margin: '0.3rem 0 0' }}>
                      Non hai trovato la data o la sede che cerchi? Lascia i tuoi dati: ti avviseremo sulle nuove edizioni dei corsi.
                    </p>
                  </div>
                </div>
                <ConsulenzaForm isDark={isDark} />
              </div>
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
