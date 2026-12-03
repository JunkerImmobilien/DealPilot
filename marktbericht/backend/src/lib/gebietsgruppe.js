// gebietsgruppe.js  (v5830 · Testreihe A, 03.12.2026)
//
// BERLIN: DER LIEGENSCHAFTSZINS HAENGT AN DER GEBIETSGRUPPE, UND DIE AM ORTSTEIL.
//
// Der Gutachterausschuss Berlin veroeffentlicht den Zins fuer Mietwohn- und
// Mietwohngeschaeftshaeuser in sechs Tabellen, je Gebietsgruppe eine (City, Nord,
// Ost, Suedost, Suedwest, West). Welche Gruppe gilt, steht in Tabelle 1 seines
// Dokuments, Ortsteil fuer Ortsteil (lib/data/be-gebietsgruppen.json, mit Quelle,
// Jahrgang, Seite, Lizenz). Dazu kommen zwei Korrekturen, die ebenfalls am Ort
// haengen: der Altbezirk (City: Mitte -0,7) und die Stadtlage Ost/West
// (Baujahre 1973 bis 1990 im Westteil +0,4).
//
// Gemessen in Testreihe A an Sonnenallee 187 (Neukoelln): die sechs Saetze lagen im
// Register, die Zweigwahl kannte die Gruppe nicht und nahm den gesperrten Altsatz
// `mfh` -> Stufe D (§ 256 BewG), Ertragswert 940.000 EUR bei 1,78 Mio. Kaufpreis.
//
// Der Ortsteil kommt aus dem amtlichen ALKIS-Ortsteildienst (connectors/
// be-ortsteil.js), NICHT aus der Geokodierung: die liefert in Berlin haeufig den
// Bezirk, und „Neukoelln" ist als Bezirk Suedost-lastig (Britz, Buckow, Rudow,
// Gropiusstadt), als Ortsteil aber City. Das ist derselbe Fehler wie in Hamburg
// (v5810, Bezirk statt Stadtteil) und wird hier gar nicht erst gemacht.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HIER = dirname(fileURLToPath(import.meta.url));
const DATEIEN = { '11000000': 'be-gebietsgruppen.json' };
const _cache = new Map();

