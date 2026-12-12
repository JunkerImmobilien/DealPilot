'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mfhAufteilung.js — v7570 · Der Haken „In Wohnungseigentum aufgeteilt“ und die Kosten der Aufteilung
 * über den Connector (feld_katalog, felder_aendern, objekt_felder_liste)
 *
 * Marcel 12.12.2026: „ja den haken soll claude auch setzen können.“ Befund im echten Lauf (Lindenallee 14, 8 WE, 2026-1300):
 * Claude legte Soll und Zielbild fest und sagte dann, die Aufteilung rechne DealPilot nur mit dem Haken, und den könne es nicht
 * setzen, er stehe nicht im Feldkatalog.
 *
 * GEMESSEN, was der Haken in der App tut (frontend/js/mfh-einheiten.js, Fenster „Einheiten erfassen“, Blatt „Rechtliche
 * Aufteilung“): #mfh-weg setzt nur die Variable _weg, #mfh-auftk nur _auftK (leer = null). „Übernehmen“ schreibt beide in
 * window._dpMfh = { einheiten, …, aufgeteilt: Boolean, aufteilungskosten: Text der Eingabe oder null }, storage.js legt das als
 * data._mfh ab (nur wenn Einheiten erfasst sind, sonst fällt _mfh beim Speichern weg). Sonst nichts: kein MEA, keine Objektart,
 * kein ETW-Modus, Score und Cashflow unberührt (Tooltip WEG_TIPP, Kommentar v3252). Die Schaltfläche „als Eigentumswohnung“ im
 * Wohnungsfenster ist reiner Anzeigezustand (_ewArt), nicht gespeichert. Die Wirkung entsteht erst in potenzial.js
 * (body.aufteilung = { aktiv, kosten_eur }, leer = AUFTEILUNG_JE_WE 1.800 € je Wohnung ohne Gewerbe) und im
 * Marktbericht-Dienst (PotenzialService), Ergebnis in data._potenzial.zusammenfassung.aufteilung.
 *
 * Deshalb schreibt dieses Modul GENAU diese zwei Schlüssel in _mfh, in der Form der App (Objekt bleibt Objekt, Text bleibt
 * Text), und sonst nichts. Ohne erfasste Einheiten wird nichts geschrieben (die App hätte keinen Ort dafür).
 * Die Feld-Ids sind virtuell (mfh_…), damit sie kein Feld des Formulars verdecken (index.html kennt sie nicht).
 * Geprüft von tools/mcp-aufteilung-pruefen.mjs.
 * ═══════════════════════════════════════════════════════════════════════════ */

const AUFTEILUNG_JE_WE = 1800;   /* wie frontend/js/potenzial.js AUFTEILUNG_JE_WE (Prüfer hält beide gleich) */

const FELDER = [
  { id: 'mfh_aufgeteilt', schluessel: 'aufgeteilt', kind: 'bool',
    label: 'In Wohnungseigentum aufgeteilt (Teilungserklärung nach WEG, Haken unter den Einheiten des Mehrfamilienhauses)',
    hilfe: 'true = Haken gesetzt, false = Haken weg. Nur beim Mehrfamilienhaus mit erfassten Einheiten. Wirkt nur auf die Aufteilung '
      + '(Wert nach Aufteilung je Wohnung, Ausblick), nicht auf Score, Cashflow oder Miteigentumsanteil.' },
  { id: 'mfh_aufteilungskosten', schluessel: 'aufteilungskosten', kind: 'text',
    label: 'Kosten der Aufteilung (€, Notar, Grundbuch, Teilungserklärung, Abgeschlossenheit)',
    hilfe: 'Betrag in Euro für das ganze Haus. Leer (null) = Vorbelegung ' + AUFTEILUNG_JE_WE.toLocaleString('de-DE')
      + ' € je Wohnung, schon aufgeteilt: 0.' }
];
const NACH_ID = {};
FELDER.forEach((f) => { NACH_ID[f.id] = f; });

