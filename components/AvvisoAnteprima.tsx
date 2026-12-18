import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

/**
 * Avviso «Sei in anteprima» con l'uscita. Il Preview Mode resta nel browser per ore dopo aver aperto l'editor di WordPress, e in quel
 * tempo ogni pagina si ricostruisce al momento (più lenta). Non compare nel riquadro dell'editor né ai visitatori.
 */
export default function AvvisoAnteprima() {
  const router = useRouter();
  const [fuoriDalRiquadro, setFuoriDalRiquadro] = useState(false);

  useEffect(() => setFuoriDalRiquadro(window.parent === window), []);

  // La pagina di un articolo ha già il suo avviso.
  if (!router.isPreview || !fuoriDalRiquadro || router.pathname === '/news/[slug]') return null;

  return (
    <div role="status" className="fixed bottom-20 left-1/2 z-[9991] flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-gray-900 px-5 py-2 text-sm text-white shadow-lg dark:bg-gray-700">
      <span>Sei in anteprima</span>
      <a href={`/api/exit-preview?path=${encodeURIComponent(router.asPath.split('?')[0])}`} className="font-bold underline">
        Esci
      </a>
    </div>
  );
}
