'use strict';
/* hub-linien-pruefen.live.cjs · v6180
   Läuft IM Container dealpilot-backend auf STAGING (tools/hub-linien-pruefen.mjs --live, per stdin). Echte Datenbank, echtes Tor
   (mcpRpc), echte Admin-Rechnung (zusatzService). Zwei Testkonten @hub-linien-pruefer.dealpilot.test OHNE Hub-Verbindung
   (der echte Hub wird nie angesprochen: ohne hub_verbindungen sendet maklerHubService keinen Webhook). Im finally abgeräumt.
   Ausgabe „OK …“ / „ROT …“ / „INFO …“, am Ende „ENDE“. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const RPC = require('/app/src/services/mcpRpc');
const Z = require('/app/src/services/zusatzService');
const HD = require('/app/src/services/maklerHubService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@hub-linien-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Linien Prüfer ' + kurz.toUpperCase()]);
  ids.users.push(r.rows[0].id); return r.rows[0].id;
}
let rid = 0;
async function werkzeug(z, name, args) {
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name: name, arguments: args || {} } }, z, BASIS);
  let erg = r.result && r.result.structuredContent;
  if (!erg) { try { erg = JSON.parse(r.result.content[r.result.content.length - 1].text); } catch (e) { erg = null; } }
  return erg || {};
}

(async () => {
  try {
    const u1 = await nutzer('a'), u2 = await nutzer('b');
    for (const u of [u1, u2]) await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    /* Paket wie Admin › Zusatz DealPilot Flow: u1 privat + investor */
    await Z.setzen(u1, Z.FLOW, { aktiv: true, linien: ['privat', 'investor'] }, 'hub-linien-pruefer');
    const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.clients.push(cid);
    await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Linien-Prüfer')", [cid]);
    const zr1 = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Linien-Prüfer', false, now()) RETURNING id", [u1, cid]);
    const zr2 = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Linien-Prüfer', false, now()) RETURNING id", [u2, cid]);
    const z1 = { user_id: u1, zugang_id: zr1.rows[0].id, role: 'user', zustand: {} };
    const z2 = { user_id: u2, zugang_id: zr2.rows[0].id, role: 'user', zustand: {} };
    info('Testkonten angelegt (ohne Hub-Verbindung)');

    const liste = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: 'tools/list', params: {} }, z1, BASIS);
    const namen = ((liste.result && liste.result.tools) || []).map((t) => t.name);
    ok(namen.indexOf('hub_linien') >= 0 && namen.indexOf('hub_linien_setzen') >= 0, 'tools/list enthält hub_linien und hub_linien_setzen');

    const l1 = await werkzeug(z1, 'hub_linien', {});
    ok(l1.ok === true && (l1.aktiv || []).join() === (l1.paket || []).join() && (l1.aktiv || []).indexOf('investor') >= 0 && l1.hub && l1.hub.verbunden === false,
      'hub_linien: Paket aus dem Zusatz (' + (l1.aktiv || []).join(', ') + '), kein Hub verbunden');
    const s1 = await werkzeug(z1, 'hub_linien_setzen', { linien: ['privat'] });
    ok(s1.bestaetigung_noetig === true && /Ohne Investor stoppt die Akquise im Hub/.test(s1.frage || '') && s1.naechster_aufruf, 'Abwahl investor: Rückfrage mit Folgen und Token');
    const fremd = await werkzeug(z2, s1.naechster_aufruf.name, s1.naechster_aufruf.arguments);
    ok(fremd.nicht_ausgefuehrt === true && (await Z.flowLinien(u1)).indexOf('investor') >= 0, 'Token in einem anderen Konto: nicht ausgeführt');
    const s2 = await werkzeug(z1, 'hub_linien_setzen', { linien: ['privat'] });
    const s3 = await werkzeug(z1, s2.naechster_aufruf.name, s2.naechster_aufruf.arguments);
    const nach = await Z.flowLinienHerkunft(u1);
    ok(s3.ok === true && nach.linien.join() === 'privat' && nach.abgewaehlt.join() === 'investor' && s3.hub_abgleich && s3.hub_abgleich.verbunden === false,
      'nach dem Ja: wirksam privat, investor abgewählt, ohne Verbindung kein Abgleich nötig');
    const k = await HD.konto(u1);
    ok(k && k.paket && (k.paket.flow_linien || []).join() === 'privat', 'GET /hub/konto (konto()) liefert paket.flow_linien = privat');
    const s4 = await werkzeug(z2, 'hub_linien_setzen', { linien: ['investor'] });
    ok(s4.nicht_ausgefuehrt === true && !s4.naechster_aufruf && s4.grund === 'nicht_im_paket' && (await Z.flowLinien(u2)).length === 0, 'Konto ohne Paket: investor abgewiesen, kein Token, nichts freigeschaltet');
    await Z.setzen(u1, Z.FLOW, { aktiv: true, linien: ['privat', 'investor'] }, 'hub-linien-pruefer');
    const auf = await Z.abwahlAufheben(u1, ['privat', 'investor']);
    ok(auf.geaendert && (await Z.flowLinien(u1)).join() === 'privat,investor', 'Admin schaltet investor erneut frei: Abwahl aufgehoben, wirksam privat, investor');
  } catch (e) {
    ok(false, 'Abbruch: ' + String(e && e.message || e).slice(0, 300));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'Testkonten abgeräumt (' + rest.rows[0].n + ' übrig)');
    } catch (e) { ok(false, 'Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
