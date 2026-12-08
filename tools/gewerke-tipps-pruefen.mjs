// tools/gewerke-tipps-pruefen.mjs · v6590 gewerke-tipps-1 (08.12.2026)
//
// Marcel 08.12.2026: Beschreibung je Standardstufe beim Ueberfahren der Gewerke (Tipps an), Mehrfachauswahl
// (Fussboeden), Habighorst 17 (Standardstufe 4 wurde von abgeleiteten Gewerken auf 3,29 ueberstimmt).
//
// Prueft:
//   A  Datenquelle frontend/js/data/gebaeudestandard-anlage4.js: 9 Gewerke x 5 Stufen, Schluessel und
//      Waegungsanteile = Rechenkern (nhk2010.js gewerke_gewicht, anlage2.js WAEGUNGSANTEILE_EFH), Felder ausst_*
//      stehen in index.html, Stichproben des Verordnungstexts, der Text steht an KEINER zweiten Stelle im Frontend.
//   B  Kette Mehrfachauswahl: #ausst_anteile im HTML, in storage.js WM_FIELDS, in dealpilot-mb.js ZUSATZ,
//      Mapper liest es; Skripte mit Buster geladen (Daten vor UI); UI nur var(--gold), keine Gold-Literale;
//      Tipps-Schalter DpTip.getMode() !== 'off' fuer das Oeffnen beim Ueberfahren.
//   C  Logik der UI-Datei echt im vm (Mittel auf halbe Stufen, veraltete Mehrfachauswahl ungueltig).
//   G  Gegenproben: verstellter Waegungsanteil, fehlende Stufe, Gold-Literal -> jeweils rot.
//
//   node tools/gewerke-tipps-pruefen.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
let n = 0, rot = 0;
const ok = (was, b, ist) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + was + (!b && ist !== undefined ? ' -> ' + String(ist).slice(0, 200) : '')); };

function ladeDaten(src) {
  const ctx = { window: {}, module: { exports: {} } };
  vm.runInNewContext(src, ctx);
  return ctx.module.exports;
}
const DATEN_SRC = lies('frontend/js/data/gebaeudestandard-anlage4.js');
const NHK = await import(pathToFileURL(path.join(WURZEL, 'marktbericht/backend/src/lib/nhk2010.js')).href);
const A2 = await import(pathToFileURL(path.join(WURZEL, 'marktbericht/backend/src/lib/anlage2.js')).href);
const HTML = lies('frontend/index.html');

function pruefeDaten(D, kennung) {
  const f = [];
  const G = NHK.NHK_2010.gewerke_gewicht;
  if (!D || !Array.isArray(D.gewerke) || D.gewerke.length !== 9) f.push('nicht 9 Gewerke');
  (D.gewerke || []).forEach((g) => {
    if (!Array.isArray(g.stufen) || g.stufen.length !== 5 || g.stufen.some((t) => typeof t !== 'string' || t.trim().length < 8)) f.push(g.key + ': nicht 5 Stufentexte');
    if (G[g.key] !== g.anteil) f.push(g.key + ': Anteil ' + g.anteil + ' statt ' + G[g.key]);
    if (A2.WAEGUNGSANTEILE_EFH[g.key] !== g.anteil) f.push(g.key + ': anlage2 ' + A2.WAEGUNGSANTEILE_EFH[g.key]);
    if (!/^ausst_/.test(g.feld) || !new RegExp('<select id="' + g.feld + '"').test(HTML)) f.push(g.feld + ' fehlt im HTML');
  });
  const summe = (D.gewerke || []).reduce((a, g) => a + g.anteil, 0);
  if (summe !== 100) f.push('Summe ' + summe);
  return f;
}

