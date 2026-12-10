#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-postfach-pruefen.mjs — v6160 · Postfach des Hubs im Connector (services/mcp/postfach.js, ui/postfach.html)

   Ohne Datenbank, an den ECHTEN Dateien (mcpRpc.js, mcpHub.js, mcpSchwaerzen.js, mcp/bestaetigung.js, mcp/postfach.js),
   gegen einen NACHGEBAUTEN Hub auf 127.0.0.1 (Schema Makler-Hub 0.41.0/0.41.1, HMAC wie der echte Vertrag). Der echte Hub wird nie
   gerufen. Alle Namen und Adressen erfunden.
     A  Liste: postfach nur mit verknüpftem Hub, der mails anbietet, readOnly, Ansicht über _meta.ui, entwurf_senden mit Token-Feld
     B  Ansicht ohne externe Quellen, kein fremdes Logo, Kundentext ohne – und ;, Fenster nur mit ×, Abbrechen, Esc
     C  Aufbereitung: Filter (stunden, nur_unbeantwortet, postfach, ordner), Reihenfolge, Zählung, Art, Anhänge, so_sagen, Tabelle mit nr
     D  Pseudonymisierung: Namen und Mailadressen als Platzhalter in Text, structuredContent und Mailtext, Rücktausch beim Entwurf
     E  ohne Verknüpfung, ohne Secret, ohne mails: Hinweis auf integration_einrichten
     F  Senden nur mit Einmal-Token (auch ohne destructiveHint des Hubs): erster Aufruf nicht, Token einmal, Argumente unverändert
     G  Exposé an DealPilot: Ergebnis mit pipeline_id und so_sagen, Mail ohne Anhang und Text = Fehler
     H  Ansicht im echten Chrome (Host nachgebaut, CDP): Lesen per id nach Neuladen (auch nachdem eine andere Liste die nr
        verschoben hat), Antwort entwerfen, Senden mit Rückfrage und Token, Abbrechen, Exposé an DealPilot mit Absprung,
        ohne expose_an_dealpilot nur Hinweis, Host ohne Werkzeugaufruf. Bilder 1280/800/390 nach Dateien/MCP/v6160/
     Gegenprobe: veraltete nr nach anderer Liste trifft eine andere Mail.
   Aufruf:  node tools/mcp-postfach-pruefen.mjs [--ohne-browser]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { query: async () => { throw new Error('keine Datenbank'); } };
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
const RPC = require(B('services/mcpRpc.js'));
const HUB = require(B('services/mcpHub.js'));
const PF = require(B('services/mcp/postfach.js'));
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));

/* ── Nachgebauter Hub ─────────────────────────────────────────────────── */
const vorStd = (h) => new Date(Date.now() - h * 3600000).toISOString();   /* Hub 0.42.0: immer UTC mit Z */
const KLAR = ['Paula Muster', 'paula.muster@example.test', 'Erik Beispiel', 'erik@beispiel.example', 'info@makler-muster.test', '0521 1234567'];
function neuerBestand() {
  return [
    { id: 'm-1', von: { name: 'Paula Muster', email: 'paula.muster@example.test' }, an: 'info@makler-muster.test', betreff: 'Exposé ETW Musterstadt, 3 Zimmer',
      datum: vorStd(1), vorschau: 'Anbei das Exposé zur Wohnung, Kaufpreis 289.000 Euro.', gelesen: false, unbeantwortet: true,
      anhaenge: [{ name: 'Expose-ETW-Musterstadt.pdf', groesse: 1843200 }], vorgang: null, ordner: 'Posteingang', bereich: 'Ankauf', art: 'expose',
      text: 'Hallo,\nanbei das Exposé. Rückfragen gern an mich.\nViele Grüße\nPaula Muster\nTel. 0521 1234567' },
    { id: 'm-2', von: { name: 'Stadtwerke Musterstadt GmbH', email: 'rechnung@stadtwerke.example' }, an: 'info@makler-muster.test', betreff: 'Ihre Rechnung Dezember',
      datum: vorStd(3), vorschau: 'Rechnung 2026-12 im Anhang.', gelesen: true, unbeantwortet: false, anhaenge: [{ name: 'Rechnung-2026-12.pdf', groesse: null }],
      vorgang: null, ordner: 'Posteingang', bereich: 'Verwaltung', art: 'rechnung', text: 'Sehr geehrte Damen und Herren, anbei die Rechnung.' },
    { id: 'm-3', von: { name: 'Erik Beispiel', email: 'erik@beispiel.example' }, an: 'info@makler-muster.test', betreff: 'Besichtigung Musterweg 3',
      datum: vorStd(2), vorschau: 'Hallo, passt Ihnen Donnerstag?', gelesen: false, unbeantwortet: true, anhaenge: [], vorgang: 'V-17', ordner: 'Posteingang',
      bereich: 'Vertrieb', art: 'anfrage', text: 'Hallo,\npasst Ihnen Donnerstag um 10 Uhr? Erreichbar unter 0521 1234567.\nBeste Grüße\nErik Beispiel' },
    { id: 'm-4', von: { name: 'Newsletter Musterportal', email: 'news@portal.example' }, an: 'info@makler-muster.test', betreff: 'Marktupdate',
      datum: vorStd(50), vorschau: 'Die Zinsen im Dezember.', gelesen: true, unbeantwortet: false, anhaenge: [], vorgang: null, ordner: 'Werbung', bereich: null, art: 'werbung', text: 'Marktupdate' },
    { id: 'm-5', von: { name: null, email: 'leer@example.test' }, an: 'privat@makler-muster.test', betreff: '', datum: vorStd(5), vorschau: '', gelesen: true,
      unbeantwortet: false, anhaenge: [], vorgang: null, ordner: 'Posteingang', bereich: null, art: null, text: '' }
  ];
}
let MAILS = neuerBestand();
const LETZTE = {}, ENTW = {}, HUBLOG = [], GESENDET = [];
const ro = (name, props) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: props || {} }, annotations: { readOnlyHint: true, destructiveHint: false } });
const wr = (name, props, extra) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: props || {} }, annotations: Object.assign({ readOnlyHint: false, destructiveHint: false }, extra || {}) });
const VOLL = [ro('mails', { stunden: { type: 'integer' }, nur_unbeantwortet: { type: 'boolean' }, postfach: { type: 'string' }, ordner: { type: 'string' } }),
  wr('mail_lesen', { nr: { type: 'integer' } }), wr('antwort_entwerfen', { nr: { type: 'integer' }, text: { type: 'string' } }),
  wr('mail_entwerfen', { an: { type: 'string' }, betreff: { type: 'string' }, text: { type: 'string' } }),
  wr('entwurf_aendern', { entwurf_id: { type: 'string' }, text: { type: 'string' } }),
  wr('entwurf_senden', { entwurf_id: { type: 'string' }, bestaetigt: { type: 'boolean' } }, { destructiveHint: true }),   /* Hub 0.42.0 */
  wr('expose_an_dealpilot', { nr: { type: 'integer' } }),
  /* Hub 0.45.0 · Aufnahme und Besprechungsprotokoll */
  wr('aufnahme_hochladen', {}), ro('aufnahme_text', { id: { type: 'string' } }),
  wr('protokoll_anlegen', { titel: { type: 'string' }, datum: { type: 'string' }, teilnehmer: { type: 'array', items: { type: 'string' } }, text: { type: 'string' },
    zusammenfassung: { type: 'string' }, beschluesse: { type: 'array' }, aufgaben: { type: 'array' }, termin_nr: { type: 'integer' }, pipeline_id: { type: 'string' }, bereich: { type: 'string' }, aufnahme_id: { type: 'string' } })];
