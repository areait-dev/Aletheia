import { catalogoPerFoglio } from '../../lib/wp-calendario';

/** Nomi dei corsi accettati dal calendario: li usa l'anteprima di "Importa da Excel" in WordPress. Dati già pubblici. */
export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Metodo non consentito' });
  }
  return res.status(200).json(catalogoPerFoglio().map(({ slug, titolo }) => ({ slug, titolo })));
}
