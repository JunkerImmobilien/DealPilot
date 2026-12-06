'use strict';
/* mcp-chatgpt-pruefen.live.cjs · chatgpt-1 (Marcel 06.12.2026: „können wir das auch mit OpenAI bzw. ChatGPT machen? … dann setz es um“)
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-chatgpt-pruefen.mjs --live, per stdin).
   Spielt den Ablauf eines ChatGPT-Connectors über die ÖFFENTLICHE Adresse durch, so wie ChatGPT ihn laut
   developers.openai.com/apps-sdk/build/auth fährt:
     Entdeckung (401 mit resource_metadata, RFC 9728, RFC 8414) → DCR mit https://chatgpt.com/connector/oauth/<callback_id>
     → authorize mit PKCE S256, scope und resource → Zustimmung über die ECHTE API der Seite (GET/POST /api/v1/mcp-zugaenge/anfrage,
     mit einem kurzen Sitzungstoken des Testkontos) → token mit resource → initialize, tools/list, resources/read einer Ansicht,
     tools/call → Erneuern mit resource → Trennen.
   Legt ein Testkonto @chatgpt-pruefer.dealpilot.test an und räumt im finally alles ab. Ausgabe je Punkt: "OK …" oder "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const jwtUtil = require('/app/src/utils/jwt');
const objectService = require('/app/src/services/objectService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const RESSOURCE = BASIS + '/mcp';
const DOM = '@chatgpt-pruefer.dealpilot.test';
const RUECK = 'https://chatgpt.com/connector/oauth/pruefer' + crypto.randomBytes(6).toString('hex');
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j, h: r.headers };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
function pkce() { const v = crypto.randomBytes(48).toString('base64url'); return { v: v, c: crypto.createHash('sha256').update(v).digest('base64url') }; }
let rpcId = 0;
async function rpc(token, method, params) {
  /* ChatGPT schickt Accept für JSON und Ereignisstrom und die ausgehandelte Protokollversion */
  return json('/mcp', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' },
    token ? { Authorization: 'Bearer ' + token } : {}), body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}

