// AngebotMieteService.js — v5090 · zusammengefasste Angebotsmieten je Marktbericht protokollieren (seit v5310g1 auch Kaufpreise).
//
// Marcel 26.11.2026: „mit jedem Abruf … die Daten mitnehmen und unsere Datenbank füllen".
// Es wird NUR die Kennzahl gespeichert, die der Bericht ohnehin abruft (Median, Quartile, n der
// Angebotsmiete im Umkreis): kein Zusatzabruf, keine Rohangebote, keine Adressen, keine Offer-IDs.
// Fire and forget wie protokolliereMessung (JahreswerteService). Noch NICHT in der Rechnung.
/* v5310g1 · db.js erst beim ersten Schreiben laden: so prüft tools/markt-messung-pruefen.mjs die echte Datei ohne pg */
const q = async (...a) => (await import('../lib/db.js')).q(...a);

const WFL = [[40, 'Unter 40 m²'], [60, '40 - 59 m²'], [80, '60 - 79 m²'], [100, '80 - 99 m²'], [120, '100 - 119 m²'],
  [140, '120 - 139 m²'], [160, '140 - 159 m²'], [180, '160 - 179 m²'], [200, '180 - 199 m²']];
const BJ = [[1919, 'Vor 1919'], [1950, '1919 - 1949'], [1960, '1950 - 1959'], [1970, '1960 - 1969'], [1980, '1970 - 1979'],
  [1990, '1980 - 1989'], [2000, '1990 - 1999'], [2010, '2000 - 2009'], [2016, '2010 - 2015']];

/** Zensus-Klasse der Wohnfläche (Zensus 2022, nettokaltmiete_qm/flaeche). */
export function wflKlasse(wfl) {
  const x = Number(wfl);
  if (!(x > 0)) return null;
  for (const [g, k] of WFL) if (x < g) return k;
  return '200 m² und mehr';
}
/** Zensus-Klasse des Baujahrs (Zensus 2022, nettokaltmiete_qm/baujahr). */
export function bjKlasse(bj) {
  const x = Number(bj);
  if (!(x > 1500)) return null;
  for (const [g, k] of BJ) if (x < g) return k;
  return '2016 und später';
}
/** Objektart wie in der Mietsuche: MFH vermietet Wohnungen, gesucht wird je Wohnung. */
export function objektart(pt) {
  const s = String(pt || '').toLowerCase();
  if (/mfh|mehrfamilien/.test(s)) return 'mfh';
  if (/wohnung|etw|eigentumswohnung|appartement/.test(s)) return 'wohnung';
  if (/haus|efh|zfh|dhh|rh|reihen|doppel|einfamilien|zweifamilien|bungalow|villa/.test(s)) return 'haus';
  return null;
}
/** Wohnfläche, nach der gesucht wurde (MFH: je Wohnung, wie MarketAnalysisService v2556b). */
export function gesuchteFlaeche(ref) {
  const wfl = Number(ref && ref.living_area) > 0 ? Number(ref.living_area) : null;
  if (!wfl) return null;
  if (objektart(ref.property_type) !== 'mfh') return wfl;
  const eh = Array.isArray(ref.einheiten_miete) ? ref.einheiten_miete.map((e) => Number(e && e.wfl)).filter((x) => x > 0) : [];
  if (eh.length) return eh.reduce((a, x) => a + x, 0) / eh.length;
  return Number(ref.units) > 1 ? wfl / Number(ref.units) : null;
}

/* v5310g1 · Tabelle je Art. Kauf kam am 30.11.2026 dazu (Marcel: „bei den Quadratmeterpreisen und den
   ortsüblichen Mieten … bei jedem Kundenabruf auswerten und in die Datenbank schreiben“). */
export const TABELLE = Object.freeze({ miete: 'mb.angebot_miete_messung', kauf: 'mb.angebot_kauf_messung' });

/** Fläche je Art: Miete beim MFH je Wohnung (so wird gesucht), Kauf immer die ganze Fläche. */
function flaecheFuer(art, ref) {
  if (art === 'miete') return gesuchteFlaeche(ref);
  const w = Number(ref && ref.living_area);
  return w > 0 ? w : null;
}

/** Baut die Zeile; null, wenn nichts zu speichern ist (kein GeoMap-Wert, Cache, Gewerbe, Demo).
    art: 'miete' (Standard, wie v5090) oder 'kauf'. */
