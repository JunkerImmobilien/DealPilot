'use strict';
/* mcp-visuell-pruefen.live.cjs · v5970
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-visuell-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Anmeldung (OAuth + PKCE über die öffentliche Adresse), eigenes Testkonto
   @mcp-visuell-pruefer.dealpilot.test (is_test_user, kein Login) mit Pro-Testphase und zwei Objekten mit gespeicherten
   Scores und Kennzahlen. Räumt im finally alles ab (Objekte, Zugänge, Token hängen per CASCADE am Konto).
   Ausgabe je Punkt: "OK …" oder "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const objectService = require('/app/src/services/objectService');
const V = require('/app/src/services/mcp/visuell');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-visuell-pruefer.dealpilot.test';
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

(async () => {
  try {
    const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'MCP Visuell Prüfer', true, now()) RETURNING id", ['a' + DOM])).rows[0].id;
    ids.users.push(u);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-visuell-pruefer')", [u]);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    const KATS = { rendite: { score: 62.5, totalKpis: 4, availableKpis: 4, breakdown: [{ key: 'bruttorendite', name: 'Bruttorendite', unit: '%', value: 7.88, points: 80, weight: 25, applied: true }] },
      lage: { score: 77.82, totalKpis: 5, availableKpis: 5, breakdown: [{ key: 'mikrolage', name: 'Mikrolage', unit: '', value: 'sehr_gut', points: 100, weight: 15, applied: true }] } };
    const D = { str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: '480000', nkm: '3150', baujahr: '1972', einheiten: '6',
      d1: '384000', d1z: '3,8', d1t: '2', _bwk_mode: 'percent', _bwk_pct_mode: 'nkm', bwk_nul_pct: 16, _deal_won: true, _dealpilot_score: 71, _ds2_score: 66, _ds2_computed: true, _ds2_categories: KATS,
      _kpis_bmy: 7.875, _kpis_nmy: 6.1, _kpis_cf_vs: 7020.5, _kpis_cf_ns: 5400.25, _kpis_dscr: 1.31, _kpis_ltv: 80, ds2_marktmiete: '8,10' };
    const o1 = (await objectService.create(u, { data: D, aiAnalysis: null, photos: [] })).id;
    const o2 = (await objectService.create(u, { data: Object.assign({}, D, { str: 'Zweitweg', _dealpilot_score: 48, _ds2_computed: false }), aiAnalysis: null, photos: [] })).id;
    info('Testkonto (Pro-Testphase, Vorschau) und zwei Objekte angelegt');

    /* echte Anmeldung */
    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Visuell-Prüfer', redirect_uris: [RUECK] }) });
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

    const ini = await rpc(tok, 'initialize', { protocolVersion: '2025-11-25', capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } }, clientInfo: { name: 'pruefer', version: '1' } });
    ok(ini.j.result && ini.j.result.capabilities.resources && ini.j.result.capabilities.extensions['io.modelcontextprotocol/ui'], 'initialize: resources und UI-Erweiterung');
    const tl = await rpc(tok, 'tools/list');
    const tools = (tl.j.result && tl.j.result.tools) || [];
    const sb = tools.find((x) => x.name === 'objekt_steckbrief');
    ok(sb && sb.outputSchema && sb._meta.ui.resourceUri === V.UI_URI, 'tools/list: objekt_steckbrief mit outputSchema und Ansicht');
    ok(['objekte_vergleich', 'score_detail', 'quickcheck_auswertung', 'quickcheck_uebernehmen', 'quickcheck_zuordnen'].every((n) => tools.some((x) => x.name === n)), 'tools/list: alle sechs Werkzeuge');
    const rl = await rpc(tok, 'resources/list');
    ok(((rl.j.result || {}).resources || []).some((r) => r.uri === V.UI_URI), 'resources/list mit Ansicht');
    const rr = await rpc(tok, 'resources/read', { uri: V.UI_URI });
    const html = rr.j.result && rr.j.result.contents[0].text;
    ok(html && rr.j.result.contents[0].mimeType === 'text/html;profile=mcp-app' && !/<script[^>]+src=|<link[^>]+href=|https?:\/\/(?!www\.w3\.org)/i.test(html), 'resources/read: Ansicht ohne externe Quellen (' + (html || '').length + ' Zeichen)');

    const s = await ruf(tok, 'objekt_steckbrief', { id: o1 });
    const S = s.structuredContent || {};
    const Z2 = S.scores && S.scores.investor_deal_score && S.scores.investor_deal_score.zwei;
    ok(s.isError === false && S.ok && S.scores.anzeige === 'investor' && S.scores.dealscore.punkte == null && S.scores.investor_deal_score.punkte === 66 && Z2 && Z2.gesamt.punkte === 66 && Z2.investment.punkte != null && Z2.finanzierung.punkte != null,
      'v6030 Steckbrief (Pro): nur Investor Deal Score 66 in zwei Teilen (Investment ' + (Z2 && Z2.investment.punkte) + ', Finanzierung ' + (Z2 && Z2.finanzierung.punkte) + '), DealPilot-Score ausgeblendet');
    const ol = await ruf(tok, 'objekt_lesen', { id: o1 });
    let olj = null; try { olj = JSON.parse(ol.content[0].text); } catch (x) { olj = null; }
    ok(olj && olj.investor_deal_score === S.scores.investor_deal_score.punkte && olj.investor_stufe === S.scores.investor_deal_score.stufe.versal, 'Steckbrief == objekt_lesen (Investor Deal Score und Stufe)');
    const dscrText = olj && (olj.kennzahlen || []).find((k) => k.name === 'DSCR');
    ok(dscrText && Number(dscrText.wert) === S.kennzahlen.dscr.wert && S.kennzahlen.bruttorendite_pct.wert === 7.88, 'Steckbrief == objekt_lesen (DSCR ' + (dscrText && dscrText.wert) + ', Bruttorendite)');
    ok(S.link === BASIS + '/?zu=1&obj=' + o1 + '&reiter=objekt' && S.objekt.status_text === 'Gewonnen · im Bestand', 'Deep-Link und Status-Wort');
    const kat = S.scores.investor_deal_score.kategorien || [];
    ok(kat.length === 2 && kat.find((c) => c.key === 'lage').punkte === 77.82, 'Investor-Kategorien aus _ds2_categories');
    const sd = await ruf(tok, 'score_detail', { id: o1 });
    ok(sd.structuredContent && sd.structuredContent.anzeige === 'investor' && sd.structuredContent.dealscore.punkte == null && sd.structuredContent.investor_deal_score.zwei && sd.structuredContent.investor_deal_score.zwei.gesamt.punkte === 66, 'score_detail (Pro): Investor Deal Score in zwei Teilen, kein DealPilot-Score');
    const vg = await ruf(tok, 'objekte_vergleich', { ids: [o1, o2] });
    ok(vg.structuredContent && vg.structuredContent.objekte.length === 2 && vg.structuredContent.objekte[1].investor_deal_score === null, 'objekte_vergleich: zwei Objekte');
    /* v6050 · Steckbrief mit Gesamtbewertung und Marktberichten, marktbericht_anzeigen, fremder Bericht */
    const sText = (s.content || []).map((c) => c.text).join('\n') + JSON.stringify(S);
    ok(!/nicht gerechnet/i.test(sText) && S.gesamtbewertung && S.gesamtbewertung.score && S.gesamtbewertung.score.punkte === 66 && !!S.gesamtbewertung.bestand
      /* v6100 · E1 (Marcel 04.12.2026 „alle so umsetzen“): im Bestand statt leerer Empfehlung „Halten und optimieren“ mit Hebeln, nie ein Kaufurteil */
      && S.gesamtbewertung.empfehlung && S.gesamtbewertung.empfehlung.text === 'Halten und optimieren' && Array.isArray(S.gesamtbewertung.hebel) && S.gesamtbewertung.hebel.length > 0
      && !/kaufen|verhandel/i.test(S.gesamtbewertung.empfehlung.text) && S.scores.zielpreis == null,
      'v6050/v6100 Steckbrief: kein „nicht gerechnet“, Gesamtbewertung Investor Deal Score 66, im Bestand ohne Kaufempfehlung und Zielpreis, „Halten und optimieren“ mit Hebeln' + (S.gesamtbewertung ? ' ' + JSON.stringify(S.gesamtbewertung.empfehlung) : ''));
    ok(S.marktberichte && S.marktberichte.ok === true && S.marktberichte.anzahl === 0 && /marktbericht_preis/.test(S.marktberichte.hinweis), 'v6050 Steckbrief: Marktberichte über die echte Historie gelesen (Testkonto: keiner, Weg zur Preisansage)');
    ok(S.miete.ist_je_m2 === 7.5 && S.miete.angebotsmiete_je_m2 === 8.1, 'v6050 Ist-Miete je m² nur Wohnung (3.150 / 420 = 7,50), Angebotsmiete getrennt, Vergleichsmiete ' + S.miete.vergleichsmiete_je_m2);
    const ma = await ruf(tok, 'marktbericht_anzeigen', { id: o1 });
    ok(ma.structuredContent && ma.structuredContent.kein_bericht === true && ma.isError === false, 'v6050 marktbericht_anzeigen ohne Bericht: kein_bericht, nichts abgerufen');
    const ml = tools.find((x) => x.name === 'marktbericht_anzeigen');
    ok(ml && ml._meta.ui.resourceUri === require('/app/src/services/mcp/marktbericht').UI_URI && ml.annotations.readOnlyHint === true, 'v6050/v6200 tools/list: marktbericht_anzeigen mit eigener Ansicht marktbericht-v6200, readOnly');
    const fremd = await require('/app/src/services/telegramMarktService').bericht(u, 1);
    ok(fremd && fremd.ok === false, 'v6050 fremder Bericht (Nummer 1) für das Testkonto nicht lesbar (Proxy bindet den Nutzer): ' + (fremd && fremd.grund));
    const mbaw = await ruf(tok, 'marktbericht_anzeigen', { id: o1, report_id: 1 });
    ok(mbaw.structuredContent && mbaw.structuredContent.ok === false, 'v6050 marktbericht_anzeigen mit fremder report_id: abgewiesen');

    const QA = { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital_quote: 20, bewirtschaftung_prozent_der_miete: 16 };
    /* v6090 · quickcheck_auswertung rechnet wie der Quick-Check der App (js/qc-auswertung.js), Zahl für Zahl in tools/mcp-quickcheck-pruefen.mjs --live */
    const q = (await ruf(tok, 'quickcheck_auswertung', { kaufpreis: 480000, nettokaltmiete_monat: 3150, wohnflaeche: 420, plz: '32052', ort: 'Herford', objektart: 'MFH', zins: 3.8, tilgung: 2, eigenkapital: 96000, hausgeld_monat: 700, nicht_umlagefaehig_prozent: 60 })).structuredContent || {};
    ok(q.ok && q.art === 'quickcheck' && q.ersteinschaetzung && q.ersteinschaetzung.score != null && q.pruefsteine.length >= 3, 'quickcheck_auswertung: Auswertung wie im Quick-Check (Score ' + (q.ersteinschaetzung && q.ersteinschaetzung.score) + ')');
    const vorher = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    const u0 = (await ruf(tok, 'quickcheck_uebernehmen', QA)).structuredContent || {};
    const nach0 = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    ok(u0.bestaetigung_noetig === true && nach0 === vorher, 'quickcheck_uebernehmen ohne Bestätigung: nichts angelegt');
    /* v6020 · bestaetigt:true allein legt nichts an, erst naechster_aufruf mit dem Einmal-Token */
    const u1a = (await ruf(tok, 'quickcheck_uebernehmen', Object.assign({ strasse: 'Neuweg', hausnummer: '1', ort: 'Herford', bestaetigt: true }, QA))).structuredContent || {};
    ok(u1a.bestaetigung_noetig === true && (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n === vorher, 'quickcheck_uebernehmen mit bestaetigt, ohne Token: nichts angelegt');
    const u1 = (await ruf(tok, u1a.naechster_aufruf.name, u1a.naechster_aufruf.arguments)).structuredContent || {};
    const nach1 = (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u])).rows[0].n;
    const neu = u1.id ? (await query('SELECT data FROM objects WHERE id = $1 AND user_id = $2', [u1.id, u])).rows[0] : null;
    ok(u1.ok && nach1 === vorher + 1 && neu && String(neu.data.kp) === '480000' && String(neu.data.nkm) === '3150' && /reiter=objekt/.test(u1.link), 'quickcheck_uebernehmen mit Bestätigung: Objekt angelegt mit Kaufpreis und Miete, Link');
    const zu = (await ruf(tok, 'quickcheck_zuordnen', { id: o2, kaufpreis: 470000, nettokaltmiete_monat: 3150 })).structuredContent || {};
    const o2d = (await query('SELECT data FROM objects WHERE id = $1', [o2])).rows[0].data;
    ok((zu.art === 'aktion' || zu.bestaetigung_noetig === true) && String(o2d.kp) === '480000', 'quickcheck_zuordnen ohne Bestätigung: belegter Kaufpreis nicht überschrieben');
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