function ist(id) { return Object.prototype.hasOwnProperty.call(NACH_ID, String(id || '')); }
function feld(id) { return ist(id) ? NACH_ID[id] : null; }
/** Für feld_katalog: dieselbe Form wie fuehrung.katalog() */
function katalog() { return FELDER.map((f) => ({ id: f.id, label: f.label, kind: f.kind, hinweis: f.hilfe })); }

function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w && typeof w === 'object' ? w : null; }
function mfh(daten) { return _json(daten && daten._mfh); }
function einheitenZahl(daten) { const m = mfh(daten); return m && Array.isArray(m.einheiten) ? m.einheiten.length : 0; }
function wohnungenZahl(daten) {
  const m = mfh(daten);
  return m && Array.isArray(m.einheiten) ? m.einheiten.filter((e) => e && e.art !== 'gewerbe').length : 0;
}

/** Wert wie in der App gespeichert (aufgeteilt Boolean, Kosten Text bzw. null) */
function lesen(daten, id) {
  const f = feld(id), m = mfh(daten);
  if (!f || !m) return null;
  const v = m[f.schluessel];
  if (f.kind === 'bool') return v == null ? null : !!v;
  return v == null || String(v).trim() === '' ? null : v;
}
function gefuellt(daten, id) { return lesen(daten, id) != null; }
/** Für Rückfragen und Listen: lesbarer Wert */
function anzeige(daten, id) {
  const f = feld(id), v = lesen(daten, id);
  if (!f) return null;
  if (f.kind === 'bool') return v === true ? 'ja' : (v === false ? 'nein' : null);
  if (v == null) {
    const n = wohnungenZahl(daten);
    return n ? 'leer (Vorbelegung ' + (n * AUFTEILUNG_JE_WE).toLocaleString('de-DE') + ' €, ' + n + ' × ' + AUFTEILUNG_JE_WE.toLocaleString('de-DE') + ' €)' : null;
  }
  const z = betrag(v);
  return z != null ? z.toLocaleString('de-DE') + ' €' : String(v);
}

/** Euro-Betrag aus Zahl oder Text („14.400“, „14400“, „14.400,50 €“, „14400.5“); null wenn keiner */
function betrag(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/€|eur(o)?/gi, '').replace(/\s/g, '').trim();
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /,/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const JA = /^(true|ja|j|yes|1|an|ein|gesetzt|aufgeteilt|haken)$/i;
const NEIN = /^(false|nein|n|no|0|aus|weg|entfernt|nicht aufgeteilt|kein haken)$/i;

/** Prüft und normalisiert eine Eingabe: { ok, wert } bzw. { ok: false, grund }. Wert in der Form der App. */
function normalisieren(id, wert) {
  const f = feld(id);
  if (!f) return { ok: false, grund: 'unbekanntes Feld' };
  if (f.kind === 'bool') {
    if (wert === true || wert === false) return { ok: true, wert: wert };
    const s = String(wert == null ? '' : wert).trim();
    if (JA.test(s)) return { ok: true, wert: true };
    if (NEIN.test(s)) return { ok: true, wert: false };
    return { ok: false, grund: 'Erlaubt sind ja (true) oder nein (false).' };
  }
  /* Kosten: null bzw. leer = Vorbelegung, sonst ein Betrag ab 0 € */
  if (wert == null || String(wert).trim() === '' || /^(leer|vorbelegung|standard)$/i.test(String(wert).trim())) return { ok: true, wert: null };
  const n = betrag(wert);
  if (n == null) return { ok: false, grund: 'Ein Betrag in Euro, z. B. 14400, oder leer für die Vorbelegung ' + AUFTEILUNG_JE_WE.toLocaleString('de-DE') + ' € je Wohnung.' };
  if (n < 0 || n > 10000000) return { ok: false, grund: 'Der Betrag muss zwischen 0 und 10 Mio. € liegen.' };
  /* wie die Eingabe der App: Text, ohne Tausenderpunkt, Komma als Dezimalzeichen (potenzial.js zahl() liest ihn) */
  const r = Math.round(n * 100) / 100;
  return { ok: true, wert: String(r).replace('.', ',') };
}

