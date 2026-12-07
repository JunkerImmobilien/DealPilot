#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * hub-linien-pruefen.mjs — v6180 · Linien des Hubs im Connector (hub_linien, hub_linien_setzen)
 *
 * An den ECHTEN Dateien, ohne Datenbank (Pool-Attrappe hält user_zusaetze, user_settings, hub_verbindungen, api_keys),
 * ohne Netz (fetch wird ersetzt, der echte Hub wird nie angesprochen):
 *
 *   A  zusatzService: Paket = Plan ∪ Zusatz, wirksam = Paket ohne Abwahl, Abwahl außerhalb des Pakets wirkungslos,
 *      linienWunschPruefen (nicht im Paket, leer, unbekannt, ok), abwahlAufheben (Admin hebt Abwahl genau seiner Linien auf).
 *   B  Werkzeuge durch das echte Tor (mcpWerkzeuge.aufrufen): hub_linien liest, hub_linien_setzen fragt mit Folgen
 *      („Ohne Investor stoppt die Akquise …“), schreibt erst mit Token, nur das eigene Konto, Token eines anderen Kontos
 *      wirkt nicht, Linie außerhalb des Pakets abgewiesen OHNE Token, unverändert = ok ohne Token, nach dem Speichern
 *      Abgleich (Bereich des Schlüssels, Webhook paket.geaendert, Liste des Hubs vergessen).
 *   C  maklerHubService.linienGeaendert: ohne Verbindung nichts, vorhandener Schlüssel bekommt den Bereich, nie ein neuer.
 *   D  mcpHub: hub_linien/hub_linien_setzen sind eigene Werkzeuge (istHub false), gleichnamige Hub-Werkzeuge fallen aus der Liste,
 *      Rechte IMMER, im Hub-Kanal weder gelistet noch aufrufbar.
 *   E  Admin-Route POST /admin/users/:id/zusaetze/flow: requireAdmin, requireRole, admin_audit_log, Abwahl aufheben, Abgleich.
 *   G  Gegenprobe: je eine Manipulation muss ROT werden.
 *
 *   L  --live: Staging im Container (tools/hub-linien-pruefen.live.cjs), echte DB und echtes Tor, Testkonten ohne Hub-Verbindung.
 *
 * Aufruf: node tools/hub-linien-pruefen.mjs [--live]     RC 0 = alles grün
 * ══════════════════════════════════════════════════════════════════════ */
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
let n = 0, fehler = 0;
const STILL = { an: false, rot: 0 };
function ok(b, t) { if (STILL.an) { if (!b) STILL.rot++; return b; } n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* ── Datenbank-Attrappe ── */
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const W_ = { plan: {}, zusatz: {}, settings: {}, verb: {}, keys: {}, neueKeys: 0 };
function reset() { W_.plan = {}; W_.zusatz = {}; W_.settings = {}; W_.verb = {}; W_.keys = {}; W_.neueKeys = 0; WEBHOOK.length = 0; }
const POOL = { query: async (sql, p) => {
  const s = String(sql); p = p || [];
  if (/FROM user_zusaetze/.test(s)) { const z = W_.zusatz[p[0]]; return z ? { rowCount: 1, rows: [z] } : { rowCount: 0, rows: [] }; }
  if (/FROM user_settings/.test(s)) { const v = (W_.settings[p[0]] || {})[p[1] || 'browser_vorgaben']; return v ? { rowCount: 1, rows: [{ wert: v }] } : { rowCount: 0, rows: [] }; }
  if (/INSERT INTO user_settings/.test(s)) { (W_.settings[p[0]] = W_.settings[p[0]] || {})[p[1]] = JSON.parse(p[2]); return { rowCount: 1, rows: [] }; }
  if (/FROM hub_verbindungen WHERE user_id=\$1 AND revoked_at IS NULL/.test(s)) { const v = W_.verb[p[0]]; return v ? { rowCount: 1, rows: [v] } : { rowCount: 0, rows: [] }; }
  if (/SELECT 1 FROM hub_verbindungen/.test(s)) return W_.verb[p[0]] ? { rowCount: 1, rows: [{}] } : { rowCount: 0, rows: [] };
  if (/SELECT scopes FROM api_keys/.test(s)) { const k = W_.keys[p[0]]; return k && k.user === p[1] ? { rowCount: 1, rows: [{ scopes: k.scopes }] } : { rowCount: 0, rows: [] }; }
  if (/UPDATE api_keys SET scopes=/.test(s)) { if (W_.keys[p[1]]) W_.keys[p[1]].scopes = p[0]; return { rowCount: 1, rows: [] }; }
  if (/INSERT INTO api_keys/.test(s)) { W_.neueKeys++; return { rowCount: 1, rows: [{ id: 'neu' }] }; }
  return { rowCount: 0, rows: [] };
} };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
/* Netz: nur eine Attrappe, der echte Hub wird nie angesprochen */
const WEBHOOK = [];
globalThis.fetch = async (url, o) => { WEBHOOK.push({ url: String(url), body: o && o.body ? JSON.parse(o.body) : null }); return { ok: true, status: 200, json: async () => ({}) }; };
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
delete process.env.HUB_MCP_SECRET;
process.env.MAKLERHUB_CLIENT_ID = 'pruefer';
process.env.MAKLERHUB_CLIENT_SECRET = 'x'.repeat(40);
process.env.MAKLERHUB_REDIRECT_URIS = 'https://hub.example.invalid/zurueck';
process.env.MAKLERHUB_WEBHOOK = 'https://hub.example.invalid/webhook';

const _w = console.warn; console.warn = () => {};
const SUB = require(B('services/subscriptionService.js'));
SUB.getEffectivePlan = async (uid) => ({ plan_id: 'pro', plan_features: W_.plan[uid] || {}, trial: false, max_users: 1 });
const Z = require(B('services/zusatzService.js'));
const HD = require(B('services/maklerHubService.js'));
const MH = require(B('services/mcpHub.js'));
const RE = require(B('services/mcpRechte.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const L = require(B('services/mcp/linien.js'));
const KANAL = require(B('services/mcpKanal.js'));
console.warn = _w;
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: ALLE }));
const warte = () => new Promise((r) => setTimeout(r, 30));

