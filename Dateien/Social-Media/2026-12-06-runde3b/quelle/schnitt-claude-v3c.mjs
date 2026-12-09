// schnitt-claude-v3c.mjs · „DealPilot für Claude und ChatGPT“, Fassung v3c (08.12.2026), abgeleitet aus schnitt-claude-v3b.mjs
// v3c, Marcel 08.12.2026: „Im v3b-Werbefilm … wurde die Vertonung nicht gemacht, da spricht er Claude ganz falsch aus … Echtdaten drin,
// die Straße zum Teil ausgrauen“. → Sprecherzeilen v00, v10, v12 neu (claude-szenen-v3c.json, ton-v3c), Rohclips mit Milchglas über
// echten Anschriften aus D-roh-v3c (adressen-finden.mjs + milchglas-anwenden.mjs), Untertitel als SRT, Ausgabe 2026-12-07-claude-film/v3c.
// Design wie v3b (tafeln-v3b.html, Stil a hell).
//   node schnitt-claude-v3c.mjs [--fmt=916|45] [--stil=a|b] [--nur-film] [--vorschau=<ordner>]
// ── Kopf v3b ──
// schnitt-claude-v3b.mjs · „DealPilot für Claude und ChatGPT“, Fassung v3b (08.12.2026), abgeleitet aus schnitt-claude-v3.mjs
// v3b, Marcel 08.12.2026: „Aussprache Claude Nummer 6 und Werbung Nummer 4 und das helle Design ist cool. Beim Intro nach den Logos von
// ChatGPT und Claude mit ‚Frag Claude..‘ dazwischen 2 Zeilen Abstand. Schluss: Logo von DealPilot größer.“ → tafeln-v3b.html,
// claude-szenen-v3b.json (Sprecherzeilen ton-v3b), Ausgabe 2026-12-07-claude-film/v3b. Stil a (hell) ist der Standard.
// Fassung v3 (08.12.2026)
// Marcel 08.12.2026: „er sagt am ende auf deal minus pilot.immo das ist falsch und wir können jetzt auch www.dealpilot.immo auf
// die werbung schreiben und er spricht claude falsch aus. design könnte auch etwas frischer sein“.
// Gegenüber v2: Tafeln aus tafeln-v3b.html (stil=a hell / stil=b Obsidian), Einblendungen der Tafeln als Bildfolge (0 bis 1,6 s),
// sanfter Zoom (rund 3,5 %) auf jede Ansicht der Claude-Aufnahme, www.dealpilot.immo groß im Schluss und dezent im Intro,
// Sprecherzeilen v00, v10, v12 neu (claude-szenen-v3b.json).
//   node schnitt-claude-v3b.mjs [--fmt=916|45] [--stil=a|b]      Tafeln rendern (Headless-Chrome Port 9333, cdp.mjs) und Film schneiden
//   node schnitt-claude-v3b.mjs --nur-film                        Tafeln nicht neu rendern
//   node schnitt-claude-v3b.mjs --vorschau=<ordner>               nur Standbilder (Intro, Quick-Check-Szene mit Aufnahme, Schluss)
import fs from 'fs';import path from 'path';import {execFileSync,spawnSync} from 'child_process';
const HIER=path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/,'$1');
const ROH0=path.join(HIER,'..','D-roh'),ROH1=path.join(HIER,'..','D-roh-v3c');
// Rohclip mit Milchglas (D-roh-v3c), wo eine echte Anschrift zu sehen ist, sonst das Original
const roh=(d)=>fs.existsSync(path.join(ROH1,d))?path.join(ROH1,d):path.join(ROH0,d);const ZIEL=path.join(HIER,'..','..','2026-12-07-claude-film','v3c');
const arg=(n,d)=>{const a=process.argv.find(x=>x.startsWith('--'+n+'='));return a?a.slice(n.length+3):d;};
const FMT=arg('fmt','916');const STIL=arg('stil','a');const VORSCHAU=arg('vorschau',null);
const F45=FMT==='45';const W=1080,H=F45?1350:1920;const ENDE=F45?'-4x5':'-9x16';
const TAF=path.join(HIER,'tafeln','v3c-'+STIL+ENDE);const TMP=path.join(HIER,'film-tmp-v3c'+ENDE);
const ff=(a)=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit',cwd:HIER,maxBuffer:1<<26});
const dauerVon=(d)=>parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',d]).toString());
const ANSICHT=F45?{x:100,y:355,w:880,h:830}:{x:60,y:600,w:960,h:900};
const UEB=0.4;const ANIM=1.6;const FPS=30;const ZOOM=0.0175; // Zoom je Seite über die ganze Ansicht
const gerade=(v)=>2*Math.round(v/2);
const cfg=JSON.parse(fs.readFileSync(path.join(HIER,'claude-szenen-v3c.json'),'utf8'));
const tafelUrl=(q,t)=>'file:///'+path.join(HIER,'tafeln-v3b.html').replace(/\\/g,'/')+'?'+q+'&fmt='+FMT+'&stil='+STIL+(t!=null?'&t='+t.toFixed(3):'')+'&r='+Date.now();

