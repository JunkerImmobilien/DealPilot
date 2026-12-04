'use strict';
/* mcp-vorschlaege-pruefen.live.cjs · v6070
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-vorschlaege-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Module, echtes Bot-Werkzeug felder_aendern. Legt ein Testkonto @mcp-vorschlaege-pruefer.dealpilot.test
   (is_test_user, kein Login) mit Objekten an, ruft felder_fehlend, feld_vorschlag und die Übernahme über mcpWerkzeuge.aufrufen
   (derselbe Weg wie tools/call nach der Rechteprüfung) und räumt im finally alles ab. Ausgabe je Punkt: "OK …" oder "ROT …". */
const { query } = require('/app/src/db/pool');
const objectService = require('/app/src/services/objectService');
const W = require('/app/src/services/mcpWerkzeuge');
const V = require('/app/src/services/mcp/vorschlaege');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const DOM = '@mcp-vorschlaege-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = [];
async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Vorschlag Prüfer ' + kurz.toUpperCase()]);
  ids.push(r.rows[0].id); return r.rows[0].id;
}
async function objekt(uid, data) { return (await objectService.create(uid, { data: data, aiAnalysis: null, photos: [] })).id; }
const z = (uid) => ({ user_id: uid, zugang_id: null, zustand: {}, kanal: 'mcp' });
async function rufe(uid, name, args) { const r = await W.aufrufen(z(uid), name, args || {}, 'https://app.staging.dealpilot.immo'); return r.ergebnis || {}; }
async function daten(id) { const r = await query('SELECT data, version FROM objects WHERE id = $1', [id]); const d = r.rows[0].data; return { d: typeof d === 'string' ? JSON.parse(d) : d, v: r.rows[0].version }; }