const HUB_LISTE = { 'u-pf': VOLL, 'u-alt': VOLL.filter((w) => w.name !== 'expose_an_dealpilot'), 'u-ohne': [ro('tagesliste')] };
function hubAntwort(sc, isError) { return { content: [{ type: 'text', text: JSON.stringify(sc) }], structuredContent: sc, isError: !!isError }; }
const ohneText = (m) => { const c = Object.assign({}, m); delete c.text; return c; };
function hubFuehren(u, name, a) {
  a = a || {};
  if (name === 'mails') {
    const st = Math.min(336, a.stunden || 24), grenze = Date.now() - st * 3600000;
    const liste = MAILS.filter((m) => Date.parse(m.datum) >= grenze && (!a.nur_unbeantwortet || m.unbeantwortet) && (!a.postfach || m.an === a.postfach) && (!a.ordner || m.ordner === a.ordner))
      .sort((x, y) => y.datum.localeCompare(x.datum)).slice(0, 10);
    const map = new Map();
    const mails = liste.map((m, i) => { map.set(String(i + 1), m.id); return Object.assign({ nr: i + 1 }, ohneText(m)); });
    LETZTE[u] = map; HUBLOG.push({ werkzeug: name, args: a });
    return hubAntwort({ mails });
  }
  const id = a.nr != null && LETZTE[u] ? LETZTE[u].get(String(a.nr)) : null;
  const m = id ? MAILS.find((x) => x.id === id) : null;
  if (name === 'mail_lesen') {
    if (!m) return hubAntwort({ fehler: 'nr unbekannt' }, true);
    m.gelesen = true; HUBLOG.push({ werkzeug: name, args: a, ids: [m.id] });
    return hubAntwort({ mail: Object.assign({ nr: a.nr }, m) });
  }
  if (name === 'antwort_entwerfen') {
    if (!m || !a.text) return hubAntwort({ fehler: 'nr unbekannt oder Text fehlt' }, true);
    const eid = 'e-' + crypto.randomBytes(3).toString('hex');
    /* Hub 0.42.0: ein neuer Antwortentwurf ersetzt den alten zur selben Mail */
    Object.keys(ENTW).forEach((k) => { if (ENTW[k].mail === m.id) delete ENTW[k]; });
    ENTW[eid] = { id: eid, mail: m.id, an: m.von.email, an_name: m.von.name, betreff: 'Re: ' + m.betreff, text: a.text + '\n\nViele Grüße\nMakler Muster', antwort_auf: m.id, postfach: m.an };
    HUBLOG.push({ werkzeug: name, args: a, ids: [m.id] });
    const { mail, ...ent } = ENTW[eid];
    return hubAntwort({ entwurf: ent });
  }
  if (name === 'entwurf_senden') {
    const e = ENTW[a.entwurf_id];
    if (!e || a.bestaetigt !== true) return hubAntwort({ fehler: 'Entwurf unbekannt oder nicht bestätigt' }, true);
    delete ENTW[a.entwurf_id]; GESENDET.push(e);
    const mm = MAILS.find((x) => x.id === e.mail); if (mm) mm.unbeantwortet = false;
    HUBLOG.push({ werkzeug: name, args: a, ids: [e.mail] });
    return hubAntwort({ gesendet: true, entwurf_id: e.id });
  }
  if (name === 'expose_an_dealpilot') {
    if (!m) return hubAntwort({ fehler: 'nr unbekannt' }, true);
    HUBLOG.push({ werkzeug: name, args: a, ids: [m.id] });
    if (!m.anhaenge.length && !m.text) return hubAntwort({ fehler: 'Die Mail hat weder Anhang noch Text.' }, true);
    return hubAntwort({ expose: { nr: a.nr, pipeline_id: 'pl-4711', ergebnis: { so_sagen: 'Exposé gelesen: Eigentumswohnung in Musterstadt, 72 m², 289.000 Euro, Deal-Score 64 (Solide).',
      text: 'Akquise-Vorgang angelegt. Quick-Check mit Zielkaufpreis 262.000 Euro.' },
      naechste_aufrufe: [{ zweck: 'als Objekt anlegen', name: 'akquise_anlegen', arguments: { vorgang: 'pl-4711' } },
        { zweck: 'volle Quick-Check-Ansicht in Claude', name: 'quickcheck_auswertung', arguments: { kaufpreis: 289000, wohnflaeche: 72, kaltmiete_monat: 900, ort: 'Musterstadt' } }] } });
  }
  /* Hub 0.45.0 · die Aufnahme liegt nur im Hub, das Transkript nennt Teilnehmer mit Klarnamen und Telefon */
  if (name === 'aufnahme_hochladen') { HUBLOG.push({ werkzeug: name, args: a }); return hubAntwort({ link: 'https://hub.example.test/aufnahme/einmal-abc', gueltig_min: 60, max_mb: 25 }); }
  if (name === 'aufnahme_text') {
    HUBLOG.push({ werkzeug: name, args: a });
    return hubAntwort({ aufnahme: { id: a.id || 'a-1', stand: 'fertig', dauer_min: 42, audio_geloescht: true,
      transkript: 'Herr Erik Beispiel: Die Heizung ist von 2009. Frau Paula Muster: Rückruf unter 0521 1234567, Mail paula@muster.example.' } });
  }
  if (name === 'protokoll_anlegen') {
    HUBLOG.push({ werkzeug: name, args: JSON.parse(JSON.stringify(a)) });
    return hubAntwort({ protokoll: { titel: a.titel, pfad: 'Ankauf/Protokolle/2026/' + a.titel + '.md', teilnehmer: a.teilnehmer || [], aufgaben_angelegt: (a.aufgaben || []).length } });
  }
  return hubAntwort({ fehler: 'unbekannt ' + name }, true);
}
const GEHEIM = 'pruefer-nur-lokal-' + crypto.randomBytes(8).toString('hex');
const hubSrv = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const zeit = req.headers['x-dp-zeit'], sig = req.headers['x-dp-signatur'];
    const soll = crypto.createHmac('sha256', GEHEIM).update(zeit + '.' + b).digest('hex');
    const send = (st, x) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(x)); };
    if (sig !== soll) return send(401, {});
    const j = JSON.parse(b), u = j.dealpilotUserId;
    if (!HUB_LISTE[u]) return send(404, {});
    if (j.method === 'tools/list') return send(200, { tools: HUB_LISTE[u], produkt: { schluessel: 'makler-hub', name: 'Makler-Hub' } });
    send(200, hubFuehren(u, j.params.name, j.params.arguments));
  });
});
await new Promise((r) => hubSrv.listen(0, '127.0.0.1', r));
process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + hubSrv.address().port + '/api/v1/dealpilot/mcp';
process.env.HUB_MCP_SECRET = GEHEIM;
delete process.env.MCP_SCHWAERZEN;

