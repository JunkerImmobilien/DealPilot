'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/objektEinordnung.js — v6100 · Entscheidungen E1, E2, E3, E5 aus dem Claude-Test Am Markt 9
 * (Dateien/Fehler/claude-test-befunde-2026-12-04.md), Marcel 04.12.2026: „alle so umsetzen“.
 *
 *   E1  istBestand(d), bestandHebel(d, R)   im Bestand keine Kaufempfehlung und kein Zielkaufpreis, sondern
 *                                           „Halten und optimieren“ mit den Hebeln aus VORHANDENEN Auswertungen
 *                                           (gespeichertes Mietpotenzial, Zinsbindung, nicht umlagefähige Kosten)
 *   E2  lageAbgleich(d)                     eigene Eingabe (Makro, Mikro, Bevölkerung, Nachfrage, Wertsteigerung)
 *                                           gegen den Wert des Marktberichts am Objekt, mit dem „≠“ der App
 *   E3  ekRenditeDefinitionen(d, K)         jede EK-Rendite-Größe mit ihrer genauen Definition
 *   E5  steuerEinordnung(d, mandanten)      Halter, Steuerart und warum nach Steuer = vor Steuer sein kann
 *
 * KEINE EIGENE RECHNUNG. Gelesen wird, was am Objekt gespeichert ist; die Stufen des Lageabgleichs sind die
 * Schwellen aus frontend/js/dealpilot-mb.js (lageStufen) — tools/objekt-einordnung-pruefen.mjs lädt die echte
 * Datei und vergleicht beide über ein dichtes Raster, damit sie nicht auseinanderlaufen.
 * Kundentext ohne Gedankenstrich und Semikolon (Marcel, kundentext-punkt-komma).
 * ═══════════════════════════════════════════════════════════════════════════ */

