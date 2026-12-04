'use strict';
/* mcp-quickcheck-pruefen.live.cjs · v6090
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-quickcheck-pruefen.mjs --live, per stdin, davor steht
   `const REF = …` mit der eingefrorenen App-Messung). Echte Datenbank, echte Anmeldung (OAuth + PKCE über die öffentliche
   Adresse), echte Mietspiegel-Route (nur freie Werte) und echter Marktzins. Eigenes Testkonto
   @mcp-quickcheck-pruefer.dealpilot.test (is_test_user, kein Login) mit Pro-Testphase und den Einstellungen der App-Messung
   (Lageklassen 3,75/5/7, eigene Score-Gewichte). Räumt im finally alles ab. Ausgabe je Punkt: "OK …" oder "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const QCM = require('/app/src/services/mcp/quickcheck');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-quickcheck-pruefer.dealpilot.test';
const RUECK = 'http://127.0.0.1:9/cb';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
function pkce() { const v = crypto.randomBytes(48).toString('base64url'); return { v: v, c: crypto.createHash('sha256').update(v).digest('base64url') }; }
let rpcId = 0;
async function rpc(token, method, params) {
  return json('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}
async function ruf(token, name, args) { const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} }); return (r.j && r.j.result) || {}; }

/* dieselben Hilfen wie tools/mcp-quickcheck-pruefen.mjs */
const num = (v) => { const s = String(v == null ? '' : v).trim(); if (!s) return undefined; return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s)); };
function argumente(i) {
  const a = { kaufpreis: num(i.kp), nettokaltmiete_monat: num(i.nkm), wohnflaeche: num(i.wfl), plz: i.plz, ort: i.ort, objektart: i.objektart || undefined,
    baujahr: num(i.bj), einheiten: num(i.einheiten), zustand: i.zustand || 'keine_angabe', hausgeld_monat: num(i.hg), nicht_umlagefaehig_prozent: num(i.hg_split),
    zins: num(i.zins), tilgung: num(i.tilg), lageklasse: i.lageklasse || undefined };
  Object.keys(a).forEach((k) => a[k] === undefined && delete a[k]);
  return a;
}
function kartentext(e) {
  const s = e.ersteinschaetzung, t = [];
  t.push(Math.round(s.score), 'Ersteinschätzung · ' + s.label, s.ueberschrift, s.begruendung, 'Lageklasse', 'A', 'B', 'C', s.ziel_text || 'keine Lageklasse');
  e.pruefsteine.forEach((p) => { t.push(p.titel, p.wert, p.unter, p.text); if (p.mehr) t.push('Annahme je Gewerk'); });
  if (e.zielkaufpreis) { t.push('Zielkaufpreis · was der Preis sein müsste'); e.zielkaufpreis.karten.forEach((c) => t.push(c.titel, c.wert, c.unter));
    if (e.zielkaufpreis.zweite_stufe) t.push(e.zielkaufpreis.zweite_stufe.titel, e.zielkaufpreis.zweite_stufe.wert, e.zielkaufpreis.zweite_stufe.unter); t.push(e.zielkaufpreis.hinweis); }
  if (e.miete) { t.push('Angesetzte Miete', e.miete.text, e.miete.wert, ...e.miete.zeilen, e.miete.potenzial_text); if (e.miete.recht.length) t.push(e.miete.recht.join(' · ') + '.'); }
  if (e.mietpotenzial) { t.push('Mietpotenzial'); e.mietpotenzial.balken.forEach((b) => t.push(b.wert, b.plus, b.titel)); t.push(e.mietpotenzial.text, e.mietpotenzial.hinweis); }
  t.push('Dafür', ...(e.dafuer.length ? e.dafuer : ['keine']), 'Dagegen', ...(e.dagegen.length ? e.dagegen : ['Keine kritischen Punkte']));
  return t.filter((x) => x != null && x !== '').join(' ');
}
const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();
function unterschied(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= Math.max(a.length, b.length) ? -1 : i; }

