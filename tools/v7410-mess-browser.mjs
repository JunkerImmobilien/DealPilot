#!/usr/bin/env node
/* v7410-mess-browser.mjs · v7410 — Nachweis auf STAGING (Marcel 10.12.2026): Neuvermietung = Oberwert × Faktor (mit Bremse + 10 %),
   darunter Schnitt und Spanne aus der genauesten Quelle (Mietspiegel, sonst DealPilot-Näherung), Angebote im Umkreis nachrangig.
   1. tools/v7410-mess.live.cjs im Backend-Container: Testkonto @v7410-pruefer.dealpilot.test, quickcheck_auswertung des Connectors
      (echte Route) für den erfundenen MFH-Fall aus v7400b mit und ohne Karte und die vier Fälle aus tools/mcp-quickcheck/app-referenz.json.
   2. headless Chrome mit Kurz-Token des Testkontos: Quick-Check der App mit denselben Eingaben, #qcb-host gegen den Connector.
      Straße bleibt leer (Ortskern), damit keine Marktpreisindikation läuft. Schreibende API-Aufrufe werden abgewiesen.
   3. --referenz ersetzt in app-referenz.json nur den Abschnitt Miete bis Mietpotenzial durch die Messung und ergänzt unten der Spanne
      (nur wenn alles gleich). Score und Zielkaufpreis hängen am Profil des Kontos und bleiben eingefroren.
   4. --anschrift="Straße|Nr|PLZ|Ort|Baujahr|Fläche|Art" ruft zusätzlich das Werkzeug mietspiegel im Container (Anschrift nicht im Repo).
   Testkonto danach gelöscht. Aufruf: node tools/v7410-mess-browser.mjs [--referenz] [--anschrift=…] [--behalten]. RC=0 gleich. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9678;
const behalten = process.argv.includes('--behalten');
const ANSCHRIFT = (process.argv.find((a) => a.startsWith('--anschrift=')) || '').slice(12);
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b, ist) => { console.log(`${b ? 'grün' : 'ROT '} ${t}${!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 700) : ''}`); if (!b) rot++; };
const LIVE = path.join(WURZEL, 'tools', 'v7410-mess.live.cjs');
const REF_PFAD = path.join(WURZEL, 'tools', 'mcp-quickcheck', 'app-referenz.json');
const REF = JSON.parse(fs.readFileSync(REF_PFAD, 'utf8'));
execSync(`ssh ${SERVER} "docker exec -i dealpilot-backend sh -c 'cat > /tmp/v7410-ref.json'"`, { input: JSON.stringify(REF.faelle.map((f) => ({ name: f.name, inputs: f.inputs }))), encoding: 'utf8' });
const ANS_B64 = Buffer.from(ANSCHRIFT, 'utf8').toString('base64');
const live = (modus) => execSync(`ssh ${SERVER} "docker exec -i -w /app -e V7410_ANSCHRIFT_B64=${modus === 'auf' ? ANS_B64 : ''} dealpilot-backend node - ${modus}"`, { input: fs.readFileSync(LIVE), encoding: 'utf8', timeout: 400000 });
const KARTE = { mw: { low: 380000, med: 420000, high: 460000 }, mm: { low: 3150, med: 3469, high: 3790 } };
const EIN = { plz: '32052', ort: 'Herford', str: '', hnr: '', objektart: 'MFH', wfl: '420', bj: '1965', kp: '420.000', nkm: '2.400', hg: '280', hg_split: '80',
  ek: '48426', zins: '4,76', tilg: '1,5', lageklasse: 'B', zustand: '', einheiten: '6' };

const roh = live('auf');
const zeile = roh.split('\n').find((z) => z.startsWith('ERGEBNIS '));
if (!zeile) { console.log(roh.slice(-1500)); process.exit(1); }
const C = JSON.parse(zeile.slice(9));
const K = JSON.parse(execSync(`ssh ${SERVER} "docker exec dealpilot-backend cat /tmp/v7410-tok.json; docker exec dealpilot-backend rm -f /tmp/v7410-tok.json /tmp/v7410-ref.json"`, { encoding: 'utf8' }).trim());

const PROFIL = path.join(os.tmpdir(), 'v7410-profil-' + Date.now());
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
await ev(`var h = document.createElement('div'); h.id = 'v7410-host'; h.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff'; document.body.appendChild(h); window.__qcMountIframe(h); return 1;`);
for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`var f = document.getElementById('qc-v17-frame'); var w = f && f.contentWindow; return !!(w && w.QcAuswertung && w.document.getElementById('qc_nkm') && typeof w._qcMietpotenzial === 'function')`)) break; }
const ver = await ev(`var w = document.getElementById('qc-v17-frame').contentWindow; return (w.DpMietpotenzial && w.DpMietpotenzial.neuMaximum ? 'neuMaximum' : '-') + ' ' + document.getElementById('qc-v17-frame').getAttribute('src');`);
console.log('App: ' + ver);
ok('App lädt quickcheck-app.html?v=v7410 mit Kern neuMaximum (Buster angekommen)', /^neuMaximum .*quickcheck-app\.html\?v=v7410/.test(ver), ver);

async function appText(karte, E) {
  await ev(`var w = document.getElementById('qc-v17-frame').contentWindow, d = w.document, E = ${JSON.stringify(E)};
    Object.keys(E).forEach(function (k) { var el = d.getElementById('qc_' + k); if (!el) return; el.value = E[k]; if (k === 'str') { el.value = ''; el.dataset.ortskern = '1'; }
      try { el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); } catch (e) {} });
    var ms = d.getElementById('_mb_state'); if (!ms) { ms = d.createElement('input'); ms.type = 'hidden'; ms.id = '_mb_state'; d.body.appendChild(ms); } ms.value = ${JSON.stringify(karte ? JSON.stringify({ card: karte }) : '')};
    try { d.getElementById('qc_nkm').dispatchEvent(new w.Event('input', { bubbles: true })); } catch (e) {}
    return 1;`);
  let t = null;
  for (let i = 0; i < 20; i++) {   /* Mietspiegel und Gemeinde kommen asynchron: lesen, bis der Text stillsteht */
    await schlaf(1500);
    await ev(`var w = document.getElementById('qc-v17-frame').contentWindow; try { w.document.getElementById('qc_nkm').dispatchEvent(new w.Event('input', { bubbles: true })); } catch (e) {} return 1;`);
    await schlaf(500);
    const s = await ev(`var w = document.getElementById('qc-v17-frame').contentWindow, h = w.document.getElementById('qcb-host'), E = ${JSON.stringify(E)};
      var mp = w._qcMietpotenzial({ nkm: E.nkm, wfl: E.wfl, bj: E.bj, plz: E.plz, ort: E.ort, objektart: E.objektart, einheiten: E.einheiten }, null);
      return JSON.stringify({ text: h ? h.innerText : '', neu: mp && mp.neu ? { qm: mp.neu.qm, basis: mp.neu.basis, text: mp.neu.text, einordnung: mp.neu.einordnung, angebote_satz: mp.neu.angebote_satz } : null });`);
    if (s === t) break; t = s;
  }
  return JSON.parse(t);
}
const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();
const abschnitt = (s) => { const n = norm(s); const a = n.indexOf('angesetztemiete'), b = n.indexOf('dafür', a); return a >= 0 ? n.slice(a, b > a ? b : undefined) : ''; };
const ersterUnterschied = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= Math.max(a.length, b.length) ? -1 : i; };