export function messungAus(lev, ref, jetzt = new Date(), art = 'miete') {
  if (art !== 'miete' && art !== 'kauf') return null;
  if (!lev || lev.datenherkunft !== 'geomap' || lev.cached || lev.enthaelt_demodaten) return null;
  if (lev.listing_type !== art || lev.segment === 'gewerbe') return null;
  const med = Number(lev.median_per_sqm), n = Number(lev.sample_size);
  if (!(med > 0) || !(n > 0)) return null;
  const oa = objektart(ref && ref.property_type);
  if (!oa) return null;
  const ags = String((ref && ref.ags) || '').replace(/\D/g, '') || null;
  return {
    jahr: jetzt.getFullYear(), monat: jetzt.getMonth() + 1, ags, land: ags ? ags.slice(0, 2) : null, objektart: oa,
    wfl_klasse: wflKlasse(flaecheFuer(art, ref)), bj_klasse: bjKlasse(ref && ref.build_year),
    median_eur_qm: med, q25_eur_qm: Number(lev.q25_per_sqm) > 0 ? Number(lev.q25_per_sqm) : null,
    q75_eur_qm: Number(lev.q75_per_sqm) > 0 ? Number(lev.q75_per_sqm) : null, n,
    radius_m: Number(lev.used_radius_m) > 0 ? Math.round(Number(lev.used_radius_m)) : null,
    gruppe: lev.comparable_group || null,
    zeitfenster_monate: Number(lev.zeitfenster_monate) > 0 ? Number(lev.zeitfenster_monate) : null,
    erbbau: ref && ref.leasehold != null ? !!ref.leasehold : null,
    quelle: 'geomap',
  };
}

/* v5310g1 · ENTDOPPELN beim Schreiben. Gemessen 30.11.2026 auf Staging: 105 Mietzeilen, aber nur 42
   verschiedene, weil Testläufe und wiederholte Berichte dieselbe Adresse im selben Monat erneut abrufen
   (Abschlag: 1.875 Zeilen, 97 verschiedene). Dieselbe Kennzahl am selben Ort im selben Monat zählt einmal. */
const SPALTEN = ['jahr', 'monat', 'ags', 'land', 'objektart', 'wfl_klasse', 'bj_klasse', 'median_eur_qm', 'q25_eur_qm',
  'q75_eur_qm', 'n', 'radius_m', 'gruppe', 'zeitfenster_monate', 'erbbau', 'quelle'];
export const GLEICH = ['jahr', 'monat', 'ags', 'objektart', 'wfl_klasse', 'bj_klasse', 'median_eur_qm', 'n', 'radius_m', 'gruppe'];   /* gruppe seit v5320g2 */
export function einfuegeSql(art) {
  const t = TABELLE[art];
  if (!t) throw new Error('unbekannte Art ' + art);
  const p = SPALTEN.map((_, i) => '$' + (i + 1));
  const gleich = GLEICH.map((s) => `x.${s} IS NOT DISTINCT FROM $${SPALTEN.indexOf(s) + 1}`).join(' AND ');
  return `INSERT INTO ${t} (${SPALTEN.join(', ')})
          SELECT ${p.map((x, i) => x + (['median_eur_qm', 'q25_eur_qm', 'q75_eur_qm'].includes(SPALTEN[i]) ? '::numeric'
            : ['jahr', 'monat', 'n', 'radius_m', 'zeitfenster_monate'].includes(SPALTEN[i]) ? '::int'
            : SPALTEN[i] === 'erbbau' ? '::boolean' : '::text')).join(', ')}
          WHERE NOT EXISTS (SELECT 1 FROM ${t} x WHERE ${gleich})`;
}

/* v5320g2 · MEHRERE WERTE JE ABRUF (Marcel 30.11.2026: „bei geomap abruf auch vergleichmieten und vergleichsobjekte
   … da hätten wir zu jedem abruf gleich mehrere werte“). Gemessen 30.11.2026: GeoMap liefert je Abruf die Kennzahl
   (Median, Quartile, n über alle passenden Angebote, Miete Median n = 62, Kauf n = 46 auf Staging) und NUR beim Kauf
   eine Liste von Vergleichsobjekten (GEOMAP_REPORT_LISTINGS = 10, Staging und Prod). Für die Miete gibt es keine
   Liste. Die Kauf-Vergleichsobjekte verteilen sich im Median auf 5 Klassen (Fläche × Baujahr), weil der Suchfilter
   breiter ist als eine Zensus-Klasse. Daraus werden je GRÖSSENKLASSE zusammengefasste Zeilen (Median, Quartile, n),
   nur ab MIN_VERGLEICH_N Angeboten: eine Zeile mit einem Angebot wäre ein Rohangebot. Nichts Einzelnes wird
   gespeichert: kein Preis, keine Adresse, keine PLZ, keine Koordinate, keine ID. Gemessen an 562 Staging-Berichten:
   1,47 Zeilen je Bericht, 81 % der Vergleichsobjekte stecken in einer Zeile. */
