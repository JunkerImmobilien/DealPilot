#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
 * mcp-aufteilung-pruefen.mjs — v7570
 *
 * DER HAKEN „IN WOHNUNGSEIGENTUM AUFGETEILT“ ÜBER DEN CONNECTOR
 *
 * Marcel 12.12.2026: „ja den haken soll claude auch setzen können.“ Befund im echten Lauf (Lindenallee 14, 8 WE): Claude
 * konnte den Haken nicht setzen, er stand in keinem Feldkatalog. Seit v7570 trägt services/mfhAufteilung.js zwei virtuelle
 * Felder (mfh_aufgeteilt, mfh_aufteilungskosten), die felder_aendern in _mfh schreibt, genau wie „Übernehmen“ im Fenster
 * „Einheiten erfassen“ der App.
 *
 *   A  Katalog: feld_katalog findet beide (Suche „aufgeteilt“, „Aufteilung“, „Wohnungseigentum“, ohne Suche), Art bool/Betrag
 *   B  App-Abbildung an den ECHTEN Frontend-Dateien: der Haken setzt nur _weg, die Kosten nur _auftK (leer = null),
 *      „Übernehmen“ legt beide in _dpMfh.aufgeteilt / .aufteilungskosten, storage.js speichert _dpMfh als _mfh,
 *      potenzial.js liest dieselben Schlüssel, Vorbelegung 1.800 € je Wohnung in beiden Dateien gleich, zahl() liest unsere Form
 *   C  Schreiben über mcpWerkzeuge.aufrufen (Einmal-Bestätigung): erster Aufruf schreibt nichts, bestaetigt ohne Token nichts,
 *      mit naechster_aufruf genau _mfh.aufgeteilt (Rest des Objekts Byte für Byte gleich, kein MEA, keine Objektart), Token einmal
 *   D  Gegenproben: ohne Einheiten nichts, unklarer Wert Rückfrage, negativer Betrag Rückfrage, _mfh als Text bleibt Text
 *   E  potenzial_lesen: ohne Haken keine Aufteilung (auch kein alter Stand), Status mit nächstem Schritt und Vorbelegung
 *      8 × 1.800 = 14.400 €, mit Haken und Stufe 3 die Aufteilung, ohne Stufe 3 gesperrt, mit Haken ungerechnet Weg über die App
 *   F  Werkzeugtexte: felder_aendern, potenzial_lesen, feld_katalog nennen den Weg, Kundentext ohne „–“ und „;“
 * Ohne DB, ohne Netz. RC=0 sauber, RC=1 rot.
 * ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t, info) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t + (!b && info != null ? ' :: ' + String(info).slice(0, 220) : '')); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* Pool-Attrappe */
