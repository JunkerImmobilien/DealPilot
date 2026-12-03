#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-visuell-pruefen.mjs — v5970 · Claude-Connector: Steckbrief, Vergleich, Score, Quick-Check mit Ansicht
   A  ohne Datenbank, an den ECHTEN Dateien (services/mcp/visuell.js, mcpRpc.js, mcpWerkzeuge.js, ui/auswertung.html):
      tools/list (outputSchema, _meta.ui.resourceUri, Schreibwerkzeuge nicht readOnly, Free sieht nichts), initialize
      (resources, Erweiterung io.modelcontextprotocol/ui), resources/list und resources/read (Mimetype, keine externen
      Skripte, Schriften, Bilder oder Adressen, kein Fremdlogo), Steckbrief und Score == gespeicherte Werte der App,
      Investor-Deal-Score-Kategorien == _ds2_categories, Quick-Check == schnellcheck (Zahl für Zahl), structuredContent
      passt zum outputSchema, Titelbild nur in _meta, Schwärzung greift in Text UND structuredContent, Anlegen ohne
      Bestätigung schreibt nichts. Gegenproben: verletztes Schema, Fremdskript, Foto im structuredContent -> ROT.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-visuell-pruefen.live.cjs per stdin), mit eigenen
      Testkonten @mcp-visuell-pruefer.dealpilot.test über die echte Anmeldung (OAuth + PKCE), räumt im finally ab.
   Aufruf:  node tools/mcp-visuell-pruefen.mjs [--live]     RC=0 sauber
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
ok(['objekt_steckbrief', 'objekte_vergleich', 'score_detail', 'quickcheck_auswertung'].every((x) => mein[x]._meta.ui.resourceUri === V.UI_URI && mein[x]._meta['openai/outputTemplate'] === V.UI_URI), 'Ansicht verknüpft (_meta.ui.resourceUri, Alias openai/outputTemplate)');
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
ok(/function esc\(/.test(html) && (html.match(/innerHTML\s*=/g) || []).length === 2 && !/innerHTML\s*=\s*e\.(hinweis|adresse|text)/.test(html),
  'Ansicht setzt Texte nur maskiert ein (zwei innerHTML-Stellen, beide aus esc-Bausteinen)');
ok((await rpc('resources/read', { uri: 'ui://dealpilot/fremd.html' })).error, 'unbekannte Ressource: Fehler');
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
ok(S.miete.soll_monat === 3450 && S.miete.vergleichsmiete_je_m2 === 8.1 && S.verlauf.length === 2, 'Soll-Miete aus _potenzial, Vergleichsmiete ds2_marktmiete, Verlauf je Stufe');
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

/* ── Quick-Check == schnellcheck ── */
const QA = { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital_quote: 20, bewirtschaftung_prozent_der_miete: 16 };
const qc = await ruf('quickcheck_auswertung', QA);
const sc = JSON.parse((await ruf('schnellcheck', QA)).content[0].text);
const Q = qc.structuredContent, K = sc.kennzahlen;
const paare = [[Q.wirtschaftlichkeit.kaufpreis, K.kaufpreis], [Q.wirtschaftlichkeit.nebenkosten, K.nebenkosten], [Q.wirtschaftlichkeit.gesamtinvestition, K.gesamtinvest],
  [Q.rendite.bruttorendite_pct, K.bruttorendite], [Q.rendite.nettorendite_pct, K.nettorendite], [Q.cashflow.vor_steuer_monat, K.cashflow_vor_steuer_monat],
  [Q.finanzierung.dscr, K.dscr], [Q.finanzierung.ltv_pct, K.ltv], [Q.finanzierung.kapitaldienst_jahr, K.kapitaldienst_jahr], [Q.score.punkte, sc.quickcheck.score],
  [Q.empfehlung.zielpreis, sc.quickcheck.zielpreis]];
ok(paare.every((p) => p[0] === p[1] && p[0] != null), 'quickcheck_auswertung == schnellcheck (11 Zahlen: Kaufpreis bis Zielpreis)');
ok(Q.score.stufe && Q.score.stufe.wort === require(B('services/rechenkerne.js')).stufe(Q.score.punkte).wort, 'Quick-Check-Stufe aus score-tiers.js');
ok(!schemaFehler(mein.quickcheck_auswertung.outputSchema, Q).length && Q.annahmen.some((a) => /Grunderwerbsteuer/.test(a)), 'Quick-Check passt zum Schema, Annahmen mit Kaufnebenkosten');
ok(Q.cashflow.teile_jahr && Q.cashflow.teile_jahr.miete === K.nkm_jahr && Q.cashflow.teile_jahr.kapitaldienst === -K.kapitaldienst_jahr, 'Cashflow-Zusammensetzung aus den Kernwerten');
const q0 = (await ruf('quickcheck_auswertung', { kaufpreis: 480000 })).structuredContent;
ok(q0.ok === false && !q0.rendite && (q0.art === 'quickcheck' && /Kaltmiete|Nettokaltmiete/.test(q0.hinweis) || (q0.ungueltige_argumente || []).some((x) => /nettokaltmiete_monat: Pflichtangabe/.test(x))),
  'Quick-Check ohne Miete: Rückfrage bzw. Schema-Fehler (v6020), keine Zahl');
geschrieben = 0;
const u0 = (await ruf('quickcheck_uebernehmen', QA)).structuredContent;
ok(u0.bestaetigung_noetig === true && u0.nicht_ausgefuehrt === true && u0.vorschau.ergebnis.felder.kp === '480000' && geschrieben === 0, 'quickcheck_uebernehmen ohne bestaetigt: nur Rückfrage, nichts geschrieben');
const u0b = (await ruf('quickcheck_uebernehmen', Object.assign({ bestaetigt: true }, QA))).structuredContent;
ok(u0b.bestaetigung_noetig === true && geschrieben === 0 && /dpb[a-z]{40}/.test(u0b.naechster_aufruf.arguments.bestaetigung), 'quickcheck_uebernehmen mit bestaetigt, aber ohne Token: wieder nur Rückfrage (v6020)');
ok((await ruf('quickcheck_zuordnen', Object.assign({}, QA))).structuredContent.ok === false, 'quickcheck_zuordnen ohne id: abgewiesen');

/* ── Gegenproben ── */
const kaputt = Object.assign({}, S); delete kaputt.art;
ok(schemaFehler(mein.objekt_steckbrief.outputSchema, kaputt).length > 0, 'Gegenprobe: Ergebnis ohne art verletzt das Schema (ROT erkannt)');
const mitFoto = V.antwort('objekt_steckbrief', Object.assign({}, S, { foto: THUMB }), null);
ok(JSON.stringify(mitFoto.structuredContent).indexOf('base64') >= 0, 'Gegenprobe: ein Foto im Ergebnis würde im structuredContent auffallen (Prüfung oben wirkt)');
ok(!/[–]/.test(V.WERKZEUGE.map((w) => w.beschreibung).join(' ')), 'Werkzeugtexte ohne Gedankenstrich');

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