function messeI(datei){const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',datei,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
  const m=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];const p=[...r.stderr.matchAll(/Peak:\s+(-?[0-9.]+) dBFS/g)];
  return {I:parseFloat(m[m.length-1][1]),TP:p.length?parseFloat(p[p.length-1][1]):null};}
fs.rmSync(TMP,{recursive:true,force:true});fs.mkdirSync(TMP,{recursive:true});

// 1 · Sprecherzeilen (wie v2): Stille weg, jede Zeile −18 LUFS
const zeile={};
for(const [k,z] of Object.entries(cfg.sprecher.zeilen)){
  const roh=path.join(HIER,z.datei);const o=path.join(TMP,'z-'+k+'.wav');const kl=path.join(TMP,'z-'+k+'-roh.wav');
  ff(['-i',roh,'-af','aresample=48000,aformat=channel_layouts=stereo,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,afade=t=in:d=0.02',kl]);
  const {I}=messeI(kl);ff(['-i',kl,'-af',`volume=${(-18-I).toFixed(2)}dB`,o]);zeile[k]={datei:o,d:dauerVon(o),I};
}

// 2 · Segmente und Geometrie (wie v2)
function loch(s){
  if(s.art==='eingabe'){const cw=s.breite||s.ausschnitt.w;const k=ANSICHT.w/cw;const h=gerade(s.ausschnitt.h*k);return {x:ANSICHT.x,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w:ANSICHT.w,h};}
  if(s.art==='ansicht'&&s.passend){const r=s.rand||0;const h=gerade((s.ausschnitt.h+2*r)*ANSICHT.w/(s.ausschnitt.w+2*r));return {x:ANSICHT.x,y:gerade(ANSICHT.y+(ANSICHT.h-h)/2),w:ANSICHT.w,h};}
  return ANSICHT;
}
const PAUSE=cfg.pause_nach_zeile||0.7;const verl=[];
for(const sz of cfg.szenen){
  const z=zeile[sz.ton];const platz=sz.segmente.reduce((s,g)=>s+g.dauer,0)-UEB*sz.segmente.length;const noetig=sz.ab+z.d+PAUSE;
  if(noetig>platz+0.01){const g=sz.segmente[sz.segmente.length-1];const plus=+(noetig-platz).toFixed(2);g.dauer=+(g.dauer+plus).toFixed(2);verl.push(`${sz.teil}: letztes Segment +${plus} s`);}
}
const segmente=[];cfg.szenen.forEach(sz=>sz.segmente.forEach((s,i)=>segmente.push({...s,teil:s.teil||sz.teil,name:sz.teil+'-'+(i+1)+'-'+s.art,L:loch(s),erstes:i===0})));
for(const s of segmente){if(s.art==='tafel')continue;const lang=dauerVon(roh(s.datei));let bis=s.start+(s.dauer-(s.halten||0))*(s.tempo||1);
  // reicht das Rohmaterial für eine verlängerte Szene nicht, wird das letzte Bild gehalten (v3: längere neue Sprecherzeile v10)
  if(bis>lang-0.1){const mehr=+((bis-(lang-0.1))/(s.tempo||1)).toFixed(2);s.halten=+((s.halten||0)+mehr).toFixed(2);verl.push(`${s.name}: letztes Bild ${mehr} s gehalten`);bis=s.start+(s.dauer-s.halten)*(s.tempo||1);}
  if(bis>lang-0.05)throw new Error(`${s.name}: braucht Rohmaterial bis ${bis.toFixed(2)} s, ${s.datei} hat ${lang.toFixed(2)} s`);}
