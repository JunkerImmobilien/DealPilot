// schnitt-erklaervideo-v3c.mjs · Erklärvideo „DealPilot in Claude und ChatGPT“, Fassung v3c (08.12.2026), abgeleitet aus schnitt-erklaervideo-v3b.mjs
// v3c, Marcel 08.12.2026: „eine Überleitung zum Tippen, da bricht die Sprache ab … Echtdaten drin, die Straße zum Teil ausgrauen“.
// → jede Szene ein eigener Take (ton-ev-v3c/<szene>.mp3, Wortzeiten <szene>.woerter.json aus woerter-v3c.mjs), Stille per silenceremove statt
//   Schnitt nach Wortzeiten; Sprechtext erklaer-sprechtext-v3c.json (Claude als „Claude“ am Satzanfang vor dem Verb, keine echte Straße);
//   Szenen erklaer-szenen-v3c.json; Rohclips mit Milchglas über echten Anschriften aus D-roh-v3c; Ausgabe erklaervideo/v3c. Design wie v3b.
//   node schnitt-erklaervideo-v3c.mjs [--fmt=169|916] [--stil=a|b] [--nur-film]
// ── Kopf v3b ──
// schnitt-erklaervideo-v3b.mjs · Erklärvideo „DealPilot in Claude und ChatGPT“, Fassung v3b (08.12.2026), abgeleitet aus schnitt-erklaervideo-v3.mjs
// v3b: Ton ton-ev-v3b (Claude als „Kload“ = Aussprache-Test Nr. 6, Adresse „www Punkt Dealpilot Punkt immo“ = Nr. 4), Sprechtext
// erklaer-sprechtext-v3b.json, Tafeln tafeln-v3b.html (Intro-Titel zwei Zeilen tiefer, Schlusslogo größer), Ausgabe erklaervideo/v3b.
// Fassung v3 (08.12.2026)
// v3: Ton neu (ton-ev-v3, Claude richtig, Adresse www.dealpilot.immo ohne „minus“), Tafeln und Untertitel aus tafeln-v3b.html
// (film=e, stil=a hell / b Obsidian), Einblendungen der Tafeln als Bildfolge, sanfter Zoom auf jede Ansicht, www.dealpilot.immo im Bild.
//   node schnitt-erklaervideo-v3b.mjs [--fmt=169|916] [--stil=a|b] [--nur-film]
// Marcels Auftrag: von Anfang bis Ende geschnitten und vertont, keine Musik, nur seine Klonstimme, Untertitel eingebrannt,
// 16:9 (1920×1080) und 9:16 (1080×1920). Szenen und Rohzeiten: erklaer-szenen.json, Sprechtext: erklaer-sprechtext.json,
// Ton: ton-ev/A..D.mp3 (je ein ganzer Absatz) mit Wortzeiten ton-ev/A..D.woerter.json (woerter-ev.mjs, whisper-1).
//   node schnitt-erklaervideo.mjs [--fmt=169|916] [--nur-film]
// Ablauf: 1 Absätze an den Szenengrenzen (Wortzeiten) in Szenenzeilen schneiden, jede Zeile auf −18 LUFS
//         2 Untertitel: Sprechtext in Häppchen, per Wortabgleich auf die Wortzeiten gelegt, Anzeige in Schreibweise (DealPilot, Claude, ViVi)
//         3 Szene so lang wie ihre Zeile + Pause (letztes Segment läuft im Rohmaterial weiter bis „max“, sonst Standbild)
//         4 Tafeln und Untertitel als PNG (eigener Headless-Chrome Port 9333, cdp.mjs), Bild schneiden, Untertitel einbrennen, Ton −16 LUFS
import fs from 'fs';import path from 'path';import {execFileSync,spawnSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH0=path.join(HIER,'..','D-roh'),ROH1=path.join(HIER,'..','D-roh-v3c');const ZIEL=path.join(HIER,'..','..','2026-12-07-claude-film','erklaervideo','v3c');
const roh=(d)=>fs.existsSync(path.join(ROH1,d))?path.join(ROH1,d):path.join(ROH0,d);   // Rohclip mit Milchglas, wo vorhanden
const STIL=(process.argv.find(a=>a.startsWith('--stil='))||'--stil=a').slice(7);const FPS=30;const ANIM=1.6;const ZOOM=0.0175;
const FMT=(process.argv.find(a=>a.startsWith('--fmt='))||'--fmt=169').slice(6);
const QUER=FMT!=='916';const W=QUER?1920:1080,H=QUER?1080:1920;const ENDE=QUER?'-16x9':'-9x16';
const TAF=path.join(HIER,'tafeln','erklaer-v3c-'+STIL+ENDE);const TMP=path.join(HIER,'film-tmp-erklaer-v3c'+ENDE);const TON=path.join(HIER,'ton-ev-v3c');
const ff=(a)=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit',cwd:HIER,maxBuffer:1<<26});
const dauerVon=(d)=>parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',d]).toString());
const ANSICHT=QUER?{x:840,y:60,w:1020,h:960}:{x:80,y:520,w:920,h:862};  // 9:16: Untertitel müssen über den unteren 20 % liegen
const UEB=0.4;const gerade=(v)=>2*Math.round(v/2);
const cfg=JSON.parse(fs.readFileSync(path.join(HIER,'erklaer-szenen-v3c.json'),'utf8'));
const SP=JSON.parse(fs.readFileSync(path.join(HIER,'erklaer-sprechtext-v3c.json'),'utf8'));
fs.rmSync(TMP,{recursive:true,force:true});fs.mkdirSync(TMP,{recursive:true});fs.mkdirSync(ZIEL,{recursive:true});
function messeI(datei){const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',datei,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
  const m=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];const p=[...r.stderr.matchAll(/Peak:\s+(-?[0-9.]+) dBFS/g)];
  return {I:parseFloat(m[m.length-1][1]),TP:p.length?parseFloat(p[p.length-1][1]):null};}
