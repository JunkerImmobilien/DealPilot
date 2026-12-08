#!/usr/bin/env node
/* mb-berichtsliste-pruefen.mjs · v6640 (08.12.2026)
 *
 * Berichte am Objekt (Reiter Objekt) und Übernahme nach Rückfrage, Altbestand nur als Vorschlag.
 *   A  Adressprüfung (marktbericht/backend/src/lib/bericht_zuordnung.js), echte Funktion: Straße + Hausnummer genau,
 *      PLZ als eigene Zahl, ohne Hausnummer kein Vorschlag
 *   B  werteAus() und hauptwert() echt im vm (frontend/js/mb-berichtsliste.js) mit ERFUNDENEM Bericht
 *   C  Verdrahtung: Feld gespeichert und beim Laden zurückgesetzt, Fenster ohne Klick daneben, Esc, Kopf des Fensters,
 *      Absprung „Berichte ansehen“, Routen nur mit Objekt des angemeldeten Nutzers, Cache-Buster
 *   G  Gegenprobe: lockere Adressprüfung, vorgehakter Zins, Fenster mit Klick daneben müssen rot werden
 *   --live  Staging, nur lesend: mb-Routen im Container (Vorschläge, Zuordnen mit falscher Anschrift 422, schon zugeordnet 409)
 * Aufruf: node tools/mb-berichtsliste-pruefen.mjs [--live]
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
let gruen = 0, rot = 0;
function ok(t, b, d) { if (b) { gruen++; console.log('  ok  ' + t); } else { rot++; console.log('  ROT ' + t + (d !== undefined ? ' · ' + JSON.stringify(d).slice(0, 300) : '')); } }

/* ── A · Adressprüfung ────────────────────────────────────────────── */
console.log('── A · Adressprüfung (lib/bericht_zuordnung.js)');
const LIB = path.join(WURZEL, 'marktbericht/backend/src/lib/bericht_zuordnung.js');
async function libAus(quelle) {
  const tmp = path.join(WURZEL, '..', 'mbl-zuordnung-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.mjs');
  fs.writeFileSync(tmp, quelle);
  try { return await import(pathToFileURL(tmp).href); } finally { fs.unlinkSync(tmp); }
}
const FAELLE = [
  ['Musterweg 17, 32000 Musterstadt, Deutschland', { str: 'Musterweg', hnr: '17', plz: '32000' }, true, 'genau gleich'],
  ['Musterweg 17, 32000 Musterstadt', { str: 'Musterweg', hnr: '1', plz: '32000' }, false, 'Hausnummer 1 passt nicht zu 17'],
  ['Musterweg 1, 32000 Musterstadt', { str: 'Musterweg', hnr: '17', plz: '32000' }, false, 'Hausnummer 17 passt nicht zu 1'],
  ['Musterweg 17, 32001 Musterstadt', { str: 'Musterweg', hnr: '17', plz: '32000' }, false, 'andere PLZ'],
  ['Musterweg 17, 32000 Musterstadt', { str: 'Musterweg', hnr: '', plz: '32000' }, false, 'ohne Hausnummer kein Vorschlag'],
  ['Musterweg 17, 32000 Musterstadt', { str: 'Musterweg', hnr: '17', plz: '' }, false, 'ohne PLZ kein Vorschlag'],
  ['Musterstraße 9, 32000 Musterstadt', { str: 'Musterstr.', hnr: '9', plz: '32000' }, true, 'Str. = Straße'],
  ['Müllerstr. 9, 32000 Musterstadt', { str: 'Muellerstrasse', hnr: '9', plz: '32000' }, true, 'Umlaut und ß angeglichen'],
  ['Musterweg 17 a, 32000 Musterstadt', { str: 'Musterweg', hnr: '17a', plz: '32000' }, true, '17 a = 17a'],
  ['Musterweg 17b, 32000 Musterstadt', { str: 'Musterweg', hnr: '17a', plz: '32000' }, false, '17b passt nicht zu 17a'],
  ['Am Musterweg 17, 32000 Musterstadt', { str: 'Musterweg', hnr: '17', plz: '32000' }, false, 'andere Straße (Am Musterweg)'],
  ['Musterweg 17 32000 Musterstadt', { str: 'Musterweg', hnr: '17', plz: '32000' }, false, 'ohne Komma kein sicherer Schnitt'],
  [null, { str: 'Musterweg', hnr: '17', plz: '32000' }, false, 'Bericht ohne Adresse']
];
function faelleBefund(lib) { return FAELLE.filter(([a, o, soll]) => lib.adressePasst(a, o) !== soll).map((f) => f[3]); }
const libQuelle = fs.readFileSync(LIB, 'utf8');
const libJetzt = await libAus(libQuelle);
FAELLE.forEach(([a, o, soll, t]) => ok(t, libJetzt.adressePasst(a, o) === soll, { a, o }));
ok('UUID-Muster lehnt Nicht-UUID ab', libJetzt.UUID.test('208ddb89-522e-41f5-bff4-50224050e670') && !libJetzt.UUID.test('dp:x') && !libJetzt.UUID.test(''));

