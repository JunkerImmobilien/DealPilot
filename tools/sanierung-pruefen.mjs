/* ══════════════════════════════════════════════════════════════════════
   DealPilot · tools/sanierung-pruefen.mjs · v3214
   Backlog N137 (W-15): weitere Sanierungen in spaeteren Jahren - Liste
   im versteckten Feld #san_plan, Cashflow im Jahr, Steuer nach Art.

   Laedt die ECHTEN Module:
     frontend/js/calc.js            -> nur parseDe() (herausgeschnitten)
     frontend/js/sanierung-plan.js  -> DpSanierungPlan (jeJahr, steuerJahr, kern)
     frontend/js/tax.js             -> _computeAutoForYear() (Steuer je Jahr,
                                       daraus rechnet calc.js tax_y der Projektion)
   und spielt erfundene Faelle durch:
     A  ohne Liste: Steuer je Jahr bitgleich mit und ohne sanierung-plan.js
     B  ein Eintrag Erhaltung im Jahr 2 (sofort und verteilt)
     C  Herstellung erhoeht die AfA ab ihrem Jahr
     D  15-%-Grenze ueberschritten (Sanierung + Erhaltung im Fenster)
     E  Verdrahtung: storage.js speichert/leert san_plan, calc.js zieht san_y
        im Cashflow ab und nicht in gi, index.html laedt das Modul
     H  v3560: Altbestand Kueche/Moebel/Geraete wird beim Laden umgestellt, nur eindeutige Bezeichnungen
     G  v3530: eigenes Wirtschaftsgut (Kueche, Moebel, Geraete) - nicht in der
        15-%-Grenze, AfA bewegliche WG ueber die Nutzungsdauer, GWG sofort

   Aufruf aus dem Repo-Wurzelverzeichnis:  node tools/sanierung-pruefen.mjs [--laut]
   RC=0 ist sauber.
   ══════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';
import { anlageVZeilen, pdfNutztKern } from './lib/anlage-v-zeilen.mjs';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (d) => fs.readFileSync(path.join(WURZEL, d), 'utf8');
let fehler = 0, geprueft = 0;
const melde = (ok, text, ist) => {
  geprueft++;
  if (!ok) fehler++;
  if (!ok || process.argv.includes('--laut')) console.log('  ' + (ok ? 'ok  ' : 'FEHL') + ' ' + text + (ok ? '' : '  -> ist: ' + JSON.stringify(ist)));
};
const nahe = (a, b, tol = 0.01) => Math.abs((a || 0) - (b || 0)) <= tol;

/* parseDe aus dem echten calc.js (die Funktion steht dort auf oberster Ebene) */
const calcSrc = lies('frontend/js/calc.js');
const mParse = calcSrc.match(/function parseDe\(s\) \{[\s\S]*?\r?\n\}\r?\n/);
if (!mParse) { console.log('FEHL  parseDe in calc.js nicht gefunden'); process.exit(1); }

function umgebung(mitPlan) {
  const felder = {};
  const feld = (id, value = '', extra = {}) => (felder[id] = Object.assign({ id, value, checked: false, dispatchEvent() {}, addEventListener() {} }, extra));
  feld('san_plan'); feld('san', ''); feld('san_ust', 'brutto'); feld('san_tax_active', '', { checked: true });
  feld('san_tax_years', 'auto'); feld('afa_satz', '2.0'); feld('kp', '300000'); feld('moebl', '');
  feld('wirtschaftlicher_uebergang', '01.01.2026'); feld('kaufdat', '');
  feld('nkm', '1000'); feld('ze', ''); feld('mietstg', '1,5'); feld('umlagef', ''); feld('kostenstg', '1,0');
  const sandbox = {
    console, Math, JSON, Date, isFinite, isNaN, parseFloat, parseInt,
    document: {
      getElementById: (id) => felder[id] || null,
      querySelector: () => null, querySelectorAll: () => [],
      addEventListener: () => {}, createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }),
      body: { appendChild() {} }, readyState: 'complete'
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {}, removeEventListener() {},   /* v4070: tax.js meldet sich seit v4009 am window an */
    Event: function () {}, setTimeout: () => 0, clearTimeout() {}, fetch: async () => ({ ok: false, json: async () => ({}) }),
    State: { _ahk: { sanLimit: 29700, nkQuote: 0 }, cfRows: null, _afaSeriesNormal: Array(60).fill(3000), _afaSeriesSonder: [], kpis: { afa: 3000 }, _afaBreakdown: { gebaeude: 3000, kueche: 0 } }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(mParse[0] + '\nwindow.parseDe = parseDe;', sandbox, { filename: 'calc.js#parseDe' });
  if (mitPlan) vm.runInContext(lies('frontend/js/sanierung-plan.js'), sandbox, { filename: 'sanierung-plan.js' });
  vm.runInContext(lies('frontend/js/tax.js'), sandbox, { filename: 'tax.js' });
  if (typeof sandbox._computeAutoForYear !== 'function') { console.log('FEHL  _computeAutoForYear nicht geladen'); process.exit(1); }
  return { felder, sb: sandbox, jahr: (idx) => sandbox._computeAutoForYear(idx, 2026 + idx) };
}
const STEUERFELDER = ['afa', '_afaLinear', 'anschaffungsnah', 'erhaltungsaufwand', 'sonst_bewegl_wg', 'einnahmen_km'];
const reihe = (U, n = 12) => Array.from({ length: n }, (_, i) => { const o = U.jahr(i); return STEUERFELDER.map((k) => Math.round((o[k] || 0) * 100) / 100); });

