'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/immometricaKontingent.js — v6240 · EIN Stand des ImmoMetrica-Kontingents je Konto, für App, Abgleich, Wächter und Connector
 *
 * Marcel 06.12.2026: „Wichtig ist auch, dass wir ImmoMetrica abfragen können, aber auf die 600 Abrufe der Schnittstelle achten.“
 *
 * GEZÄHLT WIRD NICHT HIER. Die Zahl kommt aus den Köpfen jeder ImmoMetrica-Antwort (X-Limit, X-Limit-Used, X-Limit-Hidden,
 * immometricaService._kontingent, v3168). ImmoMetrica zählt jedes EINDEUTIGE Angebot je Monat und Land (Support 04.11.2026):
 * dasselbe Angebot noch einmal kostet nichts, die Suchliste und Blättern kosten nichts, erschöpft heißt trotzdem HTTP 200 und
 * neue Angebote fallen still weg. Gemessen v3298a (11.11.2026): Tarif 600 je Monat. Hier wird der Kopf je Konto gemerkt:
 *   · immometrica_kontingent (Migration 148): letzter Stand je Konto aus App, Connector (und Abgleich, siehe unten)
 *   · immometrica_abruf.kontingent (Migration 100): der Abgleich bzw. Wächter schreibt dort weiter je Suche
 *   stand(userId) nimmt den jüngsten der beiden, nur aus dem laufenden Kalendermonat (UTC), sonst „unbekannt“.
 *
 * DECKEL FÜR DEN CONNECTOR (Vorschlag aus dem Auftrag 06.12.2026, als Zahl hier und nur hier):
 *   GESAMT_GRENZE    0,95  wie der Wächter (waechter.KONTINGENT_STOPP): kein Connector-Abruf, der das Konto über 95 Prozent bringen KANN
 *   CONNECTOR_ANTEIL 0,20  Connector-Abrufe zusammen höchstens 20 Prozent des Monatskontingents (600 → 120)
 *   Ein Abruf einer Ergebnisseite kann bis zu 50 neue Angebote zählen (Seitengröße der Search API). Geprüft wird mit dem
 *   SCHLECHTESTEN Fall: erlaubt nur, wenn genutzt + moeglich ≤ Grenze. Genau an der Grenze (genutzt = Grenze) ist zu.
 *   Gebucht wird danach, was ImmoMetrica tatsächlich zählt (genutzt nachher − genutzt vorher); ohne Kopf die Zahl der
 *   gelieferten Angebote (obere Schranke, nie weniger als gezählt).
 * ═══════════════════════════════════════════════════════════════════════════ */
const GESAMT_GRENZE = 0.95;
const CONNECTOR_ANTEIL = 0.20;
const SEITE_MAX = 50;
const LIMIT_VORGABE = 600;   /* gemessen v3298a; gilt nur, solange noch kein Kopf gesehen wurde */

const STANDARD = {
  query: (...a) => require('../db/pool').query(...a),
  jetzt: () => Date.now()
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w || null; }
function monat(ms) { return new Date(ms == null ? deps().jetzt() : ms).toISOString().slice(0, 7); }
function _n(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }

/** Kopf → einheitliche Form { limit, genutzt, verborgen, am } oder null */
function normal(k, amFallback) {
  k = _json(k);
  if (!k || typeof k !== 'object') return null;
  const x = { limit: _n(k.limit), genutzt: _n(k.genutzt != null ? k.genutzt : k.used), verborgen: _n(k.verborgen != null ? k.verborgen : k.hidden),
    am: k.am ? new Date(k.am).toISOString() : (amFallback ? new Date(amFallback).toISOString() : null) };
  if (x.limit == null && x.genutzt == null) return null;
  return x;
}

/** Kopf einer Antwort je Konto merken (App, Connector, Abgleich). Fehler sind still, der Abruf selbst ist schon passiert. */
async function merken(userId, k, quelle) {
  const x = normal(k, deps().jetzt());
  if (!userId || !x) return null;
  try {
    await deps().query('INSERT INTO immometrica_kontingent (user_id, kontingent, quelle, am) VALUES ($1, $2::jsonb, $3, NOW()) '
      + 'ON CONFLICT (user_id) DO UPDATE SET kontingent = EXCLUDED.kontingent, quelle = EXCLUDED.quelle, am = NOW()',
      [userId, JSON.stringify(x), String(quelle || 'app').slice(0, 20)]);
  } catch (e) { /* Merker ist Komfort, die Zählung führt ImmoMetrica */ }
  return x;
}

