#!/usr/bin/env node
/*
 * v5630 · Prüfer: Einwilligung in E-Mails mit Neuigkeiten und Angeboten (Newsletter).
 *
 *   A · ohne Datenbank, mit den ECHTEN Modulen (nur db/pool, config, Mailversand ersetzt):
 *       newsletterService (setzen/bestaetigt/Signatur), broadcastService (Empfängerkreis
 *       mit Double-Opt-in, Abmeldelink je Empfänger, List-Unsubscribe, Werbesperre im
 *       Betriebsmodus), verifyMailTemplate (ohne Häkchen byte-gleich zum Stand vor v5630),
 *       Verdrahtung in Route, Fenster, Einstellungen, Datenschutz. Dazu Gegenproben.
 *   B · --live  NUR Staging, echte Datenbank im Container dealpilot-backend
 *       (tools/newsletter-einwilligung-pruefen.live.cjs): Registrierung mit und ohne
 *       Häkchen über die echte Route, Double-Opt-in über den echten Bestätigungslink,
 *       Empfängerliste, GET des Abmeldelinks meldet NICHT ab, POST meldet ab, Protokoll.
 *       Testkonten @newsletter-pruefer.dealpilot.test, räumt selbst ab.
 *
 * Aufruf: node tools/newsletter-einwilligung-pruefen.mjs [--live]
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(WURZEL, 'backend', 'src');
const ALT_STAND = 'caca97599';   /* Stand vor v5630 */
const LIVE = process.argv.includes('--live');

let fehler = 0, n = 0;
const ok = (bed, text) => { n++; if (!bed) { fehler++; console.log('  ROT  ' + text); } else console.log('  ok   ' + text); };
const lies = (rel) => readFileSync(join(WURZEL, rel), 'utf8');