const POOL = { log: [], _q: async () => ({ rows: [], rowCount: 0 }) };
POOL.query = (sql, p) => { POOL.log.push({ sql: String(sql), p: p || [] }); return POOL._q(String(sql), p || []); };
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
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const BOT = require(B('services/agentWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const MA = require(B('services/mfhAufteilung.js'));
const FG = require(B('services/ertragswertFreigabe.js'));

const U1 = 'u1', DB = {};
let nr = 0, schreib = [];
function objekt(data) { const id = '00000000-0000-4000-8000-' + String(++nr).padStart(12, '0'); DB[id] = { user: U1, data: data, version: 1 }; return id; }
POOL._q = async (sql, p) => {
  if (/^SELECT id FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && o.user === p[1] ? { rows: [{ id: p[0] }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^SELECT id, data, ai_analysis, updated_at FROM objects WHERE user_id = \$1 AND id = \$2/.test(sql)) {
    const o = DB[p[1]]; return o && o.user === p[0] ? { rows: [{ id: p[1], data: JSON.parse(JSON.stringify(o.data)), ai_analysis: null, updated_at: null }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^UPDATE objects SET data = \$3::jsonb, updated_at = now\(\), version = version \+ 1\s+WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; if (!o || o.user !== p[1]) return { rows: [], rowCount: 0 };
    o.data = JSON.parse(p[2]); o.version++; schreib.push({ id: p[0], data: p[2] }); return { rows: [], rowCount: 1 };
  }
  if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql) && /objects/.test(sql)) { schreib.push({ art: 'sonst', sql }); return { rows: [], rowCount: 0 }; }
  return { rows: [], rowCount: 0 };
};
const ctx = () => ({ userId: U1, merkeObjekt() {} });
const zg = { user_id: U1, zugang_id: null, zustand: {}, kanal: 'mcp' };

/* Mehrfamilienhaus wie Lindenallee 14 (erfundene Werte): 8 Wohnungen, Haken nicht gesetzt */
function mfh8(extra) {
  const einheiten = [];
  for (let i = 1; i <= 8; i++) einheiten.push({ nr: String(i), art: 'wohnen', wfl: '62', ist: '480', status: 'vermietet' });
  return Object.assign({ objart: 'MFH', str: 'Musterallee', hnr: '1', plz: '12345', ort: 'Musterstadt', mea: '', wfl: '496', einheiten: '8',
    _mfh: { einheiten: einheiten, gebaeude: {}, gnd: 80, aufgeteilt: false, sollAbJahr: null, aufteilungskosten: null, haus_massnahmen: [], stand: '2026-12-12' } }, extra || {});
}

/* ── A · Katalog ── */
console.log('A  feld_katalog');
const kat = BOT.finde('feld_katalog');
for (const s of ['aufgeteilt', 'Aufteilung', 'Wohnungseigentum', 'mfh_auf']) {
  const r = await kat.fn(ctx(), { suche: s });
  const a = r.felder.find((f) => f.id === 'mfh_aufgeteilt'), k = r.felder.find((f) => f.id === 'mfh_aufteilungskosten');
  ok(a && a.kind === 'bool' && k && /Kosten der Aufteilung/.test(k.label) && /felder_aendern/.test(r.hinweis || ''), 'Suche „' + s + '“: mfh_aufgeteilt (bool) und mfh_aufteilungskosten mit Weg', JSON.stringify(r).slice(0, 200));
}
let r0 = await kat.fn(ctx(), {});
ok(r0.felder.some((f) => f.id === 'mfh_aufgeteilt'), 'ohne Suche: Haken in der Liste');
r0 = await kat.fn(ctx(), { suche: 'heizung' });
ok(!r0.felder.some((f) => MA.ist(f.id)), 'Suche „heizung“: keine Aufteilungsfelder (Gegenprobe)');

/* ── B · App-Abbildung ── */
console.log('B  Abbildung auf den Haken der App (echte Frontend-Dateien)');
const MFH_JS = lies('frontend/js/mfh-einheiten.js'), POT_JS = lies('frontend/js/potenzial.js'), STO_JS = lies('frontend/js/storage.js');
ok(/id="mfh-weg"/.test(MFH_JS) && /In Wohnungseigentum aufgeteilt/.test(MFH_JS), 'Haken #mfh-weg „In Wohnungseigentum aufgeteilt“ steht im Fenster Einheiten');
const wegHandler = (MFH_JS.match(/if \(t\.id === 'mfh-weg'\) \{([^\n]*)\}/) || [])[1] || '';
ok(/_weg = t\.checked/.test(wegHandler) && !/mea|objart|setzen\(/.test(wegHandler), 'Haken setzt nur _weg (keine MEA, keine Objektart, kein Formularfeld)', wegHandler);
ok(/t\.id === 'mfh-auftk'\) \{ _auftK = String\(t\.value \|\| ''\)\.trim\(\) === '' \? null : t\.value;/.test(MFH_JS), 'Kosten: _auftK = Text der Eingabe, leer = null');
ok(/window\._dpMfh = \{[^\n]*aufgeteilt: wegFeld \? wegFeld\.checked : _weg[^\n]*aufteilungskosten: _auftK/.test(MFH_JS), '„Übernehmen“ legt _dpMfh.aufgeteilt und .aufteilungskosten ab');
ok(/if \(window\._dpMfh && window\._dpMfh\.einheiten && window\._dpMfh\.einheiten\.length\) d\._mfh = window\._dpMfh;/.test(STO_JS), 'storage.js speichert _dpMfh als _mfh, nur mit Einheiten (deshalb ohne Einheiten keine Schreibung)');
ok(/out\.aufgeteilt = opts\.aufgeteilt != null \? !!opts\.aufgeteilt : !!D\.aufgeteilt/.test(POT_JS) && /D\.aufteilungskosten/.test(POT_JS)
  && /body\.aufteilung = \{ aktiv: !!m\.aufgeteilt/.test(POT_JS), 'potenzial.js liest dieselben Schlüssel und schickt body.aufteilung.aktiv');
const je = Number((POT_JS.match(/var AUFTEILUNG_JE_WE = (\d+);/) || [])[1]);
ok(je === 1800 && MA.AUFTEILUNG_JE_WE === je, 'Vorbelegung je Wohnung gleich (potenzial.js ' + je + ', mfhAufteilung ' + MA.AUFTEILUNG_JE_WE + ')');
const zahlApp = (v) => { const s = String(v).trim(); const x = parseFloat(s.replace(/\./g, '').replace(',', '.')); return isFinite(x) ? x : 0; };   /* potenzial.js zahl() ohne parseDe */
const faelle = [[14400, 14400], ['14.400', 14400], ['14.400,50 €', 14400.5], ['14400.5', 14400.5], ['0', 0], [0, 0], ['9600 EUR', 9600]];
let gut = 0; const abw = [];
for (const [ein, soll] of faelle) { const x = MA.normalisieren('mfh_aufteilungskosten', ein); if (x.ok && zahlApp(x.wert) === soll && typeof x.wert === 'string') gut++; else abw.push(ein + ' → ' + JSON.stringify(x)); }
ok(gut === faelle.length, 'Kosten als Text in der Form der App, zahl() liest ' + gut + ' von ' + faelle.length + ' richtig', abw.join(' | '));
ok(MA.normalisieren('mfh_aufteilungskosten', '').wert === null && MA.normalisieren('mfh_aufteilungskosten', null).wert === null, 'leer = null = Vorbelegung (wie die App)');
ok(['ja', 'true', true, 'Ja'].every((v) => MA.normalisieren('mfh_aufgeteilt', v).wert === true) && ['nein', 'false', false].every((v) => MA.normalisieren('mfh_aufgeteilt', v).wert === false),
  'Haken: ja/true → true, nein/false → false (Boolean wie wegFeld.checked)');

/* ── C · Schreiben mit Einmal-Bestätigung ── */
console.log('C  felder_aendern über mcpWerkzeuge.aufrufen');
BE._leeren && BE._leeren();
let id = objekt(mfh8());
const vorher = JSON.parse(JSON.stringify(DB[id].data));
schreib = [];
let a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufgeteilt: true } }, 'https://x');
const e1 = a.ergebnis || {};
ok(e1.bestaetigung_noetig === true && e1.nicht_ausgefuehrt && schreib.length === 0 && e1.naechster_aufruf && e1.naechster_aufruf.arguments.bestaetigung,
  'erster Aufruf schreibt nichts, liefert naechster_aufruf mit bestaetigung', JSON.stringify(e1).slice(0, 300));
const vz = (e1.vorschau && e1.vorschau.ergebnis) || {};
const bel = (vz.bereits_belegt || []).find((x) => x.feld === 'mfh_aufgeteilt');
ok(bel && bel.steht_auf === 'nein' && bel.soll_werden === true && /aufgeteilt/i.test(bel.label) && /nicht auf Score/.test(vz.aufteilung_hinweis || ''),
  'Rückfrage nennt alt (nein) und neu (true) mit Bezeichnung und Wirkung', JSON.stringify(vz).slice(0, 300));
let b = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufgeteilt: true }, bestaetigt: true }, 'https://x');
ok(b.ergebnis.bestaetigung_noetig === true && schreib.length === 0, 'bestaetigt:true ohne Token: nicht ausgeführt');
a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufgeteilt: true } }, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
const nach = DB[id].data;
const ohneMfh = (d) => { const x = JSON.parse(JSON.stringify(d)); delete x._mfh; return JSON.stringify(x); };
const mfhOhne = (d) => { const x = JSON.parse(JSON.stringify(d._mfh)); delete x.aufgeteilt; delete x.aufteilungskosten; return JSON.stringify(x); };
ok(b.ergebnis.ok === true && nach._mfh.aufgeteilt === true && schreib.length === 1, 'mit Token: _mfh.aufgeteilt = true gespeichert', JSON.stringify(b.ergebnis).slice(0, 300));
ok(ohneMfh(nach) === ohneMfh(vorher) && mfhOhne(nach) === mfhOhne(vorher) && nach._mfh.aufteilungskosten === null && nach.mea === '' && nach.objart === 'MFH' && !('mfh_aufgeteilt' in nach),
  'sonst nichts geändert: Objekt, Einheiten, MEA, Objektart gleich, kein Feld mfh_aufgeteilt oben');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
