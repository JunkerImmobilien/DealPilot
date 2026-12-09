#!/usr/bin/env node
/* landing-beispiel-browser.mjs — landing-beispiele-1 (09.12.2026)
 *
 * NUR Staging, eigener Headless-Chrome mit eigenem Profil (nie die Chrome-Erweiterung). Konto und Objekt aus
 * tools/landing-beispiel-konto.js (Kurz-Token aus dem Backend-Container). Das Konto gehoert nur diesem Beispiel,
 * schreibende Aufrufe der App sind dort erlaubt (Speichern, Marktbericht Stufe 3 auf das Kontingent des Kontos).
 *
 *   node tools/landing-beispiel-browser.mjs messen [--speichern]  Objekt laden (optional speichern), Kennzahlen und Scores
 *   node tools/landing-beispiel-browser.mjs bericht           Marktbericht Stufe 3 fuer das Objekt abrufen (wie der Knopf)
 *   node tools/landing-beispiel-browser.mjs film [--seite=index.html]  Film anklicken, Quelle aus videos.json und Laden pruefen
 *   node tools/landing-beispiel-browser.mjs landing --bilder=<ordner> [--seite=claude-chatgpt.html]
 *                                                             Landing auf Staging bei 1280 und 390 px fotografieren und messen
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const LANDING = (process.argv.find((a) => a.startsWith('--basis=')) || '--basis=https://staging.dealpilot.immo').slice(8);   /* --basis=https://dealpilot.immo fuer den Nachweis auf Prod (nur lesen) */
const PORT = 9683;
const MODUS = process.argv[2] || 'messen';
const args = Object.fromEntries(process.argv.slice(3).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let K = null;
if (MODUS === 'messen' || MODUS === 'bericht') {
  K = JSON.parse(execSync(`ssh ${SERVER} "docker exec dealpilot-backend cat /tmp/landing-beispiel-token.json"`).toString());
}

const PROFIL = path.join(os.tmpdir(), 'lb-profil-' + Date.now());
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFIL, '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
let ws = null, id = 0; const offen = new Map();
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; offen.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
for (let i = 0; i < 40; i++) { try { const t = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch (e) {} await schlaf(250); }
await new Promise((r) => ws.addEventListener('open', r));
const konsole = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && offen.has(m.id)) { offen.get(m.id)(m); offen.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') konsole.push('FEHLER ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
});
await cdp('Page.enable'); await cdp('Runtime.enable');
const ev = async (x) => {
  const r = await cdp('Runtime.evaluate', { expression: '(async()=>{' + x + '})()', awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result && r.result.result ? r.result.result.value : null;
};
async function bild(datei, ganz) {
  let clip;
  if (ganz) { const m = await cdp('Page.getLayoutMetrics'); const c = m.result.cssContentSize; clip = { x: 0, y: 0, width: c.width, height: Math.min(c.height, 16000), scale: 1 }; }
  const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!ganz, clip });
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, Buffer.from(r.result.data, 'base64'));
}
function ende(rc) { try { chrome.kill(); } catch (e) {} setTimeout(() => process.exit(rc), 300); }

