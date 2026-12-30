import { COOKIE_CONSENT_KEY, MESI_VALIDITA, VERSIONE_POLICY } from './cookie-consenso';

/**
 * Script scritto nell'<head> da pages/_document.js, eseguito PRIMA del primo disegno. Non fa altro che:
 *  1. decidere se mostrare il primo avviso già presente nell'HTML (#cookie-ssr): lo mostra solo se manca un consenso valido,
 *     con le stesse regole di leggiConsenso() in lib/cookie-consenso.ts (chiave, versione della policy, scadenza, vecchi valori
 *     'accepted'/'rejected'; localStorage non disponibile = nessun consenso). Le costanti arrivano da lì: nessuna copia da tenere allineata;
 *  2. ricordare il primo clic sui pulsanti prima che la pagina sia interattiva (window.__cookieClic): lo applica poi CookieConsent.
 *     Accetta/Rifiuta/X nascondono subito l'avviso, Personalizza lo lascia finché React apre il pannello;
 *  (il resto della pagina diventa inerte con scriptInertCookie, scritto subito dopo il banner).
 * Non scrive nulla in localStorage, non crea cookie e non carica nulla di terze parti: il tracciamento parte solo da GoogleAnalytics dopo il consenso.
 */
export function scriptCookieIniziale(): string {
  return `(function(){
var d=document.documentElement;
try{
var g=localStorage.getItem(${JSON.stringify(COOKIE_CONSENT_KEY)});
if(g){
if(g==='accepted'||g==='rejected')return;
var c=JSON.parse(g);
if(c&&typeof c.stats==='boolean'&&typeof c.embeds==='boolean'&&c.version===${VERSIONE_POLICY}){
var t=new Date(String(c.date));
if(!isNaN(t.getTime())){t.setMonth(t.getMonth()+${MESI_VALIDITA});if(Date.now()<t.getTime())return;}
}
}
}catch(e){}
d.classList.add('cookie-mostra');
// Chiusura prima dell'idratazione: stesso ritorno del focus di components/CookieConsent.tsx (inizio pagina, poi «Salta al contenuto»).
function chiudi(){
d.classList.add('cookie-nascosto');
var r=document.getElementById('__next');
if(!r||!r.hasAttribute('inert'))return;
r.removeAttribute('inert');r.tabIndex=-1;r.focus({preventScroll:true});
r.addEventListener('blur',function(){r.removeAttribute('tabindex');},{once:true});
}
document.addEventListener('keydown',function(e){
if(e.key!=='Escape'||d.classList.contains('cookie-nascosto')||!document.getElementById('cookie-ssr'))return;
window.__cookieClic='chiudi';chiudi();
});
document.addEventListener('click',function(e){
var b=e.target&&e.target.closest&&e.target.closest('#cookie-ssr [data-cookie-azione]');
if(!b)return;
var a=b.getAttribute('data-cookie-azione');
window.__cookieClic=a;
if(a!=='personalizza')chiudi();
},true);
})();`;
}

/** Visibilità della copia scritta dal server: nascosta di base (senza JavaScript non resta nessun overlay), mostrata dallo script. */
export const CSS_COOKIE_INIZIALE =
  '#cookie-ssr{display:none}html.cookie-mostra #cookie-ssr{display:block}html.cookie-nascosto #cookie-ssr{display:none}';

/**
 * Per la finestra modale: rende inerte il resto della pagina (#__next) e porta il focus nella finestra, come farà il componente dopo l'idratazione. Va scritto subito DOPO
 * il banner nel <body> (qui #__next esiste già, e non si aspetta nessun evento: gli script di Next possono arrivare tardi).
 */
export const scriptInertCookie =
  "(function(){var d=document.documentElement,r=document.getElementById('__next');if(r&&d.classList.contains('cookie-mostra')&&!d.classList.contains('cookie-nascosto')){r.setAttribute('inert','');var f=document.querySelector('#cookie-ssr [role=dialog]');if(f)f.focus();}})();";
