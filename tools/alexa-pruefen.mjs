#!/usr/bin/env node
/* tools/alexa-pruefen.mjs — v6010 · Alexa-Skill (routes/alexa.js, services/alexaSignatur.js, services/alexaSkill.js)
 *
 * Ohne Server und ohne Datenbank, an den ECHTEN Dateien, mit nachgebauten Alexa-Anfragen:
 *   A Adresse der Zertifikatskette (https, s3.amazonaws.com, /echo.api/, Port 443, Punktsegmente)
 *   B Signatur mit Testzertifikat (eigene Test-Wurzel, mit openssl im Prozess erzeugt, nichts gespeichert):
 *     gültig, Rumpf verändert, falscher SAN, fremde Wurzel, abgelaufen, Zeitstempel > 150 s, ohne Signature-256
 *   C Route: 503 ohne ALEXA_SKILL_ID, 400 bei falscher Signatur und falscher Skill-ID, 200 bei gültiger Anfrage
 *   D Skill: ohne Token LinkAccount-Karte, Start, Hilfe, Stopp, Frage → Antwort aus der ECHTEN Schleife (agentLauf) mit
 *     gestubbtem Modell (fetch), sprechbar (kein Markdown, Euro, kein – und ;), Werkzeuge nach Paket ohne bestaetigt
 *   E Bestätigung per Sprache: das Modell kann nicht bestätigen, erst „ja“ führt aus, „nein“ verwirft, Hub-Werkzeuge ebenso
 *   F Tageslimit, KI-Deckel, Frist „sag weiter“
 *   G Account Linking: Client-Anmeldung Basic/Rumpf, Code ohne PKCE nur mit Geheimnis, Erneuern behält den Erneuerungs-Token
 * --live=<basis>  zusätzlich: POST ohne Signatur → 400 bzw. 503 (Route über Caddy erreichbar)
 * Testwerte (Skill-ID, Client, Schlüssel) nur im Prozess, nie in eine .env.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

process.env.OPENAI_API_KEY = 'sk-pruefer-attrappe';   /* nur im Prozess; fetch ist gestubbt */
const POOL = { _q: async () => { throw new Error('keine Datenbank'); } };
POOL.query = (...a) => POOL._q(...a);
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

/* ── fetch: OpenAI und Hub als Attrappe ─────────────────────────────── */
let MODELL = [];          /* Liste von Antworten (output-Arrays) für die Runden */
const OPENAI_RUFE = [];
const HUB_RUFE = [];
let MODELL_VERZOEGERUNG = 0;
const echtFetch = globalThis.fetch;
globalThis.fetch = async (url, o) => {
  const u = String(url);
  if (u.indexOf('api.openai.com') >= 0) {
    const body = JSON.parse(o.body);
    OPENAI_RUFE.push(body);
    if (MODELL_VERZOEGERUNG) await new Promise((r) => setTimeout(r, MODELL_VERZOEGERUNG));
    const out = MODELL.length ? MODELL.shift() : [{ type: 'message', content: [{ type: 'output_text', text: 'Fertig.' }] }];
    return { ok: true, status: 200, json: async () => ({ output: out, usage: { input_tokens: 10, output_tokens: 5 } }), text: async () => '' };
  }
  if (u.indexOf('pruefer-hub.invalid') >= 0) {
    const body = JSON.parse(o.body);
    HUB_RUFE.push(body);
    const j = body.method === 'tools/list'
      ? { tools: [{ name: 'termine_liste', description: 'Termine', annotations: { readOnlyHint: true } }, { name: 'aufgabe_anlegen', description: 'Aufgabe anlegen', annotations: { readOnlyHint: false } }], produkt: { name: 'Makler-Hub' } }
      : { content: [{ type: 'text', text: '{"ok":true,"angelegt":"Aufgabe"}' }], isError: false };
    return { ok: true, status: 200, json: async () => j };
  }
  return echtFetch(url, o);
};
const ruf = (name, args) => ({ type: 'function_call', name: name, arguments: JSON.stringify(args || {}), call_id: 'c' + Math.random().toString(36).slice(2) });
const sag = (t) => ({ type: 'message', content: [{ type: 'output_text', text: t }] });

const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const SIG = require(B('services/alexaSignatur.js'));
const SKILL = require(B('services/alexaSkill.js'));
const ROUTE = require(B('routes/alexa.js'));
const KANAL = require(B('services/mcpKanal.js'));
const ZUGANG = require(B('services/mcpZugang.js'));

