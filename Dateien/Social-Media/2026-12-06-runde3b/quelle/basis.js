/* Runde 3 · gemeinsame Bausteine: Stil, Linien-Icons, Logo-Einstieg, „Was DealPilot macht“ */
(function(){
const CSS=`
:root{--ob:#050505;--g:#C9A84C;--gh:#E8CC7A;--gd:#b8932f;--cr:#FDFCFA;--gr:#3FA56C;
--rw:linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f);
--disp:'Space Grotesk',sans-serif;--mono:'JetBrains Mono',monospace;--body:'Inter',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#000;overflow:hidden}
#c{position:relative;overflow:hidden;background:var(--ob);color:var(--cr);font-family:var(--body)}
.grund{position:absolute;inset:0;pointer-events:none;
 background:radial-gradient(ellipse 75% 42% at 82% 6%,rgba(201,168,76,.17),transparent 70%),radial-gradient(ellipse 70% 40% at 0% 100%,rgba(201,168,76,.09),transparent 70%)}
.grund::after{content:"";position:absolute;inset:0;opacity:.55;background-image:linear-gradient(rgba(201,168,76,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(201,168,76,.05) 1px,transparent 1px);background-size:54px 54px;-webkit-mask-image:radial-gradient(ellipse at 50% 42%,#000 18%,transparent 75%)}
.kick{font-family:var(--mono);font-size:21px;letter-spacing:.22em;text-transform:uppercase;color:var(--g);display:flex;align-items:center;gap:14px}
.kick::before{content:"";width:34px;height:2px;background:var(--rw)}
.h{font-family:var(--disp);font-weight:700;letter-spacing:-.025em;line-height:1.04}
.h em{font-style:normal;background:var(--rw);-webkit-background-clip:text;background-clip:text;color:transparent}
.ico{display:block;fill:none;stroke:var(--gh);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.kachel{display:flex;align-items:center;gap:22px;padding:22px 26px;border-radius:20px;background:linear-gradient(180deg,#13110d,#0b0a08);border:1px solid rgba(201,168,76,.3)}
.kachel .ib{flex:0 0 auto;width:74px;height:74px;border-radius:18px;display:grid;place-items:center;background:rgba(201,168,76,.08);border:1px solid rgba(201,168,76,.35)}
.kachel .tx b{display:block;font-family:var(--disp);font-weight:700;font-size:34px;letter-spacing:-.01em;color:var(--cr)}
.kachel .tx span{display:block;font-size:24px;color:rgba(253,252,250,.72);margin-top:4px;line-height:1.3}
.fuss{position:absolute;left:72px;right:72px;display:flex;align-items:flex-end;justify-content:space-between;gap:30px;border-top:1px solid rgba(201,168,76,.28);padding-top:18px;z-index:5}
.fuss img{height:40px;display:block}
.fuss .url{font-family:var(--mono);font-size:22px;color:var(--g);letter-spacing:.06em;white-space:nowrap}
.klein{font-size:15px;line-height:1.4;color:rgba(253,252,250,.6);margin-top:8px;max-width:640px}
.seiten{position:absolute;top:0;right:0;font-family:var(--mono);font-size:16px;letter-spacing:.14em;color:rgba(253,252,250,.45)}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
const I={
 pruefen:'<path d="M8 30a16 16 0 0 1 32 0"/><path d="M24 30l7-9"/><circle cx="24" cy="30" r="2.4"/><path d="M8 36h32"/>',
 wert:'<path d="M8 22L24 9l16 13"/><path d="M12 19v19h24V19"/><path d="M19 38v-9h10v9"/><path d="M36 9v6"/>',
 finanz:'<circle cx="24" cy="24" r="15"/><path d="M18 30l12-12"/><circle cx="18.5" cy="18.5" r="2.3"/><circle cx="29.5" cy="29.5" r="2.3"/>',
 steuer:'<path d="M14 7h14l8 8v26H14z"/><path d="M28 7v8h8"/><path d="M19 23h12M19 29h12M19 35h8"/>',
 cockpit:'<rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><rect x="8" y="27" width="13" height="13" rx="3"/><rect x="27" y="27" width="13" height="13" rx="3"/>',
 chat:'<path d="M9 12h30v19H22l-8 7v-7H9z"/><path d="M17 21.5h.01M24 21.5h.01M31 21.5h.01" stroke-width="3.4"/>',
 frage:'<path d="M9 12h30v19H22l-8 7v-7H9z"/><path d="M20.5 18.5a3.6 3.6 0 1 1 5 3.3c-1 .5-1.5 1.2-1.5 2.4"/><path d="M24 27.6h.01" stroke-width="3"/>',
 bericht:'<path d="M13 7h15l8 8v26H13z"/><path d="M28 7v8h8"/><path d="M18 34v-5M23 34v-9M28 34v-7M33 34v-3"/>',
 anlegen:'<path d="M7 22L22 9l15 13"/><path d="M11 19v19h15"/><path d="M33 19v6"/><path d="M36 30v10M31 35h10"/>',
 schnell:'<circle cx="24" cy="27" r="13"/><path d="M24 27l5-6"/><path d="M20 8h8M24 8v6"/><path d="M36 15l2.5-2.5"/>'
};
window.ICON=(n,gr=40)=>`<svg class="ico" viewBox="0 0 48 48" width="${gr}" height="${gr}">${I[n]}</svg>`;
window.LOGO_RAHMEN='file:///E:/DealPilot/repo/design/logo/neu/dealpilot-logo-rahmen.svg';
window.LOGO_WORT='file:///E:/DealPilot/repo/design/logo/neu/dealpilot-wortmarke.svg';
/* Was DealPilot macht (Wortlaut aus frontend/landing/index.html: „Vom Exposé bis in den Bestand“, Etappen 03, 05, 06, 07, 09) */
window.MACHT=[
 ['pruefen','Deal prüfen','Score aus 24 Kennzahlen'],
 ['wert','Wert ermitteln','nach ImmoWertV, mit amtlichen Daten'],
 ['finanz','Finanzierung','Zins tagesaktuell, Cashflow im Monat'],
 ['steuer','Steuer','AfA und Kaufpreisaufteilung'],
 ['cockpit','Bestand','alle Objekte im Cockpit'],
];
window.ez=(a,b,t)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
window.aus=x=>1-Math.pow(1-x,3);window.io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
/* Logo-Einstieg + Was DealPilot macht als animierbare Ebenen.
   opt: {hook, unter, macht:true|false, W, H, meets:false} ; liefert setT(t) und Dauer */
window.baueEinstieg=function(C,opt){
 const W=opt.W,H=opt.H;
 const a=document.createElement('div');a.style.cssText='position:absolute;inset:0;z-index:7;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px';
 a.innerHTML=`<div class="lg" style="position:relative;display:flex;align-items:center;gap:34px">
   <img src="${LOGO_RAHMEN}" style="width:${opt.meets?520:640}px;display:block">
   ${opt.meets?`<div class="mt" style="font-family:var(--mono);font-size:30px;letter-spacing:.2em;color:var(--g);text-transform:uppercase">meets</div><div class="mi" style="width:150px;height:150px;border-radius:38px;display:grid;place-items:center;background:#0d0c0a;border:2px solid rgba(201,168,76,.55)">${ICON('chat',92)}</div>`:''}
   <i class="glanz" style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.28) 48%,transparent 60%);mix-blend-mode:overlay;-webkit-mask-image:url(${LOGO_RAHMEN});-webkit-mask-size:${opt.meets?520:640}px auto;-webkit-mask-repeat:no-repeat;-webkit-mask-position:0 50%"></i></div>
  <div class="hk h" style="font-size:${opt.meets?86:78}px;margin-top:70px">${opt.hook}</div>
  ${opt.unter?`<div class="un" style="font-size:32px;color:rgba(253,252,250,.75);margin-top:26px;line-height:1.35">${opt.unter}</div>`:''}`;
 C.appendChild(a);
 const b=document.createElement('div');b.style.cssText='position:absolute;left:72px;right:72px;z-index:7;top:'+(H>1500?300:120)+'px';
 b.innerHTML=`<div class="kick">Was DealPilot macht</div><div class="h" style="font-size:${H>1500?74:66}px;margin-top:20px">Die Plattform für Immobilieninvestoren. <em>Vom Exposé bis in den Bestand.</em></div>
  <div class="ls" style="display:grid;gap:${H>1500?20:14}px;margin-top:${H>1500?54:34}px">${MACHT.map(m=>`<div class="kachel"><div class="ib">${ICON(m[0],44)}</div><div class="tx"><b>${m[1]}</b><span>${m[2]}</span></div></div>`).join('')}</div>`;
 if(opt.macht!==false)C.appendChild(b);
 const lg=a.querySelector('.lg'),gl=a.querySelector('.glanz'),hk=a.querySelector('.hk'),un=a.querySelector('.un'),mt=a.querySelector('.mt'),mi=a.querySelector('.mi');
 const T1=opt.logoBis||2.6, T2=T1+(opt.machtDauer||4.2);
 function setT(t){
  const l=aus(ez(0,0.7,t)),weg=io(ez(T1-0.35,T1,t));
  a.style.opacity=(1-weg);a.style.display=weg>=1?'none':'flex';
  lg.style.opacity=l;lg.style.transform=`scale(${0.94+0.06*l})`;
  gl.style.backgroundPosition=`${-600+1400*ez(0.5,1.5,t)}px 0`;
  if(mt){mt.style.opacity=ez(0.6,0.9,t);mi.style.opacity=aus(ez(0.8,1.2,t));mi.style.transform=`scale(${0.8+0.2*aus(ez(0.8,1.2,t))})`;}
  const h=aus(ez(opt.meets?1.1:0.45,(opt.meets?1.1:0.45)+0.45,t));hk.style.opacity=h;hk.style.transform=`translateY(${(1-h)*18}px)`;
  if(un){const u=aus(ez(0.9,1.35,t));un.style.opacity=u;}
  if(opt.macht!==false){const bi=ez(T1,T1+0.4,t),bo=io(ez(T2-0.35,T2,t));b.style.opacity=bi*(1-bo);b.style.display=(t<T1||bo>=1)?'none':'block';
   b.querySelectorAll('.kachel').forEach((k,i)=>{const o=aus(ez(T1+0.25+0.22*i,T1+0.6+0.22*i,t));k.style.opacity=o;k.style.transform=`translateX(${(1-o)*40}px)`;});}
 }
 return {setT,ende:opt.macht===false?T1:T2,logo:a,macht:b};
};
/* Standbild: Einstiegsseite der Bildserie */
window.baueEinstiegStill=function(C,opt){
 const W=opt.W,H=opt.H,story=H>1500;
 const d=document.createElement('div');d.style.cssText=`position:absolute;left:72px;right:72px;top:${story?250:64}px;z-index:5`;
 d.innerHTML=`<div style="display:flex;align-items:center;gap:26px"><img src="${LOGO_RAHMEN}" style="width:${opt.meets?330:380}px;display:block">${opt.meets?`<span style="font-family:var(--mono);font-size:24px;letter-spacing:.2em;color:var(--g);text-transform:uppercase">meets</span><span style="width:104px;height:104px;border-radius:28px;display:grid;place-items:center;background:#0d0c0a;border:2px solid rgba(201,168,76,.55)">${ICON('chat',64)}</span>`:''}</div>
 <div class="h" style="font-size:${story?78:66}px;margin-top:${story?56:40}px">${opt.hook}</div>
 ${opt.unter?`<div style="font-size:${story?30:27}px;color:rgba(253,252,250,.78);margin-top:18px;line-height:1.35">${opt.unter}</div>`:''}
 <div style="display:grid;gap:${story?18:12}px;margin-top:${story?50:30}px">${opt.liste.map(m=>`<div class="kachel" style="padding:${story?'20px 24px':'14px 22px'}"><div class="ib" style="${story?'':'width:62px;height:62px'}">${ICON(m[0],story?44:38)}</div><div class="tx"><b style="font-size:${story?33:29}px">${m[1]}</b>${m[2]?`<span style="font-size:${story?23:21}px">${m[2]}</span>`:''}</div></div>`).join('')}</div>`;
 C.appendChild(d);
};
window.baueFuss=function(C,H,klein,url='dealpilot.immo'){const f=document.createElement('div');f.className='fuss';f.style.bottom=(H>1500?300:50)+'px';f.innerHTML=`<div><img src="${LOGO_WORT}"><p class="klein">${klein}</p></div><div class="url">${url}</div>`;C.appendChild(f);return f;};
window.meldeFertig=function(vorher){Promise.all([document.fonts.ready,...[...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=r;i.onerror=r;}))]).then(()=>new Promise(r=>setTimeout(r,120))).then(()=>{vorher&&vorher();window.FERTIG={fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).filter((v,i,a)=>a.indexOf(v)===i)};});};
})();
/* Runde 3b: Hausbild HINTER der Karte, wie auf der Landing hinter dem Abschnitt #dealcheck (dc-bg, Deckung .62 auf #070707).
   Schleier oben (Überschrift) und unten (Fuß) dunkel, damit Texte Kontrast >= 4,5 halten (gemessen mit kontrast.mjs). */
window.baueHausGrund=function(C,opt){
 const D=opt.pfad||'file:///E:/DealPilot/repo/frontend/landing/assets/img/dc-bg/';
 const story=opt.H>1500;
 const g=document.createElement('div');g.className='hausgrund';g.style.cssText='position:absolute;inset:0;z-index:1;background:#070707;overflow:hidden;pointer-events:none';
 const sch=opt.schleier||(story
  ?'linear-gradient(180deg,rgba(7,7,7,.96) 0%,rgba(7,7,7,.9) 28%,rgba(7,7,7,.35) 42%,rgba(7,7,7,.25) 62%,rgba(7,7,7,.75) 76%,rgba(7,7,7,.97) 86%)'
  :'linear-gradient(180deg,rgba(7,7,7,.96) 0%,rgba(7,7,7,.88) 20%,rgba(7,7,7,.3) 38%,rgba(7,7,7,.25) 70%,rgba(7,7,7,.92) 86%,rgba(7,7,7,.98) 100%)');
 g.innerHTML=`<div class="hgw" style="position:absolute;inset:-2%;transform-origin:50% 50%">${opt.bilder.map((b,i)=>`<img src="${D}${b}.webp" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${opt.lage||'50% 50%'};opacity:${i?0:.62}">`).join('')}</div><i style="position:absolute;inset:0;background:${sch}"></i>`;
 C.appendChild(g);
 const im=[...g.querySelectorAll('img')],w=g.querySelector('.hgw');
 return {el:g,setT(t,a0=0,dauer=30){g.style.opacity=opt.einAb!=null?ez(opt.einAb,opt.einAb+0.8,t):1;
   const r=Math.max(0,t-a0);w.style.transform=`scale(${1+0.04*Math.min(1,r/9)})`;
   im.forEach((m,i)=>{const a=i*5;const ein=i===0?1:ez(a-1.8,a,r);const nach=i===im.length-1?0:ez(a+5-1.8,a+5,r);m.style.opacity=(.62*Math.min(ein,1-nach)).toFixed(3);});}};
};
