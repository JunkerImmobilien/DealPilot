'use strict';
/* mieterhoehung-schreiben-pruefen.live.cjs · v6510
   Läuft IM Container dealpilot-backend auf STAGING (per stdin: docker exec -i dealpilot-backend node - < diese Datei), über denselben Weg
   wie /mcp (mcpRpc.bearbeiten: Rechte, Tor, Pseudonymisierung). Echte Datenbank, echte Kerne, echter PDF-Dienst (die App baut den Brief
   im Headless-Chrome des Dienstes mit der Sitzung des Nutzers), echte Ablage.
   Am Demokonto videoreihe@video-demo.dealpilot.test, Objekt MHS_OBJ (Vorgabe 2026-032, MFH mit Mietspiegel) Wohnung MHS_EINHEIT, mit einer EIGENEN, vorübergehenden Verbindung.
     1  tools/list: mieterhoehung_schreiben, stufe schreiben
     2  erster Aufruf: Rückfrage, kein PDF, keine Datei in der Ablage, kein Mietername
     3  nach dem Ja: PDF über dok_mieterhoehung, Datei im Ordner Mietverträge/Mieterhöhung, Link in DealPilot, kein Mietername
     4  Objekt unverändert (Version, Daten)
   Das PDF wird nach /tmp/mhs-live.pdf im Container geschrieben (zum Nachlesen mit pdftotext), die Datei der Ablage danach gelöscht.
   Vorübergehend (im finally Byte für Byte zurück): erfundener Absender in Einstellungen › Profil (user_settings stammdaten), falls dort
   keiner steht, und ein erfundener Mietername an der Wohnung, damit der Weg „Name nur im PDF“ messbar ist.
   Ausgabe „OK …“ / „ROT …“ / „INFO …“, zuletzt „ENDE“. Namen werden nie ausgegeben. */
