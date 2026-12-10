// ErtragswertService.js — Bodenwert und Ertragswert nach ImmoWertV 2021.
//
// Getrennt vom ValuationService: der rechnet eine VERGLEICHSBASIERTE Marktindikation
// (Median EUR/m² x Flaeche x Faktoren). Hier entsteht ein eigenstaendiges Verfahren.
// Beide muessen unabhaengig bleiben, sonst ist die spaetere Verprobung wertlos.
//
// Jede Zwischengroesse wird einzeln ausgewiesen — das PDF druckt die Staffel Zeile
// fuer Zeile, und wer nachrechnen will, muss es koennen.

/* v1048-WBWK-1 · Ohne diesen Import laeuft der Block unten auf einen
 * ReferenceError. node --check sieht fehlende Importe nicht: kein
 * Syntaxfehler, sondern ein fehlender Bezeichner. */
import { bewirtschaftungskosten as nrwBwk } from '../lib/nrw_modell.js';
import {
  BWK_TABELLE, bwkAnsaetze, BWK_JAHRE, GND_TABELLE, MODELL,
  barwertfaktor, abzinsungsfaktor, gnd, rnd, lzsNach256,
  istNeubau, istErstbezugNachSanierung, round0, round2, gndNachAnlage1Belegt,
  GEW_INST_PCT, gewerbeInstandhaltungQm,   /* v2790 */
} from '../lib/immowertv.js';
import { ABZUG as MP_ABZUG } from '../lib/modellpruefung.js';   /* v2595 */
import { stellplatzErtrag } from '../lib/zusatz_einnahmen.js';   /* v3670 */
import { istHausArt, wohnungszahl as _d5Wz } from '../lib/mietspiegel/naeherung.js';
import { verwaltungEinheiten } from '../lib/verwaltung_we.js';   /* D8 */   /* D5 · Haus auch als Kürzel (ZFH/EFH/DHH aus der Marktbericht-App) */

/* FIX-NUM: Number(null) ist 0, nicht NaN. Ohne diese Wache lieferte
 * num(null) ?? Default die 0 und kippte die gesamten Bewirtschaftungs-
 * kosten auf null. Gleiche Familie wie die _euro(null)-Falle. */
const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
};
const pos = (v) => { const n = num(v); return n != null && n > 0 ? n : null; };

/* ── v1205 · Deutsche Zahlen im Rechenweg ────────────────────────────────
   Im PDF vom 02.09.2026 stand DERSELBE Wert in beiden Schreibweisen:

       „− Bodenwertverzinsung (40.338 € × 2.56 %)"     <- Punkt
       „Liegenschaftszinssatz: 2,56 %"                  <- Komma
       „× Barwertfaktor (2.56 % / 35.2 Jahre)"          <- Punkt
       „RND 35,2 J. / GND 80 J."                        <- Komma

   Ursache: die Staffel interpolierte rohe JS-Zahlen, waehrend
   der Euro-Betrag daneben schon durch `toLocaleString('de-DE')` lief. Wer
   den Rechenweg nachrechnet — und genau dafuer ist er da — liest im selben
   Absatz zwei Zahlensysteme.

   `deZahl` ist die eine Stelle dafuer. toLocaleString setzt zugleich den
   Tausenderpunkt richtig (1234 -> „1.234"), was bei €/m²-Werten ueber 1000
   vorher fehlte. */
/* v2382 · Koeffizienten mit vier Stellen (0,4439 statt „0.4439") */
function deZahl4(v) {
  const n = num(v);
  return n == null ? '–' : n.toLocaleString('de-DE', { maximumFractionDigits: 4 });
}
function deZahl(v) {
  const n = num(v);
  return n == null ? '–' : n.toLocaleString('de-DE');
}

