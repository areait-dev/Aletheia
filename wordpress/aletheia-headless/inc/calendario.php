<?php
defined( 'ABSPATH' ) || exit;

/**
 * Calendario corsi: "Importa da Excel" (stesse intestazioni del foglio del reparto formazione) e REST per il sito.
 * Ogni importazione SOSTITUISCE le edizioni importate prima; quelle aggiunte a mano restano.
 * Il sito riceve solo le righe pubblicate e Multiaziendali, mai le note (vedi lib/calendario-foglio.ts in Next).
 */

const ALETHEIA_CAL_META = '_aletheia_importata';

require_once __DIR__ . '/calendario-xlsx.php';

add_action( 'admin_menu', function () {
	add_submenu_page( 'edit.php?post_type=edizione_corso', 'Importa da Excel', 'Importa da Excel', 'edit_others_posts', 'aletheia-importa-calendario', 'aletheia_cal_pagina' );
} );

/** Elenco "Calendario corsi": una colonna per ogni intestazione del foglio. */
add_filter( 'manage_edizione_corso_posts_columns', function ( $colonne ) {
	$nuove = [ 'cb' => $colonne['cb'] ?? '', 'title' => $colonne['title'] ?? 'Edizione' ];
	foreach ( ALETHEIA_CAL_COLONNE as $c ) {
		$nuove[ 'al_' . $c ] = $c;
	}
	return $nuove;
} );
add_action( 'manage_edizione_corso_posts_custom_column', function ( $colonna, $id ) {
	if ( 0 === strpos( $colonna, 'al_' ) ) {
		echo esc_html( aletheia_cal_valore( $id, substr( $colonna, 3 ) ) );
	}
}, 10, 2 );
// Con tante colonne la tabella si allarga e scorre di lato invece di schiacciare il testo.
add_action( 'admin_head-edit.php', function () {
	if ( 'edizione_corso' === ( $_GET['post_type'] ?? '' ) ) {
		echo '<style>#posts-filter{overflow-x:auto}.wp-list-table.posts{table-layout:auto;min-width:1600px}</style>';
	}
} );

/** Valore di una colonna come si legge nel foglio (date gg/mm/aaaa). */
function aletheia_cal_valore( int $id, string $c ): string {
	$v = trim( (string) get_post_meta( $id, $c, true ) );
	// ACF salva le date come Ymd.
	if ( ( 'data_inizio' === $c || 'data_fine' === $c ) && preg_match( '/^(\d{4})(\d{2})(\d{2})$/', $v, $m ) ) {
		$v = "$m[3]/$m[2]/$m[1]";
	}
	return $v;
}

/** Righe nel formato del sito: intestazione + edizioni. `tipologia` e `stato` sono fissi: in WordPress si salva solo ciò che è pubblico. */
function aletheia_cal_righe(): array {
	$righe = [ array_merge( ALETHEIA_CAL_COLONNE, [ 'tipologia', 'stato' ] ) ];
	$posts = get_posts( [ 'post_type' => 'edizione_corso', 'post_status' => 'publish', 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC' ] );
	foreach ( $posts as $p ) {
		// Edizioni salvate da versioni precedenti del plugin come riservate o in bozza: restano nascoste.
		if ( 'Aziendale' === get_post_meta( $p->ID, 'tipologia', true ) || 'bozza' === get_post_meta( $p->ID, 'stato', true ) ) {
			continue;
		}
		$riga    = array_map( fn( $c ) => aletheia_cal_valore( $p->ID, $c ), ALETHEIA_CAL_COLONNE );
		$righe[] = array_merge( $riga, [ 'Multiaziendale', 'pubblicato' ] );
	}
	return $righe;
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'aletheia/v1', '/calendario', [
		'methods'             => 'GET',
		'permission_callback' => '__return_true',
		'callback'            => 'aletheia_cal_righe',
	] );
} );

