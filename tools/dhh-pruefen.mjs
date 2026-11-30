#!/usr/bin/env node
/* tools/dhh-pruefen.mjs · D3 (30.11.2026) — Doppelhaushälfte, Zweifamilienhaus und Haus mit Einheiten
 * an den echten Kernen, ohne Datenbank und ohne GeoMap. RC=0 sauber.
 *
 *  A  Verfahrenswahl: EFH, ZFH, DHH, RH (Kürzel und Wort) führen den Sachwert (§ 6 Abs. 1 ImmoWertV).
 *     Vorher fielen „DHH" und „RH" aus der Marktbericht-App in „ohne feste Verfahrensregel".
 *  B  Vergleichsfaktor Minden-Lübbecke: Abschnitt 5.1.2 gilt nur für freistehende EZFH,
 *     Doppelhaushälfte und Reihenhaus bekommen ihn nicht (vorher über „haus" doch).
 *  C  Näherung der Vergleichsmiete: Haus als EINE Wohnung ab 180 m² rechnet mit der Zensus-Klasse
 *     unter 180 m², ausgewiesen als Ersatz. Wohnungen (haus=false) bleiben, wie sie waren.
 *  D  Fall Bückeburg (Zensus-Zeilen der Gemeinde 03257009, eingefroren 30.11.2026 aus Staging
 *     mb.zensus_werte): ZFH 195 m² mit 2 × 97,5 m² gegen „ganzes Haus" 195 m².
 *  E  Mapper: Doppelhaushälfte ohne Hausform bekommt NHK-Typ 2.xx, Reihenhaus bleibt ohne.
 *  F  Frontend-Listen: DHH/EFH dürfen Einheiten tragen (optional), MEA fasst nur die feste Liste an.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mb = (p) => pathToFileURL(path.join(wurzel, 'marktbericht/backend/src', p)).href;
let rot = 0;
const ok = (t) => console.log('  ok   ' + t);
const fehl = (t) => { rot++; console.log('  ROT  ' + t); };

const { fuehrendesVerfahren } = await import(mb('lib/verfahrenswahl.js'));
const { vergleichsfaktor } = await import(mb('lib/vergleichsfaktoren_nrw.js'));
const { naeherungFuer, naeherungParameter, istHausArt } = await import(mb('lib/mietspiegel/naeherung.js'));
const { DealPilotObjectMapper } = await import(mb('services/DealPilotObjectMapper.js'));

console.log('dhh-pruefen · D3');

/* A */
for (const a of ['EFH', 'ZFH', 'DHH', 'RH', 'dhh', 'rh', 'haus', 'Doppelhaushälfte', 'Reihenhaus']) {
  const r = fuehrendesVerfahren({ objektart: a });
  if (r && r.verfahren === 'sachwert') ok('A ' + a + ' führt den Sachwert'); else fehl('A ' + a + ' führt ' + (r && r.verfahren));
}
{ const r = fuehrendesVerfahren({ objektart: 'MFH' }); if (r.verfahren === 'ertragswert') ok('A Gegenprobe MFH führt den Ertragswert'); else fehl('A MFH führt ' + r.verfahren); }
{ const r = fuehrendesVerfahren({ objektart: 'ETW' }); if (r.verfahren !== 'sachwert') ok('A Gegenprobe ETW führt nicht den Sachwert'); else fehl('A ETW führt den Sachwert'); }

/* B */
const vf = (a) => vergleichsfaktor({ ags: '05770032', objektart: a, gemeinde: 'Lübbecke', baujahr: 1985, wohnflaeche_qm: 130, grundstuecksflaeche_qm: 600 });
for (const a of ['efh', 'zfh', 'haus']) { if (vf(a).verfuegbar) ok('B ' + a + ' bekommt den Faktor freistehender EZFH'); else fehl('B ' + a + ' ohne Faktor'); }
for (const a of ['dhh', 'Doppelhaushälfte', 'rh', 'Reihenhaus']) { if (!vf(a).verfuegbar) ok('B ' + a + ' bekommt den Faktor freistehender EZFH nicht'); else fehl('B ' + a + ' bekommt den Faktor freistehender EZFH'); }

