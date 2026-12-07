#!/usr/bin/env node
/* tools/objekt-einordnung-pruefen.mjs — v6100 · Entscheidungen E1 bis E5 (Marcel 04.12.2026 „alle so umsetzen“)
 *
 * Prüft an den ECHTEN Dateien, ohne Datenbank und Netz:
 *   A  E1 Kern qc-heuristik.js: Bestand = „HALTEN UND OPTIMIEREN“, kein Zielkaufpreis, Ankauf unverändert (Am Markt 9: NICHT KAUFEN 126.000 €)
 *   B  E1 Kern dealscore2.js _zweiScores: Bestand = „Halten und optimieren“, Scores gleich, Ankauf unverändert
 *   C  E1 flowBerechnung.ergebnisBauen: Bestand ohne Zielpreis und ohne „Kaufpreis erfuellt alle Grenzen“, Ankauf mit Zielpreis
 *   D  E2 Lage-Stufen des Backends = dealpilot-mb.js (echte Funktionen aus der Datei) über ein dichtes Raster, Abgleich mit „≠“
 *   E  E3 Name der EK-Rendite im Score folgt dem verwendeten Wert, Definitionen im Connector
 *   F  E5 Steuer: Gesellschaft mit Verlust, privat, unbekannter Halter, Kundentext ohne „–“ und „;“
 *   G  Gegenproben: ohne Bestand-Parameter kommt das Kaufurteil zurück
 * Aufruf: node tools/objekt-einordnung-pruefen.mjs   RC=0 sauber
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import Module, { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(import.meta.url);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') {
    return { query: async () => { throw new Error('Pruefer: keine Datenbank'); }, pool: {}, transaction: async () => { throw new Error('Pruefer: keine Datenbank'); } };
  }
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
const _warn = console.warn; console.warn = () => {};
const rk = require_(path.join(ROOT, 'backend/src/services/rechenkerne.js'));
const flow = require_(path.join(ROOT, 'backend/src/services/flowBerechnung.js'));
const vorgaben = require_(path.join(ROOT, 'backend/src/services/botVorgabenService.js'));
const E = require_(path.join(ROOT, 'backend/src/services/objektEinordnung.js'));
console.warn = _warn;

let gruen = 0, rot = 0;
function ok(b, t) { if (b) { gruen++; console.log('  ok  ' + t); } else { rot++; console.log('  ROT ' + t); } }
const sauber = (s) => !/[–;]/.test(String(s || ''));

/* ── A · qc-heuristik.js ─────────────────────────────────────────────── */
console.log('A · Kern qc-heuristik.js');
const amMarkt9 = { score: 72, kp: 132000, nkm: 740, bmr: 6.73, nmr: 4, cfMon: 90, dscr: 1.1, ltv: 90, ekr: 6.67, zielBmr: 7, lageklasse: 'C' };
const ank = rk.heuristik(amMarkt9).empfehlung;
ok(ank.verdict === 'NICHT KAUFEN' && ank.ziel_kp === 126000, 'Ankauf unverändert: Am Markt 9 NICHT KAUFEN mit Zielpreis 126.000 € (' + ank.verdict + ', ' + ank.ziel_kp + ')');
const hebel = ['Miete: Erhöhung bis zur zulässigen Miete, rund 93 € mehr im Monat', 'Finanzierung: Zinsbindung endet am 01.05.2033'];
const best = rk.heuristik(Object.assign({}, amMarkt9, { bestand: true, hebel })).empfehlung;
ok(best.verdict === 'HALTEN UND OPTIMIEREN' && best.ziel_kp === null && best.bestand === true, 'Bestand: HALTEN UND OPTIMIEREN, kein Zielkaufpreis');
ok(hebel.every((h) => best.text.indexOf(h) >= 0) && !/kaufen|verhandel|\d{2,3}\.\d{3} €/i.test(best.text.replace(/rund \d+ €/g, '')), 'Bestand: Text nennt die Hebel, kein Kaufwort, kein Zielpreis');
ok(sauber(best.text), 'Bestand: Kundentext ohne Gedankenstrich und Semikolon');
const best0 = rk.heuristik(Object.assign({}, amMarkt9, { bestand: true })).empfehlung;
ok(best0.verdict === 'HALTEN UND OPTIMIEREN' && best0.hebel.length === 3 && best0.hebel_aus_daten === false, 'Bestand ohne Hebel aus Daten: drei allgemeine Hebel (Miete, Anschlussfinanzierung, Kosten)');
ok(rk.heuristik(Object.assign({}, amMarkt9, { bestand: 'true' })).empfehlung.verdict === 'NICHT KAUFEN', 'Gegenprobe: nur bestand === true schaltet um');