const DI=Math.max(cfg.intro.dauer,cfg.intro.ab+zeile[cfg.intro.ton].d+PAUSE+UEB);
const DS=Math.max(cfg.schluss.dauer,cfg.schluss.ab+zeile[cfg.schluss.ton].d+1.6);
const query=(s)=>s.art==='tafel'?`teil=${s.teil}`:`teil=${s.teil}&art=${s.art}&lx=${s.L.x}&ly=${s.L.y}&lw=${s.L.w}&lh=${s.L.h}`;
// Einblendung als Bildfolge: Intro, Schluss, Tafeln ohne Aufnahme und das erste Segment jeder Szene (Kapitel-Chip, Überschrift, Frage)
const animiert=(name,s)=>name==='intro'||name==='schluss'||(s&&(s.art==='tafel'||s.erstes));

// 3 · Tafeln
async function rendere(auftraege){
  const {verbinde}=await import('./cdp.mjs');const {cdp,ev,warte,ws}=await verbinde();
  await cdp('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const schuss=async(q,t,datei)=>{await cdp('Page.navigate',{url:tafelUrl(q,t)});
    let st=null;for(let k=0;k<80&&!st;k++){await warte(60);st=await ev('window.FERTIG||null');}await warte(60);
    const b=await cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:W,height:H,scale:1}});fs.writeFileSync(datei,Buffer.from(b.result.data,'base64'));};
  for(const [name,q,anim] of auftraege){
    await schuss(q,null,path.join(TAF,name+'.png'));
    if(anim){const dir=path.join(TAF,name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
      for(let i=0;i<=Math.round(ANIM*FPS);i++)await schuss(q,i/FPS,path.join(dir,'f'+String(i).padStart(3,'0')+'.png'));}
    console.log('Tafel',name,anim?'(Einblendung)':'');
  }
  ws.close();
}
const auftraege=[['intro','teil=Vintro',true],['schluss','teil=Vschluss',true],...segmente.map(s=>[s.name,query(s),animiert(s.name,s)])];

// Ausschnitt der Aufnahme als Filterkette (für Film und Vorschau gleich)
function aufnahmeFilter(s){
  const a=s.ausschnitt,L=s.L,t=s.tempo||1,d=s.dauer,ha=s.halten||0;const vf=[`setpts=(PTS-STARTPTS)/${t}`];
  (s.verdecken||[]).forEach(v=>vf.push(`delogo=x=${v.x}:y=${v.y}:w=${v.w}:h=${v.h}`));
  vf.push(`crop=${a.w}:${a.h}:${a.x}:${a.y}`);
  const r=s.rand||0;let aw=a.w,ah=a.h;if(r){vf.push(`pad=${a.w+2*r}:${a.h+2*r}:${r}:${r}:white`);aw+=2*r;ah+=2*r;}
  if(s.art==='eingabe'){if(s.breite)vf.push(`pad=${s.breite}:${a.h}:0:0:white`);vf.push(`scale=${L.w}:${L.h}:flags=lanczos`);}
  else{const k=Math.max(L.w/aw,L.h/ah);vf.push(`scale=${gerade(aw*k)}:${gerade(ah*k)}:flags=lanczos`,`crop=${L.w}:${L.h}`);}
  if(ha)vf.push(`tpad=stop_mode=clone:stop_duration=${ha+0.2}`);
  vf.push(`fps=${FPS}`);
  if(s.art==='ansicht'){const Z=`(${ZOOM}*in/${Math.round(d*FPS)})`;
    vf.push(`perspective=x0='W*${Z}':y0='H*${Z}':x1='W-W*${Z}':y1='H*${Z}':x2='W*${Z}':y2='H-H*${Z}':x3='W-W*${Z}':y3='H-H*${Z}':interpolation=cubic:eval=frame`);}
  return vf;
}

if(VORSCHAU){
  // Standbilder für die Designwahl: Intro, Quick-Check (Eingabe und Ansicht mit echtem Bild der Aufnahme), Schluss
  fs.mkdirSync(TAF,{recursive:true});fs.mkdirSync(VORSCHAU,{recursive:true});
  const q3=segmente.filter(s=>s.teil==='L3');
  await rendere([['intro','teil=Vintro',false],['schluss','teil=Vschluss',false],...q3.slice(0,2).map(s=>[s.name,query(s),false])]);
  const tag=`${STIL}${ENDE}`;
  fs.copyFileSync(path.join(TAF,'intro.png'),path.join(VORSCHAU,`${tag}-1-intro.png`));
  q3.slice(0,2).forEach((s,i)=>{const mitte=s.start+(s.dauer-(s.halten||0))*(s.tempo||1)*(s.art==='eingabe'?1:0.8)-0.2;
    ff(['-ss',mitte.toFixed(2),'-i',roh(s.datei),'-i',path.join(TAF,s.name+'.png'),'-filter_complex',
      `color=c=white:s=${W}x${H}:d=1[g];[0:v]${aufnahmeFilter({...s,tempo:1,halten:0}).filter(f=>!f.startsWith('perspective')&&!f.startsWith('setpts')).join(',')}[v];[g][v]overlay=${s.L.x}:${s.L.y}[b];[b][1:v]overlay=0:0`,
      '-update','1','-frames:v','4',path.join(VORSCHAU,`${tag}-${2+i}-szene-quickcheck-${s.art}.png`)]);});
  fs.copyFileSync(path.join(TAF,'schluss.png'),path.join(VORSCHAU,`${tag}-4-schluss.png`));
  console.log('Vorschau',VORSCHAU,tag);process.exit(0);
}
if(!process.argv.includes('--nur-film')){fs.rmSync(TAF,{recursive:true,force:true});fs.mkdirSync(TAF,{recursive:true});await rendere(auftraege);}

