#!/usr/bin/env node
/* v7560 · BMF-Rechner („Anschaffungskosten & BMF-Kaufpreisaufteilung“) komplett, an den ECHTEN Dateien, ohne Browser.
 * Marcel 12.12.2026: „bitte prüfe auch mit mehreren beispielen den kompletten bmf-rechner. alle funktionen und alle
 * berechnungen und auch die Anschaffungskosten und kpa und alles was da ist. passt das?“
 *
 * Maßstab: das amtliche Anwendungsbeispiel der Arbeitshilfe (Anleitung Stand März 2026, Anhang I bis III,
 * Dateien/BMF-Arbeitshilfe/2026-03/) und Handrechnungen nach Gesetz (GNotKG Tabelle B, GrEStG, § 6 Abs. 1 Nr. 1a,
 * § 7 Abs. 4 EStG), jede Zahl mit Rechenweg im Kommentar. Die Arbeitshilfe selbst rechnet nur LibreOffice im
 * Backend (bmfService.js): ohne --live steht ihr Ergebnis hier als EINGABE (Stub), geprüft wird alles davor und danach.
 *
 *  A  Anschaffungskosten (Schritt 1): Notar/Grundbuch nach GNotKG (gnotkg.js), Grunderwerbsteuer je Land ohne
 *     Inventar (DealKpis.nebenkosten), Spiegelung Reiter Investition -> Fenster (syncFromTabInvest), Summe (calcAk),
 *     Gebäude-AHK (_bmfAhk = DealKpis.gebaeudeAhk: GrESt nur aufs Grundstück, übrige Nebenkosten anteilig aufs Inventar)
 *  B  Eingaben der Arbeitshilfe: runBmf (Schritt 2) und Pipeline (Schritt 3/4, bmfPipelineService._phase4_bmf) geben
 *     der Vorlage dieselben Werte (sonst zwei Aufteilungen im selben Fenster), Objektart, MEA, Wohneinheiten, Garagen,
 *     Kaufpreis = Kaufpreis ohne Inventar + Nebenkosten; die Anleitungsbeispiele I bis III kommen aus Objektfeldern an
 *  C  Pipeline (echter Backend-Code, Arbeitshilfe gestubbt): Inventar-Trennung, Varianten amtlich / −15 % / −20 % /
 *     −25 % Boden, Gebäude-AK, 15-%-Grenze (netto), AfA-Satz nach Baujahr, Risikoampel
 *  D  Schritt 5 (bmf-bodenabschlag.js): Auswahl, Gebäude/Boden, AfA-Bemessungsgrundlage = Kern (wie Schritt 4 und PDF),
 *     Vertragstext (Summe = Kaufpreis), Berater-Text (RND-Spanne), Kundentext ohne „–“ und „;“
 *  E  v7560 Schritt 5 ohne „Restnutzungsdauer berechnen“ (Marcel 12.12.2026), Felder von/bis bleiben
 *  F  runBmf rechnet nicht ohne Fenster (v3510), auch mit dem $-Ersatz aus V292.6.2
 *  L  --live: die Fälle und die Anleitungsbeispiele durch calculateKpa im Staging-Container (nur Rechnung, kein Schreiben)
 *  G  Gegenproben: je ein Eingriff in eine Kopie der echten Datei muss rot werden
 *
 * Aufruf: node tools/bmf-rechner-pruefen.mjs [--live]   RC=0 sauber */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const QUELLE = {};
const js = (f) => QUELLE[f] != null ? QUELLE[f] : fs.readFileSync(path.join(ROOT, 'frontend/js', f), 'utf8');
let gruen = 0, rot = 0;
const LEISE = { an: false, rot: 0 };
const ok = (b, t) => { if (LEISE.an) { if (!b) LEISE.rot++; return; } if (b) gruen++; else { rot++; console.log('  ROT  ' + t); } };
const nah = (a, b, tol = 0.01) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const r2 = (x) => Math.round(x * 100) / 100;
const STRICH = /[–;]/;   /* Kundentext: kein Halbgeviertstrich, kein Semikolon */

