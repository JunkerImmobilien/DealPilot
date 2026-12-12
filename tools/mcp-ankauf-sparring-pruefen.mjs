#!/usr/bin/env node
/* ════════════════════════════════════════════════════════════════════════════
 * mcp-ankauf-sparring-pruefen.mjs — v7620
 *
 * MIETSTEIGERUNG UND SPARRING FÜR DEN ANKAUF ÜBER DEN CONNECTOR
 *
 * Marcel 12.12.2026: „der mcp muss auch mietsteigerungen können. auch beim ankauf vorschläge machen wenn was fehlt. ein sparring
 * partner für den ankauf.“ Neu: services/mcp/mietsteigerung.js (mietsteigerung_lesen, mietvertrag_staffel_setzen) und
 * services/mcp/ankaufSparring.js (ankauf_sparring).
 *
 *   A  Liste: alle drei in mcpWerkzeuge.liste() (tools/list), Stufe, Wann nehmen / Wann nicht, kein „–“ und „;“, Vorschau-Eintrag
 *   B  Felder gegen die ECHTEN Frontend-Dateien: mietstg/me_modus/me_anz/me_int/me_pct (calc.js, mietentwicklung.js), Staffel- und
 *      Indexschlüssel (mfh-einheiten.js MV_FELDER, index.html Objektfelder), Werte prozent/betrag, staffel/index, Haken wie staffelHaken
 *   C  mietsteigerung_lesen am ECHTEN Kern (objektRechnung über flowBerechnung, DB-Attrappe): Vorgabe 1,5 im Score, neu_pct 2 hebt
 *      die Teilnote Potenzial, Jahr 1 (Cashflow, Rendite) gleich, Score-Unterschied = direkter Kern, naechster_schritt felder_aendern
 *      mietstg, Modus Treppe mit Hinweis, Staffelwohnungen gelistet, neu_pct außerhalb abgewiesen, fremdes Objekt nicht gefunden
 *   D  mietvertrag_staffel_setzen über mcpWerkzeuge.aufrufen (Einmal-Token): erster Aufruf schreibt nichts, mit naechster_aufruf
 *      genau die Felder der einen Wohnung (Rest Byte für Byte gleich), Haken gesetzt, Token einmal, geänderte Argumente nicht,
 *      Versionsprüfung, ETW in Objektfeldern, Gegenproben (ohne Wohnung beim MFH, Staffel ohne Datum, Index mit fester Erhöhung)
 *   E  ankauf_sparring am ECHTEN Kern: fehlende Bewirtschaftung blockiert und steht oben, gemessene Wirkung je Hebel = eigene
 *      Nachrechnung mit genau einem Prüfschritt, Sortierung, Amt aus der Ernte bzw. nur Zuständigkeitsregel, Bankliste wie
 *      dp-dokumente.js, Sparringsfragen nur mit Zahlen der Rechnung, kein Kontingent, Bestand abgewiesen, Kundentext sauber
 *   F  Gegenproben: ein Kern, der die Eingabe nicht sieht, ergibt Wirkung 0 (die Prüfung würde ROT), Gedankenstrich wird erkannt,
 *      Platzhalterwerte in uebernehmen, eine vertauschte Sortierung wird erkannt
 * Ohne DB, ohne Netz. RC=0 sauber, RC=1 rot.
 * ════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t, info) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t + (!b && info != null ? ' :: ' + String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 300) : '')); return b; }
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
const BE = require(B('services/mcp/bestaetigung.js'));
const MS = require(B('services/mcp/mietsteigerung.js'));
const AS = require(B('services/mcp/ankaufSparring.js'));

const U1 = 'u1', U2 = 'u2', DB = {};
let nr = 0, schreib = [];
function objekt(data, user) { const id = '00000000-0000-4000-8000-' + String(++nr).padStart(12, '0'); DB[id] = { user: user || U1, data: JSON.parse(JSON.stringify(data)), version: 1 }; return id; }
POOL._q = async (sql, p) => {
  if (/^SELECT id, seq_no, (version, )?data FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && o.user === p[1] ? { rows: [{ id: p[0], seq_no: 7, version: o.version, data: JSON.parse(JSON.stringify(o.data)) }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^UPDATE objects SET data = \$3::jsonb, updated_at = now\(\), version = version \+ 1 WHERE id = \$1 AND user_id = \$2 AND version = \$4/.test(sql)) {
    const o = DB[p[0]]; if (!o || o.user !== p[1] || o.version !== p[3]) return { rows: [], rowCount: 0 };
    o.data = JSON.parse(p[2]); o.version++; schreib.push({ id: p[0], data: p[2] }); return { rows: [{ version: o.version }], rowCount: 1 };
  }
  if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql) && /objects/.test(sql)) { schreib.push({ art: 'sonst', sql }); return { rows: [], rowCount: 0 }; }
  return { rows: [], rowCount: 0 };
};
const ctx = (u) => ({ userId: u || U1, merkeObjekt() {}, basis: 'https://staging.test' });
const zg = { user_id: U1, zugang_id: 77, zustand: {}, kanal: 'mcp' };
const STRICH = /[–—;]/;
const QUELLEN = /immobilienscout|immoscout|immowelt|kleinanzeigen|pricehubble|sprengnetter|boris|destatis|zensus/i;
function texte(x, aus) { aus = aus || []; if (typeof x === 'string') aus.push(x); else if (Array.isArray(x)) x.forEach((y) => texte(y, aus)); else if (x && typeof x === 'object') Object.keys(x).forEach((k) => { if (k !== 'link') texte(x[k], aus); }); return aus; }

/* Testobjekte (erfundene Werte) */
const ETW = { objart: 'ETW', str: 'Musterweg', hnr: '1', plz: '32052', ort: 'Herford', baujahr: '1972', wfl: '70', kp: '180000', nkm: '650',
  d1z: '3,8', d1t: '2', d1: '170000', ek: '30000', hg_ul: '1800', hg_nul: '900', mietstg: '1,5', gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', makler_p: '3,57' };
const MFH = { objart: 'MFH', str: 'Beispielstr.', hnr: '5', plz: '32052', ort: 'Herford', baujahr: '1965', wfl: '240', kp: '420000', nkm: '2100',
  d1z: '3,8', d1t: '2', d1: '400000', ek: '60000', grundsteuer: '600', nul_sonst: '3000', gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', makler_p: '3,57',
  _mfh: { einheiten: [
    { nr: '1', wfl: '60', ist: '520', status: 'vermietet', mv_art: 'unbefristet' },
    { nr: '2', wfl: '60', ist: '540', status: 'vermietet' },
    { nr: '3', wfl: '60', ist: '510', status: 'vermietet', mv_art: 'staffel', mv_naechste_anpassung: '2027-04-01', mv_erhoehung_art: 'prozent', mv_erhoehung_wert: '3', mv_rhythmus_jahre: '2', mv_in_mietentwicklung: true },
    { nr: '4', wfl: '60', ist: '530', status: 'vermietet' }] } };

/* ── A · Liste ── */
console.log('A  Werkzeugliste');
const liste = W.liste();
for (const name of ['mietsteigerung_lesen', 'mietvertrag_staffel_setzen', 'ankauf_sparring']) {
  const t = liste.find((x) => x.name === name);
  ok(!!t && /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description) && t.description.length >= 120, name + ' in tools/list mit Wann nehmen / Wann nicht');
  ok(!!t && !STRICH.test(t.description) && !QUELLEN.test(t.description), name + ': Beschreibung ohne „–“, „;“ und Datenquellen');
  ok(!!t && Object.values(t.inputSchema.properties).every((p) => p.description), name + ': jeder Parameter beschrieben');
}
ok(W.finde('mietsteigerung_lesen').stufe === 'lesen' && W.finde('ankauf_sparring').stufe === 'lesen' && W.finde('mietvertrag_staffel_setzen').stufe === 'schreiben', 'Stufen: zwei lesend, staffel_setzen schreibend');
ok(typeof BE.VORSCHAU.mietvertrag_staffel_setzen === 'function', 'mietvertrag_staffel_setzen hat einen Vorschau-Eintrag (bestaetigung.VORSCHAU)');
ok(liste.find((x) => x.name === 'mietvertrag_staffel_setzen').inputSchema.properties.bestaetigung, 'Schema von mietvertrag_staffel_setzen trägt bestaetigung (Einmal-Token)');
ok(/mietsteigerung/.test(lies('backend/src/services/mcpWerkzeuge.js')) && /ankaufSparring/.test(lies('backend/src/services/mcpWerkzeuge.js')), 'Registrierung in mcpWerkzeuge.js');

