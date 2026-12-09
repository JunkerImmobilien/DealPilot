#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════
   tools/marktvergleich-pruefen.mjs — marktvergleich-1 (07.12.2026)

   Marcel 07.12.2026: Die Angabe „x % unter (bzw. über) Marktwert“
   vergleicht den Kaufpreis mit dem Verkehrswert des Objekts aus der
   DealPilot-Bewertung (Stufe 3) bzw. der vorhandenen Wertangabe
   (Gutachten, Bank), nicht mit dem Durchschnitt der Gegend. Der
   Durchschnitt steht klein daneben. Ohne Verkehrswert Rückfall auf den
   Durchschnitt, dann ausdrücklich „Durchschnitt der Gegend“, nie
   „Marktwert“. Kundentext ohne Gedankenstrich und Semikolon.

   A  QcHeuristik.vergleichAussage am echten Kern (frontend/js)
   B  QcHeuristik.empfehlung: Wertpuffer nur gegen den Verkehrswert
   C  QcAuswertung.urteil: Überschrift (Quick-Check App und Connector)
   D  Backend: gespiegelter Kern gleich, objektRechnung reicht den
      Verkehrswert durch (_wert_anker Stufe 3, Gutachten), nie die
      Marktpreisindikation
   E  Haupt-App: calc.js setzt State.verkehrswert_vergleich ohne
      Marktpreisindikation, pilot-analyse-v4.js liest ihn
   G  Gegenprobe: der Stand vor marktvergleich-1 (git origin/staging~
      bzw. --alt=<Datei>) fällt in C durch
   U  marktvergleich-2 (Marcel 07.12.2026 „ja“): das URTEIL („Preis über
      Markt, also VERHANDELN statt KAUFEN“) misst am Verkehrswert, wo es
      einen gibt, sonst wie bisher am Durchschnitt der Gegend. Fälle mit
      Verkehrswert über/unter dem Kaufpreis, Gutachten/Bank, Solide,
      Finanzierung; ohne Verkehrswert Zahl für Zahl gleich dem Stand vor
      marktvergleich-2 (Gitter, Commit 4d0a9baac); Score unberührt;
      objektRechnung.verkehrswertAus == rechnen().verkehrswert; Connector
      quickcheck_auswertung mit objekt_id (Abhängigkeiten ersetzt, ohne DB);
      Gegenprobe: der alte Kern sagt mit Verkehrswert unter dem Kaufpreis
      weiter KAUFEN (U wäre rot)

   Aufruf: node tools/marktvergleich-pruefen.mjs [--alt=<qc-heuristik.js>]
   RC=0 sauber, RC=1 rot.
   ═══════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';

const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const require = createRequire(import.meta.url);
const arg = (n) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const lies = (d) => fs.readFileSync(d, 'utf8').replace(/\r\n/g, '\n');
const JS = path.join(WURZEL, 'frontend/js');

let rot = 0, gruen = 0;
const ok = (b, t) => { if (b) { gruen++; console.log('  \x1b[32mOK\x1b[0m  ' + t); } else { rot++; console.log('  \x1b[31mROT\x1b[0m ' + t); } };
const sauber = (s) => !/[–;]/.test(String(s || ''));

function kerne(heuristikQuelle, auswertungQuelle) {
  const ctx = vm.createContext({ console, Math, JSON, Number, String, Object, Array, isFinite, parseFloat, parseInt, RegExp, Date });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(heuristikQuelle, ctx, { filename: 'qc-heuristik.js' });
  vm.runInContext(auswertungQuelle, ctx, { filename: 'qc-auswertung.js' });
  return ctx;
}
const K = kerne(lies(path.join(JS, 'qc-heuristik.js')), lies(path.join(JS, 'qc-auswertung.js')));
const Q = K.QcHeuristik, QA = K.QcAuswertung;

