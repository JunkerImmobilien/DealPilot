/* v6360 · Live-Prüfung im Staging-Container: echte Datenbank (nur lesend), nachgebauter Hub im Prozess, Secret nur im Prozess.
   Sucht ein Konto MIT Linie makler und eines OHNE, ruft tools/list und einen lesenden Aufruf über mcpRpc. Schreibt nichts. */
const http = require('http');
const crypto = require('crypto');
const GEHEIM = 'live-pruefer-' + crypto.randomBytes(8).toString('hex');
const out = (ok, t) => console.log((ok ? 'OK ' : 'ROT ') + t);
(async () => {
  const LOG = [];
  const ro = (name) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } });
  const wr = (name, s) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: false, destructiveHint: !!s } });
  const LISTE = [ro('termine'), ro('vorgaenge'), ro('vorgang'), ro('unterschrift_status'), wr('unterschrift_anfordern'), wr('vorhaben_bestaetigen', true), wr('vorgang_anlegen')];
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const soll = crypto.createHmac('sha256', GEHEIM).update(req.headers['x-dp-zeit'] + '.' + b).digest('hex');
    res.writeHead(req.headers['x-dp-signatur'] === soll ? 200 : 401, { 'Content-Type': 'application/json' });
    const j = JSON.parse(b); LOG.push(j.method + ':' + ((j.params && j.params.name) || ''));
    if (j.method === 'tools/list') return res.end(JSON.stringify({ tools: LISTE, produkt: { name: 'Makler-Hub' } }));
    if (j.params.name === 'vorgaenge') return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Nr. 1 Test, Erika Erfunden' }], structuredContent: { vorgaenge: [{ id: 'case_1', nr: 1, titel: 'Test', eigentuemer: 'Erika Erfunden', status: 'aktiv', schritt: '1.2', schritt_titel: 'Erstkontakt', interessenten: 0 }] } }));
    res.end(JSON.stringify({ content: [{ type: 'text', text: 'ok' }], structuredContent: {} }));
  }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + srv.address().port + '/x';
  process.env.HUB_MCP_SECRET = GEHEIM;
  const { query } = require('/app/src/db/pool');
  const Z = require('/app/src/services/zusatzService');
  const RPC = require('/app/src/services/mcpRpc');
  const MK = require('/app/src/services/mcp/makler');
  const u = (await query("SELECT id FROM users ORDER BY created_at DESC LIMIT 400")).rows.map((x) => x.id);
  let mit = null, ohne = null;
  for (const id of u) {
    if (mit && ohne) break;
    let h; try { h = await Z.flowLinienHerkunft(id); } catch (e) { continue; }
    const m = (h.linien || []).indexOf('makler') >= 0;
    if (m && !mit) mit = id; else if (!m && !ohne) ohne = id;
  }
  console.log('INFO Konten gefunden: mit Linie makler ' + (mit ? 'ja' : 'nein') + ', ohne ' + (ohne ? 'ja' : 'nein'));
  const z = (id) => ({ user_id: id, zugang_id: 'live-' + id.slice(0, 8), role: 'user', zustand: {} });
  const rpc = async (id, method, params) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method, params: params || {} }, z(id), 'https://app.staging.dealpilot.immo')).result;
  if (ohne) {
    const t = (await rpc(ohne, 'tools/list')).tools.map((x) => x.name);
    out(t.filter((n) => MK.istMakler(n.replace(/^hub_/, ''))).sort().join() === 'hub_unterschrift_anfordern,hub_unterschrift_status,hub_vorhaben_bestaetigen' && t.indexOf('hub_termine') >= 0, 'Konto ohne Linie makler (echte DB): nur die 3 Unterschrift-Werkzeuge, keine Makler-Werkzeuge, hub_termine da');
    const i = LOG.length; const r = await rpc(ohne, 'tools/call', { name: 'hub_vorgaenge', arguments: {} });
    out(r.isError === true && /Linie Makler/.test(r.content[0].text) && !LOG.slice(i).some((x) => x.indexOf('tools/call') === 0), 'Konto ohne Linie: hub_vorgaenge abgewiesen, Hub nicht gerufen');
  }
  if (mit) {
    const t = (await rpc(mit, 'tools/list')).tools;
    out(['hub_vorgaenge', 'hub_vorgang', 'hub_unterschrift_status', 'hub_unterschrift_anfordern', 'hub_vorhaben_bestaetigen'].every((n) => t.some((x) => x.name === n)), 'Konto mit Linie makler (echte DB): Makler-Werkzeuge gelistet');
    const v = t.find((x) => x.name === 'hub_vorgaenge');
    out(v && v._meta && v._meta.ui.resourceUri === MK.UI_URI, 'hub_vorgaenge mit Ansicht ' + MK.UI_URI);
    const r = await rpc(mit, 'tools/call', { name: 'hub_vorgaenge', arguments: {} });
    out(r.structuredContent && r.structuredContent.art === 'makler_vorgaenge' && !/Erika Erfunden/.test(JSON.stringify(r)), 'hub_vorgaenge: Ansicht-Daten, Name pseudonymisiert');
    const rr = await rpc(mit, 'resources/read', { uri: MK.UI_URI });
    out(rr && rr.contents && /<!doctype html>/i.test(rr.contents[0].text), 'resources/read der Makler-Ansicht im Container');
  }
  srv.close();
  console.log('ENDE');
  process.exit(0);
})().catch((e) => { console.log('ROT Ausnahme ' + String(e && e.message).slice(0, 300)); process.exit(1); });
