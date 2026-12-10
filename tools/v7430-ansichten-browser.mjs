#!/usr/bin/env node
/* tools/v7430-ansichten-browser.mjs — v7430 · Ansichten des Connectors ohne Absenden und ohne var() in SVG-Attributen
   Anlass v7420 (gemessen): der Rahmen der MCP-App im Chat trägt sandbox="" ohne allow-forms. Ein <form>-Submit kommt dort nie an, die
   Ansicht bleibt stehen. Und var() im SVG-Präsentationsattribut (stroke, fill) löst nicht jede Engine auf, der Bogen bleibt ohne Farbe.
     A  ohne Browser, ALLE Ansichten in backend/src/services/mcp/ui/*.html:
          kein type="submit", kein onsubmit, jeder Knopf innerhalb eines <form> trägt type="button", ein submit-Lauscher nur neben
          einem eigenen Enter-Weg (nie der einzige Weg), kein var() in stroke/fill/stop-color (wörtlich, und über eine Farbfunktion
          bzw. ein Farbobjekt, das in so ein Attribut geschrieben wird).
     B  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp), Host-Nachbau mit sandbox="allow-scripts allow-same-origin"
        (also OHNE allow-forms, wie im Chat), hell und dunkel, 390 und 1280 px:
          eingabe   „Weiter“ per Klick und Enter im Feld löst objekt_gefuehrt mit den Antworten aus, „überspringen“ weiter
          akquise   Score-Kreise der Grobeinschätzung: Bogen in der Farbe der Stufe, Spur und Zahl je Thema, kein var() im Attribut
          partner   Score-Kreise der Kundenkarte wie oben, „Kunde ansehen“ löst partner_kunde aus
          pipeline  Score-Kreise der Fälle wie oben
        Postfach und Tagesplan prüfen ihre eigenen Prüfer im selben Rahmen mit den echten Werkzeugen (mcp-postfach-pruefen,
        mcp-tagesplan-pruefen: Fenster-Knopf data-ok, Hub-Aufrufe).
     G  Gegenprobe: --alt=<ordner> nimmt alte Fassungen alt-<name>.html (z. B. git show <rev>:backend/src/services/mcp/ui/eingabe.html)
        statt der aktuellen, A und B müssen ROT werden.
   Aufruf: node tools/v7430-ansichten-browser.mjs [--ohne-browser] [--alt=<ordner>]     RC=0 sauber */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const UI = path.join(WURZEL, 'backend/src/services/mcp/ui');
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const ALT = arg('alt');
function quelle(name) {
  const alt = ALT && path.join(path.resolve(ALT), 'alt-' + name);
  return alt && fs.existsSync(alt) ? fs.readFileSync(alt, 'utf8') : fs.readFileSync(path.join(UI, name), 'utf8');
}