const norm=(s)=>s.toLowerCase().normalize('NFC').replace(/[^a-zäöüß0-9]/g,'');

// 1 · Szenenzeilen aus den Absätzen
const zeile={};
for(const [abs,liste] of Object.entries(cfg.grenzen)){
  const wj=JSON.parse(fs.readFileSync(path.join(TON,abs+'.woerter.json'),'utf8')).words;
  const starts=liste.map(([k,such])=>{if(!such)return 0;const i=wj.findIndex((w,j)=>j>0&&norm(w.word)===such[0]&&wj[j+1]&&norm(wj[j+1].word)===such[1]);
    if(i<0)throw new Error(`Grenze ${abs}/${k} „${such.join(' ')}“ nicht gefunden`);return i;});
  liste.forEach(([k],n)=>{
    const i0=starts[n],i1=n+1<starts.length?starts[n+1]-1:wj.length-1;
    const o=path.join(TMP,'z-'+k+'.wav'),rz=path.join(TMP,'z-'+k+'-roh.wav');let ab;
    if(liste.length===1){   // v3c: ganzer Take, nur Stille vorn und hinten weg (wie im Werbefilm), Wortzeiten um die Stille vorn verschoben
      const sd=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',path.join(TON,abs+'.mp3'),'-af','silencedetect=noise=-45dB:d=0.05','-f','null','-'],{encoding:'utf8'}).stderr;
      const m0=sd.match(/silence_start: (-?[0-9.]+)[\s\S]*?silence_end: ([0-9.]+)/);ab=m0&&parseFloat(m0[1])<=0.01?Math.max(0,parseFloat(m0[2])-0.05):0;
      ff(['-i',path.join(TON,abs+'.mp3'),'-af','aresample=48000,aformat=channel_layouts=stereo,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,afade=t=in:d=0.02',rz]);
    }else{
      ab=Math.max(0,wj[i0].start-0.1);const bis=n+1<starts.length?Math.min(wj[i1].end+0.3,wj[i1+1].start-0.05):wj[i1].end+0.4;
      ff(['-ss',ab.toFixed(3),'-to',bis.toFixed(3),'-i',path.join(TON,abs+'.mp3'),'-af','aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.03,areverse,afade=t=in:d=0.08,areverse',rz]);
    }
    const {I}=messeI(rz);ff(['-i',rz,'-af',`volume=${(-18-I).toFixed(2)}dB`,o]);
    zeile[k]={datei:o,d:dauerVon(o),I,woerter:wj.slice(i0,i1+1).map(w=>({w:w.word,a:w.start-ab,e:w.end-ab}))};
  });
}

