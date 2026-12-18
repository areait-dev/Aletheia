<?php
defined( 'ABSPATH' ) || exit;

/** Lettura del file .xlsx e controllo delle righe (senza librerie: ZipArchive + SimpleXML). */

const ALETHEIA_CAL_COLONNE = [ 'ente', 'corso', 'variante', 'modalita', 'data_inizio', 'data_fine', 'giorni', 'sede' ];
const ALETHEIA_XLSX_NS     = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

function aletheia_cal_norm( $s ): string {
	$s = strtr( mb_strtolower( (string) $s, 'UTF-8' ), [ 'à' => 'a', 'á' => 'a', 'è' => 'e', 'é' => 'e', 'ì' => 'i', 'í' => 'i', 'ò' => 'o', 'ó' => 'o', 'ù' => 'u', 'ú' => 'u' ] );
	return trim( preg_replace( '/[^a-z0-9]+/', ' ', $s ) );
}

function aletheia_cal_xml( ZipArchive $zip, string $nome ): ?SimpleXMLElement {
	$info = $zip->statName( $nome );
	if ( ! $info ) {
		return null;
	}
	if ( $info['size'] > 20 * 1024 * 1024 ) {
		throw new RuntimeException( 'Il file è troppo grande.' );
	}
	$xml = simplexml_load_string( $zip->getFromName( $nome ) );
	return false === $xml ? null : $xml;
}

/** Testo di una cella di testo condiviso o in linea (anche con formattazioni diverse al suo interno). */
function aletheia_cal_testo( SimpleXMLElement $nodo ): string {
	$n = $nodo->children( ALETHEIA_XLSX_NS );
	if ( null === $n ) {
		return ''; // cella di testo vuota
	}
	$testo = (string) $n->t;
	foreach ( $n->r as $run ) {
		$testo .= (string) $run->children( ALETHEIA_XLSX_NS )->t;
	}
	return $testo;
}

/** "B7" -> 1 (indice della colonna). */
function aletheia_cal_indice( string $rif ): int {
	$n = 0;
	foreach ( str_split( preg_replace( '/[^A-Z]/', '', $rif ) ) as $l ) {
		$n = $n * 26 + ord( $l ) - 64;
	}
	return $n - 1;
}

/** Righe della scheda "Corsi" (o della prima) come array di stringhe, indicizzate per numero di riga. */
function aletheia_cal_leggi_xlsx( string $percorso ): array {
	if ( ! class_exists( 'ZipArchive' ) ) {
		throw new RuntimeException( 'Sul server manca l\'estensione PHP "zip": va attivata dal pannello hosting.' );
	}
	$zip = new ZipArchive();
	if ( true !== $zip->open( $percorso ) ) {
		throw new RuntimeException( 'Il file non è un .xlsx valido.' );
	}
	$libro = aletheia_cal_xml( $zip, 'xl/workbook.xml' );
	$rel   = aletheia_cal_xml( $zip, 'xl/_rels/workbook.xml.rels' );
	if ( ! $libro || ! $rel ) {
		throw new RuntimeException( 'Il file non è un .xlsx valido.' );
	}
	$destinazioni = [];
	foreach ( $rel->Relationship as $r ) {
		$destinazioni[ (string) $r['Id'] ] = (string) $r['Target'];
	}
	$id = null;
	foreach ( $libro->children( ALETHEIA_XLSX_NS )->sheets->children( ALETHEIA_XLSX_NS )->sheet as $s ) {
		$rid = (string) $s->attributes( 'http://schemas.openxmlformats.org/officeDocument/2006/relationships' )['id'];
		if ( null === $id || 'corsi' === aletheia_cal_norm( $s->attributes()['name'] ) ) {
			$id = $rid;
		}
	}
	$file   = ltrim( $destinazioni[ $id ] ?? '', '/' );
	$foglio = aletheia_cal_xml( $zip, 0 === strpos( $file, 'xl/' ) ? $file : 'xl/' . $file );
	if ( ! $foglio ) {
		throw new RuntimeException( 'Scheda del foglio non leggibile.' );
	}
	$condivise = [];
	$sst       = aletheia_cal_xml( $zip, 'xl/sharedStrings.xml' );
	if ( $sst ) {
		foreach ( $sst->children( ALETHEIA_XLSX_NS )->si as $si ) {
			$condivise[] = aletheia_cal_testo( $si );
		}
	}
	$righe = [];
	$n     = 0;
	foreach ( $foglio->children( ALETHEIA_XLSX_NS )->sheetData->children( ALETHEIA_XLSX_NS )->row as $row ) {
		$n     = (int) $row->attributes()['r'] ?: $n + 1;
		$celle = [];
		$i     = -1;
		foreach ( $row->children( ALETHEIA_XLSX_NS )->c as $c ) {
			$a    = $c->attributes();
			$i    = isset( $a['r'] ) ? aletheia_cal_indice( (string) $a['r'] ) : $i + 1;
			$tipo = (string) $a['t'];
			$v    = (string) $c->children( ALETHEIA_XLSX_NS )->v;
			if ( 's' === $tipo ) {
				$v = $condivise[ (int) $v ] ?? '';
			} elseif ( 'inlineStr' === $tipo ) {
				$v = aletheia_cal_testo( $c->children( ALETHEIA_XLSX_NS )->is );
			}
			$celle[ $i ] = trim( $v );
		}
		$righe[ $n ] = $celle;
	}
	$zip->close();
	return $righe;
}