/* ── B · Felder gegen die Frontend-Dateien ── */
console.log('B  Felder gegen die App');
const calc = lies('frontend/js/calc.js'), me = lies('frontend/js/mietentwicklung.js'), mfhJs = lies('frontend/js/mfh-einheiten.js'), idx = lies('frontend/index.html');
ok(/v\('mietstg'\)\/100/.test(calc) && /_v\('mietstg'\)/.test(me), 'calc.js und mietentwicklung.js lesen mietstg als Prozent');
ok(/getElementById\('me_modus'\)/.test(me) && /_v\('me_anz', 0\)/.test(me) && /_v\('me_int', 1\)/.test(me) && /_v\('me_pct', 0\)/.test(me), 'Modus me_modus und Treppe me_anz/me_int/me_pct wie mietentwicklung.js');
ok(/if \(mode === 'prog'\)[^]{0,120}Math\.pow\(1 \+ mstg, y\)/.test(me), 'Modus prog: (1 + mietstg)^y, Treppe und Wohnungen ohne mietstg (Gemessen)');
const mv = (/var MV_FELDER = \[([^\]]+)\]/.exec(mfhJs) || [])[1] || '';
const staffelFelder = ['mv_art', 'mv_naechste_anpassung', 'mv_erhoehung_art', 'mv_erhoehung_wert', 'mv_rhythmus_jahre', 'mv_stufen_offen', 'mv_index_basis', 'mv_letzte_erhoehung', 'mv_in_mietentwicklung'];
ok(staffelFelder.every((f) => mv.indexOf("'" + f + "'") >= 0), 'alle geschriebenen Wohnungsfelder stehen in MV_FELDER (mfh-einheiten.js)', staffelFelder.filter((f) => mv.indexOf("'" + f + "'") < 0));
ok(['mv_art', 'mv_naechste_anpassung', 'mv_erhoehung_art', 'mv_erhoehung_wert', 'mv_rhythmus_jahre', 'mv_stufen_offen', 'mv_index_basis'].every((f) => idx.indexOf('id="' + f + '"') >= 0), 'Objektfelder stehen in index.html');
ok(/\['prozent', 'Prozent'\], \['betrag', 'Euro je Monat'\]/.test(mfhJs) && /e\.mv_erhoehung_art === 'betrag'/.test(me), 'Erhöhung als prozent oder betrag wie die App');
ok(/\['staffel', 'Staffelmiete/.test(mfhJs) && /\['index', 'Indexmiete/.test(mfhJs), 'Vertragsarten staffel und index wie MIETVERTRAG_ARTEN');
ok(/function staffelHaken[^]*e\.mv_in_mietentwicklung == null \|\| e\.mv_in_mietentwicklung === ''\) e\.mv_in_mietentwicklung = true/.test(mfhJs), 'Haken wie staffelHaken: nur wenn nie angefasst');
ok(/mietstg \|\| 1\.5|K\.mstg \|\| 1\.5/.test(lies('backend/src/generated/rechenkerne/dealscore.js')) && /dez\(d\.mietstg\) != null \? dez\(d\.mietstg\) : 1\.5/.test(lies('backend/src/services/objektRechnung.js')) && MS.VORGABE_PCT === 1.5, 'Vorgabe 1,5 % im Score wie objektRechnung und dealscore.js');

