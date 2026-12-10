#!/usr/bin/env node
/* tools/lzs-rnd-anpassung-pruefen.mjs · v7440 — RND-Anpassung des Liegenschaftszinses (Stufe N)

   Prueft lib/lzs_rnd_anpassung.js am ECHTEN Register, am echten WertParameterService (ohne Datenbank),
   am echten ErtragswertService und an lib/modellpruefung.js:
     R  Regel: Herford-Fall (MFH 52,6 J. gegen Ø 31 J.) angepasst, Wert sinkt, gedeckelt; unter 20 J. unveraendert;
        Satz mit eigener RND-Funktion, RND-Band oder Umrechnung unveraendert; EFH und ETW unveraendert;
        unter 3 Wohneinheiten unveraendert; eigener Zins schlaegt die Anpassung; Richtung nach unten nur laut Messung
     K  Kette: WertParameterService liefert den angepassten Zins mit Etikett, Ertragswert rechnet damit,
        Belastbarkeit wie Stufe N (−25) ohne zweiten RND-Abzug, Modellpruefung nennt die Anpassung, Kundentext
        ohne „–" und „;", Daten (Steigung, Lernbereich, Gegenprobe) aus lib/data/lzs-rnd-anpassung.json
     G  Gegenproben: ausgeschaltet, Richtung gesperrt, ohne Ø RND, genau 20 Jahre, engerer Deckel, Lernbereich
   Aufruf: node tools/lzs-rnd-anpassung-pruefen.mjs   RC 0 sauber, RC 1 rot. */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as nodeModule from 'node:module';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(WURZEL, 'marktbericht/backend/src');
if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({ resolve(spec, ctx, next) {
    if (spec === 'pg') return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(
      'class Pool { query() { return Promise.reject(new Error("offline")); } on() {} end() {} }\nexport default { Pool };') };
    return next(spec, ctx);
  } });
}
const lade = (d) => import(pathToFileURL(path.join(SRC, d)).href);
const K = await lade('lib/lzs_rnd_anpassung.js');
const REG = await lade('lib/ausschuss_register.js');
const { lzsAnpassung } = await lade('lib/lzs_anpassung.js');
const { pruefeModell } = await lade('lib/modellpruefung.js');
const { ErtragswertService: EWS } = await lade('services/ErtragswertService.js');
const { WertParameterService: WPS } = await lade('services/WertParameterService.js');
const D = K.lzsRndAnpassungDaten();

let gruen = 0, rot = 0; const rote = [];
const pruefe = (id, was, ok, ist = '') => { if (ok) gruen++; else { rot++; rote.push(id + ' ' + was + (ist !== '' ? ' (ist: ' + ist + ')' : '')); } };
const ohneStrich = (t) => !/[–;]/.test(String(t || ''));
const kopie = (o) => JSON.parse(JSON.stringify(o));

/* ── Daten ─────────────────────────────────────────────────────────── */
pruefe('D1', 'Datei lib/data/lzs-rnd-anpassung.json lesbar', !!D);
const s = D && D.steigung_pp_je_jahr;
pruefe('D2', 'Steigung positiv (laengere RND, hoeherer Zins)', s > 0, s);
pruefe('D3', 'Lernbereich gesetzt', D && D.lernbereich && D.lernbereich.rnd_min > 0 && D.lernbereich.rnd_max > D.lernbereich.rnd_min, JSON.stringify(D && D.lernbereich));
const P = (D && D.pruefung) || {};
const besser = (k) => k && k.vergleichswert && k.vergleichswert.angepasst_median_pct < k.vergleichswert.unangepasst_median_pct
  && k.vergleichswert.angepasst_mittel_pct < k.vergleichswert.unangepasst_mittel_pct;
