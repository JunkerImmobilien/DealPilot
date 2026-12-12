#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-einrichtung-pruefen.mjs — v6370 · Start, Einrichtung, Neues Objekt, Quick-Check und Haus-Check geführt
   (services/mcp/einrichtung.js, Ansicht ui/start.html)

   Ohne Datenbank über DENSELBEN Weg wie /mcp (services/mcpRpc.bearbeiten: tools/list, tools/call, resources/read, prompts/get),
   mit dem echten Tor (bestaetigung.js) und den echten Kernen. Ersetzt sind nur Datenbank, Plan, Marke, Vorschau-Freigabe und die
   Marktdaten (feste Werte).
   A  Werkzeuge, Ansicht, Prompt          B  Einrichtung: Antworten, Werte == Anlegerprofile der App (standardwerte-karten.js),
   C  Einrichtung schreibt NUR nach Bestätigung, nie in ein fremdes Konto (Einmal-Token, geänderte Angaben, zweimal, anderes Konto)
   D  Quick-Check geführt == quickcheck_auswertung == App-Messung (tools/mcp-quickcheck/app-referenz.json), Bestand
   E  Haus-Check == Eigennutzer-Kern der App (frontend/js/eigennutzer-kern.js frisch geladen), Vorschau-Sperre, MFH
   F  Neues Objekt: Wahl, Sperre Selbst nutzen, objekt_gefuehrt mit nutzung eigen bis objekt_anlegen (_nutzung nach dem Ja)
   G  Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp) mit gestellten Daten: 390 und 1280 px,
      hell und dunkel, ohne Konsolenfehler, ohne CSP-Sperre, ohne waagrechten Überlauf. Klickproben: Speichern sendet den
      naechster_aufruf erst nach dem Klick. --bilder=<ordner> legt PNGs ab, --ohne-browser überspringt G.
   S  v6550 · Detailgrad und Stammdaten am Konto: Detailgrad setzen (Klartext, Zahl, Partner-Deckel), Stammdaten (Grenzen, Logo
      bleibt, Marke mcp_angelegt), Abschluss der Ersteinrichtung, jeder Schritt von onboarding.js SCHRITTE hat eine Entsprechung,
      vorgaben-sync.js (Nachzug des Browserwerts, Server gewinnt, Connector gewinnt beim Zusammenführen, Änderung geht hoch) und
      konto-stammdaten.js (mcp_angelegt) echt im vm, je mit Gegenprobe.
   L  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-einrichtung-pruefen.live.cjs per stdin), eigenes Testkonto
      @mcp-einrichtung-pruefer.dealpilot.test, räumt ab.
   Aufruf: node tools/mcp-einrichtung-pruefen.mjs [--bilder=<ordner>] [--ohne-browser] [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };

/* ── Datenbank im Speicher: user_settings browser_vorgaben je Konto, Zählung jedes Schreibens ── */
const DB = { bv: {}, sd: {}, schreiben: [], sdSchreiben: [], objekte: {} };
const POOL = { query: async (sql, p) => {
  if (/FROM user_settings/.test(sql) && /browser_vorgaben/.test(sql)) { const w = DB.bv[p[0]]; return w ? { rowCount: 1, rows: [{ wert: JSON.parse(JSON.stringify(w)) }] } : { rowCount: 0, rows: [] }; }
  if (/FROM user_settings/.test(sql) && /'stammdaten'/.test(sql)) { const w = DB.sd[p[0]]; return w ? { rowCount: 1, rows: [{ wert: JSON.parse(JSON.stringify(w)) }] } : { rowCount: 0, rows: [] }; }
  if (/INSERT INTO user_settings/.test(sql) && /'stammdaten'/.test(sql)) { DB.sdSchreiben.push({ user: p[0], wert: JSON.parse(p[1]) }); DB.sd[p[0]] = JSON.parse(p[1]); return { rowCount: 1 }; }
  if (/INSERT INTO user_settings/.test(sql)) { DB.schreiben.push({ user: p[0], wert: JSON.parse(p[1]) }); DB.bv[p[0]] = JSON.parse(p[1]); return { rowCount: 1 }; }
  if (/COUNT\(\*\)/.test(sql)) return { rowCount: 1, rows: [{ n: 2, cnt: 2 }] };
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
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
/* Vorschau-Freigabe je Konto (eigennutzer), vor allem anderen in den Zwischenspeicher */
const FREI = { eigennutzer: new Set(['u-frei']) };
require.cache[require.resolve(B('services/vorschau.js'))] = { id: B('services/vorschau.js'), filename: B('services/vorschau.js'), loaded: true,
  exports: { darf: async (user, k) => !!(FREI[k] && FREI[k].has(String(user && user.id))), fuerKonto: async () => ({}), sperre: () => (q, r, nx) => nx(), eintrag: () => ({}) } };

const ER = require(B('services/mcp/einrichtung.js'));
const QC = require(B('services/mcp/quickcheck.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const V = require(B('services/mcp/visuell.js'));
const RPC = require(B('services/mcpRpc.js'));
const PR = require(B('services/mcp/prompts.js'));
const BT = require(B('services/mcp/bestaetigung.js'));
const RK = require(B('services/rechenkerne.js'));
const KONST = require(B('generated/frontend-konstanten.json')).daten;

const REF = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-quickcheck', 'app-referenz.json'), 'utf8'));
const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } },
  ds: { eigen: '1', weights: JSON.stringify({ cashflow: 20, rendite: 22, ltv: 14, risiko: 14, potenzial: 30 }) }, schwellen: {} };
QC._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null,
  mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null });
/* Marktdaten für den Haus-Check: dieselbe Form wie routes/marketStats.js schnellcheckDaten (erfundene Werte) */
const SCHNELL = { status: 200, d: { plz: '33602', gemeinde_eindeutig: true, gebiet: 'Musterstadt', makrolage: { wert: 61 }, leerstand: { ton: 'gut' }, bevoelkerung: { wert: 0.4 },
  vergleichsmiete: { qm: 8.9, quelle: 'mietspiegel', haus_zuschlag_pct: 6 }, nebenkosten: { qm: 2.2, ortsgenau: [], posten: [] } } };
const SCHNELL_ANFRAGEN = [];
ER._setzeDeps({ marke: async (uid) => (uid === 'u-marke' ? { name: 'Muster Immobilien', accent: '#2E6FA8' } : null),
  eigFrei: async (uid) => FREI.eigennutzer.has(String(uid)),
  integrationen: async () => ({ integrationen: [{ art: 'vivi', name: 'ViVi (Objektverwaltung)', stand: 'nicht_verbunden', link: 'https://app.staging.dealpilot.immo/?zu=einstellungen' },
    { art: 'immometrica', name: 'ImmoMetrica', stand: 'verbunden', link: null }, { art: 'abo', name: 'Abo', stand: 'verbunden' }] }),
  schnell: async (q) => { SCHNELL_ANFRAGEN.push(q); return JSON.parse(JSON.stringify(SCHNELL)); }, bauzins: async () => null,
  partnerStufe: async (uid) => (uid === 'u-kunde' ? 2 : null) });
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
const BASIS = 'https://app.staging.dealpilot.immo';
const zugang = (uid, zid) => ({ user_id: uid, zugang_id: zid || 71, role: 'user', zustand: {}, dokumente_lesen: false });
let rid = 0;
const rpc = (z, method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, z, BASIS);
const ruf = async (z, name, args) => (await rpc(z, 'tools/call', { name, arguments: args || {} })).result || {};
const SC = (r) => r.structuredContent || {};
const UA = zugang('u-frei'), UB = zugang('u-fremd', 72), UM = zugang('u-marke', 73), UX = zugang('u-gesperrt', 74);
const FIX = {};   /* gestellte Daten für G, aus den echten Werkzeugen */