// 4 · Bild
const enc=['-c:v','libx264','-crf','18','-preset','slow','-pix_fmt','yuv420p','-r',String(FPS)];
// Tafel als Eingang: mit Einblendung die Bildfolge, danach letztes Bild gehalten; sonst Standbild
const tafelEin=(name,d)=>{const dir=path.join(TAF,name);return fs.existsSync(dir)
  ?{ein:['-framerate',String(FPS),'-i',path.join(dir,'f%03d.png')],f:`tpad=stop_mode=clone:stop_duration=${d+1},trim=duration=${d},setpts=PTS-STARTPTS`}
  :{ein:['-loop','1','-framerate',String(FPS),'-t',String(d+0.5),'-i',path.join(TAF,name+'.png')],f:`trim=duration=${d},setpts=PTS-STARTPTS`};};
const teile=[];
const standbild=(name,d,nr)=>{const o=path.join(TMP,nr+'-'+name+'.mp4');const te=tafelEin(name,d);
  ff([...te.ein,'-filter_complex',`color=c=0x050505:s=${W}x${H}:r=${FPS}:d=${d}[g];[0:v]${te.f}[t];[g][t]overlay=0:0:shortest=1,format=yuv420p`,...enc,'-t',String(d),o]);teile.push({o,d,name});};
standbild('intro',DI,'00');
segmente.forEach((s,i)=>{
  const nr=String(i+1).padStart(2,'0');
  if(s.art==='tafel'){standbild(s.name,s.dauer,nr);return;}
  const o=path.join(TMP,nr+'-'+s.name+'.mp4');const t=s.tempo||1,d=s.dauer,ha=s.halten||0;const te=tafelEin(s.name,d);
  ff(['-ss',String(s.start),'-t',String((d-ha)*t+0.2),'-i',roh(s.datei),...te.ein,'-filter_complex',
    `color=c=0x050505:s=${W}x${H}:r=${FPS}:d=${d}[g];[0:v]${aufnahmeFilter(s).join(',')}[v];[g][v]overlay=${s.L.x}:${s.L.y}:eof_action=repeat[b];[1:v]${te.f}[t];[b][t]overlay=0:0,trim=duration=${d}`,
    '-an',...enc,o]);
  teile.push({o,d,name:s.name});
});
standbild('schluss',DS,'99');
const ein=[];teile.forEach(t=>ein.push('-i',t.o));
let fc='';let off=0;teile.forEach((t,i)=>{fc+=`[${i}:v]settb=AVTB,fps=${FPS},format=yuv420p[t${i}];`;});
let vor='[t0]';
for(let i=1;i<teile.length;i++){off+=teile[i-1].d-UEB;const aus=i===teile.length-1?'[x]':`[x${i}]`;fc+=`${vor}[t${i}]xfade=transition=fade:duration=${UEB}:offset=${off.toFixed(3)}${aus};`;vor=aus;}
const gesamt=teile.reduce((s,t)=>s+t.d,0)-UEB*(teile.length-1);
fc+=`[x]fade=t=in:st=0:d=0.4,fade=t=out:st=${(gesamt-0.6).toFixed(3)}:d=0.6[v]`;
const stumm=path.join(TMP,'stumm.mp4');
ff([...ein,'-filter_complex',fc,'-map','[v]','-t',gesamt.toFixed(3),...enc,stumm]);