console.log('Weitere Sanierungen (N137): Liste -> Cashflow je Jahr und Steuer je Jahr');

/* A · ohne Liste: bitgleich - drei Ausgangslagen fuer #san (keine, unter, ueber der Grenze) */
for (const [san, txt] of [['', 'ohne Sanierung'], ['20000', 'Sanierung 20.000 unter der Grenze'], ['40000', 'Sanierung 40.000 ueber der Grenze']]) {
  const alt = umgebung(false), neu = umgebung(true);
  alt.felder.san.value = san; neu.felder.san.value = san;
  melde(JSON.stringify(reihe(alt)) === JSON.stringify(reihe(neu)), 'A ohne Liste, ' + txt + ': Steuer je Jahr bitgleich mit/ohne sanierung-plan.js', { alt: reihe(alt)[0], neu: reihe(neu)[0] });
  neu.felder.san_plan.value = '[]';
  melde(JSON.stringify(reihe(alt)) === JSON.stringify(reihe(neu)), 'A leere Liste "[]", ' + txt + ': bitgleich', reihe(neu)[0]);
  melde(JSON.stringify(neu.sb.DpSanierungPlan.jeJahr()) === '{}', 'A ohne Eintraege: kein Cashflow', neu.sb.DpSanierungPlan.jeJahr());
}
{ const U = umgebung(true); U.felder.san_plan.value = '{kaputt'; melde(JSON.stringify(reihe(U)) === JSON.stringify(reihe(umgebung(false))), 'A kaputtes JSON: wie ohne Liste', reihe(U)[0]); }

/* B · ein Eintrag Erhaltung im Jahr 2 (2027) */
{
  const U = umgebung(true), basis = umgebung(false);
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2027, betrag: 10000, art: 'erhaltung', vert: 'auto' }]);
  melde(JSON.stringify(U.sb.DpSanierungPlan.jeJahr()) === JSON.stringify({ 2027: 10000 }), 'B Cashflow: 10.000 EUR einmalig 2027', U.sb.DpSanierungPlan.jeJahr());
  melde(nahe(U.jahr(1).erhaltungsaufwand, 10000), 'B Steuer 2027: Erhaltungsaufwand 10.000 sofort', U.jahr(1).erhaltungsaufwand);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 0) && nahe(U.jahr(2).erhaltungsaufwand, 0), 'B 2026 und 2028 ohne Erhaltungsaufwand', [U.jahr(0).erhaltungsaufwand, U.jahr(2).erhaltungsaufwand]);
  melde(nahe(U.jahr(1).afa, basis.jahr(1).afa) && nahe(U.jahr(1).anschaffungsnah, 0), 'B AfA unveraendert, nichts anschaffungsnah', [U.jahr(1).afa, U.jahr(1).anschaffungsnah]);
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2027, betrag: 10000, art: 'erhaltung', vert: '4' }]);
  melde([1, 2, 3, 4].every((i) => nahe(U.jahr(i).erhaltungsaufwand, 2500)) && nahe(U.jahr(5).erhaltungsaufwand, 0), 'B verteilt auf 4 Jahre: 2027-2030 je 2.500, 2031 nichts', [1, 2, 3, 4, 5].map((i) => U.jahr(i).erhaltungsaufwand));
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2027, betrag: 10000, art: '', vert: 'auto' }]);
  melde(nahe(U.jahr(1).erhaltungsaufwand, 0) && JSON.stringify(U.sb.DpSanierungPlan.jeJahr()) === '{"2027":10000}', 'B ohne Art: nur Cashflow, keine Steuer', U.jahr(1).erhaltungsaufwand);
  /* mit #san im Jahr 1 (sofort): beide Betraege im jeweiligen Jahr */
  U.felder.san.value = '5000';
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2026, betrag: 3000, art: 'erhaltung', vert: 'auto' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 8000), 'B #san 5.000 + Eintrag 3.000 im Kaufjahr: 8.000 Erhaltungsaufwand 2026', U.jahr(0).erhaltungsaufwand);
}