const _wahr = (v) => v === true || v === 'true';
function _zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function _dez(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const _eur = (n) => Math.round(n).toLocaleString('de-DE') + ' €';
function _datumDe(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? m[3] + '.' + m[2] + '.' + m[1] : null;
}

/* ── E1 · Bestand ──────────────────────────────────────────────────────────
 * Dieselbe Entscheidung wie telegramDialogService._statusVon (Status „Gewonnen · im Bestand“ der App):
 * _deal_won gesetzt und nicht verloren. */
function istBestand(d) {
  return !!d && _wahr(d._deal_won) && !_wahr(d._deal_lost);
}

/** Hebel im Bestand als kurze Sätze für qc-heuristik.js (d.hebel) und den Connector. Nichts neu gerechnet. */
function bestandHebel(d, R, heute) {
  d = d || {};
  const L = [];
  heute = heute || new Date();
  /* 1 · Miete: das am Objekt gespeicherte Mietpotenzial (potenzial.js zusammenfassung, Stufe Mieterhöhung = zulässige Miete
     aus dem Mietpotenzial-Kern zum Stand des Speicherns). Der Stand steht dabei, er kann älter sein (E4). */
  try {
    const z = d._potenzial && d._potenzial.zusammenfassung;
    const st = z && z.stufen;
    const b = st && st.bestand, mh = st && st.mieterhoehung;
    if (b && mh && _zahl(b.kaltmiete_monat) != null && _zahl(mh.kaltmiete_monat) != null && mh.kaltmiete_monat > b.kaltmiete_monat + 0.5) {
      L.push('Miete: Erhöhung bis zur zulässigen Miete, rund ' + _eur(mh.kaltmiete_monat - b.kaltmiete_monat) + ' mehr im Monat ('
        + _eur(b.kaltmiete_monat) + ' auf ' + _eur(mh.kaltmiete_monat) + (z.stand ? ', gespeicherter Stand vom ' + _datumDe(z.stand) : '') + ')');
    } else {
      L.push('Miete: Spielraum bis zur zulässigen Miete prüfen (Vergleichsmiete und Kappungsgrenze, Werkzeug mietspiegel)');
    }
  } catch (e) { /* ohne Potenzial kein Mietsatz */ }
  /* 2 · Finanzierung: Ende der Zinsbindung aus Auszahlung bzw. Kaufdatum plus Bindungsjahre (wie objektWissen.todos).
     v6450d: Die App speichert d1_auszahl als MM.JJJJ („01.2025“, calc.js liest nur diese Form). Bis hier galt nur JJJJ-MM-TT,
     und „01.2025“ ergab „eintragen“, obwohl _kpis_bindung_ende gespeichert war (gemessen 2026-039, Staging 07.12.2026).
     Jetzt: je Kandidat (Auszahlung, dann Kaufdatum) JJJJ-MM-TT, TT.MM.JJJJ, JJJJ-MM oder MM.JJJJ. Monatsgenau wie die App
     (calc.js: Monatserster + Bindungsjahre). Ohne lesbaren Beginn das gespeicherte Ende der App (_kpis_bindung_ende, JJJJ-MM). */
  try {
    const bj = _dez(d.d1_bindj);
    let ende = null, tagGenau = false;
    if (bj > 0) {
      for (const roh of [d.d1_auszahl, d.kaufdat]) {
        const s = String(roh == null ? '' : roh).trim();
        let m, j = null, mo = null, t = 1;
        if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) { j = +m[1]; mo = +m[2]; t = +m[3]; tagGenau = true; }
        else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s))) { j = +m[3]; mo = +m[2]; t = +m[1]; tagGenau = true; }
        else if ((m = /^(\d{4})-(\d{2})$/.exec(s))) { j = +m[1]; mo = +m[2]; }
        else if ((m = /^(\d{1,2})\.(\d{4})$/.exec(s))) { j = +m[2]; mo = +m[1]; }
        if (j && mo >= 1 && mo <= 12 && t >= 1 && t <= 31) { ende = new Date(j + Math.floor(bj), mo - 1, t); break; }
        tagGenau = false;
      }
    }
    if (!ende) {
      const g = /^(\d{4})-(\d{2})/.exec(String(d._kpis_bindung_ende || ''));
      if (g && +g[2] >= 1 && +g[2] <= 12) ende = new Date(+g[1], +g[2] - 1, 1);
    }
    if (ende && _zahl(d.d1) > 0) {
      const mon = (ende.getFullYear() - heute.getFullYear()) * 12 + ende.getMonth() - heute.getMonth();
      const mm = String(ende.getMonth() + 1).padStart(2, '0');
      const de = tagGenau ? 'am ' + String(ende.getDate()).padStart(2, '0') + '.' + mm + '.' + ende.getFullYear() : mm + '/' + ende.getFullYear();
      L.push('Finanzierung: Zinsbindung endet ' + de + (mon > 0 ? ' (noch ' + mon + ' Monate)' : ' (abgelaufen)') + ', Anschlussfinanzierung rechtzeitig vergleichen');
    } else if (_zahl(d.d1) > 0) {
      L.push('Finanzierung: Zinsbindung und Auszahlungsdatum eintragen, dann zeigt DealPilot den Termin für die Anschlussfinanzierung');
    }
  } catch (e) { /* ohne Darlehen kein Finanzierungssatz */ }
  /* 3 · Kosten: die nicht umlagefähigen Kosten aus derselben Rechnung (objektRechnung.rechnen R.bwk.nul) */
  try {
    const nul = R && R.bwk && R.bwk.da ? R.bwk.nul : null;
    if (nul != null && nul > 0) L.push('Kosten: nicht umlagefähige Kosten von ' + _eur(nul) + ' im Jahr prüfen');
  } catch (e) { /* ohne Bewirtschaftung kein Kostensatz */ }
  return L;
}

/* ── E2 · Lageabgleich: eigene Eingabe gegen den Marktbericht am Objekt ──────
 * Spiegel der Schwellen aus frontend/js/dealpilot-mb.js (_stufeMakro, _stufeMikro, _bevStufe, _nachfrageStufe,
 * _wertStufe). Geprüft gegen die echte Datei in tools/objekt-einordnung-pruefen.mjs. */
