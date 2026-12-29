import { useCampoAccessibile, useFocusPrimoErrore } from '../lib/campo-accessibile';
import Head from 'next/head';
import { useState, useRef } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import LinkText from '../components/LinkText';
import { useSiteOptions } from '../context/SiteOptionsContext';
import { getPagina } from '../lib/wp-pagine';
import { isrOptions } from '../lib/wp';
import { withSiteOptions } from '../lib/wp-site';
import { validaModulo, validaAllegato, descrizioneAllegato } from '../lib/moduli';
import { useInvioModulo } from '../lib/use-invio-modulo';
import EsitoModulo from '../components/EsitoModulo';
import CampoTrappola from '../components/CampoTrappola';

const EMPTY = {
  nome: '', email: '', tipologia: '', parti: '', oggetto: '', messaggio: '',
  privacy: false, allegato: null,
};

function Field({ label, required, children, error }) {
  const { campo, htmlFor, erroreId } = useCampoAccessibile(children, { required, error });
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-bold tracking-wide text-gray-700 dark:text-gray-300">
        {label}{required && <span className="text-primary-text dark:text-primary-on-dark ml-0.5" aria-hidden="true">*</span>}
      </label>
      {campo}
      {error && (
        <p id={erroreId} role="alert" className="text-xs text-red-600 dark:text-red-400 m-0 flex items-center gap-1.5">
          <i className="fas fa-exclamation-circle" aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  'w-full px-4 py-2.5 rounded-lg text-sm border border-gray-300 dark:border-gray-500 ' +
  'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-50 placeholder-gray-400 dark:placeholder-gray-500 ' +
  'outline-none focus:border-primary dark:focus:border-primary-on-dark transition-colors';

// Testi: pagina WordPress "reclami-proposte" se WP_URL è impostato, altrimenti i valori locali (data/pagine.js).
async function getPageStaticProps() {
  return { props: { pagina: await getPagina('reclami-proposte') }, ...isrOptions() };
}

export default function ReclamiProposte({ pagina }) {
  const T = pagina.testi;
  const { moduli, identita } = useSiteOptions();
  const [fields, setFields] = useState(EMPTY);
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState({});
  useFocusPrimoErrore(errors);
  // Invio reale: il server (pages/api/moduli/reclami) risponde "ok" solo se Resend ha accettato l'email.
  const { inviando: loading, esito, invia, azzera } = useInvioModulo('reclami', identita.email);
  const submitted = esito?.stato === 'ok';
  const fileRef = useRef(null);

  const set = (k) => (e) => {
    setFields((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  // Valori di testo (l'allegato viaggia a parte)
  const valori = () => { const { allegato, ...resto } = fields; return resto; };

  function handleFile(e) {
    const file = e.target.files[0];
    if (file) {
      setFields((p) => ({ ...p, allegato: file }));
      setFileName(file.name);
      setErrors((p) => ({ ...p, allegato: validaAllegato('reclami', file, identita.email) || undefined }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    // Regole condivise con il server: lib/moduli.ts
    const errs = validaModulo('reclami', valori());
    if (fields.allegato) { const m = validaAllegato('reclami', fields.allegato, identita.email); if (m) errs.allegato = m; }
    if (Object.keys(errs).length) {
      setErrors(errs);
      requestAnimationFrame(() => form.querySelector('[role="alert"]')?.scrollIntoView({ block: 'center' }));
      return;
    }
    setErrors({});
    const r = await invia(form, valori(), fields.allegato);
    if (r.stato === 'errori') setErrors(r.errori);
  }

  return (
    <>
      <Head>
        <title>{pagina.seo.titolo || "Reclami e Proposte | Alètheia S.r.l."}</title>
      </Head>
      <Header />
      <main id="contenuto" className="bg-white dark:bg-gray-900 min-h-screen">
        <section className="max-w-3xl mx-auto px-6 sm:px-12 pt-40 pb-24">
          <span className="text-primary-text dark:text-primary-on-dark font-bold text-xs tracking-widest uppercase mb-4 block">{T.hero_eyebrow}</span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-gray-50 mb-4">{T.hero_titolo}</h1>
          <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-10">
            <LinkText text={T.hero_sottotitolo} className="text-primary-text dark:text-primary-on-dark underline" />
          </p>

          {submitted ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center border border-gray-200 dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-800">
              <div className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center text-primary dark:text-primary-on-dark text-2xl">
                <i className="fas fa-check" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">{moduli.successoReclami.titolo}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-300 max-w-sm">{moduli.successoReclami.testo}</p>
              <button
                onClick={() => { azzera(); setFields(EMPTY); setFileName(''); setErrors({}); }}
                className="mt-2 inline-flex items-center justify-center px-6 min-h-9 whitespace-nowrap rounded-full text-sm font-semibold border border-primary text-primary dark:text-primary-on-dark dark:border-primary-on-dark hover:bg-primary hover:text-white dark:hover:bg-primary-on-dark dark:hover:text-gray-900 transition-colors"
              >
                Invia un&apos;altra segnalazione
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label="Nome e Cognome (facoltativo)" error={errors.nome}>
                  <input autoComplete="name" type="text" value={fields.nome} onChange={set('nome')} placeholder="Mario Rossi" className={inputClass} />
                </Field>
                <Field label="Email (facoltativa, per ricevere risposta)" error={errors.email}>
                  <input autoComplete="email" type="email" value={fields.email} onChange={set('email')} placeholder="mario@esempio.it" className={inputClass} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label="Tipologia di comunicazione" required error={errors.tipologia}>
                  <select value={fields.tipologia} onChange={set('tipologia')} className={inputClass}>
                    <option value="">Seleziona…</option>
                    <option value="Proposta">Proposta</option>
                    <option value="Reclamo">Reclamo</option>
                    <option value="Altro">Altro</option>
                  </select>
                </Field>
                <Field label="Parti interessate" required error={errors.parti}>
                  <select value={fields.parti} onChange={set('parti')} className={inputClass}>
                    <option value="">Seleziona…</option>
                    <option value="Fornitori">Fornitori</option>
                    <option value="Dipendenti">Dipendenti</option>
                    <option value="Clienti">Clienti</option>
                    <option value="Altro">Altro</option>
                  </select>
                </Field>
              </div>

              <Field label="Oggetto" required error={errors.oggetto}>
                <input type="text" value={fields.oggetto} onChange={set('oggetto')} placeholder="Oggetto della segnalazione" className={inputClass} />
              </Field>

              <Field label="Messaggio" required error={errors.messaggio}>
                <textarea
                  value={fields.messaggio}
                  onChange={set('messaggio')}
                  rows={5}
                  placeholder="Descrivi la tua segnalazione…"
                  className={inputClass + ' resize-y'}
                />
              </Field>

              <Field label="Allega il modulo (opzionale, max 4 MB)" error={errors.allegato}>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full text-left font-sans flex items-center gap-3 px-4 py-2.5 rounded-lg cursor-pointer border border-dashed border-primary/40 dark:border-primary-on-dark/40 bg-primary/5 dark:bg-[#018891]/5 hover:border-primary dark:hover:border-primary-on-dark transition-colors"
                >
                  <span className={`text-sm ${fileName ? 'text-gray-900 dark:text-gray-50' : 'text-gray-600 dark:text-gray-300'}`}>
                    {fileName || `Clicca per allegare un file (${descrizioneAllegato('reclami')})`}
                  </span>
                </button>
                <input ref={fileRef} type="file" data-testid="allegato" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={handleFile} className="hidden" />
              </Field>

              <div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    aria-required="true"
                    aria-invalid={errors.privacy ? 'true' : undefined}
                    aria-describedby={errors.privacy ? 'privacy-errore' : undefined}
                    checked={fields.privacy}
                    onChange={(e) => { setFields((p) => ({ ...p, privacy: e.target.checked })); if (errors.privacy) setErrors((p) => ({ ...p, privacy: undefined })); }}
                    className="mt-1"
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                    <LinkText text={moduli.privacyTesto} className="text-primary-text dark:text-primary-on-dark underline" />
                    <span className="text-primary-text dark:text-primary-on-dark font-bold ml-0.5" aria-hidden="true">*</span>
                  </span>
                </label>
                {errors.privacy && (
                  <p id="privacy-errore" role="alert" className="text-xs text-red-600 dark:text-red-400 mt-2 mb-0 flex items-center gap-1.5">
                    <i className="fas fa-exclamation-circle" aria-hidden="true" /> {errors.privacy}
                  </p>
                )}
              </div>

              <CampoTrappola />
              <EsitoModulo esito={esito} tipo="reclami" valori={valori()} allegato={fields.allegato ? fields.allegato.name : undefined} />

              <button
                type="submit"
                disabled={loading}
                className="self-start mt-2 inline-flex items-center justify-center px-8 min-h-[44px] whitespace-nowrap rounded-full font-semibold text-sm text-white bg-[var(--primary-text-on-light)] hover:bg-[#006B73] disabled:opacity-60 transition-colors shadow-md"
              >
                {loading ? 'Invio in corso…' : 'Invia segnalazione'}
              </button>
            </form>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}

// Opzioni globali (Header/Footer) da WordPress o dati locali: vedi lib/wp-site.ts.
export const getStaticProps = withSiteOptions(getPageStaticProps);
