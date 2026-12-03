'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * routes/alexa.js — v6010 · Endpunkt des Alexa-Skills „DealPilot“
 *
 *   POST /api/v1/alexa   Anfrage von Amazon (Custom Skill). In der Alexa-Konsole als HTTPS-Endpunkt eingetragen
 *                        (https://app.dealpilot.immo/api/v1/alexa, Zertifikat „Wildcard/Unterdomäne einer Domain mit
 *                        Zertifikat einer vertrauenswürdigen Stelle“).
 *
 * Reihenfolge: ALEXA_SKILL_ID gesetzt (sonst 503) → Signatur, Zertifikat und Zeitstempel (services/alexaSignatur.js,
 * sonst 400 wie von Amazon verlangt) → Skill-ID der Anfrage gleich ALEXA_SKILL_ID (sonst 400) → services/alexaSkill.js.
 * Montiert in index.js VOR cors() und express.json(): signiert ist der ROHE Rumpf.
 * Anleitung: Dateien/Alexa/ANLEITUNG.md.
 * ═══════════════════════════════════════════════════════════════════════════ */
const express = require('express');

const router = express.Router();
const _dep = {
  pruefen: (h, roh) => require('../services/alexaSignatur').pruefen(h, roh),
  bearbeiten: (a, o) => require('../services/alexaSkill').bearbeiten(a, o)
};
function _setze(x) { Object.assign(_dep, x || {}); }

/* 600 Anfragen je Minute für den ganzen Skill (alles kommt von Amazon), gegen Fluten mit ungültigen Signaturen */
let _fenster = { ts: 0, n: 0 };
function rateOk() { const j = Date.now(); if (j - _fenster.ts > 60000) _fenster = { ts: j, n: 0 }; return ++_fenster.n <= 600; }

async function bearbeiten(req, res) {
  res.set('Cache-Control', 'no-store');
  const skillId = String(process.env.ALEXA_SKILL_ID || '').trim();
  if (!skillId) return res.status(503).json({ error: 'nicht_eingerichtet' });
  if (!rateOk()) return res.status(429).json({ error: 'zu_viele' });
  const roh = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const p = await _dep.pruefen(req.headers || {}, roh);
  if (!p.ok) return res.status(400).json({ error: 'ungueltige_anfrage' });
  const a = p.anfrage;
  const ist = (a.context && a.context.System && a.context.System.application && a.context.System.application.applicationId)
    || (a.session && a.session.application && a.session.application.applicationId) || '';
  if (ist !== skillId) return res.status(400).json({ error: 'ungueltige_anfrage' });
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const r = await _dep.bearbeiten(a, { basis: 'https://' + host });
  res.set('Content-Type', 'application/json;charset=UTF-8');
  res.send(JSON.stringify(r));
}

router.post('/api/v1/alexa', express.raw({ type: () => true, limit: '256kb' }), function (req, res) {
  bearbeiten(req, res).catch(() => {
    if (!res.headersSent) res.status(200).json({ version: '1.0', response: { outputSpeech: { type: 'PlainText', text: 'Das hat gerade nicht geklappt. Bitte versuch es gleich noch einmal.' }, shouldEndSession: true } });
  });
});
router.all('/api/v1/alexa', function (req, res) { res.set('Allow', 'POST').status(405).json({ error: 'Nur POST.' }); });

module.exports = router;
module.exports.bearbeiten = bearbeiten;
module.exports._setze = _setze;
