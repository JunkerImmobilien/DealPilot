#!/usr/bin/env node
/* tools/v7420-quickcheck-browser.mjs — v7420 · Quick-Check-Ansicht (ui://dealpilot/quickcheck-*.html) im Sandbox-Rahmen, mit echtem Werkzeug
   Marcel 10.12.2026: „wenn ich annahmen ändere dann ändert sich das nicht und vorne ist keine farbe drin im kreis“.
   Chrome headless, eigenes Profil, CSP wie _meta.ui.csp, hell und dunkel bei 390 und 1280 px. Der Host-Nachbau beantwortet tools/call
   aus der Ansicht mit dem ECHTEN quickcheck_auswertung (lokal, Abhängigkeiten aus tools/mcp-quickcheck/app-referenz.json, ohne Datenbank).
     A  Score-Kreis: der Bogen hat die Farbe der Stufe aus ScoreTier (Sehr gut/Gut grün, Solide gold, Schwach/Kritisch rot), gemessen mit
        getComputedStyle(stroke) im Kopf und in der Abschlusskarte, hell und dunkel, 390 und 1280 px. Kein Bogen ohne Farbe, keine CSP-Verletzung.
     B  „Annahmen ändern“: jede Annahme der Maske kommt im Werkzeugaufruf an und ändert das sichtbare Ergebnis
        (Zustand gut → mittel → stark sanierungsbedürftig: 14, 8, 0 von 20 Modernisierungspunkten, Kaufpreis, Miete, Zins, Tilgung,
        Eigenkapital, Leerstand, Lageklasse, Baujahr, Sanierung). Vorgangsangaben des ersten Aufrufs (akquise_vorgang,
        einlesen_vorgang, marktbericht_report_id, objekt_id, cashflow_ziel_monat, nicht_umlagefaehig_jahr) gehen mit.
        Antwortet der Host ohne structuredContent (nur Text), zeigt die Ansicht trotzdem das neue Ergebnis.
     C  Gegenprobe: --alt=<datei> nimmt eine alte quickcheck.html (z. B. git show <rev>:backend/src/services/mcp/ui/quickcheck.html) und
        muss ROT werden.
   Aufruf: node tools/v7420-quickcheck-browser.mjs [--bilder=<ordner>] [--alt=<quickcheck.html>]     RC=0 sauber */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import Module, { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);

/* Werkzeug ohne Datenbank (wie mcp-akquise-pruefen) */
const POOL = { query: async () => ({ rows: [], rowCount: 0 }) };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
const REF = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/mcp-quickcheck/app-referenz.json'), 'utf8'));
const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } },
  ds: { eigen: '1', weights: JSON.stringify({ cashflow: 20, rendite: 22, ltv: 14, risiko: 14, potenzial: 30 }) }, schwellen: {} };
const QCM = require(path.join(WURZEL, 'backend/src/services/mcp/quickcheck.js'));
const VORGANG = { mpi: false };
QCM._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async (plz) => REF.ags[plz] || null,
  mietspiegel: async (uid, q) => REF.mietspiegel[q.ags] || null, faktorOhne: async () => null,
  /* Akquise-Vorgang mit Marktpreisindikation: nur wenn akquise_vorgang mitkommt, gibt es die Marktspanne */
  akquiseKarte: async (uid, id) => (id === VORGANG_ID ? { area: 65, mw: { low: 160000, med: 175000, high: 190000 }, mm: { med: 9.1 } } : null),
  akquiseMiete: async () => null });
const VORGANG_ID = '11111111-2222-3333-4444-555555555555';
const ctx = { userId: '00000000-0000-0000-0000-000000000001', zugangId: 7, kanal: 'mcp', basis: 'https://app.staging.dealpilot.immo', merkeObjekt() {} };
/* Ausgangslage: erfundene ETW Bielefeld (Referenzfall der App-Messung), Zustand gut, mit Akquise-Vorgang (Marktspanne) */
const START = { kaufpreis: 180000, nettokaltmiete_monat: 650, wohnflaeche: 65, plz: '33602', ort: 'Bielefeld', objektart: 'ETW', baujahr: 1972,
  hausgeld_monat: 280, nicht_umlagefaehig_prozent: 29.3, lageklasse: 'B', zins: 4.76, tilgung: 1.5, zustand: 'gut', akquise_vorgang: VORGANG_ID };