(async () => {
  /* ══ A · Werkzeuge, Ansicht, Prompt ══ */
  console.log('A · Werkzeuge, Ansicht, Prompt');
  const liste = (await rpc(UA, 'tools/list')).result.tools;
  const neu = ['dealpilot_start', 'einrichtung_gefuehrt', 'einrichtung_speichern', 'objekt_neu', 'quickcheck_gefuehrt', 'haus_check'];
  const ein = Object.fromEntries(liste.filter((t) => neu.indexOf(t.name) >= 0).map((t) => [t.name, t]));
  ok(neu.every((x) => ein[x]), 'tools/list führt alle sechs (' + Object.keys(ein).length + ' von 6), insgesamt ' + liste.length);
  ok(neu.every((x) => ein[x] && ein[x]._meta && ein[x]._meta.ui && ein[x]._meta.ui.resourceUri === ER.UI_URI && ein[x]._meta['openai/outputTemplate'] === ER.UI_URI), 'jede mit Ansicht ' + ER.UI_URI + ' (ui.resourceUri == openai/outputTemplate)');
  ok(neu.filter((x) => x !== 'einrichtung_speichern').every((x) => ein[x].annotations.readOnlyHint === true) && ein.einrichtung_speichern.annotations.readOnlyHint === false,
    'nur einrichtung_speichern schreibt (readOnlyHint), die übrigen fünf lesen');
  ok(neu.every((x) => /Wann nehmen/.test(ein[x].description) && /Wann nicht/.test(ein[x].description)), 'Beschreibungen mit „Wann nehmen“ und „Wann nicht“');
  ok(ein.einrichtung_speichern.inputSchema.properties.bestaetigung && ein.einrichtung_speichern.inputSchema.properties.bestaetigt, 'einrichtung_speichern trägt bestaetigt und bestaetigung (Einmal-Token)');
  ok(ein.objekt_neu && liste.find((t) => t.name === 'objekt_gefuehrt').inputSchema.properties.nutzung && liste.find((t) => t.name === 'objekt_anlegen').inputSchema.properties.nutzung, 'objekt_gefuehrt und objekt_anlegen kennen nutzung (vermieten, eigen)');
  const rl = (await rpc(UA, 'resources/list')).result.resources;
  ok(rl.some((r) => r.uri === ER.UI_URI && r.mimeType === 'text/html;profile=mcp-app'), 'resources/list führt die Ansicht');
  const rr = (await rpc(UA, 'resources/read', { uri: ER.UI_URI })).result;
  const html = rr && rr.contents && rr.contents[0].text;
  ok(!!html && rr.contents[0]._meta.ui.csp && rr.contents[0]._meta['openai/widgetDomain'] === BASIS, 'resources/read: Ansicht mit csp und openai/widgetDomain (' + (html ? html.length : 0) + ' Zeichen)');
  const alt = (await rpc(UA, 'resources/read', { uri: 'ui://dealpilot/start-v6300.html' })).result;
  ok(alt && alt.contents && alt.contents[0].text === html, 'älterer Name der Ansicht liefert die aktuelle Fassung (Alias)');
  const htmlFehler = (h) => { const f = [], ohne = h.replace(/<script[\s\S]*?<\/script>/g, '');
    if (/<script[^>]+src=/i.test(h)) f.push('externes Skript'); if (/<link[^>]+href=["']https?:/i.test(h) || /@import/i.test(h)) f.push('externe Schrift oder Stil');
    if (/url\(\s*['"]?https?:/i.test(h) || /<img[^>]+src=["']https?:/i.test(h)) f.push('externe Adresse'); if (/–/.test(ohne)) f.push('Gedankenstrich'); if (/fetch\(|XMLHttpRequest/.test(h)) f.push('eigener Netzaufruf'); return f; };
  ok(htmlFehler(html).length === 0, 'Ansicht ohne externe Quellen, Netzaufruf und Gedankenstrich' + (htmlFehler(html).length ? ': ' + htmlFehler(html).join(', ') : ''));
  ok(/ui\/initialize/.test(html) && /ui\/notifications\/tool-result/.test(html) && /tools\/call/.test(html) && /ui\/message/.test(html) && /ui\/open-link/.test(html) && /size-changed/.test(html)
    && /window\.openai/.test(html) && /openai:set_globals/.test(html), 'Ansicht spricht MCP Apps (ui/initialize, tool-result, tools/call, ui/message, ui/open-link, size-changed) und window.openai mit set_globals');
  ok(htmlFehler('<script src="https://x.invalid/a.js"></script>').length > 0 && htmlFehler('<p>a – b</p>').length > 0, 'Gegenprobe: Fremdskript und Gedankenstrich werden erkannt');
  const pl = (await rpc(UA, 'prompts/list')).result.prompts;
  ok(pl.some((p) => p.name === 'dealpilot_starten'), 'prompts/list: dealpilot_starten');
  const pg = (await rpc(UA, 'prompts/get', { name: 'dealpilot_starten', arguments: {} })).result;
  const pt = pg.messages[0].content.text;
  const erw = (pt.match(/\b[a-z]+_[a-z_]+\b/g) || []).filter((x, i, a) => a.indexOf(x) === i);
  ok(/dealpilot_start/.test(pt) && erw.every((x) => !!W.finde(x)), 'Prompt ruft dealpilot_start, jedes genannte Werkzeug gibt es (' + erw.join(', ') + ')');
  ok(/einrichtung_gefuehrt/.test((await rpc(UA, 'prompts/get', { name: 'dealpilot_starten', arguments: { weg: 'einrichten' } })).result.messages[0].content.text.split('\n').find((z) => /^1\. /.test(z))), 'Prompt mit weg einrichten springt direkt zu einrichtung_gefuehrt');

  /* Start */
  const s0 = await ruf(UA, 'dealpilot_start', {});
  const st0 = SC(s0); FIX.start = st0;
  ok(st0.art === 'start' && st0.wege.map((w) => w.werkzeug).join() === 'einrichtung_gefuehrt,objekt_neu,quickcheck_gefuehrt' && st0.wege.every((w) => W.finde(w.werkzeug)), 'Start: drei Wege mit echten Werkzeugen (Einrichten, Neues Objekt, Quick-Check)');
  ok(/Womit willst du starten/.test(s0.content[0].text) && /\| Weg \|/.test(s0.content[0].text), 'Start als Text mit Tabelle (Clients ohne Ansicht)');
  const sm = SC(await ruf(UM, 'dealpilot_start', {}));
  ok(sm.marke && sm.marke.name === 'Muster Immobilien' && sm.marke.akzent === '#2E6FA8', 'Whitelabel: Marke und Akzent des Kontos gehen an die Ansicht');
  FIX.start_marke = sm;

  /* ══ B · Einrichtung: Schritte, Antworten, Werte der App ══ */
  console.log('B · Einrichtung');
  const e1 = SC(await ruf(UA, 'einrichtung_gefuehrt', {}));
  ok(e1.art === 'einrichtung' && e1.schritte.map((x) => x.id).join() === 'aussehen,daten,anlegerprofil,steuer,bewertung,detailgrad,hilfe,verbindungen', 'Schritte in der Reihenfolge des Einrichtungsfensters (onboarding.js), dazu Verbindungen');
  ok(e1.schritte.filter((x) => x.stand === 'app').map((x) => x.id).join() === 'aussehen,hilfe' && /zu=einstellungen/.test(e1.schritte[0].link || '') && /zu=hilfe/.test(e1.schritte.find((x) => x.id === 'hilfe').link || ''),
    'v6550 · nur Aussehen (je Gerät) und Hilfe (Rundgang im Browser) bleiben in der App, mit Link. Detailgrad ist setzbar');
  ok(e1.schritt.id === 'daten' && !e1.bestaetigung_noetig, 'erster offener Schritt: Daten (nur PLZ, Name und Anschrift in der App), noch keine Rückfrage');
  const ob = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'onboarding.js'), 'utf8');
  ok(/titel: 'Wie soll DealPilot aussehen\?'/.test(ob) && /titel: 'Steuer'/.test(ob) && /titel: 'Wie soll DealPilot bewerten\?'/.test(ob) && ER.SCHRITTE.every((s) => s.id === 'verbindungen' || ob.indexOf("titel: '" + s.titel.replace(/\?/g, '?') + "'") >= 0),
    'Titel der Schritte == Einrichtungsfenster der App (onboarding.js SCHRITTE)');
  /* Anlegerprofile der App frisch aus frontend/js/standardwerte-karten.js */
  const nachg = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : nachg()), apply: () => nachg() });
  const sw = { console, document: nachg(), localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, setTimeout: () => 0, addEventListener: () => {} }; sw.window = sw;
  vm.createContext(sw); vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'standardwerte-karten.js'), 'utf8'), sw);
  const SETS = sw.DpStandardKarten.SETS;
  ok(JSON.stringify(SETS.map((x) => [x.id, x.name, x.ds, x.werte])) === JSON.stringify(KONST.anlegerprofile.map((x) => [x.id, x.name, x.ds, x.werte])), 'Anlegerprofile im Backend == standardwerte-karten.js SETS (' + SETS.map((x) => x.name).join(', ') + ')');
  const e2 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: { plz_wohnort: '33602' } }));
  ok(e2.schritt.id === 'anlegerprofil' && e2.schritt.karten.length === 4 && e2.schritt.karten.slice(0, 3).map((k) => k.titel).join() === 'Ausgewogen,Vorsichtig,Renditeorientiert', 'Schritt Anlegerprofil: drei Profile der App und Selbst festlegen');
  ok(e2.schritt.karten[1].werte.some((w) => w.wort === 'Eigenkapital' && w.wert === '20 %') && e2.schritt.karten[1].werte.some((w) => w.wort === 'Mindest-DSCR' && w.wert === '1,3'), 'Karte Vorsichtig zeigt ihre Zielwerte (Eigenkapital 20 %, Mindest-DSCR 1,3)');
  FIX.einr_anleger = e2;
  for (const set of SETS) {
    const p = ER.plan({ anlegerprofil: set.id }, {}, {});
    const soll = {}; Object.keys(set.werte).forEach((k) => { const v = String(set.werte[k]).trim(); if (v !== '') soll[k.replace(/^ip_/, '')] = Number(v); });
    const ist = Object.assign({}, p.ipSetzen); delete ist.ai_risk;
    const grenz = /var GRENZEN = (\{[\s\S]*?\n  \});/.exec(ob); const GR = vm.runInNewContext('(' + grenz[1] + ')', {});
    ok(JSON.stringify(ist) === JSON.stringify(soll) && p.keysSetzen.dp_std_set === set.id && (p.keysSetzen.dp_dealscore2_preset || 'balanced') === set.ds && p.ipSetzen.ai_risk === GR[set.ds].risk,
      'Anlegerprofil ' + set.name + ': schreibt dieselben Werte wie die App (' + JSON.stringify(soll) + '), Set ' + set.id + ', Deal-Score-Profil ' + set.ds + ', Risikotext aus onboarding.js');
  }
  const pr = ER.pruefeAntworten({ anlegerprofil: 'Turbo', tilgung_default: 25, kirchensteuer: 7, plz_wohnort: '123', zins_modus: 'eigen', grenzsteuersatz: '42,5', veranlagung: 'Zusammenveranlagung', bewertungsprofil: 'Lage-Fokus', unsinn: 1 });
  ok(pr.abgewiesen.map((x) => x.feld).sort().join() === 'anlegerprofil,kirchensteuer,plz_wohnort,tilgung_default,unsinn,zins_override' && pr.gueltig.grenzsteuersatz === 42.5 && pr.gueltig.veranlagung === 'splitting' && pr.gueltig.bewertungsprofil === 'lage',
    'Antworten geprüft: unbekannte Werte, Grenzen, PLZ, eigener Zins ohne Satz abgewiesen, „42,5“ und Klartext angenommen (' + pr.abgewiesen.map((x) => x.feld).join(', ') + ')');
  const e3 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: { plz_wohnort: '33602', anlegerprofil: 'vor' } }));
  ok(e3.schritt.id === 'steuer' && e3.schritt.fragen.map((q) => q.feld).join() === 'veranlagung,kirchensteuer,grenzsteuersatz' && /zu=einstellungen/.test(e3.schritt.in_der_app.link), 'Schritt Steuer: Veranlagung, Kirchensteuer, Grenzsteuersatz, Einkommen nur in der App');
  FIX.einr_steuer = e3;
  const e4 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: { plz_wohnort: '33602', anlegerprofil: 'vor', veranlagung: 'splitting', kirchensteuer: 9, grenzsteuersatz: 42 } }));
  ok(e4.schritt.id === 'bewertung' && e4.schritt.karten.length === RK.ds2Presets().length && e4.schritt.vorschlag && e4.schritt.vorschlag.wert === 'conservative', 'Schritt Bewertung: alle Profile des Deal Score (DealScore2.getPresets), Vorschlag aus dem Anlegerprofil');
  FIX.einr_bewertung = e4;
  const e4d = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: { plz_wohnort: '33602', anlegerprofil: 'vor', veranlagung: 'splitting', kirchensteuer: 9, grenzsteuersatz: 42, bewertungsprofil: 'lage' } }));
  const DGQ = vm.runInNewContext('(' + /var DETAILGRAD = (\[[\s\S]*?\n  \]);/.exec(ob)[1] + ')', {});
  ok(e4d.schritt.id === 'detailgrad' && e4d.schritt.karten.length === 3 && JSON.stringify(e4d.schritt.karten.map((k) => [k.wert, k.titel, k.satz, k.unter])) === JSON.stringify(DGQ.map((d) => [d.n, d.name, d.fuer, d.unter]))
    && /noch nicht gesetzt/.test(e4d.schritt.steht_auf) && !e4d.schritt.karten.some((k) => k.gesperrt),
    'v6550 · Schritt Detailgrad: drei Karten mit den Texten des Einrichtungsfensters (onboarding.js DETAILGRAD), Stand am Konto, ohne Partner nichts gesperrt');
  FIX.einr_detailgrad = e4d;
  const e5 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: { plz_wohnort: '33602', anlegerprofil: 'vor', veranlagung: 'splitting', kirchensteuer: 9, grenzsteuersatz: 42, bewertungsprofil: 'lage', detailgrad: 'experte' } }));
  ok(e5.schritt.id === 'verbindungen' && e5.schritt.verbindungen.length === 2 && e5.schritt.verbindungen.every((x) => !/passwort|token|schl[üu]ssel/i.test(JSON.stringify(x))), 'Schritt Verbindungen: ViVi und ImmoMetrica nur als Stand mit Link, keine Zugangsdaten');
  FIX.einr_verbindungen = e5;

  /* ══ C · Schreiben nur nach Bestätigung, nie ins fremde Konto ══ */
  console.log('C · Schreiben nur nach Bestätigung');
  const ANT = { plz_wohnort: '33602', anlegerprofil: 'vor', veranlagung: 'splitting', kirchensteuer: 9, grenzsteuersatz: 42, bewertungsprofil: 'lage', detailgrad: 3 };
  DB.bv['u-frei'] = { nutzer: 'u-frei', keys: { dp_investment_profile: JSON.stringify({ zinsbindung_default: 15, notar_pct: 1.4 }), dp_dealscore2_config: '{"x":1}', dp_dealscore_eigen: '1', dp_qc_mpi_auto: '1' }, stand: '2026-12-01T00:00:00Z' };
  const vorher = DB.schreiben.length;
  const e6 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true }));
  ok(e6.alle_beantwortet && e6.bestaetigung_noetig === true && e6.naechster_aufruf && e6.naechster_aufruf.name === 'einrichtung_speichern' && DB.schreiben.length === vorher,
    'alle Schritte: EINE Rückfrage mit naechster_aufruf, nichts geschrieben (' + (e6.zusammenfassung || []).length + ' Änderungen)');
  ok(e6.zusammenfassung.some((z) => z.wort === 'Bewertungsprofil' && z.alt === 'Eigene Gewichte' && z.neu === 'Lage-Fokus') && e6.zusammenfassung.some((z) => z.wort === 'Eigenkapital' && /\(Vorgabe\)$/.test(z.alt) && z.neu === '20 %'),
    'Zusammenfassung alt und neu (eigene Gewichte werden Lage-Fokus, Vorgabe wird 20 %)');
  FIX.einr_zusammenfassung = e6;
  const r0 = SC(await ruf(UA, 'einrichtung_speichern', { antworten: ANT }));
  ok(r0.bestaetigung_noetig === true && r0.nicht_ausgefuehrt === true && DB.schreiben.length === vorher && r0.vorschau && r0.vorschau.ergebnis && r0.vorschau.ergebnis.art === 'einrichtung', 'einrichtung_speichern ohne Token: Rückfrage mit Vorschau, nichts geschrieben');
  FIX.einr_rueckfrage = r0;
  const r1 = SC(await ruf(UA, 'einrichtung_speichern', { antworten: ANT, bestaetigt: true }));
  ok(r1.bestaetigung_noetig === true && DB.schreiben.length === vorher, 'bestaetigt:true ohne Token: nichts geschrieben');
  const ra = SC(await ruf(UA, 'einrichtung_speichern', Object.assign({}, e6.naechster_aufruf.arguments, { antworten: Object.assign({}, ANT, { grenzsteuersatz: 30 }) })));
  ok(ra.bestaetigung_noetig === true && DB.schreiben.length === vorher, 'Token mit geänderten Angaben: neue Rückfrage, nichts geschrieben');
  const e7 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true }));
  const fremd = SC(await ruf(UB, e7.naechster_aufruf.name, e7.naechster_aufruf.arguments));
  ok(fremd.bestaetigung_noetig === true && fremd.grund && DB.schreiben.length === vorher && !DB.bv['u-fremd'], 'Token eines anderen Kontos: abgewiesen (' + fremd.grund + '), nichts geschrieben, fremdes Konto unberührt');
  const e8 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true }));
  const fremdZugang = SC(await ruf(zugang('u-frei', 99), e8.naechster_aufruf.name, e8.naechster_aufruf.arguments));
  ok(fremdZugang.bestaetigung_noetig === true && DB.schreiben.length === vorher, 'Token einer anderen Verbindung desselben Kontos: abgewiesen (' + fremdZugang.grund + ')');
  const e9 = SC(await ruf(UA, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true }));
  const g1 = SC(await ruf(UA, e9.naechster_aufruf.name, e9.naechster_aufruf.arguments));
  ok(g1.ok === true && g1.ansicht === 'gespeichert' && DB.schreiben.length === vorher + 1 && DB.schreiben[DB.schreiben.length - 1].user === 'u-frei', 'mit dem Token aus der Rückfrage: genau EIN Schreiben, nur ins eigene Konto');
  FIX.einr_gespeichert = g1;
  const g2 = SC(await ruf(UA, e9.naechster_aufruf.name, e9.naechster_aufruf.arguments));
  ok(g2.ok !== true && DB.schreiben.length === vorher + 1, 'derselbe Token zweimal: kein zweites Schreiben');
  const blob = DB.bv['u-frei'], ip = JSON.parse(blob.keys.dp_investment_profile);
  ok(ip.tilgung_default === 2 && ip.ek_quote_default === 20 && ip.mietausfall_pct === 3 && ip.min_dscr === 1.3 && ip.angebot_abschlag_pct === 9 && ip.splitting === true && ip.kirchensteuer === 9 && ip.grenzsteuersatz === 42 && ip.bundesland === 'NW',
    'Investmentprofil: Werte des Anlegerprofils, Steuer und Bundesland aus der PLZ gesetzt');
  ok(ip.zinsbindung_default === 15 && ip.notar_pct === 1.4 && blob.keys.dp_qc_mpi_auto === '1', 'nicht gefragte Werte und andere Schlüssel bleiben (Zinsbindung 15, Notar 1,4, MPI-Automatik)');
  ok(blob.keys.dp_std_set === 'vor' && blob.keys.dp_dealscore2_preset === 'lage' && blob.keys.dp_dealscore2_config === undefined && blob.keys.dp_dealscore_eigen === undefined,
    'Anlegerprofil vor, Bewertungsprofil lage, eigene Gewichte gelöscht wie DealScore2.setActivePreset');
  ok(blob.mcp_gesetzt && blob.mcp_gesetzt.dp_dealscore2_preset && !blob.flow_angelegt, 'vorhandener Blob ohne Marke flow_angelegt (Server gewinnt beim Laden), Connector-Werte in mcp_gesetzt');
  ok(blob.keys.dp_detailgrad_zuletzt === '3' && blob.mcp_gesetzt.dp_detailgrad_zuletzt && blob.mcp_gesetzt.dp_detailgrad_zuletzt.wert === '3'
    && e6.zusammenfassung.some((z) => z.wort === 'Detailgrad' && /noch nicht am Konto/.test(z.alt) && z.neu === 'Experte'),
    'v6550 · Detailgrad Experte am Konto (browser_vorgaben dp_detailgrad_zuletzt 3, in mcp_gesetzt), Rückfrage zeigt alt und neu');
  ok(DB.sd['u-frei'] && DB.sd['u-frei'].onboarding_fertig && DB.sd['u-frei'].mcp_angelegt && e6.zusammenfassung.some((z) => z.wort === 'Einrichtungsfenster der App'),
    'v6550 · alle Schritte durch: Ersteinrichtung der App erledigt (stammdaten onboarding_fertig), neuer Blob mit Marke mcp_angelegt');
  delete DB.bv['u-neu'];
  const ZN = zugang('u-neu', 75);
  const n1 = SC(await ruf(ZN, 'einrichtung_gefuehrt', { antworten: { anlegerprofil: 'ren' }, jetzt_speichern: true }));
  await ruf(ZN, n1.naechster_aufruf.name, n1.naechster_aufruf.arguments);
  const bn = DB.bv['u-neu'];
  ok(bn && bn.flow_angelegt && bn.flow_angelegt.felder.indexOf('ek_quote_default') >= 0 && bn.keys.dp_std_set === 'ren', 'neues Konto ohne Blob: Marke flow_angelegt mit den Feldern (vorgaben-sync.js führt zusammen), jetzt_speichern vor dem Ende');
  /* vorgaben-sync.js der App: zusammenfuehren nimmt die Felder des Servers ins lokale Investmentprofil */
  const vs = { console, localStorage: null, sessionStorage: null, addEventListener: () => {}, Storage: function () {} }; vs.window = vs; vs.Storage.prototype = { setItem() {}, removeItem() {} };
  vm.createContext(vs); vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'vorgaben-sync.js'), 'utf8'), vs);
  const zus = vs.DpVorgabenSync.zusammenfuehren(bn, { dp_investment_profile: JSON.stringify({ ek_quote_default: 50, tilgung_default: 3 }) });
  ok(JSON.parse(zus.dp_investment_profile).ek_quote_default === 5 && zus.dp_std_set === 'ren', 'App übernimmt die Werte beim Laden (vorgaben-sync.js zusammenfuehren: Eigenkapital 5 statt lokal 50, Set ren)');
  const un = SC(await ruf(UA, 'einrichtung_speichern', { antworten: ANT }));
  ok(un.ok === false && un.nicht_ausgefuehrt === true && !un.naechster_aufruf && /Nichts zu ändern/.test(un.hinweis || ''), 'nichts zu ändern: keine Rückfrage, kein Token');

  /* ══ S · v6550 · Detailgrad und Stammdaten am Konto, jeder Einrichtungsschritt hat eine Entsprechung ══ */
  console.log('S · Detailgrad, Stammdaten, Abschluss (v6550)');
  {
    /* Jeder Schritt des Einrichtungsfensters (onboarding.js SCHRITTE, Titel) hat im Connector eine Entsprechung: setzbar oder Link */
    const schrittTitel = (quelle) => { const m = /var SCHRITTE = \[([\s\S]*?)\n  \];/.exec(quelle); return m ? (m[1].match(/titel: '([^']+)'/g) || []).map((x) => x.slice(8, -1)) : []; };
    const deckung = (titel, schritte) => titel.filter((t) => { const s = schritte.find((x) => x.titel === t); return !s || (s.app && !(s.tab || s.zu)); });
    const appTitel = schrittTitel(ob);
    ok(appTitel.length === 7 && deckung(appTitel, ER.SCHRITTE).length === 0 && ER.SCHRITTE.filter((s) => s.app).every((s) => s.satz && (s.tab || s.zu)),
      'jeder der ' + appTitel.length + ' Schritte des Einrichtungsfensters hat im Connector eine Entsprechung, was nur in der App geht, mit Link und Begründung');
    ok(deckung(appTitel.concat(['Neuer Schritt der App']), ER.SCHRITTE).length === 1, 'Gegenprobe: ein neuer Schritt im Einrichtungsfenster ohne Entsprechung wird erkannt');
    /* Detailgrad: Klartext, Zahl, Abkürzung, Unsinn */
    const d1 = ER.pruefeAntworten({ detailgrad: 'Fortgeschritten' }), d2 = ER.pruefeAntworten({ detailgrad: '1' }), d3 = ER.pruefeAntworten({ detailgrad: 'Exp' }), d4 = ER.pruefeAntworten({ detailgrad: 'Profi' });
    ok(d1.gueltig.detailgrad === 2 && d2.gueltig.detailgrad === 1 && d3.abgewiesen.length === 1 && d4.abgewiesen.length === 1 && d4.abgewiesen[0].erlaubte_werte.length === 3,
      'Detailgrad: „Fortgeschritten“ wird 2, „1“ wird 1, „Exp“ und „Profi“ abgewiesen mit den drei erlaubten Werten');
    /* Partner-Deckel: Kunde mit Platz, Partner hat Fortgeschritten gewählt */
    const UK = zugang('u-kunde', 76);
    DB.bv['u-kunde'] = { nutzer: 'u-kunde', keys: { dp_detailgrad_zuletzt: '1' }, stand: '2026-12-01T00:00:00Z' };
    const k1 = SC(await ruf(UK, 'einrichtung_gefuehrt', { schritt: 'detailgrad', antworten: { detailgrad: 3 } }));
    ok(k1.abgewiesen && k1.abgewiesen.some((x) => x.feld === 'detailgrad' && /Partner/.test(x.grund)) && k1.schritt.karten.find((k) => k.wert === 3).gesperrt && !k1.schritt.karten.find((k) => k.wert === 2).gesperrt
      && k1.schritt.steht_auf === 'Einsteiger' && k1.aktuell.detailgrad_max === 'Fortgeschritten',
      'Partner-Deckel: Experte abgewiesen und gesperrt, Fortgeschritten frei, Stand am Konto Einsteiger');
    const vorK = DB.schreiben.length;
    const k2 = SC(await ruf(UK, 'einrichtung_speichern', { antworten: { detailgrad: 3 } }));
    ok(k2.ok === false && DB.schreiben.length === vorK && DB.bv['u-kunde'].keys.dp_detailgrad_zuletzt === '1', 'Partner-Deckel: einrichtung_speichern mit Experte schreibt nichts');
    const k3 = SC(await ruf(UK, 'einrichtung_gefuehrt', { antworten: { detailgrad: 2 }, jetzt_speichern: true }));
    await ruf(UK, k3.naechster_aufruf.name, k3.naechster_aufruf.arguments);
    ok(DB.bv['u-kunde'].keys.dp_detailgrad_zuletzt === '2' && DB.schreiben.length === vorK + 1, 'Partner-Deckel: Fortgeschritten nach dem Ja gespeichert (EIN Schreiben)');
    const k4 = SC(await ruf(UA, 'einrichtung_gefuehrt', { schritt: 'detailgrad', antworten: { detailgrad: 3 } }));
    ok(!k4.abgewiesen && !k4.schritt.karten.some((k) => k.gesperrt), 'Gegenprobe: ohne Partner ist Experte frei');
    /* Stammdaten: neue Felder, vorhandenes Logo bleibt, Grenzen */
    DB.sd['u-sd'] = { nutzer: 'u-sd', settings: { user_name: 'Alt Muster', pdf_logo_b64: 'data:image/png;base64,AAAA', user_steuernummer: '000/000/0000' }, onboarding_fertig: '2026-11-01T00:00:00Z' };
    const US = zugang('u-sd', 77);
    const sA = { name: 'Erika Muster', firma: 'Muster Invest GmbH', anschrift_strasse: 'Musterweg 1', anschrift_plz: '12345', anschrift_ort: 'Musterstadt', telefon: '+49 30 1234567', email: 'erika@example.test', webseite: 'www.example.test' };
    const s1 = SC(await ruf(US, 'einrichtung_gefuehrt', { antworten: sA, jetzt_speichern: true }));
    ok(s1.schritte.find((x) => x.id === 'daten').stand === 'fertig' && s1.zusammenfassung.some((z) => z.wort === 'Name' && z.alt === 'Alt Muster' && z.neu === 'Erika Muster') && s1.zusammenfassung.some((z) => z.wort === 'Firma' && z.alt === 'leer')
      && !s1.zusammenfassung.some((z) => z.wort === 'Einrichtungsfenster der App'),
      'Stammdaten: Schritt Daten fertig, Rückfrage mit alt und neu, Abschluss nur wenn alle Schritte durch');
    const vorS = DB.sdSchreiben.length;
    await ruf(US, s1.naechster_aufruf.name, s1.naechster_aufruf.arguments);
    const sd = DB.sd['u-sd'];
    ok(DB.sdSchreiben.length === vorS + 1 && sd.settings.user_name === 'Erika Muster' && sd.settings.user_company === 'Muster Invest GmbH' && sd.settings.pdf_plz === '12345' && sd.settings.pdf_email === 'erika@example.test'
      && sd.settings.pdf_logo_b64 === 'data:image/png;base64,AAAA' && sd.settings.user_steuernummer === '000/000/0000' && !sd.mcp_angelegt && sd.onboarding_fertig === '2026-11-01T00:00:00Z',
      'Stammdaten nach dem Ja: Felder wie js/settings.js (user_name, user_company, pdf_plz, pdf_email), Logo und Steuernummer bleiben, keine Marke bei vorhandenem Blob');
    const s2 = ER.pruefeAntworten({ email: 'kein-at', anschrift_plz: '123', name: '<b>x</b>', telefon: 'abc', firma: 'x'.repeat(101), webseite: 'www.ok.test' });
    ok(s2.abgewiesen.map((x) => x.feld).sort().join() === 'anschrift_plz,email,firma,name,telefon' && s2.gueltig.webseite === 'www.ok.test',
      'Stammdaten-Grenzen: E-Mail, PLZ, spitze Klammern, Telefon, Länge abgewiesen, Webseite angenommen');
    const s3 = SC(await ruf(US, 'einrichtung_gefuehrt', { schritt: 'daten' }));
    ok(s3.schritt.fragen.find((q) => q.feld === 'name').steht_auf === 'Erika Muster' && !s3.schritt.fragen.some((q) => /steuernummer|logo|uid/i.test(q.feld)) && /zu=einstellungen/.test(s3.schritt.in_der_app.link),
      'Schritt Daten zeigt den Stand am Konto, Logo, Steuernummer und USt-ID nur in der App');
    FIX.einr_daten = s3;
    /* Hilfe als Schritt aufgerufen: Link, nichts zu setzen */
    const s4 = SC(await ruf(US, 'einrichtung_gefuehrt', { schritt: 'hilfe' }));
    ok(s4.schritt.id === 'hilfe' && /zu=hilfe/.test(s4.schritt.in_der_app.link) && s4.schritt.fragen.length === 0, 'Schritt Hilfe: Rundgang und Pilot als Link in die App');
    const s5 = SC(await ruf(UA, 'dealpilot_start', {}));
    ok(s5.konto.detailgrad === 'Experte', 'Start zeigt den Detailgrad des Kontos');
    /* Markdown ohne Ansicht: Detailgrad-Karten mit Marktbericht-Stufe, kein Gedankenstrich */
    const md = ER.markdown(FIX.einr_detailgrad);
    ok(/Experte \[3\]/.test(md) && /Marktbericht Stufe 3/.test(md) && !/–/.test(md), 'Text ohne Ansicht: drei Stufen mit Marktbericht-Stufe, ohne Gedankenstrich');
  }
  /* vorgaben-sync.js und konto-stammdaten.js echt im vm: Browser, Server, Neuladen */
  {
    const quelleVS = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'vorgaben-sync.js'), 'utf8');
    const quelleKS = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'konto-stammdaten.js'), 'utf8');
    async function browser(quelle, serverWert, lokal, besitzerKey) {
      const lsDaten = Object.assign({}, lokal), ssDaten = {}, puts = [];
      let neu = 0; const timer = [];
      function St(d) { this.d = d; }
      St.prototype.getItem = function (k) { return Object.prototype.hasOwnProperty.call(this.d, k) ? this.d[k] : null; };
      St.prototype.setItem = function (k, v) { this.d[k] = String(v); };
      St.prototype.removeItem = function (k) { delete this.d[k]; };
      const ls = new St(lsDaten), ss = new St(ssDaten);
      const w = { console, Storage: St, localStorage: ls, sessionStorage: ss, location: { reload: () => { neu++; } }, addEventListener: () => {}, dispatchEvent: () => true,
        CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; }, setTimeout: (f) => { timer.push(f); return timer.length; }, clearTimeout: () => {},
        Auth: { isApiMode: () => true, getSession: () => ({ userId: 'u-1' }),
          apiCall: async (url, o) => { if (o && o.method === 'PUT') { puts.push(JSON.parse(JSON.stringify(o.body.wert))); return { ok: true }; } return { wert: serverWert ? JSON.parse(JSON.stringify(serverWert)) : null }; } } };
      w.window = w;
      if (besitzerKey) lsDaten[besitzerKey] = 'u-1';
      vm.createContext(w); vm.runInContext(quelle, w);
      for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
      return { ls: lsDaten, puts, neu: () => neu, timer, w };
    }
    const SRV = { nutzer: 'u-1', keys: { dp_std_set: 'vor', dp_dealscore2_preset: 'lage' }, stand: '2026-12-01T00:00:00Z' };
    const LOK = { dp_std_set: 'vor', dp_dealscore2_preset: 'lage', dp_detailgrad_zuletzt: '3' };
    const b1 = await browser(quelleVS, SRV, LOK, 'dp_vorgaben_nutzer');
    ok(b1.ls.dp_detailgrad_zuletzt === '3' && b1.neu() === 0 && b1.puts.length === 1 && b1.puts[0].keys.dp_detailgrad_zuletzt === '3' && b1.puts[0].keys.dp_std_set === 'vor',
      'vorgaben-sync: Konto ohne Detailgrad, Browser Experte: bleibt Experte, geht ans Konto hoch, kein Neuladen (Nachzug)');
    const b0 = await browser(quelleVS.replace("var NACHZUG = ['dp_detailgrad_zuletzt'];", 'var NACHZUG = [];'), SRV, LOK, 'dp_vorgaben_nutzer');
    ok(b0.ls.dp_detailgrad_zuletzt === undefined && b0.neu() === 1, 'Gegenprobe: ohne Nachzug löscht „Server gewinnt“ den Browserwert und lädt neu (der Fehler, den der Nachzug verhindert)');
    const b2 = await browser(quelleVS, Object.assign({}, SRV, { keys: Object.assign({}, SRV.keys, { dp_detailgrad_zuletzt: '1' }) }), LOK, 'dp_vorgaben_nutzer');
    ok(b2.ls.dp_detailgrad_zuletzt === '1' && b2.neu() === 1 && b2.puts.length === 0, 'vorgaben-sync: Detailgrad am Konto (z. B. aus Claude) gewinnt beim Laden, einmal neu laden, nichts hochgeschrieben');
    b2.w.localStorage.setItem('dp_detailgrad_zuletzt', '2'); b2.timer.splice(0).forEach((f) => f());
    ok(b2.puts.length === 1 && b2.puts[0].keys.dp_detailgrad_zuletzt === '2', 'vorgaben-sync: Umschalten in der App geht ans Konto (setItem abgefangen)');
    const b3 = await browser(quelleVS, { nutzer: 'u-1', keys: { dp_detailgrad_zuletzt: '2', dp_std_set: 'ren' }, flow_angelegt: { am: 'x', felder: [] }, mcp_gesetzt: { dp_detailgrad_zuletzt: { wert: '2', am: 'x' } } }, LOK, 'dp_vorgaben_nutzer');
    ok(b3.ls.dp_detailgrad_zuletzt === '2' && b3.ls.dp_std_set === 'vor' && b3.puts.length === 1 && b3.puts[0].keys.dp_detailgrad_zuletzt === '2',
      'vorgaben-sync: neu angelegter Blob (flow_angelegt): was der Connector gesetzt hat (mcp_gesetzt) gewinnt, der Rest bleibt lokal');
    const b4 = await browser(quelleVS, SRV, { dp_std_set: 'vor', dp_dealscore2_preset: 'lage' }, 'dp_vorgaben_nutzer');
    ok(b4.puts.length === 0 && b4.neu() === 0 && b4.ls.dp_detailgrad_zuletzt === undefined, 'vorgaben-sync: weder Konto noch Browser kennen einen Detailgrad: nichts geschrieben, nichts neu geladen');
    /* konto-stammdaten.js: vom Connector angelegt → lokale Felder bleiben, Connector-Felder gewinnen, danach ganz hoch */
    const k1 = await browser(quelleKS, { nutzer: 'u-1', settings: { user_name: 'Erika Muster' }, onboarding_fertig: '2026-12-08T00:00:00Z', mcp_angelegt: { am: 'x', felder: ['user_name'] } },
      { dp_user_settings: JSON.stringify({ user_name: 'Alt', pdf_logo_b64: 'LOGO', pdf_city: 'Musterstadt' }) }, 'dp_stammdaten_nutzer');
    const kl = JSON.parse(k1.ls.dp_user_settings);
    ok(kl.user_name === 'Erika Muster' && kl.pdf_logo_b64 === 'LOGO' && kl.pdf_city === 'Musterstadt' && k1.ls['dp_onboarding_done_v1:u-1'] && k1.puts.length === 1 && !k1.puts[0].mcp_angelegt && k1.puts[0].settings.pdf_logo_b64 === 'LOGO',
      'konto-stammdaten: Blob aus Claude (mcp_angelegt): Name aus Claude, Logo und Ort bleiben, Ersteinrichtung erledigt, Stand ganz hochgeschrieben');
    const k0 = await browser(quelleKS, { nutzer: 'u-1', settings: { user_name: 'Erika Muster' } }, { dp_user_settings: JSON.stringify({ user_name: 'Alt', pdf_logo_b64: 'LOGO' }) }, 'dp_stammdaten_nutzer');
    ok(JSON.parse(k0.ls.dp_user_settings).pdf_logo_b64 === undefined, 'Gegenprobe: ohne Marke gilt „Server gewinnt“ ganz (darum trägt ein neuer Blob aus Claude die Marke)');
  }

  /* ══ D · Quick-Check geführt == quickcheck_auswertung == App ══ */
  console.log('D · Quick-Check geführt');
  const q0 = SC(await ruf(UA, 'quickcheck_gefuehrt', {}));
  ok(q0.art === 'qc_gefuehrt' && q0.wahl === 'weg' && q0.wege.map((w) => w.id).join() === 'hochladen,text,immometrica,formular'
    && q0.marktbericht.stufen.map((m) => m.id).join() === 'ohne,1,2,3,spaeter' && !/\d\s*€|Euro/.test(JSON.stringify(q0.marktbericht)) && !q0.schritt,
    'v7680 ohne Angaben: erst die Wahl (hochladen, Exposé-Text, ImmoMetrica, selbst) und die Stufe des Marktberichts, kein Formular, kein Preis');
  ok(q0.marktbericht.stufen.filter((m) => /Stufe/.test(m.titel)).every((m) => /erst nach meinem Ja/.test(m.zusatz)), 'v7680 jede Stufe: Preis vorher, Abruf erst nach Ja');
  const q1 = SC(await ruf(UA, 'quickcheck_gefuehrt', { weg: 'formular' }));
  ok(q1.art === 'qc_gefuehrt' && q1.schritte.length === 6 && q1.schritt.id === 'kaufpreis' && q1.fortschritt.fertig === 0, 'ohne Angaben: sechs Schritte, erster Kaufpreis, nichts gerechnet');
  FIX.qc_schritt = q1;
  const reihe = QC.pflichtPruefen({}).map((f) => f.feld);
  ok(JSON.stringify(ER.QC_SCHRITTE.map((s) => s.felder[0])) === JSON.stringify(['kaufpreis', 'nettokaltmiete_monat', 'wohnflaeche', 'plz', 'hausgeld_monat', 'nicht_umlagefaehig_prozent'])
    && ER.QC_SCHRITTE.every((s) => s.felder.every((f) => reihe.indexOf(f) >= 0 || f === 'nicht_umlagefaehig_jahr')) && reihe.every((f) => ER.QC_SCHRITTE.some((s) => s.felder.indexOf(f) >= 0)),
    'die sechs Schritte decken genau die Pflichtangaben des Quick-Checks (pflichtPruefen: ' + reihe.join(', ') + ')');
  const q2 = SC(await ruf(UA, 'quickcheck_gefuehrt', { kaufpreis: 180000, wohnflaeche: 65 }));
  ok(q2.schritt.id === 'miete' && q2.fortschritt.fertig === 2 && q2.schritte[0].stand === 'fertig' && q2.schritte[2].stand === 'fertig', 'Schritt für Schritt: erledigte Schritte grün, nächster offener Nettokaltmiete');
  FIX.qc_schritt2 = q2;
  const num = (v) => { const s = String(v == null ? '' : v).trim(); if (!s) return undefined; return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s)); };
  const argumente = (i) => { const a = { kaufpreis: num(i.kp), nettokaltmiete_monat: num(i.nkm), wohnflaeche: num(i.wfl), plz: i.plz, ort: i.ort, objektart: i.objektart || undefined,
    baujahr: num(i.bj), einheiten: num(i.einheiten), zustand: i.zustand || 'keine_angabe', hausgeld_monat: num(i.hg), nicht_umlagefaehig_prozent: num(i.hg_split),
    zins: num(i.zins), tilgung: num(i.tilg), lageklasse: i.lageklasse || undefined }; Object.keys(a).forEach((k) => a[k] === undefined && delete a[k]); return a; };
  const ST = (() => { const c = { console }; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'score-tiers.js'), 'utf8'), c); return c.ScoreTier; })();
  for (const f of REF.faelle) {
    const g = SC(await ruf(UA, 'quickcheck_gefuehrt', argumente(f.inputs)));
    const d = SC(await ruf(UA, 'quickcheck_auswertung', argumente(f.inputs)));
    const st = ST.stufe(f.score);
    ok(g.ok && g.fertig && g.ersteinschaetzung.score === f.score && d.ersteinschaetzung.score === f.score && g.kurz.score === f.score && g.kurz.stufe.wort === st.wort && g.kurz.stufe.farbe === st.farbe,
      f.name + ': Score ' + g.kurz.score + ' ' + g.kurz.stufe.wort + ' == quickcheck_auswertung == App ' + f.score + ' (Stufe aus score-tiers.js ' + st.wort + ')');
    const ohneArt = (x) => { const y = JSON.parse(JSON.stringify(x)); ['art', 'qc_art', 'fertig', 'bestand', 'schritte', 'marke', 'kurz', 'hinweis', 'so_sagen'].forEach((k) => delete y[k]); return JSON.stringify(y); };
    ok(ohneArt(g) === ohneArt(d), f.name + ': ganze Auswertung Zahl für Zahl gleich (Kennzahlen, Prüfsteine, Zielkaufpreis, Verhandlung, Annahmen)');
    ok(g.kurz.ampeln.length === d.pruefsteine.length && g.kurz.ampeln.every((a, i) => a.ampel === d.pruefsteine[i].ampel && a.titel === d.pruefsteine[i].titel), f.name + ': Ampeln == Prüfsteine der App');
    if (!FIX.qc_ergebnis) FIX.qc_ergebnis = g;
  }
  const qb = SC(await ruf(UA, 'quickcheck_gefuehrt', Object.assign(argumente(REF.faelle[0].inputs), { bestand: true })));
  ok(qb.fertig && qb.bestand === true && qb.kurz.urteil.wort === 'Halten und optimieren' && qb.kurz.zielkaufpreis === null && qb.verhandlung.zielkaufpreis === null, 'Bestand: Halten und optimieren, kein Zielkaufpreis (E1)');
  FIX.qc_bestand = qb;
  const qt = await ruf(UA, 'quickcheck_gefuehrt', argumente(REF.faelle[2].inputs));
  ok(/Ersteinschätzung/.test(qt.content[0].text) && /\| Prüfstein \|/.test(qt.content[0].text), 'Ergebnis als Text mit Tabellen (Clients ohne Ansicht)');
  const ub = SC(await ruf(UA, 'quickcheck_uebernehmen', FIX.qc_ergebnis.uebernehmen_argumente));
  ok(ub.bestaetigung_noetig === true && ub.naechster_aufruf && ub.naechster_aufruf.name === 'quickcheck_uebernehmen', 'Als Objekt anlegen: quickcheck_uebernehmen mit Rückfrage und Einmal-Token');

  /* ══ E · Haus-Check == Eigennutzer-Kern der App ══ */
  console.log('E · Haus-Check');
  const HE = { kaufpreis: 420000, wohnflaeche: 140, baujahr: 1985, objektart: 'EFH', plz: '33602', ort: 'Musterstadt', eigenkapital: 90000, netto_einkommen: 5800, zins: 3.9, zustand: 'teilweise', energieklasse: 'D' };
  const hx = SC(await ruf(UX, 'haus_check', HE));
  ok(hx.ok === false && hx.gesperrt === 'vorschau' && !hx.haus, 'ohne Freigabe des Eigennutzer-Modus: gesperrt, nichts gerechnet');
  const ngx = SC(await ruf(UX, 'objekt_neu', { nutzung: 'eigen', ziel: 'objekt' }));
  ok(ngx.ok === false && ngx.gesperrt === 'vorschau' && !ngx.weiter && /noch in der Vorschau/.test(ngx.fragen[0].karten[1].gesperrt || ''), 'Neues Objekt ohne Freigabe: Selbst nutzen gesperrt mit Grund, kein Weiter');
  const h1 = SC(await ruf(UA, 'haus_check', {}));
  ok(h1.ok && !h1.fertig && h1.schritte.length === 6 && h1.schritt.id === 'kaufpreis', 'Haus-Check ohne Angaben: sechs Schritte, erster Kaufpreis');
  FIX.haus_schritt = h1;
  const hm = SC(await ruf(UA, 'haus_check', Object.assign({}, HE, { objektart: 'EFH' }, { objektart: undefined }, { kaufpreis: 1 })));
  ok(hm.ok && !hm.fertig && hm.schritt.id === 'art', 'fehlende Hausart: Rückfrage statt Annahme');
  const h2 = SC(await ruf(UA, 'haus_check', HE));
  const kc = { console, Math, Number, String, Array, Object, Date, isFinite, JSON }; kc.globalThis = kc; vm.createContext(kc);
  for (const f of ['score-tiers.js', 'gnotkg.js', 'eigennutzer-kern.js']) vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend', 'js', f), 'utf8'), kc, { filename: f });
  const d = await ER._hausDaten(HE.plz, HE.ort, HE.baujahr, HE.wohnflaeche, HE.objektart);
  const grest = require(B('services/botVorgabenService.js')).grestFuerPlz(HE.plz);
  const app = kc.DpEigennutzerKern.rechneDemo({ kp: HE.kaufpreis, wfl: HE.wohnflaeche, bj: HE.baujahr, ek: HE.eigenkapital, netto: HE.netto_einkommen, plz: HE.plz, objektart: 'efh',
    zustand: { stufe: 'teilweise', energieklasse: 'D' }, bindung: 10, zins_eigen: 3.9, grest_pct: grest.satz }, d);
  ok(h2.ok && h2.fertig && h2.haus.score === app.gesamt && h2.leistbarkeit.quote_pct === app.quote && h2.finanzierung.rate_monat === app.rate && h2.finanzierung.darlehen === app.darlehen && JSON.stringify(h2.urteil) === JSON.stringify(app.urteil),
    'Haus-Score ' + h2.haus.score + ', Leistbarkeit ' + h2.leistbarkeit.quote_pct + ' %, Rate ' + h2.finanzierung.rate_monat + ' € == frontend/js/eigennutzer-kern.js (' + app.gesamt + ', ' + app.quote + ' %, ' + app.rate + ' €), Kurzurteil gleich');
  ok(h2.haus.stufe.wort === ST.stufe(h2.haus.score).wort && h2.haus.stufe.farbe === ST.stufe(h2.haus.score).farbe, 'Stufe des Haus-Scores aus score-tiers.js (' + h2.haus.stufe.wort + ')');
  ok(SCHNELL_ANFRAGEN.some((q) => q.plz === '33602' && q.objektart === 'efh' && q.baujahr === 1985 && q.wfl === 140), 'Marktdaten über denselben Weg wie die App (schnellcheckDaten mit PLZ, Baujahr, Fläche, Objektart)');
  ok(JSON.stringify(h2).indexOf('5800') < 0 && h2.eingaben.mit_einkommen === true, 'Netto-Einkommen steht nicht in der Ausgabe (nur „mit Einkommen“)');
  FIX.haus_ergebnis = h2;
  const h3 = SC(await ruf(UA, 'haus_check', Object.assign({}, HE, { objektart: 'MFH' })));
  ok(h3.ok === false && h3.grund === 'mfh', 'Mehrfamilienhaus: Hinweis auf Vermieten, nichts gerechnet');
  const ht = await ruf(UA, 'haus_check', HE);
  ok(/Haus-Score/.test(ht.content[0].text) && /\| Teil \|/.test(ht.content[0].text), 'Haus-Check als Text mit Tabelle');

  /* ══ F · Neues Objekt ══ */
  console.log('F · Neues Objekt');
  const n0 = SC(await ruf(UA, 'objekt_neu', {}));
  ok(n0.fragen[0].karten.map((k) => k.titel).join() === 'Vermieten,Selbst nutzen' && !n0.weiter, 'Wahl wie „Was hast du vor?“ der App: Vermieten oder Selbst nutzen, noch kein Weiter');
  FIX.neu_wahl = n0;
  const nv = SC(await ruf(UA, 'objekt_neu', { nutzung: 'vermieten', ziel: 'quickcheck' }));
  const ne = SC(await ruf(UA, 'objekt_neu', { nutzung: 'eigen', ziel: 'quickcheck' }));
  const no = SC(await ruf(UA, 'objekt_neu', { nutzung: 'eigen', ziel: 'objekt' }));
  ok(nv.weiter.werkzeug === 'quickcheck_gefuehrt' && ne.ziel === 'hauscheck' && ne.weiter.werkzeug === 'haus_check' && no.weiter.werkzeug === 'objekt_gefuehrt' && no.weiter.arguments.nutzung === 'eigen',
    'Weiter: Vermieten + Quick-Check, Selbst nutzen + Haus-Check (Quick-Check gibt es dort nicht, wie in der App), Selbst nutzen + Objekt = objekt_gefuehrt mit nutzung eigen');
  FIX.neu_eigen = no;
  /* objekt_gefuehrt mit nutzung eigen bis zur Rückfrage von objekt_anlegen, Vorschau trägt _nutzung, nach dem Ja geht nutzung mit */
  const G = require(B('services/mcp/gefuehrt.js'));
  G._setzeDeps({ vorgaben: { ergaenzung: async () => ({}) }, flow: { profilLesen: async () => ({}), ergMitProfil: (x) => x, ergebnisBauen: () => ({ ok: false, fehlt: [] }) } });
  const ausgefuehrt = [];
  W._setzeAusfuehrer(async (ctx, name, a, modus) => {
    if (name === 'objekt_anlegen' && modus === 'vorschau') { const w = W.finde('objekt_anlegen'); ctx.nurPruefen = true; const fake = await BT.VORSCHAU.objekt_anlegen(ctx, a, { fn: async () => ({ nur_geprueft: true, wuerde_anlegen: Object.assign({}, a.felder, a.nutzung === 'eigen' ? { _nutzung: 'eigen' } : {}) }) }); delete ctx.nurPruefen; return fake; }
    if (name === 'objekt_anlegen' && modus === 'ausfuehren') { ausgefuehrt.push({ name, a }); return { ok: true, id: 'aaaaaaaa-2222-4222-8222-222222222222' }; }
    return modus === 'ausfuehren' ? W.finde(name).fn(ctx, a) : null;
  });
  try {
    const ANTW = { str: 'Musterweg', hnr: '7', plz: '12345', ort: 'Beispielstadt', objart: 'EFH', wfl: '140', baujahr: '1985', kp: '420000', nkm: '0', hg_nul: '1200', hg_ul: '0' };
    const og = SC(await ruf(UA, 'objekt_gefuehrt', { antworten: ANTW, nutzung: 'eigen', jetzt_anlegen: true }));
    ok(og.nutzung === 'eigen' && og.bestaetigung_noetig === true && og.speichern && og.speichern.werkzeug === 'objekt_anlegen' && og.naechster_aufruf.arguments.nutzung === 'eigen' && !ausgefuehrt.length,
      'objekt_gefuehrt mit nutzung eigen: Rückfrage von objekt_anlegen mit nutzung eigen, nichts angelegt');
    await ruf(UA, og.naechster_aufruf.name, og.naechster_aufruf.arguments);
    const x = ausgefuehrt[0];
    ok(x && x.name === 'objekt_anlegen' && x.a.nutzung === 'eigen' && x.a.felder && x.a.felder._nutzung === undefined && x.a.felder.str === 'Musterweg', 'nach dem Ja: objekt_anlegen mit nutzung eigen, Felder ohne _nutzung (kein Feld der Führung)');
  } finally { W._setzeAusfuehrer(null); G._setzeDeps(null); }
  /* agentWerkzeuge.objekt_anlegen: nutzung eigen ohne Freigabe legt nichts an */
  const AW = require(B('services/agentWerkzeuge.js'));
  const oa = AW.WERKZEUGE.find((w) => w.name === 'objekt_anlegen');
  const r9 = await oa.fn({ userId: 'u-gesperrt', merkeObjekt() {}, nurPruefen: true }, { felder: { str: 'Musterweg', plz: '12345', ort: 'Beispielstadt', objart: 'EFH' }, nutzung: 'eigen' });
  const r10 = await oa.fn({ userId: 'u-frei', merkeObjekt() {}, nurPruefen: true }, { felder: { str: 'Musterweg', hnr: '9', plz: '12345', ort: 'Beispielstadt', objart: 'EFH' }, nutzung: 'eigen' });
  ok(r9.ok === false && /nicht freigeschaltet/.test(r9.hinweis) && r10.nur_geprueft && r10.wuerde_anlegen._nutzung === 'eigen', 'objekt_anlegen: Selbst nutzen nur mit Freigabe, dann _nutzung eigen (dasselbe Feld wie der Umschalter im Reiter Objekt)');

  /* ══ G · Ansicht im Sandbox-Rahmen ══ */
  if (!process.argv.includes('--ohne-browser')) await ansichtImBrowser(html, rr.contents[0]._meta.ui.csp);

  /* ══ L · live ══ */
  if (process.argv.includes('--live')) {
    console.log('L · live gegen Staging (Container dealpilot-backend)');
    const server = process.env.STAGING || 'root@116.203.214.11';
    if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
    else {
      const code = 'const REF = ' + JSON.stringify(REF) + ';\n' + fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-einrichtung-pruefen.live.cjs'), 'utf8');
      const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 400000 });
      const zeilen = String(r.stdout || '').split('\n');
      zeilen.filter((z) => /^(OK|ROT|INFO) /.test(z)).forEach((z) => { if (/^INFO /.test(z)) console.log('  ..  ' + z.slice(5)); else ok(/^OK /.test(z), z.replace(/^(OK|ROT) /, '')); });
      ok(zeilen.some((z) => z === 'ENDE'), 'Live-Lauf vollständig' + (r.stderr ? ' (' + String(r.stderr).slice(0, 200) + ')' : ''));
    }
  }
  console.log('\n' + (n - fehler) + ' von ' + n + ' Punkten grün' + (fehler ? ', ' + fehler + ' ROT' : ''));
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.log('  ROT Ausnahme: ' + String(e && e.stack || e).slice(0, 600)); process.exit(1); });

