// adressen-pruefen-film.mjs (08.12.2026, Werbung v3c) · Gegenprobe am FERTIGEN Film: Einzelbilder (Standard 3 je Sekunde), Windows-OCR,
// jede noch lesbare Straße mit Hausnummer wird mit Zeit gemeldet. Erfundene Demo-Anschriften (Muster…, Beispiel…, Demo…) zählen nicht.
//   node adressen-pruefen-film.mjs <film.mp4> [--fps=3]     RC 1, wenn eine echte Anschrift lesbar ist
import fs from 'fs';import path from 'path';import os from 'os';import {execFileSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const film=process.argv[2];const FPS=+((process.argv.find(a=>a.startsWith('--fps='))||'--fps=3').slice(6));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'adr-'));
execFileSync('ffmpeg',['-v','error','-i',film,'-vf',`fps=${FPS},scale=iw*2:ih*2:flags=lanczos`,path.join(tmp,'b%05d.png')]);
const js=path.join(tmp,'ocr.json');
execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(HIER,'ocr-woerter.ps1'),'-Ordner',tmp,'-Aus',js]);
let z=JSON.parse(fs.readFileSync(js,'utf8').replace(/^﻿/,''));if(!Array.isArray(z))z=[z];
const STRASSE=/[A-Za-zÄÖÜäöüß]{3,}(stra(ß|ss)e|str\.)|\b(Str\.|Straße)\s+\d|\b[A-ZÄÖÜ][a-zäöüß]{3,}(horst|weg|allee|platz|ring|gasse|damm)\s+\d{1,4}\b/;const AUSNAHME=/muster|beispiel|demo|Ort, Straße/i;
const treffer=z.filter(l=>STRASSE.test(l.text)&&/\d/.test(l.text)&&!AUSNAHME.test(l.text)).map(l=>{const n=+l.f.match(/\d+/)[0];return `${((n-1)/FPS).toFixed(1).padStart(6)} s  ${l.text}`;});
fs.rmSync(tmp,{recursive:true,force:true});
console.log(path.basename(film),'·',treffer.length?treffer.length+' lesbare Anschrift(en):':'keine lesbare echte Anschrift');treffer.forEach(t=>console.log(t));
process.exit(treffer.length?1:0);