/* ── Fenster: DOM-Attrappe mit allen IDs aus bmf-modal-html.html und den Objektfeldern ───────── */
const HTML = js('bmf-modal-html.html');
const ART_OPTIONEN = (() => {
  const m = HTML.match(/<select id="bmf_art"[\s\S]*?<\/select>/);
  return m ? [...m[0].matchAll(/<option[^>]*?(?:value="([^"]*)")?[^>]*>([^<]*)<\/option>/g)].map((x) => (x[1] != null ? x[1] : x[2]).trim().replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : [];   /* wie der Browser */
})();
const OBJEKTFELDER = ['kp', 'gest_e', 'notar_e', 'gba_e', 'makler_e', 'ji_e', 'san', 'san_ust', 'kaufdat', 'wirtschaftlicher_uebergang',
  'baujahr', 'wfl', 'gsfl', 'brw', 'mea', 'objart', 'plz', 'ort', 'str', 'hnr', 'einheiten', 'garagen', 'nkm', 'ze', 'moebl',
  'inv_kueche', 'inv_moebel', 'inv_geraete', 'inv_pv', 'inv_stellplatz', 'inv_sonst', 'afa_satz', 'geb_ant', 'kpa_kosten', 'kpa_kosten_art',
  'moebl_tax_years', 'haustyp', 'nhk_haus', 'nhk_geschosse', 'nhk_dach', 'nutzungsart', 'ds2_marktmiete', 'hinterland_qm', 'hinterland_eur_qm', 'hinterland_art', 'hinterland_rentierlich',
  'bmf-boden-out', 'bmf-boden-wahl', 'bmf-boden-klausel', 'bmf-boden-zusatz', 'bmf-boden-ausgabe', 'bmf-boden-pct', 'bmf-boden-grund',
  'bmf-boden-rnd-von', 'bmf-boden-rnd-bis', 'bmf-boden-rnd-info', 'bmf-boden-klausel-text', 'bmf-boden-hinweis', 'bmf-boden-copy',
  'bmf-boden-zusatz-text', 'bmf-boden-zusatz-copy'];
const PARSE_DE_CALC = (() => {   /* calc.js laedt NACH bmf-modal.js und ersetzt dessen parseDe (globale Funktion) */
  const s = js('calc.js'); const a = s.indexOf('function parseDe(s) {'); let i = s.indexOf('{', a), t = 0;
  for (; i < s.length; i++) { if (s[i] === '{') t++; else if (s[i] === '}' && --t === 0) break; }
  return s.slice(a, i + 1);
})();

function element(id, wert) {
  return { id, value: wert == null ? '' : String(wert), textContent: '', innerHTML: '', checked: false, hidden: false, style: {}, dataset: {},
    options: id === 'bmf_art' ? ART_OPTIONEN.map((v) => ({ value: v })) : [],
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; },
    querySelector() { return null; }, querySelectorAll() { return []; }, appendChild(c) { return c; }, insertBefore(c) { return c; }, replaceChild() {},
    remove() {}, closest() { return null; }, dispatchEvent() { return true; }, focus() {}, scrollIntoView() {}, parentNode: null, children: [], isConnected: true };
}
/* felder: Objektfelder (Reiter Investition/Objekt/Miete), fenster: false = Fenster nie geladen (nur Objektfelder) */
function lade(felder, o = {}) {
  const reg = {};
  if (o.fenster !== false) for (const m of HTML.matchAll(/id="([^"]+)"/g)) reg[m[1]] = element(m[1]);
  for (const id of OBJEKTFELDER) reg[id] = reg[id] || element(id);
  if (o.fenster === false) for (const id of Object.keys(reg)) if (/^(ak_|bmf_|bmf-boden|gaa_|mod_|bmfP)/.test(id)) delete reg[id];
  for (const [k, v] of Object.entries(felder || {})) { reg[k] = reg[k] || element(k); reg[k].value = v == null ? '' : String(v); }
  const fetches = [];
  const doc = { getElementById: (i) => reg[i] || null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
    createElement: () => element(''), head: element('head'), body: element('body'), readyState: 'complete', activeElement: null };
  const ctx = { document: doc, console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Intl, Date, Math, JSON, Number, String, Object, Array, Promise, RegExp, isFinite, parseFloat, parseInt, isNaN, Error,
    MutationObserver: function () { this.observe = () => {}; }, Event: function () {}, CustomEvent: function () {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    fetch: (u, x) => { fetches.push({ url: u, body: x && x.body ? JSON.parse(x.body) : null }); return new Promise(() => {}); },
    localStorage: { getItem: () => null, setItem() {} }, navigator: {}, toast() {} };
  ctx.window = ctx; vm.createContext(ctx);
  ctx.State = { gs_kosten_ak: o.gs || 0 };
  ctx._currentObjKey = 'obj-pruef';
  for (const f of ['inventar-sync.js', 'kpa-kosten.js', 'deal-kpis.js', 'gnotkg.js', 'bmf-modal.js', 'bmf-modal-v292.js', 'bmf-bodenabschlag.js']) {
    try { vm.runInContext(js(f), ctx, { filename: f }); } catch (e) { ctx.__ladefehler = (ctx.__ladefehler || '') + f + ': ' + e.message + ' '; }
  }
  vm.runInContext(PARSE_DE_CALC, ctx);
  ctx.__reg = reg; ctx.__fetches = fetches;
  return ctx;
}

/* ── Pipeline: echter Backend-Code, Arbeitshilfe als Stub ───────────────────────────────── */
const BMF = require(path.join(ROOT, 'backend/src/services/bmfService.js'));
const PIPE = require(path.join(ROOT, 'backend/src/services/bmfPipelineService.js'));
const ORIG_KPA = BMF.calculateKpa;
async function pipeline(eingaben, ah) {
  let gesehen = null;
  BMF.calculateKpa = async (inp) => { gesehen = inp; return { results: ah, warnings: [], meta: { template_version: 'Stand März 2026' } }; };
  const altFetch = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new Error('kein Marktbericht-Dienst im Pruefer'));   /* Jacoby: nicht verfuegbar */
  try { const r = await PIPE.runPipeline(JSON.parse(JSON.stringify(eingaben))); return { r, gesehen }; }
  finally { BMF.calculateKpa = ORIG_KPA; globalThis.fetch = altFetch; }
}
/* Ergebnis der Arbeitshilfe in der Form von bmfService (results.<schluessel>.value) */
const AH = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));

/* ══ A · NOTAR UND GRUNDBUCH NACH GNotKG, GRUNDERWERBSTEUER ══════════════════════════════════════
   Tabelle B (§ 34 Abs. 2 GNotKG): bis 500 € 15 €, je angefangene Stufe +4 (bis 2.000/500), +6 (bis 10.000/1.000),
   +8 (bis 25.000/3.000), +10 (bis 50.000/5.000), +27 (bis 200.000/15.000), +50 (bis 500.000/30.000), +80 (bis 5 Mio./50.000).
   Gegenprobe Anlage 2: 200.000 -> 435, 500.000 -> 935 (gnotkg-pruefen.mjs). Damit von Hand:
     250.000: 435 + ceil(50.000/30.000)=2 x 50 = 535      450.000: 435 + 9 x 50 = 885      900.000: 935 + 8 x 80 = 1.575
     200.000: 435                                          720.000: 935 + ceil(220.000/50.000)=5 x 80 = 1.335
   Notar = (3,0 x Geb(KP) + 1,0 x Geb(Darlehen) + 60 € Auslagen) x 1,19, Grundbuch = 1,5 x Geb(KP) + 1,0 x Geb(Darlehen). */
const G = (() => { const c = { window: {} }; c.globalThis = c; vm.createContext(c); vm.runInContext(js('gnotkg.js'), c); return c.window.DealPilotGnotkg; })();
ok(G.tabelleB(250000) === 535 && G.tabelleB(450000) === 885 && G.tabelleB(900000) === 1575 && G.tabelleB(720000) === 1335 && G.tabelleB(200000) === 435,
  'A GNotKG Tabelle B 250.000/450.000/900.000/720.000/200.000 = 535/885/1.575/1.335/435');
