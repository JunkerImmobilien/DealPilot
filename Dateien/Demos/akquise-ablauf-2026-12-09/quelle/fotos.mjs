// Bildschirmfotos der Akquise-Demo: EIN headless Chrome, ein Bild nach dem anderen (CDP), keine parallelen Prozesse.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const ZIEL = 'E:/DealPilot/repo/Dateien/Demos/akquise-ablauf-2026-12-09';
const URL0 = 'file:///' + ZIEL + '/demo.html';
const PORT = 9347, PROFIL = process.argv[2];
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFIL,
  '--no-first-run', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try { const t = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const p = t.find((x) => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch (e) {}
  if (!ws) await new Promise((r) => setTimeout(r, 300));
}
await new Promise((r) => ws.addEventListener('open', r));
let nr = 0; const offen = {};
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && offen[m.id]) { offen[m.id](m); delete offen[m.id]; } });
const cdp = (method, params = {}) => new Promise((ok) => { const id = ++nr; offen[id] = ok; ws.send(JSON.stringify({ id, method, params })); });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
await cdp('Page.enable'); await cdp('Runtime.enable');
const LISTE = [];
for (const b of [1280, 390]) {
  LISTE.push(['1', '', b], ['2', '', b], ['2', 'b', b], ['3', '', b], ['3', 'b', b], ['4', '', b], ['4', 'a', b], ['4', 'b', b], ['5', '', b], ['6', '', b]);
}
LISTE.push(['2', 'b', 1280, 'dark'], ['5', '', 1280, 'dark'], ['3', 'b', 390, 'dark'], ['6', '', 1280, 'dark']);
const befund = [];
for (const [s, z, b, th] of LISTE) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: b, height: 900, deviceScaleFactor: 1, mobile: b < 500 });
  const url = URL0 + '?s=' + s + '&nur=1' + (z ? '&zustand=' + z : '') + (th ? '&theme=' + th : '');
  await cdp('Page.navigate', { url }); await warte(900);
  const r = await cdp('Runtime.evaluate', { expression: 'JSON.stringify({h:Math.ceil(document.documentElement.scrollHeight),w:document.documentElement.scrollWidth,t:document.body.innerText})', returnByValue: true });
  const m = JSON.parse(r.result.result.value);
  const strich = (m.t.match(/[–;]/g) || []).length;
  await cdp('Emulation.setDeviceMetricsOverride', { width: b, height: Math.min(m.h, 9000), deviceScaleFactor: 1, mobile: b < 500 });
  await warte(300);
  const bild = await cdp('Page.captureScreenshot', { format: 'png' });
  const name = 'schritt-' + s + (z || '') + '-' + b + (th ? '-dunkel' : '') + '.png';
  fs.writeFileSync(ZIEL + '/' + name, Buffer.from(bild.result.data, 'base64'));
  befund.push(name + ' h=' + m.h + ' breiter=' + (m.w > b) + ' strich/semikolon=' + strich);
}
console.log(befund.join('\n'));
ws.close(); chrome.kill();