function tabelle(ags) {
  const d = DATEIEN[String(ags || '')];
  if (!d) return null;
  if (!_cache.has(d)) {
    try { _cache.set(d, JSON.parse(readFileSync(join(HIER, 'data', d), 'utf8'))); }
    catch (e) { _cache.set(d, null); }
  }
  return _cache.get(d);
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();

/** Fuehrt das Register fuer diese AGS eine Zuordnung Ortsteil -> Gebietsgruppe? */
export function hatGebietsgruppen(ags) { return !!tabelle(ags); }

/**
 * Ortsteil -> { gebietsgruppe, altbezirk, bezirk, stadtlage, stadtlage_mehrdeutig, ortsteil, quelle }
 * oder null, wenn der Name in Tabelle 1 nicht vorkommt (dann wird nicht geraten).
 */
export function gebietsgruppeFuer(ags, ortsteil) {
  const t = tabelle(ags);
  if (!t || !ortsteil) return null;
  let n = norm(ortsteil);
  const alias = Object.entries(t.namensgleich || {}).find(([k]) => norm(k) === n);
  if (alias) n = norm(alias[1].wie);
  const z = (t.ortsteile || []).find((o) => norm(o.ortsteil) === n);
  if (!z) return null;
  const mehrdeutig = Object.keys(t.stadtlage_mehrdeutig || {}).some((k) => norm(k) === n);
  return {
    ortsteil: z.ortsteil, bezirk: z.bezirk, altbezirk: z.altbezirk,
    gebietsgruppe: z.gebietsgruppe, stadtlage: z.stadtlage,
    stadtlage_mehrdeutig: mehrdeutig ? t.stadtlage_mehrdeutig[Object.keys(t.stadtlage_mehrdeutig).find((k) => norm(k) === n)] : null,
    quelle: (t.quellen && t.quellen[0]) ? (t.gaa_name + ', ' + t.quellen[0].fundstelle) : t.gaa_name,
  };
}

/* Die Baujahresgruppen des Berliner Modells, im Wortlaut der Korrekturtabelle
   (Register, korrekturen[feld=baujahresgruppe].werte). Nach 2002 liegen keine
   Kaufpreise vor (Fussnote 13) - dort gibt es keinen Satz. */
export function baujahresgruppeBerlin(baujahr, stadtlage) {
  const bj = Number(baujahr);
  if (!Number.isFinite(bj) || bj < 1700) return { gruppe: null, fehlt: 'baujahr' };
  if (bj < 1919) return { gruppe: 'Altbauten (Baujahre vor 1919)' };
  if (bj <= 1948) return { gruppe: 'Zwischenkriegsbauten (Baujahre 1919 bis 1948)' };
  if (bj <= 1972) return { gruppe: 'Baujahre 1949 bis 1972' };
  if (bj <= 1990) {
    if (stadtlage === 'west') return { gruppe: 'Baujahre 1973 bis 1990 im Westteil' };
    if (stadtlage === 'ost') return { gruppe: 'Baujahre 1973 bis 1990 im Ostteil' };
    return { gruppe: null, fehlt: 'stadtlage' };
  }
  if (bj <= 2002) return { gruppe: 'Baujahre 1991 bis 2002' };
  return { gruppe: 'Baujahr nach 2002', ausserhalb: true };
}

/**
 * Die Eingaben des Berliner Zinsmodells aus dem Objekt.
 *   ort        Ergebnis von gebietsgruppeFuer()
 *   ref        { build_year, living_area, monthly_net_rent, stellplatz_miete_monat, gewerbe }
 * Liefert { eingaben } zum Mitgeben an die Zweigwahl, oder { fehlt, hinweis },
 * wenn eine Angabe fehlt - dann rechnet der Satz NICHT (kein halbes Verfahren).
 */
export function berlinZinsEingaben(ort, ref = {}) {
  if (!ort) return { fehlt: 'ortsteil', hinweis: 'Der Ortsteil des Objekts ließ sich nicht bestimmen.' };
  /* Gewerbeanteil am Nettojahresrohertrag: fuer reines Wohnen 0. Ein Haus mit
     Gewerbe braucht den Anteil an der MIETE, und den kennt der Bericht nicht -
     dann kein Wert statt einer Korrektur von null. */
  const gew = ref.gewerbe && Number(ref.gewerbe.wfl_gewerbe) > 0;
  if (gew) {
    return { fehlt: 'gewerbeanteil', hinweis: 'Der Berliner Zins wird je Prozent Gewerbeanteil am Nettojahresrohertrag korrigiert. '
      + 'Dieser Anteil liegt dem Bericht nicht vor.' };
  }
  const bjg = baujahresgruppeBerlin(ref.build_year, ort.stadtlage_mehrdeutig ? null : ort.stadtlage);
  if (bjg.ausserhalb) {
    return { fehlt: 'baujahr', ausserhalb: true, hinweis: 'Für Baujahre nach 2002 liegen dem Gutachterausschuss Berlin keine '
      + 'Kaufpreise vor. Der Zinssatz gilt für dieses Objekt nicht.' };
  }
  if (!bjg.gruppe) {
    return { fehlt: bjg.fehlt, hinweis: bjg.fehlt === 'stadtlage'
      ? 'Für Baujahre 1973 bis 1990 unterscheidet der Ausschuss Ost- und Westteil. ' + (ort.stadtlage_mehrdeutig || '')
      : 'Das Baujahr fehlt.' };
  }
  const wfl = Number(ref.living_area);
  const nkm = Number(ref.monthly_net_rent);
  if (!(wfl > 0) || !(nkm > 0)) {
    return { fehlt: 'miete', hinweis: 'Das Berliner Zinsmodell liest die tatsächliche Objektkaltmiete je m² und die Wohnfläche. '
      + 'Eins von beiden fehlt.' };
  }
  /* Objektkaltmiete laut Modell (Abschnitt 2.6): tatsaechliche Durchschnittsmiete
     inklusive nicht flaechenbezogener Ertraege (Garagen, Stellplaetze). */
  const stp = Number(ref.stellplatz_miete_monat) > 0 ? Number(ref.stellplatz_miete_monat) : 0;
  const miete = Math.round(((nkm + stp) / wfl) * 100) / 100;
  return {
    eingaben: {
      gebietsgruppe: ort.gebietsgruppe,
      altbezirk: ort.altbezirk,
      baujahresgruppe: bjg.gruppe,
      gewerbeanteil_prozent: 0,
      wohnflaeche: wfl,
      objektkaltmiete_eur_m2_monat: miete,
    },
  };
}

export default { hatGebietsgruppen, gebietsgruppeFuer, baujahresgruppeBerlin, berlinZinsEingaben };
