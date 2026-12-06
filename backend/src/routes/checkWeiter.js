'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   checkWeiter.js · dc-weiter-1 (06.12.2026)
   Deal-Check und Haus-Check: „In DealPilot weiter rechnen“ mit Anmeldung in der Karte.

   Marcel 06.12.2026: „Kann man das so verbinden, dass wir die Anmeldung bzw. Registrierung von DealPilot direkt
   nach dem Ergebnis und Score in der Karte anzeigen können? … Soll auf der DealPilot-Seite und auf der
   Junker-Immobilien-Seite so funktionieren.“

   DER WEG. Die Karte (dealpilot.immo, auch im iframe auf junker-immobilien.io) registriert bzw. meldet an über
   die BESTEHENDEN Routen (/auth/register-with-verify, /auth/login, /auth/2fa/verify-login). Sie hält danach ein
   JWT im Speicher der Seite, die App liegt aber auf einer anderen Herkunft (app.dealpilot.immo) und kennt es nicht.
   Hier kommt die Übergabe:

     POST /auth/weiter-uebergabe  (Bearer)  { daten }  ->  { code, gueltig_bis }
       Legt die Eingaben des Checks (nur Zahlen, PLZ, Ort, Objektart, keine Anschrift, kein Name) serverseitig ab,
       gebunden an den angemeldeten Nutzer. Der Code ist 32 Zufallsbytes, gespeichert wird nur sein SHA-256,
       gültig 10 Minuten, genau einmal einlösbar.
     POST /auth/weiter-einloesen  { code }  ->  { token, user, daten, verifyDeadline }
       Die App (js/check-weiter-einloesen.js) löst den Code aus dem Fragment ein (#weiter=<code>, geht nie an einen
       Server als URL), bekommt ein frisches JWT für DENSELBEN Nutzer und die Eingaben. Danach legt
       js/dealcheck-uebernahme.js das Objekt über die kanonische Kette an (newObj, saveObj), kein zweiter Kern.

   In der URL steht nur der Code. Kein Cookie, kein Drittanbieter-Speicher: im iframe bleibt alles im Speicher der
   Seite, der Übergang in die App ist ein Link in einem neuen Tab.

   Bremse: der Router hängt unter /api/v1/auth, also hinter authLimiter (index.js, 20 je 15 Minuten), wie Login
   und Registrierung. Registrierung und Anmeldung selbst laufen unverändert über ihre Routen mit ihren Bremsen.
   ═══════════════════════════════════════════════════════════════════════ */
const express = require('express');
const crypto = require('crypto');
const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const jwtUtil = require('../utils/jwt');

const router = express.Router();

const GUELTIG_MIN = 10;
/* Dieselben Felder, die js/dealcheck-uebernahme.js annimmt (dort noch einmal mit Grenzen geprüft) */
const FELDER = ['kp', 'nkm', 'ze', 'ek', 'zins', 'nk', 'tilg', 'bind', 'wfl', 'bj', 'bwkj', 'plz', 'ort', 'art', 'modus'];
const ZEICHEN = /^[0-9A-Za-zÄÖÜäöüß .,\-()/]{0,60}$/;

function sauber(daten) {
  const aus = {};
  if (!daten || typeof daten !== 'object' || Array.isArray(daten)) return aus;
  for (const k of FELDER) {
    const v = daten[k];
    if (v == null || v === '') continue;
    const s = String(v).trim();
    if (!ZEICHEN.test(s)) continue;
    aus[k] = s;
  }
  if (aus.modus && aus.modus !== 'vermieten' && aus.modus !== 'selbst') delete aus.modus;
  return aus;
}
function hash(code) { return crypto.createHash('sha256').update(String(code)).digest('hex'); }

router.post('/weiter-uebergabe', authenticate, async (req, res) => {
  try {
    const userId = req.user && (req.user.userId || req.user.id);
    if (!userId) return res.status(401).json({ error: 'Nicht angemeldet.' });
    const daten = sauber(req.body && req.body.daten);
    if (!daten.kp) return res.status(400).json({ error: 'Es fehlen die Zahlen des Checks.' });
    const code = crypto.randomBytes(32).toString('base64url');
    /* Abgelaufene Übergaben räumen, bevor eine neue entsteht (sie tragen keine Anschrift, nur Zahlen) */
    await query("DELETE FROM check_weiter_uebergaben WHERE gueltig_bis < NOW() - INTERVAL '1 day'");
    const r = await query(
      `INSERT INTO check_weiter_uebergaben (code_hash, user_id, daten, gueltig_bis)
       VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::interval) RETURNING gueltig_bis`,
      [hash(code), userId, JSON.stringify(daten), String(GUELTIG_MIN)]);
    res.status(201).json({ code, gueltig_bis: r.rows[0].gueltig_bis });
  } catch (e) {
    console.error('[check-weiter] Übergabe:', e.message);
    res.status(500).json({ error: 'Die Übergabe ging gerade nicht. Bitte noch einmal.' });
  }
});

router.post('/weiter-einloesen', async (req, res) => {
  try {
    const code = req.body && typeof req.body.code === 'string' ? req.body.code : '';
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(code)) return res.status(400).json({ error: 'Der Link ist ungültig.' });
    /* Genau einmal: das UPDATE nimmt den Code nur, solange er offen und gültig ist (gleichzeitige Einlösung -> einer gewinnt) */
    const r = await query(
      `UPDATE check_weiter_uebergaben SET eingeloest_am = NOW()
        WHERE code_hash = $1 AND eingeloest_am IS NULL AND gueltig_bis > NOW()
        RETURNING user_id, daten`, [hash(code)]);
    if (!r.rowCount) return res.status(410).json({ error: 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte in DealPilot anmelden.' });
    const u = await query(
      'SELECT id, email, name, role, is_active, email_verified_at, created_at FROM users WHERE id = $1 AND deleted_at IS NULL',
      [r.rows[0].user_id]);
    const user = u.rows[0];
    if (!user || !user.is_active) return res.status(403).json({ error: 'Dieser Zugang ist nicht aktiv.' });
    let verifyDeadline = null;
    if (!user.email_verified_at) {
      const frist = require('../config').auth.verifyGnadenfristStunden;
      verifyDeadline = new Date(new Date(user.created_at).getTime() + frist * 3600 * 1000).toISOString();
    }
    const token = jwtUtil.sign({ userId: user.id, email: user.email, name: user.name, role: user.role });
    try { await require('../services/userService').stempleAnmeldung(user.id); } catch (e) { /* nicht kritisch */ }
    try {
      await require('../services/objectService').logAudit({ userId: user.id, action: 'check_weiter_einloesen',
        ipAddress: req.ip, userAgent: req.headers['user-agent'] });
    } catch (e) { /* nicht kritisch */ }
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, created_at: user.created_at },
      daten: sauber(r.rows[0].daten), verifyDeadline });
  } catch (e) {
    console.error('[check-weiter] Einlösen:', e.message);
    res.status(500).json({ error: 'Das ging gerade nicht. Bitte in DealPilot anmelden.' });
  }
});

module.exports = router;
module.exports._sauber = sauber;
