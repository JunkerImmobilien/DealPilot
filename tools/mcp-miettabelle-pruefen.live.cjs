'use strict';
/* mcp-miettabelle-pruefen.live.cjs · v6060
   Läuft IM Container dealpilot-backend auf STAGING (tools/mcp-miettabelle-pruefen.mjs --live, per stdin).
   Legt ein Testkonto @mcp-mt-pruefer.dealpilot.test (is_test_user, kein Login) mit einem Testobjekt an, ruft das Werkzeug
   miettabelle über mcpWerkzeuge.aufrufen (derselbe Weg wie tools/call nach der Rechteprüfung) und vergleicht Zelle für
   Zelle mit der Route, die die App ruft: GET /mietspiegel/raster des mb-Backends mit nur_frei=1 (so rechnet der Proxy der
   App auf Prod). Die App-Abfrage baut dieser Prüfer selbst nach frontend/js/miete-tabelle.js query() und
   potenzial.js msMerkmalQuery(), unabhängig vom Modul. Räumt im finally ab. Ausgabe: "OK …", "ROT …", "INFO …". */
const { query } = require('/app/src/db/pool');
const objectService = require('/app/src/services/objectService');
const W = require('/app/src/services/mcpWerkzeuge');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const MB = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');
const DOM = '@mcp-mt-pruefer.dealpilot.test';
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const ids = [];

async function rufe(uid, args) { const r = await W.aufrufen({ user_id: uid, zugang_id: null, zustand: {} }, 'miettabelle', args, 'https://app.staging.dealpilot.immo'); return r.ergebnis || {}; }
async function agsZurPlz(plz) { const r = await fetch(MB + '/ags?plz=' + plz); const j = await r.json(); return j && j.gemeinde_ags; }
/* App-Abfrage wie miete-tabelle.js: msMerkmalQuery() ohne die Größen, die das Raster setzt */
function appQuery(ags, d) {
  const q = [['standardstufe', d.standardstufe], ['mikrolage', d.mikrolage], ['mod_punkte', d.mod_punkte], ['zustand', d.ds2_zustand],
    ['zieljahr', d.zb_fertig_jahr], ['mietstg', d.mietstg], ['lage', d.ms_lage], ['ausstattung', d.ms_ausst], ['merkmale', d.ms_merk],
    ['strasse', d.str], ['hnr', d.hnr], ['objektart', d.objart]]
    .filter((x) => x[1] != null && String(x[1]).trim() !== '')
    .filter((x) => !/^(mod_punkte|zieljahr|mietstg|markt_qm|baujahr|wfl|wfl_objekt|ist_qm)$/.test(x[0]))
    .map((x) => x[0] + '=' + encodeURIComponent(String(x[1]).trim().replace(',', '.')));
  return 'ags=' + ags + (q.length ? '&' + q.join('&') : '');
}
async function appRaster(uid, qs) { const r = await fetch(MB + '/mietspiegel/raster?' + qs + '&user_id=' + uid + '&nur_frei=1'); return r.json(); }

function vergleiche(name, e, app) {
  let zellen = 0, gleich = 0;
  const stufen = app.punkte || [0];
  for (const p of stufen) {
    const t = (e.alle_stufen || {})[String(p)] || [];
    for (const bj of app.baujahre) {
      const za = app.zeilen.find((x) => x.baujahr === bj && x.punkte === p) || app.zeilen.find((x) => x.baujahr === bj && x.punkte === 0);
      const zm = t.find((x) => x.baujahr === bj);
      if (!za) continue;
      za.werte.forEach((w, i) => {
        zellen++;
        const m = zm && zm.werte[i];
        const a = w.mittel > 0 ? [w.mittel, w.unten || null, w.oben || null] : [null, null, null];
        const b = m ? [m.mittel_eur_qm, m.unten_eur_qm == null ? null : m.unten_eur_qm, m.oben_eur_qm == null ? null : m.oben_eur_qm] : ['fehlt'];
        if (JSON.stringify(a) === JSON.stringify(b)) gleich++;
        else if (gleich + 5 > zellen) info(name + ' abweichend ' + bj + '/' + p + '/' + w.wfl + ': App ' + JSON.stringify(a) + ' Connector ' + JSON.stringify(b));
      });
    }
  }
  ok(zellen > 0 && zellen === gleich, name + ': ' + gleich + ' von ' + zellen + ' Zellen gleich der App-Route (Mittel, unten, oben)');
}

