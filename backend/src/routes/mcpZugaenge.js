'use strict';
/* routes/mcpZugaenge.js — v5860 · DealPilot für Claude: Zustimmung und „Verbundene Apps“
 *   GET    /api/v1/mcp-zugaenge/anfrage/:id            was verbunden werden soll (Client, Rückleitung, Konto)
 *   POST   /api/v1/mcp-zugaenge/anfrage/:id/erlauben   -> { weiter } (Rückleitung mit Code)
 *   POST   /api/v1/mcp-zugaenge/anfrage/:id/ablehnen   -> { weiter } (error=access_denied)
 *   GET    /api/v1/mcp-zugaenge                         verbundene Apps
 *   DELETE /api/v1/mcp-zugaenge/:id                     trennen (alle Token sofort ungültig)
 * Mit der Sitzung der App (JWT). Vorschau-Funktion 'mcp': solange gesperrt, gibt es keine Zustimmung und damit
 * keinen Token. Trennen ist ein Widerruf, kein Löschen von Daten. */
const express = require('express');
const { authenticate } = require('../middleware/auth');
const vorschau = require('../services/vorschau');
const zugang = require('../services/mcpZugang');

const router = express.Router();
router.use(authenticate);
router.use(vorschau.sperre('mcp'));

const DARF = [
  'deine Objekte, Kennzahlen, Scores, Portfolio, Steuerwerte und die Unterlagen-Ablage lesen',
  'Schnellchecks und Was-wäre-wenn rechnen (ohne zu speichern)',
  'PDFs erzeugen (Investment Case, Bankfassung, Marktbericht …)',
  'Objekte anlegen und Felder ändern, wenn du es in Claude bestätigst',
  'Marktberichte abrufen, die Kontingent kosten, nur nach deinem ausdrücklichen Ja',
  'nichts löschen'
];

router.get('/anfrage/:id', async function (req, res, next) {
  try {
    const a = await zugang.anfrageLesen(req.params.id);
    if (!a) return res.status(404).json({ error: 'Die Anmeldung ist abgelaufen oder schon erledigt. Bitte in Claude erneut „Verbinden“ wählen.' });
    let host = ''; try { host = new URL(a.redirect_uri).host; } catch (e) { host = ''; }
    res.set('Cache-Control', 'no-store');
    res.json({ client_name: a.client_name, rueckleitung: host, konto: { email: req.user.email, name: req.user.name },
      darf: DARF, gueltig_bis: a.expires_at });
  } catch (e) { next(e); }
});

router.post('/anfrage/:id/erlauben', async function (req, res, next) {
  try {
    const r = await zugang.erlauben(req.user.id, req.params.id);
    if (!r.ok) return res.status(r.status || 400).json({ error: r.fehler });
    res.json({ weiter: r.weiter });
  } catch (e) { next(e); }
});

router.post('/anfrage/:id/ablehnen', async function (req, res, next) {
  try {
    const r = await zugang.ablehnen(req.params.id);
    if (!r.ok) return res.status(r.status || 400).json({ error: r.fehler });
    res.json({ weiter: r.weiter });
  } catch (e) { next(e); }
});

router.get('/', async function (req, res, next) {
  try { res.set('Cache-Control', 'no-store'); res.json({ zugaenge: await zugang.liste(req.user.id) }); } catch (e) { next(e); }
});

router.delete('/:id', async function (req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ error: 'id fehlt' });
    const r = await zugang.trennen(req.user.id, id);
    if (!r.ok) return res.status(404).json({ error: 'Verbindung nicht gefunden' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
