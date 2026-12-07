// schnitt-claude-lang.mjs · „DealPilot für Claude und ChatGPT“, lange Fassung (07.12.2026)
// Je Szene im Wechsel: Eingabe (Frage wird getippt) und Ansicht, aus echten Claude-Aufnahmen in ../D-roh/lang-*.mp4.
//   node schnitt-claude-lang.mjs [--fmt=916|45]     Tafeln rendern (Headless-Chrome Port 9333, cdp.mjs) und Film schneiden
//   node schnitt-claude-lang.mjs --nur-film          Tafeln nicht neu rendern
// Szenen, Zeiten und Ausschnitte: claude-szenen-lang.json. Tafeln: claude-film.html (teil=Lintro, L1..L7, Lschluss).
// Übergänge: weiche Überblendung (xfade) zwischen allen Teilen, keine Musik (stille Tonspur für die Plattformen).
import fs from 'fs';import path from 'path';import {execFileSync,spawnSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH=path.join(HIER,'..','D-roh');const ZIEL=path.join(HIER,'..','D-dealpilot-meets-claude');
const FMT=(process.argv.find(a=>a.startsWith('--fmt='))||'--fmt=916').slice(6);
const F45=FMT==='45';const W=1080,H=F45?1350:1920;const ENDE=F45?'-45':'';
const TAF=path.join(HIER,'tafeln','lang'+ENDE);const TMP=path.join(HIER,'film-tmp-lang'+ENDE);
const ff=(a)=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit',cwd:HIER});
const ANSICHT=F45?{x:100,y:355,w:880,h:830}:{x:60,y:600,w:960,h:900};
const UEB=0.4; // Überblendung in s
const gerade=(v)=>2*Math.round(v/2);
const cfg=JSON.parse(fs.readFileSync(path.join(HIER,'claude-szenen-lang.json'),'utf8'));

// Geometrie je Segment: Ansicht füllt das große Loch, Eingabe wird auf Lochbreite skaliert und mittig gesetzt
function loch(s){
  if(s.art!=='eingabe')return ANSICHT;
  const cw=s.breite||s.ausschnitt.w;const k=ANSICHT.w/cw;const h=gerade(s.ausschnitt.h*k);
  return {x:ANSICHT.x,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w:ANSICHT.w,h};
}
const segmente=[];cfg.szenen.forEach(sz=>sz.segmente.forEach((s,i)=>segmente.push({...s,teil:sz.teil,name:sz.teil+'-'+(i+1)+'-'+s.art,L:loch(s)})));

if(!process.argv.includes('--nur-film')){
  const {verbinde}=await import('./cdp.mjs');const {cdp,ev,warte,ws}=await verbinde();
  fs.mkdirSync(TAF,{recursive:true});
  await cdp('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const auftraege=[['intro','teil=Lintro'],['schluss','teil=Lschluss'],...segmente.map(s=>[s.name,`teil=${s.teil}&art=${s.art}&lx=${s.L.x}&ly=${s.L.y}&lw=${s.L.w}&lh=${s.L.h}`])];
  for(const [name,q] of auftraege){
    await cdp('Page.navigate',{url:'file:///'+path.join(HIER,'claude-film.html').replace(/\\/g,'/')+'?'+q+(F45?'&fmt=45':'')+'&r='+Date.now()});
    let st=null;for(let k=0;k<80&&!st;k++){await warte(150);st=await ev('window.FERTIG||null');}await warte(400);
    const b=await cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:W,height:H,scale:1}});
    fs.writeFileSync(path.join(TAF,name+'.png'),Buffer.from(b.result.data,'base64'));console.log('Tafel',name);
  }
  ws.close();
}

fs.rmSync(TMP,{recursive:true,force:true});fs.mkdirSync(TMP);
const enc=['-c:v','libx264','-crf','18','-preset','slow','-pix_fmt','yuv420p','-r','30'];
const teile=[];
const standbild=(png,d,name)=>{const o=path.join(TMP,name+'.mp4');ff(['-loop','1','-t',String(d),'-i',png,'-vf','format=yuv420p,fps=30',...enc,o]);teile.push({o,d});};
const DI=(cfg.intro&&cfg.intro.dauer)||3.6,DS=(cfg.schluss&&cfg.schluss.dauer)||4.6;
standbild(path.join(TAF,'intro.png'),DI,'00-intro');
segmente.forEach((s,i)=>{
  const o=path.join(TMP,String(i+1).padStart(2,'0')+'-'+s.name+'.mp4');const roh=path.join(ROH,s.datei);
  if(!fs.existsSync(roh))throw new Error('Rohdatei fehlt: '+roh);
  const a=s.ausschnitt,L=s.L,t=s.tempo||1,d=s.dauer;
  const vf=[`setpts=(PTS-STARTPTS)/${t}`];
  (s.verdecken||[]).forEach(v=>vf.push(`delogo=x=${v.x}:y=${v.y}:w=${v.w}:h=${v.h}`));
  vf.push(`crop=${a.w}:${a.h}:${a.x}:${a.y}`);
  if(s.art==='eingabe'){
    if(s.breite)vf.push(`pad=${s.breite}:${a.h}:0:0:white`);
    vf.push(`scale=${L.w}:${L.h}:flags=lanczos`);
  }else{
    const k=Math.max(L.w/a.w,L.h/a.h);vf.push(`scale=${gerade(a.w*k)}:${gerade(a.h*k)}:flags=lanczos`,`crop=${L.w}:${L.h}`);
  }
  ff(['-ss',String(s.start),'-t',String(d*t+0.2),'-i',roh,'-i',path.join(TAF,s.name+'.png'),'-filter_complex',
    `color=c=0x050505:s=${W}x${H}:r=30:d=${d}[g];[0:v]${vf.join(',')},fps=30[v];[g][v]overlay=${L.x}:${L.y}:shortest=1[b];[b][1:v]overlay=0:0,trim=duration=${d}`,
    '-an',...enc,o]);
  teile.push({o,d});
});
standbild(path.join(TAF,'schluss.png'),DS,'99-schluss');

