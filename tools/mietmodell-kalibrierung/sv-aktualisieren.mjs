import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const R = await import(pathToFileURL('E:/DealPilot/repo/tools/mietmodell-regional-ableiten.mjs').href);
const f = 'E:/DealPilot/repo/marktbericht/backend/src/lib/mietspiegel/naeherung-speicherverbot.json';
const j = JSON.parse(fs.readFileSync(f, 'utf8'));
for (const k of ['kalibrier_raster', 'q_vor_m7']) if (!j.felder_erlaubt.includes(k)) j.felder_erlaubt.push(k);
let n = 0;
for (const s of R.staedte().filter((x) => x.raster)) {
  const g = j.gemeinden[s.ags]; if (!g) continue;
  const r = s.punkte.map((p) => p.ms / p.basis);
  if (g.q_vor_m7 == null) g.q_vor_m7 = g.q;
  g.q = Math.round(s.q * 1000) / 1000; g.n_felder = r.length; g.q_min = Math.round(Math.min(...r) * 100) / 100; g.q_max = Math.round(Math.max(...r) * 100) / 100;
  g.kalibrier_raster = 'lokal: Dateien/Mietspiegel-Kalibrierung/raster/' + s.ags + '.json'; n++;
}
j.regel_m7 = 'M7 (01.12.2026, Marcel: „mach das wir dürfen auch speichern“): Für Gemeinden mit kalibrier_raster liegt das Raster in kalibrierung/<ags>.json (nur Kalibrierung, nie Ausgabe); q ist dann aus diesem Raster nachgerechnet (Zensus-Modell mit MT1), q_vor_m7 der frühere Wert.';
fs.writeFileSync(f, JSON.stringify(j, null, 1) + '\n');
console.log('aktualisiert', n);