console.log('── A · Datenquelle (Anlage 4 ImmoWertV III Nr. 1)');
const D = ladeDaten(DATEN_SRC);
const fehlerA = pruefeDaten(D);
ok('9 Gewerke x 5 Stufen, Schlüssel und Wägungsanteile = nhk2010.js und anlage2.js, Summe 100, Felder im HTML', fehlerA.length === 0, fehlerA.join('; '));
const probe = [
  ['aussenwaende', 4, /^Verblendmauerwerk, zweischalig, hinterlüftet, Vorhangfassade \(z\. B\. Naturschiefer\); Wärmedämmung \(nach ca\. 2005\)$/],
  ['fussboeden', 1, /^ohne Belag$/],
  ['fussboeden', 3, /^Linoleum-, Teppich-, Laminat- und PVC-Böden besserer Art und Ausführung, Fliesen, Kunststeinplatten$/],
  ['heizung', 4, /^Fußbodenheizung, Solarkollektoren für Warmwassererzeugung, zusätzlicher Kaminanschluss$/],
  ['heizung', 5, /Blockheizkraftwerk, Wärmepumpe, Hybrid-Systeme/],
  ['fenster_tueren', 4, /^Dreifachverglasung, Sonnenschutzglas/],
  ['sanitaer', 3, /^1 Bad mit WC, Dusche und Badewanne, Gäste-WC; Wand- und Bodenfliesen, raumhoch gefliest$/],
];
const pf = probe.filter(([k, s, re]) => !re.test((D.gewerk(k) || { stufen: [] }).stufen[s - 1] || ''));
ok('Stichproben des Verordnungstexts (7 Zellen wörtlich)', pf.length === 0, pf.map((p) => p[0] + ' ' + p[1]).join(', '));
ok('gewerk() findet über Feld und Schlüssel', D.gewerk('ausst_fussboeden') === D.gewerk('fussboeden') && D.gewerk('fussboeden').name === 'Fußböden');
/* EINE Quelle: ein markanter Satz steht im Frontend nur in der Datendatei */
const doppelt = [];
const such = (dir) => fs.readdirSync(path.join(WURZEL, dir), { withFileTypes: true }).forEach((e) => {
  const rel = dir + '/' + e.name;
  if (e.isDirectory()) { if (!/node_modules|landing|handbuch/.test(rel)) such(rel); return; }
  if (!/\.(js|html)$/.test(e.name) || rel === 'frontend/js/data/gebaeudestandard-anlage4.js') return;
  const s = fs.readFileSync(path.join(WURZEL, rel), 'utf8');
  if (/Fugenglattstrich|Harfentreppe|Spalierputz/.test(s)) doppelt.push(rel);
});
such('frontend');
ok('EINE Quelle: Stufentexte stehen an keiner zweiten Stelle im Frontend', doppelt.length === 0, doppelt.join(', '));

