#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-tagesplan-pruefen.mjs — v6140 · Tagesplan des Hubs im Connector (services/mcp/tagesplan.js, ui/tagesplan.html)

   Ohne Datenbank, an den ECHTEN Dateien (mcpRpc.js, mcpHub.js, mcpSchwaerzen.js, mcp/bestaetigung.js, mcp/tagesplan.js),
   gegen einen NACHGEBAUTEN Hub auf 127.0.0.1 (Schema Makler-Hub 0.38.0, HMAC wie der echte Vertrag). Der echte Hub wird nie gerufen.
     A  Liste: tagesplan nur mit verknüpftem Hub, der tagesliste anbietet, readOnly, Ansicht über _meta.ui
     B  Ansicht ohne externe Quellen (kein Skript, keine Schrift, kein Bild, kein fetch), kein fremdes Logo, Kundentext ohne – und ;
     C  Aufbereitung: Termine sortiert, Überschneidung T1/T2, Gruppen überfällig/heute/morgen/später/erledigt, so_sagen, Tabellen mit nr
     D  Pseudonymisierung: Namen in Titeln als Platzhalter (Text UND structuredContent), Rücktausch bei Aktionen
     E  Ohne Verknüpfung, ohne Secret, ohne tagesliste: Hinweis auf integration_einrichten
     F  Löschen zweistufig: hub_loeschen löscht nicht, hub_loeschen_bestaetigen nur mit Einmal-Token (einmal, unverändert)
     G  Ansicht im echten Chrome (Host nachgebaut, CDP): jede Aktion holt erst die Liste neu und trifft die richtige id, auch nachdem
        eine andere Liste die nr verschoben hat, Löschen mit Rückfrage, Ziehen öffnet Verschieben, Bilder 1280/800/600/390
        nach Dateien/MCP/v6140/
     H  v6160 Termin verschieben: hub_termin_verschieben nur für hub:true (hub:false = Fehler, dort „Verschoben vermerken“), bei
        Überschneidung konflikte und kein Verschieben, erst trotzdem:true verschiebt, Konflikt-Titel pseudonymisiert, in der Ansicht
        Rückfrage mit den Konflikten und „Trotzdem verschieben“. Bilder nach Dateien/MCP/v6160/
     Gegenproben: veraltete nr trifft den falschen Eintrag (der Prüfer merkt es), Tor ohne destructiveHint führt sofort aus.
   Aufruf:  node tools/mcp-tagesplan-pruefen.mjs [--ohne-browser]     RC=0 sauber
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

/* keine Datenbank, fehlende Pakete als Attrappe (wie mcp-pruefen) */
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
const TP = require(B('services/mcp/tagesplan.js'));
const BEST = require(B('services/mcp/bestaetigung.js'));
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));

/* ── Nachgebauter Hub ─────────────────────────────────────────────────── */
const HEUTE = TP.heuteBerlin();
const P = (k) => TP.plusTage(HEUTE, k);
const KLAR = ['Erik Beispiel', 'Paula Muster'];
function neuerBestand() {
  return {
    termine: [
      { id: 't-203', titel: 'Notartermin Kaufvertrag', start: HEUTE + 'T14:00', ende: HEUTE + 'T15:30', ganztag: false, kalender: 'Makler', bereich: 'Ankauf', ort: 'Notariat Musterstadt', hub: true, status: null, grund: null, notiz: null },
      { id: 't-201', titel: 'Besichtigung Musterweg 3', start: HEUTE + 'T09:00', ende: HEUTE + 'T10:00', ganztag: false, kalender: 'Makler', bereich: 'Vertrieb', ort: 'Musterstadt', hub: true, status: null, grund: null, notiz: null },
      { id: 't-202', titel: 'Telefonat mit Frau Paula Muster', start: HEUTE + 'T09:30', ende: HEUTE + 'T10:15', ganztag: false, kalender: 'Privat', bereich: 'Privat', ort: null, hub: false, status: null, grund: null, notiz: null },
      { id: 't-204', titel: 'Messe Expo Real', start: HEUTE, ende: HEUTE, ganztag: true, kalender: 'Firma', bereich: 'Marketing', ort: 'München', hub: true, status: null, grund: null, notiz: null }
    ],
    aufgaben: [
      { id: 'a-101', titel: 'Exposé an Interessenten schicken', faellig: P(-2), status: 'offen', bereich: 'Vertrieb', notiz: null, vorgang: 'V-17' },
      { id: 'a-102', titel: 'Rückruf Herr Erik Beispiel wegen Besichtigung', faellig: HEUTE, status: 'offen', bereich: 'Vertrieb', notiz: null, vorgang: null },
      { id: 'a-103', titel: 'Nebenkostenabrechnung prüfen', faellig: HEUTE, status: 'offen', bereich: 'Verwaltung', notiz: 'Belege liegen in der Ablage', vorgang: null },
      { id: 'a-104', titel: 'Grundbuchauszug anfordern', faellig: P(1), status: 'offen', bereich: 'Ankauf', notiz: null, vorgang: null },
      { id: 'a-105', titel: 'Energieausweis nachreichen', faellig: P(5), status: 'offen', bereich: 'Verwaltung', notiz: null, vorgang: null },
      { id: 'a-106', titel: 'Mietvertrag ablegen', faellig: P(-1), status: 'erledigt', bereich: 'Verwaltung', notiz: null, vorgang: null }
    ]
  };
}
let BESTAND = neuerBestand();
const LETZTE = {};      /* userId -> Map(nr -> {typ,id}) : die nr gilt für die LETZTE Liste */
const LOESCH = {};      /* del:… -> {aufgaben:[id], termine:[id]} */
const HUBLOG = [];      /* {werkzeug, args, ids} */
const ro = (name, extra) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: {} }, annotations: Object.assign({ readOnlyHint: true, destructiveHint: false }, extra || {}) });
const wr = (name, extra) => ro(name, Object.assign({ readOnlyHint: false }, extra || {}));
const VOLL = [ro('tagesliste'), ro('aufgaben'), ro('termine'), wr('aufgabe_aendern'), wr('aufgabe_verschieben'), wr('aufgabe_erledigt'), wr('termin_status'), wr('termin_verschieben'),
  wr('termin_notiz'), wr('loeschen'), wr('loeschen_bestaetigen', { destructiveHint: true })];
