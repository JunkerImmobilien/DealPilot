'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/eigeneObjekte.js — v6530 · EINE Stelle für „eigene Objekte eines Kontos“
 *
 * Ein Partner hält im eigenen Konto die Kundenstände seiner Kunden: Kopien, die ein Kunde ihm gesendet hat
 * (objects.kunden_freigabe_id = die Freigabe, Migration 105). Sie gehören dem KUNDEN, nicht dem Partner, und
 * zählen nie als seine Objekte: nicht in Listen, Zählungen, Portfolio-Summen, Zuordnungen, Connector-Antworten
 * und nicht in der Liste der eigenen Anschriften, die bei der Pseudonymisierung im Klartext bleiben.
 *
 * Gefunden 07.12.2026 (partner-kunden-pruefen B): die Connector-Stellen ab v5900 (mcpRpc, mcpKanal, Einrichtung,
 * ImmoMetrica) und die Ablage ab v6340 fragten objects nur nach user_id. Folge u. a.: die Anschrift eines
 * Kundenobjekts ging im Connector des Partners ungeschwärzt an Claude, obwohl v6520a sie ersetzen will.
 *
 * Wer eine Liste oder Zählung über objects je Nutzer baut, nimmt NUR_EIGENE (bzw. nurEigene('o') mit Alias).
 * tools/partner-kunden-pruefen.mjs (B) findet jede Stelle ohne den Ausschluss. Bewusste Ausnahmen tragen im Code
 * den Vermerk „kundenstand-ok:“ mit Grund, höchstens sieben Zeilen über der FROM-/JOIN-Zeile.
 * ═══════════════════════════════════════════════════════════════════════════ */

const NUR_EIGENE = 'kunden_freigabe_id IS NULL';

/** Bedingung mit Tabellen-Alias, z. B. nurEigene('o') -> "o.kunden_freigabe_id IS NULL". */
function nurEigene(alias) { return (alias ? alias + '.' : '') + NUR_EIGENE; }

/* Anschriften der eigenen Objekte (Straße + Hausnummer), je Nutzer 5 Minuten im Speicher.
   Gebraucht von der Pseudonymisierung des Connectors (mcpRpc, mcpKanal): diese Anschriften bleiben stehen,
   alle anderen werden zu [Anschrift n]. Kundenstände sind fremde Anschriften und gehören nicht hinein. */
const _anschriften = new Map();
const ANSCHRIFTEN_MS = 5 * 60 * 1000;
let _abfrage = null;   /* im Prüfer ersetzbar */
function _query() { return _abfrage || require('../db/pool').query; }

async function anschriften(userId) {
  const c = _anschriften.get(userId);
  if (c && Date.now() - c.t < ANSCHRIFTEN_MS) return c.liste;
  let liste = [];
  try {
    const r = await _query()("SELECT data->>'str' AS str, data->>'hnr' AS hnr FROM objects WHERE user_id = $1 AND " + NUR_EIGENE, [userId]);
    liste = r.rows.filter((x) => x.str).map((x) => x.str + ' ' + (x.hnr || ''));
  } catch (e) { liste = (c && c.liste) || []; }
  _anschriften.set(userId, { t: Date.now(), liste: liste });
  if (_anschriften.size > 5000) _anschriften.clear();
  return liste;
}

/** Zahl der eigenen Objekte (ohne Kundenstände). null, wenn die Abfrage scheitert. */
async function anzahl(userId, query) {
  try {
    const r = await (query || _query())('SELECT COUNT(*)::int AS n FROM objects WHERE user_id = $1 AND ' + NUR_EIGENE, [userId]);
    return r && r.rows && r.rows[0] ? r.rows[0].n : null;
  } catch (e) { return null; }
}

function _setzeAbfrage(fn) { _abfrage = fn; _anschriften.clear(); }

/* v7150 · Anmeldeadresse des Kontos, je Nutzer 5 Minuten im Speicher. Bleibt bei der Pseudonymisierung stehen (Anfrageformular). */
const _mails = new Map();
async function eigeneMail(userId) {
  const c = _mails.get(userId);
  if (c && Date.now() - c.t < ANSCHRIFTEN_MS) return c.liste;
  let liste = [];
  try {
    const r = await _query()('SELECT email FROM users WHERE id = $1', [userId]);
    liste = r.rows.map((x) => x.email).filter(Boolean);
  } catch (e) { liste = (c && c.liste) || []; }
  _mails.set(userId, { t: Date.now(), liste: liste });
  return liste;
}

/* v7170 · Marcel 09.12.2026 („2. ja“): auch der eigene Name des Kontos (users.name) bleibt im Klartext, er gehört ins Anfrageformular.
   Nur der eigene, nie der eines Dritten. Je Nutzer 5 Minuten im Speicher wie die Mailadresse. */
const _namen = new Map();
async function eigenerName(userId) {
  const c = _namen.get(userId);
  if (c && Date.now() - c.t < ANSCHRIFTEN_MS) return c.name;
  let name = null;
  try {
    const r = await _query()('SELECT name FROM users WHERE id = $1', [userId]);
    const n = r.rows[0] && String(r.rows[0].name || '').replace(/\s+/g, ' ').trim();
    name = n && n.indexOf('@') < 0 && n.length >= 3 ? n : null;
  } catch (e) { name = c ? c.name : null; }
  _namen.set(userId, { t: Date.now(), name: name });
  return name;
}

module.exports = { NUR_EIGENE, nurEigene, anschriften, anzahl, eigeneMail, eigenerName, _setzeAbfrage };
