// ergänzt naeherung-zensus-gesperrt.json um die Gemeinden mit Kalibrier-Raster (Zensus 2022, dl-de/by-2-0)
import fs from 'node:fs';
const MS = 'E:/DealPilot/repo/marktbericht/backend/src/lib/mietspiegel';
const f = MS + '/naeherung-zensus-gesperrt.json';
const j = JSON.parse(fs.readFileSync(f, 'utf8'));
const Z = {};
for (const l of fs.readFileSync('zensus-gem.psv', 'utf8').split(/\r?\n/)) { const [a, n, d, au, t, w] = l.split('|'); if (!a) continue; (Z[a] = Z[a] || { name: n, zeilen: [] }).zeilen.push({ d, a: au, t: t || undefined, w: Number(w) }); }
let neu = 0;
for (const x of fs.readdirSync('E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster')) { const a = x.slice(0, 8); if (j.gemeinden[a] || !Z[a]) continue; j.gemeinden[a] = { name: Z[a].name, zeilen: Z[a].zeilen.map((z) => ({ d: z.d, a: z.a, ...(z.t ? { t: z.t } : {}), w: z.w })) }; neu++; }
j.titel = 'Zensus 2022, Nettokaltmiete je m² der Gemeinden mit gesperrtem gemeindlichem Mietspiegel bzw. Kalibrier-Raster (nur zur Kalibrierung des DealPilot-Mietmodells, M3/M7)';
fs.writeFileSync(f, JSON.stringify(j, null, 1) + '\n');
console.log('neu', neu, 'gesamt', Object.keys(j.gemeinden).length);