/* ── Ersatzmodule ─────────────────────────────────────────────── */
const abfragen = [];
let antwort = () => ({ rows: [], rowCount: 0 });
const stub = (rel, exp) => { const f = require.resolve(join(SRC, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp }; };
stub('db/pool.js', { query: async (sql, p) => { abfragen.push({ sql, p }); return antwort(sql, p); }, pool: {} });
stub('config.js', { auth: { jwtSecret: 'pruefer-geheimnis-'.repeat(3), verifyGnadenfristStunden: 6 } });
const gesendet = [];
stub('services/mailerService.js', { sendMail: async (o) => { gesendet.push(o); return { dryRun: false, to: o.to }; } });
stub('services/mailLayout.js', {
  _esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
  wrap: (o) => '<html>' + o.heroTitle + o.bodyHtml + '<footer>' + o.footerNote + '</footer></html>'
});

const NL = require(join(SRC, 'services', 'newsletterService.js'));
const BC = require(join(SRC, 'services', 'broadcastService.js'));
const VT = require(join(SRC, 'services', 'verifyMailTemplate.js'));

console.log('A · newsletterService');
abfragen.length = 0;
antwort = (sql) => /INSERT INTO consent_log/.test(sql) ? { rows: [{ id: 1, accepted_at: new Date() }], rowCount: 1 } : { rows: [], rowCount: 1 };
await NL.setzen({ userId: '11111111-1111-1111-1111-111111111111', an: true, quelle: 'registrierung', userAgent: 'UA' });
const upd = abfragen.find((q) => /UPDATE users SET newsletter_consent/.test(q.sql));
const log = abfragen.find((q) => /INSERT INTO consent_log/.test(q.sql));
ok(upd && upd.p[1] === true, 'an: users.newsletter_consent = true');
ok(log && log.p[1] === 'newsletter' && log.p[2] === NL.VERSION, 'an: consent_log Art newsletter mit Version');
const k1 = log && JSON.parse(log.p[4]);
ok(k1 && k1.an === true && k1.quelle === 'registrierung' && k1.text === NL.TEXT, 'an: Protokoll trägt Wortlaut und Quelle');
abfragen.length = 0;
await NL.setzen({ userId: '11111111-1111-1111-1111-111111111111', an: false, quelle: 'abmeldelink' });
const upd2 = abfragen.find((q) => /UPDATE users SET newsletter_consent/.test(q.sql));
const k2 = JSON.parse(abfragen.find((q) => /INSERT INTO consent_log/.test(q.sql)).p[4]);
ok(upd2.p[1] === false && k2.an === false && k2.quelle === 'abmeldelink', 'aus: false und Widerruf protokolliert');
abfragen.length = 0;
await NL.setzen({ userId: '11111111-1111-1111-1111-111111111111', an: 'ja', quelle: 'x' });
ok(abfragen.find((q) => /UPDATE users/.test(q.sql)).p[1] === false, 'nur true (Boolean) ist Einwilligung, "ja" nicht');
antwort = (sql) => /SELECT newsletter_consent FROM users/.test(sql) ? { rows: [{ newsletter_consent: false }] } : { rows: [{ id: 1 }] };
abfragen.length = 0;
ok(await NL.bestaetigt({ userId: 'u' }) === false && !abfragen.some((q) => /consent_log/.test(q.sql)), 'Double-Opt-in ohne Einwilligung protokolliert nichts');
antwort = (sql) => /SELECT newsletter_consent FROM users/.test(sql) ? { rows: [{ newsletter_consent: true }] } : { rows: [{ id: 1 }] };
abfragen.length = 0;
ok(await NL.bestaetigt({ userId: 'u' }) === true && JSON.parse(abfragen.find((q) => /consent_log/.test(q.sql)).p[4]).quelle === 'double_opt_in', 'Double-Opt-in mit Einwilligung protokolliert');

const U1 = '11111111-1111-1111-1111-111111111111', U2 = '22222222-2222-2222-2222-222222222222';
const s1 = NL.signatur(U1);
ok(NL.pruefeSignatur(U1, s1), 'Signatur gilt für den eigenen Nutzer');
ok(!NL.pruefeSignatur(U2, s1), 'Gegenprobe: fremder Nutzer mit derselben Signatur abgewiesen');
ok(!NL.pruefeSignatur(U1, s1.slice(0, -1) + (s1.slice(-1) === 'A' ? 'B' : 'A')), 'Gegenprobe: veränderte Signatur abgewiesen');
ok(!NL.pruefeSignatur(U1, ''), 'leere Signatur abgewiesen');
const url = NL.abmeldeUrl(U1);
ok(/\/api\/v1\/public\/newsletter\/abmelden\?u=1111.*&t=/.test(url), 'Abmeldelink zeigt auf die öffentliche Route');

console.log('A · broadcastService');
const wNl = BC._whereFor('newsletter'), wOp = BC._whereFor('operational');
ok(/newsletter_consent = true/.test(wNl) && /email_verified_at IS NOT NULL/.test(wNl), 'Newsletter nur mit Einwilligung UND bestätigter Adresse');
ok(wOp === 'WHERE is_active = true AND deleted_at IS NULL AND email IS NOT NULL', 'Betriebsmodus unverändert');
const pruefKreis = (w) => /newsletter_consent = true/.test(w) && /email_verified_at IS NOT NULL/.test(w);
ok(!pruefKreis(wNl.replace(' AND email_verified_at IS NOT NULL', '')), 'Gegenprobe: ohne Bestätigungsfilter wird die Regel rot');
const VORLAGE = (lies('frontend/admin/js/admin-app.js').match(/subject: '(Black Week[^']*)'/) || [])[1] || '';
const vorlageBody = (lies('frontend/admin/js/admin-app.js').match(/blackweek: \{[\s\S]*?body:([\s\S]*?)\n\s*\}\n\s*\};/) || [])[1] || '';
ok(VORLAGE && BC.istWerbung(VORLAGE, vorlageBody), 'Black-Week-Vorlage gilt als Werbung');
ok(!BC.istWerbung('Wartung am Sonntag', 'Die App ist am Sonntag von 2 bis 4 Uhr nicht erreichbar. 100 % deiner Daten bleiben erhalten.'), 'Wartungstext gilt nicht als Werbung');
ok(BC.istWerbung('Neu', '<p>Jetzt <b>20 % Rabatt</b></p>'), '20 % Rabatt in HTML erkannt');
ok(BC.istWerbung('Black Week', 'Nur heute'), '„Black Week“ mit Leerzeichen erkannt');
ok(BC.istWerbung('Cyber Monday', '') && BC.istWerbung('Info', 'Spare 30 % auf dein Abo'), '„Cyber Monday“ und „30 % auf“ erkannt');
ok(!/[\x00-\x08]/.test(lies('backend/src/services/broadcastService.js')), 'keine Steuerzeichen im Muster (\\b als Backspace)');
const hNl = BC.buildHtml('B', 'Text', 'newsletter', false), hOp = BC.buildHtml('B', 'Text', 'operational', false);
ok(hNl.includes(BC.ABMELDE_PLATZHALTER) && /abmelden/i.test(hNl), 'Newsletter-Fuß trägt Abmeldelink');
ok(!hOp.includes(BC.ABMELDE_PLATZHALTER), 'Betriebsmail ohne Abmeldelink');