/* ── C · mietsteigerung_lesen am echten Kern ── */
console.log('C  mietsteigerung_lesen');
const R = require(B('services/objektRechnung.js'));
const idE = objekt(ETW), idM = objekt(Object.assign({}, MFH, { me_modus: 'detail', me_anz: '3', me_int: '2', me_pct: '6' })), idFremd = objekt(ETW, U2);
const c1 = await MS.mietsteigerung_lesen(ctx(), { id: idE, neu_pct: 2 });
ok(c1.ok && c1.annahme.mietsteigerung_pct === 1.5 && c1.annahme.modus === 'prog', 'liest mietstg 1,5 und Modus gleichmäßig', c1);
ok(c1.wirkung && c1.wirkung.vorher.score != null && c1.wirkung.nachher.score != null, 'Score vorher und nachher gerechnet', c1.wirkung);
ok(c1.wirkung.nachher.teilnote_potenzial - c1.wirkung.vorher.teilnote_potenzial === 10, 'neu 2 % hebt die Teilnote Potenzial um 10 (Kern: über 1,5 % +10)', c1.wirkung);
ok(c1.wirkung.jahr_1_unveraendert === true && c1.wirkung.vorher.cashflow_vor_steuer_monat === c1.wirkung.nachher.cashflow_vor_steuer_monat, 'Cashflow und Rendite des ersten Jahres gleich, ehrlich so gesagt');
/* Gegenrechnung direkt am Kern */
const kernScore = (d) => { const x = R.rechnen(d, { erg: { vorhanden: d, vom_nutzer: {}, vorschlag: {}, fehlt: [] }, gespeichert: { dealscore: null } }); return x.S ? x.S.score : null; };
const dk = kernScore(Object.assign({}, ETW, { mietstg: '2' })) - kernScore(ETW);
ok(dk > 0 && Math.abs(c1.wirkung.score_delta - Math.round(dk * 10) / 10) < 0.11, 'Score-Unterschied = direkter Kern (' + c1.wirkung.score_delta + ' gegen ' + dk.toFixed(2) + ')');
ok(c1.naechster_schritt && c1.naechster_schritt.name === 'felder_aendern' && c1.naechster_schritt.arguments.felder.mietstg === '2' && c1.naechster_schritt.arguments.id === idE, 'naechster_schritt felder_aendern { mietstg: "2" }');
ok(schreib.length === 0, 'mietsteigerung_lesen schreibt nichts');
const c2 = await MS.mietsteigerung_lesen(ctx(), { id: idE, neu_pct: 3 });
ok(c2.wirkung.score_delta === c1.wirkung.score_delta, '3 % statt 2 %: kein weiterer Score-Sprung (Kern kennt nur über 1,5 %), Text sagt das', c2.wirkung);
ok(/nur, ob sie über 1,5 %/.test(c2.wirkung.erklaerung), 'Erklärung nennt die Stufe des Kerns');
const c3 = await MS.mietsteigerung_lesen(ctx(), { id: idM });
ok(c3.ok && c3.annahme.modus === 'detail' && c3.annahme.treppe.erhoehungen === 3 && /wirkt in diesem Modus nicht/.test(c3.annahme.modus_text), 'Treppe: Anzahl, Intervall und Hinweis, dass mietstg dort nicht wirkt');
ok(c3.annahme.mietsteigerung_pct == null && c3.annahme.im_score_gerechnet_mit_pct === 1.5 && /keine Mietsteigerung/.test(c3.annahme.hinweis), 'ohne mietstg: Score mit 1,5 %, Projektion 0 %, gesagt');
ok(c3.wohnungen_staffel_index && c3.wohnungen_staffel_index.length === 1 && c3.wohnungen_staffel_index[0].wohnung === '3' && c3.wohnungen_staffel_index[0].staffel.erhoehung === 3, 'Staffelwohnung 3 gelistet (3 % alle 2 Jahre)');
ok(/Modus „aus den Wohnungen“/.test(c3.staffel_index_in_projektion), 'sagt, wann die Staffel in die Projektion geht');
ok(!c3.naechster_schritt, 'ohne neu_pct kein naechster_schritt');
const c4 = await MS.mietsteigerung_lesen(ctx(), { id: idE, neu_pct: 25 });
ok(c4.ok === false && /zwischen -5 und 10/.test(c4.hinweis), 'neu_pct 25 abgewiesen, nichts gerechnet');
const c5 = await MS.mietsteigerung_lesen(ctx(), { id: idFremd });
ok(c5.ok === false && c5.gefunden === false, 'fremdes Objekt: nicht gefunden');
ok(texte([c1, c3]).every((t) => !STRICH.test(t) && !QUELLEN.test(t)), 'Kundentext ohne „–“, „;“ und Datenquellen', texte([c1, c3]).filter((t) => STRICH.test(t) || QUELLEN.test(t)));