export const ErtragswertService = {

  /* v2595 · Belastbarkeit um die Modellpruefung des Zinses ergaenzen (lib/modellpruefung.js).
     Der Kern selbst kennt den Registersatz nicht; der CrossCheckService prueft nach der
     Zinswahl und reicht das Ergebnis hierher. Der WERT bleibt unberuehrt. */
  belastbarkeitMitModell(bel, mp) { return belastbarkeitMitModell(bel, mp); },

  /* v2390 · Herkunft des Bodenrichtwerts aus dem BORIS-Ergebnis, an EINER Stelle.
       'boris'          amtlich ueber BORIS abgerufen
       'eigene_angabe'  Rueckfall auf die DealPilot-Eingabe (source 'dealpilot-eingabe')
       'manuell'        kein Bodenrichtwert verfuegbar
     Vorher setzten drei Aufrufer `available ? 'boris'` und machten so aus der
     eigenen Angabe einen amtlichen Wert - ohne Belastbarkeitsabzug. */
  brwHerkunft(landValue) {
    if (!landValue || !landValue.available) return 'manuell';
    if (landValue.source === 'dealpilot-eingabe') return 'eigene_angabe';
    return 'boris';
  },

  /* ══════════════════════════════════════════════════════════════════════════
   * BODENWERT — Grundlage fuer Ertrags- UND Sachwert.
   *
   * grund: {
   *   flaeche_qm, brw_sqm, brw_stichtag, brw_zone, brw_quelle,
   *   mea_pct            Miteigentumsanteil in Prozent (nur ETW)
   *   gfz_koeff          Umrechnungskoeffizient, falls die GFZ abweicht (manuell)
   *   beitrag_abzug_eur  Erschliessungsbeitrag, falls Richtwert beitragsfrei
   *   anpassung_pct      Zuschnitt/Ecklage/Tiefe, mit Begruendung
   *   anpassung_grund
   * }
   * ══════════════════════════════════════════════════════════════════════════ */
  bodenwert(grund = {}) {
    const out = { schritte: [], hinweise: [], wert: null, vollstaendig: false };

    const flaeche = pos(grund.flaeche_qm);
    const brw = pos(grund.brw_sqm);

    if (!flaeche) out.hinweise.push('Grundstücksfläche fehlt — ohne sie ist kein Bodenwert und damit kein Ertragswert möglich.');
    if (!brw) out.hinweise.push('Bodenrichtwert fehlt — über BORIS abrufen oder aus dem Grundstücksmarktbericht eintragen.');
    if (!flaeche || !brw) return out;

    /* v1070-WUK-1 · Bis hierher ging die GESAMTE Flaeche zum vollen
     * Bodenrichtwert in den Bodenwert — auch die 928 m2 Hinterland hinter
     * einem 170-m2-Haus. Der Gutachterausschuss sagt etwas anderes:
     * Umrechnungskoeffizienten gelten bis zum 1,5-fachen der Bezugsgroesse,
     * die Flaeche darueber ist "wertmaessig wie eine private Gruenflaeche
     * einzusetzen" (Abschnitt 4.6.4, § 41 ImmoWertV).
     *
     * Gemessen bei 1.628 m2, Bezugsgroesse 700 m2, 100 EUR/m2:
     *   bisher 162.800 EUR — nach Modell 101.328 EUR.
     *
     * ZWEI Effekte, nicht einer: der Koeffizient druckt den EUR/m2 fuer das
     * groessere Baulandgrundstueck UND die Restflaeche zaehlt nur mit dem
     * Gruenflaechenwert. Wer nur einen ansetzt, rechnet falsch.
     *
     * Liegt keine Aufteilung vor, bleibt es exakt beim alten Weg. */
    const _auf = grund.groessenanpassung;
    let wert;
    if (_auf && _auf.verfuegbar && _auf.gruen_qm > 0) {
      wert = _auf.wert_eur;
      /* v1141c · Die Zeilentitel behaupteten mehr, als gerechnet wurde.
       * "Bauland × angepasster Bodenwert" stand auch dann da, wenn gar kein
       * Koeffizient griff — beim Prüfobjekt neben dem Detail "950 m² ×
       * 90 €/m²", also dem unangepassten Richtwert. Und "überschüssige
       * Fläche" passt nur zur automatischen Spaltung am 1,5-fachen; bei
       * manuell gepflegtem Hinterland kommt die Fläche HINZU, sie ist nicht
       * überschüssig (dieselbe Unterscheidung wie in v1140b). */
      out.schritte.push({
        pos: _auf.koeffizient_angewandt
          ? 'Bauland × angepasster Bodenwert'
          : 'Grundstücksfläche × Bodenrichtwert',
        detail: `${_auf.bauland_qm} m² × ${deZahl(_auf.bodenwert_eur_qm)} €/m²`
          + (_auf.koeffizient_angewandt
            ? ` (${deZahl(brw)} €/m² × ${deZahl4(_auf.koeffizient_bauland)} / ${deZahl4(_auf.koeffizient_bezugsgroesse)})`
            : ''),
        wert: round0(_auf.wert_bauland_eur),
      });
      out.schritte.push({
        pos: _auf.quelle_art === 'eigene Angabe'
          ? (_auf.art === 'teilflaeche' ? '+ selbständig nutzbare Teilfläche'
            : _auf.art === 'verpachtet' ? '+ Zusatzfläche (verpachtet/vermietet)' : '+ Hinterlandfläche')
          : '+ überschüssige Fläche als private Grünfläche',
        /* hinterland-1 · woher der Wertansatz kommt, steht an der Zeile (Näherung immer gekennzeichnet) */
        detail: `${_auf.gruen_qm} m² × ${deZahl(_auf.gruen_eur_qm)} €/m²`
          + (_auf.wertansatz_herkunft && _auf.wertansatz_herkunft !== 'eigen' && _auf.wertansatz_herkunft_text
            ? ` (${_auf.wertansatz_herkunft_text})` : ''),
        wert: round0(_auf.wert_gruen_eur),
      });
      out.hinweise.push(_auf.hinweis);
      out.flaechenaufteilung = _auf;
    } else if (_auf && _auf.verfuegbar && _auf.koeffizient_angewandt && _auf.faktor !== 1) {
      wert = _auf.wert_eur;
      out.schritte.push({
        pos: 'Grundstücksfläche × angepasster Bodenwert',
        detail: `${flaeche} m² × ${deZahl(_auf.bodenwert_eur_qm)} €/m²`
          + ` (${deZahl(brw)} €/m² × ${deZahl4(_auf.koeffizient_bauland)} / ${deZahl4(_auf.koeffizient_bezugsgroesse)})`,
        wert: round0(wert),
      });
      out.hinweise.push(_auf.hinweis);
      out.flaechenaufteilung = _auf;
    } else {
      wert = flaeche * brw;
      out.schritte.push({ pos: 'Grundstücksfläche × Bodenrichtwert', detail: `${flaeche} m² × ${deZahl(brw)} €/m²`, wert: round0(wert) });
    }

    // GFZ-Umrechnung nur mit ausdruecklich angegebenem Koeffizienten. Wir erfinden
    // keinen — die Umrechnungstabellen sind regional und gehoeren zum Marktbericht.
    /* flurstueck-1 · Der Hinterland-/Gruenflaechenanteil ist KEIN Bodenrichtwert-Bauland: die WGFZ-Umrechnung
       (§ 40 Abs. 5 ImmoWertV, Koeffizient der Zone) gilt nur fuer den Teil, der zum Bodenrichtwert angesetzt ist.
       Bis hierher multiplizierte sie die ganze Summe - 828 m2 Hinterland zu 5 EUR/m2 wurden bei WGFZ x 1,12 zu
       5,60 EUR/m2. `_gruen` fuehrt den Anteil durch die folgenden Schritte mit (fuer wert_rentierlich unten). */
    let _gruen = (_auf && _auf.verfuegbar && _auf.gruen_qm > 0) ? Number(_auf.wert_gruen_eur) || 0 : 0;
    const koeff = pos(grund.gfz_koeff);
    if (koeff && koeff !== 1) {
      wert = (wert - _gruen) * koeff + _gruen;
      out.schritte.push({ pos: 'GFZ-Umrechnung', detail: (grund.gfz_detail || `× ${koeff}`)
        + (_gruen > 0 ? ' (nur Bauland, nicht die zusätzliche Fläche)' : ''), wert: round0(wert) });   /* v2361 */
    } else if (grund.brw_gfz && grund.obj_gfz && Number(grund.brw_gfz) !== Number(grund.obj_gfz)) {
      out.hinweise.push(`Die GFZ des Objekts (${grund.obj_gfz}) weicht von der des Richtwertgrundstücks (${grund.brw_gfz}) ab. Ohne Umrechnungskoeffizient aus dem Grundstücksmarktbericht wurde nicht umgerechnet — der Bodenwert ist insoweit ungenau.`);
    }

    // Zuschnitt / Ecklage / Tiefe
    const anp = num(grund.anpassung_pct);
    if (anp && anp !== 0) {
      wert *= (1 + anp / 100);
      _gruen *= (1 + anp / 100);   /* hinterland-1 · die Anpassung trifft das ganze Grundstueck, auch das Hinterland - so am Pruefobjekt
                                      abgenommen (−10 % Laerm), Marcel 08.12.2026 „mach das alles so fertig“. Bewusst so, nicht vergessen. */
      out.schritte.push({
        pos: 'Anpassung Zuschnitt / Lage',
        detail: `${anp > 0 ? '+' : ''}${deZahl(anp)} %${grund.anpassung_grund ? ' — ' + grund.anpassung_grund : ''}`,
        wert: round0(wert),
      });
      if (!grund.anpassung_grund) out.hinweise.push('Die Bodenwert-Anpassung ist ohne Begründung eingetragen. Im Dossier gehört eine Begründung dazu.');
    }

    // Erschliessungsbeitrag
    const beitrag = num(grund.beitrag_abzug_eur);
    if (beitrag && beitrag !== 0) {
      wert -= Math.abs(beitrag);
      out.schritte.push({ pos: 'Erschließungsbeitrag', detail: '− ' + Math.abs(beitrag).toLocaleString('de-DE') + ' €', wert: round0(wert) });
    }

    out.bodenwert_gesamt = round0(wert);
    /* hinterland-1 · der Anteil der Zusatzflaeche, wie er im Bodenwert steht (nach WGFZ-Ausnahme und Anpassung).
       Das Sachwertverfahren fuehrt ihn ausserhalb der Marktanpassung (nhk2010.sachwert). MEA kuerzt ihn unten mit. */
    if (_auf && _auf.verfuegbar && _gruen > 0) {
      out.wert_zusatzflaeche = round0(_gruen);
      out.zusatzflaeche = { art: _auf.art || (_auf.rentierlich ? 'verpachtet' : 'garten'), art_text: _auf.art_text || null,
        qm: _auf.gruen_qm, eur_qm: _auf.gruen_eur_qm, herkunft: _auf.wertansatz_herkunft || null };
    }

    /* v1072-WREN-2 · Der rentierliche Teil. Ohne Aufteilung ist er der
     * ganze Bodenwert — das alte Verhalten, unveraendert. */
    if (_auf && _auf.verfuegbar && _auf.wert_gruen_eur > 0 && _auf.rentierlich === false) {
      /* flurstueck-1 · abgezogen wird der Anteil, wie er nach Anpassung im Bodenwert steht */
      out.wert_rentierlich = round0(wert - _gruen);
      out.hinweise.push(_auf.art === 'teilflaeche'
        ? 'Die zusätzliche Grundstücksfläche ist als selbständig nutzbare Teilfläche angegeben: sie geht mit eigenem '
          + 'Bodenwert in den Bodenwert ein, ist aber bei der Bodenwertverzinsung nicht zu berücksichtigen (§ 41 ImmoWertV).'
        : 'Die zusätzliche Grundstücksfläche ist als Garten/Hinterland ohne eigenen Ertrag '
          + 'gekennzeichnet: sie geht in den Bodenwert ein, unterliegt aber nicht der '
          + 'Bodenwertverzinsung im Ertragswertverfahren (§ 41 ImmoWertV).');
    } else {
      out.wert_rentierlich = round0(wert);
    }

    // Miteigentumsanteil (ETW)
    /* v1026 · Bei einer Eigentumswohnung ist der VOLLE Grundstueckswert immer
     * falsch. Ohne Miteigentumsanteil wurde er trotzdem angesetzt: im Coswiger
     * Testfall 160.300 EUR (700 m2 x 229) fuer eine 50-m2-Wohnung in einem Haus
     * mit zehn Einheiten. Die Bodenwertverzinsung frass 4.809 von 6.578 EUR
     * Reinertrag, das Gebaeude trug nur noch 1.769 EUR bei — bei einem Neubau.
     * Lieber gar kein Bodenwert als ein zehnfach zu hoher. */
    const mea = pos(grund.mea_pct);
    if (grund.ist_wohnung && !mea) {
      out.wert = null;
      out.vollstaendig = false;
      out.bodenwert_gesamt = round0(wert);
      /* v1198c · ae/oe/ue gehoert in Kommentare, NIE in Nutztext. Dieser Satz
         war seit v1026 in der Ersatzschreibweise und fiel nicht auf, weil ihn
         niemand zu sehen bekam — die Oberflaeche zeigte ihn erst ab v1198b an.
         Der Rest dieser Datei benutzt durchgehend echte Umlaute. */
      out.hinweise.push('Bei einer Eigentumswohnung wird der Bodenwert über den Miteigentumsanteil '
        + 'ermittelt. Ohne ihn wäre der volle Grundstückswert anzusetzen, was den Ertragswert '
        + 'stark verzerrt — deshalb bleibt er hier außen vor. Miteigentumsanteil ergänzen '
        + '(steht in der Teilungserklärung, meist als Bruch wie 125/1000).');
      return out;
    }
    if (mea) {
      wert = wert * (mea / 100);
      /* v3207 · deutsches Zahlformat (Bericht 552 druckte „8.5 %") */
      out.schritte.push({ pos: 'Miteigentumsanteil', detail: `${deZahl(round2(mea))} %`, wert: round0(wert) });
      /* v1140-MEARENT · DER V1026-FIX WAR NUR HALB FERTIG.
       * `wert_rentierlich` wird oben gesetzt — also VOR dieser Kuerzung — und
       * blieb deshalb auf dem vollen Grundstueckswert stehen. Verzinst wird
       * aber genau er (Z. 393 f.), waehrend als Bodenwert der gekuerzte
       * Betrag zaehlt. Bei MEA 50 % lief die Bodenwertverzinsung damit auf
       * dem DOPPELTEN Wert.
       *
       * Am Pruefobjekt Hermannstrasse 9 gemessen (PDF-Rechenweg, 2026-08-12):
       * "Bodenwertverzinsung (80.676 EUR x 2,56 %)" gegen "+ Bodenwert
       * 40.338 EUR" — Ertragswert 167.582 statt 191.339 EUR, rund 14 %
       * zu niedrig. Je kleiner der Miteigentumsanteil, desto groesser der
       * Fehler.
       *
       * Der rentierliche Teil ist ein ANTEIL desselben Bodenwerts und muss
       * dieselbe Kuerzung mitmachen — sonst vergleicht die Verzinsung zwei
       * verschiedene Bezugsgroessen. */
      if (Number.isFinite(Number(out.wert_rentierlich))) {
        out.wert_rentierlich = round0(Number(out.wert_rentierlich) * (mea / 100));
      }
      if (Number(out.wert_zusatzflaeche) > 0) out.wert_zusatzflaeche = round0(Number(out.wert_zusatzflaeche) * (mea / 100));   /* hinterland-1 */
    }

    out.wert = round0(wert);
    out.vollstaendig = true;
    out.quelle = {
      brw_sqm: brw, stichtag: grund.brw_stichtag || null,
      zone: grund.brw_zone || null, herkunft: grund.brw_quelle || 'manuell',
    };
    return out;
  },

  /* ══════════════════════════════════════════════════════════════════════════
   * ERTRAGSWERT — allgemeines Ertragswertverfahren, §§ 27–34 ImmoWertV.
   *
   * ein: {
   *   objektart, baujahr, baustatus, wohnflaeche_qm, anzahl_we, stichtag_jahr,
   *   miete_markt_jahr        marktueblich erzielbarer Jahresrohertrag Wohnen
   *   miete_ist_jahr          Ist-Miete, nur zum Abgleich
   *   gewerbe_jahr, stellplatz_anz, stellplatz_miete_monat, sonstige_jahr,
   *   bwk_modus               'normiert' | 'manuell'
   *   bwk_verwaltung_je_we, bwk_instandhaltung_je_qm, bwk_mietausfall_pct,
   *   bwk_betrieb_nul_jahr, bwk_gesamt_jahr (nur bei 'manuell')
   *   lzs_pct, lzs_quelle, lzs_stufe   ('A'|'B'|'C'|'N'|'D'|'E'; N = DealPilot-Formel, v2401)
   *   gnd_jahre, rnd_jahre             (optional, sonst abgeleitet)
   *   bog_eur, bog_grund
   * }
   * bodenwertErgebnis: Rueckgabe von bodenwert()
   * ══════════════════════════════════════════════════════════════════════════ */
  ertragswert(ein = {}, bodenwertErgebnis = null) {
    const out = {
      verfahren: 'allgemeines Ertragswertverfahren',
      rechtsgrundlage: '§§ 27–34 ImmoWertV 2021',
      modellversion: MODELL.IMMOWERTV_2021,
      staffel: [], hinweise: [], warnungen: [],
      wert: null, vollstaendig: false,
    };

    /* ═══ v2580 · OHNE BODENWERT KEIN ERTRAGSWERT ═══════════════════════
       Hier stand FIX-OHNEBW: fehlte der Bodenwert, rechnete der Kern
       „vereinfacht ohne Bodenwerttrennung" weiter - Reinertrag x Barwertfaktor,
       sonst nichts. Das ist KEIN Verfahren der ImmoWertV:
         § 28  vorlaeufiger Ertragswert = (RE - BW x LZ) x KF + BW
         § 29  vorlaeufiger Ertragswert = RE x KF + BW x Abzinsungsfaktor
       Beide setzen den Bodenwert an; ohne ihn fehlt der Summand des § 29 Nr. 2
       (gesetze-im-internet.de/immowertv_2022/__29.html). Gemessen am Pruefer
       tools/wertermittlung-pruefen.mjs: ETW 70 m2 ohne Grundstuecksangabe
       53.000 EUR, ein MFH ohne Bodenwert 630.000 EUR - beide halb gerechnet.
       Jetzt wie jede andere fehlende Pflichtangabe: kein Wert, mit Grund
       (CLAUDE.md „Kein Verfahren rechnet halb"). Der Grund aus bodenwert()
       (etwa der fehlende Miteigentumsanteil) wird mitgenannt. */
    const hatBw = !!(bodenwertErgebnis && bodenwertErgebnis.vollstaendig && bodenwertErgebnis.wert != null);
    const bw = hatBw ? bodenwertErgebnis.wert : 0;
    if (!hatBw) {
      const _bwGrund = bodenwertErgebnis && Array.isArray(bodenwertErgebnis.hinweise) && bodenwertErgebnis.hinweise.length
        ? ' ' + bodenwertErgebnis.hinweise[0] : '';
      out.grund = 'kein_bodenwert';
      out.warnungen.push('Ertragswert nicht ausgewiesen: es fehlt der Bodenwert. Das allgemeine (§ 28) wie das vereinfachte '
        + 'Ertragswertverfahren (§ 29 ImmoWertV) setzen ihn an — ohne ihn wäre die Rechnung nur halb.' + _bwGrund
        + (_bwGrund ? '' : ' Grundstücksfläche und Bodenrichtwert ergänzen (bei Wohnungseigentum auch den Miteigentumsanteil).'));
      return out;
    }

    /* ── 1 · Rohertrag ──────────────────────────────────────────────────── */
    const mieteMarkt = pos(ein.miete_markt_jahr) || 0;
    const gewerbe = pos(ein.gewerbe_jahr) || 0;
    const spAnz = pos(ein.stellplatz_anz) || 0;
    const spMiete = pos(ein.stellplatz_miete_monat) || 0;
    /* v2382 · Zusatzeinnahmen aus der Haupt-App (`ze`: Stellplatz, Garage etc.) sind Rohertrag.
       Liegen sie vor, ersetzen sie die Stueckrechnung Anzahl x Miete - beides waere doppelt. */
    const zusatz = pos(ein.zusatz_jahr) || 0;
    /* v3670 · Regel in lib/zusatz_einnahmen.js: nicht aufgeteilt oder mit Stellplatzanteil ersetzt
       `ze` die Stueckrechnung (dieselben Plaetze, die eingetragene Miete gilt). Aufgeteilt OHNE
       Stellplatzanteil rechnen Anzahl × Miete UND der sonstige Rest. */
    const _spE = stellplatzErtrag(ein);
    const stellplatz = round0(_spE.jahr);
    const _spTeil = ein.zusatz_aufgeteilt === true ? (pos(ein.zusatz_stellplatz_jahr) || 0) : zusatz;   /* geteilt: nur der Stellplatzanteil */
    if (_spE.ersetzt && _spE.stueck_jahr > 0 && Math.abs(_spE.stueck_jahr - _spTeil) >= 1) out.hinweise.push(
      'Stellplatzmiete aus den Zusätzlichen Einnahmen (' + deZahl(round2(_spTeil / 12)) + ' €/Monat' + (ein.zusatz_aufgeteilt === true ? ', Teil Stellplatz/Garage' : '') + ') angesetzt, nicht zusätzlich '
      + spAnz + ' × ' + deZahl(spMiete) + ' €/Monat aus dem Reiter Objekt. Beides beschreibt dieselben Plätze und wäre doppelt gezählt.');
    if (zusatz > 0 && ein.zusatz_aufgeteilt !== true) out.hinweise.push('Die Zusätzlichen Einnahmen ('
      + deZahl(round2(zusatz / 12)) + ' €/Monat) sind nicht aufgeteilt und gehen als Stellplatz-Regelfall ganz in den Rohertrag. '
      + 'Ein gesondert vereinbarter Küchen- oder Möblierungszuschlag läuft kürzer als das Gebäude. Ihn im Reiter Miete unter „aufteilen“ eintragen, dann rechnet er mit eigener Dauer.');
    /* v2541 · STELLPLAETZE OHNE MIETE (Marcel 20.10.2026): ohne eingetragene
       Stellplatzmiete und ohne Zusatzeinnahmen weder Ertrag noch Kosten fuer die
       Stellplaetze - wo die Quelle endet, endet die Rechnung. Bis v2540 standen
       Verwaltung und Instandhaltung im Abzug, der Ertrag fehlte (Westerfeld: 2
       Stellplaetze, 312 EUR/Jahr Kosten ohne Ertrag, rund -6.900 EUR Ertragswert). */
    /* v3671 · Ertrag DER STELLPLAETZE, nicht der ganzen Zusatzeinnahmen: aufgeteilt mit Stellplatzanteil 0 und ohne
       Stellplatzmiete im Objekt traegt nur Sonstiges (Keller u. a.) - die Plaetze bleiben dann ohne Kosten (v2541). */
    const _spErtrag = _spE.ersetzt ? (ein.zusatz_aufgeteilt === true ? (pos(ein.zusatz_stellplatz_jahr) || 0) : zusatz) : _spE.stueck_jahr;
    const _spOhneErtrag = spAnz > 0 && !(_spErtrag > 0);
    const spKosten = _spOhneErtrag ? 0 : spAnz;
    if (_spOhneErtrag) out.hinweise.push(spAnz + ' Stellpl' + (spAnz === 1 ? 'atz' : 'ätze') + ' ohne eingetragene Miete: '
      + 'weder Ertrag noch Bewirtschaftungskosten angesetzt. Die Stellplatzmiete (€/Monat) im Reiter Objekt eintragen, dann rechnet der Ertragswert beides.');
    const sonstige = pos(ein.sonstige_jahr) || 0;

    if (!mieteMarkt && !gewerbe) {
      out.warnungen.push('Kein Rohertrag — ohne marktüblich erzielbare Miete ist das Ertragswertverfahren nicht anwendbar.');
      return out;
    }

    /* v1057-WSON-1 · Sonstige Ertraege gehoeren NICHT in den kapitalisierten
     * Rohertrag. Sie haften an einer Sache, nicht am Gebaeude: eine
     * Einbaukueche haelt fuenfzehn Jahre, das Gebaeude fuenfzig. Bei einem
     * Barwertfaktor von 30 hiesse Mitkapitalisieren, die Kueche dreissigmal
     * zu bezahlen. Sie werden weiter unten mit eigener Dauer angesetzt. */
    const rohertrag = round0(mieteMarkt + gewerbe + stellplatz);
    /* v2241: ein reines Gewerbeobjekt hat keinen Wohn-Rohertrag — eine
       Zeile „Rohertrag Wohnen 0 €" waere eine Aussage ueber etwas, das es
       nicht gibt. Mit Wohnmiete bleibt die Zeile wie immer. */
    /* v2520 · bei Leerstand steht im Rechenweg, worauf die Miete steht */
    /* v2540 · je Wohnung gegen das Band (CrossCheckService): die angepassten Wohnungen einzeln */
    const _je = ein.miete_aufteilung && Array.isArray(ein.miete_aufteilung.einheiten) ? ein.miete_aufteilung : null;
    /* v2600 · ausserhalb des Bandes steht die marktuebliche Miete (Anker), nicht mehr die Kante */
    const _jeAng = _je ? _je.einheiten.filter((z) => z.herkunft === 'unter_band' || z.herkunft === 'ueber_band') : [];
    const _jeDetail = _je && (_jeAng.length || pos(_je.wfl_leer))
      ? `Ist-Miete je Wohnung im Band`
        + (_jeAng.length ? '; ' + (_jeAng.length > 2 && _jeAng.every((z) => z.qm === _jeAng[0].qm && z.herkunft === _jeAng[0].herkunft)
          ? `${_jeAng.length} Wohnungen ${deZahl(_jeAng[0].qm)} €/m² marktüblich (Ist ${_jeAng.map((z) => deZahl(z.ist_qm)).join(', ')} €/m² ${_jeAng[0].herkunft === 'ueber_band' ? 'über' : 'unter'} dem Band)`
          : _jeAng.map((z) => `${z.nr} ${deZahl(z.qm)} statt ${deZahl(z.ist_qm)} €/m² (${z.herkunft === 'ueber_band' ? 'über' : 'unter'} dem Band)`).join(', ')) : '')
        + ` · vermietet ${deZahl(_je.wfl_vermietet)} m² Ø ${deZahl(_je.qm_vermietet)} €/m²`
        + (pos(_je.wfl_leer) ? ` + leere Fläche ${deZahl(_je.wfl_leer)} m² mit marktüblicher Miete ${deZahl(_je.qm_leer)} €/m²` : '')
        + ' (je × 12)'
      : null;
    const _auf = !_je && ein.miete_aufteilung && pos(ein.miete_aufteilung.wfl_leer) ? ein.miete_aufteilung : null;
    const _aufDetail = _je ? _jeDetail : _auf
      ? `${_auf.herkunft_vermietet === 'ist_im_band' ? 'Ist-Miete' : 'marktübliche Miete (Ist ' + (_auf.herkunft_vermietet === 'ueber_band' ? 'über' : 'unter') + ' dem Band)'}`
        + ` auf vermieteter Fläche ${deZahl(_auf.wfl_vermietet)} m² × ${deZahl(_auf.qm_vermietet)} €/m²`
        + ` + leere Fläche ${deZahl(_auf.wfl_leer)} m² mit marktüblicher Miete ${deZahl(_auf.qm_leer)} €/m² (je × 12)`
      : null;
    if (mieteMarkt || !gewerbe) out.staffel.push(Object.assign({ pos: ein.miete_modell_ist ? 'Rohertrag Wohnen (Ist-Miete, nach dem Modell des Gutachterausschusses marktüblich)' : 'Rohertrag Wohnen (marktüblich erzielbar)', wert: round0(mieteMarkt) },
      _aufDetail ? { detail: _aufDetail } : {}));
    if (gewerbe) out.staffel.push({ pos: 'Rohertrag Gewerbe', wert: round0(gewerbe) });
    /* v3670 · Beschriftung nach Aufteilung (ein.zusatz_aufgeteilt) */
    if (stellplatz) {
      const _m = (j) => deZahl(round2((pos(j) || 0) / 12));
      if (zusatz > 0 && ein.zusatz_aufgeteilt !== true) out.staffel.push({ pos: `Zusätzliche Einnahmen (Stellplatz, Küche, Sonstiges) ${_m(zusatz)} €/Monat`, wert: stellplatz });
      else if (zusatz > 0 && _spE.ersetzt) out.staffel.push({ pos: `Stellplätze/Garagen ${_m(ein.zusatz_stellplatz_jahr)} €/Monat`
        + (pos(ein.zusatz_sonst_jahr) ? ` und sonstige Zusatzeinnahmen ${_m(ein.zusatz_sonst_jahr)} €/Monat` : ''), wert: stellplatz });
      else {
        if (_spE.stueck_jahr) out.staffel.push({ pos: `Stellplätze (${spAnz} × ${spMiete} €/Monat)`, wert: round0(_spE.stueck_jahr) });
        if (zusatz > 0) out.staffel.push({ pos: `Sonstige Zusatzeinnahmen ${_m(zusatz)} €/Monat`, wert: round0(zusatz) });
      }
    }
    /* v1057-WSON-2 · Diese Zeile stand im Rohertrag und wurde damit ueber
     * die volle Restnutzungsdauer kapitalisiert. Der Ansatz steht jetzt
     * weiter unten mit eigener Laufzeit. */
    out.staffel.push({ pos: '= Rohertrag', wert: rohertrag, summe: true });

    // Ist-Miete nur als Hinweis — sie gehoert NICHT in den Rohertrag.
    const ist = pos(ein.miete_ist_jahr);
    if (ist && mieteMarkt) {
      const abw = ((ist - mieteMarkt) / mieteMarkt) * 100;
      if (Math.abs(abw) >= 10) {
        out.hinweise.push(
          `Die Ist-Miete (${round0(ist).toLocaleString('de-DE')} €/Jahr) weicht um ${abw > 0 ? '+' : ''}${round2(abw)} % von der marktüblich erzielbaren Miete ab. `
          + 'Angesetzt wird die marktübliche Miete; eine dauerhafte Über- oder Untermiete ist als besonderes objektspezifisches Merkmal zu bewerten, nicht im Rohertrag.'
        );
      }
    }

    /* ── 2 · Bewirtschaftungskosten ─────────────────────────────────────── */
    let bwk, bwkDetail = [];
    if (String(ein.bwk_modus) === 'manuell' && pos(ein.bwk_gesamt_jahr)) {
      bwk = round0(pos(ein.bwk_gesamt_jahr));
      /* v1052-WBWK-1 · "eigene Kalkulation" ist die nichtssagendste Zeile
       * im ganzen Bericht — und steht ausgerechnet dort, wo die amtliche
       * Quote des Gutachterausschusses gerechnet wird. */
      bwkDetail.push({
        pos: ein.bwk_quote_herkunft
          ? 'Bewirtschaftungskosten (' + (ein.bwk_quote_pct != null
              ? String(ein.bwk_quote_pct).replace('.', ',') + ' % · ' : '')
            + 'Angabe des Gutachterausschusses)'
          : 'Bewirtschaftungskosten (eigene Kalkulation)',
        wert: bwk });
      /* v2382 · Stammt die Quote vom Gutachterausschuss, ist sie keine „eigene Objektkalkulation". */
      out.hinweise.push(ein.bwk_quote_herkunft
        ? 'Die Bewirtschaftungskosten sind mit der Quote des Gutachterausschusses angesetzt ('
          + (ein.bwk_quote_pct != null ? String(ein.bwk_quote_pct).replace('.', ',') + ' % ' : '')
          + 'auf den gesamten Rohertrag einschließlich Stellplätzen) — modellkonform zu seinem Liegenschaftszinssatz (§ 10 ImmoWertV).'
        : 'Die Bewirtschaftungskosten wurden aus der eigenen Objektkalkulation übernommen. Die ImmoWertV sieht dafür normierte Ansätze vor (Anlage 3) — die Abweichung ist gewollt, sollte im Dossier aber benannt werden.');
    } else {
      /* v1018 · Verwaltungskosten gelten je Wohneinheit — aber bewertet wird
       * bei einer Eigentumswohnung EINE Einheit, nicht das ganze Haus.
       * Vorher: 10 WE x 230 = 2.330 EUR bei 7.506 EUR Rohertrag, also 31 %
       * allein fuer Verwaltung. Die Bewirtschaftungskosten lagen bei 40 %
       * statt der ueblichen 12 %, und der Ertragswert entsprechend zu tief
       * (137.000 statt rund 200.000). Die Zahl der Einheiten im Gebaeude
       * bleibt fuer die Objektart-Zuordnung relevant, nicht fuer die Kosten. */
      /* D5 · ein Haus (auch „Einfamilienhaus mit Einliegerwohnung", Kürzel ZFH/EFH/DHH) ist nie eine Einheit */
      /* D8 · Regel herausgelöst nach lib/verwaltung_we.js (verwaltungEinheiten), vom Prüfer echt gerechnet (Prüfbericht D7
         Befund 5). Inhalt unverändert: D4 R3 (Anlage 3 I.1 je Wohngebäude), D5/D6 Wohnungszahl, R7 MFH mit 2 WE = ZFH,
         D7 Befund 9 Gewerbe unter 50 % (§ 181 Abs. 2 Satz 2 BewG). */
      const _vw = verwaltungEinheiten(ein, gewerbe, mieteMarkt);
      const _hausArt = _vw.hausArt, _ezfh = _vw.ezfh, we = _vw.we;
      const wfl = pos(ein.wohnflaeche_qm) || 0;
      /* v1047-WBWK-2 · Bei Wohnungseigentum gilt der hoehere Ansatz aus
       * Anlage 3 I.1 — WEG-Verwaltung, Eigentuemerversammlung,
       * Jahresabrechnung. */
      const _istWhg = !_hausArt && /etw|wohnung|whg|apartment|appartement/i.test(String(ein.objektart || ''));

      /* v1048-WBWK-2 · Traegt der Zinssatz den Vermerk agvga_nrw_2016,
       * gelten dessen Bewirtschaftungskosten — nicht die der ImmoWertV.
       * Paragraf 10: dieselben Modellansaetze, die der Ableitung zugrunde
       * lagen. Sonst rechnet man mit einem amtlichen Zinssatz und fremden
       * Kosten, und das Ergebnis sieht amtlich aus, ohne es zu sein. */
      let _nrw = null;
      if (String(ein.modellversion || '') === 'agvga_nrw_2016') {
        _nrw = nrwBwk({
          rohertrag_eur: rohertrag, wohnflaeche_qm: wfl, ist_eigentumswohnung: _istWhg,
          wohneinheiten: we, ein_wohngebaeude: _ezfh, garagen: _spOhneErtrag ? 0 : (pos(ein.garagen_anz) || 0),   /* v2541, D6 */
          stellplaetze: _spOhneErtrag ? 0 : (pos(ein.aussen_anz) || 0),
          stichtag_jahr: ein.stichtag_jahr,
        });
      }
      if (_nrw) {
        bwk = _nrw.summe_eur;
        _nrw.posten.forEach((x) => out.staffel.push(x));
        out.bwk_modell = { modell: _nrw.modell, stand: _nrw.stand,
          fortgeschrieben: _nrw.fortgeschrieben, anteil_pct: _nrw.anteil_pct,
          hinweis: _nrw.hinweis, beleg: _nrw.beleg };
        out.hinweise.push(_nrw.hinweis);
      } else {
      /* v2186 · Die Anlage-3-Ansaetze ZUM STICHTAG (bwkAnsaetze), je Objektart:
         Wohnung/EFH, Eigentumswohnung, Garage. Bis v2185 standen hier die
         unfortgeschriebenen Basiswerte (230 EUR / 9,00 EUR/m2). */
      const _A = bwkAnsaetze(ein.stichtag_jahr);
      const _aw = _A.werte;
      out.bwk_ansaetze = { stichtag_jahr: _A.stichtag_jahr, jahr_je_feld: _A.jahr_je_feld, quellen: _A.quellen, abweichend: _A.abweichend };
      const vJeWe = num(ein.bwk_verwaltung_je_we)
        ?? (_istWhg ? (_aw.verw_etw ?? BWK_TABELLE.verwaltung_je_etw_eur) : (_aw.verw_we ?? BWK_TABELLE.verwaltung_je_we_eur));
      const vJeStp = _aw.verw_garage ?? BWK_TABELLE.verwaltung_je_stellplatz_eur;
      const iJeStp = _aw.inst_garage ?? BWK_TABELLE.instandhaltung_je_stellplatz_eur;

      /* v1026 · Was im Objekt schon gepflegt ist, wird genutzt: die eigene
       * Instandhaltungsruecklage und die Leerstandsannahme aus der Prognose.
       * Das sind seine Zahlen, nicht meine Tabellenwerte — und naeher an der
       * Wirklichkeit. Fehlt beides, greift Anlage 3. */
      /* v3005 · W6 · EIGENE SAETZE SIND KEINE ANLAGE 3. Bis v3004 liefen
         bwk_verwaltung_je_we, bwk_instandhaltung_je_qm und bwk_mietausfall_pct vor den
         Anlage-3-Werten, das Etikett blieb aber „Anlage 3". Jetzt „eigene Angabe" je Posten,
         und bei amtlichem Zins (A/B/C) der Hinweis auf § 10 Abs. 1 ImmoWertV.
         Rücklage/Leerstand (unten) sind im Marktbericht-Pfad bewusst NICHT angeschlossen
         (CrossCheckService, v3005): eine WEG-Ruecklage ist keine Instandhaltung nach
         Anlage 3, und Leerstand wird nicht abgezogen (Marcel 21.10.2026, voll vermietet). */
      const vHerkunft = num(ein.bwk_verwaltung_je_we) != null ? 'eigene Angabe' : 'Anlage 3';
      let iJeQm = num(ein.bwk_instandhaltung_je_qm);
      let iHerkunft = iJeQm != null ? 'eigene Angabe' : 'Anlage 3';
      if (iJeQm == null && pos(ein.instandhaltung_ruecklage_jahr) && pos(ein.wohnflaeche_qm)) {
        iJeQm = round2(pos(ein.instandhaltung_ruecklage_jahr) / pos(ein.wohnflaeche_qm));
        iHerkunft = 'eigene Ruecklage';
      }
      if (iJeQm == null) iJeQm = _aw.inst_qm ?? BWK_TABELLE.instandhaltung_je_qm_wfl_eur;   /* v2186: zum Stichtag */
      let maPct = num(ein.bwk_mietausfall_pct);
      let maHerkunft = maPct != null ? 'eigene Angabe' : 'Anlage 3';   /* v3005 · W6 */
      if (maPct == null && pos(ein.leerstand_pct)) {
        maPct = pos(ein.leerstand_pct); maHerkunft = 'eigene Leerstandsannahme';
      }
      /* v2195 · Gewerbe nach Anlage 3: Mietausfall GETRENNT - 2 % auf den
         Wohn- und Stellplatzanteil, 4 % auf den gewerblichen Rohertrag. Bis
         hier galt EIN Satz fuer alles, je nachdem welcher Teil groesser war. */
      let _maGetrennt = null;
      /* v2790 · Punkt 3 (Marcel 22.10.2026): im REINEN Gewerbeobjekt (kein Wohn-Rohertrag)
         tragen Garagen/Stellplaetze das Mietausfallwagnis des Gewerbes, 4 % - Anlage 3 regelt
         Stellplaetze bei gewerblicher Nutzung nicht ausdruecklich; DealPilot-Ansatz wie im
         Verkehrswert-Modul. Verwaltung und Instandhaltung je Stellplatz bleiben die Anlage-3-
         Betraege je Garage zum Stichtag. Bis v2789 liefen die Stellplaetze dort mit 2 %. */
      const _spGewerbe = gewerbe > 0 && !mieteMarkt && stellplatz > 0;
      if (maPct == null) {
        if (gewerbe > 0 && rohertrag > gewerbe && !_spGewerbe) {
          _maGetrennt = { wohnen: BWK_TABELLE.mietausfall_wohnen_pct, gewerbe: BWK_TABELLE.mietausfall_gewerbe_pct };
          maPct = round2(((rohertrag - gewerbe) * _maGetrennt.wohnen + gewerbe * _maGetrennt.gewerbe) / rohertrag);
        } else {
          maPct = gewerbe > mieteMarkt
            ? BWK_TABELLE.mietausfall_gewerbe_pct : BWK_TABELLE.mietausfall_wohnen_pct;
        }
      }
      out.bwk_herkunft = { verwaltung: vHerkunft, instandhaltung: iHerkunft, mietausfall: maHerkunft };   /* v3005 · W6: verwaltung dazu */

      /* v2195 · Verwaltung Gewerbe: 3 % des gewerblichen Rohertrags (Anlage 3;
         Oberer Gutachterausschuss Brandenburg 2022-2026). Fehlte bis hier ganz. */
      const _gewJahr = Object.keys(BWK_JAHRE).map(Number).sort((a, b) => a - b)
        .filter((x) => x <= (Number(ein.stichtag_jahr) || new Date().getFullYear()) && BWK_JAHRE[x].gew_verw_pct != null).pop();
      const _gewVerwPct = _gewJahr != null ? BWK_JAHRE[_gewJahr].gew_verw_pct : 3;
      const verwGewerbe = gewerbe > 0 ? round0(gewerbe * _gewVerwPct / 100) : 0;
      const verwaltung = round0(we * vJeWe + spKosten * vJeStp) + verwGewerbe;   /* v2541: spKosten */
      /* v2210 · Instandhaltung der Gewerbeflaechen je m2 NUTZflaeche, nach
         Nutzungsart (Anlage 3: Buero/Praxen/Geschaefte 100 %, SB-Markt 50 %,
         Lager/Logistik 30 % der Wohn-Instandhaltung), zum Stichtag aus BWK_JAHRE.
         wfl ist hier seit v2210 nur der WOHNteil (CrossCheckService trennt). */
      const _GEW_SCHL = { buero_praxis_laden: 'buero', sb_markt: 'sb_markt', lager_logistik: 'lager' };
      const _gewFl = (ein.gewerbe_flaechen && typeof ein.gewerbe_flaechen === 'object') ? ein.gewerbe_flaechen : {};
      /* v2790 · Punkt 4: Anteil der Wohn-Instandhaltung ZUM STICHTAG, ungerundet (Anlage 3 II.2;
         lib/immowertv.js gewerbeInstandhaltungQm). Bis v2789 die auf 10 Cent gerundete Tabelle
         Brandenburg (Lager 2026: 4,30 statt 4,32 €/m²). */
      const _instWohnStichtag = _aw.inst_qm ?? BWK_TABELLE.instandhaltung_je_qm_wfl_eur;
      let instGewerbe = 0; const _instGewTeile = [];
      if (gewerbe > 0) {
        Object.keys(_gewFl).forEach((n) => {
          const k = _GEW_SCHL[n]; const satz = gewerbeInstandhaltungQm(k, _instWohnStichtag); const fl = pos(_gewFl[n]);
          if (satz != null && fl) { instGewerbe += fl * satz; _instGewTeile.push(Math.round(fl) + ' m² × ' + deZahl(_instWohnStichtag) + ' € × ' + GEW_INST_PCT[k] + ' %'); }
        });
      }
      instGewerbe = round0(instGewerbe);
      /* ══ v2790 · Punkt 6 (Marcel 22.10.2026): GEWERBE OHNE NUTZUNGSART -> KEIN ERTRAGSWERT ══
         Ohne Nutzungsart (Buero/Praxis/Laden, SB-Markt, Lager/Logistik) gibt es keinen
         Instandhaltungsansatz nach Anlage 3 II.2. Bis v2789 rechnete der Kern dann OHNE
         Instandhaltung fuer diese Flaeche weiter (Hinweis „NICHT angesetzt") - das ueberschaetzt
         den Ertragswert und ist ein halbes Verfahren („Kein Verfahren rechnet halb").
         Jetzt: kein Wert, Grund und die Nachfrage nach der Nutzungsart. */
      const _gewFlBekannt = Object.keys(_gewFl).some((n) => _GEW_SCHL[n] && pos(_gewFl[n]));
      if (gewerbe > 0 && (pos(ein.gewerbe_ohne_nutzung_qm) || !_gewFlBekannt)) {
        const _qm = pos(ein.gewerbe_ohne_nutzung_qm);
        const _nr = Array.isArray(ein.gewerbe_ohne_nutzung_nr) && ein.gewerbe_ohne_nutzung_nr.length ? ein.gewerbe_ohne_nutzung_nr : null;
        out.grund = 'gewerbe_ohne_nutzungsart';
        out.nachfrage = { feld: 'nutzung_gew', auswahl: Object.keys(_GEW_SCHL), einheiten: _nr };
        out.warnungen.push('Ertragswert nicht ausgewiesen: Für ' + (_qm ? Math.round(_qm) + ' m² Gewerbefläche' : 'die Gewerbefläche')
          + (_nr ? ' (' + _nr.join(', ') + ')' : '')
          + ' fehlt die Nutzungsart. Ohne sie gibt es keinen Instandhaltungsansatz nach Anlage 3 ImmoWertV (Büro/Praxen/Geschäfte 100 %, '
          + 'SB-Verbrauchermärkte 50 %, Lager/Logistik/Produktion 30 % der Wohn-Instandhaltung je m²) – ohne Instandhaltung wäre der Wert zu hoch. '
          + 'Bitte je Gewerbeeinheit die Nutzungsart angeben: Büro/Praxis/Laden, SB-Markt oder Lager/Logistik.');
        return out;
      }
      const instand = round0(wfl * iJeQm + spKosten * iJeStp) + instGewerbe;   /* v2541: spKosten */
      /* getrennt exakt rechnen, nicht ueber den gerundeten Mischsatz (1.079 statt 1.080 EUR) */
      const mietausfall = _maGetrennt
        ? round0((rohertrag - gewerbe) * _maGetrennt.wohnen / 100 + gewerbe * _maGetrennt.gewerbe / 100)
        : round0(rohertrag * maPct / 100);
      if (gewerbe > 0) {
        out.hinweise.push('Gewerbe: Verwaltung mit ' + _gewVerwPct + ' % des gewerblichen Rohertrags angesetzt'
          + (_maGetrennt ? ', Mietausfallwagnis 4 % auf Gewerbe und 2 % auf Wohnen' : '')
          + (_spGewerbe ? ', Mietausfallwagnis 4 % auch auf die Stellplätze (reines Gewerbeobjekt), Verwaltung und Instandhaltung je Stellplatz nach Anlage 3 zum Stichtag' : '')
          + '. Instandhaltung der Gewerbeflächen nach Nutzungsart (Anlage 3 II.2, Anteil der Wohn-Instandhaltung zum Stichtag): '
          + _instGewTeile.join(' + ') + ' = ' + instGewerbe.toLocaleString('de-DE') + ' €');
      }
      const betriebNul = round0(pos(ein.bwk_betrieb_nul_jahr) || 0);

      bwkDetail.push({
        pos: `Verwaltungskosten (${_ezfh ? '1 Wohngebäude (Ein-/Zweifamilienhaus)' : we + ' WE'} × ${vJeWe} €`   /* D5 · Anlage 3 I.1 je Wohngebäude */
             + (spKosten ? ` + ${spKosten} Stellpl. × ${vJeStp} €` : '')
             + (verwGewerbe ? ` + Gewerbe ${_gewVerwPct} % vom Rohertrag` : '')
             + ')',
        detail: vHerkunft === 'Anlage 3' ? null : 'eigene Angabe, nicht Anlage 3',   /* v3005 · W6 */
        wert: verwaltung });
      bwkDetail.push({ pos: `Instandhaltung (${wfl} m² × ${deZahl(iJeQm)} €`
             + (spKosten ? ` + ${spKosten} Stellpl. × ${deZahl(iJeStp)} €` : '')   /* v2382, v2541 */
             + (instGewerbe > 0 ? ` + Gewerbe ${_instGewTeile.join(' + ')}` : '') + ')',   /* v2210 */
        detail: iHerkunft === 'Anlage 3' ? null : (iHerkunft === 'eigene Angabe' ? 'eigene Angabe, nicht Anlage 3' : 'aus deiner Rücklage'),   /* v3005 · W6 */
        wert: instand });
      bwkDetail.push({ pos: _maGetrennt ? `Mietausfallwagnis (Wohnen ${_maGetrennt.wohnen} %, Gewerbe ${_maGetrennt.gewerbe} % - zusammen ${deZahl(maPct)} %)`
          : (_spGewerbe ? `Mietausfallwagnis (${deZahl(maPct)} % vom Rohertrag, Stellplätze wie Gewerbe)` : `Mietausfallwagnis (${deZahl(maPct)} % vom Rohertrag)`),
        detail: maHerkunft === 'Anlage 3' ? null : (maHerkunft === 'eigene Angabe' ? 'eigene Angabe, nicht Anlage 3' : 'aus deiner Leerstandsannahme'),   /* v3005 · W6 */
        wert: mietausfall });
      if (betriebNul) bwkDetail.push({ pos: 'Nicht umlagefähige Betriebskosten', wert: betriebNul });

      bwk = verwaltung + instand + mietausfall + betriebNul;
      /* v3005 · W6 · eigene Saetze nennen, statt alles „nach Anlage 3“ zu nennen; bei amtlichem Zins § 10 */
      const _eigen = [vHerkunft, iHerkunft, maHerkunft].some((h) => h !== 'Anlage 3');
      const _eigenListe = [vHerkunft !== 'Anlage 3' ? 'Verwaltung' : null, iHerkunft !== 'Anlage 3' ? 'Instandhaltung' : null,
        maHerkunft !== 'Anlage 3' ? 'Mietausfallwagnis' : null].filter(Boolean);
      if (_eigen && /^[ABC]$/.test(String(ein.lzs_stufe || '').toUpperCase())) {
        out.warnungen.push('Der Liegenschaftszinssatz des Gutachterausschusses ist mit den Bewirtschaftungskosten seines Modells abgeleitet. '
          + 'Mit eigenen Ansätzen (' + _eigenListe.join(', ') + ') ist der Ertragswert insoweit nicht modellkonform (§ 10 Abs. 1 ImmoWertV).');
        out.bwk_modellkonform = false;
      }
      /* v2186: statt der pauschalen Warnung „nicht indexiert" - was zum
         Stichtag gilt und was nicht aus dem Stichtagsjahr kommt. */
      if (!_nrw) {
        if (!_A.vollstaendig || !Object.keys(_aw).length) {
          out.warnungen.push('Für das Stichtagsjahr ' + _A.stichtag_jahr + ' liegen keine fortgeschriebenen Bewirtschaftungskosten (Anlage 3 ImmoWertV) vor — angesetzt sind die Basiswerte. Das Ergebnis ist insoweit vorläufig.');
        } else {
          if (_eigen) out.hinweise.push('Bewirtschaftungskosten: ' + _eigenListe.join(', ') + ' aus eigener Angabe, nicht nach Anlage 3 ImmoWertV.');
          if (!_eigen || _eigenListe.length < 3) out.hinweise.push((_eigen ? 'Übrige ' : '') + 'Bewirtschaftungskosten nach Anlage 3 ImmoWertV, fortgeschrieben zum Stichtag ' + _A.stichtag_jahr
            + (_A.abweichend.length ? ' (' + _A.abweichend.join(', ') + ')' : '') + '. Quelle: ' + _A.quellen.join('; ') + '.');
        }
      }
      }   /* v1048-WBWK-3 · Ende des Zweigs ohne Modellvorgabe */

      if (!wfl && !(ein.anzahl_we === 0 && gewerbe > 0 && !mieteMarkt)) out.hinweise.push('Ohne Wohnfläche wurden keine Instandhaltungskosten angesetzt — das überschätzt den Ertragswert.');
    }
    bwkDetail.forEach((d) => out.staffel.push(d));
    out.staffel.push({ pos: '− Bewirtschaftungskosten', wert: -round0(bwk), summe: true });

    const reinertrag = round0(rohertrag - bwk);
    out.staffel.push({ pos: '= Reinertrag', wert: reinertrag, summe: true });

    if (reinertrag <= 0) {
      out.warnungen.push('Der Reinertrag ist null oder negativ — das Ertragswertverfahren liefert hier kein sinnvolles Ergebnis.');
      return out;
    }

    /* ── 3 · Liegenschaftszinssatz ──────────────────────────────────────── */
    let lzs = pos(ein.lzs_pct);
    let lzsQuelle = ein.lzs_quelle || null;
    let lzsStufe = ein.lzs_stufe || null;
    /* v1083b-WTXT-2 · Warum der Zinssatz auf B steht, nicht nur DASS.
     * 'streuung' = amtlich und gebietsscharf, aber breit gestreut.
     * null = die uebrigen Faelle (regionaler Wert, Auffangwert, Nutzerwert). */
    const lzsGrund = ein.lzs_herabgestuft ? 'streuung' : (ein.lzs_grund || null);
    if (!lzs) {
      const fb = lzsNach256(ein.objektart, bodenwertErgebnis?.quelle?.brw_sqm, ein.anzahl_we);
      lzs = fb.pct; lzsQuelle = fb.quelle; lzsStufe = 'D';
      out.warnungen.push(fb.hinweis);
    }
    /* v1083b-WTXT-3 · Grund und Massstab wandern mit nach aussen — das
     * PDF und der Bildschirm sollen sagen koennen, WORAN gemessen wurde. */
    out.lzs = { pct: lzs, quelle: lzsQuelle, stufe: lzsStufe, grund: lzsGrund,
                streuung_pp: ein.lzs_streuung_pp ?? null,
                massstab: ein.lzs_massstab ?? null };

    /* v3009 · W3 · OBJEKTSPEZIFISCH ANGEPASSTER ZINS (§ 33, § 34 Abs. 1 ImmoWertV). `lzs` ist
       bereits der angepasste Satz (WertParameterService, lib/lzs_anpassung.js) und geht unten in
       Bodenwertverzinsung und Barwertfaktor. Die Zeile zeigt, woraus er wurde. */
    const _anp = ein.lzs_anpassung || null;
    if (_anp && _anp.angepasst && _anp.art === 'rnd_dealpilot' && Math.abs(Number(_anp.zins_pct) - lzs) < 1e-9) {
      /* v7440 · RND-Anpassung (Stufe N, lib/lzs_rnd_anpassung.js): amtlicher Satz bleibt sichtbar, Belastbarkeit wie N */
      out.lzs.anpassung = _anp;
      out.lzs.etikett = _anp.etikett;
      out.lzs.amtlich_pct = _anp.basis_pct;
      out.staffel.push({
        pos: `Liegenschaftszinssatz des Gutachterausschusses ${deZahl(_anp.basis_pct)} % → an die Restnutzungsdauer angepasst ${deZahl(lzs)} % (${_anp.etikett})`,
        detail: _anp.text + ' Der angepasste Satz gilt für Bodenwertverzinsung und Barwertfaktor (§ 34 Abs. 1 ImmoWertV).',
        wert: null,
      });
      const _rndE = pos(ein.rnd_jahre);
      if (_rndE && Math.abs(Number(_anp.rnd_objekt) - _rndE) > 0.05) {
        out.warnungen.push('Die Anpassung des Liegenschaftszinssatzes rechnet mit ' + deZahl(_anp.rnd_objekt) + ' Jahren Restnutzungsdauer, '
          + 'der Ertragswert mit ' + deZahl(_rndE) + ' Jahren. Bitte prüfen (eine Restnutzungsdauer für alle Verfahren).');
      }
    } else if (_anp && _anp.angepasst && Math.abs(Number(_anp.zins_pct) - lzs) < 1e-9) {
      out.lzs.anpassung = _anp;
      out.lzs.etikett = 'A, angepasst';
      out.staffel.push({
        pos: _anp.art === 'funktion'
          ? `Liegenschaftszinssatz nach der Funktion des Gutachterausschusses → objektspezifisch ${deZahl(lzs)} % (A, angepasst)`
          : `Liegenschaftszinssatz des Gutachterausschusses ${deZahl(_anp.basis_pct)} % → objektspezifisch angepasst ${deZahl(lzs)} % (A, angepasst)`,
        detail: _anp.text + ' § 33 ImmoWertV; der angepasste Satz gilt für Bodenwertverzinsung und Barwertfaktor (§ 34 Abs. 1).',
        wert: null,
      });
      const _rndA = Number(_anp.eingabe && _anp.eingabe.restnutzungsdauer);
      const _rndE = pos(ein.rnd_jahre);
      if (_anp.art === 'koeffizienten' && (_anp.schritte || []).some((s) => /Restnutzungsdauer/i.test(s.merkmal))
          && Number.isFinite(_rndA) && _rndE && Math.abs(_rndA - _rndE) > 0.05) {
        out.warnungen.push('Die Anpassung des Liegenschaftszinssatzes rechnet mit ' + deZahl(_rndA) + ' Jahren Restnutzungsdauer, '
          + 'der Ertragswert mit ' + deZahl(_rndE) + ' Jahren — bitte prüfen (eine Restnutzungsdauer für alle Verfahren).');
      }
    } else if (_anp && !_anp.angepasst && _anp.text) {
      out.lzs.anpassung = _anp;
      out.hinweise.push(_anp.text);
    }

    /* ── 4 · Bodenwertverzinsung ────────────────────────────────────────── */
    /* v1072-WREN-1 · NUR DER RENTIERLICHE BODENWERT WIRD VERZINST.
     *
     * Gemessen an Loehner Str. 278: das PDF rechnete "Bodenwertverzinsung
     * (144.780 EUR x 1,7 %)" — darin steckten die 826 m2 Hinterland. Mein
     * eigener Hinweistext aus v1071 behauptete das Gegenteil.
     *
     * Eine nicht selbstaendig bebaubare Gartenflaeche wirft keinen Ertrag
     * ab; sie ueber die Bodenwertverzinsung gegen den Gebaeudeertrag zu
     * rechnen, mindert den Ertragswert um etwas, das gar nicht ertragen
     * soll. Im Werkzeug des Sachverstaendigen ist das der Haken
     * "rentierlich"; § 41 ImmoWertV verlangt die getrennte Bewertung.
     *
     * Der VOLLE Bodenwert bleibt Summand am Ende — nur die Verzinsung
     * greift auf den rentierlichen Teil zu. */
    const _bwRent = (bodenwertErgebnis && Number.isFinite(Number(bodenwertErgebnis.wert_rentierlich)))
      ? Number(bodenwertErgebnis.wert_rentierlich) : bw;
    const bwVerzinsung = hatBw ? round0(_bwRent * lzs / 100) : 0;
    if (hatBw) {
      out.staffel.push({
        pos: `− Bodenwertverzinsung (${_bwRent.toLocaleString('de-DE')} € × ${deZahl(lzs)} %)`,
        detail: _bwRent !== bw
          ? 'nur der rentierliche Bodenwert; ' + (bw - _bwRent).toLocaleString('de-DE')
            + ' € nicht rentierliche Fläche bleiben außen vor (§ 41 ImmoWertV)'
          : null,
        wert: -bwVerzinsung, summe: true,
      });
      if (_bwRent !== bw) out.bodenwert_rentierlich_eur = _bwRent;
    }

    const gebReinertrag = round0(reinertrag - bwVerzinsung);
    if (hatBw) out.staffel.push({ pos: '= Gebäudereinertrag', wert: gebReinertrag, summe: true });

    /* v2540 · Marcel 20.10.2026 („so dass es richtig ist nach ImmoWertV"): der
       Kurzweg „Ertragswert = Bodenwert" ist die Annahme eines Liquidationsobjekts
       (§ 43 ImmoWertV: alsbaldige Freilegung). Eine EIGENTUMSWOHNUNG laesst sich
       nicht freilegen - dort gilt die Formel des § 28 unveraendert
       (vEW = (RE - BW x LZ) x KF + BW; ein negativer Gebaeudereinertrag mindert
       den Wert). Gemessen v2488: die leere WE 5 des Demo-MFH als ETW ergab hier
       69.558 € = ihr Bodenwertanteil, ungerundet. Beim Haus bleibt der Kurzweg,
       jetzt gerundet wie jeder Ertragswert. */
    /* ══ v2600 · E10 · NEGATIVER GEBAEUDEREINERTRAG: WEITERRECHNEN WIE DIE RICHTLINIE ══
       Marcel 21.10.2026 (E10): Ertragswertrichtlinie Anlage 3 Beispiel 4 („Hinweis auf
       ein Liquidationsobjekt"): RE 20.000, BW 480.000, 7 %, RND 5 -> Gebaeudereinertrag
       −13.600, Gebaeudeertragswert −55.760, vorlaeufiger Ertragswert 424.240 € (gerundet
       425.000). Die Richtlinie rechnet „aus methodischen Gruenden" weiter und nennt den
       hoeheren Bodenwert nur als HINWEIS. Bis v2595 setzte der Kern beim Haus
       Ertragswert = Bodenwert (480.000) - das ist die Annahme einer alsbaldigen
       Freilegung (§ 43), ohne deren Kosten. Jetzt: § 28 unveraendert, daneben der
       Bodenwert als Liquidationshinweis (§ 8 Abs. 3: Freilegungskosten). */
    const _etw = !istHausArt(ein.objektart) && /etw|wohnung|whg|apartment|appartement/i.test(String(ein.objektart || ''));   /* wie _istWhg oben */
    if (hatBw && gebReinertrag <= 0 && !_etw) {
      out.liquidationshinweis = { bodenwert_eur: round0(bw),
        hinweis: 'Liquidationsobjekt prüfen: Die Bodenwertverzinsung übersteigt den Reinertrag, der Gebäudereinertrag ist negativ. '
          + 'Der Bodenwert (' + round0(bw).toLocaleString('de-DE') + ' €) liegt über dem vorläufigen Ertragswert, das Gebäude trägt rechnerisch nichts bei. Ob das Objekt alsbald freigelegt wird '
          + 'und welche Freilegungskosten anfallen, ist als besonderes objektspezifisches Grundstücksmerkmal zu prüfen (§ 8 Abs. 3, § 43 ImmoWertV). '
          + 'Gerechnet ist wie in der Ertragswertrichtlinie (Anlage 3, Beispiel 4) mit der Formel des § 28.' };
      out.hinweise.push(out.liquidationshinweis.hinweis);
    }
    if (hatBw && gebReinertrag <= 0 && _etw) {
      out.hinweise.push('Der Gebäudereinertrag ist null oder negativ: Die Bodenwertverzinsung auf den Bodenwertanteil übersteigt den Reinertrag. '
        + 'Eine Eigentumswohnung kann nicht freigelegt werden (§ 43 ImmoWertV), deshalb rechnet die Formel des § 28 unverändert weiter.');
    }

    /* ── 5 · Restnutzungsdauer und Barwertfaktor ────────────────────────── */
    const G = pos(ein.gnd_jahre) || gnd(ein.objektart);
    /* FIX-NEUBAU: Beim Neubau gilt die volle Nutzungsdauer, auch wenn der
     * Aufrufer eine Restnutzungsdauer mitgibt (der Quercheck deckelt auf GND-10). */
    let R = istNeubau(ein.baustatus) ? null : pos(ein.rnd_jahre);
    let rndInfo = null;
    if (!R) {
      rndInfo = rnd(G, ein.baujahr, ein.baustatus, ein.stichtag_jahr,
        /* v1047-WA2-2 */
        { mod_punkte: ein.mod_punkte, kernsaniert: ein.kernsaniert,
          sanierungsjahr: ein.sanierungsjahr });
      R = rndInfo.jahre;
      if (rndInfo.hinweis) out.hinweise.push(rndInfo.hinweis);
    }
    if (!R) {
      out.warnungen.push('Ohne Restnutzungsdauer kein Barwertfaktor — Baujahr oder Restnutzungsdauer angeben.');
      return out;
    }
    out.nutzungsdauer = { gnd: G, rnd: R, modell: rndInfo ? rndInfo.modell : 'manuell', alter: rndInfo ? rndInfo.alter : null };
    if (!GND_TABELLE.geprueft && !pos(ein.gnd_jahre) && !gndNachAnlage1Belegt(ein.objektart)) {   /* v2382 */
      out.warnungen.push('Die Gesamtnutzungsdauer stammt aus einer noch nicht gegen Anlage 1 ImmoWertV verifizierten Tabelle.');
    }

    const V = barwertfaktor(lzs, R);
    out.barwertfaktor = V;
    out.staffel.push({ pos: `× Barwertfaktor (${deZahl(lzs)} % / ${deZahl(R)} Jahre)`, wert: null, faktor: V });

    const gebErtragswert = round0(gebReinertrag * V);
    out.staffel.push({ pos: '= Gebäudeertragswert', wert: gebErtragswert, summe: true });

    /* ── 6 · Ertragswert ────────────────────────────────────────────────── */
    /* v1057-WSON-3 · Sonstige Ertraege mit EIGENER Dauer. Eine Kueche haelt
     * fuenfzehn Jahre, das Gebaeude fuenfzig; sie ueber den Barwertfaktor des
     * Gebaeudes zu kapitalisieren waere eine Ueberbewertung um ein Vielfaches.
     * Vorgabe 15 Jahre, ueber sonstige_dauer_jahre einstellbar. */
    let sonstigeBarwert = 0;
    if (sonstige > 0) {
      const _dauer = Math.min(pos(ein.sonstige_dauer_jahre) || 15, R);
      const _vS = barwertfaktor(lzs, _dauer);
      sonstigeBarwert = round0(sonstige * _vS);
      out.staffel.push({ pos: '+ sonstige Erträge (' + (pos(ein.zusatz_kueche_jahr) ? 'davon Küche/Möblierung ' + round0(ein.zusatz_kueche_jahr).toLocaleString('de-DE') + ' €, ' : '')   /* v3670 */
        + round0(sonstige).toLocaleString('de-DE')
        + ' € × Barwertfaktor ' + _vS.toFixed(2).replace('.', ',') + ' für ' + _dauer + ' Jahre)',
        wert: sonstigeBarwert });
      out.hinweise.push('Sonstige Erträge (z. B. Küche, Möblierung) sind mit einer eigenen '
        + 'Laufzeit von ' + _dauer + ' Jahren angesetzt, nicht über die Restnutzungsdauer des '
        + 'Gebäudes. Sie haften an einer Sache, nicht am Bauwerk.');
      out.sonstige_ertraege = { jahr: round0(sonstige), dauer_jahre: _dauer,
                                barwertfaktor: _vS, barwert_eur: sonstigeBarwert };
    }
    let ertragswert = gebErtragswert + bw + sonstigeBarwert;
    /* ══ v2770 · § 29 ALS GEGENRECHNUNG ══════════════════════════════════════
       Uebernommen aus dem Verkehrswert-Modul V4.2.6 (Variante „vereinfacht"): das
       vereinfachte Verfahren steht neben dem allgemeinen, mit demselben Zins, derselben
       RND und denselben gerundeten Faktoren wie in den amtlichen Beispielen
       (Barwertfaktor zweistellig, Abzinsungsfaktor vierstellig). Verzinst bzw.
       abgezinst wird nur der rentierliche Bodenwert; ein nicht rentierlicher Anteil
       (§ 41, selbststaendig nutzbare Teilflaeche/Hinterland) kommt ungekuerzt dazu -
       wie EW-RL Anl. 3 Bsp. 3. Der ausgewiesene Wert bleibt der des § 28; die
       Differenz entsteht nur aus der Rundung der Faktoren (EW-RL Bsp. 1: 63 €). */
    const _af29 = abzinsungsfaktor(lzs, R);
    if (hatBw && _af29 != null) {
      const _br29 = round0(reinertrag * V), _bwa29 = round0(_bwRent * _af29), _nr29 = round0(bw - _bwRent);
      const _v29 = _br29 + _bwa29 + _nr29 + sonstigeBarwert;
      out.vereinfacht = { rechtsgrundlage: '§ 29 ImmoWertV', barwertfaktor: V, abzinsungsfaktor: _af29,
        barwert_reinertrag_eur: _br29, bodenwert_abgezinst_eur: _bwa29, bodenwert_nicht_rentierlich_eur: _nr29,
        sonstige_ertraege_eur: sonstigeBarwert, vorlaeufiger_ertragswert_eur: _v29,
        differenz_zu_28_eur: _v29 - round0(ertragswert) };
    }
    if (hatBw) out.staffel.push({ pos: '+ Bodenwert', wert: bw });
    /* WPDF12-4 · Ohne Bodenwert und ohne boG ist "vorlaeufiger Ertragswert"
     * dieselbe Zahl wie der Gebaeudeertragswert eine Zeile darueber. */
    if (hatBw || num(ein.bog_eur)) {
      out.staffel.push({ pos: '= vorläufiger Ertragswert', wert: round0(ertragswert), summe: true });
    }

    const bog = num(ein.bog_eur);
    /* v2600 · E2/E3 · boG aus Mietabweichung/Leerstand (CrossCheckService), je eine Zeile */
    const _bogP = Array.isArray(ein.bog_posten) ? ein.bog_posten.filter((x) => x && num(x.wert)) : [];
    const _bogPSum = _bogP.reduce((a, x) => a + round0(num(x.wert)), 0);
    if (hatBw && ein.vorlaeufig_vor_bog && !_bogP.length && !bog) {
      const _z = out.staffel[out.staffel.length - 1];
      if (_z && _z.pos === '= vorläufiger Ertragswert') _z.pos = '= vorläufiger Ertragswert (vor besonderen objektspezifischen Grundstücksmerkmalen)';
    }
    _bogP.forEach((x) => out.staffel.push({ pos: x.pos, detail: x.detail || null, wert: round0(num(x.wert)) }));
    ertragswert += _bogPSum;
    if (bog && bog !== 0) {
      ertragswert += bog;
      out.staffel.push({
        pos: 'besondere objektspezifische Merkmale',
        detail: ein.bog_grund || null,
        wert: round0(bog),
      });
      if (!ein.bog_grund) out.hinweise.push('Besondere objektspezifische Merkmale sind ohne Begründung angesetzt. Ohne Begründung sind sie im Dossier nicht verwertbar.');
    }
    if ((bog && bog !== 0) || _bogP.length) {
      out.staffel.push({ pos: ein.vorlaeufig_vor_bog ? '= Ertragswert (insoweit vorläufig)' : '= Ertragswert', wert: round0(ertragswert), summe: true });
    }

    out.wert = rundeSinnvoll(ertragswert);
    out.wert_ungerundet = round0(ertragswert);
    out.vollstaendig = true;

    /* ── 7 · Belastbarkeit ──────────────────────────────────────────────── */
    out.belastbarkeit = belastbarkeit({
      lzsStufe, lzsGrund, bwkGeprueft: BWK_TABELLE.geprueft,
      /* v2390 · die Ebene des Zinses (WPS.zinsHerkunft) - nur wenn er auch
         angekommen ist; sonst rechnet dieser Kern mit § 256 selbst. */
      lzsHerkunft: pos(ein.lzs_pct) ? (ein.lzs_herkunft || null) : null,
      lzsNEtikett: ein.lzs_n_etikett || null,
      /* v7440 · RND-Anpassung (Stufe N): Belastbarkeit wie Stufe N */
      lzsRndAnpassung: !!(out.lzs && out.lzs.anpassung && out.lzs.anpassung.art === 'rnd_dealpilot' && out.lzs.anpassung.angepasst),
      bodenwertQuelle: bodenwertErgebnis?.quelle?.herkunft,
      hatWohnflaeche: !!pos(ein.wohnflaeche_qm),
      hatRnd: !!R,
      warnungen: out.warnungen.length,
    });

    // Sensitivitaet: was macht ein halber Punkt? Das ist die ehrlichste Angabe
    // im ganzen Verfahren — sie zeigt, wie sehr alles an dieser einen Zahl haengt.
    /* v2580 · DIESELBE Rechnung wie oben, nur mit Zins + 0,5: verzinst wird der
       RENTIERLICHE Bodenwert (§ 41), und die sonstigen Ertraege laufen mit. Hier
       stand `bw * (lzs + 0.5)` - mit Hinterland/Teilflaeche verzinste die
       Sensitivitaet den vollen Bodenwert (EW-RL Anl. 3 Bsp. 3: 227.000 statt 265.000). */
    const V2 = barwertfaktor(lzs + 0.5, R);
    if (V2) {
      const _sonst2 = sonstige > 0 ? round0(sonstige * barwertfaktor(lzs + 0.5, Math.min(pos(ein.sonstige_dauer_jahre) || 15, R))) : 0;
      const alt = round0(bw + (reinertrag - round0(_bwRent * (lzs + 0.5) / 100)) * V2 + _sonst2 + (bog || 0) + _bogPSum);
      out.sensitivitaet = {
        lzs_plus_05: { lzs_pct: round2(lzs + 0.5), wert: rundeSinnvoll(alt), abweichung_pct: round2(((alt - ertragswert) / ertragswert) * 100) },
      };
    }

    return out;
  },
};

