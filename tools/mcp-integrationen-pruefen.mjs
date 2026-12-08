#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-integrationen-pruefen.mjs — v5990 · Claude-Connector: Integrationen, Hilfe-Ressourcen, Prompts
   A  ohne Datenbank, an den ECHTEN Dateien (services/mcp/integrationen.js, ressourcen.js, prompts.js,
      mcpWerkzeuge.js, mcpRpc.js, mcpRechte.js), Datenbank und Dienste nachgebaut, nur erfundene Daten:
      · Status aller Integrationen OHNE Geheimnis (Token, Hinweis „letzte vier Zeichen“, Schlüsselpräfix, Chat-Kennung)
      · kein Werkzeug nimmt Zugangsdaten als Argument
      · Links an das Konto gebunden (konto = 12 Zeichen SHA-256), nie die Nutzer-ID im Klartext
      · Ablauf „Richte mir den Makler-Hub ein“: nicht im Paket → nicht verknüpft (Link zum Hub) → verknüpft und getestet
      · integration_trennen nur mit Rückfrage (stufe schreiben, readOnlyHint false, bestaetigt), Rechte (IMMER)
      · Resources und Prompts über JSON-RPC listen und lesen, Vorschau-Sperre der Hilfe je Konto
      · Kundentexte ohne „–“ und „;“, Gegenproben (Geheimnis im Ergebnis, Rückfrage übersprungen → ROT)
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-integrationen-pruefen.live.cjs per stdin):
      eigenes Testkonto @mcp-integration-pruefer.dealpilot.test über die echte OAuth-Anmeldung, Werkzeuge,
      Resources und Prompts über /mcp, ein ViVi-Token zum Prüfen, Telegram stilllegen und wieder einschalten.
      Räumt im finally alles ab.
   Aufruf:  node tools/mcp-integrationen-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* Module umlenken: keine Datenbank, die Zugangsdaten-Ablage nachgebaut (mit Geheimnis und Hinweis, die NIE herausdürfen) */