/* ── B · werteAus / hauptwert echt im vm ─────────────────────────── */
console.log('── B · Übernahme-Zeilen (mb-berichtsliste.js, erfundener Bericht)');
function modulLaden(quelle) {
  const fenster = {
    document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, head: { appendChild() {} }, createElement: () => ({ style: {}, setAttribute() {} }) },
    addEventListener() {}, setTimeout: () => 0, clearTimeout() {}, Intl, Date, JSON, Math, Number, String, isFinite, parseFloat, parseInt
  };
  fenster.window = fenster;
  vm.createContext(fenster);
  vm.runInContext(quelle, fenster, { filename: 'mb-berichtsliste.js' });
  return fenster.DpMbBerichte;
}
const QUELLE = lies('frontend/js/mb-berichtsliste.js');
const M = modulLaden(QUELLE);
ok('Modul lädt und gibt DpMbBerichte aus', !!(M && typeof M.werteAus === 'function' && typeof M.hauptwert === 'function'));
const PAYLOAD = {
  land_value: { available: true, value_sqm: 125, stichtag: '2026-01-01' },
  valuation: { rent: { median_per_sqm: 10.81 } },
  cross_check: {
    ertragswert: { available: true, value_eur: 300000, liegenschaftszins_pct: 1.8, liegenschaftszins_stufe: 'A', restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 },
    sachwert: { value_eur: 392124, marktangepasst: true, sachwertfaktor: { wert: 0.895, stufe: 'A' }, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80, ausstattung_gewogen: { gewogene_stufe: 3.29 } },
    miete_band: { spanne: { unten: 5.85, oben: 7.64 } }
  }
};
const ZEILE = { report_id: 9001, created_at: '2026-12-08T06:47:28Z', wert_stufe: '3', fuehrend: 'sachwert', sachwert_eur: 392124, ertragswert_eur: 300000, market_value: 434000, angebot_abschlag_pct: 5.8 };
const LEER = { svwert: '', svw_herkunft: '', brw: '', brw_manuell: '', brw_stichtag: '', lzs_pct: '', sachwertfaktor: '', standardstufe: '4' };
const W1 = M.werteAus(PAYLOAD, ZEILE, LEER);
const z = (W, k) => W.zeilen.find((x) => x.k === k);
ok('Verkehrswert = führendes Verfahren (Sachwert 392.124), nie die Marktpreisindikation', z(W1, 'svwert') && z(W1, 'svwert').neu === 392124 && /Sachwert, führendes Verfahren/.test(z(W1, 'svwert').label), z(W1, 'svwert'));
ok('leere Felder vorgehakt: Verkehrswert, Bodenrichtwert, Stichtag', ['svwert', 'brw', 'brw_stichtag'].every((k) => z(W1, k) && z(W1, k).status === 'leer' && z(W1, k).an), W1.zeilen.map((x) => x.k + ':' + x.an));
ok('Stichtag als ISO ins Feld, angezeigt deutsch', z(W1, 'brw_stichtag').neu === '2026-01-01' && z(W1, 'brw_stichtag').neuText === '01.01.2026');
ok('Liegenschaftszins und Sachwertfaktor NIE vorgehakt (sonst eigener Ansatz)', z(W1, 'lzs_pct') && !z(W1, 'lzs_pct').an && z(W1, 'sachwertfaktor') && !z(W1, 'sachwertfaktor').an, [z(W1, 'lzs_pct'), z(W1, 'sachwertfaktor')]);
ok('Zins 1,80 % Stufe A, Faktor 0,895 Stufe A aus dem Bericht', z(W1, 'lzs_pct').neu === 1.8 && /Stufe A/.test(z(W1, 'lzs_pct').label) && z(W1, 'sachwertfaktor').neu === 0.895);
ok('Zur Kenntnis ohne Feld: Standardstufe gewogen, RND, Marktmiete, Vergleichsmiete', ['standardstufe', 'rnd', 'marktmiete', 'vergleichsmiete'].every((k) => W1.info.some((x) => x.k === k)), W1.info.map((x) => x.k));
const W2 = M.werteAus(PAYLOAD, ZEILE, Object.assign({}, LEER, { svwert: '410000', svw_herkunft: 'gutachten', brw: '125', brw_stichtag: '2026-01-01', lzs_pct: '2,5' }));
ok('eigene Angabe (Gutachten) bleibt ohne Haken, mit Hinweis', z(W2, 'svwert').status === 'anders' && !z(W2, 'svwert').an && /Gutachten/.test(z(W2, 'svwert').hinweis), z(W2, 'svwert'));
ok('gleicher Bodenrichtwert und Stichtag: Status gleich, kein Haken', z(W2, 'brw').status === 'gleich' && z(W2, 'brw_stichtag').status === 'gleich');
ok('eigener Zins 2,5 % gegen Bericht 1,8 %: anders, ohne Haken', z(W2, 'lzs_pct').status === 'anders' && !z(W2, 'lzs_pct').an);
const W3 = M.werteAus(Object.assign({}, PAYLOAD, { cross_check: Object.assign({}, PAYLOAD.cross_check, { ertragswert: { available: false, nicht_ausgewiesen: true } }) }), Object.assign({}, ZEILE, { ertragswert_eur: null }), LEER);
ok('Ertragswert nicht ausgewiesen: keine Zinszeile', !z(W3, 'lzs_pct'));
const W4 = M.werteAus(Object.assign({}, PAYLOAD, { cross_check: Object.assign({}, PAYLOAD.cross_check, { sachwert: Object.assign({}, PAYLOAD.cross_check.sachwert, { vorlaeufig: true, marktangepasst: false }) }) }),
  Object.assign({}, ZEILE, { sachwert_vorlaeufig: true, fuehrend: 'sachwert' }), LEER);
