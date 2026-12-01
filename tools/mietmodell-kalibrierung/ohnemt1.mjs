import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const m = await import('./sv-bau.mjs');
const { mietspiegelWerteFuer } = await import(pathToFileURL('E:/DealPilot/repo/marktbericht/backend/src/lib/mietspiegel/werte.js').href);
const { zensusKlasse } = await import(pathToFileURL('E:/DealPilot/repo/marktbericht/backend/src/lib/mietspiegel/naeherung.js').href);
const SV = JSON.parse(fs.readFileSync('E:/DealPilot/repo/marktbericht/backend/src/lib/mietspiegel/naeherung-speicherverbot.json', 'utf8')).gemeinden;
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
for (const f of fs.readdirSync('E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/specs')) {
  const a = f.slice(0, 8); const w = m.baue(JSON.parse(fs.readFileSync('E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/specs/' + f, 'utf8'))); const z = m.zensusZeilen(a);
  const g = z.find((r) => r.dimension === 'gesamt').wert;
  const fin = (d, x) => { const r = z.find((r) => r.dimension === d && (() => { const k = zensusKlasse(r.auspraegung); return k && x >= k.von && (k.bis === null || x <= k.bis); })()); return r ? r.wert : g; };
  const q = [];
  for (const bj of [1955, 1965, 1975, 1985, 1995, 2005]) for (const fl of [50, 70, 90]) { const ms = mietspiegelWerteFuer(w, { baujahr: bj, wfl: fl }).mittel; if (ms > 0) q.push(ms / (fin('baujahr', bj) * fin('flaeche', fl) / g)); }
  const qq = med(q); console.log(a, w.gemeinde.padEnd(22), 'ohne MT1', qq.toFixed(3), 'alt', SV[a] && SV[a].q, SV[a] ? ((qq / SV[a].q - 1) * 100).toFixed(1) + ' %' : '');
}
