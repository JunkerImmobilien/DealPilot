#!/usr/bin/env node
/* flurstueck-pruefen.mjs · v6610 flurstueck-1 (08.12.2026)
 *
 * Prueft marktbericht/backend/src/lib/flurstueck.js (Gemarkung, Flur, Flurstueck aus dem offenen ALKIS-Dienst):
 *   A  ohne Netz, mit nachgebauten Antworten (erfundene Anschriften und Flurstuecke):
 *      Schema AdV „vereinfacht" (NW-Form), RP („Flur 25"), TH 1.0 (flurstnr), Berlin (eigenes Schema), BW (INSPIRE),
 *      Kennzeichen-Zerlegung, Lagebezeichnung (Abkuerzung, Nummernliste, Spanne), Punkt-im-Flurstueck im
 *      Landessystem (UTM 32/33), Punkt auf der Strasse -> Flurstueck der Anschrift, Verkehrsflaeche nie,
 *      weitere Flurstuecke derselben Anschrift als Vorschlag, Eigentuemerangaben fallen heraus,
 *      Laender ohne offenen Dienst -> Weg, Dienstausfall/Zeitlimit -> kein Wert, Zwischenspeicher.
 *   G  Gegenprobe: je eine Sicherung im Kern entfernt -> A muss rot werden.
 *   L  --live: echte Dienste NW und BB (nur lesend, zwei Punkte).
 * RC=0 sauber.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KERN = path.join(WURZEL, 'marktbericht/backend/src/lib/flurstueck.js');
const LIVE = process.argv.includes('--live');

function ring(F, lat, lon, zone, dx0, dy0, dx1, dy1) {
  const [x, y] = F.nachUtm(lat, lon, zone);
  const p = [[x + dx0, y + dy0], [x + dx1, y + dy0], [x + dx1, y + dy1], [x + dx0, y + dy1], [x + dx0, y + dy0]];
  return p.map((q) => q[0].toFixed(3) + ' ' + q[1].toFixed(3)).join(' ');
}
const mem = (inhalt, epsg, pos) => '<wfs:member><Flurstueck gml:id="x">' + inhalt
  + '<geometrie><gml:MultiSurface srsName="urn:ogc:def:crs:EPSG::' + epsg + '"><gml:surfaceMember><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>'
  + pos + '</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></gml:surfaceMember></gml:MultiSurface></geometrie></Flurstueck></wfs:member>';
const fc = (m) => '<?xml version="1.0"?><wfs:FeatureCollection>' + m.join('') + '</wfs:FeatureCollection>';

async function suite(F, log) {
  let rot = 0, gruen = 0;
  const ok = (was, b, ist) => { if (b) gruen++; else { rot++; log('  ROT ' + was + (ist !== undefined ? ' | ist: ' + ist : '')); } };
  const LAT = 52.1, LON = 8.6;   /* erfundener Punkt, Zone 32 */
  /* Hausflurstueck um den Punkt, Gartenflurstueck dahinter (gleiche Anschrift), Strasse davor, Nachbar */
  const nw = fc([
    mem('<flstkennz>05999900100123______</flstkennz><gemarkung>Musterfeld</gemarkung><gemaschl>059999</gemaschl><flur>001</flur><flstnrzae>123</flstnrzae><flaeche>650.0</flaeche><lagebeztxt>Musterstraße 7</lagebeztxt><tntxt>Wohnbaufläche;650</tntxt><eigentuemer>Erika Beispiel</eigentuemer>', 25832, ring(F, LAT, LON, 32, -10, -15, 15, 15)),
    mem('<flstkennz>05999900100124______</flstkennz><gemarkung>Musterfeld</gemarkung><gemaschl>059999</gemaschl><flur>001</flur><flstnrzae>124</flstnrzae><flaeche>828.0</flaeche><lagebeztxt>Musterstraße 7</lagebeztxt><tntxt>Gartenland;828</tntxt>', 25832, ring(F, LAT, LON, 32, -10, 15, 15, 45)),
    mem('<flstkennz>05999900100200______</flstkennz><gemarkung>Musterfeld</gemarkung><gemaschl>059999</gemaschl><flur>001</flur><flstnrzae>200</flstnrzae><flaeche>3000.0</flaeche><lagebeztxt>Musterstraße</lagebeztxt><tntxt>Straßenverkehr;3000</tntxt>', 25832, ring(F, LAT, LON, 32, -60, -30, 60, -15)),
    mem('<flstkennz>05999900100125______</flstkennz><gemarkung>Musterfeld</gemarkung><gemaschl>059999</gemaschl><flur>001</flur><flstnrzae>125</flstnrzae><flstnrnen>3</flstnrnen><flaeche>700.0</flaeche><lagebeztxt>Musterstraße 9</lagebeztxt><tntxt>Wohnbaufläche;700</tntxt>', 25832, ring(F, LAT, LON, 32, 15, -15, 40, 15)),
  ]);
  const p = F.flurstueckeAusAntwort(nw);
  ok('A1 vier Flurstücke gelesen', p.liste.length === 4, p.liste.length);
  const f0 = p.liste[0];
  ok('A1 Gemarkung, Nummer, Flur, Fläche, Lage, Nutzung', f0.gemarkung === 'Musterfeld' && f0.gemarkung_nr === '059999' && f0.flur === '1' && f0.nummer === '123' && f0.flaeche_qm === 650 && f0.lage === 'Musterstraße 7' && f0.nutzung === 'Wohnbaufläche', JSON.stringify(f0).slice(0, 160));
  ok('A1 Zähler/Nenner 125/3', p.liste[3].nummer === '125/3', p.liste[3].nummer);
  ok('A2 Eigentümerangabe fällt heraus (nur Feldliste)', !JSON.stringify(p.liste.map(({ _ringe, ...r }) => r)).includes('Erika'), '');

  const a = F.auswahl(p.liste, LAT, LON, { strasse: 'Musterstr.', hnr: '7' });
  ok('A3 Punkt im Hausflurstück → 123', a.treffer && a.treffer.nummer === '123' && a.grund === 'punkt', a.treffer && a.treffer.nummer);
  ok('A3 Gartenflurstück gleicher Anschrift als Vorschlag (124), Nachbar 125/3 nicht', a.weitere.length === 1 && a.weitere[0].nummer === '124', a.weitere.map((w) => w.nummer).join(','));
  /* Punkt auf der Strasse (20 m suedlich) */
  const [x0, y0] = F.nachUtm(LAT, LON, 32);
  const latS = LAT - 20 / 111200;
  const b = F.auswahl(p.liste, latS, LON, { strasse: 'Musterstraße', hnr: '7' });
  ok('A4 Punkt auf der Straße → Flurstück der Anschrift (größtes passendes)', b.treffer && b.grund === 'anschrift' && ['123', '124'].includes(b.treffer.nummer), b.treffer && b.treffer.nummer + ' ' + b.grund);
  const c = F.auswahl(p.liste, latS, LON, {});
  ok('A5 Punkt auf der Straße ohne Anschrift → kein Wert (Verkehrsfläche nie)', !c.treffer, c.treffer && c.treffer.nummer);
  const d = F.auswahl(p.liste, LAT, LON, { strasse: 'Andere Straße', hnr: '1' });
  ok('A6 Punkt im Flurstück einer anderen Anschrift → kein Wert', !d.treffer, d.treffer && d.treffer.nummer);
  ok('A7 UTM-Rechnung (Kontrollpunkt 52,0575/8,5284 → Bielefeld E 467.66x, N 5.767.5xx)', (() => { const [ex, ny] = F.nachUtm(52.0575061, 8.5284083, 32); return Math.abs(ex - 467665) < 40 && Math.abs(ny - 5767555) < 60; })(), F.nachUtm(52.0575061, 8.5284083, 32).map((v) => v.toFixed(0)).join('/'));
  void x0; void y0;

  /* Lagebezeichnung */
  ok('A8 Liste „Am Packhof 2, 4, 6" trifft 4', F.lagePasst('Am Packhof 2, 4, 6', 'Am Packhof', '4'), '');
  ok('A8 Spanne „Hauptstraße 3-7" trifft 5', F.lagePasst('Hauptstraße 3-7', 'Hauptstr.', '5'), '');
  ok('A8 mehrere Straßen mit „;"', F.lagePasst('Am Rathaus 1, 3; Ringweg 1', 'Ringweg', '1'), '');
  ok('A8 Gegenprobe: 14 ist nicht 4', !F.lagePasst('Am Packhof 14', 'Am Packhof', '4'), '');
  ok('A8 Gegenprobe: andere Straße', !F.lagePasst('Musterweg 7', 'Musterstraße', '7'), '');

  /* RP „Flur 25", TH 1.0 flurstnr, Berlin, BW */
  const rp = F.flurstueckeAusAntwort(fc([mem('<ave:flstkennz>079999025001610013__</ave:flstkennz><ave:gemarkung>Musterau</ave:gemarkung><ave:flur>Flur 25</ave:flur><ave:flstnrzae>161</ave:flstnrzae><ave:flstnrnen>13</ave:flstnrnen><ave:flaeche>0.48</ave:flaeche>', 25832, ring(F, LAT, LON, 32, -1, -1, 1, 1))]));
  ok('A9 RP „Flur 25" → 25, Nummer 161/13, Splitterfläche 0,5 m² bleibt sichtbar', rp.liste[0].flur === '25' && rp.liste[0].nummer === '161/13' && rp.liste[0].flaeche_qm === 0.5, JSON.stringify(rp.liste[0]).slice(0, 120));
  const th = F.flurstueckeAusAntwort(fc([mem('<ave:flstkennz>169999141000840000__</ave:flstkennz><ave:gemarkung>Musterstadt-Mitte</ave:gemarkung><ave:flur>141</ave:flur><ave:flurstnr>84</ave:flurstnr><ave:flaeche>2871</ave:flaeche>', 25832, ring(F, LAT, LON, 32, -1, -1, 1, 1))]));
  ok('A10 TH 1.0: flurstnr 84', th.liste[0].nummer === '84' && th.liste[0].flur === '141', th.liste[0].nummer);
  const be = F.flurstueckeAusAntwort('<wfs:FeatureCollection><wfs:member><alkis_flurstuecke:flurstuecke><alkis_flurstuecke:afl>7853.0</alkis_flurstuecke:afl><alkis_flurstuecke:fsko>11999911600419____</alkis_flurstuecke:fsko><alkis_flurstuecke:zae>419</alkis_flurstuecke:zae><alkis_flurstuecke:gmk>9999</alkis_flurstuecke:gmk><alkis_flurstuecke:namgmk>Musterkiez</alkis_flurstuecke:namgmk><alkis_flurstuecke:fln>116</alkis_flurstuecke:fln><alkis_flurstuecke:geom><gml:Polygon srsName="urn:ogc:def:crs:EPSG::25833"><gml:exterior><gml:LinearRing><gml:posList>' + ring(F, 52.48, 13.44, 33, -20, -20, 20, 20) + '</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></alkis_flurstuecke:geom></alkis_flurstuecke:flurstuecke></wfs:member></wfs:FeatureCollection>');
  ok('A11 Berlin: Gemarkung, Nr 119999, Flur 116, Flurstück 419', be.liste[0].gemarkung === 'Musterkiez' && be.liste[0].gemarkung_nr === '119999' && be.liste[0].flur === '116' && be.liste[0].nummer === '419', JSON.stringify(be.liste[0]).slice(0, 140));
  ok('A11 Berlin: Punkt im Flurstück (UTM 33)', F.auswahl(be.liste, 52.48, 13.44, {}).treffer === be.liste[0], '');
  const bw = F.flurstueckeAusAntwort('<wfs:FeatureCollection><wfs:member><cp:CadastralParcel><cp:areaValue uom="m2">4741</cp:areaValue><cp:geometry><gml:Polygon srsName="http://www.opengis.net/def/crs/EPSG/0/25832"><gml:exterior><gml:LinearRing><gml:posList>' + ring(F, 48.8, 9.2, 32, -20, -20, 20, 20) + '</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></cp:geometry><cp:label>119/13</cp:label><cp:nationalCadastralReference>08999900000119001300</cp:nationalCadastralReference></cp:CadastralParcel></wfs:member></wfs:FeatureCollection>');
  ok('A12 BW INSPIRE: 119/13, Gemarkungsnr 089999, keine Flur', bw.liste[0].nummer === '119/13' && bw.liste[0].gemarkung_nr === '089999' && !bw.liste[0].flur && bw.liste[0].flaeche_qm === 4741, JSON.stringify(bw.liste[0]).slice(0, 140));
  ok('A12 BW: Punkt im Flurstück', !!F.auswahl(bw.liste, 48.8, 9.2, {}).treffer, '');
  ok('A13 Kennzeichen 05285304700117______ → 052853 / 47 / 117', (() => { const k = F.kennzeichenTeile('05285304700117______'); return k.gemarkung_nr === '052853' && k.flur === '47' && k.zaehler === '117' && k.nenner === null; })(), JSON.stringify(F.kennzeichenTeile('05285304700117______')));
  ok('A14 Dienstfehler (ExceptionReport) → keine Liste', F.flurstueckeAusAntwort('<?xml version="1.0"?><ows:ExceptionReport/>').fehler === 'dienst_fehler', '');

  /* Gesamtablauf mit nachgebautem Netz */
  let n = 0;
  const holen = async (u) => { n++; return { ok: true, text: async () => nw, _u: u }; };
  const e = await F.flurstueckZurKoordinate(LAT, LON, { land: 'NW', strasse: 'Musterstraße', hnr: '7', holen });
  ok('A15 Ablauf NW: Treffer + Vorschlag, Quelle „amtliches Liegenschaftskataster", Vermerk, Lizenz', e.verfuegbar && e.flurstuecke.length === 2 && e.flurstuecke[0].rolle === 'treffer' && e.flurstuecke[1].rolle === 'gleiche_lage'
    && e.quelle.text === 'amtliches Liegenschaftskataster' && /NRW/.test(e.quelle.vermerk) && e.quelle.lizenz === 'dl-de/zero-2-0', JSON.stringify(e).slice(0, 200));
  ok('A15 keine Geometrie, kein Eigentümer im Ergebnis', !/_ringe|Erika|eigentuemer/.test(JSON.stringify(e)), '');
  ok('A15 Hinweis: mehrere Flurstücke, Grundbuch entscheidet', /Grundbuch/.test(e.hinweis || ''), e.hinweis);
  await F.flurstueckZurKoordinate(LAT, LON, { land: 'NW', strasse: 'Musterstraße', hnr: '7', holen });
  ok('A16 Zwischenspeicher: zweiter Abruf ohne Netz', n === 1, n);
  let u0 = '';
  await F.flurstueckZurKoordinate(LAT + 0.01, LON, { land: 'NW', holen: async (u) => { u0 = u; return { ok: true, text: async () => nw }; } });
  ok('A17 Anfrage im Landessystem EPSG:25832 mit Kasten in Metern', /BBOX=4\d{5}\.\d,5\d{6}\.\d,.*EPSG::25832/.test(u0), u0.slice(-90));
  await F.flurstueckZurKoordinate(52.4, 13.05, { land: 'BB', holen: async (u) => { u0 = u; return { ok: true, text: async () => fc([]) }; } });
  ok('A17 BB fragt in EPSG:25833', /EPSG::25833/.test(u0), u0.slice(-40));
  for (const L of ['BY', 'SL', 'HB', 'SH', 'ST']) {
    const z = await F.flurstueckZurKoordinate(LAT, LON, { land: L, holen: async () => { throw new Error('darf nicht fragen'); } });
    ok('A18 ' + L + ': kein offener Dienst, Weg (Grundbuch/Katasteramt)', !z.verfuegbar && z.grund === 'kein_offener_dienst' && /Grundbuch/.test(z.hinweis), z.grund);
  }
  const aus = await F.flurstueckZurKoordinate(LAT + 0.02, LON, { land: 'NW', holen: async () => { throw new Error('Zeitlimit'); } });
  ok('A19 Dienstausfall → kein Wert, Weg', !aus.verfuegbar && aus.grund === 'dienst_aus' && /Grundbuch/.test(aus.hinweis), aus.grund);
  const z500 = await F.flurstueckZurKoordinate(LAT + 0.03, LON, { land: 'NW', holen: async () => ({ ok: false, status: 503 }) });
  ok('A19 HTTP 503 → kein Wert', !z500.verfuegbar && z500.grund === 'dienst_aus', z500.grund);
  /* Misch-PLZ „NI,NW": NI liefert am Punkt nichts, NW den Treffer */
  const misch = await F.flurstueckZurKoordinate(LAT + 0.04, LON, { land: 'NI,NW', strasse: 'Musterstraße', hnr: '7', holen: async (u) => ({ ok: true, text: async () => (/nrw\.de/.test(u) ? nw.replace(/Musterstraße 7/g, 'Musterstraße 7') : fc([])) }) });
  ok('A20 Misch-PLZ NI,NW → Treffer aus NW', misch.verfuegbar && misch.land === 'NW', misch.land + ' ' + misch.grund);
  const misch2 = await F.flurstueckZurKoordinate(LAT + 0.05, LON, { land: 'BY,NW', holen: async () => ({ ok: true, text: async () => fc([]) }) });
  ok('A20 Misch-PLZ ohne Treffer → kein Wert, Hinweis des befragten Landes', !misch2.verfuegbar && misch2.grund === 'kein_treffer', misch2.grund);
  const ohneLand = await F.flurstueckZurKoordinate(LAT, LON, {});
  ok('A20 ohne Land → nicht raten', !ohneLand.verfuegbar && ohneLand.grund === 'land_unbekannt', ohneLand.grund);
  ok('A21 jeder offene Dienst führt Lizenz, Vermerk und Beleg', Object.values(F.FLURSTUECK_LAENDER).every((L) => L.lizenz && L.vermerk && L.lizenz_beleg && /^https:/.test(L.url)), '');
  return { rot, gruen };
}

