'use strict';
/* mietspiegel-gleichlauf-pruefen.live.cjs · v6510d
   Läuft IM Container dealpilot-backend auf STAGING (docker exec -i dealpilot-backend node - < diese Datei). Nur lesend bis auf zwei
   vorübergehende Änderungen, die im finally Byte für Byte zurückgesetzt werden (erfundener Absender im Profil, falls keiner da ist,
   und für Teil 2 der Halter eines Objekts).
   1  Gleichlauf: je Fall (Objekt, Wohnung, Stufe) die Rückfrage des Connectors (mieterhoehungSchreiben._pruefen, Backend, Mietspiegel-
      Route) gegen das Schreiben der App (PDF-Dienst dok_mieterhoehung, die App rechnet im Headless-Chrome mit der Sitzung des Nutzers,
      Betrag und Termin aus dem Dokumenttitel). Beide müssen denselben Betrag nennen bzw. beide „kein Spielraum“.
   2  Absender (nur mit ABSENDER=1): Halter mit Anschrift = Halter im Schreiben (pdftotext), Halter ohne Anschrift = Profil mit Hinweis.
   Am Demokonto videoreihe@video-demo.dealpilot.test. Keine Datei in der Ablage (nur erzeugen, nicht ablegen). Namen werden nie ausgegeben.
   Ausgabe „OK …“ / „ROT …“ / „INFO …“, zuletzt „ENDE“. */
const fs = require('fs');
const { execFileSync } = require('child_process');
const { query } = require('/app/src/db/pool');
const MHS = require('/app/src/services/mcp/mieterhoehungSchreiben');
const PDF = require('/app/src/services/telegramPdfService');
if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL) - Abbruch'); console.log('ENDE'); process.exit(1); }
const ok = (b, t) => console.log((b ? 'OK ' : 'ROT ') + t);
const info = (t) => console.log('INFO ' + t);
const eur = (x) => (x == null ? '–' : Number(x).toFixed(2).replace('.', ','));
const FAELLE = String(process.env.FAELLE || '2026-032:1:oben,2026-032:1:mittel,2026-032:4:oben,2026-009:1:oben,2026-013:2:oben,2026-043:3:mittel,2026-012:5:oben')
  .split(',').map((x) => { const t = x.split(':'); return { obj: t[0], nr: t[1], stufe: t[2] || 'oben' }; });
const ZUGANG = '2026-12-10';