/* ── A · ohne Browser ── */
console.log('A  alle Ansichten: kein Absenden, kein var() in SVG-Attributen' + (ALT ? ' (Gegenprobe ' + ALT + ')' : ''));
function befunde(t) {
  const b = [];
  t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');   /* Kommentare zählen nicht */
  if (/type=\\?["']submit\\?["']/i.test(t)) b.push('type="submit"');
  if (/\.onsubmit\s*=|\sonsubmit\s*=/i.test(t)) b.push('onsubmit');
  let i = 0;
  while ((i = t.indexOf('<form', i)) >= 0) {
    const ende = t.indexOf('</form>', i), stueck = t.slice(i, ende < 0 ? t.length : ende);
    const knoepfe = stueck.match(/<button\b[^>]*>/g) || [];
    const ohne = knoepfe.filter((k) => !/type=\\?["']button\\?["']/.test(k));
    if (ohne.length) b.push('Knopf ohne type="button" im <form> (' + ohne.length + ')');
    i += 5;
  }
  if (/addEventListener\(\s*['"]submit['"]/.test(t) && !/key === 'Enter'/.test(t)) b.push('submit-Lauscher ohne eigenen Enter-Weg');
  const lit = t.match(/\b(stroke|fill|stop-color|flood-color|lighting-color)=\\?["']var\(/g);
  if (lit) b.push('var() wörtlich im SVG-Attribut (' + lit.length + ')');
  /* über eine Farbfunktion oder ein Farbobjekt: stroke="' + farbe(…)  bzw.  fill="' + (HEX[…] */
  const RE = /\b(?:stroke|fill|stop-color)="' \+ \(?(?:esc\()?([A-Za-z_$][\w$]*)(\(|\[|\.)/g;
  let m; const gesehen = new Set();
  while ((m = RE.exec(t))) {
    const name = m[1]; if (gesehen.has(name)) continue; gesehen.add(name);
    let rumpf = '';
    if (m[2] === '(') { const j = t.indexOf('function ' + name + '('); if (j >= 0) { const zeile = t.slice(j, t.indexOf('\n', j)), auf = (zeile.match(/\{/g) || []).length, zu = (zeile.match(/\}/g) || []).length;
      rumpf = auf && auf === zu ? zeile : t.slice(j, t.indexOf('\n  }', j) > 0 ? t.indexOf('\n  }', j) : t.length); } }
    else { const j = t.search(new RegExp('var ' + name.replace(/\$/g, '\\$') + ' = ')); if (j >= 0) rumpf = t.slice(j, t.indexOf(';', j)); }
    if (/var\(--/.test(rumpf)) b.push('var() über ' + name + ' im SVG-Attribut');
  }
  return b;
}
const DATEIEN = fs.readdirSync(UI).filter((f) => f.endsWith('.html')).sort();
ok(DATEIEN.length >= 20, DATEIEN.length + ' Ansichten gefunden');
for (const f of DATEIEN) { const b = befunde(quelle(f)); ok(!b.length, f + (b.length ? ': ' + b.join(', ') : ': sauber')); }
{ /* Gegenproben der Regeln selbst: jede Regel muss an einem Muster anschlagen */
  const muster = {
    'type=submit': `'<button class="p" type="submit">Weiter</button>'`,
    'onsubmit': `if (frm) frm.onsubmit = function (ev) {}`,
    'Knopf im form ohne type': `'<form id="x"><button class="p">Ok</button></form>'`,
    'submit-Lauscher allein': `document.addEventListener('submit', function (ev) { ev.preventDefault(); });`,
    'var() wörtlich': `'<circle stroke="var(--rand)"/>'`,
    'var() über Funktion': `  function farbe(s) { return s > 50 ? 'var(--gruen)' : 'var(--rot)'; }\n  x = '<circle stroke="' + farbe(s) + '"/>';`,
    'var() über Objekt': `  var FB = { a: 'var(--gold)' };\n  x = '<rect fill="' + (FB[k] || '#fff') + '"/>';`
  };
  for (const [k, t] of Object.entries(muster)) ok(befunde(t).length > 0, 'Regel schlägt an: ' + k);
  ok(!befunde(`'<form id="m"><button type="button" data-neu="1">Neu</button></form>' ev.key === 'Enter' addEventListener('submit', f)`).length
    && !befunde(`  var HEX = { a: '#3FA56C' };\n  x = '<circle stroke="' + HEX.a + '" style="stroke:var(--rand)"/>';`).length, 'Regel lässt das v7420/v7430-Muster durch (Knopf, Enter, Hex mit style)');
}

if (process.argv.includes('--ohne-browser')) { console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte'); process.exit(fehler ? 1 : 0); }

/* ── B · Browser ── */
console.log('B  Ansichten im Rahmen ohne allow-forms (Chrome headless)');
const STIL = require(path.join(WURZEL, 'backend/src/services/mcp/ansichtStil.js'));
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'";
/* erfundene Daten, kein Name, keine Anschrift */
const FALL = {
  eingabe: { art: 'gefuehrt', neu: true, fortschritt: { fertig: 1, bloecke: 6 }, schritte: [{ frage: 'Kaufpreis', stand: 'aktuell', pflicht: true, aktuell: true }],
    schritt: { etappe: 1, etappe_name: 'Kauf', schritt: 'kaufpreis', frage: 'Was kostet das Objekt?', pflicht: true, ueberspringen_mit: 'kaufpreis',
      fragen: [{ feld: 'kaufpreis', bezeichnung: 'Kaufpreis', einheit: 'Euro' }, { feld: 'wohnflaeche', bezeichnung: 'Wohnfläche', einheit: 'm²' }] } },
  akquise: { art: 'grob', anzahl: 4, gerechnet: 3, karten: [
    { nr: 1, titel: 'Anzeige eins', gerechnet: true, score: 86, stufe: { farbe: 'top', wort: 'Sehr gut' }, kennzahlen: {} },
    { nr: 2, titel: 'Anzeige zwei', gerechnet: true, score: 58, stufe: { farbe: 'gold', wort: 'Solide' }, kennzahlen: {} },
    { nr: 3, titel: 'Anzeige drei', gerechnet: true, score: 22, stufe: { farbe: 'red', wort: 'Kritisch' }, kennzahlen: {} },
    { nr: 4, titel: 'Anzeige vier', gerechnet: false, kennzahlen: {} }] },
  partner: { art: 'partner_cockpit', ok: true, kennzahlen: { plaetze: { gekauft: 5, belegt: 1 }, anmerkungen: {} }, partner: { rolle: 'Inhaber' }, ansteht: [],
    kunden: [{ kunde_nr: 1, kunden_id: 'k-1', zugang: 'Partnerplatz', platz: true, verbunden: true, betreut_von_mir: true, freigabe: { zustand: 'dauer', text: 'Freigabe dauerhaft' },
      objekte_anzahl: 4, objekte: [{ titel: 'Stand 1', score: 82, ort: 'Ort A' }, { titel: 'Stand 2', score: 60, ort: 'Ort B' }, { titel: 'Stand 3', score: 30, ort: 'Ort C' }, { titel: 'Stand 4', score: null, ort: 'Ort D' }] }] },
  pipeline: { art: 'pipeline', spalten: [{ wort: 'Neu', anzahl: 4, faelle: [{ titel: 'Fall eins', score: 82 }, { titel: 'Fall zwei', score: 60 }, { titel: 'Fall drei', score: 30 }, { titel: 'Fall vier', score: null }] }] }
};
const RGB = { gruen: 'rgb(63, 165, 108)', gold: 'rgb(201, 168, 76)', rot: 'rgb(184, 98, 92)', rand: { light: 'rgb(233, 225, 204)', dark: 'rgb(44, 41, 36)' }, tx: { light: 'rgb(29, 27, 24)', dark: 'rgb(243, 239, 228)' } };
const SOLL = {   /* Bogenfarbe je Kreis in Reihenfolge (null = kein Score, Bogen leer) */
  akquise: [RGB.gruen, RGB.gold, RGB.rot, null],
  partner: [RGB.gruen, RGB.gold, RGB.rot, null],
  pipeline: [RGB.gruen, RGB.gold, RGB.rot, null]
};
const HTML = {}; for (const v of Object.keys(FALL)) HTML[v] = STIL.einbetten(quelle(v + '.html'));

const HOST = (v, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view/${v}"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__aufrufe=[];window.__nachrichten=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostInfo:{name:'nachbau'},hostContext:{theme:'${thema}',displayMode:'inline'},hostCapabilities:{serverTools:{}}});
if(m.method==='ui/message'||m.method==='ui/update-model-context'||m.method==='ui/request-display-mode'||m.method==='ui/open-link'){window.__nachrichten.push(m);return antw({});}
if(m.method==='tools/call'){if(m.params&&m.params.name==='ansicht_rueckmeldung')return antw({content:[]});window.__aufrufe.push(m.params);
  const sc=${JSON.stringify(FALL[v])};return antw({content:[{type:'text',text:JSON.stringify(sc)}],structuredContent:sc});}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(FALL[v])}}},'*');});
</script></body></html>`;

const web = http.createServer((req, rs) => {
  let m = /^\/view\/([a-z]+)$/.exec(req.url);
  if (m && HTML[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(HTML[m[1]]); }
  m = /^\/host\/([a-z]+)\/(light|dark)$/.exec(req.url);
  if (m && FALL[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(m[1], m[2])); }
  rs.writeHead(404); rs.end();
});
await new Promise((x) => web.listen(0, '127.0.0.1', x));
const basis = 'http://127.0.0.1:' + web.address().port;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
if (!CHROME) { console.log('Chrome nicht gefunden (mit --ohne-browser überspringen)'); process.exit(1); }
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'v7430-chrome-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
let port = null;
for (let i = 0; i < 100 && !port; i++) { await new Promise((x) => setTimeout(x, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
if (!port) { ch.kill(); web.close(); console.log('Chrome startet nicht'); process.exit(1); }
const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((x) => ws.addEventListener('open', x));
let cid = 0; const warten = {}, ausnahmen = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text); });
const cdp = (method, params) => new Promise((x) => { const id = ++cid; warten[id] = x; ws.send(JSON.stringify({ id, method, params: params || {} })); });
await cdp('Runtime.enable'); await cdp('Page.enable');
const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
const D = "document.getElementById('f').contentDocument";
const schlaf = (ms) => new Promise((x) => setTimeout(x, ms));
async function bis(f, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 5000)) { if (await f()) return true; await schlaf(80); } return false; }
async function laden(v, thema, breite) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 500 });
  await cdp('Page.navigate', { url: basis + '/host/' + v + '/' + thema });
  return bis(() => js(`(()=>{try{const d=${D};return !!(d&&d.body&&d.body.querySelector('#app')&&d.body.querySelector('#app').children.length)}catch(e){return false}})()`), 6000);
}
const aufrufe = () => js('window.__aufrufe');
/* DOM: kein form-Absenden im Rahmen */
const FORM_DOM = `(()=>{const d=${D};return {formulare:d.querySelectorAll('form').length,submit:d.querySelectorAll('button[type=submit],input[type=submit],form button:not([type=button])').length}})()`;
const RINGE = `(()=>{const d=${D},w=d.defaultView;const attr=[...d.querySelectorAll('svg *')].filter(e=>['stroke','fill','stop-color'].some(a=>/var\\(/.test(e.getAttribute(a)||''))).length;
  return {attr,ringe:[...d.querySelectorAll('svg.ring')].map(s=>{const c=s.querySelectorAll('circle'),t=s.querySelector('text');return {spur:w.getComputedStyle(c[0]).stroke,bogen:c[1]?w.getComputedStyle(c[1]).stroke:null,
  dash:c[1]?c[1].getAttribute('stroke-dasharray'):null,zahl:t?w.getComputedStyle(t).fill:null}})}})()`;

for (const v of ['akquise', 'partner', 'pipeline']) {
  for (const [thema, breite] of [['light', 1280], ['light', 390], ['dark', 390], ['dark', 1280]]) {
    const da = await laden(v, thema, breite);
    const r = da ? await js(RINGE) : null;
    if (!ok(r && r.ringe.length >= 4, v + ' ' + thema + ' ' + breite + ': ' + (r ? r.ringe.length : 0) + ' Score-Kreise gezeichnet')) continue;
    ok(r.attr === 0, v + ' ' + thema + ' ' + breite + ': kein var() in stroke/fill/stop-color der SVG-Elemente (' + r.attr + ')');
    const soll = SOLL[v];
    const bogenOk = soll.every((s, i) => { const x = r.ringe[i]; if (!x) return false; if (s === null) return /^0(\.0)? /.test(String(x.dash || '')); return x.bogen === s; });
    ok(bogenOk, v + ' ' + thema + ' ' + breite + ': Bogen je Stufe grün/gold/rot, ohne Score leer (' + r.ringe.slice(0, 4).map((x) => x.bogen + ' ' + String(x.dash).split(' ')[0]).join(' | ') + ')');
    ok(r.ringe.every((x) => x.spur === RGB.rand[thema] && x.zahl === RGB.tx[thema]), v + ' ' + thema + ' ' + breite + ': Spur und Zahl in den Farben des Themas (' + r.ringe[0].spur + ', ' + r.ringe[0].zahl + ')');
  }
  const csp = await js('window.__csp'), fe = await js('window.__fehler');
  ok(!csp.length && !fe.length, v + ': keine CSP-Verletzung, kein Skriptfehler' + (csp.length || fe.length ? ' ' + JSON.stringify([csp, fe]).slice(0, 200) : ''));
}

/* partner: „Kunde ansehen“ löst den Werkzeugaufruf aus */
{
  await laden('partner', 'light', 390);
  const vorher = (await aufrufe()).length;
  await js(`(()=>{const b=[...${D}.querySelectorAll('button')].find(x=>/Kunde ansehen/.test(x.textContent));if(b)b.click();return !!b})()`);
  ok(await bis(async () => (await aufrufe()).length > vorher), 'partner: „Kunde ansehen“ löst einen Werkzeugaufruf aus');
  const a = (await aufrufe()).slice(vorher)[0] || {};
  ok(a.name === 'partner_kunde' && a.arguments && a.arguments.kunden_id === 'k-1', 'partner: partner_kunde mit kunden_id k-1 (' + JSON.stringify(a).slice(0, 120) + ')');
}

/* eingabe: Weiter per Klick und per Enter, im Rahmen ohne allow-forms */
for (const [thema, breite] of [['light', 1280], ['dark', 390]]) {
  const da = await laden('eingabe', thema, breite);
  ok(da && await js(`!!${D}.querySelector('[data-feld="kaufpreis"]')`), 'eingabe ' + thema + ' ' + breite + ': Schritt „Kaufpreis“ gezeichnet');
  const fd = await js(FORM_DOM);
  ok(fd && fd.submit === 0, 'eingabe ' + thema + ' ' + breite + ': kein Absendeknopf im Rahmen (' + JSON.stringify(fd) + ')');
  let vorher = (await aufrufe()).length;
  await js(`(()=>{const d=${D};d.querySelector('[data-feld="kaufpreis"]').value='180000';d.querySelector('[data-feld="wohnflaeche"]').value='65';
    const b=d.getElementById('weiterknopf')||[...d.querySelectorAll('button')].find(x=>/^Weiter$/.test(x.textContent.trim()));b.click();})()`);
  ok(await bis(async () => (await aufrufe()).length > vorher, 3000), 'eingabe ' + thema + ' ' + breite + ': Klick auf „Weiter“ löst den Werkzeugaufruf aus');
  let a = (await aufrufe()).slice(vorher)[0] || {};
  ok(a.name === 'objekt_gefuehrt' && a.arguments && a.arguments.antworten && a.arguments.antworten.kaufpreis === '180000' && a.arguments.antworten.wohnflaeche === '65',
    'eingabe: objekt_gefuehrt mit beiden Antworten (' + JSON.stringify(a.arguments || {}).slice(0, 120) + ')');
  await bis(() => js(`!!${D}.querySelector('[data-feld="kaufpreis"]')`));
  vorher = (await aufrufe()).length;
  await js(`(()=>{const d=${D},i=d.querySelector('[data-feld="kaufpreis"]');i.focus();i.value='175000';})()`);
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  ok(await bis(async () => (await aufrufe()).length > vorher, 3000), 'eingabe ' + thema + ' ' + breite + ': Enter im Feld löst denselben Aufruf aus');
  a = (await aufrufe()).slice(vorher)[0] || {};
  ok(a.name === 'objekt_gefuehrt' && a.arguments && a.arguments.antworten && a.arguments.antworten.kaufpreis === '175000', 'eingabe: Enter schickt den neuen Kaufpreis (' + JSON.stringify(a.arguments || {}).slice(0, 100) + ')');
  await bis(() => js(`!!${D}.getElementById('skip')`));
  vorher = (await aufrufe()).length;
  await js(`${D}.getElementById('skip').click()`);
  ok(await bis(async () => (await aufrufe()).length > vorher, 3000) && ((await aufrufe()).slice(vorher)[0].arguments.ueberspringen || []).indexOf('kaufpreis') >= 0, 'eingabe: „überspringen“ schickt ueberspringen: kaufpreis');
  const csp = await js('window.__csp'), fe = await js('window.__fehler');
  ok(!csp.length && !fe.length, 'eingabe ' + thema + ': keine CSP-Verletzung, kein Skriptfehler' + (csp.length || fe.length ? ' ' + JSON.stringify([csp, fe]).slice(0, 200) : ''));
}
ok(!ausnahmen.length, 'keine Ausnahme im Browser' + (ausnahmen.length ? ': ' + ausnahmen.slice(0, 3).join(' | ') : ''));

ws.close(); ch.kill(); web.close();
try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Chrome hält das Profil noch */ }
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