const STUFE = {
  makro: (sc) => (sc == null || !isFinite(sc) ? null : sc >= 75 ? 'sehr_gut' : sc >= 60 ? 'gut' : sc >= 45 ? 'durchschnittlich' : sc >= 30 ? 'schwach' : 'sehr_schwach'),
  mikro: (sc) => (sc == null || !isFinite(sc) ? null : sc >= 85 ? 'sehr_gut' : sc >= 75 ? 'gut' : sc >= 55 ? 'durchschnittlich' : sc >= 35 ? 'schwach' : 'sehr_schwach'),
  bev: (p) => (p == null || !isFinite(p) ? null : p >= 0.8 ? 'stark_wachsend' : p >= 0.2 ? 'wachsend' : p >= -0.2 ? 'stabil' : p >= -0.8 ? 'leicht_fallend' : 'stark_fallend'),
  nachfrage: (t) => (t == null || !isFinite(t) ? null : t <= 30 ? 'sehr_stark' : t <= 60 ? 'stark' : t <= 120 ? 'mittel' : t <= 200 ? 'schwach' : 'sehr_schwach'),
  wert: (p) => (p >= 3 ? 'sehr_hoch' : p >= 2 ? 'hoch' : p >= 1 ? 'mittel' : p > 0 ? 'niedrig' : 'keines')
};
const _fz = (x, n) => (Math.round(x * Math.pow(10, n)) / Math.pow(10, n)).toString().replace('.', ',');
const LAGE_FELDER = [   /* Feld am Objekt, Name, Rohwert der Karte, Stufe, Text des Berichtswerts (wie ki-lage.js zeilen()) */
  ['makrolage', 'Makrolage', 'macroRaw', STUFE.makro, (v) => 'Score ' + Math.round(v)],
  ['mikrolage', 'Mikrolage', 'microRaw', STUFE.mikro, (v) => 'Score ' + Math.round(v)],
  ['ds2_bevoelkerung', 'Bevölkerung', 'bevRaw', STUFE.bev, (v) => _fz(v, 2) + ' %/Jahr'],
  ['ds2_nachfrage', 'Nachfrage', 'tageRaw', STUFE.nachfrage, (v) => Math.round(v) + ' Tage Vermarktungsdauer'],
  ['ds2_wertsteigerung', 'Wertsteigerung', 'trendRaw', STUFE.wert, (v) => _fz(v, 1) + ' %/Jahr Preisentwicklung']
];
const _wort = (s) => (s == null ? null : String(s).replace(/_/g, ' '));

