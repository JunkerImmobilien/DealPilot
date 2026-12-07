'use strict';
/* services/mcp/ansichtStil.js — v6390 · EIN Kopf und EIN Stil für alle Ansichten des Connectors (MCP Apps).

   Marcel 07.12.2026: „Das Icon passt nicht. Du kannst da ein DealPilot-Logo ja auch einsetzen. Und halt auch so anpassen,
   dass es im DealPilot-Stil ist.“

   Gemessen vorher: neun der zehn Ansichten in services/mcp/ui/*.html trugen als Marke einen 10 px großen goldenen Punkt
   (`.marke i`) vor dem Wort „DealPilot“, nirgends das Logo. Nur die Start-Ansicht hatte den Obsidian-Kopf der App.
   Hier steht der gemeinsame Teil genau einmal:
     · das DealPilot-Symbol (goldener Pfeil auf Obsidian, wie das App-Symbol dp-pwa-*.png) als SVG, eingebettet als data:-URI.
       Die Ansichten laufen in einer Sandbox mit CSP aus _meta.ui.csp (resourceDomains leer): img-src erlaubt dort 'self' und
       data:, eine Bildadresse auf dealpilot.immo wäre gesperrt. Deshalb eingebettet, nicht verlinkt.
     · die Wortmarke „Deal“ + goldenes „Pilot“ (wie das Logo), gesetzt aus dem Text der `.marke`, die jede Ansicht schon führt
     · der Kopf als Obsidian-Leiste mit Runway in Gold, rechts der Bereich in Mono-Versalien (wie Start-Ansicht und App-Kopf)
     · ein Runway-Streifen oben an jeder Ansicht
   Jede Ansicht bekommt das beim Ausliefern über einbetten(html) (gerufen in uiHtml() jedes Moduls). Die Regeln stehen mit
   `html` davor und gewinnen so gegen die eigenen `.marke`-Regeln der Ansichten, ohne dass eine Ansicht kopiert wird.
   Keine Webschriften: font-src ist in der Sandbox nicht freigegeben, die Ansichten nennen Space Grotesk, Inter und JetBrains Mono
   mit Rückfall auf die Systemschrift. Kein fremdes Zeichen, keine Preise, keine Quellen. */

const SYMBOL_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8CC7A"/><stop offset=".55" stop-color="#C9A84C"/><stop offset="1" stop-color="#b8932f"/></linearGradient></defs>'
  + '<rect width="100" height="100" rx="22" fill="#050505"/><path d="M50 13 L74.5 83 L50 68.5 L25.5 83 Z" fill="url(#g)"/></svg>';
const SYMBOL_URI = 'data:image/svg+xml;base64,' + Buffer.from(SYMBOL_SVG, 'utf8').toString('base64');

const RUNWAY = 'linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f)';
const SYMBOL_CSS = 'flex:0 0 auto;width:24px;height:24px;border-radius:6px;background:#050505 url("' + SYMBOL_URI + '") center/100% 100% no-repeat;'
  + 'box-shadow:0 0 0 1px rgba(201,168,76,.45);display:inline-block;vertical-align:middle';
const SCHRIFT = '"Space Grotesk",Inter,"Segoe UI",system-ui,sans-serif';
const MONO = '"JetBrains Mono",ui-monospace,Consolas,monospace';

/* Der Kopf: Obsidian-Leiste mit Symbol, Wortmarke und dem Bereich rechts in Mono-Versalien, unten die Runway in Gold. Steht die
   Marke schon auf dunklem Grund (Titel von Marktbericht und Jahresabschluss, Steckbrief-Kopf) oder trägt sie selbst eine
   Überschrift (Pipeline), bekommt sie nur Symbol und Wortmarke, keine zweite Leiste. */