/* ── Testzertifikate mit openssl (temporär, danach gelöscht) ─────────── */
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'alexa-pruefer-'));
function ossl(args) { const r = spawnSync('openssl', args, { cwd: T, encoding: 'utf8' }); if (r.status !== 0) throw new Error('openssl ' + args.join(' ') + ': ' + r.stderr); }
function wurzel(name) {
  ossl(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', name + '.key', '-out', name + '.pem', '-days', '30', '-subj', '/CN=Pruefer ' + name,
    '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign']);
}
function blatt(name, ca, san) {
  ossl(['req', '-newkey', 'rsa:2048', '-nodes', '-keyout', name + '.key', '-out', name + '.csr', '-subj', '/CN=' + san]);
  fs.writeFileSync(path.join(T, name + '.ext'), 'subjectAltName=DNS:' + san + '\nbasicConstraints=CA:FALSE\n');
  ossl(['x509', '-req', '-in', name + '.csr', '-CA', ca + '.pem', '-CAkey', ca + '.key', '-CAcreateserial', '-out', name + '.pem', '-days', '20', '-extfile', name + '.ext']);
}
let ZERT = null;
try {
  wurzel('wurzel'); wurzel('fremd');
  blatt('gut', 'wurzel', 'echo-api.amazon.com');
  blatt('falschsan', 'wurzel', 'echo-api.example.com');
  blatt('fremdblatt', 'fremd', 'echo-api.amazon.com');
  const l = (f) => fs.readFileSync(path.join(T, f), 'utf8');
  ZERT = { wurzel: l('wurzel.pem'), gut: l('gut.pem') + l('wurzel.pem'), gutKey: l('gut.key'), falschsan: l('falschsan.pem'), falschsanKey: l('falschsan.key'),
    fremd: l('fremdblatt.pem'), fremdKey: l('fremdblatt.key') };
} catch (e) { console.log('  ROT openssl fehlt oder scheitert: ' + e.message); fehler++; }
finally { try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { /* egal */ } }

const URL_GUT = 'https://s3.amazonaws.com/echo.api/echo-api-cert-pruefer.pem';
const URL_SAN = 'https://s3.amazonaws.com/echo.api/san.pem';
const URL_FREMD = 'https://s3.amazonaws.com/echo.api/fremd.pem';
if (ZERT) {
  SIG._setzeWurzeln([ZERT.wurzel]);
  SIG._setzeLader(async (u) => ({ [URL_GUT]: ZERT.gut, [URL_SAN]: ZERT.falschsan, [URL_FREMD]: ZERT.fremd })[u] || '');
}

const SKILL_ID = 'amzn1.ask.skill.pruefer-' + crypto.randomBytes(6).toString('hex');
function alexaAnfrage(request, opt) {
  opt = opt || {};
  return { version: '1.0', session: { new: false, sessionId: opt.sid || 'amzn1.echo-api.session.pruefer', application: { applicationId: opt.skill || SKILL_ID }, user: { userId: 'amzn1.ask.account.x' } },
    context: { System: { application: { applicationId: opt.skill || SKILL_ID }, user: Object.assign({ userId: 'amzn1.ask.account.x' }, opt.token === null ? {} : { accessToken: opt.token || 'dpm_pruefer_token_abcdefghijklmnop' }) } },
    request: Object.assign({ requestId: 'r1', timestamp: new Date(opt.zeit || Date.now()).toISOString(), locale: 'de-DE' }, request) };
}
function signiert(obj, opt) {
  opt = opt || {};
  const roh = Buffer.from(JSON.stringify(obj));
  const key = opt.key || (ZERT && ZERT.gutKey);
  const s = crypto.sign('sha256', opt.andererRumpf ? Buffer.from(opt.andererRumpf) : roh, key).toString('base64');
  const h = { signaturecertchainurl: opt.url || URL_GUT, host: 'app.staging.dealpilot.immo' };
  if (!opt.ohneSig) h['signature-256'] = s;
  return { headers: h, roh: roh };
}

console.log('A · Adresse der Zertifikatskette');
{
  ok(SIG.adresseOk('https://s3.amazonaws.com/echo.api/echo-api-cert.pem') === 'https://s3.amazonaws.com/echo.api/echo-api-cert.pem', 'Amazon-Beispiel angenommen');
  ok(!!SIG.adresseOk('HTTPS://s3.AmazonAWS.com/echo.api/echo-api-cert.pem'), 'Schema und Host ohne Rücksicht auf Groß- und Kleinschreibung');
  ok(!!SIG.adresseOk('https://s3.amazonaws.com:443/echo.api/../echo.api/echo-api-cert.pem'), 'Port 443 und Punktsegmente normalisiert');
  ok(!SIG.adresseOk('http://s3.amazonaws.com/echo.api/echo-api-cert.pem'), 'http abgelehnt');
  ok(!SIG.adresseOk('https://notamazon.com/echo.api/echo-api-cert.pem'), 'fremder Host abgelehnt');
  ok(!SIG.adresseOk('https://s3.amazonaws.com/EcHo.aPi/echo-api-cert.pem'), 'Pfad unterscheidet Groß- und Kleinschreibung');
  ok(!SIG.adresseOk('https://s3.amazonaws.com/invalid.path/echo-api-cert.pem'), 'anderer Pfad abgelehnt');
  ok(!SIG.adresseOk('https://s3.amazonaws.com:563/echo.api/echo-api-cert.pem'), 'Port 563 abgelehnt');
  ok(!SIG.adresseOk('https://s3.amazonaws.com/echo.api/../invalid/echo-api-cert.pem'), 'Punktsegment aus /echo.api/ heraus abgelehnt');
}