/** Die Karte des Marktberichts (#_mb_state), nur wenn sie zu DIESEM Objekt gehört (dealpilot-mb.js restore, v2168). */
function _berichtKarte(d, objektId) {
  let s = d && d._mb_state;
  if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { s = null; } }
  if (!s || typeof s !== 'object' || !s.card || typeof s.card !== 'object') return null;
  if (s.fuer && s.fuer.key && objektId && String(s.fuer.key) !== String(objektId)) return null;
  const fl = Number(s.card.area || (s.fuer && s.fuer.wfl)) || 0, w = _dez(String(d.wfl || '').replace(/\./g, '').replace(',', '.')) || 0;
  if (!(s.fuer && s.fuer.key) && fl > 0 && w > 0 && Math.abs(fl - w) / w > 0.15) return null;
  const c = s.card;
  if (!c.bericht_datum && s.ts) { try { c.bericht_datum = new Date(s.ts).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' }); } catch (e) { /* ohne Datum */ } }
  return c;
}

function lageAbgleich(d, objektId) {
  const c = _berichtKarte(d || {}, objektId);
  if (!c) return null;
  const zeilen = [];
  LAGE_FELDER.forEach(([feld, name, roh, stufeFn, txt]) => {
    const v = c[roh];
    if (v == null || !isFinite(Number(v))) return;
    const bStufe = stufeFn(Number(v));
    const eingabe = d[feld] != null && d[feld] !== '' ? String(d[feld]) : null;
    const ab = !!(eingabe && bStufe && eingabe !== bStufe);
    zeilen.push({ merkmal: name, feld: feld, eingabe: _wort(eingabe), bericht_stufe: _wort(bStufe), bericht_wert: txt(Number(v)),
      abweichung_bericht: ab, zeichen: ab ? '≠' : '✓',
      zaehlt_im_score: eingabe ? 'eigene Eingabe' : (bStufe ? 'nicht eingetragen' : null) });
  });
  if (!zeilen.length) return null;
  const n = zeilen.filter((z) => z.abweichung_bericht).length;
  return {
    bericht_datum: c.bericht_datum || null, zeilen: zeilen, abweichungen: n,
    hinweis: 'Im Score zählt die eigene Eingabe am Objekt. Weicht sie vom Marktbericht ab, markiert die App das mit „≠“ '
      + 'und nennt den Berichtswert. Sag es genauso: eigene Eingabe, daneben der Wert laut Marktbericht' + (c.bericht_datum ? ' vom ' + c.bericht_datum : '') + '.'
  };
}

/* ── E3 · Definitionen der EK-Rendite ─────────────────────────────────────── */
const EK_DEFINITIONEN = {
  ampel_eigenkapitalrendite: 'Cash-on-Cash vor Steuer: Cashflow vor Steuer im Jahr (Miete minus Bewirtschaftung minus Zins und Tilgung) geteilt durch das eingesetzte Eigenkapital. Ohne Steuer, ohne Tilgung als Vermögensaufbau, ohne Wertentwicklung. So in der Kennzahlen-Ampel.',
  k1_operativ: 'EK-Rendite Stufe 1 (Operativ): Cashflow vor Steuer plus Tilgung, geteilt durch das Eigenkapital.',
  k2_nach_steuer: 'EK-Rendite Stufe 2 (nach Steuer): wie Stufe 1, dazu die Steuererstattung bzw. abzüglich der Steuer. Diese Größe nimmt der Investor Deal Score.',
  k3_mit_vermoegensdelta: 'EK-Rendite Stufe 3: wie Stufe 1, dazu die Wertentwicklung im Jahr (Vermögensdelta). Ohne Steuer.',
  k4_nach_steuer_mit_vermoegensdelta: 'EK-Rendite Stufe 4 (Hauptkennzahl der Kopfkachel): wie Stufe 2, dazu die Wertentwicklung im Jahr. Ohne Bewertung am Objekt zeigt die Kachel Stufe 2.',
  score_cash_on_cash_vor_steuer: 'Cash-on-Cash vor Steuer im Investor Deal Score: Rückfall, wenn die Stufenrechnung fehlte. Cashflow vor Steuer durch Eigenkapital.',
  score_cash_on_cash_nach_steuer: 'Cash-on-Cash nach Steuer im Investor Deal Score: Rückfall, Cashflow nach Steuer durch Eigenkapital, ohne Tilgung.'
};
function _ds2Coc(d) {
  let c = d && d._ds2_categories;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = null; } }
  const bd = c && c.rendite && Array.isArray(c.rendite.breakdown) ? c.rendite.breakdown : [];
  const x = bd.find((b) => b && b.key === 'cashOnCash');
  return x || null;
}
function ekRenditeDefinitionen(d, K) {
  const x = _ds2Coc(d || {});
  const nameScore = x ? String(x.name || '') : null;
  let defScore = null;
  if (nameScore) {
    /* ein vor v6100 gespeicherter Name „Cash-on-Cash“ ohne Zusatz ist der Wert vor Steuer (Cashflow vor Steuer durch EK, gemessen Am Markt 9: 1.080 / 16.196 = 6,67 %) */
    if (/Cash-on-Cash vor Steuer/i.test(nameScore) || /^Cash-on-Cash$/i.test(nameScore.trim())) defScore = EK_DEFINITIONEN.score_cash_on_cash_vor_steuer;
    else if (/Cash-on-Cash nach Steuer/i.test(nameScore)) defScore = EK_DEFINITIONEN.score_cash_on_cash_nach_steuer;
    else if (/ohne Eigenkapital/i.test(nameScore)) defScore = 'Ohne eingesetztes Eigenkapital gibt es keine Quote. Der Score wertet nur, ob der Cashflow positiv oder negativ ist.';
    else defScore = EK_DEFINITIONEN.k2_nach_steuer;
  }
  const r = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 100) / 100);
  return {
    ampel: { name: 'Eigenkapitalrendite (Kennzahlen-Ampel)', wert_pct: K && K.ekr != null ? r(K.ekr) : null, definition: EK_DEFINITIONEN.ampel_eigenkapitalrendite },
    score: x ? { name: nameScore, wert_pct: typeof x.value === 'number' && Math.abs(x.value) < 900 ? r(x.value) : null, definition: defScore,
      quelle: 'gespeicherte Kategorie Rendite des Investor Deal Scores' } : null,
    app_kachel: { name: 'EK-Rendite in der Kopfkachel der App', stufen: {
      operativ: EK_DEFINITIONEN.k1_operativ, nach_steuer: EK_DEFINITIONEN.k2_nach_steuer,
      vor_steuer_mit_vermoegensdelta: EK_DEFINITIONEN.k3_mit_vermoegensdelta, nach_steuer_mit_vermoegensdelta: EK_DEFINITIONEN.k4_nach_steuer_mit_vermoegensdelta } },
    hinweis: 'Mehrere Größen heißen EK-Rendite. Nenne immer den Namen mit der Definition und vergleiche nur gleichnamige Werte.'
  };
}

