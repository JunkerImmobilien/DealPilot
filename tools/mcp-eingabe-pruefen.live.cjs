'use strict';
/* mcp-eingabe-pruefen.live.cjs · v6240
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-mieterhoehung-pruefen.mjs --live, per stdin) über denselben Weg wie /mcp
   (mcpRpc.bearbeiten: Rechte, Tor, Pseudonymisierung, Ansicht). Echte Datenbank, echte Kerne, echte Mietspiegel-Route.
   1  tools/list und resources/read: Ansicht ui://dealpilot/eingabe-v6240.html an objekt_gefuehrt, mieterhoehung_berechnen, immometrica_*
   2  geführte Eingabe: neues Objekt über die Pflichtschritte, Kennzahlen mit Score, EINE Rückfrage, nach dem Ja angelegt, danach mit id
   3  Mietleiter am angelegten Objekt (Bielefeld, erfundene Werte), Eintrag mit Rückfrage und Token, Liste im Objekt
   4  ImmoMetrica ohne Zugang (Testkonto): Hinweis, Kontingent ohne Abruf
   5  NUR mit globalThis.IMO_LIVE: ImmoMetrica mit dem hinterlegten Zugang des Staging-Admin-Kontos, HÖCHSTENS 3 HTTP-Abrufe insgesamt
      (Suchliste, Suchliste + eine Ergebnisseite mit neuer_als_id weit oben = keine neuen Angebote, also nichts gezählt), danach
      dieselbe Abfrage aus dem Cache ohne Abruf. Gezählt wird jeder fetch an die ImmoMetrica-Adresse.
   Testkonto @mcp-eingabe-pruefer.dealpilot.test (is_test_user, kein Login), alles im finally abgeräumt. Ausgabe „OK …“ / „ROT …“ / „INFO …“. */
const crypto = require('crypto');
const { query } = require('/app/src/db/pool');
const RPC = require('/app/src/services/mcpRpc');
if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@mcp-eingabe-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = { users: [], clients: [], zugaenge: [] };
const URI = 'ui://dealpilot/eingabe-v6240.html';

/* Zähler aller ImmoMetrica-Abrufe dieses Laufs (fetch an die Search API) */
const IMO = { n: 0, urls: [] };
const fetchAlt = global.fetch;
global.fetch = function (url, o) { const u = String(url || ''); if (/immometrica\.com/.test(u)) { IMO.n++; IMO.urls.push(u.replace(/\?.*$/, '')); if (IMO.n > 3) throw new Error('Prüfer: mehr als 3 ImmoMetrica-Abrufe'); } return fetchAlt.apply(this, arguments); };

let rid = 0;
async function rpc(z, method, params) { return RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method: method, params: params || {} }, z, BASIS); }
async function werkzeug(z, name, args) {
  const r = await rpc(z, 'tools/call', { name: name, arguments: args || {} });
  const res = r.result || {};
  let erg = res.structuredContent || null;
  if (!erg) { try { erg = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { erg = {}; } }
  return { isError: res.isError, erg: erg || {}, text: res.content && res.content[0] ? res.content[0].text : '' };
}
async function nutzer(kurz) {
  const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', $2, true, now()) RETURNING id",
    [kurz + DOM, 'Eingabe Prüfer ' + kurz.toUpperCase()]);
  ids.users.push(r.rows[0].id); return r.rows[0].id;
}
async function zugang(u, role) {
  const cid = 'dpc_pruefer_' + crypto.randomBytes(6).toString('hex'); ids.clients.push(cid);
  await query("INSERT INTO mcp_clients (client_id, name) VALUES ($1, 'Eingabe-Prüfer')", [cid]);
  const zr = await query("INSERT INTO mcp_zugaenge (user_id, client_id, client_name, dokumente_lesen, bestimmungen_am) VALUES ($1, $2, 'Eingabe-Prüfer', false, now()) RETURNING id", [u, cid]);
  ids.zugaenge.push(zr.rows[0].id);
  return { user_id: u, zugang_id: zr.rows[0].id, role: role || 'user', zustand: {}, dokumente_lesen: false };
}

