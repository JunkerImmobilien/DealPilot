'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   DealPilot V36 — DealScore 2.0 Bridge & Render
   Verbindet Calc-State mit DealScore2.compute() und rendert die Karte
   direkt unter dem bestehenden DealScore.
═══════════════════════════════════════════════════════════════════════════ */

/**
 * Baut aus den aktuellen Eingabe-Feldern und State.kpis ein deal-Objekt für DealScore2.
 * Tolerant: alle Felder optional.
 */
function _buildDeal2FromState() {
  var k = (window.State && State.kpis) ? State.kpis : {};
  var deal = {};

  // V41-Fix: korrekte Keys aus State.kpis (nmy nicht nmr, ekr für Cash-on-Cash)
  // Rendite
  deal.bruttorendite = k.bmy;             // %
  deal.nettorendite  = k.nmy;             // %  (war fälschlich .nmr)
  deal.cashflowMonatlich = (k.cf_m != null) ? k.cf_m : (k.cf_ns != null ? k.cf_ns / 12 : null);

  // Cash-on-Cash = EK-Rendite p.a. (= jährlicher CF / EK × 100)
  // V108 BUG-FIX: Bei 0 € Eigenkapital ist Cash-on-Cash mathematisch undefiniert (Division durch 0).
  // Vorher wurde es als 0 % bewertet → ergab 0/100 Punkte (falsch — Vollfinanzierung mit positivem
  // CF ist Hebel-Optimum, nicht 0).
  // Jetzt: bei EK ≤ 0 explizit auf ein "unendlich gut/schlecht"-Marker setzen, der vom
  // Engine-Interpolator korrekt verarbeitet wird.
  var jahresCfV108 = k.cf_ns != null ? k.cf_ns
                    : (deal.cashflowMonatlich != null ? deal.cashflowMonatlich * 12 : null);
  // Eigenkapital aus State berechnen (= GI - Darlehen)
  var ekV108 = null;
  if (window.State && State.gi) {
    var d1V108 = v('d1');
    var d2V108 = v('d2');
    var darlV108 = d1V108 + d2V108 + (State.dw_summe || 0);   /* v3215 · W-17: + weitere Darlehen ab Kauf */
    /* v2144: ohne Darlehen entfallen DSCR und LTV im Investor Deal
       Score, statt mit 0 bzw. 85 Punkten zu Buche zu stehen. Die
       Summe steht hier schon — sie wird nur weitergereicht. */
    deal.darlehen = darlV108;
    /* v3076 · Marktwert für die Grenze „Darlehen über Marktwert" der Zwei-Score-Rechnung -
       dieselbe Regel wie dealscore.js (Kaufpreis + Wertpuffer K.wp_kpi). Der bisherige
       Score liest ihn nicht. */
    var kpMwV3076 = v('kp');
    if (k.wp_kpi != null && isFinite(Number(k.wp_kpi)) && kpMwV3076 > 0) deal.marktwert = kpMwV3076 + Number(k.wp_kpi);
    ekV108 = State.gi - darlV108;   // kann auch negativ werden (Über-Finanzierung)
  }

  if (ekV108 != null && ekV108 <= 0) {
    // Vollfinanzierung (oder darüber hinaus): Hebel maximal
    if (jahresCfV108 != null && jahresCfV108 > 0) {
      // Positiver Cashflow ohne EK = Hebel-Optimum → maximaler Cash-on-Cash-Score
      deal.cashOnCash = 999;        // wird vom Interpolator auf den höchsten Punkt-Wert gemappt (100)
      deal._cocReason = 'vollfinanzierung_positiv';
    } else if (jahresCfV108 != null && jahresCfV108 < 0) {
      // Negativer Cashflow ohne EK = Verlust ohne Eigenkapital-Einsatz → niedriger Score
      deal.cashOnCash = -50;        // klarer negativer Wert → wird auf niedrige Punkte gemappt
      deal._cocReason = 'vollfinanzierung_negativ';
    } else {
      // CF ≈ 0: neutral
      deal.cashOnCash = 0;
      deal._cocReason = 'vollfinanzierung_neutral';
    }
  } else if (k.ekr4 && k.ekr4.k2 != null && isFinite(k.ekr4.k2) && ekV108 > 0) {
    /* v4760 (Marcel 25.11.2026): Rendite-Grundlage des Investor Deal Score ist
       die EK-Rendite Stufe 2 „nach Steuer" aus DpEkRendite (Überschuss nach
       Steuer + Tilgung, durch EK), nicht mehr Cash-on-Cash vor Steuer. Das
       Vermögensdelta (Stufe 3/4) zählt in keinem Score: es ist eine Annahme
       und steckt über den Wertpuffer schon im Score. Schlüssel bleibt
       „cashOnCash", damit gespeicherte Gewichte gelten. */
    deal.cashOnCash = k.ekr4.k2;
    deal._cocStufe = 'k2';
  } else if (k.ekr != null && isFinite(k.ekr) && ekV108 > 0) {
    // Rückfall ohne Stufenrechnung: State.kpis.ekr (= cf_op / ek * 100, VOR Steuern seit v1442)
    deal.cashOnCash = k.ekr;
    deal._cocStufe = 'coc';
  } else {
    // Fallback: aus CF und EK selbst rechnen
    if (jahresCfV108 != null && ekV108 != null && ekV108 > 0) {
      deal.cashOnCash = (jahresCfV108 / ekV108) * 100;
      deal._cocStufe = k.cf_ns != null ? 'coc_ns' : 'coc';   /* v6100 · E3: Cashflow (nach Steuer, sonst vor Steuer) durch EK, der Name im Score folgt */
    }
  }
  // Eigenkapital für andere Berechnungen (Eigenkapitalquote in Finanzierung)
  // V108: bei EK ≤ 0 kann die Quote auch 0 oder negativ sein — das ist ok, Interpolator handhabt's
  var ek2 = (ekV108 != null) ? ekV108 : null;

  // Finanzierung
  deal.dscr     = k.dscr;
  /* v1445: bei Sanierungsfinanzierung bewertet der Score den LTV nach Sanierung,
     ohne eingetragenen Wert die LTC - nicht den LTV gegen den Kaufpreis (250 %). */
  deal.ltv      = k.san_fin ? (k.ltv_soll != null ? k.ltv_soll : k.ltc) : k.ltv;       // bereits in %
  deal.zinsSatz = v('d1z');    // wir nehmen den Zins der Hauptfinanzierung
  deal.tilgung  = v('d1t');
  deal.eigenkapitalQuote = (ek2 != null && State.gi > 0) ? (ek2 / State.gi) * 100 : null;

  // Risiko
  // V36: Diese Felder existieren teilweise schon (leerstand, instandhaltung) und teilweise neu
  // V63.3: Korrekte Field-ID 'leerstand' (vorher 'leer' — das gab's nicht)
  deal.leerstandPct        = v('leerstand');
  // V63.3: Instandhaltung-KPI berechnen aus echten Bewirtschaftungs-Feldern.
  // Vorher las der Code 'bewk_h' das es nicht gibt → KPI wurde nie als ausgefüllt erkannt.
  // Echte Felder (Tab Bewirtschaftung):
  //   - weg_r        = WEG-Rücklage / Jahr (Hausgeld-Anteil für Rücklagen)
  //   - eigen_r      = Eigene Instandhaltungsrücklage / Jahr
  //   - hg_nul       = Hausgeld nicht-umlagefähig / Jahr (enthält i.d.R. Verwaltung + Rücklage)
  // Wir nehmen WEG-Rücklage + eigene Rücklage als jährliche Instandhaltungsbasis.
  // Wenn beides leer aber Hausgeld nicht-umlagefähig vorhanden: Schätzung 35% davon (typisch).
  var nkm     = v('nkm');
  var ze      = v('ze') || 0;   // v481: Zusatzeinnahmen (Stellplatz etc.) - Teil der Ist-Kaltmiete
  var wegR    = v('weg_r');
  var eigenR  = v('eigen_r');
  var hgNul   = v('hg_nul');
  var instJahr = (wegR > 0 ? wegR : 0) + (eigenR > 0 ? eigenR : 0);
  if (instJahr === 0 && hgNul > 0) {
    // Fallback: ca. 35% des nicht-umlagefähigen Hausgelds sind typischerweise Rücklage
    instJahr = hgNul * 0.35;
  }
  if (nkm > 0 && instJahr > 0) {
    deal.instandhaltungPctNkm = (instJahr / (nkm * 12)) * 100;
  }
  deal.zustand              = g('ds2_zustand') || null;
  // V37: Sterne-Bewertung Q&Z dominiert das Zustand-Dropdown wenn Werte da sind.
  // Durchschnitt aus 4 Sternen (Küche/Bad/Boden/Fenster) → kategoriales Mapping.
  // V42: Zusätzlich als eigener KPI deal.qualitaetSterne (1-5) für die Risiko-Kategorie
  if (window.StarRating && typeof StarRating.getAverage === 'function') {
    var avgInfo = StarRating.getAverage();
    if (avgInfo && avgInfo.count > 0) {
      var a = avgInfo.avg;
      deal.qualitaetSterne = a;            // V42: 1-5 für DS2 KPI "Qualität & Zustand"
      /* v1851 · Die Sterne sind durch die Gewerke-Stufen ersetzt (N4).
         getAverage() liefert jetzt zuerst den Mittelwert der Standardstufen
         je Gewerk (quelle 'gewerke') - das ist QUALITAET, kein Zustand. Den
         Zustand sagt dann das Feld ds2_zustand selbst. Nur die alten Sterne
         (quelle 'sterne', Altobjekte ohne Gewerke-Stufen) duerfen das
         Zustands-Dropdown wie bisher ueberstimmen. */
      if (avgInfo.quelle !== 'gewerke') {
        deal.zustand =
          a >= 4.5 ? 'neubau' :
          a >= 3.5 ? 'gut' :
          a >= 2.5 ? 'normal' :
          a >= 1.5 ? 'renovierungsbeduerftig' :
                     'stark_sanierungsbeduerftig';
      }
      deal._sternebewertung = avgInfo;
    }
  }
  deal.energieKlasse        = g('ds2_energie') || null;
  deal.mietausfallRisiko    = g('ds2_mietausfall') || null;

  // Lage
  var wfl = v('wfl');
  /* v3279 · Ist-Miete je m² OHNE Zuschläge (Stellplatz, Küche): verglichen wird mit der Marktmiete
     der Wohnfläche. v481 rechnete nkm+ze und liess die Miete über dem Markt erscheinen, obwohl
     Stellplatz und Küche extra vermietet sind (Marcel 10.11.2026). */
  if (nkm > 0 && wfl > 0) deal.istMieteEurQm = nkm / wfl;
  deal.marktmieteEurQm      = v('ds2_marktmiete') || null;
  deal.mietwachstumPct      = v('mietstg');
  deal.bevoelkerung         = g('ds2_bevoelkerung') || null;
  deal.nachfrage            = g('ds2_nachfrage') || null;
  // V38: mikrolage liest das ALTE Feld (deutsche Strings) und mappt auf DS2-Enum
  // Werte alt: "Sehr schwach"/"Schwach"/"Durchschnittlich"/"Gut"/"Sehr gut"
  // Nach V38-Refactor sind die value-Attribute schon enums: sehr_schwach/schwach/durchschnittlich/gut/sehr_gut
  // Mapping auf DS2-Enums:
  var mlRaw = g('mikrolage');
  var mlMap = {
    'sehr_gut': 'sehr_gut',
    'gut': 'gut',
    'durchschnittlich': 'mittel',
    'schwach': 'einfach',
    'sehr_schwach': 'problematisch',
    // Falls ein alter Datensatz noch deutsche Labels hat (vor V38)
    'Sehr gut': 'sehr_gut', 'Gut': 'gut',
    'Durchschnittlich': 'mittel', 'Schwach': 'einfach', 'Sehr schwach': 'problematisch'
  };
  deal.mikrolage = mlMap[mlRaw] || null;

  // Upside
  // Eigener Faktor = Kaufpreis / Jahreskaltmiete
  var kp = v('kp');
  if (kp > 0 && nkm > 0) deal.eigenerFaktor = kp / (nkm * 12);
  deal.marktFaktor          = v('ds2_marktfaktor') || null;
  /* v5625 · Marcel 01.12.2026: „das sollte eingetragen werden, wenn ein Bericht das liefert, mit dem Vermerk“.
     Sind Marktmiete oder Marktfaktor leer und liegt ein Stufe-3-Bericht vor, kommen sie aus dem Bericht:
     Marktmiete = Vergleichsmiete des ganzen Hauses (Mittel der Wohnungen nach Flaeche, ew_miete_markt_haus_qm),
     ersatzweise die Vergleichsmiete des Berichts; Marktfaktor = massgebender Wert / Rohertrag des Berichts.
     Damit gehen Ist-/Marktmiete, Mietsteigerungs-Potenzial und Faktor vs. Markt ein. Eine eigene Eingabe
     im Feld schlaegt den Bericht. Der Vermerk steht an der Kennzahl (window._ds2BerichtVermerk). */
  var _verm = {};
  try {
    var _B = window.DpWertZielbild && typeof DpWertZielbild.bericht === 'function' ? DpWertZielbild.bericht() : null;
    if (_B && Number(_B.wert_stufe) >= 3) {
      var _bNr = 'aus Marktbericht Nr. ' + (_B.report_id || _B.id) + (_B.created_at ? ' vom ' + new Date(_B.created_at).toLocaleDateString('de-DE') : '');
      var _mm = Number(_B.ew_miete_markt_haus_qm) > 0 ? Number(_B.ew_miete_markt_haus_qm) : (Number(_B.ew_miete_vergleich_qm) > 0 ? Number(_B.ew_miete_vergleich_qm) : null);
      if (deal.marktmieteEurQm == null && _mm) {
        deal.marktmieteEurQm = _mm;
        _verm.marktVsIst = _verm.mietsteigerung = _bNr + ' (Marktmiete ' + _mm.toFixed(2).replace('.', ',') + ' €/m²)';
      }
      var _wA = (window.State && State.wert_anker && State.wert_anker.wert > 0) ? State.wert_anker.wert : null;
      var _roh = Number(_B.ew_rohertrag_eur) > 0 ? Number(_B.ew_rohertrag_eur) : null;
      if (deal.marktFaktor == null && _wA && _roh) {
        deal.marktFaktor = _wA / _roh;
        _verm.kaufpreisFaktor = _bNr + ' (Wert ' + Math.round(_wA).toLocaleString('de-DE') + ' € / Rohertrag ' + Math.round(_roh).toLocaleString('de-DE') + ' €)';
      }
    }
  } catch (_eV) { /* ohne Bericht wie bisher */ }
  window._ds2BerichtVermerk = _verm;
  deal.wertsteigerung       = g('ds2_wertsteigerung') || null;
  deal.entwicklungsmoeglichkeiten = g('ds2_entwicklung') || null;
  /* v6100 · E1: im Bestand (Objekt-Cockpit bzw. Ist-Ansicht eines gewonnenen Objekts) keine Kaufempfehlung.
     Derselbe Schiedsrichter wie die Pilot-Analyse (ui.js _dpPaIstBestand). Der Score bleibt. */
  try { deal.bestand = (typeof window._dpPaIstBestand === 'function') ? !!window._dpPaIstBestand() : false; } catch (_eB) { deal.bestand = false; }

  return deal;
}

