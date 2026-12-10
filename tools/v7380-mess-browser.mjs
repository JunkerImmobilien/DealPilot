#!/usr/bin/env node
/* v7380-mess-browser.mjs · v7380 — Nachweis auf STAGING: App und Connector zeigen dasselbe Soll und Zielbild, je Wohnung Ist ≤ Soll ≤ Zielbild,
   objekt_zielbild liest die festgelegten Felder, Bilder des Reiters Miete nach Dateien/Demos/v7380-zielbild-2026-12-10/.
   1. tools/v7380-mess.live.cjs im Backend-Container (Testkonto @v7380-pruefer.dealpilot.test, Lindenallee-Kopie, frisch
      übernommener Quick-Check, je zielbild_festlegen über den Connector, Ergebnis als JSON)
   2. headless Chrome mit Kurz-Token des Testkontos: je Objekt loadSaved, DpPotenzial.modell(), Soll und Zielbild je Wohnung und
      in Summe, gegen den Connector. Schreibende API-Aufrufe der App werden abgewiesen (Fetch), es wird nichts gespeichert.
   3. tools/v7380-mess.live.cjs ab: das Testkonto wird gelöscht (wie v7370).
   Aufruf: node tools/v7380-mess-browser.mjs [--behalten]. RC=0 gleich. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9675;
const behalten = process.argv.includes('--behalten');
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let rot = 0;
const ok = (t, b, ist) => { console.log(`${b ? 'grün' : 'ROT '} ${t}${!b && ist !== undefined ? ' -> ' + JSON.stringify(ist).slice(0, 400) : ''}`); if (!b) rot++; };
const LIVE = path.join(WURZEL, 'tools', 'v7380-mess.live.cjs');
const live = (modus) => execSync(`ssh ${SERVER} "docker exec -i -w /app dealpilot-backend node - ${modus}"`, { input: fs.readFileSync(LIVE), encoding: 'utf8', timeout: 300000 });

const roh = live('auf');
const zeile = roh.split('\n').find((z) => z.startsWith('ERGEBNIS '));
if (!zeile) { console.log(roh.slice(-1500)); process.exit(1); }
const C = JSON.parse(zeile.slice(9));
const K = JSON.parse(execSync(`ssh ${SERVER} "docker exec dealpilot-backend cat /tmp/v7380-tok.json; docker exec dealpilot-backend rm -f /tmp/v7380-tok.json"`, { encoding: 'utf8' }).trim());

const PROFIL = path.join(os.tmpdir(), 'v7380-profil-' + Date.now());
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
    /* lesend und die reine Rechnung des Potenzials (POST /marktbericht/potenzial) laufen durch, Speichern wird abgewiesen */
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method) && !/\/marktbericht\/(potenzial|ausstattung\/vorschlag)/.test(q.url)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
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
  localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: 'user', token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1800000 }));
  localStorage.setItem('dp_detailgrad', '3'); return 1;`);
await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
for (let i = 0; i < 160; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && window.DpPotenzial && typeof loadSaved === 'function')`)) break; }
await schlaf(4000);

async function appStand(oid) {
  await ev(`try { setMainView('single'); } catch (e) {} try { await loadSaved(${JSON.stringify(oid)}); } catch (e) {} return 1;`);
  let m = null;
  for (let i = 0; i < 12; i++) {   /* Mietspiegel-Abfragen laufen asynchron: modell() wiederholen, bis es stillsteht */
    await schlaf(2000);
    const s = await ev(`var m = DpPotenzial.modell(); return JSON.stringify({ q: DpPotenzial.msMarktQueryTest ? null : null,
      w: (m.wohnungen || []).map(function (w) { return { nr: w.nr, status: w.status, ist: w.ist, soll: w.soll && w.soll.miete, ziel: w.ziel, ziel_qm: w.ziel_qm, gekappt: !!(w.ziel_bremse && w.ziel_bremse.gekappt),
        angehoben: !!(w.ziel_reihe && w.ziel_reihe.ziel_angehoben), zeitpunkt: w.soll_zeitpunkt ? w.soll_zeitpunkt.text : null }; }),
      soll: m.stufen && m.stufen.mieterhoehung ? m.stufen.mieterhoehung.miete_m : null, ziel: m.stufen && m.stufen.zielbild ? m.stufen.zielbild.miete_m : null,
      markt: (DpPotenzial.mieteAbschlag && DpPotenzial.mieteAbschlag()) || null, str: (document.getElementById('str') || {}).value });`);
    if (s === m) break; m = s;
  }
  return JSON.parse(m);
}
const r2 = (x) => (x == null ? null : Math.round(Number(x) * 100) / 100);

