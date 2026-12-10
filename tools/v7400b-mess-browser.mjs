#!/usr/bin/env node
/* v7400b-mess-browser.mjs · v7400b — Nachweis auf STAGING: der Quick-Check ohne Objekt rechnet die Neuvermietung in App und Connector
   gleich, mit Angebotsmiete aus der Marktpreisindikation als Marktdurchschnitt nach Abschlag, ohne sie mit dem Faktor und Grund.
   1. tools/v7400b-mess.live.cjs im Backend-Container: Testkonto @v7400b-pruefer.dealpilot.test, quickcheck_auswertung des Connectors
      (echte Route, echte Verordnungen) mit der erfundenen Karte KARTE und ohne, Miete und Mietpotenzial als Text.
   2. headless Chrome mit Kurz-Token des Testkontos: Quick-Check der App (qc-bridge __qcMountIframe), dieselben Eingaben, dieselbe Karte
      in #_mb_state, #qcb-host von „Angesetzte Miete“ bis „Dafür“ gegen den Connector. Straße bleibt leer (Ortskern), damit keine
      Marktpreisindikation automatisch läuft. Schreibende API-Aufrufe werden abgewiesen.
   3. live ab: Testkonto gelöscht. Aufruf: node tools/v7400b-mess-browser.mjs [--behalten]. RC=0 gleich. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9677;
const behalten = process.argv.includes('--behalten');
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b, ist) => { console.log(`${b ? 'grün' : 'ROT '} ${t}${!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 700) : ''}`); if (!b) rot++; };
const LIVE = path.join(WURZEL, 'tools', 'v7400b-mess.live.cjs');
const live = (modus) => execSync(`ssh ${SERVER} "docker exec -i -w /app dealpilot-backend node - ${modus}"`, { input: fs.readFileSync(LIVE), encoding: 'utf8', timeout: 300000 });
const KARTE = { mw: { low: 380000, med: 420000, high: 460000 }, mm: { low: 3150, med: 3469, high: 3790 } };
const EIN = { plz: '32052', ort: 'Herford', str: '', hnr: '', objektart: 'MFH', wfl: '420', bj: '1965', kp: '420.000', nkm: '2.400', hg: '280', hg_split: '80',
  ek: '48426', zins: '4,76', tilg: '1,5', lageklasse: 'B', zustand: '', einheiten: '6' };

const roh = live('auf');
const zeile = roh.split('\n').find((z) => z.startsWith('ERGEBNIS '));
if (!zeile) { console.log(roh.slice(-1500)); process.exit(1); }
const C = JSON.parse(zeile.slice(9));
const K = JSON.parse(execSync(`ssh ${SERVER} "docker exec dealpilot-backend cat /tmp/v7400b-tok.json; docker exec dealpilot-backend rm -f /tmp/v7400b-tok.json"`, { encoding: 'utf8' }).trim());

const PROFIL = path.join(os.tmpdir(), 'v7400b-profil-' + Date.now());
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
    /* lesend und die reinen Rechnungen laufen durch, Speichern und Käufe werden abgewiesen */
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method) && !/\/marktbericht\/(potenzial|mieten-je-wohnung|wertparameter\/zinssatz)/.test(q.url)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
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
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1200);
await ev(`localStorage.clear(); sessionStorage.clear();
  localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
  localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: 'user', token: ${JSON.stringify(K.t)}, createdAt: Date.now() }));
  localStorage.setItem('dp_detailgrad', '3'); return 1;`);
await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
for (let i = 0; i < 160; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && typeof window.__qcMountIframe === 'function')`)) break; }
await schlaf(3000);
await ev(`var h = document.createElement('div'); h.id = 'v7400b-host'; h.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff'; document.body.appendChild(h); window.__qcMountIframe(h); return 1;`);
for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`var f = document.getElementById('qc-v17-frame'); var w = f && f.contentWindow; return !!(w && w.QcAuswertung && w.document.getElementById('qc_nkm') && typeof w._qcMietpotenzial === 'function')`)) break; }
const ver = await ev(`var w = document.getElementById('qc-v17-frame').contentWindow; return w.QcAuswertung.version + ' ' + (w.QcAuswertung.angebotQm ? 'angebotQm' : '-') + ' ' + document.getElementById('qc-v17-frame').getAttribute('src');`);
console.log('App: QcAuswertung ' + ver);
ok('App lädt qc-auswertung.js v7400b (Buster angekommen)', /^v7400b angebotQm/.test(ver), ver);

