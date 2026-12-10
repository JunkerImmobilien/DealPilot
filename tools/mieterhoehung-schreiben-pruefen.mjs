/* ═══════════════════════════════════════════════════════════════════════
   tools/mieterhoehung-schreiben-pruefen.mjs — v6510 · Mieterhöhungsverlangen nach § 558a BGB (App und Connector)

   Ohne Datenbank und ohne Netz. ECHT sind: der Kern js/mietpotenzial-kern.js (fristen558b, verlangen558, letzteAenderung,
   zulaessig, mietspiegelWert, mietspiegelAus) im Browser-Weg UND in der Spiegelung des Backends, dp-dokument.js (Design),
   js/mieterhoehung-schreiben.js (Daten, HTML), services/mcp/mieterhoehung.js leiter() mit den gespiegelten Landesverordnungen,
   services/mcp/mieterhoehungSchreiben.js. Ersetzt sind: das Modell der App (potenzial.js, feste Wohnung), der PDF-Dienst und die Ablage.

     A  Fristen § 558b gegen die Regel des Gesetzes (Zugang -> Ablauf des zweiten Kalendermonats, Beginn des dritten), Schaltjahr
     B  Sperrfrist § 558 Abs. 1 (ein Jahr auf den Tag, 15 Monate zum Wirksamwerden)
     C  Kappungsgrenze § 558 Abs. 3 über die Liste (frühere Erhöhung, § 559 ausgenommen, Vertragsbeginn im Zeitraum)
     D  letzteAenderung (Liste, Feld, Vertragsbeginn)
     E  Brief der App: Mittelwert/Oberwert, nie über zulässig, nie vor der Sperrfrist, Staffel/Index/Leer/Gewerbe/ohne Absender kein Brief,
        Näherung = keine Mietspiegel-Begründung, Pflichtangaben im Text, Kundentext ohne Gedankenstrich und Semikolon
     F  Connector: Rückfrage ohne PDF, nach dem Ja PDF über dok_mieterhoehung, Ablage im Ordner, kein Mietername an den Chat
     G  PDF: Chrome headless (eigenes Profil) druckt das Muster, pdftotext liest es zurück (Pflichtangaben, Name nur im PDF)
     K  Gegenproben (der Prüfer muss rot werden können)

   Aufruf: node tools/mieterhoehung-schreiben-pruefen.mjs [--ohne-pdf] [--muster=Dateien/Demos/mieterhoehung-schreiben-2026-12-07]   RC=0 sauber
   Alle Namen und Anschriften sind erfunden.
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ARG = process.argv.slice(2);
const OHNE_PDF = ARG.includes('--ohne-pdf');
const MUSTER = (ARG.find((a) => a.startsWith('--muster=')) || '').slice(9);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const POOL = { query: async () => ({ rows: [], rowCount: 0 }) };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const F = (p) => path.join(WURZEL, 'frontend', p);

/* erfundene Personen (nie echte Namen, Regel „Echte Namen nie ins Repo“) */
const MIETER = 'Paula Prüfling';
const VERMIETER = { user_company: '', user_name: 'Max Beispielvermieter', pdf_address: 'Musterweg 1', pdf_plz: '12345', pdf_city: 'Musterstadt', pdf_phone: '', pdf_email: 'vermieter@example.invalid' };

const KF = require(F('js/mietpotenzial-kern.js'));
const KB = require(B('services/rechenkerne.js')).qcKerne().DpMietpotenzial;

/* ── A · Fristen § 558b ── */
console.log('A  Fristen § 558b BGB (Zugang -> Zustimmung bis Ablauf 2. Kalendermonat, geschuldet ab Beginn 3. Kalendermonat)');
const FALL_A = [
  ['2026-12-07', '2027-02-28', '2027-03-01', '2027-05-31'],   /* Zugang im Dezember: Januar und Februar, ab 1. März */
  ['2026-12-31', '2027-02-28', '2027-03-01', '2027-05-31'],   /* letzter Tag des Monats zählt zum selben Monat */
  ['2027-01-01', '2027-03-31', '2027-04-01', '2027-06-30'],
  ['2027-12-15', '2028-02-29', '2028-03-01', '2028-05-31'],   /* Schaltjahr */
  ['2026-11-30', '2027-01-31', '2027-02-01', '2027-04-30'],
  ['2027-06-01', '2027-08-31', '2027-09-01', '2027-11-30']
];
for (const [zug, bis, wirk, klage] of FALL_A) {
  const f = KF.fristen558b(zug), g = KB.fristen558b(zug);
  ok(f.zustimmung_bis === bis && f.wirksam_ab === wirk && f.klage_bis === klage && JSON.stringify(f) === JSON.stringify(g),
    'Zugang ' + zug + ': Zustimmung bis ' + f.zustimmung_bis + ', wirksam ' + f.wirksam_ab + ', Klage bis ' + f.klage_bis + ' (App = Backend)');
}