const HUB_LISTE = { 'u-tp': VOLL, 'u-ohne': [ro('aufgaben'), ro('termine')], 'u-alt': VOLL.map((w) => (w.name === 'loeschen_bestaetigen' ? wr('loeschen_bestaetigen') : w)) };
function sortT(l) { return l.slice().sort((a, b) => (a.ganztag === b.ganztag ? String(a.start).localeCompare(String(b.start)) : (a.ganztag ? -1 : 1))); }
function aufloesen(u, nr) {
  const m = LETZTE[u]; const e = m && m.get(String(nr));
  if (!e) return null;
  const l = e.typ === 'termin' ? BESTAND.termine : BESTAND.aufgaben;
  return l.find((x) => x.id === e.id) || null;
}
function hubAntwort(sc, isError) { return { content: [{ type: 'text', text: JSON.stringify(sc) }], structuredContent: sc, isError: !!isError }; }
function hubFuehren(u, name, a) {
  a = a || {};
  if (name === 'tagesliste') {
    const tag = a.tag || HEUTE, m = new Map();
    const termine = sortT(BESTAND.termine.filter((t) => String(t.start).slice(0, 10) === tag)).map((t, i) => { m.set('T' + (i + 1), { typ: 'termin', id: t.id }); return Object.assign({ nr: 'T' + (i + 1) }, t); });
    const aufgaben = BESTAND.aufgaben.slice().sort((x, y) => x.id.localeCompare(y.id)).map((t, i) => { m.set('A' + (i + 1), { typ: 'aufgabe', id: t.id }); return Object.assign({ nr: 'A' + (i + 1), ueberfaellig: t.status !== 'erledigt' && t.faellig < tag }, t); });
    LETZTE[u] = m; HUBLOG.push({ werkzeug: name, args: a });
    return hubAntwort({ tag, termine, aufgaben });
  }
  if (name === 'aufgaben') {   /* andere Reihenfolge, Zahlen als nr: verschiebt die nr der letzten Liste */
    const m = new Map();
    const aufgaben = BESTAND.aufgaben.slice().sort((x, y) => y.id.localeCompare(x.id)).map((t, i) => { m.set(String(i + 1), { typ: 'aufgabe', id: t.id }); return Object.assign({ nr: i + 1 }, t); });
    LETZTE[u] = m; HUBLOG.push({ werkzeug: name, args: a });
    return hubAntwort({ aufgaben });
  }
  if (name === 'loeschen') {
    const ids = { aufgaben: [], termine: [] }, zeigen = { aufgaben: [], termine: [] };
    for (const nr of a.aufgaben || []) { const x = aufloesen(u, nr); if (!x) return hubAntwort({ fehler: 'nr ' + nr + ' unbekannt' }, true); ids.aufgaben.push(x.id); zeigen.aufgaben.push({ nr, titel: x.titel }); }
    for (const nr of a.termine || []) { const x = aufloesen(u, nr); if (!x) return hubAntwort({ fehler: 'nr ' + nr + ' unbekannt' }, true); ids.termine.push(x.id); zeigen.termine.push({ nr, titel: x.titel }); }
    const id = 'del:' + crypto.randomBytes(5).toString('hex');
    LOESCH[id] = ids; HUBLOG.push({ werkzeug: name, args: a, ids: ids.aufgaben.concat(ids.termine) });
    return hubAntwort({ loeschen: Object.assign({ id }, zeigen) });
  }
  if (name === 'loeschen_bestaetigen') {
    const L = LOESCH[a.id];
    if (!L || a.bestaetigt !== true) return hubAntwort({ fehler: 'Löschanfrage unbekannt oder nicht bestätigt' }, true);
    delete LOESCH[a.id];
    BESTAND.aufgaben = BESTAND.aufgaben.filter((x) => L.aufgaben.indexOf(x.id) < 0);
    BESTAND.termine = BESTAND.termine.filter((x) => L.termine.indexOf(x.id) < 0);
    HUBLOG.push({ werkzeug: name, args: a, ids: L.aufgaben.concat(L.termine) });
    return hubAntwort({ geloescht: L });
  }
  if (name === 'termin_verschieben') {   /* v6160 · Schema Makler-Hub 0.41.0 */
    const x = aufloesen(u, a.nr);
    if (!x) return hubAntwort({ fehler: 'nr ' + a.nr + ' gehört zu keiner Liste' }, true);
    if (x.hub !== true) { HUBLOG.push({ werkzeug: name, args: a, ids: [x.id], fehler: true }); return hubAntwort({ fehler: 'Termin stammt nicht aus dem Hub, bitte termin_status verschoben verwenden' }, true); }
    const dauer = (Date.parse(x.ende + ':00Z') - Date.parse(x.start + ':00Z')) || 3600000;
    const start = String(a.start), ende = a.ende ? String(a.ende) : new Date(Date.parse(start + ':00Z') + dauer).toISOString().slice(0, 16);
    const konflikte = BESTAND.termine.filter((t) => t.id !== x.id && !t.ganztag && t.status !== 'nicht' && t.status !== 'verschoben'
      && String(t.start).slice(0, 10) === start.slice(0, 10) && t.start < ende && start < t.ende).map((t) => ({ titel: t.titel, start: t.start, ende: t.ende }));
    if (konflikte.length && a.trotzdem !== true) { HUBLOG.push({ werkzeug: name, args: a, ids: [x.id], konflikt: true }); return hubAntwort({ termin: x, konflikte, frage: 'Trotzdem verschieben?' }); }
    x.start = start; x.ende = ende; if (a.grund) x.grund = a.grund;
    HUBLOG.push({ werkzeug: name, args: a, ids: [x.id] });
    return hubAntwort({ termin: x });
  }
  const x = aufloesen(u, a.nr);
  if (!x) { HUBLOG.push({ werkzeug: name, args: a, ids: [], fehler: true }); return hubAntwort({ fehler: 'nr ' + a.nr + ' gehört zu keiner Liste' }, true); }
  HUBLOG.push({ werkzeug: name, args: a, ids: [x.id] });
  if (name === 'aufgabe_erledigt') x.status = a.erledigt === false ? 'offen' : 'erledigt';
  else if (name === 'aufgabe_verschieben') { x.faellig = a.faellig; x.notiz = a.grund ? 'Verschoben: ' + a.grund : x.notiz; }
  else if (name === 'aufgabe_aendern') { if (a.titel) x.titel = a.titel; if (a.faellig) x.faellig = a.faellig; if (a.notiz != null) x.notiz = a.notiz; }
  else if (name === 'termin_status') { x.status = a.status; x.grund = a.grund || null; }
  else if (name === 'termin_notiz') x.notiz = a.text;
  return hubAntwort(name.indexOf('termin') === 0 ? { termin: x } : { aufgabe: x });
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
delete process.env.MCP_SCHWAERZEN;   /* Vorgabe „alles“ */

const zz = (uid, zid) => ({ user_id: uid, zugang_id: zid || 41, role: 'user', zustand: {} });
let rid = 0;
const rpc = async (uid, method, params, zid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, zz(uid, zid), 'https://app.staging.dealpilot.immo')).result;
const ruf = (uid, name, args, zid) => rpc(uid, 'tools/call', { name, arguments: args || {} }, zid);
const sc = (r) => r && r.structuredContent;

