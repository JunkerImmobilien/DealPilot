#!/usr/bin/env node
/* tools/hub-dp-pruefen.mjs — v6010 · Hub → DealPilot (POST /api/v1/hub/mcp, routes/hubMcp.js + services/mcpKanal.js)
 *
 * Ohne Server und ohne Datenbank, an den ECHTEN Dateien:
 *   A Signatur gültig, falsch, abgelaufen, Kopf fehlt (signaturOk)
 *   B Route: 503 ohne DP_HUB_SECRET, 401 falsche Signatur, 400 kaputt, 404 ohne Verknüpfung, 403 Konto/Vorschau, 200, 429
 *   C Rechte je Plan (Free, nur lesen, alles), keine hub_-Werkzeuge, _meta und annotations
 *   D Bestätigung: schreibend erst Vorschau, dann mit bestaetigt; kostenpflichtig nur nach Preisansage, naechster_aufruf
 *   E Unterlagen gesperrt ohne Schalter, mit Schalter geschwärzt, übrige Ausgaben Klartext
 * --live=<basis>  zusätzlich gegen einen Server: ohne Secret dort 503, sonst falsche Signatur 401 (nie mit echtem Secret)
 * Testwerte nur im Prozess, nie in eine .env.
 */
import path from 'node:path';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { _q: async () => { throw new Error('keine Datenbank'); } };
POOL.query = (...a) => POOL._q(...a);
/* Express nur als Attrappe: die Route wird direkt aufgerufen (bearbeiten), die Montage prüft --live */
const _r = () => { const x = function () {}; ['post', 'all', 'use', 'get'].forEach((k) => { x[k] = () => x; }); return x; };
const EXPRESS = Object.assign(_r, { Router: _r, raw: () => (q, s, nx) => nx(), json: () => (q, s, nx) => nx() });
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') return POOL;
  if (req === 'express') return EXPRESS;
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
const ROUTE = require(B('routes/hubMcp.js'));
const KANAL = require(B('services/mcpKanal.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const RECHTE = require(B('services/mcpRechte.js'));

const SECRET = 'pruefer-' + crypto.randomBytes(24).toString('hex');   /* nur in diesem Prozess */
const UID = '11111111-2222-4333-8444-555555555555';
const jetzt = () => Math.floor(Date.now() / 1000);
const sig = (z, roh, s) => crypto.createHmac('sha256', s || SECRET).update(z + '.' + roh).digest('hex');

function anfrage(rumpf, kopf) {
  const roh = typeof rumpf === 'string' ? rumpf : JSON.stringify(rumpf);
  const z = String(jetzt());
  const h = Object.assign({ 'x-dp-zeit': z, 'x-dp-signatur': sig(z, roh), host: 'app.staging.dealpilot.immo' }, kopf || {});
  return { body: Buffer.from(roh), protocol: 'https', get: (k) => h[String(k).toLowerCase()] };
}
async function senden(req) {
  const res = { statusCode: 200, body: null, headersSent: false, set() { return this; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; this.headersSent = true; return this; } };
  await ROUTE.bearbeiten(req, res);
  return res;
}

/* Planleser und Werkzeug-Aufrufer als Attrappen (der Rest ist echt) */
let PLAN = {};
KANAL._setzePlanLeser(async () => ({ plan_id: 'x', plan_features: PLAN }));
const AUFRUFE = [];
let ANTWORT = () => ({ fehler: false, ergebnis: { ok: true } });
KANAL._setzeAufrufer(async (z, name, args, basis, ctx) => { AUFRUFE.push({ name, args }); return ANTWORT(name, args, ctx); });
const ALLES = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };

console.log('A · Signatur');
{
  const roh = Buffer.from('{"a":1}');
  const z = jetzt();
  ok(ROUTE.signaturOk(SECRET, String(z), sig(z, '{"a":1}'), roh), 'gültige Signatur angenommen');
  ok(!ROUTE.signaturOk(SECRET, String(z), sig(z, '{"a":2}'), roh), 'Signatur über anderen Rumpf abgelehnt');
  ok(!ROUTE.signaturOk(SECRET, String(z), sig(z, '{"a":1}', 'anderes-secret'), roh), 'Signatur mit anderem Secret abgelehnt');
  ok(!ROUTE.signaturOk(SECRET, String(z - 301), sig(z - 301, '{"a":1}'), roh), 'abgelaufen (301 s alt) abgelehnt');
  ok(ROUTE.signaturOk(SECRET, String(z - 299), sig(z - 299, '{"a":1}'), roh), '299 s alt noch angenommen');
  ok(!ROUTE.signaturOk(SECRET, String(z + 301), sig(z + 301, '{"a":1}'), roh), '301 s in der Zukunft abgelehnt');
  ok(!ROUTE.signaturOk(SECRET, '', '', roh), 'ohne Köpfe abgelehnt');
  ok(!ROUTE.signaturOk(SECRET, String(z), 'zz' + sig(z, '{"a":1}').slice(2), roh), 'kaputte Hex-Signatur abgelehnt');
  ok(ROUTE.signatur(SECRET, z, roh) === sig(z, '{"a":1}'), 'Format hex(HMAC-SHA256(secret, `${zeit}.${roh}`))');
}

console.log('B · Route');
const KONTO = { userId: UID, role: 'user', aktiv: true, unterlagenLesen: false };
let konto = KONTO, vorschauFrei = true;
ROUTE._setze({ konto: async () => konto, vorschau: async () => vorschauFrei });
{
  delete process.env.DP_HUB_SECRET;
  let r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 503, 'ohne DP_HUB_SECRET 503 (' + r.statusCode + ')');
  process.env.HUB_MCP_SECRET = SECRET;   /* das Secret der Gegenrichtung zählt hier nicht */
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 503, 'HUB_MCP_SECRET allein reicht nicht (503)');
  delete process.env.HUB_MCP_SECRET;
  process.env.DP_HUB_SECRET = SECRET;
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }, { 'x-dp-signatur': 'ab'.repeat(32) }));
  ok(r.statusCode === 401, 'falsche Signatur 401');
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }, { 'x-dp-zeit': String(jetzt() - 400) }));
  ok(r.statusCode === 401, 'abgelaufene Zeit 401');
  r = await senden(anfrage('kein json'));
  ok(r.statusCode === 400, 'Rumpf kein JSON 400');
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'initialize' }));
  ok(r.statusCode === 400, 'method unbekannt 400');
  r = await senden(anfrage({ method: 'tools/list' }));
  ok(r.statusCode === 400, 'dealpilotUserId fehlt 400');
  konto = null;
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 404 && r.body.error === 'nicht_verknuepft', 'ohne aktive Hub-Verknüpfung 404');
  r = await senden(anfrage({ dealpilotUserId: 'keine-uuid', method: 'tools/list', params: {} }));
  ok(r.statusCode === 404, 'keine UUID 404');
  konto = Object.assign({}, KONTO, { aktiv: false });
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 403 && r.body.code === 'konto', 'Konto inaktiv 403');
  konto = KONTO; vorschauFrei = false;
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 403 && r.body.code === 'vorschau', 'Vorschau gesperrt 403');
  vorschauFrei = true; PLAN = ALLES;
  r = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} }));
  ok(r.statusCode === 200 && Array.isArray(r.body.tools) && r.body.tools.length > 20, '200 tools/list (' + (r.body && r.body.tools && r.body.tools.length) + ' Werkzeuge)');
  ROUTE._taktLeeren();
  let zuViel = 0;
  for (let i = 0; i < 125; i++) { const x = await senden(anfrage({ dealpilotUserId: UID, method: 'tools/list', params: {} })); if (x.statusCode === 429) zuViel++; }
  ok(zuViel === 5, 'Ratenbegrenzung: 120 je Minute, danach 429 (' + zuViel + ' × 429)');
  ROUTE._taktLeeren();
}