const GEHEIM = 'GEHEIM-pruefer-7f3a9c';
const CREDS = {};   /* `${uid}:${anbieter}` -> { exists, hint, updatedAt } */
const POOL = { _q: async () => { throw new Error('keine Datenbank in Teil A'); } };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (/providerCredentialsService(\.js)?$/.test(req)) {
    return { getMeta: async (uid, a) => CREDS[uid + ':' + a] || { exists: false }, getSecret: async () => GEHEIM, setCredential: async () => ({}), remove: async () => ({}) };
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
const I = require(B('services/mcp/integrationen.js'));
const R = require(B('services/mcp/ressourcen.js'));
const P = require(B('services/mcp/prompts.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const RPC = require(B('services/mcpRpc.js'));
const RECHTE = require(B('services/mcpRechte.js'));
const BOT = require(B('services/agentWerkzeuge.js'));

const KUNDE = (s) => !/[–;]/.test(String(s));
const kurz = (u) => crypto.createHash('sha256').update(u).digest('hex').slice(0, 12);

/* ── nachgebaute Welt je Prüfkonto ── */
const WELT = {};
function welt(uid, w) { WELT[uid] = Object.assign({ plan: { plan_id: 'pro', plan_name: 'Pro', status: 'active', plan_features: { vivi: true, api_access: true } },
  hubBereit: true, hubVerbunden: null, hubMcp: { stand: 'nicht_verknuepft', tools: [] }, hubMcpBereit: true, viviDarf: true, viviProbe: { ok: true, accounts: [{ id: 1 }] },
  keys: [], flow: { linien: [] }, zugaenge: [], bot: null, chats: [], role: 'user', getrennt: 0, tgAktiv: [] }, w || {}); }
const getrennt = {};

const BASIS = 'https://staging.beispiel.test';
function ctx(uid, zid) { return { userId: uid, zugangId: zid || null, basis: BASIS, merkeObjekt() {} }; }
const zz = (uid) => ({ user_id: uid, zugang_id: 'z-' + uid, role: 'user', zustand: {}, dokumente_lesen: false });

/* ── A1 · Werkzeuge, Schemas, Rechte ── */
console.log('A  Werkzeuge, Schemas, Rechte');
const liste = W.liste();
const nm = (x) => liste.find((t) => t.name === x);
ok(['integrationen_status', 'integration_einrichten', 'integration_trennen'].every((x) => !!nm(x) && !!W.finde(x)), 'drei Werkzeuge in tools/list und über finde() erreichbar');
ok(nm('integrationen_status').annotations.readOnlyHint === true && nm('integration_einrichten').annotations.readOnlyHint === true, 'Status und Einrichten: readOnlyHint true');
ok(nm('integration_trennen').annotations.readOnlyHint === false && nm('integration_trennen').annotations.destructiveHint === true
  && !!nm('integration_trennen').inputSchema.properties.bestaetigt, 'Trennen: readOnlyHint false, destructiveHint true, Feld bestaetigt');
const GEHEIMFELD = /token|passw|secret|geheim|schluessel|key|kennwort|pin|zugangsdaten/i;
ok(I.WERKZEUGE.every((w) => w.parameter.additionalProperties === false && Object.keys(w.parameter.properties).every((k) => !GEHEIMFELD.test(k))),
  'kein Werkzeug nimmt Zugangsdaten an (keine Felder token, passwort, secret, key …, additionalProperties false)');
ok(RECHTE.IMMER.integrationen_status === true && RECHTE.IMMER.integration_einrichten === true && !RECHTE.IMMER.integration_trennen, 'IMMER: Status und Einrichten auch ohne mcp_lesen, Trennen nicht');
ok(RECHTE.darf('integration_trennen', 'schreiben', { lesen: true, schreiben: false, pdf: true }) === false
  && RECHTE.darf('integration_trennen', 'schreiben', { lesen: true, schreiben: true }) === true, 'Trennen nur mit mcp_schreiben');
ok(RECHTE.darf('integration_einrichten', 'lesen', { lesen: false, schreiben: false }) === true, 'Einrichten auch für ein Konto nur mit Hub (Free)');
ok(I.WERKZEUGE.every((w) => KUNDE(w.beschreibung)), 'Beschreibungen ohne „–“ und „;“');
const hs = BOT.finde('hilfe_suchen').beschreibung, cp = W.finde('dealpilot_copilot').beschreibung;
ok(/BEVOR/.test(hs) && /nie Menüs/.test(hs) && /integration_einrichten/.test(hs), 'hilfe_suchen: bei Bedienfragen zuerst, nie aus dem Gedächtnis');
ok(/NICHT für Zahlen/.test(cp) && /hilfe_suchen/.test(cp) && /integration_einrichten/.test(cp), 'dealpilot_copilot: Abgrenzung zu den direkten Werkzeugen');

/* ── A2 · Status ohne Geheimnisse ── */
console.log('A  integrationen_status ohne Geheimnisse');
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
welt(U1, { keys: [{ id: 'k1', name: 'Makler-Hub', key_prefix: 'dpk_' + GEHEIM.slice(0, 8), scopes: ['crud'], created_at: '2026-11-01', last_used_at: null, expires_at: null, revoked_at: null }],
  bot: { bot_username: 'pruefer_geheim_bot', webhook_gesetzt: true, letzter_fehler: null, aktiv: true, einwilligung_am: '2026-10-01' },
  chats: [{ aktiv: true, chat_id: '987654321' }], zugaenge: [{ id: 'z-' + U1, created_at: '2026-12-01', dokumente_lesen: true }],
  hubVerbunden: { created_at: '2026-11-20', last_used_at: '2026-12-02' }, plan: { plan_id: 'partner_makler', plan_name: 'Partner Makler', status: 'active', plan_features: { vivi: true, api_access: true, makler_hub: true } },
  hubMcp: { stand: 'ok', tools: [{ name: 'termine' }], produkt: { name: 'Makler-Hub' } } });
CREDS[U1 + ':vivi'] = { exists: true, hint: GEHEIM.slice(-4), updatedAt: '2026-11-11' };
CREDS[U1 + ':telegram'] = { exists: true, hint: '9c4Z', updatedAt: '2026-10-01' };
CREDS[U1 + ':immometrica'] = { exists: true, hint: 'XQ7v', updatedAt: '2026-09-01' };
I._setzeDeps(Object.assign({}, {
  query: async (sql, p) => {
    const w = WELT[p[0]] || {};
    if (/FROM users/.test(sql)) return { rows: [{ role: w.role }] };
    if (/FROM telegram_bots/.test(sql)) return { rows: w.bot ? [w.bot] : [] };
    if (/SELECT aktiv FROM telegram_links/.test(sql)) return { rows: w.chats };
    if (/UPDATE telegram_links SET aktiv/.test(sql)) { w.chats.forEach((c) => { c.aktiv = p[1]; }); w.tgAktiv.push(p[1]); return { rows: w.chats.map(() => ({})) }; }
    throw new Error('unbekannte Abfrage: ' + sql.slice(0, 60));
  },
  plan: async (uid) => WELT[uid].plan,
  hubBereit: () => !(WELT._hubAus),
  hubVerbunden: async (uid) => WELT[uid].hubVerbunden,
  hubTrennen: async (uid) => { getrennt[uid] = (getrennt[uid] || 0) + 1; WELT[uid].hubVerbunden = null; return 1; },
  hubMcp: async (uid) => WELT[uid].hubMcp,
  hubMcpBereit: () => true,
  viviDarf: async (uid) => WELT[uid].viviDarf,
  viviProbe: async (uid) => { const p = WELT[uid].viviProbe; if (p instanceof Error) throw p; return p; },
  apiSchluessel: async (uid) => WELT[uid].keys,
  flowLinien: async (uid) => WELT[uid].flow,
  mcpZugaenge: async (uid) => WELT[uid].zugaenge
}));   /* geheimnis bleibt der ECHTE Standard-Weg (providerCredentialsService.getMeta, nachgebaut mit hint) */

function leckt(x) {
  const t = JSON.stringify(x);
  return [GEHEIM, GEHEIM.slice(-4), GEHEIM.slice(0, 8), '9c4Z', 'XQ7v', 'pruefer_geheim_bot', '987654321', U1].filter((s) => t.indexOf(s) >= 0);
}
const st = await I.integrationen_status(ctx(U1, 'z-' + U1));
ok(st.ok && st.integrationen.length === 7 && Object.keys(I.ARTEN).every((a) => st.integrationen.some((x) => x.art === a)), '7 Integrationen: ' + st.integrationen.map((x) => x.art + '=' + x.stand).join(', '));
ok(!leckt(st).length, 'keine Geheimnisse und keine Kennungen in der Ausgabe' + (leckt(st).length ? ' (gefunden: ' + leckt(st).join(', ') + ')' : ''));
ok(st.integrationen.find((x) => x.art === 'vivi').details.zugangsdaten === 'gesetzt' && st.integrationen.find((x) => x.art === 'immometrica').details.zugangsdaten === 'gesetzt', 'Zugangsdaten nur als „gesetzt“');
ok(st.integrationen.every((x) => ['verbunden', 'nicht_verbunden', 'fehlerhaft', 'nicht_im_paket', 'nicht_eingerichtet'].indexOf(x.stand) >= 0 && typeof x.naechster_schritt === 'string'), 'jeder Stand aus der festen Liste, mit nächstem Schritt');
ok(st.integrationen.find((x) => x.art === 'claude').details.inhalte_von_belegen === 'freigegeben', 'Claude-Connector: diese Verbindung erkannt (Freigabe Inhalte)');
ok(st.integrationen.every((x) => KUNDE(x.naechster_schritt)) && KUNDE(st.hinweis), 'Kundentexte ohne „–“ und „;“');
/* Gegenprobe: ein Ergebnis mit Hinweis muss ROT werden */
ok(leckt({ x: { hint: GEHEIM.slice(-4) } }).length > 0, 'Gegenprobe: ein durchgereichter Hinweis würde erkannt');

/* ── A3 · Links an das Konto gebunden ── */
console.log('A  Links an das Konto gebunden');
const links = st.integrationen.map((x) => x.link).filter((l) => l && l.indexOf(BASIS) === 0);
ok(links.length >= 4 && links.every((l) => new URL(l).searchParams.get('konto') === kurz(U1) && l.indexOf(U1) < 0), links.length + ' App-Links tragen konto=' + kurz(U1) + ', nie die Nutzer-ID');
ok(I.appLink(ctx(U2), { zu: 'einstellungen' }).indexOf('konto=' + kurz(U2)) > 0 && kurz(U1) !== kurz(U2), 'anderes Konto, andere Kennung');
ok(new URL(st.integrationen.find((x) => x.art === 'vivi').link).searchParams.get('feld') === 'pk-vivi-host', 'ViVi-Link zeigt auf die vorhandene Maske (pk-vivi-host)');
const spr = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'sprung.js'), 'utf8');
ok(/'konto'/.test(spr) && /crypto\.subtle\.digest\('SHA-256'/.test(spr) && /anderen DealPilot-Konto/.test(spr) && /zu === 'hilfe'/.test(spr), 'sprung.js: prüft konto (SHA-256) und öffnet zu=hilfe');
/* v6150b · sprung.js wurde in v6150 geändert (zu=datei), der Buster zog auf v6150 mit, der Prüfer stand noch auf v5990. Geprüft wird:
   Buster vorhanden und mindestens v5990. Ob er zur Datei passt, prüft buster-ebenen-pruefen gegen git. */
const sprBuster = /sprung\.js\?v=v(\d+)[a-z]?/.exec(fs.readFileSync(path.join(WURZEL, 'frontend', 'index.html'), 'utf8'));
ok(!!sprBuster && Number(sprBuster[1]) >= 5990, 'Buster sprung.js in index.html (' + (sprBuster ? 'v' + sprBuster[1] : 'fehlt') + ', mindestens v5990)');
for (const id of ['pk-vivi-host', 'dp-telegram-host', 'dp-apikey-host', 'dp-mcp-host', 'anbieter-host']) {
  const da = ['vivi.js', 'provider-keys.js', 'telegram-panel.js', 'apikeys.js', 'mcp-apps.js', 'settings.js'].some((f) => fs.readFileSync(path.join(WURZEL, 'frontend', 'js', f), 'utf8').indexOf(id) >= 0);
  ok(da, 'Ziel ' + id + ' gibt es im Frontend');
}

/* ── A4 · Ablauf „Richte mir den Makler-Hub ein“ ── */
console.log('A  Ablauf „Richte mir den Makler-Hub ein“');
const U3 = '33333333-3333-4333-8333-333333333333';
welt(U3, { plan: { plan_id: 'pro', plan_name: 'Pro', status: 'active', plan_features: {} } });
let e = await I.integration_einrichten(ctx(U3), { art: 'Makler-Hub' });
ok(e.art === 'makler_hub' && e.stand === 'nicht_im_paket' && /tab=plan/.test(e.link) && e.fertig === false, '1 ohne Paket: nicht_im_paket, Link Einstellungen › Paket');
WELT[U3].plan = { plan_id: 'partner_makler', status: 'active', plan_features: { makler_hub: true } };
e = await I.integration_einrichten(ctx(U3), { art: 'makler_hub' });
ok(e.stand === 'nicht_verbunden' && e.link === I.hubSeite() && e.schritte[0].erledigt === true && e.schritte[1].erledigt === false && /Mit DealPilot anmelden/.test(e.naechster_schritt),
  '2 Paket da, nicht verknüpft: Link zum Hub ' + e.link + ', Schritt „Mit DealPilot anmelden“ offen');
WELT[U3].hubVerbunden = { created_at: '2026-12-03', last_used_at: null };
WELT[U3].hubMcp = { stand: 'ok', tools: [{ name: 'termine' }, { name: 'aufgaben' }], produkt: { name: 'Makler-Hub' } };
e = await I.integration_einrichten(ctx(U3), { art: 'makler_hub' });
ok(e.stand === 'verbunden' && e.fertig === true && e.test === 'ok' && e.details.hub_werkzeuge_in_claude === 2 && e.schritte.every((s) => s.erledigt), '3 nach der Rückkehr: verbunden, getestet, 2 Hub-Werkzeuge');
const st3 = await I.integrationen_status(ctx(U3));
ok(st3.integrationen.find((x) => x.art === 'makler_hub').stand === 'verbunden', '4 integrationen_status zeigt den Makler-Hub verbunden');
WELT[U3].hubMcp = { stand: 'fehler', tools: [] };
ok((await I.integration_einrichten(ctx(U3), { art: 'makler_hub' })).stand === 'fehlerhaft', 'Hub antwortet nicht: fehlerhaft');
WELT._hubAus = true;
ok((await I.integration_einrichten(ctx(U3), { art: 'makler_hub' })).stand === 'nicht_eingerichtet', 'Server ohne Hub-Anbindung: nicht_eingerichtet');
WELT._hubAus = false;
ok((await I.integration_einrichten(ctx(U3), { art: 'fax' })).ok === false, 'unbekannte Integration: Liste der Arten');

/* ViVi: Test fehlgeschlagen, ohne Token in der Ausgabe */
welt(U2, { viviProbe: Object.assign(new Error('401 ' + GEHEIM), { status: 502, code: 'nicht_berechtigt' }) });
CREDS[U2 + ':vivi'] = { exists: true, hint: GEHEIM.slice(-4), updatedAt: '2026-12-01' };
const v = await I.integration_einrichten(ctx(U2), { art: 'vivi' });
ok(v.stand === 'fehlerhaft' && v.test === 'fehlgeschlagen' && !leckt(v).length && /pk-vivi-host/.test(v.link), 'ViVi: Test schlägt fehl → fehlerhaft, Fehlermeldung ohne Token');
WELT[U2].viviProbe = { ok: true, accounts: [{ id: 1 }, { id: 2 }] };
const v2 = await I.integration_einrichten(ctx(U2), { art: 'vivi' });
ok(v2.stand === 'verbunden' && v2.test === 'ok' && v2.details.konten_in_vivi === 2, 'ViVi: Test ok → verbunden');
WELT[U2].viviDarf = false;
ok((await I.integration_einrichten(ctx(U2), { art: 'vivi' })).stand === 'nicht_im_paket', 'ViVi ohne Paket: nicht_im_paket');

/* ── A5 · Trennen nur mit Rückfrage (über den echten Weg mcpWerkzeuge.aufrufen) ── */
console.log('A  integration_trennen mit Rückfrage');
/* v6020 · Bestätigung über den Einmal-Token aus naechster_aufruf (services/mcp/bestaetigung.js) */
const ja = (z, r) => W.aufrufen(z, r.ergebnis.naechster_aufruf.name, r.ergebnis.naechster_aufruf.arguments, BASIS);
let r = await W.aufrufen(zz(U3), 'integration_trennen', { art: 'makler_hub', bestaetigt: true }, BASIS);
ok(r.ergebnis.bestaetigung_noetig === true && r.ergebnis.vorschau.ergebnis.rueckfrage === true && /Makler-Hub/.test(r.ergebnis.frage || '') && !getrennt[U3] && !!WELT[U3].hubVerbunden, 'ohne Bestätigung (auch mit bestaetigt:true): Rückfrage an den Nutzer, nichts getrennt');
r = await ja(zz(U3), r);
ok(r.ergebnis.ok === true && getrennt[U3] === 1 && !WELT[U3].hubVerbunden && r.ergebnis.link_neu_verbinden === I.hubSeite(), 'mit bestaetigt: getrennt, Link zum neu Verbinden');
r = await W.aufrufen(zz(U3), 'integration_trennen', { art: 'vivi', bestaetigt: true }, BASIS);
ok(r.ergebnis.nicht_ausgefuehrt === true, 'ViVi-Token lässt sich in Claude nicht entfernen (Löschen gibt es nicht)');
r = await W.aufrufen(zz(U1), 'integration_trennen', { art: 'telegram' }, BASIS);
ok(r.ergebnis.bestaetigung_noetig === true && !WELT[U1].tgAktiv.length, 'Telegram stilllegen: erst Rückfrage');
r = await ja(zz(U1), r);
ok(r.ergebnis.ok === true && WELT[U1].tgAktiv.join() === 'false' && WELT[U1].chats[0].aktiv === false, 'Telegram stillgelegt, Kopplung bleibt');
r = await ja(zz(U1), await W.aufrufen(zz(U1), 'integration_trennen', { art: 'telegram', wieder_einschalten: true }, BASIS));
ok(r.ergebnis.ok === true && WELT[U1].chats[0].aktiv === true, 'Telegram wieder eingeschaltet');
/* Gegenprobe: eine Fassung ohne Rückfrage muss der Prüfer erkennen */
{
  const quelle = fs.readFileSync(B('services/mcp/integrationen.js'), 'utf8');
  ok(/if \(a\.bestaetigt !== true\) \{\s*ctx\.bestaetigung = frage;/.test(quelle), 'Quelle: Rückfrage steht VOR dem Trennen');
  const ohne = quelle.replace(/if \(a\.bestaetigt !== true\) \{\s*ctx\.bestaetigung = frage;/, 'if (false) {');
  ok(!/if \(a\.bestaetigt !== true\) \{\s*ctx\.bestaetigung = frage;/.test(ohne), 'Gegenprobe: ohne Rückfrage würde die Prüfung ROT');
}

/* ── A6 · Resources und Prompts über JSON-RPC ── */
console.log('A  Resources und Prompts (services/mcpRpc.js)');
const MCP_FREI = new Set();
R._setzeDeps({ frei: async (uid, schl) => new Set(schl.filter((k) => MCP_FREI.has(uid + ':' + k))) });
RPC._setzePlanLeser(async () => ({ plan_id: 'free', plan_features: {} }));
const rpc = (z, method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: method, params: params || {} }, z, BASIS);
const ini = await rpc(zz(U1), 'initialize', { protocolVersion: '2025-06-18' });
ok(!!(ini.result.capabilities.resources && ini.result.capabilities.prompts && ini.result.capabilities.tools), 'initialize: capabilities tools, resources, prompts');
ok(/integration_einrichten/.test(ini.result.instructions) && /hilfe_suchen/.test(ini.result.instructions) && !/Makler-Hub/.test(ini.result.instructions.split('Bereiche dieses Kontos')[0]), 'Instruktionen: Bedienfragen mit hilfe_suchen, Einrichten mit integration_einrichten');
const rl = await rpc(zz(U1), 'resources/list');
const uris = rl.result.resources.map((x) => x.uri);
const K = require(B('generated/frontend-konstanten.json'));
const themenOhne = K.daten.hilfe.filter((t) => !t.vorschau);
ok(themenOhne.every((t) => uris.indexOf('dealpilot://hilfe/' + t.id) >= 0), 'jedes freie Hilfe-Thema als Ressource (' + themenOhne.length + ')');
ok(uris.indexOf('dealpilot://hilfe/claude') < 0, 'Vorschau-Thema „DealPilot für Claude“ ohne Freigabe nicht gelistet');
const gesperrt = await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://hilfe/claude' });
ok(gesperrt.error && gesperrt.error.code === -32002, 'und auch nicht lesbar (Resource not found)');
MCP_FREI.add(U1 + ':mcp');
const rl2 = await rpc(zz(U1), 'resources/list');
ok(rl2.result.resources.some((x) => x.uri === 'dealpilot://hilfe/claude'), 'mit Freigabe mcp: gelistet');
ok((await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://hilfe/claude' })).result.contents[0].text.indexOf('# DealPilot für Claude') === 0, 'mit Freigabe: lesbar');
ok(!(await rpc(zz(U2), 'resources/list')).result.resources.some((x) => x.uri === 'dealpilot://hilfe/claude'), 'Freigabe gilt je Konto (anderes Konto ohne)');
const kz = uris.filter((u) => /^dealpilot:\/\/kennzahlen\//.test(u));
const kzThema = K.daten.hilfe.find((t) => t.id === 'kennzahlen');
ok(kz.length === kzThema.abschnitte.length + 1 && new Set(kz).size === kz.length, 'Kennzahlen einzeln: ' + kz.length + ' (je Abschnitt plus Score-Stufen), eindeutige URIs');
const dscr = await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://kennzahlen/dscr' });
ok(dscr.result && /DSCR/.test(dscr.result.contents[0].text) && /zu=hilfe&thema=kennzahlen&abschnitt=/.test(dscr.result.contents[0].text), 'DSCR-Erklärung mit Link auf die Stelle in der Hilfe');
const sco = (await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://kennzahlen/score-stufen' })).result.contents[0].text;
ok(/\| 85 bis 100 \| Sehr gut \|/.test(sco) && /\| 0 bis 34 \| Kritisch \|/.test(sco) && /\| 70 bis 84 \| Gut \|/.test(sco), 'Score-Stufen aus dem Rechenkern (85/70/50/35, Sehr gut … Kritisch)');
const faq = await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://fragen/website' });
ok(faq.result && K.daten.landing_fragen.length >= 20 && faq.result.contents[0].text.split('\n## ').length - 1 === K.daten.landing_fragen.length && /fragen\.html/.test(faq.result.contents[0].text),
  'FAQ der Landing: ' + K.daten.landing_fragen.length + ' Fragen mit Link auf fragen.html');
const html = fs.readFileSync(path.join(WURZEL, 'frontend', 'landing', 'fragen.html'), 'utf8');
ok((html.match(/<details class="fq"/g) || []).length === K.daten.landing_fragen.length, 'so viele Fragen wie sichtbare <details class="fq"> in fragen.html');
{
  const ohneL = rl.result.resources.filter((x) => /^dealpilot:/.test(x.uri) && !(x.mimeType === 'text/markdown' && x._meta && /^https:\/\//.test(x._meta['dealpilot/link'])));
  ok(!ohneL.length, 'jede Ressource mit Link (_meta dealpilot/link), ' + rl.result.resources.length + ' Ressourcen' + (ohneL.length ? ' (ohne: ' + ohneL.map((x) => x.uri + '=' + JSON.stringify(x._meta)).join(', ') + ')' : ''));
}
ok(rl.result.resources.filter((x) => /^dealpilot:\/\/hilfe\//.test(x.uri)).every((x) => new URL(x._meta['dealpilot/link']).searchParams.get('konto') === kurz(U1)), 'Hilfe-Links an das Konto gebunden');
ok((await rpc(zz(U1), 'resources/read', { uri: 'dealpilot://hilfe/gibtsnicht' })).error.code === -32002, 'unbekannte Ressource: -32002');

const pl = await rpc(zz(U1), 'prompts/list');
const pn = pl.result.prompts.map((x) => x.name);
ok(['objekt_pruefen_und_anlegen', 'steuerjahr_vorbereiten', 'unterlagen_einlesen', 'mietspiegel_und_mietpotenzial', 'integration_einrichten', 'portfolio_ueberblick'].every((x) => pn.indexOf(x) >= 0), 'prompts/list: ' + pn.join(', '));
let alleTexte = '';
for (const p of pl.result.prompts) {
  const g = await rpc(zz(U1), 'prompts/get', { name: p.name, arguments: { jahr: '2026', art: 'makler_hub', objekt: 'Musterweg 1', angebot: 'ETW 200.000 €, 800 € Miete' } });
  ok(g.result && g.result.messages.length === 1 && g.result.messages[0].role === 'user' && g.result.messages[0].content.type === 'text', 'prompts/get ' + p.name);
  alleTexte += g.result.messages[0].content.text + '\n' + p.description + '\n';
}
ok(KUNDE(alleTexte), 'Prompt-Texte ohne „–“ und „;“');
const erwaehnt = [...new Set((alleTexte.match(/\b[a-z]+(?:_[a-z]+)+\b/g) || []))].filter((x) => !/^(makler_hub|api_flow|wieder_einschalten)$/.test(x));
const fehlen = erwaehnt.filter((x) => !W.finde(x));
ok(!fehlen.length, 'jedes erwähnte Werkzeug gibt es: ' + erwaehnt.length + (fehlen.length ? ' (fehlt: ' + fehlen.join(', ') + ')' : ''));
ok((await rpc(zz(U1), 'prompts/get', { name: 'gibtsnicht' })).error.code === -32602, 'unbekannter Prompt: -32602');
ok(/steuer_checkliste mit jahr 2026/.test((await rpc(zz(U1), 'prompts/get', { name: 'steuerjahr_vorbereiten', arguments: { jahr: '2026' } })).result.messages[0].content.text), 'Argument kommt im Prompt an (jahr 2026)');
/* Werkzeuge der anderen Stränge: vorhanden → beim Namen, fehlend → neutral */
for (const opt of P.OPTIONAL) {
  const da = !!W.finde(opt);
  const prompt = opt === 'mietspiegel' ? 'mietspiegel_und_mietpotenzial' : 'unterlagen_einlesen';
  P._setzeFinde(() => null);
  const ohne = P.holen(prompt, {}).messages[0].content.text;
  P._setzeFinde(null);
  const mit = P.holen(prompt, {}).messages[0].content.text;
  ok(ohne.indexOf(opt === 'mietspiegel' ? 'mit mietspiegel' : 'unterlagen_hochladen') < 0 && (da ? mit.indexOf(opt === 'mietspiegel' ? 'mit mietspiegel' : 'unterlagen_hochladen') >= 0 : mit === ohne),
    opt + ': ' + (da ? 'vorhanden, der Prompt nennt es' : 'noch nicht vorhanden, der Prompt bleibt neutral'));
}

/* v6270 · Prompt „Abrechnung mit ViVi“: jeder Ablauf, jedes genannte Werkzeug vorhanden, Kundentext, Rechte- und Beratungssatz,
   Skill-Datei und ZIP zum Herunterladen liegen bei und tragen dieselben Werkzeugnamen */
{
  ok(pn.indexOf('abrechnung_mit_vivi') >= 0, 'prompts/list: abrechnung_mit_vivi');
  const kennung = { nebenkosten: /Nebenkostenabrechnung prüfen: .*bewirtschaftung_lesen/, 'anlage v': /Anlage V vorbereiten: .*steuer_je_jahr/,
    mieteingaenge: /Mieteingänge gegen Soll: .*soll_ist_lesen/, mieterhoehung: /Mieterhöhungsspielraum: .*mieterhoehung_berechnen/, jahresabschluss: /Jahresabschluss je Objekt: .*vivi_darlehen/, '': /Frag mich, was ich machen will/ };
  for (const [ab, re] of Object.entries(kennung)) {
    const t = P.holen('abrechnung_mit_vivi', { ablauf: ab, objekt: 'Musterweg 1', jahr: '2025' }).messages[0].content.text;
    const genannt = [...new Set((t.match(/\b[a-z]+(?:_[a-z]+)+\b/g) || []))];
    const weg = genannt.filter((x) => !W.finde(x));
    ok(re.test(t) && KUNDE(t) && !weg.length && /mcp\.vivi-immo\.de/.test(t) && /keine Steuer- oder Rechtsberatung/.test(t) && /ausdrücklichen Ja/.test(t) && /Musterweg 1, Jahr 2025/.test(t),
      'abrechnung_mit_vivi „' + (ab || 'ohne Angabe') + '“: Ablauf, ' + genannt.length + ' Werkzeuge vorhanden' + (weg.length ? ' (fehlt: ' + weg.join(', ') + ')' : '') + ', ohne „–“ und „;“');
  }
  const SK = path.join(WURZEL, 'Dateien', 'MCP', 'skills', 'dealpilot-vivi');
  /* v6580 · alle Dateien unter referenz/ zählen (ablaeufe, einrichtung, funktionen) */
  const REF = fs.existsSync(path.join(SK, 'referenz')) ? fs.readdirSync(path.join(SK, 'referenz')).filter((n) => /\.md$/.test(n)).sort() : [];
  const refText = (n) => fs.readFileSync(path.join(SK, 'referenz', n), 'utf8');
  const skillMd = fs.existsSync(path.join(SK, 'SKILL.md')) ? fs.readFileSync(path.join(SK, 'SKILL.md'), 'utf8') : '';
  const skill = skillMd ? skillMd + '\n' + REF.map(refText).join('\n') : '';
  const kopf = /^---\nname: dealpilot-vivi\ndescription: ([^\n]+)\n---\n/.exec(skill.replace(/\r/g, ''));
  ok(!!kopf && kopf[1].length <= 1024 && !/: /.test(kopf[1]), 'Skill: Kopf mit name und description (' + (kopf ? kopf[1].length : 0) + ' Zeichen, höchstens 1024)');
  /* Feldnamen aus Ergebnissen (keine Werkzeuge): jeder muss in seiner Quelldatei wirklich vorkommen (v6580) */
  const FELDER = { anlage_v_summen: 'services/vivi/viviAuskunft.js', werbungskosten_anlage_v: 'services/mcpWerkzeuge.js', makler_hub: 'services/mcp/integrationen.js',
    naechster_schritt: 'services/mcp/integrationen.js', nicht_verbunden: 'services/mcp/integrationen.js', nicht_im_paket: 'services/mcp/integrationen.js',
    naechster_aufruf: 'services/mcp/makler.js', nicht_verknuepft: 'services/vivi/viviAuskunft.js' };
  const feldWeg = Object.entries(FELDER).filter(([f, q]) => q && skill.indexOf('`' + f + '`') >= 0 && fs.readFileSync(B(q), 'utf8').indexOf(f) < 0).map(([f]) => f);
  ok(!feldWeg.length, 'Skill: genannte Ergebnisfelder stehen im Code' + (feldWeg.length ? ' (fehlt: ' + feldWeg.join(', ') + ')' : ''));
  const imSkill = [...new Set((skill.match(/`([a-z]+(?:_[a-z]+)+)`/g) || []).map((x) => x.slice(1, -1)))].filter((x) => !FELDER.hasOwnProperty(x));
  /* v6580 · Namen mit Vorsilbe hub_ gegen die Hub-Listen im Code: eigene (linien.js), Linie Makler (makler.js NAMEN, entwurf_senden aus mcpHub.TOR_IMMER),
     Hub 0.49 (mcp/hubAssistent.js NAMEN, sobald im Zweig). tagesplan und postfach sind eigene Werkzeuge nur mit Hub (NAME in tagesplan.js, postfach.js). */
  const LIN = require(B('services/mcp/linien.js')), MAK = require(B('services/mcp/makler.js')), HUBK = require(B('services/mcpHub.js'));
  const hubAss = fs.existsSync(B('services/mcp/hubAssistent.js')) ? require(B('services/mcp/hubAssistent.js')) : null;
  const HUB049 = ['einrichtung_start', 'einrichtung_weiter', 'einrichtung_auswahl', 'einrichtung_zugang', 'einrichtung_stand'];
  const hubBekannt = new Set([].concat(LIN.NAMEN, MAK.NAMEN.map((x) => 'hub_' + x), Object.keys(HUBK.TOR_IMMER || {}).map((x) => 'hub_' + x),
    hubAss && hubAss.NAMEN ? hubAss.NAMEN.map((x) => 'hub_' + x) : []));
  const OHNE_HUB = [require(B('services/mcp/tagesplan.js')).NAME, require(B('services/mcp/postfach.js')).NAME];
  const bekannt = (x) => !!W.finde(x) || hubBekannt.has(x) || OHNE_HUB.indexOf(x) >= 0;
  const wartet = imSkill.filter((x) => !bekannt(x) && !hubAss && HUB049.some((h) => x === 'hub_' + h));
  const skillWeg = imSkill.filter((x) => !bekannt(x) && wartet.indexOf(x) < 0);
  ok(skill && KUNDE(skill) && !skillWeg.length, 'Skill: ohne „–“ und „;“, ' + imSkill.length + ' Werkzeuge genannt, alle vorhanden' + (skillWeg.length ? ' (fehlt: ' + skillWeg.join(', ') + ')' : ''));
  if (wartet.length) console.log('  GELB  ' + wartet.length + ' Namen des Hubs 0.49 noch nicht im Zweig (mcp/hubAssistent.js fehlt): ' + wartet.join(', '));
  ok(OHNE_HUB.every((x) => !W.finde(x)) && LIN.NAMEN.every((x) => !!W.finde(x)), 'Gegenprobe: tagesplan/postfach stehen nicht in der festen Liste, hub_linien schon (Prüfung der Namen greift wirklich)');
  /* v6580 · Marcel 08.12.2026: Erklärung und Einstieg am Anfang, Auflistung ALLER Funktionen, Prüfung zu Beginn mit integrationen_status,
     Vorschlag einmal, Anleitung mit Adresse und Weg, Buchen nur über den Connector ViVi, Makler-Hub */
  ok(/^## Was dieser Skill ist$/m.test(skillMd) && /^## Einstieg$/m.test(skillMd) && skillMd.indexOf('## Was dieser Skill ist') < skillMd.indexOf('## Die sechs Abläufe')
    && skillMd.indexOf('## Einstieg') < skillMd.indexOf('## Die sechs Abläufe'), 'SKILL.md: Erklärung und Einstieg stehen am Anfang, vor den Abläufen');
  ok(/^## Zu Beginn: Verbindungen prüfen \(einmal je Chat\)$/m.test(skillMd) && /`integrationen_status`/.test(skillMd) && /`integration_einrichten`/.test(skillMd)
    && /genau einmal/.test(skillMd) && /nicht wieder an/.test(skillMd), 'SKILL.md: Prüfung zu Beginn (Chat und Konto über integrationen_status), Vorschlag genau einmal, nicht nerven');
  ok(/^## Buchen in ViVi: nur über den Connector ViVi$/m.test(skillMd) && /Nie über den Browser/.test(skillMd), 'SKILL.md: Buchen in ViVi nur über den Connector ViVi, nie über den Browser');
  ok(/^## Makler-Hub$/m.test(skillMd) && /details\.im_paket/.test(skillMd) && /`hub_linien`/.test(skillMd) && /`hub_einrichtung_zugang`/.test(skillMd), 'SKILL.md: Makler-Hub nur im Paket bzw. mit hub_ Werkzeugen, Linien, Einrichtung mit sicherem Link');
  ok(REF.indexOf('einrichtung.md') >= 0 && /Einstellungen › Connectors/.test(refText('einrichtung.md')) && /Einstellungen › Integrationen › API-Zugang/.test(refText('einrichtung.md'))
    && /Mit DealPilot anmelden/.test(refText('einrichtung.md')) && /Reiter Objekt über die ViVi-Leiste/.test(refText('einrichtung.md')), 'referenz/einrichtung.md: Wege für DealPilot, ViVi im Konto, Connector ViVi, Makler-Hub');
  /* Vollständigkeit: jedes Werkzeug aus tools/list steht in referenz/funktionen.md, und keins steht dort, das es nicht gibt */
  const fu = REF.indexOf('funktionen.md') >= 0 ? refText('funktionen.md') : '';
  const alleW = W.liste().map((w) => w.name);
  const fehltInListe = alleW.filter((x) => fu.indexOf('`' + x + '`') < 0);
  ok(fu && !fehltInListe.length, 'referenz/funktionen.md: alle ' + alleW.length + ' Werkzeuge von DealPilot aufgeführt' + (fehltInListe.length ? ' (fehlt: ' + fehltInListe.join(', ') + ')' : ''));
  /* Links im Skill: nur bekannte Adressen (--netz ruft sie zusätzlich ab) */
  const LINKS_OK = ['https://app.dealpilot.immo/mcp', 'https://mcp.vivi-immo.de/mcp'];
  const links = [...new Set(skill.match(/https?:\/\/[^\s`)|>"']+/g) || [])];
  ok(links.length && links.every((l) => LINKS_OK.indexOf(l.replace(/[.,]$/, '')) >= 0), 'Skill: nur bekannte Adressen (' + links.join(', ') + ')');
  if (process.argv.includes('--netz')) {
    for (const l of LINKS_OK) {
      let st = 0; try { st = (await fetch(l, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(15000) })).status; } catch (e) { st = 0; }
      ok(st > 0 && st < 500, 'erreichbar: ' + l + ' (HTTP ' + st + ')');
    }
  }
  ok(!/\d+[,.]\d{2} ?(€|Euro)\b.*(Paket|Monat)|(Paket|Monat).*\d+[,.]\d{2} ?(€|Euro)/.test(skill), 'Skill: keine Paketpreise');
  const zip = path.join(WURZEL, 'frontend', 'downloads', 'dealpilot-vivi-skill.zip');
  let zipOk = false;
  if (fs.existsSync(zip)) {
    const b = fs.readFileSync(zip);
    const namen = []; for (let i = 0; i + 46 < b.length; i++) if (b.readUInt32LE(i) === 0x02014b50) { const n = b.readUInt16LE(i + 28); namen.push(b.slice(i + 46, i + 46 + n).toString('utf8')); }
    zipOk = namen.indexOf('dealpilot-vivi/SKILL.md') >= 0 && REF.every((r) => namen.indexOf('dealpilot-vivi/referenz/' + r) >= 0);   /* v6580 · alle referenz-Dateien */
    ok(zipOk, 'ZIP zum Herunterladen: ' + namen.filter((n) => !/\/$/.test(n)).join(', '));
    const { bauen } = await import(new URL('./skill-zip-bauen.mjs', import.meta.url));
    ok(b.equals(bauen('dealpilot-vivi')), 'ZIP passt zur Skill-Datei (sonst node tools/skill-zip-bauen.mjs dealpilot-vivi)');
    /* v6280 · Verbindungen im Start: ViVi-Connector und Skill-Zeile lesen Adresse und Download aus mcp-apps.js, nichts doppelt */
    const sb = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'startbereich.js'), 'utf8');
    const ma = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'mcp-apps.js'), 'utf8');
    ok(/skillZip: SKILL_ZIP/.test(ma) && /VIVI_MCP: 'https:\/\/mcp\.vivi-immo\.de\/mcp'/.test(ma), 'mcp-apps.js gibt skillZip und VIVI_MCP heraus');
    ok(/data-v="vivimcp"/.test(sb) && /data-v="skill"/.test(sb) && /M\.skillZip/.test(sb) && /M\.VIVI_MCP/.test(sb) && !/dealpilot-vivi-skill\.zip\?v=/.test(sb) && !/mcp\.vivi-immo\.de/.test(sb)
      && /anleitung\('skill'\)/.test(sb) && /ViVi in DealPilot verbunden/.test(sb) && /frei\('mcp'\)\.then\(function \(f\) \{\s*var M = window\.DpMcpApps/.test(sb),
      'Verbindungen: Zeilen ViVi in Claude/ChatGPT und Skill, Adresse und ZIP nur aus mcp-apps.js, Anleitung dieselbe, Stand ViVi in DealPilot, nur mit Vorschau mcp');
    const sbText = (sb.match(/<(?:b|small)>[^']*?<\/(?:b|small)>/g) || []).filter((t) => /ViVi|Skill/.test(t)).map((t) => t.replace(/<[^>]+>/g, ' ')).join(' ');
    ok(/Skill für Abrechnungen mit ViVi/.test(sbText) && KUNDE(sbText), 'Verbindungen: Kundentext der neuen Zeilen ohne „–“ und „;“');
  } else ok(false, 'ZIP zum Herunterladen fehlt: frontend/downloads/dealpilot-vivi-skill.zip');
}

/* v6580 · ViVi-Hinweis (Marcel 08.12.2026: „im mcp den vivi verweis mitnehmen … vivi verknüpfen … um weitere funktionen zu haben“).
   Einmal je Gespräch = in den instructions von initialize. Dazu bei vivi_* ohne Token der Weg mit Link. */
{
  console.log('A  v6580 ViVi-Hinweis (services/mcp/viviHinweis.js)');
  const VH = require(B('services/mcp/viviHinweis.js'));
  const U3 = '33333333-3333-4333-8333-333333333333';
  let feat = { mcp_lesen: true, vivi: true };
  RPC._setzePlanLeser(async () => ({ plan_id: 'investor', plan_features: feat }));
  const anl = async () => (await rpc(zz(U3), 'initialize', { protocolVersion: '2025-06-18' })).result.instructions;
  const t1 = await anl();
  const satz = t1.slice(t1.indexOf(' ViVi (Objektverwaltung)'));
  ok(/ViVi \(Objektverwaltung\) ist in diesem Konto nicht verbunden/.test(t1) && /EINMAL im Gespräch/.test(t1) && /nicht wieder ansprechen/.test(t1)
    && satz.indexOf('feld=pk-vivi-host') > 0 && satz.indexOf('konto=' + I.kontoKurz(U3)) > 0 && /mcp\.vivi-immo\.de\/mcp/.test(satz) && /integration_einrichten/.test(satz),
    'initialize ohne ViVi-Token: Hinweis einmal je Gespräch mit Link an das Konto gebunden, Connector ViVi zum Buchen, Prüfen mit integration_einrichten');
  ok(KUNDE(satz) && !/€|Euro/.test(satz), 'ViVi-Hinweis ohne „–“, „;“ und ohne Preise');
  CREDS[U3 + ':vivi'] = { exists: true, hint: GEHEIM.slice(-4), updatedAt: '2026-12-08' };
  const t2 = await anl();
  ok(!/ViVi \(Objektverwaltung\)/.test(t2) && t2.indexOf(GEHEIM.slice(-4)) < 0, 'mit ViVi-Token: kein Hinweis, nichts vom Token');
  delete CREDS[U3 + ':vivi'];
  feat = { mcp_lesen: true };
  const t3 = await anl();
  ok(/nicht enthalten/.test(t3) && /größeren DealPilot-Paket/.test(t3) && !/ab dem Paket Investor/.test(t3) && /keine Preise nennen/.test(t3) && t3.indexOf('pk-vivi-host') < 0, 'Paket ohne ViVi: nur der Satz zum größeren Paket (pakete_und_preise), kein Link, keine Preise');
  feat = {};
  const t4 = await anl();
  ok(!/ViVi \(Objektverwaltung\)/.test(t4), 'ohne Lesezugriff (Free): kein ViVi-Satz');
  feat = { mcp_lesen: true, vivi: true };
  VH._setzeDeps({ geheimnis: async () => { throw new Error('DB weg'); } });
  const t5 = await anl();
  ok(!/ViVi \(Objektverwaltung\)/.test(t5) && !!t5, 'Fehler beim Lesen des Tokens: lieber kein Hinweis als ein falscher, initialize läuft weiter');
  VH._setzeDeps({ geheimnis: async () => true });
  ok(VH.anleitungSatz(await VH.stand(U3, 'user', { vivi: true }), { userId: U3, basis: BASIS }) === '', 'Gegenprobe: Token gesetzt → leerer Satz');
  VH._setzeDeps(null);
  const wz = VH.werkzeugZusatz({ userId: U3, basis: BASIS });
  ok(/pk-vivi-host/.test(wz.link) && /Mit ViVi verbunden kommen dazu/.test(wz.mehr_mit_vivi) && KUNDE(wz.mehr_mit_vivi + wz.naechster_schritt) && /nie in den Chat/.test(wz.naechster_schritt),
    'vivi_* ohne Token: link, mehr_mit_vivi, naechster_schritt');
  const aw = fs.readFileSync(B('services/agentWerkzeuge.js'), 'utf8');
  ok(/if \(r && r\.nicht_verbunden && ctx\.basis\) Object\.assign\(r, require\('\.\/mcp\/viviHinweis'\)\.werkzeugZusatz\(ctx\)\);/.test(aw), 'agentWerkzeuge._viviWerkzeug: Zusatz nur im Connector (ctx.basis) und nur ohne Token');
  RPC._setzePlanLeser(async () => ({ plan_id: 'free', plan_features: {} }));
}

/* ── B · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') { ok(false, '--live nur gegen Staging (116.203.214.11)'); }
  else {
    console.log('B  Staging, echte Datenbank und öffentliche Adresse (Testkonto wird abgeräumt)');
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-integrationen-pruefen.live.cjs'), 'utf8');
    const r2 = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(r2.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r2.stderr || r2.stdout).trim().slice(0, 400));
    for (const l of zeilen) {
      if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; }
      ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1));
    }
    if (!/^ENDE/m.test(String(r2.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r2.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
