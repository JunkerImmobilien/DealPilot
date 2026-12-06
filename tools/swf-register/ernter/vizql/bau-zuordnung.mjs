#!/usr/bin/env node
/* bau-zuordnung.mjs · Ernte 06.12.2026 (Zuordnung → Gemeindesätze)
 *
 * Baut aus den Sperren, bei denen laut amtlichem Dashboard die GANZE Gemeinde
 * (bzw. der ganze Kreis) EINE Lageklasse hat (tools/zuordnung-messen.mjs:
 * Ergebnis „durch_ags“), gewöhnliche Vergleichsfaktor-Sätze — ohne neues
 * Merkmal im Kern:
 *
 *   A  GAG Northeim, Reihenhäuser/DHH (2026_vg_rh_nomnom, _nomgs, _nomhol, _nomakoha):
 *      Lage aus der Zuordnungstabelle (Blatt 24/25/27, „Lage einblenden“),
 *      Wert = Zeile dieser Lage der Tabelle „Wert je m² Wohnfläche in Abhängigkeit
 *      von Baujahr und Lage“ (Tabbjmolage) als stufen_1d über das mod. Baujahr,
 *      dazu die Umrechnungskoeffizienten BRW, Grundstücksfläche, Wohnfläche,
 *      Unterkellerung des Dashboards.
 *   B  GAG Otterndorf, LK Rotenburg (Wümme), EFH und RH (2026_efh_vg_ottrow,
 *      2026_rh_vg_ottrow): Normobjekt + Umrechnungskoeffizienten, Lage aus dem
 *      Blatt „UK LAGE“ (Gemeinde-/Samtgemeindeliste wörtlich) als fester Faktor
 *      je Gemeinde — 57 Gemeinden × 2 Zweige.
 *
 * Die ersetzten Sperren werden aus vgf-ni-2026-teil2.json genommen, NUR für
 * genau diese AGS/Zweige. Gemarkung/Zone als Merkmal wird NICHT gebaut
 * (Entscheidung Marcel offen).
 *
 *   node bau-zuordnung.mjs              Trockenlauf, Liste und Fehler
 *   node bau-zuordnung.mjs --schreiben  schreibt vgf-ni-2026-zuordnung.json und teil2
 *
 * Liest die Dashboards live (VizQL-Bootstrap, tab.mjs), die Zuordnung aus
 * register/zuordnung/ni-northeim-2026.json und ni-otterndorf-2026.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as PF from './pfade.mjs';
import * as T from './tab.mjs';

const SCHREIBEN = process.argv.includes('--schreiben');
const HEUTE = new Date().toISOString().slice(0, 10);
const ZD = join(PF.REGISTER, 'zuordnung');
const nom = JSON.parse(readFileSync(join(ZD, 'ni-northeim-2026.json'), 'utf8'));
const ott = JSON.parse(readFileSync(join(ZD, 'ni-otterndorf-2026.json'), 'utf8'));
const bor = JSON.parse(readFileSync(join(ZD, 'ni-boris-gemarkungen-wgfz-2026.json'), 'utf8'));
const TEIL2 = join(PF.REGISTER, 'vgf-ni-2026-teil2.json');
const NEU = join(PF.REGISTER, 'vgf-ni-2026-zuordnung.json');
const teil2Text = readFileSync(TEIL2, 'utf8');
const CRLF = teil2Text.includes('\r\n');
const teil2 = JSON.parse(teil2Text);
const fehler = [];

/* ── Bootstrap → Daten je Blatt (Verfahren wie tableauscraper) ─────────── */
async function daten(wb, view) {
  const s = await T.sitzung(wb, view);
  const sec = s.boot[1];
  const segs = sec.secondaryInfo.presModelMap.dataDictionary.presModelHolder.genDataDictionaryPresModel.dataSegments;
  const cols = {};
  for (const k of Object.keys(segs)) for (const c of segs[k].dataColumns) cols[c.dataType] = (cols[c.dataType] || []).concat(c.dataValues);
  const zones = sec.secondaryInfo.presModelMap.vizData.presModelHolder.genPresModelMapPresModel.presModelMap;
  const out = {};
  for (const [name, z] of Object.entries(zones)) {
    const pd = z.presModelHolder.genVizDataPresModel.paneColumnsData; if (!pd) continue;
    const res = {};
    for (const vc of pd.vizDataColumns) {
      if (!vc.fieldCaption) continue;
      for (let i = 0; i < vc.paneIndices.length; i++) {
        const pc = pd.paneColumnsList[vc.paneIndices[i]].vizPaneColumns[vc.columnIndices[i]];
        const idx = pc.aliasIndices && pc.aliasIndices.length ? pc.aliasIndices : pc.valueIndices;
        res[vc.fieldCaption] = idx.map((j) => (j >= 0 ? cols[vc.dataType][j] : cols.cstring[-j - 1]));
      }
    }
    out[name] = res;
  }
  /* Texte des ganzen Dashboards (Quelle, Datenbasis, Veröffentlichung) */
  out._texte = T.texte(await T.svg(s, s.view === 'Dashboard1' ? 'Dashboard 1' : s.view));
  return out;
}
const r4 = (x) => Math.round(Number(x) * 1e4) / 1e4;
const stufen = (achse, werte) => Object.fromEntries(achse.map((a, i) => [String(a), r4(werte[i])]));
const de = (n) => Number(n).toLocaleString('de-DE');
const quelleZeile = (txt) => txt.find((t) => /^Quelle:/.test(t)) || null;
const datumAus = (zeile, was) => { const m = new RegExp(was + ':\\s*(\\d{2})\\.(\\d{2})\\.(\\d{4})').exec(zeile || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };

const QV = '© Gutachterausschüsse für Grundstückswerte in Niedersachsen 2026, dl-de/by-2-0 (www.govdata.de/dl-de/by-2-0), https://immobilienmarkt.niedersachsen.de';
const BESCHR = { fundstelle: 'Beschreibung der Dashboards 2026 (GAG Niedersachsen), Kap. 7.1 Vergleichsfaktoren, S. 68–69',
  wortlaut: 'Modell: Vergleichsfaktor des Normobjekts, Umrechnungskoeffizienten für alle Einflussgrößen; Wertebereiche der Diagramme begrenzen die Verwendbarkeit; modifiziertes Baujahr mit Gesamtnutzungsdauer 80 Jahre.',
  url: 'https://www.gag.niedersachsen.de/download/225507/Beschreibung_der_Dashboards.pdf' };
const AUSSERHALB = '„Die in den Diagrammen enthaltenen Wertebereiche geben den Rahmen für die Verwendbarkeit des zu Grunde liegenden Modells wieder. Für Objekte, deren Eigenschaften außerhalb dieses Rahmens liegen, sind die Vergleichsfaktoren nicht zu verwenden.“ (Kap. 7.1)';
const MODELL = {
  modellgrundlage: '§ 20 ImmoWertV; Beschreibung der Dashboards 2026 (GAG Niedersachsen, download/225507), Kap. 7.1–7.4 Vergleichsfaktoren',
  berechnungsmodell: 'multiple Regression; Vergleichswert = Wohnfläche × Vergleichsfaktor des Normobjekts × Umrechnungskoeffizienten der abweichenden Merkmale',
  'bezugsmaßstab': 'Euro je Quadratmeter Wohnfläche, Wert der baulichen Anlagen und des Grund und Bodens',
  modifiziertes_baujahr: '„ergibt sich aus dem Bewertungsjahr (Stichtag), der Gesamtnutzungsdauer (bei Wohnhäusern 80 Jahre) und der modifizierten Restnutzungsdauer“ nach Anlage 2 ImmoWertV (Beschreibung der Dashboards, Kap. 7.1): mod. Baujahr = Stichtagsjahr − (80 − modifizierte RND).',
  gnd_jahre: 80,
  wertebereich: AUSSERHALB
};
const KOPF = { land_code: 'NI', kennzahl: 'vergleichsfaktor', berichtsjahr: 2026, modellversion: 'GMD 2026 (Vergleichsfaktor-Dashboard)',
  quelle_parser: 'VGF-NI-VIZQL-zuordnung-20261206', lizenz: 'dl-de/by-2-0', quellenvermerk: QV, verwendung: 'produkt' };
const kurve = (bez, feld, achse, werte, einheit) => ({ bez, feld, art: 'stufen', wirkung: 'multiplikativ', rundung_stellen: 4, stufen: stufen(achse, werte),
  hinweis: `Stützpunkte ${achse[0]} bis ${achse[achse.length - 1]}${einheit || ''} aus den Dashboard-Daten (ungerundet; das Dashboard zeigt zwei Nachkommastellen). Bei der Normstelle 1,00.` });
const bed = (feld, bez, achse) => ({ feld, bez, mindestens: Number(achse[0]), hoechstens: Number(achse[achse.length - 1]),
  text: `zwischen ${achse[0]} und ${achse[achse.length - 1]} liegt (Wertebereich des Diagramms; außerhalb „nicht zu verwenden“)` });

const neu = [];
const weg = new Set();
const sperreFinden = (ags, zweig, re) => {
  const i = teil2.findIndex((s) => s.ags === ags && s.zweig === zweig && s.vollstaendig === false && s.zugang === 'frei' && re.test(s.quelle_url + ' ' + s.warum_kein_wert));
  if (i < 0) { fehler.push(`Sperre fehlt: ${ags} ${zweig} ${re}`); return null; }
  return i;
};

/* ═══ A · GAG Northeim, Reihenhäuser/DHH ═══════════════════════════════ */
const NOM = [
  /* 03155006 Kalefeld bleibt Sperre: die Gemarkung Oldenrode gibt es zweimal (Kalefeld 036342, Moringen 036121),
     das Blatt nennt „Oldenrode“ nur EINMAL (Lage03) ohne Nummer - welche gemeint ist, sagt das Dokument nicht
     (Zweifelsfall, Bericht Ernte-2026-12-06-zuordnung-saetze.md). */
  ['2026_vg_rh_nomnom', '2026_vg_rh_nomnom/Blatt 25', 'Blatt 25', ['03155002', '03155007']],
  ['2026_vg_rh_nomgs', '2026_vg_rh_nomgs/Blatt 25', 'Blatt 25', ['03153008', '03153012', '03153016', '03153018', '03153019']],
  ['2026_vg_rh_nomhol', '2026_vg_rh_nomhol/Blatt 27', 'Blatt 27', ['03255']],
  ['2026_vg_rh_nomakoha', '2026_vg_rh_nomakoha/Blatt 24', 'Blatt 24', ['03159002', '03159003', '03159004', '03159019', '03159026', '03159036', '03159012', '03159018', '03159020', '03159039']]
];
for (const [wb, tabId, blatt, agsListe] of NOM) {
  const d = await daten(wb, 'Dash');
  const tab = nom.tabellen.find((t) => t.id === tabId);
  const tb = d.Tabbjmolage;
  const zeile = (lage) => { const o = {}; tb.Baujwert.forEach((bj, i) => { if (tb.Lagewert[i] === lage) o[String(bj)] = Number(tb['ATTR(Wert)'][i]); }); return Object.fromEntries(Object.entries(o).sort((a, b) => a[0] - b[0])); };
  const so = d['Stichprobenübersicht']; const nObj = (m) => String(so.Normobjekt[so.Merkmal.indexOf(m)] ?? '').trim();
  const titel = d.Titel; const subkreis = titel.Subkreisname[0];
  const fall = Number((d.Stichprobenanzahl['ATTR(Stanzahl)'] || [])[0]);
  const wt = d.Tabweitere || d['Blatt 26'];
  const keller = {}; (wt.Weitere || []).forEach((w, i) => { if (w === 'Unterkellerung') keller[wt['Text Einschränkung Anwendungsbereich'][i]] = Number(wt.Weiterevgfk[i]); });
  const qz = quelleZeile(d._texte);
  const veroeff = datumAus(qz, 'Tag der Veröffentlichung'); const basis = datumAus(qz, 'Datenbasis');
  if (!veroeff || !basis) fehler.push(`${wb}: Quelle/Datenbasis nicht gelesen`);
  if (!(keller['nicht unterkellert'] > 0 && keller['voll unterkellert'] === 1)) fehler.push(`${wb}: Unterkellerung nicht gelesen ${JSON.stringify(keller)}`);
  const brw = d.Diabrw, fl = d.Diaflac, wf = d.Diawofl;
  const quelle = `https://public.tableau.com/views/${wb}/Dash`;
  for (const ags of agsListe) {
    const i = sperreFinden(ags, 'rhdhh', new RegExp(wb + '\\b')); if (i === null) continue;
    const sp = teil2[i];
    const eintr = tab.eintraege.filter((e) => e.ags && e.ags.startsWith(ags));
    const klassen = [...new Set(eintr.map((e) => e.klasse))];
    /* Gegenprobe gegen das BORIS-NI-Gemarkungsverzeichnis: jede Gemarkung der Gemeinde muss in der Tabelle stehen */
    const verz = (bor.gemarkungsverzeichnis[ags.slice(0, 5)] || []).filter((g) => g.ags.startsWith(ags) && !/forst/i.test(g.gemarkung));
    const ohne = verz.filter((g) => !tab.eintraege.some((e) => (e.gemarkungsnr && e.gemarkungsnr === g.gemarkungsnr)));
    if (klassen.length !== 1) { fehler.push(`${ags}: ${klassen.length} Klassen ${klassen}`); continue; }
    if (ohne.length) { fehler.push(`${ags}: Gemarkungen ohne Lage ${ohne.map((g) => g.gemarkung)}`); continue; }
    const lage = klassen[0]; const lageWort = 'LAGE ' + lage.slice(4);
    const st = zeile(lageWort);
    const kv = tab.klassen_werte.werte[lage];
    if (JSON.stringify(st) !== JSON.stringify(kv)) fehler.push(`${ags}: Tabelle ${lageWort} weicht von der Zuordnungsdatei ab ${JSON.stringify(st)} / ${JSON.stringify(kv)}`);
    const gebiet = sp.gebiet_name;
    const gemarkWort = eintr.map((e) => `${e.name_dokument}: ${e.klasse}`).join('; ');
    const norm = `Reihenhaus oder Doppelhaushälfte, ${subkreis} (Baujahre ${titel.Baujahr[0]}), ${lageWort} – Normobjekt des Dashboards: Kaufzeitpunkt ${nObj('Kaufzeitpunkt')} · Bodenrichtwert [€/m²] ${nObj('Bodenrichtwert [€/m²]')} · Modernisierungsgrad ${nObj('Modernisierungsgrad')} · Baujahr ${nObj('Baujahr')} · Grundstücksfläche [m²] ${nObj('Grundstücksfläche [m²]')} · Wohnfläche [m²] ${nObj('Wohnfläche [m²]')} · Stellung des Gebäudes ${nObj('Stellung des Gebäudes')} · Keller ${nObj('Keller')} · Konstruktionsweise ${nObj('Konstruktionsweise')} · Garage ${nObj('Garage')}. Wohnflächenpreis in ${lageWort} bei mod. Baujahr 1980: ${de(st['1980'])} €/m² (Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“).`;
    neu.push({
      ...KOPF, zweig: 'rhdhh', objektart: 'rhdhh', gaa_name: 'Gutachterausschuss für Grundstückswerte Northeim',
      formel: {
        form: 'stufen_1d', achse_feld: 'baujahr_modifiziert', achse_bez: 'modifiziertes Baujahr', stufen: st,
        liefert: 'wert_eur', rundung_stellen: 0, liefert_einheit: 'Euro je Quadratmeter Wohnfläche', normobjekt: norm,
        bedingungen: [bed('brw', 'Bodenrichtwert', brw.Brw), bed('flaeche', 'Grundstücksfläche', fl.Flac), bed('wohnflaeche', 'Wohnfläche', wf.Wofl),
          { feld: 'baujahr', bez: 'Baujahr', mindestens: 1950, text: 'ab 1950 liegt (Dashboard: „Baujahre: ab 1950“)' }],
        hinweis: `Zeile ${lageWort} der Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“ (Blatt „Tabbjmolage“): Wohnflächenpreis des Normobjekts je modifiziertem Baujahr ${Object.keys(st)[0]}–${Object.keys(st).at(-1)}. Die Lage ist für diesen Gebietsschlüssel fest: laut Zuordnungstabelle des Dashboards (${blatt}, „Lage einblenden“) liegt jede Gemarkung von ${gebiet} in ${lage}. Kein Wert außerhalb (stufen_1d extrapoliert nicht).`,
        pruefbeispiel: { art: 'Normprobe', objekt: `Normobjekt in ${lageWort}, mod. Baujahr 1980`, erwartet_eur_qm: st['1980'], quelle: `Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“, Zeile ${lageWort}, Spalte 1980` }
      },
      korrekturen: [
        kurve('Umrechnungskoeffizient Bodenrichtwert (Diagramm „Diabrw“)', 'brw', brw.Brw, brw['SUM(Brwvgfk)']),
        kurve('Umrechnungskoeffizient Grundstücksfläche (Diagramm „Diaflac“)', 'flaeche', fl.Flac, fl['SUM(Flacvgfk)']),
        kurve('Umrechnungskoeffizient Wohnfläche (Diagramm „Diawofl“)', 'wohnflaeche', wf.Wofl, wf['SUM(Woflvgfk)']),
        { bez: 'Umrechnungskoeffizient Unterkellerung (Tabelle „weitere Umrechnungskoeffizienten“)', feld: 'unterkellerung_pct', art: 'band', wirkung: 'multiplikativ',
          baender: [{ von: 0, bis: 0, zuschlag: keller['nicht unterkellert'], bez: 'nicht unterkellert' }, { von: 100, bis: 100, zuschlag: 1, bez: 'voll unterkellert' }],
          hinweis: `Dashboard: nicht unterkellert ${keller['nicht unterkellert']}, voll unterkellert 1 (Normobjekt). Als Band über den unterkellerten Anteil in Prozent abgelegt (0 % = nicht, 100 % = voll unterkellert; ein Teilkeller ist im Dashboard nicht beschrieben und bleibt offen).` }
      ],
      modellansaetze: { ...MODELL, kauffaelle: fall, datenbasis: basis, veroeffentlicht: veroeff,
        standardabweichung_eur_qm: Math.round(Number(Object.values(d).map((x) => x && (x['SUM(Std Abw)'] || x['Std Abw'])).find(Boolean)?.[0])) || null,
        stichprobe: Object.fromEntries(so.Merkmal.map((m, k) => [m, { norm: String(so.Normobjekt[k]).trim(), min: String(so['Min.'][k]).trim() || null, max: String(so['Max.'][k]).trim() || null, median: String(so.Median[k]).trim() || null }])) },
      geltungsbereich: { sachlich: 'Reihenhäuser und Doppelhaushälften, Baujahre ab 1950', objektarten: ['dhh', 'rh'], objektarten_ausgeschlossen: ['efh', 'zfh', 'mfh', 'etw'],
        extrapolation: 'gesperrt', ausserhalb_wortlaut: AUSSERHALB, raeumlich: gebiet, lage_dashboard: lageWort },
      zuordnung_herkunft: { tabelle: tabId, datei: 'marktbericht/backend/src/lib/register/zuordnung/ni-northeim-2026.json', merkmal_dokument: 'Gemarkung/Ort → Lagezone',
        klasse: lage, gemarkungen: eintr.map((e) => e.name_dokument), gemarkungen_boris: verz.length,
        regel: 'Jede Gemarkung des Gebiets steht in der Zuordnungstabelle des Dashboards mit derselben Lagezone; die Lage hängt damit am Gebietsschlüssel, kein weiteres Merkmal nötig.',
        abgleich: 'Gemarkungsnummern aus BORIS-NI (boris_2026_wfs, © GDI-NI, dl-de/by-2-0), nicht aus dem Dashboard', gelesen_am: HEUTE },
      belege: [
        { fundstelle: `Dashboard ${wb} (Tableau Public, Profil ogagmd2026, Ansicht „Dash“), Blätter Tabbjmolage, Diabrw, Diaflac, Diawofl, ${d.Tabweitere ? 'Tabweitere' : 'Blatt 26'}, Stichprobenanzahl, Stichprobenübersicht, Titel; Bootstrap-Daten der VizQL-Sitzung vom ${HEUTE}`,
          wortlaut: `Vergleichsfaktoren für Reihenhäuser oder Doppelhaushälften – ${subkreis} – (Baujahre: ${titel.Baujahr[0]}) · ${qz}`, url: quelle },
        { fundstelle: `Dashboard ${wb}, ${blatt} (Zuordnung Gemarkung/Ort → Lagezone, im Dashboard hinter „Lage einblenden“), gelesen ${HEUTE}`,
          wortlaut: gemarkWort, url: quelle },
        BESCHR
      ],
      stufe: 'B', stufe_grund: 'Amtliche Basiswerte je Lage und Umrechnungskoeffizienten aus den Dashboard-Daten; Lage aus der Zuordnungstabelle des Dashboards (ganze Gemeinde eine Lage); kein Anwendungsbeispiel.',
      fallzahl: fall, streuung: null, stichtag: '2025-07-01', stichtag_hinweis: `Kaufzeitpunkt des Normobjekts 01.07.2025; Datenbasis laut Dashboard ${basis}.`,
      quelle_url: quelle, fundstelle: `Dashboard ${wb}, Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“ (${lageWort}), Diagramme Diabrw, Diaflac, Diawofl, Unterkellerung; Lage aus ${blatt}`,
      baujahr_von: 1950, ags, ebene: sp.ebene, gebiet_name: gebiet
    });
    weg.add(i);
  }
}

/* ═══ B · GAG Otterndorf, LK Rotenburg (Wümme) ══════════════════════════ */
for (const [wb, zweig, art, ausgeschl, teilmarkt] of [
  ['2026_efh_vg_ottrow', 'ezfh', ['efh', 'zfh'], ['dhh', 'rh', 'mfh', 'etw'], 'Ein- und Zweifamilienhäuser'],
  ['2026_rh_vg_ottrow', 'rhdhh', ['dhh', 'rh'], ['efh', 'zfh', 'mfh', 'etw'], 'Reihenhäuser und Doppelhaushälften']]) {
  const d = await daten(wb, 'Dashboard1');
  const tab = ott.tabellen.find((t) => t.id === wb + '/UK LAGE');
  const i = sperreFinden('03357', zweig, new RegExp(wb + '\\b')); if (i === null) continue;
  const so = d['Stichprobenübersicht'];
  const norm = Object.fromEntries(so.Merkmal.map((m, k) => [m, String(so.Norm[k]).trim()]));
  const nw = Number(d['Vergleichswert Normobjekt']['Schätzwert'][0]);
  const kh = d['Vergleichswert Normobjekt']['SUM(Conf High)'][0], kl = d['Vergleichswert Normobjekt']['SUM(Conf Low)'][0];
  const fall = Number(Object.values(d.Stichprobenanzahl)[0][0]);
  const qz = quelleZeile(d._texte);
  const veroeff = datumAus(qz, 'Tag der Veröffentlichung'); const basis = datumAus(qz, 'Datenbasis');
  if (!veroeff || !basis) fehler.push(`${wb}: Quelle/Datenbasis nicht gelesen`);
  const ul = d['UK LAGE'];
  const klassenFaktor = {}; ul['Stützpunkt txt'].forEach((t, k) => { klassenFaktor[t.replace(/;\s*/g, '; ')] = Number(ul['SUM(Umrechnungskoeffizient)'][k]); });
  const uk = (blatt) => d[blatt] ? [d[blatt]['Stützpunkt'], d[blatt]['SUM(Umrechnungskoeffizient)']] : null;
  const korr = []; const bedingungen = [];
  const plan = [['UK BJMO', 'baujahr_modifiziert', 'Umrechnungskoeffizient modifiziertes Baujahr (Diagramm „UK BJMO“)', 'modifiziertes Baujahr'],
    ['UK BRWB', 'brw', 'Umrechnungskoeffizient aktueller Bodenrichtwert (Diagramm „UK BRWB“)', 'aktueller Bodenrichtwert'],
    ['UK FLAC', 'flaeche', 'Umrechnungskoeffizient Grundstücksfläche (Diagramm „UK FLAC“)', 'Grundstücksfläche'],
    ['Vergleichswert Diagramm', 'wohnflaeche', 'Umrechnungskoeffizient Wohnfläche (Diagramm „Vergleichswert Diagramm“)', 'Wohnfläche']];
  const blaetter = [];
  for (const [blatt, feld, bez, bbez] of plan) {
    const u = uk(blatt); if (!u) continue;
    const ax = u[0].map(Number); korr.push(kurve(bez, feld, ax, u[1])); bedingungen.push(bed(feld, bbez, ax)); blaetter.push(blatt);
    if (Math.abs(u[1][u[0].indexOf(String(feld === 'baujahr_modifiziert' ? norm['Modifiziertes Baujahr'] : feld === 'brw' ? norm['aktueller Bodenrichtwert [€/m²]'] : feld === 'flaeche' ? norm['Grundstücksfläche [m²]'] : norm['Wohnfläche [m²]']))] - 1) > 1e-9) fehler.push(`${wb} ${blatt}: an der Normstelle nicht 1,00`);
  }
  for (const b of ['UK STST', 'UK KGES']) if (d[b]) fehler.push(`${wb}: ${b} führt Daten — Satz muss ihn tragen`);
  const normText = `Vergleichsfaktoren für ${teilmarkt} – Landkreis Rotenburg (Wümme) – Normobjekt des Dashboards: ` + Object.entries(norm).map(([k, v]) => `${k} ${v}`).join(' · ')
    + `. Vergleichsfaktor des Normobjekts ${de(Math.round(nw))} €/m² (95 %-Konfidenz ${kl} bis ${kh} €/m²); die Lage wirkt über den Umrechnungskoeffizienten „UK LAGE“ (keine Normlage, beide Klassen ≠ 1,00).`;
  const quelle = `https://public.tableau.com/views/${wb}/Dashboard1`;
  const sp = teil2[i];
  for (const e of tab.eintraege) {
    const klasseDok = Object.keys(klassenFaktor).find((k) => k.split('; ').map((x) => x.trim()).includes(e.name_dokument));
    if (!klasseDok) { fehler.push(`${wb}: ${e.name_dokument} in keiner UK-LAGE-Klasse`); continue; }
    const f = klassenFaktor[klasseDok];
    if (Math.abs(r4(f) - e.koeffizient) > 0.005) fehler.push(`${wb}: ${e.name_dokument} Faktor ${f} ≠ Zuordnungsdatei ${e.koeffizient}`);
    e.ags.forEach((ags, k) => {
      const name = e.gemeinden[k];
      const gebiet = e.art === 'samtgemeinde' ? `${name.replace(/, Stadt$/, '')} (${e.name_dokument.replace(/^SG /, 'Samtgemeinde ')}, Landkreis Rotenburg (Wümme))` : `${name.replace(/, Stadt$/, '')} (Landkreis Rotenburg (Wümme))`;
      neu.push({
        ...KOPF, zweig, objektart: zweig, gaa_name: 'Gutachterausschuss für Grundstückswerte Otterndorf',
        formel: { form: 'konstante', wert: Math.round(nw * 100) / 100, liefert: 'wert_eur', rundung_stellen: 0, liefert_einheit: 'Euro je Quadratmeter Wohnfläche', normobjekt: normText, bedingungen,
          hinweis: `Wert des Normobjekts aus den Dashboard-Daten (ungerundet ${nw}; angezeigt ${de(Math.round(nw))} €/m²). Die Umrechnungskoeffizienten wirken multiplikativ, die Lage „${klasseDok}“ ist für diesen Gebietsschlüssel fest. Zwischen den Stützpunkten linear interpoliert (das Dashboard zeigt nur die Stützpunkte; über die Interpolation sagt die Modellbeschreibung nichts).`,
          pruefbeispiel: { art: 'Normprobe', objekt: 'Normobjekt des Dashboards (ohne Lage)', erwartet_eur_qm: Math.round(nw), quelle: 'Ergebnisfeld „Wohnflächenpreis“ des Dashboards' } },
        korrekturen: [...korr, { bez: `Lage ${e.name_dokument}`, feld: 'wohnflaeche', art: 'band', wirkung: 'multiplikativ', fest: true,
          baender: [{ von: 0, bis: 100000, zuschlag: r4(f), bez: 'fest fuer diesen Satz' }],
          hinweis: `Umrechnungskoeffizient Lage aus dem Dashboard („UK LAGE“: Klasse „${klasseDok}“ = ${r4(f)}, angezeigt ${f.toFixed(2).replace('.', ',')}), für diesen Gebietsschlüssel fest${e.art === 'samtgemeinde' ? ` (Mitgliedsgemeinde der ${e.name_dokument.replace(/^SG /, 'Samtgemeinde ')})` : ''}. Technisch als Band ueber die Wohnflaeche 0 bis 100.000 m² abgelegt, damit der Faktor immer greift; er haengt nicht von der Wohnflaeche ab.` }],
        modellansaetze: { ...MODELL, kauffaelle: fall, datenbasis: basis, veroeffentlicht: veroeff,
          stichprobe: Object.fromEntries(so.Merkmal.map((m, k) => [m, { norm: String(so.Norm[k]).trim(), min: String(so.Minimum[k]).trim(), max: String(so.Maximum[k]).trim(), median: String(so.Median[k]).trim() }])) },
        geltungsbereich: { sachlich: `Vergleichsfaktoren für ${teilmarkt} – Landkreis Rotenburg (Wümme)`, objektarten: art, objektarten_ausgeschlossen: ausgeschl, extrapolation: 'gesperrt', ausserhalb_wortlaut: AUSSERHALB,
          raeumlich: gebiet, lage_dashboard: klasseDok },
        zuordnung_herkunft: { tabelle: wb + '/UK LAGE', datei: 'marktbericht/backend/src/lib/register/zuordnung/ni-otterndorf-2026.json', merkmal_dokument: 'Gemeinde/Samtgemeinde → Lageklasse (wörtlich)',
          klasse: klasseDok, einheit_dokument: e.name_dokument, art: e.art,
          regel: 'Das Blatt „UK LAGE“ nennt je Klasse die Gemeinden und Samtgemeinden wörtlich; die Lage hängt am Gebietsschlüssel.',
          abgleich: e.art === 'samtgemeinde' ? 'Mitgliedsgemeinden der Samtgemeinde aus dem Gemeindeverzeichnis Destatis GV-ISys 31.12.2024 (Gemeindeverband), nicht aus dem Dashboard' : 'Gemeindeschlüssel aus dem Gemeindeverzeichnis Destatis GV-ISys 31.12.2024',
          gelesen_am: HEUTE },
        belege: [
          { fundstelle: `Dashboard ${wb} (Tableau Public, Profil ogagmd2026, Ansicht „Dashboard 1“), Blätter Stichprobenanzahl, Stichprobenübersicht, ${blaetter.join(', ')}, UK LAGE, Vergleichswert Normobjekt, Überschrift1, Überschrift2; Bootstrap-Daten der VizQL-Sitzung vom ${HEUTE}`,
            wortlaut: `Vergleichsfaktoren für ${teilmarkt} – Landkreis Rotenburg (Wümme) – Stichprobenübersicht und Normobjekt · ${qz}`, url: quelle },
          { fundstelle: `Dashboard ${wb}, Blatt „UK LAGE“ (Umrechnungskoeffizient bei abweichender Lage), gelesen ${HEUTE}`,
            wortlaut: `${klasseDok}: ${f.toFixed(2).replace('.', ',')}`, url: quelle },
          BESCHR
        ],
        stufe: 'B', stufe_grund: 'Amtliches Modell (Normobjekt und Umrechnungskoeffizienten) vollständig aus den Daten des Dashboards übernommen, Lage je Gemeinde wörtlich aus „UK LAGE“; Stufe B statt A, weil kein Anwendungsbeispiel veröffentlicht ist (Prüfung nur am Normobjekt) und zwischen den Stützpunkten linear interpoliert wird.',
        fallzahl: fall, streuung: null, stichtag: '2026-01-01', stichtag_hinweis: `Kaufdatum des Normobjekts; Datenbasis laut Dashboard ${basis}.`,
        quelle_url: quelle, fundstelle: `Dashboard ${wb}, Blatt „Vergleichswert Normobjekt“, Umrechnungskoeffizienten-Diagramme und „UK LAGE“`,
        ags, ebene: 'gemeinde', gebiet_name: gebiet
      });
    });
  }
  if (sp) weg.add(i);
}

/* ═══ Prüfen, schreiben ═════════════════════════════════════════════════ */
const agsZweig = new Set();
for (const s of neu) { const k = s.ags + '/' + s.zweig; if (agsZweig.has(k)) fehler.push('doppelt ' + k); agsZweig.add(k); }
const rot = neu.filter((s) => s.ags.startsWith('03357'));
if (rot.length !== 114) fehler.push(`Rotenburg: ${rot.length} statt 114 Sätze`);
console.log(`neue Sätze: ${neu.length} (Northeim RH ${neu.length - rot.length}, Rotenburg ${rot.length}) · Sperren weg: ${weg.size}`);
for (const s of neu.filter((x) => !x.ags.startsWith('03357'))) console.log('  ', s.ags.padEnd(8), s.zweig, s.geltungsbereich.lage_dashboard, JSON.stringify(s.formel.stufen), s.gebiet_name);
const kl = {}; for (const s of rot) { const k = s.zweig + ' ' + s.korrekturen.at(-1).baender[0].zuschlag; kl[k] = (kl[k] || 0) + 1; } console.log('   Rotenburg', JSON.stringify(kl));
if (fehler.length) { console.log('FEHLER', fehler.length); for (const f of fehler) console.log('  ', f); process.exit(1); }
if (!SCHREIBEN) { console.log('Trockenlauf — nichts geschrieben (--schreiben).'); process.exit(0); }
const nl = (t) => (CRLF ? t.replace(/\n/g, '\r\n') : t);
writeFileSync(NEU, nl(JSON.stringify(neu, null, 1) + '\n'));
writeFileSync(TEIL2, nl(JSON.stringify(teil2.filter((_, k) => !weg.has(k)), null, 1) + '\n'));
console.log('geschrieben:', NEU, 'und', TEIL2);