/* ── B · Sperrfrist ── */
console.log('B  Sperrfrist § 558 Abs. 1 BGB');
let v = KF.verlangen558({ zugang: '2026-03-14', letzte: '2025-03-15', ist: 500, auf: 550, kappung_pct: 20 });
ok(v.sperrfrist_ok === false && !v.ok && /15\.03\.2026/.test(v.fehler.join(' ')), 'Zugang einen Tag vor Ablauf des Jahres: kein Verlangen (frühestens 15.03.2026)');
v = KF.verlangen558({ zugang: '2026-03-15', letzte: '2025-03-15', ist: 500, auf: 550, kappung_pct: 20 });
ok(v.sperrfrist_ok === true && v.wirksam_ab === '2026-07-01' && /15 Monaten/.test(v.hinweise.join(' ')), 'Zugang genau nach einem Jahr: zulässig, wirksam erst 01.07.2026 (15 Monate ab 15.03.2025), nicht 01.06.');
v = KF.verlangen558({ zugang: '2026-01-10', letzte: '2025-01-01', ist: 500, auf: 550, kappung_pct: 20 });
ok(v.ok && v.wirksam_ab === '2026-04-01' && !v.hinweise.length, 'letzte Erhöhung 01.01.2025, Zugang 10.01.2026: wirksam 01.04.2026 (15 Monate erfüllt)');
v = KF.verlangen558({ zugang: '2026-12-07', ist: 500, auf: 550, kappung_pct: 20 });
ok(!v.ok && v.sperrfrist_ok === null, 'ohne letzte Erhöhung und ohne Vertragsbeginn: kein Verlangen (Sperrfrist nicht prüfbar)');

/* ── C · Kappung ── */
console.log('C  Kappungsgrenze § 558 Abs. 3 BGB über die Liste');
v = KF.verlangen558({ zugang: '2026-12-07', letzte: '2025-01-01', ist: 550, auf: 620, kappung_pct: 15, liste: [{ datum: '2025-01-01', art: '558', von: 500, auf: 550 }] });
ok(v.kappung.basis === 500 && v.kappung.grenze_monat === 575 && v.kappung.eingehalten === false && !v.ok, 'frühere Erhöhung 500 -> 550 im Zeitraum: Grenze 575 € (15 %), 620 € abgewiesen');
v = KF.verlangen558({ zugang: '2026-12-07', letzte: '2025-01-01', ist: 590, auf: 600, kappung_pct: 20, liste: [{ datum: '2024-06-01', art: '558', von: 450, auf: 500 }, { datum: '2025-01-01', art: '559', von: 500, auf: 590 }] });
ok(v.kappung.basis === 450 && v.kappung.plus559 === 90 && v.kappung.grenze_monat === 630 && v.kappung.eingehalten === true, 'Ausgangsmiete am Stichtag 01.03.2024 = 450 € (Erhöhung 06/2024 liegt danach), § 559 (+90 €) zählt nicht mit: Grenze 450 × 1,2 + 90 = 630 €');
v = KF.verlangen558({ zugang: '2026-12-07', letzte: '2025-06-01', mv_beginn: '2025-06-01', ist: 700, auf: 840, kappung_pct: 20, liste: [] });
ok(v.kappung.basis === 700 && v.kappung.basis_datum === '2025-06-01' && v.kappung.grenze_monat === 840, 'Vertragsbeginn im Zeitraum: Ausgangsmiete ist die Miete ab Vertragsbeginn');
v = KF.verlangen558({ zugang: '2026-12-07', letzte: '2020-01-01', ist: 500, auf: 600, kappung_pct: 20 });
ok(v.kappung.grenze_monat === 600 && v.kappung.eingehalten === true && v.kappung.plus_pct === 20, 'ohne Liste: Grenze = heutige Miete × 1,2, genau an der Grenze zulässig');

/* ── D · letzteAenderung ── */
console.log('D  letzte Änderung der Miete');
let l = KF.letzteAenderung({ erhoehungen: [{ datum: '2024-03-01', art: '558' }, { datum: '2025-02-01', art: '559' }, { datum: '2027-01-01', art: '558' }], mv_beginn: '2019-05-01' }, '2026-12-07');
ok(l.datum === '2024-03-01' && l.art === 'erhoehung', 'jüngste Erhöhung bis zum Zugang, § 559 und künftige Einträge zählen nicht');
l = KF.letzteAenderung({ mv_beginn: '2023-04-01' }, '2026-12-07');
ok(l.datum === '2023-04-01' && l.art === 'beginn', 'ohne Erhöhung: Vertragsbeginn');
l = KF.letzteAenderung({ mv_letzte_erhoehung: '2018-01-01', mv_beginn: '2023-04-01' }, '2026-12-07');
ok(l.datum === '2023-04-01', 'Erhöhung aus einem alten Vertrag (vor Vertragsbeginn) zählt nicht');
ok(JSON.stringify(KB.letzteAenderung({ mv_beginn: '2023-04-01' }, '2026-12-07')) === JSON.stringify(KF.letzteAenderung({ mv_beginn: '2023-04-01' }, '2026-12-07'))
  && JSON.stringify(KB.verlangen558({ zugang: '2026-12-07', letzte: '2025-01-01', ist: 550, auf: 620, kappung_pct: 15, liste: [{ datum: '2025-01-01', art: '558', von: 500, auf: 550 }] }))
  === JSON.stringify(KF.verlangen558({ zugang: '2026-12-07', letzte: '2025-01-01', ist: 550, auf: 620, kappung_pct: 15, liste: [{ datum: '2025-01-01', art: '558', von: 500, auf: 550 }] })),
  'Spiegelung im Backend rechnet gleich (rechenkerne-spiegeln)');

