#!/usr/bin/env node
/* be-gebietsgruppen-pruefen.mjs  (v5830 · 03.12.2026)
 *
 * Berliner Liegenschaftszins je Gebietsgruppe: Ortsteil -> Gebietsgruppe (Tabelle 1 des
 * Gutachterausschusses, lib/data/be-gebietsgruppen.json) -> Zweig mfh_<gruppe> -> Wert.
 * Gemessen in Testreihe A: ohne Gruppe nahm die Zweigwahl den gesperrten Altsatz `mfh`,
 * jedes Berliner MFH rechnete mit dem Auffangwert (Stufe D).
 *
 * Das Dokument druckt kein Rechenbeispiel, wohl aber die Regressionsgleichung unter jeder
 * Tabelle. Sie ist hier der amtliche Pruefmassstab fuer die Tabellenwerte (Abschnitt C).
 *
 * Abschnitte:
 *   A  Zuordnung: 98 Zeilen, sechs Gruppen, jede Gruppe hat einen Satz je Jahrgang
 *   B  Zweigwahl am echten Kern: je Gruppe ein Ortsteil, Stufe A, richtiger Zweig
 *   C  Tabellenwert gegen die Regressionsgleichung des Dokuments (± 0,1 Prozentpunkte)
 *   D  Korrekturen: Altbezirk Mitte, Baujahre 1973-1990 West, 1991-2002
 *   E  Sperren: kein Ortsteil, unbekannter Ortsteil, Baujahr nach 2002, Staaken 1973-1990,
 *      Gewerbe, keine Miete -> kein Wert
 *   F  Gegenprobe: ohne geltungsbereich.gebietsgruppe faellt die Zweigwahl auf den Altsatz
 *   G  --live: amtlicher Ortsteildienst an zwei Punkten (Netz)
 *
 * RC=0 sauber. Aufruf: node tools/be-gebietsgruppen-pruefen.mjs [--live]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HIER, '..', 'marktbericht', 'backend', 'src', 'lib');
const imp = (d) => import('file://' + path.join(LIB, d).replace(/\\/g, '/'));
const LIVE = process.argv.includes('--live');

const { finde, lagenFuer, mitRegisterStichtag } = await imp('ausschuss_register.js');
const { liegenschaftszinssatz } = await imp('gutachterausschuss.js');
const { zinssatzFuerObjekt } = await imp('zweigwahl.js');
const gg = await imp('gebietsgruppe.js');

let ok = 0, rot = 0;
const p = (bed, text) => { if (bed) { ok++; } else { rot++; console.log('  ROT  ' + text); } };
const AGS = '11000000';
const ST = '2026-12-03';
const lauf = (obj, deps) => mitRegisterStichtag(ST, () => zinssatzFuerObjekt(deps || { finde, lagenFuer, abruf: liegenschaftszinssatz }, AGS,
  { objart: 'mfh', einheiten: 10, restnutzungsdauer: 30, stichtag: ST, ...obj }));
const mitOrt = (ot, ref) => {
  const ort = gg.gebietsgruppeFuer(AGS, ot);
  const e = gg.berlinZinsEingaben(ort, ref);
  return { ort, e, obj: { baujahr: ref.build_year, ...(e.eingaben || { gebietsgruppe_fehlt: e.fehlt, gebietsgruppe_hinweis: e.hinweis }) } };
};

/* A */
console.log('A  Zuordnung');
const { readFileSync } = await import('node:fs');
const tab = JSON.parse(readFileSync(path.join(LIB, 'data', 'be-gebietsgruppen.json'), 'utf8'));
p(tab.ortsteile.length === 98, 'Tabelle 1 hat 98 Zeilen, gefunden ' + tab.ortsteile.length);
const zahl = {};
for (const o of tab.ortsteile) zahl[o.gebietsgruppe] = (zahl[o.gebietsgruppe] || 0) + 1;
const SOLL = { city: 14, nord: 26, suedwest: 11, west: 10, suedost: 22, ost: 15 };
for (const [k, v] of Object.entries(SOLL)) p(zahl[k] === v, 'Gruppe ' + k + ': ' + v + ' Ortsteile erwartet, ' + zahl[k]);
p(tab.quellen && tab.quellen.every((q) => q.quelle_url && q.fundstelle && q.jahrgang), 'jede Quelle mit URL, Fundstelle, Jahrgang');
p(tab.lizenz === 'dl-de/zero-2-0', 'Lizenz dl-de/zero-2-0');
const saetze = finde('liegenschaftszinssatz', AGS) || [];
for (const j of [2025, 2026]) for (const g of Object.keys(SOLL)) {
  p(saetze.some((s) => s.berichtsjahr === j && s.zweig === 'mfh_' + g && (s.geltungsbereich || {}).gebietsgruppe === g),
    'Satz ' + j + ' mfh_' + g + ' mit geltungsbereich.gebietsgruppe');
}
p(gg.gebietsgruppeFuer(AGS, 'Tiergarten') && gg.gebietsgruppeFuer(AGS, 'Tiergarten').gebietsgruppe === 'city', 'ALKIS „Tiergarten“ = Tiergarten-Süd (City)');
p(gg.gebietsgruppeFuer(AGS, 'neukölln').gebietsgruppe === 'city', 'Schreibweise klein');

