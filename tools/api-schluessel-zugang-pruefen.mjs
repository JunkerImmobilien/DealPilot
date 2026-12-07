#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * api-schluessel-zugang-pruefen.mjs — api-liste-1 · Freigabeliste der REST-API
 *
 * Prueft middleware/apiSchluessel.js API_ROUTEN mit den ECHTEN Dateien,
 * ohne Datenbank (Plan und Schluessel je Fall vorgegeben):
 *
 *   A1  Liste gegen Doku: jeder Endpunkt aus frontend/landing/api.html
 *       (Abschnitt 04, ohne den MCP-Teil) steht in der Liste, und jeder
 *       Listeneintrag steht in der Doku. Beides in beide Richtungen.
 *   A2  Liste gegen Code: jeder Doku-Endpunkt gibt es als echte Route
 *       (index.js-Mount + routes/*.js), und jede ECHTE Route, die nicht
 *       dokumentiert ist, faellt durch die Liste (kein Muster zu weit).
 *   A3  FLOW_ROUTEN ⊆ API_ROUTEN: ein Hub-Schluessel `crud flow` verliert
 *       ausserhalb der Testphase nichts, was er ueber flow durfte.
 *   A4  middleware/auth.js mit x-api-key: jeder Listeneintrag mit crud durch,
 *       mit read nur GET (alte Meldung „darf nur lesen“), jede interne
 *       Route mit crud 403 API_ROUTE_NICHT_FREIGEGEBEN, Schluessel ohne
 *       Scope (Altbestand) ebenso, `crud flow` auf interner Route 403,
 *       nur-flow unveraendert (FLOW_SCOPE).
 *   A5  Sitzung (JWT) erreicht die internen Routen weiter (unveraendert).
 *   A6  Gegenproben: Eintrag entfernt -> A1 rot · Muster zu weit -> A2 rot ·
 *       Doku-Zeile mehr -> A1 rot · Pruefung in auth.js entfernt -> A4 rot.
 *   A7  api-auf-anfrage-1 (Marcel 07.12.2026): API_AUF_ANFRAGE (nur Doku) -
 *       jede Route existiert im Code, keine steht in API_ROUTEN/Endpunkte,
 *       keine aus ausgeschlossenen Bereichen (AUSGESCHLOSSEN), je Gruppe 2-6,
 *       api.html Abschnitt 09 zeigt genau diese Liste, Kundentext ohne „–“/„;“,
 *       mit Schluessel weiter 403 plus Hinweis „auf Anfrage“; Gegenproben.
 *
 * Aufruf: node tools/api-schluessel-zugang-pruefen.mjs     RC 0 = alles gruen
 * ══════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import path from 'path';
import Module, { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(import.meta.url);

const DB = {
  query: async (sql) => {
    const s = String(sql);
    if (/FROM user_zusaetze/.test(s)) return LAGE.zusatz ? { rowCount: 1, rows: [LAGE.zusatz] } : { rowCount: 0, rows: [] };
    if (/FROM users WHERE id/.test(s)) return { rowCount: 1, rows: [{ id: 'u1', email: 'probe@example.invalid', name: 'Probe', role: 'user', is_active: true, email_verified_at: new Date(), created_at: new Date() }] };
    return { rowCount: 0, rows: [] };
  }
};
const LAGE = { plan: null, zusatz: null };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool') return DB;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
const _w = console.warn; console.warn = () => {};
const sub = require_(path.join(ROOT, 'backend/src/services/subscriptionService.js'));
sub.getEffectivePlan = async () => LAGE.plan;
const apiKeys = require_(path.join(ROOT, 'backend/src/services/apiKeyService.js'));
let SCHLUESSEL = null;
apiKeys.findValidByPlaintext = async () => SCHLUESSEL;
apiKeys.touchLastUsed = async () => {};
const liste = require_(path.join(ROOT, 'backend/src/middleware/apiSchluessel.js'));
const flow = require_(path.join(ROOT, 'backend/src/middleware/flow.js'));
const auth = require_(path.join(ROOT, 'backend/src/middleware/auth.js'));
const jwtUtil = require_(path.join(ROOT, 'backend/src/utils/jwt.js'));
console.warn = _w; console.warn = () => {};   /* „keinen Scope“-Hinweise der Altbestand-Faelle stumm */

let fehler = 0, n = 0;
function pruef(name, ok, ist) { n++; if (!ok) { fehler++; console.log('  \x1b[31mROT\x1b[0m ' + name + (ist !== undefined ? '  (ist: ' + JSON.stringify(ist).slice(0, 300) + ')' : '')); } }
const ID = '11111111-2222-3333-4444-555555555555';
const norm = (p) => ('/' + String(p).replace(/^\/+/, '').replace(/\/+$/, '')).replace(/:[A-Za-z_]+/g, ':id');
const konkret = (p) => '/api/v1' + norm(p).replace(/:id/g, ID).replace(/^\/$/, '');

/* ── Doku lesen: api.html Abschnitt 04 ───────────────────────────────── */
function dokuLesen(html) {
  const ab = html.indexOf('id="ap-ep"');
  const bis = html.indexOf('class="apsec"', ab + 10);
  const teil = html.slice(ab, bis > ab ? bis : undefined);
  const out = new Set();
  const rx = /<span class="mm [a-z]+">([A-Z]+)<\/span><span class="path">([^<]+)<\/span>/g;
  let m;
  while ((m = rx.exec(teil))) {
    const meth = m[1] === 'DEL' ? 'DELETE' : m[1];
    const p = m[2].split('?')[0].trim();
    if (/^\/(\.well-known|oauth2|mcp)\b/.test(p)) continue;
    out.add(meth + ' ' + norm(p));
  }
  return out;
}
const HTML = fs.readFileSync(path.join(ROOT, 'frontend/landing/api.html'), 'utf8');
const DOKU = dokuLesen(HTML);
const listeSchluessel = (l) => new Set(l.map(([m, , d]) => m + ' ' + norm(d)));

function a1(doku, l) {
  const ls = listeSchluessel(l);
  const fehltInListe = [...doku].filter((x) => !ls.has(x));
  const fehltInDoku = [...ls].filter((x) => !doku.has(x));
  return { fehltInListe, fehltInDoku };
}
function a1Ok(r) { return r.fehltInListe.length === 0 && r.fehltInDoku.length === 0; }

/* ── Echte Routen: index.js-Mounts + routes/*.js ─────────────────────── */
function routenLesen() {
  const idx = fs.readFileSync(path.join(ROOT, 'backend/src/index.js'), 'utf8');
  const vars = {};
  for (const m of idx.matchAll(/const (\w+) = require\('\.\/routes\/(\w+)'\)/g)) vars[m[1]] = m[2];
  const mounts = [];
  for (const zeile of idx.split('\n')) {
    const m = /app\.use\('(\/api\/v1[^']*)'\s*,(.*)\);/.exec(zeile);
    if (!m) continue;
    let datei = null;
    const r = /require\('\.\/routes\/(\w+)'\)/.exec(m[2]);
    if (r) datei = r[1];
    else {
      const teile = m[2].split(',').map((x) => x.trim());
      const letzte = teile[teile.length - 1].replace(/\).*$/, '');
      if (vars[letzte]) datei = vars[letzte];
    }
    if (datei) mounts.push([m[1], datei]);
  }
  const routen = [];
  for (const [mount, datei] of mounts) {
    const f = path.join(ROOT, 'backend/src/routes', datei + '.js');
    if (!fs.existsSync(f)) continue;
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\b(?:router|r|partner|kunde|bildRouter)\.(get|post|put|patch|delete)\(\s*'(\/[^']*)'/g)) {
      routen.push({ methode: m[1].toUpperCase(), pfad: norm(mount.replace(/^\/api\/v1/, '') + (m[2] === '/' ? '' : m[2])), datei });
    }
  }
  return { mounts, routen };
}
const { mounts, routen } = routenLesen();
pruef('A2 Routen eingelesen (Mounts > 60, Routen > 400)', mounts.length > 60 && routen.length > 400, { mounts: mounts.length, routen: routen.length });

