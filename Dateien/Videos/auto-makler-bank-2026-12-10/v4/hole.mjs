// hole.mjs <ziel-ordner> <name=url> ... · Werbefilm v4: Ergebnisse (Higgsfield) in den Arbeitsordner laden. Endung aus der URL.
import fs from 'node:fs';
import path from 'node:path';
const [, , ziel, ...paare] = process.argv;
fs.mkdirSync(ziel, { recursive: true });
for (const p of paare) {
  const i = p.indexOf('='); const name = p.slice(0, i), url = p.slice(i + 1);
  const ext = (url.match(/\.(\w+)(\?|$)/) || [])[1] || 'bin';
  const r = await fetch(url);
  if (!r.ok) { console.log(name, 'Fehler', r.status); continue; }
  const f = path.join(ziel, name + '.' + ext);
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  console.log(f, fs.statSync(f).size);
}