/* B */
console.log('B  Zweigwahl je Gruppe');
const JE = { city: 'Kreuzberg', nord: 'Pankow', ost: 'Lichtenberg', suedost: 'Rudow', suedwest: 'Steglitz', west: 'Spandau' };
for (const [g, ot] of Object.entries(JE)) {
  const { obj } = mitOrt(ot, { build_year: 1960, living_area: 640, monthly_net_rent: 6080 });
  const r = lauf(obj);
  p(r.verfuegbar && r.zweig === 'mfh_' + g && r.stufe === 'A', ot + ' -> mfh_' + g + ' Stufe A, ist ' + r.zweig + ' ' + r.stufe + ' ' + (r.rueckfrage || ''));
}

/* C · Tabelle gegen die Regressionsgleichung (S. 12-17): 0,398 + 0,189*Miete + 0,114*ln(WNfl) + 0,000271*1096 [+0,225 Ost/West] */
console.log('C  Tabellenwert gegen die Gleichung des Dokuments');
const gl = (m, w, g) => 0.398 + 0.189 * m + 0.114 * Math.log(w) + 0.000271 * 1096 + ((g === 'ost' || g === 'west') ? 0.225 : 0);
for (const [g, ot] of Object.entries(JE)) {
  for (const [m, w] of [[6, 400], [9.5, 640], [12, 2000], [8, 3000]]) {
    const { obj } = mitOrt(ot, { build_year: 1960, living_area: w, monthly_net_rent: m * w });
    const r = lauf(obj);
    p(r.verfuegbar && Math.abs(r.wert_pct - gl(m, w, g)) <= 0.1 + 1e-9,
      g + ' Miete ' + m + ' WNfl ' + w + ': Tabelle ' + r.wert_pct + ' gegen Gleichung ' + gl(m, w, g).toFixed(2));
  }
}

/* D */
console.log('D  Korrekturen');
const w = (ot, bj) => { const r = lauf(mitOrt(ot, { build_year: bj, living_area: 900, monthly_net_rent: 9900 }).obj); return r.verfuegbar ? r.wert_pct : null; };
p(Math.abs(w('Mitte', 1905) - (w('Kreuzberg', 1905) - 0.7)) < 1e-9, 'Altbezirk Mitte -0,7 gegenüber Kreuzberg (beide City): ' + w('Mitte', 1905) + ' / ' + w('Kreuzberg', 1905));
p(Math.abs(w('Spandau', 1985) - (w('Spandau', 1960) + 0.4)) < 1e-9, 'West 1973-1990 +0,4: ' + w('Spandau', 1985) + ' / ' + w('Spandau', 1960));
p(Math.abs(w('Marzahn', 1985) - w('Marzahn', 1960)) < 1e-9, 'Ost 1973-1990 ±0: ' + w('Marzahn', 1985) + ' / ' + w('Marzahn', 1960));
p(Math.abs(w('Pankow', 1995) - (w('Pankow', 1960) - 0.4)) < 1e-9, '1991-2002 -0,4: ' + w('Pankow', 1995) + ' / ' + w('Pankow', 1960));
p(gg.baujahresgruppeBerlin(1918, 'west').gruppe === 'Altbauten (Baujahre vor 1919)' && gg.baujahresgruppeBerlin(1919, 'west').gruppe.startsWith('Zwischenkriegs')
  && gg.baujahresgruppeBerlin(1948, 'west').gruppe.startsWith('Zwischenkriegs') && gg.baujahresgruppeBerlin(1972, 'west').gruppe === 'Baujahre 1949 bis 1972'
  && gg.baujahresgruppeBerlin(1973, 'ost').gruppe === 'Baujahre 1973 bis 1990 im Ostteil' && gg.baujahresgruppeBerlin(2002, 'ost').gruppe === 'Baujahre 1991 bis 2002',
  'Grenzen der Baujahresgruppen');
