#!/usr/bin/env node
/* bau-gemarkung.mjs · gemarkung-1 (07.12.2026, Marcel „1 ja“)
 *
 * Baut aus den Sperren, deren Vergleichsfaktor laut amtlicher Zuordnung an der
 * GEMARKUNG hängt (tools/zuordnung-messen.mjs: „mit_gemarkung“, „teilweise“),
 * Gemeindesätze JE KLASSE mit `geltungsbereich.gemarkung_wahl`. Der Kern
 * (gutachterausschuss.js `_gemarkungWaehlen`) nimmt einen solchen Satz nur bei
 * passender Gemarkung des Objekts; ohne Gemarkung bleibt es beim Weg zum Ausschuss.
 *
 *   A  GAG Northeim, Reihenhäuser/DHH (2026_vg_rh_nomnom, _nomgs): Lagezone je
 *      Gemarkung (Blatt 25), Wert = Zeile der Lage aus „Tabbjmolage“. Vorlage: der
 *      am 06.12. gebaute Satz desselben Dashboards (vgf-ni-2026-zuordnung.json),
 *      Stufen aus `klassen_werte` der Zuordnungsdatei (dort gegen das Dashboard geprüft).
 *   B  GAG Northeim, freistehende EFH ab 1950 (2026_efh_vg_nomnom, _nomgs) und
 *      Altkreis Göttingen (2026_efh_vg_nomgoeorte): Lagekoeffizient je Ortsteil
 *      („UK LAGE“, Ortsteil = Gemarkung). Vorlage: ein Gemeindesatz desselben
 *      Dashboards mit fester Lage, ersetzt wird nur der Lagekoeffizient (ungerundet
 *      aus `formel_vorgemerkt.lage` der Sperre). Bovenden/Eddigehausen und Rosdorf
 *      gehören zum Modell „Stadt Göttingen und die Orte …“ (2026_efh_vg_nomgoemorte).
 *   C  GAA Sachsen-Anhalt, EFH und RH/DHH: Gemarkungen der Großstadtrandlage
 *      (Regionstypen-Zuordnung S. 2–4) → Blatt Magdeburg/Großstadtrandlage (Vorlage:
 *      Barleben 15083040, schon ganz Großstadtrandlage), jede andere Gemarkung →
 *      Blatt des Kreises (Vorlage: Kreissatz), Regel S. 4 „Alle nicht genannten …“.
 *
 * Nicht gebaut (bleiben Sperren, Grund im Bericht): ETW Landkreis Goslar (das
 * Register führt kein ETW-Modell des Dashboards 2026_etw_vg_nomgs, und „Clausthal-
 * Zellerfeld“ ist dort ein Ort, keine Gemarkung).
 *
 *   node bau-gemarkung.mjs              Trockenlauf
 *   node bau-gemarkung.mjs --schreiben  schreibt vgf-gemarkung-2026.json, nimmt die Sperren heraus
 * Offline: liest nur Register- und Zuordnungsdateien. Wiederholbar (Vorlagen bleiben im Register).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as PF from './pfade.mjs';

const SCHREIBEN = process.argv.includes('--schreiben');
const HEUTE = new Date().toISOString().slice(0, 10);
const ZD = join(PF.REGISTER, 'zuordnung');
const lies = (f) => JSON.parse(readFileSync(f, 'utf8'));
const nom = lies(join(ZD, 'ni-northeim-2026.json'));
const bor = lies(join(ZD, 'ni-boris-gemarkungen-wgfz-2026.json'));
const st = lies(join(ZD, 'st-gaa-regionstypen-2025.json'));
const DATEI = {
  teil2: join(PF.REGISTER, 'vgf-ni-2026-teil2.json'),
  ni: join(PF.REGISTER, 'vgf-ni-2026.json'),
  zuo: join(PF.REGISTER, 'vgf-ni-2026-zuordnung.json'),
  st: join(PF.REGISTER, 'vgf-st-2025.json'),
};
const NEU = join(PF.REGISTER, 'vgf-gemarkung-2026.json');
const roh = Object.fromEntries(Object.entries(DATEI).map(([k, f]) => [k, readFileSync(f, 'utf8')]));
const D = Object.fromEntries(Object.entries(roh).map(([k, t]) => [k, JSON.parse(t)]));
const alt = existsSync(NEU) ? lies(NEU) : [];
const fehler = [];
const neu = [];
const weg = { teil2: new Set(), ni: new Set(), st: new Set() };
const kopie = (x) => JSON.parse(JSON.stringify(x));
const n = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
const de4 = (x) => Number(x).toFixed(4).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
const slug = (s) => n(s).slice(0, 24);
const verz = (ags) => (bor.gemarkungsverzeichnis[ags.slice(0, 5)] || []).filter((g) => g.ags.startsWith(ags) && !/forst/i.test(g.gemarkung));

/** Sperre suchen (in teil2, ni oder st) - oder, bei Wiederholung, die schon gebauten Sätze dieses Gebiets. */
function sperre(datei, ags, zweig, re) {
  const i = D[datei].findIndex((s) => s.ags === ags && s.zweig === zweig && s.vollstaendig === false && (!re || re.test(s.quelle_url + ' ' + s.warum_kein_wert)));
  if (i >= 0) { weg[datei].add(i); return D[datei][i]; }
  const a = alt.find((s) => s.ags === ags && s.objektart === zweig && s.sperre_ersetzt);
  if (a) return a.sperre_ersetzt;
  fehler.push(`Sperre fehlt: ${datei} ${ags} ${zweig} ${re || ''}`);
  return null;
}
/** Gemeinsamer Teil jedes neuen Satzes. */
function fertig(v, sp, { zweig, objektart, gw, herkunft, beleg }) {
  v.ags = sp.ags; v.ebene = sp.ebene || 'gemeinde'; v.gebiet_name = sp.gebiet_name;
  v.zweig = zweig; v.objektart = objektart; v.vollstaendig = true;
  delete v.zugang; delete v.warum_kein_wert; delete v.unvollstaendig_grund; delete v.formel_vorgemerkt; delete v._datei;
  v.geltungsbereich = { ...(v.geltungsbereich || {}), raeumlich: sp.gebiet_name + ', Gemarkung(en) der Klasse ' + gw.klasse, gemarkung_wahl: gw };
  v.zuordnung_herkunft = { ...herkunft, gelesen_am: HEUTE };
  v.belege = [...(v.belege || []).filter((b) => !/Zuordnung|Blatt 2[4-7]|Regionstypen/.test(b.fundstelle || '')), beleg];
  v.quelle_parser = 'VGF-GEMARKUNG-20261207 (bau-gemarkung.mjs)';
  /* Herkunft der Ersetzung: die aufgelöste Sperre vollständig (für Wiederholung, Prüfer und Nachvollzug) */
  const { _datei, ...spRein } = sp;
  v.sperre_ersetzt = spRein;
  neu.push(v);
}

