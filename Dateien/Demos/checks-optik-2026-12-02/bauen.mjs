// bauen.mjs · Optik-Demos Deal-Check (Marcel 02.12.2026: „wie vorher … noch geiler … ein paar Ideen“)
// Erzeugt demo.html (eine Seite, ?idee=0..4) und index.html (Computer + 390 px nebeneinander).
// Die Karte ist die ECHTE Karte von dealpilot.immo (CSS + JS über <base>), nur die Abrufe sind mit
// heute gespeicherten echten Antworten ersetzt (Zins, Lage PLZ 32609, Haus-Check-Preis), damit es
// auch ohne Server läuft. Die Ideen sind reine Überlagerungen (CSS/JS) und ändern nichts am Rechnen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const j = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').trim();
const STUB = { bauzins: j('bauzins.json'), schnell: j('schnellcheck.json'), preis: j('hcpreis.json') };

const IDEEN = [
  { n: 0, titel: 'Heute (zum Vergleich)', kurz: 'Die Karte, wie sie auf dealpilot.immo steht.', css: '', js: '' },
  { n: 1, titel: 'Cockpit-Leiste', kurz: 'Oben eine Leiste mit drei Lampen: Objekt, Finanzierung, Lage. Sie leuchten, sobald die Angaben stehen. Sind alle drei an, glüht der Knopf „Deal prüfen“. Der Kunde sieht, wie weit er ist, ohne Text.',
    css: `
.ox-leiste{display:flex;gap:6px;margin:2px 0 4px}
.ox-leiste span{flex:1;display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:8px;border:1px solid rgba(236,230,214,.14);font:700 9.5px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:rgba(236,230,214,.45);transition:all .35s}
.ox-leiste span i{width:7px;height:7px;border-radius:50%;background:rgba(236,230,214,.25);box-shadow:none;transition:all .35s;flex:none}
.ox-leiste span.an{color:#F4E2A8;border-color:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 55%,transparent);background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 9%,transparent)}
.ox-leiste span.an i{background:#3FA56C;box-shadow:0 0 0 3px rgba(63,165,108,.18),0 0 12px rgba(63,165,108,.7)}
.dk-los.ox-bereit{animation:oxGlow 1.8s ease-in-out infinite}
@keyframes oxGlow{0%,100%{box-shadow:0 0 0 0 rgba(232,204,122,0),0 10px 30px -12px rgba(201,168,76,.6)}50%{box-shadow:0 0 0 6px rgba(232,204,122,.16),0 14px 40px -10px rgba(201,168,76,.85)}}
@media (prefers-reduced-motion:reduce){.dk-los.ox-bereit{animation:none}}`,
    js: `
function ox1(){var v=document.getElementById('dkVorn'); if(!v||document.querySelector('.ox-leiste'))return;
 var l=document.createElement('div'); l.className='ox-leiste'; l.innerHTML='<span data-k="o"><i></i>Objekt</span><span data-k="f"><i></i>Finanzierung</span><span data-k="l"><i></i>Lage</span>';
 var k=v.querySelector('.dk-kopf'); k.parentNode.insertBefore(l,k.nextSibling);
 function z(id){var e=document.getElementById(id); if(!e)return 0; var s=String(e.value||'').replace(/\\./g,'').replace(',','.'); return parseFloat(s)||0;}
 function f(){var o=z('dcKp')>0&&z('dcNkm')>0, fi=!!document.querySelector('.dk-bind .an')||z('dcZins')>0, la=/^\\d{5}$/.test((document.getElementById('dcPlz')||{}).value||'');
  l.querySelector('[data-k=o]').classList.toggle('an',o); l.querySelector('[data-k=f]').classList.toggle('an',fi); l.querySelector('[data-k=l]').classList.toggle('an',la);
  var b=document.getElementById('dkDreh'); if(b)b.classList.toggle('ox-bereit',o&&fi&&la);}
 v.addEventListener('input',f); v.addEventListener('click',function(){setTimeout(f,50)}); f();}
warte(ox1);` },
  { n: 2, titel: 'Hochglanz und Licht', kurz: 'Die Karte reagiert auf die Maus: leichte 3D-Neigung, ein Lichtstreif läuft über das Glas, der goldene Rand fängt das Licht. Auf der Rückseite leuchtet der Score-Ring in der Farbe der Stufe, ab „Gut“ mit einem kurzen Funkeln.',
    css: `
.dk-szene{perspective:1100px}
.dk-karte{transition:transform .8s cubic-bezier(.2,.8,.2,1),height .5s ease}
.dk-karte .dk-seite{position:relative;overflow:hidden}
.dk-karte .dk-seite::after{content:"";position:absolute;inset:-40% -60%;background:linear-gradient(115deg,transparent 40%,rgba(255,240,200,.10) 48%,rgba(255,255,255,.16) 50%,rgba(255,240,200,.08) 52%,transparent 60%);transform:translateX(-60%);pointer-events:none;transition:none}
.dk-karte.ox-glanz .dk-seite::after{animation:oxStreif 1.4s ease forwards}
@keyframes oxStreif{to{transform:translateX(60%)}}
.dk-karte .dk-seite::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(420px circle at var(--mx,50%) var(--my,0%),rgba(232,204,122,.16),transparent 45%)}
.dk-ring{filter:drop-shadow(0 0 14px color-mix(in srgb,var(--dk-f) 55%,transparent))}
.dk-ring-z b{background:linear-gradient(180deg,#fff 30%,#E8CC7A 120%);-webkit-background-clip:text;background-clip:text;color:transparent}
.ox-funke{position:absolute;width:6px;height:6px;border-radius:50%;background:#F4E2A8;box-shadow:0 0 10px #E8CC7A;pointer-events:none;animation:oxFunke .9s ease-out forwards}
@keyframes oxFunke{to{transform:translate(var(--dx),var(--dy)) scale(.2);opacity:0}}
@media (prefers-reduced-motion:reduce){.dk-karte.ox-glanz .dk-seite::after,.ox-funke{animation:none;display:none}}`,
    js: `
function ox2(){var s=document.querySelector('.dk-szene'), k=document.getElementById('dkKarte'); if(!s||!k)return;
 var ruhig=matchMedia('(prefers-reduced-motion: reduce)').matches;
 s.addEventListener('mousemove',function(e){var r=s.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
  k.querySelectorAll('.dk-seite').forEach(function(p){p.style.setProperty('--mx',(x*100)+'%');p.style.setProperty('--my',(y*100)+'%');});
  if(!ruhig){var g=k.classList.contains('gedreht')?180:0; k.style.transform='rotateY('+(g+(x-.5)*7)+'deg) rotateX('+((.5-y)*6)+'deg)';}});
 s.addEventListener('mouseleave',function(){k.style.transform='';});
 s.addEventListener('mouseenter',function(){k.classList.remove('ox-glanz'); void k.offsetWidth; k.classList.add('ox-glanz');});
 document.addEventListener('dp:dealcheck-ergebnis',function(ev){k.style.transform=''; if(ruhig||!ev.detail||ev.detail.score<70)return; setTimeout(function(){var ring=document.getElementById('dcRing'); if(!ring)return;
  for(var i=0;i<14;i++){var f=document.createElement('i'); f.className='ox-funke'; var a=i/14*Math.PI*2; f.style.left='50%'; f.style.top='50%'; f.style.setProperty('--dx',Math.cos(a)*70+'px'); f.style.setProperty('--dy',Math.sin(a)*70+'px'); ring.appendChild(f); setTimeout(function(x){return function(){x.remove()}}(f),1000);} },1500);});}
warte(ox2);` },
  { n: 3, titel: 'Ergebnis auf einen Blick', kurz: 'Die Rückseite beginnt mit einem Satz statt mit Zahlen: „Gut. +257 € Cashflow im Monat.“ Darunter Ring und drei Kennzahlen als große Kacheln. Die Annahmen klappen erst auf, wenn man sie sehen will. Das Drehen bleibt, das Ergebnis ist aber sofort lesbar.',
    css: `
.ox-urteil{margin:2px 0 2px;font:700 22px/1.2 var(--disp);color:#fff}
.ox-urteil b{color:var(--ox-f,#E8CC7A)}
.ox-urteil small{display:block;margin-top:4px;font:500 13px/1.4 var(--body);color:rgba(236,230,214,.65)}
.dk-hinten .dk-kpi{gap:8px}
.dk-hinten .dk-kpi>div{border:1px solid rgba(236,230,214,.12);border-radius:10px;padding:10px 10px 9px;background:rgba(255,255,255,.025)}
.dk-hinten .dk-kpi>div b{font-size:22px}
.ox-ann{margin-top:4px}
.ox-ann summary{cursor:pointer;font:700 10px/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:rgba(236,230,214,.55);list-style:none}
.ox-ann summary::before{content:"▸ ";color:#C9A84C}
.ox-ann[open] summary::before{content:"▾ "}`,
    js: `
function ox3(){document.addEventListener('dp:dealcheck-ergebnis',function(ev){var r=ev.detail; if(!r)return; var h=document.getElementById('dcErg'); if(!h)return;
 var u=h.querySelector('.ox-urteil'); if(!u){u=document.createElement('div'); u.className='ox-urteil'; var k=h.querySelector('.dk-kopf'); k.parentNode.insertBefore(u,k.nextSibling);}
 var cf=Math.round(r.k.cf_m), farbe={top:'#3FA56C',green:'#3FA56C',gold:'#E8CC7A',red:'#D8564C'}[r.st.farbe]||'#E8CC7A';
 u.style.setProperty('--ox-f',farbe);
 u.innerHTML='<b>'+r.st.wort+'.</b> '+(cf>=0?'+':'−')+Math.abs(cf).toLocaleString('de-DE')+' € Cashflow im Monat.<small>'+(cf>=0?'Die Miete trägt Zins, Tilgung und Kosten.':'Die Miete trägt Zins, Tilgung und Kosten noch nicht ganz.')+'</small>';
 var a=document.getElementById('dcAnnahme'); if(a&&!a.closest('.ox-ann')){var d=document.createElement('details'); d.className='ox-ann'; d.innerHTML='<summary>Annahmen</summary>'; a.parentNode.insertBefore(d,a); d.appendChild(a);} });}
warte(ox3);` },
  { n: 4, titel: 'Boarding-Freigabe', kurz: 'Das Drehen wird zum Moment: Auf der Rückseite landet ein Stempel „Freigabe erteilt“ (ab Solide) oder „Erst prüfen“. Eine Perforation trennt Score und Kennzahlen wie bei einer Bordkarte. Vorne bleiben Kaufpreis und Miete groß, der Rest steckt in „Mehr Angaben“ mit Zähler.',
    css: `
.ox-stempel{position:absolute;right:16px;top:52px;transform:rotate(-12deg) scale(2.2);opacity:0;padding:6px 10px;border:2px solid currentColor;border-radius:6px;font:800 12px/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;pointer-events:none}
.ox-stempel.an{animation:oxStempel .45s cubic-bezier(.2,1.4,.4,1) .9s forwards}
@keyframes oxStempel{to{transform:rotate(-12deg) scale(1);opacity:.92}}
.ox-stempel.gut{color:#3FA56C}.ox-stempel.pruef{color:#D8564C}
.dk-hinten .dk-score{position:relative;padding-bottom:14px;margin-bottom:6px}
.dk-hinten .dk-score::after{content:"";position:absolute;left:-18px;right:-18px;bottom:0;border-bottom:2px dashed rgba(236,230,214,.18)}
.ox-mehr{margin:4px 0 0}
.ox-mehr>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(236,230,214,.14);font:700 10px/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:rgba(236,230,214,.6)}
.ox-mehr>summary b{font:700 10px/1 var(--mono);padding:3px 7px;border-radius:9px;background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 18%,transparent);color:#F4E2A8}`,
    js: `
function ox4(){var h=document.getElementById('dcErg'); if(!h)return; h.style.position='relative';
 var st=document.createElement('div'); st.className='ox-stempel'; h.appendChild(st);
 document.addEventListener('dp:dealcheck-ergebnis',function(ev){var r=ev.detail; if(!r)return; st.className='ox-stempel'; void st.offsetWidth; var gut=r.score>=50; st.textContent=gut?'Freigabe erteilt':'Erst prüfen'; st.classList.add(gut?'gut':'pruef','an');});
 var v=document.getElementById('dkVorn'), obj=document.getElementById('dkObj'); if(v&&obj&&!v.querySelector('.ox-mehr')){var d=document.createElement('details'); d.className='ox-mehr';
  d.innerHTML='<summary>Mehr Angaben <b>0 von 7</b></summary>'; obj.parentNode.insertBefore(d,obj); d.appendChild(obj);
  var z=function(){var n=[].slice.call(obj.querySelectorAll('input,select')).filter(function(e){return String(e.value||'').trim()!==''}).length; d.querySelector('summary b').textContent=n+' von '+obj.querySelectorAll('input,select').length;};
  obj.addEventListener('input',z); obj.addEventListener('change',z); z();}}
warte(ox4);` },
];

