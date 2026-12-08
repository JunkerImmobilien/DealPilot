// v564-neutralized: Anbieternamen aus provenance + steps entfernt
// ReportOrchestrator.js — orchestriert die gesamte Bericht-Pipeline.
// v3944 · Einzel-Check: opts.vergleichsmiete nimmt VOR der Stufensperre nur die Vergleichsmiete aus dem Quercheck (lib/vergleichsmiete_auszug.js)
import { q, q1 } from '../lib/db.js';
import { quelleFuer, quellenSatz } from '../lib/quellen_links.js';   /* v1099b-WQL */
import { cfg, geomapEnabled, geoEnabled } from '../lib/config.js';
import { GeocodingService } from './GeocodingService.js';
import { MarketAnalysisService } from './MarketAnalysisService.js';
import { MicroLocationService } from './MicroLocationService.js';
import { ValuationService } from './ValuationService.js';
/* WPARAM-2 */
import { WertParameterService } from './WertParameterService.js';
/* WGAA-2 */
import { HarvestService } from './HarvestService.js';
/* WKIGEG-4 */
import { KiGegenrechnungService } from './KiGegenrechnungService.js';
import { ErtragswertService } from './ErtragswertService.js';
import { CrossCheckService } from './CrossCheckService.js';
import { zweiVerfahren } from '../lib/zwei_verfahren.js';   /* v6120 */
/* v1816 · dieselbe Restnutzungsdauer wie Sachwert und Erbbaurecht */
import { restnutzungsdauerEinheitlich as rndEinheitlich } from '../lib/rnd-einheitlich.js';
/* v1070-WUK-4 · Umrechnungskoeffizienten und Hinterland-Abgrenzung. */
import { flaechenaufteilung, manuelleAufteilung, hinterlandArt } from '../lib/umrechnung_nrw.js';
import { vorschlag as hinterlandVorschlag } from '../lib/hinterland.js';   /* hinterland-1 */
import { groessenanpassung as ukAusRegister, naeherung as ukNaeherung,
         sperreSchliesstNaeherungAus } from '../lib/umrechnung_flaeche.js';   /* v2280, v2288 */
import { wgfzAnpassung, wgfzNaeherung, wgfzAbleitung } from '../lib/umrechnung_wgfz.js';   /* v2361, v2377, v3293 */
import { wohnungszahl as _d5Wohnungszahl } from '../lib/mietspiegel/naeherung.js';   /* D5 · F3 */
import { zustaendig as niZoneZustaendig, holeZonen as niZonenHolen, waehleZone as niZoneWaehlen } from '../connectors/boris/ni-zone.js';   /* v2284 */
/* v1073-WGAA-4 · Vorschlag fuer den Gartenland-Wertansatz aus dem
 * zustaendigen Grundstuecksmarktbericht. */
import { gartenland as gartenlandVorschlag, zustaendig as gaaZustaendig,
         erbbaurechtskoeffizient as erbbauKoeffizient,   /* v1342 */
         /* v1977: der amtliche Vergleichsfaktor aus dem Register. */
         vergleichsfaktor as regVergleichsfaktor }
  from '../lib/gutachterausschuss.js';
import { ScoringService } from './ScoringService.js';
import { ReportGenerationService } from './ReportGenerationService.js';
import { DestatisConnector } from '../connectors/stubConnectors.js';
import { makroKennzahlen } from '../lib/makro_kennzahlen.js';   /* v2510 */
import { einstufen, schwelleText, zensusLeerstand, ZENSUS_LEERSTAND_TEXT } from '../lib/lage_stufen.js';   /* v2518 */
import { BorisConnector } from '../connectors/BorisConnector.js';
import { DealPilotObjectMapper } from './DealPilotObjectMapper.js';
import { MarketInsightsService } from './MarketInsightsService.js';
import { GeoMapConnector } from '../connectors/GeoMapConnector.js';
import { IrwConnector, ebeneFuer, IRW_EBENEN } from '../connectors/IrwConnector.js';   /* v2660: ebeneFuer, IRW_EBENEN */
import { marktmiete as amtlicheMiete, klasseAusPunkten } from '../lib/mietmodell_nrw.js';   /* v1059-WMIET-1; v2988 */
import { hhNormBrw, hhNormBrwMfh } from '../lib/hh_normbrw.js';   /* v3008 · normierte BRW Hamburg (Lagefaktor VGF) */
import { beOrtsteil } from '../lib/be_ortsteil.js';   /* v5830 · Berlin: amtlicher Ortsteil (ALKIS) */
import { hatGebietsgruppen, gebietsgruppeFuer, berlinZinsEingaben } from '../lib/gebietsgruppe.js';   /* v5830 */
import { vergleichsfaktor as amtlicherVf } from '../lib/vergleichsfaktoren_nrw.js';   /* v1060-WVF-1 */   /* v1053-WIRW-1 */
import { AgsResolver } from '../connectors/AgsResolver.js';
import { ZensusConnector } from '../connectors/ZensusConnector.js';
import * as Erbbaurecht from '../lib/erbbaurecht.js';   /* v1320 */
import { ableiten as ausstAbleiten, zusammenfuehren as ausstMerge }
  from '../lib/ausstattung_stufen.js';   /* v1345 */
import { finde as findeKennzahl } from '../lib/ausschuss_register.js';   /* v1320b */
import { MarktkontextService } from './MarktkontextService.js';   /* v1321 */
import { objektartNormal, gewerbeArt, zinsObjektart, istGrundstueck } from '../lib/marktsegment.js';   /* v2241 */
import { zensusMieteAmStichtag, nkmIndexAm, NKM_INDEX } from '../lib/zensus_miete.js';   /* v2993, v3043: Fortschreibung im Zensus-Block */
import { protokolliereMessung as protokolliereAbschlag } from './JahreswerteService.js';   /* v3021 */
import { protokolliereMiete, protokolliereKauf } from './AngebotMieteService.js';   /* v5090, Kauf seit v5310g1 */
import { stichtagVon, stichtagJahr, stichtagIso } from '../lib/stichtag.js';
import { vergleichsmieteKontext } from '../lib/mietanker_kontext.js';   /* v3343 · Vergleichsmiete der Wohnung */
import { mietpreisbremseFuer as _mpbFuer } from '../lib/kappung.js';   /* einzelcheck-9 */
import { vergleichsmieteAuszug, zielAusAuszug } from '../lib/vergleichsmiete_auszug.js';   /* v3944 · Einzel-Check: nur die Vergleichsmiete aus dem Quercheck */
import { angebotswertAusBericht } from '../lib/angebotswert_ausgabe.js';   /* v5450a2 */
import { regVfEingabe, regVfErgebnis } from '../lib/vergleichsfaktor_eingabe.js';   /* v3200 */   /* v3010 · Wertermittlungsstichtag */

/* v3043 · Fortschreibungsfaktor der Zensus-Miete zum Stichtag an den Zensus-Block haengen */
function zensusMitFortschreibung(zensus, stichtag) {
  try {
    if (!zensus || !zensus.available) return zensus;
    const idx = nkmIndexAm(stichtag);
    if (!idx || !(NKM_INDEX.basis_wert > 0)) return zensus;
    return Object.assign({}, zensus, { fortschreibung: { faktor: Math.round(idx.wert / NKM_INDEX.basis_wert * 10000) / 10000,
      index: idx.wert, bezug: idx.bezug, basis: NKM_INDEX.basis_wert, basis_bezug: '2022-05',
      quelle: 'Index der Nettokaltmieten (Statistisches Bundesamt), Mai 2022 = ' + String(NKM_INDEX.basis_wert).replace('.', ',') } });
  } catch (e) { return zensus; }
}

