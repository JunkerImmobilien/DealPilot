// schnitt-claude-v2.mjs · „DealPilot für Claude und ChatGPT“, Fassung v2 (07.12.2026 abends)
// Marcels Wünsche: keine Musik, nur seine Stimme (Stimmklon), −16 LUFS ohne Sprünge zwischen den Zeilen, natürliche Pausen.
// Intro mit Herstellerlogos (Teil Vintro), neue Szenen Hilfe (L8, L9), Bauzinsen mit Websuche (L10), Tafel Skill und ViVi (Lvivi),
// Schluss mit Spruch (Vschluss). Szenen, Zeiten, Ausschnitte und Sprecherzeilen: claude-szenen-v2.json.
//   node schnitt-claude-v2.mjs [--fmt=916|45]     Tafeln rendern (Headless-Chrome Port 9333, cdp.mjs) und Film schneiden
//   node schnitt-claude-v2.mjs --nur-film          Tafeln nicht neu rendern
// halten = letztes Bild so viele s festhalten (Eingabe, wenn die Aufnahme danach wechselt). rand = weißer Rand um den Ausschnitt in px (Streifen). Segmentarten: eingabe (Frage wird getippt, schmales Loch), ansicht (großes Loch; passend:true = Loch in der Form des
// Ausschnitts, für einen flachen Streifen), tafel (Tafel ohne Aufnahme, teil = Teil in claude-film.html).
// Ist eine Sprecherzeile länger als ihre Szene, wird das letzte Segment der Szene verlängert (Meldung im Zeitplan).
import fs from 'fs';import path from 'path';import {execFileSync,spawnSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH=path.join(HIER,'..','D-roh');const ZIEL=path.join(HIER,'..','..','2026-12-07-claude-film');
const FMT=(process.argv.find(a=>a.startsWith('--fmt='))||'--fmt=916').slice(6);
const F45=FMT==='45';const W=1080,H=F45?1350:1920;const ENDE=F45?'-4x5':'-9x16';
const TAF=path.join(HIER,'tafeln','v2'+ENDE);const TMP=path.join(HIER,'film-tmp-v2'+ENDE);const TON=path.join(HIER,'ton-v2');
const ff=(a)=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit',cwd:HIER});
const dauerVon=(d)=>parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',d]).toString());
const ANSICHT=F45?{x:100,y:355,w:880,h:830}:{x:60,y:600,w:960,h:900};
const UEB=0.4; // Überblendung in s
const gerade=(v)=>2*Math.round(v/2);
const cfg=JSON.parse(fs.readFileSync(path.join(HIER,'claude-szenen-v2.json'),'utf8'));
fs.rmSync(TMP,{recursive:true,force:true});fs.mkdirSync(TMP,{recursive:true});

// 1 · Sprecherzeilen: Stille vorn und hinten weg, jede Zeile einzeln auf −18 LUFS (keine Sprünge), 48 kHz Stereo
function messeI(datei){const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',datei,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
  const m=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];const p=[...r.stderr.matchAll(/Peak:\s+(-?[0-9.]+) dBFS/g)];
  return {I:parseFloat(m[m.length-1][1]),TP:p.length?parseFloat(p[p.length-1][1]):null};}
const zeile={};
for(const [k,z] of Object.entries(cfg.sprecher.zeilen)){
  const roh=path.join(TON,z.datei);const o=path.join(TMP,'z-'+k+'.wav');
  const kl=path.join(TMP,'z-'+k+'-roh.wav');
  ff(['-i',roh,'-af','aresample=48000,aformat=channel_layouts=stereo,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,afade=t=in:d=0.02',kl]);
  const {I}=messeI(kl);
  ff(['-i',kl,'-af',`volume=${(-18-I).toFixed(2)}dB`,o]);
  zeile[k]={datei:o,d:dauerVon(o),I};
}

// 2 · Segmente und Geometrie
function loch(s){
  if(s.art==='eingabe'){const cw=s.breite||s.ausschnitt.w;const k=ANSICHT.w/cw;const h=gerade(s.ausschnitt.h*k);return {x:ANSICHT.x,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w:ANSICHT.w,h};}
  if(s.art==='ansicht'&&s.passend){const r=s.rand||0;const h=gerade((s.ausschnitt.h+2*r)*ANSICHT.w/(s.ausschnitt.w+2*r));return {x:ANSICHT.x,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w:ANSICHT.w,h};}
  return ANSICHT;
}
const PAUSE=cfg.pause_nach_zeile||0.7;const verl=[];
// Szene passt sich der Zeile an: Platz bis zum Beginn der nächsten Szene = Summe der Dauern − UEB je Segment
for(const sz of cfg.szenen){
  const z=zeile[sz.ton];const platz=sz.segmente.reduce((s,g)=>s+g.dauer,0)-UEB*sz.segmente.length;const noetig=sz.ab+z.d+PAUSE;
  if(noetig>platz+0.01){const g=sz.segmente[sz.segmente.length-1];const plus=+(noetig-platz).toFixed(2);g.dauer=+(g.dauer+plus).toFixed(2);verl.push(`${sz.teil}: letztes Segment +${plus} s`);}
}
const segmente=[];cfg.szenen.forEach(sz=>sz.segmente.forEach((s,i)=>segmente.push({...s,teil:s.teil||sz.teil,name:sz.teil+'-'+(i+1)+'-'+s.art,L:loch(s)})));
// Rohlänge prüfen
for(const s of segmente){if(s.art==='tafel')continue;const lang=dauerVon(path.join(ROH,s.datei));const bis=s.start+(s.dauer-(s.halten||0))*(s.tempo||1);
  if(bis>lang-0.05)throw new Error(`${s.name}: braucht Rohmaterial bis ${bis.toFixed(2)} s, ${s.datei} hat ${lang.toFixed(2)} s`);}
