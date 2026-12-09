// Runde 3b, zweite Fassung: Aufnahme der Karten von der STARTSEITE (#dealcheck) bzw. haus-check.html auf Prod.
// Dort liegt das Hausbild (.dkb) hinter dem ganzen Abschnitt, die Karte ist deckend davor. Belegt wird das hier gemessen
// (mess/<pre>-beleg.json). Für die Aufnahme wird .dkb ausgeblendet: die Karte ändert sich dadurch nicht (deckend),
// nur die Ecken außerhalb der Karte. Das Hausbild setzt der Bildaufbau (dc.html, hc.html) selbst HINTER die Karte.
// node m5.mjs dc   (Startseite, Zum Vermieten, 44137 / ETW / 180.000 / 1.050 / Bj. 1975)
// node m5.mjs hc   (haus-check.html, Selbst nutzen, Musterwerte der Karte + PLZ 32120)
import fs from 'fs';import {verbinde} from './cdp.mjs';
const {cdp,warte,ws}=await verbinde();
const ART=process.argv[2]||'dc';
const E=async(x)=>{const r=await cdp('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(x.slice(0,90)+' :: '+(r.result.exceptionDetails.exception||{}).description);return r.result.result.value;};
await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:2400,deviceScaleFactor:3,mobile:false});
const URL=ART==='dc'?'https://dealpilot.immo/?r='+Date.now()+'#dealcheck':'https://dealpilot.immo/haus-check.html?r='+Date.now();
await cdp('Page.navigate',{url:URL});await warte(7000);
await E(`document.getElementById('dealcheck').scrollIntoView();1`);await warte(3500);
fs.mkdirSync('mess',{recursive:true});
const M={art:ART,url:URL.replace(/\?r=\d+/,'')};
// --- Beleg: wo liegt das Bild, ist die Karte deckend?
M.beleg=JSON.parse(await E(String.raw`(()=>{const dkb=document.querySelector('#dealcheck .dkb');const alpha=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(',');return p.length>3?+p[3]:1};
 const flaechen=[...document.querySelectorAll('#dealcheck .dk-seite,#dealcheck .eg-karte')].filter(e=>e.offsetParent).map(e=>{const c=getComputedStyle(e);const stops=(c.backgroundImage.match(/rgba?\([^)]+\)/g)||[]);return {el:e.id||e.className,bgColorAlpha:alpha(c.backgroundColor),gradientStops:stops,minAlpha:Math.min(...stops.map(alpha)),opacity:c.opacity}});
 return JSON.stringify({dkbElternteil:dkb&&('#'+dkb.parentElement.id+' '+dkb.parentElement.tagName),dkbInKarte:!!(dkb&&dkb.closest('.dk-karte,.eg-karte,.dk-seite')),bildOpazitaet:[...document.querySelectorAll('#dealcheck .dkb-b.an')].map(b=>getComputedStyle(b).opacity+' '+getComputedStyle(b).backgroundImage.split('/').pop().replace(/[")]/g,'')),flaechen})})()`));