/* ── D · mietvertrag_staffel_setzen über das Tor ── */
console.log('D  mietvertrag_staffel_setzen');
const idM2 = objekt(MFH);
const vorD = JSON.stringify(DB[idM2].data);
const argsD = { id: idM2, einheit: '2', art: 'staffel', naechste_anpassung: '01.03.2027', erhoehung_als: 'prozent', erhoehung_wert: 2.5, abstand_jahre: 1, offene_stufen: 4 };
const d1 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', argsD, 'https://x')).ergebnis;
ok(d1.bestaetigung_noetig === true && d1.naechster_aufruf && d1.naechster_aufruf.arguments.bestaetigung && /Wohnung 2/.test(d1.frage), 'erster Aufruf: Rückfrage mit Wohnung 2 und naechster_aufruf', d1);
ok(JSON.stringify(DB[idM2].data) === vorD && schreib.length === 0, 'erster Aufruf schreibt nichts');
const av = d1.vorschau && d1.vorschau.ergebnis && d1.vorschau.ergebnis.vorschau;
ok(av && av.aenderung.some((x) => x.feld === 'mv_art' && x.alt === null && x.neu === 'staffel') && av.aenderung.some((x) => x.feld === 'mv_in_mietentwicklung' && x.neu === true), 'Vorschau alt und neu, Haken neu gesetzt', av);
const d1b = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', Object.assign({}, argsD, { bestaetigt: true }), 'https://x')).ergebnis;
ok(d1b.bestaetigung_noetig === true && schreib.length === 0, 'bestaetigt ohne Token: nichts geschrieben');
const d1c = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', Object.assign({}, argsD, { erhoehung_wert: 5, bestaetigt: true, bestaetigung: d1.naechster_aufruf.arguments.bestaetigung }), 'https://x')).ergebnis;
ok(d1c.ok !== true && schreib.length === 0, 'Token mit geänderten Argumenten (5 % statt 2,5 %): nichts geschrieben');
const d1n = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', argsD, 'https://x')).ergebnis;
const d2 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', d1n.naechster_aufruf.arguments, 'https://x')).ergebnis;
ok(d2.ok === true && schreib.length === 1, 'mit naechster_aufruf gespeichert', d2);
const nachD = DB[idM2].data, w2 = nachD._mfh.einheiten[1];
ok(w2.mv_art === 'staffel' && w2.mv_naechste_anpassung === '2027-03-01' && w2.mv_erhoehung_art === 'prozent' && w2.mv_erhoehung_wert === '2,5' && w2.mv_rhythmus_jahre === '1' && w2.mv_stufen_offen === '4' && w2.mv_in_mietentwicklung === true,
  'Wohnung 2: Felder wie die App (Datum ISO, Zahl mit Komma)', w2);
