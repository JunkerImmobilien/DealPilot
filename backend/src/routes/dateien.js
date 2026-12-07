'use strict';
/* routes/dateien.js — v3162 · Unterlagen-Ablage (services/dateiAblage.js)
 *
 *   GET    /dateien/speicher             belegt / Grenze / Plan
 *   GET    /dateien?objekt=<id>|ohne     Liste (Ordner, Name, Größe …), ohne Inhalt
 *   POST   /dateien                      hochladen (multipart: datei, objekt, ordner, quelle)
 *   GET    /dateien/:id                  herunterladen (entschlüsselt)
 *   PATCH  /dateien/:id                  { ordner, name, objekt } verschieben/umbenennen
 *   DELETE /dateien/:id                  löschen (auch vom Laufwerk)
 *   DELETE /dateien?objekt=<id>&jahr=J   v4860 · alle Dateien eines Jahres im Objekt löschen
 *                    &ordner=O           v4910 · oder eines Ordners (auch kombiniert)
 *
 * Auch mit API-Schlüssel nutzbar (Rechte read/write/delete wie die übrigen Aufrufe). */
const express = require('express');
const multer = require('multer');
const ablage = require('../services/dateiAblage');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: ablage.MAX_DATEI, files: 1, fields: 10 } }).single('datei');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.get('/speicher', async (req, res, next) => {
  try { res.json(await ablage.stand(req.user.id)); } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try {
    const o = req.query.objekt;
    const obj = o === 'ohne' ? null : (o && UUID.test(String(o)) ? String(o) : undefined);
    const liste = await ablage.liste(req.user.id, obj);
    res.json({ anzahl: liste.length, dateien: liste.map((d) => Object.assign({}, d, { download: '/api/v1/dateien/' + d.id })) });
  } catch (e) { next(e); }
});

router.post('/', (req, res, next) => {
  upload(req, res, async (err) => {
    if (err) return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Datei größer als 20 MB.' : err.message });
    try {
      if (!req.file) return res.status(400).json({ error: 'Keine Datei (Feld „datei“).' });
      const b = req.body || {};
      const objekt = b.objekt && UUID.test(String(b.objekt)) ? String(b.objekt) : null;
      let meta = {};
      try { meta = b.meta ? JSON.parse(String(b.meta)) : {}; } catch (e) { meta = {}; }
      /* der Dateiname kommt bei multer als latin1 - für Umlaute zurück nach UTF-8 */
      let name = b.name || req.file.originalname || 'Datei';
      try { if (!b.name) name = Buffer.from(req.file.originalname, 'latin1').toString('utf8'); } catch (e) {}
      const z = await ablage.ablegen(req.user.id, { puffer: req.file.buffer, name, mime: req.file.mimetype, objectId: objekt,
        ordner: b.ordner || '', quelle: b.quelle || (req.apiKey ? 'api' : 'upload'), meta });
      res.status(z.doppelt ? 200 : 201).json(Object.assign({}, z, { download: '/api/v1/dateien/' + z.id }));
    } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message });
      next(e);
    }
  });
});

/* v4860 · ein ganzes Jahr löschen (Objekt Pflicht, damit nie versehentlich alle Objekte getroffen werden) */
router.delete('/', async (req, res, next) => {
  try {
    const o = String(req.query.objekt || ''), jq = req.query.jahr, oq = req.query.ordner;
    const j = jq != null && jq !== '' ? Number(jq) : null;
    /* v4910 · Ordner und/oder Jahr; das Objekt bleibt Pflicht */
    if (!UUID.test(o) || ((j == null || !(j >= 1900 && j <= 2200)) && !oq)) return res.status(400).json({ error: 'objekt und jahr oder ordner nötig' });
    const n = await ablage.loeschenGruppe(req.user.id, o, { jahr: j, ordner: oq });
    res.json({ geloescht: n });
  } catch (e) { next(e); }
});

/* ── v6340 · Ordner der Konto-Ablage (Einstellungen › Dokumente, services/ablageOrdner.js) ──
 *   GET    /dateien/ordner                      eigene Ordner + Ordner mit Dateien
 *   POST   /dateien/ordner          { pfad }    anlegen (mit Elternordnern)
 *   PATCH  /dateien/ordner          { von, nach }  umbenennen/verschieben (Teilbaum, Dateien aller Objekte)
 *   DELETE /dateien/ordner?pfad=P[&mitDateien=1]  leer: weg · mit Dateien: 409 + Liste, erst mit mitDateien gelöscht
 * ── v6340 · KI-Vorschlag (services/ablageVorschlag.js): schwärzen, dann KI, NICHTS wird verschoben ──
 *   POST   /dateien/:id/vorschlag               Vorschlag erzeugen (steht danach in meta.vorschlag)
 *   DELETE /dateien/:id/vorschlag               Vorschlag verwerfen
 *   POST   /dateien/:id/vorschlag/annehmen { ordner, objekt, art }  erst das verschiebt (Werte des Nutzers) */
