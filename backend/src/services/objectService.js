'use strict';
const { query } = require('../db/pool');
const { HttpError } = require('../middleware/errors');
const objektFotos = require('./objektFotos');   /* v3310: Fotos in der Ablage, in der Zeile nur Verweise */

/**
 * Extract summary fields from data for indexing
 */
function extractSummary(data) {
  const d = data || {};
  return {
    name: d._name || [d.str, d.hnr, d.ort].filter(Boolean).join(' ') || 'Unbenannt',
    kuerzel: d.kuerzel || null,
    ort: d.ort || null,
    kaufpreis: d.kp ? parseFloat(d.kp) : null,
    bmy: d._kpis_bmy != null ? parseFloat(d._kpis_bmy) : null,
    cf_ns: d._kpis_cf_ns != null ? parseFloat(d._kpis_cf_ns) : null,
    dscr: d._kpis_dscr != null ? parseFloat(d._kpis_dscr) : null,
    seq_no: d._obj_seq || null
  };
}

/**
 * Sanitize numeric value for SQL (NUMERIC accepts NaN as error)
 */
function safeNumeric(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(v);
  if (isNaN(n) || !isFinite(n)) return null;
  return n;
}

async function listForUser(userId, { limit = 100, offset = 0 } = {}) {
  // V29: Erstes Photo als thumbnail mit liefern, damit die Sidebar-Cards
  // im API-Mode auch Bilder zeigen (vorher photoSrc immer null).
  // photos ist eine JSON-Array-Spalte mit base64-Strings — wir nehmen photos[0].
  // V63.25: _ds2_computed aus dem data-Blob mit ausliefern, damit das Investor-Sternchen
  // nur erscheint wenn der echte DS2-Score berechnet wurde (DS2-Felder ausgefüllt).
  // V63.26: Plus die persistierten Score-Werte (_dealpilot_score, _ds2_score) damit
  // die Sidebar-Karte exakt den gleichen Score zeigt wie Tab Kennzahlen.
  const r = await query(
    `SELECT id, name, kuerzel, ort, kaufpreis, bmy, cf_ns, dscr, seq_no,
            version, created_at, updated_at,
            data::jsonb->>'halter' AS halter,  -- v815-halter: Mandanten-Filter Sidebar
            -- v3191: Ueberfuehrung erkennbar ohne Blob (Mandanten: Objektliste, Auswahlfenster nur ueberfuehrbarer Objekte)
            data::jsonb->>'obj_herkunft' AS obj_herkunft,
            data::jsonb->>'ueberf_ende' AS ueberf_ende,
            -- v3202: Paket aus mehreren Objekten (paket-import.js) - Kartenetikett und Paket-Übersicht
            data::jsonb->>'paket_id' AS paket_id, data::jsonb->>'paket_name' AS paket_name,
            data::jsonb->>'paket_nr' AS paket_nr, data::jsonb->>'paket_anzahl' AS paket_anzahl,
            data::jsonb->>'str' AS str, data::jsonb->>'hnr' AS hnr, data::jsonb->>'plz' AS plz,
            data::jsonb->>'kaufdat' AS kaufdat,  -- v844-kaufdat: Kaufdatum auf Sidebar-Card
            data::jsonb->>'lageklasse' AS lageklasse,  -- v1982: Sortierung nach A/B/C-Lage
            -- v3640: vom Kunden uebernommen (partnerKunden.kundenstandUebernehmen) - Kundenhinweis, Sortierung und Filter nach Kunde
            -- v3830 F: oder dem Kunden zugeordnet (partner_objekt_kunden, auch ohne Uebergabe) - gleiche Felder, damit Sortierung und Filter nach Kunde beides finden
            COALESCE(data::jsonb->'_von_kunde'->>'client_id', (SELECT z.client_id::text FROM partner_objekt_kunden z WHERE z.object_id = objects.id)) AS kunde_client_id,
            COALESCE(data::jsonb->'_von_kunde'->>'kunde', (SELECT c.display_name FROM partner_objekt_kunden z JOIN reseller_clients c ON c.id = z.client_id WHERE z.object_id = objects.id)) AS kunde_name,
            COALESCE(data::jsonb->'_von_kunde'->>'kundennummer', (SELECT c.kundennummer FROM partner_objekt_kunden z JOIN reseller_clients c ON c.id = z.client_id WHERE z.object_id = objects.id)) AS kunde_nr,
            (SELECT z.client_id::text FROM partner_objekt_kunden z WHERE z.object_id = objects.id) AS kunde_zuordnung,
            data::jsonb->>'objart' AS objart,
            data::jsonb->>'_nutzung' AS nutzung,  -- v5200e2: selbst genutzt (Eigennutzer-Modus), Sidebar-Karte ohne Vermieterkacheln
            data::jsonb->>'_haus_score' AS haus_score,  -- v5270f4: Haus-Score selbst genutzter Objekte (eigennutzer-app.js), Karte und Sortierung nach Score
            CASE WHEN data::jsonb ? '_von_kunde' THEN COALESCE(data::jsonb->'_von_kunde'->>'modus', 'kunde') END AS kunde_ziel,  -- v3700: kunde = fuer den Kunden weitergefuehrt, eigen = eigener Bestand
            -- v2030: Ankauf-Stand. NUR die Kurzfassung (neun Zahlen) und der
            -- Stichtag - der eingefrorene Datensatz bleibt im Blob. Ohne diese
            -- beiden Spalten haette die Rueckseite der Doppelkarte nichts zu
            -- zeichnen und muesste je Objekt nachladen.
            data::jsonb->'_ankauf'->'kurz' AS ankauf_kurz,
            data::jsonb->'_ankauf'->>'stichtag' AS ankauf_stichtag,
            CASE WHEN ai_analysis IS NULL OR ai_analysis = '' THEN false ELSE true END AS has_ai,
            COALESCE((data::jsonb->>'_ds2_computed')::boolean, false) AS ds2_computed,
            (data::jsonb->>'_dealpilot_score')::int AS dealpilot_score,
            (data::jsonb->>'_ds2_score')::int AS ds2_score_persist,
            -- V104: Deal-Status "Zuschlag bekommen" — Filter für Track-Record/Bankexport
            COALESCE((data::jsonb->>'_deal_won')::boolean, false) AS deal_won,
            data::jsonb->>'_deal_won_at' AS deal_won_at,
            -- V320-deal-lost-summary: deal_lost analog zu deal_won damit Sidebar-Card die VERLOREN-Klasse setzen kann
            COALESCE((data::jsonb->>'_deal_lost')::boolean, false) AS deal_lost,
            -- V110: LTV mitliefern damit die Sidebar-DSCR-Card per Klick zu LTV toggeln kann
            (data::jsonb->>'_kpis_ltv')::numeric AS ltv,
            -- v725-thumb-query: kleines data._thumb statt Vollbild photos[0] (Liste schlank).
            -- Fallback: Altobjekte ohne _thumb -> kein Thumbnail (Frontend zeigt Haus-Icon).
            -- Laengen-Cap 60000 Zeichen als Netz gegen versehentlich grosse Werte.
            -- v731-thumb-fallback: _thumb wenn vorhanden, sonst photos[0] mit Laengen-Cap.
            -- Altobjekte ohne _thumb bekommen ihr Titelbild zurueck (altes V29-Verhalten),
            -- aber nur wenn es nicht riesig ist (Schutz gegen Listen-Flut, v725-Lehre).
            CASE
              WHEN (data::jsonb->>'_thumb') IS NOT NULL AND length(data::jsonb->>'_thumb') <= 60000
              THEN data::jsonb->>'_thumb'
              WHEN jsonb_typeof(photos::jsonb) = 'array'
                   AND jsonb_array_length(photos::jsonb) > 0
                   AND length(photos::jsonb->>0) <= 500000
                   AND left(photos::jsonb->>0, 7) <> 'dpfoto:'   -- v3310: ein Verweis ist kein Bild
              THEN photos::jsonb->>0
              ELSE NULL
            END AS thumbnail
     FROM objects
     WHERE user_id = $1 AND kunden_freigabe_id IS NULL   -- v3357: Kundenstaende stehen im Partner-Cockpit, nicht in der Objektliste
     ORDER BY updated_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return r.rows;
}

/* v3310: opts.fotos === false liefert die Verweise roh (ohne Laufwerk lesen) - fuer Leser, die keine Fotos brauchen */
async function getById(userId, objectId, opts) {
  const r = await query(
    `SELECT id, user_id, name, kuerzel, ort, kaufpreis, bmy, cf_ns, dscr,
            data, ai_analysis, photos, version, created_at, updated_at
     FROM objects
     WHERE id = $1 AND user_id = $2`,
    [objectId, userId]
  );
  const row = r.rows[0] || null;
  if (row && !(opts && opts.fotos === false)) row.photos = await objektFotos.zumLesen(row.user_id, row.photos);
  return row;
}

/* cockpit-tempo-1 · Sammelabruf fuer das Portfolio-Cockpit (dashboard.js loadDetails): dieselben Spalten wie
   getById, aber fuer mehrere eigene Objekte in EINER Abfrage und OHNE Fotos. Gemessen 06.12.2026 auf Prod:
   je Objekt 1,9 MB Fotos (base64 aus der Ablage), das Cockpit liest sie nie - 10 Objekte = 6,4 MB.
   Nur eigene Objekte; was fehlt (z. B. Freigabe eines Partners), holt der Aufrufer einzeln ueber GET /objects/:id. */
async function getManyById(userId, ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const r = await query(
    `SELECT id, user_id, name, kuerzel, ort, kaufpreis, bmy, cf_ns, dscr,
            data, ai_analysis, version, created_at, updated_at
     FROM objects
     WHERE id = ANY($1::uuid[]) AND user_id = $2`,
    [ids, userId]
  );
  return r.rows;
}

// qb-seqfix: kollisionssichere, fortlaufende Objekt-Nummer (selbstheilend: MAX+1 aus Tabelle)
async function nextFreeSeq(userId, year) {
  /* kundenstand-ok: Nummernvergabe, Kundenstaende tragen K-Nummern und stoeren sie nicht (v6530: Vermerk statt Zeilennummer im Pruefer) */
  const r = await query(
    `SELECT COALESCE(MAX(CASE WHEN seq_no ~ '^[0-9]{4}-[0-9]+$' THEN split_part(seq_no,'-',2)::int END),0) + 1 AS n
       FROM objects WHERE user_id = $1 AND seq_no LIKE $2`,
    [userId, year + '-%']
  );
  const n = r.rows[0].n || 1;
  return year + '-' + String(n).padStart(3, '0');
}

async function create(userId, { data, aiAnalysis, photos }) {
  const summary = extractSummary(data);
  // V23: Wenn der Client noch keine Sequenznummer hat, vergibt der Server eine
  // (atomar — verhindert Doppel-Nummern bei parallelen Saves).
  let seq = summary.seq_no;
  if (!seq) {
    const year = new Date().getFullYear();
    seq = await nextFreeSeq(userId, year);
    // Auch im data-Blob hinterlegen, damit Client beim nächsten GET die Nummer bekommt
    if (data && typeof data === 'object') data._obj_seq = seq;
  }
  // v529-seq-retry: Bei Unique-Kollision auf (user_id, seq_no) NICHT mit 409 scheitern,
  // sondern eine frische fortlaufende Server-Sequenz ziehen und erneut inserten.
  // (Loest die Auto-Save-Schleife, die wiederum den Voice-Stream staendig neu verband.)
  let r;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      r = await query(
        `INSERT INTO objects
           (user_id, name, kuerzel, ort, kaufpreis, bmy, cf_ns, dscr, seq_no, data, ai_analysis, photos)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id, name, seq_no, version, created_at, updated_at`,
        [
          userId,
          summary.name,
          summary.kuerzel,
          summary.ort,
          safeNumeric(summary.kaufpreis),
          safeNumeric(summary.bmy),
          safeNumeric(summary.cf_ns),
          safeNumeric(summary.dscr),
          seq,
          JSON.stringify(data || {}),
          aiAnalysis || null,
          JSON.stringify(photos || [])
        ]
      );
      break;
    } catch (e) {
      if (e && e.code === '23505' && attempt < 5) {
        // seq_no schon vergeben -> naechste freie Server-Sequenz holen und neu versuchen
        const yr = new Date().getFullYear();
        seq = await nextFreeSeq(userId, yr);
        if (data && typeof data === 'object') data._obj_seq = seq;
        continue;
      }
      throw e;
    }
  }
  /* v3310: erst jetzt gibt es die Objekt-ID - Fotos in die Ablage, die Zeile bekommt die Verweise */
  try {
    const neu = await objektFotos.zumSpeichern(userId, r.rows[0].id, photos, data);
    if (JSON.stringify(neu) !== JSON.stringify(photos || [])) {
      await query('UPDATE objects SET photos = $1 WHERE id = $2 AND user_id = $3', [JSON.stringify(neu), r.rows[0].id, userId]);
    }
  } catch (e) { console.warn('[objekt-fotos] beim Anlegen:', e.message); }
  return r.rows[0];
}

async function update(userId, objectId, { data, aiAnalysis, photos, expectedVersion }) {
  // Check ownership and version
  const existing = await query(
    'SELECT user_id, version, seq_no, kunden_freigabe_id FROM objects WHERE id = $1',
    [objectId]
  );
  if (existing.rowCount === 0) throw new HttpError(404, 'Object not found');
  if (existing.rows[0].user_id !== userId) throw new HttpError(403, 'Not authorized');
  /* v3357 · ein Kundenstand (Kopie, die ein Kunde gesendet hat) ist schreibgeschuetzt - „Als eigenes Objekt
     uebernehmen“ legt eine bearbeitbare Kopie an */
  if (existing.rows[0].kunden_freigabe_id) throw new HttpError(409, 'kundenstand_schreibgeschuetzt');

  if (expectedVersion != null && existing.rows[0].version !== expectedVersion) {
    throw new HttpError(409, `Version conflict (expected ${expectedVersion}, got ${existing.rows[0].version})`);
  }

  const summary = extractSummary(data);
  /* v3310: data-URLs -> Verweise auf die Ablage (gleiches Foto = dieselbe Datei) */
  photos = await objektFotos.zumSpeichern(userId, objectId, photos, data);
  // V63.25: seq_no MUSS auch im UPDATE gesetzt werden — sonst wird die ID-Änderung
  // im Frontend zwar in data._obj_seq gespeichert, aber die seq_no-Spalte (die der
  // Listen-Endpoint zurückgibt) bleibt auf der alten Nummer → Sidebar zeigt alte ID
  // bis zum nächsten Reload.
  /* v3198 · Marcel 05.11.2026 (Import Lindenallee 14): die Objektnummer des Clients kollidierte mit einem
     anderen Objekt (der Server hatte beim Anlegen eine andere vergeben, v529). Das UPDATE scheiterte dann an
     (user_id, seq_no) mit 409 - JEDES weitere Speichern, still, das Objekt blieb leer. Jetzt: bei Kollision
     behält das Objekt seine Nummer, die Daten werden trotzdem gespeichert. */
  const _upd = (seqNo, dataObj) => query(
    `UPDATE objects SET
       name = $1, kuerzel = $2, ort = $3, kaufpreis = $4, bmy = $5, cf_ns = $6, dscr = $7,
       seq_no = COALESCE($8, seq_no),
       data = $9, ai_analysis = $10, photos = $11, version = version + 1
     WHERE id = $12 AND user_id = $13
     RETURNING id, name, seq_no, version, updated_at`,
    [
      summary.name,
      summary.kuerzel,
      summary.ort,
      safeNumeric(summary.kaufpreis),
      safeNumeric(summary.bmy),
      safeNumeric(summary.cf_ns),
      safeNumeric(summary.dscr),
      seqNo,
      JSON.stringify(dataObj || {}),
      aiAnalysis || null,
      JSON.stringify(photos || []),
      objectId,
      userId
    ]
  );
  let r;
  try {
    r = await _upd(summary.seq_no, data);
  } catch (e) {
    if (!(e && e.code === '23505' && summary.seq_no)) throw e;
    const alt = existing.rows[0].seq_no || null;
    if (data && typeof data === 'object' && alt) data._obj_seq = alt;
    r = await _upd(null, data);
    if (r.rows[0]) r.rows[0].seq_kollision = summary.seq_no;
  }
  await objektFotos.aufraeumen(userId, objectId);   /* v3310: nicht mehr genannte Fotos weg (Nachfrist 5 min) */
  return r.rows[0];
}

async function deleteObject(userId, objectId) {
  await objektFotos.objektLeeren(userId, objectId);   /* v3310: vor dem DELETE, die FK setzt object_id sonst NULL */
  const r = await query(
    'DELETE FROM objects WHERE id = $1 AND user_id = $2 RETURNING id',
    [objectId, userId]
  );
  if (r.rowCount === 0) throw new HttpError(404, 'Object not found');
}

async function logAudit({ userId, action, resourceType, resourceId, ipAddress, userAgent, metadata }) {
  await query(
    `INSERT INTO audit_log (user_id, action, resource_type, resource_id, ip_address, user_agent, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, action, resourceType || null, resourceId || null, ipAddress || null, userAgent || null,
     metadata ? JSON.stringify(metadata) : null]
  );
}

module.exports = {
  extractSummary,  // v628: fuer demoObjectService

  listForUser,
  getById,
  getManyById,   /* cockpit-tempo-1 */
  create,
  update,
  deleteObject,
  logAudit
};