pruefe('D4', 'eingeschaltet nur mit Gegenprobe (oben besser am Vergleichswert)', !D.eingeschaltet || (D.richtung.nach_oben && besser(P.oben)));
pruefe('D5', 'nach unten nur, wenn die Gegenprobe es traegt', !D.richtung.nach_unten || besser(P.unten));
pruefe('D6', 'Vorgaben: Ausloeser 20 J., Deckel 0,5 pp bzw. halbe Streuung', D.ausloeser_jahre === 20 && D.deckel_pp === 0.5 && D.deckel_streuung_anteil === 0.5);

/* ── Herford, echter Registersatz ───────────────────────────────────── */
const herf = REG.findeZweig('liegenschaftszinssatz', '05758', 'mfh');
pruefe('R0', 'Herford MFH im Register (2,8 %, Ø RND 31, Streuung 1,0)', herf && Number(herf.formel.wert) === 2.8
  && Number(herf.modellansaetze.restnutzungsdauer_mittel) === 31, herf && herf.formel && herf.formel.wert);
const anp = K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 52.6, einheiten: 8 });
pruefe('R1', 'Herford 52,6 J. angepasst', anp && anp.angepasst === true && anp.art === 'rnd_dealpilot', anp && anp.grund);
pruefe('R2', 'Herford Zins steigt, hoechstens +0,5 pp', anp.zins_pct > 2.8 && anp.zins_pct <= 3.3 + 1e-9, anp.zins_pct);
pruefe('R3', 'Herford gedeckelt (0,5 pp = halbe Streuung 1,0) und auf den Lernbereich gekappt', anp.gedeckelt === true && anp.deckel_pp === 0.5
  && anp.gekappt_lernbereich === (52.6 > D.lernbereich.rnd_max), [anp.gedeckelt, anp.deckel_pp, anp.gekappt_lernbereich].join('/'));
pruefe('R4', 'Etikett „N, DealPilot-Anpassung", amtlicher Satz bleibt (basis 2,8)', anp.etikett === 'N, DealPilot-Anpassung' && anp.basis_pct === 2.8);
pruefe('R5', 'Kundentext nennt amtlich, Objekt-RND, Ø Kauffaelle, § 33, eigene Angabe', /amtlich 2,80 %/.test(anp.kurz) && /Objekt 52,6 Jahre/.test(anp.kurz)
  && /Kauffälle im Mittel 31 Jahre/.test(anp.kurz) && /§ 33 ImmoWertV/.test(anp.kurz) && /eigene Angabe ist genauer/.test(anp.kurz), anp.kurz);
pruefe('R6', 'Miete nur Hinweis (keine Doppelberuecksichtigung)', /Miete wird nicht zusätzlich angepasst/.test(anp.herleitung));
pruefe('R7', 'Kundentext ohne „–" und „;"', ohneStrich(anp.text), anp.text);

const ew = (lzs, a) => EWS.ertragswert({ objektart: 'mfh', baujahr: 1996, wohnflaeche_qm: 518, anzahl_we: 8, stichtag_jahr: 2026,
  miete_markt_jahr: 46308, bwk_modus: 'manuell', bwk_gesamt_jahr: 46308 * 0.297, bwk_quote_pct: 29.7, bwk_quote_herkunft: 'GAA',
  lzs_pct: lzs, lzs_stufe: 'A', gnd_jahre: 80, rnd_jahre: 52.6, lzs_anpassung: a || null }, { wert: 205402, wert_rentierlich: 205402, vollstaendig: true });
const e0 = ew(2.8), e1 = ew(anp.zins_pct, anp);
pruefe('R8', 'Herford Ertragswert sinkt (amtlich ' + e0.wert + ' -> angepasst ' + e1.wert + ')', e1.wert < e0.wert && e1.wert >= 800000, e1.wert);
pruefe('R9', 'Rechenweg zeigt amtlichen und angepassten Satz', e1.staffel.some((z) => /Gutachterausschusses 2,8 % → an die Restnutzungsdauer angepasst 3,3 % \(N, DealPilot-Anpassung\)/.test(z.pos)),
  (e1.staffel.find((z) => /angepasst/.test(z.pos)) || {}).pos);