/* ═══ A · Northeim/Goslar, Reihenhäuser/DHH ════════════════════════════════ */
const RH = [
  ['2026_vg_rh_nomnom', '2026_vg_rh_nomnom/Blatt 25', 'Blatt 25', ['03155001', '03155003', '03155005', '03155006', '03155009', '03155010', '03155011', '03155012', '03155013']],
  ['2026_vg_rh_nomgs', '2026_vg_rh_nomgs/Blatt 25', 'Blatt 25', ['03153002', '03153017']],
];
for (const [wb, tabId, blatt, agsListe] of RH) {
  const tab = nom.tabellen.find((t) => t.id === tabId);
  const vorlage = D.zuo.find((s) => s.zweig === 'rhdhh' && s.quelle_url.includes('/' + wb + '/'));
  if (!vorlage) { fehler.push(`${wb}: keine Vorlage`); continue; }
  for (const ags of agsListe) {
    const sp = sperre('teil2', ags, 'rhdhh', new RegExp(wb + '\\b')); if (!sp) continue;
    const gm = verz(ags);
    const kl = {}; const offen = [];
    for (const g of gm) {
      const e = tab.eintraege.find((x) => (x.gemarkungsnr && x.gemarkungsnr === g.gemarkungsnr) || (!x.gemarkungsnr && x.abgleich !== 'mehrdeutig' && n(x.name_dokument) === n(g.gemarkung)));
      if (!e) { offen.push(g); continue; }
      (kl[e.klasse] ||= []).push({ nr: g.gemarkungsnr, name: g.gemarkung, name_dokument: e.name_dokument });
    }
    const offenText = offen.length ? 'nicht zugeordnet: ' + offen.map((g) => g.gemarkung + ' (' + g.gemarkungsnr + ')').join(', ')
      + (offen.some((g) => g.gemarkung === 'Oldenrode') ? ' — die Gemarkung Oldenrode gibt es im Kreis Northeim zweimal (Kalefeld 036342, Moringen 036121), das Blatt nennt „Oldenrode – Lage03“ nur einmal ohne Nummer; welche gemeint ist, sagt das Dokument nicht' : '') : null;
    for (const [klasse, liste] of Object.entries(kl).sort()) {
      const lageWort = 'LAGE ' + klasse.slice(4);
      const stf = tab.klassen_werte.werte[klasse];
      if (!stf) { fehler.push(`${ags}: keine Werte für ${klasse}`); continue; }
      const v = kopie(vorlage);
      v.formel.stufen = stf;
      v.formel.normobjekt = v.formel.normobjekt.replace(/LAGE 0\d/g, lageWort).replace(/Wohnflächenpreis in LAGE 0\d bei mod\. Baujahr 1980: [^€]*€/, `Wohnflächenpreis in ${lageWort} bei mod. Baujahr 1980: ${Number(stf['1980']).toLocaleString('de-DE')} €`);
      v.formel.hinweis = `Zeile ${lageWort} der Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“ (Blatt „Tabbjmolage“): Wohnflächenpreis des Normobjekts je modifiziertem Baujahr ${Object.keys(stf)[0]}–${Object.keys(stf).at(-1)}. Die Lage hängt an der Gemarkung: laut Zuordnungstabelle des Dashboards (${blatt}, „Lage einblenden“) liegen ${liste.map((g) => g.name).join(', ')} in ${klasse}. Dieser Satz gilt NUR für diese Gemarkungen. Kein Wert außerhalb (stufen_1d extrapoliert nicht).`;
      v.formel.pruefbeispiel = { art: 'Normprobe', objekt: `Normobjekt in ${lageWort}, mod. Baujahr 1980`, erwartet_eur_qm: stf['1980'], quelle: `Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“, Zeile ${lageWort}, Spalte 1980` };
      v.geltungsbereich = { ...v.geltungsbereich, lage_dashboard: lageWort };
      v.fundstelle = v.fundstelle.replace(/LAGE 0\d/, lageWort);
      v.stufe_grund = 'Amtliche Basiswerte je Lage und Umrechnungskoeffizienten aus den Dashboard-Daten; Lage aus der Zuordnungstabelle des Dashboards je Gemarkung; kein Anwendungsbeispiel.';
      const gw = { art: 'liste', klasse: lageWort, gemarkungen: liste.map((g) => ({ nr: g.nr, name: g.name })),
        dokument: `Dashboard ${wb}, ${blatt} (Zuordnung Gemarkung/Ort → Lagezone)`, url: vorlage.quelle_url, offen: offenText,
        weg: `Dashboard ${vorlage.quelle_url} öffnen, „Lage einblenden“ (${blatt}), Gemarkung suchen und die Lagezone ablesen; die Gemarkung steht im Grundbuchauszug.` };
      fertig(v, sp, { zweig: 'rhdhh_' + slug(klasse), objektart: 'rhdhh', gw,
        herkunft: { tabelle: tabId, datei: 'marktbericht/backend/src/lib/register/zuordnung/ni-northeim-2026.json', merkmal_dokument: 'Gemarkung/Ort → Lagezone',
          klasse, gemarkungen: liste.map((g) => g.name_dokument), gemarkungen_boris: gm.length, nicht_zugeordnet: offen.map((g) => g.gemarkung),
          regel: 'Je Klasse ein Satz; er gilt nur für die Gemarkungen, die die Zuordnungstabelle dieser Lagezone zuweist (Nummernabgleich mit BORIS-NI).',
          abgleich: 'Gemarkungsnummern aus BORIS-NI (boris_2026_wfs, © GDI-NI, dl-de/by-2-0), nicht aus dem Dashboard' },
        beleg: { fundstelle: `Dashboard ${wb}, ${blatt} (Zuordnung Gemarkung/Ort → Lagezone, im Dashboard hinter „Lage einblenden“)`,
          wortlaut: liste.map((g) => `${g.name_dokument}: ${klasse}`).join('; '), url: vorlage.quelle_url } });
    }
  }
}