/* === v1356 - DIE PERSOENLICHE SCHMERZGRENZE BEKOMMT EINEN LESER =====
   Beim Audit gemessen: die drei Felder unter „Persoenliche Mindest-
   Schwellen" - min_dscr, min_cashflow_vor_st, max_ltv - wurden vom
   Formular geschrieben, in config.js vorbelegt (1,20 / 0 EUR / 90 %)
   und von NIEMANDEM gelesen. Gegengeprueft ueber alle Konsumenten des
   Profils: main.js fragt sieben Schluessel ab, keiner davon ist dabei,
   und auch sonst kein Treffer im Frontend, im Backend oder in einer
   Anzeige.

   Marcel trug dort eine Zahl ein, sah sie beim naechsten Oeffnen wieder
   und durfte annehmen, sie wirke. Ein Feld ohne Leser sieht aus wie ein
   Feld - in dieser Sitzung zum siebten Mal.

   ER HAT SICH FUERS ANSCHLIESSEN ENTSCHIEDEN, nicht fuers Wegraeumen:
   die Schwellen stehen jetzt als eigene Ampel neben dem Score.

   WARUM NEBEN DEM SCORE UND NICHT IM SCORE: die Schwellen sind seine
   persoenliche Kaufgrenze, keine Bewertung. Ein Objekt kann 82 Punkte
   holen und trotzdem unter seinem Mindest-DSCR liegen. Wuerde die
   Schwelle in den Score einfliessen, waere sie nicht mehr ablesbar -
   und der Score haette zwei Bedeutungen.

   DIE ISTWERTE KOMMEN AUS `deal`, nicht aus einer zweiten Rechnung.
   `_buildDeal2FromState()` traegt dscr, ltv und cashflowMonatlich
   bereits - dieselben Zahlen, die auch der Score benutzt. Eine eigene
   KPI-Berechnung daneben waere die naechste Doppelrechnung.

   Statusfarben bleiben Statusfarben: Gruen und Rot werden NICHT
   tokenisiert, sie bedeuten in jeder Marke dasselbe. */
function _ds2Schwelle(name, soll, ist, einheit, besserIstGroesser, nachkomma, spanne, leerText) {
  /* Number(null) ist 0 und besteht Number.isFinite - deshalb zuerst auf
     Abwesenheit pruefen, dann rechnen. */
  var hatSoll = (soll != null && soll !== '' && isFinite(Number(soll)));
  var hatIst  = (ist  != null && ist  !== '' && isFinite(Number(ist)));
  if (!hatSoll) return '';

  var sollN = Number(soll);
  var istN  = hatIst ? Number(ist) : null;

  var zustand = 'unbekannt';
  if (hatIst) {
    var erfuellt = besserIstGroesser ? (istN >= sollN) : (istN <= sollN);
    if (erfuellt) {
      zustand = 'erfuellt';
    } else {
      /* v1356b - DIE SPANNE KOMMT VON AUSSEN, SIE WIRD NICHT GERECHNET.
         Erst stand hier `Math.abs(sollN) * 0.1` - eine Zehntel-Spanne.
         Gemessen im Trockentest fiel auf: die Formel passt fuer den DSCR
         (0,12 um 1,20), ist beim LTV viel zu weit (9 Prozentpunkte, damit
         gilt 95 % gegen eine Grenze von 90 % noch als „knapp") und beim
         Cashflow-Sollwert 0 viel zu eng, weil `Math.abs(0)*0.1 || 0.1`
         auf zehn Cent faellt.

         Eine Formel, die fuer alle drei gleichzeitig falsch ist, ist
         schlechter als drei ehrliche Zahlen. Die Spanne gehoert zur
         Kennzahl, nicht zur Rechnung. */
      var sp = (spanne != null && isFinite(Number(spanne))) ? Math.abs(Number(spanne)) : 0;
      var abstand = Math.abs(istN - sollN);
      zustand = (sp > 0 && abstand <= sp) ? 'knapp' : 'verfehlt';

    }
  }

  var farbe = zustand === 'erfuellt' ? '#2FBE6E'
            : zustand === 'knapp'    ? '#E5BD53'
            : zustand === 'verfehlt' ? '#D55B5B'
            : 'var(--g-leer, rgba(255,255,255,0.30))';
  var zeichen = zustand === 'erfuellt' ? '\u2713'
              : zustand === 'knapp'    ? '\u2248'
              : zustand === 'verfehlt' ? '\u2717'
              : '\u2013';

  function zahl(v) {
    if (v == null) return '\u2013';
    var n = Number(v);
    var k = (nachkomma == null) ? 2 : nachkomma;
    return n.toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
  }

  return '<div class="ds2-grenze-zeile">' +
    '<span class="ds2-grenze-ampel" style="color:' + farbe + '">' + zeichen + '</span>' +
    '<span class="ds2-grenze-name">' + name + '</span>' +
    '<span class="ds2-grenze-ist" style="color:' + farbe + '">' +
      (hatIst ? zahl(istN) + einheit : (leerText || 'keine Angabe')) + '</span>' +
    '<span class="ds2-grenze-soll">' + (besserIstGroesser ? 'min. ' : 'max. ') +
      zahl(sollN) + einheit + '</span>' +
  '</div>';
}

