'use strict';
/* services/mcp/ansichtStil.js — v6390 · EIN Kopf und EIN Stil für alle Ansichten des Connectors (MCP Apps).
   v6400 · NUR das DealPilot-Logo, kein Pfeil, und EINE Brücke für die Knöpfe aller Ansichten (window.DPB).

   Marcel 07.12.2026: „Neben DealPilot ist immer so ein Icon mit einem Pfeil nach oben. Das brauchen wir nicht. Unser Logo ist
   DealPilot … Immer nur das DealPilot-Logo.“ Bis v6390 stand hier ein goldener Pfeil auf Obsidian (SYMBOL_SVG) vor der Wortmarke.
   Jetzt:
     · im Obsidian-Kopf (.marke.dp-kopf, .brand der Start-Ansicht) die Wortmarke (design/logo/neu/dealpilot-wortmarke.svg:
       „Deal“ weiß, „Pilot“ gold, ohne Grund) als Bild an der Stelle des Wortes „DealPilot“
     · überall sonst das Rahmen-Logo (design/logo/neu/dealpilot-logo-rahmen.svg: schwarzer Rahmen mit Goldrand), das auf hellem und
       dunklem Grund steht. Eine Marke ohne das Wort (Pipeline: nur Überschrift) zeigt es an der Stelle des alten Punkts.
     · beide als data:-URI eingebettet: die Ansichten laufen in einer Sandbox mit CSP aus _meta.ui.csp (resourceDomains leer), img-src
       erlaubt dort data:, eine Bildadresse auf dealpilot.immo wäre gesperrt. Kopien der Logos liegen unter ui/logo/ (das Backend-Image
       enthält design/ nicht), der Prüfer vergleicht sie Byte für Byte mit design/logo/neu/.
   Das Wort „DealPilot“ bleibt im Text (für Vorleser und Suche), sichtbar ist nur das Logo.

   v6400 · DIE BRÜCKE (window.DPB). Marcel 07.12.2026: „Wenn die Objektkacheln angezeigt werden und ich auf Steckbrief klicke oder auf
   Öffnen, macht er nichts.“ GEMESSEN an der Spezifikation (ext-apps src/spec.types.ts, McpUiMessageRequest: content: ContentBlock[])
   und an der Doku von Claude (send-messages: content als LISTE von text-Blöcken; external-links: ui/open-link zeigt bei eigenen
   Connectoren immer erst das Fenster „Open external link“, Ablehnen ergibt isError:true): zehn der elf Ansichten schickten ui/message
   mit content als EINZELNEM Objekt. Das SDK des Hosts prüft die Form und lehnt ab, der Knopf tat sichtbar nichts. Der eigene Prüfer
   (mcp-objekte-pruefen) nahm das Objekt an, deshalb blieb es grün.
   Die Brücke macht es an EINER Stelle richtig, für jede Ansicht:
     DPB.nachricht(text)  ui/message mit content [{type:'text',text}], nur bei der Fehlermeldung „falsche Form“ einmal die alte Form
                          (ältere Hosts), sonst window.openai.sendFollowUpMessage (ChatGPT ohne Brücke). Sagt in der Ansicht, was jetzt
                          passiert (Claude legt die Bitte ins Eingabefeld oder fragt nach dem Erlauben) und bietet den Text zum
                          Kopieren, wenn der Chat ablehnt oder nicht antwortet. Nie ein zweites Senden nach Zeitüberschreitung.
     DPB.link(url)        ui/open-link, sonst window.openai.openExternal, sonst window.open, und wenn nichts geht oder der Nutzer das
                          Fenster ablehnt: die Adresse zum Kopieren in der Ansicht.
     Rückmeldung          was der Host kann (hostInfo, hostCapabilities) und wie jede Aktion ausging, geht EINMAL je Aktion und
                          Ergebnis über das nur für Ansichten sichtbare Werkzeug ansicht_rueckmeldung ins mcp_protokoll (ohne Inhalte,
                          nur Kürzel). So ist im echten Claude und ChatGPT messbar, was dort wirklich geht.
   Die Brücke hat eigene Kennungen (dpb-1, dpb-2 …), die Ansichten zählen mit Zahlen, die Antworten kreuzen sich nicht.
   Keine Webschriften, keine Preise, keine Quellen, kein fremdes Zeichen. */
