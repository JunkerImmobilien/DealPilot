/* ═══════════════════════════════════════════════════════════════════════
   lib/angebotswert_ausgabe.js · v5450a2 — DER ANGEBOTSWERT IMMER DANEBEN

   Wunsch aus dem Modul Portfolio-Strategie (Marcel 30.11.2026): „den
   Angebotswert auch dann ausgeben, wenn ein amtlicher Wert vorliegt. Erst
   dann hat ein Objekt beide Werte, und man kann messen, wie unabhaengig sie
   sind."

   Gerechnet wird hier NICHTS Neues. Der Angebotswert ist
   ValuationService.market_value.estimated (Angebotsmedian x Objektfaktoren,
   minus Abschlag nach lib/angebot_abschlag.js) - dieselbe Zahl, die als
   comparison.angebotswert_eur und als market_value schon im Bericht steht.
   Neu ist nur, dass sie als eigenes, beschriftetes Feld herausgeht, auch
   wenn ein amtlicher Vergleichswert oder ein Sach-/Ertragswert fuehrt.

   DAS FUEHRENDE VERFAHREN AENDERT SICH NICHT. Der Angebotswert fuehrt nur in
   Stufe M (Wohnungseigentum ohne amtliche Kaufpreisbasis, lib/verfahrenswahl.js);
   sonst steht er mit fuehrend: false daneben (§ 25 Abs. 1 ImmoWertV verlangt
   fuer das Vergleichswertverfahren Kaufpreise).

   Zwei Aufrufer, eine Funktion: ReportOrchestrator (neue Berichte und
   POST /rechenkerne/verkehrswert) und GET /objects/history (auch alte
   Berichte, aus den Spalten). Keine Quellennamen nach aussen.
   ═══════════════════════════════════════════════════════════════════════ */
import { STUFE_ANGEBOT, NAME_ANGEBOT, abschlagKurz } from './verfahrenswahl.js';