function _ds2GrenzenBlock(deal, aufHell) {
  var P = window.DealPilotInvestmentProfile;
  var D = (window.DealPilotConfig && window.DealPilotConfig.investmentProfileDefaults) || {};
  function soll(k) {
    var v;
    try { if (P && typeof P.get === 'function') v = P.get(k); } catch (e) {}
    if (v == null || v === '' || !isFinite(Number(v))) v = D[k];
    return (v == null || v === '' || !isFinite(Number(v))) ? null : Number(v);
  }

  /* v1357c - NULL IST KEIN WERT, UND d_total GIBT ES NICHT.
     Zwei Befunde nacheinander, beide am Objekt d9f56595 gemessen:

     ERSTENS liefert die KPI-Engine ohne eingetragene Finanzierung
     dscr = 0 und ltv = 0. Die Ampel las das als „Grenze 1,20 verfehlt"
     und zeigte ein rotes Kreuz - obwohl es kein Darlehen gibt, das
     gedeckt werden muesste. Dieselbe Falle wie in CLAUDE.md:
     Number(null) ist 0 und besteht Number.isFinite.

     ZWEITENS stand im ersten Anlauf `State.kpis.d_total` als Pruefung
     da - diesen Schluessel gibt es dort nicht. Die Pruefung war damit
     IMMER falsch, und beide Zeilen sagten immer „ohne Finanzierung".
     Ein Leser, der ins Leere greift, sieht aus wie ein Leser - zum
     achten Mal in dieser Sitzung. Gefunden nur, weil der Durchlauf mit
     Eigenkapital dasselbe Ergebnis lieferte wie der ohne.

     Die Schluessel, die es wirklich gibt, sind `kd_dscr` (Kapitaldienst)
     und `d1` (Darlehen). Sie werden getrennt geprueft, weil sie
     verschiedene Fragen beantworten: der DSCR deckt den KAPITALDIENST,
     der LTV misst die DARLEHENSSUMME. */
  var _k = (window.State && State.kpis) ? State.kpis : {};
  function _pos(v) { return (v != null && isFinite(Number(v)) && Number(v) > 0); }
  var hatKapitaldienst = _pos(_k.kd_dscr);
  var hatDarlehen      = _pos(_k.d1) || _pos(_k.kd_dscr);

  /* Die Zahl vor dem Text ist die Spanne, ab der es nicht mehr „knapp"
     heisst. Sie gehoert zur Kennzahl und steht deshalb hier, nicht in
     einer Formel: 0,10 beim DSCR, 100 Euro beim Monats-Cashflow, zwei
     Prozentpunkte beim LTV. */
  var zeilen =
    _ds2Schwelle('Kapitaldienstdeckung (DSCR)', soll('min_dscr'),
                 hatKapitaldienst ? deal.dscr : null, '', true, 2, 0.10,
                 'ohne Finanzierung') +
    _ds2Schwelle('Cashflow vor Steuer', soll('min_cashflow_vor_st'),
                 deal.cashflowMonatlich, '\u00a0\u20ac/Mon', true, 0, 100) +
    _ds2Schwelle('Beleihungsauslauf (LTV)', soll('max_ltv'),
                 hatDarlehen ? deal.ltv : null, '\u00a0%', false, 1, 2,
                 'ohne Finanzierung');




  if (!zeilen) return '';

  return '<div class="ds2-grenzen' + (aufHell ? ' ds2-grenzen-hell' : '') + '">' +
    '<div class="ds2-grenzen-kopf">' +
      '<span>Deine Kaufgrenzen</span>' +
      '<span class="ds2-grenzen-quelle">Einstellungen \u203a Standardwerte</span>' +
    '</div>' +
    zeilen +
    '<div class="ds2-grenzen-fuss">Diese Grenzen sind deine eigenen und flie\u00dfen ' +
      '<strong>nicht</strong> in den Score ein \u2014 ein Objekt kann gut bewertet sein ' +
      'und trotzdem unter deiner Grenze liegen.</div>' +
  '</div>';
}

/* v3059 · Ab welcher KPI-Vollständigkeit der Investor Deal Score belastbar ist
   (V63.1: 70 %; der alte Einstellungs-Regler dp_user_settings.completeness_threshold
   wird weiter respektiert). Gelesen von renderDealScore2() UND vom Score-Hero
   (dpsh-score-hero.js), der damit entscheidet, ob der einfache Deal Score entfällt. */
window._dpDs2Schwelle = function () {
  var s = 0.70;
  try {
    var u = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
    if (typeof u.completeness_threshold === 'number' && u.completeness_threshold >= 0.5 && u.completeness_threshold <= 1) s = u.completeness_threshold;
  } catch (e) {}
  return s;
};

/* v3076 · BEWERTUNG ALS EIN SCORE ODER ZWEI (Marcel 02.11.2026).
   Nur die ANZEIGE liest diesen Merker - der Kern (dealscore2.js) rechnet immer
   beide Scores. 'eins' = Investor Deal Score wie bisher, 'zwei' = Investment-
   und Finanzierungs-Score mit Gesamturteil. Gesetzt im Reiter Deal Score der
   Einstellungen (settings.js), am Konto gehalten über vorgaben-sync.js. */
/* v4800 · Marcel 25.11.2026: der Investor Deal Score wird IMMER in zwei Scores gezeigt.
   Die Wahl in den Einstellungen ist entfallen, ein alter Merker dp_score_ansicht wird ignoriert. */
window._dpScoreAnsicht = function () { return 'zwei'; };

/* v3076 · kompakte Zeilen fuer die (unter dem Score-Hero ausgeblendete) DS2-Karte */
function _ds2ZweiKompakt(r) {
  if (!r || !r.investment || !r.gesamt || window._dpScoreAnsicht() !== 'zwei') return '';
  var ge = r.gesamt, em = ge.empfehlung || {};
  function zeile(t, s, w) {
    return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0"><span>' + t + '</span><b>' + s + ' / 100 · ' + _escDs2(w) + '</b></div>';
  }
  return '<div class="ds2-zwei" style="margin:12px 0;padding:12px 14px;border:1px solid rgba(255,255,255,.12);border-radius:10px;font-size:12.5px;line-height:1.5">' +
    zeile('Investment-Score', r.investment.score, r.investment.stufe) +
    zeile('Finanzierungs-Score', r.finanzierung.score, r.finanzierung.stufe) +
    zeile('Gesamturteil', ge.score, ge.stufe) +
    '<div style="margin-top:4px">Empfehlung: <b>' + _escDs2(em.text || '') + '</b>' + (ge.deckel ? ' · ' + _escDs2((window.ScoreTier && window.ScoreTier.deckelSatz) ? window.ScoreTier.deckelSatz(ge.deckel, ge.score_ohne_deckel, 'der Gesamtscore') : ge.deckel.grund) : '') + '</div>' +   /* v3254: Grenze als Satz */
  '</div>';
}

