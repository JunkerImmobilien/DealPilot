'use strict';
/* mcp-partner-pruefen.live.cjs · v6520 · Partner-Cockpit im Connector auf STAGING über den Werkzeugkern (mcpWerkzeuge.aufrufen, derselbe Weg wie Claude)
   Läuft IM Container dealpilot-backend:
     ssh root@116.203.214.11 "docker exec -i dealpilot-backend node -" < tools/mcp-partner-pruefen.live.cjs
   Vorher das Partner-Testkonto anlegen (tools/partner-testkonto-anlegen.js, Partner mit Kunde A und Kunde B, erfundene Daten, .test-Adressen).
   Schreibt NUR am Testkonto: eine Anmerkung (Entwurf), eine Rückmeldung (Aufgabe an Kunde A, Mail an .test geht nie über SMTP), ein eigenes
   Prüfobjekt und eine Übergabe daran an Kunde B. Alles davon räumt der Lauf am Ende selbst ab. Das Konto info@ wird NUR gelesen
   (partner_cockpit, partner_kunde), ausgegeben werden nur Zahlen. Ausgabe je Punkt OK oder ROT. */
const { query } = require('/app/src/db/pool');
const W = require('/app/src/services/mcpWerkzeuge');
const objectService = require('/app/src/services/objectService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL), Abbruch'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@partner-pruefung.dealpilot.test';
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK ' : 'ROT ') + t); };
const info = (t) => console.log('INFO ' + t);
const zug = (uid, zid) => ({ user_id: uid, zugang_id: null, role: 'user', zustand: {}, kanal: 'mcp-live-' + (zid || 1) });
async function ruf(uid, name, args, zid) { const r = await W.aufrufen(zug(uid, zid), name, args || {}, BASIS); return r.ergebnis || {}; }
const aufraeumen = [];

(async () => {
  const p = (await query('SELECT id FROM users WHERE email = $1', ['partner-test' + DOM])).rows[0];
  const a = (await query('SELECT id FROM users WHERE email = $1', ['kunde-a' + DOM])).rows[0];
  if (!p || !a) { console.log('ROT Partner-Testkonto fehlt (erst tools/partner-testkonto-anlegen.js)'); process.exit(1); }
  /* Klartexte, die nie im Ergebnis stehen dürfen: Namen, Teile, E-Mails, Kundennummern, Straßen der Kunden */
  const rs = (await query('SELECT id FROM resellers WHERE owner_user_id = $1', [p.id])).rows[0];
  const kl = (await query(`SELECT c.id, c.display_name, c.kundennummer, u.email FROM reseller_clients c JOIN users u ON u.id = c.user_id WHERE c.reseller_id = $1`, [rs.id])).rows;
  const st = (await query(`SELECT o.data::jsonb->>'str' AS str FROM object_shares s JOIN objects o ON o.id = s.kopie_object_id WHERE s.reseller_id = $1`, [rs.id])).rows;
  const verboten = [];
  kl.forEach((k) => { if (k.display_name) { verboten.push(k.display_name); k.display_name.split(/\s+/).filter((t) => t.length >= 4).forEach((t) => verboten.push(t)); } if (k.email) verboten.push(k.email); if (k.kundennummer) verboten.push(k.kundennummer); });
  st.forEach((s) => { if (s.str) verboten.push(s.str); });
  const leck = (x) => { const t = JSON.stringify(x).toLowerCase(); return verboten.filter((v) => t.indexOf(String(v).toLowerCase()) >= 0); };
  info(kl.length + ' Kunden am Testpartner, ' + st.length + ' Kundenstände, ' + verboten.length + ' gesperrte Klartexte');

  /* 1 · Rechte */
  const g = await ruf(a.id, 'partner_cockpit', {});
  ok(g.gesperrt === 'partner' && g.ok === false, 'Kunde A (kein Partner-Paket): partner_cockpit abgewiesen');
  const g2 = await ruf(a.id, 'partner_objekt_uebergeben', { objekt_id: '00000000-0000-4000-8000-000000000000', kunde_nr: 1 });
  ok(g2.nicht_ausgefuehrt && !g2.naechster_aufruf, 'Kunde A: Übergabe ohne Rückfrage abgewiesen');

  /* 2 · Cockpit und Kunden */
  const c = await ruf(p.id, 'partner_cockpit', {});
  ok(c.ok === true && c.art === 'partner_cockpit' && c.kunden.length === kl.length, 'partner_cockpit: ' + c.kunden.length + ' Kunden, Plätze ' + JSON.stringify(c.kennzahlen.plaetze) + ', neue Stände ' + c.kennzahlen.neue_staende);
  ok(!leck(c).length, 'Cockpit ohne Namen, E-Mails, Kundennummern, Straßen' + (leck(c).length ? ' (' + leck(c).length + ' Treffer)' : ''));
  for (const k of c.kunden) {
    const d = await ruf(p.id, 'partner_kunde', { kunden_id: k.kunden_id });
    ok(d.ok === true && d.kunde.bezeichnung === k.bezeichnung && !leck(d).length, k.bezeichnung + ': ' + d.staende.length + ' Stände, ' + d.aufgaben.length + ' Aufgaben, Freigabe ' + d.kunde.freigabe.text + (leck(d).length ? ' · LECK ' + leck(d).length : ''));
  }
  const f = await ruf(p.id, 'partner_kunde', { kunden_id: '00000000-0000-4000-8000-000000000000' });
  ok(f.status === 404, 'fremder bzw. unbekannter Kunde: 404');

  /* 3 · Anmerkung und Rückmeldung (Kunde A, Stand mit Kopie) */
  const ka = kl.find((k) => /^kunde-a/.test(k.email));
  const kA = c.kunden.find((k) => k.kunden_id === (ka && ka.id));
  const stand = kA && kA.objekte[0];
  if (!stand) ok(false, 'Kunde A hat keinen Stand (Testkonto unvollständig)');
  else {
    const vorher = (await query('SELECT COUNT(*)::int AS n FROM partner_anmerkungen WHERE share_id = $1', [stand.stand_id])).rows[0].n;
    let r = await ruf(p.id, 'partner_anmerkung_schreiben', { stand_id: stand.stand_id, text: 'Prüfer v6520: bitte den Energieausweis nachreichen', art: 'nachreichen', feld: 'Energieausweis' }, 2);
    const n1 = (await query('SELECT COUNT(*)::int AS n FROM partner_anmerkungen WHERE share_id = $1', [stand.stand_id])).rows[0].n;
    ok(r.bestaetigung_noetig === true && r.naechster_aufruf && n1 === vorher, 'Anmerkung: erster Aufruf nur Rückfrage, nichts geschrieben (' + r.frage + ')');
    r = await ruf(p.id, r.naechster_aufruf.name, r.naechster_aufruf.arguments, 2);
    const neu = (await query("SELECT id, status, art, feld_label FROM partner_anmerkungen WHERE share_id = $1 AND text LIKE 'Prüfer v6520%' ORDER BY erstellt_am DESC LIMIT 1", [stand.stand_id])).rows[0];
    ok(r.ok === true && neu && neu.status === 'entwurf' && neu.art === 'nachreichen' && neu.feld_label === 'Energieausweis', 'Anmerkung nach dem Ja als Entwurf in der Datenbank');
    if (neu) aufraeumen.push(['DELETE FROM partner_anmerkungen WHERE id = $1', [neu.id]]);
    r = await ruf(p.id, 'partner_rueckmeldung_senden', { stand_id: stand.stand_id }, 2);
    ok(r.bestaetigung_noetig === true && /an Kunde \d+ zurückgeben/.test(r.frage || ''), 'Rückmeldung: Rückfrage (' + r.frage + ')');
    r = await ruf(p.id, r.naechster_aufruf.name, r.naechster_aufruf.arguments, 2);
    const auf = r.aufgabe_id ? (await query("SELECT a.art, k.client_id FROM partner_aufgaben a JOIN partner_aufgaben_kunden k ON k.aufgabe_id = a.id WHERE a.id = $1", [r.aufgabe_id])).rows[0] : null;
    ok(r.ok === true && auf && auf.art === 'rueckmeldung' && auf.client_id === ka.id && r.mail === 'testadresse', 'Rückmeldung: Aufgabe an genau Kunde A, Mail ' + r.mail);
    if (r.aufgabe_id) { aufraeumen.unshift(["UPDATE partner_anmerkungen SET aufgabe_id = NULL, status = 'entwurf' WHERE aufgabe_id = $1", [r.aufgabe_id]]); aufraeumen.push(['DELETE FROM partner_aufgaben WHERE id = $1', [r.aufgabe_id]]); }
    const d2 = await ruf(p.id, 'partner_kunde', { kunden_id: ka.id });
    ok(d2.aufgaben.some((x) => x.art === 'rueckmeldung' && /^Rückmeldung zu /.test(x.titel)) && !leck(d2).length, 'Kundenansicht zeigt die Rückmeldung, ohne Klartext');
  }

  /* 4 · Übergabe eines eigenen Prüfobjekts an Kunde B */
  const kb = kl.find((k) => /^kunde-b/.test(k.email));
  const ob = await objectService.create(p.id, { data: { str: 'Prüferweg', hnr: '1', plz: '32052', ort: 'Herford', objart: 'ETW', kp: '199000', wfl: '64', baujahr: '1990' }, aiAnalysis: null, photos: [] });
  aufraeumen.push(['DELETE FROM objects WHERE id = $1 AND user_id = $2', [ob.id, p.id]]);
  let u = await ruf(p.id, 'partner_objekt_uebergeben', { objekt_id: ob.id, kunden_id: kb.id, nachricht: 'Prüfer v6520' }, 3);
  const nU0 = (await query('SELECT COUNT(*)::int AS n FROM objekt_uebergaben WHERE object_id = $1', [ob.id])).rows[0].n;
  ok(u.bestaetigung_noetig === true && nU0 === 0 && !leck(u).length, 'Übergabe: Rückfrage ohne Klartext, nichts angelegt (' + u.frage + ')');
  u = await ruf(p.id, u.naechster_aufruf.name, u.naechster_aufruf.arguments, 3);
  const zeile = (await query('SELECT id, status, mail_status, lizenz_id FROM objekt_uebergaben WHERE object_id = $1', [ob.id])).rows[0];
  ok(u.ok === true && zeile && zeile.status === 'gesendet' && zeile.mail_status === 'testadresse' && !zeile.lizenz_id && !leck(u).length && !/rp_uebergabe|token/i.test(JSON.stringify(u)), 'Übergabe nach dem Ja: an Kunde B, Mail an Testadresse, kein Platz für Bestandskunden, kein Link und kein Token im Ergebnis');
  if (zeile) aufraeumen.unshift(['DELETE FROM objekt_uebergaben WHERE id = $1', [zeile.id]]);
  const c2 = await ruf(p.id, 'partner_cockpit', {});
  ok(c2.uebergaben.some((x) => x.uebergabe_id === (zeile && zeile.id) && /^Kunde \d+$/.test(x.ziel)), 'Cockpit zeigt die Übergabe an „Kunde n“');
  const fr = await ruf(p.id, 'partner_objekt_uebergeben', { objekt_id: (await query("SELECT id FROM objects WHERE user_id = $1 LIMIT 1", [a.id])).rows[0].id, kunden_id: kb.id }, 3);
  ok(fr.status === 404 && !fr.naechster_aufruf, 'Objekt eines Kunden übergeben: 404 ohne Rückfrage');

  /* 5 · info@ nur lesen */
  const i = (await query(`SELECT u.id FROM users u JOIN resellers r ON r.owner_user_id = u.id WHERE u.email LIKE 'info@%' ORDER BY u.created_at LIMIT 1`)).rows[0];
  if (!i) info('info@ ist auf Staging kein Partner, nichts gelesen');
  else {
    const ci = await ruf(i.id, 'partner_cockpit', {});
    const kiNamen = (await query(`SELECT c.display_name, u.email FROM reseller_clients c JOIN users u ON u.id = c.user_id JOIN resellers r ON r.id = c.reseller_id WHERE r.owner_user_id = $1`, [i.id])).rows;
    const t = JSON.stringify(ci).toLowerCase();
    const l = kiNamen.filter((k) => (k.display_name && t.indexOf(k.display_name.toLowerCase()) >= 0) || (k.email && t.indexOf(k.email.toLowerCase()) >= 0)).length;
    ok(ci.ok === true || ci.gesperrt === 'partner', 'info@ (nur lesen): ' + (ci.ok ? ci.kunden.length + ' Kunden, Plätze ' + JSON.stringify(ci.kennzahlen.plaetze) + ', ' + ci.kennzahlen.kundenstaende + ' Stände' : 'kein Partner-Paket'));
    ok(!l, 'info@: kein Kundenname und keine Kunden-E-Mail im Ergebnis');
    if (ci.ok && ci.kunden[0]) { const di = await ruf(i.id, 'partner_kunde', { kunden_id: ci.kunden[0].kunden_id }); ok(di.ok === true, 'info@: ' + ci.kunden[0].bezeichnung + ' lesbar, ' + di.staende.length + ' Stände'); }
  }
})().catch((e) => { ok(false, 'Abbruch: ' + (e && e.stack || e)); }).finally(async () => {
  for (const [sql, p] of aufraeumen) { try { await query(sql, p); } catch (e) { ok(false, 'Aufräumen: ' + e.message); } }
  info('aufgeräumt: ' + aufraeumen.length + ' Schritte');
  console.log(rot ? 'ROT ' + rot : 'OK alles grün');
  process.exit(rot ? 1 : 0);
});