/* C · Herstellung erhoeht die AfA ab ihrem Jahr (2 %, 20.000 -> 400 je Jahr, 50 Jahre) */
{
  const U = umgebung(true), basis = umgebung(false);
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Dachausbau', jahr: 2028, betrag: 20000, art: 'herstellung' }]);
  melde(nahe(U.jahr(1).afa, basis.jahr(1).afa), 'C 2027 (vor dem Jahr): AfA unveraendert', [U.jahr(1).afa, basis.jahr(1).afa]);
  melde(nahe(U.jahr(2).afa - basis.jahr(2).afa, 400) && nahe(U.jahr(11).afa - basis.jahr(11).afa, 400), 'C ab 2028: AfA + 400 (20.000 x 2 %), auch 2037', [U.jahr(2).afa - basis.jahr(2).afa, U.jahr(11).afa - basis.jahr(11).afa]);
  melde(nahe(U.jahr(2)._afaLinear - basis.jahr(2)._afaLinear, 400), 'C _afaLinear (Anlage V Z. 35) traegt die 400 mit', U.jahr(2)._afaLinear);
  melde(nahe(U.jahr(2).erhaltungsaufwand, 0) && nahe(U.jahr(2).anschaffungsnah, 0), 'C kein Sofortabzug', [U.jahr(2).erhaltungsaufwand, U.jahr(2).anschaffungsnah]);
  const r = U.sb.DpSanierungPlan.kern.steuerAus([{ jahr: 2028, betrag: 20000, art: 'herstellung' }], { afaSatz: 3 });
  const summe = Object.values(r.jahre).reduce((a, j) => a + j.afa, 0);
  melde(nahe(summe, 20000) && nahe(r.jahre[2061].afa, 200) && !r.jahre[2062], 'C 3 %: 33 Jahre je 600, im 34. Jahr der Rest 200, Summe 20.000', { summe, letzt: r.jahre[2061] });
}