function rundeSinnvoll(v) {
  if (v == null) return null;
  const step = v >= 500000 ? 5000 : v >= 100000 ? 1000 : 500;
  return Math.round(v / step) * step;
}

function belastbarkeit({ lzsStufe, lzsGrund = null, lzsHerkunft = null, lzsNEtikett = null, lzsRndAnpassung = false, bwkGeprueft, bodenwertQuelle,
                        hatWohnflaeche, hatRnd, warnungen }) {
  let p = 100;
  const abzuege = [];
  /* v7440 · der an die Restnutzungsdauer angepasste Zins zaehlt wie Stufe N (−25), auch wenn der Ausgangssatz A/B/C ist */
  const stufe = lzsRndAnpassung ? 'N' : String(lzsStufe || 'D').toUpperCase();
  if (lzsRndAnpassung) lzsNEtikett = 'RND-Anpassung';
  /* v1083b-WTXT-1 · Der Text war falsch beschriftet. Stufe B entsteht in den
   * meisten Faellen NICHT, weil der Wert regional waere — er ist kreisscharf
   * und amtlich —, sondern weil seine Streuung ueber dem Massstab liegt.
   * "Regional statt kreisscharf" behauptete etwas ueber die Herkunft, was
   * nicht stimmte, und verdeckte den wahren Grund. Jetzt sagt der Abzug,
   * was er meint; `lzsGrund` kommt aus stufeNachStreuung. */
  if (stufe === 'B') {
    p -= 12;
    abzuege.push(lzsGrund === 'streuung'
      ? 'Liegenschaftszinssatz amtlich, aber mit großer Streuung (−12)'
      : 'Liegenschaftszinssatz regional statt kreisscharf (−12)');
  }
  /* v1022 · Die Marktableitung nutzt echte Preise, der gesetzliche
   * Auffangwert gar keine. Der Abstand im Abzug muss das abbilden. */
  /* v2390 · Stufe C ist hier fast nie eine Marktableitung, sondern ein
   * amtlicher Satz mit duenner Datenbasis oder der Nachbarwert desselben
   * Ausschusses. Der Text folgt der Herkunft, nicht dem Buchstaben. */
  if (stufe === 'C') {
    p -= 20;
    abzuege.push('Liegenschaftszinssatz ' + ((lzsHerkunft && lzsHerkunft.etikett) || 'indikativ, nicht objektgenau') + ' (−20)');
  }
  /* v2390 · Landeswert, Bundesdurchschnitt oder Rueckfallwert auf Stufe A
   * sind nicht der oertliche Satz - bisher ohne jeden Abzug. */
  if (stufe === 'A' && lzsHerkunft
      && ['landeswert', 'bundesdurchschnitt', 'regional', 'rueckfall'].indexOf(lzsHerkunft.ebene) >= 0) {
    p -= 12;
    abzuege.push('Liegenschaftszinssatz ' + lzsHerkunft.etikett + ', nicht der örtliche Satz (−12)');
  }
  /* v2401 · Stufe N (DealPilot-Formel): gemessen genauer als § 256 BewG
   * (typ. Abweichung 0,6 gegen 0,8 Prozentpunkte), aber nie amtlich und nicht
   * fuer diesen Ort ermittelt - deshalb zwischen C (−20) und D (−40). */
  /* v2600 · Stufe N als DealPilot-Landesmittel (v2611) traegt ihren eigenen Namen */
  if (stufe === 'N') { p -= 25; abzuege.push('Liegenschaftszinssatz ' + (lzsNEtikett === 'RND-Anpassung' ? 'an die Restnutzungsdauer angepasst (DealPilot-Anpassung)' : lzsNEtikett && /Landesmittel/.test(lzsNEtikett) ? 'als ' + lzsNEtikett : 'abgeleitet aus der DealPilot-Formel') + ', nicht amtlich (−25)'); }
  if (stufe === 'D') { p -= 40; abzuege.push('Liegenschaftszinssatz nur gesetzlicher Auffangwert (−40)'); }
  if (stufe === 'E') { p -= 10; abzuege.push('Liegenschaftszinssatz vom Nutzer gesetzt (−10)'); }
  if (!bwkGeprueft) { p -= 8; abzuege.push('Bewirtschaftungskosten-Tabelle ungeprüft (−8)'); }
  if (bodenwertQuelle && bodenwertQuelle !== 'boris') {
    p -= 10;
    abzuege.push(bodenwertQuelle === 'eigene_angabe'   /* v2390 */
      ? 'Bodenrichtwert aus eigener Angabe, nicht amtlich abgerufen (−10)'
      : 'Bodenrichtwert nicht amtlich abgerufen (−10)');
  }
  if (!hatWohnflaeche) { p -= 8; abzuege.push('Wohnfläche fehlt (−8)'); }
  if (!hatRnd) { p -= 15; abzuege.push('Restnutzungsdauer geschätzt (−15)'); }
  if (warnungen > 2) { p -= 5; abzuege.push('mehrere Warnungen (−5)'); }
  p = Math.max(10, Math.min(100, p));
  return {
    pct: p,
    label: belastbarkeitLabel(p),
    abzuege,
  };
}
function belastbarkeitLabel(p) { return p >= 80 ? 'Hoch' : p >= 60 ? 'Mittel' : p >= 40 ? 'Niedrig' : 'Sehr niedrig'; }