for (const [name, karte, con] of [['MFH mit Marktpreisindikation (8,26 €/m²)', KARTE, C.mit], ['MFH ohne Marktpreisindikation', null, C.ohne]]) {
  const a = await appText(karte, EIN);
  const sa = abschnitt(a.text), sc = norm(con.text);
  const p = ersterUnterschied(sa, sc);
  console.log('  ' + name + ': App neu ' + JSON.stringify(a.neu));
  ok(`${name}: Miete und Mietpotenzial App = Connector (${sc.length} Zeichen)`, sa.length > 50 && p < 0, { app: sa.slice(Math.max(0, p - 60), p + 120), con: sc.slice(Math.max(0, p - 60), p + 120) });
  ok(`${name}: Maximum = Oberwert × 1,2, Zeile Schnitt laut Mietspiegel, ${karte ? 'Angebote im Umkreis mit Schnitt' : '„Angebote im Umkreis liegen nicht vor“'}, kein Abschlag`,
    a.neu && a.neu.basis === 'faktor' && /laut Mietspiegel/.test(a.neu.einordnung || '') && (karte ? /Angebote im Umkreis: Schnitt 8,26/.test(a.neu.text) : /Angebote im Umkreis liegen nicht vor/.test(a.neu.text)) && !/abschlag/.test(sa), a.neu);
  ok(`${name}: Connector liefert miete.neuvermietung.max_qm ${con.neu && con.neu.max_qm} = App ${a.neu && a.neu.qm}`, !!(con.neu && a.neu && con.neu.max_qm === a.neu.qm), con.neu);
}
/* die vier Fälle der App-Referenz: Miete und Mietpotenzial (#qcb-host) gegen den Connector mit echter Route */
const neueTexte = [];
for (let k = 0; k < REF.faelle.length; k++) {
  const f = REF.faelle[k], con = C.ref[k];
  const a = await appText(null, f.inputs);
  neueTexte.push(a.text);
  const sa = abschnitt(a.text), sc = norm(con.text), p = ersterUnterschied(sa, sc);
  ok(`${f.name}: Miete und Mietpotenzial App = Connector (${sc.length} Zeichen), Score App-Karte beginnt mit ${con.score}`, sa.length > 50 && p < 0 && norm(a.text).startsWith(String(con.score)),
    { app: sa.slice(Math.max(0, p - 60), p + 120), con: sc.slice(Math.max(0, p - 60), p + 120) });
}
if (process.argv.includes('--referenz') && !rot) {
  /* nur der Abschnitt „Angesetzte Miete“ bis vor „Dafür“: Score, Zielkaufpreis und Urteil hängen am Profil des Kontos und bleiben eingefroren */
  const seg = (t) => { const l = t.toLowerCase(), a = l.indexOf('angesetzte miete'); return [a, l.indexOf('dafür', a)]; };
  REF.faelle.forEach((f, k) => { const [a, b] = seg(f.text), [c, d] = seg(neueTexte[k]); if (a >= 0 && b > a && c >= 0 && d > c) f.text = f.text.slice(0, a) + neueTexte[k].slice(c, d) + f.text.slice(b); });
  Object.keys(C.mietspiegel || {}).forEach((ags) => { const w = REF.mietspiegel[ags] && REF.mietspiegel[ags].werte; if (w && C.mietspiegel[ags].unten > 0) w.unten = C.mietspiegel[ags].unten; });
  REF.nachgezogen = 'v7410 10.12.2026: Abschnitt Angesetzte Miete bis Mietpotenzial im Browser auf Staging neu gemessen (tools/v7410-mess-browser.mjs --referenz), unten der Spanne ergänzt. Davor: ' + REF.nachgezogen;
  fs.writeFileSync(REF_PFAD, JSON.stringify(REF, null, 1) + '\n');
  console.log('app-referenz.json neu geschrieben (' + REF.faelle.length + ' Texte, Mietspiegel: ' + JSON.stringify(C.mietspiegel) + ')');
}
if (C.anschrift) console.log('Anschrift (Werkzeug mietspiegel): ' + JSON.stringify(C.anschrift));
console.log('Connector Score mit Karte ' + C.mit.score + ', ohne ' + C.ohne.score + ', Referenzfälle ' + C.ref.map((x) => x.score).join('/'));
console.log('Schreibende App-Aufrufe abgewiesen: ' + abgewiesen);
try { await cdp('Browser.close'); } catch (e) {} try { chrome.kill(); } catch (e) {}
if (!behalten) console.log(live('ab').trim());
console.log(rot ? 'ROT: ' + rot : 'SAUBER');
process.exit(rot ? 1 : 0);