function a2(l, doku) {
  const zuWeit = [], fehltImCode = [];
  const istIn = (m, url) => l.some(([mm, rx]) => (mm === m || (mm === 'GET' && m === 'HEAD')) && rx.test(url.split('?')[0]));
  const codeSet = new Set();
  for (const r of routen) {
    const k = r.methode + ' ' + r.pfad;
    codeSet.add(k);
    const erlaubt = istIn(r.methode, konkret(r.pfad));
    if (erlaubt && !doku.has(k)) zuWeit.push(k + ' (' + r.datei + ')');
  }
  for (const d of doku) if (!codeSet.has(d)) fehltImCode.push(d);
  return { zuWeit, fehltImCode };
}

/* A1 */
const r1 = a1(DOKU, liste.API_ROUTEN);
pruef('A1 Doku gelesen (mind. 30 Endpunkte)', DOKU.size >= 30, DOKU.size);
pruef('A1 jeder Doku-Endpunkt steht in der Liste', r1.fehltInListe.length === 0, r1.fehltInListe);
pruef('A1 jeder Listeneintrag steht in der Doku', r1.fehltInDoku.length === 0, r1.fehltInDoku);
for (const [m, rx, d] of liste.API_ROUTEN) pruef('A1 Muster passt auf seinen Doku-Pfad: ' + m + ' ' + d, rx.test(konkret(d)), konkret(d));

