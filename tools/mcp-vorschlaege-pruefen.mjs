#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-vorschlaege-pruefen.mjs — v6070 · felder_fehlend und feld_vorschlag (services/mcp/vorschlaege.js)

   A  Spiegel: backend/src/generated/mb-kerne/nhk2010.mjs ist Byte für Byte (Zeilenenden LF) der Marktbericht-Kern
      marktbericht/backend/src/lib/nhk2010.js. Sonst ROT. --spiegeln schreibt die Kopie neu.
   B  BGF aus Wohnfläche == Kernfunktion: feld_vorschlag(bgf) gegen nhk2010.bgf() der ECHTEN Marktbericht-Datei, alle zwölf
      Haustypen × drei Hausformen × drei Wohnflächen, MFH 4.1/4.2/4.3 × Stufe 3 bis 5, dazu der Rechenweg aus Außenmaßen.
   C  Garagen: „drei Garagen“ allein ergibt KEINEN Wert, sondern die Rückfrage nach den Maßen (der Kern schätzt ohne BGF nicht,
      der Satz steht in nhk2010.js), mit Maßen 3 × 6 × 3 = 54 m², verschiedene Maße einzeln summiert.
   D  Kein Wert ohne Ableitung: ETW, Haus ohne Gebäudeart, MFH Stufe 2, drei Vollgeschosse, Feld ohne Ableitung (Schema).
   E  Übernahme nur mit Token: naechster_aufruf → felder_aendern über mcpWerkzeuge.aufrufen (Schema, Einmal-Bestätigung,
      echtes weitere.felder_aendern mit Bot-Attrappe): erster Aufruf schreibt nicht, bestaetigt ohne Token nicht, mit Token
      genau einmal (Felder UND _dp_herkunft), geänderte Herkunft mit altem Token nicht. felder_fehlend je Objektart.
      Gegenprobe: ein Vorschlag mit Pauschalfaktor ohne Gebäudeart würde ROT.
   F  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-vorschlaege-pruefen.live.cjs per stdin): echte Datenbank,
      Testkonto @mcp-vorschlaege-pruefer.dealpilot.test, im finally abgeräumt.
   Aufruf:  node tools/mcp-vorschlaege-pruefen.mjs [--spiegeln] [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* ── A · Spiegel ── */
console.log('A  Spiegel des Marktbericht-Kerns nhk2010.js ins Backend-Image');
const QUELLE = path.join(WURZEL, 'marktbericht', 'backend', 'src', 'lib', 'nhk2010.js');
const SPIEGEL = path.join(WURZEL, 'backend', 'src', 'generated', 'mb-kerne', 'nhk2010.mjs');
const lf = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
if (process.argv.includes('--spiegeln')) {
  fs.mkdirSync(path.dirname(SPIEGEL), { recursive: true });
  fs.writeFileSync(SPIEGEL, lf(QUELLE));
  console.log('  ..  gespiegelt: ' + path.relative(WURZEL, SPIEGEL));
}
ok(fs.existsSync(SPIEGEL) && sha(lf(SPIEGEL)) === sha(lf(QUELLE)), 'Spiegel gleich der Quelle (SHA-256 ' + sha(lf(QUELLE)).slice(0, 12) + '), sonst: node tools/mcp-vorschlaege-pruefen.mjs --spiegeln');
ok(!/^\s*import\s/m.test(lf(QUELLE)), 'nhk2010.js hat keine eigenen Importe (der Spiegel läuft allein)');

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
const V = require(B('services/mcp/vorschlaege.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const KERN = await import(pathToFileURL(QUELLE).href);   /* die ECHTE Datei des Marktberichts, nicht der Spiegel */

const U1 = 'u1', DB = {};
let nr = 0;
function objekt(data, user) { const id = '00000000-0000-4000-8000-' + String(++nr).padStart(12, '0'); DB[id] = { user: user || U1, data: data, version: 1 }; return id; }
let schreib = [];
POOL._q = async (sql, p) => {
  if (/^SELECT id, seq_no, data FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql) || /^SELECT data FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && o.user === p[1] ? { rows: [{ id: p[0], seq_no: '2026-0' + p[0].slice(-3), data: JSON.parse(JSON.stringify(o.data)) }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^UPDATE objects SET data = jsonb_set\(data, '\{_dp_herkunft\}'/.test(sql)) {
    const o = DB[p[0]]; if (!o || o.user !== p[1]) return { rows: [], rowCount: 0 };
    o.data._dp_herkunft = p[2]; schreib.push({ art: 'herkunft', id: p[0], wert: p[2] }); return { rows: [], rowCount: 1 };
  }
  if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)) { schreib.push({ art: 'sonst', sql: sql }); return { rows: [], rowCount: 0 }; }
  return { rows: [], rowCount: 0 };
};
const ctx = () => ({ userId: U1, merkeObjekt() {} });
const vor = (id, feld, angaben) => V.feld_vorschlag(ctx(), { id, feld, angaben });

/* ── B · BGF aus Wohnfläche == Kernfunktion ── */
console.log('B  BGF aus Wohnfläche gegen nhk2010.bgf() (echte Datei des Marktberichts)');
let gleich = 0, alle = 0, abw = [];
for (const haus of ['1', '2', '3']) for (const gs of ['0', '1', '2', '3']) for (const dach of ['1', '2', '3']) for (const wfl of [68, 140, 233.5]) {
  const id = objekt({ objart: haus === '1' ? 'EFH' : (haus === '2' ? 'DHH' : 'RH'), wfl: String(wfl).replace('.', ','), nhk_haus: haus, nhk_geschosse: gs, nhk_dach: dach });
  const r = await vor(id, 'bgf');
  const k = KERN.bgf({ wohnflaeche_qm: wfl, nhk_typ: haus + '.' + gs + dach });
  alle++;
  if (r.ok && r.vorschlag === k.wert && r.naechster_aufruf.arguments.felder.bgf === String(k.wert)) gleich++; else abw.push(haus + '.' + gs + dach + '/' + wfl + ': ' + r.vorschlag + ' gegen ' + k.wert);
}
ok(gleich === alle && alle === 108, 'Haus: ' + gleich + ' von ' + alle + ' Vorschlägen gleich nhk2010.bgf()' + (abw.length ? ' ' + abw.slice(0, 3).join(' | ') : ''));
gleich = 0; alle = 0; abw = [];
for (const we of [4, 12, 30]) for (const st of [3, 4, 5]) {
  const id = objekt({ objart: 'MFH', wfl: '420', einheiten: String(we), standardstufe: String(st) });
  const r = await vor(id, 'bgf');
  const k = KERN.bgf({ wohnflaeche_qm: 420, nhk_typ: we > 20 ? '4.3' : (we > 6 ? '4.2' : '4.1'), standardstufe: st, objektart: 'mfh' });
  alle++; if (r.ok && r.vorschlag === k.wert) gleich++; else abw.push(we + '/' + st + ': ' + r.vorschlag + ' gegen ' + k.wert);
}
ok(gleich === alle && alle === 9, 'MFH: ' + gleich + ' von ' + alle + ' gleich nhk2010.bgf() (Typ aus Wohnungszahl wie CrossCheckService)' + (abw.length ? ' ' + abw.join(' | ') : ''));
let id = objekt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' });
let r = await vor(id, 'bgf');
ok(r.ok && r.vorschlag === 322 && /140 m² Wohnfläche × 2,3/.test(r.rechenweg) && /SW-RL/.test(r.quelle) && r.kennzeichnung === V.KENNUNG
  && r.naechster_aufruf.name === 'felder_aendern' && /DealPilot-Ableitung/.test(r.naechster_aufruf.arguments.herkunft.bgf),
  'EFH 140 m² Typ 1.01: 322 m², Rechenweg, Quelle SW-RL, Kennzeichnung, naechster_aufruf felder_aendern mit Herkunft');
id = objekt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '1', nhk_dach: '2' });
r = await vor(id, 'bgf');
ok(r.ok && Array.isArray(r.spanne) && r.spanne.includes(r.vorschlag) && r.spanne.includes(KERN.bgf({ wohnflaeche_qm: 140, nhk_typ: '1.11' }).wert),
  'Dachgeschoss nicht ausgebaut: Spanne aus den zwei belegten Typen (1.12 und 1.11), keine erfundene Spanne');
id = objekt({ objart: 'EFH', wfl: '140' });
r = await vor(id, 'bgf', { hausform: 'freistehend', keller: true, vollgeschosse: 1, dachgeschoss_ausgebaut: true });
ok(r.ok && r.vorschlag === 322 && r.naechster_aufruf.arguments.felder.nhk_haus === '1' && r.naechster_aufruf.arguments.felder.nhk_geschosse === '0'
  && r.naechster_aufruf.arguments.felder.nhk_dach === '1', 'Interaktion: Gebäudeart aus den Antworten (freistehend, Keller, ein Vollgeschoss, DG ausgebaut) = Typ 1.01, Felder gehen mit');
r = await vor(id, 'bgf', { laenge_m: 10, breite_m: 9, keller: 'ja', vollgeschosse: 2, dach: 'flach', hausform: 'freistehend' });
ok(r.ok && r.vorschlag === 270 && /10 m × 9 m × 3 Ebenen/.test(r.rechenweg) && /DIN 277/.test(r.quelle), 'Außenmaße 10 × 9 m, Keller + 2 Vollgeschosse + Flachdach = 3 Ebenen (wie wgfzAbleitung) = 270 m²');

/* v6070a · Herkunft am Feld: vollständig (endet mit „über Claude übernommen“) und höchstens 160 Zeichen, für jeden Typ */
{
  const hk = [];
  for (const haus of ['1', '2', '3']) for (const gs of ['0', '1', '2', '3']) for (const dach of ['1', '2', '3']) {
    const x = await vor(objekt({ objart: 'EFH', wfl: '233,5', nhk_haus: haus, nhk_geschosse: gs, nhk_dach: dach }), 'bgf');
    hk.push(x.naechster_aufruf.arguments.herkunft.bgf);
  }
  for (const st of [3, 4, 5]) { const x = await vor(objekt({ objart: 'MFH', wfl: '1.420,5', einheiten: '30', standardstufe: String(st) }), 'bgf'); hk.push(x.naechster_aufruf.arguments.herkunft.bgf); }
  let x = await vor(objekt({ objart: 'EFH', nhk_haus: '1', nhk_geschosse: '1', nhk_dach: '1' }), 'bgf', { laenge_m: '12,75', breite_m: '10,25' }); hk.push(x.naechster_aufruf.arguments.herkunft.bgf);
  x = await vor(objekt({ objart: 'EFH' }), 'garagen_bgf_qm', { garagen: 12, laenge_m: '6,25', breite_m: '3,15' }); hk.push(x.naechster_aufruf.arguments.herkunft.garagen_bgf_qm);
  x = await vor(objekt({ objart: 'EFH' }), 'garagen_bgf_qm', { garagen_masse: Array.from({ length: 20 }, () => ({ laenge_m: '6,25', breite_m: '3,15' })).map((g, i) => i % 2 ? g : { laenge_m: '5,5', breite_m: '2,9' }) });
  hk.push(x.naechster_aufruf.arguments.herkunft.garagen_bgf_qm);
  const schlecht = hk.filter((t) => !(typeof t === 'string' && t.length <= 160 && /über Claude übernommen$/.test(t) && /m² BGF/.test(t)));
  ok(hk.length === 42 && !schlecht.length, 'Herkunft vollständig und höchstens 160 Zeichen (' + hk.length + ' Fälle, längste ' + Math.max(...hk.map((t) => String(t).length)) + ')'
    + (schlecht.length ? ': ' + schlecht[0] : ''));
  const k = (await vor(objekt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' }), 'bgf'));
  ok(k.naechster_aufruf.arguments.herkunft.bgf === 'Vorschlag DealPilot-Ableitung: 140 m² Wohnfläche × 2,3 (Typ 1.01) = 322 m² BGF, SW-RL Anl. 1, über Claude übernommen'
    && /freistehend/.test(k.rechenweg), 'Kurzform der Herkunft wie bgf-1, der volle Rechenweg bleibt in der Antwort');
}

/* ── C · Garagen ── */
console.log('C  Garagen: nur aus Maßen');
const satz = /Ohne Bruttogrundflaeche der Garage wird NICHT geschaetzt/.test(lf(QUELLE));
ok(satz, 'Beleg im Kern: nhk2010.js schätzt die Garage ohne BGF nicht (sonst diesen Abschnitt neu bewerten)');
id = objekt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' });
r = await vor(id, 'garagen_bgf_qm', { garagen: 3 });
ok(r.ok === false && r.kein_wert === true && r.vorschlag === undefined && r.anzahl_genannt === 3 && r.rueckfrage.some((x) => /lang und wie breit/.test(x))
  && r.naechster_vorschlag && r.naechster_vorschlag.arguments.angaben.garagen === 3, '„das sind drei Garagen“: kein Wert, Rückfrage nach Länge × Breite je Garage');
r = await vor(id, 'garagen_bgf_qm', { garagen: 3, laenge_m: 6, breite_m: '3' });
ok(r.ok && r.vorschlag === 54 && /^3 × 6 m × 3 m = 54 m² BGF$/.test(r.rechenweg) && r.naechster_aufruf.arguments.felder.garagen_bgf_qm === '54'
  && r.naechster_aufruf.arguments.felder.garagen === '3' && /NHK 2010 Gebäudeart 14\.1/.test(r.quelle), 'drei Garagen 6 × 3 m: 54 m², Anzahl geht mit, Quelle DIN 277 und NHK 14.1');
r = await vor(id, 'garagen_bgf_qm', { garagen_masse: [{ laenge_m: 6, breite_m: 3 }, { laenge_m: '5,5', breite_m: '2,9' }] });
ok(r.ok && r.vorschlag === 33.95 && r.naechster_aufruf.arguments.felder.garagen_bgf_qm === '33,95', 'verschiedene Maße: 18 + 15,95 = 33,95 m² (Feldwert mit Komma)');
r = await vor(id, 'garagen_bgf_qm', { garagen: 3, laenge_m: 6, breite_m: 0.5 });
ok(r.ok === false && r.kein_wert, 'unplausible Maße (0,5 m breit): kein Wert');
const quelltext = fs.readFileSync(B('services/mcp/vorschlaege.js'), 'utf8');
let geschaetzt = 0;
for (const g of [1, 2, 3, 4, 5, '3']) { const x = await vor(objekt({ objart: 'EFH', garagen: String(g) }), 'garagen_bgf_qm', { garagen: g }); if (x.vorschlag !== undefined || x.ok) geschaetzt++; }
ok(geschaetzt === 0, 'aus der Anzahl allein (1 bis 5 Garagen, am Objekt und genannt) nie ein Wert');

/* ── D · Kein Wert ohne Ableitung ── */
console.log('D  Kein Wert ohne belegte Ableitung');
r = await vor(objekt({ objart: 'ETW', wfl: '68' }), 'bgf');
ok(r.ok === false && r.kein_wert && r.grund === 'etw_ohne_naeherung' && r.vorschlag === undefined, 'ETW: kein BGF-Vorschlag aus der Wohnfläche (wie CrossCheckService), Rückfrage nach Unterlagen');
r = await vor(objekt({ objart: 'EFH', wfl: '140' }), 'bgf');
ok(r.ok === false && r.kein_wert && ['hausform', 'keller', 'vollgeschosse', 'dach'].every((k) => r.fehlende_angaben.includes(k)) && r.rueckfrage.length === 4,
  'EFH ohne Gebäudeart: kein Pauschalfaktor, vier gezielte Rückfragen');
r = await vor(objekt({ objart: 'DHH', wfl: '120' }), 'bgf');
ok(r.ok === false && !r.fehlende_angaben.includes('hausform') && r.fehlende_angaben.includes('dach'), 'DHH: Hausform 2 wie der Mapper, gefragt werden nur Geschosse und Dach');
r = await vor(objekt({ objart: 'EFH' }), 'bgf', { hausform: 'frei', keller: false, vollgeschosse: 3, dach: 'flach' });
ok(r.ok === false && r.grund === 'mehr_als_zwei_vollgeschosse', 'drei Vollgeschosse: kein NHK-Haustyp, kein Wert');
r = await vor(objekt({ objart: 'MFH', wfl: '420', einheiten: '6', standardstufe: '2' }), 'bgf');
ok(r.ok === false && r.grund === 'standardstufe_ausserhalb', 'MFH Stufe 2: kein belegter Faktor, kein Wert');
r = await vor(objekt({ objart: 'MFH', wfl: '420' }), 'bgf');
ok(r.ok === false && r.fehlende_angaben.includes('einheiten') && r.fehlende_angaben.includes('standardstufe'), 'MFH ohne Wohnungszahl und Stufe: Rückfrage');
r = await vor(objekt({ objart: 'BUERO', wfl: '300' }), 'bgf');
ok(r.ok === false && r.grund === 'objektart', 'Büro: kein Vorschlag aus der Wohnfläche');
r = await vor(objekt({ objart: 'EFH', gsfl: '600' }), 'wgfz_objekt');
ok(r.ok === false && r.grund === 'leitet_der_bericht_ab' && r.vorschlag === undefined, 'WGFZ: keine zweite Rechnung, Verweis auf die Ableitung im Marktbericht');
r = await V.feld_vorschlag(ctx(), { id: objekt({ objart: 'EFH' }), feld: 'baujahr' });
ok(r.ok === false && r.kein_wert && r.vorschlag === undefined, 'Feld ohne Ableitung (baujahr): kein Wert');
const zg = { user_id: U1, zugang_id: null, zustand: {}, kanal: 'mcp' };
let a = await W.aufrufen(zg, 'feld_vorschlag', { id: objekt({ objart: 'EFH' }), feld: 'baujahr' }, 'https://x');
ok(a.fehler === true && a.ergebnis.ungueltige_argumente, 'über aufrufen: feld außerhalb der Liste ist ein Schema-Fehler');
r = await vor('00000000-0000-4000-8000-999999999999', 'bgf');
ok(r.ok === false && r.gefunden === false, 'fremdes oder unbekanntes Objekt: nicht gefunden');
const fremd = objekt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' }, 'u2');
r = await vor(fremd, 'bgf');
ok(r.ok === false && r.gefunden === false, 'Objekt eines anderen Kontos: nicht gefunden');
ok(POOL.log.filter((x) => /FROM objects/.test(x.sql)).every((x) => /user_id = \$2/.test(x.sql)), 'jede Objektabfrage filtert auf user_id');

/* ── E · felder_fehlend und Übernahme nur mit Token ── */
console.log('E  felder_fehlend und Übernahme über felder_aendern mit Einmal-Bestätigung');
let o = objekt({ objart: 'EFH', wfl: '140', baujahr: '1975', gsfl: '600', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1', garagen: '2' });
r = await V.felder_fehlend(ctx(), { id: o });
const bgfZ = r.wertermittlung.find((x) => x.feld === 'bgf'), garZ = r.wertermittlung.find((x) => x.feld === 'garagen_bgf_qm');
ok(r.ok && bgfZ && bgfZ.vorschlag === 'ja' && garZ && garZ.vorschlag === 'mit_angaben' && /Außenmaße je Garage/.test(garZ.hilfreiche_angabe)
  && r.vorschlag_moeglich.includes('bgf') && r.wertermittlung.some((x) => x.feld === 'wgfz_objekt' && x.vorschlag === 'im_bericht') && Array.isArray(r.objektdaten),
  'felder_fehlend EFH: bgf ja, Garage mit Maßen, WGFZ im Bericht, Objektdaten aus den Blöcken der Anlage');
r = await V.felder_fehlend(ctx(), { id: objekt({ objart: 'ETW', wfl: '68' }) });
ok(r.wertermittlung.some((x) => x.feld === 'mea') && r.wertermittlung.find((x) => x.feld === 'bgf').vorschlag === 'nein', 'felder_fehlend ETW: MEA fehlt, BGF ohne Vorschlag');
r = await V.felder_fehlend(ctx(), { id: objekt({ objart: 'MFH', wfl: '420' }) });
ok(r.wertermittlung.some((x) => x.feld === 'einheiten') && r.wertermittlung.find((x) => x.feld === 'bgf').vorschlag === 'mit_angaben', 'felder_fehlend MFH: Wohnungszahl fehlt, BGF mit Angaben');

const botFA = BOT.finde('felder_aendern'); const echtFn = botFA.fn; const aufrufe = [];
botFA.fn = async (c, x) => {
  aufrufe.push(Object.assign({ nurPruefen: !!c.nurPruefen }, x));
  if (c.nurPruefen) return { ok: false, nur_geprueft: true, objekt_id: x.id, setzen: x.felder, bereits_belegt: [] };
  if (!x.bestaetigt) return { ok: false, ohne_bestaetigt: true };
  Object.assign(DB[x.id].data, x.felder); schreib.push({ art: 'felder', id: x.id, felder: x.felder });
  return { ok: true, geaendert: x.felder };
};
BE._leeren(); schreib = [];
r = await vor(o, 'bgf');
const na = r.naechster_aufruf;
a = await W.aufrufen(zg, na.name, na.arguments, 'https://x');
ok(a.ergebnis.bestaetigung_noetig === true && a.ergebnis.nicht_ausgefuehrt && schreib.length === 0 && a.ergebnis.vorschau.ergebnis.neu_gesetzt[0].herkunft
  && a.ergebnis.naechster_aufruf.arguments.bestaetigung, 'naechster_aufruf: erster Aufruf von felder_aendern schreibt nicht, Rückfrage zeigt Feld, Wert und Herkunft');
const ja = a.ergebnis.naechster_aufruf;
let b = await W.aufrufen(zg, 'felder_aendern', Object.assign({}, na.arguments, { bestaetigt: true }), 'https://x');
ok(b.ergebnis.bestaetigung_noetig === true && schreib.length === 0, 'bestaetigt:true ohne Token: nicht ausgeführt');
const falsch = JSON.parse(JSON.stringify(ja.arguments)); falsch.herkunft.bgf = 'amtlich';
b = await W.aufrufen(zg, 'felder_aendern', falsch, 'https://x');
ok(b.ergebnis.bestaetigung_noetig === true && b.ergebnis.grund === 'argumente_geaendert' && schreib.length === 0, 'geänderte Herkunft mit dem Token: abgewiesen (Token verbraucht)');
r = await vor(o, 'bgf');
a = await W.aufrufen(zg, 'felder_aendern', r.naechster_aufruf.arguments, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
const hk = JSON.parse(DB[o].data._dp_herkunft || '{}');
ok(b.ergebnis.ok === true && DB[o].data.bgf === '322' && /DealPilot-Ableitung/.test(hk.bgf) && b.ergebnis.herkunft_gespeichert === true
  && schreib.filter((x) => x.art === 'felder').length === 1 && schreib.filter((x) => x.art === 'herkunft').length === 1,
  'mit Token: bgf = 322 gespeichert, Herkunft in _dp_herkunft');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
ok(b.ergebnis.bestaetigung_noetig === true && schreib.filter((x) => x.art === 'felder').length === 1, 'derselbe Token ein zweites Mal: nicht ausgeführt');
DB[o].data._dp_herkunft = JSON.stringify({ wfl: 'Exposé S. 2' });
r = await vor(o, 'garagen_bgf_qm', { laenge_m: 6, breite_m: 3 });
a = await W.aufrufen(zg, 'felder_aendern', r.naechster_aufruf.arguments, 'https://x');
b = await W.aufrufen(zg, 'felder_aendern', a.ergebnis.naechster_aufruf.arguments, 'https://x');
const hk2 = JSON.parse(DB[o].data._dp_herkunft);
ok(b.ergebnis.ok === true && DB[o].data.garagen_bgf_qm === '36' && hk2.wfl === 'Exposé S. 2' && /2 × 6 m × 3 m/.test(hk2.garagen_bgf_qm),
  'Garagen (2 am Objekt) 6 × 3 m: 36 m², vorhandene Herkunft anderer Felder bleibt');
const WE = require(B('services/mcp/weitere.js'));
ok(WE.herkunftAus({ bgf: 'x', _intern: 'y', wfl: 'z' }, { bgf: '1' }) && Object.keys(WE.herkunftAus({ bgf: 'x', _intern: 'y', wfl: 'z' }, { bgf: '1' })).join() === 'bgf',
  'Herkunft nur für gesetzte Felder, nie für interne');
botFA.fn = echtFn;

/* Werkzeugliste */
const liste = W.liste();
const fv = liste.find((x) => x.name === 'feld_vorschlag'), ff = liste.find((x) => x.name === 'felder_fehlend'), fa = liste.find((x) => x.name === 'felder_aendern');
ok(fv && ff && fv.annotations.readOnlyHint === true && ff.annotations.readOnlyHint === true && !fv.inputSchema.properties.bestaetigt,
  'feld_vorschlag und felder_fehlend in tools/list, nur lesend, ohne bestaetigt');
ok(/Wann nehmen/.test(fv.description) && /Wann nicht/.test(fv.description) && /Nie selbst schätzen/.test(fv.description), 'feld_vorschlag: Wann nehmen, Wann nicht, nie selbst schätzen');
ok(fa && fa.inputSchema.properties.herkunft && fa.inputSchema.properties.herkunft.description, 'felder_aendern nimmt herkunft an');
const rpcSrc = fs.readFileSync(B('services/mcpRpc.js'), 'utf8');
ok(/\(14\) Fehlen Felder[^']*felder_fehlend[^']*feld_vorschlag/.test(rpcSrc) && /nie selbst sch/.test(rpcSrc), 'Serveranleitung Regel (14): erst felder_fehlend, dann feld_vorschlag, nie selbst schätzen');
const literale = (quelltext.replace(/\/\*[\s\S]*?\*\//g, '').match(/'(?:[^'\\\n]|\\.)*'/g) || []).filter((x) => /[–;]/.test(x));
ok(!literale.length, 'Kundentext ohne Gedankenstrich und Semikolon' + (literale.length ? ': ' + literale.slice(0, 3).join(' | ') : ''));

/* Gegenprobe: ein Vorschlag mit Pauschalfaktor ohne Gebäudeart würde ROT */
const ohne = KERN.bgf({ wohnflaeche_qm: 140, objektart: 'EFH' });
r = await vor(objekt({ objart: 'EFH', wfl: '140' }), 'bgf');
ok(ohne.wert === 217 && r.vorschlag !== ohne.wert && r.kein_wert, 'Gegenprobe: der Kern hätte ohne Gebäudeart 217 m² (Pauschale 1,55), das Werkzeug gibt ihn NICHT aus');

/* ── F · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((x) => x.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    console.log('F  Staging, echte Datenbank (Testkonto wird abgeräumt)');
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-vorschlaege-pruefen.live.cjs'), 'utf8');
    const rr = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(rr.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(rr.stderr || rr.stdout).trim().slice(0, 400));
    for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
    if (!/^ENDE/m.test(String(rr.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(rr.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