/* ── A ─────────────────────────────────────────────────────────────── */
console.log('A · vergleichAussage');
ok(!!(Q && Q.vergleichAussage), 'QcHeuristik.vergleichAussage vorhanden');
const a1 = Q.vergleichAussage(300000, { verkehrswert: 375000, durchschnitt: 280000, durchschnitt_qm: 2800 });
ok(a1 && a1.basis === 'verkehrswert' && a1.pct === 20 && a1.richtung === 'unter', 'mit Verkehrswert 375.000 €: Basis Verkehrswert, 20 % unter (auf den Verkehrswert gerechnet) (' + (a1 && a1.kurz) + ')');
ok(a1 && a1.kurz === '20 % unter dem Verkehrswert (indikativ)', 'Wortlaut „20 % unter dem Verkehrswert (indikativ)“');
ok(a1 && a1.satz === 'Verkehrswert (indikativ) 375.000 €, der Kaufpreis liegt 20 % darunter.', 'Satz: „Verkehrswert (indikativ) 375.000 €, der Kaufpreis liegt 20 % darunter.“ (' + (a1 && a1.satz) + ')');
ok(a1 && a1.daneben === 'Durchschnitt der Gegend 2.800 €/m²', 'Durchschnitt der Gegend steht daneben (' + (a1 && a1.daneben) + ')');
const a2 = Q.vergleichAussage(300000, { verkehrswert: 375000, verkehrswert_art: 'gutachten', durchschnitt: 280000 });
ok(a2 && /Verkehrswert laut Gutachten/.test(a2.kurz) && /Durchschnitt der Gegend rund 280\.000 €/.test(a2.daneben), 'Gutachten: „laut Gutachten“, Durchschnitt ohne m² als Betrag');
const a3 = Q.vergleichAussage(300000, { verkehrswert: 250000, verkehrswert_art: 'bank' });
ok(a3 && a3.richtung === 'ueber' && a3.kurz === '20 % über dem Verkehrswert laut Bankbewertung' && a3.daneben === null, 'Bank, Kaufpreis darüber: „20 % über dem Verkehrswert laut Bankbewertung“, ohne Durchschnitt nichts daneben');
const a4 = Q.vergleichAussage(300000, { durchschnitt: 375000, durchschnitt_qm: 3750 });
ok(a4 && a4.basis === 'durchschnitt' && a4.kurz === '20 % unter dem Durchschnitt der Gegend' && a4.daneben === null, 'ohne Verkehrswert: „20 % unter dem Durchschnitt der Gegend“, nichts daneben');
ok(a4 && !/Marktwert|Verkehrswert/.test(a4.kurz + a4.satz), 'ohne Verkehrswert: weder „Marktwert“ noch „Verkehrswert“ im Satz');
const a5 = Q.vergleichAussage(300000, { durchschnitt: 375000, stelle: 'high' });
ok(a5 && a5.kurz === '20 % unter dem Durchschnitt der Gegend (oberes Ende der Spanne)', 'Stelle high am Durchschnitt (' + (a5 && a5.kurz) + ')');
const a6 = Q.vergleichAussage(300000, { verkehrswert: 301000 });
ok(a6 && a6.richtung === 'gleich' && a6.kurz === 'auf Höhe des Verkehrswerts (indikativ)', 'unter 0,5 %: „auf Höhe des Verkehrswerts (indikativ)“');
ok(Q.vergleichAussage(0, { verkehrswert: 300000 }) === null && Q.vergleichAussage(300000, {}) === null && Q.vergleichAussage(300000, { verkehrswert: null, durchschnitt: 0 }) === null, 'ohne Kaufpreis oder ohne Vergleichszahl: null');
ok([a1, a2, a3, a4, a5, a6].every((x) => sauber(x.kurz) && sauber(x.satz) && sauber(x.daneben)), 'kein Gedankenstrich, kein Semikolon');

/* ── B ─────────────────────────────────────────────────────────────── */
console.log('B · empfehlung (Wertpuffer)');
const basisD = { score: 78, kp: 300000, nkm: 1500, bmr: 6, nmr: 4.5, cfMon: 150, dscr: 1.3, ltv: 80, ekr: 8, bewirtPctNkm: 20, zielBmr: 5, lageklasse: 'B', objektart: 'ETW' };
const e1 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 310000, verkehrswert: 360000, durchschnitt_qm: 3100 }));
ok(e1.wert && e1.wert.basis === 'verkehrswert' && e1.wert.marktwert === 360000, 'mit Verkehrswert: Wertpuffer gegen den Verkehrswert (360.000 €), nicht gegen den Durchschnitt (310.000 €)');
ok(/Verkehrswert \(indikativ\) rund 360\.000 €/.test(e1.text) && /Wertpuffer ab dem ersten Tag/.test(e1.text) && /Durchschnitt der Gegend 3\.100 €\/m²/.test(e1.text), 'Text nennt Verkehrswert, Wertpuffer und den Durchschnitt daneben');
ok(e1.vergleich && e1.vergleich.kurz === '17 % unter dem Verkehrswert (indikativ)', 'Ergebnis trägt die Aussage (' + (e1.vergleich && e1.vergleich.kurz) + ')');
ok(e1.verdict === 'KAUFEN', 'Urteil unverändert (Score 78, Preis unter dem Durchschnitt): KAUFEN');
const e2 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 360000 }));
ok(e2.wert && e2.wert.basis === 'durchschnitt' && /Durchschnitt der Gegend liegt bei rund 360\.000 €/.test(e2.text), 'ohne Verkehrswert: Abstand zum Durchschnitt der Gegend');
ok(!/Wertpuffer ab dem ersten Tag/.test(e2.text) && !/Marktwert/.test(e2.text), 'ohne Verkehrswert: kein Wertpuffer und kein „Marktwert“ im Text');
const e3 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 250000 }));
ok(e3.verdict === 'VERHANDELN' && /über dem Durchschnitt der Gegend von 250\.000 €/.test(e3.text) && !/Marktwert/.test(e3.text), 'über dem Durchschnitt: VERHANDELN mit „über dem Durchschnitt der Gegend“ (Urteil wie vorher)');
const e4 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 250000, verkehrswert: 400000 }));
ok(e4.verdict === 'KAUFEN' && e4.wert && e4.wert.basis === 'verkehrswert', 'marktvergleich-2: Urteil gegen den Verkehrswert (400.000 € über dem Kaufpreis): KAUFEN, obwohl über dem Durchschnitt (250.000 €), Wertpuffer gegen den Verkehrswert');

