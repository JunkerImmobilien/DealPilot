'use strict';
/* mcp-mietpotenzial-pruefen.live.cjs · v6460
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-mietpotenzial-pruefen.mjs --live, per stdin) über denselben Weg wie /mcp
   (mcpRpc.bearbeiten: Rechte, Tor, Pseudonymisierung, Ansicht). Echte Datenbank, echte Kerne, echte Mietspiegel-Route.
   Am Demokonto videoreihe@video-demo.dealpilot.test, Objekt 2026-039 (MFH Musterweg 3), mit einer EIGENEN, vorübergehenden Verbindung
   (mcp_clients, mcp_zugaenge), die im finally abgeräumt wird.
   1  tools/list und resources/read: Ansicht ui://dealpilot/mietpotenzial-v6460.html an beiden Werkzeugen
   2  mietpotenzial_objekt am MFH: je Einheit eine Karte, Summe gleich der Mietleiter, keine Mieternamen
   3  mietpotenzial_portfolio: nur Bestand, Sortierung, Filter jetzt möglich
   4  Schreibtest: Übernehmen = mieterhoehung_eintragen, erst Rückfrage (nichts geschrieben), nach dem Ja genau ein Eintrag, danach
      die Objektdaten Byte für Byte zurückgesetzt (Version zählt weiter, damit offene Fenster der App neu laden).
   Ausgabe „OK …“ / „ROT …“ / „INFO …“, zuletzt „ENDE“. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const RPC = require('/app/src/services/mcpRpc');
if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const URI = 'ui://dealpilot/mietpotenzial-v6460.html';
const STRICH = /[–—;]/;
let rid = 0;
async function rpc(z, method, params) { return RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: method, params: params || {} }, z, BASIS); }
async function werkzeug(z, name, args) {
  const r = await rpc(z, 'tools/call', { name: name, arguments: args || {} });
  const res = r.result || {};
  let erg = res.structuredContent || null;
  if (!erg) { try { erg = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { erg = {}; } }
  return { isError: res.isError, erg: erg || {}, text: res.content && res.content[0] ? res.content[0].text : '', roh: JSON.stringify(res) };
}
function texte(o, aus) { aus = aus || []; if (typeof o === 'string') aus.push(o); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'link' && k !== 'url') texte(o[k], aus); }); return aus; }

(async () => {
  const ids = { client: null, zugang: null };
  let sicherung = null;
  try {
    const u = await query("SELECT id FROM users WHERE email = 'videoreihe@video-demo.dealpilot.test'");
    if (!u.rowCount) { ok(false, 'Demokonto nicht gefunden'); return; }
    const uid = u.rows[0].id;
    const o = await query("SELECT id, seq_no, version, data FROM objects WHERE user_id = $1 AND seq_no = '2026-039'", [uid]);
    if (!o.rowCount) { ok(false, 'Objekt 2026-039 nicht gefunden'); return; }
    const oid = o.rows[0].id;
    sicherung = { data: JSON.stringify(o.rows[0].data), version: o.rows[0].version };
    const d0 = typeof o.rows[0].data === 'string' ? JSON.parse(o.rows[0].data) : o.rows[0].data;
    info('Objekt 2026-039: ' + [d0.str, d0.hnr, d0.plz, d0.ort].join(' ') + ', ' + d0.objart + ', Version ' + sicherung.version + ', Bestand ' + (d0._deal_won === true || d0._deal_won === 'true'));
    const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.client = cid;
    await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Mietpotenzial-Prüfer')", [cid]);
    const zr = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Mietpotenzial-Prüfer', false, now()) RETURNING id", [uid, cid]);
    ids.zugang = zr.rows[0].id;
    const z = { user_id: uid, zugang_id: ids.zugang, role: 'user', zustand: {}, dokumente_lesen: false };

    /* 1 · Liste und Ansicht */
    const tl = await rpc(z, 'tools/list', {});
    const tools = (tl.result && tl.result.tools) || [];
    const mit = ['mietpotenzial_objekt', 'mietpotenzial_portfolio'].map((n) => tools.find((t) => t.name === n));
    ok(mit.every((t) => t && t._meta && t._meta.ui && t._meta.ui.resourceUri === URI), 'tools/list: beide Werkzeuge mit Ansicht ' + URI + ' (' + tools.length + ' Werkzeuge)');
    const rr = await rpc(z, 'resources/read', { uri: URI });
    const c = rr.result && rr.result.contents && rr.result.contents[0];
    ok(c && /profile=mcp-app/.test(c.mimeType) && /DealPilot Mietpotenzial/.test(c.text) && /id="dp-stil"/.test(c.text), 'resources/read: Ansicht ausgeliefert (' + (c ? c.text.length : 0) + ' Zeichen)');
    const ini = await rpc(z, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pruefer', version: '1' } });
    ok(ini.result && Number(ini.result.serverInfo.version) >= 6460, 'initialize: Server-Fassung ' + (ini.result && ini.result.serverInfo.version));

    /* 2 · Objekt */
    const a = await werkzeug(z, 'mietpotenzial_objekt', { id: oid });
    const e = a.erg;
    ok(!a.isError && e.ok === true && e.art === 'mietpotenzial' && Array.isArray(e.einheiten) && e.einheiten.length >= 1, 'mietpotenzial_objekt: ' + (e.einheiten || []).length + ' Einheiten, MFH ' + e.mfh);
    (e.einheiten || []).forEach((k) => info(k.titel + (k.lage ? ' ' + k.lage : '') + ': ' + (k.wfl_m2 || '?') + ' m², heute ' + k.ist_monat + ' €, zulässig ' + k.zulaessig_monat + ' €, +'
      + k.potenzial_monat + ' €/Monat, Kappung ' + k.kappung_pct + ' %, ' + (k.termin_text || 'kein Termin') + ', Farbe ' + k.farbe + (k.vorgemerkt ? ', vorgemerkt' : '')));
    info('Summe: +' + e.summe.potenzial_monat + ' €/Monat, +' + e.summe.potenzial_jahr + ' €/Jahr, jetzt möglich ' + e.summe.jetzt_moeglich + ' (+' + e.summe.jetzt_monat + ' €)');
    const ml = await werkzeug(z, 'mieterhoehung_berechnen', { id: oid });
    ok(ml.erg.summe && ml.erg.summe.zulaessig_monat === e.summe.zulaessig_monat && ml.erg.summe.ist_monat === e.summe.ist_monat, 'Summe gleich der Mietleiter (' + e.summe.zulaessig_monat + ' €)');
    const m = typeof d0._mfh === 'string' ? JSON.parse(d0._mfh) : (d0._mfh || {});
    const namen = (m.einheiten || []).map((x) => [x.mieter, x.mieter_name, x.name, x.mieterName].filter((v) => typeof v === 'string' && v.trim().length > 2)).reduce((s, l) => s.concat(l), []);
    ok(!namen.some((nm) => a.roh.indexOf(nm) >= 0), 'kein Mietername in der Antwort (' + namen.length + ' Namen am Objekt geprüft)');
    const st = texte(e).filter((t) => STRICH.test(t));
    ok(!st.length, 'Kundentexte ohne „–“ und „;“' + (st.length ? ': ' + st[0].slice(0, 100) : ''));
    ok(/Investoren-Hochrechnung/.test(e.kennzeichnung) && /keine Rechtsberatung/.test(e.rechtlich) && /## Mietpotenzial/.test(a.text), 'Kennzeichnung, Hinweis, Markdown');

    /* 3 · Portfolio */
    const p = await werkzeug(z, 'mietpotenzial_portfolio', {});
    ok(!p.isError && p.erg.ok === true && p.erg.objekte_im_bestand >= 1, 'mietpotenzial_portfolio: ' + p.erg.objekte_im_bestand + ' Objekte im Bestand, ' + p.erg.objekte_gerechnet + ' gerechnet, '
      + (p.erg.einheiten || []).length + ' Einheiten mit Potenzial, +' + (p.erg.summe && p.erg.summe.potenzial_monat) + ' €/Monat');
    const pl = p.erg.einheiten || [];
    ok(pl.every((k, i) => i === 0 || pl[i - 1].potenzial_monat >= k.potenzial_monat), 'sortiert nach Potenzial');
    const pj = await werkzeug(z, 'mietpotenzial_portfolio', { nur_jetzt: true, sortieren: 'termin' });
    ok((pj.erg.einheiten || []).every((k) => k.jetzt_moeglich), 'Filter jetzt möglich: ' + (pj.erg.einheiten || []).length + ' Einheiten');

    /* 4 · Schreibtest nur hier, danach zurücksetzen */
    const k = (e.einheiten || []).find((x) => x.setzen);
    if (!k) { info('keine Einheit mit Übernehmen, Schreibtest entfällt'); }
    else {
      const args = { id: oid, auf: k.setzen.auf }; if (k.setzen.einheit) args.einheit = k.setzen.einheit; if (k.setzen.datum) args.datum = k.setzen.datum;
      const r1 = await werkzeug(z, 'mieterhoehung_eintragen', args);
      const v1 = (await query('SELECT version FROM objects WHERE id = $1', [oid])).rows[0].version;
      ok(r1.erg.bestaetigung_noetig === true && r1.erg.naechster_aufruf && v1 === sicherung.version, 'Übernehmen ' + k.titel + ': Rückfrage („' + String(r1.erg.frage || '').slice(0, 140) + '“), nichts geschrieben');
      const r0 = await werkzeug(z, 'mieterhoehung_eintragen', Object.assign({}, args, { auf: k.setzen.auf + 1 }));
      ok(!r0.erg.naechster_aufruf && /höchstens/.test(String(r0.erg.hinweis || (r0.erg.vorschau && JSON.stringify(r0.erg.vorschau)) || '')) , 'über der zulässigen Miete: abgewiesen');
      const r2 = await werkzeug(z, 'mieterhoehung_eintragen', r1.erg.naechster_aufruf.arguments);
      const nach = (await query('SELECT version, data FROM objects WHERE id = $1', [oid])).rows[0];
      const dn = typeof nach.data === 'string' ? JSON.parse(nach.data) : nach.data;
      const mn = typeof dn._mfh === 'string' ? JSON.parse(dn._mfh) : dn._mfh;
      const neu = k.setzen.einheit ? (mn.einheiten || []).reduce((s, x) => s.concat(x.erhoehungen || []), []).filter((x) => x.quelle === 'mcp') : (dn._erhoehungen || []).filter((x) => x.quelle === 'mcp');
      ok(r2.erg.ok === true && nach.version === sicherung.version + 1 && neu.length === 1 && neu[0].auf === k.setzen.auf, 'nach dem Ja: genau ein Eintrag (' + (neu[0] && neu[0].von) + ' → ' + (neu[0] && neu[0].auf) + ' € ab ' + (neu[0] && neu[0].datum) + ')');
      const r3 = await werkzeug(z, 'mieterhoehung_eintragen', r1.erg.naechster_aufruf.arguments);
      const v3 = (await query('SELECT version FROM objects WHERE id = $1', [oid])).rows[0].version;
      ok(r3.erg.ok !== true && v3 === nach.version, 'derselbe Token zweimal: nichts geschrieben');
      const a2 = await werkzeug(z, 'mietpotenzial_objekt', { id: oid });
      const k2 = (a2.erg.einheiten || []).find((x) => x.titel === k.titel);
      ok(k2 && k2.vorgemerkt && !k2.setzen, 'Ansicht danach: ' + k.titel + ' vorgemerkt, kein zweites Übernehmen');
    }
  } catch (x) {
    ok(false, 'Fehler: ' + String(x && x.stack || x).slice(0, 400));
  } finally {
    try {
      if (sicherung) {
        const o = await query("SELECT id FROM objects o JOIN users u ON u.id = o.user_id WHERE u.email = 'videoreihe@video-demo.dealpilot.test' AND o.seq_no = '2026-039'");
        const w = await query('UPDATE objects SET data = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1 RETURNING version', [o.rows[0].id, sicherung.data]);
        const g = await query('SELECT data FROM objects WHERE id = $1', [o.rows[0].id]);
        ok(JSON.stringify(g.rows[0].data) === JSON.stringify(JSON.parse(sicherung.data)), 'Objektdaten zurückgesetzt (Version jetzt ' + w.rows[0].version + ')');
      }
      if (ids.zugang) await query('DELETE FROM mcp_zugaenge WHERE id = $1', [ids.zugang]);
      if (ids.client) await query('DELETE FROM mcp_clients WHERE client_id = $1', [ids.client]);
      info('vorübergehende Verbindung abgeräumt');
    } catch (x) { ok(false, 'Aufräumen: ' + String(x && x.message || x)); }
    console.log('ENDE');
    process.exit(0);
  }
})();
