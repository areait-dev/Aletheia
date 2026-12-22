<?php
// Prova di wordpress/aletheia-headless/inc/revalidate.php con funzioni di WordPress finte (nessuna rete, nessun WordPress).
// Uso: php plugin-revalidate-prova.php <percorso di revalidate.php>   → stampa {"ok":true} oppure esce con l'errore.
define( 'ABSPATH', __DIR__ );
define( 'ALETHEIA_SHARED_SECRET', 'segreto-di-prova' );
define( 'ALETHEIA_FRONTEND_URL', 'https://sito.example' );

$G = [ 'hooks' => [], 'post' => [], 'eventi' => [], 'opzioni' => [], 'risposte' => [] ];
class WP_Post { public $ID = 0; public $post_type = 'corso'; public $post_name = ''; public $post_status = 'publish'; }
class WP_Error { function __construct( public string $m = '' ) {} function get_error_message() { return $this->m; } }
function add_action( $nome, $cb, $prio = 10, $args = 1 ) { global $G; $G['hooks'][ $nome ][] = $cb; }
function wp_json_encode( $v ) { return json_encode( $v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ); }
function is_wp_error( $x ) { return $x instanceof WP_Error; }
function wp_remote_post( $url, $args ) { global $G; $G['post'][] = [ 'url' => $url, 'args' => $args ]; return array_shift( $G['risposte'] ) ?? [ 'code' => 200, 'body' => '{"revalidated":[],"failed":[]}' ]; }
function wp_remote_retrieve_response_code( $r ) { return $r['code']; }
function wp_remote_retrieve_body( $r ) { return $r['body']; }
function get_option( $k, $d = false ) { global $G; return $G['opzioni'][ $k ] ?? $d; }
function update_option( $k, $v, $autoload = null ) { global $G; $G['opzioni'][ $k ] = $v; return true; }
function wp_schedule_single_event( $quando, $hook, $args ) { global $G; $G['eventi'][] = [ 'quando' => $quando, 'hook' => $hook, 'args' => $args ]; return true; }
ini_set( 'error_log', sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'aletheia-prova-revalidate.log' ); // error_log() reale, ma su un file di prova
function wp_is_post_revision( $p ) { return false; }
function wp_is_post_autosave( $p ) { return false; }
function aletheia_all_types() { return [ 'corso', 'news' ]; }
function aletheia_routable_types() { return [ 'corso', 'news' ]; }
function aletheia_options_page_id() { return 0; }
function aletheia_secret() { return ALETHEIA_SHARED_SECRET; }
function aletheia_frontend_url() { return ALETHEIA_FRONTEND_URL; }
function aletheia_frontend_path( $post ) { return '/corsi/' . $post->post_name; }
function get_post_meta( $id, $k, $single ) { return ''; }

require $argv[1];

function verifica( bool $cond, string $msg ) { if ( ! $cond ) { fwrite( STDERR, "FALLITO: $msg\n" ); exit( 1 ); } }
function azzera() { global $G; $G['post'] = []; $G['eventi'] = []; $G['opzioni'] = []; $G['risposte'] = []; }
function fine_richiesta() { global $G; foreach ( $G['hooks']['shutdown'] ?? [] as $cb ) { call_user_func( $cb ); } $G['hooks']['shutdown'] = []; }

$pes = new WP_Post(); $pes->ID = 51; $pes->post_name = 'pes-pav-lavori-elettrici-sotto-tensione';

// 1. Due hook per lo stesso salvataggio (cambio di stato e campi ACF): UNA sola chiamata, a fine richiesta, con la pagina del corso per prima.
aletheia_revalidate_post( $pes );
aletheia_revalidate_post( $pes );
verifica( count( $G['post'] ) === 0, 'la chiamata non deve partire prima della fine della richiesta' );
fine_richiesta();
verifica( count( $G['post'] ) === 1, 'una sola chiamata per salvataggio, trovate ' . count( $G['post'] ) );
$corpo = json_decode( $G['post'][0]['args']['body'], true );
verifica( $G['post'][0]['url'] === 'https://sito.example/api/revalidate', 'indirizzo del webhook' );
verifica( $corpo['paths'][0] === '/corsi/pes-pav-lavori-elettrici-sotto-tensione', 'la pagina del corso è la prima: ' . $corpo['paths'][0] );
verifica( in_array( '/corsi', $corpo['paths'], true ) && in_array( '/', $corpo['paths'], true ), 'ci sono anche gli elenchi' );
verifica( count( $corpo['paths'] ) === count( array_unique( $corpo['paths'] ) ), 'nessun percorso doppio' );
verifica( ( $G['post'][0]['args']['blocking'] ?? true ) !== false, 'la chiamata deve attendere la risposta (serve per registrare e riprovare)' );
verifica( $G['post'][0]['args']['headers']['x-aletheia-secret'] === 'segreto-di-prova', 'segreto nell\'intestazione' );
verifica( $G['opzioni']['aletheia_revalidate_log'][0]['esito'] === 'ok' && ! $G['eventi'], 'esito ok registrato, nessun nuovo tentativo' );

