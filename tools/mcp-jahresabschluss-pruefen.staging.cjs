'use strict';
/* mcp-jahresabschluss-pruefen.staging.cjs · v6210
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-jahresabschluss-pruefen.mjs --staging-objekte, per stdin). NUR LESEND:
   kein INSERT, kein UPDATE, kein Testkonto. Sucht Bestandsobjekte mit gespeichertem Jahr (Jahresbuch _jahre[J] und Anlage V in
   tax_records), dazu eines ohne Anlage V des Jahres, ruft für jedes das echte Werkzeug jahresabschluss (services/mcp/jahr.js) und gibt
   Rohdaten und Ergebnis als JSON aus. Den Vergleich mit der App (DpJahresbuch.zeile aus frontend/js/jahresbuch.js) macht der Prüfer
   lokal, das Frontend liegt nicht im Image. Anschriften werden nicht ausgegeben. */
const { query } = require('/app/src/db/pool');
const J = require('/app/src/services/mcp/jahr.js');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const JAHR = Number(process.env.PRUEF_JAHR) || (new Date().getFullYear() - 1);
const ohneAdresse = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['adresse', 'bezeichnung', 'str', 'hnr', 'nachricht', 'status_text', 'quelle_datei'].indexOf(k) >= 0 && typeof v === 'string' ? '[Anschrift]' : v)));

(async () => {
  const mit = await query(`SELECT o.id, o.user_id FROM objects o JOIN tax_records t ON t.object_id = o.id AND t.year = $1
    WHERE o.data->>'_deal_won' = 'true' AND COALESCE(o.data->>'_deal_lost', 'false') <> 'true' AND o.kunden_freigabe_id IS NULL
      AND jsonb_typeof(o.data->'_jahre'->($1::text)) = 'object' AND (CASE WHEN COALESCE(o.data->>'kaufdat', '') ~ '^[0-9]{4}' THEN LEFT(o.data->>'kaufdat', 4)::int ELSE 1900 END) <= $1
    ORDER BY COALESCE(jsonb_typeof(o.data->'_ankauf'->'plan') = 'array', false) DESC, (o.data->'_jahre'->($1::text)->>'nkm_j' IS NOT NULL) DESC, o.updated_at DESC LIMIT 5`, [JAHR]);
  const ohne = await query(`SELECT o.id, o.user_id FROM objects o
    WHERE o.data->>'_deal_won' = 'true' AND COALESCE(o.data->>'_deal_lost', 'false') <> 'true' AND o.kunden_freigabe_id IS NULL
      AND (CASE WHEN COALESCE(o.data->>'kaufdat', '') ~ '^[0-9]{4}' THEN LEFT(o.data->>'kaufdat', 4)::int ELSE 1900 END) <= $1 AND NOT EXISTS (SELECT 1 FROM tax_records t WHERE t.object_id = o.id AND t.year = $1)
    ORDER BY o.updated_at DESC LIMIT 1`, [JAHR]);
  const faelle = mit.rows.map((r) => Object.assign({ art: 'mit' }, r)).concat(ohne.rows.map((r) => Object.assign({ art: 'ohne' }, r)));
  console.log('INFO Jahr ' + JAHR + ': ' + mit.rowCount + ' Objekte mit gespeichertem Jahr, ' + ohne.rowCount + ' ohne Anlage V');
  for (const f of faelle) {
    const o = (await query('SELECT data FROM objects WHERE id = $1', [f.id])).rows[0];
    const d = typeof o.data === 'string' ? JSON.parse(o.data) : o.data;
    const tr = (await query('SELECT * FROM tax_records WHERE object_id = $1 ORDER BY year', [f.id])).rows;
    const ctx = { userId: f.user_id, basis: BASIS, merkeObjekt: () => {} };
    const einzel = await J.jahresabschluss(ctx, { jahr: JAHR, objekt_id: f.id });
    const roh = { _jahre: d._jahre || null, plan: d._ankauf && Array.isArray(d._ankauf.plan) ? d._ankauf.plan : null, _jahresstaende: d._jahresstaende || null,
      _tax_overrides: d._tax_overrides || null, kaufdat: d.kaufdat || null, _kpis_dscr: d._kpis_dscr == null ? null : d._kpis_dscr, _kpis_bmy: d._kpis_bmy == null ? null : d._kpis_bmy,
      tax: tr.map((t) => { const x = Object.assign({}, t); delete x.notes; delete x.anlage_v; delete x.user_id; return x; }) };
    (einzel.objekte || []).forEach((x) => { delete x.checkliste; });
    console.log('DATEN ' + JSON.stringify({ id: f.id, art: f.art, jahr: JAHR, roh: roh, ergebnis: ohneAdresse(einzel) }));
  }
  /* Portfolio eines der Konten (ohne objekt_id) */
  if (mit.rows[0]) {
    const pf = await J.jahresabschluss({ userId: mit.rows[0].user_id, basis: BASIS, merkeObjekt: () => {} }, { jahr: JAHR });
    (pf.objekte || []).forEach((x) => { delete x.checkliste; });   /* klein halten */
    console.log('PORTFOLIO ' + JSON.stringify(ohneAdresse(pf)));
  }
  /* große Zeilen: erst nach dem Leeren der Ausgabe beenden, sonst schneidet process.exit sie ab */
  process.stdout.write('ENDE' + String.fromCharCode(10), () => process.exit(0));
})().catch((e) => { console.log('ROT Fehler ' + String((e && e.stack) || e).slice(0, 400)); console.log('ENDE'); process.exit(1); });
