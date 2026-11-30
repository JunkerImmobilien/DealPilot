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
     E  Auswertung berechne(): Schwelle 20, gleiche Abrufe zählen einmal, 'alle' und je Klasse, Abschlag-Segmente,
        Faktor Neuvermietung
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
for (const g of ['jahr', 'monat', 'ags', 'objektart', 'median_eur_qm', 'n']) if (!AM.GLEICH.includes(g)) rot('GLEICH ohne ' + g);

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
function ePruefen(berechne, minN, still) {
  const f = [];
  const finde = (r, kz, kl = 'alle', art = 'wohnung') => r.find((x) => x.kennzahl === kz && x.wfl_klasse === kl && x.objektart === art && x.kreis === '05758');
  /* 19 verschiedene → geführt, nicht belastbar; 20 → belastbar */
  const r19 = berechne({ miete: Array.from({ length: 19 }, (_, i) => zeile(i)) });
  const m19 = finde(r19, 'miete_median_qm');
  if (!m19 || m19.n !== 19 || m19.belastbar) f.push('19 Messungen: erwartet geführt, nicht belastbar, ist ' + JSON.stringify(m19));
  const r20 = berechne({ miete: Array.from({ length: 20 }, (_, i) => zeile(i)) });
  const m20 = finde(r20, 'miete_median_qm');
  if (!m20 || m20.n !== 20 || !m20.belastbar) f.push('20 Messungen: erwartet belastbar, ist ' + JSON.stringify(m20));
  if (m20 && Math.abs(m20.wert - 7.095) > 0.0011) f.push('Median von 7,00 bis 7,19 erwartet 7,095, ist ' + m20.wert);
  if (!finde(r20, 'miete_median_qm', '60 - 79 m²')) f.push('Zeile je Klasse fehlt');
  /* 30 gleiche Abrufe → eine Messung */
  const rd = berechne({ miete: Array.from({ length: 30 }, () => zeile(1)) });
  const md = finde(rd, 'miete_median_qm');
  if (!md || md.n !== 1 || md.n_zeilen !== 30) f.push('30 gleiche Abrufe: erwartet n 1 aus 30 Zeilen, ist ' + JSON.stringify(md && { n: md.n, z: md.n_zeilen }));
  /* Kauf, Faktor, Abschlag */
  const mz = Array.from({ length: 3 }, (_, i) => zeile(i));
  const fak = new Map(mz.map((z, i) => [[z.jahr, z.monat, z.ags, z.objektart, z.wfl_klasse, z.bj_klasse, z.median, z.n, z.radius_m].join('|'), 1.1 + i / 10]));
  const rk = berechne({ kauf: [zeile(0, { median: 2100 }), zeile(1, { median: 2300 })], miete: mz, faktoren: fak,
    abschlag: [{ ags: '05758012', segment: 'etw', abschlag_pct: 9.5, angebotsmedian: 2100, angebote_n: 41, gemessen_am: '2026-11-20' },
      { ags: '05758012', segment: 'etw', abschlag_pct: 9.5, angebotsmedian: 2100, angebote_n: 41, gemessen_am: '2026-11-21' },
      { ags: '05758012', segment: 'mfh', abschlag_pct: 12, angebotsmedian: 1700, angebote_n: 22, gemessen_am: '2026-11-21' }] });
  const k = finde(rk, 'kauf_median_qm');
  if (!k || k.wert !== 2200 || k.n !== 2) f.push('Kauf-Median 2.100/2.300 erwartet 2.200 aus 2, ist ' + JSON.stringify(k && { w: k.wert, n: k.n }));
  const fz = finde(rk, 'faktor_neuvermietung');
  if (!fz || Math.abs(fz.wert - 1.2) > 0.001 || fz.n !== 3) f.push('Faktor 1,1/1,2/1,3 erwartet 1,2 aus 3, ist ' + JSON.stringify(fz && { w: fz.wert, n: fz.n }));
  const ab = finde(rk, 'angebot_abschlag_pct');
  if (!ab || ab.wert !== 9.5 || ab.n !== 1 || ab.n_zeilen !== 2) f.push('Abschlag ETW: doppelte Messung einmal, Segment etw = wohnung, ist ' + JSON.stringify(ab && { w: ab.wert, n: ab.n, z: ab.n_zeilen }));
  if (!finde(rk, 'angebot_abschlag_pct', 'alle', 'mfh')) f.push('Abschlag MFH fehlt');
  if (rk.some((x) => x.kennzahl === 'angebot_abschlag_pct' && x.wfl_klasse !== 'alle')) f.push('Abschlag mit Größenklasse, die er nicht führt');
  if (berechne({ miete: [zeile(0, { ags: null })] }).length) f.push('Zeile ohne AGS wird gezählt');
  if (minN !== 20) f.push('Schwelle ist ' + minN + ', nicht 20');
  if (!f.length && !still) ok('Schwelle 20 (19 geführt, 20 belastbar), gleiche Abrufe einmal, Klasse und alle, Kauf, Faktor, Abschlag je Segment');
  return f;
}
ePruefen((x) => MK.berechne(x), MK.MIN_N).forEach(rot);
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
gp('Schwelle 19', ePruefen((x) => MK.berechne(x, 19), 19, true));
gp('ohne Entdoppeln in der Auswertung', ePruefen((x) => MK.berechne(Object.assign({}, x, { miete: (x.miete || []).map((z, i) => Object.assign({}, z, { radius_m: i })) })), 20, true));
gp('Rechnung liest die Tabelle', fPruefen(DATEIEN.concat([['services/CrossCheckService2.js', 'SELECT * FROM mb.markt_kennzahl_kreis']]), true));

console.log('\n' + (fehler ? fehler + ' ROT, ' : '') + gut + ' Punkte grün');
process.exit(fehler ? 1 : 0);