pruefe('R10', 'Belastbarkeit wie Stufe N (−25, an die Restnutzungsdauer angepasst)', e1.belastbarkeit.abzuege.some((t) => /an die Restnutzungsdauer angepasst.*−25/.test(t))
  && !e0.belastbarkeit.abzuege.some((t) => /−25/.test(t)), e1.belastbarkeit.abzuege.join(' | '));
const mp1 = pruefeModell(herf.modellansaetze, { miete_qm: 7.45, rnd_jahre: 52.6, flaeche_qm: 518 }, { rnd_anpassung: e1.lzs.anpassung });
const mp0 = pruefeModell(herf.modellansaetze, { miete_qm: 7.45, rnd_jahre: 52.6, flaeche_qm: 518 }, {});
pruefe('R11', 'Modellpruefung „passt nur eingeschraenkt" nennt die Anpassung', /an die Restnutzungsdauer angepasst: 2,80 % amtlich, 3,30 % angesetzt/.test(mp1.text)
  && /Zins angepasst 2,80 → 3,30 %/.test(mp1.kurz) && mp1.rnd_angepasst === true && !/angepasst/.test(mp0.text), mp1.kurz);
const b1 = EWS.belastbarkeitMitModell(e1.belastbarkeit, mp1), b0 = EWS.belastbarkeitMitModell(e0.belastbarkeit, mp0);
pruefe('R12', 'kein zweiter Abzug fuer die RND, wenn angepasst', !b1.abzuege.some((t) => /^Restnutzungsdauer außerhalb/.test(t)) && b0.abzuege.some((t) => /^Restnutzungsdauer außerhalb/.test(t)));
pruefe('R13', 'Modellpruefungstext ohne „–" und „;"', ohneStrich(mp1.text.replace(/^.*?Der Zins passt/, '')), mp1.text);

/* ── Faelle, in denen nichts passiert ─────────────────────────────── */
pruefe('R20', 'unter 20 J. Abweichung (45 gegen 31) unveraendert', K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 45, einheiten: 8 }).grund === 'unter_ausloeser');
const efh = REG.findeZweig('liegenschaftszinssatz', '05758', 'efh'), etw = REG.findeZweig('liegenschaftszinssatz', '05758', 'we_v');
pruefe('R21', 'EFH unveraendert', K.lzsRndAnpassung({ satz: efh, wert_pct: efh.formel.wert, rnd: 70, einheiten: 1 }).grund === 'kein_mfh');
pruefe('R22', 'ETW unveraendert', K.lzsRndAnpassung({ satz: etw, wert_pct: etw.formel.wert, rnd: 75, einheiten: 1 }).grund === 'kein_mfh');
pruefe('R23', 'Objekt mit 2 Wohneinheiten unveraendert', K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 52.6, einheiten: 2 }).grund === 'unter_3_einheiten');
/* Saetze mit eigener RND-Funktion, RND-Band, Umrechnung: echt aus dem Register */
const alle = []; for (const d of REG.SAATDATEIEN) { try { alle.push(...JSON.parse(fs.readFileSync(path.join(SRC, 'lib/register', d), 'utf8'))); } catch (e) { /* */ } }
const lzsS = alle.filter((x) => x && x.kennzahl === 'liegenschaftszinssatz' && x.vollstaendig !== false);
const fkt = lzsS.find((x) => K.istMfhZweig(x.zweig) && x.formel && x.formel.form !== 'konstante' && /rnd|restnutz/i.test(JSON.stringify(x.formel)));
pruefe('R24', 'Satz mit eigener RND-Funktion unveraendert (' + (fkt && fkt.gaa_name || '').slice(0, 40) + ', ' + (fkt && fkt.formel.form) + ')',
  fkt && K.lzsRndAnpassung({ satz: fkt, wert_pct: 3, rnd: 70, einheiten: 8 }).grund === 'funktion_des_ausschusses'
  && lzsAnpassung({ satz: fkt, wert_pct: 3, eingabe: { restnutzungsdauer: 70 } }).art === 'funktion');