/* ══ v2595 · MODELLPRUEFUNG DES LIEGENSCHAFTSZINSES IN DER BELASTBARKEIT ══════
   Je Merkmal (Miete, Restnutzungsdauer, Objektgroesse), das ausserhalb der
   Stichprobe des verwendeten Satzes liegt, ABZUG.abweichend Punkte; je Merkmal,
   das der Satz nicht angibt, ABZUG.unbekannt. Moderat: der Zins bleibt amtlich,
   nur seine Uebertragbarkeit auf dieses Objekt ist eingeschraenkt (zum Vergleich
   Stufe B −12, C −20). Ohne Satz mit Modelldaten (Stufe D/N, eigene Angabe)
   kein Abzug - dort steht der Abzug der Stufe schon da.
   Die Schwellen sind DealPilot-Hinweisschwellen (lib/modellpruefung.js), keine
   gesetzliche Grenze. */
const _MP_ABZUG = MP_ABZUG;   /* eine Stelle: lib/modellpruefung.js */
function belastbarkeitMitModell(bel, mp) {
  if (!bel || !mp || !mp.geprueft || !mp.merkmale) return bel;
  const neu = { pct: bel.pct, label: bel.label, abzuege: (bel.abzuege || []).slice() };
  const name = { miete: 'Miete', rnd: 'Restnutzungsdauer', flaeche: 'Objektgröße' };
  let p = bel.pct;
  for (const k of ['miete', 'rnd', 'flaeche']) {
    const m = mp.merkmale[k];
    if (!m) continue;
    /* v7440 · RND an den Zins angepasst: der Abzug der Stufe N steht schon da, kein zweiter */
    if (k === 'rnd' && m.angepasst) continue;
    if (m.status === 'abweichend') {
      p -= _MP_ABZUG.abweichend;
      neu.abzuege.push(name[k] + ' außerhalb des Modells des Liegenschaftszinses ('
        + (k === 'miete' ? (m.abweichung_pct > 0 ? '+' : '−') + Math.round(Math.abs(m.abweichung_pct)) + ' % gegen Ø '
            + Number(m.satz).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²'
          : k === 'rnd' ? Math.round(m.ansatz) + ' gegen Ø ' + Math.round(m.satz) + ' Jahre'
          : Math.round(m.ansatz).toLocaleString('de-DE') + ' gegen Ø ' + Math.round(m.satz).toLocaleString('de-DE') + ' m²')
        + ') (−' + _MP_ABZUG.abweichend + ')');
    } else if (m.status === 'unbekannt') {
      p -= _MP_ABZUG.unbekannt;
      neu.abzuege.push(name[k] + ' im Modell des Liegenschaftszinses nicht angegeben, nicht prüfbar (−' + _MP_ABZUG.unbekannt + ')');
    }
  }
  neu.pct = Math.max(10, Math.min(100, p));
  neu.label = belastbarkeitLabel(neu.pct);
  if (neu.pct !== bel.pct) neu.vor_modellpruefung = bel.pct;
  return neu;
}
