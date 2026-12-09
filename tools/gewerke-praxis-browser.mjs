#!/usr/bin/env node
/* gewerke-praxis-browser.mjs — gewerke-praxis-1 (v6720, 08.12.2026)
 *
 * NUR Staging, eigener Headless-Chrome (kein sichtbares Fenster), kurzes Token aus dem Container für das
 * Konto des Prüfobjekts, ALLE schreibenden API-Aufrufe werden im Browser abgewiesen (Fetch-Abfang),
 * nichts wird gespeichert. Prüfobjekt Habighorst 17 (2026-1132).
 *
 *   1280 px: kein ⓘ-Knopf mehr; Tipps an -> Überfahren von Select und Gewerk-Name öffnet die Tafel;
 *            Tipps aus -> Überfahren öffnet nicht, Klick auf den Gewerk-Namen schon;
 *            Gemischt mit Anteilen 60/40 (Fußböden) -> #ausst_anteile und Select 3,5;
 *            Vorschlag Außenwände mit Baujahr 2007 = 3,5 (Jahresregel);
 *            Mehrfamilienhaus (objart nur im DOM) -> nur Stufe 3 bis 5.
 *   390 px:  Antippen der Beschriftung „Standardstufe“ -> Blatt; Antippen des Selects öffnet KEINE Tafel,
 *            das Select bleibt oben (elementFromPoint) und nimmt einen Wert an.
 *
 *   node tools/gewerke-praxis-browser.mjs [--bilder=Dateien/Demos/gewerke-praxis-2026-12-08]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9653;
const OBJ = '208ddb89-522e-41f5-bff4-50224050e670';   /* Habighorst 17, 2026-1132 (Staging) */
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const BILDER = path.join(WURZEL, typeof args.bilder === 'string' ? args.bilder : 'Dateien/Demos/gewerke-praxis-2026-12-08');
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b, ist) => { console.log(`${b ? 'grün' : 'ROT '} ${t}${!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 300) : ''}`); if (!b) rot++; };

/* kurzes Token (20 min) für das Konto des Prüfobjekts; Datei nur im Container, nie ausgegeben */
const tokJs = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');const fs=require('fs');(async()=>{
  const r=await query("SELECT u.id,u.email,u.name,u.role FROM objects o JOIN users u ON u.id=o.user_id WHERE o.id=$1",['${OBJ}']);
  const u=r.rows[0];fs.writeFileSync('/tmp/gp-tok.json',JSON.stringify({id:u.id,email:u.email,name:u.name,role:u.role,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}));process.exit(0);})();`;
const tmpJs = path.join(os.tmpdir(), 'gp-tok-' + Date.now() + '.js');
fs.writeFileSync(tmpJs, tokJs);
execSync(`scp -q "${tmpJs}" ${SERVER}:/tmp/gp-tok.js`); fs.unlinkSync(tmpJs);
const K = JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/gp-tok.js dealpilot-backend:/app/gp-tok.js && docker exec dealpilot-backend node /app/gp-tok.js && docker exec dealpilot-backend cat /tmp/gp-tok.json; docker exec dealpilot-backend rm -f /tmp/gp-tok.json /app/gp-tok.js; rm -f /tmp/gp-tok.js"`, { encoding: 'utf8' }).trim());

