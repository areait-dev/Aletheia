import { useEffect, useState } from 'react';
import { scrollToTopNow } from '../lib/lenis';

/** Pulsante «Torna su»: compare dopo aver scorso un po' la pagina, in basso a sinistra (il chatbot sta a destra). */
const SOGLIA_PX = 600;

export default function TornaSu() {
  const [visibile, setVisibile] = useState(false);

  useEffect(() => {
    const aggiorna = () => setVisibile(window.scrollY > SOGLIA_PX);
    aggiorna();
    window.addEventListener('scroll', aggiorna, { passive: true });
    return () => window.removeEventListener('scroll', aggiorna);
  }, []);

  // Non c'è nell'HTML pre-renderizzato e non resta nel tab order finché non serve.
  if (!visibile) return null;

  return (
    <button
      type="button"
      className="torna-su"
      onClick={scrollToTopNow}
      aria-label="Torna all’inizio della pagina"
    >
      <i className="fas fa-arrow-up" aria-hidden="true" />
    </button>
  );
}
