import { NextRequest, NextResponse } from 'next/server';
import { DESTINAZIONE_CATEGORIA } from './data/categorie-corsi';

/**
 * Il vecchio filtro /corsi?categoria=<chiave> (e /all-courses?categoria=<chiave>) non esiste più: 301 alla pagina di categoria
 * o alla pagina di /formazione che la sostituisce (mappa in data/categorie-corsi.js).
 * Sta qui e non in next.config.js perché i redirect di next.config.js riportano sempre la query di partenza nella destinazione
 * (?categoria=icdl resterebbe appiccicato all'indirizzo nuovo); qui la destinazione è pulita. Gira solo su queste due pagine.
 */
/**
 * Risorse del vecchio sito che non esistono più e non hanno un sostituto: 410 Gone (diverso dal 404, dice a Google di toglierle dall'indice).
 * - /elearning3 e tutti i sottopercorsi (corso ICDL, chiuso): nessun redirect, né alla home né a /elearning2.
 * - /images/corsi/Eserciziario.pdf: file non più disponibile.
 * Stanno qui e non in next.config.js perché i redirect di Next non sanno rispondere 410. Con `skipTrailingSlashRedirect` lo slash finale
 * arriva fin qui; la regola 308 dello slash in next.config.js esclude /elearning3, così non c'è nessun salto prima del 410.
 */
const GONE = /^\/(elearning3(\/.*)?|images\/corsi\/eserciziario\.pdf)$/i;

/**
 * Residui di Joomla che Search Console continua a mostrare, senza equivalente nel sito nuovo: 410 Gone.
 * - /index.php/component/mailto/... (modulo «invia a un amico», con ?tmpl=component&template=...&link=...);
 * - qualunque indirizzo con ?format=feed (feed RSS/Atom di Joomla/K2, anche &type=rss|atom, anche sotto /itemlist/category/...).
 * Le pagine valide senza quella query non sono toccate. NON si bloccano in robots.txt: Google deve poter leggere il 410.
 * Le regole 301 di lib/redirect-vecchio-sito.js saltano queste richieste (missing/esclusione), così il 410 è un solo passaggio.
 */
const MAILTO = /^\/(index\.php\/)?component\/mailto(\/.*)?$/i;

const gone = () => new NextResponse('410 Gone: questa risorsa non esiste più.', { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } });

export function proxy(request: NextRequest) {
  if (GONE.test(request.nextUrl.pathname)) {
    return gone();
  }
  if (MAILTO.test(request.nextUrl.pathname) || request.nextUrl.searchParams.get('format') === 'feed') {
    return gone();
  }
  const chiave = request.nextUrl.searchParams.get('categoria');
  const destinazione = chiave ? (DESTINAZIONE_CATEGORIA as Record<string, string>)[chiave] : undefined;
  const url = request.nextUrl.clone();
  if (destinazione) {
    url.pathname = destinazione;
    url.search = '';
    return NextResponse.redirect(url, 301);
  }
  // Categoria sconosciuta: su /corsi si mostra il catalogo com'è; su /all-courses (pagina che non esiste più) si va a /corsi.
  if (url.pathname === '/all-courses') {
    url.pathname = '/corsi';
    url.searchParams.delete('categoria');
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/corsi', '/all-courses', '/elearning3/:path*', '/images/corsi/Eserciziario.pdf',
    '/component/mailto', '/component/mailto/:path*', '/index.php/component/mailto', '/index.php/component/mailto/:path*',
    { source: '/:path*', has: [{ type: 'query', key: 'format', value: 'feed' }] },
  ],
};
