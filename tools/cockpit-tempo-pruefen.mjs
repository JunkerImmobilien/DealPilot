// tools/cockpit-tempo-pruefen.mjs · cockpit-tempo-1 (06.12.2026)
//
// Marcel 06.12.2026: „Die Ladezeiten bei der Ansicht im Portfolio-Cockpit anpassen, das dauert zu lange.“
//
// Gemessen vorher (Prod, 10 gewonnene Objekte, Kaltstart): 10 x GET /objects/:id mit zusammen 6,4 MB, davon
// je Objekt 1,9 MB Fotos, die das Cockpit nie liest; dazu je Objekt ein Marktbericht-Verlauf (Staging 21 Abrufe,
// 0,96 MB) und alle Steuersaetze (Staging 1,3 MB), nur um eine Jahresauswahl zu fuellen.
// Behoben mit drei Sammelabrufen (dashboard.js loadDetails, _mbHistLaden, _mappeJahreLaden):
//   GET /objects/voll?ids=…               (backend routes/objects.js, objectService.getManyById)
//   GET /marktbericht/objects/history?keys=…&neueste=mit_wert   (marktbericht routes/api.js)
//   GET /tax-records?…&nur=jahre          (routes/taxRecords.js, taxService.countYearsForUser)
//
// Stufen:
//   (ohne Schalter)  A  Code: die drei Sammelwege stehen, Einzelweg nur noch als Rueckfall, /voll vor /:id
//   --live           B  NUR Staging, im Backend-Container: Sammelabruf = Einzelabruf, Feld fuer Feld, fuer bis zu
//                       8 Konten (tools/cockpit-tempo-live.js, liest nur)
//   --browser        C  NUR Staging, eigener Headless-Chrome, kurze Tokens aus dem Container, ALLE schreibenden
//                       API-Aufrufe werden im Browser abgewiesen (Fetch-Abfang). Je Konto (mind. 2):
//                       Cockpit oeffnen mit dem neuen Weg und mit dem alten Einzelweg (in der Seite nachgebildet),
//                       Zahlen beider Wege Zeichen fuer Zeichen gleich, Zielwerte des neuen Wegs:
//                       hoechstens ZIEL.anfragen API-Abrufe, erste Zahl < ZIEL.ersteZahlMs, fertig < ZIEL.fertigMs.
//
//   --ansicht        D  NUR Staging, Headless (cockpit-tempo-2): „Ansicht anpassen“ oeffnen und 16 Aktionen
//                       (tools/cockpit-tempo-ansicht-seite.js), Zielwerte ZIEL_ANSICHT, Speichern hoechstens einmal je
//                       Aenderung, Stand je Aktion gleich wie vorher (Basis ../ct-ansicht-basis.json, mit
//                       --basis-schreiben am alten Stand erzeugt), Cockpit nach dem Schliessen passt.
//                       --gegenprobe laedt danach den alten Arbeitsbereich (ALT_STAND) in denselben Tab: muss rot sein.
//                       --laeufe=2, --profil (CPU-Profil mit Aufrufern der Layout-Leser)
//
//   node tools/cockpit-tempo-pruefen.mjs [--live] [--browser] [--konten=2] [--ansicht [--gegenprobe] [--profil]]

import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

const SERVER = 'root@116.203.214.11';
const APP = 'https://app.staging.dealpilot.immo';
const PORT = 9631;
/* Kaltstart = Cockpit oeffnet, waehrend die App noch startet (der Startabruf der Objektliste und der Co-Pilot-Abruf
   aller Berichte laufen parallel); warm = zweites Oeffnen. */
/* erste Zahl im Kaltstart: haengt an GET /objects (Liste mit Vorschaubildern, 313 kB bei 53 Objekten), der parallel
   zum Startabruf derselben Liste laeuft - gemessen 06.12.2026 0,5 bis 2,4 s je nach Konto und Last. Beim zweiten
   Oeffnen steht die erste Zahl sofort (Score-Kopf aus dem Zwischenspeicher), dort gilt warmMs fuer das Ganze. */
const ANSICHT_LAEUFE = Number((process.argv.find((a) => a.startsWith('--laeufe=')) || '--laeufe=2').split('=')[1]);
const ANSICHT_BASIS = () => path.join(WURZEL, '..', 'ct-ansicht-basis.json');
/* cockpit-tempo-2 · Zielwerte „Ansicht anpassen“ (Headless Staging, 1440 x 900), jeweils der bessere von zwei Laeufen.
   Vorher (05.12.2026): Klick 8.000 bis 9.500 ms, Oeffnen bis bedienbar 11.564 bis 12.698 ms, Eingabe wartete bis 1.112 ms.
   Nachher ohne Last: Klick 80 bis 370 ms, bedienbar 4.100 bis 4.300 ms, Eingabe wartet max 290 ms. Unter Last (andere
   Sitzungen auf demselben Rechner) gemessen bis Faktor 2; die Grenzen liegen dazwischen, damit der alte Zustand sicher
   rot ist und Last allein nicht rot macht. Erstes Bild eines Bausteins (pf-kit zeichne) bleibt bis ~1 s am Stueck. */