function renderDealScore2() {

  var box = document.getElementById('dealscore2-box');
  if (!box) return;
  if (!window.DealScore2) return;

  // V57: Wenn keine Basisdaten (KP + NKM) → "Keine Daten" zeigen statt Phantom-Score
  function _v(id) {
    var e = document.getElementById(id);
    if (!e) return 0;
    return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
  }
  var _kp = _v('kp');
  var _nkm = _v('nkm');
  if (!_kp || !_nkm) {
    box.innerHTML =
      '<div style="text-align:center;color:rgba(255,255,255,0.55);padding:50px 20px">' +
        '<div style="font-size:36px;margin-bottom:12px;opacity:0.6">📊</div>' +
        '<div style="font-size:16px;font-weight:600;margin-bottom:6px">Noch keine Daten</div>' +
        '<div style="font-size:12.5px;line-height:1.5;max-width:400px;margin:0 auto">Trag im Quick-Check oder im Tab <strong>Investition</strong> einen Kaufpreis und im Tab <strong>Miete</strong> die Nettokaltmiete ein — dann erscheint hier dein Investor Deal Score.</div>' +
      '</div>';
    if (typeof window._updateDs2CollapseSummary === 'function') {
      window._updateDs2CollapseSummary(null, null);
    }
    return;
  }

  /* ═══ v1363 · DENSELBEN SCORE NICHT ZWEIMAL RECHNEN ══════════════════
     Gemessen vor v1362: eine Eingabe im Kaufpreisfeld loeste ACHT
     Score-Berechnungen aus. v1362 hat die Haelfte beseitigt (der Header
     rechnete, bevor der Cache gefuellt war). Uebrig blieben vier, davon
     zwei von hier.

     `_dpComputeDS2Cached()` in calc.js rechnet unmittelbar vor dem
     Rendern genau dasselbe: derselbe `_buildDeal2FromState()`, dieselbe
     `compute()`. Seit v1363 legt es Ergebnis, Deal UND Zeitpunkt ab.

     WARUM EIN ZEITFENSTER UND KEIN SCHLAUER VERGLEICH: „stammt dieser
     Cache aus demselben Zustand?" laesst sich nicht zuverlaessig pruefen,
     ohne den Zustand selbst zu vergleichen - und das waere teurer als
     die Rechnung. 300 ms sind kurz genug, dass in der Zwischenzeit keine
     Eingabe passiert sein kann, ohne dass calc() erneut lief und den
     Cache erneuert haette. Ist der Cache aelter oder fehlt er, wird wie
     bisher gerechnet.

     KEINE EINSCHRAENKUNG: derselbe Wert, nur nicht doppelt. Wer den
     Panel ohne vorhergehendes calc() oeffnet, bekommt die eigene
     Rechnung - genau wie vorher. */
  var deal, result;
  try {
    var _frisch = (window._dpLastDS2Zeit && (Date.now() - window._dpLastDS2Zeit) < 300);
    if (_frisch && window._dpLastDS2Result && window._dpLastDS2Deal) {
      deal = window._dpLastDS2Deal;
      result = window._dpLastDS2Result;
    } else {
      deal = _buildDeal2FromState();
      result = window.DealScore2.compute(deal);
    }
    try { window._dpLastDs2 = result; } catch (e) {}
  } catch (err) {

    // V43: Defensiv — wenn compute crasht (z.B. wegen ungültiger Energieklasse), Fallback statt Crash
    console.warn('[ds2] compute fehlgeschlagen:', err.message);
    box.innerHTML = '<div style="text-align:center;color:var(--muted);padding:30px">' +
      '<div style="font-size:28px;margin-bottom:8px">⚠</div>' +
      '<div>Score konnte nicht berechnet werden.</div>' +
      '<div style="font-size:11px;margin-top:6px;opacity:0.65">' + (err.message || 'Unbekannter Fehler') + '</div>' +
      '</div>';
    if (typeof window._updateDs2CollapseSummary === 'function') {
      window._updateDs2CollapseSummary(null, null);
    }
    return;
  }

  // V63.1: Investor Deal Score (DS2) wird ERST ab 70% KPI-Vollständigkeit angezeigt.
  // Die KPI-Vollständigkeit (24 KPIs) zählt jetzt zentral via DealScore2.getKpiCompleteness.
  var MIN_COMPLETENESS = window._dpDs2Schwelle();   /* v3059: eine Stelle für die Schwelle */

  // V63.1: KPI-Vollständigkeit über getKpiCompleteness (24 KPIs)
  var kpiCompPct = 0;
  if (typeof window.DealScore2.getKpiCompleteness === 'function') {
    try {
      var kpiCompResult = window.DealScore2.getKpiCompleteness(deal);
      kpiCompPct = kpiCompResult.percent / 100;
    } catch(e) {}
  }
  // Fallback auf altes Feld wenn neue API nicht verfügbar
  if (!kpiCompPct && result.dataCompleteness != null) {
    kpiCompPct = result.dataCompleteness;
  }

  window._dpLastDs2Belastbar = !(kpiCompPct < MIN_COMPLETENESS);   /* v3016p · für die Pilot-Analyse */
  if (kpiCompPct < MIN_COMPLETENESS) {
    var pct = Math.round(kpiCompPct * 100);
    var pctNeeded = Math.round(MIN_COMPLETENESS * 100);

    // V203: Free-Plan-Demo-Banner zusätzlich anzeigen (Marcels Wunsch:
    // "Free = voller Funktionsumfang als Demo, Beschränkung nur 1 Objekt + Watermark")
    var demoBanner = '';
    try {
      if (window.DealPilotConfig && DealPilotConfig.pricing) {
        var mode = DealPilotConfig.pricing.featureMode &&
                   DealPilotConfig.pricing.featureMode('deal_score_v2');
        if (mode === 'demo') {
          demoBanner =
            '<div style="margin-bottom:14px;padding:10px 14px;background:linear-gradient(90deg,rgba(201,168,76,0.15),rgba(201,168,76,0.05));border:1px solid rgba(201,168,76,0.35);border-radius:8px;color:#C9A84C;font-size:12.5px;line-height:1.5">' +
              '<strong>🎯 Demo-Modus (Free):</strong> Der vollständige Investor Deal Score ist im Free-Plan als Demo verfügbar. ' +
              'Upgrade auf <strong>Investor</strong> für unbegrenzte Nutzung ohne Wasserzeichen.' +
            '</div>';
        }
      }
    } catch(e) {}

    // V63.2: Einfacher Banner — KEINE inline-KPI-Liste mehr (war unlesbar weiß-auf-weiß).
    // Stattdessen Button "Welche KPIs fehlen?" der das bewährte Modal öffnet.
    box.innerHTML = demoBanner +
      '<div class="ds2-threshold-card">' +
        '<div class="ds2-threshold-icon">📋</div>' +
        '<div class="ds2-threshold-headline">Bitte mindestens ' + pctNeeded + ' % der Kennzahlen ausfüllen</div>' +
        '<div class="ds2-threshold-sub">' +
          'um einen belastbaren <strong>Investor Deal Score</strong> zu erhalten. ' +
          'Aktuell befüllt: <strong>' + pct + ' %</strong> der 24 KPIs.' +
        '</div>' +
        '<div class="ds2-threshold-bar">' +
          '<div class="ds2-threshold-bar-fill" style="width:' + pct + '%"></div>' +
        '</div>' +
        '<div class="ds2-threshold-actions">' +
          '<button class="btn btn-outline btn-sm" type="button" onclick="showDs2KpiBreakdown()">' +
            '📋 Welche KPIs fehlen noch?' +
          '</button>' +
        '</div>' +
        '<div class="ds2-threshold-hint">'  +
          'Trag in den Tabs <strong>Objekt</strong> (Lage, Energieklasse, Zustand), ' +
          '<strong>Bewirtschaftung</strong> und <strong>Steuer</strong> die fehlenden Werte ein.' +
        '</div>' +
      '</div>' +
      /* === v1357 - DIE KAUFGRENZEN WARTEN NICHT AUF DEN SCORE ==========
         Gemessen am Objekt d9f56595: Kaufpreis 300.000, Miete 900 - DSCR,
         Cashflow und LTV stehen damit fest, aber der Investor Deal Score
         erscheint erst ab 70 % von 24 KPIs (hier: 46 %). Die Ampel hing
         an ihm und war deshalb genau dann unsichtbar, wenn man sie am
         dringendsten braucht: beim ersten Blick auf ein neues Objekt.

         Marcels Kaufgrenzen brauchen keine 24 Kennzahlen. Sie brauchen
         drei, und die drei stehen mit Kaufpreis, Miete und Finanzierung.
         `deal` wird ohnehin VOR dieser Pruefung gebaut - der Block kostet
         also keine zusaetzliche Rechnung. */
      _ds2GrenzenBlock(deal, true);
    if (typeof window._updateDs2CollapseSummary === 'function') {
      window._updateDs2CollapseSummary(null, 'Daten unvollständig (' + pct + '%)');
    }
    return;
  }

  // Donut-Farbe
  var ringColor = result.color === 'green-strong' ? '#10A65C' :
                  result.color === 'green' ? '#2FBE6E' :
                  result.color === 'gold'  ? '#E5BD53' :
                  '#D55B5B';

  var circ = 327;
  var dashOffset = circ - (result.score / 100) * circ;

  // V43: Summary-Zeile in Collapse-Header updaten
  if (typeof window._updateDs2CollapseSummary === 'function') {
    window._updateDs2CollapseSummary(Math.round(result.score), result.label);
  }

  // Kategorie-Icons (Lucide) — wir nutzen die bereits vorhandenen Icons
  var catIcons = {
    rendite:      window.Icons && Icons.trendingUp ? Icons.trendingUp({ size: 20 }) : '',
    finanzierung: window.Icons && Icons.bank       ? Icons.bank({ size: 20 })       : '',
    risiko:       window.Icons && Icons.shield     ? Icons.shield({ size: 20 })     : '',
    lage:         window.Icons && Icons.map        ? Icons.map({ size: 20 })        : '',
    upside:       window.Icons && Icons.trendingUp ? Icons.trendingUp({ size: 20 }) : ''
  };
  var catLabels = {
    rendite: 'Rendite', finanzierung: 'Finanzierung', risiko: 'Risiko',
    lage: 'Lage & Markt', upside: 'Upside / Potenzial'
  };

  var catBars = ['rendite', 'finanzierung', 'risiko', 'lage', 'upside'].map(function(k) {
    var c = result.categories[k];
    var sc = Math.round(c.score);
    var barColor = sc >= 85 ? '#10A65C' : sc >= 70 ? '#2FBE6E' : sc >= 50 ? '#E5BD53' : '#D55B5B';
    var availTxt = c.totalKpis > 0 ? c.availableKpis + '/' + c.totalKpis + ' KPIs' : '';
    var w = result.configUsed.weights[k] || 0;
    return '<div class="ds2-metric">' +
      '<div class="ds2-metric-icon" style="color:' + barColor + ';border-color:' + barColor + '40">' + catIcons[k] + '</div>' +
      '<div class="ds2-metric-body">' +
        '<div class="ds2-metric-head">' +
          '<span class="ds2-metric-label">' + catLabels[k] +
            ' <span class="ds2-metric-weight">(' + w + '%)</span></span>' +
          '<span class="ds2-metric-score">' + sc + ' / 100</span>' +
        '</div>' +
        '<div class="ds2-metric-bar"><div class="ds2-metric-bar-fill" style="width:' + sc + '%;background:' + barColor + '"></div></div>' +
        '<div class="ds2-metric-input">' + availTxt + '</div>' +
      '</div>' +
    '</div>';
  }).join('');

  var posHtml = result.positives.length > 0
    ? result.positives.map(function(p) { return '<li>' + _escDs2(p.name) + ' (' + Math.round(p.points) + '/100)</li>'; }).join('')
    : '<li class="ds2-empty-li">Noch keine ausgeprägten Stärken bewertbar.</li>';
  var negHtml = result.negatives.length > 0
    ? result.negatives.map(function(p) { return '<li>' + _escDs2(p.name) + ' (' + Math.round(p.points) + '/100)</li>'; }).join('')
    : '<li class="ds2-empty-li">Keine kritischen Schwächen.</li>';

  // V37: Banner wenn Sterne-Bewertung den Zustand-Score liefert
  var sternBannerHtml = '';
  if (deal._sternebewertung && deal._sternebewertung.count > 0) {
    var sb = deal._sternebewertung;
    sternBannerHtml = (sb.quelle === 'gewerke')
      ? '<div class="ds2-stern-banner">' +
          '<span class="ds2-stern-icon">▦</span>' +
          '<span><strong>Gewerke-Stufen aktiv:</strong> Standardstufe ' +
          sb.avg.toFixed(1).replace('.', ',') + ' / 5 aus ' + sb.count + ' Gewerken (Anlage 4 ImmoWertV) → Risiko-Kategorie Qualität.</span>' +
        '</div>'
      : '<div class="ds2-stern-banner">' +
          '<span class="ds2-stern-icon">▦</span>' +   /* v2548c · keine Sterne im Kundentext (Marcel 21.10.) */
          '<span><strong>Qualität &amp; Zustand aus dem Import:</strong> Stufe ' +
          sb.avg.toFixed(1).replace('.', ',') + ' von 5 aus ' + sb.count + ' Bereichen → wird im Risiko-Score (Baujahr/Zustand) verwendet.</span>' +
        '</div>';
  }

  box.innerHTML =
    '<div class="ds-mockup ds2-mockup">' +
      '<div class="ds-top">' +
        '<div class="ds-brand">' +
          '<div class="ds-brand-name">Investor <span class="ds-brand-accent">Deal Score</span></div>' +
        '</div>' +
        '<div class="ds-top-deal ds2-explanation">' +
          '<div class="ds-top-deal-icon">' + (window.Icons && Icons.brain ? Icons.brain({ size: 22 }) : '') + '</div>' +
          '<div class="ds-top-deal-text">' +
            '<div class="ds-top-deal-label" style="color:' + ringColor + '">' + result.label.toUpperCase() + '</div>' +
            '<div class="ds-top-deal-desc">' + _escDs2(result.explanation) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="ds-middle">' +
        '<div class="ds-donut-wrap">' +
          '<svg class="ds-donut" viewBox="0 0 120 120">' +
            '<circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="8"/>' +
            '<circle cx="60" cy="60" r="52" fill="none" stroke="' + ringColor + '" stroke-width="8" ' +
              'stroke-dasharray="' + circ + '" stroke-dashoffset="' + dashOffset + '" stroke-linecap="round" ' +
              'transform="rotate(-90 60 60)" style="transition:stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1)"/>' +
          '</svg>' +
          '<div class="ds-donut-text">' +
            '<div class="ds-donut-score">' + Math.round(result.score) + '</div>' +
            '<div class="ds-donut-max">/ 100</div>' +
          '</div>' +
          '<div class="ds-donut-pill" style="color:' + ringColor + ';border-color:' + ringColor + '">' +
            result.label +
          '</div>' +
        '</div>' +
        '<div class="ds-metrics ds2-metrics">' + catBars + '</div>' +
      '</div>' +

      _ds2ZweiKompakt(result) +   /* v3076 */
      _ds2GrenzenBlock(deal) +

      '<div class="ds2-pn-grid">' +

        '<div class="ds2-pn-col ds2-pn-pos"><h5>Positive Faktoren</h5><ul>' + posHtml + '</ul></div>' +
        '<div class="ds2-pn-col ds2-pn-neg"><h5>Negative Faktoren</h5><ul>' + negHtml + '</ul></div>' +
      '</div>' +

      sternBannerHtml +

      // V40: Buttons-Reihe — KPI-Übersicht öffnet Modal mit verfügbaren/fehlenden KPIs.
      // Settings-Button NICHT mehr hier — wandert in Settings-Modal.
      '<div class="ds2-actions-row">' +
        '<button class="btn btn-outline btn-sm" type="button" onclick="showDs2KpiBreakdown()">' +
          '<span style="font-size:14px">📋</span> KPIs anzeigen — verfügbar &amp; fehlend' +
        '</button>' +
      '</div>' +
    '</div>';
}