const ohne = (x) => { const y = JSON.parse(JSON.stringify(x)); y._mfh.einheiten[1] = null; return JSON.stringify(y); };
ok(ohne(nachD) === ohne(JSON.parse(vorD)), 'Rest des Objekts (andere Wohnungen, Objektfelder) Byte für Byte gleich');
const d3 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', d1n.naechster_aufruf.arguments, 'https://x')).ergebnis;
ok(d3.ok !== true && schreib.length === 1, 'Token gilt einmal');
/* Versionsprüfung: Objekt nach der Rückfrage geändert */
const r4 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idM2, einheit: '4', art: 'index', vpi_letzte_anpassung: 118 }, 'https://x')).ergebnis;
DB[idM2].version++;
const r4b = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', r4.naechster_aufruf.arguments, 'https://x')).ergebnis;
ok(r4b.ok !== true && schreib.length === 1 && !DB[idM2].data._mfh.einheiten[3].mv_art, 'Objekt nach der Rückfrage geändert: nichts gespeichert', r4b);
/* ETW: Objektfelder */
const idE2 = objekt(ETW);
const e1 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idE2, art: 'index', vpi_letzte_anpassung: '118,4', naechste_anpassung: '01.01.2027' }, 'https://x')).ergebnis;
const e2 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', e1.naechster_aufruf.arguments, 'https://x')).ergebnis;
ok(e2.ok === true && DB[idE2].data.mv_art === 'index' && DB[idE2].data.mv_index_basis === '118,4' && DB[idE2].data.mv_naechste_anpassung === '2027-01-01' && DB[idE2].data.mv_in_mietentwicklung === undefined, 'ETW: Indexmiete in den Objektfeldern, kein Wohnungshaken', DB[idE2].data);
/* Gegenproben */
const g1 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idM2, art: 'staffel', naechste_anpassung: '01.03.2027', erhoehung_als: 'prozent', erhoehung_wert: 3 }, 'https://x')).ergebnis;
ok(!g1.naechster_aufruf && /mehrere Wohnungen/.test(g1.hinweis) && Array.isArray(g1.wohnungen), 'MFH ohne einheit: Rückfrage nach der Wohnung, kein Token');
const g2 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idE2, art: 'staffel', erhoehung_als: 'prozent', erhoehung_wert: 3 }, 'https://x')).ergebnis;
ok(!g2.naechster_aufruf && g2.fehlt && g2.fehlt.some((x) => /nächsten Staffel/.test(x)), 'Staffel ohne Datum: abgewiesen, nichts geschätzt');
const g3 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idE2, art: 'index', erhoehung_wert: 3, erhoehung_als: 'prozent' }, 'https://x')).ergebnis;
ok(!g3.naechster_aufruf && g3.fehlt && g3.fehlt.some((x) => /keine feste Erhöhung/.test(x)), 'Index mit fester Erhöhung: abgewiesen');
const g4 = (await W.aufrufen(zg, 'mietvertrag_staffel_setzen', { id: idE2, art: 'staffel', naechste_anpassung: '01.03.2027', erhoehung_als: 'prozent', erhoehung_wert: 30 }, 'https://x')).ergebnis;
ok(!g4.naechster_aufruf && g4.fehlt && g4.fehlt.some((x) => /höchstens 20 Prozent/.test(x)), 'Staffel 30 % je Stufe: abgewiesen');
const g5 = (await W.aufrufen(Object.assign({}, zg, { user_id: U2 }), 'mietvertrag_staffel_setzen', { id: idE2, art: 'index' }, 'https://x')).ergebnis;
ok(!g5.naechster_aufruf && g5.gefunden === false, 'fremdes Konto: nicht gefunden, kein Token');
ok(schreib.filter((x) => x.art === 'sonst').length === 0, 'kein anderer Schreibweg');