(async () => {
  try {
    const u1 = await nutzer('a');
    await query("INSERT INTO plan_trials (user_id, granted_plan, expires_at) VALUES ($1, 'pro', NOW() + interval '1 day')", [u1]);
    await query("INSERT INTO user_zusaetze (user_id, zusatz, aktiv, geaendert_von) VALUES ($1, 'vorschau', true, 'mcp-eingabe-pruefer')", [u1]);
    const z1 = await zugang(u1);
    info('Testkonto und Verbindung angelegt');

    /* 1 · Liste und Ansicht */
    const tl = await rpc(z1, 'tools/list', {});
    const tools = (tl.result && tl.result.tools) || [];
    const mit = ['objekt_gefuehrt', 'mieterhoehung_berechnen', 'immometrica_angebote', 'immometrica_kontingent'].map((n) => tools.find((t) => t.name === n));
    ok(mit.every((t) => t && t._meta && t._meta.ui && t._meta.ui.resourceUri === URI), 'tools/list: vier Werkzeuge mit Ansicht ' + URI + ' (' + tools.length + ' Werkzeuge)');
    ok(['mieterhoehung_eintragen', 'immometrica_abruf_automatik'].every((n) => tools.some((t) => t.name === n)), 'tools/list: mieterhoehung_eintragen, immometrica_abruf_automatik');
    const rr = await rpc(z1, 'resources/read', { uri: URI });
    const c = rr.result && rr.result.contents && rr.result.contents[0];
    ok(c && /profile=mcp-app/.test(c.mimeType) && /DealPilot Eingabe/.test(c.text) && c.text.length > 20000, 'resources/read: Ansicht ausgeliefert (' + (c ? c.text.length : 0) + ' Zeichen)');
    const ini = await rpc(z1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pruefer', version: '1' } });
    ok(ini.result && ini.result.serverInfo && Number(ini.result.serverInfo.version) >= 6240, 'initialize: Server-Fassung ab 6240: ' + (ini.result && ini.result.serverInfo && ini.result.serverInfo.version));

    /* 2 · geführte Eingabe (erfundene Werte, Musteranschrift) */
    const ANT = { plz: '33602', ort: 'Bielefeld', str: 'Musterweg', hnr: '7', objart: 'ETW', wfl: '75', baujahr: '1985', kp: '210000', nkm: '600', hg_ul: '1500', hg_nul: '900', d1z: '3,8', d1t: '2' };
    let g = await werkzeug(z1, 'objekt_gefuehrt', {});
    ok(!g.isError && g.erg.art === 'gefuehrt' && g.erg.schritt && g.erg.schritt.schritt === 'plz' && Array.isArray(g.erg.schritte) && g.erg.schritte.length >= 10, 'objekt_gefuehrt leer: erster Schritt Adresse, ' + (g.erg.schritte || []).length + ' Schritte');
    ok(/Objekt geführt erfassen/.test(g.text) && /Fortschritt/.test(g.text), 'Text ohne Ansicht: Fortschritt');
    g = await werkzeug(z1, 'objekt_gefuehrt', { antworten: ANT });
    const k = g.erg.kennzahlen || {};
    ok(g.erg.pflicht_erfasst === true && k.gerechnet && k.score != null && k.stufe_wort, 'Pflicht erfasst: Kennzahlen aus den echten Kernen, Score ' + k.score + ' ' + k.stufe_wort + ', Bruttorendite ' + k.bruttorendite_pct + (k.fehlt_fuer_score ? ', fehlt ' + k.fehlt_fuer_score.join(', ') : '') + (g.erg.fehlende_pflicht && g.erg.fehlende_pflicht.length ? ', Pflicht offen ' + g.erg.fehlende_pflicht.map((x) => x.schritt).join(', ') : ''));
    if (!g.erg.naechster_aufruf) throw new Error('keine Rückfrage: ' + JSON.stringify(g.erg.speichern || g.erg.hinweis).slice(0, 300));
    ok(g.erg.bestaetigung_noetig && g.erg.naechster_aufruf && g.erg.naechster_aufruf.name === 'objekt_anlegen' && Number((await query('SELECT count(*)::int AS n FROM objects WHERE user_id = $1', [u1])).rows[0].n) === 0,
      'EINE Rückfrage über objekt_anlegen, nichts angelegt');
    const an = await werkzeug(z1, g.erg.naechster_aufruf.name, g.erg.naechster_aufruf.arguments);
    const neu = (await query("SELECT id, data FROM objects WHERE user_id = $1", [u1])).rows;
    ok(neu.length === 1 && String(neu[0].data.kp).replace(/\D/g, '') === '210000', 'nach dem Ja: angelegt (' + (an.erg.id || an.erg.objekt_id || neu[0] && neu[0].id) + ')');
    const oid = neu[0] && neu[0].id;
    g = await werkzeug(z1, 'objekt_gefuehrt', { id: oid });
    ok(g.erg.art === 'gefuehrt' && g.erg.objekt_id === oid && !g.erg.fehlende_pflicht.length && g.erg.schritte.filter((s) => s.stand === 'fertig').length >= 5, 'mit id: gespeicherte Pflichtschritte erledigt, ' + g.erg.fortschritt.fertig + ' von ' + g.erg.fortschritt.bloecke);

    /* 3 · Mietleiter und Eintrag */
    await query("UPDATE objects SET data = data || $2::jsonb WHERE id = $1", [oid, JSON.stringify({ mv_letzte_erhoehung: '2026-03-01', mv_letzte_erhoehung_betrag: '40' })]);
    const m = await werkzeug(z1, 'mieterhoehung_berechnen', { id: oid });
    const w = (m.erg.wohnungen || [])[0] || {};
    ok(!m.isError && m.erg.art === 'mietleiter' && w.ist_monat === 600 && w.kappung && w.kappung.pct === 15, 'Mietleiter: heute 600 €, Kappungsgrenze ' + (w.kappung && w.kappung.pct) + ' % (Bielefeld)');
    ok(w.zulaessig && w.zulaessig.monat > 600 && w.zulaessig.monat <= 690 + 0.01 && w.zulaessig.verlangbar_ab === '2027-03', 'zulässig ' + (w.zulaessig && w.zulaessig.monat) + ' € (' + (w.zulaessig && w.zulaessig.grund) + '), verlangbar ab 03/2027, Vergleichsmiete ' + (w.vergleichsmiete && w.vergleichsmiete.qm) + ' €/m² (' + (w.vergleichsmiete && w.vergleichsmiete.herkunft) + ')');
    ok(w.ziel && w.ziel.monat >= w.zulaessig.monat, 'Ziel ' + (w.ziel && w.ziel.monat) + ' € nicht unter zulässig (' + (w.ziel && w.ziel.herkunft) + ')');
    ok(!/[–—;]/.test(m.text), 'Text der Mietleiter ohne „–“ und „;“');
    const e1 = await werkzeug(z1, 'mieterhoehung_eintragen', { id: oid, auf: w.zulaessig.monat });
    ok(e1.erg.bestaetigung_noetig && e1.erg.naechster_aufruf, 'Eintragen: Rückfrage mit Token (' + String(e1.erg.frage || e1.erg.hinweis).slice(0, 140) + ')');
    const e2 = await werkzeug(z1, e1.erg.naechster_aufruf.name, e1.erg.naechster_aufruf.arguments);
    const d = (await query('SELECT data FROM objects WHERE id = $1', [oid])).rows[0].data;
    ok(e2.erg.ok && Array.isArray(d._erhoehungen) && d._erhoehungen.length === 1 && d._erhoehungen[0].datum === '2027-06-01' && d._erhoehungen[0].art === '558', 'eingetragen: _erhoehungen ' + JSON.stringify(d._erhoehungen && d._erhoehungen[0]).slice(0, 160));

    /* 4 · ImmoMetrica ohne Zugang */
    const i1 = await werkzeug(z1, 'immometrica_angebote', { suche_id: '1' });
    ok(i1.erg.kein_zugang && IMO.n === 0, 'ohne ImmoMetrica-Zugang: Hinweis auf integration_einrichten, kein Abruf');
    const i2 = await werkzeug(z1, 'immometrica_kontingent', {});
    ok(i2.erg.ok && i2.erg.kontingent.deckel_connector === 120 && i2.erg.kontingent.grenze_gesamt === 570 && IMO.n === 0, 'immometrica_kontingent ohne Abruf: Grenze 570, Deckel 120');

    /* 5 · ImmoMetrica echt, höchstens 3 Abrufe */
    if (globalThis.IMO_LIVE === true) {
      const c = await query("SELECT c.user_id, u.role FROM user_provider_credentials c JOIN users u ON u.id = c.user_id WHERE c.provider = 'immometrica' ORDER BY c.updated_at DESC LIMIT 1");
      if (!c.rowCount) { info('kein Staging-Konto mit ImmoMetrica-Zugang, Abschnitt 5 entfällt'); }
      else {
        const ua = c.rows[0].user_id;
        const z2 = await zugang(ua, c.rows[0].role);
        const vorVerbrauch = (await query("SELECT genutzt, abrufe FROM mcp_immometrica_verbrauch WHERE user_id = $1 AND monat = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM')", [ua])).rows[0] || null;
        const tr = await werkzeug(z2, 'immometrica_treffer', {});
        const s0 = (tr.erg.suchauftraege || [])[0];
        info('Suchaufträge: ' + (tr.erg.anzahl != null ? tr.erg.anzahl : '?') + ' (Abrufe bisher ' + IMO.n + ')');
        if (!s0) ok(false, 'keine Suche im ImmoMetrica-Konto: ' + String(tr.erg.hinweis || '').slice(0, 160));
        else {
          const args = { suche_id: s0.suche_id, neuer_als_id: '999999999999' };
          const a1 = await werkzeug(z2, 'immometrica_angebote', args);
          ok(a1.erg.bestaetigung_noetig && a1.erg.naechster_aufruf && /bis zu 50 neue Angebote/.test(a1.erg.frage || ''), 'Rückfrage mit Verbrauch: ' + String(a1.erg.frage || a1.erg.hinweis).slice(0, 200));
          const vor = IMO.n;
          const a2 = await werkzeug(z2, a1.erg.naechster_aufruf.name, a1.erg.naechster_aufruf.arguments);
          const kk = a2.erg.kontingent || {};
          ok(a2.erg.ok && a2.erg.aus_cache === false && IMO.n <= 3, 'nach dem Ja: abgerufen (' + (IMO.n - vor) + ' Abrufe), ' + a2.erg.anzahl + ' Angebote, gezählt ' + a2.erg.gezaehlt + ', Stand ' + kk.genutzt + ' von ' + kk.limit + ' (aus dem Zählerkopf: ' + a2.erg.gezaehlt_aus_kopf + ')');
          const st = (await query('SELECT kontingent, quelle FROM immometrica_kontingent WHERE user_id = $1', [ua])).rows[0];
          ok(st && st.kontingent && st.kontingent.limit > 0, 'Stand je Konto gemerkt: ' + JSON.stringify(st && st.kontingent));
          const n3 = IMO.n;
          const a3 = await werkzeug(z2, 'immometrica_angebote', args);
          ok(a3.erg.ok && a3.erg.aus_cache === true && a3.erg.gezaehlt === 0 && IMO.n === n3, 'dieselbe Abfrage: aus dem Cache, kein Abruf, nichts gezählt');
          await query('DELETE FROM mcp_immometrica_cache WHERE user_id = $1 AND schluessel = $2', [ua, [args.suche_id, 1, args.neuer_als_id].join('|')]);
        }
        /* Verbrauch des Prüfers zurücknehmen (die Zählung bei ImmoMetrica bleibt, sie war 0 neue Angebote) */
        if (vorVerbrauch) await query("UPDATE mcp_immometrica_verbrauch SET genutzt = $2, abrufe = $3 WHERE user_id = $1 AND monat = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM')", [ua, vorVerbrauch.genutzt, vorVerbrauch.abrufe]);
        else await query("DELETE FROM mcp_immometrica_verbrauch WHERE user_id = $1 AND monat = to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM')", [ua]);
        info('ImmoMetrica-Abrufe in diesem Lauf: ' + IMO.n + ' (' + IMO.urls.map((u) => u.replace(/^https:\/\/[^/]+/, '')).join(', ') + ')');
      }
    } else info('ImmoMetrica echt nur mit --imo-live (höchstens 3 Abrufe)');
    ok(IMO.n <= 3, 'höchstens 3 ImmoMetrica-Abrufe insgesamt: ' + IMO.n);
  } catch (e) {
    ok(false, 'Ausnahme: ' + String((e && e.stack) || e).slice(0, 500));
  } finally {
    try {
      for (const z of ids.zugaenge) await query('DELETE FROM mcp_zugaenge WHERE id = $1', [z]);
      for (const c of ids.clients) await query('DELETE FROM mcp_clients WHERE client_id = $1', [c]);
      for (const u of ids.users) {
        await query('DELETE FROM objects WHERE user_id = $1', [u]);
        await query('DELETE FROM users WHERE id = $1', [u]);
      }
      const rest = (await query("SELECT count(*)::int AS n FROM users WHERE email LIKE $1", ['%' + DOM])).rows[0].n;
      ok(rest === 0, 'abgeräumt: Testkonten ' + rest);
    } catch (e) { ok(false, 'Aufräumen: ' + String(e && e.message).slice(0, 200)); }
    console.log('ENDE');
    process.exit(0);
  }
})();