const K = (x) => Object.assign({ userId: UID, role: 'user', quelle: 'hub', dokumenteLesen: false, basis: 'https://app.staging.dealpilot.immo', mitHub: false }, x || {});

console.log('C · Rechte je Plan, keine hub_-Werkzeuge');
{
  process.env.HUB_MCP_SECRET = SECRET;   /* auch wenn die Gegenrichtung eingerichtet ist: hier keine hub_ */
  PLAN = {};
  let l = (await KANAL.fuehreAus(K(), 'tools/list', {})).tools.map((w) => w.name);
  ok(l.every((x) => RECHTE.IMMER[x]), 'Free: nur Hilfe, Pakete, Integrationen (' + l.join(', ') + ')');
  PLAN = { mcp_lesen: true };
  const lesen = (await KANAL.fuehreAus(K(), 'tools/list', {})).tools;
  ok(lesen.some((w) => w.name === 'objekte_liste') && !lesen.some((w) => w.name === 'objekt_anlegen') && !lesen.some((w) => w.name === 'pdf_erstellen'),
    'nur mcp_lesen: objekte_liste ja, objekt_anlegen und pdf_erstellen nein');
  PLAN = ALLES;
  const alle = (await KANAL.fuehreAus(K(), 'tools/list', {})).tools;
  const soll = W.liste().map((w) => w.name).filter((x) => !String(x).startsWith('hub_'));
  ok(alle.length === soll.length, 'alles: dieselbe Liste wie /mcp ohne hub_ (' + alle.length + ' = ' + soll.length + ')');
  ok(!alle.some((w) => w.name.startsWith('hub_')), 'keine hub_-Werkzeuge in tools/list');
  const ab = alle.find((w) => w.name === 'marktbericht_abrufen');
  ok(ab && ab._meta.kostet_kontingent === true && ab._meta.bestaetigung_noetig === true && ab.annotations && ab.annotations.openWorldHint === true,
    'marktbericht_abrufen: _meta.kostet_kontingent, bestaetigung_noetig, annotations');
  const pr = alle.find((w) => w.name === 'marktbericht_preis');
  ok(pr && pr._meta.kostet_kontingent === false, 'marktbericht_preis kostet nichts');
  const an = alle.find((w) => w.name === 'objekt_anlegen');
  ok(an && an._meta.stufe === 'schreiben' && an._meta.bestaetigung_noetig && an.annotations.readOnlyHint === false, 'objekt_anlegen: stufe schreiben, readOnlyHint false');
  ok(alle.filter((w) => w._meta.unterlagen_inhalt).map((w) => w.name).sort().join(',') === Object.keys(W.INHALT_WERKZEUGE).filter((x) => soll.indexOf(x) >= 0).sort().join(','),
    '_meta.unterlagen_inhalt genau bei den Inhaltswerkzeugen');
  const hc = await KANAL.fuehreAus(K(), 'tools/call', { name: 'hub_termine', arguments: {} });
  ok(hc.isError && hc.structuredContent.nicht_ausgefuehrt, 'hub_-Aufruf über diesen Weg abgelehnt');
  PLAN = {};
  AUFRUFE.length = 0;
  const g = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekte_liste', arguments: {} });
  ok(g.isError && g.structuredContent.gesperrt === 'paket' && AUFRUFE.length === 0, 'Free: objekte_liste gesperrt (paket), nicht ausgeführt');
  PLAN = { mcp_lesen: true };
  const g2 = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekt_anlegen', arguments: { beschreibung: 'x', bestaetigt: true } });
  ok(g2.structuredContent.gesperrt === 'paket' && AUFRUFE.length === 0, 'ohne mcp_schreiben: objekt_anlegen gesperrt, auch mit bestaetigt');
  delete process.env.HUB_MCP_SECRET;
}

