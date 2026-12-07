'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * routes/mcpServer.js — v5860 · DealPilot für Claude (Remote-MCP-Server)
 *
 * Marcel 03.12.2026: „einen MCP-Server … direkt auf Aktionen und Fragen von Claude zugreifen … Objekte anlegen und
 * Schnellbewertungen … mit allem, was geht: auch PDF“. Eingerichtet in claude.ai › Einstellungen › Connectors ›
 * „Eigenen Connector hinzufügen“ mit der Adresse https://app.dealpilot.immo/mcp (Staging: app.staging.…).
 *
 * Montiert in index.js VOR cors() und VOR dem allgemeinen Limiter: claude.ai ruft vom eigenen Server (eine IP für
 * viele Nutzer), ein Limit je IP würde fremde Nutzer gegeneinander zählen. Hier zählt der Zugang (120/min).
 *
 *   GET  /.well-known/oauth-protected-resource[/mcp]     RFC 9728
 *   GET  /.well-known/oauth-authorization-server[/mcp]   RFC 8414
 *   POST /oauth2/register   RFC 7591 (öffentliche Clients)
 *   GET  /oauth2/authorize  -> Zustimmung in der App: /mcp-verbinden.html (frontend/), Antwort über /api/v1/mcp-zugaenge
 *   POST /oauth2/token      authorization_code (PKCE S256) | refresh_token (rotierend)
 *   POST /oauth2/revoke
 *   POST /mcp               JSON-RPC 2.0, Streamable HTTP ohne Sitzung (Antwort als JSON)
 *   GET  /mcp/datei/:token  kurzlebige Downloads (nur PDFs aus pdf_erstellen; Ablage-Dateien seit v5900 nicht), 15 Minuten
 *
 * v5900 · Hub-Werkzeuge (hub_…, services/mcpHub.js), Rechte je Plan-Merkmal (services/mcpRechte.js), Pseudonymisierung
 * mit Rücktausch (services/mcpSchwaerzen.js), Logo und Kontakt in initialize (services/mcpRpc.js).
 *
 * Vorschau-Funktion 'mcp' (services/vorschau-funktionen.json): jeder Aufruf von /mcp fragt vorschau.darf(…, 'mcp').
 *
 * chatgpt-1 · Marcel 06.12.2026: derselbe Server auch als ChatGPT-Connector (Plugins › „Add custom MCP server“, Developer Mode).
 * Keine zweite Werkzeugschicht. ChatGPT registriert sich per DCR (Rückleitung chatgpt.com/connector/oauth/{callback_id}), schickt
 * PKCE S256 und resource bei authorize UND token; Ansichten im MCP-Apps-Format (text/html;profile=mcp-app) zeigt ChatGPT ebenfalls.
 * Doku: Dateien/MCP/ANLEITUNG-CHATGPT.md, Bericht: Dateien/MCP/BERICHT-CHATGPT.md.
 * ═══════════════════════════════════════════════════════════════════════════ */
const express = require('express');
const rateLimit = require('express-rate-limit');
const zugang = require('../services/mcpZugang');
const werkzeuge = require('../services/mcpWerkzeuge');
const vorschau = require('../services/vorschau');
const rpc = require('../services/mcpRpc');
const bearbeiten = rpc.bearbeiten, fehler = rpc.fehler;

const router = express.Router();

