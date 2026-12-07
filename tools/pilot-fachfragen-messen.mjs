#!/usr/bin/env node
/* tools/pilot-fachfragen-messen.mjs — v6440 · Der Pilot (F1) auf Staging mit Fachfragen, im eigenen Headless-Chrome
 *
 * Marcel 07.12.2026: „ja, auch den Pilot anpassen“. Misst NUR LESEND auf https://app.staging.dealpilot.immo im Demokonto der
 * Videoreihe (kurzes Token aus dem Container, nie ausgegeben, jeder schreibende API-Aufruf im Browser abgewiesen), nie im sichtbaren
 * Chrome. Je Frage: Pilot-Blase öffnen (DealPilotBlase.hilfe({ frage })), Inhalt auslesen (erste Antwort, Glossar-Karte, Treffer,
 * Lernvideos mit Kapitel, Stationen im Prozess-Atlas, Rubriken, Ausblenden, Support-Angebot) und ein Bild der Blase speichern.
 *
 * Aufruf:  node tools/pilot-fachfragen-messen.mjs --name=vorher|nachher [--bilder=Dateien/Demos/pilot-fachfragen-2026-12-07]
 * RC=0, wenn jede Frage mit „nachher“ eine Antwort mit Quelle, ein Video oder einen Atlas-Sprung zeigt (bei „vorher“ nur Messung). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const NAME = arg('name', 'nachher');
const BILDER = path.resolve(WURZEL, arg('bilder', 'Dateien/Demos/pilot-fachfragen-2026-12-07'));
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const MAIL = 'videoreihe@video-demo.dealpilot.test';
const FRAGEN = [
  ['mietpreisbremse', 'Was ist die Mietpreisbremse?'],
  ['spekulationsfrist', 'Wie funktioniert die Spekulationsfrist?'],
  ['kappungsgrenze', 'Wie funktioniert die Kappungsgrenze?'],
  ['liegenschaftszins', 'Was ist der Liegenschaftszins?'],
  ['jahresabschluss', 'Wie mache ich den Jahresabschluss?']
];
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, rot = 0;
const ok = (b, t) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; };

/* kurzes Token (20 min) im Container, die Datei verlässt den Server nicht über die Ausgabe hinaus */
const tokJs = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');(async()=>{
  if(String(process.env.APP_URL||'').indexOf('staging')<0){console.log('NICHT_STAGING');process.exit(1);}
  const r=await query('SELECT id,email,name FROM users WHERE email=$1',[${JSON.stringify(MAIL)}]);
  if(!r.rowCount){console.log('KEIN_KONTO');process.exit(1);}
  const u=r.rows[0];console.log(JSON.stringify({id:u.id,email:u.email,name:u.name,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}));process.exit(0);})();`;
const tmp = path.join(os.tmpdir(), 'pff-tok.js');
fs.writeFileSync(tmp, tokJs);
execSync(`scp -q "${tmp}" ${SERVER}:/tmp/pff-tok.js`);
fs.unlinkSync(tmp);
const K = JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/pff-tok.js dealpilot-backend:/app/pff-tok.js && docker exec dealpilot-backend node /app/pff-tok.js; docker exec dealpilot-backend rm -f /app/pff-tok.js; rm -f /tmp/pff-tok.js"`, { encoding: 'utf8' }).trim().split('\n').pop());

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((x) => fs.existsSync(x));
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'pff-chrome-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 100 && !port; i++) { await schlaf(100); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let cid = 0, abgewiesen = 0; const warten = {};
const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; return; }
  if (m.method === 'Fetch.requestPaused') {
    const q = m.params.request;
    if (!/^(GET|HEAD|OPTIONS)$/.test(q.method)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
    else cdp('Fetch.continueRequest', { requestId: m.params.requestId });
  }
});
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });
const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: '(async()=>{' + x + '})()', awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : null; };
async function breite(w) { await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: w < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 600 }); }