gesendet.length = 0;
antwort = (sql) => {
  if (/SELECT id, email, name FROM users/.test(sql)) return { rows: [{ id: U1, email: 'a@x.test', name: 'A' }, { id: U2, email: 'b@x.test', name: 'B' }] };
  if (/INSERT INTO broadcasts/.test(sql)) return { rows: [{ id: 7 }] };
  return { rows: [], rowCount: 1 };
};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn) => realSetTimeout(fn, 0);
await BC.createAndSend({ mode: 'newsletter', subject: VORLAGE, bodyText: vorlageBody, asHtml: true });
await new Promise((r) => realSetTimeout(r, 50));
globalThis.setTimeout = realSetTimeout;
ok(gesendet.length === 2, 'Newsletter an beide Empfänger');
ok(gesendet.every((m) => !m.html.includes(BC.ABMELDE_PLATZHALTER)), 'Platzhalter in jeder Mail ersetzt');
ok(gesendet[0].html.includes(NL.abmeldeUrl(U1)) && gesendet[1].html.includes(NL.abmeldeUrl(U2)) && !gesendet[0].html.includes(NL.abmeldeUrl(U2)), 'jeder bekommt SEINEN Abmeldelink');
ok(gesendet[0].headers && gesendet[0].headers['List-Unsubscribe'] === '<' + NL.abmeldeUrl(U1) + '>'
  && gesendet[0].headers['List-Unsubscribe-Post'] === 'List-Unsubscribe=One-Click', 'List-Unsubscribe und One-Click-Kopfzeile');
let geworfen = null;
try { await BC.createAndSend({ mode: 'operational', subject: VORLAGE, bodyText: vorlageBody, asHtml: true }); } catch (e) { geworfen = e; }
ok(geworfen && geworfen.status === 400 && geworfen.code === 'werbung_im_betriebsmodus', 'Werbung im Betriebsmodus abgewiesen (400)');

console.log('A · Bestätigungsmail');
const dir = mkdtempSync(join(tmpdir(), 'nl-pruefer-'));
const altPfad = join(SRC, 'services', '_verifyMailTemplate_alt_pruefer.js');
try {
  const alt = execFileSync('git', ['show', ALT_STAND + ':backend/src/services/verifyMailTemplate.js'], { cwd: WURZEL, encoding: 'utf8' });
  writeFileSync(altPfad, alt);
  const VA = require(altPfad);
  ok(VA.renderVerifyMail('Pia', 'https://x/v?t=1') === VT.renderVerifyMail('Pia', 'https://x/v?t=1'), 'ohne Häkchen HTML byte-gleich zum Stand vor v5630');
  ok(VA.renderVerifyText('Pia', 'https://x/v?t=1') === VT.renderVerifyText('Pia', 'https://x/v?t=1'), 'ohne Häkchen Text byte-gleich');
} finally { try { require('node:fs').unlinkSync(altPfad); } catch (e) {} }
ok(/bestätigst du auch das/.test(VT.renderVerifyMail('Pia', 'u', null, { newsletter: true })), 'mit Häkchen nennt die HTML-Mail den Double-Opt-in');
ok(/bestätigst du auch das/.test(VT.renderVerifyText('Pia', 'u', null, { newsletter: true })), 'mit Häkchen nennt die Text-Mail den Double-Opt-in');