console.log('── B · Kette und Einbindung');
ok('#ausst_anteile als verstecktes Feld in index.html', /<input type="hidden" id="ausst_anteile">/.test(HTML));
ok('storage.js WM_FIELDS führt ausst_anteile (speichern und beim Objektwechsel leeren)', /var WM_FIELDS = \[[\s\S]*?'ausst_anteile'[\s\S]*?\];/.test(lies('frontend/js/storage.js')));
ok('dealpilot-mb.js schickt ausst_anteile an den Marktbericht', /var ZUSATZ = \[[\s\S]*?'ausst_anteile'/.test(lies('frontend/js/dealpilot-mb.js')));
ok('Mapper liest ausst_anteile -> ausstattung_anteile', /ausstattung_anteile: anteileAus\(d\)/.test(lies('marktbericht/backend/src/services/DealPilotObjectMapper.js')));
const iDat = HTML.indexOf('js/data/gebaeudestandard-anlage4.js?v='), iUi = HTML.indexOf('js/gewerke-tipps.js?v=');
ok('Skripte geladen, mit Buster, Daten vor UI', iDat > 0 && iUi > iDat);
const UI = lies('frontend/js/gewerke-tipps.js');
const goldLit = (s) => /#(c9a84c|e8cc7a|b8932f|d8b85e|9a7f33)\b|rgba\(\s*201\s*,\s*168\s*,\s*76/i.test(s);
ok('UI-Datei: Farben nur über var(--gold), kein Gold-Literal (Whitelabel)', /var\(--gold\)/.test(UI) && !goldLit(UI));
ok('Öffnen beim Überfahren nur mit Tipps an (DpTip.getMode() !== off) und nur auf Hover-Geräten', /function tippsAn\(\)[\s\S]{0,120}DpTip\.getMode\(\) === 'off'/.test(UI)
  && (UI.match(/hoverGeraet\(\) && tippsAn\(\)/g) || []).length === 2);
ok('Handy: Tafel als Blatt (schmal <= 640 px), Knopf per Tippen, Schließen per ✕/Esc', /\.dp-gt-tafel\.blatt\{position:fixed;left:16px;right:16px/.test(UI) && /e\.key === 'Escape'/.test(UI) && /data-gt="zu"/.test(UI));
ok('Texte nur aus DpGebaeudestandard, nicht im UI', /window\.DpGebaeudestandard/.test(UI) && !/Fugenglattstrich|Harfentreppe|Kunststeinplatten/.test(UI));

console.log('── C · Logik der UI am echten Code (vm, gestelltes DOM)');
{
  const el = {};
  const mk = (id, v) => (el[id] = { id, value: v, parentNode: { classList: { add() {} }, querySelector: () => null, appendChild() {} }, addEventListener() {}, dispatchEvent() {}, classList: { toggle() {}, add() {}, contains: () => false } });
  mk('ausst_fussboeden', '3'); mk('ausst_anteile', '{"fussboeden":[2,4]}'); mk('oe-gewerke', '');
  const doc = { readyState: 'complete', getElementById: (i) => el[i] || null, addEventListener() {}, removeEventListener() {}, head: { appendChild() {} }, body: { appendChild() {} }, createElement: () => ({ style: {}, setAttribute() {}, addEventListener() {}, classList: { add() {}, toggle() {}, contains: () => false } }) };
  const win = { document: doc, addEventListener() {}, matchMedia: () => ({ matches: true }), innerWidth: 1280 };
  win.window = win;
  vm.runInNewContext(DATEN_SRC, { window: win, module: undefined });
  vm.runInNewContext(UI, { window: win, document: doc, Event: function (t) { this.type = t; }, setTimeout: () => 0, clearTimeout() {}, JSON, Math, Number, String, Array, Object });
  const T = win.DpGewerkeTipps;
  ok('Mehrfachauswahl 2+4 gilt, wenn das Select das Mittel 3 trägt', JSON.stringify(T.stufenVon('ausst_fussboeden')) === '[2,4]');
  el.ausst_fussboeden.value = '4';
  ok('Gegenprobe: Select von Hand auf 4 -> Mehrfachauswahl 2+4 ungültig', T.stufenVon('ausst_fussboeden') === null);
  el.ausst_fussboeden.value = '3.5'; el.ausst_anteile.value = '{"fussboeden":[3,4]}';
  ok('3+4 -> Mittel 3,5 (halbe Stufe) gilt', JSON.stringify(T.stufenVon('ausst_fussboeden')) === '[3,4]');
  el.ausst_fussboeden.value = '3.5'; el.ausst_anteile.value = '{"fussboeden":[2,3,5]}';
  ok('2+3+5 -> Mittel 3,33 auf halbe Stufen 3,5 gerundet, gilt', JSON.stringify(T.stufenVon('ausst_fussboeden')) === '[2,3,5]');
  /* Rechenkern rundet gleich: anteileFuer akzeptiert dieselbe Kombination */
  ok('Rechenkern nhk2010.anteileFuer rundet das Mittel gleich (2+3+5 bei Stufe 3,5)', JSON.stringify(NHK.anteileFuer({ fussboeden: [2, 3, 5] }, 'fussboeden', 3.5)) === '[2,3,5]'
    && NHK.anteileFuer({ fussboeden: [2, 4] }, 'fussboeden', 4) === null);
}

console.log('── G · Gegenproben');
{
  const kaputt1 = ladeDaten(DATEN_SRC.replace("name: 'Fußböden', anteil: 5", "name: 'Fußböden', anteil: 6"));
  ok('verstellter Wägungsanteil (Fußböden 6) wird rot', pruefeDaten(kaputt1).length > 0);
  const kaputt2 = ladeDaten(DATEN_SRC.replace("      'ohne Belag',\n", '').replace("      'ohne Belag',\r\n", ''));
  ok('fehlende Stufe (Fußböden ohne Stufe 1) wird rot', pruefeDaten(kaputt2).length > 0);
  ok('Gold-Literal in der UI würde erkannt', goldLit(UI + '\n.x{color:#C9A84C}'));
}

console.log(rot ? 'RC=1 · ' + rot + ' von ' + n + ' rot' : 'RC=0 sauber · ' + n + ' Punkte');
process.exit(rot ? 1 : 0);
