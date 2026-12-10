'use strict';
/**
 * tools/video-mcp-daten.cjs · Videos 10.12.2026 (Werbefilm v2 Westerallee, Quick-Check im Connector) — NUR STAGING,
 * läuft IM Backend-Container und ruft den echten MCP-Server (services/mcpRpc.js) als ein bestehendes Konto auf, NUR LESEND:
 *   docker cp tools/video-mcp-daten.cjs dealpilot-backend:/app/video-mcp-daten.cjs
 *   docker exec -e KONTO=beispiel@landing-beispiel.dealpilot.test -e AUFRUFE='[{"name":"objekte_liste"}]' \
 *     dealpilot-backend node /app/video-mcp-daten.cjs > ergebnis.json
 *
 * Warum: Marcel braucht am 10.12. seine Bildschirme, die Filme entstehen ohne Bildschirmaufnahme. Die Ansichten werden
 * headless mit den ECHTEN Werkzeug-Ergebnissen gerendert (wie die Prüfer im simulierten Host), die Zahlen kommen nur hier her.
 *
 * Sperren: nur Staging (APP_URL), nur Werkzeuge mit stufe 'lesen' (mcpWerkzeuge bzw. eigene WERKZEUG-Definition) und nie ein
 * Aufruf mit bestaetigt/bestaetigung. Ein schreibendes Werkzeug ohne bestaetigt liefert nur seine Rückfrage (frage, vorschau,
 * naechster_aufruf), das ist erlaubt, wenn es ausdrücklich in RUECKFRAGE_ERLAUBT steht. Ausgabe: JSON [{name, arguments,
 * result}] auf stdout, sonst nichts. Gibt nie ein Passwort oder Token aus.
 */
const { query } = require('./src/db/pool');

if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_URL || '')) {
  console.error('ABBRUCH: nur auf Staging (APP_URL enthaelt kein „staging“).'); process.exit(2);
}
const RUECKFRAGE_ERLAUBT = new Set(['quickcheck_uebernehmen', 'unterlagen_hochladen', 'einlesen_uebernehmen']);

(async () => {
  const email = process.env.KONTO;
  const aufrufe = JSON.parse(process.env.AUFRUFE || '[]');
  const u = (await query('SELECT id, role FROM users WHERE email = $1', [email])).rows[0];
  if (!u) { console.error('Konto fehlt'); process.exit(1); }
  const RPC = require('./src/services/mcpRpc');
  const W = require('./src/services/mcpWerkzeuge');
  const z = { user_id: u.id, zugang_id: null, role: u.role || 'user', zustand: {}, dokumente_lesen: process.env.DOKUMENTE === '1' };
  const basis = process.env.APP_URL || 'https://app.staging.dealpilot.immo';
  const aus = [];
  let id = 0;
  const liste = (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} }, z, basis)).result.tools;
  for (const a of aufrufe) {
    const args = a.arguments || {};
    if ('bestaetigt' in args || 'bestaetigung' in args) { aus.push({ name: a.name, fehler: 'bestaetigt gesperrt' }); continue; }
    if (a.name === 'resources/read') {
      const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'resources/read', params: { uri: args.uri } }, z, basis);
      aus.push({ name: a.name, arguments: args, result: r.result || r.error }); continue;
    }
    const def = liste.find((t) => t.name === a.name);
    const f = W.finde && W.finde(a.name);
    const lesend = (def && def.annotations && def.annotations.readOnlyHint === true) || (f && f.stufe === 'lesen');
    if (!def) { aus.push({ name: a.name, fehler: 'nicht in tools/list' }); continue; }
    if (!lesend && !RUECKFRAGE_ERLAUBT.has(a.name)) { aus.push({ name: a.name, fehler: 'nicht lesend, gesperrt' }); continue; }
    const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: a.name, arguments: args } }, z, basis);
    aus.push({ name: a.name, arguments: args, ui: def._meta && def._meta.ui && def._meta.ui.resourceUri, result: r.result || r.error });
  }
  /* erst nach dem Leeren der Pipe beenden: process.exit direkt danach kappte am 10.12. bei 64 KB */
  process.stdout.write(JSON.stringify(aus), () => process.exit(0));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