/* ── E · Brief der App im vm ── */
console.log('E  Brief der App (mieterhoehung-schreiben.js, dp-dokument.js, Kern im vm)');
function app(o) {
  o = o || {};
  const g = { console, Math, Date, JSON, Promise, setTimeout, clearTimeout, Number, String, Array, Object, RegExp, isFinite, parseInt, parseFloat, Error, Intl, encodeURIComponent };
  g.window = g; g.globalThis = g;
  g.location = { origin: pathToFileURL(path.join(WURZEL, 'frontend')).href };
  g.Settings = { get: () => (o.profil === null ? {} : Object.assign({}, VERMIETER, o.profil || {})) };
  vm.createContext(g);
  for (const f of ['js/mietpotenzial-kern.js', 'js/dp-dokument.js', 'js/mieterhoehung-schreiben.js']) vm.runInContext(fs.readFileSync(F(f), 'utf8'), g, { filename: f });
  const K = g.DpMietpotenzial;
  const reg = { art: 'qualifiziert', stand: '2025-04', vermutung_bis: '2027-03', url: 'https://example.invalid/mietspiegel.pdf', gemeinde: 'Musterstadt',
    unten: 6.10, mittel: 7.00, oben: 8.20, dokument: 'Qualifizierter Mietspiegel Musterstadt 2025', seite: '12' };
  const ms = o.ohneMs ? null : Object.assign(K.mietspiegelAus(reg, {}), { werte: { zelle: 'Baualter 1949 bis 1977, 50 bis 70 m², normale Lage', rechnung: 'x', seite: '12', dokument: reg.dokument, gemeinde: 'Musterstadt' } });
  const w = Object.assign({ i: 0, nr: '4', lage: '2. OG links', art: 'wohnen', wfl: 60, zimmer: 2, status: 'vermietet', ist: 390, mv_art: '', soll: { vgl_qm: 8.2 } }, o.w || {});
  const e = Object.assign({ nr: '4', lage: '2. OG links', mv_mieter: MIETER, mv_beginn: '2019-05-01', erhoehungen: [{ datum: '2024-02-01', art: '558', von: 360, auf: 390 }] }, o.e || {});
  g._currentObjData = { str: 'Beispielstraße', hnr: '7', plz: '12345', ort: 'Musterstadt', baujahr: '1968', halter: o.halter || '' };
  g.DealPilotMandanten = { getList: () => (o.mandanten || [{ id: 'privat', name: 'Privat', rechtsform: 'privat' }]).slice() };   /* v6510d · Halter als Absender */
  g._dpMfh = { einheiten: [e] };
  const vgl = o.ohneMs ? { quelle_art: 'dealpilot_naeherung', qm: 7.4, naeherung: { qm: 7.4, oben: 8.0 }, herkunft: 'DealPilot-Näherung' } : { quelle_art: 'mietspiegel_qualifiziert', qm: 8.2 };
  g.DpPotenzial = { modell: () => ({ art: 'mfh', kappung: { pct: o.kapp || 15, text: 'Kappungsgrenze 15 %' }, vgl: vgl, wohnungen: [w] }),
    mietspiegelObjekt: () => ms, msRegister: () => (o.ohneMs ? null : { werte_verfuegbar: true }) };
  return g;
}
const sichtbar = (h) => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const OPT = { nr: '4', stufe: 'mittel', zugang: '2026-12-10', heute: '2026-12-07' };

let A = app(), d = A.DpMhSchreiben.daten(OPT);
const zM = A.DpMietpotenzial.zulaessig({ ist: 390, wfl: 60, vgl_qm: 7.0, kappung_pct: 15, letzte: '2024-02-01', heute: '2026-12' });
ok(d.ok && d.neu.monat === Math.floor(zM.miete_monat * 100) / 100 && d.neu.monat === 420, 'Mittelwert 7,00 €/m² × 60 m² = 420 € (Kern zulaessig, Kappung 15 % läge bei 448,50 €)');
ok(d.fristen.zustimmung_bis === '2027-02-28' && d.fristen.wirksam_ab === '2027-03-01', 'Zugang 10.12.2026: Zustimmung bis 28.02.2027, wirksam 01.03.2027');
ok(d.begruendung === 'mietspiegel' && d.mietspiegel.qualifiziert && d.mietspiegel.feld && d.mietspiegel.unten === 6.1 && d.mietspiegel.oben === 8.2, 'Begründung Mietspiegel mit Feld und Spanne (qualifiziert)');
let dO = A.DpMhSchreiben.daten(Object.assign({}, OPT, { stufe: 'oben' }));
const zO = A.DpMietpotenzial.zulaessig({ ist: 390, wfl: 60, vgl_qm: 8.2, kappung_pct: 15, letzte: '2024-02-01', heute: '2026-12' });
ok(dO.ok && dO.neu.monat === Math.floor(zO.miete_monat * 100) / 100 && dO.neu.monat <= zO.miete_monat && dO.neu.monat === 448.5, 'Oberwert: 8,20 × 60 = 492 €, gekappt auf 448,50 € (15 % auf 390 €), nie über zulässig');
ok(dO.kappung.basis === 390 && dO.kappung.eingehalten === true, 'Kappung: Ausgangsmiete am 01.03.2024 = 390 € (Erhöhung vom 01.02.2024 liegt davor)');
let h = '';
await A.DpMhSchreiben.dokument(OPT).then((x) => { h = x; }, (e) => { h = 'FEHLER ' + e.message; });
const t = sichtbar(h);
const PFLICHT = [['Vermieter', 'Max Beispielvermieter'], ['Mieter', MIETER], ['Wohnung', 'Wohnung 4'], ['Anschrift', 'Beispielstraße 7'], ['bisherige Miete', '390,00 €'],
  ['neue Miete', '420,00 €'], ['neue Miete je m²', '7,00 €/m²'], ['Mietspiegel-Name', 'Qualifizierter Mietspiegel Musterstadt 2025'], ['Stand', '04/2025'], ['Feld', 'Baualter 1949 bis 1977'],
  ['Spanne', 'von 6,10 €/m² bis 8,20 €/m²'], ['Kappungsgrenze', 'Kappungsgrenze von 15 %'], ['Zustimmungsfrist', '28.02.2027'], ['Wirksam', '01.03.2027'], ['Bitte um Zustimmung', 'Bitte stimmen Sie'],
  ['§ 558a Abs. 3 bei qualifiziertem Mietspiegel', '§ 558a Abs. 3 BGB'], ['Zustimmungserklärung', 'Zustimmung zur Mieterhöhung'], ['Prüfblatt', 'Musterschreiben aus DealPilot, keine Rechtsberatung. Vor dem Versand prüfen']];
