'use strict';
/* routes/adminGutachtenAuftraege.js — v3590, v7040
   Admin › Gutachtenaufträge: jeder RND-Gutachtenauftrag, den ein Kunde in DealPilot ueber
   Junker Immobilien an gutachten.org gegeben hat (Tabelle gutachten_auftraege, Migration 110).
   Kundendaten liegen dort nur, weil der Kunde der Uebermittlung zugestimmt hat.

   v7040 (rnd-gutachten-1, Marcel 08.12.2026: fertige Gutachten sind der Massstab fuer den RND-Kern):
   GET  /abgleich              Kachel „Kern gegen Gutachten“: n, Mittel, Median (nur Zahlen, services/rndAbgleich.js)
   POST /:id/partnerstand      Stand beim Partner lesen (GET, customerStatus z. B. appraisalSent) und merken
                               v7090 · dazu den Zahlungsstand (offen / bezahlt mit Datum des ersten Abrufs / auf Rechnung)
   POST /:id/gutachten         Eckdaten des fertigen Gutachtens eintragen { rnd_jahre, gnd_jahre, mod_punkte, stichtag,
                               baujahr, verfahren } — nur Zahlen. DealPilot misst dabei den Kern (Objektstand) und den Kern
                               mit den Eckdaten des Gutachtens. Der Kern selbst wird NIE geaendert.
   Die Partner-API liefert das Ergebnis eines Gutachtens nicht (gemessen 08.12.2026, siehe rndAbgleich.js). */
const express = require('express');
const { query } = require('../db/pool');
const { requireAdmin } = require('../middleware/adminAuth');
const RA = require('../services/rndAbgleich');

const router = express.Router();
router.use(requireAdmin);

async function protokoll(req, aktion, zielId, payload) {
  try {
    await query('INSERT INTO admin_audit_log (admin_user_id, admin_email, action, target_type, target_id, payload, ip, user_agent, success) '
      + 'VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,true)',
      [(req.adminUser && req.adminUser.id) || null, (req.adminUser && req.adminUser.email) || null, aktion, 'gutachten_auftrag', String(zielId),
       JSON.stringify(payload || {}), req.ip || null, String(req.headers['user-agent'] || '').slice(0, 300)]);
  } catch (e) { /* Protokollfehler bricht nichts */ }
}

router.get('/', async (req, res, next) => {
  try {
    const r = await query('SELECT a.id, a.created_at, a.beauftragt_at, a.status, a.umgebung, a.objekt_text, a.request_number, a.kunde, a.auswahl, '
      + 'a.preis, a.endpreis, a.benachrichtigung, u.email AS konto, '
      + "g.ergebnis->'gutachten' AS gutachten, g.ergebnis->'partner_stand' AS partner_stand, g.ergebnis->'zahlung' AS zahlung, (g.kern->>'final_rnd')::numeric AS kern_rnd, "
      + "(g.kern->'mit_gutachten_eckdaten'->>'final_rnd')::numeric AS kern_rnd_eckdaten "
      + 'FROM gutachten_auftraege a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN gutachter_anfragen g ON g.request_id = a.request_id '
      + 'ORDER BY a.created_at DESC LIMIT 300');
    res.json({ auftraege: r.rows });
  } catch (e) { next(e); }
});

router.get('/abgleich', async (req, res, next) => {
  try {
    const r = await query(RA.SQL_FAELLE);
    const roh = (r.rows[0] && Object.values(r.rows[0])[0]) || [];
    res.json(RA.kachel(RA.faelleBauen(roh)));
  } catch (e) { next(e); }
});

async function auftragMitAnfrage(id) {
  if (!/^\d+$/.test(String(id))) return null;
  const r = await query('SELECT a.id, a.user_id, a.objekt_id, a.request_id, a.request_number, g.id AS anfrage_id, g.formular, g.kern '
    + 'FROM gutachten_auftraege a JOIN gutachter_anfragen g ON g.request_id = a.request_id WHERE a.id = $1', [id]);
  return r.rows[0] || null;
}

router.post('/:id/partnerstand', async (req, res, next) => {
  try {
    const z = await auftragMitAnfrage(req.params.id);
    if (!z) return res.status(404).json({ error: 'Auftrag oder Anfrage nicht gefunden' });
    const ev = require('../services/evalionClient');
    const r = await ev.api.lesen(z.request_id);
    if (!r.ok) return res.status(502).json(ev.fehlerText(r));
    const d = (r.body && r.body.data) || {};
    const stand = { status: d.status || null, customer_status: d.customerStatus || null, gelesen_am: new Date().toISOString() };
    await query("UPDATE gutachter_anfragen SET ergebnis = COALESCE(ergebnis, '{}'::jsonb) || jsonb_build_object('partner_stand', $2::jsonb), "
      + 'status = COALESCE($3, status), updated_at = NOW() WHERE id = $1', [z.anfrage_id, JSON.stringify(stand), d.status || null]);
    /* v7090 · derselbe Zahlungsstand wie beim Abruf des Kunden (services/gutachtenAuftrag.js zahlungMerken) */
    const zahlung = await require('../services/gutachtenAuftrag').zahlungMerken(query, z.request_id, d);
    res.json({ partner_stand: stand, zahlung });
  } catch (e) { next(e); }
});

router.post('/:id/gutachten', async (req, res, next) => {
  try {
    const z = await auftragMitAnfrage(req.params.id);
    if (!z) return res.status(404).json({ error: 'Auftrag oder Anfrage nicht gefunden' });
    if (z.formular !== 'remaining-useful-life') return res.status(400).json({ error: 'Nur für beauftragte Gutachten.' });
    const p = RA.werteGutachten(req.body || {});
    if (p.fehler) return res.status(400).json({ error: 'Bitte die Eckdaten prüfen.', code: 'validation_failed', felder: p.fehler });
    const werte = Object.assign({}, p.werte, { eingetragen_am: new Date().toISOString(), quelle: 'admin' });
    const jetzt = await RA.kernMessen(query, z.user_id, z.objekt_id, werte);
    /* Kern zum Zeitpunkt der Beauftragung bleibt (seit v7040 gespeichert); sonst gilt der Kern beim Eintragen */
    const bei = { final_rnd: jetzt.final_rnd != null ? jetzt.final_rnd : null, verfahren: jetzt.verfahren || null, gemessen_am: jetzt.gemessen_am || null, fehlt: jetzt.fehlt || null };
    let kern;
    if (z.kern && z.kern.final_rnd != null) kern = Object.assign({}, z.kern, { bei_eintrag: bei, mit_gutachten_eckdaten: jetzt.mit_gutachten_eckdaten || null });
    else kern = Object.assign({}, jetzt, { bei_eintrag: bei, mit_gutachten_eckdaten: jetzt.mit_gutachten_eckdaten || null });
    await query("UPDATE gutachter_anfragen SET ergebnis = COALESCE(ergebnis, '{}'::jsonb) || jsonb_build_object('gutachten', $2::jsonb), kern = $3::jsonb, updated_at = NOW() WHERE id = $1",
      [z.anfrage_id, JSON.stringify(werte), JSON.stringify(kern)]);
    await protokoll(req, 'gutachten_ergebnis_eingetragen', z.id, { request_number: z.request_number, werte: p.werte });
    res.json({ gutachten: werte, kern_rnd: kern.final_rnd != null ? kern.final_rnd : null,
      kern_rnd_eckdaten: kern.mit_gutachten_eckdaten ? kern.mit_gutachten_eckdaten.final_rnd : null, kern_fehlt: kern.fehlt || null });
  } catch (e) { next(e); }
});

module.exports = router;