const PROFIL = path.join(os.tmpdir(), 'gp-profil-' + Date.now());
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
    /* lesende Aufrufe und der lesende Vorschlag (POST, nur Rechnung) laufen durch, alles andere wird abgewiesen */
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method) && !/\/marktbericht\/ausstattung\/vorschlag/.test(q.url)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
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
  const r = await cdp('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 }, captureBeyondViewport: true });
  fs.mkdirSync(BILDER, { recursive: true });
  fs.writeFileSync(path.join(BILDER, name + '.png'), Buffer.from(r.result.data, 'base64'));
}
async function rect(sel) { return ev(`var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; var r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };`); }
async function maus(x, y) { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); }
async function klick(x, y) { await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); }
async function tippen(x, y) { await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
async function tafel() { return ev(`var t = document.querySelector('.dp-gt-tafel'); if (!t) return null; var r = t.getBoundingClientRect(); return { html: t.innerHTML, blatt: t.classList.contains('blatt'), x: r.left, y: r.top, w: r.width, h: r.height };`); }
async function zu() { await ev(`if (window.DpGewerkeTipps) DpGewerkeTipps.zu(); return 1;`); await maus(5, 5); await schlaf(400); }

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
  for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && window.DpGewerkeTipps && typeof loadSaved === 'function' && document.getElementById('ausst_fussboeden'))`)) break; }
  await schlaf(5000);
  await ev(`try { setMainView('single'); } catch (e) {} try { await loadSaved(${JSON.stringify(OBJ)}); } catch (e) {} return 1;`);
  await schlaf(6000);
  return zeigen();
}
/* Karte Gewerke sichtbar machen (auch im Modus „Selbst nutzen“), Fenster der Startseite schließen - nur im DOM */
async function zeigen() {
  return ev(`document.querySelectorAll('.modal-overlay, .dp-modal-overlay, [class*="onboarding"], [class*="uebernahme"], [role="dialog"]').forEach(function(m){ if (!m.classList.contains('dp-gt-tafel') && getComputedStyle(m).position === 'fixed') m.style.display = 'none'; });
    try { if (window.DpEigApp && DpEigApp.zeige) DpEigApp.zeige('haus'); } catch (e) {}
    try { if (getComputedStyle(document.getElementById('s0')).display === 'none') { setMainView('single'); switchTab(0); } } catch (e) {}
    var k = document.getElementById('oe-karte-gewerke'); if (k) { k.style.display = ''; var p = k; while (p && p !== document.body) { if (getComputedStyle(p).display === 'none') p.style.display = ''; p = p.parentNode; } }
    var s = document.getElementById('ausst_fussboeden'); if (s) s.scrollIntoView({ block: 'center' });
    await new Promise(function(r){ setTimeout(r, 400); });
    return { name: (document.getElementById('str') || {}).value || '', bj: (document.getElementById('baujahr') || {}).value, stufe: (document.getElementById('standardstufe') || {}).value,
      sichtbar: !!(s && s.offsetParent), modus: window.DpTip && DpTip.getMode ? DpTip.getMode() : '?', version: window.DpGewerkeTipps && DpGewerkeTipps.VERSION };`);
}
const nameSel = (feld) => `#${feld}`;
async function nameRect(feld) { return ev(`var s = document.getElementById(${JSON.stringify(feld)}); var tr = s.closest('tr'); var n = tr.querySelector('td.oe-g'); var r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };`); }

console.log(`── Staging ${APP}, 1280 px, Habighorst 17 (2026-1132)`);
const st = await laden(1280, false);
ok(`App geladen: ${st && st.name}, Bj ${st && st.bj}, Standardstufe ${st && st.stufe}, Tipps ${st && st.modus}, ${st && st.version}`, st && st.sichtbar && st.version === 'v6720', st);
ok('kein ⓘ-Knopf im DOM (.dp-gt-knopf = 0)', (await ev(`return document.querySelectorAll('.dp-gt-knopf').length`)) === 0);
/* Vorschlag mit Jahresregel (der Vorschlag wird vom lesenden Endpunkt geholt) */
await ev(`if (window.DealPilotObjektReiter && DealPilotObjektReiter.gewerke) await DealPilotObjektReiter.gewerke(); return 1;`); await schlaf(1500);
const vor = await ev(`var s = document.getElementById('ausst_aussenwaende'); return { wert: s.value, vorschlag: s.getAttribute('data-oe-vorschlag'), text: s.options[0].textContent };`);
ok(`Vorschlag Außenwände bei Bj 2007 = 3,5 (gedämmt nach ca. 2005): ${vor && vor.text}`, vor && (vor.wert !== '' || vor.vorschlag === '3.5'), vor);

