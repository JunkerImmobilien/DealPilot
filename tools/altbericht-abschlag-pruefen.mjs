#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════
   altbericht-abschlag-pruefen.mjs   (v6540, 07.12.2026)

   WOZU: Seit v2367 (18.10.2026) zieht der Marktbericht den Abschlag auf
   Angebotspreise selbst ab und nur vom Angebotsanteil (v2383: nicht von
   Stellplatz, Mehrfläche, bOM). Er steht im Bericht als
   valuation.market_value.angebot_abschlag. Berichte davor führen ihn nicht
   (Prod 07.12.2026: 19 von 94 Berichten mit Marktwert, jüngster 13.10.2026).
   Öffnete man so einen Bericht, zog die Karte (marktwert-abschlag.js
   anwenden) den HEUTIGEN Satz über den GANZEN Wert ab, auch über Stellplatz
   und Mehrfläche: eine Zahl, die kein Bericht gerechnet hat.

   ENTSCHEIDUNG: kein nachgerechneter Abschlag. Die Karte zeigt den Wert des
   Berichts (Angebotsniveau) und sagt, dass er ohne Abschlag steht, mit der
   Bitte, neu abzurufen. „Wo die Quelle endet, endet die Rechnung.“

   WIE (echte Dateien, Zahlen erfunden):
     A  marktwert-abschlag.js im vm: Altbericht bleibt, Vermerk abschlag_fehlt,
        Kundentext ohne „–“ und „;“; Karte ohne Bericht (Messe-Mitschnitt,
        kein mv) rechnet wie bisher; Bericht mit Abschlag wird nicht doppelt
        abgezogen.
     B  dealpilot-mb.js mapCard (DealPilotMB._mapCard) im vm: Altbericht-
        Fixture mit Stellplatz und Mehrfläche → Wert unverändert; neuer
        Bericht → Abschlag des Berichts übernommen. dealpilot-mb-qc.js reicht
        mv durch (Quelltext).
     C  marktbericht-profi-daten.js: Altbericht heißt nicht „bereinigt um den
        Angebotsabschlag“.
     D  wert-zielbild.js _wertDaten: Verlaufseintrag ohne Abschlag-Spalten
        sagt „ohne Abschlag … älterer Bericht“.

   Aufruf: node tools/altbericht-abschlag-pruefen.mjs [--js=<ordner>]
   RC=0 sauber, RC=1 rot. Gegenprobe: --js=<Stand vor v6540> ist ROT.
   ═══════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';

const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const arg = (n) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const JS_DIR = arg('js') || path.join(WURZEL, 'frontend/js');
const lies = (d) => fs.readFileSync(path.join(JS_DIR, d), 'utf8').replace(/\r\n/g, '\n');

let rot = 0, gruen = 0;
const ok = (b, t) => { if (b) { gruen++; console.log('  \x1b[32mOK\x1b[0m  ' + t); } else { rot++; console.log('  \x1b[31mROT\x1b[0m ' + t); } };
const kopie = (o) => JSON.parse(JSON.stringify(o));

function kontext(satzPct) {
  const doc = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {} }),
    documentElement: {}, head: { appendChild() {} }, body: { appendChild() {} }, addEventListener() {} };
  const ctx = vm.createContext({ console: { log() {}, warn() {} }, Math, JSON, Number, String, Object, Array, isFinite, isNaN, parseFloat, parseInt, RegExp, Date, Intl,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, document: doc, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), Event: function () {}, CustomEvent: function () {} });
  ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.dispatchEvent = () => {};
  ctx.DealPilotConfig = { angebotAbschlagMarkt: { pct: satzPct, stand: 'Test' } };
  ctx.DealPilotInvestmentProfile = { get: () => null };
  return ctx;
}

/* Erfundene Fixtures - keine echte Anschrift, keine echten Zahlen */
const ALT = { valuation: { market_value: { estimated: 500000, low: 450000, high: 560000, confidence_label: 'Mittel', confidence_pct: 60, basis_median_sqm: 2500, range_basis: 'quartile' },
  factors: { parking_value_eur: 20000, land_excess_value_eur: 30000 } }, ref: { living_area: 180 }, meta: { created_at: '2026-09-01T10:00:00Z' } };
