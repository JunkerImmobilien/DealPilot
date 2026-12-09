// adressen-finden.mjs (08.12.2026, Werbung v3c) · findet echte Anschriften (Straße + Hausnummer) in den Rohclips, die die Filme v3c zeigen,
// und legt für jeden Rohclip eine Milchglas-Liste an (Zeit und Lage im Rohbild). Marcel 08.12.2026: „Echtdaten … die Straße zum Teil
// ausgrauen, so ein bisschen opak darüber, dass man die Adresse nicht komplett lesen kann.“ Der Ort darf bleiben.
//   node adressen-finden.mjs [--fps=8]      → milchglas/<rohclip>.json + milchglas/fundstellen.txt (alle erkannten Zeilen mit Straße)
// Ablauf: je Rohclip die von claude-szenen-v3c.json und erklaer-szenen-v3c.json genutzten Zeitbereiche (mit Rand) in Einzelbilder
// (Spalte x 520 bis 1420, doppelt vergrößert), Texterkennung mit Windows-OCR (ocr-woerter.ps1, de-DE), Straßenwort + Hausnummer als Kasten.
// Zwischen zwei Abtastungen deckt der Kasten beide Lagen ab (Scrollen), Lücken bis 0,6 s werden überbrückt, je eine Abtastung Vorlauf/Nachlauf.
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH=path.join(HIER,'..','D-roh');const AUS=path.join(HIER,'milchglas');
const FPS=+((process.argv.find(a=>a.startsWith('--fps='))||'--fps=8').slice(6));const DT=1/FPS;
const X0=520,BW=900,K=2;
const dauerVon=(d)=>parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',d]).toString());
// Zeitbereiche je Rohclip (großzügig: Verlängerungen der Szenen laufen im Rohmaterial weiter)
const bereiche={};const dazu=(d,a,b)=>{(bereiche[d]=bereiche[d]||[]).push([Math.max(0,a-1),b+1]);};
const wf=JSON.parse(fs.readFileSync(path.join(HIER,'claude-szenen-v3c.json'),'utf8'));
wf.szenen.forEach(sz=>sz.segmente.forEach(g=>{if(g.datei)dazu(g.datei,g.start,g.start+g.dauer*(g.tempo||1)+6);}));
const ev=JSON.parse(fs.readFileSync(path.join(HIER,'erklaer-szenen-v3c.json'),'utf8'));
ev.szenen.forEach(sz=>sz.segmente.forEach(g=>{if(g.datei)dazu(g.datei,g.start,Math.max(g.max||0,g.start+g.raw+(g.halten||0))+8);}));
import {anschriften} from './adressen-muster.mjs';   // Regeln für Straße + Hausnummer
fs.mkdirSync(AUS,{recursive:true});const tmp=path.join(AUS,'tmp');
const fundzeilen=new Set();
const NUR=(process.argv.find(a=>a.startsWith('--nur='))||'').slice(6).split(',').filter(Boolean);   // --nur=lang-7-portfolio.mp4,…
for(const [datei,liste] of Object.entries(bereiche)){
  if(NUR.length&&!NUR.includes(datei))continue;
  const lang=dauerVon(path.join(ROH,datei));
  liste.sort((a,b)=>a[0]-b[0]);const zus=[];for(const [a,b] of liste){const bb=Math.min(b,lang);if(zus.length&&a<=zus[zus.length-1][1])zus[zus.length-1][1]=Math.max(zus[zus.length-1][1],bb);else zus.push([a,bb]);}
  const proben=[];   // {t, kaesten:[{x,y,w,h,t}]}
  for(const [a,b] of zus){
    // OCR-Ergebnis je Bereich zwischenspeichern (milchglas/ocr/, nicht in git): neue Regeln brauchen keinen neuen OCR-Lauf
    const cache=path.join(AUS,'ocr',`${datei.replace(/\.mp4$/,'')}-${a.toFixed(2)}-${b.toFixed(2)}-${FPS}.json`);
    let zeilen,n;
    if(fs.existsSync(cache)){({zeilen,n}=JSON.parse(fs.readFileSync(cache,'utf8')));}
    else{
    fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});
    execFileSync('ffmpeg',['-v','error','-y','-ss',a.toFixed(3),'-to',b.toFixed(3),'-i',path.join(ROH,datei),'-vf',`fps=${FPS},crop=${BW}:1080:${X0}:0,scale=${BW*K}:${1080*K}:flags=lanczos`,path.join(tmp,'b%05d.png')]);
    const js=path.join(tmp,'ocr.json');
    execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(HIER,'ocr-woerter.ps1'),'-Ordner',tmp,'-Aus',js]);
    zeilen=JSON.parse(fs.readFileSync(js,'utf8').replace(/^﻿/,''));if(!Array.isArray(zeilen))zeilen=[zeilen];
    n=fs.readdirSync(tmp).filter(f=>f.endsWith('.png')).length;
    fs.mkdirSync(path.dirname(cache),{recursive:true});fs.writeFileSync(cache,JSON.stringify({zeilen,n}));
    }
    for(let i=0;i<n;i++){const f='b'+String(i+1).padStart(5,'0')+'.png';const t=a+i*DT;const kaesten=[];
      for(const z of zeilen.filter(z=>z.f===f)){const w=Array.isArray(z.words)?z.words:[z.words];
        for(const [s0,e00] of anschriften(w)){
          // 08.12.2026 nach Marcels Rückmeldung: der Ort blieb lesbar („…Bad Oey…“, „…Kirchlengern“). Jetzt deckt der Kasten die Zeile
          // weiter bis zum Ort: PLZ und Ortswörter dahinter, höchstens 4, bis zu einem Betrag, einer Klammer oder einem Satzende.
          let e0=e00;
          for(let k=0;k<4&&w[e0+1];k++){const q=w[e0+1],v=w[e0];const t=q.t;
            if(q.x-(v.x+v.w)>3*Math.max(v.h,q.h))break;
            if(/[€%(•|]/.test(t)||(/^[-−+]?\d[\d.,]*$/.test(t)&&!/^\d{5},?$/.test(t)))break;
            e0++;if(/[.;:)…]$/.test(t))break;}
          const ws=w.slice(s0,e0+1);const x0=Math.min(...ws.map(q=>q.x)),y0=Math.min(...ws.map(q=>q.y)),x1=Math.max(...ws.map(q=>q.x+q.w)),y1=Math.max(...ws.map(q=>q.y+q.h));
          kaesten.push({x:X0+x0/K,y:y0/K,w:(x1-x0)/K,h:(y1-y0)/K,t:ws.map(q=>q.t).join(' ')});fundzeilen.add(datei+' | '+z.text);
        }}
      proben.push({t,kaesten});}
  }
  // Intervalle: zwischen Probe i und i+1 die Kästen beider Proben (Paar = Hülle), Rand 6 px waagrecht, 5 px senkrecht
  const roh=[];
  const huelle=(p,q)=>({x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),w:Math.max(p.x+p.w,q.x+q.w)-Math.min(p.x,q.x),h:Math.max(p.y+p.h,q.y+q.h)-Math.min(p.y,q.y)});
  // je Kasten: dieselbe Anschrift (gleiche erste 4 Buchstaben, waagrecht ±40 px) in den nächsten 1,5 s suchen → Hülle über die Lücke
  // (überbrückt Bilder, in denen die OCR sie nicht liest; beim Scrollen folgt die Hülle Probe für Probe)
  const kenn=(t)=>t.toLowerCase().replace(/[^a-zäöüß]/g,'').slice(0,4);
  for(let i=0;i<proben.length;i++){const p=proben[i];
    for(const k of p.kaesten){let best=null,q=null;
      for(let j=i+1;j<proben.length&&proben[j].t-p.t<=1.5+1e-6&&!best;j++){
        for(const m of proben[j].kaesten){if(kenn(m.t)!==kenn(k.t)||Math.abs(m.x-k.x)>=40||Math.abs(m.y-k.y)>=400)continue;const d=Math.abs(m.y-k.y);if(!best||d<best.d){best={m,d};q=proben[j];}}}
      const b=best?huelle(k,best.m):k;const bis=best?q.t:p.t+DT;
      roh.push({von:p.t-DT,bis:bis+DT,x:b.x,y:b.y,w:b.w,h:b.h,text:k.t});
    }}
  const glas=roh.map(r=>({von:+Math.max(0,r.von).toFixed(2),bis:+r.bis.toFixed(2),x:Math.max(0,Math.floor(r.x-6)),y:Math.max(0,Math.floor(r.y-5)),w:Math.ceil(r.w+12),h:Math.ceil(r.h+10),text:r.text}));
  // gleiche Lage (±3 px) und überlappende Zeit zusammenlegen
  glas.sort((a,b)=>a.von-b.von);const end=[];
  for(const g of glas){const m=end.find(e=>Math.abs(e.x-g.x)<=3&&Math.abs(e.y-g.y)<=3&&Math.abs(e.w-g.w)<=6&&Math.abs(e.h-g.h)<=6&&g.von<=e.bis+0.01);
    if(m){m.bis=Math.max(m.bis,g.bis);m.x=Math.min(m.x,g.x);m.y=Math.min(m.y,g.y);m.w=Math.max(m.w,g.w);m.h=Math.max(m.h,g.h);}else end.push({...g});}
  fs.writeFileSync(path.join(AUS,datei.replace(/\.mp4$/,'.json')),JSON.stringify({rohclip:datei,fps:FPS,bereiche:zus,kaesten:end},null,0).replace(/\},\{/g,'},\n{'));
  console.log(datei,zus.map(z=>z.map(v=>v.toFixed(1)).join('–')).join(' '),'·',proben.length,'Proben ·',end.length,'Kästen',[...new Set(end.map(e=>e.text))].slice(0,6).join(' / '));
}
fs.rmSync(tmp,{recursive:true,force:true});
if(!NUR.length)fs.writeFileSync(path.join(AUS,'fundstellen.txt'),[...fundzeilen].sort().join('\n')+'\n');