/* ── C ─────────────────────────────────────────────────────────────── */
console.log('C · Überschrift des Urteils (Quick-Check, Connector)');
const sc = { score: 74, label: 'Gut', sub: null };
const inputs = { kp: 690000, nkm: 4486, objektart: 'MFH', lageklasse: 'B', zins: 4.28, tilg: 1.5, san: 0, wfl: 400 };
const k = { bmr: 7.8, nmr: 5.6, ekr: 9, cfMon: 823, dscr: 1.31, ltvPct: 80, bwkPctOfNkm: 20, darlehen: 552000 };
const lauf = (QAx, o) => QAx.urteil(QAx.urteilDaten(sc, inputs, k, Object.assign({ mwGrund: null, zielBmr: 5, kpCf0: null }, o)), []);
const c1 = lauf(QA, { mw: 925000, mwStelle: 'high' });
ok(/25 % unter dem Durchschnitt der Gegend \(oberes Ende der Spanne\)$/.test(c1.ueberschrift), 'ohne Verkehrswert: „25 % unter dem Durchschnitt der Gegend (oberes Ende der Spanne)“ (' + c1.ueberschrift + ')');
ok(!/Marktwert/.test(c1.ueberschrift + ' ' + c1.rat), 'ohne Verkehrswert: kein „Marktwert“ in Überschrift und Rat');
const c2 = lauf(QA, { mw: 700000, vw: 900000 });
ok(/23 % unter dem Verkehrswert \(indikativ\)$/.test(c2.ueberschrift), 'mit Verkehrswert 900.000 €: „23 % unter dem Verkehrswert (indikativ)“ (' + c2.ueberschrift + ')');
ok(/Durchschnitt der Gegend 1\.750 €\/m²/.test(c2.rat), 'Durchschnitt der Gegend klein daneben, je m² aus Wohnfläche (700.000 € / 400 m²)');
ok(c2.vergleich && c2.vergleich.basis === 'verkehrswert', 'urteil() gibt die Aussage mit (vergleich)');
const c3 = lauf(QA, { mw: 700000 });
ok(!/unter dem/.test(c3.ueberschrift), 'Abstand unter 10 %: keine Angabe in der Überschrift (wie vorher)');
ok(sauber(c1.ueberschrift) && sauber(c2.ueberschrift), 'Überschriften ohne Gedankenstrich und Semikolon');

