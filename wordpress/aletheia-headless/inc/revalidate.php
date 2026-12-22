<?php
defined( 'ABSPATH' ) || exit;

/**
 * Pubblicazione istantanea: a ogni modifica WP chiama POST {frontend}/api/revalidate (ISR on-demand).
 * Header x-aletheia-secret = secret condiviso. Body: { paths: string[] } oppure { scope: "all" }.
 */
function aletheia_vercel_header(): array {
	return defined( 'ALETHEIA_VERCEL_BYPASS' ) && ALETHEIA_VERCEL_BYPASS ? [ 'x-vercel-protection-bypass' => ALETHEIA_VERCEL_BYPASS ] : [];
}

/** Tentativi totali per ogni richiesta (il primo + i nuovi tentativi) e attese tra l'uno e l'altro, in secondi. */
const ALETHEIA_REVALIDATE_TENTATIVI = 3;
const ALETHEIA_REVALIDATE_ATTESE    = [ 15, 60 ];

/**
 * Accoda la richiesta: NON parte subito. A fine richiesta (hook `shutdown`) si manda UNA sola chiamata per tipo, con tutti i percorsi
 * accodati: un salvataggio fa scattare più hook (cambio di stato, poi salvataggio dei campi ACF) e prima si mandavano due richieste
 * quasi insieme, la prima quando i campi ACF non erano ancora scritti. Così il sito rilegge WordPress a dati già completi.
 * Interruttore per le importazioni di massa (wp-config.php: define( 'ALETHEIA_DISABLE_REVALIDATE', true )):
 * evita una rigenerazione totale per ogni scheda/FAQ importata. A fine import: rimuovere la costante e
 * chiamare una volta POST /api/revalidate con { "scope": "all" }.
 */
function aletheia_revalidate( array $body ): void {
	if ( ! aletheia_secret() || ( defined( 'ALETHEIA_DISABLE_REVALIDATE' ) && ALETHEIA_DISABLE_REVALIDATE ) ) {
		return;
	}
	$coda = &aletheia_revalidate_coda();
	if ( ! $coda['armata'] ) {
		$coda['armata'] = true;
		add_action( 'shutdown', 'aletheia_revalidate_svuota', 20 );
	}
	if ( isset( $body['scope'] ) ) {
		$coda['scopes'][ $body['scope'] ] = true;
		return;
	}
	// L'ordine conta: la prima voce è la pagina del contenuto salvato, che il sito rigenera per prima.
	$coda['paths'] = array_values( array_unique( array_merge( $coda['paths'], $body['paths'] ?? [] ) ) );
}

/** Coda della richiesta in corso (una sola per processo PHP). */
function &aletheia_revalidate_coda(): array {
	static $coda = [ 'paths' => [], 'scopes' => [], 'armata' => false ];
	return $coda;
}

/** Manda le richieste accodate (una per scope, più una per i percorsi). Con "all" i percorsi singoli non servono. */
function aletheia_revalidate_svuota(): void {
	$coda = &aletheia_revalidate_coda();
	$corpi = [];
	foreach ( array_keys( $coda['scopes'] ) as $scope ) {
		$corpi[] = [ 'scope' => $scope ];
	}
	if ( $coda['paths'] && empty( $coda['scopes']['all'] ) ) {
		$corpi[] = [ 'paths' => $coda['paths'] ];
	}
	$coda = [ 'paths' => [], 'scopes' => [], 'armata' => false ];
	if ( ! $corpi ) {
		return;
	}
	if ( function_exists( 'fastcgi_finish_request' ) ) {
		fastcgi_finish_request(); // la risposta a chi ha salvato è già partita: l'attesa qui non lo rallenta
	}
	foreach ( $corpi as $corpo ) {
		aletheia_revalidate_invia( $corpo, 1 );
	}
}

/**
 * Una chiamata a /api/revalidate, ad attesa (non `blocking => false`: serve la risposta). Registra l'esito e, se il sito non ha
 * risposto 200 o ha lasciato percorsi in `failed`, riprova più tardi (WP-Cron) fino a ALETHEIA_REVALIDATE_TENTATIVI.
 */
function aletheia_revalidate_invia( array $body, int $tentativo ): void {
	$risposta = wp_remote_post( aletheia_frontend_url() . '/api/revalidate', [
		'timeout' => 25,
		'headers' => [ 'Content-Type' => 'application/json', 'x-aletheia-secret' => aletheia_secret() ] + aletheia_vercel_header(),
		'body'    => wp_json_encode( $body ),
	] );
	$errore = is_wp_error( $risposta ) ? $risposta->get_error_message() : '';
	$codice = $errore ? 0 : (int) wp_remote_retrieve_response_code( $risposta );
	$esito  = $errore ? [] : json_decode( (string) wp_remote_retrieve_body( $risposta ), true );
	$falliti = is_array( $esito ) && ! empty( $esito['failed'] ) && is_array( $esito['failed'] ) ? array_column( $esito['failed'], 'path' ) : [];
	$riuscita = ( $codice === 200 && ! $falliti );
	aletheia_revalidate_registra( [
		'quando'    => gmdate( 'c' ),
		'tentativo' => $tentativo,
		'richiesta' => isset( $body['scope'] ) ? 'scope:' . $body['scope'] : count( $body['paths'] ?? [] ) . ' percorsi',
		'primo'     => $body['paths'][0] ?? '',
		'codice'    => $codice,
		'esito'     => $riuscita ? 'ok' : 'fallita',
		'falliti'   => $falliti,
		'errore'    => $errore,
	] );
	if ( ! $riuscita && $tentativo < ALETHEIA_REVALIDATE_TENTATIVI ) {
		// Riprova solo ciò che non è riuscito (con "failed" noto), altrimenti la stessa richiesta.
		$prossimo = ( $falliti && isset( $body['paths'] ) ) ? [ 'paths' => array_values( $falliti ) ] : $body;
		wp_schedule_single_event( time() + ALETHEIA_REVALIDATE_ATTESE[ $tentativo - 1 ], 'aletheia_revalidate_riprova', [ $prossimo, $tentativo + 1 ] );
	}
}
add_action( 'aletheia_revalidate_riprova', 'aletheia_revalidate_invia', 10, 2 );

