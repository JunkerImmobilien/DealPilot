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
/* pruefer-1207h · der echte Kern der Abfrage (v6510d msFlaechePaare) */
const _dhhKern = (await import('module')).createRequire(import.meta.url)(path.join(wurzel, 'frontend/js/mietpotenzial-kern.js'));
const ok = (t) => console.log('  ok   ' + t);
const fehl = (t) => { rot++; console.log('  ROT  ' + t); };
/* D6 · 30.11.2026 · bewusst offene Punkte (tools/dhh-pruefen-offen.json): ein Befund mit Kennung, die dort steht, zählt
   nicht rot, solange die Frist nicht abgelaufen ist. Nach Ablauf wieder ROT, damit nichts liegen bleibt.
   Ein Rot, das immer rot ist, wird nicht mehr gelesen (CLAUDE.md, gold-audit). */
const OFFEN = (() => { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'dhh-pruefen-offen.json'), 'utf8')).offen || []; } catch (e) { return []; } })();
const fehlOffen = (kennung, t) => {
  const o = OFFEN.find((x) => x && x.kennung === kennung);
  if (o && o.bis && new Date(o.bis + 'T23:59:59Z') >= new Date()) { console.log('  OFFEN ' + t + ' · bewusst offen seit ' + o.seit + ' bis ' + o.bis + ' (' + o.grund + ')'); return; }
  fehl(t + (o ? ' · Frist der offenen Liste abgelaufen (' + o.bis + ')' : ''));
};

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
].map(([dimension, auspraegung, auspraegung_text, wert]) => ({ dimension, auspraegung, auspraegung_text, wert, gebiet_name: 'Bückeburg, Stadt' }))
  /* R7 · Größenklassen des Kreises Schaumburg (03257), eingefroren 30.11.2026 aus Staging mb.zensus_werte (4000W-0009) */
  .concat([['WFL140B159', '140 - 159 m²', 4.75], ['WFL160B179', '160 - 179 m²', 4.52], ['WFL180B199', '180 - 199 m²', 4.01], ['WFL200BXXX', '200 m² und mehr', 3.78]]
    .map(([auspraegung, auspraegung_text, wert]) => ({ ebene: 'kreis', dimension: 'flaeche', auspraegung, auspraegung_text, wert, gebiet_name: 'Schaumburg' })));
const P = naeherungParameter();
const n = (wfl, haus) => naeherungFuer(P, Z, { baujahr: 1975, wfl, haus, ags: '03257009' });
const wo975 = n(97.5, true), wo975w = n(97.5, false);
if (wo975.qm > 0 && wo975.qm === wo975w.qm) ok('C Wohnung 97,5 m²: Haus oder nicht, gleiche Miete ' + wo975.qm + ' €/m²'); else fehl('C 97,5 m² weicht ab');
const g195h = n(195, true), g195w = n(195, false);
if (g195w.zensus.flaeche && /180/.test(g195w.zensus.flaeche.klasse)) ok('C Wohnung 195 m² bleibt in der Klasse 180 bis 199 (' + g195w.qm + ' €/m²)'); else fehl('C Wohnung 195 m² hat die Klasse gewechselt');
/* R7 · Niveau der Gemeinde (160 bis 179: 5,04) × Größenverhältnis des Kreises (180-199 zu 160-179: 4,01/4,52 = 0,887) = 4,4713 */
const e195 = g195h.zensus.flaeche && g195h.zensus.flaeche.ersatz;
if (e195 && /160/.test(e195.niveau_klasse) && e195.kreis_verhaeltnis === 0.887 && g195h.zensus.flaeche.wert === 4.4713 && /180/.test(g195h.zensus.flaeche.klasse)) ok('C R7 Haus 195 m² als eine Wohnung: 5,04 × Kreis 0,887 = 4,4713 (' + g195h.qm + ' €/m²)'); else fehl('C R7 Haus 195 m²: ' + JSON.stringify(g195h.zensus.flaeche));
{ const umgekehrt = naeherungFuer(P, Z.slice().reverse(), { baujahr: 1975, wfl: 150, haus: false, ags: '03257009' }), soll150 = naeherungFuer(P, Z.filter((r) => r.ebene !== 'kreis'), { baujahr: 1975, wfl: 150, haus: false, ags: '03257009' });
  if (umgekehrt.qm === soll150.qm) ok('C R7 Kreiszeilen zählen nie als Gemeinde (auch wenn sie zuerst kommen)'); else fehl('C R7 Kreiszeile als Gemeinde gelesen: ' + umgekehrt.qm + ' statt ' + soll150.qm); }
if (g195h.hinweise.some((h) => /Größeneffekt aus dem Kreis/.test(h))) ok('C R7 Hinweis nennt Niveau der Gemeinde und Größeneffekt des Kreises'); else fehl('C R7 Hinweis ohne Kreis');
{ const ohneKreis = naeherungFuer(P, Z.filter((r) => r.ebene !== 'kreis'), { baujahr: 1975, wfl: 195, haus: true, ags: '03257009' });
  if (ohneKreis.zensus.flaeche && !ohneKreis.zensus.flaeche.ersatz && ohneKreis.qm === g195w.qm) ok('C R7 ohne Kreiszeilen kein Ersatz, eigene Klasse der Gemeinde'); else fehl('C R7 ohne Kreis: ' + JSON.stringify(ohneKreis.zensus.flaeche)); }
{ const hoch = Z.map((r) => r.ebene === 'kreis' && /180/.test(r.auspraegung_text) ? Object.assign({}, r, { wert: 5.2 }) : r);
  const h = naeherungFuer(P, hoch, { baujahr: 1975, wfl: 195, haus: true, ags: '03257009' });
  if (h.zensus.flaeche && h.zensus.flaeche.ersatz && h.zensus.flaeche.ersatz.kreis_verhaeltnis === 1 && h.zensus.flaeche.wert === 5.04) ok('C R7 Kreisverhältnis über 1 wird auf 1,0 begrenzt'); else fehl('C R7 Begrenzung fehlt: ' + JSON.stringify(h.zensus.flaeche)); }
if (g195h.hinweise.some((h) => /Größenklasse/.test(h))) ok('C der Ersatz steht als Hinweis im Ergebnis'); else fehl('C Hinweis zum Ersatz fehlt');
if (g195h.qm > g195w.qm) ok('C Haus 195 m² liegt über der schwachen Klasse (' + g195h.qm + ' gegen ' + g195w.qm + ')'); else fehl('C Ersatz hebt die Miete nicht');
const g250h = n(250, true);
if (g250h.zensus.flaeche && g250h.zensus.flaeche.ersatz && g250h.zensus.flaeche.ersatz.kreis_verhaeltnis === 0.836) ok('C R7 Haus 250 m² (offene Klasse): Kreis 200+ zu 160-179 = 0,836'); else fehl('C R7 Haus 250 m²: ' + JSON.stringify(g250h.zensus.flaeche));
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
if (/'&wfl_objekt=' \+ fl \+ \(eh > 0 \? '&einheiten=' \+ eh : ''\)/.test(qc.replace(/\r\n/g, '\n'))) ok('F Quick-Check schickt Objektfläche und Wohnungen, die Regel steht im Backend (D4)'); else fehl('F Quick-Check teilt die Fläche selbst');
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
  /* release-1207 · seit v6090 stehen Punkte-Regel und Mietspiegel-Anfrage in js/qc-auswertung.js (modPunkte, mietspiegelAnfrage), die Seite ruft sie */
  const qcs = qc.replace(/\r\n/g, '\n') + '\n' + fs.readFileSync(path.join(wurzel, 'frontend/js/qc-auswertung.js'), 'utf8').replace(/\r\n/g, '\n');
  if (/function (_qcModPunkte\(i\)|modPunkte\(mb\))/.test(qcs) &&/mb\.herkunft === 'eigene' \|\| mb\.herkunft === 'zustand' \|\| mb\.herkunft === 'abgeleitet'/.test(qcs)) ok('G Quick-Check nimmt nur echte Angaben (eigene, Zustand, Ableitung)'); else fehl('G Quick-Check: Herkunftsregel der Punkte fehlt');
  if (/'&mod_punkte=' \+ mp/.test(qcs)) ok('G Quick-Check übergibt mod_punkte an die Route'); else fehl('G Quick-Check übergibt mod_punkte nicht');
  if (/_qcMsFuer\(_ags, bjQ, wfl, _art, _qcModPunkte\(i\), _einh\)|_qcMsFuer\(anf\.ags, anf\.bj, anf\.wfl, anf\.objart, anf\.mod_punkte, anf\.einheiten\)/.test(qcs)) ok('G Quick-Check ruft die Mietkette mit den Punkten'); else fehl('G Mietkette ohne Punkte gerufen');
  if (/\+ '\|' \+ mp \+ '\|' \+ eh;/.test(qcs)) ok('G Zwischenspeicher trennt nach Punkten und Wohnungen'); else fehl('G Zwischenspeicher mischt Punkte');
}