await E(`(()=>{const st=document.createElement('style');st.textContent='#dealcheck .dkb{display:none!important}*{caret-color:transparent!important}';document.head.appendChild(st);return 1})()`);
const SZ=ART==='dc'?'#dealcheck .dk-szene':'#dealcheck .eg-szene';
const box=async(sel)=>JSON.parse(await E(`(()=>{const e=document.querySelector('${sel}');const r=e.getBoundingClientRect();return JSON.stringify({x:r.x+scrollX,y:r.y+scrollY,w:r.width,h:r.height})})()`));
const rel=async(sel)=>{const a=await box(SZ),b=await box(sel);return {x:b.x-a.x,y:b.y-a.y,w:b.w,h:b.h};};
const shot=async(n)=>{await E(`document.activeElement&&document.activeElement.blur();1`);await warte(250);const r=await box(SZ);const s=await cdp('Page.captureScreenshot',{format:'png',clip:{x:r.x,y:r.y,width:r.w,height:r.h,scale:1}});fs.writeFileSync('mess/'+ART+'-'+n+'.png',Buffer.from(s.result.data,'base64'));return {w:r.w,h:r.h};};
async function setze(id,wert){await E(`(()=>{const e=document.getElementById('${id}');e.focus();e.select&&e.select();return 1})()`);await cdp('Input.insertText',{text:wert});await E(`(()=>{const e=document.getElementById('${id}');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.blur();return 1})()`);await warte(300);}
const feldBox=async(f)=>JSON.parse(await E(`(()=>{const e=document.getElementById('${f}');let p=e.parentElement;while(p&&p.getBoundingClientRect().height<44)p=p.parentElement;const a=document.querySelector('${SZ}').getBoundingClientRect();const r=p.getBoundingClientRect();return JSON.stringify({x:r.x-a.x,y:r.y-a.y,w:r.width,h:r.height})})()`));
const text=async()=>E(`document.querySelector('${SZ}').innerText.split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0,1500)`);
if(ART==='dc'){
  // Vorderseite sicherstellen (Startseite rechnet ein vorbelegtes Beispiel sofort)
  await E(`(()=>{const z=document.getElementById('dkZur');if(z&&z.offsetParent)z.click();return 1})()`);await warte(1500);
  await setze('dcPlz','44137');await E(`(()=>{const e=document.getElementById('dcArt');e.value='ETW';e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`);
  await setze('dcKp','96.000');await setze('dcNkm','520');await warte(600);
  // Kein Produktpreis in der Werbung: Block „ODER · Kompletten Bericht für … holen“ ausblenden
  M.preisBlock=await E(String.raw`(()=>{const out=[];for(const re of [/^ODER$/,/Kompletten Bericht/]){const k=[...document.querySelectorAll('#dkVorn *')].find(e=>e.offsetParent&&re.test(e.textContent.trim())&&[...e.children].every(c=>!re.test(c.textContent.trim())));if(!k){out.push('fehlt '+re);continue;}let p=k;while(p.parentElement&&p.parentElement.id!=='dkVorn'&&!/Kostenlos und ohne Anmeldung/.test(p.parentElement.textContent))p=p.parentElement;p.style.display='none';out.push(p.tagName+'.'+p.className);}return out.join(' | ')})()`);
  await warte(500);
  M.erwVorher=await E(String.raw`(()=>{const k=[...document.querySelectorAll('#dealcheck button')].find(e=>e.offsetParent&&/Erweiterte Angaben/.test(e.textContent));const auf=k.getAttribute('aria-expanded')==='true'||(document.getElementById('dcBj')&&document.getElementById('dcBj').offsetParent!==null);if(auf)k.click();return auf?'war offen, zugeklappt':'zu'})()`);
  await warte(1500);
  for(let k=0;k<4;k++){const z=await E(String.raw`(()=>{const k=[...document.querySelectorAll('#dealcheck button')].find(e=>e.offsetParent&&/Erweiterte Angaben/.test(e.textContent));return k.getAttribute('aria-expanded')})()`);if(z!=='true')break;await E(String.raw`[...document.querySelectorAll('#dealcheck button')].find(e=>e.offsetParent&&/Erweiterte Angaben/.test(e.textContent)).click();1`);await warte(1500);M.erwVorher+=' / nochmal zu';}
  M.preisRest=await E(String.raw`/\d,\d\d\s*€/.test(document.getElementById('dkVorn').innerText)`);
  M.vorn=await shot('vorn');
  M.felder={};for(const f of ['dcPlz','dcKp','dcNkm'])M.felder[f]=await feldBox(f);
  M.erwKnopf=JSON.parse(await E(String.raw`(()=>{const a=document.querySelector('${SZ}').getBoundingClientRect();const k=[...document.querySelectorAll('#dealcheck button')].find(e=>e.offsetParent&&/Erweiterte Angaben/.test(e.textContent));const r=k.getBoundingClientRect();const o=JSON.stringify({x:r.x-a.x,y:r.y-a.y,w:r.width,h:r.height});k.click();return o})()`));
  await warte(1200);await setze('dcBj','1975');
  await E(`(()=>{const e=document.getElementById('dcWfl');e.focus();e.select&&e.select();return 1})()`);await cdp('Input.insertText',{text:'75'});await E(`(()=>{const e=document.getElementById('dcWfl');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.blur();return 1})()`);await warte(900);
  M.offen=await shot('offen');M.felder.dcBj=await feldBox('dcBj');M.felder.dcWfl=await feldBox('dcWfl');
  M.reiter={t0:await rel('#rt1t0'),t1:await rel('#rt1t1'),t2:await rel('#rt1t2')};M.knopfOffen=await rel('#dkDreh');
  M.werte=await E(`['dcPlz','dcArt','dcKp','dcNkm','dcBj','dcWfl'].map(i=>i+'='+document.getElementById(i).value).join(' ')`);
  await E(`document.getElementById('rt1t1').click();1`);await warte(900);M.fin=await shot('finanzierung');M.finText=await text();
  await E(`document.getElementById('rt1t0').click();1`);await warte(700);
  await E(`document.getElementById('dkDreh').click();1`);await warte(10000);
  M.erg=await shot('erg-voll');M.text=await text();
  M.stempelText=await E(`(()=>{const s=document.querySelector('${SZ} .gl-stempel');return s.textContent+' / '+s.className+' / '+getComputedStyle(s).color})()`);
  M.ring=JSON.parse(await E(`(()=>{const a=document.querySelector('${SZ}').getBoundingClientRect();const sv=document.querySelector('#dcRing svg');const v=document.getElementById('dkRingV');const z=document.getElementById('dcScore');const r=sv.getBoundingClientRect(),rz=z.getBoundingClientRect();const cs=getComputedStyle(v),cz=getComputedStyle(z);return JSON.stringify({svg:{x:r.x-a.x,y:r.y-a.y,w:r.width,h:r.height,vb:sv.getAttribute('viewBox'),r:v.getAttribute('r'),cx:v.getAttribute('cx'),cy:v.getAttribute('cy'),tf:getComputedStyle(sv).transform},stroke:cs.stroke,sw:cs.strokeWidth,lc:cs.strokeLinecap,zahl:{x:rz.x-a.x,y:rz.y-a.y,w:rz.width,h:rz.height,fs:cz.fontSize,lh:cz.lineHeight,ls:cz.letterSpacing,ff:cz.fontFamily,fw:cz.fontWeight}})})()`));
  M.stempel=await rel(SZ+' .gl-stempel');M.stufe=await rel('#dcStufe');
  await E(`(()=>{const st=document.createElement('style');st.id='ausb';st.textContent='#dkRingV{stroke-opacity:0!important}#dcScore{visibility:hidden!important}${SZ} .gl-stempel{visibility:hidden!important}.gl-ring-glanz{display:none!important}';document.head.appendChild(st);return 1})()`);await warte(300);
  await shot('erg-basis');
  await E(`document.getElementById('dcStufe').style.visibility='hidden';1`);await warte(200);await shot('erg-ohnewort');await E(`document.getElementById('dcStufe').style.visibility='';1`);
  await E(`(()=>{document.getElementById('ausb').remove();const d=[...document.querySelectorAll('${SZ} details')].find(x=>x.offsetParent);if(d)d.open=true;return 1})()`);await warte(1100);
  M.mehr=await shot('erg-mehr');M.mehrText=await text();
  await E(`(()=>{const d=[...document.querySelectorAll('${SZ} details')].find(x=>x.offsetParent);if(d)d.open=false;return 1})()`);await warte(500);
} else {
  await E(`(()=>{const b=document.querySelector('#dealcheck button[data-m=selbst]');if(b&&!b.classList.contains('an'))b.click();return 1})()`);await warte(1200);
  await setze('egPlz','32120');await warte(800);
  M.werte=await E(`['egPlz','egKp','egWfl','egBj','egArt'].map(i=>i+'='+(document.getElementById(i)||{}).value).join(' ')`);
  M.vorn=await shot('vorn');
  M.felder={};for(const f of ['egPlz','egKp','egWfl','egBj'])M.felder[f]=await feldBox(f);
  M.knopf=await rel('#egStart');
  await E(`egStart.click();1`);await warte(10000);
  M.text=await text();
  M.stempelText=await E(`(()=>{const s=document.querySelector('${SZ} .gl-stempel');return s.textContent+' / '+s.className+' / '+getComputedStyle(s).color})()`);
  M.pdfBlock=await E(String.raw`(()=>{const k=[...document.querySelectorAll('${SZ} *')].find(e=>e.children.length===0&&/Der ganze Haus-Check als PDF/.test(e.textContent)&&e.offsetParent);if(!k)return 'nicht gefunden';let p=k;while(p.parentElement&&!/Ist das Haus gut|Mehr anzeigen/.test(p.parentElement.textContent))p=p.parentElement;p.style.display='none';return p.className})()`);
  M.preisRest=await E(String.raw`(()=>/\d+,\d\d\s*€/.test(document.querySelector('${SZ}').innerText)&&/9,99|kaufen/i.test(document.querySelector('${SZ}').innerText))()`);
  await warte(600);
  M.erg=await shot('erg-voll');
  M.ring=JSON.parse(await E(`(()=>{const a=document.querySelector('${SZ}').getBoundingClientRect();const d=document.querySelector('${SZ} .eg-dial');const sv=d.querySelector('svg');const fg=sv.querySelector('.fg');const z=document.getElementById('egZahl');const r=sv.getBoundingClientRect(),rz=z.getBoundingClientRect();const cs=getComputedStyle(fg),cz=getComputedStyle(z);return JSON.stringify({svg:{x:r.x-a.x,y:r.y-a.y,w:r.width,h:r.height,vb:sv.getAttribute('viewBox'),r:fg.getAttribute('r'),tf:getComputedStyle(sv).transform},stroke:cs.stroke,sw:cs.strokeWidth,zahl:{x:rz.x-a.x,y:rz.y-a.y,w:rz.width,h:rz.height,fs:cz.fontSize}})})()`));
  M.stempel=await rel(SZ+' .gl-stempel');
  await E(`(()=>{const st=document.createElement('style');st.id='ausb';st.textContent='${SZ} .eg-dial .fg{stroke-opacity:0!important}#egZahl{visibility:hidden!important}${SZ} .gl-stempel{visibility:hidden!important}.gl-ring-glanz{display:none!important}';document.head.appendChild(st);return 1})()`);await warte(300);
  M.basis=await shot('erg-basis');
  await E(`(()=>{const m=document.querySelector('${SZ} .rt-mehr');const g=document.querySelector('${SZ} .rt-gruende');if(m)m.style.display='none';if(g)g.style.display='none';return 1})()`);await warte(300);
  M.kompakt=await shot('erg-kompakt');
  await E(`document.getElementById('ausb').remove();1`);await warte(300);
}
// Stempel allein (alles andere unsichtbar, durchsichtiger Grund)
await cdp('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
await E(`(()=>{const st=document.createElement('style');st.textContent='html,body,#dealcheck{background:transparent!important}#dealcheck::before,#dealcheck::after{display:none!important}body *{visibility:hidden!important}${SZ} .gl-stempel{visibility:visible!important}';document.head.appendChild(st);return 1})()`);await warte(400);
{const a=await box(SZ);const r=M.stempel,p=14;const s=await cdp('Page.captureScreenshot',{format:'png',clip:{x:a.x+r.x-p,y:a.y+r.y-p,width:r.w+2*p,height:r.h+2*p,scale:1}});fs.writeFileSync('mess/'+ART+'-stempel.png',Buffer.from(s.result.data,'base64'));}
fs.writeFileSync('mess/'+ART+'-geo.js','window.GEO='+JSON.stringify(M,null,1)+';\n');
console.log(JSON.stringify({erwVorher:M.erwVorher,preisBlock:M.preisBlock,beleg:M.beleg,werte:M.werte,stempel:M.stempelText,text:(M.text||'').slice(0,700),pdf:M.pdfBlock,preisRest:M.preisRest,vorn:M.vorn,offen:M.offen,erg:M.erg,mehr:M.mehr,kompakt:M.kompakt}));
ws.close();process.exit(0);