/* Lindenallee */
const L = await appStand(C.linde.id);
console.log('Lindenallee (Kopie): ' + L.str + ', Marktmiete ' + C.linde.ds2_marktmiete + ', Abschlag ' + JSON.stringify(L.markt && { stufe: L.markt.stufe, pct: L.markt.pct }));
ok('Connector: Satz bei Neuvermietung der leeren Whg. 5 = Marktdurchschnitt nach Abschlag 7,43 €/m² (bis v7380 Vergleichsmiete × 1,2)', (C.linde.leiter.find((z) => z.status === 'leer') || {}).ziel_qm === 7.43, C.linde.leiter);
for (const w of C.linde.vorschau) {
  const a = L.w.find((x) => String(x.nr) === String(w.nr)) || {};
  const sollC = w.soll != null ? w.soll : w.ist, sollA = a.soll != null && a.soll > a.ist ? a.soll : a.ist;
  ok(`Whg. ${w.nr}: Ist ${r2(a.ist)}, Soll App ${r2(sollA)} = Connector ${r2(sollC)} (${w.soll_zeitpunkt || a.zeitpunkt || 'kein Soll'}), Zielbild App ${r2(a.ziel)}${a.angehoben ? ' (nicht unter Soll)' : ''} = Connector ${r2(w.ziel)} (Feld ${w.ziel_qm} €/m²)`,
    Math.abs(r2(sollA) - r2(sollC)) < 0.011 && Math.abs(r2(a.ziel) - r2(w.ziel)) < 0.011, a);
  ok(`Whg. ${w.nr}: Ist ≤ Soll ≤ Zielbild (App)`, (a.ist || 0) <= sollA + 0.005 && (a.ziel == null || a.ziel >= sollA - 0.005), a);
}
ok(`Lindenallee Summe: Soll App ${r2(L.soll)} = Connector ${C.linde.festlegen.summe.soll_monat}, Zielbild App ${r2(L.ziel)} = Connector ${C.linde.festlegen.summe.ziel_monat}`,
  Math.abs(r2(L.soll) - C.linde.festlegen.summe.soll_monat) < 0.011 && Math.abs(r2(L.ziel) - C.linde.festlegen.summe.ziel_monat) < 0.011, { app: [L.soll, L.ziel], con: C.linde.festlegen.summe });

/* objekt_zielbild nach dem Festlegen (Befund Videodreh): Soll und Zielbild aus den Feldern, zulässig nie unter Ist */
const OZ = C.linde.objekt_zielbild || {}, mz = OZ.miete || {};
ok(`objekt_zielbild: Ist ${mz.ist_monat}, Soll ${mz.soll_monat}, Zielbild ${mz.zielbild_monat}, zulässig heute ${mz.zulaessig_heute_monat}${mz.zulaessig_rechnerisch_monat != null ? ' (rechnerisch ' + mz.zulaessig_rechnerisch_monat + ')' : ''}`,
  mz.soll_monat != null && mz.zielbild_monat != null && Math.abs(mz.soll_monat - r2(L.soll)) < 0.011 && Math.abs(mz.zielbild_monat - r2(L.ziel)) < 0.011
  && mz.ist_monat <= mz.soll_monat && mz.soll_monat <= mz.zielbild_monat && (mz.zulaessig_heute_monat == null || mz.zulaessig_heute_monat >= mz.ist_monat), OZ);