const ordnerDienst = require('../services/ablageOrdner');
const vorschlagDienst = require('../services/ablageVorschlag');
/* v6470 · objekt: fehlt = alle Objekte (alter Aufruf), 'ohne' = Allgemein, UUID = dieses Objekt */
function objektAus(v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (v === 'ohne') return null;
  if (UUID.test(String(v))) return String(v);
  const e = new Error('objekt muss eine Objekt-ID oder „ohne“ sein.'); e.status = 400; throw e;
}
router.get('/ordner', async (req, res, next) => {
  try { res.json(await ordnerDienst.liste(req.user.id)); } catch (e) { next(e); }
});
router.post('/ordner', async (req, res, next) => {
  try { const b = req.body || {}; res.status(201).json(await ordnerDienst.anlegen(req.user.id, b.pfad, objektAus(b.objekt) || null)); }
  catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});
router.patch('/ordner', async (req, res, next) => {
  try { const b = req.body || {}; res.json(await ordnerDienst.umbenennen(req.user.id, b.von, b.nach, objektAus(b.objekt))); }
  catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});
router.delete('/ordner', async (req, res, next) => {
  try {
    const r = await ordnerDienst.loeschen(req.user.id, req.query.pfad, { mitDateien: String(req.query.mitDateien || '') === '1', objekt: objektAus(req.query.objekt) });
    if (!r.geloescht) return res.status(409).json(Object.assign({ error: 'Im Ordner liegen noch Dateien.' }, r));
    res.json(r);
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});
router.post('/:id/vorschlag', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    /* wie routes/ai.js _kiPruefung: hat der Partner die KI ausgeschaltet, nur Regeln */
    let ki = true;
    try { const pk = await require('../services/partnerKunden').kiErlaubt(req.user.id); if (pk && pk.ok === false) ki = false; } catch (e) { /* frei */ }
    const r = await vorschlagDienst.vorschlag(req.user.id, req.params.id, { ki });
    if (!r) return res.status(404).json({ error: 'Datei nicht gefunden' });
    res.json({ vorschlag: r.vorschlag });
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});
router.delete('/:id/vorschlag', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    if (!(await vorschlagDienst.verwerfen(req.user.id, req.params.id))) return res.status(404).json({ error: 'Datei nicht gefunden' });
    res.json({ verworfen: true });
  } catch (e) { next(e); }
});
router.post('/:id/vorschlag/annehmen', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    const b = req.body || {};
    const w = { ordner: b.ordner, art: b.art };
    if (b.objekt !== undefined) w.objekt = b.objekt && UUID.test(String(b.objekt)) ? String(b.objekt) : null;
    const z = await vorschlagDienst.annehmen(req.user.id, req.params.id, w);
    if (!z) return res.status(404).json({ error: 'Datei nicht gefunden' });
    res.json(z);
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    const d = await ablage.holen(req.user.id, req.params.id);
    if (!d) return res.status(404).json({ error: 'Datei nicht gefunden' });
    res.setHeader('Content-Type', d.zeile.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename*=UTF-8\'\'' + encodeURIComponent(d.zeile.name));
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(d.puffer);
  } catch (e) { next(e); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    const b = req.body || {};
    const opts = {};
    if (b.ordner !== undefined) opts.ordner = b.ordner;
    if (b.name !== undefined) opts.name = b.name;
    if (b.objekt !== undefined) opts.objectId = b.objekt && UUID.test(String(b.objekt)) ? String(b.objekt) : null;
    const z = await ablage.aendern(req.user.id, req.params.id, opts);
    if (!z) return res.status(404).json({ error: 'Datei nicht gefunden oder nichts geändert' });
    res.json(z);
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!UUID.test(req.params.id)) return res.status(400).json({ error: 'Ungültige Kennung' });
    const ok = await ablage.loeschen(req.user.id, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Datei nicht gefunden' });
    res.json({ geloescht: true });
  } catch (e) { next(e); }
});

module.exports = router;
