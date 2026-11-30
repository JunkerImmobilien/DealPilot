// node cdp-auf.mjs <modul> <url> <maxSek> [port]
// V5 30.11.2026: Nachricht 'soll' (Drehbuch unter Soll) -> Rückgabe 4, Aufnahme verwerfen.
// M11 26.11.2026: Aufnahme im versteckten Chrome (eigenes Profil, headless) per CDP Page.startScreencast.
// Schreibt frames/<modul>/NNNNNN.jpg + <modul>-frames.json (Zeitstempel) + <modul>.json (Kapitel wie M10: t0, los, fertig, z).
// Start des Drehbuchs: DPM_STUDIO.los() nach 6 s; Ende: 'ende'-Nachricht + 11 s Abspann, spaetestens maxSek.
import fs from 'node:fs';
import path from 'node:path';
const [modul, url, maxSekS, portS] = process.argv.slice(2);
const MAX = (+maxSekS || 300) * 1000, PORT = +portS || 9333;
const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const FD = path.join(DIR, 'frames', modul); fs.rmSync(FD, { recursive: true, force: true }); fs.mkdirSync(FD, { recursive: true });
const ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const wart = new Map(); const ev = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wart.has(d.id)) { const w = wart.get(d.id); wart.delete(d.id); d.error ? w.j(new Error(JSON.stringify(d.error))) : w.r(d.result); } else if (d.method) ev.forEach((f) => f(d)); };
const send = (method, params = {}, sessionId) => new Promise((r, j) => { const i = ++id; wart.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Page.enable'); await S('Runtime.enable');
await S('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await S('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
await S('Page.addScriptToEvaluateOnNewDocument', { source: "window.__m11={z:[],fertig:0};addEventListener('message',function(e){var m=e.data||{};if(m.type==='kapitel')__m11.z.push([Date.now(),m.titel||'',m.text||'']);if(m.type==='ende')__m11.fertig=Date.now();if(m.type==='sperre')__m11.sperre=m.text||'sperre';if(m.type==='soll')__m11.soll=m.text||'soll';});window.onbeforeunload=null;" });
const frames = []; let n = 0;
ev.push(async (d) => {
  if (d.method === 'Page.screencastFrame' && d.sessionId === sessionId) {
    const f = String(++n).padStart(6, '0') + '.jpg';
    fs.writeFileSync(path.join(FD, f), Buffer.from(d.params.data, 'base64'));
    frames.push([f, d.params.metadata.timestamp]);
    send('Page.screencastFrameAck', { sessionId: d.params.sessionId }, sessionId).catch(() => {});
  }
  if (d.method === 'Page.javascriptDialogOpening' && d.sessionId === sessionId) S('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
});
await S('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 4000));
await S('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const ev2 = (expr) => S('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }).then((r) => r.result && r.result.value);
const auf0 = Date.now();
await new Promise((r) => setTimeout(r, 2500));
const los = await ev2("(window.DPM_STUDIO&&DPM_STUDIO.los(),Date.now())");
let fertig = 0, sperre = null;
while (Date.now() - auf0 < MAX) {
  await new Promise((r) => setTimeout(r, 3000));
  const st = await ev2('JSON.stringify({sp:window.__m11&&__m11.sperre,f:window.__m11&&__m11.fertig,n:window.__m11&&__m11.z.length,sf:window.DPM_STUDIO_FERTIG||0})').catch(() => null);
  const o = st ? JSON.parse(st) : {};
  if (o.sp) { console.error('SPERRE ' + o.sp); sperre = o.sp; break; }
  if (o.sf && !fertig) fertig = Date.now();
  if (o.f && !fertig) fertig = Date.now();
  if (fertig && Date.now() - fertig > 11000) break;
}
const k = JSON.parse(await ev2('JSON.stringify(window.__m11||{})') || '{}');
if (k.soll) { console.error('SOLL VERFEHLT ' + k.soll); sperre = 'soll'; }
await S('Page.stopScreencast').catch(() => {});
await new Promise((r) => setTimeout(r, 600));
fs.writeFileSync(path.join(DIR, modul + '-frames.json'), JSON.stringify(frames));
const t0 = frames.length ? Math.round(frames[0][1] * 1000) : los;
fs.writeFileSync(path.join(DIR, modul + '.json'), JSON.stringify({ modul, t0, los, fertig: k.fertig || fertig, z: k.z || [] }));
await send('Target.closeTarget', { targetId }).catch(() => {});
console.log(JSON.stringify({ modul, frames: frames.length, sek: frames.length ? (frames[frames.length - 1][1] - frames[0][1]).toFixed(1) : 0, kapitel: (k.z || []).length, fertig: !!(k.fertig || fertig) }));
ws.close(); process.exit(sperre === 'soll' ? 4 : sperre ? 3 : 0);
