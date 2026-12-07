#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mietspiegel-werte-pruefen.mjs · v3255 — Mietspiegel-WERTE prüfen

   Liest jede Datei marktbericht/backend/src/lib/mietspiegel/werte/<ags>.json
   (Aufbau: README.md daneben, Abschnitt „Werte“) und prüft:
     1. Pflichtfelder (Kopf, Quelle mit url/dokument/seite/lizenz/abgerufen, Form)
     2. AGS steht im Verzeichnis (verzeichnis.json) und die Art stimmt überein
     3. Zellen/Basis: vollständig, Achsen-Index gültig, unten ≤ mittel ≤ oben,
        alle Werte 3–30 €/m²
     4. mindestens ein Prüfbeispiel; die ECHTE Rechenfunktion
        (lib/mietspiegel/werte.js mietspiegelWerteFuer) liefert für jedes den
        erwarteten Wert ± 0,01 (erwartet null = kein Wert)
   RC=0 sauber, RC=1 bei jedem Fehler. Optionen: --nur=<ags>, --leise.
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const ORDNER = path.join(MS, 'werte');
const { mietspiegelWerteFuer, hausAnwenden } = await import(pathToFileURL(path.join(MS, 'werte.js')).href);
const arg = (k) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const NUR = arg('nur'); const LEISE = process.argv.includes('--leise');

const verz = JSON.parse(fs.readFileSync(path.join(MS, 'verzeichnis.json'), 'utf8'));
const jeAgs = new Map((verz.saetze || []).map(s => [s.ags, s]));

const fehler = []; const warn = []; let dateien = 0, beispiele = 0, zellenZahl = 0, spannenmitteDateien = 0;
const F = (d, t) => fehler.push(d + ': ' + t);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/* v5080 · Grenze 1,5–40 €/m² (vorher 3–30): Darmstadt führt belegte Werte über 30 €, Velbert unter 3 €. Zwischen 1,5–3 und
   30–40 gelb (am Dokument prüfen), außerhalb rot. */
const plausibel = (v) => isNum(v) && v >= 1.5 && v <= 40;
const grenzwertig = (v) => isNum(v) && (v < 3 || v > 30);
const DATUM = /^\d{4}(-\d{2}(-\d{2})?)?$/;

let liste = [];
try { liste = fs.readdirSync(ORDNER).filter(f => f.endsWith('.json') && !f.startsWith('_')); } catch (e) { liste = []; }
if (NUR) liste = liste.filter(f => f.startsWith(NUR));

