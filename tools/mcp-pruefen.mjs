#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-pruefen.mjs — v5860 · DealPilot für Claude (MCP-Connector)
   A  ohne Datenbank, an den ECHTEN Dateien (services/mcpWerkzeuge.js, mcpZugang.js, routes/mcpServer.js):
      Werkzeugliste (jedes Bot-Werkzeug ausser dem ersetzten PDF, die eigenen, KEIN Lösch-Werkzeug,
      Lesen readOnly, Schreiben/Kosten nicht, Kosten mit bestaetigt), PDF nur neues Design, PKCE nach
      RFC 7636 Anhang B, Rückleitungsadressen, Download-Links laufen nach 15 Minuten ab, JSON-RPC
      (initialize, tools/list, unbekannte Methode, Hinweise ohne Antwort), Vorschau-Eintrag 'mcp'.
      Gegenprobe: dieselbe Listenprüfung gegen manipulierte Kopien - jede muss ROT werden.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-pruefen.live.cjs per stdin):
      OAuth über die öffentliche Adresse (Registrieren, authorize, PKCE falsch/richtig, Code nur einmal,
      Erneuern rotierend, Trennen), /mcp ohne Token 401 mit WWW-Authenticate, Vorschau-Sperre 403,
      jedes eigene Werkzeug am echten Kern, fremdes Objekt nicht sichtbar, Kosten ohne Bestätigung nicht
      ausgeführt, PDF als Link, Protokoll ohne Inhalte. Legt Testkonten @mcp-pruefer.dealpilot.test an
      und räumt sie im finally ab.
   Aufruf:  node tools/mcp-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* Module umlenken: keine Datenbank, fehlende Pakete als Attrappe (wie ki-deckel-pruefen) */
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') {
    return { query: async () => { throw new Error('keine Datenbank in Teil A'); } };
  }
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};

const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const Z = require(B('services/mcpZugang.js'));
const BOT = require(B('services/agentWerkzeuge.js'));
const S = { _bearbeiten: require(B('services/mcpRpc.js')).bearbeiten };

console.log('A  Werkzeugliste (services/mcpWerkzeuge.js gegen agentWerkzeuge.js)');
function listePruefen(tools, bot, still) {
  const f = [];
  const t = (b, x) => { f.push([!!b, x]); };
  const namen = new Set(tools.map((x) => x.name));
  t(tools.length === namen.size, 'Namen eindeutig (' + tools.length + ' Werkzeuge)');
  t(tools.every((x) => /^[a-zA-Z0-9_-]{1,64}$/.test(x.name)), 'Namen nach MCP-Regel [a-zA-Z0-9_-]');
  const fehlt = bot.filter((w) => !W.AUSGELASSEN[w.name] && !namen.has(w.name)).map((w) => w.name);
  t(!fehlt.length, 'jedes Bot-Werkzeug ist dabei' + (fehlt.length ? ' (fehlt: ' + fehlt.join(', ') + ')' : ''));
  t(W.EIGENE.every((e) => namen.has(e.name)), 'eigene Werkzeuge dabei: ' + W.EIGENE.map((e) => e.name).join(', '));
  const loesch = tools.filter((x) => /loesch|lösch|delete|entfern|remove/i.test(x.name));
  t(!loesch.length, 'kein Lösch-Werkzeug' + (loesch.length ? ' (' + loesch.map((x) => x.name).join(', ') + ')' : ''));
  const stufe = {}; bot.forEach((w) => { stufe[w.name] = w.stufe; });
  const falsch = tools.filter((x) => {
    const s = stufe[x.name] || 'lesen';
    const ro = x.annotations && x.annotations.readOnlyHint;
    return s === 'lesen' ? ro !== true : ro !== false;
  }).map((x) => x.name);
  t(!falsch.length, 'readOnlyHint: Lesen true, Schreiben und Kosten false' + (falsch.length ? ' (falsch: ' + falsch.join(', ') + ')' : ''));
  const kostet = tools.filter((x) => stufe[x.name] === 'kostet');
  t(kostet.length >= 2 && kostet.every((x) => x.inputSchema && x.inputSchema.properties && x.inputSchema.properties.bestaetigt),
    'kostenpflichtige Werkzeuge (' + kostet.map((x) => x.name).join(', ') + ') tragen bestaetigt');
  t(tools.every((x) => x.inputSchema && x.inputSchema.type === 'object' && x.description), 'jedes Werkzeug mit inputSchema (object) und Beschreibung');
  return f;
}
const rot = (f) => f.filter((x) => !x[0]).length;
const echt = W.liste();
listePruefen(echt, BOT.WERKZEUGE).forEach((x) => ok(x[0], x[1]));
const pdf = Object.values(W.PDF_ARTEN).map((a) => a.art);
ok(pdf.every((a) => /^dok_/.test(a) || a === 'marktbericht_profi'), 'PDF nur einheitliche Dokumente und Profi-Bericht: ' + pdf.join(', '));
ok(!pdf.some((a) => ['investment', 'investment_dunkel', 'bank', 'bank_kurz', 'bankexport', 'marktbericht', 'dok_vermoegen'].indexOf(a) >= 0),
  'kein altes jsPDF-Design (investment, bank, marktbericht …) und kein Vermögen & Haushalt');
