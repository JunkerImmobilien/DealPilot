/*
 * v5630 · Live-Teil von tools/newsletter-einwilligung-pruefen.mjs — NUR Staging,
 * läuft im Container dealpilot-backend (node -, Arbeitsverzeichnis /app).
 * Echte Route, echte Datenbank. Testkonten @newsletter-pruefer.dealpilot.test
 * (Testadressen gehen im mailerService nie über SMTP). Räumt vorher und nachher ab.
 */
const http = require('http');
const { query } = require('/app/src/db/pool');
const NL = require('/app/src/services/newsletterService');
const BC = require('/app/src/services/broadcastService');
const verify = require('/app/src/services/emailVerifyService');

const PORT = process.env.PORT || 3000;
const DOMAIN = '@newsletter-pruefer.dealpilot.test';
let fehler = 0, n = 0;
const ok = (bed, text) => { n++; if (!bed) { fehler++; console.log('  ROT  ' + text); } else console.log('  ok   ' + text); };

function anfrage(method, pfad, body, typ) {
  return new Promise((res, rej) => {
    const daten = body == null ? null : (typ === 'form' ? body : JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port: PORT, method, path: pfad,
      headers: Object.assign({ 'user-agent': 'newsletter-pruefer' },
        daten ? { 'content-type': typ === 'form' ? 'application/x-www-form-urlencoded' : 'application/json', 'content-length': Buffer.byteLength(daten) } : {}) },
    (x) => { let t = ''; x.on('data', (c) => { t += c; }); x.on('end', () => res({ status: x.statusCode, text: t })); });
    r.on('error', rej);
    if (daten) r.write(daten);
    r.end();
  });
}

async function aufraeumen() {
  await query("DELETE FROM users WHERE email LIKE '%' || $1", [DOMAIN]);
}

async function nutzer(mail) {
  const r = await query('SELECT id, newsletter_consent, newsletter_consent_at, email_verified_at FROM users WHERE email = $1', [mail]);
  return r.rows[0];
}
async function protokoll(id) {
  const r = await query("SELECT kontext FROM consent_log WHERE user_id = $1 AND art = 'newsletter' ORDER BY accepted_at, id", [id]);
  return r.rows.map((x) => (typeof x.kontext === 'string' ? JSON.parse(x.kontext) : x.kontext));
}

