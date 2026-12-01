'use strict';
/* ═══════════════════════════════════════════════════
   DEALPILOT V22 – mietentwicklung.js
   Mietentwicklung: Prognose-Modus (linear %) ODER
   Detail-Modus (diskrete Erhöhungs-Treppe).

   Public API:
     window.MietEntwicklung.getMode()    → 'prog' | 'detail'
     window.MietEntwicklung.factor(y)    → Multiplikator für Jahr y (y=0..N)
     window.MietEntwicklung.snapshot()   → {mode, schedule:[{year,factor,nkm}], opp_pct}
     window.setMietModus(mode)           → UI-Toggle (HTML onclick)
═══════════════════════════════════════════════════ */

window.MietEntwicklung = (function() {

  // Modus + zE-Toggle werden PRO OBJEKT gespeichert.
  // Sie liegen als versteckte Form-Felder im DOM (#me_modus, #me_inc_ze) damit
  // sie automatisch über loadData()/saveObj() mit dem Objekt persistiert werden.
  // localStorage wird nur als kurzfristiger Fallback genutzt, falls die Felder
  // (z.B. beim Initial-Render) noch nicht da sind.

  function _g(id) {
    var el = document.getElementById(id);
    return el ? (el.value || '').toString() : '';
  }
  function _v(id, fallback) {
    var s = _g(id).replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) ? n : (fallback != null ? fallback : 0);
  }

  /* ══ v2024 · DER DRITTE MODUS: AUS DEN WOHNUNGEN ════════════════

     Die beiden bisherigen Modi rechnen auf der GESAMT-Miete. Bei
     einem MFH mit fuenf Vertraegen, von denen zwei eine Staffel
     tragen, ist jeder von beiden eine Schaetzung ueber etwas, das
     in Wirklichkeit feststeht.

     Hier wird die Miete jedes Jahres aus den EINZELNEN Wohnungen
     summiert. Eine Wohnung ohne hinterlegte Staffel bekommt KEINE
     erfundene Steigerung - lieber eine Entwicklung, die zu flach
     ist und das sagt, als eine, die stimmt, weil sie geraten hat. */

  function _einheiten() {
    var m = window._dpMfh;
    return (m && Array.isArray(m.einheiten)) ? m.einheiten : [];
  }
  /* v2027 - KANN diese Objektart ueberhaupt Einheiten tragen?

     Fuenf von elf tun es (MFH, ZFH, GESCH, BUERO, HOTEL). An einer
     ETW oder einem EFH ist der Modus nicht „noch nicht gefuellt",
     sondern sinnlos - und ein dauerhaft grauer Knopf verspricht
     etwas, das dort nie eintreten kann.

     Gefragt wird `DpMfhEinheiten.artMitEinheiten()`, nicht eine
     eigene Liste. Ist das Modul noch nicht da (Ladereihenfolge),
     entscheidet der Bestand: gibt es angehakte Wohnungen, traegt die
     Art sie offensichtlich. Dieser Rueckfall kann den Knopf nie
     faelschlich ZEIGEN, nur faelschlich verbergen - und das auch nur
     fuer den Augenblick vor dem ersten `refresh()`. */
  function artTraegtEinheiten() {
    var M = window.DpMfhEinheiten;
    if (M && typeof M.artMitEinheiten === 'function') return M.artMitEinheiten();
    return _einheiten().some(function (e) { return e && e.mv_in_mietentwicklung; });
  }

  /* v2410 · 19.10.2026 · FREIGABE OHNE STAFFEL-HAKEN.
     Marcel: „ich habe in Bielefeld in einem MFH die Mietvertraege und
     Soll-Mieten angegeben, aber leider wurde im Tab Miete das ‚aus
     Wohnungen' nicht freigegeben."

     GEMESSEN (API, nur gelesen) an Westerfeldstr. 140 Bielefeld: vier
     Wohnungen, Ist 799/799/799/798, Soll 950/850/880/840, Vertragsart
     dreimal „unbefristet", einmal leer - und bei KEINER der Haken
     `mv_in_mietentwicklung`. Hier stand bis v2409:

         return e && e.mv_in_mietentwicklung && _zahl(e.ist) > 0;

     Der Haken steht im Wohnungsfenster aber NUR bei Staffel- und
     Indexmiete (`#mfh-we-erh-box`). Ein MFH mit gewoehnlichen
     Vertraegen konnte den Knopf also NIE freischalten - egal, wie
     vollstaendig Ist und Soll gepflegt waren.

     Jetzt genuegt eine vermietete Wohnung mit Ist-Miete. Wohnungen
     ohne Staffel bleiben auf ihrer Ist-Miete (keine erfundene
     Steigerung, v2024), die Soll-Miete greift je Wohnung ab dem Jahr
     aus dem Konfigurator (`_mieteEinheit`). */
  function einheitenNutzbar() {
    return _einheiten().some(function (e) {
      return e && e.status !== 'leer' && _zahl(e.ist) > 0;
    });
  }
  /* v2410 · DAS SOLL-JAHR IST OFT EIN KALENDERJAHR.
     Das Feld im Konfigurator fragt „Soll-Miete wirkt ab Jahr ... (z. B. 3)"
     und meint den Index der Mietentwicklung. Gemessen in beiden
     Bielefelder MFH auf Staging: 2028 und 2027 - Kalenderjahre. Als
     Index gelesen hiess das „ab Jahr 2028 der Rechnung", also nie: der
     Sprung lief in keinem Betrachtungszeitraum an, ohne Meldung.

     Ab 1900 gilt der Wert deshalb als Kalenderjahr und wird auf den
     Index umgerechnet. Index f gehoert zum Kalenderjahr Basisjahr + f
     (calc.js: Jahr cal = Basis + y - 1 rechnet mit factor(y - 1));
     das Basisjahr ist dasselbe wie dort (`DealPilotAnteilig.getBaseYear`,
     sonst das laufende Jahr). */
  function _basisJahr() {
    try {
      if (window.DealPilotAnteilig && typeof DealPilotAnteilig.getBaseYear === 'function') {
        var by = DealPilotAnteilig.getBaseYear();
        if (by) return by;
      }
    } catch (e) {}
    return new Date().getFullYear();
  }
  function sollJahr() {
    var d = window._dpMfh;
    var j = Math.round(Number(d && d.sollAbJahr) || 0);
    if (!(j > 0)) return null;
    if (j >= 1900) j = Math.max(1, j - _basisJahr());
    return j;
  }
  function _zahl(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : 0;
  }
  /** Jahre bis zur ersten Erhoehung, aus dem hinterlegten Datum. */
  function _jahreBis(datum) {
    if (!datum) return null;
    var d = new Date(datum);
    if (isNaN(d)) return null;
    var j = (d.getTime() - Date.now()) / (365.25 * 86400000);
    return j < 0 ? 0 : j;
  }
  /** Monatsmiete EINER Einheit im Jahr y.
   *  v2410 - mit Soll-Miete ab dem Soll-Jahr (je Wohnung, nie unter der
   *  eigenen Staffel) und ohne Leerstand im Ist: dieselbe Summe, die der
   *  Konfigurator als `nkm` ins Objekt schreibt (summe(): leer zaehlt
   *  beim Ist nicht, beim Soll mit Rueckfall auf die Ist-Miete). */
  function _mieteEinheit(e, y) {
    var leer = e.status === 'leer';
    var lauf = leer ? 0 : _staffelEinheit(e, y);
    /* v2430 · Marcel 19.10.2026: ab „erreichbar" je Wohnung mit der Soll-Miete
       (Mieter bleibt). DpPotenzial liefert die Soll-Miete (eigene Angabe oder
       gerechnet: Vergleichsmiete, Kappungsgrenze, § 559) und ihr Startjahr
       (eigene Angabe > max(Soll-Jahr des Konfigurators, 15 Monate nach der
       letzten Erhoehung) > nur die Frist). Ohne Termin gilt wie bisher das
       Soll-Jahr. Das ZIELBILD geht bewusst NICHT hier hinein. */
    var _P = window.DpPotenzial, _sp = (!leer && _P && _P.sollFuerMietentwicklung) ? _P.sollFuerMietentwicklung(e, _basisJahr()) : null;
    var sj = (_sp && _sp.jahrIndex != null) ? _sp.jahrIndex : sollJahr();
    if (sj != null && y >= sj) {
      /* v3750 · mit DpPotenzial gilt NUR dessen Soll (Stufe Mieterhöhung). Der Rückfall auf die eigene Soll-Miete
         brachte genau die Werte zurück, die DpPotenzial auf die Vergleichsmiete begrenzt hat (Bismarckstr. Whg. 1:
         eigene 1.010 €, zulässig 912 €), und vermietete leere Wohnungen zur eigenen Soll-Miete. */
      var soll = (_P && _P.sollFuerMietentwicklung) ? ((_sp && _sp.miete) || 0) : (_zahl(e.soll) || (leer ? _zahl(e.ist) : 0));
      /* v2422 · Marcel 19.10.2026: ist die Soll-Miete erreicht, laeuft
         danach die normale Prognose-Steigerung (`mietstg`) weiter - sonst
         bliebe die Wohnung ab dem Soll-Jahr fuer immer flach. */
      if (soll > lauf) return soll * Math.pow(1 + _v('mietstg') / 100, y - sj);
    }
    return lauf;
  }
  function _staffelEinheit(e, y) {
    var basis = _zahl(e.ist);
    if (!basis) return 0;
    if (!e.mv_in_mietentwicklung) return basis;   /* ohne Haken: unveraendert */
    var wert = _zahl(e.mv_erhoehung_wert);
    if (!wert) return basis;
    var ersteIn = _jahreBis(e.mv_naechste_anpassung);
    if (ersteIn == null) return basis;            /* ohne Termin keine Treppe */
    var rhythmus = Math.max(1, Math.round(_zahl(e.mv_rhythmus_jahre)) || 1);
    var offen = Math.round(_zahl(e.mv_stufen_offen));
    if (offen <= 0) offen = 1;                    /* mindestens die naechste */
    /* Wie viele Stufen sind bis Jahr y gelaufen? */
    var stufen = 0;
    if (y >= ersteIn) stufen = 1 + Math.floor((y - ersteIn) / rhythmus);
    if (stufen > offen) stufen = offen;
    if (stufen <= 0) return basis;
    if (e.mv_erhoehung_art === 'betrag') return basis + wert * stufen;
    return basis * Math.pow(1 + wert / 100, stufen);   /* Prozent, zinseszinslich */
  }
  /** Summe aller Einheiten im Jahr y. */
  function _summeEinheiten(y) {
    return _einheiten().reduce(function (s, e) { return s + _mieteEinheit(e, y); }, 0);
  }

  function getMode() {
    /* v2024 - drei Modi. `einheiten` faellt auf `prog` zurueck, wenn
       keine Wohnung mit Haken da ist: ein Modus, der nichts zu rechnen
       hat, darf nicht einfach 1,0 liefern und so aussehen, als gaebe es
       keine Steigerung. */
    var el = document.getElementById('me_modus');
    /* v2852 · der Modus gehoert zum OBJEKT (Feld me_modus, gespeichert und beim
       Laden gesetzt, storage.js), nie zum Geraet. Hier stand der Rueckfall auf
       localStorage dp_miet_modus: ein frisch angelegtes Objekt (Feld geleert)
       erbte so den Modus des zuletzt geoeffneten. Leer heisst jetzt:
       gleichmaessige Steigerung - derselbe Wert, den storage.js Altobjekten
       ohne Angabe gibt. */
    var w = el && el.value ? el.value : 'prog';
    /* v2027 - die ART zaehlt mit. Wer ein MFH auf ETW umstellt, haette
       sonst einen gespeicherten Modus behalten, dessen Knopf gar nicht
       mehr da ist: rechnend, aber unerreichbar. */
    if (w === 'einheiten') return (artTraegtEinheiten() && einheitenNutzbar()) ? 'einheiten' : 'prog';
    if (w === 'detail') return 'detail';
    /* v5626 · Marcel 01.12.2026: Sind Soll-Mieten MIT Jahr erfasst, rechnet „pauschal" sonst eine
       Erhoehung in die Sperrfrist hinein (Kundenfall: +1,5 % schon 2027/2028, Soll erst 2029).
       Ohne bewusste Wahl gilt dann „aus Wohnungen". 'prog_fest' = vom Nutzer gewaehlt, bleibt pauschal. */
    if (w !== 'prog_fest' && sollJahr() && artTraegtEinheiten() && einheitenNutzbar()) return 'einheiten';
    return 'prog';
  }

  function setMode(m) {
    if (m !== 'detail' && m !== 'prog' && m !== 'einheiten' && m !== 'prog_fest') m = 'prog';   /* v2024, v5626 prog_fest */
    var el = document.getElementById('me_modus');
    if (el) el.value = m;
    /* v2852 · kein geraeteweiter Merker mehr (siehe getMode) */
    try { localStorage.removeItem('dp_miet_modus'); } catch (e) {}
    _renderUI();
    if (typeof calc === 'function') calc();
  }

  /**
   * Toggle: Wirkt die Mieterhöhung auch auf zusätzliche Einnahmen (Stellplatz, Garage)?
   * Default: false (nur NKM wächst).
   */
  function appliesToZE() {
    var el = document.getElementById('me_inc_ze');
    if (el) return !!el.checked;
    return false;
  }

  function setAppliesToZE(b) {
    var el = document.getElementById('me_inc_ze');
    if (el) el.checked = !!b;
    if (typeof calc === 'function') calc();
  }

  /**
   * Liefert den Mietfaktor für Jahr y (y=0..N).
   * y=0 → 1.0 (Heutige Miete = Basis)
   * y=1 → Nach Jahr 1 wirksamer Faktor
   * Im Detail-Modus: Treppen-Faktor, nach jeder Erhöhung springt der Wert.
   * Im Prognose-Modus: (1+mstg)^y.
   */
  /* v1457 · Sprung auf die Soll-Miete (MFH-Konfigurator, Backlog v22 Punkt 6).
     Sind Einheiten mit Soll-Miete erfasst UND ein Jahr gesetzt, wirkt ab
     diesem Jahr zusaetzlich der Faktor Soll ÷ Ist. Die normale Steigerung
     laeuft davor und danach unveraendert weiter — der Sprung ist ein
     EINMALIGER Aufschlag, keine zweite Steigerungsreihe.
     Der Faktor wird hier gebildet, damit calc.js, Cashflow und Exit alle
     dieselbe Kurve sehen (calc liest ausschliesslich MietEntwicklung.factor). */
  function sollSprung() {
    var d = window._dpMfh;
    if (!d || !Array.isArray(d.einheiten) || !d.einheiten.length) return null;
    var jahr = sollJahr();   /* v2410: Kalenderjahr wird umgerechnet */
    if (!(jahr > 0)) return null;
    function z(v) { if (v == null || String(v).trim() === '') return 0; var n = (typeof window.parseDe === 'function') ? window.parseDe(String(v)) : parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
    var ist = 0, soll = 0;
    /* v3750 · der Sprung ist die Stufe Mieterhöhung (DpPotenzial über summe(), dieselbe Zahl wie „Ist gegen Soll",
       Zielbild-Karte und Pilot-Analyse). Gemessen Bismarckstr. 27 (MFH, 6 WE, 2 leer): hier zählten die EIGENEN
       Soll-Mieten ungekappt und die leeren Wohnungen mit - Faktor 1,595 (45.120 → 71.340 €/J. ab 2027), während
       die Karte darüber 3.770 €/Monat (Faktor 1,027) nannte. Leerstand und Zielmiete gehören ins Zielbild. */
    var Mf = window.DpMfhEinheiten, sP = null;
    try { sP = Mf && Mf._summe ? Mf._summe(d.einheiten) : null; } catch (e) { sP = null; }
    if (sP && sP.sollQuelle === 'DpPotenzial') { ist = sP.ist; soll = sP.soll; }
    else d.einheiten.forEach(function (e) {
      if (e.status !== 'leer') ist += z(e.ist);
      soll += z(e.soll) || z(e.ist);
    });
    if (!(ist > 0) || !(soll > ist)) return null;
    return { jahr: jahr, faktor: soll / ist, ist: ist, soll: soll };
  }

  /* ══ v3366 · IM BESTAND: VERGANGENE JAHRE MIT DER ECHTEN MIETE ═══════════
     Marcel 14.11.2026 (E4): „wir sollten mit der Miete rechnen, die wir unter dem
     Tab Miete eingegeben haben". Bis hier bekam schon das Kaufjahr die HEUTIGE
     Miete, und die Steigerung lief ab dem Kaufjahr - im Jahr 2026 stand bei einem
     Kauf 2023 also nicht die Miete von heute, sondern heute × 1,02³.
     Jetzt, nur im Bestand (Ankauf festgehalten, nicht in der Ankauf-Ansicht):
       - Jahre vor dem laufenden: Miete aus dem Reiter Miete (Mieterhöhungen,
         sonst „Letzte Erhöhung" und „um", sonst die heutige Miete),
         DpErhoehungen.istFaktor(Kalenderjahr)
       - ab dem laufenden Jahr: die heutige Miete, fortgeschrieben ab heute,
         also faktorRoh(y) / faktorRoh(versatz).
     Ankauf-Analysen (Kaufjahr = heute oder später) rechnen unverändert. */
  function bestandVersatz() {
    try {
      var A = window.DealPilotAnkauf; if (!(A && A.vorhanden && A.vorhanden())) return 0;
      var AA = window.DealPilotAnkaufAnsicht; if (AA && AA.aktiv && AA.aktiv()) return 0;
      var by = _basisJahr(), cy = new Date().getFullYear();
      return (by > 1990 && cy > by) ? Math.min(40, cy - by) : 0;
    } catch (e) { return 0; }
  }
  /* v3981 · F18 Gesamt-Flow 22.11.2026: auch das LAUFENDE Jahr aus dem Mietverlauf. Bis hier bekam es die heutige
     Miete für alle zwölf Monate - eine Erhöhung ab 11/2026 (495 → 520 €) stand als 12 × 520 = 6.240 statt
     10 × 495 + 2 × 520 = 5.990 € im Jahr. Ohne Erhöhung im Jahr ergibt istFaktor 1, wie bisher. */
  /* v4037 · Marcel 23.11.2026: „für jedes Jahr tatsächlich die Werte, auch rückwirkend … es muss passen“.
     Vergangene Jahre im Bestand: liegt eine Ist-Miete vor (eigene Angabe oder aus ViVi, DpJahresbuch.istMiete), rechnet
     der Faktor genau auf diese Jahressumme zurück, damit Projektion, Cashflow und Steuer dasselbe Jahr zeigen wie die
     Tabelle. Das Kaufjahr zählt nur ab dem Übergang (calc.js kürzt Jahr 1 mit getWuMonths, hier wird darauf hochgerechnet).
     Ohne Ist-Miete wie bisher aus den Mieterhöhungen. Ab heute Plan: heutige Miete, geplante Erhöhungen (ViVi „geplant“)
     und die Steigerung p. a. */
  function _wuMonate(jahr) {
    try { var A = window.DealPilotAnteilig; if (A && typeof A.getWuMonths === 'function') { var m = A.getWuMonths(jahr); if (typeof m === 'number') return m; } } catch (e) {}
    return 12;
  }
  function _istJahrFaktor(y) {
    var JB = window.DpJahresbuch; if (!(JB && JB.istMiete && JB.verfuegbar && JB.verfuegbar())) return null;
    var by = _basisJahr(), eig = JB.istMiete(by + y); if (eig == null) return null;
    var wu = y === 0 ? _wuMonate(by) : 12; if (!(wu > 0)) return null;
    var nkm = _v('nkm', 0), ze = _v('ze', 0), inc = appliesToZE(), voll = eig * 12 / wu;
    var f = inc ? voll / ((nkm + ze) * 12) : (nkm > 0 ? (voll - ze * 12) / (nkm * 12) : 0);
    return isFinite(f) && f > 0 ? f : null;
  }
  function _planFaktor(cal) {
    var E = window.DpErhoehungen;
    if (E && typeof E.planFaktor === 'function') return E.planFaktor(cal);
    return (E && typeof E.istFaktor === 'function') ? E.istFaktor(cal) : 1.0;
  }
  function factor(y) {
    var off = bestandVersatz();
    if (!off) return factorRoh(y);
    var by = _basisJahr();
    if (y < off) { var fi = _istJahrFaktor(y); if (fi != null) return fi; }
    if (y <= off) return _planFaktor(by + y);
    var f0 = factorRoh(off);
    var basis = f0 > 0 ? factorRoh(y) / f0 : factorRoh(y - off);
    /* v4037 · geplante Erhöhungen: mindestens die vereinbarte Miete, danach läuft die Steigerung ab ihrem Jahr weiter */
    var E = window.DpErhoehungen, g = E && E.geplantLetztesJahr ? E.geplantLetztesJahr() : null;
    if (!g || g < by + off) return basis;
    var yG = g - by;
    if (y <= yG) return Math.max(basis, _planFaktor(by + y));
    var fG = factorRoh(yG) > 0 ? factorRoh(y) / factorRoh(yG) : 1;
    return Math.max(basis, (E.geplantNiveau ? E.geplantNiveau() : 1) * fG);
  }
  function factorRoh(y) {
    if (y <= 0) return 1.0;
    /* v2410 - „Aus Wohnungen" rechnet die Soll-Miete JE WOHNUNG selbst
       (`_mieteEinheit`); der pauschale Sprung kaeme sonst ein zweites
       Mal obendrauf. */
    if (getMode() === 'einheiten') return _basisFaktor(y);
    var _s = sollSprung();
    var _auf = (_s && y >= _s.jahr) ? _s.faktor : 1.0;
    if (_auf !== 1.0) return _basisFaktor(y) * _auf;
    return _basisFaktor(y);
  }
  function _basisFaktor(y) {
    if (y <= 0) return 1.0;
    var mode = getMode();
    /* v2024 - aus den Wohnungen. Der Faktor ist Summe(y)/Summe(0),
       damit er in dieselbe Schnittstelle passt wie die anderen beiden
       Modi - alles, was factor(y) benutzt, rechnet ohne Aenderung
       weiter. */
    if (mode === 'einheiten') {
      var jetzt = _summeEinheiten(0);
      if (jetzt <= 0) return 1.0;
      return _summeEinheiten(y) / jetzt;
    }
    if (mode === 'prog') {
      var mstg = _v('mietstg') / 100;
      return Math.pow(1 + mstg, y);
    }
    // Detail-Modus
    var anz = Math.max(0, Math.round(_v('me_anz', 0)));
    var intv = Math.max(1, Math.round(_v('me_int', 1)));
    var pct = _v('me_pct', 0) / 100;
    if (anz === 0 || pct === 0) return 1.0;
    // Step-Faktor pro Erhöhung — geometrisch verteilt, damit Gesamtsumme exakt pct ergibt
    var step = Math.pow(1 + pct, 1 / anz);
    // Wie viele Erhöhungen sind in Jahr y bereits passiert?
    // Erhöhungen geschehen in Jahr intv, 2*intv, 3*intv, ..., anz*intv
    var hikes = Math.min(anz, Math.floor(y / intv));
    return Math.pow(step, hikes);
  }

  /**
   * Liefert eine Tabelle (für UI) und Meta-Infos zur Mietentwicklung.
   */
  /* v2024 - fuer die Oberflaeche: wie viele Wohnungen zaehlen mit? */
  function einheitenStand() {
    var alle = _einheiten().filter(function (e) { return _zahl(e.ist) > 0; });
    var mit = alle.filter(function (e) { return e.mv_in_mietentwicklung; });
    var index = mit.filter(function (e) { return e.mv_art === 'index'; });
    /* v2481 · GEMESSEN (Drehbuch Modul 26): seit v2430 rechnet DealPilot die Soll-Miete selbst
       (Vergleichsmiete, Kappungsgrenze) und _mieteEinheit setzt sie ab ihrem Termin ein - gezaehlt
       wurde hier aber nur die EIGENE Angabe (e.soll). Der Kopf sagte „die uebrigen 5 bleiben auf ihrer
       Ist-Miete", waehrend die Tabelle in Jahr 1 um 7,7 % sprang. Gezaehlt wird jetzt, was rechnet. */
    var _P = window.DpPotenzial, _bj = _basisJahr();
    var _sp = function (e) { return (e.status !== 'leer' && _P && _P.sollFuerMietentwicklung) ? _P.sollFuerMietentwicklung(e, _bj) : null; };
    /* v3750 · mit DpPotenzial zählt nur, was rechnet (gemessen Bismarckstr.: Kopf „6 Wohnungen mit Soll-Miete",
       gerechnet wurde eine - die eigenen Soll-Mieten der übrigen liegen auf oder über der Vergleichsmiete bzw. leer) */
    var soll = _einheiten().filter(function (e) { return (_P && _P.sollFuerMietentwicklung) ? !!_sp(e) : _zahl(e.soll) > 0; });   /* v2410, v2481 */
    var termin = _einheiten().filter(function (e) { var x = _sp(e); return x && x.jahrIndex != null; });
    return { gesamt: alle.length, mit: mit.length, index: index.length,
             soll: soll.length, soll_termin: termin.length, soll_ab: sollJahr(), soll_roh: Math.round(Number(window._dpMfh && window._dpMfh.sollAbJahr) || 0),
             miete_heute: _summeEinheiten(0) };
  }

  function snapshot() {
    var mode = getMode();
    var includesZE = appliesToZE();
    var nkm_m = _v('nkm', 0);
    var ze_m = _v('ze', 0);
    var wfl = _v('wfl', 0);
    var soll = _v('me_soll', 0);
    /* v3279 · Miete je m² NUR aus der Nettokaltmiete der Wohnung. Zuschläge (Stellplatz,
       Küche, Möblierung) gehören nicht zur Wohnfläche und nicht zur ortsüblichen
       Vergleichsmiete (§ 558 BGB) — mit ihnen lag die Ist-Miete scheinbar über dem Mietspiegel
       (Marcel 10.11.2026, Beispiel 900 € + 40 € Stellplatz auf 100 m²: 9,40 statt 9,00 €/m²). */
    var ist_qm = wfl > 0 ? nkm_m / wfl : 0;
    var opp_pct = (soll > 0 && ist_qm > 0) ? (ist_qm / soll - 1) : 0;

    var rows = [];
    var btj = Math.max(1, Math.round(_v('btj', 15)));
    if (typeof window.dpBtjEffektiv === 'function') btj = window.dpBtjEffektiv(btj);   /* v5290f5 · wie die Projektion (calc.js) */
    var anz = Math.max(0, Math.round(_v('me_anz', 0)));
    var intv = Math.max(1, Math.round(_v('me_int', 1)));

    for (var y = 1; y <= btj; y++) {
      var f = factor(y);
      // V24: Toggle-respektierende Berechnung
      // - NKM wächst immer mit Faktor
      // - zE wächst NUR wenn Toggle aktiv, sonst bleibt zE konstant
      var nkm_grown = nkm_m * 12 * f;
      var ze_grown = ze_m * 12 * (includesZE ? f : 1.0);
      var nkm_y = nkm_grown + ze_grown;
      var qm = wfl > 0 ? (nkm_grown / 12) / wfl : 0;   /* v3279 · je m² ohne Zuschläge */
      var isHike = (mode === 'detail') &&
                   (y % intv === 0) &&
                   (y / intv <= anz);
      rows.push({ year: y, factor: f, nkm: nkm_y, qm: qm, isHike: isHike });
    }

    return { mode: mode, schedule: rows, opp_pct: opp_pct, ist_qm: ist_qm, soll: soll, includesZE: includesZE };
  }

  // ─────────────────────────────────────────────
  // UI-Rendering
  // ─────────────────────────────────────────────
  function _renderUI() {
    var mode = getMode();
    var btnP = document.getElementById('me-mode-prog');
    var btnD = document.getElementById('me-mode-detail');
    var blkP = document.getElementById('me-block-prog');
    var blkD = document.getElementById('me-block-detail');
    /* v2024a - der dritte Knopf. Gemessen nach dem Umschalten: der Modus
       war `einheiten`, der Knopf trug aber weiter nur `me-mode-btn` -
       _renderUI kannte nur zwei. Ein Umschalter, der nicht zeigt, was
       gilt, laedt zum zweiten Klick ein. */
    var btnE = document.getElementById('me-mode-einheiten');
    if (btnP && btnD) {
      btnP.classList.toggle('active', mode === 'prog');
      btnD.classList.toggle('active', mode === 'detail');
    }
    if (btnE) {
      btnE.classList.toggle('active', mode === 'einheiten');
      /* v2027 - DREI Stufen, nicht zwei:

           Art traegt keine Einheiten  ->  weg   (ETW, EFH, DHH, RH, GEW, GAR)
           traegt, keine angehakt      ->  grau  (wie seit v2024a)
           traegt und angehakt         ->  aktiv

         Bis v2026 gab es nur grau. An einer ETW stand damit dauerhaft
         ein toter Knopf, der etwas anbot, das dort nie eintreten kann. */
      var traegt = artTraegtEinheiten();
      /* v2027a - GEMESSEN: ein schlichtes `style.display = 'none'`
         wirkt hier NICHT. Drei Regeln in style.css erzwingen
         `display: inline-flex !important` auf diesem Knopf
         (`.sec .me-mode-btn`, `.sec .btn…`, `.sec button:not(…)`).
         Bei ETW stand im Attribut `display: none` und der Knopf war
         trotzdem 131 px breit und sichtbar.

         Inline gewinnt gegen alles - ausser gegen !important im
         Blatt. Dagegen hilft nur Inline MIT !important.

         Und das Gegenstueck: eine mit `important` gesetzte Inline-
         Eigenschaft wird ENTFERNT, nicht auf '' gesetzt - sonst
         bliebe die Prioritaet beim naechsten Schreiben stehen. */
      if (traegt) btnE.style.removeProperty('display');
      else btnE.style.setProperty('display', 'none', 'important');
      var nutzbar = traegt && einheitenNutzbar();
      btnE.disabled = !nutzbar;
      if (nutzbar) btnE.style.removeProperty('opacity');
      else btnE.style.setProperty('opacity', '.45', 'important');
      var _st = nutzbar ? einheitenStand() : null;   /* v2410 */
      btnE.title = nutzbar
        ? ('Aus den Mietverträgen der einzelnen Wohnungen (' + _st.mit + ' mit Staffel, ' + _st.soll + ' mit Soll-Miete)')
        : 'Noch keine vermietete Wohnung mit Ist-Miete, im MFH-Konfigurator je Wohnung eintragen.';
    }
    if (blkP && blkD) {
      blkP.style.display = mode === 'prog' ? '' : 'none';
      blkD.style.display = mode === 'detail' ? '' : 'none';
      /* v5626 · pauschal bewusst gewaehlt, aber Soll-Mieten mit Jahr erfasst: Hinweis mit Weg zurueck */
      try {
        var hP = document.getElementById('me-prog-soll-hinweis');
        if (!hP) { hP = document.createElement('div'); hP.id = 'me-prog-soll-hinweis'; hP.className = 'me-herkunft'; blkP.appendChild(hP); }
        var _zeig = mode === 'prog' && sollJahr() && artTraegtEinheiten() && einheitenNutzbar();
        var _sr = Math.round(Number(window._dpMfh && window._dpMfh.sollAbJahr) || 0);
        hP.style.display = _zeig ? '' : 'none';
        hP.innerHTML = _zeig ? ('Soll-Mieten sind ' + (_sr >= 1900 ? 'ab ' + _sr : 'mit Jahr') + ' erfasst. Die pauschale Steigerung erhöht die Miete schon vorher, auch in einer Sperrfrist. '
          + '<a href="#" onclick="setMietModus(\'einheiten\');return false">Aus Wohnungen rechnen</a>') : '';
      } catch (_eH) {}
    }
    /* v2481 · GEMESSEN (Drehbuch Modul 26, Studio): im Modus „Aus Wohnungen" war die Tabelle
       NIE zu sehen - #me_table_wrap steht in index.html INNERHALB von #me-block-detail, und der
       Block ist ausserhalb von „Detail" display:none. Gerechnet und gefuellt wurde sie (1.652
       Zeichen HTML), gezeigt nicht. Sie wandert hinter den Block und gilt fuer beide Modi. */
    var wrapT = document.getElementById('me_table_wrap');
    if (wrapT && blkD && wrapT.parentNode === blkD) blkD.parentNode.insertBefore(wrapT, blkD.nextSibling);
    var _bv = bestandVersatz();   /* v3366: im Bestand immer - die Jahre bis heute stehen dort mit der echten Miete */
    if (wrapT) wrapT.style.display = (mode === 'detail' || mode === 'einheiten' || _bv) ? '' : 'none';
    /* v2025 - die Tabelle gilt auch fuer den dritten Modus. Vorher lief
       sie nur bei `detail`, und „Aus Wohnungen" zeigte gar keine. */
    if (mode === 'detail' || mode === 'einheiten' || _bv) {
      _renderTable();
      _renderOpp();
    }
  }

  /* v3366 · Bestand: Kalenderjahre, bis gestern Ist aus dem Reiter Miete, ab heute Plan.
     Dieselbe Kurve wie Projektion und Steuer (beide lesen factor). */
  function _bestandTabelle(wrap, off) {
    var by = _basisJahr(), cy = by + off, btj = Math.max(1, Math.round(_v('btj', 15)));
    if (typeof window.dpBtjEffektiv === 'function') btj = window.dpBtjEffektiv(btj);   /* v5290f5 */
    var nkm_m = _v('nkm', 0), ze_m = _v('ze', 0), inc = appliesToZE();
    var E = window.DpErhoehungen, alle = (E && E.alle) ? E.alle() : [];
    var fE = function (n) { return Math.round(n || 0).toLocaleString('de-DE') + ' €'; };
    var bis = Math.max(off + 3, Math.min(btj, off + 6));
    var zeilen = '';
    /* v3710 · Marcel 18.11.2026: die Ist-Miete vergangener Jahre direkt hier eintragen statt über die Kopfzeile
       „Ist-Mieten je Jahr". EIN Speicher: DpJahresbuch.istMieteSetzen -> _jahre[J].nkm_j (dasselbe Feld wie im
       Fenster Jahre). Leer = Vorbelegung grau (die Rechnung aus den Mieterhöhungen). Nur im Bestand; die
       Projektion rechnet weiter aus den Mieterhöhungen, die Angabe zählt im Jahresabgleich der Pilot-Analyse. */
    var JB = window.DpJahresbuch, eintragbar = !!(JB && JB.istMieteSetzen && JB.verfuegbar && JB.verfuegbar());
    var _Mf = window.DpMfhEinheiten, mfh = !!(_Mf && _Mf.artMitEinheiten && _Mf.artMitEinheiten() && window._dpMfh && Array.isArray(window._dpMfh.einheiten) && window._dpMfh.einheiten.length);   /* v3840 */
    var fW = function (n) { return Math.round(n).toLocaleString('de-DE'); };
    for (var i = 0; i < bis; i++) {
      var f = factor(i), cal = by + i, ist = cal < cy;
      /* v4037 · Kaufjahr nur ab dem Übergang, wie calc.js Jahr 1 (getWuMonths) */
      var monate = i === 0 ? _wuMonate(cal) : 12;
      var jahr = (nkm_m * 12 * f + ze_m * 12 * (inc ? f : 1)) * monate / 12;   /* wie calc.js _nkmJYear, Jahr 1 anteilig */
      var erh = alle.filter(function (x) { return String(x.datum).slice(0, 4) === String(cal); });
      var gepl = (E && E.geplant ? E.geplant() : []).filter(function (x) { return String(x.datum).slice(0, 4) === String(cal); });
      var eig = (ist && eintragbar && JB.istMiete) ? JB.istMiete(cal) : null;
      var hk = (ist && eintragbar && JB.istHerkunft) ? JB.istHerkunft(cal) : null;
      /* v3840 · Marcel 19.11.2026: „bei 2025 steht in Kaltmiete im Jahr plötzlich ein Eingabefeld, unverständlich".
         Jetzt steht dort der Wert (grau = gerechnet, schwarz = eingetragen) und ein Knopf „eintragen". Er öffnet das
         Jahr im Fenster Jahre, dort steht, wie sich der Wert zusammensetzt. Beim MFH kommt die Summe aus den Wohnungen
         und wird nur dort je Wohnung eingetragen (DpJahresbuch). Derselbe Speicher _jahre[J].nkm_j wie bisher. */
      /* v3860 · Marcel 19.11.2026: „Warum steht neben 2025 eintragen? Der macht dasselbe wie alle Jahre im Überblick."
         Kein Knopf je Jahr mehr. Grau gerechnet, schwarz eingetragen. Eingetragen wird an EINER Stelle: beim MFH je Wohnung
         im Fenster Einheiten (Miete je Wohnung und Jahr), sonst im Fenster Jahre (Knopf unter der Tabelle). */
      var wertJ = eig != null ? eig : jahr;
      var zelle = ist && eintragbar ? '<span class="me-ist-wert' + (eig != null ? ' me-ist-eigen' : '') + '">' + fE(wertJ) + '</span>' : fE(jahr);
      var stand = ist ? (hk === 'eigen' ? 'Ist · eingetragen' : (hk === 'vivi' ? 'Ist · aus ViVi' : 'Ist')) : (cal === cy ? 'heute' : (gepl.length ? 'Plan · geplant' : 'Plan'));
      zeilen += '<tr class="' + (ist ? 'me-row-ist' : (cal === cy ? 'me-row-heute' : 'me-row-plan')) + (erh.length || gepl.length ? ' me-row-hike' : '') + '">'
        + '<td>' + cal + (erh.length || gepl.length ? ' ⬆' : '') + (monate < 12 ? ' <small>ab ' + String(13 - monate).padStart(2, '0') + '.</small>' : '') + '</td>'
        + '<td>' + stand + '</td>'
        + '<td' + (ist && eintragbar ? ' class="me-ist-td"' : '') + '>' + zelle + '</td>'
        + '<td>' + fE(monate > 0 ? wertJ / monate : 0) + '</td></tr>';
    }
    var nE = alle.length;
    /* v3840 · kurze Sätze, nur Punkt und Komma (Marcel 19.11.2026)
       v4037 · klar trennen: vergangene Jahre tatsächlich, ab heute Plan. Die Steigerung p. a. gilt nur für den Plan. */
    var stg = String(_v('mietstg', 0)).replace('.', ',');
    var mUe = _wuMonate(by) < 12 ? ' Das Kaufjahr ' + by + ' zählt ab dem Übergang.' : '';
    wrap.innerHTML = '<div class="me-herkunft">Vergangene Jahre zeigen die tatsächliche Miete, aus ViVi, von dir eingetragen oder aus ' + (nE ? nE + ' Mieterhöhungen' : 'der heutigen Miete') + ' gerechnet.' + mUe
      + ' Ab ' + cy + ' ist es Plan: heutige Miete' + ((E && E.geplant && E.geplant().length) ? ', geplante Erhöhungen' : '') + (getMode() === 'prog' ? ' und ' + stg + ' % Steigerung im Jahr.' : ' und deine Annahme zur Entwicklung.')
      + (eintragbar ? ' Grau ist gerechnet, schwarz ist eingetragen oder aus ViVi.' : '') + '</div>'
      + '<table><thead><tr><th>Jahr</th><th>Stand</th><th>Kaltmiete im Jahr</th><th>je Monat</th></tr></thead><tbody>' + zeilen + '</tbody></table>'
      + (eintragbar ? '<div class="me-ist-link">' + (mfh ? '<button type="button" class="me-ist-alle" data-me-einh-jahre="1">Miete je Wohnung: heute, geplant, Ziel</button>' : '<button type="button" class="me-ist-alle" data-me-ist-alle="1">Alle Jahre im Überblick</button>') + '</div>' : '');
    if (eintragbar && !wrap._dpMeIst) {
      wrap._dpMeIst = true;
      wrap.addEventListener('change', function (ev) {
        var inp = ev.target && ev.target.closest ? ev.target.closest('[data-me-ist-jahr]') : null; if (!inp) return;
        var J = window.DpJahresbuch; if (!J || !J.istMieteSetzen) return;
        var ok = J.istMieteSetzen(inp.getAttribute('data-me-ist-jahr'), String(inp.value || '').trim());
        if (!ok && typeof window.toast === 'function') window.toast('ℹ Die Ist-Miete ' + inp.getAttribute('data-me-ist-jahr') + ' wurde nicht übernommen.');
        try { _renderTable(); } catch (e) {}
      });
      wrap.addEventListener('click', function (ev) {
        var k = ev.target && ev.target.closest ? ev.target.closest('[data-me-einh-jahre]') : null;
        if (k) { ev.preventDefault(); try { window.DpMfhEinheiten.jahreOeffnen(); } catch (e) {} return; }   /* v3860 */
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-me-ist-alle]') : null; if (!b) return;
        ev.preventDefault();
        try { window.DpJahresbuch.oeffnen(); } catch (e) {}
      });
    }
  }
  /* v3840d · nach dem Fenster Jahre (Ist-Miete eingetragen) die Tabelle neu zeichnen */
  try { window.addEventListener('dp:jahre-geaendert', function () { try { _renderTable(); } catch (e) {} }); } catch (e) {}
  function _renderTable() {
    var wrap = document.getElementById('me_table_wrap');
    if (!wrap) return;
    var _off = bestandVersatz();
    if (_off) { _bestandTabelle(wrap, _off); return; }
    var snap = snapshot();
    var fmtE = function(n) {
      return new Intl.NumberFormat('de-DE', {
        style: 'currency', currency: 'EUR', maximumFractionDigits: 0
      }).format(n || 0);
    };
    var fmtQm = function(n) {
      return (n || 0).toFixed(2).replace('.', ',') + ' €/m²';
    };
    var html = '<table><thead><tr>' +
               '<th>Jahr</th><th>Kaltmiete p.a.</th><th>€/m² (Monat)</th><th>Faktor</th>' +
               '</tr></thead><tbody>';
    snap.schedule.forEach(function(r) {
      html += '<tr' + (r.isHike ? ' class="me-row-hike"' : '') + '>' +
              '<td>Jahr ' + r.year + (r.isHike ? ' ⬆' : '') + '</td>' +
              '<td>' + fmtE(r.nkm) + '</td>' +
              '<td>' + fmtQm(r.qm) + '</td>' +
              '<td>' + r.factor.toFixed(3).replace('.', ',') + '</td>' +
              '</tr>';
    });
    html += '</tbody></table>';
    /* ══ v2025 · WORAUF DIE TABELLE BERUHT ═══════════════════════

       Marcel: „auch bei Mietentwicklung musst du das vielleicht auch
       kennzeichnen, wenn wir das irgendwie uebernehmen."

       Im Modus „Aus Wohnungen" steht ueber der Tabelle, woraus sie
       gerechnet ist - und bei Indexmieten ausdruecklich, dass deren
       Hoehe eine ANNAHME ist. Wer die Tabelle liest, hat das
       Wohnungsfenster meist nicht offen; eine Kennzeichnung nur dort
       erreicht ihn nicht. */
    if (getMode() === 'einheiten') {
      var st = einheitenStand();
      /* v2410 - die Soll-Miete steht mit dabei, sonst sagt der Kopf
         „bleiben auf ihrer Ist-Miete", waehrend die Tabelle ab dem
         Soll-Jahr springt. */
      var kopf = '<div class="me-herkunft">Gerechnet aus ' + st.gesamt + ' Wohnungen, <b>' + st.mit
        + '</b> davon mit Staffel- oder Indexvertrag.'
        + (st.gesamt > st.mit
            ? ' Die \u00fcbrigen ' + (st.gesamt - st.mit) + ' bleiben auf ihrer Ist-Miete \u2014 f\u00fcr sie'
              + ' wird <b>keine</b> Steigerung angenommen' + (st.soll && (st.soll_ab || st.soll_termin) ? ', bis ihre Soll-Miete greift' : '') + '.'
            : '')
        + (st.soll && st.soll_ab ? (st.soll_roh >= 1900 ? ' Ab ' + st.soll_roh : ' Ab Jahr ' + st.soll_ab) + ' gilt je Wohnung die <b>Soll-Miete</b> (' + st.soll + ' Wohnungen).' : '')
        + (st.soll && !st.soll_ab && st.soll_termin ? ' Je Wohnung gilt ab ihrem Termin die <b>Soll-Miete</b> (' + st.soll_termin + ' Wohnungen: ab dem Wirksamwerden, Verlangen frühestens ein Jahr nach der letzten Erhöhung, wirksam ab dem dritten Kalendermonat nach Zugang, § 558b Abs. 1 BGB, oder eigene Angabe).' : '')   /* v2481 */
        + (st.soll && !st.soll_ab && !st.soll_termin ? ' Soll-Mieten sind erfasst, aber ohne Jahr \u2014 sie gehen noch nicht ein (Konfigurator, Schritt 4).' : '')
        + '</div>';
      if (st.index > 0) {
        kopf += '<div class="me-herkunft me-herkunft-annahme">\u26a0 <b>' + st.index
          + (st.index === 1 ? ' Wohnung hat' : ' Wohnungen haben') + ' eine Indexmiete (\u00a7 557b BGB).</b>'
          + ' Der Termin steht im Vertrag, die H\u00f6he nicht \u2014 sie ergibt sich erst aus dem'
          + ' Verbraucherpreisindex. Dieser Teil der Tabelle ist eine <b>Annahme</b>, keine Vereinbarung.</div>';
      }
      html = kopf + html;
    }
    wrap.innerHTML = html;
  }

  /* ── v1240 · Die Soll-Miete sagt den Prozentsatz schon ────────────────────
     Testbericht Block E, woertlich: „Versteh ich nicht ganz, ich sage hier
     ich will 3x die Miete erhoehen ueber drei Jahre, um auf 10 € zu kommen.
     Dann muss ich noch die ‚angestrebte Entwicklung' eingeben? Ich hab doch
     schon ein Ziel von 10€/m²."

     Er hat recht. Gemessen am 07.09.2026: `me_soll` (Soll-Mietspiegel) geht
     in die RECHNUNG gar nicht ein — er dient nur der Potenzial-Anzeige
     (`opp_pct`). Gerechnet wird im Detail-Modus mit `me_anz`, `me_int` und
     `me_pct`. Der Prozentsatz ist aus der Soll-Miete aber exakt ableitbar:

         me_pct = Soll je m2 / Ist je m2 - 1

     Dieselbe Regel wie bei v1231: **fuellen nur wenn leer, sonst anbieten.**
     Einen von Hand getippten Wert zu ueberschreiben waere schlimmer als die
     doppelte Frage.

     Liegt die Soll-Miete UNTER der heutigen, wird kein negativer Prozentsatz
     vorgeschlagen — dann steht da, dass das Ziel bereits erreicht ist. Ein
     Vorschlag, der die Miete senkt, waere Unsinn. */
  function _sollProzent() {
    var snap = snapshot();
    if (!(snap.soll > 0) || !(snap.ist_qm > 0)) return null;
    return (snap.soll / snap.ist_qm - 1) * 100;
  }

  function _renderSollHinweis() {
    var pctEl = document.getElementById('me_pct');
    if (!pctEl) return;
    var host = document.getElementById('me-soll-hint');
    if (!host) {
      var box = pctEl.closest('.f') || pctEl.parentElement;
      if (!box) return;
      host = document.createElement('div');
      host.id = 'me-soll-hint';
      host.style.cssText = 'margin-top:4px;font-size:11.5px;line-height:1.45;color:#7A7370';
      box.appendChild(host);
    }
    var p = _sollProzent();
    if (p == null) { host.innerHTML = ''; return; }

    var snap = snapshot();
    var qm = function (v) { return v.toFixed(2).replace('.', ',') + ' €/m²'; };
    if (p <= 0.05) {
      host.innerHTML = 'Die heutige Miete (' + qm(snap.ist_qm) + ') liegt bereits bei oder über '
        + 'deiner Soll-Miete von ' + qm(snap.soll) + ' — <b>keine Erhöhung nötig</b>.';
      return;
    }
    var pTxt = p.toFixed(1).replace('.', ',') + ' %';
    var leer = String(pctEl.value || '').trim() === '';
    if (leer) {
      pctEl.value = p.toFixed(1).replace('.', ',');
      try { pctEl.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      host.innerHTML = 'Aus deiner Soll-Miete von ' + qm(snap.soll) + ' berechnet: <b>' + pTxt + '</b>.';
      return;
    }
    host.innerHTML = 'Aus deiner Soll-Miete von ' + qm(snap.soll) + ' ergäben sich <b>' + pTxt + '</b>. '
      + '<button type="button" id="me-soll-uebernehmen" style="background:none;border:0;padding:0;'
      + 'font:inherit;color:var(--wl-b8932f,#b8932f);text-decoration:underline;cursor:pointer">übernehmen</button>';
    var btn = document.getElementById('me-soll-uebernehmen');
    if (btn) btn.addEventListener('click', function () {
      pctEl.value = p.toFixed(1).replace('.', ',');
      try { pctEl.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
      _renderSollHinweis();
    });
  }

  function _renderOpp() {
    var el = document.getElementById('me_opp');
    if (!el) return;
    var snap = snapshot();
    if (snap.soll <= 0 || snap.ist_qm <= 0) {
      el.textContent = '—';
      el.className = 'cf';
      el.removeAttribute('data-richtung'); el.removeAttribute('data-abstand');   /* v3286 */
      return;
    }
    /* v3286 · Marcel 11.11.2026: „negativ heisst hier Potenzial vorhanden — das passt nicht zum
       Erklaertext." Bis v3285 stand hier opp_pct = Ist/Soll − 1, also z. B. „−15,0 %" fuer Luft
       nach oben, gruen gefaerbt, und der Satz darunter sagte „negativ = unter Markt". Jetzt steht
       das Potenzial POSITIV da, und zwar als Erhoehung bis zur Soll-Miete (Soll/Ist − 1, dieselbe
       Zahl wie _sollProzent() unter „Angestrebte Entwicklung"). Gruen = Potenzial, Rot = Ist liegt
       ueber dem Mietspiegel. Statusfarben fest (#3FA56C / #B8625C), nie als Token. Die Richtung
       steht zusaetzlich in data-richtung (unter|ueber|gleich), damit Leser (messe-drehbuch.js)
       nicht am Vorzeichen raten muessen. snapshot().opp_pct bleibt unveraendert. */
    var ist = snap.ist_qm, soll = snap.soll, diff = soll - ist;
    var pz = function (x) { return x.toFixed(1).replace('.', ',') + ' %'; };
    var qmT = function (x) { return x.toFixed(2).replace('.', ',') + ' €/m²'; };
    var richtung, abstand, html;
    if (diff > 0.005) {
      richtung = 'unter'; abstand = '+' + pz((soll / ist - 1) * 100);
      html = '<span style="color:#3FA56C">Potenzial ' + abstand + '</span>'
        + '<small style="margin-left:8px;font-size:12px;font-weight:500;color:#3FA56C">+' + qmT(diff) + ' bis zum Soll</small>';
    } else if (diff < -0.005) {
      richtung = 'ueber'; abstand = '+' + pz((ist / soll - 1) * 100);
      html = '<span style="color:#B8625C">über Mietspiegel ' + abstand + '</span>'
        + '<small style="margin-left:8px;font-size:12px;font-weight:500;color:#B8625C">kein Potenzial nach § 558</small>';
    } else {
      richtung = 'gleich'; abstand = '0,0 %';
      html = '<span>an der Soll-Miete, kein Potenzial</span>';
    }
    el.innerHTML = html;
    el.className = 'cf';
    el.setAttribute('data-richtung', richtung);
    el.setAttribute('data-abstand', abstand);
    el.title = 'Ist ' + qmT(ist) + ' (nur Kaltmiete) · Soll ' + qmT(soll);
  }

  // Re-render Tabelle bei jeder calc()-Aktualisierung
  function refresh() { _renderUI(); try { _renderSollHinweis(); } catch (e) {} }
  /* v3366 · eine neue Mieterhöhung ändert die Miete vergangener Jahre: neu rechnen und zeigen */
  window.addEventListener('dp:erhoehungen', function () {
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    try { refresh(); } catch (e) {}
  });
  window.addEventListener('dp:object-ready', function () { setTimeout(function () { try { refresh(); } catch (e) {} }, 900); });

  /* v2027 - der Knopf muss mitgehen, wenn die Objektart wechselt.
     Ohne das bliebe er nach einem Wechsel von MFH auf ETW stehen, bis
     irgendetwas anderes ein `refresh()` ausloest - und genau dann
     sieht man ihn, wenn man ihn nicht mehr haben darf. */
  (function bindeObjektart() {
    function binden() {
      var a = document.getElementById('objart');
      if (!a || a._meBound) return;
      a._meBound = true;
      a.addEventListener('change', function () { try { _renderUI(); } catch (e) {} });
    }
    binden();
    document.addEventListener('DOMContentLoaded', binden);
    window.addEventListener('dp:object-ready', function () { binden(); setTimeout(_renderUI, 60); });
  })();

  // Initial-Setup nach DOMContentLoaded
  document.addEventListener('DOMContentLoaded', function() {
    setTimeout(_renderUI, 0);
  });

  return {
    getMode: getMode,
    setMode: setMode,
    appliesToZE: appliesToZE,
    sollSprung: sollSprung,
    setAppliesToZE: setAppliesToZE,
    factor: factor,
    snapshot: snapshot,
    refresh: refresh,
    /* v2024 - fuer die Oberflaeche: wie viele Wohnungen zaehlen mit?
       Ohne diese Zeile waere der dritte Modus gebaut und unerreichbar. */
    einheitenStand: einheitenStand,
    einheitenNutzbar: einheitenNutzbar,
    sollJahr: sollJahr,   /* v2410 */
    bestandVersatz: bestandVersatz,   /* v3366 */
    factorRoh: factorRoh
  };
})();

// HTML-onclick-Handler
window.setMietModus = function(mode) {
  /* v5626 · Knopf „pauschal" ist eine bewusste Wahl: sie bleibt, auch wenn Soll-Mieten mit Jahr erfasst sind */
  window.MietEntwicklung.setMode(mode === 'prog' ? 'prog_fest' : mode);
};
window.setMietInclZE = function(checked) {
  window.MietEntwicklung.setAppliesToZE(checked);
};

/* v5130 · LL6 · NACHRECHNEN, WENN DATEN NACH DEM ERSTEN calc() EINTREFFEN
   Gemessen 26.11.2026 (Staging, Kopien Westerfeld 140 und Lindenallee 14): calc() lief beim Laden einmal,
   danach kamen noch Eingaben an, ohne dass neu gerechnet wurde:
     - das Potenzial-Ergebnis (dp:potenzial) -> sollSprung() / Mieterhöhung ab dem Sollmietjahr (Westerfeld 2028 ff.)
     - der wirtschaftliche Übergang bzw. das Kaufdatum im Formular -> DealPilotAnteilig.getWuMonths (Lindenallee 2026:
       Zeile mit 12 Monaten Miete und AfA, Karte mit 2 Monaten)
   Die Tabelle (State.cfRows) blieb beim alten Stand, die Steuerkarten (_computeYearTotal beim Anzeigen) nahmen schon den
   neuen. Kein Rechenkern ändert sich: geprüft wird nur, ob das gespeicherte steuerliche Ergebnis je Jahr
   (cfRows[i].zve_steuer, gesetzt in calc.js aus _computeYearTotal) noch zur heutigen Rechnung passt. Wenn nicht: einmal
   calc(). Danach passen beide wieder (gemessen), also keine Schleife. Zusätzlich gedeckelt: höchstens 3 Nachrechnungen
   je geladenem Objekt, entprellt 300 ms. */
(function () {
  'use strict';
  var _t = null, _n = 0, _aus = false;
  function _veraltet() {
    var S = window.State;
    if (!S || !Array.isArray(S.cfRows) || !S.cfRows.length || typeof window._computeYearTotal !== 'function') return false;
    for (var i = 0; i < S.cfRows.length; i++) {
      var r = S.cfRows[i];
      if (!r || typeof r.zve_steuer !== 'number' || !isFinite(r.zve_steuer)) continue;
      var t = null;
      try { t = window._computeYearTotal(r.cal, i); } catch (e) { return false; }
      if (!t || typeof t.ergebnis !== 'number' || !isFinite(t.ergebnis)) continue;
      if (Math.abs(t.ergebnis - r.zve_steuer) > 1) return true;
    }
    return false;
  }
  function pruefen() {
    if (_aus || _n >= 3) return;
    if (typeof window.calc !== 'function') return;
    if (!_veraltet()) return;
    _n++;
    try { window.calc(); } catch (e) {}
  }
  function bald() { if (_t) clearTimeout(_t); _t = setTimeout(function () { _t = null; pruefen(); }, 300); }
  ['dp:potenzial', 'dp:mietspiegel-werte', 'dp:steuer-grundlagen', 'dp:steuer-snapshots'].forEach(function (ev) {
    window.addEventListener(ev, bald);
  });
  window.addEventListener('dp:object-ready', function () {
    _n = 0;
    [1500, 4000, 10000, 20000].forEach(function (ms) { setTimeout(bald, ms); });
  });
  /* Für den Prüfer: Gegenprobe ohne Auslöser (DpNachrechnen.aus(true)) und Zustand abfragen. */
  window.DpNachrechnen = { veraltet: _veraltet, pruefen: pruefen, aus: function (b) { _aus = !!b; }, anzahl: function () { return _n; }, _meta: 'v5130' };
})();
