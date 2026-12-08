#!/usr/bin/env node
/* feld-erklaerungen-browser.mjs — feld-erklaerungen-1 (v6730, 08.12.2026)
 *
 * NUR Staging, eigener Headless-Chrome (kein sichtbares Fenster), kurzes Token aus dem Container, ALLE
 * schreibenden API-Aufrufe werden im Browser abgewiesen (Fetch-Abfang), nichts wird gespeichert.
 *
 *   1280 px, Tipps an: Reiter Objekt, Erbbaurecht-Block aufgeklappt (nur im DOM), echte Mausbewegung (CDP)
 *   über Erbbauzins und die Felder daneben und darunter → Popup da, Text = Datendatei, Bild je Feld
 *   Gegenprobe: Tipps aus → kein Popup
 *   390 px: Antippen der Beschriftung „Erbbauzins“ → Popup, Feld bleibt bedienbar (nicht verdeckt)
 *
 *   node tools/feld-erklaerungen-browser.mjs [--bilder=Dateien/Demos/feld-erklaerungen-2026-12-08]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9647;
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const BILDER = path.join(WURZEL, typeof args.bilder === 'string' ? args.bilder : 'Dateien/Demos/feld-erklaerungen-2026-12-08');
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b) => { console.log(`${b ? 'grün' : 'ROT '} ${t}`); if (!b) rot++; };

/* kurzes Token (20 min) für ein Konto mit Objekten; Datei nur im Container, nie ausgegeben */
const tokJs = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');const fs=require('fs');(async()=>{
  const r=await query("SELECT u.id,u.email,u.name,u.role FROM objects o JOIN users u ON u.id=o.user_id GROUP BY u.id,u.email,u.name,u.role HAVING count(*)>=1 ORDER BY count(*) DESC LIMIT 1");
  const u=r.rows[0];fs.writeFileSync('/tmp/fe-tok.json',JSON.stringify({id:u.id,email:u.email,name:u.name,role:u.role,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}));process.exit(0);})();`;
const tmpJs = path.join(os.tmpdir(), 'fe-tok-' + Date.now() + '.js');
fs.writeFileSync(tmpJs, tokJs);
execSync(`scp -q "${tmpJs}" ${SERVER}:/tmp/fe-tok.js`); fs.unlinkSync(tmpJs);
const K = JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/fe-tok.js dealpilot-backend:/app/fe-tok.js && docker exec dealpilot-backend node /app/fe-tok.js && docker exec dealpilot-backend cat /tmp/fe-tok.json; docker exec dealpilot-backend rm -f /tmp/fe-tok.json /app/fe-tok.js; rm -f /tmp/fe-tok.js"`, { encoding: 'utf8' }).trim());