/* ── E · ankauf_sparring am echten Kern ── */
console.log('E  ankauf_sparring');
const logAb = POOL.log.length;
const AEMTER = [{ art: 'baulasten', behoerde: 'Bauordnungsamt Musterkreis', kanal: 'email', gebuehr: '25 €' }];
let aemterRuf = 0;
AS._setzeDeps({ aemter: async () => { aemterRuf++; return AEMTER; } });
const ohneBwk = Object.assign({}, MFH); delete ohneBwk.grundsteuer; delete ohneBwk.nul_sonst; delete ohneBwk._mfh;
const idS1 = objekt(ohneBwk);
const s1 = await AS.ankauf_sparring(ctx(), { id: idS1 });
ok(s1.ok && s1.luecken[0].id === 'bewirtschaftung' && s1.luecken[0].wirkung.art === 'blockiert' && s1.stand.score == null, 'ohne Bewirtschaftung: blockiert den Score, steht oben', s1.luecken && s1.luecken.map((l) => l.id));
ok(s1.sparring.risiken.some((x) => /noch keinen Deal-Score/.test(x)), 'Sparring sagt, dass ohne sie keine Entscheidung steht');
const idS2 = objekt(Object.assign({}, MFH, { _mfh: { einheiten: MFH._mfh.einheiten.map((e) => Object.assign({}, e, { mv_art: '' })) } }));
aemterRuf = 0;
const s2 = await AS.ankauf_sparring(ctx(), { id: idS2 });
const ids2 = s2.luecken.map((l) => l.id);
ok(s2.ok && s2.stand.score != null && ids2.indexOf('bewirtschaftung') < 0, 'mit Bewirtschaftung: Score gerechnet, keine Bewirtschaftungslücke', ids2);
ok(['miete', 'wert', 'sanierung', 'mietsteigerung'].every((x) => ids2.indexOf(x) >= 0), 'Lücken Miete (keine Verträge), Wert (5 % angenommen), Sanierung (Bj 1965), Mietsteigerung', ids2);
ok(['baulasten', 'grundbuch', 'energieausweis', 'brw', 'bgf'].every((x) => ids2.indexOf(x) >= 0), 'Risiken ohne Zahl: Baulasten, Grundbuch, Energieausweis, Bodenrichtwert, BGF', ids2);
/* eigene Nachrechnung je Hebel mit genau einem Prüfschritt */
const rech = (d) => MS._rechnenStandard(U1, d, { bestand: false });
const basis = await rech(DB[idS2].data);
for (const id of ['miete', 'sanierung', 'wert']) {
  const l = s2.luecken.find((x) => x.id === id), h = AS.HEBEL.find((x) => x.id === id);
  const nach = await rech(h.stoeren(DB[idS2].data, basis._R));
  const dcf = Math.round(nach.kennzahlen.cashflow_vor_steuer_monat - basis.kennzahlen.cashflow_vor_steuer_monat);
  ok(l.wirkung.art === 'gemessen' && l.wirkung.cashflow_monat === dcf && l.wirkung.test === h.test, id + ': gemessene Wirkung = eigene Nachrechnung (' + h.test + ', Cashflow ' + dcf + ' €/Monat)', l.wirkung);
}
ok(s2.luecken.find((l) => l.id === 'miete').wirkung.cashflow_monat < 0 && s2.luecken.find((l) => l.id === 'sanierung').wirkung.nettorendite < 0, 'Richtung: weniger Miete senkt den Cashflow, mehr Sanierung die Nettorendite (Darlehen fest, Kern)');
const rang = (l) => (l.wirkung.art === 'blockiert' ? 0 : l.wirkung.art === 'gemessen' ? 1 : 2);
const sortiert = (L) => L.every((l, i) => i === 0 || rang(L[i - 1]) < rang(l) || (rang(L[i - 1]) === rang(l) && (rang(l) !== 1
  || Math.abs(L[i - 1].wirkung.score || 0) > Math.abs(l.wirkung.score || 0) || (Math.abs(L[i - 1].wirkung.score || 0) === Math.abs(l.wirkung.score || 0) && Math.abs(L[i - 1].wirkung.cashflow_monat || 0) >= Math.abs(l.wirkung.cashflow_monat || 0)))));
