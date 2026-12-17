import { Children, cloneElement, isValidElement, useEffect, useId, useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';

// Accessibilità dei moduli (WCAG 1.3.1, 3.3.1, 3.3.3, 4.1.2): un solo punto che collega etichetta, campo e messaggio d'errore.
// Lo usano i `Field` dei sette moduli del sito: a loro resta lo stile, qui c'è il collegamento.

const CONTROLLI = new Set(['input', 'select', 'textarea']);

type PropsControllo = { id?: string; type?: string; children?: ReactNode };

/** Cerca il primo input/select/textarea tra i figli (fino a 3 livelli) e restituisce l'albero con gli attributi di accessibilità. */
function collega(nodi: ReactNode, attr: Record<string, unknown>, fallbackId: string, trovato: { id: string | null }, livello = 0): ReactNode {
  return Children.map(nodi, (nodo) => {
    if (!isValidElement(nodo) || trovato.id) return nodo;
    const el = nodo as ReactElement<PropsControllo>;
    if (typeof el.type === 'string' && CONTROLLI.has(el.type) && el.props.type !== 'hidden') {
      const id = el.props.id ?? fallbackId;
      trovato.id = id;
      return cloneElement(el, { ...attr, id } as Partial<PropsControllo>);
    }
    if (livello < 3 && el.props.children) {
      return cloneElement(el, undefined, collega(el.props.children, attr, fallbackId, trovato, livello + 1));
    }
    return nodo;
  });
}

/**
 * Per i `Field` dei moduli. Restituisce:
 *  - `campo`: i figli con id, `required`, `aria-required`, `aria-invalid` e `aria-describedby` (verso il messaggio d'errore) sul controllo;
 *  - `htmlFor`: l'id del controllo, da mettere sulla <label>;
 *  - `erroreId`: l'id da dare al messaggio d'errore (che deve restare nel DOM solo quando c'è un errore).
 */
export function useCampoAccessibile(children: ReactNode, { required, error, hintId }: { required?: boolean; error?: string | null; hintId?: string }) {
  const generato = useId();
  const erroreId = `${generato}-errore`;
  const trovato: { id: string | null } = { id: null };
  const descrizione = [error ? erroreId : null, hintId || null].filter(Boolean).join(' ') || undefined;
  const campo = collega(children, {
    ...(required ? { required: true, 'aria-required': 'true' } : {}),
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': descrizione,
  }, generato, trovato);
  return { campo, htmlFor: trovato.id ?? undefined, erroreId };
}

/**
 * All'invio, se compaiono errori nuovi, porta il focus sul primo campo con errore (in ordine di pagina).
 * Va chiamato nel modulo con l'oggetto `errors` dello stato; non agisce mentre l'utente corregge i campi (gli errori diminuiscono).
 */
export function useFocusPrimoErrore(errors: Record<string, unknown>) {
  const precedenti = useRef<Set<string>>(new Set());
  useEffect(() => {
    const chiavi = Object.keys(errors).filter((k) => errors[k]);
    const nuovi = chiavi.some((k) => !precedenti.current.has(k));
    precedenti.current = new Set(chiavi);
    if (!nuovi) return;
    const primo = document.querySelector<HTMLElement>('form [aria-invalid="true"]');
    primo?.focus();
  }, [errors]);
}
