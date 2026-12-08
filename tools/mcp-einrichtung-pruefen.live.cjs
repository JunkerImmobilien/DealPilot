'use strict';
/* mcp-einrichtung-pruefen.live.cjs · v6370 · v6550 Detailgrad und Stammdaten am Konto
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-einrichtung-pruefen.mjs --live, per stdin, davor steht
   `const REF = …` mit der eingefrorenen App-Messung des Quick-Checks). Echte Datenbank, echte Anmeldung (OAuth + PKCE über die
   öffentliche Adresse, derselbe Weg wie /mcp), echte Marktdaten (Mietspiegel-Route, Marktzins). Zwei Testkonten
   @mcp-einrichtung-pruefer.dealpilot.test (is_test_user, kein Login): A mit Pro-Testphase und Vorschau, B mit Pro-Testphase ohne
   Vorschau. Erfundene Anschriften. Räumt im finally alles ab. Ausgabe je Punkt: "OK …" oder "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const ER = require('/app/src/services/mcp/einrichtung');
const RK = require('/app/src/services/rechenkerne');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-einrichtung-pruefer.dealpilot.test';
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
async function ruf(token, name, args) {
  const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} }), res = (r.j && r.j.result) || {};
  if (res.structuredContent) return res.structuredContent;
  /* Werkzeuge ohne Ansicht (objekt_anlegen) antworten nur mit Text (JSON) */
  try { const t = (res.content || []).filter((c) => c.type === 'text'); return JSON.parse(t[t.length - 1].text); } catch (e) { return {}; }
}
async function konto(name, vorschau) {
  const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id", [name + DOM, 'MCP Einrichtung Prüfer'])).rows[0].id;
  ids.users.push(u);
  if (vorschau) await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-einrichtung-pruefer')", [u]);
  await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
  const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Einrichtung-Prüfer', redirect_uris: [RUECK] }) });
  const clientId = reg.j.client_id; ids.clients.push(clientId);
  const p = pkce();
  const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK,
    code_challenge: p.c, code_challenge_method: 'S256', state: 'st1', scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
  const anfrage = decodeURIComponent((/#a=([^&]+)/.exec(a.headers.get('location') || '') || [])[1] || '');
  const e = await Z.erlauben(u, anfrage, { bestimmungen: true });
  const code = new URL(e.weiter).searchParams.get('code');
  const t = await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: p.v }));
  return { u: u, tok: t.j.access_token };
}
const num = (v) => { const s = String(v == null ? '' : v).trim(); if (!s) return undefined; return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s)); };
function argumente(i) {
  const a = { kaufpreis: num(i.kp), nettokaltmiete_monat: num(i.nkm), wohnflaeche: num(i.wfl), plz: i.plz, ort: i.ort, objektart: i.objektart || undefined,
    baujahr: num(i.bj), einheiten: num(i.einheiten), zustand: i.zustand || 'keine_angabe', hausgeld_monat: num(i.hg), nicht_umlagefaehig_prozent: num(i.hg_split),
    zins: num(i.zins), tilgung: num(i.tilg), lageklasse: i.lageklasse || undefined };
  Object.keys(a).forEach((k) => a[k] === undefined && delete a[k]);
  return a;
}
async function blob(u) { const r = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [u]); return r.rowCount ? r.rows[0].wert : null; }