/* H · D4 (30.11.2026, Prüfbericht zu D3): EINE Regel für die Wohnungszahl und die Verdrahtung bis in Route, Wertkern,
   App und Quick-Check. Die vier Stellen, deren Entfernen der Prüfer vorher nicht bemerkte, sind hier rot. */
{
  const NS = await import(mb('lib/mietspiegel/naeherung.js'));
  const { vergleichsmieteWohnung } = await import(mb('lib/mietanker.js'));
  const W = NS.wohnungszahl, HE = NS.hausAlsEineWohnung, WQ = NS.wohnungQuery;
  if (typeof W === 'function' && typeof HE === 'function' && typeof WQ === 'function') ok('H Regel wohnungszahl, hausAlsEineWohnung, wohnungQuery vorhanden'); else fehl('H Regel fehlt');
  const t = [['ZFH', null, 2], ['zfh', '', 2], ['ZFH', 3, 3], ['DHH', null, 1], ['DHH', 2, 2], ['EFH', null, 1], ['Einfamilienhaus mit Einliegerwohnung', null, 2], ['RH', 6, 1], ['ETW', 4, 1], ['MFH', 6, 6]];
  for (const [a, e, soll] of t) { const r = W(a, e); if (r === soll) ok('H wohnungszahl(' + a + ', ' + e + ') = ' + soll); else fehl('H wohnungszahl(' + a + ', ' + e + ') = ' + r + ' statt ' + soll); }
  if (!HE('ZFH', null) && HE('DHH', null) && !HE('DHH', 2) && !HE('EFH', 2) && HE('RH', 6) && !HE('MFH', 1)) ok('H Haus-Regel nur bei einer Wohnung'); else fehl('H Haus-Regel falsch');
  const q1 = WQ({ objektart: 'ZFH', wfl_objekt: '195' }), q2 = WQ({ objektart: 'DHH', wfl_objekt: '200' }), q3 = WQ({ objektart: 'DHH', wfl: '190', einheiten: '2' });
  if (Number(q1.wfl) === 97.5 && q1.haus === false) ok('H Route teilt ZFH 195 m² ohne Angabe in 2 × 97,5 m²'); else fehl('H ZFH: wfl ' + q1.wfl + ' haus ' + q1.haus);
  if (Number(q2.wfl) === 200 && q2.haus === true) ok('H DHH 200 m² ohne Einheiten = ein Haus'); else fehl('H DHH ganz: ' + q2.wfl + ' ' + q2.haus);
  if (Number(q3.wfl) === 190 && q3.haus === false) ok('H DHH mit 2 Einheiten: Wohnung 190 m² ohne Haus-Regel'); else fehl('H DHH mit Einheiten: haus ' + q3.haus);
  /* eine Antwort, eine Miete: Näherung und Vergleichsmiete der Wohnung aus derselben normalisierten Abfrage */
  const qn200 = Object.assign({ baujahr: '1975' }, WQ({ objektart: 'ZFH', wfl_objekt: '200', einheiten: '2' }));
  const satz = { ags: '03257009', werte_verfuegbar: false };
  await NS.mietspiegelMitNaeherung(satz, qn200, async () => Z, P);
  const vw = vergleichsmieteWohnung({ ags: '03257009', naeherung_param: P, zensus_zeilen: Z, baujahr: '1975', haus: qn200.haus, objektart: 'ZFH', signale: {} }, Number(qn200.wfl));   /* D9 · der Wertkern trägt die Objektart (mietanker_kontext) */
  if (satz.naeherung && vw && satz.naeherung.qm === vw.mittel) ok('H ZFH 200 m², 2 Wohnungen: Näherung und Vergleichsmiete der Wohnung gleich (' + vw.mittel + ' €/m²)'); else fehl('H zwei Mieten in einer Antwort: ' + (satz.naeherung && satz.naeherung.qm) + ' gegen ' + (vw && vw.mittel));
  /* Fall Bückeburg auf allen fünf Wegen dieselbe Vergleichsmiete (Mittel) */
  const viaRoute = async (q) => { const s2 = { ags: '03257009', werte_verfuegbar: false }; await NS.mietspiegelMitNaeherung(s2, Object.assign({ baujahr: '1975' }, WQ(q)), async () => Z, P); return s2.naeherung && s2.naeherung.qm; };
  const viaKern = (art, units) => { const u = W(art, units); const r = vergleichsmieteWohnung({ ags: '03257009', naeherung_param: P, zensus_zeilen: Z, baujahr: '1975', haus: HE(art, units), objektart: art, signale: {} }, 195 / u);   /* D9 · mit Objektart wie mietanker_kontext */ return r && r.mittel; };
  const wege = [
    ['Quick-Check (ZFH, keine Angabe)', await viaRoute({ objektart: 'ZFH', wfl_objekt: '195' })],
    ['App ohne erfasste Einheiten (wfl_objekt)', await viaRoute({ objektart: 'ZFH', wfl_objekt: '195', einheiten: '' })],
    ['Marktbericht aus der App ohne Einheiten', viaKern('zfh', null)],
    ['Deal-Check ohne Wohnungszahl', viaKern('zfh', null)],
    ['Marktbericht-App (ZFH mit 2)', viaKern('zfh', 2)],
  ];
  console.log('       Bückeburg ZFH 195 m², Bj 1975, Vergleichsmiete (Mittel) je Weg:');
  wege.forEach((w) => console.log('         ' + w[0].padEnd(44) + (w[1] != null ? String(w[1]).replace('.', ',') + ' €/m²' : '–')));
  const menge = new Set(wege.map((w) => w[1]));
  if (menge.size === 1 && wege[0][1] > 0) ok('H Bückeburg: alle fünf Wege ' + wege[0][1] + ' €/m²'); else fehl('H Bückeburg: Wege weichen ab ' + [...menge].join(' / '));
  /* Verdrahtung im echten Code (Text, rot sobald entfernt) */
  const rd = (p) => fs.readFileSync(path.join(wurzel, p), 'utf8').replace(/\r\n/g, '\n');
  const api = rd('marktbericht/backend/src/routes/api.js'), kx = rd('marktbericht/backend/src/lib/mietanker_kontext.js'), cc = rd('marktbericht/backend/src/services/CrossCheckService.js'), ro = rd('marktbericht/backend/src/services/ReportOrchestrator.js');
  const nzs = rd('marktbericht/backend/src/lib/mietspiegel/naeherung.js'), pz = rd('frontend/js/potenzial.js'), dmb = rd('frontend/js/dealpilot-mb.js'), oaf = rd('frontend/js/objektart-felder.js'), qcj2 = rd('frontend/js/quick-check.js');
  /* MT3 (01.12.2026) · die Route ruft mietspiegelAntwort(req.query), die Normalisierung steht dort */
  const aseg = api.slice(api.indexOf('async function mietspiegelAntwort('), api.indexOf("router.get('/mietspiegel', async"));
  const rseg = api.slice(api.indexOf("router.get('/mietspiegel', async"), api.indexOf('// landing-dealcheck-5'));
  const pr = [
    [/const qn = msWohnungQuery\(query\);/.test(aseg) && /haus: qn\.haus,/.test(aseg) && !/query\.(wfl|baujahr|haus)\b/.test(aseg) && /mietspiegelAntwort\(req\.query\)/.test(rseg), 'Route /mietspiegel rechnet nur mit der normalisierten Abfrage'],
    [/haus: q\.haus != null \? !!q\.haus : hausAlsEineWohnung\(q\.objektart, q\.einheiten\)/.test(nzs), 'Route-Näherung: haus nur bei einer Wohnung'],
    [/haus: hausAlsEineWohnung\(ref\.property_subtype \|\| ref\.property_type, ref\.units\)/.test(kx), 'Wertkern-Kontext: haus nach derselben Regel'],
    [/const u = msWohnungszahl\(ref\.property_subtype \|\| ref\.property_type, ref\.units\)/.test(cc), 'Wertkern: Wohnungsgröße nach derselben Regel'],
    [/property_subtype: input\.property_subtype/.test(ro), 'Orchestrator reicht die Hausart weiter'],
    /* pruefer-1207h · seit v6510d bildet der Kern msFlaechePaare die Abfrage (App und Connector), potenzial.js ruft ihn mit ganz */
    [/msGanzesObjekt\(fl\)/.test(pz) && /K\.msFlaechePaare\(\{ fl: fl, ganz: ganz,/.test(pz) && JSON.stringify(_dhhKern.msFlaechePaare({ fl: 195, ganz: true, einheiten_objekt: 2 })) === '[["wfl_objekt","195"],["einheiten","2"]]', 'App schickt die Objektfläche ohne erfasste Einheiten'],
    [/EFH:\s+\{ passt: \[[^\]]*'einheiten'/.test(oaf) && /DHH:\s+\{ passt: \[[^\]]*'einheiten'/.test(oaf), 'Formular zeigt Wohnungen bei EFH und DHH (F1)'],
    [/_ME\.artErlaubt\(art\)/.test(dmb), 'Bericht bekommt Einheiten nur bei passender Objektart (R5)'],
    [/einheiten:\s+n\('qc_einheiten'\)/.test(qcj2) && /set\('einheiten', String\(Math\.round\(snapshot\.einheiten\)\)\)/.test(qcj2) && /sel\.dispatchEvent\(new Event\('change'/.test(qcj2), 'Übernahme Quick-Check → App: Wohnungen und change-Ereignis'],
  ];
  pr.forEach(([b, t2]) => (b ? ok('H ' + t2) : fehl('H ' + t2)));
  /* R2 · Ersatz im Etikett */
  const vErs = vergleichsmieteWohnung({ ags: '03257009', naeherung_param: P, zensus_zeilen: Z, baujahr: '1975', haus: true, signale: {} }, 195);
  if (vErs && vErs.ersatz && /ersetzt/.test(vErs.etikett) && /Größeneffekt aus dem Kreis/.test(vErs.herkunft)) ok('H Ersatz steht im Etikett und in der Herkunft'); else fehl('H Ersatz nicht im Etikett: ' + (vErs && vErs.etikett));
  if (!/sehr wenigen Wohnungen/.test(nzs)) ok('H Hinweistext ohne ungemessene Behauptung'); else fehl('H Hinweistext behauptet ungemessen');
}

/* I · D5 (30.11.2026, zweiter Prüfbericht zu D3/D4): Verwaltung je Wohngebäude auch mit Kürzel, amtliche Mietpreisübersicht
   je Wohnung, App mit einer erfassten Einheit, Haus-Check und Landing mit Objektart, Wohnung nie geteilt, Fehleingabe
   „Haus mit mehr als 3 Wohnungen“, Einliegerwohnung im Mapper, die Wege Deal-Check und Marktbericht-App über den echten
   Eingang (mbEingabe bzw. Rohwerte der Marktbericht-App → Mapper → Regel → Kern). Jede Zeile wird rot, sobald die
   Verdrahtung fehlt (Gegenprobe im Commit-Text). */
{
  const NS = await import(mb('lib/mietspiegel/naeherung.js'));
  const { vergleichsmieteWohnung } = await import(mb('lib/mietanker.js'));
  const { ErtragswertService } = await import(mb('services/ErtragswertService.js'));
  const M = await import(mb('lib/mietmodell_nrw.js'));
  const W = NS.wohnungszahl, HE = NS.hausAlsEineWohnung;
  const rd = (p) => fs.readFileSync(path.join(wurzel, p), 'utf8').replace(/\r\n/g, '\n');
  /* R3 und Fehleingabe */
  const t = [['wohnung', 12, 1], ['Wohnung', 3, 1], ['whg', 2, 1], ['EFH', 6, 1], ['DHH', 5, 1], ['ZFH', 4, 2], ['EFH', 3, 3], ['MFH', 6, 6], ['Einfamilienhaus mit Einliegerwohnung', null, 2]];
  for (const [a, e, soll] of t) { const r = W(a, e); if (r === soll) ok('I wohnungszahl(' + a + ', ' + e + ') = ' + soll); else fehl('I wohnungszahl(' + a + ', ' + e + ') = ' + r + ' statt ' + soll); }
  /* F1 · Verwaltung am echten Ertragswert-Kern, Eingabe wie aus der Marktbericht-App (Kürzel) und aus der App („haus“) */
  const verw = (oa, we) => { const r = ErtragswertService.ertragswert({ objektart: oa, baujahr: 1975, wohnflaeche_qm: 195, anzahl_we: we, stichtag_jahr: 2026,
    miete_markt_jahr: 5.95 * 195 * 12, lzs_pct: 2.5, rnd_jahre: 30, gnd_jahre: 80 }, { vollstaendig: true, wert: 60000, quelle: {} });
    const v = (r.staffel || []).find((x) => /Verwaltung/.test(x.pos || '')); return v ? v.wert : null; };
  const vHaus = verw('haus', 2), vZfh = verw('ZFH', 2), vDhh = verw('DHH', 2), vEfh = verw('EFH', 2), vMfh = verw('MFH', 2), vZ3 = verw('ZFH', 3), vEfh5 = verw('EFH', 5);
  if (vHaus > 0 && vZfh === vHaus && vDhh === vHaus && vEfh === vHaus) ok('I F1 Verwaltung je Wohngebäude: haus/ZFH/DHH/EFH mit 2 WE je ' + vHaus + ' €'); else fehl('I F1 Verwaltung: haus ' + vHaus + ' ZFH ' + vZfh + ' DHH ' + vDhh + ' EFH ' + vEfh);
  const vMfh3 = verw('MFH', 3);
  /* R7 · MFH mit genau 2 WE = Zweifamilienhaus (§ 181 Abs. 2 BewG, Anlage 3 I.1): einmal; ab 3 je Wohnung */
  if (vMfh === vHaus && vMfh3 === 3 * vHaus && vZ3 === 3 * vHaus && vEfh5 === vHaus) ok('I F1/R7 MFH 2 WE einmal (Zweifamilienhaus), MFH 3 und Haus mit 3 WE je Wohnung, EFH mit 5 (Fehleingabe) einmal'); else fehl('I F1/R7 MFH2 ' + vMfh + ' MFH3 ' + vMfh3 + ' ZFH3 ' + vZ3 + ' EFH5 ' + vEfh5);
  /* F3 · amtliche Mietpreisübersicht staffelt nach Wohnungsgröße: Hüllhorst Bj 1975 */
  const a975 = M.marktmiete({ gemeinde: 'Hüllhorst', baujahr: 1975, wohnflaeche_qm: 97.5, wohnlage: 'mittel', stichtag_jahr: 2026 });
  const a195 = M.marktmiete({ gemeinde: 'Hüllhorst', baujahr: 1975, wohnflaeche_qm: 195, wohnlage: 'mittel', stichtag_jahr: 2026 });
  console.log('       Hüllhorst Bj 1975 amtlich: Wohnung 97,5 m² → ' + (a975 && a975.miete_qm) + ' · ganzes Haus 195 m² → ' + (a195 && a195.miete_qm) + ' €/m²');
  const ro = rd('marktbericht/backend/src/services/ReportOrchestrator.js');
  if (/const _d5N = [^\n]*_d5Wohnungszahl\(_d5Art, ref\.units\)/.test(ro) && /else _wflAmt = Number\(ref\.living_area\) \/ _d5N;/.test(ro) && a975 && a975.miete_qm === 4.73)
    ok('I F3 amtliche Übersicht teilt ZFH/DHH/EFH mit Einheiten nach derselben Regel (ZFH 2 × 97,5 m² → 4,73 €/m²)'); else fehl('I F3 amtliche Übersicht nur beim MFH geteilt');
  /* F4 · App mit genau einer erfassten Einheit schickt einheiten=1 */
  const pz = rd('frontend/js/potenzial.js');
  if (/einheiten_erfasst: _nE/.test(pz) && JSON.stringify(_dhhKern.msFlaechePaare({ fl: 97.5, ganz: false, einheiten_erfasst: 1 })) === '[["wfl","97.5"],["einheiten","1"]]' && JSON.stringify(_dhhKern.msFlaechePaare({ fl: 97.5, ganz: false, einheiten_erfasst: 0 })) === '[["wfl","97.5"]]') ok('I F4 App schickt einheiten auch bei genau einer erfassten Einheit'); else fehl('I F4 App lässt einheiten=1 weg');
  /* R2 · Haus-Check und Landing-Schnellcheck mit Objektart */
  const ms = rd('backend/src/routes/marketStats.js') + '\n' + rd('backend/src/services/hausCheckMiete.js'), ek = rd('frontend/js/eigennutzer-kern.js');   /* D8 · vglAus liegt in services/hausCheckMiete.js */
  if (/'&wfl_objekt=' \+ wfl \+ '&objektart=' \+ oa/.test(ms) && /haus_regel_enthalten: hausRegel/.test(ms) && /vglAus\(ms, bj, wfl, modP, istHaus\)/.test(ms)) ok('I R2 Schnellcheck reicht Objektart, Wohnungen und Objektfläche an die Route'); else fehl('I R2 Schnellcheck ohne Objektart');
  if (/'&objektart=' \+ String\(opt\.objektart\)\.toLowerCase\(\)/.test(ek) && ek.includes('hauszuschlag_pct: e.hauszuschlag_pct != null ? e.hauszuschlag_pct : 0,') && ek.includes('d.hausZuschlagPct = ')) ok('I R2 Haus-Check schickt die Objektart und rechnet mit der Haus-Regel der Route (D7, kein eigener Zuschlag)'); else fehlOffen('R2-hauscheck', 'I R2 Haus-Check ohne Objektart oder doppelter Zuschlag');
  const aufr = ['frontend/js/eigennutzer-app.js', 'frontend/landing/haus-check-kauf.js', 'frontend/landing/haus-check-landing.js'].filter((p) => !/objektart: e\.objektart[ ,}]/.test(rd(p)));   /* D10 · danach darf ort folgen */
  if (!aufr.length) ok('I R2 alle drei Haus-Check-Aufrufer geben die Objektart mit'); else fehlOffen('R2-hauscheck', 'I R2 ohne Objektart: ' + aufr.join(', '));
  /* Mapper · Einliegerwohnung */
  const rE = ri({ objart: 'Einfamilienhaus mit Einliegerwohnung', wfl: '195' });
  if (rE.units === 2) ok('I Mapper: Einfamilienhaus mit Einliegerwohnung ohne Angabe = 2 Wohnungen'); else fehl('I Mapper Einlieger: units ' + rE.units);
  /* Quick-Check-Verdrahtung (Prüfer 2: unbewacht) */
  const qcs = qc.replace(/\r\n/g, '\n') + '\n' + rd('frontend/js/qc-auswertung.js').replace(/\r\n/g, '\n'), qb = rd('frontend/js/qc-bridge.js'), mfh = rd('frontend/js/mfh-einheiten.js'), bwk = rd('frontend/js/bwk-profil.js');
  if (/\['qc_einheiten', ''\]/.test(qb)) ok('I Träger qc_einheiten in qc-bridge.js'); else fehl('I qc-bridge ohne qc_einheiten');
  if (/\{ id: 'einheiten', required: false \}/.test(qcs)) ok('I Feld einheiten in den FIELDS des Quick-Checks'); else fehl('I FIELDS ohne einheiten');
  if (/if \(!\/\^\(MFH\|ZFH\|DHH\|EFH\)\$\/\.test\(_art\)\) _einh = 0;/.test(qcs)) ok('I Quick-Check: Reihenhaus ohne alte Wohnungszahl'); else fehl('I Quick-Check: _einh beim RH');
  if (/if \(meaBox && !meaAnfassen && meaBox\.style\.display === 'none'\) meaBox\.style\.display = '';/.test(mfh)) ok('I MEA-Box nach Wechsel ZFH → DHH wieder frei'); else fehl('I MEA-Box bleibt versteckt');
  if (/function verwEinheiten\(a, einheiten, objart\)/.test(bwk) && /we = verwEinheiten\(a, o\.einheiten, o\.objart\)/.test(bwk) && /einheiten = verwEinheiten\(a, we, o\.objart\)/.test(bwk)) ok('I App-BWK: Verwaltung nach derselben Regel wie der Marktbericht'); else fehl('I App-BWK eigene Regel');
  /* echte Wege Bückeburg: Deal-Check (mbEingabe → Mapper) und Marktbericht-App (Rohwerte ZFH, 2) */
  const { createRequire } = await import('module');
  const req = createRequire(pathToFileURL(path.join(wurzel, 'backend/src/services/x.js')).href);
  let dcMiete = null;
  try {
    const EC = req(path.join(wurzel, 'backend/src/services/einzelcheck.js'));
    const eb = EC.mbEingabe({ art: 'ZFH', wfl: 195, bj: 1975, plz: '31675', ort: 'Bückeburg', kp: 300000 });
    const ref = DealPilotObjectMapper.reportInput({ data: eb.dealpilot });
    const art = ref.property_subtype || ref.property_type, u = W(art, ref.units);
    const v = vergleichsmieteWohnung({ ags: '03257009', naeherung_param: P, zensus_zeilen: Z, baujahr: '1975', haus: HE(art, ref.units), signale: {} }, 195 / u);
    dcMiete = v && v.mittel;
  } catch (e) { console.log('       Deal-Check-Weg nicht ladbar: ' + e.message.slice(0, 120)); }
  const mbaU = W('ZFH', 2), mbaV = vergleichsmieteWohnung({ ags: '03257009', naeherung_param: P, zensus_zeilen: Z, baujahr: '1975', haus: HE('ZFH', 2), signale: {} }, 195 / mbaU);
  if (dcMiete != null && mbaV && dcMiete === mbaV.mittel && dcMiete === wo975w.qm) ok('I Deal-Check (mbEingabe → Mapper) und Marktbericht-App (ZFH, 2) beide ' + dcMiete + ' €/m²'); else fehl('I echte Wege: Deal-Check ' + dcMiete + ' · Marktbericht-App ' + (mbaV && mbaV.mittel) + ' · Soll ' + wo975w.qm);
}

/* J · D6 (30.11.2026) · dritter Prüfbericht: Regeln INHALTLICH an der echten Funktion, nicht am Text */
{
  const rd = (p) => fs.readFileSync(path.join(wurzel, p), 'utf8').replace(/\r\n/g, '\n');
  /* Funktion aus einer Datei herauslösen (Klammern zählen), damit sie ohne DOM bzw. Express läuft */
  const fnAus = (src, name) => {
    const i = src.indexOf('function ' + name + '('); if (i < 0) return null;
    let k = src.indexOf('{', i), tiefe = 0;
    for (; k < src.length; k++) { const c = src[k]; if (c === '{') tiefe++; else if (c === '}') { tiefe--; if (!tiefe) break; } }
    return src.slice(i, k + 1);
  };
  /* J1 · App-BWK verwEinheiten wie Anlage 3 I.1 und naeherung.js wohnungszahl */
  const bwk = rd('frontend/js/bwk-profil.js');
  let VE = null;
  try { VE = new Function(fnAus(bwk, 'zahl') + '\n' + fnAus(bwk, 'verwEinheiten') + '\nreturn verwEinheiten;')(); } catch (e) { console.log('       verwEinheiten nicht ladbar: ' + e.message); }
  const faelle = [['efh', 1, 'EFH', 1], ['efh', 2, 'ZFH', 1], ['efh', 2, 'DHH', 1], ['efh', 3, 'EFH', 3], ['efh', 5, 'EFH', 1], ['efh', 3, 'RH', 1], ['mfh', 2, 'MFH', 1], ['mfh', 3, 'MFH', 3], ['mfh', 5, 'MFH', 5]];   /* R7 · MFH 2 WE = Zweifamilienhaus */
  const falsch = VE ? faelle.filter((f) => VE(f[0], f[1], f[2]) !== f[3]).map((f) => f[2] + ' ' + f[1] + ' → ' + VE(f[0], f[1], f[2]) + ' statt ' + f[3]) : ['nicht ladbar'];
  if (!falsch.length) ok('J App-BWK verwEinheiten inhaltlich: EZFH 1/2 einmal, Haus 3 je Wohnung, 5 = Fehleingabe, RH immer 1, MFH je Wohnung'); else fehl('J App-BWK verwEinheiten: ' + falsch.join(' · '));
  /* J2 · Schnellcheck vglAus: Hauszuschlag-Flag nur, wenn der Mietspiegel eine Haus-Regel angewandt hat, in beiden Zweigen */
  const msq = rd('backend/src/routes/marketStats.js') + '\n' + rd('backend/src/services/hausCheckMiete.js');   /* D8 */
  let VG = null;
  try { VG = new Function(fnAus(msq, 'vglAus') + '\nreturn vglAus;')(); } catch (e) { console.log('       vglAus nicht ladbar: ' + e.message); }
  const W = (haus) => ({ mittel: 5.33, unten: 4.9, oben: 5.9, haus });
  const fl = (ms, modP, h) => { const v = VG ? VG(ms, 1975, 120, modP, h) : null; return v ? v.haus_regel_enthalten : 'x'; };
  const j2 = [
    ['zuschlag ohne Zustand (Bremen)', fl({ werte: W('zuschlag') }, null, true), true],
    ['zuschlag mit Zustand', fl({ werte: W('zuschlag'), vergleich_wohnung: { qm: 5.33 } }, 4, true), true],
    ['oberer_spannenwert ohne Zustand', fl({ werte: W('oberer_spannenwert') }, null, true), true],
    ['gilt ohne Zustand', fl({ werte: W('gilt') }, null, true), true],
    /* D7 · eine Haus-Regel: die Route rechnet ein Haus immer vollständig (bei Orientierung mit abgeleitetem Zuschlag),
       der Haus-Check schlägt nie selbst auf. Das Flag ist deshalb bei jedem Haus wahr, bei einer Wohnung nie. */
    ['orientierung mit Zustand (Enger)', fl({ werte: W('orientierung'), vergleich_wohnung: { qm: 5.92 } }, 4, true), true],
    ['orientierung ohne Zustand', fl({ werte: W('orientierung') }, null, true), true],
    ['unbekannt ohne Zustand', fl({ werte: W('unbekannt') }, null, true), true],
    ['keine Angabe', fl({ werte: W(undefined) }, null, true), true],
    ['Näherung (Haus)', fl({ naeherung: { qm: 4.6 } }, null, true), true],
    ['Wohnung (kein Haus) mit zuschlag', fl({ werte: W('zuschlag') }, null, false), false]];
  const j2f = j2.filter((x) => x[1] !== x[2]).map((x) => x[0] + ': ' + x[1]);
  if (!j2f.length) ok('J Schnellcheck: Haus-Regel steckt bei jedem Haus in der Route (D7), bei einer Wohnung nie'); else fehl('J Schnellcheck-Flag: ' + j2f.join(' · '));
  /* J3 · Register Bielefeld: Orientierung mit Wortlaut S. 4 */
  const bi = JSON.parse(fs.readFileSync(path.join(wurzel, 'marktbericht/backend/src/lib/mietspiegel/werte/05711000.json'), 'utf8'));
  if (bi.haus && bi.haus.regel === 'orientierung' && /S\. 4/.test(bi.haus.beleg) && /Orientierungswerte/.test(bi.haus.beleg)) ok('J Register Bielefeld: Haus-Regel orientierung mit Wortlaut S. 4'); else fehl('J Register Bielefeld: ' + JSON.stringify(bi.haus));
  /* J4 · RH mit 3 Einheiten: Wertkern nach der Hausart (CrossCheck gibt hausart mit) */
  const cc = rd('marktbericht/backend/src/services/CrossCheckService.js'), ew = rd('marktbericht/backend/src/services/ErtragswertService.js');
  if (/hausart: ref\.property_subtype \|\| null/.test(cc) && /wohnungszahl\(e\.hausart \|\| e\.objektart, e\.anzahl_we\)/.test(rd('marktbericht/backend/src/lib/verwaltung_we.js')) && /verwaltungEinheiten\(ein, gewerbe, mieteMarkt\)/.test(ew)) ok('J RH mit 3 Einheiten: Wertkern zählt nach der Hausart (1 Wohnung), wie die Marktbericht-App'); else fehl('J RH: Wertkern ohne Hausart');
  /* J5 · F-F: MFH mit Einheitenliste, aber units leer, staffelt über die Liste */
  const ro = rd('marktbericht/backend/src/services/ReportOrchestrator.js');
  if (/if \(\(_eh\.length \|\| _d5N > 1\) && /.test(ro)) ok('J F-F amtliche Übersicht: MFH mit Einheitenliste staffelt auch bei units leer'); else fehl('J F-F: Einheitenliste nur bei units > 1');
  /* J6 · Cache-Schlüssel mit Einheitenzahl, Route gibt die Wohnungsgröße zurück, Landing-Hinweis ab 150 m² */
  const pz = rd('frontend/js/potenzial.js'), api = rd('marktbericht/backend/src/routes/api.js'), dk = rd('frontend/landing/dp2-dealcheck.js');
  if (/'\|e' \+ _nE/.test(pz)) ok('J Cache-Schlüssel der App trägt die Zahl der erfassten Einheiten'); else fehl('J Cache-Schlüssel ohne Einheitenzahl');
  if (/satz\.wfl_wohnung = Number\(qn\.wfl\)/.test(api) && /wfl_wohnung: ms && Number\(ms\.wfl_wohnung\)/.test(msq)) ok('J Route und Schnellcheck nennen die gerechnete Wohnungsgröße'); else fehl('J Wohnungsgröße fehlt in der Antwort');
  if (/wfl && wfl > 150 \? ' · gerechnet als eine Wohnung mit '/.test(dk)) ok('J Landing-Schnellcheck sagt ab 150 m², dass als eine Wohnung gerechnet wurde'); else fehl('J Landing-Schnellcheck ohne Hinweis');
  /* J7 · NRW-Rechenweg beim EZFH */
  const nrw = rd('marktbericht/backend/src/lib/nrw_modell.js');
  if (/ein_wohngebaeude && we === 1 \? '1 Wohngebäude \(Ein-\/Zweifamilienhaus\) × '/.test(nrw) && /ein_wohngebaeude: _ezfh/.test(ew)) ok('J NRW-Rechenweg: EZFH „1 Wohngebäude“'); else fehl('J NRW-Rechenweg sagt beim EZFH „1 WE“');
}

/* K · R7 (30.11.2026, Marcel: „recherchier das und setz es so um, dass es richtig ist“; Dateien/Konzepte/Fachfragen-DHH-2026-11-30.md):
   ZFH-Faktor nur freistehend (SW-RL Anl. 1 S. 12 Fn. 3), Haus mit 2 Wohnungen = ZFH (§ 181 Abs. 2 BewG), Haus-Regel der Mietspiegel
   nach dem Wortlaut (ausgeschlossen nur, wo die Anwendung ausgeschlossen ist), Bremen-Beleg. */
{
  const rd = (p) => fs.readFileSync(path.join(wurzel, p), 'utf8').replace(/\r\n/g, '\n');
  const { zfhKorrektur } = await import(mb('lib/nhk2010.js'));
  const zf = [[{ nhk_typ: '1.11', zweifamilienhaus: true }, 1.05], [{ nhk_typ: '1.21', objektart: 'ZFH' }, 1.05], [{ nhk_typ: '2.11', zweifamilienhaus: true }, 1],
    [{ nhk_typ: '3.11', objektart: 'ZFH' }, 1], [{ nhk_typ: '12.1', objektart: 'ZFH' }, 1], [{ nhk_typ: '1.11', objektart: 'EFH' }, 1]];
  const zfF = zf.filter(([e, soll]) => zfhKorrektur(e) !== soll).map(([e, soll]) => JSON.stringify(e) + ' → ' + zfhKorrektur(e) + ' statt ' + soll);
  if (!zfF.length) ok('K ZFH-Faktor 1,05 nur freistehend (1.xx), DHH 2.xx und RH 3.xx ohne'); else fehl('K ZFH-Faktor: ' + zfF.join(' · '));
  const cc = rd('marktbericht/backend/src/services/CrossCheckService.js');
  if (cc.includes('return msIstHausArt(art) && msWohnungszahl(art, ref.units) === 2;') && cc.split('zweifamilienhaus: _istZfh(ref)').length === 3) ok('K Haus mit genau 2 Wohnungen zählt im Sachwert als Zweifamilienhaus (beide Läufe)'); else fehl('K _istZfh fehlt im Sachwert');
  const WM = await import(mb('lib/mietspiegel/werte.js'));
  const wd = (a) => JSON.parse(fs.readFileSync(path.join(wurzel, 'marktbericht/backend/src/lib/mietspiegel/werte', a + '.json'), 'utf8'));
  const her = wd('05758012'), loe = wd('05758024'), bre = wd('04011000');
  const r = (w, oa) => { const x = WM.hausAnwenden(w, oa, {}); return x && x.regel; };
  if (her.haus.regel === 'orientierung' && /S\. 2 /.test(her.haus.beleg) && /unberücksichtigt/.test(her.haus.beleg) && r(her, 'DHH') === 'orientierung' && r(her, 'ZFH') === 'gilt')
    ok('K Herford: Orientierung für EFH/DHH/RH (S. 2 „blieben unberücksichtigt“), Wohnungen im ZFH gilt'); else fehl('K Herford: ' + her.haus.regel + ' DHH ' + r(her, 'DHH') + ' ZFH ' + r(her, 'ZFH'));
  if (r(loe, 'EFH') === 'ausgeschlossen' && r(loe, 'ZFH') === 'gilt' && /Keine Anwendung/.test(loe.haus.beleg)) ok('K Löhne: „Keine Anwendung für Einfamilienhäuser“ schließt nur Einfamilienhäuser aus, ZFH gilt'); else fehl('K Löhne: EFH ' + r(loe, 'EFH') + ' ZFH ' + r(loe, 'ZFH'));
  const je = WM.hausRegelnJeTyp(loe.haus);
  if (je && je.efh === 'ausgeschlossen' && je.dhh === 'ausgeschlossen' && je.zfh === 'gilt') ok('K Regel je Bauform für die App (Löhne ZFH nicht ausgeschlossen)'); else fehl('K hausRegelnJeTyp: ' + JSON.stringify(je));
  const pz = rd('frontend/js/potenzial.js'), we = rd('marktbericht/backend/src/lib/mietspiegel/werte.js');
  if (pz.includes('reg.haus_regel_je_typ[_oa.toLowerCase()]') && pz.includes("_rj ? _rj === 'ausgeschlossen'") && we.includes('satz.haus_regel_je_typ = w && w.haus ? hausRegelnJeTyp(w.haus) : null;')) ok('K App liest die Regel je Bauform aus der Route'); else fehl('K App liest nur haus_regel');
  /* Maßstab über das ganze Register: kein 'ausgeschlossen', dessen Beleg nur fehlende Erhebungsdaten nennt */
  const dir = path.join(wurzel, 'marktbericht/backend/src/lib/mietspiegel/werte');
  const nurDaten = fs.readdirSync(dir).filter((x) => /^\d{8}\.json$/.test(x)).map((x) => { try { return JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8')); } catch (e) { return null; } })
    .filter((j) => j && j.haus && j.haus.regel === 'ausgeschlossen' && /unberücksichtigt|nicht erfasst|Nicht in die Erhebung|enthält keine|in der Datenerhebung nicht/i.test(j.haus.beleg || '')
      && !/keine Anwendung|gilt nicht|nicht anzuwenden|ausgenommen|gilt nur|ausschließlich|Ausschlüsse|Richtschnur[^.]*Mehrfamilien/i.test(j.haus.beleg || ''))
    .map((j) => j.gemeinde);
  if (!nurDaten.length) ok('K Register: kein Ausschluss, der nur fehlende Erhebungsdaten nennt'); else fehl('K Register „ausgeschlossen“ ohne Anwendungsausschluss: ' + nurDaten.join(', '));
  if (/S\. 11 Tabelle 4/.test(bre.haus.beleg) && /8,9/.test(bre.haus.beleg)) ok('K Bremen: Abschlag freistehendes EZFH −8,9 % mit Wortlaut und Seite'); else fehl('K Bremen-Beleg ohne Seite');
}

/* K2 · D7 (30.11.2026) · EIN Maßstab für das ganze Register, in BEIDE Richtungen (tools/haus-regel-massstab.mjs):
   ausgeschlossen nur mit Ausschluss-Wortlaut, orientierung nie mit Ausschluss-Wortlaut ohne Erlaubnis, gilt_fuer nach einer Regel. */
{
  const MS = await import(pathToFileURL(path.join(wurzel, 'tools/haus-regel-massstab.mjs')).href);
  const bf = MS.alleBefunde();
  if (!bf.length) ok('K2 Register nach Maßstab D7: Regel, gilt_fuer und Beleg in allen Dateien'); else fehl('K2 Maßstab: ' + bf.map((x) => x.datei + ' ' + x.befunde.join('/')).join(' · '));
  const wdh = (a) => JSON.parse(fs.readFileSync(path.join(wurzel, 'marktbericht/backend/src/lib/mietspiegel/werte', a + '.json'), 'utf8')).haus;
  /* Gegenproben am echten Prüfer: die falsche Richtung muss rot werden */
  const gp = [['Aachen → orientierung', Object.assign({}, wdh('05334002'), { regel: 'orientierung' })],
    ['Dresden → Ausschluss ohne Ausschluss-Wortlaut', Object.assign({}, wdh('14612000'), { beleg: 'S. 8: „Mieten für Einfamilienhäuser sind nicht erfasst“', regel: 'ausgeschlossen' })],
    ['Euskirchen gilt_fuer erweitert', Object.assign({}, wdh('05366016'), { gilt_fuer: ['efh', 'zfh', 'dhh', 'rh'] })],
    ['Euskirchen gilt_fuer nur efh', Object.assign({}, wdh('05366016'), { gilt_fuer: ['efh'] })],
    ['Schweinfurt → ausgeschlossen nur mit Tabellenkopf', { regel: 'ausgeschlossen', beleg: 'S. 2 Tabellenkopf: „für Wohnungen in Mehrfamilienhäusern“' }],
    ['Beleg ohne Wortlaut', { regel: 'orientierung', beleg: 'S. 10 Kapitel 4', gilt_fuer: ['efh', 'dhh', 'rh'] }],
    /* D8 · Prüfbericht D7 Befund 6: jede gemessene Schwäche des Maßstabs als Gegenprobe */
    ['Verneinte Orientierung', { regel: 'orientierung', beleg: 'S. 3: „Der Mietspiegel gilt nicht für Einfamilienhäuser. Eine Orientierung ist nicht möglich.“', gilt_fuer: ['efh', 'dhh', 'rh'] }],
    ['Fremder Ausschluss (Sozialwohnungen)', { regel: 'ausgeschlossen', beleg: 'S. 2: „ausgenommen sind Sozialwohnungen.“ Einfamilienhäuser sind nicht erfasst.', gilt_fuer: ['efh', 'dhh', 'rh'] }],
    ['„nicht übertragbar“ als Orientierung', { regel: 'orientierung', beleg: 'S. 4: „Der Mietspiegel ist auf Einfamilienhäuser nicht übertragbar.“', gilt_fuer: ['efh', 'dhh', 'rh'] }],
    ['„gehören nicht zum Geltungsbereich“ als Orientierung', { regel: 'orientierung', beleg: 'S. 4: „Ein- und Zweifamilienhäuser gehören nicht zum Geltungsbereich.“' }],
    ['gilt_fuer_beleg beliebig', { regel: 'orientierung', beleg: 'S. 2: „Mieten für Ein- und Zweifamilienhäuser sind nicht erfasst.“', gilt_fuer: ['efh'], gilt_fuer_beleg: 'x' }],
    ['URL statt Seite', { regel: 'orientierung', beleg: 'https://example.invalid/ms.pdf: „Einfamilienhäuser sind nicht erfasst.“', gilt_fuer: ['efh', 'dhh', 'rh'] }],
    ['Zwei-, Drei- und Mehrfamilienhäuser mit ZFH ausgeschlossen', { regel: 'ausgeschlossen', beleg: 'S. 5: „betrifft nur Wohnungen in Zwei-, Drei- und Mehrfamilienhäusern.“', gilt_fuer: ['efh', 'zfh', 'dhh', 'rh'] }]];
  const still = gp.filter(([, h]) => !MS.pruefeHaus(h).length).map(([t]) => t);
  if (!still.length) ok('K2 Gegenproben: ' + gp.length + ' falsche Einträge werden alle rot'); else fehl('K2 Gegenprobe bleibt grün: ' + still.join(', '));
  /* D8 · Befund 3, 4, 8: Warendorf, Kreis Gütersloh, Velbert nach Maßstab */
  const wd = wdh('05570052'), vb = wdh('05158032'), vl = wdh('05754044');
  if (wd.regel === 'ausgeschlossen' && wd.gilt_fuer.join() === 'efh,dhh,rh' && /S\. 5 Nr\. 2\.1/.test(wd.beleg)) ok('K2 Warendorf: Einfamilienhäuser ausgeschlossen (S. 5 Nr. 2.1), ZFH gilt'); else fehl('K2 Warendorf: ' + JSON.stringify(wd));
  if (vb.regel === 'orientierung') ok('K2 Velbert: Zweckangabe ohne Ausschlussverb ist Orientierung'); else fehl('K2 Velbert: ' + vb.regel);
  if (vl.regel === 'gilt' && /Ein- und Zweifamilienhäusern einbezogen/.test(vl.beleg)) ok('K2 Kreis Gütersloh (Verl): Mieten aus EZFH in den Daten, kein Zuschlag'); else fehl('K2 Verl: ' + JSON.stringify(vl));
  const ff = MS.alleBefunde();
  if (!ff.length) ok('K2 alle ' + Object.values(MS.zaehlen()).reduce((a, b) => a + b, 0) + ' Wertedateien: Feldform und Beleg (pruefeFeld)'); else fehl('K2 Feldform: ' + ff.length + ' Dateien');
}

/* L · D7 (30.11.2026) · EIN Hauszuschlag statt pauschal 15 %, an EINER Stelle (werte.js hausWerteAnwenden) für Route,
   App, Haus-Check und Wertkern; Ersatzklasse „nächstkleinere mit Wert“; Gewerbeanteil im EZFH. */
{
  const WM = await import(mb('lib/mietspiegel/werte.js'));
  const MA = await import(mb('lib/mietanker.js'));
  const HZ = await import(pathToFileURL(path.join(wurzel, 'tools/hauszuschlag-ableiten.mjs')).href);
  const rdL = (p) => fs.readFileSync(path.join(wurzel, p), 'utf8').replace(/\r\n/g, '\n');
  const datei = JSON.parse(fs.readFileSync(HZ.ZIEL, 'utf8'));
  const _hzNeu = HZ.ableiten();   /* D9 · bauform UND familien gegen die Messung */
  if (JSON.stringify(datei.bauform) === JSON.stringify(_hzNeu.bauform) && JSON.stringify(datei.familien) === JSON.stringify(_hzNeu.familien)) ok('L haus-zuschlag.json passt zur Messung am Register (EFH ' + datei.bauform.efh.pct + ' %, n ' + datei.bauform.efh.n + ')'); else fehl('L haus-zuschlag.json veraltet, node tools/hauszuschlag-ableiten.mjs');
  /* D9 · Prüfbericht D8 Befund 6: der Median je Familie wird aus der Datei NACHGERECHNET (Werte je Familie), Befund 2: nur freie */
  /* E1 30.11.2026 · die Familienwerte stehen auf 0,1 gerundet in der Datei, der Median der Ableitung rechnet ungerundet:
     bei gerader Anzahl kann der Median der gerundeten Werte genau auf ,x5 fallen (rh 9,65 gegen 9,6). Deshalb ungerundet
     vergleichen, Toleranz 0,05 plus Rundung. */
  { const medL = (a) => { const x = a.slice().sort((p, q) => p - q), i = (x.length - 1) / 2, lo = Math.floor(i); return x[lo] + (x[Math.ceil(i)] - x[lo]) * (i - lo); };
    const fam = datei.familien || {}, falsch = [];
    for (const ht of ['efh', 'dhh', 'rh']) { const b = datei.bauform[ht], v = Object.values(fam[ht] || {});
      if (!b || b.herkunft !== 'bauform' || v.length !== b.n || Math.abs(medL(v) - b.pct) > 0.051) falsch.push(ht + ' ' + (b && b.pct) + ' gegen ' + (v.length ? Math.round(medL(v) * 10) / 10 : '-') + ' (n ' + v.length + ')'); }
    /* Runde 5 · 05.12.2026: ZFH hat seit der Ernte Runde 5 zehn Familien mit eigenem Wert (Mindestzahl MIN_N der Ableitung),
       dann gilt der eigene Median (herkunft bauform), sonst weiter „wie EFH“ */
    const z = datei.bauform.zfh, zv = Object.values(fam.zfh || {});
    const zfhOk = z && ((z.herkunft === 'wie_efh' && z.pct === datei.bauform.efh.pct) || (z.herkunft === 'bauform' && z.n >= 10 && zv.length === z.n && Math.abs(medL(zv) - z.pct) <= 0.051));
    if (!falsch.length && zfhOk) ok('L Hauszuschlag je Familie nachgerechnet (Median stimmt, n stimmt, ZFH ' + (z.herkunft === 'bauform' ? 'eigener Wert ' + z.pct + ' %, n ' + z.n : 'wie EFH') + ')'); else fehl('L Hauszuschlag passt nicht zu den Familienwerten: ' + falsch.join(', ') + (zfhOk ? '' : ' ZFH ' + JSON.stringify(z)));
    const WL = WM.werteLaden(), frei = [...WL.jeAgs.values()].filter((w) => w.freigabe !== 'gesperrt' && w.haus && ['zuschlag', 'oberer_spannenwert'].includes(w.haus.regel)).map((w) => HZ.familieDatei(w));   /* MS4 · Vorlage = eine Familie */
    const nurGesperrt = Object.keys(fam.efh || {}).filter((F) => frei.indexOf(F) < 0);
    if (!nurGesperrt.length) ok('L Hauszuschlag nur aus freien Mietspiegeln (keine Familie nur aus gesperrten Dateien)'); else fehl('L Hauszuschlag enthält gesperrte Familien: ' + nurGesperrt.join(', ')); }
  if (datei.bauform.efh.n >= 10 && datei.bauform.efh.pct > 0 && datei.bauform.efh.pct < 30) ok('L Zuschlag EFH belegt (n ≥ 10) und plausibel'); else fehl('L Zuschlag EFH: ' + JSON.stringify(datei.bauform.efh));
  const fall = (ags, oa, wfl, bj) => {
    const s = WM.mietspiegelMitWerten({ ags }, { baujahr: bj, wfl, objektart: oa });
    const roh = WM.mietspiegelWerteFuer(WM.werteFuer(ags), { baujahr: bj, wfl, merkmale: {} });
    const v = s.haus_ausgeschlossen ? null : MA.vergleichsmieteWohnung({ ags, werte: WM.werteFuer(ags), baujahr: bj, objektart: oa, merkmale: {} }, wfl);
    return { s, roh, v };
  };
  { const { s, roh, v } = fall('05758012', 'DHH', 120, 1985); const soll = WM.runden(roh.mittel * (1 + datei.bauform.dhh.pct / 100), 2);
    if (s.werte.haus === 'orientierung' && s.werte.mittel === soll && s.werte.haus_zuschlag_pct === datei.bauform.dhh.pct && v && v.mittel === soll)
      ok('L Herford DHH (Orientierung): ' + roh.mittel + ' × (1 + ' + datei.bauform.dhh.pct + ' %) = ' + soll + ', Route und Wertkern gleich'); else fehl('L Herford DHH: Route ' + s.werte.mittel + ' Kern ' + (v && v.mittel) + ' soll ' + soll); }
  { const { s, roh, v } = fall('05758024', 'ZFH', 97.5, 1975);
    if (s.werte.haus === 'gilt' && s.werte.mittel === roh.mittel && !s.werte.haus_zuschlag_pct && v && v.mittel === roh.mittel) ok('L Löhne ZFH (Daten enthalten ZFH): Mietspiegel unmittelbar, kein Zuschlag'); else fehl('L Löhne ZFH: ' + s.werte.mittel + ' / ' + roh.mittel); }
  { const { s, v } = fall('05758024', 'EFH', 120, 1975);
    if (s.haus_ausgeschlossen && !s.werte && v === null) ok('L Löhne EFH (Ausschluss): keine Mietspiegelwerte'); else fehl('L Löhne EFH nicht ausgeschlossen'); }
  { const { s, v } = fall('04011000', 'EFH', 120, 1975);
    if (s.werte.haus === 'zuschlag' && !s.werte.haus_zuschlag_pct && v && v.mittel === s.werte.mittel) ok('L Bremen EFH: eigene Regel des Mietspiegels (' + s.werte.mittel + '), kein zweiter Zuschlag, Wertkern gleich'); else fehl('L Bremen EFH: Route ' + (s.werte && s.werte.mittel) + ' Kern ' + (v && v.mittel)); }
  { const { s, roh } = fall('05913000', 'MFH', 70, 1975);
    if (!s.werte.haus && s.werte.mittel === roh.mittel) ok('L Gegenprobe MFH: keine Haus-Regel'); else fehl('L MFH verändert'); }
  /* D8 · Prüfbericht D7 Befund 5: Kontext, Haus-Check-Route und Gewerbe-Regel als ECHTE Funktionen (vorher nur Textsuche) */
  { const k1 = MA.kontextWerte(WM.werteFuer('05758024'), 'EFH', true), k2 = MA.kontextWerte(WM.werteFuer('05758024'), 'ZFH', true);
    const gsp = Object.assign({}, WM.werteFuer('05758012'), { freigabe: 'gesperrt' });
    const k3 = MA.kontextWerte(gsp, 'DHH', true), k4 = MA.kontextWerte(gsp, 'DHH', false);
    if (k1.werte === null && k1.haus_ausgeschlossen && k2.werte && k3.werte === null && k4.werte) ok('L Wertkern-Kontext (kontextWerte): Löhne EFH ausgeschlossen, ZFH mit Werten, gesperrte Datei nur ohne nurFrei');
    else fehl('L kontextWerte: ' + JSON.stringify([!!k1.werte, k1.haus_ausgeschlossen, !!k2.werte, !!k3.werte, !!k4.werte])); }
  { const req = (await import('module')).createRequire(pathToFileURL(path.join(wurzel, 'backend/src/services/x.js')).href);
    const { vglAus } = req(path.join(wurzel, 'backend/src/services/hausCheckMiete.js'));
    const a = vglAus({ naeherung: { qm: 5.12, haus_zuschlag_pct: 10.6, mape_pct: null } }, 1975, 160, null, true);
    const a2 = vglAus({ werte: { mittel: null }, werte_ende_text: 'Mietspiegel endet bei 140 m². Für größere Flächen gibt es dort keinen amtlichen Wert.' }, 1975, 160, null, true);   /* D9 · Option B */
    const b = vglAus({ werte: { mittel: 7.74, haus: 'orientierung', haus_zuschlag_pct: 9.9 } }, 1985, 120, null, true);
    const c = vglAus({ werte: { mittel: 7.74, haus: 'orientierung', haus_zuschlag_pct: 9.9 }, vergleich_wohnung: { qm: 7.9 } }, 1985, 120, 8, true);
    if (a && a.quelle === 'naeherung' && a.haus_zuschlag_pct === 10.6 && a2 && a2.qm === null && a2.quelle === 'keine' && /endet bei 140/.test(a2.ende) && b.haus_zuschlag_pct === 9.9 && c.qm === 7.9 && c.haus_zuschlag_pct === 9.9)
      ok('L Haus-Check-Route (vglAus): Hausansatz der Näherung und Zuschlag des Mietspiegels angezeigt; am Ende des Mietspiegels kein Wert, aber der Weg dorthin');
    else fehl('L vglAus: ' + JSON.stringify([a, a2, b && b.haus_zuschlag_pct, c && c.qm])); }
  { const VW = await import(mb('lib/verwaltung_we.js'));
    const v = (oa, we) => VW.verwaltungEinheiten({ objektart: oa, anzahl_we: we, wohnflaeche_qm: 150 }, 0, 10000).we;
    const soll = [['haus', 1, 1], ['haus', 2, 1], ['haus', 3, 3], ['ZFH', 2, 1], ['EFH', 2, 1], ['RH', 3, 1], ['MFH', 2, 1], ['MFH', 3, 3], ['MFH', 5, 5], ['ETW', 1, 1]];
    const falsch = soll.filter(([oa, we, s]) => v(oa, we) !== s).map(([oa, we, s]) => oa + ' ' + we + ' WE: ' + v(oa, we) + ' statt ' + s);
    const gew = VW.verwaltungEinheiten({ objektart: 'haus', anzahl_we: 2, wohnflaeche_qm: 100, gewerbe_flaechen: { laden: 120 } }, 6000, 10000);
    const gew2 = VW.verwaltungEinheiten({ objektart: 'haus', anzahl_we: 2, wohnflaeche_qm: 100, gewerbe_flaechen: { laden: 40 } }, 3000, 10000);
    if (!falsch.length && !gew.ezfh && gew2.ezfh) ok('L Verwaltung je Wohngebäude (verwaltungEinheiten, echt gerechnet): Haus bis 2 WE einmal, MFH 2 WE einmal, Gewerbe ab 50 % kein EZFH');
    else fehl('L verwaltungEinheiten: ' + falsch.join(', ') + ' Gewerbe ' + gew.ezfh + '/' + gew2.ezfh); }
  const ek = rdL('frontend/js/eigennutzer-kern.js');
  if (ek.includes('hauszuschlag_pct: e.hauszuschlag_pct != null ? e.hauszuschlag_pct : 0,') && !/d\.hausRegelEnthalten \? 0 : 15/.test(ek)) ok('L Haus-Check: kein pauschaler Zuschlag von 15 % mehr'); else fehlOffen('R2-hauscheck', 'L Haus-Check rechnet noch pauschal (Umstellung nur auf Staging)');
  const nae = await import(mb('lib/mietspiegel/naeherung.js'));
  { const ohne160 = Z.filter((r) => !(r.ebene !== 'kreis' && /160/.test(r.auspraegung_text)));
    const r = nae.naeherungFuer(P, ohne160, { baujahr: 1975, wfl: 195, haus: true, ags: '03257009' }), e = r.zensus.flaeche && r.zensus.flaeche.ersatz;
    if (e && /140/.test(e.niveau_klasse) && r.hinweise.some((h) => /nächstkleinere Klasse mit Wert/.test(h))) ok('L Ersatzklasse ohne Wert 160 bis 179: nimmt 140 bis 159, der Hinweis nennt es (R7 Befund 7)'); else fehl('L Ersatzklasse leere 160-179: ' + JSON.stringify(r.zensus.flaeche)); }
  const es = rdL('marktbericht/backend/src/services/ErtragswertService.js');
  if (/verwaltungEinheiten\(ein, gewerbe, mieteMarkt\)/.test(es) && /we = _vw\.we/.test(es)) ok('L ErtragswertService rechnet mit verwaltungEinheiten'); else fehl('L ErtragswertService nutzt verwaltungEinheiten nicht');
  /* D8 · Prüfbericht D7 Befund 1: Hausansatz der Näherung. D9 · Prüfbericht D8 Befunde 3, 4: EINE Zahl (bauform, wie der
     Hauszuschlag auf den Mietspiegel), auch für das ZFH und je Wohnung im Haus mit zwei Wohnungen (Wert zfh) */
  { const ha = datei.bauform;
    const ein = WM.hausAnsatzNaeherung('EFH', true), zf = WM.hausZuschlag('orientierung', 'EFH');
    if (ha && ha.efh && ein && zf && ein.pct === zf.pct && ein.pct === ha.efh.pct) ok('L eine Zahl für den Hauseffekt: Hausansatz der Näherung = Hauszuschlag auf den Mietspiegel (EFH ' + ha.efh.pct + ' %, n ' + ha.efh.n + ' Familien)'); else fehl('L zwei Zahlen für den Hauseffekt: ' + JSON.stringify([ein && ein.pct, zf && zf.pct, ha && ha.efh && ha.efh.pct]));
    const zfU = WM.hausZuschlag('unbekannt', 'ZFH');
    if (zfU && zfU.pct === ha.zfh.pct) ok('L ZFH bei keiner Angabe mit Ansatz (' + ha.zfh.pct + ' %, ' + ha.zfh.herkunft + ')'); else fehl('L ZFH ohne Angabe ohne Ansatz');
    const n0 = nae.naeherungFuer(P, Z, { baujahr: 1975, wfl: 120, haus: true, ags: '03257009' });
    const nE = WM.hausAnsatzAufNaeherung(nae.naeherungFuer(P, Z, { baujahr: 1975, wfl: 120, haus: true, ags: '03257009' }), 'EFH', true);
    const nZ = WM.hausAnsatzAufNaeherung(nae.naeherungFuer(P, Z, { baujahr: 1975, wfl: 120, haus: true, ags: '03257009' }), 'ZFH', true);
    const nW = WM.hausAnsatzAufNaeherung(nae.naeherungFuer(P, Z, { baujahr: 1975, wfl: 60, haus: false, ags: '03257009' }), 'EFH', false);
    const soll = WM.runden(n0.qm * (1 + ha.efh.pct / 100), 2);
    if (nE.qm === soll && nE.haus_zuschlag_pct === ha.efh.pct && nZ.haus_zuschlag_pct === ha.zfh.pct && nW.haus_zuschlag_pct === ha.zfh.pct && /Hausansatz/.test(nE.rechnung))
      ok('L Näherung EFH 120 m²: ' + n0.qm + ' × (1 + ' + ha.efh.pct + ' %) = ' + soll + ', ZFH und Wohnung im Haus mit zwei Wohnungen mit ' + ha.zfh.pct + ' %');
    else fehl('L Hausansatz Näherung: ' + JSON.stringify([n0.qm, nE.qm, soll, nZ.haus_zuschlag_pct, nW.haus_zuschlag_pct]));
    /* Route und Wertkern gleich (Bückeburg ohne Mietspiegel, EFH 120 m²) */
    const sR = { ags: '03257009', werte_verfuegbar: false }; await nae.mietspiegelMitNaeherung(sR, { baujahr: 1975, wfl: 120, objektart: 'EFH', haus: true }, async () => Z, P);
    const vK = MA.vergleichsmieteWohnung({ ags: '03257009', werte: null, naeherung_param: P, zensus_zeilen: Z, baujahr: 1975, objektart: 'EFH', haus: true, merkmale: {} }, 120);
    if (sR.naeherung && sR.naeherung.qm === soll && vK && vK.mittel === soll && vK.haus_zuschlag_pct === ha.efh.pct) ok('L Route und Wertkern: Näherung mit Hausansatz gleich (' + soll + ')'); else fehl('L Route ' + (sR.naeherung && sR.naeherung.qm) + ' Kern ' + (vK && vK.mittel) + ' soll ' + soll); }
  /* D8 · Prüfbericht D7 Befund 2 / D9 · Prüfbericht D8 Befund 1, Option B: endet der Mietspiegel vor dem Objekt, KEIN Wert, nur der Weg dorthin */
  { const wB = WM.werteFuer('04011000');
    const s = WM.mietspiegelMitWerten({ ags: '04011000' }, { baujahr: 1975, wfl: 160, objektart: 'EFH', haus: true });
    await nae.mietspiegelMitNaeherung(s, { baujahr: 1975, wfl: 160, objektart: 'EFH', haus: true }, async () => Z, P);
    const vK = MA.vergleichsmieteWohnung({ ags: '04011000', werte: wB, naeherung_param: P, zensus_zeilen: Z, baujahr: 1975, objektart: 'EFH', haus: true, merkmale: {} }, 160);
    const vL = MA.vergleichsmieteWohnung({ ags: '04011000', werte: wB, naeherung_param: P, zensus_zeilen: Z, baujahr: 1975, objektart: 'EFH', haus: true, merkmale: {} }, 120);
    const hE = MA.mietspiegelEndeHinweis({ werte: wB, baujahr: 1975, merkmale: {} }, 160);
    const sU = WM.mietspiegelMitWerten({ ags: '04011000' }, { baujahr: 1975, wfl: 15, objektart: 'ETW' });
    if (s.werte_ende && !s.naeherung_verfuegbar && !s.naeherung && /endet bei 140 m². Für größere Flächen gibt es dort keinen amtlichen Wert/.test(s.werte_ende_text) && vK === null && /endet bei 140/.test(hE || '') && vL && vL.quelle === 'mietspiegel')
      ok('L Bremen EFH 160 m² (Tabelle endet bei 140 m²): Route und Wertkern ohne Wert, der Weg dorthin steht da; 120 m² bleibt Mietspiegel');
    else fehl('L Ende des Mietspiegels: ' + JSON.stringify([s.werte_ende, s.naeherung_verfuegbar, s.naeherung && s.naeherung.qm, s.werte_ende_text, vK && vK.quelle, hE, vL && vL.quelle]));
    if (sU.werte_ende && /beginnt bei/.test(sU.werte_ende_text || '')) ok('L unter dem Tabellenanfang heißt es beginnt bei (Befund 7)'); else fehl('L Text unter dem Tabellenanfang: ' + sU.werte_ende_text);
    const sF = WM.mietspiegelMitWerten({ ags: '04011000' }, { wfl: 120, objektart: 'EFH' });
    if (!sF.werte_ende) ok('L Gegenprobe: fehlendes Baujahr ist kein Ende des Mietspiegels'); else fehl('L fehlendes Baujahr als Ende gewertet'); }
  /* ── M · D10 · Prüfbericht D9 (Befunde 1, 7, 8, 9): Option B im Wertkern, Baujahr-Ende, Hinweis ab 180 m², 3 Wohnungen ── */
  { const CCS = (await import(mb('services/CrossCheckService.js'))).CrossCheckService;
    const wB = WM.werteFuer('04011000');
    const kB = { ags: '04011000', werte: wB, naeherung_param: P, zensus_zeilen: Z, baujahr: 1975, objektart: 'EFH', haus: true, wohnungen: 1, merkmale: {}, signale: null };
    const pB = (x) => Object.assign({ vergleichsmiete_kontext: kB, lzs_pct: 2.5, lzs_stufe: 'A', zensus_miete: { qm: 8.46, text: 'Zensus' } }, x || {});
    const ref = { property_type: 'efh', living_area: 160, build_year: 1975, plot_area: 600 };
    let c1 = null, c2 = null, c3 = null;
    try { c1 = CCS.compute(ref, { available: true, value_sqm: 200 }, { median_per_sqm: 9.1 }, { market_value: { estimated: null } }, pB()); } catch (e) { c1 = { fehler: e.message }; }
    try { c2 = CCS.compute(ref, { available: true, value_sqm: 200 }, null, { market_value: { estimated: null } }, pB()); } catch (e) { c2 = { fehler: e.message }; }
    try { c3 = CCS.compute(Object.assign({}, ref, { living_area: 120 }), { available: true, value_sqm: 200 }, { median_per_sqm: 9.1 }, { market_value: { estimated: null } }, pB()); } catch (e) { c3 = { fehler: e.message }; }
    const b1 = c1 && (c1.miete_band || (c1.ertragswert && c1.ertragswert.miete_band)) || {};
    const st1 = c1 && c1.ertragswert && c1.ertragswert.miete_stufe;
    if (b1.anker_stufe === 'angebot' && /endet bei 140 m²/.test(b1.mietspiegel_ende || '') && /^Ersatz: Angebotsmiete/.test(b1.anker_etikett || '')
        && (!st1 || /Mietspiegel endet/.test(st1.mietspiegel_ende || '')) && /endet bei 140/.test(c1.mietspiegel_ende || ''))
      ok('M Wertkern am Tabellenende: Angebotsmiete als Ersatz benannt, Ende im Band, in der Stufe und im Bericht, kein Zensus (G3)');
    else fehl('M Wertkern am Ende (Befund 1): ' + JSON.stringify([b1.anker_stufe, b1.anker_etikett, b1.mietspiegel_ende, st1 && st1.mietspiegel_ende, c1 && c1.mietspiegel_ende, c1 && c1.fehler]));
    const e2 = c2 && c2.ertragswert;
    if (e2 && e2.available === false && e2.grund_code === 'mietspiegel_ende' && !(c2.miete_band && c2.miete_band.anker_stufe === 'zensus'))
      ok('M Wertkern am Ende ohne Angebot und ohne Ist-Miete: kein Ertragswert, Grund genannt, keine Zensus-Stufe');
    else fehl('M Ende ohne erlaubte Quelle: ' + JSON.stringify([e2 && e2.available, e2 && e2.grund_code, c2 && c2.miete_band && c2.miete_band.anker_stufe, c2 && c2.fehler]));
    const b3 = c3 && (c3.miete_band || (c3.ertragswert && c3.ertragswert.miete_band)) || {};
    if (b3.anker_stufe === 'mietspiegel' && !b3.mietspiegel_ende) ok('M Gegenprobe Bremen 120 m²: Mietspiegel, kein Ende'); else fehl('M Bremen 120 m²: ' + JSON.stringify([b3.anker_stufe, b3.mietspiegel_ende]));
    /* G12 · Baujahr außerhalb der Tabelle: der Text nennt das Baujahr, nicht die Wohnfläche */
    const tBj = WM.endeText({ art: 'baujahr', von: 1950, bis: 2020 }, 100), tWf = WM.endeText({ art: 'wfl', von: 20, bis: 140 }, 160);
    if (/^Baujahr liegt außerhalb des Mietspiegels \(1950–2020\)/.test(tBj || '') && /^Mietspiegel endet bei 140 m²/.test(tWf || '')) ok('M Ende-Text für Baujahr und Wohnfläche getrennt (G12)');
    else fehl('M Ende-Text Baujahr/Wohnfläche: ' + JSON.stringify([tBj, tWf]));
    /* G13 · Hinweis ab 180 m² beim Hausansatz */
    const a195 = WM.hausAnsatzNaeherung('EFH', true, 195), a120 = WM.hausAnsatzNaeherung('EFH', true, 120);
    if (a195 && /Ab 180 m² ist der Abstand gemessen größer/.test(a195.text) && a120 && !/Ab 180 m²/.test(a120.text)) ok('M Hinweis ab 180 m² steht nur ab 180 m² (G13)');
    else fehl('M Hinweis ab 180 m²: ' + JSON.stringify([a195 && a195.text, a120 && a120.text]));
    /* Befund 8 · drei Wohnungen: kein Haus- bzw. ZFH-Ansatz, zwei Wohnungen schon */
    const a3 = WM.hausAnsatzNaeherung('ZFH', false, 100, 3), a2 = WM.hausAnsatzNaeherung('ZFH', false, 100, 2);
    const rr = { mittel: 6, unten: 5, oben: 7 }; WM.hausWerteAnwenden(rr, { regel: 'orientierung', hinweis: 'x' }, 'EFH', 2, 3);
    if (a3 === null && a2 && a2.pct > 0 && !rr.haus_zuschlag_pct && rr.mittel === 6) ok('M Haus mit 3 Wohnungen: kein Hausansatz und kein Zuschlag (Befund 8), mit 2 Wohnungen schon');
    else fehl('M 3 Wohnungen: ' + JSON.stringify([a3, a2 && a2.pct, rr]));
    /* Befund 10 · Familie ohne Datumsordner */
    if (HZ.familie('https://www.kleve.de/mietspiegel/2025-08/a.pdf') === HZ.familie('https://kleve.de/mietspiegel/2026/b.pdf')) ok('M Familienschlüssel ohne Datumsordner (Befund 10)');
    else fehl('M Familienschlüssel: ' + HZ.familie('https://www.kleve.de/mietspiegel/2025-08/a.pdf') + ' / ' + HZ.familie('https://kleve.de/mietspiegel/2026/b.pdf'));
    /* MS4 · Marcel 05.12.2026 („1 ja“): dieselbe Vorlage (Kreis Kleve) zählt als EINE Familie, auch über verschiedene Hosts */
    { const kl = ['05154016', '05154024', '05154036', '05154052'].map((a) => WM.werteFuer(a)).filter(Boolean);
      const fs1 = new Set(kl.map((w) => HZ.familieDatei(w)));
      const efhF = Object.keys((datei.familien || {}).efh || {});
      const ohne = HZ.familieDatei({ quelle: { url: 'https://www.goch.de/system/files/2023-06/a.pdf' } });
      if (kl.length === 4 && fs1.size === 1 && efhF.filter((F) => F === 'vorlage:kreis-kleve').length === 1 && !efhF.some((F) => /goch|kalkar|kleve\.de|straelen/.test(F)) && ohne === HZ.familie('https://www.goch.de/system/files/2023-06/a.pdf'))
        ok('M Vorlage Kreis Kleve: Goch, Kalkar, Kleve, Straelen sind EINE Familie im Hauszuschlag (Marcel 05.12.2026)');
      else fehl('M Vorlage Kreis Kleve: ' + [...fs1].join(' | ') + ' · Familien ' + efhF.filter((F) => /vorlage|goch|kalkar|kleve|straelen/.test(F)).join(', ')); } }
  /* D8 · Haus-Check ohne Vergleichsmiete: keine feste Zahl (vorher 7,87 Bielefeld) */
  { const vm = await import('node:vm'); const src = rdL('frontend/js/eigennutzer-kern.js');
    const ctx = { console, Math, Number, String, Object, Array, JSON, Promise, Date, isFinite, parseFloat, parseInt };
    ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
    const d = await ctx.DpEigennutzerKern.daten('31675', 1975, 195, {});
    if (d.mieteQm === null && d.quelle === 'keine') ok('L Haus-Check ohne Vergleichsmiete: keine feste Zahl, Quelle „keine“'); else fehlOffen('R2-hauscheck', 'L Haus-Check-Rückfall: ' + d.mieteQm + ' (' + d.quelle + ')'); }
}

console.log(rot ? 'ROT: ' + rot + ' Befund(e) · RC=1' : 'RC=0 sauber');
process.exit(rot ? 1 : 0);
