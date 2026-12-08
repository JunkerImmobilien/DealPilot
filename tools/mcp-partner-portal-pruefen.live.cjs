'use strict';
/* mcp-partner-portal-pruefen.live.cjs · v6560 · Partner-Portal im Connector auf STAGING
   Lesen über den MCP-Endpunkt (mcpRpc.bearbeiten tools/list und tools/call, mit Pseudonymisierung, derselbe Weg wie Claude),
   Schreiben über den Werkzeugkern mit dem Bestätigungstor (mcpWerkzeuge.aufrufen, Rückfrage, dann naechster_aufruf mit Einmal-Token).
   Läuft IM Container dealpilot-backend:
     ssh root@116.203.214.11 "docker exec -i dealpilot-backend node -" < tools/mcp-partner-portal-pruefen.live.cjs
   Vorher das Partner-Testkonto anlegen (tools/partner-testkonto-anlegen.js: Partner mit Kunde A und Kunde B, erfundene Daten, .test-Adressen).
   Schreibt NUR am Testkonto: eine Einladung an eine .test-Adresse (nie über SMTP) und deren Rücknahme, eine Aufgabe an Kunde A mit Erinnerung
   und Abschluss, ein eigenes Prüfobjekt mit Übergabe an Kunde B und deren Widerruf, Meldungen als gelesen (danach wieder ungelesen).
   Alles davon räumt der Lauf am Ende selbst ab. Plätze werden NICHT vergeben (das Testkonto hat keinen wartenden Kunden), geprüft wird
   dort nur, dass „hat schon einen Platz“ und „eigener Plan“ nichts tun. Ausgabe je Punkt OK oder ROT. */
const { query } = require('/app/src/db/pool');
const W = require('/app/src/services/mcpWerkzeuge');
const RPC = require('/app/src/services/mcpRpc');
const objectService = require('/app/src/services/objectService');

if (String(process.env.APP_URL || '').indexOf('staging') < 0) { console.log('ROT nicht Staging (APP_URL), Abbruch'); process.exit(1); }
const BASIS = String(process.env.APP_URL).replace(/\/+$/, '');
const DOM = '@partner-pruefung.dealpilot.test';
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK ' : 'ROT ') + t); };
const info = (t) => console.log('INFO ' + t);
const zug = (uid, zid) => ({ user_id: uid, zugang_id: null, role: 'user', zustand: {}, kanal: 'mcp-live-portal-' + (zid || 1), dokumente_lesen: true });
async function ruf(uid, name, args, zid) { const r = await W.aufrufen(zug(uid, zid), name, args || {}, BASIS); return r.ergebnis || {}; }
async function rpc(uid, name, args) {
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args || {} } }, zug(uid, 'rpc'), BASIS);
  const res = r.result || {};
  let j = res.structuredContent;
  if (!j) { try { j = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { j = {}; } }
  return { res, j: j || {}, text: (res.content || []).map((c) => c.text).join('\n') };
}
async function zweiSchritte(uid, name, args, zid) {
  const r1 = await ruf(uid, name, args, zid);
  if (!(r1.bestaetigung_noetig && r1.naechster_aufruf)) return { r1, r2: null };
  const r2 = await ruf(uid, r1.naechster_aufruf.name, r1.naechster_aufruf.arguments, zid);
  return { r1, r2 };
}
const aufraeumen = [];
const PORTAL = ['partner_einladungen', 'partner_plaetze', 'partner_marke', 'partner_aufgaben', 'partner_meldungen', 'partner_kunde_einladen', 'partner_einladung_widerrufen',
  'partner_platz_zuweisen', 'partner_aufgabe_anlegen', 'partner_aufgabe_erinnern', 'partner_aufgabe_abschliessen', 'partner_uebergabe_widerrufen', 'partner_meldungen_gelesen'];

