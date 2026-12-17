import { useEffect, useState } from 'react';
import { EVENTO_CONSENSO, leggiConsenso, type Consenso } from './cookie-consenso';

/**
 * Consenso ai cookie corrente. Vale null finché non si è scelto (e anche sul server e nel primo render, per non
 * differire dall'HTML pre-renderizzato). Si aggiorna da solo a ogni scelta fatta nel banner.
 */
export function useConsenso(): Consenso | null {
  const [consenso, setConsenso] = useState<Consenso | null>(null);
  useEffect(() => {
    setConsenso(leggiConsenso());
    const aggiorna = (e: Event) => setConsenso((e as CustomEvent<Consenso | null>).detail ?? leggiConsenso());
    window.addEventListener(EVENTO_CONSENSO, aggiorna);
    return () => window.removeEventListener(EVENTO_CONSENSO, aggiorna);
  }, []);
  return consenso;
}
