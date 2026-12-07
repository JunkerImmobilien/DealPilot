/* tools/mcp-objekte-pruefen.mjs — v6390 · Logo und DealPilot-Kopf in allen Ansichten, Objekte, Rangliste und Portfolio als Ansicht.

   Marcel 07.12.2026: „Das Icon passt nicht. Du kannst da ein DealPilot-Logo ja auch einsetzen.“ und „‚Welche Objekte habe ich in
   Musterstadt?‘ dann als Karten oder so.“ Geprüft wird ohne DB und ohne Server, mit erfundenen Daten:
      A  Stil: services/mcp/ansichtStil.js steckt in JEDER Ansicht (resources/read aller ui://-Adressen), genau einmal, ohne fremde
         Adresse, ohne Fremdmarke, ohne Gedankenstrich; Symbol als data:-SVG; Marke in jeder Ansicht vorhanden; Logo in initialize
      B  objekte_liste: Suchwort und Status (agentWerkzeuge), ohne Argumente unverändert, Text für Clients ohne Ansicht = JSON wie
         bisher, structuredContent mit art und Stufen aus score-tiers, Fotos nur in _meta und nur in Grenzen, Ansicht verknüpft
      C  objekte_rangliste und portfolio_lesen mit derselben Ansicht
      D  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): Karten, Raster, Rangliste, Portfolio hell und dunkel bei
         720 und 390 px, keine CSP-Sperre, kein Skriptfehler, kein waagrechter Überlauf, Kopf mit Logo und Wortmarke. Gegenproben.
   Aufruf: node tools/mcp-objekte-pruefen.mjs [--ohne-browser] [--beispiele=<ordner>]     RC=0 sauber
   --beispiele schreibt die structuredContent-Beispiele (für Bildschirmfotos), nichts davon wird committet. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* ── erfundene Daten ── */
const U = 'u-obj';
const uuid = (i) => '0000000' + i.toString(16).padStart(1, '0') + '-1111-4222-8333-' + String(444400000000 + i);
function png(w, h, f) {   /* kleines Vorschaubild: Himmel, Haus, Dach */
  const roh = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { roh[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const c = f(x, y); roh.set(c, y * (w * 3 + 1) + 1 + x * 3); } }
  const ch = (typ, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const t = Buffer.from(typ); const c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(Buffer.concat([t, d])) >>> 0); return Buffer.concat([l, t, d, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(roh)), ch('IEND', Buffer.alloc(0))]).toString('base64');
}
const HAUS = (farbe) => png(96, 54, (x, y) => (y > 46 ? [120, 140, 90] : (x > 22 && x < 74 && y > 22 ? farbe : (y > 8 && y <= 22 && Math.abs(x - 48) < (y - 8) * 2 + 4 ? [120, 70, 55] : [150, 185, 220]))));
const ORTE = [['Musterweg', '7', '12345', 'Musterstadt'], ['Am Markt', '3', '12345', 'Musterstadt'], ['Lindenallee', '21', '12347', 'Musterstadt-Süd'],
  ['Beispielstraße', '9', '33602', 'Beispielstadt'], ['Hafenstr.', '14', '28195', 'Seestadt'], ['Bergweg', '2', '79098', 'Bergheim'],
  ['Gartenstraße', '40', '04109', 'Elbstadt'], ['Ringstr.', '5', '50667', 'Domstadt'], ['Feldweg', '11', '32052', 'Herford'],
  ['Kirchplatz', '1', '48143', 'Münsterland'], ['Talstraße', '8', '70173', 'Talheim'], ['Uferweg', '6', '01067', 'Flussstadt']];
const ARTEN = ['MFH', 'ETW', 'EFH', 'ETW', 'MFH', 'ZFH', 'ETW', 'MFH', 'EFH', 'ETW', 'MFH', 'WGH'];
const OBJ = ORTE.map((o, i) => ({ id: uuid(i + 1), seq_no: '2026-' + String(101 + i).padStart(3, '0'), created_at: '2026-0' + (1 + (i % 9)) + '-1' + (i % 9) + 'T10:00:00Z',
  updated_at: '2026-12-0' + (1 + (i % 7)) + 'T10:00:00Z',
  data: { str: o[0], hnr: o[1], plz: o[2], ort: o[3], objart: ARTEN[i], kp: String((180 + i * 47) * 1000).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), wfl: String(55 + i * 23),
    baujahr: 1958 + i * 5, _deal_won: i % 3 === 0 ? true : undefined, _deal_lost: i === 7 ? true : undefined,
    _dealpilot_score: i === 5 ? undefined : 30 + (i * 13) % 65, _ds2_score: i === 5 ? undefined : 28 + (i * 17) % 70, _ds2_computed: i !== 5,
    _thumb: i < 3 ? HAUS(i === 0 ? [235, 225, 205] : i === 1 ? [205, 160, 120] : [245, 245, 240]) : (i === 4 ? 'data:image/jpeg;base64,' + 'A'.repeat(90 * 1024) : undefined) } }));
