#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════
   qc-marktwert-spanne-pruefen.mjs   (mw-spanne-1, 06.12.2026)

   WOZU: Videoaufnahme 06.12.2026, Spot „Das Haus hab ich.“ (MFH Am
   Quittengarten 12, Kaufpreis 690.000 €). Die DealPilot-Karte zeigte die
   Spanne 570.000 / Ø 700.000 / 925.000 €, ausgewählt war sichtbar Ø. Die
   Bewertung sagte trotzdem „Starker Kauf. Empfehlenswert · 34 % unter
   Marktwert“ und „realistisch wert rund 925.000 €“, der Zielkaufpreis
   „Marktwert 925.000 €“. Richtig gegen Ø: 1,4 %, also kein Wertpuffer.

   URSACHE: zwei Zustände für dieselbe Spanne. Die Karte (avm-section.js,
   AvmSection._state.span) beginnt bei jedem Laden mit 'mid'. Urteil,
   Zielkaufpreis und Miete lesen _spanConfig aus localStorage
   qc_span_config, das ein früherer Klick auf „Oben“ auf 'high' gesetzt
   hatte. 925.000 / 690.000 = +34,06 % ist genau das obere Ende.

   WIE (echte Dateien, nichts nachgebaut):
     A  qc-heuristik.js + qc-auswertung.js im vm: der Fall mit Ø 700.000 €
        ergibt KEIN „unter Marktwert“; mit dem oberen Ende 925.000 € und
        Stelle 'high' steht „34 % unter Marktwert (oberes Ende der Spanne)“
        und „am oberen Ende der Marktspanne“, nie „realistisch wert“;
        ohne Stelle (Backend, Telegram) bleibt der Text wie bisher.
     B  quickcheck-app.html: _oabFeed setzt AvmSection._state.span auf
        _spanConfig VOR setExternal/setDealpilot (die Karte zeigt, womit
        gerechnet wird), _oabDpMode folgt _spanConfig, _qcUrteil reicht
        mwStelle an urteilDaten.

   Aufruf: node tools/qc-marktwert-spanne-pruefen.mjs [--qc=<html>] [--js=<ordner>]
   RC=0 sauber, RC=1 rot. Gegenprobe gegen den Stand vor mw-spanne-1 ist ROT.
   ═══════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';

const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const arg = (n) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const JS_DIR = arg('js') || path.join(WURZEL, 'frontend/js');
const QC_DATEI = arg('qc') || path.join(WURZEL, 'frontend/quickcheck-app.html');
const lies = (d) => fs.readFileSync(d, 'utf8').replace(/\r\n/g, '\n');

let rot = 0, gruen = 0;
const ok = (b, t) => { if (b) { gruen++; console.log('  \x1b[32mOK\x1b[0m  ' + t); } else { rot++; console.log('  \x1b[31mROT\x1b[0m ' + t); } };

/* ── A · Urteil am echten Kern ─────────────────────────────────────── */
console.log('A · Urteil, Fall Am Quittengarten 12 (690.000 €, Spanne 570.000 / 700.000 / 925.000 €)');
const ctx = vm.createContext({ console, Math, JSON, Number, String, Object, Array, isFinite, parseFloat, parseInt, RegExp, Date });
ctx.window = ctx; ctx.globalThis = ctx;
for (const f of ['qc-heuristik.js', 'qc-auswertung.js']) vm.runInContext(lies(path.join(JS_DIR, f)), ctx, { filename: f });
const QA = ctx.QcAuswertung;
ok(!!(QA && QA.urteilDaten && QA.urteil && ctx.QcHeuristik), 'Kerne geladen (QcHeuristik, QcAuswertung)');

/* Kennzahlen wie in der Aufnahme (Beleihung 80 %): Score 74, BMR 7,8 %, Cashflow +823 €/Monat, DSCR 1,31, Ziel B-Lage 5 % */
const sc = { score: 74, label: 'Gut', sub: null };
const inputs = { kp: 690000, nkm: 4486, objektart: 'MFH', lageklasse: 'B', zins: 4.28, tilg: 1.5, san: 0 };
const k = { bmr: 7.8, nmr: 5.6, ekr: 9, cfMon: 823, dscr: 1.31, ltvPct: 80, bwkPctOfNkm: 20, darlehen: 552000 };
const lauf = (mw, stelle) => {
  const o = { mw, mwGrund: null, zielBmr: 5, kpCf0: null };
  if (stelle !== undefined) o.mwStelle = stelle;
  return QA.urteil(QA.urteilDaten(sc, inputs, k, o), []);
};

const mitte = lauf(700000, 'mid');
/* marktvergleich-1 (07.12.2026): ohne Verkehrswert heißt der Abstand „unter dem Durchschnitt der Gegend“, Prozent auf die Vergleichszahl (925.000 €: 25 %) */
ok(!/unter (Marktwert|dem Durchschnitt)/.test(mitte.ueberschrift), 'Ø 700.000 €: kein Abstand in der Überschrift (' + mitte.ueberschrift + ')');
ok(!(mitte.kern && mitte.kern.wert), 'Ø 700.000 €: kein Wertpuffer (1,4 % unter der Schwelle 10 %)');

const oben = lauf(925000, 'high');
ok(/25 % unter dem Durchschnitt der Gegend \(oberes Ende der Spanne\)/.test(oben.ueberschrift), 'oberes Ende 925.000 €: „25 % unter dem Durchschnitt der Gegend (oberes Ende der Spanne)“ (' + oben.ueberschrift + ')');
ok(/am oberen Ende der Marktspanne bei rund/.test(oben.rat) && !/realistisch wert/.test(oben.rat), 'oberes Ende: Text „am oberen Ende der Marktspanne“, nicht „realistisch wert“');
ok(!/[–;]/.test(oben.ueberschrift), 'Überschrift ohne Gedankenstrich und Semikolon');

const unten = lauf(925000, 'low');
ok(/\(unteres Ende der Spanne\)/.test(unten.ueberschrift) && /am unteren Ende der Marktspanne/.test(unten.rat), 'Stelle low: „unteres Ende“ in Überschrift und Text');

const ohne = lauf(925000);
ok(/25 % unter dem Durchschnitt der Gegend$/.test(ohne.ueberschrift) && /Durchschnitt der Gegend liegt bei rund/.test(ohne.rat), 'ohne Stelle (Backend, Telegram): ohne Spannenzusatz');

/* ── B · quickcheck-app.html: ein Zustand für die Spanne ───────────── */
console.log('B · quickcheck-app.html');
const qc = lies(QC_DATEI);
const feed = (qc.match(/function _oabFeed\(\) \{[\s\S]*?\n  \}\n/) || [''])[0];
ok(!!feed, '_oabFeed gefunden');
const iSync = feed.search(/AvmSection\._state\.span\s*=\s*_spanConfig/);
const iExt = feed.indexOf('setExternal('), iDp = feed.indexOf('setDealpilot(');
ok(iSync >= 0 && iSync < iExt && iSync < iDp, 'Karte übernimmt _spanConfig vor setExternal/setDealpilot');
ok(/_oabDpMode\s*=\s*_spanConfig === 'low'/.test(feed) && !/_oabDpMode\s*=\s*snap\.mode/.test(feed), '_oabDpMode folgt _spanConfig, nicht snap.mode');
const urt = (qc.match(/function _qcUrteil\([\s\S]*?QcAuswertung\.urteilDaten\([\s\S]*?\}\)\(\) \}\);/) || [''])[0];
ok(/mwStelle:/.test(urt), '_qcUrteil reicht mwStelle an urteilDaten');

console.log('\n' + gruen + ' grün, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
