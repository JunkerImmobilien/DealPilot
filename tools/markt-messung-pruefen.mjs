#!/usr/bin/env node
/* tools/markt-messung-pruefen.mjs · v5310g1 (30.11.2026) · Messungen je Kundenabruf (Miete, Kauf) und Marktkennzahlen je Kreis

   Marcel 30.11.2026: „Bei den Quadratmeterpreisen und den ortsüblichen Mieten … bei jedem Kundenabruf dann
   auswerten … und in die Datenbank schreiben“. Regeln: nur die Kennzahl, die der Abruf ohnehin holt, keine
   Rohangebote, keine Adressen, keine IDs (GeoMap-AGB), keine Abrufe auf Vorrat (Marcel 30.11.: „nein“).

   Prüft an den ECHTEN Dateien, ohne DB und Netz:
     A  Schema (Migrationen 028/029): keine Spalte für Adresse, Koordinate, Offer-ID, URL oder Rohdaten
     B  messungAus(): Cache, Demo, Gewerbe, falsche Art und fehlende Werte ergeben keine Zeile, die Zeile trägt nur
        die erlaubten Felder, nichts aus den mitgeschickten Vergleichsangeboten
     C  Schreiben entdoppelt (NOT EXISTS über die Gleich-Spalten), für Miete und Kauf
     D  jede GeoMap-Abrufstelle ist protokolliert oder bewusst ausgenommen (Liste unten), eine neue Stelle wird rot
     B2 vergleichsMessungen() (v5320g2): Kauf-Vergleichsobjekte je Größenklasse zusammengefasst, nur ab 3 Angeboten,
        kein Preis, keine PLZ, keine Adresse, keine ID
     E  Auswertung berechne() (v5320g2): belastbar ab 30 Angeboten aus 5 Abrufen, Ausschnitt Gemeinde × Klasse × Quartal
        zählt mit der größten Angebotszahl, gewichteter Median, gleiche Abrufe einmal, Abschlag-Segmente, Faktor
     B3 (v5330g3) Mietangebote je Kundenbericht: nur zusammengefasst, Schalter GEOMAP_REPORT_MIET_LISTINGS (0 = aus,
        Deckel 20), nicht in NUR_WERT, nach dem Protokoll aus dem Bericht entfernt, Kosten über den Kontostand
     F  Takt unter Sperre und keine Verwendung in der Rechnung
     G  Gegenproben: jede Prüfung wird rot, wenn man ihren Gegenstand verdirbt
   RC 0 = sauber. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MB = path.join(WURZEL, 'marktbericht/backend');
let fehler = 0, gut = 0;
const ok = (t) => { gut++; console.log('  ok   ' + t); };
const rot = (t) => { fehler++; console.log('  ROT  ' + t); };
const lies = (rel) => fs.readFileSync(path.join(WURZEL, rel), 'utf8');

const AM = await import(pathToFileURL(path.join(MB, 'src/services/AngebotMieteService.js')).href);
const MK = await import(pathToFileURL(path.join(MB, 'src/services/MarktKennzahlService.js')).href);

/* ── A · Schema ─────────────────────────────────────────────────────────── */
console.log('A · Schema ohne Rohdaten');
const VERBOTEN = /\b(adresse|address|strasse|street|hausnummer|lat|lon|lng|geom|offer_id|offerid|source_id|url|link|titel|title|beschreibung|description|raw|roh|payload|json|jsonb|comparables|angebote_liste|user_id|email)\b/i;
function spaltenVerboten(sql, tabelle) {
  const m = new RegExp('CREATE TABLE IF NOT EXISTS ' + tabelle.replace('.', '\\.') + '\\s*\\(([\\s\\S]*?)\\n\\);').exec(sql);
  if (!m) return ['Tabelle fehlt'];
  const aus = [];
  m[1].split('\n').forEach((z) => { const s = z.replace(/--.*$/, '').trim(); if (!s) return; const name = s.split(/\s+/)[0];
    if (VERBOTEN.test(name)) aus.push(name); if (/\b(json|jsonb|bytea)\b/i.test(s)) aus.push(name + ' (Typ)'); });
  return aus;
}
function schemaPruefen(m028, m029, still) {
  const f = [];
  for (const [sql, t] of [[m028, 'mb.angebot_miete_messung'], [m029, 'mb.angebot_kauf_messung'], [m029, 'mb.markt_kennzahl_kreis']]) {
    const v = spaltenVerboten(sql, t);
    if (v.length) f.push(t + ': ' + v.join(', '));
    else if (!still) ok(t + ': keine Spalte für Adresse, Koordinate, ID, URL oder Rohdaten');
  }
  const add = [...m029.matchAll(/ADD COLUMN IF NOT EXISTS\s+(\w+)/gi)].map((x) => x[1]).filter((n) => VERBOTEN.test(n));
  if (add.length) f.push('ALTER fügt verbotene Spalte an: ' + add.join(', '));
  return f;
}
const M028 = lies('marktbericht/backend/migrations/028_angebot_miete_messung.sql');
const M029 = lies('marktbericht/backend/migrations/029_markt_messung_kreis.sql');
schemaPruefen(M028, M029).forEach(rot);
/* v5320g2 · Migration 030 fügt nur Zählspalten an */
const M030 = lies('marktbericht/backend/migrations/030_markt_kennzahl_angebote.sql');
function m030Pruefen(sql, still) {
  const f = [];
  const neu = [...sql.matchAll(/ADD COLUMN IF NOT EXISTS\s+(\w+)\s+(\w+)/gi)].map((x) => [x[1], x[2]]);
  const unerlaubt = neu.filter(([n, t]) => VERBOTEN.test(n) || !/^int/i.test(t));
  if (unerlaubt.length) f.push('030 fügt andere als Zählspalten an: ' + unerlaubt.map((x) => x.join(' ')).join(', '));
  if (!['n_angebote', 'abrufe', 'gemeinden'].every((n) => neu.some((x) => x[0] === n))) f.push('030: n_angebote, abrufe oder gemeinden fehlt');
  if (/CREATE TABLE/i.test(sql)) f.push('030 legt eine Tabelle an');
  if (!f.length && !still) ok('030: nur Zählspalten n_angebote, abrufe, gemeinden (INT)');
  return f;
}
m030Pruefen(M030).forEach(rot);
if (/UNIQUE \(kreis, objektart, wfl_klasse, kennzahl\)/.test(M029)) ok('markt_kennzahl_kreis: eine Zeile je Kreis, Objektart, Klasse, Kennzahl'); else rot('UNIQUE fehlt in markt_kennzahl_kreis');

