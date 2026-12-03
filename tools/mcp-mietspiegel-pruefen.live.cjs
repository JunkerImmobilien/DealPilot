'use strict';
/* mcp-mietspiegel-pruefen.live.cjs · v5960
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-mietspiegel-pruefen.mjs --live, per stdin).
   Legt ein Testkonto @mcp-ms-pruefer.dealpilot.test (is_test_user, kein Login möglich) mit Testobjekten in
   acht Gemeinden an, verbindet es über den echten OAuth-Weg (Zustimmung über den Dienst mcpZugang.erlauben,
   wie tools/mcp-pruefen.live.cjs) und ruft das Werkzeug mietspiegel über die öffentliche Adresse /mcp.
   Vergleich je Fall: Connector gegen die App-Route mit DENSELBEN Eingaben. Die App-Abfrage baut dieser
   Prüfer selbst nach frontend/js/potenzial.js (msWerteFuer, msMerkmalQuery, agsHolen), unabhängig vom Modul,
   und schickt sie an GET /mietspiegel des mb-Backends mit nur_frei=1 (so rechnet der Proxy der App auf Prod).
   Räumt im finally alles ab. Ausgabe je Punkt: "OK …", "ROT …" oder "INFO …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const objectService = require('/app/src/services/objectService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const MB = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');
const DOM = '@mcp-ms-pruefer.dealpilot.test';
const RUECK = 'http://127.0.0.1:9/cb';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function json(url, opts) {
  const r = await fetch(url, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
let rpcId = 0;
async function rpc(token, method, params) {
  return json(BASIS + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}
async function werkzeug(token, name, args) {
  const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} });
  const res = (r.j && r.j.result) || {};
  let erg = res.structuredContent || null;
  if (!erg) { try { erg = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { erg = null; } }
  return { status: r.status, isError: res.isError, erg: erg, text: res.content && res.content[0] ? res.content[0].text : '', inhalte: (res.content || []).length, structured: !!res.structuredContent };
}

/* ── App-Abfrage, nachgebaut nach frontend/js/potenzial.js (NICHT aus dem Modul) ── */
const APP_MERKMALE = [['standardstufe', 'standardstufe'], ['mikrolage', 'mikrolage'], ['mod_punkte', 'mod_punkte'], ['zustand', 'ds2_zustand'],
  ['zieljahr', 'zb_fertig_jahr'], ['mietstg', 'mietstg'], ['lage', 'ms_lage'], ['ausstattung', 'ms_ausst'], ['merkmale', 'ms_merk'],
  ['strasse', 'str'], ['hnr', 'hnr'], ['objektart', 'objart']];