const NEU = { valuation: { market_value: { estimated: 455000, low: 410000, high: 509000, basis_median_sqm: 2500,
  angebot_abschlag: { pct: 10, herkunft: 'örtlich gemessen: Test', kurz: 'GAA Test 2026', nicht_abgeschlagen_eur: 50000, roh: { estimated: 500000, low: 450000, high: 560000 } } } },
  ref: { living_area: 180 }, meta: { created_at: '2026-12-01T10:00:00Z' } };

/* ── A ─────────────────────────────────────────────────────────────── */
console.log('A · marktwert-abschlag.js');
const cA = kontext(5.8);
vm.runInContext(lies('marktwert-abschlag.js'), cA, { filename: 'marktwert-abschlag.js' });
const A = cA.DealPilotAbschlag;
ok(!!(A && typeof A.anwenden === 'function'), 'DealPilotAbschlag geladen');
ok(!!(A && typeof A.altbericht === 'function' && A.altbericht(ALT.valuation.market_value) === true && A.altbericht(NEU.valuation.market_value) === false), 'altbericht(mv): ohne angebot_abschlag ja, mit nein');
{
  const k = { area: 180, mw: { low: 450000, med: 500000, high: 560000 } };
  A.anwenden(k, ALT.valuation.market_value);
  ok(k.mw.med === 500000 && k.mw.low === 450000 && k.mw.high === 560000, 'Altbericht: Wert bleibt 450.000 / 500.000 / 560.000 € (vorher 5,8 % über alles: ' + k.mw.med + ')');
  ok(!k.abschlag && !!k.abschlag_fehlt, 'Altbericht: kein erfundener Abschlag, Vermerk abschlag_fehlt');
  const t = A.altText ? A.altText({ bericht_datum: '01.09.2026' }) : '';
  ok(/ohne Abschlag/.test(t) && /neu abrufen/.test(t) && /01\.09\.2026/.test(t), 'Hinweis nennt „ohne Abschlag“, Datum und „neu abrufen“: ' + t);
  ok(t && !/[–;]/.test(t), 'Kundentext ohne Gedankenstrich und Semikolon');
}
{ /* Gegenprobe im Kern: Karte ohne Bericht (Messe-Mitschnitt) rechnet wie bisher */
  const k = { area: 100, mw: { low: 200000, med: 244000, high: 284000 } };
  A.anwenden(k);
  ok(k.abschlag && k.abschlag.pct === 5.8 && k.mw.med === 230000, 'Karte ohne Bericht (Mitschnitt): Satz 5,8 % wie bisher → 230.000 €');
}
{
  const k = { area: 180, mw: { low: 410000, med: 455000, high: 509000 }, abschlag: { pct: 10 } };
  A.anwenden(k, NEU.valuation.market_value);
  ok(k.mw.med === 455000, 'Bericht mit Abschlag: nicht ein zweites Mal abgezogen');
}

/* ── B ─────────────────────────────────────────────────────────────── */
console.log('B · dealpilot-mb.js mapCard');
const cB = kontext(5.8);
vm.runInContext(lies('marktwert-abschlag.js'), cB, { filename: 'marktwert-abschlag.js' });
try { vm.runInContext(lies('dealpilot-mb.js'), cB, { filename: 'dealpilot-mb.js' }); } catch (e) { console.log('  (Ladefehler: ' + e.message + ')'); }
const map = cB.DealPilotMB && cB.DealPilotMB._mapCard;
ok(typeof map === 'function', 'DealPilotMB._mapCard geladen');
if (typeof map === 'function') {
  const kAlt = map(kopie(ALT));
  ok(kAlt.mw && kAlt.mw.med === 500000 && kAlt.mw.low === 450000 && kAlt.mw.high === 560000,
    'Altbericht (Stellplatz 20.000 + Mehrfläche 30.000 €): Karte zeigt 500.000 € wie der Bericht, nicht ' + Math.round(500000 * 0.942 / 1000) * 1000);
  ok(!kAlt.abschlag && !!kAlt.abschlag_fehlt, 'Altbericht: Karte trägt abschlag_fehlt, keinen Satz');
  const kNeu = map(kopie(NEU));
  ok(kNeu.mw.med === 455000 && kNeu.abschlag && kNeu.abschlag.pct === 10 && kNeu.abschlag.roh.med === 500000 && !kNeu.abschlag_fehlt,
    'neuer Bericht: 455.000 € nach 10 % des Berichts, roh 500.000 €, kein Altvermerk');
}
const qcSrc = lies('dealpilot-mb-qc.js');
ok(/DealPilotAbschlag\.anwenden\(out,\s*mv\)/.test(qcSrc), 'dealpilot-mb-qc.js reicht mv an anwenden (Quick-Check-Zwilling)');
const mbSrc = lies('dealpilot-mb.js');
ok(/c\.mw && !c\.abschlag && !c\.abschlag_fehlt\) c\.abschlag_fehlt/.test(mbSrc), 'restore(): gespeicherte Karte ohne Abschlag bekommt den Vermerk');