function _escDs2(s) {
  return ('' + (s == null ? '' : s))
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

window.renderDealScore2 = renderDealScore2;

// V46: Wrap renderDealScore2 — bei jedem Aufruf auch Read-only-Block updaten
(function() {
  var orig = window.renderDealScore2;
  window.renderDealScore2 = function() {
    var r = orig.apply(this, arguments);
    if (typeof window.renderDs2Readonly === 'function') {
      try { window.renderDs2Readonly(); } catch(e) { console.warn('[V46] renderDs2Readonly:', e.message); }
    }
    return r;
  };
})();

/* ═══════════════════════════════════════════════════════════════
   DealScore 2.0 — Settings-Modal
═══════════════════════════════════════════════════════════════ */

function showDealScore2Settings() {
  var ov = document.getElementById('ds2-settings-overlay');
  if (!ov) {
    ov = _ds2BuildSettingsOverlay();
    document.body.appendChild(ov);
  }
  _ds2FillSettingsForm();
  ov.style.display = 'flex';
}

function closeDS2Settings() {
  var ov = document.getElementById('ds2-settings-overlay');
  if (ov) ov.style.display = 'none';
}

function _ds2BuildSettingsOverlay() {
  var ov = document.createElement('div');
  ov.id = 'ds2-settings-overlay';
  ov.className = 'ds2-settings-overlay';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(20,18,18,0.72);backdrop-filter:blur(6px);z-index:9998;display:none;align-items:center;justify-content:center;padding:20px';
  ov.onclick = function(e) { if (e.target === ov) closeDS2Settings(); };
  ov.innerHTML =
    '<div class="ds2-settings-modal" role="dialog">' +
      '<div class="ds2-settings-header">' +
        '<div>' +
          '<h3>Investor Deal Score — Konfiguration</h3>' +
          '<div class="ds2-settings-sub">Hauptgewichtungen, Sub-Gewichtungen und Schwellen anpassen</div>' +
        '</div>' +
        '<button class="bmf-close" onclick="closeDS2Settings()" type="button" aria-label="Schließen">×</button>' +
      '</div>' +
      '<div class="ds2-settings-body" id="ds2-settings-body"></div>' +
      '<div class="ds2-settings-footer">' +
        '<button class="btn btn-ghost" onclick="ds2ResetConfig()">Auf Defaults zurücksetzen</button>' +
        '<div style="flex:1"></div>' +
        '<button class="btn btn-ghost" onclick="closeDS2Settings()">Abbrechen</button>' +
        '<button class="btn btn-gold" onclick="ds2SaveConfig()">Speichern</button>' +
      '</div>' +
    '</div>';
  return ov;
}

/* === v1352 - DIE PROFILKARTE ZEIGT IHRE GEWICHTE ======================
   Zwei Befunde aus dem Audit, beide gemessen im Reiter Deal Score:

   1. GLEICHE HOEHE, WEIL EIN SATZ ZU LANG WAR. Die sechs Karten standen
      in zwei Reihen von 161 und 143 Pixeln. Ursache war genau EIN Text:
      "Konservativ" hatte 122 Zeichen und brauchte vier Zeilen statt drei,
      das Raster streckte die ganze erste Reihe mit. Kein Layoutfehler -
      ein Textfehler.

   2. PROSA SAGT NICHTS. Marcel woertlich: "Wie setzen sie sich zusammen?
      Welchen Einfluss haben sie auf den Score? Das gehoert sichtbar."
      "Strengere Bewertung mit Fokus auf Substanz" beantwortet das nicht.
      40 % Lage statt 10 % beantwortet es.

   Die Karte traegt deshalb jetzt einen Balken aus den fuenf echten
   Hauptgewichten (Quelle: getPresets(), v1352 - abgeleitet, nicht
   getippt) und darunter die zwei staerksten in Worten. Der Balken hat
   feste Hoehe, die Zeile darunter genau eine - damit sind alle Karten
   gleich hoch, ohne dass irgendwo etwas abgeschnitten wird.

   Die Schaerfe steht daneben, weil die Gewichte den zweiten Hebel
   verschweigen: Konservativ verlangt 8 % Bruttorendite fuer dieselben
   80 Punkte, fuer die Optimistisch 6 % genuegen. Zwei Profile koennen
   identische Gewichte haben und trotzdem verschieden streng sein. */
/* v1353: die Reihenfolge der Toene wechselt bewusst zwischen hell und
   dunkel. Vorher liefen sie von hell nach dunkel durch und ergaben im
   Screenshot eine einzige goldene Flaeche. Nebeneinander stehen jetzt nie
   zwei benachbarte Helligkeiten. */
var _DS2_KAT = {
  rendite:      { kurz: 'Rendite',  farbe: 'var(--wl-c9a84c, #C9A84C)' },  /* mittel  */
  finanzierung: { kurz: 'Finanz.',  farbe: 'var(--wl-f0d98a, #F0D98A)' },  /* hell    */
  risiko:       { kurz: 'Risiko',   farbe: 'var(--wl-7a5d18, #7a5d18)' },  /* dunkel  */
  lage:         { kurz: 'Lage',     farbe: 'var(--wl-e8cc7a, #E8CC7A)' },  /* hell    */
  upside:       { kurz: 'Upside',   farbe: 'var(--wl-b8932f, #b8932f)' }   /* dunkler */
};

var _DS2_REIHE = ['rendite', 'finanzierung', 'risiko', 'lage', 'upside'];

function _ds2GewichtBalken(w) {
  if (!w) return '';
  var summe = 0;
  _DS2_REIHE.forEach(function (k) { summe += (Number(w[k]) || 0); });
  if (!summe) return '';
  var seg = _DS2_REIHE.map(function (k) {
    var v = Number(w[k]) || 0;
    if (!v) return '';
    var kat = _DS2_KAT[k];
    return '<span class="ds2-pw-seg" style="flex:' + v + ';background:' + kat.farbe + '" ' +
           'title="' + kat.kurz + ' ' + v + ' %"></span>';
  }).join('');
  return '<span class="ds2-pw-bar" aria-hidden="true">' + seg + '</span>';
}

/* Die zwei staerksten Treiber in Worten - bei Gleichstand die Reihenfolge
   aus _DS2_REIHE, damit dieselbe Konfiguration immer denselben Text ergibt. */
function _ds2GewichtText(w) {
  if (!w) return '';
  var sortiert = _DS2_REIHE.slice().sort(function (a, b) {
    var d = (Number(w[b]) || 0) - (Number(w[a]) || 0);
    return d !== 0 ? d : (_DS2_REIHE.indexOf(a) - _DS2_REIHE.indexOf(b));
  });
  return sortiert.slice(0, 2).map(function (k) {
    return _DS2_KAT[k].kurz + ' ' + (Number(w[k]) || 0) + ' %';
  }).join(' \u00b7 ');
}

function _ds2Schaerfe(p) {
  if (!p || !p.schaerfe) return '';
  var t = (p.schaerfe > 0) ? 'strenger' : 'lockerer';
  var wie = (p.schwelle80 != null)
    ? ' \u2014 ' + String(p.schwelle80).replace('.', ',') + ' % Bruttorendite f\u00fcr 80 Punkte'
    : '';
  return '<span class="ds2-pw-schaerfe ds2-pw-s' + (p.schaerfe > 0 ? 'plus' : 'minus') + '" ' +
         'title="Schwellen ' + t + wie + '">' + (p.schaerfe > 0 ? '\u25b2' : '\u25bc') + ' ' + t + '</span>';
}

function _ds2FillSettingsForm() {

  var cfg = window.DealScore2.loadConfig();
  // V63.21: Wenn Inline-Container im Settings-Modal existiert, diesen befüllen.
  // Sonst (Legacy-Path) den ursprünglichen ds2-settings-body im DS2-Modal befüllen.
  var body = document.getElementById('ds2-settings-body-inline') ||
             document.getElementById('ds2-settings-body');
  if (!body) return;

  var html = '';

  // V107: Preset-Auswahl ganz oben — drei vorgefertigte Profile + "Custom"
  var presets = window.DealScore2.getPresets();
  var activePreset = window.DealScore2.getActivePreset();
  html += '<div class="ds2-set-section ds2-preset-section">';
  /* v2548 · ANLEGERPROFIL — die drei Hauptprofile sind dieselbe Wahl wie unter
     Standardwerte (standardwerte-karten.js SETS[].ds); ein Klick hier setzt dort die
     Standardwerte mit. Lage-, Cashflow-Fokus und Sicherheit sind Feinjustierung: sie
     ändern nur die Gewichte des Scores. */
  var _HAUPT = { balanced: 1, conservative: 1, optimistic: 1 };
  var _profilName = function (k) { return (window.DpStandardKarten && DpStandardKarten.profilVonScore && DpStandardKarten.profilVonScore(k)) || null; };
  html += '<h4>Bewertungsprofil · aus deinem Anlegerprofil</h4>';
  html += '<p class="ds2-set-hint" style="margin-bottom:12px">Ausgewogen, Vorsichtig und Renditeorientiert sind dein <strong>Anlegerprofil</strong>. Sie setzen auch die Standardwerte (Tilgung, Eigenkapital, Mietausfall, Mindest-DSCR, Angebotsabschlag). Darunter kannst du den Score fein justieren. Beim Anpassen der Gewichte unten steht das Profil auf <strong>Benutzerdefiniert</strong>.</p>';
  var _karte = function(p) {
    var isActive = (activePreset === p.key);
    html += '<button type="button" class="ds2-preset-card' + (isActive ? ' ds2-preset-active' : '') + '" ' +
              'onclick="ds2SetPreset(\'' + p.key + '\')" data-preset="' + p.key + '">' +
              '<div class="ds2-preset-top">' +
                '<span class="ds2-preset-icon">' + p.icon + '</span>' +
                '<span class="ds2-preset-label">' + (_profilName(p.key) || p.label) + '</span>' +
              '</div>' +
              _ds2GewichtBalken(p.weights) +
              '<div class="ds2-preset-zahlen">' + _ds2GewichtText(p.weights) +
                (p.schaerfe ? ' ' + _ds2Schaerfe(p) : '') + '</div>' +
              '<div class="ds2-preset-desc" title="' + String(p.description || '').replace(/"/g, '&quot;') + '">' +
                (p.description || '') + '</div>' +
            '</button>';

  };
  html += '<div class="ds2-preset-grid">';
  presets.filter(function (p) { return _HAUPT[p.key]; }).forEach(_karte);
  html += '</div>';
  html += '<h4 style="margin-top:14px">Feinjustierung <span style="font-weight:400;color:#7a736b">· optional, nur die Score-Gewichte</span></h4>';
  html += '<div class="ds2-preset-grid">';
  presets.filter(function (p) { return !_HAUPT[p.key]; }).forEach(_karte);
  // Custom-Karte (nur sichtbar wenn der User manuell editiert hat)
  if (activePreset === 'custom') {
    html += '<button type="button" class="ds2-preset-card ds2-preset-active" data-preset="custom">' +
              '<div class="ds2-preset-top">' +
                '<span class="ds2-preset-icon">✎</span>' +
                '<span class="ds2-preset-label">Benutzerdefiniert</span>' +
              '</div>' +
              _ds2GewichtBalken(cfg.weights) +
              '<div class="ds2-preset-zahlen">' + _ds2GewichtText(cfg.weights) + '</div>' +
              '<div class="ds2-preset-desc">Manuell angepasste Werte. Klick auf eines der Profile oben, um es zu überschreiben.</div>' +
            '</button>';

  }
  html += '</div></div>';

  // Hauptgewichtungen
  html += '<div class="ds2-set-section"><h4>Hauptgewichtungen (Summe sollte 100 ergeben)</h4>';
  html += '<div class="ds2-set-grid">';
  ['rendite','finanzierung','risiko','lage','upside'].forEach(function(k) {
    html += _renderWeightField('weights.' + k, _ds2Label(k), cfg.weights[k]);
  });
  html += '</div></div>';

  // Sub-Gewichtungen pro Kategorie
  Object.keys(cfg.subWeights).forEach(function(catKey) {
    html += '<div class="ds2-set-section"><h4>Untergewichtungen — ' + _ds2Label(catKey) + '</h4>';
    html += '<div class="ds2-set-grid">';
    Object.keys(cfg.subWeights[catKey]).forEach(function(subKey) {
      html += _renderWeightField('subWeights.' + catKey + '.' + subKey, _ds2Label(subKey), cfg.subWeights[catKey][subKey]);
    });
    html += '</div></div>';
  });

  // Schwellenwerte (interpolation points only — buckets bleiben unangetastet weil komplexer)
  html += '<div class="ds2-set-section"><h4>Grenzwerte (Punkte je Wert)</h4>';
  html += '<p class="ds2-set-hint">Format: <code>Wert:Punkte</code> Paare durch Komma getrennt. Z.B. <code>4:20, 5:50, 7:80, 9:100</code></p>';
  var thresholdKeys = ['bruttorendite','nettorendite','cashflow','cashOnCash','dscr','zins',
                       'eigenkapitalbedarf','leerstand','instandhaltung','marktVsIst',
                       'mietwachstum','mietsteigerung','kaufpreisFaktor'];
  html += '<div class="ds2-set-grid ds2-set-grid-wide">';
  thresholdKeys.forEach(function(k) {
    var pts = cfg.thresholds[k] || [];
    var asString = pts.map(function(p) { return p[0] + ':' + p[1]; }).join(', ');
    html += '<div class="ds2-set-row ds2-set-row-wide">' +
      '<label>' + _ds2Label(k) + '</label>' +
      '<input type="text" data-cfg-key="thresholds.' + k + '" value="' + asString + '">' +
    '</div>';
  });
  html += '</div></div>';

  body.innerHTML = html;
}

function _renderWeightField(key, label, value) {
  return '<div class="ds2-set-row">' +
    '<label>' + label + '</label>' +
    '<input type="text" inputmode="decimal" data-cfg-key="' + key + '" value="' + (value != null ? value : '') + '" style="width:80px">' +
    '<span class="ds2-set-unit">%</span>' +
  '</div>';
}

function _ds2Label(k) {
  var L = {
    rendite: 'Rendite', finanzierung: 'Finanzierung', risiko: 'Risiko', lage: 'Lage & Markt',
    upside: 'Upside / Potenzial',
    bruttorendite: 'Bruttorendite', nettorendite: 'Nettorendite', cashflow: 'Cashflow',
    cashOnCash: 'EK-Rendite n. St.', dscr: 'DSCR', ltv: 'LTV', zins: 'Zinssatz', tilgung: 'Tilgung',
    eigenkapitalbedarf: 'EK-Bedarf', leerstand: 'Leerstand', instandhaltung: 'Instandhaltung',
    baujahr: 'Baujahr/Zustand', energie: 'Energie', mietausfall: 'Mietausfall',
    marktVsIst: 'Markt vs. Ist', mietwachstum: 'Mietwachstum', bevoelkerung: 'Bevölkerung',
    nachfrage: 'Nachfrage', mikrolage: 'Mikrolage', mietsteigerung: 'Mietsteigerung',
    kaufpreisFaktor: 'KP-Faktor', wertsteigerung: 'Wertsteigerung', entwicklungs: 'Entwicklung'
  };
  return L[k] || k;
}

function ds2SaveConfig() {
  var cfg = window.DealScore2.loadConfig();
  // V63.21: Inputs aus Inline-Container ODER Modal-Body
  var inputs = document.querySelectorAll('#ds2-settings-body-inline [data-cfg-key], #ds2-settings-body [data-cfg-key]');
  inputs.forEach(function(inp) {
    var key = inp.getAttribute('data-cfg-key');
    var val = inp.value.trim();
    var path = key.split('.');
    if (key.indexOf('thresholds.') === 0) {
      // Threshold-Strings → Array<[v,p]>
      var parts = val.split(',').map(function(p) { return p.trim(); }).filter(Boolean);
      var arr = [];
      var ok = true;
      parts.forEach(function(p) {
        var pv = p.split(':');
        if (pv.length !== 2) { ok = false; return; }
        var v = parseDe(pv[0]), pts = parseDe(pv[1]);
        if (isNaN(v) || isNaN(pts)) { ok = false; return; }
        arr.push([v, pts]);
      });
      if (!ok || arr.length < 2) {
        if (typeof toast === 'function') toast('⚠ Ungültiges Schwellen-Format bei ' + key.split('.')[1]);
        return;
      }
      arr.sort(function(a, b) { return a[0] - b[0]; });
      _setNested(cfg, path, arr);
    } else {
      var n = parseDe(val);
      _setNested(cfg, path, n);
    }
  });
  /* v2548 · Unveränderte Werte lassen das Profil stehen. Bis hier machte JEDES
     „Speichern" der Einstellungen (settings.js ruft diese Funktion mit) aus dem
     gewählten Profil „Benutzerdefiniert" — auch ohne eine geänderte Zahl. Mit dem
     Anlegerprofil wäre damit die Wahl bei jedem Speichern still verloren gegangen. */
  var _akt = window.DealScore2.getActivePreset();
  if (_akt !== 'custom' && window.DealScore2.getPresetConfig && _ds2Gleich(cfg, window.DealScore2.getPresetConfig(_akt))) {
    if (typeof toast === 'function') toast('✓ DealScore-Profil unverändert');
    closeDS2Settings();
    if (typeof renderDealScore2 === 'function') renderDealScore2();
    return;
  }
  window.DealScore2.saveConfig(cfg);
  if (typeof toast === 'function') toast('✓ DealScore 2.0 Konfiguration gespeichert');
  closeDS2Settings();
  if (typeof renderDealScore2 === 'function') renderDealScore2();
}

/* v2548 · Vergleich mit Toleranz: die Felder runden beim Anzeigen. */
function _ds2Gleich(a, b) {
  if (typeof a === 'number' || typeof b === 'number') return typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-6;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every(function (x, i) { return _ds2Gleich(x, b[i]); });
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    var k = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (x) { k[x] = 1; });
    return Object.keys(k).every(function (x) { return _ds2Gleich(a[x], b[x]); });
  }
  return a === b;
}