/* A2 */
const r2 = a2(liste.API_ROUTEN, DOKU);
pruef('A2 jeder Doku-Endpunkt ist eine echte Route', r2.fehltImCode.length === 0, r2.fehltImCode);
pruef('A2 kein Muster laesst eine undokumentierte Route durch', r2.zuWeit.length === 0, r2.zuWeit);

/* A3 */
const flowFehlt = flow.FLOW_ROUTEN.filter(([m, rx]) => {
  const beispiel = rx.source.replace(/\\\//g, '/').replace(/^\^/, '').replace(/\/\?\$$/, '')
    .replace(/\[0-9a-fA-F-\]\{36\}/g, ID).replace(/\((\w+)\|[^)]*\)/g, '$1');
  return !liste.istApiRoute(m, beispiel);
});
pruef('A3 FLOW_ROUTEN sind alle in der Freigabeliste', flowFehlt.length === 0, flowFehlt.map(([m, rx]) => m + ' ' + rx.source));
for (const t of ['frage', 'bestaetigen', 'verwerfen']) pruef('A3 Agent ' + t, liste.istApiRoute('POST', '/api/v1/agent/' + t));
for (const t of ['anfrage', 'freigeben', 'ablehnen']) pruef('A3 Kosten ' + t, liste.istApiRoute('POST', '/api/v1/kosten/' + t));

/* A4 · durch die echte Middleware */
const plan = (features, trial) => ({ plan_id: 'probe', plan_features: features, trial: !!trial, max_users: 1 });
async function lauf(kopf, method, url) {
  const req = { headers: kopf, method: method, originalUrl: url, url: url };
  let status = 200, body = null, weiter = false;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; }, set() { return this; } };
  await auth.authenticate(req, res, () => { weiter = true; });
  return { weiter, status: weiter ? 200 : status, body };
}
/* je Aufruf eine eigene Schluessel-ID, sonst greift die Ratenbremse (120/min je Schluessel) */
let _kz = 0;
const mitKey = (scopes) => { SCHLUESSEL = { id: 'k' + (++_kz), user_id: 'u1', scopes: scopes }; return { 'x-api-key': 'dpk_live_probe' }; };
LAGE.plan = plan({ api_access: true }); LAGE.zusatz = null;