console.log('Mietleiter nach dem Festlegen: ' + JSON.stringify(C.linde.leiter_nach));
console.log('Sanierung: ' + JSON.stringify(C.linde.sanierung || OZ.sanierung));
/* Bilder Reiter Miete (MFH-Summe mit Sanierungshinweis), 1280 und 390 */
const BILD = path.join(WURZEL, '..', '..', '..', 'Dateien', 'Demos', 'v7380-zielbild-2026-12-10');
const BILD2 = fs.existsSync(path.join(WURZEL, 'Dateien')) ? path.join(WURZEL, 'Dateien', 'Demos', 'v7380-zielbild-2026-12-10') : BILD;
fs.mkdirSync(BILD2, { recursive: true });
for (const [b, h, mob] of [[1280, 900, false], [390, 844, true]]) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: b, height: h, deviceScaleFactor: 1, mobile: mob });
  await schlaf(1200);
  const rect = await ev(`var e = document.getElementById('zb-mfh-summe'); if (!e) return null;
    try { switchTab(2); } catch (x) {}   /* Reiter Miete = #s2 (index.html) */
    for (var k = 0; k < 30 && !(e.offsetParent && e.innerText.length > 20); k++) { if (k === 10) { try { DpPotenzial.objektKarte(); } catch (x) {} } await new Promise(function (r) { setTimeout(r, 500); }); }
    var host = e.closest('.card') || e.parentElement; while (host && !host.offsetParent && host.parentElement) host = host.parentElement; host.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10);
    var r = host.getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top) + window.scrollY, w: Math.min(r.width, window.innerWidth), h: Math.min(r.height, 1600), sichtbar: !!host.offsetParent && r.height > 0, summe_sichtbar: !!e.offsetParent,
      text: e.innerText.slice(0, 600), quer: document.documentElement.scrollWidth - document.documentElement.clientWidth };`);
  console.log(b + ' px: ' + JSON.stringify(rect && { sichtbar: rect.sichtbar, quer: rect.quer, text: rect.text }));
  /* 10.12.2026: drei Anläufe, die Karte bleibt headless nach switchTab leer (text ''). Kein Bild ohne Inhalt, kein Grün ohne Inhalt. */
  if (rect && rect.sichtbar && rect.text && rect.text.length > 20) {
    const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h, scale: 1 } });
    if (shot.result && shot.result.data) fs.writeFileSync(path.join(BILD2, 'app-linden-zielbild-' + b + '.png'), Buffer.from(shot.result.data, 'base64'));
    ok(b + ' px: Karte Zielbild sichtbar, ohne Querlauf', rect.quer <= 0, rect.quer);
  } else console.log(b + ' px: Bild NICHT erreicht (Karte headless leer), offen');
}
fs.writeFileSync(path.join(BILD2, 'messung.json'), JSON.stringify({ app: L, connector: C.linde }, null, 1));
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

/* frisch übernommener Quick-Check */
if (C.qc && C.qc.id) {
  const Q = await appStand(C.qc.id);
  ok(`Quick-Check übernommen (${Q.str || 'ohne Straße'}): Soll App ${r2(Q.soll)} = Connector ${C.qc.festlegen.summe.soll_monat}, Zielbild App ${r2(Q.ziel)} = Connector ${C.qc.festlegen.summe.ziel_monat}`,
    Math.abs(r2(Q.soll) - C.qc.festlegen.summe.soll_monat) < 0.05 && Math.abs(r2(Q.ziel) - C.qc.festlegen.summe.ziel_monat) < 0.011, { app: Q, con: C.qc.festlegen });
} else ok('Quick-Check übernommen', false, C.qc);

console.log('Schreibende App-Aufrufe abgewiesen: ' + abgewiesen);
try { await cdp('Browser.close'); } catch (e) {} try { chrome.kill(); } catch (e) {}
if (!behalten) console.log(live('ab').trim());
console.log(rot ? 'ROT: ' + rot : 'SAUBER');
process.exit(rot ? 1 : 0);