(async () => {
  try {
    const A = await konto('a', true), Bk = await konto('b', false);
    ok(!!A.tok && !!Bk.tok, 'zwei Testkonten, Anmeldung über OAuth mit PKCE (derselbe Weg wie Claude und ChatGPT)');
    const ini = await rpc(A.tok, 'initialize', { protocolVersion: '2025-11-25', capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } }, clientInfo: { name: 'pruefer', version: '1' } });
    ok(ini.j.result && Number(ini.j.result.serverInfo.version) >= 6550, 'initialize: Server ' + (ini.j.result && ini.j.result.serverInfo.version) + ' (ab 6550 mit Detailgrad)');
    const tl = ((await rpc(A.tok, 'tools/list')).j.result || {}).tools || [];
    const neu = ['dealpilot_start', 'einrichtung_gefuehrt', 'einrichtung_speichern', 'objekt_neu', 'quickcheck_gefuehrt', 'haus_check'];
    ok(neu.every((n) => tl.some((t) => t.name === n && t._meta && t._meta.ui && t._meta.ui.resourceUri === ER.UI_URI)), 'tools/list: sechs neue Werkzeuge mit Ansicht ' + ER.UI_URI + ' (' + tl.length + ' insgesamt)');
    const rr = await rpc(A.tok, 'resources/read', { uri: ER.UI_URI });
    const c = rr.j.result && rr.j.result.contents && rr.j.result.contents[0];
    ok(c && /DealPilot Start/.test(c.text) && c._meta && c._meta['openai/widgetDomain'] === BASIS, 'resources/read liefert die Ansicht mit openai/widgetDomain (' + (c ? c.text.length : 0) + ' Zeichen)');
    const pg = await rpc(A.tok, 'prompts/get', { name: 'dealpilot_starten', arguments: {} });
    ok(pg.j.result && /dealpilot_start/.test(pg.j.result.messages[0].content.text), 'prompts/get dealpilot_starten');
    const s = await ruf(A.tok, 'dealpilot_start', {});
    ok(s.art === 'start' && s.wege.length === 3 && s.konto && s.konto.eingerichtet === false, 'Start: drei Wege, neues Konto noch nicht eingerichtet');

    /* Einrichtung */
    const ANT = { plz_wohnort: '33602', anlegerprofil: 'vor', veranlagung: 'splitting', kirchensteuer: 9, grenzsteuersatz: 42, bewertungsprofil: 'lage', detailgrad: 'einsteiger', name: 'Erika Muster', anschrift_ort: 'Musterstadt' };
    const e = await ruf(A.tok, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true });
    ok(e.bestaetigung_noetig === true && e.naechster_aufruf && (await blob(A.u)) === null, 'Einrichtung: Rückfrage mit Token, nichts gespeichert (' + (e.zusammenfassung || []).length + ' Änderungen)');
    const fremd = await ruf(Bk.tok, e.naechster_aufruf.name, e.naechster_aufruf.arguments);
    ok(fremd.bestaetigung_noetig === true && (await blob(A.u)) === null && (await blob(Bk.u)) === null, 'Token von Konto A in Konto B: abgewiesen (' + fremd.grund + '), keines der beiden Konten geändert');
    const e2 = await ruf(A.tok, 'einrichtung_gefuehrt', { antworten: ANT, verbindungen_gesehen: true });
    const g = await ruf(A.tok, e2.naechster_aufruf.name, e2.naechster_aufruf.arguments);
    const b = await blob(A.u), ip = b && b.keys ? JSON.parse(b.keys.dp_investment_profile || '{}') : {};
    ok(g.ok === true && b && b.keys.dp_std_set === 'vor' && b.keys.dp_dealscore2_preset === 'lage' && ip.ek_quote_default === 20 && ip.splitting === true && ip.grenzsteuersatz === 42 && ip.bundesland === 'NW',
      'mit dem Token: am Konto gespeichert (Anlegerprofil Vorsichtig, Bewertung Lage-Fokus, Eigenkapital 20 %, Splitting, 42 %, NW)');
    const sdA = (await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [A.u])).rows[0];
    ok(b.keys.dp_detailgrad_zuletzt === '1' && b.mcp_gesetzt && b.mcp_gesetzt.dp_detailgrad_zuletzt && sdA && sdA.wert.settings.user_name === 'Erika Muster' && sdA.wert.onboarding_fertig && sdA.wert.mcp_angelegt,
      'v6550 · Detailgrad Einsteiger am Konto (browser_vorgaben), Stammdaten und Ersteinrichtung erledigt (stammdaten, Marke mcp_angelegt)');
    /* v6550 · Detailgrad ändern: Rückfrage alt → neu, nach dem Ja Experte */
    const d1 = await ruf(A.tok, 'einrichtung_gefuehrt', { antworten: { detailgrad: 3 }, jetzt_speichern: true });
    ok(d1.zusammenfassung && d1.zusammenfassung.some((z) => z.wort === 'Detailgrad' && z.alt === 'Einsteiger' && z.neu === 'Experte') && (await blob(A.u)).keys.dp_detailgrad_zuletzt === '1',
      'v6550 · Detailgrad Einsteiger auf Experte: Rückfrage mit alt und neu, noch nichts geändert');
    await ruf(A.tok, d1.naechster_aufruf.name, d1.naechster_aufruf.arguments);
    ok((await blob(A.u)).keys.dp_detailgrad_zuletzt === '3', 'v6550 · nach dem Ja: Detailgrad Experte am Konto');
    const p = await require('/app/src/services/flowProfil').lesen(A.u);
    ok(p.preset === 'lage' && Number(p.investment.min_dscr) === 1.3 && p.name === 'Lage-Fokus', 'die App-Seite liest es so (flowProfil: Bewertung Lage-Fokus, Mindest-DSCR 1,3)');
    const g2 = await ruf(A.tok, e2.naechster_aufruf.name, e2.naechster_aufruf.arguments);
    ok(g2.ok !== true, 'derselbe Token zweimal: nicht noch einmal gespeichert');

    /* Quick-Check geführt == quickcheck_auswertung über die echte Mietspiegel-Route */
    for (const f of REF.faelle.slice(0, 2)) {
      const gq = await ruf(A.tok, 'quickcheck_gefuehrt', argumente(f.inputs));
      const dq = await ruf(A.tok, 'quickcheck_auswertung', argumente(f.inputs));
      ok(gq.fertig && gq.kurz && gq.kurz.score === dq.ersteinschaetzung.score && JSON.stringify(gq.kennzahlen) === JSON.stringify(dq.kennzahlen) && JSON.stringify(gq.verhandlung) === JSON.stringify(dq.verhandlung),
        f.name + ': geführt == quickcheck_auswertung (Score ' + (gq.kurz && gq.kurz.score) + ' ' + (gq.kurz && gq.kurz.stufe && gq.kurz.stufe.wort) + ', App am ' + REF.erfasst_am + ': ' + f.score + ')');
    }
    const q1 = await ruf(A.tok, 'quickcheck_gefuehrt', { kaufpreis: 250000 });
    ok(q1.fertig === false && q1.schritt && q1.schritt.id === 'miete', 'Schritt für Schritt: nach dem Kaufpreis kommt die Nettokaltmiete');

    /* Haus-Check: echte Marktdaten, == Eigennutzer-Kern mit denselben Daten */
    const HE = { kaufpreis: 395000, wohnflaeche: 128, baujahr: 1979, objektart: 'EFH', plz: '33602', ort: 'Bielefeld', eigenkapital: 85000, netto_einkommen: 5200 };
    const h = await ruf(A.tok, 'haus_check', HE);
    const d = await ER._hausDaten(HE.plz, HE.ort, HE.baujahr, HE.wohnflaeche, HE.objektart);
    const gr = require('/app/src/services/botVorgabenService').grestFuerPlz(HE.plz);
    const k = RK.eigennutzerKern().rechneDemo({ kp: HE.kaufpreis, wfl: HE.wohnflaeche, bj: HE.baujahr, ek: HE.eigenkapital, netto: HE.netto_einkommen, plz: HE.plz, objektart: 'efh', bindung: 10, grest_pct: gr ? gr.satz : null }, d);
    ok(h.ok && h.fertig && h.haus.score === k.gesamt && h.leistbarkeit.quote_pct === k.quote, 'Haus-Check mit echten Marktdaten: Haus-Score ' + h.haus.score + ' ' + (h.haus.stufe && h.haus.stufe.wort) + ', Leistbarkeit ' + h.leistbarkeit.quote_pct + ' % == Eigennutzer-Kern');
    info('Haus-Check: Zins ' + h.finanzierung.zins_pct + ' % (' + h.finanzierung.zins_herkunft + '), ersparte Miete ' + h.miete.ersparte_miete_monat + ' € (' + h.miete.quelle + ')');
    const hb = await ruf(Bk.tok, 'haus_check', HE);
    ok(hb.ok === false && hb.gesperrt === 'vorschau', 'Konto ohne Vorschau: Haus-Check gesperrt');

    /* Neues Objekt, Selbst nutzen: objekt_gefuehrt mit nutzung eigen bis zum Anlegen nach dem Ja */
    const n = await ruf(A.tok, 'objekt_neu', { nutzung: 'eigen', ziel: 'objekt' });
    ok(n.weiter && n.weiter.werkzeug === 'objekt_gefuehrt' && n.weiter.arguments.nutzung === 'eigen', 'Neues Objekt: Selbst nutzen + komplett führt zu objekt_gefuehrt mit nutzung eigen');
    const vor = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [A.u])).rows[0].n;
    const ANTW = { str: 'Musterweg', hnr: '7', plz: '33602', ort: 'Bielefeld', objart: 'EFH', wfl: '128', baujahr: '1979', kp: '395000' };
    const og = await ruf(A.tok, 'objekt_gefuehrt', { antworten: ANTW, nutzung: 'eigen', jetzt_anlegen: true });
    const nach0 = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [A.u])).rows[0].n;
    ok(og.bestaetigung_noetig === true && og.naechster_aufruf && og.naechster_aufruf.arguments.nutzung === 'eigen' && nach0 === vor, 'objekt_gefuehrt: Rückfrage von objekt_anlegen mit nutzung eigen, nichts angelegt');
    const an = await ruf(A.tok, og.naechster_aufruf.name, og.naechster_aufruf.arguments);
    const r = await query("SELECT data->>'_nutzung' AS nz, data->>'str' AS str FROM objects WHERE user_id = $1", [A.u]);
    ok(an.ok === true && r.rowCount === vor + 1 && r.rows.some((x) => x.nz === 'eigen'), 'nach dem Ja: genau ein Objekt, selbst genutzt (_nutzung eigen)'
      + (an.ok === true && r.rowCount === vor + 1 ? '' : ' ' + JSON.stringify(an).slice(0, 300) + ' ' + JSON.stringify(r.rows)));
    const ogB = await ruf(Bk.tok, 'objekt_gefuehrt', { antworten: ANTW, nutzung: 'eigen', jetzt_anlegen: true });
    const anB = ogB.naechster_aufruf ? await ruf(Bk.tok, ogB.naechster_aufruf.name, ogB.naechster_aufruf.arguments) : null;
    const nB = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [Bk.u])).rows[0].n;
    const sB = ogB.speichern || {};
    ok(nB === 0 && !ogB.naechster_aufruf && sB.moeglich === false && !anB, 'Konto ohne Vorschau: Selbst nutzen bekommt keine Rückfrage zum Anlegen, nichts angelegt (' + String(sB.hinweis || '').slice(0, 80) + ')');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 500));
  } finally {
    try {
      if (ids.users.length) {
        await query('DELETE FROM objects WHERE user_id = ANY($1::uuid[])', [ids.users]);
        await query('DELETE FROM user_settings WHERE user_id = ANY($1::uuid[])', [ids.users]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      }
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten, Objekte und Einstellungen mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