/* D · 15-%-Grenze (29.700 netto): #san 20.000 brutto (16.807 netto) allein darunter,
       + Erhaltung 2027 20.000 brutto (16.807 netto) = 33.613 netto -> darueber */
{
  const U = umgebung(true);
  U.felder.san.value = '20000';
  melde(nahe(U.jahr(0).erhaltungsaufwand, 20000) && nahe(U.jahr(0).anschaffungsnah, 0), 'D vorher: #san 20.000 allein unter der Grenze -> sofort', [U.jahr(0).erhaltungsaufwand, U.jahr(0).anschaffungsnah]);
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2027, betrag: 20000, art: 'erhaltung', vert: 'auto' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 0) && nahe(U.jahr(0).anschaffungsnah, 400), 'D #san wird anschaffungsnah: 2026 AfA 400 statt 20.000 sofort', [U.jahr(0).erhaltungsaufwand, U.jahr(0).anschaffungsnah]);
  melde(nahe(U.jahr(1).anschaffungsnah, 800) && nahe(U.jahr(1).erhaltungsaufwand, 0), 'D 2027: #san 400 + Bad 400 anschaffungsnah, kein Erhaltungsaufwand', [U.jahr(1).anschaffungsnah, U.jahr(1).erhaltungsaufwand]);
  const r = U.sb.DpSanierungPlan.kern.steuerAus(JSON.parse(U.felder.san_plan.value), { A: 2026, grenze: 29700, sanNetto: 20000 / 1.19, ust: 'brutto', afaSatz: 2 });
  melde(r.ueber === true && nahe(r.summeNetto, 40000 / 1.19, 0.5), 'D Kern: ueber = true, Summe 33.613 netto', r);
  /* v4070 · #san ueber der Grenze mit fester Wahl 3 Jahre: anschaffungsnah wie die Ampel, nicht verteilt */
  { const V = umgebung(true); V.felder.san.value = '40000'; V.felder.san_tax_years.value = '3';
    melde(nahe(V.jahr(0).erhaltungsaufwand, 0) && nahe(V.jahr(0).anschaffungsnah, 800), 'D v4070 #san 40.000 ueber der Grenze, Wahl 3 Jahre: AfA 800 statt 13.333 Erhaltung', [V.jahr(0).erhaltungsaufwand, V.jahr(0).anschaffungsnah]);
    V.felder.san.value = '20000';
    melde(nahe(V.jahr(0).erhaltungsaufwand, 20000 / 3) && nahe(V.jahr(2).erhaltungsaufwand, 20000 / 3) && nahe(V.jahr(3).erhaltungsaufwand, 0), 'D v4070 #san 20.000 unter der Grenze, Wahl 3 Jahre: 3 x 6.666,67 (§ 82b)', [V.jahr(0).erhaltungsaufwand, V.jahr(2).erhaltungsaufwand, V.jahr(3).erhaltungsaufwand]);
    const e0 = V.jahr(0)._erhV, e2 = V.jahr(2)._erhV;
    melde(e0 && nahe(e0[2026], 20000 / 3) && e2 && nahe(e2[2026], 20000 / 3) && nahe(V.jahr(0)._erhG, 20000), 'D v4070 Anlage V: je Jahr Anteil aus 2026, Gesamtaufwand 20.000 im Jahr 2026', { e0, e2, g: V.jahr(0)._erhG }); }
  /* feste Verteilung bleibt die Wahl des Nutzers - mit Warnung */
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2027, betrag: 20000, art: 'erhaltung', vert: '1' }]);
  const r1 = U.sb.DpSanierungPlan.kern.steuerAus(JSON.parse(U.felder.san_plan.value), { A: 2026, grenze: 29700, sanNetto: 20000 / 1.19, ust: 'brutto', afaSatz: 2 });
  melde(r1.behandlung[0].art === 'erhaltung' && r1.behandlung[0].warnung === true, 'D Verteilung "1 Jahr": bleibt Erhaltung, mit Warnung', r1.behandlung[0]);
  /* ausserhalb des Fensters (2030 > 2026 + 3) zaehlt nicht */
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2030, betrag: 20000, art: 'erhaltung', vert: 'auto' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 20000) && nahe(U.jahr(4).erhaltungsaufwand, 20000), 'D Eintrag 2030 ausserhalb der drei Jahre: zaehlt nicht zur Grenze, sofort 2030', [U.jahr(0).erhaltungsaufwand, U.jahr(4).erhaltungsaufwand]);
  /* Herstellung zaehlt nicht zur Grenze */
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Anbau', jahr: 2027, betrag: 50000, art: 'herstellung' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 20000), 'D Herstellung im Fenster zaehlt nicht zur 15-%-Grenze', U.jahr(0).erhaltungsaufwand);
  /* netto-Angabe: 20.000 netto + 9.000 netto = 29.000 <= 29.700 */
  U.felder.san_ust.value = 'netto';
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Bad', jahr: 2028, betrag: 9000, art: 'erhaltung', vert: 'auto' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 20000) && nahe(U.jahr(2).erhaltungsaufwand, 9000), 'D netto 20.000 + 9.000 = 29.000 unter 29.700: beides sofort', [U.jahr(0).erhaltungsaufwand, U.jahr(2).erhaltungsaufwand]);
}

/* E · Verdrahtung (Textpruefung an den echten Dateien) */
{
  const st = lies('frontend/js/storage.js'), idx = lies('frontend/index.html');
  const felderListe = st.match(/var FIELDS\s*=\s*\[[\s\S]*?\];/);
  melde(!!felderListe && /'san_plan'/.test(felderListe[0]), 'E storage.js FIELDS speichert san_plan', null);
  const reset = st.match(/var resetFields = \[[\s\S]*?\]\.concat/);
  melde(!!reset && /'san_plan'/.test(reset[0]), 'E storage.js resetFields leert san_plan (kein Erbe von Objekt A)', null);
  melde(/<input type="hidden" id="san_plan"/.test(idx) && /id="san-plan-box"/.test(idx), 'E index.html: Feld #san_plan und Liste #san-plan-box', null);
  melde(/<script src="js\/sanierung-plan\.js\?v=/.test(idx), 'E index.html laedt sanierung-plan.js', null);
  melde(/DpSanierungPlan\.jeJahr\(\)/.test(calcSrc) && /san_y:san_y/.test(calcSrc) && /cfop_y -= san_y; cfns_y -= san_y;/.test(calcSrc), 'E calc.js: Cashflow je Jahr zieht san_y ab und fuehrt es in cfRows', null);
  /* v3550 · Befund aus v3530 („san_y nach _computeAutoForYear 0“) war eine Messfalle: calc() rechnet einen zweiten
     Aufruf binnen 1,5 s erst nach 300 ms (Entprellung) - wer sofort liest, sieht die vorige cfRows. Gemessen
     16.11. am Andersenweg: nach 500 ms bzw. calcNow() steht san_y 12.000, Tabelle, Investment- und Bank-PDF
     zeigen 565 + 12.000. Hier: jede Stelle, die die Spalte Bewirtschaftung je Jahr selbst zusammensetzt, nimmt san_y mit. */
  for (const [d, re] of [['frontend/js/calc.js', /sumBwk\s*\+=[^;]*r\.san_y/], ['frontend/js/dp-dokumente.js', /r\.su_y \|\| 0\) \+ \(r\.san_y \|\| 0\)/],
    ['frontend/js/pdf-investment-bank.js', /r\.su_y \|\| 0\) \+ \(r\.san_y \|\| 0\)/], ['frontend/js/pdf.js', /cumBwk \+=[^;]*r\.san_y/]]) {
    melde(re.test(lies(d)), 'E ' + d.replace('frontend/js/', '') + ': Spalte Bewirtschaftung je Jahr enthaelt san_y', null);
  }
  melde(/_calcDebounceTimer = setTimeout\(function\(\) \{[\s\S]{0,120}_calcImmediate\(\);[\s\S]{0,60}\}, 300\);/.test(calcSrc), 'E calc.js: zweiter calc() binnen 1,5 s rechnet erst nach 300 ms (Messfalle: cfRows dann noch alt, calcNow() rechnet sofort)', null);
  melde(/var gi=kp\+nk\+v\('san'\);/.test(calcSrc) && !/gi=kp\+nk\+v\('san'\)\s*\+/.test(calcSrc), 'E calc.js: Gesamtinvestition bleibt kp + nk + san (Liste nicht darin)', null);
}

