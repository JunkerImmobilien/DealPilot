/* lib/mietanker_kontext.js · v3343 — Laden des Kontexts für lib/mietanker.js (Datei + eigene Tabelle).
   Getrennt vom Kern: hier Dateien (Mietspiegel-Werte, Näherungsparameter) und mb.zensus_werte, dort nur Rechnung.
   Dieselbe Regel wie die Route GET /mietspiegel: gesperrte Wertedatei nur auf Staging (nurFrei=false). */
import { q } from './db.js';
import { ausgabeWerteFuer } from './mietspiegel/werte.js';   /* M8 */
import { naeherungParameter, hausAlsEineWohnung, wohnungszahl } from './mietspiegel/naeherung.js';
import { mietpreisbremseFuer } from './kappung.js';
import { signaleAus, kontextWerte } from './mietanker.js';
import { lageKontext } from './mietspiegel/lage.js';   /* v5910 */

export const ZENSUS_SQL = "SELECT ebene, dimension, auspraegung, auspraegung_text, wert, gebiet_name FROM mb.zensus_werte WHERE kennzahl = 'nettokaltmiete_qm' AND ((ebene = 'gemeinde' AND ags = $1) OR (ebene = 'kreis' AND dimension = 'flaeche' AND ags = substr($1, 1, 5)))";

/** ref: gemapptes Objekt (DealPilotObjectMapper) · → Kontext oder null (ohne 8-stellige AGS) */
export async function vergleichsmieteKontext(ref, opts = {}) {
  const ags = String((ref && ref.ags) || '').replace(/\D/g, '');
  if (ags.length !== 8) return null;
  /* Der Wertkern nimmt gesperrte Wertedateien (Rechtevorbehalt, v3260) NIE - auf Staging und Prod gleich, damit
     die Ertragswerte beider Server vergleichbar bleiben. Die Route zeigt sie auf Staging weiter an. */
  const nurFrei = opts.nurFrei != null ? !!opts.nurFrei : true;
  /* D8 · Auswahl als reine Funktion (mietanker.js kontextWerte), vom Prüfer echt gerechnet */
  /* D7 · 30.11.2026 · schließt der Mietspiegel diese Bauform aus (Wortlaut, Maßstab D7), rechnet der Wertkern wie die
     Route mit der Näherung, mit Hausansatz für EFH, DHH und RH (D8). Vorher nahm er den Mietspiegel trotzdem (R7 Befund 1). */
  const objektart = (ref && (ref.property_subtype || ref.property_type)) || null;
  /* M8 · dieselbe Auswahl wie die Route (werte.js ausgabeWerteFuer): auch Raster gesperrter Gemeinde-Mietspiegel vom Server */
  const kw = kontextWerte(ausgabeWerteFuer(ags, { nurFrei }).werte, objektart, nurFrei);
  const werte = kw.werte, hausAus = kw.haus_ausgeschlossen;
  /* D8 · die Zensuszeilen und Näherungsparameter auch NEBEN einem Mietspiegel laden: endet er vor der Wohnfläche des Objekts (
     Baujahr), rechnet der Kern die Näherung (mietanker.js vergleichsmieteWohnung, Prüfbericht D7 Befund 2) */
  let zeilen = null;
  try { zeilen = await q(ZENSUS_SQL, [ags]); } catch (e) { zeilen = null; }
  /* v5910 · Lage laut Mietspiegel (Frankfurt 2026: Lage 1 bis 10 je Adresse). Eigene Angabe am Objekt (mietspiegel_lage) vor dem
     Lage-Verzeichnis der Stadt (lib/mietspiegel/lage.js). Die Wohnlage des Gutachterausschusses (ref.lage) ist eine andere Skala
     und geht hier bewusst NICHT ein: die Stadt schließt die Gleichsetzung aus (Mietspiegel 2026 S. 9). Kein Treffer = keine Lage. */
  const lk = lageKontext(werte, ags, ref);
  const st = ref.wertermittlungsstichtag ? new Date(ref.wertermittlungsstichtag) : new Date();
  const jahr = Number.isFinite(st.getTime()) ? st.getUTCFullYear() : new Date().getUTCFullYear();
  return {
    ags, werte: werte || null, naeherung_param: naeherungParameter(), zensus_zeilen: zeilen,
    objektart, haus_ausgeschlossen: hausAus,   /* D7 */
    lage: lk.lage, lage_wahl: lk.lage_wahl, lage_fehlt: lk.lage_fehlt,   /* v5910 */
    baujahr: ref.build_year || null,
    /* D3 · Haus als eine Wohnung: Ersatzklasse ab 180 m² (naeherung.js). Mit mehreren Wohnungen rechnet der Kern je Wohnung. */
    /* D4 · dieselbe Regel wie die Route (naeherung.js wohnungszahl): ZFH ohne Angabe = 2 Wohnungen */
    haus: hausAlsEineWohnung(ref.property_subtype || ref.property_type, ref.units),
    wohnungen: wohnungszahl(ref.property_subtype || ref.property_type, ref.units),   /* D10 · Befund 8: ab 3 Wohnungen kein Hausansatz */
    signale: signaleAus({ standardstufe: ref.standardstufe, mikrolage: ref.mikrolage, mod_punkte: ref.mod_punkte,
      baujahr: ref.build_year, zustand: ref.condition }, jahr),
    bremse: (function () { try { return mietpreisbremseFuer(ags, st); } catch (e) { return null; } })(),
  };
}
