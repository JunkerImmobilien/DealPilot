'use strict';
/* tools/v7400b-mess.live.cjs · v7400b — NUR STAGING, läuft IM Backend-Container (docker exec -i -w /app dealpilot-backend node - auf|ab).
   Nachweis v7400b: Quick-Check ohne Objekt im Connector (quickcheck_auswertung, echte Mietspiegel-Route, echte Landesverordnungen)
   mit und ohne Angebotsmiete aus einer Marktpreisindikation (Karte wie karteAusBericht, erfunden, nichts gekauft). Testkonto
   @v7400b-pruefer.dealpilot.test (is_test_user, kein Login), nichts gespeichert. Ausgabe JSON in einer Zeile „ERGEBNIS …“, das
   Kurz-Token geht nur in /tmp/v7400b-tok.json im Container. „ab“ löscht das Testkonto. Nie Produktion. */
const fs = require('fs');
const { query } = require('./src/db/pool');
const jwt = require('./src/utils/jwt');
const MODUS = process.argv[2] || 'auf';
const EMAIL = 'mess@v7400b-pruefer.dealpilot.test';
if (!/staging/i.test(String(process.env.APP_URL || '') + ' ' + String(process.env.FRONTEND_URL || ''))) { console.log('ABBRUCH nur Staging'); process.exit(2); }
/* dieselbe erfundene Karte wie im Browser (tools/v7400b-mess-browser.mjs KARTE) */
const KARTE = { mw: { low: 380000, med: 420000, high: 460000 }, mm: { low: 3150, med: 3469, high: 3790, qm: 8.26 } };
const ARGS = { kaufpreis: 420000, nettokaltmiete_monat: 2400, wohnflaeche: 420, plz: '32052', ort: 'Herford', objektart: 'MFH', baujahr: 1965,
  einheiten: 6, zustand: 'keine_angabe', hausgeld_monat: 280, nicht_umlagefaehig_prozent: 80, zins: 4.76, tilgung: 1.5, lageklasse: 'B' };

function kartentext(e) {   /* wie tools/mcp-quickcheck-pruefen.mjs, nur Miete und Mietpotenzial */
  const t = [];
  if (e.miete) { t.push('Angesetzte Miete', e.miete.text, e.miete.wert, ...e.miete.zeilen, e.miete.potenzial_text); if (e.miete.recht.length) t.push(e.miete.recht.join(' · ') + '.'); }
  if (e.mietpotenzial) { t.push('Mietpotenzial'); e.mietpotenzial.balken.forEach((b) => t.push(b.wert, b.plus, b.titel)); t.push(e.mietpotenzial.text, e.mietpotenzial.hinweis); }
  return t.filter((x) => x != null && x !== '').join(' ');
}

(async () => {
  let u = (await query('SELECT id, email, name FROM users WHERE email = $1', [EMAIL])).rows[0];
  if (MODUS === 'ab') {
    if (u) await require('./src/services/userService').deleteUser(u.id);
    const rest = (await query('SELECT count(*)::int AS n FROM users WHERE email = $1', [EMAIL])).rows[0].n;
    console.log('ABGERAEUMT ' + (u ? 'ja' : 'war nicht da') + ', Konten übrig ' + rest);
    process.exit(0);
  }
  if (!u) u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'v7400b Pruefer', true, now()) RETURNING id, email, name", [EMAIL])).rows[0];
  await require('./src/services/planService').setUserPlanManual(u.id, 'pro', 'yearly', 2);
  const QC = require('./src/services/mcp/quickcheck');
  const ctx = { userId: u.id };
  const lauf = async (karte) => {
    const e = await QC.quickcheck_auswertung(ctx, Object.assign({}, ARGS), karte ? { markt: karte } : undefined);
    return { score: e.ersteinschaetzung && e.ersteinschaetzung.score, sub: e.ersteinschaetzung && e.ersteinschaetzung.teilscores, text: kartentext(e),
      szenarien: e.szenarien ? JSON.stringify(e.szenarien).slice(0, 600) : null };
  };
  const out = { user: u.id, mit: await lauf(KARTE), ohne: await lauf(null) };
  fs.writeFileSync('/tmp/v7400b-tok.json', JSON.stringify({ id: u.id, email: u.email, name: u.name, role: 'user', t: jwt.signKurz({ userId: u.id, email: u.email, name: u.name }, '30m') }));
  console.log('ERGEBNIS ' + JSON.stringify(out));
  process.exit(0);
})().catch((e) => { console.log('FEHLER ' + (e && e.stack || e)); process.exit(1); });
