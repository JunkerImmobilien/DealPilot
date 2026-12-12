#!/usr/bin/env node
/* tools/utm-anmeldung-pruefen.mjs · v7630 (Marcel 12.12.2026, „ja“)
   Prueft den Weg der utm-Werte von der Anzeige bis zur fertigen Anmeldung, an den ECHTEN Dateien, ohne Datenbank:
     A  Landing  frontend/landing/utm-weitergeben.js in vm (Link-Umschreibung, nichts gespeichert)
     B  App      frontend/js/utm-herkunft.js in vm, Einbindung in index.html vor auth.js, Mitschicken bei der Registrierung
     C  Backend  backend/src/services/utmHerkunft.js (saeubern, speichern mit nachgebautem query, Auswertung je Kampagne),
                 Verdrahtung in registerWithVerify.js, auth.js, admin.js, track.js, Migration 155
     D  Gleiche Regel in allen drei Dateien (Schluessel, 80 Zeichen, Zeichenset)
     E  Gegenproben (ohne utm nichts, fremde Parameter, zu lang, Script-Injection, Speichern wirft nie)
   RC 0 = sauber. Der Staging-Nachweis (echte Registrierung, DB-Zeile) steht in wissen/2026-12-12.md. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const require = createRequire(import.meta.url);
let n = 0, rot = 0;
function ok(bed, text) { n++; if (bed) console.log('  ok   ' + text); else { rot++; console.log('  ROT  ' + text); } }
const qs = (o) => '?' + new URLSearchParams(o).toString();

/* ── A · Landing ─────────────────────────────────────────────────────────────────────────── */
console.log('A · Landing utm-weitergeben.js');
const LANDING = lies('frontend/landing/utm-weitergeben.js');
function landing(search, anker, host) {
  host = host || 'dealpilot.immo';
  const lauscher = [];
  const speicher = [];
  const a = (anker || []).map((h) => ({ h, getAttribute: (k) => (k === 'href' ? a0(h) : null), setAttribute: null }));
  function a0(h) { return h; }
  const el = (anker || []).map((h) => { const o = { _h: h }; o.getAttribute = (k) => (k === 'href' ? o._h : null); o.setAttribute = (k, v) => { if (k === 'href') o._h = v; }; return o; });
  const verboten = (name) => new Proxy({}, { get() { speicher.push(name); return () => null; } });
  const win = {
    location: { search, href: 'https://' + host + '/preise.html' + search, hostname: host },
    document: { readyState: 'complete', querySelectorAll: () => el, addEventListener: () => {} },
    addEventListener: (t) => lauscher.push(t),
    localStorage: verboten('localStorage'), sessionStorage: verboten('sessionStorage'),
  };
  Object.defineProperty(win.document, 'cookie', { get() { speicher.push('cookie'); return ''; }, set() { speicher.push('cookie'); } });
  const ctx = vm.createContext({ window: win, URL, URLSearchParams, console });
  vm.runInContext(LANDING, ctx);
  return { api: win.DpUtmWeiter, el, lauscher, speicher };
}
const UTM = { utm_source: 'ig', utm_medium: 'paid', utm_campaign: '120251106100080687', utm_content: 'motiv-3' };
{
  const r = landing(qs({ ...UTM, fbclid: 'abc', gclid: 'x' }), [
    'https://app.dealpilot.immo/?register=1',
    'https://app.dealpilot.immo/?register=1&paket=pro',
    'https://app.dealpilot.immo/',
    'preise.html', '/ratgeber.html#faq', 'fragen.html?x=1', '#pricing', 'mailto:info@dealpilot.immo',
    'https://www.youtube.com/@dealpilotimmo', 'unterlagen/muster.pdf',
    'https://app.dealpilot.immo/?register=1&utm_source=eigen',
  ]);
  const h = r.el.map((e) => e._h);
  const u0 = new URL(h[0]);
  ok(u0.searchParams.get('register') === '1' && u0.searchParams.get('utm_source') === 'ig' && u0.searchParams.get('utm_campaign') === '120251106100080687'
    && u0.searchParams.get('utm_content') === 'motiv-3' && u0.searchParams.get('utm_medium') === 'paid', 'A1 Registrieren-Link bekommt alle utm-Werte');
  ok(!u0.searchParams.has('fbclid') && !u0.searchParams.has('gclid'), 'A2 fremde Parameter (fbclid, gclid) werden nicht weitergegeben');
  ok(new URL(h[1]).searchParams.get('paket') === 'pro' && new URL(h[1]).searchParams.get('utm_source') === 'ig', 'A3 Paketangabe bleibt, utm dazu');
  ok(h[2] === 'https://app.dealpilot.immo/', 'A4 Anmelden-Link ohne register=1 bleibt unveraendert');
  ok(/^https:\/\/dealpilot\.immo\/preise\.html\?utm_source=ig/.test(h[3]), 'A5 interner Link preise.html traegt utm weiter');
  ok(/\/ratgeber\.html\?.*utm_campaign=120251106100080687.*#faq$/.test(h[4]), 'A6 interner Link mit Sprungmarke: utm vor #');
  ok(/fragen\.html\?x=1&utm_source=ig/.test(h[5]), 'A7 eigener Parameter des internen Links bleibt');
  ok(h[6] === '#pricing' && h[7] === 'mailto:info@dealpilot.immo', 'A8 Sprung auf der Seite und mailto bleiben');
  ok(h[8] === 'https://www.youtube.com/@dealpilotimmo', 'A9 fremde Seite bekommt keine utm-Werte');
  ok(h[9] === 'unterlagen/muster.pdf', 'A10 Datei (.pdf) bleibt');
  ok(h[10] === 'https://app.dealpilot.immo/?register=1&utm_source=eigen', 'A11 Link mit eigener utm-Angabe bleibt, wie er ist');
  ok(r.lauscher.includes('click') && r.lauscher.includes('auxclick'), 'A12 Klick-Umschreibung fuer spaeter entstandene Links (click, auxclick)');
  ok(r.speicher.length === 0, 'A13 nichts im Browser gelesen oder gespeichert (kein Cookie, local-/sessionStorage)');
  const s = landing(qs(UTM), ['https://app.staging.dealpilot.immo/?register=1'], 'staging.dealpilot.immo');
  ok(new URL(s.el[0]._h).searchParams.get('utm_source') === 'ig', 'A14 Staging-App (app.staging.dealpilot.immo) wird ebenso bedient');
  ok(r.api.umschreiben('https://app.dealpilot.immo.boese.de/?register=1', 'https://dealpilot.immo/', [['utm_source', 'x']]) === null, 'A15 Host, der nur so beginnt, bekommt nichts');
  ok(r.api.umschreiben('javascript:alert(1)', 'https://dealpilot.immo/', [['utm_source', 'x']]) === null, 'A16 javascript:-Link bleibt');
}
/* E · Gegenproben Landing */
{
  const r = landing('', ['https://app.dealpilot.immo/?register=1', 'preise.html']);
  ok(r.el[0]._h === 'https://app.dealpilot.immo/?register=1' && r.el[1]._h === 'preise.html' && r.lauscher.length === 0, 'E1 ohne utm in der Adresse: kein Link geaendert, kein Lauscher');
  const f = landing(qs({ ref: 'x', fbclid: 'y', utm_foo: 'z' }), ['https://app.dealpilot.immo/?register=1']);
  ok(f.el[0]._h === 'https://app.dealpilot.immo/?register=1', 'E2 nur fremde Parameter (ref, fbclid, utm_foo): nichts weitergegeben');
  const lang = 'a'.repeat(200);
  const l = landing(qs({ utm_source: lang }), ['https://app.dealpilot.immo/?register=1']);
  ok(new URL(l.el[0]._h).searchParams.get('utm_source') === 'a'.repeat(80), 'E3 200 Zeichen werden auf 80 gekuerzt');
  const x = landing(qs({ utm_source: '<script>alert(1)</script>', utm_campaign: 'ok-1' }), ['https://app.dealpilot.immo/?register=1']);
  const ux = new URL(x.el[0]._h);
  ok(!ux.searchParams.has('utm_source') && ux.searchParams.get('utm_campaign') === 'ok-1', 'E4 Script-Injection faellt weg, gueltiger Wert daneben bleibt');
  const y = landing(qs({ utm_source: '"onmouseover=alert(1) x="' }), ['https://app.dealpilot.immo/?register=1']);
  ok(y.el[0]._h === 'https://app.dealpilot.immo/?register=1', 'E5 Attribut-Injection: kein Wert, Link unveraendert');
  ok(r.api.sauber('Black Week Ä 2026') === 'Black Week Ä 2026' && r.api.sauber("a'b") === null && r.api.sauber('a/b') === null && r.api.sauber('   ') === null,
    'E6 Zeichenset: Leerzeichen und Umlaute ja, Hochkomma und Schraegstrich nein, leer nein');
}

/* ── B · App ─────────────────────────────────────────────────────────────────────────────── */
console.log('B · App utm-herkunft.js');
const APPJS = lies('frontend/js/utm-herkunft.js');
function app(search) {
  const speicher = [];
  const verboten = (name) => new Proxy({}, { get() { speicher.push(name); return () => null; } });
  const win = { location: { search }, localStorage: verboten('localStorage'), sessionStorage: verboten('sessionStorage') };
  vm.runInContext(APPJS, vm.createContext({ window: win, URLSearchParams, JSON }));
  return { api: win.DpUtmHerkunft, speicher };
}
{
  const a = app('?register=1&' + new URLSearchParams({ ...UTM, gclid: 'g' }).toString());
  const w = a.api.werte();
  ok(w && w.utm_source === 'ig' && w.utm_content === 'motiv-3' && !('gclid' in w) && !('register' in w), 'B1 App liest die fuenf utm-Werte, sonst nichts');
  w.utm_source = 'veraendert';
  ok(a.api.werte().utm_source === 'ig', 'B2 werte() gibt eine Kopie (Aufrufer kann nichts verbiegen)');
  ok(a.speicher.length === 0, 'B3 App speichert die Werte nicht im Browser');
  ok(app('?register=1').api.werte() === undefined, 'B4 ohne utm: werte() undefined, die Registrierung schickt nichts mit');
  ok(app('?utm_source=%3Cimg%20src%3Dx%3E').api.werte() === undefined, 'B5 Injection in der App-Adresse: nichts');
  const idx = lies('frontend/index.html');
  const iU = idx.indexOf('js/utm-herkunft.js'), iA = idx.indexOf('js/auth.js?'), iE = idx.indexOf('js/einbettung.js?'), iR = idx.indexOf('history.replaceState');
  ok(iU > 0 && iU < iA && iU < iE && (iR < 0 || iU < iR), 'B6 index.html laedt utm-herkunft.js vor einbettung.js, auth.js und jedem replaceState');
  const reg = lies('frontend/js/register-easter-egg.js');
  ok(/register-with-verify[\s\S]{0,1600}utm:\s*\(function \(\) \{ try \{ return window\.DpUtmHerkunft \? window\.DpUtmHerkunft\.werte\(\)/.test(reg), 'B7 register-easter-egg.js schickt utm mit der Registrierung');
  const auth = lies('frontend/js/auth.js');
  ok(/'\/auth\/register'[\s\S]{0,400}utm:\s*\(function \(\) \{ try \{ return window\.DpUtmHerkunft/.test(auth), 'B8 auth.js (zweiter Registrierungsweg) schickt utm mit');
}

/* ── C · Backend ─────────────────────────────────────────────────────────────────────────── */
console.log('C · Backend utmHerkunft.js');
const U = require(path.join(ROOT, 'backend/src/services/utmHerkunft.js'));
{
  const aufrufe = [];
  const q = async (sql, p) => { aufrufe.push({ sql, p }); return { rows: [] }; };
  const r1 = await U.speichern(q, 'u-1', { ...UTM, utm_term: 'x', fremd: 'y', ip: '1.2.3.4' });
  ok(r1 === true && aufrufe.length === 1 && /INSERT INTO registrierung_utm/.test(aufrufe[0].sql) && /ON CONFLICT \(user_id\) DO NOTHING/.test(aufrufe[0].sql),
    'C1 speichern legt genau eine Zeile in registrierung_utm an (einmal je Konto)');
  ok(JSON.stringify(aufrufe[0].p) === JSON.stringify(['u-1', 'ig', 'paid', '120251106100080687', 'x', 'motiv-3']), 'C2 genau die fuenf Werte in fester Reihenfolge, fremde Felder (ip, fremd) nicht');
  ok(!/ip|agent|email/i.test(aufrufe[0].sql.replace(/registrierung_utm/, '')), 'C3 keine IP, kein Geraet, keine Adresse in der Zeile');
  aufrufe.length = 0;
  ok(await U.speichern(q, 'u-2', undefined) === false && await U.speichern(q, 'u-2', {}) === false && await U.speichern(q, 'u-2', { fbclid: 'x' }) === false
    && aufrufe.length === 0, 'E7 ohne utm (fehlt, leer, nur fremde Schluessel): keine Zeile');
  ok(await U.speichern(q, 'u-3', { utm_source: '<script>alert(1)</script>' }) === false && aufrufe.length === 0, 'E8 nur Injection: keine Zeile');
  ok(await U.speichern(q, 'u-4', 'utm_source=ig') === false && await U.speichern(q, 'u-4', ['ig']) === false && await U.speichern(q, 'u-4', { utm_source: { $ne: 1 } }) === false,
    'E9 falsche Typen (Text, Liste, Objekt als Wert): keine Zeile');
  await U.speichern(q, 'u-5', { utm_source: 'b'.repeat(500) });
  ok(aufrufe.length === 1 && aufrufe[0].p[1] === 'b'.repeat(80), 'E10 500 Zeichen: auf 80 gekuerzt gespeichert');
  const wirft = async () => { throw new Error('relation "registrierung_utm" does not exist'); };
  const alt = console.warn; console.warn = () => {};
  let r2; try { r2 = await U.speichern(wirft, 'u-6', UTM); } finally { console.warn = alt; }
  ok(r2 === false, 'E11 Datenbankfehler: speichern wirft nicht, die Registrierung laeuft weiter');

  const t = U.tabelle({
    30: { besuche: [{ s: 'ig', c: '1202', m: 'motiv-3', besuche: '40', klicks: '6' }, { s: 'IG', c: '1202', m: 'Motiv-3', besuche: '2', klicks: '0' },
      { s: 'linkedin', c: 'winter', m: null, besuche: '5', klicks: '1' }, { s: '<x>', c: null, m: null, besuche: '9', klicks: '9' }],
      anmeldungen: [{ s: 'ig', c: '1202', m: 'motiv-3', anmeldungen: '3' }], ohne: '4' },
    90: { besuche: [{ s: 'ig', c: '1202', m: 'motiv-3', besuche: '100', klicks: '12' }],
      anmeldungen: [{ s: 'ig', c: '1202', m: 'motiv-3', anmeldungen: '5' }, { s: 'linkedin', c: 'winter', m: null, anmeldungen: '1' }], ohne: '11' },
  });
  const ig = t.zeilen.find((z) => z.source === 'ig');
  ok(ig && ig.t30.besuche === 42 && ig.t30.klicks === 6 && ig.t30.anmeldungen === 3 && ig.t90.besuche === 100 && ig.t90.anmeldungen === 5,
    'C4 Tabelle je Kampagne: Besuche, Registrieren-Klicks, Anmeldungen in 30 und 90 Tagen (Gross-/Kleinschreibung zusammengelegt)');
  ok(t.zeilen[0].source === 'ig' && t.summe.t90.anmeldungen === 6 && t.ohne_kampagne.t30 === 4 && t.ohne_kampagne.t90 === 11, 'C5 Sortierung nach Anmeldungen, Summen, Anmeldungen ohne Kampagne');
  ok(!t.zeilen.some((z) => /</.test(String(z.source))) && t.summe.t30.besuche === 47, 'C6 unsauberer Wert aus der Zaehlung bildet keine eigene Zeile');
  const leer = U.tabelle({});
  ok(leer.zeilen.length === 0 && leer.summe.t30.anmeldungen === 0 && leer.ohne_kampagne.t30 === null, 'C7 ohne Daten: leere Tabelle, nichts erfunden');
  ok(/is_test_user/.test(U.ANMELDUNG_SQL) && /\\\.test\|/.test(U.ANMELDUNG_SQL) && /deleted_at IS NULL/.test(U.ANMELDUNG_SQL), 'C8 Testkonten und geloeschte Konten zaehlen nicht');
  ok(/referrer, ''\) <> 'intern'/.test(U.BESUCH_SQL) && /registrieren:%/.test(U.BESUCH_SQL), 'C9 Besuche ohne Folgeseiten, Klicks nur Gruppe registrieren');

  const rv = lies('backend/src/routes/registerWithVerify.js');
  const iIns = rv.indexOf('INSERT INTO users'), iUtm = rv.indexOf("require('../services/utmHerkunft').speichern(query, user.id, parsed.utm)");
  ok(/utm: z\.any\(\)\.optional\(\)/.test(rv) && iUtm > iIns, 'C10 register-with-verify: Schema nimmt utm, gespeichert nach dem Anlegen des Kontos');
  const au = lies('backend/src/routes/auth.js');
  ok(/utm: z\.any\(\)\.optional\(\)/.test(au) && /utmHerkunft'\)\.speichern\([\s\S]{0,80}user\.id, req\.body\.utm\)/.test(au), 'C11 /auth/register: ebenso');
  const ad = lies('backend/src/routes/admin.js');
  ok(/kampagnen_anmeldungen = await require\('\.\.\/services\/utmHerkunft'\)\.auswertung\(db\)/.test(ad) && /wochen, kampagnen_anmeldungen \}/.test(ad), 'C12 Admin /landing-analytics liefert kampagnen_anmeldungen');
  const tr = lies('backend/src/routes/track.js');
  ok(/utm_medium, utm_content\)/.test(tr) && /cap\(b\.utm_medium, 80\), cap\(b\.utm_content, 80\)/.test(tr), 'C13 Landing-Zaehlung nimmt utm_medium und utm_content (80 Zeichen)');
  const mig = lies('backend/migrations/155_registrierung_utm.sql');
  const spalten = (mig.match(/CREATE TABLE IF NOT EXISTS registrierung_utm \(([\s\S]*?)\n\);/) || [])[1] || '';
  ok(/user_id\s+UUID PRIMARY KEY REFERENCES users\(id\) ON DELETE CASCADE/.test(spalten) && U.SCHLUESSEL.every((k) => new RegExp(k + '\\s+VARCHAR\\(80\\)').test(spalten))
    && /erfasst_am/.test(spalten) && !/\b(ip|user_agent|device|email|referrer)\b/i.test(spalten), 'C14 Migration 155: nur Konto, fuenf Werte (80), Zeitpunkt, keine IP');
  ok(/ADD COLUMN IF NOT EXISTS utm_medium/.test(mig) && /ADD COLUMN IF NOT EXISTS utm_content/.test(mig), 'C15 Migration 155: landing_events bekommt utm_medium und utm_content');
  const adm = lies('frontend/admin/js/admin-landing.js');
  ok(/kampagnen_anmeldungen/.test(adm) && /Anmeldungen 30 T/.test(adm) && /Anmeldungen 90 T/.test(adm) && /wert\(x\.source\)/.test(adm), 'C16 Admin-Karte zeigt Kampagnen mit Besuchen, Klicks, Anmeldungen 30/90, Werte escaped');
}

/* ── D · gleiche Regel in allen drei Dateien ─────────────────────────────────────────────── */
console.log('D · gleiche Regel');
{
  const quelle = (txt) => ({ max: (txt.match(/MAX = (\d+)/) || [])[1], zeichen: (txt.match(/ZEICHEN = (\/.*?\/u);/) || [])[1],
    schl: (txt.match(/SCHLUESSEL = (\[[^\]]+\])/) || [])[1].replace(/"/g, "'") });
  const a = quelle(LANDING), b = quelle(APPJS), c = quelle(lies('backend/src/services/utmHerkunft.js'));
  ok(a.max === '80' && a.max === b.max && b.max === c.max, 'D1 80 Zeichen in Landing, App, Backend');
  ok(a.zeichen && a.zeichen === b.zeichen && b.zeichen === c.zeichen, 'D2 dasselbe Zeichenset in Landing, App, Backend');
  ok(a.schl === b.schl && b.schl === c.schl && U.SCHLUESSEL.length === 5, 'D3 dieselben fuenf Schluessel');
  const dp2 = lies('frontend/landing/dp2.js');
  ok(/utm-weitergeben\.js\?v=v7630/.test(dp2), 'D4 dp2.js laedt utm-weitergeben.js (jede Seite mit dp2.js)');
  /* nur Seiten unter Versionskontrolle: auf dem Server liegen ungetrackte Demo-Seiten (demo-startseite-2.html …) */
  let seiten;
  try { seiten = execSync('git ls-files frontend/landing', { cwd: ROOT, encoding: 'utf8' }).split(/\r?\n/).filter((f) => /^frontend\/landing\/[^/]+\.html$/.test(f)).map((f) => f.slice(17)); }
  catch (e) { seiten = fs.readdirSync(path.join(ROOT, 'frontend/landing')).filter((f) => f.endsWith('.html')); }
  const alt = seiten.filter((f) => /dp2\.js\?v=(?!v7630)/.test(lies('frontend/landing/' + f)));
  ok(alt.length === 0, 'D5 alle Landingpages laden dp2.js mit neuem Buster' + (alt.length ? ' (alt: ' + alt.join(', ') + ')' : ''));
}

console.log('\n' + (rot ? rot + ' ROT von ' + n : n + ' Punkte, alle gruen'));
process.exit(rot ? 1 : 0);
