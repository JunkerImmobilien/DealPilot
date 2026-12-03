'use strict';
/* mcp-bestaetigung-pruefen.live.cjs · v6020
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-bestaetigung-pruefen.mjs --live, per stdin).
   Echte Datenbank, echte Werkzeuge. Zwei Testkonten @mcp-bestaetigung-pruefer.dealpilot.test (is_test_user, kein Login) mit
   Pro-Test (plan_trials) und je einer Claude-Verbindung (mcp_zugaenge). Geprüft über mcpRpc.bearbeiten (Kanal Claude /mcp) und
   mcpKanal.fuehreAus (Kanal Hub): Einmal-Token, Bindung an Argumente, Nutzer, Zugang und Zeit, Schema-Fehler. Kostenpflichtig
   wird NICHTS abgerufen (nur Preisansage und abgewiesene Abrufe). Im finally wird alles abgeräumt. Ausgabe: "OK …" / "ROT …". */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const objectService = require('/app/src/services/objectService');
const RPC = require('/app/src/services/mcpRpc');
const KANAL = require('/app/src/services/mcpKanal');
const BE = require('/app/src/services/mcp/bestaetigung');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const DOM = '@mcp-bestaetigung-pruefer.dealpilot.test';
const BASIS = 'https://app.staging.dealpilot.immo';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };
async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Bestätigung Prüfer ' + kurz.toUpperCase()]);
  ids.users.push(r.rows[0].id); return r.rows[0].id;
}
async function zugang(uid) {
  const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.clients.push(cid);
  await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Bestätigung-Prüfer')", [cid]);
  const zr = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Bestätigung-Prüfer', false, now()) RETURNING id", [uid, cid]);
  return { user_id: uid, zugang_id: zr.rows[0].id, role: 'user', zustand: {}, dokumente_lesen: false };
}
/* Zustand wie im Betrieb aus mcp_zugaenge lesen (die Preisansage liegt dort) */
async function frisch(z) { const r = await query('SELECT zustand FROM mcp_zugaenge WHERE id = $1', [z.zugang_id]); z.zustand = (r.rows[0] && r.rows[0].zustand) || {}; return z; }
let rid = 0;
async function ruf(z, name, args) {
  await frisch(z);
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name: name, arguments: args || {} } }, z, BASIS);
  let erg = null; try { erg = JSON.parse(r.result.content[r.result.content.length - 1].text); } catch (e) { erg = null; }
  return { isError: !!(r.result && r.result.isError), erg: erg || {} };
}
const hub = (uid) => ({ userId: uid, role: 'user', quelle: 'hub', dokumenteLesen: false, basis: BASIS, mitHub: false });
async function hubRuf(uid, name, args) { const r = await KANAL.fuehreAus(hub(uid), 'tools/call', { name: name, arguments: args || {} }); return { isError: !!r.isError, erg: r.structuredContent || {} }; }
const anzahl = async (uid) => (await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [uid])).rows[0].n;
const daten = async (id) => { const r = await query('SELECT data, version FROM objects WHERE id = $1', [id]); const d = r.rows[0].data; return { d: typeof d === 'string' ? JSON.parse(d) : d, v: r.rows[0].version }; };