const SPIEGEL = { art: 'portfolio', stand: '2026-12-07', anzahl_objekte: 4, objekte_im_payload: 4,
  vermoegensbilanz: { gesamtinvestition_eur: 1985000, kaufpreissumme_eur: 1810000, eigenkapital_eingesetzt_eur: 395000, darlehen_aufgenommen_eur: 1590000, restschuld_heute_eur: 1402500,
    verbindlichkeiten_eur: 1402500, tilgung_eur_jahr: 31800, zins_eur_jahr: 52400, kapitaldienst_eur_jahr: 84200, miete_kalt_eur_jahr: 118800, miete_kalt_eur_monat: 9900,
    cashflow_nach_steuer_eur_jahr: 9650, cashflow_vor_steuer_eur_jahr: 6100, bruttomietrendite_prozent: 6.56, nettomietrendite_prozent: 4.91, dscr_portfolio: 1.24 },
  portfolio_score: 72,
  projektion: [{ jahr: 1, restschuld_eur: 1370700, objektwert_eur: 2010000, eigenkapital_eur: 639300 }, { jahr: 5, restschuld_eur: 1235000, objektwert_eur: 2180000, eigenkapital_eur: 945000 },
    { jahr: 10, restschuld_eur: 1040000, objektwert_eur: 2410000, eigenkapital_eur: 1370000 }],
  objekte: [0, 3, 6, 9].map((i, k) => ({ id: OBJ[i].id, nr: k + 1, name: OBJ[i].data.str + ' ' + OBJ[i].data.hnr, ort: OBJ[i].data.ort, objektart: OBJ[i].data.objart,
    wohnflaeche_qm: Number(OBJ[i].data.wfl), kaufpreis_eur: 300000 + k * 90000, cashflow_nach_steuer_eur_jahr: [4200, -1800, 3900, 3350][k], cashflow_vor_steuer_eur_jahr: [3100, -2400, 2900, 2500][k],
    bruttomietrendite_prozent: [7.1, 5.2, 6.4, 6.9][k], dscr: [1.35, 0.94, 1.22, 1.28][k], investor_deal_score: [81, 44, 66, 73][k], dealpilot_score: [77, 48, 61, 70][k] })) };