/* F · v3223 (Marcel 08.11.2026): Frist auf den Monat, AfA im Kaufjahr anteilig */
{
  const K = umgebung(true).sb.DpSanierungPlan.kern;
  const ctx = (Am, Ad) => ({ A: 2026, Am, Ad, grenze: 29700, sanNetto: 0, ust: 'netto', afaSatz: 2 });
  const fen = (e, Am, Ad) => K.steuerAus([Object.assign({ jahr: 2029, betrag: 10000, art: 'erhaltung', vert: 'auto' }, e)], ctx(Am, Ad)).fensterNetto;
  melde(nahe(fen({ monat: 6 }, 7, 1), 10000), 'F Uebergang 01.07.2026: Juni 2029 im Fenster', fen({ monat: 6 }, 7, 1));
  melde(nahe(fen({ monat: 7 }, 7, 1), 0), 'F Uebergang 01.07.2026: Juli 2029 ausserhalb', fen({ monat: 7 }, 7, 1));
  melde(nahe(fen({ monat: 7 }, 7, 15), 10000), 'F Uebergang 15.07.2026: Juli 2029 zaehlt noch (Frist endet am 15.)', fen({ monat: 7 }, 7, 15));
  melde(nahe(fen({ monat: 8 }, 7, 15), 0), 'F Uebergang 15.07.2026: August 2029 ausserhalb', fen({ monat: 8 }, 7, 15));
  const ohne = K.steuerAus([{ jahr: 2029, betrag: 10000, art: 'erhaltung', vert: 'auto' }], ctx(7, 1));
  melde(nahe(ohne.fensterNetto, 10000) && ohne.behandlung[0].monatFehlt === true, 'F Grenzjahr ohne Monat: zaehlt vorsichtig mit, meldet Monat fehlt', ohne.behandlung[0]);
  const voll = K.steuerAus([{ jahr: 2028, betrag: 10000, art: 'erhaltung', vert: 'auto' }], ctx(7, 1));
  melde(voll.behandlung[0].monatFehlt === false, 'F 2028 ganz im Fenster: kein Monat noetig', voll.behandlung[0]);
  melde(nahe(fen({ monat: 3 }, null, null), 10000) && nahe(fen({ jahr: 2030 }, null, null), 0), 'F ohne Uebergangsmonat: Kalenderjahre 2026 bis 2029 wie bisher', [fen({ monat: 3 }, null, null), fen({ jahr: 2030 }, null, null)]);
  const h = K.steuerAus([{ jahr: 2026, betrag: 12000, art: 'herstellung' }], ctx(7, 1));
  melde(nahe(h.jahre[2026].afa, 120) && nahe(h.jahre[2027].afa, 240), 'F Herstellung im Kaufjahr (Uebergang Juli): 2026 6/12 = 120, 2027 volles Jahr 240', [h.jahre[2026], h.jahre[2027]]);
  const hs = Object.values(h.jahre).reduce((x, j) => x + j.afa, 0);
  melde(nahe(hs, 12000) && h.behandlung[0].anteilig === true, 'F Summe bleibt 12.000, als anteilig markiert', hs);
  const h2 = K.steuerAus([{ jahr: 2028, betrag: 12000, art: 'herstellung' }], ctx(7, 1));
  melde(nahe(h2.jahre[2028].afa, 240) && h2.behandlung[0].anteilig === false, 'F Herstellung nach dem Kaufjahr: volles Jahr (R 7.4 Abs. 9 EStR)', h2.jahre[2028]);
}

