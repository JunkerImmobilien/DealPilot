'use strict';
/* tools/v7410-mess.live.cjs · v7410 — NUR STAGING, läuft IM Backend-Container (docker exec -i -w /app -e V7410_ANSCHRIFT_B64=… dealpilot-backend node - auf|ab).
   Nachweis v7410 (Marcel 10.12.2026: Neuvermietung = Oberwert × Faktor, darunter Schnitt und Spanne aus der genauesten Quelle, Angebote
   nachrangig): Quick-Check ohne Objekt im Connector (quickcheck_auswertung, echte Mietspiegel-Route, echte Landesverordnungen) für den
   erfundenen MFH-Fall aus v7400b mit und ohne Karte und für die vier Fälle aus tools/mcp-quickcheck/app-referenz.json. Die Werte der
   Mietspiegel-Route, die der Quick-Check liest (unten, mittel, oben), werden mitgeschrieben. Optional das Werkzeug mietspiegel für eine
   Anschrift (Umgebung V7410_ANSCHRIFT_B64, base64 von „Straße|Nr|PLZ|Ort|Baujahr|Fläche|Art“, nicht im Repo). Testkonto @v7410-pruefer.dealpilot.test (is_test_user,
   kein Login), nichts gespeichert. Ausgabe „ERGEBNIS …“ in einer Zeile, das Kurz-Token nur in /tmp/v7410-tok.json. „ab“ löscht das Konto. */
const fs = require('fs');
const { query } = require('./src/db/pool');
const jwt = require('./src/utils/jwt');
const MODUS = process.argv[2] || 'auf';
const ANSCHRIFT = process.env.V7410_ANSCHRIFT_B64 ? Buffer.from(process.env.V7410_ANSCHRIFT_B64, 'base64').toString('utf8') : '';
const EMAIL = 'mess@v7410-pruefer.dealpilot.test';
if (!/staging/i.test(String(process.env.APP_URL || '') + ' ' + String(process.env.FRONTEND_URL || ''))) { console.log('ABBRUCH nur Staging'); process.exit(2); }
const KARTE = { mw: { low: 380000, med: 420000, high: 460000 }, mm: { low: 3150, med: 3469, high: 3790, qm: 8.26 } };
const ARGS = { kaufpreis: 420000, nettokaltmiete_monat: 2400, wohnflaeche: 420, plz: '32052', ort: 'Herford', objektart: 'MFH', baujahr: 1965,
  einheiten: 6, zustand: 'keine_angabe', hausgeld_monat: 280, nicht_umlagefaehig_prozent: 80, zins: 4.76, tilgung: 1.5, lageklasse: 'B' };
const num = (v) => { if (v == null || v === '') return undefined; const x = Number(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(x) ? x : undefined; };
function argumente(i) {   /* wie tools/mcp-quickcheck-pruefen.mjs */
  const a = { kaufpreis: num(i.kp), nettokaltmiete_monat: num(i.nkm), wohnflaeche: num(i.wfl), plz: i.plz, ort: i.ort, objektart: i.objektart || undefined,
    baujahr: num(i.bj), einheiten: num(i.einheiten), zustand: i.zustand || 'keine_angabe', hausgeld_monat: num(i.hg), nicht_umlagefaehig_prozent: num(i.hg_split),
    zins: num(i.zins), tilgung: num(i.tilg), lageklasse: i.lageklasse || undefined };
  Object.keys(a).forEach((k) => a[k] === undefined && delete a[k]);
  return a;
}
function kartentext(e) {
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
  if (!u) u = (await query("INSERT INTO users (email, password_hash, name, is_test_user, email_verified_at) VALUES ($1, 'pruefer-kein-login', 'v7410 Pruefer', true, now()) RETURNING id, email, name", [EMAIL])).rows[0];
  await require('./src/services/planService').setUserPlanManual(u.id, 'pro', 'yearly', 2);
  const QC = require('./src/services/mcp/quickcheck');
  const orig = QC._deps().mietspiegel, ms = {};
  QC._setzeDeps({ mietspiegel: async (uid, q) => { const r = await orig(uid, q); if (r && r.werte) ms[q.ags] = { unten: r.werte.unten, mittel: r.werte.mittel, oben: r.werte.oben }; return r; } });
  const ctx = { userId: u.id };
  const lauf = async (args, karte) => {
    const e = await QC.quickcheck_auswertung(ctx, Object.assign({}, args), karte ? { markt: karte } : undefined);
    return { score: e.ersteinschaetzung && e.ersteinschaetzung.score, text: kartentext(e), neu: e.miete ? e.miete.neuvermietung || null : null };
  };
  const out = { user: u.id, mit: await lauf(ARGS, KARTE), ohne: await lauf(ARGS, null), ref: [] };
  const REF = JSON.parse(fs.readFileSync('/tmp/v7410-ref.json', 'utf8'))   /* die Eingaben der vier Fälle, vom Browser-Skript hineinkopiert */;
  for (const f of REF) out.ref.push(Object.assign({ name: f.name }, await lauf(argumente(f.inputs), null)));
  out.mietspiegel = ms;
  QC._setzeDeps(null);
  if (ANSCHRIFT) {
    const [strasse, hnr, plz, ort, bj, wfl, art] = ANSCHRIFT.split('|');
    const e = await require('./src/services/mcp/mietspiegel').mietspiegel(ctx, { strasse, hnr, plz, ort, baujahr: Number(bj), wohnflaeche: Number(wfl), objektart: art });
    out.anschrift = { neuvermietung: e.neuvermietung, vergleich: e.wohnungen && e.wohnungen[0] && e.wohnungen[0].ortsuebliche_vergleichsmiete,
      text: e._darstellung && e._darstellung.markdown ? e._darstellung.markdown.split('\n').filter((z) => /Neuvermietung|Schnitt|Angebote/.test(z)).join(' | ') : null };
  }
  fs.writeFileSync('/tmp/v7410-tok.json', JSON.stringify({ id: u.id, email: u.email, name: u.name, role: 'user', t: jwt.signKurz({ userId: u.id, email: u.email, name: u.name }, '30m') }));
  console.log('ERGEBNIS ' + JSON.stringify(out));
  process.exit(0);
})().catch((e) => { console.log('FEHLER ' + (e && e.stack || e)); process.exit(1); });
