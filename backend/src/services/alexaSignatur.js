'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/alexaSignatur.js — v6010 · Prüfung der Amazon-Anfragesignatur für den Alexa-Skill
 *
 * Nach Amazon „Host a Custom Skill as a Web Service“, Abschnitt „Verify that the request was sent by Alexa“
 * (developer.amazon.com/en-US/docs/alexa/custom-skills/host-a-custom-skill-as-a-web-service.html, gelesen 03.12.2026):
 *   1. SignatureCertChainUrl normalisieren: https, Host s3.amazonaws.com, Pfad beginnt mit /echo.api/, Port leer oder 443
 *   2. Zertifikatskette laden (PEM), Blatt gültig (Not Before / Not After), SAN enthält echo-api.amazon.com,
 *      Kette bis zu einer vertrauenswürdigen Wurzel (Node tls.rootCertificates)
 *   3. Kopf Signature-256 (Base64) mit dem öffentlichen Schlüssel des Blatts gegen SHA-256 des ROHEN Rumpfs prüfen
 *      (der alte Kopf Signature mit SHA-1 ist abgekündigt und wird nicht genommen)
 *   4. request.timestamp höchstens 150 Sekunden von jetzt
 * Scheitert etwas: 400 (Vorgabe Amazon). Zertifikate im Speicher je Adresse, bis zum Ablauf, höchstens 24 Stunden.
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const tls = require('tls');

const SAN = 'echo-api.amazon.com';
const TOLERANZ_S = 150;

let _wurzeln = null;   /* X509Certificate[]; im Prüfer ersetzbar */
function wurzeln() {
  if (!_wurzeln) _wurzeln = tls.rootCertificates.map((p) => { try { return new crypto.X509Certificate(p); } catch (e) { return null; } }).filter(Boolean);
  return _wurzeln;
}
function _setzeWurzeln(pems) { _wurzeln = pems ? pems.map((p) => new crypto.X509Certificate(p)) : null; }

/* Zertifikat laden: im Betrieb über https, im Prüfer ersetzbar */
let _laden = async function (url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: 'error' });
  if (!r.ok) throw new Error('Zertifikat nicht ladbar: ' + r.status);
  const t = await r.text();
  if (t.length > 50000) throw new Error('Zertifikat zu groß');
  return t;
};
function _setzeLader(fn) { _laden = fn; }

/** Schritt 1: die Adresse. → normalisierte Adresse oder null */
function adresseOk(roh) {
  let u;
  try { u = new URL(String(roh || '')); } catch (e) { return null; }   /* URL entfernt Punktsegmente und kleinschreibt Schema und Host */
  if (u.protocol !== 'https:') return null;
  if (u.hostname !== 's3.amazonaws.com') return null;
  if (u.port && u.port !== '443') return null;
  const pfad = u.pathname.replace(/\/{2,}/g, '/');
  if (pfad.indexOf('/echo.api/') !== 0) return null;
  return 'https://s3.amazonaws.com' + pfad;
}

const _cache = new Map();   /* url -> { bis, kette } */
function _pemTeilen(t) {
  return (String(t).match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []);
}

/** Schritt 2: Kette laden und prüfen. → X509Certificate (Blatt) oder wirft */
async function kette(url, jetzt) {
  const t = jetzt || new Date();
  const c = _cache.get(url);
  if (c && c.bis > t.getTime()) return c.blatt;
  const pems = _pemTeilen(await _laden(url));
  if (!pems.length) throw new Error('keine Zertifikate');
  const certs = pems.map((p) => new crypto.X509Certificate(p));
  const blatt = certs[0];
  if (new Date(blatt.validFrom) > t || new Date(blatt.validTo) < t) throw new Error('Zertifikat abgelaufen oder noch nicht gültig');
  const san = String(blatt.subjectAltName || '').split(',').map((s) => s.trim());
  if (san.indexOf('DNS:' + SAN) < 0) throw new Error('SAN ' + SAN + ' fehlt');
  for (let i = 0; i < certs.length - 1; i++) {
    const a = certs[i], b = certs[i + 1];
    if (new Date(b.validFrom) > t || new Date(b.validTo) < t) throw new Error('Zwischenzertifikat abgelaufen');
    if (!a.checkIssued(b) || !a.verify(b.publicKey)) throw new Error('Kette unterbrochen');
  }
  const letztes = certs[certs.length - 1];
  const fp = letztes.fingerprint256;
  const vertraut = wurzeln().some((w) => w.fingerprint256 === fp || (letztes.checkIssued(w) && letztes.verify(w.publicKey)));
  if (!vertraut) throw new Error('keine vertrauenswürdige Wurzel');
  _cache.set(url, { bis: Math.min(new Date(blatt.validTo).getTime(), t.getTime() + 24 * 3600 * 1000), blatt: blatt });
  if (_cache.size > 50) _cache.clear();
  return blatt;
}

/**
 * Ganze Prüfung. headers: Kleinbuchstaben-Köpfe (Express req.headers), roh: Buffer des Rumpfs.
 * → { ok: true, anfrage } | { ok: false, grund }
 */
async function pruefen(headers, roh, opt) {
  opt = opt || {};
  const jetzt = opt.jetzt || new Date();
  const url = adresseOk(headers['signaturecertchainurl']);
  if (!url) return { ok: false, grund: 'SignatureCertChainUrl ungültig' };
  const sig = String(headers['signature-256'] || '');
  if (!sig) return { ok: false, grund: 'Signature-256 fehlt' };
  let blatt;
  try { blatt = await kette(url, jetzt); } catch (e) { return { ok: false, grund: 'Zertifikat: ' + e.message }; }
  let echt = false;
  try { echt = crypto.verify('sha256', Buffer.isBuffer(roh) ? roh : Buffer.from(String(roh || '')), blatt.publicKey, Buffer.from(sig, 'base64')); } catch (e) { echt = false; }
  if (!echt) return { ok: false, grund: 'Signatur passt nicht' };
  let a;
  try { a = JSON.parse((Buffer.isBuffer(roh) ? roh : Buffer.from(String(roh))).toString('utf8')); } catch (e) { return { ok: false, grund: 'kein JSON' }; }
  const ts = Date.parse(a && a.request && a.request.timestamp);
  if (!Number.isFinite(ts) || Math.abs(jetzt.getTime() - ts) > TOLERANZ_S * 1000) return { ok: false, grund: 'Zeitstempel außerhalb 150 Sekunden' };
  return { ok: true, anfrage: a };
}

module.exports = { pruefen, adresseOk, kette, SAN, TOLERANZ_S, _setzeWurzeln, _setzeLader, _cacheLeeren: () => _cache.clear() };