export const MIN_VERGLEICH_N = 3;
const _quantil = (a, p) => { const b = a.slice().sort((x, y) => x - y); const i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return b[lo] + (b[hi] - b[lo]) * (i - lo); };
const _r2 = (x) => Math.round(x * 100) / 100;
/* v5330g3 · auch für die Miete (Marcel 30.11.2026: „ja ruf die gleich mit ab“): bis zu 10 Mietangebote je
   Kundenbericht mit Details (1 Cent je Angebot, gemessen 30.11.2026), dieselbe Zusammenfassung je Größenklasse wie beim
   Kauf. Das Baujahr bleibt offen (bj_klasse null): 10 Angebote über Fläche × Baujahr ergäben kaum eine Klasse mit 3. */
export function vergleichsMessungen(lev, ref, jetzt = new Date(), art = 'kauf') {
  const basis = messungAus(lev, ref, jetzt, art);
  if (!basis || !Array.isArray(lev.comparables) || !lev.comparables.length) return [];
  const je = new Map();
  for (const c of lev.comparables) {
    const ppsm = Number(c && c.price_per_sqm), kl = wflKlasse(c && c.living_area);
    if (!(ppsm > 0) || !kl) continue;
    (je.get(kl) || je.set(kl, []).get(kl)).push(ppsm);
  }
  const aus = [];
  for (const [kl, werte] of je) {
    if (werte.length < MIN_VERGLEICH_N) continue;
    aus.push(Object.assign({}, basis, { wfl_klasse: kl, bj_klasse: null, median_eur_qm: _r2(_quantil(werte, 0.5)),
      q25_eur_qm: _r2(_quantil(werte, 0.25)), q75_eur_qm: _r2(_quantil(werte, 0.75)), n: werte.length, gruppe: 'vergleichsobjekte' }));
  }
  return aus;
}

/** Eine Messung protokollieren (fire and forget, Fehler brechen den Bericht nie). Kauf seit v5320g2 mit den
    zusammengefassten Vergleichsobjekten je Größenklasse. */
export async function protokolliere(art, lev, ref) {
  const m = messungAus(lev, ref, new Date(), art);
  if (!m) return false;
  const alle = [m].concat(vergleichsMessungen(lev, ref, new Date(), art));   /* Miete seit v5330g3 */
  let ok = false;
  for (const z of alle) {
    try { await q(einfuegeSql(art), SPALTEN.map((s) => (z[s] === undefined ? null : z[s]))); ok = true; } catch (e) { /* nächste Zeile */ }
  }
  return ok;
}
export const protokolliereMiete = (rent, ref) => protokolliere('miete', rent, ref);   /* v5090 */
export const protokolliereKauf = (sale, ref) => protokolliere('kauf', sale, ref);     /* v5310g1 */

/** Admin-Überblick: Messungen je Land und Größenklasse, Miete und Kauf. */
async function ueberblickArt(t) {
  const o = { gesamt: 0, je_land: [], je_klasse: [] };
  const g = await q(`SELECT count(*)::int AS n, count(DISTINCT ags)::int AS orte, min(erfasst_am) AS seit FROM ${t}`);
  o.gesamt = g[0] ? g[0].n : 0; o.orte = g[0] ? g[0].orte : 0; o.seit = g[0] ? g[0].seit : null;
  o.je_land = await q(`SELECT coalesce(land,'?') AS land, count(*)::int AS n, count(DISTINCT ags)::int AS orte
                         FROM ${t} GROUP BY 1 ORDER BY 1`);
  o.je_klasse = await q(`SELECT coalesce(land,'?') AS land, objektart, coalesce(wfl_klasse,'ohne Fläche') AS wfl_klasse,
                                count(*)::int AS n,
                                round(percentile_cont(0.5) WITHIN GROUP (ORDER BY median_eur_qm)::numeric, 2)::float AS median
                           FROM ${t} GROUP BY 1,2,3 ORDER BY 1,2,3`);
  return o;
}
export async function ueberblick() {
  let o = { gesamt: 0, je_land: [], je_klasse: [] };
  try { o = await ueberblickArt(TABELLE.miete); } catch (e) { o.fehler = e.message; }
  try { o.kauf = await ueberblickArt(TABELLE.kauf); } catch (e) { o.kauf = { fehler: e.message }; }   /* v5310g1 */
  return o;
}