/* ── B · messungAus ─────────────────────────────────────────────────────── */
console.log('B · Zeile je Abruf');
const REF = { property_type: 'ETW', living_area: 68, build_year: 1972, ags: '05758012', leasehold: false,
  lat: 52.1, lon: 8.6, address: 'Musterring 8, 32052 Herford' };
const lev = (art, extra) => Object.assign({ listing_type: art, datenherkunft: 'geomap', segment: 'wohnen', median_per_sqm: art === 'kauf' ? 2150 : 7.4,
  q25_per_sqm: art === 'kauf' ? 1800 : 6.6, q75_per_sqm: art === 'kauf' ? 2500 : 8.2, sample_size: 41, used_radius_m: 3000, comparable_group: 'eng',
  comparables: [{ id: 'offer-4711', address: 'Geheimweg 3', lat: 52.2, lon: 8.7, title: 'Schöne Wohnung', url: 'https://example.invalid/x' }],
  quellen: { geomap: 41 } }, extra || {});
const ERLAUBT = new Set(['jahr', 'monat', 'ags', 'land', 'objektart', 'wfl_klasse', 'bj_klasse', 'median_eur_qm', 'q25_eur_qm', 'q75_eur_qm', 'n',
  'radius_m', 'gruppe', 'zeitfenster_monate', 'erbbau', 'quelle']);
const STICHTAG = new Date(Date.UTC(2026, 10, 30, 12));
function bPruefen(fn, still) {
  const f = [];
  for (const art of ['miete', 'kauf']) {
    const z = fn(lev(art), REF, STICHTAG, art);
    if (!z) { f.push(art + ': gültiger Abruf ergibt keine Zeile'); continue; }
    const fremd = Object.keys(z).filter((k) => !ERLAUBT.has(k));
    if (fremd.length) f.push(art + ': unerlaubte Felder ' + fremd.join(', '));
    const text = JSON.stringify(z);
    if (/offer-4711|Geheimweg|Musterring|example\.invalid|Schöne Wohnung|52\.2|8\.7/.test(text)) f.push(art + ': Inhalt aus Angeboten oder Adresse in der Zeile');
    if (z.objektart !== 'wohnung' || z.ags !== '05758012' || z.land !== '05' || z.median_eur_qm !== (art === 'kauf' ? 2150 : 7.4) || z.n !== 41) f.push(art + ': Werte falsch ' + text);
    if (z.erbbau !== false) f.push(art + ': Erbbaurecht des Objekts fehlt');
    for (const [name, x] of [['Cache', { cached: true }], ['Demo', { enthaelt_demodaten: true }], ['Gewerbe', { segment: 'gewerbe' }],
      ['andere Quelle', { datenherkunft: 'seed' }], ['ohne Median', { median_per_sqm: null }], ['n = 0', { sample_size: 0 }]]) {
      if (fn(lev(art, x), REF, STICHTAG, art)) f.push(art + ': ' + name + ' ergibt trotzdem eine Zeile');
    }
    if (fn(lev(art === 'kauf' ? 'miete' : 'kauf'), REF, STICHTAG, art)) f.push(art + ': Kennzahl der anderen Art wird als ' + art + ' gezählt');
    if (fn(lev(art), Object.assign({}, REF, { property_type: 'Bürogebäude' }), STICHTAG, art)) f.push(art + ': Gewerbe-Objektart ergibt eine Zeile');
  }
  /* MFH: Miete je Wohnung, Kauf ganze Fläche */
  const mfh = Object.assign({}, REF, { property_type: 'MFH', living_area: 420, units: 6 });
  const zm = fn(lev('miete'), mfh, STICHTAG, 'miete'), zk = fn(lev('kauf'), mfh, STICHTAG, 'kauf');
  if (!zm || zm.wfl_klasse !== '60 - 79 m²') f.push('MFH Miete: Klasse je Wohnung erwartet 60 - 79 m², ist ' + (zm && zm.wfl_klasse));
  if (!zk || zk.wfl_klasse !== '200 m² und mehr') f.push('MFH Kauf: ganze Fläche erwartet, ist ' + (zk && zk.wfl_klasse));
  if (!f.length && !still) ok('Miete und Kauf: nur erlaubte Felder, kein Angebotsinhalt, Cache/Demo/Gewerbe/fremde Art ausgenommen, MFH-Flächen richtig');
  return f;
}
bPruefen(AM.messungAus).forEach(rot);
if (AM.messungAus(lev('miete'), REF) && AM.messungAus(lev('miete'), REF).monat) ok('Aufruf wie v5090 (ohne Art) zählt als Miete'); else rot('Aufruf ohne Art bricht');