/* ── E5 · Steuer: Halter und Steuerart ────────────────────────────────────── */
const KOERPERSCHAFT = { gmbh: 'GmbH', ug: 'UG (haftungsbeschränkt)' };   /* mandanten.js isCorp */
function _mandantenListe(m) {
  let w = m;
  if (typeof w === 'string') { try { w = JSON.parse(w); } catch (e) { w = null; } }
  if (w && w.wert) w = w.wert;
  if (w && Array.isArray(w.list)) return w.list;
  return Array.isArray(w) ? w : [];
}
function steuerEinordnung(d, mandanten) {
  d = d || {};
  const roh = String(d.halter == null ? '' : d.halter).trim();
  const id = roh || 'privat';
  const seit = String(d.halter_seit || '').trim() || null;
  const cfVs = _dez(d._kpis_cf_vs), cfNs = _dez(d._kpis_cf_ns);
  const gleich = cfVs != null && cfNs != null && Math.abs(cfVs - cfNs) < 1;
  let halterName = 'Privat', steuerart = 'privat', satz = null, rechtsform = 'privat', bekannt = true;
  if (id !== 'privat') {
    const m = _mandantenListe(mandanten).find((x) => x && String(x.id) === id);
    if (!m) { bekannt = false; halterName = null; steuerart = 'unbekannt'; rechtsform = null; }
    else {
      halterName = m.name || null; rechtsform = m.rechtsform || null;
      if (KOERPERSCHAFT[m.rechtsform]) {
        steuerart = 'gesellschaft';
        let k = m.regime && m.regime.kst != null && isFinite(Number(m.regime.kst)) ? Number(m.regime.kst) : 15.825;
        if (k > 100 && k < 100000) k = k / 1000;   /* mandanten.js _kstSatz v3790c */
        satz = k;
      } else steuerart = 'privat';
    }
  }
  const out = {
    halter: halterName, halter_id: id, halter_seit: seit, rechtsform: rechtsform,
    steuerart: steuerart === 'gesellschaft' ? 'Gesellschaft (Körperschaftsteuer)' : steuerart === 'privat' ? 'privat (Einkommensteuer)' : 'unbekannt',
    steuersatz_pct: satz,
    cashflow_vor_steuer_jahr: cfVs, cashflow_nach_steuer_jahr: cfNs, nach_gleich_vor: gleich
  };
  if (steuerart === 'gesellschaft') {
    out.erklaerung = 'Das Objekt gehört ' + (halterName || 'einer Gesellschaft') + (seit ? ' (seit ' + (_datumDe(seit) || seit) + ')' : '')
      + '. Es gilt die Steuer der Gesellschaft mit ' + String(satz).replace('.', ',') + ' % Körperschaftsteuer und Soli, nicht der persönliche Steuersatz.'
      + (gleich ? ' Der Cashflow nach Steuer ist gleich dem vor Steuer, weil das steuerliche Ergebnis ein Verlust ist: die Gesellschaft bekommt dafür nichts erstattet, der Verlust wird vorgetragen und mit späteren Gewinnen verrechnet.' : '');
  } else if (steuerart === 'privat') {
    out.erklaerung = 'Das Objekt ist privat gehalten. Es gilt der persönliche Einkommensteuersatz' + (d.grenz != null && d.grenz !== '' ? ' (am Objekt ' + String(d.grenz).replace('.', ',') + ' %)' : '')
      + '. Ein steuerlicher Verlust mindert die Einkommensteuer und erhöht so den Cashflow nach Steuer.'
      + (gleich ? ' Hier ist nach Steuer gleich vor Steuer, das steuerliche Ergebnis liegt also bei null oder der Steuersatz ist nicht hinterlegt.' : '');
  } else {
    out.erklaerung = 'Der Halter am Objekt ist in den Mandanten des Kontos nicht zu finden. Welche Steuer gilt, lässt sich deshalb nicht sagen.';
  }
  return out;
}

/** Mandanten des Kontos (user_settings 'mandanten', v2212). Ohne Datenbank (Prüfer) leer. */
async function mandantenLesen(userId) {
  try {
    const { query } = require('../db/pool');
    const r = await query('SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = $2', [userId, 'mandanten']);
    return r.rows.length ? r.rows[0].wert : null;
  } catch (e) { return null; }
}

module.exports = { mandantenLesen, mandantenListe: _mandantenListe /* v6510d */, istBestand, bestandHebel, lageAbgleich, ekRenditeDefinitionen, steuerEinordnung, STUFE, LAGE_FELDER, EK_DEFINITIONEN, _berichtKarte };