/* ── A · Liste ── */
console.log('A  Liste');
const lTp = (await rpc('u-tp', 'tools/list')).tools;
const tw = lTp.find((t) => t.name === 'tagesplan');
ok(!!tw, 'verknüpfter Hub mit tagesliste: tagesplan steht in tools/list');
ok(tw && tw.annotations.readOnlyHint === true && tw.annotations.destructiveHint === false, 'tagesplan ist lesend (readOnlyHint)');
ok(tw && tw._meta && tw._meta.ui && tw._meta.ui.resourceUri === TP.UI_URI && tw._meta['openai/outputTemplate'] === TP.UI_URI, 'tagesplan trägt die Ansicht ' + TP.UI_URI);
ok(tw && /Wann nehmen/.test(tw.description) && /Wann nicht/.test(tw.description), 'Beschreibung mit Wann nehmen und Wann nicht');
ok(!(await rpc('u-ohne', 'tools/list')).tools.some((t) => t.name === 'tagesplan'), 'Hub ohne tagesliste: kein tagesplan');
ok(!(await rpc('u-nv', 'tools/list')).tools.some((t) => t.name === 'tagesplan'), 'Hub nicht verknüpft (404): kein tagesplan');
const lb = lTp.find((t) => t.name === 'hub_loeschen_bestaetigen');
ok(lb && lb.annotations.destructiveHint === true && lb.inputSchema.properties.bestaetigung, 'hub_loeschen_bestaetigen destructive, Schema mit bestaetigung (Einmal-Token)');
ok(!lTp.find((t) => t.name === 'hub_loeschen').inputSchema.properties.bestaetigung, 'hub_loeschen (löscht nicht) ohne Token-Feld');
const rl = (await rpc('u-tp', 'resources/list')).resources;
ok(rl.some((r) => r.uri === TP.UI_URI && /mcp-app/.test(r.mimeType)), 'resources/list führt die Ansicht');

