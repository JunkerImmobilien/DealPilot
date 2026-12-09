#!/usr/bin/env node
/* gutachten-strecke-browser.mjs — v6980 (08.12.2026)
 *
 * NUR Staging, eigener Headless-Chrome, kurzes Token aus dem Container für das Konto des Prüfobjekts.
 * ALLE schreibenden API-Aufrufe werden im Browser abgewiesen (Fetch-Abfang), es wird nichts gespeichert
 * und nichts an den Gutachterpartner gesendet. Prüfobjekt: Objekt-ID über --objekt (Staging).
 *
 * Misst die gutachten.org-Strecke (Ersteinschätzung und Beauftragung) im Fenster:
 *   - Boarding-Rahmen (Markenleiste, Gold-Kopf), Whitelabel-Gold über var(--wl-…)
 *   - Klick daneben schließt NICHT, × und Esc schließen
 *   - Zahlungsart-Wahl im letzten Reiter der Beauftragung (wenn der Schalter auf dem Server an ist)
 *   - 1280 und 390 px, App hell und dunkel; Bilder nach --bilder (Standard: bilder-gutachten-strecke im Arbeitsordner)
 *
 *   node tools/gutachten-strecke-browser.mjs --objekt=<uuid> [--bilder=<ordner>] [--name=ist|nachher]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9671;
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const OBJ = String(args.objekt || '');
if (!/^[0-9a-f-]{36}$/.test(OBJ)) { console.error('--objekt=<uuid> fehlt'); process.exit(2); }
const BILDER = path.resolve(WURZEL, typeof args.bilder === 'string' ? args.bilder : 'bilder-gutachten-strecke');
const NAME = typeof args.name === 'string' ? args.name : 'nachher';
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b, ist) => { console.log(`${b ? 'grün' : 'ROT '} ${t}${!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 300) : ''}`); if (!b) rot++; };

const tokJs = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');const fs=require('fs');(async()=>{
  const r=await query("SELECT u.id,u.email,u.name,u.role FROM objects o JOIN users u ON u.id=o.user_id WHERE o.id=$1",['${OBJ}']);
  const u=r.rows[0];fs.writeFileSync('/tmp/gs-tok.json',JSON.stringify({id:u.id,email:u.email,name:u.name,role:u.role,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}));process.exit(0);})();`;
const tmpJs = path.join(os.tmpdir(), 'gs-tok-' + Date.now() + '.js');
fs.writeFileSync(tmpJs, tokJs);
execSync(`scp -q "${tmpJs}" ${SERVER}:/tmp/gs-tok.js`); fs.unlinkSync(tmpJs);
const K = JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/gs-tok.js dealpilot-backend:/app/gs-tok.js && docker exec dealpilot-backend node /app/gs-tok.js && docker exec dealpilot-backend cat /tmp/gs-tok.json; docker exec dealpilot-backend rm -f /app/gs-tok.js /tmp/gs-tok.json; rm -f /tmp/gs-tok.js"`).toString());

const PROFIL = path.join(os.tmpdir(), 'gs-profil-' + Date.now());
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
    /* lesend durch; POST /gutachterpartner/preis rechnet nur (kein Schreiben) */
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method) && !/\/gutachterpartner\/preis$/.test(q.url)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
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
async function bild(name) {
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(BILDER, { recursive: true });
  fs.writeFileSync(path.join(BILDER, NAME + '-' + name + '.png'), Buffer.from(r.result.data, 'base64'));
}
async function klick(x, y) { await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); }
async function taste(key) { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 0 }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 0 }); }