const DI=Math.max(cfg.intro.dauer,cfg.intro.ab+zeile[cfg.intro.ton].d+PAUSE+UEB);
const DS=Math.max(cfg.schluss.dauer,cfg.schluss.ab+zeile[cfg.schluss.ton].d+1.6);

// 3 · Tafeln
if(!process.argv.includes('--nur-film')){
  const {verbinde}=await import('./cdp.mjs');const {cdp,ev,warte,ws}=await verbinde();
  fs.mkdirSync(TAF,{recursive:true});
  await cdp('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const auftraege=[['intro','teil=Vintro'],['schluss','teil=Vschluss'],...segmente.map(s=>[s.name,s.art==='tafel'?`teil=${s.teil}`:`teil=${s.teil}&art=${s.art}&lx=${s.L.x}&ly=${s.L.y}&lw=${s.L.w}&lh=${s.L.h}`])];
  for(const [name,q] of auftraege){
    await cdp('Page.navigate',{url:'file:///'+path.join(HIER,'claude-film.html').replace(/\\/g,'/')+'?'+q+(F45?'&fmt=45':'')+'&r='+Date.now()});
    let st=null;for(let k=0;k<80&&!st;k++){await warte(150);st=await ev('window.FERTIG||null');}await warte(400);
    const b=await cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:W,height:H,scale:1}});
    fs.writeFileSync(path.join(TAF,name+'.png'),Buffer.from(b.result.data,'base64'));console.log('Tafel',name);
  }
  ws.close();
}

// 4 · Bild
const enc=['-c:v','libx264','-crf','18','-preset','slow','-pix_fmt','yuv420p','-r','30'];
const teile=[];
const standbild=(png,d,name)=>{const o=path.join(TMP,name+'.mp4');ff(['-loop','1','-t',String(d),'-i',png,'-vf','format=yuv420p,fps=30',...enc,o]);teile.push({o,d,name});};
standbild(path.join(TAF,'intro.png'),DI,'00-intro');
segmente.forEach((s,i)=>{
  const nr=String(i+1).padStart(2,'0');
  if(s.art==='tafel'){standbild(path.join(TAF,s.name+'.png'),s.dauer,nr+'-'+s.name);return;}
  const o=path.join(TMP,nr+'-'+s.name+'.mp4');const roh=path.join(ROH,s.datei);
  const a=s.ausschnitt,L=s.L,t=s.tempo||1,d=s.dauer;
  const ha=s.halten||0;const vf=[`setpts=(PTS-STARTPTS)/${t}`];
  (s.verdecken||[]).forEach(v=>vf.push(`delogo=x=${v.x}:y=${v.y}:w=${v.w}:h=${v.h}`));
  vf.push(`crop=${a.w}:${a.h}:${a.x}:${a.y}`);
  const r=s.rand||0;let aw=a.w,ah=a.h;if(r){vf.push(`pad=${a.w+2*r}:${a.h+2*r}:${r}:${r}:white`);aw+=2*r;ah+=2*r;}
  if(s.art==='eingabe'){if(s.breite)vf.push(`pad=${s.breite}:${a.h}:0:0:white`);vf.push(`scale=${L.w}:${L.h}:flags=lanczos`);}
  else{const k=Math.max(L.w/aw,L.h/ah);vf.push(`scale=${gerade(aw*k)}:${gerade(ah*k)}:flags=lanczos`,`crop=${L.w}:${L.h}`);}
  if(ha)vf.push(`tpad=stop_mode=clone:stop_duration=${ha+0.2}`);
  ff(['-ss',String(s.start),'-t',String((d-ha)*t+0.2),'-i',roh,'-i',path.join(TAF,s.name+'.png'),'-filter_complex',
    `color=c=0x050505:s=${W}x${H}:r=30:d=${d}[g];[0:v]${vf.join(',')},fps=30[v];[g][v]overlay=${L.x}:${L.y}:shortest=1[b];[b][1:v]overlay=0:0,trim=duration=${d}`,
    '-an',...enc,o]);
  teile.push({o,d,name:s.name});
});
standbild(path.join(TAF,'schluss.png'),DS,'99-schluss');
const ein=[];teile.forEach(t=>ein.push('-i',t.o));
let fc='';let off=0;
teile.forEach((t,i)=>{fc+=`[${i}:v]settb=AVTB,fps=30,format=yuv420p[t${i}];`;});
let vor='[t0]';
for(let i=1;i<teile.length;i++){off+=teile[i-1].d-UEB;const aus=i===teile.length-1?'[x]':`[x${i}]`;fc+=`${vor}[t${i}]xfade=transition=fade:duration=${UEB}:offset=${off.toFixed(3)}${aus};`;vor=aus;}
const gesamt=teile.reduce((s,t)=>s+t.d,0)-UEB*(teile.length-1);
fc+=`[x]fade=t=in:st=0:d=0.5,fade=t=out:st=${(gesamt-0.6).toFixed(3)}:d=0.6[v]`;
const stumm=path.join(TMP,'stumm.mp4');
ff([...ein,'-filter_complex',fc,'-map','[v]','-t',gesamt.toFixed(3),...enc,stumm]);