/* ETW 250.000 mit Darlehen 200.000: (3 x 535 + 435 + 60) x 1,19 = 2.100 x 1,19 = 2.499; GB 802,5 + 435 = 1.237,5 -> 1.238 */
ok(G.notar(250000, 200000).eur === 2499 && G.grundbuch(250000, 200000).eur === 1238, 'A Notar/Grundbuch ETW 250.000 mit 200.000 Darlehen: 2.499 / 1.238');
/* EFH 450.000 bar: (3 x 885 + 60) x 1,19 = 2.715 x 1,19 = 3.230,85 -> 3.231; GB 1,5 x 885 = 1.327,5 -> 1.328 */
ok(G.notar(450000, 0).eur === 3231 && G.grundbuch(450000, 0).eur === 1328, 'A Notar/Grundbuch EFH 450.000 bar: 3.231 / 1.328 (ohne Grundschuld)');
/* MFH 900.000 mit 720.000: (3 x 1.575 + 1.335 + 60) x 1,19 = 6.120 x 1,19 = 7.282,80 -> 7.283; GB 2.362,5 + 1.335 = 3.697,5 -> 3.698 */
ok(G.notar(900000, 720000).eur === 7283 && G.grundbuch(900000, 720000).eur === 3698, 'A Notar/Grundbuch MFH 900.000 mit 720.000 Darlehen: 7.283 / 3.698');
{ /* Grunderwerbsteuer auf den Kaufpreis OHNE ausgewiesenes Inventar (§§ 1, 8, 9 GrEStG), Kern DealKpis.nebenkosten */
  const c = { window: {} }; c.globalThis = c; vm.createContext(c); vm.runInContext(js('deal-kpis.js'), c);
  const K = c.window.DealKpis;
  const n1 = K.nebenkosten({ kp: 250000, gest_p: 6.5, makler_p: 3.57, notar_p: 0, gba_p: 0 });
  ok(nah(n1.grest, 16250) && nah(n1.makler, 8925), 'A ETW NW: GrESt 6,5 % x 250.000 = 16.250, Makler 3,57 % = 8.925 (' + n1.grest + ' / ' + n1.makler + ')');
  const n2 = K.nebenkosten({ kp: 450000, inventar: 8000, gest_p: 3.5 });
  ok(nah(n2.grest, 15470) && n2.grestBasis === 442000, 'A EFH BY mit Küche 8.000: GrESt 3,5 % x 442.000 = 15.470 (' + n2.grest + ')');
  const n3 = K.nebenkosten({ kp: 900000, gest_p: 5.0, makler_p: 3.57 });
  ok(nah(n3.grest, 45000) && nah(n3.makler, 32130), 'A MFH NI: GrESt 5,0 % = 45.000, Makler 3,57 % = 32.130');
  const n4 = K.nebenkosten({ kp: 100000, inventar: 150000, gest_p: 5 });
  ok(n4.grest === 0, 'A Inventar größer als der Kaufpreis: keine negative Grunderwerbsteuer (' + n4.grest + ')');
  const gl = js('grest-plz-lookup.js');
  const satz = (bl) => { const m = new RegExp("'" + bl + "':\\s*([\\d.]+)").exec(gl); return m ? Number(m[1]) : null; };
  ok(satz('NW') === 6.5 && satz('BY') === 3.5 && satz('NI') === 5.0 && satz('HB') === 5.5 && satz('TH') === 5.0 && satz('SN') === 5.5,
    'A Sätze der Länder für die Fälle (NW 6,5, BY 3,5, NI 5,0) und die letzten Änderungen (HB 5,5 ab 07/2025, TH 5,0 ab 2024, SN 5,5 ab 2023)');
}

/* ══ Die Fälle ═══════════════════════════════════════════════════════════════════════════════
   Erfundene Musterobjekte (keine echten Anschriften). ah = Ergebnis der Arbeitshilfe als Eingabe (offline);
   mit --live rechnet sie das Backend wirklich. */
const MUSTER = { plz: '12345', ort: 'Musterstadt', str: 'Musterweg', hnr: '1', afa_satz: '2.0' };
const FAELLE = [
  { id: 'ETW', name: 'ETW NW, 75 m², Bj 1995, Makler, vermietet, ohne Inventar',
    felder: Object.assign({}, MUSTER, { objart: 'ETW', kp: '250.000', kaufdat: '2026-03-01', baujahr: '1995', wfl: '75', gsfl: '1.200', brw: '300', mea: '5',
      nkm: '700', gest_e: '16.250', makler_e: '8.925', notar_e: '2.499', gba_e: '1.238', ji_e: '', san: '' }),
    soll: { art: 'Wohnungseigentum [WE]', nk: 28912, inv: 0, mea: [500, 10000], kaufpreisAH: 278912 },
    ah: { gebaeudeanteil_prozent: 85.40, bodenwert: 18000, ertragswert: 160000, massgebender_verkehrswert: 160000 } },
  { id: 'EFH', name: 'EFH BY, 140 m², Bj 1985, Küche 8.000 €, ohne Makler, Barkauf, eigengenutzt (Sachwert)',
    felder: Object.assign({}, MUSTER, { objart: 'EFH', kp: '450.000', kaufdat: '2026-07-01', baujahr: '1985', wfl: '140', gsfl: '600', brw: '400', mea: '',
      nkm: '', gest_e: '15.470', makler_e: '', notar_e: '3.231', gba_e: '1.328', inv_kueche: '8.000', moebl: '8.000', san: '', nhk_haus: '1', nhk_geschosse: '1', nhk_dach: '1' }),
    modal: { bmf_miete: '' },
    soll: { art: 'Ein- und Zweifamilienhäuser [EFH/ZFH]', nk: 20029, inv: 8000, mea: [1000, 1000], kaufpreisAH: 462029 },
    ah: { gebaeudeanteil_prozent: 57.51, bodenwert: 240000, sachwert_marktangepasst: 330000, massgebender_verkehrswert: 330000 } },
  { id: 'MFH', name: 'MFH NI, 6 WE, 6 Garagen, 450 m², Bj 1973, Makler, Sanierung 120.000 € brutto (15-%-Grenze)',
    felder: Object.assign({}, MUSTER, { objart: 'MFH', kp: '900.000', kaufdat: '2026-05-01', baujahr: '1973', wfl: '450', gsfl: '1.000', brw: '180', mea: '',
      einheiten: '6', garagen: '6', nkm: '4.200', gest_e: '45.000', makler_e: '32.130', notar_e: '7.283', gba_e: '3.698', san: '120.000', san_ust: 'brutto' }),
    soll: { art: 'Mietwohngrundstücke (Mehrfamilienhäuser)', nk: 88111, inv: 0, mea: [1000, 1000], kaufpreisAH: 988111, we: 6, garagen: 6 },
    ah: { gebaeudeanteil_prozent: 69.57, bodenwert: 180000, ertragswert: 700000, massgebender_verkehrswert: 700000 } },
];