export const ReportOrchestrator = {
  async generate(input, opts = {}) {
    // input: { address, property_type, usage_type, living_area, rooms, build_year,
    //          floor, condition, energy_class, purchase_price, monthly_net_rent, vacancy }
    const trace = [];
    const t0 = Date.now();
    const step = (msg) => {
      const line = `[bericht +${Date.now() - t0}ms] ${msg}`;
      if (!(opts && (opts.ohneAblage || opts.leise))) console.log(line);   /* stufe3-vorschau-1: leise */   /* v3940 · ohne Ablage: auch keine Koordinaten im Protokoll */
      trace.push(msg);
      if (opts && typeof opts.onStep === 'function') { try { opts.onStep(msg); } catch {} }
    };
    step('START generate');
    const FAST = !!(input.fast || input.schnell); // Schnell-Modus: nur Kauf+Miete, kein KI-Text/keine Historie
    /* v2430 · NUR DIE WERTBASIS fuer POST /potenzial (Zielbild, Marcel 19.10.2026).
       Derselbe Weg bis zum Quercheck - Mapper, BORIS, Zins-Kaskade A-E/N, BWK, GND,
       Bodenwert, Miete -, damit der Ertragswert "Bestand" DERSELBE ist wie im
       Bericht Stufe 3. Weggelassen wird nur, was den Ertragswert nicht beruehrt:
       kein Eintrag in mb.properties, keine Mikrolage, keine Preishistorie, kein
       Marktkontext, kein GeoMap-Kontostand, kein KI-Text, kein Bericht. Die
       Rueckgabe endet direkt nach CrossCheckService.compute (siehe unten). */
    const NUR_WERT = !!(opts && opts.nurWertBasis);
    /* stufe3-vorschau-1 · 08.12.2026 · Vorschau der Qualitaetsstufe waehrend der Eingabe: derselbe Nur-Wert-Lauf,
       aber Kauf- und Mietangebote NUR aus dem Zwischenspeicher (kein neuer, kostenpflichtiger Marktdatenabruf). */
    const OHNE_MARKT = NUR_WERT && !!(opts && opts.ohneMarktdaten);
    /* v3940 · OHNE ABLAGE fuer den Einzel-Check der Landing (Besucher ohne Konto): derselbe Rechenweg,
       aber keine Zeile in mb.addresses, mb.properties, mb.valuation_results, mb.deal_scores,
       mb.market_reports, mb.object_snapshots, mb.laufzeiten und keine Protokollzeilen mit Koordinaten.
       Aufrufer: POST /reports/einzelcheck (routes/api.js), dort auch kein saveFixture. */
    const OHNE_ABLAGE = !!(opts && opts.ohneAblage);
    if (FAST) step('SCHNELL-MODUS: nur Marktwert+Spanne & Miete+Spanne (kein KI-Text, keine Preishistorie)');

    // 0) DealPilot-Objekt (.dpkt) als Quelle? -> Stammdaten + Score/KI uebernehmen.
    //    Lage-/Potenzialbewertungen kommen NICHT aus der Eingabe, sondern aus echten APIs (s.u.).
    let dealpilotMeta = null;
    let nutzerEinschaetzung = null;   /* v1851 · Lage aus Nutzersicht, siehe Payload */
    if (input.dealpilot) {
      const mapped = DealPilotObjectMapper.reportInput(input.dealpilot);
      for (const k of Object.keys(mapped)) {
        if (input[k] == null || input[k] === '') input[k] = mapped[k];
      }
      dealpilotMeta = DealPilotObjectMapper.dealpilot(input.dealpilot);
      nutzerEinschaetzung = DealPilotObjectMapper.nutzerEinschaetzung(input.dealpilot);
      step(`dealpilot: Stammdaten übernommen${dealpilotMeta ? ' +Score/KI' : ''}${nutzerEinschaetzung ? ' +Lage-Einschätzung' : ''}`);
    }

    // 1) Geocoding
    let geo = null;
    if (input.address) {
      step('Standort wird ermittelt …');
      geo = await GeocodingService.geocode(input.address, { ohneAblage: OHNE_ABLAGE });   /* v3940 */
      step(`geocode: ${geo ? 'ok lat=' + geo.lat + ' lon=' + geo.lon : 'fehlgeschlagen'}`);
    }
    /* v3175 · Liegt der gefundene Ort in einer ANDEREN PLZ als angegeben (Hauptstr. 51,
       49477 Ibbenbueren → Hauptstrasse in Uffeln, 49479), sagt der Bericht es - sonst
       stammen Bodenrichtwert und Lage still aus einem anderen Ortsteil. */
    const _plzHinweis = (geo && geo.components && geo.components.postcode
      && (String(input.address || '').match(/\b(\d{5})\b/) || [])[1]
      && String(geo.components.postcode) !== (String(input.address).match(/\b(\d{5})\b/) || [])[1])
      ? `Die Anschrift wurde nicht in der angegebenen Postleitzahl gefunden; verortet ist das Objekt in ${geo.components.postcode} ${[geo.components.city, geo.components.district].filter(Boolean).join('-')}. Bodenrichtwert und Lage beziehen sich auf diesen Punkt — bitte die Anschrift prüfen.`
      : null;
    if (_plzHinweis) step('geocode: PLZ weicht ab (' + geo.components.postcode + ')');
    const lat = geo?.lat ?? input.lat;
    const lon = geo?.lon ?? input.lon;
    if (lat == null || lon == null) {
      const err = new Error('Keine Koordinaten – Adresse nicht geokodierbar und keine lat/lon angegeben.');
      err.status = 422;
      throw err;
    }

    /* v2241 · EINE Normalisierung fuer Gewerbe, Garage und Grundstueck.
       Die Marktbericht-App schickt den App-Code (BUERO, GAR), der
       DealPilotObjectMapper schon den internen Schluessel (gewerbe +
       gewerbe_art). Bis hier kamen beide Formen unterschiedlich weit:
       'BUERO' fand den Gewerbe-Kontext, aber nicht den Gewerbe-Sachwert-
       Ausschluss (der fragt `=== 'gewerbe'`); 'gewerbe' umgekehrt.
       Wohnarten bleiben unveraendert stehen. */
    const _oa = objektartNormal(input.property_type || null);
    /* v2660 · Zahl mit 0 als Angabe (leer/ungueltig -> null) und Datum JJJJ-MM(-TT) */
    const _null0 = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const _ymd = (v) => (v && /^\d{4}-\d{2}(-\d{2})?$/.test(String(v)) ? String(v) : null);
    const ref = {
      address: input.address,
      lat, lon,
      property_type: _oa.property_type || null,
      /* v2359 · genaue Hausart (Mapper) oder der App-Code selbst (EFH/ZFH/DHH/RH) */
      property_subtype: input.property_subtype
        || (/^(efh|zfh|dhh|rh)$/i.test(String(input.property_type || '')) ? String(input.property_type).toLowerCase() : null),
      /* v2396 · Reihenend-/Reihenmittelhaus (Mapper aus nhk_haus). Gelesen
         wurde `ref.haustyp` seit v1816 in der Zweigwahl — gesetzt hat es
         hier niemand, die Angabe kam also nie an. */
      haustyp: input.haustyp || null,
      gewerbe_art: gewerbeArt(input.gewerbe_art) || _oa.gewerbe_art || null,
      usage_type: input.usage_type || null,
      living_area: input.living_area ? Number(input.living_area) : null,
      rooms: input.rooms ? Number(input.rooms) : null,
      build_year: input.build_year ? Number(input.build_year) : null,
      floor: input.floor != null ? Number(input.floor) : null,
      /* v2660 · E7 · Etagen im Gebaeude (Reiter Objekt „Anzahl Etagen") - Umrechnung des Immobilienrichtwerts */
      geschosse_gesamt: Number(input.geschosse_gesamt) > 0 ? Number(input.geschosse_gesamt) : null,
      /* v2660 · E2 · Restlaufzeit der Mietabweichung am Einzelobjekt (ETW/EFH ohne Wohnungsliste).
         CrossCheckService liest ref.mv_* seit v2600 - hier kamen sie nie an. */
      mv_befristet_bis: _ymd(input.mv_befristet_bis),
      mv_kuendigungsverzicht_bis: _ymd(input.mv_kuendigungsverzicht_bis),
      mv_abw_jahre: Number(input.mv_abw_jahre) > 0 ? Number(input.mv_abw_jahre) : null,
      condition: input.condition || null,
      quality: input.quality || null,
      modernization: input.modernization || null,
      modernization_year: input.modernization_year ? Number(input.modernization_year) : null,
      energy_class: input.energy_class || null,
      /* v1427b-ZFH · aus dem App-Import ODER aus einer Objektart zfh */
      zweifamilienhaus: input.zweifamilienhaus === true
        || /(^|[^a-z])zfh([^a-z]|$)|zweifamilien/i.test(String(input.property_type || '')),
      /* === v1345 - DIE AUSSTATTUNGSFELDER KAMEN NIE AN =================
         Gemessen am 13.09.2026: zehn Felder des Formulars standen in KEINER
         Datenliste dieses Dienstes. Der Nutzer fuellte sie aus, das Frontend
         schickte sie, und hier fielen sie still weg. Dieselbe Lehre wie
         v1055, v1062, v1067, v1074: die ref-Liste ist ausdruecklich, wer
         hier fehlt, existiert fuer den Bericht nicht. */
      eq_energie: input.eq_energie || null,
      /* v1438 · Backlog v22 Punkt 18 — die Ausstattung kam unter ZWEI Namen an:
       * die Marktbericht-App (app.js v736) und der DealPilotObjectMapper (v727)
       * schicken heating/windows/floor_covering/bath/guest_wc/store_room/
       * exterior_walls/roof, gelesen wurde hier nur eq_*. Auf dem Weg aus der
       * App fiel die Ausstattung damit still weg — ausstattung_stufen.js und
       * immowertv.js (Standardstufe, Modernisierungspunkte) bekamen nichts.
       * Beide Namen werden angenommen, eq_* hat Vorrang. */
      eq_heating: input.eq_heating || input.heating || null,
      eq_windows: input.eq_windows || input.windows || null,
      eq_floor: input.eq_floor || input.floor_covering || null,
      eq_bath: input.eq_bath || input.bath || null,
      eq_guest_wc: input.eq_guest_wc || input.guest_wc || null,
      eq_store_room: input.eq_store_room || input.store_room || null,
      eq_walls: input.eq_walls || input.exterior_walls || null,
      eq_dachform: input.eq_dachform || null,
      eq_roof: input.eq_roof || input.roof || null,
      bathrooms: input.bathrooms ? Number(input.bathrooms) : null,
      /* v2660 · 0 ist eine Angabe (kein Balkon, keine Garage) - fuer die IRW-Umrechnung (E7) bleibt sie stehen */
      balcony_area: _null0(input.balcony_area),
      garden_area: input.garden_area ? Number(input.garden_area) : null,
      plot_area: input.plot_area ? Number(input.plot_area) : null,
      units: input.units ? Number(input.units) : null,
      wohnungen_im_gebaeude: input.wohnungen_im_gebaeude ? Number(input.wohnungen_im_gebaeude) : null,   /* v3945 · nur ETW, Staffel des LZS */
      /* v2210 · Gewerbeteil aus den MFH-Einheiten (DealPilotObjectMapper.gewerbeAus) - ohne
         diese Zeile laege er im input und kaeme im CrossCheckService nie an (wie WREF-1). */
      gewerbe: (input.gewerbe && typeof input.gewerbe === 'object') ? input.gewerbe : null,
      /* v2520 · Leerstand aus den MFH-Einheiten (DealPilotObjectMapper.leerstandAus) */
      leerstand: (input.leerstand && typeof input.leerstand === 'object') ? input.leerstand : null,
      /* v2540 · die Einheiten einzeln (DealPilotObjectMapper.einheitenMieteAus) - Bandpruefung je Wohnung */
      einheiten_miete: Array.isArray(input.einheiten_miete) ? input.einheiten_miete : null,
      /* v1438: der Mapper liefert eq_elevator als 'Ja' (Grossschreibung) — das fiel bisher durch. */
      elevator: input.elevator === true || /^(true|ja)$/i.test(String(input.elevator == null ? '' : input.elevator)) || false,
      garages: _null0(input.garages),   /* v2660 */
      outdoor_parking: _null0(input.outdoor_parking),
      purchase_price: input.purchase_price ? Number(input.purchase_price) : null,
      monthly_net_rent: input.monthly_net_rent ? Number(input.monthly_net_rent) : null,
      vacancy: !!input.vacancy,
      // Manuell in DealPilot eingegebener Bodenrichtwert (Feld "brw") als BORIS-Fallback
      land_value_manual: input.land_value_manual ?? input.brw ?? null,


      /* ═══ v1320 · Erbbaurecht ═══════════════════════════════════════
         Dieselbe Falle wie bei WREF-1 direkt darunter: das Frontend
         schickt die Felder, und `ref` liess sie fallen. Ohne diese drei
         Zeilen ist der Erbbau-Block weiter unten eine Attrappe - er
         fragt `ref.leasehold` ab, und das waere immer undefined. */
      leasehold: input.leasehold === true || input.leasehold === 'true' || false,
      leasehold_rent_year: input.leasehold_rent_year != null ? Number(input.leasehold_rent_year) : null,
      leasehold_years_left: input.leasehold_years_left != null ? Number(input.leasehold_years_left) : null,
      /* v3175 · eigene Angaben: angemessener Erbbauzinssatz und Entschaedigung bei Zeitablauf */
      leasehold_rate_pct: input.leasehold_rate_pct != null && Number(input.leasehold_rate_pct) > 0 ? Number(input.leasehold_rate_pct) : null,
      leasehold_compensation_pct: input.leasehold_compensation_pct != null && Number(input.leasehold_compensation_pct) > 0 ? Number(input.leasehold_compensation_pct) : null,
      /* v7100 · nur fuer den Beleihungswert nach BelWertV (lib/beleihungswert.js), der Verkehrswert rechnet ohne */
      erbbauzins_bestehen_bleibt: input.erbbauzins_bestehen_bleibt === 'ja' || input.erbbauzins_bestehen_bleibt === 'nein' ? input.erbbauzins_bestehen_bleibt : null,
      mea_pct: input.mea_pct != null ? Number(input.mea_pct) : null,
      /* WREF-1 · Wertermittlung Stufe 2/3. Diese Felder fehlten hier komplett:
       * das Frontend schickte sie, der Orchestrator liess sie fallen. Sichtbar
       * wurde es daran, dass Neubau und Bestand denselben Wert lieferten —
       * ref.baustatus war undefined, also griff der Erstbezug-Filter nie. */
      baustatus: input.baustatus || null,
      first_time_use: input.first_time_use === true || input.first_time_use === 'true' || null,
      refurbished: input.refurbished === true || input.refurbished === 'true' || null,
      reconstruction_year: input.reconstruction_year ? Number(input.reconstruction_year) : null,
      mea_pct: input.mea_pct ? Number(input.mea_pct) : null,
      lzs_pct: input.lzs_pct ? Number(input.lzs_pct) : null,
      /* v2282 · eigener Umrechnungskoeffizient Grundstuecksgroesse */
      uk_flaeche: Number(input.uk_flaeche) > 0 ? Number(input.uk_flaeche) : null,
      /* gemarkung-1 · 07.12.2026 · eigene Angabe der Gemarkung (Grundbuchauszug) - nur Rueckfall, wenn die
         Bodenrichtwertabfrage keine liefert (vergleichsfaktor_eingabe.js) */
      gemarkung_eigen: String(input.gemarkung_eigen || '').trim().slice(0, 80) || null,
      /* v3008 · eigene Angaben zu Klassen des Gutachterausschusses (Vergleichsfaktor-Merkmalsmatrix):
         Wohnlage nach der Lagekarte, Ausstattungsklasse nach dem Merkmalskatalog. Wortlaut wie im Dokument;
         geprueft wird gegen die Klassen des Satzes in der Leseroutine, nicht hier. */
      vgf_wohnlage: String(input.vgf_wohnlage || '').trim() || null,
      /* v5880 · Lage des Objekts nach der Lageeinstufung des Ausschusses (Zins, Sachwertfaktor, Vergleichsfaktor
         lesen ref.lage). Bis v5870 setzte sie hier niemand, die Rueckfrage nach der Lagestufe lief ins Leere. */
      lage: String(input.lage || input.vgf_wohnlage || '').trim() || null,
      mietspiegel_lage: String(input.mietspiegel_lage || input.ms_lage || '').trim() || null,   /* v5910 · Lage laut Mietspiegel, eigene Skala */
      /* v3008 · Vermietungsstand im Wortlaut des Formulars (Vollvermietet / Teilweise leer / Leer) -
         fuer die Korrektur "Vermietung" der Vergleichsfaktoren; vacancy allein unterscheidet nicht. */
      vermietungsstand: input.vermietungsstand ? String(input.vermietungsstand).trim() : null,
      vgf_ausstattung: String(input.vgf_ausstattung || '').trim() || null,
      /* v2367 · eigener Abschlag auf Angebotspreise aus dem Investmentprofil */
      angebot_abschlag_pct: (input.angebot_abschlag_pct != null && input.angebot_abschlag_pct !== ''
        && isFinite(Number(String(input.angebot_abschlag_pct).replace(',', '.'))))
        ? Number(String(input.angebot_abschlag_pct).replace(',', '.')) : null,
      /* v3043 · Obergrenze des oertlich gemessenen Abschlags (Investmentprofil); 0 = aus, null = 10 % */
      abschlag_deckel_pct: (input.abschlag_deckel_pct != null && input.abschlag_deckel_pct !== ''
        && isFinite(Number(String(input.abschlag_deckel_pct).replace(',', '.'))))
        ? Number(String(input.abschlag_deckel_pct).replace(',', '.')) : null,
      /* v2361 · WGFZ des Objekts (oberirdische Geschossflaeche § 16 Abs. 4 / Grundstueck) */
      wgfz_objekt: Number(String(input.wgfz_objekt == null ? '' : input.wgfz_objekt).replace(',', '.')) > 0
        ? Number(String(input.wgfz_objekt).replace(',', '.')) : null,
      brw_anpassung_pct: input.brw_anpassung_pct ? Number(input.brw_anpassung_pct) : null,
      brw_anpassung_grund: input.brw_anpassung_grund || null,
      gfz_koeff: input.gfz_koeff ? Number(input.gfz_koeff) : null,
      beitrag_abzug_eur: input.beitrag_abzug_eur ? Number(input.beitrag_abzug_eur) : null,
      stellplatz_miete_monat: input.stellplatz_miete_monat ? Number(input.stellplatz_miete_monat) : null,
      /* v2191 · Stufe 3 rechnet die Bewirtschaftung nach Anlage 3 (normiert, zum Stichtag).
         Die Marktbericht-App schickte das ausdruecklich (wertermittlung.js:1030), der Abruf
         aus dem Reiter Objekt (dealpilot-mb.js) nicht - dort fiel der Ertragswert auf die
         23-%-Pauschale (CrossCheckService BWK_QUOTE). Jetzt gilt es fuer jeden Aufrufer. */
      bwk_modus: input.bwk_modus || (Number(input.wert_stufe) >= 3 ? 'normiert' : null),
      /* === v1338c - EIN FELDPAAR, BEIDE VERFAHREN ======================
         `bog_eur` und `bog_grund` gibt es hier und im ErtragswertService
         seit jeher - und im Formular gab es dafuer KEIN Feld. Sie waren
         also nur ueber einen direkten API-Aufruf erreichbar; ueber die
         Oberflaeche hat sie nie jemand setzen koennen.

         Besondere objektspezifische Grundstuecksmerkmale nach Paragraf 8
         Abs. 3 ImmoWertV sind Eigenschaften des GRUNDSTUECKS - sie haengen
         nicht am Verfahren. Ein Schimmelschaden ist im Ertragswert
         derselbe wie im Sachwert. Deshalb speist das neue Feldpaar
         (`bom_eur`/`bom_grund`, v1338) beide; die alten Namen behalten
         Vorrang, damit ein Aufrufer, der sie schon setzt, nichts merkt. */
      bog_eur: Number.isFinite(Number(input.bog_eur)) ? Number(input.bog_eur)
        : (Number.isFinite(Number(input.bom_eur)) ? Number(input.bom_eur) : null),
      bog_grund: input.bog_grund || input.bom_grund || null,

      wert_stufe: input.wert_stufe ? Number(input.wert_stufe) : 1,
      /* WNHK-3 · Sachwertfelder aus dem Formular */
      nhk_typ: input.nhk_typ || null,
      /* irw-vollgeschosse · eigene Angabe der Vollgeschosse eines Hauses (schlaegt die Ableitung aus nhk_typ) */
      vollgeschosse: Number(input.vollgeschosse) >= 1 ? Number(input.vollgeschosse) : null,
      keller_dg: input.keller_dg || null,
      standardstufe: input.standardstufe ? Number(input.standardstufe) : null,
      /* v1055-WFELD-2 · Grundrissart und Modernisierungspunkte. Die
       * Standardstufe stand hier schon; diese beiden nicht. */
      grundriss: input.grundriss || null,
      /* v1057-WSON-6 */
      sonstige_jahr: input.sonstige_jahr ? Number(input.sonstige_jahr) : null,
      zusatz_ertrag_jahr: input.zusatz_ertrag_jahr ? Number(input.zusatz_ertrag_jahr) : null,   /* v2382 · ze */
      /* v3670 · Aufteilung von `ze` (lib/zusatz_einnahmen.js): Stellplatzanteil entscheidet ueber Anzahl × Miete */
      zusatz_aufgeteilt: input.zusatz_aufgeteilt === true,
      zusatz_stellplatz_jahr: input.zusatz_stellplatz_jahr != null ? Number(input.zusatz_stellplatz_jahr) : null,
      zusatz_kueche_jahr: input.zusatz_kueche_jahr != null ? Number(input.zusatz_kueche_jahr) : null,
      zusatz_sonst_jahr: input.zusatz_sonst_jahr != null ? Number(input.zusatz_sonst_jahr) : null,
      sonstige_dauer_jahre: input.sonstige_dauer_jahre ? Number(input.sonstige_dauer_jahre) : null,
      mod_punkte: input.mod_punkte != null && input.mod_punkte !== ''
        ? Number(input.mod_punkte) : null,
      /* v2241 · `mod_angaben` zaehlt der DealPilotObjectMapper seit v1973 —
         und hier fiel es weg (die ref-Liste ist ausdruecklich). Ohne es
         liest lib/rnd-einheitlich.js JEDE Null als „keine Angabe", auch
         die aus acht Antworten „Keine/Nie". Gemessen am 15.10.2026: im
         ganzen Dienst las nur rnd-einheitlich.js das Feld, gesetzt hat es
         auf dem Weg dorthin niemand. */
      /* v3660 · Rangfolge der Modernisierungspunkte (lib/rnd-einheitlich.js) */
      mod_punkte_herkunft: input.mod_punkte_herkunft ? String(input.mod_punkte_herkunft) : null,
      mod_zustand_quelle: input.mod_zustand_quelle ? String(input.mod_zustand_quelle) : null,
      mod_ableitung: input.mod_ableitung && typeof input.mod_ableitung === 'object' ? input.mod_ableitung : null,
      /* gewerke-praxis-1 (v6720) · Modernisierungsklasse je Gewerk fuer die Jahresregeln der Ableitung */
      mod_bauteile: (input.mod_bauteile && typeof input.mod_bauteile === 'object') ? input.mod_bauteile : null,
      mod_angaben: input.mod_angaben != null && input.mod_angaben !== ''
        && Number.isFinite(Number(input.mod_angaben)) ? Number(input.mod_angaben) : null,
      bgf: input.bgf ? Number(input.bgf) : null,
      regionalfaktor: input.regionalfaktor ? Number(input.regionalfaktor) : null,
      /* v3005 · W7 · Wertermittlungsstichtag des Berichts (JJJJ-MM-TT), sonst heute */
      wertermittlungsstichtag: input.wertermittlungsstichtag ? String(input.wertermittlungsstichtag) : null,
      sachwertfaktor: input.sachwertfaktor ? Number(input.sachwertfaktor) : null,
      bes_bauteile: input.bes_bauteile ? Number(input.bes_bauteile) : null,
      /* v1338: bOM nach Paragraf 8 Abs. 3 ImmoWertV. Die ref-Liste ist
         ausdruecklich - wer hier fehlt, existiert fuer den Bericht nicht
         (dieselbe Lehre wie v1055, v1062, v1067, v1074).
         `? :` auf Wahrheit waere hier falsch: ein Abzug ist negativ und
         0 ist eine Aussage. */
      bom_eur: Number.isFinite(Number(input.bom_eur)) ? Number(input.bom_eur) : null,
      bom_grund: input.bom_grund || null,
      /* v2241 · woher der bOM-Betrag stammt ('sanierungskosten' aus dem
         Objekt oder 'eigene_angabe'). ValuationService entscheidet daran,
         ob der Zustandsabschlag entfaellt (kein Doppelabzug). */
      bom_quelle: input.bom_quelle || (Number.isFinite(Number(input.bom_eur)) && input.bom_eur != null ? 'eigene_angabe' : null),
      bom_worst_eur: Number.isFinite(Number(input.bom_worst_eur)) ? Number(input.bom_worst_eur) : null,
      /* v2988 · was mit den Sanierungskosten geschieht (Regel, Ausfuehrungsdatum, Hinweis) */
      san_status: input.san_status && typeof input.san_status === 'object' ? input.san_status : null,
      rnd_verkuerzt: input.rnd_verkuerzt === true || input.rnd_verkuerzt === 'ja',

      /* v1071-WHIN-3 · Zusaetzliche Grundstuecksflaeche mit eigenem Ansatz. */
      hinterland_qm: input.hinterland_qm ? Number(input.hinterland_qm) : null,
      hinterland_eur_qm: input.hinterland_eur_qm ? Number(input.hinterland_eur_qm) : null,
      hinterland_rentierlich: input.hinterland_rentierlich === true
        || input.hinterland_rentierlich === 'ja',   /* v1072-WREN-5 */
      /* hinterland-1 · Art der Zusatzflaeche und Herkunft des Wertansatzes (Knopf „berechnen“) */
      hinterland_art: input.hinterland_art || null,
      hinterland_herkunft: input.hinterland_herkunft || null,
      /* v1072-WGAR-4 · Garage als eigene bauliche Anlage. */
      garagen_bgf_qm: input.garagen_bgf_qm ? Number(input.garagen_bgf_qm) : null,
      garagen_stufe: input.garagen_stufe ? Number(input.garagen_stufe) : null,
      garagen_baujahr: input.garagen_baujahr ? Number(input.garagen_baujahr) : null,   /* v3043 */
      aussenanlagen_pct: input.aussenanlagen_pct ? Number(input.aussenanlagen_pct) : null,
      aussenanlagen: input.aussenanlagen ? Number(input.aussenanlagen) : null,
      /* v1074-WAUS9-3 · Die ref-Liste ist ausdruecklich — wer hier fehlt,
       * kommt nicht an (Lehre aus v1071). */
      ausstattung: (input.ausstattung && typeof input.ausstattung === 'object') ? input.ausstattung : null,
      /* v6590 · Mehrfachauswahl je Gewerk ({ fussboeden: [3, 4] }), gerechnet in nhk2010.gewogenerKennwert */
      ausstattung_anteile: (input.ausstattung_anteile && typeof input.ausstattung_anteile === 'object') ? input.ausstattung_anteile : null,
      bauteile_hk: input.bauteile_hk ? Number(input.bauteile_hk) : null,
      bauteile_detail: (input.bauteile_detail && typeof input.bauteile_detail === 'object') ? input.bauteile_detail : null,
      bauteile_unplausibel: (input.bauteile_unplausibel && typeof input.bauteile_unplausibel === 'object') ? input.bauteile_unplausibel : null,   /* v2383 */
      /* WBW26-3 · aus den Objekt-Tabs Bewirtschaftung und Miete */
      instandhaltung_ruecklage_jahr: input.instandhaltung_ruecklage_jahr
        ?? input.inst ?? input.instandhaltung ?? null,
      leerstand_pct: input.leerstand_pct ?? input.leerstand ?? input.mietausfall ?? null,
    };

    /* === v1345 - AUS DEN AUSSTATTUNGSANGABEN EIN STANDARDSTUFEN-VORSCHLAG
       Sechs der Felder beschreiben Gewerke der Anlage 4 ImmoWertV:
       Aussenwaende (Waegung 23), Dach (15), Fenster (11), Sanitaer (9),
       Heizung (9), Fussboeden (5) = 72 von 100 Waegungsanteilen.

       DIE EIGENE ANGABE GEWINNT IMMER. Wer die Gewerke selbst einschaetzt,
       dessen Zahl steht; der Vorschlag fuellt nur, was leer ist. Ein
       Vorschlag, der eine Eingabe ueberschreibt, ist kein Vorschlag.

       Und er ergibt fuer sich KEINE Standardstufe: `standardstufeAusGewerken`
       verlangt volle 100 Waegungsanteile. Die restlichen drei Gewerke
       (Innenwaende, Decken/Treppen, sonstige Technik) bleiben eine
       sachverstaendige Einschaetzung. Aus 72 Anteilen hochzurechnen waere
       eine Behauptung. */
    try {
      /* gewerke-praxis-1 (v6720) · Baujahr und Bauteiljahr (Modernisierungsklasse je Gewerk):
         die Jahreszahlen der Anlage 4 meinen die Waermeschutzanforderungen ihrer Zeit
         (ImmoWertA IV.(III).5 a). */
      const _av = ausstAbleiten(ref, { baujahr: ref.build_year, stichjahr: new Date().getFullYear(),
        mod: ref.mod_bauteile || {} });
      if (_av.anzahl > 0) {
        const _zus = ausstMerge(ref.ausstattung || {}, _av.gewerke);
        ref.ausstattung = _zus.gewerke;
        ref.ausstattung_herkunft = {
          woher: _zus.woher,
          abgeleitet: _av.herkunft,
          hinweise: _av.hinweise,
          stufe: 'D',
          vermerk: 'Aus den Ausstattungsangaben abgeleitet, nicht aus Anlage 4 '
            + 'ImmoWertV zitiert. Eigene Einschaetzungen haben Vorrang.',
        };
        step('ausstattung: ' + _av.anzahl + ' Gewerk(e) aus den Angaben abgeleitet');
      }
    } catch (e) { step('ausstattung: Ableitung uebersprungen (' + e.message + ')'); }

    // 2) Property persistieren
    step('property: insert');
    const prop = (NUR_WERT || OHNE_ABLAGE) ? { id: null } : await q1(   /* v2430: kein Eintrag im Nur-Wert-Lauf · v3940: und ohne Ablage */
      `INSERT INTO mb.properties
        (external_ref,address_id,property_type,usage_type,living_area,rooms,build_year,floor,
         condition,energy_class,purchase_price,monthly_net_rent,vacancy,lat,lon,geom,data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
         ST_SetSRID(ST_MakePoint($15,$14),4326), $16)
       RETURNING id`,
      [input.external_ref || null, geo?.address_id || null, ref.property_type, ref.usage_type,
       ref.living_area, ref.rooms, ref.build_year, ref.floor, ref.condition, ref.energy_class,
       ref.purchase_price, ref.monthly_net_rent, ref.vacancy, lat, lon, JSON.stringify(input)]
    );
    const propertyId = prop.id;

    // 3-5b) ALLE Quellen-Calls PARALLEL (V-PERF, Option 2):
    //   Vorher liefen getBalance -> Kauf/Miete -> Mikro -> Insights -> AGS/Destatis -> BORIS
    //   seriell hintereinander (~8 Netz-Roundtrips). Jetzt eine Welle.
    //   Einzige Abhaengigkeit: insights braucht micro -> haengt an microP.
    //   Jeder Strang meldet sich per step(), sobald er fertig ist -> Live-Fortschritt.
    step('Marktdaten werden geladen …');

    /* v2197 · N62.18 Punkt 6 · Laufzeiten je externem Dienst. Alle Abrufe starten
       hier parallel; gemessen wird die Zeit vom Start bis zum Ergebnis. */
    const _lzStart = Date.now();
    const _lz = [];
    const _zeit = (name, p) => Promise.resolve(p).then(
      (v) => { _lz.push({ name, ms: Date.now() - _lzStart, ok: !!v && v.available !== false }); return v; },
      (e) => { _lz.push({ name, ms: Date.now() - _lzStart, ok: false }); throw e; });
    const balanceBeforeP = NUR_WERT ? Promise.resolve(null) : GeoMapConnector.getBalance().catch(() => null);   /* v2430 */

    const saleP = MarketAnalysisService.saleLevel(ref, OHNE_MARKT ? { nurCache: true } : {})
      .then((r) => { step(`Vergleichspreise: ${r.sample_size} Objekte`); return r; });
    /* v5330g3 · bis zu 10 Mietangebote mit Details mitholen (1 Cent je Angebot), nur fuer die Messung.
       Nicht in NUR_WERT (Zielbild/Potenzial): dort wird kein Kontostand gelesen, die Kosten stuenden in keinem
       Protokoll, und der Lauf wiederholt sich je Objekt. */
    const rentP = MarketAnalysisService.rentLevel(ref, { listings: NUR_WERT ? 0 : cfg.geomap.reportMietListings, nurCache: OHNE_MARKT })
      .then((r) => { step(`Vergleichsmieten: ${r.sample_size} Objekte`); return r; });

    /* v2430: die Mikrolage traegt nur die Verfahrenswahl, nicht den Ertragswert */
    const microP = NUR_WERT ? Promise.resolve({ score: null }) : MicroLocationService.analyze(lat, lon, 2000)
      .then((r) => { step(`Mikrolage: Score ${r.score}`); return r; });

    // insights haengt an micro (braucht den Mikrolage-Output):
    const insightsP = (FAST || NUR_WERT)   /* v2430 */
      ? Promise.resolve(null) // Schnell-Modus: keine GeoMap-Preishistorie-Abrufe
      : microP
      .then((m) => MarketInsightsService.derive(ref, m))
      .then((ins) => {
        if (ins) step('Markttrend wird analysiert …');
        return ins;
      })
      .catch((e) => { step('insights: fehler ' + e.message); return null; });

    // AGS einmal aufloesen (OpenPLZ) und an Makro UND Zensus teilen -> beide bleiben parallel.
    const agsP = AgsResolver.fromPostcode(geo?.components?.postcode).catch(() => null);

    // Makro-Kette (Destatis) als eigener paralleler Strang:
    // v784-fast-macro: im Schnell-Modus ueberspringen (Destatis haengt ~5,6s, liefert hier eh keine Daten).
    /* v2192 · Seit v2172 liegt die Makrolage in der eigenen Tabelle (mb.makro_werte,
       Millisekunden). Der Schnell-Modus (Quick-Check) liest sie deshalb mit - nur aus
       der Tabelle, nie live. Marcel 13.10.2026: die neuen Tabellen nutzen, wo wir
       direkten Zugriff haben. */
    const macroP = (async () => {
      const agsInfo = await agsP;
      /* v2517 · Gemeinde vor Kreis - nur eine EINDEUTIGE Gemeinde (wie beim Zensus, v2162) */
      const gemM = await AgsResolver.gemeindeEindeutig(geo?.components?.postcode, geo?.components?.city).catch(() => null);
      const macroRaw = await DestatisConnector.macro({ ags: agsInfo?.kreis_ags, city: geo?.components?.city, nurDb: FAST || NUR_WERT,
        gemeindeAgs: gemM && gemM.gemeinde_ags });   /* v2430 */
      step(`Makrolage: ${macroRaw.available ? 'ausgewertet' : 'keine Daten'}`);
      return { agsInfo, macroRaw };
    })().catch((e) => { step('macro: fehler ' + e.message); return { agsInfo: null, macroRaw: { available: false, reason: e.message } }; });

    // Zensus 2022 (Leerstand/Eigentuemerquote/Ø-Miete, gratis offline-CSV) als eigener Strang:
    /* ═══ v1321 · Marktkontext - eigener paralleler Strang ═══════════
       Acht KPI-Abrufe: vermietet gegen frei, drei Energieklassen-Gruppen,
       Angebotsrendite, Erbbaurechts-Anteil. Sie kosten NICHTS - gemessen
       am 11.09.2026, Guthaben vor und nach acht Abfragen unveraendert
       (257,115 -> 257,115). Nur Detail-Abrufe ziehen Geld.
       Faellt der Strang aus, fehlt der Kontext und sonst nichts. */
    const kontextP = (FAST || NUR_WERT)   /* v2430 */
      ? Promise.resolve(null)
      : MarktkontextService.derive(ref)
          .then((k) => { if (k) step('Marktkontext ausgewertet'); return k; })
          .catch((e) => { step('marktkontext: fehler ' + e.message); return null; });

    const zensusP = (async () => {
      const agsInfo = await agsP;
      /* v2162 · Datenbank (Kreis + Gemeinde, nach Baujahr und Flaeche).
         Die Gemeinde nur, wenn sie EINDEUTIG ist - sonst bleibt es beim
         Kreiswert, und der heisst so. */
      const gem = await AgsResolver.gemeindeEindeutig(geo?.components?.postcode, geo?.components?.city).catch(() => null);
      const z = await ZensusConnector.lookupDb({
        kreisAgs: agsInfo?.kreis_ags, gemeindeAgs: gem?.gemeinde_ags,
        baujahr: ref.build_year,
        /* v2162c: die Zensus-Groessenklassen gelten JE WOHNUNG. Bei mehreren
           Einheiten zaehlt die mittlere Wohnungsgroesse, nicht das Haus. */
        wohnflaeche: (ref.living_area && ref.units > 1) ? ref.living_area / ref.units : ref.living_area });
      step(`Strukturdaten: ${z.available ? 'ausgewertet' + (z.gemeinde ? ' (Gemeinde ' + z.gemeinde.name + ')' : ' (Kreis)') : 'keine Daten'}`);
      return z;
    })().catch((e) => { step('zensus: fehler ' + e.message); return { available: false, source: 'zensus2022', reason: e.message }; });

    /* ═══ v1392 · DERSELBE WEG WIE IM TAB OBJEKT ═════════════════════════
     *
     * Marcels Frage: „hast du die verknuepft mit der abfrage des
     * bodenrichtwertes im tab objekt und im marktbericht und auch beim
     * sprechlauf? falls wir dort noch einen alten weg haben sollten wir
     * den dann rausnehmen."
     *
     * GEMESSEN: Es gab zwei Aufrufer, und nur einer war auf dem neuen
     * Stand. Der Tab Objekt gibt seit v1388 das Bundesland mit; HIER stand
     * der Aufruf ohne — der Kommentar sagte es sogar noch selbst:
     * „BORIS-NRW, echt; nur NRW". Damit lief der Marktbericht (und der
     * Sprechlauf, der ueber /reports/from-dealpilot geht) weiter in die
     * Rechteck-Falle aus v1388: fuer Rinteln kam kein Bodenrichtwert,
     * obwohl der Tab Objekt daneben 80 EUR/m2 zeigte.
     *
     * Das Land kommt hier aus dem AMTLICHEN GEMEINDESCHLUESSEL, nicht aus
     * der Postleitzahl — die ersten zwei Ziffern sind das Bundesland, und
     * das ist eindeutig. Der AGS-Strang laeuft ohnehin (agsP, Z. 295);
     * hier wird nur auf ihn gewartet. */
    const borisP = (async () => {
      let land = null;
      try { land = (await agsP)?.land_code || null; } catch (e) { land = null; }
      let lv = await BorisConnector.landValue({ lat, lon, land, manualBrw: ref.land_value_manual });
      /* v5810 · Testreihe A 03.12.2026, Kölner Landstraße 318 Düsseldorf (MFH): der geokodierte Punkt lag im
         Begleitgrün der Straße, BORIS-NRW lieferte nur die Zone brw_landwirtschaft (Nutzung GR, 10 €/m²), und der
         Bericht rechnete das Mehrfamilienhaus mit einem Bodenwert von 6.400 €. Ein Richtwert für Land-, Forst- oder
         Grünflächen ist für ein bebautes Wohn- oder Geschäftsgrundstück kein Wert, sondern ein Fehltreffer: kein
         Wert, mit Hinweis, und der Nutzer trägt den Bodenrichtwert selbst ein (land_value_manual). */
      if (lv && lv.available && lv.source !== 'dealpilot-eingabe'
          && !/^(grundstueck|land|acker|wald|forst)/i.test(String(ref.property_type || ''))
          && (/landwirtschaft|forstwirtschaft/i.test(String(lv.used_layer || ''))
              || /^(LW|A|GR|F|FW|EGA)$/i.test(String(lv.nutzung || '').trim()))) {
        step('Bodenrichtwert verworfen: Zone ' + (lv.used_layer || '') + ' Nutzung ' + (lv.nutzung || '') + ' passt nicht zu ' + (ref.property_type || 'Objekt'));
        lv = Object.assign({}, lv, { available: false, value_sqm: null, reason: 'zone_passt_nicht', verworfen_wert: lv.value_sqm,
          note: 'Die Adresse liegt laut Bodenrichtwertkarte in einer Zone für land- oder forstwirtschaftliche Flächen oder Grünflächen ('
            + (lv.value_sqm != null ? lv.value_sqm + ' €/m²' : 'ohne Wert') + '). Für ein bebautes Grundstück ist das kein passender Wert. Bitte den Bodenrichtwert der Bauzone selbst eintragen oder die Hausnummer prüfen.' });
      }
      step(`Bodenrichtwert: ${lv && lv.available ? lv.value_sqm + ' EUR/m²' : 'keine Daten'}`
           + (land ? ` (${land})` : ''));
      return lv;
    })().catch((e) => { step('boris: fehler ' + e.message); return null; });

    /* v2284 · BODENRICHTWERTZONE NI/HB PARALLEL ABRUFEN. BORIS-D liefert dort
     * die Flaeche des Richtwertgrundstuecks leer (gemessen 16.10.2026: Leer,
     * Bremen), und die Umrechnungstabelle haengt an der ZONE. Der Abruf laeuft
     * neben borisP her, damit er keine Zeit addiert; eine Frist (4 s) auf dem
     * Ganzen, und ein Fehler liefert null - nie einen gekippten Bericht. */
    const niZoneP = (async () => {
      let land = null;
      try { land = (await agsP)?.land_code || null; } catch (e) { land = null; }
      if (!niZoneZustaendig(land)) return null;
      return await niZonenHolen({ lat, lon, land, jahr: 2026, fristMs: 4000 });
    })().catch(() => null);

    const [balanceBefore, sale, rent, micro, insights, macroBundle, zensus, landValue, marktkontext] =
      await Promise.all([balanceBeforeP, _zeit('sale', saleP), _zeit('rent', rentP), _zeit('micro', microP),
        _zeit('insights', insightsP), _zeit('macro', macroP.then((m) => m && m.macroRaw)).then(() => macroP), _zeit('zensus', zensusP),
        _zeit('boris', borisP), _zeit('kontext', kontextP)]);

    const macroRaw = macroBundle.macroRaw;
    const macro = ScoringService.macroScore(macroRaw.metrics || null);
    const _makroKz = makroKennzahlen(macroRaw, macro, macroBundle.agsInfo);   /* v2510 */

    // Bewertungen aus ECHTEN Quellen zusammenfuehren (keine Nutzereingabe).
    let assessment = (insights && insights.assessment) ? { ...insights.assessment } : null;
    /* v2518 · EINE Skala (lib/lage_stufen.js), je Einstufung Wert, Stufe, Ton und Schwelle */
    const assessmentStufen = Object.assign({}, (insights && insights.stufen) || {});
    const _lageStufe = (feld, skala, wert, einheit, basis) => {
      const e = einstufen(skala, wert);
      if (!e) return;
      assessment = assessment || {};
      assessment[feld] = e.wort;
      assessmentStufen[feld] = { ...e, wert, einheit, basis, schwelle: schwelleText(skala) };
    };
    /* v2158 · Die Makrolage-Wertung braucht mindestens ZWEI gemessene
       Kennzahlen. Bis v2157 entstand sie aus einem Score, der fehlende
       Kennzahlen mit Platzhaltern auffuellte (Bericht 176: 5 von 6) — und
       stand dann als gemessene Lage neben der Angabe des Investors. Aus
       dem Bevoelkerungstrend allein wird keine Makrolage. */
    if (macroRaw.available && macro && macro.estimated === false && macro.score != null
        && (macro.gemessen ?? 0) >= 2) {
      _lageStufe('makrolage', 'makrolage', macro.score, 'Score', 'Makro-Score aus ' + macro.gemessen + ' Kennzahlen der Regionaldatenbank');
    }
    /* v2518 · Bevoelkerung: der gemessene Trend (bis hier nie gesetzt) */
    if (macroRaw.available && macroRaw.metrics && Number.isFinite(macroRaw.metrics.bevoelkerung_trend)) {
      const _eb = (macroRaw.ebenen && macroRaw.ebenen.bevoelkerung) || 'Kreis';
      _lageStufe('bevoelkerung', 'bevoelkerung', Math.round(macroRaw.metrics.bevoelkerung_trend * 100) / 100, '% p. a.',
        'Bevölkerungsentwicklung je Jahr, Regionaldatenbank, Ebene ' + _eb);
    }
    /* v2518 · Marcel 20.10.2026: der marktaktive Zensus-Leerstand gehoert
       zum MIETAUSFALLRISIKO, nicht zur Nachfrage (Nachfrage = Vermarktungs-
       dauer). Bis hier stand er als leerstand_zensus auf eigener Skala. */
    const _ls = zensusLeerstand(zensus);
    if (_ls) _lageStufe('mietausfallrisiko', 'mietausfall', _ls.wert, '% Leerstand',
      ZENSUS_LEERSTAND_TEXT + ', ' + _ls.ebene + (_ls.name ? ' ' + _ls.name : ''));

    /* v1047-WAGS-1 · Ohne Schluessel laeuft die ganze Kaskade ins Leere.
     * ref.ags ist leer — das Formular kennt kein solches Feld. Der
     * Schluessel liegt aber zweimal vor:
     *   BORIS  properties_raw.Gemeindekennzeichen  (8-stellig, exakt)
     *   PLZ    AgsResolver.fromPostcode()          (5-stellig, Kreis)
     * Beide wurden bisher fuer anderes benutzt. Reihenfolge: genauer zuerst. */
    let _agsWert = String(ref.ags || '').replace(/\D/g, '');
    if (!_agsWert) {
      const _bp0 = (landValue && landValue.properties_raw) || {};
      _agsWert = String(_bp0.Gemeindekennzeichen || _bp0.gemeindekennzeichen
        || _bp0['Gemeindeschlüssel'] || _bp0.Gemeindeschluessel || '').replace(/\D/g, '');
    }
    if (!_agsWert) {
      try {
        const _ai = await agsP;
        _agsWert = String((_ai && (_ai.gemeinde_ags || _ai.kreis_ags)) || '').replace(/\D/g, '');
      } catch (e) { /* ohne Schluessel bleibt es beim Auffangwert */ }
    }
    /* v2365 · Die AGS gehoert VOR die Bewertung: ValuationService.compute() fragt
       das Register nach dem Umrechnungskoeffizienten mit ref.ags - die stand bisher
       erst ~70 Zeilen spaeter. Gemessen am 17.10.2026 (Bericht 217, Westerfeldstr.):
       Bodenwert im Quercheck 0,4439 (Tabelle des Ausschusses), in der
       Marktpreisindikation 0,8097 (Formel) - im selben Bericht. */
    ref.ags = ref.ags || _agsWert || null;
    /* v5090 · zusammengefasste Angebotsmiete dieses Abrufs mitnehmen (kein Zusatzabruf, keine Rohdaten) */
    protokolliereMiete(rent, ref).catch(() => {});
    /* v5330g3 · Die Mietangebote dienen NUR der zusammengefassten Messung (protokolliere baut die Zeilen vor dem
       ersten await). Danach raus aus dem Bericht: keine Einzelangebote, PLZ oder Koordinaten im gespeicherten
       Bericht, und der Bericht sieht aus wie vorher. Die Anzahl bleibt fuer die Kostenzuordnung stehen. */
    if (rent && Array.isArray(rent.comparables) && rent.comparables.length) {
      rent.geomap_listings_messung = rent.comparables.length;
      rent.comparables = [];
    }
    /* v5310g1 · ebenso der Angebotskaufpreis je m² dieses Abrufs (Marcel 30.11.2026), gleiche Regeln, entdoppelt */
    protokolliereKauf(sale, ref).catch(() => {});

    // 6) Bewertung (inkl. Grundstuecks-Mehrflaechenkorrektur ueber BORIS-BRW)
    const valuation = ValuationService.compute(ref, sale, rent, landValue);
    /* v3021 · oertliche Messung des Angebotsabschlags protokollieren (ohne Personenbezug),
       Grundlage des jaehrlichen DealPilot-Marktdurchschnitts. Nie im Weg des Berichts. */
    try { protokolliereAbschlag(valuation && valuation.market_value && valuation.market_value.angebot_abschlag).catch(() => {}); } catch (e) { /* egal */ }

    /* WPARAM-1 · Wertermittlungsparameter nach der Abdeckungs-Kaskade
     * (A amtlich kreisscharf ... D gesetzlicher Auffangwert, E Nutzereingabe).
     * Faellt der Lesezugriff aus, rechnet der Quercheck mit seinen Pauschalen
     * weiter — der Bericht darf an einem fehlenden Parameter nicht scheitern. */
    let _wertParams = null;

    /* v1102-WORT - DER ORTSNAME IST EIN WERTMERKMAL, kein Beiwerk.
       Barnim druckt VIER Sachwertfaktor-Funktionen ab, eine je Region,
       und die Regionen sind ueber Gemeinden und Ortsteile definiert
       (1,25 gegen 0,96 - der Unterschied ist groesser als jede
       Alterskorrektur). Der Name lag zweimal vor, in BORIS und in der
       Geokodierung, wurde aber nur fuer die amtliche Miete benutzt.
       Ab hier haengt er am ref und steht damit JEDEM Baustein offen. */
    try {
      const _bpO = (landValue && landValue.properties_raw) || {};
      ref.gemeinde = ref.gemeinde || _bpO.Gemeinde || _bpO.GENA
        || (geo && geo.components && (geo.components.city || geo.components.town)) || null;
      ref.ortsteil = ref.ortsteil
        || (geo && geo.components && geo.components.district) || null;
    } catch (e) { /* ohne Ortsnamen laeuft alles weiter wie bisher */ }
    /* ═══ v1624 · DIE GEMARKUNG IST DER SCHLUESSEL ZUR LAGEKLASSE ═══════
       Viele Ausschuesse staffeln den Sachwertfaktor nach Lageklassen, und
       die Spanne ist erheblich - an Goslar reicht dieselbe Stellung je
       nach Lage von 1,36 bis 1,00.

       Bis zum 26.09.2026 galt: „welcher Bereich gilt, ist eine Frage des
       Ortsteils, und die Anschrift eines Objekts sagt uns das nicht" -
       deshalb stehen Rostock und die Region Hannover bis heute ohne Wert
       (quellen_links.js, `warum_kein_wert`).

       DAS STIMMT NICHT. Die BORIS-Antwort traegt 41 Felder, darunter
       `Gemarkungsnummer` und `Gemarkungsname`. Gemessen an Goslar:
       036271 / "Goslar". Die Dashboards der Ausschuesse nennen dieselbe
       Gemarkung vierstellig (6271) - die letzten vier Stellen sind der
       Schluessel. Er lag die ganze Zeit in derselben Antwort, aus der wir
       den Bodenrichtwert holen. */
    try {
      const _bpG = (landValue && landValue.properties_raw) || {};
      /* gemarkung-1 · 07.12.2026: BORIS-D liefert in NRW teils " " (Leerzeichen) - das ist keine Gemarkung */
      ref.gemarkung = ref.gemarkung || String(_bpG.Gemarkungsname || _bpG.gemarkungsname || '').trim() || null;
      ref.gemarkungsnr = ref.gemarkungsnr
        || String(_bpG.Gemarkungsnummer || _bpG.gemarkungsnummer || '').trim() || null;
      if (ref.gemarkung && !ref.gemarkung_quelle) ref.gemarkung_quelle = 'aus der Bodenrichtwertabfrage (BORIS)';
    } catch (e) { /* ohne Gemarkung bleibt die Lage unbestimmt - das ist ein
                     ehrliches Ergebnis, kein Fehler */ }
    step('ort: ' + (ref.gemeinde || 'KEINER')
      + (ref.ortsteil ? ' / ' + ref.ortsteil : '')
      + (ref.gemarkung ? ' · Gemarkung ' + ref.gemarkung
         + (ref.gemarkungsnr ? ' (' + ref.gemarkungsnr + ')' : '') : ''));
    step('wertparameter: ags=' + (_agsWert || 'KEINER'));

    /* v1075-WAGS-1 · ref.ags war NIE gesetzt (kein Formularfeld, keine
     * Zuweisung) — alle 'ags: ref.ags'-Stellen dahinter (Hinterland, UK,
     * IRW, Vergleichsfaktoren, Sachwertfaktor im CrossCheck) liefen mit
     * null. Der aufgeloeste Schluessel wird jetzt zurueckgeschrieben; die
     * Aufloesung selbst (BORIS vor PLZ) bleibt unveraendert. */
    ref.ags = ref.ags || _agsWert || null;

    /* v1053-WIRW-2 · Immobilienrichtwert. Anders als der Vergleichswert
     * aus Inseraten stammt er aus beurkundeten Kaufpreisen — Paragraf 20
     * ImmoWertV. Beim Wohnungseigentum einschliesslich Miteigentumsanteil.
     * Faellt der Abruf aus, laeuft der Bericht unveraendert weiter: eine
     * zusaetzliche Quelle darf nie das Ganze kippen. */
    /* v1059-WMIET-2 · Die Miete, auf der der Ausschuss seinen Zinssatz
     * abgeleitet hat. Sie wird IMMER gerechnet, auch wenn sie nicht fuehrt —
     * der Vergleich mit der Portalmiete ist selbst eine Aussage. */
    let _amtMiete = null;
    let _amtMieteEin = null;   /* v2988 */
    try {
      const _bp3 = (landValue && landValue.properties_raw) || {};
      const _gem = _bp3.Gemeinde || _bp3.GENA
        || (address && (address.city || address.town)) || null;
      if (_gem && ref.build_year && ref.living_area) {
        /* v2988 · dieselbe Zuordnung, jetzt an einer Stelle (lib/mietmodell_nrw.js) */
        const _kl = ref.mod_punkte != null ? klasseAusPunkten(ref.mod_punkte) : null;
        /* v2991 · DIE SKALA WAR VERKEHRT HERUM. Amtlich (Gutachterausschuss Kreis Minden-Lübbecke,
           „Örtliche Fachinformationen zur Ableitung und Verwendung der Bodenrichtwerte" 2025 und 2026,
           S. 1; boris.nrw.de/borisfachdaten/lgd/brw/2026/LGDBR_0_0531700_2026.pdf):
             „Lagebeurteilung — 1 – gute Wohnlage · 2 – mittlere Wohnlage · 3 – einfache Wohnlage ·
              0 – keine Lagebeurteilung"
           GMB 2026 S. 79: Tabellenwerte gelten fuer GUTE Wohnlage, Faktor aus diesem Merkmal ableitbar.
           Hier stand 3 = gut, 2 = mittel, sonst einfach - Code 1 (die teuersten Zonen, Median BRW 130 €/m²)
           bekam 0,8 statt 1,0, Code 3 (Median 42,50 €/m²) 1,0 statt 0,8. Ein leeres Feld kommt als ' '
           an und wurde ueber Number(' ') = 0 ebenfalls „einfach". Gemeldet von Marcel an der Parkstr. 9.
           0 und leer: keine Beurteilung -> der bisherige Rueckfall 'mittel'. „sehr gut" hat keinen Code. */
        const _lurtRoh = _bp3.Lagebeurteilung == null ? '' : String(_bp3.Lagebeurteilung).trim();
        const _lurt = _lurtRoh === '' ? null : Number(_lurtRoh);
        const _lage = _lurt === 1 ? 'gut' : _lurt === 2 ? 'mittel' : _lurt === 3 ? 'einfach' : 'mittel';
        /* v2851 · MFH: die Mietpreisuebersicht staffelt nach WOHNUNGSgroesse.
           Hier stand die Wohnflaeche des ganzen Hauses - Parkstr. 9 (427 m², 5 WE)
           fiel „ueber die Tabelle" in die oberste Groessenklasse, die amtliche Miete
           wurde zum Anker des Bandes (3,87 €/m², Ist 7,48) und der Ertragswert
           kapitalisierte 19.829 statt 32.384 €/Jahr (gemessen 22.10.2026, POST
           /potenzial). Dasselbe Muster wie v2556b im Mietvergleich: Mittel aus der
           Einheitenliste, sonst Wohnflaeche / Einheiten. */
        let _wflAmt = ref.living_area;
        /* D5 · F3 · 30.11.2026 · auch ZFH, DHH und EFH mit Einheiten staffeln nach WOHNUNGSgroesse, dieselbe Regel
           wie die Naeherung (wohnungszahl): ZFH ohne Angabe 2, RH/ETW nie geteilt. Vorher nur MFH: ein ZFH 195 m²
           fiel in Huellhorst in die oberste Klasse (4,10 statt 4,73 €/m²). */
        const _d5Art = ref.property_subtype || ref.property_type;
        const _d5N = /^mfh$|mehrfamilien/i.test(String(ref.property_type || '')) ? (Number(ref.units) || 1) : _d5Wohnungszahl(_d5Art, ref.units);
        /* D6 · F-F · ein MFH mit Einheitenliste, aber units leer/1, staffelt weiter ueber das Mittel der Liste (wie vor D5) */
        const _eh = Array.isArray(ref.einheiten_miete) ? ref.einheiten_miete.map((e) => Number(e && e.wfl)).filter((x) => x > 0) : [];
        if ((_eh.length || _d5N > 1) && !(ref.gewerbe && Number(ref.gewerbe.wfl_gewerbe) > 0)) {
          if (_eh.length) _wflAmt = _eh.reduce((a, x) => a + x, 0) / _eh.length;
          else _wflAmt = Number(ref.living_area) / _d5N;
        }
        _amtMieteEin = {
          ags: ref.ags || null,   /* v1071-WZUS-5 */
          gemeinde: _gem, baujahr: ref.build_year, wohnflaeche_qm: _wflAmt,
          modernisierung_klasse: _kl,
          kernsaniert: /kernsaniert/i.test(String(ref.modernization || ''))
            && Number(ref.mod_punkte || 0) >= 18,
          sanierungsjahr: ref.modernization_year || null,
          wohnlage: _lage, stichtag_jahr: stichtagJahr(ref),   /* v3010 */
        };
        /* v2988 · die Eingabe bleibt fuer den Potenzial-Lauf stehen: das Zielbild fragt
           dieselbe Tabelle mit der Modernisierungsklasse NACH den Massnahmen */
        _amtMiete = amtlicheMiete(_amtMieteEin);
        step('amtliche miete: ' + (_amtMiete.verfuegbar
          ? _amtMiete.miete_qm + ' EUR/m2 (fiktives Bj ' + _amtMiete.fiktives_baujahr + ')'
          : 'keine (' + _amtMiete.grund + ')'));
      }
    } catch (e) { _amtMiete = null; }

    /* v1060-WVF-2 · Der Vergleichsfaktor des Ausschusses. Anders als der
     * Immobilienrichtwert liegt er fuer Minden-Luebbecke vor — als Tabelle
     * im Marktbericht statt als Geodatensatz. Dieselbe Rechtsgrundlage:
     * Paragraf 20 ImmoWertV, abgeleitet aus der Kaufpreissammlung. */
    let _amtVf = null;
    try {
      const _bp4 = (landValue && landValue.properties_raw) || {};
      const _gem4 = _bp4.Gemeinde || _bp4.GENA
        || (address && (address.city || address.town)) || null;
      if (_gem4 && ref.build_year && ref.living_area) {
        _amtVf = amtlicherVf({
          /* v1071-WZUS-6 · Ohne diesen Parameter blieb die Pruefung im Modul
           * wirkungslos — der Weg von A nach B, den node --check nie findet. */
          ags: ref.ags || null,
          objektart: ref.property_subtype || ref.property_type, gemeinde: _gem4,   /* D3 · Hausart (dhh/rh) statt nur „haus“ */
          baujahr: ref.build_year, wohnflaeche_qm: ref.living_area,
          wohneinheiten: ref.units, grundstuecksflaeche_qm: ref.plot_area,
          erstverkauf: /erstbezug|neubau|erstverkauf/i.test(String(ref.baustatus || '')),
        });
        step('vergleichsfaktor: ' + (_amtVf.verfuegbar
          ? _amtVf.faktor_qm + ' EUR/m2 -> ' + _amtVf.wert_eur + ' EUR'
            + (_amtVf.fuehrend ? ' (fuehrend)' : ' (nur Orientierung)')
          : 'keiner (' + _amtVf.grund + ')'));
      }
    } catch (e) { _amtVf = null; }

    let _irw = null;
    try {
      /* lat/lon stehen ab Z. 62 bereit; BorisConnector nutzt sie genauso. */
      const _la = Number(lat), _lo = Number(lon);
      /* v2660 · Immobilienrichtwerte gibt es offen nur in NRW (BORIS-NRW). Ausserhalb
         (AGS nicht 05…) wird der fremde Dienst nicht gefragt; ohne AGS wie bisher. */
      const _agsIrw = String(ref.ags || '');
      const _inNw = !_agsIrw || /^05/.test(_agsIrw);
      if (_inNw && Number.isFinite(_la) && Number.isFinite(_lo)) {
        /* v2660 · die genaue Hausart waehlt die Ebene: „haus" + DHH ging bisher auf die
           EFH-Ebene 18, nicht auf 15 (Doppel-/Reihenhaeuser). */
        const _oaIrw = ref.property_subtype || ref.property_type;
        _irw = await IrwConnector.hole({ lat: _la, lon: _lo,
          objektart: _oaIrw, anzahlWe: ref.units });
        /* v2620/v2660 · Kreis Herford fuehrt Doppel- und Reihenhaeuser im EFH-Teilmarkt
           (Anbauweise-Tabelle im EFH-Dokument). Kein Treffer auf Ebene 15 -> noch einmal
           auf Ebene 18; der Kern rechnet dann nur, wenn DIESE Umrechnung die Anbauweise
           fuehrt (ersatz_teilmarkt). */
        if (_irw && !_irw.verfuegbar && _irw.grund === 'kein_treffer'
            && ebeneFuer(_oaIrw, ref.units) === IRW_EBENEN.reihen_doppelhaeuser) {
          const _irw18 = await IrwConnector.hole({ lat: _la, lon: _lo, objektart: _oaIrw,
            anzahlWe: ref.units, ebene: IRW_EBENEN.ein_zweifamilienhaeuser });
          if (_irw18 && _irw18.verfuegbar) { _irw = _irw18; _irw.ebene_ersatz = true; }
        }
        if (_irw && _irw.verfuegbar) {
          _irw.abweichung = IrwConnector.abweichung(_irw, ref);
          step('irw: ' + _irw.wert_qm + ' EUR/m2, Stichtag ' + (_irw.stichtag || '?'));
        } else {
          step('irw: kein Wert (' + ((_irw && _irw.grund) || 'unbekannt') + ')');
        }
      }
    } catch (e) { _irw = null; }

    /* v1049-WFLA-1 · BORIS liefert die Grundstuecksgroesse des
     * Bodenrichtwertgrundstuecks mit — die marktuebliche Groesse der Zone.
     * Huellhorst: 700 m2 gegen 950 m2 tatsaechlich. Nach Paragraf 41
     * ImmoWertV kommt fuer eine erhebliche Ueberschreitung eine getrennte
     * Bewertung in Betracht. Wir setzen weiter die volle Flaeche an — aber
     * der Bericht sagt es, statt es zu verschweigen. */
    let _flaeche = null;
    /* v2284 · Zone am Punkt waehlen: Bauland mit GENAU dem Richtwert, der
     * gerechnet wird - sonst gehoeren Flaeche und Tabelle zu einer anderen Zone. */
    let _niZone = null;
    try {
      const _nz = await niZoneP;
      if (_nz && _nz.verfuegbar) {
        const _w = niZoneWaehlen(_nz.zonen, (landValue && landValue.available) ? landValue.value_sqm : null);
        _niZone = _w.zone ? { ..._w.zone, url: _nz.url, land: _nz.land } : null;
        step('ni-zone: ' + _nz.ms + ' ms, ' + _nz.zonen.length + ' Zonen am Punkt, '
          + (_niZone ? 'gewaehlt BRW ' + _niZone.brw_eur_qm + ' f' + (_niZone.flaeche_qm || '-')
            + ' Tabellen ' + (_niZone.tabellen_ids.join('/') || '-') : 'keine Wahl (' + _w.grund + ')'));
      } else if (_nz) step('ni-zone: ' + _nz.grund);
    } catch (e) { _niZone = null; }
    /* gemarkung-1 · 07.12.2026 · Rueckfall Niedersachsen/Bremen: die Gemarkung der Bodenrichtwertzone aus
       BORIS-NI (boris:gemarkung, Nummer + Name), wenn BORIS-D sie nicht geliefert hat. */
    try {
      if (!ref.gemarkung && _niZone && _niZone.gemarkung) {
        ref.gemarkung = _niZone.gemarkung;
        ref.gemarkungsnr = ref.gemarkungsnr || _niZone.gemarkungsnr || null;
        ref.gemarkung_quelle = (_niZone.land === 'HB' ? 'BORIS-HB' : 'BORIS-NI') + ', Bodenrichtwertzone ' + (_niZone.bodenrichtwert_nummer || _niZone.zone_id);
        step('gemarkung aus ' + ref.gemarkung_quelle + ': ' + ref.gemarkung + (ref.gemarkungsnr ? ' (' + ref.gemarkungsnr + ')' : ''));
      }
    } catch (e) { /* ohne Gemarkung bleibt es beim Weg zum Ausschuss */ }
    try {
      const _bp2 = (landValue && landValue.properties_raw) || {};
      let _refQm = parseFloat(String(_bp2['Fläche'] || _bp2.Flaeche || '').replace(',', '.'));
      let _refQuelle = null;
      if (!(_refQm > 0) && _niZone && _niZone.flaeche_qm > 0) {   /* v2284 */
        _refQm = _niZone.flaeche_qm;
        _refQuelle = (_niZone.land === 'HB' ? 'BORIS-HB' : 'BORIS-NI') + ', Bodenrichtwertzone ' + (_niZone.bodenrichtwert_nummer || _niZone.zone_id);
      }
      const _istQm = parseFloat(ref.plot_area);
      if (_refQm > 0 && _istQm > 0) {
        const _ueber = Math.round((_istQm / _refQm - 1) * 100);
        _flaeche = {
          richtwertgrundstueck_qm: _refQm, objekt_qm: _istQm, ueberschreitung_pct: _ueber,
          erheblich: _ueber >= 30,
          bezugsgroesse_quelle: _refQuelle,   /* v2284: null = aus dem BORIS-Datensatz */
          boris_tabellen: _niZone ? _niZone.tabellen_ids : null,
          geschosszahl: _bp2.Geschosszahl || null,
          lagebeurteilung: _bp2.Lagebeurteilung || null,
          umrechnungsvorschrift_url: _bp2['Link zur Umrechnungsvorschrift'] || null,
          hinweis: _ueber >= 30
            ? 'Das Grundstück ist mit ' + _istQm + ' m² um ' + _ueber + ' % größer als das '
              + 'Bodenrichtwertgrundstück dieser Zone (' + _refQm + ' m²). Der Bodenwert setzt '
              + 'die gesamte Fläche zum vollen Bodenrichtwert an. Nach § 41 ImmoWertV kommt '
              + 'für die Mehrfläche eine getrennte Bewertung in Betracht — hier nicht vorgenommen.'
            : null,
        };
        step('flaeche: ' + _istQm + ' m2 gegen ' + _refQm + ' m2 Richtwertgrundstueck ('
          + (_ueber >= 0 ? '+' : '') + _ueber + ' %)');
      }
    } catch (e) { /* eine Nebenangabe darf den Bericht nie kippen */ }

    /* ── v1816 · DIE ANGABEN, DIE DER AUSSCHUSS ZUM STAFFELN BRAUCHT ─────
     *
     * Die amtlichen Liegenschaftszinssätze liegen objektscharf: Dresden
     * führt `efh_frei_rnd36_55`, Leipzig `etw_altbau_rnd20_34`, Mainz je
     * Stadtteil. Ohne Haustyp, Baujahr und Restnutzungsdauer lässt sich
     * der richtige Satz nicht zuordnen — und bis v1815 wurde gar keiner
     * zugeordnet: der Bericht rechnete außerhalb von NRW mit § 256 BewG,
     * obwohl 1.205 amtliche Sätze im Register lagen.
     *
     * DIE RESTNUTZUNGSDAUER KOMMT AUS DEM GEMEINSAMEN MODUL. Sie wird
     * weiter unten für Sachwert und Erbbaurecht noch einmal gebraucht —
     * und zwar dieselbe. Eine zweite Ableitung hier wäre genau der
     * Fehler, den `lib/rnd-einheitlich.js` verhindert.
     *
     * Die GND ist hier noch nicht bekannt (sie steht im Modell des
     * Ausschusses, den wir erst suchen). Deshalb Anlage 1 mit 80 — wie es
     * `CrossCheckService` im ersten Lauf auch tut. */
    const _rndVorab = rndEinheitlich(ref, 80);
    step('rnd-vorab: ' + (_rndVorab.rnd != null ? _rndVorab.rnd + ' Jahre (' + _rndVorab.quelle + ')' : 'keine'));

    /* ══ v1977 · DER AMTLICHE VERGLEICHSFAKTOR AUS DEM REGISTER ═════════

       Seit v1971 fuehrt das Vergleichswertverfahren nur mit
       KAUFPREISBASIERTER Grundlage. Dafuer gab es bis heute genau EINE
       Quelle: die fest einkodierte Tabelle des Kreises Minden-Luebbecke
       (`vergleichsfaktoren_nrw.js`, oben als `_amtVf`). Ueberall sonst
       wies der Bericht kein fuehrendes Verfahren aus.

       Seit v1976 liegen die ERSTEN Registersaetze: Barnim (BB) mit zwei
       Werten, Berlin mit drei, dazu Sperren fuer das Saarland. Der
       Leseweg war schon gebaut und ungenutzt — `GAA.vergleichsfaktor()`
       gibt es laengst und lieferte immer `kein_ausschuss_hinterlegt`.

       WARUM HIER UND NICHT BEI `_amtVf` (Zeile ~515): die
       Registersaetze brauchen die RESTNUTZUNGSDAUER als
       Anpassungsfaktor, und die entsteht erst zwei Zeilen darueber.
       Dort oben waere sie noch nicht bekannt.

       > ⚠ `verwendung` IST DIE SPERRE, NICHT DIE VERFUEGBARKEIT.
       >
       > Die BERLINER Faktoren sind amtlich — aber amtlich fuer die
       > STEUERLICHE Bedarfsbewertung. Die Blaetter sagen woertlich: „Die
       > Vergleichsfaktoren ersetzen nicht eine gutachterliche Ermittlung
       > des Verkehrswertes im Sinne des § 194 BauGB", und jeder
       > Baum-Endknoten tragt „ausschliesslich fuer die steuerliche
       > Bewertung". Sie tragen deshalb `verwendung: "intern"`.
       >
       > Wer sie als Verkehrswert-Grundlage nimmt, baut ein fuehrendes
       > Verfahren auf eine Zahl, die genau das ausschliesst. Deshalb
       > wird `verwendung` GEPRUEFT und nicht gehofft — und deshalb
       > steht der Grund im Protokoll, wenn ein Satz zurueckgehalten
       > wird.

       Die Feldnamen der Achsen sind AUSGELESEN, nicht geraten: `brw`,
       `wohnflaeche`, `rnd`, `flaeche`. Zweimal habe ich sie am
       08.10.2026 falsch geraten (`bodenwert_eur_qm`, `rnd_jahre`,
       `grundstueck_qm`) und bekam `achse_x_fehlt` — ein Fehlschlag, der
       wie „kein Wert" aussieht. */
    let _regVf = null;
    try {
      const _brwVf = (landValue && landValue.available && Number(landValue.value_sqm) > 0)
        ? Number(landValue.value_sqm) : null;
      if (_agsWert && _brwVf != null && Number(ref.living_area) > 0) {
        /* ══ v1977a · JEDER AUSSCHUSS BENENNT SEINE ACHSEN ANDERS ═══════

           Hier standen vier Namen: `brw`, `wohnflaeche`, `rnd`,
           `flaeche`. Das sind die von BARNIM. Berlin fuehrt dieselbe
           Kennzahl ueber `bgf_qm` x `brw_eur_qm` — der Aufruf bekam
           dort `achse_x_fehlt` und sah aus wie „kein Wert".

           Am Register gemessen, alle Achsen- und Korrekturnamen, die
           ueberhaupt vorkommen:

             Achsen       brw · brw_eur_qm · bodenwert · wohnflaeche ·
                          wohnflaeche_qm · bgf_qm
             Korrekturen  rnd · flaeche · baujahr · gebaeudestellung ·
                          bauzustand

           Geliefert wird deshalb, was vorliegt, unter JEDEM Namen, den
           das Register benutzt. Der Satz nimmt sich, was er braucht.

           > `gebaeudestellung` und `bauzustand` werden ABSICHTLICH NICHT
           > abgebildet. DealPilot fuehrt `haustyp` und `ds2_zustand`, und
           > eine Zuordnung waere eine Entscheidung ueber amtliche
           > Klassen — also eine erfundene Einordnung. Der Leser erfaehrt
           > sie als `korrekturen_offen`, das die Leseroutine schon
           > zurueckgibt. */
        const _bgfVf = Number(ref.bgf) > 0 ? Number(ref.bgf) : null;
        /* v3008 · Hamburg: der Lagefaktor der Vergleichsfaktoren liest den NORMIERTEN Bodenrichtwert der
           Zone (EFH 2020, MFH 2018) aus dem WFS des LGV. Ohne Zonenwert rechnet der Satz nicht. */
        let _hhNorm = null;
        if (/^02/.test(String(_agsWert)) && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
          try {
            _hhNorm = await hhNormBrw(lat, lon);
            if (_hhNorm) { ref._normbrw20 = _hhNorm.normbrw20; ref._normbrw18 = _hhNorm.normbrw18; }
            /* v5810 · amtlicher Stadtteil aus der LGV-Zone statt Bezirk der Geokodierung (siehe Zins-Block unten) */
            const _stZ = _hhNorm && ((_hhNorm.zone18 && _hhNorm.zone18.stadtteil) || (_hhNorm.zone20 && _hhNorm.zone20.stadtteil));
            if (_stZ && !ref.stadtteil) ref.stadtteil = _stZ;
            step('hh-normbrw: EFH 2020 ' + (_hhNorm && _hhNorm.normbrw20) + ' / MFH 2018 ' + (_hhNorm && _hhNorm.normbrw18));
          } catch (e) { step('hh-normbrw: fehler ' + e.message); }
        }
        const _r = regVergleichsfaktor(regVfEingabe({ ref, landValue, ags: String(_agsWert), brw: _brwVf, rnd: _rndVorab.rnd, bgf: _bgfVf }));   /* v3200 */
        _regVf = regVfErgebnis(_r, { ref, bgf: _bgfVf, hhNorm: _hhNorm, step });   /* v3200 · lib/vergleichsfaktor_eingabe.js */
      }
    } catch (e) {
      /* v1977a: der gezielte Abbruch oben hat `_regVf` absichtlich
         gesetzt — ihn hier auf null zu werfen wuerde die Auskunft
         wegwerfen, um die es gerade ging. */
      if (!(e && e._abbruch)) _regVf = null;
    }

    /* v3205 · Hamburg: das Zins-Formelwerk (Mehrfamilienhaus) liest den MFH-Normschichtwert 2019 als Lagefaktor.
       Ohne ihn fiel der Zins auf den gesetzlichen Auffangwert (Stufe D) - gemessen am Harburg-Portfolio, 07.11.2026. */
    let _hhNorm19 = null;
    try {
      if (/^02/.test(String(_agsWert || '')) && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
        _hhNorm19 = await hhNormBrwMfh(lat, lon, 2019);
        step('hh-normbrw19 (MFH, Zins): ' + (_hhNorm19 ? _hhNorm19.wert : 'kein Treffer'));
        /* v5810 · Testreihe A 03.12.2026: der Stadtteilfaktor des Hamburger Zins-Formelwerks las ref.ortsteil, und das
           ist bei Geoapify der BEZIRK („Hamburg-Nord“), nicht der Stadtteil („Hoheluft-Ost“). Gemessen an Eppendorfer
           Weg 231: stadtteilfaktor name_unbekannt, Zins fiel auf § 256 BewG (Stufe D), Ertragswert 1,03 statt rund
           2 Mio. Die Zone des LGV traegt den amtlichen Stadtteilnamen derselben Behoerde - der gilt vor der Geokodierung.
           In Harburg fiel es nicht auf, dort heissen Bezirk und Stadtteil gleich. */
        const _stZone = _hhNorm19 && _hhNorm19.zone && _hhNorm19.zone.stadtteil;
        if (_stZone && !ref.stadtteil) { ref.stadtteil = _stZone; step('hh-stadtteil aus der Zone: ' + _stZone); }
      }
    } catch (e) { _hhNorm19 = null; }
    /* v5830 · Berlin: der MFH-Zins steht je Gebietsgruppe (sechs Saetze), und die Gruppe haengt am ORTSTEIL
       (Tabelle 1 des Ausschusses, lib/data/be-gebietsgruppen.json). Der Ortsteil kommt aus dem amtlichen
       ALKIS-Ortsteildienst - BORIS-Berlin fuehrt nur den Bezirk, die Geokodierung oft auch. Gemessen in
       Testreihe A (Sonnenallee 187): ohne Gruppe nahm die Zweigwahl den gesperrten Altsatz, Stufe D. */
    let _beZins = null;
    try {
      if (/^11/.test(String(_agsWert || '')) && hatGebietsgruppen('11000000')) {
        const _ot = await beOrtsteil(lat, lon);
        const _ort = _ot ? gebietsgruppeFuer('11000000', _ot.name) : null;
        _beZins = berlinZinsEingaben(_ort, ref);
        if (_ot && !ref.be_ortsteil) ref.be_ortsteil = _ot.name;
        step('be-ortsteil: ' + (_ot ? _ot.name : 'kein Treffer')
          + (_ort ? ' · Gebietsgruppe ' + _ort.gebietsgruppe + ', Altbezirk ' + _ort.altbezirk + ', Stadtlage ' + _ort.stadtlage : '')
          + (_beZins && _beZins.fehlt ? ' · fehlt ' + _beZins.fehlt : ''));
      }
    } catch (e) { _beZins = null; }
    try {
      const _lzs = await WertParameterService.liegenschaftszins({
        /* v2381 · die genaue Hausart (zfh, dhh, rh, efh) - mit „haus" griff kein Zweig */
        ags: _agsWert || null, objektart: ref.property_subtype || ref.property_type, anzahlWe: ref.units,
        stichtag: stichtagVon(ref).iso,   /* v3010 · Jahrgang und Parametertabelle zum Wertermittlungsstichtag */
        brwSqm: landValue && landValue.available ? landValue.value_sqm : null,
        nutzerwert: ref.lzs_pct || null,
        objekt: {
          /* v2241 · Fuer Gewerbe die Art, nach der die Ausschuesse
             staffeln (buero, handel, hotel, gewerbe). Mit dem blossen
             `gewerbe` griff nur der allgemeine Gewerbezweig, und `gesch`
             las die Zweigwahl als Wohn- und Geschaeftshaus bis zum MFH. */
          objart: (ref.gewerbe_art && zinsObjektart(ref.gewerbe_art)) || ref.property_subtype || ref.property_type,   /* v2381 */
          /* v1816 · Marcels Entscheidung: eine Eigentumswohnung ist
             standardmäßig VERMIETET — „Ist ja ein Kapitalrechner." Nur
             wenn der Nutzer ausdrücklich Eigennutzung angibt, gilt der
             Zweig für selbstgenutztes Wohnungseigentum. */
          nutzung: ref.nutzung || ref.usage_type || 'vermietet',
          haustyp: ref.haustyp || null,
          baujahr: ref.build_year || null,
          restnutzungsdauer: _rndVorab.rnd,
          gemeinde: ref.gemeinde || null,   /* v3009 · W3 · Zu-/Abschlag nach Gemeinde (§ 33) */
          einheiten: ref.units || null,
          wohnungen_im_gebaeude: ref.wohnungen_im_gebaeude || null,   /* v3945 */
          lage: ref.lage || null,
          stadtteil: ref.stadtteil || ref.ortsteil || null,
          norm_brw: _hhNorm19 ? _hhNorm19.wert : null,   /* v3205 · Hamburg-Formelwerk */
          /* v3206 · Faktormodelle (Hamburg: Alters-, Aktualisierungs-, Erstbezugsfaktor) brauchen das
             Kalenderjahr des Wertermittlungsstichtags und den Erstbezug. Erstbezug = Baujahr im Stichtagsjahr
             oder in den drei Jahren davor (Wortlaut des Blattes); ohne Baujahr bleibt er offen. */
          stichtag: stichtagIso(stichtagVon(ref)),   /* auch wenn er heute ist */
          /* v3941 · fuer die Zweigwahl ETW-Erstverkauf (v3943): nur die ausdrueckliche Angabe (ref.baustatus aus
             input.baustatus / DealPilot-Feld baustatus). Das aus dem Baujahr abgeleitete erstbezug darunter zaehlt
             bewusst NICHT als Markierung. */
          baustatus: ref.baustatus || null,
          erstbezug: (function () { const bj = Number(ref.build_year), sj = Number(stichtagJahr(ref));
            return (Number.isFinite(bj) && bj > 1800 && Number.isFinite(sj)) ? (sj - bj >= 0 && sj - bj <= 3) : null; })(),
          /* v2790 · Punkt 5: Wohnungen UND Gewerbeeinheiten -> zuerst der Satz fuer Wohn- und
             Geschaeftshaeuser (lib/zweigwahl.js waehle), nie ein gewogener Zins */
          mischnutzung: !!(ref.gewerbe && Number(ref.gewerbe.wfl_gewerbe) > 0 && Number(ref.gewerbe.n_wohnen) > 0),
          /* v5830 · Berlin: Gebietsgruppe, Altbezirk, Baujahresgruppe, Objektkaltmiete, Wohnflaeche - oder,
             wenn eine Angabe fehlt, der Grund (dann rechnet der Satz nicht, lib/zweigwahl.js) */
          ...((_beZins && _beZins.eingaben) || {}),
          ...((_beZins && !_beZins.eingaben) ? { gebietsgruppe_fehlt: _beZins.fehlt, gebietsgruppe_hinweis: _beZins.hinweis } : {}),
        },
      });
      /* v1049-WBWK-1 · Die Bewirtschaftungskostenquote, die der
       * Gutachterausschuss selbst gemessen hat. Sie steht als eigener
       * Parameter in derselben Ernte wie der Zinssatz und ist der beste
       * verfuegbare Ansatz: nicht nur modellkonform, sondern das Modell
       * dieses Ausschusses. Faellt sie aus, greift der Modellansatz. */
      let _bwkPct = null;
      /* ══ v2390 · ZUERST DIE QUOTE DES SATZES, DESSEN ZINS GERECHNET WIRD ══
         § 10 ImmoWertV: der Zins gilt nur mit den Ansaetzen, aus denen er
         abgeleitet wurde. Bis hier kam die Quote ausschliesslich aus der
         Tabelle `wert_parameter` (hole('bwk_pct')) - das Register wurde nie
         gefragt. Gemessen am 19.10.2026, Loehner Str. 278 (Kreis Herford,
         Zweifamilienhaus): Zins 1,8 % aus dem Satz 2025, BWK 28,1 % aus den
         Grundstuecksmarktdaten 2024. Der Satz 2025 selbst fuehrt 27,7 %. */
      const _bwkSatz = (_lzs && _lzs.aus_register && _lzs.modell_bwk_quote && !_lzs.ausserhalb_geltung)
        ? _lzs.modell_bwk_quote : null;
      if (_bwkSatz) {
        _bwkPct = { wert: _bwkSatz.pct, stufe: _lzs.stufe,
          quelle: (_lzs.ausschuss || _lzs.quelle || 'Gutachterausschuss')
            + (_lzs.berichtsjahr ? ', Berichtsjahr ' + _lzs.berichtsjahr : '')
            + ' — Modellansatz desselben Satzes wie der Liegenschaftszinssatz',
          herkunft: 'lzs_satz' };
      }
      try {
        const _b = _bwkSatz ? null : await WertParameterService.hole({
          typ: 'bwk_pct', ags: _agsWert || null,
          objektart: ref.property_subtype || ref.property_type, anzahlWe: ref.units,   /* v2381 */
        });
        /* v2381 · Gilt der Zinssatz des Ausschusses fuer dieses Objekt nicht, gilt auch seine
           BWK-Quote nicht - sie stammt aus denselben Kauffaellen. Dann Anlage 3. */
        /* v2390 · Eine Quote aus einer offenen Veroeffentlichung (seit v2390
           liest die Kaskade sie ueberhaupt, vorher hiess die Kennzahl dort
           `bwk_quote`) gilt nur zusammen mit einem Zins AUS DERSELBEN Quelle.
           Eine bundesweite Quote neben einem oertlichen Zins waere ein
           Modellbruch. */
        const _odFremd = _b && _b.herkunft === 'opendata'
          && !(_lzs && _lzs.herkunft === 'opendata' && _lzs.quelle === _b.quelle);
        if (_odFremd) step('bwk-quote: Open-Data-Quote verworfen (' + (_b.quelle || '?') + ') - nicht dieselbe Quelle wie der Zins');
        if (_b && _b.wert > 0 && !(_lzs && _lzs.ausserhalb_geltung) && !_odFremd) _bwkPct = _b;
      } catch (e) { /* ohne Quote bleibt es beim Modellansatz */ }
      step('bwk-quote: ' + (_bwkPct ? _bwkPct.wert + ' % (Stufe ' + _bwkPct.stufe + ')' : 'keine'));

      /* v1070-WUK-2 · Die Bezugsgroesse liegt seit v1049 vor (_flaeche aus
       * dem BORIS-Datensatz), wurde aber nur fuer einen Hinweistext benutzt.
       * Jetzt rechnet sie mit. */
      let _uk = null;
      /* v2280 · ZUERST DAS REGISTER (Kennzahl umrechnungskoeffizient_flaeche,
       * § 19 ImmoWertV). Bis hier kannte der Bericht Koeffizienten nur fuer
       * Minden-Luebbecke (fest in umrechnung_nrw.js) und rechnete jeden
       * anderen Ort mit der vollen Flaeche zum vollen Richtwert - Bericht 216,
       * Bielefeld: 1.570 m2 x 450 = 706.500 EUR bei 600 m2 Bezugsgroesse.
       * Gilt die Tabelle fuer die Objektart NICHT (Bielefeld: Geschoss-
       * wohnungsbau), wird nicht umgerechnet und nicht auf eine andere
       * Tabelle ausgewichen - der Hinweis nennt den Weg zum Ausschuss. */
      let _ukReg = null;
      /* v2282 · EIGENE ANGABE VOR DEM REGISTER - wie beim Liegenschaftszins
       * (nutzerwert). Gekennzeichnet als eigene Angabe, nie als amtlich. */
      const _ukEigen = Number(ref.uk_flaeche);
      const _brwJetzt = (landValue && landValue.available) ? Number(landValue.value_sqm) : null;
      if (_ukEigen > 0 && _ukEigen < 3 && Number(ref.plot_area) > 0 && _brwJetzt > 0) {
        const _bwQm = Math.round(_brwJetzt * _ukEigen * 100) / 100;
        _ukReg = {
          verfuegbar: true, quelle_art: 'eigene Angabe',
          bezugsgroesse_qm: _flaeche ? _flaeche.richtwertgrundstueck_qm : null,
          bauland_qm: Number(ref.plot_area), gruen_qm: 0,
          koeffizient_bauland: _ukEigen, koeffizient_bezugsgroesse: 1,
          faktor: _ukEigen, bodenwert_eur_qm: _bwQm, gruen_eur_qm: 0,
          wert_bauland_eur: Math.round(Number(ref.plot_area) * _bwQm), wert_gruen_eur: 0,
          wert_eur: Math.round(Number(ref.plot_area) * _bwQm),
          koeffizient_angewandt: true,
          quelle: 'eigene Angabe', quelle_text: 'eigene Angabe',
          hinweis: 'Der Bodenrichtwert wurde mit einem selbst eingetragenen Umrechnungskoeffizienten ('
            + String(_ukEigen).replace('.', ',') + ') an die Grundstücksgröße angepasst — eigene Angabe, '
            + 'nicht aus dem Register.',
        };
        step('uk-eigen: ' + _ukEigen);
      }
      if (!_ukReg) try {
        _ukReg = ukAusRegister({
          ags: ref.ags || null, objektart: ref.property_subtype || ref.property_type,
          flaeche_qm: ref.plot_area,
          bezugsgroesse_qm: _flaeche ? _flaeche.richtwertgrundstueck_qm : null,
          brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
          tabellen_id: _niZone ? _niZone.tabellen_ids : null,   /* v2284: Tabelle der Zone */
          mfh_uebertragen: true,   /* v2362: oertliche Tabelle vor der bundesweiten Formel */
          ortsteile: (function () {   /* v2283: Gebietsausschluesse innerhalb der AGS */
            const pr = (landValue && landValue.properties_raw) || {};
            const c = (typeof geo !== 'undefined' && geo && geo.components) || {};
            return [pr.Ortsteil, pr.Ortsteilname, pr.Gemarkungsname, pr.Stadtteil,
                    c.suburb, c.city_district, c.quarter, c.neighbourhood].filter(Boolean);
          })(),
        });
        step('uk-register: ' + (_ukReg.verfuegbar
          ? 'Koeffizient ' + _ukReg.koeffizient_bauland + ' (' + _ukReg.quelle + ')'
          : _ukReg.grund));
      } catch (e) { _ukReg = null; }
      /* v2361 · WGFZ-UMRECHNUNG (§ 16 Abs. 4, § 40 ImmoWertV). Fuehrt die Zone eine
       * GFZ und der Ausschuss eine WGFZ-Tabelle (Bielefeld: Mehrfamilienhaus-
       * grundstuecke), wird der BRW damit angepasst. Amtlich vor Naeherung: wo
       * die WGFZ-Umrechnung greift, rechnet die DealPilot-Formel NICHT zusaetzlich
       * ueber die Flaeche - sonst stuende der Groesseneffekt doppelt im Wert. */
      /* v3293 · Marcel 11.11.2026: „Wir haben oft ‚WGFZ fehlt'. Können wir das ändern?"
       * Fehlt die eingetragene WGFZ, wird sie abgeleitet (umrechnung_wgfz.js wgfzAbleitung:
       * Haus aus BGF und Gebaeudeart, MFH aus Wohnflaeche : 0,8) - Stufe N, nie amtlich, im
       * Bericht immer „WGFZ abgeleitet aus …, eigene Angabe genauer". Die eingetragene
       * WGFZ schlaegt die Ableitung immer. Kein zusaetzlicher Belastbarkeitsabzug - wie bei
       * den uebrigen Stufe-N-Werten des Bodenwerts (UK-Flaeche, WGFZ-Formel). */
      let _wgfzAbl = null;
      try {
        if (!(ref.wgfz_objekt > 0)) _wgfzAbl = wgfzAbleitung({ objektart: ref.property_subtype || ref.property_type,
          plot_area: ref.plot_area, bgf: ref.bgf, living_area: ref.living_area, nhk_typ: ref.nhk_typ, ags: ref.ags });
      } catch (e) { _wgfzAbl = null; }
      const _wgfzObj = ref.wgfz_objekt > 0 ? ref.wgfz_objekt : (_wgfzAbl && _wgfzAbl.verfuegbar ? _wgfzAbl.wgfz : null);
      /* haengt die Herkunft an das Ergebnis: abgeleitet -> Stufe N, Kennzeichnung vorn im Hinweis */
      const _wgfzHerkunft = (w) => {
        if (!w) return w;
        if (_wgfzAbl && _wgfzAbl.verfuegbar && w.wgfz_objekt != null && Math.abs(Number(w.wgfz_objekt) - _wgfzAbl.wgfz) < 1e-9) {
          w.wgfz_herkunft = 'abgeleitet'; w.wgfz_ableitung = _wgfzAbl;
          if (w.verfuegbar) { w.stufe = 'N'; w.wgfz_abgeleitet = true; }
          w.hinweis = _wgfzAbl.hinweis + (w.hinweis ? ' ' + w.hinweis : '');
        } else if (w.grund === 'wgfz_objekt_fehlt' && _wgfzAbl && !_wgfzAbl.verfuegbar && _wgfzAbl.hinweis) {
          w.wgfz_ableitung = _wgfzAbl;
          w.hinweis = (w.hinweis ? w.hinweis + ' ' : '') + _wgfzAbl.hinweis;
        } else if (ref.wgfz_objekt > 0) w.wgfz_herkunft = 'eigene_angabe';
        return w;
      };
      let _wgfz = null;
      try {
        const _pw = (landValue && landValue.properties_raw) || {};
        let _gz = parseFloat(String(_pw['Geschossflächenzahl'] || _pw.Geschossflaechenzahl || _pw.WGFZ || _pw.wgfz || '')
          .replace(',', '.'));
        /* gemarkung-1 Stufe 3 · Niedersachsen: Tabelle und WGFZ haengen an der ZONE. BORIS-D liefert die WGFZ
           dort leer (gemessen Hannover 07.12.2026: „wertrelevante Geschossflaechenzahl": ""), BORIS-NI fuehrt sie
           an derselben Zone wie die Tabellen-ID (ni-zone.js, Zone ueber den Richtwert gewaehlt). */
        if (!(_gz > 0)) _gz = parseFloat(String(_pw['wertrelevante Geschossflaechenzahl'] || '').replace(',', '.'));
        if (!(_gz > 0) && _niZone && _niZone.wgfz_zone > 0) _gz = _niZone.wgfz_zone;
        _wgfz = wgfzAnpassung({
          ags: ref.ags || null, objektart: ref.property_subtype || ref.property_type,
          brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
          wgfz_zone: _gz > 0 ? _gz : null, wgfz_objekt: _wgfzObj,
          tabellen_id: _niZone ? _niZone.tabellen_ids : undefined,   /* gemarkung-1 Stufe 3 */
          zone_text: _niZone ? ((_niZone.land === 'HB' ? 'BORIS-HB' : 'BORIS-NI') + ' Nr. ' + (_niZone.bodenrichtwert_nummer || _niZone.zone_id)
            + (_niZone.gemarkung ? ', Gemarkung ' + _niZone.gemarkung : '')) : null,
        });
        /* die Kennzeichnung nur, wo die WGFZ des Objekts eine Rolle spielt (Zone mit GFZ, Satz vorhanden) */
        if (_gz > 0 && ['kein_satz', 'sperre', 'wgfz_zone_fehlt'].indexOf(_wgfz.grund) < 0) _wgfzHerkunft(_wgfz);
        if (_wgfzAbl) step('wgfz-ableitung: ' + (_wgfzAbl.verfuegbar ? _wgfzAbl.wgfz + ' (' + _wgfzAbl.weg + ')' : _wgfzAbl.grund));
        step('uk-wgfz: ' + (_wgfz.verfuegbar ? 'Faktor ' + _wgfz.faktor + ' (' + _wgfz.uk_objekt + '/' + _wgfz.uk_zone + ')' : _wgfz.grund));
      } catch (e) { _wgfz = null; }
      /* v2541 · MFH: WGFZ VOR FLAECHE (Marcel 20.10.2026). Bielefeld schreibt zur
         Flaechentabelle selbst „nicht fuer Geschosswohnungsbau ... Ruecksprache
         erforderlich"; beim Mehrfamilienhaus ist die WGFZ das wertrelevante Merkmal
         (§ 16 Abs. 4). Greift die WGFZ-Umrechnung, entfaellt die (uebertragene)
         Flaechentabelle - nie beide, sonst stuende der Groesseneffekt doppelt im Wert.
         Fehlt die WGFZ des Objekts, bleibt die Uebertragung (Stufe C, v2362) mit dem
         Hinweis, dass der Ausschuss dafuer die WGFZ verlangt. */
      try {
        const _istMfh = /mfh|mehrfam/i.test(String(ref.property_subtype || ref.property_type || ''));
        if (_istMfh && _wgfz && _wgfz.verfuegbar && _ukReg && _ukReg.verfuegbar) {
          step('uk-flaeche: entfaellt beim MFH, die WGFZ-Umrechnung greift');
          _ukReg = { verfuegbar: false, grund: 'wgfz_vor_flaeche',
            hinweis: 'Beim Mehrfamilienhaus rechnet der Bodenwert über die WGFZ (§ 16 Abs. 4 ImmoWertV); die Umrechnung über die Grundstücksgröße entfällt.' };
        } else if (_istMfh && _ukReg && _ukReg.verfuegbar && _ukReg.uebertragen) {
          _ukReg.hinweis = (_ukReg.hinweis ? _ukReg.hinweis + ' ' : '')
            + 'Der Gutachterausschuss verlangt für den Geschosswohnungsbau Rücksprache bzw. die Umrechnung über die WGFZ: '
            + (_wgfz && _wgfz.grund === 'wgfz_objekt_fehlt'
              ? 'die WGFZ des Objekts im Reiter Objekt eintragen, dann rechnet der Bodenwert über die WGFZ.'
              : 'für diese Zone liegt keine Geschossflächenzahl oder keine WGFZ-Tabelle vor, deshalb bleibt die übertragene Flächentabelle (vorläufig).');
        }
      } catch (e) { /* die Rangfolge darf den Bericht nie kippen */ }
      /* v2288 · DIE DEALPILOT-FORMEL als Stufe unter dem amtlichen Wert (seit v2401 Stufe N) -
       * nur wo kein Registersatz greift (und nicht Minden-Luebbecke, das seine
       * Tabelle fest im Code hat) oder wo eine Sperre KEINE andere Regel des
       * Ausschusses nennt (Tiefe, WGFZ, kein Einfluss, Ausschluss). Gilt der
       * Satz nur fuer eine andere Objektart, einen anderen Haustyp oder ein
       * anderes Gebiet, sagt der Ausschuss etwas - dann keine Formel. */
      try {
        const _minden = String(ref.ags || '').replace(/\D/g, '').startsWith('05770');
        const _frei = !_ukReg || _ukReg.grund === 'kein_satz'
          || (_ukReg.grund === 'sperre' && !sperreSchliesstNaeherungAus(_ukReg.hinweis, _ukReg.sperre_grund))
          /* v2360 · MFH: die amtliche Tabelle gilt nur fuer den IfW - dann die Formel (Uebertragung) */
          || (_ukReg.grund === 'ausserhalb_geltung' && /mfh|mehrfam/i.test(String(ref.property_subtype || ref.property_type || '')));
        if (!_minden && _frei && !(_ukReg && _ukReg.verfuegbar) && !(_wgfz && _wgfz.verfuegbar)) {
          const _pr = (landValue && landValue.properties_raw) || {};
          const _n = ukNaeherung({
            objektart: ref.property_subtype || ref.property_type, flaeche_qm: ref.plot_area,
            bezugsgroesse_qm: _flaeche ? _flaeche.richtwertgrundstueck_qm : null,
            brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
            geschosszahl: _pr.Geschosszahl || _pr.geschosszahl || _pr.GESCHOSSZAHL || null,
          });
          step('uk-dealpilot-formel: ' + (_n.verfuegbar ? 'Koeffizient ' + _n.koeffizient_bauland : _n.grund));
          if (_n.verfuegbar) {
            /* Der Weg zum Ausschuss bleibt sichtbar, wenn es einen gibt. */
            if (_ukReg && _ukReg.hinweis) _n.hinweis += ' ' + _ukReg.hinweis;
            _ukReg = _n;
          }
        }
      } catch (e) { /* die Naeherung darf den Bericht nie kippen */ }
      /* v2377 · DIE DEALPILOT-FORMEL FUER DIE WGFZ (Stufe N seit v2401, vorher D). Rangfolge nach Marcel
       * (17./19.10.2026): amtliche WGFZ-Tabelle > oertliche Tabelle des Ausschusses
       * (auch auf das MFH uebertragen, Stufe C) > Bundesformel. Fuehrt die Zone eine
       * GFZ und steht die WGFZ des Objekts fest, ist die WGFZ das wertrelevante
       * Merkmal (§ 16 Abs. 4) - dann ersetzt die WGFZ-Formel die Flaechen-Formel,
       * nie beide zugleich (sonst stuende der Groesseneffekt doppelt im Wert). */
      try {
        const _ortTabelle = _ukReg && _ukReg.verfuegbar && !_ukReg.naeherung;
        if (!(_wgfz && _wgfz.verfuegbar) && !_ortTabelle && (!_wgfz || ['kein_satz', 'sperre'].indexOf(_wgfz.grund) >= 0)) {
          const _pw2 = (landValue && landValue.properties_raw) || {};
          const _gz2 = parseFloat(String(_pw2['Geschossflächenzahl'] || _pw2.Geschossflaechenzahl || _pw2.WGFZ || _pw2.wgfz || '').replace(',', '.'));
          const _wn = wgfzNaeherung({
            objektart: ref.property_subtype || ref.property_type,
            brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
            wgfz_zone: _gz2 > 0 ? _gz2 : null, wgfz_objekt: _wgfzObj,   /* v3293 */
          });
          if (_gz2 > 0 && (_wn.verfuegbar || _wn.grund === 'wgfz_objekt_fehlt' || /^ausserhalb/.test(String(_wn.grund || '')))) _wgfzHerkunft(_wn);
          step('uk-wgfz-dealpilot-formel: ' + (_wn.verfuegbar ? 'Faktor ' + _wn.faktor : _wn.grund));
          if (_wn.verfuegbar) {
            /* Der Weg zum Ausschuss bleibt sichtbar (Sperre mit Fundstelle). */
            if (_wgfz && _wgfz.hinweis) _wn.hinweis += ' ' + _wgfz.hinweis;
            _wgfz = _wn;
            if (_ukReg && _ukReg.naeherung) _ukReg = { verfuegbar: false, grund: 'wgfz_naeherung' };
          } else if (_wn.grund === 'wgfz_objekt_fehlt' && !_wgfz) {
            _wgfz = { verfuegbar: false, grund: 'wgfz_objekt_fehlt', naeherung: true, hinweis: _wn.hinweis };
          }
        }
      } catch (e) { /* die Naeherung darf den Bericht nie kippen */ }
      try {
        _uk = (_ukReg && (_ukReg.verfuegbar || _ukReg.grund !== 'kein_satz')) ? (_ukReg.verfuegbar ? _ukReg : null) : flaechenaufteilung({
          ags: ref.ags || null,
          brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
          flaeche_qm: ref.plot_area,
          bezugsgroesse_qm: _flaeche ? _flaeche.richtwertgrundstueck_qm : null,
          ist_wohnung: /etw|wohnung|whg|apartment/i.test(String(ref.property_type || '')),
        });
        /* v1071-WHIN-2 · Die ausdrueckliche Angabe schlaegt die Ableitung
         * aus der Bezugsgroesse. Wer 928 m2 Hinterland eintraegt, weiss es
         * besser als eine Tabelle. */
        /* v1073-WGAA-5 · Ohne eigenen Wertansatz schlaegt der zustaendige
         * Ausschuss einen vor. Der Kreis Herford nennt "im Mittel rd. 20 %
         * des zugehoerigen beitragsfreien Bodenrichtwerts" — bei 150 EUR/m2
         * sind das genau die 30 EUR/m2 aus dem Gutachten zur Loehner
         * Strasse. Minden-Luebbecke nennt stattdessen 5 EUR/m2 pauschal,
         * "die Kaufpreise weisen keine lagemaessige Abhaengigkeit auf".
         *
         * VORSCHLAG, nicht Rechnung: er fuellt nur, was leer ist. */
        let _garten = null;
        /* hinterland-1 · der Vorschlag kommt aus EINER Stelle (lib/hinterland.js). Still eingesetzt wird hier wie bisher
           nur ein amtlicher PUNKTWERT des Ausschusses (Stufe A) - nie die Mitte einer Spanne, nie die DealPilot-Naeherung
           und nie der Bodenrichtwert einer Teilflaeche: die werden nur im Reiter Objekt per Klick uebernommen. */
        const _hlArt = hinterlandArt(ref.hinterland_art, ref.hinterland_rentierlich);
        if (Number(ref.hinterland_qm) > 0) {
          try {
            const _hv = hinterlandVorschlag({ ags: ref.ags || null, art: _hlArt,
              brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null });
            _garten = (_hv && _hv.verfuegbar && _hv.stufe === 'A')
              ? { verfuegbar: true, vorschlag_eur_qm: _hv.eur_qm, pct: _hv.pct || null,
                  quelle_text: [_hv.quelle && _hv.quelle.ausschuss, _hv.quelle && (_hv.quelle.dokument || _hv.quelle.url),
                    _hv.quelle && _hv.quelle.fundstelle].filter(Boolean).join(', '),
                  hinweis: _hv.hinweis || (_hv.kennzeichnung + ': ' + _hv.rechnung), stufe: 'A' }
              : null;
            if (_hv && _hv.verfuegbar && _hv.stufe !== 'A' && !ref.hinterland_eur_qm) {
              step('hinterland: Vorschlag ' + _hv.eur_qm + ' EUR/m2 (' + _hv.kennzeichnung + ') nicht eingesetzt - nur per Klick');
            }
            if (_garten && _garten.verfuegbar) {
              step('gartenland: Vorschlag ' + _garten.vorschlag_eur_qm + ' EUR/m2 ('
                + (_garten.pct ? _garten.pct + ' % des BRW' : 'pauschal') + ')');
            }
          } catch (e) { _garten = null; }
        }
        if (Number(ref.hinterland_qm) > 0) {
          const _man = manuelleAufteilung({
            /* v2280: das Bauland behaelt die Groessenanpassung des Registers */
            groesse: (_ukReg && _ukReg.verfuegbar) ? _ukReg : null,
            flaeche_qm: ref.plot_area, hinterland_qm: ref.hinterland_qm,
            /* v1073-WGAA-6 · Die eigene Angabe schlaegt den Vorschlag. */
            hinterland_eur_qm: ref.hinterland_eur_qm
              || (_garten && _garten.verfuegbar ? _garten.vorschlag_eur_qm : null),
            rentierlich: ref.hinterland_rentierlich === true,   /* v1072-WREN-4 */
            art: _hlArt, herkunft: ref.hinterland_eur_qm ? ref.hinterland_herkunft : null,   /* hinterland-1 */
            brw_eur_qm: (landValue && landValue.available) ? landValue.value_sqm : null,
            ags: ref.ags || null,
          });
          if (_man && _man.verfuegbar) _uk = _man;
          else if (_man && _man.hinweis) step('hinterland: ' + _man.grund);
        }
        /* v1073-WGAA-7 · Woher der Wertansatz kam, gehoert ins Ergebnis. */
        if (_uk && _uk.verfuegbar && _garten && _garten.verfuegbar && !ref.hinterland_eur_qm) {
          _uk.wertansatz_quelle = _garten.quelle_text;
          _uk.wertansatz_hinweis = _garten.hinweis;
          _uk.quelle_art = 'Vorschlag des Gutachterausschusses';
        }
        if (_uk && _uk.verfuegbar) {
          step('flaechenaufteilung: ' + _uk.bauland_qm + ' m2 Bauland zu '
            + _uk.bodenwert_eur_qm + ' EUR/m2 + ' + _uk.gruen_qm + ' m2 Gruenflaeche');
        }
      } catch (e) { _uk = null; }

      const _bw = ErtragswertService.bodenwert({
        groessenanpassung: _uk,   /* v1070-WUK-3 */
        flaeche_qm: ref.plot_area,
        brw_sqm: landValue && landValue.available ? landValue.value_sqm : null,
        brw_stichtag: landValue ? landValue.stichtag : null,
        brw_zone: landValue ? landValue.zone : null,
        /* v2390 · die ECHTE Herkunft. Hier stand `available ? 'boris'` - auch
           beim Rueckfall auf die eigene Eingabe (registry.js, source
           'dealpilot-eingabe'). Der Bericht nannte sie dann amtlich, und der
           Belastbarkeitsabzug fiel weg. Korrigiert war das nur im Weg fuer
           unbebaute Grundstuecke (ValuationService.grundstueck). */
        brw_quelle: ErtragswertService.brwHerkunft(landValue),
        /* WBW26-1 · ist_wohnung entscheidet, ob der volle Grundstueckswert
         * ueberhaupt angesetzt werden darf. Ohne diese Angabe rechnete eine
         * 50-m2-Wohnung mit 700 m2 Grundstueck. */
        ist_wohnung: /etw|wohnung|whg|apartment/i.test(String(ref.property_type || '')),
        mea_pct: ref.mea_pct || null,
        /* v2361: eigene Angabe vor der amtlichen WGFZ-Umrechnung */
        gfz_koeff: ref.gfz_koeff || (_wgfz && _wgfz.verfuegbar ? _wgfz.faktor : null),
        gfz_detail: !ref.gfz_koeff && _wgfz && _wgfz.verfuegbar
          ? 'WGFZ ' + String(_wgfz.wgfz_objekt).replace('.', ',') + ' statt ' + String(_wgfz.wgfz_zone).replace('.', ',')
            + (_wgfz.naeherung   /* v2377 */
              ? ': × ' + String(_wgfz.faktor).replace('.', ',') + ' (abgeleitet aus der DealPilot-Formel)'
                + (_wgfz.wgfz_abgeleitet ? '; WGFZ des Objekts abgeleitet (DealPilot-Ableitung, Stufe N), eigene Angabe genauer' : '')
              : ': × ' + String(_wgfz.uk_objekt).replace('.', ',') + ' / ' + String(_wgfz.uk_zone).replace('.', ',')
                + (_wgfz.wgfz_abgeleitet ? ' (WGFZ des Objekts abgeleitet, DealPilot-Ableitung, Stufe N, eigene Angabe genauer)' : '')
                /* gemarkung-1 Stufe 3 · ueber welche Bodenrichtwertzone die Tabelle gewaehlt wurde */
                + (_wgfz.zone_wahl ? ' (Umrechnungstabelle ' + _wgfz.zone_wahl.tabelle + ', gewählt über die Bodenrichtwertzone'
                  + (_wgfz.zone_wahl.zone ? ' ' + _wgfz.zone_wahl.zone : '') + ')' : '')) : null,
        beitrag_abzug_eur: ref.beitrag_abzug_eur || null,
        anpassung_pct: ref.brw_anpassung_pct || null,
        anpassung_grund: ref.brw_anpassung_grund || null,
      });
      /* v1140-UKTEXT · Der Flaechenhinweis behauptete das Gegenteil dessen,
       * was gerechnet wurde. Er entsteht oben allein aus der Ueberschreitung
       * (>= 30 %) und sagt seither unveraendert "Der Bodenwert setzt die
       * gesamte Flaeche zum vollen Bodenrichtwert an … hier nicht
       * vorgenommen." Seit v1070 stimmt das nicht mehr: liegt eine
       * Groessenanpassung vor, wird sehr wohl umgerechnet.
       *
       * Am Pruefobjekt gemessen (950 m2, Bezugsgroesse 700 m2): der Bericht
       * setzte 84,92 EUR/m2 an — Bodenrichtwert 90 EUR/m2 mal Koeffizient
       * 0,9436 — und schrieb daneben, er habe nichts umgerechnet. Ein
       * Modellvermerk, der etwas anderes behauptet als er tut, ist schlimmer
       * als keiner (§ 10 ImmoWertV).
       *
       * Erst hier korrigierbar: `_uk` entsteht nach dem Hinweis. */
      /* v2280 · Tabelle vorhanden, aber nicht anwendbar: das gehoert in den
       * Flaechenhinweis, sonst sieht die volle Flaeche wie Absicht aus. */
      /* v2361 · die WGFZ-Umrechnung (oder ihr Fehlen) gehoert sichtbar in den Bericht */
      if (_wgfz && (_wgfz.verfuegbar || ['wgfz_objekt_fehlt', 'ausserhalb_brw', 'ausserhalb_wgfz', 'sperre'].indexOf(_wgfz.grund) >= 0)) {
        if (_flaeche) _flaeche.wgfz = _wgfz;
        const _tx = _wgfz.verfuegbar && ref.gfz_koeff ? null : _wgfz.hinweis;
        if (_flaeche && _tx) _flaeche.hinweis = (_flaeche.hinweis ? _flaeche.hinweis + ' ' : '') + _tx;
      }
      if (_flaeche && _ukReg && !_ukReg.verfuegbar && _ukReg.nicht_angepasst && _ukReg.hinweis) {
        _flaeche.hinweis = (_flaeche.hinweis ? _flaeche.hinweis + ' ' : '') + _ukReg.hinweis;
        _flaeche.umrechnung_nicht_angewandt = { grund: _ukReg.grund, quelle: _ukReg.quelle,
          quelle_url: _ukReg.quelle_url };
      }
      /* v2282 · Variante A (Marcel 16.10.2026): ohne amtlichen Koeffizienten
       * rechnet der Bodenwert weiter mit der vollen Flaeche - aber markiert,
       * mit dem Weg zur Quelle und dem eigenen Eingabefeld. */
      if (_flaeche && _flaeche.erheblich && !(_uk && _uk.verfuegbar && _uk.koeffizient_angewandt)) {
        _flaeche.bodenwert_nicht_angepasst = true;
        _flaeche.hinweis = (_flaeche.hinweis ? _flaeche.hinweis + ' ' : '')
          + 'Der Bodenwert ist damit nicht an die Grundstücksgröße angepasst; Ertrags- und Sachwert sind '
          + 'insoweit vorläufig. Liegt dir der Umrechnungskoeffizient des zuständigen Gutachterausschusses vor'
          + (_flaeche.umrechnungsvorschrift_url ? ' (Umrechnungsvorschrift: ' + _flaeche.umrechnungsvorschrift_url + ')' : '')
          + ', trag ihn unter „Umrechnungskoeffizient Grundstücksgröße“ ein.';
      }
      if (_flaeche && _flaeche.hinweis && _uk && _uk.verfuegbar) {
        /* v2380 · Kundentext im deutschen Zahlenformat - hier stand „199.76 €/m² (450 €/m² × 0.4439)". */
        const _dz = (x, n) => (Number.isFinite(Number(x))
          ? Number(x).toLocaleString('de-DE', { maximumFractionDigits: n == null ? 2 : n }) : String(x));
        const _kopf ='Das Grundstück ist mit ' + _flaeche.objekt_qm + ' m² um '
          + _flaeche.ueberschreitung_pct + ' % größer als das Bodenrichtwertgrundstück '
          + 'dieser Zone (' + _flaeche.richtwertgrundstueck_qm + ' m²). ';
        /* v1140b · Die beiden Aufteilungen sind NICHT dasselbe und dürfen
         * nicht denselben Satz bekommen. `manuelleAufteilung()` setzt
         * bauland_qm = volle Grundstücksfläche und legt die Hinterlandfläche
         * ZUSÄTZLICH daneben (umrechnung_nrw.js Z. 221–232, „Zusätzliche
         * Grundstücksfläche"). Die automatische Aufteilung dagegen SPALTET
         * die vorhandene Fläche am 1,5-fachen der Bezugsgröße.
         *
         * Mein erster Anlauf gab beiden den Spaltungstext — beim Prüfobjekt
         * stand dann „die überschüssigen 828 m²", obwohl die 828 m² gar
         * nicht überschüssig sind, sondern hinzukommen. Ein falscher
         * Modellvermerk gegen einen anderen getauscht. */
        if (_uk.gruen_qm > 0 && _uk.quelle_art === 'eigene Angabe') {
          _flaeche.hinweis = _kopf
            + 'Das Grundstück selbst ist mit ' + _dz(_uk.bodenwert_eur_qm)
            + ' €/m² angesetzt'
            + (_uk.koeffizient_angewandt ? ' (Bodenrichtwert × Umrechnungskoeffizient '
              + _dz(_uk.koeffizient_bauland, 4) + ' des Ausschusses)' : '')
            + '; hinzu kommen ' + _uk.gruen_qm
            + ' m² Hinterlandfläche zu ' + _dz(_uk.gruen_eur_qm)
            + ' €/m² (eigene Angabe) — getrennte Bewertung nach § 41 ImmoWertV.';
        } else if (_uk.gruen_qm > 0) {
          _flaeche.hinweis = _kopf
            + 'Die Fläche bis zum 1,5-fachen der Bezugsgröße ist mit '
            + _dz(_uk.bodenwert_eur_qm) + ' €/m² angesetzt, die überschüssigen '
            + _uk.gruen_qm + ' m² wertmäßig als private Grünfläche ('
            + _dz(_uk.gruen_eur_qm) + ' €/m²) — getrennte Bewertung nach § 41 ImmoWertV.';
        } else if (_uk.naeherung) {
          /* v2288 · Naeherung: ihr eigener Hinweis, nie „Koeffizient der Zone". */
          _flaeche.bodenwert_naeherung = true;
          _flaeche.hinweis = _kopf + _uk.hinweis;
        } else if (_uk.koeffizient_angewandt) {
          _flaeche.hinweis = _kopf
            + 'Der Bodenrichtwert ist deshalb über den Umrechnungskoeffizienten '
            + 'der Zone auf ' + _dz(_uk.bodenwert_eur_qm) + ' €/m² angepasst ('
            + _dz(landValue && landValue.value_sqm) + ' €/m² × ' + _dz(_uk.faktor, 4) + ').';
        }
      }

      /* v2990 · KERNAUSSAGE ZUR GRUNDSTUECKSGROESSE, aus den Zahlen. Der Hinweis darueber ist
         ueber mehrere Versionen zusammengewachsen (Bericht Am Markt 9: 19 Zeilen, „nicht angepasst"
         zweimal) - Bericht und PDF zeigen jetzt zuerst diesen einen Satz, der Rest ist Erlaeuterung.
         Bei Wohnungseigentum ist die Grundstuecksflaeche die der ganzen Anlage; der Anteil der Wohnung
         (MEA) steht dabei. Und: nicht angepasst ist eine OFFENE Pruefung, kein Sicherheitsabschlag -
         der KI-Text schrieb daraus „Bodenwert konservativ angesetzt" (falsch: die Richtung ist offen,
         eine groessere Flaeche druecke den Wert je m², eine hoehere Ausnutzung hebe ihn). */
      if (_flaeche && _flaeche.erheblich) {
        const _dq = (x) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: 1 });
        const _etwFl = /^(wohnung|etw)$/i.test(String(ref.property_type || ''));
        const _meaFl = Number(ref.mea_pct);
        let _k = 'Grundstück ' + _dq(_flaeche.objekt_qm) + ' m² gegen ' + _dq(_flaeche.richtwertgrundstueck_qm)
          + ' m² Bezugsgröße der Bodenrichtwertzone (+' + _flaeche.ueberschreitung_pct + ' %).';
        if (_etwFl && _meaFl > 0 && _meaFl < 100) {
          _flaeche.etw_anteil_qm = Math.round(_flaeche.objekt_qm * _meaFl / 100 * 10) / 10;
          _k += ' Bei Wohnungseigentum ist das die Fläche der ganzen Anlage; auf diese Wohnung entfallen '
            + _dq(_flaeche.etw_anteil_qm) + ' m² (MEA ' + _dq(_meaFl) + ' %).';
        }
        if (_flaeche.bodenwert_nicht_angepasst) {
          _k += ' Der Bodenwert ist nicht an die Größe angepasst – eine offene Prüfung, kein Sicherheitsabschlag;'
            + ' Ertrags- und Sachwert sind insoweit vorläufig.';
        } else if (_uk && _uk.verfuegbar && (_uk.koeffizient_angewandt || _uk.naeherung || _uk.gruen_qm > 0)) {
          _k += _uk.naeherung ? ' Der Bodenwert ist über die DealPilot-Formel an die Größe angepasst (Näherung, nicht amtlich).'
            : ' Der Bodenwert ist an die Größe angepasst.';
        }
        _flaeche.kern = _k;
      }
      /* stufe3-vorschau-1 · 08.12.2026 · Herkunft der Groessenanpassung als EIN Feld (bisher nur im
         Hinweistext). Liest lib/stufe3_vorschau.js - fuer die Vorschau UND fuer den gespeicherten Bericht. */
      if (_flaeche) {
        try {
          _flaeche.uk_herkunft = (_uk && _uk.verfuegbar && (_uk.koeffizient_angewandt || _uk.naeherung || _uk.gruen_qm > 0))
            ? (_uk.naeherung ? 'N' : (/eigene/i.test(String(_uk.quelle_art || '')) ? 'E' : 'A'))
            : (_flaeche.bodenwert_nicht_angepasst ? ((_ukReg && _ukReg.grund === 'sperre') ? 'S' : 'F') : null);
        } catch (e) { /* nur Auskunft */ }
      }

      /* WNHK-1 · Sachwertfaktor aus derselben Kaskade wie der Zinssatz.
       * Er steht in denselben Grundstuecksmarktberichten — die Ernte
       * liefert beides oder keines. */
      let _swf = null;
      try {
        _swf = await WertParameterService.sachwertfaktor({
          ags: _agsWert || null, objektart: ref.property_type, anzahlWe: ref.units,
          stichtag: stichtagVon(ref).iso,   /* v3010 */
          nutzerwert: ref.sachwertfaktor || null,
        });
      } catch (e) { /* ohne Faktor bleibt es beim vorlaeufigen Sachwert */ }

      /* WGAA-1 · Zustaendigen Gutachterausschuss vermerken. Fehler hier
       * duerfen den Bericht nie kippen — es ist eine Nebenbuchung. */
      try {
        const _bp = landValue && landValue.properties_raw;
        /* v1047-WAGS-2 · BORIS nennt die Felder anders, als v1036 annahm:
         * 'Bezeichnung des Gutachterausschusses' statt 'Gutachterausschussname'.
         * Deshalb hat sich die Ausschussliste nie aus der Nutzung gefuellt —
         * die Abfrage lief, fand nie etwas und meldete auch nichts. */
        const _gaaName = _bp && (_bp['Bezeichnung des Gutachterausschusses']
          || _bp.Gutachterausschussname || _bp.gutachterausschussname
          || _bp['Bezeichnung des Gutachterausschusses '.trim()]);
        if (_bp && _gaaName) {
          await HarvestService.merkeAusschuss({
            name: _gaaName,   /* v1047-WAGS-3 */
            nummer: _bp.Gutachterausschusskennziffer || _bp.gutachterausschusskennziffer
              || _bp.Gutachterausschussnummer || _bp.gutachterausschussnummer || null,
            ags: String(_bp.Gemeindekennzeichen || _bp.gemeindekennzeichen
              || _bp['Gemeindeschlüssel'] || _bp.Gemeindeschluessel
              || _bp.gemeindeschluessel || '').replace(/\D/g, '').slice(0, 5) || null,
            bundesland: _bp.LAND_KENNUNG || _bp.land_kennung || null,
            gemeinde: _bp.Gemeinde || _bp.Gemeindename || _bp.gemeindename || null,
            hinweis_url: _bp.Dateiname || null,
          });
        }
      } catch (e) { /* Nebenbuchung */ }

      if (_lzs) {
        _wertParams = {
          lzs_pct: _lzs.wert, lzs_quelle: _lzs.quelle, lzs_stufe: _lzs.stufe,
          /* v1049-WBWK-2 */
          /* v1050-WSTR-1 · Die Streuung aus der Kaskade weiterreichen. */
          lzs_streuung_pct: _lzs.streuung_pct != null ? _lzs.streuung_pct : null,
          lzs_min: _lzs.wert_min != null ? _lzs.wert_min : null,
          lzs_max: _lzs.wert_max != null ? _lzs.wert_max : null,
          lzs_herabgestuft: !!_lzs.herabgestuft,
          /* v1083b-WSTU-6 · Kette. */
          lzs_streuung_pp: _lzs.streuung_pp != null ? _lzs.streuung_pp : null,
          lzs_massstab: _lzs.massstab || null,
          bwk_quote_pct: _bwkPct ? _bwkPct.wert : null,
          bwk_quote_stufe: _bwkPct ? _bwkPct.stufe : null,
          bwk_quote_quelle: _bwkPct ? _bwkPct.quelle : null,
          bwk_quote_aus_lzs_satz: !!(_bwkPct && _bwkPct.herkunft === 'lzs_satz'),   /* v2390 */
          /* ── v2390 · DIE MODELLANSAETZE DES ZINSSATZES ──────────────────
             Bis hier kam vom Register-Satz nur die Zahl. Seine GND (und, wo
             gefuehrt, seine BWK-Quote) blieben liegen - der Ertragswert
             rechnete immer mit Anlage 1. Jetzt reisen sie mit, samt Herkunft. */
          lzs_gnd_jahre: (_lzs.aus_register && Number(_lzs.modell_gnd_jahre) > 0
            && !_lzs.ausserhalb_geltung) ? Number(_lzs.modell_gnd_jahre) : null,
          lzs_ausschuss: _lzs.ausschuss || null,
          /* v2595 · die Modellansaetze DES Satzes, dessen Zins der Ertragswert nutzt (Ø Miete, Ø RND,
             Ø Objektgroesse, Rohertrag) - fuer die Modellpruefung in CrossCheckService. Nur aus dem
             Register und nur, wo der Satz fuer dieses Objekt gilt. */
          lzs_modellansaetze: (_lzs.aus_register && !_lzs.ausserhalb_geltung && _lzs.modellansaetze
            && typeof _lzs.modellansaetze === 'object') ? _lzs.modellansaetze : null,
          /* v2390 · Ebene in Klartext + der Weg zum genaueren Wert (WPS.zinsHerkunft) */
          lzs_zins_herkunft: _lzs.zins_herkunft || null,
          lzs_quelle_link: _lzs.quelle_link || null,
          lzs_quelle_url: _lzs.quelle_url || null,
          modellversion: _lzs.modellversion || null,
          lzs_parameter_id: _lzs.parameter_id, lzs_hinweis: _lzs.hinweis,
          /* v2401 · Stufe N: Formel, Datenbasis und Rechenweg; bei D, warum es keine Formel wurde */
          lzs_formel: _lzs.stufe === 'N' ? (_lzs.formel || null) : null,
          lzs_formel_nicht: _lzs.dealpilot_formel_nicht || null,
          lzs_anpassung: _lzs.anpassung || null,   /* v3009 · W3 · objektspezifisch angepasster Zins (§ 33) */
          /* ── v1816 · DIE RUECKFRAGE REIST BIS IN DEN BERICHT ──────────
           *
           * Liegt fuer diesen Ort ein amtlicher Zinssatz vor, fehlt aber
           * eine Angabe, die der Ausschuss zum Staffeln braucht (Lage,
           * Stadtteil, Restnutzungsdauer), rechnet die Kaskade mit dem
           * Rueckfall — und der Bericht soll SAGEN, warum.
           *
           *   > Ein Auffangwert ohne Begruendung sieht aus wie das Beste,
           *   > was es gibt. Er ist das Schlechteste, was es gibt.
           *
           * Marcel: "konnte nicht gemacht werden aus den und den Gruenden
           * und dann kann man diese Sachen noch eingeben, damit dann so
           * ein Zinssatz abgerufen wird." */
          lzs_rueckfrage: _lzs.rueckfrage || null,
          /* Woher der Wert kommt, in EINEM Feld — fuer die Ansicht. */
          lzs_zweig: _lzs.zweig || null,
          lzs_aus_register: !!_lzs.aus_register,
          lzs_berichtsjahr: _lzs.berichtsjahr || null,
          /* v2993 · Bestandsmiete Zensus 2022, fortgeschrieben - Anker vor der Angebotsmiete */
          zensus_miete: (function () { try { return zensusMieteAmStichtag(zensus, stichtagVon(ref).datum);   /* v3010 · VPI zum Stichtag */ } catch (e) { return null; } })(),
          bodenwert: _bw,
          flaeche: _flaeche,   /* v1049-WFLA-2 */
          /* v1055-WSPL-1 · Hinweis, wenn Stellplaetze da sind und kein
           * Ertrag dafuer angesetzt wurde. */
          stellplatz_ertrag_fehlt: ((Number(ref.garages) || 0) + (Number(ref.outdoor_parking) || 0)) > 0
            && !(Number(ref.stellplatz_miete_monat) > 0) && !(Number(ref.zusatz_ertrag_jahr) > 0),   /* v3670 · ze traegt die Stellplatzmiete */
          irw: _irw,           /* v1053-WIRW-3 */
          amtliche_miete: _amtMiete,   /* v1059-WMIET-3 */
          amtlicher_vergleichsfaktor: _amtVf,
      /* v1977: der Registerweg laeuft NEBEN der fest einkodierten
         NRW-Tabelle, nicht in sie hinein. Zwei Quellen, zwei Felder — so
         bleibt im Bericht erkennbar, woher der Faktor kommt. */
      register_vergleichsfaktor: _regVf,   /* v1060-WVF-3 */
          bwk_modus: ref.bwk_modus || null,
          bwk_verwaltung_je_we: ref.bwk_verwaltung_je_we || null,
          bwk_instandhaltung_je_qm: ref.bwk_instandhaltung_je_qm || null,
          bwk_mietausfall_pct: ref.bwk_mietausfall_pct || null,
          bwk_betrieb_nul_jahr: ref.bwk_betrieb_nul_jahr || null,
          stellplatz_miete_monat: ref.stellplatz_miete_monat || null,
          /* WBW26-2 · Was im Objekt gepflegt ist, schlaegt die Tabellenwerte. */
          instandhaltung_ruecklage_jahr: ref.instandhaltung_ruecklage_jahr || null,
          leerstand_pct: ref.leerstand_pct || null,
          bog_eur: ref.bog_eur || null, bog_grund: ref.bog_grund || null,
          /* WNHK-2 · Sachwert-Eingaben */
          sachwertfaktor_param: _swf,
          nhk_typ: ref.nhk_typ || null, keller_dg: ref.keller_dg || null,
          standardstufe: ref.standardstufe || null, bgf_direkt: ref.bgf || null,
          regionalfaktor: ref.regionalfaktor || null,
          wertermittlungsstichtag: ref.wertermittlungsstichtag || null,   /* v3005 · W7 */
          bes_bauteile: ref.bes_bauteile || null, aussenanlagen: ref.aussenanlagen || null,
          /* v1074-WAUS9-4 · Kette von A nach B. */
          ausstattung: ref.ausstattung || null,
          /* v6590a · Herkunft je Gewerk und Mehrfachauswahl. Ohne diese zwei Zeilen kam die Herkunft
             nie im Sachwert an (p.ausstattung ist hier immer gesetzt) - gemessen im Nur-Wert-Lauf
             Habighorst auf Staging, der Pruefer hatte nur den Quelltext gelesen. */
          ausstattung_woher: (ref.ausstattung_herkunft && ref.ausstattung_herkunft.woher) || null,
          ausstattung_anteile: ref.ausstattung_anteile || null,
          bauteile_hk: ref.bauteile_hk || null,
          bauteile_detail: ref.bauteile_detail || null,
          ags: ref.ags || null,   /* v1075-WAGS-2 · Kette bis swfNachTabelle */
          /* v1062-WMIK-1 · Zwei Felder, die der Quercheck seit v1061 liest und
           * die nie jemand geschrieben hat. Der Mikrolage-Score liegt seit dem
           * Promise.all bereit. normobjekt_qm hat keine belegte Quelle und
           * bleibt deshalb null — das Merkmal faellt aus und wird im Bericht
           * als nicht bewertbar ausgewiesen. */
          mikrolage_score: (micro && micro.score != null) ? Number(micro.score) : null,
          normobjekt_qm: null,
          /* v1063-WOD-7 · Die bundesweite Einordnung aus mb.param_werte.
           * Der Wert der Kaskade traegt sie mit; hier wird sie in den
           * Berichtsweg gehoben. Ohne diese Zeile bleibt sie in hole()
           * liegen — der Fehler, den v1062 zweimal reparieren musste. */
          lzs_einordnung: (_lzs && _lzs.einordnung) ? _lzs.einordnung : null,
        };
        /* v1602 · Hier standen der Liegenschaftszinssatz und der
           Bodenwert im Klartext - in einer Zeile, die als NDJSON an den
           Browser geht und dort angezeigt wird. Beide gehoeren zur
           Wertermittlung nach ImmoWertV (Stufe 3). Bei einer einfachen
           oder erweiterten Marktpreisindikation liefen sie trotzdem
           ueber den Bildschirm und standen im trace des JSON-Exports.

           Die Sperre weiter unten (Stufe < 3 -> cross_check verworfen)
           greift hier nicht: sie sitzt am Ergebnis, nicht am
           Fortschrittstext. Unterhalb von Stufe 3 wird jetzt nur noch
           gemeldet, DASS die Parameter geholt wurden - nicht welche. */
        var _st = Number(ref.wert_stufe) || 1;
        if (_st >= 3) {
          step('wertparameter: LZS ' + _lzs.wert + ' % (Stufe ' + _lzs.stufe + ')'
               + (_bw && _bw.vollstaendig ? ', Bodenwert ' + _bw.wert + ' EUR' : ', kein Bodenwert')
               /* v3206 · warum der Registersatz nicht griff (nur Protokoll, nie Nutztext) */
               + (_lzs.rueckfrage ? ' | Register: ' + _lzs.rueckfrage.grund + (_lzs.rueckfrage.fehlt ? ' fehlt ' + _lzs.rueckfrage.fehlt : '')
                  + (_lzs.rueckfrage.hinweis ? ' - ' + String(_lzs.rueckfrage.hinweis).slice(0, 300) : '') : ''));
        } else {
          step('wertparameter: geladen (Stufe ' + _lzs.stufe + ')');
        }
      }
    } catch (e) {
      step('wertparameter: nicht verfuegbar (' + (e && e.message ? e.message : 'Fehler') + ')');
    }

    /* WKIGEG-1 · Zweitmeinung. Nur wenn ausdruecklich eingeschaltet. */
    let _kiGegen = null;

    // 6b) Sachwert/Ertragswert-Quercheck (reine Rechnung, keine API-Kosten)
    /* ═══ v1320 · Erbbaurecht im Bericht ═══════════════════════════════
       Marcels Frage: "funktioniert die erbpacht jetzt in jedem
       marktbericht unter marktbewertung?"

       Bis heute nicht. Der Bericht rechnete einen Marktwert aus
       Vergleichsangeboten - und die sind Volleigentum, weil GeoMap den
       Parameter gar nicht kennt (gemessen: 400 "Unrecognized field" fuer
       jede Schreibweise). An einem Erbbaurechts-Objekt stand damit eine
       Zahl im Bericht, die um 5 bis 50 Prozent daneben lag, ohne dass
       irgendwo ein Hinweis darauf stand.

       Der Abschlag wird HIER gerechnet, nicht in der Bewertung selbst:
       `valuation` bleibt der Volleigentumswert (das ist er, und so wird
       er auch gemeldet), der Abschlag steht als eigene Groesse daneben.
       Wer beides sieht, versteht den Unterschied; wer nur eine gekuerzte
       Zahl sieht, fragt sich, warum sie so niedrig ist.

       Der Bodenwert kommt aus derselben Quelle wie ueberall im Bericht -
       BORIS oder die Nutzereingabe, mal Flaeche. Fehlt er, fehlt auch der
       Abschlag: kein Verfahren rechnet halb. */
    let erbbau = null;
    let erbbauMpi = null;   /* v5300h2 · Marktpreisindikation im Erbbaurecht (Marcel 30.11.2026) */
    let _erbEin = null, _erbZinsSatz = null;   /* v5300h2 · fuer die zweite Rechnung am fuehrenden Verfahren */
    let _erbZinsWeg = null;   /* v6790 · ohne oertlichen Satz und ohne eigene Angabe: der Weg zum zustaendigen Ausschuss */
    /* v6790 · Weg-Satz und Kennzeichnung an ein Erbbau-Ergebnis haengen, wenn der angemessene Satz NICHT aus dem
       Register oder der eigenen Angabe kommt (hilfsweise Liegenschaftszins oder fehlend). Ueberschreibt nichts. */
    const _erbWegAnhaengen = (r) => {
      if (!r || !_erbZinsWeg) return r;
      const a = r.annahmen || (r.annahmen = {});
      const _h = a.zinssatzAngemessenHerkunft;
      const _fehlt = Array.isArray(r.fehlt) && r.fehlt.includes('zinssatz_angemessen');
      if ((_h !== 'liegenschaftszins' && !_fehlt) || a.zinsWeg) return r;   /* a.zinsWeg: schon angehaengt (flache Kopie teilt annahmen) */
      a.zinsWeg = _erbZinsWeg;
      if (!a.zinsAusschuss && _erbZinsWeg.stelle) a.zinsAusschuss = _erbZinsWeg.stelle;
      if (Array.isArray(r.hinweise)) {
        r.hinweise.push('Der angemessene Erbbauzinssatz für diesen Ort fehlt im Register. Wo veröffentlicht, steht er im '
          + 'Grundstücksmarktbericht: ' + (_erbZinsWeg.stelle || 'zuständiger Gutachterausschuss')
          + (_erbZinsWeg.url ? ', ' + _erbZinsWeg.url : '') + '. Als eigene Angabe im Reiter Objekt eingetragen, rechnet der Bericht damit.');
      }
      return r;
    };
    if (ref && ref.leasehold) {
      try {
        /* Bodenwert: Bodenrichtwert mal Flaeche, bei einer ETW auf den
           Miteigentumsanteil heruntergerechnet. Ohne den MEA faellt der
           Bodenwert um den Faktor der Einheitenzahl zu hoch aus - und mit
           ihm der ganze Abschlag. Der Bodenrichtwert kommt aus BORIS oder,
           wenn der nichts liefert, aus der Nutzereingabe. */
        const _brwSqm = (landValue && landValue.available && Number(landValue.value_sqm) > 0)
          ? Number(landValue.value_sqm)
          : (Number(ref.land_value_manual) > 0 ? Number(ref.land_value_manual) : null);
        const _anteil = (Number(ref.mea_pct) > 0 && Number(ref.mea_pct) <= 100) ? Number(ref.mea_pct) / 100 : 1;
        const _bwGesamt = (_brwSqm != null && Number(ref.plot_area) > 0)
          ? _brwSqm * Number(ref.plot_area) * _anteil : null;
        /* ═══ Der ANGEMESSENE Erbbauzins kommt amtlich, wo es ihn gibt ═════
           § 50 Abs. 3 ImmoWertV verlangt den Zinssatz, der "bei Neubestellung
           von Erbbaurechten der betroffenen Grundstuecksart am
           Wertermittlungsstichtag im gewoehnlichen Geschaeftsverkehr
           ueblich" ist. Eine bundesweite Marktmitte von 3,5 % ist dafuer
           nur der Notnagel.

           Das Register fuehrt 15 oertliche Erbbauzinssaetze (gemessen im
           Betrieb: "erbbauzinssatz=15"), Gemeindemittel aus ausgewerteten
           Kauffaellen, mit eigenem Modellvermerk. Wo einer vorliegt, gilt
           er - mit seinem Hinweis, denn er ist ausdruecklich KEIN vom
           Gutachterausschuss abgeleiteter Modellparameter. Wer damit
           bewertet, muss es begruenden; also sagen wir, woher er kommt.

           Modellkonformitaet ist das Leitprinzip: wo die Quelle endet,
           endet die Rechnung, und jede Zahl traegt ihre Herkunft. */
        let _zinsAmtlich = null, _zinsQuelle = null, _zinsHinweis = null, _zinsAusschuss = null;
        try {
          const _gAgs = (macroBundle && macroBundle.agsInfo && macroBundle.agsInfo.gemeinde_ags) || null;
          const _kAgs = (macroBundle && macroBundle.agsInfo && macroBundle.agsInfo.kreis_ags) || null;
          const _tref = _gAgs ? findeKennzahl('erbbauzinssatz', _gAgs)
                    : (_kAgs ? findeKennzahl('erbbauzinssatz', _kAgs) : []);
          const _e = (_tref && _tref.length) ? _tref[0] : null;
          if (_e && _e.formel && _e.formel.form === 'konstante' && Number(_e.formel.wert) > 0) {
            _zinsAmtlich = Number(_e.formel.wert);
            _zinsQuelle = _e.formel.bezeichnung || 'oertlicher Erbbauzinssatz';
            _zinsHinweis = _e.formel.hinweis || null;
            _zinsAusschuss = _e.gaa_name || null;   /* v5340e4 */
          }
        } catch (e) { /* ohne amtlichen Satz rechnet die Vorgabe weiter */ }
        /* v3175 · eigene Angabe des Nutzers geht vor (wie bei Zins, Faktor und UK) - die App
           rechnet damit, der Bericht darf nicht still eine andere Zahl nehmen. */
        let _zinsEigen = false;
        if (ref.leasehold_rate_pct != null && ref.leasehold_rate_pct > 0) {
          _zinsAmtlich = ref.leasehold_rate_pct; _zinsQuelle = 'eigene Angabe'; _zinsHinweis = null; _zinsEigen = true;
        }
        /* v6790 · keine Vorgabe 3,5 % mehr (Marcel 08.12.2026). Ohne Satz: Weg zum zustaendigen Ausschuss. */
        if (_zinsAmtlich == null) {
          try {
            const _wAgs = (macroBundle && macroBundle.agsInfo && macroBundle.agsInfo.gemeinde_ags) || (p && p.ags) || ref.ags || null;
            const _q = _wAgs ? quelleFuer(_wAgs) : null;
            _erbZinsWeg = { stelle: (_q && _q.stelle) || null, url: (_q && _q.url) || null };
          } catch (e) { _erbZinsWeg = { stelle: null, url: null }; }
        }

        const _mv = (valuation && valuation.market_value && valuation.market_value.estimated != null)
          ? valuation.market_value.estimated : null;
        const _rnd = (_wertParams && _wertParams.restnutzungsdauer != null)
          ? _wertParams.restnutzungsdauer
          : (ref.build_year ? Math.max(20, 80 - (stichtagJahr(ref) - ref.build_year)) : null);   /* v3010 */
        /* === v1342 - DEN MARKTABGELEITETEN KOEFFIZIENTEN HOLEN =========
           Liegt fuer diesen Ort und diese Objektart ein Erbbaurechts-
           koeffizient vor (v1339), geht er der Formel vor. Er stammt aus
           tatsaechlichen Kauffaellen und enthaelt, was Paragraf 50 nicht
           kennt: Vertragsbedingungen, Anpassungsklauseln, Heimfallrisiko.

           Kein Treffer heisst kein Wert - dann rechnet die Formel weiter,
           genau wie bisher. Ein Koeffizient aus einem anderen Kreis wird
           NICHT ersatzweise genommen (Paragraf 10 ImmoWertV); die Sperre
           dafuer sitzt im Register-Leser. */
        let _koeff = null, _koeffQuelle = null, _koeffSpanne = null;
        try {
          const _k = erbbauKoeffizient({
            ags: (p && p.ags) || ref.ags || null,
            objektart: ref.property_type,
            baujahr: ref.build_year || null,
          });
          if (_k && _k.verfuegbar && Number(_k.wert) > 0) {
            _koeff = Number(_k.wert);
            _koeffQuelle = _k.quelle_text || _k.ausschuss || null;
            _koeffSpanne = _k.spanne || null;
          }
        } catch (e) { /* ohne Koeffizient rechnet die Formel weiter */ }

        _erbEin = {
          volleigentum: _mv,
          bodenwert: _bwGesamt,
          restlaufzeit: ref.leasehold_years_left,
          erbbauzins: ref.leasehold_rent_year,
          objektart: ref.property_type,
          restnutzungsdauer: _rnd,
          zinssatzAngemessen: _zinsAmtlich,
          /* v5320e3 · Kapitalisierung und Abzinsung mit dem Liegenschaftszins des Berichts (ImmoWertA 50.(2).1/.5) */
          kapitalzins: (_wertParams && Number(_wertParams.lzs_pct) > 0) ? Number(_wertParams.lzs_pct) : null,
          entschaedigungPct: ref.leasehold_compensation_pct,   /* v3175: eigene Angabe, sonst § 27 ErbbauRG */
          koeffizient: _koeff,               /* v1342 */
          koeffizientQuelle: _koeffQuelle,
          koeffizientSpanne: _koeffSpanne,
        };
        erbbau = Erbbaurecht.compute(_erbEin);
        /* v5300h2 · Marcel: „die marktpreisindikation auch mit dem parameter erbpacht ausführen".
           Die Vergleichsangebote kennen kein Erbbaurecht (gemessen 11.09.2026: jede Schreibweise des
           Parameters 400 „Unrecognized field", nur Volltext als Signal). Deshalb wird die Indikation
           nach dem Abruf umgerechnet: § 50 ImmoWertV, ohne Restlaufzeit vorlaeufig ohne Bodenwert.
           Ausgewiesen als „Marktpreisindikation für Volleigentum X, im Erbbaurecht Y". */
        try {
          const _m = (erbbau && erbbau.ok) ? { ...erbbau } : Erbbaurecht.vorlaeufigOhneBodenwert(_erbEin);
          if (_m) { _m.basis = 'marktpreisindikation'; _m.volleigentum_eur = _mv != null ? Math.round(Number(_mv)) : null; erbbauMpi = _erbWegAnhaengen(_m); }
        } catch (e) { /* ohne Umrechnung bleibt die Indikation Volleigentum, mit Hinweis im Text */ }
        if (_zinsAmtlich != null) _erbZinsSatz = { wert: _zinsAmtlich, quelle: _zinsQuelle, hinweis: _zinsHinweis, eigen: _zinsEigen, ausschuss: _zinsEigen ? null : _zinsAusschuss };

        if (erbbau && erbbau.ok && _zinsAmtlich != null) {
          erbbau.annahmen.zinsQuelle = _zinsQuelle;
          erbbau.annahmen.zinsHinweis = _zinsHinweis;
          erbbau.hinweise.push(_zinsEigen
            ? `Der angemessene Erbbauzins von ${String(_zinsAmtlich).replace('.', ',')} % ist eine eigene Angabe.`
            : `Der angemessene Erbbauzins von ${_zinsAmtlich.toFixed(1).replace('.', ',')} % stammt vom Gutachterausschuss vor Ort: ${_zinsQuelle}.`);   /* v5340e4 */
        }
        step(erbbau.ok
          ? `Erbbaurecht (${erbbau.weg === 'koeffizient' ? 'Koeffizient ' + _koeff : '\u00a7 50'}): Abschlag ${Math.round(erbbau.abschlag).toLocaleString('de-DE')} EUR (${erbbau.abschlagPct.toFixed(1)} %)`
          : `Erbbaurecht: erkannt, aber nicht rechenbar (fehlt: ${erbbau.fehlt.join(', ')})`);
      } catch (e) {
        step('erbbaurecht: fehler ' + e.message);
        erbbau = null;
      }
    }

    /* v3343 · VERGLEICHSMIETE DER WOHNUNG als Anker der Marktueblichkeit (lib/mietanker.js): Mietspiegel-
       Werte der Gemeinde, sonst die DealPilot-Naeherung aus den Zensus-Zeilen der Gemeinde. Nur Dateien und
       eigene Tabelle (mb.zensus_werte), kein kostenpflichtiger Abruf. */
    if (_wertParams) {
      try { _wertParams.vergleichsmiete_kontext = await vergleichsmieteKontext(ref); }
      catch (e) { step('vergleichsmiete: fehler ' + e.message); }
    }
    let crossCheck = CrossCheckService.compute(ref, landValue, rent, valuation, _wertParams);
    /* v5450a2 · Wunsch Portfolio-Strategie: der Angebotswert geht als eigenes Feld mit, auch neben einem amtlichen
       Wert (lib/angebotswert_ausgabe.js). Keine neue Rechnung, kein Abruf - das fuehrende Verfahren bleibt. */
    try { if (crossCheck) crossCheck.angebotswert = angebotswertAusBericht({ crossCheck, valuation, ref, sale }); }
    catch (e) { step('angebotswert: fehler ' + e.message); }
    /* === v5300h2 · ERBBAURECHT AM FUEHRENDEN VERFAHREN (Marcel 30.11.2026, Habighorst 17) ===
       Die erste Rechnung oben steht an der Marktpreisindikation, weil der Quercheck dort noch nicht
       gerechnet ist. Massgeblich ist aber der Wert des fiktiven Volleigentums aus dem FUEHRENDEN
       Verfahren (Sach-, Ertrags- oder Vergleichswert), mit dem Bodenwert, der in ihm steckt. Liegt er
       vor, wird hier neu gerechnet. Fehlt die Restlaufzeit, gilt der vorlaeufige Weg ohne Bodenwert
       (lib/erbbaurecht.js vorlaeufigOhneBodenwert), mit Hinweis statt stiller Volleigentumszahl. */
    if (ref && ref.leasehold && _erbEin) {
      try {
        const _vf = Erbbaurecht.volleigentumAusQuercheck(crossCheck);
        /* der Bodenwert, der im Verfahren steckt: _wertParams.bodenwert (crossCheck.bodenwert wird erst
           weiter unten daraus gebaut), sonst der des Sachwerts. Gemessen an Bericht 624: ohne diese Zeile
           rechnete das Erbbaurecht mit 125 x 750 = 93.750 statt dem angepassten 91.598 EUR. */
        const _bwP = _wertParams && _wertParams.bodenwert;
        const _bwCc = (_bwP && _bwP.vollstaendig !== false && Number(_bwP.wert) >= 0) ? Number(_bwP.wert)
          : (crossCheck && crossCheck.sachwert && Number(crossCheck.sachwert.bodenwert_eur) >= 0 ? Number(crossCheck.sachwert.bodenwert_eur) : null);
        const _ein2 = { ..._erbEin };
        /* dieselbe Bodenwert-Korrektur fuer die Marktpreisindikation im Erbbaurecht (Bericht 626: 93.750 statt 91.598) */
        if (_bwCc != null && erbbauMpi) {
          try {
            const _einM = { ..._erbEin, bodenwert: _bwCc, kapitalzins: (crossCheck && crossCheck.ertragswert && Number(crossCheck.ertragswert.lzs_pct) > 0) ? Number(crossCheck.ertragswert.lzs_pct) : _erbEin.kapitalzins };   /* v5320e3 */
            const _c = Erbbaurecht.compute(_einM);
            const _m = (_c && _c.ok) ? _c : Erbbaurecht.vorlaeufigOhneBodenwert(_einM);
            if (_m) { _m.basis = 'marktpreisindikation'; _m.volleigentum_eur = erbbauMpi.volleigentum_eur; erbbauMpi = _erbWegAnhaengen(_m); }
          } catch (e) { /* bleibt die erste Rechnung */ }
        }
        if (_vf) _ein2.volleigentum = _vf.wert;
        if (_bwCc != null) _ein2.bodenwert = _bwCc;
        /* v5320e3 · der Liegenschaftszins, mit dem der Ertragswert tatsaechlich gerechnet ist (objektspezifisch angepasst, § 33) */
        const _lzEw = crossCheck && crossCheck.ertragswert && Number(crossCheck.ertragswert.lzs_pct) > 0 ? Number(crossCheck.ertragswert.lzs_pct) : null;
        if (_lzEw != null) _ein2.kapitalzins = _lzEw;
        /* v5320e3 · Marcel 30.11.2026 zur Bewertungsfrage: „so wie es richtig ist". Kapitalisiert und abgezinst
           wird mit dem Liegenschaftszins des Berichts (ImmoWertA 50.(2).1 und 50.(2).5). Liegt kein oertlicher
           angemessener Erbbauzinssatz vor, gilt hilfsweise derselbe Liegenschaftszins (ImmoWertA 50.1). Damit
           passen beide Saetze zueinander, und die Bodenwertverzinsung kann den Bodenwert nicht uebersteigen.
           Vorher (bis v5300h2) § 193 Abs. 4 BewG, also Steuerbewertung, und 3,5 % Marktmitte. Herleitung und
           Fundstellen: Dateien/Konzepte/Erbbaurecht-Bewertung-2026-11-30.md */
        let _e2 = Erbbaurecht.compute(_ein2);
        if (_e2 && _e2.ok) {
          const _lzT = String(_e2.annahmen.kapitalzins).replace('.', ',');
          _e2.annahmen.kapitalzinsQuelle = _e2.annahmen.kapitalzinsHerkunft === 'liegenschaftszins'
            ? 'Liegenschaftszins des Berichts' : 'Näherung nach § 193 Abs. 4 BewG, kein Liegenschaftszins verfügbar';
          _e2.hinweise.push('Kapitalisiert und abgezinst mit ' + _lzT + ' % (' + _e2.annahmen.kapitalzinsQuelle + ').');
          if (_e2.annahmen.zinssatzAngemessenHerkunft === 'liegenschaftszins') {
            _e2.hinweise.push('Für diesen Ort ist kein angemessener Erbbauzinssatz veröffentlicht. Angesetzt ist hilfsweise der Liegenschaftszins von '
              + _lzT + ' %. Ein örtlicher Erbbauzinssatz des Gutachterausschusses rechnet genauer.');
          }
          if (_e2.weg !== 'koeffizient') _e2.hinweise.push('Finanzmathematischer Wert nach § 50 ImmoWertV ohne Marktanpassung, '
            + 'weil für diesen Ort weder ein Erbbaurechtsfaktor noch ein Erbbaurechtskoeffizient des Gutachterausschusses vorliegt.');
        }
        if (_e2 && _e2.ok && _erbZinsSatz) {
          _e2.annahmen.zinsQuelle = _erbZinsSatz.quelle;
          _e2.annahmen.zinsHinweis = _erbZinsSatz.hinweis;
          if (_erbZinsSatz.ausschuss) _e2.annahmen.zinsAusschuss = _erbZinsSatz.ausschuss;   /* v5340e4 */
          _e2.hinweise.push(_erbZinsSatz.eigen
            ? 'Der angemessene Erbbauzins von ' + String(_erbZinsSatz.wert).replace('.', ',') + ' % ist eine eigene Angabe.'
            : 'Der angemessene Erbbauzins von ' + Number(_erbZinsSatz.wert).toFixed(1).replace('.', ',') + ' % stammt vom Gutachterausschuss vor Ort: ' + _erbZinsSatz.quelle + '.');   /* v5340e4 */
        }
        if (!(_e2 && _e2.ok)) _e2 = Erbbaurecht.vorlaeufigOhneBodenwert(_ein2) || _e2;
        if (_e2) {
          _erbWegAnhaengen(_e2);   /* v6790 */
          _e2.basis = _vf ? _vf.basis : 'marktpreisindikation';
          _e2.volleigentum_eur = _ein2.volleigentum != null ? Math.round(Number(_ein2.volleigentum)) : null;
          erbbau = _e2;
          if (crossCheck) crossCheck.erbbaurecht = _e2;
          step(_e2.ok
            ? 'Erbbaurecht am ' + _e2.basis + ': ' + (_e2.vorlaeufig ? 'vorlaeufig ohne Bodenwert' : (_e2.weg === 'koeffizient' ? 'Koeffizient' : 'Paragraf 50')) + ', Wert ' + Math.round(_e2.erbbaurechtswert).toLocaleString('de-DE') + ' EUR'
            : 'Erbbaurecht am fuehrenden Verfahren: nicht rechenbar (fehlt: ' + (_e2.fehlt || []).join(', ') + ')');
        }
      } catch (e) { step('erbbaurecht (fuehrend): fehler ' + e.message); }
    }
    /* v2988 · Sanierungskosten: welche Regel gilt - im Bericht offen, nicht still */
    try {
      if (crossCheck && ref.san_status) {
        crossCheck.sanierung = ref.san_status;
        if (Array.isArray(crossCheck.notes)) {
          const _sn = ref.san_status.hinweis || null;
          if (_sn && crossCheck.notes.indexOf(_sn) < 0) crossCheck.notes.push(_sn);
        }
      }
    } catch (e) { /* nur Auskunft */ }
    /* v2430 · Nur-Wert-Lauf endet hier: ref, Parameter und Quercheck samt der
       (nicht aufzaehlbaren) Ertragswert-Eingabe gehen an PotenzialService. */
    if (NUR_WERT) {
      step('nur-wert-basis: Ende nach dem Quercheck');
      return { nur_wert_basis: true, ref, wert_params: _wertParams, cross_check: crossCheck,
        lat: Number.isFinite(Number(lat)) ? Number(lat) : null, lon: Number.isFinite(Number(lon)) ? Number(lon) : null,   /* v3200c · Immobilienrichtwert je Wohnung (Aufteilerwert) */
        ertragswert_eingabe: (crossCheck && crossCheck._ertragswertEingabe) || null,
        /* v2988 · Miete nach Modernisierung im Zielbild: Eingabe und Ergebnis der Mietpreisuebersicht */
        amtliche_miete: _amtMiete || null, amtliche_miete_eingabe: _amtMieteEin || null,
        land_value: landValue ? { available: !!landValue.available, value_sqm: landValue.value_sqm ?? null } : null,
        /* v2541 · Marktpreisindikation je Stufe/Wohnung (PotenzialService): die Indikation
           des Bestands samt Gegenprobe und die Marktdaten, aus denen sie entsteht -
           bis v2540 lief ValuationService hier mit und das Ergebnis wurde verworfen. */
        valuation: valuation || null, sale: sale || null, rent: rent || null, land_value_roh: landValue || null,
        trace, took_ms: Date.now() - t0 };
    }

    /* v2241 · UNBEBAUTES GRUNDSTUECK: der Wert IST der Bodenwert.
       Er kommt aus demselben Kern wie in Ertrags- und Sachwert
       (ErtragswertService.bodenwert: Flaeche x Bodenrichtwert, Anpassung,
       Erschliessungsbeitrag) — hier wird nichts neu gerechnet, nur als
       Ergebnis ausgewiesen. Er steht in `valuation`, weil die Karte auf
       jeder Stufe dort liest; auf Stufe 1 und 2 ist er die
       Marktpreisindikation, und der Rechenweg ist eine Zeile lang. */
    if (istGrundstueck(ref.property_type)) {
      try {
        ValuationService.grundstueck(valuation, (_wertParams && _wertParams.bodenwert) || null, landValue, ref);
        step('grundstueck: ' + (valuation.market_value && valuation.market_value.estimated != null
          ? 'Bodenwert ' + valuation.market_value.estimated + ' EUR' : 'kein Bodenwert ('
            + ((valuation.vergleichswert_gesperrt && valuation.vergleichswert_gesperrt.grund) || '?') + ')'));
      } catch (e) { step('grundstueck: fehler ' + String(e.message).slice(0, 60)); }
    }

    /* v1141b · Der Bodenwert-Rechenweg blieb im Backend liegen.
     * `ErtragswertService.bodenwert()` protokolliert jeden Schritt in
     * `schritte` — Fläche × Bodenrichtwert, Größenanpassung, Zuschnitt,
     * Erschließungsbeitrag, Miteigentumsanteil. Ausgeliefert wurde davon
     * nichts: `_wertParams` ist eine INTERNE Struktur, `crossCheck` gibt
     * nur ausgewählte Felder heraus. Im ganzen Antwortbaum kam `schritte`
     * kein einziges Mal vor (gemessen 2026-08-12).
     *
     * Genau an diesem Wert hing der v1140-Fehler. Sein Weg gehört deshalb
     * sichtbar in die Ansicht — nicht nur ins PDF. Nur Lesefelder, keine
     * Rechnung: der Bodenwert bleibt, was er ist. */
    if (crossCheck && _wertParams && _wertParams.bodenwert) {
      const _b = _wertParams.bodenwert;
      crossCheck.bodenwert = {
        wert: _b.wert,
        wert_rentierlich: _b.wert_rentierlich,
        bodenwert_gesamt: _b.bodenwert_gesamt,
        vollstaendig: !!_b.vollstaendig,
        schritte: Array.isArray(_b.schritte) ? _b.schritte : [],
        hinweise: Array.isArray(_b.hinweise) ? _b.hinweise : [],
        /* v2987 · die angewandte Umrechnung Grundstücksgröße als Zahl (vorher nur im Text der
           Schritte, z. B. „250 €/m² × 1 / 1,008"). Der Reiter Objekt zeigt sie (Verlauf uk_*). */
        flaechenaufteilung: (_b.flaechenaufteilung && _b.flaechenaufteilung.koeffizient_angewandt) ? {
          koeffizient_bauland: _b.flaechenaufteilung.koeffizient_bauland,
          koeffizient_bezugsgroesse: _b.flaechenaufteilung.koeffizient_bezugsgroesse,
          bezugsgroesse_qm: _b.flaechenaufteilung.bezugsgroesse_qm != null ? _b.flaechenaufteilung.bezugsgroesse_qm : null,
          bodenwert_eur_qm: _b.flaechenaufteilung.bodenwert_eur_qm,
          quelle_art: _b.flaechenaufteilung.quelle_art || _b.flaechenaufteilung.quelle || null,
        } : null,
      };
    }

    /* v1435 · Backlog v22 Punkt 7 — DAS DOKUMENT ENTSPRICHT DEM GEBUCHTEN UMFANG.
     * Marcel: „keinen Sachwert und keinen Ertragswert auf dem Dokument
     * ausweisen, wenn der Kunde lediglich eine Marktpreisindikation erworben
     * hat." Stufe 1 und 2 sind Marktpreisindikationen; Boden-, Ertrags- und
     * Sachwert verspricht erst Stufe 3 (mb-stufen.js WAS[3]).
     *
     * Bisher lief der Quercheck auf jeder Stufe und ging vollstaendig in den
     * Bericht — Web-Ansicht, PDF-Rechenweg und KI-Fliesstext. Die Sperre steht
     * HIER, vor dem Payload, damit sie alle Ausgabewege auf einmal trifft und
     * die Werte auch ueber die API nicht herauskommen. Gerechnet wird intern
     * weiter nichts damit; die Marktpreisindikation kommt aus valuation.
     *
     * Quellennachweis faellt mit: genannt wird nur, was im Bericht steckt. */
    const _stufe = Number(ref.wert_stufe) || 1;
    /* v3944 · Einzel-Check (Marcel 22.11.2026 „Vergleichsmieten angeben“): VOR der Sperre nur die
       Vergleichsmiete aus dem Quercheck herausnehmen (lib/vergleichsmiete_auszug.js), dieselbe Zahl wie
       Stufe 3. Nur auf ausdruecklichen Wunsch des Aufrufers (opts.vergleichsmiete, Route /reports/einzelcheck),
       nicht im Payload: sie geht weder in den KI-Text noch in eine Ablage. */
    let _vglAuszug = null;
    if (opts && opts.vergleichsmiete) {
      try { _vglAuszug = vergleichsmieteAuszug(crossCheck); } catch (e) { _vglAuszug = { verfuegbar: false, grund: 'fehler' }; }
      /* einzelcheck-9 · Obergrenzen der Wohnung wie die App (lib/mietanker.js zielMaximum, Investorensicht) */
      if (_vglAuszug && _vglAuszug.verfuegbar) { try { _vglAuszug.ziel = zielAusAuszug(_vglAuszug, _mpbFuer(ref.ags), ref.build_year); } catch (e) { _vglAuszug.ziel = null; } }
      step('vergleichsmiete (Auszug): ' + (_vglAuszug.verfuegbar ? _vglAuszug.qm + ' EUR/m2 (' + _vglAuszug.art + ')' : 'keine (' + _vglAuszug.grund + ')'));
    }
    if (_stufe < 3) {
      crossCheck = {
        available: false,
        nicht_im_umfang: true,
        stufe: _stufe,
        grund: 'Boden-, Ertrags- und Sachwert gehören zur Wertermittlung nach ImmoWertV (Stufe 3) '
          + 'und sind in dieser Marktpreisindikation nicht enthalten.',
      };
      step('quercheck: nicht im Umfang (Stufe ' + _stufe + ')');
      /* v5300h2 · unter Stufe 3 kein Erbbaurecht am Sachwert (der waere sonst durch die Hintertuer im Bericht) */
      if (erbbau && erbbau.basis && erbbau.basis !== 'marktpreisindikation') erbbau = erbbauMpi;
    }
    /* v3175 · PLZ-Abweichung beim Geocoding sichtbar machen (Bewertung und Quercheck) */
    if (_plzHinweis) {
      ref.adresse_hinweis = _plzHinweis;
      try {
        if (valuation && Array.isArray(valuation.notes)) valuation.notes.unshift(_plzHinweis);
        if (crossCheck && Array.isArray(crossCheck.notes)) crossCheck.notes.unshift(_plzHinweis);
      } catch (e) { /* nur Auskunft */ }
    }

    /* WKIGEG-3 · Zweitmeinung einholen, wenn eingeschaltet. Faellt sie aus,
     * laeuft der Bericht unveraendert weiter — sie ist eine Probe, kein
     * Bestandteil der Rechnung. */
    if (String(process.env.KI_GEGENRECHNUNG || '0') === '1' && !crossCheck.nicht_im_umfang) {
      try {
        const _ein = KiGegenrechnungService.baueEingabe(ref, landValue, sale, rent, _wertParams);
        _kiGegen = await KiGegenrechnungService.rechne(_ein, crossCheck);
        const _v = _kiGegen && _kiGegen.vergleich;
        step('ki-gegenrechnung: ' + (_kiGegen && _kiGegen.verfuegbar
          ? ((_v && _v.auffaellige && _v.auffaellige.length)
              ? 'Abweichung bei ' + _v.auffaellige.join(', ')
              : 'deckungsgleich')
          : (_kiGegen ? _kiGegen.grund : 'kein Ergebnis')));
      } catch (e) {
        step('ki-gegenrechnung: fehlgeschlagen (' + String(e.message).slice(0, 60) + ')');
      }
    }
    if (crossCheck.available) {
      const c = crossCheck.comparison;
      step(`quercheck: Vergleich ${c.vergleichswert_eur ?? '–'} / Sachwert ${c.sachwert_eur ?? '–'} / Ertrag ${c.ertragswert_eur ?? '–'}${c.spread_pct != null ? ' (Spread ' + c.spread_pct + '%)' : ''}`);
    }

    // 7) Deal-Score
    /* v1197 · Die `?? 0` sind hier RAUS. Sie haben `null` in eine Zahl
       verwandelt, bevor dealScore() ueberhaupt die Chance hatte, den
       fehlenden Wert als fehlend zu behandeln — zwei Guertel um dieselbe
       falsche Hose. Beim Preisabschlag war die 0 harmlos (dort ist sie der
       neutrale Punkt der Formel), bei der Bruttorendite nicht: ein Objekt
       ohne Kaufpreis bekam 0 von 100 statt „unbekannt". */
    const deal = ScoringService.dealScore({
      discountPct: valuation.market_value?.discount_to_market_pct ?? null,
      grossYieldPct: valuation.yield?.gross_yield_pct ?? null,
      macroScore: macro.score,
      microScore: micro.score,
      rentTrendPct: insights && insights.series ? insights.series.rent_cagr_pct : null,
      riskScore: sale.confidence != null ? 0.4 + sale.confidence * 0.5 : 0.6,
    });

    // 7b) DealScore-Anzeige: echten DealPilot DealScore 2 bei .dpkt bevorzugen, sonst vereinfacht.
    const dpDs2 = dealpilotMeta ? (dealpilotMeta.ds2_score != null ? dealpilotMeta.ds2_score : dealpilotMeta.score) : null;
    const hasFinKpis = dealpilotMeta && dealpilotMeta.dscr != null && dealpilotMeta.ltv_pct != null;
    const dealscoreMeta = (dpDs2 != null)
      ? { value: Math.round(dpDs2), source: 'DealPilot DealScore 2', simplified: false,
          kpis_complete: !!hasFinKpis,
          kpis: { dscr: dealpilotMeta.dscr, ltv_pct: dealpilotMeta.ltv_pct, cashflow_monthly: dealpilotMeta.cashflow_monthly },
          market_score: deal.score }
      : { value: deal.score, source: 'Marktbericht-Score (vereinfacht)', simplified: true,
          note: 'Vereinfachter Score ohne Finanzierungsdaten (Zins, Tilgung, EK, DSCR). Für den vollen DealScore 2 ein DealPilot-Objekt (.dpkt) laden.',
          market_score: deal.score };

    /* v6120 · Marcel 04.12.2026: nur das fuehrende und das stuetzende Verfahren. Das dritte bleibt intern
       (intern_verfahren: Beleihungswert, Gegenrechnung), es geht nicht in Ausgabe und KI-Text. */
    try { if (crossCheck && !crossCheck.nicht_im_umfang) zweiVerfahren(crossCheck); } catch (e) { step('zwei-verfahren: fehler ' + e.message); }

    // 8) Payload für KI / JSON-Ausgabe
    const payload = {
      /* v1211-plausi · Die Plausibilitaetspruefung des Formulars (_mbCheckup)
       * erkannte am 03.09.2026 "Kaltmiete 1,00 EUR/m2 — ungewoehnlich niedrig",
       * zeigte es im Dialog, und danach war der Befund weg. Das Modell bekam
       * monthly_net_rent: 100 ohne Vorbehalt und baute daraus eine
       * Renditeaussage. Die Warnungen gehen jetzt DURCH — in den Prompt und
       * ins PDF. Kein Array, kein Feld: ein sauberer Datensatz bleibt sauber. */
      plausibilitaet: (Array.isArray(input.plausibilitaet) && input.plausibilitaet.length)
        ? input.plausibilitaet.map(String).slice(0, 12) : undefined,
      ref,
      address: { ...(geo?.components || {}), formatted: geo?.formatted, lat, lon,
                 city: geo?.components?.city, postcode: geo?.components?.postcode },
      object_image: (geoEnabled() && lat != null && lon != null)
        ? `/api/v1/marktbericht/static-map?lat=${lat}&lon=${lon}` : null,
      sale, rent, micro, macro,
      /* v2510 · die Makro-ROHWERTE mit Ebene, Jahr und Tabelle - bisher
         standen nur die Teilscores im Bericht. Und die Namensnennung der
         Regionaldatenbank (dl-de/by-2-0), nur wenn ein Wert drinsteckt. */
      makro_kennzahlen: _makroKz,
      quellen_nachweis_markt: [].concat((_makroKz && _makroKz.quellennachweis) ? [_makroKz.quellennachweis] : [],
        /* v5090 · GeoMap-AGB Ziff. 7.2c/7.3c: Ergebnisse an Dritte nur mit „© by RealEstatePilot“.
           Nur wenn Angebotsdaten dieses Anbieters im Bericht stecken; im Fließtext bleibt er ungenannt. */
        ([sale, rent].some((x) => x && x.datenherkunft === 'geomap' && !x.enthaelt_demodaten)
          || (geomapEnabled() && (insights || marktkontext)))
          ? [{ vermerk: '© by RealEstatePilot', kennzahlen: ['Angebotspreise und Angebotsmieten am Markt'], lizenz: '', urls: [] }] : []),
        /* WETIK-1 · Herkunft der Wertermittlungsparameter im Klartext.
       * A/B sind amtlich, C/D/E sind indikativ — das muss im Bericht und
       * im PDF stehen, nicht nur als Buchstabe im Datensatz. */
      wertermittlung_herkunft: (function () {
        var st = (_wertParams && _wertParams.lzs_stufe) || 'D';
        var e = { A: ['amtlich', 'amtlicher Wert des zustaendigen Gutachterausschusses', false],
                  B: ['amtlich, regional', 'amtlicher Wert auf Landesebene', false],
                  C: ['indikativ, marktabgeleitet', 'aus dem regionalen Marktgeschehen zurueckgerechnet', true],
                  /* v2401 · Stufe N zwischen C und D */
                  N: [(_wertParams && _wertParams.lzs_formel && _wertParams.lzs_formel.weg === 'landesmittel') ? 'DealPilot-Landesmittel (N)' : 'abgeleitet aus der DealPilot-Formel (N)', 'aus den amtlichen Liegenschaftszinssaetzen der Gutachterausschuesse abgeleitet, nicht amtlich', true],
                  D: ['indikativ, gesetzlicher Auffangwert', 'nach § 256 BewG, nicht marktabgeleitet', true],
                  E: ['eigene Angabe', 'vom Nutzer gesetzt', true] }[st]
                || ['indikativ', 'Herkunft nicht bestimmbar', true];
        /* v2381 · Ein Rueckfallwert ist nie „amtlich" - auch wenn er aus der
           Tabelle des Ausschusses stammt, ist er nicht der objektgenaue Satz. */
        if (_wertParams && _wertParams.lzs_rueckfrage && !_wertParams.lzs_aus_register && (st === 'A' || st === 'B')) {
          e = ['indikativ, Rückfallwert', 'Satz des Gutachterausschusses, aber nicht objektgenau zugeordnet', true];
        }
        /* v2390 · Die Tabelle oben ist nur noch der Rueckfall fuer alte
           Datensaetze. Es gilt die HERKUNFT des Werts (WPS.zinsHerkunft) -
           sie unterscheidet Register-C (amtlich, duenne Datenbasis) vom
           Nachbarwert und vom Landeswert, was der Buchstabe nicht kann. */
        var _zh = (_wertParams && _wertParams.lzs_zins_herkunft) || null;
        if (_zh) e = [_zh.etikett, _zh.klartext, !!_zh.indikativ];
        /* v1099b-WQL · Der Weg zur Quelle geht auch an den BILDSCHIRM.
         * Im PDF steht er seit v1099; die Web-Ansicht las `wertermittlung_
         * herkunft` und hatte das Feld nicht. Ein Link, den nur das PDF
         * zeigt, erreicht den halben Weg. */
        var _qlnk = null;
        try {
          var _qa = (_wertParams && _wertParams.lzs_quelle_link) || null;
          if (!_qa) {
            var _q2 = quelleFuer((ref && ref.ags) || null);
            if (_q2) _qa = Object.assign({}, _q2, { satz: quellenSatz(_q2, 'liegenschaftszinssatz') });
          }
          _qlnk = _qa;
        } catch (e) { _qlnk = null; }
        return { stufe: st, kurz: e[0], lang: e[1], indikativ: e[2],
                 /* v2390 · unter A: woher, dass es genauer geht, und wie */
                 ebene: _zh ? _zh.ebene : null, unter_a: _zh ? !!_zh.unter_a : null,
                 weg: _zh ? _zh.weg : null,
                 ertragswert_hinweis: _zh ? _zh.ertragswert_hinweis : null,
                 liegenschaftszins_pct: _wertParams ? _wertParams.lzs_pct : null,
                 quelle: _wertParams ? _wertParams.lzs_quelle : null,
                 quelle_link: _qlnk };

      })(),
    /* WKIGEG-2 · Zweitmeinung im Bericht, klar getrennt vom Ergebnis. */
      ki_gegenrechnung: _kiGegen,
      /* WSEED-5 · Herkunft der Marktdaten, gezaehlt statt behauptet.
       * Bisher trug der Bericht keine Angabe dazu — ein Bericht aus echten
       * GeoMap-Daten sah aus wie einer aus dem Fallback, und der Fallback
       * konnte erfundene Seed-Zeilen enthalten. */
      datenherkunft: (sale && sale.datenherkunft) || (rent && rent.datenherkunft) || 'keine',
      enthaelt_demodaten: !!((sale && sale.enthaelt_demodaten) || (rent && rent.enthaelt_demodaten)),
      datenquellen: Object.assign({}, (sale && sale.quellen) || {}, (rent && rent.quellen) || {}),
      land_value: landValue,
      /* v3043 · Marcel 29.10.2026: die Zensus-Miete im Bericht fortgeschrieben zeigen (Index der
         Nettokaltmieten zum Stichtag, wie im Ertragswert seit v2993). Nur die MIETE - Leerstand,
         Eigentümerquote und Baualter haben keine Fortschreibung und bleiben beim 15.05.2022. */
      zensus: zensusMitFortschreibung(zensus, stichtagVon(ref).datum),   // Zensus 2022: Leerstand/Eigentuemerquote/Ø-Miete
      valuation,
      cross_check: crossCheck,   // Sachwert/Ertragswert-Quercheck (vereinfacht, indikativ)
      deal_score: deal,
      dealscore_meta: dealscoreMeta,
      assessment,            // jetzt aus echten APIs abgeleitet (oder null)
      assessment_stufen: Object.keys(assessmentStufen).length ? assessmentStufen : null,   /* v2518 */
      /* v1851 · die Lage-Einschätzung des NUTZERS — getrennt von `assessment`,
         getrennt beschriftet. Sie ersetzt keine Messung, sie steht daneben. */
      nutzer_einschaetzung: nutzerEinschaetzung,
      market_history: insights ? insights.series : null,   // Preis-/Mietreihe für Chart
      market_dynamics: insights ? insights.dynamics : null, // Angebotsdauer (Markttempo)
      dealpilot: dealpilotMeta, // berechneter DealScore + KI-Analyse (Zweitmeinung)
      rent_trend_pct: insights && insights.series ? insights.series.rent_cagr_pct : null,
      price_trend_pct: insights && insights.series ? insights.series.price_cagr_pct : null,
      /* v1316 - Marcels Frage: "wenn ich ganz am anfang die erweiterte
         marktpreisindikation ausgewaehlt habe sollte er auch die daten fuer
         bevoelkerung micro und makrolage haben warum fuellt er das nicht
         automatisch aus? fehlen ihm werte?"

         Gemessen: die Werte waren DA, sie kamen nur nie vorn an. Destatis
         liefert bevoelkerung_trend (Kreis Herford: +0,152 Prozent pro Jahr,
         live geprueft am 11.09.2026), die Angebotsdauer steckt in
         insights.dynamics - beides blieb im Bericht stehen, statt ins
         Formular zu wandern. Jetzt stehen sie flach im Payload, damit die
         Karte sie ohne Umweg lesen kann. */
      /* v1320: der Erbbaurechts-Abschlag steht NEBEN dem Marktwert,
         nicht darin. valuation bleibt der Volleigentumswert - das ist er,
         und so wird er gemeldet. Wer beides sieht, versteht den
         Unterschied; wer nur eine gekuerzte Zahl sieht, fragt sich, warum
         sie so niedrig ist. */
      erbbaurecht: erbbau,
      erbbaurecht_mpi: erbbauMpi,   /* v5300h2 */
      /* v1321: der Marktkontext - vermietet gegen frei, Energieklassen-
         Spreizung, Angebotsrendite, Erbbaurechts-Anteil. Alles aus
         KPI-Abrufen, also gratis. Was die Datenlage nicht hergibt,
         fehlt hier; keine Zahl wird geschaetzt. */
      marktkontext,
      bevoelkerung_trend_pct: (macroRaw && macroRaw.metrics && macroRaw.metrics.bevoelkerung_trend != null)
        ? macroRaw.metrics.bevoelkerung_trend : null,
      days_on_market: (insights && insights.dynamics && insights.dynamics.days_on_market != null)
        ? insights.dynamics.days_on_market : null,
      /* v3010 · Wertermittlungsstichtag fuer Kopf von Web und PDF (eigen = eingetragen, sonst Berichtstag) */
      wertermittlungsstichtag: (function () { const st = stichtagVon(ref);
        return { datum: stichtagIso(st), eigen: st.eigen, verworfen: st.verworfen }; })(),
      meta: {
        generated_at: new Date().toISOString(),
        /* v2513 · aus den ECHTEN Ergebnissen. Bisher stand hier fest
           'geoapify'/'overpass' als Quelle und 'destatis' als fehlend -
           auch wenn die Mikrolage leer und die Makrolage gemessen war. */
        sources: [
          (micro && (micro.source === 'geoapify' || micro.source === 'mixed')) ? 'geoapify' : null,
          (micro && (micro.source === 'overpass' || micro.source === 'mixed')) ? 'overpass' : null,
          (sale && sale.source === 'geomap') || (rent && rent.source === 'geomap') ? 'geomap' : null,
          (macroRaw && macroRaw.available) ? 'regionaldatenbank' : null,
          (zensus && zensus.available) ? 'zensus2022' : null,
          (landValue && landValue.available && landValue.source !== 'dealpilot-eingabe') ? 'boris' : null,
        ].filter(Boolean),
        missing: [
          (micro && micro.source && micro.source !== 'none') ? null : 'mikrolage',
          (sale && sale.source === 'geomap') ? null : 'vergleichspreise',
          (rent && rent.source === 'geomap') ? null : 'vergleichsmieten',
          (macroRaw && macroRaw.available) ? null : 'regionaldatenbank',
          (zensus && zensus.available) ? null : 'zensus2022',
          (insights && insights.series && insights.series.usable) ? null : 'preis-/mietindex',
          (landValue && landValue.available) ? null : 'boris',
        ].filter(Boolean),
        // Datenherkunft je Bereich. trust: echt=externe API | berechnet | eingabe | simuliert | fehlt
        provenance: [
          { label: 'Standort / Geocoding', source: 'Standortdaten', trust: 'echt' },
          { label: 'Mikrolage / Infrastruktur', source: (micro.source && micro.source !== 'none') ? 'Infrastrukturdaten' : 'keine Daten', trust: (micro.source && micro.source !== 'none') ? 'echt' : 'fehlt' },   /* v2513: 0 Treffer = fehlt */
          { label: 'Vergleichspreise Kauf (€/m²)', source: sale.source === 'geomap' ? 'Marktdaten' : (sale.source === 'keine_daten' ? 'keine Daten' : 'Demo'), trust: sale.source === 'geomap' ? 'echt' : (sale.source === 'keine_daten' ? 'fehlt' : 'simuliert') },
          { label: 'Vergleichsmieten (€/m²)', source: rent.source === 'geomap' ? 'Marktdaten' : (rent.source === 'keine_daten' ? 'keine Daten' : 'Demo'), trust: rent.source === 'geomap' ? 'echt' : (rent.source === 'keine_daten' ? 'fehlt' : 'simuliert') },
          { label: 'Vergleichsobjekte (Einzeln)', source: (sale.comparables && sale.comparables.length) ? 'Marktdaten' : 'nicht abgerufen', trust: (sale.comparables && sale.comparables.length) ? 'echt' : 'fehlt' },
          { label: 'Marktpreisindikation + Spanne', source: valuation.market_value.range_basis === 'quartile' ? 'berechnet aus Marktquartilen' : 'berechnet (Spanne pauschal ±10%)', trust: 'berechnet' },
          { label: 'Nachfrage / Markttempo', source: insights && insights.dynamics && insights.dynamics.days_on_market != null ? 'Angebotsdauer-Analyse' : 'keine Daten', trust: insights && insights.dynamics && insights.dynamics.days_on_market != null ? 'echt' : 'fehlt' },
          { label: 'Leerstand / Eigentümerquote', source: zensus && zensus.available ? 'Strukturdaten' : 'keine Daten', trust: zensus && zensus.available ? 'echt' : 'fehlt' },
          { label: 'Wertentwicklung (Historie)', source: insights && insights.series && insights.series.usable ? 'Marktdaten-Historie ab ' + insights.series.start_year : 'keine/zu wenig Daten', trust: insights && insights.series && insights.series.usable ? 'echt' : 'fehlt' },
          { label: 'Rendite / Kaufpreisfaktor', source: 'berechnet aus Kaufpreis & Miete', trust: 'berechnet' },
          { label: 'Deal-Score', source: 'berechnet', trust: 'berechnet' },
          { label: 'Bodenrichtwert', source: landValue && landValue.source ? (landValue.source === 'dealpilot-eingabe' ? 'DealPilot-Eingabe' : 'amtlich') : 'keine Daten', trust: !landValue || !landValue.available ? 'fehlt' : (landValue.source === 'dealpilot-eingabe' ? 'eingabe' : 'echt') },
          { label: 'Makrolage / Sozioökonomie', source: macroRaw.available ? 'amtliche Statistik' : 'nicht verfügbar', trust: macroRaw.available ? 'echt' : 'fehlt' },
          { label: 'Bericht (Fließtext)', source: cfg.ai.mode === 'openai' ? 'KI-Analyse auf Basis obiger Daten' : 'Vorlage', trust: cfg.ai.mode === 'openai' ? 'echt' : 'berechnet' },
        ],
      },
    };
    /* v5340e4 · Rechenweg des Erbbaurechts Zeile fuer Zeile (Web, PDF, Profi-Bericht) */
    try { Erbbaurecht.rechenwegAnhaengen(payload); } catch (e) { step('erbbaurecht rechenweg: fehler ' + e.message); }

    // 9) KI-Report (im Schnell-Modus uebersprungen -> kein OpenAI-Mehrfach-Call)
    let report;
    if (FAST) {
      step('report: uebersprungen (Schnell-Modus)');
      report = { mode: 'schnell', report_md: '_Schnell-Modus: nur Marktwert- und Mietindikation inkl. Spanne berechnet. KI-Bericht und Preishistorie wurden übersprungen (für die schnelle Vorschau)._' };
    } else {
      step(`report: start (mode=${cfg.ai.mode})`);
      report = await ReportGenerationService.generate(payload, { onStep: (opts && opts.onStep) });
      step(`report: fertig mode=${report.mode}${report.error ? ' ERR=' + report.error : ''}`);
      /* v2670 · Protokoll der Zahlenpruefung des KI-Texts mit dem Bericht ablegen:
         welche Saetze falsch waren, ob neu erzeugt, was entfernt wurde. */
      if (report.ki_text_pruefung) payload.ki_text_pruefung = report.ki_text_pruefung;
    }

    // 10) Persistieren
    step('persist: start');
    const balanceAfter = await GeoMapConnector.getBalance();
    const geomapCostEur = (balanceBefore != null && balanceAfter != null)
      ? Math.round((balanceBefore - balanceAfter) * 100) / 100 : null;
    if (geomapCostEur != null) step('Marktdaten verrechnet');
    /* v3940 · ohne Ablage endet der Lauf hier: kein INSERT, kein Snapshot, keine Laufzeiten, kein trace */
    if (OHNE_ABLAGE) {
      return { report_id: null, property_id: null, object_key: null, external_ref: null, ohne_ablage: true,
        ai_mode: report.mode, ai_error: report.error || null,
        cost: { geomap_eur: geomapCostEur, openai_posten: (report && report.ki_posten) || [] },
        took_ms: Date.now() - t0, data: payload, report_md: report.report_md,
        ...(_vglAuszug ? { vergleichsmiete: _vglAuszug } : {}) };   /* v3944 · nur mit opts.vergleichsmiete */
    }
    await q('INSERT INTO mb.valuation_results (property_id,result) VALUES ($1,$2)',
      [propertyId, JSON.stringify(valuation)]);
    await q('INSERT INTO mb.deal_scores (property_id,score,breakdown) VALUES ($1,$2,$3)',
      [propertyId, deal.score, JSON.stringify(deal.breakdown)]);
    /* ── v942-userbind · v1821: parseInt RAUS ─────────────────────────────
     *
     * GEMESSEN am 04.10.2026 an Bericht 137: `user_id = 2`. Marcels
     * Kennung ist `2a1ac331-7d7f-44a5-…`, und
     *
     *     parseInt('2a1ac331-7d7f-44a5-…', 10)  ===  2
     *
     * weil JavaScript bis zum ersten ungueltigen Zeichen liest. `isNaN(2)`
     * ist false, also wurde die 2 fuer eine gueltige Kennung gehalten.
     *
     * FOLGE 1: der Bericht gehoerte niemandem. Die Historie am Objekt blieb
     * leer, obwohl der Bericht da war — genau das, was Marcel vermisst hat.
     *
     * FOLGE 2, die schwerere: es gibt nur 16 moegliche erste Zeichen einer
     * UUID. Ab etwa zehn Kunden teilen zwei dieselbe Pseudokennung — und
     * `routes/api.js` filtert Abruf UND Loeschung nach `user_id`. Beim
     * Reseller-Modell waere das ein Mandantenleck.
     *
     *   > Eine Kennung in eine Zahl zu wandeln ist nie eine Pruefung. Es
     *   > ist eine Verkuerzung, die wie eine Pruefung aussieht.
     *
     * Die Routen wurden in v1769 alle auf `_uidAus()` umgestellt; diese
     * eine Stelle im Orchestrator ist uebrig geblieben. Die Spalten sind
     * seit Migration 015 `text` — die Kennung passt also hinein, wie sie
     * ist. Gepruefte Form statt Umwandlung: Ziffern, Buchstaben, Striche,
     * hoechstens 64 Zeichen (dieselbe Regel wie in `_uidAus`). */
    const _uidRoh = String(input.user_id == null ? '' : input.user_id).trim();
    const _uid = (_uidRoh && _uidRoh !== 'undefined' && _uidRoh !== 'null'
                  && /^[A-Za-z0-9-]{1,64}$/.test(_uidRoh)) ? _uidRoh : null;
    const _label = (typeof input.object_label === 'string' && input.object_label.trim()) ? input.object_label.trim() : null;
    const rep = await q1(
      'INSERT INTO mb.market_reports (property_id,ai_mode,payload,report_md,user_id) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [propertyId, report.mode, JSON.stringify(payload), report.report_md, _uid]
    );

    // 10b) Objekt-Snapshot fuer den Verlauf (gruppiert wiederkehrende Berichte ueber object_key)
    const ext = input.external_ref || null;
    const objectKey = ext
      ? `dp:${ext}`
      : `geo:${lat != null ? lat.toFixed(4) : '?'}:${lon != null ? lon.toFixed(4) : '?'}:${ref.property_type || '?'}:${ref.living_area ? Math.round(ref.living_area / 5) * 5 : '?'}:${ref.build_year || '?'}`;
    try {
      const mvv = (payload.valuation && payload.valuation.market_value) || {};
      const yld = (payload.valuation && payload.valuation.yield) || {};
      const hist = payload.market_history || {};
      await q(
        `INSERT INTO mb.object_snapshots
          (object_key,external_ref,property_id,report_id,address,lat,lon,property_type,living_area,build_year,
           market_value,market_value_low,market_value_high,median_sqm,gross_yield_pct,rent_multiplier,
           deal_score,micro_score,macro_score,price_cagr_pct,confidence,comparable_group,ai_mode,data,
           user_id,object_label)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)`,
        [objectKey, ext, propertyId, rep.id, payload.address?.formatted || null, lat, lon,
         ref.property_type, ref.living_area, ref.build_year,
         mvv.estimated ?? null, mvv.low ?? null, mvv.high ?? null, mvv.basis_median_sqm ?? null,
         yld.gross_yield_pct ?? null, yld.rent_multiplier ?? null,
         payload.deal_score?.score ?? null, payload.micro?.score ?? null, payload.macro?.score ?? null,
         hist.price_cagr_pct ?? null, mvv.confidence ?? null, payload.sale?.comparable_group ?? null,
         report.mode, JSON.stringify(payload), _uid, _label]
      );
    } catch (e) { step('snapshot: ' + e.message); /* Snapshot ist optional, Bericht nicht blockieren */ }
    step('DONE');

    /* v2197 · Laufzeiten ablegen - nie den Bericht aufhalten (kein await auf Fehler). */
    try {
      const _st = Number(input.wert_stufe) || 1, _sn = !!FAST;
      const _rows = _lz.concat([{ name: 'bericht_gesamt', ms: Date.now() - t0, ok: true, art: 'bericht' }]);
      for (const r of _rows) {
        q('INSERT INTO mb.laufzeiten (art, name, ms, ok, schnell, stufe, bericht_id) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [r.art || 'dienst', r.name, Math.round(r.ms), r.ok !== false, _sn, _st, rep.id]).catch(() => {});
      }
    } catch (e) { /* Messung ist optional */ }

    return {
      report_id: rep.id,
      property_id: propertyId,
      object_key: objectKey,
      external_ref: ext,
      ai_mode: report.mode,
      ai_error: report.error || null,
      /* v3318 · openai_posten: Modell + usage je KI-Aufruf, das Haupt-Backend rechnet die Euro */
      cost: { geomap_eur: geomapCostEur, geomap_balance_eur: balanceAfter, openai_posten: (report && report.ki_posten) || [] },
      took_ms: Date.now() - t0,
      trace,
      data: payload,
      report_md: report.report_md,
    };
  },
};