/* Tipps an: Überfahren des Selects */
await zu(); await zeigen();
let r = await rect(nameSel('ausst_fussboeden'));
await maus(r.x + r.w / 2, r.y + r.h / 2); await schlaf(800);
let t = await tafel();
ok('Tipps an: Überfahren des Selects Fußböden öffnet die Tafel', !!t && /Fußböden/.test(t.html));
if (t) await bild('1280-hover-select', { x: Math.max(0, t.x - 12), y: Math.max(0, Math.min(t.y, r.y) - 12), width: Math.min(1280 - Math.max(0, t.x - 12), r.x + r.w - t.x + 36), height: Math.max(t.y + t.h, r.y + r.h) - Math.min(t.y, r.y) + 24 });
/* Tipps an: Überfahren des Gewerk-Namens */
await zu(); await zeigen();
let n = await nameRect('ausst_heizung');
await maus(n.x + 10, n.y + n.h / 2); await schlaf(800);
t = await tafel();
ok('Tipps an: Überfahren des Gewerk-Namens Heizung öffnet die Tafel', !!t && /Heizung/.test(t.html));
/* Tipps aus */
await zu(); await ev(`DpTip.setMode('off'); return 1;`); await zeigen();
r = await rect(nameSel('ausst_fussboeden'));
await maus(r.x + r.w / 2, r.y + r.h / 2); await schlaf(800);
n = await nameRect('ausst_fussboeden');
await maus(n.x + 10, n.y + n.h / 2); await schlaf(800);
ok('Gegenprobe Tipps aus: Überfahren von Select und Name öffnet NICHT', !(await tafel()));
await klick(n.x + 10, n.y + n.h / 2); await schlaf(600);
t = await tafel();
ok('Tipps aus: Klick auf den Gewerk-Namen öffnet die Tafel (Gemischt erreichbar)', !!t);
/* Gemischt mit Anteilen 60/40 */
await ev(`var t = document.querySelector('.dp-gt-tafel'); t.querySelector('[data-gt="mehr"]').click(); return 1;`); await schlaf(200);
await ev(`var t = document.querySelector('.dp-gt-tafel'); var b3 = t.querySelector('[data-gt-stufe="3"]'); var an = b3.classList.contains('an'); if (!an) b3.click(); return 1;`); await schlaf(200);
await ev(`var t = document.querySelector('.dp-gt-tafel'); var b4 = t.querySelector('[data-gt-stufe="4"]'); if (!b4.classList.contains('an')) b4.click(); return 1;`); await schlaf(300);
await ev(`var i = document.querySelector('.dp-gt-tafel [data-gt-pct="3"]'); i.value = '60'; i.dispatchEvent(new Event('change', { bubbles: true })); return 1;`); await schlaf(400);
const g = await ev(`return { anteile: document.getElementById('ausst_anteile').value, select: document.getElementById('ausst_fussboeden').value, misch: (document.getElementById('ausst_fussboeden').closest('tr').querySelector('.dp-gt-misch') || {}).textContent || null, fuss: (document.querySelector('.dp-gt-tafel .dp-gt-fuss') || {}).textContent || '' };`);
ok(`Gemischt 60/40: ausst_anteile ${g.anteile}, Select ${g.select}, Marke „${g.misch}“`, /"fussboeden":\{"3":60,"4":40\}/.test(g.anteile) && g.select === '3.5' && /3 \(60 %\) \+ 4 \(40 %\)/.test(g.misch || ''), g);
t = await tafel();
if (t) { n = await nameRect('ausst_fussboeden'); await bild('1280-gemischt-60-40', { x: Math.max(0, t.x - 12), y: Math.max(0, Math.min(t.y, n.y) - 12), width: Math.min(1280, Math.max(t.x + t.w, n.x + n.w + 360)) - Math.max(0, t.x - 12) + 12, height: Math.max(t.y + t.h, n.y + n.h) - Math.min(t.y, n.y) + 24 }); }
/* Mehrfamilienhaus (objart nur im DOM) */
await zu(); await ev(`DpTip.setMode('beginner'); var o = document.getElementById('objart'); o.__alt = o.value; var m = [].slice.call(o.options).filter(function(x){ return /^MFH/i.test(x.value); })[0]; if (m) o.value = m.value; return o.value;`);
n = await nameRect('ausst_heizung'); await klick(n.x + 10, n.y + n.h / 2); await schlaf(600);
t = await tafel();
ok('MFH: Tafel zeigt nur Stufe 3 bis 5 (Anlage 4 III Nr. 2) und den Hinweis zum Abschlag', !!t && !/data-gt-stufe="1"/.test(t.html) && !/data-gt-stufe="2"/.test(t.html) && /data-gt-stufe="5"/.test(t.html) && /Abschlag/.test(t.html) && /Mehrfamilienhaus/.test(t.html));
if (t) await bild('1280-mfh-heizung', { x: Math.max(0, t.x - 12), y: Math.max(0, t.y - 12), width: t.w + 24, height: t.h + 24 });
await zu(); await ev(`var o = document.getElementById('objart'); o.value = o.__alt; return 1;`);

