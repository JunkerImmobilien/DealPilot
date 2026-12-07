'use strict';
/* mcp-integrationen-pruefen.live.cjs · v5990
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-integrationen-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Dienste, die öffentliche Adresse. Legt EIN Testkonto @mcp-integration-pruefer.dealpilot.test
   (is_test_user, kein Login) an, meldet es über die echte OAuth-Anmeldung an (Zustimmung über den Dienst
   mcpZugang.erlauben wie in mcp-pruefen.live.cjs, Testkonten haben keine Sitzung) und räumt im finally alles ab
   (Konto, Client; Zugänge, Zugangsdaten, Telegram-Kopplung und Testphase hängen per CASCADE am Konto).
   Kein Server-Token, keine echte Anmeldung wird umgangen: nur das eigene Testkonto. Ausgabe je Punkt "OK …" / "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const creds = require('/app/src/services/providerCredentialsService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-integration-pruefer.dealpilot.test';
const RUECK = 'http://127.0.0.1:9/cb';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };
const kurz = (u) => crypto.createHash('sha256').update(String(u)).digest('hex').slice(0, 12);

async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j, roh: t };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
let rpcId = 0;
async function rpc(token, method, params) {
  return json('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}
async function werkzeug(token, name, args) {
  const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} });
  let erg = null; try { erg = JSON.parse(r.j.result.content[r.j.result.content.length - 1].text); } catch (e) { erg = null; }
  return { isError: r.j && r.j.result && r.j.result.isError, erg: erg, roh: r.roh };
}

(async () => {
  try {
    const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'Integration Prüfer', true, now()) RETURNING id",
      ['a' + DOM])).rows[0].id;
    ids.users.push(u);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-integration-pruefer')", [u]);
    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Integration-Prüfer', redirect_uris: [RUECK] }) });
    const clientId = reg.j.client_id; ids.clients.push(clientId);
    const v = crypto.randomBytes(48).toString('base64url'), c = crypto.createHash('sha256').update(v).digest('base64url');
    const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK,
      code_challenge: c, code_challenge_method: 'S256', state: 'st', scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
    const anfrage = decodeURIComponent((/#a=([^&]+)/.exec(a.headers.get('location') || '') || [])[1] || '');
    const e = await Z.erlauben(u, anfrage, { bestimmungen: true });
    const code = new URL(e.weiter).searchParams.get('code');
    const t = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: v }));
    const tok = t.j.access_token;
    ok(!!tok, 'Testkonto über die echte OAuth-Anmeldung verbunden');

    /* Free */
    const ini = await rpc(tok, 'initialize', { protocolVersion: '2025-06-18' });
    ok(ini.status === 200 && ini.j.result.capabilities.resources && ini.j.result.capabilities.prompts && ini.j.result.serverInfo.version === '5990' || (ini.j.result && Number(ini.j.result.serverInfo.version) >= 5990),
      'initialize: resources und prompts, Server ' + (ini.j.result && ini.j.result.serverInfo.version));
    let namen = ((await rpc(tok, 'tools/list')).j.result.tools || []).map((x) => x.name);
    ok(namen.indexOf('integrationen_status') >= 0 && namen.indexOf('integration_einrichten') >= 0 && namen.indexOf('integration_trennen') < 0,
      'Free: Status und Einrichten da, Trennen nicht (' + namen.join(', ') + ')');
    let s = await werkzeug(tok, 'integrationen_status');
    ok(s.erg && s.erg.ok && s.erg.integrationen.length === 7, 'Free: integrationen_status mit 7 Integrationen: ' + (s.erg ? s.erg.integrationen.map((x) => x.art + '=' + x.stand).join(', ') : s.roh.slice(0, 200)));
    let hub = await werkzeug(tok, 'integration_einrichten', { art: 'makler_hub' });
    ok(hub.erg && ['nicht_im_paket', 'nicht_eingerichtet'].indexOf(hub.erg.stand) >= 0 && hub.erg.fertig === false, 'Free: Makler-Hub einrichten → ' + (hub.erg && hub.erg.stand) + ', nächster Schritt: ' + (hub.erg && hub.erg.naechster_schritt));
    const gesperrt = await werkzeug(tok, 'integration_trennen', { art: 'telegram' });
    ok(gesperrt.isError === true || (gesperrt.erg && gesperrt.erg.gesperrt === 'paket'), 'Free: integration_trennen beim Aufruf gesperrt (mcp_schreiben)');

    /* Pro-Testphase, ViVi-Token, Telegram-Kopplung */
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    const GEHEIM = 'pruefer-' + crypto.randomBytes(12).toString('hex');
    await creds.setCredential(u, 'vivi', GEHEIM);
    const chat = -(9000000000000 + Math.floor(Math.random() * 999999999));
    await query('INSERT INTO telegram_links (user_id, chat_id, tg_username, bestaetigt_am, aktiv) VALUES ($1, $2, $3, now(), true)', [u, String(chat), 'pruefer_geheim']);
    info('Pro-Testphase, ViVi-Token (erfunden) und eine Telegram-Kopplung (erfundene Chat-Kennung) gesetzt');
    namen = ((await rpc(tok, 'tools/list')).j.result.tools || []).map((x) => x.name);
    ok(namen.indexOf('integration_trennen') >= 0, 'Pro: integration_trennen gelistet');
    s = await werkzeug(tok, 'integrationen_status');
    const roh = s.roh;
    const vivi = s.erg.integrationen.find((x) => x.art === 'vivi');
    ok(vivi.details.zugangsdaten === 'gesetzt', 'ViVi: Zugangsdaten „gesetzt“');
    ok(roh.indexOf(GEHEIM) < 0 && roh.indexOf(GEHEIM.slice(-4)) < 0 && roh.indexOf(String(chat)) < 0 && roh.indexOf('pruefer_geheim') < 0 && roh.indexOf(String(u)) < 0,
      'keine Geheimnisse, keine Endung des Tokens, keine Chat-Kennung, keine Nutzer-ID in der Antwort');
    const links = s.erg.integrationen.map((x) => x.link).filter((l) => l && l.indexOf(BASIS) === 0);
    ok(links.length >= 4 && links.every((l) => new URL(l).searchParams.get('konto') === kurz(u)), links.length + ' Links in die App, gebunden an das Konto (konto=' + kurz(u) + ')');
    const vt = await werkzeug(tok, 'integration_einrichten', { art: 'vivi' });
    ok(vt.erg && vt.erg.stand === 'fehlerhaft' && vt.erg.test === 'fehlgeschlagen' && vt.roh.indexOf(GEHEIM) < 0,
      'ViVi echt getestet: erfundener Token → fehlerhaft (' + (vt.erg && vt.erg.details && vt.erg.details.test_grund) + '), ohne Token in der Antwort');
    const tg = s.erg.integrationen.find((x) => x.art === 'telegram');
    ok(tg.details.chats_gekoppelt === 1 && tg.details.bot_token === 'fehlt', 'Telegram: 1 Chat gekoppelt, Bot-Token fehlt');

    /* Telegram stilllegen nur nach Rückfrage */
    let r = await werkzeug(tok, 'integration_trennen', { art: 'telegram' });
    let akt = (await query('SELECT aktiv FROM telegram_links WHERE user_id = $1', [u])).rows[0].aktiv;
    ok(r.erg && r.erg.bestaetigung_noetig === true && !!r.erg.frage && akt === true, 'Trennen ohne bestaetigt: Rückfrage, nichts geändert');
    const r0 = await werkzeug(tok, 'integration_trennen', { art: 'telegram', bestaetigt: true });
    akt = (await query('SELECT aktiv FROM telegram_links WHERE user_id = $1', [u])).rows[0].aktiv;
    ok(r0.erg && r0.erg.bestaetigung_noetig === true && akt === true, 'bestaetigt ohne Token (v6020): nichts geändert');
    r = await werkzeug(tok, r0.erg.naechster_aufruf.name, r0.erg.naechster_aufruf.arguments);
    akt = (await query('SELECT aktiv FROM telegram_links WHERE user_id = $1', [u])).rows[0].aktiv;
    ok(r.erg && r.erg.ok === true && akt === false, 'mit bestaetigt: Telegram stillgelegt (Zeile bleibt)');
    r = await werkzeug(tok, 'integration_trennen', { art: 'telegram', wieder_einschalten: true });
    r = await werkzeug(tok, r.erg.naechster_aufruf.name, r.erg.naechster_aufruf.arguments);
    akt = (await query('SELECT aktiv FROM telegram_links WHERE user_id = $1', [u])).rows[0].aktiv;
    ok(r.erg && r.erg.ok === true && akt === true, 'wieder eingeschaltet');
    r = await werkzeug(tok, 'integration_trennen', { art: 'makler_hub', bestaetigt: true });
    ok(r.erg && r.erg.nicht_ausgefuehrt === true, 'Makler-Hub nicht verknüpft: nichts zu trennen');

    /* Resources und Prompts */
    const rl = await rpc(tok, 'resources/list');
    const uris = (rl.j.result.resources || []).map((x) => x.uri);
    ok(uris.indexOf('dealpilot://hilfe/claude') >= 0 && uris.indexOf('dealpilot://fragen/website') >= 0 && uris.indexOf('dealpilot://kennzahlen/score-stufen') >= 0,
      'resources/list: ' + uris.filter((x) => /^dealpilot:/.test(x)).length + ' Hilfe-Ressourcen (mit Vorschau-Thema Claude, FAQ, Score-Stufen)');
    const rr = await rpc(tok, 'resources/read', { uri: 'dealpilot://kennzahlen/dscr' });
    const txt = rr.j.result && rr.j.result.contents[0].text;
    ok(/DSCR/.test(txt || '') && (txt || '').indexOf(BASIS + '/?zu=hilfe&thema=kennzahlen') >= 0 && (txt || '').indexOf('konto=' + kurz(u)) >= 0, 'resources/read dscr: Erklärung mit Link auf die Hilfe-Stelle');
    const pl = await rpc(tok, 'prompts/list');
    ok((pl.j.result.prompts || []).length >= 6, 'prompts/list: ' + (pl.j.result.prompts || []).map((x) => x.name).join(', '));
    const pg = await rpc(tok, 'prompts/get', { name: 'integration_einrichten', arguments: { art: 'makler_hub' } });
    ok(/integration_einrichten mit art makler_hub/.test(pg.j.result.messages[0].content.text), 'prompts/get integration_einrichten');

    /* Frontend: Absprung kennt konto und Hilfe */
    const sp = await fetch(BASIS + '/js/sprung.js?v=v5990');
    const spt = await sp.text();
    ok(sp.status === 200 && /anderen DealPilot-Konto/.test(spt) && /zu === 'hilfe'/.test(spt), 'sprung.js v5990 ausgeliefert (Kontoprüfung, Hilfe-Absprung)');
    const ix = await (await fetch(BASIS + '/')).text();
    /* v6270 · der Buster wandert mit (v6210), geprüft wird, dass index.html sprung.js lädt und die ausgelieferte Fassung die Kontoprüfung kennt */
    const spB = (/sprung\.js\?v=([A-Za-z0-9_-]+)/.exec(ix) || [])[1];
    const spAkt = spB ? await (await fetch(BASIS + '/js/sprung.js?v=' + spB)).text() : '';
    ok(!!spB && /anderen DealPilot-Konto/.test(spAkt), 'index.html lädt sprung.js?v=' + (spB || '?') + ' mit Kontoprüfung');
    /* v6270 · Skill DealPilot und ViVi zum Herunterladen */
    const mcpB = (/mcp-apps\.js\?v=([A-Za-z0-9_-]+)/.exec(ix) || [])[1];
    const mcpJs = mcpB ? await (await fetch(BASIS + '/js/mcp-apps.js?v=' + mcpB)).text() : '';
    const zipPfad = (/SKILL_ZIP = '([^']+)'/.exec(mcpJs) || [])[1];
    const zr = zipPfad ? await fetch(BASIS + '/' + zipPfad) : null;
    const zb = zr && zr.status === 200 ? Buffer.from(await zr.arrayBuffer()) : null;
    ok(!!zb && zb.readUInt32LE(0) === 0x04034b50 && zb.indexOf('dealpilot-vivi/SKILL.md') > 0, 'Skill-ZIP ausgeliefert: ' + (zipPfad || '?') + ' (' + (zb ? zb.length : 0) + ' Bytes)');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 400));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query("SELECT count(*)::int AS n FROM users WHERE email LIKE $1", ['%' + DOM]);
      const restC = ids.users.length ? await query('SELECT count(*)::int AS n FROM user_provider_credentials WHERE user_id = ANY($1::uuid[])', [ids.users]) : { rows: [{ n: 0 }] };
      ok(rest.rows[0].n === 0 && restC.rows[0].n === 0, 'aufgeräumt: kein Testkonto, keine Zugangsdaten mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