try {
  await breite(1440);
  await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1500);
  await js(`localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
    localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: 'user', token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1200000 }));
    localStorage.setItem('dp_detailgrad', '3'); localStorage.setItem('dp_pilot_modus', 'hilfe'); return 1;`);
  await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
  for (let i = 0; i < 120; i++) { await schlaf(500); if (await js(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && window.DealPilotBlase && DealPilotBlase.hilfe && window.DpPilot && document.querySelector('.sb-card'))`)) break; }
  await schlaf(1500);
  const stand = await js(`var s=[...document.scripts].map(x=>x.src).filter(x=>/pilot-eins|hilfe-suche-kern|pilot-hilfe-daten/.test(x)).map(x=>x.replace(/^.*\\/js\\//,''));
    document.querySelectorAll('.dp-onboarding').forEach(e=>e.remove()); return { skripte: s, version: window.DpPilot && DpPilot.VERSION, kern: !!window.DpHilfeSuche, daten: !!window.DpPilotHilfeDaten };`);
  console.log('Stand ' + NAME + ': ' + JSON.stringify(stand));
  fs.mkdirSync(BILDER, { recursive: true });
  const MESS = `var b=document.getElementById('dp-blase'), w=document.getElementById('dp-blase-wissen'); if(!b||!w) return {fehlt:true};
    var I=w.querySelector('.dpp-inhalt'); var tx=s=>(s||'').replace(/\\s+/g,' ').trim();
    var q1=I.querySelector('.dpp-q.auf'), gl=I.querySelector('.dpp-gl');
    return { an: b.classList.contains('an'), erste: gl ? 'Glossar: '+tx(gl.querySelector('.t').innerText) : (q1 ? tx(q1.innerText) : ''), antwort: tx((I.querySelector('.dpp-a')||gl||{}).innerText||'').slice(0,160),
      treffer: I.querySelectorAll('.dpp-q').length, videos: [...I.querySelectorAll('.dpp-vid')].map(x=>tx(x.innerText)), videoZiele: [...I.querySelectorAll('.dpp-vid')].map(x=>x.getAttribute('data-dpp-ziel')),
      atlas: [...I.querySelectorAll('[data-dpp-ziel]')].filter(x=>/"atlas"/.test(x.getAttribute('data-dpp-ziel'))).map(x=>tx(x.innerText)),
      app: [...I.querySelectorAll('.dpp-weg')].filter(x=>/"tip"|"tab"|"aktion"|"reiter"/.test(x.getAttribute('data-dpp-ziel')||'')).map(x=>tx(x.innerText)),
      nichts: /finde ich nichts/.test(I.innerText), ticket: !!I.querySelector('[data-dpp-flow="support"]'),
      ueberlauf: w.scrollWidth > w.clientWidth + 1, text: I.innerText };`;
  const erg = {};
  for (const [k, q] of FRAGEN) {
    await js(`DealPilotBlase.hilfe({ frage: ${JSON.stringify(q)} }); return 1;`); await schlaf(900);
    const m = await js(MESS); erg[k] = m;
    console.log('  ··  „' + q + '“ → ' + (m.nichts ? 'nichts gefunden' : m.erste) + ' · ' + m.treffer + ' Treffer · Videos ' + m.videos.length + ' · Atlas ' + m.atlas.length);
    if (m.videos.length) console.log('        Video: ' + m.videos[0]);
    if (m.atlas.length) console.log('        Atlas: ' + m.atlas.join(' | '));
    const bb = await js(`var r=document.getElementById('dp-blase').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};`);
    const shot = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: bb.x, y: bb.y, width: bb.w, height: bb.h, scale: 1 } });
    fs.writeFileSync(path.join(BILDER, NAME + '-' + k + '-1440.png'), Buffer.from(shot.result.data, 'base64'));
    /* zweites Bild: ans Ende der Blase gerollt (Lernvideos, Prozess-Atlas) */
    if (await js(`var w=document.getElementById('dp-blase-wissen'); if (w.scrollHeight <= w.clientHeight + 4) return false; w.scrollTop = w.scrollHeight; return true;`)) {
      await schlaf(300);
      const s2 = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: bb.x, y: bb.y, width: bb.w, height: bb.h, scale: 1 } });
      fs.writeFileSync(path.join(BILDER, NAME + '-' + k + '-1440-unten.png'), Buffer.from(s2.result.data, 'base64'));
    }
  }
  /* Handy: eine Frage bei 390 px, Blatt von unten */
  await breite(390); await schlaf(600);
  await js(`DealPilotBlase.hilfe({ frage: 'Was ist die Mietpreisbremse?' }); return 1;`); await schlaf(900);
  const h = await js(MESS);
  const sh = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(BILDER, NAME + '-mietpreisbremse-390.png'), Buffer.from(sh.result.data, 'base64'));
  console.log('  ··  390 px: ' + (h.nichts ? 'nichts' : h.erste) + ', Überlauf ' + h.ueberlauf);
  /* Rubriken und Ausblenden bleiben: Startansicht nach Leeren, Reiter der Blase */
  await breite(1440); await schlaf(400);
  const start = await js(`DealPilotBlase.hilfe({}); await new Promise(r=>setTimeout(r,500)); var w=document.getElementById('dp-blase-wissen');
    return { rubriken: w.querySelectorAll('.dpp-rub').length, chips: [...w.querySelectorAll('.dpp-chip')].map(x=>x.innerText.trim()), ausblenden: !!document.querySelector('#dp-blase [data-dpb-aus], #dp-blase .dpb-aus, [data-blase-aus]') };`);
  console.log('  ··  Start: ' + start.rubriken + ' Rubriken, Knöpfe ' + start.chips.join(', '));
  fs.writeFileSync(path.join(BILDER, NAME + '-messung.json'), JSON.stringify({ stand, fragen: erg, handy: h, start, abgewiesen }, null, 1));
  if (NAME === 'nachher') {
    for (const [k, q] of FRAGEN) {
      const m = erg[k];
      ok(!m.nichts && m.erste && (m.videos.length || m.atlas.length || /Glossar/.test(m.erste)), '„' + q + '“: ' + m.erste + (m.videos.length ? ', Video ' + m.videos[0] : ''));
    }
    ok(FRAGEN.some(([k]) => erg[k].videoZiele.some((z) => /"t":[1-9]/.test(z || ''))), 'mindestens ein Video springt ins Kapitel (t)');
    ok(!h.nichts && !h.ueberlauf, 'Handy 390 px: Antwort, kein Überlauf');
    ok(start.rubriken >= 10 && start.chips.some((c) => /Problem melden/.test(c)), 'Rubriken und Support-Angebot bleiben (' + start.rubriken + ' Rubriken)');
    ok(stand.kern && stand.daten, 'Kern und Daten geladen: ' + stand.skripte.join(', '));
  }
  console.log('  ··  ' + abgewiesen + ' schreibende Aufrufe im Browser abgewiesen, Bilder in ' + path.relative(WURZEL, BILDER));
} finally { ws.close(); ch.kill(); }
console.log(rot ? 'ROT ' + rot + ' von ' + n : 'sauber ' + n + ' Punkte');
process.exit(rot ? 1 : 0);