/** Ultimi 40 esiti, leggibili in WP-Admin → Strumenti → Dati del sito (opzione `aletheia_revalidate_log`) o con WP-CLI. */
function aletheia_revalidate_registra( array $voce ): void {
	$log   = get_option( 'aletheia_revalidate_log', [] );
	$log   = is_array( $log ) ? $log : [];
	$log[] = $voce;
	update_option( 'aletheia_revalidate_log', array_slice( $log, -40 ), false );
	if ( $voce['esito'] !== 'ok' ) {
		error_log( '[aletheia] revalidate ' . wp_json_encode( $voce ) );
	}
}

/** Pagine di elenco/aggregazione che mostrano i contenuti di un certo tipo. */
function aletheia_dependent_paths( string $post_type ): array {
	$map = [
		'corso'          => [ '/', '/corsi', '/calendario-corsi', '/formazione/obbligatoria', '/formazione/professionale-specialistica', '/formazione/regionale', '/formazione/regionale-fse', '/formazione/ecm' ],
		'news'           => [ '/', '/news' ],
		'offerta_lavoro' => [ '/agenzia-per-il-lavoro', '/agenzia-per-il-lavoro/servizi-alla-persona' ],
		'aiuto_stato'    => [ '/aiuti-di-stato/2023', '/aiuti-di-stato/2024' ],
		'sede'           => [ '/contatti' ],
		'archivio'       => [ '/archivio' ],
		// FAQ, partner e schede compaiono in più pagine: si rigenera tutto.
	];
	return $map[ $post_type ] ?? [];
}

function aletheia_revalidate_post( WP_Post $post ): void {
	if ( wp_is_post_revision( $post ) || wp_is_post_autosave( $post ) || ! in_array( $post->post_type, aletheia_all_types(), true ) ) {
		return;
	}
	// Pagina opzioni (header, footer, SEO...) e tipi trasversali (FAQ, partner, schede) toccano ogni pagina.
	if ( (int) $post->ID === aletheia_options_page_id() || in_array( $post->post_type, [ 'faq', 'partner', 'scheda' ], true ) ) {
		aletheia_revalidate( [ 'scope' => 'all' ] );
		return;
	}
	// Le date compaiono anche nelle schede corso: il sito sa quali pagine rigenerare.
	if ( $post->post_type === 'edizione_corso' ) {
		if ( empty( $GLOBALS['aletheia_cal_in_importazione'] ) ) {
			aletheia_revalidate( [ 'scope' => 'calendario' ] );
		}
		return;
	}
	$paths = aletheia_dependent_paths( $post->post_type );
	// Pagina del contenuto stesso (per un corso il sito la converte nella scheda di famiglia); per le righe di Aiuti di Stato è la pagina
	// dell'anno (meta `anno`). Va PRIMA delle pagine di elenco: è quella che deve aggiornarsi per certo.
	if ( in_array( $post->post_type, array_merge( aletheia_routable_types(), [ 'aiuto_stato' ] ), true ) ) {
		array_unshift( $paths, aletheia_frontend_path( $post ) );
	}
	// Voce di una famiglia: si rigenera anche la panoramica della famiglia.
	if ( $post->post_type === 'archivio' ) {
		$famiglia = get_post_meta( $post->ID, 'famiglia', true );
		if ( $famiglia ) {
			$paths[] = '/archivio/' . $famiglia;
		}
	}
	aletheia_revalidate( [ 'paths' => array_values( array_unique( $paths ) ) ] );
}

// Cambi di stato (pubblica, depubblica, cestina): interessa solo ciò che è, o era, pubblico.
add_action( 'transition_post_status', function ( $new, $old, $post ) {
	if ( $new === 'publish' || $old === 'publish' ) {
		aletheia_revalidate_post( $post );
	}
}, 10, 3 );

// Il salvataggio dei campi ACF avviene DOPO transition_post_status: per le modifiche ai soli campi di un
// contenuto già pubblicato ci si aggancia qui, a dati già scritti.
add_action( 'acf/save_post', function ( $post_id ) {
	$post = is_numeric( $post_id ) ? get_post( (int) $post_id ) : null;
	if ( $post && $post->post_status === 'publish' ) {
		aletheia_revalidate_post( $post );
	}
}, 20 );