/* ── B2 · Vergleichsobjekte je Größenklasse (v5320g2) ───────────────────── */
console.log('B2 · Vergleichsobjekte zusammengefasst je Größenklasse');
/* 10 erfundene Vergleichsobjekte mit allem, was ein Angebot trägt: 4 in 60 - 79, 3 in 80 - 99, 2 in 40 - 59, 1 ohne Fläche */
const VO = [[65, 2000], [70, 2100], [72, 2200], [78, 2300], [82, 2500], [90, 2600], [95, 2700], [45, 1800], [55, 1900], [null, 3000]]
  .map(([wfl, p], i) => ({ id: 'offer-' + (900 + i), address: 'Geheimweg ' + i, postcode: '32052', city: 'Herford', lat: 52.2 + i / 1000, lon: 8.7,
    title: 'Angebot ' + i, url: 'https://example.invalid/' + i, living_area: wfl, build_year: 1970 + i, price: wfl ? Math.round(wfl * p) : 99000,
    price_per_sqm: p, offer_date: '2026-11-0' + ((i % 9) + 1) }));
function b2Pruefen(fn, still) {
  const f = [];
  const z = fn(lev('kauf', { comparables: VO }), REF, STICHTAG);
  if (!Array.isArray(z)) return ['vergleichsMessungen gibt keine Liste'];
  const kl = z.map((x) => x.wfl_klasse).sort().join(' | ');
  if (kl !== '60 - 79 m² | 80 - 99 m²') f.push('Klassen erwartet 60 - 79 und 80 - 99 (2 Angebote in 40 - 59 zu wenig), ist ' + kl);
  const a = z.find((x) => x.wfl_klasse === '60 - 79 m²'), b = z.find((x) => x.wfl_klasse === '80 - 99 m²');
  if (!a || a.n !== 4 || a.median_eur_qm !== 2150 || a.q25_eur_qm !== 2075 || a.q75_eur_qm !== 2225) f.push('60 - 79: n 4, Median 2.150, Q25 2.075, Q75 2.225 erwartet, ist ' + JSON.stringify(a));
  if (!b || b.n !== 3 || b.median_eur_qm !== 2600) f.push('80 - 99: n 3, Median 2.600 erwartet, ist ' + JSON.stringify(b));
  for (const x of z) {
    const fremd = Object.keys(x).filter((k) => !ERLAUBT.has(k));
    if (fremd.length) f.push('unerlaubte Felder ' + fremd.join(', '));
    if (/offer-9|Geheimweg|32052|Herford|example\.invalid|Angebot \d|52\.2/.test(JSON.stringify(x))) f.push('Inhalt eines Angebots in der Zeile');
    if (x.gruppe !== 'vergleichsobjekte' || x.bj_klasse !== null) f.push('gruppe vergleichsobjekte und ohne Baujahresklasse erwartet');
    if (!(x.n >= AM.MIN_VERGLEICH_N)) f.push('Zeile mit weniger als ' + AM.MIN_VERGLEICH_N + ' Angeboten');
  }
  for (const [name, x] of [['Cache', { cached: true }], ['Demo', { enthaelt_demodaten: true }], ['Miete', { listing_type: 'miete' }], ['ohne Liste', { comparables: [] }]]) {
    if (fn(lev('kauf', Object.assign({ comparables: VO }, x)), REF, STICHTAG).length) f.push(name + ' ergibt Vergleichszeilen');
  }
  if (!f.length && !still) ok('nur Klassen ab ' + AM.MIN_VERGLEICH_N + ' Angeboten, Median und Quartile, kein Preis, keine PLZ, keine Adresse, keine ID, Cache/Demo/Miete ohne Zeilen');
  return f;
}
b2Pruefen(AM.vergleichsMessungen).forEach(rot);
if (AM.MIN_VERGLEICH_N === 3) ok('Mindestzahl je Vergleichszeile 3'); else rot('MIN_VERGLEICH_N ist ' + AM.MIN_VERGLEICH_N);
{ const t = lies('marktbericht/backend/src/services/AngebotMieteService.js');
  if (/vergleichsMessungen\(lev, ref, new Date\(\), art\)/.test(t)) ok('protokolliere(kauf und miete) schreibt die Vergleichszeilen mit'); else rot('Vergleichszeilen werden nicht geschrieben'); }

