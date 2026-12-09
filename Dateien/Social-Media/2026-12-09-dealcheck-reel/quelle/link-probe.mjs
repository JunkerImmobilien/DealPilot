// prüft, was der UTM-Link des Reels auf Prod rechnet (nur lesen, nichts speichern)
import {verbinde} from './cdp.mjs';
const {cdp,ev,warte,ws}=await verbinde();
await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:2400,deviceScaleFactor:1,mobile:false});
await cdp('Page.navigate',{url:'https://dealpilot.immo/?utm_source=instagram&utm_campaign=dealcheck-v2&utm_content=reel#dealcheck&kp=96000&nkm=520&plz=44137&wfl=75&bj=1975'});
await warte(14000);
console.log(await ev(`['dcPlz','dcArt','dcKp','dcNkm','dcBj','dcWfl'].map(i=>i+'='+document.getElementById(i).value).join(' ')+' || '+document.getElementById('dcScore').textContent+' '+document.getElementById('dcStufe').textContent+' | '+(document.querySelector('#dealcheck .gl-stempel')||{}).textContent+' | '+document.getElementById('dcErg').innerText.split('\\n').filter(Boolean).slice(0,14).join(' | ')`));
ws.close();process.exit(0);