const CSS = '/* v6390 · DealPilot-Stil aller Ansichten (services/mcp/ansichtStil.js) */\n'
  + 'html::before{content:"";display:block;height:3px;background:' + RUNWAY + '}\n'
  + 'html .marke{display:flex;align-items:center;gap:9px;flex-wrap:wrap}\n'
  + 'html .marke>i,html .dp-sym{' + SYMBOL_CSS + '}\n'
  + 'html .dp-sym{width:22px;height:22px;margin-right:8px;position:relative;top:-1px}\n'
  + 'html .dp-wm{font:700 15px/1 ' + SCHRIFT + ';letter-spacing:-.01em;white-space:nowrap}\n'
  + 'html .dp-wm b{font-weight:700;color:#C9A84C;background:' + RUNWAY + ';-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}\n'
  + 'html .marke.dp-kopf{background:linear-gradient(#050505,#050505) padding-box,' + RUNWAY + ' border-box;border:0;border-bottom:2px solid transparent;'
  + 'border-radius:12px;padding:9px 14px;margin:0 0 14px;color:#FDFCFA;font:600 13px/1.3 ' + SCHRIFT + ';min-height:26px;box-sizing:content-box}\n'
  + 'html .marke.dp-kopf .dp-wm{color:#FDFCFA}\n'
  + 'html .marke.dp-kopf .dp-ctx{margin-left:auto;font:600 10.5px/1.3 ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:#E8CC7A;text-align:right}\n'
  + 'html .marke.dp-kopf .dp-tr{display:none}\n'
  + 'html .marke.dp-kopf .lab{color:#E8CC7A}\n';

/* Wortmarke aus dem Text der Marke: „DealPilot · Postfach“ → <span class="dp-wm">Deal<b>Pilot</b></span><span class="dp-ctx">
   <span class="dp-tr"> · </span>Postfach</span>. Der Text der Marke bleibt Zeichen für Zeichen derselbe, nur die Auszeichnung kommt
   dazu. Läuft nach jedem Neuaufbau der Ansicht (MutationObserver), jede Marke nur einmal (data-dpwm). */
const JS = '(function(){function wm(){var l=document.querySelectorAll(".marke:not([data-dpwm])");for(var i=0;i<l.length;i++){var m=l[i];m.setAttribute("data-dpwm","1");'
  + 'if(!(m.closest(".deck,.seite.kopf,.hero")||m.querySelector("h1,h2,h3")))m.classList.add("dp-kopf");'
  + 'var w=document.createTreeWalker(m,4),n;while((n=w.nextNode())){var k=n.nodeValue.indexOf("DealPilot");if(k<0)continue;'
  + 'var s=document.createElement("span");s.className="dp-wm";s.appendChild(document.createTextNode("Deal"));var b=document.createElement("b");b.textContent="Pilot";s.appendChild(b);'
  + 'var nach=n.splitText(k);nach.nodeValue=nach.nodeValue.slice(9);n.parentNode.insertBefore(s,nach);'
  + 'if(/\\S/.test(nach.nodeValue)){var c=document.createElement("span");c.className="dp-ctx";var t=/^(\\s*\\u00b7\\s*|\\s+)/.exec(nach.nodeValue);'
  + 'if(t){var tr=document.createElement("span");tr.className="dp-tr";tr.textContent=t[0];c.appendChild(tr);}'
  + 'c.appendChild(document.createTextNode(nach.nodeValue.slice(t?t[0].length:0)));nach.parentNode.replaceChild(c,nach);}break;}}}'
  + 'function los(){wm();try{new MutationObserver(wm).observe(document.body,{childList:true,subtree:true});}catch(e){}}'
  + 'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",los);else los();})();';

const MARKER = 'id="dp-stil"';

/** Gemeinsamen Stil in eine Ansicht setzen: Stil VOR den eigenen Stil der Ansicht, Skript ans Ende des Kopfes. Doppelt = nichts. */
function einbetten(html) {
  const t = String(html || '');
  if (t.indexOf(MARKER) >= 0) return t;
  const stil = '<style ' + MARKER + '>' + CSS + '</style>';
  const skript = '<script id="dp-stil-js">' + JS + '</script>';
  let aus = t;
  const iStil = aus.search(/<style[\s>]/i), iKopfEnde = aus.search(/<\/head>/i);
  if (iStil >= 0 && (iKopfEnde < 0 || iStil < iKopfEnde)) aus = aus.slice(0, iStil) + stil + aus.slice(iStil);
  else if (iKopfEnde >= 0) aus = aus.slice(0, iKopfEnde) + stil + aus.slice(iKopfEnde);
  else aus = stil + aus;
  const j = aus.search(/<\/head>/i);
  return j >= 0 ? aus.slice(0, j) + skript + aus.slice(j) : aus + skript;
}

module.exports = { SYMBOL_SVG, SYMBOL_URI, CSS, JS, einbetten, MARKER };
