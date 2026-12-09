#!/usr/bin/env node
/* tools/stufe3-vorschau-messen.mjs · stufe3-vorschau-1 (v6680) · Reiter Objekt auf Staging im eigenen Headless-Chrome
 *
 * Misst NUR LESEND auf https://app.staging.dealpilot.immo an echten Objekten (NRW, BW, BY): Objekt laden, Marktbericht-
 * Stufe 3 wählen, die Karte „Marktbericht abrufen“ mit den Stufenkarten und der Qualitätsvorschau auslesen und ein Bild
 * der Karte speichern (1280 und 390 px, hell und dunkel). Kurzes Token des Objektinhabers aus dem Container (nie
 * ausgegeben). Jeder schreibende API-Aufruf wird im Browser abgewiesen, ausgenommen POST /marktbericht/stufe3-vorschau
 * (liest nur). Nie im sichtbaren Chrome, nie Produktion.
 *
 * Aufruf: node tools/stufe3-vorschau-messen.mjs --name=vorher|nachher [--bilder=Dateien/Demos/stufe3-vorschau-2026-12-08]
 * RC=0, wenn mit --name=nachher jedes Objekt eine Vorschau mit mindestens einem Verfahren zeigt. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const NAME = arg('name', 'nachher');
const BILDER = path.resolve(WURZEL, arg('bilder', 'Dateien/Demos/stufe3-vorschau-2026-12-08'));
/* stufenkarten-kompakt (v6700): --css=<datei> spritzt eine Demo-Gestalt ein (nur im Headless-Bild), --variante=a|b|k
   setzt dp_sk_variante; gemessen werden immer die Höhen der Kartenzeile und ihrer Teile */
const CSS = arg('css') ? fs.readFileSync(path.resolve(WURZEL, arg('css')), 'utf8') : null;
const VARIANTE = arg('variante');
const SKINS = (arg('skins', '1280-hell,390-hell,1280-dunkel')).split(',').map((x) => { const [w, h] = x.split('-'); return [Number(w), h]; });
const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const OBJEKTE = [
  ['nrw-efh', '208ddb89-522e-41f5-bff4-50224050e670'],
  ['nrw-etw', 'be5da3f4-0f8f-4881-8dc0-6f2ffecde632'],
  ['bw-etw', '4540cf32-3758-481d-a8c8-c9db30690b2a'],   /* Konstanz */
  ['by-etw', '6f142f60-839e-4ff9-8def-d09074e9c998'],   /* Würzburg */
].filter((x) => !arg('nur') || arg('nur').split(',').includes(x[0]));
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, rot = 0;
const ok = (b, t) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; };

