// srt.mjs (v2) <lang|anzeige> <ziel.srt> · Untertitel aus src/plan.json und src/woerter.json (alle gesprochenen Takes, auch ohne Untertitel im Bild)
import fs from 'fs';
import { zeitenFuer, gruppen } from './src/zeiten.js';
const PLAN = JSON.parse(fs.readFileSync(new URL('./src/plan.json', import.meta.url)));
const WOERTER = JSON.parse(fs.readFileSync(new URL('./src/woerter.json', import.meta.url)));
const FPS = 30;
const [fassung, ziel] = process.argv.slice(2);
const zt = (s) => { const ms = Math.round(s * 1000); const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
const bloecke = []; let ab = 0;
for (const x of PLAN[fassung]) {
  for (const [take, ein, , sprecher] of x.toene || []) {
    const start = ab / FPS + ein; let erste = true; const szEnde = (ab + Math.round(x.s * FPS)) / FPS;
    for (const g of gruppen(zeitenFuer(PLAN.texte[take], WOERTER[take] || []))) {
      if (start + g[0].s >= szEnde - 0.1) break;   /* Take am Szenenende abgeschnitten (Anzeige) */
      const text = (erste && sprecher ? '[' + sprecher[0] + sprecher.slice(1).toLowerCase() + '] ' : '') + g.map((w) => w.w).join(' ');
      bloecke.push([start + g[0].s, Math.min(szEnde, start + g[g.length - 1].e + 0.15), text]); erste = false;
    }
  }
  ab += Math.round(x.s * FPS);
}
bloecke.sort((a, b) => a[0] - b[0]);
for (let i = 0; i < bloecke.length - 1; i++) bloecke[i][1] = Math.min(bloecke[i][1], bloecke[i + 1][0] - 0.02);
fs.writeFileSync(ziel, bloecke.map((b, i) => `${i + 1}\n${zt(b[0])} --> ${zt(b[1])}\n${b[2]}\n`).join('\n'));
console.log(bloecke.length, 'Blöcke');