/** Warum nicht geschrieben werden kann (null = geht). Wie die App: nur mit erfassten Einheiten. */
function voraussetzung(daten) {
  if (einheitenZahl(daten) > 0) return null;
  return 'Der Haken „In Wohnungseigentum aufgeteilt“ gehört zu den erfassten Einheiten eines Mehrfamilienhauses (Reiter Objekt, '
    + 'Wohnfläche › „Einheiten erfassen“). Für dieses Objekt sind keine Einheiten erfasst, deshalb hat DealPilot keinen Ort für den Haken. '
    + 'Erst die Einheiten erfassen (in der App), dann den Haken setzen.';
}

/** Schreibt die geprüften Werte in _mfh, nur diese zwei Schlüssel. Gibt neue Daten zurück (Eingabe bleibt unverändert). */
function anwenden(daten, setzen) {
  const ids = Object.keys(setzen || {}).filter(ist);
  if (!ids.length) return daten;
  const roh = daten._mfh, warText = typeof roh === 'string';
  const m = JSON.parse(JSON.stringify(_json(roh) || {}));
  ids.forEach((id) => {
    const f = NACH_ID[id], w = setzen[id];
    if (f.kind === 'bool') m[f.schluessel] = !!w;
    else m[f.schluessel] = w == null || String(w).trim() === '' ? null : String(w);
  });
  return Object.assign({}, daten, { _mfh: warText ? JSON.stringify(m) : m });
}

/** Stand der Aufteilung für potenzial_lesen: was fehlt und welcher Schritt als Nächstes */
function status(daten, z, gesperrt) {
  if (!einheitenZahl(daten)) return null;
  const an = lesen(daten, 'mfh_aufgeteilt') === true;
  const hat = !!(z && z.aufteilung);
  const n = wohnungenZahl(daten), k = lesen(daten, 'mfh_aufteilungskosten');
  const kosten = k != null ? { betrag_eur: betrag(k), herkunft: 'eigene Angabe' }
    : { betrag_eur: n * AUFTEILUNG_JE_WE, herkunft: 'Vorbelegung ' + AUFTEILUNG_JE_WE.toLocaleString('de-DE') + ' € je Wohnung (' + n + ' Wohnungen), bitte prüfen' };
  if (!an) {
    return { haken: false, kosten: kosten,
      naechster_schritt: 'Haken nicht gesetzt. Will der Nutzer die Aufteilung sehen: felder_aendern mit felder { mfh_aufgeteilt: true } '
        + '(optional mfh_aufteilungskosten in Euro, leer = Vorbelegung), Rückfrage stellen, nach dem Ja naechster_aufruf senden.' };
  }
  if (gesperrt) {
    return { haken: true, kosten: kosten, gerechnet: false,
      naechster_schritt: 'Haken gesetzt. Der Wert nach Aufteilung gehört wie der Ertragswert je Stufe zu DealPilot Stufe 3 '
        + '(Tarif mit Stufe 3 oder ein Marktbericht Stufe 3 für dieses Objekt, Preis mit marktbericht_preis). Kein Kontingent je Rechnung.' };
  }
  if (!hat) {
    return { haken: true, kosten: kosten, gerechnet: false,
      naechster_schritt: 'Haken gesetzt, aber noch nicht gerechnet. Die Aufteilung rechnet die DealPilot-App, sobald das Objekt dort geöffnet '
        + 'wird (Reiter Miete, „Mieterhöhung und Zielbild“), und legt sie beim Speichern ab. Danach liefert potenzial_lesen sie unter aufteilung. '
        + 'Den Link aus objekt_zielbild bzw. zielbild_festlegen nennen. Keine eigene Rechnung.' };
  }
  return { haken: true, kosten: kosten, gerechnet: true, stand: z.stand || null };
}

module.exports = { FELDER, AUFTEILUNG_JE_WE, ist, feld, katalog, lesen, gefuellt, anzeige, betrag, normalisieren, voraussetzung, anwenden, status,
  einheitenZahl, wohnungenZahl };
