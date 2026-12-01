'use strict';
/*
 * v5630 · Einwilligung in E-Mails mit Neuigkeiten und Angeboten (Newsletter).
 *
 * Marcel 01.12.2026: „bei der Registrierung so machen, dass die Kunden
 * bestätigen, dass man diese Mails bekommt … und im Admin was rausschicken
 * mit Black Week und dem Code“.
 *
 * Eine Stelle für alles, was die Einwilligung ändert:
 *   setzen()       Registrierung, Einstellungen, Abmeldelink. Schreibt
 *                  users.newsletter_consent(_at) UND consent_log (Art 'newsletter',
 *                  kontext { an, quelle, text }), damit der Nachweis nach
 *                  Art. 7 Abs. 1 DSGVO den Wortlaut trägt.
 *   bestaetigt()   Double-Opt-in: beim Klick auf den Bestätigungslink.
 *   abmeldeUrl()   signierter Link je Nutzer (HMAC über JWT_SECRET), ohne Anmeldung.
 *
 * Empfänger einer Newsletter-Mail sind NUR Nutzer mit newsletter_consent UND
 * bestätigter Adresse (email_verified_at) – siehe broadcastService._whereFor.
 *
 * Hintergrund: Das Häkchen stand seit v428 im Registrierungsfenster
 * (register-easter-egg.js, #dp-reg-newsletter) und wurde mitgeschickt, aber
 * RegisterSchema in registerWithVerify.js kannte das Feld nicht – zod warf es
 * still weg. Deshalb stand die Einwilligung bei allen Konten auf false.
 */
const crypto = require('crypto');
const { query } = require('../db/pool');
const consent = require('./consentService');

const VERSION = '2026-12-01';
const TEXT = 'Ja, ich möchte Neuigkeiten, Tipps und Angebote von DealPilot per E-Mail erhalten. '
  + 'Abmelden geht jederzeit mit einem Klick.';

function _secret() {
  const c = require('../config');
  return (c.auth && c.auth.jwtSecret) || process.env.JWT_SECRET || 'dev';
}

function signatur(userId) {
  return crypto.createHmac('sha256', _secret())
    .update('newsletter-abmelden:' + String(userId))
    .digest('base64url').slice(0, 32);
}

function pruefeSignatur(userId, sig) {
  if (!userId || !sig) return false;
  const soll = Buffer.from(signatur(userId));
  const ist = Buffer.from(String(sig));
  return soll.length === ist.length && crypto.timingSafeEqual(soll, ist);
}

function basisUrl() {
  return (process.env.APP_URL || process.env.FRONTEND_BASE_URL || 'https://dealpilot.junker-immobilien.io').replace(/\/+$/, '');
}

function abmeldeUrl(userId) {
  return basisUrl() + '/api/v1/public/newsletter/abmelden?u=' + encodeURIComponent(userId) + '&t=' + signatur(userId);
}

/* an: true|false · quelle: 'registrierung' | 'einstellungen' | 'abmeldelink' | 'list_unsubscribe' */
async function setzen({ userId, an, quelle, userAgent }) {
  if (!userId) throw new Error('userId fehlt');
  const wert = an === true;
  await query(
    `UPDATE users SET newsletter_consent = $2, newsletter_consent_at = CASE WHEN $2 THEN NOW() ELSE NULL END
      WHERE id = $1`, [userId, wert]);
  await consent.protokollieren({
    userId, art: 'newsletter', version: VERSION, userAgent,
    kontext: { an: wert, quelle: quelle || 'unbekannt', text: wert ? TEXT : null }
  });
  return { an: wert };
}

/* Double-Opt-in: Bestätigungslink geklickt, Einwilligung lag vor. */
async function bestaetigt({ userId, userAgent }) {
  const r = await query('SELECT newsletter_consent FROM users WHERE id = $1', [userId]);
  if (!r.rows[0] || !r.rows[0].newsletter_consent) return false;
  await consent.protokollieren({
    userId, art: 'newsletter', version: VERSION, userAgent,
    kontext: { an: true, quelle: 'double_opt_in', text: TEXT }
  });
  return true;
}

async function stand(userId) {
  const r = await query(
    'SELECT newsletter_consent, newsletter_consent_at, email_verified_at FROM users WHERE id = $1', [userId]);
  const u = r.rows[0] || {};
  return { an: !!u.newsletter_consent, seit: u.newsletter_consent_at || null,
    adresse_bestaetigt: !!u.email_verified_at, text: TEXT, version: VERSION };
}

module.exports = { VERSION, TEXT, signatur, pruefeSignatur, abmeldeUrl, setzen, bestaetigt, stand };