/* ══ A/B/C/D je Fall ═════════════════════════════════════════════════════════════════════ */
const LIVE_EINGABEN = [], LIVE_ANLEITUNG = [];
const LEISE_EINGABEN_PUSH = (F, E) => LIVE_EINGABEN.push([F.id, E]);
async function pruefeFall(F) {
  const T = (t) => F.id + ' ' + t;
  const ctx = lade(F.felder);
  ok(!ctx.__ladefehler, T('alle Dateien des Fensters laden ohne Fehler ' + (ctx.__ladefehler || '')));
  Object.entries(F.modal || {}).forEach(([k, v]) => { if (ctx.__reg[k]) ctx.__reg[k].value = v; });
  /* A · Spiegelung Reiter Investition -> Fenster und Summe */
  ctx.syncFromTabInvest();
  Object.entries(F.modal || {}).forEach(([k, v]) => { if (ctx.__reg[k]) ctx.__reg[k].value = v; });
  const R = ctx.__reg, pd = ctx.parseDe;
  ok(R.bmf_art.value === F.soll.art, T('Grundstücksart der Arbeitshilfe aus der Objektart: ' + R.bmf_art.value));
  ok(pd(R.ak_kp.value) === pd(F.felder.kp) && pd(R.ak_grest.value) === pd(F.felder.gest_e) && pd(R.ak_notar.value) === pd(F.felder.notar_e)
    && pd(R.ak_gba.value) === pd(F.felder.gba_e) && pd(R.ak_makler.value) === pd(F.felder.makler_e || 0), T('Schritt 1 übernimmt Kaufpreis, GrESt, Notar, Grundbuch, Makler aus dem Reiter Investition'));
  ok(pd(R.bmf_gsfl.value) === pd(F.felder.gsfl), T('Grundstücksfläche ' + F.felder.gsfl + ' kommt als ' + R.bmf_gsfl.value + ' = ' + pd(R.bmf_gsfl.value) + ' m² an (Punkt ist Tausender)'));
  ctx.calcAk();
  const kp = pd(F.felder.kp), san = pd(F.felder.san || 0);
  /* Summe Schritt 1 = Kaufpreis + Nebenkosten (+ Sanierung, die dort als anschaffungsnahe HK mitsteht) */
  const sollSumme = kp + F.soll.nk + san;
  ok(nah(Number(R.ak_total.dataset.raw), sollSumme, 0.005), T('Summe Anschaffungskosten Schritt 1 = ' + sollSumme + ' (' + R.ak_total.dataset.raw + ')'));
  /* Gebäude-AHK von Hand: nkImmo = (NK − GrESt) x (KP − Inv) / KP + GrESt, gebAhk = (KP − Inv) x g + nkImmo x g */
  const g = F.ah.gebaeudeanteil_prozent / 100, grest = pd(F.felder.gest_e), inv = F.soll.inv;
  const nkImmo = (F.soll.nk - grest) * (kp - inv) / kp + grest, gebAhkHand = (kp - inv) * g + nkImmo * g;
  const a = ctx._bmfAhk(F.ah.gebaeudeanteil_prozent);
  ok(nah(a.gebAhk, gebAhkHand, 0.01), T('Gebäude-AHK amtlich ' + r2(gebAhkHand) + ' (Kern ' + r2(a.gebAhk) + ')'));
  ok(nah(a.kpOhneInv, kp - inv) && nah(a.nkInv + a.nkImmo, F.soll.nk, 0.01), T('Inventar ' + inv + ' vor der Aufteilung ab, Nebenkosten vollständig verteilt (Immobilie ' + r2(a.nkImmo) + ', Inventar ' + r2(a.nkInv) + ')'));

  /* B · Eingaben der Arbeitshilfe aus Schritt 2 (runBmf) */
  ctx.runBmf();
  const lauf = ctx.__fetches.filter((x) => /\/bmf\/aufteilung$/.test(x.url)).pop();
  ok(!!lauf, T('runBmf schickt die Eingaben an /bmf/aufteilung'));
  const E = lauf ? lauf.body.inputs : {};
  ok(nah(E.kaufpreis, F.soll.kaufpreisAH, 0.005), T('Kaufpreis an die Arbeitshilfe = KP ohne Inventar + Nebenkosten = ' + F.soll.kaufpreisAH + ' (' + E.kaufpreis + ')'));
  ok(E.grundstuecksart === F.soll.art && E.mea_zaehler === F.soll.mea[0] && E.mea_nenner === F.soll.mea[1], T('Art und MEA ' + E.mea_zaehler + '/' + E.mea_nenner));
  ok(E.grundstuecksgroesse === pd(F.felder.gsfl) && E.bodenrichtwert === pd(F.felder.brw) && E.wohnflaeche === pd(F.felder.wfl) && E.baujahr === pd(F.felder.baujahr),
    T('Fläche, BRW, Wohnfläche, Baujahr an die Arbeitshilfe'));
  ok((F.soll.we ? E.wohneinheiten === F.soll.we : E.wohneinheiten === '') && (F.soll.garagen ? E.garagen === F.soll.garagen : E.garagen === ''), T('Wohneinheiten/Garagen nur beim MFH'));
  ok(E.miete_bekannt === (pd(F.felder.nkm) > 0 ? 'Ja' : 'Nein') && E.miete_monatlich === pd(F.felder.nkm || 0), T('Miete ' + E.miete_bekannt + ' ' + E.miete_monatlich));
  if (!LEISE.an) LEISE_EINGABEN_PUSH(F, E);

  /* B · dieselben Eingaben aus der Pipeline (Schritt 3/4) */
  const P = ctx._v292CollectInputs();
  const { r: res, gesehen } = await pipeline(P, AH(F.ah));
  ok(res && res.ok, T('Pipeline läuft durch'));
  const vergleich = ['grundstuecksart', 'baujahr', 'wohnflaeche', 'grundstuecksgroesse', 'bodenrichtwert', 'mea_zaehler', 'mea_nenner', 'miete_bekannt',
    'miete_monatlich', 'vergleichsfaktor_vorhanden', 'sachwertfaktor', 'kaufpreis', 'kaufdatum'];
  const abw = vergleich.filter((k) => String(gesehen[k] == null ? '' : gesehen[k]) !== String(E[k] == null ? '' : E[k]) && !(Number(gesehen[k]) && nah(Number(gesehen[k]), Number(E[k]), 0.005)));
  ok(!abw.length, T('Schritt 2 und Pipeline geben der Arbeitshilfe dieselben Werte' + (abw.length ? ': weichen ab ' + abw.map((k) => k + ' ' + E[k] + '/' + gesehen[k]).join(', ') : '')));

  /* C · Pipeline-Phasen von Hand */
  const p5 = res.phase5_varianten, p8 = res.phase8_finale_ak, p9 = res.phase9_15pct, p10 = res.phase10_afa, p11 = res.phase11_risiko;
  const boden = 100 - F.ah.gebaeudeanteil_prozent;
  for (const [v, f] of [['amtlich', 1], ['konservativ', 0.85], ['optimiert', 0.8], ['aggressiv', 0.75]]) {
    const gp = r2(100 - boden * f);
    ok(nah(p5[v].gebaeude_pct, gp, 0.005), T(v + ': Gebäudeanteil 100 − ' + r2(boden) + ' x ' + f + ' = ' + gp + ' (' + p5[v].gebaeude_pct + ')'));
    const gq = p5[v].gebaeude_pct / 100, ahk = (kp - inv) * gq + nkImmo * gq;
    ok(nah(p8[v].gebaeude_ak, ahk, 0.01), T(v + ': Gebäude-AK ' + r2(ahk) + ' (' + r2(p8[v].gebaeude_ak) + ')'));
    ok(nah(p8[v].gebaeude_ak + p8[v].boden_ak + p8[v].inventar_ak, kp + F.soll.nk, 0.01), T(v + ': Gebäude + Boden + Inventar = KP + NK (nichts verloren)'));
    const satz = pd(F.felder.baujahr) >= 2023 ? 3 : (pd(F.felder.baujahr) < 1925 ? 2.5 : 2);
    ok(p10[v].afa_satz_pct === satz && p10[v].afa_jahr === Math.round(p8[v].gebaeude_ak * satz / 100), T(v + ': AfA ' + satz + ' % = ' + p10[v].afa_jahr));
    /* 15-%-Grenze: netto (§ 6 Abs. 1 Nr. 1a EStG „ohne die Umsatzsteuer“) gegen 15 % der Gebäude-AK */
    const netto = san / 1.19, max = Math.round(p8[v].gebaeude_ak * 0.15);
    ok(p9[v].max === max && p9[v].status === (netto > max ? 'ueberschritten' : (max - netto < max * 0.1 ? 'eng' : 'puffer')),
      T(v + ': 15-%-Grenze ' + max + ', Sanierung netto ' + Math.round(netto) + ' -> ' + p9[v].status));
  }
  /* Risikoampel: Abschlag 20 % ist GENAU die Optimiert-Stufe, keine „Abweichung über 20 %“ - unabhaengig von der Rundung */
  ok(!p11.optimiert.begruendungen.some((b) => /> 20 %/.test(b)), T('Optimiert (−20 %) zählt nicht als „Bodenabweichung > 20 %“ (' + p11.optimiert.score + ')'));
  ok(p11.aggressiv.begruendungen.some((b) => /> 20 %/.test(b)), T('Aggressiv (−25 %) zählt als „Bodenabweichung > 20 %“'));

  /* D · Schritt 5 */
  ctx._lastBmfResults = Object.assign(AH(F.ah), { _fuer: 'obj-pruef', _vorlage: 'Stand März 2026' });
  ctx._lastBmfInputs = E;
  res._fuer = 'obj-pruef';
  for (const v of ['amtlich', 'konservativ', 'optimiert']) {
    ctx._v292State = { response: res, selectedVariant: v, lastInputs: P };
    ctx._dpBmfTafelWahl = v;
    R['bmf-boden-grund'].value = v === 'amtlich' ? '' : 'Zuschnitt und Lärmbelastung';
    R['bmf-boden-rnd-von'].value = '40'; R['bmf-boden-rnd-bis'].value = '44';
    ctx.DpBmfBodenabschlag.rechnen();
    const X = ctx._dpKpaTexte || {};
    ok(nah(X.gebPct, p5[v].gebaeude_pct, 0.005), T('Schritt 5 ' + v + ': Gebäudeanteil wie Schritt 3/4 (' + X.gebPct + ' / ' + p5[v].gebaeude_pct + ')'));
    ok(nah(X.boden + X.geb + X.inv, kp, 0.01), T('Schritt 5 ' + v + ': Boden + Gebäude + Inventar = Kaufpreis (Vertragstext)'));
    ok(nah(X.basis, p8[v].gebaeude_ak, 0.01), T('Schritt 5 ' + v + ': AfA-Bemessungsgrundlage ' + r2(X.basis) + ' = Gebäude-AK der Pipeline und des PDF ' + r2(p8[v].gebaeude_ak)));
    ok(/Restnutzungsdauer: 40 bis 44 Jahre\./.test(X.berater || ''), T('Schritt 5 ' + v + ': RND-Spanne 40 bis 44 im Berater-Text'));
    const kunde = [X.klausel, X.berater, X.hinweis].join('\n');
    ok(!STRICH.test(kunde), T('Schritt 5 ' + v + ': Vertrags- und Berater-Text ohne „–“ und „;“' + (STRICH.test(kunde) ? ' (' + (kunde.match(/.{0,40}[–;].{0,20}/) || [''])[0].replace(/\n/g, ' ') + ')' : '')));
    ok(X.klausel && X.klausel.indexOf(new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(kp) + ' €') > 0, T('Schritt 5 ' + v + ': Vertragstext nennt den Gesamtkaufpreis'));
  }
  /* Übernehmen: Gebäudeanteil der gewählten Variante mit zwei Stellen in den Reiter Steuer */
  ctx._v292State = { response: res, selectedVariant: 'optimiert', lastInputs: P };
  ctx._v292Apply();
  ok(R.geb_ant.value === p5.optimiert.gebaeude_pct.toFixed(2).replace('.', ','), T('Übernehmen schreibt ' + R.geb_ant.value + ' % in den Reiter Steuer'));
}
for (const F of FAELLE) await pruefeFall(F);