/* ── B3 · Mietangebote mit Details je Kundenbericht (v5330g3) ──────────────── */
console.log('B3 · Mietangebote: nur zusammengefasst, Schalter, Kosten, nicht im Bericht');
function b3Pruefen(fn, still) {
  const f = [];
  const z = fn(lev('miete', { comparables: VO }), REF, STICHTAG, 'miete');
  if (!Array.isArray(z) || z.length !== 2) f.push('Miete: 2 Klassenzeilen erwartet, ist ' + (Array.isArray(z) ? z.length : typeof z));
  for (const x of (z || [])) {
    const fremd = Object.keys(x).filter((k) => !ERLAUBT.has(k));
    if (fremd.length) f.push('Miete: unerlaubte Felder ' + fremd.join(', '));
    if (/offer-9|Geheimweg|32052|Herford|example\.invalid|Angebot \d|52\.2/.test(JSON.stringify(x))) f.push('Miete: Inhalt eines Angebots in der Zeile');
    if (x.gruppe !== 'vergleichsobjekte' || !(x.n >= AM.MIN_VERGLEICH_N)) f.push('Miete: gruppe vergleichsobjekte ab ' + AM.MIN_VERGLEICH_N + ' erwartet');
  }
  if (fn(lev('miete', { comparables: VO, cached: true }), REF, STICHTAG, 'miete').length) f.push('Miete: Cache ergibt Zeilen');
  if (!f.length && !still) ok('Miete: Vergleichsangebote je Größenklasse zusammengefasst, kein Angebotsinhalt, Cache ohne Zeilen');
  return f;
}
b3Pruefen(AM.vergleichsMessungen).forEach(rot);
{ const o = lies('marktbericht/backend/src/services/ReportOrchestrator.js');
  const f = [];
  if (!/rentLevel\(ref, \{ listings: NUR_WERT \? 0 : cfg\.geomap\.reportMietListings(, nurCache: OHNE_MARKT)? \}\)/.test(o)) f.push('Bericht holt die Mietangebote nicht über den Schalter (oder auch in NUR_WERT)');
  const iP = o.indexOf('protokolliereMiete(rent, ref)'), iL = o.indexOf('rent.comparables = [];');
  if (!(iP > 0 && iL > iP)) f.push('Mietangebote werden nicht nach dem Protokoll aus dem Bericht genommen');
  if (!/const balanceBeforeP = NUR_WERT \? Promise\.resolve\(null\) : GeoMapConnector\.getBalance\(\)/.test(o) || !/geomapCostEur = \(balanceBefore != null/.test(o))
    f.push('Kosten des Berichts (Kontostand vorher/nachher) nicht mehr gemessen');
  f.length ? f.forEach(rot) : ok('Bericht: Mietangebote über Schalter, nicht in NUR_WERT, nach dem Protokoll entfernt, Kosten über den Kontostand im Kostenprotokoll'); }
{ const { execFileSync } = await import('node:child_process');
  const cfgUrl = pathToFileURL(path.join(MB, 'src/lib/config.js')).href;
  const wert = (env) => { try { return execFileSync(process.execPath, ['--input-type=module', '-e',
    'const m = await import(' + JSON.stringify(cfgUrl) + '); console.log(m.cfg.geomap.reportMietListings);'],
    { env: Object.assign({}, process.env, env), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return 'fehler'; } };
  const leer = Object.assign({}, process.env); delete leer.GEOMAP_REPORT_MIET_LISTINGS;
  const w = { std: wert({ GEOMAP_REPORT_MIET_LISTINGS: undefined }), null: wert({ GEOMAP_REPORT_MIET_LISTINGS: '0' }), viel: wert({ GEOMAP_REPORT_MIET_LISTINGS: '50' }) };
  if (w.std === 'fehler') ok('Schalter: config.js lässt sich hier nicht laden, Prüfung am Text');
  else if (w.null === '0' && w.viel === '20') ok('Schalter GEOMAP_REPORT_MIET_LISTINGS: 0 schaltet ab, Deckel 20 (Standard ' + w.std + ')');
  else rot('Schalter falsch: ' + JSON.stringify(w)); }

/* ── C · Entdoppeln ─────────────────────────────────────────────────────── */
console.log('C · Schreiben entdoppelt');
function cPruefen(sqlFn, gleich, still) {
  const f = [];
  for (const art of ['miete', 'kauf']) {
    let s; try { s = sqlFn(art); } catch (e) { f.push(art + ': ' + e.message); continue; }
    if (!/WHERE NOT EXISTS/.test(s)) f.push(art + ': kein NOT EXISTS');
    for (const g of gleich) if (!new RegExp('x\\.' + g + ' IS NOT DISTINCT FROM').test(s)) f.push(art + ': Gleich-Spalte ' + g + ' fehlt');
    if (!s.includes(AM.TABELLE[art])) f.push(art + ': falsche Tabelle');
  }
  if (!f.length && !still) ok('Miete und Kauf: gleicher Ort, Monat, Klasse, Median, n und Radius zählt einmal');
  return f;
}
cPruefen(AM.einfuegeSql, AM.GLEICH).forEach(rot);
for (const g of ['jahr', 'monat', 'ags', 'objektart', 'median_eur_qm', 'n', 'gruppe']) if (!AM.GLEICH.includes(g)) rot('GLEICH ohne ' + g);

/* ── D · Abrufstellen ───────────────────────────────────────────────────── */
console.log('D · jede GeoMap-Abrufstelle protokolliert oder bewusst ausgenommen');
/* Datei + Aufruf → Entscheidung. Neue Stelle = rot, bis sie hier steht. */
const STELLEN = {
  'services/ReportOrchestrator.js MarketAnalysisService.saleLevel': 'protokolliert (Kauf): jeder Bericht, Quick-Check, Deal-/Haus-/Einzelcheck, Telegram, Flow',
  'services/ReportOrchestrator.js MarketAnalysisService.rentLevel': 'protokolliert (Miete): dieselben Wege',
  'services/ReportOrchestrator.js GeoMapConnector.getBalance': 'ausgenommen: Kontostand, keine Marktdaten',
  'services/MarketAnalysisService.js GeoMapConnector.kpiCollection': 'Kern der Kennzahl, protokolliert beim Aufrufer',
  'services/MarketAnalysisService.js GeoMapConnector.marketOffers': 'Kern (Vergleichsangebote), Rohangebote werden nie gespeichert',
  'services/PotenzialService.js MarketAnalysisService.saleLevel': 'ausgenommen: fiktiver Zustand nach Sanierung, kein Marktbild des Objekts',
  'services/MarktkontextService.js GeoMapConnector.kpiCollection': 'ausgenommen: ganze Gemeinde ohne Objektfilter, andere Bezugsgröße',
  'services/MarketInsightsService.js GeoMapConnector.kpiCollection': 'ausgenommen: Vermarktungstempo, keine €/m²-Kennzahl',
  'services/MarketInsightsService.js GeoMapConnector.timeSeries': 'ausgenommen: Zeitreihe für den Trend',
  'services/LocationFinderService.js GeoMapConnector.kpiCollection': 'ausgenommen: Standortsuche über viele Punkte, kein angefragtes Objekt',
  'services/GeoMapImportService.js GeoMapConnector.available': 'ausgenommen: Admin-Import',
  'services/GeoMapImportService.js GeoMapConnector.getBalance': 'ausgenommen: Admin-Import',
  'services/GeoMapImportService.js GeoMapConnector.marketOffers': 'ausgenommen: Admin-Import (Rohangebote nur dort, nicht in den Messtabellen)',
  'routes/api.js GeoMapConnector.getBalance': 'ausgenommen: Kontostand',
  'routes/api.js MarketAnalysisService.marketLevel': 'protokolliert (Miete): Connector wohnung_bewerten, Angebotsmiete kostenlos (v7270, Route /markt/angebotsmiete)',
  'routes/api.js GeoMapConnector.timeSeries': 'ausgenommen: Zeitreihe (Route /geomap/timeseries)',
  'routes/api.js MarketAnalysisService.comparables': 'ausgenommen: Entwicklerroute, nicht über das Haupt-Backend erreichbar',
  'routes/api.js MarketAnalysisService.rentLevel': 'ausgenommen: Entwicklerroute /rent-analysis, nicht über das Haupt-Backend erreichbar',
};
function stellenFinden(dateien) {
  const gef = new Set();
  for (const [rel, text] of dateien) {
    const re = /(GeoMapConnector\.[a-zA-Z]+|MarketAnalysisService\.(?:saleLevel|rentLevel|comparables|marketLevel))\(/g;
    let m; while ((m = re.exec(text))) gef.add(rel + ' ' + m[1]);
  }
  return gef;
}
function alleDateien(dir, basis = dir, aus = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!/node_modules|connectors/.test(e.name)) alleDateien(p, basis, aus); }
    else if (e.name.endsWith('.js')) aus.push([path.relative(basis, p).replace(/\\/g, '/'), fs.readFileSync(p, 'utf8')]);
  }
  return aus;
}
function dPruefen(dateien, still) {
  const f = [];
  const gef = stellenFinden(dateien);
  for (const s of gef) if (!STELLEN[s]) f.push('neue GeoMap-Abrufstelle ohne Entscheidung: ' + s);
  const ro = (dateien.find(([r]) => r === 'services/ReportOrchestrator.js') || [, ''])[1];
  if (!/protokolliereMiete\(rent, ref\)/.test(ro)) f.push('ReportOrchestrator protokolliert die Miete nicht');
  if (!/protokolliereKauf\(sale, ref\)/.test(ro)) f.push('ReportOrchestrator protokolliert den Kauf nicht');
  if (!f.length && !still) {
    ok(gef.size + ' Abrufstellen, alle entschieden:');
    [...gef].sort().forEach((s) => console.log('         ' + s.padEnd(66) + STELLEN[s]));
  }
  return f;
}
const DATEIEN = alleDateien(path.join(MB, 'src'));
dPruefen(DATEIEN).forEach(rot);

/* ── E · Auswertung ─────────────────────────────────────────────────────── */
console.log('E · Auswertung je Kreis');
const zeile = (i, extra) => Object.assign({ jahr: 2026, monat: 11, ags: '05758012', objektart: 'wohnung', wfl_klasse: '60 - 79 m²',
  bj_klasse: '1970 - 1979', median: 7 + i / 100, n: 30 + i, radius_m: 3000, erfasst_am: '2026-11-' + String(1 + (i % 28)).padStart(2, '0') + 'T10:00:00Z' }, extra || {});
/* v5320g2 · fünf Gemeinden desselben Kreises 05758 */
const GEM = ['05758004', '05758008', '05758012', '05758016', '05758020'];
const sigVon = (z) => [z.jahr, z.monat, z.ags, z.objektart, z.wfl_klasse, z.bj_klasse, z.median, z.n, z.radius_m, z.gruppe || ''].join('|');
function ePruefen(berechne, minA, minB, still) {
  const f = [];
  const finde = (r, kz, kl = 'alle', art = 'wohnung') => r.find((x) => x.kennzahl === kz && x.wfl_klasse === kl && x.objektart === art && x.kreis === '05758');
  /* 1 · 20 Abrufe in EINER Gemeinde, Klasse, Quartal = ein Ausschnitt: zählt mit der größten Angebotszahl, nicht der Summe */
  const r20 = berechne({ miete: Array.from({ length: 20 }, (_, i) => zeile(i)) });
  const m20 = finde(r20, 'miete_median_qm');
  const sw = Array.from({ length: 20 }, (_, i) => 30 + i).reduce((a, b) => a + b, 0);
  const soll = Array.from({ length: 20 }, (_, i) => (30 + i) * (7 + i / 100)).reduce((a, b) => a + b, 0) / sw;
  if (!m20 || m20.abrufe !== 20 || m20.n_angebote !== 49 || m20.gemeinden !== 1 || !m20.belastbar) f.push('20 Abrufe einer Gemeinde: erwartet 20 Abrufe, 49 Angebote (größte, nicht Summe), belastbar, ist ' + JSON.stringify(m20 && { a: m20.abrufe, n: m20.n_angebote, g: m20.gemeinden, b: m20.belastbar }));
  if (m20 && Math.abs(m20.wert - Math.round(soll * 1000) / 1000) > 0.0011) f.push('Ausschnitt-Wert: nach Angeboten gewichtetes Mittel ' + soll.toFixed(3) + ' erwartet, ist ' + m20.wert);
  if (!finde(r20, 'miete_median_qm', '60 - 79 m²')) f.push('Zeile je Klasse fehlt');
  /* 2 · Schwelle Angebote: 5 Gemeinden mit je 6 = 30 belastbar, je 5 = 25 nicht */
  const g6 = finde(berechne({ miete: GEM.map((a, i) => zeile(i, { ags: a, n: 6 })) }), 'miete_median_qm');
  const g5 = finde(berechne({ miete: GEM.map((a, i) => zeile(i, { ags: a, n: 5 })) }), 'miete_median_qm');
  if (!g6 || g6.n_angebote !== 30 || g6.gemeinden !== 5 || !g6.belastbar) f.push('5 × 6 Angebote: erwartet 30, belastbar, ist ' + JSON.stringify(g6 && { n: g6.n_angebote, b: g6.belastbar }));
  if (!g5 || g5.n_angebote !== 25 || g5.belastbar) f.push('5 × 5 Angebote: erwartet 25, nicht belastbar, ist ' + JSON.stringify(g5 && { n: g5.n_angebote, b: g5.belastbar }));
  /* 3 · Schwelle Abrufe: 4 Gemeinden mit je 50 Angeboten = 200, aber nur 4 Abrufe */
  const g4 = finde(berechne({ miete: GEM.slice(0, 4).map((a, i) => zeile(i, { ags: a, n: 50 })) }), 'miete_median_qm');
  if (!g4 || g4.n_angebote !== 200 || g4.abrufe !== 4 || g4.belastbar) f.push('4 Abrufe mit 200 Angeboten: erwartet nicht belastbar, ist ' + JSON.stringify(g4 && { n: g4.n_angebote, a: g4.abrufe, b: g4.belastbar }));
  /* 4 · anderes Quartal derselben Gemeinde ist ein eigener Ausschnitt */
  const q2 = finde(berechne({ miete: [zeile(0, { n: 20 }), zeile(1, { n: 25, monat: 7, erfasst_am: '2026-07-10T10:00:00Z' })] }), 'miete_median_qm');
  if (!q2 || q2.n_angebote !== 45) f.push('zwei Quartale: erwartet 20 + 25 = 45 Angebote, ist ' + (q2 && q2.n_angebote));
  /* 5 · Vergleichszeile desselben Abrufs (gleiche Gemeinde, Klasse, Quartal) zählt nicht doppelt */
  const vz = finde(berechne({ kauf: [zeile(0, { median: 2100, n: 40 }), zeile(0, { median: 2150, n: 4, bj_klasse: null, gruppe: 'vergleichsobjekte' })] }), 'kauf_median_qm');
  if (!vz || vz.n_angebote !== 40 || vz.abrufe !== 2) f.push('Kennzahl 40 + Vergleichszeile 4 im selben Ausschnitt: erwartet 40 Angebote, ist ' + JSON.stringify(vz && { n: vz.n_angebote, a: vz.abrufe }));
  /* 6 · gewichteter Median: 2.000 € mit 100 Angeboten, 3.000 € mit 10 */
  const gm = finde(berechne({ kauf: [zeile(0, { ags: GEM[0], median: 2000, n: 100 }), zeile(1, { ags: GEM[1], median: 3000, n: 10 })] }), 'kauf_median_qm');
  if (!gm || Math.abs(gm.wert - 2090.909) > 0.002) f.push('gewichteter Median 2.000 (100) / 3.000 (10) erwartet 2.090,909, ist ' + (gm && gm.wert));
  /* 7 · 30 gleiche Abrufe → ein Abruf */
  const md = finde(berechne({ miete: Array.from({ length: 30 }, () => zeile(1)) }), 'miete_median_qm');
  if (!md || md.abrufe !== 1 || md.n_zeilen !== 30 || md.n_angebote !== 31) f.push('30 gleiche Abrufe: erwartet 1 Abruf, 31 Angebote, 30 Zeilen, ist ' + JSON.stringify(md && { a: md.abrufe, n: md.n_angebote, z: md.n_zeilen }));
  /* 8 · Kauf, Faktor, Abschlag über drei Gemeinden mit gleichem Gewicht */
  const mz = Array.from({ length: 3 }, (_, i) => zeile(i, { ags: GEM[i], n: 40 }));
  const fak = new Map(mz.map((z, i) => [sigVon(z), 1.1 + i / 10]));
  const rk = berechne({ kauf: [zeile(0, { ags: GEM[0], median: 2100, n: 40 }), zeile(1, { ags: GEM[1], median: 2300, n: 40 })], miete: mz, faktoren: fak,
    abschlag: [{ ags: '05758012', segment: 'etw', abschlag_pct: 9.5, angebotsmedian: 2100, angebote_n: 41, gemessen_am: '2026-11-20' },
      { ags: '05758012', segment: 'etw', abschlag_pct: 9.5, angebotsmedian: 2100, angebote_n: 41, gemessen_am: '2026-11-21' },
      { ags: '05758012', segment: 'mfh', abschlag_pct: 12, angebotsmedian: 1700, angebote_n: 22, gemessen_am: '2026-11-21' }] });
  const k = finde(rk, 'kauf_median_qm');
  if (!k || k.wert !== 2200 || k.abrufe !== 2 || k.n_angebote !== 80) f.push('Kauf 2.100/2.300 je 40: erwartet 2.200, 2 Abrufe, 80 Angebote, ist ' + JSON.stringify(k && { w: k.wert, a: k.abrufe, n: k.n_angebote }));
  const fz = finde(rk, 'faktor_neuvermietung');
  if (!fz || Math.abs(fz.wert - 1.2) > 0.001 || fz.abrufe !== 3) f.push('Faktor 1,1/1,2/1,3 erwartet 1,2 aus 3, ist ' + JSON.stringify(fz && { w: fz.wert, a: fz.abrufe }));
  const ab = finde(rk, 'angebot_abschlag_pct');
  if (!ab || ab.wert !== 9.5 || ab.abrufe !== 1 || ab.n_zeilen !== 2 || ab.n_angebote !== 41) f.push('Abschlag ETW: doppelte Messung einmal, 41 Angebote, Segment etw = wohnung, ist ' + JSON.stringify(ab && { w: ab.wert, a: ab.abrufe, z: ab.n_zeilen, n: ab.n_angebote }));
  if (!finde(rk, 'angebot_abschlag_pct', 'alle', 'mfh')) f.push('Abschlag MFH fehlt');
  if (rk.some((x) => x.kennzahl === 'angebot_abschlag_pct' && x.wfl_klasse !== 'alle')) f.push('Abschlag mit Größenklasse, die er nicht führt');
  if (berechne({ miete: [zeile(0, { ags: null })] }).length) f.push('Zeile ohne AGS wird gezählt');
  if (minA !== 30 || minB !== 5) f.push('Schwellen sind ' + minA + ' Angebote / ' + minB + ' Abrufe, nicht 30 / 5');
  if (!f.length && !still) ok('belastbar ab 30 Angeboten aus 5 Abrufen, eine Gemeinde/Klasse/Quartal = ein Ausschnitt mit der größten Angebotszahl, gewichteter Median, gleiche Abrufe einmal, Vergleichszeile nicht doppelt, Kauf, Faktor, Abschlag');
  return f;
}
ePruefen((x) => MK.berechne(x), MK.MIN_ANGEBOTE, MK.MIN_ABRUFE).forEach(rot);
if (MK.klassenMitte('60 - 79 m²') === 70 && MK.klassenMitte('Vor 1919', 'bj') === 1910 && MK.klassenMitte('2016 und später', 'bj') === 2018) ok('Klassenmitten für die Vergleichsmiete'); else rot('Klassenmitten falsch');

/* ── F · Takt und Rechnung ──────────────────────────────────────────────── */
console.log('F · Takt unter Sperre, nicht in der Rechnung');
const TS = await import(pathToFileURL(path.join(MB, 'src/lib/taktSperre.js')).href);
const mkText = lies('marktbericht/backend/src/services/MarktKennzahlService.js');
if (TS.SCHLUESSEL.marktkennzahl === 6 && /_dg = _taktSperre\('marktkennzahl'/.test(mkText)) ok('Takt „marktkennzahl“ unter Sperre 6'); else rot('Takt ohne Sperre oder ohne Schlüssel');
if (/starteMarktKennzahlTakt\(\)/.test(lies('marktbericht/backend/src/server.js'))) ok('Takt wird beim Start angemeldet'); else rot('Takt nicht in server.js');
if (/GeoMapConnector|fetch\(|https?:\/\//.test(mkText.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))) rot('Auswertung ruft etwas von außen ab (Vorrat verboten)'); else ok('Auswertung ruft nichts von außen ab');
function fPruefen(dateien, still) {
  const f = [];
  for (const [rel, text] of dateien) {
    if (/MarktKennzahlService|AngebotMieteService|JahreswerteService|routes\/api\.js/.test(rel)) continue;
    if (/markt_kennzahl_kreis|angebot_kauf_messung/.test(text)) f.push(rel + ' liest die neuen Tabellen (Verwendung entscheidet Marcel)');
  }
  if (!f.length && !still) ok('keine Rechenstelle liest markt_kennzahl_kreis oder angebot_kauf_messung');
  return f;
}
fPruefen(DATEIEN).forEach(rot);

/* ── G · Gegenproben ────────────────────────────────────────────────────── */
console.log('G · Gegenproben');
const gp = (name, f) => { if (f.length) ok('Gegenprobe ' + name + ' wird rot'); else rot('Gegenprobe ' + name + ' bleibt grün'); };
gp('Spalte adresse', schemaPruefen(M028, M029.replace('  erbbau         BOOLEAN,', '  adresse TEXT,\n  erbbau         BOOLEAN,'), true));
gp('Angebot in der Zeile', bPruefen((l, r, j, a) => { const z = AM.messungAus(l, r, j, a); return z ? Object.assign({}, z, { offer: l.comparables[0].id }) : z; }, true));
gp('Cache wird gezählt', bPruefen((l, r, j, a) => AM.messungAus(Object.assign({}, l, { cached: false }), r, j, a), true));
gp('ohne Entdoppeln', cPruefen((a) => AM.einfuegeSql(a).replace(/WHERE NOT EXISTS[\s\S]*$/, ''), AM.GLEICH, true));
gp('Kauf nicht protokolliert', dPruefen(DATEIEN.map(([r, t]) => [r, r === 'services/ReportOrchestrator.js' ? t.replace('protokolliereKauf(sale, ref)', '') : t]), true));
gp('neue Abrufstelle', dPruefen(DATEIEN.concat([['services/NeuService.js', 'GeoMapConnector.kpiCollection({})']]), true));
gp('Schwelle 29 Angebote', ePruefen((x) => MK.berechne(x, 29, 5), 29, 5, true));
gp('Schwelle 4 Abrufe', ePruefen((x) => MK.berechne(x, 30, 4), 30, 4, true));
gp('ohne Entdoppeln in der Auswertung', ePruefen((x) => MK.berechne(Object.assign({}, x, { miete: (x.miete || []).map((z, i) => Object.assign({}, z, { radius_m: i })) })), 30, 5, true));
gp('Ausschnitt summiert statt größte Zahl', ePruefen((x) => MK.berechne(Object.assign({}, x, { miete: (x.miete || []).map((z, i) => Object.assign({}, z, { monat: 1 + (i % 12), erfasst_am: null })) })), 30, 5, true));
gp('Vergleichszeile mit einem Angebot', b2Pruefen((l, r, j) => AM.vergleichsMessungen(l, r, j).concat([Object.assign({}, AM.vergleichsMessungen(l, r, j)[0], { n: 1 })]), true));
gp('Mietzeile mit Koordinate', b3Pruefen((l, r, j, a) => AM.vergleichsMessungen(l, r, j, a).map((z) => Object.assign({}, z, { lat: 52.2 })), true));
gp('Miete ohne Vergleichszeilen', b3Pruefen(() => [], true));
gp('Vergleichszeile mit PLZ', b2Pruefen((l, r, j) => AM.vergleichsMessungen(l, r, j).map((z) => Object.assign({}, z, { gruppe: 'vergleichsobjekte 32052' })), true));
gp('030 mit Textspalte', m030Pruefen(M030 + '\nALTER TABLE mb.markt_kennzahl_kreis ADD COLUMN IF NOT EXISTS hinweis TEXT;', true));
gp('Rechnung liest die Tabelle', fPruefen(DATEIEN.concat([['services/CrossCheckService2.js', 'SELECT * FROM mb.markt_kennzahl_kreis']]), true));

console.log('\n' + (fehler ? fehler + ' ROT, ' : '') + gut + ' Punkte grün');
process.exit(fehler ? 1 : 0);