ok('Sachwert vorläufig: kein Sachwertfaktor, Verkehrswert fällt auf das ausgewiesene Ertragswertverfahren', !z(W4, 'sachwertfaktor') && z(W4, 'svwert') && z(W4, 'svwert').neu === 300000 && !/führendes/.test(z(W4, 'svwert').label), z(W4, 'svwert'));
const W6 = M.werteAus(Object.assign({}, PAYLOAD, { cross_check: Object.assign({}, PAYLOAD.cross_check, { erbbaurecht: { ok: true, erbbaurechtswert: 373678.2 } }) }), ZEILE, LEER);
ok('Erbbaurecht: Verkehrswert bleibt wie Volleigentum, Hinweis auf den Erbbaurechtswert des Berichts', z(W6, 'svwert').neu === 392124 && /Erbbaurechtswert \(laut Bericht 373\.678 €\)/.test(z(W6, 'svwert').hinweis), z(W6, 'svwert').hinweis);
const W5 = M.werteAus({ land_value: { available: false } }, { wert_stufe: '3', market_value: 434000 }, LEER);
ok('nur Marktpreisindikation, kein Verfahren: keine Verkehrswertzeile, kein Bodenrichtwert', W5.zeilen.length === 0 && W5.waehlbar === 0, W5);
const H1 = M.hauptwert({ wert_stufe: '1', market_value: 300000 });
ok('Stufe 1: kein Verkehrswert, Marktpreisindikation ohne Abschlag als älterer Bericht markiert (v6540, nichts nachgerechnet)', !H1.haupt && H1.mpi && H1.mpi.wert === 300000 && H1.mpi.ohneAbschlag);
const H2 = M.hauptwert({ wert_stufe: '3', fuehrend: 'ertragswert', ertragswert_eur: 300000, sachwert_eur: 350000, verfahren_ausgewiesen: ['sachwert', 'vergleichswert'] });
ok('nicht ausgewiesenes Verfahren (v6120) zählt nicht als Verkehrswert', H2.haupt && H2.haupt.art === 'Sachwert' && !H2.fuehrend, H2);
ok('automatische Rückfrage erst für Berichte ab 08.12.2026 (Altbestand nur per Knopf)', M.AB === Date.parse('2026-12-08T00:00:00Z'));