const dokListe = liste.API_ROUTEN.map(([m, , d]) => [m, konkret(d)]);
let crudDurch = 0, readRichtig = 0;
for (const [m, u] of dokListe) {
  const r = await lauf(mitKey('crud'), m, u + (m === 'GET' ? '?limit=1' : ''));
  if (r.weiter) crudDurch++; else pruef('A4 crud ' + m + ' ' + u, false, r);
  const rr = await lauf(mitKey('read'), m, u);
  const soll = m === 'GET';
  if (rr.weiter === soll && (soll || /nur lesen/.test(rr.body && rr.body.error))) readRichtig++;
  else pruef('A4 read ' + m + ' ' + u, false, rr);
}
pruef('A4 crud: alle ' + dokListe.length + ' Listeneintraege durch', crudDurch === dokListe.length, crudDurch);
pruef('A4 read: GET durch, sonst „darf nur lesen“', readRichtig === dokListe.length, readRichtig);
pruef('A4 HEAD wie GET', (await lauf(mitKey('read'), 'HEAD', '/api/v1/objects')).weiter);

const intern = routen.filter((r) => !DOKU.has(r.methode + ' ' + r.pfad));
let internGesperrt = 0; const internOffen = [];
for (const r of intern) {
  const x = await lauf(mitKey('crud'), r.methode, konkret(r.pfad));
  if (!x.weiter && x.status === 403 && x.body && x.body.code === 'API_ROUTE_NICHT_FREIGEGEBEN') internGesperrt++;
  else internOffen.push(r.methode + ' ' + r.pfad + ' -> ' + x.status);
}
pruef('A4 crud: jede interne Route (' + intern.length + ') 403 API_ROUTE_NICHT_FREIGEGEBEN', internOffen.length === 0, internOffen.slice(0, 10));
const beispiele = [['POST', '/api/v1/ai/analyze'], ['GET', '/api/v1/admin/users'], ['PUT', '/api/v1/user-settings/lage_profil'],
  ['POST', '/api/v1/api-keys'], ['GET', '/api/v1/auth/me'], ['POST', '/api/v1/marktbericht/reports/generate'],
  ['DELETE', '/api/v1/dateien/ordner'], ['POST', '/api/v1/rechenkerne/html-pdf'], ['GET', '/api/v1/immometrica/searches'],
  ['GET', '/api/v1/objects/' + ID + '/irgendwas'], ['GET', '/api/v1/objects/keine-uuid']];
for (const [m, u] of beispiele) {
  const x = await lauf(mitKey('crud'), m, u);
  pruef('A4 crud ' + m + ' ' + u + ' -> 403', !x.weiter && x.status === 403 && x.body.code === 'API_ROUTE_NICHT_FREIGEGEBEN', x);
}
const meld = (await lauf(mitKey('crud'), 'POST', '/api/v1/ai/analyze')).body || {};
pruef('A4 Meldung nennt Doku, ohne „–“ und „;“', /dealpilot\.immo\/api\.html/.test(meld.error) && !/[–;]/.test(meld.error) && meld.doku === liste.DOKU, meld);
pruef('A4 Altbestand ohne Scope: Liste gilt', !(await lauf(mitKey(''), 'POST', '/api/v1/ai/analyze')).weiter && (await lauf(mitKey(''), 'GET', '/api/v1/objects')).weiter);
LAGE.zusatz = { aktiv: true, linien: ['investor'] }; LAGE.plan = plan({ api_access: true, makler_hub: true });
pruef('A4 crud flow ausserhalb der Testphase: /ai 403', !(await lauf(mitKey('crud flow'), 'POST', '/api/v1/ai/analyze')).weiter);
pruef('A4 crud flow ausserhalb der Testphase: portfolio-export durch', (await lauf(mitKey('crud flow'), 'GET', '/api/v1/objects/portfolio-export')).weiter);
const nf = await lauf(mitKey('flow'), 'GET', '/api/v1/objects/portfolio-export');
pruef('A4 nur flow unveraendert: portfolio-export FLOW_SCOPE', !nf.weiter && nf.body && nf.body.code === 'FLOW_SCOPE', nf);
pruef('A4 nur flow unveraendert: /berechnen durch', (await lauf(mitKey('flow'), 'POST', '/api/v1/objects/' + ID + '/berechnen')).weiter);
LAGE.zusatz = null; LAGE.plan = plan({ api_access: true }, true);
const tp = await lauf(mitKey('crud'), 'GET', '/api/v1/objects');
pruef('A4 Testphase sperrt weiter vor der Liste (alte Meldung)', !tp.weiter && tp.body && tp.body.trial === true, tp);
LAGE.plan = plan({ api_access: true });

