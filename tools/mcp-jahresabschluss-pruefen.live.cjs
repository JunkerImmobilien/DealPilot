'use strict';
/* mcp-jahresabschluss-pruefen.live.cjs · v6030
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-jahresabschluss-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Anmeldung (OAuth + PKCE über die öffentliche Adresse), eigenes Testkonto @mcp-jahr-pruefer.dealpilot.test
   (is_test_user, kein Login) mit Pro-Testphase, ein Bestandsobjekt mit erfundenen Werten (Plan, Jahresbuch, Steuerjahre).
   Prüft steuer_verlauf, objekt_cockpit, jahresabschluss, Festschreiben mit Einmal-Bestätigung und das Hochladen im Fenster über die
   öffentliche Fenster-Route (CORS, Schlüsselpflicht, Typ, Größe, einmal, Ablage im Objekt mit Jahr). Räumt im finally ab. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const Z = require('/app/src/services/mcpZugang');
const objectService = require('/app/src/services/objectService');
const ablage = require('/app/src/services/dateiAblage');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-jahr-pruefer.dealpilot.test';
const RUECK = 'http://127.0.0.1:9/cb';
const HERKUNFT = 'https://0123456789abcdef0123456789abcdef.claudemcpcontent.com';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };
const HEUTE = new Date().getFullYear(), VJ = HEUTE - 1;

async function json(pfad, opts) {
  const r = await fetch(BASIS + pfad, opts || {});
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) { j = { _text: t.slice(0, 200) }; }
  return { status: r.status, j: j, h: r.headers };
}
function form(o) { return { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() }; }
function pkce() { const v = crypto.randomBytes(48).toString('base64url'); return { v: v, c: crypto.createHash('sha256').update(v).digest('base64url') }; }
let rpcId = 0;
async function rpc(token, method, params) {
  return json('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: method, params: params || {} }) });
}
async function ruf(token, name, args) { const r = await rpc(token, 'tools/call', { name: name, arguments: args || {} }); return (r.j && r.j.result) || {}; }
const sc = (r) => r.structuredContent || (() => { try { return JSON.parse(r.content[r.content.length - 1].text); } catch (e) { return {}; } })();
/* Minimales PDF mit einer Zeile */
function pdf(zeilen) {
  const inhalt = 'BT /F1 11 Tf 14 TL 50 790 Td ' + zeilen.map((z) => '(' + z + ') Tj T*').join(' ') + ' ET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [4 0 R] /Count 1 >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>',
    '<< /Length ' + Buffer.byteLength(inhalt, 'latin1') + ' >>\nstream\n' + inhalt + '\nendstream'];
  let out = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(Buffer.byteLength(out, 'latin1')); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const x = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 6\n0000000000 65535 f \n' + off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}
function fenster(meta, pfad, opt) {
  opt = opt || {};
  const h = Object.assign({}, opt.ohneHerkunft ? {} : { Origin: opt.herkunft || HERKUNFT }, opt.ohneSchluessel ? {} : { 'X-DP-Fenster': opt.schluessel || meta.schluessel });
  return fetch(meta.url + (pfad || ''), { method: opt.method || 'GET', headers: h, body: opt.body }).then(async (r) => {
    let j = null; try { j = await r.json(); } catch (e) { j = null; }
    return { status: r.status, j: j, acao: r.headers.get('access-control-allow-origin'), acac: r.headers.get('access-control-allow-credentials') };
  });
}
function dateienForm(liste) { const fd = new FormData(); liste.forEach((d) => fd.append('dateien', new Blob([d.puffer], { type: d.mime }), d.name)); return fd; }