/* ── C · Verdrahtung ──────────────────────────────────────────────── */
console.log('── C · Verdrahtung');
const ST = lies('frontend/js/storage.js'), IX = lies('frontend/index.html'), OR = lies('frontend/js/objekt-reiter.js'), UI = lies('frontend/js/ui.js');
const SK = lies('frontend/js/modal-boarding-skin.js'), BE = lies('backend/src/routes/marktbericht.js'), MB = lies('marktbericht/backend/src/routes/api.js');
const felder = ST.slice(0, ST.indexOf('var resetFields'));
const reset = ST.slice(ST.indexOf('var resetFields'), ST.indexOf('var resetFields') + 14000);
ok('_mb_uebernahme gespeichert (FIELDS) und beim Laden zurückgesetzt (resetFields)', /'_mb_uebernahme'/.test(felder) && /'_mb_uebernahme'/.test(reset));
ok('verstecktes Feld _mb_uebernahme in index.html', /<input type="hidden" id="_mb_uebernahme" value="">/.test(IX));
const buster = (f) => (IX.match(new RegExp('js/' + f.replace('.', '\\.') + '\\?v=([^"]+)"')) || [])[1];
ok('Skript mb-berichtsliste.js v6640 nach mb-auftrag.js geladen', /^v6640/.test(buster('mb-berichtsliste.js') || '') && IX.indexOf('<script src="js/mb-berichtsliste.js') > IX.indexOf('<script src="js/mb-auftrag.js'));
ok('Buster der geänderten Dateien ab v6640', ['storage.js', 'objekt-reiter.js', 'ui.js', 'modal-boarding-skin.js'].every((f) => /^v66[4-9]\d|^v6[7-9]\d\d|^v[7-9]\d{3}/.test(buster(f) || '')), ['storage.js', 'objekt-reiter.js', 'ui.js', 'modal-boarding-skin.js'].map((f) => f + '=' + buster(f)));
function fensterBefund(q) {
  const f = [];
  if (/addEventListener\('click', function \(e\) \{\s*if \(e\.target === ov\)/.test(q) || /ov\.onclick\s*=/.test(q) || /e\.target === ov/.test(q)) f.push('Klick daneben schließt');
  if (!/e\.key === 'Escape'/.test(q)) f.push('kein Esc');
  if (!/data-mbu="nein">Nicht jetzt</.test(q) || !/data-mbu="ja"[^>]*>Übernehmen</.test(q)) f.push('Knöpfe fehlen');
  if (!/className = 'oabi-ov dp-mbu-mode'/.test(q)) f.push('nicht im Boarding-Rahmen');
  if (/an: status === 'leer' && !o\.nieVorgehakt/.test(q) === false) f.push('Vorhaken nicht an leer gebunden');
  return f;
}
ok('Fenster: nur Schließen/×/Esc, kein Klick daneben, Boarding-Rahmen, „Übernehmen“/„Nicht jetzt“', fensterBefund(QUELLE).length === 0, fensterBefund(QUELLE));
const iH = SK.indexOf("'aus dem marktbericht'"), iM = SK.indexOf("t.indexOf('expos') >= 0 || t.indexOf('markt') >= 0");
ok('Kopf des Fensters: eigene Regel VOR der Regel „markt“ (sonst Titel „Unterlagen: PDF oder Foto“)', iH > 0 && iM > iH);
ok('„Berichte ansehen“ und dpMbBerichteZeigen zeigen die Liste im Reiter Objekt', /closest\('#oe-mb-liste'\)\) \{[\s\S]{0,400}DpMbBerichte\.zeigen\(\)/.test(OR) && /function dpMbBerichteZeigen\(\) \{[\s\S]{0,300}DpMbBerichte\.zeigen\(\)/.test(UI));
ok('Proxy: Anschrift aus der Objekt-Tabelle des angemeldeten Nutzers, nie aus dem Browser', /FROM objects WHERE id = \$1 AND user_id = \$2", \[ref, req\.user\.id\]/.test(BE) && /router\.post\('\/objects\/zuordnen', authenticate/.test(BE) && /router\.get\('\/objects\/ohne-bezug', authenticate/.test(BE) && !/b\.str|req\.query\.str/.test(BE.slice(BE.indexOf('_objektAnschrift'), BE.indexOf('_objektAnschrift') + 2500)));
ok('mb-Backend: Liste UND Zuordnen prüfen dieselbe Anschrift (adressePasst), nur ohne Objektbezug', (MB.match(/adressePasst\(/g) || []).length >= 2 && /external_ref IS NULL AND report_id IS NOT NULL/.test(MB) && /schon_zugeordnet/.test(MB) && /adresse_passt_nicht/.test(MB) && /AND external_ref IS NULL", \[ref, s\.id, uid\]/.test(MB));
ok('nacktes fetch nicht verwendet (zentraler 401-Handler)', !/\bfetch\(/.test(QUELLE));
ok('Gold nur über Whitelabel-Token', !/#C9A84C(?!\))/i.test(QUELLE.replace(/var\(--wl-c9a84c, #C9A84C\)/g, '')) && !/#E8CC7A(?!\))/i.test(QUELLE.replace(/var\(--wl-e8cc7a, #E8CC7A\)/g, '')) && !/#b8932f(?!\))/i.test(QUELLE.replace(/var\(--wl-b8932f, #b8932f\)/g, '')));

/* ── G · Gegenprobe ──────────────────────────────────────────────── */
console.log('── G · Gegenprobe');
const lockerQ = libQuelle.replace(/if \(adresseNorm\(teile\[0\]\) !== str \+ hnr\) return false;/, 'if (adresseNorm(roh).indexOf(str + hnr) < 0) return false;');
const libLocker = await libAus(lockerQ);
ok('lockere Prüfung (enthält statt gleich) wird rot', lockerQ !== libQuelle && faelleBefund(libLocker).length > 0, faelleBefund(libLocker));
const MZ = modulLaden(QUELLE.replace("an: status === 'leer' && !o.nieVorgehakt", "an: status === 'leer'"));
const WZ = MZ.werteAus(PAYLOAD, ZEILE, LEER);
ok('vorgehakter Zins wird rot', z(WZ, 'lzs_pct').an === true);
ok('Fenster mit Klick daneben wird rot', fensterBefund(QUELLE.replace("ov.addEventListener('click', function (e) {", "ov.addEventListener('click', function (e) { if (e.target === ov) { zu(true); return; }")).includes('Klick daneben schließt'));
ok('ohne resetFields-Eintrag wird rot', !/'_mb_uebernahme'/.test(ST.replace(/\n\s*'_mb_uebernahme',\s*\/\* v6640: sonst[^\n]*/, '').slice(ST.indexOf('var resetFields'), ST.indexOf('var resetFields') + 14000)));

/* ── --live · Staging, nur lesend ────────────────────────────────── */
if (process.argv.includes('--live')) {
  console.log('── live · Staging-Container dealpilot-mb-backend (nur lesend bzw. abgewiesene Schreibversuche)');
  const SERVER = 'root@116.203.214.11', UID = process.env.MBL_UID || '2a1ac331-7d7f-44a5-a41a-7a8aa7b6e2b0';
  const sh = (c) => { try { return execSync(`ssh ${SERVER} "${c}"`, { encoding: 'utf8' }); } catch (e) { return String(e.stdout || '') + String(e.message || ''); } };
  const uidRoh = sh(`docker exec dealpilot-postgres psql -U dealpilot -d dealpilot_db -At -c \\"select user_id from objects where id='208ddb89-522e-41f5-bff4-50224050e670'\\"`).trim();
  const uid = /^[0-9a-f-]{36}$/.test(uidRoh) ? uidRoh : UID;
  const adr = sh(`docker exec dealpilot-postgres psql -U dealpilot -d dealpilot_db -At -F'|' -c \\"select jsonb_extract_path_text(data::jsonb,'str'), jsonb_extract_path_text(data::jsonb,'hnr'), jsonb_extract_path_text(data::jsonb,'plz') from objects where id='208ddb89-522e-41f5-bff4-50224050e670'\\"`).trim().split('|');
  const q = new URLSearchParams({ user_id: uid, str: adr[0] || '', hnr: adr[1] || '', plz: adr[2] || '' }).toString();
  const v = sh(`docker exec dealpilot-mb-backend wget -qO- 'http://localhost:4000/api/v1/marktbericht/objects/ohne-bezug?${q}'`);
  let j = null; try { j = JSON.parse(v); } catch (e) {}
  ok('Vorschläge an der Testanschrift: nur Berichte ohne Objektbezug, alle mit genau passender Anschrift', j && Array.isArray(j.vorschlaege) && j.vorschlaege.length > 0 && j.vorschlaege.every((x) => libJetzt.adressePasst(x.address, { str: adr[0], hnr: adr[1], plz: adr[2] })), j && j.vorschlaege && j.vorschlaege.map((x) => x.report_id));
  const post = (body) => { try { return execSync(`ssh ${SERVER} "docker exec -i dealpilot-mb-backend node -"`, { encoding: 'utf8', input: "fetch('http://localhost:4000/api/v1/marktbericht/objects/zuordnen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: " + JSON.stringify(JSON.stringify(body)) + " }).then(function (r) { return r.text().then(function (t) { console.log(r.status + ' ' + t); }); });" }); } catch (e) { return String(e.stdout || '') + String(e.message || ''); } };
  const r409 = post({ user_id: uid, report_id: 703, ref: '208ddb89-522e-41f5-bff4-50224050e670', str: adr[0], hnr: adr[1], plz: adr[2] });
  ok('schon zugeordneter Bericht (703): abgewiesen, nichts geschrieben', /schon_zugeordnet/.test(r409), r409.slice(0, 200));
  if (j && j.vorschlaege && j.vorschlaege[0]) {
    const r422 = post({ user_id: uid, report_id: j.vorschlaege[0].report_id, ref: '208ddb89-522e-41f5-bff4-50224050e670', str: adr[0], hnr: String(Number(adr[1]) + 1), plz: adr[2] });
    ok('falsche Hausnummer: abgewiesen (adresse_passt_nicht), nichts geschrieben', /adresse_passt_nicht/.test(r422), r422.slice(0, 200));
  }
}

console.log(`\n${gruen + rot} Punkte, ${rot} rot`);
process.exit(rot ? 1 : 0);
