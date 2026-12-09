// node reel-aufnahme.mjs "<seite?query>" <dauer_s> <frames-ordner>
import fs from 'fs';import {verbinde} from './cdp.mjs';
const {cdp,ev,warte,ws}=await verbinde();
const [q,dur,dir]=process.argv.slice(2);const FPS=30,N=Math.round(+dur*FPS);
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:1920,deviceScaleFactor:1,mobile:false});
await cdp('Page.navigate',{url:'file:///E:/DealPilot/repo/Dateien/Social-Media/2026-12-09-dealcheck-reel/quelle/'+q+'&r='+Date.now()});
let st=null;for(let k=0;k<100&&!st;k++){await warte(150);st=await ev('window.FERTIG||null');}
for(let i=0;i<N;i++){await ev(`window.setT(${(i/FPS).toFixed(4)});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
 const s=await cdp('Page.captureScreenshot',{format:'jpeg',quality:93,clip:{x:0,y:0,width:1080,height:1920,scale:1}});
 fs.writeFileSync(`${dir}/f${String(i).padStart(4,'0')}.jpg`,Buffer.from(s.result.data,'base64'));}
console.log('frames',N);ws.close();process.exit(0);
