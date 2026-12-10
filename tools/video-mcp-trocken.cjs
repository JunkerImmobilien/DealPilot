'use strict';
/**
 * tools/video-mcp-trocken.cjs · Video „Quick-Check im Connector“ (10.12.2026) — NUR STAGING, läuft IM Backend-Container.
 * Trockenlauf eines ganzen Connector-Gesprächs mit hochgeladenen Unterlagen, OHNE dass etwas bleibt:
 *   docker cp tools/video-mcp-trocken.cjs dealpilot-backend:/app/video-mcp-trocken.cjs
 *   docker cp <ablauf.cjs> dealpilot-backend:/app/video-ablauf.cjs ; docker cp <pdf-ordner> dealpilot-backend:/tmp/video-unterlagen
 *   docker exec -e KONTO=<mail> -e ABLAUF=/app/video-ablauf.cjs -e UNTERLAGEN=/tmp/video-unterlagen dealpilot-backend node /app/video-mcp-trocken.cjs > aus.json
 *
 * Warum: Marcel will den Ablauf als Video, ohne Bildschirmaufnahme (er braucht seine Bildschirme), und schreibende Schritte
 * (Hochlade-Link, Übernahme) nur mit seinem Ja. Hier laufen die ECHTEN Werkzeuge (mcpRpc, dokumente.verarbeiten mit der echten
 * KI-Auslese und Schwärzung, akquise_expose, quickcheck_auswertung, mietpotenzial_objekt …), aber:
 *   · alles in EINER Datenbank-Transaktion, die am Ende mit ROLLBACK verworfen wird (auch bei Fehlern und Abbruch: ohne COMMIT
 *     verwirft Postgres beim Trennen). BEGIN/COMMIT/ROLLBACK des Codes werden zu SAVEPOINTs, ein COMMIT kann die äußere
 *     Transaktion also nicht schließen.
 *   · die Ablage der Originale (Dateien auf Platte) ist abgeschaltet, ebenso jeder Abruf einer Marktpreisindikation (kostet
 *     Kontingent und schreibt in die Marktbericht-Datenbank) und jeder Aufruf mit bestaetigt/bestaetigung.
 *   · Der Hochlade-Link wird NICHT angelegt: der Vorgang entsteht nur in der Transaktion, die Dateien gehen direkt an verarbeiten().
 * Bleibt danach: nichts in der Datenbank. Kosten: die KI-Auslese der Unterlagen (OpenAI), wie bei einem echten Hochladen.
 * Ausgabe (stdout): JSON { schritte: [{ name, arguments, ui, result }], ressourcen: { uri: html }, gesperrt: [sql …] }.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthaelt kein „staging“).'); process.exit(2);
}

const P = require('./src/db/pool');
const pool = P.pool || P.default || null;

(async () => {
  if (!pool || typeof pool.connect !== 'function') throw new Error('pool.connect fehlt');
  const client = await pool.connect();
  await client.query('BEGIN');
  let sp = 0; const offen = [];
  const gesperrt = [];
  const tq = async (text, params) => {
    const t = typeof text === 'string' ? text : (text && text.text) || '';
    const s = t.trim().toUpperCase();
    if (/^BEGIN|^START TRANSACTION/.test(s)) { const n = 'v' + (++sp); offen.push(n); return client.query('SAVEPOINT ' + n); }
    if (/^COMMIT|^END/.test(s)) { const n = offen.pop(); return n ? client.query('RELEASE SAVEPOINT ' + n) : { rows: [], rowCount: 0 }; }
    if (/^ROLLBACK/.test(s)) { const n = offen.pop(); return n ? client.query('ROLLBACK TO SAVEPOINT ' + n) : { rows: [], rowCount: 0 }; }
    if (/^(LISTEN|NOTIFY|VACUUM)/.test(s)) { gesperrt.push(s.slice(0, 60)); return { rows: [], rowCount: 0 }; }
    return client.query(text, params);
  };
  /* jede Abfrage des Prozesses über die eine Transaktion */
  P.query = tq;
  if (P.transaction) P.transaction = async (fn) => { await tq('BEGIN'); try { const r = await fn({ query: tq }); await tq('COMMIT'); return r; } catch (e) { await tq('ROLLBACK'); throw e; } };
  pool.query = tq;
  pool.connect = async () => ({ query: tq, release: () => {} });

  const email = process.env.KONTO;
  const u = (await tq('SELECT id, role FROM users WHERE email = $1', [email])).rows[0];
  if (!u) throw new Error('Konto fehlt');

  /* Ablage aus, Marktpreisindikation aus */
  const DOK = require('./src/services/mcp/dokumente');
  let ablageN = 0;
  const echteAblage = require('./src/services/dateiAblage');
  /* FIX_MIETAUFSTELLUNG=1 (nur im Speicher, nur dieser Lauf): Befund 10.12.2026 — die Mietaufstellung der Testunterlagen trägt im Kopf
     „Anlage zum Exposé …“, artBestimmen() nimmt dann „expose“ VOR dem Klassifizierer (mietaufstellung, Sicherheit 1), die Mieterliste
     wird nie gelesen. Mit dem Schalter gilt ein sicherer Klassifizierer-Treffer mietaufstellung vor dem Exposé-Kopf. Ohne Schalter: Staging-Code. */
  const fix = process.env.FIX_MIETAUFSTELLUNG === '1' ? { einzelcheck: Object.assign(Object.create(require('./src/services/einzelcheck')), {
    istWertbericht: function (text, name, erk) { if (erk && erk.typ === 'mietaufstellung' && erk.sicherheit >= 0.9) return true; return require('./src/services/einzelcheck').istWertbericht(text, name, erk); } }) } : {};
  DOK._setzeDeps(Object.assign(fix, { ablage: { ablegen: async (uid, o) => ({ id: 'trocken-' + (++ablageN), ordner: echteAblage.ordnerAus ? echteAblage.ordnerAus(o && o.meta && o.meta.art || '') : null, doppelt: false }),
    ordnerAus: echteAblage.ordnerAus, aendern: async () => null } }));
  const AKQ = require('./src/services/mcp/akquise');
  if (AKQ._setzeDeps) AKQ._setzeDeps({ einstellung: async () => false });

  const RPC = require('./src/services/mcpRpc');
  const basis = process.env.APP_URL || 'https://app.staging.dealpilot.immo';
  const z = { user_id: u.id, zugang_id: null, role: u.role || 'user', zustand: {}, dokumente_lesen: true };
  let id = 0;
  const liste = (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} }, z, basis)).result.tools;
  const schritte = [], ressourcen = {};
  const rpc = async (name, args, notiz) => {
    args = args || {};
    if ('bestaetigt' in args || 'bestaetigung' in args) throw new Error('bestaetigt gesperrt: ' + name);
    const def = liste.find((t) => t.name === name);
    const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }, z, basis);
    const ui = def && def._meta && def._meta.ui && def._meta.ui.resourceUri;
    if (ui && !ressourcen[ui]) {
      const rr = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'resources/read', params: { uri: ui } }, z, basis);
      ressourcen[ui] = rr.result && rr.result.contents && rr.result.contents[0];
    }
    const e = { name, arguments: args, ui, notiz, result: r.result || r.error };
    schritte.push(e);
    return e.result;
  };

  /* Vorgang nur in der Transaktion, Dateien direkt an verarbeiten() (statt Hochlade-Link) */
  const dateien = fs.readdirSync(process.env.UNTERLAGEN).filter((f) => /\.pdf$/i.test(f)).sort()
    .map((f) => ({ name: f, mime: 'application/pdf', puffer: fs.readFileSync(path.join(process.env.UNTERLAGEN, f)) }));
  const ins = await tq('INSERT INTO mcp_einlesen (user_id, zugang_id, token_hash, ziel_objekt, neu, link_bis, link_benutzt_am, status, ergebnis) '
    + "VALUES ($1,NULL,$2,NULL,true,NOW() + INTERVAL '30 minutes',NOW(),'liest','{}'::jsonb) RETURNING *", [u.id, DOK.sha(crypto.randomBytes(32).toString('base64url'))]);
  const vorgang = ins.rows[0];
  const t0 = Date.now();
  await DOK.verarbeiten(vorgang, dateien);   /* liest je Datei mit ki.mitKontext (Konto, Endpunkt mcp/einlesen) */
  const lesezeit = Math.round((Date.now() - t0) / 1000);

  const ablauf = require(process.env.ABLAUF);
  let fehler = null;
  try { await ablauf({ rpc, vorgang: vorgang.id, tq }); } catch (e) { fehler = String(e && e.stack || e).slice(0, 800); }

  await client.query('ROLLBACK');
  client.release();
  const aus = JSON.stringify({ vorgang: vorgang.id, dateien: dateien.length, lesezeit_s: lesezeit, schritte, ressourcen, gesperrt, fehler, verworfen: true });
  process.stdout.write(aus, () => process.exit(0));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