const zz = (uid, zid) => ({ user_id: uid, zugang_id: zid || 41, role: 'user', zustand: {} });
let rid = 0;
const rpc = async (uid, method, params, zid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, zz(uid, zid), 'https://app.staging.dealpilot.immo')).result;
const ruf = (uid, name, args, zid) => rpc(uid, 'tools/call', { name, arguments: args || {} }, zid);
const sc = (r) => r && r.structuredContent;
const letzter = () => HUBLOG[HUBLOG.length - 1];
const klar = (x) => { const s = JSON.stringify(x); return KLAR.filter((k) => s.indexOf(k) >= 0); };

/* ── A · Liste ── */
console.log('A  Liste');
const lPf = (await rpc('u-pf', 'tools/list')).tools;
const pw = lPf.find((t) => t.name === 'postfach');
ok(!!pw, 'verknüpfter Hub mit mails: postfach steht in tools/list');
ok(pw && pw.annotations.readOnlyHint === true && pw.annotations.destructiveHint === false, 'postfach ist lesend');
ok(pw && pw._meta.ui.resourceUri === PF.UI_URI && PF.UI_URI === 'ui://dealpilot/postfach-v7430.html', 'postfach trägt die Ansicht ' + PF.UI_URI);
ok(pw && /Wann nehmen/.test(pw.description) && /Wann nicht/.test(pw.description) && pw.inputSchema.properties.stunden.maximum === 336, 'Beschreibung Wann nehmen/nicht, stunden bis 336');
ok(!(await rpc('u-ohne', 'tools/list')).tools.some((t) => t.name === 'postfach'), 'Hub ohne mails: kein postfach');
ok(!(await rpc('u-nv', 'tools/list')).tools.some((t) => t.name === 'postfach'), 'Hub nicht verknüpft: kein postfach');
const es = lPf.find((t) => t.name === 'hub_entwurf_senden');
ok(es && es.inputSchema.properties.bestaetigung && es.annotations.destructiveHint === true, 'hub_entwurf_senden (Hub 0.42.0 destructiveHint): Token-Feld im Schema');
ok(HUB.torPflicht({ name: 'entwurf_senden', annotations: { destructiveHint: false } }), 'entwurf_senden auch ohne destructiveHint durch das Tor (TOR_IMMER)');
ok(!lPf.find((t) => t.name === 'hub_antwort_entwerfen').inputSchema.properties.bestaetigung, 'hub_antwort_entwerfen (sendet nicht) ohne Token-Feld');
ok((await rpc('u-pf', 'resources/list')).resources.some((r) => r.uri === PF.UI_URI && /mcp-app/.test(r.mimeType)), 'resources/list führt die Ansicht');
/* v6140c · wie tagesplan: Meta gleich der funktionierenden Ansicht, hub_mails nicht daneben, Mail-Datum in Berliner Zeit */
{
  const stb = lPf.find((t) => t.name === 'objekt_steckbrief');
  const schl = (t) => JSON.stringify([Object.keys(t).sort(), Object.keys(t._meta || {}).sort(), Object.keys((t._meta && t._meta.ui) || {}).sort(), (t._meta && t._meta.ui && t._meta.ui.visibility) || null]);
  ok(stb && pw && schl(stb) === schl(pw) && pw._meta['openai/outputTemplate'] === PF.UI_URI, 'v6140c: postfach im tools/list gleich gebaut wie objekt_steckbrief');
  ok(!lPf.some((t) => t.name === 'hub_mails') && lPf.some((t) => t.name === 'hub_mail_lesen'), 'v6140c: hub_mails nicht neben postfach gelistet (hub_mail_lesen bleibt)');
  const rM = await ruf('u-pf', 'hub_mails', { stunden: 72 });
  ok(sc(rM) && sc(rM).art === 'postfach', 'v6140c: Aufruf hub_mails (ältere Liste) geht über postfach');
  const rd = (await rpc('u-pf', 'resources/read', { uri: PF.UI_URI })).contents[0];
  ok(rd && rd.mimeType === 'text/html;profile=mcp-app' && rd._meta.ui.csp && /<html/.test(rd.text), 'v6140c: resources/read liefert die Ansicht');
  ok(PF.datumText('2026-12-04T08:05:00Z') === '04.12.2026 09:05' && PF.datumText('2026-07-04T08:05:00.000Z') === '04.07.2026 10:05' && PF.datumText('2026-12-04T09:05') === '04.12.2026 09:05',
    'v6140c: Mail-Datum UTC in Berliner Zeit (Winter 09:05, Sommer 10:05), ohne Zone unverändert');
  const vh = PF.uiHtml().match(/<script>([\s\S]*)<\/script>/)[1];
  ok(/timeZone: 'Europe\/Berlin'/.test(vh), 'v6140c: Ansicht rechnet das Datum in Europe/Berlin um');
}
ok(HUB.ZEIT_JE_WERKZEUG.expose_an_dealpilot >= 60000, 'expose_an_dealpilot mit längerer Wartezeit (' + HUB.ZEIT_JE_WERKZEUG.expose_an_dealpilot / 1000 + ' s)');

