'use strict';
/* mcp-werkzeuge-pruefen.live.cjs · v6000
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-werkzeuge-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Module. Legt zwei Testkonten @mcp-weitere-pruefer.dealpilot.test (is_test_user, kein Login) mit
   Objekten an, ruft die Werkzeuge aus services/mcp/weitere.js über mcpWerkzeuge.aufrufen (derselbe Weg wie tools/call nach
   der Rechteprüfung) und räumt im finally alles ab. Ausgabe je Punkt: "OK …" oder "ROT …". */
const { query } = require('/app/src/db/pool');
const objectService = require('/app/src/services/objectService');
const W = require('/app/src/services/mcpWerkzeuge');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const DOM = '@mcp-weitere-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = [];
async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Weitere Prüfer ' + kurz.toUpperCase()]);
  ids.push(r.rows[0].id); return r.rows[0].id;
}
async function objekt(uid, data) { return (await objectService.create(uid, { data: data, aiAnalysis: null, photos: [] })).id; }
const z = (uid) => ({ user_id: uid, zugang_id: null, zustand: {} });
async function rufe(uid, name, args) { const r = await W.aufrufen(z(uid), name, args || {}, 'https://app.staging.dealpilot.immo'); return r.ergebnis || {}; }
/* v6020 · nach dem Ja: genau naechster_aufruf der Rückfrage (Einmal-Token) */
async function ja(uid, r) { return r && r.naechster_aufruf ? rufe(uid, r.naechster_aufruf.name, r.naechster_aufruf.arguments) : { ok: false, kein_naechster_aufruf: true }; }
async function daten(id) { const r = await query('SELECT data, version FROM objects WHERE id = $1', [id]); const d = r.rows[0].data; return { d: typeof d === 'string' ? JSON.parse(d) : d, v: r.rows[0].version }; }

(async () => {
  try {
    const u1 = await nutzer('a'), u2 = await nutzer('b');
    const basis = { str: 'Prüferweg', hnr: '5', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: '480000', nkm: '3150', baujahr: '1972',
      d1: '384000', d1z: '3,8', d1t: '2', d1_bindj: '10', bank_inst: 'Prüferbank', hg_nul: '1600', geb_ant: '80', _deal_won: true,
      _mfh: { einheiten: [{ nr: 1, lage: 'EG', wfl: '70', ist: '520', mv_mieter: 'Testmieter Eins' }, { nr: 2, lage: 'OG', wfl: '65', status: 'leer' }] } };
    const o1 = await objekt(u1, basis);
    const o1b = await objekt(u1, Object.assign({}, basis, { str: 'Prüferweg', _deal_won: false, _mfh: undefined }));
    const o2 = await objekt(u2, { str: 'Fremdstraße', hnr: '1', plz: '32052', ort: 'Herford', objart: 'ETW', kp: '200000', d1: '150000', d1z: '4' });
    info('Testkonten und Objekte angelegt');

    for (const name of ['finanzierung_lesen', 'bewirtschaftung_lesen', 'einheiten_lesen', 'sanierung_lesen']) {
      const r = await rufe(u1, name, { id: o2 });
      ok(r.ok === false && r.gefunden === false, name + ': Objekt von Konto 2 für Konto 1 nicht lesbar');
      const e = await rufe(u1, name, { id: o1 });
      ok(e.ok === true, name + ': eigenes Objekt lesbar');
    }
    let r = await rufe(u1, 'finanzierung_lesen', { id: o1 });
    ok(r.darlehen && r.darlehen[0].summe_eur === 384000 && r.darlehen[0].zins_pct === 3.8, 'finanzierung_lesen: 384.000 € zu 3,8 % aus der echten Datenbank');
    r = await rufe(u1, 'einheiten_lesen', { id: o1 });
    ok(r.anzahl === 2 && r.leer === 1, 'einheiten_lesen: 2 Einheiten, 1 leer');
    r = await rufe(u1, 'duplikate_finden', {});
    ok(r.gruppen === 1 && r.doppelte[0].anzahl === 2, 'duplikate_finden: doppelte Anschrift von Konto 1 erkannt');
    r = await rufe(u2, 'duplikate_finden', {});
    ok(r.gruppen === 0 && r.geprueft === 1, 'duplikate_finden: Konto 2 sieht nur sein eines Objekt');
    r = await rufe(u1, 'track_record_lesen', {});
    ok(r.anzahl === 1, 'track_record_lesen: ein gewonnenes Objekt');
    r = await rufe(u1, 'steuerzeitraeume_lesen', {});
    ok(r.ok === true && r.anzahl === 0, 'steuerzeitraeume_lesen: Testkonto ohne Zeitraum');
    r = await rufe(u1, 'aufgaben_lesen', {});
    ok(r.ok === true && Array.isArray(r.aufgaben_vom_partner), 'aufgaben_lesen: läuft ohne Partner');
    r = await rufe(u1, 'vermoegen_lesen', {});
    ok(r.ok === false && r.gesperrt === 'vorschau', 'vermoegen_lesen: Testkonto ohne Vorschau-Freigabe gesperrt');

    /* Schreiben zweistufig */
    const v0 = await daten(o1);
    r = await rufe(u1, 'finanzierung_aendern', { id: o1, aenderungen: { zins_pct: 4.1 }, bestaetigt: true });
    let v1 = await daten(o1);
    ok(r.bestaetigung_noetig === true && v1.v === v0.v && v1.d.d1z === '3,8', 'finanzierung_aendern: bestaetigt ohne Rückfrage speichert nicht (Version und Wert unverändert)');
    r = await ja(u1, r);
    v1 = await daten(o1);
    ok(r.ok === true && v1.d.d1z === '4,1' && v1.v === v0.v + 1, 'finanzierung_aendern: nach Rückfrage gespeichert, Version +1');
    r = await rufe(u2, 'finanzierung_aendern', { id: o1, aenderungen: { zins_pct: 9 }, bestaetigt: true });
    ok((r.gefunden === false || r.bestaetigung_noetig !== true) && (await daten(o1)).d.d1z === '4,1', 'finanzierung_aendern: Konto 2 ändert Objekt von Konto 1 nicht');
    r = await rufe(u1, 'objekt_status_aendern', { id: o1b, status: 'verloren', bestaetigt: true });
    ok(r.bestaetigung_noetig === true && !(await daten(o1b)).d._deal_lost, 'objekt_status_aendern: erst Rückfrage');
    r = await ja(u1, r);
    ok(r.ok === true && (await daten(o1b)).d._deal_lost === true, 'objekt_status_aendern: nach Rückfrage Verloren');
    const vf = await daten(o1);
    r = await rufe(u1, 'felder_aendern', { id: o1, felder: { wfl: '430' }, bestaetigt: true });
    ok(r.bestaetigung_noetig === true && (await daten(o1)).d.wfl === '420' && (await daten(o1)).v === vf.v, 'felder_aendern: belegtes Feld nicht beim ersten Aufruf überschrieben');
    r = await ja(u1, r);
    ok(r.ok === true && String((await daten(o1)).d.wfl) === '430', 'felder_aendern: nach gezeigter Rückfrage überschrieben');
    const prot = await query('SELECT count(*)::int AS n FROM mcp_protokoll WHERE user_id = ANY($1::uuid[])', [ids]);
    info('Protokollzeilen der Testkonten: ' + prot.rows[0].n + ' (Werkzeug direkt gerufen, ohne mcpRpc)');
  } catch (e) {
    ok(false, 'Abbruch: ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    try {
      if (ids.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { ok(false, 'Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
