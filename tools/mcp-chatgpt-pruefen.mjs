#!/usr/bin/env node
/* mcp-chatgpt-pruefen.mjs · chatgpt-1 (06.12.2026) · DealPilot-MCP-Server auch als ChatGPT-Connector
   A  ohne Datenbank: Erkennung des Anbieters an der Rückleitung (mcpZugang.anbieterAusRueckleitung, zugangsName),
      Texte der Zustimmung für ChatGPT (routes/mcpZugaenge.js fuerChatGPT), widgetDomain an Ansichten (mcpRpc),
      resource-Prüfung am Token-Endpunkt (routes/mcpServer.js), Abschnitt „Mit ChatGPT verbinden“ (frontend/js/mcp-apps.js).
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-chatgpt-pruefen.live.cjs per stdin): der ganze
      Ablauf eines simulierten ChatGPT-Clients über die öffentliche Adresse (DCR mit chatgpt.com, PKCE, resource, Zustimmung
      über die echte API, Token, initialize, tools/list, resources/read, tools/call, Erneuern, Trennen).
   Aufruf:  node tools/mcp-chatgpt-pruefen.mjs [--live]     RC=0 sauber */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* keine Datenbank in Teil A (wie mcp-pruefen.mjs) */
const POOL = { query: async () => { throw new Error('keine Datenbank in Teil A'); } };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') return POOL;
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
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

console.log('A  ohne Datenbank');
const Z = require(B('services/mcpZugang.js'));
ok(Z.anbieterAusRueckleitung('https://chatgpt.com/connector/oauth/abc123') === 'chatgpt', 'Rückleitung chatgpt.com/connector/oauth/<id>: ChatGPT');
ok(Z.anbieterAusRueckleitung('https://chatgpt.com/connector_platform_oauth_redirect') === 'chatgpt', 'Rückleitung connector_platform_oauth_redirect: ChatGPT');
ok(Z.anbieterAusRueckleitung('https://claude.ai/api/mcp/auth_callback') === 'claude', 'Rückleitung claude.ai: Claude');
ok(Z.anbieterAusRueckleitung('https://chatgpt.com.boese.example/cb') === 'claude' && Z.anbieterAusRueckleitung('kaputt') === 'claude', 'fremde Hosts mit chatgpt.com im Namen zählen nicht als ChatGPT');
ok(Z.zugangsName('DealPilot', 'https://chatgpt.com/connector/oauth/x') === 'ChatGPT · DealPilot', 'Name der Verbindung: „ChatGPT · DealPilot“');
ok(Z.zugangsName('ChatGPT', 'https://chatgpt.com/connector/oauth/x') === 'ChatGPT' && Z.zugangsName('MCP-Client', 'https://chatgpt.com/x') === 'ChatGPT', 'Name bleibt ChatGPT, wenn er es schon sagt oder leer ist');
ok(Z.zugangsName('Claude', 'https://claude.ai/api/mcp/auth_callback') === 'Claude' && Z.zugangsName('Amazon Alexa', 'https://layla.amazon.com/api/skill/link/x') === 'Amazon Alexa', 'Claude und Alexa unverändert');

