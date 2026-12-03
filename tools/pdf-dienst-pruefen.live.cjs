'use strict';
/* pdf-dienst-pruefen.live.cjs · v5940
   Läuft IM Container dealpilot-backend auf STAGING (tools/pdf-dienst-pruefen.mjs, per stdin).
   Erzeugt je Art aus mcpWerkzeuge.PDF_ARTEN ein PDF über DENSELBEN Dienst wie Claude-Connector und
   Telegram-Bot (telegramPdfService.erzeugen) und gibt es base64 je Zeile aus. Schreibt nichts:
   der PDF-Dienst sperrt jeden schreibenden Aufruf der App. Argumente: <E-Mail> <Objekt-Suche> [art,art] */
const { query } = require('/app/src/db/pool');
const pdf = require('/app/src/services/telegramPdfService');
const W = require('/app/src/services/mcpWerkzeuge');

(async () => {
  if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); return; }
  const [mail, suche, nur] = process.argv.slice(2);
  const u = await query('SELECT id FROM users WHERE email = $1', [mail]);
  if (!u.rows.length) { console.log('ROT Konto nicht gefunden'); return; }
  const uid = u.rows[0].id;
  const o = await query("SELECT id FROM objects WHERE user_id = $1 AND data::text ILIKE $2 ORDER BY updated_at DESC LIMIT 1", [uid, '%' + suche + '%']);
  const oid = o.rows[0] && o.rows[0].id;
  console.log('INFO objekt ' + (oid ? 'gefunden' : 'fehlt'));
  const arten = Object.keys(W.PDF_ARTEN).filter((k) => !nur || nur.split(',').indexOf(k) >= 0);
  for (const k of arten) {
    const A = W.PDF_ARTEN[k];
    const t0 = Date.now();
    try {
      /* Marktbericht wie pdf_erstellen (v5940): report_id leer, die App nimmt den neuesten Stufe-3-Bericht */
      const x = await pdf.erzeugen(uid, A.art, A.objekt ? oid : null, null, {});
      console.log('PDF ' + JSON.stringify({ art: k, name: x.dateiname, ms: Date.now() - t0, b64: x.pdf.toString('base64') }));
    } catch (e) {
      console.log('FEHLER ' + JSON.stringify({ art: k, ms: Date.now() - t0, code: e.code || null, text: String(e.message || e).slice(0, 200) }));
    }
  }
})().catch((e) => console.log('ROT ' + (e && e.message))).finally(() => { console.log('ENDE'); setTimeout(() => process.exit(0), 200); });