/* G · v3530 (Marcel 16.11.2026): eigenes Wirtschaftsgut (Kueche, Moebel, Geraete) - nicht in der 15-%-Grenze,
       nicht in Erhaltung/Gebaeude-AfA, sondern AfA bewegliche WG (sonst_bewegl_wg) ueber die Nutzungsdauer */
{
  const U = umgebung(true), basis = umgebung(false);
  U.felder.san.value = '25000'; basis.felder.san.value = '25000';
  /* vorher: #san 25.000 brutto (21.008 netto) + Kueche 12.000 brutto als Erhaltung 2027 (10.084 netto) = 31.092 > 29.700 */
  /* artGesetzt: der Nutzer hat Erhaltung bewusst gewaehlt -> bleibt (v3560), rechnet wie bis v3529 */
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Küche', jahr: 2027, betrag: 12000, art: 'erhaltung', vert: 'auto', artGesetzt: true }]);
  melde(nahe(U.jahr(0).anschaffungsnah, 500) && nahe(U.jahr(0).erhaltungsaufwand, 0), 'G vorher (bzw. von Hand Erhaltung): Kueche 12.000 reisst die Grenze, #san 25.000 nur 500 AfA statt sofort', [U.jahr(0).anschaffungsnah, U.jahr(0).erhaltungsaufwand]);
  /* v3560: derselbe Eintrag OHNE Merkmal (Altbestand) wird beim Laden umgestellt -> Grenze nicht gerissen */
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Küche', jahr: 2027, betrag: 12000, art: 'erhaltung', vert: 'auto' }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 25000) && nahe(U.jahr(0).anschaffungsnah, 0) && nahe(U.jahr(1).sonst_bewegl_wg - basis.jahr(1).sonst_bewegl_wg, 1200), 'G nach Umstellung (v3560): Altbestand Kueche 12.000 Erhaltung -> WG, #san 25.000 sofort, 2027 AfA bewegl. WG 1.200', [U.jahr(0).erhaltungsaufwand, U.jahr(0).anschaffungsnah, U.jahr(1).sonst_bewegl_wg]);
  const nachUm = JSON.parse(U.felder.san_plan.value)[0];
  melde(nachUm.art === 'wirtschaftsgut' && nachUm.nd === 10 && nachUm.artGesetzt === true, 'G Umstellung steht im Feld: art wirtschaftsgut, nd 10, artGesetzt', nachUm);
  U.felder.san_plan.value = JSON.stringify([{ bez: 'Einbaukueche', jahr: 2027, betrag: 12000, art: 'wirtschaftsgut', nd: 10 }]);
  melde(nahe(U.jahr(0).erhaltungsaufwand, 25000) && nahe(U.jahr(0).anschaffungsnah, 0), 'G als Wirtschaftsgut: Grenze nicht gerissen, #san 25.000 sofort', [U.jahr(0).erhaltungsaufwand, U.jahr(0).anschaffungsnah]);
  melde(nahe(U.jahr(1).sonst_bewegl_wg - basis.jahr(1).sonst_bewegl_wg, 1200) && nahe(U.jahr(1).afa, basis.jahr(1).afa) && nahe(U.jahr(1).erhaltungsaufwand, 0), 'G 2027: AfA bewegl. WG + 1.200, Gebaeude-AfA und Erhaltung unveraendert', [U.jahr(1).sonst_bewegl_wg, U.jahr(1).afa, U.jahr(1).erhaltungsaufwand]);
  melde(JSON.stringify(U.sb.DpSanierungPlan.jeJahr()) === '{"2027":12000}', 'G Cashflow: 12.000 einmalig 2027', U.sb.DpSanierungPlan.jeJahr());
  const K = U.sb.DpSanierungPlan.kern;
  const k12 = K.steuerAus([{ jahr: 2027, betrag: 12000, art: 'wirtschaftsgut', nd: 10 }], { A: 2026, grenze: 29700, sanNetto: 0, ust: 'brutto', afaSatz: 2 });
  const jw = [2026, 2027, 2028, 2036, 2037].map((j) => (k12.jahre[j] || {}).wg || 0);
  melde(nahe(k12.fensterNetto, 0) && !k12.ueber && jw[0] === 0 && nahe(jw[1], 1200) && nahe(jw[2], 1200) && nahe(jw[3], 1200) && jw[4] === 0, 'G Kueche 12.000: nicht im Fenster, 2027-2036 je 1.200, 2037 nichts', jw);
  melde(Object.values(k12.jahre).every((j) => j.erh === 0 && j.anah === 0 && j.afa === 0), 'G Kueche 12.000: nichts in erh/anah/afa', k12.jahre);
  const km = K.steuerAus([{ jahr: 2027, monat: 10, betrag: 12000, art: 'wirtschaftsgut', nd: 10 }], { A: 2026, afaSatz: 2 });
  const sm = Object.values(km.jahre).reduce((a, j) => a + j.wg, 0);
  melde(nahe(km.jahre[2027].wg, 300) && nahe(km.jahre[2028].wg, 1200) && nahe(km.jahre[2037].wg, 900) && nahe(sm, 12000), 'G mit Monat Oktober: 2027 3/12 = 300, 2028 1.200, 2037 Rest 900, Summe 12.000', [km.jahre[2027], km.jahre[2037], sm]);
  const kn = K.steuerAus([{ jahr: 2027, betrag: 12000, art: 'wirtschaftsgut', nd: 8 }], { A: 2026 });
  melde(nahe(kn.jahre[2027].wg, 1500) && nahe(kn.jahre[2034].wg, 1500) && !kn.jahre[2035], 'G Nutzungsdauer 8: je 1.500 bis 2034', kn.jahre[2027]);
  const g1 = K.steuerAus([{ jahr: 2027, betrag: 700, art: 'wirtschaftsgut' }], { A: 2026, ust: 'netto' });
  melde(nahe(g1.jahre[2027].wg, 700) && !g1.jahre[2028] && g1.behandlung[0].gwg === true, 'G GWG 700 netto: sofort 2027', g1.jahre);
  const g2 = K.steuerAus([{ jahr: 2027, betrag: 952, art: 'wirtschaftsgut' }], { A: 2026, ust: 'brutto' });
  melde(nahe(g2.jahre[2027].wg, 952) && g2.behandlung[0].gwg === true, 'G GWG 952 brutto (800 netto): sofort, Grenze eingeschlossen', g2.jahre);
  const g3 = K.steuerAus([{ jahr: 2027, betrag: 1000, art: 'wirtschaftsgut' }], { A: 2026, ust: 'brutto' });
  melde(g3.behandlung[0].gwg === false && nahe(g3.jahre[2027].wg, 100), 'G 1.000 brutto (840 netto): kein GWG, 100 im Jahr', g3.jahre[2027]);
  /* Werbungskosten-PDF / Anlage V: das Feld sonst_bewegl_wg traegt den Betrag, die Ausgabe nennt es */
  const wk = lies('frontend/js/werbungskosten-pdf.js'), av = lies('frontend/js/anlage-v-2025.js');
  /* v5820 · bis hier eine Quelltextsuche nach der Liste vor v3920; seit v3920 druckt das PDF aus AnlageVKern (rot ohne Fehler) */
  const wgZ = anlageVZeilen(WURZEL, 2025, { sonst_bewegl_wg: 1200 }).find((r) => r.f === 'sonst_bewegl_wg');
  const wgLeer = anlageVZeilen(WURZEL, 2025, {}).find((r) => r.f === 'sonst_bewegl_wg');
  melde(pdfNutztKern(WURZEL) && wgZ && wgZ.betrag === 1200 && /AfA bewegliche Wirtschaftsg/.test(wgZ.text) && !wgLeer,
    'G Werbungskosten-PDF druckt sonst_bewegl_wg als AfA bewegliche Wirtschaftsgueter (Kern AnlageVKern, Gegenprobe ohne Wert keine Zeile)', wgZ);
  melde(/sonst_bewegl_wg:\s*\{ zeile: \d+, art: 'wk'/.test(av), 'G Anlage V fuehrt sonst_bewegl_wg als Werbungskosten-Zeile', null);
  /* Vorschlag aus der Bezeichnung */
  melde(K.vorschlagArt({ bez: 'Küche', art: 'erhaltung' }) === 'wirtschaftsgut' && K.vorschlagArt({ bez: 'Möbel', art: 'erhaltung' }) === 'wirtschaftsgut' && K.vorschlagArt({ bez: 'Einbauküche', art: '' }) === 'wirtschaftsgut', 'G Vorschlag: Kueche/Moebel/Einbaukueche -> Wirtschaftsgut', null);
  melde(K.vorschlagArt({ bez: 'Küche', art: 'erhaltung', artGesetzt: true }) === null && K.vorschlagArt({ bez: 'Dach', art: 'erhaltung' }) === null, 'G Vorschlag: von Hand gesetzte Art bleibt, Dach bleibt Erhaltung', null);
}

/* H · v3560 (Marcel 16.11.2026 „ja automatisch umstellen, wenn das richtig ist“): Altbestand nur bei eindeutiger Bezeichnung */
{
  const U = umgebung(true), K = U.sb.DpSanierungPlan.kern;
  const um = (bez, extra) => { const e = Object.assign({ bez, jahr: 2027, betrag: 12000, art: 'erhaltung', vert: 'auto' }, extra || {}); return K.umstellenAlt([e]).length === 1; };
  const ja = ['Küche', 'Einbauküche', 'Kueche', 'Küchenzeile', 'Möbel', 'Möblierung', 'Herd', 'Backofen', 'Kühlschrank', 'Spülmaschine', 'Geschirrspüler', 'Waschmaschine', 'Trockner', 'neue Einbauküche', ' küche ', 'Küche.'];
  const nein = ['Küche Fliesen', 'Küchenrenovierung', 'Küche Leitungen', 'Küche Elektrik', 'Küche Wasser', 'Küche und Bad', 'Küche, Bad', 'Bad', 'Dach', 'Fenster', 'Küchenfliesen', 'Herd und Kühlschrank', 'Elektrik Küche', 'Kachelofen', ''];
  const jaFehl = ja.filter((b) => !um(b)), neinFehl = nein.filter((b) => um(b));
  melde(!jaFehl.length, 'H umgestellt: ' + ja.length + ' eindeutige Bezeichnungen (Küche, Einbauküche, Küchenzeile, Möbel, Geräte …)', jaFehl);
  melde(!neinFehl.length, 'H nicht umgestellt: ' + nein.length + ' Arbeiten am Gebäude / Mehrfachbegriffe (Küche Fliesen, Küchenrenovierung, Küche und Bad …)', neinFehl);
  melde(!um('Küche', { artGesetzt: true }) && !um('Küche', { vert: '3' }) && !um('Küche', { art: 'herstellung' }) && !um('Küche', { art: '' }), 'H nicht umgestellt: von Hand gesetzt, Verteilung 3 Jahre, Herstellung, ohne Art', null);
  /* Ablauf im Feld: einmal beim Laden, kein input-Ereignis, zweiter Lauf aendert nichts */
  let ereignisse = 0; U.felder.san_plan.dispatchEvent = () => { ereignisse++; };
  const alt = JSON.stringify([{ bez: 'Einbauküche', jahr: 2027, betrag: 12000, art: 'erhaltung', vert: 'auto' }, { bez: 'Küche Fliesen', jahr: 2027, betrag: 3000, art: 'erhaltung', vert: 'auto' }]);
  U.felder.san_plan.value = alt;
  const l1 = U.sb.DpSanierungPlan.liste();
  melde(l1[0].art === 'wirtschaftsgut' && l1[1].art === 'erhaltung' && ereignisse === 0, 'H Laden: Einbaukueche umgestellt, Kueche Fliesen bleibt Erhaltung, kein input-Ereignis (kein Dirty)', { l1, ereignisse });
  const w1 = U.felder.san_plan.value; U.sb.DpSanierungPlan.liste();
  melde(U.felder.san_plan.value === w1, 'H zweiter Aufruf: Feld unveraendert', null);
  /* Nutzer stellt zurueck auf Erhaltung (artGesetzt bleibt) -> neues Laden stellt NICHT wieder um */
  const zur = JSON.parse(w1); zur[0].art = 'erhaltung'; U.felder.san_plan.value = JSON.stringify(zur);
  melde(U.sb.DpSanierungPlan.liste()[0].art === 'erhaltung', 'H zurueckgestellt auf Erhaltung: bleibt beim naechsten Laden', U.felder.san_plan.value);
  /* Bitgleich: Liste ohne eindeutige Eintraege -> Feldwert byte-gleich, Steuer wie ohne Umstellung */
  const ohne = JSON.stringify([{ bez: 'Küche Fliesen', jahr: 2027, betrag: 3000, art: 'erhaltung', vert: 'auto' }, { bez: 'Dach', jahr: 2028, betrag: 30000, art: 'herstellung' }]);
  U.felder.san_plan.value = ohne; U.sb.DpSanierungPlan.liste();
  melde(U.felder.san_plan.value === ohne, 'H ohne eindeutige Eintraege: Feldwert byte-gleich (nichts umgeschrieben)', U.felder.san_plan.value);
  /* storage.js: Speichern nur ueber Knopf/Reiterwechsel, input-Tracking markiert dirty - Vertrag, auf den sich die stille Umstellung stuetzt */
  const st = lies('frontend/js/storage.js');
  melde(/V47: Auto-Save IST AUS/.test(st) && /window\.dpTabSwitchSave = function/.test(st), 'H storage.js: kein Auto-Save beim Laden, Speichern per Knopf/Reiterwechsel', null);
}

console.log((fehler ? 'ROT' : 'GRUEN') + ': ' + (geprueft - fehler) + '/' + geprueft + ' Pruefungen bestanden');
process.exit(fehler ? 1 : 0);
