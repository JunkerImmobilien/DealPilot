// hinterland-1 (v6670) · Wertansatz für Hinterland / Gartenland / selbständig nutzbare Teilflächen.
//
// Marcel 08.12.2026: „Recherchier bitte, was man als Hinterland so angibt und ob wir dort eine Näherung oder Formel
// ansetzen können, mit einem kleinen Knopf der Berechnung.“ Recherche: Dateien/Konzepte/Hinterland-Naeherung-2026-12-08.md
//
// EINE Stelle für den Vorschlag. Reihenfolge (die erste Stufe mit Wert gewinnt):
//   1. Art „selbständig nutzbare Teilfläche“ (§ 41 ImmoWertV): Bodenrichtwert der Zone. Kein Gartenlandwert.
//   2. Modul des Ausschusses (Herford 20 % BRW, Minden-Lübbecke 5 €/m²; lib/gutachterausschuss.js gartenland()).
//   3. Amtlicher Ansatz aus data/hinterland-ansaetze.json (Ausschuss, Jahrgang, Seite, Link je Eintrag) —
//      ein Punktwert ist ein Vorschlag des Ausschusses; nennt der Ausschuss nur eine Spanne, wird die Mitte
//      vorgeschlagen und genau so benannt.
//   4. DealPilot-Näherung (Stufe N): Median der amtlichen Prozentsätze (je Ausschuss ein Wert), nur mit
//      mindestens N_MIN Ausschüssen. Immer „DealPilot-Näherung, eigene Angabe genauer“, mit Rechnung und Quellenzahl.
//   Ohne Bodenrichtwert: kein Wert, Weg zum Ausschuss.
//
// Nie still eintragen: der Kern rechnet nur den Vorschlag. Übernommen wird er im Reiter Objekt per Klick
// (frontend/js/hinterland-vorschlag.js), die Herkunft wandert als `hinterland_herkunft` mit in den Bericht.
// Kein Kern liest Einstellungen; alles kommt als Parameter.

import { readFileSync } from 'node:fs';
import { gartenland as gartenlandModul } from './gutachterausschuss.js';

export const N_MIN = 8;
export const STAND = '2026-12-08';

let _D = null;
export function daten() {
  if (_D) return _D;
  try { _D = JSON.parse(readFileSync(new URL('./data/hinterland-ansaetze.json', import.meta.url), 'utf8')); }
  catch (e) { _D = { ansaetze: [] }; }
  return _D;
}

const r2 = (x) => Math.round(x * 100) / 100;
const de = (x, n) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: n == null ? 2 : n });
const agsNorm = (a) => String(a || '').replace(/\D/g, '');

/** Amtlicher Eintrag für eine AGS: der genaueste Schlüssel gewinnt (8-stellig vor 5-stellig). */
export function eintragFuer(ags) {
  const a = agsNorm(ags);
  if (!a) return null;
  let best = null, bestLen = 0;
  for (const e of daten().ansaetze || []) {
    for (const k of (e.ags || [])) {
      const kk = agsNorm(k);
      if (kk && a.startsWith(kk) && kk.length > bestLen) { best = e; bestLen = kk.length; }
    }
  }
  return best;
}

/** Die Prozentsätze, aus denen die Näherung entsteht: je Ausschuss EIN Punktwert (keine Spannen, keine Eurobeträge). */
export function punktwerte() {
  const m = new Map();
  for (const e of daten().ansaetze || []) {
    if (!(Number(e.naeherung_pct) > 0)) continue;   /* Spannen, Eurobetraege, Zukaeufe: nicht in der Naeherung */
    const k = e.ausschuss_id || e.ausschuss;
    if (!m.has(k)) m.set(k, { ausschuss: e.ausschuss, land: e.land, pct: Number(e.naeherung_pct) });
  }
  return Array.from(m.values());
}