function demoHtml() {
  const css = IDEEN.map((i) => i.css ? `body.idee-${i.n}{}\n` + i.css.replace(/(^|\n)([^@\n{}][^{}\n]*)\{/g, (m, a, sel) => a + sel.split(',').map((s) => `body.idee-${i.n} ${s.trim()}`).join(',') + '{') : '').join('\n');
  const js = IDEEN.filter((i) => i.js).map((i) => `if(IDEE===${i.n}){${i.js}}`).join('\n');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Deal-Check · Optik-Demo</title>
<base href="https://dealpilot.immo/">
<script>
/* Demo: Abrufe mit heute (02.12.2026) gespeicherten echten Antworten von dealpilot.immo */
(function(){var Z=${STUB.bauzins}, S=${STUB.schnell}, P=${STUB.preis};
 var orig=window.fetch; window.fetch=function(u){u=String(u&&u.url||u);
  var t=/bauzins/.test(u)?Z:/schnellcheck/.test(u)?S:/hauscheck\\/preis/.test(u)?P:null;
  if(t) return Promise.resolve(new Response(JSON.stringify(t),{status:200,headers:{'content-type':'application/json'}}));
  return orig.apply(this,arguments).catch(function(){return new Response('{}',{status:503});});};})();
</script>
<link rel="stylesheet" href="/fonts/dp-fonts.css"><link rel="stylesheet" href="dp2.css"><link rel="stylesheet" href="dp2-teile.css">
<link rel="stylesheet" href="dp2-dealcheck.css"><link rel="stylesheet" href="dp2-dealcheck-d3.css">
<style>
html,body{background:#050505}body{margin:0}
.rv{opacity:1!important;transform:none!important}
.ox-kopf{font:600 13px/1.4 Inter,system-ui,sans-serif;color:#ECE6D6;padding:14px 20px 0;max-width:1180px;margin:0 auto}
.ox-kopf b{font:700 11px/1 'JetBrains Mono',monospace;letter-spacing:.18em;text-transform:uppercase;color:#C9A84C;display:block;margin-bottom:6px}
${css}
</style></head>
<body><div class="ox-kopf" id="oxKopf"></div>
<section class="sec sec-dark dealcheck dk dk-d3" id="dealcheck" style="padding-top:28px"><div class="wrap dk-g">
  <div class="dk-text"><div class="eye">Deal-Check · 20 Sekunden</div>
    <h2>Rechnet sich das? <span class="ac">Ergebnis sofort.</span></h2>
    <p>Kaufpreis, Miete und PLZ genügen. Gerechnet wird mit demselben Kern wie in der App.</p></div>
  <div class="dk-szene"><div class="dk-karte" id="dkKarte"></div></div>
</div></section>
<script>
var IDEE=parseInt((location.search.match(/idee=(\\d)/)||[0,0])[1],10)||0; document.body.classList.add('idee-'+IDEE);
var I=${JSON.stringify(IDEEN.map((i) => ({ n: i.n, titel: i.titel, kurz: i.kurz })))}.filter(function(x){return x.n===IDEE})[0];
document.getElementById('oxKopf').innerHTML='<b>Idee '+IDEE+' · '+I.titel+'</b>'+I.kurz+' <em style="color:#8a8478">Beispielwerte, Zins und Lage vom 02.12.2026.</em>';
function warte(f){var n=0;(function t(){if(document.getElementById('dkDreh')&&document.getElementById('dcErg'))return f(); if(n++<100)setTimeout(t,100);})();}
${js}
</script>
<script src="dealcheck-laden.js"></script>
<script src="dp2-dealcheck-d3.js"></script>
</body></html>`;
}

function indexHtml() {
  const karten = IDEEN.map((i) => `<section><h2>Idee ${i.n} · ${i.titel}</h2><p>${i.kurz}</p>
<div class="paar"><div><small>Computer</small><iframe src="demo.html?idee=${i.n}" style="width:1180px;height:860px" loading="lazy"></iframe></div>
<div><small>Handy 390 px</small><iframe src="demo.html?idee=${i.n}" style="width:390px;height:844px" loading="lazy"></iframe></div></div></section>`).join('\n');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Deal-Check · Optik-Ideen 02.12.2026</title>
<style>body{margin:0;background:#0b0b0b;color:#ECE6D6;font:15px/1.5 Inter,system-ui,sans-serif}header,section{max-width:1640px;margin:0 auto;padding:24px}
h1{font:700 26px/1.2 'Space Grotesk',sans-serif;margin:0 0 6px}h1 b{color:#C9A84C}h2{font:700 19px/1.3 'Space Grotesk',sans-serif;margin:0 0 4px;color:#E8CC7A}
p{max-width:900px;color:#cfc8b8;margin:0 0 12px}small{display:block;font:700 10px/1 'JetBrains Mono',monospace;letter-spacing:.16em;text-transform:uppercase;color:#8a8478;margin:0 0 6px}
.paar{display:flex;gap:18px;align-items:flex-start;overflow-x:auto}iframe{border:1px solid #2a2a2a;border-radius:10px;background:#050505;flex:none}
section{border-top:1px solid #222}a{color:#E8CC7A}</style></head><body>
<header><h1>Deal-Check · <b>Optik-Ideen</b></h1><p>Grundlage bleibt die heutige Karte mit Drehen (Marcel 02.12.2026). Jede Idee ist eine Überlagerung der echten Karte von dealpilot.immo, das Rechnen ist unverändert. Einzeln öffnen: <a href="demo.html?idee=1">demo.html?idee=1</a> bis 4. Zum Ausprobieren Kaufpreis, Miete und PLZ ändern und „Deal prüfen“ drücken.</p></header>
${karten}
</body></html>`;
}

fs.writeFileSync(path.join(DIR, 'demo.html'), demoHtml());
fs.writeFileSync(path.join(DIR, 'index.html'), indexHtml());
console.log('demo.html und index.html geschrieben');