ok(!!W.finde('pdf_erstellen') && W.finde('pdf_erstellen') === W.EIGENE.find((e) => e.name === 'pdf_erstellen') && W.finde('pdf_erstellen').fn !== BOT.finde('pdf_erstellen').fn, 'pdf_erstellen wird gefunden und ist das eigene (Link statt Telegram-Datei)');
ok(W.EIGENE.every((e) => W.finde(e.name) === e), 'jedes eigene Werkzeug wird von finde() gefunden');
ok(W.finde('objekt_loeschen') === null && W.finde('gibtsnicht') === null, 'unbekanntes Werkzeug wird nicht gefunden');

console.log('A  Gegenprobe Werkzeugliste (je eine Manipulation muss ROT werden)');
const manip = [
  ['Lösch-Werkzeug ergänzt', (l) => l.concat([{ name: 'objekt_loeschen', description: 'x', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: false } }])],
  ['bestaetigt beim Kosten-Werkzeug entfernt', (l) => l.map((x) => x.name === 'marktbericht_abrufen' ? Object.assign({}, x, { inputSchema: { type: 'object', properties: {} } }) : x)],
  ['Schreiben als readOnly markiert', (l) => l.map((x) => x.name === 'felder_aendern' ? Object.assign({}, x, { annotations: Object.assign({}, x.annotations, { readOnlyHint: true }) }) : x)],
  ['Bot-Werkzeug fehlt', (l) => l.filter((x) => x.name !== 'objekte_liste')],
  ['Name doppelt', (l) => l.concat([l[0]])]
];
manip.forEach(([text, fn]) => ok(rot(listePruefen(fn(JSON.parse(JSON.stringify(echt))), BOT.WERKZEUGE)) > 0, 'Gegenprobe rot: ' + text));

console.log('A  Anmeldung (services/mcpZugang.js)');
{
  /* PKCE S256: BASE64URL(SHA256(verifier)) ohne Auffüllung - gegen Nodes eigenes base64url gerechnet, an 20 Zufallswerten */
  const crypto = await import('node:crypto');
  let gleich = true;
  for (let i = 0; i < 20; i++) {
    const v = crypto.randomBytes(48).toString('base64url');
    if (Z.s256(v) !== crypto.createHash('sha256').update(v).digest('base64url') || /=/.test(Z.s256(v))) gleich = false;
  }
  ok(gleich, 'PKCE S256 = base64url(sha256(verifier)) ohne Auffüllung (20 Zufallswerte)');
}
ok(Z.rueckleitungOk('https://claude.ai/api/mcp/auth_callback'), 'Rückleitung https (claude.ai) erlaubt');
ok(Z.rueckleitungOk('http://localhost:6274/oauth/callback') && Z.rueckleitungOk('http://127.0.0.1:9/cb'), 'http nur für localhost/127.0.0.1');
ok(!Z.rueckleitungOk('http://boese.example/cb') && !Z.rueckleitungOk('javascript:alert(1)') && !Z.rueckleitungOk('https://a.example/cb#x')
  && !Z.rueckleitungOk('https://u:p@a.example/cb'), 'abgewiesen: http fremd, javascript:, Fragment, Zugangsdaten');
ok(Z.ACCESS_S === 3600 && Z.REFRESH_TAGE === 60, 'Zugangs-Token 1 h, Erneuerung 60 Tage');
const zsrc = fs.readFileSync(B('services/mcpZugang.js'), 'utf8');
ok(!/INSERT INTO mcp_tokens[^;]*\$1[^;]*access_token|token_hash, zugang_id, art, expires_at\) VALUES \(\$1/.test(zsrc) || /sha256\(access\)/.test(zsrc) && /sha256\(refresh\)/.test(zsrc), 'Token nur als SHA-256 gespeichert');
ok(/sha256\(code\)/.test(zsrc) && !/INSERT INTO mcp_codes[^;]*\bcode\b,/.test(zsrc), 'Code nur als SHA-256 gespeichert');

console.log('A  Downloads (15 Minuten)');
const dl = W.downloadAblegen('u1', Buffer.from('%PDF-1.4 test'), 'Test.pdf', 'application/pdf');
ok(!!W.downloadHolen(dl.token), 'frischer Link liefert die Datei');
ok(dl.token.length >= 40, 'Link-Token mit 32 Zufallsbytes');
W._downloadAltern(dl.token, 16 * 60 * 1000);
ok(W.downloadHolen(dl.token) === null, 'nach 16 Minuten ist der Link tot');
ok(W.downloadHolen('erfunden') === null, 'erfundener Link liefert nichts');