function _z(v) { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function _pct(a, b) { return (a != null && b != null && b > 0) ? Math.round((a / b - 1) * 1000) / 10 : null; }

/** Objektart -> Segment, fuer das ein Angebotswert fachlich definiert ist ('etw' | 'haus' | 'mfh' | null). */
export function segmentAusArt(art, subtyp) {
  const s = String(subtyp || art || '').toLowerCase();
  if (!s) return null;
  if (/gewerbe|buero|büro|laden|lager|halle|grundst|bauland|gemischt|wgh|wohn_und_gesch/.test(s)) return null;
  if (/wohnung|etw|eigentumswohnung|apartment/.test(s)) return 'etw';
  if (/mfh|mehrfamil/.test(s)) return 'mfh';
  if (/haus|efh|zfh|dhh|reh|rmh|bungalow|villa|einfamil|zweifamil|doppel|reihen|^rh$|^dh$/.test(s)) return 'haus';
  return null;
}

export const ABWEICHUNG_HINWEIS = 'Prozent = Angebotswert / Bezugswert − 1. Positiv: der Angebotswert liegt über dem Bezugswert.';

/**
 * @param {object} e
 *   wert, von, bis          Angebotswert nach Abschlag und Spanne (market_value)
 *   ohne_abschlag           Wert vor Abschlag (angebot_abschlag.roh.estimated)
 *   abschlag_pct, abschlag_herkunft
 *   anzahl_angebote         Vergleichsangebote des Berichts (sale.sample_size)
 *   wohnflaeche, stand      Datum des Berichts
 *   segment                 aus segmentAusArt / angebot_abschlag.segmentVon
 *   fuehrend_verfahren, fuehrend_basis   verfahrenswahl.verfahren / .basis
 *   fuehrend_eur            Wert des fuehrenden Verfahrens
 *   amtlich_eur, amtlich_art            amtlicher Vergleichswert (Vergleichsfaktor bzw. Immobilienrichtwert)
 */
export function angebotswertAusgabe(e = {}) {
  if (!e.segment) {
    return { verfuegbar: false, grund: 'objektart',
      hinweis: 'Ein Angebotswert ist nur für Wohnungen, Ein- und Zweifamilienhäuser und Mehrfamilienhäuser definiert, '
        + 'nicht für Gewerbe, Grundstücke oder gemischt genutzte Objekte.' };
  }
  const wert = _z(e.wert);
  if (!(wert > 0)) {
    return { verfuegbar: false, grund: 'keine_angebote', hinweis: 'Für diesen Bericht liegen keine Angebotspreise vor.' };
  }
  const fl = _z(e.wohnflaeche);
  const fuehrend = e.fuehrend_verfahren === 'vergleichswert' && e.fuehrend_basis === 'angebote';
  const amtlich = _z(e.amtlich_eur);
  const fw = fuehrend ? null : _z(e.fuehrend_eur);
  const ab = _z(e.abschlag_pct);
  return {
    verfuegbar: true,
    wert_eur: Math.round(wert),
    von_eur: _z(e.von) != null ? Math.round(_z(e.von)) : null,
    bis_eur: _z(e.bis) != null ? Math.round(_z(e.bis)) : null,
    je_m2: fl > 0 ? Math.round(wert / fl) : null,
    ohne_abschlag_eur: _z(e.ohne_abschlag) != null ? Math.round(_z(e.ohne_abschlag)) : null,
    abschlag_pct: ab,
    abschlag_herkunft: ab != null ? abschlagKurz(e.abschlag_herkunft) : null,
    anzahl_angebote: _z(e.anzahl_angebote) != null ? Math.round(_z(e.anzahl_angebote)) : null,
    stand: e.stand || null,
    segment: e.segment,
    stufe: STUFE_ANGEBOT,
    fuehrend,
    hinweis: NAME_ANGEBOT + (fuehrend
      ? '. Führt, weil keine amtliche Kaufpreisbasis vorliegt (Stufe M).'
      : !e.fuehrend_verfahren ? '. Ohne Wertermittlung nach ImmoWertV ist das die Marktpreisindikation des Berichts.'
      : '. Steht neben dem führenden Verfahren und ändert den Wert nicht.'),
    amtlicher_vergleichswert_eur: amtlich != null ? Math.round(amtlich) : null,
    amtlicher_vergleichswert_art: amtlich != null ? (e.amtlich_art || null) : null,
    abweichung_zum_amtlichen_vergleichswert_pct: _pct(wert, amtlich),
    fuehrendes_verfahren: fuehrend ? 'vergleichswert' : (e.fuehrend_verfahren || null),
    fuehrender_wert_eur: fw != null ? Math.round(fw) : null,
    abweichung_zum_fuehrenden_wert_pct: _pct(wert, fw),
    abweichung_hinweis: ABWEICHUNG_HINWEIS,
  };
}

/** Wert des fuehrenden Verfahrens aus einem Quercheck (wie erbbaurecht.volleigentumAusQuercheck). */
export function fuehrenderWertAusQuercheck(cc) {
  if (!cc || !cc.verfahrenswahl) return null;
  const v = cc.verfahrenswahl.verfahren;
  const k = v === 'sachwert' ? cc.sachwert : v === 'ertragswert' ? cc.ertragswert
    : v === 'vergleichswert' ? (cc.vergleichswert_irw && cc.vergleichswert_irw.verfuegbar ? cc.vergleichswert_irw : cc.comparison) : null;
  if (!k || k.available === false) return null;
  const w = k.value_eur != null ? k.value_eur : (k.vergleichswert_eur != null ? k.vergleichswert_eur : k.wert_eur);
  return _z(w);
}

/** Aus Quercheck + Bewertung (neue Berichte, POST /rechenkerne/verkehrswert). */
export function angebotswertAusBericht({ crossCheck, valuation, ref, sale, segment, stand } = {}) {
  const mv = (valuation && valuation.market_value) || {};
  const ab = mv.angebot_abschlag || null;
  const cc = crossCheck || {};
  const amt = cc.comparison && cc.comparison.amtlicher_vergleich;
  const irw = cc.vergleichswert_irw && cc.vergleichswert_irw.verfuegbar ? cc.vergleichswert_irw : null;
  return angebotswertAusgabe({
    wert: mv.estimated, von: mv.low, bis: mv.high,
    ohne_abschlag: ab && ab.roh ? ab.roh.estimated : null,
    abschlag_pct: ab ? ab.pct : null, abschlag_herkunft: ab ? ab.herkunft : null,
    anzahl_angebote: sale ? sale.sample_size : null,
    wohnflaeche: ref ? (ref.living_area || ref.wohnflaeche) : null,
    stand: stand || new Date().toISOString().slice(0, 10),
    segment: segment !== undefined ? segment : segmentAusArt(ref && ref.property_type, ref && ref.property_subtype),
    fuehrend_verfahren: cc.verfahrenswahl ? cc.verfahrenswahl.verfahren : null,
    fuehrend_basis: cc.verfahrenswahl ? cc.verfahrenswahl.basis : null,
    fuehrend_eur: fuehrenderWertAusQuercheck(cc),
    amtlich_eur: amt && amt.wert_eur != null ? amt.wert_eur : (irw ? irw.vergleichswert_eur : null),
    amtlich_art: amt && amt.wert_eur != null ? (amt.art || 'vergleichsfaktor') : (irw ? 'immobilienrichtwert' : null),
  });
}

/** Aus einer Zeile von GET /objects/history (auch Berichte vor v5450a2). */
export function angebotswertAusVerlauf(x = {}) {
  const fv = x.fuehrend || null;
  const fe = fv === 'sachwert' ? x.sachwert_eur : fv === 'ertragswert' ? x.ertragswert_eur
    : fv === 'vergleichswert' ? (x.irw_vergleichswert_eur != null ? x.irw_vergleichswert_eur : x.vergleichswert_eur) : null;
  const amtE = x.amtlicher_vergleich_eur != null ? x.amtlicher_vergleich_eur : x.irw_vergleichswert_eur;
  return angebotswertAusgabe({
    wert: x.angebotswert_eur != null ? x.angebotswert_eur : x.market_value,
    von: x.market_value_low, bis: x.market_value_high,
    ohne_abschlag: x.market_value_roh, abschlag_pct: x.angebot_abschlag_pct, abschlag_herkunft: x.angebot_abschlag_herkunft,
    anzahl_angebote: x.angebote_anzahl, wohnflaeche: x.living_area,
    stand: x.created_at ? new Date(x.created_at).toISOString().slice(0, 10) : null,
    segment: segmentAusArt(x.property_type),
    fuehrend_verfahren: fv, fuehrend_basis: x.fuehrend_basis || null, fuehrend_eur: fe,
    amtlich_eur: amtE,
    amtlich_art: x.amtlicher_vergleich_eur != null ? (x.amtlicher_vergleich_art || 'vergleichsfaktor')
      : (x.irw_vergleichswert_eur != null ? 'immobilienrichtwert' : null),
  });
}