// 5 · Ton (wie v2): nur Stimme, gesamt −16 LUFS, Spitze ≤ −1 dBTP
const beginn=[];{let z=0;teile.forEach(t=>{beginn.push(z);z+=t.d-UEB;});}
const vo=[[cfg.intro.ton,beginn[0]+cfg.intro.ab]];
let k=1;cfg.szenen.forEach(sz=>{vo.push([sz.ton,beginn[k]+sz.ab]);k+=sz.segmente.length;});
vo.push([cfg.schluss.ton,beginn[teile.length-1]+cfg.schluss.ab]);
for(let i=1;i<vo.length;i++){const ende=vo[i-1][1]+zeile[vo[i-1][0]].d;if(ende+0.3>vo[i][1])throw new Error(`Zeile ${vo[i-1][0]} endet ${ende.toFixed(2)} s, ${vo[i][0]} beginnt ${vo[i][1].toFixed(2)} s`);}
const sprech=path.join(TMP,'sprecher.wav');
ff([...vo.flatMap(([kz])=>['-i',zeile[kz].datei]),'-filter_complex',
  vo.map(([kz,a],i)=>`[${i}:a]adelay=${Math.round(a*1000)}:all=1[s${i}]`).join(';')+';'+vo.map((_,i)=>`[s${i}]`).join('')+`amix=inputs=${vo.length}:normalize=0,highpass=f=70,acompressor=threshold=-24dB:ratio=2:attack=10:release=200,apad=whole_dur=${gesamt.toFixed(3)}`,
  '-t',gesamt.toFixed(3),sprech]);
const sI=messeI(sprech).I;const sprech16=path.join(TMP,'sprecher16.wav');
ff(['-i',sprech,'-af',`volume=${(-16-sI).toFixed(2)}dB,alimiter=limit=0.89:level=false:attack=3:release=60`,sprech16]);
fs.mkdirSync(ZIEL,{recursive:true});
const out=path.join(ZIEL,'dealpilot-claude-chatgpt-v3c'+ENDE+'.mp4');
ff(['-i',stumm,'-i',sprech16,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',out]);
const m=messeI(out);
const jeZeile=vo.map(([kz,a])=>{const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-ss',a.toFixed(2),'-t',zeile[kz].d.toFixed(2),'-i',out,'-vn','-af','ebur128','-f','null','-'],{encoding:'utf8'});const x=[...r.stderr.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)];return parseFloat(x[x.length-1][1]);});
const namen=[['Intro',DI],...segmente.map(s=>[s.name,s.dauer]),['Schluss',DS]];
const plan=namen.map(([n,d],i)=>`${beginn[i].toFixed(1).padStart(5)} s  ${n} (${(+d).toFixed(2)} s)`);
fs.writeFileSync(path.join(ZIEL,'zeitplan-v3c'+ENDE+'.txt'),`Stil ${STIL}\n`+plan.join('\n')+`\nGesamt ${gesamt.toFixed(1)} s · Ton ${m.I} LUFS, Spitze ${m.TP} dBFS (ohne Musik)\n`+(verl.length?'Verlängert: '+verl.join(' · ')+'\n':'')+
  'Sprecher (Beginn, Länge, Lautheit im Film):\n'+vo.map(([kz,a],i)=>`${a.toFixed(1).padStart(5)} s  ${zeile[kz].d.toFixed(1)} s  ${jeZeile[i]} LUFS  ${cfg.sprecher.zeilen[kz].text}`).join('\n')+'\n');
// Untertitel (SRT, nicht eingebrannt): je Sprecherzeile Sätze, Zeit nach Zeichenanteil
const ts=(x)=>{const h=Math.floor(x/3600),mi=Math.floor(x%3600/60),se=Math.floor(x%60),ms=Math.round((x%1)*1000)%1000;return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}:${String(se).padStart(2,'0')},${String(ms).padStart(3,'0')}`;};
const cues=[];vo.forEach(([kz,a])=>{const txt=cfg.sprecher.zeilen[kz].text;const s2=txt.match(/[^.?!]+(?:[.?!](?![a-z])|$)/g).map(x=>x.trim()).filter(Boolean);
  const gl=s2.reduce((q,x)=>q+x.length,0);let t0=a;s2.forEach(x=>{const d=zeile[kz].d*x.length/gl;cues.push([t0,t0+d,x]);t0+=d;});});
fs.writeFileSync(path.join(ZIEL,'untertitel-v3c'+ENDE+'.srt'),cues.map(([a,b,x],i)=>`${i+1}\n${ts(a)} --> ${ts(b)}\n${x}\n`).join('\n'));
console.log(out,gesamt.toFixed(1)+' s',m.I+' LUFS',m.TP+' dBFS',verl.join(' · '));