const titel = (/<title>([^<]*)<\/title>/.exec(h) || [])[1] || '';
ok(/auf 420,00 EUR ab 01\.03\.2027$/.test(titel) && !titel.includes(MIETER), 'Titel (Dateiname im PDF-Dienst) trägt Betrag und Termin, keinen Mieternamen: „' + titel + '“');
for (const [was, s] of PFLICHT) ok(t.includes(s), 'Brief enthält ' + was + ' („' + s + '“)');
ok(!/[–—;]/.test(t), 'Kundentext ohne Gedankenstrich und Semikolon' + ((t.match(/.{30}[–—;].{20}/) || [''])[0] ? ': ' + t.match(/.{30}[–—;].{20}/)[0] : ''));
let hO = await A.DpMhSchreiben.dokument(Object.assign({}, OPT, { stufe: 'oben' }));
ok(sichtbar(hO).includes('bitte vor Versand eintragen') && sichtbar(hO).includes('Den oberen Wert rechtfertigen'), 'Oberwert: Zeile für die Begründung (Ausstattung, Lage, Zustand) bleibt frei');
ok(sichtbar(hO).includes('zwischen Mittelwert und oberem Wert') && sichtbar(hO).includes('durch die Kappungsgrenze begrenzt') && !sichtbar(hO).includes('am oberen Wert.'), 'Oberwert gekappt (7,48 €/m²): das Schreiben behauptet nicht „am oberen Wert“, nennt die Kappung');

/* Näherung: keine Mietspiegel-Begründung */
A = app({ ohneMs: true });
d = A.DpMhSchreiben.daten(OPT);
let hN = await A.DpMhSchreiben.dokument(OPT).catch((e) => 'FEHLER ' + e.message);
const tN = sichtbar(hN);
ok(d.ok && d.begruendung === 'vergleichswohnungen' && d.mietspiegel === null, 'Näherung: Begründung über Vergleichswohnungen, kein Mietspiegel');
ok(!/beziehe ich mich auf den/.test(tN) && !/Mietspiegel \(§ 558c|qualifizierten Mietspiegel/.test(tN.split('Prüfblatt')[0]) && tN.includes('drei vergleichbare Wohnungen'), 'Näherung: das Schreiben behauptet keinen Mietspiegel, drei Vergleichswohnungen frei');
ok(/DealPilot-Näherung, kein Mietspiegel/.test(tN) && /Gutachten/.test(tN), 'Näherung: Prüfblatt sagt, dass Vergleichswohnungen oder ein Gutachten nötig sind');

/* Sperren */
A = app({ e: { erhoehungen: [{ datum: '2026-06-01', art: '558', von: 360, auf: 390 }] } });
d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /frühestens am 01\.06\.2027/.test(d.fehler.join(' ')), 'letzte Erhöhung 01.06.2026: kein Schreiben vor dem 01.06.2027 (Sperrfrist)');
let wirft = false; await A.DpMhSchreiben.dokument(OPT).catch(() => { wirft = true; });
ok(wirft, 'Sperrfrist: dokument() erzeugt kein HTML');
A = app({ w: { mv_art: 'staffel' } }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /Staffelmiete/.test(d.fehler.join(' ')), 'Staffelmiete: kein Schreiben');
A = app({ w: { mv_art: 'index' } }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /Indexmiete/.test(d.fehler.join(' ')), 'Indexmiete: kein Schreiben');
A = app({ w: { status: 'leer', ist: 0 } }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok, 'leer: kein Schreiben');
A = app({ w: { art: 'gewerbe' } }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /Gewerbe/.test(d.fehler.join(' ')), 'Gewerbe: kein Schreiben');
A = app({ profil: null }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /Einstellungen › Profil/.test(d.fehler.join(' ')), 'ohne Absender im Profil: kein Schreiben, Weg in die Einstellungen');
A = app({ w: { ist: 430 } }); d = A.DpMhSchreiben.daten(OPT);
ok(!d.ok && /Kein Spielraum/.test(d.fehler.join(' ')), 'Miete schon über dem Mittelwert (430 > 420): kein Spielraum');
A = app({ e: { erhoehungen: [{ datum: '2025-04-01', art: '558', von: 340, auf: 390 }] } }); d = A.DpMhSchreiben.daten(Object.assign({}, OPT, { stufe: 'oben' }));
ok(d.ok && d.neu.monat === 391 && d.kappung.basis === 340, 'frühere Erhöhung 340 -> 390 im Zeitraum: Kappung 340 × 1,15 = 391 € statt 448,50 € (Liste)');
A = app({ e: { mv_mieter: '' } }); h = await A.DpMhSchreiben.dokument(OPT);
ok(sichtbar(h).includes('Name der Mieterin bzw. des Mieters') && sichtbar(h).includes('Sehr geehrte Damen und Herren'), 'ohne Mietername: Zeile frei, neutrale Anrede');