const band = Object.assign(kopie(herf), { zweig: 'mfh_rnd21_35' });
pruefe('R25', 'Satz mit RND-Band unveraendert', K.lzsRndAnpassung({ satz: band, wert_pct: 2.8, rnd: 60, einheiten: 8 }).grund === 'rnd_band_des_ausschusses');
const korr = Object.assign(kopie(herf), { korrekturen: [{ feld: 'restnutzungsdauer', einheit: 'faktor', stufen: { 20: 1.1, 50: 0.9 } }] });
pruefe('R26', 'Satz mit Umrechnung des Ausschusses unveraendert', K.lzsRndAnpassung({ satz: korr, wert_pct: 2.8, rnd: 60, einheiten: 8 }).grund === 'umrechnung_des_ausschusses');
/* nach unten: symmetrisch nur laut Messung */
const unten = K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 8, einheiten: 8 });
pruefe('R27', 'kuerzere RND (8 J.): ' + (D.richtung.nach_unten ? 'Zins sinkt, im Lernbereich gerechnet' : 'unveraendert (Messung traegt es nicht)'),
  D.richtung.nach_unten ? (unten.angepasst && unten.zins_pct < 2.8 && unten.zins_pct >= 2.3 && unten.rnd_gerechnet === D.lernbereich.rnd_min) : unten.grund === 'richtung_nicht_getragen',
  unten.zins_pct || unten.grund);

/* ── Kette WertParameterService (echtes Register, ohne Datenbank) ───── */
const lz = (o, nutzer = null) => WPS.liegenschaftszins({ ags: '05758', objektart: 'mfh', anzahlWe: o.einheiten, stichtag: '2026-12-10', brwSqm: 120,
  nutzerwert: nutzer, objekt: { objart: 'mfh', einheiten: o.einheiten, restnutzungsdauer: o.rnd } });
const w1 = await lz({ einheiten: 8, rnd: 52.6 });
pruefe('K1', 'WPS: Herford 52,6 J. liefert den angepassten Zins ' + (w1 && w1.wert), w1 && w1.wert === anp.zins_pct && w1.anpassung && w1.anpassung.art === 'rnd_dealpilot', w1 && w1.wert);
pruefe('K2', 'WPS: Stufe bleibt die des Satzes, Herkunft nennt amtlich und Anpassung', w1 && /^[ABC]$/.test(w1.stufe) && w1.zins_herkunft
  && /amtlich 2,80 % · an die Restnutzungsdauer angepasst \(N, DealPilot-Anpassung, § 33 ImmoWertV\)/.test(w1.zins_herkunft.etikett), w1 && w1.zins_herkunft && w1.zins_herkunft.etikett);
const w2 = await lz({ einheiten: 8, rnd: 40 });
pruefe('K3', 'WPS: 40 J. (unter 20 J. Abstand) amtlich 2,8 % unveraendert', w2 && w2.wert === 2.8 && (!w2.anpassung || w2.anpassung.art !== 'rnd_dealpilot'), w2 && w2.wert);
const w3 = await lz({ einheiten: 8, rnd: 52.6 }, 3.1);
pruefe('K4', 'eigener Zins schlaegt die Anpassung (Stufe E, 3,1 %)', w3 && w3.stufe === 'E' && w3.wert === 3.1 && !w3.anpassung, w3 && w3.stufe);
const w4 = await WPS.liegenschaftszins({ ags: '05758', objektart: 'efh', anzahlWe: 1, stichtag: '2026-12-10', brwSqm: 120,
  objekt: { objart: 'efh', haustyp: 'freistehend', einheiten: 1, restnutzungsdauer: 70 } });
pruefe('K5', 'WPS: EFH Herford 70 J. unveraendert', w4 && (!w4.anpassung || w4.anpassung.art !== 'rnd_dealpilot'), w4 && w4.wert);

