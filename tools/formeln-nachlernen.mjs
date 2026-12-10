#!/usr/bin/env node
/* tools/formeln-nachlernen.mjs · 06.12.2026 — alle DealPilot-Formeln (Stufe N) nach einer Ernte neu lernen

   Marcel 06.12.2026: „Passen wir Formeln und Interpolationen immer wieder an?" — ja, mit diesem Werkzeug.
   Es laesst JEDE Ableitung in der richtigen Reihenfolge laufen, misst die neue Fassung mit derselben
   Kreuzvalidierung wie die alte (Leave-one-Land/-Ausschuss/-Tabelle/-Familie-out, Median und P90 bzw.
   P80/P95, je nach Werkzeug) und BEHAELT die neue Datei nur, wenn sie in JEDER Kennzahl gleich gut oder
   besser ist (Toleranz TOL, Rundungsrauschen). Sonst wird die alte Datei Byte fuer Byte zurueckgeschrieben.

   REIHENFOLGE
     1 lzs       tools/lzs-naeherung-ableiten.mjs        -> lib/lzs-naeherung.json        (LOLO Median/P90, LOAO Median)
     1b lzsrnd   tools/lzs-rnd-anpassung-ableiten.mjs     -> lib/data/lzs-rnd-anpassung.json (v7440, RND-Anpassung MFH:
                 LOAO am Vergleichswert der Kauffaelle, Median/Mittel je Richtung; die Datei sagt selbst, ob A oder B)
     2 uk        tools/uk-naeherung-ableiten.mjs         -> lib/uk-naeherung.json         (LOTO/LOLO Median/P95, genau 2,5)
     3 wgfz      tools/uk-wgfz-naeherung-ableiten.mjs    -> lib/uk-wgfz-naeherung.json    (LOTO/LOLO Median/P80)
     4 swf       tools/swf-naeherung-ableiten.mjs --trocken  NUR MESSUNG (Sachwertfaktor-Naeherung nicht verdrahtet,
                 Schwelle im Werkzeug; das Ergebnis steht in der Tabelle)
     5 miete     tools/mietspiegel-naeherung-ableiten.mjs -> lib/mietspiegel/naeherung.json (eigene Regel: schreibt nur,
                 wenn besser als der Zensus; hier zusaetzlich Raster-MAPE gegen die alte Datei)
     6 regional  tools/mietmodell-regional-ableiten.mjs  -> naeherung-regional.json  (erst regional ...)
     7 form      tools/mietmodell-form-ableiten.mjs      -> naeherung-form.json      (... dann Form, CLAUDE.md M7)
   Die Mietschritte brauchen die lokalen Raster gesperrter Mietspiegel (Dateien/Mietspiegel-Kalibrierung/raster,
   gitignored, M7). Fehlt der Ordner (z. B. in einem Worktree), werden sie UEBERSPRUNGEN statt mit weniger
   Staedten schlechter gelernt; MIETMODELL_KAL=<ordner> setzt ihn.

   VERGLEICH alt/neu: die gespeicherte Kreuzvalidierung der alten Datei (an den Daten ihres Stands) gegen die
   der neuen (an den heutigen Daten). Beide sind ausserhalb der Stichprobe gemessen. Eine Fassung, die nur mit
   mehr Daten schlechter aussieht, wird trotzdem nicht uebernommen - dann steht „behalten" in der Tabelle, und
   der Grund gehoert in den Bericht (Beispiel 26.11.2026: UK-Flaeche, Ursache fehlende Quelldateien).

   Aufruf:  node tools/formeln-nachlernen.mjs                 lernen, nur Verbesserungen schreiben
            node tools/formeln-nachlernen.mjs --trocken       alles messen, NICHTS behalten
            node tools/formeln-nachlernen.mjs --nur=lzs,uk    nur diese Schritte
   RC 0 immer, wenn jeder Schritt lief (auch „behalten"); RC 1, wenn ein Werkzeug abbrach.
   Danach: wertermittlung-pruefen, lzs-rnd-anpassung-pruefen, uk-flaeche-pruefen, uk-wgfz-pruefen, irw-pruefen, mietmodell-pruefen. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(WURZEL, 'marktbericht/backend/src/lib');
const MS = path.join(LIB, 'mietspiegel');
const ARG = new Set(process.argv.slice(2));
const TROCKEN = ARG.has('--trocken');
const NUR = (process.argv.find((a) => a.startsWith('--nur=')) || '').slice(6).split(',').filter(Boolean);
const TOL = 0.01;   /* 1 % relativ: Rundungsrauschen, kein echter Rueckschritt */
const KAL = process.env.MIETMODELL_KAL || path.join(WURZEL, 'Dateien/Mietspiegel-Kalibrierung/raster');

