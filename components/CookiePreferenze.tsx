import type { ReactNode } from 'react';

// Pannello delle preferenze cookie (dentro la finestra di CookieConsent): una riga per categoria, con interruttore.
// Le categorie sono solo quelle con strumenti realmente presenti sul sito: tecnici, statistici (Google Analytics) e
// contenuti incorporati (Google Maps). Marketing/profilazione NON c'è perché nessuno strumento di quel tipo è attivo.

function Interruttore({ id, nome, descrizione, checked, disabled, onChange }: {
  id: string; nome: string; descrizione: ReactNode; checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-4 py-4 border-t border-gray-200 dark:border-gray-700">
      <div className="flex-1 min-w-0">
        <label htmlFor={id} className="block font-bold text-gray-900 dark:text-gray-50">{nome}</label>
        <p id={`${id}-descr`} className="mt-1 text-sm text-gray-600 dark:text-gray-300">{descrizione}</p>
      </div>
      <span className="cookie-switch">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={`${id}-descr`}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <span className="cookie-switch-track" aria-hidden="true" />
      </span>
    </div>
  );
}

export default function CookiePreferenze({ stats, embeds, onStats, onEmbeds }: {
  stats: boolean; embeds: boolean; onStats: (v: boolean) => void; onEmbeds: (v: boolean) => void;
}) {
  return (
    <div>
      <Interruttore
        id="cookie-tecnici"
        nome="Tecnici (sempre attivi)"
        descrizione="Servono al funzionamento del sito e a ricordare le tue scelte: tema chiaro/scuro e preferenze sui cookie. Non richiedono consenso, per questo non si possono disattivare."
        checked
        disabled
      />
      <Interruttore
        id="cookie-stats"
        nome="Statistici"
        descrizione="Google Analytics 4 (Google Ireland Ltd.) ci dice quali pagine vengono visitate, per migliorare il sito. Usa i cookie _ga e _ga_NSW74E2HE9, che durano 13 mesi."
        checked={stats}
        onChange={onStats}
      />
      <Interruttore
        id="cookie-embeds"
        nome="Contenuti incorporati"
        descrizione="Mappa di Google Maps nella pagina Contatti (Google Ireland Ltd.). Senza consenso al suo posto c’è un segnaposto con il pulsante «Mostra la mappa»."
        checked={embeds}
        onChange={onEmbeds}
      />
    </div>
  );
}