/* ═══ B · EFH ab 1950: Lagekoeffizient je Ortsteil (= Gemarkung) ═════════════ */
/* [ags, Datei der Sperre, Dashboard, Vorlage-AGS (gleiches Dashboard, feste Lage)] */
const EFH = [
  ['03155011', 'teil2', '2026_efh_vg_nomnom', '03155001'], ['03155013', 'teil2', '2026_efh_vg_nomnom', '03155001'], ['03155010', 'teil2', '2026_efh_vg_nomnom', '03155001'],
  ['03153002', 'teil2', '2026_efh_vg_nomgs', '03153012'], ['03153016', 'teil2', '2026_efh_vg_nomgs', '03153012'], ['03153017', 'teil2', '2026_efh_vg_nomgs', '03153012'], ['03153018', 'teil2', '2026_efh_vg_nomgs', '03153012'],
  ['03159015', 'ni', '2026_efh_vg_nomgoeorte', '03159001'], ['03159034', 'ni', '2026_efh_vg_nomgoeorte', '03159001'], ['03159007', 'ni', '2026_efh_vg_nomgoeorte', '03159001'], ['03159029', 'ni', '2026_efh_vg_nomgoeorte', '03159001'],
];
/* Kernorte im Modell „Stadt Göttingen und die Orte Bovenden, Eddigehausen, Rosdorf“ (Sperrtext, Dashboard-Titel) */
const STADT_GOE = { '03159007': ['Bovenden', 'Eddigehausen'], '03159029': ['Rosdorf'] };
const goeStadt = D.ni.find((s) => s.ags === '03159016' && s.zweig === 'ezfh' && s.vollstaendig !== false && /nomgoemorte/.test(s.quelle_url));
for (const [ags, datei, wb, vAgs] of EFH) {
  const sp = sperre(datei, ags, 'ezfh', new RegExp(wb + '\\b')); if (!sp) continue;
  const lagen = (sp.formel_vorgemerkt || {}).lage || {};
  const vorlage = [...D.teil2, ...D.ni].find((s) => s.ags === vAgs && s.zweig === 'ezfh' && s.vollstaendig !== false && s.quelle_url.includes('/' + wb + '/') && (s.korrekturen || []).some((k) => k.fest));
  if (!vorlage) { fehler.push(`${ags}: keine Vorlage ${vAgs}`); continue; }
  const gm = verz(ags);
  const vergeben = new Set();
  const klassen = [];   /* [{klasse, faktor|null, gemarkungen, modell: 'kreis'|'stadt'}] */
  if (STADT_GOE[ags]) {
    const kern = gm.filter((g) => STADT_GOE[ags].some((o) => n(o) === n(g.gemarkung)));
    if (kern.length !== STADT_GOE[ags].length) fehler.push(`${ags}: Kernorte nicht alle als Gemarkung gefunden`);
    kern.forEach((g) => vergeben.add(g.gemarkungsnr));
    klassen.push({ klasse: 'Modell Stadt Göttingen und die Orte Bovenden, Eddigehausen, Rosdorf', modell: 'stadt', gemarkungen: kern });
    const [lk, f] = Object.entries(lagen)[0];
    klassen.push({ klasse: lk, faktor: f, modell: 'kreis', gemarkungen: gm.filter((g) => !vergeben.has(g.gemarkungsnr)) });
  } else {
    const ents = Object.entries(lagen).sort((a, b) => a[0].localeCompare(b[0]));
    const rest = [];
    for (const [lk, f] of ents) {
      const m = /\(\d\)\s*-\s*(.*)$/.exec(lk);
      const txt = m ? m[1] : lk;
      if (/übrige|^Ortsteile$/.test(txt)) { rest.push([lk, f]); continue; }
      const orte = txt.split(/,\s*|\s+und\s+/).map((x) => x.trim()).filter(Boolean);
      const g = gm.filter((x) => orte.some((o) => n(o) === n(x.gemarkung)));
      if (g.length !== orte.length) fehler.push(`${ags}: „${lk}“ ${orte.length} Orte, ${g.length} Gemarkungen gefunden`);
      g.forEach((x) => vergeben.add(x.gemarkungsnr));
      klassen.push({ klasse: lk, faktor: f, modell: 'kreis', gemarkungen: g });
    }
    if (rest.length !== 1) fehler.push(`${ags}: ${rest.length} Rest-Klassen`);
    else klassen.push({ klasse: rest[0][0], faktor: rest[0][1], modell: 'kreis', gemarkungen: gm.filter((g) => !vergeben.has(g.gemarkungsnr)), rest: true });
  }
  for (const k of klassen) {
    if (!k.gemarkungen.length) { fehler.push(`${ags}: Klasse ${k.klasse} ohne Gemarkung`); continue; }
    let v;
    if (k.modell === 'stadt') {
      if (!goeStadt) { fehler.push('Göttingen Stadt fehlt'); continue; }
      v = kopie(goeStadt);
      v.formel.hinweis = (v.formel.hinweis || '') + ` Der Satz gilt hier nur für die Gemarkung(en) ${k.gemarkungen.map((g) => g.gemarkung).join(', ')}: das Modell heißt „Stadt Göttingen und die Orte Bovenden, Eddigehausen, Rosdorf“; die übrigen Ortsteile der Gemeinde gehören zum Modell Altkreis Göttingen.`;
    } else {
      v = kopie(vorlage);
      const kz = v.korrekturen.find((x) => x.fest);
      const alt = kz.baender[0].zuschlag;
      kz.bez = `Lage ${k.klasse}`;
      kz.baender = [{ von: 0, bis: 100000, zuschlag: k.faktor, bez: 'fest fuer diesen Satz' }];
      kz.hinweis = `Umrechnungskoeffizient Lage aus dem Dashboard („UK LAGE“: Klasse „${k.klasse}“ = ${de4(k.faktor)}, ungerundet aus den Dashboard-Daten), fest für die Gemarkung(en) ${k.gemarkungen.map((g) => g.gemarkung).join(', ')}. Technisch als Band ueber die Wohnflaeche 0 bis 100.000 m² abgelegt, damit der Faktor immer greift; er haengt nicht von der Wohnflaeche ab.`;
      v.formel.hinweis = String(v.formel.hinweis || '').replace(/die Lage „[^“]*“ ist für diesen Gebietsschlüssel fest\.?/, `die Lage „${k.klasse}“ gilt für die Gemarkung(en) ${k.gemarkungen.map((g) => g.gemarkung).join(', ')}.`);
      if (alt === k.faktor && vorlage.ags === ags) fehler.push(`${ags}: Vorlage aus derselben Gemeinde`);
      v.geltungsbereich = { ...v.geltungsbereich, lage_dashboard: k.klasse };
    }
    const gw = { art: k.rest ? 'liste_rest' : 'liste', klasse: k.klasse,
      gemarkungen: k.gemarkungen.map((g) => ({ nr: g.gemarkungsnr, name: g.gemarkung })),
      dokument: k.modell === 'stadt' ? 'Dashboards 2026_efh_vg_nomgoemorte („Stadt Göttingen und die Orte Bovenden, Eddigehausen, Rosdorf“) und ' + wb + ' („' + Object.keys(lagen)[0] + '“)'
        : `Dashboard ${wb}, Blatt „UK LAGE“ (Klassen nach Ortsteil; Ortsteil = Gemarkung nach BORIS-NI)`, url: sp.quelle_url,
      weg: `Dashboard ${sp.quelle_url} öffnen und den Ortsteil wählen; die Gemarkung steht im Grundbuchauszug.` };
    fertig(v, sp, { zweig: 'ezfh_' + slug(k.klasse), objektart: 'ezfh', gw,
      herkunft: { tabelle: wb + '/UK LAGE', datei: 'marktbericht/backend/src/lib/register/zuordnung/ni-northeim-2026.json', merkmal_dokument: 'Ortsteil → Lagekoeffizient (wörtlich)',
        klasse: k.klasse, gemarkungen: k.gemarkungen.map((g) => g.gemarkung), modell: k.modell === 'stadt' ? '2026_efh_vg_nomgoemorte (Stadt Göttingen und die Orte …)' : wb,
        regel: k.rest ? '„übrige Ortsteile“: jede Gemarkung der Gemeinde (BORIS-NI-Verzeichnis), die keine andere Klasse nennt' : 'die Klasse nennt die Orte wörtlich; jeder Ort ist eine Gemarkung der Gemeinde (BORIS-NI-Verzeichnis)',
        abgleich: 'Gemarkungsverzeichnis BORIS-NI (boris_2026_wfs, © GDI-NI, dl-de/by-2-0)' },
      beleg: { fundstelle: `Dashboard ${wb}, Blatt „UK LAGE“ (Umrechnungskoeffizient bei abweichender Lage)`,
        wortlaut: k.modell === 'stadt' ? String(sp.warum_kein_wert).slice(0, 300) : `${k.klasse}: ${de4(k.faktor)}`, url: sp.quelle_url } });
  }
}