(async () => {
  try {
    const u1 = await nutzer('a'), u2 = await nutzer('b');
    for (const u of [u1, u2]) await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
    const z1 = await zugang(u1), z1b = await zugang(u1), z2 = await zugang(u2);
    const o1 = (await objectService.create(u1, { data: { str: 'Prüferweg', hnr: '7', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '68', kp: '189000',
      baujahr: '1972', nkm: '590', d1: '150000', d1z: '3,8', d1t: '2' }, aiAnalysis: null, photos: [] })).id;
    info('Testkonten mit Pro-Test, drei Verbindungen, ein Objekt angelegt');

    /* 1 · objekt_anlegen über /mcp */
    const n0 = await anzahl(u1);
    const FELDER = { str: 'Bestätigungsweg', hnr: '3', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '55' };
    let r = await ruf(z1, 'objekt_anlegen', { felder: FELDER });
    ok(r.erg.bestaetigung_noetig === true && r.erg.vorschau && r.erg.vorschau.ergebnis && r.erg.vorschau.ergebnis.wuerde_anlegen && await anzahl(u1) === n0,
      'objekt_anlegen: erster Aufruf zeigt wuerde_anlegen, nichts angelegt');
    const naA = r.erg.naechster_aufruf;
    r = await ruf(z1, 'objekt_anlegen', { felder: FELDER, bestaetigt: true });
    ok(r.erg.bestaetigung_noetig === true && await anzahl(u1) === n0, 'objekt_anlegen: bestaetigt:true ohne Token legt nichts an');
    const naB = r.erg.naechster_aufruf;
    r = await ruf(z1, 'objekt_anlegen', Object.assign({}, naB.arguments, { felder: Object.assign({}, FELDER, { wfl: '99' }) }));
    ok(r.erg.bestaetigung_noetig === true && r.erg.grund === 'argumente_geaendert' && await anzahl(u1) === n0, 'objekt_anlegen: Token mit geänderten Argumenten legt nichts an');
    r = await ruf(z2, naA.name, naA.arguments);
    ok(r.erg.bestaetigung_noetig === true && r.erg.grund === 'anderer_nutzer' && await anzahl(u2) === 0 && await anzahl(u1) === n0, 'objekt_anlegen: Token von Konto 1 bei Konto 2 wirkt nicht');
    r = await ruf(z1, 'objekt_anlegen', { felder: FELDER });
    const naC = r.erg.naechster_aufruf;
    r = await ruf(z1b, naC.name, naC.arguments);
    ok(r.erg.bestaetigung_noetig === true && r.erg.grund === 'anderer_kanal' && await anzahl(u1) === n0, 'objekt_anlegen: Token einer anderen Verbindung wirkt nicht');
    r = await ruf(z1, 'objekt_anlegen', { felder: FELDER });
    const naD = r.erg.naechster_aufruf;
    r = await ruf(z1, naD.name, naD.arguments);
    const neuId = r.erg.id;
    const neu = neuId ? await daten(neuId) : null;
    ok(r.erg.ok === true && await anzahl(u1) === n0 + 1 && neu && neu.d.str === 'Bestätigungsweg' && String(neu.d.wfl) === '55', 'objekt_anlegen: mit Token genau ein Objekt mit den Feldern der Vorschau');
    r = await ruf(z1, naD.name, naD.arguments);
    ok(r.erg.bestaetigung_noetig === true && await anzahl(u1) === n0 + 1, 'objekt_anlegen: derselbe Token zweimal legt kein zweites an');
    r = await ruf(z1, 'objekt_anlegen', { felder: FELDER });
    const naE = r.erg.naechster_aufruf; BE._altern(31 * 60 * 1000);
    r = await ruf(z1, naE.name, naE.arguments);
    ok(r.erg.bestaetigung_noetig === true && await anzahl(u1) === n0 + 1, 'objekt_anlegen: abgelaufener Token (31 Minuten) legt nichts an');

    /* 2 · felder_aendern: leeres und belegtes Feld */
    const v0 = await daten(o1);
    r = await ruf(z1, 'felder_aendern', { id: o1, felder: { wfl: '70', zimmer: '3' } });
    const vf = r.erg.vorschau && r.erg.vorschau.ergebnis;
    ok(r.erg.bestaetigung_noetig === true && vf && vf.bereits_belegt && vf.bereits_belegt.some((x) => x.feld === 'wfl' && String(x.steht_auf) === '68') && (await daten(o1)).v === v0.v,
      'felder_aendern: Rückfrage nennt alt 68 und neu 70, auch das leere Feld wird erst nach dem Ja gesetzt');
    r = await ruf(z1, r.erg.naechster_aufruf.name, r.erg.naechster_aufruf.arguments);
    const v1 = await daten(o1);
    ok(r.erg.ok === true && String(v1.d.wfl) === '70' && String(v1.d.zimmer) === '3' && v1.v === v0.v + 1, 'felder_aendern: nach dem Ja beide Felder geschrieben, Version +1');

    /* 3 · vorgaben_setzen */
    const vg = async () => { const x = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'bot_vorgaben'", [u1]); return x.rows[0] ? x.rows[0].wert : null; };
    const vorgabeVorher = JSON.stringify(await vg());
    r = await ruf(z1, 'vorgaben_setzen', { felder: { d1z: 3.7 }, bestaetigt: true });
    ok(r.erg.bestaetigung_noetig === true && JSON.stringify(await vg()) === vorgabeVorher && r.erg.vorschau.ergebnis.wuerde_setzen[0].neu === 3.7, 'vorgaben_setzen: bestaetigt ohne Token speichert nichts, Vorschau 3,7');
    r = await ruf(z1, r.erg.naechster_aufruf.name, r.erg.naechster_aufruf.arguments);
    const vgN = await vg();
    ok(r.erg.ok === true && vgN && Number(vgN.d1z) === 3.7, 'vorgaben_setzen: nach dem Ja gespeichert');

    /* 4 · Kanal Hub: naechster_aufruf unverändert zurück */
    let h = await hubRuf(u1, 'objekt_status_aendern', { id: o1, status: 'bestand' });
    ok(h.erg.bestaetigung_noetig === true && !(await daten(o1)).d._deal_won, 'Hub: objekt_status_aendern erst Rückfrage, nichts geändert');
    const hubNa = JSON.parse(JSON.stringify(h.erg.naechster_aufruf));
    r = await ruf(z1, hubNa.name, hubNa.arguments);
    ok(r.erg.bestaetigung_noetig === true && !(await daten(o1)).d._deal_won, 'Token aus dem Hub wirkt nicht über /mcp');
    h = await hubRuf(u1, 'objekt_status_aendern', { id: o1, status: 'bestand' });
    h = await hubRuf(u1, h.erg.naechster_aufruf.name, h.erg.naechster_aufruf.arguments);
    ok(h.erg.ok === true && (await daten(o1)).d._deal_won === true, 'Hub: naechster_aufruf unverändert gesendet, Status Gewonnen');

    /* 5 · Schema */
    r = await ruf(z1, 'pdf_erstellen', { art: 'gibtsnicht' });
    ok(r.isError && r.erg.ungueltige_argumente && r.erg.ungueltige_argumente.length, '/mcp: ungültiger enum → isError, nichts ausgeführt');
    h = await hubRuf(u1, 'objekt_status_aendern', { id: o1 });
    ok(h.isError && h.erg.ungueltige_argumente && (await daten(o1)).d._deal_won === true, 'Hub: Pflichtangabe fehlt → isError, nichts geändert');

    /* 6 · kostenpflichtig: nur Preisansage und abgewiesene Abrufe, NICHTS abgerufen */
    r = await ruf(z1, 'marktbericht_abrufen', { bestaetigt: true });
    ok(r.erg.nicht_ausgefuehrt === true, 'marktbericht_abrufen ohne Preisansage: nicht ausgeführt');
    r = await ruf(z1, 'marktbericht_preis', { id: o1, stufe: 1 });
    if (r.erg.naechster_aufruf) {
      const naK = r.erg.naechster_aufruf;
      ok(naK.name === 'marktbericht_abrufen' && /^dpb[a-z]{40}$/.test(naK.arguments.bestaetigung), 'Preisansage stellt den Token für marktbericht_abrufen aus');
      let k = await ruf(z1, 'marktbericht_abrufen', { bestaetigt: true });
      ok(k.erg.nicht_ausgefuehrt === true, 'Abruf mit bestaetigt, ohne Token: nicht ausgeführt');
      k = await ruf(z2, naK.name, naK.arguments);
      ok(k.erg.nicht_ausgefuehrt === true, 'Token der Preisansage bei Konto 2: nicht ausgeführt');
      info('Der echte Abruf mit Token wird live NICHT ausgeführt (kostet Kontingent); geprüft ohne Datenbank in Abschnitt B.');
    } else info('Preisansage ohne Token (' + String(r.erg.hinweis || r.erg.fehler || '').slice(0, 120) + ') - Kostenpfad live übersprungen');
  } catch (e) {
    ok(false, 'Abbruch: ' + String(e && e.stack || e).slice(0, 500));
  } finally {
    try {
      if (ids.users.length) {
        await query('DELETE FROM mcp_zugaenge WHERE user_id = ANY($1::uuid[])', [ids.users]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      }
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      ok(rest.rows[0].n === 0, 'aufgeräumt: keine Testkonten mehr');
    } catch (e) { ok(false, 'Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
