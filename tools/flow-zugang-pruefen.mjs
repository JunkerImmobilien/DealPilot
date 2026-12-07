#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * flow-zugang-pruefen.mjs — v3289 · Flow Investor, Punkt 7
 *
 * Prueft den Zugang fuer DealPilot Flow mit den ECHTEN Dateien, ohne
 * Datenbank (Abfragen und Plan werden je Fall vorgegeben):
 *
 *   Z1  zusatzService.flowLinien: makler_hub -> makler, Plan-Merkmal
 *       flow_linien, Zusatz 'flow' (nur aktiv), Vereinigung, Reihenfolge.
 *   Z2  maklerHubService.apiKeyScope: makler 'crud' (wie bisher),
 *       investor/privat 'flow', beides 'crud flow', ohne Linie kein Schluessel.
 *   Z3  middleware/flow.js: FLOW_ROUTEN lassen nur die Flow-Wege durch.
 *   Z4  middleware/auth.js mit x-api-key, je Fall Plan/Testphase/Linien:
 *       crud in der Testphase 403 (wie bisher) · flow in der Testphase mit
 *       Linie investor auf /berechnen durch · flow auf /ai 403 · flow ohne
 *       Linie 403 · crud flow ausserhalb der Testphase voller Zugriff ·
 *       crud flow in der Testphase nur Flow-Routen.
 *   Z5  requireFlowLinie('investor'): ohne Linie 403 FLOW_LINIE_FEHLT.
 *   Z6  maklerHubService.bereichNachziehen (GET /hub/konto, v3290): Bereich folgt den Linien ohne
 *       Neuverbinden - aendern, gleich lassen, neuer Schluessel nur ohne aktiven, ohne Linie nichts.
 *
 * Aufruf: node tools/flow-zugang-pruefen.mjs     RC 0 = alles gruen
 * ══════════════════════════════════════════════════════════════════════ */
