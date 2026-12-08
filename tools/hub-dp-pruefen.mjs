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
  /* pruefer-rot-1207 · Seit v6520 (592393dc2, 07.12.2026) filtern /mcp (mcpRpc) UND der Hub-Kanal (mcpKanal.liste) die fünf
     Partner-Werkzeuge über mcp/partner.filtern: nur mit Plan-Merkmal reseller oder als Berater eines Partners. Der
     Prüfer zog sie trotzdem in die Soll-Liste und war seitdem rot (115 = 120), das Produkt war richtig. */
  const PARTNER = require(B('services/mcp/partner.js'));
  const soll = W.liste().map((w) => w.name).filter((x) => !String(x).startsWith('hub_') && !PARTNER.istPartnerWerkzeug(x));
  ok(alle.length === soll.length && soll.every((x) => alle.some((w) => w.name === x)) && !alle.some((w) => PARTNER.istPartnerWerkzeug(w.name)),
    'alles ohne Partner-Paket: dieselbe Liste wie /mcp ohne hub_ und ohne Partner-Werkzeuge (' + alle.length + ' = ' + soll.length + ')');
  PLAN = Object.assign({}, ALLES, { reseller: true });
  PARTNER._setzeDeps({ plan: async () => ({ plan_id: 'partner', plan_features: PLAN }), beraterInhaber: async () => null });
  const mitP = (await KANAL.fuehreAus(K(), 'tools/list', {})).tools;
  /* v6560 · dazu die Portal-Werkzeuge (services/mcp/partnerPortal.js), gezählt wie mcp/partner.istPartnerWerkzeug */
  const pNamen = W.liste().map((w) => w.name).filter((x) => PARTNER.istPartnerWerkzeug(x));
  ok(pNamen.length === PARTNER.NAMEN.length + PARTNER.PP.NAMEN.length && pNamen.every((x) => mitP.some((w) => w.name === x)) && mitP.length === soll.length + pNamen.length,
    'mit Partner-Paket: zusätzlich die ' + pNamen.length + ' Partner-Werkzeuge, Cockpit und Portal (' + mitP.length + ')');
  PARTNER._setzeDeps({});
  PLAN = ALLES;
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
  {
    /* v6570 · Hub 0.49.0: die neuen Hub-Werkzeuge kommen über DIESEN Weg (Hub ruft DealPilot) nie zurück zum Hub, und kein DealPilot-Werkzeug
       trägt einen ihrer Namen ohne Vorsilbe (DealPilots eigene Einrichtung heißt einrichtung_gefuehrt/_speichern) */
    const HA = require(B('services/mcp/hubAssistent.js'));
    ok(!alle.some((w) => HA.NAMEN.indexOf(w.name) >= 0 || HA.NAMEN.indexOf(String(w.name).replace(/^hub_/, '')) >= 0) && !W.liste().some((w) => HA.NAMEN.indexOf(w.name) >= 0),
      'keine Namenskollision mit den 16 Werkzeugen des Hubs 0.49.0, keines davon in tools/list dieses Wegs');
    let abgelehnt = 0;
    for (const x of ['hub_vorschlag_annehmen', 'hub_einrichtung_auswahl', 'hub_einrichtung_zugang', 'hub_entwurf_senden', 'einrichtung_start']) {
      const r = await KANAL.fuehreAus(K(), 'tools/call', { name: x, arguments: { nr: 1, bestaetigt: true } });
      if (r.isError && r.structuredContent && r.structuredContent.nicht_ausgefuehrt) abgelehnt++;
    }
    ok(abgelehnt === 5, 'Hub-Werkzeuge (Vorschlag annehmen, Einrichtung, Senden) über diesen Weg abgelehnt (' + abgelehnt + ' von 5)');
  }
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
  /* v6040: der content-Text ist die knappe Fassung (Anschrift ja, Verwalter nicht), das volle Ergebnis steht in structuredContent */
  ok(JSON.stringify(o.structuredContent).indexOf('max.mustermann@beispiel.de') > 0 && o.content[0].text.indexOf('Musterweg 1') > 0, 'übrige Ausgaben im Klartext');
}