/* ═══ C · Sachsen-Anhalt, Großstadtrandlage je Gemarkung ═══════════════════════ */
const ST_QUELLE = st._kopf.quelle_url;
const grl = st.tabellen.find((t) => /GRL/.test(t.id));
const regelS4 = (st.regeln.find((r) => r.seite === 4) || {}).wortlaut;
const regelWob = (st.regeln.find((r) => /Wolfsburg/.test(r.wortlaut)) || {}).wortlaut;
const grlVorlage = D.st.filter((s) => s.ags === '15083040' && s.vollstaendig !== false);
const stSperren = D.st.map((s, i) => [s, i]).filter(([s]) => s.vollstaendig === false && /Großstadtrandlage \(/.test(s.warum_kein_wert || ''));
/* Wiederholung: schon aufgelöste ST-Sperren aus der bestehenden Ausgabe */
for (const a of alt) {
  const sp0 = a.sperre_ersetzt;
  if (a.land_code === 'ST' && sp0 && !stSperren.some(([s]) => s.ags === sp0.ags && s.zweig === sp0.zweig)) stSperren.push([sp0, -1]);
}
for (const [sp, i] of stSperren) {
  const gen = ((/Großstadtrandlage \(([^;)]*)/.exec(sp.warum_kein_wert) || [])[1] || '').split(/,\s*/).map((x) => x.replace(/\s*\(.*$/, '').trim()).filter(Boolean);
  const imDok = gen.map((g) => grl.eintraege.find((e) => n(e.gemarkung) === n(g)));
  if (imDok.some((e) => !e)) { fehler.push(`${sp.ags}: Gemarkung nicht in der Regionstypen-Liste: ${gen}`); continue; }
  const kreisAgs = sp.ags.slice(0, 5);
  const kreis = D.st.filter((s) => s.ags === kreisAgs && s.vollstaendig !== false && (s.zweig === sp.zweig || s.objektart === sp.zweig));
  const grlS = grlVorlage.filter((s) => s.zweig === sp.zweig);
  if (!kreis.length || !grlS.length) { fehler.push(`${sp.ags} ${sp.zweig}: Vorlage fehlt (Kreis ${kreis.length}, GRL ${grlS.length})`); continue; }
  if (i >= 0) weg.st.add(i);
  const wob = imDok.some((e) => e.wolfsburg);
  const seiten = [...new Set(imDok.map((e) => e.seite))].join('/');
  const weg0 = `Gemarkung im Grundbuchauszug oder in BORIS-ST nachsehen, in der Zuordnungsliste (${ST_QUELLE}) den Regionstyp bestimmen und das passende Blatt von https://www.geodatenportal.sachsen-anhalt.de/gfds/de/gdp-gebaeudefaktoren.html anwenden.`;
  const beleg = { fundstelle: `Zuordnung der Gemarkungen in Regionstypen (GAA Sachsen-Anhalt, 15.01.2025), S. ${seiten} Spalte „Großstadtrandlage“, S. 1 und S. 4 Regeln`,
    wortlaut: imDok.map((e) => e.kreis.replace(/\s*\(.*$/, '') + ': ' + e.gemarkung + (e.wolfsburg ? ' *)' : '')).join('; ') + (wob ? ' · *) ' + regelWob : '') + ' · ' + regelS4, url: ST_QUELLE };
  const herkunft = (klasse, regel) => ({ tabelle: 'regionstypen/GRL', datei: 'marktbericht/backend/src/lib/register/zuordnung/st-gaa-regionstypen-2025.json',
    merkmal_dokument: 'Gemarkung → Regionstyp', klasse, gemarkungen: gen, regel, abgleich: 'Name der Gemarkung wie im Dokument (das Dokument führt keine Nummern)' });
  const kGrl = 'Großstadtrandlage' + (wob ? ' (Wolfsburg, gemeinsam mit Magdeburg ausgewertet)' : ' (Magdeburg)');
  const kRest = 'übrige Gemarkungen (Regionstyp ohne Großstadtrandlage)';
  for (const t of grlS) {
    const v = kopie(t);
    v.geltungsbereich = { ...v.geltungsbereich, regionstyp: 'Großstadtrandlage' };
    fertig(v, sp, { zweig: sp.zweig + '_grl', objektart: sp.zweig,
      gw: { art: 'liste', klasse: kGrl, gemarkungen: gen.map((g) => ({ name: g })), dokument: 'Zuordnung der Gemarkungen in Regionstypen, GAA Sachsen-Anhalt 2025', url: ST_QUELLE, weg: weg0 },
      herkunft: herkunft(kGrl, 'Gemarkung steht in der Spalte „Großstadtrandlage“ → Blatt Magdeburg/Großstadtrandlage' + (wob ? '; ' + regelWob : '')), beleg });
  }
  for (const t of kreis) {
    const v = kopie(t);
    fertig(v, sp, { zweig: sp.zweig + '_ohne_grl', objektart: sp.zweig,
      gw: { art: 'rest', klasse: kRest, ausser: gen.map((g) => ({ name: g })), regel: regelS4 + ' (S. 4); das Blatt des Kreises gilt für alle Regionstypen außer der Großstadtrandlage',
        dokument: 'Zuordnung der Gemarkungen in Regionstypen, GAA Sachsen-Anhalt 2025', url: ST_QUELLE, weg: weg0 },
      herkunft: herkunft(kRest, 'jede Gemarkung der Gemeinde, die nicht in der Spalte „Großstadtrandlage“ steht → Blatt des Kreises (' + (t.geltungsbereich || {}).blatt + ')'), beleg });
  }
}

/* ═══ Prüfen ═══════════════════════════════════════════════════════════════ */
const schl = new Set();
for (const s of neu) {
  const k = [s.ags, s.zweig, s.berichtsjahr, s.quelle_url].join('|');
  if (schl.has(k)) fehler.push('doppelter Schlüssel ' + k); schl.add(k);
  const gw = s.geltungsbereich.gemarkung_wahl;
  if (!(gw.gemarkungen && gw.gemarkungen.length) && !(gw.ausser && gw.ausser.length)) fehler.push(s.ags + ' ' + s.zweig + ': Gemarkungsliste leer');
}
/* je Gemeinde und Zweig: Klassen dürfen sich nicht überschneiden (eine Gemarkung = ein Satz je Baujahrsgruppe) */
const grp = {};
for (const s of neu) { const k = s.ags + '|' + s.objektart; (grp[k] ||= []).push(s); }
for (const [k, L] of Object.entries(grp)) {
  const seen = {};
  for (const s of L) for (const g of (s.geltungsbereich.gemarkung_wahl.gemarkungen || [])) {
    const id = (g.nr || n(g.name)) + '|' + (s.baujahr_von ?? '') + '|' + (s.baujahr_bis ?? '');
    if (seen[id] && seen[id] !== s.zweig) fehler.push(`${k}: Gemarkung ${g.name} in zwei Klassen`); seen[id] = s.zweig;
  }
}
const zahl = (f) => neu.filter(f).length;
console.log(`neue Sätze: ${neu.length} · NI RH ${zahl((s) => s.land_code === 'NI' && s.objektart === 'rhdhh')} · NI EFH ${zahl((s) => s.land_code === 'NI' && s.objektart === 'ezfh')} · ST ${zahl((s) => s.land_code === 'ST')}`);
console.log(`Sperren weg: teil2 ${weg.teil2.size} · vgf-ni-2026 ${weg.ni.size} · vgf-st-2025 ${weg.st.size}`);
for (const [k, L] of Object.entries(grp)) console.log('  ', k.padEnd(16), L.map((s) => s.zweig.replace(/^[a-z]+_/, '') + '[' + (s.geltungsbereich.gemarkung_wahl.gemarkungen || s.geltungsbereich.gemarkung_wahl.ausser).length + (s.geltungsbereich.gemarkung_wahl.ausser ? ' ausser' : '') + ']').join(' '), '|', L[0].gebiet_name.slice(0, 40));
if (fehler.length) { console.log('FEHLER', fehler.length); for (const f of fehler) console.log('  ', f); process.exit(1); }
if (!SCHREIBEN) { console.log('Trockenlauf — nichts geschrieben (--schreiben).'); process.exit(0); }
const nl = (t, crlf) => (crlf ? t.replace(/\n/g, '\r\n') : t);
writeFileSync(NEU, nl(JSON.stringify(neu, null, 1) + '\n', true));
for (const k of ['teil2', 'ni', 'st']) {
  if (!weg[k].size) continue;
  writeFileSync(DATEI[k], nl(JSON.stringify(D[k].filter((_, i) => !weg[k].has(i)), null, 1) + '\n', roh[k].includes('\r\n')));
}
console.log('geschrieben:', NEU);