/** Data di Excel (numero), gg/mm/aaaa o aaaa-mm-gg -> gg/mm/aaaa; '' se impossibile. */
function aletheia_cal_data( string $v ): string {
	if ( preg_match( '/^\d{5}(\.\d+)?$/', $v ) ) {
		return gmdate( 'd/m/Y', ( (int) $v - 25569 ) * 86400 );
	}
	if ( preg_match( '#^(\d{1,2})/(\d{1,2})/(\d{4})$#', $v, $m ) ) {
		[ , $g, $mese, $a ] = $m;
	} elseif ( preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m ) ) {
		[ , $a, $mese, $g ] = $m;
	} else {
		return '';
	}
	return checkdate( (int) $mese, (int) $g, (int) $a ) ? sprintf( '%02d/%02d/%04d', $g, $mese, $a ) : '';
}

/** @return array{edizioni: array, scartate: string[]} Stesse regole di lib/calendario-foglio.ts. */
function aletheia_cal_valida( array $righe, ?array $catalogo ): array {
	$prima        = array_key_first( $righe );
	$intestazione = $righe[ $prima ] ?? [];
	unset( $righe[ $prima ] );
	$col          = [];
	foreach ( $intestazione as $i => $h ) {
		$col[ str_replace( ' ', '_', aletheia_cal_norm( $h ) ) ] = $i;
	}
	$mancanti = array_diff( [ 'corso', 'data_inizio' ], array_keys( $col ) );
	if ( $mancanti ) {
		throw new RuntimeException( 'Intestazioni mancanti nella prima riga: ' . implode( ', ', $mancanti ) );
	}

	$edizioni = [];
	$scartate = [];
	foreach ( $righe as $numero => $celle ) {
		$e = [];
		foreach ( ALETHEIA_CAL_COLONNE as $c ) {
			$e[ $c ] = isset( $col[ $c ] ) ? (string) ( $celle[ $col[ $c ] ] ?? '' ) : '';
		}
		// Righe vuote o con il solo menu a tendina compilato: non sono edizioni.
		if ( '' === $e['corso'] && '' === $e['data_inizio'] ) {
			continue;
		}
		$inizio = aletheia_cal_data( $e['data_inizio'] );
		$fine   = '' === $e['data_fine'] ? $inizio : aletheia_cal_data( $e['data_fine'] );
		$motivo = '';
		// Colonne facoltative dei file di prima: se ci sono, le righe riservate o in bozza non vanno sul sito.
		$extra = fn( $c ) => isset( $col[ $c ] ) ? aletheia_cal_norm( $celle[ $col[ $c ] ] ?? '' ) : '';
		if ( 'aziendale' === $extra( 'tipologia' ) ) {
			$motivo = 'corso aziendale, non si pubblica';
		} elseif ( 'bozza' === $extra( 'stato' ) ) {
			$motivo = 'in bozza, non si pubblica';
		} elseif ( '' === $e['corso'] ) {
			$motivo = 'manca il corso';
		} elseif ( null !== $catalogo && ! isset( $catalogo[ aletheia_cal_norm( $e['corso'] ) ] ) ) {
			$motivo = 'il corso "' . $e['corso'] . '" non è nel catalogo';
		} elseif ( ! $inizio ) {
			$motivo = 'data_inizio "' . $e['data_inizio'] . '" non valida';
		} elseif ( ! $fine ) {
			$motivo = 'data_fine "' . $e['data_fine'] . '" non valida';
		} elseif ( implode( '', array_reverse( explode( '/', $fine ) ) ) < implode( '', array_reverse( explode( '/', $inizio ) ) ) ) {
			$motivo = 'data_fine precedente a data_inizio';
		}
		if ( $motivo ) {
			$scartate[] = "riga $numero: $motivo";
			continue;
		}
		$e['data_inizio'] = $inizio;
		$e['data_fine']   = $fine;
		$edizioni[] = $e;
	}
	return [ 'edizioni' => $edizioni, 'scartate' => $scartate ];
}