/* ── B · Ansicht ── */
console.log('B  Ansicht');
const rr = await rpc('u-tp', 'resources/read', { uri: TP.UI_URI });
const html = rr && rr.contents && rr.contents[0].text;
ok(typeof html === 'string' && html.length > 5000 && rr.contents[0].mimeType === 'text/html;profile=mcp-app', 'resources/read liefert die Ansicht (text/html;profile=mcp-app)');
ok(rr.contents[0]._meta.ui.csp.connectDomains.length === 0 && rr.contents[0]._meta.ui.csp.resourceDomains.length === 0, 'CSP ohne connectDomains und resourceDomains');
ok(!/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:|<img|fetch\(|XMLHttpRequest|https?:\/\//i.test(html), 'keine externen Quellen (Skript, Stylesheet, Schrift, Bild, fetch, Adresse)');
ok(!/anthropic|claude/i.test(html), 'kein Claude- oder Anthropic-Bezug in der Ansicht');
const sichtbar = (html.match(/'[^'\n]*'/g) || []).concat(html.replace(/<script[\s\S]*<\/script>|<style[\s\S]*<\/style>|<!--[\s\S]*?-->/g, '').match(/>[^<]+</g) || []);
ok(!sichtbar.some((s) => /–/.test(s)), 'Kundentext der Ansicht ohne Gedankenstrich');
ok(!html.replace(/<script[\s\S]*<\/script>|<style[\s\S]*<\/style>|<!--[\s\S]*?-->/g, '').match(/>[^<]*;[^<]*</), 'sichtbares HTML ohne Semikolon');
ok(!/data-schliessen|klick.*daneben/.test(html) && /data-zu/.test(html) && /Escape/.test(html), 'Fenster schließen nur mit ×, Abbrechen oder Esc');

/* ── C · Aufbereitung ── */
console.log('C  Aufbereitung');
const r1 = await ruf('u-tp', 'tagesplan', { tag: HEUTE });
const e1 = sc(r1);
ok(e1 && e1.ok && e1.art === 'tagesplan' && e1.ist_heute === true, 'tagesplan ok, Tag heute');
ok(HUBLOG.length && HUBLOG[HUBLOG.length - 1].werkzeug === 'tagesliste' && HUBLOG[HUBLOG.length - 1].args.tag === HEUTE, 'ruft im Hub tagesliste mit tag');
ok(e1.termine.map((t) => t.id).join(',') === 't-204,t-201,t-202,t-203', 'Termine: ganztägig zuerst, dann nach Beginn');
const t1 = e1.termine.find((t) => t.id === 't-201'), t2 = e1.termine.find((t) => t.id === 't-202'), t3 = e1.termine.find((t) => t.id === 't-203');
ok(t1.ueberschneidung && t2.ueberschneidung && !t3.ueberschneidung && t1.ueberschneidet.indexOf(t2.nr) >= 0, 'Überschneidung 9:00 bis 10:00 mit 9:30 bis 10:15 markiert, 14:00 nicht');
ok(t1.zeit_text === '09:00 bis 10:00' && e1.termine[0].zeit_text === 'ganztägig', 'Zeit als Text, ganztägig');
const g = (id) => e1.aufgaben.find((a) => a.id === id).gruppe;
ok(g('a-101') === 'ueberfaellig' && g('a-102') === 'heute' && g('a-104') === 'morgen' && g('a-105') === 'spaeter' && g('a-106') === 'erledigt', 'Aufgaben: überfällig, heute, morgen, später, erledigt');
ok(e1.anzahl.termine_aktiv === 4 && e1.anzahl.aufgaben_offen === 5 && e1.anzahl.ueberfaellig === 1, 'Zählung 4 Termine, 5 offene Aufgaben, 1 überfällig');
ok(e1.so_sagen === 'Heute hast du 4 Termine und 5 Aufgaben, eine überfällig. Der erste Termin beginnt um 09:00 Uhr. Zwei Termine überschneiden sich.', 'so_sagen: ' + e1.so_sagen);
ok(!/[–;]/.test(e1.so_sagen) && !/[–;]/.test(e1.hinweis), 'so_sagen und Hinweis ohne – und ;');
const md = r1.content[0].text;
ok(/\| Nr \| Zeit \| Titel/.test(md) && /\| Nr \| Fällig \| Titel/.test(md) && /\| T2 \|/.test(md) && /\| A1 \|/.test(md), 'Text-Rückfall: Tabellen Termine und Aufgaben mit nr');
ok(JSON.parse(r1.content[1].text).art === 'tagesplan' && !r1.isError, 'JSON als zweiter Text, kein isError');
ok(Object.keys(e1.aktionen).length === 8 && e1.aktionen.loeschen_bestaetigen === 'hub_loeschen_bestaetigen' && e1.aktionen.termin_verschieben === 'hub_termin_verschieben', 'Aktionen nur aus der Hub-Liste (8, mit termin_verschieben)');
ok(e1.termine.find((t) => t.id === 't-201').verschiebbar === true && e1.termine.find((t) => t.id === 't-202').verschiebbar === false, 'verschiebbar nur für hub:true');
ok(TP.UI_URI === 'ui://dealpilot/tagesplan-v6160.html' && /hub_termin_verschieben/.test(tw.description), 'Ansicht v6160, Beschreibung nennt hub_termin_verschieben');
const eOhne = TP.aufbereiten({ tag: HEUTE, termine: [], aufgaben: [] }, { heute: HEUTE });
ok(eOhne.so_sagen === 'Heute hast du keine Termine und keine offenen Aufgaben.' && Object.keys(eOhne.aktionen).length === 0, 'leerer Tag: so_sagen und keine Knöpfe ohne Hub-Werkzeuge');
ok(TP.aufbereiten({ tag: P(1), termine: [{ nr: 'T1', titel: 'x', start: P(1) + 'T08:00' }], aufgaben: [] }, { heute: HEUTE }).so_sagen.indexOf('Morgen hast du einen Termin') === 0, 'so_sagen für morgen, ein Termin');
const falsch = await ruf('u-tp', 'tagesplan', { tag: '04.12.2026' });
ok(falsch.isError && !HUBLOG.some((h) => h.args && h.args.tag === '04.12.2026'), 'falsches Datumsformat: abgewiesen, Hub nicht gerufen');

/* ── D · Pseudonymisierung ── */
console.log('D  Pseudonymisierung');
const ganz = JSON.stringify(r1);
ok(KLAR.every((k) => ganz.indexOf(k) < 0), 'Klarnamen weder im Text noch im structuredContent');
const a102 = e1.aufgaben.find((a) => a.id === 'a-102');
ok(/\[Name \d+\]/.test(a102.titel) && /\[Name \d+\]/.test(e1.termine.find((t) => t.id === 't-202').titel), 'Namen in Titeln als Platzhalter: ' + a102.titel);
const rA = await ruf('u-tp', 'hub_aufgabe_aendern', { nr: a102.nr, titel: a102.titel.replace('Rückruf', 'Zweiter Rückruf') });
const lA = HUBLOG[HUBLOG.length - 1];
ok(!rA.isError && lA.werkzeug === 'aufgabe_aendern' && lA.args.titel === 'Zweiter Rückruf Herr Erik Beispiel wegen Besichtigung' && lA.ids[0] === 'a-102', 'Aktion mit Platzhalter: Hub bekommt den Klartext (Rücktausch), richtige id');
ok(sc(rA) && JSON.stringify(rA).indexOf('Erik Beispiel') < 0 && /\[Name \d+\]/.test(sc(rA).aufgabe.titel), 'Antwort des Hubs: structuredContent mitgenommen und pseudonymisiert');
const fremd = await ruf('u-tp', 'hub_aufgabe_aendern', { nr: a102.nr, titel: 'Anruf [Name 99]' });
ok(fremd.isError && HUBLOG[HUBLOG.length - 1] === lA, 'unbekannter Platzhalter: abgewiesen, Hub nicht gerufen');
const andereVerb = await ruf('u-tp', 'hub_aufgabe_aendern', { nr: a102.nr, titel: a102.titel }, 77);
ok(andereVerb.isError, 'Platzhalter gilt nur für die eigene Verbindung (Zuordnung je Zugang)');

/* ── E · ohne Hub ── */
console.log('E  ohne Verknüpfung');
const rNv = await ruf('u-nv', 'tagesplan', {});
ok(sc(rNv) && sc(rNv).ok === false && sc(rNv).grund === 'nicht_verknuepft' && /integration_einrichten/.test(sc(rNv).hinweis) && sc(rNv).naechster_schritt.werkzeug === 'integration_einrichten', 'nicht verknüpft: Hinweis auf integration_einrichten');
const rOh = await ruf('u-ohne', 'tagesplan', {});
ok(sc(rOh) && sc(rOh).grund === 'ohne_werkzeug' && /keine Tagesliste/.test(sc(rOh).hinweis), 'Hub ohne tagesliste: Hinweis');
const gemerkt = process.env.HUB_MCP_SECRET; delete process.env.HUB_MCP_SECRET;
const rAus = await ruf('u-tp', 'tagesplan', {});
ok(sc(rAus) && sc(rAus).grund === 'aus' && /integration_einrichten/.test(sc(rAus).hinweis) && !(await rpc('u-tp', 'tools/list')).tools.some((t) => t.name === 'tagesplan'), 'ohne HUB_MCP_SECRET: kein tagesplan in der Liste, Aufruf mit Hinweis');
process.env.HUB_MCP_SECRET = gemerkt;
ok([rNv, rOh, rAus].every((r) => !/[–;]/.test(sc(r).hinweis)), 'Hinweise ohne – und ;');

/* ── F · Löschen zweistufig ── */
console.log('F  Löschen zweistufig');
const e2 = sc(await ruf('u-tp', 'tagesplan', { tag: HEUTE }));
const a105 = e2.aufgaben.find((a) => a.id === 'a-105');
const rL = await ruf('u-tp', 'hub_loeschen', { aufgaben: [a105.nr] });
const L = sc(rL) && sc(rL).loeschen;
ok(L && /^del:/.test(L.id) && BESTAND.aufgaben.some((a) => a.id === 'a-105'), 'hub_loeschen: Löschanfrage mit id, nichts gelöscht');
const vorB = HUBLOG.length;
const rB1 = await ruf('u-tp', 'hub_loeschen_bestaetigen', { id: L.id, bestaetigt: true });
ok(sc(rB1) && sc(rB1).bestaetigung_noetig && sc(rB1).naechster_aufruf && HUBLOG.length === vorB && BESTAND.aufgaben.some((a) => a.id === 'a-105'), 'hub_loeschen_bestaetigen ohne Token: Rückfrage von DealPilot, Hub nicht gerufen');
const na = sc(rB1).naechster_aufruf;
const rB2 = await ruf('u-tp', na.name, Object.assign({}, na.arguments, { id: 'del:anders' }));
ok(sc(rB2) && sc(rB2).bestaetigung_noetig && sc(rB2).grund === 'argumente_geaendert' && HUBLOG.length === vorB, 'geänderte Argumente: nicht ausgeführt (Token verbraucht)');
const rB2b = await ruf('u-tp', 'hub_loeschen_bestaetigen', { id: L.id, bestaetigt: true });
const na2 = sc(rB2b).naechster_aufruf;
const rB3 = await ruf('u-tp', na2.name, na2.arguments, 77);
ok(sc(rB3) && sc(rB3).bestaetigung_noetig && sc(rB3).grund === 'anderer_kanal' && HUBLOG.length === vorB, 'Token einer anderen Verbindung: nicht ausgeführt');
const rB4a = await ruf('u-tp', 'hub_loeschen_bestaetigen', { id: L.id, bestaetigt: true });
const na3 = sc(rB4a).naechster_aufruf;
const rB4 = await ruf('u-tp', na3.name, na3.arguments);
ok(!rB4.isError && HUBLOG[HUBLOG.length - 1].werkzeug === 'loeschen_bestaetigen' && !BESTAND.aufgaben.some((a) => a.id === 'a-105'), 'mit Einmal-Token: Hub löscht genau a-105');
const rB5 = await ruf('u-tp', na3.name, na3.arguments);
ok(sc(rB5) && sc(rB5).bestaetigung_noetig && HUBLOG[HUBLOG.length - 1].werkzeug === 'loeschen_bestaetigen' && HUBLOG.filter((h) => h.werkzeug === 'loeschen_bestaetigen').length === 1, 'denselben naechster_aufruf zweimal: zweites Mal nicht ausgeführt');
ok(!/[–;]/.test(sc(rB1).frage), 'Rückfrage ohne – und ;');
/* Gegenprobe: ohne destructiveHint (Hub u-alt) wirkt das Tor nicht, der Hub führt beim ersten Aufruf aus */
await ruf('u-alt', 'tagesplan', { tag: HEUTE });
const Lalt = sc(await ruf('u-alt', 'hub_loeschen', { aufgaben: ['A1'] })).loeschen;
const vorAlt = HUBLOG.length;
await ruf('u-alt', 'hub_loeschen_bestaetigen', { id: Lalt.id, bestaetigt: true });
ok(HUBLOG.length === vorAlt + 1 && HUBLOG[HUBLOG.length - 1].werkzeug === 'loeschen_bestaetigen', 'Gegenprobe: ohne destructiveHint führt der erste Aufruf aus (das Tor ist es, das oben hält)');
BESTAND = neuerBestand();

/* Gegenprobe nr: nach einer anderen Liste trifft die alte nr einen anderen Eintrag */
const e3 = sc(await ruf('u-tp', 'tagesplan', { tag: HEUTE }));
const alteNr = e3.aufgaben.find((a) => a.id === 'a-103').nr;
await ruf('u-tp', 'hub_aufgaben', {});
const rStale = await ruf('u-tp', 'hub_aufgabe_erledigt', { nr: alteNr, erledigt: true });
ok(rStale.isError || (HUBLOG[HUBLOG.length - 1].ids || [])[0] !== 'a-103', 'Gegenprobe: veraltete nr ' + alteNr + ' nach hub_aufgaben trifft NICHT a-103 (deshalb lädt die Ansicht vor jeder Aktion neu)');
BESTAND = neuerBestand();

/* ── H · Termin verschieben (v6160) ── */
console.log('H  Termin verschieben');
{
  const e = sc(await ruf('u-tp', 'tagesplan', { tag: HEUTE }));
  const t202 = e.termine.find((t) => t.id === 't-202'), t203 = e.termine.find((t) => t.id === 't-203');
  const vor = JSON.stringify(BESTAND.termine);
  const rF = await ruf('u-tp', 'hub_termin_verschieben', { nr: t202.nr, start: HEUTE + 'T16:00' });
  ok(rF.isError && JSON.stringify(BESTAND.termine) === vor, 'hub:false: Hub weist ab, nichts verschoben');
  const rK = await ruf('u-tp', 'hub_termin_verschieben', { nr: t203.nr, start: HEUTE + 'T09:15', ende: HEUTE + 'T09:45' });
  const k = sc(rK);
  ok(!rK.isError && k && Array.isArray(k.konflikte) && k.konflikte.length === 2 && JSON.stringify(BESTAND.termine) === vor, 'Überschneidung: konflikte (2), nichts verschoben');
  ok(JSON.stringify(rK).indexOf('Paula Muster') < 0 && k.konflikte.some((x) => /\[Name \d+\]/.test(x.titel)), 'Konflikt-Titel pseudonymisiert');
  const rT = await ruf('u-tp', 'hub_termin_verschieben', { nr: t203.nr, start: HEUTE + 'T09:15', ende: HEUTE + 'T09:45', trotzdem: true });
  const neu = BESTAND.termine.find((t) => t.id === 't-203');
  ok(!rT.isError && sc(rT).termin && neu.start === HEUTE + 'T09:15' && neu.ende === HEUTE + 'T09:45', 'trotzdem true: verschoben auf 09:15 bis 09:45');
  const rO = await ruf('u-tp', 'hub_termin_verschieben', { nr: e.termine.find((t) => t.id === 't-201').nr, start: P(1) + 'T11:00' });
  ok(!rO.isError && BESTAND.termine.find((t) => t.id === 't-201').start === P(1) + 'T11:00' && BESTAND.termine.find((t) => t.id === 't-201').ende === P(1) + 'T12:00', 'ohne Überschneidung: sofort verschoben, Dauer bleibt ohne ende');
  ok(!/hub_termin_verschieben/.test(JSON.stringify(require(B('services/mcpHub.js')).TOR_IMMER)), 'termin_verschieben ohne Einmal-Token (nicht destruktiv)');
  BESTAND = neuerBestand();
}

/* ── G · Ansicht im Browser ── */
async function browserTeil() {
  console.log('G  Ansicht im echten Chrome (nachgebauter Host)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium']
    .find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const HOST = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#e8e4da}iframe{display:block;width:100%;border:0;height:600px}</style></head><body>
<iframe id="f" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__aufrufe=[];window.__chat=[];window.__thema=new URLSearchParams(location.search).get('thema')||'light';
window.addEventListener('message',async(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostContext:{theme:window.__thema}});
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call'){if(window.__ohneWerkzeuge)return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,error:{code:-32601,message:'nicht erlaubt'}},'*');window.__aufrufe.push(m.params);const r=await fetch('/rpc',{method:'POST',body:JSON.stringify(m.params)}).then((x)=>x.json());return antw(r);}
if(m.method==='ui/message'){window.__chat.push(m.params);return antw({});}});
f.addEventListener('load',async()=>{const r=await fetch('/rpc',{method:'POST',body:JSON.stringify({name:'tagesplan',arguments:{tag:'${HEUTE}'}})}).then((x)=>x.json());
setTimeout(()=>f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*'),80);});
</script></body></html>`;
  const web = http.createServer((req, res) => {
    if (req.url.startsWith('/host.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HOST); }
    if (req.url === '/view.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(TP.uiHtml()); }
    if (req.url === '/rpc') {
      let b = ''; req.on('data', (c) => { b += c; }); req.on('end', async () => {
        const p = JSON.parse(b); const r = await ruf('u-tp', p.name, p.arguments);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r));
      }); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {};
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const js = async (ausdruck) => { const r = await cdp('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const V = "document.getElementById('f').contentDocument";
  const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
  async function bis(fn, ms) { for (let i = 0; i < (ms || 8000) / 100; i++) { if (await fn()) return true; await schlaf(100); } return false; }
  const klick = (sel) => js(`(()=>{const e=${V}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
  const setze = (sel, w) => js(`(()=>{const e=${V}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.value=${JSON.stringify(w)};return true})()`);
  const aufrufe = () => js('JSON.stringify(window.__aufrufe)').then((x) => JSON.parse(x || '[]'));
  const meldungText = () => js(`(${V}.getElementById('meldung')||{}).textContent||''`);
  async function laden(breite, thema) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 500 });
    await cdp('Page.navigate', { url: basis + '/host.html' + (thema ? '?thema=' + thema : '') });
    return bis(() => js(`(()=>{try{return !!${V}.querySelector('.termin')}catch(e){return false}})()`));
  }
  async function bild(datei, breite) {
    await schlaf(250);
    const h = await js("Math.ceil(document.documentElement.scrollHeight)");
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.max(400, h), deviceScaleFactor: 1, mobile: breite < 500 });
    await schlaf(150);
    const r = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(datei, Buffer.from(r.result.data, 'base64'));
    return fs.statSync(datei).size;
  }
  /* jede Aktion: erst tagesplan, dann genau EIN hub_-Werkzeug mit der nr aus dieser Liste, danach wieder tagesplan */
  async function aktionPruefen(text, start, werkzeug, id) {
    await bis(async () => { const a = await aufrufe(); return a.length >= start + 3 && a[a.length - 1].name === 'tagesplan'; });
    const a = (await aufrufe()).slice(start);
    const h = HUBLOG.filter((x) => x.werkzeug === werkzeug).pop();
    const vorher = a[0] && a[0].name === 'tagesplan';
    const mitte = a.find((x) => x.name === 'hub_' + werkzeug);
    ok(vorher && mitte && a[a.length - 1].name === 'tagesplan' && h && h.ids && h.ids[0] === id && String(mitte.arguments.nr) === String(h.args.nr),
      text + ': tagesplan → hub_' + werkzeug + ' {nr ' + (mitte && mitte.arguments.nr) + '} → tagesplan, Hub trifft ' + id);
    return mitte ? mitte.arguments : null;
  }
  const ordner = path.join(WURZEL, 'Dateien', 'MCP', 'v6160');
  fs.mkdirSync(ordner, { recursive: true });
  try {
    ok(await laden(1280), 'Ansicht lädt im nachgebauten Host (ui/initialize, tool-result)');
    const termine = await js(`${V}.querySelectorAll('.termin').length`), aufg = await js(`${V}.querySelectorAll('.aufgabe').length`);
    ok(termine === 4 && aufg === 6, 'Ansicht zeigt 4 Termine und 6 Aufgaben (' + termine + ', ' + aufg + ')');
    ok(await js(`${V}.querySelectorAll('.badge.ueber').length`) === 2, 'Überschneidung an beiden Terminen markiert');
    ok(await js(`!/Erik Beispiel|Paula Muster/.test(${V}.body.textContent) && /\\[Name \\d+\\]/.test(${V}.body.textContent)`), 'Ansicht zeigt Platzhalter, keine Klarnamen');
    for (const b of [1280, 800, 600, 390]) { if (b !== 1280) await laden(b); ok((await bild(path.join(ordner, 'tagesplan-' + b + '.png'), b)) > 20000, 'Bild ' + b + ' px'); }
    await laden(390, 'dark'); ok((await bild(path.join(ordner, 'tagesplan-390-dunkel.png'), 390)) > 20000, 'Bild 390 px dunkel');
    await laden(1280);

    /* nr verschieben: eine andere Liste des Hubs, danach muss die Ansicht trotzdem a-103 treffen */
    await ruf('u-tp', 'hub_aufgaben', {});
    let s = (await aufrufe()).length;
    ok(await klick('[data-id="a-103"] [data-akt="a-haken"]'), 'Abhaken geklickt (nach hub_aufgaben, nr verschoben)');
    await aktionPruefen('Abhaken', s, 'aufgabe_erledigt', 'a-103');
    ok(BESTAND.aufgaben.find((a) => a.id === 'a-103').status === 'erledigt' && await bis(() => js(`!!${V}.querySelector('details.erledigt [data-id="a-103"]')`)), 'a-103 erledigt und nach dem Neuladen unter „Erledigt“');

    s = (await aufrufe()).length;
    await klick('[data-id="a-101"] [data-akt="a-verschieben"]');
    ok(await bis(() => js(`${V}.getElementById('fenster').classList.contains('auf') && !!${V}.getElementById('f-faellig')`)), 'Verschieben öffnet das Fenster mit Datum und Grund');
    await setze('#f-faellig', P(3)); await setze('#f-grund', 'Interessent im Urlaub');
    await klick('#dlgform button[type=submit]');
    const va = await aktionPruefen('Verschieben', s, 'aufgabe_verschieben', 'a-101');
    ok(va && va.faellig === P(3) && va.grund === 'Interessent im Urlaub', 'Verschieben mit Datum und Grund');

    s = (await aufrufe()).length;
    await klick('[data-id="t-201"] [data-akt="t-nicht"]');
    await bis(() => js(`!!${V}.getElementById('f-grund')`));
    await setze('#f-grund', 'Käufer abgesagt'); await klick('#dlgform button[type=submit]');
    const ta = await aktionPruefen('Termin nicht stattgefunden', s, 'termin_status', 't-201');
    ok(ta && ta.status === 'nicht' && ta.grund === 'Käufer abgesagt', 'Terminstatus nicht mit Grund');
    ok(await bis(() => js(`${V}.querySelectorAll('.badge.ueber').length===0`)), 'abgesagter Termin zählt nicht mehr als Überschneidung');

    s = (await aufrufe()).length;
    await klick('[data-id="t-203"] [data-akt="t-notiz"]');
    await bis(() => js(`!!${V}.getElementById('f-text')`));
    await setze('#f-text', 'Personalausweis mitnehmen'); await klick('#dlgform button[type=submit]');
    const tn = await aktionPruefen('Terminnotiz', s, 'termin_notiz', 't-203');
    ok(tn && tn.text === 'Personalausweis mitnehmen', 'Notiz am Termin');

    /* v6160 · Verschieben nur an hub:true, hub:false vermerkt nur */
    ok(await js(`!!${V}.querySelector('[data-id="t-203"] [data-akt="t-zeit"]') && !${V}.querySelector('[data-id="t-202"] [data-akt="t-zeit"]') && /Verschoben vermerken/.test(${V}.querySelector('[data-id="t-202"]').textContent)`),
      'Ansicht: „Verschieben“ nur am Hub-Termin, am fremden Termin „Verschoben vermerken“');
    s = (await aufrufe()).length;
    await klick('[data-id="t-203"] [data-akt="t-zeit"]');
    ok(await bis(() => js(`!!${V}.getElementById('f-von') && ${V}.getElementById('f-von').value==='14:00' && ${V}.getElementById('f-bis').value==='15:30'`)), 'Verschieben öffnet Datum, Beginn 14:00, Ende 15:30');
    await setze('#f-datum', HEUTE); await setze('#f-von', '09:30'); await setze('#f-bis', '10:00'); await setze('#f-grund', 'Notar verlegt');
    await klick('#dlgform button[type=submit]');
    ok(await bis(() => js(`/überschneidet sich/.test(${V}.getElementById('dlg').textContent)`)), 'Überschneidung: Rückfrage in der Ansicht');
    let av = (await aufrufe()).slice(s);
    const dlgText = await js(`${V}.getElementById('dlg').textContent`);
    ok(av.map((x) => x.name).join(',') === 'tagesplan,hub_termin_verschieben' && !av[1].arguments.trotzdem && av[1].arguments.start === HEUTE + 'T09:30' && av[1].arguments.ende === HEUTE + 'T10:00' && av[1].arguments.grund === 'Notar verlegt'
      && BESTAND.termine.find((t) => t.id === 't-203').start === HEUTE + 'T14:00', 'bis zur Rückfrage: tagesplan, hub_termin_verschieben ohne trotzdem, nichts verschoben');
    ok(/\[Name \d+\]/.test(dlgText) && !/Paula Muster/.test(dlgText) && /Trotzdem verschieben/.test(dlgText), 'Rückfrage nennt den Konflikt pseudonymisiert und bietet „Trotzdem verschieben“');
    await klick('#dlgform button[type=submit]');
    await bis(async () => { const a = await aufrufe(); return a.length >= s + 5 && a[a.length - 1].name === 'tagesplan'; });
    av = (await aufrufe()).slice(s);
    ok(av.map((x) => x.name).join(',') === 'tagesplan,hub_termin_verschieben,tagesplan,hub_termin_verschieben,tagesplan' && av[3].arguments.trotzdem === true
      && BESTAND.termine.find((t) => t.id === 't-203').start === HEUTE + 'T09:30' && /verschoben auf/.test(await meldungText()), 'Trotzdem: frisch, hub_termin_verschieben trotzdem true, neu laden, verschoben');
    ok(HUBLOG.filter((h) => h.werkzeug === 'termin_verschieben').pop().ids[0] === 't-203', 'Hub trifft t-203');
    s = (await aufrufe()).length;
    await klick('[data-id="t-202"] [data-akt="t-verschoben"]');
    await bis(() => js(`!!${V}.getElementById('f-grund')`));
    ok(/als verschoben vermerken/.test(await js(`${V}.getElementById('dlg').textContent`)), 'hub:false: Fenster „Termin als verschoben vermerken“');
    await setze('#f-grund', 'Rückruf später'); await klick('#dlgform button[type=submit]');
    const tv = await aktionPruefen('Verschoben vermerken', s, 'termin_status', 't-202');
    ok(tv && tv.status === 'verschoben', 'hub:false: hub_termin_status verschoben');

    s = (await aufrufe()).length;
    await klick('[data-id="a-102"] [data-akt="a-aendern"]');
    await bis(() => js(`!!${V}.getElementById('f-titel')`));
    const titelAlt = await js(`${V}.getElementById('f-titel').value`);
    await setze('#f-titel', titelAlt + ' (dringend)'); await klick('#dlgform button[type=submit]');
    const aa = await aktionPruefen('Ändern', s, 'aufgabe_aendern', 'a-102');
    ok(aa && /\[Name \d+\]/.test(aa.titel) && !aa.faellig && BESTAND.aufgaben.find((a) => a.id === 'a-102').titel === 'Rückruf Herr Erik Beispiel wegen Besichtigung (dringend)',
      'Ändern: Ansicht sendet den Platzhalter, Hub speichert den Klartext, nur geänderte Felder');

    /* Ziehen auf „Morgen“ öffnet Verschieben mit dem Datum von morgen */
    await js(`(()=>{const d=${V};const a=d.querySelector('[data-id="a-104"]'),z=d.querySelector('[data-zone="heute"]');const dt=new DataTransfer();
      a.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));z.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
      z.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));return true})()`);
    ok(await bis(() => js(`(${V}.getElementById('f-faellig')||{}).value===${JSON.stringify(HEUTE)}`)), 'Ziehen auf „Heute“ öffnet Verschieben mit dem heutigen Datum');
    await js(`${V}.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    ok(await bis(() => js(`!${V}.getElementById('fenster').classList.contains('auf')`)), 'Esc schließt das Fenster, nichts gesendet');
    await js(`${V}.getElementById('fenster').click()`);

    /* Löschen: Rückfrage in der Ansicht, Abbrechen löscht nicht, Ja löscht über Hub-Bestätigung und Einmal-Token */
    s = (await aufrufe()).length;
    await klick('[data-id="a-104"] [data-akt="a-loeschen"]');
    ok(await bis(() => js(`/löschen\\?/.test(${V}.getElementById('dlg').textContent)`)), 'Löschen: Rückfrage in der Ansicht');
    let a2 = (await aufrufe()).slice(s);
    ok(a2.map((x) => x.name).join(',') === 'tagesplan,hub_loeschen' && BESTAND.aufgaben.some((x) => x.id === 'a-104'), 'bis zur Rückfrage: tagesplan, hub_loeschen, nichts gelöscht');
    await klick('#dlg [data-zu]');
    await schlaf(300);
    ok((await aufrufe()).length === s + 2 && BESTAND.aufgaben.some((x) => x.id === 'a-104'), 'Abbrechen: kein weiterer Aufruf, nichts gelöscht');
    s = (await aufrufe()).length;
    await klick('[data-id="a-104"] [data-akt="a-loeschen"]');
    await bis(() => js(`/löschen\\?/.test(${V}.getElementById('dlg').textContent)`));
    await klick('#dlgform button[type=submit]');
    await bis(async () => { const a = await aufrufe(); return a.length >= s + 5 && a[a.length - 1].name === 'tagesplan'; });
    a2 = (await aufrufe()).slice(s);
    const zweites = a2.filter((x) => x.name === 'hub_loeschen_bestaetigen');
    ok(a2.map((x) => x.name).join(',') === 'tagesplan,hub_loeschen,hub_loeschen_bestaetigen,hub_loeschen_bestaetigen,tagesplan' && zweites.length === 2 && !zweites[0].arguments.bestaetigung && /^dpb[a-z]{40}$/.test(zweites[1].arguments.bestaetigung || ''),
      'Ja: hub_loeschen_bestaetigen, Rückfrage von DealPilot, naechster_aufruf mit Einmal-Token, neu laden');
    ok(!BESTAND.aufgaben.some((x) => x.id === 'a-104') && await bis(() => js(`!${V}.querySelector('[data-id="a-104"]')`)) && /Gelöscht/.test(await meldungText()), 'a-104 gelöscht, Ansicht neu geladen, Meldung „Gelöscht.“');
    ok(BESTAND.aufgaben.length === 5 && BESTAND.termine.length === 4, 'sonst nichts gelöscht');

    /* Datum vor und zurück */
    s = (await aufrufe()).length;
    await klick('[data-tag="1"]');
    await bis(async () => (await aufrufe()).length > s);
    const vor = (await aufrufe())[s];
    ok(vor && vor.name === 'tagesplan' && vor.arguments.tag === P(1) && await bis(() => js(`${V}.querySelector('h1').textContent.indexOf(${JSON.stringify(TP.tagText(P(1)))})>=0`)), 'Folgetag: tagesplan mit tag ' + P(1));

    /* Ohne Werkzeugaufruf (Host lehnt ab): die Ansicht schickt die Bitte in den Chat */
    await laden(800);
    await js('window.__ohneWerkzeuge=true');
    const vorChat = HUBLOG.length;
    await klick('[data-id="a-102"] [data-akt="a-haken"]');
    ok(await bis(() => js('window.__chat.length>0')) && HUBLOG.length === vorChat && /Chat/.test(await meldungText()), 'Host ohne tools/call: Bitte geht als ui/message in den Chat, Hub nicht gerufen');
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