// 2 · Untertitel: Häppchen aus dem Sprechtext, Zeiten per Wortabgleich
const ANZEIGE=[[/w w w, Punkt, Deal Pilot, Punkt, immo/g,'www.dealpilot.immo'],[/www Punkt Dealpilot Punkt immo/g,'www.dealpilot.immo'],[/Kload/g,'Claude'],[/Deal-Pilot/g,'DealPilot'],[/Klod/g,'Claude'],[/Wiwi/g,'ViVi'],[/Quick Check/g,'Quick-Check'],
  [/achtundsechzig/g,'68'],[/zweiundzwanzig/g,'22'],[/siebenhundertzehntausend Euro/g,'710.000 Euro'],[/Wohnung fünf/g,'Wohnung 5']];
const anzeige=(t)=>ANZEIGE.reduce((s,[r,z])=>s.replace(r,z),t);
function haeppchen(text){
  const saetze=text.match(/[^.?!]+[.?!]/g).map(s=>s.trim());const out=[];
  for(const s of saetze){
    if(anzeige(s).length<=86){out.push(s);continue;}
    const w=s.split(' ');let best=null;   // an einem Komma nahe der Mitte teilen, sonst am Wort in der Mitte
    for(let i=2;i<w.length-2;i++){if(/,$/.test(w[i-1])){const d=Math.abs(w.slice(0,i).join(' ').length-s.length/2);if(!best||d<best.d)best={i,d};}}
    const i=best&&best.d<s.length*0.3?best.i:Math.round(w.length/2);out.push(w.slice(0,i).join(' '),w.slice(i).join(' '));
  }
  // kurze Sätze zusammenlegen
  const z=[];for(const s of out){if(z.length&&(anzeige(z[z.length-1]).length<26||anzeige(s).length<22)&&anzeige(z[z.length-1]+' '+s).length<=80)z[z.length-1]+=' '+s;else z.push(s);}
  return z;
}
function abgleich(a,b){ // a,b: Listen normierter Wörter → je a-Index ein b-Index (LCS, Lücken interpoliert)
  const n=a.length,m=b.length,L=Array.from({length:n+1},()=>new Int16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  const map=new Array(n).fill(null);let i=0,j=0;while(i<n&&j<m){if(a[i]===b[j]){map[i]=j;i++;j++;}else if(L[i+1][j]>=L[i][j+1])i++;else j++;}
  for(let k=0;k<n;k++)if(map[k]===null){let p=k-1;while(p>=0&&map[p]===null)p--;let q=k+1;while(q<n&&map[q]===null)q++;
    const jp=p>=0?map[p]:-1,jq=q<n?map[q]:m;map[k]=Math.min(m-1,Math.max(0,Math.round(jp+(jq-jp)*(k-p)/(q-p))));}
  return map;
}
const untertitel={};
for(const k of Object.keys(zeile)){
  const h=haeppchen(SP.sprech[k]);const z=zeile[k];
  const tok=[];h.forEach((s,hi)=>s.split(/\s+/).forEach(w=>{const n=norm(w.replace(/-/g,''));if(n)tok.push({n,hi});}));
  const map=abgleich(tok.map(t=>t.n),z.woerter.map(w=>norm(w.w.replace(/-/g,''))));
  untertitel[k]=h.map((s,hi)=>{const idx=tok.map((t,i)=>t.hi===hi?i:-1).filter(i=>i>=0);
    return {text:anzeige(s),a:z.woerter[map[idx[0]]].a,e:z.woerter[map[idx[idx.length-1]]].e};});
  // Anzeige bis kurz vor das nächste Häppchen, nie überlappend
  untertitel[k].forEach((u,i,l)=>{u.a=Math.max(0,u.a-0.1);u.bis=i+1<l.length?l[i+1].a-0.1:u.e+0.5;});
}

// 3 · Segmente, Geometrie, Szenenlänge
function loch(s){
  if(s.art==='eingabe'){const a=cfg.eingabe_ausschnitt;const w=QUER?1000:920;const h=gerade(a.h*w/a.w);return {x:QUER?860:80,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w,h};}
  return ANSICHT;
}
const PAUSE=cfg.pause;const verl=[];
for(const sz of cfg.szenen){
  sz.segmente.forEach(g=>{if(g.art!=='tafel')g.dauer=+(g.raw/(g.tempo||1)+(g.halten||0)).toFixed(3);});
  const z=zeile[sz.ton];const platz=sz.segmente.reduce((s,g)=>s+g.dauer,0)-UEB*sz.segmente.length;const noetig=sz.ab+z.d+(sz.nachlauf||PAUSE);
  if(noetig>platz+0.01){const g=sz.segmente[sz.segmente.length-1];const plus=+(noetig-platz).toFixed(2);
    if(g.art==='tafel')g.dauer+=plus;
    else{const lang=Math.min(g.max||1e9,dauerVon(roh(g.datei))-0.1);const frei=Math.max(0,(lang-g.start-g.raw)/(g.tempo||1)-(g.halten||0));
      const mehrRoh=Math.min(frei,plus);g.raw+=mehrRoh*(g.tempo||1);g.halten=(g.halten||0)+(plus-mehrRoh);g.dauer+=plus;}
    verl.push(`${sz.teil}: +${plus} s`);}
}
const segmente=[];cfg.szenen.forEach(sz=>sz.segmente.forEach((s,i)=>segmente.push({...s,teil:s.teil&&s.art==='tafel'?s.teil:sz.teil,name:sz.teil+'-'+(i+1)+'-'+s.art,L:loch(s),erstes:i===0})));
for(const s of segmente){if(s.art==='tafel')continue;const lang=dauerVon(roh(s.datei));if(s.start+s.raw>lang-0.05)throw new Error(`${s.name}: Rohmaterial zu kurz`);}
const beginn=[];{let t=0;segmente.forEach(s=>{beginn.push(t);t+=s.dauer-UEB;});}
const gesamt=segmente.reduce((s,t)=>s+t.dauer,0)-UEB*(segmente.length-1);
// Szenenbeginn und Zeilenlage
const vo=[];const uts=[];{let k=0;for(const sz of cfg.szenen){const t0=beginn[k]+sz.ab;vo.push([sz.ton,t0]);
  untertitel[sz.ton].forEach(u=>uts.push({text:u.text,a:t0+u.a,b:t0+u.bis}));k+=sz.segmente.length;}}
// über Tafeln ohne Textspalte mittig (utm), sonst in der Textspalte (ut)
uts.forEach(u=>{const m=(u.a+u.b)/2;const i=beginn.findLastIndex(b=>b<=m);u.teil=segmente[i].art==='tafel'?'utm':'ut';});
for(let i=1;i<vo.length;i++){const ende=vo[i-1][1]+zeile[vo[i-1][0]].d;if(ende+0.3>vo[i][1])throw new Error(`Zeile ${vo[i-1][0]} läuft in ${vo[i][0]}`);}

// 4 · Tafeln und Untertitel-PNG
const utName=(i)=>'ut-'+String(i).padStart(3,'0');
if(!process.argv.includes('--nur-film')){
  const {verbinde}=await import('./cdp.mjs');const {cdp,ev,warte,ws}=await verbinde();
  fs.rmSync(TAF,{recursive:true,force:true});fs.mkdirSync(TAF,{recursive:true});
  await cdp('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const f='&film=e&fmt='+(QUER?'169':'916')+'&stil='+STIL;
  // Einblendung (Bildfolge 0 bis 1,6 s) für Tafeln ohne Aufnahme und das erste Segment jeder Szene
  const auftraege=[...segmente.map(s=>[s.name,s.art==='tafel'?`teil=${s.teil}`:`teil=${s.teil}&art=${s.art}&lx=${s.L.x}&ly=${s.L.y}&lw=${s.L.w}&lh=${s.L.h}`,s.art==='tafel'||s.erstes]),
    ...uts.map((u,i)=>[utName(i),'teil='+u.teil+'&text='+encodeURIComponent(u.text),false])];
  const schuss=async(q,t,datei)=>{await cdp('Page.navigate',{url:'file:///'+path.join(HIER,'tafeln-v3b.html').replace(/\\/g,'/')+'?'+q+f+(t!=null?'&t='+t.toFixed(3):'')+'&r='+Date.now()});
    let st=null;for(let k=0;k<80&&!st;k++){await warte(60);st=await ev('window.FERTIG||null');}await warte(60);
    const b=await cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:W,height:H,scale:1}});
    fs.writeFileSync(datei,Buffer.from(b.result.data,'base64'));};
  for(const [name,q,anim] of auftraege){
    await schuss(q,null,path.join(TAF,name+'.png'));
    if(anim){const dir=path.join(TAF,name);fs.mkdirSync(dir,{recursive:true});for(let i=0;i<=Math.round(ANIM*FPS);i++)await schuss(q,i/FPS,path.join(dir,'f'+String(i).padStart(3,'0')+'.png'));}
  }
  ws.close();console.log('Tafeln',auftraege.length);
}

