/* v6570 · Live-Prüfung im Staging-Container: echter Code im Image, echte Datenbank (nur lesend, ein vorhandenes Konto),
   nachgebauter Hub 0.49.0 im Prozess (Secret nur im Prozess). Kein echter Hub, keine WhatsApp, nichts geschrieben.
   Aufruf: node tools/mcp-hub-assistent-pruefen.mjs --live (schickt diese Datei per ssh in den Container) */
const http = require('http');
const crypto = require('crypto');
const GEHEIM = 'live-pruefer-' + crypto.randomBytes(8).toString('hex');
const out = (ok, t) => console.log((ok ? 'OK ' : 'ROT ') + t);
(async () => {
  const LOG = [];
  const wz = (name, lesend, sendet) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: { nr: { type: 'integer' }, bereich: { type: 'string' } } },
    annotations: { readOnlyHint: !!lesend, destructiveHint: !!sendet, openWorldHint: !!sendet } });
  const LISTE = [wz('termine', true), wz('entwurf_senden', false, true), wz('vorhaben_bestaetigen', false, true), wz('vorschlaege', true), wz('vorschlag_annehmen'), wz('vorschlag_ablehnen'),
    wz('nachrichten', true), wz('nachricht_antworten'), wz('einrichtung_start', true), wz('einrichtung_auswahl'), wz('einrichtung_weiter', true), wz('einrichtung_zugang'), wz('einrichtung_eintragen')];
  const LINK = 'https://hub.beispiel.example/#/zugang/eyJmIjoiZiJ9.0171234567890abcdef';
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const soll = crypto.createHmac('sha256', GEHEIM).update(req.headers['x-dp-zeit'] + '.' + b).digest('hex');
    res.writeHead(req.headers['x-dp-signatur'] === soll ? 200 : 401, { 'Content-Type': 'application/json' });
    const j = JSON.parse(b); LOG.push(j.method + ':' + ((j.params && j.params.name) || ''));
    if (j.method === 'tools/list') return res.end(JSON.stringify({ tools: LISTE, produkt: { name: 'Makler-Hub' } }));
    const n = j.params.name;
    if (n === 'vorschlaege') return res.end(JSON.stringify({ content: [{ type: 'text', text: '1. Termin mit Erika Erfunden (+49 151 9876543). Annehmen mit vorschlag_annehmen.' }],
      structuredContent: { vorschlaege: [{ nr: 1, id: 'vs_1', art: 'termin', titel: 'Termin mit Erika Erfunden', von: { name: 'Erika Erfunden', telefon: '+49 151 9876543', email: '' }, kanal: 'whatsapp',
        datum: new Date().toISOString(), auszug: 'Hallo, Erika hier', zusammenfassung: '', termin: { zweck: 'Termin', dauer_min: 60, gewuenscht: [], alternativen: [] }, vorgang: null, status: 'offen' }] } }));
    if (n === 'einrichtung_zugang') return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Sicherer Link: ' + LINK }], structuredContent: { zugang: { bereich: 'mail', anbieter: 'imap', link: LINK, felder: [{ name: 'IMAP_PASS', label: 'Passwort', eingetragen: false }] } } }));
    if (n === 'einrichtung_start') return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Fragen. Danach einrichtung_auswahl.' }], structuredContent: { leistung: ['x'], fragen: [{ bereich: 'mail', name: 'Postfach', frage: 'Welches?', optionen: [{ id: 'imap', name: 'IMAP' }, { id: 'keins', name: 'Brauche ich nicht' }] }] } }));
    res.end(JSON.stringify({ content: [{ type: 'text', text: 'ausgeführt' }], structuredContent: {} }));
  }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + srv.address().port + '/x';
  process.env.HUB_MCP_SECRET = GEHEIM;
  const { query } = require('/app/src/db/pool');
  const RPC = require('/app/src/services/mcpRpc');
  const HA = require('/app/src/services/mcp/hubAssistent');
  const id = (await query("SELECT id FROM users WHERE role <> 'admin' ORDER BY created_at DESC LIMIT 1")).rows[0].id;
  const z = { user_id: id, zugang_id: 'live-6570', role: 'user', zustand: {} };
  let n = 0;
  const rpc = async (method, params) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++n, method, params: params || {} }, z, 'https://app.staging.dealpilot.immo')).result;
  const ini = await rpc('initialize', { protocolVersion: '2025-06-18' });
  out(ini && ini.serverInfo && ini.serverInfo.version === '6570', 'Server-Version im Container ' + (ini && ini.serverInfo && ini.serverInfo.version));
  const l = (await rpc('tools/list')).tools.map((t) => t.name);
  out(['hub_vorschlaege', 'hub_vorschlag_annehmen', 'hub_einrichtung_start', 'hub_einrichtung_zugang'].every((x) => l.indexOf(x) >= 0) && l.indexOf('einrichtung_gefuehrt') >= 0 && !l.some((x) => x === 'vorschlaege'),
    'tools/list mit echtem Konto: hub_* der Hub-0.49-Werkzeuge, DealPilots einrichtung_gefuehrt daneben (' + l.length + ' Werkzeuge)');
  const v = await rpc('tools/call', { name: 'hub_vorschlaege', arguments: {} });
  const s = JSON.stringify(v);
  out(v.structuredContent && v.structuredContent.art === 'hub_vorschlaege' && !/Erika|9876543/.test(s) && /\[Name \d+\]/.test(s) && /hub_vorschlag_annehmen/.test(s), 'hub_vorschlaege: Ansicht, geschwärzt, Werkzeugname mit hub_');
  const vor = LOG.length;
  const a = await rpc('tools/call', { name: 'hub_vorschlag_annehmen', arguments: { nr: 1 } });
  out(LOG.length === vor && a.structuredContent && a.structuredContent.bestaetigung_noetig === true && /Kalender/.test(a.structuredContent.frage), 'hub_vorschlag_annehmen: erst Rückfrage, Hub nicht gerufen');
  const e = await rpc('tools/call', { name: 'hub_einrichtung_eintragen', arguments: { bereich: 'mail', werte: { IMAP_PASSWORT: 'x' } } });
  out(e.isError === true && LOG.length === vor, 'einrichtung_eintragen mit Passwort abgewiesen, Hub nicht gerufen');
  const zg = await rpc('tools/call', { name: 'hub_einrichtung_zugang', arguments: { bereich: 'mail' } });
  out(zg.structuredContent && zg.structuredContent.zugang.link === LINK, 'einrichtung_zugang: Link unverändert');
  const rd = await rpc('resources/read', { uri: HA.UI_URI });
  out(rd && rd.contents && /DealPilot Hub/.test(rd.contents[0].text), 'resources/read ' + HA.UI_URI);
  console.log('INFO Hub-Aufrufe im Prozess: ' + LOG.join(', '));
  console.log('ENDE');
  srv.close();
  process.exit(0);
})().catch((e) => { console.log('ROT Ausnahme ' + e.message); console.log('ENDE'); process.exit(1); });