const lies = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
/* gleich = derselbe Inhalt ohne das Datum `stand` und ohne Zeilenenden (Windows-Arbeitskopie CRLF, Werkzeuge schreiben LF) */
const ohneStand = (b) => { try { const j = JSON.parse(String(b)); delete j.stand; return JSON.stringify(j); } catch (e) { return String(b).split('\r\n').join('\n'); } };
const gleich = (a, b) => !!a && !!b && ohneStand(a) === ohneStand(b);
const g = (o, p) => p.split('.').reduce((x, k) => (x == null ? null : x[k]), o);

/* Kennzahlen je Schritt: [Name, Pfad] - kleiner ist besser */
const regionalVariante = (j) => (j && j.mit_speicherverbot ? 's' : j && j.mit_gesperrten ? 'c' : 'b');
const formGewaehlt = (j) => (j && j.form && (j.guete_leave_one_out.varianten || []).find((v) => v.mitKlasse && v.beta === j.form.beta)) || null;
const SCHRITTE = [
  { id: 'lzs', werkzeug: 'lzs-naeherung-ableiten.mjs', ziel: path.join(LIB, 'lzs-naeherung.json'),
    mass: (j) => ({ 'LOLO Median PP': g(j, 'pruefung.lolo.median_pp'), 'LOLO P90 PP': g(j, 'pruefung.lolo.p90_pp'), 'LOAO Median PP': g(j, 'pruefung.loao.median_pp') }),
    info: (j) => (j ? (g(j, 'daten.saetze') || g(j, 'daten.n') || '') + ' Saetze' : '') },
  { id: 'lzsrnd', werkzeug: 'lzs-rnd-anpassung-ableiten.mjs', ziel: path.join(LIB, 'data/lzs-rnd-anpassung.json'),
    mass: (j) => ({ 'oben VW Median %': g(j, 'pruefung.oben.vergleichswert.angepasst_median_pct'), 'oben VW Mittel %': g(j, 'pruefung.oben.vergleichswert.angepasst_mittel_pct'),
      'unten VW Median %': g(j, 'pruefung.unten.vergleichswert.angepasst_median_pct') }),
    info: (j) => (j ? 's ' + j.steigung_pp_je_jahr + ' pp/J., ' + g(j, 'daten.saetze') + ' Saetze, Variante ' + j.variante : '') },
  { id: 'uk', werkzeug: 'uk-naeherung-ableiten.mjs', ziel: path.join(LIB, 'uk-naeherung.json'),
    mass: (j) => ({ 'LOTO Median %': g(j, 'alle.pruefung.loto.median_pct'), 'LOTO P80 %': g(j, 'alle.pruefung.loto.p80_pct'), 'LOTO P95 %': g(j, 'alle.pruefung.loto.p95_pct'), 'LOLO Median %': g(j, 'alle.pruefung.lolo.median_pct'), 'genau 2,5 Median %': g(j, 'pruefung_genau.bei_2_5.naeherung_median_pct') }),
    info: (j) => (j ? g(j, 'alle.tabellen') + ' Tabellen, b ' + g(j, 'alle.b') : '') },
  { id: 'wgfz', werkzeug: 'uk-wgfz-naeherung-ableiten.mjs', ziel: path.join(LIB, 'uk-wgfz-naeherung.json'),
    mass: (j) => ({ 'LOTO Median %': g(j, 'alle.pruefung.loto.median_pct'), 'LOTO P80 %': g(j, 'alle.pruefung.loto.p80_pct'), 'LOLO Median %': g(j, 'alle.pruefung.lolo.median_pct') }),
    info: (j) => (j ? g(j, 'alle.tabellen') + ' Kurven, b ' + g(j, 'alle.b') : '') },
  { id: 'swf', werkzeug: 'swf-naeherung-ableiten.mjs', nurMessung: true },
  { id: 'miete', werkzeug: 'mietspiegel-naeherung-ableiten.mjs', ziel: path.join(MS, 'naeherung.json'), miete: true,
    mass: (j) => ({ 'Raster MAPE %': g(j, 'guete.mape_pct'), 'Raster Median %': g(j, 'guete.median_pct'), 'Normwohnung MAPE %': g(j, 'guete_normwohnung.mape_pct') }),
    info: (j) => (j ? j.n_staedte + ' Staedte, Faktor ' + j.faktor : ''),
    /* naeherung.json traegt die Kalibrierstaedte: mehr Staedte = neue Stichprobe, das ist der Sinn */ },
  { id: 'regional', werkzeug: 'mietmodell-regional-ableiten.mjs', ziel: path.join(MS, 'naeherung-regional.json'), miete: true,
    mass: (j) => { const v = regionalVariante(j); return { ['Felder Median % (' + v + ')']: g(j, 'guete_leave_one_out.' + v + '.felder.median_pct'), ['Felder Mittel % (' + v + ')']: g(j, 'guete_leave_one_out.' + v + '.felder.mittel_pct'), 'Normwohnung Median %': g(j, 'guete_leave_one_out.' + v + '.normwohnung.median_pct') }; },
    info: (j) => (j ? g(j, 'guete_leave_one_out.a.staedte') + ' Staedte' : '') },
  { id: 'form', werkzeug: 'mietmodell-form-ableiten.mjs', ziel: path.join(MS, 'naeherung-form.json'), miete: true,
    mass: (j) => { const v = formGewaehlt(j); return { 'dicht Median %': v ? v.dicht.median_pct : null, 'dicht Mittel %': v ? v.dicht.mittel_pct : null, 'Standard Median %': v ? v.standard.median_pct : null }; },
    info: (j) => (j ? j.staedte + ' Staedte, beta ' + (j.form && j.form.beta) : '') },
];