(async () => {
  try {
    const r = await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'Miettabelle Prüfer', true, now()) RETURNING id", ['a' + DOM]);
    const uid = r.rows[0].id; ids.push(uid);
    const daten = { str: 'Prüferplatz', hnr: '9', plz: '06184', ort: 'Kabelsketal', objart: 'ETW', wfl: '118', baujahr: '1998', kp: '132000', nkm: '700',
      mikrolage: 'gut', ds2_zustand: 'normal', standardstufe: '3', mod_punkte: '9' };
    const oid = (await objectService.create(uid, { data: daten, aiAnalysis: null, photos: [] })).id;
    info('Testkonto und Objekt angelegt');

    /* 1 · Objekt Kabelsketal (Marcels Fall), Näherung */
    const e1 = await rufe(uid, { id: oid });
    ok(e1.ok === true && Array.isArray(e1.tabelle) && e1.tabelle.length === 9, 'Objekt Kabelsketal: Tabelle mit 9 Baujahren');
    const ags1 = await agsZurPlz('06184');
    const a1 = await appRaster(uid, appQuery(ags1, daten));
    vergleiche('Objekt Kabelsketal', e1, a1);
    ok(e1.markiert.baujahr === 2000 && e1.markiert.wohnflaeche_m2 === 120, 'Objekt Kabelsketal: markiert Baujahr 2000 und 120 m² (wie die App)');
    ok(e1.modernisierung.punkte === 8, 'Objekt Kabelsketal: 9 Punkte am Objekt wählen die Stufe 8 (wie die App punkteStufe)');
    ok(e1.tabelle.every((z) => z.stufe === 'naeherung_n') && /kein Mietspiegelwert/.test(e1.einschraenkungen.join(' ')), 'Objekt Kabelsketal: jede Zeile Stufe N, Einschränkung nennt es');
    ok(/mikrolage/.test(e1.anfrage.merkmale_der_abfrage.join(',')) && e1.anfrage.merkmale_der_abfrage.indexOf('mod_punkte') < 0, 'Objekt: Merkmale gehen mit, Punkte setzt das Raster');
    ok(!!(e1._darstellung && /\| Baujahr \|/.test(e1._darstellung.markdown)), 'Markdown-Tabelle für die Anzeige (structuredContent-Weg)');
    info('Kabelsketal 2000/120 m²: ' + JSON.stringify((e1.tabelle.find((z) => z.baujahr === 2000) || { werte: [] }).werte.find((w) => w.wohnflaeche_m2 === 120)));

    /* 2 · Bielefeld, freier qualifizierter Mietspiegel */
    const e2 = await rufe(uid, { ort: 'Bielefeld', baujahr: 1970, wohnflaeche: 70 });
    const ags2 = '05711000';
    ok(e2.ok === true && e2.anfrage.ags === ags2, 'Bielefeld: Gemeinde 05711000');
    const a2 = await appRaster(uid, appQuery(ags2, {}));
    vergleiche('Bielefeld', e2, a2);
    ok(e2.quelle === 'mietspiegel' && e2.tabelle.some((z) => z.stufe === 'mietspiegel'), 'Bielefeld: Quelle Mietspiegel');
    const z70 = (e2.tabelle.find((z) => z.baujahr === 1970) || { werte: [] }).werte.find((w) => w.wohnflaeche_m2 === 70);
    info('Bielefeld 1970/70 m²: ' + JSON.stringify(z70));

    /* 3 · Minden, gesperrter Gemeinde-Mietspiegel (M8): keine Tabellenzellen des Dokuments */
    const e3 = await rufe(uid, { ort: 'Minden' });
    ok(e3.ok === true, 'Minden: Antwort');
    const a3 = await appRaster(uid, appQuery(e3.anfrage.ags, {}));
    vergleiche('Minden', e3, a3);
    ok(e3.mietspiegel && e3.mietspiegel.werte_in_dealpilot === 'nur_einzelwert', 'Minden: Mietspiegel unter Rechtevorbehalt (nur Einzelwert)');
    ok(e3.quelle === 'naeherung' && e3.tabelle.every((z) => z.stufe === 'naeherung_n'), 'Minden: Tabelle nur DealPilot-Näherung, keine Zellen des Mietspiegels (M8)');
    ok(/Rechtevorbehalt/.test(e3.einschraenkungen.join(' ')), 'Minden: Einschränkung nennt den Rechtevorbehalt');
    ok(!/zelle|rechnung_feld|seite/.test(Object.keys(e3).join(',')), 'Minden: kein Tabellenfeld, keine Seite');

    /* 4 · fremdes Objekt und Unsinn */
    const e4 = await rufe(uid, { id: '00000000-0000-4000-8000-000000000000' });
    ok(e4.ok === false && e4.gefunden === false, 'fremde oder unbekannte id: nichts');
    const e5 = await rufe(uid, { ort: 'Xyzqwertdorf' });
    ok(e5.ok === false, 'unbekannter Ort: keine Gemeinde, kein Wert');
  } catch (e) {
    ok(false, 'Ausnahme: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  } finally {
    for (const id of ids) {
      try { await query('DELETE FROM objects WHERE user_id = $1', [id]); await query('DELETE FROM users WHERE id = $1', [id]); } catch (e) { info('Abräumen: ' + e.message); }
    }
    info('Testkonto abgeräumt');
    console.log('ENDE');
    process.exit(0);
  }
})();
