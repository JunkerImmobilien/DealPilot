#!/usr/bin/env node
/* tools/landing-zaehlen-pruefen.mjs · landing-zaehlen-1 (23.11.2026)
 *
 * Marcel 23.11.2026: „es ist ganz wichtig, dass wir weiterhin unsere Seite so verknüpfen, dass wir auch die User zählen“.
 * Vom 24.09. bis 23.11.2026 zählte die Landing nichts: die neue Startseite (v1594) hatte das Zählskript der alten
 * nicht übernommen, und kein Prüfer merkte es. Dieser Prüfer läuft in deploy-staging.ps1 und rollout-prod.ps1 mit.
 *
 * Prüft gegen die ECHTEN Dateien:
 *   A  jede Seite der sitemap.xml, die in frontend/landing liegt, lädt dp2.js oder besucher-zaehlen.js
 *   B  dp2.js lädt besucher-zaehlen.js nach, besucher-zaehlen.js sendet an /api/v1/track mit pageview, section, exit
 *   C  backend/src/routes/track.js nimmt diese Ereignisse an, der Server bindet die Route ein
 *   D  Gegenprobe: eine Seite ohne Skript wird rot (sonst prüft der Prüfer nichts)
 *   landing-zaehlen-2 (30.11.2026), Auswertung im Admin (backend/src/services/landingAuswertung.js):
 *   E  Datenschutz: keine IP, kein User-Agent, kein Fingerabdruck, nur erlaubte Ereignisarten
 *   F  jede <section> der Startseite steht in ABSCHNITTE, gleiche Reihenfolge (neuer Abschnitt ohne Eintrag = rot)
 *   G  Einordnung je Sitzung, Trichter, Absprung, keine Einzelsitzung in der Ausgabe
 *   H  Empfehlungen: Schwellen, Zahlen, kein Gedankenstrich, kein Semikolon
 *   I  Admin-Route nur fuer Admins, Wochenstand
 *   K  Gegenproben zu E bis H
 *   landing-zaehlen-3 (30.11.2026, Marcel „ja ok weiter“ zu Variante B):
 *   L  kein Zugriff auf sessionStorage, localStorage, Cookie oder IndexedDB, Kennung nur im Speicher,
 *      Folgeseiten (referrer 'intern') zaehlen nicht als Besucher, interne Links melden sich als 'weiter'
 *   M  Loeschfrist 12 Monate: Grenze, nie eine unverdichtete Woche, Takt, Gegenproben
 * RC 0 = sauber. --still: nur bei Rot ausgeben.
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';

const R = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const L = path.join(R, 'frontend', 'landing');
const still = process.argv.includes('--still');
let rot = 0, gruen = 0;
const ok = (b, t) => { if (b) { gruen++; if (!still) console.log('  ok  ' + t); } else { rot++; console.log('  ROT ' + t); } return b; };
const lies = (p) => fs.readFileSync(p, 'utf8');

const zaehlt = (html) => /<script[^>]+src="(?:\.\/)?dp2\.js[^"]*"/.test(html) || /<script[^>]+src="(?:\.\/)?besucher-zaehlen\.js[^"]*"/.test(html);

/* A */
const sitemap = lies(path.join(L, 'sitemap.xml'));
const seiten = [...sitemap.matchAll(/<loc>https?:\/\/[^/<]+\/([^<]*)<\/loc>/g)].map((m) => m[1] || 'index.html');
let geprueft = 0;
for (const s of seiten) {
  const datei = path.join(L, s.endsWith('/') || s === '' ? s + 'index.html' : s);
  if (!fs.existsSync(datei)) continue;   /* Rechtstexte liegen in frontend/, nicht in der Landing */
  geprueft++;
  ok(zaehlt(lies(datei)), 'A ' + s + ' zählt Besucher (dp2.js oder besucher-zaehlen.js)');
}
ok(geprueft >= 15, 'A mindestens 15 Seiten der sitemap.xml geprüft (' + geprueft + ')');