const ZUG = {};
const zug = (uid, zid) => { const k = uid + '|' + zid; return ZUG[k] || (ZUG[k] = { user_id: uid, zugang_id: zid, role: 'user', zustand: {} }); };
async function ruf(z, name, args) { const r = await W.aufrufen(z, name, args, 'https://app.staging.dealpilot.immo'); if (r.ctx) z.zustand = W.zustandAus(r.ctx); return r.ergebnis || {}; }

async function pruefeAlles() {
  /* ── A ── */
  reset();
  W_.plan[U1] = { makler_hub: true };
  W_.zusatz[U1] = { aktiv: true, linien: ['privat', 'investor'] };
  let h = await Z.flowLinienHerkunft(U1);
  ok(h.paket.join() === 'makler,privat,investor' && h.linien.join() === 'makler,privat,investor' && !h.abgewaehlt.length, 'A Paket = Plan (makler_hub) ∪ Zusatz (privat, investor), ohne Abwahl alles wirksam');
  W_.settings[U1] = { flow_linien_abwahl: { abgewaehlt: ['makler', 'unsinn'] } };
  h = await Z.flowLinienHerkunft(U1);
  ok(h.linien.join() === 'privat,investor' && h.abgewaehlt.join() === 'makler' && (await Z.flowLinien(U1)).join() === 'privat,investor', 'A Abwahl makler: wirksam privat, investor (flowLinien = dieselbe Rechnung für Hub, auth.js, flow.js)');
  W_.zusatz[U1] = { aktiv: true, linien: ['privat'] };
  W_.settings[U1] = { flow_linien_abwahl: { abgewaehlt: ['investor'] } };
  h = await Z.flowLinienHerkunft(U1);
  ok(h.linien.join() === 'makler,privat' && !h.abgewaehlt.length, 'A Abwahl einer Linie außerhalb des Pakets wirkt nicht und gibt keine dazu');
  W_.settings[U1] = { flow_linien_abwahl: { abgewaehlt: [] } };
  ok(!Z.linienWunschPruefen(['makler', 'privat'], ['investor']).ok && Z.linienWunschPruefen(['makler', 'privat'], ['investor']).grund === 'nicht_im_paket', 'A Wunsch investor ohne investor im Paket: nicht_im_paket');
  ok(Z.linienWunschPruefen(['makler'], []).grund === 'leer' && Z.linienWunschPruefen(['makler'], ['sachverstaendige']).grund === 'unbekannt', 'A leerer Wunsch und unbekannte Linie abgewiesen');
  const w = Z.linienWunschPruefen(['makler', 'privat', 'investor'], ['investor', 'privat']);
  ok(w.ok && w.linien.join() === 'privat,investor' && w.abgewaehlt.join() === 'makler', 'A Wunsch privat+investor bei vollem Paket: Abwahl makler');
  W_.settings[U1] = { flow_linien_abwahl: { abgewaehlt: ['makler', 'investor'] } };
  const au = await Z.abwahlAufheben(U1, ['investor']);
  ok(au.geaendert && W_.settings[U1].flow_linien_abwahl.abgewaehlt.join() === 'makler' && W_.settings[U1].flow_linien_abwahl.quelle === 'admin', 'A Admin schaltet investor frei: Abwahl genau dieser Linie aufgehoben, makler bleibt abgewählt');

  /* ── B ── */
  reset();
  W_.plan[U1] = { makler_hub: true };
  W_.zusatz[U1] = { aktiv: true, linien: ['privat', 'investor'] };
  W_.verb[U1] = { id: 'v1', user_id: U1, api_key_id: 'k1', last_used_at: new Date() };
  W_.keys.k1 = { user: U1, scopes: 'crud flow' };
  const z1 = zug(U1, 11), z2 = zug(U2, 21);
  const l1 = await ruf(z1, 'hub_linien', {});
  ok(l1.ok === true && l1.aktiv.join() === 'makler,privat,investor' && l1.linien.length === 3 && l1.linien.every((x) => x.bedeutung && x.ohne) && l1.hub.verbunden === true,
    'B hub_linien: aktive Linien, Bedeutung und Folgen je Linie, Hub verbunden');
  let r = await ruf(z1, 'hub_linien_setzen', { linien: ['makler', 'privat'] });
  ok(r.bestaetigung_noetig === true && r.nicht_ausgefuehrt === true && /Ohne Investor stoppt die Akquise im Hub, ImmoMetrica-Meldungen kommen nicht mehr an/.test(r.frage)
    && r.naechster_aufruf && /^dpb/.test(r.naechster_aufruf.arguments.bestaetigung) && !W_.settings[U1], 'B Abwahl investor: Rückfrage nennt die Folgen, Token, nichts gespeichert');
  const na = r.naechster_aufruf;
  const fremd = await ruf(z2, na.name, na.arguments);
  ok(fremd.nicht_ausgefuehrt === true && !W_.settings[U1] && !W_.settings[U2], 'B Token eines anderen Kontos: nicht ausgeführt, nichts geschrieben');
  r = await ruf(z1, 'hub_linien_setzen', { linien: ['makler', 'privat'] });
  WEBHOOK.length = 0;
  let vergessen = 0; const altV = MH.vergessen; MH.vergessen = (u) => { if (u === U1) vergessen++; return altV(u); };
  const r2 = await ruf(z1, r.naechster_aufruf.name, r.naechster_aufruf.arguments);
  MH.vergessen = altV;
  await warte();
  ok(r2.ok === true && r2.aktiv.join() === 'makler,privat' && W_.settings[U1].flow_linien_abwahl.abgewaehlt.join() === 'investor' && !W_.settings[U2],
    'B nach dem Ja: Abwahl investor am EIGENEN Konto gespeichert, wirksam makler, privat');
  ok(W_.keys.k1.scopes === 'crud flow' && r2.hub_abgleich && r2.hub_abgleich.verbunden === true && WEBHOOK.some((x) => x.body && x.body.ereignis === 'paket.geaendert' && x.body.konto_id === U1)
    && WEBHOOK.every((x) => /example\.invalid/.test(x.url)) && vergessen === 1, 'B Abgleich: Webhook paket.geaendert (Attrappe), Werkzeugliste des Hubs vergessen, Bereich bleibt crud flow (privat)');
  const amVorher = W_.settings[U1].flow_linien_abwahl.am;
  const alt = await ruf(z1, na.name, na.arguments);
  ok((alt.nicht_ausgefuehrt === true || alt.unveraendert === true) && W_.settings[U1].flow_linien_abwahl.am === amVorher, 'B alter Token (schon verbraucht): nichts geschrieben');
  const r3 = await ruf(z1, 'hub_linien_setzen', { linien: ['makler', 'privat'] });
  ok(r3.ok === true && r3.unveraendert === true && !r3.naechster_aufruf, 'B gleiche Linien: ok, unverändert, kein Token');
  const r4 = await ruf(z1, 'hub_linien_setzen', { linien: ['makler', 'privat', 'investor'] });
  ok(r4.bestaetigung_noetig === true && /Mit Investor wieder an/.test(r4.frage), 'B abgewählte Linie wieder dazu: Rückfrage (im Paket erlaubt)');
  W_.zusatz[U1] = { aktiv: true, linien: ['privat'] };
  W_.settings[U1] = {};
  const r5 = await ruf(z1, 'hub_linien_setzen', { linien: ['privat', 'investor'] });
  ok(r5.ok === false && r5.nicht_ausgefuehrt === true && !r5.naechster_aufruf && r5.grund === 'nicht_im_paket' && /nicht in deinem Paket/.test(r5.hinweis) && !W_.settings[U1].flow_linien_abwahl,
    'B investor nicht im Paket: abgewiesen ohne Token, nichts gespeichert (Kunde schaltet nichts frei)');
  const r6 = await ruf(z1, 'hub_linien_setzen', { linien: [] });
  ok(r6.nicht_ausgefuehrt === true && !r6.naechster_aufruf, 'B leere Liste: Schema bzw. Werkzeug weist ab');

  /* ── C ── */
  reset();
  ok((await HD.linienGeaendert(U1, ['makler'], null)).verbunden === false && !WEBHOOK.length, 'C ohne Verbindung: nichts, kein Webhook');
  W_.verb[U1] = { id: 'v1', user_id: U1, api_key_id: 'k1' };
  W_.keys.k1 = { user: U1, scopes: 'crud flow' };
  const c1 = await HD.linienGeaendert(U1, ['makler'], null);
  await warte();
  ok(c1.verbunden && c1.bereich === 'crud' && W_.keys.k1.scopes === 'crud' && W_.neueKeys === 0, 'C Abwahl privat+investor: vorhandener Schlüssel crud flow → crud, kein neuer Schlüssel');
  W_.verb[U1] = { id: 'v1', user_id: U1, api_key_id: null };
  await HD.linienGeaendert(U1, ['investor'], null);
  ok(W_.neueKeys === 0, 'C Verbindung ohne Schlüssel: kein neuer Schlüssel (der entsteht nur bei GET /hub/konto)');

  /* ── D ── */
  ok(MH.istHub('hub_linien') === false && MH.istHub('hub_linien_setzen') === false && MH.istHub('hub_termine') === true, 'D istHub: hub_linien(_setzen) eigene Werkzeuge, hub_termine vom Hub');
  const fl = MH.fuerListe({ stand: 'ok', produkt: { name: 'Makler-Hub' }, tools: [{ name: 'linien', description: 'x' }, { name: 'termine', description: 'y' }] });
  ok(fl.length === 1 && fl[0].name === 'hub_termine', 'D gleichnamiges Hub-Werkzeug „linien“ fällt aus der Hub-Liste');
  ok(RE.IMMER.hub_linien === true && RE.IMMER.hub_linien_setzen === true && W.finde('hub_linien_setzen').stufe === 'schreiben', 'D Rechte IMMER (auch Konto nur mit Hub), Schreibweg bleibt Stufe schreiben (Einmal-Token)');
  const hubListe = await KANAL.fuehreAus({ userId: U1, role: 'user', quelle: 'hub', basis: 'x', mitHub: false }, 'tools/list', {});
  const hubRuf = await KANAL.fuehreAus({ userId: U1, role: 'user', quelle: 'hub', basis: 'x', mitHub: false }, 'tools/call', { name: 'hub_linien', arguments: {} });
  ok(!hubListe.tools.some((t) => t.name === 'hub_linien' || t.name === 'hub_linien_setzen') && hubRuf.isError === true, 'D Hub-Kanal: weder gelistet noch aufrufbar');

  /* ── E ── */
  const adm = fs.readFileSync(B('routes/admin.js'), 'utf8');
  const i = adm.indexOf("router.post('/users/:id/zusaetze/flow'");
  const route = i >= 0 ? adm.slice(i, adm.indexOf('router.post', i + 10)) : '';
  ok(/requireAdmin, requireRole\('owner'/.test(route) && /await audit\(db, req\.adminUser\.id/.test(route) && /abwahlAufheben/.test(route) && /linienGeaendert/.test(route),
    'E Admin-Route zusaetze/flow: requireAdmin + requireRole(owner…), admin_audit_log, Abwahl aufheben, Abgleich');

  /* ── M · v6360 · Makler-Werkzeuge des Hubs nur mit Linie Makler (services/mcp/makler.js, echte zusatzService-Rechnung) ── */
  reset();
  const MKL = require(B('services/mcp/makler.js'));
  const mkListe = ['termine', 'vorgaenge', 'vorgang', 'unterschrift_anfordern', 'unterschrift_status', 'vorhaben_bestaetigen', 'dokumente_entwerfen']
    .map((x) => ({ name: 'hub_' + x, description: 'x', inputSchema: { type: 'object', properties: {} }, annotations: {} }));
  const mak = (l) => l.filter((t) => MKL.istMakler(t.name.slice(4))).length;
  W_.plan[U1] = { makler_hub: true };
  ok(await MKL.linieAktiv(U1) === true && mak(MKL.filtern(mkListe, true)) === 6, 'M Plan makler_hub: Linie Makler aktiv, alle Makler-Werkzeuge gelistet');
  W_.settings[U1] = { flow_linien_abwahl: { abgewaehlt: ['makler'] } };
  const ohne = MKL.filtern(mkListe, await MKL.linieAktiv(U1));
  ok(await MKL.linieAktiv(U1) === false && mak(ohne) === 3 && ['hub_unterschrift_anfordern', 'hub_unterschrift_status', 'hub_vorhaben_bestaetigen'].every((x) => ohne.some((t) => t.name === x)) && !ohne.some((t) => t.name === 'hub_vorgaenge' || t.name === 'hub_vorgang' || t.name === 'hub_dokumente_entwerfen') && ohne.some((t) => t.name === 'hub_termine'),
    'M Makler abgewählt: nur die 3 Unterschrift-Werkzeuge (alle Linien), vorgaenge, vorgang, dokumente_entwerfen fehlen, termine bleibt');
  reset();
  W_.zusatz[U1] = { aktiv: true, linien: ['privat', 'investor'] };
  ok(await MKL.linieAktiv(U1) === false && mak(MKL.filtern(mkListe, await MKL.linieAktiv(U1))) === 3, 'M nur Privat und Investor: Unterschrift ja (3), Makler-Werkzeuge nein');
  W_.zusatz[U1] = { aktiv: true, linien: ['makler'] };
  ok(await MKL.linieAktiv(U1) === true, 'M Zusatz Flow mit Linie Makler: aktiv');
}

/* ── Lauf ── */
console.log('hub-linien-pruefen (v6180)');
await pruefeAlles();

/* ── G · Gegenprobe ── */
console.log('G  Gegenprobe (je eine Manipulation muss ROT werden)');
async function gegen(titel, an, aus) {
  an(); STILL.an = true; STILL.rot = 0;
  try { await pruefeAlles(); } catch (e) { STILL.rot++; }
  STILL.an = false; aus();
  ok(STILL.rot > 0, 'Gegenprobe rot: ' + titel + ' (' + STILL.rot + ' rot)');
}
const oW = Z.linienWunschPruefen;
await gegen('Kunde darf jede Linie wählen', () => { Z.linienWunschPruefen = (p, w) => ({ ok: true, linien: Z.linienSaeubern(w), abgewaehlt: [] }); }, () => { Z.linienWunschPruefen = oW; });
const oI = MH.istHub;
await gegen('hub_linien geht an den Hub', () => { MH.istHub = (x) => String(x).indexOf('hub_') === 0; }, () => { MH.istHub = oI; });
const oH = Z.flowLinienHerkunft;
await gegen('Abwahl wird nicht angewandt', () => { Z.flowLinienHerkunft = async (u, p) => { const r = await oH(u, p); return Object.assign({}, r, { linien: r.paket, abgewaehlt: [] }); }; }, () => { Z.flowLinienHerkunft = oH; });
const oVfn = W.finde('hub_linien_setzen').fn;
await gegen('Rückfrage ohne Folgen', () => { W.finde('hub_linien_setzen').fn = async (c, a) => { const x = await oVfn(c, a); if (x && x.bestaetigungsfrage) x.bestaetigungsfrage = 'Soll ich?'; return x; }; }, () => { W.finde('hub_linien_setzen').fn = oVfn; });
{
  const MKL = require(B('services/mcp/makler.js'));
  const oF = MKL.filtern;
  await gegen('Makler-Werkzeuge ohne Linie gelistet', () => { MKL.filtern = (l) => oF(l, true); }, () => { MKL.filtern = oF; });
  await gegen('Unterschrift wieder nur mit Linie Makler', () => { MKL.LINIENFREI.splice(0); }, () => { MKL.LINIENFREI.push('unterschrift_anfordern', 'unterschrift_status', 'vorhaben_bestaetigen'); });
}
const oG = HD.linienGeaendert;
await gegen('kein Abgleich nach dem Speichern', () => { HD.linienGeaendert = async () => null; }, () => { HD.linienGeaendert = oG; });

if (process.argv.includes('--live')) {
  console.log('L  Staging, echte Datenbank, Testkonten ohne Hub-Verbindung (werden abgeräumt)');
  const r = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: fs.readFileSync(path.join(WURZEL, 'tools/hub-linien-pruefen.live.cjs'), 'utf8'), encoding: 'utf8', timeout: 300000 });
  const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
  for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
  if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
}
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
