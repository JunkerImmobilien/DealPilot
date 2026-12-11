'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   services/homepageEvalion.js · hp-evalion-1 (11.12.2026)
   DURCHREICHE DER HOMEPAGE AN DIE ERSTEINSCHAETZUNG DES GUTACHTERPARTNERS

   Marcel 11.12.2026 („Ja, bauen“, auf die Frage nach dem Schutz: „ja mach“): Die Homepage schickt eine Anfrage
   nach Vertrag 0.2.0 (Direct RUL IA API) an
     POST /api/v1/remaining-useful-life/initial-assessment-requests
   DealPilot prueft sie, unterschreibt sie mit dem EIGENEN Partnerschluessel neu (evalionClient, EVALION_*) und
   reicht die Antwort des Partners unveraendert zurueck (Status und Rumpf, auch customerEmailWillBeSentByEvalion).

   SCHUTZ, damit kein Fremder eine Anfrage in Marcels Namen ausloest (sechs Sperren):
     1. eigener Schluessel je Umgebung: HOMEPAGE_EVALION_KEY_ID / HOMEPAGE_EVALION_SECRET (nur Umgebung)
     2. Unterschrift wie beim Partner: base64(HMAC_SHA256(secret, "POST\n<pfad>\n<ts>\n<sha256 des Rumpfs>"))
        ueber die EXAKTEN Rohbytes, Vergleich zeitkonstant
     3. Zeitstempel hoechstens 300 s neben der Serverzeit
     4. jede Unterschrift nur einmal (Tabelle homepage_evalion_anfragen, signatur_sha eindeutig)
     5. nur die Adressen aus HOMEPAGE_EVALION_IPS (Komma), wenn gesetzt
     6. hoechstens 30 angenommene Anfragen je Schluessel und Stunde
   Dazu: Rumpf hoechstens 64 KB, je Adresse 60 Versuche in 15 Minuten (routes/homepageEvalion.js).

   Antworten in der Fehlerform des Vertrags { status:'error', code, message, errors? }:
     401 authentication_failed   Schluessel, Unterschrift, Zeit, Wiederholung oder Adresse
     400 validation_failed       Rumpf kein JSON oder nicht nach Vertrag (wird NICHT weitergereicht)
     429 rate_limited            mehr als 30 je Stunde (Code nicht im Vertrag, mit der Homepage abgestimmt)
     503 processing_failed       Durchreiche oder Partnerschluessel hier nicht eingerichtet
     502 processing_failed       Partner nicht erreichbar
   Alles andere kommt vom Partner und geht unveraendert zurueck (201, 200, 400, 401, 409, 5xx).

   Protokoll: idempotencyKey, Nummer des Partners, Status, Dauer. Nie Name, Mail, Telefon, Anschrift.
   ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const evalion = require('./evalionClient');

const PFAD = '/api/v1/remaining-useful-life/initial-assessment-requests';
const FENSTER_S = 300;
const JE_STUNDE = 30;

const db = { query: function (t, p) { return require('../db/pool').query(t, p); } };