// 5 · Bild
const enc=['-c:v','libx264','-crf','18','-preset','medium','-pix_fmt','yuv420p','-r','30'];
const teile=[];
const tafelEin=(name,d)=>{const dir=path.join(TAF,name);return fs.existsSync(dir)
  ?{ein:['-framerate',String(FPS),'-i',path.join(dir,'f%03d.png')],f:`tpad=stop_mode=clone:stop_duration=${d+1},trim=duration=${d},setpts=PTS-STARTPTS`}
  :{ein:['-loop','1','-framerate',String(FPS),'-t',String(d+0.5),'-i',path.join(TAF,name+'.png')],f:`trim=duration=${d},setpts=PTS-STARTPTS`};};
segmente.forEach((s,i)=>{
  const nr=String(i+1).padStart(2,'0');const o=path.join(TMP,nr+'-'+s.name+'.mp4');
  if(s.art==='tafel'){const te=tafelEin(s.name,s.dauer);ff([...te.ein,'-filter_complex',`color=c=0x050505:s=${W}x${H}:r=${FPS}:d=${s.dauer}[g];[0:v]${te.f}[t];[g][t]overlay=0:0:shortest=1,format=yuv420p`,...enc,'-t',String(s.dauer),o]);teile.push({o,d:s.dauer});return;}
  const a=s.art==='eingabe'?cfg.eingabe_ausschnitt:cfg.ansicht_ausschnitt,L=s.L,t=s.tempo||1,d=s.dauer,ha=s.halten||0;
  const vf=[`setpts=(PTS-STARTPTS)/${t}`];
  (s.verdecken||[]).forEach(v=>vf.push(`delogo=x=${v.x}:y=${v.y}:w=${v.w}:h=${v.h}`));
  vf.push(`crop=${a.w}:${a.h}:${a.x}:${a.y}`);
  const k=Math.max(L.w/a.w,L.h/a.h);vf.push(`scale=${gerade(a.w*k)}:${gerade(a.h*k)}:flags=lanczos`,`crop=${L.w}:${L.h}`);
  if(ha)vf.push(`tpad=stop_mode=clone:stop_duration=${ha+0.3}`);
  vf.push(`fps=${FPS}`);
  if(s.art==='ansicht'){const Z=`(${ZOOM}*in/${Math.round(d*FPS)})`;   // sanfter Zoom, gleichmäßig über die Ansicht
    vf.push(`perspective=x0='W*${Z}':y0='H*${Z}':x1='W-W*${Z}':y1='H*${Z}':x2='W*${Z}':y2='H-H*${Z}':x3='W-W*${Z}':y3='H-H*${Z}':interpolation=cubic:eval=frame`);}
  const te=tafelEin(s.name,d);
  ff(['-ss',String(s.start),'-t',String(s.raw+0.1),'-i',roh(s.datei),...te.ein,'-filter_complex',
    `color=c=0x050505:s=${W}x${H}:r=${FPS}:d=${d}[g];[0:v]${vf.join(',')}[v];[g][v]overlay=${L.x}:${L.y}:eof_action=repeat[b];[1:v]${te.f}[t];[b][t]overlay=0:0,trim=duration=${d}`,
    '-an',...enc,o]);
  teile.push({o,d});
});
let fc='';teile.forEach((t,i)=>{fc+=`[${i}:v]settb=AVTB,fps=30,format=yuv420p[t${i}];`;});
let vor='[t0]',off=0;
for(let i=1;i<teile.length;i++){off+=teile[i-1].d-UEB;const aus=`[x${i}]`;fc+=`${vor}[t${i}]xfade=transition=fade:duration=${UEB}:offset=${off.toFixed(3)}${aus};`;vor=aus;}
fc+=`${vor}fade=t=in:st=0:d=0.5,fade=t=out:st=${(gesamt-0.7).toFixed(3)}:d=0.7[v]`;
const stumm=path.join(TMP,'stumm.mp4');
ff([...teile.flatMap(t=>['-i',t.o]),'-filter_complex',fc,'-map','[v]','-t',gesamt.toFixed(3),...enc,stumm]);
// Untertitel einbrennen (in Gruppen zu 20, damit die Filterkette klein bleibt)
let quelle=stumm;
for(let g=0;g<uts.length;g+=20){
  const grp=uts.slice(g,g+20);let f2='[0:v]null[u0];';
  grp.forEach((u,i)=>{f2+=`[u${i}][${i+1}:v]overlay=0:0:enable='between(t,${u.a.toFixed(2)},${u.b.toFixed(2)})'[u${i+1}];`;});
  const o=path.join(TMP,`ut-${g}.mp4`);
  ff(['-i',quelle,...grp.flatMap((u,i)=>['-i',path.join(TAF,utName(g+i)+'.png')]),'-filter_complex',f2.replace(/;$/,''),'-map',`[u${grp.length}]`,...enc,o]);
  quelle=o;
}