router.use(['/mcp', '/oauth2', '/.well-known'], function (req, res, next) {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id');
  res.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.set('Access-Control-Expose-Headers', 'www-authenticate, mcp-session-id');
  res.set('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
/* v6080 · akquise_expose nimmt eine Datei als Base64 bis 20 MB: /mcp mit Bearer-Kopf bis 30 MB, ohne Anmeldung bleibt es bei 1 MB
   (geprüft wird der Zugang danach wie bisher). */
const JSON_KLEIN = express.json({ limit: '1mb' }), JSON_GROSS = express.json({ limit: '30mb' });
router.use('/mcp', function (req, res, next) { return (/^Bearer\s+\S{20,}/i.test(String(req.get('authorization') || '')) ? JSON_GROSS : JSON_KLEIN)(req, res, next); });
router.use('/oauth2', JSON_KLEIN);
router.use(['/mcp', '/oauth2'], express.urlencoded({ extended: false, limit: '64kb' }));

function basis(req) {
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const lokal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return (lokal ? req.protocol : 'https') + '://' + host;
}
function ipSchluessel(req) { const ip = String(req.ip || ''); return ip.indexOf(':') >= 0 ? ip.split(':').slice(0, 4).join(':') : ip; }

/* ── Entdeckung ───────────────────────────────────────────────────────── */
/* v5900 · Rechtstexte und Doku der Landing (öffentlich, eine Adresse für Prod und Staging). Bis v5890 zeigte
   resource_documentation auf /fuer-entwickler.html - die Seite gibt es nicht. */
const LANDING = 'https://dealpilot.immo';
const DOKU = LANDING + '/api.html', DATENSCHUTZ = LANDING + '/datenschutz.html', AGB = LANDING + '/agb.html';
function ressource(req, res) {
  const b = basis(req);
  res.json({ resource: b + '/mcp', authorization_servers: [b], scopes_supported: [zugang.SCOPE],
    bearer_methods_supported: ['header'], resource_name: 'DealPilot', resource_documentation: DOKU,
    resource_policy_uri: DATENSCHUTZ, resource_tos_uri: AGB });
}
function autorisierungsServer(req, res) {
  const b = basis(req);
  res.json({ issuer: b, authorization_endpoint: b + '/oauth2/authorize', token_endpoint: b + '/oauth2/token',
    registration_endpoint: b + '/oauth2/register', revocation_endpoint: b + '/oauth2/revoke',
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none', 'client_secret_basic', 'client_secret_post'],
    revocation_endpoint_auth_methods_supported: ['none'], scopes_supported: [zugang.SCOPE],
    service_documentation: DOKU, op_policy_uri: DATENSCHUTZ, op_tos_uri: AGB });
}
router.get('/.well-known/oauth-protected-resource', ressource);
router.get('/.well-known/oauth-protected-resource/mcp', ressource);
router.get('/.well-known/oauth-authorization-server', autorisierungsServer);
router.get('/.well-known/oauth-authorization-server/mcp', autorisierungsServer);
router.get('/.well-known/openid-configuration', autorisierungsServer);

/* ── OAuth ────────────────────────────────────────────────────────────── */
const registrierBremse = rateLimit({ windowMs: 60 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => 'mcpreg:' + ipSchluessel(req), validate: { ip: false } });
router.post('/oauth2/register', registrierBremse, async function (req, res) {
  try {
    const r = await zugang.clientRegistrieren(req.body || {});
    if (!r.ok) return res.status(400).json({ error: r.fehler, error_description: r.text });
    res.status(201).json(r.client);
  } catch (e) { res.status(500).json({ error: 'server_error' }); }
});

function seiteFehler(res, text) {
  res.status(400).type('html').send('<!doctype html><meta charset="utf-8"><title>DealPilot</title>'
    + '<body style="font-family:Inter,Arial,sans-serif;background:#050505;color:#FDFCFA;padding:40px">'
    + '<h2 style="color:#C9A84C;display:flex;align-items:center;gap:10px"><img src="/assets/dp-pwa-192.png" alt="" width="36" height="36" style="border-radius:8px">DealPilot</h2><p>'
    + String(text).replace(/[<>&]/g, '') + '</p><p style="color:#a7a195;font-size:13px">Fragen: info@dealpilot.immo</p></body>');
}
router.get('/oauth2/authorize', async function (req, res) {
  try {
    const q = req.query || {};
    const c = await zugang.client(q.client_id);
    if (!c) return seiteFehler(res, 'Unbekannter Client. Bitte den Connector in Claude bzw. ChatGPT neu hinzufügen.');
    const uris = Array.isArray(c.redirect_uris) ? c.redirect_uris : [];
    const ziel = String(q.redirect_uri || (uris.length === 1 ? uris[0] : ''));
    if (!ziel || uris.indexOf(ziel) < 0) return seiteFehler(res, 'Die Rückleitungsadresse ist für diesen Client nicht registriert.');
    const zurueck = (fehler, text) => {
      const u = new URL(ziel); u.searchParams.set('error', fehler); if (text) u.searchParams.set('error_description', text);
      if (q.state) u.searchParams.set('state', String(q.state)); return res.redirect(302, u.toString());
    };
    if (q.response_type !== 'code') return zurueck('unsupported_response_type');
    /* v6010 · der vertrauliche Alexa-Client (mcpZugang.alexaEinstellungen) darf ohne PKCE kommen; schickt er es, gilt es */
    const pkcePflicht = !c.vertraulich || !!q.code_challenge;
    if (pkcePflicht && (!q.code_challenge || q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(String(q.code_challenge)))) {
      return zurueck('invalid_request', 'PKCE mit S256 ist Pflicht.');
    }
    const b = basis(req);
    if (q.resource && String(q.resource).indexOf(b) !== 0) return zurueck('invalid_target', 'resource gehört nicht zu diesem Server.');
    const id = await zugang.anfrageAnlegen({ client_id: c.client_id, redirect_uri: ziel, code_challenge: String(q.code_challenge || ''),
      state: q.state ? String(q.state).slice(0, 500) : null, scope: q.scope ? String(q.scope).slice(0, 200) : null,
      resource: q.resource ? String(q.resource).slice(0, 300) : null });
    res.redirect(302, b + '/mcp-verbinden.html#a=' + encodeURIComponent(id));
  } catch (e) { seiteFehler(res, 'Die Anmeldung ließ sich nicht starten.'); }
});

const tokenBremse = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => 'mcptok:' + ipSchluessel(req), validate: { ip: false } });
router.post('/oauth2/token', tokenBremse, async function (req, res) {
  try {
    const b = Object.assign({}, req.body || {});
    /* v6010 · Client-Anmeldung (nur der Alexa-Client hat ein Geheimnis): falsch = 401, sonst merkt sich der Aufruf, ob sie stimmte */
    const anm = zugang.alexaAnmeldung(req.headers.authorization, b);
    if (anm === 'falsch') { res.set('WWW-Authenticate', 'Basic realm="dealpilot"'); return res.status(401).json({ error: 'invalid_client' }); }
    b._vertraulich = anm === 'ok';
    delete b.client_secret;
    /* chatgpt-1 · ChatGPT schickt resource auch an den Token-Endpunkt (RFC 8707): fremde Ressource abweisen */
    if (b.resource && String(b.resource).indexOf(basis(req)) !== 0) return res.status(400).json({ error: 'invalid_target', error_description: 'resource gehört nicht zu diesem Server.' });
    let r;
    if (b.grant_type === 'authorization_code') r = await zugang.codeEinloesen(b);
    else if (b.grant_type === 'refresh_token') r = await zugang.erneuern(b);
    else return res.status(400).json({ error: 'unsupported_grant_type' });
    if (!r.ok) return res.status(r.fehler === 'invalid_client' ? 401 : 400).json({ error: r.fehler, error_description: r.text });
    delete r.ok;
    res.set('Pragma', 'no-cache');
    res.json(r);
  } catch (e) { res.status(500).json({ error: 'server_error' }); }
});

router.post('/oauth2/revoke', tokenBremse, async function (req, res) {
  try { await zugang.widerrufenToken((req.body || {}).token); } catch (e) { /* immer 200 (RFC 7009) */ }
  res.status(200).json({});
});

/* ── Downloads ────────────────────────────────────────────────────────── */
router.get('/mcp/datei/:token', function (req, res) {
  const d = werkzeuge.downloadHolen(req.params.token);
  if (!d) return res.status(404).type('text').send('Der Link ist abgelaufen. Bitte im Chat erneut anfordern.');
  res.set('Content-Type', d.mime || 'application/octet-stream');
  res.set('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(d.dateiname));
  res.set('X-Robots-Tag', 'noindex');
  res.send(d.puffer);
});

/* ── MCP (JSON-RPC 2.0) ───────────────────────────────────────────────── */
const _takt = new Map();
function rateOk(zugangId) {
  const jetzt = Date.now();
  let e = _takt.get(zugangId);
  if (!e || jetzt - e.ts > 60000) { e = { n: 0, ts: jetzt }; _takt.set(zugangId, e); }
  if (_takt.size > 5000) { for (const [k, v] of _takt) if (jetzt - v.ts > 60000) _takt.delete(k); }
  return ++e.n <= 120;
}

function unbefugt(req, res, text) {
  const b = basis(req);
  res.set('WWW-Authenticate', 'Bearer realm="dealpilot", resource_metadata="' + b + '/.well-known/oauth-protected-resource/mcp"');
  res.status(401).json({ error: 'unauthorized', error_description: text || 'Anmeldung nötig' });
}

router.post('/mcp', async function (req, res) {
  try {
    const m = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    if (!m) return unbefugt(req, res);
    const z = await zugang.pruefen(m[1].trim());
    if (!z) return unbefugt(req, res, 'Token ungültig oder abgelaufen');
    if (!z.is_active || !z.email_verified_at) {
      return res.status(403).json(fehler(null, -32001, 'Dieses DealPilot-Konto ist nicht aktiv oder die E-Mail-Adresse ist nicht bestätigt.'));
    }
    /* v5860 · Vorschau-Funktion 'mcp': auf Prod zuerst nur Admin und Freigabeliste */
    if (!(await vorschau.darf({ id: z.user_id, role: z.role }, 'mcp'))) {
      return res.status(403).json(fehler(null, -32002, 'DealPilot für Claude und ChatGPT ist für dieses Konto noch nicht freigeschaltet.'));
    }
    if (!rateOk(z.zugang_id)) return res.status(429).json(fehler(null, -32003, 'Zu viele Aufrufe (120 je Minute). Bitte kurz warten.'));
    const b = basis(req);
    const body = req.body;
    if (Array.isArray(body)) {
      const aus = [];
      for (const msg of body.slice(0, 20)) { const r = await bearbeiten(msg, z, b); if (r) aus.push(r); }
      return aus.length ? res.json(aus) : res.status(202).end();
    }
    const r = await bearbeiten(body, z, b);
    if (!r) return res.status(202).end();
    res.json(r);
  } catch (e) {
    res.status(500).json(fehler(null, -32603, 'Interner Fehler'));
  }
});
router.get('/mcp', function (req, res) { res.set('Allow', 'POST').status(405).json({ error: 'Nur POST (Streamable HTTP ohne Ereignisstrom).' }); });
router.delete('/mcp', function (req, res) { res.set('Allow', 'POST').status(405).end(); });

module.exports = router;