/* ── C ─────────────────────────────────────────────────────────────── */
console.log('C · marktbericht-profi-daten.js');
const cC = kontext(5.8);
vm.runInContext(lies('marktbericht-profi-daten.js'), cC, { filename: 'marktbericht-profi-daten.js' });
const PD = cC.DpProfiDaten;
ok(!!(PD && PD.verfahren && PD.markt), 'DpProfiDaten geladen');
if (PD && PD.verfahren) {
  const vAlt = PD.verfahren(kopie(ALT)), aAlt = (vAlt.liste || []).find((x) => x.id === 'angebote') || {};
  ok(!/bereinigt/.test(aAlt.recht || '') && /ohne Abschlag/.test(aAlt.recht || ''), 'Altbericht: „' + (aAlt.recht || '') + '“');
  const vNeu = PD.verfahren(kopie(NEU)), aNeu = (vNeu.liste || []).find((x) => x.id === 'angebote') || {};
  ok(/bereinigt um den Angebotsabschlag/.test(aNeu.recht || ''), 'neuer Bericht: weiter „bereinigt um den Angebotsabschlag“');
  const mAlt = PD.markt(kopie(ALT)), mNeu = PD.markt(kopie(NEU));
  ok(!/werden um den Angebotsabschlag bereinigt/.test(mAlt.sub) && /ohne Abschlag/.test(mAlt.sub), 'Altbericht Marktseite: kein „bereinigt“');
  ok(/werden um den Angebotsabschlag bereinigt/.test(mNeu.sub), 'neuer Bericht Marktseite unverändert');
}

/* ── D ─────────────────────────────────────────────────────────────── */
console.log('D · wert-zielbild.js _wertDaten');
const cD = kontext(5.8);
cD.State = {};
try { vm.runInContext(lies('wert-zielbild.js'), cD, { filename: 'wert-zielbild.js' }); } catch (e) { console.log('  (Ladefehler: ' + e.message + ')'); }
const WZ = cD.DpWertZielbild || Object.values(cD).find((v) => v && typeof v === 'object' && typeof v._wertDaten === 'function');
ok(!!(WZ && WZ._wertDaten), 'wert-zielbild geladen');
if (WZ && WZ._wertDaten) {
  const dAlt = WZ._wertDaten({ market_value: 500000, market_value_low: 450000, market_value_high: 560000, created_at: '2026-09-01' });
  const mAlt = (dAlt.verfahren || []).find((x) => x.schluessel === 'mpi') || {};
  ok(dAlt.marktpreisindikation.mitte === 500000 && /ohne Abschlag/.test(mAlt.zusatz || '') && /lterer Bericht/.test(mAlt.zusatz || ''), 'Verlauf ohne Abschlag-Spalten: 500.000 €, „' + (mAlt.zusatz || '') + '“');
  const dNeu = WZ._wertDaten({ market_value: 455000, market_value_low: 410000, market_value_high: 509000, angebot_abschlag_pct: 10, market_value_roh: 500000, created_at: '2026-12-01' });
  const mNeu = (dNeu.verfahren || []).find((x) => x.schluessel === 'mpi') || {};
  ok(/nach 10(,0)? % Abschlag/.test(mNeu.zusatz || '') && !dNeu.altbericht_ohne_abschlag, 'neuer Verlauf: „' + (mNeu.zusatz || '') + '“');
}

console.log('\n' + gruen + ' grün, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