const zahl = (v) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
function appMerkmalQuery(d) {
  return APP_MERKMALE.map(([q, f]) => [q, d[f]]).filter((x) => x[1] != null && String(x[1]).trim() !== '')
    .map((x) => '&' + x[0] + '=' + encodeURIComponent(String(x[1]).trim().replace(',', '.'))).join('');   /* DpMieteRegel.query() = '' bei 120 % */
}
async function appAgs(d) {   /* agsHolen: POST /wertparameter/zinssatz */
  const r = await json(MB + '/wertparameter/zinssatz', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ object: { plz: d.plz, ort: d.ort, objart: d.objart, baujahr: d.baujahr, einheiten: d.einheiten, wfl: d.wfl } }) });
  return r.j && r.j.ags ? String(r.j.ags) : null;
}
/** je Wohnungsgröße die Antwort der App-Route */
async function appAntworten(d, ags, uid) {
  const bj = parseInt(d.baujahr, 10);
  const eh = (d._mfh && Array.isArray(d._mfh.einheiten) ? d._mfh.einheiten : []).filter((e) => e && e.art !== 'gewerbe' && zahl(e.wfl) > 0);
  const fls = [];
  if (eh.length) [...new Set(eh.map((e) => Math.round(zahl(e.wfl) * 100) / 100))].forEach((fl) => fls.push('&wfl=' + fl + '&einheiten=' + eh.length));
  else { const fl = Math.round(zahl(d.wfl) * 100) / 100; fls.push(fl > 0 ? '&wfl_objekt=' + fl + (zahl(d.einheiten) > 0 ? '&einheiten=' + Math.round(zahl(d.einheiten)) : '') : ''); }
  const out = [];
  for (const flQ of fls) {
    const url = MB + '/mietspiegel?ags=' + encodeURIComponent(ags) + (bj > 1000 ? '&baujahr=' + bj : '') + flQ + appMerkmalQuery(d) + '&user_id=' + uid + '&nur_frei=1';
    out.push((await json(url)).j);
  }
  return out;
}
const gleich = (a, b) => (a == null && b == null) || (a != null && b != null && Math.abs(Number(a) - Number(b)) < 0.0001);
function vergleiche(fall, con, app) {
  const W = (con && con.wohnungen) || [];
  ok(W.length === app.length, fall + ': ' + W.length + ' Wohnungsgröße(n) im Connector, ' + app.length + ' in der App');
  W.forEach((w, i) => {
    const a = app[i] || {}, v = w.ortsuebliche_vergleichsmiete || {}, av = a.vergleich_wohnung || {};
    const paare = [['Vergleichsmiete', v.eur_qm, av.qm], ['unten', v.unten_eur_qm, av.unten], ['mittel', v.mittel_eur_qm, av.mittel], ['oben', v.oben_eur_qm, av.oben],
      ['Mietspiegel mittel', w.mietspiegel_feld && w.mietspiegel_feld.mittel_eur_qm, a.werte && a.werte.mittel > 0 ? a.werte.mittel : null],
      ['Näherung', w.naeherung && w.naeherung.eur_qm, a.naeherung && a.naeherung.qm > 0 ? a.naeherung.qm : null],
      ['Bestand zulässig', w.potenzielle_miete && w.potenzielle_miete.bestand_zulaessig_eur_qm, a.ziel_maximum && a.ziel_maximum.bestand_zulaessig_qm],
      ['Neuvermietung max', w.potenzielle_miete && w.potenzielle_miete.neuvermietung_max_eur_qm, a.ziel_maximum && a.ziel_maximum.neu_max_qm],
      ['Wohnfläche', w.wohnflaeche_m2, a.wfl_wohnung]];
    const ab = paare.filter((p) => !gleich(p[1], p[2]));
    ok(!ab.length, fall + ' (' + (w.wohnflaeche_m2 || '?') + ' m²): Connector = App Zahl für Zahl' + (ab.length ? ' ABWEICHUNG ' + ab.map((p) => p[0] + ' ' + p[1] + '/' + p[2]).join(', ') : ''));
    const monat = v.eur_qm != null && w.wohnflaeche_m2 ? Math.round(v.eur_qm * w.wohnflaeche_m2 * 100) / 100 : null;
    ok(gleich(v.eur_monat, monat), fall + ': je Monat = €/m² × Wohnfläche (' + v.eur_monat + ')');
    info('TABELLE|' + fall + '|' + w.stufe + '|' + (w.wohnflaeche_m2 || '') + '|' + (v.eur_qm != null ? v.eur_qm : '-') + '|' + (av.qm != null ? av.qm : '-') + '|'
      + (v.unten_eur_qm != null ? v.unten_eur_qm + '-' + v.oben_eur_qm : '-') + '|' + (v.eur_monat != null ? v.eur_monat : '-'));
  });
}