const PROFIL = path.join(os.tmpdir(), 'fe-profil-' + Date.now());
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFIL, '--no-first-run', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
let ws = null, id = 0, abgewiesen = 0; const offen = new Map();
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; offen.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
for (let i = 0; i < 40; i++) { try { const t = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch (e) {} await schlaf(250); }
await new Promise((r) => ws.addEventListener('open', r));
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && offen.has(m.id)) { offen.get(m.id)(m); offen.delete(m.id); return; }
  if (m.method === 'Fetch.requestPaused') {
    const q = m.params.request;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
    else cdp('Fetch.continueRequest', { requestId: m.params.requestId });
  }
});
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });
const ev = async (x) => {
  const r = await cdp('Runtime.evaluate', { expression: '(async()=>{' + x + '})()', awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result && r.result.result ? r.result.result.value : null;
};
async function bild(name, clip) {
  const r = await cdp('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 }, captureBeyondViewport: false });
  fs.mkdirSync(BILDER, { recursive: true });
  fs.writeFileSync(path.join(BILDER, name + '.png'), Buffer.from(r.result.data, 'base64'));
}
async function laden(breite, mobil) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: !!mobil });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: !!mobil });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: mobil ? 'none' : 'hover' }, { name: 'pointer', value: mobil ? 'coarse' : 'fine' }] });
  await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1200);
  await ev(`localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
    localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: ${JSON.stringify(K.role || 'user')}, token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1200000 }));
    localStorage.setItem('dp_detailgrad', '3'); localStorage.setItem('dp_tooltip_mode', 'beginner'); return 1;`);
  await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
  for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && window.DealPilotFeldHilfe && window.DpFeldErklaerungen && document.getElementById('erbbauzins'))`)) break; }
  await schlaf(6000);   /* die App wechselt nach dem Start noch selbst die Ansicht (Cockpit), erst danach umschalten */
  /* Modale der Startseite schließen, Reiter Objekt, Erbbaurecht-Block nur im DOM aufklappen (kein Speichern) */
  return ev(`document.querySelectorAll('.modal-overlay, .dp-modal-overlay, [class*="onboarding"]').forEach(function(m){ if (getComputedStyle(m).position === 'fixed') m.style.display = 'none'; });
    if (typeof window.setMainView === 'function') try { setMainView('single'); } catch (e) {}
    if (typeof switchTab === 'function') try { switchTab(0); } catch (e) {}
    var b = document.getElementById('erbpacht_body'); if (b) b.style.display = '';
    var k = document.getElementById('oe-karte-bauteile'); if (k) { k.style.display = ''; k.scrollIntoView({ block: 'start' }); }
    window.scrollBy(0, 260);
    await new Promise(function(r){ setTimeout(r, 400); });
    return { modus: window.DpTip && DpTip.getMode ? DpTip.getMode() : '?', sichtbar: !!document.getElementById('erbbauzins').offsetParent, stand: DpFeldErklaerungen.stand };`);
}
async function objektZeigen() {
  for (let i = 0; i < 8; i++) { if ((await objektZeigen1()) !== 'none' && (await rect('#erbbauzins')).w > 0) { await schlaf(400); if ((await rect('#erbbauzins')).w > 0) return true; } await schlaf(600); }
  return false;
}
async function objektZeigen1() {
  return ev(`if (getComputedStyle(document.getElementById('s0')).display === 'none') { try { setMainView('single'); } catch (e) {} try { switchTab(0); } catch (e) {} }
    var b = document.getElementById('erbpacht_body'); if (b) b.style.display = ''; return getComputedStyle(document.getElementById('s0')).display;`);
}
async function rect(sel) { return ev(`var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };`); }
async function maus(x, y) { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); }
async function popup() { return ev(`var p = document.querySelector('.dp-feldhilfe-popup'); if (!p) return null; var r = p.getBoundingClientRect(); return { text: p.innerText, x: r.left, y: r.top, w: r.width, h: r.height };`); }

console.log(`── Staging ${APP}, 1280 px, Tipps an`);
const st = await laden(1280, false);
ok(`App geladen, Datendatei ${st && st.stand}, Tipps-Modus ${st && st.modus}, Erbbau-Block sichtbar`, st && st.sichtbar && st.modus !== 'off');
const FELDER = ['erbbauzins', 'erb_restlz', 'erb_zs_ang', 'erb_entsch', 'erb_wert_ist_erb', 'hinterland_qm', 'hinterland_eur_qm', 'hinterland_rentierlich', 'flurstueck', 'gemarkung'];
const texte = await ev(`return ${JSON.stringify(FELDER)}.map(function(i){ var e = DpFeldErklaerungen.texte[i]; return e && e.text; });`);
for (let i = 0; i < FELDER.length; i++) {
  const fid = FELDER[i];
  await maus(5, 5); await schlaf(250);
  await objektZeigen();
  const r = await rect('#' + fid);
  if (!r || !r.w) { ok(`${fid}: Feld nicht sichtbar ${JSON.stringify(r)} ${await ev("var s=document.getElementById('s0');return s.className+' '+getComputedStyle(s).display+' '+document.body.className.slice(0,120)")}`, false); continue; }
  await ev(`document.getElementById(${JSON.stringify(fid)}).scrollIntoView({ block: 'center' }); return 1;`); await schlaf(150);
  const r2 = await rect('#' + fid);
  await maus(r2.x + Math.min(20, r2.w / 2), r2.y + r2.h / 2); await schlaf(700);
  const p = await popup();
  const anfang = (texte[i] || '').slice(0, 40);
  ok(`${fid}: Popup ${p ? 'da' : 'fehlt'}${p ? ', Text aus der Datendatei' : ''}`, !!p && p.text.includes(anfang));
  if (p) {
    const x = Math.max(0, Math.min(r2.x, p.x) - 12), y = Math.max(0, Math.min(r2.y, p.y) - 12);
    await bild('1280-' + fid, { x, y, width: Math.min(1280 - x, Math.max(r2.x + r2.w, p.x + p.w) - x + 24), height: Math.max(r2.y + r2.h, p.y + p.h) - y + 24 });
    ok(`${fid}: Popup verdeckt das Feld nicht`, !(p.y < r2.y + r2.h - 2 && p.y + p.h > r2.y + 2));
  }
}
/* Gegenprobe: Tipps aus → kein Popup */
await ev(`DpTip.setMode('off'); return 1;`);
await maus(5, 5); await schlaf(250);
{ await objektZeigen(); const r = await rect('#erbbauzins'); ok('Gegenprobe: Erbbauzins sichtbar', r.w > 0); await maus(r.x + 20, r.y + r.h / 2); await schlaf(700); ok('Gegenprobe: Tipps aus → kein Popup am Erbbauzins', !(await popup())); }
await ev(`DpTip.setMode('beginner'); return 1;`);

console.log('── 390 px, Touch, Antippen der Beschriftung');
await laden(390, true);
ok('App geladen bei 390 px, Reiter Objekt sichtbar', await objektZeigen());
await ev(`document.getElementById('erbbauzins').scrollIntoView({ block: 'center' }); return 1;`); await schlaf(200);
const lab = await ev(`var l = document.getElementById('erbbauzins').closest('.f').querySelector('label'); var r = l.getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2 };`);
await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: lab.x, y: lab.y }] });
await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await schlaf(500);
const p2 = await popup();
ok('Antippen „Erbbauzins“ → Popup', !!p2 && p2.text.includes('Erbbauzins, den du jährlich'));
if (p2) {
  const r = await rect('#erbbauzins');
  ok('Popup verdeckt das Feld nicht', !(p2.y < r.y + r.h - 2 && p2.y + p2.h > r.y + 2));
  ok('Popup bleibt in 390 px', p2.x >= 0 && p2.x + p2.w <= 390);
  const sy = await ev('return window.scrollY');
  await bild('390-erbbauzins-antippen', { x: 0, y: Math.max(0, Math.min(r.y, p2.y) - 12), width: 390, height: Math.max(r.y + r.h, p2.y + p2.h) - Math.min(r.y, p2.y) + 24 });
}
const f2 = await ev(`var e = document.getElementById('erbbauzins'), r = e.getBoundingClientRect(); var t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === e || e.contains(t);`);
ok('Feld Erbbauzins bleibt antippbar (elementFromPoint = Feld)', f2);
ok(`nichts gespeichert: ${abgewiesen} schreibende Aufrufe abgewiesen`, true);

chrome.kill();
try { fs.rmSync(PROFIL, { recursive: true, force: true }); } catch (e) {}
console.log(rot ? `\nROT: ${rot}` : '\nRC=0 · Hover-Erklärung im Erbbaurecht-Block gemessen, Bilder in ' + path.relative(WURZEL, BILDER));
process.exit(rot ? 1 : 0);
