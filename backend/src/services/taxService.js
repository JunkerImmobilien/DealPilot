'use strict';
const { query } = require('../db/pool');
const { HttpError } = require('../middleware/errors');

function safeNumeric(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(v);
  if (isNaN(n) || !isFinite(n)) return null;
  return n;
}

/* v3800 · weitere Angaben der Anlage V: nur av_*-Zahlen und die drei Auskuenfte, sonst nichts.
   Leer -> NULL (Altbestand und Objekte ohne Angaben bleiben ununterscheidbar: beides „keine Angabe"). */
function anlageV(o) {
  if (!o || typeof o !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (/^av_[a-z0-9_]{1,40}$/.test(k) || k === '_erhG' || k === '_zeUngeteilt') {
      const n = safeNumeric(v); if (n !== null && n !== 0) out[k] = n;
    } else if (k === '_kj') {
      const n = safeNumeric(v); if (n && n > 1900 && n < 2200) out._kj = Math.round(n);
    } else if (k === '_einheiten' && Array.isArray(v)) {
      /* v3800b · Einzelangaben je Wohnung / Einheit: Bezeichnung, Flaeche, Miete je Monat, Gewerbe */
      const e = v.slice(0, 60).filter((x) => x && typeof x === 'object').map((x) => ({
        b: String(x.b == null ? '' : x.b).replace(/[<>]/g, '').slice(0, 40), q: safeNumeric(x.q) || 0, e: safeNumeric(x.e) || 0, g: x.g ? 1 : 0 }));
      if (e.length) out._einheiten = e;
    } else if (k === '_afa' && v && typeof v === 'object') {
      const m = ['linear', 'degressiv', 'degressiv_wechsel'].includes(v.m) ? v.m : 'linear';
      out._afa = { m, s: safeNumeric(v.s) || 0 };
    } else if (k === '_av7h' && v && typeof v === 'object') {
      if (v.art === '7h' || v.art === '7i') out._av7h = { art: v.art, satz: safeNumeric(v.satz) || 0, basis: safeNumeric(v.basis) || 0 };
    } else if (k === '_vb' && typeof v === 'string') {
      out._vb = v.replace(/[<>]/g, '').slice(0, 600);
    } else if (k === '_formular' && v && typeof v === 'object' && !Array.isArray(v)) {
      /* v3900 · Stempel: nach welchem Vordruck die Zeilen gelten (js/anlage-v-kern.js stempel) */
      const j = safeNumeric(v.jahr);
      if (j && j > 1990 && j < 2200) {
        if (v.fehlt === true) out._formular = { jahr: Math.round(j), fehlt: true };
        else out._formular = { jahr: Math.round(j), kennung: String(v.kennung == null ? '' : v.kennung).replace(/[<>]/g, '').slice(0, 80), stand: String(v.stand == null ? '' : v.stand).replace(/[<>]/g, '').slice(0, 40) };
      }
    } else if (k === '_zeilen' && v && typeof v === 'object' && !Array.isArray(v)) {
      /* v3900 · Zeile je Feld mit Betrag: Schluessel wie die Felder, Wert eine Zeilennummer, hoechstens 120 */
      const e = {};
      for (const [f, z] of Object.entries(v).slice(0, 120)) {
        const n = safeNumeric(z);
        if (/^[a-z][a-z0-9_]{0,40}$/.test(f) && n !== null && Number.isInteger(n) && n > 0 && n < 1000) e[f] = n;
      }
      if (Object.keys(e).length) out._zeilen = e;
    } else if (k === '_erhV' && v && typeof v === 'object') {
      const e = {};
      for (const [j, b] of Object.entries(v)) { const n = safeNumeric(b); if (/^\d{4}$/.test(j) && n) e[j] = n; }
      if (Object.keys(e).length) out._erhV = e;
    }
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

/**
 * Upsert a tax record for a specific year of an object.
 */
async function upsert({ userId, objectId, year, data }) {
  const r = await query(
    `INSERT INTO tax_records (
       user_id, object_id, year,
       base_income, marginal_tax_rate,
       einnahmen_vv, schuldzinsen, bewirtschaftung, afa,
       sanierung_erhaltungsaufwand, sonstige_werbungskosten,
       immo_result, tax_before, tax_after, tax_delta, refund, notes,
       kontofuehrung, bereitstellung, notar_grundschuld, vermittlung, finanz_sonst,
       nk_umlf, nk_n_umlf, betr_sonst,
       hausverwaltung, steuerber, porto, verw_sonst,
       fahrtkosten, verpflegung, hotel, inserat, gericht, telefon, sonst_kosten,
       sonst_bewegl_wg, anschaffungsnah, erhaltungsaufwand,
       einnahmen_km, einnahmen_nk,
       -- v1258: die Aufteilung von afa. Ans ENDE gehaengt, damit die
       -- Nummerierung der 41 bestehenden Parameter unveraendert bleibt --
       -- eine verschobene Position waere lautlos falsch.
       afa_linear, afa_sonder_7b,
       -- v3800: weitere Angaben der Anlage V (jsonb), wieder ans Ende
       anlage_v
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
       $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29,
       $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41,
       $42, $43, $44
     )
     ON CONFLICT (user_id, object_id, year) DO UPDATE SET
       base_income = EXCLUDED.base_income,
       marginal_tax_rate = EXCLUDED.marginal_tax_rate,
       einnahmen_vv = EXCLUDED.einnahmen_vv,
       schuldzinsen = EXCLUDED.schuldzinsen,
       bewirtschaftung = EXCLUDED.bewirtschaftung,
       afa = EXCLUDED.afa,
       afa_linear = EXCLUDED.afa_linear,
       afa_sonder_7b = EXCLUDED.afa_sonder_7b,
       sanierung_erhaltungsaufwand = EXCLUDED.sanierung_erhaltungsaufwand,
       sonstige_werbungskosten = EXCLUDED.sonstige_werbungskosten,
       immo_result = EXCLUDED.immo_result,
       tax_before = EXCLUDED.tax_before,
       tax_after = EXCLUDED.tax_after,
       tax_delta = EXCLUDED.tax_delta,
       refund = EXCLUDED.refund,
       notes = EXCLUDED.notes,
       kontofuehrung = EXCLUDED.kontofuehrung,
       bereitstellung = EXCLUDED.bereitstellung,
       notar_grundschuld = EXCLUDED.notar_grundschuld,
       vermittlung = EXCLUDED.vermittlung,
       finanz_sonst = EXCLUDED.finanz_sonst,
       nk_umlf = EXCLUDED.nk_umlf,
       nk_n_umlf = EXCLUDED.nk_n_umlf,
       betr_sonst = EXCLUDED.betr_sonst,
       hausverwaltung = EXCLUDED.hausverwaltung,
       steuerber = EXCLUDED.steuerber,
       porto = EXCLUDED.porto,
       verw_sonst = EXCLUDED.verw_sonst,
       fahrtkosten = EXCLUDED.fahrtkosten,
       verpflegung = EXCLUDED.verpflegung,
       hotel = EXCLUDED.hotel,
       inserat = EXCLUDED.inserat,
       gericht = EXCLUDED.gericht,
       telefon = EXCLUDED.telefon,
       sonst_kosten = EXCLUDED.sonst_kosten,
       sonst_bewegl_wg = EXCLUDED.sonst_bewegl_wg,
       anschaffungsnah = EXCLUDED.anschaffungsnah,
       erhaltungsaufwand = EXCLUDED.erhaltungsaufwand,
       einnahmen_km = EXCLUDED.einnahmen_km,
       einnahmen_nk = EXCLUDED.einnahmen_nk,
       anlage_v = EXCLUDED.anlage_v
     RETURNING id, year, refund`,
    [
      userId, objectId, year,
      safeNumeric(data.base_income),
      safeNumeric(data.marginal_tax_rate),
      safeNumeric(data.einnahmen_vv) || 0,
      safeNumeric(data.schuldzinsen) || 0,
      safeNumeric(data.bewirtschaftung) || 0,
      safeNumeric(data.afa) || 0,
      safeNumeric(data.sanierung_erhaltungsaufwand) || 0,
      safeNumeric(data.sonstige_werbungskosten) || 0,
      safeNumeric(data.immo_result) || 0,
      safeNumeric(data.tax_before),
      safeNumeric(data.tax_after),
      safeNumeric(data.tax_delta),
      safeNumeric(data.refund),
      data.notes || null,
      // Detailed fields:
      safeNumeric(data.kontofuehrung) || 0,
      safeNumeric(data.bereitstellung) || 0,
      safeNumeric(data.notar_grundschuld) || 0,
      safeNumeric(data.vermittlung) || 0,
      safeNumeric(data.finanz_sonst) || 0,
      safeNumeric(data.nk_umlf) || 0,
      safeNumeric(data.nk_n_umlf) || 0,
      safeNumeric(data.betr_sonst) || 0,
      safeNumeric(data.hausverwaltung) || 0,
      safeNumeric(data.steuerber) || 0,
      safeNumeric(data.porto) || 0,
      safeNumeric(data.verw_sonst) || 0,
      safeNumeric(data.fahrtkosten) || 0,
      safeNumeric(data.verpflegung) || 0,
      safeNumeric(data.hotel) || 0,
      safeNumeric(data.inserat) || 0,
      safeNumeric(data.gericht) || 0,
      safeNumeric(data.telefon) || 0,
      safeNumeric(data.sonst_kosten) || 0,
      safeNumeric(data.sonst_bewegl_wg) || 0,
      safeNumeric(data.anschaffungsnah) || 0,
      safeNumeric(data.erhaltungsaufwand) || 0,
      safeNumeric(data.einnahmen_km) || 0,
      safeNumeric(data.einnahmen_nk) || 0,
      /* v1258 · Die Aufteilung von `afa`. KEIN `|| 0` — hier ist die
         Unterscheidung zwischen „null Euro Sonder-AfA" und „nicht erhoben"
         die ganze Aussage. safeNumeric gibt null zurueck, wenn nichts kam;
         ein `|| 0` daraus zu machen hiesse, fuer jeden alten Satz „kein
         Paragraf 7b" zu behaupten, ohne es zu wissen. */
      safeNumeric(data.afa_linear),
      safeNumeric(data.afa_sonder_7b),
      anlageV(data.anlage_v)
    ]
  );
  return r.rows[0];
}
/**
 * Get tax records for an object (optionally for a specific year).
 */
async function listForObject(userId, objectId, year) {
  let sql = `SELECT * FROM tax_records WHERE user_id = $1 AND object_id = $2`;
  const params = [userId, objectId];
  if (year != null) {
    sql += ' AND year = $3';
    params.push(year);
  }
  sql += ' ORDER BY year ASC';
  const r = await query(sql, params);
  return r.rows;
}

/**
 * Get all tax records for a user (across all objects).
 */
async function listForUser(userId, fromYear, toYear) {
  let sql = `
    SELECT tr.*, o.name AS object_name
    FROM tax_records tr
    JOIN objects o ON o.id = tr.object_id
    WHERE tr.user_id = $1
      AND o.kunden_freigabe_id IS NULL
      AND ((o.data::jsonb -> '_von_kunde') IS NULL OR o.data::jsonb -> '_von_kunde' ->> 'modus' = 'eigen')`;   /* v3700: fuer den Kunden weitergefuehrt zaehlt nie zur eigenen Steuer, eigener Bestand schon (v3688 Sofortsicherung) */   /* v3683 · Kundenstaende zaehlen nicht zur eigenen Steuer */
  const params = [userId];
  if (fromYear != null) { sql += ' AND tr.year >= $' + (params.length + 1); params.push(fromYear); }
  if (toYear != null) { sql += ' AND tr.year <= $' + (params.length + 1); params.push(toYear); }
  sql += ' ORDER BY tr.year ASC, o.name ASC';
  const r = await query(sql, params);
  return r.rows;
}

/** cockpit-tempo-1 · nur die Zahl der Steuersaetze je Jahr - fuer die Jahresauswahl der Steuer-Mappe im
 *  Cockpit (dashboard.js _mappeJahreLaden). Dieselbe Auswahl wie listForUser, nur gezaehlt: gemessen 06.12.2026
 *  holte das Cockpit dafuer alle Saetze (Staging 1,3 MB, Prod 0,45 MB) und zaehlte sie im Browser. */
async function countYearsForUser(userId, fromYear, toYear) {
  let sql = `
    SELECT tr.year, count(*)::int AS n
    FROM tax_records tr
    JOIN objects o ON o.id = tr.object_id
    WHERE tr.user_id = $1
      AND o.kunden_freigabe_id IS NULL
      AND ((o.data::jsonb -> '_von_kunde') IS NULL OR o.data::jsonb -> '_von_kunde' ->> 'modus' = 'eigen')`;
  const params = [userId];
  if (fromYear != null) { sql += ' AND tr.year >= $' + (params.length + 1); params.push(fromYear); }
  if (toYear != null) { sql += ' AND tr.year <= $' + (params.length + 1); params.push(toYear); }
  sql += ' GROUP BY tr.year ORDER BY tr.year ASC';
  const r = await query(sql, params);
  const out = {};
  r.rows.forEach(function (x) { out[x.year] = x.n; });
  return out;
}

/** v3700 · P2: Steuersaetze der fuer EINEN Kunden weitergefuehrten Objekte (Steuer-Mappe des Kunden beim Partner).
 *  Nur Objekte des angemeldeten Partners mit _von_kunde.client_id = clientId, Ziel kunde (oder ohne Ziel, vor P2). */
async function listForKunde(userId, clientId, fromYear, toYear) {
  let sql = `
    SELECT tr.*, o.name AS object_name
    FROM tax_records tr
    JOIN objects o ON o.id = tr.object_id
    WHERE tr.user_id = $1
      AND o.kunden_freigabe_id IS NULL
      AND o.data::jsonb -> '_von_kunde' ->> 'client_id' = $2
      AND COALESCE(o.data::jsonb -> '_von_kunde' ->> 'modus', 'kunde') = 'kunde'`;
  const params = [userId, String(clientId)];
  if (fromYear != null) { sql += ' AND tr.year >= $' + (params.length + 1); params.push(fromYear); }
  if (toYear != null) { sql += ' AND tr.year <= $' + (params.length + 1); params.push(toYear); }
  sql += ' ORDER BY tr.year ASC, o.name ASC';
  return (await query(sql, params)).rows;
}

/**
 * Bulk upsert: replace ALL tax records for an object with the given timeline.
 */
async function replaceTimelineForObject({ userId, objectId, timeline }) {
  // Delete existing
  await query('DELETE FROM tax_records WHERE user_id = $1 AND object_id = $2', [userId, objectId]);
  // Insert new
  const inserted = [];
  for (const entry of timeline) {
    const r = await upsert({ userId, objectId, year: entry.year, data: entry });
    inserted.push(r);
  }
  return inserted;
}

async function deleteRecord(userId, recordId) {
  const r = await query(
    'DELETE FROM tax_records WHERE id = $1 AND user_id = $2 RETURNING id',
    [recordId, userId]
  );
  if (r.rowCount === 0) throw new HttpError(404, 'Record not found');
}



// ═══════════════════════════════════════════════════
// BEMERKUNGEN (Migration 006) - per field per year
// ═══════════════════════════════════════════════════
async function upsertBemerkung({ userId, objectId, year, field, bemerkung }) {
  const r = await query(
    `INSERT INTO tax_bemerkungen (user_id, object_id, year, field, bemerkung)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, object_id, year, field)
       DO UPDATE SET bemerkung = EXCLUDED.bemerkung
     RETURNING id, field, bemerkung`,
    [userId, objectId, year, field, bemerkung || null]
  );
  return r.rows[0];
}

async function listBemerkungenForObject(userId, objectId) {
  const r = await query(
    `SELECT year, field, bemerkung FROM tax_bemerkungen
     WHERE user_id = $1 AND object_id = $2
     ORDER BY year ASC, field ASC`,
    [userId, objectId]
  );
  return r.rows;
}

async function replaceBemerkungenForObject({ userId, objectId, bemerkungen }) {
  await query('DELETE FROM tax_bemerkungen WHERE user_id = $1 AND object_id = $2', [userId, objectId]);
  const inserted = [];
  for (const b of bemerkungen) {
    if (b.bemerkung && b.bemerkung.trim()) {
      const r = await upsertBemerkung({
        userId, objectId, year: b.year, field: b.field, bemerkung: b.bemerkung
      });
      inserted.push(r);
    }
  }
  return inserted;
}

module.exports = {
  upsert,
  listForObject,
  listForUser,
  countYearsForUser,   /* cockpit-tempo-1 */
  listForKunde,   /* v3700 */
  replaceTimelineForObject,
  deleteRecord,
  upsertBemerkung,
  listBemerkungenForObject,
  replaceBemerkungenForObject
};