(async () => {
  try {
    if (!/staging/i.test(process.env.APP_URL || process.env.FRONTEND_BASE_URL || '')) {
      console.log('  ROT  kein Staging (APP_URL) - Abbruch'); fehler++; n++; return;
    }
    await aufraeumen();
    const mAn = 'mit' + Date.now() + DOMAIN, mAus = 'ohne' + Date.now() + DOMAIN;

    const r1 = await anfrage('POST', '/api/v1/auth/register-with-verify', { name: 'Pia Prüfer', email: mAn, password: 'pruefer-passwort-1', newsletter: true });
    ok(r1.status >= 200 && r1.status < 300, 'Registrierung mit Häkchen: ' + r1.status);
    const u1 = await nutzer(mAn);
    ok(u1 && u1.newsletter_consent === true && u1.newsletter_consent_at, 'mit Häkchen: Einwilligung gespeichert');
    let p1 = await protokoll(u1.id);
    ok(p1.length === 1 && p1[0].an === true && p1[0].quelle === 'registrierung' && p1[0].text === NL.TEXT, 'mit Häkchen: Protokoll mit Wortlaut');
    let liste = (await BC.listRecipients('newsletter')).map((x) => x.id);
    ok(!liste.includes(u1.id), 'vor der Bestätigung KEIN Empfänger (Double-Opt-in)');

    const r2 = await anfrage('POST', '/api/v1/auth/register-with-verify', { name: 'Olaf Ohne', email: mAus, password: 'pruefer-passwort-2' });
    ok(r2.status >= 200 && r2.status < 300, 'Registrierung ohne Häkchen: ' + r2.status);
    const u2 = await nutzer(mAus);
    ok(u2 && u2.newsletter_consent === false && !u2.newsletter_consent_at, 'ohne Häkchen: keine Einwilligung');
    ok((await protokoll(u2.id)).length === 0, 'ohne Häkchen: kein Protokolleintrag');

    const t1 = await verify.createVerifyToken(u1.id);
    const v1 = await anfrage('GET', '/api/v1/auth/verify-email?token=' + t1);
    ok(v1.status < 400, 'Bestätigungslink angenommen (' + v1.status + ')');
    p1 = await protokoll(u1.id);
    ok(p1.length === 2 && p1[1].quelle === 'double_opt_in', 'Double-Opt-in protokolliert');
    liste = (await BC.listRecipients('newsletter')).map((x) => x.id);
    ok(liste.includes(u1.id), 'nach der Bestätigung Empfänger');
    const t1b = await verify.createVerifyToken(u1.id);
    await anfrage('GET', '/api/v1/auth/verify-email?token=' + t1b);
    ok((await protokoll(u1.id)).length === 2, 'zweiter Klick protokolliert nicht erneut');

    const t2 = await verify.createVerifyToken(u2.id);
    await anfrage('GET', '/api/v1/auth/verify-email?token=' + t2);
    liste = (await BC.listRecipients('newsletter')).map((x) => x.id);
    ok(!liste.includes(u2.id), 'bestätigt, aber ohne Einwilligung: kein Empfänger');
    ok((await BC.listRecipients('operational')).some((x) => x.id === u2.id), 'Betriebsmodus erreicht weiter alle');

    const pfad = '/api/v1/public/newsletter/abmelden?u=' + u1.id + '&t=' + NL.signatur(u1.id);
    const g = await anfrage('GET', pfad);
    ok(g.status === 200 && /Abmelden/.test(g.text), 'GET zeigt die Seite mit Knopf');
    ok((await nutzer(mAn)).newsletter_consent === true, 'GET meldet NICHT ab');
    const falsch = await anfrage('POST', '/api/v1/public/newsletter/abmelden?u=' + u1.id + '&t=' + NL.signatur(u2.id), '');
    ok(falsch.status === 400 && (await nutzer(mAn)).newsletter_consent === true, 'POST mit fremder Signatur abgewiesen');
    const pst = await anfrage('POST', pfad, 'List-Unsubscribe=One-Click', 'form');
    ok(pst.status === 200 && /abgemeldet/.test(pst.text), 'POST (One-Click) meldet ab');
    const u1b = await nutzer(mAn);
    ok(u1b.newsletter_consent === false && !u1b.newsletter_consent_at, 'Einwilligung aus');
    p1 = await protokoll(u1.id);
    ok(p1.length === 3 && p1[2].an === false && p1[2].quelle === 'list_unsubscribe', 'Abmeldung protokolliert');
    liste = (await BC.listRecipients('newsletter')).map((x) => x.id);
    ok(!liste.includes(u1.id), 'nach Abmeldung kein Empfänger');

    await NL.setzen({ userId: u2.id, an: true, quelle: 'einstellungen' });
    ok((await BC.listRecipients('newsletter')).some((x) => x.id === u2.id), 'Schalter in den Einstellungen: Bestandskunde mit bestätigter Adresse wird Empfänger');
  } catch (e) {
    fehler++; n++; console.log('  ROT  Ausnahme: ' + (e && e.stack || e));
  } finally {
    try { await aufraeumen(); const r = await query("SELECT count(*)::int n FROM users WHERE email LIKE '%' || $1", [DOMAIN]); ok(r.rows[0].n === 0, 'Testkonten abgeräumt'); }
    catch (e) { fehler++; n++; console.log('  ROT  Aufräumen: ' + e.message); }
    console.log('LIVE ' + n + ' ' + fehler);
    process.exit(0);
  }
})();