console.log('B · Signatur');
if (ZERT) {
  const a = alexaAnfrage({ type: 'LaunchRequest' });
  let s = signiert(a);
  let p = await SIG.pruefen(s.headers, s.roh);
  ok(p.ok === true, 'gültige Signatur mit Testkette angenommen' + (p.ok ? '' : ' (' + p.grund + ')'));
  s = signiert(a, { andererRumpf: '{"x":1}' });
  ok(!(await SIG.pruefen(s.headers, s.roh)).ok, 'Signatur über anderen Rumpf abgelehnt');
  s = signiert(a, { ohneSig: true });
  ok(!(await SIG.pruefen(s.headers, s.roh)).ok, 'ohne Signature-256 abgelehnt');
  s = signiert(a, { url: URL_SAN, key: ZERT.falschsanKey });
  p = await SIG.pruefen(s.headers, s.roh);
  ok(!p.ok && /SAN/.test(p.grund), 'falscher SAN abgelehnt (' + p.grund + ')');
  s = signiert(a, { url: URL_FREMD, key: ZERT.fremdKey });
  p = await SIG.pruefen(s.headers, s.roh);
  ok(!p.ok && /Wurzel/.test(p.grund), 'fremde Wurzel abgelehnt (' + p.grund + ')');
  SIG._cacheLeeren();
  s = signiert(a);
  p = await SIG.pruefen(s.headers, s.roh, { jetzt: new Date(Date.now() + 400 * 86400000) });
  ok(!p.ok && /abgelaufen/.test(p.grund), 'abgelaufenes Zertifikat abgelehnt');
  SIG._cacheLeeren();
  s = signiert(alexaAnfrage({ type: 'LaunchRequest' }, { zeit: Date.now() - 151000 }));
  p = await SIG.pruefen(s.headers, s.roh);
  ok(!p.ok && /150/.test(p.grund), 'Zeitstempel 151 s alt abgelehnt');
  s = signiert(alexaAnfrage({ type: 'LaunchRequest' }, { zeit: Date.now() - 140000 }));
  ok((await SIG.pruefen(s.headers, s.roh)).ok, 'Zeitstempel 140 s alt angenommen');
  const sha1 = { headers: { signaturecertchainurl: URL_GUT, signature: crypto.sign('sha1', signiert(a).roh, ZERT.gutKey).toString('base64') }, roh: signiert(a).roh };
  ok(!(await SIG.pruefen(sha1.headers, sha1.roh)).ok, 'nur der alte SHA-1-Kopf Signature reicht nicht');
}

/* Konto, Pläne und Werkzeugaufrufe als Attrappen, der Rest echt */
const UID = '11111111-2222-4333-8444-555555555555';
const Z = { zugang_id: 7, user_id: UID, role: 'user', is_active: true, email_verified_at: new Date(), dokumente_lesen: false, zustand: {} };
let PLAN = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: PLAN }));
const AUFRUFE = [];
KANAL._setzeAufrufer(async (z, name, args) => { AUFRUFE.push({ name, args }); return { fehler: false, ergebnis: name === 'objekte_liste' ? { ok: true, objekte: [{ adresse: 'Musterweg 1', cashflow_eur: 1234 }] } : { ok: true, angelegt: true } }; });
let LIMIT = { ok: true, limit: 50, benutzt: 1 };
SKILL._setze({ pruefen: async (t) => (t === 'dpm_pruefer_token_abcdefghijklmnop' ? Z : null), vorschau: async () => true, kontingent: async () => LIMIT });