function quantil(sortiert, q) {
  if (!sortiert.length) return null;
  const p = (sortiert.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return sortiert[lo] + (sortiert[hi] - sortiert[lo]) * (p - lo);
}

/** Die DealPilot-Näherung: Median, Quartile, Zahl der Ausschüsse und Länder. */
export function naeherung(werte) {
  const w = Array.isArray(werte) ? werte : punktwerte();   /* werte nur fuer den Pruefer */
  const s = w.map((x) => x.pct).sort((a, b) => a - b);
  if (s.length < N_MIN) return { verfuegbar: false, grund: 'zu_wenige_quellen', n: s.length };
  const laender = Array.from(new Set(w.map((x) => x.land))).sort();
  return { verfuegbar: true, pct: r2(quantil(s, 0.5)), p25: r2(quantil(s, 0.25)), p75: r2(quantil(s, 0.75)),
    min: s[0], max: s[s.length - 1], n: s.length, laender };
}

/** Leave-one-Ausschuss-out: Abweichung der Näherung vom eigenen amtlichen Wert (Prozentpunkte). Für den Prüfer. */
export function kreuzvalidierung() {
  const w = punktwerte();
  const fehler = w.map((x, i) => {
    const rest = w.filter((_, j) => j !== i).map((y) => y.pct).sort((a, b) => a - b);
    return Math.abs(quantil(rest, 0.5) - x.pct);
  });
  const mae = fehler.reduce((a, b) => a + b, 0) / (fehler.length || 1);
  /* Gegenvergleich: ohne Ansatz (0 €, wie bisher ohne Eingabe) und voller Bodenrichtwert (100 %) */
  const mae0 = w.reduce((a, x) => a + x.pct, 0) / (w.length || 1);
  const mae100 = w.reduce((a, x) => a + Math.abs(100 - x.pct), 0) / (w.length || 1);
  return { n: w.length, mae_pp: r2(mae), mae_ohne_ansatz_pp: r2(mae0), mae_voller_brw_pp: r2(mae100) };
}

const WEG = 'Den Wertansatz für Garten- und Hinterland nennt der örtliche Gutachterausschuss in den Erläuterungen zu den '
  + 'Bodenrichtwerten oder im Grundstücksmarktbericht (meist als Prozentsatz des Bodenrichtwerts).';

/**
 * Vorschlag für hinterland_eur_qm.
 * @param {object} o { ags, brw_eur_qm, art: 'garten'|'teilflaeche'|'verpachtet' }
 */
export function vorschlag(o = {}) {
  const art = ['garten', 'teilflaeche', 'verpachtet'].indexOf(String(o.art || '')) >= 0 ? String(o.art) : 'garten';
  const brw = Number(o.brw_eur_qm);
  const hatBrw = Number.isFinite(brw) && brw > 0;
  const basis = { art, brw_eur_qm: hatBrw ? brw : null, ags: agsNorm(o.ags) || null, stand: STAND };

  /* 1 · selbständig nutzbare Teilfläche: Bodenrichtwert, kein Gartenlandwert */
  if (art === 'teilflaeche') {
    if (!hatBrw) return { ...basis, verfuegbar: false, grund: 'brw_fehlt', hinweis: 'Für den Vorschlag fehlt der Bodenrichtwert.' };
    return { ...basis, verfuegbar: true, stufe: 'BRW', eur_qm: r2(brw), pct: 100,
      kennzeichnung: 'Bodenrichtwert der Zone (§ 41 ImmoWertV), eigene Angabe genauer',
      rechnung: '100 % × ' + de(brw) + ' €/m² Bodenrichtwert = ' + de(brw) + ' €/m²',
      hinweis: 'Eine selbständig nutzbare (z. B. bebaubare) Teilfläche wird nach § 41 ImmoWertV gesondert bewertet, in der Regel '
        + 'zum Bodenrichtwert. Kosten für Teilung, Erschließung oder Freilegung sind abzuziehen; das ist sachverständig zu prüfen.',
      herkunft: 'brw|' + r2(brw) + '|' + STAND };
  }

  /* 2 · Modul des Ausschusses (Herford, Minden-Lübbecke) */
  try {
    const m = gartenlandModul({ ags: o.ags, brw_eur_qm: hatBrw ? brw : null });
    if (m && m.verfuegbar && Number(m.vorschlag_eur_qm) > 0) {
      return { ...basis, verfuegbar: true, stufe: 'A', eur_qm: r2(m.vorschlag_eur_qm), pct: m.pct || null,
        spanne_eur_qm: m.spanne_eur_qm || null, spanne_pct: m.spanne_pct || null,
        kennzeichnung: 'Vorschlag des Gutachterausschusses',
        rechnung: m.pct ? (de(m.pct) + ' % × ' + de(brw) + ' €/m² Bodenrichtwert = ' + de(m.vorschlag_eur_qm) + ' €/m²')
          : (de(m.vorschlag_eur_qm) + ' €/m² pauschal (unabhängig vom Bodenrichtwert)'),
        quelle: { ausschuss: m.ausschuss || null, dokument: m.quelle_text || null },
        hinweis: m.hinweis || null, herkunft: 'amtlich|' + r2(m.vorschlag_eur_qm) + '|' + STAND };
    }
  } catch (e) { /* Modul darf den Vorschlag nie kippen */ }

  /* 3 · amtlicher Ansatz aus der Liste */
  const e = eintragFuer(o.ags);
  const q = e ? { ausschuss: e.ausschuss, dokument: e.dokument || null, url: e.quelle_url || null, fundstelle: e.fundstelle || null,
    jahrgang: e.jahrgang || null, lizenz: e.lizenz || null, wortlaut: e.wortlaut || null, bedingung: e.bedingung || null } : null;
  if (e && e.form === 'eur' && Number(e.eur_qm) > 0) {
    return { ...basis, verfuegbar: true, stufe: 'A', eur_qm: r2(e.eur_qm), quelle: q,
      kennzeichnung: 'Vorschlag des Gutachterausschusses',
      rechnung: de(e.eur_qm) + ' €/m² pauschal laut Gutachterausschuss' + (e.bedingung ? ' (' + e.bedingung + ')' : ''),
      hinweis: e.hinweis || null, herkunft: 'amtlich|' + r2(e.eur_qm) + '|' + STAND };
  }
  if (e && e.form === 'pct' && Number(e.pct) > 0) {
    if (!hatBrw) return { ...basis, verfuegbar: false, grund: 'brw_fehlt', quelle: q,
      hinweis: 'Der Gutachterausschuss nennt ' + de(e.pct) + ' % des Bodenrichtwerts; für den Betrag fehlt der Bodenrichtwert.' };
    const v = r2(brw * e.pct / 100);
    return { ...basis, verfuegbar: true, stufe: 'A', eur_qm: v, pct: Number(e.pct), quelle: q,
      kennzeichnung: 'Vorschlag des Gutachterausschusses',
      rechnung: de(e.pct) + ' % × ' + de(brw) + ' €/m² Bodenrichtwert = ' + de(v) + ' €/m²' + (e.bedingung ? ' (' + e.bedingung + ')' : ''),
      hinweis: e.hinweis || null, herkunft: 'amtlich|' + v + '|' + STAND };
  }
  if (e && e.form === 'tabelle_brw' && Array.isArray(e.tabelle) && e.tabelle.length >= 2) {
    const t = e.tabelle.map((x) => [Number(x[0]), Number(x[1])]).sort((a, b) => a[0] - b[0]);
    let pct = null;
    if (hatBrw && brw >= t[0][0]) {
      if (brw >= t[t.length - 1][0]) pct = e.ab_letzter_pct ? t[t.length - 1][1] : null;   /* „ab 200 € 8 %“ - nur wenn die Quelle es sagt */
      else for (let i = 0; i < t.length - 1; i++) if (brw >= t[i][0] && brw <= t[i + 1][0]) {
        pct = t[i][1] + (t[i + 1][1] - t[i][1]) * (brw - t[i][0]) / (t[i + 1][0] - t[i][0]); break; }
    }
    if (pct != null) {
      const v = r2(brw * pct / 100);
      return { ...basis, verfuegbar: true, stufe: 'A', eur_qm: v, pct: r2(pct), quelle: q,
        kennzeichnung: 'Vorschlag des Gutachterausschusses',
        rechnung: de(pct, 1) + ' % (Tabelle des Ausschusses nach Bodenrichtwert, linear) × ' + de(brw) + ' €/m² = ' + de(v) + ' €/m²',
        hinweis: e.hinweis || null, herkunft: 'amtlich|' + v + '|' + STAND };
    }
    /* ausserhalb der Tabelle: weiter zur Naeherung, mit dem Hinweis auf den Ausschuss */
  }
  if (e && (e.form === 'pct_spanne' || e.form === 'eur_spanne') && Array.isArray(e.spanne) && e.spanne.length === 2) {
    const mitte = (Number(e.spanne[0]) + Number(e.spanne[1])) / 2;
    if (e.form === 'pct_spanne' && !hatBrw) return { ...basis, verfuegbar: false, grund: 'brw_fehlt', quelle: q,
      hinweis: 'Der Gutachterausschuss nennt ' + de(e.spanne[0]) + ' bis ' + de(e.spanne[1]) + ' % des Bodenrichtwerts; für den Betrag fehlt der Bodenrichtwert.' };
    let v = e.form === 'pct_spanne' ? r2(brw * mitte / 100) : r2(mitte);
    let _deckel = '';
    if (e.form === 'eur_spanne' && Number(e.deckel_pct) > 0 && hatBrw && v > brw * e.deckel_pct / 100) {   /* Olpe: höchstens 25 % des BRW */
      v = r2(brw * e.deckel_pct / 100); _deckel = ', gedeckelt auf ' + de(e.deckel_pct) + ' % des Bodenrichtwerts = ' + de(v) + ' €/m²';
    }
    return { ...basis, verfuegbar: true, stufe: 'S', eur_qm: v, pct: e.form === 'pct_spanne' ? r2(mitte) : null,
      spanne_pct: e.form === 'pct_spanne' ? e.spanne : null, spanne_eur_qm: e.form === 'pct_spanne' ? [r2(brw * e.spanne[0] / 100), r2(brw * e.spanne[1] / 100)] : e.spanne,
      quelle: q, kennzeichnung: 'Mitte der Spanne des Gutachterausschusses, eigene Angabe genauer',
      rechnung: e.form === 'pct_spanne'
        ? ('Mitte von ' + de(e.spanne[0]) + ' bis ' + de(e.spanne[1]) + ' % = ' + de(mitte) + ' % × ' + de(brw) + ' €/m² = ' + de(v) + ' €/m²')
        : ('Mitte von ' + de(e.spanne[0]) + ' bis ' + de(e.spanne[1]) + ' €/m² = ' + de(mitte) + ' €/m²' + _deckel),
      hinweis: e.hinweis || ('Der Ausschuss nennt nur eine Spanne; wo in der Spanne das Grundstück liegt, hängt von Zuschnitt, '
        + 'Zuwegung und Nutzbarkeit ab.'), herkunft: 'spanne|' + v + '|' + STAND };
  }

  /* 4 · DealPilot-Näherung (Stufe N). Nennt der Ausschuss nur eine Regel ohne Zahl (form 'hinweis'), steht sie dabei. */
  const n = naeherung();
  const _ort = (e && q) ? ('Der zuständige Ausschuss (' + q.ausschuss + ') nennt: ' + (e.bedingung || '') + (q.fundstelle ? ' (' + (q.dokument ? q.dokument + ', ' : '') + q.fundstelle + ')' : '') + '. ') : '';
  if (!hatBrw) {   /* ohne Bodenrichtwert keine Naeherung */
    return { ...basis, verfuegbar: false, grund: 'brw_fehlt', quelle: q,
      hinweis: 'Für einen Vorschlag fehlt der Bodenrichtwert. ' + _ort + WEG };
  }
  if (!n.verfuegbar) return { ...basis, verfuegbar: false, grund: 'keine_grundlage', hinweis: 'Kein Vorschlag möglich. ' + WEG };
  const v = r2(brw * n.pct / 100);
  return { ...basis, verfuegbar: true, stufe: 'N', eur_qm: v, pct: n.pct, spanne_pct: [n.p25, n.p75],
    spanne_eur_qm: [r2(brw * n.p25 / 100), r2(brw * n.p75 / 100)], n_quellen: n.n, laender: n.laender,
    kennzeichnung: 'DealPilot-Näherung, eigene Angabe genauer',
    rechnung: de(n.pct) + ' % × ' + de(brw) + ' €/m² Bodenrichtwert = ' + de(v) + ' €/m². Die ' + de(n.pct)
      + ' % sind der Median der amtlichen Ansätze von ' + n.n + ' Gutachterausschüssen (' + n.laender.join(', ')
      + '); die mittlere Hälfte liegt zwischen ' + de(n.p25) + ' und ' + de(n.p75) + ' %.',
    quelle_ort: q,
    hinweis: (_ort || 'Für dieses Gebiet liegt DealPilot kein amtlicher Ansatz vor. ') + WEG,
    herkunft: 'naeherung|N|' + n.pct + '|' + n.n + '|' + v + '|' + STAND };
}

export default { vorschlag, naeherung, kreuzvalidierung, punktwerte, eintragFuer, daten, N_MIN, STAND };
