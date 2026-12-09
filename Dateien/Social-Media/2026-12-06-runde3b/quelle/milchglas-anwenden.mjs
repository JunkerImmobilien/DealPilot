// milchglas-anwenden.mjs (08.12.2026, Werbung v3c) · legt über jede in milchglas/<rohclip>.json gefundene Anschrift (Straße + Hausnummer)
// ein weiches Milchglas: Bild dort stark weichgezeichnet (gblur) und zu rund 75 % weiß überlagert, Kanten weich (Maske weichgezeichnet).
// Ergebnis: D-roh-v3c/<rohclip>.mp4 (die Rohclips in D-roh bleiben unverändert). Weil das Glas im Rohbild liegt, wandert es bei Zoom,
// Ausschnitt und Tempo der Schnittskripte von selbst mit; beim Scrollen folgt es den Proben aus adressen-finden.mjs.
//   node milchglas-anwenden.mjs [rohclip.mp4 …]      ohne Angabe: alle Rohclips mit mindestens einem Kasten
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';import {anschriften} from './adressen-muster.mjs';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH=path.join(HIER,'..','D-roh');const ZIEL=path.join(HIER,'..','D-roh-v3c');const MG=path.join(HIER,'milchglas');
const DECKUNG=0.9,SIGMA=12;   // 08.12.2026 kraeftiger, Marcel: ausgrauen hat nicht geklappt
fs.mkdirSync(ZIEL,{recursive:true});
const nur=process.argv.slice(2);
for(const f of fs.readdirSync(MG).filter(f=>f.endsWith('.json')&&f!=='hand-kaesten.json')){
  const j=JSON.parse(fs.readFileSync(path.join(MG,f),'utf8'));if(nur.length&&!nur.includes(j.rohclip))continue;
  const ziel=path.join(ZIEL,j.rohclip);
  // Kästen mit den aktuellen Regeln nachprüfen (adressen-muster.mjs), damit eine nachgeschärfte Regel keinen neuen OCR-Lauf braucht
  const vorher=j.kaesten.length;j.kaesten=j.kaesten.filter(k=>{const w=k.text.split(' ').map(t=>({t}));return anschriften(w).length>0;});
  if(vorher!==j.kaesten.length)console.log(j.rohclip,'verworfen:',vorher-j.kaesten.length,'Kästen nach den aktuellen Regeln');
  // von Hand gesetzte Kästen (milchglas/hand-kaesten.json) kommen immer dazu, ohne Regelprüfung
  {const hp=path.join(MG,'hand-kaesten.json');if(fs.existsSync(hp)){const h=JSON.parse(fs.readFileSync(hp,'utf8'))[j.rohclip]||[];j.kaesten.push(...h);if(h.length)console.log(j.rohclip,h.length,'Handkasten');}}
  if(!j.kaesten.length){fs.rmSync(ziel,{force:true});console.log(j.rohclip,'keine Anschrift');continue;}
  // Maske: schwarz, je Kasten ein weißes Feld in seinem Zeitfenster, Kanten weich
  const boxen=j.kaesten.map(k=>`drawbox=x=${k.x}:y=${k.y}:w=${k.w}:h=${k.h}:color=white:t=fill:enable='between(t,${k.von},${k.bis})'`).join(',');
  const skript=path.join(MG,j.rohclip.replace(/\.mp4$/,'.filter.txt'));
  fs.writeFileSync(skript,`[0:v]format=gbrp,split=3[a][b][m];[b]gblur=sigma=${SIGMA}:steps=3,drawbox=x=0:y=0:w=iw:h=ih:color=white@${DECKUNG}:t=fill[g];`+
    `[m]drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill,${boxen},gblur=sigma=2.5[mk];[a][g][mk]maskedmerge,format=yuv420p[v]`);
  execFileSync('ffmpeg',['-v','error','-y','-i',path.join(ROH,j.rohclip),'-/filter_complex',skript,'-map','[v]','-an','-c:v','libx264','-crf','12','-preset','medium','-r','30',ziel],{stdio:'inherit'});
  console.log(j.rohclip,j.kaesten.length,'Kästen →',path.relative(HIER,ziel));
}