function konfig() {
  const keyId = String(process.env.HOMEPAGE_EVALION_KEY_ID || '').trim();
  const secret = String(process.env.HOMEPAGE_EVALION_SECRET || '');
  if (!keyId || secret.length < 32) return null;
  const ips = String(process.env.HOMEPAGE_EVALION_IPS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return { keyId, secret, ips };
}

function fehler(status, code, message, errors) {
  const body = { status: 'error', code, message };
  if (errors && errors.length) body.errors = errors;
  return { status, body };
}

function gleich(a, b) {
  const x = Buffer.from(String(a || ''), 'utf8'), y = Buffer.from(String(b || ''), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function ipNormal(ip) { return String(ip || '').replace(/^::ffff:/, ''); }

/** Unterschrift pruefen, rein, ohne DB. kopf: Kopfzeilen klein geschrieben. Ergebnis null = gut, sonst Fehler. */
function pruefeUnterschrift(k, methode, pfad, kopf, rumpf, jetztS, ip) {
  const nein = (warum) => Object.assign(fehler(401, 'authentication_failed', 'Authentication failed.'), { warum });
  if (k.ips.length && k.ips.indexOf(ipNormal(ip)) < 0) return nein('adresse');
  const keyId = kopf['x-evalion-key-id'], ts = kopf['x-evalion-timestamp'];
  const sha = String(kopf['x-evalion-content-sha256'] || ''), sig = kopf['x-evalion-signature'];
  if (!keyId || !ts || !sha || !sig) return nein('kopf_fehlt');
  if (!gleich(keyId, k.keyId)) return nein('schluessel');
  if (!/^\d{9,11}$/.test(String(ts))) return nein('zeit_form');
  if (Math.abs(jetztS - Number(ts)) > FENSTER_S) return nein('zeit');
  if (!gleich(sha.toLowerCase(), evalion.sha256Hex(rumpf))) return nein('inhalt_sha');
  const soll = evalion.signieren(k.secret, evalion.kanonisch(methode, pfad, ts, sha.toLowerCase()));
  if (!gleich(sig, soll)) return nein('unterschrift');
  return null;
}

/* Inhalt nach Vertrag 0.2.0, nur die Pflichtform. Die Feinpruefung macht der Partner, sein 400 geht zurueck. */
const OBEN = ['automaticRequestEmails', 'idempotencyKey', 'requester', 'property', 'requestDetails'];   /* automaticRequestEmails seit Vertrag 1.2.0 */
function istObjekt(v) { return v != null && typeof v === 'object' && !Array.isArray(v); }
function text(v, min, max) { return typeof v === 'string' && v.trim().length >= (min || 1) && v.length <= (max || 500); }

function pruefeInhalt(d) {
  const e = [];
  const f = (path, message) => e.push({ path, message });
  if (!istObjekt(d)) { f('', 'Body must be a JSON object.'); return e; }
  Object.keys(d).forEach((k) => { if (OBEN.indexOf(k) < 0) f(k, 'Unknown property.'); });
  if (d.automaticRequestEmails !== undefined && typeof d.automaticRequestEmails !== 'boolean') f('automaticRequestEmails', 'Must be a boolean.');
  if (!(typeof d.idempotencyKey === 'string' && /^[A-Za-z0-9._:-]{1,120}$/.test(d.idempotencyKey))) f('idempotencyKey', 'Required, 1 to 120 characters [A-Za-z0-9._:-].');
  const r = d.requester;
  if (!istObjekt(r)) f('requester', 'Required object.');
  else {
    ['title', 'firstName', 'lastName', 'email', 'phoneNumber'].forEach((k) => { if (!text(r[k], 1, 254)) f('requester.' + k, 'Required.'); });
    if (!istObjekt(r.address)) f('requester.address', 'Required object.');
    /* Die Homepage fragt immer als Junker Solution an (Absprache 11.12.2026), nie als Privatperson. */
    if (r.title !== 'company') f('requester.title', 'Must be company.');
    if (!text(r.companyName, 1, 180) || !/junker/i.test(r.companyName)) f('requester.companyName', 'Must be the contracted requester company.');
  }
  const p = d.property;
  if (!istObjekt(p)) f('property', 'Required object.');
  else ['type', 'streetName', 'streetNumber', 'postalCode', 'city', 'country'].forEach((k) => { if (!text(p[k], 1, 200)) f('property.' + k, 'Required.'); });
  const q = d.requestDetails;
  if (!istObjekt(q)) f('requestDetails', 'Required object.');
  else {
    if (!(Number.isInteger(q.constructionYear) && q.constructionYear >= 1800 && q.constructionYear <= 2100)) f('requestDetails.constructionYear', 'Integer 1800 to 2100.');
    if (!istObjekt(q.modernizations)) f('requestDetails.modernizations', 'Required object.');
    if (!istObjekt(q.renovation)) f('requestDetails.renovation', 'Required object.');
  }
  return e;
}

/**
 * Eine Anfrage bearbeiten. Ergebnis { status, body } fuer die Route. Wirft nicht.
 * opts (fuer den Pruefer): { jetztS, db, weiter(rumpfObjekt) }
 */
async function bearbeiten(req, opts) {
  opts = opts || {};
  const q = opts.db || db;
  const k = konfig();
  if (!k) return fehler(503, 'processing_failed', 'Service not configured.');
  const rumpf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const pfad = String(req.originalUrl || '').split('?')[0];
  const jetztS = opts.jetztS != null ? opts.jetztS : Math.floor(Date.now() / 1000);
  const kopf = {};
  Object.keys(req.headers || {}).forEach((h) => { kopf[h.toLowerCase()] = req.headers[h]; });

  const nein = pruefeUnterschrift(k, 'POST', pfad, kopf, rumpf, jetztS, req.ip);
  if (nein) { console.warn('[homepage-evalion] abgewiesen: ' + nein.warum + ' ip=' + ipNormal(req.ip)); return { status: nein.status, body: nein.body }; }

  let d;
  try { d = JSON.parse(rumpf.toString('utf8')); } catch (e) { return fehler(400, 'validation_failed', 'Body is not valid JSON.'); }
  const fe = pruefeInhalt(d);
  if (fe.length) return fehler(400, 'validation_failed', 'The request is invalid.', fe);

  if (!opts.weiter && !evalion.konfig()) return fehler(503, 'processing_failed', 'Partner credential not configured.');

  /* Stundenzaehlung vor dem Merken, damit eine abgewiesene Anfrage nicht mitzaehlt */
  const n = await q.query("SELECT COUNT(*)::int AS n FROM homepage_evalion_anfragen WHERE key_id = $1 AND created_at > NOW() - INTERVAL '1 hour'", [k.keyId]);
  if (((n.rows[0] || {}).n || 0) >= JE_STUNDE) return fehler(429, 'rate_limited', 'Too many requests, at most ' + JE_STUNDE + ' per hour.');

  const sigSha = evalion.sha256Hex(Buffer.from(String(kopf['x-evalion-signature']), 'utf8'));
  const neu = await q.query('INSERT INTO homepage_evalion_anfragen (key_id, signatur_sha, idempotency_key) VALUES ($1, $2, $3) ON CONFLICT (signatur_sha) DO NOTHING RETURNING id',
    [k.keyId, sigSha, d.idempotencyKey]);
  if (!neu.rows.length) {
    console.warn('[homepage-evalion] abgewiesen: wiederholt idem=' + d.idempotencyKey);
    return fehler(401, 'authentication_failed', 'Authentication failed.');
  }
  const zeile = neu.rows[0].id;

  const t0 = Date.now();
  const r = opts.weiter ? await opts.weiter(d) : await evalion.api.direkt(d);
  const ms = Date.now() - t0;
  let aus;
  if (!r || !r.status) aus = fehler(502, 'processing_failed', 'Partner not reachable.');
  else aus = { status: r.status, body: r.body };
  const nr = aus.body && aus.body.data && aus.body.data.evalionRequestNumber || null;
  /* v7450 · Marcel 11.12.2026: jede Anfrage durch unseren Kern. Gespeichert werden die Objektangaben ohne Personendaten,
     die Spanne des Partners und das Ergebnis des RND-Kerns (services/rndAbgleich.js). Ein Fehler hier aendert die Antwort nie. */
  let ein = null, erg = null, kern = null;
  try {
    const RA = opts.abgleich || require('./rndAbgleich');
    ein = RA.eingabenHomepage(d);
    erg = (aus.body && aus.body.data && aus.body.data.result) || null;
    kern = RA.kernAusPartner(d);
  } catch (e) { kern = { fehlt: 'Kern nicht rechenbar: ' + e.message }; }
  try {
    await q.query('UPDATE homepage_evalion_anfragen SET status = $2, evalion_nr = $3, dauer_ms = $4, eingaben = $5::jsonb, ergebnis = $6::jsonb, kern = $7::jsonb WHERE id = $1',
      [zeile, aus.status, nr, ms, ein ? JSON.stringify(ein) : null, erg ? JSON.stringify(erg) : null, kern ? JSON.stringify(kern) : null]);
  } catch (e) {
    try { await q.query('UPDATE homepage_evalion_anfragen SET status = $2, evalion_nr = $3, dauer_ms = $4 WHERE id = $1', [zeile, aus.status, nr, ms]); } catch (e2) {}
  }
  console.log('[homepage-evalion] idem=' + d.idempotencyKey + ' nr=' + (nr || '-') + ' status=' + aus.status + ' ms=' + ms);
  return aus;
}

module.exports = { PFAD, FENSTER_S, JE_STUNDE, konfig, pruefeUnterschrift, pruefeInhalt, bearbeiten };