(async () => {
  const zurueck = { profil: undefined, uid: null, halter: null };
  try {
    const u = await query("SELECT id FROM users WHERE email = 'videoreihe@video-demo.dealpilot.test'");
    if (!u.rowCount) { ok(false, 'Demokonto nicht gefunden'); return; }
    const uid = u.rows[0].id; zurueck.uid = uid;
    const ctx = { userId: uid, basis: process.env.APP_URL, merkeObjekt() {} };
    const sp = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [uid]);
    zurueck.profil = sp.rowCount ? JSON.stringify(sp.rows[0].wert) : null;
    let sw = sp.rowCount ? sp.rows[0].wert : null; if (typeof sw === 'string') sw = JSON.parse(sw);
    const st = (sw && (sw.settings || sw)) || {};
    if (!((st.user_company || st.user_name) && st.pdf_address)) {
      const neu = Object.assign({}, sw || {}, { settings: Object.assign({}, (sw && sw.settings) || {}, { user_name: 'Max Beispielvermieter', pdf_address: 'Musterweg 1', pdf_plz: '12345', pdf_city: 'Musterstadt' }) });
      if (sp.rowCount) await query("UPDATE user_settings SET wert = $2 WHERE user_id = $1 AND schluessel = 'stammdaten'", [uid, JSON.stringify(neu)]);
      else await query("INSERT INTO user_settings (user_id, schluessel, wert) VALUES ($1, 'stammdaten', $2)", [uid, JSON.stringify(neu)]);
      info('Absender im Profil vorübergehend erfunden (wird zurückgesetzt)');
    }
    const idVon = async (seq) => { const r = await query('SELECT id FROM objects WHERE user_id = $1 AND seq_no = $2', [uid, seq]); return r.rowCount ? r.rows[0].id : null; };

    if (process.env.ABSENDER !== '1') {
      let gleich = 0;
      for (const f of FAELLE) {
        const id = await idVon(f.obj); if (!id) { ok(false, f.obj + ' nicht gefunden'); continue; }
        const p = await MHS._pruefen(ctx, { id, einheit: f.nr, stufe: f.stufe, zugang: '10.12.2026' });
        const con = p.fehler ? { fehler: p.fehler } : { monat: p.vorschau.verlangt_monat, wirksam: p.vorschau.wirksam_ab, vgl: p.vorschau.vergleichsmiete_qm };
        let app = null;
        const t0 = Date.now();
        try {
          const x = await PDF.erzeugen(uid, 'dok_mieterhoehung', id, null, { nr: f.nr, stufe: f.stufe, zugang: ZUGANG });
          const m = /auf ([\d.]+,\d{2}) EUR ab (\d{2}\.\d{2}\.\d{4})/.exec(String(x.dateiname || ''));
          app = m ? { monat: Number(m[1].replace(/\./g, '').replace(',', '.')), wirksam: m[2] } : { fehler: 'Titel ohne Betrag' };
        } catch (e) { app = { fehler: String((e && e.message) || e).slice(0, 160) }; }
        const s = Math.round((Date.now() - t0) / 1000);
        /* beide lehnen ab, aus demselben Grund (kein Spielraum, leer, Sperrfrist, Staffel/Index): gleich */
        const kat = (t) => (/Spielraum|nicht mindestens einen Euro/.test(t) ? 'spielraum' : /leer|nicht vermietet/.test(t) ? 'leer' : /Sperrfrist|frühestens/.test(t) ? 'sperre' : /Staffel|Index/.test(t) ? 'vertrag' : /Vergleichsmiete ermittelt/.test(t) ? 'keine_vergleichsmiete' : 'anders');
        const beideKein = !!con.fehler && !!app.fehler && kat(con.fehler) === kat(app.fehler) && kat(con.fehler) !== 'anders';
        const g = beideKein || (con.monat != null && app.monat != null && Math.abs(con.monat - app.monat) < 0.005 && con.wirksam === app.wirksam);
        if (g) gleich++;
        ok(g, f.obj + ' Wohnung ' + f.nr + ' ' + f.stufe + ': Rückfrage ' + (con.fehler ? '„' + con.fehler.slice(0, 70) + '“' : eur(con.monat) + ' € ab ' + con.wirksam + ' (Vergleichsmiete ' + eur(con.vgl) + ' €/m²)')
          + ' | Schreiben ' + (app.fehler ? '„' + app.fehler.slice(0, 70) + '“' : eur(app.monat) + ' € ab ' + app.wirksam) + ' (' + s + ' s)');
      }
      info('gleich: ' + gleich + ' von ' + FAELLE.length);
    } else {
      /* 2 · Absender: Halter mit Anschrift (vorübergehend am Objekt), Halter ohne Anschrift (Bestand des Demokontos) */
      const mr = await query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'mandanten'", [uid]);
      let mw = mr.rowCount ? mr.rows[0].wert : null; if (typeof mw === 'string') mw = JSON.parse(mw);
      const L = (mw && (mw.list || mw)) || [];
      const mit = L.find((m) => m && m.id !== 'privat' && m.ident && m.ident.strasse && m.ident.ort);
      const ohne = L.find((m) => m && m.id !== 'privat' && !(m.ident && m.ident.strasse));
      const OBJ = process.env.ABS_OBJ || '2026-032', NR = process.env.ABS_NR || '1';
      const o = await query('SELECT id, version, data FROM objects WHERE user_id = $1 AND seq_no = $2', [uid, OBJ]);
      const oid = o.rows[0].id;
      zurueck.halter = { id: oid, data: JSON.stringify(o.rows[0].data), version: o.rows[0].version };
      const setzeHalter = async (h) => { const d = typeof o.rows[0].data === 'string' ? JSON.parse(o.rows[0].data) : JSON.parse(JSON.stringify(o.rows[0].data)); d.halter = h; await query('UPDATE objects SET data = $2 WHERE id = $1', [oid, JSON.stringify(d)]); };
      if (mit) {
        await setzeHalter(mit.id);
        const p = await MHS._pruefen(ctx, { id: oid, einheit: NR, stufe: 'oben', zugang: '10.12.2026' });
        ok(p.vorschau && p.vorschau.absender_quelle === 'halter' && /\(aus Objekt, Halter\)$/.test(p.vorschau.absender), 'Halter mit Anschrift: Rückfrage nennt den Halter als Absender (aus Objekt)' + (p.fehler ? ' | ' + p.fehler : ''));
        const x = await PDF.erzeugen(uid, 'dok_mieterhoehung', oid, null, { nr: NR, stufe: 'oben', zugang: ZUGANG, absender: 'halter' });
        fs.writeFileSync('/tmp/mhs-abs.pdf', x.pdf);
        const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', '/tmp/mhs-abs.pdf', '-']).toString('utf8').replace(/\s+/g, ' ');
        ok(txt.includes(mit.name) && txt.includes(mit.ident.strasse), 'Schreiben (PDF-Dienst, App): Name und Straße des Halters stehen im Absender');
        const x2 = await PDF.erzeugen(uid, 'dok_mieterhoehung', oid, null, { nr: NR, stufe: 'oben', zugang: ZUGANG, absender: 'profil' });
        fs.writeFileSync('/tmp/mhs-abs2.pdf', x2.pdf);
        const t2 = execFileSync('pdftotext', ['-enc', 'UTF-8', '/tmp/mhs-abs2.pdf', '-']).toString('utf8').replace(/\s+/g, ' ');
        ok(!t2.includes(mit.ident.strasse), 'absender profil: Halteranschrift nicht im Schreiben');
      } else info('kein Mandant mit Anschrift im Demokonto, Teil Halter mit Anschrift übersprungen');
      if (ohne) {
        await setzeHalter(ohne.id);
        const p = await MHS._pruefen(ctx, { id: oid, einheit: NR, stufe: 'oben', zugang: '10.12.2026' });
        ok(p.vorschau && p.vorschau.absender_quelle === 'profil' && /keine vollständige Anschrift/.test(p.vorschau.absender_hinweis || ''), 'Halter ohne Anschrift: Profil als Vorgabe mit Hinweis');
      }
    }
  } catch (e) { ok(false, 'Fehler: ' + ((e && e.message) || e)); }
  finally {
    if (zurueck.halter) { await query('UPDATE objects SET data = $2 WHERE id = $1', [zurueck.halter.id, zurueck.halter.data]); const c = await query('SELECT data, version FROM objects WHERE id = $1', [zurueck.halter.id]); ok(JSON.stringify(c.rows[0].data) === zurueck.halter.data && c.rows[0].version === zurueck.halter.version, 'Objekt zurückgesetzt (Daten und Version)'); }
    if (zurueck.uid && zurueck.profil !== undefined) {
      if (zurueck.profil === null) await query("DELETE FROM user_settings WHERE user_id = $1 AND schluessel = 'stammdaten'", [zurueck.uid]);
      else await query("UPDATE user_settings SET wert = $2 WHERE user_id = $1 AND schluessel = 'stammdaten'", [zurueck.uid, zurueck.profil]);
    }
    try { fs.unlinkSync('/tmp/mhs-abs.pdf'); fs.unlinkSync('/tmp/mhs-abs2.pdf'); } catch (e) {}
    console.log('ENDE');
    process.exit(0);
  }
})();