/* ── B · Ansicht ── */
console.log('B  Ansicht');
const rr = await rpc('u-pf', 'resources/read', { uri: PF.UI_URI });
const html = rr && rr.contents && rr.contents[0].text;
ok(typeof html === 'string' && html.length > 5000 && rr.contents[0].mimeType === 'text/html;profile=mcp-app', 'resources/read liefert die Ansicht');
ok(rr.contents[0]._meta.ui.csp.connectDomains.length === 0 && rr.contents[0]._meta.ui.csp.resourceDomains.length === 0, 'CSP ohne connectDomains und resourceDomains');
ok(!/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:|<img|fetch\(|XMLHttpRequest|https?:\/\//i.test(html), 'keine externen Quellen');
ok(!/anthropic|claude/i.test(html), 'kein Claude- oder Anthropic-Bezug');
const ohneCode = html.replace(/<script[\s\S]*<\/script>|<style[\s\S]*<\/style>|<!--[\s\S]*?-->/g, '');
const sichtbar = (html.match(/'[^'\n]*'/g) || []).concat(ohneCode.match(/>[^<]+</g) || []);
ok(!sichtbar.some((s) => /–/.test(s)), 'Kundentext ohne Gedankenstrich');
ok(!ohneCode.match(/>[^<]*;[^<]*</), 'sichtbares HTML ohne Semikolon');
const skriptTexte = (html.match(/<script>[\s\S]*<\/script>/)[0].match(/'[^'\n]{12,}'/g) || []).filter((s) => /[A-Za-zÄÖÜäöü]{4,} [a-zäöü]/.test(s) && !/[(){}<>=]|^'\w+$/.test(s));
ok(!skriptTexte.some((s) => /;/.test(s)), 'Meldungen im Skript ohne Semikolon');
ok(/data-zu/.test(html) && /Escape/.test(html) && !/data-schliessen=|klick.*daneben/i.test(html), 'Fenster schließen nur mit ×, Abbrechen oder Esc');
ok(/<svg/.test(html) && /Büroklammer/.test(html), 'Anhänge mit Büroklammer (inline SVG)');

/* ── C · Aufbereitung ── */
console.log('C  Aufbereitung');
const r1 = await ruf('u-pf', 'postfach', {});
const e1 = sc(r1);
ok(e1 && e1.ok && e1.art === 'postfach' && letzter().werkzeug === 'mails' && JSON.stringify(letzter().args) === '{}', 'postfach ok, Hub mails ohne Argumente (24 h)');
ok(e1.mails.map((m) => m.id).join(',') === 'm-1,m-3,m-2,m-5', 'neueste zuerst, ältere als 24 h fehlen');
ok(e1.anzahl.mails === 4 && e1.anzahl.ungelesen === 2 && e1.anzahl.unbeantwortet === 2 && e1.anzahl.mit_anhang === 2 && e1.anzahl.exposes === 1, 'Zählung 4, 2 ungelesen, 2 unbeantwortet, 2 mit Anhang, 1 Exposé');
const m1 = e1.mails.find((m) => m.id === 'm-1');
ok(m1.art_text === 'Exposé' && m1.ist_expose && m1.anhaenge[0].name === 'Expose-ETW-Musterstadt.pdf' && m1.anhaenge[0].groesse_text === '1,8 MB', 'Art Exposé, Anhang mit Größe 1,8 MB');
ok(e1.mails.find((m) => m.id === 'm-2').anhaenge[0].groesse === null && e1.mails.find((m) => m.id === 'm-5').betreff === '(ohne Betreff)', 'Größe null bleibt null, leerer Betreff');
ok(/^In den letzten 24 Stunden kamen 4 Mails, zwei davon ungelesen und zwei unbeantwortet\. Eine mit Exposé von \[Name \d+\]\.$/.test(e1.so_sagen), 'so_sagen: ' + e1.so_sagen);
ok(!/[–;]/.test(e1.so_sagen) && !/[–;]/.test(e1.hinweis), 'so_sagen und Hinweis ohne – und ;');
ok(/\| Nr \| Datum \| Von \| Betreff/.test(r1.content[0].text) && /\| 1 \|/.test(r1.content[0].text) && JSON.parse(r1.content[1].text).art === 'postfach', 'Text-Rückfall: Tabelle mit nr, JSON dahinter');
ok(Object.keys(e1.aktionen).length === 5 && e1.felder.entwurf_senden.id === 'entwurf_id' && e1.felder.entwurf_senden.bestaetigt === true, 'Aktionen aus der Hub-Liste, Feld entwurf_id aus dem Schema des Hubs');
const r72 = sc(await ruf('u-pf', 'postfach', { stunden: 72, nur_unbeantwortet: false, ordner: 'Werbung' }));
ok(letzter().args.stunden === 72 && letzter().args.ordner === 'Werbung' && r72.mails.length === 1 && r72.mails[0].id === 'm-4' && /letzten 3 Tagen/.test(r72.so_sagen), 'stunden 72 und ordner gehen an den Hub, so_sagen „3 Tagen“');
const rU = sc(await ruf('u-pf', 'postfach', { nur_unbeantwortet: true }));
ok(letzter().args.nur_unbeantwortet === true && rU.mails.length === 2 && /unbeantwortete Mails/.test(rU.so_sagen), 'nur_unbeantwortet: ' + rU.so_sagen);
const vorF = HUBLOG.length;
const rFalsch = await ruf('u-pf', 'postfach', { stunden: 400 });
ok(rFalsch.isError && HUBLOG.length === vorF, 'stunden 400: abgewiesen, Hub nicht gerufen');
ok(PF.aufbereiten({ mails: [] }, {}).so_sagen === 'In den letzten 24 Stunden sind keine neuen Mails gekommen.', 'leeres Postfach: so_sagen');
const zehn = PF.aufbereiten({ mails: Array.from({ length: 10 }, (x, i) => ({ nr: i + 1, id: 'x' + i, von: { name: 'Absender ' + i }, betreff: 'b', gelesen: true, art: i < 2 ? 'expose' : null })) }, {});
ok(/Zwei mit Exposé von Absender 0 und Absender 1\. Gezeigt werden die neuesten 10\.$/.test(zehn.so_sagen), 'zwei Exposés, höchstens 10: ' + zehn.so_sagen);

/* ── D · Pseudonymisierung ── */
console.log('D  Pseudonymisierung');
ok(klar(r1).length === 0, 'Liste: keine Klarnamen, keine Mailadressen, kein Telefon (Text und structuredContent)' + (klar(r1).length ? ': ' + klar(r1).join(', ') : ''));
ok(/^\[Name \d+\]$/.test(m1.von.name) && /^\[E-Mail \d+\]$/.test(m1.von.email) && /\[E-Mail \d+\]/.test(String(m1.an)), 'von.name, von.email und an als Platzhalter');
ok(e1.mails.find((m) => m.id === 'm-2').von.name === 'Stadtwerke Musterstadt GmbH', 'Firma als Absender bleibt lesbar');
await ruf('u-pf', 'postfach', {});
const rL = await ruf('u-pf', 'hub_mail_lesen', { nr: 2 });
ok(letzter().werkzeug === 'mail_lesen' && letzter().ids[0] === 'm-3' && sc(rL) && sc(rL).mail && /Donnerstag/.test(sc(rL).mail.text), 'hub_mail_lesen mit nr 2 liest m-3, Text im structuredContent');
ok(klar(rL).length === 0 && /\[Telefon \d+\]/.test(sc(rL).mail.text) && /\[Name \d+\]/.test(sc(rL).mail.text), 'Mailtext pseudonymisiert (Grußzeile, Telefon)' + (klar(rL).length ? ': ' + klar(rL).join(', ') : ''));
const p3 = sc(rL).mail.von.name;
const rE = await ruf('u-pf', 'hub_antwort_entwerfen', { nr: 2, text: 'Hallo ' + p3 + ',\nDonnerstag passt.' });
ok(!rE.isError && letzter().werkzeug === 'antwort_entwerfen' && letzter().args.text === 'Hallo Erik Beispiel,\nDonnerstag passt.' && letzter().ids[0] === 'm-3', 'Antwort mit Platzhalter: der Hub bekommt den Klarnamen (Rücktausch), richtige Mail');
ok(klar(rE).length === 0 && /\[Name \d+\]/.test(sc(rE).entwurf.text), 'Entwurf zurück wieder pseudonymisiert');
ok(/^\[Name \d+\]$/.test(sc(rE).entwurf.an_name) && /^\[E-Mail \d+\]$/.test(sc(rE).entwurf.an), 'v6140c: Hub 0.42.0 an_name und an (E-Mail) als Platzhalter');
const rX = await ruf('u-pf', 'hub_antwort_entwerfen', { nr: 2, text: 'Hallo [Name 99]' });
const vorX = HUBLOG.length;
ok(rX.isError && HUBLOG.length === vorX, 'unbekannter Platzhalter: abgewiesen, Hub nicht gerufen');
ok((await ruf('u-pf', 'hub_antwort_entwerfen', { nr: 2, text: 'Hallo ' + p3 }, 77)).isError, 'Platzhalter gilt nur für die eigene Verbindung');

/* ── D2 · Hub 0.45.0: Aufnahme und Protokoll. Das Transkript kommt pseudonymisiert bei Claude an (auch in Stufe „dokumente“),
   beim Protokoll tauschen text, zusammenfassung und teilnehmer zurück wie bei Mail-Entwürfen; mit aufnahme_id holt der Hub den
   Klartext selbst, DealPilot reicht nur die Kennung durch. */
console.log('D2 Aufnahme und Protokoll (Hub 0.45.0)');
for (const st of ['alles', 'dokumente']) {
  process.env.MCP_SCHWAERZEN = st;
  const rT = await ruf('u-pf', 'hub_aufnahme_text', { id: 'a-1' });
  const t = JSON.stringify(rT);
  ok(!rT.isError && klar(rT).length === 0 && /\[Name \d+\]/.test(t) && /\[Telefon \d+\]/.test(t) && /Heizung ist von 2009/.test(t) && /audio_geloescht/.test(t),
    'hub_aufnahme_text (Stufe ' + st + '): Transkript pseudonymisiert in Text und structuredContent, Inhalt bleibt' + (klar(rT).length ? ': ' + klar(rT).join(', ') : ''));
}
delete process.env.MCP_SCHWAERZEN;
const rT2 = sc(await ruf('u-pf', 'hub_aufnahme_text', { id: 'a-1' }));
const pName = (JSON.stringify(rT2).match(/\[Name \d+\]/) || [])[0];
const rP = await ruf('u-pf', 'hub_protokoll_anlegen', { titel: 'Besichtigung Musterweg 3', teilnehmer: [pName], text: 'Mit ' + pName + ' die Heizung besprochen.', zusammenfassung: pName + ' schickt Unterlagen.', aufnahme_id: 'a-1', aufgaben: [{ text: 'Unterlagen anfordern' }] });
const lP = letzter();
ok(!rP.isError && lP.werkzeug === 'protokoll_anlegen' && pName && lP.args.teilnehmer[0] === 'Erik Beispiel' && lP.args.text === 'Mit Erik Beispiel die Heizung besprochen.' && lP.args.zusammenfassung === 'Erik Beispiel schickt Unterlagen.' && lP.args.aufnahme_id === 'a-1',
  'hub_protokoll_anlegen: teilnehmer, text und zusammenfassung tauschen zurück (Klarname im Hub), aufnahme_id unverändert');
ok(klar(rP).length === 0 && /\[Name \d+\]/.test(JSON.stringify(sc(rP))), 'Antwort des Protokolls wieder pseudonymisiert (Teilnehmer als Platzhalter)');
const rH = await ruf('u-pf', 'hub_aufnahme_hochladen', {});
ok(!rH.isError && /hub\.example\.test\/aufnahme\/einmal-abc/.test(JSON.stringify(rH)), 'hub_aufnahme_hochladen: Einmal-Link kommt unverändert an');
const vorP = HUBLOG.length;
ok((await ruf('u-pf', 'hub_protokoll_anlegen', { titel: 'x', teilnehmer: ['[Name 98]'] })).isError && HUBLOG.length === vorP, 'unbekannter Platzhalter im Protokoll: abgewiesen, Hub nicht gerufen');

/* ── E · ohne Hub ── */
console.log('E  ohne Verknüpfung');
const rNv = sc(await ruf('u-nv', 'postfach', {}));
ok(rNv && rNv.ok === false && rNv.grund === 'nicht_verknuepft' && rNv.naechster_schritt.werkzeug === 'integration_einrichten', 'nicht verknüpft: Hinweis auf integration_einrichten');
const rOh = sc(await ruf('u-ohne', 'postfach', {}));
ok(rOh && rOh.grund === 'ohne_werkzeug' && /keine Mailliste/.test(rOh.hinweis), 'Hub ohne mails: Hinweis');
const gemerkt = process.env.HUB_MCP_SECRET; delete process.env.HUB_MCP_SECRET;
const rAus = sc(await ruf('u-pf', 'postfach', {}));
ok(rAus && rAus.grund === 'aus' && !(await rpc('u-pf', 'tools/list')).tools.some((t) => t.name === 'postfach'), 'ohne HUB_MCP_SECRET: kein postfach, Aufruf mit Hinweis');
process.env.HUB_MCP_SECRET = gemerkt;
ok([rNv, rOh, rAus].every((x) => !/[–;]/.test(x.hinweis)), 'Hinweise ohne – und ;');

/* ── F · Senden nur mit Token ── */
console.log('F  Senden nur mit Einmal-Token');
const eid = sc(rE).entwurf.id;
const vorS = HUBLOG.length;
const s1 = sc(await ruf('u-pf', 'hub_entwurf_senden', { entwurf_id: eid, bestaetigt: true }));
ok(s1 && s1.bestaetigung_noetig && s1.naechster_aufruf && HUBLOG.length === vorS && !GESENDET.length, 'erster Aufruf (auch mit bestaetigt true): Rückfrage, Hub nicht gerufen');
const s2 = sc(await ruf('u-pf', 'hub_entwurf_senden', Object.assign({}, s1.naechster_aufruf.arguments, { entwurf_id: 'e-anders' })));
ok(s2.bestaetigung_noetig && s2.grund === 'argumente_geaendert' && !GESENDET.length, 'geänderte Argumente: nicht gesendet');
const s3a = sc(await ruf('u-pf', 'hub_entwurf_senden', { entwurf_id: eid }));
const s3 = await ruf('u-pf', s3a.naechster_aufruf.name, s3a.naechster_aufruf.arguments);
ok(!s3.isError && GESENDET.length === 1 && GESENDET[0].text.indexOf('Hallo Erik Beispiel,\nDonnerstag passt.') === 0 && letzter().args.bestaetigt === true, 'mit Token: genau einmal gesendet, Klartext, bestaetigt true beim Hub');
const s4 = sc(await ruf('u-pf', s3a.naechster_aufruf.name, s3a.naechster_aufruf.arguments));
ok(s4 && s4.bestaetigung_noetig && GESENDET.length === 1, 'denselben naechster_aufruf zweimal: nicht noch einmal gesendet');
ok(!/[–;]/.test(s1.frage), 'Rückfrage ohne – und ;');

/* ── G · Exposé an DealPilot ── */
console.log('G  Exposé an DealPilot');
const eG = sc(await ruf('u-pf', 'postfach', {}));
const xr = await ruf('u-pf', 'hub_expose_an_dealpilot', { nr: Number(eG.mails.find((m) => m.id === 'm-1').nr) });
ok(!xr.isError && letzter().ids[0] === 'm-1' && sc(xr).expose.pipeline_id === 'pl-4711' && /Exposé gelesen/.test(sc(xr).expose.ergebnis.so_sagen), 'hub_expose_an_dealpilot {nr}: Ergebnis mit pipeline_id und so_sagen');
const xl = await ruf('u-pf', 'hub_expose_an_dealpilot', { nr: Number(eG.mails.find((m) => m.id === 'm-5').nr) });
ok(xl.isError, 'Mail ohne Anhang und Text: Fehler des Hubs kommt als isError an');
ok(!(await rpc('u-alt', 'tools/list')).tools.some((t) => t.name === 'hub_expose_an_dealpilot') && !sc(await ruf('u-alt', 'postfach', {})).aktionen.expose_an_dealpilot, 'Hub ohne expose_an_dealpilot: keine Aktion');

/* Gegenprobe: nach einer anderen Liste trifft die alte nr eine andere Mail */
const eH = sc(await ruf('u-pf', 'postfach', {}));
const alteNr = eH.mails.find((m) => m.id === 'm-2').nr;
await ruf('u-pf', 'hub_mails', { nur_unbeantwortet: true });
const rSt = await ruf('u-pf', 'hub_mail_lesen', { nr: Number(alteNr) });
ok(rSt.isError || (letzter().ids || [])[0] !== 'm-2', 'Gegenprobe: veraltete nr ' + alteNr + ' nach anderer Liste trifft NICHT m-2 (deshalb lädt die Ansicht vor jeder Aktion neu)');
MAILS = neuerBestand(); GESENDET.length = 0;

/* ── H · Ansicht im Browser ── */
async function browserTeil() {
  console.log('H  Ansicht im echten Chrome (nachgebauter Host)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const HOST = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#e8e4da}iframe{display:block;width:100%;border:0;height:600px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const q=new URLSearchParams(location.search);const f=document.getElementById('f');window.__aufrufe=[];window.__chat=[];window.__thema=q.get('thema')||'light';window.__u=q.get('u')||'u-pf';
window.addEventListener('message',async(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostContext:{theme:window.__thema}});
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call'){if(window.__ohneWerkzeuge)return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,error:{code:-32601,message:'nicht erlaubt'}},'*');window.__aufrufe.push(m.params);const r=await fetch('/rpc?u='+window.__u,{method:'POST',body:JSON.stringify(m.params)}).then((x)=>x.json());return antw(r);}
if(m.method==='ui/message'){window.__chat.push(m.params);return antw({});}});
f.addEventListener('load',async()=>{const r=await fetch('/rpc?u='+window.__u,{method:'POST',body:JSON.stringify({name:'postfach',arguments:{}})}).then((x)=>x.json());
setTimeout(()=>f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*'),80);});
</script></body></html>`;
  const web = http.createServer((req, res) => {
    if (req.url.startsWith('/host.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HOST); }
    if (req.url === '/view.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(PF.uiHtml()); }
    if (req.url.startsWith('/rpc')) {
      const u = new URL(req.url, 'http://x').searchParams.get('u') || 'u-pf';
      let b = ''; req.on('data', (c) => { b += c; }); req.on('end', async () => {
        const p = JSON.parse(b); const r = await ruf(u, p.name, p.arguments);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r));
      }); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); return ok(false, 'Chrome startet nicht'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {};
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const V = "document.getElementById('f').contentDocument";
  const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
  async function bis(fn, ms) { for (let i = 0; i < (ms || 8000) / 100; i++) { if (await fn()) return true; await schlaf(100); } return false; }
  const klick = (sel) => js(`(()=>{const e=${V}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
  const setze = (sel, w) => js(`(()=>{const e=${V}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.value=${JSON.stringify(w)};return true})()`);
  const aufrufe = () => js('JSON.stringify(window.__aufrufe)').then((x) => JSON.parse(x || '[]'));
  const namen = async (s) => (await aufrufe()).slice(s).map((x) => x.name).join(',');
  const meldungText = () => js(`(${V}.getElementById('meldung')||{}).textContent||''`);
  const text = () => js(`${V}.body.textContent`);
  async function laden(breite, extra) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 500 });
    await cdp('Page.navigate', { url: basis + '/host.html' + (extra || '') });
    return bis(() => js(`(()=>{try{return !!${V}.querySelector('.mail')}catch(e){return false}})()`));
  }
  async function bild(datei, breite) {
    await schlaf(250);
    const h = await js('Math.ceil(document.documentElement.scrollHeight)');
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.max(400, h), deviceScaleFactor: 1, mobile: breite < 500 });
    await schlaf(150);
    const r = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(datei, Buffer.from(r.result.data, 'base64'));
    return fs.statSync(datei).size;
  }
  const ordner = path.join(WURZEL, 'Dateien', 'MCP', 'v6160');
  fs.mkdirSync(ordner, { recursive: true });
  try {
    ok(await laden(1280), 'Ansicht lädt im nachgebauten Host');
    ok(await js(`${V}.querySelectorAll('.mail').length`) === 4 && await js(`${V}.querySelectorAll('.mail.neu').length`) === 2, 'Ansicht zeigt 4 Mails, 2 ungelesen');
    ok(await js(`!!${V}.querySelector('[data-id="m-1"] .badge.expose') && !!${V}.querySelector('[data-id="m-1"] .badge svg') && /unbeantwortet/.test(${V}.querySelector('[data-id="m-1"]').textContent)`), 'Exposé-Kennzeichen, Büroklammer, unbeantwortet');
    ok(klar(await text()).length === 0 && /\[Name \d+\]/.test(await text()), 'Ansicht zeigt Platzhalter, keine Klarnamen');
    ok(!/[–;]/.test(await js(`${V}.getElementById('inhalt').innerText`)), 'sichtbarer Text der Liste ohne – und ;');
    for (const b of [1280, 800, 390]) { if (b !== 1280) await laden(b); ok((await bild(path.join(ordner, 'postfach-' + b + '.png'), b)) > 15000, 'Bild ' + b + ' px'); }
    await laden(390, '?thema=dark'); ok((await bild(path.join(ordner, 'postfach-390-dunkel.png'), 390)) > 15000, 'Bild 390 px dunkel');
    await laden(1280);

    /* Lesen: andere Liste verschiebt die nr, die Ansicht trifft trotzdem m-3 */
    await ruf('u-pf', 'hub_mails', { nur_unbeantwortet: true, stunden: 336 });
    let s = (await aufrufe()).length;
    await klick('.mail[data-id="m-3"]');
    await bis(async () => (await namen(s)) === 'postfach,hub_mail_lesen,postfach');
    ok((await namen(s)) === 'postfach,hub_mail_lesen,postfach' && HUBLOG.filter((h) => h.werkzeug === 'mail_lesen').pop().ids[0] === 'm-3', 'Öffnen: postfach, hub_mail_lesen {nr}, postfach, Hub liest m-3');
    ok(await bis(() => js(`/Donnerstag um 10 Uhr/.test(${V}.querySelector('.detail .text').textContent)`)) && klar(await text()).length === 0 && /\[Telefon \d+\]/.test(await text()), 'Mailtext in der Ansicht, pseudonymisiert');
    ok(await bis(() => js(`!${V}.querySelector('.mail[data-id="m-3"]').classList.contains('neu') && ${V}.querySelector('.mail[data-id="m-3"]').classList.contains('aktiv')`)), 'nach dem Neuladen gelesen und markiert');
    ok(await js(`!${V}.querySelector('[data-expose]')`), 'Anfrage ohne Anhang: kein „Exposé an DealPilot“');

    /* Antwort entwerfen */
    s = (await aufrufe()).length;
    await klick('[data-antwort]');
    ok(await bis(() => js(`/^Hallo \\[Name \\d+\\],/.test((${V}.getElementById('f-text')||{}).value||'')`)), 'Antwortfenster mit „Hallo [Name n],“');
    await js(`(()=>{const t=${V}.getElementById('f-text');t.value=t.value+'Donnerstag um 10 Uhr passt.';})()`);
    await klick('#dlgform button[data-ok]');
    ok(await bis(() => js(`!!${V}.querySelector('[data-senden]')`)), 'Entwurf wird angezeigt mit „Senden“');
    ok((await namen(s)) === 'postfach,hub_antwort_entwerfen' && HUBLOG.filter((h) => h.werkzeug === 'antwort_entwerfen').pop().args.text === 'Hallo Erik Beispiel,\n\nDonnerstag um 10 Uhr passt.' && HUBLOG.filter((h) => h.werkzeug === 'antwort_entwerfen').pop().ids[0] === 'm-3',
      'Entwurf: postfach, hub_antwort_entwerfen, Hub bekommt den Klarnamen für m-3');
    ok(klar(await text()).length === 0, 'Entwurf in der Ansicht pseudonymisiert');
    await bild(path.join(ordner, 'postfach-1280-entwurf.png'), 1280);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    /* Senden: Abbrechen sendet nicht, Ja sendet mit Token */
    s = (await aufrufe()).length;
    await klick('[data-senden]');
    ok(await bis(() => js(`/senden\\?/.test(${V}.getElementById('dlg').textContent)`)), 'Senden: Rückfrage in der Ansicht');
    await klick('#dlg [data-zu]'); await schlaf(300);
    ok((await aufrufe()).length === s && !GESENDET.length, 'Abbrechen: kein Aufruf, nichts gesendet');
    await klick('[data-senden]');
    await bis(() => js(`/senden\\?/.test(${V}.getElementById('dlg').textContent)`));
    await klick('#dlgform button[data-ok]');
    await bis(async () => (await namen(s)) === 'hub_entwurf_senden,hub_entwurf_senden,postfach');
    const sa = (await aufrufe()).slice(s);
    ok(sa.map((x) => x.name).join(',') === 'hub_entwurf_senden,hub_entwurf_senden,postfach' && !sa[0].arguments.bestaetigung && /^dpb[a-z]{40}$/.test(sa[1].arguments.bestaetigung || '') && sa[0].arguments.entwurf_id,
      'Ja: hub_entwurf_senden, Rückfrage von DealPilot, naechster_aufruf mit Einmal-Token, neu laden');
    ok(GESENDET.length === 1 && /Donnerstag um 10 Uhr passt/.test(GESENDET[0].text) && await bis(async () => /Gesendet/.test(await meldungText())), 'genau eine Mail gesendet, Meldung „Gesendet.“');
    ok(await bis(() => js(`!/unbeantwortet/.test(${V}.querySelector('.mail[data-id="m-3"]').textContent)`)), 'm-3 nach dem Neuladen nicht mehr unbeantwortet');

    /* Exposé an DealPilot */
    s = (await aufrufe()).length;
    await klick('.mail[data-id="m-1"]');
    await bis(() => js(`!!${V}.querySelector('[data-expose]')`));
    ok(await js(`!!${V}.querySelector('[data-expose]')`), 'Exposé-Mail: Knopf „Exposé an DealPilot“');
    await bis(async () => (await aufrufe()).length >= s + 3);
    s = (await aufrufe()).length;
    await klick('[data-expose]');
    ok(await bis(() => js(`!!${V}.getElementById('expose')`)), 'Ergebnis „Exposé in DealPilot“ erscheint');
    ok((await namen(s)) === 'postfach,hub_expose_an_dealpilot' && HUBLOG.filter((h) => h.werkzeug === 'expose_an_dealpilot').pop().ids[0] === 'm-1', 'Exposé: postfach, hub_expose_an_dealpilot {nr}, Hub trifft m-1');
    ok(/Exposé gelesen/.test(await js(`${V}.getElementById('expose').textContent`)) && /pl-4711/.test(await js(`${V}.getElementById('expose').textContent`)), 'so_sagen und Akquise-Vorgang sichtbar');
    await bild(path.join(ordner, 'postfach-1280-expose.png'), 1280);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    s = (await aufrufe()).length;
    await klick('[data-qc]');
    await bis(async () => (await aufrufe()).length > s);
    const qcA = (await aufrufe()).slice(s);
    ok(qcA.length === 1 && qcA[0].name === 'quickcheck_auswertung' && qcA[0].arguments.kaufpreis === 289000, 'v6140c: Quick-Check ansehen ruft quickcheck_auswertung aus naechste_aufrufe direkt (' + qcA.map((x) => x.name).join(',') + ')');
    ok(await bis(() => js(`!!${V}.getElementById('qc')`)) || /Quick-Check|nicht/.test(await js(`${V}.getElementById('meldung').textContent`)), 'v6140c: Ergebnis bzw. Meldung zum Quick-Check in der Ansicht');
    ok(JSON.parse(await js('JSON.stringify(window.__chat)')).length === 0, 'v6140c: Quick-Check nicht über den Chat');
    await klick('[data-pipeline]');
    const chat = JSON.parse(await js('JSON.stringify(window.__chat)'));
    ok(chat.length === 1 && /pl-4711/.test((Array.isArray(chat[0].content) ? chat[0].content[0] : chat[0].content).text), 'Absprung Pipeline als Nachricht in den Chat');
    await laden(390); await klick('.mail[data-id="m-1"]'); await bis(() => js(`!!${V}.querySelector('[data-expose]')`));
    ok((await bild(path.join(ordner, 'postfach-390-mail.png'), 390)) > 15000, 'Bild 390 px mit geöffneter Mail');

    /* Hub ohne expose_an_dealpilot: nur Hinweis */
    await laden(800, '?u=u-alt');
    await klick('.mail[data-id="m-1"]');
    ok(await bis(() => js(`/Das Exposé liegt im Hub/.test(${V}.body.textContent) && !${V}.querySelector('[data-expose]')`)), 'ohne expose_an_dealpilot: Hinweis statt Knopf');

    /* Host ohne Werkzeugaufruf */
    await laden(800);
    await js('window.__ohneWerkzeuge=true');
    const vorChat = HUBLOG.length;
    await klick('.mail[data-id="m-2"]');
    ok(await bis(() => js('window.__chat.length>0')) && HUBLOG.length === vorChat && /Chat/.test(await meldungText()), 'Host ohne tools/call: Bitte geht in den Chat, Hub nicht gerufen');
    await js(`${V}.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  } catch (e) {
    ok(false, 'Browser-Teil abgebrochen: ' + (e && e.stack || e));
  } finally {
    try { ws.close(); } catch (e) { /* */ } ch.kill(); web.close();
    await schlaf(300); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Windows hält Dateien */ }
  }
}
if (!process.argv.includes('--ohne-browser')) await browserTeil();

hubSrv.close();
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