import path from 'path';
import Module, { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(import.meta.url);

/* Gegenwart je Fall: Plan, Zusatz-Zeile, Nutzer */
const LAGE = { plan: null, zusatz: null, key: null, scopeUpdates: 0, verbKey: null };
const DB = {
  query: async (sql, p) => {
    const s = String(sql);
    if (/FROM user_zusaetze/.test(s)) return LAGE.zusatz ? { rowCount: 1, rows: [LAGE.zusatz] } : { rowCount: 0, rows: [] };
    if (/FROM users WHERE id/.test(s)) return { rowCount: 1, rows: [{ id: 'u1', email: 'probe@example.invalid', name: 'Probe', role: 'user', is_active: true, email_verified_at: new Date(), created_at: new Date() }] };
    if (/UPDATE api_keys SET last_used_at/.test(s)) return { rowCount: 1, rows: [] };
    if (s.indexOf('SELECT scopes FROM api_keys WHERE id=') >= 0) return LAGE.key ? { rowCount: 1, rows: [{ scopes: LAGE.key.scopes }] } : { rowCount: 0, rows: [] };
    if (s.indexOf('UPDATE api_keys SET scopes=') >= 0) { LAGE.key.scopes = p[0]; LAGE.scopeUpdates++; return { rowCount: 1, rows: [] }; }
    if (s.indexOf('UPDATE hub_verbindungen SET api_key_id=') >= 0) { LAGE.verbKey = p[0]; return { rowCount: 1, rows: [] }; }
    return { rowCount: 0, rows: [] };
  }
};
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
const zusatz = require_(path.join(ROOT, 'backend/src/services/zusatzService.js'));
const hub = require_(path.join(ROOT, 'backend/src/services/maklerHubService.js'));
const flow = require_(path.join(ROOT, 'backend/src/middleware/flow.js'));
const auth = require_(path.join(ROOT, 'backend/src/middleware/auth.js'));
console.warn = _w;

let fehler = 0, n = 0;
function pruef(name, ok, ist) { n++; if (!ok) { fehler++; console.log('  \x1b[31mROT\x1b[0m ' + name + (ist !== undefined ? '  (ist: ' + JSON.stringify(ist) + ')' : '')); } }
const plan = (features, trial) => ({ plan_id: 'probe', plan_features: features, trial: !!trial, max_users: 1 });

/* Z1 */
const faelleZ1 = [
  [plan({ makler_hub: true }), null, ['makler']],
  [plan({}), null, []],
  [plan({ flow_linien: ['investor', 'unsinn', 'privat'] }), null, ['privat', 'investor']],
  [plan({ makler_hub: true }), { aktiv: true, linien: ['investor'] }, ['makler', 'investor']],
  [plan({}), { aktiv: false, linien: ['investor'] }, []],
  [plan({}), { aktiv: true, linien: '["privat","investor"]' }, ['privat', 'investor']]
];
for (const [p, z, soll] of faelleZ1) {
  LAGE.plan = p; LAGE.zusatz = z;
  const ist = await zusatz.flowLinien('u1');
  pruef('Z1 ' + JSON.stringify(p.plan_features) + ' + ' + JSON.stringify(z), JSON.stringify(ist) === JSON.stringify(soll), ist);
}

/* Z2 */
[[['makler'], 'crud'], [['investor'], 'flow'], [['privat'], 'flow'], [['makler', 'investor'], 'crud flow'], [[], null]]
  .forEach(([l, soll]) => pruef('Z2 ' + l.join('+'), hub.apiKeyScope(l) === soll, hub.apiKeyScope(l)));

/* Z3 */
const ID = '11111111-2222-3333-4444-555555555555';
[['POST', '/api/v1/objects/' + ID + '/berechnen', true], ['GET', '/api/v1/objects/felder?suche=zins', true],
 ['GET', '/api/v1/objects', true], ['POST', '/api/v1/objects', true], ['PUT', '/api/v1/objects/' + ID, true],
 ['DELETE', '/api/v1/objects/' + ID, false], ['POST', '/api/v1/dateien', true], ['DELETE', '/api/v1/dateien/' + ID, false],
 ['POST', '/api/v1/ai/analyze', false], ['GET', '/api/v1/immometrica/suchen', false], ['PUT', '/api/v1/user-settings/lage_profil', false],
 ['GET', '/api/v1/objects/portfolio-export', false]]
  .forEach(([m, u, soll]) => pruef('Z3 ' + m + ' ' + u, flow.istFlowRoute(m, u) === soll, flow.istFlowRoute(m, u)));

/* Z4 */
async function lauf(scopes, method, url) {
  SCHLUESSEL = { id: 'k1', user_id: 'u1', scopes: scopes };
  const req = { headers: { 'x-api-key': 'dpk_live_probe' }, method: method, originalUrl: url, url: url };
  let status = 200, body = null, weiter = false;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; }, set() { return this; } };
  await auth.authenticate(req, res, () => { weiter = true; });
  return { weiter, status: weiter ? 200 : status, body, req };
}
const B = '/api/v1/objects/' + ID + '/berechnen';
const z4 = [
  ['crud in der Testphase', plan({ api_access: true, makler_hub: true }, true), null, 'crud', 'GET', '/api/v1/objects', false],
  ['flow, Testphase, Linie investor, /berechnen', plan({ api_access: true }, true), { aktiv: true, linien: ['investor'] }, 'flow', 'POST', B, true],
  ['flow, ohne api_access, Linie investor, /berechnen', plan({}), { aktiv: true, linien: ['investor'] }, 'flow', 'POST', B, true],
  ['flow auf /ai/analyze', plan({ api_access: true }), { aktiv: true, linien: ['investor'] }, 'flow', 'POST', '/api/v1/ai/analyze', false],
  ['flow ohne Linie', plan({ api_access: true }), null, 'flow', 'POST', B, false],
  ['flow mit nur makler', plan({ api_access: true, makler_hub: true }), null, 'flow', 'POST', B, false],
  /* api-liste-1 (07.12.2026): hier stand „/ai durch“ - seit der Freigabeliste (middleware/apiSchluessel.js)
     erreicht auch ein voller Schluessel nur die Endpunkte aus api.html. /ai ist app-intern. */
  ['crud flow ausserhalb der Testphase, /ai', plan({ api_access: true, makler_hub: true }), { aktiv: true, linien: ['investor'] }, 'crud flow', 'POST', '/api/v1/ai/analyze', false],
  ['crud flow ausserhalb der Testphase, portfolio-export', plan({ api_access: true, makler_hub: true }), { aktiv: true, linien: ['investor'] }, 'crud flow', 'GET', '/api/v1/objects/portfolio-export', true],
  ['crud flow in der Testphase, /ai', plan({ api_access: true, makler_hub: true }, true), { aktiv: true, linien: ['investor'] }, 'crud flow', 'POST', '/api/v1/ai/analyze', false],
  ['crud flow in der Testphase, /berechnen', plan({ api_access: true, makler_hub: true }, true), { aktiv: true, linien: ['investor'] }, 'crud flow', 'POST', B, true],
  ['read (Altbestand) bleibt nur lesend', plan({ api_access: true }), null, 'read', 'POST', '/api/v1/objects', false]
];
for (const [name, p, z, sc, m, u, soll] of z4) {
  LAGE.plan = p; LAGE.zusatz = z;
  const r = await lauf(sc, m, u);
  pruef('Z4 ' + name, r.weiter === soll, { status: r.status, error: r.body && r.body.error });
}

