/* utmHerkunft.js · v7630 (Marcel 12.12.2026, „ja“)
   Welche Kampagne zu einer fertigen Anmeldung gefuehrt hat.

   Weg der Werte (nichts wird im Browser der Landing gespeichert, Variante B vom 30.11.2026):
     Anzeige -> Landingpage ?utm_* -> frontend/landing/utm-weitergeben.js haengt die utm_* an die Links auf die
     App-Registrierung und an interne Landing-Links -> App liest sie aus der Adresse (frontend/js/utm-herkunft.js,
     nur im Speicher der offenen Seite) -> Registrierung schickt { utm } mit -> hier gesaeubert und am Konto
     gespeichert (Tabelle registrierung_utm, Migration 155).

   Regeln (dieselben in allen drei Dateien, tools/utm-anmeldung-pruefen.mjs haelt sie gleich):
     - nur die fuenf Schluessel utm_source, utm_medium, utm_campaign, utm_term, utm_content, alles andere faellt weg
     - Wert getrimmt, auf 80 Zeichen gekuerzt
     - nur Buchstaben, Ziffern, Leerzeichen und . _ - + ~ : erlaubt, sonst faellt der WERT ganz weg (kein Reparieren:
       ein Wert mit < > " ' ( ) ; = & / ist keine Kampagne, sondern ein Versuch)
     - ohne einen einzigen gueltigen Wert wird nichts gespeichert
     - Fehler beim Speichern brechen die Registrierung nie ab
   Kein Personenbezug zusaetzlich: keine IP, kein Geraet, kein Zeitpunkt ausser dem der Erfassung. */
'use strict';

const SCHLUESSEL = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const MAX = 80;
const ZEICHEN = /^[\p{L}\p{N} ._+~:-]+$/u;
const FENSTER = [30, 90];

function sauber(v) {
  if (v == null || typeof v === 'object') return null;
  let s = String(v).trim();
  if (!s) return null;
  if (s.length > MAX) s = s.slice(0, MAX).trim();
  return ZEICHEN.test(s) ? s : null;
}

/* Objekt mit beliebigen Schluesseln -> nur die fuenf gesaeuberten utm-Werte, oder null ohne gueltigen Wert */
function ausObjekt(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {}; let n = 0;
  SCHLUESSEL.forEach((k) => {
    const v = Object.prototype.hasOwnProperty.call(o, k) ? sauber(o[k]) : null;
    out[k] = v; if (v) n++;
  });
  return n ? out : null;
}

/* Am neuen Konto speichern. q = query(sql, params). Gibt true/false zurueck, wirft nie. */
async function speichern(q, userId, roh) {
  try {
    const u = ausObjekt(roh);
    if (!u || !userId) return false;
    await q(
      `INSERT INTO registrierung_utm (user_id, utm_source, utm_medium, utm_campaign, utm_term, utm_content)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (user_id) DO NOTHING`,
      [userId, u.utm_source, u.utm_medium, u.utm_campaign, u.utm_term, u.utm_content]);
    return true;
  } catch (e) {
    console.warn('[utm-herkunft] nicht gespeichert:', e.message);
    return false;
  }
}

/* ── Auswertung im Admin (Landing-Auswertung, Karte „Anmeldungen je Kampagne“) ──────────────────────── */

const BESUCH_SQL = `
  SELECT utm_source AS s, utm_campaign AS c, utm_content AS m,
         COUNT(DISTINCT session_id) FILTER (WHERE event_type = 'pageview' AND COALESCE(referrer, '') <> 'intern') AS besuche,
         COUNT(*) FILTER (WHERE event_type = 'cta' AND section LIKE 'registrieren:%') AS klicks
    FROM landing_events
   WHERE created_at >= $1 AND (utm_source IS NOT NULL OR utm_campaign IS NOT NULL)
   GROUP BY 1, 2, 3`;

/* Testkonten zaehlen nicht (dieselbe Regel wie landingAuswertung.umwandlung) */
const ANMELDUNG_SQL = `
  SELECT r.utm_source AS s, r.utm_campaign AS c, r.utm_content AS m, COUNT(*) AS anmeldungen
    FROM registrierung_utm r JOIN users u ON u.id = r.user_id
   WHERE r.erfasst_am >= $1 AND u.deleted_at IS NULL AND COALESCE(u.is_test_user, false) = false
     AND u.email !~* '(\\.test|\\.invalid|@example\\.(com|org|net))$'
   GROUP BY 1, 2, 3`;