for (const f of liste) {
  const d = f;
  if (!/^\d{8}\.json$/.test(f)) { F(d, 'Dateiname muss <ags 8-stellig>.json sein'); continue; }
  let w;
  try { w = JSON.parse(fs.readFileSync(path.join(ORDNER, f), 'utf8')); } catch (e) { F(d, 'kein gültiges JSON: ' + e.message); continue; }
  dateien++;
  /* 1 · Kopf */
  if (w.ags !== f.slice(0, 8)) F(d, 'ags ' + w.ags + ' passt nicht zum Dateinamen');
  for (const k of ['gemeinde', 'art', 'stand', 'einheit', 'form']) if (!w[k]) F(d, 'Pflichtfeld ' + k + ' fehlt');
  for (const k of ['erhebungsstichtag', 'gueltig_ab', 'gueltig_bis']) if (!(k in w)) F(d, 'Feld ' + k + ' fehlt (unbekannt = null)');
  for (const k of ['stand', 'erhebungsstichtag', 'gueltig_ab', 'gueltig_bis']) if (w[k] && !DATUM.test(w[k])) F(d, k + ' „' + w[k] + '“ ist kein Datum (JJJJ, JJJJ-MM, JJJJ-MM-TT)');
  if (!['qualifiziert', 'einfach'].includes(w.art)) F(d, 'art muss qualifiziert oder einfach sein');
  if (w.einheit !== 'eur_qm_nettokalt') F(d, 'einheit muss eur_qm_nettokalt sein');
  if (!['tabelle', 'regression', 'punkte', 'formel'].includes(w.form)) F(d, 'form unbekannt: ' + w.form);
  const q = w.quelle || {};
  for (const k of ['url', 'dokument', 'seite', 'lizenz', 'abgerufen']) if (!q[k]) F(d, 'quelle.' + k + ' fehlt');
  if (q.url && !/^https?:\/\//.test(q.url)) F(d, 'quelle.url ist kein Link');
  /* 2 · Verzeichnis */
  const s = jeAgs.get(w.ags);
  if (!s) F(d, 'AGS steht nicht im Verzeichnis');
  else {
    if (s.art !== w.art) F(d, 'art „' + w.art + '“ ≠ Verzeichnis „' + s.art + '“');
    if (s.gemeinde && w.gemeinde && s.gemeinde !== w.gemeinde) warn.push(d + ': Gemeinde „' + w.gemeinde + '“ ≠ Verzeichnis „' + s.gemeinde + '“');
  }
  /* 3 · Zellen / Basis */
  if (w.form === 'tabelle') {
    /* ms-emden-aurich-1207 · eigene Tabellen je Bauform (haus_tabellen) mit denselben Prüfungen wie die Haupttabelle */
    for (const [tname, T] of [['tabelle', w.tabelle || {}]].concat(Object.entries(w.haus_tabellen || {}).map(([k, t]) => ['haus_tabellen.' + k, t || {}]))) {
    const d = tname === 'tabelle' ? f : f + ' ' + tname;
    const A = T.achsen || {};
    if (tname !== 'tabelle' && !['efh', 'dhh', 'rh'].includes(tname.slice(14))) F(d, 'haus_tabellen nur für efh, dhh, rh');
    if (!Array.isArray(T.zellen) || !T.zellen.length) F(d, 'tabelle.zellen fehlt oder leer');
    if (!Array.isArray(A.baujahr) && !Array.isArray(A.wfl)) F(d, 'tabelle.achsen braucht baujahr und/oder wfl');
    for (const ax of ['baujahr', 'wfl']) (A[ax] || []).forEach((k, i) => {
      if (k.von != null && !isNum(k.von)) F(d, ax + '[' + i + '].von keine Zahl');
      if (k.bis != null && !isNum(k.bis)) F(d, ax + '[' + i + '].bis keine Zahl');
      if (isNum(k.von) && isNum(k.bis) && k.von > k.bis) F(d, ax + '[' + i + '] von > bis');
    });
    const sieht = new Set();
    (T.zellen || []).forEach((z, i) => {
      zellenZahl++;
      const wo = 'Zelle ' + i;
      for (const ax of ['baujahr', 'wfl']) if (z[ax] != null && (!Number.isInteger(z[ax]) || !A[ax] || z[ax] < 0 || z[ax] >= A[ax].length)) F(d, wo + ': ' + ax + '-Index ' + z[ax] + ' ungültig');
      for (const ax of ['lage', 'ausstattung', 'vermieter']) if (z[ax] != null) {
        const L = A[ax] || [];
        const ok = typeof z[ax] === 'number' ? (z[ax] >= 0 && z[ax] < L.length) : L.some(e => e.schluessel === z[ax]);
        if (!ok) F(d, wo + ': ' + ax + ' „' + z[ax] + '“ steht nicht in der Achse');
      }
      const vals = ['unten', 'mittel', 'oben'].filter(k => z[k] != null);
      if (z.mittel == null) F(d, wo + ': mittel fehlt');
      if (!T.spanne && (z.unten == null || z.oben == null)) warn.push(d + ': ' + wo + ' ohne Spanne (unten/oben) und ohne tabelle.spanne');
      for (const k of vals) { if (!plausibel(z[k])) F(d, wo + ': ' + k + ' ' + z[k] + ' außerhalb 1,5–40 €/m²'); else if (grenzwertig(z[k])) warn.push(d + ': ' + wo + ': ' + k + ' ' + z[k] + ' €/m² außerhalb 3–30, am Dokument prüfen'); }
      if (isNum(z.unten) && isNum(z.mittel) && z.unten > z.mittel) F(d, wo + ': unten > mittel');
      if (isNum(z.mittel) && isNum(z.oben) && z.mittel > z.oben) F(d, wo + ': mittel > oben');
      const key = [z.baujahr, z.wfl, z.lage, z.ausstattung, z.vermieter].join('|');
      if (sieht.has(key)) F(d, wo + ': doppelte Zelle ' + key); sieht.add(key);
    });
    /* Vollständigkeit: jede Kombination der Achsen hat eine Zelle (leere Felder im Dokument → Hinweis) */
    const nB = (A.baujahr || [null]).length, nW = (A.wfl || [null]).length, nL = (A.lage || [null]).length;
    const soll = nB * nW * nL, ist = (T.zellen || []).length;
    if (ist < soll) warn.push(d + ': ' + ist + ' von ' + soll + ' Tabellenfeldern belegt (leere Felder im Dokument?)');
    (T.zuschlaege || []).forEach((z, i) => {
      if (!z.merkmal) F(d, 'zuschlaege[' + i + '].merkmal fehlt');
      /* ms-norddeich-1207 · Gebiet ohne Aussage: nur lage:<x>, Grund und Beleg, kein Wert */
      if (z.kein_wert === true) {
        if (!/^lage:/.test(z.merkmal || '')) F(d, 'zuschlaege[' + i + '] kein_wert nur für lage:<x>');
        if (!z.grund) F(d, 'zuschlaege[' + i + '] kein_wert ohne grund');
        if (!z.beleg) F(d, 'zuschlaege[' + i + '].beleg fehlt');
        return;
      }
      if (z.spanne_pct && !(isNum(z.spanne_pct.unten) && isNum(z.spanne_pct.oben) && z.spanne_pct.unten <= z.wert && z.wert <= z.spanne_pct.oben && z.art === 'pct'))
        F(d, 'zuschlaege[' + i + '].spanne_pct braucht unten <= wert <= oben (Prozent)');
      if (!['eur_qm', 'pct'].includes(z.art)) F(d, 'zuschlaege[' + i + '].art muss eur_qm oder pct sein');
      if (!Array.isArray(z.wfl_klassen) && !isNum(z.wert)) F(d, 'zuschlaege[' + i + '].wert keine Zahl');
      if (!z.beleg) F(d, 'zuschlaege[' + i + '].beleg fehlt');
    });
    if (T.bj_stuetzpunkte === true && !(A.baujahr || []).every(k => isNum(k.von) && k.von === k.bis)) F(d, 'bj_stuetzpunkte: jedes Baujahr braucht von = bis (Stützpunkt)');
    }
  } else if (w.form === 'regression') {
    const R = w.regression || {};
    const B = R.basis || {};
    if (!isNum(R.basis_eur_qm) && !Array.isArray(B.werte)) F(d, 'regression braucht basis_eur_qm oder basis.werte');
    (B.werte || []).forEach((b, i) => { zellenZahl++; if (!plausibel(b.eur_qm)) F(d, 'basis.werte[' + i + '].eur_qm ' + b.eur_qm + ' außerhalb 1,5–40'); });
    if (isNum(R.basis_eur_qm) && !plausibel(R.basis_eur_qm)) F(d, 'basis_eur_qm außerhalb 1,5–40');
    (R.faktoren || []).forEach((f, i) => {
      if (!['wfl_kurve', 'baujahr_klasse', 'flag', 'lage', 'auswahl', 'eingabe'].includes(f.typ)) F(d, 'faktoren[' + i + '].typ unbekannt: ' + f.typ);
      /* v3261 · eingabe: Betrag vom Nutzer (Rostock Wohnlage je Adresse) - Spannweite des Verzeichnisses ist Pflicht */
      if (f.typ === 'eingabe' && (!isNum(f.von) || !isNum(f.bis) || f.von > f.bis)) F(d, 'faktoren[' + i + '] eingabe braucht von ≤ bis (Spannweite des Verzeichnisses)');
      if (f.typ === 'eingabe' && f.art === 'faktor') F(d, 'faktoren[' + i + '] eingabe nur mit art pct oder eur_qm');
      if (!['pct', 'eur_qm', 'faktor'].includes(f.art)) F(d, 'faktoren[' + i + '].art unbekannt: ' + f.art);
      if (!f.beleg) F(d, 'faktoren[' + i + '].beleg fehlt');
      if (f.art === 'faktor') {
        /* v3261 · ein Faktor darf { wert, unten, oben } sein (Konfidenzgrenzen, Ibbenbüren) — unten ≤ wert ≤ oben */
        const roh = f.typ === 'flag' ? [f.werte] : Array.isArray(f.werte) ? f.werte : Object.values(f.werte || {});
        roh.forEach(v => {
          const x = v && typeof v === 'object' ? v.wert : v;
          if (!isNum(x) || x < 0.5 || x > 1.6) F(d, 'faktoren[' + i + '] Faktor ' + x + ' unplausibel');
          if (v && typeof v === 'object' && (v.unten != null || v.oben != null)) {
            if (!isNum(v.unten) || !isNum(v.oben) || v.unten > x || x > v.oben) F(d, 'faktoren[' + i + '] Grenzen ' + v.unten + ' ≤ ' + x + ' ≤ ' + v.oben + ' verletzt');
          }
        });
      }
    });
    if (!R.spanne) warn.push(d + ': regression ohne spanne');
  } else if (w.form === 'formel') {
    /* M5 01.12.2026 · lineare Mietfunktion (Rheine): Zweige mit Konstante und Termen, beschriebene Größen, Belege */
    const R = w.formel || {};
    if (!Array.isArray(R.zweige) || !R.zweige.length) F(d, 'formel braucht zweige');
    const G = R.groessen || {};
    (R.zweige || []).forEach((z, i) => {
      if (!isNum(z.konstante)) F(d, 'zweige[' + i + '].konstante keine Zahl');
      if (!z.beleg) F(d, 'zweige[' + i + '].beleg fehlt');
      (z.terme || []).forEach((t, j) => {
        if (!isNum(t.koeff)) F(d, 'zweige[' + i + '].terme[' + j + '].koeff keine Zahl');
        if (!['baujahr', 'wfl'].includes(t.groesse) && !G[t.groesse]) F(d, 'zweige[' + i + '].terme[' + j + '] Größe ' + t.groesse + ' nicht beschrieben');
      });
    });
    Object.entries(G).forEach(([k, g]) => { if (!g.beleg) F(d, 'groessen.' + k + '.beleg fehlt'); });
    (R.faktoren || []).forEach((f, i) => {
      if (!isNum(f.wert) || f.wert < 0.5 || f.wert > 1.6) F(d, 'faktoren[' + i + '] Faktor ' + f.wert + ' unplausibel');
      if (!f.beleg) F(d, 'faktoren[' + i + '].beleg fehlt');
    });
    if (!R.spanne) warn.push(d + ': formel ohne spanne');
  } else if (w.form === 'punkte') {
    if (!w.punkte || !w.punkte.beleg) F(d, 'punkte.beleg fehlt');
  }
  /* 4 · Prüfbeispiele mit der echten Rechenfunktion */
  const pb = Array.isArray(w.pruefbeispiele) ? w.pruefbeispiele : [];
  if (!pb.length) F(d, 'kein Prüfbeispiel');
  if (pb.length && !pb.some(p => p.erwartet && isNum(p.erwartet.mittel))) F(d, 'kein Prüfbeispiel mit erwartetem Wert');
  pb.forEach((p, i) => {
    beispiele++;
    const wo = 'Prüfbeispiel ' + (i + 1) + ' (S. ' + (p.seite || '?') + ')';
    if (!p.seite) F(d, wo + ': seite fehlt');
    const r = mietspiegelWerteFuer(w, p.eingabe || {});
    if (p.erwartet === null) {
      if (r.mittel !== null) F(d, wo + ': erwartet kein Wert, gerechnet ' + r.mittel);
      return;
    }
    for (const k of ['unten', 'mittel', 'oben']) {
      if (!p.erwartet || p.erwartet[k] === undefined) continue;
      const ist = r[k], soll = p.erwartet[k];
      if (ist === null || Math.abs(ist - soll) > 0.0101) F(d, wo + ': ' + k + ' erwartet ' + soll + ', gerechnet ' + ist + ' — ' + (r.rechnung || r.hinweise.join('; ')));
    }
    /* MS4 · Marcel 05.12.2026: Mitte der Spanne steht im Ergebnis */
    if (w.mittel_herkunft === 'spannenmitte' && r.mittel !== null) {
      if (r.mittel_herkunft !== 'spannenmitte' || !/Mitte der Spanne laut Mietspiegel/.test(r.rechnung || '') || !(r.hinweise || []).some(h => /Mitte der Spanne laut Mietspiegel/.test(h)))
        F(d, wo + ': Ergebnis weist die Mitte der Spanne nicht aus (mittel_herkunft, Rechnung, Hinweis)');
    }
    if (w.mittel_herkunft !== 'spannenmitte' && r.mittel_herkunft) F(d, wo + ': mittel_herkunft im Ergebnis ohne Feld in der Datei');
  });
  /* MS4 · mittel_herkunft 'spannenmitte': nur Tabellen mit Spanne, und JEDE Zelle trägt die Mitte (kaufmännisch oder abgeschnitten, ±0,005) */
  if (w.mittel_herkunft !== undefined) {
    if (w.mittel_herkunft !== 'spannenmitte') F(d, 'mittel_herkunft „' + w.mittel_herkunft + '“ unbekannt (nur spannenmitte)');
    else if (w.form !== 'tabelle' || (w.tabelle && w.tabelle.spanne)) F(d, 'mittel_herkunft spannenmitte nur bei form tabelle mit Spannen je Zelle');
    else for (const [i, z] of ((w.tabelle || {}).zellen || []).entries())
      if (!(isNum(z.unten) && isNum(z.oben) && isNum(z.mittel) && Math.abs((z.unten + z.oben) / 2 - z.mittel) <= 0.0051)) { F(d, 'Zelle ' + i + ': mittel ' + z.mittel + ' ist nicht die Mitte von ' + z.unten + ' und ' + z.oben); break; }
    spannenmitteDateien++;
  }
}

/* v5080 · Häuser: jede Datei mit Feld haus hat eine bekannte Regel, ein Zuschlags-Merkmal, das die Datei auch führt,
   und die Regel wirkt in mietspiegelMitWerten (Ausschluss → keine Werte, Zuschlag → anderer Wert als die Wohnung). */
{
  const { mietspiegelMitWerten, hausTyp, werteLaden } = await import(pathToFileURL(path.join(MS, 'werte.js')).href);
  const REGELN = ['zuschlag', 'gilt', 'orientierung', 'oberer_spannenwert', 'ausgeschlossen'];
  let nHaus = 0;
  for (const [ags, w] of werteLaden().jeAgs) {
    const H = w.haus; if (!H) continue; nHaus++;
    if (REGELN.indexOf(H.regel) < 0) { F(ags, 'haus.regel unbekannt: ' + H.regel); continue; }
    if (!H.beleg) F(ags, 'haus ohne beleg');
    if (H.regel === 'zuschlag') {
      const namen = typeof H.merkmal === 'string' ? [H.merkmal] : Object.values(H.merkmal || {});
      const da = new Set([...(((w.tabelle || {}).zuschlaege) || []), ...(((w.regression || {}).faktoren) || []), ...((((w.regression || {}).basis || {}).ersatz) || []),
        ...(((w.formel || {}).faktoren) || [])].map((z) => z.merkmal));   /* M5: Gebäudefaktoren der Formel (Rheine) */
      for (const m of namen) if (!da.has(m)) F(ags, 'haus.merkmal ' + m + ' fehlt in den Zuschlägen der Datei');
    }
    if (H.regel === 'ausgeschlossen') {
      const s = mietspiegelMitWerten({ ags }, { baujahr: 1975, wfl: 80, objektart: 'EFH' });
      if (s.werte_verfuegbar || !s.haus_ausgeschlossen) F(ags, 'Ausschluss für Häuser wirkt nicht');
      const s2 = mietspiegelMitWerten({ ags }, { baujahr: 1975, wfl: 80, objektart: 'ETW' });
      if (!s2.werte_verfuegbar) F(ags, 'Ausschluss für Häuser trifft auch die Wohnung');
    }
  }
  if (hausTyp('EFH') !== 'efh' || hausTyp('MFH') !== null || hausTyp('ETW') !== null || hausTyp('Reihenendhaus') !== 'rh') F('hausTyp', 'Zuordnung der Objektart falsch');
  /* Moers 1975/80 m²: Haus mit Zuschlag Mitte der Spanne (22,5 %) liegt über der Wohnung */
  const wo = mietspiegelMitWerten({ ags: '05170024' }, { baujahr: 1975, wfl: 80, objektart: 'ETW' }).werte;
  const ha = mietspiegelMitWerten({ ags: '05170024' }, { baujahr: 1975, wfl: 80, objektart: 'EFH' }).werte;
  if (!(wo && ha && ha.mittel > wo.mittel && Math.abs(ha.mittel / wo.mittel - 1.225) < 0.01)) F('05170024', 'Hauszuschlag Moers nicht 22,5 % (' + (wo && wo.mittel) + ' / ' + (ha && ha.mittel) + ')');
  if (!LEISE) console.log('Häuser: ' + nHaus + ' Dateien mit Hausregel');
}

/* ms-standard-1207 · 07.12.2026 · zwei kleine Kern-Erweiterungen an einer künstlichen Tabelle (Gegenprobe: je Erweiterung
   ausgebaut → rot):
   L  Gebiets-Zuschlag lage:<x> mit standard: true gilt ohne Lage-Angabe (Punkte-Mietspiegel nach Stein, Kernstadt), eine
      Angabe schlägt ihn, ohne standard bleibt es bei 0 Punkten; höchstens EIN Standard je Datei.
   S  tabelle.wfl_stuetzpunkte: zwischen zwei Stützpunkten linear interpoliert, auf dem Stützpunkt exakt, außerhalb kein
      Wert (nie extrapoliert), fehlt ein Nachbarfeld, kein Wert; ohne wfl_stuetzpunkte bleibt die Lücke ohne Wert. */
{
  const T0 = (stuetz, std) => ({ ags: '00000000', form: 'tabelle', rundung: 2, tabelle: Object.assign(stuetz ? { wfl_stuetzpunkte: true } : {}, {
    achsen: { baujahr: [{ von: null, bis: 1990 }, { von: 1991, bis: null }], wfl: stuetz ? [{ von: 40, bis: 40 }, { von: 60, bis: 60 }, { von: 80, bis: 80 }] : [{ von: null, bis: 60 }, { von: 60, von_inkl: false, bis: null }] },
    zellen: [{ baujahr: 0, wfl: 0, unten: 5, mittel: 6, oben: 7 }, { baujahr: 0, wfl: 1, unten: 4, mittel: 5, oben: 6 }, { baujahr: 0, wfl: 2, unten: 3, mittel: 4, oben: 5 },
      { baujahr: 1, wfl: 0, unten: 8, mittel: 9, oben: 10 }],
    zuschlaege: [{ merkmal: 'lage:zone_a', art: 'pct', wert: 0, label: 'Zone A' }, Object.assign({ merkmal: 'lage:zone_b', art: 'pct', wert: 10, label: 'Zone B' }, std ? { standard: true } : {})]
  }) });
  const W = (w, e) => mietspiegelWerteFuer(w, e);
  const K = (t, ok) => { if (!ok) F('kern', t); };
  /* L */
  K('L1 Standard-Zone ohne Lage-Angabe nicht angewandt', W(T0(true, true), { baujahr: 1980, wfl: 40 }).mittel === 6.6);
  K('L2 Hinweis „Zone B angenommen“ fehlt', (W(T0(true, true), { baujahr: 1980, wfl: 40 }).hinweise || []).some(h => /Zone B angenommen/.test(h)));
  K('L3 Lage-Angabe schlägt den Standard nicht', W(T0(true, true), { baujahr: 1980, wfl: 40, lage: 'zone_a' }).mittel === 6);
  K('L4 ohne standard nicht mehr 0 Punkte', W(T0(true, false), { baujahr: 1980, wfl: 40 }).mittel === 6);
  /* S */
  const s50 = W(T0(true, false), { baujahr: 1980, wfl: 50 });
  K('S1 zwischen 40 und 60 m² nicht linear (' + s50.unten + '/' + s50.mittel + '/' + s50.oben + ')', s50.unten === 4.5 && s50.mittel === 5.5 && s50.oben === 6.5);
  K('S2 75 m² nicht 4,25', W(T0(true, false), { baujahr: 1980, wfl: 75 }).mittel === 4.25);
  K('S3 auf dem Stützpunkt nicht exakt', W(T0(true, false), { baujahr: 1980, wfl: 60 }).mittel === 5);
  K('S4 über dem letzten Stützpunkt extrapoliert', W(T0(true, false), { baujahr: 1980, wfl: 85 }).mittel === null);
  K('S5 unter dem ersten Stützpunkt extrapoliert', W(T0(true, false), { baujahr: 1980, wfl: 30 }).mittel === null);
  K('S6 Nachbarfeld fehlt, trotzdem ein Wert', W(T0(true, false), { baujahr: 2000, wfl: 50 }).mittel === null);
  K('S7 Stützpunkt mit Zuschlag nicht (Interpolation × Zuschlag)', W(T0(true, true), { baujahr: 1980, wfl: 50 }).mittel === 6.05);
  K('S8 ohne wfl_stuetzpunkte gilt die Klasse nicht mehr', W(T0(false, false), { baujahr: 1980, wfl: 50 }).mittel === 6);
  /* B · ms-emden-aurich-1207 (Marcel 07.12.2026, Emden/Aurich): Baujahr als Stützpunkte (bj_stuetzpunkte), bilinear mit der
     Fläche, Lücke zwischen zwei Tabellen (abschnitt), Vermieter-Achse mit Standard, Zuschlag je Vermieter und mit Bedingung
     vermieter, Zuschlag immer, eigene Tabelle je Bauform (haus_tabellen). */
  const T1 = (bjSt) => ({ ags: '00000000', form: 'tabelle', rundung: 2, tabelle: Object.assign(bjSt ? { bj_stuetzpunkte: true } : {}, { wfl_stuetzpunkte: true,
    achsen: { baujahr: [{ von: 1930, bis: 1930, abschnitt: 'alt' }, { von: 1940, bis: 1940, abschnitt: 'alt' }, { von: 1960, bis: 1960, abschnitt: 'neu' }, { von: 1970, bis: 1970, abschnitt: 'neu' }],
      wfl: [{ von: 40, bis: 40 }, { von: 60, bis: 60 }],
      vermieter: [{ schluessel: 'genossenschaft' }, { schluessel: 'privat', standard: true }] },
    zellen: [{ baujahr: 0, wfl: 0, mittel: 4 }, { baujahr: 0, wfl: 1, mittel: 3 }, { baujahr: 1, wfl: 0, mittel: 5 }, { baujahr: 1, wfl: 1, mittel: 4 },
      { baujahr: 2, wfl: 0, vermieter: 'privat', mittel: 6 }, { baujahr: 2, wfl: 1, vermieter: 'privat', mittel: 5 }, { baujahr: 3, wfl: 0, vermieter: 'privat', mittel: 8 }, { baujahr: 3, wfl: 1, vermieter: 'privat', mittel: 7 },
      { baujahr: 2, wfl: 0, vermieter: 'genossenschaft', mittel: 5 }, { baujahr: 2, wfl: 1, vermieter: 'genossenschaft', mittel: 4 }, { baujahr: 3, wfl: 0, vermieter: 'genossenschaft', mittel: 6 }],
    zuschlaege: [{ merkmal: 'vermieter:privat', art: 'pct', wert: 10, bedingung: { baujahr_bis: 1949 } },
      { merkmal: 'lage:gut', art: 'pct', wert: 20, bedingung: { vermieter: 'genossenschaft' } }, { merkmal: 'lage:gut', art: 'pct', wert: 50, bedingung: { vermieter: 'privat' } }]
  }),
  haus_tabellen: { efh: { wfl_stuetzpunkte: true, achsen: { wfl: [{ von: 80, bis: 80 }, { von: 100, bis: 100 }] }, zellen: [{ wfl: 0, mittel: 9 }, { wfl: 1, mittel: 7 }],
    zuschlaege: [{ merkmal: 'freistehend', immer: true, art: 'pct', wert: 10 }] } } });
  K('B1 Baujahr zwischen zwei Stützpunkten nicht linear', W(T1(true), { baujahr: 1965, wfl: 40 }).mittel === 7);
  K('B2 bilinear (Baujahr und Fläche) nicht 6,5', W(T1(true), { baujahr: 1965, wfl: 50 }).mittel === 6.5);
  K('B3 Baujahr-Stützpunkt nicht exakt', W(T1(true), { baujahr: 1960, wfl: 40 }).mittel === 6);
  K('B4 über die Lücke zwischen zwei Tabellen interpoliert', W(T1(true), { baujahr: 1950, wfl: 40 }).mittel === null);
  K('B5 unter dem ersten Baujahr extrapoliert', W(T1(true), { baujahr: 1925, wfl: 40 }).mittel === null);
  K('B6 über dem letzten Baujahr extrapoliert', W(T1(true), { baujahr: 1975, wfl: 40 }).mittel === null);
  K('B7 ohne bj_stuetzpunkte zwischen den Punkten ein Wert', W(T1(false), { baujahr: 1965, wfl: 40 }).mittel === null);
  K('B8 fehlendes Eckfeld (Genossenschaft 1970/60) trotzdem ein Wert', W(T1(true), { baujahr: 1965, wfl: 50, vermieter: 'genossenschaft' }).mittel === null);
  K('B9 Vermieter-Standard nicht angewandt bzw. Genossenschaft nicht gewählt', W(T1(true), { baujahr: 1960, wfl: 40 }).mittel === 6 && W(T1(true), { baujahr: 1960, wfl: 40, vermieter: 'genossenschaft' }).mittel === 5);
  K('B10 Zuschlag vermieter:privat mit Baujahr-Bedingung nicht (4 × 1,1)', W(T1(true), { baujahr: 1930, wfl: 40 }).mittel === 4.4 && W(T1(true), { baujahr: 1930, wfl: 40, vermieter: 'genossenschaft' }).mittel === 4);
  K('B11 Lage-Zuschlag mit Bedingung vermieter falsch', W(T1(true), { baujahr: 1960, wfl: 40, lage: 'gut' }).mittel === 9 && W(T1(true), { baujahr: 1960, wfl: 40, lage: 'gut', vermieter: 'genossenschaft' }).mittel === 6);
  K('B12 eigene Haustabelle mit Zuschlag immer nicht (8 × 1,1)', W(T1(true), { objektart: 'EFH', wfl: 90 }).mittel === 8.8);
  K('B13 Wohnung nimmt die Haustabelle', W(T1(true), { objektart: 'ETW', baujahr: 1960, wfl: 40 }).mittel === 6);
  K('B14 Haustabelle: Hausregel nicht „gilt“ ohne Zuschlag', (() => { const h = hausAnwenden(T1(true), 'EFH', {}); return h && h.regel === 'gilt'; })());
  /* N · ms-norddeich-1207 (Marcel 07.12.2026, Norden S. 8): Gebiets-Zuschlag mit eigener Spanne auf den Tabellenwert
     (spanne_pct) und Gebiet ohne Aussage (kein_wert). Ohne Wahl zählt keiner von beiden. */
  const T2 = { ags: '00000000', form: 'tabelle', rundung: 2, tabelle: { achsen: { wfl: [{ von: null, bis: null }] }, zellen: [{ wfl: 0, unten: 8, mittel: 10, oben: 12 }],
    zuschlaege: [{ merkmal: 'lage:mittel', art: 'pct', wert: 0, standard: true, label: 'mittel' }, { merkmal: 'lage:gut', art: 'pct', wert: 8, label: 'gut' },
      { merkmal: 'lage:ort', art: 'pct', wert: 13, spanne_pct: { unten: -4, oben: 38 }, label: 'Ortsteil', aliase: ['ortsteil x'] }] },
    haus_tabellen: { efh: { achsen: { wfl: [{ von: null, bis: null }] }, zellen: [{ wfl: 0, unten: 6, mittel: 7, oben: 8 }],
      zuschlaege: [{ merkmal: 'lage:ort', kein_wert: true, grund: 'keine Aussage für das Gebiet', label: 'Ortsteil' }] } } };
  const n1 = W(T2, { wfl: 70, lage: 'ort' }), n0 = W(T2, { wfl: 70 });
  K('N1 Gebiets-Zuschlag mit eigener Spanne nicht 9,60 / 11,30 / 13,80 (' + n1.unten + '/' + n1.mittel + '/' + n1.oben + ')', n1.unten === 9.6 && n1.mittel === 11.3 && n1.oben === 13.8);
  K('N2 ohne Wahl nicht der Tabellenwert 8 / 10 / 12', n0.unten === 8 && n0.mittel === 10 && n0.oben === 12);
  K('N3 Alias des Gebiets nicht erkannt', W(T2, { wfl: 70, lage: 'Ortsteil X' }).mittel === 11.3);
  K('N4 übrige Lage verschiebt die Tabellenspanne nicht mehr', (() => { const g = W(T2, { wfl: 70, lage: 'gut' }); return g.unten === 8.64 && g.mittel === 10.8 && g.oben === 12.96; })());
  const n5 = W(T2, { objektart: 'EFH', wfl: 70, lage: 'ort' });
  K('N5 Gebiet ohne Aussage liefert trotzdem einen Wert', n5.mittel === null && n5.unten === null && (n5.hinweise || []).some(h => /keine Aussage/.test(h)));
  K('N6 Haus ohne Wahl nicht der Tabellenwert 7 bzw. mit Lage-Hinweis', (() => { const h = W(T2, { objektart: 'EFH', wfl: 70 }); return h.mittel === 7 && !(h.hinweise || []).some(x => /Lage/.test(x)); })());
  /* Struktur aller Dateien: höchstens ein Lage-Standard, Stützpunkte nur als von = bis */
  for (const f of liste) {
    let w; try { w = JSON.parse(fs.readFileSync(path.join(ORDNER, f), 'utf8')); } catch (e) { continue; }
    const T = w.tabelle || {};
    const n = (T.zuschlaege || []).filter(z => z && z.standard === true && /^lage:/.test(z.merkmal || '')).length;
    if (n > 1) F(f, n + ' Gebiets-Zuschläge mit standard: true (höchstens einer)');
    if (T.wfl_stuetzpunkte === true && !((T.achsen || {}).wfl || []).every(k => isNum(k.von) && k.von === k.bis)) F(f, 'wfl_stuetzpunkte: jede Flächenstufe braucht von = bis (Stützpunkt)');
  }
}

/* v5110 · DealPilot-Näherung: Spanne (oben/unten) und amtliche Marktmiete (EE6, Marcel 26.11.2026 „nicht zu niedrig") */
{
  const NZ = await import(new URL('../marktbericht/backend/src/lib/mietspiegel/naeherung.js', import.meta.url).href);
  const P = NZ.naeherungParameter(), MM = NZ.marktmieteParameter();
  const zl = [{ dimension: 'gesamt', auspraegung: 'gesamt', wert: 7 }];
  const n0 = NZ.naeherungFuer(P, zl, { baujahr: 1975, wfl: 70 });
  if (!(P && P.spanne && P.spanne.oben > 1 && P.spanne.unten < 1)) F('naeherung', 'naeherung.json ohne Spanne oben/unten');
  else if (!(n0.qm > 0 && n0.oben > n0.qm && n0.unten < n0.qm && Math.abs(n0.oben / n0.qm - P.spanne.oben) < 0.01)) F('naeherung', 'Näherung liefert oben/unten nicht (' + n0.qm + '/' + n0.oben + '/' + n0.unten + ')');
  if (P && P.marktmiete) {
    const m = { qm: 9, ebene: 'kreis' }, n1 = NZ.naeherungFuer(P, zl, { baujahr: 1975, wfl: 70, marktmiete: m });
    const soll = Math.round(((1 - P.marktmiete.gewicht_kreis) * n0.qm + P.marktmiete.gewicht_kreis * 9 * P.marktmiete.g) * 100) / 100;
    if (!(Math.abs(n1.qm - soll) < 0.011)) F('naeherung', 'Marktmiete nicht wie berechnet eingerechnet (' + n1.qm + ' statt ' + soll + ')');
    if (/Gutachterausschuss für|Open Data|NRW/.test(n1.rechnung || '')) F('naeherung', 'Quellenname im Rechenweg');
    if (!MM || !(MM.n_gemeinden + MM.n_kreise > 0)) F('naeherung', 'marktmiete-amtlich.json fehlt oder leer');
    else if (!NZ.marktmieteFuer(MM, '05711000') && !NZ.marktmieteFuer(MM, Object.keys(MM.gemeinde)[0])) F('naeherung', 'marktmieteFuer findet keinen Wert');
  }
  if (!LEISE) console.log('Näherung: Spanne ×' + (P && P.spanne && P.spanne.oben) + ' / ×' + (P && P.spanne && P.spanne.unten) + (P && P.marktmiete ? ', Marktmiete Gewicht Gemeinde ' + P.marktmiete.gewicht_gemeinde + ' Kreis ' + P.marktmiete.gewicht_kreis : ''));
}

if (!LEISE) {
  console.log('Mietspiegel-Werte: ' + dateien + ' Dateien, ' + zellenZahl + ' Tabellenfelder/Basiswerte, ' + beispiele + ' Prüfbeispiele, ' + spannenmitteDateien + ' mit Mittelwert = Mitte der Spanne (MS4)');
  for (const w of warn.slice(0, 15)) console.log('  gelb  ' + w);
  if (warn.length > 15) console.log('  … ' + (warn.length - 15) + ' weitere Hinweise');
}
for (const f of fehler.slice(0, 40)) console.log('  ROT   ' + f);
if (fehler.length > 40) console.log('  … ' + (fehler.length - 40) + ' weitere Fehler');
console.log(fehler.length ? 'RC=1 · ' + fehler.length + ' Fehler' : 'RC=0 · sauber');
process.exit(fehler.length ? 1 : 0);
