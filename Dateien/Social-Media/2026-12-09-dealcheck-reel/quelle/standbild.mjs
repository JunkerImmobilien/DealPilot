// node standbild.mjs <t1,t2,...> <ordner> : Einzelbilder des Reels zu Zeitpunkten (Prüfung)
import fs from 'fs';import {verbinde} from './cdp.mjs';
const {cdp,ev,warte,ws}=await verbinde();
const [ts,dir]=process.argv.slice(2);fs.mkdirSync(dir,{recursive:true});
await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:1920,deviceScaleFactor:1,mobile:false});
await cdp('Page.navigate',{url:'file:///E:/DealPilot/repo/Dateien/Social-Media/2026-12-09-dealcheck-reel/quelle/dc.html?v=reel&f=story&m=reel&d=30&r='+Date.now()});
let st=null;for(let k=0;k<100&&!st;k++){await warte(150);st=await ev('window.FERTIG||null');}
for(const t of ts.split(',')){await ev(`window.setT(${t});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
 const s=await cdp('Page.captureScreenshot',{format:'jpeg',quality:85,clip:{x:0,y:0,width:1080,height:1920,scale:1}});fs.writeFileSync(`${dir}/t${t}.jpg`,Buffer.from(s.result.data,'base64'));}
console.log(JSON.stringify(st));ws.close();process.exit(0);