/* C + D · eingefroren: Bückeburg, Stadt (03257009), Zensus 2022 Nettokaltmiete je m² */
const Z = [
  ['gesamt', 'INSGESAMT', '', 6.11],
  ['baujahr', 'BAU1970B1979', '1970 - 1979', 5.6],
  ['flaeche', 'WFL080B099', '80 - 99 m²', 5.78], ['flaeche', 'WFL100B119', '100 - 119 m²', 5.58],
  ['flaeche', 'WFL120B139', '120 - 139 m²', 5.36], ['flaeche', 'WFL140B159', '140 - 159 m²', 5.29],
  ['flaeche', 'WFL160B179', '160 - 179 m²', 5.04], ['flaeche', 'WFL180B199', '180 - 199 m²', 3.98],
  ['flaeche', 'WFL200BXXX', '200 m² und mehr', 3.85],
].map(([dimension, auspraegung, auspraegung_text, wert]) => ({ dimension, auspraegung, auspraegung_text, wert, gebiet_name: 'Bückeburg, Stadt' }));
const P = naeherungParameter();
const n = (wfl, haus) => naeherungFuer(P, Z, { baujahr: 1975, wfl, haus, ags: '03257009' });
const wo975 = n(97.5, true), wo975w = n(97.5, false);
if (wo975.qm > 0 && wo975.qm === wo975w.qm) ok('C Wohnung 97,5 m²: Haus oder nicht, gleiche Miete ' + wo975.qm + ' €/m²'); else fehl('C 97,5 m² weicht ab');
const g195h = n(195, true), g195w = n(195, false);
if (g195w.zensus.flaeche && /180/.test(g195w.zensus.flaeche.klasse)) ok('C Wohnung 195 m² bleibt in der Klasse 180 bis 199 (' + g195w.qm + ' €/m²)'); else fehl('C Wohnung 195 m² hat die Klasse gewechselt');
if (g195h.zensus.flaeche && /160/.test(g195h.zensus.flaeche.klasse) && g195h.zensus.flaeche.ersatz_fuer) ok('C Haus 195 m² als eine Wohnung: Klasse 160 bis 179 als Ersatz (' + g195h.qm + ' €/m²)'); else fehl('C Haus 195 m² ohne Ersatzklasse');
if (g195h.hinweise.some((h) => /Größenklasse/.test(h))) ok('C der Ersatz steht als Hinweis im Ergebnis'); else fehl('C Hinweis zum Ersatz fehlt');
if (g195h.qm > g195w.qm) ok('C Haus 195 m² liegt über der schwachen Klasse (' + g195h.qm + ' gegen ' + g195w.qm + ')'); else fehl('C Ersatz hebt die Miete nicht');
const g250h = n(250, true);
if (g250h.zensus.flaeche && /160/.test(g250h.zensus.flaeche.klasse)) ok('C Haus 250 m² (offene Klasse) ebenso'); else fehl('C Haus 250 m² ohne Ersatz');
const g170h = n(170, true);
if (g170h.zensus.flaeche && !g170h.zensus.flaeche.ersatz_fuer) ok('C Haus 170 m² bleibt in seiner eigenen Klasse'); else fehl('C Haus 170 m² wurde ersetzt');
const d2 = (wo975.qm * 97.5 * 2), dg = g195h.qm * 195;
console.log('       Fall Bückeburg ZFH 195 m²: 2 × 97,5 m² → ' + wo975.qm + ' €/m², ' + Math.round(d2) + ' €/Monat · ganzes Haus → ' + g195h.qm + ' €/m², ' + Math.round(dg) + ' €/Monat (vorher ' + g195w.qm + ' €/m²)');
if (wo975.qm > g195h.qm) ok('D zwei Wohnungen je m² über dem ganzen Haus, wie am Markt'); else fehl('D ganzes Haus je m² über zwei Wohnungen');
for (const a of ['EFH', 'ZFH', 'DHH', 'RH', 'haus', 'Doppelhaushälfte']) { if (istHausArt(a)) ok('C istHausArt ' + a); else fehl('C istHausArt ' + a + ' falsch'); }
for (const a of ['MFH', 'ETW', 'Wohnung', 'GESCH', '']) { if (!istHausArt(a)) ok('C istHausArt nicht ' + (a || '(leer)')); else fehl('C istHausArt ' + a + ' fälschlich Haus'); }

/* E */
const ri = (d) => DealPilotObjectMapper.reportInput({ data: Object.assign({ str: 'Musterweg', hnr: '1', plz: '32049', ort: 'Herford', wfl: '120', baujahr: '1975' }, d) });
{ const r = ri({ objart: 'DHH', nhk_geschosse: '1', nhk_dach: '1' }); if (r.nhk_typ === '2.11') ok('E DHH ohne Hausform → NHK 2.11'); else fehl('E DHH → ' + r.nhk_typ); }
{ const r = ri({ objart: 'DHH', nhk_haus: '1', nhk_geschosse: '1', nhk_dach: '1' }); if (r.nhk_typ === '1.11') ok('E eigene Hausform bleibt (1.11)'); else fehl('E eigene Hausform überschrieben: ' + r.nhk_typ); }
{ const r = ri({ objart: 'RH', nhk_geschosse: '1', nhk_dach: '1' }); if (r.nhk_typ == null) ok('E RH ohne Hausform bleibt offen (End- oder Mittelhaus entscheidet der Nutzer)'); else fehl('E RH geraten: ' + r.nhk_typ); }
{ const r = ri({ objart: 'EFH', nhk_geschosse: '1', nhk_dach: '1' }); if (r.nhk_typ == null) ok('E EFH ohne Hausform bleibt offen'); else fehl('E EFH geraten: ' + r.nhk_typ); }