console.log('G · v6040 so_sagen und knappe Fassung im Hub-Kanal (erfundene Daten)');
{
  KANAL._zustandLeeren();
  PLAN = ALLES;
  const HINWEIS = 'Bezeichne Objekte gegenüber dem Nutzer mit Objektnummer (objektnummer, z. B. 2026-1056) und Adresse, bei gleicher Adresse zusätzlich mit Status (status_text), angelegt am und dem, was sie unterscheidet. Nie nur „Objekt 2“. Für Folgeaufrufe die id nehmen.';
  const ST = [['bestand', 'Gewonnen · im Bestand'], ['in_pruefung', 'In Prüfung (Ankauf)'], ['verloren', 'Verloren']];
  const uid = (i) => 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0');
  /* objekte_liste im echten Format (agentWerkzeuge.objekte_liste), 40 Objekte: 27 Bestand, 10 Prüfung, 3 verloren */
  const OL = { anzahl: 40, hinweis: HINWEIS, objekte: Array.from({ length: 40 }, (_, i) => {
    const st = i < 27 ? ST[0] : i < 37 ? ST[1] : ST[2];
    return { nummer: i + 1, id: uid(i + 1), adresse: 'Musterstraße ' + (i + 1) + ', 12345 Beispielstadt', kaufpreis_eur: String(150000 + i * 1000),
      objektnummer: '2026-' + (1000 + i), status: st[0], status_text: st[1], angelegt_am: '01.07.2026', geaendert_am: '02.12.2026', objektart: 'ETW',
      wohnflaeche_m2: 60 + i, baujahr: '1990', dealscore: 40 + i, dealscore_stufe: 'SOLIDE', investor_deal_score: 50 + (i % 30), investor_stufe: 'SOLIDE',
      unterscheidet_sich_in: i % 7 === 0 ? 'Status ' + st[1] + ', angelegt am 01.07.2026' : undefined };
  }) };
  ANTWORT = (name) => ({ fehler: false, ergebnis: JSON.parse(JSON.stringify(name === 'objekte_liste' ? OL : PORT)) });
  /* portfolio_lesen im echten Format: vermoegensbilanz, so_schreiben, 27 Objekte mit Pilot-Analyse (der große Teil) */
  const bil = { gesamtinvestition_eur: 5123456, kaufpreissumme_eur: 4800000, eigenkapital_eingesetzt_eur: 900000, darlehen_aufgenommen_eur: 4200000,
    restschuld_heute_eur: 3950000, verbindlichkeiten_eur: 3950000, tilgung_eur_jahr: 84000, zins_eur_jahr: 141000, kapitaldienst_eur_jahr: 225000,
    miete_kalt_eur_jahr: 312000, miete_kalt_eur_monat: 26000, cashflow_nach_steuer_eur_jahr: 18450, cashflow_vor_steuer_eur_jahr: 12300,
    bruttomietrendite_prozent: 6.5, nettomietrendite_prozent: 4.9, dscr_portfolio: 1.21 };
  const PORT = { vorhanden: true, stand: 'Stand: heute 09:12 Uhr', geaendert_seitdem: 0, objekte_angelegt: 40, objekte_im_bestand: 27,
    so_sagen_anzahl: '40 Objekte angelegt, davon 27 im Bestand', hinweis_anzahl: 'x'.repeat(300), hinweis: 'y'.repeat(600),
    so_schreiben: Object.fromEntries(Object.keys(bil).filter((k) => /_eur(_jahr|_monat)?$/.test(k)).map((k) => [k, bil[k].toLocaleString('de-DE') + ' EUR'])),
    daten: { art: 'portfolio', stand: '2026-12-04', anzahl_objekte: 27, objekte_im_payload: 27, vermoegensbilanz: bil, portfolio_score: 68,
      projektion: [{ jahr: 1, restschuld_eur: 3900000 }, { jahr: 5, restschuld_eur: 3500000 }, { jahr: 10, restschuld_eur: 2900000 }],
      objekte: Array.from({ length: 27 }, (_, i) => ({ id: uid(i + 1), name: 'Musterstraße ' + (i + 1), ort: 'Beispielstadt', kaufpreis_eur: 150000 + i * 1000,
        cashflow_nach_steuer_eur_jahr: 900 - i * 80, cashflow_vor_steuer_eur_jahr: 600 - i * 70, miete_kalt_eur_jahr: 9000, restschuld_eur: 120000, dscr: 1.1,
        ltv_prozent: 80, bruttomietrendite_prozent: 6, dealpilot_score: 60 + (i % 20), investor_deal_score: 55 + (i % 25),
        pilot_analyse: { kurz: 'Erfundene Pilot-Analyse. '.repeat(50) } })) } };

  const MAX_HUB = 3500;
  const vorher = (erg) => JSON.stringify(erg, null, 1).length;   /* so lang war der content-Text bis v6030 (JSON mit Einrückung 1) */
  const ol = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekte_liste', arguments: {} });
  const tOl = ol.content[0].text;
  console.log('  ..  objekte_liste content: vorher ' + vorher(Object.assign({}, OL, { so_sagen: 'x' })) + ', jetzt ' + tOl.length + ' Zeichen');
  ok(ol.content.length === 1 && tOl.length < MAX_HUB, 'objekte_liste im Hub-Kanal: content unter ' + MAX_HUB + ' Zeichen (' + tOl.length + ')');
  ok(/^so_sagen: Du hast 40 Objekte, 27 im Bestand, 10 in Prüfung und 3 verloren\./.test(tOl), 'content beginnt mit so_sagen, darin die Anzahl je Status (' + tOl.slice(0, 110) + ')');
  ok(ol.structuredContent.objekte.length === 40 && ol.structuredContent.hinweis === HINWEIS && ol.structuredContent.anzahl === 40
    && ol.structuredContent.anzahl_je_status.bestand === 27 && ol.structuredContent.anzahl_je_status.in_pruefung === 10 && ol.structuredContent.anzahl_je_status.verloren === 3,
    'structuredContent voll (40 Objekte, Hinweis) mit anzahl und anzahl_je_status');
  const kj = JSON.parse(tOl.slice(tOl.indexOf('\n\n') + 2));
  ok(kj.anzahl === 40 && kj.anzahl_je_status && kj.objekte.length > 5 && kj.objekte[0].id && kj.objekte[0].nummer && kj.objekte[0].adresse && kj.objekte[0].status && kj.objekte[0].score != null
    && (kj.objekte.length === 40 || (kj.objekte_weitere === 40 - kj.objekte.length && kj.vollstaendig_in === 'structuredContent')),
    'knappe Fassung: je Objekt id, Nummer, Anschrift, Status, Score, Rest als Zahl mit Verweis (' + kj.objekte.length + ' gezeigt)');

  const pf = await KANAL.fuehreAus(K(), 'tools/call', { name: 'portfolio_lesen', arguments: {} });
  const tPf = pf.content[0].text;
  console.log('  ..  portfolio_lesen content: vorher ' + vorher(PORT) + ', jetzt ' + tPf.length + ' Zeichen');
  ok(vorher(PORT) > 30000 && tPf.length < MAX_HUB, 'portfolio_lesen im Hub-Kanal: content unter ' + MAX_HUB + ' Zeichen (vorher ' + vorher(PORT) + ', jetzt ' + tPf.length + ')');
  ok(/^so_sagen: Du hast 40 Objekte angelegt, davon 27 im Bestand\. Der Cashflow nach Steuer im Bestand liegt bei 18\.450 Euro im Jahr\./.test(tPf), 'portfolio_lesen: so_sagen mit beiden Zahlen und Cashflow (' + tPf.slice(0, 160) + ')');
  ok(pf.structuredContent.daten.objekte.length === 27 && pf.structuredContent.so_schreiben && /3\.950\.000/.test(tPf), 'portfolio_lesen: Summen (so_schreiben) im Text, volles Ergebnis in structuredContent');
  ok(!/[–;]/.test(ol.structuredContent.so_sagen + pf.structuredContent.so_sagen) && !/€|%|m²/.test(ol.structuredContent.so_sagen + pf.structuredContent.so_sagen), 'so_sagen ohne Gedankenstrich, Semikolon und Einheitenzeichen');

  /* Gegenprobe: ohne die knappe Fassung wäre der Text zu lang (die Prüfung oben misst also etwas) */
  ok(vorher(Object.assign({}, OL)) > MAX_HUB, 'Gegenprobe: das volle Ergebnis von objekte_liste wäre ' + vorher(OL) + ' Zeichen');

  /* Rückfrage: naechster_aufruf mit Token bleibt im knappen Text unverändert, so_sagen ist die Frage */
  ANTWORT = () => ({ fehler: false, ergebnis: { ok: true, id: uid(99) } });
  const an = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekt_anlegen', arguments: { beschreibung: 'ETW in Beispielstadt, 68 m², 189.000 €' } });
  const sc = an.structuredContent;
  ok(sc.bestaetigung_noetig && sc.so_sagen && sc.so_sagen.indexOf('Soll ich') >= 0, 'objekt_anlegen Rückfrage: so_sagen = Frage (' + sc.so_sagen.slice(0, 90) + ')');
  /* v6080 · Wunsch Makler-Hub: Token steht NICHT im content-Text, aber in structuredContent */
  const tok = sc.naechster_aufruf && sc.naechster_aufruf.arguments && sc.naechster_aufruf.arguments.bestaetigung;
  ok(/^dpb[a-z]{40}$/.test(tok || '') && an.content[0].text.indexOf(tok) < 0 && an.content[0].text.indexOf('"objekt_anlegen"') > 0
    && /Bestätigung|bestaetigung_noetig/.test(an.content[0].text),
    'v6080: Token nicht im content-Text, Werkzeugname plus Bestätigung nötig im Text, Token in structuredContent.naechster_aufruf');
  /* Gegenprobe: mit dem Text-naechster_aufruf allein (ohne Token) wird nichts ausgeführt */
  const nTxt = (() => { try { return JSON.parse(an.content[0].text.slice(an.content[0].text.indexOf('{'))).naechster_aufruf; } catch (e) { return null; } })();
  const vorAuf = AUFRUFE.length;
  const g2 = await KANAL.fuehreAus(K(), 'tools/call', { name: 'objekt_anlegen', arguments: Object.assign({ beschreibung: 'ETW in Beispielstadt, 68 m², 189.000 €' }, nTxt && nTxt.arguments ? nTxt.arguments : {}, { bestaetigt: true }) });
  ok(nTxt && !nTxt.arguments && g2.structuredContent.bestaetigung_noetig === true && AUFRUFE.length === vorAuf, 'Gegenprobe: was im Text steht, reicht nicht zum Ausführen');
  const g3 = await KANAL.fuehreAus(K(), 'tools/call', sc.naechster_aufruf);
  ok(!g3.isError && !g3.structuredContent.bestaetigung_noetig && AUFRUFE.length === vorAuf + 1, 'naechster_aufruf aus structuredContent unverändert: ausgeführt');
  KANAL._zustandLeeren();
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