(async () => {
  try {
    const u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'MCP Jahr Prüfer', true, now()) RETURNING id", ['a' + DOM])).rows[0].id;
    ids.users.push(u);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-jahr-pruefer')", [u]);
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    const D = { str: 'Jahresweg', hnr: '5', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '80', kp: '200000', nkm: '700', d1: '160000', d1z: '3,5', d1t: '2', d1_bindj: '10',
      kaufdat: (HEUTE - 4) + '-03-15', halter: 'privat', _deal_won: true, geb_ant: '80', afa_satz: '2', hg_ul: '180', hg_nul: '70', _dealpilot_score: 64,
      _ankauf: { kurz: { _kpis_bmy: 4.2 }, plan: [{ cal: VJ, nkm_y: 8568, cfop_y: 1100, rs: 148000 }] },
      _jahre: { [String(VJ)]: { nkm_j: '8400', rs_ist: 147500, steuer_status: 'erklaert' } } };
    const o = (await objectService.create(u, { data: D, aiAnalysis: null, photos: [] })).id;
    const TR = [[HEUTE - 3, 8400, -4200, 1764, 5600], [HEUTE - 2, 8500, -1000, 420, 5400], [VJ, 8568, 300, -126, 5200]];
    for (const t of TR) {
      await query('INSERT INTO tax_records (user_id, object_id, year, base_income, einnahmen_vv, einnahmen_km, schuldzinsen, afa, immo_result, refund) VALUES ($1,$2,$3,50000,$4,$4,$5,3200,$6,$7)',
        [u, o, t[0], t[1], t[4], t[2], t[3]]);
    }
    info('Testkonto (Pro-Testphase, Vorschau), ein Bestandsobjekt und drei Steuerjahre angelegt');
    const reg = await json('/oauth2/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'MCP-Jahr-Prüfer', redirect_uris: [RUECK] }) });
    const clientId = reg.j.client_id; ids.clients.push(clientId);
    const p = pkce();
    const a = await fetch(BASIS + '/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: RUECK,
      code_challenge: p.c, code_challenge_method: 'S256', state: 'st1', scope: 'dealpilot', resource: BASIS + '/mcp' }), { redirect: 'manual' });
    const anfrage = decodeURIComponent((/#a=([^&]+)/.exec(a.headers.get('location') || '') || [])[1] || '');
    const e = await Z.erlauben(u, anfrage, { bestimmungen: true, dokumente: true });
    const code = new URL(e.weiter).searchParams.get('code');
    const tok = (await json('/oauth2/token', form({ grant_type: 'authorization_code', code: code, redirect_uri: RUECK, client_id: clientId, code_verifier: p.v }))).j.access_token;
    ok(!!tok, 'Anmeldung über OAuth mit PKCE');

    const tools = ((await rpc(tok, 'tools/list')).j.result || {}).tools || [];
    ok(['steuer_verlauf', 'objekt_cockpit', 'jahresabschluss', 'jahresabschluss_festschreiben'].every((n) => tools.some((x) => x.name === n)), 'tools/list: die vier neuen Werkzeuge');
    const hl = tools.find((x) => x.name === 'unterlagen_hochladen');
    ok(hl && hl._meta && /hochladen-v6[0-9]{2}0/.test(hl._meta.ui.resourceUri), 'unterlagen_hochladen mit Hochlade-Ansicht');
    const rr = await rpc(tok, 'resources/read', { uri: hl._meta.ui.resourceUri });
    ok(rr.j.result && JSON.stringify(rr.j.result.contents[0]._meta.ui.csp.connectDomains) === JSON.stringify([new URL(BASIS).origin]), 'Hochlade-Ansicht: connectDomains = ' + new URL(BASIS).origin);

    const sv = sc(await ruf(tok, 'steuer_verlauf', { id: o }));
    ok(sv.ok && sv.jahre.length === 3 && sv.jahre.every((r, i) => r.einnahmen === TR[i][1] && r.ergebnis_vv === TR[i][2] && r.steuerwirkung === TR[i][3]) && sv.wendepunkt === VJ,
      'steuer_verlauf == tax_records (3 Jahre, Wendepunkt ' + sv.wendepunkt + ')');
    const oc = sc(await ruf(tok, 'objekt_cockpit', { id: o }));
    const jv = (oc.jahre || []).find((x) => x.jahr === VJ);
    ok(oc.ok && jv && jv.miete_plan === 8568 && jv.miete_ist === 8400 && jv.restschuld_abweichung === -500 && oc.hausgeld && oc.hausgeld.plan_monat.gesamt === 250, 'objekt_cockpit: Plan gegen Ist und Hausgeld');
    const ja = sc(await ruf(tok, 'jahresabschluss', { jahr: VJ }));
    const o1 = (ja.objekte || [])[0] || {};
    ok(ja.ok && ja.anzahl === 1 && o1.id === o && (o1.schritte || []).length === 5 && (o1.unterlagen_fehlen || []).length > 0 && o1.hochladen.argumente.jahr === VJ,
      'jahresabschluss: ein Objekt, fünf Schritte, ' + (o1.unterlagen_fehlen || []).length + ' fehlende Unterlagen, Hochlade-Weg');

    /* Festschreiben */
    const f0 = sc(await ruf(tok, 'jahresabschluss_festschreiben', { id: o, jahr: VJ, schritte: ['miete', 'steuer'] }));
    let d0 = (await query('SELECT data FROM objects WHERE id = $1', [o])).rows[0].data;
    ok(f0.bestaetigung_noetig === true && !(d0._jahre[String(VJ)].fest), 'Festschreiben ohne Bestätigung: nichts geschrieben');
    const f1 = sc(await ruf(tok, f0.naechster_aufruf.name, f0.naechster_aufruf.arguments));
    d0 = (await query('SELECT data FROM objects WHERE id = $1', [o])).rows[0].data;
    const jb = d0._jahre[String(VJ)];
    ok(f1.ok === true && jb.fest && jb.fest.miete && jb.fest.steuer && !jb.fest.wert && jb.nkm_j === '8400' && jb.fest_protokoll.length === 1, 'mit Bestätigung: Miete und Steuer festgeschrieben, Jahresbuch unverändert, Protokoll');
    const fh = sc(await ruf(tok, 'jahresabschluss_festschreiben', { id: o, jahr: HEUTE }));
    ok(fh.ok === false && /vergangene/.test(fh.hinweis || JSON.stringify(fh)), 'laufendes Jahr: abgewiesen');

    /* Hochladen im Fenster */
    const h0 = sc(await ruf(tok, 'unterlagen_hochladen', { id: o, jahr: VJ }));
    const h1r = await ruf(tok, h0.naechster_aufruf.name, h0.naechster_aufruf.arguments);
    const H = sc(h1r), M = h1r._meta && h1r._meta['dealpilot/hochladen'];
    ok(H.ok && H.im_fenster && M && M.url === BASIS + '/api/v1/mcp-einlesen/fenster' && JSON.stringify(H).indexOf(M.schluessel) < 0, 'unterlagen_hochladen: Fenster-Schlüssel nur in _meta');
    const opt = await fenster(M, '/dateien', { method: 'OPTIONS' });
    ok(opt.status === 204 && opt.acao === HERKUNFT && !opt.acac, 'OPTIONS aus der Sandbox des Hosts: 204, Allow-Origin genau dieser Ursprung, keine Credentials');
    ok((await fenster(M, '', { ohneHerkunft: true })).status === 403 && (await fenster(M, '', { herkunft: 'https://boese.example' })).status === 403, 'ohne bzw. mit fremder Herkunft: 403');
    ok((await fenster(M, '', { ohneSchluessel: true })).status === 404 && (await fenster(M, '', { schluessel: 'x'.repeat(43) })).status === 404, 'ohne bzw. mit falschem Schlüssel: 404');
    const g = await fenster(M, '');
    ok(g.status === 200 && g.j.status === 'wartet' && g.j.jahr === VJ && g.j.max_dateien === 10 && g.j.max_mb === 20, 'Stand: wartet, Jahr, 10 Dateien, 20 MB');
    const zip = await fenster(M, '/dateien', { method: 'POST', body: dateienForm([{ name: 'a.zip', mime: 'application/zip', puffer: Buffer.from('PK') }]) });
    ok(zip.status === 400, 'nur ZIP: 400, Schlüssel gilt weiter');
    const gross = await fenster(M, '/dateien', { method: 'POST', body: dateienForm([{ name: 'gross.pdf', mime: 'application/pdf', puffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(21 * 1024 * 1024, 32)]) }]) });
    ok(gross.status === 413, 'größer als 20 MB: 413');
    const RECHNUNG = pdf(['Rechnung Nr. 4711', 'Musterhandwerk GmbH, Musterweg 1, 32052 Herford', 'Rechnungsdatum: 12.05.' + VJ, 'Leistung: Reparatur Heizung Jahresweg 5', 'Betrag brutto: 595,00 EUR']);
    const up = await fenster(M, '/dateien', { method: 'POST', body: dateienForm([{ name: 'Rechnung-Heizung.pdf', mime: 'application/pdf', puffer: RECHNUNG }]) });
    ok(up.status === 202 && up.acao === HERKUNFT, 'PDF aus dem Fenster: 202');
    const zwei = await fenster(M, '/dateien', { method: 'POST', body: dateienForm([{ name: 'r2.pdf', mime: 'application/pdf', puffer: RECHNUNG }]) });
    ok(zwei.status === 410, 'zweites Hochladen: 410 (einmal)');
    let st = null; const t0 = Date.now();
    while (Date.now() - t0 < 120000) { st = await fenster(M, ''); if (st.j && (st.j.status === 'fertig' || st.j.status === 'fehler')) break; await new Promise((r) => setTimeout(r, 2000)); }
    ok(st && st.j && st.j.status === 'fertig', 'gelesen in ' + Math.round((Date.now() - t0) / 1000) + ' s: ' + ((st && st.j && st.j.dateien) || []).map((d) => d.name + '=' + d.art + ' (' + d.ablage + ', ' + d.ordner + ')').join(', '));
    const dat = await query('SELECT object_id, ordner, quelle, meta FROM dateien WHERE user_id = $1 AND deleted_at IS NULL', [u]);
    const da = dat.rows[0];
    ok(da && String(da.object_id) === String(o) && da.quelle === 'claude' && Number((da.meta || {}).jahr) === VJ, 'Original in der Ablage DES OBJEKTS, Jahr ' + (da && da.meta && da.meta.jahr) + ', Ordner ' + (da && da.ordner));
    const link = await json('/api/v1/mcp-einlesen/' + encodeURIComponent((/#t=(.+)$/.exec(H.link) || [])[1] || '') + '/dateien', { method: 'POST' });
    ok(link.status === 401, 'Hochlade-Seite verlangt weiter die Anmeldung (401 ohne)');
  } catch (e) {
    console.log('ROT Ausnahme: ' + String((e && e.stack) || e).slice(0, 400));
  } finally {
    try {
      for (const u of ids.users) { try { await ablage.kontoLeeren(u); } catch (e) { /* */ } }
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