const zr = lies('backend/src/routes/mcpZugaenge.js');
ok(/anbieter: 'ChatGPT', kanal: 'chatgpt'/.test(zr) && /CHATGPT_DATENSCHUTZ/.test(zr) && /OpenAI/.test(zr), 'Zustimmung: eigener Zweig für ChatGPT mit OpenAI im Datenschutztext');
{
  const m = /const CHATGPT_DATENSCHUTZ = ([\s\S]*?);\r?\n/.exec(zr);
  ok(m && !/[–;]/.test(m[1].replace(/'\s*\+\s*'/g, '')), 'Datenschutztext ChatGPT ohne „–“ und „;“');
}
const srv = lies('backend/src/routes/mcpServer.js');
ok(/invalid_target/.test(srv.slice(srv.indexOf("router.post('/oauth2/token'"))), 'Token-Endpunkt prüft resource (invalid_target)');
ok(!/in Claude erneut anfordern|Connector in Claude neu hinzufügen'/.test(srv), 'Fehlertexte am Server nennen nicht nur Claude');
const rpcTxt = lies('backend/src/services/mcpRpc.js');
ok(/'openai\/widgetDomain'/.test(rpcTxt) && !/ui:\s*\{[^}]*domain:/.test(rpcTxt), 'Ansichten: openai/widgetDomain, kein ui.domain (Claude deutet es als Sandbox-Herkunft)');
{
  const RPC = require(B('services/mcpRpc.js'));
  const z = { user_id: 'x', zugang_id: 1, role: 'user' };
  /* resources/read ohne Datenbank: die Ansicht kommt aus visuell.ressourceLesen */
  const vis = require(B('services/mcp/visuell.js'));
  const uri = (vis.RESSOURCEN[0] || {}).uri;
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: uri } }, z, 'https://app.staging.dealpilot.immo');
  const c = ((r && r.result && r.result.contents) || [])[0] || {};
  ok(c.mimeType === 'text/html;profile=mcp-app' && c._meta && c._meta['openai/widgetDomain'] === 'https://app.staging.dealpilot.immo' && c._meta.ui && c._meta.ui.csp,
    'resources/read ' + uri + ': mcp-app, ui.csp und openai/widgetDomain');
}
const fe = lies('frontend/js/mcp-apps.js');
const gpt = fe.slice(fe.indexOf('function gptSchritte'), fe.indexOf('function anleitung(ziel)'));
ok(/id="dp-mcp-chatgpt"/.test(fe) && /Mit ChatGPT verbinden/.test(fe) && /anleitung\('chatgpt'\)/.test(fe), 'Einstellungen › Konto: Abschnitt „Mit ChatGPT verbinden“ mit Anleitung');
ok(/Add custom MCP server/.test(gpt) && /OAuth/.test(gpt) && /Zugriff erlauben/.test(gpt), 'Anleitung ChatGPT: Plugins, Add custom MCP server, OAuth, Zustimmung');
{
  const kunde = (gpt.match(/'[^']*'/g) || []).join(' ').replace(/style="[^"]*"/g, '');
  ok(!/[–;]/.test(kunde), 'Kundentext der ChatGPT-Anleitung ohne „–“ und „;“');
}
/* v6250 · der Buster darf nach chatgpt-1 weiterwandern (ob er zur Datei passt, sagt buster-ebenen-pruefen) */
{
  const m = /mcp-apps\.js\?v=([\w-]+)/.exec(lies('frontend/index.html'));
  const n = m && /^v(\d+)/.exec(m[1]);
  ok(!!m && (m[1] === 'chatgpt-1' || /^start-ki-\d/.test(m[1]) || (n && +n[1] >= 6250)), 'Cache-Buster mcp-apps.js ab chatgpt-1 (' + (m && m[1]) + ')');
}
/* v6250 · Start: Kachel „Mit ChatGPT verbinden“ öffnet dasselbe Fenster mit dem ChatGPT-Teil, Verbindungen trennt
   Claude und ChatGPT und zeigt den eigenen KI-Schlüssel nur mit Vorschau ki_eigener_schluessel */
{
  const sb = lies('frontend/js/startbereich.js');
  /* start-ki-1 · Marcel 07.12.2026: EINE Kachel „Mit Claude oder ChatGPT verbinden“, Fenster mit Wahl (anleitung('beide')) */
  const ma = lies('frontend/js/mcp-apps.js');
  ok(/karte2\('claude', 'Mit Claude oder ChatGPT verbinden'[^\n]*data-dps="claude" hidden/.test(sb)
    && !/karte2\('chatgpt'/.test(sb)
    && /w === 'claude'\) \{ if \(window\.DpMcpApps && DpMcpApps\.anleitung\) DpMcpApps\.anleitung\('beide'\)/.test(sb)
    && /w === 'chatgpt'\) \{ if \(window\.DpMcpApps && DpMcpApps\.anleitung\) DpMcpApps\.anleitung\('chatgpt'\)/.test(sb),
    'Start: eine Kachel Claude oder ChatGPT, verborgen bis Vorschau mcp, öffnet anleitung(beide)');
  ok(/ziel === 'beide'/.test(ma) && /data-wahl="claude"/.test(ma) && /data-wahl="chatgpt"/.test(ma) && /id="dpcv-claude"/.test(ma) && /g\.open = true/.test(ma),
    'Fenster: Wahl Claude oder ChatGPT springt zum Abschnitt, ChatGPT klappt auf');
  ok(/verbZeile\('chatgpt'/.test(sb) && /z\.art === 'chatgpt'\) \{ if \(window\.DpMcpApps && DpMcpApps\.anleitung\) DpMcpApps\.anleitung\('chatgpt'\)/.test(sb),
    'Start › Verbindungen: Zeile ChatGPT mit eigenem Stand und Sprung in das Fenster');
  ok(/verbZeile\('ki'/.test(sb) && /DpVorschau\.frei\('ki_eigener_schluessel'\)/.test(sb) && /tab: 'ki_anbieter'/.test(sb),
    'Start › Verbindungen: eigener KI-Schlüssel nur mit Vorschau ki_eigener_schluessel, Verwalten öffnet KI-Anbieter');
  const kunde = (sb.slice(sb.indexOf("karte2('claude'"), sb.indexOf("karte2('verb'") + 200).match(/'[^']*'/g) || []).join(' ')
    + (sb.match(/verbZeile\('(chatgpt|ki)'[^\n]*/g) || []).join(' ');
  ok(!/[–;]/.test(kunde), 'Kundentext der neuen Kachel und Zeilen ohne „–“ und „;“');
  ok(/wer = beide \? 'Claude oder ChatGPT' : \(ziel === 'chatgpt' \? 'ChatGPT' : 'Claude'\)/.test(fe) && /fragst du ' \+ wer \+ ' in ganz normalen/.test(fe),'Fenster für ChatGPT nennt im Kopf ChatGPT statt Claude');
}

/* ── B · --live ── */
if (process.argv.includes('--live')) {
  const server = 'root@116.203.214.11';
  console.log('\nB  Staging, simulierter ChatGPT-Client über die öffentliche Adresse (Testkonto wird abgeräumt)');
  const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-chatgpt-pruefen.live.cjs'), 'utf8');
  const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
  const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
  for (const l of zeilen) {
    if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; }
    ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1));
  }
  if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