async function appText(karte) {
  await ev(`var w = document.getElementById('qc-v17-frame').contentWindow, d = w.document, E = ${JSON.stringify(EIN)};
    Object.keys(E).forEach(function (k) { var el = d.getElementById('qc_' + k); if (!el) return; el.value = E[k]; if (k === 'str') { el.dataset.ortskern = '1'; }
      try { el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); } catch (e) {} });
    var ms = d.getElementById('_mb_state'); if (!ms) { ms = d.createElement('input'); ms.type = 'hidden'; ms.id = '_mb_state'; d.body.appendChild(ms); } ms.value = ${JSON.stringify(karte ? JSON.stringify({ card: karte }) : '')};
    try { d.getElementById('qc_nkm').dispatchEvent(new w.Event('input', { bubbles: true })); } catch (e) {}
    return 1;`);
  let t = null;
  for (let i = 0; i < 20; i++) {   /* Mietspiegel und Gemeinde kommen asynchron: lesen, bis der Text stillsteht */
    await schlaf(1500);
    await ev(`var w = document.getElementById('qc-v17-frame').contentWindow; try { w.document.getElementById('qc_nkm').dispatchEvent(new w.Event('input', { bubbles: true })); } catch (e) {} return 1;`);
    await schlaf(500);
    const s = await ev(`var w = document.getElementById('qc-v17-frame').contentWindow, h = w.document.getElementById('qcb-host');
      var mp = w._qcMietpotenzial({ nkm: '2.400', wfl: '420', bj: '1965', plz: '32052', ort: 'Herford', objektart: 'MFH', einheiten: '6' }, null);
      return JSON.stringify({ text: h ? h.innerText : '', neu: mp && mp.neu ? { qm: mp.neu.qm, basis: mp.neu.basis, text: mp.neu.text } : null });`);
    if (s === t) break; t = s;
  }
  return JSON.parse(t);
}
const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();
const abschnitt = (s) => { const n = norm(s); const a = n.indexOf('angesetztemiete'), b = n.indexOf('dafür', a); return a >= 0 ? n.slice(a, b > a ? b : undefined) : ''; };
const ersterUnterschied = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= Math.max(a.length, b.length) ? -1 : i; };

for (const [name, karte, con] of [['mit Marktpreisindikation (8,26 €/m²)', KARTE, C.mit], ['ohne Marktpreisindikation', null, C.ohne]]) {
  const a = await appText(karte);
  const sa = abschnitt(a.text), sc = norm(con.text);
  const p = ersterUnterschied(sa, sc);
  console.log('  ' + name + ': App neu ' + JSON.stringify(a.neu));
  ok(`${name}: Miete und Mietpotenzial App = Connector (${sc.length} Zeichen)`, sa.length > 50 && p < 0, { app: sa.slice(Math.max(0, p - 60), p + 120), con: sc.slice(Math.max(0, p - 60), p + 120) });
  if (karte) ok(`${name}: Neuvermietung 7,43 €/m² Marktdurchschnitt nach Abschlag, kein „120 %“`, a.neu && a.neu.qm === 7.43 && a.neu.basis === 'markt_abschlag' && !/120%/.test(sa), a.neu);
  else ok(`${name}: Rückfall Vergleichsmiete × 1,2 mit Grund`, a.neu && a.neu.basis === 'faktor' && /weilkeineangebotsmietenvorliegen/.test(sc), a.neu);
}
console.log('Connector Score mit Karte ' + C.mit.score + ', ohne ' + C.ohne.score);
console.log('Schreibende App-Aufrufe abgewiesen: ' + abgewiesen);
try { await cdp('Browser.close'); } catch (e) {} try { chrome.kill(); } catch (e) {}
if (!behalten) console.log(live('ab').trim());
console.log(rot ? 'ROT: ' + rot : 'SAUBER');
process.exit(rot ? 1 : 0);
