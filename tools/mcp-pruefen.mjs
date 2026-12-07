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

/* Module umlenken: keine Datenbank, fehlende Pakete als Attrappe (wie ki-deckel-pruefen).
   v5930 · EIN Pool-Ersatz für alle Module, dessen Antwort ein Prüfabschnitt setzen kann (POOL._q); sonst wirft er. */
const POOL = { _q: async () => { throw new Error('keine Datenbank in Teil A'); } };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') {
    return POOL;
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
const RPC = require(B('services/mcpRpc.js'));
const S = { _bearbeiten: RPC.bearbeiten };
const HUB = require(B('services/mcpHub.js'));
/* v6180 · hub_linien und hub_linien_setzen sind EIGENE Werkzeuge mit der Vorsilbe hub_ (services/mcp/linien.js); „vom Hub“ heißt deshalb mcpHub.istHub, nicht /^hub_/ */
const vomHub = (n) => HUB.istHub(n);
const RECHTE = require(B('services/mcpRechte.js'));
const SW = require(B('services/mcpSchwaerzen.js'));
/* v5900 · Plan je Prüfkonto (statt Datenbank): Merkmale wie Migration 140 */
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
const PLAENE = { u1: { plan_id: 'pro', plan_features: ALLE } };
RPC._setzePlanLeser(async (uid) => PLAENE[uid] || { plan_id: 'free', plan_features: { mcp_lesen: false, mcp_schreiben: false, mcp_pdf: false } });
delete process.env.HUB_MCP_SECRET; delete process.env.MCP_HUB_MIN_PLAN;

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
  const stufe = {}; bot.forEach((w) => { stufe[w.name] = w.stufe; }); W.EIGENE.forEach((w) => { stufe[w.name] = w.stufe; });   /* v6000 · eigene Schreib-Werkzeuge (mcp/weitere.js) */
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
/* v6520 · Partner-Werkzeuge (services/mcp/partner.js) sieht nur ein Konto mit Partner-Paket bzw. ein Berater im Team: die Prüfkonten ohne reseller nicht */
const PARTNER = require(B('services/mcp/partner.js'));
const echtOhnePartner = echt.filter((t) => !PARTNER.istPartnerWerkzeug(t.name));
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
ok(ini && ini.result && ini.result.protocolVersion === '2025-06-18' && ini.result.capabilities.tools && ini.result.serverInfo.name === 'DealPilot' && ini.result.serverInfo.title === 'DealPilot', 'initialize: Version, Werkzeuge, Servername DealPilot');
/* v6400 · Marcel 07.12.2026: „Immer nur das DealPilot-Logo. Nicht diesen Pfeil.“ Nur dp-logo-quadrat (Rahmen-Logo auf Obsidian), nie dp-pwa (Pfeil) oder dp-symbol */
const logoNurDealPilot = (ic) => Array.isArray(ic) && ic.filter((i) => /^https:\/\/x\/assets\/dp-logo-quadrat-\d+\.png$/.test(i.src) && i.mimeType === 'image/png' && Array.isArray(i.sizes)).length >= 2
  && ic.every((i) => /^https:\/\/x\/assets\/dp-logo-quadrat(-\d+\.png|\.svg)$/.test(i.src) && Array.isArray(i.sizes)) && !ic.some((i) => /dp-pwa|dp-symbol/.test(i.src));
{ const si = ini.result.serverInfo; ok(si.websiteUrl === 'https://dealpilot.immo' && logoNurDealPilot(si.icons), 'initialize: websiteUrl und nur das DealPilot-Logo (dp-logo-quadrat 192/512 PNG und SVG, kein Pfeil, MCP 2025-11-25)');
  ok(!logoNurDealPilot(si.icons.concat([{ src: 'https://x/assets/dp-symbol.svg', mimeType: 'image/svg+xml', sizes: ['any'] }])) && !logoNurDealPilot([{ src: 'https://x/assets/dp-pwa-192.png', mimeType: 'image/png', sizes: ['192x192'] }, { src: 'https://x/assets/dp-pwa-512.png', mimeType: 'image/png', sizes: ['512x512'] }]),
    'Gegenprobe: Pfeil-Symbol (dp-symbol.svg bzw. dp-pwa) in den icons wird ROT'); }
