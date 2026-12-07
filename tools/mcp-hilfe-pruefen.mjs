#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   tools/mcp-hilfe-pruefen.mjs — v6430 · hilfe_suchen im Connector: die ganze Hilfe, Ansicht Hilfe, Fachfragen, Websuche nur von außen

   Marcel 07.12.2026: „dass auch die gesamte Hilfe da mit drin ist und dass du auch von außerhalb noch Daten dazuholen kannst“.

   A  Quellen: generated/frontend-konstanten.json trägt hilfe_gesamt (Pilot-Wissen, Atlas, Glossar, Videothek) und ist aktuell
   B  Messung vorher: die 20 Fragen gegen die alte Suche (services/hilfeWissen.js, nur Hilfe-Fenster), nur Info
   C  Die 20 Fragen gegen die neue Suche (services/hilfeSuche.js): erwartete Antwort, Werkzeug, Video, Quelle
   D  Gleichlauf mit dem Piloten: Modus „wie der Pilot“ gegen frontend/js/pilot-eins.js suche() über die Prüffragen des Piloten
   E  Werkzeug im Connector: tools/list, Ansicht, Anleitung, Aufruf, Vorschau-Sperre, Text-Rückfall, Sprach-Kurzfassung
   F  Kundentext: eigene Texte ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen in Ergebnissen
   G  Skill: Buchhaltung mit ViVi und Hilfe und Fachfragen in SKILL.md, referenz und im ZIP, Pilot-Tabelle
   H  Gegenprobe: ohne hilfe_gesamt keine Antwort, falscher Erwartungswert wird rot, Vorschau-Einträge ohne Freigabe nie
   Aufruf: node tools/mcp-hilfe-pruefen.mjs [--leise]   RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const LEISE = process.argv.includes('--leise');
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; if (!b || !LEISE) console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const info = (t) => console.log('  ··  ' + t);
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* Module umlenken wie tools/mcp-pruefen.mjs: keine Datenbank, fehlende Pakete als Attrappe */
const POOL = { query: async () => { throw new Error('keine Datenbank im Prüfer'); } };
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
const _log = console.warn; console.warn = () => {};
const S = require(B('services/hilfeSuche.js'));
const ALT = require(B('services/hilfeWissen.js'));
const HI = require(B('services/mcp/hilfe.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const V = require(B('services/mcp/visuell.js'));
const RPC = require(B('services/mcpRpc.js'));
const RECHTE = require(B('services/mcpRechte.js'));
const SS = require(B('services/mcp/soSagen.js'));
console.warn = _log;
const K = require(B('generated/frontend-konstanten.json'));

/* ── die 20 Fragen: erwartete erste Antwort (id, oder Prüfung am Text), Werkzeug, Video ── */
const FRAGEN = [
  { q: 'Was ist der Liegenschaftszins?', a: ['glossar', 'h-marktbericht-8', 'h-marktbericht-9'], text: /Liegenschaftszins/, wz: 'marktbericht_preis', glossar: /Liegenschaftszins/ },
  { q: 'Was bedeutet DSCR?', a: ['h-kennzahlen-2', 'h-glossar-9', 'f-tab5.dscr'], wz: 'objekt_kennzahlen', glossar: /DSCR/ },
  { q: 'Wie funktioniert die Kappungsgrenze?', text: /Kappung|§ 558/, wz: 'mietspiegel', video: /mieterhoehung|miete/ },
  { q: 'Wo trage ich die AfA ein?', a: ['h-steuer_tief-3', 'f-tab4.afa_satz', 'h-glossar-0'], wz: 'steuer_je_jahr', video: /afa|steuer/, app: 's3-tax' },
  { q: 'Wie lege ich ein Objekt an?', a: ['c-objekt_neu', 'a-neu', 'c-anlegen'] },
  { q: 'Was ist der Sachwertfaktor?', a: ['h-marktbericht-8', 'h-marktbericht-6', 'glossar'], text: /Sachwert/, wz: 'marktbericht_preis' },
  { q: 'Wie funktioniert der Quick-Check?', a: ['a-quickcheck', 'c-quickcheck', 'h-quickcheck-0', 'h-ablaeufe-1'], video: /quick-boarding|deal-check/ },
  { q: 'Was ist die Mietpreisbremse?', text: /Mietpreisbremse/, wz: 'mietspiegel', glossar: /Mietpotenzial/ },
  { q: 'Wie verbinde ich ViVi?', a: ['h-einstellungen-9'], wz: 'integration_einrichten', video: /vivi-verbinden/ },
  { q: 'Was ist die 15-Prozent-Grenze?', a: ['f-tab2.15prozent_grenze'], video: /15-prozent-grenze/ },
  { q: 'Wie exportiere ich ein PDF für die Bank?', a: ['h-reiter-9', 'a-bankexport', 'h-pdf-0'], video: /bank-pdf/ },
  { q: 'Was ist der LTV?', a: ['h-kennzahlen-3', 'f-tab5.ltv', 'f-tab5.ltv_basis', 'glossar'], wz: 'objekt_kennzahlen', glossar: /LTV/ },
  { q: 'Was bedeutet Restnutzungsdauer?', a: ['glossar', 'h-zielbild-16', 'h-steuer_tief-3'], text: /Restnutzungsdauer/, video: /restnutzungsdauer/, atlas: /Restnutzungsdauer/ },
  { q: 'Wie funktioniert die Spekulationsfrist?', text: /Spekulationsfrist|Zehnjahresfrist|§ 23/, wz: 'objekt_verkauf' },
  { q: 'Was ist der Bodenrichtwert?', a: ['f-tab1.bodenrichtwert', 'h-marktbericht-4', 'glossar'], wz: 'marktbericht_preis', video: /bodenrichtwert/ },
  { q: 'Wie mache ich den Jahresabschluss?', a: ['c-jahresabschluss', 'h-claude-4'], wz: 'jahresabschluss', video: /jahresabgleich/ },
  { q: 'Was ist der Investor Deal Score?', a: ['f-tab8.investor_score', 'h-faq-8', 'h-kennzahlen-12'], wz: 'objekt_kennzahlen', atlas: /Investor Deal Score/ },
  { q: 'Wie lade ich Belege hoch?', a: ['h-import-5', 'c-belege', 'c-hochladen'], wz: 'unterlagen_hochladen', video: /belege|unterlagen/ },
  { q: 'Was kostet DealPilot?', a: ['c-kosten', 'h-claude-5'], wz: 'pakete_und_preise', keinVideo: true },
  { q: 'Was ist Erbbaurecht?', a: ['f-tab1.erbpacht', 'f-tab1.erbbaurecht'] }
];
const LINK = (w) => 'https://app.test/?' + new URLSearchParams(w).toString();
function pruefeFrage(f, e) {
  const g = [];
  const a = e.antwort;
  if (!a) return ['keine Antwort'];
  if (f.a && f.a.indexOf(a.id) < 0) g.push('Antwort ' + a.id + ' statt ' + f.a.join('/'));
  if (f.text && !f.text.test(a.titel + ' ' + a.text)) g.push('Antworttext ohne ' + f.text);
  if (f.wz && !(e.werkzeug && e.werkzeug.name === f.wz)) g.push('Werkzeug ' + (e.werkzeug ? e.werkzeug.name : '-') + ' statt ' + f.wz);
  if (f.video && !(e.videos || []).some((v) => f.video.test(v.id))) g.push('kein Video ' + f.video);
  if (f.keinVideo && (e.videos || []).length) g.push('Video bei einer Preisfrage');
  if (f.glossar && !(e.glossar || []).some((x) => f.glossar.test(x.begriff)) && !(a.id === 'glossar' && f.glossar.test(a.titel))) g.push('Glossar ohne ' + f.glossar);
  if (f.atlas && !(e.ablaeufe || []).some((x) => f.atlas.test(x.station))) g.push('Atlas ohne ' + f.atlas);
  if (f.app && !(a.app && a.app.link.indexOf('reiter=' + encodeURIComponent(f.app)) >= 0)) g.push('kein Sprung in Reiter ' + f.app);
  return g;
}

/* ── A · Quellen ── */
console.log('A  Quellen');
const HG = K.daten && K.daten.hilfe_gesamt;
ok(!!HG, 'frontend-konstanten.json trägt hilfe_gesamt');
ok(HG && HG.pilot.eintraege.length >= 390 && HG.pilot.eintraege.some((e) => e.q === 'feld') && HG.pilot.eintraege.some((e) => e.q === 'claude'),
  'Pilot-Wissen ganz: ' + (HG ? HG.pilot.eintraege.length : 0) + ' Einträge (Hilfe, Claude, Feld-Erklärungen), ' + (HG ? HG.pilot.aktionen.length : 0) + ' Schnellzugriffe');
ok(HG && HG.atlas.length >= 70 && HG.atlas.some((s) => s.vorschau === 'mcp'), 'Prozess-Atlas: ' + (HG ? HG.atlas.length : 0) + ' Stationen, Ablauf „DealPilot für Claude“ als Vorschau markiert');
ok(HG && HG.glossar.length >= 20 && HG.glossar.every((g) => /^https:\/\/dealpilot\.immo\/glossar\.html#/.test(g.url)), 'Glossar der Website: ' + (HG ? HG.glossar.length : 0) + ' Begriffe mit Adresse');
ok(HG && HG.videothek.length >= 40 && HG.videothek.every((v) => v.id && v.titel), 'Videothek: ' + (HG ? HG.videothek.length : 0) + ' Videos');
ok((K.daten.landing_fragen || []).length >= 20, 'Fragen der Website: ' + (K.daten.landing_fragen || []).length);
{
  const r = spawnSync(process.execPath, [path.join(WURZEL, 'tools', 'frontend-konstanten.mjs'), '--pruefen'], { encoding: 'utf8' });
  ok(r.status === 0, 'frontend-konstanten.json ist aktuell (Pilot-Wissen, Atlas, Glossar, Videothek, sonst node tools/frontend-konstanten.mjs)');
}
const PW = (() => { const c = { console: { log() {}, warn() {} } }; c.window = c; vm.createContext(c); vm.runInContext(lies('frontend/js/pilot-wissen.js'), c); return c.DpPilotWissen; })();
ok(JSON.stringify(PW.eintraege) === JSON.stringify(HG.pilot.eintraege), 'Einträge Zeichen für Zeichen wie frontend/js/pilot-wissen.js');

/* ── B · Messung vorher ── */
console.log('B  Messung vorher (alte Suche: nur Hilfe-Fenster)');
{
  let gefunden = 0, passend = 0;
  const leer = [];
  FRAGEN.forEach((f) => {
    const t = ALT.suchen(f.q, 4, new Set(['mcp']));
    if (t.length) gefunden++; else leer.push(f.q);
    const tx = t.length ? t[0].ueberschrift + ' ' + t[0].text : '';
    if (t.length && (!f.text || f.text.test(tx)) && (!f.a || f.a.some((id) => id.startsWith('h-') && t[0].thema_id + '-' === id.replace(/\d+$/, '').slice(2)))) passend++;
  });
  info('alte Suche: ' + gefunden + ' von 20 mit Treffer, ohne Treffer: ' + (leer.join(', ') || 'keine') + ', keine Videos, kein Glossar der Website, keine Feld-Erklärungen, keine Sprünge');
}

/* ── C · die 20 Fragen ── */
console.log('C  Die 20 Fragen an der neuen Suche');
const FREI = new Set(['mcp']);
const ERG = {};
FRAGEN.forEach((f) => {
  const e = S.suchen(f.q, { frei: FREI, link: LINK });
  ERG[f.q] = e;
  const g = pruefeFrage(f, e);
  ok(!g.length, '„' + f.q + '“ → ' + (e.antwort ? e.antwort.id + ' (' + e.antwort.quelle + ')' : 'nichts') + (e.werkzeug ? ', ' + e.werkzeug.name : '')
    + ((e.videos || []).length ? ', Video ' + e.videos[0].id : '') + (g.length ? '  FEHLT: ' + g.join(' | ') : ''));
});
ok(FRAGEN.every((f) => ERG[f.q].antwort && ERG[f.q].antwort.wo), 'jede Antwort nennt ihre Stelle (wo)');
ok(FRAGEN.filter((f) => (ERG[f.q].videos || []).length).length >= 15, 'mindestens 15 der 20 Fragen mit Lernvideo (' + FRAGEN.filter((f) => (ERG[f.q].videos || []).length).length + ')');
ok(FRAGEN.every((f) => (ERG[f.q].videos || []).every((v) => /^https:\/\/dealpilot\.immo\/videothek\.html\?v=[a-z0-9-]+(&t=\d+)?$/.test(v.url))), 'Video-Links auf die Videothek mit Kapitel-Sprung (?v=&t=)');
ok(FRAGEN.every((f) => { const a = ERG[f.q].antwort; return a.id === 'glossar' || a.id.startsWith('a-') || /^https:\/\/app\.test\/\?zu=hilfe&thema=/.test(a.link || ''); }), 'Antworten aus der App springen in den Piloten (zu=hilfe&thema=…&abschnitt=…)');
ok(Object.values(ERG).some((e) => (e.ablaeufe || []).some((x) => /zu=atlas&thema=[a-z]+&station=/.test(x.link || ''))), 'Abläufe springen in den Prozess-Atlas an die Station (zu=atlas)');
{
  const e = S.suchen('Wie hoch sind die aktuellen Bauzinsen?', { frei: FREI, link: LINK });
  ok(e.extern && e.extern.erlaubt && /eigenen Websuche/.test(e.extern.hinweis) && /externe Quelle/.test(e.extern.hinweis) && /maßgeblich/.test(e.extern.hinweis),
    'aktuelle Daten von außen (Bauzinsen): Websuche erlaubt, als externe Quelle, DealPilot maßgeblich');
  ok(FRAGEN.every((f) => !ERG[f.q].extern), 'Fach- und Bedienfragen ohne Hinweis auf Websuche');
  const l = S.suchen('xyzzy qwrtz', { frei: FREI, link: LINK });
  ok(l.ok && l.treffer === 0 && !l.antwort, 'Unsinn findet nichts (ehrlich statt Zufallstreffer)');
}

/* ── D · Gleichlauf mit dem Piloten ── */
console.log('D  Gleichlauf mit frontend/js/pilot-eins.js');
{
  const c = { console: { log() {}, warn() {} }, innerWidth: 1280, setTimeout() {}, location: { search: '' }, DpVorschau: { istFrei: () => true },
    document: { readyState: 'complete', addEventListener() {}, getElementById: () => null }, addEventListener() {} };
  c.window = c; vm.createContext(c);
  vm.runInContext(lies('frontend/js/pilot-wissen.js'), c);
  vm.runInContext(lies('frontend/js/pilot-eins.js'), c);
  const T = await import(pathToFileURL(path.join(WURZEL, 'tools', 'pilot-tabelle.mjs')).href);
  const fragen = T.TESTFRAGEN.map((t) => t.q).concat(FRAGEN.map((f) => f.q), ['Wie rufe ich den Piloten?', 'Was zeigt das Portfolio-Cockpit?']);
  const ab = [];
  fragen.forEach((q) => {
    const a = c.DpPilot.suche(q, 3, {}).map((x) => x.e.id).join(',');
    const b = S.pilotSuche(q, 3, { frei: () => true }).map((x) => x.e.id).join(',');
    if (a !== b) ab.push(q + ' (Pilot ' + a + ' · Connector ' + b + ')');
  });
  ok(!ab.length, fragen.length + ' Fragen: Modus „wie der Pilot“ liefert dieselben drei Treffer wie F1' + (ab.length ? ': ' + ab.slice(0, 3).join(' | ') : ''));
}

/* ── E · Werkzeug im Connector ── */
console.log('E  Werkzeug im Connector');
{
  const l = W.liste();
  const hs = l.filter((t) => t.name === 'hilfe_suchen');
  ok(hs.length === 1, 'tools/list: hilfe_suchen genau einmal (' + l.length + ' Werkzeuge)');
  ok(W.finde('hilfe_suchen') === HI.WERKZEUG && !!W.AUSGELASSEN.hilfe_suchen, 'im Connector das eigene hilfe_suchen (services/mcp/hilfe.js), das des Bots bleibt für Telegram');
  const d = hs[0] ? hs[0].description : '';
  ok(/Wann nehmen/.test(d) && /Wann nicht/.test(d) && /Fachfragen/.test(d) && /BEVOR/.test(d) && /Liegenschaftszins/.test(d), 'Beschreibung: Bedien- UND Fachfragen, BEVOR geantwortet wird, Wann nehmen/nicht');
  ok(/eigenen Websuche/.test(d) && /externe Quelle/.test(d) && /maßgeblich/.test(d), 'Beschreibung: aktuelle Daten von außen per eigener Websuche, gekennzeichnet, DealPilot maßgeblich');
  ok(hs[0] && hs[0].annotations && hs[0].annotations.readOnlyHint === true, 'liest nur (readOnlyHint)');
  const mit = V.listeErgaenzen(hs)[0];
  ok(mit && mit._meta && mit._meta.ui && mit._meta.ui.resourceUri === HI.UI_URI && mit._meta['openai/outputTemplate'] === HI.UI_URI, 'tools/list: Ansicht ' + HI.UI_URI + ' (Claude und ChatGPT)');
  ok(V.RESSOURCEN.some((r) => r.uri === HI.UI_URI), 'resources/list führt die Ansicht Hilfe');
  const r = V.ressourceLesen(HI.UI_URI, 'https://app.test');
  const html = r && r.contents && r.contents[0] && r.contents[0].text || '';
  ok(/DealPilot · Hilfe/.test(html) && /--dp-logo-rahmen/.test(html) && /window\.DPB/.test(html), 'Ansicht: DealPilot-Kopf, nur das DealPilot-Logo, Brücke für Knöpfe (ansichtStil.js)');
  ok(!/<script[^>]+src=/i.test(html) && !/<link[^>]+href=/i.test(html) && !/@import/.test(html), 'Ansicht ohne externe Skripte, Schriften oder Bilder');
  const al = RPC.ansichtAlias('ui://dealpilot/hilfe-v6400.html', 'https://app.test');
  ok(!!(al && al.contents && /DealPilot · Hilfe/.test(al.contents[0].text)), 'ältere oder künftige Adresse ui://dealpilot/hilfe-v….html liefert die aktuelle Ansicht (Alias)');
  ok(RPC.SERVER_VERSION === '6430', 'SERVER_VERSION 6430');
  ok(/\(12\) Bedien- und Fachfragen/.test(RPC.ANLEITUNG) && /\(17\) Aktuelle Daten von außen/.test(RPC.ANLEITUNG) && /externe Quelle/.test(RPC.ANLEITUNG) && /\(11\)[^]*keine Websuche/.test(RPC.ANLEITUNG),
    'Anleitung: (12) Bedien- und Fachfragen mit hilfe_suchen, (17) Websuche nur für Daten von außen, (11) Mietspiegel weiter nie aus dem Netz');
  ok(RECHTE.darf('hilfe_suchen', 'lesen', {}), 'Rechte: hilfe_suchen für jedes Konto');

  /* Aufruf am echten Werkzeug, Vorschau-Freigabe und Link ersetzt */
  const ctx = { userId: '00000000-0000-0000-0000-000000000001', basis: 'https://app.test' };
  HI._setzeDeps({ frei: async () => new Set(['mcp']), link: (c, w) => LINK(w) });
  const e = await W.finde('hilfe_suchen').fn(ctx, { frage: 'Wie mache ich den Jahresabschluss?' });
  ok(e.art === 'hilfe' && e.antwort && e.antwort.id === 'c-jahresabschluss' && /Bitte nimm jahresabschluss/.test((e.werkzeug || {}).nachricht || ''),
    'Aufruf mit Freigabe: Jahresabschluss aus „DealPilot für Claude“, Werkzeug mit fertiger Bitte für jahresabschluss');
  ok(/Quelle/.test(e.hinweis) && /nichts erfinden/.test(e.hinweis), 'Hinweis an Claude: mit Quelle antworten, nichts erfinden');
  HI._setzeDeps({ frei: async () => new Set(), link: (c, w) => LINK(w) });
  const ohne = await W.finde('hilfe_suchen').fn(ctx, { frage: 'Wie mache ich den Jahresabschluss?' });
  const ids = [ohne.antwort && ohne.antwort.id].concat((ohne.weitere || []).map((x) => x.id));
  ok(ids.every((id) => !/^c-/.test(id || '')) && !(ohne.ablaeufe || []).some((x) => x.ablauf_id === 'claude'), 'ohne Freigabe der Vorschau: keine Claude-Einträge und kein Ablauf „DealPilot für Claude“');
  const leer = await W.finde('hilfe_suchen').fn(ctx, { frage: 'xyzzy qwrtz' });
  ok(leer.treffer === 0 && /nichts in der Hilfe/.test(leer.hinweis) && /nicht aus DealPilot stammt/.test(leer.hinweis) && leer.knoepfe.some((k) => /zu=hilfe/.test(k.link || '')),
    'nichts gefunden: ehrlich, allgemeines Wissen nur gekennzeichnet, Knopf in den Piloten');
  HI._setzeDeps(null);

  const ant = V.antwort('hilfe_suchen', ERG['Was ist der Liegenschaftszins?']);
  const md = ant.content[0].text;
  ok(ant.structuredContent.art === 'hilfe' && /^## Hilfe: Was ist der Liegenschaftszins\?/.test(md) && /Liegenschaftszinssatz/.test(md) && /\*\*Videos\*\*/.test(md) && /marktbericht_preis/.test(md),
    'Text-Rückfall (ohne Ansicht): Antwort mit Quelle, Videos und Werkzeug');
  const sp = SS._BILDEN && SS._BILDEN.hilfe_suchen ? SS._BILDEN.hilfe_suchen(ERG['Was bedeutet DSCR?']) : null;
  ok(typeof sp === 'string' && /^Laut Hilfe/.test(sp) && sp.length <= 400, 'Sprach-Kurzfassung (Hub): „' + String(sp).slice(0, 80) + ' …“');
  const spAlt = SS._BILDEN.hilfe_suchen({ treffer: 1, abschnitte: [{ thema: 'Objekte', ueberschrift: 'x', text: 'Ein Satz. Zweiter Satz.' }] });
  ok(/Laut Hilfe unter Objekte/.test(spAlt), 'Sprach-Kurzfassung versteht die alte Form weiter');
  const sj = lies('frontend/js/sprung.js');
  ok(/s\.zu === 'atlas'/.test(sj) && /'station'\]/.test(sj) && /DealPilotAtlas\.oeffne\(s\.thema/.test(sj), 'App: sprung.js öffnet ?zu=atlas&thema=&station= den Prozess-Atlas');
  ok(/js\/sprung\.js\?v=v6430/.test(lies('frontend/index.html')), 'Cache-Buster sprung.js v6430');
}

/* ── F · Kundentext ── */
console.log('F  Kundentext');
{
  const eigen = [HI.WERKZEUG.beschreibung, S.EXTERN_TEXT];
  const hq = lies('backend/src/services/mcp/hilfe.js').replace(/\/\*[\s\S]*?\*\//g, '');
  (hq.match(/'[^'\n]{12,}'/g) || []).forEach((s) => eigen.push(s));
  const sq = lies('backend/src/services/hilfeSuche.js').replace(/\/\*[\s\S]*?\*\//g, '');
  (sq.match(/'[A-ZÄÖÜ][^'\n]{10,}'/g) || []).forEach((s) => eigen.push(s));
  const ui = lies('backend/src/services/mcp/ui/hilfe.html').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  (ui.match(/'[A-ZÄÖÜ][^'\n]{6,}'/g) || []).forEach((s) => eigen.push(s));
  /* nur Sätze (mindestens drei Wörter, kein Code) */
  const saetze = eigen.filter((s) => (s.match(/ /g) || []).length >= 2 && !/[(){}=<>\[\]|]|\.(js|html)\b|function|return /.test(s));
  const schlecht = saetze.filter((s) => /–|;/.test(s.replace(/&[a-z]+;|&#\d+;/g, '')));
  ok(!schlecht.length && saetze.length >= 20, saetze.length + ' eigene Texte ohne „–“ und „;“' + (schlecht.length ? ': ' + schlecht.slice(0, 2).join(' | ') : ''));
  const alle = JSON.stringify(Object.values(ERG));
  const namen = alle.match(/Sprengnetter|PriceHubble|ImmobilienScout|Immowelt|GeoMap|RealEstatePilot|empirica|Immonet/gi);
  ok(!namen, 'keine Datenquellen- oder Anbieter-Namen in den 20 Ergebnissen' + (namen ? ': ' + [...new Set(namen)].join(', ') : ''));
  ok(!/Kerosin/.test(alle), 'kein „Kerosin“');
}

/* ── G · Skill und Pilot-Tabelle ── */
console.log('G  Skill und Pilot');
{
  const sk = lies('Dateien/MCP/skills/dealpilot-vivi/SKILL.md'), ab = lies('Dateien/MCP/skills/dealpilot-vivi/referenz/ablaeufe.md');
  ok(/### 6 · Buchhaltung mit ViVi/.test(sk) && /nie ohne mein Ja und nie ohne ViVi-Verknüpfung/.test(sk) && /lesen nur/.test(sk), 'SKILL.md: Buchhaltung mit ViVi (lesen, zuordnen, Buchen nur mit Ja und Verknüpfung)');
  ok(/## Hilfe und Fachfragen/.test(sk) && /hilfe_suchen/.test(sk) && /externe Quelle/.test(sk) && /Mietspiegel und Miethöhe kommen nie aus dem Netz/.test(sk), 'SKILL.md: Hilfe und Fachfragen mit hilfe_suchen, Websuche nur von außen');
  ok(/## 6 · Buchhaltung mit ViVi/.test(ab) && /`belege_liste`/.test(ab) && /`vivi_belege`/.test(ab) && /`einlesen_uebernehmen` erst nach meinem Ja/.test(ab) && /nur über den Connector ViVi/.test(ab), 'referenz/ablaeufe.md: Ablauf Buchhaltung Schritt für Schritt');
  ok(/## Hilfe und Fachfragen/.test(ab), 'referenz/ablaeufe.md: Hilfe und Fachfragen');
  const kt = (sk + ab).split('\n').filter((z) => /Buchhaltung|Fachfrage|hilfe_suchen|Websuche/.test(z));
  ok(!kt.some((z) => /–|;/.test(z)), 'neue Skill-Zeilen ohne „–“ und „;“');
  const z = spawnSync(process.execPath, [path.join(WURZEL, 'tools', 'skill-zip-bauen.mjs'), 'dealpilot-vivi', '--pruefen'], { encoding: 'utf8' });
  ok(z.status === 0, 'Skill-ZIP aktuell (frontend/downloads/dealpilot-vivi-skill.zip)');
  const zip = fs.readFileSync(path.join(WURZEL, 'frontend', 'downloads', 'dealpilot-vivi-skill.zip')).toString('utf8');
  ok(/Buchhaltung mit ViVi/.test(zip) && /Hilfe und Fachfragen/.test(zip), 'ZIP trägt beide neuen Abschnitte');
  ok(/dealpilot-vivi-skill\.zip\?v=v6430/.test(lies('frontend/js/mcp-apps.js')) && /js\/mcp-apps\.js\?v=v6430/.test(lies('frontend/index.html')), 'Download-Buster v6430 (mcp-apps.js und index.html)');
  const T = await import(pathToFileURL(path.join(WURZEL, 'tools', 'claude-pilot-tabelle.mjs')).href + '?' + Date.now());
  const E = T.EINTRAEGE || T.FAEHIGKEITEN || T.default || null;
  const tq = lies('tools/claude-pilot-tabelle.mjs');
  ok(/id: 'fachfragen'/.test(tq) && /id: 'buchhaltung_vivi'/.test(tq), 'Pilot-Tabelle: Einträge fachfragen und buchhaltung_vivi');
  ok(PW.eintraege.some((e) => e.id === 'c-fachfragen') && PW.eintraege.some((e) => e.id === 'c-buchhaltung_vivi'), 'pilot-wissen.js neu erzeugt (c-fachfragen, c-buchhaltung_vivi)');
  void E;
}

/* ── H · Gegenprobe ── */
console.log('H  Gegenprobe');
{
  ok(pruefeFrage(FRAGEN[0], Object.assign({}, ERG[FRAGEN[0].q], { antwort: { id: 'h-falsch', titel: 'x', text: 'y', wo: 'z' } })).length > 0, 'falsche Antwort wird erkannt');
  ok(pruefeFrage(FRAGEN[8], Object.assign({}, ERG[FRAGEN[8].q], { videos: [] })).length > 0, 'fehlendes Video wird erkannt');
  const kAlt = require(B('generated/frontend-konstanten.json'));
  S._setzeKonstanten({ daten: Object.assign({}, kAlt.daten, { hilfe_gesamt: undefined }) });
  const e = S.suchen('Was ist der Liegenschaftszins?', { frei: FREI, link: LINK });
  ok(e.ok === false && /nicht geladen/.test(e.hinweis), 'ohne hilfe_gesamt: keine erfundene Antwort, Weg in den Piloten');
  S._setzeKonstanten(kAlt);
  const altLeer = ALT.suchen('Wie funktioniert die Spekulationsfrist?', 4, FREI).length === 0;
  const neu = S.suchen('Wie funktioniert die Spekulationsfrist?', { frei: FREI, link: LINK });
  ok(altLeer && neu.antwort && /Spekulationsfrist/.test(neu.antwort.text), 'Spekulationsfrist: alte Suche leer, neue findet die Feld-Erklärung');
  const ohneFrei = S.suchen('Kann Claude mit mir den Jahresabschluss machen?', { frei: new Set(), link: LINK });
  ok(!(ohneFrei.antwort && /^c-/.test(ohneFrei.antwort.id)), 'Claude-Frage ohne Freigabe: kein Claude-Eintrag');
}

/* ── I · Ansicht im Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp) ── */
const bilderArg = (process.argv.find((x) => x.startsWith('--bilder=')) || '').slice(9);
async function browser() {
  console.log('I  Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil)');
  const os = await import('node:os'), http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = V.ressourceLesen(HI.UI_URI, 'https://app.test').contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  HI._setzeDeps({ frei: async () => new Set(['mcp']), link: (c, w) => 'https://app.dealpilot.immo/?' + new URLSearchParams(w).toString() });
  const ctx = { userId: '00000000-0000-0000-0000-000000000001', basis: 'https://app.dealpilot.immo' };
  const BSP = {};
  for (const [k, q] of [['liegenschaftszins', 'Was ist der Liegenschaftszins?'], ['kappungsgrenze', 'Wie funktioniert die Kappungsgrenze?'], ['jahresabschluss', 'Wie mache ich den Jahresabschluss?'],
    ['bauzinsen', 'Wie hoch sind die aktuellen Bauzinsen?'], ['afa', 'Wo trage ich die AfA ein?'], ['leer', 'xyzzy qwrtz']]) BSP[k] = await W.finde('hilfe_suchen').fn(ctx, { frage: q });
  HI._setzeDeps(null);
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];window.__links=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'pruefer'},hostCapabilities:{},hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/open-link'){window.__links.push(m.params.url);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc).replace(/</g, '\\u003c')}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && BSP[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(BSP[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'hilfe-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const r=d.documentElement;const eigen=[...d.querySelectorAll('h3,.lab,button,.fuss,.chip,.meldung')].map(e=>e.innerText).join(' | ');
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',h2:(d.querySelector('.antwort h2')||{}).textContent||'',videos:d.querySelectorAll('.video').length,stationen:d.querySelectorAll('.station').length,
weitere:d.querySelectorAll('details').length,werkzeug:!!d.querySelector('.werkzeug'),extern:!!d.querySelector('.extern'),knoepfe:d.querySelectorAll('[data-a]').length,
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,b=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&b.width>=60&&b.height>=12})(),
eigen:eigen,text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf') && !!${D}.querySelector('h1,.meldung')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m;
  }
  async function foto(name, hoehe, breite) {
    if (!bilderArg) return;
    const ziel = path.resolve(WURZEL, bilderArg); fs.mkdirSync(ziel, { recursive: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 4000), deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 250));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/[–;]/.test(m.eigen)) f.push('Gedankenstrich oder Semikolon in eigenen Texten'); if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); return f; };
  const ERW = { liegenschaftszins: (m) => /Liegenschaftszinssatz/.test(m.h2) && m.videos >= 1 && m.werkzeug && m.weitere >= 2,
    kappungsgrenze: (m) => m.videos >= 2 && m.werkzeug && /Kappung|558/.test(m.text), jahresabschluss: (m) => /Jahresabschluss/.test(m.h2) && m.videos >= 1 && m.werkzeug,
    bauzinsen: (m) => m.extern && /externe Quelle/.test(m.text), afa: (m) => /AfA/.test(m.h2) && m.videos >= 1 && /Reiter Steuer öffnen/.test(m.text),
    leer: (m) => /nichts in der Hilfe/.test(m.text) && m.knoepfe >= 1 };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(BSP)) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt'));
      await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    const hell = await messen('afa', 'light', 720), dunkel = await messen('afa', 'dark', 720);
    ok(hell.bg !== dunkel.bg, 'Host-Thema wirkt: hell ' + hell.bg + ', dunkel ' + dunkel.bg);
    await messen('kappungsgrenze', 'light', 720);
    await js(`[...${D}.querySelectorAll('button')].find(b=>b.textContent==='Für mein Objekt rechnen').click()`); await new Promise((r) => setTimeout(r, 300));
    const nachr = await js('window.__nachrichten');
    ok(nachr && nachr.length === 1 && Array.isArray(nachr[0].content) && /Bitte nimm mietspiegel/.test(nachr[0].content[0].text), 'Knopf „Für mein Objekt rechnen“: ui/message mit content als Liste (mietspiegel)');
    await js(`${D}.querySelector('.video').click()`); await new Promise((r) => setTimeout(r, 300));
    const links = await js('window.__links');
    ok(links && links.length === 1 && /^https:\/\/dealpilot\.immo\/videothek\.html\?v=/.test(links[0]), 'Video-Karte öffnet die Videothek über ui/open-link (' + (links && links[0] || '') + ')');
    await js(`${D}.querySelector('details summary').click()`); await new Promise((r) => setTimeout(r, 200));
    ok(await js(`${D}.querySelector('details').open === true`), 'weitere Treffer klappen auf');
    ansicht = fs.readFileSync(B('services/mcp/ui/hilfe.html'), 'utf8');
    const g = maengel(await messen('afa', 'light', 720));
    ok(g.some((x) => /Logo fehlt/.test(x)), 'Gegenprobe: Ansicht ohne ansichtStil wird ROT (' + g.join('; ') + ')');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n + ' Punkten' : 'sauber  ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