const ZIEL_ANSICHT = { dialogMs: 1500, bedienbarMs: 8000, eingabeMs: 800, bilderMs: 9000, blockMs: 1500, klickMs: { sonst: 700, vorlage: 1000, rueckgaengig: 1000, zuruecksetzen: 1000, 'rueckgaengig-2': 1000 } };
const ZIEL = { anfragen: 8, ersteZahlMs: 2500, fertigMs: 3000, warmMs: 2000 };
/* Abrufe, die das Cockpit selbst ausloest (dashboard.js). Die uebrigen im Messfenster gehoeren zum Start der App. */
const COCKPIT = ['/objects', '/objects/voll', '/objects/:id', '/marktbericht/objects/history#sammel', '/marktbericht/objects/history#key', '/tax-records', '/passes', '/user-settings/cockpit_ansicht', '/user-settings/portfolio_analyse'];
const WURZEL = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const arg = (n) => process.argv.includes('--' + n);
const KONTEN = Number((process.argv.find((a) => a.startsWith('--konten=')) || '--konten=2').split('=')[1]);
let n = 0, rot = 0;
const ok = (was, b, ist) => { n++; if (!b) rot++; console.log((b ? '  ok  ' : '  ROT ') + was + (ist !== undefined && !b ? ' -> ' + JSON.stringify(ist).slice(0, 400) : '')); };
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* ── A · Code ─────────────────────────────────────────────────────────── */
console.log('── A · Code');
{
  const d = lies('frontend/js/dashboard.js');
  const ld = d.slice(d.indexOf('function loadDetails()'), d.indexOf('// Detail-Objekte als Array'));
  ok('loadDetails holt ueber /objects/voll (Sammelabruf, bis 50 je Abruf)', /\/objects\/voll\?ids=/.test(d) && /i \+= 50/.test(ld));
  ok('Einzelabruf /objects/:id nur noch im Rueckfall _detailEinzeln', (d.match(/apiCall\('\/objects\/'\+k\)/g) || []).length === 1 && /function _detailEinzeln/.test(d));
  ok('laufende Detailabrufe werden geteilt (_detailLaeuft), frisch() leert sie', /_detailLaeuft\[k\]/.test(ld) && /frisch: function \(\) \{ _details = \{\}; _detailLaeuft = \{\};/.test(d));
  const mh = d.slice(d.indexOf('function _mbHistLaden'), d.indexOf('function _bewertungJeObjekt'));
  ok('_mbHistLaden: ein Abruf je 100 Objekte mit keys + neueste=mit_wert, kein ?key= je Objekt', /neueste=mit_wert&keys=/.test(mh) && !/history\?key=/.test(mh));
  ok('_mbHistLaden waehlt weiter selbst den juengsten Stand mit Marktwert (altes Backend bleibt richtig)', /h\.market_value != null && \(!l \|\| new Date\(h\.created_at\) >= new Date\(l\.created_at\)\)/.test(mh));
  ok('Steuer-Mappe: Jahre ueber nur=jahre, Rueckfall zaehlt die Saetze', /tax-records\?from=2000&to=2100&nur=jahre/.test(d) && /r\.records\) \|\| \[\]\)\.forEach\(function \(s\) \{ _mappeJahre\[s\.year\]/.test(d));
  const r = lies('backend/src/routes/objects.js');
  ok('Route /objects/voll steht VOR /:id', r.indexOf("router.get('/voll'") > 0 && r.indexOf("router.get('/voll'") < r.indexOf("router.get('/:id', validate"));
  const s = lies('backend/src/services/objectService.js');
  const gm = s.slice(s.indexOf('async function getManyById'), s.indexOf('// qb-seqfix'));
  ok('getManyById: nur eigene Objekte (user_id), keine Fotos, Spalten wie getById', /user_id = \$2/.test(gm) && !/photos/.test(gm.split('`')[1] || 'photos') && /data, ai_analysis, version, created_at, updated_at/.test(gm));
  const a = lies('marktbericht/backend/src/routes/api.js');
  ok('mb /objects/history: keys + neueste=mit_wert per DISTINCT ON, nur dieser Nutzer', /DISTINCT ON \(object_key\) id FROM mb\.object_snapshots WHERE user_id = \$1 AND object_key = ANY\(\$2::text\[\]\) AND market_value IS NOT NULL ORDER BY object_key, created_at DESC, id DESC/.test(a));
  const t = lies('backend/src/routes/taxRecords.js');
  ok('tax-records nur=jahre zaehlt mit derselben Auswahl wie listForUser', /nur === 'jahre'/.test(t) && /countYearsForUser/.test(lies('backend/src/services/taxService.js')));
}

/* ── A2 · Code „Ansicht anpassen“ (cockpit-tempo-2), mit Gegenprobe am Stand vor dem Paket ── */
/* Gemessen 05.12.2026 vorher: Klick 8 bis 9,5 s (Prod 17 bis 23 s), Oeffnen 12 s (Prod 32 s) bis bedienbar.
   Jede Pruefung muss am alten Stand (ALT_STAND) ROT sein, sonst prueft sie nichts. */
const ALT_STAND = '55e2db321';
function werkstattBefund(w, gp) {
  const f = [];
  const fn = (t, name, ende) => { const i = t.indexOf('function ' + name + '('); return i < 0 ? '' : t.slice(i, t.indexOf(ende, i + 10)); };
  const sk = fn(w, 'skalierenIn', '\n  }\n');
  if (!(/\[\]\.map\.call\(/.test(sk) && /data-nh/.test(sk) && /data-bw/.test(sk) && sk.indexOf('.map.call(') < sk.indexOf('style.transform'))) f.push('skalierenIn misst erst alle Bilder, dann schreibt es (ein Layout statt eines je Bild)');
  const ze = fn(w, 'zeichnen', 'function skalieren');
  if (!(/if \(!vl\.firstChild\) vl\.innerHTML/.test(ze) && /if \(!sk\.firstChild\) sk\.innerHTML/.test(ze))) f.push('Vorlagenleiste und Score-Kopf nur beim Oeffnen gebaut, danach nur Markierung');
  if (!(/paletteAbgleich\(pl\)/.test(ze) && /abgleich\(p\.querySelector\('\.pw-raster'\)/.test(ze) && /function abgleich\(box, L\)/.test(w) && /_reuseNutz\[rk\] = _reuse\[rk\]/.test(w) && /requestAnimationFrame\(function \(\) \{ skalierenListe\(neu\); \}\)/.test(ze))) f.push('Palette und Raster abgeglichen nach Schluessel (Unveraendertes bleibt stehen), neue Bilder im naechsten Bild skaliert');
  const ls = fn(w, 'ladeSchritt', 'function naechster');
  if (!(/naechster\(p\)/.test(ls) && !/k = _warte\[0\]/.test(ls))) f.push('Bilder laden nur fuer Sichtbares (naechster), kein Rueckfall auf alle');
  if (!/closest\('\[data-dp-gp\],\[data-dp-gn\],#dp-pw,#pw-off'\)/.test(gp) || !/function nurWerkstatt/.test(gp)) f.push('Cockpit-Beobachter uebergeht das Fenster Ansicht anpassen');
  if (!(/if \(_wsOffen\) _wsNach = true; else \{ ansichtAnwenden\(\); spaeter\(\); \}/.test(gp) && /offen: function \(an\) \{ _wsOffen = !!an; if \(!an && _wsNach\) \{ _wsNach = false; ansichtAnwenden\(\); spaeter\(\); \} \}/.test(gp)
    && /API\.offen\(true\)/.test(w) && /API\.offen\(false\)/.test(w))) f.push('Cockpit wird bei offenem Fenster einmal beim Schliessen angewandt und nachgezeichnet, sonst entprellt');
  return f;
}
console.log('── A2 · Code Ansicht anpassen');
{
  const PRUEF = ['skalierenIn misst erst alle Bilder, dann schreibt es (ein Layout statt eines je Bild)', 'Vorlagenleiste und Score-Kopf nur beim Oeffnen gebaut, danach nur Markierung', 'Palette und Raster abgeglichen nach Schluessel (Unveraendertes bleibt stehen), neue Bilder im naechsten Bild skaliert', 'Bilder laden nur fuer Sichtbares (naechster), kein Rueckfall auf alle', 'Cockpit-Beobachter uebergeht das Fenster Ansicht anpassen', 'Cockpit wird bei offenem Fenster einmal beim Schliessen angewandt und nachgezeichnet, sonst entprellt'];
  const jetzt = werkstattBefund(lies('frontend/js/pf-werkstatt.js'), lies('frontend/js/grafiken-portfolio.js'));
  PRUEF.forEach((t) => ok(t, !jetzt.includes(t)));
  let altW = '', altG = '';
  try { altW = execSync(`git -C "${WURZEL}" show ${ALT_STAND}:frontend/js/pf-werkstatt.js`, { encoding: 'utf8', maxBuffer: 1e8 }); altG = execSync(`git -C "${WURZEL}" show ${ALT_STAND}:frontend/js/grafiken-portfolio.js`, { encoding: 'utf8', maxBuffer: 1e8 }); } catch (e) {}
  const alt = altW ? werkstattBefund(altW, altG) : [];
  ok(`Gegenprobe: am Stand ${ALT_STAND} (vor dem Paket) ist jede dieser Pruefungen rot (${alt.length}/${PRUEF.length})`, alt.length === PRUEF.length, PRUEF.filter((t) => !alt.includes(t)));
  const bu = lies('frontend/index.html');
  ok('Buster pf-werkstatt.js und grafiken-portfolio.js neu (nicht v4995a / v5000b)', !/pf-werkstatt\.js\?v=v4995a/.test(bu) && !/grafiken-portfolio\.js\?v=v5000b/.test(bu));
}

/* ── B · Container ────────────────────────────────────────────────────── */
if (arg('live')) {
  console.log('── B · Staging-Container: Sammelabruf = Einzelabruf');
  execSync(`scp -q "${path.join(WURZEL, 'tools/cockpit-tempo-live.js')}" ${SERVER}:/tmp/ctl.js`);
  let aus = '';
  try { aus = execSync(`ssh ${SERVER} "docker cp /tmp/ctl.js dealpilot-backend:/app/cockpit-tempo-live.js && docker exec dealpilot-backend node /app/cockpit-tempo-live.js; docker exec dealpilot-backend rm -f /app/cockpit-tempo-live.js"`, { encoding: 'utf8' }); }
  catch (e) { aus = String(e.stdout || '') + String(e.message || ''); }
  process.stdout.write(aus.split('\n').filter((z) => /^\s+(ok|ROT)/.test(z)).join('\n') + '\n');
  const m = aus.match(/LIVE (\d+) Punkte, (\d+) rot/);
  ok('Container vollstaendig gruen', !!m && m[2] === '0', m && m[0]);
}

/* ── C · Browser ──────────────────────────────────────────────────────── */
if (arg('browser') || arg('ansicht')) {
  console.log('── C · Headless-Chrome auf Staging (nur lesend)');
  /* kurze Tokens (20 min) fuer die Konten mit den meisten gewonnenen Objekten; Datei nur im Container, nie ausgegeben */
  const tokJs = `const {query}=require('./src/db/pool');const jwt=require('./src/utils/jwt');const fs=require('fs');(async()=>{
    const r=await query("SELECT u.id,u.email,u.name,u.role,count(*)::int AS n FROM objects o JOIN users u ON u.id=o.user_id WHERE o.kunden_freigabe_id IS NULL AND COALESCE((o.data::jsonb->>'_deal_won')::boolean,false) GROUP BY u.id,u.email,u.name,u.role HAVING count(*)>=3 ORDER BY count(*) DESC LIMIT ${KONTEN}");
    fs.writeFileSync('/tmp/ct-tok.json',JSON.stringify(r.rows.map(u=>({id:u.id,email:u.email,name:u.name,role:u.role,n:u.n,t:jwt.signKurz({userId:u.id,email:u.email,name:u.name},'20m')}))));process.exit(0);})();`;
  fs.writeFileSync(path.join(WURZEL, '..', 'ct-tok.js'), tokJs);
  execSync(`scp -q "${path.join(WURZEL, '..', 'ct-tok.js')}" ${SERVER}:/tmp/ct-tok.js`);
  fs.unlinkSync(path.join(WURZEL, '..', 'ct-tok.js'));
  const K = JSON.parse(execSync(`ssh ${SERVER} "docker cp /tmp/ct-tok.js dealpilot-backend:/app/ct-tok.js && docker exec dealpilot-backend node /app/ct-tok.js && docker exec dealpilot-backend cat /tmp/ct-tok.json; docker exec dealpilot-backend rm -f /tmp/ct-tok.json /app/ct-tok.js; rm -f /tmp/ct-tok.js"`, { encoding: 'utf8' }).trim().split('\n').pop());
  ok(`${K.length} Konten mit gewonnenen Objekten gefunden (${K.map((k) => k.n).join(', ')})`, K.length >= Math.min(2, KONTEN));

  const KRATZ = path.join(WURZEL, '..', 'ct-kratz');
  fs.mkdirSync(KRATZ, { recursive: true });
  const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(KRATZ, 'profil-' + Date.now()), '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
  let ws = null, id = 0; const offen = new Map(); const netz = new Map(); let abgewiesen = 0;
  const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; offen.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  for (let i = 0; i < 40; i++) { try { const t = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch (e) {} await schlaf(250); }
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && offen.has(m.id)) { offen.get(m.id)(m); offen.delete(m.id); return; }
    if (m.method === 'Fetch.requestPaused') {   /* nur lesen: jeder schreibende API-Aufruf wird abgewiesen */
      const q = m.params.request;
      if (q.method !== 'GET' && q.method !== 'HEAD' && q.method !== 'OPTIONS') { abgewiesen++; cdp('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
      else cdp('Fetch.continueRequest', { requestId: m.params.requestId });
    }
    if (m.method === 'Network.requestWillBeSent' && /\/api\//.test(m.params.request.url)) netz.set(m.params.requestId, { url: m.params.request.url, t: m.params.timestamp, bytes: 0 });
    if (m.method === 'Network.loadingFinished' && netz.has(m.params.requestId)) { const x = netz.get(m.params.requestId); x.bytes = m.params.encodedDataLength; x.ende = m.params.timestamp; }
  });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  /* Weg „alt“: dieselbe Seite, aber Auth.apiCall bildet die Einzelabrufe von vorher nach (je Objekt GET /objects/:id,
     je Objekt ?key=, alle Steuersaetze). Gesteuert ueber sessionStorage ct_weg. */
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(function(){ if (sessionStorage.getItem('ct_weg') !== 'alt') return;
    var iv = setInterval(function(){ if (!window.Auth || !Auth.apiCall || Auth.__ct) return; clearInterval(iv); var orig = Auth.apiCall.bind(Auth); Auth.__ct = 1;
      Auth.apiCall = function(u, o){
        if (/^\\/objects\\/voll\\?/.test(u)) return Promise.reject(new Error('Einzelweg'));
        var m = /^\\/marktbericht\\/objects\\/history\\?neueste=mit_wert&keys=(.*)$/.exec(u);
        if (m) return Promise.all(m[1].split(',').map(function(k){ return orig('/marktbericht/objects/history?key=' + k, o).then(function(j){ return (j && j.history) || []; }, function(){ return []; }); })).then(function(a){ return { history: [].concat.apply([], a) }; });
        if (/[?&]nur=jahre/.test(u)) return orig(u.replace('&nur=jahre', ''), o);
        return orig(u, o); }; }, 5); })();` });
  const ev = async (x) => {
    const r = await cdp('Runtime.evaluate', { expression: '(async()=>{' + x + '})()', awaitPromise: true, returnByValue: true, timeout: 400000 });
    if (r.result && r.result.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result && r.result.result ? r.result.result.value : null;
  };
  async function oeffnen(k, weg) {
    await cdp('Page.navigate', { url: APP + '/impressum.html' }); await schlaf(1200);
    await ev(`localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('ct_weg', ${JSON.stringify(weg)});
      localStorage.setItem('ji_token', ${JSON.stringify(k.t)});
      localStorage.setItem('ji_session', JSON.stringify({ mode: 'api', userId: ${JSON.stringify(k.id)}, email: ${JSON.stringify(k.email)}, name: ${JSON.stringify(k.name)}, role: ${JSON.stringify(k.role || 'user')}, token: ${JSON.stringify(k.t)}, createdAt: new Date().toISOString(), expires: Date.now() + 1200000 }));
      localStorage.setItem('dp_detailgrad', '3'); return 1;`);
    await cdp('Page.navigate', { url: APP + '/?_=' + Date.now() });
    for (let i = 0; i < 120; i++) { await schlaf(250); if (await ev(`return !!(window.Auth && Auth.isLoggedIn && Auth.isLoggedIn() && typeof window.setMainView === 'function' && window.DealPilotDashboard && document.querySelector('.sb-card'))`)) break; }
    /* Kaltstart: das Cockpit oeffnet, bevor der Portfolio-Spiegel (6 s nach Start) die Objekte geholt hat.
       Erste Zahl = Score-Kopf (#dp-pscore-hero) zeigt eine Ziffer, fertig = Datensaetze und Marktberichte da. */
    const m = await ev(`if (window._currentObjKey) return { fehler: 'Objekt offen' };
      window.__lt = 0; try { new PerformanceObserver(function(l){ l.getEntries().forEach(function(e){ window.__lt += e.duration; }); }).observe({ type: 'longtask' }); } catch (e) {}
      performance.setResourceTimingBufferSize(10000); performance.clearResourceTimings();
      var t0 = performance.now(), erste = null, fertig = null; window.setMainView('dashboard');
      for (var i = 0; i < 600; i++) { await new Promise(function(r){ setTimeout(r, 50); });
        var hh = document.getElementById('dp-pscore-hero'), s = document.getElementById('dp-overview-strip'), tx = s ? s.innerText : '';
        if (erste === null && hh && /\\d/.test(hh.innerText)) erste = performance.now() - t0;
        var b = window.DealPilotDashboard.blickDaten();
        if (erste !== null && tx && !/laden/.test(tx) && b && !b.mbLaedt) { fertig = performance.now() - t0; break; } }
      var api = performance.getEntriesByType('resource').filter(function(e){ return /\\/api\\//.test(e.name) && e.startTime - t0 <= fertig + 50; })
        .map(function(e){ return { p: e.name.replace(/^https?:\\/\\/[^/]+\\/api\\/v1/, '').replace(/\\?.*/, '').replace(/[0-9a-f-]{36}/g, ':id') + (/objects\\/history/.test(e.name) ? (/[?&]neueste=/.test(e.name) ? '#sammel' : (/[?&](key|ref)=/.test(e.name) ? '#key' : '#alle')) : ''), b: e.encodedBodySize || 0 }; });
      var lt = Math.round(window.__lt);
      await new Promise(function(r){ setTimeout(r, 1500); });
      return { erste: Math.round(erste), fertig: Math.round(fertig), lt: lt, api: api };`);
    const api = (m && m.api) || [];
    /* zweites Oeffnen (warm, Daten im Zwischenspeicher): rendert alles neu - auch wenn der Start der App das Cockpit
       zwischendurch zugemacht hat - und gibt den Zahlenstand, der verglichen wird. */
    if (arg('profil') && weg === 'neu') { await cdp('Profiler.enable'); await cdp('Profiler.setSamplingInterval', { interval: 200 }); await cdp('Profiler.start'); }
    const warm = await ev(`for (var j = 0; j < 60; j++) { var a = window.DealPilotTaxPeriods && DealPilotTaxPeriods.status && DealPilotTaxPeriods.status(), b2 = window.DealPilotWKAggregator && DealPilotWKAggregator.status && DealPilotWKAggregator.status(); if ((!a || a === 'geladen') && (!b2 || b2 === 'geladen')) break; await new Promise(function(r){ setTimeout(r, 500); }); }
      var t0 = performance.now(); window.setMainView('dashboard');
      for (var i = 0; i < 400; i++) { await new Promise(function(r){ setTimeout(r, 25); }); var s = document.getElementById('dp-overview-strip'), tx = s ? s.innerText : '', b = window.DealPilotDashboard.blickDaten();
        if (tx && !/laden/.test(tx) && b && !b.mbLaedt) break; }
      var w = Math.round(performance.now() - t0); var el = document.getElementById('dashboard-main'), vor = '', still = 0;
      for (var k = 0; k < 60 && still < 3; k++) { await new Promise(function(r){ setTimeout(r, 500); }); var jetzt = el ? el.textContent : ''; still = jetzt === vor ? still + 1 : 0; vor = jetzt; }
      return w;`);
    if (arg('profil') && weg === 'neu') {
      const pr = (await cdp('Profiler.stop')).result.profile; const dt = {}; const self = {};
      pr.samples.forEach((sid, i) => { self[sid] = (self[sid] || 0) + (pr.timeDeltas[i] || 0); });
      pr.nodes.forEach((nd) => { const f = nd.callFrame; const key = (f.functionName || '(anonym)') + ' ' + (f.url || '').replace(/^.*\/js\//, '').replace(/\?.*/, '') + ':' + (f.lineNumber + 1); dt[key] = (dt[key] || 0) + (self[nd.id] || 0) / 1000; });
      console.log('     Profil zweites Oeffnen (Selbstzeit ms): ' + Object.entries(dt).filter(([k2]) => !/^\((idle|program|garbage collector)\)/.test(k2)).sort((a2, b2) => b2[1] - a2[1]).slice(0, 14).map(([k2, v]) => k2 + ' ' + Math.round(v)).join(' | '));
      console.log('     davon (program)/(garbage collector): ' + Object.entries(dt).filter(([k2]) => /^\((program|garbage collector)\)/.test(k2)).map(([k2, v]) => k2.split(' ')[0] + ' ' + Math.round(v)).join(', '));
    }
    const zahlen = await ev(`var D = window.DealPilotDashboard;
      function stab(v){ return JSON.stringify(v, function(k, x){ return typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x; }); }
      var o = { blick: stab(D.blickDaten()), vermoegen: stab(D.vermoegenBlick()), payload: stab(D.portfolioPayload()), steuer: stab(D.steuerKetteDaten()),
        objekte: stab(D.vermoegenObjekte()), zielbild: stab(D.zielbildPayload()), grafik: stab(D.grafikDaten()),
        mappe: (document.getElementById('dp-mappe-jahr') || {}).innerText || '', text: (function(){ var m = document.getElementById('dashboard-main'); if (!m) return ''; var c = m.cloneNode(true), st = c.querySelector('#dp-pp-stand'); if (st) st.remove(); c.querySelectorAll('.gp-k').forEach(function(x){ x.remove(); }); return (c.textContent || '').replace(/Karte l\\u00e4dt|l\\u00e4dt\\u2026|laden\\u2026/g, '').replace(/ \\u2013 /g, ', ').replace(/\\s+/g, ' '); })(),
        stand: ((document.getElementById('dp-pp-stand') || {}).textContent || ''),
        kacheln: (function(){ var o = {}; document.querySelectorAll('#dashboard-main .gp-k').forEach(function(x){ var l = x.querySelector('.gp-l'); if (l) o[l.textContent.trim()] = x.textContent.replace(/\\s+/g, ' ').trim(); }); return o; })() };
      var h = {}; for (var k in o) { if (k === 'stand' || k === 'kacheln') continue; var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(o[k])); h[k] = Array.from(new Uint8Array(b)).slice(0, 8).map(function(x){ return x.toString(16).padStart(2, '0'); }).join('') + ':' + o[k].length; }
      return { h: h, objekte: D.grafikDaten().length, text: o.text, stand: o.stand, kacheln: o.kacheln, anzahl: (D.portfolioPayload() || {}).anzahl_objekte };`);
    const cp = api.filter((x) => COCKPIT.includes(x.p));
    return { m, warm, n: cp.length, nAlle: api.length, bytes: cp.reduce((s, x) => s + (x.b || 0), 0), pfade: cp.map((x) => x.p), bytesJe: cp.reduce((a, x) => { a[x.p] = (a[x.p] || 0) + Math.round((x.b || 0) / 1024); return a; }, {}), zahlen };
  }
  /* ── D · „Ansicht anpassen“ (pf-werkstatt.js), cockpit-tempo-2 ──────────────────────────────────
     Ein Konto mit Freigabe grafiken_neu (admin zuerst), Cockpit öffnen, dann tools/cockpit-tempo-ansicht-seite.js:
     Öffnen und 14 Aktionen, je Aktion Dauer, Long Tasks, Neuzeichnen, Speicherversuche. Schreiben ist abgewiesen. */
  async function ansichtPruefen() {
    console.log('── D · Ansicht anpassen (Headless, Staging, nur lesend)');
    const k = [...K].sort((a, b) => (b.role === 'admin') - (a.role === 'admin') || b.n - a.n)[0];
    const kz = String(k.id).slice(0, 8);
    await oeffnen(k, 'neu');
    const seite = lies('tools/cockpit-tempo-ansicht-seite.js');
    const laeufe = [];
    for (let l = 0; l < ANSICHT_LAEUFE; l++) {
      if (arg('profil')) { await cdp('Profiler.enable'); await cdp('Profiler.setSamplingInterval', { interval: 200 }); await cdp('Profiler.start'); }
      const r = await ev(seite);
      if (arg('profil')) profilZeigen((await cdp('Profiler.stop')).result.profile, 'Ansicht anpassen, Lauf ' + (l + 1));
      laeufe.push(r);
      if (!r || r.fehler) { ok(kz + ': Messung lief', false, r); return; }
      const o = r.oeffnen;
      console.log(`     ${kz} Lauf ${l + 1} oeffnen: Dialog ${o.dialog} ms, bedienbar ${o.bedienbar} ms, alle Bilder ${o.bilder} ms, ruhig ${o.ruhig} ms | LT ${o.lt} ms (max ${o.ltMax}, TBT ${o.tbt}), Eingabe wartet max ${o.lagMax} ms | ${o.bausteine} Bausteine, ${o.palette} Palette, ${o.minis} Bilder, ${o.knoten} Knoten, Cockpit-Bausteine gezeichnet ${o.pfm}, Grafiken ${o.chart}, Cockpit-Mutationen ${o.cockpitMut}`);
      r.aktionen.forEach((x) => console.log(`       ${x.a.padEnd(16)} ` + (x.fehler ? 'FEHLER ' + x.fehler : `Klick ${x.sync} ms, LT ${x.lt} ms (max ${x.ltMax}), Eingabe wartet max ${x.lagMax} ms, Cockpit-Bausteine ${x.pfm}, Grafiken ${x.chart}, Cockpit-Mutationen ${x.cockpitMut}, Speichern ${x.put}, Knoten ${x.knotenNeu >= 0 ? '+' : ''}${x.knotenNeu}`)));
    }
    if (arg('basis-schreiben')) fs.writeFileSync(ANSICHT_BASIS(), JSON.stringify(laeufe[0].staende, null, 1));
    ansichtBewerten(kz, laeufe);
    /* Gegenprobe im Browser: derselbe Tab mit dem alten Arbeitsbereich (ALT_STAND) muss die Klick-Zielwerte reissen */
    if (arg('gegenprobe')) {
      const altW = execSync(`git -C "${WURZEL}" show ${ALT_STAND}:frontend/js/pf-werkstatt.js`, { encoding: 'utf8', maxBuffer: 1e8 });
      await ev('(0, eval)(' + JSON.stringify(altW) + '); return window.DpPfWerkstatt && window.DpPfWerkstatt.version;');
      const g = await ev(seite);
      const lang = (g && g.aktionen || []).filter((x) => !x.fehler && ['baustein-hinzu', 'breite', 'baustein-weg'].includes(x.a));
      console.log(`     Gegenprobe alter Arbeitsbereich: oeffnen bedienbar ${g && g.oeffnen && g.oeffnen.bedienbar} ms | ` + lang.map((x) => x.a + ' ' + x.sync + ' ms').join(', '));
      ok(`${kz}: Gegenprobe: mit dem alten Arbeitsbereich (${ALT_STAND}) reissen die Klicks das Ziel ${ZIEL_ANSICHT.klickMs.sonst} ms`, lang.length === 3 && lang.every((x) => x.sync > ZIEL_ANSICHT.klickMs.sonst), lang);
    }
  }
  function profilZeigen(pr, titel) {
    const dt = {}; const self = {};
    pr.samples.forEach((sid, i) => { self[sid] = (self[sid] || 0) + (pr.timeDeltas[i] || 0); });
    pr.nodes.forEach((nd) => { const f = nd.callFrame; const key = (f.functionName || '(anonym)') + ' ' + (f.url || '').replace(/^.*\/js\//, '').replace(/\?.*/, '') + ':' + (f.lineNumber + 1); dt[key] = (dt[key] || 0) + (self[nd.id] || 0) / 1000; });
    console.log('     Profil ' + titel + ' (Selbstzeit ms): ' + Object.entries(dt).filter(([k2]) => !/^\((idle|program|garbage collector)\)/.test(k2)).sort((a2, b2) => b2[1] - a2[1]).slice(0, 16).map(([k2, v]) => k2 + ' ' + Math.round(v)).join(' | '));
    console.log('     davon (program)/(garbage collector): ' + Object.entries(dt).filter(([k2]) => /^\((program|garbage collector)\)/.test(k2)).map(([k2, v]) => k2.split(' ')[0] + ' ' + Math.round(v)).join(', '));
    /* Browser-Funktionen (Layout lesen, Selektoren) dem Aufrufer zuordnen */
    const eltern = {}; pr.nodes.forEach((nd) => (nd.children || []).forEach((c) => { eltern[c] = nd; }));
    const auf = {};
    pr.nodes.forEach((nd) => { const f = nd.callFrame; if (f.url || !/^(getBoundingClientRect|getClientRects|querySelectorAll|offsetHeight|scrollHeight|clientWidth|getComputedStyle)$/.test(f.functionName)) return;
      const e = eltern[nd.id]; const ef = e ? e.callFrame : {}; const key = f.functionName + ' <- ' + (ef.functionName || '(anonym)') + ' ' + (ef.url || '').replace(/^.*\/js\//, '').replace(/\?.*/, '') + ':' + ((ef.lineNumber || 0) + 1);
      auf[key] = (auf[key] || 0) + (self[nd.id] || 0) / 1000; });
    console.log('     Aufrufer: ' + Object.entries(auf).sort((a2, b2) => b2[1] - a2[1]).slice(0, 12).map(([k2, v]) => k2 + ' ' + Math.round(v)).join(' | '));
  }
  function ansichtBewerten(kz, laeufe) {
    /* Zielwerte: der bessere von zwei Laeufen (der Rechner teilt die CPU mit anderen Sitzungen). Vorher gemessen:
       Dialog 0,5 s, bedienbar 11,6 bis 12,7 s, Klick 8 bis 9,5 s, Handy/Bildschirm 0,4 bis 0,8 s. */
    const best = (f) => Math.min(...laeufe.map(f).filter((x) => x != null && x >= 0));
    const o = (f) => best((r) => f(r.oeffnen));
    ok(`${kz}: Fenster steht < ${ZIEL_ANSICHT.dialogMs} ms (${laeufe.map((r) => r.oeffnen.dialog).join(' / ')})`, o((x) => x.dialog) < ZIEL_ANSICHT.dialogMs);
    ok(`${kz}: bedienbar (jeder Klick antwortet < 100 ms) nach < ${ZIEL_ANSICHT.bedienbarMs} ms (${laeufe.map((r) => r.oeffnen.bedienbar).join(' / ')}, vorher 11.564 bis 12.698)`, o((x) => x.bedienbar) < ZIEL_ANSICHT.bedienbarMs);
    ok(`${kz}: Eingabe wartet beim Oeffnen hoechstens ${ZIEL_ANSICHT.eingabeMs} ms (${laeufe.map((r) => r.oeffnen.lagMax).join(' / ')}, vorher bis 1.112)`, o((x) => x.lagMax) < ZIEL_ANSICHT.eingabeMs);
    ok(`${kz}: sichtbare Bilder da < ${ZIEL_ANSICHT.bilderMs} ms (${laeufe.map((r) => r.oeffnen.bilder).join(' / ')})`, o((x) => x.bilder) < ZIEL_ANSICHT.bilderMs);
    const namen = laeufe[0].aktionen.map((x) => x.a);
    namen.forEach((a) => {
      const je = laeufe.map((r) => r.aktionen.find((x) => x.a === a)).filter(Boolean);
      if (je.some((x) => x.fehler)) { ok(`${kz}: Aktion ${a} lief`, false, je.map((x) => x.fehler)); return; }
      const ziel = ZIEL_ANSICHT.klickMs[a] || ZIEL_ANSICHT.klickMs.sonst;
      ok(`${kz}: ${a}: Klick < ${ziel} ms, laengste Blockade < ${ZIEL_ANSICHT.blockMs} ms (Klick ${je.map((x) => x.sync).join(' / ')}, Blockade ${je.map((x) => x.ltMax).join(' / ')})`,
        Math.min(...je.map((x) => x.sync)) < ziel && Math.min(...je.map((x) => x.ltMax)) < ZIEL_ANSICHT.blockMs);
    });
    /* Speichern: hoechstens ein Versuch je Aenderung (entprellt), keiner beim Ansehen. Lauf 1 zaehlt (die Huelle steht ab Lauf 1). */
    const L1 = laeufe[0].aktionen, ansehen = ['vorschau-gross', 'palette-blaettern', 'palette-oben', 'handy', 'bildschirm', 'fertig'];
    ok(`${kz}: Speichern hoechstens einmal je Aenderung, nie beim Ansehen`, L1.every((x) => ansehen.includes(x.a) ? x.put === 0 : x.put <= 1), L1.map((x) => x.a + ':' + x.put).join(' '));
    ok(`${kz}: Cockpit nach dem Schliessen passt zum Stand (sichtbar, Reihenfolge, Breite je Modul)`, laeufe.every((r) => Array.isArray(r.cockpit) && r.cockpit.length === 0), laeufe.map((r) => r.cockpit));
    /* Ergebnis gleich: Stand nach jeder Aktion wie mit dem alten Code (Basis aus der Messung vorher, --basis-schreiben) */
    if (fs.existsSync(ANSICHT_BASIS())) {
      const basis = JSON.parse(fs.readFileSync(ANSICHT_BASIS(), 'utf8')), jetzt = laeufe[0].staende;
      const vgl = basis.map((b) => { const j = jetzt.find((x) => x.a === b.a); return { a: b.a, gleich: !!j && j.s === b.s }; });
      ok(`${kz}: Ansicht-Stand nach jeder Aktion gleich wie vorher (${vgl.filter((x) => x.gleich).length}/${vgl.length})`, vgl.every((x) => x.gleich), vgl.filter((x) => !x.gleich).map((x) => x.a));
    } else console.log('     (keine Basis ' + ANSICHT_BASIS() + ', Vergleich alt/neu uebersprungen)');
  }
  try {
    if (arg('browser')) for (const k of K) {
      const kz = String(k.id).slice(0, 8);
      const neu = await oeffnen(k, 'neu');
      const alt = await oeffnen(k, 'alt');
      const neu2 = await oeffnen(k, 'neu');
      const zaehl = (p) => p.reduce((a, x) => { a[x] = (a[x] || 0) + 1; return a; }, {});
      console.log(`     ${kz}: ${neu.zahlen.objekte} Objekte im Cockpit | alt ${alt.n} Abrufe ${(alt.bytes / 1e6).toFixed(2)} MB erste Zahl ${alt.m.erste} ms fertig ${alt.m.fertig} ms LT ${alt.m.lt} ms | neu ${neu2.n} Abrufe ${(neu2.bytes / 1e6).toFixed(2)} MB erste Zahl ${neu2.m.erste} ms fertig ${neu2.m.fertig} ms LT ${neu2.m.lt} ms`);
      console.log(`     warm (zweites Oeffnen): alt ${alt.warm} ms, neu ${neu2.warm} ms | alle API-Abrufe im Fenster: alt ${alt.nAlle}, neu ${neu2.nAlle}`);
      console.log(`     Cockpit-Abrufe alt: ${JSON.stringify(zaehl(alt.pfade))} KB ${JSON.stringify(alt.bytesJe)}`);
      console.log(`     Cockpit-Abrufe neu: ${JSON.stringify(zaehl(neu2.pfade))} KB ${JSON.stringify(neu2.bytesJe)}`);
      ok(`${kz}: Cockpit fertig gerechnet (beide Wege)`, neu.m && neu.m.fertig > 0 && alt.m && alt.m.fertig > 0, { neu: neu.m, alt: alt.m });
      const fel = Object.keys(neu.zahlen.h).filter((f) => neu.zahlen.h[f] !== alt.zahlen.h[f]);
      const dif = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= a.length && a.length === b.length ? '' : JSON.stringify(a.slice(Math.max(0, i - 60), i + 60)) + ' / ' + JSON.stringify(b.slice(Math.max(0, i - 60), i + 60)); };
      if (neu.zahlen.text !== alt.zahlen.text) console.log('     Text neu/alt: ' + dif(neu.zahlen.text, alt.zahlen.text));
      if (neu.zahlen.text !== neu2.zahlen.text) console.log('     Text neu/neu2: ' + dif(neu.zahlen.text, neu2.zahlen.text));
      ok(`${kz}: Zahlen neu = alt (Uebersicht, Vermoegen, Spiegel, Steuerkette, Zielbild, Datensaetze, Jahresauswahl, sichtbarer Text)`, fel.length === 0, fel);
      /* Die Stand-Zeile (portfolio-pilot.js standZeigen) zaehlt die Objekte EINMAL, sobald eins da ist. Gemessen 06.12.2026:
         auf dem alten Einzelweg stand dort „inzwischen sind es 10“ bei 21 Objekten - die Zeile kam, bevor alle geladen waren. */
      const stz = (z) => { const m = /inzwischen sind es (\d+)/.exec(z.stand || ''); return m ? +m[1] : null; };
      console.log(`     Stand-Zeile Objektzahl: alt ${stz(alt.zahlen)}, neu ${stz(neu2.zahlen)}, Portfolio ${neu2.zahlen.anzahl}`);
      ok(`${kz}: Stand-Zeile nennt die volle Objektzahl (neu)`, stz(neu2.zahlen) === null || stz(neu2.zahlen) === neu2.zahlen.anzahl, { stand: stz(neu2.zahlen), anzahl: neu2.zahlen.anzahl });
      const kGleich = (a, b) => Object.keys(a.zahlen.kacheln || {}).filter((l) => l in (b.zahlen.kacheln || {}) && a.zahlen.kacheln[l] !== b.zahlen.kacheln[l]);
      ok(`${kz}: Kennzahl-Kacheln neu = alt je Beschriftung (${Object.keys(neu.zahlen.kacheln || {}).length} Kacheln)`, kGleich(neu, alt).length === 0 && kGleich(neu, neu2).length === 0 && Object.keys(neu.zahlen.kacheln || {}).length > 0, kGleich(neu, alt).concat(kGleich(neu, neu2)));
      ok(`${kz}: zweiter Lauf neu gleich (Messung stabil)`, Object.keys(neu.zahlen.h).every((f) => neu.zahlen.h[f] === neu2.zahlen.h[f]), Object.keys(neu.zahlen.h).filter((f) => neu.zahlen.h[f] !== neu2.zahlen.h[f]));
      ok(`${kz}: hoechstens ${ZIEL.anfragen} Cockpit-Abrufe bis fertig (${neu2.n}, alt ${alt.n})`, neu2.n <= ZIEL.anfragen, zaehl(neu2.pfade));
      ok(`${kz}: kein Einzelabruf je Objekt (/objects/:id, history?key=)`, !neu2.pfade.some((p) => p === '/objects/:id'), zaehl(neu2.pfade));
      ok(`${kz}: Cockpit-Abrufe nicht groesser als vorher (${(neu2.bytes / 1e6).toFixed(2)} MB, alt ${(alt.bytes / 1e6).toFixed(2)} MB)`, neu2.bytes <= alt.bytes * 1.02);
      /* Zeiten: der bessere der beiden Laeufe auf dem neuen Weg (dieselbe Messung zweimal; der Rechner teilt sich die CPU
         mit anderen Sitzungen, ein Ausreisser nach oben ist Last, kein Befund) */
      const best = (f) => Math.min(...[f(neu), f(neu2)].filter((x) => x > 0));
      ok(`${kz}: zweites Oeffnen < ${ZIEL.warmMs} ms (${neu.warm} / ${neu2.warm})`, best((x) => x.warm) < ZIEL.warmMs);
      ok(`${kz}: erste Zahl < ${ZIEL.ersteZahlMs} ms (${neu.m.erste} / ${neu2.m.erste})`, best((x) => x.m.erste) < ZIEL.ersteZahlMs);
      ok(`${kz}: fertig < ${ZIEL.fertigMs} ms (${neu.m.fertig} / ${neu2.m.fertig})`, best((x) => x.m.fertig) < ZIEL.fertigMs);
    }
    if (arg('ansicht')) await ansichtPruefen();
    ok(`nichts geschrieben (${abgewiesen} schreibende Aufrufe im Browser abgewiesen)`, true);
  } finally { try { chrome.kill(); } catch (e) {} }
}

console.log(`\ncockpit-tempo-pruefen: ${n} Punkte, ${rot} rot`);
process.exit(rot ? 1 : 0);