ok(b.ergebnis.bestaetigung_noetig === true && schreib.length === 1, 'derselbe Token ein zweites Mal: nicht ausgeführt');
/* Kosten eigene Angabe */
a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufteilungskosten: '12.000 €' } }, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
ok(b.ergebnis.ok === true && DB[id].data._mfh.aufteilungskosten === '12000' && DB[id].data._mfh.aufgeteilt === true, 'Kosten 12.000 € als „12000“ in _mfh.aufteilungskosten, Haken bleibt', JSON.stringify(DB[id].data._mfh.aufteilungskosten));
/* Gegenprobe: Haken weg */
a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufgeteilt: 'nein', mfh_aufteilungskosten: null } }, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
ok(b.ergebnis.ok === true && DB[id].data._mfh.aufgeteilt === false && DB[id].data._mfh.aufteilungskosten === null, 'Haken weg und Kosten leer: false und null wie die App');

/* ── D · Gegenproben ── */
console.log('D  Gegenproben');
schreib = [];
const leerId = objekt({ objart: 'MFH', str: 'Musterweg', hnr: '2', plz: '12345', wfl: '400' });
a = await W.aufrufen(zg, 'felder_aendern', { id: leerId, felder: { mfh_aufgeteilt: true } }, 'https://x');
ok(schreib.length === 0 && (a.ergebnis.nicht_ausgefuehrt || a.ergebnis.ok === false) && /Einheiten erfassen/.test(JSON.stringify(a.ergebnis)) && !a.ergebnis.naechster_aufruf,
  'ohne erfasste Einheiten: nichts geschrieben, kein naechster_aufruf, Weg „Einheiten erfassen“', JSON.stringify(a.ergebnis).slice(0, 300));