ok(/info@dealpilot\.immo/.test(ini.result.instructions) && /\[Name 1\]/.test(ini.result.instructions), 'initialize: Kontakt info@dealpilot.immo und Platzhalter-Regel in den Instruktionen');
const ini2 = await S._bearbeiten({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } }, z0, 'https://x');
ok(ini2.result.protocolVersion === RPC.VERSIONEN[0], 'unbekannte Protokollversion: Server nennt seine (' + RPC.VERSIONEN[0] + ')');
/* v6400 · ansicht_rueckmeldung ist nur für Ansichten sichtbar (_meta.ui.visibility ['app']): gezählt wird, was das Modell sieht */
const nurModell = (t) => !(t && t._meta && t._meta.ui && Array.isArray(t._meta.ui.visibility) && t._meta.ui.visibility.indexOf('model') < 0);
const tlRoh = await S._bearbeiten({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, z0, 'https://x');
const tl = { result: { tools: tlRoh.result.tools.filter(nurModell) } };
ok(tl.result && Array.isArray(tl.result.tools) && tl.result.tools.length === echtOhnePartner.length, 'tools/list liefert ' + echtOhnePartner.length + ' Werkzeuge für das Modell (ohne die ' + (echt.length - echtOhnePartner.length) + ' Partner-Werkzeuge)');
{ PLAENE.u1p = { plan_id: 'partner', plan_features: Object.assign({ reseller: true }, ALLE) };
  const tlP = (await S._bearbeiten({ jsonrpc: '2.0', id: 31, method: 'tools/list' }, { user_id: 'u1p', zugang_id: 9, zustand: {} }, 'https://x')).result.tools.filter(nurModell);
  ok(tlP.length === echt.length && PARTNER.NAMEN.every((n) => tlP.some((t) => t.name === n)), 'v6520: Konto mit Partner-Paket sieht alle ' + echt.length + ' Werkzeuge, darunter ' + PARTNER.NAMEN.join(', '));
  const rP = await S._bearbeiten({ jsonrpc: '2.0', id: 32, method: 'tools/call', params: { name: 'partner_cockpit', arguments: {} } }, z0, 'https://x');
  ok(rP.result && rP.result.isError === true && /Paket Partner/.test(rP.result.content[0].text), 'v6520: partner_cockpit ohne Partner-Paket abgewiesen'); }
{ const ar = tlRoh.result.tools.filter((t) => !nurModell(t));
  ok(ar.length === 1 && ar[0].name === 'ansicht_rueckmeldung' && ar[0]._meta.ui.visibility.join() === 'app' && ar[0].annotations.readOnlyHint === true, 'v6400: dazu genau ein Werkzeug nur für Ansichten (ansicht_rueckmeldung, nur lesend)'); }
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


/* ── A · v5900 Rechte und Hub (nachgebauter Hub auf 127.0.0.1, nie der echte) ── */
console.log('A  Rechte je Plan-Merkmal (services/mcpRechte.js)');
ok(RECHTE.darf('objekte_liste', 'lesen', { lesen: true }) && !RECHTE.darf('objekte_liste', 'lesen', { lesen: false }), 'Lesen nur mit mcp_lesen');
ok(!RECHTE.darf('felder_aendern', 'schreiben', { lesen: true, schreiben: false }) && RECHTE.darf('felder_aendern', 'schreiben', { schreiben: true }), 'Schreiben nur mit mcp_schreiben');
ok(!RECHTE.darf('pdf_erstellen', 'lesen', { lesen: true, pdf: false }) && RECHTE.darf('pdf_erstellen', 'lesen', { pdf: true }), 'PDF nur mit mcp_pdf');
ok(RECHTE.darf('hilfe_suchen', 'lesen', {}) && RECHTE.darf('pakete_und_preise', 'lesen', {}), 'Hilfe und Pakete immer');
ok(RECHTE.bereiche('admin', {}).lesen && !RECHTE.bereiche('user', { vivi: true }).lesen, 'Admin alles, unbekanntes Merkmal = false');
const mig = fs.readFileSync(path.join(WURZEL, 'backend/migrations/140_mcp_rechte.sql'), 'utf8');
ok(/mcp_lesen": true, "mcp_schreiben": true, "mcp_pdf": true[^;]*'starter', 'investor', 'pro', 'partner'/.test(mig) && /mcp_lesen": false[^;]*'free'/.test(mig), 'Migration 140: bezahlte Pakete alle drei Merkmale, Free keins');
ok(!/'investor'|'pro'|'starter'|'partner'/.test(fs.readFileSync(B('services/mcpRechte.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'mcpRechte.js führt keine Plannamen');
const hubSrc = fs.readFileSync(B('services/mcpHub.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
ok(!/Makler-Hub/.test(hubSrc) && !/Makler-Hub/.test(fs.readFileSync(B('services/mcpRpc.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'kein Produktname „Makler-Hub“ fest im Code (Name kommt vom Hub, Rückfall „Hub“)');
ok(!/console\.(log|error)\([^)]*secret/i.test(hubSrc), 'Secret wird nie ausgegeben');

console.log('A  Connector ab Investor (mcp-investor-1, Migration 146, Marcel 04.12.2026 „erst ab investor“)');
{
  /* Merkmale je Plan, wie die Datenbank sie nach 140 und 146 hält: jsonb || in Dateireihenfolge nachgebaut */
  const merk = {};
  const migs = fs.readdirSync(path.join(WURZEL, 'backend/migrations')).filter((f) => /\.sql$/.test(f)).sort()
    .filter((f) => /mcp_lesen/.test(fs.readFileSync(path.join(WURZEL, 'backend/migrations', f), 'utf8')));
  ok(migs.indexOf('140_mcp_rechte.sql') === 0 && migs.indexOf('146_mcp_ab_investor.sql') > 0, 'Migrationen mit mcp_lesen: ' + migs.join(', '));
  migs.forEach((f) => {
    const sql = fs.readFileSync(path.join(WURZEL, 'backend/migrations', f), 'utf8').replace(/--[^\n]*/g, '');
    const re = /UPDATE plans SET features = COALESCE\(features, '\{\}'::jsonb\) \|\| '(\{[^']*\})'::jsonb\s+WHERE id IN \(([^)]*)\)/g;
    let m; while ((m = re.exec(sql))) { const j = JSON.parse(m[1]); m[2].replace(/'([a-z]+)'/g, (x, id) => { merk[id] = Object.assign(merk[id] || {}, j); }); }
  });
  const hat = (id) => !!(merk[id] && merk[id].mcp_lesen === true && merk[id].mcp_schreiben === true && merk[id].mcp_pdf === true);
  const nein = (id) => !!(merk[id] && merk[id].mcp_lesen === false && merk[id].mcp_schreiben === false && merk[id].mcp_pdf === false);
  ok(hat('investor') && hat('pro') && hat('partner'), 'Investor, Pro, Partner: alle drei Merkmale true');
  ok(nein('starter') && nein('free'), 'Starter und Free: alle drei Merkmale ausdrücklich false');
  ok(nein('business') && nein('enterprise'), 'Business und Enterprise: ausdrücklich false');
  const m146 = fs.readFileSync(path.join(WURZEL, 'backend/migrations/146_mcp_ab_investor.sql'), 'utf8').replace(/--[^\n]*/g, '');
  ok(/SET is_active = FALSE, is_listed = FALSE WHERE id IN \('business', 'enterprise'\)/.test(m146) && !/DELETE/i.test(m146), 'Business und Enterprise nur inaktiv, nicht gelöscht');
  PLAENE['u-starter'] = { plan_id: 'starter', plan_features: merk.starter };
  PLAENE['u-investor'] = { plan_id: 'investor', plan_features: merk.investor };
  const zs = (uid) => ({ user_id: uid, zugang_id: 7, role: 'user', zustand: {} });
  const lS = (await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zs('u-starter'), 'https://x')).result.tools.map((t) => t.name);
  const lI = (await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zs('u-investor'), 'https://x')).result.tools.map((t) => t.name);
  ok(lS.indexOf('objekte_liste') < 0 && lS.indexOf('hilfe_suchen') >= 0 && lS.indexOf('pakete_und_preise') >= 0, 'Starter: tools/list nur Hilfe und Pakete (' + lS.length + ' Werkzeuge)');
  ok(lI.indexOf('objekte_liste') >= 0 && lI.indexOf('felder_aendern') >= 0 && lI.indexOf('pdf_erstellen') >= 0, 'Investor: tools/list mit Lesen, Schreiben, PDF (' + lI.length + ' Werkzeuge)');
  const rS = (await S._bearbeiten({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'objekte_liste', arguments: {} } }, zs('u-starter'), 'https://x'));
  let jS = {}; try { jS = JSON.parse(rS.result.content[0].text); } catch (e) {}
  ok(!rS.error && rS.result.isError === true && jS.gesperrt === 'paket' && jS.nicht_ausgefuehrt === true && /ab dem Paket Investor/.test(jS.hinweis || ''),
    'Starter mit laufendem Token: tools/call abgewiesen mit Paket-Hinweis (kein JSON-RPC-Fehler): ' + String(jS.hinweis || '').slice(0, 60));
  ok(!/[–;]/.test(RECHTE.TEXT_GESPERRT), 'Paket-Hinweis ohne „–“ und „;“');
  const iS = (await S._bearbeiten({ jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, zs('u-starter'), 'https://x')).result.instructions;
  const iI = (await S._bearbeiten({ jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, zs('u-investor'), 'https://x')).result.instructions;
  ok(/ab dem Paket Investor/.test(iS) && !/ab dem Paket Investor/.test(iI), 'Anleitung: Starter bekommt den Hinweis „ab dem Paket Investor“, Investor nicht');
}

console.log('A  Hub-Weiterleitung gegen nachgebauten Hub');
{
  const http = await import('node:http');
  const crypto = await import('node:crypto');
  const GEHEIM = 'pruefer-nur-lokal-' + crypto.randomBytes(8).toString('hex');
  const PAULA = 'Paula Muster', MAIL = 'paula.muster@example.test';
  const roh = (name, ro, extra) => Object.assign({ name: name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
    annotations: { readOnlyHint: ro, destructiveHint: false, openWorldHint: !ro } }, extra || {});
  const PRODUKT = { schluessel: 'makler-hub', name: 'Makler-Hub', linien: [{ id: 'makler', name: 'Makler' }] };
  const HUB_LISTE = { 'u-hub': [roh('mails_suchen', true), roh('mail_entwerfen', false), roh('entwurf_senden', false), roh('ablage_suchen', true), roh('nur_pro', false)],
    'u-beide': [roh('mails_suchen', true), roh('termine', true), roh('aufgabe_anlegen', false)],
    'u-klein': [roh('termine', true)], 'u-leer': [] };
  const LINIEN = { 'u-klein': { schluessel: 'privat-hub', name: 'Privat-Hub', linien: [{ id: 'privat', name: 'Privat' }] } };
  const log = []; let langsam = false;
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const zeit = req.headers['x-dp-zeit'], sig = req.headers['x-dp-signatur'];
      const soll = crypto.createHmac('sha256', GEHEIM).update(zeit + '.' + b).digest('hex');
      const sigOk = typeof sig === 'string' && sig.length === soll.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(soll)) && Math.abs(Date.now() / 1000 - Number(zeit)) <= 300;
      let j = {}; try { j = JSON.parse(b); } catch (e) { res.writeHead(400); return res.end('{}'); }
      log.push({ sigOk, j });
      const send = (st, x) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(x)); };
      if (!sigOk) return send(401, { error: 'signatur' });
      const u = j.dealpilotUserId;
      if (u === 'u-503') return send(503, { error: 'secret fehlt' });
      if (u === 'u-langsam' || langsam) return setTimeout(() => send(200, { tools: [roh('spaet', true)] }), 1500);
      if (!HUB_LISTE[u]) return send(404, { error: 'nicht verknüpft' });
      if (j.method === 'tools/list') return send(200, { tools: HUB_LISTE[u], produkt: LINIEN[u] || PRODUKT });
      const p = j.params || {};
      if (p.name === 'nur_pro') return send(200, { content: [{ type: 'text', text: 'Dieses Werkzeug ist in deinem Abo nicht enthalten.' }], isError: true });
      if (p.name === 'mails_suchen') return send(200, { content: [{ type: 'text', text: JSON.stringify({ mails: [{ id: 'm_1', von: { name: PAULA, email: MAIL }, betreff: 'Besichtigung', text: 'Hallo Herr Erik Beispiel, Tel. 0521 1234567, Ahornweg 12, 12345 Musterstadt. Kaufpreis 480.000 €.' }] }) }], isError: false });
      if (p.name === 'mail_entwerfen') return send(200, { content: [{ type: 'text', text: 'Entwurf an ' + ((p.arguments || {}).an || '') + ':\n' + ((p.arguments || {}).text || '') + '\nEntwurf-ID für entwurf_senden: n_0521123456Xy' }], isError: false });
      return send(200, { content: [{ type: 'text', text: 'ok ' + p.name }], isError: false });
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + srv.address().port + '/api/v1/dealpilot/mcp';
  process.env.HUB_MCP_SECRET = GEHEIM;
  HUB._setzeZeit(800);
  PLAENE['u-dp'] = { plan_id: 'investor', plan_features: ALLE };
  PLAENE['u-beide'] = { plan_id: 'pro', plan_features: ALLE };
  PLAENE['u-hub'] = { plan_id: 'free', plan_features: { mcp_lesen: false } };
  const zz = (uid, zid) => ({ user_id: uid, zugang_id: zid || 9, role: 'user', zustand: {} });
  const liste = async (uid) => (await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zz(uid), 'https://x')).result.tools.filter(nurModell);
  const ruf = async (uid, name, args, zid) => (await S._bearbeiten({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: name, arguments: args || {} } }, zz(uid, zid), 'https://x')).result;
  const namen = (l) => l.map((t) => t.name);
  const dpZahl = W.liste().filter((t) => !PARTNER.istPartnerWerkzeug(t.name)).length;   /* v6520 · ohne Partner-Paket */

  /* nur DealPilot: 404 vom Hub */
  const lDp = await liste('u-dp');
  ok(lDp.length === dpZahl && !lDp.some((t) => vomHub(t.name)), 'nur DealPilot (Hub 404): alle ' + dpZahl + ' DealPilot-Werkzeuge, kein hub_');
  ok(log.length && log[log.length - 1].sigOk && log[log.length - 1].j.dealpilotUserId === 'u-dp' && log[log.length - 1].j.method === 'tools/list', 'Signatur HMAC-SHA256 über Zeit.Rohrumpf vom Hub angenommen, dealpilotUserId als String');
  const iniDp = await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }, zz('u-dp'), 'https://x');
  ok(/nicht verknüpft/.test(iniDp.result.instructions) && /DealPilot \(/.test(iniDp.result.instructions), 'Instruktionen nur DealPilot: Bereich DealPilot, Hub nicht verknüpft mit Weg');

  /* nur Hub */
  const lHub = await liste('u-hub');
  ok(namen(lHub).filter((x) => !vomHub(x)).sort().join(',') === Object.keys(RECHTE.IMMER).sort().join(','), 'nur Hub (Free): von DealPilot nur die Werkzeuge aus IMMER (' + Object.keys(RECHTE.IMMER).sort().join(', ') + ')');
  ok(lHub.filter((t) => vomHub(t.name)).length === 5 && lHub.every((t) => !vomHub(t.name) || /^Makler-Hub: /.test(t.description)), 'nur Hub: 5 hub_-Werkzeuge, Beschreibung mit Produktname aus dem Hub-Feld produkt');
  const emRo = lHub.find((t) => t.name === 'hub_mail_entwerfen'), suRo = lHub.find((t) => t.name === 'hub_mails_suchen');
  ok(emRo.annotations.readOnlyHint === false && suRo.annotations.readOnlyHint === true, 'Annotations des Hubs übernommen (readOnlyHint)');
  const iniHub = await S._bearbeiten({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }, zz('u-hub'), 'https://x');
  ok(/Makler-Hub \(Makler\)/.test(iniHub.result.instructions) && /ab dem Paket Investor/.test(iniHub.result.instructions) && !/\d+\s*€/.test(iniHub.result.instructions), 'Instruktionen nur Hub: Hub mit Linie, Weg zum DealPilot-Paket, kein Preis');
  const gesperrt = await ruf('u-hub', 'objekte_liste', {});
  ok(gesperrt.isError && /ab dem Paket Investor/.test(gesperrt.content[0].text), 'nur Hub: objekte_liste beim Aufruf gesperrt (Prüfung je Aufruf)');

  /* beides, und Hub-Linie mit kleinerer Liste, und leere Liste */
  const lBeide = await liste('u-beide');
  ok(lBeide.length === dpZahl + 3, 'beides: DealPilot-Werkzeuge plus 3 hub_-Werkzeuge');
  const lKlein = await liste('u-klein');
  ok(namen(lKlein).filter((x) => vomHub(x)).join(',') === 'hub_termine' && /^Privat-Hub: /.test(lKlein.find((t) => t.name === 'hub_termine').description), 'Hub-Linie Privat mit kleinerer Liste: nur hub_termine, Name „Privat-Hub“');
  ok(!(await liste('u-leer')).some((t) => vomHub(t.name)), 'gesperrte Firma (leere Liste): keine hub_-Werkzeuge');
  ok(!(await liste('u-keins')).length || (await liste('u-keins')).every((t) => RECHTE.IMMER[t.name] === true), 'keins (Free, Hub 404): nur Hilfe, Pakete und Integrationen (IMMER)');

  /* Pseudonymisierung der Hub-Antwort und Rücktausch */
  const r1 = await ruf('u-hub', 'hub_mails_suchen', { text: 'Besichtigung' });
  const t1 = r1.content[0].text;
  ok(!r1.isError && t1.indexOf(PAULA) < 0 && t1.indexOf(MAIL) < 0 && t1.indexOf('Erik Beispiel') < 0 && t1.indexOf('0521 1234567') < 0 && t1.indexOf('Ahornweg 12') < 0, 'hub_mails_suchen: Name, Mail, Telefon, Anschrift ersetzt');
  ok(t1.indexOf('480.000 €') >= 0 && t1.indexOf('m_1') >= 0 && t1.indexOf('Besichtigung') >= 0, 'hub_mails_suchen: Betrag, Mail-id und Betreff bleiben');
  const pPaula = JSON.parse(t1).mails[0].von.name, pMail = JSON.parse(t1).mails[0].von.email;
  const vorher = log.length;
  const r2 = await ruf('u-hub', 'hub_mail_entwerfen', { an: pMail, text: 'Hallo ' + pPaula + ', der Termin passt.' });
  const gesendet = log.slice(vorher).find((x) => x.j.method === 'tools/call');
  ok(!!gesendet && gesendet.j.params.arguments.text === 'Hallo ' + PAULA + ', der Termin passt.' && gesendet.j.params.arguments.an === MAIL && gesendet.j.params.name === 'mail_entwerfen',
    'Rücktausch: „Hallo ' + pPaula + '“ kommt beim Hub als „Hallo Paula Muster“ an, Name ohne Vorsilbe');
  ok(!r2.isError && r2.content[0].text.indexOf(PAULA) < 0 && r2.content[0].text.indexOf(pPaula) >= 0, 'Entwurf in der Antwort wieder pseudonymisiert, mit derselben Zuordnung');
  ok(/Entwurf-ID für entwurf_senden: n_0521123456Xy$/.test(r2.content[0].text), 'Entwurf-ID-Zeile unverändert (n_0521123456Xy nicht als Telefon gelesen)');
  const v3 = log.length;
  const r3 = await ruf('u-hub', 'hub_entwurf_senden', { entwurf_id: 'n_0521123456Xy', text: 'Hallo [Name 77]' });
  ok(r3.isError && /\[Name 77\] ist nicht mehr zuzuordnen/.test(r3.content[0].text) && log.length === v3, 'unbekannter Platzhalter: abgewiesen, Hub nicht gerufen');
  SW._altern('u-hub', 9, SW.RUHE_MS + 1000);
  const v4 = log.length;
  const r4 = await ruf('u-hub', 'hub_mail_entwerfen', { text: 'Hallo ' + pPaula });
  ok(r4.isError && /nicht mehr zuzuordnen/.test(r4.content[0].text) && log.length === v4, 'abgelaufene Zuordnung (2 h): abgewiesen, Hub nicht gerufen');
  const r5 = await ruf('u-hub', 'hub_nur_pro', {});
  ok(r5.isError && /nicht enthalten/.test(r5.content[0].text), 'nicht erlaubtes Werkzeug: isError des Hubs kommt durch');
  const v6 = log.length;
  const r6 = await ruf('u-hub', 'hub_gibt_es_nicht', {});
  ok(r6.isError && log.slice(v6).every((x) => x.j.method === 'tools/list'), 'Werkzeug nicht in der Liste des Kontos: abgewiesen ohne tools/call');

  /* Abo-Wechsel nach Ablauf des Zwischenspeichers */
  HUB_LISTE['u-beide'] = [roh('termine', true)];
  ok((await liste('u-beide')).filter((t) => vomHub(t.name)).length === 3, 'Abo-Wechsel im Hub: innerhalb von 5 Minuten noch die alte Liste (Zwischenspeicher)');
  HUB._altern('u-beide', HUB.LISTE_MS + 1000);
  ok((await liste('u-beide')).filter((t) => vomHub(t.name)).length === 1, 'Abo-Wechsel im Hub: nach Ablauf des Zwischenspeichers die neue Liste');
  PLAENE['u-beide'] = { plan_id: 'free', plan_features: {} };
  ok(!(await liste('u-beide')).some((t) => t.name === 'objekte_liste'), 'Abo-Wechsel in DealPilot: wirkt sofort (Plan je Aufruf frisch)');
  PLAENE['u-beide'] = { plan_id: 'pro', plan_features: ALLE };

  /* Schalter MCP_HUB_MIN_PLAN (Vorgabe aus) */
  process.env.MCP_HUB_MIN_PLAN = 'investor';
  ok(!(await liste('u-hub')).some((t) => vomHub(t.name)) && (await liste('u-beide')).some((t) => vomHub(t.name)), 'MCP_HUB_MIN_PLAN=investor: Free ohne, Pro mit hub_');
  const r7 = await ruf('u-hub', 'hub_mails_suchen', {});
  ok(r7.isError, 'MCP_HUB_MIN_PLAN gilt auch beim Aufruf');
  delete process.env.MCP_HUB_MIN_PLAN;
  ok((await liste('u-hub')).some((t) => vomHub(t.name)), 'ohne MCP_HUB_MIN_PLAN wieder mit hub_');

  /* 401, 503, Ausfall, ohne Secret */
  HUB._leeren(); process.env.HUB_MCP_SECRET = 'falsches-geheimnis';
  const l401 = await liste('u-hub');
  ok(log[log.length - 1].sigOk === false && !l401.some((t) => vomHub(t.name)) && l401.some((t) => t.name === 'hilfe_suchen'), '401 (falsche Signatur): keine hub_-Werkzeuge, DealPilot bleibt');
  process.env.HUB_MCP_SECRET = GEHEIM; HUB._leeren();
  ok(!(await liste('u-503')).some((t) => vomHub(t.name)), '503 (Secret fehlt beim Hub): keine hub_-Werkzeuge');
  const lLang = await liste('u-langsam');
  ok(!lLang.some((t) => vomHub(t.name)), 'Zeitüberschreitung: keine hub_-Werkzeuge');
  PLAENE['u-ausfall'] = { plan_id: 'pro', plan_features: ALLE };
  srv.closeAllConnections(); await new Promise((r) => srv.close(r));
  HUB._leeren();
  const lAus = await liste('u-ausfall');
  ok(lAus.length === dpZahl && !lAus.some((t) => vomHub(t.name)), 'Hub nicht erreichbar: DealPilot-Werkzeuge unverändert (' + dpZahl + ')');
  delete process.env.HUB_MCP_SECRET; HUB._leeren();
  const lOhne = await liste('u-beide');
  ok(!lOhne.some((t) => vomHub(t.name)) && HUB.bereit() === false, 'ohne HUB_MCP_SECRET: keine hub_-Werkzeuge, kein Fehler');
  const r8 = await ruf('u-hub', 'hub_mails_suchen', {});
  ok(r8.isError && /nicht eingerichtet/.test(r8.content[0].text), 'ohne Secret: hub_-Aufruf sauber abgewiesen');
  HUB._setzeZeit(0);
  delete process.env.MAKLERHUB_MCP_URL;
}

console.log('A  Ablage-Datei nicht über Claude');
const abl = fs.readFileSync(B('services/mcpWerkzeuge.js'), 'utf8');
const ablFn = abl.slice(abl.indexOf('async function ablage_datei_link'), abl.indexOf('const PDF_ARTEN'));
ok(ablFn.length > 100 && !/downloadAblegen|ablage\.holen/.test(ablFn) && /link: null/.test(ablFn), 'ablage_datei_link legt keine Datei als Link ab (nur Angaben, öffnen in DealPilot)');

/* ── A · v5930 Belege und Unterlagen (dokument_lesen, belege_liste), Häkchen je Verbindung ── */
console.log('A  Belege und Unterlagen: Häkchen, Posten, Summen, Platzhalter (erfundene Daten, Datenbank nachgebaut)');
{
  const OID = '11111111-2222-4333-8444-555555555555', DID = '99999999-8888-4777-8666-555555555555', DID2 = '99999999-8888-4777-8666-444444444444';
  const PAULA = 'Paula Muster', ERIK = 'Erik Beispiel';
  const DATEN = {
    str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'MFH',
    _dok_eingang: JSON.stringify({
      herkunft: { y2025: { erhaltungsaufwand: { quelle: 'Beleg', dok: 'Belege & Abrechnungen', am: '2026-02-01', betrag: 1190 } } },
      verlauf: [
        { id: 'v1', am: '2026-02-01T10:00:00Z', quelle: 'Belege', dokumente: [{ name: 'Rechnung-Heizung.pdf', typ: 'Beleg' }, { name: 'Wasser-2025.pdf', typ: 'Beleg' }],
          uebernommen: ['Steuer 2025 · Erhaltungsaufwand: +1.190,00 €'], nicht_gelesen: [] },
        { id: 'v2', am: '2026-02-03T10:00:00Z', quelle: 'Unterlagen', dokumente: [{ name: 'Mietvertrag-WE2.pdf', typ: 'Mietvertrag' }],
          uebernommen: ['Whg. 2 · Mieter ' + PAULA + ' · Mietvertrag ab 01.03.2024, Kaltmiete 640 €'], nicht_gelesen: [] }],
      buchungen: [
        { eid: 'v1', am: '2026-02-01', jahr: 2025, feld: 'erhaltungsaufwand', betrag: 950.5, datei: 'Rechnung-Heizung.pdf', position: 'Austausch Umwälzpumpe, Herr ' + ERIK + ' vor Ort', aussteller: ERIK, datum: '12.01.2025', kategorie: 'Erhaltungsaufwand / Reparatur', hand: false },
        { eid: 'v1', am: '2026-02-01', jahr: 2025, feld: 'erhaltungsaufwand', betrag: 239.5, datei: 'Rechnung-Heizung.pdf', position: 'Anfahrt und Material', aussteller: ERIK, datum: '12.01.2025', kategorie: 'Erhaltungsaufwand / Reparatur', hand: false },
        { eid: 'v1', am: '2026-02-01', jahr: 2025, feld: 'nk_umlf', betrag: 412.8, datei: 'Wasser-2025.pdf', position: 'Wasser und Abwasser 2025', aussteller: 'Stadtwerke Musterstadt GmbH', datum: '15.01.2026', kategorie: 'Nebenkosten umlagefähig', hand: false }],
      vivi_belege: [{ id: 'vb1', am: '2026-02-01', jahr: 2025, datum: '2025-01-12', betrag: 1190, absender: ERIK, rechnungsnr: 'R-2025-0042', text: 'Heizung', posten: [], datei: 'Rechnung-Heizung.pdf' }]
    }),
    _dok_auswertung: JSON.stringify({ stand: '2026-02-03T10:00:00Z',
      dokumente: [{ typ: 'mietvertrag', label: 'Mietvertrag', datei: 'Mietvertrag-WE2.pdf', datum: '01.03.2024' }],
      auswertung: { risiken: [{ titel: 'Kündigungsverzicht', beschreibung: 'Verzicht bis 2027.', schwere: 'niedrig', quelle: 'Mietvertrag WE 2' }] } }),
    _mfh: { einheiten: [{ nr: '1', wfl: '60', ist: '540' }, { nr: '2', lage: '1. OG links', wfl: '72,5', ist: '640', status: 'vermietet', mv_art: 'Staffelmiete', mv_beginn: '2024-03-01',
      mv_mieter: PAULA, mv_kaution: '1920', mv_kuendigungsverzicht_bis: '2027-02-28', mv_naechste_anpassung: '2026-03-01', mv_erhoehung_wert: '20' }] }
  };
  POOL._q = async (sql, args) => {
    if (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) return args[0] === OID && args[1] === 'u1' ? { rowCount: 1, rows: [{ id: OID, data: DATEN, version: 3 }] } : { rowCount: 0, rows: [] };
    if (/FROM dateien d/.test(sql)) return { rowCount: 2, rows: [
      { id: DID, object_id: OID, ordner: 'Belege', name: 'Rechnung-Heizung.pdf', mime: 'application/pdf', groesse: 80000, quelle: 'beleg', meta: { art: 'Beleg', jahr: 2025 }, created_at: '2026-02-01T10:00:00Z', objekt_name: 'Prüferweg 7' },
      { id: DID2, object_id: OID, ordner: 'Belege', name: 'Grundsteuer-2025.pdf', mime: 'application/pdf', groesse: 40000, quelle: 'beleg', meta: { art: 'Beleg', jahr: 2025 }, created_at: '2026-02-01T10:00:00Z', objekt_name: 'Prüferweg 7' }] };
    if (/SELECT data->>'str'/.test(sql)) return { rowCount: 1, rows: [{ str: 'Prüferweg', hnr: '7' }] };
    if (/FROM objects WHERE user_id = \$1 AND kunden_freigabe_id IS NULL/.test(sql)) return { rowCount: 2, rows: [{ id: OID, data: DATEN }, { id: '22222222-2222-4333-8444-555555555555', data: { str: 'Angebotsweg', _deal_won: false } }] };
    if (/FROM tax_records/.test(sql)) return { rowCount: 1, rows: [{ object_id: OID, einnahmen_vv: 13800, schuldzinsen: 6120.5, afa: 4200 }] };
    return { rowCount: 0, rows: [] };
  };
  const zd = (an) => ({ user_id: 'u1', zugang_id: an ? 31 : 32, role: 'user', zustand: {}, dokumente_lesen: an });
  const rufD = async (an, name, args) => {
    const r = (await S._bearbeiten({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: name, arguments: args || {} } }, zd(an), 'https://x')).result;
    let j = null; try { j = JSON.parse(r.content[0].text); } catch (e) { j = null; }
    return { isError: r.isError, text: r.content[0].text, j: j };
  };
  const namen = W.liste().map((t) => t.name);
  ok(namen.indexOf('dokument_lesen') >= 0 && namen.indexOf('belege_liste') >= 0, 'tools/list: dokument_lesen und belege_liste dabei');
  ok(['dokument_lesen', 'belege_liste'].every((x) => SW.DOKUMENT_WERKZEUGE[x]) && W.INHALT_WERKZEUGE.objekt_unterlagen, 'beide in DOKUMENT_WERKZEUGE (Platzhalter auch in Stufe dokumente), objekt_unterlagen hinter dem Häkchen');
  for (const w of ['dokument_lesen', 'belege_liste', 'objekt_unterlagen']) {
    const r = await rufD(false, w, { id: OID });
    ok(r.isError === true && r.j && r.j.gesperrt === 'dokumente' && /Einstellungen › Konto › „Mit Claude verbunden“/.test(r.j.hinweis) && r.text.indexOf('950') < 0 && r.text.indexOf(PAULA) < 0,
      'Häkchen aus: ' + w + ' abgewiesen mit Weg zum Einschalten, kein Inhalt');
  }
  ok(!/[–;]/.test(RPC.TEXT_DOKUMENTE_AUS), 'Hinweistext ohne Gedankenstrich und Semikolon');
  const bl = await rufD(true, 'belege_liste', { id: OID });
  const j25 = bl.j && bl.j.jahre && bl.j.jahre.find((x) => x.jahr === 2025);
  ok(!bl.isError && !!j25 && j25.belege.length === 2 && j25.gesamtsumme_brutto_eur === 1602.8, 'belege_liste 2025: 2 Belege, Gesamtsumme 1.602,80 € (950,50 + 239,50 + 412,80)');
  ok(j25 && j25.je_kategorie['Erhaltungsaufwand / Reparatur'] === 1190 && j25.je_kategorie['Nebenkosten umlagefähig'] === 412.8 && j25.je_steuerposten['Erhaltungsaufwand'] === 1190, 'Summe je Kategorie und je Steuerposten der Anlage V');
  const heiz = j25 && j25.belege.find((b) => /Heizung/.test(b.datei));
  ok(heiz && heiz.summe_brutto_eur === 1190 && heiz.posten.length === 2 && heiz.posten[0].betrag_brutto_eur === 950.5 && heiz.datum === '12.01.2025', 'Posten mit Einzelbeträgen und Datum unverändert');
  ok(bl.text.indexOf(ERIK) < 0 && /\[Name \d+\]/.test(heiz && heiz.aussteller || '') && /Herr \[Name \d+\] vor Ort/.test(bl.text), 'Aussteller als Person und Name im Posten: Platzhalter');
  ok(bl.text.indexOf('Stadtwerke Musterstadt GmbH') >= 0, 'Firma als Aussteller bleibt lesbar (Stadtwerke … GmbH)');
  ok(bl.j.belege_ohne_posten && bl.j.belege_ohne_posten.length === 1 && bl.j.belege_ohne_posten[0].dokument === DID2, 'Beleg der Ablage ohne gespeicherte Posten wird genannt');
  ok(bl.j.abgleich_vivi && bl.j.abgleich_vivi[0].rechnungsnummer === 'R-2025-0042', 'Abgleich mit ViVi mit Rechnungsnummer');
  ok((await rufD(true, 'belege_liste', { id: OID, jahr: 2024 })).j.leer === true, 'belege_liste für ein Jahr ohne Belege: leer mit Weg');
  const kat = await rufD(true, 'dokument_lesen', { id: OID });
  ok(!kat.isError && kat.j.anzahl === 4 && kat.j.dokumente.some((d) => d.dokument === DID && d.posten === 2), 'dokument_lesen ohne dokument: Liste aller 4 Dokumente, Ablage-id als Kennung');
  const rg = await rufD(true, 'dokument_lesen', { id: OID, dokument: DID });
  ok(!rg.isError && rg.j.rechnung && rg.j.rechnung.summe_brutto_eur === 1190 && rg.j.rechnung.anzahl_posten === 2 && rg.j.rechnung.je_steuerjahr['2025'] === 1190 && rg.j.rechnung.rechnungsnummer === 'R-2025-0042', 'dokument_lesen Rechnung: Posten, Summe, je Steuerjahr, Rechnungsnummer aus dem ViVi-Abgleich');
  ok(rg.j.volltext === null && rg.j.rechnung.netto_eur === null && rg.j.nicht_gespeichert.length >= 3, 'ehrlich: kein Volltext, Netto/USt null, Liste nicht_gespeichert');
  ok(rg.text.indexOf(ERIK) < 0 && rg.j.rechnung.posten.every((p) => p.umlagefaehig === null && p.steuerposten_name === 'Erhaltungsaufwand'), 'Rechnung ohne Klarnamen, Steuerposten benannt');
  const mv = await rufD(true, 'dokument_lesen', { id: OID, dokument: 'Mietvertrag-WE2.pdf' });
  const v2 = mv.j && mv.j.vertragsdaten && mv.j.vertragsdaten.find((v) => v.einheit === 'Whg. 2');
  ok(!mv.isError && v2 && v2.mv_beginn === '2024-03-01' && v2.mv_kaution === '1920' && v2.mv_kuendigungsverzicht_bis === '2027-02-28' && v2.wohnflaeche_m2 === 72.5, 'dokument_lesen Mietvertrag: Beginn, Kaution, Kündigungsverzicht, Fläche unverändert');
  ok(v2 && /^\[(?:Mieter|Name) \d+\]$/.test(v2.mv_mieter) && mv.text.indexOf(PAULA) < 0, 'Mieter als Platzhalter, auch im Verlauf („Mieter ' + (v2 && v2.mv_mieter) + '“)');
  ok(mv.j.risiken_aus_diesem_dokument && mv.j.risiken_aus_diesem_dokument[0].titel === 'Kündigungsverzicht' && mv.j.auswertung.typ === 'mietvertrag', 'Risiko mit Quelle aus diesem Dokument und Auswertung');
  const fremd = await rufD(true, 'dokument_lesen', { id: '00000000-0000-4000-8000-000000000000' });
  ok(fremd.j && fremd.j.gefunden === false, 'fremdes oder unbekanntes Objekt: nicht gefunden');
  if (process.env.MCP_BEISPIEL) console.log(rg.text + '\n' + JSON.stringify(v2, null, 1));   /* Beispielausgabe für den Bericht */
  const pid = v2 ? v2.mv_mieter : '[Mieter 0]';
  const rt = SW.zuruecktauschen('u1', 31, { dokument: 'Mietvertrag ' + pid });
  ok(rt.ok && rt.args.dokument === 'Mietvertrag ' + PAULA, 'Rücktausch der Platzhalter dieses Zugangs (' + pid + ')');
  const rpcSrc = fs.readFileSync(B('services/mcpRpc.js'), 'utf8');
  ok(rpcSrc.indexOf('INHALT_WERKZEUGE[name] && z.dokumente_lesen !== true') > 0 && rpcSrc.indexOf('INHALT_WERKZEUGE[name]') < rpcSrc.indexOf('werkzeuge.aufrufen(z, name'), 'Häkchen wird VOR dem Werkzeugaufruf geprüft (nichts wird gelesen)');
  const zsrc2 = fs.readFileSync(B('services/mcpZugang.js'), 'utf8');
  ok(/dokumente_lesen = \$2, bestimmungen_am = NOW\(\) WHERE id = \$1', \[zugangId, opt\.dokumenteLesen === true\]/.test(zsrc2) && /z\.dokumente_lesen, u\.id/.test(zsrc2), 'Zustimmung setzt das Häkchen je Zugang (nur bei true an) und den Zeitpunkt der Bestätigung, pruefen liest es');
  const ohneB = await Z.erlauben('u1', 'anfrage-egal', { dokumenteLesen: true });
  ok(ohneB.ok === false && ohneB.status === 400 && /Details und Bestimmungen/.test(ohneB.fehler), 'Backend: ohne Pflicht-Häkchen keine Zustimmung (400, vor jeder Datenbankarbeit)');
  const mig141 = fs.readFileSync(path.join(WURZEL, 'backend/migrations/141_mcp_dokumente.sql'), 'utf8');
  ok(/ADD COLUMN IF NOT EXISTS dokumente_lesen BOOLEAN NOT NULL DEFAULT false/.test(mig141) && /ADD COLUMN IF NOT EXISTS bestimmungen_am TIMESTAMPTZ/.test(mig141), 'Migration 141: Unterlagen-Häkchen Vorgabe aus (auch bestehende Verbindungen), Zeitpunkt der Bestätigung');
  const html = fs.readFileSync(path.join(WURZEL, 'frontend/mcp-verbinden.html'), 'utf8');
  const skript = html.slice(html.indexOf('<script>'));
  ok(/id="t-dok"/.test(html) && /\$\('t-dok'\)\.checked = false/.test(html) && /dokumente_lesen: !!\(\$\('t-dok'\)\.checked/.test(html), 'Zustimmungsseite: Unterlagen-Häkchen freiwillig, Vorgabe aus, geht mit der Zustimmung mit');
  ok(/id="k-erlauben" disabled/.test(html) && /k-erlauben'\)\.disabled = !this\.checked/.test(html) && /bestimmungen: true/.test(html), 'Pflicht-Häkchen: „Zugriff erlauben“ gesperrt, bis es gesetzt ist, und geht ans Backend');
  ok(/id="m-details"/.test(html) && /key === 'Escape'/.test(html) && !/m-details'\)\.addEventListener\('click'/.test(skript) && !/\.modal['"]?\)?\.addEventListener/.test(skript), 'Fenster Details: Schließen, × und Esc, kein Schließen per Klick daneben');
  const sichtbar = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '');
  ok(!/[–;]/.test(sichtbar.replace(/&[a-z]+;/g, '')), 'Seitentext ohne Gedankenstrich und Semikolon');
  const route = fs.readFileSync(B('routes/mcpZugaenge.js'), 'utf8');
  ok(/router\.patch\('\/:id'/.test(route) && route.indexOf('Claude darf Inhalte meiner Belege und Unterlagen lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.') > 0, 'Route: Häkchentext wörtlich und PATCH zum nachträglichen Ändern');
  /* die Route braucht express (im Prüfer eine Attrappe) - die zwei Bausteine werden aus der echten Datei gelesen */
  const r0 = route.replace(/\r\n/g, '\n');
  const fnSrc = r0.slice(r0.indexOf('function kurzListe'), r0.indexOf('\n}\n', r0.indexOf('function kurzListe')) + 3);
  const pfl = /const PFLICHT = '([^']+)'/.exec(route);
  const RZ = { kurzListe: new Function(fnSrc + '\nreturn kurzListe;')(), PFLICHT: pfl && pfl[1] };
  const kz = [RZ.kurzListe({ lesen: true, schreiben: true, pdf: true }, { stand: 'ok', tools: [1], produkt: { name: 'Makler-Hub' } }), RZ.kurzListe({}, null)];
  ok(kz.every((l) => l.length >= 2 && l.length <= 4) && kz[0].some((x) => /^Makler-Hub/.test(x)) && RZ.PFLICHT === 'Ich habe die Details und Bestimmungen gelesen und erlaube den Zugriff.', 'Kurzliste höchstens vier Zeilen (mit Hub-Zeile), Pflichttext wörtlich');
  const texte = route.match(/'[^'\n]{20,}'/g).filter((x) => !/[{(]/.test(x)).join(' ');
  ok(!/[–;]/.test(texte), 'Kundentexte der Route ohne Gedankenstrich und Semikolon');
  /* v5930 · Steuer-Checkliste (Zusatz Marcel: „Was fehlt mir bei meinen Objekten dieses Jahr noch?“) */
  console.log('A  Steuer-Checkliste je Jahr');
  ok(namen.indexOf('steuer_checkliste') >= 0 && SW.DOKUMENT_WERKZEUGE.steuer_checkliste && !W.INHALT_WERKZEUGE.steuer_checkliste, 'steuer_checkliste in der Liste, durch die Platzhalter, ohne Unterlagen-Häkchen (wie steuer_je_jahr)');
  Object.assign(DATEN, { _deal_won: true, kaufdat: '2023-06-01', geb_ant: '78,5', afa_satz: '2', d1: '320000', umlagef: '1800',
    _jahre: { 2025: { nkm_j: 13650, steuer_status: 'erklaert' } },
    _tax_overrides: { y2025: { erhaltungsaufwand: 1190 } } });
  const leer = W.checklistePunkte({ _deal_won: true, d1: '200000', objart: 'ETW' }, 2025, { heuteJahr: 2026 });
  const pv = (c, name) => c.punkte.find((p) => p.punkt.indexOf(name) === 0) || {};
  ok(leer.ampel === 'rot' && pv(leer, 'Mieteinnahmen').stand === 'fehlt' && pv(leer, 'AfA-Grundlage').stand === 'fehlt' && pv(leer, 'Hausgeldabrechnung').stand === 'fehlt'
    && pv(leer, 'Schuldzinsen').stand === 'teilweise' && leer.punkte.filter((p) => p.stand === 'fehlt').every((p) => p.naechster_schritt), 'leeres ETW 2025: rot, Miete, AfA, Hausgeldabrechnung fehlen, Zinsen nur Tilgungsplan, je Lücke ein nächster Schritt');
  const voll = W.checklistePunkte(DATEN, 2025, { heuteJahr: 2026, steuer: { einnahmen_vv: 13800, schuldzinsen: 6120.5, afa: 4200 } });
  ok(pv(voll, 'Mieteinnahmen').stand === 'erledigt' && pv(voll, 'Mieteinnahmen').wert_eur === 13650 && /Jahresbuch/.test(pv(voll, 'Mieteinnahmen').quelle), 'Miete erledigt aus dem Jahresbuch (13.650 €)');
  ok(pv(voll, 'AfA-Grundlage').stand === 'erledigt' && /78,5 %/.test(pv(voll, 'AfA-Grundlage').quelle), 'AfA-Grundlage erledigt mit Gebäudeanteil und Satz');
  ok(pv(voll, 'Erhaltungsaufwand').stand === 'erledigt' && pv(voll, 'Erhaltungsaufwand').summe_eur === 1602.8 && pv(voll, 'Erhaltungsaufwand').je_kategorie_eur['Erhaltungsaufwand / Reparatur'] === 1190, 'Belege 2025 je Kategorie mit Summe 1.602,80 €');
  ok(pv(voll, 'Schuldzinsen').stand === 'teilweise' && pv(voll, 'Schuldzinsen').wert_eur === 6120.5 && /Zinsbescheinigung/.test(pv(voll, 'Schuldzinsen').naechster_schritt), 'Zinsen nur aus dem Tilgungsplan: teilweise, Zinsbescheinigung als nächster Schritt');
  ok(pv(voll, 'Steuerstand').stand === 'teilweise' && /erklärt/.test(pv(voll, 'Steuerstand').quelle) && pv(voll, 'Versicherung').stand === 'fehlt' && voll.ampel === 'rot', 'Steuerstand erklärt, Versicherung fehlt, Ampel rot');
  const gruen = W.checklistePunkte({ _deal_won: true, geb_ant: '80', afa_satz: '2', kaufdat: '2020-01-01', _jahre: { 2024: { nkm_j: 9000, steuer_status: 'bescheid' } },
    _dok_eingang: { buchungen: [{ jahr: 2024, kategorie: 'Grundsteuer', betrag: 320, datei: 'a.pdf' }, { jahr: 2024, kategorie: 'Versicherung', betrag: 410, datei: 'b.pdf' }, { jahr: 2024, kategorie: 'Nebenkosten umlagefähig', betrag: 900, datei: 'c.pdf' }] } }, 2024, { heuteJahr: 2026 });
  ok(gruen.ampel === 'gruen' && gruen.fehlt === 0, 'Haus ohne Darlehen, alles belegt, Bescheid: grün');
  const lauf = W.checklistePunkte({ _deal_won: true }, 2026, { heuteJahr: 2026 });
  ok(pv(lauf, 'Mieteinnahmen').stand === 'laufend' && lauf.ampel !== 'gruen', 'laufendes Jahr: Miete „laufend“, nicht grün');
  const sc = await rufD(true, 'steuer_checkliste', { jahr: 2025 });
  ok(!sc.isError && sc.j.anzahl === 1 && sc.j.objekte[0].id === OID && sc.j.objekte[0].ampel === 'rot' && /Keine Steuerberatung/.test(sc.j.hinweis), 'steuer_checkliste über JSON-RPC: nur das gewonnene Objekt, Ampel, Hinweis keine Steuerberatung');
  ok(sc.text.indexOf(PAULA) < 0 && sc.text.indexOf(ERIK) < 0, 'Checkliste ohne Klarnamen');
  ok((await rufD(false, 'steuer_checkliste', { jahr: 2022 })).j.anzahl === 0, 'Jahr vor dem Kauf: kein Bestandsobjekt, mit Hinweis');
  ok(!/[–;]/.test(JSON.stringify(voll.punkte.map((p) => [p.quelle, p.naechster_schritt]))) && !/[–;]/.test(sc.j.hinweis), 'Kundentexte der Checkliste ohne Gedankenstrich und Semikolon');
  POOL._q = async () => { throw new Error('keine Datenbank in Teil A'); };
}

/* ── A · v5950 Rückfrage bei doppelter Adresse und Kaufpreisniveau (erfundene Daten, Datenbank nachgebaut) ── */
console.log('A  v5950 Objektauswahl: Objektnummer, Status, Datum, Unterschiede · Kaufpreisniveau nicht als Miete');
{
  const MARKT = require(B('services/telegramMarktService.js'));
  const altBerichte = MARKT.berichte;
  const ID1 = 'aaaaaaaa-1111-4111-8111-000000000001', ID2 = 'aaaaaaaa-1111-4111-8111-000000000002', ID3 = 'aaaaaaaa-1111-4111-8111-000000000003';
  const ZEILEN = [
    { id: ID1, seq_no: '2026-1001', created_at: '2026-07-07T09:00:00Z', updated_at: '2026-10-27T21:00:00Z',
      data: { str: 'Musterweg', hnr: '3', plz: '12345', ort: 'Beispielstadt', objart: 'ETW', kp: '132000', wfl: '118', baujahr: '1998', _deal_lost: true } },
    { id: ID2, seq_no: '2026-1007', created_at: '2026-09-04T19:00:00Z', updated_at: '2026-12-03T12:00:00Z',
      data: { str: 'Musterweg', hnr: '3', plz: '12345', ort: 'Beispielstadt', objart: 'ETW', kp: '132000', wfl: '118', baujahr: '1998', _deal_won: true } },
    { id: ID3, seq_no: '2026-1010', created_at: '2026-10-01T08:00:00Z', updated_at: '2026-10-02T08:00:00Z',
      data: { str: 'Andere Gasse', hnr: '1', plz: '12345', ort: 'Beispielstadt', objart: 'MFH', kp: '450000', wfl: '320' } }];
  MARKT.berichte = async (uid, oid) => ({ ok: true, berichte: oid === ID1 ? [{ report_id: 1 }, { report_id: 2 }] : [] });
  POOL._q = async (sql, args) => {
    if (/id = ANY\(\$2::uuid\[\]\)/.test(sql)) return { rows: ZEILEN.filter((z) => args[1].indexOf(z.id) >= 0) };
    if (/FROM objects WHERE user_id = \$1 AND id = \$2/.test(sql)) return { rows: ZEILEN.filter((z) => z.id === args[1]) };
    if (/FROM objects/.test(sql) && /user_id = \$1/.test(sql)) return { rows: ZEILEN };
    return { rowCount: 0, rows: [] };
  };
  const D = require(B('services/telegramDialogService.js'));
  ok(D.objektSteckbrief(ZEILEN[0]).status_text === 'Verloren' && D.objektSteckbrief(ZEILEN[1]).status_text === 'Gewonnen · im Bestand'
    && D.objektSteckbrief(ZEILEN[2]).status_text === 'In Prüfung (Ankauf)', 'Status mit den Worten der App: Verloren, Gewonnen im Bestand, In Prüfung (Ankauf)');
  ok(D.objektSteckbrief(ZEILEN[0]).objektnummer === '2026-1001' && D.objektSteckbrief(ZEILEN[0]).angelegt_am === '07.07.2026' && D.objektSteckbrief(ZEILEN[0]).baujahr === '1998',
    'Objektnummer aus seq_no, angelegt am deutsch, Baujahr ohne Tausenderpunkt');
  const kand = await BOT.kandidatenListe({ userId: 'u1' }, [ID1, ID2]);
  ok(kand.length === 2 && kand[0].nummer === 1 && kand[0].id === ID1 && kand[0].objektnummer === '2026-1001' && kand[1].objektnummer === '2026-1007', 'Kandidaten mit laufender Nummer, id und Objektnummer');
  ok(/Status Verloren/.test(kand[0].unterscheidet_sich_in) && /Status Gewonnen · im Bestand/.test(kand[1].unterscheidet_sich_in)
    && /Anzahl Marktberichte 2/.test(kand[0].unterscheidet_sich_in) && /angelegt am 07\.07\.2026/.test(kand[0].unterscheidet_sich_in)
    && !/Kaufpreis|Wohnfläche|Baujahr/.test(kand[0].unterscheidet_sich_in), 'unterscheidet_sich_in nennt nur die verschiedenen Felder (Status, Marktberichte, Datum), nicht Kaufpreis/Fläche/Baujahr');
  const gleich = D.unterschiedeSetzen([{ a: 1 }, { a: 1 }]);
  ok(/vermutlich doppelt angelegt/.test(gleich[0].unterscheidet_sich_in), 'völlig gleiche Kandidaten: „vermutlich doppelt angelegt“');
  const ctxM = { user_id: 'u1', zugang_id: 33, role: 'user', zustand: {}, dokumente_lesen: false };
  const r = (await S._bearbeiten({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'objekt_schnellblick', arguments: { adresse: 'Musterweg 3, Beispielstadt' } } }, ctxM, 'https://x')).result;
  let j = null; try { j = JSON.parse(r.content[0].text); } catch (e) { j = null; }
  ok(j && j.rueckfrage === true && j.kandidaten && j.kandidaten.length === 2 && j.kandidaten.every((k) => k.objektnummer && k.status_text && k.angelegt_am && k.id && k.unterscheidet_sich_in),
    'Claude: doppelte Adresse -> Rückfrage, jeder Kandidat mit Objektnummer, Status, angelegt am, id, Unterschied');
  ok(j && /OBJEKTNUMMER/.test(j.hinweis) && /Nie nur eine laufende Nummer/.test(j.hinweis), 'Hinweis an Claude: Objektnummer und Unterschiede nennen, nie nur „Objekt 2“');
  ok(BOT.HINWEIS_RUECKFRAGE && !/[–;]/.test(BOT.HINWEIS_RUECKFRAGE) && /HINWEIS_RUECKFRAGE/.test(fs.readFileSync(B('services/agentLauf.js'), 'utf8')), 'Telegram-Agent nutzt denselben Hinweis, Text ohne Gedankenstrich und Semikolon');
  const ol = await BOT.WERKZEUGE.find((w) => w.name === 'objekte_liste').fn({ userId: 'u1' }, {});
  const o1 = ol.objekte.find((o) => o.id === ID1), o3 = ol.objekte.find((o) => o.id === ID3);
  ok(o1 && o1.objektnummer === '2026-1001' && o1.status_text === 'Verloren' && o1.angelegt_am && o1.objektart === 'ETW' && o1.wohnflaeche_m2 === 118, 'objekte_liste: Objektnummer, Status, Datum, Objektart, Wohnfläche je Objekt');
  ok(o1 && o1.unterscheidet_sich_in && o1.gleiche_adresse_wie && o1.gleiche_adresse_wie[0] === '2026-1007' && o3 && !o3.unterscheidet_sich_in, 'objekte_liste: gleiche Adresse mit Unterschieden und Verweis, Einzelobjekt ohne');
  ok(/Objektnummer/.test(BOT.WERKZEUGE.find((w) => w.name === 'objekte_liste').beschreibung) && /Objektnummer/.test(ol.hinweis), 'Werkzeugbeschreibung und Hinweis verlangen die Objektnummer');
  const tu = fs.readFileSync(B('services/telegramUnterlagenService.js'), 'utf8');
  ok(/unterschiedeSetzen\(g\.kandidaten/.test(tu) && /' · Nr\. ' \+ h\(x\.seq\)/.test(tu), 'Telegram-Unterlagen: Rückfrage mit Objektnummer und Unterschied, Liste mit Nr. und Status');
  /* Kaufpreisniveau: die Zahlen des Berichts tragen ihren Namen */
  const z = BOT._berichtZahlen({ data: { valuation: { market_value: { estimated: 150000 } }, rent: { median_per_sqm: 6.2 },
    marktkontext: { basis_median_sqm: 1500.1, basis_n: 91, vermietung: { vermietet_median_sqm: 1411.84, vermietet_n: 25, frei_median_sqm: 1560.05, frei_n: 66, abschlag_pct: -9.5 } } } });
  ok(z && z.kaufpreisniveau_eur_qm && z.kaufpreisniveau_eur_qm.vermietete_wohnungen === (1411.84).toLocaleString('de-DE') && /keine Miete/.test(z.kaufpreisniveau_eur_qm.bedeutung)
    && z.marktmiete_median_eur_qm === (6.2).toLocaleString('de-DE'), 'Bericht an Claude: 1.411,84 €/m² heißt Kaufpreisniveau vermieteter Wohnungen, Miete getrennt');
  ok(!/[–;]/.test(z.kaufpreisniveau_eur_qm.bedeutung), 'Bedeutungstext ohne Gedankenstrich und Semikolon');

  /* v6040 · so_sagen: im Claude-Kanal kommt nur so_sagen und die Zählung dazu, alles andere bleibt (echtes objekte_liste) */
  {
    const rc = (await S._bearbeiten({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'objekte_liste', arguments: {} } }, ctxM, 'https://x')).result;
    let jc = null; try { jc = JSON.parse(rc.content[rc.content.length - 1].text); } catch (e) { jc = null; }
    ok(jc && /Du hast 3 Objekte, 1 im Bestand, 1 in Prüfung und 1 verloren\./.test(jc.so_sagen) && jc.anzahl === 3
      && jc.anzahl_je_status && jc.anzahl_je_status.bestand === 1 && jc.anzahl_je_status.in_pruefung === 1 && jc.anzahl_je_status.verloren === 1,
      'v6040 Claude: objekte_liste mit so_sagen und Zählung je Status (' + (jc && jc.so_sagen) + ')');
    const ohne = jc ? Object.assign({}, jc) : {}; delete ohne.so_sagen; delete ohne.anzahl_je_status;
    const ol2 = await BOT.WERKZEUGE.find((w) => w.name === 'objekte_liste').fn({ userId: 'u1' }, {});
    /* die Anschrift schwärzt der Claude-Kanal wie bisher (Platzhalter), deshalb ohne sie verglichen */
    const ohneAdr = (x) => JSON.stringify(x, (k, v) => (k === 'adresse' ? undefined : v));
    if (ohneAdr(ohne) !== ohneAdr(ol2)) console.log(ohneAdr(ohne).slice(0, 600) + '\n' + ohneAdr(ol2).slice(0, 600));
    ok(ohneAdr(ohne) === ohneAdr(ol2) && rc.content.length === 1, 'v6040 Claude: sonst unverändert (alle Objekte, alle Felder, Hinweis), nur so_sagen und anzahl_je_status dazu');
    ok(jc && !/[–;€%]|m²/.test(jc.so_sagen), 'v6040 so_sagen ohne Gedankenstrich, Semikolon, € , % und m²');
  }
  MARKT.berichte = altBerichte;
  POOL._q = async () => { throw new Error('keine Datenbank in Teil A'); };
}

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