/** Nomi dei corsi accettati dal sito; null se il sito non risponde (allora il controllo si salta, e lo si dice). */
function aletheia_cal_catalogo(): ?array {
	$r = wp_remote_get( aletheia_frontend_url() . '/api/catalogo-calendario', [ 'timeout' => 8, 'headers' => aletheia_vercel_header() ] );
	if ( is_wp_error( $r ) || 200 !== wp_remote_retrieve_response_code( $r ) ) {
		return null;
	}
	$voci = json_decode( wp_remote_retrieve_body( $r ), true );
	if ( ! is_array( $voci ) || ! $voci ) {
		return null;
	}
	$nomi = [];
	foreach ( $voci as $v ) {
		$nomi[ aletheia_cal_norm( $v['titolo'] ?? '' ) ] = true;
		$nomi[ aletheia_cal_norm( $v['slug'] ?? '' ) ]   = true;
	}
	return $nomi;
}

/** Sostituisce le edizioni importate in precedenza. Prima crea le nuove, poi cestina le vecchie. */
function aletheia_cal_importa( array $edizioni ): array {
	$vecchie = get_posts( [ 'post_type' => 'edizione_corso', 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => ALETHEIA_CAL_META ] );
	// Un solo avviso al sito alla fine, non uno per edizione.
	$GLOBALS['aletheia_cal_in_importazione'] = true;
	$create = [];
	foreach ( $edizioni as $e ) {
		$id = wp_insert_post( [
			'post_type'   => 'edizione_corso',
			'post_status' => 'publish',
			'post_title'  => wp_slash( trim( $e['corso'] . ( $e['variante'] ? ' - ' . $e['variante'] : '' ) ) . ' (' . $e['data_inizio'] . ')' ),
		], true );
		if ( is_wp_error( $id ) ) {
			// Errore a metà: si tolgono le nuove e restano quelle di prima.
			foreach ( $create as $nuova ) {
				wp_delete_post( $nuova, true );
			}
			$GLOBALS['aletheia_cal_in_importazione'] = false;
			return [ 'errore' => $id->get_error_message() ];
		}
		$create[] = $id;
		foreach ( ALETHEIA_CAL_COLONNE as $c ) {
			$v = $e[ $c ];
			if ( ( 'data_inizio' === $c || 'data_fine' === $c ) && $v ) {
				$v = implode( '', array_reverse( explode( '/', $v ) ) ); // gg/mm/aaaa -> Ymd (formato di ACF)
			}
			update_field( 'field_al_edizione_' . $c, wp_slash( $v ), $id );
		}
		update_post_meta( $id, ALETHEIA_CAL_META, 1 );
	}
	foreach ( $vecchie as $id ) {
		wp_trash_post( $id );
	}
	$GLOBALS['aletheia_cal_in_importazione'] = false;
	aletheia_revalidate( [ 'scope' => 'calendario' ] );
	return [ 'create' => count( $create ), 'sostituite' => count( $vecchie ) ];
}