ok(sortiert(s2.luecken) && s2.luecken.every((l, i) => l.rang === i + 1), 'Sortierung: blockiert, gemessen nach Score dann Cashflow, dann Risiken, rang fortlaufend');
const bl = s2.luecken.find((l) => l.id === 'baulasten');
ok(bl.amt && bl.amt.behoerde === 'Bauordnungsamt Musterkreis' && bl.amt.gebuehr === '25 €' && aemterRuf === 1, 'Baulasten: Amt aus der Ernte der Gemeinde mit Gebühr (ein Abruf)');
const gb = s2.luecken.find((l) => l.id === 'grundbuch');
ok(gb.amt && gb.amt.behoerde === null && /Grundbuchamt beim Amtsgericht/.test(gb.amt.zustaendig), 'Grundbuch ohne hinterlegtes Amt: nur die Zuständigkeitsregel, kein erfundener Name');
const bg = s2.luecken.find((l) => l.id === 'bgf');
ok(bg.vorschlag && bg.vorschlag.art === 'ableitung' && bg.vorschlag.naechster_vorschlag.name === 'feld_vorschlag' && bg.vorschlag.naechster_vorschlag.arguments.feld === 'bgf' && !bg.uebernehmen, 'BGF: Vorschlag über feld_vorschlag');
const wt = s2.luecken.find((l) => l.id === 'wert');
ok(wt.vorschlag && /erst marktbericht_preis, Preis nennen, Ja abwarten/.test(wt.vorschlag.text) && /wohnung_bewerten/.test(wt.vorschlag.text), 'Wert: Marktbericht nur nach Preisansage, kostenlos zuerst wohnung_bewerten');
const mi = s2.luecken.find((l) => l.id === 'miete');
ok(mi.uebernehmen && mi.uebernehmen.werkzeug === 'felder_aendern' && Array.isArray(mi.uebernehmen.felder) && !mi.uebernehmen.arguments, 'Übernehmen nur als Weg (felder_aendern, Felder), keine vorausgefüllten Werte');
const appBank = (/var ul = \[([^]*?)\]\.filter\(Boolean\)/.exec(lies('frontend/js/dp-dokumente.js')) || [])[1] || '';
const appListe = (appBank.match(/'[^']+'/g) || []).map((s) => s.slice(1, -1));
ok(appListe.length >= 10 && appListe.every((x) => s2.sparring.bank.will_sehen.indexOf(x) >= 0 || /Erbbau/.test(x)), 'Bankunterlagen wie die Bankfassung der App (dp-dokumente.js)', appListe.filter((x) => s2.sparring.bank.will_sehen.indexOf(x) < 0));
ok(s2.sparring.bank.kennzahlen.dscr === s2.stand.dscr && s2.sparring.bank.kennzahlen.cashflow_vor_steuer_monat === basis.kennzahlen.cashflow_vor_steuer_monat, 'Bank-Kennzahlen aus der Rechnung');
/* Zahlen in den Sparringsfragen stammen aus der Rechnung */
const zahlenIn = (t) => (t.match(/\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/g) || []);
const erlaubt = new Set();
const merk = (x) => { if (x == null || !Number.isFinite(Number(x))) return; const v = Number(x); [Math.round(v).toLocaleString('de-DE'), Math.abs(Math.round(v)).toLocaleString('de-DE'), v.toLocaleString('de-DE', { maximumFractionDigits: 2 }), v.toLocaleString('de-DE', { maximumFractionDigits: 1 }), String(v)].forEach((s) => erlaubt.add(s)); };
[s2.stand.kaufpreis, s2.stand.zielpreis, s2.stand.cashflow_vor_steuer_monat, s2.stand.dscr, basis.quickcheck.noetige_preissenkung_pct, basis.kennzahlen.ek_bedarf, 1.2, 20, 10, 10000, 0, 5, 1, 3]
  .concat(s2.luecken.filter((l) => l.wirkung.art === 'gemessen').map((l) => l.wirkung.cashflow_monat)).forEach(merk);
(((basis.quickcheck.kennzahlen_ampel || []).map((x) => x.wert + ' ' + x.skala).join(' ') + ' ' + String(basis.quickcheck.zielpreis_grund || '')).match(/\d+(?:,\d+)?/g) || []).forEach((z) => erlaubt.add(z));   /* Grund des Kerns (z. B. Zielrendite) */
const fremdeZahl = s2.sparring.verhandlung.concat(s2.sparring.risiken).flatMap((t) => zahlenIn(t).filter((z) => !erlaubt.has(z)));
ok(!fremdeZahl.length, 'Sparringsfragen nennen nur Zahlen der Rechnung', fremdeZahl);
ok(s2.sparring.verhandlung.length >= 1 && s2.sparring.vor_besichtigung.length >= 1, 'Verhandlung und Besichtigung mit Fragen gefüllt');
ok(!POOL.log.slice(logAb).some((x) => /kontingent|marktbericht|avm_valuations|\bINSERT\s|\bUPDATE\s/i.test(x.sql)), 'kein Kontingent, kein Marktbericht-Abruf, kein Schreiben');
ok(texte(s2).every((t) => !STRICH.test(t) && !QUELLEN.test(t)), 'Kundentext ohne „–“, „;“ und Datenquellen', texte(s2).filter((t) => STRICH.test(t) || QUELLEN.test(t)).slice(0, 3));
const idB = objekt(Object.assign({}, MFH, { _deal_won: true }));
const s3 = await AS.ankauf_sparring(ctx(), { id: idB });
ok(s3.ok === false && s3.bestand === true && /halten und optimieren/.test(s3.hinweis) && !s3.luecken, 'Bestand: kein Sparring für den Ankauf, Weg zu halten und optimieren');
const s4 = await AS.ankauf_sparring(ctx(), { id: idFremd });
ok(s4.ok === false && s4.gefunden === false, 'fremdes Objekt: nicht gefunden');
const s5 = await AS.ankauf_sparring(ctx(), { id: objekt({ objart: 'ETW', plz: '32052', ort: 'Herford' }) });
ok(s5.ok === false && /Kaufpreis und Kaltmiete/.test(s5.hinweis), 'ohne Kaufpreis und Miete: kein Sparring, Weg genannt');
const etwS = await AS.ankauf_sparring(ctx(), { id: objekt(Object.assign({}, ETW, { hg_ul: '', hg_nul: '', grundsteuer: '400' })) });
ok(etwS.ok && ['ruecklage', 'weg_protokolle'].every((x) => etwS.luecken.some((l) => l.id === x)) && etwS.sparring.bank.will_sehen.some((x) => /Teilungserklärung/.test(x)), 'ETW: Rücklage, Protokolle, Teilungserklärung für die Bank', etwS.luecken && etwS.luecken.map((l) => l.id));
ok(etwS.luecken.some((l) => l.id === 'bewirtschaftung' && /nicht aufgeteilt/.test(l.was_fehlt)), 'ETW ohne aufgeteiltes Hausgeld: Lücke Hausgeld');

/* ── F · Gegenproben ── */
console.log('F  Gegenproben');
AS._setzeDeps({ aemter: async () => AEMTER, rechnen: async (u, d, o) => MS._rechnenStandard(u, DB[idS2].data, o) });   /* Kern, der die Eingabe nicht sieht */
const f1 = await AS.ankauf_sparring(ctx(), { id: idS2 });
ok(f1.luecken.filter((l) => l.wirkung.art === 'gemessen').every((l) => !l.wirkung.cashflow_monat), 'Gegenprobe: ein Kern, der die Eingabe nicht sieht, misst Wirkung 0 (oben würde „Richtung“ ROT)');
AS._setzeDeps({ aemter: async () => AEMTER });
ok(STRICH.test('Miete – Cashflow') && STRICH.test('a; b') && QUELLEN.test('laut ImmoScout'), 'Gegenprobe: Gedankenstrich, Semikolon und Quellenname werden erkannt');
const vertauscht = s2.luecken.slice().reverse();
ok(!sortiert(vertauscht), 'Gegenprobe: vertauschte Sortierung wird erkannt');
ok(!!zahlenIn('Zielpreis 123.456 €').length && zahlenIn('Zielpreis 123.456 €').some((z) => !erlaubt.has(z)), 'Gegenprobe: eine erfundene Zahl in den Fragen würde erkannt');
AS._setzeDeps(null);

console.log('\n' + (fehler ? 'ROT (RC=1), ' + fehler + ' von ' + n + ' Punkten' : 'sauber (RC=0), ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
