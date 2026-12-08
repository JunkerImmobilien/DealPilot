// adressen-liste-pruefen.mjs (08.12.2026, nach Marcels Rückmeldung „ausgrauen hat nicht geklappt“)
// Gegenprobe am FERTIGEN Film gegen die LISTE der echten Anschriften aus den Rohaufnahmen (milchglas/*.json), nicht nur gegen
// das Straßenmuster: auch Bruchstücke („Habig…“, „Ravensb…“), auch ohne Hausnummer. Erlaubt nach Marcel 08.12.:
// Westerfeldstr. 140 und Sachsenstr. 16/18 in Herford. Westerfeldstr. 146 ist NICHT erlaubt.
//   node adressen-liste-pruefen.mjs <film.mp4> [--fps=4]   → RC 1 bei Fund, Zeiten und Text je Bild
import fs from 'fs';import path from 'path';import os from 'os';import {execFileSync} from 'child_process';import {fileURLToPath} from 'url';
const HIER=path.dirname(fileURLToPath(import.meta.url));
const film=process.argv[2];const FPS=+((process.argv.find(a=>a.startsWith('--fps='))||'--fps=4').slice(6));
const SUCHE=[/habig/i,/ravensb/i,/bismarck/i,/parkstr/i,/quitten/i,/hermannstr/i,/h[öo]lderlin/i,/gohlis/i,/b[äa]ckerstr/i,/\bam markt\s*9\b/i,
  /westerfeld\S*\s*14[6-9]/i,/westerfeld\S*\s*1[0-35-9]\d/i];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'adl-'));
execFileSync('ffmpeg',['-v','error','-threads','2','-i',film,'-vf',`fps=${FPS},scale=iw*2:ih*2:flags=lanczos`,path.join(tmp,'b%05d.png')]);
const js=path.join(tmp,'ocr.json');
execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(HIER,'ocr-woerter.ps1'),'-Ordner',tmp,'-Aus',js]);
let z=JSON.parse(fs.readFileSync(js,'utf8').replace(/^﻿/,''));if(!Array.isArray(z))z=[z];
const treffer=[];
for(const l of z){const t=String(l.text||'');const h=SUCHE.filter(r=>r.test(t));if(!h.length)continue;
  const n=+l.f.match(/\d+/)[0];const m=t.match(new RegExp('.{0,40}('+h.map(r=>r.source).join('|')+').{0,40}','i'));
  treffer.push(`${((n-1)/FPS).toFixed(2).padStart(7)} s  ${m?m[0]:t.slice(0,90)}`);}
fs.rmSync(tmp,{recursive:true,force:true});
console.log(path.basename(film),'·',treffer.length?treffer.length+' Bild(er) mit echter Anschrift:':'keine Anschrift aus der Liste lesbar');treffer.forEach(t=>console.log(t));
process.exit(treffer.length?1:0);
