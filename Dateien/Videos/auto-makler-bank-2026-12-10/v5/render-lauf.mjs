/* render-lauf.mjs (Werbefilm v2, 10.12.2026; v5 11.12.: schreibt zusätzlich <praefix>.karten.json) · Ansicht eines Schritts aus einem lauf-echt.cjs-Lauf (HTML genau wie resources/read auf Staging) headless fotografieren.
   node render-lauf.mjs <lauf.json> <schritt-index> <ausgabe-praefix> [breite=420] [thema=dark] [skala=2.5] */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process';
const [, , lauf, idx, praefix, bA, tA, sA] = process.argv;
const J = JSON.parse(fs.readFileSync(lauf, 'utf8')); const s = J.schritte[Number(idx)];
const html = J.ressourcen[s.ui].text; const r = s.result;
const sc = r.structuredContent || JSON.parse(r.content[r.content.length - 1].text);
const daten = { content: r.content || [], structuredContent: sc, _meta: r._meta };
const B = Number(bA || 420), THEMA = tA || 'dark', SK = Number(sA || 2.5);
const HOST = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${THEMA === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:600px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');
window.addEventListener('message',async(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostContext:{theme:'${THEMA}',displayMode:'inline'},hostCapabilities:{}});
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call')return antw({content:[],structuredContent:null});
if(m.method==='ui/message')return antw({});
if(m.method==='ui/notifications/initialized'){const r=await fetch('/daten').then((x)=>x.json());f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*');}});
f.addEventListener('load',async()=>{setTimeout(async()=>{if(window.__gesendet)return;window.__gesendet=1;const r=await fetch('/daten').then((x)=>x.json());f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*');},1500);});
</script></body></html>`;
const web = http.createServer((q, rs) => {
  if (q.url === '/host.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST); }
  if (q.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(html); }
  if (q.url === '/daten') { rs.writeHead(200, { 'Content-Type': 'application/json' }); return rs.end(JSON.stringify(daten)); }
  rs.writeHead(404); rs.end();
});
await new Promise((x) => web.listen(0, '127.0.0.1', x));
const basis = 'http://127.0.0.1:' + web.address().port;
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-chrome-'));
const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 100 && !port; i++) { await new Promise((x) => setTimeout(x, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* */ } }
const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((x) => ws.addEventListener('open', x));
let cid = 0; const warten = {};
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } });
const cdp = (method, params) => new Promise((x) => { const id = ++cid; warten[id] = x; ws.send(JSON.stringify({ id, method, params: params || {} })); });
const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
const schlaf = (ms) => new Promise((x) => setTimeout(x, ms));
await cdp('Emulation.setDeviceMetricsOverride', { width: B, height: 900, deviceScaleFactor: SK, mobile: false });
await cdp('Page.navigate', { url: basis + '/host.html' });
const V = "document.getElementById('f').contentDocument";
for (let i = 0; i < 100; i++) { await schlaf(100); if (await js(`(()=>{try{return ${V}.body.innerText.length>200}catch(e){return false}})()`)) break; }
await schlaf(1500);
const h = await js('Math.ceil(document.documentElement.scrollHeight)');
await cdp('Emulation.setDeviceMetricsOverride', { width: B, height: Math.min(h, 12000), deviceScaleFactor: SK, mobile: false });
await schlaf(400);
const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
fs.writeFileSync(praefix + '.png', Buffer.from(b.result.data, 'base64'));
fs.writeFileSync(praefix + '.innertext', await js(`${V}.body.innerText`) || '');
/* v5: Lage der Karten (Kinder des Behälters mit den meisten Kindern), CSS-px der Ansicht, für Ausschnitte im Film */
const rects = await js(`(()=>{const d=${V};let best=d.body,n=0;d.querySelectorAll('*').forEach(e=>{if(e.children.length>n&&e.getBoundingClientRect().height>1000){n=e.children.length;best=e}});
return [...best.children].map(e=>{const r=e.getBoundingClientRect();return {y:Math.round(r.top),h:Math.round(r.height),x:Math.round(r.left),w:Math.round(r.width),t:(e.innerText||'').trim().split('\\n')[0].slice(0,60)}}).filter(r=>r.h>20)})()`);
fs.writeFileSync(praefix + '.karten.json', JSON.stringify(rects, null, 1));
/* 11.12.: dazu jede Karte (section.karte) mit Überschrift, für Ansichten mit Raster (Unterlagen geprüft) */
const sek = await js(`[...${V}.querySelectorAll('section, .kachel')].map(e=>{const r=e.getBoundingClientRect();return {y:Math.round(r.top),h:Math.round(r.height),t:(e.innerText||'').trim().split('\\n')[0].slice(0,50)}})`);
fs.writeFileSync(praefix + '.abschnitte.json', JSON.stringify(sek));
console.log(s.name, 'hoehe', h);
ws.close(); ch.kill(); web.close(); process.exit(0);