/* Z5 */
async function linie(z, p) {
  LAGE.plan = p; LAGE.zusatz = z;
  let status = 200, body = null, weiter = false;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  await flow.requireFlowLinie('investor')({ user: { id: 'u1' } }, res, () => { weiter = true; });
  return { weiter, status, body };
}
let r5 = await linie(null, plan({ makler_hub: true }));
pruef('Z5 ohne Linie investor -> 403', !r5.weiter && r5.status === 403 && r5.body.code === 'FLOW_LINIE_FEHLT', r5);
r5 = await linie({ aktiv: true, linien: ['investor'] }, plan({}));
pruef('Z5 mit Linie investor -> weiter', r5.weiter, r5);
r5 = await linie(null, plan({ flow_linien: ['investor'] }));
pruef('Z5 Plan-Merkmal flow_linien -> weiter', r5.weiter, r5);

/* Z6 · Bereich nachziehen */
apiKeys.createForUser = async (uid, o) => ({ id: 'k-neu', plain: 'dpk_live_neu', scopes: o && o.scopes });
const verb = { id: 7, user_id: 'u1', api_key_id: 'k1' };
LAGE.key = { scopes: 'crud' }; LAGE.scopeUpdates = 0;
let r6 = await hub.bereichNachziehen(verb, ['makler', 'investor'], null);
pruef('Z6 crud -> crud flow, kein neuer Schluessel', r6.bereich === 'crud flow' && !r6.api_key && LAGE.key.scopes === 'crud flow' && LAGE.scopeUpdates === 1, { r6, key: LAGE.key });
r6 = await hub.bereichNachziehen(verb, ['makler', 'investor'], null);
pruef('Z6 gleicher Bereich: kein Update', r6.bereich === 'crud flow' && LAGE.scopeUpdates === 1, LAGE.scopeUpdates);
r6 = await hub.bereichNachziehen(verb, ['investor'], null);
pruef('Z6 makler entfaellt: crud flow -> flow', LAGE.key.scopes === 'flow' && LAGE.scopeUpdates === 2, LAGE.key);
LAGE.key = null; LAGE.verbKey = null;
r6 = await hub.bereichNachziehen({ id: 8, user_id: 'u1', api_key_id: null }, ['privat'], null);
pruef('Z6 ohne Schluessel: neuer mit Bereich flow, einmal im Klartext', r6.bereich === 'flow' && r6.api_key === 'dpk_live_neu' && LAGE.verbKey === 'k-neu', r6);
LAGE.verbKey = null;
r6 = await hub.bereichNachziehen({ id: 9, user_id: 'u1', api_key_id: null }, [], null);
pruef('Z6 ohne Linie: nichts', r6.bereich === null && !r6.api_key && LAGE.verbKey === null, r6);
pruef('Z3 POST /objects/:id/offerte ist Flow-Route', flow.istFlowRoute('POST', '/api/v1/objects/' + ID + '/offerte'));
pruef('Z3 POST /kosten/anfrage und Marktbericht mit Token sind Flow-Routen', flow.istFlowRoute('POST', '/api/v1/kosten/anfrage') && flow.istFlowRoute('POST', '/api/v1/marktbericht/reports/from-dealpilot') && !flow.istFlowRoute('POST', '/api/v1/marktbericht/reports/generate'));
pruef('Z3 POST /agent/frage und /agent/bestaetigen sind Flow-Routen', flow.istFlowRoute('POST', '/api/v1/agent/frage') && flow.istFlowRoute('POST', '/api/v1/agent/bestaetigen') && !flow.istFlowRoute('POST', '/api/v1/ai/copilot'));
pruef('Z3 GET /immometrica/ereignisse ist Flow-Route, die Suchen nicht', flow.istFlowRoute('GET', '/api/v1/immometrica/ereignisse?seit=1') && !flow.istFlowRoute('GET', '/api/v1/immometrica/searches'));
pruef('Z3 GET/PUT /flow/profil ist Flow-Route', flow.istFlowRoute('GET', '/api/v1/flow/profil') && flow.istFlowRoute('PUT', '/api/v1/flow/profil'));

console.log('flow-zugang-pruefen: ' + (n - fehler) + ' von ' + n + ' gruen');
console.log(fehler ? '\x1b[31mRC=1\x1b[0m' : '\x1b[32mRC=0\x1b[0m');
process.exit(fehler ? 1 : 0);