function lauf(w, args = []) {
  const r = spawnSync(process.execPath, [path.join(WURZEL, 'tools', w), ...args], { cwd: WURZEL, encoding: 'utf8', maxBuffer: 64 << 20,
    env: { ...process.env, MIETMODELL_KAL: KAL } });
  return { rc: r.status, aus: (r.stdout || '') + (r.stderr || '') };
}
function vergleich(alt, neu) {
  const zeilen = []; let besser = 0, schlechter = 0;
  for (const k of Object.keys(neu)) {
    const a = alt[k], n = neu[k];
    if (n == null) { schlechter++; zeilen.push(k + ' fehlt'); continue; }
    if (a == null) { zeilen.push(k + ' neu ' + n); continue; }
    if (n > a * (1 + TOL) + 1e-9) schlechter++; else if (n < a * (1 - TOL) - 1e-9) besser++;
    zeilen.push(k + ' ' + a + ' -> ' + n);
  }
  return { zeilen, besser, schlechter };
}

const tabelle = []; let abbruch = false;
for (const s of SCHRITTE) {
  if (NUR.length && !NUR.includes(s.id)) continue;
  if (s.nurMessung) {
    const r = lauf(s.werkzeug, ['--trocken']);
    const z = r.aus.split(/\r?\n/);
    const basis = z.find((x) => /SWF = 1\)/.test(x)) || '', nae = z.find((x) => /^Naeherung Leave-one-Land-out/.test(x)) || '';
    const erg = z.find((x) => /^ERGEBNIS/.test(x)) || '';
    const reg = z.find((x) => x.startsWith('Regional (')) || '', ein = z.find((x) => x.startsWith('Laender mit Einsatzgemeinden')) || '';
    tabelle.push({ id: s.id, ergebnis: /lohnt NICHT/.test(erg) ? 'nur Messung, lohnt nicht' : 'nur Messung, besteht die Schwelle', zeilen: [basis, nae, reg, ein].map((x) => x.replace(/\s+/g, ' ').trim()) });
    if (r.rc) abbruch = true;
    continue;
  }
  if (s.miete && !fs.existsSync(KAL)) { tabelle.push({ id: s.id, ergebnis: 'uebersprungen (Raster fehlen: ' + KAL + ')', zeilen: [] }); continue; }
  const altText = fs.existsSync(s.ziel) ? fs.readFileSync(s.ziel) : null;
  const alt = lies(s.ziel);
  const r = lauf(s.werkzeug);
  const neuText = fs.existsSync(s.ziel) ? fs.readFileSync(s.ziel) : null;
  const neu = lies(s.ziel);
  const zurueck = () => { if (altText) fs.writeFileSync(s.ziel, altText); };
  if (r.rc && !(neuText && altText && !gleich(neuText, altText))) {
    /* mietspiegel-naeherung-ableiten gibt RC 1, wenn die Form nicht besser ist als der Zensus - dann schreibt es nichts */
    zurueck(); tabelle.push({ id: s.id, ergebnis: 'Werkzeug RC ' + r.rc + ', alte Datei bleibt', zeilen: r.aus.trim().split(/\r?\n/).slice(-2) });
    if (!s.miete) abbruch = true; continue;
  }
  if (!neuText || (altText && gleich(neuText, altText))) { zurueck(); tabelle.push({ id: s.id, ergebnis: 'unveraendert', zeilen: [s.info(neu)] }); continue; }
  const v = vergleich(s.mass(alt) || {}, s.mass(neu) || {});
  if (TROCKEN || v.schlechter) {
    zurueck();
    tabelle.push({ id: s.id, ergebnis: TROCKEN ? (v.schlechter ? 'waere behalten (schlechter)' : 'waere uebernommen') : 'BEHALTEN (neue Fassung schlechter)', zeilen: [s.info(alt) + ' -> ' + s.info(neu), ...v.zeilen] });
  } else {
    tabelle.push({ id: s.id, ergebnis: v.besser ? 'UEBERNOMMEN (besser)' : 'UEBERNOMMEN (gleich gut, neuer Datenstand)', zeilen: [s.info(alt) + ' -> ' + s.info(neu), ...v.zeilen] });
  }
}

console.log('FORMELN NACHLERNEN ' + new Date().toISOString().slice(0, 10) + (TROCKEN ? ' (trocken, nichts behalten)' : '') + ' · Toleranz ' + TOL * 100 + ' %');
for (const t of tabelle) {
  console.log(t.id.padEnd(9) + t.ergebnis);
  for (const z of t.zeilen.filter(Boolean)) console.log(' '.repeat(9) + z);
}
if (!TROCKEN && tabelle.some((t) => /^UEBERNOMMEN/.test(t.ergebnis)))
  console.log('Danach: node tools/wertermittlung-pruefen.mjs · lzs-rnd-anpassung-pruefen · uk-flaeche-pruefen · uk-wgfz-pruefen · irw-pruefen · mietmodell-pruefen, dann die geaenderten JSON einzeln stagen.');
process.exit(abbruch ? 1 : 0);