console.log('A  JSON-RPC (services/mcpRpc.js)');
const z0 = { user_id: 'u1', zugang_id: 1, zustand: {} };
const ini = await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pruefer' } } }, z0, 'https://x');
ok(ini && ini.result && ini.result.protocolVersion === '2025-06-18' && ini.result.capabilities.tools && ini.result.serverInfo.name === 'dealpilot', 'initialize: Version, Werkzeuge, Servername');
const ini2 = await S._bearbeiten({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } }, z0, 'https://x');
ok(ini2.result.protocolVersion === '2025-06-18', 'unbekannte Protokollversion: Server nennt seine');
const tl = await S._bearbeiten({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, z0, 'https://x');
ok(tl.result && Array.isArray(tl.result.tools) && tl.result.tools.length === echt.length, 'tools/list liefert ' + echt.length + ' Werkzeuge');
const um = await S._bearbeiten({ jsonrpc: '2.0', id: 4, method: 'gibt/es/nicht' }, z0, 'https://x');
ok(um.error && um.error.code === -32601, 'unbekannte Methode: -32601');
ok((await S._bearbeiten({ jsonrpc: '2.0', method: 'notifications/initialized' }, z0, 'https://x')) === null, 'Hinweis ohne id: keine Antwort');
const kaputt = await S._bearbeiten({ id: 5, method: 'ping' }, z0, 'https://x');
ok(kaputt.error && kaputt.error.code === -32600, 'ohne jsonrpc 2.0: -32600');
const kost = await W.aufrufen({ user_id: 'u1', zugang_id: 1, zustand: {} }, 'marktbericht_abrufen', { stufe: 3 }, 'https://x');
ok(kost.ergebnis && kost.ergebnis.nicht_ausgefuehrt === true, 'Kosten ohne bestaetigt: nicht ausgeführt (ohne Datenbank, ohne Abruf)');
const kost2 = await W.aufrufen({ user_id: 'u1', zugang_id: 1, zustand: {} }, 'marktbericht_abrufen', { bestaetigt: true }, 'https://x');
ok(kost2.ergebnis && kost2.ergebnis.nicht_ausgefuehrt === true && /Preisansage/.test(kost2.ergebnis.hinweis), 'Kosten mit bestaetigt, aber ohne Preisansage: nicht ausgeführt');
const alt = await W.aufrufen({ user_id: 'u1', zugang_id: 1, zustand: { angebot: { objekt: 'x', stufe: 3, zeit: Date.now() - 31 * 60 * 1000 } } }, 'marktbericht_abrufen', { bestaetigt: true }, 'https://x');
ok(alt.ergebnis && alt.ergebnis.nicht_ausgefuehrt === true, 'Preisansage älter als 30 Minuten gilt nicht mehr');

console.log('A  Vorschau und Montage');
const vf = JSON.parse(fs.readFileSync(path.join(WURZEL, 'backend/src/services/vorschau-funktionen.json'), 'utf8')).funktionen.find((e) => e.schluessel === 'mcp');
ok(!!vf && vf.frei_fuer.indexOf('admin') >= 0 && vf.frei_fuer.length <= 2, "Vorschau-Funktion 'mcp' (Admin und Freigabeliste)");
const idx = fs.readFileSync(B('index.js'), 'utf8');
ok(idx.indexOf("app.use(require('./routes/mcpServer'))") >= 0 && idx.indexOf("app.use(require('./routes/mcpServer'))") < idx.indexOf('app.use(cors('), 'mcpServer vor cors() montiert');
ok(idx.indexOf("app.use(require('./routes/mcpServer'))") < idx.indexOf('app.use(limiter)'), 'mcpServer vor dem allgemeinen Limiter (Limit je Zugang)');
const srv = fs.readFileSync(B('routes/mcpServer.js'), 'utf8');
ok(/vorschau\.darf\([^)]*'mcp'\)/.test(srv) && srv.indexOf("vorschau.darf") < srv.indexOf('rateOk(z.zugang_id)'), '/mcp fragt die Vorschau vor jeder Arbeit');
ok(/WWW-Authenticate/.test(srv) && /resource_metadata=/.test(srv), '401 mit WWW-Authenticate und resource_metadata');

/* ── B · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') { ok(false, '--live nur gegen Staging (116.203.214.11)'); }
  else {
    console.log('B  Staging, echte Datenbank und öffentliche Adresse (Testkonten werden abgeräumt)');
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-pruefen.live.cjs'), 'utf8');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
    for (const l of zeilen) {
      if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; }
      ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1));
    }
    if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
