#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-visuell-pruefen.mjs — v5970 · Claude-Connector: Steckbrief, Vergleich, Score, Quick-Check mit Ansicht
   v6050 · A3: kein „nicht gerechnet“ bei Investor, alle Kennzahlen je Gruppe, Gesamtbewertung nur aus Gespeichertem, Bestand ohne Kaufempfehlung,
      Marktberichte im Steckbrief, marktbericht_anzeigen == Payload, keine Anbieternamen, Schwärzung, pdf_erstellen mit report_id
   A  ohne Datenbank, an den ECHTEN Dateien (services/mcp/visuell.js, mcpRpc.js, mcpWerkzeuge.js, ui/auswertung.html):
      tools/list (outputSchema, _meta.ui.resourceUri, Schreibwerkzeuge nicht readOnly, Free sieht nichts), initialize
      (resources, Erweiterung io.modelcontextprotocol/ui), resources/list und resources/read (Mimetype, keine externen
      Skripte, Schriften, Bilder oder Adressen, kein Fremdlogo), Steckbrief und Score == gespeicherte Werte der App,
      Investor-Deal-Score-Kategorien == _ds2_categories, Quick-Check == schnellcheck (Zahl für Zahl), structuredContent
      passt zum outputSchema, Titelbild nur in _meta, Schwärzung greift in Text UND structuredContent, Anlegen ohne
      Bestätigung schreibt nichts. Gegenproben: verletztes Schema, Fremdskript, Foto im structuredContent -> ROT.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-visuell-pruefen.live.cjs per stdin), mit eigenen
      Testkonten @mcp-visuell-pruefer.dealpilot.test über die echte Anmeldung (OAuth + PKCE), räumt im finally ab.
   A5 v6200 · Marktbericht wie das PDF: Ansicht marktbericht-v6200 (mit und ohne Objekt, Liste), Kernzahlen == PDF-HTML (DpProfi._html), pdf_erstellen ohne Objekt
   K2 v6200 · Marktbericht-Ansicht im Sandbox-Rahmen (CSP), 1280/800/700/600/390 hell/dunkel, Zahlen im DOM == PDF-HTML, --bilder=<ordner>
   S  v6200 · --staging-berichte: echte Staging-Berichte (ETW, EFH, MFH, ohne Objekt) NUR GELESEN, echtes marktbericht_anzeigen im Container gegen PDF-HTML
   K  v6190 · Kopf des Steckbriefs in echtem Chrome im Sandbox-Rahmen mit der CSP aus _meta.ui.csp (1280/800/700/600/390, hell/dunkel),
      Gegenproben ohne Container-Stufen und mit Fremdquelle. Ohne Chrome: --ohne-browser.
   Aufruf:  node tools/mcp-visuell-pruefen.mjs [--live] [--ohne-browser] [--nur-marktbericht] [--bilder=<ordner>] [--staging-berichte]     RC=0 sauber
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

const POOL = { _q: async () => ({ rowCount: 0, rows: [] }) };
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
const V = require(B('services/mcp/visuell.js'));
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
RPC._setzePlanLeser(async (uid) => (uid === 'u1' ? { plan_id: 'pro', plan_features: ALLE } : { plan_id: 'free', plan_features: {} }));
const Z = (uid) => ({ user_id: uid || 'u1', zugang_id: uid === 'u2' ? 52 : 51, role: 'user', zustand: {}, dokumente_lesen: false });
let rid = 0;
const rpc = (method, params, uid) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, Z(uid), 'https://app.staging.dealpilot.immo');
const ruf = async (name, args, uid) => (await rpc('tools/call', { name, arguments: args || {} }, uid)).result;