// 6 · Ton: nur Stimme
const sprech=path.join(TMP,'sprecher.wav');
ff([...vo.flatMap(([kz])=>['-i',zeile[kz].datei]),'-filter_complex',
  vo.map(([kz,a],i)=>`[${i}:a]adelay=${Math.round(a*1000)}:all=1[s${i}]`).join(';')+';'+vo.map((_,i)=>`[s${i}]`).join('')+`amix=inputs=${vo.length}:normalize=0,highpass=f=70,acompressor=threshold=-24dB:ratio=2:attack=10:release=200,apad=whole_dur=${gesamt.toFixed(3)}`,
  '-t',gesamt.toFixed(3),sprech]);
const sI=messeI(sprech).I;const sprech16=path.join(TMP,'sprecher16.wav');
ff(['-i',sprech,'-af',`volume=${(-16-sI).toFixed(2)}dB,alimiter=limit=0.89:level=false:attack=3:release=60`,sprech16]);
const out=path.join(ZIEL,'dealpilot-erklaervideo-claude-chatgpt-v3c'+ENDE+'.mp4');
ff(['-i',quelle,'-i',sprech16,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',out]);
const m=messeI(out);
const jeZeile=vo.map(([kz,a])=>{const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-ss',a.toFixed(2),'-t',zeile[kz].d.toFixed(2),'-i',out,'-vn','-af','ebur128','-f','null','-'],{encoding:'utf8'});const x=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];return parseFloat(x[x.length-1][1]);});
const plan=segmente.map((s,i)=>`${beginn[i].toFixed(1).padStart(6)} s  ${s.name} (${s.dauer.toFixed(2)} s)${s.datei?'  '+s.datei+' ab '+s.start+' s':''}`);
fs.writeFileSync(path.join(ZIEL,'zeitplan-v3c'+ENDE+'.txt'),`Stil ${STIL}\n`+plan.join('\n')+`\nGesamt ${gesamt.toFixed(1)} s · Ton ${m.I} LUFS, Spitze ${m.TP} dBFS (ohne Musik)\n`+(verl.length?'Verlängert: '+verl.join(' · ')+'\n':'')+
  'Sprecher (Beginn, Länge, Lautheit im Film):\n'+vo.map(([kz,a],i)=>`${a.toFixed(1).padStart(6)} s  ${zeile[kz].d.toFixed(1)} s  ${jeZeile[i]} LUFS  ${kz}`).join('\n')+
  '\nUntertitel:\n'+uts.map(u=>`${u.a.toFixed(2).padStart(7)} bis ${u.b.toFixed(2).padStart(7)}  ${u.text}`).join('\n')+'\n');
fs.writeFileSync(path.join(ZIEL,'untertitel-v3c'+ENDE+'.srt'),uts.map((u,i)=>{const ts=(x)=>{const h=Math.floor(x/3600),mi=Math.floor(x%3600/60),s=Math.floor(x%60),ms=Math.round((x%1)*1000);return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(ms).padStart(3,'0')}`;};return `${i+1}\n${ts(u.a)} --> ${ts(u.b)}\n${u.text}\n`;}).join('\n'));
console.log(out,gesamt.toFixed(1)+' s',m.I+' LUFS',m.TP+' dBFS',verl.join(' · '));