/* ── Gegenproben ───────────────────────────────────────────────────── */
const mit = (aend) => Object.assign(kopie(D), aend);
pruefe('G1', 'ausgeschaltet -> keine Anpassung', K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 52.6, einheiten: 8, daten: mit({ eingeschaltet: false }) }).angepasst === false);
pruefe('G2', 'Richtung nach unten gesperrt -> kurze RND unveraendert', K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 8, einheiten: 8,
  daten: mit({ richtung: { nach_oben: true, nach_unten: false } }) }).grund === 'richtung_nicht_getragen');
const ohneRnd = kopie(herf); delete ohneRnd.modellansaetze.restnutzungsdauer_mittel;
pruefe('G3', 'Satz ohne Ø RND -> keine Anpassung', K.lzsRndAnpassung({ satz: ohneRnd, wert_pct: 2.8, rnd: 60, einheiten: 8 }).grund === 'keine_rnd_im_satz');
pruefe('G4', 'genau 20 J. Abstand -> keine Anpassung, 20,1 J. -> Anpassung', K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 51, einheiten: 8 }).angepasst === false
  && K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 51.1, einheiten: 8 }).angepasst === true);
const eng = Object.assign(kopie(herf), { streuung: 0.4 });
const gEng = K.lzsRndAnpassung({ satz: eng, wert_pct: 2.8, rnd: 52.6, einheiten: 8 });
pruefe('G5', 'Streuung 0,4 -> Deckel 0,2 pp (3,00 %)', gEng.zins_pct === 3 && gEng.deckel_pp === 0.2, gEng.zins_pct);
const weit = K.lzsRndAnpassung({ satz: herf, wert_pct: 2.8, rnd: 52.6, einheiten: 8, daten: mit({ deckel_pp: 5, deckel_streuung_anteil: 5, lernbereich: { rnd_min: 15, rnd_max: 80 } }) });
pruefe('G6', 'ohne Deckel und Lernbereich waere es mehr (Deckel und Kappung wirken)', weit.zins_pct > anp.zins_pct - 1e-9 && weit.delta_pp > 0.5, weit.delta_pp);
const ohneEtikett = Object.assign(kopie(anp), { art: 'funktion' });
const eF = ew(anp.zins_pct, ohneEtikett);
pruefe('G7', 'andere Anpassungsart -> kein N-Abzug in der Belastbarkeit', !eF.belastbarkeit.abzuege.some((t) => /an die Restnutzungsdauer angepasst/.test(t)));

/* ── betroffene Saetze ─────────────────────────────────────────────── */
const betr = lzsS.filter((x) => K.istMfhZweig(x.zweig) && (!x.formel || x.formel.form === 'konstante') && !(Array.isArray(x.korrekturen) && x.korrekturen.length)
  && K.lzsRndAnpassung({ satz: x, wert_pct: x.formel && x.formel.wert, rnd: 80, einheiten: 8 }).grund !== 'keine_rnd_im_satz'
  && K.lzsRndAnpassung({ satz: x, wert_pct: x.formel && x.formel.wert, rnd: 80, einheiten: 8 }).grund !== 'rnd_band_des_ausschusses');
const gaa = new Set(betr.map((x) => x.gaa_name));
console.log('lzs-rnd-anpassung-pruefen v7440 · Steigung ' + s + ' pp/Jahr, Lernbereich ' + D.lernbereich.rnd_min + '-' + D.lernbereich.rnd_max + ' J., Variante ' + D.variante
  + ', Richtung ' + (D.richtung.nach_unten ? 'beide' : 'nur oben'));
console.log('Herford: 2,8 % -> ' + anp.zins_pct + ' % · Ertragswert ' + e0.wert.toLocaleString('de-DE') + ' -> ' + e1.wert.toLocaleString('de-DE') + ' €');
console.log('anpassbare Saetze im Register (MFH, konstant, mit Ø RND): ' + betr.length + ' Saetze, ' + gaa.size + ' Ausschuesse');
console.log(gruen + ' gruen, ' + rot + ' rot');
for (const r of rote) console.log('  ROT ' + r);
process.exit(rot ? 1 : 0);