console.log('A · Verdrahtung');
const rwv = lies('backend/src/routes/registerWithVerify.js');
ok(/newsletter: z\.boolean\(\)\.optional\(\)/.test(rwv), 'RegisterSchema kennt newsletter (vorher still verworfen)');
ok(/newsletterService\.setzen\(\{ userId: user\.id, an: true, quelle: 'registrierung'/.test(rwv), 'register-with-verify speichert und protokolliert');
ok(/newsletterService\.bestaetigt\(/.test(rwv) && /_warUnbestaetigt/.test(rwv), 'verify-email protokolliert den Double-Opt-in nur beim ersten Klick');
ok(/newsletter: z\.boolean\(\)\.optional\(\)/.test(lies('backend/src/routes/auth.js')), '/auth/register kennt newsletter');
const reg = lies('frontend/js/register-easter-egg.js');
const box = (reg.match(/<input type="checkbox" id="dp-reg-newsletter"[^>]*>/) || [''])[0];
ok(box && !/checked/.test(box), 'Häkchen im Fenster nicht vorausgewählt');
ok(reg.includes(NL.TEXT), 'Wortlaut im Fenster = Wortlaut im Protokoll');
ok(/newsletter: !!\(document\.getElementById\('dp-reg-newsletter'\)/.test(reg), 'Fenster schickt das Häkchen mit');
const pflicht = (q) => /getElementById\('dp-reg-newsletter'\)[^\n]*\n?[^\n]*(!\s*\w+\.checked|\.checked\s*===\s*false)[^\n]*\n?[^\n]*_error/.test(q);
ok(!pflicht(reg), 'Häkchen ist keine Pflicht');
ok(pflicht("var x = document.getElementById('dp-reg-newsletter');\nif (!x.checked) { _error(errEl, 'Pflicht'); }"), 'Gegenprobe: ein Pflicht-Häkchen würde erkannt');
const pub = lies('backend/src/routes/publicNewsletter.js');
const getTeil = pub.slice(pub.indexOf("router.get('/abmelden'"), pub.indexOf("router.post('/abmelden'"));
ok(getTeil && !/setzen\(/.test(getTeil), 'GET des Abmeldelinks meldet NICHT ab (Link-Vorschau der Mailprogramme)');
ok(/newsletter\.setzen\(\{ userId: p\.u, an: false/.test(pub), 'POST meldet ab und protokolliert');
ok(/public\/newsletter'.*urlencoded.*publicNewsletter/.test(lies('backend/src/index.js')), 'Route eingehängt mit Formular-Parser');
ok(/router\.post\('\/newsletter'/.test(lies('backend/src/routes/consent.js')), 'Schalter-Route /consent/newsletter');
ok(/dp-newsletter-host/.test(lies('frontend/js/settings.js')) && /newsletter-schalter\.js\?v=/.test(lies('frontend/index.html')), 'Schalter in Einstellungen geladen');
const ds = lies('frontend/datenschutz.html');
ok(/Double-Opt-in/.test(ds) && /Art\. 6 Abs\. 1 lit\. a DSGVO/.test(ds) && /Abmeldelink/.test(ds), 'Datenschutzerklärung: Double-Opt-in, Rechtsgrundlage, Widerruf');
const vorlageText = VORLAGE + ' ' + vorlageBody.replace(/<[^>]+>/g, ' ');
ok(!/[–—;]/.test(vorlageText), 'Vorlage ohne Gedankenstrich und Semikolon');
ok(/BLACKFRIDAY26/.test(vorlageText) && /6\. Dezember 2026/.test(vorlageText), 'Vorlage nennt Code und Ende');
const bf = lies('frontend/landing/blackfriday.js');
ok(/var CODE = 'BLACKFRIDAY26'/.test(bf) && /Date\.UTC\(2026, 11, 6, 22, 59, 59\)/.test(bf), 'Code und Ende stimmen mit der Landing überein');

if (LIVE) {
  console.log('B · live (Staging)');
  const code = readFileSync(join(WURZEL, 'tools', 'newsletter-einwilligung-pruefen.live.cjs'), 'utf8');
  const r = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 180000 });
  process.stdout.write(r.stdout || '');
  if (r.stderr) process.stdout.write(r.stderr);
  const m = /LIVE (\d+) (\d+)/.exec(r.stdout || '');
  ok(m && m[2] === '0', 'Live-Teil ohne Rot' + (m ? ' (' + m[1] + ' Punkte)' : ' (kein Ergebnis)'));
}

console.log('\n' + (fehler ? 'ROT' : 'GRÜN') + ': ' + (n - fehler) + ' von ' + n + ' Punkten');
process.exit(fehler ? 1 : 0);