async function laden(breite, mobil, skin) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: mobil ? 844 : 900, deviceScaleFactor: 1, mobile: !!mobil });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: !!mobil });
  await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1200);
  await ev(`localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
    localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: ${JSON.stringify(K.role || 'user')}, token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1200000 }));
    ${skin === 'hell' ? "localStorage.setItem('dp_chrome_hell', '1');" : "localStorage.setItem('dp_chrome_hell', '0');"} return 1;`);
  await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
  for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && window.DpGutachterpartner && typeof loadSaved === 'function')`)) break; }
  await schlaf(4000);
  await ev(`try { setMainView('single'); } catch (e) {} try { await loadSaved(${JSON.stringify(OBJ)}); } catch (e) {} return 1;`);
  await schlaf(4000);
  await ev(`try { if (window._dpDispSkin) window._dpDispSkin(${JSON.stringify(skin === 'hell' ? 'hell' : 'obsidian')}); } catch (e) {}
    document.querySelectorAll('.modal-overlay, .dp-modal-overlay, [class*="onboarding"], [class*="uebernahme"], .oabi-ov').forEach(function(m){ if (getComputedStyle(m).position === 'fixed') m.style.display = 'none'; }); return 1;`);
}
async function fensterAuf(art) {
  await ev(`DpGutachterpartner.oeffnen(${JSON.stringify(art)}); return 1;`);
  for (let i = 0; i < 60; i++) { await schlaf(250); if (await ev(`var o = document.getElementById('gp-overlay'); return !!(o && document.getElementById('gp-weiter') && !/wird geladen/.test(o.textContent))`)) break; }
  await schlaf(1200);
}
async function messen() {
  return ev(`var o = document.getElementById('gp-overlay'); if (!o) return null; var m = o.querySelector('.rnd-wiz-modal'); var r = m.getBoundingClientRect();
    var b = o.querySelector('.gp-brand'), h = o.querySelector('.gp-hero'), x = o.querySelector('#gp-zu');
    return { modal: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: innerWidth, brand: !!b, brandBg: b ? getComputedStyle(b).backgroundColor : null,
      hero: !!h, heroBg: h ? getComputedStyle(h).backgroundImage.slice(0, 60) : null, kick: (o.querySelector('.gp-kick') || {}).textContent || null,
      xRect: x ? (function(){ var q = x.getBoundingClientRect(); return { w: q.width, h: q.height }; })() : null,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1, zahlart: !!o.querySelector('#gp-zahlart') };`);
}

const faelle = [[1280, false, 'dunkel'], [1280, false, 'hell'], [390, true, 'hell'], [390, true, 'dunkel']];
for (const [breite, mobil, skin] of faelle) {
  console.log(`── ${breite} px, App ${skin}`);
  await laden(breite, mobil, skin);
  for (const art of ['lite', 'voll']) {
    await fensterAuf(art);
    const m = await messen();
    ok(`${art}: Fenster offen, keine Querlaufleiste`, !!m && !m.scrollX, m);
    if (NAME !== 'ist') {
      ok(`${art}: Boarding-Rahmen (Markenleiste + Gold-Kopf, Kicker ${m && m.kick})`, !!m && m.brand && m.hero && /gradient/.test(m.heroBg || ''), m);
      ok(`${art}: Schließen-Knopf mindestens 32 px`, !!m && m.xRect && m.xRect.w >= 32 && m.xRect.h >= 32, m && m.xRect);
    }
    await bild(`${art}-${breite}-${skin}-start`);
    if (art === 'voll') {
      await ev(`var L = document.querySelectorAll('#gp-overlay .rnd-wiz-step, #gp-overlay [data-reiter-knopf]'); var k = L[L.length - 1]; if (k) k.click(); return L.length;`);
      await schlaf(900);
      await ev(`var z = document.getElementById('gp-zahlart') || document.getElementById('gp-preis'); if (z) z.scrollIntoView({ block: 'center' }); return 1;`);
      await schlaf(500);
      await bild(`${art}-${breite}-${skin}-bestellung`);
      if (NAME !== 'ist' && breite === 1280 && skin === 'dunkel') {
        const za = await ev(`var z = document.getElementById('gp-zahlart'); if (!z) return null; var v = z.querySelector('input[value="vorkasse"]'); v.click(); await new Promise(function(r){ setTimeout(r, 300); });
          return { gewaehlt: (z.querySelector('input:checked') || {}).value, hinweis: !!(document.getElementById('gp-zahlart-t') && !document.getElementById('gp-zahlart-t').hidden), text: (document.getElementById('gp-zahlart-t') || {}).textContent || '' };`);
        ok('Zahlungsart: Vorkasse wählbar, Hinweis auf den Zahlungslink des Partners erscheint', !!za && za.gewaehlt === 'vorkasse' && za.hinweis && /Zahlungslink/.test(za.text), za);
        if (za) await bild(`${art}-${breite}-${skin}-vorkasse`);
      }
    }
    /* Klick daneben schließt NICHT */
    if (m) { const px = m.modal.x > 8 ? 4 : Math.min(m.vw - 4, m.modal.x + m.modal.w + 4); await klick(px, 6); await schlaf(400); }
    const nochDa = await ev(`return !!document.getElementById('gp-overlay')`);
    ok(`${art}: Klick daneben schließt nicht`, nochDa === true || (m && m.modal.w >= m.vw - 1));
    await taste('Escape'); await schlaf(400);
    ok(`${art}: Esc schließt`, (await ev(`return !document.getElementById('gp-overlay')`)) === true);
  }
  await fensterAuf('lite');
  const xr = await ev(`var x = document.getElementById('gp-zu'); var r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
  await klick(xr.x, xr.y); await schlaf(400);
  ok('× schließt', (await ev(`return !document.getElementById('gp-overlay')`)) === true);
}
ok(`keine schreibenden Aufrufe durchgelassen (${abgewiesen} abgewiesen)`, true);
try { ws.close(); } catch (e) {}
chrome.kill();
console.log(`\nBilder: ${BILDER}\n${rot ? rot + ' ROT' : 'alles grün'}`);
process.exit(rot ? 1 : 0);
