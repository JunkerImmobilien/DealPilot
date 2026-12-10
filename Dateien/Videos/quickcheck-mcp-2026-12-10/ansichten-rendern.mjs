// ansichten-rendern.mjs (10.12.2026) · DealPilot-Ansichten (ui://-HTML) mit ECHTEN Werkzeug-Ergebnissen headless rendern,
// im simulierten Host-Rahmen wie die Prüfer (tools/mcp-mietpotenzial-pruefen.mjs, Abschnitt L): Sandbox-iframe, CSP aus
// _meta.ui.csp, ui/initialize mit Host-Thema, tool-result mit content, structuredContent und _meta des Werkzeugs.
// Chrome läuft headless mit eigenem Profil (kein Fenster, Marcel braucht seine Bildschirme).
//   node ansichten-rendern.mjs <trockenlauf.json> <ausgabe-ordner> [--breite=720] [--skala=1.5] [--thema=dark]
// Bild je Schritt mit Ansicht: <nr>-<werkzeug>.png in voller Höhe. Dazu <nr>-<werkzeug>.txt (innerText) für die Prüfung.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';

const [quelle, ziel] = process.argv.slice(2);
const opt = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.split('=')[1] : d; };
const BREITE = +opt('breite', 720), SKALA = +opt('skala', 1.5), THEMA = opt('thema', 'dark');
const T = JSON.parse(fs.readFileSync(quelle, 'utf8'));
fs.mkdirSync(ziel, { recursive: true });

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((x) => fs.existsSync(x));
if (!CHROME) { console.error('Chrome fehlt'); process.exit(1); }

const faelle = T.schritte.map((s, i) => ({ i, s })).filter(({ s }) => s.ui && T.ressourcen[s.ui] && s.result && s.result.structuredContent);
const HOST = (n) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${THEMA === 'dark' ? '#1f1e1d' : '#faf9f5'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view/${n}.html"></iframe><script>
const ERG=${JSON.stringify(faelle.find((x) => x.i === n) ? faelle.find((x) => x.i === n).s.result : {})};
const f=document.getElementById('f');window.__fehler=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${THEMA}',displayMode:'inline'},hostCapabilities:{}}},'*');
if(m.method==='ui/message'||m.method==='tools/call'||m.method==='ui/open-link')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[{type:'text',text:'{}'}]}},'*');
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:ERG.content||[],structuredContent:ERG.structuredContent,_meta:ERG._meta}},'*');});
</script></body></html>`;

const web = http.createServer((req, rs) => {
  let m = /^\/view\/(\d+)\.html$/.exec(req.url);
  if (m) {
    const s = T.schritte[+m[1]]; const r = T.ressourcen[s.ui]; const csp = (r._meta && r._meta.ui && r._meta.ui.csp) || { resourceDomains: [], connectDomains: [] };
    const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + (csp.resourceDomains || []).join(' ')
      + "; font-src 'self' data:; connect-src 'self' " + (csp.connectDomains || []).join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
    rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(r.text);
  }
  m = /^\/host\/(\d+)$/.exec(req.url);
  if (m) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(+m[1])); }
  rs.writeHead(404); rs.end();
});
await new Promise((x) => web.listen(0, '127.0.0.1', x));
const basis = 'http://127.0.0.1:' + web.address().port;
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'ansicht-chrome-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 100 && !port; i++) { await new Promise((x) => setTimeout(x, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* */ } }
const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((x) => ws.addEventListener('open', x));
let cid = 0; const warten = {};
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } });
const cdp = (method, params) => new Promise((x) => { const id = ++cid; warten[id] = x; ws.send(JSON.stringify({ id, method, params: params || {} })); });
const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
await cdp('Page.enable'); await cdp('Runtime.enable');
const D = "document.getElementById('f').contentDocument";
try {
  for (const { i, s } of faelle) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: BREITE, height: 900, deviceScaleFactor: SKALA, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + i });
    for (let k = 0; k < 100; k++) { await new Promise((x) => setTimeout(x, 100)); if (await js(`(()=>{try{const d=${D};return d.body&&d.body.innerText.length>200}catch(e){return false}})()`)) break; }
    await new Promise((x) => setTimeout(x, 900));
    const h = await js(`(()=>{const d=${D};return Math.ceil(Math.max(d.documentElement.scrollHeight,d.body.scrollHeight))})()`);
    await js(`document.getElementById('f').style.height='${h}px'`);
    await cdp('Emulation.setDeviceMetricsOverride', { width: BREITE, height: Math.min(h + 4, 8000), deviceScaleFactor: SKALA, mobile: false });
    await new Promise((x) => setTimeout(x, 400));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const name = String(i + 1).padStart(2, '0') + '-' + s.name;
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
    fs.writeFileSync(path.join(ziel, name + '.txt'), (await js(`${D}.body.innerText`)) || '', 'utf8');
    const fehler = await js('window.__fehler');
    console.log(name, h + ' px', fehler && fehler.length ? 'Fehler: ' + fehler.join(', ') : '');
  }
} finally { ws.close(); ch.kill(); web.close(); }