/* ── D ─────────────────────────────────────────────────────────────── */
console.log('D · Backend');
const fe = lies(path.join(JS, 'qc-heuristik.js')), be = lies(path.join(WURZEL, 'backend/src/generated/rechenkerne/qc-heuristik.js'));
ok(fe === be, 'gespiegelter Kern qc-heuristik.js gleich dem Frontend');
let OR = null;
try { const w = console.warn; console.warn = () => {}; OR = require(path.join(WURZEL, 'backend/src/services/objektRechnung.js')); console.warn = w; } catch (e) { ok(false, 'objektRechnung.js ladbar (' + e.message + ')'); }
if (OR) {
  const erg = () => ({ vorhanden: {}, vom_nutzer: { d1z: 4, d1t: 2 }, vorschlag: {}, fehlt: [] });
  const objekt = { kp: '300000', nkm: '1500', wfl: '100', hg_nul: '150' };
  const rA = OR.rechnen(Object.assign({}, objekt, { _wert_anker: { wert: 380000, art: 'ertragswert' } }), { erg: erg() });
  ok(rA.verkehrswert && rA.verkehrswert.wert === 380000 && rA.verkehrswert.art === 'indikativ', 'Anker Stufe 3 (Ertragswert): Verkehrswert 380.000 €, indikativ');
  const bA = OR.bewerten(rA, 75, { marktBasis: 310000 });
  const hA = bA.H && bA.H.empfehlung;
  ok(hA && hA.wert && hA.wert.basis === 'verkehrswert' && /Verkehrswert \(indikativ\) rund 380\.000 €/.test(hA.text), 'bewerten(): Wertpuffer gegen den Verkehrswert (' + (hA && hA.vergleich && hA.vergleich.kurz) + ')');
  const rB = OR.rechnen(Object.assign({}, objekt, { _wert_anker: { wert: 380000, art: 'mpi_mit' } }), { erg: erg() });
  ok(rB.verkehrswert === null, 'Anker Marktpreisindikation: kein Verkehrswert');
  const hB = OR.bewerten(rB, 75, { marktBasis: 380000 }).H.empfehlung;
  ok(hB && hB.wert && hB.wert.basis === 'durchschnitt' && !/Marktwert/.test(hB.text), 'ohne Verkehrswert: Durchschnitt der Gegend, kein „Marktwert“');
  const rC = OR.rechnen(Object.assign({}, objekt, { svwert: '400.000', svw_herkunft: 'gutachten' }), { erg: erg() });
  ok(rC.verkehrswert && rC.verkehrswert.art === 'gutachten' && rC.verkehrswert.wert === 400000, 'Wertangabe Gutachten: Verkehrswert laut Gutachten');
  const rD = OR.rechnen(Object.assign({}, objekt, { svwert: '400.000', svw_herkunft: 'eigene' }), { erg: erg() });
  ok(rD.verkehrswert === null, 'eigene Schätzung: kein Verkehrswert');
}
const mcp = lies(path.join(WURZEL, 'backend/src/services/mcp/quickcheck.js'));
ok(/kaufpreis_zum_durchschnitt:/.test(mcp) && /vergleichAussage\(kp, \{ durchschnitt:/.test(mcp), 'Connector-Quick-Check nennt den Abstand zum Durchschnitt der Gegend');
const ai = lies(path.join(WURZEL, 'backend/src/routes/ai.js'));
ok(!/Kaufpreis UNTER Marktwert|realistischer Marktwert/.test(ai) && /UNTER dem Durchschnitt der Gegend/.test(ai), 'KI-Analyse des Quick-Checks: Durchschnitt der Gegend statt Marktwert');

/* ── E ─────────────────────────────────────────────────────────────── */
console.log('E · Haupt-App');
const calc = lies(path.join(JS, 'calc.js'));
const zeile = (calc.match(/State\.verkehrswert_vergleich = [\s\S]*?;\n/) || [''])[0];
ok(!!zeile && /_svwBelastbar/.test(zeile) && /ertragswert\|sachwert\|vergleichswert/.test(zeile) && !/mpi/.test(zeile), 'calc.js: Verkehrswert aus Gutachten/Bank oder gerechnetem Verfahren, nie Marktpreisindikation');
const pa = lies(path.join(JS, 'pilot-analyse-v4.js'));
ok(/State\.verkehrswert_vergleich/.test(pa) && /vergleichAussage\(kp,/.test(pa) && /dem Durchschnitt der Gegend'/.test(pa), 'pilot-analyse-v4.js: Kachel am Verkehrswert, Rückfall „Durchschnitt der Gegend“');
const idx = lies(path.join(WURZEL, 'frontend/index.html'));
ok(/js\/qc-heuristik\.js\?v=(marktvergleich-\d|v\d+[a-z]?)/.test(idx) && /js\/calc\.js\?v=(marktvergleich-1|v\d+[a-z]?)/.test(idx) && /js\/pilot-analyse-v4\.js\?v=marktvergleich-1/.test(idx), 'Buster in index.html gezogen');

/* ── G · Gegenprobe ────────────────────────────────────────────────── */
console.log('G · Gegenprobe (Stand vor marktvergleich-1)');
let altH = null, altA = null;
try {
  if (arg('alt')) altH = lies(arg('alt'));
  else altH = execSync('git show 70362c802:frontend/js/qc-heuristik.js', { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  altA = execSync('git show 70362c802:frontend/js/qc-auswertung.js', { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch (e) { altH = null; }
if (altH && altA) {
  const KA = kerne(altH, altA);
  const g1 = lauf(KA.QcAuswertung, { mw: 925000, mwStelle: 'high' });
  ok(/unter Marktwert/.test(g1.ueberschrift), 'alter Stand sagt „unter Marktwert“ gegen den Durchschnitt, C wäre rot (' + g1.ueberschrift + ')');
  const g2 = lauf(KA.QcAuswertung, { mw: 700000, vw: 900000 });
  ok(!/Verkehrswert/.test(g2.ueberschrift), 'alter Stand kennt keinen Verkehrswert, C wäre rot');
} else ok(false, 'Gegenprobe: alter Stand nicht lesbar (git show)');

/* ── U · marktvergleich-2: Urteil gegen den Verkehrswert ───────────────── */
console.log('U · Urteil (über Markt, also verhandeln) gegen den Verkehrswert');
const nackt = (t) => String(t || '').replace(/<\/?strong>/g, '');
const u1 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 250000, verkehrswert: 400000 }));
ok(u1.verdict === 'KAUFEN' && u1.urteil_basis === 'verkehrswert' && /Der Preis liegt auch nicht über dem Verkehrswert \(indikativ\)\./.test(u1.text) && !/über dem Durchschnitt der Gegend/.test(u1.text),
  'Verkehrswert 400.000 € über Kaufpreis 300.000 €, Durchschnitt 250.000 € darunter: KAUFEN, „nicht über dem Verkehrswert (indikativ)“');
const u2 = Q.empfehlung(Object.assign({}, basisD, { marktwert: 360000, verkehrswert: 270000 }));
ok(u2.verdict === 'VERHANDELN' && u2.urteil_basis === 'verkehrswert', 'Verkehrswert 270.000 € unter Kaufpreis 300.000 €, Durchschnitt 360.000 € darüber: VERHANDELN (' + u2.verdict + ')');
ok(/300\.000 € liegen 11 % über dem Verkehrswert \(indikativ\) von 270\.000 €/.test(nackt(u2.text)) && !/Durchschnitt der Gegend von/.test(u2.text),
  'Wortlaut „liegen 11 % über dem Verkehrswert (indikativ) von 270.000 €“, Prozent auf den Verkehrswert (' + (nackt(u2.text).match(/liegen [^.]*\.[^.]*\./) || [''])[0] + ')');
ok(u2.ziel_kp === 270000 && /auf 270\.000 € oder darunter verhandeln/.test(nackt(u2.text)), 'Zielpreis höchstens der Verkehrswert (auf 1.000 € abgerundet): ' + u2.ziel_kp);
const u3 = Q.empfehlung(Object.assign({}, basisD, { verkehrswert: 280000, verkehrswert_art: 'gutachten' }));
ok(u3.verdict === 'VERHANDELN' && /über dem Verkehrswert laut Gutachten von 280\.000 €/.test(nackt(u3.text)), 'Gutachten 280.000 €, ohne Durchschnitt: VERHANDELN „über dem Verkehrswert laut Gutachten“');
const u3b = Q.empfehlung(Object.assign({}, basisD, { verkehrswert: 320000, verkehrswert_art: 'bank' }));
ok(u3b.verdict === 'KAUFEN' && /nicht über dem Verkehrswert laut Bankbewertung/.test(u3b.text), 'Bank 320.000 € über dem Kaufpreis: KAUFEN „nicht über dem Verkehrswert laut Bankbewertung“');
const u4 = Q.empfehlung(Object.assign({}, basisD, { score: 60, marktwert: 360000, verkehrswert: 270000 }));
ok(u4.verdict === 'VERHANDELN' && u4.ziel_kp <= 270000, 'Solide (60), Verkehrswert unter dem Kaufpreis: VERHANDELN, Zielpreis ' + u4.ziel_kp + ' höchstens Verkehrswert');
const u5 = Q.empfehlung(Object.assign({}, basisD, { score: 60, marktwert: 250000, verkehrswert: 400000, nkm: 2500, cfMon: 300 }));
ok(u5.verdict === 'VERHANDELN' && u5.ziel_kp === 250000, 'Solide (60): der Durchschnitt bleibt Obergrenze des Zielpreises (zielKaufpreis unverändert), nur das Urteil „über Markt“ wechselt die Basis (' + u5.verdict + ', ' + u5.ziel_kp + ')');
const finD = Object.assign({}, basisD, { score: 30, cfMon: -200, nkm: 1500, bmr: 6, zielBmr: 5, lageklasse: 'B', annuitaetPct: 6 });
const u6a = Q.empfehlung(Object.assign({}, finD, { marktwert: 250000, verkehrswert: 400000 }));
ok(u6a.finanzierung && u6a.verdict === 'PRUEFEN' && /der Preis liegt nicht über dem Verkehrswert \(indikativ\)/.test(u6a.text), 'Finanzierung: Verkehrswert über dem Kaufpreis, Durchschnitt darunter: PRUEFEN „nicht über dem Verkehrswert (indikativ)“ (' + u6a.verdict + ')');
const u6b = Q.empfehlung(Object.assign({}, finD, { marktwert: 360000, verkehrswert: 270000 }));
ok(!u6b.finanzierung, 'Finanzierung: Verkehrswert unter dem Kaufpreis, kein „Objekt passt“ (Preis über dem Verkehrswert)');
/* v7160 · Urteil und Stufe widersprechen sich nie: im Finanzierungsfall kein „passt“, Ton aus der Stufe */
ok(!/passt/i.test(u6a.text) && /^Lage und Preis stimmen/.test(u6a.text) && u6a.farbklasse === 'qc-rec-red', 'v7160 Kern: Score 30 im Finanzierungsfall ohne „passt“, Farbe rot');
const u6c = Q.empfehlung(Object.assign({}, finD, { score: 40, marktwert: 250000, verkehrswert: 400000 }));
ok(u6c.finanzierung && u6c.farbklasse === 'qc-rec-gold', 'v7160 Kern: Score 40 (Schwach) im Finanzierungsfall gold');
if (QA && QA.urteil) {
  const uk = QA.urteil(Object.assign({}, finD, { marktwert: 250000, verkehrswert: 400000 }), []);
  ok(uk.ton === 'bad' && !/passt/i.test(uk.ueberschrift) && /^Finanzierung trägt nicht/.test(uk.ueberschrift), 'v7160 Urteil Score 30: Ton rot, Kopf „' + uk.ueberschrift + '“ ohne „passt“');
  const us = QA.urteil(Object.assign({}, finD, { score: 40, marktwert: 250000, verkehrswert: 400000 }), []);
  ok(us.ton === 'warn' && /^Finanzierung trägt nicht/.test(us.ueberschrift), 'v7160 Urteil Score 40: Ton gelb');
  /* Gegenprobe: der Stand vor v7160 hätte „Objekt passt“ neben Score 30 gezeigt */
  let altA = null; try { altA = kerne(execSync('git show 7700a6164:frontend/js/qc-heuristik.js', { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), execSync('git show 7700a6164:frontend/js/qc-auswertung.js', { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { altA = null; }
  const ua = altA && altA.QcAuswertung ? altA.QcAuswertung.urteil(Object.assign({}, finD, { marktwert: 250000, verkehrswert: 400000 }), []) : null;
  ok(ua && /Objekt passt/.test(ua.ueberschrift) && ua.ton === 'warn', 'Gegenprobe v7160: der alte Stand zeigt „' + (ua && ua.ueberschrift) + '“ neben Score 30, die neuen Punkte wären rot');
} else ok(false, 'v7160: QcAuswertung.urteil nicht geladen');
/* Ohne Verkehrswert: Zahl für Zahl wie vor marktvergleich-2 */
/* v7160 · gewollte Änderung im Finanzierungsfall (Marcel 09.12.2026): „Lage und Preis stimmen“ statt „Das Objekt passt“, Farbe rot unter 35.
   Sonst bleibt alles Zahl für Zahl gleich, deshalb wird der alte Stand nur um genau diese zwei Stellen umgeschrieben. */
const v7160 = (e, sc) => { if (!e || !e.finanzierung) return e; const c = Object.assign({}, e); c.text = String(c.text).replace('Das Objekt passt: ', 'Lage und Preis stimmen: '); if (sc < 35) c.farbklasse = 'qc-rec-red'; return c; };
let altK = null;
try { altK = kerne(execSync('git show 4d0a9baac:frontend/js/qc-heuristik.js', { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), lies(path.join(JS, 'qc-auswertung.js'))); } catch (e) { altK = null; }
if (altK) {
  let n = 0, abw = 0, beispiel = '';
  const ohne = (e) => { const c = Object.assign({}, e); delete c.urteil_basis; return JSON.stringify(c); };
  for (const score of [20, 38, 45, 55, 65, 72, 80, 92]) for (const kp of [150000, 300000, 600000]) for (const mwF of [null, 0.8, 0.95, 1.05, 1.3])
    for (const cf of [-250, 0, 180]) for (const lk of [null, 'B']) for (const best of [false, true]) {
      const d = { score, kp, nkm: kp * 0.055 / 12, bmr: 5.5, nmr: 4, cfMon: cf, dscr: 1.15, ltv: 85, ekr: 6, bewirtPctNkm: 22, zielBmr: lk ? 5 : null, lageklasse: lk,
        objektart: 'ETW', marktwert: mwF == null ? null : kp * mwF, annuitaetPct: 5.5, bestand: best, durchschnitt_qm: 2500 };
      n++;
      const a = ohne(Q.empfehlung(Object.assign({}, d))), b = JSON.stringify(v7160(altK.QcHeuristik.empfehlung(Object.assign({}, d)), score));
      if (a !== b) { abw++; if (!beispiel) beispiel = JSON.stringify(d); }
    }
  ok(abw === 0, 'ohne Verkehrswert: ' + n + ' Fälle Zahl für Zahl gleich dem Stand vor marktvergleich-2 (Urteil, Text, Zielpreis, Wertpuffer, Lage, Finanzierung)' + (abw ? ', ' + abw + ' abweichend, z. B. ' + beispiel : ''));
  const g = altK.QcHeuristik.empfehlung(Object.assign({}, basisD, { marktwert: 360000, verkehrswert: 270000 }));
  ok(g.verdict === 'KAUFEN', 'Gegenprobe: der alte Kern sagt mit Verkehrswert 270.000 € unter Kaufpreis 300.000 € weiter KAUFEN, U wäre rot (' + g.verdict + ')');
} else ok(false, 'Stand vor marktvergleich-2 nicht lesbar (git show 4d0a9baac)');
/* Score unberührt: dealscore2/dealscore lesen weder den Urteil-Verkehrswert noch die Empfehlung */
const ds2 = lies(path.join(JS, 'dealscore2.js')), dsc = lies(path.join(JS, 'dealscore.js'));
ok(!/verkehrswert_vergleich|vergleichAussage|urteil_basis/.test(ds2 + dsc), 'Score-Kerne (dealscore.js, dealscore2.js) lesen den Urteil-Verkehrswert nicht: Score und Teilnoten unverändert');
if (OR) {
  const faelle = [{ _wert_anker: { wert: 380000, art: 'ertragswert' } }, { _wert_anker: { wert: 380000, art: 'mpi_mit' } }, { _wert_anker: { wert: 380000, art: 'aufteiler' } },
    { svwert: '400.000', svw_herkunft: 'gutachten' }, { svwert: '400.000', svw_herkunft: 'eigene' }, { svwert: '400.000', svw_herkunft: 'indikation', _wert_anker: { wert: 390000, art: 'sachwert' } },
    { bankval: '410000' }, {}];
  const ergV = () => ({ vorhanden: {}, vom_nutzer: { d1z: 4, d1t: 2 }, vorschlag: {}, fehlt: [] });
  const gleich = faelle.every((f) => { const o = Object.assign({ kp: '300000', nkm: '1500', wfl: '100', hg_nul: '150' }, f);
    return JSON.stringify(OR.verkehrswertAus(o)) === JSON.stringify(OR.rechnen(o, { erg: ergV() }).verkehrswert); });
  ok(typeof OR.verkehrswertAus === 'function' && gleich, 'objektRechnung.verkehrswertAus == rechnen().verkehrswert (' + faelle.length + ' Fälle: Stufe 3, MPI, Aufteiler, Gutachten, eigene, Indikation, Bank, leer)');
  const rU = OR.rechnen({ kp: '300000', nkm: '1500', wfl: '100', hg_nul: '150', _wert_anker: { wert: 270000, art: 'ertragswert' } }, { erg: ergV() });
  const hU = OR.bewerten(rU, 78, { marktBasis: 360000 }).H.empfehlung;
  ok(hU && hU.verdict === 'VERHANDELN' && /über dem Verkehrswert \(indikativ\) von/.test(hU.text), 'Telegram/Flow (objektRechnung.bewerten): Anker 270.000 € unter Kaufpreis, VERHANDELN gegen den Verkehrswert');
}
/* Connector: quickcheck_auswertung mit objekt_id, Abhängigkeiten ersetzt (keine DB, kein Netz) */
{
  const Module = require('module');
  const POOL = { query: async () => ({ rowCount: 0, rows: [] }) };
  const origLoad = Module._load;
  Module._load = function (req) { if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || (req.startsWith('.') && /[\\/]pool$/.test(req))) return POOL; return origLoad.apply(this, arguments); };
  let QCM = null;
  try { const w = console.warn; console.warn = () => {}; QCM = require(path.join(WURZEL, 'backend/src/services/mcp/quickcheck.js')); console.warn = w; } catch (e) { ok(false, 'Connector quickcheck.js ladbar (' + e.message + ')'); }
  if (QCM) {
    const OID = '11111111-2222-4333-8444-555555555555';
    let vwStub = { gefunden: true, objektnummer: '2026-043', vw: { wert: 120000, art: 'indikativ' } };
    QCM._setzeDeps({ profil: async () => ({ investment: {}, lage: { klassen: { B: { ziel_bmr: 5 } } }, ds: {}, schwellen: {} }), bauzins: async () => null, ags: async () => null,
      mietspiegel: async () => null, faktorOhne: async () => null, objektVerkehrswert: async (uid, id) => (id === OID ? vwStub : { gefunden: false }) });
    const ctx = { userId: 'u1' };
    const args = { kaufpreis: 150000, nettokaltmiete_monat: 1000, wohnflaeche: 70, plz: '33602', ort: 'Bielefeld', objektart: 'ETW', zustand: 'keine_angabe',
      hausgeld_monat: 200, nicht_umlagefaehig_prozent: 30, zins: 3.5, tilgung: 2, eigenkapital: 40000 };
    const q0 = await QCM.quickcheck_auswertung(ctx, Object.assign({}, args));
    const qv = await QCM.quickcheck_auswertung(ctx, Object.assign({}, args, { objekt_id: OID }));
    vwStub = { gefunden: true, objektnummer: '2026-043', vw: { wert: 200000, art: 'gutachten' } };
    const qk = await QCM.quickcheck_auswertung(ctx, Object.assign({}, args, { objekt_id: OID }));
    vwStub = { gefunden: true, objektnummer: '2026-043', vw: null };
    const qn = await QCM.quickcheck_auswertung(ctx, Object.assign({}, args, { objekt_id: OID }));
    const s0 = q0.ersteinschaetzung || {}, sv = qv.ersteinschaetzung || {}, sk = qk.ersteinschaetzung || {}, sn = qn.ersteinschaetzung || {};
    ok(q0.ok && s0.score >= 70 && s0.urteil === 'KAUFEN' && !q0.verkehrswert_objekt, 'Connector ohne objekt_id: Score ' + s0.score + ', ' + s0.urteil + ', kein verkehrswert_objekt' + (q0.ok ? '' : ' (' + q0.hinweis + ')'));
    ok(qv.ok && sv.score === s0.score && sv.urteil === 'VERHANDELN' && qv.verkehrswert_objekt && qv.verkehrswert_objekt.urteil_gegen === 'verkehrswert'
      && /Verkehrswert \(indikativ\) 120\.000 €, der Kaufpreis liegt 25 % darüber\./.test(qv.verkehrswert_objekt.kaufpreis_zum_verkehrswert || ''),
      'Connector mit objekt_id, Verkehrswert 120.000 € unter Kaufpreis: ' + sv.urteil + ', Score gleich (' + sv.score + '), Satz „' + (qv.verkehrswert_objekt && qv.verkehrswert_objekt.kaufpreis_zum_verkehrswert) + '“');
    ok(qv.ok && qv.annahmen.some((t) => /Verkehrswert \(indikativ, DealPilot-Bewertung\) 120\.000 € aus dem gespeicherten Objekt 2026-043/.test(t)) && qv.eingaben.objekt_id === OID && !(qv.eigene || []).includes('objekt_id'),
      'Annahme nennt den Verkehrswert aus dem Objekt, eingaben trägt objekt_id für das Neurechnen');
    ok(qk.ok && sk.urteil === 'KAUFEN' && qk.verkehrswert_objekt.art === 'gutachten' && /nicht über dem Verkehrswert laut Gutachten/.test(sk.begruendung || ''), 'Connector, Gutachten 200.000 € über dem Kaufpreis: KAUFEN „nicht über dem Verkehrswert laut Gutachten“');
    ok(qn.ok && sn.urteil === s0.urteil && sn.begruendung === s0.begruendung && qn.verkehrswert_objekt.wert === null && qn.annahmen.some((t) => /kein Verkehrswert gespeichert/.test(t)),
      'Connector, Objekt ohne Verkehrswert: Urteil und Text wie ohne objekt_id, die Annahme sagt es');
    ok(!!QCM.WERKZEUG.parameter.properties.objekt_id && !!QCM.WERKZEUG.ausgabe.properties.verkehrswert_objekt, 'Werkzeug-Schema: Parameter objekt_id und Ausgabe verkehrswert_objekt');
    QCM._setzeDeps(null);
  }
  Module._load = origLoad;
}

console.log('\n' + gruen + ' grün, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