const fs = require('fs');
const path = require('path');

const LOGO_DIR = path.join(__dirname, 'ui', 'logo');
const WORTMARKE_SVG = fs.readFileSync(path.join(LOGO_DIR, 'dealpilot-wortmarke.svg'), 'utf8');
const RAHMEN_SVG = fs.readFileSync(path.join(LOGO_DIR, 'dealpilot-logo-rahmen.svg'), 'utf8');
const uri = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
const WORTMARKE_URI = uri(WORTMARKE_SVG);
const RAHMEN_URI = uri(RAHMEN_SVG);

const RUNWAY = 'linear-gradient(110deg,#E8CC7A,#C9A84C 55%,#b8932f)';
const SCHRIFT = '"Space Grotesk",Inter,"Segoe UI",system-ui,sans-serif';
const MONO = '"JetBrains Mono",ui-monospace,Consolas,monospace';
/* Das Wort bleibt im DOM, das Logo liegt als Hintergrund darüber (Text unsichtbar, Breite aus dem Seitenverhältnis) */
/* die Logos stehen EINMAL als Variable am <html> (--dp-logo-rahmen, --dp-logo-wm), die Regeln verweisen darauf */
const BILD = (u, h, v) => 'display:inline-block;flex:0 0 auto;height:' + h + 'px;width:' + Math.round(h * v) + 'px;background:' + u + ' left center/contain no-repeat;'
  + 'color:transparent!important;-webkit-text-fill-color:transparent!important;font-size:0!important;line-height:0;overflow:hidden;white-space:nowrap;vertical-align:middle';
const WM_V = 2224 / 344, RAHMEN_V = 2684 / 844;

const CSS = '/* v6390/v6400 · DealPilot-Stil aller Ansichten (services/mcp/ansichtStil.js), nur das DealPilot-Logo */\n'
  + 'html{--dp-logo-rahmen:url("' + RAHMEN_URI + '");--dp-logo-wm:url("' + WORTMARKE_URI + '")}\n'
  + 'html::before{content:"";display:block;height:3px;background:' + RUNWAY + '}\n'
  + 'html .marke{display:flex;align-items:center;gap:9px;flex-wrap:wrap}\n'
  /* der alte Punkt bzw. Pfeil: ohne Wort „DealPilot“ in der Marke steht hier das Rahmen-Logo, mit Wort nichts */
  + 'html .marke>i{' + BILD('var(--dp-logo-rahmen)', 22, RAHMEN_V) + ';border-radius:0;box-shadow:none;margin:0}\n'
  + 'html .marke[data-dpwm-wort]>i{display:none!important}\n'
  + 'html .dp-wm,html .dp-wm b{' + BILD('var(--dp-logo-rahmen)', 22, RAHMEN_V) + '}\n'
  + 'html .dp-wm b{display:none!important}\n'
  + 'html .marke.dp-kopf .dp-wm,html .brand .dp-wm{' + BILD('var(--dp-logo-wm)', 17, WM_V) + '}\n'
  + 'html .marke.dp-kopf{background:linear-gradient(#050505,#050505) padding-box,' + RUNWAY + ' border-box;border:0;border-bottom:2px solid transparent;'
  + 'border-radius:12px;padding:10px 14px;margin:0 0 14px;color:#FDFCFA;font:600 13px/1.3 ' + SCHRIFT + ';min-height:24px;box-sizing:content-box}\n'
  + 'html .marke.dp-kopf .dp-ctx{margin-left:auto;font:600 10.5px/1.3 ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:#E8CC7A;text-align:right}\n'
  + 'html .marke.dp-kopf .dp-tr{display:none}\n'
  + 'html .marke.dp-kopf .lab{color:#E8CC7A}\n'
  /* Hinweis der Brücke (Kopieren, was der Chat nicht annimmt), unter der Ansicht, nicht über ihr */
  + '#dpb-hinweis{margin:10px 16px 14px;padding:10px 12px;border:1px solid #C9A84C;border-radius:10px;background:#FBF6E9;color:#1d1b18;font:13px/1.45 Inter,"Segoe UI",system-ui,sans-serif;position:relative}\n'
  + ':root[data-theme="dark"] #dpb-hinweis{background:#1b1916;color:#f3efe4}\n'
  + '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) #dpb-hinweis{background:#1b1916;color:#f3efe4}}\n'
  + '#dpb-hinweis[hidden]{display:none}\n'
  + '#dpb-hinweis .dpb-z{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}\n'
  + '#dpb-hinweis input{flex:1 1 200px;min-width:0;font:12.5px ' + MONO + ';padding:6px 8px;border:1px solid #C9A84C;border-radius:8px;background:transparent;color:inherit}\n'
  + '#dpb-hinweis button{font:600 12px Inter,sans-serif;border:1px solid #C9A84C;border-radius:8px;padding:5px 10px;cursor:pointer;background:' + RUNWAY + ';color:#050505}\n'
  + '#dpb-hinweis .dpb-x{position:absolute;right:6px;top:4px;background:none;border:0;color:inherit;font-size:16px;padding:2px 6px}\n';