function ds2ResetConfig() {
  if (!confirm('DealScore 2.0 Einstellungen auf Defaults zurücksetzen?')) return;
  window.DealScore2.resetConfig();
  _ds2FillSettingsForm();
  if (typeof toast === 'function') toast('✓ Auf Defaults zurückgesetzt');
  if (typeof renderDealScore2 === 'function') renderDealScore2();
}

function _setNested(obj, path, val) {
  var cur = obj;
  for (var i = 0; i < path.length - 1; i++) {
    if (!cur[path[i]]) cur[path[i]] = {};
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = val;
}

window.showDealScore2Settings = showDealScore2Settings;
// V63.21: für Inline-Render im Settings-Modal
window._ds2FillSettingsForm = _ds2FillSettingsForm;
window.closeDS2Settings = closeDS2Settings;
window.ds2SaveConfig = ds2SaveConfig;
window.ds2ResetConfig = ds2ResetConfig;

// V107: Preset auswählen — speichert Preset-Wahl, lädt zugehörige Config in die Form,
//       triggert Re-Render der Settings + Score (wenn Tab Kennzahlen offen)
// V108: Score-Cache invalidieren + dpUpdateAll() für ALLE Renderer (DS1, DS2, Header, Sidebar)
window.ds2SetPreset = function(presetKey, vonAussen) {
  if (!window.DealScore2 || typeof window.DealScore2.setActivePreset !== 'function') return;
  var ok = window.DealScore2.setActivePreset(presetKey);
  if (!ok) return;
  /* v2548 · Ein Hauptprofil hier gewählt = dasselbe Anlegerprofil unter Standardwerte.
     standardwerte-karten.js ruft mit dem Set selbst hierher - dann nicht zurück. */
  if (!vonAussen && window.DpStandardKarten && DpStandardKarten.perScore) { try { DpStandardKarten.perScore(presetKey); } catch (e) {} }

  // V108 BUG-FIX: DS2-Cache invalidieren — sonst zeigen Header und Sidebar weiter alte Werte
  window._dpLastDS2Result = null;

  // Form neu rendern (zeigt aktuelle Config-Werte aus dem Preset)
  if (typeof _ds2FillSettingsForm === 'function') {
    _ds2FillSettingsForm();
  }

  // V108: Zentral alles neu rechnen — dpUpdateAll() macht den Cache neu, ruft alle Renderer auf
  //       (Header, DS1, DS2, Read-only-Block, Sidebar). DealScore V1 ist seit V108 ebenfalls
  //       preset-aware → reagiert auch auf den neuen Wert in localStorage.
  if (typeof window.dpUpdateAll === 'function') {
    try { window.dpUpdateAll(); } catch(e) { console.warn('[V108] dpUpdateAll fail:', e); }
  } else {
    // Fallback wenn dpUpdateAll nicht da ist (Legacy)
    if (typeof window.renderDealScore2 === 'function') {
      try { window.renderDealScore2(); } catch(e) {}
    }
    if (typeof window.updHeaderBadges === 'function') {
      try { window.updHeaderBadges(); } catch(e) {}
    }
    if (typeof window.renderDealScore === 'function') {
      try { window.renderDealScore(); } catch(e) {}
    }
  }

  // V108: Sidebar-Karten neu rendern damit der Tier-Color-Schimmer auf die aktive Karte reagiert
  if (typeof renderSaved === 'function') {
    try { renderSaved({_immediate: true, forceFresh: true}); } catch(e) {}
  }

  if (typeof toast === 'function') {
    var presets = window.DealScore2.getPresets();
    var p = presets.find(function(x) { return x.key === presetKey; });
    toast('✓ Profil ' + (p ? p.label : presetKey) + ' aktiviert');
  }
};

// V40: Export für Header-Badges
window._buildDeal2FromState = _buildDeal2FromState;

/* ═══════════════════════════════════════════════════════════════
   V40: KPI-Breakdown Modal
   Zeigt welche KPIs in den Score eingeflossen sind (mit Wert) und welche fehlen.
═══════════════════════════════════════════════════════════════ */
function showDs2KpiBreakdown() {
  if (!window.DealScore2 || typeof window._buildDeal2FromState !== 'function') return;

  var deal, result;
  try {
    deal = window._buildDeal2FromState();
    result = window.DealScore2.compute(deal);
  } catch(e) {
    if (typeof toast === 'function') toast('⚠ Fehler bei der Berechnung: ' + e.message);
    return;
  }

  var cats = result.categories || {};
  // V108: SVG-Icons aus dem Sprite statt Emoji (die "hässlichen KI-Icons")
  // Gleiche Symbole wie in der Score-Pill-Card: i-trend, i-coins, i-shield, i-pin, i-rocket
  var catNames = {
    rendite:      { label: 'Rendite',          icon: '<svg width="18" height="18"><use href="#i-trend"/></svg>' },
    finanzierung: { label: 'Finanzierung',     icon: '<svg width="18" height="18"><use href="#i-coins"/></svg>' },
    risiko:       { label: 'Risiko',           icon: '<svg width="18" height="18"><use href="#i-shield"/></svg>' },
    lage:         { label: 'Lage & Markt',     icon: '<svg width="18" height="18"><use href="#i-pin"/></svg>' },
    upside:       { label: 'Upside-Potenzial', icon: '<svg width="18" height="18"><use href="#i-rocket"/></svg>' }
  };

  var totalAvailable = 0, totalKpis = 0;
  var sectionsHtml = '';

  Object.keys(catNames).forEach(function(catKey) {
    var cat = cats[catKey];
    if (!cat) return;
    var catInfo = catNames[catKey];
    var available = 0, missing = 0;
    var rowsAvail = '', rowsMiss = '';

    // V51: KPI-Key → Tab-Index Mapping (für Klick-zu-springen)
    var kpiTab = {
      // Rendite-Kategorie
      bruttorendite: 3, nettorendite: 3, cashflow: 6, cashOnCash: 5,
      // Finanzierung
      dscr: 5, ltv: 5, zins: 5, tilgung: 5, eigenkapitalbedarf: 5,
      // Risiko
      leerstand: 3, instandhaltung: 6, baujahr: 1, energie: 1,
      mietausfall: 3, qualitaet: 1,
      // Lage
      marktVsIst: 3, mietwachstum: 3, bevoelkerung: 1, nachfrage: 1,
      mikrolage: 1, makrolage: 1,
      // Upside
      mietsteigerung: 3, kaufpreisFaktor: 2, wertsteigerung: 1, entwicklungs: 1
    };

    (cat.breakdown || []).forEach(function(b) {
      var label = _escDs2(b.name || b.key);
      /* v3660a · Marcel 17.11.2026: der Zustand darf aus Text/Bildern abgeleitet den Score bewegen, aber das
         Kriterium sagt es - mit Weg zum Einstellen; die eigene Auswahl ueberschreibt sofort (ds2_zustand_quelle). */
      if (b.key === 'baujahr') {
        var _zq = (document.getElementById('ds2_zustand_quelle') || {}).value || '';
        var _zv = (document.getElementById('ds2_zustand') || {}).value || '';
        if (_zv && (_zq === 'bilder' || _zq === 'text')) label += ' <span class="cf-hint ds2-kpi-herkunft">· Zustand abgeleitet aus ' + (_zq === 'bilder' ? 'Bildern' : 'dem Exposé-Text')
          + ' · <a href="#" onclick="return window._dpZustandEinstellen ? window._dpZustandEinstellen(event) : false">einstellen</a></span>';
      }
      /* v5625 · Vermerk, wenn der Wert aus dem Marktbericht kommt */
      if (window._ds2BerichtVermerk && window._ds2BerichtVermerk[b.key] && b.applied)
        label += ' <span class="cf-hint ds2-kpi-herkunft">· ' + _escDs2(window._ds2BerichtVermerk[b.key]) + '</span>';
      var weight = Math.round((b.weight || 0) * 100);
      var jumpIdx = kpiTab[b.key];
      var jumpAttr = jumpIdx != null
        ? ' onclick="_dpKpiJump(' + jumpIdx + ')" title="Zum Tab \'' + ['Quick','Objekt','Investition','Miete','Steuer','Finanzierung','BWK','KI','Kennzahlen'][jumpIdx] + '\' springen"'
        : '';
      var jumpBtn = jumpIdx != null
        ? '<button type="button" class="ds2-kpi-jump-btn" onclick="event.stopPropagation();_dpKpiJump(' + jumpIdx + ')" title="Zum Tab springen">→</button>'
        : '';
      if (b.applied) {
        available++;
        var pts = Math.round(b.points || 0);
        var ptsCls = pts >= 75 ? 'ds2-kpi-green' : pts >= 50 ? 'ds2-kpi-gold' : 'ds2-kpi-red';
        var valStr = b.value != null ? _formatKpiValue(b.value) : '—';
        rowsAvail += '<div class="ds2-kpi-row ds2-kpi-row-applied"' + jumpAttr + '>' +
          '<div class="ds2-kpi-label">' + label + '</div>' +
          '<div class="ds2-kpi-value">' + _escDs2(valStr) + '</div>' +
          '<div class="ds2-kpi-points ' + ptsCls + '">' + pts + '/100</div>' +
          '<div class="ds2-kpi-weight">' + weight + '% ' + jumpBtn + '</div>' +
        '</div>';
      } else {
        missing++;
        rowsMiss += '<div class="ds2-kpi-row ds2-kpi-row-missing"' + jumpAttr + '>' +
          '<div class="ds2-kpi-label">' + label + '</div>' +
          '<div class="ds2-kpi-value ds2-kpi-empty">— nicht vorhanden</div>' +
          '<div class="ds2-kpi-points">—</div>' +
          '<div class="ds2-kpi-weight">' + weight + '% ' + jumpBtn + '</div>' +
        '</div>';
      }
    });

    totalAvailable += available;
    totalKpis += (cat.breakdown || []).length;

    var catScore = Math.round(cat.score || 0);
    var catScoreCls = catScore >= 75 ? 'ds2-kpi-green' : catScore >= 50 ? 'ds2-kpi-gold' : 'ds2-kpi-red';

    sectionsHtml +=
      '<div class="ds2-kpi-section">' +
        '<div class="ds2-kpi-section-head">' +
          '<span class="ds2-kpi-section-icon">' + catInfo.icon + '</span>' +
          '<span class="ds2-kpi-section-name">' + _escDs2(catInfo.label) + '</span>' +
          '<span class="ds2-kpi-section-stats">' + available + ' / ' + (cat.breakdown || []).length + ' KPIs</span>' +
          '<span class="ds2-kpi-section-score ' + catScoreCls + '">' + catScore + '/100</span>' +
        '</div>' +
        (rowsAvail ? '<div class="ds2-kpi-group ds2-kpi-group-avail"><div class="ds2-kpi-group-l">✓ Eingeflossen</div>' + rowsAvail + '</div>' : '') +
        (rowsMiss  ? '<div class="ds2-kpi-group ds2-kpi-group-miss"><div class="ds2-kpi-group-l">○ Fehlt</div>' + rowsMiss + '</div>' : '') +
      '</div>';
  });

  var coverPct = totalKpis > 0 ? Math.round(totalAvailable / totalKpis * 100) : 0;

  var existing = document.getElementById('ds2-kpi-modal');
  if (existing) existing.remove();

  var ov = document.createElement('div');
  ov.id = 'ds2-kpi-modal';
  ov.className = 'ds2-kpi-overlay';
  ov.innerHTML =
    '<div class="ds2-kpi-modal" role="dialog" aria-labelledby="ds2-kpi-title">' +
      '<div class="ds2-kpi-header">' +
        '<div>' +
          '<h3 id="ds2-kpi-title"><svg width="20" height="20" style="vertical-align:-3px;margin-right:6px;color:var(--gold)"><use href="#i-file"/></svg>KPI-Übersicht — DealScore 2.0</h3>' +
          '<div class="ds2-kpi-summary">' +
            'Datenbasis: <strong>' + totalAvailable + ' / ' + totalKpis + '</strong> KPIs vorhanden (' + coverPct + '%) · ' +
            'Score: <strong>' + Math.round(result.score) + '/100</strong>' +
          '</div>' +
        '</div>' +
        '<button class="bmf-close" onclick="document.getElementById(\'ds2-kpi-modal\').remove()" type="button">×</button>' +
      '</div>' +
      '<div class="ds2-kpi-body">' +
        '<p class="hint" style="margin-bottom:14px">Hier siehst du pro Kategorie welche KPIs in den Score einfließen (Wert + Punktzahl) und welche noch fehlen. Fehlende KPIs senken die Aussagekraft des Scores — nicht den Score selbst.</p>' +
        sectionsHtml +
      '</div>' +
      '<div class="ds2-kpi-footer">' +
        '<button class="btn btn-ghost" onclick="document.getElementById(\'ds2-kpi-modal\').remove()" type="button">Schließen</button>' +
      '</div>' +
    '</div>';

  ov.addEventListener('click', function(e) { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}

/**
 * V40: Wert eines KPIs für die Anzeige formatieren.
 */
function _formatKpiValue(v) {
  if (typeof v === 'number') {
    // Heuristik: kleine Zahlen mit Komma, große ohne
    if (Math.abs(v) < 100) return v.toFixed(2).replace('.', ',');
    return Math.round(v).toLocaleString('de-DE');
  }
  return String(v);
}

window.showDs2KpiBreakdown = showDs2KpiBreakdown;

/* ═══════════════════════════════════════════════════════════════
   V43: DealScore 2.0 Card kollabierbar (Standard: minimiert)
═══════════════════════════════════════════════════════════════ */
function toggleDs2Collapse() {
  var card = document.getElementById('dealscore2-card');
  if (!card) return;
  var collapsed = card.classList.toggle('ds2-card-collapsed');
  var btn = card.querySelector('.ds2-collapse-toggle');
  if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  try { localStorage.setItem('dp_ds2_collapsed', collapsed ? '1' : '0'); } catch(e) {}
}

/**
 * V43: Beim Render auch die Summary-Zeile updaten wenn Card collapsed ist.
 * Wird aufgerufen vom existierenden renderDealScore2 (siehe Patch unten).
 */
function _updateDs2CollapseSummary(score, tag) {
  var el = document.getElementById('ds2-collapse-summary');
  if (!el) return;
  if (score == null) {
    el.textContent = 'Klicken zum Anzeigen';
    el.className = 'ds2-collapse-summary';
    return;
  }
  var cls = score >= 80 ? 'ds2-coll-green-strong' :
            score >= 65 ? 'ds2-coll-green' :
            score >= 50 ? 'ds2-coll-gold' : 'ds2-coll-red';
  el.className = 'ds2-collapse-summary ' + cls;
  el.innerHTML = '<strong>' + score + '/100</strong> · ' + (tag || '');
}

window.toggleDs2Collapse = toggleDs2Collapse;
window._updateDs2CollapseSummary = _updateDs2CollapseSummary;

// Beim Laden Collapse-State aus localStorage wiederherstellen
(function() {
  function init() {
    var card = document.getElementById('dealscore2-card');
    if (!card) return;

    // V46: DS2 ist jetzt IMMER offen (kein Toggle mehr im HTML).
    // Stelle sicher dass die Collapsed-Klasse abgewählt wird falls jemand eine alte Version hat.
    card.classList.remove('ds2-card-collapsed');
    var btn = card.querySelector('.ds2-collapse-toggle');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 50);
  }
})();

/* V51: KPI-Modal → Tab-Sprung */
function _dpKpiJump(tabIdx) {
  var modal = document.getElementById('ds2-kpi-modal');
  if (modal) modal.remove();
  if (typeof switchTab === 'function') switchTab(tabIdx);
}
window._dpKpiJump = _dpKpiJump;