/* A5 · Sitzung */
/* jsonwebtoken liegt lokal nicht vor (kein node_modules) - verify wird ersetzt; geprueft wird,
   dass der Sitzungsweg die Liste nicht kennt, nicht die Signatur. */
const tok = 'sitzung-probe';
const _verify = jwtUtil.verify;
jwtUtil.verify = (t) => { if (t !== tok) throw new Error('falsch'); return { userId: 'u1' }; };
let jwtOk = 0;
for (const r of intern.slice(0, 400)) { if ((await lauf({ authorization: 'Bearer ' + tok }, r.methode, konkret(r.pfad))).weiter) jwtOk++; }
pruef('A5 Sitzung (JWT) erreicht interne Routen wie bisher', jwtOk === Math.min(400, intern.length), jwtOk);
jwtUtil.verify = _verify;

/* A6 · Gegenproben */
const ohneEins = liste.API_ROUTEN.filter((e) => !(e[0] === 'GET' && e[2] === '/objects/voll'));
pruef('A6 Gegenprobe: Eintrag entfernt -> A1 rot', !a1Ok(a1(DOKU, ohneEins)));
const zuWeit = liste.API_ROUTEN.concat([['GET', /^\/api\/v1\/objects\/[^/]+\/?$/, '/objects/:id']]);
pruef('A6 Gegenprobe: Muster zu weit -> A2 rot', a2(zuWeit, DOKU).zuWeit.length > 0, a2(zuWeit, DOKU).zuWeit.slice(0, 3));
const dokuMehr = new Set(DOKU); dokuMehr.add('GET /objects/:id/geheim');
pruef('A6 Gegenprobe: Doku-Zeile ohne Listeneintrag -> A1 rot', !a1Ok(a1(dokuMehr, liste.API_ROUTEN)));
const echt = liste.istApiRoute;
liste.istApiRoute = () => true;
const ohnePruefung = await lauf(mitKey('crud'), 'POST', '/api/v1/ai/analyze');
liste.istApiRoute = echt;
pruef('A6 Gegenprobe: Pruefung in auth.js wirkt (ohne sie -> durch)', ohnePruefung.weiter === true, ohnePruefung);