/* ── B · dealscore2.js _zweiScores ───────────────────────────────────── */
console.log('B · Kern dealscore2.js');
const fall = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/flow-berechnen-faelle.json'), 'utf8'));
const ctx = vm.createContext(rk._fensterStub()); ctx.global = ctx;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'backend/src/generated/rechenkerne/_pruefsummen.json'), 'utf8'));
for (const datei of manifest.reihenfolge) {
  const p = path.join(ROOT, 'frontend', 'js', datei);
  if (!fs.existsSync(p)) continue;
  try { new vm.Script(fs.readFileSync(p, 'utf8'), { filename: datei }).runInContext(ctx); } catch (e) { /* fremde Kerne im Umbau */ }
}
const DS2 = ctx.DealScore2;
const deal = { bruttorendite: 6.7, nettorendite: 4.1, cashflowMonatlich: 90, cashOnCash: 9, _cocStufe: 'k2', dscr: 1.25, ltv: 90, zinsSatz: 3.6, tilgung: 2,
  eigenkapitalQuote: 12, leerstand: 0, makrolage: 'gut', mikrolage: 'gut', bevoelkerung: 'stark_wachsend', nachfrage: 'stark', kaufpreis: 132000, darlehen: 120000, marktwert: 150000 };
const rA = DS2.compute(Object.assign({}, deal)), rB = DS2.compute(Object.assign({}, deal, { bestand: true }));
ok(rB.gesamt && rB.gesamt.empfehlung.text === 'Halten und optimieren' && rB.gesamt.empfehlung.art === 'bestand', 'Bestand: Empfehlung „Halten und optimieren“ (art bestand)');
ok(rA.gesamt && rA.gesamt.empfehlung.text !== 'Halten und optimieren', 'Ankauf unverändert: ' + (rA.gesamt ? rA.gesamt.empfehlung.text : '?'));
ok(rA.score === rB.score && rA.gesamt.score === rB.gesamt.score && rA.investment.score === rB.investment.score && rA.finanzierung.score === rB.finanzierung.score,
  'Score-Zahlen gleich mit und ohne Bestand (' + rA.score + '/' + rA.gesamt.score + ')');