function aletheia_cal_pagina(): void {
	if ( ! current_user_can( 'edit_others_posts' ) ) {
		wp_die( 'Non hai i permessi per importare il calendario.' );
	}
	$chiave = 'aletheia_cal_anteprima_' . get_current_user_id();
	echo '<div class="wrap"><h1>Importa il calendario da Excel</h1>';

	if ( ! function_exists( 'update_field' ) ) {
		echo '<div class="notice notice-error"><p>Attiva Advanced Custom Fields.</p></div></div>';
		return;
	}

	if ( isset( $_POST['aletheia_conferma'] ) ) {
		check_admin_referer( 'aletheia_cal_conferma' );
		$edizioni = get_transient( $chiave );
		if ( ! $edizioni ) {
			echo '<div class="notice notice-error"><p>Anteprima scaduta: ricarica il file.</p></div>';
		} else {
			delete_transient( $chiave );
			$esito = aletheia_cal_importa( $edizioni );
			if ( isset( $esito['errore'] ) ) {
				echo '<div class="notice notice-error"><p>Importazione annullata, il calendario è rimasto com\'era: ' . esc_html( $esito['errore'] ) . '</p></div>';
			} else {
				echo '<div class="notice notice-success"><p>Importate ' . (int) $esito['create'] . ' edizioni; spostate nel cestino ' . (int) $esito['sostituite'] . ' della volta precedente.</p></div>';
			}
		}
	} elseif ( isset( $_POST['aletheia_carica'] ) ) {
		check_admin_referer( 'aletheia_cal_carica' );
		aletheia_cal_anteprima( $chiave );
	}

	echo '<p>Carica il file <strong>.xlsx</strong> con le intestazioni <code>' . esc_html( implode( ', ', ALETHEIA_CAL_COLONNE ) ) . '</code>. Si legge la scheda <strong>Corsi</strong> (o la prima, se non c\'è). Prima di importare vedi un\'anteprima.</p>';
	echo '<form method="post" enctype="multipart/form-data">';
	wp_nonce_field( 'aletheia_cal_carica' );
	echo '<input type="file" name="foglio" accept=".xlsx" required> ';
	submit_button( 'Mostra anteprima', 'secondary', 'aletheia_carica', false );
	echo '</form></div>';
}

function aletheia_cal_anteprima( string $chiave ): void {
	delete_transient( $chiave );
	$file = $_FILES['foglio'] ?? null;
	if ( ! $file || UPLOAD_ERR_OK !== $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) || $file['size'] > 2 * MB_IN_BYTES ) {
		echo '<div class="notice notice-error"><p>File non ricevuto o più grande di 2 MB.</p></div>';
		return;
	}
	try {
		$esito = aletheia_cal_valida( aletheia_cal_leggi_xlsx( $file['tmp_name'] ), $catalogo = aletheia_cal_catalogo() );
	} catch ( RuntimeException $e ) {
		echo '<div class="notice notice-error"><p>' . esc_html( $e->getMessage() ) . '</p></div>';
		return;
	}
	if ( null === $catalogo ) {
		echo '<div class="notice notice-warning"><p>Il sito non risponde: i nomi dei corsi non sono stati controllati. Un corso scritto in modo diverso dal catalogo non comparirà.</p></div>';
	}
	if ( $esito['scartate'] ) {
		echo '<div class="notice notice-warning"><p><strong>Righe scartate:</strong></p><ul>';
		foreach ( $esito['scartate'] as $s ) {
			echo '<li>' . esc_html( $s ) . '</li>';
		}
		echo '</ul></div>';
	}
	if ( ! $esito['edizioni'] ) {
		echo '<div class="notice notice-error"><p>Nessuna riga valida: il calendario non cambia.</p></div>';
		return;
	}
	set_transient( $chiave, $esito['edizioni'], HOUR_IN_SECONDS );
	echo '<h2>' . count( $esito['edizioni'] ) . ' edizioni da pubblicare</h2>';
	// Tutte le colonne del foglio: la tabella scorre di lato se non ci sta.
	echo '<div style="overflow-x:auto"><table class="widefat striped"><thead><tr>';
	foreach ( ALETHEIA_CAL_COLONNE as $c ) {
		echo '<th>' . esc_html( $c ) . '</th>';
	}
	echo '</tr></thead><tbody>';
	foreach ( $esito['edizioni'] as $e ) {
		echo '<tr>';
		foreach ( ALETHEIA_CAL_COLONNE as $c ) {
			echo '<td>' . esc_html( $e[ $c ] ) . '</td>';
		}
		echo '</tr>';
	}
	echo '</tbody></table></div><form method="post">';
	wp_nonce_field( 'aletheia_cal_conferma' );
	submit_button( 'Conferma e sostituisci il calendario', 'primary', 'aletheia_conferma' );
	echo '</form><hr>';
}