console.log('C · Route');
if (ZERT) {
  const res = () => ({ statusCode: 200, body: null, headersSent: false, set() { return this; }, status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; this.headersSent = true; return this; }, send(b) { this.body = JSON.parse(b); this.headersSent = true; return this; } });
  const req = (s) => ({ headers: s.headers, body: s.roh, get: (k) => s.headers[String(k).toLowerCase()] });
  delete process.env.ALEXA_SKILL_ID;
  let r = res(); await ROUTE.bearbeiten(req(signiert(alexaAnfrage({ type: 'LaunchRequest' }))), r);
  ok(r.statusCode === 503, 'ohne ALEXA_SKILL_ID 503');
  process.env.ALEXA_SKILL_ID = SKILL_ID;
  r = res(); await ROUTE.bearbeiten(req(signiert(alexaAnfrage({ type: 'LaunchRequest' }), { andererRumpf: 'x' })), r);
  ok(r.statusCode === 400, 'falsche Signatur 400');
  r = res(); await ROUTE.bearbeiten(req(signiert(alexaAnfrage({ type: 'LaunchRequest' }, { skill: 'amzn1.ask.skill.fremd' }))), r);
  ok(r.statusCode === 400, 'falsche Skill-ID 400');
  r = res(); await ROUTE.bearbeiten(req(signiert(alexaAnfrage({ type: 'LaunchRequest' }))), r);
  ok(r.statusCode === 200 && r.body.version === '1.0' && /DealPilot/.test(r.body.response.outputSpeech.ssml) && r.body.response.shouldEndSession === false, 'gültige Anfrage 200, Begrüßung, Sitzung offen');
  r = res(); await ROUTE.bearbeiten(req(signiert(alexaAnfrage({ type: 'LaunchRequest' }, { token: null }))), r);
  ok(r.body.response.card && r.body.response.card.type === 'LinkAccount' && r.body.response.shouldEndSession === true, 'ohne Token: LinkAccount-Karte');
}

const intent = (name, frage) => ({ type: 'IntentRequest', intent: { name: name, slots: frage != null ? { frage: { name: 'frage', value: frage } } : {} } });
const sprich = (r) => String(r.response.outputSpeech && r.response.outputSpeech.ssml || '').replace(/<\/?speak>/g, '');