const stp = gg.berlinZinsEingaben(gg.gebietsgruppeFuer(AGS, 'Rudow'), { build_year: 1960, living_area: 600, monthly_net_rent: 5400, stellplatz_miete_monat: 600 });
p(stp.eingaben && stp.eingaben.objektkaltmiete_eur_m2_monat === 10, 'Objektkaltmiete mit Stellplätzen (Abschnitt 2.6): (5.400 + 600) / 600 = 10, ist ' + (stp.eingaben && stp.eingaben.objektkaltmiete_eur_m2_monat));

/* E */
console.log('E  Sperren');
const leer = (r, was) => p(!r.verfuegbar && r.rueckfrage === 'gebietsgruppe', was + ': kein Wert, Rückfrage gebietsgruppe (ist ' + (r.verfuegbar ? r.wert_pct : r.rueckfrage) + ')');
leer(lauf({ baujahr: 1960 }), 'ohne Ortsteil');
leer(lauf(mitOrt('Erfundenhausen', { build_year: 1960, living_area: 640, monthly_net_rent: 6080 }).obj), 'unbekannter Ortsteil');
leer(lauf(mitOrt('Neukölln', { build_year: 2010, living_area: 640, monthly_net_rent: 6080 }).obj), 'Baujahr nach 2002');
leer(lauf(mitOrt('Staaken', { build_year: 1985, living_area: 640, monthly_net_rent: 6080 }).obj), 'Staaken 1985 (Stadtlage nicht eindeutig)');
p(lauf(mitOrt('Staaken', { build_year: 1960, living_area: 640, monthly_net_rent: 6080 }).obj).verfuegbar, 'Staaken 1960 rechnet (Stadtlage zählt dort nicht)');
leer(lauf(mitOrt('Neukölln', { build_year: 1960, living_area: 640, monthly_net_rent: 6080, gewerbe: { wfl_gewerbe: 120 } }).obj), 'mit Gewerbe (Anteil unbekannt)');
leer(lauf(mitOrt('Neukölln', { build_year: 1960, living_area: 640, monthly_net_rent: null }).obj), 'ohne Miete');
const ez = lauf({ objart: 'efh', einheiten: 1, baujahr: 1960, gebietsgruppe: 'city' });
p(!ez.verfuegbar, 'EFH bleibt gesperrt (Berlin leitet nur MFH ab): ' + (ez.rueckfrage || ez.wert_pct));

/* F · Gegenprobe: ohne die Gruppenangabe im Satz faellt die Wahl auf den gesperrten Altsatz */
console.log('F  Gegenprobe');
const ohneGg = (art, a) => (finde(art, a) || []).map((s) => { const c = { ...s, geltungsbereich: { ...(s.geltungsbereich || {}) } }; delete c.geltungsbereich.gebietsgruppe; return c; });
const rG = lauf(mitOrt('Neukölln', { build_year: 1960, living_area: 640, monthly_net_rent: 6080 }).obj, { finde: ohneGg, lagenFuer, abruf: liegenschaftszinssatz });
p(!rG.verfuegbar && rG.zweig === 'mfh', 'ohne geltungsbereich.gebietsgruppe kein Wert (Zweig mfh, wie vor v5830), ist ' + (rG.zweig || '') + ' ' + (rG.rueckfrage || rG.wert_pct));

/* G */
if (LIVE) {
  console.log('G  amtlicher Ortsteildienst (Netz)');
  const { beOrtsteil } = await imp('be_ortsteil.js');
  const a = await beOrtsteil(52.4765, 13.4405);
  const b = await beOrtsteil(52.4185, 13.4905);
  p(a && a.name === 'Neukölln', 'Sonnenallee -> Neukölln, ist ' + (a && a.name));
  p(b && b.name === 'Rudow', 'Rudow -> Rudow, ist ' + (b && b.name));
  p(a && gg.gebietsgruppeFuer(AGS, a.name).gebietsgruppe === 'city' && b && gg.gebietsgruppeFuer(AGS, b.name).gebietsgruppe === 'suedost',
    'gleicher Bezirk, verschiedene Gruppen (City / Südost)');
}

console.log((rot ? 'ROT' : 'SAUBER') + ' · ' + ok + ' ok, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
