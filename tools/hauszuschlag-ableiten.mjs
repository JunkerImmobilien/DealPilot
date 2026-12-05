/* D7 · 30.11.2026 · Hauszuschlag aus dem eigenen Mietspiegel-Register ableiten (DealPilot-Ableitung, Stufe N).
   Grundlage: alle Wertedateien mit eigener Haus-Regel ('zuschlag' bzw. 'oberer_spannenwert'). Je Bauform wird an einer
   Normwohnung (Baujahr 1985, 110 m²) mit der ECHTEN Rechnung (werte.js) gemessen: Wert mit Haus-Regel / Wert ohne - 1.
   Abschläge zählen mit (Bremen −8,9 % für freistehende EZFH).
   D8 · 30.11.2026 (Prüfbericht D7 Befund 7):
   - Ein Mietspiegel (eine Quelle-URL) mit mehreren Gemeindedateien geht als MEDIAN seiner Dateien ein, nicht als die
     zuerst gelesene Datei (Lippstadt 10,5 / 10 / 11,1).
   - Reihen eines Herausgebers (Haus & Grund Moers 11 PDFs, GAA Kreis Coesfeld 11, Kreis Unna 8, Haus & Grund Neuss 3)
     zählen als EINE Familie: Familie = Host + Ordner der Quelle-URL. n ist die Zahl der Familien.
   - Ohne Wert an der Normwohnung wird an einer zweiten Normgröße gemessen (Baujahr 1975, 80 m²).
   - Eine Bauform bekommt einen eigenen Wert nur ab MIN_N Familien, sonst ausdrücklich „wie Einfamilienhaus“ (ZFH).
   D9 · 30.11.2026 (Prüfbericht D8 Befunde 2, 3, 6):
   - Nur FREIE Mietspiegel (freigabe !== 'gesperrt'), wie die Hausansatz-Messung. Gesperrte Dateien (Rechtevorbehalt v3260)
     liefern auf Prod keine Werte, also auch keinen Zuschlag.
   - EINE Zahl für den Hauseffekt: dieser Wert gilt auf den Mietspiegel (Orientierung, keine Angabe) UND als Hausansatz auf
     die Näherung (werte.js hausAnsatzNaeherung liest bauform, nicht mehr den Block `naeherung`).
   - Die Werte je Familie stehen in der Datei (`familien`), dhh-pruefen rechnet den Median daraus nach.
   Schreibt marktbericht/backend/src/lib/mietspiegel/haus-zuschlag.json (der Block `naeherung` bleibt als reine Messung zur
   Information, ihn schreibt tools/hausansatz-naeherung-messen.mjs).
   Nach jeder Ernte von Mietspiegeln laufen lassen:  node tools/hauszuschlag-ableiten.mjs [--pruefen]
   --pruefen: RC 1, wenn die Datei nicht zur Messung passt (dhh-pruefen Abschnitt L ruft das). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = await import(pathToFileURL(path.join(ROOT, 'marktbericht/backend/src/lib/mietspiegel/werte.js')).href);
export const ZIEL = path.join(ROOT, 'marktbericht/backend/src/lib/mietspiegel/haus-zuschlag.json');
const MIN_N = 10, NORMEN = [{ baujahr: 1985, wfl: 110 }, { baujahr: 1975, wfl: 80 }];
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const med = (a) => q(a, 0.5);
const r1 = (x) => Math.round(x * 1000) / 10;
/** Familie einer Quelle: Host + Ordner (Reihen eines Herausgebers liegen im selben Ordner) */
export function familie(url) {
  /* D10 · Prüfbericht D9 Befund 10: Datumsordner (2025-08, 2026, 2026-01 …) gehören nicht zur Familie, eine neue Ausgabe
     desselben Herausgebers bleibt dieselbe Familie */
  try { const u = new URL(url); return u.host.replace(/^www\./, '') + path.posix.dirname(u.pathname).split('/').filter((t) => !/^(19|20)\d{2}([-_.]?\d{1,2}){0,2}$/.test(t)).join('/'); } catch (e) { return String(url || ''); }
}
/* MS4 · Marcel 05.12.2026 („1 ja“): Gemeinden, die dieselbe VORLAGE nutzen (Kreis Kleve: Goch, Kalkar, Kleve, Straelen,
   je eigener Host), zählen als EINE Familie. Die Vorlage steht in der Wertedatei unter haus.vorlage. */
export function familieDatei(w) {
  const v = w && w.haus && w.haus.vorlage;
  if (v) return 'vorlage:' + String(v);
  return familie((w && w.quelle && w.quelle.url) || (w && w.ags));
}
/** Zuschlag einer Wertedatei für eine Bauform an der ersten Normgröße mit Wert → { f, zweite } | null */
function zuschlagDatei(w, ht) {
  for (let i = 0; i < NORMEN.length; i++) {
    const NORM = NORMEN[i];
    const base = W.mietspiegelWerteFuer(w, { ...NORM, merkmale: {} });
    if (!(base && base.mittel > 0)) continue;
    const m = {}; const r = W.hausAnwenden(w, ht, m);
    if (!r || r.regel === 'gilt') return null;
    const v = r.regel === 'oberer_spannenwert' ? base.oben : W.mietspiegelWerteFuer(w, { ...NORM, merkmale: m }).mittel;
    if (!(v > 0)) continue;
    return { f: v / base.mittel - 1, zweite: i > 0 };
  }
  return null;
}