(async () => {
  try {
    const u = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'MCP Mietspiegel-Prüfer', true, now()) RETURNING id", ['ms' + DOM]);
    const uid = u.rows[0].id; ids.users.push(uid);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-ms-pruefer')", [uid]);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [uid]);
    /* OAuth über die öffentliche Adresse, Zustimmung über den Dienst */
    const reg = await json(BASIS + '/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Mietspiegel-Prüfer', redirect_uris: [RUECK] }) });
    const clientId = reg.j.client_id; ids.clients.push(clientId);
    const v = crypto.randomBytes(48).toString('base64url'), c = crypto.createHash('sha256').update(v).digest('base64url');
    const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK, code_challenge: c,
      code_challenge_method: 'S256', state: 'st', scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
    const anf = decodeURIComponent((/#a=([^&]+)/.exec(a.headers.get('location') || '') || [])[1] || '');
    const e = await Z.erlauben(uid, anf, { bestimmungen: true });
    const code = new URL(e.weiter).searchParams.get('code');
    const t = await json(BASIS + '/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: v }));
    const tok = t.j.access_token;
    ok(/^dpm_/.test(tok || ''), 'Testkonto verbunden (OAuth über die öffentliche Adresse)');

    const ini = await rpc(tok, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ms-pruefer', version: '1' } });
    ok(/\(11\) Mietspiegel/.test((ini.j.result || {}).instructions || ''), 'initialize: Regel (11) Mietspiegel in den Server-Instruktionen');
    const tl = await rpc(tok, 'tools/list');
    const w = ((tl.j.result || {}).tools || []).find((x) => x.name === 'mietspiegel');
    ok(!!w && w.annotations.readOnlyHint === true && /Mietpreisbremse/.test(w.description) && /Websuche/.test(w.description), 'tools/list: mietspiegel (nur lesen, Beschreibung nennt Mietpreisbremse und „statt Websuche“)');
    const mm = ((tl.j.result || {}).tools || []).find((x) => x.name === 'marktmiete');
    ok(!!mm && /Werkzeug mietspiegel/.test(mm.description), 'tools/list: marktmiete verweist auf mietspiegel');

    /* ── Nachstellung Marcels Fall: VORHER (marktmiete) ── */
    const alt = await werkzeug(tok, 'marktmiete', { ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1970 });
    const arten = ((alt.erg && alt.erg.quellen) || []).map((q) => q.art + (q.was ? ' (' + String(q.was).slice(0, 50) + ')' : ''));
    info('VORHER marktmiete Bielefeld: Quellen ' + (arten.join(' | ') || 'keine') + ' · Mietspiegel darin: ' + (JSON.stringify(alt.erg || {}).indexOf('Bielefelder Mietspiegel') >= 0 ? 'ja' : 'nein'));
    ok(JSON.stringify(alt.erg || {}).indexOf('Bielefelder Mietspiegel') < 0, 'Nachstellung: marktmiete liefert keinen Bielefelder Mietspiegel (Ursache bestätigt)');

    /* ── NACHHER: Bielefeld nur mit Ort (Marcels Frage) ── */
    const b0 = await werkzeug(tok, 'mietspiegel', { ort: 'Bielefeld' });
    const k0 = (b0.erg && b0.erg.mietspiegel) || {};
    ok(b0.structured && b0.inhalte === 2, 'Ausgabe: Markdown-Text, JSON-Text und structuredContent');
    ok(k0.gemeinde === 'Bielefeld' && k0.art === 'qualifiziert' && k0.werte_in_dealpilot === 'frei' && /bielefeld\.de/.test(k0.link || ''), 'Bielefeld ohne Objekt: qualifizierter Mietspiegel, frei, Link der Stadt (' + k0.stand + ', gültig ' + k0.gueltig_ab + ' bis ' + k0.gueltig_bis + ')');
    ok(((b0.erg && b0.erg.fehlende_angaben) || []).some((f) => f.feld === 'baujahr') && /\| Mietspiegel \| qualifizierter Mietspiegel/.test(b0.text), 'Bielefeld ohne Angaben: Baujahr und Wohnfläche als fehlend genannt, Markdown-Tabelle');
    const b1 = await werkzeug(tok, 'mietspiegel', { ort: 'Bielefeld', baujahr: 1970, wohnflaeche: 70 });
    const appB1 = [(await json(MB + '/mietspiegel?ags=05711000&baujahr=1970&wfl_objekt=70&user_id=' + uid + '&nur_frei=1')).j];
    vergleiche('Bielefeld Ort, Bj 1970, 70 m²', b1.erg, appB1);
    ok(/7,27/.test(b1.text) && /Tabellenfeld/.test(b1.text), 'Bielefeld 1970/70 m²: 7,27 €/m² mit Tabellenfeld im Text');

    /* ── Fälle als Objekte, wie die App sie hat ── */
    const FAELLE = [
      { fall: 'Bielefeld Objekt (gute Lage)', d: { str: 'Niederwall', hnr: '23', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '82', baujahr: '1985', nkm: '600', ms_lage: 'gut' }, erwart: 'mietspiegel_qualifiziert' },
      { fall: 'Bielefeld MFH mit Einheiten', d: { str: 'Teststraße', hnr: '1', plz: '33602', ort: 'Bielefeld', objart: 'MFH', wfl: '210', baujahr: '1962', nkm: '1400', einheiten: '3',
          _mfh: { einheiten: [{ art: 'wohnung', wfl: 55 }, { art: 'wohnung', wfl: 75 }, { art: 'wohnung', wfl: 80 }, { art: 'gewerbe', wfl: 40 }] } }, erwart: 'mietspiegel_qualifiziert' },
      { fall: 'Hamburg (qualifiziert, Tabelle)', d: { str: 'Teststraße', hnr: '1', plz: '20095', ort: 'Hamburg', objart: 'ETW', wfl: '65', baujahr: '1960', ms_lage: 'normal' }, erwart: 'mietspiegel_qualifiziert' },
      { fall: 'Hamburg unvollständig (ohne Lage)', d: { str: 'Teststraße', hnr: '1', plz: '20095', ort: 'Hamburg', objart: 'ETW', wfl: '65', baujahr: '1960' }, erwart: 'kein_wert' },
      { fall: 'Wolfsburg (qualifiziert, Regression)', d: { str: 'Teststraße', hnr: '1', plz: '38440', ort: 'Wolfsburg', objart: 'ETW', wfl: '75', baujahr: '1975' }, erwart: 'mietspiegel_qualifiziert' },
      { fall: 'Frankfurt (Regression, Lage aus Adresse)', d: { str: 'Zeil', hnr: '10', plz: '60313', ort: 'Frankfurt am Main', objart: 'ETW', wfl: '70', baujahr: '1970' }, erwart: 'mietspiegel_einzelwert' },
      { fall: 'Neumünster (einfach)', d: { str: 'Teststraße', hnr: '1', plz: '24534', ort: 'Neumünster', objart: 'ETW', wfl: '60', baujahr: '1980' }, erwart: 'mietspiegel_einfach' },
      { fall: 'Minden (gesperrt, Gemeinde)', d: { str: 'Teststraße', hnr: '1', plz: '32423', ort: 'Minden', objart: 'ETW', wfl: '70', baujahr: '1970' }, erwart: 'mietspiegel_einzelwert' },
      { fall: 'Solingen (Verband, nie)', d: { str: 'Teststraße', hnr: '1', plz: '42651', ort: 'Solingen', objart: 'ETW', wfl: '70', baujahr: '1970' }, erwart: 'naeherung_n' },
      { fall: 'Hüllhorst (ohne Mietspiegel)', d: { str: 'Hermannstraße', hnr: '9', plz: '32609', ort: 'Hüllhorst', objart: 'ETW', wfl: '70', baujahr: '1970' }, erwart: 'naeherung_n' },
      { fall: 'Hamburg unvollständig (ohne Baujahr)', d: { str: 'Teststraße', hnr: '1', plz: '20095', ort: 'Hamburg', objart: 'ETW', wfl: '65' }, erwart: 'kein_wert' }
    ];
    for (const F of FAELLE) {
      const o = await objectService.create(uid, { data: F.d, aiAnalysis: null, photos: [] });
      const r = await werkzeug(tok, 'mietspiegel', { id: o.id });
      if (!r.erg || r.erg.ok === false) { ok(false, F.fall + ': kein Ergebnis ' + JSON.stringify(r.erg || r).slice(0, 300)); continue; }
      const agsApp = await appAgs(F.d);
      ok(agsApp === r.erg.anfrage.ags, F.fall + ': Gemeinde wie die App (' + r.erg.anfrage.ags + ' / ' + agsApp + ')');
      const app = await appAntworten(F.d, agsApp || r.erg.anfrage.ags, uid);
      const st = (r.erg.wohnungen[0] || {}).stufe;
      ok(st === F.erwart, F.fall + ': Stufe ' + st + (st === F.erwart ? '' : ' (erwartet ' + F.erwart + ')'));
      vergleiche(F.fall, r.erg, app);
      const k = r.erg.mietspiegel;
      if (F.erwart === 'mietspiegel_einzelwert') {
        const w0 = r.erg.wohnungen[0];
        ok(k.werte_in_dealpilot === 'nur_einzelwert' && w0.mietspiegel_feld.feld == null && !/^\d/.test(String(w0.mietspiegel_feld.rechenweg)) && (r.erg.auswahl.zu_abschlaege || []).every((x) => x.wert == null),
          F.fall + ': nur der eine Wert (kein Tabellenfeld, kein Rechenweg mit Beträgen, Zu-/Abschläge ohne Betrag)');
      }
      if (/Frankfurt/.test(F.fall)) ok(/Lage 2 laut Lage-Verzeichnis/.test(JSON.stringify(r.erg.einschraenkungen)), F.fall + ': Lage aus der Adresse (Lage 2, Zeil 10)');
      if (/Solingen/.test(F.fall)) {
        const roh = (await json(MB + '/mietspiegel?ags=05122000&baujahr=1970&wfl_objekt=70' + appMerkmalQuery(F.d) + '&user_id=' + uid)).j;   /* ohne nur_frei = App auf Staging */
        ok(k.werte_in_dealpilot === 'nicht_ausgebbar' && !/Mieterbund|Haus- und Grund/.test(JSON.stringify(r.erg)), F.fall + ': Verbandswerte nicht ausgegeben, Verbände nicht namentlich (Staging-App ohne nur_frei hätte ' + (roh.werte && roh.werte.mittel) + ' €/m²)');
      }
      if (F.erwart === 'naeherung_n') ok(/Näherung/.test(r.text) && /kein Mietspiegel|kein Mietspiegelwert/.test(JSON.stringify(r.erg.einschraenkungen) + r.text), F.fall + ': als DealPilot-Näherung gekennzeichnet');
      if (/ohne Lage/.test(F.fall)) ok((r.erg.fehlende_angaben || []).some((f) => f.feld === 'lage' && /keinen Standard/.test(f.warum)) && !!r.erg.wohnungen[0].kein_wert_grund, F.fall + ': kein Wert, Lage als fehlend mit Grund');
      else if (F.erwart === 'kein_wert') ok((r.erg.fehlende_angaben || []).some((f) => f.feld === 'baujahr') && !r.erg.wohnungen[0].ortsuebliche_vergleichsmiete, F.fall + ': kein Wert, Baujahr als fehlend');
      if (/Bielefeld Objekt/.test(F.fall)) ok(r.erg.ist_miete && Math.abs(r.erg.ist_miete.eur_qm - 7.32) < 0.01 && /gute Wohnlage/.test(JSON.stringify(r.erg.wohnungen[0])), F.fall + ': Ist-Miete 7,32 €/m² getrennt, gute Wohnlage gerechnet');
    }
    /* fremdes Objekt */
    const fremd = await werkzeug(tok, 'mietspiegel', { id: '00000000-0000-4000-8000-000000000000' });
    ok(fremd.erg && fremd.erg.ok === false, 'unbekannte/fremde Objekt-id: kein Ergebnis');
  } catch (e) {
    ok(false, 'Abbruch: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  } finally {
    try {
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { ok(false, 'Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