/* ── G · Ansicht im Sandbox-Rahmen wie in Claude: CSP aus _meta.ui.csp, Host-Handshake, gestellte Daten ── */
async function ansichtImBrowser(ansicht, csp) {
  console.log('G · Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil)');
  const http = await import('node:http'), os = await import('node:os'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self' " + csp.resourceDomains.join(' ') + "; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  /* Antworten des Hosts auf tools/call: der nächste Stand aus den gestellten Daten */
  const ANTWORT = { quickcheck_gefuehrt: FIX.qc_schritt2, einrichtung_gefuehrt: FIX.einr_steuer, einrichtung_speichern: FIX.einr_gespeichert, quickcheck_uebernehmen: { ok: false, bestaetigung_noetig: true, frage: 'Soll ich das Objekt anlegen?', naechster_aufruf: { name: 'quickcheck_uebernehmen', arguments: { bestaetigt: true, bestaetigung: 'dpbtest' } } },
    objekt_neu: FIX.neu_eigen, haus_check: FIX.haus_schritt };
  const HOST = (fx, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#000' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__calls=[];window.__msgs=[];const ANTWORT=${JSON.stringify(ANTWORT)};
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call'){window.__calls.push(m.params);const a=ANTWORT[m.params.name]||{ok:true,art:'start',wege:[]};return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[],structuredContent:a}},'*');}
if(m.method==='ui/message'||m.method==='ui/open-link'){window.__msgs.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(fx)}}},'*');});
</script></body></html>`;
  const FAELLE = { start: FIX.start, start_marke: FIX.start_marke, einr_anleger: FIX.einr_anleger, einr_bewertung: FIX.einr_bewertung, einr_verbindungen: FIX.einr_verbindungen, einr_zusammenfassung: FIX.einr_zusammenfassung, einr_detailgrad: FIX.einr_detailgrad, einr_daten: FIX.einr_daten,
    einr_rueckfrage: FIX.einr_rueckfrage, einr_gespeichert: FIX.einr_gespeichert, neu_wahl: FIX.neu_wahl, neu_eigen: FIX.neu_eigen, qc_schritt: FIX.qc_schritt, qc_ergebnis: FIX.qc_ergebnis,
    qc_bestand: FIX.qc_bestand, haus_schritt: FIX.haus_schritt, haus_ergebnis: FIX.haus_ergebnis };
  let aktuell = ansicht;
  const web = http.createServer((req, rs) => {
    if (req.url === '/favicon.ico') { rs.writeHead(204); return rs.end(); }
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(aktuell); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && FAELLE[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(FAELLE[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'me-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], konsole = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text + ' ' + ((m.params.exceptionDetails.exception || {}).description || '').slice(0, 120));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) konsole.push(m.params.args.map((a) => a.value || a.description || '').join(' ').slice(0, 120));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') konsole.push(m.params.entry.text.slice(0, 120)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const bilder = arg('bilder'); if (bilder) fs.mkdirSync(bilder, { recursive: true });
  async function laden(fall, thema, breite) {
    ausnahmen.length = 0; konsole.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.brand')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
  }
  const MESS = `(()=>{const d=${D};return {vw:d.documentElement.clientWidth,sw:d.documentElement.scrollWidth,h:d.documentElement.scrollHeight,brand:!!d.querySelector('.brand'),karten:d.querySelectorAll('.karte,.wk').length,
    text:d.body.innerText.length,eng:[...d.querySelectorAll('.karte,.wk,.tab')].filter((k)=>k.scrollWidth>k.clientWidth+1).length,strich:/[–—]/.test(d.body.innerText),dial:!!d.querySelector('svg.dial'),csp:window.__csp,fehler:window.__fehler,calls:window.__calls.length}})()`;
  try {
    for (const fall of Object.keys(FAELLE)) for (const thema of ['light', 'dark']) for (const b of [390, 1280]) {
      await laden(fall, thema, b);
      const m = await js(MESS) || {};
      const f = [];
      if (!m.brand || !m.karten) f.push('Ansicht leer');
      if ((m.csp || []).length) f.push('CSP sperrt ' + m.csp.join(', '));
      if ((m.fehler || []).length || ausnahmen.length || konsole.length) f.push('Konsole ' + (m.fehler || []).concat(ausnahmen, konsole).join(' | '));
      if (m.sw > m.vw) f.push('waagrechter Überlauf ' + m.sw + ' > ' + m.vw);
      if (m.eng) f.push(m.eng + ' Karten mit abgeschnittenem Inhalt');
      if (m.strich) f.push('Gedankenstrich im Text');
      if (/ergebnis/.test(fall) && !m.dial) f.push('Score-Dial fehlt');
      if (m.calls) f.push(m.calls + ' Werkzeugaufrufe ohne Klick');
      ok(!f.length, 'Ansicht ' + fall + ', ' + (thema === 'dark' ? 'dunkel' : 'hell') + ', ' + b + ' px' + (f.length ? ': ' + f.join('; ') : ' (' + m.karten + ' Karten, ' + m.h + ' px hoch, keine Konsolenfehler)'));
      if (bilder && (thema === 'light' || /ergebnis|start$/.test(fall))) {
        await cdp('Emulation.setDeviceMetricsOverride', { width: b, height: Math.min(4000, Math.max(400, m.h + 4)), deviceScaleFactor: b < 500 ? 2 : 1, mobile: false });
        await new Promise((r) => setTimeout(r, 200));
        const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        if (shot.result && shot.result.data) fs.writeFileSync(path.join(bilder, fall + '-' + b + (thema === 'dark' ? '-dunkel' : '') + '.png'), Buffer.from(shot.result.data, 'base64'));
      }
    }
    /* Klickproben: Speichern erst nach dem Klick, genau der naechster_aufruf aus der Rückfrage */
    await laden('einr_zusammenfassung', 'light', 390);
    const vor = await js('window.__calls.length');
    await js(`${D}.querySelector('[data-ja]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c1 = await js('window.__calls');
    const tok = FIX.einr_zusammenfassung.naechster_aufruf.arguments.bestaetigung;
    ok(vor === 0 && c1.length === 1 && c1[0].name === 'einrichtung_speichern' && c1[0].arguments.bestaetigung === tok && c1[0].arguments.bestaetigt === true,
      'Klick „Speichern“: erst jetzt genau EIN Aufruf einrichtung_speichern mit dem Token aus der Rückfrage');
    ok(/Gespeichert/.test(await js(`${D}.body.innerText`)), 'danach zeigt die Ansicht „Gespeichert“ mit alt und neu');
    await laden('einr_anleger', 'light', 390);
    await js(`${D}.querySelector('[data-wert="vor"]').click()`); await new Promise((r) => setTimeout(r, 100));
    ok(await js(`${D}.querySelector('[data-wert="vor"]').classList.contains('an')`) && (await js('window.__calls.length')) === 0, 'Karte Vorsichtig anklicken: gewählt, noch kein Aufruf');
    await js(`${D}.querySelector('[data-einr="weiter"]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c2 = await js('window.__calls');
    ok(c2.length === 1 && c2[0].name === 'einrichtung_gefuehrt' && c2[0].arguments.antworten.anlegerprofil === 'vor' && /Steuer/.test(await js(`${D}.body.innerText`)), 'Weiter: einrichtung_gefuehrt mit anlegerprofil vor, nächster Schritt Steuer');
    /* v6550 · Detailgrad: Karte anklicken, dann Weiter */
    await laden('einr_detailgrad', 'light', 390);
    await js(`${D}.querySelector('[data-wahl="detailgrad"][data-wert="2"]').click()`); await new Promise((r) => setTimeout(r, 100));
    ok(await js(`${D}.querySelector('[data-wert="2"]').classList.contains('an')`) && (await js('window.__calls.length')) === 0 && /Marktbericht Stufe 2/.test(await js(`${D}.body.innerText`)),
      'v6550 · Karte Fortgeschritten anklicken: gewählt (mit Marktbericht-Stufe), noch kein Aufruf');
    await js(`${D}.querySelector('[data-einr="weiter"]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c7 = await js('window.__calls');
    ok(c7.length === 1 && c7[0].name === 'einrichtung_gefuehrt' && String(c7[0].arguments.antworten.detailgrad) === '2', 'v6550 · Weiter: einrichtung_gefuehrt mit detailgrad 2, gespeichert wird erst nach der Rückfrage');
    await laden('qc_schritt', 'light', 390);
    await js(`(()=>{const i=${D}.querySelector('input[data-feld="kaufpreis"]');i.value='180.000';})()`);
    await js(`${D}.querySelector('[data-qc="weiter"]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c3 = await js('window.__calls');
    ok(c3.length === 1 && c3[0].name === 'quickcheck_gefuehrt' && c3[0].arguments.kaufpreis === 180000, 'Quick-Check: „180.000“ eingeben, Weiter ruft quickcheck_gefuehrt mit kaufpreis 180000');
    await laden('qc_ergebnis', 'light', 390);
    await js(`${D}.querySelector('[data-anlegen]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c4 = await js('window.__calls');
    ok(c4.length === 1 && c4[0].name === 'quickcheck_uebernehmen' && !c4[0].arguments.bestaetigung && /Ja, anlegen/.test(await js(`${D}.body.innerText`)), 'Als Objekt anlegen: erst die Rückfrage (ohne Token), Knopf „Ja, anlegen“');
    await js(`${D}.querySelector('[data-ja]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c5 = await js('window.__calls');
    ok(c5.length === 2 && c5[1].arguments.bestaetigung === 'dpbtest', '„Ja, anlegen“ sendet genau den naechster_aufruf');
    await laden('start', 'light', 390);
    await js(`${D}.querySelector('[data-weg="quickcheck_gefuehrt"]').click()`); await new Promise((r) => setTimeout(r, 400));
    const c6 = await js('window.__calls');
    ok(c6.length === 1 && c6[0].name === 'quickcheck_gefuehrt', 'Start: Wahlkarte Quick-Check ruft quickcheck_gefuehrt');
    await laden('neu_eigen', 'light', 390);
    await js(`${D}.querySelector('[data-weiter]').click()`); await new Promise((r) => setTimeout(r, 400));
    const m6 = await js('window.__msgs');
    ok(m6.length === 1 && /selbst genutzt/.test(JSON.stringify(m6[0])) && (await js('window.__calls.length')) === 0, 'Selbst nutzen + komplettes Objekt: Weiter im Chat mit der geführten Eingabe (ui/message), kein Werkzeug ohne Rückfrage');
    /* Whitelabel: Akzent des Kontos statt Gold */
    await laden('start_marke', 'light', 390);
    const akz = await js(`getComputedStyle(${D}.documentElement).getPropertyValue('--gold').trim()`);
    ok(akz.toLowerCase() === '#2e6fa8' && /Muster Immobilien/.test(await js(`${D}.querySelector('.brand').innerText`)), 'Whitelabel: Akzent #2E6FA8 und Markenname im Kopf, „Plattform DealPilot“');
    /* Gegenprobe: ein Fehler in der Ansicht wird erkannt */
    aktuell = ansicht.replace("function zeigeStart(e) {", "function zeigeStart(e) { undefiniert(); ");
    await laden('start', 'light', 390);
    const g = await js(MESS) || {};
    ok((g.fehler || []).length > 0 || ausnahmen.length > 0, 'Gegenprobe: ein Skriptfehler in der Ansicht wird erkannt');
    aktuell = ansicht.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    await laden('start', 'light', 390);
    const g2 = await js(MESS) || {};
    ok((g2.csp || []).length > 0 || konsole.some((x) => /Content Security Policy/i.test(x)), 'Gegenprobe: eine Fremdquelle sperrt die CSP und wird erkannt');
  } finally { aktuell = ansicht; ws.close(); ch.kill(); web.close(); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Profil liegt im Temp */ } }
}
