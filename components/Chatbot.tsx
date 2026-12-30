import { useState, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { useTheme } from '../context/ThemeContext';
import { useSiteOptions } from '../context/SiteOptionsContext';
import { CHATBOT_FAQ } from '../data/chatbot-faq';

interface Faq {
  q: string;
  a: string;
}

// FAQ per gruppo di pagine: da WordPress (siteOptions.chatbot.faq) o, in locale, da data/chatbot-faq.js.
type FaqGruppi = { formazione: Faq[]; lavoro: Faq[]; generale: Faq[] };
type FaqSorgente = { domanda: string; risposta: string };

const toFaq = (rows: FaqSorgente[]): Faq[] => rows.map(({ domanda, risposta }) => ({ q: domanda, a: risposta }));

const FAQ_LOCALI: FaqGruppi = {
  formazione: toFaq(CHATBOT_FAQ.formazione),
  lavoro: toFaq(CHATBOT_FAQ.lavoro),
  generale: toFaq(CHATBOT_FAQ.generale),
};

// Parole chiave sui temi trattati dal sito: se la domanda libera non ne contiene
// nessuna, l'assistente non tenta un match e resta pertinente al solo ambito Alètheia.
const SITE_KEYWORDS = [
  'corso', 'corsi', 'formazione', 'iscriv', 'attestat', 'certificaz', 'ecdl', 'icdl',
  'rspp', 'rls', 'antincendio', 'sicurezza', 'primo soccorso', 'haccp', 'fitosanitari',
  'lavoro', 'lavora', 'candidat', 'cv', 'curriculum', 'assunzion', 'somministrazion',
  'agenzia', 'azienda', 'colloquio', 'gol', 'garanzia giovani', 'fse', 'finanziat', 'gratuit',
  'sede', 'contatt', 'orari', 'telefono', 'email', 'prezzo', 'costo', 'pagamento',
  'aletheia', 'alètheia', 'vittoria', 'preposto', 'dirigente', 'rischio', 'dpi', 'carrell',
  'gru', 'trattori', 'ple', 'quota', 'elettric', 'fondo', 'psr', 'oss', 'asacom',
];

function tokenize(str: string): string[] {
  return str
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

/** Vero se la domanda contiene almeno una parola chiave pertinente al sito.
 *  Usato sia dal matching locale sia come filtro prima di chiamare Gemini. */
function isOnTopic(question: string): boolean {
  const qNorm = question.toLowerCase();
  return SITE_KEYWORDS.some((kw) => qNorm.includes(kw));
}

/** Cerca tra tutte le FAQ del sito la risposta più pertinente alla domanda libera
 *  dell'utente. Ritorna null se la domanda non tocca nessun argomento del sito
 *  (l'assistente non deve rispondere a temi non pertinenti). */
function findBestAnswer(question: string, allFaq: Faq[]): Faq | null {
  if (!isOnTopic(question)) return null;

  const qTokens = new Set(tokenize(question));
  let best: Faq | null = null;
  let bestScore = 0;
  for (const faq of allFaq) {
    // Set, non array: una parola ripetuta più volte nella risposta (es. "corso")
    // non deve pesare più di una parola pertinente citata una sola volta.
    const faqTokens = Array.from(new Set(tokenize(faq.q + ' ' + faq.a)));
    let score = 0;
    for (const t of faqTokens) if (qTokens.has(t)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = faq;
    }
  }
  // Richiede almeno 2 parole in comune: un singolo termine generico (es. "corso",
  // presente in quasi tutte le FAQ) non basta a garantire un match pertinente e
  // porterebbe a risposte fuorvianti (es. "che prezzo ha il corso rspp" abbinata
  // per errore a "quanto durano i corsi?"). Sotto soglia si lascia il compito al
  // fallback AI (Gemini), che ha contesto sufficiente per rispondere correttamente
  // o dichiarare di non saperlo.
  return bestScore >= 2 ? best : null;
}

function useFAQ(gruppi: FaqGruppi): Faq[] {
  const router = useRouter();
  const path = router.pathname;
  if (path.includes('agenzia-per-il-lavoro')) return gruppi.lavoro;
  if (path.includes('corsi') || path.includes('formazione')) return gruppi.formazione;
  return gruppi.generale;
}

// Invia in modo silenzioso (fire-and-forget) le domande senza risposta all'endpoint
// di log: un fallimento qui non deve mai interrompere l'esperienza dell'utente.
// 'off-topic': la domanda non ha superato il filtro keyword, o Gemini l'ha
// giudicata fuori tema. 'ai-error': il fallback AI non era configurato, ha
// dato errore o è andato in timeout. Distinguerle nel log aiuta a capire se
// mancano contenuti/FAQ (off-topic) oppure c'è un problema col servizio AI.
type UnansweredReason = 'off-topic' | 'ai-error';

function logUnanswered(question: string, page: string, reason: UnansweredReason) {
  try {
    fetch('/api/chatbot-unanswered', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, page, reason }),
    }).catch(() => {});
  } catch {
    // no-op: il logging non è mai bloccante
  }
}