/* ── F · Connector ── */
console.log('F  Connector mieterhoehung_schreiben (Rückfrage, PDF über dok_mieterhoehung, Ablage, keine Namen an den Chat)');
const MH = require(B('services/mcp/mieterhoehung.js'));
const MS = require(B('services/mcp/mieterhoehungSchreiben.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const KK = require(B('services/rechenkerne.js')).qcKerne();
const OID = '11111111-2222-4333-8444-555555555555';
function rechnenStub(o) {
  o = o || {};
  return async (ctx, id, nr) => {
    if (id !== OID) return null;
    const e = Object.assign({ nr: '4', lage: '2. OG links', wfl: '60', ist: '390', status: 'vermietet', mv_mieter: MIETER, mv_beginn: '2019-05-01', erhoehungen: [{ datum: '2024-02-01', art: '558', von: 360, auf: 390 }] }, o.e || {});
    const data = { str: 'Beispielstraße', hnr: '7', plz: '12345', ort: 'Musterstadt', baujahr: '1968', objart: 'MFH', _mfh: { einheiten: [e] } };
    const vgl = o.vgl || { qm: 8.2, mittel: 7.0, oben: 8.2, herkunft: 'Mietspiegel Musterstadt', quelle_art: 'mietspiegel' };
    const z = Object.assign(MH.leiter(KK, { nr: '4', lage: e.lage, art: 'wohnen', wfl: e.wfl, ist: e.ist, status: e.status, mv_art: e.mv_art, letzte: e.mv_letzte_erhoehung, vertrag: null },
      { vgl, ort: { land: null, ort: 'Musterstadt' }, heute: '2026-12-07', baujahr: '1968', faktorOhne: 1.2 }), { index: 0 });
    if (nr && nr !== '4') return { o: { id: OID, version: 3, objektnummer: '2026-099', data }, zeilen: [], mfh: true, heute: '2026-12-07' };
    return { o: { id: OID, version: 3, objektnummer: '2026-099', data }, zeilen: [z], mfh: true, heute: '2026-12-07' };
  };
}
const AUFRUFE = { pdf: [], ablage: [] };
const PDF_STUB = { verfuegbar: () => true, fehlerSatz: (e) => 'Fehler: ' + e.message,
  erzeugen: async (u, art, oid, rid, opt) => { AUFRUFE.pdf.push({ art, oid, opt }); return { pdf: Buffer.from('%PDF-1.4 Muster ' + MIETER), dateiname: PDF_NAME.wert }; } };
const PDF_NAME = { wert: 'Mieterhöhungsverlangen Wohnung 4, 2. OG links auf 420,00 EUR ab 01.03.2027.pdf' };
const ABLAGE_STUB = { ablegen: async (u, x) => { AUFRUFE.ablage.push(x); return { id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', ordner: x.ordner, name: x.name }; } };
MS._setzeDeps({ rechnen: rechnenStub(), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => VERMIETER, appLink: (c, w) => 'https://app.example.invalid/?zu=' + w.zu + '&datei=' + (w.datei || '') });
const CTX = { userId: 'u-1', basis: 'https://api.example.invalid', merkeObjekt: () => {} };
const json = (x) => JSON.stringify(x);
const texte2 = (l) => l.filter(Boolean).join(' ');
let r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026' });
ok(r.ok === false && r.nicht_ausgefuehrt && r.vorschau && !AUFRUFE.pdf.length && !AUFRUFE.ablage.length, 'ohne bestaetigt: nur Rückfrage, kein PDF, nichts abgelegt');
ok(r.vorschau.verlangt_monat === 420 && r.vorschau.zustimmung_bis === '28.02.2027' && r.vorschau.wirksam_ab === '01.03.2027', 'Rückfrage: 420 € (Mittelwert), Zustimmung bis 28.02.2027, wirksam 01.03.2027 (wie der Brief der App)');
ok(!json(r).includes(MIETER) && /nicht an den Chat/.test(r.vorschau.mieter), 'Rückfrage ohne Mieternamen');
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026', bestaetigt: true });
ok(r.ok === true && AUFRUFE.pdf.length === 1 && AUFRUFE.pdf[0].art === 'dok_mieterhoehung' && AUFRUFE.pdf[0].oid === OID
  && json(AUFRUFE.pdf[0].opt) === json({ nr: '4', stufe: 'mittel', zugang: '2026-12-10', absender: 'profil' }), 'nach dem Ja: PDF über den PDF-Dienst (dok_mieterhoehung, App baut den Brief) mit nr, stufe, zugang, absender');
ok(AUFRUFE.ablage.length >= 1 && AUFRUFE.ablage[0].ordner === 'Mietverträge/Mieterhöhung' && AUFRUFE.ablage[0].objectId === OID && !AUFRUFE.ablage[0].name.includes(MIETER),
  'abgelegt im Objekt, Ordner Mietverträge/Mieterhöhung, Dateiname ohne Mieternamen');
ok(!json(r).includes(MIETER) && /zu=datei/.test(r.link) && r.abgelegt === true, 'Ergebnis an den Chat: Link in DealPilot, kein Mietername');
ok(r.verlangt_monat === 420 && r.wirksam_ab === '01.03.2027' && !r.abweichung, 'Betrag und Termin aus dem Titel des Schreibens, gleich der Rückfrage: keine Abweichung');
PDF_NAME.wert = 'Mieterhöhungsverlangen Wohnung 4, 2. OG links auf 411,50 EUR ab 01.03.2027.pdf';
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026', bestaetigt: true });
ok(r.ok && r.verlangt_monat === 411.5 && r.abweichung === undefined, 'v6510d · Ergebnis nennt den Betrag des Schreibens, der Hinweis „Abweichung“ ist entfallen (Rückfrage und Brief fragen die Route gleich, mietspiegel-gleichlauf-pruefen)');
PDF_NAME.wert = 'Mieterhöhungsverlangen Wohnung 4, 2. OG links auf 420,00 EUR ab 01.03.2027.pdf';
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', bestaetigt: true, _version: 2 });
ok(r.ok === false && /geändert/.test(r.hinweis), 'Versionsbindung: Objekt seit der Rückfrage geändert, nichts erstellt');
MS._setzeDeps({ rechnen: rechnenStub({ e: { erhoehungen: [{ datum: '2026-06-01', art: '558', von: 360, auf: 390 }] } }), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => VERMIETER });
const vorSperre = AUFRUFE.pdf.length;
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', bestaetigt: true });
ok(r.ok === false && r.bestaetigbar === false && /01\.06\.2027/.test(r.hinweis) && AUFRUFE.pdf.length === vorSperre, 'Sperrfrist: abgewiesen, kein PDF');
MS._setzeDeps({ rechnen: rechnenStub({ e: { mv_art: 'staffel' } }), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => VERMIETER });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4' });
ok(r.ok === false && r.bestaetigbar === false && /Staffel/.test(r.hinweis), 'Staffelmiete: abgewiesen');
MS._setzeDeps({ rechnen: rechnenStub(), pdf: () => PDF_STUB, ablage: () => ({ ablegen: async () => { throw Object.assign(new Error('Die Dokumentenablage gibt es ab dem Plan Starter.'), { status: 403 }); } }),
  heute: () => '2026-12-07', profil: async () => VERMIETER, download: () => ({ token: 'tok', gueltig_bis: 'x' }) });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', bestaetigt: true });
ok(r.ok === true && r.abgelegt === false && /mcp\/datei\/tok/.test(r.link) && !json(r).includes(MIETER), 'ohne Ablage (Plan): 15-Minuten-Link wie pdf_erstellen, kein Name');
MS._setzeDeps({ rechnen: rechnenStub(), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => ({ user_name: 'Max Beispielvermieter' }), appLink: () => 'https://app.example.invalid/?zu=einstellungen' });
const vorPdf = AUFRUFE.pdf.length;
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', bestaetigt: true });
ok(r.ok === false && r.bestaetigbar === false && /Einstellungen › Profil/.test(r.hinweis) && /einstellungen/.test(r.link || '') && AUFRUFE.pdf.length === vorPdf, 'ohne Anschrift im Profil: abgewiesen vor dem PDF, Link in die Einstellungen');
MS._setzeDeps({ rechnen: rechnenStub(), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => ({ settings: VERMIETER }) });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID });
ok(r.ok === false && /mehrere Wohnungen/.test(r.hinweis), 'MFH ohne Wohnungsnummer: Rückfrage nach der Einheit');
ok(typeof BE.VORSCHAU.mieterhoehung_schreiben === 'function' && W.finde('mieterhoehung_schreiben') && W.finde('mieterhoehung_schreiben').stufe === 'schreiben', 'Werkzeug registriert, stufe schreiben, eigene Vorschau im Tor');
const MP = require(B('services/mcp/mietpotenzial.js'));
const RS = await rechnenStub()(CTX, OID, null);
const kt = MP.karte(RS.zeilen[0], true);
ok(kt.schreiben && kt.schreiben.werkzeug === 'mieterhoehung_schreiben' && kt.schreiben.einheit === '4' && kt.schreiben.stufe === 'mittel', 'Ansicht Mietpotenzial: Karte trägt den Knopf „Schreiben erstellen“');
const UI = fs.readFileSync(B('services/mcp/ui/mietpotenzial.html'), 'utf8');
ok(/data-w=/.test(UI) && /'mieterhoehung_schreiben'/.test(UI) && /Ja, erstellen/.test(UI) && !/mv_mieter|mieter_name/.test(UI), 'Ansicht: Knopf, Rückfrage „Ja, erstellen“, keine Mieterfelder');
ok(/^ui:\/\/dealpilot\/mietpotenzial-v(?:65[1-9]|6[6-9]\d|[7-9]\d\d)\d[a-z]?\.html$/.test(MP.UI_URI), 'neue Ansichts-Adresse (neuer Inhalt, neue Version)');

/* ── H · v6510d · Absender: Halter des Objekts (Gesellschaft) mit Anschrift aus den Mandanten, sonst das Profil ── */
console.log('H  Absender Halter oder Profil (Kern briefAbsender, App, Connector)');
const GES = { id: 'mtest1', name: 'Beispiel Immobilien GmbH', rechtsform: 'gmbh', ident: { strasse: 'Musterallee 5', ort: '54321 Beispielstadt' } };
const GES_OHNE = { id: 'mtest2', name: 'Muster Verwaltung UG', rechtsform: 'ug', ident: {} };
const MAND = [{ id: 'privat', name: 'Privat', rechtsform: 'privat' }, GES, GES_OHNE];
let ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest1', mandanten: MAND });
ok(ab.quelle === 'halter' && ab.anzeigename === 'Beispiel Immobilien GmbH' && ab.strasse === 'Musterallee 5' && ab.plz === '54321' && ab.ort === 'Beispielstadt' && ab.vollstaendig && ab.halter_moeglich && !ab.hinweis,
  'Kern: Halter mit Anschrift ist Vorgabe (Name, Straße, PLZ, Ort aus den Mandanten)');
ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest1', mandanten: MAND, wahl: 'profil' });
ok(ab.quelle === 'profil' && ab.anzeigename === 'Max Beispielvermieter' && ab.halter_moeglich, 'Kern: Umschalten auf Profil');
ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest2', mandanten: MAND });
ok(ab.quelle === 'profil' && ab.anzeigename === 'Max Beispielvermieter' && !ab.halter_moeglich && /keine vollständige Anschrift/.test(ab.hinweis || ''), 'Kern: Halter ohne Anschrift, Hinweis und Profil als Vorgabe');
ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest2', mandanten: MAND, wahl: 'halter' });
ok(ab.quelle === 'profil', 'Kern: Halter gewählt, aber ohne Anschrift: trotzdem Profil (nie ein Brief ohne Absenderanschrift)');
ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'privat', mandanten: MAND });
ok(ab.quelle === 'profil' && !ab.halter && !ab.hinweis, 'Kern: privat gehalten: Profil, kein Hinweis');
ab = KF.briefAbsender({ profil: VERMIETER, halter_id: 'weg', mandanten: MAND });
ok(ab.quelle === 'profil' && /nicht zu finden/.test(ab.hinweis || ''), 'Kern: Halter nicht in den Mandanten: Profil mit Hinweis');
ok(JSON.stringify(KB.briefAbsender({ profil: VERMIETER, halter_id: 'mtest1', mandanten: MAND })) === JSON.stringify(KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest1', mandanten: MAND })), 'Kern: Spiegelung im Backend gleich');
A = app({ halter: 'mtest1', mandanten: MAND });
d = A.DpMhSchreiben.daten(OPT);
let hH = sichtbar(await A.DpMhSchreiben.dokument(OPT));
ok(d.ok && d.vermieter.quelle === 'halter' && hH.includes('Beispiel Immobilien GmbH') && hH.includes('Musterallee 5') && hH.includes('54321 Beispielstadt') && !hH.includes('Max Beispielvermieter'),
  'App: Objekt der Gesellschaft, Brief mit Name und Anschrift der Gesellschaft, nicht dem Profil');
hH = sichtbar(await A.DpMhSchreiben.dokument(Object.assign({}, OPT, { absender: 'profil' })));
ok(hH.includes('Max Beispielvermieter') && !hH.includes('Musterallee 5'), 'App: Umschalten auf Profil (absender profil)');
A = app({ halter: 'mtest2', mandanten: MAND });
d = A.DpMhSchreiben.daten(OPT);
ok(d.ok && d.vermieter.quelle === 'profil' && d.hinweise.some((x) => /keine vollständige Anschrift/.test(x)), 'App: Gesellschaft ohne Anschrift, Hinweis und Profil als Vorgabe');
A = app({ halter: 'mtest1', mandanten: MAND, profil: null });
d = A.DpMhSchreiben.daten(OPT);
ok(d.ok && d.vermieter.quelle === 'halter', 'App: ohne Profil, aber mit Halteranschrift: Schreiben geht (Absender Gesellschaft)');
const rechnenHalter = (hid) => async (ctx, id, nr) => { const x = await rechnenStub()(ctx, id, nr); if (x) x.o.data.halter = hid; return x; };
const vorH = AUFRUFE.pdf.length;
MS._setzeDeps({ rechnen: rechnenHalter('mtest1'), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => ({}), mandanten: async () => MAND, appLink: (c, w) => 'https://app.example.invalid/?zu=' + w.zu });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026' });
ok(r.vorschau && r.vorschau.absender === 'Beispiel Immobilien GmbH (aus Objekt, Halter)' && r.vorschau.absender_quelle === 'halter' && /absender profil/.test(r.vorschau.absender_umschalten || '') && /Absender Beispiel Immobilien GmbH/.test(r.bestaetigungsfrage || ''),
  'Connector: Rückfrage nennt den Halter als Absender (aus Objekt), ohne Profil kein Abbruch');
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026', bestaetigt: true });
ok(r.ok && AUFRUFE.pdf.length === vorH + 1 && AUFRUFE.pdf[vorH].opt.absender === 'halter' && !json(r).includes(MIETER), 'Connector: PDF mit absender halter (dieselbe Wahl wie die Rückfrage)');
MS._setzeDeps({ rechnen: rechnenHalter('mtest1'), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => VERMIETER, mandanten: async () => MAND });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026', absender: 'profil' });
ok(r.vorschau && r.vorschau.absender === 'Max Beispielvermieter (aus Profil)', 'Connector: absender profil schaltet um');
MS._setzeDeps({ rechnen: rechnenHalter('mtest2'), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => VERMIETER, mandanten: async () => MAND });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', zugang: '10.12.2026' });
ok(r.vorschau && r.vorschau.absender_quelle === 'profil' && /keine vollständige Anschrift/.test(r.vorschau.absender_hinweis || ''), 'Connector: Gesellschaft ohne Anschrift: Hinweis, Profil als Vorgabe');
MS._setzeDeps({ rechnen: rechnenHalter('mtest2'), pdf: () => PDF_STUB, ablage: () => ABLAGE_STUB, heute: () => '2026-12-07', profil: async () => ({}), mandanten: async () => MAND, appLink: () => 'https://app.example.invalid/?zu=einstellungen' });
r = await MS.mieterhoehung_schreiben(CTX, { id: OID, einheit: '4', bestaetigt: true });
ok(r.ok === false && /Einstellungen › Profil/.test(r.hinweis) && /keine vollständige Anschrift/.test(r.hinweis), 'Connector: weder Halteranschrift noch Profil: abgewiesen mit beidem');
ok(!/[–—;]/.test(texte2([KF.briefAbsender({ profil: VERMIETER, halter_id: 'mtest2', mandanten: MAND }).hinweis, KF.briefAbsender({ profil: VERMIETER, halter_id: 'weg', mandanten: MAND }).hinweis])), 'Hinweise ohne Gedankenstrich und Semikolon');
const MHS_TXT = fs.readFileSync(F('js/mieterhoehung-schreiben.js'), 'utf8');
ok(/\(aus Objekt\)/.test(MHS_TXT) && /Profil verwenden/.test(MHS_TXT) && /data-a="abs-halter"|abs-halter/.test(MHS_TXT), 'Fenster: „Absender: … (aus Objekt)“ mit Knopf zum Umschalten');

/* ── G · PDF ── */
let pdfText = '';
if (!OHNE_PDF) {
  console.log('G  PDF (Chrome headless, eigenes Profil, pdftotext)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
  const ziel = MUSTER ? path.resolve(WURZEL, MUSTER) : fs.mkdtempSync(path.join(os.tmpdir(), 'mhs-'));
  fs.mkdirSync(ziel, { recursive: true });
  A = app();
  const muster = [['mieterhoehung-mittelwert', OPT], ['mieterhoehung-oberwert', Object.assign({}, OPT, { stufe: 'oben' })]];
  A.DpPotenzial.msRegister = () => ({ werte_verfuegbar: true });
  const An = app({ ohneMs: true });
  for (const [name, opt, app2] of muster.concat([['mieterhoehung-ohne-mietspiegel', OPT, An]])) {
    const H = await (app2 || A).DpMhSchreiben.dokument(opt);
    const hf = path.join(ziel, name + '.html'), pf = path.join(ziel, name + '.pdf');
    fs.writeFileSync(hf, H.replace(/href="[^"]*\/fonts\/dp-fonts\.css"/, 'href="' + pathToFileURL(F('fonts/dp-fonts.css')).href + '"').replace('</style>', '.fuss{display:none}</style>'));   /* wie der PDF-Dienst: Fußzeile im Seitenrand */
    if (!CHROME) { ok(false, 'Chrome nicht gefunden (mit --ohne-pdf überspringen)'); break; }
    const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mhs-chrome-'));
    const x = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + profil, '--no-pdf-header-footer', '--allow-file-access-from-files', '--print-to-pdf=' + pf, pathToFileURL(hf).href], { timeout: 90000 });
    try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) {}
    ok(fs.existsSync(pf) && fs.statSync(pf).size > 5000, name + '.pdf gedruckt (' + (fs.existsSync(pf) ? Math.round(fs.statSync(pf).size / 1024) : 0) + ' KB)' + (x.error ? ' ' + x.error.message : ''));
    const tx = spawnSync('pdftotext', ['-enc', 'UTF-8', '-layout', pf, '-'], { encoding: 'utf8' });
    const txt = String(tx.stdout || '').replace(/\s+/g, ' ');
    if (name === 'mieterhoehung-mittelwert') pdfText = txt;
    if (name === 'mieterhoehung-ohne-mietspiegel') ok(txt.includes('drei vergleichbare Wohnungen') && !/beziehe ich mich auf den/.test(txt), 'PDF ohne Mietspiegel: Vergleichswohnungen, keine Mietspiegel-Begründung');
    if (!MUSTER) { try { fs.rmSync(hf); fs.rmSync(pf); } catch (e) {} }
  }
  if (pdfText) {
    for (const s of ['Mieterhöhungsverlangen nach § 558 BGB', '420,00 €', '28.02.2027', '01.03.2027', 'Kappungsgrenze von 15 %', 'Zustimmung zur Mieterhöhung', 'Prüfblatt', MIETER, 'Max Beispielvermieter'])
      ok(pdfText.includes(s), 'PDF-Inhalt: „' + s + '“');
    ok(pdfText.indexOf('Mieterhöhungsverlangen nach § 558 BGB') < pdfText.indexOf('Zustimmung zur Mieterhöhung') && pdfText.indexOf('Zustimmung zur Mieterhöhung') < pdfText.indexOf('Prüfblatt'), 'PDF: Schreiben, dann Zustimmungserklärung, dann Prüfblatt');
  }
  if (MUSTER) console.log('  Muster: ' + path.relative(WURZEL, ziel));
}

/* ── K · Gegenproben ── */
console.log('K  Gegenproben');
const falsch = KF.fristen558b('2026-12-07');
ok(falsch.wirksam_ab !== '2027-02-01' && falsch.zustimmung_bis !== '2027-01-31', 'Gegenprobe: ein Monat zu früh würde erkannt (Fall A rot)');
ok(!(json({ m: 'x ' + MIETER }).indexOf(MIETER) < 0), 'Gegenprobe: die Namenssuche findet den Namen, wenn er drin ist');
ok(/[–—;]/.test('a – b') && !/[–—;]/.test('a, b'), 'Gegenprobe: Strich-Suche greift');

console.log((fehler ? 'ROT: ' + fehler + ' von ' : 'SAUBER: ') + n + ' Punkte');
process.exit(fehler ? 1 : 0);