/* A7 · api-auf-anfrage-1: Abschnitt „Auf Anfrage“ (API_AUF_ANFRAGE, nur Doku) */
const CODE = new Set(routen.map((r) => r.methode + ' ' + r.pfad));
function anfrageHtmlLesen(html) {
  const ab = html.indexOf('id="ap-anfrage"');
  if (ab < 0) return null;
  let bis = html.indexOf('class="apsec"', ab + 10);
  if (bis < 0) bis = html.indexOf('</main>', ab);
  const teil = html.slice(ab, bis > ab ? bis : undefined);
  const routenSet = new Set(), gruppen = [];
  for (const g of teil.matchAll(/<div class="grp aa-grp" data-gruppe="([a-z]+)"><h3>([^<]+)/g)) gruppen.push(g[1] + '|' + g[2].trim());
  for (const m of teil.matchAll(/<span class="mm [a-z]+">([A-Z]+)<\/span><span class="path">([^<]+)<\/span>/g)) {
    routenSet.add((m[1] === 'DEL' ? 'DELETE' : m[1]) + ' ' + norm(m[2].replace(/&amp;/g, '&')));
  }
  const text = teil.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&ndash;|&#8211;/g, '–').replace(/&mdash;/g, '—');
  return { teil, routenSet, gruppen, text };
}
function a7(gruppenListe, html) {
  const r = { fehltImCode: [], freigegeben: [], ausgeschlossen: [], doppelt: [], anzahl: [], htmlFehlt: [], htmlMehr: [], gruppenUngleich: false, zeichen: [] };
  const alle = new Set();
  for (const g of gruppenListe) {
    if (g.routen.length < 2 || g.routen.length > 6) r.anzahl.push(g.id + ':' + g.routen.length);
    for (const t of [g.titel, g.text]) if (/[–;]/.test(t)) r.zeichen.push(g.id + ': ' + t);
    for (const [m, p, d] of g.routen) {
      const k = m + ' ' + norm(p);
      if (alle.has(k)) r.doppelt.push(k); alle.add(k);
      if (!CODE.has(k)) r.fehltImCode.push(k);
      if (liste.istApiRoute(m, konkret(p)) || DOKU.has(k)) r.freigegeben.push(k);
      if (liste.AUSGESCHLOSSEN.test(norm(p))) r.ausgeschlossen.push(k);
      if (/[–;]/.test(d || '')) r.zeichen.push(k + ': ' + d);
    }
  }
  const h = anfrageHtmlLesen(html);
  if (!h) { r.htmlFehlt.push('Abschnitt id="ap-anfrage" fehlt'); return r; }
  for (const k of alle) if (!h.routenSet.has(k)) r.htmlFehlt.push(k);
  for (const k of h.routenSet) if (!alle.has(k)) r.htmlMehr.push(k);
  r.gruppenUngleich = h.gruppen.join(',') !== gruppenListe.map((g) => g.id + '|' + g.titel).join(',');
  if (/[–;]/.test(h.text)) r.zeichen.push('api.html Abschnitt 09: ' + (h.text.match(/.{0,40}[–;].{0,40}/) || [''])[0].replace(/\s+/g, ' '));
  return r;
}
const a7Ok = (r) => !r.fehltImCode.length && !r.freigegeben.length && !r.ausgeschlossen.length && !r.doppelt.length
  && !r.anzahl.length && !r.htmlFehlt.length && !r.htmlMehr.length && !r.gruppenUngleich && !r.zeichen.length;