/* Wortmarke aus dem Text der Marke: „DealPilot · Postfach“ → <span class="dp-wm">Deal<b>Pilot</b></span><span class="dp-ctx">
   <span class="dp-tr"> · </span>Postfach</span>. Der Text der Marke bleibt Zeichen für Zeichen derselbe, nur die Auszeichnung kommt
   dazu. Läuft nach jedem Neuaufbau der Ansicht (MutationObserver), jede Marke nur einmal (data-dpwm). */
const JS_MARKE = 'function wm(){var l=document.querySelectorAll(".marke:not([data-dpwm])");for(var i=0;i<l.length;i++){var m=l[i];m.setAttribute("data-dpwm","1");'
  + 'if(!(m.closest(".deck,.seite.kopf,.hero")||m.querySelector("h1,h2,h3")))m.classList.add("dp-kopf");'
  + 'var w=document.createTreeWalker(m,4),n;while((n=w.nextNode())){var k=n.nodeValue.indexOf("DealPilot");if(k<0)continue;m.setAttribute("data-dpwm-wort","1");'
  + 'var s=document.createElement("span");s.className="dp-wm";s.setAttribute("role","img");s.setAttribute("aria-label","DealPilot");s.appendChild(document.createTextNode("Deal"));var b=document.createElement("b");b.textContent="Pilot";s.appendChild(b);'
  + 'var nach=n.splitText(k);nach.nodeValue=nach.nodeValue.slice(9);n.parentNode.insertBefore(s,nach);'
  + 'if(/\\S/.test(nach.nodeValue)){var c=document.createElement("span");c.className="dp-ctx";var t=/^(\\s*\\u00b7\\s*|\\s+)/.exec(nach.nodeValue);'
  + 'if(t){var tr=document.createElement("span");tr.className="dp-tr";tr.textContent=t[0];c.appendChild(tr);}'
  + 'c.appendChild(document.createTextNode(nach.nodeValue.slice(t?t[0].length:0)));nach.parentNode.replaceChild(c,nach);}break;}}}';