// 2. Il sito risponde 200 ma con un percorso fallito: si registra e si riprova SOLO quel percorso.
azzera();
$G['risposte'][] = [ 'code' => 200, 'body' => '{"revalidated":["/corsi"],"failed":[{"path":"/corsi/pes-pav-lavori-elettrici","error":"x"}]}' ];
aletheia_revalidate_post( $pes );
fine_richiesta();
verifica( count( $G['eventi'] ) === 1 && $G['eventi'][0]['hook'] === 'aletheia_revalidate_riprova', 'nuovo tentativo programmato' );
verifica( $G['eventi'][0]['args'][0] === [ 'paths' => [ '/corsi/pes-pav-lavori-elettrici' ] ] && $G['eventi'][0]['args'][1] === 2, 'si riprova solo il percorso fallito, secondo tentativo' );
verifica( $G['eventi'][0]['quando'] >= time() + 14, 'attesa di circa 15 secondi' );
verifica( $G['opzioni']['aletheia_revalidate_log'][0]['esito'] === 'fallita' && $G['opzioni']['aletheia_revalidate_log'][0]['falliti'] === [ '/corsi/pes-pav-lavori-elettrici' ], 'esito registrato con i percorsi falliti' );

// 3. Il sito non risponde (errore di rete) o risponde 500: si riprova la stessa richiesta.
azzera();
$G['risposte'][] = new WP_Error( 'timeout' );
aletheia_revalidate_post( $pes );
fine_richiesta();
verifica( count( $G['eventi'] ) === 1 && $G['eventi'][0]['args'][0]['paths'][0] === '/corsi/pes-pav-lavori-elettrici-sotto-tensione', 'errore di rete: stessa richiesta riprogrammata' );
verifica( $G['opzioni']['aletheia_revalidate_log'][0]['errore'] === 'timeout', 'errore registrato' );
azzera();
$G['risposte'][] = [ 'code' => 500, 'body' => '' ];
aletheia_revalidate_post( $pes );
fine_richiesta();
verifica( count( $G['eventi'] ) === 1, 'risposta 500: nuovo tentativo' );

// 4. All'ultimo tentativo non se ne programmano altri; il tentativo 2 va a buon fine e si ferma.
azzera();
$G['risposte'][] = [ 'code' => 500, 'body' => '' ];
aletheia_revalidate_invia( [ 'paths' => [ '/corsi' ] ], 3 );
verifica( ! $G['eventi'], 'dopo 3 tentativi si smette' );
azzera();
aletheia_revalidate_invia( [ 'paths' => [ '/corsi' ] ], 2 );
verifica( ! $G['eventi'] && $G['opzioni']['aletheia_revalidate_log'][0]['tentativo'] === 2, 'tentativo riuscito: nessun altro' );

// 5. "all" assorbe i percorsi singoli; il log tiene al massimo 40 voci.
azzera();
aletheia_revalidate( [ 'scope' => 'all' ] );
aletheia_revalidate( [ 'paths' => [ '/corsi/x' ] ] );
fine_richiesta();
verifica( count( $G['post'] ) === 1 && json_decode( $G['post'][0]['args']['body'], true ) === [ 'scope' => 'all' ], 'scope all: una sola chiamata' );
azzera();
for ( $i = 0; $i < 45; $i++ ) { aletheia_revalidate_invia( [ 'paths' => [ '/' ] ], 1 ); }
verifica( count( $G['opzioni']['aletheia_revalidate_log'] ) === 40, 'log limitato a 40 voci' );

// 6. Una richiesta successiva nello stesso processo riparte da zero.
azzera();
aletheia_revalidate_post( $pes );
fine_richiesta();
verifica( count( $G['post'] ) === 1, 'seconda richiesta del processo: una chiamata' );

echo json_encode( [ 'ok' => true ] );
