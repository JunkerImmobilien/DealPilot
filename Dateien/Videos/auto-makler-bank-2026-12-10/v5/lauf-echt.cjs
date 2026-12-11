'use strict';
/**
 * lauf-echt.cjs · Werbefilm „Vom Auto bis zur Bank“ v2 (10.12.2026), unverändert übernommen für v5 · NUR STAGING, läuft IM Backend-Container.
 * Der ganze Ablauf des Films mit den ECHTEN Connector-Werkzeugen (mcpRpc), in einem Testkonto, diesmal OHNE ROLLBACK:
 * Unterlagen einlesen, Quick-Check, Mietpotenzial, Marktpreisindikation ohne Objekt, Übernahme als Objekt, Zielbild,
 * Wertermittlung (Ertragswert), Investment-PDF. Grundlage ist tools/video-mcp-trocken.cjs (gleicher Einstieg über
 * dokumente.verarbeiten statt Hochlade-Link), aber:
 *   · keine Transaktion: Objekt, Zielbild und Marktberichte bleiben im Testkonto (Staging), Kontingent des Testkontos wird verbraucht.
 *   · Rückfragen (bestaetigung_noetig) beantwortet NUR das Ablaufskript, und nur für die Werkzeuge der Liste ERLAUBT, mit genau
 *     dem naechster_aufruf der Rückfrage (Token, Argumente unverändert). Jedes andere Werkzeug mit Rückfrage bleibt unbestätigt.
 *   · PDFs: der Puffer aus telegramPdfService.erzeugen wird zusätzlich nach PDF_ORDNER geschrieben (der /mcp/datei-Link lebt nur
 *     in diesem Prozess).
 *   docker cp lauf-echt.cjs dealpilot-backend:/app/lauf-echt.cjs ; docker cp ablauf-v2.cjs dealpilot-backend:/app/ablauf-v2.cjs
 *   docker exec -e KONTO=<mail> -e ABLAUF=/app/ablauf-v2.cjs -e UNTERLAGEN=/tmp/video-unterlagen -e PDF_ORDNER=/tmp/v2-pdf \
 *     dealpilot-backend node /app/lauf-echt.cjs > aus.json
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthaelt kein „staging“).'); process.exit(2);
}
const ERLAUBT = new Set(['marktpreis_ohne_objekt_abrufen', 'quickcheck_uebernehmen', 'zielbild_festlegen', 'marktbericht_abrufen', 'felder_aendern']);

const P = require('./src/db/pool');

(async () => {
  const q = (t, p) => P.query(t, p);
  const email = process.env.KONTO;
  const u = (await q('SELECT id, role FROM users WHERE email = $1', [email])).rows[0];
  if (!u) throw new Error('Konto fehlt');
  if (!/\.dealpilot\.test$/.test(email)) throw new Error('nur Testkonten (*.dealpilot.test)');

  const AKQ = require('./src/services/mcp/akquise');
  if (AKQ._setzeDeps) AKQ._setzeDeps({ einstellung: async () => false });   /* keine automatische Marktpreisindikation im Akquise-Schritt */

  /* PDF-Puffer mitschneiden */
  const PDFS = require('./src/services/telegramPdfService');
  const pdfOrdner = process.env.PDF_ORDNER || '/tmp/v2-pdf';
  fs.mkdirSync(pdfOrdner, { recursive: true });
  const echtErzeugen = PDFS.erzeugen;
  PDFS.erzeugen = async (...x) => { const r = await echtErzeugen.apply(PDFS, x); try { fs.writeFileSync(path.join(pdfOrdner, x[1] + '.pdf'), r.pdf); } catch (e) { /* */ } return r; };

  const RPC = require('./src/services/mcpRpc');
  const basis = process.env.APP_URL || 'https://app.staging.dealpilot.immo';
  const z = { user_id: u.id, zugang_id: null, role: u.role || 'user', zustand: {}, dokumente_lesen: true };
  /* Zustand zwischen zwei Aufrufen (Preisansage, letztes Objekt) hält mcpZugang je Zugang. Ohne Zugang hier im Speicher, wie im echten Gespräch. */
  const ZG = require('./src/services/mcpZugang');
  ZG.zustandSpeichern = async (zid, s) => { z.zustand = s; };
  let id = 0;
  const liste = (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} }, z, basis)).result.tools;
  const schritte = [], ressourcen = {};
  const sc = (r) => (r && r.structuredContent) || (() => { try { return JSON.parse(r.content[0].text); } catch (e) { return {}; } })();
  const roh = async (name, args, notiz) => {
    const def = liste.find((t) => t.name === name);
    const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args || {} } }, z, basis);
    const ui = def && def._meta && def._meta.ui && def._meta.ui.resourceUri;
    if (ui && !ressourcen[ui]) {
      const rr = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'resources/read', params: { uri: ui } }, z, basis);
      ressourcen[ui] = rr.result && rr.result.contents && rr.result.contents[0];
    }
    const e = { name, arguments: args || {}, ui, notiz, result: r.result || r.error };
    schritte.push(e);
    return e.result;
  };
  /* rpc: erster Aufruf wie Claude; ja=true beantwortet die Rückfrage mit genau ihrem naechster_aufruf (nur ERLAUBT) */
  const rpc = async (name, args, notiz, ja) => {
    if (args && ('bestaetigt' in args || 'bestaetigung' in args)) throw new Error('bestaetigt nur über naechster_aufruf: ' + name);
    let r = await roh(name, args, notiz);
    for (let k = 0; ja && k < 2; k++) {
      const s = sc(r); const n = s && s.naechster_aufruf;
      if (!n || !n.arguments || !n.arguments.bestaetigung) break;
      if (!ERLAUBT.has(n.name)) throw new Error('Rückfrage für ' + n.name + ' nicht freigegeben');
      r = await roh(n.name, n.arguments, (notiz || '') + ' · Ja');
    }
    return r;
  };

  /* Vorgang wie unterlagen_hochladen nach dem Hochladen: Dateien direkt an verarbeiten() */
  const DOK = require('./src/services/mcp/dokumente');
  const dateien = !process.env.UNTERLAGEN ? [] : fs.readdirSync(process.env.UNTERLAGEN).filter((f) => /\.pdf$/i.test(f)).sort()
    .map((f) => ({ name: f, mime: 'application/pdf', puffer: fs.readFileSync(path.join(process.env.UNTERLAGEN, f)) }));
  let vorgang = { id: process.env.VORGANG || null }, lesezeit = 0;
  if (dateien.length) {
  const ins = await q('INSERT INTO mcp_einlesen (user_id, zugang_id, token_hash, ziel_objekt, neu, link_bis, link_benutzt_am, status, ergebnis) '
    + "VALUES ($1,NULL,$2,NULL,true,NOW() + INTERVAL '30 minutes',NOW(),'liest','{}'::jsonb) RETURNING *", [u.id, DOK.sha(crypto.randomBytes(32).toString('base64url'))]);
  vorgang = ins.rows[0];
  const t0 = Date.now();
  await DOK.verarbeiten(vorgang, dateien);
  lesezeit = Math.round((Date.now() - t0) / 1000);
  }

  const ablauf = require(process.env.ABLAUF);
  let fehler = null, ergebnis = null;
  try { ergebnis = await ablauf({ rpc, sc, vorgang: vorgang.id, objekt: process.env.OBJEKT || null, dateien: dateien.map((d) => d.name) }); } catch (e) { fehler = String(e && e.stack || e).slice(0, 1200); }
  const aus = JSON.stringify({ vorgang: vorgang.id, dateien: dateien.length, lesezeit_s: lesezeit, ergebnis, schritte, ressourcen, fehler, pdf_ordner: pdfOrdner,
    pdfs: fs.readdirSync(pdfOrdner) });
  process.stdout.write(aus, () => process.exit(0));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