(async () => {
  try {
    const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'MCP Quick-Check Prüfer', true, now()) RETURNING id", ['a' + DOM])).rows[0].id;
    ids.users.push(u);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-quickcheck-pruefer')", [u]);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    await query("INSERT INTO user_settings (user_id, schluessel, wert) VALUES ($1, 'browser_vorgaben', $2::jsonb), ($1, 'lage_profil', $3::jsonb)",
      [u, JSON.stringify({ keys: { dp_dealscore_eigen: '1', dp_dealscore_weights: JSON.stringify({ cashflow: 20, rendite: 22, ltv: 14, risiko: 14, potenzial: 30 }) } }),
        JSON.stringify({ klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } })]);
    info('Testkonto (Pro-Testphase) mit den Einstellungen der App-Messung angelegt');

    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Quick-Check-Prüfer', redirect_uris: [RUECK] }) });
    const clientId = reg.j.client_id; ids.clients.push(clientId);
    const p = pkce();
    const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK,
      code_challenge: p.c, code_challenge_method: 'S256', state: 'st1', scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
    const anfrage = decodeURIComponent((/#a=([^&]+)/.exec(a.headers.get('location') || '') || [])[1] || '');
    const e = await Z.erlauben(u, anfrage, { bestimmungen: true });
    const code = new URL(e.weiter).searchParams.get('code');
    const t = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: p.v }));
    const tok = t.j.access_token;
    ok(!!tok, 'Anmeldung über OAuth mit PKCE');

    await rpc(tok, 'initialize', { protocolVersion: '2025-11-25', capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } }, clientInfo: { name: 'pruefer', version: '1' } });
    const tl = await rpc(tok, 'tools/list');
    const qe = ((tl.j.result && tl.j.result.tools) || []).find((x) => x.name === 'quickcheck_auswertung');
    ok(qe && qe._meta && qe._meta.ui.resourceUri === QCM.UI_URI && qe.outputSchema, 'tools/list: quickcheck_auswertung mit eigener Ansicht und outputSchema');
    const rr = await rpc(tok, 'resources/read', { uri: QCM.UI_URI });
    const html = rr.j.result && rr.j.result.contents && rr.j.result.contents[0].text;
    ok(!!html && /DealPilot Quick-Check/.test(html), 'resources/read liefert die Ansicht (' + (html ? html.length : 0) + ' Zeichen)');

    for (const f of REF.faelle) {
      const r = await ruf(tok, 'quickcheck_auswertung', argumente(f.inputs));
      const q = r.structuredContent || {};
      if (!q.ok) { ok(false, f.name + ': ' + JSON.stringify(q).slice(0, 300)); continue; }
      const ist = norm(kartentext(q)), soll = norm(f.text), d = unterschied(ist, soll);
      ok(q.ersteinschaetzung.score === f.score && d < 0, f.name + ': über die echte Anmeldung, echte Mietspiegel-Route, Score ' + q.ersteinschaetzung.score + ' und alle Wörter und Zahlen == App'
        + (d >= 0 ? ' | MCP …' + ist.slice(Math.max(0, d - 50), d + 50) + ' | App …' + soll.slice(Math.max(0, d - 50), d + 50) : ''));
    }
    /* ohne Zins: Marktzins für die Beleihung wie der Quick-Check */
    const ohneZins = argumente(REF.faelle[3].inputs); delete ohneZins.zins;
    const qz = (await ruf(tok, 'quickcheck_auswertung', ohneZins)).structuredContent || {};
    ok(qz.ok && qz.eingaben && qz.eingaben.zins > 0 && qz.annahmen.some((x) => /Marktzins/.test(x)), 'ohne Zins: Marktzins für die Beleihung als Annahme (' + (qz.eingaben && qz.eingaben.zins) + ' %, App am 04.12.: 4,76 %)');
    info('Marktzins heute ' + (qz.eingaben && qz.eingaben.zins) + ' %, Score ' + (qz.ersteinschaetzung && qz.ersteinschaetzung.score));
    /* Rückfrage */
    const rf = (await ruf(tok, 'quickcheck_auswertung', { kaufpreis: 300000, nettokaltmiete_monat: 1200 })).structuredContent || {};
    ok(rf.ok === false && rf.rueckfrage === true && ['wohnflaeche', 'plz', 'ort', 'hausgeld_monat'].every((x) => rf.fehlt.indexOf(x) >= 0), 'fehlende Pflichtangaben: Rückfrage (' + (rf.fehlt || []).join(', ') + ')');
    /* Übernehmen: erst Rückfrage mit Einmal-Bestätigung, dann genau ein Objekt */
    const q1 = (await ruf(tok, 'quickcheck_auswertung', argumente(REF.faelle[0].inputs))).structuredContent;
    const vorher = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    const u0 = (await ruf(tok, 'quickcheck_uebernehmen', q1.uebernehmen_argumente)).structuredContent || {};
    const nach0 = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    ok(u0.bestaetigung_noetig === true && u0.naechster_aufruf && nach0 === vorher, 'Übernehmen ohne Bestätigung: Rückfrage, nichts angelegt');
    const u1 = (await ruf(tok, u0.naechster_aufruf.name, u0.naechster_aufruf.arguments)).structuredContent || {};
    const nach1 = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    ok(u1.ok === true && nach1 === vorher + 1, 'mit dem Einmal-Token aus der Rückfrage genau ein Objekt angelegt');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 400));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