const crypto = require('crypto');
const fs = require('fs');
const { query } = require('/app/src/db/pool');
const RPC = require('/app/src/services/mcpRpc');
const ABLAGE = require('/app/src/services/dateiAblage');
if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const OBJ = process.env.MHS_OBJ || '2026-032';
const EINHEIT = process.env.MHS_EINHEIT == null ? '1' : process.env.MHS_EINHEIT;
const STUFE = process.env.MHS_STUFE || 'oben';   /* 2026-032 Wohnung 1: Mittelwert der App 6,95 €/m² unter der Ist-Miete, Spielraum nur am oberen Wert */
let rid = 0;
async function rpc(z, method, params) { return RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: method, params: params || {} }, z, BASIS); }
async function werkzeug(z, name, args) {
  const r = await rpc(z, 'tools/call', { name: name, arguments: args || {} });
  const res = r.result || {};
  let erg = res.structuredContent || null;
  if (!erg) { try { erg = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { erg = {}; } }
  return { isError: res.isError, erg: erg || {}, roh: JSON.stringify(res) };
}

(async () => {
  const ids = { client: null, zugang: null, datei: null };
  const zurueck = { profil: undefined, objekt: null, uid: null };
  const FAKE = 'Paula Prüfling';
  try {
    const u = await query("SELECT id FROM users WHERE email = 'videoreihe@video-demo.dealpilot.test'");
    if (!u.rowCount) { ok(false, 'Demokonto nicht gefunden'); return; }
    const uid = u.rows[0].id;
    const o = await query("SELECT id, version, data FROM objects WHERE user_id = $1 AND seq_no = $2", [uid, OBJ]);
    if (!o.rowCount) { ok(false, 'Objekt ' + OBJ + ' nicht gefunden'); return; }
    const oid = o.rows[0].id, v0 = o.rows[0].version, d0 = JSON.stringify(o.rows[0].data);
    const d = typeof o.rows[0].data === 'string' ? JSON.parse(o.rows[0].data) : o.rows[0].data;
    const m = typeof d._mfh === 'string' ? JSON.parse(d._mfh) : (d._mfh || {});
    const namen = (m.einheiten || []).map((e) => String((e && e.mv_mieter) || '').trim()).filter((x) => x.length > 2);
    info('Objekt ' + OBJ + ', Version ' + v0 + ', ' + (m.einheiten || []).length + ' Einheiten, ' + namen.length + ' mit Mietername (Namen werden nicht ausgegeben)');
    zurueck.uid = uid;
    /* erfundener Absender, nur wenn keiner da ist */
    const sp = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [uid]);
    zurueck.profil = sp.rowCount ? JSON.stringify(sp.rows[0].wert) : null;
    let sw = sp.rowCount ? sp.rows[0].wert : null; if (typeof sw === 'string') sw = JSON.parse(sw);
    const st = (sw && (sw.settings || sw)) || {};
    if (!((st.user_company || st.user_name) && st.pdf_address)) {
      const neu = Object.assign({}, sw || {}, { settings: Object.assign({}, (sw && sw.settings) || {}, { user_name: 'Max Beispielvermieter', pdf_address: 'Musterweg 1', pdf_plz: '12345', pdf_city: 'Musterstadt' }) });
      if (sp.rowCount) await query("UPDATE user_settings SET wert = $2 WHERE user_id = $1 AND schluessel = 'stammdaten'", [uid, JSON.stringify(neu)]);
      else await query("INSERT INTO user_settings (user_id, schluessel, wert) VALUES ($1, 'stammdaten', $2)", [uid, JSON.stringify(neu)]);
      info('erfundener Absender vorübergehend im Profil');
    } else { zurueck.profil = undefined; info('Absender im Profil vorhanden'); }
    /* erfundener Mietername an der Wohnung */
    zurueck.objekt = { id: oid, data: d0 };
    const m2 = JSON.parse(JSON.stringify(m));
    const L = (m2.einheiten || []).filter((e) => e && (Number(String(e.wfl || '').replace(',', '.')) > 0 || Number(String(e.ist || '').replace(',', '.')) > 0));
    const ziel = L.find((e) => String(e.nr) === String(EINHEIT)) || null;
    if (ziel) { ziel.mv_mieter = FAKE; const d2 = Object.assign({}, d, { _mfh: typeof d._mfh === 'string' ? JSON.stringify(m2) : m2 });
      await query('UPDATE objects SET data = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1', [oid, JSON.stringify(d2)]); namen.push(FAKE); info('erfundener Mietername vorübergehend an Wohnung ' + EINHEIT); }
    const vorher = (await ABLAGE.liste(uid, oid)).length;
    const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.client = cid;
    await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Mieterhoehungsschreiben-Pruefer')", [cid]);
    const zr = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Mieterhoehungsschreiben-Pruefer', false, now()) RETURNING id", [uid, cid]);
    ids.zugang = zr.rows[0].id;
    const z = { user_id: uid, zugang_id: ids.zugang, role: 'user', zustand: {}, dokumente_lesen: false };
    await rpc(z, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pruefer', version: '1' } });

    const tl = await rpc(z, 'tools/list', {});
    const t = ((tl.result && tl.result.tools) || []).find((x) => x.name === 'mieterhoehung_schreiben');
    ok(!!t && t.inputSchema && t.inputSchema.properties.bestaetigung, 'tools/list: mieterhoehung_schreiben mit Bestätigung im Schema');
    const sauber = (s) => namen.every((nm) => s.indexOf(nm) < 0);

    const r1 = await werkzeug(z, 'mieterhoehung_schreiben', Object.assign({ id: oid, stufe: STUFE }, EINHEIT ? { einheit: EINHEIT } : {}));
    const e1 = r1.erg;
    const nach1 = (await ABLAGE.liste(uid, oid)).length;
    ok(e1.bestaetigung_noetig === true && e1.naechster_aufruf && nach1 === vorher, 'erster Aufruf: Rückfrage, keine Datei angelegt');
    const vs = e1.vorschau && (e1.vorschau.ergebnis || e1.vorschau);
    const V = vs && (vs.vorschau || vs);
    info('Rückfrage: ' + String(e1.frage || e1.hinweis || '').slice(0, 300) + ' | ' + r1.roh.slice(0, 300));
    ok(sauber(r1.roh), 'Rückfrage ohne Mieternamen');

    const t0 = Date.now();
    const r2 = await werkzeug(z, e1.naechster_aufruf.name, e1.naechster_aufruf.arguments);
    const e2 = r2.erg;
    info('nach dem Ja: ' + Math.round((Date.now() - t0) / 1000) + ' s, ok=' + e2.ok + ', abgelegt=' + e2.abgelegt + ', ' + (e2.groesse_kb || 0) + ' KB, Hinweis: ' + String(e2.hinweis || '').slice(0, 160));
    info('im Schreiben: ' + e2.verlangt_monat + ' € ab ' + e2.wirksam_ab + (e2.abweichung ? ' | ABWEICHUNG: ' + e2.abweichung : ' (gleich der Rückfrage)'));
    ok(e2.ok === true && e2.abgelegt === true && /zu=datei/.test(e2.link || ''), 'nach dem Ja: PDF erstellt, in der Ablage, Link in DealPilot');
    ok(sauber(r2.roh) && sauber(String(e2.dateiname || '')), 'Ergebnis und Dateiname ohne Mieternamen');
    ids.datei = e2.datei_id || null;
    if (ids.datei) {
      const zeile = (await ABLAGE.liste(uid, oid)).find((x) => String(x.id) === String(ids.datei));
      ok(zeile && zeile.ordner === 'Mietverträge/Mieterhöhung' && zeile.mime === 'application/pdf', 'Ablage: Ordner Mietverträge/Mieterhöhung, PDF (' + (zeile ? zeile.name : '') + ')');
      const h = await ABLAGE.holen(uid, ids.datei);
      const puffer = h && (h.puffer || h.inhalt || h.buffer || h.daten);
      if (Buffer.isBuffer(puffer)) { fs.writeFileSync('/tmp/mhs-live.pdf', puffer); info('PDF nach /tmp/mhs-live.pdf (' + puffer.length + ' B), Name im PDF wird lokal mit pdftotext geprüft'); }
      else info('PDF nicht lesbar (holen liefert ' + Object.keys(h || {}).join(',') + ')');
      fs.writeFileSync('/tmp/mhs-live.json', JSON.stringify({ verlangt_monat: e2.verlangt_monat, heute_monat: e2.heute_monat, zustimmung_bis: e2.zustimmung_bis, wirksam_ab: e2.wirksam_ab, namen_anzahl: namen.length }));
    }

  } catch (e) {
    ok(false, 'Fehler: ' + (e && e.message));
  } finally {
    try { if (ids.datei) { const u = await query("SELECT id FROM users WHERE email = 'videoreihe@video-demo.dealpilot.test'"); await ABLAGE.loeschen(u.rows[0].id, ids.datei); info('Datei der Ablage wieder gelöscht'); } } catch (e) { ok(false, 'Aufräumen Datei: ' + e.message); }
    try {
      if (zurueck.objekt) { await query('UPDATE objects SET data = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1', [zurueck.objekt.id, zurueck.objekt.data]);
        const o3 = await query('SELECT data FROM objects WHERE id = $1', [zurueck.objekt.id]); ok(JSON.stringify(o3.rows[0].data) === zurueck.objekt.data, 'Objektdaten zurückgesetzt (Byte für Byte)'); }
      if (zurueck.profil !== undefined) {
        if (zurueck.profil === null) await query("DELETE FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [zurueck.uid]);
        else await query("UPDATE user_settings SET wert = $2 WHERE user_id = $1 AND schluessel = 'stammdaten'", [zurueck.uid, zurueck.profil]);
        info('Profil zurückgesetzt');
      }
    } catch (e) { ok(false, 'Zurücksetzen: ' + e.message); }
    try { if (ids.zugang) await query('DELETE FROM mcp_zugaenge WHERE id = $1', [ids.zugang]); if (ids.client) await query('DELETE FROM mcp_clients WHERE client_id = $1', [ids.client]); info('Verbindung abgeräumt'); } catch (e) { ok(false, 'Aufräumen Verbindung: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
