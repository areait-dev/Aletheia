<?php
/**
 * Plugin Name: Aletheia Headless
 * Description: Backend headless per il frontend Next.js di Alètheia Srl (ACF gratuito): CPT, field group in acf-json, REST, revalidazione e anteprima live.
 * Version: 0.4.1
 * Requires PHP: 7.4
 * Text Domain: aletheia
 *
 * Configurazione (wp-config.php):
 *   define( 'ALETHEIA_FRONTEND_URL', 'https://www.aletheiasrl.it' );   // niente slash finale
 *   define( 'ALETHEIA_SHARED_SECRET', '<stringa lunga casuale>' );     // identica a WP_SHARED_SECRET in Next (.env.local)
 */

defined( 'ABSPATH' ) || exit;

define( 'ALETHEIA_DIR', plugin_dir_path( __FILE__ ) );
define( 'ALETHEIA_URL', plugin_dir_url( __FILE__ ) );
define( 'ALETHEIA_VERSION', '0.4.1' );

// Alcuni hosting (Aruba) non fanno arrivare a PHP l'intestazione Authorization: la migrazione manda le stesse credenziali
// anche in X-Aletheia-Authorization. Vale solo in HTTPS e se manca quella normale; la password la controlla sempre WordPress.
if ( is_ssl() && empty( $_SERVER['PHP_AUTH_USER'] ) && empty( $_SERVER['HTTP_AUTHORIZATION'] ) && empty( $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] )
	&& preg_match( '/^Basic\s+([A-Za-z0-9+\/=]+)$/', $_SERVER['HTTP_X_ALETHEIA_AUTHORIZATION'] ?? '', $aletheia_m ) ) {
	$aletheia_cred = explode( ':', (string) base64_decode( $aletheia_m[1] ), 2 );
	if ( 2 === count( $aletheia_cred ) ) {
		[ $_SERVER['PHP_AUTH_USER'], $_SERVER['PHP_AUTH_PW'] ] = $aletheia_cred;
	}
}

// Se qualcosa identifica l'utente prima che WordPress sappia di essere in una richiesta REST, la password per le applicazioni
// viene ignorata (risposta "rest_not_logged_in"). Il percorso /wp-json/ basta a riconoscerla; la password si controlla comunque.
add_filter( 'application_password_is_api_request', function ( $api ) {
	$percorso = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH );
	return $api || false !== strpos( $percorso, '/' . rest_get_url_prefix() . '/' );
} );

require_once ALETHEIA_DIR . 'inc/helpers.php';
require_once ALETHEIA_DIR . 'inc/post-types.php';
require_once ALETHEIA_DIR . 'inc/acf-json.php';
require_once ALETHEIA_DIR . 'inc/rest.php';
require_once ALETHEIA_DIR . 'inc/revalidate.php';
require_once ALETHEIA_DIR . 'inc/preview.php';
require_once ALETHEIA_DIR . 'inc/calendario.php';

// Il plugin usa ACF gratuito (campi semplici: niente repeater, blocchi o Options Page).
add_action( 'admin_notices', function () {
	if ( ! function_exists( 'acf_get_field' ) ) {
		echo '<div class="notice notice-error"><p><strong>Aletheia Headless</strong> richiede il plugin Advanced Custom Fields (versione gratuita va bene).</p></div>';
	}
} );