/** Jüngster bekannter Stand des Kontos im laufenden Monat → { limit, genutzt, verborgen, am, quelle, bekannt } */
async function stand(userId) {
  const kand = [];
  try {
    const r = await deps().query('SELECT kontingent, quelle, am FROM immometrica_kontingent WHERE user_id = $1', [userId]);
    if (r.rowCount) { const x = normal(r.rows[0].kontingent, r.rows[0].am); if (x) kand.push(Object.assign(x, { quelle: r.rows[0].quelle || 'app' })); }
  } catch (e) { /* Tabelle fehlt (vor Migration 148) */ }
  try {
    const r = await deps().query('SELECT kontingent, letzter_lauf_at FROM immometrica_abruf WHERE user_id = $1 AND kontingent IS NOT NULL ORDER BY letzter_lauf_at DESC NULLS LAST LIMIT 1', [userId]);
    if (r.rowCount) { const x = normal(r.rows[0].kontingent, r.rows[0].letzter_lauf_at); if (x) kand.push(Object.assign(x, { quelle: 'abgleich' })); }
  } catch (e) { /* ohne Abgleich */ }
  const jetztM = monat();
  const gueltig = kand.filter((x) => x.am && x.am.slice(0, 7) === jetztM).sort((a, b) => (a.am < b.am ? 1 : -1));
  if (!gueltig.length) {
    const alt = kand.sort((a, b) => (String(a.am) < String(b.am) ? 1 : -1))[0] || null;
    return { bekannt: false, limit: alt && alt.limit != null ? alt.limit : null, genutzt: null, verborgen: null, am: alt ? alt.am : null, quelle: alt ? alt.quelle : null,
      grund: alt ? 'Der letzte Stand ist aus einem früheren Monat, ImmoMetrica zählt monatlich neu.' : 'Noch kein Stand gesehen, er kommt mit dem ersten Abruf.' };
  }
  return Object.assign({ bekannt: true }, gueltig[0]);
}

/** Connector-Verbrauch des laufenden Monats → { genutzt, abrufe } */
async function connector(userId) {
  try {
    const r = await deps().query('SELECT genutzt, abrufe FROM mcp_immometrica_verbrauch WHERE user_id = $1 AND monat = $2', [userId, monat()]);
    return r.rowCount ? { genutzt: Number(r.rows[0].genutzt) || 0, abrufe: Number(r.rows[0].abrufe) || 0 } : { genutzt: 0, abrufe: 0 };
  } catch (e) { return { genutzt: 0, abrufe: 0 }; }
}

/**
 * Darf der Connector jetzt einen Abruf machen, der bis zu `moeglich` neue Angebote zählen kann?
 * s = stand(), c = connector() → { erlaubt, grund?, limit, genutzt, grenze_gesamt, deckel_connector, connector_genutzt, moeglich, rest_gesamt, rest_connector }
 * Rein, ohne Datenbank (Prüfer: knapp unter, genau an der Grenze).
 */