console.log('D · Bestätigung');
{
  PLAN = ALLES; AUFRUFE.length = 0;
  const a1 = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekt_anlegen', arguments: { beschreibung: 'ETW in Bielefeld, 68 m², 189.000 €' } });
  const s1 = a1.structuredContent;
  ok(s1.bestaetigung_noetig === true && s1.nicht_ausgefuehrt === true && AUFRUFE.length === 0, 'objekt_anlegen ohne bestaetigt: nicht ausgeführt, bestaetigung_noetig');
  ok(typeof s1.frage === 'string' && s1.frage.indexOf('?') > 0 && !/[–;]/.test(s1.frage), 'frage vorhanden, ohne – und ; (' + s1.frage + ')');
  ok(s1.vorschau && s1.vorschau.werkzeug === 'objekt_anlegen' && s1.naechster_aufruf && s1.naechster_aufruf.arguments.bestaetigt === true && /^dpb[a-z]{40}$/.test(s1.naechster_aufruf.arguments.bestaetigung || ''), 'vorschau und naechster_aufruf mit bestaetigt:true und Einmal-Token (v6020)');
  const a2 = await KANAL.fuehreAus(K(), 'tools/call', s1.naechster_aufruf);
  ok(!a2.isError && AUFRUFE.length === 1 && AUFRUFE[0].args.bestaetigt === true, 'zweiter Aufruf mit naechster_aufruf unverändert ausgeführt');
  const a3 = await KANAL.fuehreAus(K(), 'tools/call', s1.naechster_aufruf);
  ok(a3.structuredContent.bestaetigung_noetig === true && AUFRUFE.length === 1, 'derselbe naechster_aufruf ein zweites Mal: nicht ausgeführt, neue Rückfrage');
  const a4 = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekt_anlegen', arguments: { beschreibung: 'x', bestaetigt: true } });
  ok(a4.structuredContent.bestaetigung_noetig === true && AUFRUFE.length === 1, 'bestaetigt:true ohne Token (wie ein Modell es setzen könnte): nicht ausgeführt');
  for (const name of ['felder_aendern', 'vorgaben_setzen']) {
    AUFRUFE.length = 0;
    const r = await KANAL.fuehreAus(K(), 'tools/call', { name: name, arguments: { felder: { d1z: 3.5 } } });
    ok(r.structuredContent.bestaetigung_noetig && AUFRUFE.length === 0, name + ' ohne bestaetigt nicht ausgeführt');
  }
  /* kostenpflichtig: der ECHTE Aufrufer (werkzeuge.aufrufen) lehnt ohne bestaetigt bzw. ohne Preisansage ab */
  KANAL._setzeAufrufer(null);
  const k1 = await KANAL.fuehreAus(K(), 'tools/call', { name: 'marktbericht_abrufen', arguments: {} });
  ok(k1.structuredContent.nicht_ausgefuehrt && k1.structuredContent.bestaetigung_noetig, 'marktbericht_abrufen ohne bestaetigt: nicht ausgeführt, bestaetigung_noetig');
  const k2 = await KANAL.fuehreAus(K({ userId: '99999999-2222-4333-8444-555555555555' }), 'tools/call', { name: 'marktbericht_abrufen', arguments: { bestaetigt: true } });
  ok(k2.structuredContent.nicht_ausgefuehrt && /Preisansage/.test(k2.structuredContent.hinweis || ''), 'mit bestaetigt aber ohne Preisansage: nicht ausgeführt, nichts verbraucht');
  KANAL._setzeAufrufer(async (z, name, args, basis, ctx) => { AUFRUFE.push({ name, args }); return ANTWORT(name, args, ctx); });
  ANTWORT = (name, args, ctx) => name === 'marktbericht_preis' && (ctx.merkeAngebot(UID, 'Musterweg 1', 1), ctx.bestaetigung = 'Bestätigung: *Marktpreisindikation* für *Musterweg 1*. Das verbraucht 1 Marktpreisindikation aus deinem Kontingent. Soll ich sie abrufen? Antworte *Ja* oder *Nein*.')
    ? { fehler: false, ergebnis: { ok: true, abrufbar: true, stufe: 1, name: 'Marktpreisindikation', bestaetigungsfrage: 'Bestätigung: *Marktpreisindikation* für *Musterweg 1*. Das verbraucht 1 Marktpreisindikation aus deinem Kontingent.\nSoll ich sie abrufen? Antworte *Ja* oder *Nein*.', hinweis_claude: 'x' } }
    : { fehler: false, ergebnis: { ok: true } };
  const p = (await KANAL.fuehreAus(K(), 'tools/call', { name: 'marktbericht_preis', arguments: { id: UID, stufe: 1 } })).structuredContent;
  ok(p.bestaetigung_noetig && p.naechster_aufruf && p.naechster_aufruf.name === 'marktbericht_abrufen' && p.naechster_aufruf.arguments.bestaetigt === true,
    'Preisansage: bestaetigung_noetig, naechster_aufruf marktbericht_abrufen {bestaetigt:true}');
  ok(/Kontingent/.test(p.frage) && !/\*|Antworte/.test(p.frage) && !p.hinweis_claude, 'frage mit Kontingent, ohne Sternchen und Claude-Hinweis');
  AUFRUFE.length = 0;
  const ab = await KANAL.fuehreAus(K(), 'tools/call', p.naechster_aufruf);
  ok(!ab.isError && AUFRUFE.length === 1 && AUFRUFE[0].name === 'marktbericht_abrufen', 'naechster_aufruf der Preisansage unverändert: Abruf ausgeführt');
  const ab2 = await KANAL.fuehreAus(K(), 'tools/call', p.naechster_aufruf);
  ok(ab2.structuredContent.nicht_ausgefuehrt === true && AUFRUFE.length === 1, 'derselbe Abruf-Token zweimal: nicht ausgeführt');
  ANTWORT = () => ({ fehler: false, ergebnis: { ok: true } });
}