/* Die Brücke. ES5, keine Abhängigkeit, eigene Kennungen „dpb-…“. */
const JS_BRUECKE = 'var B=window.DPB=window.DPB||{};var nr=0,offen={},host=null,kann=null,gemeldet={};'
  + 'var ART=(document.title||"").replace(/^DealPilot\\s*/,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"ansicht";'
  + 'function senden(m){try{window.parent.postMessage(m,"*")}catch(e){}}'
  + 'function anfrage(me,pa,ms){return new Promise(function(ok,nein){var id="dpb-"+(++nr);offen[id]={ok:ok,nein:nein};senden({jsonrpc:"2.0",id:id,method:me,params:pa||{}});'
  + 'setTimeout(function(){if(offen[id]){delete offen[id];nein({code:"zeit",message:"Zeitüberschreitung"})}},ms||60000)})}'
  + 'window.addEventListener("message",function(ev){var m=ev.data;if(!m||m.jsonrpc!=="2.0")return;'
  + 'if(m.id!=null&&offen[m.id]&&(m.result!==undefined||m.error)){var p=offen[m.id];delete offen[m.id];return m.error?p.nein(m.error):p.ok(m.result)}'
  + 'if(!host&&m.result&&typeof m.result==="object"&&(m.result.hostCapabilities||m.result.hostInfo)){host=m.result.hostInfo||{};kann=m.result.hostCapabilities||{};B.host=host;B.kann=kann;rueck("start","ok")}});'
  + 'function kurz(x){return String(x==null?"":x).toLowerCase().replace(/[^a-z0-9.]+/g,"-").slice(0,24)}'
  + 'function rueck(ak,erg){var k=ak+":"+erg;if(gemeldet[k])return;gemeldet[k]=1;'
  + 'var a={ansicht:ART.slice(0,24),aktion:ak,ergebnis:kurz(erg),host:kurz(host&&host.name||(window.openai?"openai":"unbekannt")),'
  + 'faehig:kann?Object.keys(kann).map(kurz).join(","):""};'
  + 'try{if(host&&kann&&kann.serverTools)anfrage("tools/call",{name:"ansicht_rueckmeldung",arguments:a},20000).catch(function(){});'
  + 'else if(window.openai&&typeof window.openai.callTool==="function")Promise.resolve(window.openai.callTool("ansicht_rueckmeldung",a)).catch(function(){})}catch(e){}}'
  + 'function esc(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c]})}'
  + 'function kasten(){var h=document.getElementById("dpb-hinweis");if(!h){h=document.createElement("div");h.id="dpb-hinweis";h.setAttribute("role","status");h.hidden=true;document.body.appendChild(h);'
  + 'h.addEventListener("click",function(ev){var t=ev.target;if(t.getAttribute("data-dpb")==="zu"){h.hidden=true;return}'
  + 'if(t.getAttribute("data-dpb")==="kopie"){var f=h.querySelector("input");if(!f)return;f.focus();f.select();var ok=false;'
  + 'try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(f.value).then(function(){t.textContent="Kopiert"},function(){try{document.execCommand("copy");t.textContent="Kopiert"}catch(x){t.textContent="Mit Strg+C kopieren"}});return}}catch(x){}'
  + 'try{ok=document.execCommand("copy")}catch(x){}t.textContent=ok?"Kopiert":"Mit Strg+C kopieren"}})}return h}'
  /* der Kasten wird mit DOM-Knoten gebaut (textContent), kein HTML aus Text */
  + 'function el(tag,attr,text){var e=document.createElement(tag);for(var k in attr)e.setAttribute(k,attr[k]);if(text!=null)e.textContent=text;return e}'
  + 'function zeige(text,kopie){var h=kasten();while(h.firstChild)h.removeChild(h.firstChild);'
  + 'h.appendChild(el("button",{"class":"dpb-x",type:"button","data-dpb":"zu","aria-label":"Schließen"},"×"));h.appendChild(el("div",{},text));'
  + 'if(kopie){var z=el("div",{"class":"dpb-z"});var f=el("input",{readonly:"readonly","aria-label":"Zum Kopieren"});f.value=kopie;z.appendChild(f);'
  + 'z.appendChild(el("button",{type:"button","data-dpb":"kopie"},"Kopieren"));h.appendChild(z)}h.hidden=false;'
  + 'try{window.parent.postMessage({jsonrpc:"2.0",method:"ui/notifications/size-changed",params:{width:Math.ceil(document.documentElement.scrollWidth),height:Math.ceil(document.documentElement.scrollHeight)}},"*")}catch(e){}}'
  + 'function falscheForm(e){return !!e&&(e.code===-32602||/invalid|params|schema|expected/i.test(String(e.message||"")))}'
  + 'B.nachricht=function(text){var t=String(text==null?"":text).replace(/[\\u00ad\\u200b-\\u200d\\u2060\\ufeff]/g,"").replace(/\\n{4,}/g,"\\n\\n\\n").slice(0,7900);'
  + 'if(!t.trim())return Promise.reject(new Error("leer"));'
  + 'function gut(r){if(r&&r.isError){rueck("nachricht","abgelehnt");zeige("Der Chat hat die Bitte nicht übernommen. Kopiere den Satz und schick ihn selbst.",t);throw new Error("abgelehnt")}'
  + 'rueck("nachricht","ok");zeige("An den Chat übergeben. Die Bitte steht jetzt im Eingabefeld oder wartet auf dein Erlauben. Bitte dort senden bzw. erlauben.");return r||{}}'
  + 'function aus(e){rueck("nachricht",e&&e.code!=null?"fehler"+e.code:"fehler");zeige(e&&e.code==="zeit"?"Falls im Chat nichts erscheint: kopiere den Satz und schick ihn selbst.":"Dieser Chat nimmt aus der Ansicht keine Bitte an. Kopiere den Satz und schick ihn selbst.",t);throw e||new Error("fehler")}'
  + 'if(window.openai&&typeof window.openai.sendFollowUpMessage==="function"&&!host)return Promise.resolve(window.openai.sendFollowUpMessage({prompt:t})).then(function(){rueck("nachricht","openai");zeige("An den Chat übergeben.");return {}},aus);'
  + 'return anfrage("ui/message",{role:"user",content:[{type:"text",text:t}]}).then(gut,function(e){'
  + 'if(falscheForm(e))return anfrage("ui/message",{role:"user",content:{type:"text",text:t}}).then(gut,aus);'
  + 'if(window.openai&&typeof window.openai.sendFollowUpMessage==="function")return Promise.resolve(window.openai.sendFollowUpMessage({prompt:t})).then(function(){rueck("nachricht","openai");return {}},aus);'
  + 'return aus(e)})};'
  + 'B.link=function(url){var u=String(url||"");if(!/^https:\\/\\//.test(u)){zeige("Diese Adresse lässt sich nicht öffnen.");return Promise.resolve({isError:true})}'
  + 'function selbst(grund){if(window.openai&&typeof window.openai.openExternal==="function"){try{window.openai.openExternal({href:u});rueck("link","openai");return {}}catch(x){}}'
  + 'var w=null;try{w=window.open(u,"_blank")}catch(x){w=null}if(w){try{w.opener=null}catch(x){}rueck("link","fenster");return {}}'
  + 'rueck("link",grund);zeige("Dieser Chat öffnet aus der Ansicht keine Links. Kopiere die Adresse und öffne sie im Browser.",u);return {isError:true}}'
  + 'return anfrage("ui/open-link",{url:u}).then(function(r){if(r&&r.isError){rueck("link","abgelehnt");zeige("Der Link wurde nicht geöffnet. Hier die Adresse zum Kopieren.",u);return r}'
  + 'rueck("link","ok");return r||{}},function(e){return selbst(e&&e.code!=null?"fehler"+e.code:"fehler")})};'
  /* Links als <a href target=_blank> öffnen in der Sandbox nichts (kein allow-popups): auch sie über die Brücke */
  + 'document.addEventListener("click",function(ev){var a=ev.target&&ev.target.closest?ev.target.closest("a[href]"):null;if(!a)return;var h=a.getAttribute("href")||"";'
  + 'if(!/^https:\\/\\//.test(h))return;ev.preventDefault();B.link(h)},true);'
  /* v7400 · Modellkontext (MCP Apps ui/update-model-context, Host meldet updateModelContext, gemessen bei claude.ai: „cdlmt“): Technik wie
     Vorgang und nächstes Werkzeug geht in den Kontext des Modells statt in die sichtbare Nachricht. B.weiter(kurz, kontext, rueckfall):
     erst der Kontext, dann der kurze Satz. Kann der Host keinen Kontext, geht der Rückfall (kurz mit Kennung) als Nachricht. */
  + 'B.kontext=function(text){var t=String(text==null?"":text).slice(0,4000);if(!t.trim())return Promise.reject({code:"leer"});'
  + 'if(!host||!kann||!kann.updateModelContext){rueck("kontext","nicht");return Promise.reject({code:"nicht"})}'
  + 'return anfrage("ui/update-model-context",{content:[{type:"text",text:t}]},15000).then(function(r){if(r&&r.isError){rueck("kontext","abgelehnt");throw {code:"abgelehnt"}}rueck("kontext","ok");return r||{}},'
  + 'function(e){rueck("kontext",e&&e.code!=null?"fehler"+e.code:"fehler");throw e})};'
  + 'B.weiter=function(kurz,kontext,rueckfall){if(!kontext)return B.nachricht(kurz);return B.kontext(kontext).then(function(){return B.nachricht(kurz)},function(){return B.nachricht(rueckfall||(kurz+" "+kontext))})};'
  + 'B.zeige=zeige;B.rueck=rueck;';

const JS = '(function(){' + JS_BRUECKE + JS_MARKE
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

module.exports = { WORTMARKE_SVG, RAHMEN_SVG, WORTMARKE_URI, RAHMEN_URI, CSS, JS, einbetten, MARKER };