export function ableiten() {
  const BF = ['efh', 'zfh', 'dhh', 'rh'];
  /* je Bauform: Familie → URL → [Werte der Dateien] */
  const je = Object.fromEntries(BF.map((b) => [b, new Map()]));
  const ohneNorm = new Set(), zweiteNorm = new Set();
  for (const w of W.werteLaden().jeAgs.values()) {
    if (w.freigabe === 'gesperrt') continue;   /* D9 · Befund 2: nur freie Mietspiegel */
    if (!w.haus || ['zuschlag', 'oberer_spannenwert'].indexOf(w.haus.regel) < 0) continue;
    const u = (w.quelle && w.quelle.url) || w.ags, F = familieDatei(w);
    let irgendeiner = false;
    for (const ht of BF) {
      const z = zuschlagDatei(w, ht);
      if (!z) continue;
      irgendeiner = true;
      if (z.zweite) zweiteNorm.add(u);
      const fm = je[ht];
      if (!fm.has(F)) fm.set(F, new Map());
      const dm = fm.get(F);
      if (!dm.has(u)) dm.set(u, []);
      dm.get(u).push(z.f);
    }
    if (!irgendeiner) ohneNorm.add(w.quelle && w.quelle.dokument ? String(w.quelle.dokument).slice(0, 70) : u);
  }
  /* Median der Dateien je Dokument, Median der Dokumente je Familie */
  const famWerte = (fm) => [...fm.values()].map((dm) => med([...dm.values()].map((a) => med(a))));
  const bauform = {}, roh = {}, familien = {};
  for (const ht of BF) roh[ht] = famWerte(je[ht]);
  /* D9 · Befund 6: Werte je Familie in die Datei, damit der Prüfer den Median nachrechnet */
  for (const ht of BF) familien[ht] = Object.fromEntries([...je[ht].entries()].map(([F, dm]) => [F, r1(med([...dm.values()].map((a) => med(a))))]).sort((x, y) => x[0] < y[0] ? -1 : 1));
  for (const ht of BF) {
    const a = roh[ht];
    const dok = [...je[ht].values()].reduce((s, dm) => s + dm.size, 0);
    bauform[ht] = a.length >= MIN_N
      ? { pct: r1(med(a)), n: a.length, n_dokumente: dok, p25_pct: r1(q(a, 0.25)), p75_pct: r1(q(a, 0.75)), min_pct: r1(Math.min(...a)), max_pct: r1(Math.max(...a)), herkunft: 'bauform' }
      : null;
  }
  for (const ht of BF) if (!bauform[ht]) {
    const e = bauform.efh;
    bauform[ht] = { pct: e.pct, n: e.n, n_bauform: roh[ht].length, herkunft: 'wie_efh', grund: 'unter ' + MIN_N + ' Familien mit eigenem Wert für diese Bauform' };
  }
  const alleF = new Map();
  for (const ht of BF) for (const [F, dm] of je[ht]) { if (!alleF.has(F)) alleF.set(F, []); for (const a of dm.values()) alleF.get(F).push(...a); }
  const ges = [...alleF.values()].map((a) => med(a));
  return { stand: '2026-11-30',
    methode: 'Nur freie Mietspiegel. Median je Familie (Host und Ordner der Quelle, bei gleicher Vorlage haus.vorlage eine Familie, Marcel 05.12.2026) über den Median je Dokument (Quelle-URL) über die Dateien; Normwohnung Baujahr 1985 / 110 m², ohne Wert dort 1975 / 80 m²; echte Rechnung werte.js (tools/hauszuschlag-ableiten.mjs)',
    gilt_fuer_regeln: ['orientierung', 'unbekannt'],
    gilt_auch: 'Hausansatz der DealPilot-Näherung (werte.js hausAnsatzNaeherung): dieselbe Zahl. ZFH bzw. Haus mit zwei Wohnungen je Wohnung: Wert zfh.',
    flaeche_hinweis: 'Gemessen an der Normwohnung (110 m² bzw. 80 m²). Ab 180 m² liegt der Abstand der Näherung zum Hauswert gemessen höher (rund 37 %), aber nur aus 7 Familien; angesetzt ist derselbe Wert.',
    gesamt: { n_familien: ges.length, median_pct: r1(med(ges)), p25_pct: r1(q(ges, 0.25)), p75_pct: r1(q(ges, 0.75)) },
    bauform, familien,
    ohne_wert: { zweite_norm: zweiteNorm.size, an_beiden_normen_ohne_wert: [...ohneNorm].sort() } };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const neu = ableiten();
  let alt = {};
  try { alt = JSON.parse(fs.readFileSync(ZIEL, 'utf8')); } catch (e) { alt = {}; }
  if (process.argv.includes('--pruefen')) {
    const ok = JSON.stringify(alt.bauform) === JSON.stringify(neu.bauform) && JSON.stringify(alt.familien) === JSON.stringify(neu.familien);
    console.log(ok ? 'SAUBER' : 'ROT: haus-zuschlag.json passt nicht zur Messung, neu ableiten'); process.exit(ok ? 0 : 1);
  }
  if (alt.naeherung) neu.naeherung = alt.naeherung;   /* D8 · Block der Näherung bleibt (tools/hausansatz-naeherung-messen.mjs) */
  fs.writeFileSync(ZIEL, JSON.stringify(neu, null, 1) + '\n');
  console.log(JSON.stringify(neu.bauform), JSON.stringify(neu.gesamt), JSON.stringify(neu.ohne_wert));
}
