'use strict';
/* routes/homepageRnd.js · hp-rnd-1 (v7490, 11.12.2026)
   POST /api/v1/rechenkerne/rnd/homepage · Restnutzungsdauer fuer den Homepage-Server (Server zu Server).
   Steht in index.js VOR express.json und VOR /api/v1/rechenkerne: die Unterschrift haengt an den
   exakten Rohbytes, und die Route braucht keine DealPilot-Sitzung. Ablauf: services/homepageRnd.js. */
const express = require('express');
const rateLimit = require('express-rate-limit');
const dienst = require('../services/homepageRnd');

const router = express.Router();
/* je Adresse 600 Versuche in 15 Minuten, auch abgewiesene (Live-Rechnen mit Verzoegerung) */
router.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ status: 'error', code: 'rate_limited', message: 'Too many requests.' }) }));

router.post('/', express.raw({ type: () => true, limit: '64kb' }), async (req, res) => {
  try {
    const r = await dienst.bearbeiten(req);
    res.status(r.status).json(r.body);
  } catch (e) {
    console.error('[homepage-rnd] Fehler: ' + (e && e.message));
    res.status(500).json({ status: 'error', code: 'processing_failed', message: 'Processing failed.' });
  }
});
router.all('/', (req, res) => res.status(405).json({ status: 'error', code: 'validation_failed', message: 'Only POST.' }));

module.exports = router;
