'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * routes/hubMcp.js — v6010 · Hub → DealPilot: der Hub-Assistent (Siri, Telegram, WhatsApp) nutzt DealPilot-Werkzeuge
 *
 * Marcel 03.12.2026 „ja mach das alles fertig“. Vertrag: Dateien/Makler-Hub/Hub-nach-DealPilot.md.
 *
 *   POST /api/v1/hub/mcp   Rumpf { dealpilotUserId, method: 'tools/list'|'tools/call', params }
 *     X-DP-Zeit (Unix-Sekunden), X-DP-Signatur = hex(HMAC-SHA256(DP_HUB_SECRET, `${zeit}.${rohRumpf}`)), ±300 s
 *     503 ohne DP_HUB_SECRET · 401 Signatur · 400 kaputt · 404 keine aktive Hub-Verknüpfung · 403 Konto/Vorschau · 429
 *
 * Montiert in index.js VOR cors() und express.json(): signiert wird der ROHE Rumpf, er muss unverändert ankommen.
 * Werkzeugliste, Rechte und Ausführung: services/mcpKanal.js (dieselben wie /mcp, keine hub_-Werkzeuge).
 * Eigenes Secret (nicht HUB_MCP_SECRET, das signiert die Gegenrichtung). Es wird nur zum Prüfen gelesen, nie ausgegeben.
 * ═══════════════════════════════════════════════════════════════════════════ */
const express = require('express');
const crypto = require('crypto');

const router = express.Router();
const FENSTER_S = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* Abhängigkeiten, im Prüfer ersetzbar (tools/hub-dp-pruefen.mjs) */
const _dep = {
  konto: (id) => require('../services/mcpKanal').hubKonto(id),
  vorschau: (u) => require('../services/vorschau').darf(u, 'mcp'),
  ausfuehren: (k, m, p) => require('../services/mcpKanal').fuehreAus(k, m, p)
};
function _setze(x) { Object.assign(_dep, x || {}); }

function signatur(secret, zeit, roh) { return crypto.createHmac('sha256', secret).update(String(zeit) + '.').update(roh).digest('hex'); }

/** Kopf prüfen. → true | 'signatur' */
function signaturOk(secret, zeitKopf, sigKopf, roh, jetztS) {
  const zeit = String(zeitKopf || '');
  if (!/^\d{9,11}$/.test(zeit)) return false;
  const jetzt = jetztS != null ? jetztS : Math.floor(Date.now() / 1000);
  if (Math.abs(jetzt - Number(zeit)) > FENSTER_S) return false;
  const soll = Buffer.from(signatur(secret, zeit, roh), 'hex');
  const ist = /^[0-9a-f]{64}$/i.test(String(sigKopf || '')) ? Buffer.from(String(sigKopf), 'hex') : Buffer.alloc(0);
  return ist.length === soll.length && crypto.timingSafeEqual(ist, soll);
}

/* 120 Aufrufe je Minute und Konto (im Speicher) */
const _takt = new Map();
function rateOk(uid) {
  const j = Date.now();
  let e = _takt.get(uid);
  if (!e || j - e.ts > 60000) { e = { n: 0, ts: j }; _takt.set(uid, e); }
  if (_takt.size > 5000) { for (const [k, v] of _takt) if (j - v.ts > 60000) _takt.delete(k); }
  return ++e.n <= 120;
}

function basis(req) {
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  return (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? req.protocol : 'https') + '://' + host;
}

async function bearbeiten(req, res) {
  res.set('Cache-Control', 'no-store');
  const secret = process.env.DP_HUB_SECRET || '';
  if (!secret) return res.status(503).json({ error: 'nicht_eingerichtet' });
  const roh = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : '');
  if (!signaturOk(secret, req.get('x-dp-zeit'), req.get('x-dp-signatur'), roh)) return res.status(401).json({ error: 'signatur' });
  let b;
  try { b = JSON.parse(roh.toString('utf8')); } catch (e) { return res.status(400).json({ error: 'Rumpf ist kein JSON' }); }
  if (!b || typeof b !== 'object') return res.status(400).json({ error: 'Rumpf ist kein Objekt' });
  if (b.method !== 'tools/list' && b.method !== 'tools/call') return res.status(400).json({ error: 'method muss tools/list oder tools/call sein' });
  const uid = String(b.dealpilotUserId || '');
  if (!uid) return res.status(400).json({ error: 'dealpilotUserId fehlt' });
  if (b.method === 'tools/call' && !(b.params && typeof b.params.name === 'string' && b.params.name)) return res.status(400).json({ error: 'params.name fehlt' });
  if (!UUID.test(uid)) return res.status(404).json({ error: 'nicht_verknuepft' });
  const k = await _dep.konto(uid);
  if (!k) return res.status(404).json({ error: 'nicht_verknuepft' });
  if (!k.aktiv) return res.status(403).json({ error: 'Dieses DealPilot-Konto ist nicht aktiv oder die E-Mail-Adresse ist nicht bestätigt.', code: 'konto' });
  if (!(await _dep.vorschau({ id: k.userId, role: k.role }))) return res.status(403).json({ error: 'Für dieses Konto noch nicht freigeschaltet.', code: 'vorschau' });
  if (!rateOk(k.userId)) return res.status(429).json({ error: 'zu_viele' });
  const r = await _dep.ausfuehren({ userId: k.userId, role: k.role, quelle: 'hub', dokumenteLesen: k.unterlagenLesen === true,
    basis: basis(req), mitHub: false }, b.method, b.params || {});
  res.json(r);
}

/* v6080 · akquise_expose nimmt eine Datei als Base64 bis 20 MB (Rumpf bis 30 MB). Der Rumpf wird gelesen, BEVOR die Signatur
   geprüft werden kann (sie gilt dem rohen Rumpf). Deshalb bekommt den großen Rahmen nur eine Anfrage mit gültig geformten Köpfen
   im Zeitfenster und eingerichtetem Secret, alle anderen bleiben bei 1 MB. Die Signatur selbst prüft bearbeiten() wie bisher. */
const ROH_KLEIN = express.raw({ type: () => true, limit: '1mb' }), ROH_GROSS = express.raw({ type: () => true, limit: '30mb' });
function rumpfLesen(req, res, next) {
  const zeit = String(req.get('x-dp-zeit') || ''), sig = String(req.get('x-dp-signatur') || '');
  const passt = !!process.env.DP_HUB_SECRET && /^\d{9,11}$/.test(zeit) && Math.abs(Math.floor(Date.now() / 1000) - Number(zeit)) <= FENSTER_S && /^[0-9a-f]{64}$/i.test(sig);
  return (passt ? ROH_GROSS : ROH_KLEIN)(req, res, next);
}
router.post('/api/v1/hub/mcp', rumpfLesen, function (req, res) {
  bearbeiten(req, res).catch(() => { if (!res.headersSent) res.status(500).json({ error: 'interner_fehler' }); });
});
router.all('/api/v1/hub/mcp', function (req, res) { res.set('Allow', 'POST').status(405).json({ error: 'Nur POST.' }); });

module.exports = router;
module.exports.signatur = signatur;
module.exports.signaturOk = signaturOk;
module.exports.bearbeiten = bearbeiten;
module.exports._setze = _setze;
module.exports._taktLeeren = () => _takt.clear();
module.exports.rumpfLesen = rumpfLesen;