(async () => {
  const p = (await query('SELECT id FROM users WHERE email = $1', ['partner-test' + DOM])).rows[0];
  const a = (await query('SELECT id FROM users WHERE email = $1', ['kunde-a' + DOM])).rows[0];
  if (!p || !a) { console.log('ROT Partner-Testkonto fehlt (erst tools/partner-testkonto-anlegen.js)'); process.exit(1); }
  const rs = (await query('SELECT id FROM resellers WHERE owner_user_id = $1', [p.id])).rows[0];
  const kl = (await query(`SELECT c.id, c.display_name, c.kundennummer, u.email FROM reseller_clients c JOIN users u ON u.id = c.user_id WHERE c.reseller_id = $1`, [rs.id])).rows;
  const st = (await query(`SELECT o.data::jsonb->>'str' AS str FROM object_shares s JOIN objects o ON o.id = s.kopie_object_id WHERE s.reseller_id = $1`, [rs.id])).rows;
  const NEU = 'portal-einladung' + DOM;
  const verboten = [NEU, 'Prüfperson Portal'];
  kl.forEach((k) => { if (k.display_name) { verboten.push(k.display_name); k.display_name.split(/\s+/).filter((t) => t.length >= 4).forEach((t) => verboten.push(t)); } if (k.email) verboten.push(k.email); if (k.kundennummer) verboten.push(k.kundennummer); });
  st.forEach((s) => { if (s.str) verboten.push(s.str); });
  const leck = (x) => { const t = (typeof x === 'string' ? x : JSON.stringify(x)).toLowerCase(); return verboten.filter((v) => t.indexOf(String(v).toLowerCase()) >= 0); };
  info(kl.length + ' Kunden am Testpartner, ' + verboten.length + ' gesperrte Klartexte');

  /* 1 · Rechte und tools/list über den Endpunkt */
  const lp = (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zug(p.id, 'rpc'), BASIS)).result.tools.map((t) => t.name);
  const la = (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zug(a.id, 'rpc'), BASIS)).result.tools.map((t) => t.name);
  ok(PORTAL.every((x) => lp.indexOf(x) >= 0) && !la.some((x) => PORTAL.indexOf(x) >= 0), 'tools/list: Partner ' + lp.length + ' Werkzeuge mit allen 13 Portal-Werkzeugen, Kunde A ' + la.length + ' ohne');
  const g = await rpc(a.id, 'partner_plaetze', {});
  ok(g.res.isError === true && g.j.gesperrt === 'partner', 'Kunde A (kein Partner-Paket): partner_plaetze über den Endpunkt abgewiesen');
  const g2 = await ruf(a.id, 'partner_kunde_einladen', { name: 'X', email: 'x' + DOM });
  ok(g2.nicht_ausgefuehrt && !g2.naechster_aufruf, 'Kunde A: Einladen ohne Rückfrage abgewiesen');

  /* 2 · Lesen über den Endpunkt */
  for (const w of ['partner_einladungen', 'partner_plaetze', 'partner_marke', 'partner_aufgaben', 'partner_meldungen']) {
    const r = await rpc(p.id, w, {});
    const kurz = w === 'partner_plaetze' ? 'Plätze ' + JSON.stringify(r.j.kundenplaetze) + ', wartet ' + (r.j.kunden_warten || []).length + ', Team ' + (r.j.team || []).length
      : w === 'partner_marke' ? 'Whitelabel ' + (r.j.marke && r.j.marke.whitelabel) + ', Logo ' + (r.j.logo && r.j.logo.hell) + ', Akzent ' + (r.j.farben && r.j.farben.akzent)
      : w === 'partner_einladungen' ? (r.j.einladungen || []).length + ' offen'
      : w === 'partner_aufgaben' ? (r.j.aufgaben || []).length + ' Aufgaben' : (r.j.meldungen || []).length + ' Meldungen, ' + ((r.j.kennzahlen || {}).ungelesen || 0) + ' ungelesen';
    ok(r.j.ok === true && r.j.art === w && !leck(r.j).length && !leck(r.text).length && !/data:image|base64,/.test(r.text), w + ': ' + kurz + (leck(r.text).length ? ' · LECK ' + leck(r.text).length : ''));
  }

  /* 3 · Einladen an eine Testadresse und zurückziehen */
  const vorI = (await query(`SELECT COUNT(*)::int AS n FROM reseller_invites WHERE reseller_id = $1 AND lower(email) = $2`, [rs.id, NEU])).rows[0].n;
  let e1 = await ruf(p.id, 'partner_kunde_einladen', { name: 'Prüfperson Portal', email: NEU }, 2);
  const nachR = (await query(`SELECT COUNT(*)::int AS n FROM reseller_invites WHERE reseller_id = $1 AND lower(email) = $2`, [rs.id, NEU])).rows[0].n;
  ok(e1.bestaetigung_noetig === true && nachR === vorI && /Testadresse/.test(e1.frage || '') && !leck(e1.frage || '').length, 'Einladen: erst Rückfrage, nichts angelegt (' + e1.frage + ')');
  e1 = await ruf(p.id, e1.naechster_aufruf.name, e1.naechster_aufruf.arguments, 2);
  const inv = (await query(`SELECT id, status FROM reseller_invites WHERE reseller_id = $1 AND lower(email) = $2 ORDER BY invited_at DESC LIMIT 1`, [rs.id, NEU])).rows[0];
  if (inv) aufraeumen.push(['DELETE FROM reseller_invites WHERE id = $1', [inv.id]]);
  ok(e1.ok === true && e1.mail === 'testadresse' && inv && inv.status === 'pending' && !/token|rp_invite/i.test(JSON.stringify(e1)), 'Einladen nach dem Ja: Einladung offen in der Datenbank, keine Mail (Testadresse), kein Token im Ergebnis');
  const el = await rpc(p.id, 'partner_einladungen', {});
  const meine = (el.j.einladungen || []).find((x) => x.einladung_id === (inv && inv.id));
  ok(meine && meine.adresse === 'p…@p….test' && !leck(el.text).length, 'partner_einladungen zeigt sie nur maskiert (' + (meine && meine.adresse) + ')');
  const w1 = await zweiSchritte(p.id, 'partner_einladung_widerrufen', { einladung_id: inv && inv.id }, 3);
  const invNach = inv ? (await query('SELECT status FROM reseller_invites WHERE id = $1', [inv.id])).rows[0] : null;
  ok(w1.r1.bestaetigung_noetig && w1.r2 && w1.r2.ok === true && invNach && invNach.status === 'revoked', 'Einladung zurückziehen: Rückfrage, dann revoked');

  /* 4 · Platz: nur die Sperren (kein wartender Kunde im Testkonto) */
  const ka = kl.find((k) => /^kunde-a/.test(k.email)), kb = kl.find((k) => /^kunde-b/.test(k.email));
  const pz = await ruf(p.id, 'partner_platz_zuweisen', { kunden_id: ka.id }, 4);
  const pz2 = await ruf(p.id, 'partner_platz_zuweisen', { kunden_id: kb.id }, 4);
  ok(pz.nicht_ausgefuehrt && !pz.naechster_aufruf && pz2.nicht_ausgefuehrt && !pz2.naechster_aufruf, 'Platz geben: Kunde A ' + pz.grund + ', Kunde B ' + pz2.grund + ', nichts geändert');

  /* 5 · Aufgabe an Kunde A: anlegen, erinnern, abschließen */
  const t1 = await zweiSchritte(p.id, 'partner_aufgabe_anlegen', { titel: 'Prüfaufgabe Portal (Test)', art: 'frei', kunden_ids: [ka.id] }, 5);
  const au = (await query(`SELECT a.id, a.status, k.client_id FROM partner_aufgaben a JOIN partner_aufgaben_kunden k ON k.aufgabe_id = a.id WHERE a.reseller_id = $1 AND a.titel = 'Prüfaufgabe Portal (Test)' ORDER BY a.erstellt_am DESC LIMIT 1`, [rs.id])).rows[0];
  if (au) aufraeumen.push(['DELETE FROM partner_aufgaben WHERE id = $1', [au.id]]);
  ok(t1.r1.bestaetigung_noetig && /an Kunde \d+ stellen/.test(t1.r1.frage || '') && t1.r2 && t1.r2.ok === true && au && au.client_id === ka.id, 'Aufgabe anlegen: Rückfrage (' + (t1.r1.frage || '').slice(0, 80) + '), dann an genau Kunde A');
  const t2 = await zweiSchritte(p.id, 'partner_aufgabe_erinnern', { aufgabe_id: au && au.id }, 6);
  const er = au ? (await query('SELECT letzte_erinnerung_am FROM partner_aufgaben_kunden WHERE aufgabe_id = $1', [au.id])).rows[0] : null;
  ok(t2.r2 && t2.r2.ok === true && er && er.letzte_erinnerung_am, 'Erinnern: nach dem Ja Erinnerung gesetzt (' + (t2.r2 && t2.r2.hinweis) + ')');
  const t3 = await zweiSchritte(p.id, 'partner_aufgabe_abschliessen', { aufgabe_id: au && au.id }, 7);
  const ab = au ? (await query('SELECT status FROM partner_aufgaben WHERE id = $1', [au.id])).rows[0] : null;
  ok(t3.r2 && t3.r2.ok === true && ab && ab.status === 'abgeschlossen', 'Abschließen: nach dem Ja abgeschlossen');
  const la2 = await rpc(p.id, 'partner_aufgaben', {});
  ok((la2.j.aufgaben || []).some((x) => x.aufgabe_id === (au && au.id) && x.abgeschlossen) && !leck(la2.text).length, 'partner_aufgaben zeigt sie abgeschlossen, ohne Klartext');

  /* 6 · Übergabe an Kunde B und Widerruf */
  const ob = await objectService.create(p.id, { data: { str: 'Prüferweg', hnr: '2', plz: '32052', ort: 'Herford', objart: 'ETW', kp: '189000', wfl: '60', baujahr: '1992' }, aiAnalysis: null, photos: [] });
  aufraeumen.push(['DELETE FROM objects WHERE id = $1 AND user_id = $2', [ob.id, p.id]]);
  const u = await zweiSchritte(p.id, 'partner_objekt_uebergeben', { objekt_id: ob.id, kunden_id: kb.id }, 8);
  const ue = (await query('SELECT id, status FROM objekt_uebergaben WHERE object_id = $1', [ob.id])).rows[0];
  if (ue) aufraeumen.unshift(['DELETE FROM objekt_uebergaben WHERE id = $1', [ue.id]]);
  ok(u.r2 && u.r2.ok === true && ue && ue.status === 'gesendet', 'Übergabe an Kunde B angelegt (Mail an Testadresse)');
  const wu = await zweiSchritte(p.id, 'partner_uebergabe_widerrufen', { uebergabe_id: ue && ue.id }, 9);
  const ue2 = ue ? (await query('SELECT status FROM objekt_uebergaben WHERE id = $1', [ue.id])).rows[0] : null;
  ok(wu.r1.bestaetigung_noetig && /widerrufen/.test(wu.r1.frage || '') && wu.r2 && wu.r2.ok === true && ue2 && ue2.status === 'widerrufen', 'Übergabe widerrufen: Rückfrage, dann widerrufen');

  /* 7 · Meldungen gelesen (danach den alten Stand wiederherstellen) */
  const ung = (await query('SELECT id FROM partner_meldungen WHERE reseller_id = $1 AND gelesen_am IS NULL', [rs.id])).rows.map((x) => x.id);
  if (!ung.length) {
    const r = await ruf(p.id, 'partner_meldungen_gelesen', {}, 10);
    ok(r.nicht_ausgefuehrt && !r.naechster_aufruf, 'Meldungen gelesen: keine ungelesenen, nichts zu tun');
  } else {
    aufraeumen.push(['UPDATE partner_meldungen SET gelesen_am = NULL WHERE id = ANY($1::uuid[])', [ung]]);
    const r = await zweiSchritte(p.id, 'partner_meldungen_gelesen', { anzahl: ung.length }, 10);
    const rest = (await query('SELECT COUNT(*)::int AS n FROM partner_meldungen WHERE reseller_id = $1 AND gelesen_am IS NULL', [rs.id])).rows[0].n;
    ok(r.r2 && r.r2.ok === true && rest === 0, 'Meldungen gelesen: ' + ung.length + ' markiert (danach zurückgesetzt)');
  }
})().catch((e) => { ok(false, 'Abbruch: ' + (e && e.stack || e)); }).finally(async () => {
  for (const [sql, p] of aufraeumen) { try { await query(sql, p); } catch (e) { ok(false, 'Aufräumen: ' + e.message); } }
  info('aufgeräumt: ' + aufraeumen.length + ' Schritte');
  console.log(rot ? 'ROT ' + rot : 'OK alles grün');
  process.exit(rot ? 1 : 0);
});