const OHNE_SQL = `
  SELECT COUNT(*) AS n FROM users u
   WHERE u.created_at >= $1 AND u.deleted_at IS NULL AND COALESCE(u.is_test_user, false) = false
     AND u.email !~* '(\\.test|\\.invalid|@example\\.(com|org|net))$'
     AND NOT EXISTS (SELECT 1 FROM registrierung_utm r WHERE r.user_id = u.id)`;

function schluessel(s, c, m) {
  const n = (x) => { const v = sauber(x); return v ? v.toLowerCase() : ''; };
  return [n(s), n(c), n(m)];
}

/* Reine Funktion: je Fenster (Tage) die Zeilen aus BESUCH_SQL und ANMELDUNG_SQL -> eine Tabelle je Kampagne.
   daten = { 30: { besuche: [...], anmeldungen: [...], ohne: n }, 90: {...} } */
function tabelle(daten) {
  const m = new Map();
  const zeile = (k) => {
    const id = k.join('|');
    if (!m.has(id)) {
      const z = { source: k[0] || null, campaign: k[1] || null, content: k[2] || null };
      FENSTER.forEach((t) => { z['t' + t] = { besuche: 0, klicks: 0, anmeldungen: 0 }; });
      m.set(id, z);
    }
    return m.get(id);
  };
  const summe = {}; const ohne = {};
  FENSTER.forEach((t) => {
    const d = (daten && daten[t]) || {};
    summe['t' + t] = { besuche: 0, klicks: 0, anmeldungen: 0 };
    ohne['t' + t] = d.ohne == null ? null : Number(d.ohne);
    (d.besuche || []).forEach((r) => {
      const k = schluessel(r.s, r.c, r.m); if (!k[0] && !k[1]) return;
      const z = zeile(k)['t' + t];
      z.besuche += Number(r.besuche || 0); z.klicks += Number(r.klicks || 0);
      summe['t' + t].besuche += Number(r.besuche || 0); summe['t' + t].klicks += Number(r.klicks || 0);
    });
    (d.anmeldungen || []).forEach((r) => {
      const k = schluessel(r.s, r.c, r.m); if (!k[0] && !k[1] && !k[2]) return;
      zeile(k)['t' + t].anmeldungen += Number(r.anmeldungen || 0);
      summe['t' + t].anmeldungen += Number(r.anmeldungen || 0);
    });
  });
  const zeilen = [...m.values()].sort((a, b) =>
    (b.t90.anmeldungen - a.t90.anmeldungen) || (b.t90.besuche - a.t90.besuche) ||
    String(a.source || '').localeCompare(String(b.source || '')) || String(a.campaign || '').localeCompare(String(b.campaign || '')));
  return { fenster: FENSTER.slice(), zeilen: zeilen.slice(0, 50), weitere: Math.max(0, zeilen.length - 50), summe, ohne_kampagne: ohne };
}

async function auswertung(db, jetzt) {
  const t = (jetzt ? new Date(jetzt) : new Date()).getTime();
  const daten = {};
  for (const tage of FENSTER) {
    const ab = new Date(t - tage * 864e5).toISOString();
    const d = { besuche: [], anmeldungen: [], ohne: null };
    try { d.besuche = (await db.query(BESUCH_SQL, [ab])).rows; } catch (e) { /* ohne Zaehlung */ }
    try { d.anmeldungen = (await db.query(ANMELDUNG_SQL, [ab])).rows; } catch (e) { /* Tabelle fehlt noch */ }
    try { d.ohne = Number((await db.query(OHNE_SQL, [ab])).rows[0].n); } catch (e) { /* bleibt null */ }
    daten[tage] = d;
  }
  return tabelle(daten);
}

module.exports = { SCHLUESSEL, MAX, ZEICHEN, FENSTER, sauber, ausObjekt, speichern, tabelle, auswertung,
  BESUCH_SQL, ANMELDUNG_SQL, OHNE_SQL };