a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufgeteilt: 'vielleicht' } }, 'https://x');
ok(schreib.length === 0 && /ja \(true\) oder nein/.test(JSON.stringify(a.ergebnis)) && !a.ergebnis.naechster_aufruf, 'unklarer Haken-Wert: Rückfrage, nichts geschrieben');
a = await W.aufrufen(zg, 'felder_aendern', { id, felder: { mfh_aufteilungskosten: -500 } }, 'https://x');
ok(schreib.length === 0 && !a.ergebnis.naechster_aufruf, 'negativer Betrag: Rückfrage, nichts geschrieben');
const txtId = objekt(Object.assign(mfh8(), { _mfh: JSON.stringify(mfh8()._mfh) }));
a = await W.aufrufen(zg, 'felder_aendern', { id: txtId, felder: { mfh_aufgeteilt: true } }, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
ok(b.ergebnis.ok === true && typeof DB[txtId].data._mfh === 'string' && JSON.parse(DB[txtId].data._mfh).aufgeteilt === true && JSON.parse(DB[txtId].data._mfh).einheiten.length === 8,
  '_mfh als Text bleibt Text, Haken gesetzt, 8 Einheiten unverändert');
const fremd = objekt(mfh8()); DB[fremd].user = 'u2'; schreib = [];
a = await W.aufrufen(zg, 'felder_aendern', { id: fremd, felder: { mfh_aufgeteilt: true } }, 'https://x');
ok(schreib.length === 0 && !a.ergebnis.naechster_aufruf, 'fremdes Objekt: nicht gefunden, nichts geschrieben');

/* ── E · potenzial_lesen ── */
console.log('E  potenzial_lesen: Aufteilung nur mit Haken');
const PL = BOT.finde('potenzial_lesen');
let freigabe = { ok: true, weg: 'tarif' };
FG.fuerObjekt = async () => freigabe;
const AUF = { kosten: 14400, je_stufe: { bestand: { summe: 1500000, wert: 1500000 } }, aufteiler: { bestand: { bezeichnung: 'Vergleichswert' } } };
const pot = (auf) => ({ hash: 'x', stand: '2026-12-12T10:00:00Z', ergebnis: { verfuegbar: true },
  zusammenfassung: { stand: '2026-12-12', stufen: { bestand: { ertragswert: 1200000 }, zielbild: { ertragswert: 1400000, kosten: 0 } }, aufteilung: auf } });
id = objekt(mfh8({ _potenzial: pot(AUF) }));   /* alter Stand MIT Aufteilung, Haken aber weg */
let p = await PL.fn(ctx(), { id });
let st = p.potenzial && p.potenzial.aufteilung_status;
ok(p.potenzial && p.potenzial.aufteilung === null && st && st.haken === false && /felder_aendern/.test(st.naechster_schritt) && /mfh_aufgeteilt: true/.test(st.naechster_schritt),
  'ohne Haken: keine Aufteilung (auch kein alter Stand), nächster Schritt felder_aendern mfh_aufgeteilt: true', JSON.stringify(p.potenzial).slice(0, 300));
ok(st && st.kosten.betrag_eur === 14400 && /Vorbelegung 1\.800/.test(st.kosten.herkunft), 'Kosten ohne Angabe: 8 × 1.800 = 14.400 € Vorbelegung', st && JSON.stringify(st.kosten));
DB[id].data._mfh.aufgeteilt = true;
p = await PL.fn(ctx(), { id }); st = p.potenzial.aufteilung_status;
ok(p.potenzial.aufteilung && p.potenzial.aufteilung.kosten === 14400 && st.haken === true && st.gerechnet === true, 'mit Haken und Stufe 3: Aufteilung aus dem gespeicherten Stand');
freigabe = { ok: false, grund: 'kein_bericht' };
p = await PL.fn(ctx(), { id }); st = p.potenzial.aufteilung_status;
ok(p.potenzial.aufteilung === null && st.gerechnet === false && /Stufe 3/.test(st.naechster_schritt), 'ohne Stufe 3: Aufteilung gesperrt, Weg über Stufe 3');
freigabe = { ok: true, weg: 'tarif' };
DB[id].data._potenzial = pot(null); DB[id].data._mfh.aufteilungskosten = '0';
p = await PL.fn(ctx(), { id }); st = p.potenzial.aufteilung_status;
ok(p.potenzial.aufteilung === null && st.gerechnet === false && /App/.test(st.naechster_schritt) && /Reiter Miete/.test(st.naechster_schritt) && st.kosten.betrag_eur === 0 && st.kosten.herkunft === 'eigene Angabe',
  'Haken gesetzt, noch nicht gerechnet: Weg über die App (Reiter Miete), Kosten 0 eigene Angabe');
const etw = objekt({ objart: 'ETW', zb_soll_qm: '9' });
p = await PL.fn(ctx(), { id: etw });
ok(p.potenzial && p.potenzial.aufteilung_status === undefined, 'ETW ohne Einheiten: kein Aufteilungsstatus (Gegenprobe)');

/* ── F · Werkzeugtexte ── */
console.log('F  Werkzeugtexte und Kundentext');
const liste = W.liste();
const fa = liste.find((x) => x.name === 'felder_aendern'), pl = liste.find((x) => x.name === 'potenzial_lesen'), fk = liste.find((x) => x.name === 'feld_katalog');
ok(fa && /mfh_aufgeteilt/.test(fa.description) && /potenzial_lesen/.test(fa.description) && /bestaetigt:true/.test(fa.description), 'felder_aendern nennt mfh_aufgeteilt, Ja-Pflicht und potenzial_lesen');
ok(pl && /mfh_aufgeteilt/.test(pl.description) && /aufteilung_status/.test(pl.description), 'potenzial_lesen nennt Haken und aufteilung_status');
ok(fk && /mfh_aufgeteilt/.test(fk.description), 'feld_katalog nennt die Aufteilungsfelder');
const quelle = lies('backend/src/services/mfhAufteilung.js').replace(/\/\*[\s\S]*?\*\//g, '');
const literale = (quelle.match(/'(?:[^'\\\n]|\\.)*'/g) || []).filter((x) => /[–;]/.test(x));
ok(!literale.length, 'Kundentext in mfhAufteilung.js ohne Gedankenstrich und Semikolon', literale.slice(0, 3).join(' | '));

console.log('\n' + (fehler ? 'ROT' : 'GRÜN') + ': ' + (n - fehler) + ' von ' + n + ' Punkten');
process.exit(fehler ? 1 : 0);