const gesp = fs.readFileSync(path.join(ROOT, 'backend/src/generated/rechenkerne/dealscore2.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'frontend/js/dealscore2.js'), 'utf8')
  && fs.readFileSync(path.join(ROOT, 'backend/src/generated/rechenkerne/qc-heuristik.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'frontend/js/qc-heuristik.js'), 'utf8');
ok(gesp, 'dealscore2.js und qc-heuristik.js sind ins Backend gespiegelt');

/* ── C · flowBerechnung.ergebnisBauen ────────────────────────────────── */
console.log('C · flowBerechnung');
function ergOhneDb(d) {
  const vorhanden = {}, fehlt = [], vorschlag = {};
  const hat = (id) => d[id] != null && String(d[id]).trim() !== '';
  Object.keys(vorgaben.ERLAUBT).forEach((id) => { if (id === 'ek_quote') return; if (hat(id)) vorhanden[id] = d[id]; else fehlt.push(id); });
  [['notar_p', 1.5], ['gba_p', 0.5], ['gest_p', 6.5], ['makler_p', 3.57]].forEach(([id, w]) => { if (!hat(id)) { vorschlag[id] = { wert: w, herkunft: 'Richtwert' }; const i = fehlt.indexOf(id); if (i >= 0) fehlt.splice(i, 1); } });
  return { vorhanden, vom_nutzer: {}, vorschlag, fehlt, hat_vorgaben: false, beschriftung: {} };
}
const profil = flow.profilAus(null, null, []);
let gefunden = 0, cOk = 0, cAnk = 0;
for (const k of Object.keys(fall.faelle)) {
  const d0 = fall.faelle[k].d;
  const a = flow.ergebnisBauen(Object.assign({}, d0, { _deal_won: false }), ergOhneDb(d0), profil, {});
  if (!a.ok || a.ergebnis.quickcheck.score == null) continue;
  gefunden++;
  const b = flow.ergebnisBauen(Object.assign({}, d0, { _deal_won: true, _deal_lost: false }), ergOhneDb(d0), profil, {});
  const Q = b.ergebnis.quickcheck, QA = a.ergebnis.quickcheck;
  if (Q.bestand === true && Q.zielpreis === null && Q.noetige_preissenkung_pct === null && Q.empfehlung === 'HALTEN UND OPTIMIEREN'
    && !/erfuellt alle Grenzen/.test(Q.zielpreis_grund || '') && Array.isArray(Q.hebel) && Q.hebel.length && Q.score === QA.score) cOk++;
  if (QA.empfehlung !== 'HALTEN UND OPTIMIEREN' && QA.zielpreis != null && !QA.bestand) cAnk++;
}
ok(gefunden > 10 && cOk === gefunden, 'Bestand an ' + cOk + ' von ' + gefunden + ' Demo-Objekten: kein Zielpreis, kein „erfuellt alle Grenzen“, Hebel, Score gleich');
ok(cAnk === gefunden, 'Ankauf an ' + cAnk + ' von ' + gefunden + ' Demo-Objekten unverändert mit Zielpreis und Kaufurteil');
const verl = flow.ergebnisBauen(Object.assign({}, fall.faelle[Object.keys(fall.faelle)[0]].d, { _deal_won: true, _deal_lost: true }), ergOhneDb({}), profil, {});
ok(!verl.ok || !verl.ergebnis.quickcheck.bestand, 'Gegenprobe: gewonnen und verloren zählt nicht als Bestand');

/* ── D · Lage-Stufen gegen dealpilot-mb.js ───────────────────────────── */
console.log('D · Lageabgleich (E2)');
const mb = fs.readFileSync(path.join(ROOT, 'frontend/js/dealpilot-mb.js'), 'utf8');
const fnSrc = (n) => { const m = mb.match(new RegExp('function ' + n + '\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n  \\}|function ' + n + '\\([^)]*\\)\\s*\\{[^\\n]*\\}')); return m ? m[0] : null; };
const quelle = ['_stufeMakro', '_stufeMikro', '_wertStufe', '_bevStufe', '_nachfrageStufe'].map(fnSrc);
ok(quelle.every(Boolean), 'die fünf Stufenfunktionen in dealpilot-mb.js gefunden');
const F = {}; try { new vm.Script(quelle.join('\n') + '\nthis.F={makro:_stufeMakro,mikro:_stufeMikro,wert:_wertStufe,bev:_bevStufe,nachfrage:_nachfrageStufe};').runInContext(vm.createContext(F)); } catch (e) { /* unten rot */ }
let ab = 0, n = 0;
const raster = { makro: [0, 100, 0.5], mikro: [0, 100, 0.5], wert: [-2, 6, 0.05], bev: [-2, 2, 0.01], nachfrage: [0, 400, 1] };
for (const k of Object.keys(raster)) {
  const [v0, v1, s] = raster[k];
  for (let v = v0; v <= v1 + 1e-9; v += s) { const x = Math.round(v * 1000) / 1000; n++; if (!F.F || F.F[k](x) !== E.STUFE[k](x)) ab++; }
}
ok(n > 1000 && ab === 0, 'Stufen Backend = App an ' + n + ' Rasterpunkten (' + ab + ' Abweichungen)');
const dLage = { wfl: '118', ds2_bevoelkerung: 'stark_wachsend', mikrolage: 'gut', makrolage: 'durchschnittlich',
  _mb_state: JSON.stringify({ ts: Date.UTC(2026, 10, 30), fuer: { key: 'obj-1', wfl: 118 }, card: { bevRaw: -0.26, microRaw: 39, macroRaw: 50, bericht_datum: '30.11.2026' } }) };
const la = E.lageAbgleich(dLage, 'obj-1');
const z = (m) => la && la.zeilen.find((x) => x.merkmal === m);
ok(la && z('Bevölkerung').abweichung_bericht && z('Bevölkerung').zeichen === '≠' && z('Bevölkerung').bericht_stufe === 'leicht fallend' && /-0,26 %\/Jahr/.test(z('Bevölkerung').bericht_wert),
  'Am Markt 9: Bevölkerung „stark wachsend“ ≠ Bericht −0,26 %/Jahr (leicht fallend)');
ok(z('Mikrolage').abweichung_bericht && z('Mikrolage').bericht_wert === 'Score 39' && z('Makrolage').zeichen === '✓' && la.abweichungen === 2, 'Mikrolage „gut“ ≠ Score 39, Makrolage ✓, zwei Abweichungen');
ok(E.lageAbgleich(dLage, 'obj-2') === null, 'Gegenprobe: Karte eines anderen Objekts wird nicht gelesen');
ok(E.lageAbgleich({ wfl: '118' }, 'obj-1') === null, 'ohne Marktbericht kein Abgleich');
ok(sauber(la.hinweis), 'Hinweis ohne Gedankenstrich und Semikolon');

/* ── E · EK-Rendite (E3) ─────────────────────────────────────────────── */
console.log('E · EK-Rendite (E3)');
const nm = (st, r) => { const c = DS2.compute(Object.assign({}, deal, { _cocStufe: st, _cocReason: r })); return c.categories.rendite.breakdown.find((b) => b.key === 'cashOnCash').name; };
ok(nm('k2') === 'EK-Rendite nach Steuer' && nm('coc') === 'Cash-on-Cash vor Steuer' && nm('coc_ns') === 'Cash-on-Cash nach Steuer' && nm(undefined, 'vollfinanzierung_positiv') === 'EK-Rendite (ohne Eigenkapital)',
  'Name im Score folgt dem Wert: k2 / coc / coc_ns / Vollfinanzierung');
const rS = DS2.compute(Object.assign({}, deal, { _cocStufe: 'coc' })), rK = DS2.compute(Object.assign({}, deal, { _cocStufe: 'k2' }));
ok(rS.score === rK.score, 'nur die Bezeichnung ändert sich, der Score nicht');
const cats = { rendite: { breakdown: [{ key: 'cashOnCash', name: 'Cash-on-Cash vor Steuer', value: 6.67 }] } };
const ek = E.ekRenditeDefinitionen({ _ds2_categories: JSON.stringify(cats) }, { ekr: 6.666 });
ok(ek.ampel.wert_pct === 6.67 && /Cash-on-Cash vor Steuer/.test(ek.ampel.definition) && ek.score.name === 'Cash-on-Cash vor Steuer' && /vor Steuer/.test(ek.score.definition)
  && Object.keys(ek.app_kachel.stufen).length === 4, 'Connector: Ampel, Score und vier Stufen der Kachel je mit Definition');
const alt = E.ekRenditeDefinitionen({ _ds2_categories: { rendite: { breakdown: [{ key: 'cashOnCash', name: 'Cash-on-Cash', value: 6.67 }] } } }, null);
ok(/vor Steuer/.test(alt.score.definition), 'alter gespeicherter Name „Cash-on-Cash“ bekommt die Definition vor Steuer (Am Markt 9: 6,67 %)');
ok(Object.values(E.EK_DEFINITIONEN).every(sauber), 'Definitionen ohne Gedankenstrich und Semikolon');

/* ── F · Steuer (E5) ─────────────────────────────────────────────────── */
console.log('F · Steuer (E5)');
const mand = { list: [{ id: 'privat', name: 'Privat', rechtsform: 'privat' }, { id: 'm1', name: 'Muster Immobilien GmbH', rechtsform: 'gmbh', regime: { kst: 15.825 } }] };
const sG = E.steuerEinordnung({ halter: 'm1', halter_seit: '2026-01-01', _kpis_cf_vs: 1080, _kpis_cf_ns: 1080 }, mand);
ok(sG.steuerart === 'Gesellschaft (Körperschaftsteuer)' && sG.steuersatz_pct === 15.825 && sG.nach_gleich_vor && /nichts erstattet/.test(sG.erklaerung) && /vorgetragen/.test(sG.erklaerung),
  'GmbH mit Verlust: nach Steuer = vor Steuer, keine Erstattung, Verlustvortrag');
const sP = E.steuerEinordnung({ halter: 'privat', _kpis_cf_vs: 1000, _kpis_cf_ns: 1400, grenz: '42' }, mand);
ok(sP.steuerart === 'privat (Einkommensteuer)' && !sP.nach_gleich_vor && /persönliche/.test(sP.erklaerung), 'privat: Einkommensteuer, Verlust mindert die Steuer');
ok(E.steuerEinordnung({ halter: 'x9' }, mand).steuerart === 'unbekannt', 'unbekannter Halter: Steuerart unbekannt, nichts geraten');
ok(E.steuerEinordnung({ halter: 'm1' }, { wert: mand }).steuerart.indexOf('Gesellschaft') === 0, 'Mandanten auch in der Form { wert: { list } }');
ok([sG, sP].every((s) => sauber(s.erklaerung)), 'Erklärungen ohne Gedankenstrich und Semikolon');

/* ── G · Hebel aus gespeicherten Daten ───────────────────────────────── */
console.log('G · Hebel');
const H = E.bestandHebel({ d1: '120000', d1_bindj: '10', d1_auszahl: '2023-05-01',
  _potenzial: { zusammenfassung: { stand: '2026-11-03', stufen: { bestand: { kaltmiete_monat: 700 }, mieterhoehung: { kaltmiete_monat: 840 } } } } },
  { bwk: { da: true, nul: 612 } }, new Date(2026, 11, 4));
ok(H.length === 3 && /140 € mehr/.test(H[0]) && /03\.11\.2026/.test(H[0]) && /01\.05\.2033/.test(H[1]) && /612 €/.test(H[2]), 'Miete mit Stand, Zinsbindung, Kosten: ' + H.join(' | '));
ok(H.every(sauber), 'Hebel ohne Gedankenstrich und Semikolon');
/* v6450d · Auszahlung in der Form der App (MM.JJJJ, calc.js) und gespeichertes Ende als Rückfall (gemessen 2026-039) */
const heute6450 = new Date(2026, 11, 7);
const fin = (d) => (E.bestandHebel(Object.assign({ d1: '324000' }, d), null, heute6450).find((z) => /^Finanzierung/.test(z)) || '');
ok(/endet 01\/2035 \(noch 97 Monate\)/.test(fin({ d1_bindj: '10', d1_auszahl: '01.2025', kaufdat: '2024-12-23' })), 'Auszahlung 01.2025 + 10 Jahre: endet 01/2035 wie die App (' + fin({ d1_bindj: '10', d1_auszahl: '01.2025' }) + ')');
ok(/endet 01\/2035/.test(fin({ d1_bindj: '10', d1_auszahl: '2025-01' })), 'Auszahlung JJJJ-MM: monatsgenau');
ok(/endet am 15\.03\.2034/.test(fin({ d1_bindj: '10', d1_auszahl: '15.03.2024' })), 'Auszahlung TT.MM.JJJJ: tagesgenau');
ok(/endet 01\/2035/.test(fin({ d1_bindj: '10', d1_auszahl: 'Januar', _kpis_bindung_ende: '2035-01' })), 'Auszahlung unlesbar, gespeichertes Ende der App 2035-01 als Rückfall');
ok(/endet am 23\.12\.2034/.test(fin({ d1_bindj: '10', d1_auszahl: 'Januar', kaufdat: '2024-12-23' })), 'Auszahlung unlesbar, Kaufdatum lesbar: aus dem Kaufdatum');
ok(/endet 06\/2028/.test(fin({ _kpis_bindung_ende: '2028-06' })), 'ohne Bindungsjahre, aber mit gespeichertem Ende: das gespeicherte Ende');
ok(/eintragen/.test(fin({ d1_bindj: '10' })), 'Gegenprobe: ohne Beginn und ohne gespeichertes Ende weiter „eintragen“');
ok(/eintragen/.test(fin({ d1_bindj: '10', d1_auszahl: '13.2025', _kpis_bindung_ende: 'bald' })), 'Gegenprobe: Monat 13 und unlesbares gespeichertes Ende ergeben kein Datum');
ok(!E.bestandHebel({ d1_bindj: '10', d1_auszahl: '01.2025' }, null, heute6450).some((z) => /^Finanzierung/.test(z)), 'Gegenprobe: ohne Darlehen kein Finanzierungssatz');
ok(E.istBestand({ _deal_won: 'true' }) && !E.istBestand({ _deal_won: true, _deal_lost: true }) && !E.istBestand({}), 'Bestand = gewonnen und nicht verloren (wie Status der App)');

console.log('\n' + gruen + ' von ' + (gruen + rot) + ' Punkten grün' + (rot ? ', ' + rot + ' ROT' : ''));
process.exit(rot ? 1 : 0);