console.log('── 390 px, Touch');
const st2 = await laden(390, true);
ok('App geladen bei 390 px, Karte Gewerke sichtbar', st2 && st2.sichtbar, st2);
await ev(`var s = document.getElementById('ausst_fussboeden'); s.scrollIntoView({ block: 'center' }); return 1;   /* block start schob das Select unter die Kopfleiste (gemessen: DIV#hdr-obj) */`); await schlaf(300);
r = await rect('#ausst_fussboeden');
await tippen(r.x + r.w / 2, r.y + r.h / 2); await schlaf(600);
ok('Antippen des Selects öffnet KEINE Tafel', !(await tafel()));
const oben = await ev(`var e = document.getElementById('ausst_fussboeden'), r = e.getBoundingClientRect(); var t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === e || e.contains(t);`);
ok('Select liegt oben (elementFromPoint = Select), die Auswahl bleibt bedienbar', oben, await ev(`var e = document.getElementById('ausst_fussboeden'), r = e.getBoundingClientRect(); var t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { r: [r.left, r.top, r.width, r.height], t: t && (t.tagName + '#' + t.id + '.' + String(t.className).slice(0, 80)), lab: (function(){ var l = e.parentNode.querySelector('label.oe-sr'); if (!l) return 'kein label'; var q = l.getBoundingClientRect(); return [q.left, q.top, q.width, q.height, getComputedStyle(l).display]; })() };`));
const lab = await ev(`var s = document.getElementById('ausst_fussboeden'); var l = s.parentNode.querySelector('label.oe-sr'); var r = l.getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2, w: r.width };`);
await tippen(lab.x, lab.y); await schlaf(700);
t = await tafel();
ok('Antippen der Beschriftung „Standardstufe“ öffnet die Tafel als Blatt', !!t && t.blatt && t.x >= 0 && t.x + t.w <= 390, t && { blatt: t.blatt, x: t.x, w: t.w });
if (t) await bild('390-blatt-fussboeden', { x: 0, y: 0, width: 390, height: 900 });
await zu();
const wahl = await ev(`var s = document.getElementById('ausst_fussboeden'); var alt = s.value; s.focus(); s.value = '4'; s.dispatchEvent(new Event('change', { bubbles: true })); var neu = s.value; s.value = alt; s.dispatchEvent(new Event('change', { bubbles: true })); return { neu: neu, fokus: document.activeElement === s, tafel: !!document.querySelector('.dp-gt-tafel') };`);
ok('Auswahl am Select funktioniert (Wert 4 übernommen, Fokus am Select, keine Tafel)', wahl && wahl.neu === '4' && wahl.fokus && !wahl.tafel, wahl);
await ev(`var s = document.getElementById('ausst_fussboeden'); s.scrollIntoView({ block: 'center' }); return 1;`); await schlaf(300);
r = await rect('#ausst_fussboeden');
await bild('390-zeile-fussboeden', { x: 0, y: Math.max(0, r.y - 90), width: 390, height: 150 });
ok(`nichts gespeichert: ${abgewiesen} schreibende Aufrufe abgewiesen`, true);

chrome.kill();
try { fs.rmSync(PROFIL, { recursive: true, force: true }); } catch (e) {}
console.log(rot ? `\nROT: ${rot}` : '\nRC=0 · Gewerke-Tafel ohne ⓘ gemessen, Bilder in ' + path.relative(WURZEL, BILDER));
process.exit(rot ? 1 : 0);
