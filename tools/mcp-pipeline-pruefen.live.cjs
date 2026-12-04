'use strict';
/* mcp-pipeline-pruefen.live.cjs · v6150
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-pipeline-pruefen.mjs --live, per stdin). Echte Datenbank (Migration 144),
   echtes Tor, echte Auslese eines ERFUNDENEN Exposé-Texts. ImmoMetrica ist NACHGEBAUT (kein Abruf, kein Kontingent), keine Marktpreisindikation
   wird abgerufen (Einstellung nur für die Akquise gesetzt und geprüft, nicht benutzt). Testkonten @mcp-pipeline-pruefer.dealpilot.test,
   im finally abgeräumt. Ausgabe „OK …“ / „ROT …“ / „INFO …“, am Ende „ENDE“. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const RPC = require('/app/src/services/mcpRpc');
const ablage = require('/app/src/services/dateiAblage');
const WA = require('/app/src/services/mcp/waechter');
const MAP = require('/app/src/services/immometricaMapping');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-pipeline-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [] };

async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Pipeline Prüfer ' + kurz.toUpperCase()]);
  ids.users.push(r.rows[0].id); return r.rows[0].id;
}
let rid = 0;
async function werkzeug(z, name, args) {
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name: name, arguments: args || {} } }, z, BASIS);
  let erg = r.result && r.result.structuredContent;
  if (!erg) { try { erg = JSON.parse(r.result.content[r.result.content.length - 1].text); } catch (e) { erg = null; } }
  return { isError: r.result && r.result.isError, erg: erg || {}, roh: r.result || {} };
}
async function bestaetigt(z, name, args) {
  const a = (await werkzeug(z, name, args)).erg;
  if (!a.naechster_aufruf) return { erst: a, dann: null };
  return { erst: a, dann: (await werkzeug(z, a.naechster_aufruf.name, a.naechster_aufruf.arguments)).erg };
}
const fall = async (id) => (await query('SELECT * FROM akquise_pipeline WHERE id = $1', [id])).rows[0];

(async () => {
  try {
    const mig = await query("SELECT to_regclass('public.akquise_pipeline') AS p, to_regclass('public.akquise_waechter') AS w, to_regclass('public.mcp_mpi_merker') AS m");
    ok(mig.rows[0].p && mig.rows[0].w && mig.rows[0].m, 'Migration 144: akquise_pipeline, akquise_waechter, mcp_mpi_merker vorhanden');
    const u1 = await nutzer('a'), u2 = await nutzer('b');
    for (const u of [u1, u2]) {
      await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u]);
      await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-pipeline-pruefer')", [u]);
    }
    const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.clients.push(cid);
    await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Pipeline-Prüfer')", [cid]);
    const zr1 = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Pipeline-Prüfer', true, now()) RETURNING id", [u1, cid]);
    const zr2 = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Pipeline-Prüfer', true, now()) RETURNING id", [u2, cid]);
    const z1 = { user_id: u1, zugang_id: zr1.rows[0].id, role: 'user', zustand: {}, dokumente_lesen: true };
    const z2 = { user_id: u2, zugang_id: zr2.rows[0].id, role: 'user', zustand: {}, dokumente_lesen: true };
    info('Testkonten und Verbindungen angelegt');

    /* 1 · Wächter mit nachgebauter Schnittstelle (kein Abruf bei ImmoMetrica) */
    const pl = (u) => ({ platform: 'X', url: u, active: true });
    const ANG = [
      { id: 880001, title: 'Vermietete 3-Zimmer-Wohnung', real_estate_type: 'flatbuy', address_raw: 'Musterweg 7, 32052 Herford', address_zipcode: '32052', buying_price: 245000, rent_cold: 820, living_space: 72.5, construction_year: 1985, platforms: [pl('https://portal.beispiel.test/expose/880001')] },
      { id: 880002, title: 'Teure Wohnung', real_estate_type: 'flatbuy', address_raw: 'Andere Gasse 1, 32052 Herford', address_zipcode: '32052', buying_price: 390000, rent_cold: 700, living_space: 70, construction_year: 2001, platforms: [pl('https://portal.beispiel.test/expose/880002')] }
    ];
    WA._setzeDeps({ token: async () => 'pruefer', imo: { getSearches: async () => [{ id: 'pruef-1', name: 'Prüfsuche Herford', count: 2 }] } });
    const rs = await bestaetigt(z1, 'immometrica_regel_setzen', { suche_id: 'pruef-1', max_preis: 300000, min_rendite: 3.5 });
    ok(rs.erst.bestaetigung_noetig && rs.dann && rs.dann.ok, 'immometrica_regel_setzen: Rückfrage, dann gespeichert');
    const rw = await query('SELECT * FROM akquise_waechter WHERE user_id = $1', [u1]);
    ok(rw.rowCount === 1 && rw.rows[0].aktiv && Number(rw.rows[0].max_preis) === 300000 && Number(rw.rows[0].min_rendite) === 3.5, 'Regel in der Datenbank: aktiv, 300.000, 3,5 %');
    const rl = (await werkzeug(z1, 'immometrica_regeln', {})).erg;
    ok(rl.ok && rl.suchauftraege[0].aktiv && typeof rl.abgleich_laeuft === 'boolean', 'immometrica_regeln liest die Regel (Abgleich läuft: ' + rl.abgleich_laeuft + ')');
    const items = ANG.map((raw) => ({ raw: raw, dp: MAP.mapToDp(raw) }));
    const w1 = await WA.auswerten(u1, 'pruef-1', items, []);
    const w2 = await WA.auswerten(u1, 'pruef-1', items, []);
    const pf = await query('SELECT * FROM akquise_pipeline WHERE user_id = $1', [u1]);
    ok(w1.faelle_neu === 1 && w2.faelle_neu === 0 && pf.rowCount === 1 && pf.rows[0].immometrica_id === '880001' && pf.rows[0].status === 'treffer', 'Wächter: ein Fall (Ziel erreicht), zweiter Lauf legt keinen zweiten an');
    const F = pf.rows[0];
    ok(F.inserat_link === 'https://portal.beispiel.test/expose/880001' && (F.hub_aufgabe_id || (F.daten && F.daten.aufgabe)), 'Fall mit Link zum Inserat und Aufgabe (' + (F.hub_aufgabe_id ? 'Hub' : 'DealPilot') + ')');
    WA._setzeDeps(null);

    /* 2 · Board und Statuswechsel */
    const b = await werkzeug(z1, 'akquise_pipeline', {});
    ok(b.erg.art === 'pipeline' && b.erg.spalten[0].faelle.length === 1 && b.erg.spalten[0].faelle[0].pipeline_id === F.id, 'akquise_pipeline: Board mit dem Fall unter Treffer');
    const s = await bestaetigt(z1, 'akquise_status_setzen', { pipeline_id: F.id, status: 'angeschrieben', grund: 'Anfrage über das Inserat' });
    ok(s.erst.bestaetigung_noetig && s.dann && s.dann.ok && (await fall(F.id)).status === 'angeschrieben', 'Status Angeschrieben erst nach der Bestätigung');
    const fremd = (await werkzeug(z2, 'akquise_pipeline', { pipeline_id: F.id })).erg;
    const fremd2 = (await werkzeug(z2, 'akquise_status_setzen', { pipeline_id: F.id, status: 'geprueft' })).erg;
    ok(fremd.ok === false && !fremd2.naechster_aufruf && (await fall(F.id)).status === 'angeschrieben', 'anderes Konto: Fall weder lesbar noch änderbar');

    /* 3 · Exposé kommt zurück: Zuordnung über den Inserats-Link, Quick-Check, geprueft */
    const TXT = ['Exposé zu Ihrer Anfrage, Inserat https://portal.beispiel.test/expose/880001', 'Vermietete Eigentumswohnung als Kapitalanlage', 'Objektanschrift: Musterweg 7, 32052 Herford',
      'Objektart: Eigentumswohnung', 'Kaufpreis: 245.000 EUR', 'Wohnflaeche: ca. 72,5 m2', 'Baujahr: 1985', 'Nettokaltmiete: 820 EUR monatlich', 'Hausgeld: 290 EUR monatlich'].join(String.fromCharCode(10));
    const ex = (await werkzeug(z1, 'akquise_expose', { text: TXT, dateiname: 'Mailtext', quelle: 'Akquise-Postfach', absender: 'angebot@makler.beispiel.test',
      angaben: { nicht_umlagefaehig_prozent: 30, lageklasse: 'B', tilgung: 1.5 } })).erg;
    ok(ex.ok && ex.pipeline_id === F.id && Object.keys(ex)[0] === 'pipeline_id', 'akquise_expose: pipeline_id oben, dem Wächter-Fall zugeordnet (' + (ex.pipeline && ex.pipeline.zugeordnet_ueber) + ')');
    const F2 = await fall(F.id);
    info('Fall nach dem Exposé: ' + JSON.stringify({ status: F2.status, score: F2.score, stufe: F2.stufe, urteil: F2.urteil, vorgang: !!F2.expose_vorgang }));
    ok(F2.expose_vorgang === ex.vorgang && (ex.quickcheck.gerechnet ? F2.status === 'geprueft' && F2.score != null : F2.status === 'expose_erhalten'), 'Status ' + F2.status + ' (Quick-Check gerechnet: ' + ex.quickcheck.gerechnet + ')');
    ok(ex.pipeline.aufgabe && /^(Wie weiter mit|Exposé prüfen)/.test(ex.pipeline.aufgabe_vorschlag.titel), 'Aufgabe: ' + ex.pipeline.aufgabe_vorschlag.titel + ' (' + ex.pipeline.aufgabe.ort + ')');
    ok(ex.marktpreisindikation && ex.marktpreisindikation.status !== 'abgerufen' && ex.einstellung_mpi && ex.einstellung_mpi.naechster_aufruf.name === 'einstellung_mpi_automatik', 'Einstellung aus: nichts abgerufen, Frage mit naechster_aufruf');
    info('Frage: ' + (ex.einstellung_mpi && ex.einstellung_mpi.frage));

    /* 4 · Einstellung per MCP (nur gesetzt, nicht benutzt) */
    const e = await bestaetigt(z1, 'einstellung_mpi_automatik', { bereich: 'akquise', an: true });
    const bv = (await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [u1])).rows[0];
    ok(e.erst.bestaetigung_noetig && /Kontingent/.test(e.erst.frage) && /Überbuchen geht nicht/.test(e.erst.frage) && e.dann && e.dann.ok && bv && bv.wert.keys.dp_akquise_mpi_auto === '1',
      'einstellung_mpi_automatik: Rückfrage mit Kosten, dann am Konto (dp_akquise_mpi_auto = 1)');
    info('Kosten: ' + e.erst.frage);
    const e2 = await bestaetigt(z1, 'einstellung_mpi_automatik', { bereich: 'akquise', an: false });
    ok(e2.dann && e2.dann.ok && (await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [u1])).rows[0].wert.keys.dp_akquise_mpi_auto === '0', 'wieder aus');

    /* 5 · Datei öffnen, Anlegen, Herkunft */
    if (ex.datei && ex.datei.datei_id) {
      const o = (await werkzeug(z1, 'ablage_datei_oeffnen', { datei_id: ex.datei.datei_id })).erg;
      ok(o.ok && /zu=datei/.test(o.link) && /konto=/.test(o.link), 'ablage_datei_oeffnen: Link in DealPilot');
    } else {
      const d = await query('SELECT id FROM dateien WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1', [u1]);
      info('Exposé als Text: keine Datei in der Ablage (' + d.rowCount + ')');
      ok(((await werkzeug(z1, 'ablage_datei_oeffnen', { datei_id: '00000000-0000-4000-8000-000000000000' })).erg).ok === false, 'ablage_datei_oeffnen: unbekannte Datei nicht gefunden');
    }
    const an = await bestaetigt(z1, 'akquise_anlegen', { vorgang: ex.vorgang });
    const F3 = await fall(F.id);
    ok(an.dann && an.dann.ok && F3.status === 'entschieden' && F3.entscheidung === 'anlegen' && F3.objekt_id === an.dann.objekt_id && an.dann.pipeline_id === F.id, 'akquise_anlegen: Objekt angelegt, Fall entschieden (anlegen)');
    const sb = (await werkzeug(z1, 'objekt_steckbrief', { id: an.dann.objekt_id })).erg;
    ok(sb.aus_unterlagen && sb.aus_unterlagen.anzahl > 0 && sb.aus_unterlagen.felder.some((f) => f.weg === 'Akquise-Exposé'), 'objekt_steckbrief: Aus Unterlagen übernommen (' + (sb.aus_unterlagen && sb.aus_unterlagen.anzahl) + ' Felder)');
    const qc = (await werkzeug(z1, 'quickcheck_auswertung', { akquise_vorgang: ex.vorgang, kaufpreis: 245000, nettokaltmiete_monat: 820, wohnflaeche: 72.5, plz: '32052', ort: 'Herford', hausgeld_monat: 290, nicht_umlagefaehig_prozent: 30 })).erg;
    ok(qc.aus_unterlagen && qc.aus_unterlagen.felder.length > 0, 'quickcheck_auswertung mit akquise_vorgang: Felder aus dem Exposé');
    const qc2 = (await werkzeug(z1, 'quickcheck_auswertung', { kaufpreis: 245000, nettokaltmiete_monat: 820, wohnflaeche: 72.5, plz: '32052', ort: 'Herford', hausgeld_monat: 290, nicht_umlagefaehig_prozent: 30 })).erg;
    ok(qc2.einstellung_mpi && qc2.einstellung_mpi.naechster_aufruf.arguments.bereich === 'quickcheck' && !qc2.marktpreisindikation, 'quickcheck_auswertung ohne Einstellung: kein Abruf, Frage mit naechster_aufruf');

    /* 6 · Hub-Kanal: Status über die abgehakte Aufgabe (Rückfrage + naechster_aufruf im selben Zug) */
    const f2 = (await bestaetigt(z1, 'akquise_fall_anlegen', { titel: 'Von Hand', kaufpreis: 199000, aufgabe: false })).dann;
    const zh = { user_id: u1, zugang_id: null, kanal: 'hub', role: 'user', zustand: {} };
    const W = require('/app/src/services/mcpWerkzeuge');
    const h1 = (await W.aufrufen(zh, 'akquise_status_setzen', { pipeline_id: f2.pipeline_id, status: 'angeschrieben' }, BASIS)).ergebnis;
    const h2 = (await W.aufrufen(zh, h1.naechster_aufruf.name, h1.naechster_aufruf.arguments, BASIS)).ergebnis;
    ok(h1.bestaetigung_noetig && h2.ok && (await fall(f2.pipeline_id)).status === 'angeschrieben', 'Hub-Kanal: abgehakte Aufgabe setzt den Status mit dem Einmal-Token');
  } catch (e) {
    console.log('ROT Abbruch: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try {
      for (const u of ids.users) { try { await ablage.kontoLeeren(u); } catch (e) { /* */ } }
      if (ids.users.length) await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [ids.users]);
      if (ids.clients.length) await query('DELETE FROM mcp_clients WHERE client_id = ANY($1::text[])', [ids.clients]);
      const rest = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', ['%' + DOM]);
      const restP = await query('SELECT count(*)::int AS n FROM akquise_pipeline WHERE user_id = ANY($1::uuid[])', [ids.users]);
      const restW = await query('SELECT count(*)::int AS n FROM akquise_waechter WHERE user_id = ANY($1::uuid[])', [ids.users]);
      const restO = await query('SELECT count(*)::int AS n FROM objects WHERE user_id = ANY($1::uuid[])', [ids.users]);
      ok(rest.rows[0].n === 0 && restP.rows[0].n === 0 && restW.rows[0].n === 0 && restO.rows[0].n === 0, 'aufgeräumt: keine Testkonten, Fälle, Regeln, Objekte');
    } catch (e) { console.log('ROT Aufräumen: ' + e.message); }
    console.log('ENDE');
    process.exit(0);
  }
})();