console.log('E · Unterlagen und Klartext');
{
  PLAN = ALLES; AUFRUFE.length = 0;
  for (const name of Object.keys(W.INHALT_WERKZEUGE)) {
    if (!W.finde(name)) continue;
    const r = await KANAL.fuehreAus(K({ dokumenteLesen: false }), 'tools/call', { name: name, arguments: {} });
    ok(r.structuredContent.gesperrt === 'dokumente' && /Hub-Assistent darf/.test(r.structuredContent.hinweis), name + ' ohne Schalter gesperrt, Weg genannt');
  }
  ok(AUFRUFE.length === 0, 'kein Inhaltswerkzeug ausgeführt');
  ANTWORT = () => ({ fehler: false, ergebnis: { ok: true, text: 'Mietvertrag mit Max Mustermann, max.mustermann@beispiel.de, Telefon 0171 1234567' } });
  const d = await KANAL.fuehreAus(K({ dokumenteLesen: true }), 'tools/call', { name: 'dokument_lesen', arguments: { id: UID } });
  const t = JSON.stringify(d.structuredContent);
  ok(AUFRUFE.length === 1 && t.indexOf('max.mustermann@beispiel.de') < 0 && /\[E-Mail \d+\]/.test(t), 'mit Schalter ausgeführt und geschwärzt (' + t.slice(0, 120) + ')');
  ANTWORT = () => ({ fehler: false, ergebnis: { ok: true, objekte: [{ adresse: 'Musterweg 1', verwalter: 'max.mustermann@beispiel.de' }] } });
  const o = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekte_liste', arguments: {} });
  ok(JSON.stringify(o.structuredContent).indexOf('max.mustermann@beispiel.de') > 0 && o.content[0].text.indexOf('max.mustermann@beispiel.de') > 0, 'übrige Ausgaben im Klartext');
}

const live = (process.argv.find((a) => a.startsWith('--live=')) || '').slice(7);
if (live) {
  console.log('F · live gegen ' + live + ' (ohne echtes Secret)');
  const roh = JSON.stringify({ dealpilotUserId: UID, method: 'tools/list', params: {} });
  const z = String(jetzt());
  const r = await fetch(live.replace(/\/$/, '') + '/api/v1/hub/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-DP-Zeit': z, 'X-DP-Signatur': sig(z, roh) }, body: roh });
  const j = await r.json().catch(() => null);
  ok(r.status === 503 || r.status === 401, 'Route erreichbar über Caddy, ohne Secret 503 bzw. mit fremder Signatur 401 (' + r.status + ' ' + JSON.stringify(j) + ')');
  const g = await fetch(live.replace(/\/$/, '') + '/api/v1/hub/mcp');
  ok(g.status === 405, 'GET 405 (' + g.status + ')');
}

console.log('\n' + (fehler ? 'ROT: ' + fehler + ' von ' + n : 'GRÜN: ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