/* Kleiner Schemaprüfer (type, properties, required, items) - genug für die eigenen outputSchemas */
function schemaFehler(s, x, pfad) {
  pfad = pfad || '$';
  if (!s) return [];
  const typen = s.type == null ? null : [].concat(s.type);
  const ist = x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x === 'number' ? (Number.isInteger(x) ? 'integer' : 'number') : typeof x;
  if (typen && !typen.some((t) => t === ist || (t === 'number' && ist === 'integer'))) return [pfad + ': ' + ist + ' statt ' + typen.join('|')];
  let f = [];
  if (ist === 'object') {
    (s.required || []).forEach((k) => { if (!(k in x)) f.push(pfad + '.' + k + ' fehlt'); });
    Object.keys(s.properties || {}).forEach((k) => { if (x[k] !== undefined) f = f.concat(schemaFehler(s.properties[k], x[k], pfad + '.' + k)); });
  }
  if (ist === 'array' && s.items) x.forEach((e, i) => { f = f.concat(schemaFehler(s.items, e, pfad + '[' + i + ']')); });
  return f;
}
function htmlFehler(h) {
  const f = [];
  if (/<script[^>]+src=/i.test(h)) f.push('externes Skript');
  if (/<link[^>]+href=/i.test(h)) f.push('externes Stylesheet');
  if (/@import|url\(\s*['"]?https?:/i.test(h)) f.push('externe Schrift oder Grafik');
  if (/https?:\/\/(?!www\.w3\.org)/i.test(h)) f.push('externe Adresse');
  if (/claude|anthropic/i.test(h)) f.push('Fremdmarke');
  if (/–/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) f.push('Gedankenstrich im Text');
  return f;
}

console.log('A · ohne Datenbank');
/* ── Liste, initialize, Ressourcen ── */
const ini = (await rpc('initialize', { protocolVersion: '2025-11-25' })).result;
ok(ini.capabilities.resources && ini.capabilities.extensions && ini.capabilities.extensions['io.modelcontextprotocol/ui'], 'initialize: resources und Erweiterung io.modelcontextprotocol/ui');
const tools = (await rpc('tools/list')).result.tools;
const NAMEN = ['objekt_steckbrief', 'objekte_vergleich', 'score_detail', 'quickcheck_auswertung', 'quickcheck_uebernehmen', 'quickcheck_zuordnen'];
const mein = {}; tools.forEach((t) => { if (NAMEN.indexOf(t.name) >= 0) mein[t.name] = t; });
ok(NAMEN.every((x) => mein[x]), 'tools/list: alle sechs Werkzeuge (Pro)');
ok(NAMEN.every((x) => mein[x] && mein[x].outputSchema && mein[x].outputSchema.type === 'object'), 'jedes mit outputSchema');
ok(['objekt_steckbrief', 'objekte_vergleich', 'score_detail'].every((x) => mein[x]._meta.ui.resourceUri === V.UI_URI && mein[x]._meta['openai/outputTemplate'] === V.UI_URI), 'Ansicht verknüpft (_meta.ui.resourceUri, Alias openai/outputTemplate)');
/* v6090 · quickcheck_auswertung hat eine eigene Ansicht (services/mcp/quickcheck.js), Gleichheit mit der App prüft tools/mcp-quickcheck-pruefen.mjs */
ok(mein.quickcheck_auswertung._meta.ui.resourceUri === 'ui://dealpilot/quickcheck-v7420.html' && mein.quickcheck_auswertung._meta['openai/outputTemplate'] === 'ui://dealpilot/quickcheck-v7420.html', 'Quick-Check mit eigener Ansicht (v6170, v7320, v7340, v7370, v7420)');
ok(['quickcheck_uebernehmen', 'quickcheck_zuordnen'].every((x) => mein[x].annotations.readOnlyHint === false && mein[x].inputSchema.properties.bestaetigt), 'Schreibwerkzeuge: nicht readOnly, mit bestaetigt');
ok(['objekt_steckbrief', 'score_detail'].every((x) => mein[x].annotations.readOnlyHint === true), 'Lesewerkzeuge readOnly');
const free = (await rpc('tools/list', {}, 'u2')).result.tools.map((t) => t.name);
ok(NAMEN.every((x) => free.indexOf(x) < 0), 'Free: keines der sechs Werkzeuge');
const fz = await ruf('objekt_steckbrief', { id: '11111111-2222-4333-8444-555555555555' }, 'u2');
ok(fz.isError === true && /Paket/.test(fz.content[0].text), 'Free: Aufruf abgewiesen (mcpRechte)');
const rl = (await rpc('resources/list')).result.resources;
ok(rl.some((r) => r.uri === V.UI_URI && r.mimeType === 'text/html;profile=mcp-app'), 'resources/list: Ansicht mit Mimetype text/html;profile=mcp-app');
const rr = (await rpc('resources/read', { uri: V.UI_URI })).result;
const html = rr && rr.contents[0].text;
ok(rr && rr.contents[0].mimeType === 'text/html;profile=mcp-app' && /<!doctype html>/i.test(html) && rr.contents[0]._meta.ui.csp, 'resources/read: HTML mit _meta.ui.csp');
const hf = htmlFehler(html);
ok(!hf.length, 'Ansicht ohne externe Skripte, Schriften, Adressen, ohne Fremdmarke' + (hf.length ? ': ' + hf.join(', ') : ''));
ok(/ui\/initialize/.test(html) && /ui\/notifications\/tool-result/.test(html) && /tools\/call/.test(html) && /ui\/open-link/.test(html) && /size-changed/.test(html), 'Ansicht spricht ui/initialize, tool-result, tools/call, ui/open-link, size-changed');
ok(/function esc\(/.test(html) && (html.match(/innerHTML\s*=/g) || []).length === 1 && /function setzen\(el, h\) \{[^\n]*\n\s*if \(!el\) return;\r?\n\s*el\.innerHTML = h;/.test(html)   /* v7290 · setzen() entfernt danach Knöpfe ohne Ziel */
  && !/setzen\([^,]+,\s*e\.(hinweis|adresse|text|frage)\s*\)/.test(html) && !/setzen\([^,]+,\s*(j|x|d)\.(error|name|grund)/.test(html),
  'Ansicht setzt Texte nur maskiert ein (eine innerHTML-Stelle in setzen(), nie ein roher Text aus dem Ergebnis oder vom Server)');
ok((await rpc('resources/read', { uri: 'ui://dealpilot/fremd.html' })).error, 'unbekannte Ressource: Fehler');

/* ansicht-fix 04.12.2026 · JEDE Ansicht-Adresse aus tools/list (eigene Werkzeuge, dazu tagesplan und postfach mit nachgebautem
   Hub) muss in resources/list stehen und per resources/read mit HTML lesbar sein; resourceUri == openai/outputTemplate.
   Und: ältere Namen derselben Ansicht (Claude hält die Werkzeugliste stundenlang) liefern die aktuelle Fassung, nicht 404. */
{
  const TP = require(B('services/mcp/tagesplan.js')), PF = require(B('services/mcp/postfach.js'));
  const hubStand = { stand: 'ok', produkt: { name: 'Hub' }, tools: [{ name: TP.HUB_LISTE }, { name: PF.HUB_LISTE }] };
  /* v6360 · Makler-Ansicht (hub_vorgaenge, hub_vorgang, hub_unterschrift_status mit Linie Makler) */
  const MKL = require(B('services/mcp/makler.js'));
  const mkWz = MKL.filtern(['vorgaenge', 'vorgang', 'unterschrift_status'].map((x) => ({ name: 'hub_' + x, description: 'x', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } })), true);
  const mitUi = tools.concat([TP.eintrag(hubStand), PF.eintrag(hubStand)], mkWz).filter((t) => t && t._meta && t._meta.ui && t._meta.ui.resourceUri);
  const listeUris = new Set(rl.map((r) => r.uri));
  const fehlt = [], ungleich = [], unlesbar = [], nichtGelistet = [];
  for (const t of mitUi) {
    const u = t._meta.ui.resourceUri;
    if (t._meta['openai/outputTemplate'] !== u) ungleich.push(t.name);
    if (!listeUris.has(u)) nichtGelistet.push(t.name + ' → ' + u);
    const x = await rpc('resources/read', { uri: u });
    const c = x.result && x.result.contents && x.result.contents[0];
    if (!c || c.uri !== u || c.mimeType !== 'text/html;profile=mcp-app' || !/<!doctype html>/i.test(c.text || '') || !(c._meta && c._meta.ui && c._meta.ui.csp)) unlesbar.push(t.name + ' → ' + u);
    if (!u) fehlt.push(t.name);
  }
  ok(mitUi.length >= 12 && mitUi.some((t) => t.name === 'quickcheck_auswertung') && mitUi.some((t) => t.name === 'tagesplan') && mitUi.some((t) => t.name === 'postfach'),
    'Ansicht-Werkzeuge gefunden (' + mitUi.length + ', mit quickcheck_auswertung, tagesplan, postfach)');
  ok(mkWz.length === 3 && mkWz.every((t) => mitUi.indexOf(t) >= 0), 'v6360: hub_vorgaenge, hub_vorgang, hub_unterschrift_status tragen die Makler-Ansicht ' + MKL.UI_URI);
  ok(!ungleich.length, 'jede Ansicht: _meta.ui.resourceUri == openai/outputTemplate' + (ungleich.length ? ': ' + ungleich.join(', ') : ''));
  ok(!nichtGelistet.length, 'jede Ansicht-Adresse aus tools/list steht in resources/list' + (nichtGelistet.length ? ': ' + nichtGelistet.join(', ') : ''));
  ok(!unlesbar.length, 'jede Ansicht-Adresse aus tools/list ist per resources/read lesbar (gleiche uri, Mimetype, HTML, csp)' + (unlesbar.length ? ': ' + unlesbar.join(', ') : ''));
  const rlUi = rl.filter((r) => /^ui:\/\//.test(r.uri));
  const rlUnlesbar = [];
  for (const r of rlUi) { const x = await rpc('resources/read', { uri: r.uri }); if (!(x.result && x.result.contents && x.result.contents[0].text)) rlUnlesbar.push(r.uri); }
  ok(rlUi.length >= 5 && !rlUnlesbar.length, 'jede ui://-Adresse aus resources/list ist lesbar (' + rlUi.length + ')' + (rlUnlesbar.length ? ': ' + rlUnlesbar.join(', ') : ''));
  /* ältere Namen, die in Claude-Zwischenspeichern stehen können (gemessen: auswertung-v5970, auswertung-v6030; dazu die Umbenennungen) */
  const ALT = { 'ui://dealpilot/auswertung-v5970.html': V.UI_URI, 'ui://dealpilot/auswertung-v6030.html': V.UI_URI, 'ui://dealpilot/hochladen-v6030.html': V.HOCH_URI, 'ui://dealpilot/auswertung-v6050c.html': V.UI_URI, 'ui://dealpilot/hochladen-v6050c.html': V.HOCH_URI, 'ui://dealpilot/hochladen-v6400.html': V.HOCH_URI, 'ui://dealpilot/quickcheck-v7140.html': mitUi.find((t) => t.name === 'quickcheck_auswertung')._meta.ui.resourceUri,
    'ui://dealpilot/quickcheck-v6090.html': mitUi.find((t) => t.name === 'quickcheck_auswertung')._meta.ui.resourceUri,
    'ui://dealpilot/marktbericht-v6199.html': require(B('services/mcp/marktbericht.js')).UI_URI,   /* v6200 · neuer Stamm marktbericht */
    'ui://dealpilot/tagesplan-v6140.html': TP.UI_URI, 'ui://dealpilot/tagesplan-v6160.html': TP.UI_URI, 'ui://dealpilot/postfach-v6160.html': PF.UI_URI };
  const altFehler = [];
  for (const [alt, neu] of Object.entries(ALT)) {
    if (alt === neu) continue;
    const a = await rpc('resources/read', { uri: alt }), b = await rpc('resources/read', { uri: neu });
    const ca = a.result && a.result.contents[0], cb = b.result && b.result.contents[0];
    if (!ca || !cb || ca.uri !== alt || ca.text !== cb.text || ca.mimeType !== cb.mimeType) altFehler.push(alt);
  }
  ok(!altFehler.length, 'ältere Ansicht-Namen liefern die aktuelle Fassung unter der angefragten Adresse' + (altFehler.length ? ': ' + altFehler.join(', ') : ''));
  ok(!(await rpc('resources/list')).result.resources.some((r) => /auswertung-v5970|quickcheck-v6090\.html/.test(r.uri) && r.uri !== mitUi.find((t) => t.name === 'quickcheck_auswertung')._meta.ui.resourceUri),
    'ältere Namen stehen nicht in resources/list');
  ok((await rpc('resources/read', { uri: 'ui://dealpilot/fremd-v1.html' })).error && (await rpc('resources/read', { uri: 'ui://andere/auswertung-v1.html' })).error,
    'Gegenprobe: unbekannter Stamm und fremder Namensraum bleiben „not found“');
}
ok(htmlFehler('<script src="https://cdn.example/x.js"></script>').length > 0 && htmlFehler('<link href="https://fonts.x/y.css">').length > 0, 'Gegenprobe: Fremdskript und Fremdschrift werden ROT');

/* ── Steckbrief, Score, Vergleich am nachgebauten Objekt ── */
const OID = '11111111-2222-4333-8444-555555555555', OID2 = '22222222-2222-4333-8444-555555555555';
const PERSON = 'Paula Beispielmann';
const KATS = { rendite: { score: 62.5, totalKpis: 4, availableKpis: 4, breakdown: [{ key: 'bruttorendite', name: 'Bruttorendite', unit: '%', value: 6.3, points: 70, weight: 25, applied: true }] },
  lage: { score: 77.82, totalKpis: 5, availableKpis: 5, breakdown: [{ key: 'mikrolage', name: 'Mikrolage', unit: '', value: 'sehr_gut', points: 100, weight: 15, applied: true }] } };
const THUMB = 'data:image/jpeg;base64,' + Buffer.alloc(300, 7).toString('base64');
const DATEN = { str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: '480.000', nkm: '3.150', baujahr: '1972', einheiten: '6',
  d1: '384.000', d1z: '3,8', d1t: '2', _bwk_mode: 'percent', _bwk_pct_mode: 'nkm', bwk_nul_pct: 16, _deal_won: true,
  _dealpilot_score: 71, _ds2_score: 66, _ds2_computed: true, _ds2_categories: KATS, _kpi_vollstaendig: 88,
  _kpis_bmy: 7.875, _kpis_nmy: 6.1, _kpis_cf_vs: 7020.5, _kpis_cf_ns: 5400.25, _kpis_dscr: 1.31, _kpis_ltv: 80, _kpis_rs_bindung: 310000, _kpis_bindung_ende: '2034-12',
  ds2_marktmiete: '8,10', _thumb: THUMB,
  _potenzial: { zusammenfassung: { stand: '2026-11-30', stufen: { bestand: { kaltmiete_jahr: 37800, kaltmiete_monat: 3150, bmy: 7.88, dscr: 1.31 },
    mieterhoehung: { kaltmiete_jahr: 41400, kaltmiete_monat: 3450, jahr: 2027, bmy: 8.6, dscr: 1.45 } } } } };
const ANALYSE = { staerken: ['Gute Mikrolage'], risiken: ['Mieter ' + PERSON + ' zahlt seit Monaten unpünktlich, Telefon 0171 2345678'], _fuer: { objekt_id: OID, stand: '2026-11-30' } };
const ZEILE = { id: OID, name: 'Prüferweg 7', seq_no: '2026-077', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-11-30T10:00:00Z', data: DATEN, ai_analysis: ANALYSE };
const ZEILE2 = Object.assign({}, ZEILE, { id: OID2, name: 'Zweitweg 3', seq_no: '2026-078', data: Object.assign({}, DATEN, { str: 'Zweitweg', hnr: '3', _dealpilot_score: 48, _ds2_computed: false, _thumb: null }), ai_analysis: null });
let geschrieben = 0;
POOL._q = async (sql, args) => {
  if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql) && !/mcp_/.test(sql)) geschrieben++;
  if (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql) || /FROM objects WHERE user_id = \$1 AND id = \$2/.test(sql)) {
    const id = /WHERE id = \$1/.test(sql) ? args[0] : args[1], uid = /WHERE id = \$1/.test(sql) ? args[1] : args[0];
    const z = uid === 'u1' ? (id === OID ? ZEILE : id === OID2 ? ZEILE2 : null) : null;
    return z ? { rowCount: 1, rows: [z] } : { rowCount: 0, rows: [] };
  }
  if (/FROM dateien d/.test(sql)) return { rowCount: 2, rows: [{ id: 'd1', object_id: OID, ordner: 'Verträge', name: 'Mietvertrag-' + PERSON + '.pdf', created_at: '2026-11-01' }, { id: 'd2', object_id: OID, ordner: 'Belege', name: 'Rechnung.pdf', created_at: '2026-11-01' }] };
  if (/SELECT data->>'str'/.test(sql)) return { rowCount: 1, rows: [{ str: 'Prüferweg', hnr: '7' }] };
  return { rowCount: 0, rows: [] };
};
const sb = await ruf('objekt_steckbrief', { id: OID });
const S = sb.structuredContent;
ok(sb.isError === false && S && S.ok && S.art === 'steckbrief', 'objekt_steckbrief: Ergebnis mit structuredContent');
const sf = schemaFehler(mein.objekt_steckbrief.outputSchema, S);
ok(!sf.length, 'Steckbrief passt zum outputSchema' + (sf.length ? ': ' + sf.slice(0, 3).join(', ') : ''));
ok(S.scores.dealscore.punkte === 71 && S.scores.dealscore.stufe.wort === 'Gut' && S.scores.investor_deal_score.punkte === 66 && S.scores.investor_deal_score.stufe.wort === 'Solide', 'Scores == gespeichert (71 Gut, 66 Solide, Stufen aus score-tiers.js)');
ok(S.kennzahlen.bruttorendite_pct.wert === 7.88 && S.kennzahlen.bruttorendite_pct.quelle === 'App' && S.kennzahlen.cashflow_nach_steuer_jahr.wert === 5400.25 && S.kennzahlen.ltv_pct.wert === 80, 'Kennzahlen == gespeicherte _kpis_* (Quelle App)');
ok(S.kennzahlen.dscr.wert === 1.31 && S.kennzahlen.dscr.quelle === 'App', 'DSCR == _kpis_dscr der App (wie objekt_lesen)');
ok(S.kauf.kaufpreis === 480000 && S.kauf.kaufpreis_je_m2 === Math.round(480000 / 420 * 100) / 100 && S.objekt.status_text === 'Gewonnen · im Bestand' && S.objekt.objektnummer === '2026-077', 'Kaufpreis, €/m², Status-Wort und Objektnummer wie die App');
ok(S.miete.soll_monat === 3450 && S.miete.angebotsmiete_je_m2 === 8.1 && S.verlauf.length === 2, 'Soll-Miete aus _potenzial, Angebotsmiete ds2_marktmiete (v6050: nicht mehr Vergleichsmiete), Verlauf je Stufe');
const kat = S.scores.investor_deal_score.kategorien;
ok(kat && kat.find((c) => c.key === 'lage').punkte === 77.82 && kat.find((c) => c.key === 'lage').name === 'Lage & Markt' && kat[0].kennzahlen[0].gewicht === 25, 'Investor-Kategorien == _ds2_categories (Punkte, Gewichte, Namen wie Tab Bewertung)');
ok(S.link === 'https://app.staging.dealpilot.immo/?zu=1&obj=' + OID + '&reiter=objekt', 'Deep-Link im Format von sprung.js (?zu=1&obj=&reiter=)');
ok(sb._meta && sb._meta['dealpilot/foto'] === THUMB && JSON.stringify(S).indexOf('base64') < 0 && sb.content.every((c) => c.text.indexOf('base64') < 0), 'Titelbild nur in _meta (Ansicht), nicht im structuredContent und nicht im Text');
const allesText = sb.content.map((c) => c.text).join('\n') + JSON.stringify(S);
ok(allesText.indexOf(PERSON) < 0 && allesText.indexOf('0171 2345678') < 0 && /\[(Name|Telefon) \d+\]/.test(allesText), 'Schwärzung greift in Text und structuredContent (Name, Telefon, auch im Dateinamen der Ablage)');
ok(/\| Kaufpreis \| 480\.000 € \|/.test(sb.content[0].text) && /Investor Deal Score \| 66 \| Solide/.test(sb.content[0].text), 'Markdown-Rückfall mit Tabellen');
const sd = (await ruf('score_detail', { id: OID })).structuredContent;
ok(sd.ok && sd.dealscore.punkte === 71 && sd.investor_deal_score.punkte === 66 && !schemaFehler(mein.score_detail.outputSchema, sd).length, 'score_detail: == gespeichert, passt zum Schema');
ok(Array.isArray(sd.dealscore.teilscores) && sd.dealscore.teilscores.every((t) => t.gewicht != null && t.name), 'score_detail: Teilscores mit Gewicht aus dem Kern');
ok(sd.link.indexOf('reiter=bewertung') > 0, 'score_detail: Link auf Tab Bewertung');
const vg = (await ruf('objekte_vergleich', { ids: [OID, OID2] })).structuredContent;
ok(vg.ok && vg.objekte.length === 2 && vg.objekte[1].dealscore === 48 && vg.objekte[1].investor_deal_score === null && !schemaFehler(mein.objekte_vergleich.outputSchema, vg).length, 'objekte_vergleich: zwei Objekte, nicht gerechneter Investor-Score bleibt leer');
ok((await ruf('objekte_vergleich', { ids: [OID] })).structuredContent.ok === false, 'Vergleich mit einem Objekt: Hinweis statt Ergebnis');
ok((await ruf('objekt_steckbrief', { id: '99999999-2222-4333-8444-555555555555' })).structuredContent.gefunden === false, 'fremdes oder unbekanntes Objekt: nicht gefunden');

/* ── Quick-Check (v6090: dieselbe Auswertung wie der Quick-Check der App, Zahl für Zahl in tools/mcp-quickcheck-pruefen.mjs) ── */
const QA = { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital_quote: 20, bewirtschaftung_prozent_der_miete: 16 };
const QV = { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', ort: 'Herford', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital: 96000, hausgeld_monat: 700, nicht_umlagefaehig_prozent: 60 };
const Q = (await ruf('quickcheck_auswertung', QV)).structuredContent;
ok(Q && Q.ok === true && Q.ersteinschaetzung.stufe && Q.ersteinschaetzung.stufe.wort === require(B('services/rechenkerne.js')).stufe(Q.ersteinschaetzung.score).wort, 'Quick-Check-Stufe aus score-tiers.js');
ok(!schemaFehler(mein.quickcheck_auswertung.outputSchema, Q).length && Q.annahmen.some((a) => /Grunderwerbsteuer/.test(a)), 'Quick-Check passt zum Schema, Annahmen mit Kaufnebenkosten');
ok(Q.kennzahlen.cashflow_teile_jahr && Q.kennzahlen.cashflow_teile_jahr.miete === Q.kennzahlen.jahreskaltmiete && Q.kennzahlen.cashflow_teile_jahr.kapitaldienst === -Q.kennzahlen.kapitaldienst_jahr, 'Cashflow-Zusammensetzung aus den Kernwerten');
const q0 = (await ruf('quickcheck_auswertung', { kaufpreis: 480000 })).structuredContent;
ok(q0.ok === false && !q0.kennzahlen && q0.rueckfrage === true && (q0.fehlt || []).indexOf('nettokaltmiete_monat') >= 0, 'Quick-Check ohne Miete: Rückfrage, keine Zahl');
geschrieben = 0;
const u0 = (await ruf('quickcheck_uebernehmen', QA)).structuredContent;
ok(u0.bestaetigung_noetig === true && u0.nicht_ausgefuehrt === true && u0.vorschau.ergebnis.felder.kp === '480000' && geschrieben === 0, 'quickcheck_uebernehmen ohne bestaetigt: nur Rückfrage, nichts geschrieben');
const u0b = (await ruf('quickcheck_uebernehmen', Object.assign({ bestaetigt: true }, QA))).structuredContent;
ok(u0b.bestaetigung_noetig === true && geschrieben === 0 && /dpb[a-z]{40}/.test(u0b.naechster_aufruf.arguments.bestaetigung), 'quickcheck_uebernehmen mit bestaetigt, aber ohne Token: wieder nur Rückfrage (v6020)');
ok((await ruf('quickcheck_zuordnen', Object.assign({}, QA))).structuredContent.ok === false, 'quickcheck_zuordnen ohne id: abgewiesen');

/* ── v6030 · Investor-Plan: NUR der Investor Deal Score, in zwei Teilen wie Seitenleiste und Investment-Case-PDF ── */
console.log('A2 · v6030 Investor Deal Score statt DealPilot-Score');
const vmMod = await import('node:vm');
const fx = { console, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; fx.window = fx; fx.self = fx; fx.globalThis = fx;
fx.document = { readyState: 'complete', getElementById: () => null, querySelector: () => null, addEventListener() {}, body: null }; fx.setTimeout = () => 0;
const vctx = vmMod.default.createContext(fx);
['score-tiers.js', 'dealscore2.js'].forEach((d) => new vmMod.default.Script(fs.readFileSync(path.join(WURZEL, 'frontend', 'js', d), 'utf8'), { filename: d }).runInContext(vctx));
const DEAL = { bruttorendite: 7.88, nettorendite: 6.1, cashflowMonatlich: 450, cashOnCash: 6.5, darlehen: 384000, dscr: 1.31, ltv: 80, zinsSatz: 3.8, tilgung: 2, eigenkapitalQuote: 20,
  zustand: 'normal', energieKlasse: 'D', mietausfallRisiko: 'niedrig', istMieteEurQm: 7.5, marktmieteEurQm: 8.1, mietwachstumPct: 1.5, bevoelkerung: 'stabil', nachfrage: 'stark', mikrolage: 'gut',
  eigenerFaktor: 12.7, marktFaktor: 14 };
const RES = fx.DealScore2.compute(JSON.parse(JSON.stringify(DEAL)));   /* dieselbe Rechnung wie _dpComputeDS2Cached im PDF, Vorlage Ausgewogen */
const OID3 = '33333333-2222-4333-8444-555555555555';
const D3 = Object.assign({}, DATEN, { _ds2_score: RES.score, _ds2_categories: JSON.parse(JSON.stringify(RES.categories)), _ds2_computed: true, _kpis_dscr: 1.31, _kpis_dscr_art: 'netto', d1: '384.000' });
const ZEILE3 = Object.assign({}, ZEILE, { id: OID3, data: D3 });
const altQ = POOL._q;
POOL._q = async (sql, args) => {
  if (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql) && args[1] === 'u3') return args[0] === OID3 ? { rowCount: 1, rows: [ZEILE3] } : args[0] === OID2 ? { rowCount: 1, rows: [ZEILE2] } : { rowCount: 0, rows: [] };
  return altQ(sql, args);
};
const PLAENE = { u1: { plan_id: 'pro', plan_features: ALLE }, u3: { plan_id: 'investor', plan_features: Object.assign({ deal_score_v2: true }, ALLE) }, u4: { plan_id: 'starter', plan_features: Object.assign({ deal_score_v2: false }, ALLE) } };
RPC._setzePlanLeser(async (uid) => PLAENE[uid] || { plan_id: 'free', plan_features: {} });
V._setzePlanLeser(async (uid) => PLAENE[uid] || { plan_id: 'free', plan_features: {} });
V._setzeProfilLeser(async () => ({ ds: { ds2: {} } }));
const si = (await ruf('objekt_steckbrief', { id: OID3 }, 'u3')).structuredContent;
const z3 = si.scores && si.scores.investor_deal_score && si.scores.investor_deal_score.zwei;
ok(si.scores.anzeige === 'investor' && si.scores.dealscore.ausgeblendet === true && si.scores.dealscore.punkte == null, 'Investor-Plan: Anzeige investor, DealPilot-Score ausgeblendet (keine Zahl im Ergebnis)');
ok(z3 && z3.gesamt.punkte === RES.score && z3.investment.punkte === RES.investment.score && z3.finanzierung.punkte === RES.finanzierung.score,
  'Gesamtwertung, Investment- und Finanzierungs-Score == DealScore2.compute der App (' + (z3 ? z3.gesamt.punkte + ' / ' + z3.investment.punkte + ' / ' + z3.finanzierung.punkte : 'fehlt') + ')');
ok(z3 && z3.investment.gruppen.map((g) => g.name).join(',') === RES.investment.gruppen.map((g) => g.name).join(',') && z3.investment.gruppen.every((g, i) => g.punkte === RES.investment.gruppen[i].score),
  'Gruppen des Investment-Scores mit Punkten == Kern (' + (z3 ? z3.investment.gruppen.map((g) => g.name).join(', ') : '') + ')');
ok(z3 && z3.finanzierung.gruppen.length === RES.finanzierung.gruppen.length && z3.finanzierung.anteil_pct === RES.finanzierung.anteil, 'Finanzierungs-Score: Gruppen und Anteil == Kern');
const kzAlle = z3 ? [].concat.apply([], z3.investment.gruppen.concat(z3.finanzierung.gruppen).map((g) => g.kennzahlen)) : [];
ok(kzAlle.length && kzAlle.every((k) => k.name) && kzAlle.some((k) => k.punkte != null && k.wert != null), 'Kennzahlen je Gruppe mit Wert und Punkten (wie dp-dokumente.js idsGruppen)');
const md3 = (await ruf('objekt_steckbrief', { id: OID3 }, 'u3')).content[0].text;
ok(/Gesamtwertung \| \d+/.test(md3) && /Investment-Score \| \d+/.test(md3) && /Finanzierungs-Score \| \d+/.test(md3) && !/DealPilot-Score/.test(md3), 'Markdown: Gesamtwertung, Investment, Finanzierung, kein DealPilot-Score');
const sd3 = (await ruf('score_detail', { id: OID3 }, 'u3')).structuredContent;
ok(sd3.anzeige === 'investor' && sd3.dealscore.punkte == null && sd3.investor_deal_score.zwei && sd3.optimierung == null, 'score_detail (Investor): nur Investor Deal Score in zwei Teilen');
const vg3 = (await ruf('objekte_vergleich', { ids: [OID3, OID2] }, 'u3')).structuredContent;
ok(vg3.score_anzeige === 'investor' && vg3.objekte[0].investment_score === RES.investment.score && vg3.objekte[0].dealscore == null, 'objekte_vergleich (Investor): Investor, Investment, Finanzierung, kein DealPilot-Score');
const st4 = (await ruf('objekt_steckbrief', { id: OID }, 'u4'));
ok(st4.isError === false && st4.structuredContent.ok === false || (st4.structuredContent.scores && st4.structuredContent.scores.anzeige === 'dealpilot'), 'Starter: DealPilot-Score (bzw. Objekt nicht im Konto)');
ok(S.scores.anzeige === 'dealpilot' && S.scores.dealscore.punkte === 71, 'Plan ohne deal_score_v2 (wie Starter): DealPilot-Score bleibt');
const kats3 = JSON.parse(JSON.stringify(D3._ds2_categories)); kats3.rendite.breakdown.forEach((b) => { b.points = 0; });
const zg = V.zweiTeile(Object.assign({}, D3, { _ds2_categories: kats3 }), {});
ok(zg && zg.investment.gruppen[0].punkte !== z3.investment.gruppen[0].punkte, 'Gegenprobe: andere gespeicherte Kategorien ergeben andere Teilscores (kein fester Wert)');
ok(/scoreRinge/.test(html) && /Investment-Score/.test(html) && /Finanzierungs-Score/.test(html), 'Ansicht: Ringe Investor Deal Score, Investment, Finanzierung');

const dumpArg = process.argv.find((x) => x.indexOf("--dump=") === 0);
if (dumpArg) { const d = dumpArg.slice(7); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "steckbrief-investor.json"), JSON.stringify({ e: si, meta: null })); fs.writeFileSync(path.join(d, "score-investor.json"), JSON.stringify({ e: sd3, meta: null })); fs.writeFileSync(path.join(d, "vergleich-investor.json"), JSON.stringify({ e: vg3, meta: null })); }


/* ── v6050 · Steckbrief professionell: kein „nicht gerechnet“ bei Investor, alle Kennzahlen, Gesamtbewertung, Marktberichte ── */
console.log('A3 · v6050 Steckbrief, Gesamtbewertung, Marktberichte, marktbericht_anzeigen');
const MB = require(B('services/mcp/marktbericht.js'));
const OID4 = '44444444-2222-4333-8444-555555555555', OID5 = '55555555-2222-4333-8444-555555555555';
const D4 = Object.assign({}, D3, { _deal_won: false, _dealpilot_score: null });   /* im Ankauf, ohne DealPilot-Score */
const ZEILE4 = Object.assign({}, ZEILE3, { id: OID4, data: D4, ai_analysis: null });
const ZEILE5 = Object.assign({}, ZEILE, { id: OID5, data: Object.assign({}, DATEN, { _deal_won: false, _dealpilot_score: null, _ds2_computed: false, _ds2_score: null, _potenzial: null }), ai_analysis: null });
/* erfundener Marktbericht (Aufbau wie mb.market_reports.payload, gemessen an Bericht 693 auf Staging), Text mit Anbieter- und Personennamen */
const P3 = { ref: { address: 'Prüferweg 7, 32052 Herford', property_type: 'mfh', living_area: 420, build_year: 1972, plot_area: 610, purchase_price: 480000, wert_stufe: '3', gemeinde: 'Herford' },
  wertermittlungsstichtag: { datum: '2026-11-20', eigen: false },
  valuation: { market_value: { estimated: 512000, low: 455000, high: 571000, confidence_pct: 64, confidence_label: 'Mittel', basis_median_sqm: 1290,
    angebot_abschlag: { pct: 5.8, roh: { estimated: 543000 } } }, yield: { annual_net_rent: 37800, gross_yield_pct: 7.9, rent_multiplier: 12.7 } },
  cross_check: { available: true, assumptions: { liegenschaftszins_stufe: 'A' },
    ertragswert: { available: true, value_eur: 497000, liegenschaftszins_pct: 3.4, liegenschaftszins_stufe: 'A', miete_qm: 7.6, miete_ist_qm: 7.5, miete_vergleich_qm: 7.8,
      belastbarkeit: { pct: 78, label: 'Mittel', abzuege: ['Bewirtschaftungskosten pauschal'] } },
    sachwert: { available: true, value_eur: 468000, sachwertfaktor: { wert: 1.05, quelle: 'Gutachterausschuss Prüfkreis, Marktbericht 2026' } },
    bodenwert: { wert: 79300 }, verfahrenswahl: { verfahren: 'ertragswert', grund: 'Renditeobjekt; der Erwerb erfolgt unter Renditegesichtspunkten – § 6.', quelle: '§ 6 Abs. 1 ImmoWertV', stuetzend: 'sachwert', stuetzend_abweichung_pct: -5.8 },
    quellen_nachweis: [{ vermerk: 'Gutachterausschuss Prüfkreis, Liegenschaftszinssätze 2026', kennzahlen: ['Liegenschaftszinssatz'], url: null }], notes: ['Sachwert mit Sachwertfaktor angepasst.'] },
  land_value: { value_sqm: 130, stichtag: '01.01.2026', source: 'BORIS-NRW', license: 'dl-de/zero-2-0', nutzung: 'W' },
  rent: { median_per_sqm: 8.4, q25_per_sqm: 7.2, q75_per_sqm: 9.6, sample_size: 61, datenherkunft: 'geomap', source: 'geomap' },
  sale: { median_per_sqm: 1290, q25_per_sqm: 1050, q75_per_sqm: 1610, sample_size: 44, used_radius_m: 3000 },
  zensus: { available: true, nettokaltmiete_qm: 6.1, leerstandsquote: 3.2, eigentuemerquote: 41.5, kreis_name: 'Kreis Prüf', license: 'dl-de/by-2-0' },
  micro: { score: 74, categories: { verkehr: { subscore: 81 }, einkaufen: { subscore: 69 } }, groups: { verkehr: { items: [{ name: 'Haltestelle Musterplatz', distance_m: 230 }] } } },
  assessment: { mikrolage: 'gut', makrolage: 'durchschnittlich', nachfrage: 'stabil' },
  makro_kennzahlen: { werte: [{ label: 'Bevölkerungsentwicklung', gebiet: 'Kreis Prüf', wert: 0.15234, einheit: '% p. a.', jahr: 2025, nachkomma: 2, vorzeichen: true }],
    quellennachweis: { vermerk: 'Datenquelle: © Statistische Ämter des Bundes und der Länder, Regionaldatenbank', lizenz: 'Datenlizenz Deutschland – Namensnennung – Version 2.0' } },
  quellen_nachweis_markt: [{ vermerk: '© by RealEstatePilot', kennzahlen: ['Angebotspreise und Angebotsmieten am Markt'] }],
  market_history: { price: [{ year: 2020, median: 1080, count: 30 }, { year: 2022, median: 1240, count: 41 }, { year: 2026, median: 1290, count: 44 }],
    rent: [{ year: 2020, median: 7.1, count: 50 }, { year: 2026, median: 8.4, count: 61 }], start_year: 2020, end_year: 2026 },
  market_dynamics: { days_on_market: 47 }, price_trend_pct: 2.6, rent_trend_pct: 2.8, bevoelkerung_trend_pct: 0.15234, plausibilitaet: ['Kaltmiete je m² unter dem Markt, bitte prüfen'] };
const MD3 = '# A) Einschätzung\nDas Haus liegt gut. Laut Sprengnetter und PriceHubble ist der Wert solide; ImmobilienScout24 zeigt 61 Angebote; der Markt ist stabil.\n\n'
  + 'Mieter ' + PERSON + ' zahlt pünktlich, Telefon 0171 2345678.\n\n# B) Lage\nRuhige Seitenstraße – gute Anbindung.\n';
const P1 = JSON.parse(JSON.stringify(P3)); P1.ref.wert_stufe = '1'; P1.cross_check = { available: false }; P1.wertermittlungsstichtag = null;
const BERICHTE = { [OID3]: [{ report_id: 901, erstellt: '2026-11-20T10:00:00Z', stufe: 3 }, { report_id: 880, erstellt: '2026-10-01T10:00:00Z', stufe: 1 }], [OID4]: [{ report_id: 901, erstellt: '2026-11-20T10:00:00Z', stufe: 3 }], [OID5]: [] };
const NUTZLAST = { 901: { data: P3, md: MD3 }, 880: { data: P1, md: '' } };
MB._setzeLeser({ berichte: async (uid, oid) => ({ ok: true, berichte: (BERICHTE[oid] || []).slice() }),
  bericht: async (uid, rid) => (NUTZLAST[rid] ? { ok: true, report_id: rid, data: JSON.parse(JSON.stringify(NUTZLAST[rid].data)), report_md: NUTZLAST[rid].md } : { ok: false, grund: 'kein Bericht' }) });
const altQ2 = POOL._q;
POOL._q = async (sql, args) => {
  if (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql) && (args[1] === 'u3' || args[1] === 'u4')) {
    const m = { [OID3]: ZEILE3, [OID4]: ZEILE4, [OID5]: ZEILE5, [OID2]: ZEILE2 };
    return m[args[0]] ? { rowCount: 1, rows: [m[args[0]]] } : { rowCount: 0, rows: [] };
  }
  return altQ2(sql, args);
};
const s4r = await ruf('objekt_steckbrief', { id: OID4 }, 'u3'), s4 = s4r.structuredContent;
const alles4 = s4r.content.map((c) => c.text).join('\n') + JSON.stringify(s4);
ok(s4.scores.anzeige === 'investor' && !/nicht gerechnet/i.test(alles4), 'Investor-Score vorhanden: nirgends „nicht gerechnet“ (Text, structuredContent, auch keine Kopf-Kachel)');
const s4b = (await ruf('objekt_steckbrief', { id: OID4 }, 'u4'));
ok(s4b.structuredContent.scores.anzeige === 'investor' && !/nicht gerechnet/i.test(s4b.content[0].text), 'ohne Plan-Merkmal, aber ohne DealPilot-Score: Investor Deal Score statt „nicht gerechnet“ (Marcels Befund auf Prod)' + (s4b.structuredContent.scores ? '' : ' ' + JSON.stringify(s4b.structuredContent).slice(0, 200)));
const z4 = s4.scores.investor_deal_score.zwei;
const soll = [].concat(RES.investment.gruppen, RES.finanzierung.gruppen), ist = [].concat(z4.investment.gruppen, z4.finanzierung.gruppen);
ok(ist.length === soll.length && ist.every((g, i) => g.kennzahlen.length === soll[i].kpis.length && g.kennzahlen.every((k) => k.gewicht != null)),
  'ALLE Kennzahlen je Gruppe (' + ist.map((g) => g.kennzahlen.length).join('/') + ') mit Gewicht, wie DealScore2 der App');
ok(ist.every((g) => g.kennzahlen.every((k) => (k.punkte == null) === !k.gewertet)) && ist.some((g) => g.kennzahlen.some((k) => k.wert != null && k.punkte != null)), 'Kennzahlen mit Wert und Punkten, Punkte genau bei gewerteten');
const g4 = s4.gesamtbewertung;
ok(g4 && g4.score.punkte === RES.score && g4.score.stufe.wort === require(B('services/rechenkerne.js')).stufe(RES.score).wort && g4.empfehlung && g4.empfehlung.text === z4.gesamt.empfehlung,
  'Gesamtbewertung: Score und Stufe == Investor Deal Score, Empfehlung == Investor-Kern (' + (g4 && g4.empfehlung ? g4.empfehlung.text : '') + ')');
const posNamen = new Set([].concat(RES.investment.positives, RES.finanzierung.positives).map((k) => k.name));
ok(g4.staerken.length > 0 && g4.staerken.length <= 5 && g4.staerken.every((t) => [...posNamen].some((n) => t.indexOf(n) === 0)) && /Investor Deal Score/.test(g4.staerken_quelle), 'Gesamtbewertung ohne Pilot-Analyse: Stärken nur aus den Kennzahlen des Kerns (ab 75 Punkte), Quelle genannt');
const s5 = (await ruf('objekt_steckbrief', { id: OID5 }, 'u4')).structuredContent;
ok(s5.gesamtbewertung === null || (!s5.gesamtbewertung.empfehlung && !s5.gesamtbewertung.staerken.length && !s5.gesamtbewertung.score), 'nichts gespeichert: keine Gesamtbewertung erfunden (Abschnitt fehlt)' + (s5.gesamtbewertung ? ' ' + JSON.stringify(s5.gesamtbewertung).slice(0, 300) : (s5.ok ? '' : ' ' + JSON.stringify(s5).slice(0, 200))));
const g3 = si.gesamtbewertung || (await ruf('objekt_steckbrief', { id: OID3 }, 'u3')).structuredContent.gesamtbewertung;
const s3 = (await ruf('objekt_steckbrief', { id: OID3 }, 'u3')).structuredContent;
/* v6100 · E1 (Marcel 04.12.2026 „alle so umsetzen“): im Bestand statt leerer Empfehlung einheitlich „Halten und optimieren“ mit Hebeln */
ok(s3.objekt.status === 'bestand' && s3.gesamtbewertung.empfehlung && s3.gesamtbewertung.empfehlung.text === 'Halten und optimieren' && s3.gesamtbewertung.bestand
  && Array.isArray(s3.gesamtbewertung.hebel) && s3.gesamtbewertung.hebel.length > 0
  && s3.scores.zielpreis == null && s3.scores.noetige_preissenkung_pct == null && s3.scores.investor_deal_score.zwei.gesamt.empfehlung === 'Halten und optimieren'
  && !/kaufen|verhandel|zielpreis/i.test(JSON.stringify(s3.gesamtbewertung.empfehlung)),
  'Bestand: keine Kaufempfehlung, kein Zielpreis, „Halten und optimieren“ mit Hebeln, dazu Ist, Soll und offene Punkte' + (s3.gesamtbewertung ? ' ' + JSON.stringify(s3.gesamtbewertung.empfehlung) : ''));
/* v6100 · E4 (Daten in v6050c zulaessige_miete): im Text steht beim Soll das Datum des gespeicherten Stands */
const t3 = (await ruf('objekt_steckbrief', { id: OID3 }, 'u3')).content[0].text;
ok(!s3.miete.soll_monat || /gespeicherter Stand vom/.test(t3), 'Steckbrief-Text: Soll-Miete mit dem Datum des gespeicherten Stands (E4)' + (s3.miete.soll_monat ? '' : ' (kein Soll am Testobjekt)'));
ok(s3.steuer && /privat|Gesellschaft|unbekannt/.test(s3.steuer.steuerart) && typeof s3.steuer.erklaerung === 'string' && !/[–;]/.test(s3.steuer.erklaerung),
  'Steckbrief: Halter und Steuerart mit Erklärung, ohne Gedankenstrich und Semikolon (E5)');
const sbP = (await ruf('objekt_steckbrief', { id: OID }, 'u1')).structuredContent;
ok(sbP.gesamtbewertung && sbP.gesamtbewertung.staerken_quelle === 'Pilot-Analyse' && sbP.gesamtbewertung.staerken[0] === 'Gute Mikrolage' && sbP.gesamtbewertung.pilot_stand === '2026-11-30' && /Stand 2026-11-30/.test(sbP.chancen_risiken_quelle),
  'Gesamtbewertung mit Pilot-Analyse: Stärken wörtlich aus der Analyse, Stand der Analyse genannt');
ok(sbP.miete.ist_je_m2 === Math.round(3150 / 420 * 100) / 100 && sbP.miete.angebotsmiete_je_m2 === 8.1 && /Angebotsmiete/.test(sbP.miete.angebotsmiete_quelle) && !/Vergleichsmiete/.test(sbP.miete.angebotsmiete_quelle),
  'Ist-Miete je m² nur Wohnungsmiete (nkm / wfl), ds2_marktmiete heißt Angebotsmiete (Markt), nicht Vergleichsmiete');
ok(!JSON.stringify(sbP.scores.ampel || []).includes('am_ziel'), 'Kennzahlen-Ampel ohne mehrdeutiges am_ziel (gemessen_an)');
/* Marktberichte im Steckbrief */
const mbl = s4.marktberichte;
ok(mbl && mbl.ok && mbl.anzahl === 1 && mbl.berichte[0].report_id === 901 && mbl.berichte[0].ergebnis.name === 'Verkehrswert' && mbl.berichte[0].ergebnis.wert === 497000
  && mbl.berichte[0].marktpreisindikation.von === 455000 && mbl.berichte[0].marktpreisindikation.bis === 571000 && mbl.berichte[0].belastbarkeit.pct === 78 && mbl.berichte[0].stichtag === '2026-11-20',
  'Steckbrief: Marktbericht mit Stufe, Stichtag, Verkehrswert (führendes Verfahren), Spanne und Belastbarkeit == Bericht');
const mbl3 = s3.marktberichte;
ok(mbl3.anzahl === 2 && mbl3.berichte[1].ergebnis.name === 'Marktpreisindikation' && mbl3.berichte[1].ergebnis.wert === 512000 && mbl3.standard_pdf === 901, 'Stufe 1: Marktpreisindikation, Standard für das PDF der neueste Stufe-3-Bericht');
ok(s5.marktberichte && s5.marktberichte.anzahl === 0 && /marktbericht_preis/.test(s5.marktberichte.hinweis), 'kein Bericht: Hinweis und Weg zur Preisansage');
/* marktbericht_anzeigen */
const ma = await ruf('marktbericht_anzeigen', { id: OID4 }, 'u3'), M = ma.structuredContent;
const maT = ma.content.map((c) => c.text).join('\n') + JSON.stringify(M);
const mlist = (await rpc('tools/list', {}, 'u3')).result.tools.find((t) => t.name === 'marktbericht_anzeigen');
ok(mlist && mlist._meta.ui.resourceUri === MB.UI_URI && mlist.annotations.readOnlyHint === true && /Wann nehmen/.test(mlist.description) && /Wann nicht/.test(mlist.description), 'marktbericht_anzeigen: in tools/list, mit Ansicht, readOnly, Wann nehmen / Wann nicht');
ok(M.ok && M.art === 'marktbericht' && !schemaFehler(mlist.outputSchema, M).length, 'marktbericht_anzeigen: Ergebnis passt zum outputSchema');
const vw = (id) => (M.verfahren.find((v) => v.id === id) || {}).wert;
/* v6120 · nur das fuehrende und das stuetzende Verfahren (Marcel 04.12.2026); die Marktpreisindikation steht unter marktpreisindikation, als Verfahren nur, wenn sie fuehrt */
ok(M.verfahren.length === 2 && vw('angebote') === undefined && M.marktpreisindikation.wert === P3.valuation.market_value.estimated
  && M.verfahren.find((v) => v.stuetzend).id === 'sachwert' && M.verfahren.find((v) => v.stuetzend).abweichung_zum_fuehrenden_pct === -5.8 && /stützend −5,8 %/.test(maT),
  'nur führend und stützend: Sachwert stützt mit −5,8 %, Marktpreisindikation nicht als Verfahren', JSON.stringify(M.verfahren.map((v) => v.id + (v.stuetzend ? '*' : ''))));
ok(vw('ertragswert') === P3.cross_check.ertragswert.value_eur && vw('sachwert') === P3.cross_check.sachwert.value_eur
  && M.ergebnis.wert === 497000 && M.ergebnis.name === 'Verkehrswert' && M.verfahren.find((v) => v.fuehrend).id === 'ertragswert', 'Werte je Verfahren == Payload, Verkehrswert aus dem führenden Verfahren (Regel des Profi-Berichts)');
ok(M.marktpreisindikation.von === 455000 && M.marktpreisindikation.bis === 571000 && M.marktpreisindikation.abschlag_pct === 5.8 && M.bodenwert.bodenrichtwert_qm === 130 && M.bodenwert.bodenwert === 79300
  && M.liegenschaftszins.pct === 3.4, 'Marktpreisindikation mit Spanne, Abschlag, Bodenrichtwert, Bodenwert, Liegenschaftszins == Payload');
ok(M.verlaeufe.kaufpreise.map((x) => x.median).join() === '1080,1240,1290' && M.verlaeufe.mieten.map((x) => x.median).join() === '7.1,8.4' && M.markt.vermarktungsdauer_tage === 47
  && M.markt.preisentwicklung_pct === 2.6 && M.region.kennzahlen[0].wert === 0.15234 && M.markt.kauf.median === 1290 && M.markt.miete.q75 === 9.6, 'Verläufe, Vermarktungsdauer, Entwicklung, Region, Quartile == Payload');
ok(M.mieten.find((x) => x.art === 'Vergleichsmiete').eur_qm === 7.8 && M.mieten.find((x) => /Angebotsmieten/.test(x.art)).eur_qm === 8.4 && M.mieten.find((x) => /Zensus/.test(x.art)).eur_qm === 6.1, 'Mieten (Vergleichsmiete, Marktmiete, Zensus) == Payload');
ok(!/sprengnetter|pricehubble|price hubble|immobilienscout|geomap/i.test(maT), 'keine Anbieternamen nach außen (Text, Auszüge, structuredContent)');
ok((maT.match(/RealEstatePilot/g) || []).length >= 1 && M.quellen.some((q) => /© by RealEstatePilot$/.test(q)) && !M.auszuege.some((a) => /RealEstatePilot/.test(a.absaetze.join(' '))), 'Pflichtnennung des Angebotsdaten-Partners nur im Quellenblock');
ok(maT.indexOf(PERSON) < 0 && maT.indexOf('0171 2345678') < 0 && /\[(Name|Mieter|Telefon) \d+\]/.test(maT), 'Schwärzung greift in den Auszügen (Name, Telefon), in Text und structuredContent');
ok(!/[–;]/.test(M.auszuege.map((a) => a.absaetze.join(' ')).join(' ') + M.verfahrenswahl.grund + M.quellen.join(' ')), 'Kundentext ohne Gedankenstrich und Semikolon (Auszüge, Grund, Quellen)');
ok(M.quellen.some((q) => /^Bodenrichtwert: BORIS-NRW/.test(q)) && M.quellen.some((q) => /Liegenschaftszinssatz: Gutachterausschuss/.test(q)) && M.quellen.some((q) => /^Regionaldaten/.test(q)) && M.quellen.some((q) => /^Zensus 2022/.test(q)), 'Quellennachweis wie im Profi-PDF (Bodenrichtwert, Register, Regionaldaten, Zensus)');
ok(JSON.stringify(M).indexOf('base64') < 0 && M.bilder.karten_im_bericht === false, 'Bilder: nur was gespeichert ist, nichts im structuredContent');
const ma2 = (await ruf('marktbericht_anzeigen', { id: OID3, report_id: 880 }, 'u3')).structuredContent;
ok(ma2.ok && ma2.report_id === 880 && ma2.stufe === 1 && ma2.ergebnis.name === 'Marktpreisindikation' && ma2.andere_berichte[0].report_id === 901, 'bestimmter Bericht per report_id (Stufe 1, Marktpreisindikation), andere Berichte zum Wechseln');
const ma3 = (await ruf('marktbericht_anzeigen', { id: OID4, report_id: 880 }, 'u3')).structuredContent;
ok(ma3.ok === false && ma3.nicht_gefunden === true, 'report_id eines anderen Objekts: abgewiesen');
const ma4 = (await ruf('marktbericht_anzeigen', { id: OID5 }, 'u4')).structuredContent;
ok(ma4.ok === false && ma4.kein_bericht === true && ma4.preis_werkzeug === 'marktbericht_preis', 'kein Bericht: Hinweis auf marktbericht_preis, nichts erfunden');
ok((await ruf('marktbericht_anzeigen', { id: OID4 }, 'u2')).isError === true, 'Free: marktbericht_anzeigen abgewiesen');
/* pdf_erstellen mit report_id */
const PDF = require(B('services/telegramPdfService.js')); const pdfAlt = { v: PDF.verfuegbar, e: PDF.erzeugen }; let pdfArg = null;
PDF.verfuegbar = () => true; PDF.erzeugen = async (uid, art, oid, rid) => { pdfArg = { art, oid, rid }; return { pdf: Buffer.from('%PDF-1.4'), dateiname: 'Marktbericht.pdf' }; };
const markt = require(B('services/telegramMarktService.js')); const bAlt = markt.berichte; markt.berichte = async (uid, oid) => ({ ok: true, berichte: (BERICHTE[oid] || []).slice() });
const p1 = JSON.parse((await ruf('pdf_erstellen', { art: 'marktbericht', id: OID3, report_id: 880 }, 'u3')).content[0].text);
const p2 = JSON.parse((await ruf('pdf_erstellen', { art: 'marktbericht', id: OID4, report_id: 880 }, 'u3')).content[0].text);
const p3 = JSON.parse((await ruf('pdf_erstellen', { art: 'marktbericht', id: OID3 }, 'u3')).content[0].text);
ok(p1.ok && pdfArg && p2.ok === false && p2.nicht_gefunden && p3.ok && pdfArg.rid === null, 'pdf_erstellen: report_id wird durchgereicht (nur Berichte des Objekts), ohne report_id wählt der Profi-Bericht (neuester Stufe 3)');
PDF.verfuegbar = pdfAlt.v; PDF.erzeugen = pdfAlt.e; markt.berichte = bAlt;
ok(/data-mb-zeigen/.test(html) && /data-mb-pdf/.test(html) && /data-mb-preis/.test(html) && /function marktbericht\(e\)/.test(html) && /Gesamtbewertung/.test(html) && /class="hero"|'<div class="hero">|class="hero' +/.test(html),
  'Ansicht: Kopf mit Titelbild, Gesamtbewertung, Marktberichte mit Anzeigen, Als PDF, Preis anzeigen, Marktbericht-Ansicht');
ok(MB.satz('A – B; C 3–5') === 'A, B, C 3 bis 5' && MB.ohneAnbieter('Sprengnetter') !== 'Sprengnetter', 'Gegenprobe: satz() und ohneAnbieter() greifen');
if (dumpArg) { const d = dumpArg.slice(7); fs.writeFileSync(path.join(d, 'steckbrief-v6050.json'), JSON.stringify({ e: s4, meta: null })); fs.writeFileSync(path.join(d, 'steckbrief-bestand-v6050.json'), JSON.stringify({ e: sbP, meta: null }));
  fs.writeFileSync(path.join(d, 'marktbericht-v6050.json'), JSON.stringify({ e: M, meta: null })); fs.writeFileSync(path.join(d, 'ohne-bericht-v6050.json'), JSON.stringify({ e: s5, meta: null })); }
void g3;

/* ── v6050c · Marcels zweite Rückmeldung: Zusammensetzung, Finanzierung, Kennzahlen je Stufe, Cockpit-Teile, Auswertungen ── */
console.log('A4 · v6050c Steckbrief breiter, Finanzierung, Stufen, Auswertungen');
const st6 = sbP.stufen;
const zW = (k, s) => (st6.zeilen.find((z) => z.kennzahl === k) || { werte: {} }).werte[s];
ok(st6 && st6.spalten.map((x) => x.key).join() === 'heute,mieterhoehung' && zW('Kaltmiete im Monat', 'heute') === 3150 && zW('Kaltmiete im Monat', 'mieterhoehung') === 3450
  && zW('Bruttorendite', 'mieterhoehung') === 8.6 && zW('DSCR', 'heute') === 1.31 && st6.stand === '2026-11-30', 'Kennzahlen je Stufe == _potenzial (Kaltmiete, Rendite, DSCR je Stufe, Stand 30.11.2026)');
ok(/nicht am Objekt gespeichert/.test(st6.zielerreichung_hinweis), 'Zielerreichung in Prozent nicht erfunden (rechnet nur die App), Hinweis steht da');
ok(sbP.finanzierung.dscr === 1.31 && sbP.finanzierung.ltv_pct === 80 && sbP.finanzierung.restschuld_bindungsende === 310000 && sbP.finanzierung.bindung_ende === '2034-12' && Array.isArray(sbP.jahre),
  'Finanzierung: DSCR, LTV, Restschuld und Zinsbindung wie gespeichert, Plan gegen Ist je Jahr aus planGegenIst (Objekt-Cockpit)');
const awT = (sbP.auswertungen || []).map((a) => a.titel);
ok(['Haus & Unterlagen', 'Wert & Lage', 'Steuern', 'Jahresabgleich', 'Objekt-Cockpit'].every((t) => awT.indexOf(t) >= 0) && sbP.auswertungen.find((a) => a.titel === 'Jahresabgleich').werkzeug === 'jahresabgleich_gefuehrt',
  'Auswertungen im Bestand: Haus & Unterlagen, Wert & Lage, Steuern, Jahresabgleich (geführt), Objekt-Cockpit');
ok((s4.auswertungen || []).every((a) => a.titel !== 'Jahresabgleich') && s4.auswertungen.find((a) => a.titel === 'Wert & Lage').werkzeug === 'marktbericht_anzeigen', 'im Ankauf kein Jahresabgleich, Wert & Lage öffnet den vorhandenen Marktbericht');
ok(/function zusammensetzung\(sc\)/.test(html) && /function finanzHtml\(e\)/.test(html) && /function stufenHtml\(st, ex\)/.test(html) && /function jahresabgleich\(e\)/.test(html) && /\.w\{padding:16px;max-width:none/.test(html)
  && /@container \(max-width:470px\)/.test(html), 'Ansicht: volle Breite, Zusammensetzung, Finanzierung, Kennzahlen je Stufe, Jahresabgleich, schmale Karten ohne Balkenspalte');
if (dumpArg) { const d = dumpArg.slice(7); fs.writeFileSync(path.join(d, 'steckbrief-bestand-v6050.json'), JSON.stringify({ e: sbP, meta: null })); }

/* ── A5 · v6200 · Marktbericht im Aufbau des Profi-PDFs (marktbericht-v6200.html), mit und ohne Objekt, Liste der Berichte ──
   Marcel 06.12.2026: „dass er so dargestellt wird wie das PDF, nur in Claude“. Maßstab ist das PDF-HTML selbst: DpProfi._html() der App
   (frontend/js/marktbericht-profi.js mit marktbericht-profi-daten.js, im vm-Fenster wie im Browser) gegen structuredContent.profi. */
console.log('A5 · v6200 Marktbericht wie das PDF (Ansicht, ohne Objekt, Liste, PDF-HTML)');
{
const vmA5 = vmMod.default;
const CRLF = new RegExp('\r\n', 'g');
function pdfFenster() {
  const w = { console, location: { origin: 'https://app.example' } }; w.window = w; w.self = w;
  const ctx = vmA5.createContext(w);
  for (const f of ['frontend/js/marktbericht-profi-daten.js', 'frontend/js/marktbericht-profi.js']) new vmA5.Script(fs.readFileSync(path.join(WURZEL, f), 'utf8').replace(CRLF, '\n'), { filename: f }).runInContext(ctx);
  return ctx;
}
const PDFW = pdfFenster();
/** Das PDF-HTML eines Berichts, wie der PDF-Dienst es druckt (ohne Karten, Zonen und Fotos, die holt nur der Browser) */
function pdfHtml(p, md, id) { return PDFW.DpProfi._html({ id: id, p: JSON.parse(JSON.stringify(p)), md: md || '', erstellt: '2026-12-01T10:00:00Z', obj: {}, fotos: [], karteNah: null, karteFern: null, karteTitel: null, brwZonen: null, logo: null, marke: {} }); }
const ent = (t) => String(t == null ? '' : t).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
/** Kernzahlen aus dem PDF-HTML: Ergebnis (Name, Wert), Stützend-Kachel, Spanne, führendes Verfahren, Satz zum stützenden */
function ausPdf(h) {
  const g = (re) => { const m = re.exec(h); return m ? m.slice(1).map(ent) : null; };
  const hl = g(/<div class="kpi hl"><div class="kl">(.*?)<\/div><div class="kw">(.*?)<\/div>/);
  const st = g(/<div class="kpi"><div class="kl">((?:Stützend|Zur Plausibilisierung) · [^<]*)<\/div><div class="kw">(.*?)<\/div><div class="ks">(.*?)<\/div>/);
  const sp = g(/<div class="spl"><span>[^<]*<\/span><span>([^<]*)<\/span>/);
  const fn = g(/<div class="fuehrt-n">(.*?)<\/div>/);
  const fd = g(/<div class="fuehrt-n">[^<]*<\/div><p>[\s\S]*?<\/p>(?:<p class="det">([^<]*)<\/p>)?<\/div>/);
  const h2 = g(/<div class="eyebrow">Abschnitt 01<\/div><h2>(.*?)<\/h2>/);
  return { ergebnis: hl ? hl.join(' | ') : null, stuetzend: st ? st.join(' | ') : null, spanne: sp ? sp[0] : null, fuehrend: fn ? fn[0] : null, stuetzSatz: fd ? fd[0] : null, h2: h2 ? h2[0] : null };
}
const fmtE = (w) => (w == null ? '–' : Math.round(w).toLocaleString('de-DE') + ' €');
/** dieselben Kernzahlen aus der Ansicht (structuredContent.profi) */
function ausAnsicht(P) {
  const k0 = P.kacheln[0], ks = P.kacheln.find((k) => k.art === 'stuetzend');
  return { ergebnis: [k0.kl, k0.kw].join(' | '), stuetzend: ks ? [ks.kl, ks.kw, ks.ks].join(' | ') : null, spanne: P.spanne ? P.spanne.text : null,
    fuehrend: P.fuehrend ? P.fuehrend.titel : null, stuetzSatz: P.fuehrend && P.fuehrend.stuetzend ? P.fuehrend.stuetzend : null, h2: P.ergebnis.name + ' ' + fmtE(P.ergebnis.wert) };
}
function vergleiche(a, b) { return ['ergebnis', 'stuetzend', 'spanne', 'fuehrend', 'stuetzSatz', 'h2'].filter((k) => (a[k] || null) !== (b[k] || null)).map((k) => k + ': Ansicht „' + a[k] + '“, PDF „' + b[k] + '“'); }

const MBv = require(B('services/mcp/marktbericht.js'));
const ltools = (await rpc('tools/list', {}, 'u3')).result.tools;
const tA = ltools.find((t) => t.name === 'marktbericht_anzeigen'), tL = ltools.find((t) => t.name === 'marktberichte_liste');
ok(tA && tL && tA._meta.ui.resourceUri === 'ui://dealpilot/marktbericht-v6400.html' && tL._meta.ui.resourceUri === tA._meta.ui.resourceUri && tA._meta['openai/outputTemplate'] === tA._meta.ui.resourceUri
  && !(tA.inputSchema.required || []).includes('id') && tL.annotations.readOnlyHint === true && /OHNE Objekt/.test(tA.description) && /Wann nicht/.test(tL.description),
  'marktbericht_anzeigen und marktberichte_liste: eigene Ansicht marktbericht-v6200, id nicht mehr Pflicht (ohne Objekt per report_id), readOnly');
const rr = (await rpc('resources/read', { uri: MBv.UI_URI })).result.contents[0];
ok(rr.mimeType === 'text/html;profile=mcp-app' && rr._meta.ui.csp && !htmlFehler(rr.text).length && !/(fill|stroke|stop-color)="var\(/.test(rr.text) && /data-a="pdf"/.test(rr.text) && /In DealPilot öffnen/.test(rr.text) && /<details class="rw/.test(rr.text),
  'Ansicht: keine Fremdquellen, kein var() in SVG-Attributen, Knöpfe „PDF öffnen“ und „In DealPilot öffnen“, Rechenwege aufklappbar' + (htmlFehler(rr.text).length ? ' ' + htmlFehler(rr.text).join(', ') : ''));
/* mit Objekt: derselbe erfundene Bericht wie A3 (P3, MD3) */
const A5m = (await ruf('marktbericht_anzeigen', { id: OID4 }, 'u3')).structuredContent;
const vgl1 = vergleiche(ausAnsicht(A5m.profi), ausPdf(pdfHtml(P3, MD3, 901)));
ok(A5m.ok && A5m.profi && !vgl1.length, 'mit Objekt: Ergebnis, Stützend-Kachel, Spanne, führend und stützend in Ansicht und PDF-HTML gleich' + (vgl1.length ? ': ' + vgl1.join('; ') : ' (' + ausAnsicht(A5m.profi).ergebnis + ')'));
ok(A5m.profi.ergebnis.wert === A5m.ergebnis.wert && A5m.profi.kacheln[0].kw === '497.000 €' && A5m.profi.spanne.vLo === 468000 && A5m.profi.spanne.vHi === 497000
  && A5m.profi.balken.zeilen.length === 2 && A5m.profi.rechenwege && A5m.profi.mietband === null && Array.isArray(A5m.profi.einschaetzung),
  'Ansicht-Daten: Ergebnis == Verfahrensliste, Spanne 468.000 bis 497.000, zwei Balken, Rechenwege und KI-Text vorhanden');
ok(A5m.quellen.join('|') === A5m.profi.quellen.join('|') && A5m.profi.quellen.some((q) => /© by RealEstatePilot$/.test(q)) && !/sprengnetter|pricehubble|immobilienscout/i.test(JSON.stringify(A5m.profi)),
  'Quellen wie im PDF, Pflichtnennung nur dort, keine Anbieternamen in der Ansicht');
ok(typeof A5m.so_sagen === 'string' && /eingeblendet/.test(A5m.so_sagen) && /497\.000 Euro/.test(A5m.so_sagen) && !/[–;]/.test(A5m.so_sagen), 'so_sagen: kurze Zusammenfassung mit Ergebnis, ohne „–“ und „;“ (' + A5m.so_sagen + ')');
/* ohne Objekt: Bericht nur per report_id aus der Liste des Kontos (Marktpreisindikation ohne Objekt) */
const KONTO = { u3: [{ report_id: 777, erstellt: '2026-12-02T09:00:00Z', stufe: 1, adresse: 'Freiweg 3, 32052 Herford', objekt_ref: null, wert: 512000 },
  { report_id: 901, erstellt: '2026-11-20T10:00:00Z', stufe: 3, adresse: 'Prüferweg 7, 32052 Herford', objekt_ref: OID4, wert: 512000 }] };
NUTZLAST[777] = { data: P1, md: '# A) Einschätzung\nRuhige Lage, stabile Nachfrage.\n' };
MB._setzeLeser({ berichte: async (uid, oid) => ({ ok: true, berichte: (oid === '' ? (KONTO[uid] || []) : (BERICHTE[oid] || [])).slice() }),
  bericht: async (uid, rid) => (NUTZLAST[rid] && (uid === 'u3') ? { ok: true, report_id: rid, data: JSON.parse(JSON.stringify(NUTZLAST[rid].data)), report_md: NUTZLAST[rid].md } : { ok: false, grund: 'kein Bericht' }) });
const A5o = (await ruf('marktbericht_anzeigen', { report_id: 777 }, 'u3')).structuredContent;
const vgl2 = vergleiche(ausAnsicht(A5o.profi), ausPdf(pdfHtml(P1, NUTZLAST[777].md, 777)));
ok(A5o.ok && A5o.ohne_objekt === true && A5o.id === null && A5o.pdf.argumente.id === undefined && A5o.pdf.argumente.report_id === 777 && !vgl2.length,
  'ohne Objekt (Marktpreisindikation): Ansicht per report_id, PDF ohne id, Zahlen wie im PDF-HTML' + (vgl2.length ? ': ' + vgl2.join('; ') : ' (' + ausAnsicht(A5o.profi).ergebnis + ')'));
const A5o2 = (await ruf('marktbericht_anzeigen', { report_id: 901 }, 'u3')).structuredContent;
ok(A5o2.ok && A5o2.ohne_objekt === false && A5o2.id === OID4, 'Bericht mit Objekt nur per report_id: das Objekt des Kontos wird erkannt (Titelbild, PDF mit id)');
const A5f = (await ruf('marktbericht_anzeigen', { report_id: 4711 }, 'u3')).structuredContent, A5f2 = (await ruf('marktbericht_anzeigen', { report_id: 777 }, 'u4')).structuredContent;
const A5f3 = (await ruf('marktbericht_anzeigen', {}, 'u3')).structuredContent;
ok(A5f.ok === false && A5f.nicht_gefunden && A5f2.ok === false && A5f3.ok === false && /report_id/.test(A5f3.hinweis), 'nur eigene Berichte: fremde bzw. unbekannte report_id abgewiesen, ohne id und report_id ein Hinweis');
const A5l = await ruf('marktberichte_liste', {}, 'u3'), A5ls = A5l.structuredContent;
ok(A5ls.ok && A5ls.anzahl === 2 && A5ls.ohne_objekt === 1 && A5ls.berichte[0].report_id === 777 && A5ls.berichte[0].mit_objekt === false && A5ls.berichte[1].objekt_id === OID4
  && /Marktberichte \(2\)/.test(A5l.content[0].text) && /2 Marktberichte/.test(A5ls.so_sagen), 'marktberichte_liste: alle Berichte des Kontos, mit und ohne Objekt, neueste zuerst, Text und so_sagen');
ok(/data-rid=/.test(rr.text) && /marktbericht_anzeigen/.test(rr.text), 'Liste in der Ansicht: Klick ruft marktbericht_anzeigen mit report_id (und id bei Berichten mit Objekt)');
/* pdf_erstellen ohne Objekt */
{
  const PDF2 = require(B('services/telegramPdfService.js')); const alt2 = { v: PDF2.verfuegbar, e: PDF2.erzeugen }; let arg2 = null;
  PDF2.verfuegbar = () => true; PDF2.erzeugen = async (uid, art, oid, rid) => { arg2 = { art, oid, rid }; return { pdf: Buffer.from('%PDF-1.4'), dateiname: 'Marktbericht.pdf' }; };
  const mk = require(B('services/telegramMarktService.js')); const bA = mk.berichte; mk.berichte = async (uid, oid) => ({ ok: true, berichte: (oid === '' ? (KONTO[uid] || []) : (BERICHTE[oid] || [])).slice() });
  const q1 = JSON.parse((await ruf('pdf_erstellen', { art: 'marktbericht', report_id: 777 }, 'u3')).content[0].text);
  const q2 = JSON.parse((await ruf('pdf_erstellen', { art: 'marktbericht', report_id: 4711 }, 'u3')).content[0].text);
  ok(q1.ok && arg2 && arg2.oid === null && arg2.rid === 777 && q2.ok === false && q2.nicht_gefunden, 'pdf_erstellen ohne Objekt: nur mit report_id eines eigenen Berichts, Profi-PDF ohne Objekt');
  PDF2.verfuegbar = alt2.v; PDF2.erzeugen = alt2.e; mk.berichte = bA;
}
/* Gegenprobe: ein abweichender Wert im PDF fällt auf */
const P3x = JSON.parse(JSON.stringify(P3)); P3x.cross_check.ertragswert.value_eur = 498000;
ok(vergleiche(ausAnsicht(A5m.profi), ausPdf(pdfHtml(P3x, MD3, 901))).length >= 2, 'Gegenprobe: anderer Ertragswert im PDF-HTML wird als Abweichung erkannt (ROT)');
/* Datenaufbereitung: Backend nutzt die gespiegelte Datei, Byte für Byte dieselbe wie im Frontend */
ok(fs.readFileSync(B('generated/rechenkerne/marktbericht-profi-daten.js'), 'utf8').replace(CRLF, '\n') === fs.readFileSync(path.join(WURZEL, 'frontend/js/marktbericht-profi-daten.js'), 'utf8').replace(CRLF, '\n'),
  'Backend liest dieselbe Datenaufbereitung wie das PDF (gespiegelte marktbericht-profi-daten.js gleich der Quelle)');
MB._setzeLeser({ berichte: async (uid, oid) => ({ ok: true, berichte: (BERICHTE[oid] || []).slice() }),
  bericht: async (uid, rid) => (NUTZLAST[rid] ? { ok: true, report_id: rid, data: JSON.parse(JSON.stringify(NUTZLAST[rid].data)), report_md: NUTZLAST[rid].md } : { ok: false, grund: 'kein Bericht' }) });
if (dumpArg) { const d = dumpArg.slice(7); fs.writeFileSync(path.join(d, 'marktbericht-v6200.json'), JSON.stringify({ e: A5m, meta: null })); fs.writeFileSync(path.join(d, 'marktbericht-ohne-v6200.json'), JSON.stringify({ e: A5o, meta: null })); fs.writeFileSync(path.join(d, 'marktberichte-liste-v6200.json'), JSON.stringify({ e: A5ls, meta: null })); }
globalThis.__mbFaelle = { mit: A5m, ohne: A5o, liste: A5ls, pdfMit: pdfHtml(P3, MD3, 901), pdfOhne: pdfHtml(P1, NUTZLAST[777].md, 777) };
globalThis.__mbHilfen = { pdfHtml, ausPdf, ausAnsicht, vergleiche };
}

/* ── Gegenproben ── */
const kaputt = Object.assign({}, S); delete kaputt.art;
ok(schemaFehler(mein.objekt_steckbrief.outputSchema, kaputt).length > 0, 'Gegenprobe: Ergebnis ohne art verletzt das Schema (ROT erkannt)');
const mitFoto = V.antwort('objekt_steckbrief', Object.assign({}, S, { foto: THUMB }), null);
ok(JSON.stringify(mitFoto.structuredContent).indexOf('base64') >= 0, 'Gegenprobe: ein Foto im Ergebnis würde im structuredContent auffallen (Prüfung oben wirkt)');
ok(!/[–]/.test(V.WERKZEUGE.map((w) => w.beschreibung).join(' ')), 'Werkzeugtexte ohne Gedankenstrich');

/* ── K · v6190 · Kopf des Steckbriefs im Sandbox-Rahmen wie in Claude (CSP aus _meta.ui.csp, Host-Handshake, Foto über _meta) ──
   Befund Marcel 04.12.2026: „oben mit Bild und so“ kaputt. Gemessen: bei 700 px Ansichtsbreite blieben dem Text 56 px. */
async function kopfImBrowser() {
  console.log('K · v6190 Kopf des Steckbriefs im Sandbox-Rahmen (Chrome, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), os = await import('node:os'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = V.ressourceLesen(V.UI_URI, 'https://app.staging.dealpilot.immo').contents[0], csp = res._meta.ui.csp;
  /* CSP so, wie der Host sie aus _meta.ui.csp baut (MCP Apps 2026-01-26): nichts außer Inline, data: und den erklärten Domains */
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self' " + csp.resourceDomains.join(' ') + "; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const FALL = { drei: s4, eins: sbP };
  const HOST = (fx, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];
function foto(){const c=document.createElement('canvas');c.width=320;c.height=240;const x=c.getContext('2d');x.fillStyle='#8fb3d9';x.fillRect(0,0,320,240);x.fillStyle='#7a6a55';x.fillRect(60,90,200,130);return c.toDataURL('image/jpeg',0.7);}
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(fx)},_meta:{'dealpilot/foto':foto()}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/(drei|eins)\/(light|dark)$/.exec(req.url);
    if (m) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(FALL[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mv-chrome-'));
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
  const MESS = `(()=>{const d=${D};const h=d.querySelector('.hero');if(!h)return null;const r=(e)=>{if(!e)return null;const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom,w:b.width,h:b.height}};
const img=h.querySelector('.bild img');return {vw:d.documentElement.clientWidth,sw:d.documentElement.scrollWidth,hero:r(h),bild:r(h.querySelector('.bild')),img:!!img&&img.complete&&img.naturalWidth>0&&img.getBoundingClientRect().width>40,
txt:r(h.querySelector('.txt')),h1:r(h.querySelector('h1')),h1zeile:parseFloat(getComputedStyle(h.querySelector('h1')).lineHeight),ring:r(h.querySelector('.ringzone')),ringe:[...h.querySelectorAll('.ring')].map(r),csp:window.__csp,fehler:window.__fehler}})()`;
  const schnitt = (a, b) => !!(a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1);
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.hero .txt')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 250));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); return Object.assign(m, { ausnahmen: ausnahmen.slice() });
  }
  /* ein Kopf ist sauber: geladen, keine CSP-Sperre, kein Skriptfehler, Foto da, Text mindestens 240 px (bzw. 45 % bei schmaler Ansicht),
     Titel höchstens zwei Zeilen, Bild, Text und Ringe überlappen nicht, Ringe innerhalb des Kopfes, kein waagrechter Überlauf, Kopf höchstens 620 px hoch */
  function maengel(m) {
    if (!m || m.fehlt) return ['Kopf fehlt'];
    const f = [];
    if (m.csp.length) f.push('CSP sperrt ' + m.csp.join(', '));
    if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(', '));
    if (!m.img) f.push('Foto nicht sichtbar');
    if (m.txt.w < Math.min(240, m.hero.w * 0.45)) f.push('Text nur ' + Math.round(m.txt.w) + ' px breit');
    if (m.h1.h > m.h1zeile * 2 + 2) f.push('Titel über zwei Zeilen (' + Math.round(m.h1.h) + ' px)');
    if (schnitt(m.bild, m.txt) || schnitt(m.txt, m.ring) || schnitt(m.bild, m.ring)) f.push('Teile überlappen');
    if (m.ringe.some((x) => x.r > m.hero.r + 1 || x.l < m.hero.l - 1)) f.push('Ring ragt aus dem Kopf');
    if (m.sw > m.vw) f.push('waagrechter Überlauf ' + m.sw + ' > ' + m.vw);
    if (m.hero.h > 620) f.push('Kopf ' + Math.round(m.hero.h) + ' px hoch');
    return f;
  }
  try {
    for (const fall of ['drei', 'eins']) for (const thema of ['light', 'dark']) for (const b of [1280, 800, 700, 600, 390]) {
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length, 'Kopf ' + (fall === 'drei' ? 'drei Ringe' : 'ein Ring') + ', ' + (thema === 'dark' ? 'dunkel' : 'hell') + ', ' + b + ' px: '
        + (f.length ? f.join('; ') : 'Foto, Text ' + Math.round(m.txt.w) + ' px, Kopf ' + Math.round(m.hero.h) + ' px hoch, ohne Überlauf und CSP-Sperre'));
    }
    /* Gegenprobe: ohne die Container-Stufen (Stand vor v6190) wird der Kopf bei 700 px ROT */
    ansicht = res.text.replace('.heroz{container-type:inline-size}', '');
    const g = maengel(await messen('drei', 'light', 700));
    ok(g.some((x) => /^Text nur/.test(x)), 'Gegenprobe: Kopf ohne Container-Stufen bei 700 px wird ROT (' + g.join('; ') + ')');
    /* Gegenprobe: eine Fremdquelle sperrt die CSP, und die Probe sieht das */
    ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    const g2 = maengel(await messen('drei', 'light', 1280));
    ok(g2.some((x) => /^CSP sperrt/.test(x)), 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt (' + g2.join('; ').slice(0, 120) + ')');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
/* ── K2 · v6200 · Marktbericht-Ansicht im Sandbox-Rahmen wie in Claude (CSP aus _meta.ui.csp), 1280/800/700/600/390, hell und dunkel ──
   Mit Objekt (Titelbild über _meta), ohne Objekt, Liste. Je Fall: keine CSP-Sperre, kein Skriptfehler, kein waagrechter Überlauf (auch mit
   aufgeklappten Rechenwegen), Zahlen im DOM == PDF-HTML (Ergebnis, Stützend-Kachel, Spanne, führend, stützend). --bilder=<ordner> legt
   Bildschirmfotos ab (nicht committen). Gegenproben: Fremdquelle wird gesperrt, eine zu breite Tabelle wird als Überlauf erkannt. */
async function marktberichtImBrowser(faelle, hilfen, MBv, praefix) {
  console.log('K2 · v6200 Marktbericht-Ansicht im Sandbox-Rahmen (Chrome, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), os = await import('node:os'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const bilderArg = process.argv.find((x) => x.indexOf('--bilder=') === 0), bilder = bilderArg ? bilderArg.slice(9) : null;
  if (bilder) fs.mkdirSync(bilder, { recursive: true });
  const res = V.ressourceLesen(MBv.UI_URI, 'https://app.staging.dealpilot.immo').contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self' " + csp.resourceDomains.join(' ') + "; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const FALL = { mit: faelle.mit, ohne: faelle.ohne, liste: faelle.liste };
  const HOST = (fx, thema, mitFoto) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];
function foto(){const c=document.createElement('canvas');c.width=480;c.height=320;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,320);g.addColorStop(0,'#9cc0e4');g.addColorStop(1,'#dfe8f1');x.fillStyle=g;x.fillRect(0,0,480,320);x.fillStyle='#8a7560';x.fillRect(90,120,300,170);x.fillStyle='#5b4a3c';x.beginPath();x.moveTo(70,125);x.lineTo(240,40);x.lineTo(410,125);x.fill();x.fillStyle='#e8e2d4';for(let i=0;i<4;i++)x.fillRect(120+i*65,160,40,45);return c.toDataURL('image/jpeg',0.8);}
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(fx)},_meta:${mitFoto ? "{'dealpilot/foto':foto()}" : '{}'}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/(mit|ohne|liste)\/(light|dark)$/.exec(req.url);
    if (m) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(FALL[m[1]], m[2], m[1] === 'mit')); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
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
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const t=(s)=>{const e=d.querySelector(s);return e?e.textContent.replace(/\\s+/g,' ').trim():null};
d.querySelectorAll('details').forEach((x)=>x.open=true);
const vw=d.documentElement.clientWidth;let breit=[];d.querySelectorAll('body *').forEach((e)=>{const b=e.getBoundingClientRect();if(b.width>0&&(b.right>vw+1||b.left<-1)&&!e.closest('.tw'))breit.push(e.tagName+'.'+String(e.className).slice(0,20)+' '+Math.round(b.right))});
const k0=d.querySelector('.kpi.hl'),ks=d.querySelector('[data-kachel="stuetzend"]');
return {vw:vw,sw:d.documentElement.scrollWidth,breit:breit.slice(0,4),csp:window.__csp,fehler:window.__fehler,liste:d.querySelectorAll('.liste .zeile').length,
ergebnis:k0?[k0.querySelector('.kl').textContent,k0.querySelector('.kw').textContent].join(' | '):null,
stuetzend:ks?[ks.querySelector('.kl').textContent,ks.querySelector('.kw').textContent,ks.querySelector('.ks').textContent].join(' | '):null,
spanne:t('#mb-spanne .spl span:nth-child(2)'),fuehrend:t('.fuehrt-n'),stuetzSatz:t('#mb-stuetzend'),h2:t('#mb-ergebnis'),foto:!!(d.querySelector('.rechts img')&&d.querySelector('.rechts img').naturalWidth>0),
h:Math.ceil(d.documentElement.scrollHeight)}})()`;
  async function messen(fall, thema, breite, bild) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.seite')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice();
    if (bild && bilder) {
      await new Promise((r) => setTimeout(r, 250));
      const hoch = await js("document.getElementById('f').getBoundingClientRect().height");
      const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: breite, height: Math.min(16000, Math.ceil(hoch || 900)), scale: 1 } });
      if (s.result && s.result.data) fs.writeFileSync(path.join(bilder, bild + '.png'), Buffer.from(s.result.data, 'base64'));
    }
    return m;
  }
  const pdfMit = hilfen.ausPdf(faelle.pdfMit), pdfOhne = hilfen.ausPdf(faelle.pdfOhne);
  function maengel(m, pdf) {
    if (!m || m.fehlt) return ['Ansicht fehlt'];
    const f = [];
    if (m.csp.length) f.push('CSP sperrt ' + m.csp.join(', '));
    if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(', '));
    if (m.sw > m.vw) f.push('waagrechter Überlauf ' + m.sw + ' > ' + m.vw);
    if (m.breit.length) f.push('ragt hinaus: ' + m.breit.join(', '));
    if (pdf) ['ergebnis', 'stuetzend', 'spanne', 'fuehrend', 'stuetzSatz', 'h2'].forEach((k) => { if ((m[k] || null) !== (pdf[k] || null)) f.push(k + ' Ansicht „' + m[k] + '“ statt PDF „' + pdf[k] + '“'); });
    return f;
  }
  try {
    for (const fall of ['mit', 'ohne', 'liste']) for (const thema of ['light', 'dark']) for (const b of [1280, 800, 700, 600, 390]) {
      const bild = (fall === 'liste' && b !== 1280 && b !== 390) ? null : (praefix || 'marktbericht-') + fall + '-' + b + (thema === 'dark' ? '-dunkel' : '');
      const m = await messen(fall, thema, b, bild), f = maengel(m, fall === 'mit' ? pdfMit : fall === 'ohne' ? pdfOhne : null);
      if (fall === 'mit' && !m.foto) f.push('Titelbild fehlt');
      if (fall === 'liste' && m.liste !== faelle.liste.berichte.length) f.push('Liste zeigt ' + m.liste + ' Zeilen');
      ok(!f.length, 'Marktbericht ' + fall + ', ' + (thema === 'dark' ? 'dunkel' : 'hell') + ', ' + b + ' px: ' + (f.length ? f.join('; ') : (fall === 'liste' ? m.liste + ' Berichte' : 'Zahlen wie PDF (' + m.ergebnis + ')') + ', ohne Überlauf und CSP-Sperre, ' + m.h + ' px hoch'));
    }
    ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    const g1 = maengel(await messen('mit', 'light', 1280), null);
    ok(g1.some((x) => /^CSP sperrt/.test(x)), 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt');
    ansicht = res.text.replace('</body>', '<div style="width:2000px;height:4px"></div></body>');
    const g2 = maengel(await messen('mit', 'light', 700), null);
    ok(g2.some((x) => /Überlauf|ragt hinaus/.test(x)), 'Gegenprobe: ein zu breites Element bei 700 px wird als Überlauf erkannt');
    ansicht = res.text.replace("return '<div class=\"kpi' + (k.hl", "if (k.hl) k = Object.assign({}, k, { kw: '1 €' }); return '<div class=\"kpi' + (k.hl");
    const g3 = maengel(await messen('mit', 'light', 1280), pdfMit);
    ok(g3.some((x) => /^ergebnis/.test(x)), 'Gegenprobe: ein anderer Wert in der Ergebnis-Kachel wird gegen das PDF-HTML erkannt');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) { if (!process.argv.includes('--nur-marktbericht')) await kopfImBrowser(); await marktberichtImBrowser(globalThis.__mbFaelle, globalThis.__mbHilfen, require(B('services/mcp/marktbericht.js'))); }

/* ── S · v6200 · echte Staging-Berichte, NUR GELESEN: je ein ETW-, EFH- und MFH-Bericht der Stufe 3 und eine Marktpreisindikation ohne
   Objekt. Im Container läuft das ECHTE marktbericht_anzeigen (nur report_id), hier wird aus der gelesenen Nutzlast das PDF-HTML gebaut
   (DpProfi._html wie der PDF-Dienst). Verkehrswert bzw. Ergebnis, Stützend-Kachel, Spanne, führend und stützend müssen gleich sein. */
if (process.argv.includes('--staging-berichte')) {
  console.log('S · v6200 echte Staging-Berichte (nur gelesen): Ansicht gegen PDF-HTML');
  const server = 'root@116.203.214.11';
  const SQL = "select k, id, user_id from (select distinct on (k) k, id, user_id from (select case when lower(payload->'ref'->>'property_type') in ('wohnung','etw') then 'ETW' "
    + "when lower(payload->'ref'->>'property_type') in ('haus','efh','zfh','dhh','rh') then 'EFH' when lower(payload->'ref'->>'property_type') = 'mfh' then 'MFH' end k, id, user_id "
    + "from mb.market_reports r where payload->'ref'->>'wert_stufe' = '3' and user_id is not null and (payload->'cross_check'->>'available')::boolean) x where k is not null order by k, id desc) a "
    + "union all select * from (select 'OHNE', id, user_id from mb.market_reports r where payload->'ref'->>'wert_stufe' = '1' and user_id is not null "
    + "and not exists (select 1 from mb.object_snapshots s where s.report_id = r.id and s.external_ref is not null) "
    /* nur Konten, die auch einen Stufe-3-Bericht haben (ein gelöschtes Konto liefert sonst „User no longer exists“) */
    + "and user_id in (select user_id from mb.market_reports where payload->'ref'->>'wert_stufe' = '3') order by id desc limit 1) b";
  const q = spawnSync('ssh', [server, 'docker exec -i dealpilot-mb-db psql -U mb marktbericht -At -F "|"'], { input: SQL + ';', encoding: 'utf8', timeout: 60000 });
  const auswahl = String(q.stdout || '').trim().split('\n').filter(Boolean).map((z) => { const t = z.split('|'); return { k: t[0], rid: Number(t[1]), uid: t[2] }; });
  ok(auswahl.length >= 3 && ['ETW', 'EFH', 'MFH'].every((k) => auswahl.some((a) => a.k === k)), 'Staging: Berichte gewählt (' + auswahl.map((a) => a.k + ' ' + a.rid).join(', ') + ')');
  const code = 'const AUF = ' + JSON.stringify(auswahl) + ';\n' + `
const MB = require('/app/src/services/mcp/marktbericht');
const L = require('/app/src/services/telegramMarktService');
(async () => {
  const aus = {};
  for (const a of AUF) {
    const ctx = { userId: a.uid, merkeObjekt() {}, basis: 'https://app.staging.dealpilot.immo' };
    let e = null, roh = null;
    try { e = await MB.marktbericht_anzeigen(ctx, { report_id: a.rid }); } catch (x) { e = { ok: false, hinweis: String(x && x.message) }; }
    try { roh = await L.bericht(a.uid, a.rid); } catch (x) { roh = null; }
    aus[a.rid] = { k: a.k, ok: !!(e && e.ok), hinweis: e && e.hinweis, ohne: e && e.ohne_objekt, profi: e && e.profi, e: e, data: roh && roh.data, md: roh && roh.report_md };
  }
  process.stdout.write(JSON.stringify(aus), () => process.exit(0));
})().catch((x) => { console.error(x); process.exit(1); });
`;
  const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024 });
  let erg = null; try { erg = JSON.parse(r.stdout); } catch (e) { ok(false, 'Container-Lauf lesbar (' + String(r.stderr || r.stdout).slice(0, 200) + ')'); }
  if (erg) for (const a of auswahl) {
    const x = erg[a.rid];
    if (!x || !x.ok || !x.profi || !x.data) { ok(false, a.k + ' ' + a.rid + ': Ansicht nicht geliefert (' + (x && x.hinweis) + ')'); continue; }
    const h = globalThis.__mbHilfen, pdf = h.ausPdf(h.pdfHtml(x.data, x.md, a.rid)), an = h.ausAnsicht(x.profi);
    const d = h.vergleiche(an, pdf);
    (globalThis.__mbEcht = globalThis.__mbEcht || {})[a.k] = { e: x.e, pdf: h.pdfHtml(x.data, x.md, a.rid) };
    ok(!d.length, a.k + ' Bericht ' + a.rid + (x.ohne ? ' (ohne Objekt)' : '') + ': Ansicht == PDF-HTML: ' + (d.length ? d.join('; ') : an.h2 + (an.stuetzend ? ', ' + an.stuetzend : ', kein stützendes') + (an.spanne ? ', ' + an.spanne : '')));
  }
}

/* echte Berichte als Bilder (nicht committen): EFH mit Objekt, Marktpreisindikation ohne Objekt */
if (process.argv.includes('--staging-berichte') && process.argv.some((x) => x.indexOf('--bilder=') === 0) && !process.argv.includes('--ohne-browser') && globalThis.__mbEcht && globalThis.__mbEcht.EFH && globalThis.__mbEcht.OHNE) {
  const E = globalThis.__mbEcht;
  await marktberichtImBrowser({ mit: E.EFH.e, ohne: E.OHNE.e, liste: globalThis.__mbFaelle.liste, pdfMit: E.EFH.pdf, pdfOhne: E.OHNE.pdf }, globalThis.__mbHilfen, require(B('services/mcp/marktbericht.js')), 'echt-');
}

/* ── B · live ── */
if (process.argv.includes('--live')) {
  console.log('B · live gegen Staging');
  const server = process.env.STAGING || 'root@116.203.214.11';
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-visuell-pruefen.live.cjs'), 'utf8');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const aus = String(r.stdout || '') + String(r.stderr || '');
    aus.split('\n').forEach((z) => {
      if (/^OK /.test(z)) ok(true, z.slice(3)); else if (/^ROT /.test(z)) ok(false, z.slice(4)); else if (/^INFO /.test(z)) console.log('  ..  ' + z.slice(5));
    });
    ok(/^ENDE/m.test(aus), 'Live-Lauf vollständig');
  }
}
console.log('\n' + (n - fehler) + ' von ' + n + ' Punkten grün' + (fehler ? ', ' + fehler + ' ROT' : ''));
process.exit(fehler ? 1 : 0);