// 5 · Ton: nur Stimme. Zeilen an den Szenenbeginn, sanfte Kompression, gesamt −16 LUFS, Spitze ≤ −1 dBTP
const beginn=[];{let z=0;teile.forEach(t=>{beginn.push(z);z+=t.d-UEB;});}
const vo=[[cfg.intro.ton,beginn[0]+cfg.intro.ab]];
let k=1;cfg.szenen.forEach(sz=>{vo.push([sz.ton,beginn[k]+sz.ab]);k+=sz.segmente.length;});
vo.push([cfg.schluss.ton,beginn[teile.length-1]+cfg.schluss.ab]);
// Abstand prüfen: keine Zeile darf in die nächste laufen
for(let i=1;i<vo.length;i++){const ende=vo[i-1][1]+zeile[vo[i-1][0]].d;if(ende+0.3>vo[i][1])throw new Error(`Zeile ${vo[i-1][0]} endet ${ende.toFixed(2)} s, ${vo[i][0]} beginnt ${vo[i][1].toFixed(2)} s`);}
const sprech=path.join(TMP,'sprecher.wav');
ff([...vo.flatMap(([kz])=>['-i',zeile[kz].datei]),'-filter_complex',
  vo.map(([kz,a],i)=>`[${i}:a]adelay=${Math.round(a*1000)}:all=1[s${i}]`).join(';')+';'+vo.map((_,i)=>`[s${i}]`).join('')+`amix=inputs=${vo.length}:normalize=0,highpass=f=70,acompressor=threshold=-24dB:ratio=2:attack=10:release=200,apad=whole_dur=${gesamt.toFixed(3)}`,
  '-t',gesamt.toFixed(3),sprech]);
const sI=messeI(sprech).I;const sprech16=path.join(TMP,'sprecher16.wav');
ff(['-i',sprech,'-af',`volume=${(-16-sI).toFixed(2)}dB,alimiter=limit=0.89:level=false:attack=3:release=60`,sprech16]);
const out=path.join(ZIEL,'dealpilot-claude-chatgpt-v2'+ENDE+'.mp4');
ff(['-i',stumm,'-i',sprech16,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',out]);
const m=messeI(out);
// je Zeile im fertigen Film gemessen (Momentanlautheit über die Zeile), damit Sprünge sichtbar werden
const jeZeile=vo.map(([kz,a])=>{const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-ss',a.toFixed(2),'-t',zeile[kz].d.toFixed(2),'-i',out,'-vn','-af','ebur128','-f','null','-'],{encoding:'utf8'});const x=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];return parseFloat(x[x.length-1][1]);});
const namen=[['Intro',DI],...segmente.map(s=>[s.name,s.dauer]),['Schluss',DS]];
const plan=namen.map(([n,d],i)=>`${beginn[i].toFixed(1).padStart(5)} s  ${n} (${(+d).toFixed(2)} s)`);
fs.writeFileSync(path.join(ZIEL,'zeitplan-v2'+ENDE+'.txt'),plan.join('\n')+`\nGesamt ${gesamt.toFixed(1)} s · Ton ${m.I} LUFS, Spitze ${m.TP} dBFS (ohne Musik)\n`+(verl.length?'Verlängert: '+verl.join(' · ')+'\n':'')+
  'Sprecher (Beginn, Länge, Lautheit im Film):\n'+vo.map(([kz,a],i)=>`${a.toFixed(1).padStart(5)} s  ${zeile[kz].d.toFixed(1)} s  ${jeZeile[i]} LUFS  ${cfg.sprecher.zeilen[kz].text}`).join('\n')+'\n');
console.log(out,gesamt.toFixed(1)+' s',m.I+' LUFS',m.TP+' dBFS',verl.join(' · '));