function pruefen(s, c, moeglich) {
  s = s || {}; c = c || { genutzt: 0 };
  const limit = s.limit > 0 ? s.limit : LIMIT_VORGABE;
  const m = Math.max(0, Math.min(SEITE_MAX, Number.isFinite(Number(moeglich)) ? Math.round(Number(moeglich)) : SEITE_MAX));
  const grenze = Math.floor(limit * GESAMT_GRENZE), deckel = Math.floor(limit * CONNECTOR_ANTEIL);
  const genutzt = s.bekannt && s.genutzt != null ? s.genutzt : null;
  const cg = Number(c.genutzt) || 0;
  const aus = { limit: limit, limit_angenommen: !(s.limit > 0) || undefined, genutzt: genutzt, genutzt_bekannt: genutzt != null,
    grenze_gesamt: grenze, deckel_connector: deckel, connector_genutzt: cg, moeglich: m,
    rest_gesamt: genutzt != null ? Math.max(0, grenze - genutzt) : null, rest_connector: Math.max(0, deckel - cg) };
  if (genutzt != null && genutzt >= grenze) return Object.assign(aus, { erlaubt: false, grund: 'gesamt' });
  if (cg >= deckel) return Object.assign(aus, { erlaubt: false, grund: 'connector' });
  if (genutzt != null && genutzt + m > grenze) return Object.assign(aus, { erlaubt: false, grund: 'gesamt_moeglich' });
  if (cg + m > deckel) return Object.assign(aus, { erlaubt: false, grund: 'connector_moeglich' });
  return Object.assign(aus, { erlaubt: true });
}

/** Satz für den Nutzer (ohne Gedankenstrich und Semikolon) */
function text(p) {
  const z = (x) => Number(x).toLocaleString('de-DE');
  const st = p.genutzt != null ? 'Stand ' + z(p.genutzt) + ' von ' + z(p.limit) + ' genutzt' : 'Stand in diesem Monat noch unbekannt (Monatskontingent ' + z(p.limit) + ')';
  return 'Der Abruf kann bis zu ' + z(p.moeglich) + ' neue Angebote auf das ImmoMetrica-Kontingent zählen. ' + st
    + '. Über DealPilot für Claude und ChatGPT in diesem Monat ' + z(p.connector_genutzt) + ' von höchstens ' + z(p.deckel_connector) + '.';
}
const GRUND_TEXT = {
  gesamt: 'Das ImmoMetrica-Kontingent ist zu 95 Prozent verbraucht. Bis zum Monatsende ruft DealPilot für Claude und ChatGPT keine Angebote mehr ab, damit der Abgleich und die App weiterlaufen.',
  gesamt_moeglich: 'Dieser Abruf könnte das ImmoMetrica-Kontingent über 95 Prozent bringen. Nichts abgerufen. Bereits geholte Angebote der letzten 24 Stunden gehen weiter.',
  connector: 'Der Anteil für DealPilot für Claude und ChatGPT (20 Prozent des Monatskontingents) ist erreicht. Nichts abgerufen. In der App geht der Abruf weiter.',
  connector_moeglich: 'Dieser Abruf könnte den Anteil für DealPilot für Claude und ChatGPT (20 Prozent des Monatskontingents) überschreiten. Nichts abgerufen.'
};

/** Nach einem echten Abruf buchen: tatsächlich gezählt = genutzt nachher − genutzt vorher, sonst die Zahl der gelieferten Angebote. */
async function buchen(userId, vorher, kopf, geliefert) {
  const nach = normal(kopf, deps().jetzt());
  let gezaehlt;
  if (nach && nach.genutzt != null && vorher && vorher.bekannt && vorher.genutzt != null) gezaehlt = Math.max(0, nach.genutzt - vorher.genutzt);
  else gezaehlt = Math.max(0, Math.round(Number(geliefert) || 0));
  try {
    await deps().query('INSERT INTO mcp_immometrica_verbrauch (user_id, monat, genutzt, abrufe, am) VALUES ($1, $2, $3, 1, NOW()) '
      + 'ON CONFLICT (user_id, monat) DO UPDATE SET genutzt = mcp_immometrica_verbrauch.genutzt + EXCLUDED.genutzt, abrufe = mcp_immometrica_verbrauch.abrufe + 1, am = NOW()',
      [userId, monat(), gezaehlt]);
  } catch (e) { /* ohne Tabelle: der Deckel greift dann über den Gesamtstand */ }
  if (nach) await merken(userId, nach, 'connector');
  return { gezaehlt: gezaehlt, kopf: nach, aus_kopf: !!(nach && nach.genutzt != null && vorher && vorher.bekannt && vorher.genutzt != null) };
}

module.exports = { GESAMT_GRENZE, CONNECTOR_ANTEIL, SEITE_MAX, LIMIT_VORGABE, GRUND_TEXT, monat, normal, merken, stand, connector, pruefen, text, buchen, _setzeDeps };