(async () => {
  try {
    const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'ChatGPT Prüfer', true, now()) RETURNING id",
      ['a' + DOM])).rows[0].id;
    ids.users.push(u);
    await objectService.create(u, { data: { str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: '480000', nkm: '3150', baujahr: '1972' }, aiAnalysis: null, photos: [] });
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'chatgpt-pruefer')", [u]);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    const sitzung = jwtUtil.signKurz({ userId: u, email: 'a' + DOM, name: 'ChatGPT Prüfer', role: 'user' }, '10m');
    info('Testkonto mit Objekt, Vorschau und Pro-Testphase angelegt, Rückleitung ' + RUECK.replace(/[a-f0-9]{12}$/, '…'));

    /* 1 · Entdeckung wie ChatGPT: erst /mcp ohne Token, dann die Metadaten aus dem WWW-Authenticate */
    const oh = await rpc(null, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'openai-mcp', version: '1.0.0' } });
    const wa = oh.h.get('www-authenticate') || '';
    const rm = /resource_metadata="([^"]+)"/.exec(wa);
    ok(oh.status === 401 && !!rm, '/mcp ohne Token: 401 mit resource_metadata');
    const pr = await json(rm ? rm[1].replace(BASIS, '') : '/.well-known/oauth-protected-resource/mcp');
    ok(pr.status === 200 && pr.j.resource === RESSOURCE && pr.j.authorization_servers[0] === BASIS && (pr.j.scopes_supported || []).indexOf('dealpilot') >= 0,
      'Ressourcen-Metadaten: resource ' + pr.j.resource + ', scopes ' + (pr.j.scopes_supported || []).join(','));
    const as = await json('/.well-known/oauth-authorization-server');
    ok(as.status === 200 && as.j.issuer === BASIS && as.j.registration_endpoint === BASIS + '/oauth2/register' && as.j.code_challenge_methods_supported.indexOf('S256') >= 0
      && as.j.token_endpoint_auth_methods_supported.indexOf('none') >= 0, 'Autorisierungsserver: issuer, DCR, S256, Anmeldung none');
    ok(as.j.authorization_response_iss_parameter_supported !== true, 'kein RFC 9207 angekündigt: ChatGPT nimmt die Rückleitung mit callback_id');
    const cors = await fetch(BASIS + '/mcp', { method: 'OPTIONS', headers: { Origin: 'https://chatgpt.com', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization, content-type, mcp-protocol-version' } });
    ok(cors.status === 204 && cors.headers.get('access-control-allow-origin') === '*' && /mcp-protocol-version/.test(cors.headers.get('access-control-allow-headers') || ''), 'CORS-Vorabfrage von chatgpt.com: 204');

    /* 2 · DCR wie ChatGPT */
    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      client_name: 'DealPilot', redirect_uris: [RUECK], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }) });
    ok(reg.status === 201 && /^dpc_/.test(reg.j.client_id) && reg.j.redirect_uris[0] === RUECK && reg.j.token_endpoint_auth_method === 'none', 'DCR mit chatgpt.com-Rückleitung: 201, öffentlicher Client');
    const clientId = reg.j.client_id; ids.clients.push(clientId);

    /* 3 · authorize mit PKCE, scope und resource */
    const p = pkce(), state = 'gpt' + Date.now();
    const fremd = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK, code_challenge: p.c,
      code_challenge_method: 'S256', state: state, scope: 'dealpilot', resource: 'https://boese.example/mcp' }), { redirect: 'manual' });
    ok(fremd.status === 302 && /error=invalid_target/.test(fremd.headers.get('location') || ''), 'authorize mit fremder resource: invalid_target');
    const az = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK, code_challenge: p.c,
      code_challenge_method: 'S256', state: state, scope: 'dealpilot', resource: RESSOURCE }), { redirect: 'manual' });
    const loc = az.headers.get('location') || '';
    const m = /#a=([^&]+)/.exec(loc); const anfrage = m ? decodeURIComponent(m[1]) : null;
    ok(az.status === 302 && loc.indexOf(BASIS + '/mcp-verbinden.html#a=') === 0 && !!anfrage, 'authorize: weiter zur Zustimmung in der App');

    /* 4 · Zustimmung über die echte API der Seite */
    const auth = { Authorization: 'Bearer ' + sitzung, 'Content-Type': 'application/json' };
    const an = await json('/api/v1/mcp-zugaenge/anfrage/' + encodeURIComponent(anfrage), { headers: auth });
    ok(an.status === 200 && an.j.anbieter === 'ChatGPT' && an.j.kanal === 'chatgpt' && an.j.client_name === 'ChatGPT' && an.j.rueckleitung === 'chatgpt.com',
      'Zustimmungsseite erkennt ChatGPT (anbieter ' + an.j.anbieter + ', Rückleitung ' + an.j.rueckleitung + ')');
    const alles = JSON.stringify(an.j.darf || []) + JSON.stringify(an.j.kurz || []) + JSON.stringify(an.j.details || {}) + String(an.j.schwaerzen || '') + JSON.stringify(an.j.dokumente || {});
    const ohneAbschnitt = alles.split('„Mit Claude verbunden“').join('');
    ok(!/Claude|Anthropic/.test(ohneAbschnitt) && /OpenAI/.test(an.j.details.datenschutz || ''), 'Zustimmungstexte nennen ChatGPT und OpenAI, nicht Claude oder Anthropic (außer dem Namen des Abschnitts in den Einstellungen)');
    ok(!/[–;]/.test(alles), 'Zustimmungstexte ohne „–“ und „;“');
    const er = await json('/api/v1/mcp-zugaenge/anfrage/' + encodeURIComponent(anfrage) + '/erlauben', { method: 'POST', headers: auth, body: JSON.stringify({ bestimmungen: true }) });
    const weiter = er.j && er.j.weiter ? new URL(er.j.weiter) : null;
    ok(er.status === 200 && weiter && weiter.origin + weiter.pathname === RUECK && weiter.searchParams.get('state') === state && /^dpcode_/.test(weiter.searchParams.get('code') || ''),
      'Zustimmung: zurück zu chatgpt.com mit code und state');
    const code = weiter ? weiter.searchParams.get('code') : '';

    /* 5 · Token wie ChatGPT (mit resource) */
    const tf = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: p.v, resource: 'https://boese.example/mcp' }));
    ok(tf.status === 400 && tf.j.error === 'invalid_target', 'Token mit fremder resource: invalid_target');
    const t = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: p.v, resource: RESSOURCE }));
    ok(t.status === 200 && /^dpm_/.test(t.j.access_token) && /^dpmr_/.test(t.j.refresh_token) && t.j.token_type === 'Bearer' && t.j.scope === 'dealpilot', 'Token mit resource: Zugang und Erneuerung, scope dealpilot');
    const tok = t.j.access_token;

    /* 6 · MCP wie ChatGPT */
    const ini = await rpc(tok, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'openai-mcp', version: '1.0.0' } });
    const instr = String((ini.j.result || {}).instructions || '');
    ok(ini.status === 200 && ini.j.result.serverInfo.name === 'DealPilot' && ini.j.result.protocolVersion === '2025-06-18', 'initialize: DealPilot, Protokoll 2025-06-18');
    ok(/Zahlen nur aus den Werkzeugen/.test(instr.slice(0, 512)), 'Instruktionen: die Kernregel steht in den ersten 512 Zeichen (ChatGPT liest dort)');
    ok((await rpc(tok, 'notifications/initialized')).status === 202, 'notifications/initialized: 202 ohne Inhalt');
    const tl = await rpc(tok, 'tools/list');
    const tools = (tl.j.result && tl.j.result.tools) || [];
    const ohneHint = tools.filter((x) => !x.annotations || typeof x.annotations.readOnlyHint !== 'boolean').map((x) => x.name);
    ok(tools.length > 20 && ohneHint.length === 0, 'tools/list: ' + tools.length + ' Werkzeuge, alle mit readOnlyHint' + (ohneHint.length ? ' (fehlt: ' + ohneHint.join(', ') + ')' : ''));
    info('davon nur lesend ' + tools.filter((x) => x.annotations.readOnlyHint === true).length + ', schreibend ' + tools.filter((x) => x.annotations.readOnlyHint === false).length + ' (ChatGPT fragt bei schreibenden nach)');
    const mitAnsicht = tools.filter((x) => x._meta && x._meta.ui && x._meta.ui.resourceUri);
    ok(mitAnsicht.length > 0 && mitAnsicht.every((x) => x._meta['openai/outputTemplate'] === x._meta.ui.resourceUri), 'Ansichten: ' + mitAnsicht.length + ' Werkzeuge mit _meta.ui.resourceUri und openai/outputTemplate');
    if (mitAnsicht.length) {
      const rr = await rpc(tok, 'resources/read', { uri: mitAnsicht[0]._meta.ui.resourceUri });
      const c = ((rr.j.result || {}).contents || [])[0] || {};
      ok(rr.status === 200 && c.mimeType === 'text/html;profile=mcp-app' && /<html/i.test(c.text || '') && c._meta && c._meta['openai/widgetDomain'] === BASIS && c._meta.ui && c._meta.ui.csp,
        'resources/read ' + mitAnsicht[0]._meta.ui.resourceUri + ': MCP-App-HTML, ui.csp, openai/widgetDomain ' + (c._meta && c._meta['openai/widgetDomain']));
    }
    const ol = await rpc(tok, 'tools/call', { name: 'objekte_liste', arguments: {} });
    const olText = JSON.stringify(ol.j.result || {});
    ok(ol.status === 200 && ol.j.result && ol.j.result.isError === false && /Prüferweg|Herford/.test(olText) && ol.j.result.structuredContent, 'tools/call objekte_liste: Objekt des Testkontos, mit structuredContent');
    const hs = await rpc(tok, 'tools/call', { name: 'hilfe_suchen', arguments: { frage: 'Wie lege ich ein Objekt an?' } });
    ok(hs.status === 200 && hs.j.result && hs.j.result.isError === false, 'tools/call hilfe_suchen: Antwort');

    /* 7 · Erneuern wie ChatGPT (mit resource), dann Trennen */
    const e = await json('/oauth2/token', form({ grant_type: 'refresh_token', refresh_token: t.j.refresh_token, client_id: clientId, resource: RESSOURCE }));
    ok(e.status === 200 && e.j.access_token && e.j.access_token !== tok, 'Erneuern mit resource: neues Paar');
    ok((await rpc(e.j.access_token, 'ping')).status === 200, 'neuer Zugangs-Token: ping 200');
    const zl = await json('/api/v1/mcp-zugaenge', { headers: auth });
    const z = ((zl.j && zl.j.zugaenge) || [])[0] || {};
    ok(zl.status === 200 && /^ChatGPT/.test(z.client_name || ''), 'Einstellungen › Konto: Verbindung heißt „' + z.client_name + '“');
    const tr = await json('/api/v1/mcp-zugaenge/' + encodeURIComponent(z.id), { method: 'DELETE', headers: auth });
    ok(tr.status === 200 && (await rpc(e.j.access_token, 'ping')).status === 401, 'Trennen: danach 401');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 400));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query("SELECT count(*)::int AS n FROM users WHERE email LIKE $1", ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: kein Testkonto mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