/* B */
const dp2 = lies(path.join(L, 'dp2.js'));
ok(/besucher-zaehlen\.js/.test(dp2) && /__dpZaehlen/.test(dp2), 'B dp2.js lädt besucher-zaehlen.js nach');
const bz = lies(path.join(L, 'besucher-zaehlen.js'));
ok(/\/api\/v1\/track/.test(bz), 'B besucher-zaehlen.js sendet an /api/v1/track');
ok(['pageview', 'section', 'exit', 'scroll', 'cta'].every((t) => bz.indexOf("'" + t + "'") >= 0), 'B Ereignisse pageview, scroll, section, cta, exit');
ok(!/document\.cookie|localStorage|sessionStorage/.test(bz.replace(/\/\*[\s\S]*?\*\//g, '')), 'B anonym: kein Cookie, kein localStorage, kein sessionStorage');

/* C */
const tr = lies(path.join(R, 'backend', 'src', 'routes', 'track.js'));
ok(/INSERT INTO landing_events/.test(tr) && ['pageview', 'section', 'exit'].every((t) => tr.indexOf("'" + t + "'") >= 0), 'C routes/track.js schreibt landing_events und kennt die Ereignisse');
const serverDateien = ['server.js', 'app.js', 'index.js'].map((f) => path.join(R, 'backend', 'src', f)).filter((f) => fs.existsSync(f));
ok(serverDateien.some((f) => /routes\/track/.test(lies(f))), 'C die Route ist im Server eingebunden');

/* D */
ok(!zaehlt('<html><body><script src="dp2-kern.js"></script></body></html>') && zaehlt('<script src="dp2.js?v=x"></script>'), 'D Gegenprobe: Seite ohne Zählskript wäre rot');

/* ===== landing-zaehlen-2 · Auswertung ===== */
const LA = createRequire(import.meta.url)(path.join(R, 'backend', 'src', 'services', 'landingAuswertung.js'));
const n2 = (p) => lies(p).replace(/\r\n/g, '\n');

/* E · Datenschutz */
const mig = n2(path.join(R, 'backend', 'migrations', '063_landing_events.sql'));
function datenschutz(t, z, m) {
  const f = [];
  const ins = (t.match(/INSERT INTO landing_events\s*\(([^)]*)\)/) || [])[1] || '';
  if (!ins) f.push('INSERT nicht gefunden');
  if (/\bip\b|user_agent|useragent/i.test(ins)) f.push('INSERT nennt IP oder User-Agent');
  if (/req\.ip|x-forwarded-for|remoteAddress|user-agent/i.test(t)) f.push('track.js liest IP oder User-Agent');
  if (/\bip\b|user_agent/i.test(m.replace(/--.*$/gm, '').split('CREATE INDEX')[0])) f.push('Tabelle hat IP/User-Agent-Spalte');
  const code = z.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/document\.cookie|localStorage|navigator\.userAgent|toDataURL|getContext\(|deviceMemory|hardwareConcurrency/.test(code)) f.push('Zaehlskript nutzt Cookie, localStorage oder Fingerabdruck-Merkmale');
  /* landing-zaehlen-3: nichts im Geraet speichern oder lesen (§ 25 TDDDG) */
  if (/sessionStorage|indexedDB|caches\.|serviceWorker/.test(code)) f.push('Zaehlskript speichert oder liest im Browser (sessionStorage/IndexedDB/Cache)');
  return f;
}
const ds = datenschutz(tr, bz, mig);
ok(ds.length === 0, 'E1 Datenschutz: keine IP, kein User-Agent, kein Fingerabdruck' + (ds.length ? ' (' + ds.join(', ') + ')' : ''));
const ERLAUBT = (tr.match(/new Set\(\[([^\]]*)\]\)/) || [])[1] || '';
const gesendet = [...bz.matchAll(/send\('([a-z]+)'/g)].map((m) => m[1]);
ok(gesendet.length >= 5 && gesendet.every((g) => ERLAUBT.includes("'" + g + "'")), 'E2 Skript sendet nur Ereignisarten, die track.js annimmt (' + [...new Set(gesendet)].join(',') + ')');

/* F · Abschnitte */
function abschnitteDerSeite(html) {
  return [...html.matchAll(/<section\b([^>]*)>/g)].map((m) => {
    const a = m[1]; const id = (a.match(/\bid="([^"]+)"/) || [])[1];
    const zl = (a.match(/\bdata-zaehl="([^"]+)"/) || [])[1];
    const cl = ((a.match(/\bclass="([^"]+)"/) || [])[1] || '').split(/\s+/)[0];
    return id || zl || cl || '';
  }).filter(Boolean);
}
function abschnittsFehler(seite, liste) {
  const ids = liste.map((a) => a.id); const f = [];
  seite.forEach((x) => { if (!ids.includes(x)) f.push('Abschnitt ' + x + ' fehlt in ABSCHNITTE'); });
  ids.forEach((x) => { if (!seite.includes(x)) f.push('ABSCHNITTE nennt ' + x + ', die Seite nicht'); });
  if (!f.length && seite.join('|') !== ids.join('|')) f.push('Reihenfolge weicht ab');
  return f;
}
const startAbschnitte = abschnitteDerSeite(lies(path.join(L, 'index.html')));
const af = abschnittsFehler(startAbschnitte, LA.ABSCHNITTE);
ok(af.length === 0, 'F1 jede <section> der Startseite steht in ABSCHNITTE (' + (af.join('; ') || startAbschnitte.length + ' Abschnitte') + ')');
ok(/querySelectorAll\('section'\)/.test(bz) && !/section\[id\]/.test(bz), 'F2 Zaehlskript beobachtet jede <section>, auch ohne id');
ok(/intersectionRect\.height\s*<\s*vh\s*\*\s*0\.4/.test(bz), 'F3 hohe Abschnitte zaehlen ab 40 % des Fensters');
ok(/heartbeat/.test(bz) && /\[5, 10, 25, 50, 75, 90, 100\]/.test(bz), 'F4 Lebenszeichen und feine Scroll-Tiefe');

/* G · Einordnung */
const T = (s) => new Date(Date.UTC(2026, 11, 2, 10, 0, s)).toISOString();
const z = (o) => Object.assign({ session_id: 'x', t0: T(0), t1: T(0), einstieg: '/', seiten: 1, pfade: ['/'], abschnitte: null, tiefe: null,
  gescrollt: false, ende: null, lebend: null, klicks: null, geraet: 'mobile', referrer: 'social', utm: 'ig', kampagne: '1202' }, o);
[
  ['vorschau', z({ ende: 0 })],
  ['startbild', z({ ende: 3 })],
  ['startbild', z({ ende: 4, abschnitte: ['hero', 'n6-band'] })],
  ['aktiv', z({ ende: 4, abschnitte: ['hero', 'dealcheck'] })],
  ['aktiv', z({ ende: 2, gescrollt: true, tiefe: 1 })],
  ['aktiv', z({ ende: 9, klicks: ['dealcheck:Deal jetzt pruefen'] })],
  ['aktiv', z({ ende: 9, seiten: 2, pfade: ['/', '/preise.html'] })],
  ['unbekannt', z({})],
  ['kurz', z({ einstieg: '/ratgeber.html', pfade: ['/ratgeber.html'], ende: 5 })],
  ['startbild', z({ lebend: 15, t1: T(15) })],
].forEach(([soll, r], i) => { const s = LA.sitzung(r); ok(s.klasse === soll, 'G' + (i + 1) + ' Einordnung ' + soll + (s.klasse !== soll ? ' (ist ' + s.klasse + ')' : '')); });
ok(LA.sitzung(z({ lebend: 30, ende: null, t1: T(31) })).dauer === 31, 'G11 Dauer nimmt Lebenszeichen und Zeitspanne');
ok(LA.herkunft({ utm: 'ig', kampagne: '1' }) === 'Instagram-Anzeige' && LA.herkunft({ referrer: 'search' }) === 'Suchmaschine' && LA.herkunft({ utm: 'chatgpt.com' }) === 'KI-Assistent', 'G12 Herkunft');
const rows = [];
for (let i = 0; i < 80; i++) rows.push(z({ session_id: 'i' + i, ende: 3 }));
for (let i = 0; i < 20; i++) rows.push(z({ session_id: 'a' + i, ende: 40, gescrollt: true, abschnitte: ['hero', 'n6-band', 'dealcheck', 'pricing'] }));
for (let i = 0; i < 30; i++) rows.push(z({ session_id: 'd' + i, geraet: 'desktop', referrer: 'direct', utm: null, kampagne: null, ende: 50, gescrollt: true, abschnitte: ['hero', 'n6-band', 'dealcheck'] }));
const k = LA.auswerten(rows, { vonTag: '2026-12-01', umwandlung: { registrierungen: 3, kauf_begonnen: 2, kauf_bezahlt: 1, je_produkt: {} } });
ok(k.trichter[0].n === 130 && k.trichter[2].n === 50 && k.trichter[3].n === 20, 'G13 Trichter (130 / 50 / 20)');
ok((k.absprung.find((x) => x.id === 'hero') || {}).n === 80 && (k.absprung.find((x) => x.id === 'dealcheck') || {}).n === 30, 'G14 Absprung am tiefsten Abschnitt');
const ig = k.nachHerkunft.find((h) => h.herkunft === 'Instagram-Anzeige');
ok(ig && ig.n === 100 && ig.startbild_pct === 80, 'G15 Startbild-Anteil je Herkunft (80 %)');
ok(!JSON.stringify(k).includes('"session_id"') && !/"[iad]\d+"/.test(JSON.stringify(k)), 'G16 keine Einzelsitzung in der Ausgabe');

/* H · Empfehlungen */
const titel = k.empfehlungen.map((e) => e.titel);
ok(titel.some((t) => /Instagram-Anzeige: Absprung im Startbild/.test(t)), 'H1 Instagram-Absprung wird empfohlen');
ok(titel.some((t) => /Handy/.test(t)), 'H2 Handy gegen Rechner');
ok(titel.some((t) => /Preise gesehen/.test(t)), 'H3 Preise gesehen, selten geklickt');
ok(titel.some((t) => /Umwandlung/.test(t)), 'H4 Umwandlung als Info');
ok(k.empfehlungen.every((e) => /\d/.test(e.text)), 'H5 jede Empfehlung nennt ihre Zahl');
const textAlle = k.empfehlungen.map((e) => e.titel + ' ' + e.text).join(' ')
  + LA.auswerten(rows.slice(0, 10), {}).empfehlungen.map((e) => e.text).join(' ')
  + LA.empfehlungen(k, { vonTag: '2026-11-23' }).map((e) => e.titel + ' ' + e.text).join(' ');
ok(!/[–—;]/.test(textAlle), 'H6 Empfehlungen ohne Gedankenstrich und Semikolon');
ok(LA.auswerten(rows.slice(0, 10), {}).empfehlungen.length === 1, 'H7 unter 30 Besuchern nur der Hinweis');
ok(LA.empfehlungen(k, { vonTag: '2026-11-23' }).some((e) => /Zählweise/.test(e.titel)), 'H8 Hinweis auf die Zaehlweise vor dem 30.11.');

/* I · Admin */
const admin = n2(path.join(R, 'backend', 'src', 'routes', 'admin.js'));
ok(/router\.get\('\/landing-analytics',\s*requireAdmin/.test(admin), 'I1 /landing-analytics nur mit requireAdmin');
ok(/require\('\.\.\/services\/landingAuswertung'\)/.test(admin), 'I2 Route rechnet mit landingAuswertung');
ok(fs.existsSync(path.join(R, 'backend', 'migrations', '137_landing_wochenstand.sql')), 'I3 Migration Wochenstand');
const ws = LA.wochenstand(k);
ok(ws.besucher === 130 && !/session|einstieg|pfade/.test(JSON.stringify(ws)), 'I4 Wochenstand nur Summen');
ok(LA.montag('2026-11-30') === '2026-11-30' && LA.montag('2026-12-06') === '2026-11-30' && LA.montag('2026-11-23') === '2026-11-23', 'I5 Wochenbeginn Montag');
const lp = lies(path.join(R, 'frontend', 'admin', 'js', 'admin-landing.js'));
ok(/empfehlungen/.test(lp) && /wochen/.test(lp) && /alles=1/.test(lp), 'I6 Admin-Ansicht zeigt Empfehlungen, Wochenstand, seit Beginn');

/* K · Gegenproben */
ok(abschnittsFehler(startAbschnitte, LA.ABSCHNITTE.filter((a) => a.id !== 'daten')).length > 0, 'K1 Gegenprobe: fehlender Abschnitt wird rot');
ok(abschnittsFehler([...startAbschnitte].reverse(), LA.ABSCHNITTE).length > 0, 'K2 Gegenprobe: falsche Reihenfolge wird rot');
ok(datenschutz(tr.replace('INSERT INTO landing_events (session_id,', 'INSERT INTO landing_events (session_id, ip,'), bz, mig).length > 0, 'K3 Gegenprobe: IP im INSERT wird rot');
ok(datenschutz(tr, bz + '\ndocument.cookie="x";', mig).length > 0, 'K4 Gegenprobe: Cookie im Skript wird rot');
ok(/[–—;]/.test('a – b'), 'K5 Gegenprobe: Gedankenstrich wird erkannt');

/* L · keine Speicherung im Browser (landing-zaehlen-3) */
const bzCode = bz.replace(/\/\*[\s\S]*?\*\//g, '');
ok(/var sid = Date\.now\(\)/.test(bzCode) && !/getItem|setItem/.test(bzCode), 'L1 Kennung nur im Speicher der Seite, kein getItem/setItem');
ok(datenschutz(tr, bz.replace('var sid = Date.now()', "var sid = sessionStorage.getItem('dp_sid') || Date.now()"), mig).length > 0, 'L2 Gegenprobe: sessionStorage im Skript wird rot');
ok(/return 'intern'/.test(bzCode) && /g = 'weiter'/.test(bzCode), 'L3 Skript meldet Folgeseiten (intern) und interne Links (weiter)');
ok(LA.herkunft({ referrer: 'intern' }) === 'Folgeseite' && LA.klickGruppe('weiter:Ratgeber') === 'weiter', 'L4 Auswertung kennt Folgeseite und weiter');
{
  const rr = [];
  for (let i = 0; i < 40; i++) rr.push(z({ session_id: 'n' + i, ende: 3, referrer: 'search', utm: null, kampagne: null }));
  for (let i = 0; i < 10; i++) rr.push(z({ session_id: 'f' + i, ende: 20, einstieg: '/preise.html', pfade: ['/preise.html'], referrer: 'intern', utm: null, kampagne: null }));
  for (let i = 0; i < 5; i++) rr.push(z({ session_id: 'w' + i, ende: 6, klicks: ['weiter:Ratgeber'], referrer: 'search', utm: null, kampagne: null }));
  const kk = LA.auswerten(rr, { vonTag: '2026-12-01' });
  ok(kk.gesamt.n === 45 && kk.folgeseiten === 10, 'L5 Folgeseiten zaehlen nicht als Besucher (45 Besucher, 10 Folgeseiten; ist ' + kk.gesamt.n + '/' + kk.folgeseiten + ')');
  ok(!kk.nachHerkunft.some((h) => h.herkunft === 'Folgeseite'), 'L6 Folgeseite erscheint nicht als Herkunft');
  ok((kk.seiten.find((x) => x.pfad === '/preise.html') || {}).n === 10, 'L7 Folgeseiten zaehlen in den Seiten mit');
  ok((kk.absprung.find((x) => x.id === 'hero') || {}).n === 40, 'L8 Klick auf einen internen Link gilt nicht als Absprung (40 statt 45)');
  ok(LA.wochenstand(kk).folgeseiten === 10, 'L9 Wochenstand fuehrt Folgeseiten');
  const hin = LA.empfehlungen(kk, { vonTag: '2026-11-23' }).find((e) => /ohne Speicherung im Browser/.test(e.titel));
  ok(!!hin && !/[–—;]/.test(hin.titel + hin.text), 'L10 Hinweis zur Umstellung fuer Zeitraeume vor dem 01.12.2026, ohne Gedankenstrich');
  ok(!LA.empfehlungen(kk, { vonTag: '2026-12-01' }).some((e) => /ohne Speicherung im Browser/.test(e.titel)), 'L11 ab 01.12.2026 kein Umstellungshinweis');
}

/* M · Loeschfrist 12 Monate */
ok(LA.LOESCH_MONATE === 12 && LA.loeschGrenzeTag('2027-12-15') === '2026-12-15', 'M1 Grenze = heute minus 12 Monate');
{
  const alle = []; for (let w = LA.montag(LA.ZAEHL_BEGINN); w < '2028-01-01'; w = LA.plusTage(w, 7)) alle.push(w);
  ok(LA.loeschBis('2027-12-15', alle) === '2026-12-15', 'M2 alle Wochen verdichtet: Loeschung bis zur Grenze');
  ok(LA.loeschBis('2027-12-15', alle.filter((w) => w !== '2026-11-30')) === '2026-11-30', 'M3 Gegenprobe: fehlt ein Wochenstand vor der Grenze, nur bis vor diese Woche');
  ok(LA.loeschGrenzeTag('2026-12-01') < LA.ZAEHL_BEGINN && LA.loeschBis('2026-12-01', []) === LA.loeschGrenzeTag('2026-12-01'), 'M4 heute liegt die Grenze vor Beginn der Zaehlung');
}
const laText = n2(path.join(R, 'backend', 'src', 'services', 'landingAuswertung.js'));
ok(/DELETE FROM landing_events WHERE created_at < \$1/.test(laText) && /takt\('landingLoeschen'/.test(laText), 'M5 Loeschung unter takt(landingLoeschen)');
ok(/landingAuswertung'\)\.starteTakt\(pool\)/.test(n2(path.join(R, 'backend', 'src', 'index.js'))), 'M6 index.js startet den Loeschtakt');

/* N · landing-kopf-e2-1 (30.11.2026): Klicks im Kopf (Menü E2) zaehlen als Gruppe „nav“ mit dem Namen des Punkts */
{
  const bzOhne = bz.replace(/\/\*[\s\S]*?\*\//g, '');
  ok(/getAttribute\('data-nav'\)/.test(bzOhne) && /closest\('\.nav-e2'\)/.test(bzOhne) && /'nav:'\s*\+/.test(bzOhne), 'N1 besucher-zaehlen.js meldet Menüklicks als cta nav:<Punkt>');
  /* echter Lauf: Klickhandler mit Attrappen. Menüklick → nav:Preise, derselbe Link außerhalb des Kopfs → preise:… */
  const gesendet = []; let klick = null;
  const el = (attrs, inNav) => ({ tagName: 'A', getAttribute: (k) => (k in attrs ? attrs[k] : null), textContent: attrs._t || '',
    closest: (s) => (s === 'a,button' ? el(attrs, inNav) : (s === '.nav-e2' && inNav ? {} : null)) });
  const doc = { addEventListener: (t, f) => { if (t === 'click') klick = f; }, querySelectorAll: () => [], visibilityState: 'visible',
    referrer: '', documentElement: { scrollHeight: 2000 } };
  const win = { addEventListener() {}, innerHeight: 800, innerWidth: 1400, scrollY: 0, document: doc };
  const sb = { window: win, document: doc, location: { search: '', pathname: '/', hostname: 'dealpilot.immo' }, screen: { width: 1400 },
    navigator: { sendBeacon: (u, b) => { gesendet.push(b); return true; } }, matchMedia: () => ({ matches: false }),
    URLSearchParams, Blob: function (p) { this.s = p[0]; }, IntersectionObserver: function () { this.observe = () => {}; },
    setTimeout: () => 0, fetch: () => Promise.resolve() };
  try {
    new Function(...Object.keys(sb), bz)(...Object.values(sb));
    const ev = (ziel) => ({ target: { closest: (s) => ziel.closest(s) } });
    const letzter = () => gesendet.map((b) => JSON.parse(b.s)).filter((x) => x.event_type === 'cta').pop();
    gesendet.length = 0; klick && klick(ev(el({ href: '/preise.html', 'data-nav': 'Preise', _t: 'Preise' }, true)));
    const a1 = letzter();
    ok(!!a1 && a1.section === 'nav:Preise', 'N2 Menüklick „Preise“ im Kopf zählt als nav:Preise (' + (a1 && a1.section) + ')');
    gesendet.length = 0; klick && klick(ev(el({ href: '/preise.html', _t: 'Alle Preise' }, false)));
    const a2 = letzter();
    ok(!!a2 && /^preise:/.test(a2.section), 'N3 Gegenprobe: derselbe Link außerhalb des Kopfs zählt weiter als preise:… (' + (a2 && a2.section) + ')');
  } catch (e) { ok(false, 'N2/N3 Klickhandler lief nicht: ' + e.message); }
  const kopfSeiten = fs.readdirSync(L).filter((f) => f.endsWith('.html')).filter((f) => /<!-- landing-kopf-e2:start/.test(lies(path.join(L, f))));
  ok(kopfSeiten.length >= 20, 'N4 Menü E2 auf mindestens 20 Seiten (' + kopfSeiten.length + ')');
  const ohneNav = kopfSeiten.filter((f) => { const k = lies(path.join(L, f)).match(/<!-- landing-kopf-e2:start[\s\S]*?<!-- landing-kopf-e2:ende -->/)[0];
    return [...k.matchAll(/<(?:a|button)\b[^>]*class="kopf-pkt"[^>]*>/g)].some((m) => !/data-nav=/.test(m[0])); });
  ok(ohneNav.length === 0, 'N5 jeder Hauptpunkt im Kopf trägt data-nav' + (ohneNav.length ? ' (fehlt: ' + ohneNav.join(', ') + ')' : ''));
}

console.log((rot ? 'ROT · ' + rot + ' Befund(e), ' : 'SAUBER · ') + gruen + ' Prüfpunkte grün');
process.exit(rot ? 1 : 0);
