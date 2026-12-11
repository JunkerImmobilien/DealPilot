'use strict';
/* routes/homepageEvalion.js · hp-evalion-1 (11.12.2026)
   POST /api/v1/remaining-useful-life/initial-assessment-requests (Homepage -> DealPilot -> Partner).
   Steht in index.js VOR express.json: die Unterschrift haengt an den exakten Rohbytes.
   Keine Sitzung, kein API-Schluessel von DealPilot: Schutz und Ablauf in services/homepageEvalion.js. */
const express = require('express');
const rateLimit = require('express-rate-limit');
const dienst = require('../services/homepageEvalion');

const router = express.Router();
/* je Adresse 60 Versuche in 15 Minuten, auch abgewiesene (gegen Durchprobieren) */
router.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ status: 'error', code: 'rate_limited', message: 'Too many requests.' }) }));

router.post('/', express.raw({ type: () => true, limit: '64kb' }), async (req, res) => {
  try {
    const r = await dienst.bearbeiten(req);
    res.status(r.status).json(r.body);
  } catch (e) {
    console.error('[homepage-evalion] Fehler: ' + (e && e.message));
    res.status(500).json({ status: 'error', code: 'processing_failed', message: 'Processing failed.' });
  }
});
router.all('/', (req, res) => res.status(405).json({ status: 'error', code: 'validation_failed', message: 'Only POST.' }));

module.exports = router;