let NUR_TEXT = false;   /* Host antwortet ohne structuredContent */
async function rufe(name, args) {
  if (name !== 'quickcheck_auswertung') return { content: [{ type: 'text', text: '{}' }] };
  const e = await QCM.quickcheck_auswertung(ctx, args || {});
  const r = { content: [{ type: 'text', text: QCM.markdown(e) }, { type: 'text', text: JSON.stringify(e) }] };
  if (!NUR_TEXT) r.structuredContent = e;
  return r;
}
const erst = await QCM.quickcheck_auswertung(ctx, START);
if (!erst || erst.ok === false) { console.log('Ausgangsfall rechnet nicht: ' + JSON.stringify(erst).slice(0, 300)); process.exit(1); }

const ansicht = arg('alt') ? require(path.join(WURZEL, 'backend/src/services/mcp/ansichtStil.js')).einbetten(fs.readFileSync(path.resolve(arg('alt')), 'utf8')) : QCM.uiHtml();
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'";

const HOST = (thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="${process.env.SANDBOX || "allow-scripts allow-same-origin"}" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];window.__aufrufe=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'claude-ai'},hostContext:{theme:'${thema}',displayMode:'inline'},hostCapabilities:{serverTools:{}}}},'*');
if(m.method==='ui/message'||m.method==='ui/update-model-context'||m.method==='ui/request-display-mode'||m.method==='ui/open-link'){window.__nachrichten.push(m);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='tools/call'){if(m.params&&m.params.name==='ansicht_rueckmeldung')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[]}},'*');
 window.__aufrufe.push(m.params);fetch('/call',{method:'POST',body:JSON.stringify(m.params)}).then(r=>r.json()).then(r=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*'));return;}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(erst).replace(/</g, '\\u003c')}}},'*');});
</script></body></html>`;

const web = http.createServer((req, rs) => {
  if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
  if (req.url === '/call' && req.method === 'POST') {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', async () => { let r; try { const p = JSON.parse(b); r = await rufe(p.name, p.arguments); } catch (e) { r = { isError: true, content: [{ type: 'text', text: String(e.message) }] }; }
      rs.writeHead(200, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(r)); });
    return;
  }
  const m = /^\/host\/(light|dark)$/.exec(req.url);
  if (m) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(m[1])); }
  rs.writeHead(404); rs.end();
});
await new Promise((x) => web.listen(0, '127.0.0.1', x));
const basis = 'http://127.0.0.1:' + web.address().port;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
if (!CHROME) { console.log('Chrome nicht gefunden'); process.exit(1); }
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'qc-chrome-'));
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

/* Ring: zweiter Kreis = Bogen. Farbe gegen die Stufe (ScoreTier: top/green grün, gold, red rot) */
const RINGE = `(()=>{const d=${D};const w=d.defaultView;return [...d.querySelectorAll('section.urteil svg, section.schluss svg')].map(s=>{const c=s.querySelectorAll('circle');
  const b=c[1];if(!b)return null;const cs=w.getComputedStyle(b);return {stroke:cs.stroke,spur:w.getComputedStyle(c[0]).stroke,dash:b.getAttribute('stroke-dasharray')}})})()`;
const FARBEN = { gruen: 'rgb(63, 165, 108)', gold: 'rgb(201, 168, 76)', rot: 'rgb(184, 98, 92)' };
const SOLL_FARBE = (f) => (f === 'top' || f === 'green' ? FARBEN.gruen : f === 'gold' ? FARBEN.gold : f === 'red' ? FARBEN.rot : null);
async function laden(thema, breite) {
  ausnahmen.length = 0;
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: basis + '/host/' + thema });
  for (let i = 0; i < 80; i++) { await schlaf(100); if (await js(`(()=>{try{return !!${D}.querySelector('section.urteil svg')}catch(e){return false}})()`)) break; }
  await schlaf(250);
}
async function foto(name, breite) {
  const ziel = arg('bilder'); if (!ziel) return;
  const h = await js(`Math.ceil(${D}.documentElement.scrollHeight)`) || 1000;
  fs.mkdirSync(path.resolve(ziel), { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(h + 8, 400), 8000), deviceScaleFactor: 1, mobile: false });
  await schlaf(250);
  const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(path.resolve(ziel), name + '.png'), Buffer.from(b.result.data, 'base64'));
}
/* Maske öffnen, Felder setzen (Name → Wert), Neu rechnen, auf die Antwort warten. → { args, zustand, kaufpreis, … } */
const LESEN = `(()=>{const d=${D};const pz=[...d.querySelectorAll('.pz')].map(p=>p.innerText.replace(/\\s+/g,' '));const kpi={};[...d.querySelectorAll('.kpi')].forEach(k=>{kpi[k.querySelector('.lab').textContent]=k.querySelector('.v').textContent});
  return {zustand:(pz.find(t=>/Modernisierung/.test(t))||''),kpi:kpi,score:(d.querySelector('section.urteil svg text')||{}).textContent||'',lage:((d.querySelector('.seg button.on')||{}).textContent)||'',
    ebene:!d.getElementById('ebene').hidden,meldung:(d.getElementById('maske-meldung')||{}).textContent||'',pruef:pz.join(' # ')}})()`;
async function aendern(felder) {
  const vor = await js('window.__aufrufe.length');
  const gesetzt = await js(`(()=>{const d=${D};const b=d.querySelector('[data-maske]');if(!b)return 'kein Knopf';b.click();
    const f=${JSON.stringify(felder)};const fehlt=[];for(const k in f){const i=d.querySelector('#inhalt [data-f="'+k+'"]');if(!i){fehlt.push(k);continue}i.value=String(f[k]);i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}
    const s=d.querySelector('#inhalt [data-neu]')||d.querySelector('#inhalt button[type=submit]');if(!s)return 'kein Senden';s.click();return fehlt.length?'fehlt '+fehlt.join(','):'ok'})()`);
  for (let i = 0; i < 60; i++) { await schlaf(100); if ((await js('window.__aufrufe.length')) > vor && !(await js(`${D}.getElementById('ebene').hidden===false`))) break; }
  await schlaf(300);
  const auf = await js('window.__aufrufe'); const l = await js(LESEN);
  l.gesetzt = gesetzt; l.args = auf.length > vor ? auf[auf.length - 1].arguments : null; l.nachrichten = await js('window.__nachrichten.filter(m=>m.method==="ui/message").length');
  return l;
}

try {
  /* A · Score-Kreis */
  const stufeF = erst.ersteinschaetzung.stufe.farbe;
  for (const thema of ['light', 'dark']) for (const b of [1280, 390, 340]) {
    const t = thema === 'dark' ? 'dunkel' : 'hell';
    await laden(thema, b);
    const r = await js(RINGE) || [];
    const csp = await js('window.__csp'), fe = (await js('window.__fehler')).concat(ausnahmen);
    const soll = SOLL_FARBE(stufeF);
    ok(r.length === 2 && r.every((x) => x && x.stroke === soll) && !csp.length && !fe.length,
      t + ' ' + b + ' px · Score-Kreis in Kopf und Abschluss ' + r.map((x) => x && x.stroke).join(' / ') + ' (Stufe ' + erst.ersteinschaetzung.stufe.wort + ', soll ' + soll + ')'
      + (csp.length ? ' · CSP ' + csp.join(',') : '') + (fe.length ? ' · Fehler ' + fe.join(',') : ''));
    ok(r.length === 2 && r.every((x) => x && x.spur && x.spur !== 'none'), t + ' ' + b + ' px · Spur des Kreises sichtbar (' + r.map((x) => x && x.spur).join(' / ') + ')');
    /* Chrome löst var() im Präsentationsattribut auf, andere Engines nicht (CLAUDE.md). Deshalb zusätzlich am DOM: kein SVG-Attribut
       fill/stroke mit var(). Ohne diesen Punkt bliebe die Gegenprobe in Chrome grün, obwohl der Kreis anderswo leer ist. */
    const va = await js(`[...${D}.querySelectorAll('svg *')].filter(e=>/var\\(/.test((e.getAttribute('stroke')||'')+(e.getAttribute('fill')||''))).map(e=>e.tagName+' '+(e.getAttribute('stroke')||e.getAttribute('fill')))`);
    ok(Array.isArray(va) && !va.length, t + ' ' + b + ' px · kein var() in einem SVG-Attribut fill/stroke' + (va && va.length ? ' · ' + va.length + ' Stellen, z. B. ' + va.slice(0, 3).join(', ') : ''));
    /* v7700 · Marcel 12.12.2026: „die Karten … werden im MCP nicht richtig angezeigt, die Werte stehen über den Rand“. Kein sichtbares
       Element ragt über seine Karte hinaus, kein Wert wird abgeschnitten (scrollWidth > clientWidth), auch bei 340 px (schmale Chatspalte). */
    const ueber = await js(`(()=>{const d=${D};const out=[];d.querySelectorAll('.karte *').forEach(e=>{const k=e.closest('.karte');if(!k||e.closest('svg'))return;const r=e.getBoundingClientRect(),kr=k.getBoundingClientRect();if(!r.width||!r.height)return;
      if(r.right>kr.right+1||r.left<kr.left-1)out.push('raus '+e.tagName+'.'+String(e.className).split(' ')[0]+' '+(e.textContent||'').trim().slice(0,24));
      else if(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible')out.push('abgeschnitten '+e.tagName+'.'+String(e.className).split(' ')[0]+' '+(e.textContent||'').trim().slice(0,24));});return [...new Set(out)].slice(0,8)})()`);
    ok(Array.isArray(ueber) && !ueber.length, t + ' ' + b + ' px · kein Wert über dem Kartenrand oder abgeschnitten' + (ueber && ueber.length ? ' · ' + ueber.join(' | ') : ''));
    await foto('quickcheck-' + t + '-' + b, b);
  }
  /* Alle fünf Stufen: Farbe aus ScoreTier, auch Score 0 (Kreis leer, aber Spur da) */
  await laden('light', 1280);
  const ST = require(path.join(WURZEL, 'frontend/js/score-tiers.js'));
  const SCT = (ST && ST.ScoreTier) || ST || (globalThis.ScoreTier);
  for (const sc of [92, 75, 55, 40, 12]) {
    const stufe = SCT.stufe(sc);
    const e2 = JSON.parse(JSON.stringify(erst)); e2.ersteinschaetzung.score = sc; e2.ersteinschaetzung.stufe = stufe;
    await js(`(()=>{const w=document.getElementById('f').contentWindow;w.__qcZeigen(${JSON.stringify(e2)});return 1})()`);
    const r = await js(RINGE) || [];
    ok(r.length === 2 && r.every((x) => x && x.stroke === SOLL_FARBE(stufe.farbe)), 'Score ' + sc + ' (' + stufe.wort + ') · Bogen ' + r.map((x) => x && x.stroke).join(' / '));
  }

  /* B · Annahmen ändern */
  await laden('light', 1280);
  const l0 = await js(LESEN);
  ok(/14 von 20/.test(l0.zustand), 'Ausgang: Zustand gut, ' + (l0.zustand.match(/\d+ von 20/) || ['?'])[0] + ' Modernisierungspunkte');
  const z1 = await aendern({ zustand: 'normal' });
  ok(z1.args && z1.args.zustand === 'normal', 'Zustand mittel kommt im Aufruf an (zustand ' + (z1.args && z1.args.zustand) + ')');
  ok(/ 8 von 20/.test(' ' + z1.zustand), 'Zustand mittel ändert die Ansicht: ' + (z1.zustand.match(/\d+ von 20/) || ['keine Zeile'])[0] + (z1.meldung ? ' · Meldung ' + z1.meldung : ''));
  ok(z1.args && z1.args.akquise_vorgang === VORGANG_ID, 'akquise_vorgang des ersten Aufrufs geht mit (' + (z1.args && z1.args.akquise_vorgang) + ')');
  const z2 = await aendern({ zustand: 'stark_sanierungsbeduerftig' });
  ok(/ 0 von 20/.test(' ' + z2.zustand), 'Zustand stark sanierungsbedürftig: ' + (z2.zustand.match(/\d+ von 20/) || ['keine Zeile'])[0]);
  const z3 = await aendern({ zustand: 'gut' });
  ok(/14 von 20/.test(z3.zustand), 'zurück auf gut: ' + (z3.zustand.match(/\d+ von 20/) || ['keine Zeile'])[0]);
  /* jede weitere Annahme: kommt an UND ändert eine sichtbare Zahl */
  const FAELLE = [
    ['kaufpreis', 150000, (l) => l.kpi['Kaufpreis']],
    ['nettokaltmiete_monat', 720, (l) => l.kpi['Bruttorendite']],
    ['zins', 3.2, (l) => l.kpi['Kapitaldienst im Jahr']],
    ['tilgung', 3, (l) => l.kpi['Kapitaldienst im Jahr']],
    ['eigenkapital', 50000, (l) => l.kpi['Eigenkapital']],
    ['leerstand_prozent', 8, (l) => l.kpi['Cashflow im Jahr']],
    ['hausgeld_monat', 350, (l) => l.kpi['Cashflow im Jahr']],
    ['sanierung', 20000, (l) => l.kpi['Gesamtinvestition']],
    ['kaufnebenkosten_prozent', 12, (l) => l.kpi['Kaufnebenkosten']],
    ['lageklasse', 'C', (l) => l.lage + ' ' + l.pruef.slice(0, 400)]
  ];
  let vorher = await js(LESEN);
  for (const [feld, wert, f] of FAELLE) {
    const l = await aendern({ [feld]: wert });
    const kam = l.args && String(l.args[feld]) === String(wert);
    ok(kam && f(l) !== f(vorher), feld + ' = ' + wert + ' · im Aufruf ' + (kam ? 'ja' : 'NEIN') + ' · sichtbar ' + JSON.stringify(f(vorher)).slice(0, 60) + ' → ' + JSON.stringify(f(l)).slice(0, 60)
      + (l.meldung ? ' · Meldung ' + l.meldung : ''));
    vorher = l;
  }
  /* Werte bleiben stehen: nach mehreren Änderungen kommen alle früheren Angaben im nächsten Aufruf wieder mit */
  const z4 = await aendern({ baujahr: 1995 });
  ok(z4.args && z4.args.kaufpreis === 150000 && z4.args.zins === 3.2 && z4.args.leerstand_prozent === 8 && z4.args.baujahr === 1995 && z4.args.akquise_vorgang === VORGANG_ID,
    'frühere Änderungen bleiben (Kaufpreis, Zins, Leerstand, Vorgang) · ' + JSON.stringify(z4.args).slice(0, 160));
  /* Enter im Feld rechnet neu (ohne Absenden des Formulars) */
  const vorE = await js('window.__aufrufe.length');
  await js(`(()=>{const d=${D};d.querySelector('[data-maske]').click();const i=d.querySelector('#inhalt [data-f="kaufpreis"]');i.value='160000';i.focus();
    i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return 1})()`);
  for (let i = 0; i < 40; i++) { await schlaf(100); if ((await js('window.__aufrufe.length')) > vorE) break; }
  await schlaf(300);
  const lE = await js(LESEN);
  ok(lE.kpi['Kaufpreis'] === '160.000 €' && !lE.ebene, 'Enter im Feld rechnet neu (Kaufpreis ' + lE.kpi['Kaufpreis'] + ')');
  /* Host ohne structuredContent (nur Text): Ansicht liest das JSON aus dem Text */
  NUR_TEXT = true;
  const z5 = await aendern({ zustand: 'normal' });
  ok(/ 8 von 20/.test(' ' + z5.zustand), 'Host ohne structuredContent: Ansicht zeigt trotzdem das neue Ergebnis (' + (z5.zustand.match(/\d+ von 20/) || ['keine Zeile'])[0] + ')');
  NUR_TEXT = false;
  ok(z5.nachrichten === 0, 'Neu rechnen bleibt in der Ansicht, keine Bitte in den Chat (' + z5.nachrichten + ')');
  await foto('quickcheck-nach-aenderung-hell-1280', 1280);
} finally { ws.close(); ch.kill(); web.close(); }
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