/* F */
const me = fs.readFileSync(path.join(wurzel, 'frontend/js/mfh-einheiten.js'), 'utf8');
if (/ARTEN_EINHEITEN_OPTIONAL = \{ DHH: 1, EFH: 1 \}/.test(me)) ok('F DHH und EFH dürfen Einheiten tragen'); else fehl('F optionale Liste fehlt');
if (/var meaAnfassen = !!ARTEN_MIT_EINHEITEN\[art\]/.test(me)) ok('F Miteigentumsanteil fasst nur die feste Liste an'); else fehl('F MEA wird bei DHH angefasst');
if (/return artAktiv\(art\);/.test(me)) ok('F artMitEinheiten gilt bei DHH/EFH erst mit erfassten Einheiten'); else fehl('F artMitEinheiten ohne Einheiten-Bedingung');
const qc = fs.readFileSync(path.join(wurzel, 'frontend/quickcheck-app.html'), 'utf8');
if (/<option value="ZFH">Zweifamilienhaus<\/option>/.test(qc)) ok('F Quick-Check kennt ZFH'); else fehl('F Quick-Check ohne ZFH');
if (/_art === 'ZFH' && !\(_einh > 0\)\) _einh = 2/.test(qc)) ok('F Quick-Check: ZFH ohne Angabe = 2 Wohnungen'); else fehl('F ZFH ohne Wohnungsvorgabe');
const qcj = fs.readFileSync(path.join(wurzel, 'frontend/js/quick-check.js'), 'utf8');
if (/'DHH': 'DHH', 'RH': 'RH'/.test(qcj)) ok('F Übernahme Quick-Check → App behält DHH und RH'); else fehl('F Übernahme macht DHH/RH zum EFH');

/* G · Q4 (Marcel 30.11.2026): Modernisierungspunkte wirken auf die Naeherung (MM6) und der Quick-Check reicht sie durch.
   Fall Bückeburg, Wohnung 97,5 m², Baujahr 1975, mit 0, 8 und 14 Punkten nach Anlage 2 ImmoWertV. */
{
  const m = (p) => naeherungFuer(P, Z, { baujahr: 1975, wfl: 97.5, haus: false, ags: '03257009', mod_punkte: p });
  const g0 = m(0), g8 = m(8), g14 = m(14);
  console.log('       Fall Bückeburg 97,5 m² Bj 1975: 0 Pkt → ' + g0.qm + ' · 8 Pkt → ' + g8.qm + ' · 14 Pkt → ' + g14.qm + ' €/m² (Mittel)');
  if (g0.qm === wo975.qm && !g0.modernisierung) ok('G ohne Punkte bleibt alles wie bisher (' + g0.qm + ' €/m²)'); else fehl('G ohne Punkte weicht ab');
  if (g8.qm > g0.qm && g8.modernisierung && /Anlage 2/.test(g8.rechnung)) ok('G 8 Punkte heben die Miete (' + g8.modernisierung.stufe + ', + ' + g8.modernisierung.pct + ' %)'); else fehl('G 8 Punkte wirken nicht');
  if (g14.qm > g8.qm) ok('G 14 Punkte heben mehr als 8'); else fehl('G 14 Punkte nicht über 8');
}
{
  const qcs = qc.replace(/\r\n/g, '\n');
  if (/function _qcModPunkte\(i\)/.test(qcs) && /mb\.herkunft === 'eigene' \|\| mb\.herkunft === 'zustand' \|\| mb\.herkunft === 'abgeleitet'/.test(qcs)) ok('G Quick-Check nimmt nur echte Angaben (eigene, Zustand, Ableitung)'); else fehl('G Quick-Check: Herkunftsregel der Punkte fehlt');
  if (/'&mod_punkte=' \+ mp/.test(qcs)) ok('G Quick-Check übergibt mod_punkte an die Route'); else fehl('G Quick-Check übergibt mod_punkte nicht');
  if (/_qcMsFuer\(_ags, bjQ, _wflE, _art, _qcModPunkte\(i\)\)/.test(qcs)) ok('G Quick-Check ruft die Mietkette mit den Punkten'); else fehl('G Mietkette ohne Punkte gerufen');
  if (/\+ '\|' \+ mp;/.test(qcs)) ok('G Zwischenspeicher trennt nach Punkten'); else fehl('G Zwischenspeicher mischt Punkte');
}

console.log(rot ? 'ROT: ' + rot + ' Befund(e) · RC=1' : 'RC=0 sauber');
process.exit(rot ? 1 : 0);
