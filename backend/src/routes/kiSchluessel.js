'use strict';
/* v6220 · /api/v1/ki-schluessel - Einstellungen › KI-Anbieter (services/kiSchluessel.js)
 *
 *   GET    /           Stand: Anbieter, ••••1234, Status (nie der Schluessel selbst)
 *   POST   /testen     { anbieter, schluessel } pruefen ohne zu speichern; ohne schluessel: den gespeicherten
 *   PUT    /           { anbieter, schluessel } pruefen, dann verschluesselt speichern (ungueltig -> 422)
 *   DELETE /           entfernen; danach laeuft die KI wieder ueber DealPilot und das Kontingent
 *
 * Vorschau-Funktion ki_eigener_schluessel (vorschau-funktionen.json): bis v6370 nur Admin und Freigabeliste,
 * seit v6380 ki-frei-1 fuer alle angemeldeten Konten (Migration 151, vorschau_freigaben.fuer_alle, Marcel 07.12.2026).
 * Der Schluessel steht im Koerper und wird nie geloggt, nie zurueckgegeben und nie in eine Meldung kopiert.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const vorschau = require('../services/vorschau');
const ks = require('../services/kiSchluessel');

const router = express.Router();
router.use(authenticate);
router.use(vorschau.sperre('ki_eigener_schluessel'));

/* Pruefaufrufe gehen von UNSEREM Server zu OpenAI: begrenzt, damit niemand Schluessel durchprobiert */
const pruefBremse = rateLimit({
  windowMs: 10 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  keyGenerator: function (req) { return 'ks:' + req.user.id; },
  message: { error: 'Sehr viele Prüfungen in kurzer Zeit. Bitte in ein paar Minuten noch einmal versuchen.' }
});

function koerper(req) {
  const b = req.body || {};
  return { anbieter: typeof b.anbieter === 'string' ? b.anbieter : 'openai', schluessel: typeof b.schluessel === 'string' ? b.schluessel.trim() : '' };
}

router.get('/', async (req, res, next) => {
  try { res.json(await ks.anzeige(req.user.id)); } catch (e) { next(e); }
});

router.post('/testen', pruefBremse, async (req, res, next) => {
  try {
    const k = koerper(req);
    const t = k.schluessel ? await ks.testen(k.anbieter, k.schluessel) : await ks.gespeichertTesten(req.user.id);
    res.json({ ok: t.ok, status: t.status, text: t.text });
  } catch (e) { next(e); }
});

router.put('/', pruefBremse, async (req, res, next) => {
  try {
    const k = koerper(req);
    if (!ks.eingerichtet()) return res.status(503).json({ error: 'Der Speicher für eigene Schlüssel ist auf diesem Server noch nicht eingerichtet.', code: 'KI_SCHLUESSEL_SPEICHER' });
    const t = await ks.speichern(req.user.id, k.anbieter, k.schluessel);
    res.json({ ok: true, status: t.ok ? 'ok' : t.status, text: t.text, stand: await ks.anzeige(req.user.id) });
  } catch (e) {
    if (e && e.statusCode) return res.status(e.statusCode).json({ error: e.message, code: e.code });
    next(e);
  }
});

router.delete('/', async (req, res, next) => {
  try { await ks.entfernen(req.user.id); res.json({ ok: true, stand: await ks.anzeige(req.user.id) }); } catch (e) { next(e); }
});

module.exports = router;