async function appLaden() {
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1200);
  await ev(`localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
    localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: 'user', token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 7000000 }));
    return 1;`);
  await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
  for (let i = 0; i < 160; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && typeof loadSaved === 'function')`)) break; }
  await schlaf(4000);
  await ev(`try { setMainView('single'); } catch (e) {} try { await loadSaved(${JSON.stringify(K.objekt)}); } catch (e) {} return 1;`);
  await schlaf(6000);
}
const MESSUNG = `
  var k = (window.State && State.kpis) || {}, out = {};
  try { var r2 = window.DealScore2.compute(window._buildDeal2FromState()); out.ids = r2 && Math.round(r2.score); out.ids_inv = r2 && r2.investment && Math.round(r2.investment.score); out.ids_fin = r2 && r2.finanzierung && Math.round(r2.finanzierung.score); out.deckel = r2 && r2.deckel; out.ohne_deckel = r2 && r2.score_ohne_deckel; out.kat = r2 && r2.categories ? Object.keys(r2.categories).map(function (k) { var c = r2.categories[k] || {}; return k + ':' + Math.round(c.score) + (c.kpis ? '[' + Object.keys(c.kpis).map(function (x) { var q = c.kpis[x] || {}; return x + '=' + (q.points != null ? q.points : q.score); }).join(',') + ']' : ''); }).join(' | ') : null; out.neg = r2 && (r2.negatives || []).map(function (n) { return [n.kategorie, n.name, n.points, n.value, n.max].join("/"); }); } catch (e) { out.ids_fehler = e.message; }
  try { var r1 = DealScore.compute(); out.ds = r1 && Math.round(r1.score); } catch (e) { out.ds_fehler = e.message; }
  try { out.stufe = window.ScoreTier ? ScoreTier.stufe(out.ids).wort : null; } catch (e) {}
  try { out.bereit = window.DpWertZielbild && DpWertZielbild.bereit ? DpWertZielbild.bereit() : null; } catch (e) {}
  ['cf_m','cf_ns','dscr','bmy','nmy','ltv','ek_rendite','faktor'].forEach(function (x) { if (k[x] != null) out[x] = k[x]; });
  out.kp = (document.getElementById('kp') || {}).value; out.nkm = (document.getElementById('nkm') || {}).value; out.d1z = (document.getElementById('d1z') || {}).value;
  out.kpis_keys = Object.keys(k).slice(0, 80).join(',');
  return out;`;

if (MODUS === 'messen') {
  await appLaden();
  if (args.speichern) { await ev(`try { if (typeof saveObj === 'function') await saveObj(); } catch (e) {} return 1;`); await schlaf(3000); console.log('gespeichert'); }
  console.log(JSON.stringify(await ev(MESSUNG), null, 1));
  if (konsole.length) console.log(konsole.slice(0, 5).join('\n'));
  ende(0);
} else if (MODUS === 'bericht') {
  await appLaden();
  const t0 = Date.now();
  const r = await ev(`try { await DealPilotMB.run({ stufe: 3 }); return 'ok'; } catch (e) { return 'fehler ' + e.message; }`);
  console.log('run', r, Math.round((Date.now() - t0) / 1000) + ' s');
  for (let i = 0; i < 120; i++) { await schlaf(2000); const s = await ev(`return document.body.innerText.match(/(Wertermittlung|Marktbericht)[^\\n]{0,80}(fertig|bereit|abgeschlossen)/i) ? 1 : 0`); if (s) break; }
  await schlaf(5000);
  await ev(`try { if (typeof saveObj === 'function') await saveObj(); } catch (e) {} return 1;`);
  await schlaf(3000);
  console.log(JSON.stringify(await ev(MESSUNG), null, 1));
  if (konsole.length) console.log(konsole.slice(0, 5).join('\n'));
  ende(0);
} else if (MODUS === 'film') {
  /* Film abspielen: Klick auf das Vorschaubild, Quelle muss aus videos.json kommen und laden */
  const seite = typeof args.seite === 'string' ? args.seite : 'claude-chatgpt.html';
  await cdp('Page.navigate', { url: LANDING + '/' + seite + '?_=' + Date.now() });
  await schlaf(5000);
  await ev(`var b = document.querySelector('[data-vt-film] .lbf-start'); if (b) b.click(); return !!b;`);
  await schlaf(6000);
  console.log(JSON.stringify(await ev(`var v = document.querySelector('[data-vt-film] video'); if (!v) return null;
    var j = await (await fetch('assets/videothek/videos.json', { cache: 'no-cache' })).json(); var e = j.videos.filter(function (x) { return x.id === v.closest('[data-vt-film]').getAttribute('data-vt-film'); })[0];
    return { src: v.currentSrc, ausJson: !!e && (v.currentSrc.indexOf(e.datei_ton) >= 0 || v.currentSrc.indexOf(e.datei) >= 0), readyState: v.readyState, fehler: v.error && v.error.code, dauer: v.duration, laeuft: !v.paused, zeit: v.currentTime };`)));
  ende(0);
} else if (MODUS === 'landing') {
  const seite = typeof args.seite === 'string' ? args.seite : 'claude-chatgpt.html';
  const ziel = path.resolve(WURZEL, typeof args.bilder === 'string' ? args.bilder : 'Dateien/Demos/landing-beispielberichte-2026-12-09');
  const anker = typeof args.anker === 'string' ? args.anker.split(',') : ['#claude-film', '#beispielberichte'];
  for (const [breite, mobil] of [[1280, false], [390, true]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: mobil ? 844 : 900, deviceScaleFactor: 1, mobile: mobil });
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: mobil });
    await cdp('Page.navigate', { url: LANDING + '/' + seite + '?_=' + Date.now() });
    await schlaf(5000);
    const m = await ev(`var o = { breite: innerWidth, querlauf: document.documentElement.scrollWidth > innerWidth + 1, anker: {} };
      ${JSON.stringify(anker)}.forEach(function (a) { var e = document.querySelector(a); if (!e) { o.anker[a] = null; return; }
        var r = e.getBoundingClientRect(); o.anker[a] = { sichtbar: !e.hidden && r.height > 0, w: Math.round(r.width), h: Math.round(r.height), rechts: Math.round(r.right),
          zuBreit: Array.prototype.some.call(e.querySelectorAll('*'), function (x) { var q = x.getBoundingClientRect(); return q.right > innerWidth + 1; }),
          bilder: Array.prototype.map.call(e.querySelectorAll('img'), function (i) { return (i.complete && i.naturalWidth > 0) ? 'ok' : 'FEHLT ' + i.getAttribute('src'); }),
          links: Array.prototype.map.call(e.querySelectorAll('a[href]'), function (l) { return l.getAttribute('href'); }) }; });
      return o;`);
    console.log(breite + ' px ' + JSON.stringify(m));
    for (const a of anker) {
      /* Bereich per Clip aus der ganzen Seite (die Landing scrollt weich, ein Bild nach scrollIntoView zeigte noch den Kopf) */
      const r = await ev(`var e = document.querySelector(${JSON.stringify(a)}); if (!e || e.hidden) return null; var s = e.closest('.sk') || e;
        Array.prototype.forEach.call(document.querySelectorAll('img[loading=lazy]'), function (i) { i.loading = 'eager'; });
        var q = s.getBoundingClientRect(); return { y: Math.max(0, q.top + scrollY - 20), h: Math.min(q.height + 40, 5000) };`);
      if (!r) continue;
      await schlaf(2500);
      const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: r.y, width: breite, height: r.h, scale: 1 } });
      fs.mkdirSync(ziel, { recursive: true });
      fs.writeFileSync(path.join(ziel, seite.replace(/\.html$/, '') + '-' + a.replace(/[^a-z0-9-]/gi, '') + '-' + breite + '.png'), Buffer.from(shot.result.data, 'base64'));
    }
  }
  if (konsole.length) console.log(konsole.slice(0, 5).join('\n'));
  ende(0);
}
