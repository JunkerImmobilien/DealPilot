/* D7 · 30.11.2026 · Hauszuschlag aus dem eigenen Mietspiegel-Register ableiten (DealPilot-Ableitung, Stufe N).
   Grundlage: alle Wertedateien mit eigener Haus-Regel ('zuschlag' bzw. 'oberer_spannenwert'). Je Dokument (Quelle-URL,
   damit ein Kreis-Mietspiegel für viele Gemeinden nur einmal zählt) und Bauform wird an einer Normwohnung
   (Baujahr 1985, 110 m²) mit der ECHTEN Rechnung (werte.js) gemessen: Wert mit Haus-Regel / Wert ohne - 1.
   Abschläge zählen mit (Bremen −8,9 % für freistehende EZFH). Ergebnis: Median je Bauform; unter MIN_N Dokumenten
   der Median über alle Dokumente. Schreibt marktbericht/backend/src/lib/mietspiegel/haus-zuschlag.json.
   Nach jeder Ernte von Mietspiegeln laufen lassen:  node tools/hauszuschlag-ableiten.mjs [--pruefen]
   --pruefen: RC 1, wenn die Datei nicht zur Messung passt (dhh-pruefen Abschnitt L ruft das). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = await import(pathToFileURL(path.join(ROOT, 'marktbericht/backend/src/lib/mietspiegel/werte.js')).href);
export const ZIEL = path.join(ROOT, 'marktbericht/backend/src/lib/mietspiegel/haus-zuschlag.json');
const MIN_N = 10, NORM = { baujahr: 1985, wfl: 110 };
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const r1 = (x) => Math.round(x * 1000) / 10;

export function ableiten() {
  const je = { efh: [], zfh: [], dhh: [], rh: [] }, alle = new Map();
  for (const w of W.werteLaden().jeAgs.values()) {
    if (!w.haus || ['zuschlag', 'oberer_spannenwert'].indexOf(w.haus.regel) < 0) continue;
    const u = (w.quelle && w.quelle.url) || w.ags;
    for (const ht of Object.keys(je)) {
      const base = W.mietspiegelWerteFuer(w, { ...NORM, merkmale: {} });
      if (!(base.mittel > 0)) continue;
      const m = {}; const r = W.hausAnwenden(w, ht, m);
      if (!r || r.regel === 'gilt') continue;
      const v = r.regel === 'oberer_spannenwert' ? base.oben : W.mietspiegelWerteFuer(w, { ...NORM, merkmale: m }).mittel;
      if (!(v > 0)) continue;
      const f = v / base.mittel - 1;
      if (!je[ht].some((x) => x.u === u)) je[ht].push({ u, f });
      if (!alle.has(u)) alle.set(u, f);
    }
  }
  const ges = [...alle.values()];
  const gesamt = { n: ges.length, median_pct: r1(q(ges, 0.5)), p25_pct: r1(q(ges, 0.25)), p75_pct: r1(q(ges, 0.75)) };
  const bauform = {};
  for (const ht of Object.keys(je)) {
    const a = je[ht].map((x) => x.f);
    bauform[ht] = a.length >= MIN_N
      ? { pct: r1(q(a, 0.5)), n: a.length, p25_pct: r1(q(a, 0.25)), p75_pct: r1(q(a, 0.75)), min_pct: r1(Math.min(...a)), max_pct: r1(Math.max(...a)), herkunft: 'bauform' }
      : { pct: gesamt.median_pct, n: gesamt.n, n_bauform: a.length, herkunft: 'gesamt (unter ' + MIN_N + ' Dokumenten für diese Bauform)' };
  }
  return { stand: '2026-11-30', methode: 'Median je Dokument und Bauform, Normwohnung Baujahr 1985 / 110 m², echte Rechnung werte.js (tools/hauszuschlag-ableiten.mjs)',
    gilt_fuer_regeln: ['orientierung', 'unbekannt'], gesamt, bauform };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const neu = ableiten();
  if (process.argv.includes('--pruefen')) {
    const alt = JSON.parse(fs.readFileSync(ZIEL, 'utf8'));
    const ok = JSON.stringify(alt.bauform) === JSON.stringify(neu.bauform);
    console.log(ok ? 'SAUBER' : 'ROT: haus-zuschlag.json passt nicht zur Messung, neu ableiten'); process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(ZIEL, JSON.stringify(neu, null, 1) + '\n');
  console.log(JSON.stringify(neu.bauform), JSON.stringify(neu.gesamt));
}
