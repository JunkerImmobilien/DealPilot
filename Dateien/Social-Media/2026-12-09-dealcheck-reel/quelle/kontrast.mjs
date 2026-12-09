// kontrast.mjs · WCAG-Kontrast der Texte im Bildaufbau (außerhalb der Karte) gegen den echten Hintergrund
// node kontrast.mjs <pfad-zur-seite?query> ...   (Pfad relativ zu diesem Ordner, z. B. dc.html?v=c1&f=story&m=still
//                                              oder ../quelle-a/hc.html?v=abend&f=feed&m=still)
// Je Text: Hintergrund ohne Text aufgenommen, 95. Perzentil der Leuchtdichte in seinem Rechteck, Textfarbe (bei
// Verlaufsschrift die dunkelste Stufe #b8932f, bei Alpha über dem Hintergrund gemischt). Ziel >= 4,5.
import fs from 'fs';import os from 'os';import path from 'path';import {execFileSync} from 'child_process';import {verbinde} from './cdp.mjs';
const {cdp,ev,warte,ws}=await verbinde();
const lin=(c)=>{c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);};
const L=(r,g,b)=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);
let gesamtMin=99;const zeilen=[];
for(const q of process.argv.slice(2)){
  const f=/f=feed/.test(q)?[1080,1350]:[1080,1920];
  await cdp('Emulation.setDeviceMetricsOverride',{width:f[0],height:f[1],deviceScaleFactor:1,mobile:false});
  const url='file:///'+path.resolve(q.split('?')[0]).replace(/\\/g,'/')+'?'+q.split('?')[1]+'&r='+Date.now();
  await cdp('Page.navigate',{url});
  let st=null;for(let k=0;k<80&&!st;k++){await warte(150);st=await ev('window.FERTIG||null');}await warte(600);
  const texte=JSON.parse(await ev(String.raw`(()=>{const aus='.karte,.seite,.fenster,.kachel,.hausgrund,.kq,.blk';const out=[];
   const els=[...document.querySelectorAll('#c *')].filter(e=>!e.closest(aus)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1)&&e.getBoundingClientRect().width>0);
   for(const e of els){const c=getComputedStyle(e);if(+c.opacity===0||c.visibility==='hidden')continue;let o=e,op=1;while(o&&o.id!=='c'){op*=+getComputedStyle(o).opacity;o=o.parentElement;}if(op<0.5)continue;
    const r=e.getBoundingClientRect();const verlauf=/text/.test(c.webkitBackgroundClip||c.backgroundClip)||c.webkitTextFillColor==='rgba(0, 0, 0, 0)';
    const m=(verlauf?'rgb(184, 147, 47)':c.color).match(/[\d.]+/g).map(Number);
    out.push({t:e.textContent.trim().slice(0,40),x:r.x,y:r.y,w:r.width,h:r.height,rgb:m.slice(0,3),a:(m[3]==null?1:m[3])*Math.min(1,op),fs:parseFloat(c.fontSize)});
    e.setAttribute('data-kx','1');if(verlauf)e.setAttribute('data-kv','1');}
   [...document.querySelectorAll('#c em')].filter(e=>{if(e.closest(aus))return false;let o=e,op=1;while(o&&o.id!=='c'){const c=getComputedStyle(o);if(c.display==='none'||c.visibility==='hidden')return false;op*=+c.opacity;o=o.parentElement;}return op>=0.5&&e.getBoundingClientRect().width>0;}).forEach(e=>{const r=e.getBoundingClientRect();out.push({t:'(Verlauf) '+e.textContent.trim().slice(0,30),x:r.x,y:r.y,w:r.width,h:r.height,rgb:[184,147,47],a:1,fs:parseFloat(getComputedStyle(e).fontSize)});e.setAttribute('data-kx','1');e.setAttribute('data-kv','1');});
   return JSON.stringify(out)})()`));
  await ev(`(()=>{const s=document.createElement('style');s.textContent='[data-kx]{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}[data-kv]{background:none!important}[data-kx] *{color:transparent!important;-webkit-text-fill-color:transparent!important}';document.head.appendChild(s);return 1})()`);await warte(300);
  const s=await cdp('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:f[0],height:f[1],scale:1}});
  const png=path.join(os.tmpdir(),'kx.png'),raw=path.join(os.tmpdir(),'kx.raw');fs.writeFileSync(png,Buffer.from(s.result.data,'base64'));
  execFileSync('ffmpeg',['-v','error','-y','-i',png,'-f','rawvideo','-pix_fmt','rgb24',raw]);const B=fs.readFileSync(raw);
  let min=99,schlecht=null;
  for(const t of texte){const lw=[];for(let y=Math.max(0,Math.floor(t.y));y<Math.min(f[1],t.y+t.h);y+=2)for(let x=Math.max(0,Math.floor(t.x));x<Math.min(f[0],t.x+t.w);x+=2){const i=(y*f[0]+x)*3;lw.push([L(B[i],B[i+1],B[i+2]),B[i],B[i+1],B[i+2]]);}
    if(!lw.length)continue;lw.sort((a,b)=>a[0]-b[0]);const p=lw[Math.floor(lw.length*0.95)];
    const mix=t.rgb.map((c,k)=>c*t.a+p[k+1]*(1-t.a));const lt=L(...mix),lb=p[0];const k=(Math.max(lt,lb)+0.05)/(Math.min(lt,lb)+0.05);
    if(k<min){min=k;schlecht=t.t;}if(k<4.5)zeilen.push('  unter 4,5: '+k.toFixed(2)+' '+q+' „'+t.t+'“ '+t.fs+'px');}
  gesamtMin=Math.min(gesamtMin,min);console.log(min.toFixed(2).padStart(6)+'  '+q+'  (schlechteste Stelle: „'+schlecht+'“, '+texte.length+' Texte)');
}
zeilen.forEach(z=>console.log(z));console.log('GESAMT kleinster Kontrast: '+gesamtMin.toFixed(2)+(gesamtMin>=4.5?'  OK':'  ZU NIEDRIG'));
ws.close();process.exit(gesamtMin>=4.5?0:1);