const GR = liste.API_AUF_ANFRAGE;
const r7 = a7(GR, HTML);
const zahlAA = GR.reduce((s, g) => s + g.routen.length, 0);
pruef('A7 Liste gelesen (mind. 6 Gruppen, mind. 20 Routen)', GR.length >= 6 && zahlAA >= 20, { gruppen: GR.length, routen: zahlAA });
pruef('A7 jede Gruppe 2 bis 6 Endpunkte', r7.anzahl.length === 0, r7.anzahl);
pruef('A7 kein Endpunkt doppelt', r7.doppelt.length === 0, r7.doppelt);
pruef('A7 jede Route existiert im Code', r7.fehltImCode.length === 0, r7.fehltImCode);
pruef('A7 keine Route steht in API_ROUTEN oder unter Endpunkte', r7.freigegeben.length === 0, r7.freigegeben);
pruef('A7 keine Route aus ausgeschlossenen Bereichen', r7.ausgeschlossen.length === 0, r7.ausgeschlossen);
pruef('A7 api.html zeigt jede Route der Liste', r7.htmlFehlt.length === 0, r7.htmlFehlt);
pruef('A7 api.html zeigt keine Route ausserhalb der Liste', r7.htmlMehr.length === 0, r7.htmlMehr);
pruef('A7 Gruppen in api.html gleich (Kennung, Titel, Reihenfolge)', !r7.gruppenUngleich, anfrageHtmlLesen(HTML) && anfrageHtmlLesen(HTML).gruppen);
pruef('A7 Kundentext ohne „–“ und „;“', r7.zeichen.length === 0, r7.zeichen);
const hA = anfrageHtmlLesen(HTML) || { teil: '' , text: '' };
pruef('A7 Abschnitt nennt Kontakt info@dealpilot.immo', /mailto:info@dealpilot\.immo/.test(hA.teil));
pruef('A7 Abschnitt sagt „auf Anfrage für deinen Schlüssel frei“', /auf Anfrage für deinen Schlüssel frei/.test(hA.text));
pruef('A7 Sprungnavigation fuehrt auf #ap-anfrage', /<a href="#ap-anfrage"/.test(HTML));
/* durch die echte Middleware: weiter 403, mit Hinweis „auf Anfrage“ */
LAGE.plan = plan({ api_access: true }); LAGE.zusatz = null;
let aaGesperrt = 0; const aaOffen = [];
for (const g of GR) for (const [m, p] of g.routen) {
  const x = await lauf(mitKey('crud'), m, konkret(p));
  const b = x.body || {};
  if (!x.weiter && x.status === 403 && b.code === 'API_ROUTE_NICHT_FREIGEGEBEN' && b.auf_anfrage === true
    && /auf Anfrage/.test(b.error) && /info@dealpilot\.immo/.test(b.error) && !/[–;]/.test(b.error)) aaGesperrt++;
  else aaOffen.push(m + ' ' + p + ' -> ' + x.status + ' ' + JSON.stringify(b).slice(0, 120));
}
pruef('A7 jede Route „auf Anfrage“ bleibt mit Schluessel 403, Meldung mit Hinweis und Kontakt (' + zahlAA + ')', aaOffen.length === 0, aaOffen.slice(0, 5));
const nichtAA = await lauf(mitKey('crud'), 'GET', '/api/v1/admin/users');
pruef('A7 andere interne Route: kein Hinweis „auf Anfrage“', nichtAA.body && nichtAA.body.auf_anfrage === false && !/auf Anfrage/.test(nichtAA.body.error), nichtAA.body);
pruef('A7 istAufAnfrage trifft keinen Endpunkt der Freigabeliste', liste.API_ROUTEN.every(([m, , d]) => !liste.istAufAnfrage(m, konkret(d))));
/* Gegenproben */
const mit = (extra) => GR.map((g, i) => (i === 0 ? Object.assign({}, g, { routen: g.routen.slice(0, 5).concat([extra]) }) : g));
pruef('A7 Gegenprobe: erfundene Route -> rot', !a7Ok(a7(mit(['GET', '/tax-records/gibt-es-nicht', 'x']), HTML)) && a7(mit(['GET', '/tax-records/gibt-es-nicht', 'x']), HTML).fehltImCode.length === 1);
pruef('A7 Gegenprobe: freigegebene Route -> rot', a7(mit(['GET', '/objects', 'x']), HTML).freigegeben.length === 1);
pruef('A7 Gegenprobe: Admin-Route -> rot', a7(mit(['GET', '/admin/users', 'x']), HTML).ausgeschlossen.length === 1);
pruef('A7 Gegenprobe: Zugangsdaten -> rot', a7(mit(['GET', '/immometrica/credentials', 'x']), HTML).ausgeschlossen.length === 1);
pruef('A7 Gegenprobe: Liste ohne Eintrag -> HTML mehr -> rot', a7(GR.map((g, i) => (i === 0 ? Object.assign({}, g, { routen: g.routen.slice(1) }) : g)), HTML).htmlMehr.length === 1);
const htmlOhne = HTML.replace(/<div class="ep"><span class="mm get">GET<\/span><span class="path">\/erinnerungen<\/span>/, '<div class="ep">');
pruef('A7 Gegenprobe: Zeile in api.html fehlt -> rot', a7(GR, htmlOhne).htmlFehlt.length === 1);
pruef('A7 Gegenprobe: Semikolon im Text -> rot', a7(GR.map((g, i) => (i === 0 ? Object.assign({}, g, { text: g.text + '; x' }) : g)), HTML).zeichen.length === 1);

const z = liste.zahlenJeBereich();
console.log('Freigabeliste: ' + z.gesamt + ' Eintraege · read ' + z.read + ' · write ' + z.write + ' · crud ' + z.crud
  + ' · Doku ' + DOKU.size + ' · echte Routen ' + routen.length + ' (davon intern ' + intern.length + ')');
console.log('api-schluessel-zugang-pruefen: ' + (n - fehler) + ' von ' + n + ' gruen');
console.log(fehler ? '\x1b[31mRC=1\x1b[0m' : '\x1b[32mRC=0\x1b[0m');
process.exit(fehler ? 1 : 0);