(async () => {
  try {
    const u1 = await nutzer('a'), u2 = await nutzer('b');
    const efh = await objekt(u1, { str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'EFH', wfl: '140', baujahr: '1975', gsfl: '600',
      nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1', garagen: '3', kp: '320000' });
    const etw = await objekt(u1, { str: 'Prüferweg', hnr: '9', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '68', kp: '189000' });
    const fremd = await objekt(u2, { str: 'Fremdweg', hnr: '1', plz: '32052', ort: 'Herford', objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' });
    info('Testkonten und Objekte angelegt');

    /* Kern im Container: der Spiegel lädt und rechnet wie der Marktbericht */
    const N = await V.nhk();
    ok(N.bgf({ wohnflaeche_qm: 140, nhk_typ: '1.01' }).wert === 322 && N.NHK_2010.WERTE['14.1|3'] === 245, 'Spiegel nhk2010.mjs lädt im Container (322 m² für 140 m² Typ 1.01, NHK 14.1 Stufe 3 = 245 €/m²)');

    let r = await rufe(u1, 'felder_fehlend', { id: efh });
    const bgf = (r.wertermittlung || []).find((x) => x.feld === 'bgf'), gar = (r.wertermittlung || []).find((x) => x.feld === 'garagen_bgf_qm');
    ok(r.ok === true && bgf && bgf.vorschlag === 'ja' && gar && gar.vorschlag === 'mit_angaben', 'felder_fehlend: BGF ableitbar, Garagenfläche nur mit Maßen');
    r = await rufe(u2, 'felder_fehlend', { id: efh });
    ok(r.ok === false && r.gefunden === false, 'felder_fehlend: Objekt von Konto 1 für Konto 2 nicht lesbar');

    r = await rufe(u1, 'feld_vorschlag', { id: efh, feld: 'bgf' });
    ok(r.ok === true && r.vorschlag === 322 && /Vorschlag \(DealPilot-Ableitung\)/.test(r.kennzeichnung) && r.naechster_aufruf && r.naechster_aufruf.name === 'felder_aendern',
      'feld_vorschlag bgf: 322 m² mit Kennzeichnung und naechster_aufruf');
    const vorher = await daten(efh);
    let a = await rufe(u1, r.naechster_aufruf.name, r.naechster_aufruf.arguments);
    ok(a.bestaetigung_noetig === true && a.naechster_aufruf && (await daten(efh)).v === vorher.v && !(await daten(efh)).d.bgf, 'Übernahme: erster Aufruf von felder_aendern schreibt nicht');
    let b = await rufe(u1, 'felder_aendern', Object.assign({}, r.naechster_aufruf.arguments, { bestaetigt: true }));
    ok(b.bestaetigung_noetig === true && !(await daten(efh)).d.bgf, 'Übernahme: bestaetigt ohne Token schreibt nicht');
    a = await rufe(u1, r.naechster_aufruf.name, r.naechster_aufruf.arguments);
    b = await rufe(u1, a.naechster_aufruf.name, a.naechster_aufruf.arguments);
    let d = (await daten(efh)).d;
    let hk = {}; try { hk = JSON.parse(d._dp_herkunft || '{}'); } catch (e) { hk = {}; }
    ok(b.ok === true && String(d.bgf) === '322' && /DealPilot-Ableitung/.test(hk.bgf || ''), 'Übernahme mit Token: bgf 322 und Herkunft in _dp_herkunft gespeichert');
    b = await rufe(u1, a.naechster_aufruf.name, a.naechster_aufruf.arguments);
    ok(b.bestaetigung_noetig === true, 'derselbe Token ein zweites Mal: nicht ausgeführt');

    r = await rufe(u1, 'feld_vorschlag', { id: efh, feld: 'garagen_bgf_qm', angaben: { garagen: 3 } });
    ok(r.ok === false && r.kein_wert === true && r.vorschlag === undefined && (r.rueckfrage || []).some((x) => /lang und wie breit/.test(x)), '„drei Garagen“: kein Wert, Rückfrage nach den Maßen');
    r = await rufe(u1, 'feld_vorschlag', { id: efh, feld: 'garagen_bgf_qm', angaben: { garagen: 3, laenge_m: 6, breite_m: 3 } });
    ok(r.ok === true && r.vorschlag === 54, 'drei Garagen je 6 × 3 m: 54 m²');
    a = await rufe(u1, r.naechster_aufruf.name, r.naechster_aufruf.arguments);
    b = await rufe(u1, a.naechster_aufruf.name, a.naechster_aufruf.arguments);
    d = (await daten(efh)).d; hk = JSON.parse(d._dp_herkunft || '{}');
    ok(b.ok === true && String(d.garagen_bgf_qm) === '54' && /DealPilot-Ableitung/.test(hk.bgf || '') && /3 × 6 m × 3 m/.test(hk.garagen_bgf_qm || ''),
      'Garagen übernommen: 54 m², Herkunft der BGF bleibt erhalten');

    r = await rufe(u1, 'feld_vorschlag', { id: etw, feld: 'bgf' });
    ok(r.ok === false && r.kein_wert === true && r.vorschlag === undefined, 'ETW: kein BGF-Vorschlag');
    r = await rufe(u1, 'feld_vorschlag', { id: fremd, feld: 'bgf' });
    ok(r.ok === false && r.gefunden === false, 'feld_vorschlag: fremdes Objekt nicht gefunden');
    r = await rufe(u1, 'feld_vorschlag', { id: efh, feld: 'baujahr' });
    ok(r.ungueltige_argumente || r.fehler, 'feld ohne Ableitung: Schema-Fehler');
    const liste = W.liste().map((x) => x.name);
    ok(liste.includes('felder_fehlend') && liste.includes('feld_vorschlag'), 'tools/list im Container führt felder_fehlend und feld_vorschlag');
  } catch (e) {
    ok(false, 'Abbruch: ' + String(e && e.stack || e).slice(0, 400));
  } finally {
    try {
      if (ids.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      const obj = await query('SELECT count(*)::int AS n FROM objects WHERE user_id = ANY($1::uuid[])', [ids.length ? ids : ['00000000-0000-0000-0000-000000000000']]);
      ok(rest.rows[0].n === 0 && obj.rows[0].n === 0, 'aufgeräumt: keine Testkonten und keine Testobjekte mehr');
    } catch (e) { ok(false, 'Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