// Überblendungskette
const ein=[];teile.forEach(t=>ein.push('-i',t.o));
let fc='';let off=0;let vor='[0:v]';
teile.forEach((t,i)=>{fc+=`[${i}:v]settb=AVTB,fps=30,format=yuv420p[t${i}];`;});
vor='[t0]';
for(let i=1;i<teile.length;i++){off+=teile[i-1].d-UEB;const aus=i===teile.length-1?'[x]':`[x${i}]`;fc+=`${vor}[t${i}]xfade=transition=fade:duration=${UEB}:offset=${off.toFixed(3)}${aus};`;vor=aus;}
const gesamt=teile.reduce((s,t)=>s+t.d,0)-UEB*(teile.length-1);
fc+=`[x]fade=t=in:st=0:d=0.5,fade=t=out:st=${(gesamt-0.6).toFixed(3)}:d=0.6[v]`;
const stumm=path.join(TMP,'stumm.mp4');
ff([...ein,'-filter_complex',fc,'-map','[v]','-t',gesamt.toFixed(3),'-c:v','libx264','-crf','18','-preset','slow','-pix_fmt','yuv420p','-r','30',stumm]);
const basis=path.join(ZIEL,'D-film-dealpilot-claude-chatgpt-lang'+ENDE);
// Fassung ohne Musik und Stimme (stille Tonspur), falls Marcel eigene Musik in der Plattform legt
ff(['-i',stumm,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-map','0:v','-map','1:a','-t',gesamt.toFixed(3),'-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',basis+'-ohne-ton.mp4']);
// Zeitachse: Beginn jedes Teils (Überblendungen abgezogen)
const beginn=[];{let z=0;teile.forEach(t=>{beginn.push(z);z+=t.d-UEB;});}
// Ton: Sprecher (Marcels Stimmklon) je Szene + Musik mit Ducking, Ziel -16 LUFS
const TON=path.join(HIER,'ton-lang');
function messeI(datei){const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',datei,'-af','ebur128','-f','null','-'],{encoding:'utf8'});const m=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];return parseFloat(m[m.length-1][1]);}
const vo=[];// [datei, ab in s]
vo.push([cfg.intro.ton,beginn[0]+cfg.intro.ab]);
let k=1;cfg.szenen.forEach(sz=>{vo.push([sz.ton,beginn[k]+sz.ab]);k+=sz.segmente.length;});
vo.push([cfg.schluss.ton,beginn[teile.length-1]+cfg.schluss.ab]);
const sprech=path.join(TMP,'sprecher.wav');
ff([...vo.flatMap(([d])=>['-i',path.join(TON,d)]),'-filter_complex',
  vo.map(([d,a],i)=>`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(a*1000)}:all=1[s${i}]`).join(';')+';'+vo.map((_,i)=>`[s${i}]`).join('')+`amix=inputs=${vo.length}:normalize=0,highpass=f=70,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=150,apad=whole_dur=${gesamt.toFixed(3)}`,
  '-t',gesamt.toFixed(3),sprech]);
const sI=messeI(sprech);const sprech16=path.join(TMP,'sprecher16.wav');
ff(['-i',sprech,'-af',`volume=${(-16-sI).toFixed(2)}dB`,sprech16]);
const M=cfg.musik;const mix=path.join(TMP,'mix.wav');
ff(['-i',sprech16,'-i',path.join(TON,M.datei),'-filter_complex',
  `[0:a]asplit=2[v][sc];[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${gesamt.toFixed(3)},volume=${M.pegel_db}dB,afade=t=in:st=0:d=1.5,afade=t=out:st=${(gesamt-3).toFixed(3)}:d=3[m];[m][sc]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=600[md];[v][md]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=false`,
  '-t',gesamt.toFixed(3),mix]);
const mI=messeI(mix);const mix16=path.join(TMP,'mix16.wav');
ff(['-i',mix,'-af',`volume=${(-16-mI).toFixed(2)}dB,alimiter=limit=0.89:level=false`,mix16]);
const out=basis+'.mp4';
ff(['-i',stumm,'-i',mix16,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',out]);
const endI=messeI(out);
// Zeitplan für den Bericht
const namen=[['Intro',DI],...segmente.map(s=>[s.name,s.dauer]),['Schluss',DS]];
const plan=namen.map(([n,d],i)=>`${beginn[i].toFixed(1).padStart(5)} s  ${n} (${d} s)`);
fs.writeFileSync(basis+'-zeitplan.txt',plan.join('\n')+`\nGesamt ${gesamt.toFixed(1)} s · Ton ${endI} LUFS\nSprecher:\n`+vo.map(([d,a])=>`${a.toFixed(1).padStart(5)} s  ${d}  ${cfg.sprecher.texte[d]}`).join('\n')+'\n');
console.log(out,gesamt.toFixed(1)+' s',endI+' LUFS');