const kernText = fs.readFileSync(KERN, 'utf8');
const F = await import(pathToFileURL(KERN).href);
const log = (s) => console.log(s);
console.log('flurstueck-pruefen · ' + path.relative(WURZEL, KERN));
const A = await suite(F, log);
console.log('A  ' + A.gruen + ' grün, ' + A.rot + ' rot');

/* G · Gegenprobe: je eine Sicherung entfernt -> A muss rot werden */
const MUT = [
  ['Feldliste umgangen (alle Elemente gelesen und durchgereicht)', [["'lagebeztxt', 'tntxt'];", "'lagebeztxt', 'tntxt', 'eigentuemer'];"], ["kennzeichen: kz ? String(kz)", "...roh, kennzeichen: kz ? String(kz)"]]],
  ['Verkehrsfläche zugelassen', "if (treffer && VERKEHR.test(treffer.nutzung || '') && !passend(treffer)) treffer = null;", ''],
  ['Zone 33 vergessen', "const ZONE33 = ['BE', 'BB', 'SN', 'MV'];", 'const ZONE33 = [];'],
  ['Nummernvergleich ungenau (Teilstring)', 'if (n === h) return true;', 'if (n.indexOf(h) >= 0) return true;'],
  ['Laender ohne Dienst fragen trotzdem', 'if (!LAENDER[L0]) {', 'if (false) {'],
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flst-'));
let gRot = 0;
for (const [name, alt, neu] of MUT) {
  const paare = Array.isArray(alt) ? alt : [[alt, neu]];
  if (!paare.every(([a]) => kernText.split(a).length === 2)) { console.log('  G ROT Anker fehlt oder doppelt: ' + name); gRot++; continue; }
  const datei = path.join(tmp, 'k' + Math.random().toString(36).slice(2) + '.mjs');
  fs.writeFileSync(datei, paare.reduce((t, [a, b]) => t.replace(a, b), kernText));
  let erg;
  try { erg = await suite(await import(pathToFileURL(datei).href), () => {}); } catch (e) { erg = { rot: 1 }; }
  if (erg.rot > 0) console.log('  G grün: „' + name + '" → ' + erg.rot + ' rot');
  else { console.log('  G ROT: „' + name + '" bleibt unbemerkt'); gRot++; }
}
fs.rmSync(tmp, { recursive: true, force: true });

let lRot = 0;
if (LIVE) {
  /* nur lesend, zwei Punkte: Bielefeld (Westerfeldstr. 140) und Potsdam (Friedrich-Ebert-Str. 79) */
  const l1 = await F.flurstueckZurKoordinate(52.0575061, 8.5284083, { land: 'NW', strasse: 'Westerfeldstraße', hnr: '140', fristMs: 15000 });
  const t1 = l1.verfuegbar && l1.flurstuecke[0];
  console.log('L  NW: ' + (t1 ? t1.gemarkung + ' Flur ' + t1.flur + ' Flurstück ' + t1.nummer + ', ' + t1.flaeche_qm + ' m²' : l1.grund));
  if (!(t1 && t1.gemarkung === 'Bielefeld' && t1.nummer)) lRot++;
  const l2 = await F.flurstueckZurKoordinate(52.40603, 13.05644, { land: 'BB', strasse: 'Friedrich-Ebert-Straße', hnr: '79', fristMs: 15000 });
  const t2 = l2.verfuegbar && l2.flurstuecke[0];
  console.log('L  BB: ' + (t2 ? t2.gemarkung + ' Flur ' + t2.flur + ' Flurstück ' + t2.nummer + ', ' + t2.flaeche_qm + ' m²' : l2.grund));
  if (!(t2 && t2.gemarkung === 'Potsdam')) lRot++;
}
const rc = (A.rot || gRot || lRot) ? 1 : 0;
console.log(rc ? 'RC=1 ROT' : 'RC=0 sauber');
process.exit(rc);