console.log('D · Skill und Schleife');
{
  SKILL._sitzungenLeeren();
  let r = await SKILL.bearbeiten(alexaAnfrage({ type: 'LaunchRequest' }, { token: 'dpm_falsch_token_abcdefghijklmnop' }));
  ok(r.response.card && r.response.card.type === 'LinkAccount', 'unbekannter Token: LinkAccount-Karte');
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.HelpIntent')));
  ok(/Portfolio/.test(sprich(r)) && r.response.shouldEndSession === false, 'Hilfe');
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.StopIntent')));
  ok(r.response.shouldEndSession === true, 'Stopp beendet');
  OPENAI_RUFE.length = 0; AUFRUFE.length = 0;
  MODELL = [[ruf('objekte_liste', {})], [sag('Du hast **ein Objekt** – Musterweg 1 bringt 1.234 € Cashflow im Monat; das ist gut. Mehr: https://app.dealpilot.immo/x')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'wie läuft mein portfolio')));
  const t = sprich(r);
  ok(AUFRUFE.length === 1 && AUFRUFE[0].name === 'objekte_liste', 'Schleife ruft objekte_liste über mcpKanal');
  ok(/1\.234 Euro/.test(t) && !/[*€;–]/.test(t) && !/https?:/.test(t), 'Antwort sprechbar: ' + t);
  ok(r.response.shouldEndSession === false && r.response.reprompt && r.response.card && /https:\/\/app/.test(r.response.card.content), 'Sitzung offen, Karte mit Link');
  const b0 = OPENAI_RUFE[0];
  ok(b0 && b0.input.some((m) => m.role === 'system' && /KANAL ALEXA/.test(m.content)), 'Sprachregeln als System-Zusatz');
  const tn = (b0 && b0.tools || []).map((x) => x.name);
  ok(tn.indexOf('objekte_liste') >= 0 && tn.indexOf('objekt_anlegen') >= 0 && !(b0.tools || []).some((x) => x.parameters && x.parameters.properties && x.parameters.properties.bestaetigt),
    'Werkzeuge des Pakets an das Modell, ohne Parameter bestaetigt (' + tn.length + ')');
  PLAN = {}; SKILL._sitzungenLeeren(); OPENAI_RUFE.length = 0;
  MODELL = [[sag('Dafür brauchst du ein Paket.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'zeig meine objekte'), { sid: 'free' }));
  const tf = (OPENAI_RUFE[0] && OPENAI_RUFE[0].tools || []).map((x) => x.name);
  ok(tf.indexOf('objekte_liste') < 0 && tf.indexOf('hilfe_suchen') >= 0, 'Free-Paket: keine Objektwerkzeuge (' + tf.join(', ') + ')');
  PLAN = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
  const ss = SKILL.sprechbar('Rendite **4,2 %** bei 68 m² – gut; siehe [hier](https://x.y) 🚀');
  ok(ss === 'Rendite 4,2 Prozent bei 68 Quadratmeter, gut, siehe hier', 'sprechbar: ' + ss);
  ok(SKILL.ssml('a < b & "c"') === '<speak>a &lt; b &amp; &quot;c&quot;</speak>', 'SSML maskiert');
}

console.log('E · Bestätigung per Sprache');
{
  SKILL._sitzungenLeeren(); AUFRUFE.length = 0;
  MODELL = [[ruf('objekt_anlegen', { beschreibung: 'ETW in Bielefeld 68 m² 189.000 €', bestaetigt: true })], [sag('Ich würde die Wohnung in Bielefeld anlegen.')]];
  let r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'lege eine etw in bielefeld an'), { sid: 's-ja' }));
  ok(AUFRUFE.length === 0, 'Modell setzt bestaetigt:true, trotzdem nichts ausgeführt');
  ok(/Sag ja oder nein/.test(sprich(r)) && SKILL._sitzung('s-ja').offen && SKILL._sitzung('s-ja').offen.name === 'objekt_anlegen', 'Rückfrage „Sag ja oder nein“, Aufruf vorgemerkt');
  MODELL = [[sag('Erledigt, die Wohnung ist angelegt.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.YesIntent'), { sid: 's-ja' }));
  ok(AUFRUFE.length === 1 && AUFRUFE[0].name === 'objekt_anlegen' && AUFRUFE[0].args.bestaetigt === true, 'erst das Ja führt aus (mit bestaetigt:true)');
  ok(/angelegt/.test(sprich(r)) && !SKILL._sitzung('s-ja').offen, 'Antwort nach dem Ja, nichts mehr offen');
  AUFRUFE.length = 0;
  MODELL = [[ruf('felder_aendern', { id: UID, felder: { d1z: 3.5 } })], [sag('Ich würde den Zins ändern.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'setze den zins auf drei komma fünf'), { sid: 's-nein' }));
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.NoIntent'), { sid: 's-nein' }));
  ok(AUFRUFE.length === 0 && /nichts ausgeführt/.test(sprich(r)), '„nein“ verwirft, nichts ausgeführt');
  MODELL = [[ruf('felder_aendern', { id: UID, felder: { d1z: 3.5 } })], [sag('Ich würde den Zins ändern.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'setze den zins auf drei komma fünf'), { sid: 's-frei' }));
  MODELL = [[sag('Zins geändert.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'ja mach das'), { sid: 's-frei' }));
  ok(AUFRUFE.length === 1 && AUFRUFE[0].name === 'felder_aendern', '„ja mach das“ als freie Frage bestätigt ebenfalls');
  /* kostenpflichtig: Preisansage → Frage → Ja → Abruf. Die Preisansage liegt am Zugang (mcp_zugaenge.zustand), hier im Speicher */
  require(B('services/mcpZugang.js')).zustandSpeichern = async (id, zs) => { if (id === Z.zugang_id) Z.zustand = zs; };
  AUFRUFE.length = 0;
  KANAL._setzeAufrufer(async (z, name, args, basis, ctx) => { AUFRUFE.push({ name, args });
    if (name === 'marktbericht_preis') { ctx.merkeAngebot(UID, 'Musterweg 1', 1); ctx.bestaetigung = 'Bestätigung: *Marktpreisindikation* für *Musterweg 1*. Das verbraucht 1 Abruf aus deinem Kontingent (noch 4 frei). Soll ich sie abrufen? Antworte *Ja* oder *Nein*.'; }
    return { fehler: false, ergebnis: name === 'marktbericht_preis' ? { ok: true, abrufbar: true, bestaetigungsfrage: 'Bestätigung: *Marktpreisindikation* für *Musterweg 1*. Das verbraucht 1 Abruf aus deinem Kontingent (noch 4 frei).\nSoll ich sie abrufen? Antworte *Ja* oder *Nein*.' } : { ok: true, wert_eur: 250000 } }; });
  MODELL = [[ruf('marktbericht_preis', { id: UID, stufe: 1 })], [sag('Die Marktpreisindikation für den Musterweg kostet einen Abruf.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'mach eine marktpreisindikation für den musterweg'), { sid: 's-kost' }));
  ok(/Kontingent/.test(sprich(r)) && /Sag ja oder nein/.test(sprich(r)) && AUFRUFE.length === 1 && SKILL._sitzung('s-kost').offen.name === 'marktbericht_abrufen', 'Preisansage gesprochen, Abruf vorgemerkt: ' + sprich(r).slice(0, 140));
  MODELL = [[sag('Der Marktwert liegt bei 250.000 Euro.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.YesIntent'), { sid: 's-kost' }));
  ok(AUFRUFE.length === 2 && AUFRUFE[1].name === 'marktbericht_abrufen' && AUFRUFE[1].args.bestaetigung === undefined, 'nach dem Ja marktbericht_abrufen (mit dem Token der Preisansage, v6020)');
  /* v6020 · ein Token, den das Modell aus einer Antwort abschreibt, wird entfernt: es bestätigt nie selbst */
  AUFRUFE.length = 0; SKILL._sitzungenLeeren();
  MODELL = [[ruf('marktbericht_abrufen', { bestaetigt: true, bestaetigung: 'dpbabcdefghijabcdefghijabcdefghijabcdefghij' })], [sag('Ich rufe ab.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'ruf den bericht ab'), { sid: 's-tok' }));
  ok(AUFRUFE.length === 0, 'Modell schickt bestaetigt und einen Token: nichts abgerufen');
  /* Hub-Werkzeuge über den vorhandenen Proxy */
  process.env.HUB_MCP_SECRET = 'pruefer-' + crypto.randomBytes(20).toString('hex');
  process.env.MAKLERHUB_MCP_URL = 'https://pruefer-hub.invalid/api/v1/dealpilot/mcp';
  require(B('services/mcpHub.js'))._leeren();
  HUB_RUFE.length = 0; OPENAI_RUFE.length = 0;
  MODELL = [[ruf('hub_aufgabe_anlegen', { titel: 'Rückruf Müller' })], [sag('Ich würde im Hub eine Aufgabe anlegen.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'lege im hub eine aufgabe an'), { sid: 's-hub' }));
  const th = (OPENAI_RUFE[0] && OPENAI_RUFE[0].tools || []).map((x) => x.name);
  ok(th.indexOf('hub_termine_liste') >= 0 && th.indexOf('hub_aufgabe_anlegen') >= 0, 'Hub-Werkzeuge in der Schleife (verknüpftes Konto)');
  ok(!HUB_RUFE.some((x) => x.method === 'tools/call') && /Sag ja oder nein/.test(sprich(r)), 'schreibendes Hub-Werkzeug erst nach Rückfrage');
  MODELL = [[sag('Die Aufgabe steht im Hub.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.YesIntent'), { sid: 's-hub' }));
  ok(HUB_RUFE.filter((x) => x.method === 'tools/call').length === 1, 'nach dem Ja genau ein Aufruf an den Hub');
  delete process.env.HUB_MCP_SECRET; delete process.env.MAKLERHUB_MCP_URL;
}

console.log('E2 · v6040 so_sagen in der Sprachantwort');
{
  SKILL._sitzungenLeeren(); AUFRUFE.length = 0; OPENAI_RUFE.length = 0;
  const OL = { anzahl: 40, hinweis: 'Bezeichne Objekte mit Objektnummer und Adresse. '.repeat(4), objekte: Array.from({ length: 40 }, (_, i) => ({ nummer: i + 1,
    id: 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'), adresse: 'Musterweg ' + (i + 1) + ', 12345 Beispielstadt', objektnummer: '2026-' + (1000 + i),
    status: i < 27 ? 'bestand' : 'in_pruefung', status_text: i < 27 ? 'Gewonnen · im Bestand' : 'In Prüfung (Ankauf)', angelegt_am: '01.07.2026', geaendert_am: '02.12.2026',
    objektart: 'ETW', wohnflaeche_m2: 60, baujahr: '1990', dealscore: 40 + i, dealscore_stufe: 'SOLIDE', investor_deal_score: 50, investor_stufe: 'SOLIDE' })) };
  KANAL._setzeAufrufer(async (z, name, args) => { AUFRUFE.push({ name, args });
    if (name === 'objekte_liste') return { fehler: false, ergebnis: JSON.parse(JSON.stringify(OL)) };
    if (name === 'objekt_anlegen') return args && args.bestaetigt ? { fehler: false, ergebnis: { ok: true, id: 'neu-1', uebernommen: { str: 'Musterweg', hnr: '7', ort: 'Beispielstadt' }, fortschritt: '2 von 7 Bloecken' } } : null;
    return { fehler: false, ergebnis: { ok: true } }; });
  MODELL = [[ruf('objekte_liste', {})], [sag('Du hast 40 Objekte, 27 im Bestand und 13 in Prüfung.')]];
  let r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'wie viele objekte habe ich im bestand'), { sid: 's-so' }));
  const aus = ((OPENAI_RUFE[1] && OPENAI_RUFE[1].input) || []).find((m) => m && m.type === 'function_call_output');
  const ausText = aus ? String(aus.output) : '';
  ok(aus && ausText.length < 3500 && /^\{"so_sagen":"Du hast 40 Objekte, 27 im Bestand und 13 in Prüfung\./.test(ausText),
    'die KI bekommt die knappe Fassung mit so_sagen vorn (' + ausText.length + ' Zeichen statt rund ' + JSON.stringify(OL).length + ')');
  ok(AUFRUFE.length === 1 && /27 im Bestand/.test(sprich(r)), 'eine Frage, ein Aufruf, Antwort mit der Zählung: ' + sprich(r));
  ok(/so_sagen/.test(SKILL.SYSTEM_SPRACHE) && !/[–;]/.test(SKILL.SYSTEM_SPRACHE.split('so_sagen')[1] || ''), 'Sprachregel: so_sagen als Antwort übernehmen');
  /* ohne Text der KI: so_sagen statt „keine Antwort“ */
  SKILL._sitzungenLeeren(); AUFRUFE.length = 0;
  MODELL = [[ruf('objekte_liste', {})], [sag('')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'wie viele objekte habe ich'), { sid: 's-leer' }));
  ok(/^Du hast 40 Objekte, 27 im Bestand und 13 in Prüfung\./.test(sprich(r)), 'KI ohne Text: so_sagen wird gesprochen (' + sprich(r).slice(0, 80) + ')');
  /* nach dem Ja: so_sagen des Werkzeugs ist die Antwort, kein zweiter KI-Lauf */
  SKILL._sitzungenLeeren(); AUFRUFE.length = 0;
  MODELL = [[ruf('objekt_anlegen', { beschreibung: 'ETW Musterweg 7 in Beispielstadt' })], [sag('Ich würde die Wohnung anlegen.')]];
  await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'lege eine wohnung am musterweg an'), { sid: 's-ja2' }));
  const vorJa = OPENAI_RUFE.length;
  r = await SKILL.bearbeiten(alexaAnfrage(intent('AMAZON.YesIntent'), { sid: 's-ja2' }));
  ok(AUFRUFE.filter((x) => x.args && x.args.bestaetigt).length === 1 && OPENAI_RUFE.length === vorJa
    && /^Ich habe das Objekt Musterweg 7 in Beispielstadt in DealPilot angelegt\. 2 von 7 Blöcken sind ausgefüllt\./.test(sprich(r)),
    'nach dem Ja spricht Alexa so_sagen, ohne zweiten KI-Lauf: ' + sprich(r));
  KANAL._setzeAufrufer(async (z, name, args) => { AUFRUFE.push({ name, args }); return { fehler: false, ergebnis: name === 'objekte_liste' ? { ok: true, objekte: [{ adresse: 'Musterweg 1', cashflow_eur: 1234 }] } : { ok: true, angelegt: true } }; });
}

console.log('F · Tageslimit, KI-Deckel, Frist');
{
  SKILL._sitzungenLeeren();
  LIMIT = { ok: false, limit: 10, benutzt: 10 };
  let r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'wie läuft es')));
  ok(/Tageslimit/.test(sprich(r)) && r.response.shouldEndSession === true, 'Tageslimit des Co-Piloten greift');
  LIMIT = { ok: true, limit: 50, benutzt: 2 };
  SKILL._setze({ laufen: async () => { const e = new Error('Deckel'); e.code = 'KI_KONTINGENT'; throw e; } });
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'wie läuft es')));
  ok(/KI-Kontingent/.test(sprich(r)), 'KI-Deckel (KI_KONTINGENT) wird gesagt');
  SKILL._setze({ laufen: (f, c, o) => require(B('services/agentLauf.js')).laufen(f, c, o) });
  SKILL._setzeFrist(150); MODELL_VERZOEGERUNG = 400;
  MODELL = [[sag('Spät, aber da.')]];
  r = await SKILL.bearbeiten(alexaAnfrage(intent('FrageIntent', 'langsame frage'), { sid: 's-frist' }));
  ok(/sag weiter/i.test(sprich(r)) && r.response.shouldEndSession === false, 'nach der Frist: „Sag weiter“');
  MODELL_VERZOEGERUNG = 0;
  await new Promise((ok2) => setTimeout(ok2, 500));
  r = await SKILL.bearbeiten(alexaAnfrage(intent('WeiterIntent'), { sid: 's-frist' }));
  ok(/Spät, aber da/.test(sprich(r)), '„weiter“ liefert die Antwort');
  SKILL._setzeFrist(null);
}

console.log('G · Account Linking (OAuth, Alexa-Client)');
{
  const CID = 'alexa-pruefer', CSEC = crypto.randomBytes(24).toString('hex');
  process.env.ALEXA_CLIENT_ID = CID; process.env.ALEXA_CLIENT_SECRET = CSEC;
  process.env.ALEXA_REDIRECT_URIS = 'https://pitangui.amazon.com/api/skill/link/PRUEFER,https://layla.amazon.com/api/skill/link/PRUEFER';
  const basic = (i, s) => 'Basic ' + Buffer.from(i + ':' + s).toString('base64');
  ok(ZUGANG.alexaAnmeldung(basic(CID, CSEC), {}) === 'ok', 'Basic richtig');
  ok(ZUGANG.alexaAnmeldung(basic(CID, 'falsch'), {}) === 'falsch', 'Basic falsches Geheimnis');
  ok(ZUGANG.alexaAnmeldung(null, { client_id: CID, client_secret: CSEC }) === 'ok', 'Geheimnis im Rumpf richtig');
  ok(ZUGANG.alexaAnmeldung(null, { client_id: 'dpc_claude' }) === 'keine' && ZUGANG.alexaAnmeldung(basic('dpc_claude', 'x'), {}) === 'keine', 'öffentliche Clients (Claude) unberührt');
  const sql = [];
  POOL._q = async (q, p) => {
    sql.push(q);
    if (/^UPDATE mcp_codes/.test(q)) return { rowCount: 1, rows: [{ zugang_id: 9, client_id: CID, redirect_uri: 'https://pitangui.amazon.com/api/skill/link/PRUEFER', code_challenge: '' }] };
    if (/^SELECT id FROM mcp_zugaenge/.test(q)) return { rowCount: 1, rows: [{ id: 9 }] };
    if (/^SELECT t\.zugang_id, z\.client_id/.test(q)) return { rowCount: 1, rows: [{ zugang_id: 9, client_id: CID }] };
    return { rowCount: 1, rows: [] };
  };
  let e = await ZUGANG.codeEinloesen({ code: 'dpcode_x', _vertraulich: false });
  ok(!e.ok && e.fehler === 'invalid_client', 'Code ohne Client-Geheimnis abgelehnt');
  sql.length = 0;
  e = await ZUGANG.codeEinloesen({ code: 'dpcode_x', _vertraulich: true, redirect_uri: 'https://pitangui.amazon.com/api/skill/link/PRUEFER' });
  ok(e.ok && e.access_token && e.refresh_token && e.expires_in >= 3600, 'Code ohne PKCE mit Geheimnis eingelöst, expires_in ' + e.expires_in);
  ok(sql.some((q) => /'refresh'/.test(q)) && ZUGANG.ALEXA_REFRESH_TAGE >= 180, 'Erneuerungs-Token ' + ZUGANG.ALEXA_REFRESH_TAGE + ' Tage (Amazon: mind. 180)');
  sql.length = 0;
  const alt = 'dpmr_' + 'a'.repeat(40);
  e = await ZUGANG.erneuern({ refresh_token: alt, _vertraulich: true });
  ok(e.ok && e.refresh_token === alt && e.access_token && !sql.some((q) => /revoked_at = NOW\(\)/.test(q)), 'Erneuern: derselbe Erneuerungs-Token, nichts widerrufen');
  e = await ZUGANG.erneuern({ refresh_token: alt, _vertraulich: false });
  ok(!e.ok && e.fehler === 'invalid_client', 'Erneuern ohne Geheimnis abgelehnt');
  POOL._q = async () => { throw new Error('keine Datenbank'); };
  delete process.env.ALEXA_CLIENT_ID; delete process.env.ALEXA_CLIENT_SECRET; delete process.env.ALEXA_REDIRECT_URIS;
}

const live = (process.argv.find((a) => a.startsWith('--live=')) || '').slice(7);
if (live) {
  console.log('H · live gegen ' + live);
  const r = await echtFetch(live.replace(/\/$/, '') + '/api/v1/alexa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(alexaAnfrage({ type: 'LaunchRequest' })) });
  ok(r.status === 400 || r.status === 503, 'POST ohne Signatur: 400 (bzw. 503 ohne ALEXA_SKILL_ID), Route über Caddy erreichbar (' + r.status + ')');
  const g = await echtFetch(live.replace(/\/$/, '') + '/api/v1/alexa');
  ok(g.status === 405, 'GET 405 (' + g.status + ')');
  const m = await echtFetch(live.replace(/\/$/, '') + '/.well-known/oauth-authorization-server').then((x) => x.json());
  ok((m.token_endpoint_auth_methods_supported || []).indexOf('client_secret_basic') >= 0, 'OAuth-Metadaten nennen client_secret_basic');
}

console.log('\n' + (fehler ? 'ROT: ' + fehler + ' von ' + n : 'GRÜN: ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
