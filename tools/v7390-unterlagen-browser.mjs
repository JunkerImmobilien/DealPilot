#!/usr/bin/env node
/* tools/v7390-unterlagen-browser.mjs — v7390 · Ansicht „Unterlagen geprüft“ (ui://dealpilot/unterlagen-v7390.html) im Sandbox-Rahmen messen
   Chrome headless, eigenes Profil, CSP wie _meta.ui.csp, hell und dunkel bei 390 und 1280 px. Liest das Ergebnis von akquise_expose
   (structuredContent) aus einer Datei, schreibt nichts außer den Bildern.
     · kein Überlauf, keine CSP-Verletzung, kein Skriptfehler, Wortmarke und Kopfleiste da
     · kein „–“, kein „;“, kein undefined/NaN im sichtbaren Text, kein Bankname (Liste aus dokumentSchemas.ohneBankname)
     · Abschnitte da, die das Ergebnis trägt (Risiken, Belastungen, Rücklage, Baulasten, Erledigt, Hinweise, Argumente)
     · Knopf der Bewertungsfrage schickt eine Bitte (ui/message), schreibt nichts
   Aufruf: node tools/v7390-unterlagen-browser.mjs --json=<akquise_expose.json> [--bilder=<ordner>]     RC=0 sauber
   Die JSON-Datei ist entweder das structuredContent selbst oder ein Lauf von video-mcp-trocken.cjs (dann Schritt akquise_expose). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);

const roh = JSON.parse(fs.readFileSync(arg('json'), 'utf8'));
let sc = roh;
if (roh.schritte) {
  const s = roh.schritte.find((x) => x.name === 'akquise_expose');
  const r = s && s.result;
  sc = r && r.structuredContent ? r.structuredContent : JSON.parse(r.content[r.content.length - 1].text);
}
if (!sc || !sc.unterlagen_geprueft) { console.log('Ergebnis ohne unterlagen_geprueft'); process.exit(1); }

/* Ansicht genau wie resources/read sie liefert (ohne Datenbank: nur das HTML mit dem DealPilot-Stil) */
const UL = require(path.join(WURZEL, 'backend/src/services/mcp/unterlagen.js'));
const ansicht = UL.uiHtml();
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'";
const BANK = /sparkasse|volksbank|raiffeisen|landesbank|commerzbank|postbank|deutsche bank/i;

const HOST = (thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];window.__aufrufe=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'},hostCapabilities:{}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='tools/call'){window.__aufrufe.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[{type:'text',text:'{}'}]}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc).replace(/</g, '\\u003c')}}},'*');});
</script></body></html>`;

const web = http.createServer((req, rs) => {
  if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
  const m = /^\/host\/(light|dark)$/.exec(req.url);
  if (m) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(m[1])); }
  rs.writeHead(404); rs.end();
});
await new Promise((x) => web.listen(0, '127.0.0.1', x));
const basis = 'http://127.0.0.1:' + web.address().port;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
if (!CHROME) { console.log('Chrome nicht gefunden'); process.exit(1); }
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'ul-chrome-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 100 && !port; i++) { await new Promise((x) => setTimeout(x, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
if (!port) { ch.kill(); web.close(); console.log('Chrome startet nicht'); process.exit(1); }
const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((x) => ws.addEventListener('open', x));
let cid = 0; const warten = {}, ausnahmen = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text); });
const cdp = (method, params) => new Promise((x) => { const id = ++cid; warten[id] = x; ws.send(JSON.stringify({ id, method, params: params || {} })); });
await cdp('Runtime.enable'); await cdp('Page.enable');
const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
const D = "document.getElementById('f').contentDocument";
const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const r=d.documentElement;
const zu=[...d.querySelectorAll('*')].filter(e=>{const b=e.getBoundingClientRect();return b.right>r.clientWidth+1&&b.width>0}).map(e=>e.className||e.tagName).slice(0,3);
return {vw:r.clientWidth,sw:r.scrollWidth,zu:zu,h2:(d.querySelector('h2')||{}).textContent||'',karten:[...d.querySelectorAll('section.karte h3')].map(h=>h.childNodes[0].textContent.trim()),
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),punkte:d.querySelectorAll('ul.p>li').length,
text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
async function messen(thema, breite) {
  ausnahmen.length = 0;
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: basis + '/host/' + thema });
  for (let i = 0; i < 80; i++) { await new Promise((x) => setTimeout(x, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf') && !!${D}.querySelector('h2')}catch(e){return false}})()`)) break; }
  await new Promise((x) => setTimeout(x, 300));
  const m = await js(MESS) || { fehlt: true, csp: [], fehler: [] }; m.ausnahmen = ausnahmen.slice(); return m;
}
async function foto(name, hoehe, breite) {
  const ziel = arg('bilder'); if (!ziel) return;
  fs.mkdirSync(path.resolve(ziel), { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 8000), deviceScaleFactor: 1, mobile: false });
  await new Promise((x) => setTimeout(x, 250));
  const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(path.resolve(ziel), name + '.png'), Buffer.from(b.result.data, 'base64'));
}
const g = sc.unterlagen_geprueft;
const SOLL = [['Offene Risiken', true], ['Kommende Belastungen', true], ['Erhaltungsrücklage', true], ['Baulasten', g.baulasten.length], ['Erledigt und überholt', g.erledigt.length || g.ueberholt.length],
  ['Hinweise', g.hinweise.length], ['Argumente für Besichtigung und Verhandlung', g.argumente.length]].filter((x) => x[1]).map((x) => x[0]);
try {
  const bg = {};
  for (const thema of ['light', 'dark']) for (const b of [1280, 390]) {
    const t = thema === 'dark' ? 'dunkel' : 'hell';
    const m = await messen(thema, b);
    const f = [];
    if (m.fehlt) f.push('fehlt');
    else {
      if (m.csp.length) f.push('CSP ' + m.csp.join(','));
      if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
      if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw + ' ' + m.zu.join(','));
      if (!m.wm || !m.kopf) f.push('Kopf oder Wortmarke fehlt');
      if (/[–;]/.test(m.text)) f.push('„–“ oder „;“ im Text');
      if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN');
      if (BANK.test(m.text)) f.push('Bankname im Text');
      const fehlend = SOLL.filter((s) => m.karten.indexOf(s) < 0); if (fehlend.length) f.push('Abschnitt fehlt: ' + fehlend.join(', '));
    }
    bg[t] = m.bg;
    ok(!f.length, t + ' ' + b + ' px · ' + (m.karten || []).length + ' Karten, ' + m.punkte + ' Punkte' + (f.length ? ' · ' + f.join('; ') : ''));
    await foto('unterlagen-' + t + '-' + b, m.hoehe, b);
  }
  ok(bg.hell !== bg.dunkel, 'Host-Thema wirkt (' + bg.hell + ' / ' + bg.dunkel + ')');
  await messen('light', 1280);
  const vor = await js('window.__aufrufe.length');
  const k = await js(`(()=>{const b=${D}.querySelector('button[data-k]');if(!b)return null;b.click();return b.textContent})()`);
  await new Promise((x) => setTimeout(x, 400));
  const nach = await js('window.__nachrichten');
  if (sc.bewertung_frage) ok(k && nach.length === 1 && Array.isArray(nach[0].content) && /Vorgang/.test(nach[0].content[0].text) && (await js('window.__aufrufe.length')) === vor,
    'Knopf „' + k + '“ schickt eine Bitte in den Chat (ui/message, content als Liste), kein Werkzeugaufruf');
} finally { ws.close(); ch.kill(); web.close(); }
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