/* ══ B · Anleitungsbeispiele I bis III kommen aus Objektfeldern genau so an der Arbeitshilfe an ════════
   Anleitung Stand März 2026, Anhang I (S. 5-6) Vergleichswert, II (S. 6-9) Ertragswert, III (S. 9-12) Sachwert.
   Sollwerte der Arbeitshilfe dort: 62,59 % / 62,40 % / 75,52 % (mit --live gerechnet). Kaufpreis hier ohne Nebenkosten,
   weil das Beispiel den Kaufpreis selbst nennt. */
async function pruefeAnleitung() {
  const beispiele = [
    ['I', { objart: 'ETW', kp: '220.000', kaufdat: '2025-02-01', baujahr: '2000', wfl: '90', gsfl: '1.200', brw: '550', mea: '12,5', nkm: '' }, { bmf_vergl: '2.450', bmf_miete: '' },
      { grundstuecksart: 'Wohnungseigentum [WE]', kaufpreis: 220000, mea_zaehler: 1250, mea_nenner: 10000, vergleichsfaktor_vorhanden: 'Ja', vergleichsfaktor: 2450, miete_bekannt: 'Nein' }],
    ['II', { objart: 'MFH', kp: '1.100.000', kaufdat: '2025-02-01', baujahr: '1981', wfl: '800', gsfl: '1.000', brw: '380', nkm: '5.000', einheiten: '9' }, {},
      { grundstuecksart: 'Mietwohngrundstücke (Mehrfamilienhäuser)', kaufpreis: 1100000, miete_bekannt: 'Ja', miete_monatlich: 5000, wohneinheiten: 9, vergleichsfaktor_vorhanden: 'Nein' }],
    ['III', { objart: 'EFH', kp: '550.000', kaufdat: '2025-05-02', baujahr: '2002', wfl: '140', gsfl: '500', brw: '250', nkm: '', hinterland_qm: '200', hinterland_eur_qm: '63', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' }, { bmf_miete: '', gaa_swf: '1,1' },
      { grundstuecksart: 'Ein- und Zweifamilienhäuser [EFH/ZFH]', kaufpreis: 550000, miete_bekannt: 'Nein', sachwertfaktor: 1.1, mea_zaehler: 1000, mea_nenner: 1000, nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1', zfh: false }],
  ];
  for (const [nr, felder, modal, soll] of beispiele) {
    const ctx = lade(Object.assign({}, MUSTER, felder));
    ctx.DpHinterland = { bmfFlaeche2: () => (felder.hinterland_qm ? { qm: 200, eur_qm: 63 } : null) };   /* Fläche 2 (KPA G20/K20), eigener Wert 63 €/m² wie im Beispiel */
    ctx.syncFromTabInvest();
    Object.entries(modal).forEach(([k, v]) => { if (ctx.__reg[k]) ctx.__reg[k].value = v; });
    ctx.runBmf();
    const lauf = ctx.__fetches.filter((x) => /\/bmf\/aufteilung$/.test(x.url)).pop();
    const E = lauf ? lauf.body.inputs : {};
    const abw = Object.keys(soll).filter((k) => String(E[k]) !== String(soll[k]));
    ok(!abw.length, 'B Anleitung ' + nr + ': Objektfelder ergeben die Eingaben des Beispiels' + (abw.length ? ' (weichen ab: ' + abw.map((k) => k + ' ' + E[k] + ' statt ' + soll[k]).join(', ') + ')' : ''));
    if (!LEISE.an) LIVE_ANLEITUNG.push([nr, E]);
    if (nr === 'III') ok(E.grundstuecksgroesse2 === 200 && E.bodenrichtwert2 === 63, 'B Anleitung III: Fläche 2 200 m² zu 63 €/m²');
    const P = ctx._v292CollectInputs();
    const { gesehen } = await pipeline(P, AH({ gebaeudeanteil_prozent: 70, bodenwert: 1 }));
    const pa = ['grundstuecksart', 'vergleichsfaktor_vorhanden', 'vergleichsfaktor', 'miete_bekannt', 'sachwertfaktor'].filter((k) => String(gesehen[k] == null ? '' : gesehen[k]) !== String(E[k] == null ? '' : E[k]));
    ok(!pa.length, 'B Anleitung ' + nr + ': die Pipeline (Schritt 3/4) rechnet dasselbe Verfahren' + (pa.length ? ' (weichen ab: ' + pa.map((k) => k + ' ' + E[k] + '/' + gesehen[k]).join(', ') + ')' : ''));
  }
}
await pruefeAnleitung();

/* ══ K · v7560 Grundstücksart auf den Wortlaut der Auswahlliste (bmfService.grundstuecksartVorlage) ══════════
   KPA E7 ist eine Auswahlliste (SW-NHK D8:D18, D23:D70). „Ein- und Zweifamilienhäuser [EFH/ZFH]“ und die Kurzform der
   gemischt genutzten Grundstücke stehen nicht darin: die Arbeitshilfe gab #N/A (live gemessen 12.12.2026). */
{
  const V = BMF.grundstuecksartVorlage, LISTE = BMF.NHK_ARTEN_EFH_ZFH;
  ok(LISTE.length === 48 && new Set(LISTE).size === 48, 'K 48 Gebäudearten EFH/ZFH/DHH/RH aus der Vorlage');
  const gesehen = new Set();
  for (const h of ['1', '2', '3']) for (const g of ['0', '1', '2', '3']) for (const d of ['1', '2', '3']) for (const z of [false, true]) {
    const a = V({ grundstuecksart: 'Ein- und Zweifamilienhäuser [EFH/ZFH]', nhk_haus: h, nhk_geschosse: g, nhk_dach: d, zfh: z }).inputs.grundstuecksart;
    gesehen.add(a);
    const kz = { '1': z ? '[ZFH] freistehend' : '[EFH] freistehend', '2': 'Doppel- und Reihenendh.', '3': 'Reihenmittelh.' }[h];
    const kg = { '0': /KG, EG, (DG|Flach)/, '1': /KG, EG, OG,/, '2': /EG, nicht unterkellert/, '3': /EG, OG, nicht unterkellert/ }[g];
    const kd = { '1': /DG voll ausgebaut/, '2': /DG nicht ausgebaut/, '3': /Flachdach/ }[d];
    ok(a.indexOf(kz) >= 0 && kg.test(a) && kd.test(a) && LISTE.includes(a), 'K Hausform ' + h + ', Geschosse ' + g + ', Dach ' + d + (z ? ', ZFH' : '') + ' -> ' + a);
  }
  ok(gesehen.size === 48, 'K jede der 48 Gebäudearten wird erreicht (' + gesehen.size + ')');
  const ohne = V({ grundstuecksart: 'Ein- und Zweifamilienhäuser [EFH/ZFH]', nhk_haus: '1', nhk_geschosse: '', nhk_dach: '1' });
  ok(ohne.inputs.grundstuecksart === 'Ein- und Zweifamilienhäuser [EFH/ZFH]' && /Gebäudeart fehlt/.test(ohne.warnung || '') && !STRICH.test(ohne.warnung), 'K ohne Geschosse: nichts geraten, Warnung „Gebäudeart fehlt“');
  ok(V({ grundstuecksart: 'gemischt genutzte Grundstücke (gewerbl. Anteil < 50%)' }).inputs.grundstuecksart === 'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil < 50%)'
    && V({ grundstuecksart: 'gemischt genutzte Grundstücke (gewerbl. Anteil > 50%)' }).inputs.grundstuecksart === 'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil > 50%)', 'K gemischt genutzt: Kurzform -> Wortlaut der Liste');
  const we = V({ grundstuecksart: 'Wohnungseigentum [WE]', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1', zfh: false }).inputs;
  ok(we.grundstuecksart === 'Wohnungseigentum [WE]' && !('nhk_haus' in we) && !('zfh' in we), 'K andere Arten unverändert, NHK-Felder gehen nicht als „unbekannt“ an die Vorlage');
  /* jede Option des Fensters ergibt einen Wert der Auswahlliste (mit Gebäudeart beim EFH) */
  const SWNHK = ['Mietwohngrundstücke (Mehrfamilienhäuser)', 'Teileigentum: Mietwohngrundstücke (Mehrfamilienhäuser)', 'Wohnungseigentum [WE]',
    'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil < 50%)', 'gemischt genutzte Grundstücke, Wohnhäuser mit Mischnutzung (gewerbl. Anteil > 50%)',
    'Geschäftsgrundstücke, Geschäftshäuser', 'Geschäftsgrundstücke, Bürogebäude'];
  for (const o of ART_OPTIONEN) {
    const a = V({ grundstuecksart: o, nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' }).inputs.grundstuecksart;
    ok(SWNHK.includes(a) || LISTE.includes(a), 'K Option „' + o + '“ -> Wert der Auswahlliste (' + a + ')');
  }
  /* Wortlaut gegen die Vorlage selbst (nur mit Python und openpyxl) */
  try {
    const { execFileSync } = require('node:child_process');
    const py = "import sys,openpyxl,json\nws=openpyxl.load_workbook(sys.argv[1])['SW-NHK']\nprint(json.dumps([ws.cell(r,4).value for r in list(range(8,19))+list(range(23,71))]))";
    const roh = execFileSync('python', ['-c', py, path.join(ROOT, 'backend/templates/BMF_Arbeitshilfe_2026-03.xlsx')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const vorlage = JSON.parse(roh.trim().split('\n').pop());
    ok(LISTE.every((x, i) => x === vorlage[11 + i]), 'K Wortlaut der 48 Gebäudearten = Vorlage März 2026 Zeichen für Zeichen');
    ok(SWNHK.every((x) => vorlage.includes(x)), 'K übrige Arten stehen so in der Vorlage');
  } catch (e) { console.log('  (K Vorlagenabgleich übersprungen: ' + String(e.message).split('\n')[0] + ')'); }
}

/* ══ E · v7560 Schritt 5 ohne „Restnutzungsdauer berechnen“ ═════════════════════════════════════ */
function schritt5Markup(quelle) {
  const ctx = lade({});
  if (quelle) { QUELLE['bmf-bodenabschlag.js'] = quelle; }
  try {
    const c2 = lade({});
    const pane = element('p-boden'); let html = '';
    c2.document.querySelector = (s) => (s === '.bmfmo-tab' ? Object.assign(element('t'), { parentNode: { appendChild() {} } }) : null);
    const hebel = Object.assign(element('p-hebel'), { parentNode: { appendChild(p) { html = p.innerHTML; } } });
    c2.__reg['p-hebel'] = hebel; delete c2.__reg['bmf-boden-tab'];
    c2.DpBmfBodenabschlag.einhaengen();
    return html;
  } finally { delete QUELLE['bmf-bodenabschlag.js']; void ctx; void pane; }
}
let pane = null;
{
  const h = schritt5Markup();
  ok(h.length > 1000, 'E Schritt 5 wird gebaut (' + h.length + ' Zeichen)');
  ok(!/bmf-boden-rnd-rechnen|Restnutzungsdauer berechnen/.test(h), 'E Schritt 5 ohne Knopf „Restnutzungsdauer berechnen“ (Marcel 12.12.2026)');
  ok(!/id="bmf-boden-gp"/.test(h), 'E Schritt 5 ohne die Gutachten.org-Knöpfe zur Restnutzungsdauer (#bmf-boden-gp)');
  ok(/id="bmf-boden-rnd-von"/.test(h) && /id="bmf-boden-rnd-bis"/.test(h), 'E Felder Restnutzungsdauer von/bis bleiben (PDF und Berater-Text lesen sie)');
  ok(/id="bmf-boden-ausgabe"/.test(h) && /id="bmf-boden-klausel"/.test(h), 'E Ausgaben und Vertragstext bleiben');
  const idx = fs.readFileSync(path.join(ROOT, 'frontend/index.html'), 'utf8');
  ok(/js\/bmf-bodenabschlag\.js\?v=v7560/.test(idx), 'E Buster bmf-bodenabschlag.js v7560');
}

/* ══ F · runBmf ohne Fenster ═══════════════════════════════════════════════════════════════
   v3510: Grundstücksart und Miete stehen nur im Fenster - ohne Fenster rechnete runBmf als ETW ohne Miete. Der $-Ersatz
   aus V292.6.2 (bmf-modal.js, Ende) liefert für jede fehlende ID ein Ersatzobjekt, `!$('bmf_art')` war damit nie wahr. */
function pruefeOhneFenster() {
  const ctx = lade(Object.assign({}, MUSTER, FAELLE[2].felder), { fenster: false });
  ctx.runBmf();
  ok(!ctx.__fetches.some((x) => /\/bmf\/aufteilung$/.test(x.url)), 'F runBmf ohne Fenster: kein Lauf (sonst MFH als ETW ohne Miete)');
}
pruefeOhneFenster();

/* ══ L · --live: dieselben Eingaben durch die echte Arbeitshilfe (Staging-Container, nur Rechnung) ══ */
if (process.argv.includes('--live')) {
  const { execFileSync } = require('node:child_process');
  /* die LOKALE bmfService.js im Container übersetzen (nichts wird dort gespeichert), damit der Stand vor dem Ausrollen rechnet */
  const QUELLTEXT = fs.readFileSync(path.join(ROOT, 'backend/src/services/bmfService.js'), 'utf8');
  const ALLE = LIVE_EINGABEN.map((x) => x[1]).concat(LIVE_ANLEITUNG.map((x) => x[1]))
    .concat([Object.assign({}, LIVE_EINGABEN[1][1], { nhk_haus: '', nhk_geschosse: '', nhk_dach: '' })]);
  const skript = "const M=require('module');const fn='/app/src/services/bmfService.js';const m=new M(fn);m.filename=fn;m.paths=M._nodeModulePaths('/app/src/services');m._compile(" + JSON.stringify(QUELLTEXT) + ",fn);const s=m.exports;(async()=>{const F=" + JSON.stringify(ALLE)
    + ";const o=[];for(const e of F){const r=await s.calculateKpa(e,{includeFile:false});const g=(k)=>r.results&&r.results[k]&&r.results[k].value;"
    + "o.push({roh:r.results&&r.results.gebaeudeanteil_prozent,p:g('gebaeudeanteil_prozent'),b:g('bodenwert'),e:g('ertragswert'),s:g('sachwert_marktangepasst'),v:g('vergleichswert'),m:g('massgebender_verkehrswert'),kg:g('kaufpreisanteil_grund'),kh:g('kaufpreisanteil_gebaeude'),fb:g('fiktives_baujahr'),bpi:g('baupreisindex'),rnd:g('restnutzungsdauer'),w:r.warnings,t:r.meta&&r.meta.template_version})}console.log(JSON.stringify(o))})()";
  let roh = null;
  try { roh = execFileSync('ssh', ['-o', 'BatchMode=yes', 'root@116.203.214.11', 'docker exec -i dealpilot-backend node -'], { input: skript, encoding: 'utf8', timeout: 240000 }); }
  catch (e) { ok(false, 'L Staging-Backend nicht erreichbar (' + e.message.split('\n')[0] + ')'); }
  if (roh) {
    const erg = JSON.parse(roh.trim().split('\n').pop());
    const SOLL_ANL = { I: 62.59, II: 62.40, III: 75.51 };   /* Anleitung Anhang I bis III; III 75,52 im PDF, LibreOffice rundet 1.920,5 anders */
    LIVE_ANLEITUNG.forEach(([nr, E], k) => {
      const r = erg[LIVE_EINGABEN.length + k] || {};
      console.log('  live Anleitung ' + nr + ': Gebäudeanteil ' + r.p + ' % (Soll ' + SOLL_ANL[nr] + '), Vergleichswert ' + r.v + ', Ertragswert ' + r.e + ', Sachwert ' + r.s);
      ok(nah(r.p, SOLL_ANL[nr], 0.011), 'L Anleitung ' + nr + ' aus den Objektfeldern: ' + r.p + ' % = Soll ' + SOLL_ANL[nr] + ' %');
    });
    const oh = erg[erg.length - 1] || {};
    ok(typeof oh.p === 'object' && (oh.w || []).some((w) => /Gebäudeart fehlt/.test(w)), 'L EFH ohne Gebäudeart: kein Wert, Warnung „Gebäudeart fehlt“');
    LIVE_EINGABEN.forEach(([id, E], k) => {
      const r = erg[k] || {};
      console.log('  live ' + id + ': Gebäudeanteil ' + r.p + ' %, Bodenwert ' + r.b + ', Ertragswert ' + r.e + ', Sachwert ' + r.s + ', maßgebend ' + r.m
        + ', Anteil Grund ' + r.kg + ' / Gebäude ' + r.kh + ', fikt. Bj ' + r.fb + ', BPI ' + r.bpi + ', RND ' + r.rnd + (r.w && r.w.length ? ', Hinweise ' + JSON.stringify(r.w) : '') + ' (' + r.t + ')' + (typeof r.p === 'object' ? ' roh ' + JSON.stringify(r.roh) + ' Eingaben ' + JSON.stringify(E) : ''));
      ok(r.t === 'Stand März 2026' && r.p > 0 && r.p < 100, 'L ' + id + ': Arbeitshilfe Stand März 2026 liefert einen Gebäudeanteil (' + r.p + ')');
      ok(nah(r.kg + r.kh, E.kaufpreis, 1), 'L ' + id + ': Anteil Grund + Gebäude = Kaufpreis an die Arbeitshilfe ' + E.kaufpreis);
      ok(nah(r.kh / E.kaufpreis * 100, r.p, 0.01), 'L ' + id + ': Anteil Gebäude / Kaufpreis = Gebäudeanteil');
    });
  }
}

/* ══ G · Gegenproben: ein Eingriff in eine Kopie der echten Datei muss rot werden ══════════════ */
async function gegenprobe(datei, alt, neu, lauf, was) {
  const s = js(datei);
  if (s.indexOf(alt) < 0) { ok(false, 'G Gegenprobe ' + was + ': Anker nicht gefunden'); return; }
  QUELLE[datei] = s.replace(alt, neu);
  LEISE.an = true; LEISE.rot = 0;
  try { await lauf(); } catch (e) { LEISE.rot++; }
  LEISE.an = false; delete QUELLE[datei];
  ok(LEISE.rot > 0, 'G Gegenprobe ' + was + ' wird rot');
}
await gegenprobe('bmf-bodenabschlag.js', "'<div style=\"display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px\">' +",
  "'<div style=\"display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px\">' + '<button type=\"button\" id=\"bmf-boden-rnd-rechnen\">Restnutzungsdauer berechnen</button>' +",
  async () => { const h = schritt5Markup(); ok(!/Restnutzungsdauer berechnen/.test(h), 'x'); }, 'Knopf wieder in Schritt 5');
await gegenprobe('kpa-kosten.js', 'return { betrag: b, art: sofort', 'b = b + 1000; return { betrag: b, art: sofort', async () => {
  /* KPA-Kosten 0 -> mit dem Eingriff 1.000 € Nebenkosten mehr, Summe Schritt 1 muss rot werden */
  const ctx = lade(FAELLE[0].felder); ctx.syncFromTabInvest(); ctx.calcAk();
  ok(nah(Number(ctx.__reg.ak_total.dataset.raw), 250000 + 28912, 0.005), 'x');
}, 'Nebenkosten falsch summiert');
await gegenprobe('bmf-modal.js', "return immoKp + nk + nkWeitere + kpaAnk;", "return kpBrutto + nk + nkWeitere + kpaAnk;", async () => {
  const ctx = lade(FAELLE[1].felder); ctx.syncFromTabInvest(); ctx.runBmf();
  const E = ctx.__fetches.filter((x) => /\/bmf\/aufteilung$/.test(x.url)).pop().body.inputs;
  ok(nah(E.kaufpreis, 462029, 0.005), 'x');
}, 'Inventar nicht vom Kaufpreis der Arbeitshilfe abgezogen');
/* v7560-Korrekturen: je eine zurueckgedreht -> rot */
await gegenprobe('bmf-bodenabschlag.js', "if (typeof window._dpBmfAhk === 'function') {", 'if (false) {', () => pruefeFall(FAELLE[1]), 'Schritt 5 AfA-Basis wieder ohne Kern (EFH mit Küche)');
await gegenprobe('bmf-bodenabschlag.js', "(B.inv > 0 ? ', Inventar '", "(B.inv > 0 ? '; Inventar '", () => pruefeFall(FAELLE[1]), 'Semikolon im Berater-Text');
await gegenprobe('bmf-modal-v292.js', "vergleichsfaktor:   _parseDe(_v('bmf_vergl')) || 0,", '', () => pruefeAnleitung(), 'Pipeline ohne Vergleichsfaktor (Anleitung I)');
await gegenprobe('bmf-modal.js', "if (!document.getElementById('bmf_art')) {", "if (!$('bmf_art')) {", async () => pruefeOhneFenster(), 'Sperre ohne Fenster über den $-Ersatz');
await gegenprobe('bmf-modal-v292.js', "san_ust:                _v('san_ust') || 'brutto',", "san_ust: 'netto',", () => pruefeFall(FAELLE[2]), '15-%-Grenze brutto gegen die Grenze (MFH)');
{
  /* Pipeline: Optimiert ohne Rundungsschutz - mindestens ein Bodenanteil, bei dem 20 % durch die Rundung über 20 liegt */
  let gefunden = null;
  for (let b = 10; b < 60 && !gefunden; b += 0.01) {
    const bp = Number(b.toFixed(2)), bo = Number((bp * 0.8).toFixed(2));
    if (Math.abs(bo - bp) / bp * 100 > 20) gefunden = bp;
  }
  ok(gefunden != null, 'G Gegenprobe Rundung: es gibt Bodenanteile, bei denen −20 % nach der Rundung als „> 20 %“ zählt (z. B. ' + gefunden + ' %)');
}

console.log('bmf-rechner-pruefen: ' + gruen + ' gruen, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