const CHATBOT_OPENED_KEY = 'chatbot-opened';

interface AiResult {
  answer: string | null;
  reason: UnansweredReason | null;
}

// Chiama il fallback AI (Gemini) lato server. answer è null se la risposta non
// è pertinente o se la chiamata fallisce/va in timeout: in entrambi i casi il
// chiamante deve mostrare il fallback contatti già esistente; reason indica il
// motivo per il logging.
async function askAI(question: string, page: string, faqs: Faq[]): Promise<AiResult> {
  try {
    const resp = await fetch('/api/chatbot-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, page, faqs }),
    });
    const data = await resp.json().catch(() => null);
    if (resp.ok && data?.pertinent && typeof data.answer === 'string' && data.answer.trim()) {
      return { answer: data.answer.trim(), reason: null };
    }
    const reason: UnansweredReason = data?.reason === 'off-topic' ? 'off-topic' : 'ai-error';
    return { answer: null, reason };
  } catch {
    return { answer: null, reason: 'ai-error' };
  }
}

export default function Chatbot() {
  const { theme } = useTheme() || { theme: 'light' };
  // Nome, saluto, segnaposto, messaggio di ripiego ed email di contatto: opzioni globali (tab Chatbot);
  // il telefono è quello dell'identità del sito.
  const { chatbot, identita } = useSiteOptions();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Home su telefono: il bottone tondo coprirebbe "Cerca" della hero (a 390px con finestre alte 675-760px). Resta nascosto finché la hero
  // non è scorsa via; sulle altre pagine, a schermi larghi o con la chat aperta c'è sempre. Senza JS (primo render) è visibile.
  const [oltreHero, setOltreHero] = useState(true);
  useEffect(() => {
    if (router.pathname !== '/') { setOltreHero(true); return undefined; }
    const mobile = window.matchMedia('(max-width: 640px)');
    const aggiorna = () => {
      const hero = document.querySelector('section.hero');
      setOltreHero(!mobile.matches || !hero || hero.getBoundingClientRect().bottom <= 0);
    };
    aggiorna();
    window.addEventListener('scroll', aggiorna, { passive: true });
    window.addEventListener('resize', aggiorna);
    return () => { window.removeEventListener('scroll', aggiorna); window.removeEventListener('resize', aggiorna); };
  }, [router.pathname]);
  const [selected, setSelected] = useState<Faq | null>(null);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [notPertinent, setNotPertinent] = useState(false);
  const [query, setQuery] = useState('');
  const [btnHover, setBtnHover] = useState(false);
  const [chipHover, setChipHover] = useState<number | null>(null);
  // true se il bot è già stato aperto in questa sessione (sessionStorage): in tal
  // caso l'animazione breathe/glow del pulsante non deve più ripartire.
  const [hasOpenedOnce, setHasOpenedOnce] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(CHATBOT_OPENED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const bodyRef = useRef<HTMLDivElement>(null);
  // Con WordPress attivo le FAQ arrivano dalle opzioni (toFaq: domanda/risposta → q/a); altrimenti i testi locali.
  const gruppi: FaqGruppi = chatbot.faq
    ? { formazione: toFaq(chatbot.faq.formazione), lavoro: toFaq(chatbot.faq.lavoro), generale: toFaq(chatbot.faq.generale) }
    : FAQ_LOCALI;
  const faqs = useFAQ(gruppi);

  const handleAsk = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setQuery('');
    setAiAnswer(null);

    const match = findBestAnswer(q, [...gruppi.formazione, ...gruppi.lavoro, ...gruppi.generale]);
    if (match) {
      setSelected(match);
      setNotPertinent(false);
      return;
    }

    setSelected(null);

    if (!isOnTopic(q)) {
      setNotPertinent(true);
      logUnanswered(q, router.pathname, 'off-topic');
      return;
    }

    // Domanda pertinente ma senza match locale: prova il fallback AI prima di
    // arrendersi al fallback contatti (ultima rete di sicurezza).
    setAiLoading(true);
    const { answer, reason } = await askAI(q, router.pathname, faqs);
    setAiLoading(false);

    if (answer) {
      setAiAnswer(answer);
      setNotPertinent(false);
    } else {
      setNotPertinent(true);
      logUnanswered(q, router.pathname, reason ?? 'ai-error');
    }
  };

  useEffect(() => {
    if ((selected || notPertinent || aiAnswer || aiLoading) && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [selected, notPertinent, aiAnswer, aiLoading]);

  // Focus: all'apertura va nella finestra; quando il pulsante premuto sparisce (domanda scelta, «Torna alle domande») resta nella
  // conversazione; alla chiusura torna al pulsante tondo.
  const finestraRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) finestraRef.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (open && document.activeElement === document.body) bodyRef.current?.focus({ preventScroll: true });
  }, [open, selected, notPertinent, aiAnswer]);

  const handleOpen = () => {
    setOpen(true);
    setSelected(null);
    setAiAnswer(null);
    setAiLoading(false);
    setNotPertinent(false);
    if (!hasOpenedOnce) {
      setHasOpenedOnce(true);
      try {
        sessionStorage.setItem(CHATBOT_OPENED_KEY, '1');
      } catch {
        // sessionStorage non disponibile (es. privacy mode): l'animazione
        // semplicemente ripartirà alla prossima apertura, non è un problema critico.
      }
    }
  };

  const handleClose = () => {
    if (finestraRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
    setOpen(false);
    setSelected(null);
    setAiAnswer(null);
    setAiLoading(false);
    setNotPertinent(false);
  };

  if (!chatbot.attivo) return null;

  return (
    <div
      className={`chatbot-root${oltreHero || open ? '' : ' chatbot-root--nascosto'}`}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) handleClose(); }}
    >
      <style jsx>{`
        .chatbot-root {
          position: fixed;
          /* Il banner cookie (CookieConsent.tsx) alza --cookie-banner-height alla propria
             altezza reale mentre è visibile, così il FAB resta sempre sopra e non finisce
             nascosto dietro il banner su nessuna dimensione di schermo. */
          bottom: calc(2rem + var(--cookie-banner-height, 0px) + env(safe-area-inset-bottom, 0px));
          right: calc(2rem + env(safe-area-inset-right, 0px));
          z-index: 9999;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          pointer-events: none;
          transition: bottom 0.25s ease;
        }
        /* Su tablet/mobile il bottone flottante ha più probabilità di finire sopra
           contenuti di pagina (card, tab, CTA) proprio nel primo schermo utile:
           lo rimpiccioliamo e lo avviciniamo all'angolo per ridurre l'area coperta. */
        @media (max-width: 1024px) {
          .chatbot-root {
            bottom: calc(0.75rem + var(--cookie-banner-height, 0px) + env(safe-area-inset-bottom, 0px));
            right: calc(0.75rem + env(safe-area-inset-right, 0px));
          }
        }
        /* Home su telefono, hero ancora in vista: il bottone non c'è (visibility e non display: niente salti, e non resta nel tab order). */
        .chatbot-root--nascosto { opacity: 0; visibility: hidden; transform: translateY(8px); }
        .chatbot-root { transition: bottom 0.25s ease, opacity 0.25s ease, transform 0.25s ease, visibility 0.25s; }
        @keyframes chatbot-breathe {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.16); }
        }
        .chatbot-toggle-mark {
          animation: chatbot-breathe 2.2s ease-in-out infinite;
          transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease;
        }
        @keyframes chatbot-glow {
          0%, 100% { box-shadow: 0 4px 20px var(--chatbot-glow-color, rgba(0,140,149,0.45)); }
          50% { box-shadow: 0 4px 32px var(--chatbot-glow-color, rgba(0,140,149,0.45)), 0 0 0 8px var(--chatbot-glow-ring, rgba(0,140,149,0.12)); }
        }
        .chatbot-toggle-btn {
          animation: chatbot-glow 2.2s ease-in-out infinite;
        }
        .chatbot-toggle-mark.is-open {
          animation: none;
          transform: rotate(90deg) scale(0.9);
          opacity: 0;
        }
        .chatbot-toggle-mark.no-breathe {
          animation: none;
        }
        .chatbot-toggle-size {
          width: 56px;
          height: 56px;
        }
        .chatbot-icon-size {
          width: 30px;
          height: 30px;
          filter: drop-shadow(0 1px 3px rgba(0,0,0,0.25));
        }
        /* Bottone più piccolo su tablet/mobile: riduce l'area che può finire sopra
           contenuti di pagina nel primo schermo utile (vedi .chatbot-root sopra). */
        @media (max-width: 1024px) {
          .chatbot-toggle-size {
            /* 44px = target minimo consigliato WCAG 2.5.5 per elementi touch */
            width: 44px;
            height: 44px;
          }
          .chatbot-icon-size {
            width: 23px;
            height: 23px;
          }
        }
        .chatbot-toggle-close {
          transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease;
          transform: rotate(-90deg) scale(0.5);
          opacity: 0;
        }
        .chatbot-toggle-close.is-open {
          transform: rotate(0deg) scale(1);
          opacity: 1;
        }
        .chatbot-toggle-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .chatbot-toggle-label {
          position: absolute;
          right: calc(100% + 0.6rem);
          white-space: nowrap;
          padding: 0.4rem 0.8rem;
          border-radius: 999px;
          font-size: 0.8rem;
          font-weight: 700;
          opacity: 0;
          transform: translateX(6px);
          transition: opacity 0.18s ease, transform 0.18s ease;
          pointer-events: none;
        }
        .chatbot-toggle-label.is-visible {
          opacity: 1;
          transform: translateX(0);
        }
        /* L'etichetta ha senso solo con un puntatore preciso (mouse): sui
           dispositivi touch onMouseEnter/Leave può restare "bloccato" dopo un
           tap, quindi la nascondiamo del tutto dove non c'è vero hover. */
        @media (hover: none) {
          .chatbot-toggle-label {
            display: none;
          }
        }
        .chatbot-window {
          width: 360px;
          max-width: calc(100vw - 2rem);
        }
        .chatbot-body {
          padding: 1rem;
        }
        /* Su schermi stretti la finestra si avvicina troppo ai bordi con lo
           scarto fisso di 2rem: lo riduciamo e stringiamo leggermente il
           padding interno per guadagnare spazio utile al testo. */
        @media (max-width: 380px) {
          .chatbot-window {
            max-width: calc(100vw - 1.5rem);
          }
          .chatbot-body,
          .chatbot-footer {
            padding: 0.75rem;
          }
        }
      `}</style>

      {/* Finestra chat */}
      {/* Chiusa: `inert` toglie la finestra da Tab e dai lettori di schermo (prima i suoi pulsanti restavano raggiungibili pur essendo invisibili). Aperta: regione con nome. */}
      <div ref={finestraRef} tabIndex={-1} className="chatbot-window" role="region" aria-label="Assistente virtuale Alètheia" inert={!open} style={{
        borderRadius: '1.25rem',
        boxShadow: theme === 'dark' ? '0 20px 60px rgba(0,0,0,0.4)' : '0 20px 60px rgba(0,0,0,0.18)',
        overflow: 'hidden',
        background: theme === 'dark' ? '#004d52' : '#fff',
        marginBottom: '0.75rem',
        transformOrigin: 'bottom right',
        transform: open ? 'scale(1)' : 'scale(0.85)',
        opacity: open ? 1 : 0,
        pointerEvents: open ? 'auto' : 'none',
        transition: 'transform 0.25s ease, opacity 0.25s ease',
        // Il wrapper esterno ha pointerEvents:none (occupa un'area fissa 360x583 in basso a
        // destra, sovrapposta ad altri elementi della pagina anche a chat chiusa): questa
        // finestra deve riattivare i click solo quando è effettivamente visibile (open).
      }}>

        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, var(--primary-fill), var(--primary-strong))',
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem', lineHeight: 1.2 }}>{chatbot.nome}</div>
            <div style={{ fontSize: '0.72rem', color: '#fff', marginTop: '0.15rem' }}>{chatbot.benvenuto}</div>
          </div>
          <button
            onClick={handleClose}
            style={{
              background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%',
              width: '28px', height: '28px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, transition: 'background 0.2s',
            }}
            aria-label="Chiudi chat"
          >
            <i className="fas fa-times" style={{ color: '#fff', fontSize: '0.8rem' }}></i>
          </button>
        </div>

        {/* Body */}
        <div ref={bodyRef} tabIndex={-1} className="chatbot-body" style={{
          background: theme === 'dark' ? '#004d52' : '#fff',
          overflowY: 'auto',
          maxHeight: '380px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}>
          {aiLoading ? (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div style={{
                background: theme === 'dark' ? '#374151' : '#fff',
                border: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
                borderRadius: '1rem 1rem 1rem 0.25rem',
                padding: '0.75rem 1rem',
                fontSize: '0.82rem',
                color: theme === 'dark' ? '#CBD5E1' : '#64748B',
                maxWidth: '90%',
              }}>
                <i className="fas fa-circle-notch fa-spin" style={{ marginRight: '0.4rem' }}></i>
                Sto cercando una risposta...
              </div>
            </div>
          ) : aiAnswer !== null ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  background: theme === 'dark' ? '#374151' : '#fff',
                  border: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
                  borderRadius: '1rem 1rem 1rem 0.25rem',
                  padding: '0.75rem 1rem',
                  fontSize: '0.82rem',
                  color: theme === 'dark' ? '#E2E8F0' : '#334155',
                  maxWidth: '90%',
                  lineHeight: 1.6,
                }}>
                  {aiAnswer}
                  <div style={{ marginTop: '0.6rem', borderTop: theme === 'dark' ? '1px solid #4B5563' : '1px solid #F1F5F9', paddingTop: '0.5rem' }}>
                    <a href="/#contatti" style={{ fontSize: '0.76rem', color: 'var(--primary-text)', fontWeight: 700, textDecoration: 'none' }}>
                      Contattaci per saperne di più <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setAiAnswer(null)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: theme === 'dark' ? '#CBD5E1' : '#64748B', fontSize: '0.78rem', fontWeight: 600,
                  padding: '0.25rem 0', textAlign: 'left', marginTop: '0.25rem',
                  display: 'flex', alignItems: 'center', gap: '0.35rem',
                }}
              >
                <span aria-hidden="true">←</span> Torna alle domande
              </button>
            </>
          ) : notPertinent ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  background: theme === 'dark' ? '#374151' : '#fff',
                  border: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
                  borderRadius: '1rem 1rem 1rem 0.25rem',
                  padding: '0.75rem 1rem',
                  fontSize: '0.82rem',
                  color: theme === 'dark' ? '#E2E8F0' : '#334155',
                  maxWidth: '90%',
                  lineHeight: 1.6,
                }}>
                  {chatbot.fallback}
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                    <a
                      href={`tel:${identita.telefono.replace(/[^+\d]/g, '')}`}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                        background: 'var(--primary-fill)',
                        color: '#fff', fontWeight: 700, fontSize: '0.76rem',
                        padding: '0 0.9rem', minHeight: 'var(--btn-height-sm)', whiteSpace: 'nowrap', borderRadius: 'var(--btn-radius)', textDecoration: 'none',
                      }}
                    >
                      <i className="fas fa-phone" style={{ fontSize: '0.7rem' }}></i>
                      Chiamaci
                    </a>
                    <a
                      href={`mailto:${chatbot.email}`}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                        background: 'transparent',
                        border: '1px solid var(--primary)',
                        color: 'var(--primary-text)',
                        fontWeight: 700, fontSize: '0.76rem',
                        padding: '0 0.9rem', minHeight: 'var(--btn-height-sm)', whiteSpace: 'nowrap', borderRadius: 'var(--btn-radius)', textDecoration: 'none',
                      }}
                    >
                      <i className="fas fa-envelope" style={{ fontSize: '0.7rem' }}></i>
                      Scrivici
                    </a>
                  </div>
                </div>
              </div>

              {faqs.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.74rem', fontWeight: 600, color: theme === 'dark' ? '#CBD5E1' : '#64748B' }}>
                    Forse ti interessa anche:
                  </p>
                  {faqs.slice(0, 3).map((faq, i) => (
                    <button
                      key={faq.q}
                      onClick={() => {
                        setSelected(faq);
                        setNotPertinent(false);
                      }}
                      onMouseEnter={() => setChipHover(i)}
                      onMouseLeave={() => setChipHover(null)}
                      style={{
                        background: chipHover === i
                          ? (theme === 'dark' ? '#1e3a3a' : '#F0FDFA')
                          : (theme === 'dark' ? '#374151' : '#fff'),
                        border: chipHover === i ? '1px solid #018891' : (theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0'),
                        borderRadius: '999px',
                        padding: '0.55rem 0.9rem',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: chipHover === i ? 'var(--primary-text)' : (theme === 'dark' ? '#E2E8F0' : '#0F172A'),
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%',
                        transition: 'all 0.2s',
                        lineHeight: 1.4,
                      }}
                    >
                      {faq.q}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setNotPertinent(false)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: theme === 'dark' ? '#CBD5E1' : '#64748B', fontSize: '0.78rem', fontWeight: 600,
                  padding: '0.25rem 0', textAlign: 'left', marginTop: '0.25rem',
                  display: 'flex', alignItems: 'center', gap: '0.35rem',
                }}
              >
                <span aria-hidden="true">←</span> Torna alle domande
              </button>
            </>
          ) : selected === null ? (
            <>
              <p style={{ margin: '0 0 0.5rem', fontSize: '0.8rem', color: theme === 'dark' ? '#CBD5E1' : '#64748B', textAlign: 'center' }}>
                Scrivi una domanda qui sotto o scegline una per ricevere una risposta immediata
              </p>
              {faqs.map((faq, i) => (
                <button
                  key={i}
                  onClick={() => setSelected(faq)}
                  onMouseEnter={() => setChipHover(i)}
                  onMouseLeave={() => setChipHover(null)}
                  style={{
                    background: chipHover === i
                      ? (theme === 'dark' ? '#1e3a3a' : '#F0FDFA')
                      : (theme === 'dark' ? '#374151' : '#fff'),
                    border: chipHover === i ? '1px solid #018891' : (theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0'),
                    borderRadius: '999px',
                    padding: '0.6rem 1rem',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: chipHover === i ? 'var(--primary-text)' : (theme === 'dark' ? '#E2E8F0' : '#0F172A'),
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                    transition: 'all 0.2s',
                    lineHeight: 1.4,
                  }}
                >
                  {faq.q}
                </button>
              ))}
            </>
          ) : (
            <>
              {/* Domanda (destra) */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{
                  background: 'var(--primary-fill)',
                  color: '#fff',
                  borderRadius: '1rem 1rem 0.25rem 1rem',
                  padding: '0.65rem 1rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  maxWidth: '85%',
                  lineHeight: 1.45,
                }}>
                  {selected.q}
                </div>
              </div>

              {/* Risposta (sinistra) */}
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  background: theme === 'dark' ? '#374151' : '#fff',
                  border: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
                  borderRadius: '1rem 1rem 1rem 0.25rem',
                  padding: '0.75rem 1rem',
                  fontSize: '0.82rem',
                  color: theme === 'dark' ? '#E2E8F0' : '#334155',
                  maxWidth: '90%',
                  lineHeight: 1.6,
                }}>
                  {selected.a}
                  <div style={{ marginTop: '0.6rem', borderTop: theme === 'dark' ? '1px solid #4B5563' : '1px solid #F1F5F9', paddingTop: '0.5rem' }}>
                    <a href="/#contatti" style={{ fontSize: '0.76rem', color: 'var(--primary-text)', fontWeight: 700, textDecoration: 'none' }}>
                      Contattaci per saperne di più <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Torna alle domande */}
              <button
                onClick={() => setSelected(null)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: theme === 'dark' ? '#CBD5E1' : '#64748B', fontSize: '0.78rem', fontWeight: 600,
                  padding: '0.25rem 0', textAlign: 'left', marginTop: '0.25rem',
                  display: 'flex', alignItems: 'center', gap: '0.35rem',
                }}
              >
                <span aria-hidden="true">←</span> Torna alle domande
              </button>
            </>
          )}
        </div>

        {/* Footer - barra per formulare una domanda libera (risposte solo su temi del sito) */}
        <form onSubmit={handleAsk} className="chatbot-footer" style={{
          background: theme === 'dark' ? '#374151' : '#fff',
          borderTop: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
          padding: '0.75rem',
          display: 'flex',
          gap: '0.5rem',
        }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={chatbot.placeholder}
            aria-label="Scrivi la tua domanda all’assistente"
            style={{
              flex: 1,
              minWidth: 0,
              background: theme === 'dark' ? '#1f2937' : '#F8FAFC',
              border: theme === 'dark' ? '1px solid #4B5563' : '1px solid #E2E8F0',
              borderRadius: '999px',
              padding: '0.55rem 1rem',
              fontSize: '0.82rem',
              color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            aria-label="Invia domanda"
            style={{
              background: 'var(--primary-fill)',
              border: 'none',
              borderRadius: '50%',
              width: '38px', height: '38px',
              flexShrink: 0,
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <i className="fas fa-paper-plane" style={{ color: '#fff', fontSize: '0.85rem' }}></i>
          </button>
        </form>
      </div>

      {/* Pulsante toggle */}
      <div className="chatbot-toggle-wrap">
        {!open && (
          <span
            className={`chatbot-toggle-label${btnHover ? ' is-visible' : ''}`}
            style={{
              background: theme === 'dark' ? '#1f2937' : '#fff',
              color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
              boxShadow: theme === 'dark' ? '0 4px 16px rgba(0,0,0,0.4)' : '0 4px 16px rgba(0,0,0,0.15)',
            }}
          >
            Chiedi
          </span>
        )}
        <button
        ref={toggleRef}
        onClick={open ? handleClose : handleOpen}
        onMouseEnter={() => setBtnHover(true)}
        onMouseLeave={() => setBtnHover(false)}
        aria-label={open ? 'Chiudi assistente' : 'Apri assistente FAQ'}
        className={`chatbot-toggle-size${!open && !hasOpenedOnce ? ' chatbot-toggle-btn' : ''}`}
        style={{
          position: 'relative',
          borderRadius: '50%',
          background: 'var(--primary-fill)',
          border: 'none',
          cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: open ? (theme === 'dark' ? '0 4px 20px rgba(1,136,145,0.45)' : '0 4px 20px rgba(1,136,145,0.45)') : undefined,
          '--chatbot-glow-color': theme === 'dark' ? 'rgba(1,136,145,0.45)' : 'rgba(1,136,145,0.45)',
          '--chatbot-glow-ring': theme === 'dark' ? 'rgba(1,136,145,0.14)' : 'rgba(1,136,145,0.12)',
          transform: btnHover ? 'scale(1.08)' : 'scale(1)',
          transition: 'transform 0.2s ease',
          flexShrink: 0,
          pointerEvents: 'auto',
        } as CSSProperties}
      >
        <div className="chatbot-icon-size" style={{ position: 'relative' }}>
          <Image
            src="/images/logo/pittogramma-white.png"
            alt=""
            aria-hidden="true"
            fill
            sizes="26px"
            className={`chatbot-toggle-mark${open ? ' is-open' : ''}${hasOpenedOnce ? ' no-breathe' : ''}`}
            style={{ objectFit: 'contain' }}
          />
          <i
            className={`fas fa-times chatbot-toggle-close${open ? ' is-open' : ''}`}
            style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '1.3rem' }}
          ></i>
        </div>
        </button>
      </div>
    </div>
  );
}