/* ── Stubs: DB-Pool nach SQL, fremde Pakete leer ── */
const POOL = { _q: async (sql, p) => {
  const s = String(sql);
  if (/portfolio_spiegel/.test(s)) return { rows: POOL.spiegel ? [{ payload: POOL.spiegel, erfasst_am: new Date(Date.now() - 3600 * 1000).toISOString() }] : [] };
  if (/count\(\*\)/i.test(s) && /updated_at >/.test(s)) return { rows: [{ n: 0 }] };
  if (/count\(\*\)/i.test(s) && /FROM objects/i.test(s)) return { rows: [{ n: OBJ.length }] };
  if (/_thumb/.test(s)) { POOL.fotoAbfragen++; const ids = (p && p[1]) || []; return { rows: OBJ.filter((o) => ids.indexOf(o.id) >= 0).map((o) => ({ id: o.id, t: o.data._thumb || null })) }; }
  if (/_dealpilot_score/.test(s)) return { rows: OBJ.map((o) => ({ id: o.id, score: o.data._dealpilot_score == null ? null : o.data._dealpilot_score, ids_score: o.data._ds2_score == null ? null : o.data._ds2_score, ids_ok: !!o.data._ds2_computed })) };
  if (/FROM objects/i.test(s) && /data->>'str'/.test(s)) return { rows: OBJ.map((o) => ({ str: o.data.str, hnr: o.data.hnr })) };
  if (/FROM objects/i.test(s)) return { rows: OBJ.slice().sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)) };
  return { rowCount: 0, rows: [] };
}, fotoAbfragen: 0, spiegel: SPIEGEL };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool' || req === '../../db/pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const RPC = require(B('services/mcpRpc.js'));
const OB = require(B('services/mcp/objekte.js'));
const STIL = require(B('services/mcp/ansichtStil.js'));
const AW = require(B('services/agentWerkzeuge.js'));
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: ALLE }));
const Z = () => ({ user_id: U, zugang_id: 61, role: 'user', zustand: {}, dokumente_lesen: false });
let rid = 0;
const BASIS = 'https://app.staging.dealpilot.immo';
const rpc = (method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, Z(), BASIS);
const ruf = async (name, args) => (await rpc('tools/call', { name, arguments: args || {} })).result;
function htmlFehler(h) {
  const f = [];
  if (/<script[^>]+src=/i.test(h)) f.push('externes Skript');
  if (/<link[^>]+href=/i.test(h)) f.push('externes Stylesheet');
  if (/@import|url\(\s*['"]?https?:/i.test(h)) f.push('externe Schrift oder Grafik');
  if (/https?:\/\/(?!www\.w3\.org)/i.test(h)) f.push('externe Adresse');
  if (/anthropic|claude[\w-]*\.(svg|png|jpe?g|webp)|logo[^"'<>]*claude/i.test(h)) f.push('Fremdmarke');   /* der Name im Text (z. B. „Mit Claude durchführen“) ist kein Logo */
  if (/–/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) f.push('Gedankenstrich im Text');
  return f;
}

/* ── A · Stil in jeder Ansicht ── */
console.log('A · Logo und Kopf in jeder Ansicht (services/mcp/ansichtStil.js)');
{
  /* v6400 · Marcel 07.12.2026: „Immer nur das DealPilot-Logo. Nicht diesen Pfeil.“ */
  const LOGO = path.join(WURZEL, 'design', 'logo', 'neu');
  ok(STIL.WORTMARKE_SVG === fs.readFileSync(path.join(LOGO, 'dealpilot-wortmarke.svg'), 'utf8') && STIL.RAHMEN_SVG === fs.readFileSync(path.join(LOGO, 'dealpilot-logo-rahmen.svg'), 'utf8'),
    'Logos in den Ansichten sind Byte für Byte design/logo/neu (Wortmarke und Rahmen-Logo)');
  ok([STIL.WORTMARKE_URI, STIL.RAHMEN_URI].every((u) => /^data:image\/svg\+xml;base64,/.test(u) && STIL.CSS.indexOf(u) >= 0) && !/SYMBOL|M50 13 L74\.5 83/.test(STIL.CSS + STIL.JS) && STIL.SYMBOL_URI === undefined,
    'Stil führt beide Logos als data:-URI, das Pfeil-Symbol nirgends');
  const pfeilFrei = (t) => !/dp-symbol|dp-pwa|M50 13 L74\.5 83/.test(t);
  ok(!pfeilFrei('<i style="background:url(/assets/dp-symbol.svg)">') && !pfeilFrei('<path d="M50 13 L74.5 83 L50 68.5 L25.5 83 Z"/>'), 'Gegenprobe: Pfeil (Datei oder Pfad) wird erkannt');
  ok(STIL.einbetten(STIL.einbetten('<html><head><style>a{}</style></head><body></body></html>')).split(STIL.MARKER).length === 2, 'einbetten doppelt = einmal (Marker genau einmal)');
  ok(STIL.einbetten('<html><head><style>.marke i{}</style></head></html>').indexOf(STIL.MARKER) < STIL.einbetten('<html><head><style>.marke i{}</style></head></html>').indexOf('.marke i{}'), 'gemeinsamer Stil steht VOR dem eigenen der Ansicht (html-Regeln gewinnen über Spezifität, nicht über Reihenfolge)');
  ok(!/–|;\s*$/.test(STIL.CSS.replace(/;/g, '')) && !/claude|anthropic/i.test(STIL.CSS + STIL.JS), 'CSS und Skript ohne Fremdmarke');
  const liste = (await rpc('resources/list')).result.resources.filter((r) => /^ui:\/\//.test(r.uri));
  ok(liste.length >= 11 && liste.some((r) => r.uri === OB.UI_URI), 'resources/list: ' + liste.length + ' Ansichten, darunter ' + OB.UI_URI);
  const ohne = [], schlecht = [], ohneMarke = [], mitPfeil = [];
  for (const r of liste) {
    const c = (await rpc('resources/read', { uri: r.uri })).result;
    const t = c && c.contents && c.contents[0] && c.contents[0].text || '';
    if (t.split(STIL.MARKER).length !== 2 || t.indexOf('id="dp-stil-js"') < 0) ohne.push(r.uri);
    const f = htmlFehler(t); if (f.length) schlecht.push(r.uri + ' ' + f.join(','));
    if (!/class="marke"|class=\\"marke\\"|class="brand"/.test(t)) ohneMarke.push(r.uri);
    if (!pfeilFrei(t)) mitPfeil.push(r.uri);
  }
  ok(!ohne.length, 'jede Ansicht trägt den gemeinsamen Stil genau einmal' + (ohne.length ? ': fehlt in ' + ohne.join(', ') : ''));
  ok(!schlecht.length, 'keine Ansicht mit fremder Adresse, Fremdmarke oder Gedankenstrich' + (schlecht.length ? ': ' + schlecht.join(' | ') : ''));
  ok(!ohneMarke.length, 'jede Ansicht führt eine Marke (.marke bzw. .brand)' + (ohneMarke.length ? ': fehlt in ' + ohneMarke.join(', ') : ''));
  ok(!mitPfeil.length, 'keine Ansicht trägt das Pfeil-Symbol' + (mitPfeil.length ? ': ' + mitPfeil.join(', ') : ''));
  const alt = (await rpc('resources/read', { uri: 'ui://dealpilot/objekte-v6300.html' })).result;
  ok(alt && alt.contents && alt.contents[0].uri === 'ui://dealpilot/objekte-v6300.html' && alt.contents[0].text.indexOf('DealPilot Objekte') >= 0, 'älterer Name der Objekte-Ansicht liefert die aktuelle Fassung (Alias)');
  const ini = (await rpc('initialize', { protocolVersion: '2025-11-25' })).result.serverInfo;
  ok(Array.isArray(ini.icons) && ini.icons.some((i) => i.mimeType === 'image/png' && /^https:\/\//.test(i.src)) && ini.icons.some((i) => i.mimeType === 'image/svg+xml' && /^https:\/\/.*\.svg$/.test(i.src) && i.sizes && i.sizes[0] === 'any')
    && ini.icons.every((i) => /\/assets\/dp-logo-quadrat/.test(i.src)), 'initialize: nur das DealPilot-Logo (dp-logo-quadrat PNG 192/512 und SVG, https auf dem eigenen Ursprung)');
  const favicon = path.join(WURZEL, 'frontend', 'favicon.ico'), svgDatei = path.join(WURZEL, 'frontend', 'assets', 'dp-logo-quadrat.svg');
  ok(fs.existsSync(favicon) && fs.readFileSync(favicon).readUInt16LE(2) === 1 && fs.readFileSync(favicon).equals(fs.readFileSync(path.join(WURZEL, 'frontend', 'landing', 'favicon.ico'))), 'favicon.ico für App und Landing liegt vor (ICO-Kopf, gleiche Datei)');
  const q = fs.existsSync(svgDatei) ? fs.readFileSync(svgDatei, 'utf8') : '';
  ok(q.indexOf(STIL.RAHMEN_SVG.replace(/^[\s\S]*?<\/title>/, '').replace(/<\/svg>\s*$/, '').trim()) > 0 && /fill="#050505" stroke="#C9A84C"/.test(q) && pfeilFrei(q), 'dp-logo-quadrat.svg: Rahmen-Logo mittig auf Obsidian mit Goldrand, kein Pfeil');
  ['dp-logo-quadrat-192.png', 'dp-logo-quadrat-512.png'].forEach((f) => { const b = fs.readFileSync(path.join(WURZEL, 'frontend', 'assets', f)); ok(b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(16) === Number(f.match(/\d+/)[0]) && b.readUInt32BE(20) === b.readUInt32BE(16), f + ': PNG, quadratisch'); });
  ok(!fs.existsSync(path.join(WURZEL, 'frontend', 'assets', 'dp-symbol.svg')), 'frontend/assets/dp-symbol.svg ist entfernt');
  const idx = fs.readFileSync(path.join(WURZEL, 'frontend', 'index.html'), 'utf8');
  ok(/<link rel="icon" href="\/favicon\.ico"/.test(idx) && /<link rel="icon" type="image\/svg\+xml" href="\/assets\/dp-logo-quadrat\.svg"/.test(idx) && idx.indexOf('dp-symbol') < 0, 'index.html der App nennt favicon.ico und das Logo als SVG, kein dp-symbol');
  const verb = fs.readFileSync(path.join(WURZEL, 'frontend', 'mcp-verbinden.html'), 'utf8'), apps = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'mcp-apps.js'), 'utf8'), srv = fs.readFileSync(path.join(WURZEL, 'backend', 'src', 'routes', 'mcpServer.js'), 'utf8');
  ok(pfeilFrei(verb) && /dealpilot-logo-rahmen\.png/.test(verb) && pfeilFrei(apps) && /dealpilot-wortmarke\.svg/.test(apps) && !/dp-pwa|dp-symbol/.test(srv) && /dealpilot-logo-rahmen\.png/.test(srv),
    'Verbinden-Seite, Fenster in der App und Fehlerseite des OAuth-Servers zeigen das DealPilot-Logo, keinen Pfeil');
}

/* ── B · objekte_liste ── */
console.log('B · objekte_liste mit Ansicht, Suchwort und Status');
const tl = (await rpc('tools/list')).result.tools;
const T = (nm) => tl.find((t) => t.name === nm);
ok(['objekte_liste', 'objekte_rangliste', 'portfolio_lesen'].every((nm) => T(nm) && T(nm)._meta && T(nm)._meta.ui.resourceUri === OB.UI_URI && T(nm)._meta['openai/outputTemplate'] === OB.UI_URI), 'tools/list: objekte_liste, objekte_rangliste, portfolio_lesen zeigen auf die Ansicht');
ok(T('objekte_liste').inputSchema.properties.suche && T('objekte_liste').inputSchema.properties.status && !(T('objekte_liste').inputSchema.required || []).length && /suche/.test(T('objekte_liste').description), 'objekte_liste: suche und status optional, Beschreibung nennt suche');
const BEISPIELE = {};
const alle = await ruf('objekte_liste', {});
const altText = JSON.parse(alle.content[0].text);
ok(alle.content.length === 1 && altText.objekte.length === 12 && altText.art === undefined && altText.objekte[0].ds === undefined, 'Text für Clients ohne Ansicht: das JSON des Werkzeugs wie bisher (ohne art, ohne Stufen-Zusatz)');
const S = alle.structuredContent;
BEISPIELE.objekte_viele = { name: 'objekte_liste', sc: S, meta: alle._meta || null };
ok(S.art === 'objekte' && S.objekte.length === 12 && S.anzahl_gesamt === undefined, 'structuredContent: art objekte, alle 12 ohne Filter');
const o1 = S.objekte.find((o) => o.id === OBJ[0].id);
ok(o1.kaufpreis === 180000 && o1.ids && o1.ids.farbe && o1.ds && o1.ds.versal && /\/\?zu=1&obj=/.test(o1.link) && o1.link.indexOf(BASIS) === 0, 'Karte: Kaufpreis als Zahl (Punkt = Tausender), Stufen aus score-tiers, Link in DealPilot');
const o6 = S.objekte.find((o) => o.id === OBJ[5].id);
ok(o6.ids === null && o6.ds === null, 'ohne Score: keine Stufe (Ring zeigt „offen“), nichts erfunden');
const st = (sc) => require(B('services/mcp/visuell.js')).stufeZu(sc);
ok(S.objekte.every((o) => o.investor_deal_score == null || (o.ids.versal === st(o.investor_deal_score).versal)), 'Stufe je Karte == visuell.stufeZu (die eine Kette)');
const fm = alle._meta && alle._meta['dealpilot/fotos'];
ok(fm && Object.keys(fm).length === 3 && fm[OBJ[0].id] && !fm[OBJ[4].id], 'Fotos: drei Vorschaubilder in _meta, das zu große (90 KB) bleibt draußen');
ok(JSON.stringify(S).indexOf('base64') < 0 && alle.content[0].text.indexOf('base64') < 0, 'kein Foto im structuredContent oder im Text');
const ms = await ruf('objekte_liste', { suche: 'Musterstadt' });
BEISPIELE.objekte = { name: 'objekte_liste', sc: ms.structuredContent, meta: ms._meta || null };
ok(ms.structuredContent.objekte.length === 3 && ms.structuredContent.anzahl === 3 && ms.structuredContent.anzahl_gesamt === 12 && ms.structuredContent.filter.suche === 'Musterstadt', '„Welche Objekte habe ich in Musterstadt?“: 3 von 12, Suchwort im Ergebnis');
ok(JSON.parse(ms.content[0].text).objekte.length === 3 && /^Du hast 3 Objekte|Zu „Musterstadt“/.test(ms.structuredContent.so_sagen || 'Du hast 3 Objekte'), 'Text und Zählung passen zum Filter (' + (ms.structuredContent.so_sagen || '') + ')');
ok((await ruf('objekte_liste', { suche: 'beispielstrasse' })).structuredContent.objekte.length === 1, 'Suche ohne Groß/klein und mit ß = ss (Beispielstraße)');
ok((await ruf('objekte_liste', { suche: '12345 musterstadt' })).structuredContent.objekte.length === 2, 'mehrere Wörter: alle müssen passen (PLZ und Ort)');
ok((await ruf('objekte_liste', { status: 'bestand' })).structuredContent.objekte.every((o) => o.status === 'bestand'), 'status bestand: nur Bestand');
const kein = (await ruf('objekte_liste', { suche: 'Atlantis' })).structuredContent;
ok(kein.objekte.length === 0 && /Ohne suche aufrufen, um alle 12/.test(kein.hinweis_filter), 'kein Treffer: leere Liste mit Hinweis auf alle 12');
const tg = await AW.finde('objekte_liste').fn({ userId: U, merkeListe: () => {}, merkeObjekt: () => {} });
ok(tg.objekte.length === 12 && tg.filter === undefined && tg.anzahl_gesamt === undefined, 'Gegenprobe Telegram/Hub (ohne Argumente): unverändert alle 12, ohne Filterfelder');
POOL.fotoAbfragen = 0;
OB._setzeAbfrage(async () => { throw new Error('DB weg'); });
const ohneFoto = await ruf('objekte_liste', {});
ok(ohneFoto.structuredContent.objekte.length === 12 && !ohneFoto._meta, 'Fotoabfrage scheitert: Karten trotzdem, nur ohne Fotos');
OB._setzeAbfrage((sql, p) => POOL.query(sql, p));

/* ── C · Rangliste und Portfolio ── */
console.log('C · objekte_rangliste und portfolio_lesen mit derselben Ansicht');
const rl = await ruf('objekte_rangliste', {});
BEISPIELE.rangliste = { name: 'objekte_rangliste', sc: rl.structuredContent, meta: null };
ok(rl.structuredContent.art === 'rangliste' && rl.structuredContent.rangliste.length === 4 && rl.structuredContent.rangliste[0]._ids === 81 && rl.structuredContent.rangliste[0]._ids_stufe.versal === st(81).versal
  && JSON.parse(rl.content[0].text).art === undefined, 'Rangliste: art, Platz 1 mit 81 und Stufe, Text unverändert');
const pf = await ruf('portfolio_lesen', {});
BEISPIELE.portfolio = { name: 'portfolio_lesen', sc: pf.structuredContent, meta: null };
ok(pf.structuredContent.art === 'portfolio' && pf.structuredContent.portfolio_stufe.versal === st(72).versal && pf.structuredContent.daten.objekte[1]._ids_stufe.versal === st(44).versal
  && JSON.parse(pf.content[0].text).art === undefined, 'Portfolio: art, Portfolio-Score mit Stufe, Objekte mit Stufe, Text unverändert');
POOL.spiegel = null;
const pfLeer = await ruf('portfolio_lesen', {});
ok(pfLeer.structuredContent.art === 'portfolio' && pfLeer.structuredContent.vorhanden === false && pfLeer.structuredContent.ok === false, 'ohne Portfolio-Stand: Ansicht zeigt den Hinweis');
POOL.spiegel = SPIEGEL;
BEISPIELE.portfolio_leer = { name: 'portfolio_lesen', sc: pfLeer.structuredContent, meta: null };

const bArg = process.argv.find((x) => x.indexOf('--beispiele=') === 0);
if (bArg) {
  const d = bArg.slice(12); fs.mkdirSync(d, { recursive: true });
  Object.keys(BEISPIELE).forEach((k) => fs.writeFileSync(path.join(d, 'sc__eigen__' + BEISPIELE[k].name + '__' + (k === 'objekte' ? 'objekte' : k === 'objekte_viele' ? 'objekte_viele' : k) + '__0.json'), JSON.stringify(BEISPIELE[k])));
}

/* ── D · Browser ── */
async function browser() {
  console.log('D · Objekte-Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = OB.ressourceLesen(OB.UI_URI).contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const HOST = (fx, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(fx.sc)},_meta:${JSON.stringify(fx.meta || {})}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && BEISPIELE[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(BEISPIELE[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const i=m&&m.querySelector(':scope>i');const r=d.documentElement;
return {vw:r.clientWidth,sw:r.scrollWidth,karten:d.querySelectorAll('.karte').length,fotos:d.querySelectorAll('.foto').length,kompakt:!!d.querySelector('.raster.kompakt'),
zeilen:d.querySelectorAll('.zeile').length,kpis:d.querySelectorAll('.kpi').length,ringe:d.querySelectorAll('svg circle').length,h1:(d.querySelector('h1')||{}).textContent||'',
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,r=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&bg.indexOf(${JSON.stringify(STIL.WORTMARKE_URI.slice(26, 90))})>=0&&r.width>=60&&r.height>=12&&(!i||getComputedStyle(i).display==='none')})(),
markeText:m?m.textContent:'',bg:getComputedStyle(d.body).backgroundColor,csp:window.__csp,fehler:window.__fehler}})()`;
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf,.marke[data-dpwm]') && !${D}.querySelector('.leer:only-child')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 250));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m;
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt'); return f; };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      let m = await messen('objekte', thema, b), f = maengel(m);
      ok(!f.length && m.karten === 3 && m.fotos === 3 && !m.kompakt && /Musterstadt/.test(m.h1) && m.markeText.indexOf('DealPilot') >= 0, 'Musterstadt ' + t + ' ' + b + ' px: 3 Karten mit Foto, Titel „' + m.h1 + '“' + (f.length ? ' · ' + f.join('; ') : ''));
      m = await messen('objekte_viele', thema, b); f = maengel(m);
      ok(!f.length && m.karten === 12 && m.kompakt && m.fotos === 0 && m.ringe >= 48, 'alle 12 ' + t + ' ' + b + ' px: kompaktes Raster, je Karte zwei Ringe' + (f.length ? ' · ' + f.join('; ') : ''));
      m = await messen('rangliste', thema, b); f = maengel(m);
      ok(!f.length && m.zeilen === 4, 'Rangliste ' + t + ' ' + b + ' px: 4 Plätze' + (f.length ? ' · ' + f.join('; ') : ''));
      m = await messen('portfolio', thema, b); f = maengel(m);
      ok(!f.length && m.kpis === 11 && m.zeilen === 4, 'Portfolio ' + t + ' ' + b + ' px: 11 Kacheln, 4 Objekte' + (f.length ? ' · ' + f.join('; ') : ''));
    }
    const hell = await messen('objekte', 'light', 720), dunkel = await messen('objekte', 'dark', 720);
    ok(hell.bg !== dunkel.bg, 'Host-Thema wirkt: Grund hell ' + hell.bg + ', dunkel ' + dunkel.bg);
    /* Steckbrief-Knopf schickt eine Chat-Nachricht mit Objektnummer und id */
    await js(`${D}.querySelector('[data-steck]').click()`); await new Promise((r) => setTimeout(r, 200));
    const nachr = await js('window.__nachrichten');
    ok(nachr && nachr.length === 1 && Array.isArray(nachr[0].content) && nachr[0].content[0].type === 'text' && /Steckbrief von Objekt 2026-\d+/.test(nachr[0].content[0].text) && /id [0-9a-f-]{36}/.test(nachr[0].content[0].text),
      'Knopf Steckbrief: Chat-Nachricht (content als Liste von Blöcken, wie das SDK des Hosts verlangt) mit Objektnummer und id');
    /* Gegenprobe: ohne gemeinsamen Stil fehlen Logo und Wortmarke, und die Messung sieht es */
    ansicht = fs.readFileSync(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'ui', 'objekte.html'), 'utf8');
    const g = maengel(await messen('objekte', 'light', 720));
    ok(g.some((x) => /Logo fehlt/.test(x)) && g.some((x) => /Wortmarke fehlt/.test(x)), 'Gegenprobe: Ansicht ohne ansichtStil wird ROT (' + g.join('; ') + ')');
    /* Gegenprobe: eine Fremdquelle sperrt die CSP, und die Probe sieht das */
    ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    const g2 = maengel(await messen('objekte', 'light', 720));
    ok(g2.some((x) => /^CSP/.test(x)), 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