function token(obj) {
  const js = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');(async()=>{
    if(String(process.env.APP_URL||'').indexOf('staging')<0){console.log('{"fehler":"NICHT_STAGING"}');process.exit(1);}
    const r=await query("SELECT u.id,u.email,u.name,u.role FROM objects o JOIN users u ON u.id=o.user_id WHERE o.id=$1",[${JSON.stringify(obj)}]);
    if(!r.rowCount){console.log('{"fehler":"KEIN_OBJEKT"}');process.exit(0);}
    const u=r.rows[0];console.log(JSON.stringify({id:u.id,email:u.email,name:u.name,role:u.role,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}));process.exit(0);})();`;
  const tmp = path.join(os.tmpdir(), 's3v-tok-' + Date.now() + '.js');
  fs.writeFileSync(tmp, js);
  execSync(`scp -q "${tmp}" ${SERVER}:/tmp/s3v-tok.js`); fs.unlinkSync(tmp);
  return JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/s3v-tok.js dealpilot-backend:/app/s3v-tok.js && docker exec dealpilot-backend node /app/s3v-tok.js; docker exec dealpilot-backend rm -f /app/s3v-tok.js; rm -f /tmp/s3v-tok.js"`, { encoding: 'utf8' }).trim().split('\n').pop());
}

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((x) => fs.existsSync(x));
fs.mkdirSync(BILDER, { recursive: true });
const ergebnis = {};
for (const [kurz, obj] of OBJEKTE) {
  const K = token(obj);
  if (K.fehler) { console.log('  ··  ' + kurz + ': ' + K.fehler); continue; }
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 's3v-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await schlaf(100); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0, abgewiesen = 0, vorschauAufrufe = 0; const warten = {};
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; return; }
    if (m.method === 'Fetch.requestPaused') {
      const q = m.params.request;
      if (/\/marktbericht\/stufe3-vorschau/.test(q.url) && q.method === 'POST') { vorschauAufrufe++; cdp('Fetch.continueRequest', { requestId: m.params.requestId }); }
      else if (!/^(GET|HEAD|OPTIONS)$/.test(q.method)) { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
      else cdp('Fetch.continueRequest', { requestId: m.params.requestId });
    }
  });
  const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: '(async()=>{' + x + '})()', awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result && r.result.result ? r.result.result.value : null; };
  const breite = async (w) => { await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: w < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 600 }); };
  try {
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });
    await breite(1280);
    await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1500);
    await js(`localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('ji_token', ${JSON.stringify(K.t)});
      localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(K.id)}, email: ${JSON.stringify(K.email)}, name: ${JSON.stringify(K.name)}, role: ${JSON.stringify(K.role || 'user')}, token: ${JSON.stringify(K.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1200000 }));
      localStorage.setItem('dp_detailgrad', '3');${VARIANTE ? " localStorage.setItem('dp_sk_variante', " + JSON.stringify(VARIANTE) + ');' : ''} return 1;`);
    await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
    for (let i = 0; i < 160; i++) { await schlaf(250); if (await js(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && typeof loadSaved === 'function' && window.DealPilotObjektReiter && document.getElementById('oe-ziel-hint'))`)) break; }
    /* die Objektliste kommt nach dem Anmelden; loadSaved erst, wenn die Karte des Objekts in der Liste steht */
    for (let i = 0; i < 60; i++) { await schlaf(500); if (await js(`return !!document.querySelector('.sb-card[data-key="${obj}"]')`)) break; }
    for (let v = 0; v < 3; v++) {
      await js(`document.querySelectorAll('.dp-onboarding').forEach(e=>e.remove()); try { setMainView('single'); } catch (e) {} try { await loadSaved(${JSON.stringify(obj)}); } catch (e) {} return 1;`);
      await schlaf(2500);
      if (await js(`return window._currentObjKey === ${JSON.stringify(obj)}`)) break;
    }
    await js(`try { if (window.DpEigApp && document.body.classList.contains('eig-obj') && DpEigApp.zeige) DpEigApp.zeige('haus'); else switchTab(0); } catch (e) {}
      try { if (window.DpDetailgrad && DpDetailgrad.setzen) DpDetailgrad.setzen(3); } catch (e) {}
      try { DealPilotObjektReiter.mbWaehlen(3); } catch (e) {}
      try { DealPilotObjektReiter.stufen(); } catch (e) {}
      try { window.DpStufe3Vorschau && DpStufe3Vorschau.aktualisieren(); } catch (e) {} return 1;`);
    let st = null;
    for (let i = 0; i < 120; i++) {
      await schlaf(500);
      st = await js(`var h=document.getElementById('oe-s3v'), b=document.getElementById('oe-abruf-box');
        var tx=s=>(s||'').replace(/\\s+/g,' ').trim();
        return { da: !!h, sichtbar: !!(h && !h.hidden && h.offsetParent), text: h ? tx(h.innerText) : null, pillen: h ? [...h.querySelectorAll('[data-s3v]')].map(p=>tx(p.innerText)) : [],
          karten: b ? [...b.querySelectorAll('[data-oe-zeile]')].map(z=>tx(z.innerText)) : [], adresse: tx([document.getElementById('str')&&document.getElementById('str').value, document.getElementById('plz')&&document.getElementById('plz').value].join(' ')),
          mb: DealPilotObjektReiter.mbWahl && DealPilotObjektReiter.mbWahl(), eig: document.body.classList.contains('eig-obj'),
          kopf: (function(){ var k=document.getElementById('oe-kopf'); if(!k) return null; var r=k.getBoundingClientRect(); var s=k.closest('.sec'); return { w: Math.round(r.width), h: Math.round(r.height), sec: s && s.id, an: !!(s && getComputedStyle(s).display !== 'none') }; })(),
          plz: (document.getElementById('plz')||{}).value || null, key: window._currentObjKey || null,
          abrufHtml: ${NAME === 'probe' ? "b ? b.outerHTML : null" : 'null'} };`);
      if (NAME === 'schnell' || (st.text && !/wird geprüft/.test(st.text) && (st.pillen.length || /fehlen|nicht verfügbar/.test(st.text)))) break;
    }
    ergebnis[kurz] = st;
    console.log('  ··  ' + kurz + ' ' + JSON.stringify({ plz: st.plz, kopf: st.kopf, mb: st.mb, eig: st.eig, geladen: st.key === obj }) + ': ' +(st.text || 'keine Vorschauzeile') + ' · Karten ' + st.karten.length);
    if (NAME === 'nachher') ok(st.sichtbar && st.pillen.length > 0, kurz + ': Vorschau sichtbar mit ' + st.pillen.length + ' Verfahren');
    if (CSS) await js(`var s=document.getElementById('sk-demo-css')||document.createElement('style'); s.id='sk-demo-css'; s.textContent=${JSON.stringify(CSS)}; document.head.appendChild(s); return 1;`);
    st.hoehen = {};
    for (const [w, hd] of SKINS) {
      await breite(w);
      await js(`try { if (window._dpDispSkin) _dpDispSkin(${JSON.stringify(hd === 'dunkel' ? 'obsidian' : 'hell')}); } catch (e) {} return 1;`);
      await schlaf(700);
      /* mit offenem Hinweis der führenden Pille, wenn vorhanden */
      /* Einrichtungsfenster und Kopplungs-Hinweis verdecken die Karte: nur für das Bild ausblenden */
      await js(`[].slice.call(document.querySelectorAll('body *')).filter(function(e){ var c=getComputedStyle(e); return (c.position==='fixed'||c.position==='absolute') && /Wie soll DealPilot aussehen|möchte sich mit dir verbinden|Fehler beim Speichern|Werte aus dem Marktbericht übernehmen/.test(e.innerText||''); })
        .filter(function(e,i,a){ return !a.some(function(o){ return o!==e && o.contains(e); }); }).forEach(function(e){ e.style.setProperty('display','none','important'); }); return 1;`);
      const hoe = await js(`var z=document.querySelector('#oe-stufen .oe-abruf-zeilen'); if(!z) return null; var H=function(e){ return e ? Math.round(e.getBoundingClientRect().height) : null; };
        return { zeile: H(z), klasse: z.className, karten: [].slice.call(z.querySelectorAll('[data-oe-zeile]')).map(function(r){ return { n: r.getAttribute('data-oe-zeile'), h: H(r), kopf: H(r.querySelector('.oe-k')), text: H(r.querySelector('.oe-q')), status: H(r.querySelector('.oe-w')), knopf: H(r.lastElementChild), vorschau: H(r.querySelector('#oe-s3v')) }; }),
          abrufBox: H(document.getElementById('oe-abruf-box')), s3vBreiten: (function(){ var v=document.getElementById('oe-s3v'); if(!v) return null; return [Math.round(v.clientWidth)].concat([].slice.call(v.children).map(function(c){ return (c.className||c.tagName)+':'+Math.round(c.getBoundingClientRect().width); })); })(), ueber: document.documentElement.scrollWidth > innerWidth + 1 };`);
      st.hoehen[w + '-' + hd] = hoe;
      /* v6970 · kompakt: am Desktop höchstens etwa die Hälfte der Karten mit Abriss (206/234 px) */
      if (NAME === 'nachher' && w >= 1000 && hoe && !arg('variante')) ok(hoe.zeile <= 120, kurz + ' ' + w + ': Kartenzeile ' + hoe.zeile + ' px (höchstens 120)');
      console.log('  ··  ' + kurz + ' ' + w + '-' + hd + ' Kartenzeile ' + (hoe && hoe.zeile) + ' px · ' + (hoe ? hoe.karten.map((k) => 'S' + k.n + ' ' + k.h + ' (Kopf ' + k.kopf + ', Text ' + k.text + ', Status ' + k.status + ', Knopf ' + k.knopf + (k.vorschau ? ', Vorschau ' + k.vorschau : '') + ')').join(' · ') : '') + (hoe && hoe.ueber ? ' · ÜBER BREITE' : '') + (arg('rahmen') && hoe ? ' · s3v ' + JSON.stringify(hoe.s3vBreiten) : ''));
      const tip = await js(`var p=document.querySelector('#oe-s3v [data-s3v]'); if (p && window.DpStufe3Vorschau && !${!!arg('ohne-tip')}) { DpStufe3Vorschau.tipZeigen(p.getAttribute('data-s3v')); return true; } return false;`);
      await schlaf(300);
      if (tip && NAME === 'nachher') { const tr = await js(`var t=document.querySelector('#oe-s3v .oe-s3v-tip'); if(!t) return null; var r=t.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), b: innerWidth };`); if (tr) ok(tr.l >= 0 && tr.r <= tr.b, kurz + ' ' + w + ': Hinweis im Fenster (' + tr.l + '–' + tr.r + ' von ' + tr.b + ')'); }
      const bb = await js(`var k=document.getElementById('oe-abruf-box')||document.getElementById('oe-kopf'); if(!k) return null;
        /* unter den festen Kopf der App rollen (Kopf und Reiterleiste stehen fest oben) */
        var kopfH=0; ['header.hdr','nav.tabs','.dp-tabs','#dp-kopf'].forEach(function(s){ var e=document.querySelector(s); if(e){ var rr=e.getBoundingClientRect(); if(rr.bottom>kopfH && rr.top<5+kopfH) kopfH=Math.max(kopfH, rr.bottom); } });
        kopfH = Math.max(kopfH, 150);   /* Haus-Ansicht: eigene feste Leiste unter dem Kopf (Überblick, Haus, …) */
        window.scrollTo(0, Math.max(0, k.getBoundingClientRect().top + scrollY - kopfH - 12)); await new Promise(function(r){ setTimeout(r, 250); });
        /* steht die Karte in einem eigenen Rollbereich (Haus-Ansicht), rollt nur scrollIntoView sie unter den Kopf */
        if (k.getBoundingClientRect().top < kopfH || k.getBoundingClientRect().bottom > innerHeight) { k.style.scrollMarginTop = (kopfH + 12) + 'px'; k.scrollIntoView({ block: 'start' }); await new Promise(function(r){ setTimeout(r, 250); }); }
        var r=k.getBoundingClientRect(); var t=document.querySelector('#oe-s3v .oe-s3v-tip'); var tr=t?t.getBoundingClientRect():null;
        var zs=document.querySelector('#oe-stufen .oe-abruf-zeilen'), zr=zs?zs.getBoundingClientRect():null; var unten=Math.max(r.bottom, tr?tr.bottom:0, zr?zr.bottom+(document.getElementById('oe-fehlt')?0:0):0); return {x:Math.max(0,r.x-8), y:Math.max(0,r.y+scrollY-8), w:Math.min(innerWidth, r.width+16), h:unten-r.y+16, ueber: document.documentElement.scrollWidth > innerWidth + 1};`);
      if (!bb) continue;
      if (arg('rahmen')) console.log('  ··  Rahmen ' + JSON.stringify(bb));
      /* am Handy steht der Hinweis fest am unteren Rand: dort das ganze Fenster */
      const shot = (w < 600 && tip) ? await cdp('Page.captureScreenshot', { format: 'png' })
        : await cdp('Page.captureScreenshot', { format: 'png', clip: { x: bb.x, y: bb.y, width: bb.w, height: Math.min(bb.h, (w < 600 ? 844 : 900)), scale: 1 } });   /* ohne captureBeyondViewport: das vergrößert das Fenster und setzt eigene Rollbereiche zurück (Bild leer) */
      const datei = path.join(BILDER, NAME + '-' + kurz + '-' + w + '-' + hd + '.png');
      fs.writeFileSync(datei, Buffer.from(shot.result.data, 'base64'));
      if (NAME === 'nachher' && w === 390) ok(!bb.ueber, kurz + ' 390 px: keine Seitenbreite über 390' + (tip ? ' (Hinweis offen)' : ''));
      await js(`window.DpStufe3Vorschau && DpStufe3Vorschau.tipZu(); return 1;`);
    }
    console.log('  ··  ' + kurz + ': ' + abgewiesen + ' schreibende Aufrufe abgewiesen, ' + vorschauAufrufe + ' Vorschau-Aufrufe');
  } catch (e) { ok(false, kurz + ': ' + String(e.message).slice(0, 200)); }
  finally { try { ws.close(); } catch (e) {} ch.kill(); await schlaf(300); try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {} }
}
fs.writeFileSync(path.join(BILDER, NAME + '-messung.json'), JSON.stringify(ergebnis, null, 1));
console.log((rot ? 'ROT ' : 'SAUBER ') + (n - rot) + '/' + n + ' · Bilder in ' + path.relative(WURZEL, BILDER));
process.exit(rot ? 1 : 0);
