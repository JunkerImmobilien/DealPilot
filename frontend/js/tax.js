/* V279-debounced: Single debounced POST fuer tax-snapshots */
(function(){
  var _timer = null;
  var _pendingPayload = null;
  /* v2890 · DIE KENNUNG GILT VOM AUSLOESEN AN, NICHT VOM SENDEN.
     Bis v2889 las der Timer window._currentObjKey erst 500 ms spaeter. Wurde
     dazwischen das Objekt gewechselt, landeten die Jahresergebnisse des
     alten Objekts unter der Kennung des neuen. Jetzt reist die Kennung mit
     der Nutzlast; ein Wechsel schickt das Ausstehende sofort ab, statt es
     zu verwerfen oder umzuhaengen. */
  var _pendingKey = null;
  function _senden(key, payload) {
    if (!key || !payload) return;
    window.Auth.apiCall('/tax-snapshots/' + key, {
      method: 'POST',
      body: { wk_per_year: payload }
    }).then(function(){
      if (window.DealPilotWKAggregator) {
        window.DealPilotWKAggregator._cache = null;  // soft-invalidate
      }
    }).catch(function(err){
      if (err && err.message && err.message.indexOf('429') < 0) {
        console.warn('[V279] snapshot POST failed:', err.message);
      }
    });
  }
  window._scheduleTaxSnapshotPost = function(wkPerYear) {
    if (!window._currentObjKey || !window.Auth || typeof window.Auth.apiCall !== 'function') return;
    if (!wkPerYear || typeof wkPerYear !== 'object') return;
    /* v2931 · In der Soll-Ansicht (Ankauf-Stand) rechnet die App mit dem
       eingefrorenen Datensatz. Gemessen 23.10.2026: auch dort ging der POST
       raus, und die Jahresergebnisse des ANKAUFS standen als Bestand auf dem
       Server - fuer die Verlustverrechnung der anderen Objekte und das
       Cockpit, bis jemand zurueck auf Ist schaltet. Die Ansicht ist nur
       Anzeige; geschrieben wird nur das Ist. */
    try { if (window.DealPilotAnkaufAnsicht && DealPilotAnkaufAnsicht.aktiv()) return; } catch (e) {}
    /* v3700 · P2: im Kontext eines Kunden (Kundenstand, fuer den Kunden weitergefuehrt) geht kein Snapshot an den
       Server. Sein Ergebnis gehoert nie in die Verlustverrechnung des Partners. */
    try { if (window.DpSteuerKontext && DpSteuerKontext.aktiv()) return; } catch (e) {}
    var key = window._currentObjKey;
    if (_timer && _pendingKey && _pendingKey !== key) {
      clearTimeout(_timer); _timer = null;
      _senden(_pendingKey, _pendingPayload);
    }
    _pendingPayload = wkPerYear;
    _pendingKey = key;
    if (_timer) clearTimeout(_timer);
    _timer = setTimeout(function() {
      var payload = _pendingPayload, pkey = _pendingKey;
      _pendingPayload = null; _pendingKey = null;
      _timer = null;
      _senden(pkey, payload);
    }, 500);
  };
})();

'use strict';
/* ═══════════════════════════════════════════════════
   JUNKER IMMOBILIEN – tax.js V12
   Deutsche Einkommensteuer-Berechnung mit Progression
   Basierend auf §32a EStG, Tarif 2026

   Tarif-Zonen 2026 (aus dem Excel "Steuerformular"):
     0     – 11.604 €    : steuerfrei
     11.605 – 17.005 €   : 14% – 24% Eingangsbereich
     17.006 – 66.760 €   : 24% – 42% Progressionsbereich
     66.761 – 277.825 €  : 42%
     ab 277.826 €        : 45% (Reichensteuer)

   Implementiert die offiziellen Formeln für 2026.
═══════════════════════════════════════════════════ */

// ═══════════════════════════════════════════════════════════════
// V269a2-helper-relocated: Helper für Steuer-Startjahr (File-Scope)
// War in V269a1 innerhalb von Tax-IIFE → ReferenceError bei renderYearlyTaxForm
// Jetzt File-Scope → für ALLE Funktionen in tax.js erreichbar
// Cascade: DealPilotAnteilig.getBaseYear() > State.cfRows[0].cal > heute
// ═══════════════════════════════════════════════════════════════
function _v269_getStartYear() {
  try {
    if (typeof window !== 'undefined' && window.DealPilotAnteilig && window.DealPilotAnteilig.getBaseYear) {
      var by = window.DealPilotAnteilig.getBaseYear();
      if (by) return by;
    }
  } catch(_) {}
  try {
    if (typeof State !== 'undefined' && State.cfRows && State.cfRows[0] && State.cfRows[0].cal) {
      return State.cfRows[0].cal;
    }
  } catch(_) {}
  return new Date().getFullYear();
}

var Tax = (function() {
  /* ══════════════════════════════════════════════════════════════════════
     v1364 · DER TARIF STEHT AN EINER STELLE UND KENNT SEIN JAHR
     ══════════════════════════════════════════════════════════════════════
     Marcels Vorgabe: „mir waere wichtig, dass wir immer die aktuellen
     saetze verwenden fuer das entsprechende jahr … das darf ja nicht an 3
     stellen unterschiedlich sein."

     Es WAR an drei Stellen unterschiedlich. Gemessen am 13.09.2026:

       tax.js        Grundfreibetrag 11.604   (Kommentar sagte „Tarif 2026")
       dashboard.js  Grundfreibetrag 11.784   (zusammengefuehrt in v1361)
       rnd-calc.js   Zonengrenzen 12.096 / 17.443 / 68.480

     KEINER DAVON WAR 2026. Der Wert 11.604 ist nicht einmal ein gueltiger
     Jahrgang - er war der urspruenglich GEPLANTE Grundfreibetrag 2024,
     bevor er auf 11.784 angehoben wurde. Er stand hier unter der
     Ueberschrift „Tarif 2026".

     DIE QUELLE IST DAS GESETZ, NICHT EINE SUCHMASCHINE. Abgerufen am
     13.09.2026 von gesetze-im-internet.de/estg/__32a.html, der amtlichen
     Fassung „ab dem Veranlagungszeitraum 2026". Eine Suchmaschine lieferte
     zuvor abweichende Zahlen (954,80 statt 914,51; Zonengrenze 17.005
     statt 17.799) - die Primaerquelle gewinnt.

     GEGENGEPRUEFT UEBER DIE STETIGKEIT. Der Tarif muss an jeder
     Zonengrenze denselben Wert liefern, sonst springt die Steuer:

       bei 17.799 EUR   Zone 2 -> 1.034,87   Zone 3 -> 1.034,87   passt
       bei 69.878 EUR   Zone 3 -> 18.213     Zone 4 -> 18.213     passt
       bei 277.825 EUR  Zone 4 -> 105.550,87 Zone 5 -> 105.550,87 passt

     Das ist die beste Probe, die es ohne amtliches Rechenbeispiel gibt:
     falsche Koeffizienten erzeugen an den Grenzen einen Sprung.

     WARUM NUR EIN JAHRGANG IN DER TABELLE STEHT: fuer 2025 liessen sich
     die Zonen 4 und 5 in der verfuegbaren Zeit nicht aus einer
     Primaerquelle belegen. Eine halb belegte Zahl ist schlechter als
     keine - wer einen Jahrgang braucht, traegt ihn hier ein, und alle
     drei Stellen bekommen ihn. Fehlt das angefragte Jahr, nimmt die
     Funktion den naechstaelteren vorhandenen und SAGT das ueber
     `tarifInfo()`, statt still eine andere Zahl zu rechnen.

     Die App rechnet Prognosen in die Zukunft: ein Objekt, das 2026
     gekauft und fuenfzehn Jahre projiziert wird, nutzt durchgehend den
     Tarif 2026, weil kuenftige Tarife niemand kennt. Historische
     Jahrgaenge braucht nur, wer eine alte Veranlagung nachrechnet.
     ══════════════════════════════════════════════════════════════════════ */
  var TARIFE = {
    /* v5780 · JAHRGAENGE 2020 BIS 2024 NACHGETRAGEN (Marcel 03.12.2026: „Wird die
       Steuerprogression fuer die juengeren Jahre richtig gezogen, auch fuer Haeuser,
       die schon laenger im Bestand sind?"). Gemessen: es war NICHT so. Die Tabelle
       kannte nur 2025 und 2026, und tarifFuer() nahm fuer jedes Jahr VOR 2025 den
       aeltesten vorhandenen Jahrgang, also 2025 - einen NEUEREN Tarif, entgegen
       dem eigenen Kommentar („den naechstaelteren"). Ein Objekt im Bestand seit
       2020 rechnete die Jahre 2020 bis 2024 mit Grundfreibetrag 12.096 statt
       9.408 bis 11.784 EUR, die Steuerwirkung dieser Jahre war zu niedrig.
       Quelle aller fuenf Jahrgaenge: BMF, Datensammlung zur Steuerpolitik,
       Ausgabe 2026, Tabellen „Einkommensteuertarif 2020" bis „... 2024"
       (gelesen 03.12.2026); gegengelesen: 2024 am Wortlaut BGBl. 2024 I Nr. 386
       (Gesetz zur steuerlichen Freistellung des Existenzminimums 2024, Art. 1,
       rueckwirkend ab VZ 2024), 2022/2023 an § 32a a.F./n.F. (Inflations-
       ausgleichsgesetz, BGBl. 2022 I S. 2230). Soli-Freigrenzen § 3 Abs. 3
       SolZG: 2020 972 EUR (alte Fassung, Milderungszone 20 %), 2021/2022
       16.956, 2023 17.543, 2024 18.130 EUR. Probe: Stetigkeit an allen
       Zonengrenzen (tools/jahreswerte-pruefen.mjs). */
    2020: {
      quelle: '§ 32a Abs. 1 EStG, VZ 2020 · BMF Datensammlung zur Steuerpolitik 2026, Einkommensteuertarif 2020, gelesen 03.12.2026',
      grundfreibetrag: 9408,
      z2bis: 14532, z2a: 972.87, z2b: 1400,
      z3basis: 14532, z3bis: 57051, z3a: 212.02, z3b: 2397, z3c: 972.79,
      z4bis: 270500, z4satz: 0.42, z4c: 8963.74,
      z5satz: 0.45, z5c: 17078.74,
      /* SolZG in der Fassung vor dem Gesetz zur Rueckfuehrung des Soli: Freigrenze
         972 EUR, Milderungszone hoechstens 20 % des Unterschiedsbetrags (§ 4 Satz 2 a.F.) */
      soliFreigrenze: 972, soliMilderung: 0.20
    },
    2021: {
      quelle: '§ 32a Abs. 1 EStG, VZ 2021 (2. FamEntlastG, BGBl. 2020 I S. 2616) · BMF Datensammlung zur Steuerpolitik 2026, gelesen 03.12.2026',
      grundfreibetrag: 9744,
      z2bis: 14753, z2a: 995.21, z2b: 1400,
      z3basis: 14753, z3bis: 57918, z3a: 208.85, z3b: 2397, z3c: 950.96,
      z4bis: 274612, z4satz: 0.42, z4c: 9136.63,
      z5satz: 0.45, z5c: 17374.99,
      soliFreigrenze: 16956
    },
    2022: {
      quelle: '§ 32a Abs. 1 EStG, VZ 2022 (Steuerentlastungsgesetz 2022) · BMF Datensammlung zur Steuerpolitik 2026, gelesen 03.12.2026',
      grundfreibetrag: 10347,
      z2bis: 14926, z2a: 1088.67, z2b: 1400,
      z3basis: 14926, z3bis: 58596, z3a: 206.43, z3b: 2397, z3c: 869.32,
      z4bis: 277825, z4satz: 0.42, z4c: 9336.45,
      z5satz: 0.45, z5c: 17671.20,
      soliFreigrenze: 16956
    },
    2023: {
      quelle: '§ 32a Abs. 1 EStG, VZ 2023 (Inflationsausgleichsgesetz, BGBl. 2022 I S. 2230, Art. 2) · BMF Datensammlung zur Steuerpolitik 2026, gelesen 03.12.2026',
      grundfreibetrag: 10908,
      z2bis: 15999, z2a: 979.18, z2b: 1400,
      z3basis: 15999, z3bis: 62809, z3a: 192.59, z3b: 2397, z3c: 966.53,
      z4bis: 277825, z4satz: 0.42, z4c: 9972.98,
      z5satz: 0.45, z5c: 18307.73,
      soliFreigrenze: 17543
    },
    2024: {
      quelle: '§ 32a Abs. 1 EStG, VZ 2024, BGBl. 2024 I Nr. 386 vom 05.12.2024, Art. 1 (rueckwirkend), gelesen 03.12.2026',
      grundfreibetrag: 11784,
      z2bis: 17005, z2a: 954.80, z2b: 1400,
      z3basis: 17005, z3bis: 66760, z3a: 181.19, z3b: 2397, z3c: 991.21,
      z4bis: 277825, z4satz: 0.42, z4c: 10636.31,
      z5satz: 0.45, z5c: 18971.06,
      soliFreigrenze: 18130
    },
    /* v3021 · Tarif 2025 nachgetragen - jetzt aus der Primaerquelle belegt
       (oben stand: Zonen 4 und 5 fuer 2025 nicht belegbar). Wortlaut
       BGBl. 2024 I Nr. 449 vom 30.12.2024 (Steuerfortentwicklungsgesetz),
       Artikel 1 Nr. 2 (§ 32a Abs. 1 „ab dem Veranlagungszeitraum 2025"),
       Seite 2; Soli-Freigrenze Artikel 3 Nr. 1 a) bb) (§ 3 Abs. 3 Satz 1
       Nr. 2 SolZG: 19.950 EUR, Zusammenveranlagung 39.900 EUR). Gelesen am
       28.10.2026 aus recht.bund.de/bgbl/1/2024/449/regelungstext.pdf.
       Probe an den Zonengrenzen: stetig wie 2026 (tools/jahreswerte-pruefen.mjs). */
    2025: {
      quelle: '§ 32a Abs. 1 EStG, Fassung ab VZ 2025, BGBl. 2024 I Nr. 449, Art. 1 Nr. 2, gelesen 28.10.2026',
      grundfreibetrag: 12096,
      z2bis: 17443, z2a: 932.30, z2b: 1400,
      z3basis: 17443, z3bis: 68480, z3a: 176.64, z3b: 2397, z3c: 1015.13,
      z4bis: 277825, z4satz: 0.42, z4c: 10911.92,
      z5satz: 0.45, z5c: 19246.67,
      soliFreigrenze: 19950
    },
    2026: {
      quelle: '\u00a7 32a Abs. 1 EStG, Fassung ab VZ 2026 \u2014 gesetze-im-internet.de, abgerufen 13.09.2026',
      grundfreibetrag: 12348,
      /* Zone 2: (a*y + b) * y   mit y = (x - grundfreibetrag) / 10000 */
      z2bis: 17799, z2a: 914.51, z2b: 1400,
      /* Zone 3: (a*z + b) * z + c   mit z = (x - z3basis) / 10000 */
      z3basis: 17799, z3bis: 69878, z3a: 173.10, z3b: 2397, z3c: 1034.87,
      /* Zone 4: 0,42 * x - c */
      z4bis: 277825, z4satz: 0.42, z4c: 11135.63,
      /* Zone 5: 0,45 * x - c */
      z5satz: 0.45, z5c: 19470.38,
      /* v2891: Freigrenze des Solidaritaetszuschlags (§ 3 Abs. 3 SolZG,
         gesetze-im-internet.de, abgerufen 23.10.2026): 20.350 EUR
         Einkommensteuer, bei Zusammenveranlagung (§ 32a Abs. 5) 40.700 EUR.
         Steht am Tarif, weil sie mit ihm jaehrlich wandert. */
      soliFreigrenze: 20350
    }
  };

  var TARIF_JAHRE = Object.keys(TARIFE).map(Number).sort(function (a, b) { return a - b; });

  /* Welcher Jahrgang gilt fuer dieses Jahr? Gibt es ihn nicht, wird der
     naechstaeltere genommen - und das ist ueber tarifInfo() ablesbar. */
  function tarifFuer(jahr) {
    var j = parseInt(jahr, 10);
    if (!isFinite(j)) j = new Date().getFullYear();
    if (TARIFE[j]) return { jahr: j, tarif: TARIFE[j], exakt: true };
    var gewaehlt = TARIF_JAHRE[0];
    for (var i = 0; i < TARIF_JAHRE.length; i++) {
      if (TARIF_JAHRE[i] <= j) gewaehlt = TARIF_JAHRE[i];
    }
    return { jahr: gewaehlt, tarif: TARIFE[gewaehlt], exakt: false, angefragt: j };
  }

  /* Fuer Anzeige und Pruefung: welcher Tarif wurde benutzt, und woher
     stammt er? Ohne das ist von aussen nicht erkennbar, ob gerade der
     passende Jahrgang gerechnet wird oder ein Ersatz. */
  function tarifInfo(jahr) {
    var t = tarifFuer(jahr);
    return {
      jahr: t.jahr,
      exakt: t.exakt,
      angefragt: t.angefragt || t.jahr,
      grundfreibetrag: t.tarif.grundfreibetrag,
      /* v1405: die Zonengrenzen gehoeren dorthin, wo der Tarif steht. Die
         Progressionskurve im Cockpit braucht sie, um an den richtigen
         Stellen zu knicken — sie soll sie nicht selbst kennen muessen. */
      zonen: { z2bis: t.tarif.z2bis, z3bis: t.tarif.z3bis, z4bis: t.tarif.z4bis },
      quelle: t.tarif.quelle,
      verfuegbareJahre: TARIF_JAHRE.slice()
    };
  }

  /* § 32a Abs. 1 EStG. `x` ist das auf volle Euro ABGERUNDETE zu
     versteuernde Einkommen - das schreibt Satz 5 ausdruecklich vor, und
     genau daran ist die zweite Fassung in dashboard.js gescheitert, die
     mit Math.round arbeitete (v1361). */
  function calcEStG(zvE, jahr) {
    var T = tarifFuer(jahr).tarif;
    var x = Math.floor(Number(zvE) || 0);
    if (x <= T.grundfreibetrag) return 0;
    if (x <= T.z2bis) {
      var y = (x - T.grundfreibetrag) / 10000;
      return Math.floor((T.z2a * y + T.z2b) * y);
    }
    if (x <= T.z3bis) {
      var z = (x - T.z3basis) / 10000;
      return Math.floor((T.z3a * z + T.z3b) * z + T.z3c);
    }
    if (x <= T.z4bis) return Math.floor(T.z4satz * x - T.z4c);
    return Math.floor(T.z5satz * x - T.z5c);
  }


  /**
   * Calculates marginal tax rate (Grenzsteuersatz) at a given zvE.
   * Useful to know what the next euro of income will be taxed at.
   */
  /* v1364: das Jahr wird durchgereicht, damit der Grenzsteuersatz aus
     demselben Tarif stammt wie die Steuer selbst. (Der Abstand von 1.000
     EUR, der hier stand, ist seit v2890 durch die Ableitung ersetzt.) */
  /* v2890 · DIE ABLEITUNG DER ZONENFORMEL STATT EINES 1.000-EURO-SCHRITTS.
     Der Schritt mittelte ueber die naechsten 1.000 EUR und lag in Zone 2
     bis 0,9 Prozentpunkte daneben (12.348 EUR: 14,90 % statt 14,00 %;
     17.799 EUR: 24,20 % statt 23,97 %), an jeder Zonengrenze mischte er
     zwei Zonen. Die Formeln aus § 32a Abs. 1 lassen sich exakt ableiten:
       Zone 2  (2·a·y + b) / 10.000,  y = (x − Grundfreibetrag) / 10.000
       Zone 3  (2·a·z + b) / 10.000,  z = (x − Zonenbasis) / 10.000
       Zone 4/5  der lineare Satz (0,42 / 0,45). */
  function calcGrenzsteuersatz(zvE, jahr) {
    var T = tarifFuer(jahr).tarif;
    var x = Math.floor(Number(zvE) || 0);
    if (x <= T.grundfreibetrag) return 0;
    if (x <= T.z2bis) {
      var y = (x - T.grundfreibetrag) / 10000;
      return (2 * T.z2a * y + T.z2b) / 10000;
    }
    if (x <= T.z3bis) {
      var z = (x - T.z3basis) / 10000;
      return (2 * T.z3a * z + T.z3b) / 10000;
    }
    if (x <= T.z4bis) return T.z4satz;
    return T.z5satz;
  }


  /**
   * Average tax rate (Durchschnittssteuersatz)
   */
  function calcDurchschnittssteuersatz(zvE, jahr) {
    if (zvE <= 0) return 0;
    return calcEStG(zvE, jahr) / zvE;

  }

  /**
   * Calculate tax difference for additional income (or loss) from real estate.
   *
   * @param {number} baseIncome - regular zvE from job (without immo)
   * @param {number} immoResult - positive = income, negative = loss (V+V Überschuss/Verlust)
   * @returns {object} { taxBefore, taxAfter, taxDelta, refund }
   *   taxDelta = positive means more tax due
   *   refund = positive means money back from Finanzamt
   */
  /* ═══ v2891 · DIE STEUERLAST, NICHT NUR DIE EINKOMMENSTEUER ═════════════
     Marcel 23.10.2026: Splitting, Soli und Kirchensteuer gehoeren in die
     Steuerwirkung. Das zvE enthaelt keins davon - es ist die Groesse VOR
     dem Tarif. Splitting ist eine Tarifregel auf das zvE (§ 32a Abs. 5),
     Soli und Kirchensteuer stehen auf der Einkommensteuer.

     Gemessen vor v2891 (Pruefbericht 23.10.): ein Ehepaar mit 80.000 EUR
     gemeinsamem zvE und 10.000 EUR Verlust bekam 4.200 EUR Entlastung
     statt 3.078 (+36 %); bei 90.000 EUR (Einzel) und 9 % Kirchensteuer
     fehlten 878 EUR.

     `opt` = { splitting: bool, kist: 0 | 0.08 | 0.09 }. Fehlt es, gilt die
     Angabe unter den Steuerangaben (`optionen()`); ein Aufrufer, der einen
     fremden Fall rechnet (Pruefskript), gibt es ausdruecklich mit. */
  /* v2892: JE STEUERZEITRAUM. Fuehrt der Zeitraum des Jahres eine eigene
     Veranlagung oder Kirchensteuer (Spalten `splitting`, `kirchensteuer`,
     Migration 089), gilt sie vor dem Profil; null heisst "wie im Profil".
     Welcher Zeitraum gilt, entscheidet derselbe Weg wie beim zvE
     (`_getZveForDateWithFallback`: exakter Zeitraum, sonst der letzte
     fruehere) - sonst koennte ein Jahr das zvE des einen und die
     Veranlagung eines anderen Zeitraums bekommen. */
  function optionen(opt, jahr) {
    if (opt && typeof opt === 'object') {
      return { splitting: !!opt.splitting, kist: _kistSatz(opt.kist) };
    }
    var p = {};
    try {
      /* v3700 · P2: im Kontext eines Kunden SEINE Veranlagung und Kirchensteuer (aus seinem Steuerprofil) */
      if (typeof window !== 'undefined' && window.DpSteuerKontext && DpSteuerKontext.aktiv()) p = DpSteuerKontext.angaben();
      else if (typeof window !== 'undefined' && window.DealPilotInvestmentProfile
          && typeof DealPilotInvestmentProfile.load === 'function') {
        p = DealPilotInvestmentProfile.load() || {};
      }
    } catch (e) { p = {}; }
    var o = { splitting: p.splitting === true || p.splitting === 'true',
              kist: _kistSatz(p.kirchensteuer), quelle: 'profil' };
    var per = _zeitraumFuer(jahr);
    if (per) {
      if (per.splitting === true || per.splitting === false) { o.splitting = per.splitting; o.quelle = 'zeitraum'; }
      if (per.kirchensteuer === 0 || per.kirchensteuer === 8 || per.kirchensteuer === 9) { o.kist = _kistSatz(per.kirchensteuer); o.quelle = 'zeitraum'; }
    }
    return o;
  }
  function _zeitraumFuer(jahr) {
    var j = parseInt(jahr, 10);
    if (!(j > 1900) || typeof _getZveForDateWithFallback !== 'function') return null;
    try { var r = _getZveForDateWithFallback(String(j)); return r && r.period ? r.period : null; }
    catch (e) { return null; }
  }
  /* 8 und 9 (Prozent) wie 0,08 und 0,09 - alles andere ist „keine". */
  function _kistSatz(k) {
    var n = parseFloat(String(k == null ? '' : k).replace(',', '.'));
    if (!isFinite(n) || n <= 0) return 0;
    if (n >= 1) n = n / 100;
    return (Math.abs(n - 0.08) < 1e-6 || Math.abs(n - 0.09) < 1e-6) ? n : 0;
  }

  /* Tarifliche Einkommensteuer: Grundtabelle oder Splitting (§ 32a Abs. 5:
     das Zweifache der Steuer auf die Haelfte des gemeinsamen zvE). */
  function estTarif(zvE, jahr, splitting) {
    var x = Math.max(0, Number(zvE) || 0);
    return splitting ? 2 * calcEStG(x / 2, jahr) : calcEStG(x, jahr);
  }

  /* § 4 SolZG: 5,5 % der Einkommensteuer, hoechstens 11,9 % des Betrags
     ueber der Freigrenze (Milderungszone); Bruchteile eines Cents entfallen. */
  function soli(est, jahr, splitting) {
    var fg = (tarifFuer(jahr).tarif.soliFreigrenze || 20350) * (splitting ? 2 : 1);
    if (!(est > fg)) return 0;
    var mz = tarifFuer(jahr).tarif.soliMilderung || 0.119;   /* v5780: 2020 noch 20 % (SolZG a.F.) */
    return Math.floor(Math.min(0.055 * est, mz * (est - fg)) * 100) / 100;
  }

  /* Die ganze Last auf ein zvE: ESt + Soli + Kirchensteuer.
     KIRCHENSTEUER ALS SONDERAUSGABE (§ 10 Abs. 1 Nr. 4 EStG): die gezahlte
     Kirchensteuer mindert das zvE. Gerechnet wird der Gleichgewichtsfall -
     die im Jahr gezahlte Kirchensteuer ist die des Jahres (K = k · ESt(zvE − K)),
     iterativ geloest; nach drei Schritten aendert sich nichts mehr (der
     Faktor k · Grenzsatz liegt unter 0,05). Exakt statt Faustformel, weil
     dieselbe Funktion auch die Differenz zweier Lasten liefert und eine
     Naeherung dort keine Kuerzung mehr waere. Kinderfreibetraege kennt
     DealPilot nicht; Soli und Kirchensteuer stehen deshalb auf der
     tariflichen Einkommensteuer. */
  function steuerLast(zvE, jahr, opt) {
    var o = optionen(opt, jahr);
    var x = Math.max(0, Math.floor(Number(zvE) || 0));
    var K = 0, E;
    if (o.kist > 0) {
      for (var i = 0; i < 6; i++) {
        E = estTarif(Math.max(0, x - K), jahr, o.splitting);
        var Kn = o.kist * E;
        if (Math.abs(Kn - K) < 0.01) { K = Kn; break; }
        K = Kn;
      }
    }
    E = estTarif(Math.max(0, x - Math.floor(K)), jahr, o.splitting);
    K = o.kist > 0 ? Math.floor(o.kist * E * 100) / 100 : 0;
    var S = soli(E, jahr, o.splitting);
    return { est: E, soli: S, kist: K, gesamt: E + S + K,
             splitting: o.splitting, kistSatz: o.kist };
  }

  /* Grenzsatz der GANZEN Last, abgeleitet statt geschaetzt:
       ESt-Grenzsatz g (beim Splitting der der halben Basis),
       Soli s' = 0 unter der Freigrenze, 11,9 % in der Milderungszone, sonst 5,5 %,
       Kirchensteuer mit Sonderausgabenabzug:  g · (1 + s' + k) / (1 + k · g). */
  function grenzsatzGesamt(zvE, jahr, opt) {
    var o = optionen(opt, jahr);
    var L = steuerLast(zvE, jahr, o);
    var basis = Math.max(0, Math.floor(Number(zvE) || 0) - Math.floor(L.kist));
    var g = o.splitting ? calcGrenzsteuersatz(basis / 2, jahr) : calcGrenzsteuersatz(basis, jahr);
    var fg = (tarifFuer(jahr).tarif.soliFreigrenze || 20350) * (o.splitting ? 2 : 1);
    var s = 0;
    var mz = tarifFuer(jahr).tarif.soliMilderung || 0.119;
    if (L.est > fg) s = (mz * (L.est - fg) < 0.055 * L.est) ? mz : 0.055;
    return g * (1 + s + o.kist) / (1 + o.kist * g);
  }

  function calcImmoTaxImpact(baseIncome, immoResult, jahr, opt) {
    var o = optionen(opt, jahr);
    var newZvE = baseIncome + immoResult;
    if (newZvE < 0) newZvE = 0;
    var vor = steuerLast(baseIncome, jahr, o);
    var nach = steuerLast(newZvE, jahr, o);
    var taxBefore = vor.gesamt;
    var taxAfter = nach.gesamt;
    var taxDelta = taxAfter - taxBefore;
    return {
      taxBefore: taxBefore,      /* v2891: ESt + Soli + Kirchensteuer */
      taxAfter: taxAfter,
      taxDelta: taxDelta,        // < 0 = Erstattung, > 0 = Nachzahlung
      refund: -taxDelta,         // > 0 = Erstattung
      vor: vor, nach: nach,      /* v2891: die Aufteilung je Steuerart */
      splitting: o.splitting, kistSatz: o.kist,
      /* v2891: Verlust, der das Einkommen uebersteigt - wirkt erst ueber
         den Verlustvortrag (§ 10d), hier nicht eingerechnet */
      verlustUeberhang: (baseIncome + immoResult < 0) ? -(baseIncome + immoResult) : 0,
      grenzsteuersatzBefore: grenzsatzGesamt(baseIncome, jahr, o),
      grenzsteuersatzAfter: grenzsatzGesamt(newZvE, jahr, o),
      avgBefore: baseIncome > 0 ? taxBefore / baseIncome : 0,
      avgAfter: newZvE > 0 ? taxAfter / newZvE : 0
    };
  }

  /* v2890: calcImmoResult und calculateForObject entfernt. Beide hatten
     keinen Aufrufer (gesucht in frontend, backend, marktbericht, tools) und
     fuehrten eine eigene, falsche 15-%-Grenze (Kaufpreis brutto statt
     Gebaeude-AHK netto) - eine zweite Wahrheit, die niemand prueft. */

  return {
    calcEStG: calcEStG,
    tarifInfo: tarifInfo,   /* v1364: welcher Jahrgang gilt gerade? */
    calcGrenzsteuersatz: calcGrenzsteuersatz,
    calcDurchschnittssteuersatz: calcDurchschnittssteuersatz,
    calcImmoTaxImpact: calcImmoTaxImpact,
    /* v2891 */
    optionen: optionen,
    estTarif: estTarif,
    soli: soli,
    steuerLast: steuerLast,
    grenzsatzGesamt: grenzsatzGesamt
  };
})();

// ═══════════════════════════════════════════════════
// UI: Steuer-Modul anzeigen (im Tab 3 "Miete & Steuern")
// ═══════════════════════════════════════════════════
// V275.2-helper-fix: Robuster Helper ohne STATE-Zugriff
// Nutzt nur oeffentliche getForDateSync() API + cached fuer Performance
var _zveCache = { periods: null, ts: 0 };

function _collectAllPeriodsViaScan() {
  // Sammelt alle Periods via getForDateSync() Probe-Calls fuer jedes Jahr 2000-2050
  // Das funktioniert OHNE Internal-STATE Zugriff.
  if (!window.DealPilotTaxPeriods || typeof DealPilotTaxPeriods.getForDateSync !== 'function') return [];
  var found = {};  // dedupe by valid_from
  for (var y = 2000; y <= 2050; y++) {
    var d = y + '-06-15';
    try {
      var p = DealPilotTaxPeriods.getForDateSync(d);
      if (p && p.valid_from && typeof p.zve === 'number') {
        found[p.valid_from] = p;
      }
    } catch(_) {}
  }
  return Object.keys(found).map(function(k){ return found[k]; });
}

function _getZveForDateWithFallback(yearStr) {
  if (!window.DealPilotTaxPeriods) return null;
  var refDate = yearStr + '-06-15';
  try {
    // Versuch 1: exakter Match via produktive API
    if (typeof DealPilotTaxPeriods.getForDateSync === 'function') {
      var p = DealPilotTaxPeriods.getForDateSync(refDate);
      if (p && typeof p.zve === 'number' && p.zve > 0) {
        return { zve: p.zve, source: 'Steuerzeitraum ' + yearStr, exact: true, period: p };
      }
    }
    // Versuch 2: alle Periods sammeln (mit Cache, 5 Sekunden TTL)
    var now = Date.now();
    var _skKey = (window.DpSteuerKontext && DpSteuerKontext.schluessel) ? DpSteuerKontext.schluessel() : 'eigen';   /* v3700 · Zwischenspeicher je Kontext */
    if (!_zveCache.periods || (now - _zveCache.ts) > 5000 || _zveCache.k !== _skKey) {
      _zveCache.periods = _collectAllPeriodsViaScan();
      _zveCache.ts = now; _zveCache.k = _skKey;
    }
    var allPeriods = _zveCache.periods || [];
    var match = null;
    allPeriods.forEach(function(per) {
      if (!per || !per.valid_from || typeof per.zve !== 'number') return;
      if (per.valid_from <= refDate) {
        if (!match || per.valid_from > match.valid_from) match = per;
      }
    });
    if (match && typeof match.zve === 'number' && match.zve > 0) {
      return {
        zve: match.zve,
        source: 'letzter bekannter Wert (gültig ab ' + match.valid_from + ')',
        exact: false,
        period: match
      };
    }
  } catch(_) {}
  return null;
}


// V276-other-objects: Verluste/Ueberschuesse aus anderen Bestandsobjekten
function _getBestandLossesForYear(displayYear) {
  // Synchron, nutzt nur Cache. Returns {sum, list, loaded}
  // loaded=false bedeutet: Cache noch nicht da, sollte Re-Render triggern
  var result = { sum: 0, list: [], loaded: false };
  if (!window.DealPilotWKAggregator || !displayYear) return result;
  try {
    var all = DealPilotWKAggregator.getAllObjectsWithWK();
    if (!Array.isArray(all)) return result;
    result.loaded = true;
    // currentObjectId ermitteln (verschiedene Wege)
    var currentId = null;
    try {
      if (window._currentObjId) currentId = _currentObjId;
      else if (window.State && State.currentObjectId) currentId = State.currentObjectId;
      else if (window._currentObjKey) currentId = _currentObjKey;
    } catch(_) {}
    // V280-correct-filter: mein eigenes Kaufdatum holen (kaufdat-Feld oder WUe)
    var currentObjKaufdat = null;
    try {
      var kdEl = document.getElementById('kaufdat');
      var wuEl = document.getElementById('wirtschaftlicher_uebergang');
      var raw = (kdEl && kdEl.value) || (wuEl && wuEl.value) || '';
      if (raw && raw.length >= 10) currentObjKaufdat = raw.substring(0, 10);
    } catch(_) {}
    /* v1400/v1404: die Steuersphaere DIESES Objekts — Bezugspunkt der
       Trennung unten. `privat` und `gbr` teilen sich die Sphaere 'est',
       jede Kapitalgesellschaft hat ihre eigene. Faellt mandanten.js aus,
       gilt der Halter selbst als Sphaere: dann wird eher zu fein getrennt
       als vermischt. */
    function _sphVon(h) {
      try {
        if (window.DealPilotMandanten && DealPilotMandanten.sphaere) {
          return DealPilotMandanten.sphaere(h || 'privat');
        }
      } catch (_e) {}
      return String(h || 'privat');
    }
    /* Anteil am Ergebnis (1 = 100 %). Nur die GbR fuehrt eine Quote. */
    function _antVon(h) {
      try {
        if (window.DealPilotMandanten && DealPilotMandanten.anteil) {
          var a = DealPilotMandanten.anteil(h || 'privat');
          return (typeof a === 'number' && isFinite(a) && a > 0) ? a : 1;
        }
      } catch (_e) {}
      return 1;
    }
    var _curHalterId = 'privat';
    try {
      var _hEl = document.getElementById('halter');
      _curHalterId = String((_hEl && _hEl.value) || 'privat');
    } catch (_) { _curHalterId = 'privat'; }
    var _curSphaere = _sphVon(_curHalterId);
    /* v2891: Rang dieses Objekts in der Anlage-Reihenfolge, -1 = nicht gelistet */
    var _curRang = -1;
    all.forEach(function (o) {
      if (o && currentId && o.id === currentId && typeof o.rang === 'number') _curRang = o.rang;
    });
    // Year-Key als String
    var yearKey = String(displayYear);
    all.forEach(function(obj) {
      if (!obj || !obj.id) return;
      if (currentId && obj.id === currentId) return;  // sich selbst ueberspringen
      /* ═══ v1404 · GLEICHE SPHAERE STATT GLEICHER HALTER ══════════════════
         Bis v1403 stand hier `_objHalter !== _curHalterId` — also: nur
         Objekte DESSELBEN Halters. Das trennte GmbH und UG richtig ab, aber
         es trennte auch die GbR vom Privatvermoegen, und das ist falsch: eine
         GbR zahlt keine Einkommensteuer, ihr Ergebnis fliesst beim
         Gesellschafter in DASSELBE zvE.

         Gemessen an drei privaten und zwei GbR-Objekten: 9,6 Prozent zu viel
         ausgewiesene Entlastung, weil beide Toepfe die Progression von vorn
         durchliefen.

         `sphaere()` liegt in mandanten.js, wo auch die Rechtsformen stehen —
         eine zweite Fassung hier liefe frueher oder spaeter auseinander. */
      var _objSph = _sphVon(obj.halter);
      if (_objSph !== _curSphaere) return;
      // V280-correct-filter: Anderes Objekt nur wenn dessen Kaufdatum
      //   1) VOR meinem eigenen Kaufdatum liegt UND
      //   2) Bis zum Card-Year (displayYear) bereits existierte
      var refDate = obj.purchase_date || obj.kaufdat || obj.wirtschaftlicher_uebergang;
      if (!refDate) return;
      var refDateStr = String(refDate).substring(0, 10);
      // Bedingung 1: anderes Kaufdatum < mein Kaufdatum
      /* v2891 · GLEICHES KAUFDATUM: es entscheidet die Reihenfolge der
         Anlage (`rang`), dieselbe Ordnung wie die Steuerkette im Cockpit.
         Bis v2890 schlossen sich zwei Objekte desselben Tages gegenseitig
         aus - jedes rechnete auf der vollen Basis, die Summe der Boxen lag
         ueber der Kette. Steht dieses Objekt (noch) nicht in der Liste, gilt
         es als das juengste. */
      if (currentObjKaufdat && refDateStr > currentObjKaufdat) return;
      if (currentObjKaufdat && refDateStr === currentObjKaufdat
          && _curRang >= 0 && !(typeof obj.rang === 'number' && obj.rang < _curRang)) return;
      // Bedingung 2: anderes Kaufjahr <= displayYear
      var refYear = parseInt(refDateStr.substring(0, 4), 10);
      if (!refYear || refYear > displayYear) return;
      // Wert holen
      /* v1404: nur DEIN Anteil geht in deine Steuerrechnung ein. Bei einer
         GbR mit 50 Prozent zaehlt ein Verlust von 20.000 bei dir mit 10.000.
         Privat und Kapitalgesellschaft liefern immer 1. */
      var _ant = _antVon(obj.halter);
      var val = obj.wk_per_year && obj.wk_per_year[yearKey];
      if (typeof val === 'number' && _ant !== 1) val = val * _ant;
      if (typeof val !== 'number' || val === 0) {
        // Falls nichts da: trotzdem Objekt mit 0 anzeigen
        result.list.push({
          id: obj.id,
          name: obj.address || obj.kuerzel || obj.name || 'Objekt ' + obj.id.substring(0, 8),
          address: obj.address || '',
          kaufdat: refDateStr,
          objName: obj.name || obj.kuerzel || '',
          value: 0
        });
        return;
      }
      result.list.push({
        id: obj.id,
        name: obj.address || obj.kuerzel || obj.name || 'Objekt ' + obj.id.substring(0, 8),
        address: obj.address || '',
        kaufdat: refDateStr,
        objName: obj.name || obj.kuerzel || '',
        value: val
      });
      result.sum += val;
    });
  } catch(e) {
    console.warn('[V276-other-objects]', e.message);
  }
  return result;
}

// Trigger async WK-Aggregator-Load + Re-Render wenn fertig
function _ensureBestandDataAndRerender() {
  if (!window.DealPilotWKAggregator) return;
  var cache = DealPilotWKAggregator.getAllObjectsWithWK();
  if (Array.isArray(cache) && cache.length > 0) return;  // schon da
  DealPilotWKAggregator.loadAll(false).then(function() {
    // Nach Load: Re-Render Tax-Modul
    setTimeout(function() {
      if (typeof renderTaxModule === 'function') {
        try { renderTaxModule(); } catch(_) {}
      }
    }, 100);
  }).catch(function(){});
}

function renderTaxModule(yearOverride) { /* V270-displayYear */ /* V283-tax-applied */ /* V284-tax-applied */ /* V285-tax-applied */ /* V286-tax-applied */
  if (!State.kpis) return;
  if (typeof _computeYearTotal !== 'function') return;
  _dpSteuerReiterTexte();   /* v3691 */

  var box = document.getElementById('tax-result-box');
  if (!box) return;
  try { if (window.DpSteuerAngaben) DpSteuerAngaben.zeigen(); } catch (_eSA) {}   /* v2891 */

  // V270: Persistiere ausgewähltes Jahr (Klick auf Steuerverlauf-Card)
  if (typeof yearOverride === 'number' && yearOverride > 1900) {
    State._taxDisplayYear = yearOverride;
  }

  // V29: Empty-Guard — wenn weder Kaufpreis noch Kaltmiete da sind,
  // zeige einen klaren Empty-State statt verwirrender "Restwerte"
  // (vorher kamen z.B. 1.728 € Werbungskosten allein aus umlagefähigen NK,
  // was wie ein Phantom-Wert wirkt, obwohl der User nichts ausgefüllt hat).
  var hasKp = State.kpis.kp && State.kpis.kp > 0;
  var hasMiete = (State.kpis.nkm_m || 0) > 0 || (State.kpis.bmy_m || 0) > 0;
  if (!hasKp && !hasMiete) {
    box.innerHTML =
      '<div class="tax-empty-state">' +
        '<div class="tax-empty-icon">📋</div>' +
        '<div class="tax-empty-title">Noch keine Daten erfasst</div>' +
        '<div class="tax-empty-text">' +
          'Sobald du Kaufpreis und Kaltmiete eingibst, berechnen wir hier ' +
          'Werbungskosten, Überschuss und Steuer-Effekt automatisch.' +
        '</div>' +
      '</div>';
    return;
  }

  // V270: Year-Resolver — Cascade State._taxDisplayYear > heute > cfRows[0]
  var displayYear, yearIdx;
  var prefYear = State._taxDisplayYear || new Date().getFullYear();
  if (State.cfRows && State.cfRows.length) {
    yearIdx = -1;
    for (var _ti = 0; _ti < State.cfRows.length; _ti++) {
      if (State.cfRows[_ti].cal === prefYear) { yearIdx = _ti; break; }
    }
    if (yearIdx === -1) yearIdx = 0;
    displayYear = State.cfRows[yearIdx].cal;
  } else {
    yearIdx = 0;
    displayYear = prefYear;
  }
  var startYear = displayYear;
  var totals = _computeYearTotal(displayYear, yearIdx);

  /* v2890: zvE, Saldo und Steuerwirkung kommen aus _computeYearTotal, das
     seit v2890 ueber _dpSteuerBasis rechnet - die Box rechnet nicht mehr
     selbst, sonst gaebe es wieder zwei Zahlen fuer dasselbe Jahr. */
  var _bestandInfo = _getBestandLossesForYear(displayYear);
  if (!_bestandInfo.loaded) {
    _ensureBestandDataAndRerender();
  }
  var _zveSource = totals.zveQuelle || 'aktueller zvE-Wert';
  var _baseIncomeOrig = totals.zveOhneBestand;
  var baseIncome = totals.zve;

  // Tooltip am zvE-ohne-Wert (falls Element vorhanden)
  try {
    var _zveOhneTip = box.querySelector('[data-zve-ohne-tip]') || box.querySelector('.tax-zve-ohne');
    if (_zveOhneTip) _zveOhneTip.title = 'zvE-Quelle: ' + _zveSource;
  } catch(_) {}
  var impact = totals.impact;
  /* mand v805: Halter-Regime fuer den Steuer-Tab */
  var _mandCorp = false, _mandRate = null, _mandName = '';
  try {
    var _hsel = document.getElementById('halter');
    var _hid = _hsel ? _hsel.value : 'privat';
    if (window.DealPilotMandanten && DealPilotMandanten.get) {
      var _mObj = DealPilotMandanten.get(_hid);
      _mandCorp = !!(_mObj && DealPilotMandanten.isCorp && DealPilotMandanten.isCorp(_mObj.rechtsform));
      _mandName = _mObj ? _mObj.name : '';
      if (_mandCorp && DealPilotMandanten.effRate) _mandRate = DealPilotMandanten.effRate(_hid);
    }
  } catch (_eM) {}
  /* v814-A: persoenliche ESt-Sektion bei GmbH/UG ausblenden (Koerperschaft hat keine persoenliche ESt) */
  try {
    var _persCard = document.getElementById('tax-personal-card');
    if (_persCard) _persCard.style.display = _mandCorp ? 'none' : '';
  } catch (_e814) {}
  /* v3270 · Gesellschaftsobjekt unter Detailgrad Experte: Karte oben „Dieses Objekt gehört der …"
     (mandanten.js steuerHinweis). Die Rechnung oben und unten bleibt die der Gesellschaft. */
  try { if (window.DealPilotMandanten && DealPilotMandanten.steuerHinweis) DealPilotMandanten.steuerHinweis(); } catch (_e3270) {}

  var refundColor = impact.refund > 0 ? 'var(--green)' : 'var(--red)';
  var refundLabel = impact.refund > 0 ? 'Steuer-Erstattung' : 'Steuer-Nachzahlung';
  var refundAbs = Math.abs(impact.refund);
  var isProfit = totals.ergebnis > 0;

  // V270: Header-Label aktualisieren (falls Element existiert)
  var titleEl = document.getElementById('tax-display-year');
  if (titleEl) titleEl.textContent = displayYear;
  // Alternativ: alle h2/h3-Headers im Steuer-Tab durchsuchen
  var taxSection = document.getElementById('s3-tax');
  if (taxSection) {
    var headers = taxSection.querySelectorAll('h2, h3, .sec-title, [class*="title"], .ct, .ct-pro'); /* V283a */
    headers.forEach(function(h) {
      if (/echte\s+progression\s+\d{4}/i.test(h.textContent)) {
        h.textContent = h.textContent.replace(/(echte\s+progression\s+)\d{4}/i, '$1' + displayYear);
      }
    });
  }

  /* v3060 · DIESES OBJEKT ZUERST. Marcel 02.11.2026: im Objekt will er sehen, „wie
     verhält sich dieses Objekt steuerlich" - nicht die ganze Steuer. Oben zwei
     Kacheln: das V+V-Ergebnis des Objekts und die Erstattung/Nachzahlung, die
     allein durch das Objekt entsteht (impact.refund = Steuer ohne − mit, auf zvE
     plus Saldo der vorher gekauften Objekte - schon immer objektbezogen). Der
     Rechenweg mit den Gesamtgrößen (zvE, Bestand, Steuer ohne/mit) bleibt
     vollständig, aber zugeklappt; die Gesamtbetrachtung gehört ins Portfolio-Cockpit. */
  var _rwOffen = false;
  try { _rwOffen = localStorage.getItem('dp_tax_rechenweg') === '1'; } catch (e) {}
  box.innerHTML =
    '<div class="tax-grid tax-objekt-kopf">' +
      '<div class="tax-item tax-highlight" style="grid-column:auto;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:4px;padding:12px 16px"><div class="tax-label">Ergebnis V+V dieses Objekts ' + displayYear + '</div><div class="tax-val" style="font-size:20px;color:' + (isProfit ? 'var(--gold-d)' : 'var(--green)') + '">' + fE(totals.ergebnis, 0, true) + '</div>' +
        '<div class="tax-label" style="font-weight:400;font-size:12px">' + (isProfit ? 'Überschuss, erhöht dein zu versteuerndes Einkommen' : 'Verlust, mindert dein zu versteuerndes Einkommen') + '</div></div>' +
      '<div class="tax-item tax-result" style="grid-column:auto;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:4px;padding:12px 16px"><div class="tax-label">' + refundLabel + ' durch dieses Objekt</div><div class="tax-val" style="color:' + refundColor + ';font-size:20px">' + (impact.refund >= 0 ? '+' : '') + fE(refundAbs, 0) + '</div>' +
        '<div class="tax-label" style="font-weight:400;font-size:12px">' + (impact.refund >= 0 ? 'so viel weniger Steuer zahlst du mit diesem Objekt' : 'so viel mehr Steuer zahlst du mit diesem Objekt') + '</div></div>' +
    '</div>' +
    /* v3268 · GbR: Feststellung § 180 AO - nur dein Anteil geht in deine ESt */
    (function () { var _f = _dpGbrFeststellung(displayYear, totals.ergebnis); return _f ? '<div class="tax-grid" style="margin-top:10px">' + _dpGbrFeststellungHtml(_f) + '</div>' : ''; })() +
    (function () { var _r = _dpRuecklageHinweis(); return _r ? '<div class="tax-grid" style="margin-top:10px">' + _r + '</div>' : ''; })() +
    '<details class="tax-rechenweg" style="margin-top:12px"' + (_rwOffen ? ' open' : '') + ' ontoggle="try{localStorage.setItem(\'dp_tax_rechenweg\',this.open?\'1\':\'0\')}catch(e){}">' +
    '<summary style="cursor:pointer;font-size:13px;font-weight:600;padding:6px 0">Rechenweg, mit deinem Einkommen und den vorher gekauften Objekten</summary>' +
    /* V283b: Neues Layout — LINKS=OHNE Immobilie, RECHTS=MIT Immobilie */
    '<div class="tax-grid">' +
      /* ─── LINKS: Ausgangs-zvE ─── */
      '<div class="tax-item"><div class="tax-label">Ausgangs-zvE <span class="tax-info" title="zvE-Quelle: ' + _zveSource + '">ⓘ</span></div><div class="tax-val">' + fE(_baseIncomeOrig, 0) + '</div></div>' +
      /* ─── RECHTS: Einnahmen V+V ─── */
      '<div class="tax-item"><div class="tax-label">Einnahmen V+V <span class="tax-info" title="Kaltmiete + zus. Einnahmen + umlf. NK">ⓘ</span></div><div class="tax-val">' + fE(totals.einnahmen, 0) + '</div></div>' +
      /* ─── LINKS: Überschuss/Verlust V+V (aktueller Bestand) [V286: Hybrid mit Overlay] ─── */
      (function(){
        var fmtVal = function(n) { n = Math.round(n) || 0; return (n > 0 ? '+' : '') + n.toLocaleString('de-DE') + ' €'; };   /* ft-1205: kein „+0 €“ und kein „-0 €“ */
        var fmtDate = function(s) {
          if (!s || s.length < 10) return '';
          /* YYYY-MM-DD → DD.MM.YYYY */
          var parts = s.substring(0, 10).split('-');
          if (parts.length !== 3) return s;
          return parts[2] + '.' + parts[1] + '.' + parts[0];
        };
        var escHtml = function(s) {
          return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        };
        /* ═══ v1399 · "KEINE" UND "NOCH NICHT GELADEN" SIND ZWEIERLEI ══════
           Hier stand EINE Antwort fuer zwei voellig verschiedene Zustaende:
           die Liste ist leer, WEIL es keine frueheren Objekte gibt — oder
           weil der Aggregator nichts geliefert hat (kein Token, Backend
           stumm, Netz weg). Der Text behauptete in beiden Faellen "Keine
           anderen Bestandsobjekte".

           Das ist die gefaehrliche Richtung: faellt der Abruf aus, rechnet
           das Objekt ohne Saldierung — also mit einer ZU HOHEN Ersparnis —
           und die Oberflaeche bestaetigt dem Nutzer, dass das richtig sei.
           `_bestandInfo.loaded` unterscheidet die beiden Faelle und lag
           ungenutzt daneben. */
        if (!_bestandInfo || !_bestandInfo.loaded) {
          return '<div class="tax-item"><div class="tax-label">Überschuss/Verlust V+V (aktueller Bestand) '
               + '<span class="tax-info" title="Die Daten deiner übrigen Objekte werden gerade geladen. '
               + 'Solange rechnet dieses Objekt für sich allein, die ausgewiesene Ersparnis kann dadurch zu hoch sein. '
               + 'Bleibt die Anzeige stehen, lade die Seite neu.">ⓘ</span></div>'
               + '<div class="tax-val" style="color:var(--muted)">wird geladen …</div></div>';
        }
        /* Fall 1: geladen, und es gibt wirklich keine frueheren Objekte */
        if (!_bestandInfo.list || _bestandInfo.list.length === 0) {
          return '<div class="tax-item"><div class="tax-label">Überschuss/Verlust V+V (aktueller Bestand) <span class="tax-info" title="Geprüft: es gibt kein weiteres gespeichertes Objekt mit einem Kaufdatum vor diesem. Dieses Objekt rechnet deshalb auf deinem vollen zvE.">ⓘ</span></div><div class="tax-val" style="color:var(--muted)">—</div></div>';
        }
        var sumColor = _bestandInfo.sum < 0 ? 'c-red' : (_bestandInfo.sum > 0 ? 'c-green' : '');
        var count = _bestandInfo.list.length;
        /* Sortierung: nach Kaufdatum aufsteigend (älteste zuerst) */
        var sorted = _bestandInfo.list.slice().sort(function(a, b) {
          var aD = a.kaufdat || '';
          var bD = b.kaufdat || '';
          if (aD < bD) return -1;
          if (aD > bD) return 1;
          return 0;
        });
        /* Daten in window._taxBestandData speichern für Overlay-Renderer */
        try { window._taxBestandData = { list: sorted, sum: _bestandInfo.sum, year: displayYear }; } catch(_) {}

        var labelHtml = '<div class="tax-label">Überschuss/Verlust V+V (aktueller Bestand) '
                      + '<span style="color:var(--muted);font-size:11.5px;margin-left:2px">(' + count + ')</span> '
                      + '<span class="tax-info" title="Summe der Überschüsse/Verluste aller anderen Bestandsobjekte (Kaufdatum vor diesem Objekt). Berechnung für Jahr ' + displayYear + '. Klick für Detailliste.">ⓘ</span></div>';

        /* Fall 2a: ≤5 Objekte → Inline-Liste */
        if (count <= 5) {
          var inlineRows = sorted.map(function(o) {
            var vColor = o.value < 0 ? 'c-red' : (o.value > 0 ? 'c-green' : '');
            return '<div class="tax-bestand-row">'
                 + '<span class="tax-bestand-name" title="' + escHtml(o.name) + '">' + escHtml(o.name) + '</span>'
                 + '<span class="tax-bestand-date">' + escHtml(fmtDate(o.kaufdat)) + '</span>'
                 + '<span class="tax-bestand-val ' + vColor + '">' + fmtVal(o.value) + '</span>'
                 + '</div>';
          }).join('');
          return '<details class="tax-item-bestand">'
               +   '<summary class="tax-item">'
               +     labelHtml
               +     '<div class="tax-val ' + sumColor + '">' + fmtVal(_bestandInfo.sum) + '</div>'
               +   '</summary>'
               +   '<div class="tax-bestand-list tax-bestand-list-inline">' + inlineRows + '</div>'
               + '</details>';
        }

        /* Fall 2b: >5 Objekte → Overlay (Klick auf Item öffnet) */
        return '<div class="tax-item tax-item-bestand-trigger" data-tax-bestand-open="1" role="button" tabindex="0">'
             +   labelHtml
             +   '<div class="tax-val ' + sumColor + '">' + fmtVal(_bestandInfo.sum) + ' ▸</div>'
             + '</div>';
      })() +
      /* ─── RECHTS: Werbungskosten gesamt ─── */
      '<div class="tax-item"><div class="tax-label">Werbungskosten gesamt <span class="tax-info" title="Schuldzinsen + Bewirtschaftung + AfA + alle übrigen abziehbaren Kosten. Umlagefähige NK sind Werbungskosten UND Einnahme, sie heben sich auf (durchlaufender Posten) und beeinflussen den Steuer-Effekt nicht.">ⓘ</span></div><div class="tax-val c-red">' + fE(totals.werbungskosten, 0) + '</div></div>' +
      /* ─── LINKS: Leerer Platzhalter (Symmetrie) ─── */
      '<div class="tax-item" style="opacity:.4;background:transparent;border-color:rgba(201,168,76,0.08)"><div class="tax-label" style="font-style:italic">—</div><div class="tax-val">—</div></div>' +
      /* ─── RECHTS: Überschuss/Verlust V+V (dieses Objekt) ─── */
      '<div class="tax-item tax-highlight"><div class="tax-label">Überschuss / Verlust V+V (diese Immobilie)</div><div class="tax-val" style="color:' + (isProfit ? 'var(--gold-d)' : 'var(--green)') + '">' + fE(totals.ergebnis, 0, true) + '</div></div>' +
      /* ─── LINKS: zvE ohne Immobilie ─── */
      '<div class="tax-item"><div class="tax-label">zvE ohne Immobilie (mit aktuellem Bestand)</div><div class="tax-val">' + fE(baseIncome, 0) + '</div></div>' +
      /* ─── RECHTS: zvE mit Immobilie ─── */
      '<div class="tax-item"><div class="tax-label">zvE mit dieser Immobilie' + (totals.gbrAnteil !== 1 ? ' (dein Anteil ' + String(Math.round(totals.gbrAnteil * 10000) / 100).replace('.', ',') + ' %)' : '') + '</div><div class="tax-val">' + fE(baseIncome + totals.ergebnisAnteil, 0) + '</div></div>' +
      /* ─── LINKS/RECHTS: Steuerlast ohne/mit (v2891: ESt + Soli + Kirchensteuer) ─── */
      (function () {
        function _auf(L) {
          if (!L) return '';
          return 'Einkommensteuer ' + fE(L.est, 0) + ' · Solidaritätszuschlag ' + fE(L.soli, 0)
            + (L.kistSatz > 0 ? ' · Kirchensteuer ' + Math.round(L.kistSatz * 100) + ' % ' + fE(L.kist, 0) : ' · keine Kirchensteuer')
            + (L.splitting ? ' · Zusammenveranlagung (Splitting)' : ' · Einzelveranlagung');
        }
        return '<div class="tax-item"><div class="tax-label">Steuer ohne Immo <span class="tax-info" title="' + _auf(impact.vor) + '">ⓘ</span></div><div class="tax-val">' + fE(impact.taxBefore, 0) + '</div></div>'
          + '<div class="tax-item"><div class="tax-label">Steuer mit Immo <span class="tax-info" title="' + _auf(impact.nach) + '">ⓘ</span></div><div class="tax-val">' + fE(impact.taxAfter, 0) + '</div></div>';
      })() +
      /* ─── VOLLE BREITE: Erstattung/Nachzahlung ─── */
      '<div class="tax-item tax-result" style="grid-column:1/-1"><div class="tax-label">' + refundLabel + ' (jährlich)</div><div class="tax-val" style="color:' + refundColor + ';font-size:20px">' + (impact.refund >= 0 ? '+' : '') + fE(refundAbs, 0) + '</div></div>' +
      /* v2891: Verlustvortrag sichtbar machen - genutzt aus Vorjahren, oder neu entstanden */
      /* v5250f2: dazu der Verlustrücktrag in die zwei Vorjahre (§ 10d Abs. 1), Kundentext ohne Gedankenstrich */
      ((impact.vortragGenutzt > 0 || impact.verlustUeberhang > 0 || impact.ruecktrag > 0)
        ? '<div class="tax-item" style="grid-column:1/-1;opacity:.92"><div class="tax-label">Verlustrücktrag und Verlustvortrag (§ 10d EStG)</div><div class="tax-val" style="font-size:12.5px;font-weight:400;line-height:1.45">'
          + (impact.vortragGenutzt > 0 ? 'Aus den Vorjahren verrechnet: ' + fE(impact.vortragGenutzt, 0) + '. ' : '')
          + (impact.ruecktrag > 0 ? 'Der Verlust übersteigt das Einkommen des Jahres. ' + (impact.ruecktragJahre || []).map(function (q) { return fE(q.betrag, 0) + ' gehen zurück nach ' + q.jahr + ' (Erstattung ' + fE(q.erstattung, 0) + ')'; }).join(', ') + '. Die Erstattung kommt mit dem Bescheid für dieses Jahr und ist oben eingerechnet. ' : '')
          + (impact.verlustUeberhang > 0 ? (impact.ruecktrag > 0 ? 'Der Rest von ' : 'Der Verlust übersteigt das Einkommen um ') + fE(impact.verlustUeberhang, 0) + (impact.ruecktrag > 0 ? ' wird' : ', dieser Teil wird') + ' ins Folgejahr vorgetragen.' : '')
          + '</div></div>'
        : '') +
      /* ─── LINKS: Grenzsteuersatz ─── */
      '<div class="tax-item"><div class="tax-label">Grenzsteuersatz aktuell</div><div class="tax-val">' + (impact.grenzsteuersatzAfter * 100).toFixed(1).replace('.', ',') + ' %</div></div>' +
      /* ─── RECHTS: Durchschnittssteuersatz ─── */
      '<div class="tax-item"><div class="tax-label">Durchschnittssteuersatz</div><div class="tax-val">' + (impact.avgAfter * 100).toFixed(1).replace('.', ',') + ' %</div></div>' +
    '</div>' +
    '</details>';

  /* mand v805: GmbH/UG -> Koerperschaftsteuer-Ansicht statt ESt/Erstattung */
  if (_mandCorp && _mandRate != null) {
    var _erg = totals.ergebnis;
    /* v2891: KSt dieses Objekts nach Verlustvortrag aus seinen Vorjahren */
    var _kstR = (function () {
      var reihe = [];
      for (var _ki = 0; _ki < yearIdx && State.cfRows && _ki < State.cfRows.length; _ki++) {
        var _kr = State.cfRows[_ki];
        if (_kr && typeof _kr.cal === 'number') { var _vr = _vvRoh(_kr.cal, _ki); reihe.push({ jahr: _kr.cal, erg: _vr.ergebnis, entgelte: _vr.zinsen }); }
      }
      reihe.push({ jahr: displayYear, erg: _erg, entgelte: (totals.values && Number(totals.values.schuldzinsen)) || 0 });   /* v3268 */
      return _kstMitVortrag(reihe, _mandRate);
    })();
    var _kstJ = _kstR[_kstR.length - 1];
    var _kst = _kstJ.kst;
    var _ergCol = _erg >= 0 ? 'var(--gold-d)' : 'var(--green)';
    var _rateTxt = (_mandRate * 100).toFixed(1).replace('.', ',') + ' %';
    box.innerHTML =
      '<div class="tax-grid">' +
        '<div class="tax-item" style="grid-column:1/-1;background:#1b1408;border-color:var(--gold-d)"><div class="tax-label" style="color:var(--gold-h)">Halter \u00b7 ' + (_mandName || 'Gesellschaft') + '</div><div class="tax-val" style="color:var(--gold-h)">K\u00f6rperschaftsteuer-Regime \u00b7 ' + _rateTxt + '</div></div>' +
        /* v814-B */ '<div class="tax-item" style="grid-column:1/-1;background:transparent;border-color:rgba(201,168,76,0.15)"><div class="tax-label" style="font-size:12px;color:var(--muted)">Halter wechseln</div><div class="tax-val" style="font-size:12px"><a href="#" onclick="if(typeof showSettings===&quot;function&quot;)showSettings();return false" style="color:var(--gold-d);text-decoration:underline">In den Einstellungen &rarr;</a></div></div>' +
        '<div class="tax-item"><div class="tax-label">Betriebseinnahmen (Miete)</div><div class="tax-val">' + fE(totals.einnahmen, 0) + '</div></div>' +
        '<div class="tax-item"><div class="tax-label">Betriebsausgaben gesamt <span class="tax-info" title="Dieselben Posten wie die Werbungskosten im Privatvermögen (Zinsen, Bewirtschaftung, Verwaltung, AfA, Erhaltung). Bei einer GmbH/UG heißen sie Betriebsausgaben, Einkünfte aus Gewerbebetrieb, § 8 Abs. 2 KStG.">ⓘ</span></div><div class="tax-val c-red">' + fE(totals.werbungskosten, 0) + '</div></div>' +
        _dpRuecklageHinweis() +
        /* v3268 · Kosten der GESELLSCHAFT (Buchfuehrung, Abschluss, IHK, Konto …)
           gehoeren nicht dem Objekt: sie stehen am Mandanten und werden unten in
           der Steuer der Gesellschaft abgezogen. Hier nur als anteilige Auskunft. */
        (function () {
          try {
            var _hId = (document.getElementById('halter') || {}).value;
            var _kf = (window.DealPilotMandanten && DealPilotMandanten.kostenFuer) ? DealPilotMandanten.kostenFuer(_hId, displayYear) : null;
            var _nObj = 1;
            try { var _al = DealPilotWKAggregator.getAllObjectsWithWK() || []; var _c = 0, _cur = (window._currentObjId || (window.State && State.currentObjectId) || window._currentObjKey || null), _drin = false;
              _al.forEach(function (o) { if (o && String(o.halter || 'privat') === String(_hId)) { _c++; if (o.id === _cur) _drin = true; } }); _nObj = Math.max(1, _c + (_drin ? 0 : 1)); } catch (_eN) {}
            if (!_kf || !_kf.erfasst || !(_kf.summe > 0)) {
              return '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Kosten der Gesellschaft ' + displayYear + '</div><div class="tax-val" style="font-size:12px;font-weight:400;line-height:1.45">Nicht erfasst. Buchführung/Steuerberatung, Jahresabschluss/Offenlegung, IHK-Beitrag und Kontoführung der Gesellschaft gehören <b>nicht ins Objekt</b>, sondern an den Mandanten (Einstellungen &rsaquo; Mandanten &rsaquo; Kosten der Gesellschaft). Dort mindern sie die Körperschaftsteuer über alle Objekte.</div></div>';
            }
            return '<div class="tax-item" style="grid-column:1/-1;opacity:.92"><div class="tax-label">Kosten der Gesellschaft ' + displayYear + ' &middot; anteilig (1/' + _nObj + ')</div><div class="tax-val" style="font-size:12.5px;font-weight:400;line-height:1.45">' + fE(_kf.summe / _nObj, 0) + ' von ' + fE(_kf.summe, 0)
              + ' &mdash; nur zur Auskunft. Abgezogen werden sie einmal in der Steuer der Gesellschaft (Mandanten-Steuerakte unten, Jahresabschluss), nicht im Ergebnis dieses Objekts.</div></div>';
          } catch (_eK) { return ''; }
        })() +
        '<div class="tax-item tax-highlight" style="grid-column:1/-1"><div class="tax-label">Beitrag zum GmbH-Ergebnis (' + displayYear + ')</div><div class="tax-val" style="color:' + _ergCol + '">' + fE(_erg, 0, true) + '</div></div>' +
        /* v3268: Satz DIESES Jahres aus dem Kern (§ 23 Abs. 1 KStG n. F.), nicht der Anzeigesatz */
        '<div class="tax-item"><div class="tax-label">K\u00f6rperschaftsteuer + Soli ' + displayYear + '</div><div class="tax-val">' + ((_kstJ && _kstJ.kstSoliPct) ? (Math.round(_kstJ.kstSoliPct * 1000) / 1000).toString().replace('.', ',') + ' %' : _rateTxt) + '</div></div>' +
        '<div class="tax-item tax-result"><div class="tax-label">Ertragsteuer KSt + Soli + GewSt (dieses Objekt)</div><div class="tax-val" style="color:' + (_erg >= 0 ? 'var(--red)' : 'var(--green)') + ';font-size:20px">' + (_erg >= 0 ? '\u2212' + fE(_kst, 0) : '0 \u20ac') + '</div></div>' +
        (_erg < 0 ? '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Verlust</div><div class="tax-val" style="color:var(--green)">keine Erstattung \u00b7 Verlustvortrag ins Folgejahr (Stand ' + fE(_kstJ.vortragNach, 0) + ')</div></div>' : '') +
        _gesDetailHtml(_kstJ) +
        /* v3268 · Verkauf aus der Gesellschaft: keine Zehnjahresfrist */
        '<div class="tax-item" style="grid-column:1/-1;opacity:.92"><div class="tax-label">Verkauf</div><div class="tax-val" style="font-size:12px;font-weight:400;line-height:1.45">'
          + ((window.DealPilotUeberfuehrungKern && DealPilotUeberfuehrungKern.HINWEIS_VERKAUF_GES) || 'Veräußerungsgewinn immer steuerpflichtig, die 10-Jahres-Frist gilt nur im Privatvermögen.')
          + ' Gewinn = Verkaufspreis − Buchwert (Anschaffungskosten − bisherige AfA) − Verkaufskosten.</div></div>' +
        (_kstJ.genutzt > 0 ? '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Verlustvortrag verrechnet (\u00a7 10d EStG)</div><div class="tax-val" style="color:var(--green)">' + fE(_kstJ.genutzt, 0) + ' aus den Vorjahren \u00b7 Rest ' + fE(_kstJ.vortragNach, 0) + '</div></div>' : '') +
        (function(){  /* v813-3c: echte Mandanten-Steuerakte (KSt ueber alle Objekte der Gesellschaft) */
          try {
            var _curId = (window._currentObjId || (window.State && State.currentObjectId) || window._currentObjKey || null);
            var _curHalter = null;
            try { var _hs2 = document.getElementById('halter'); _curHalter = _hs2 ? _hs2.value : null; } catch(_e){}
            if (!_curHalter || _curHalter === 'privat' || !window.DealPilotWKAggregator) return '';
            var _all = DealPilotWKAggregator.getAllObjectsWithWK();
            if (!Array.isArray(_all)) return '';
            var _yk = String(displayYear);
            var _sum = 0, _n = 0, _curInList = false;
            _all.forEach(function(o){
              if (!o || (o.halter || 'privat') !== _curHalter) return;
              if (o.id === _curId) _curInList = true;
              var _vv = (o.wk_per_year && typeof o.wk_per_year[_yk] === 'number') ? o.wk_per_year[_yk] : null;
              if (o.id === _curId && _vv == null) _vv = _erg;
              if (typeof _vv !== 'number') return;
              _sum += _vv; _n++;
            });
            if (!_curInList) { _sum += _erg; _n++; }
            /* v3268 · Kosten der Gesellschaft (am Mandanten, je Jahr) einmal abziehen */
            var _kostenG = function (j) { try { var k = DealPilotMandanten.kostenFuer(_curHalter, j); return (k && k.erfasst) ? (Number(k.summe) || 0) : 0; } catch (_eKG) { return 0; } };
            var _kgJahr = _kostenG(displayYear);
            _sum -= _kgJahr;
            /* v2891: KSt der Gesellschaft nach Verlustvortrag - die Summen
               aller Vorjahre aus den gespeicherten Jahresergebnissen. */
            var _jahre = {};
            _all.forEach(function (o) {
              if (!o || (o.halter || 'privat') !== _curHalter || o.id === _curId) return;
              Object.keys(o.wk_per_year || {}).forEach(function (k) {
                var j = parseInt(k, 10), w = Number(o.wk_per_year[k]);
                if (j < displayYear && isFinite(w)) _jahre[j] = (_jahre[j] || 0) + w;
              });
            });
            for (var _ki2 = 0; _ki2 < yearIdx && _ki2 < State.cfRows.length; _ki2++) {
              var _cj = State.cfRows[_ki2] && State.cfRows[_ki2].cal;
              if (typeof _cj === 'number' && _cj < displayYear) _jahre[_cj] = (_jahre[_cj] || 0) + _vvRoh(_cj, _ki2).ergebnis;
            }
            Object.keys(_jahre).forEach(function (k) { _jahre[k] -= _kostenG(Number(k)); });
            var _reiheG = Object.keys(_jahre).map(Number).sort(function (a, b) { return a - b; })
              .map(function (j) { return { jahr: j, erg: _jahre[j] }; });
            /* v3268: Zinsen kennt DealPilot hier nur fuer DIESES Objekt (die anderen liefern nur ihr Ergebnis) */
            _reiheG.push({ jahr: displayYear, erg: _sum, entgelte: (totals.values && Number(totals.values.schuldzinsen)) || 0 });
            var _kG = _kstMitVortrag(_reiheG, _mandRate);
            var _kstGes = _kG[_kG.length - 1].kst;
            var _sumCol = _sum >= 0 ? 'var(--gold-d)' : 'var(--green)';
            return '<div class="tax-item" style="grid-column:1/-1;background:#140f06;border-color:var(--gold-d)">'
                 +   '<div class="tax-label" style="color:var(--gold-h)">Mandanten-Steuerakte &middot; ' + (_mandName || 'Gesellschaft') + ' (' + _n + ' Objekt' + (_n === 1 ? '' : 'e') + ', ' + displayYear + ')</div>'
                 +   '<div class="tax-val" style="color:' + _sumCol + '">Gesamt-Ergebnis ' + fE(_sum, 0, true) + '</div>'
                 + (_kgJahr > 0 ? '<div class="tax-label" style="font-weight:400;font-size:11.5px;grid-column:1/-1">nach Kosten der Gesellschaft ' + fE(_kgJahr, 0) + ' (Mandant, nicht je Objekt)</div>' : '')
                 + '</div>'
                 + '<div class="tax-item tax-result" style="grid-column:1/-1">'
                 +   '<div class="tax-label">K&ouml;rperschaftsteuer der Gesellschaft (' + displayYear + ')</div>'
                 +   '<div class="tax-val" style="color:' + (_sum >= 0 ? 'var(--red)' : 'var(--green)') + ';font-size:20px">' + (_sum >= 0 ? '&minus;' + fE(_kstGes, 0) : '0 &euro;') + '</div>'
                 + '</div>'
                 + (_sum < 0 ? '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Gesellschaft im Verlust</div><div class="tax-val" style="color:var(--green)">keine KSt &middot; Verlustvortrag</div></div>' : '')
                 + '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Hinzurechnung &sect; 8 Nr. 1 GewStG</div><div class="tax-val" style="font-size:12px;font-weight:400;line-height:1.45">Hier nur mit den Zinsen dieses Objekts gerechnet. Der Freibetrag gilt je Gesellschaft &mdash; die Summe der Zinsen aller Objekte steht im Jahresabschluss der Gesellschaft.</div></div>';
          } catch(_e) { return ''; }
        })() +
        /* ═══════════════════════════════════════════════════════════════
           v1228 · DIE ZWEITE STEUEREBENE.
           ───────────────────────────────────────────────────────────────
           Marcel hat sie ausdruecklich gewollt: "Ja, als eigene Zeile."

           Bis hierher endet die Rechnung beim Gewinn der Gesellschaft —
           15,825 % gegen einen persoenlichen Satz von vielleicht 42 %.
           So verglichen gewinnt die GmbH immer, und der Vergleich ist
           falsch: was ENTNOMMEN wird, kostet beim Gesellschafter noch
           einmal. 25 % Kapitalertragsteuer plus Soli auf die
           Ausschuettung, also 26,375 %, oder auf Antrag das
           Teileinkuenfteverfahren.

           Gerechnet wird die volle Ausschuettung des Jahresergebnisses,
           weil das der Fall ist, in dem der Vergleich mit dem privaten
           Halten ueberhaupt Sinn ergibt. Bleibt der Gewinn in der
           Gesellschaft, gilt weiter der niedrige Satz — beide Wege stehen
           deshalb nebeneinander, statt dass einer behauptet wird.
           ═══════════════════════════════════════════════════════════════ */
        (function () {
          try {
            if (!(_erg > 0)) return '';
            var _nachKSt = _erg - _kst;
            /* v2984: UG — 25 % in die gesetzliche Ruecklage (§ 5a Abs. 3 GmbHG), nur der Rest ist ausschuettbar */
            /* v3268 · § 5a Abs. 3 GmbHG: ein Viertel des um den Verlustvortrag aus dem Vorjahr
               geminderten Jahresueberschusses (Kern ugRuecklage). Verlustvortrag hier = Summe der
               Jahresergebnisse (nach Steuern) dieses Objekts in den Vorjahren, soweit negativ. */
            var _vvUg = 0;
            for (var _ui = 0; _ui < _kstR.length - 1; _ui++) _vvUg += (_kstR[_ui].erg || 0) - (_kstR[_ui].kst || 0);
            _vvUg = Math.max(0, -_vvUg);
            var _KU = window.DealPilotUeberfuehrungKern;
            var _ugRl = ((_gesSteuerParams() || {}).rechtsform === 'ug') ? (_KU && _KU.ugRuecklage ? _KU.ugRuecklage(_nachKSt, _vvUg) : _nachKSt * 0.25) : 0;
            _nachKSt -= _ugRl;
            var _kap = _nachKSt * 0.26375;          /* 25 % KapESt + 5,5 % Soli darauf */
            var _beim = _nachKSt - _kap;
            var _gesamt = _erg > 0 ? (1 - _beim / _erg) : 0;
            return '<div class="tax-item" style="grid-column:1/-1;background:transparent;border-color:rgba(201,168,76,.22)">'
                 +   '<div class="tax-label" style="color:var(--gold-h)">Wenn ausgesch&uuml;ttet wird &middot; zweite Steuerebene</div>'
                 +   '<div class="tax-val" style="font-size:13px;color:var(--muted);line-height:1.5">'
                 +     (_ugRl > 0 ? 'UG-Pflichtr&uuml;cklage 25 % (&sect; 5a Abs. 3 GmbHG' + (_vvUg > 0 ? ', nach Verlustvortrag ' + fE(_vvUg, 0) : '') + ') ' + fE(_ugRl, 0) + ' &middot; ' : '')
                 +     'Aussch&uuml;ttbar nach Steuern ' + fE(_nachKSt, 0)
                 +     ' &middot; abz&uuml;glich Kapitalertragsteuer 26,375 % ' + fE(_kap, 0)
                 +   '</div>'
                 + '</div>'
                 + '<div class="tax-item tax-result" style="grid-column:1/-1">'
                 +   '<div class="tax-label">Beim Gesellschafter angekommen (' + displayYear + ')</div>'
                 +   '<div class="tax-val" style="color:var(--gold-h);font-size:20px">' + fE(_beim, 0)
                 +     ' <span style="font-size:12px;color:var(--muted);font-weight:400">von ' + fE(_erg, 0)
                 +     ' &middot; Gesamtbelastung ' + (_gesamt * 100).toFixed(1).replace('.', ',') + ' %</span></div>'
                 + '</div>'
                 + '<div class="tax-item" style="grid-column:1/-1;background:transparent;border:0;padding-top:0">'
                 +   '<div class="tax-val" style="font-size:11.5px;color:var(--muted);line-height:1.5;font-weight:400">'
                 +     'Gerechnet ist die <b>volle Aussch&uuml;ttung</b> &mdash; nur so ist der Vergleich mit dem '
                 +     'privaten Halten ehrlich. Bleibt der Gewinn in der Gesellschaft und wird weiter '
                 +     'investiert, gilt weiterhin ' + _rateTxt + '. Auf Antrag kann statt der '
                 +     'Abgeltungsteuer das Teileinkünfteverfahren g&uuml;nstiger sein (&sect; 32d Abs. 2 Nr. 3 EStG) &mdash; '
                 +     'das h&auml;ngt am pers&ouml;nlichen Satz und geh&ouml;rt zum Steuerberater.'
                 +   '</div>'
                 + '</div>';
          } catch (_eA) { return ''; }
        })() +
      '</div>';
  }

  // V279-debounced: renderTaxModule ruft Debouncer mit aktualisierter taxTimeline
  try {
    if (window._currentObjKey && typeof displayYear === 'number' && totals && typeof totals.ergebnis === 'number'
        && typeof window._scheduleTaxSnapshotPost === 'function') {
      /* v2890: eine Reihe, die zu einem anderen Objekt gehoert, wird nie
         uebernommen - dann geht nur das angezeigte Jahr mit; die volle Reihe
         schreibt renderTaxTimeline gleich danach. */
      var _tlEigen = Array.isArray(State.taxTimeline) && State.taxTimelineKey === window._currentObjKey;
      // taxTimeline mit UI-Wert updaten
      if (_tlEigen) {
        var _tlIdx = State.taxTimeline.findIndex(function(t){ return t && t.year === displayYear; });
        if (_tlIdx >= 0) State.taxTimeline[_tlIdx].immoResult = totals.ergebnis;
      }
      // Snapshot zusammenstellen
      var _newWk = {};
      if (_tlEigen) {
        State.taxTimeline.forEach(function(t){
          if (t && typeof t.year === 'number' && typeof t.immoResult === 'number') {
            _newWk[String(t.year)] = Math.round(t.immoResult);
          }
        });
      }
      _newWk[String(displayYear)] = Math.round(totals.ergebnis);
      window._scheduleTaxSnapshotPost(_newWk);
    }
  } catch (e) { console.warn('[V279] module snapshot error:', e); }

  // Cache for PDF export
  State.taxResult = {
    immoResult: totals.ergebnis, isProfit: isProfit,
    baseIncome: baseIncome, newZvE: baseIncome + totals.ergebnis,
    taxBefore: impact.taxBefore, taxAfter: impact.taxAfter,
    taxDelta: impact.taxDelta, refund: impact.refund,
    grenzsteuersatzAfter: impact.grenzsteuersatzAfter,
    avgAfter: impact.avgAfter,
    jahr: displayYear, zveOhneBestand: _baseIncomeOrig   /* v3186 */
  };

  // EStG view in Persönliche Steuer card
  var estgView = document.getElementById('estg_view');
  if (estgView) estgView.textContent = fE(impact.taxBefore, 0);
  /* v3186 · Marcel: 47 % Grenzsatz bei 90.000 €, darunter 18.886 € Steuer - gemessen: die Steuer gilt fuer das
     angezeigte Jahr mit dessen zvE aus den Steuerzeitraeumen plus Saldo frueherer Objekte (71.481 €). Jetzt steht es dabei. */
  try {
    var _eh = estgView && estgView.parentNode && estgView.parentNode.querySelector('.hint');
    if (_eh) {
      var _dz = baseIncome - _baseIncomeOrig;
      _eh.textContent = displayYear + ': ESt nach § 32a mit Soli' + (impact.kistSatz > 0 ? ' und Kirchensteuer' : '') + ' auf zvE ' + Math.round(_baseIncomeOrig).toLocaleString('de-DE') + ' €'
        + (Math.abs(_dz) >= 1 ? ' ' + (_dz > 0 ? '+ ' : '− ') + Math.round(Math.abs(_dz)).toLocaleString('de-DE') + ' € aus früher gekauften Objekten' : '')
        + (_zveSource && !/aktuell/i.test(_zveSource) ? ' (zvE-Quelle: ' + _zveSource + ')' : '') + '.';
    }
    _grenzErklaeren();
  } catch (_eG) {}
}


// ═══════════════════════════════════════════════════
// STEUERVERLAUF über mehrere Jahre
// ═══════════════════════════════════════════════════
/* v2992 · ANSCHAFFUNGSNAHE HERSTELLUNGSKOSTEN UEBER ALLE JAHRE (§ 6 Abs. 1 Nr. 1a EStG).
   Die 15-%-Pruefung sah bis hier nur das Feld Sanierung (san). Parkstr. 9 (Kauf
   23.12.2024) traegt im Steuer-Reiter Erhaltungsaufwand je Jahr: 2025 46.200 €,
   2026 und 2027 je 1.200 € - zusammen weit ueber der Grenze, sofort abgezogen,
   2025 eine Erstattung von 11.659 €. Gerechnet wird weiter mit der Eingabe; die
   Warnung sagt, dass das Finanzamt es anders sehen wird.
   Fenster: drei Jahre ab dem Kaufdatum, auf Kalenderjahre gerundet (Kaufjahr bis
   Kaufjahr + 3; das letzte nur, wenn der Kauf nicht im Januar lag). Die Grenze gilt
   ohne USt. Bis v3005 stand hier „verglichen wird brutto / 1,19 (vorsichtig)" - das
   war nicht vorsichtig, sondern das Gegenteil: geteilt wird die Summe kleiner, die
   Warnung spaeter. Seit v3006 nach #san_ust, Begruendung im Rumpf. */
function _dpAhkWarnung(reihe) {
  try {
    var kd = (document.getElementById('kaufdat') || {}).value || '';
    if (!/^\d{4}-\d{2}-\d{2}/.test(kd) || !Array.isArray(reihe) || !reihe.length) return '';
    var kj = parseInt(kd.slice(0, 4), 10), km = parseInt(kd.slice(5, 7), 10);
    var bis = kj + (km > 1 ? 3 : 2);
    var grenze = (window.State && State._ahk && isFinite(State._ahk.sanLimit) && State._ahk.sanLimit > 0) ? State._ahk.sanLimit : null;
    if (!grenze) return '';
    var summe = 0, teile = [];
    reihe.forEach(function (t) {
      if (t && t.year >= kj && t.year <= bis && t.erh > 0) { summe += t.erh; teile.push(t.year + ': ' + Math.round(t.erh).toLocaleString('de-DE') + ' €'); }
    });
    /* v3006 · Nur ein BRUTTObetrag wird netto gerechnet. Die Jahresfelder sind
       Werbungskosten, also das, was gezahlt wurde - mit Umsatzsteuer, wo die
       Rechnung sie ausweist, ohne, wo keine ausgewiesen ist (Kleinunternehmer,
       § 19 UStG). Welche Lesart gilt, sagt der Nutzer am Feld „Angegebener
       Betrag" (#san_ust, Reiter Investition) - dieselbe Angabe, die calc.js
       und _computeAutoForYear fuer die 15-%-Pruefung schon lesen. Bis v3005
       wurde hier IMMER durch 1,19 geteilt, auch bei „netto (ohne USt)": eine
       Rechnung ohne USt-Ausweis lag dann rechnerisch 16 % unter ihrem Betrag,
       und die Warnung kam zu spaet oder gar nicht.
       Brutto bleibt der Vorgabefall (privater Vermieter, Handwerkerrechnung).
       Liegt der volle Betrag ueber der Grenze, nur der geteilte nicht, nennt
       der Hinweis das ausdruecklich: ohne USt-Ausweis zaehlt der volle Betrag. */
    var _ustNetto = ((document.getElementById('san_ust') || {}).value || 'brutto') === 'netto';
    var netto = _ustNetto ? summe : summe / 1.19;
    var eur = function (x) { return Math.round(x).toLocaleString('de-DE') + ' €'; };
    var ende = kd.slice(8, 10) + '.' + kd.slice(5, 7) + '.' + (kj + 3);
    if (!(netto > grenze)) {
      if (_ustNetto || !(summe > grenze)) return '';
      return '<div class="tax-ahk-warn" style="margin:12px 0;padding:10px 12px;border-left:3px solid var(--gold);background:rgba(0,0,0,0.04);font-size:13px;line-height:1.5">'
        + '<b>Anschaffungsnahe Herstellungskosten: Grenzbereich (§ 6 Abs. 1 Nr. 1a EStG)</b><br>'
        + 'In den drei Jahren nach dem Kauf (bis ' + ende + ') stehen ' + eur(summe) + ' Erhaltungsaufwand (' + teile.join(' · ') + '). '
        + 'Ohne die Umsatzsteuer sind das rund ' + eur(netto) + ' und damit unter der Grenze von ' + eur(grenze) + ' - aber nur, wenn die Rechnungen 19 % USt ausweisen. '
        + 'Rechnungen ohne USt-Ausweis (z. B. Kleinunternehmer) zählen mit dem vollen Betrag. Weisen deine Rechnungen keine USt aus, stell im Reiter Investition „Angegebener Betrag“ auf netto.'
        + '</div>';
    }
    return '<div class="tax-ahk-warn" style="margin:12px 0;padding:10px 12px;border-left:3px solid var(--red,#B8625C);background:rgba(184,98,92,0.08);font-size:13px;line-height:1.5">'
      + '<b>Anschaffungsnahe Herstellungskosten prüfen (§ 6 Abs. 1 Nr. 1a EStG)</b><br>'
      + 'In den drei Jahren nach dem Kauf (bis ' + ende + ') stehen ' + eur(summe) + ' Erhaltungsaufwand (' + teile.join(' · ') + ')'
      + (_ustNetto ? ' ohne Umsatzsteuer. ' : ', ohne Umsatzsteuer rund ' + eur(netto) + '. ')
      + 'Das liegt über 15 % der Gebäude-Anschaffungskosten (Grenze ' + eur(grenze) + ' netto). '
      + 'Dann sind die Aufwendungen keine sofort abziehbaren Werbungskosten, sondern Herstellungskosten, die mit der Gebäude-AfA abgeschrieben werden. '
      + 'Jährlich übliche Erhaltungsaufwendungen zählen nicht mit. Die Zeitleiste rechnet weiter mit deiner Eingabe - bitte mit deinem Steuerberater klären.'
      + '</div>';
  } catch (e) { return ''; }
}
window._dpAhkWarnung = _dpAhkWarnung;

function renderTaxTimeline() {
  if (!State.cfRows || !State.cfRows.length) return;
  if (typeof Tax === 'undefined') return;

  var box = document.getElementById('tax-timeline-box');
  if (!box) return;

  // V110 BUG-FIX: Vorher rechnete der Verlauf eigene Werte (wm_y - zy - bwk_y - afa).
  //               Das war inkonsistent zum Steuerformular pro Jahr — Sanierung, Möblierung,
  //               umlagefähige NK, Verwaltungskosten etc. fehlten komplett. Folge: Erstattung
  //               im Verlauf wich teils stark von Erstattung im Detail-Formular ab.
  //               Jetzt nutzt der Verlauf _computeYearTotal() — die einzige Quelle der Wahrheit.
  if (typeof _computeYearTotal !== 'function') return;

  /* v2891 · GESPEICHERT WIRD DIE GANZE HALTEDAUER, GEZEIGT WERDEN 15 KARTEN.
     Bis v2890 gingen nur die ersten 15 Jahre ins Jahresergebnis: ab dem 16.
     Jahr fehlte ein Vorobjekt in der Saldierung jedes spaeter gekauften
     (Am Markt 9, Kauf 2024, fuehrte nur 2024-2026). */
  var years = State.cfRows.slice();

  var timelineVoll = years.map(function(r, i) {
    var totals = _computeYearTotal(r.cal, i);
    return {
      year: r.cal,
      einnahmen: totals.einnahmen,
      werbungskosten: totals.werbungskosten,
      immoResult: totals.ergebnis,
      zinsen: (totals.values && Number(totals.values.schuldzinsen)) || 0,   /* v3268: Entgelte § 8 Nr. 1 GewStG */
      taxDelta: totals.taxDelta,
      refund: totals.refund,
      erh: totals.values ? (Number(totals.values.erhaltungsaufwand) || 0) : 0   /* v2992 */
    };
  });
  var timeline = timelineVoll.slice();   /* die Karten · v5110 GG6: ganzer Betrachtungszeitraum wie die beiden Steuergrafiken (vorher fest 15 Karten, bei 20 Jahren endeten die Karten 2039, die Grafiken 2044) */

  /* v2890 · DIE REIHE WIRD GESPEICHERT, BEVOR EIN ZWEIG ZURUECKKEHRT.
     Der GmbH/UG-Zweig unten endet mit return - bis v2889 VOR dieser Stelle.
     State.taxTimeline blieb dann die Reihe des zuvor geoeffneten Objekts,
     und renderTaxModule schrieb sie als Snapshot unter der Kennung der
     Gesellschaft (gemessen auf Staging: Hoelderlinstr. 1 trug die Reihe von
     Musterstrasse 12, Am Markt 9 die von Westerfeldstr. 140). Die Reihe
     traegt jetzt die Kennung ihres Objekts. */
  State.taxTimeline = timelineVoll;
  State.taxTimelineKey = window._currentObjKey || null;
  try {
    if (window._currentObjKey && Array.isArray(timelineVoll) && typeof window._scheduleTaxSnapshotPost === 'function') {
      var _wkSnap = {};
      timelineVoll.forEach(function(t) {
        if (t && typeof t.year === 'number' && typeof t.immoResult === 'number') {
          _wkSnap[String(t.year)] = Math.round(t.immoResult);
        }
      });
      if (Object.keys(_wkSnap).length > 0) {
        window._scheduleTaxSnapshotPost(_wkSnap);
      }
    }
  } catch (e) { console.warn('[V279] timeline snapshot error:', e); }

  /* v814-C: bei GmbH/UG -> KSt-Jahresverlauf der Gesellschaft statt ESt-Erstattung */
  var _tlCorp = false, _tlRate = null;
  try {
    var _th = document.getElementById('halter'); var _thid = _th ? _th.value : 'privat';
    if (window.DealPilotMandanten && DealPilotMandanten.get) {
      var _tm = DealPilotMandanten.get(_thid);
      _tlCorp = !!(_tm && DealPilotMandanten.isCorp && DealPilotMandanten.isCorp(_tm.rechtsform));
      if (_tlCorp && DealPilotMandanten.effRate) _tlRate = DealPilotMandanten.effRate(_thid);
    }
  } catch (_e) {}
  var _tlHdr = document.getElementById('tax-timeline-header');
  if (_tlCorp && _tlRate != null) {
    if (_tlHdr) _tlHdr.innerHTML = '<span class="ct-ico"><svg width="22" height="22"><use href="#i-calendar"/></svg></span>K&ouml;rperschaftsteuer-Verlauf der Gesellschaft';
    try { var _stvK = document.getElementById('tax-verlauf-chart'); if (_stvK) _stvK.innerHTML = ''; var _gxK = document.getElementById('tax-gx-verlauf'); if (_gxK) _gxK.style.display = 'none'; } catch (_e2) {}   /* v2544: die ESt-Grafik gilt nicht für die Gesellschaft */
    var _activeY = State._taxDisplayYear || new Date().getFullYear();
    var chtml = '<div class="tax-tl-grid">';
    var sumKst = 0;
    /* v2891: KSt je Jahr nach Verlustvortrag aus den Vorjahren */
    var _kstTl = _kstMitVortrag(timeline.map(function (t) { return { jahr: t.year, erg: t.immoResult, entgelte: t.zinsen }; }), _tlRate);
    /* v3685 · Pruefbericht 18.11.2026 (7.4/7.5, G-05, T29): GESPEICHERT wurde je Jahr weiter die
       private ESt-Differenz aus _computeYearTotal (Tax.calcImmoTaxImpact) - die Steuer-Mappe druckte sie
       als „Ertragsteuer der Gesellschaft“ (Ravensberger 2026: -4.083 € bei 47 % statt KSt 0 und
       Verlustvortrag). Jetzt traegt die gespeicherte Reihe (State.taxTimeline, ganze Haltedauer)
       dieselbe Steuer wie diese Anzeige: KSt + Soli + GewSt nach Verlustvortrag, nie eine Erstattung. */
    try {
      var _kstVoll = _kstMitVortrag(timelineVoll.map(function (t) { return { jahr: t.year, erg: t.immoResult, entgelte: t.zinsen }; }), _tlRate);
      timelineVoll.forEach(function (t, _vi) { if (_kstVoll[_vi]) { t.taxDelta = _kstVoll[_vi].kst; t.refund = 0; t.gesellschaft = true; } });
    } catch (_eV) {}
    timeline.forEach(function(t, _ti){
      var kst = _kstTl[_ti].kst;
      var _gzT = _dpGesJahr(t.year); if (_gzT) kst = _gzT.steuer;   /* v3701 · G-05 */
      sumKst += kst;
      var hasKst = kst > 0.5;
      var color = hasKst ? 'var(--red)' : 'var(--green)';
      var bg = hasKst ? 'rgba(201,76,76,0.1)' : 'rgba(42,154,90,0.1)';
      var isA = (t.year === _activeY);
      var aStyle = isA ? ';outline:2px solid var(--gold,#C9A84C);outline-offset:1px;box-shadow:0 2px 8px rgba(201,168,76,0.3)' : '';
      chtml += '<div class="tax-tl-bar tax-tl-clickable" style="background:' + bg + ';border-left-color:' + color + ';cursor:pointer;transition:all 0.15s' + aStyle + '" '
        + 'onclick="if(typeof renderTaxModule===&quot;function&quot;){renderTaxModule(' + t.year + ');var b=document.getElementById(&quot;tax-result-box&quot;);if(b)b.scrollIntoView({behavior:&quot;smooth&quot;,block:&quot;center&quot;});}" '
        + 'title="Klick: Berechnung für ' + t.year + ' anzeigen">'
        + '<div class="tax-tl-year">' + t.year + '</div>'
        + '<div class="tax-tl-amount" style="color:' + color + '">' + (hasKst ? '&minus;' + Math.round(kst).toLocaleString('de-DE') + ' &euro;' : '0 &euro;') + '</div>'
        /* v3042 · „Körperschaftsteuer" (18 Versalien) ragte über die 85-px-Kachel - Marcel 29.10.2026 */
        + '<div class="tax-tl-label">' + (hasKst ? 'KSt' : 'keine KSt') + '</div>'
        + '</div>';
    });
    chtml += '</div>';
    chtml += '<div class="tax-tl-total"><span>Summe KSt &uuml;ber ' + timeline.length + ' Jahre:</span>'
      + '<span style="color:var(--red);font-weight:700;font-size:18px">' + (sumKst > 0.5 ? '&minus;' + Math.round(sumKst).toLocaleString('de-DE') + ' &euro;' : '0 &euro;') + '</span></div>';
    box.innerHTML = chtml;
    return;
  } else if (_tlHdr) {
    _tlHdr.innerHTML = '<span class="ct-ico"><svg width="22" height="22"><use href="#i-calendar"/></svg></span>Steuerverlauf dieses Objekts &middot; wann es steuerlich positiv wird';
  }
  /* v2544 · DIE GRAFIK MIT WENDEPUNKT über der Kärtchen-Reihe (steuer-verlauf.js;
     Marcel 20.10.2026: „wann ein Objekt ins Positive läuft und man Steuern zahlen
     müsste – das ist der Punkt, wo ich investiere"). Dieselben Jahreswerte
     (_computeYearTotal), über die ganze Haltedauer. */
  try {
    var _stvH = document.getElementById('tax-verlauf-chart');
    if (!_stvH && box.parentNode) {
      _stvH = document.createElement('div'); _stvH.id = 'tax-verlauf-chart';
      var _vor = box.previousElementSibling && /\bhint\b/.test(box.previousElementSibling.className || '') ? box.previousElementSibling : box;
      box.parentNode.insertBefore(_stvH, _vor);
    }
    /* v3257 · im Reiter Steuer ist das Diagramm einklappbar, standardmäßig zu (steuer-verlauf.js) */
    if (_stvH) _stvH.setAttribute('data-dp-stv-klappbar', '1');
    /* v5120 GG6 · Marcel 26.11.2026: EINE Grafik im Reiter Steuer. Ist die Cockpit-Grafik frei, zeigt sie alles (Säulen je Jahr,
       Wendepunkt, Zinsbindung, § 23, Summen) und der alte Steuerverlauf bleibt leer. Sonst wie bisher. */
    var _gxFrei = !!(window.DpGrafikenPremium && DpGrafikenPremium.steuerVerlauf && DpGrafikenPremium.frei && DpGrafikenPremium.frei());
    if (_stvH && _gxFrei) { _stvH.innerHTML = ''; _stvH.style.display = 'none'; }
    else if (_stvH && window.DpSteuerVerlauf) { _stvH.style.display = ''; window.DpSteuerVerlauf.mount(_stvH); }
    /* v4570 · Marcel 24.11.2026: „im Objektcockpit unter Steuer haben wir ein Diagramm Verlauf mit Steuern. Vielleicht können
       wir dieses nehmen und auch im Tab Steuern reinpacken … einheitlich“. Dieselbe Karte (grafiken-premium.js, State.cfRows)
       über dem Steuerverlauf. Gemessen Westerfeldstr. 146: alle 20 Jahre Ergebnis V+V und Erstattung/Steuer gleich wie hier
       (_computeYearTotal gegen zve_steuer und cfns_y − cfop_y, Abweichung 0 €). */
    if (_stvH && _stvH.parentNode && window.DpGrafikenPremium && DpGrafikenPremium.steuerVerlauf && DpGrafikenPremium.frei && DpGrafikenPremium.frei()) {
      var _gxS = document.getElementById('tax-gx-verlauf');
      if (!_gxS) { _gxS = document.createElement('div'); _gxS.id = 'tax-gx-verlauf'; _gxS.style.margin = '0 0 16px'; _stvH.parentNode.insertBefore(_gxS, _stvH); }
      DpGrafikenPremium.steuerVerlauf(_gxS, { voll: true });
    }
  } catch (_stvE) {}
  // Render as visual timeline
  var html = '<div class="tax-tl-grid">';
  /* V270-cardClick: Klickbare Cards → laden Berechnung in Steuermodul oben */
  var _activeYear = State._taxDisplayYear || new Date().getFullYear();
  timeline.forEach(function(t) {
    var positive = t.refund > 0;
    var color = positive ? 'var(--green)' : 'var(--red)';
    var bgcolor = positive ? 'rgba(42,154,90,0.1)' : 'rgba(201,76,76,0.1)';
    var sign = positive ? '+' : '';
    var isActive = (t.year === _activeYear);
    var activeStyle = isActive
      ? ';outline:2px solid var(--gold,#C9A84C);outline-offset:1px;box-shadow:0 2px 8px rgba(201,168,76,0.3)'
      : '';
    html += '<div class="tax-tl-bar tax-tl-clickable" ' +
      'style="background:' + bgcolor + ';border-left-color:' + color + ';cursor:pointer;transition:all 0.15s' + activeStyle + '" ' +
      'onclick="if(typeof renderTaxModule===\'function\'){renderTaxModule(' + t.year + ');var b=document.getElementById(\'tax-result-box\');if(b)b.scrollIntoView({behavior:\'smooth\',block:\'center\'});}" ' +
      'title="Klick: Berechnung für ' + t.year + ' anzeigen">' +
      '<div class="tax-tl-year">' + t.year + '</div>' +
      '<div class="tax-tl-amount" style="color:' + color + '">' +
        sign + Math.round(Math.abs(t.refund)).toLocaleString('de-DE') + ' €' +
      '</div>' +
      '<div class="tax-tl-label">' + (positive ? 'Erstattung' : 'Nachzahlung') + '</div>' +
      /* v3060 · Marcel 02.11.2026: „wie verhält sich dieses Objekt steuerlich und was
         macht es jedes Jahr an Verlust oder Gewinn und welche Erstattung oder
         Nachzahlung habe ich". Der Betrag oben war schon die Wirkung DIESES Objekts
         (Steuer ohne − mit, auf zvE + Saldo der vorher gekauften Objekte); jetzt
         steht das V+V-Ergebnis des Objekts darunter. */
      /* v3186 · Marcel 05.11.2026: die V+V-Zeile raus - Erstattung bzw. Nachzahlung reicht */
    '</div>';
  });
  html += '</div>';

  html += _dpAhkWarnung(timelineVoll);

  // Total
  var totalRefund = timeline.reduce(function(s, t) { return s + t.refund; }, 0);
  html += '<div class="tax-tl-total">' +
    '<span>Summe dieses Objekts über ' + timeline.length + ' Jahre:</span>' +
    '<span style="color:' + (totalRefund >= 0 ? 'var(--green)' : 'var(--red)') + ';font-weight:700;font-size:18px">' +
      (Math.round(totalRefund) > 0 ? '+' : '') + (Math.round(totalRefund) || 0).toLocaleString('de-DE') + ' €' +
    '</span>' +
  '</div>';

  box.innerHTML = html;

  /* v2890: State.taxTimeline und der Snapshot stehen jetzt oben, vor dem
     GmbH-Zweig. */
}

// Hook into existing renderTaxModule
/* v2239 · Ohne zvE rechnete der Steuer-Reiter still mit 65.891 EUR nach
   Tarif, die Kennzahlen dagegen linear mit dem Grenzsteuersatz aus Feld
   `grenz` (aus den Einstellungen). Bei 40,45 % fiel das nicht auf - genau
   dort liegt 65.891 EUR. Bei jedem anderen Satz zeigten beide Stellen fuer
   dasselbe Objekt eine andere Steuerwirkung. Jetzt: das zvE, dessen
   Grenzsteuersatz dem eingestellten entspricht (Suche ueber den Tarif). */
window._dpZveErsatz = function () {
  var g = NaN;
  try { g = parseDe((document.getElementById('grenz') || {}).value); } catch (e) {}
  if (!(g > 0)) return 65891;
  var ziel = g / 100, lo = 12000, hi = 280000;
  /* v2891: der eingestellte Satz ist die GANZE Last (wie die Automatik) */
  if (Tax.grenzsatzGesamt(hi) < ziel) return hi;
  if (Tax.grenzsatzGesamt(lo) > ziel) return lo;
  for (var i = 0; i < 40; i++) {
    var m = (lo + hi) / 2;
    if (Tax.grenzsatzGesamt(m) < ziel) lo = m; else hi = m;
  }
  return Math.round(hi);
};
var _origRenderTax = renderTaxModule;
renderTaxModule = function(year) { /* V270.1-hook-passthrough */
  _origRenderTax(year);
  renderTaxTimeline();
};

// ═══════════════════════════════════════════════════
// YEARLY TAX FORM (Steuerformular pro Jahr)
// Quick-Modus default + Detail-Modus per Toggle
// App rechnet als Vorschlag, User kann pro Jahr überschreiben
// ═══════════════════════════════════════════════════

// State for yearly overrides: { year: { field: value, ... } }
if (typeof window._taxYearlyOverrides === 'undefined') {
  window._taxYearlyOverrides = {};
}

function _yearKey(year) { return 'y' + year; }

function _getYearOverride(year, field) {
  var key = _yearKey(year);
  var entry = window._taxYearlyOverrides[key];
  if (!entry) return undefined;
  return entry[field];
}

function _setYearOverride(year, field, value) {
  var key = _yearKey(year);
  if (!window._taxYearlyOverrides[key]) window._taxYearlyOverrides[key] = {};
  if (value === '' || value == null || isNaN(value)) {
    delete window._taxYearlyOverrides[key][field];
  } else {
    window._taxYearlyOverrides[key][field] = parseFloat(value);
  }
}

/**
 * Compute the auto-suggestion for a given year (from cfRows + AfA + base income).
 * Returns: { year, einnahmen_km, einnahmen_nk, schuldzinsen, kontofuehrung, bereitstellung,
 *   notar_grundschuld, vermittlung, finanz_sonst, nk_umlf, nk_n_umlf, betr_sonst,
 *   hausverwaltung, steuerber, porto, verw_sonst, fahrtkosten, verpflegung, hotel,
 *   inserat, gericht, telefon, sonst_kosten, afa, sonst_bewegl_wg }
 */
/* ═══ v3380 · DAS ANSCHAFFUNGSJAHR ZAEHLT AUCH FUER INVENTAR UND ANSCHAFFUNGSNAHE HK NUR ANTEILIG ═══
   § 7 Abs. 1 Satz 4 EStG: im Jahr der Anschaffung vermindert sich die AfA um ein Zwoelftel fuer
   jeden vollen Monat vor dem Monat der Anschaffung. Die Gebaeude-AfA tat das seit v268/v2891
   (State._afaSeriesNormal, Engine mit `ersterAnteil`); Inventar (Kueche, Moebel) und
   anschaffungsnahe Herstellungskosten (Teil der Gebaeude-AHK, laufen mit dessen Satz) rechneten
   im Kaufjahr das VOLLE Jahr. Gemessen 14.11.2026 an der echten tax.js, Kauf 01.10.2026:
   Inventar 10.000 EUR auf 10 Jahre -> 1.000 statt 250 EUR, anschaffungsnahe HK 20.000 EUR zu 2 %
   -> 400 statt 100 EUR. Der gekuerzte Teil geht nicht verloren: das Jahr nach dem letzten vollen
   Jahr nimmt den Rest (wie linearSeries in afa-engine.js).
   `teiljahr` setzen alle Kalenderjahr-Aufrufer in tax.js. calc.js ruft _computeAutoForYear(0, …)
   fuer das eingeschwungene VOLLE erste Jahr (Score, Kacheln) und gibt den Parameter nicht mit -
   dort bleibt es beim vollen Jahresbetrag, bitgleich zu vorher. Erhaltungsaufwand kennt keine
   Zeitanteiligkeit (Abfluss, § 11 Abs. 2 EStG). */
function _dpErstjahrAnteil() {
  try {
    var A = window.DealPilotAnteilig;
    if (!A || typeof A.getRelevantDate !== 'function' || typeof A.startFactorMonths !== 'function') return 1;
    var rd = A.getRelevantDate();
    if (!rd) return 1;
    var f = A.startFactorMonths(rd, parseInt(String(rd).slice(0, 4), 10));
    return (f > 0 && f < 1) ? f : 1;
  } catch (e) { return 1; }
}
/* Betrag eines linear verteilten Gesamtbetrags im Jahr `idx` (0 = Anschaffungsjahr mit Anteil f1). */
function _dpLinearImJahr(gesamt, jahresBetrag, idx, f1) {
  if (!(gesamt > 0) || !(jahresBetrag > 0) || !(idx >= 0)) return 0;
  var f = (f1 > 0 && f1 < 1) ? f1 : 1;
  var vorher = idx === 0 ? 0 : jahresBetrag * f + jahresBetrag * (idx - 1);
  var dies = idx === 0 ? jahresBetrag * f : jahresBetrag;
  return Math.max(0, Math.min(dies, gesamt - vorher));
}
window._dpLinearImJahr = _dpLinearImJahr;

function _computeAutoForYear(yearIdx, year, teiljahr) {
  // yearIdx is 0-based index into State.cfRows (year 1 = idx 0)
  var row = (State.cfRows && State.cfRows[yearIdx]) ? State.cfRows[yearIdx] : null;
  var _f1 = teiljahr ? _dpErstjahrAnteil() : 1;   /* v3380 */

  // V112 BUG-FIX: kpis.afa enthält Gebäude-AfA + Küche-AfA. Aber im Steuerformular pro Jahr
  //   ist Feld 5 "AfA Gebäude" (sollte NUR Gebäude sein), und Feld 6 "AfA bewegliche
  //   Wirtschaftsgüter" enthält separat die Küche/Möblierung. Vorher wurde die Küche in
  //   beiden Feldern aufgeführt → doppelt steuerlich abgesetzt.
  //   Fix: afa-Feld auf reine Gebäude-AfA reduzieren, Küche-AfA in sonst_bewegl_wg aufnehmen.
  var afaBd = (State._afaBreakdown) ? State._afaBreakdown : null;
  var afaGesamt = State.kpis ? (State.kpis.afa || 0) : 0;
  var afaKueche = (afaBd && afaBd.kueche) ? afaBd.kueche : 0;
  // V227: Jahresgenaue Gebäude-AfA (degressive AfA fällt jedes Jahr, § 7b wirkt nur J. 1-4)
  // Fallback auf Jahr-1-Wert wenn Series nicht verfügbar (z.B. wenn Engine noch nicht initialisiert)
  var afaGebaeude;
  var afaSonder7bJahr = 0;
  if (State._afaSeriesNormal && State._afaSeriesNormal.length > yearIdx) {
    afaGebaeude = State._afaSeriesNormal[yearIdx];
    afaSonder7bJahr = (State._afaSeriesSonder && State._afaSeriesSonder[yearIdx]) || 0;
  } else {
    afaGebaeude = afaBd && (afaBd.gebaeude != null) ? afaBd.gebaeude : (afaGesamt - afaKueche);
  }
  /* v3800b · Zuschuesse aus oeffentlichen Mitteln zu den Anschaffungs-/Herstellungskosten des Gebaeudes
     (Anlage V Zeile 89) mindern die AfA-Bemessungsgrundlage (R 21.5 Abs. 1 EStR, ELSTER-Hilfe Anlage V 2025
     zu Zeile 89), ab dem Jahr der Bewilligung: die Gebaeude-AfA faellt im Verhaeltnis Zuschuss zu
     Bemessungsgrundlage (bei linearer AfA genau Zuschuss x Satz). Ohne Eintrag Faktor 1, bitgleich. */
  var _avZuF = 1;
  try {
    var _avZuS = 0, _avO = window._taxYearlyOverrides || {};
    Object.keys(_avO).forEach(function (k) { var j = parseInt(String(k).slice(1), 10); if (j <= year && _avO[k] && Number(_avO[k].av_zuschuss_ahk) > 0) _avZuS += Number(_avO[k].av_zuschuss_ahk); });
    var _avGeb = (State._afaStempel && Number(State._afaStempel.geb)) || 0;
    if (_avZuS > 0 && _avGeb > 0) _avZuF = Math.max(0, 1 - _avZuS / _avGeb);
  } catch (_eZu) {}
  if (_avZuF !== 1) afaGebaeude *= _avZuF;

  // V31/V32: Sanierung + Möblierung steuerlich korrekt verteilen
  // ───────────────────────────────────────────────────────
  var kp_inp = parseDe((document.getElementById('kp') || {}).value) || 0;
  var san_inp = parseDe((document.getElementById('san') || {}).value) || 0;
  var moebl_inp = parseDe((document.getElementById('moebl') || {}).value) || 0;

  // V32: User-Toggles aus Investition-Tab
  var sanActive = (document.getElementById('san_tax_active') || {}).checked !== false;
  /* v2261 · Der Haken „In Steuer-Werbungskosten übernehmen" der Inventar-Box
     (#inv_tax_active) wirkte nicht dauerhaft: gelesen wurde #moebl_tax_active,
     ein VERSTECKTES Textfeld. storage.js sichert davon den Wert (leer), nicht
     den Haken - nach dem Laden war das Inventar immer „nicht übernehmen".
     Das sichtbare Kästchen wird gespeichert und ist die Wahrheit. */
  var _invCb = document.getElementById('inv_tax_active');
  var moeblActive = _invCb
    ? (!!_invCb.checked || (document.getElementById('moebl_tax_active') || {}).checked === true)
    : ((document.getElementById('moebl_tax_active') || {}).checked !== false);
  var sanYearsChoice = (document.getElementById('san_tax_years') || {}).value || 'auto';
  /* v3268 · § 82b EStDV (Verteilung auf 2-5 Jahre) gilt nur fuer Gebaeude, die NICHT zu
     einem Betriebsvermoegen gehoeren. Bei Halter GmbH/UG ist Erhaltungsaufwand sofort
     Betriebsausgabe - die Verteilung wird nicht angeboten und nicht gerechnet. */
  var _ohne82b = false;
  try { _ohne82b = !!(window.DealPilotMandanten && DealPilotMandanten.istKoerperschaft && DealPilotMandanten.istKoerperschaft((document.getElementById('halter') || {}).value || 'privat')); } catch (_e82) {}
  if (_ohne82b && /^[2-5]$/.test(String(sanYearsChoice))) sanYearsChoice = '1';
  try { if (window.State) State._ohne82b = _ohne82b; } catch (_e82b) {}
  try { var _selS = document.getElementById('san_tax_years'); if (_selS && _selS.options) [].forEach.call(_selS.options, function (o) { if (/^[2-5]$/.test(o.value)) { o.disabled = _ohne82b; o.title = _ohne82b ? '§ 82b EStDV gilt nur im Privatvermögen' : ''; } }); } catch (_e82c) {}
  var moeblYearsChoice = parseInt(((document.getElementById('inv_tax_years') || {}).value)
    || (document.getElementById('moebl_tax_years') || {}).value || '10');   /* v2261: sichtbare Auswahl zuerst */

  // SANIERUNG
  // V227: Methode-aware AfA-Satz-Bestimmung für Sanierungs-Laufzeit.
  // Bei degressiv ist der "AfA-Satz" für die Nutzungsdauer-Logik anders:
  //   linear 2.0% → 50 Jahre Nutzungsdauer
  //   linear 2.5% → 40 J.
  //   linear 3.0% → 33 J. (Wohnzwecke ab 2023, Neubau)
  //   degressiv 5%  → effektive Nutzungsdauer ist 33 J. (Neubau, Wohnbau)
  var afa_sel_val = (document.getElementById('afa_satz') || {}).value || '2.0';
  var afa_parsed_for_san = (window.Afa && Afa.parseSelectValue) ? Afa.parseSelectValue(afa_sel_val) : { methode: 'linear', satzPct: parseDe(afa_sel_val) || 2 };
  var afa_satz_pct = afa_parsed_for_san.satzPct;
  // Effektive Nutzungsdauer für anschaffungsnahe HK:
  /* v3006b · KEIN RUNDEN DES KEHRWERTS. Anschaffungsnahe HK sind Herstellungskosten des
     Gebaeudes und laufen mit dessen Satz (§ 7 Abs. 4 EStG). Bis v3006a stand hier
     Math.round(100 / Satz): bei 3 % 33 Jahre, also 3,03 % im Jahr - 60.000 € gaben
     1.818,18 statt 1.800 € und waren nach 33 Jahren zu Ende statt nach 33 1/3.
     Jetzt: Jahresbetrag = Betrag x Satz, das letzte Jahr nimmt den Rest
     (3 %: 33 volle Jahre, im 34. Jahr 1 %). 2 % und 2,5 % gehen glatt auf (50/40).
     Degressiv: weiter die Naeherung mit 3 % linear (bis v3006a: 33 Jahre). */
  var afa_satz_eff = (afa_parsed_for_san.methode === 'linear' && afa_satz_pct > 0) ? afa_satz_pct : 3.0;
  var afa_nd_exakt = 100 / afa_satz_eff;                       /* 33,33 / 40 / 50 */
  var afa_nutzungsdauer = Math.ceil(afa_nd_exakt - 1e-9);      /* Jahre mit Abschreibung */
  /* v2890 · DIE 15-%-GRENZE AUS DERSELBEN RECHNUNG WIE IM TAB INVESTITION.
     Hier stand `kp × 0,15`, verglichen mit dem Bruttobetrag. calc.js rechnet
     seit v1261 richtig (§ 6 Abs. 1 Nr. 1a EStG): 15 % der Gebaeude-
     Anschaffungskosten inklusive anteiliger Nebenkosten, verglichen OHNE
     Umsatzsteuer. Gemessen: Kaufpreis 300.000, Gebaeude 60 %, NK 30.000 ->
     Grenze 29.700 netto. 40.000 brutto sind dort anschaffungsnah (AfA ueber
     die Nutzungsdauer), hier wurden sie als Erhaltungsaufwand auf 5 Jahre
     verteilt - 8.000 statt rund 800 EUR Werbungskosten im Jahr.
     Die Grenze kommt aus State._ahk.sanLimit (calc.js); fehlt sie (erste
     Rechnung vor calc), bleibt der alte Naeherungswert. */
  var sanGrenze15 = (window.State && State._ahk && isFinite(State._ahk.sanLimit) && State._ahk.sanLimit > 0)
    ? State._ahk.sanLimit : kp_inp * 0.15;
  var _sanUstT = (document.getElementById('san_ust') || {}).value || 'brutto';
  var san_netto = (_sanUstT === 'netto') ? san_inp : (san_inp / 1.19);
  /* v3214 · N137 · W-15: geplante Sanierungen späterer Jahre (sanierung-plan.js). Erhaltung in den
     drei Jahren nach der Anschaffung zählt zur 15-%-Grenze mit #san (netto). Ohne Liste ist _spCtx
     ohne Wirkung: steuerJahr() liefert 0, fensterNetto 0 - die Rechnung bleibt bitgleich. */
  var _spCtx = { grenze: sanGrenze15, sanNetto: san_netto, ust: _sanUstT, afaSatz: afa_satz_eff, ohne82b: _ohne82b };   /* v3268 */
  var _sp = (window.DpSanierungPlan && typeof DpSanierungPlan.steuerJahr === 'function')
    ? DpSanierungPlan.steuerJahr(year, _spCtx) : { erh: 0, anah: 0, afa: 0, wg: 0, fensterNetto: 0 };
  var sanAnschaffungsnah, sanLaufzeit, sanAfaJaehrlich;

  if (!sanActive) {
    sanAnschaffungsnah = false;
    sanLaufzeit = 0;
    sanAfaJaehrlich = 0;
  } else if (sanYearsChoice === 'auto') {
    // Automatik: 15%-Regel (netto gegen die Grenze, abgezogen wird brutto)
    sanAnschaffungsnah = (san_netto + (_sp.fensterNetto || 0)) > sanGrenze15;   /* v3214: + Erhaltung im 3-Jahres-Fenster */
    /* v2891: unter der Grenze ist der SOFORTABZUG der gesetzliche Normalfall
       (§ 11 Abs. 2 EStG). Die Verteilung auf 2-5 Jahre (§ 82b EStDV) ist ein
       Wahlrecht und steht in der Auswahl daneben - bis v2890 verteilte die
       Automatik stillschweigend auf 5 Jahre. */
    sanLaufzeit = sanAnschaffungsnah ? afa_nutzungsdauer : 1;
    sanAfaJaehrlich = sanAnschaffungsnah ? (san_inp * afa_satz_eff / 100) : san_inp;   /* v3006b */
  } else if (sanYearsChoice === '50') {
    // Manuell: anschaffungsnah, also Gebäude-AfA-Nutzungsdauer
    sanAnschaffungsnah = true;
    sanLaufzeit = afa_nutzungsdauer;
    sanAfaJaehrlich = san_inp * afa_satz_eff / 100;   /* v3006b */
  } else if ((san_netto + (_sp.fensterNetto || 0)) > sanGrenze15) {
    /* v4070 · Marcel 23.11.2026 „werden die Erhaltungsaufwendungen tatsächlich richtig aufgeteilt?“ Nein,
       nicht in diesem Fall: über der 15-%-Grenze sind die Kosten anschaffungsnahe Herstellungskosten
       (§ 6 Abs. 1 Nr. 1a EStG), das ist kein Wahlrecht. Bis v4069 verteilte eine feste Wahl (1 bis 5 Jahre)
       sie trotzdem als Erhaltung, während die Ampel im Reiter Investition „anschaffungsnahe HK“ sagte.
       Jetzt rechnet die Steuer wie die Ampel. */
    sanAnschaffungsnah = true;
    sanLaufzeit = afa_nutzungsdauer;
    sanAfaJaehrlich = san_inp * afa_satz_eff / 100;
  } else {
    // Manuell: feste Jahresanzahl als Erhaltungsaufwand
    sanAnschaffungsnah = false;
    sanLaufzeit = parseInt(sanYearsChoice);
    sanAfaJaehrlich = san_inp / sanLaufzeit;
  }
  /* v3006b: das letzte Jahr nimmt nur den Rest (bei 3 %: 1 % im 34. Jahr) */
  /* v3380: anschaffungsnah = Gebaeude-AHK -> im Kaufjahr monatsanteilig, Rest am Ende; Erhaltung wie bisher */
  var sanThisYear = sanAnschaffungsnah
    ? (sanLaufzeit > 0 ? _dpLinearImJahr(san_inp, sanAfaJaehrlich, yearIdx, _f1) : 0)
    : ((sanLaufzeit > 0 && yearIdx < sanLaufzeit)
        ? Math.max(0, Math.min(sanAfaJaehrlich, san_inp - sanAfaJaehrlich * yearIdx)) : 0);

  // MÖBLIERUNG
  var moeblLaufzeit = moeblYearsChoice;
  /* v3006b · Das Inventar traegt seinen Anteil an den Erwerbsnebenkosten (Verteilung im
     Verhaeltnis der Kaufpreisanteile, DealKpis.gebaeudeAhk). Bis v3006a lag dieser Anteil
     in Gebaeude und Boden, und die Inventar-AfA lief auf dem nackten Betrag. */
  /* v3006c: je Euro Inventar ohne Grunderwerbsteuer (die faellt aufs Inventar nicht an) */
  var _nkQ = (window.State && State._ahk && isFinite(State._ahk.nkInvQuote)) ? State._ahk.nkInvQuote
    : ((window.State && State._ahk && isFinite(State._ahk.nkQuote)) ? State._ahk.nkQuote : 0);
  var moeblBasis = moebl_inp * (1 + _nkQ);
  var moeblPerYear = moeblActive ? (moeblBasis / moeblLaufzeit) : 0;
  /* v3380: im Kaufjahr monatsanteilig (§ 7 Abs. 1 Satz 4 EStG), das Jahr nach dem letzten vollen nimmt den Rest */
  var moeblThisYear = (moeblActive && moeblLaufzeit > 0) ? _dpLinearImJahr(moeblBasis, moeblPerYear, yearIdx, _f1) : 0;

  // Einnahmen: Nettokaltmiete + zusätzliche Einnahmen (z.B. Stellplatz, Garage)
  var nkm_m = parseDe((document.getElementById('nkm') || {}).value) || 0;
  var ze_m = parseDe((document.getElementById('ze') || {}).value) || 0;
  var mstg = (parseDe((document.getElementById('mietstg') || {}).value) || 1.5) / 100;
  // V23: Detail-Modus der Mietentwicklung nutzt eine Treppen-Funktion statt Compound %.
  // Wenn das Modul nicht geladen ist (Legacy-Fallback), wird mstg compound verwendet.
  var _mFac = (window.MietEntwicklung && typeof MietEntwicklung.factor === 'function')
              ? function(y){ return MietEntwicklung.factor(y); }
              : function(y){ return Math.pow(1 + mstg, y); };
  // Toggle: Erhöhung gilt nur für Nettokaltmiete (Default) ODER auch zE.
  var meIncludeZE = (window.MietEntwicklung && typeof MietEntwicklung.appliesToZE === 'function')
                    ? MietEntwicklung.appliesToZE() : false;
  // Kaltmiete (NKM) wächst mit Faktor; zE wächst je nach Toggle mit oder ohne
  var einnahmen_nkm = nkm_m * 12 * _mFac(yearIdx);
  var einnahmen_ze  = ze_m  * 12 * (meIncludeZE ? _mFac(yearIdx) : 1.0);
  var einnahmen_km = einnahmen_nkm + einnahmen_ze;

  // Umlagefähige Nebenkosten — wachsen mit Kostensteigerung (kstg), nicht mit Mietsteigerung.
  // V23-Fix: vorher wurden hier mistg verwendet, das ist konzeptionell falsch
  // (umlagefähige NK sind keine Mieteinnahme, sondern durchlaufender Posten).
  var nk_umlf_m = parseDe((document.getElementById('umlagef') || {}).value) || 0;
  var kstg = (parseDe((document.getElementById('kostenstg') || {}).value) || 1.0) / 100;
  var einnahmen_nk = nk_umlf_m * 12 * Math.pow(1 + kstg, yearIdx);

  // ═══════════════════════════════════════════════════════════════
  // V269c1-einnahmen-y1: Einnahmen Jahr 1 anteilig nach WU
  // Konsistent zu cfRows (V269c) — gleicher wuFactor.
  // Wirkt nur bei yearIdx === 0 UND WU mitten im Jahr.
  // ═══════════════════════════════════════════════════════════════
  if (yearIdx === 0 && typeof window.DealPilotAnteilig === 'object'
      && typeof window.DealPilotAnteilig.getWuMonths === 'function') {
    try {
      var _v269c1_wuMonths = window.DealPilotAnteilig.getWuMonths(year);
      if (typeof _v269c1_wuMonths === 'number' && _v269c1_wuMonths >= 0 && _v269c1_wuMonths < 12) {
        var _v269c1_factor = _v269c1_wuMonths / 12;
        einnahmen_nkm *= _v269c1_factor;
        einnahmen_ze  *= _v269c1_factor;
        einnahmen_km  = einnahmen_nkm + einnahmen_ze;
        einnahmen_nk  *= _v269c1_factor;
      }
    } catch(_v269c1_e) {
      console.warn('[V269c.1] Einnahmen Y1-Anteil:', _v269c1_e.message);
    }
  }

  // Schuldzinsen aus cfRows
  var schuldzinsen = row ? (row.zy || 0) : 0;
  /* v3992 · F6 Disagio (Damnum, gehoert zu den Schuldzinsen, Zeile 48) und Bereitstellungszinsen dieses Jahres
     aus calc.js (js/finanzierungskosten.js). Ohne Eingabe 0. */
  var _fkDisagio = row && row.fk_disagio_y > 0 ? row.fk_disagio_y : 0, _fkBz = row && row.fk_bz_y > 0 ? row.fk_bz_y : 0;
  schuldzinsen += _fkDisagio;
  /* ═══ v1898 · DIE BEWIRTSCHAFTUNG KOMMT AUS DEM RECHENKERN ═════════════
   *
   * Hier stand bis zum 06.10.2026 eine SCHAETZUNG:
   *
   *     bwk_total = row.bwk_y              // ul + nul, die GESAMT-BWK
   *     nk_n_umlf    = bwk_total * 0.30
   *     hausverwaltung = bwk_total * 0.20
   *     betr_sonst   = bwk_total * 0.05    // zusammen 55 %
   *
   * Zwei Dinge waren daran falsch, und das zweite ist das teurere:
   *
   * 1 · Die 55 % liefen auf die GESAMT-BWK, also auch auf den
   *     UMLAGEFAEHIGEN Teil. Der steht aber schon als `nk_umlf` in der
   *     Werbungskostensumme (und als `einnahmen_nk` dagegen) — der
   *     durchlaufende Posten, den der Kommentar an der Summenformel
   *     ausdruecklich so beschreibt. 55 % des umlagefaehigen Teils wurden
   *     damit ein ZWEITES Mal abgezogen. Gemessen am Objekt d65ed5cb
   *     (Staging): ul = 1.681 EUR, davon 55 % = 924,55 EUR zusaetzlich.
   *     Marcel am 06.10.2026 zu Punkt zwei der Liste: „da musst du
   *     schauen, was jetzt passt. Also doppelt gezaehlt werden soll das
   *     nicht."
   *
   * 2 · Es war eine Schaetzung, obwohl die echte Zahl zwei Felder weiter
   *     liegt. `cfRows` fuehrt je Jahr `bwk_st_y` — die nicht
   *     umlagefaehige Bewirtschaftung dieses Jahres OHNE
   *     Mietausfallwagnis, gebildet vom Rechenkern in calc.js und mit der
   *     Kostensteigerung fortgeschrieben. Genau das ist der Betrag, den
   *     § 9 EStG abziehen laesst.
   *
   * RUECKFALL: aeltere `cfRows` (vor v1898) kennen `bwk_st_y` nicht. Dann
   * gilt `bwk_cf_y` — die nicht umlagefaehige BWK MIT Wagnis, immer noch
   * naeher an der Wahrheit als 55 % der Gesamtsumme. Geprueft wird auf
   * ABWESENHEIT, nicht auf Wahrheitswert: eine Bewirtschaftung von 0 ist
   * eine Angabe, `undefined` ist keine.
   *
   * KEINE AUFTEILUNG MEHR AUF DREI ZEILEN: der Detail-Modus erfasst den
   * eigenen Hausgeldanteil als EINEN Posten. Welcher Euro darin
   * Verwalterhonorar ist, weiss die App nicht — und eine 20/30/5-Quote
   * waere wieder eine erfundene Zahl. Alles steht deshalb in
   * `nk_n_umlf`; wer es auf die Anlage-V-Zeilen verteilen will, kann die
   * Zeilen ueberschreiben (`_getYearOverride` greift unveraendert). */
  var bwk_total = row ? (row.bwk_y || 0) : 0;
  var betriebskosten_n_umlf = 0;
  if (row && row.bwk_st_y != null && isFinite(row.bwk_st_y)) {
    betriebskosten_n_umlf = row.bwk_st_y;
  } else if (row && row.bwk_cf_y != null && isFinite(row.bwk_cf_y)) {
    betriebskosten_n_umlf = row.bwk_cf_y;
  } else {
    betriebskosten_n_umlf = bwk_total * 0.55;   /* nur ohne cfRows */
  }
  var verwaltung = 0;
  var sonst_bewirt = 0;

  var _autoOut = {
    year: year,
    yearIdx: yearIdx,

    // 1.0 Finanzierungskosten
    schuldzinsen: schuldzinsen,
    /* v1898: war 8 EUR „typisch" — eine erfundene Zahl. In Marcels
       Einstellungen gibt es dafuer keine Pauschale, und die Doktrin sagt:
       wo keine Quelle ist, wird nicht geschaetzt. Das Feld bleibt
       ueberschreibbar, es schlaegt nur nichts mehr vor. (v646 hat
       `steuerber` und `telefon` aus demselben Grund auf 0 gesetzt.) */
    kontofuehrung: 0,
    bereitstellung: _fkBz,   /* v3992 · F6 */
    notar_grundschuld: 0,
    vermittlung: 0,
    finanz_sonst: 0,

    // 2.0 Betriebskosten
    nk_umlf: einnahmen_nk,        // wird gegen Einnahmen verrechnet
    nk_n_umlf: betriebskosten_n_umlf,
    betr_sonst: sonst_bewirt,

    // 3.0 Verwaltungskosten
    hausverwaltung: verwaltung,
    steuerber: 0,  /* v646: kein Auto-Vorschlag */
    porto: 0,      /* v1898: war 5 EUR ohne Quelle — siehe kontofuehrung */
    /* v3511 · Kosten der Kaufpreisaufteilung, wenn das Objekt sie als „sofort abziehbar" fuehrt
       (kpa-kosten.js): Werbungskosten im Kaufjahr. Als Anschaffungsnebenkosten (Vorgabe) laufen sie
       ueber die AfA-Basis (calc.js) und stehen hier nicht. */
    verw_sonst: (function () {
      try {
        if (!window.DpKpaKosten) return 0;
        var k = DpKpaKosten(); if (!(k.sofort > 0)) return 0;
        var kd = String((document.getElementById('kaufdat') || {}).value || '');
        var kj = /^\d{4}/.test(kd) ? parseInt(kd.slice(0, 4), 10) : (typeof _v269_getStartYear === 'function' ? _v269_getStartYear() : null);
        return (kj && Number(year) === kj) ? k.sofort : 0;
      } catch (e) { return 0; }
    })(),

    // 4.0 Sonstige Kosten
    fahrtkosten: 0,
    verpflegung: 0,
    hotel: 0,
    inserat: 0,
    gericht: 0,
    telefon: 0,  /* v646: kein Auto-Vorschlag */
    sonst_kosten: 0,

    // 5.0 AfA Gebäude — V112 reine Gebäude-AfA (ohne Küche)
    // V227: + § 7b Sonder-AfA (wirkt nur in den ersten 4 Jahren)
    /* v1225 · die beiden Summanden bleiben getrennt VERFUEGBAR. Der Unterstrich
       sagt: kein Formularfeld, sondern eine Auskunft ueber die Zusammensetzung
       von `afa`. (v1258: der Satz „_computeYearTotal reicht sie weiter"
       stand hier und war FALSCH — die Funktion baut ihre Werte nur aus
       ihrer `fields`-Liste, und dort stehen die beiden nicht. Behoben in
       _computeYearTotal selbst.) Die Anlage-V-Seite
       braucht sie fuer Zeile 35 gegen Zeile 38. Die Summe oben bleibt exakt
       dieselbe — hier wird nichts umgerechnet. */
    /* v3214 · N137: + AfA auf nachträgliche Herstellungskosten geplanter Sanierungen (ab ihrem Jahr) */
    _afaLinear: afaGebaeude + _sp.afa,
    _afaSonder7b: afaSonder7bJahr,
    afa: afaGebaeude + afaSonder7bJahr + _sp.afa,

    // 6.0 AfA bewegliche Wirtschaftsgüter
    // V31: Möblierung → 10 Jahre AfA
    // V112: + Küche-AfA (vorher fälschlich in afa-Feld → Doppelung)
    /* v3530 · Marcel 16.11.2026: + eigene Wirtschaftsgüter aus „Weitere Sanierungen“ (Küche, Möbel,
       Geräte nach dem Kauf; sanierung-plan.js art 'wirtschaftsgut'): AfA über ihre Nutzungsdauer bzw.
       GWG sofort. Nicht in der 15-%-Grenze, nicht in afa (Gebäude). Ohne solche Einträge + 0. */
    sonst_bewegl_wg: moeblThisYear + afaKueche + (_sp.wg || 0),

    // 6.5 Anschaffungsnahe Herstellkosten / Erhaltungsaufwand
    // V31: Sanierung → je nach 15%-Grenze entweder als anschaffungsnah (AfA) oder als Erhaltungsaufwand (5 Jahre)
    /* v3214 · N137: + geplante Sanierungen dieses Jahres (Erhaltung im Jahr bzw. verteilt; anschaffungsnah über die AfA) */
    anschaffungsnah:    (sanAnschaffungsnah ? sanThisYear : 0) + _sp.anah,
    /* v3686 · aktivierter Betrag der Sanierung (#san, anschaffungsnahe HK) - Auskunft fuer die
       fortgefuehrten AK beim § 23-Gewinn (Ueberfuehrung, Exit). Keine Eingabe, nicht in `fields`. */
    _anahAk: sanAnschaffungsnah ? san_inp : 0,
    erhaltungsaufwand: (!sanAnschaffungsnah ? sanThisYear : 0) + _sp.erh,

    // 7.0 Einnahmen
    einnahmen_km: einnahmen_km,
    einnahmen_nk: einnahmen_nk,

    /* v3800 · Anlage V (js/anlage-v-kern.js). av_garagen: der Teil der zusaetzlichen Einnahmen, der
       auf Stellplatz/Garage, Werbeflaeche und Antenne entfaellt (Reiter Miete, aufteilen) - derselbe
       Jahresbetrag wie einnahmen_ze, nur anteilig. Teil von einnahmen_km, aendert keine Summe. */
    av_garagen: (function () {
      try {
        var Z = window.DpZeAufteilung, t = Z && Z.teile ? Z.teile() : null, sum = t ? (t.stp + t.kueche + t.werb + t.funk + t.sonst) : 0;
        if (t && sum > 0 && einnahmen_ze > 0) return einnahmen_ze * (t.stp + t.werb + t.funk) / sum;
        /* v3800b: ungeteilt, aber das Objekt fuehrt Garagen/Stellplaetze -> ganz Zeile 26 (siehe _zeGarage) */
        var n = function (id) { return parseDe((document.getElementById(id) || {}).value) || 0; };
        return (Z && Z.aufgeteilt && !Z.aufgeteilt() && einnahmen_ze > 0 && (n('garagen') > 0 || n('stellpl_aussen') > 0 || n('stellplatz_miete_monat') > 0)) ? einnahmen_ze : 0;
      } catch (e) { return 0; }
    })(),
    av_wohnflaeche: parseDe((document.getElementById('wfl') || {}).value) || 0,
    /* zusaetzliche Einnahmen ohne Aufteilung (Auskunft fuer die Anlage-V-Seite) */
    _zeUngeteilt: (window.DpZeAufteilung && DpZeAufteilung.aufgeteilt && !DpZeAufteilung.aufgeteilt() && einnahmen_ze > 0) ? einnahmen_ze : 0,
    /* v3800b · Marcel 19.11.2026: Garagen und Stellplaetze gehoeren IMMER in Zeile 26. Sind die zusaetzlichen
       Einnahmen nicht aufgeteilt, das Objekt fuehrt aber Garagen oder Stellplaetze (Reiter Objekt) oder eine
       Stellplatzmiete, gilt der ungeteilte Betrag als Stellplatz/Garage - so liest ihn auch die Aufteilung
       beim Aufklappen (ze-aufteilung.js) und der Marktbericht. */
    _zeGarage: (function () {
      try {
        if (!(window.DpZeAufteilung && DpZeAufteilung.aufgeteilt && !DpZeAufteilung.aufgeteilt() && einnahmen_ze > 0)) return 0;
        var n = function (id) { return parseDe((document.getElementById(id) || {}).value) || 0; };
        return (n('garagen') > 0 || n('stellpl_aussen') > 0 || n('stellplatz_miete_monat') > 0) ? einnahmen_ze : 0;
      } catch (e) { return 0; }
    })(),
    /* v3800b · Gewerbe-Einheiten eines MFH/WGH (mfh-einheiten.js) -> Einnahmen fuer andere Raeume
       (Zeile 18), Anteil an der Nettokaltmiete nach den Ist-Mieten der Einheiten; Einzelangaben je
       Einheit fuer die Zeilen 13/14 und 16/17. Ohne Einheiten: eine Wohnung mit Wohnflaeche. */
    _einheiten: (function () {
      try {
        var d = window._dpMfh, L = (d && Array.isArray(d.einheiten)) ? d.einheiten : [];
        var z = function (x) { var t = parseDe(x); return isFinite(t) ? t : 0; };
        if (L.length) return L.map(function (e, i) { var g = e.art === 'gewerbe'; return { b: (g ? 'Einheit ' : 'Wohnung ') + (e.nr || (i + 1)), q: z(e.wfl), e: e.status === 'leer' ? 0 : z(e.ist), g: g ? 1 : 0 }; });
        var w = z((document.getElementById('wfl') || {}).value);
        return nkm_m > 0 ? [{ b: 'Wohnung', q: w, e: nkm_m, g: 0 }] : [];
      } catch (e) { return []; }
    })(),
    av_andere_raeume: (function () {
      try {
        var d = window._dpMfh, L = (d && Array.isArray(d.einheiten)) ? d.einheiten : [];
        var z = function (x) { var t = parseDe(x); return isFinite(t) ? t : 0; };
        var alle = 0, gew = 0;
        L.forEach(function (e) { if (e.status === 'leer') return; var m = z(e.ist); alle += m; if (e.art === 'gewerbe') gew += m; });
        return (alle > 0 && gew > 0) ? einnahmen_nkm * gew / alle : 0;
      } catch (e) { return 0; }
    })(),
    /* v3800b · §§ 7h, 7i EStG aus der Bescheinigung (Reiter Steuer): js/anlage-v-kern.js sieben() */
    av_7h7i: (function () {
      if (!window.AnlageVKern) return 0;
      var art = (document.getElementById('av7h_art') || {}).value;
      return art ? AnlageVKern.sieben(parseDe((document.getElementById('av7h_basis') || {}).value) || 0, parseDe((document.getElementById('av7h_jahr') || {}).value) || 0, year).betrag : 0;
    })(),
    _av7h: (function () {
      if (!window.AnlageVKern) return null;
      var art = (document.getElementById('av7h_art') || {}).value, basis = parseDe((document.getElementById('av7h_basis') || {}).value) || 0;
      var r = art ? AnlageVKern.sieben(basis, parseDe((document.getElementById('av7h_jahr') || {}).value) || 0, year) : null;
      return r && r.betrag > 0 ? { art: art, satz: r.satz, basis: basis } : null;
    })(),
    /* v3800b · Zeile 86: Anteil Person A. Ehegatten gemeinsam und Zusammenveranlagung: eigener Anteil zu
       Anteil Ehegatte (ohne Angabe haelftig, ELSTER-Hilfe Beispiel Familie Muster), sonst 100 %. */
    av_zurechnung_a_pct: (function () {
      try {
        var o = (typeof Tax !== 'undefined' && Tax.optionen) ? (Tax.optionen(null, year) || {}) : {};
        if (!o.splitting || (document.getElementById('eig_struktur') || {}).value !== 'ehegatten') return 100;
        var a = parseDe((document.getElementById('eig_anteil_ich') || {}).value) || 0, b = parseDe((document.getElementById('eig_anteil_ehegatte') || {}).value) || 0;
        return (a > 0 || b > 0) ? Math.round(a / (a + b) * 10000) / 100 : 50;
      } catch (e) { return 100; }
    })(),
    av_fewo: 2, av_kurzfristig: 2,
    _afaArt: (State._afaStempel ? { m: State._afaStempel.methode || 'linear', s: Number(State._afaStempel.satz) || 0 } : null),
    _kaufjahr: (window.DealPilotAnteilig && DealPilotAnteilig.getBaseYear) ? DealPilotAnteilig.getBaseYear() : null,
    /* verteilte Erhaltung (§ 82b EStDV) je Ursprungsjahr: #san (2-5 Jahre) und geplante Sanierungen.
       Auskunft fuer die Zeilen der Anlage V, keine Eingabe, nicht in `fields`. */
    _erhV: (function () {
      var o = {}, hat = false;
      if (!sanAnschaffungsnah && sanLaufzeit > 1 && sanThisYear > 0) { o[year - yearIdx] = sanThisYear; hat = true; }
      if (_sp.erhV) Object.keys(_sp.erhV).forEach(function (k) { if (_sp.erhV[k] > 0) { o[k] = (o[k] || 0) + _sp.erhV[k]; hat = true; } });
      return hat ? o : null;
    })(),
    _erhG: ((!sanAnschaffungsnah && sanLaufzeit > 1 && yearIdx === 0) ? san_inp : 0) + (_sp.erhG || 0)
  };
  /* v2984 · Privatobjekt im Stichtagsjahr der Ueberfuehrung: nur die Monate
     vor dem Stichtag (calc.js _v816cut). Schuldzinsen und nicht umlagefaehige
     Kosten kommen aus cfRows und sind dort schon gekuerzt; hier die Werte, die
     tax.js selbst ableitet (Miete aus dem Feld × 12, AfA-Reihe, Moeblierung,
     Sanierungsverteilung). Vorher rechnete der Steuer-Reiter das Jahr voll. */
  try {
    var _cut = window.State && State._v816cut;
    if (_cut && _cut.active && _cut.factor < 1 && _cut.cal === year) {
      ['einnahmen_km', 'einnahmen_nk', 'nk_umlf', 'afa', '_afaLinear', '_afaSonder7b', 'sonst_bewegl_wg', 'anschaffungsnah', 'erhaltungsaufwand', 'av_garagen', '_zeUngeteilt', '_zeGarage', '_erhG', 'av_andere_raeume', 'av_7h7i']
        .forEach(function (k) { if (typeof _autoOut[k] === 'number') _autoOut[k] *= _cut.factor; });
      if (_autoOut._erhV) Object.keys(_autoOut._erhV).forEach(function (k) { _autoOut._erhV[k] *= _cut.factor; });   /* v3800 */
    }
  } catch (_ce) {}
  /* ═══ v5800 · PAUSCHALE UND BELEGE NICHT DOPPELT (Marcel 03.12.2026: „wenn pauschal und Belege doppelt drin
     sind, da musst du eine Lösung finden, dass es passt") ═══════════════════════════════════════════════════
     nk_n_umlf ist die Pauschale der App: die nicht umlagefaehige Bewirtschaftung des Jahres (Reiter
     Bewirtschaftung, ohne Ruecklagen). Gemessen am Funktionscheck 02.12. (2026-1291): 18.808 EUR Pauschale
     blieben stehen, Belege fuer Verwaltung 5.712 und Erhaltung 17.122 kamen dazu - dieselben Kosten zweimal.
     Regel je Kostenart: Belege ersetzen nur IHREN Teil der Pauschale, bis zu dessen Hoehe; Kostenarten ohne
     Beleg bleiben pauschal.
       Verwaltung   Belege hausverwaltung + nk_n_umlf. Haus: Teil = Verwaltung nach Anlage 3 (bwk-profil.js);
                    ETW: das ganze Hausgeld nicht umlagefaehig (Verwalter und Instandhaltung der Gemeinschaft,
                    die Hausgeldabrechnung bucht genau diese beiden Felder, dokument-import.js).
       Erhaltung    nur Haus, nur der Teil der Belege UEBER der geplanten Sanierung (der Plan ist eine eigene
                    Zeile, v5250f2), gegen den Rest der Pauschale (Instandhaltung in hg_nul). Bei der ETW
                    betrifft ein Erhaltungsbeleg das Sondereigentum - der steckt nicht im Hausgeld.
     Nicht ersetzbar: Leerstand (entgangene Miete) und Erbbauzins - sie stehen in nul, sind aber keine
     Kostenart, fuer die es einen Beleg gibt. Von Hand eingetragenes nk_n_umlf schlaegt alles (Override). */
  try {
    var _bV = _dpBelegSumme(year, 'hausverwaltung') + _dpBelegSumme(year, 'nk_n_umlf');
    var _bE = Math.max(0, _dpBelegSumme(year, 'erhaltungsaufwand') - (Number(_autoOut.erhaltungsaufwand) || 0));
    if ((_bV > 0 || _bE > 0) && _autoOut.nk_n_umlf > 0) {
      var _nS = window.State && State.nulSteuer;
      var _fremd = ((window.State && State.leerstandJ) || 0) + ((window.State && State.erbZinsJ) || 0);
      var _q = (_nS > 0) ? Math.max(0, Math.min(1, 1 - _fremd / _nS)) : 1;
      var _ersetzbar = _autoOut.nk_n_umlf * _q;
      var _vw = (window.DealPilotBwkProfil && DealPilotBwkProfil.verwaltungAusFormular) ? DealPilotBwkProfil.verwaltungAusFormular() : null;
      var _etw = !!(_vw && _vw.art === 'etw');
      /* Verwaltungsteil im Jahr: Anlage-3-Betrag im selben Verhaeltnis wie die Pauschale (Teiljahr, Fortschreibung) */
      var _tV = _etw ? _ersetzbar : ((_vw && _vw.verw > 0 && _nS > 0) ? Math.min(_ersetzbar, _vw.verw * (_ersetzbar / (_nS * _q || 1))) : _ersetzbar);
      var _tE = _etw ? 0 : Math.max(0, _ersetzbar - _tV);
      var _ersV = Math.min(_tV, _bV), _ersE = Math.min(_tE, _bE);
      var _ers = Math.min(_ersetzbar, _ersV + _ersE);
      if (_ers > 0) {
        _autoOut._nulPauschale = _autoOut.nk_n_umlf;
        _autoOut._nulBelegErsatz = _ers;
        _autoOut._nulBelegTeile = { verwaltung: _ersV, erhaltung: _ersE };
        _autoOut.nk_n_umlf = _autoOut.nk_n_umlf - _ers;
      }
    }
  } catch (_be) {}
  /* v5890 · Testreihe B Rest (03.12.2026, im Browser gemessen an einem MFH in Dresden): ein Beleg „Nebenkosten nicht
     umlagefähig“ (640 € Kontoführung des Mietkontos) wurde zum eigenen Jahreswert von nk_n_umlf (dpWkUebernehmen SETZT
     ohne Override) und schlug damit die ganze Pauschale von 21.497 €: Anlage V 2026 Zeile 78 zeigte 3.520 € statt rund
     22.800 €, Verlust 10.854 € statt rund 29.000 €. Solche Belege zählen jetzt wie oben gedacht: sie ersetzen mit der
     Hausverwaltung den Verwaltungsteil der Pauschale (in _bV) und stehen selbst mit ihrem Betrag in der Zeile. Der
     Ersatz zieht sie ab, hier kommen sie dazu, also zählt jeder Euro einmal. dpWkUebernehmen setzt dafür keinen
     Override mehr (siehe dort). */
  try {
    var _bNU = _dpBelegSumme(year, 'nk_n_umlf');
    if (_bNU > 0) { _autoOut._nulBelegeEigen = _bNU; _autoOut.nk_n_umlf = (Number(_autoOut.nk_n_umlf) || 0) + _bNU; }
  } catch (_bn) {}
  return _autoOut;
}

/* v5800 · Herkunft je Zeile im Steuerformular: „aus Belegen" oder „Pauschale" (Marcel 03.12.2026) */
function _ytfQuelle(year, f, auto) {
  try {
    var eur = function (x) { return Math.round(Number(x) || 0).toLocaleString('de-DE') + ' €'; };
    var note = function (t) { return ' <span class="ytf-dg-note">' + t + '</span>'; };
    var ov = _getYearOverride(year, f), bel = (f && f.charAt(0) !== '_') ? _dpBelegSumme(year, f) : 0;
    if (f === 'nk_n_umlf') {
      if (ov !== undefined) return bel > 0 ? note('aus Belegen') : '';
      var _dazu = (auto && auto._nulBelegeEigen > 0) ? ', dazu Belege ' + eur(auto._nulBelegeEigen) : '';   /* v5890 */
      if (auto && auto._nulBelegErsatz > 0) return note('Pauschale ' + eur(auto._nulPauschale) + ', davon ' + eur(auto._nulBelegErsatz) + ' durch Belege ersetzt (Verwaltung, Erhaltung), Rest pauschal' + _dazu);
      if (_dazu) return note('Pauschale aus der Bewirtschaftung' + _dazu);
      return (auto && auto.nk_n_umlf > 0) ? note('Pauschale aus der Bewirtschaftung') : '';
    }
    if (f === 'einnahmen_nk' && ov === undefined && _getYearOverride(year, 'nk_umlf') !== undefined) return note('folgt den umgelegten Kosten (durchlaufender Posten)');
    if (f === 'nk_umlf' && ov === undefined) return (auto && auto.nk_umlf > 0) ? note('Pauschale: Umlage aus dem Reiter Miete') : '';
    if (bel > 0) return note('aus Belegen ' + eur(bel));
    return '';
  } catch (e) { return ''; }
}
function _getEffectiveValue(year, field, autoVal) {
  var ov = _getYearOverride(year, field);
  /* v5800 · Marcel 03.12.2026: umlagefaehige Belege nur mit der Umlage als Einnahme. Die Umlagen (einnahmen_nk)
     folgen den umgelegten Kosten (nk_umlf), solange sie selbst nicht eingetragen sind: durchlaufender Posten,
     Anlage V Zeile 20 gegen Zeile 75. Vorher stand ein Beleg in nk_umlf, die Umlage blieb bei der Vorauszahlung. */
  if (ov === undefined && field === 'einnahmen_nk') {
    var ovK = _getYearOverride(year, 'nk_umlf');
    if (ovK !== undefined && ovK !== null && isFinite(Number(ovK))) return Number(ovK);
  }
  return ov !== undefined ? ov : autoVal;
}

/**
 * Compute the year totals (Verlust/Überschuss + Steuer) using overrides where present.
 */
/* v1215-mappe · `vorgabe` erlaubt es, die 26 Werte von AUSSEN zu setzen —
   fuer die Steuer-Mappe ueber alle Objekte, wo die Zahlen aus einem
   gespeicherten Satz (GET /tax-records) kommen und nicht aus dem geoeffneten
   Objekt. Die SUMMENFORMEL darunter bleibt, wo sie ist: sie ist die einzige
   Wahrheit ueber Werbungskosten, Einnahmen und Ergebnis, und eine zweite
   Fassung davon waere genau der Fehler, den der Kommentar bei
   _renderSteuerwirkung verbietet.
   OHNE `vorgabe` ist das Verhalten bitgleich zu vorher. */
/* ═══ v2891 · VERLUSTVORTRAG (§ 10d EStG), NUR VORTRAG ══════════════════
   Uebersteigt der Verlust eines Jahres das Einkommen, wurde der Rest bis
   v2890 still verworfen (zvE auf 0 gekappt). Jetzt wandert er ins naechste
   Jahr und mindert dort das zvE, bis er aufgebraucht ist. Den Ruecktrag ins
   Vorjahr rechnet DealPilot nicht - er setzt eine Veranlagung voraus, die
   vor dem Objekt liegt; der Rest steht dann vollstaendig im Vortrag, und
   die Box sagt das. Die Mindestbesteuerung (1 Mio. EUR, darueber 60/70 %)
   greift bei Privatanlegern praktisch nie und bleibt aussen vor.

   Je Jahr wird die Reihe ab dem ersten Jahr durchlaufen. Damit das nicht
   quadratisch teuer wird, merkt sich `_vvMerk` jedes Rohergebnis bis zum
   Ende der laufenden Aufgabe (Microtask) - danach ist der Merker leer, und
   eine Eingabe des Nutzers rechnet immer frisch. */
/* v2891 · KOERPERSCHAFTSTEUER MIT VERLUSTVORTRAG (§ 8 Abs. 1 KStG i. V. m.
   § 10d EStG). Bis v2890 stand je Jahr max(0, Ergebnis) × Satz: ein Verlust
   im Jahr 1 minderte die Steuer im Jahr 2 nicht, die KSt spaeterer Jahre lag
   zu hoch. Mindestbesteuerung: bis 1 Mio. EUR voll verrechenbar, darueber
   70 % (VZ 2024-2027, Wachstumschancengesetz), sonst 60 %. Derselbe Satz
   gilt hier fuer den Gewerbesteueranteil des Halter-Satzes - § 10a GewStG
   verrechnet nach demselben Muster (dort 60 %); bei Objekten dieser
   Groessenordnung wird die Millionengrenze nicht erreicht. */
/* v2984 · Die Steuer der Gesellschaft kommt aus EINEM Kern
   (ueberfuehrung-kern.js steuerReihe): KSt + Soli mit § 10d, GewSt mit
   Kuerzung § 9 Nr. 1 GewStG und eigenem Vortrag. Dieselbe Funktion rechnet
   die Projektion (calc.js) und den Jahresabschluss. `kst` ist die GESAMTE
   Ertragsteuer der Gesellschaft (KSt + Soli + GewSt) — wie bisher der Satz
   aus effRate() beides enthielt; `kstSoli` und `gewst` getrennt.
   Grundsteuer je Jahr (Feld `grundsteuer` × 12) und der Zins eines
   Gesellschafterdarlehens kommen vom aktuellen Objekt (State._gesGdZins). */
/* v2984 · Aufschluesselung der Ertragsteuer der Gesellschaft + Hinweise */
function _gesDetailHtml(j) {
  try {
    var P = _gesSteuerParams(); if (!P || !j) return '';
    var st = P.erwStatus || {};
    var gew = st.aktiv
      ? 'erweiterte K&uuml;rzung (&sect; 9 Nr. 1 S. 2 GewStG) &rarr; 0 &euro;'
      /* v3043 · Marcel 29.10.2026 (Hölderlinstr.): „wir haben doch keinen Hebesatz, wenn VV-GmbH".
         Bei BEANTRAGTER erweiterter Kürzung ist nicht der Hebesatz das Thema, sondern die offenen
         Prüfpunkte (ueberfuehrung-kern.js) - sind sie bestätigt, ist die GewSt 0 €. Ohne Hebesatz
         steht dort „nicht rechenbar" statt eines zufälligen 0 €. */
      : (st.beantragt
          ? (P.hebesatz > 0 ? fE(j.gewst || 0, 0) + ' bis zur Bestätigung (ohne erweiterte K&uuml;rzung, Hebesatz ' + String(P.hebesatz).replace('.', ',') + ' %)' : 'bis zur Best&auml;tigung nicht rechenbar')
            + ' &middot; <b style="color:var(--red)">erweiterte K&uuml;rzung beantragt &mdash; ' + ((st.offen && st.offen.length) || 'die') + ' Pr&uuml;fpunkte im Mandanten best&auml;tigen, dann 0 &euro;</b>'
          : (P.hebesatz > 0
              ? fE(j.gewst || 0, 0) + ' (Gewerbeertrag ' + fE(j.gewerbeertrag || 0, 0) + (j.kuerzungFehlt ? ' ohne K&uuml;rzung &sect; 9 Nr. 1 S. 1 GewStG, <b>' + j.kuerzungFehlt + ' eintragen</b> (Reiter Bewirtschaftung)' : ' nach K&uuml;rzung um die Grundsteuer ' + fE(j.gewKuerzung || 0, 0))
                + (j.hinzurechnung > 0 ? ' und Hinzurechnung &sect; 8 Nr. 1 GewStG ' + fE(j.hinzurechnung, 0) : '') + ', &times; 3,5 % &times; ' + String(P.hebesatz).replace('.', ',') + ' %)'
                + _hinzHinweis(j)
              : 'nicht rechenbar &middot; <b style="color:var(--red)">Hebesatz fehlt &mdash; bitte im Mandanten erg&auml;nzen</b>'));
    var moebl = parseDe((document.getElementById('moebl') || {}).value) || 0;
    var h = '<div class="tax-item" style="grid-column:1/-1;opacity:.92"><div class="tax-label">davon K&ouml;rperschaftsteuer + Soli ' + fE(j.kstSoli || 0, 0) + ' &middot; Gewerbesteuer</div><div class="tax-val" style="font-size:12px;font-weight:400;line-height:1.5">' + gew + '</div></div>';
    if (st.aktiv && moebl > 0) h += '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Pr&uuml;fpunkt erweiterte K&uuml;rzung</div><div class="tax-val" style="font-size:12px;font-weight:400">Das Objekt ist m&ouml;bliert (' + fE(moebl, 0) + '). Mitvermietete Einrichtung kann die K&uuml;rzung gef&auml;hrden, wenn sie nicht untergeordnet ist.</div></div>';
    if (j.gdZins > 0) {
      var K = window.DealPilotUeberfuehrungKern, ud = null;
      try { ud = JSON.parse((document.getElementById('ueberf_daten') || {}).value || 'null'); } catch (e) {}
      var q = ud && ud.gd ? ud.gd.beteiligungPct : null;
      var r = K ? K.gesellschafterdarlehen({ betrag: 1, zinsPct: 0, beteiligungPct: q }) : null;
      h += '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Gesellschafterdarlehen</div><div class="tax-val" style="font-size:12px;font-weight:400">Zins ' + fE(j.gdZins, 0) + ' als Betriebsausgabe abgezogen. Bei dir Einkünfte aus Kapitalvermögen: ' + (r ? r.regel : '') + '.</div></div>';
    }
    return h;
  } catch (e) { return ''; }
}
/* v3268 · Hinzurechnung § 8 Nr. 1 GewStG: Freibetrag je GESELLSCHAFT. Hier
   (je Objekt) zaehlen nur die Zinsen dieses Objekts; die Summe aller Objekte
   rechnet der Jahresabschluss der Gesellschaft. Freibetrag und Satz aus dem
   Kern (Spiegel des Jahreswerte-Registers), nicht hart im Code. */
function _hinzHinweis(j) {
  try {
    var H = (window.DealPilotUeberfuehrungKern && DealPilotUeberfuehrungKern.HINZURECHNUNG_8_1) || null;
    if (!H) return '';
    var fb = fE(H.freibetrag, 0), pz = String(H.satz * 100).replace('.', ',') + ' %';
    return '<br><span style="opacity:.85">Hinzurechnung &sect; 8 Nr. 1 GewStG: ' + pz + ' der Zinsen (Entgelte f&uuml;r Schulden), soweit sie zusammen mit denen der anderen Objekte der Gesellschaft ' + fb + ' im Jahr &uuml;bersteigen'
      + (j && j.entgelte > 0 ? ' &mdash; dieses Objekt: ' + fE(j.entgelte, 0) + (j.hinzurechnung > 0 ? ' &rarr; ' + fE(j.hinzurechnung, 0) : ', keine Hinzurechnung') : '')
      + '. Erfasst sind nur Zinsen, keine Miet-/Pachtanteile. Die Summe &uuml;ber alle Objekte rechnet der Jahresabschluss.</span>';
  } catch (e) { return ''; }
}
function _gesSteuerParams() {
  try { return (window.DealPilotMandanten && DealPilotMandanten.steuerParameter) ? DealPilotMandanten.steuerParameter() : null; } catch (e) { return null; }
}
function _kstMitVortrag(reihe, rate, opt) {
  var K = window.DealPilotUeberfuehrungKern, P = _gesSteuerParams();
  if (K && P) {
    opt = opt || {};
    /* v3268: Grundsteuerwert lt. Bescheid fuer die einfache Kuerzung § 9 Nr. 1 S. 1 GewStG (nicht der Grundsteuerbetrag) */
    /* v3684: Grundsteuer-Betrag je Jahr (§ 9 Nr. 1 S. 1 GewStG ab EZ 2025), nicht der Grundsteuerwert */
    var gs = (opt.grundsteuer != null) ? opt.grundsteuer : (parseDe((document.getElementById('grundsteuer') || {}).value) || 0);
    var gd = (opt.gdZins != null) ? opt.gdZins : ((window.State && State._gesGdZins) || 0);
    /* v3268: Entgelte fuer Schulden (§ 8 Nr. 1 GewStG) = Schuldzinsen der Zeile + Gesellschafterdarlehen */
    return K.steuerReihe((reihe || []).map(function (r) { return { jahr: r.jahr, erg: (Number(r.erg) || 0) - gd, grundsteuer: gs, entgelte: (Number(r.entgelte) || 0) + gd }; }), P)
      .map(function (x) { return { jahr: x.jahr, erg: x.erg, genutzt: x.genutzt, bemessung: x.bemessung, kst: x.steuer, kstSoli: x.kst, gewst: x.gewst,
        gewKuerzung: x.gewKuerzung, kuerzungFehlt: x.kuerzungFehlt, kstSoliPct: x.kstSoliPct, hinzurechnung: x.hinzurechnung, entgelte: x.entgelte, gewerbeertrag: x.gewerbeertrag, vortragNach: x.vortragNach, vortragGewNach: x.vortragGewNach, gdZins: gd }; });
  }
  return _kstMitVortragAlt(reihe, rate);
}
function _kstMitVortragAlt(reihe, rate) {
  var vortrag = 0, aus = [];
  (reihe || []).forEach(function (r) {
    var erg = Number(r.erg) || 0, genutzt = 0, bem = 0;
    if (erg < 0) { vortrag += -erg; }
    else if (erg > 0) {
      var quote = (r.jahr >= 2024 && r.jahr <= 2027) ? 0.70 : 0.60;
      var grenze = Math.min(erg, 1000000) + Math.max(0, erg - 1000000) * quote;
      genutzt = Math.min(vortrag, grenze);
      vortrag -= genutzt;
      bem = erg - genutzt;
    }
    aus.push({ jahr: r.jahr, erg: erg, genutzt: genutzt, bemessung: bem,
               kst: bem * (rate || 0), vortragNach: vortrag });
  });
  return aus;
}
window._dpKstMitVortrag = _kstMitVortrag;

var _vvMerk = null;
function _vvRoh(year, idx) {
  if (!_vvMerk) {
    _vvMerk = {};
    try { Promise.resolve().then(function () { _vvMerk = null; }); } catch (e) { _vvMerk = null; }
  }
  var k = year + '|' + idx;
  if (_vvMerk && _vvMerk[k]) return _vvMerk[k];
  var t = _computeYearTotal(year, idx, undefined, true);
  var r = { ergebnis: t.ergebnis, basis: t.zve,
            ergebnisAnteil: (t.ergebnisAnteil != null ? t.ergebnisAnteil : t.ergebnis),      /* v3268 */
            zinsen: (t.values && Number(t.values.schuldzinsen)) || 0 };
  if (_vvMerk) _vvMerk[k] = r;
  return r;
}
/* v5250f2 · VERLUSTRÜCKTRAG (§ 10d Abs. 1 EStG). Bis v5240 ging ein Verlust, der das Einkommen des Jahres
   übersteigt, nur in den Vortrag. Gemessen an 2026-1211 (Staging): 2024 Verlust 53.099 €, die anderen Objekte
   senken das zvE schon von 68.000 auf 8.755 €, Wirkung 0 €, 44.344 € Vortrag, und 2025 stand bei positivem
   Ergebnis eine Erstattung von 12.642 €. Gesetzlicher Regelfall ist aber zuerst der Rücktrag: in das
   unmittelbar vorangegangene Jahr, dann in das zweite davor (seit VZ 2022 zwei Jahre), höchstens 1 Mio. €,
   bei Zusammenveranlagung 2 Mio. € (ab VZ 2024, 2020 bis 2023 10 bzw. 20 Mio. €). Erst der Rest geht in den
   Vortrag. Die Erstattung aus dem Rücktrag kommt mit der Veranlagung des Verlustjahres und steht deshalb in
   SEINER Spalte. Der Verzicht auf den Rücktrag (Antrag, § 10d Abs. 1 S. 6) ist nicht abgebildet.
   Nur Einkommensteuer (privat, GbR), die GmbH rechnet ihre Steuer in calc.js selbst.
   Ohne Verlustüberhang ist alles bitgleich zu vorher. */
var _rtMerk = null;
function _dpVerlustPlan() {
  if (_rtMerk) return _rtMerk;
  var plan = { vortragVor: [0], rt: [] };
  if (!State || !Array.isArray(State.cfRows)) return plan;
  var corp = false;
  try { corp = !!_dpBegriff().corp; } catch (e) { corp = false; }
  var cap = {}, erstJahr = null;
  var vortrag = 0;
  for (var i = 0; i < State.cfRows.length; i++) {
    var row = State.cfRows[i];
    var info = { betrag: 0, erstattung: 0, jahre: [] };
    if (row && typeof row.cal === 'number') {
      if (erstJahr == null) erstJahr = row.cal - i;
      var r = _vvRoh(row.cal, i);
      var gesamt = r.basis + r.ergebnisAnteil;   /* v3268: GbR nur dein Anteil */
      if (gesamt < 0) {
        var u = -gesamt;
        if (!corp && window.Tax && typeof Tax.calcImmoTaxImpact === 'function') {
          var spl = false;
          try { spl = !!Tax.calcImmoTaxImpact(0, 0, row.cal).splitting; } catch (e) { spl = false; }
          var grenze = (row.cal >= 2024 ? 1000000 : 10000000) * (spl ? 2 : 1);
          for (var k = 1; k <= 2 && u > 0.005 && grenze > 0.005; k++) {
            var vj = row.cal - k;
            if (cap[vj] == null) {
              /* Vorjahr vor dem Kauf: Einkommen samt früher gekaufter Objekte, dieses Objekt noch ohne Ergebnis */
              try { cap[vj] = Math.max(0, window._dpSteuerBasis(vj).basis || 0); } catch (e) { cap[vj] = 0; }
            }
            var nimm = Math.min(u, cap[vj], grenze);
            if (nimm > 0.005) {
              var erst = Tax.calcImmoTaxImpact(cap[vj], -nimm, vj).refund || 0;
              cap[vj] -= nimm; u -= nimm; grenze -= nimm;
              info.betrag += nimm; info.erstattung += erst;
              info.jahre.push({ jahr: vj, betrag: nimm, erstattung: erst });
            }
          }
        }
        vortrag += u;
        cap[row.cal] = 0;
      } else {
        var gen = vortrag > 0 ? Math.min(vortrag, gesamt) : 0;
        vortrag -= gen;
        cap[row.cal] = gesamt - gen;
      }
    }
    plan.rt[i] = info;
    plan.vortragVor[i + 1] = vortrag;
  }
  _rtMerk = plan;
  try { Promise.resolve().then(function () { _rtMerk = null; }); } catch (e) { _rtMerk = null; }
  return plan;
}
window._dpVerlustPlan = _dpVerlustPlan;
function _dpVerlustvortragBis(yearIdx) {
  if (!(yearIdx > 0) || !State || !Array.isArray(State.cfRows)) return 0;
  var p = _dpVerlustPlan();
  var v = p.vortragVor[Math.min(yearIdx, State.cfRows.length)];
  return v > 0 ? v : 0;
}
window._dpVerlustvortragBis = _dpVerlustvortragBis;

/* v3268 · Anteil des Nutzers am Ergebnis, wenn das Objekt einer GbR gehoert.
   Quelle ist mandanten.js anteil() (eine Stelle). Privat/GmbH/UG -> 1. */
function _dpGbrAnteil() {
  try {
    var h = String((document.getElementById('halter') || {}).value || 'privat');
    if (h === 'privat') return 1;
    if (window.DealPilotMandanten && DealPilotMandanten.anteil) {
      var a = DealPilotMandanten.anteil(h);
      return (typeof a === 'number' && isFinite(a) && a > 0 && a <= 1) ? a : 1;
    }
  } catch (e) {}
  return 1;
}
window._dpGbrAnteil = _dpGbrAnteil;
/* v3268 · Werbungskosten (privat, GbR) oder Betriebsausgaben (GmbH/UG) */
function _dpBegriff(halterId) {
  try { if (window.DealPilotMandanten && DealPilotMandanten.kostenBegriff) return DealPilotMandanten.kostenBegriff(halterId); } catch (e) {}
  return { corp: false, wort: 'Werbungskosten', einnahmen: 'Einnahmen', ergebnis: 'Überschuss / Verlust V+V' };
}
window._dpBegriff = _dpBegriff;
/* v3691 · Marcel 18.11.2026 (Testkonto, GmbH-Objekt): „eigentlich haben wir ja dort auch kein zu versteuerndes
   Einkommen mehr … Veranlagungsjahr und Werbungskosten gesamt … echte Progression … sind die Bezeichnungen
   überhaupt richtig?“ Gemessen: das Steuerformular je Jahr zeigte als „Steuer-Effekt“ die PRIVATE ESt-Differenz
   (_computeYearTotal -> Tax.calcImmoTaxImpact; Ravensberger GmbH 2026 +3.588 €), dazu V+V-Begriffe, § 11-Hinweis
   und den Modulkopf „Echte Progression“. Fuer GmbH/UG kommt die Steuer jetzt aus derselben Reihe wie der
   Koerperschaftsteuer-Verlauf (State.taxTimeline, gesellschaft, v3685): KSt + Soli + GewSt nach Verlustvortrag,
   nie eine Erstattung. */
function _ytfGesSteuer(year) {
  try {
    var tl = (window.State && State.taxTimeline) || [];
    for (var i = 0; i < tl.length; i++) if (tl[i] && tl[i].year === year && tl[i].gesellschaft) return Number(tl[i].taxDelta) || 0;
  } catch (e) {}
  return null;
}
/* v3701 · G-05: Steuer der GANZEN Gesellschaft je Jahr (gesellschaft-abschluss.js DpGesSteuer.reihe, dieselbe Rechnung
   wie der Jahresabschluss). Laedt einmal je Gesellschaft und Zeitraum asynchron und zeichnet danach neu. Nicht im
   Kundenkontext des Partners (dort liegen die Daten der Gesellschaft des Kunden noch nicht vor). */
function _dpGesReihe() {
  try {
    if (!_dpBegriff().corp || !window.DpGesSteuer) return null;
    if (window.DpSteuerKontext && typeof DpSteuerKontext.aktiv === 'function' && DpSteuerKontext.aktiv()) return null;
    var h = String((document.getElementById('halter') || {}).value || '');
    var rows = (window.State && State.cfRows) || [];
    if (!h || h === 'privat' || !rows.length) return null;
    /* v3701a · hoechstens 14 Jahre nach dem ersten Jahr: _gaVortrag kappt ab 15 Jahren das erste Jahr, dann fehlte
       dessen Verlust im Vortrag (gemessen: bis 2041 ohne den Verlust 2025 von 8.430 EUR) */
    var bis = Math.min(rows[Math.min(rows.length, 15) - 1].cal, (rows[0].cal || 0) + 13), k = h + '|' + bis, c = window._dpGesReiheCache;
    if (c && c.k === k && (c.r || Date.now() - c.t < 20000)) return c.r;
    window._dpGesReiheCache = { k: k, r: null, t: Date.now() };
    DpGesSteuer.reihe(h, bis).then(function (r) {
      var cc = window._dpGesReiheCache; if (!cc || cc.k !== k) return;
      cc.r = r || null;
      if (r) { try { renderYearlyTaxForm(); } catch (e1) {} try { if (typeof renderTaxTimeline === 'function') renderTaxTimeline(); } catch (e2) {} }
    }).catch(function () {});
  } catch (e) {}
  return null;
}
function _dpGesJahr(year) {
  var r = _dpGesReihe(); if (!r) return null;
  for (var i = 0; i < r.length; i++) if (r[i].jahr === year) return r[i];
  return null;
}
window._dpGesJahr = _dpGesJahr;
/* v3704 · Marcel 18.11.2026 (Bismarckstr. 27 privat, BMF-Rechner): „Müsste das dann oben nicht auch mit auf die
   Anschaffungskosten drauf?“ Gemessen: Reiter Steuer wertet die 72.000 EUR Sanierung als anschaffungsnah (Grenze
   15 % der Gebaeude-AK aus dem Objekt, 38,30 % -> 55.400 EUR, netto 60.504 EUR darueber), der BMF-Rechner pruefte
   mit dem Gebaeudeanteil SEINER Variante (amtlich 43,07 % -> 62.300 EUR, darunter) und liess die Kosten aus der
   Basis fuer AfA. EINE Entscheidung, dieselbe wie _computeYearTotal (Grenze State._ahk.sanLimit, netto, plus
   Erhaltung im Drei-Jahres-Fenster, Wahl san_tax_years). */
function _dpAnschaffungsnah() {
  var g = function (id) { return document.getElementById(id); };
  var pd = function (x) { var s = String(x == null ? '' : x).replace(/[^\d,.\-]/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); var n = parseFloat(s); return isFinite(n) ? n : 0; };
  var san = pd((g('san') || {}).value);
  var aktiv = (g('san_tax_active') || {}).checked !== false;
  var wahl = (g('san_tax_years') || {}).value || 'auto';
  var ust = (g('san_ust') || {}).value || 'brutto';
  var netto = ust === 'netto' ? san : san / 1.19;
  var grenze = (window.State && State._ahk && isFinite(State._ahk.sanLimit) && State._ahk.sanLimit > 0) ? State._ahk.sanLimit : pd((g('kp') || {}).value) * 0.15;
  var fenster = 0;
  try { if (window.DpSanierungPlan && typeof DpSanierungPlan.fensterNetto === 'function') fenster = Number(DpSanierungPlan.fensterNetto()) || 0; } catch (e) {}
  var an = false, grund = '';
  if (!aktiv || !(san > 0)) { an = false; grund = 'keine Sanierung übernommen'; }
  else if (wahl === '50') { an = true; grund = 'als anschaffungsnah gewählt'; }
  else if (wahl === 'auto') { an = (netto + fenster) > grenze; grund = an ? '15-%-Grenze überschritten' : 'unter der 15-%-Grenze'; }
  else if ((netto + fenster) > grenze) { an = true; grund = '15-%-Grenze überschritten, eine Verteilung ist dann nicht möglich'; }   /* v4070 wie _computeAutoForYear */
  else { an = false; grund = 'als Erhaltungsaufwand gewählt'; }
  var gebPct = null; try { gebPct = pd((g('geb_ant') || {}).value) || null; } catch (e) {}
  return { an: an, betrag: an ? san : 0, san: san, netto: netto, fenster: fenster, grenze: grenze, wahl: wahl, grund: grund, gebPct: gebPct };
}
window._dpAnschaffungsnah = _dpAnschaffungsnah;
function _ytfSteuerAnzeige(year, totals) {
  if (_dpBegriff().corp) {
    var gz = _dpGesJahr(year);   /* v3701 · G-05: Steuer der Gesellschaft auf alle Objekte */
    var _gc = window._dpGesReiheCache;
    if (!gz && _gc && _gc.r) return { text: '–', color: 'var(--muted)', title: 'Für dieses Jahr rechnet die Steuer der Gesellschaft nicht mehr voraus (höchstens 14 Jahre ab dem ersten Jahr).' };
    if (!gz && _gc && !_gc.r) return { text: '…', color: 'var(--muted)', title: 'Die Steuer der Gesellschaft über alle Objekte wird berechnet.' };
    /* v3820a · Jahre mit „Stand laut Kanzlei“ (Einstellungen › Mandanten) sind Ist, nicht Einschätzung */
    if (gz && gz.ist) return { text: (gz.steuer > 0.5 ? '−' + Math.round(gz.steuer).toLocaleString('de-DE') + ' €' : '0 €') + ' · Ist', color: gz.steuer > 0.5 ? 'var(--red)' : 'var(--green)',
      title: 'Steuer der Gesellschaft ' + year + ' laut Kanzlei (' + (gz.istQuelle || 'Stand laut Kanzlei') + '), eingetragen unter Einstellungen › Mandanten. Ergebnis ' + Math.round(gz.erg).toLocaleString('de-DE') + ' €. Ab dem Folgejahr rechnet DealPilot die Einschätzung.' };
    if (gz) return gz.steuer > 0.5
      ? { text: '−' + Math.round(gz.steuer).toLocaleString('de-DE') + ' €', color: 'var(--red)', title: 'Steuer der Gesellschaft ' + year + ' auf alle ' + gz.objekte + ' Objekte (Ergebnis ' + Math.round(gz.erg).toLocaleString('de-DE') + ' €), nach Kosten der Gesellschaft und Verlustvortrag' }
      : { text: '0 €', color: 'var(--green)', title: 'Die Gesellschaft zahlt ' + year + ' keine Ertragsteuer (alle ' + gz.objekte + ' Objekte zusammen, Ergebnis ' + Math.round(gz.erg).toLocaleString('de-DE') + ' €, nach Verlustvortrag).' };
    var g = _ytfGesSteuer(year);
    if (g == null) return { text: '–', color: 'var(--muted)', title: 'Die Ertragsteuer rechnet die Gesellschaft (Körperschaftsteuer-Verlauf oben).' };
    return g > 0.5
      ? { text: '−' + Math.round(g).toLocaleString('de-DE') + ' €', color: 'var(--red)', title: 'Ertragsteuer der Gesellschaft (KSt, Soli, GewSt) nach Verlustvortrag' }
      : { text: '0 €', color: 'var(--green)', title: 'Keine Ertragsteuer. Ein Verlust ergibt keine Erstattung, er geht in den Verlustvortrag der Gesellschaft.' };
  }
  /* ft-1205 · Math.round(-0,3) ist -0, toLocaleString macht daraus „-0 €“ (gemessen 15× im Reiter Steuer, 390 px).
     Gerundet wird einmal, Vorzeichen und Farbe folgen der gerundeten Zahl. */
  var _r = Math.round(totals.refund) || 0;
  return { text: (_r > 0 ? '+' : '') + _r.toLocaleString('de-DE') + ' €',
           color: _r >= 0 ? 'var(--green)' : 'var(--red)', title: '' };
}
/* v3691 · feste Texte aus index.html je Halter: Modulkopf, PDF-Knopf, Anlage-V-Haken, Grundsteuerwert-Feld (seit v3684 ohne Wirkung) */
function _dpSteuerReiterTexte() {
  try {
    var corp = !!_dpBegriff().corp;
    var kopf = document.querySelector('.tax-module-card .ct');
    if (kopf) {
      if (!kopf.dataset.dpPrivat) kopf.dataset.dpPrivat = kopf.innerHTML;
      kopf.innerHTML = corp ? kopf.dataset.dpPrivat.replace(/Steuer-Modul · Echte Progression \d{4}/, 'Steuer-Modul · Körperschaft- und Gewerbesteuer') : kopf.dataset.dpPrivat;
    }
    var hint = document.querySelector('.tax-module-card > p.hint');
    if (hint) {
      if (!hint.dataset.dpPrivat) hint.dataset.dpPrivat = hint.innerHTML;
      hint.innerHTML = corp ? 'Berechnet den Beitrag dieses Objekts zum Ergebnis der Gesellschaft und ihre Ertragsteuer: Körperschaftsteuer mit Soli und Gewerbesteuer, nach Verlustvortrag. Ein Verlust ergibt keine Erstattung.' : hint.dataset.dpPrivat;
    }
    var av = document.getElementById('fa-pdf-anlagev'), avl = av && av.closest('label');
    if (avl) avl.style.display = corp ? 'none' : '';
    var knopf = document.querySelector('.fa-pdf-ctrl button[onclick*="exportWerbungskostenPDF"]');
    if (knopf) {
      if (!knopf.dataset.dpPrivat) knopf.dataset.dpPrivat = knopf.innerHTML;
      knopf.innerHTML = corp ? knopf.dataset.dpPrivat.replace('Finanzamt-PDF', 'Betriebsausgaben-PDF') : knopf.dataset.dpPrivat;
      knopf.title = corp ? 'Aufstellung der Betriebsausgaben für das gewählte Geschäftsjahr' : 'Finanzamt-PDF für das gewählte Steuerjahr erzeugen';
    }
    var gsw = document.getElementById('grundsteuerwert'), gswF = gsw && gsw.closest('.f');
    if (gswF) gswF.style.display = 'none';   /* v3684: die Kuerzung § 9 Nr. 1 S. 1 GewStG laeuft ueber die Grundsteuer, nicht den Grundsteuerwert */
  } catch (e) {}
}
window._dpSteuerReiterTexte = _dpSteuerReiterTexte;
/* v3268 · Uebersicht „Gesonderte und einheitliche Feststellung (§ 180 AO)":
   Einkuenfte der GbR (alle ihre Objekte im Jahr, aus den gespeicherten
   Jahresergebnissen; dieses Objekt mit dem aktuellen Wert) und je
   Gesellschafter Anteil und Betrag (mandanten.js feststellung()). */
function _dpGbrFeststellung(jahr, ergebnisDiesesObjekt) {
  try {
    var h = String((document.getElementById('halter') || {}).value || 'privat');
    var M = window.DealPilotMandanten;
    if (h === 'privat' || !M || !M.get || !M.feststellung) return null;
    var m = M.get(h);
    if (!m || m.id !== h || m.rechtsform !== 'gbr') return null;
    var curId = (window._currentObjId || (window.State && State.currentObjectId) || window._currentObjKey || null);
    var sum = Number(ergebnisDiesesObjekt) || 0, n = 1;
    var all = (window.DealPilotWKAggregator && DealPilotWKAggregator.getAllObjectsWithWK) ? DealPilotWKAggregator.getAllObjectsWithWK() : [];
    (Array.isArray(all) ? all : []).forEach(function (o) {
      if (!o || o.id === curId || String(o.halter || 'privat') !== h) return;
      var v = o.wk_per_year && o.wk_per_year[String(jahr)];
      if (typeof v === 'number' && isFinite(v)) { sum += v; n++; }
    });
    var f = M.feststellung(h, sum);
    if (f) { f.objekte = n; f.jahr = jahr; f.diesesObjekt = Number(ergebnisDiesesObjekt) || 0; }
    return f;
  } catch (e) { return null; }
}
window._dpGbrFeststellung = _dpGbrFeststellung;
/* v3268 · Ruecklagen sind nicht abgezogen (calc.js nul_st) - das sagen, statt still */
function _dpRuecklageHinweis() {
  try {
    var t = (window.State && State.ruecklageTeile) || null;
    if (!t || !((t.eigen || 0) + (t.weg || 0) > 0)) return '';
    var w = _dpBegriff().wort;
    return '<div class="tax-item" style="grid-column:1/-1;opacity:.9"><div class="tax-label">Nicht als ' + w + ' abgezogen</div><div class="tax-val" style="font-size:12px;font-weight:400;line-height:1.45">'
      + (t.eigen > 0 ? 'Eigene Instandhaltungsrücklage ' + fE(t.eigen, 0) + ' (rein kalkulatorisch)' : '')
      + (t.eigen > 0 && t.weg > 0 ? ' · ' : '')
      + (t.weg > 0 ? 'Rücklagenanteil des Hausgelds ' + fE(t.weg, 0) + ' — erst bei Verausgabung für Erhaltung abziehbar' : '')
      + '. Im Cashflow bleiben beide enthalten.</div></div>';
  } catch (e) { return ''; }
}
function _dpGbrFeststellungHtml(f) {
  if (!f) return '';
  var rows = f.zeilen.map(function (z) {
    return '<div class="tax-bestand-row"><span class="tax-bestand-name">' + String(z.name).replace(/&/g, '&amp;').replace(/</g, '&lt;') + (z.ich ? ' <b>&middot; geht in deine ESt</b>' : '') + '</span>'
      + '<span class="tax-bestand-date">' + String(Math.round(z.anteilPct * 100) / 100).replace('.', ',') + ' %</span>'
      + '<span class="tax-bestand-val">' + fE(z.betrag, 0, true) + '</span></div>';
  }).join('');
  return '<div class="tax-item" style="grid-column:1/-1;flex-direction:column;align-items:stretch;gap:6px">'
    + '<div class="tax-label">Gesonderte und einheitliche Feststellung (&sect; 180 AO) &middot; ' + String(f.name || 'GbR').replace(/</g, '&lt;') + ' &middot; ' + f.jahr + '</div>'
    + '<div class="tax-val" style="font-size:13px;font-weight:400">Einkünfte der GbR (V+V' + (f.objekte > 1 ? ', ' + f.objekte + ' Objekte' : ', dieses Objekt') + '): <b>' + fE(f.einkuenfte, 0, true) + '</b></div>'
    + '<div class="tax-bestand-list tax-bestand-list-inline">' + rows + '</div>'
    + '<div class="tax-label" style="font-weight:400;font-size:11.5px;line-height:1.45">In deine Einkommensteuer geht nur <b>dein Anteil</b> (' + fE(f.eigenerBetrag, 0, true) + '), nicht 100 %. '
    + (f.vollstaendig ? '' : '<b style="color:var(--red)">Die Anteile ergeben zusammen ' + String(Math.round(f.summePct * 100) / 100).replace('.', ',') + ' % statt 100 %, die weiteren Gesellschafter bitte im Mandanten ergänzen.</b> ')
    + 'Sonderwerbungskosten und Ergänzungsbilanzen einzelner Gesellschafter sind nicht abgebildet.</div>'
    + '</div>';
}

/* ═══ v3800b · VERBILLIGTE VERMIETUNG (§ 21 Abs. 2 EStG) ═══════════════════════════════════════
   Quote aus _mieteQuote66 (warm gegen warm, R 21.3 Satz 2 EStR), Prognose fuer 50 bis unter 66 % nach
   BMF 08.10.2004 Rz. 34 (js/anlage-v-kern.js verbilligt): je Jahr der Planung Einnahmen und Werbungskosten
   mit den eigenen Angaben, Gebaeude-AfA nur linear (_afaLinear, ohne § 7b), ohne erhoehte Absetzungen
   (av_7h7i), ohne Kuerzung. Ergebnis je Lauf gemerkt (Zeitleiste + Angaben), keine Rekursion. */
var _dpVbCache = { schluessel: null, wert: null, aktiv: false };
function _dpVerbilligt(year) {
  if (!window.AnlageVKern || _dpVbCache.aktiv) return null;
  var q = null; try { q = _mieteQuote66(); } catch (e) { return null; }
  if (!q || q.stand !== 'ok' || !(q.quote < 66)) return q && q.stand === 'ok' ? { pct: 0, stufe: 'entgeltlich' } : null;
  var rows = (window.State && State.cfRows) || [];
  var key = rows.length + '|' + Math.round(q.quote * 100) + '|' + JSON.stringify(window._taxYearlyOverrides || {}) + '|' + (rows[0] && rows[0].nkm_y) + '|' + (rows[0] && rows[0].zy);
  if (_dpVbCache.schluessel === key) return _dpVbCache.wert;
  var jahre = [];
  if (q.quote >= 50) {
    _dpVbCache.aktiv = true;
    try {
      var WKF = ['schuldzinsen', 'kontofuehrung', 'bereitstellung', 'notar_grundschuld', 'vermittlung', 'finanz_sonst', 'nk_umlf', 'nk_n_umlf', 'betr_sonst',
        'hausverwaltung', 'steuerber', 'porto', 'verw_sonst', 'fahrtkosten', 'verpflegung', 'hotel', 'inserat', 'gericht', 'telefon', 'sonst_kosten', 'sonst_bewegl_wg', 'anschaffungsnah', 'erhaltungsaufwand'];
      rows.slice(0, 30).forEach(function (r, i) {
        var a = _computeAutoForYear(i, r.cal, true), ev = function (f) { return Number(_getEffectiveValue(r.cal, f, a[f])) || 0; };
        var ein = ev('einnahmen_km') + ev('einnahmen_nk'), wk = 0;
        WKF.forEach(function (f) { wk += ev(f); });
        var ov = _getYearOverride(r.cal, 'afa');
        wk += (ov !== undefined) ? Number(ov) - (a._afaSonder7b || 0) : (a._afaLinear != null ? a._afaLinear : a.afa);
        var av = {}; AnlageVKern.SCHLUESSEL.forEach(function (f) { if (f !== 'av_7h7i' && f !== 'av_kuerzung_pct') av[f] = ev(f); });
        var w = AnlageVKern.wirkung(av, wk);
        jahre.push({ ein: ein + w.ein, wk: wk + w.wk });
      });
    } catch (e) { jahre = []; }
    finally { _dpVbCache.aktiv = false; }
  }
  var r = AnlageVKern.verbilligt({ quote: q.quote, jahre: jahre });
  _dpVbCache.schluessel = key; _dpVbCache.wert = r;
  return r;
}

function _computeYearTotal(year, yearIdx, vorgabe, ohneVortrag) {
  var auto = vorgabe ? {} : _computeAutoForYear(yearIdx, year, true);
  var fields = [
    'schuldzinsen', 'kontofuehrung', 'bereitstellung', 'notar_grundschuld',
    'vermittlung', 'finanz_sonst',
    'nk_umlf', 'nk_n_umlf', 'betr_sonst',
    'hausverwaltung', 'steuerber', 'porto', 'verw_sonst',
    'fahrtkosten', 'verpflegung', 'hotel', 'inserat', 'gericht', 'telefon',
    'sonst_kosten', 'afa', 'sonst_bewegl_wg',
    'anschaffungsnah', 'erhaltungsaufwand',
    'einnahmen_km', 'einnahmen_nk'
  ];
  var values = {};
  fields.forEach(function(f) {
    values[f] = vorgabe ? (Number(vorgabe[f]) || 0) : _getEffectiveValue(year, f, auto[f]);
  });

  /* v1258 · Die Aufteilung von `afa` mitführen.
     `fields` listet nur Formularfelder — Werte, die der Nutzer
     überschreiben kann. `_afaLinear` und `_afaSonder7b` sind keine
     Eingaben, sondern eine Auskunft darüber, woraus `afa` besteht; sie
     gehören deshalb NICHT in die Liste und nicht durch
     _getEffectiveValue.

     Der Kommentar bei tax.js:1061 behauptete seit v1225, diese Funktion
     reiche die beiden weiter. Sie tat es nicht — sie baut `values`
     ausschliesslich aus `fields`. Gemessen am 08.09.2026: `afa` kam mit
     1936 an, beide Unterstrich-Felder als undefined. Zurückgenommen und
     hier behoben.

     Bei einem GESPEICHERTEN Satz (`vorgabe`) kommen sie aus der
     Datenbank und heissen dort afa_linear / afa_sonder_7b. Fehlen sie —
     jeder Satz vor v1258 — bleibt es bei null, NICHT bei 0: „nicht
     erhoben" ist etwas anderes als „kein Paragraf 7b". */
  if (vorgabe) {
    values._afaLinear   = (vorgabe.afa_linear    != null) ? Number(vorgabe.afa_linear)    : null;
    values._afaSonder7b = (vorgabe.afa_sonder_7b != null) ? Number(vorgabe.afa_sonder_7b) : null;
  } else {
    values._afaLinear   = (auto._afaLinear   != null) ? auto._afaLinear   : null;
    values._afaSonder7b = (auto._afaSonder7b != null) ? auto._afaSonder7b : null;
  }

  // Werbungskosten — umlagefähige NK ist Teil davon (Excel-Logik: durchlaufender Posten)
  var werbungskosten =
    values.schuldzinsen + values.kontofuehrung + values.bereitstellung +
    values.notar_grundschuld + values.vermittlung + values.finanz_sonst +
    values.nk_umlf + values.nk_n_umlf + values.betr_sonst +
    values.hausverwaltung + values.steuerber + values.porto + values.verw_sonst +
    values.fahrtkosten + values.verpflegung + values.hotel + values.inserat +
    values.gericht + values.telefon + values.sonst_kosten +
    values.afa + values.sonst_bewegl_wg +
    (values.anschaffungsnah || 0) + (values.erhaltungsaufwand || 0);

  // Einnahmen V+V = Kaltmiete + Nebenkosten umlagefähig
  var einnahmen = values.einnahmen_km + values.einnahmen_nk;

  /* v3800 · Die weiteren Angaben der Anlage V (js/anlage-v-kern.js): zusaetzliche Einnahmen und
     Werbungskosten, die DealPilot nicht selbst rechnet (Umsatzsteuer, Zuschuesse, Renten, §§ 7h/7i,
     Nachzahlungen der Nebenkosten ...), dazu die Kuerzung bei verbilligter Vermietung. Ohne Eintrag
     ist jede Wirkung 0 - bitgleich zu vorher. Gespeicherter Satz (vorgabe): aus vorgabe.anlage_v. */
  var _avK = window.AnlageVKern, _avAuto = (vorgabe && vorgabe.anlage_v && typeof vorgabe.anlage_v === 'object') ? vorgabe.anlage_v : {};
  var _avWerte = {}, _avW = { ein: 0, wk: 0, kuerzung: 0 };
  var _avVb = null;
  if (_avK) {
    var _avAbh = { av_anteil_pct: 1, av_angeh_flag: 1, av_kuerzung_pct: 1 };
    _avK.SCHLUESSEL.forEach(function (f) {
      if (!vorgabe && _avAbh[f]) return;
      _avWerte[f] = vorgabe ? (Number(_avAuto[f]) || 0) : (Number(_getEffectiveValue(year, f, auto[f] || 0)) || 0);
      values[f] = _avWerte[f];
    });
    if (!vorgabe) {
      /* v3800b · Vorschlaege, die von anderen Angaben abhaengen (die eigene Angabe schlaegt sie) */
      var _wflA = _avWerte.av_wohnflaeche, _eigA = _avWerte.av_eigen_qm;
      auto.av_anteil_pct = (_wflA > 0 && _eigA > 0 && _eigA < _wflA) ? Math.round((_wflA - _eigA) / _wflA * 10000) / 100 : 100;
      auto.av_angeh_flag = _avWerte.av_angehoerige > 0 ? 1 : 2;
      _avVb = _dpVerbilligt(year);
      auto.av_kuerzung_pct = (_avVb && _avVb.pct) || 0;
      ['av_anteil_pct', 'av_angeh_flag', 'av_kuerzung_pct'].forEach(function (f) { _avWerte[f] = Number(_getEffectiveValue(year, f, auto[f])) || 0; values[f] = _avWerte[f]; });
    }
    _avW = _avK.wirkung(_avWerte, werbungskosten);
    einnahmen += _avW.ein;
    werbungskosten += _avW.wk;
  }

  /* Ergebnis: Kuerzung bei verbilligter Vermietung mindert die Werbungskosten (das Formular fuehrt sie
     in voller Hoehe, das Finanzamt kuerzt). werbungskosten bleibt der Betrag der Summenzeile. */
  var ergebnis = einnahmen - werbungskosten + _avW.kuerzung;

  // Steuer: zvE base + ergebnis
  // V275-tax-cards-zve: Jahr-spezifisches zvE aus DealPilotTaxPeriods

  /* v2890: zvE und Bestandssaldo ueber den EINEN Weg (_dpSteuerBasis),
     derselbe wie die Ergebnisbox. Mit `vorgabe` rechnet diese Funktion fuer
     ein FREMDES Objekt (Steuer-Mappe): der Saldo haengt am Kaufdatum des
     geoeffneten Objekts und gehoert dort nicht hin - dann nur das zvE. */
  var _basis = window._dpSteuerBasis(year);
  var _zveOhneBestand = _basis.zve;
  var _saldo = vorgabe ? 0 : _basis.saldo;
  var baseIncome = vorgabe ? _basis.zve : _basis.basis;
  /* v2891: Steuerlast des Jahres (Splitting, Soli, Kirchensteuer aus den
     Steuerangaben) und ein Verlustvortrag aus den Vorjahren dieses Objekts. */
  var _vortrag = (vorgabe || ohneVortrag) ? 0 : _dpVerlustvortragBis(yearIdx);
  /* v3268 · GbR: nur DEIN Anteil geht in dein zvE (Marcel 09.11.2026). Die
     Einkuenfte der GbR werden gesondert und einheitlich festgestellt (§ 180
     Abs. 1 S. 1 Nr. 2 Buchst. a AO) und nach dem Gewinnverteilungsschluessel
     zugerechnet. `ergebnis` bleibt das GANZE Ergebnis des Objekts (Anzeige,
     wk_per_year-Snapshot — _getBestandLossesForYear rechnet den Anteil dort
     selbst), `ergebnisAnteil` ist dein Teil. Privat und GmbH: Anteil 1, dann
     wird nicht multipliziert (bit-gleich). Fuer ein fremdes Objekt (vorgabe,
     Steuer-Mappe) ist der Halter hier nicht bekannt -> 1. */
  var _gbrAnt = vorgabe ? 1 : _dpGbrAnteil();
  var ergebnisAnteil = (_gbrAnt !== 1) ? ergebnis * _gbrAnt : ergebnis;
  var _genutzt = 0;
  if (_vortrag > 0) _genutzt = Math.min(_vortrag, Math.max(0, baseIncome + ergebnisAnteil));
  var impact = Tax.calcImmoTaxImpact(baseIncome, ergebnisAnteil - _genutzt, year);
  impact.vortragGenutzt = _genutzt;
  impact.vortragVorhanden = _vortrag;
  /* v5250f2 · Verlustrücktrag (§ 10d Abs. 1): Erstattung der Vorjahre gehört in die Spalte des Verlustjahres */
  impact.ruecktrag = 0; impact.ruecktragErstattung = 0; impact.ruecktragJahre = [];
  if (!vorgabe && !ohneVortrag && baseIncome + ergebnisAnteil < 0 && yearIdx >= 0) {
    var _rt = _dpVerlustPlan().rt[yearIdx];
    if (_rt && _rt.betrag > 0) {
      impact.ruecktrag = _rt.betrag; impact.ruecktragErstattung = _rt.erstattung; impact.ruecktragJahre = _rt.jahre;
      impact.verlustUeberhang = Math.max(0, (impact.verlustUeberhang || 0) - _rt.betrag);
      impact.refund += _rt.erstattung; impact.taxDelta -= _rt.erstattung;
    }
  }

  return {
    auto: auto,
    values: values,
    werbungskosten: werbungskosten,
    einnahmen: einnahmen,
    ergebnis: ergebnis,
    ergebnisAnteil: ergebnisAnteil,   /* v3268: dein Anteil (GbR), sonst = ergebnis */
    gbrAnteil: _gbrAnt,
    /* v1225 · DIE AfA IST EINE ZAHL, ABER ZWEI FORMULARZEILEN.
       Zeile 35 der Anlage V heisst woertlich „Absetzung fuer Abnutzung fuer
       Gebaeude (OHNE Betraege in den Zeilen 36 bis 41)"; die Sonderab-
       schreibung nach § 7b gehoert in Zeile 38. Oben wird beides zu einem
       Feld addiert (afa = afaGebaeude + afaSonder7bJahr), und der gespeicherte
       Steuersatz hat nur eine Spalte dafuer.

       Hier wird nichts neu gerechnet und nichts umgebaut — die beiden Summanden
       werden nur MITGETEILT, damit die Anlage-V-Seite sie trennen kann.

       Nur ohne `vorgabe`: mit Vorgabe rechnet diese Funktion fuer ein FREMDES
       Objekt (Steuer-Mappe), und State._afaSeries* gehoert zum geoeffneten.
       Ein Wert aus dem falschen Objekt waere schlimmer als keiner — deshalb
       dann null, was „nicht bekannt" heisst und auf dem Blatt auch so steht. */
    afaLinear:    vorgabe ? null : (auto._afaLinear != null ? auto._afaLinear : null),
    afaSonder7b:  vorgabe ? null : (auto._afaSonder7b != null ? auto._afaSonder7b : null),
    /* v3800 · Anlage V: verteilte Erhaltung je Ursprungsjahr, Gesamtaufwand, ungeteilte Zusatzeinnahmen,
       Kuerzung. Beim gespeicherten Satz aus anlage_v (_erhV/_erhG/_zeUngeteilt), sonst aus der Rechnung. */
    erhV: vorgabe ? (_avAuto._erhV || null) : (auto._erhV || null),
    erhG: vorgabe ? (Number(_avAuto._erhG) || 0) : (auto._erhG || 0),
    zeUngeteilt: vorgabe ? (Number(_avAuto._zeUngeteilt) || 0) : ((auto._zeGarage ? 0 : auto._zeUngeteilt) || 0),
    /* v3800b · Einzelangaben, AfA-Art, Kaufjahr, §§ 7h/7i, verbilligte Vermietung (Auskunft fuer das Blatt) */
    einheiten: vorgabe ? (_avAuto._einheiten || null) : (auto._einheiten || null),
    afaArt: vorgabe ? (_avAuto._afa || null) : (auto._afaArt || null),
    kaufjahr: vorgabe ? (Number(_avAuto._kj) || null) : (auto._kaufjahr || null),
    av7h: vorgabe ? (_avAuto._av7h || null) : ((auto._av7h && Math.abs((values.av_7h7i || 0) - (auto.av_7h7i || 0)) < 0.005) ? auto._av7h : null),   /* von Hand geaendert: ohne Satz-Angabe */
    verbilligt: vorgabe ? (_avAuto._vb ? { grund: String(_avAuto._vb) } : null)
      : ((_avVb && _avVb.grund && Math.abs((_avWerte.av_kuerzung_pct || 0) - (_avVb.pct || 0)) < 0.005) ? _avVb : null),
    avKuerzung: _avW.kuerzung,
    refund: impact.refund,
    taxDelta: impact.taxDelta,
    /* v1133-steuerwirkung: calcImmoTaxImpact rechnet ESt vorher/nachher und
       beide Steuersaetze ohnehin — bisher wurden davon nur zwei Werte
       weitergereicht. Das Finanzamt-PDF soll die Wirkung zeigen wie Marcels
       Immokalk („Steuer Verlust/Ueberschuss pro Jahr / pro Monat"), und
       dafuer braucht es die ganze Auskunft. Nichts neu gerechnet. */
    zve: baseIncome,
    zveOhneBestand: _zveOhneBestand,   /* v2890: Ausgangs-zvE vor dem Saldo */
    bestandSaldo: _saldo,
    zveQuelle: _basis.source,
    impact: impact
  };
}

/**
 * Render the yearly tax form.
 * Two modes: 'quick' (collapsed grid) and 'detail' (full Excel-like form per year).
 */
/* v3348 · Marcel 13.11.2026 (Abgleich mit einem Steuer-Ratgeber für Vermieter): zwei Hinweise nach Jahreszeit.
   Oktober bis Dezember: Abflussprinzip (§ 11 Abs. 2 EStG) mit 10-Tage-Regel für wiederkehrende Zahlungen.
   Januar bis März: Teilerlass der Grundsteuer bei Ertragsminderung (§ 34 GrStG: Rohertrag um mehr als 50 %
   gemindert 25 %, bei 100 % 50 %, ohne eigenes Verschulden), Antrag bis 31. März des Folgejahres (§ 35 GrStG).
   Kundentext nur mit Punkt und Komma (Marcel 12.11.). */
function _ytfJahresHinweise(heute) {
  var d = heute || new Date(), m = d.getMonth() + 1, j = d.getFullYear(), t = '';
  /* v3691 · § 11 EStG (Zu- und Abfluss) gilt nicht fuer die GmbH, sie bilanziert periodengerecht */
  if (m >= 10 && !_dpBegriff().corp) t = '<b>Jahresende.</b> Was du bis zum 31.12. bezahlst, zählt steuerlich noch für ' + j
    + '. Wer eine Reparatur ohnehin plant, senkt mit der Zahlung in diesem Jahr die Steuer ' + j + '. Wiederkehrende Zahlungen wie Zinsen oder Hausgeld,'
    + ' die bis 10 Tage um den Jahreswechsel fließen, gehören in das Jahr, für das sie gezahlt werden (§ 11 EStG).';
  else if (m <= 3) t = '<b>Grundsteuer.</b> Stand im Jahr ' + (j - 1) + ' eine Wohnung ohne dein Verschulden leer oder fiel die Miete stark aus,'
    + ' kannst du bis zum 31.03.' + j + ' bei der Gemeinde einen Teilerlass beantragen. Fehlt mehr als die Hälfte des üblichen Rohertrags,'
    + ' werden 25 % erlassen, fehlt er ganz, 50 % (§§ 34, 35 GrStG).';
  if (!t) return '';
  /* v4014 · Marcel 23.11.2026: „viel Text“ im Kopf. Gemessen bei 390 px: der Hinweis stand mit 189 px offen
     ueber dem Formular. Jetzt eine Zeile (die fette Ueberschrift), Antippen klappt den Text auf. */
  var _kurz = (t.match(/^<b>([^<]+)<\/b>/) || [])[1] || 'Hinweis';
  return '<details class="ytf-hinweis" style="margin:8px 0 12px;padding:8px 12px;border-left:3px solid var(--gold, var(--wl-c9a84c, #C9A84C));background:color-mix(in srgb, var(--gold, var(--wl-c9a84c, #C9A84C)) 8%, transparent);border-radius:6px;font-size:12.5px;line-height:1.5">'
    + '<summary style="cursor:pointer;font-weight:600">' + _kurz.replace(/\.$/, '') + ': Tipp zur Jahreszeit</summary><div style="margin-top:6px">'
    + t.replace(/^<b>[^<]+<\/b>\s*/, '') + ' <span style="color:var(--muted)">Hinweis, keine Steuerberatung.</span></div></details>';
}
if (typeof window !== 'undefined') window._ytfJahresHinweise = _ytfJahresHinweise;

/* v4014 · Stil fuer Kopf und Leiste der Karte „Steuerformular pro Jahr“ (index.html .tax-module-card).
   Gemessen 23.11.2026 bei 390 px: Kopf 159 px, Erklaerung 74 px, Belege-Block 157 px, Leiste 185 px,
   Jahreszeit-Hinweis 189 px = 764 px vor dem ersten Feld. Erklaerungen klappen jetzt ueber das i auf. */
function _ytfStil() {
  if (document.getElementById('ytf-stil-v4014')) return;
  var s = document.createElement('style'); s.id = 'ytf-stil-v4014';
  /* #s3-tax-Anker (1,x,x): .sec button:not(...)x n setzt background:#fff !important mit vielen Klassen (gemessen v4014) */
  var C = 'html body #s3-tax .tax-module-card';
  s.textContent = [
    C + ' > p.hint.ytf-erkl:not(.auf){display:none !important}',
    C + ' > p.hint.ytf-erkl{margin:8px 0 10px !important;font-size:12px;line-height:1.5}',
    C + ' .ytf-i{display:inline-grid;place-items:center;width:18px;height:18px;min-width:18px !important;min-height:18px !important;padding:0 !important;margin:0 0 0 6px;border-radius:50%;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 55%, transparent) !important;background:transparent !important;color:var(--wl-b8932f, #b8932f) !important;font:600 11px/1 Inter,sans-serif !important;letter-spacing:0 !important;text-transform:none !important;cursor:pointer;vertical-align:2px;box-shadow:none !important}',
    C + ' .ytf-i[aria-expanded="true"],' + C + ' .ytf-i:hover{background:color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 16%, transparent) !important}',
    C + ' .ytf-belege{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 12px}',
    C + ' .ytf-belege > .hint:not(.auf){display:none !important}',
    C + ' .ytf-belege > .hint{flex:1 1 100% !important;min-width:0 !important;margin:4px 0 0 !important}',
    /* die Leiste */
    C + ' .ytf-bar{display:flex !important;align-items:center;gap:6px !important;flex-wrap:wrap;padding:6px !important;margin:0 0 12px !important;border:1px solid var(--border, #E6E0D3);border-radius:10px;background:#FBFAF6}',
    C + ' .ytf-bar .ytf-mode-toggle{display:inline-flex;border:1px solid var(--border, #E6E0D3);border-radius:8px;overflow:hidden;flex:0 0 auto}',
    C + ' .ytf-bar .ytf-mode-btn{height:34px !important;min-height:34px !important;padding:0 14px !important;border:0 !important;border-radius:0 !important;background:#fff !important;color:#6B6460 !important;font:600 12px Inter,sans-serif !important;box-shadow:none !important}',
    C + ' .ytf-bar .ytf-mode-btn.active{background:#141210 !important;color:var(--wl-e8cc7a, #E8CC7A) !important}',
    C + ' .ytf-bar .ytf-bar-knoepfe{display:flex;gap:6px;margin-left:auto;flex-wrap:wrap}',
    C + ' .ytf-bar .ytf-bar-btn{height:34px !important;min-height:34px !important;padding:0 12px !important;border:1px solid var(--border, #E6E0D3) !important;border-radius:8px !important;background:#fff !important;color:#2A2727 !important;font:600 12px Inter,sans-serif !important;white-space:nowrap;cursor:pointer;box-shadow:none !important}',
    C + ' .ytf-bar .ytf-bar-btn:hover{border-color:var(--wl-c9a84c, #C9A84C) !important}',
    '@media (max-width:640px){'
      + C + ' .ytf-bar .ytf-mode-toggle{flex:1 1 100%}'
      + C + ' .ytf-bar .ytf-mode-btn{flex:1 1 50%}'
      + C + ' .ytf-bar .ytf-bar-knoepfe{flex:1 1 100%;margin-left:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:6px}'
      + C + ' .ytf-bar .ytf-bar-btn{padding:0 6px !important;min-width:0 !important;overflow:hidden;text-overflow:ellipsis}'
      + C + ' .fa-pdf-ctrl{display:grid !important;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px !important}'
      + C + ' .fa-pdf-ctrl > label[for="fa-pdf-year"]{grid-column:1}'
      + C + ' .fa-pdf-ctrl > #fa-pdf-year{min-width:0 !important;width:100% !important;height:38px}'
      + C + ' .fa-pdf-ctrl > button{grid-column:1 / -1;justify-content:center}'
      + C + ' .ytf-belege > .btn{flex:1 1 auto}'
    + '}'
  ].join('\n');
  document.head.appendChild(s);
}
/* v4014 · i-Symbol: klappt die Erklaerung auf (Handy hat kein Hover), title fuer den Browser */
function _ytfErklaeren(btn, sel) {
  var z = btn && btn.closest('.tax-module-card'); if (!z) return;
  var e = z.querySelector(sel); if (!e) return;
  var auf = !e.classList.contains('auf');
  e.classList.toggle('auf', auf); btn.setAttribute('aria-expanded', auf ? 'true' : 'false');
}
if (typeof window !== 'undefined') window._ytfErklaeren = _ytfErklaeren;
if (typeof document !== 'undefined') { try { if (document.head) _ytfStil(); else document.addEventListener('DOMContentLoaded', _ytfStil); } catch (e) {} }

function renderYearlyTaxForm() {
  var box = document.getElementById('yearly-tax-form-box');
  if (!box) return;
  if (!State.cfRows || !State.cfRows.length) {
    box.innerHTML = '<div style="text-align:center;color:var(--muted);padding:20px">Bitte erst Werte eingeben</div>';
    return;
  }

  var mode = window._taxFormMode || 'quick';
  /* v3910 · Marcel 20.11.2026: „Fortgeschritten bekommen den Quick-Modus und ab Experte bekommst du alles.“
     Unter Experte gibt es den Detail-Modus nicht, auch keinen Knopf dafür (Einsteiger sieht die Karte gar nicht,
     detailgrad-zuordnung). Die Wahl bleibt gemerkt und greift wieder, sobald Experte gewählt ist. */
  var _dgYtf = (window.DpDetailgrad && typeof DpDetailgrad.stufe === 'function') ? DpDetailgrad.stufe() : 3;
  if (_dgYtf < 3) mode = 'quick';
  var startYear = _v269_getStartYear(); // V269a1
  var years = [];
  var nYears = Math.min(15, State.cfRows.length);
  for (var i = 0; i < nYears; i++) years.push({ idx: i, year: startYear + i });

  _ytfStil();   /* v4014 */
  /* v4014 · Marcel 23.11.2026: Quick/Detail, Belege je Jahr, Vorschläge wiederherstellen und Jahre standen bei
     390 px in vier Zeilen ohne Linie (185 px). Jetzt EINE Leiste mit Rahmen: Umschalter links, die Knoepfe
     gleich hoch daneben (am Handy darunter in einer Reihe). */
  var _knoepfe =
      /* v4100 · Marcel 23.11.2026: „Belege je Jahr“ ist im Knopf „Belege & Unterlagen“ aufgegangen (ein Fenster, zwei Reiter) */
      '<button type="button" class="ytf-bar-btn" onclick="resetAllTaxOverrides()" title="Vorschläge wiederherstellen: alle manuellen Eingaben zurücksetzen">↺ Vorschläge</button>' +
      /* v3363 · Jahresbuch (Ist-Miete je Jahr, Status der Steuer) - dieselbe Eingabe wie im Reiter Miete */
      (window.DpJahresbuch && window.DpJahresbuch.verfuegbar() ? '<button type="button" class="ytf-bar-btn" onclick="DpJahresbuch.oeffnen()" title="Ist-Miete, Restschuld und Status der Steuer je Jahr">Jahre</button>' : '');
  var html =
    '<div class="ytf-toolbar ytf-bar">' +
      (_dgYtf < 3 ? '' : '<div class="ytf-mode-toggle">' +
        '<button type="button" class="ytf-mode-btn ' + (mode === 'quick' ? 'active' : '') + '" onclick="setTaxFormMode(\'quick\')" title="Quick-Modus">Quick</button>' +
        '<button type="button" class="ytf-mode-btn ' + (mode === 'detail' ? 'active' : '') + '" onclick="setTaxFormMode(\'detail\')" title="Detail-Modus">Detail</button>' +
      '</div>') +
      '<div class="ytf-bar-knoepfe">' + _knoepfe + '</div>' +
    '</div>';

  html += _ytfJahresHinweise();
  if (mode === 'quick') {
    html += _renderQuickForm(years);
  } else {
    html += _renderDetailForm(years);
  }

  box.innerHTML = html;
}

/* v2194 · N62.10 · Marcel: „das Vorjahr duplizieren … ausser die, die fest sind,
   wie Schuldzinsen oder AfA.“ Je Feld entschieden (Felder aus _computeAutoForYear):
   FEST, nie kopiert: schuldzinsen (sinken mit der Restschuld), afa, sonst_bewegl_wg
   (AfA), anschaffungsnah, erhaltungsaufwand (verteilt), notar_grundschuld,
   vermittlung, bereitstellung (einmalig), einnahmen_km (Miete nach Plan),
   inserat, gericht (Einzelfall).
   WIEDERKEHREND, kopiert: die Liste unten. Kopiert werden nur EIGENE Werte des
   Vorjahres, und nur in Felder, die im Zieljahr noch keinen eigenen Wert haben. */
var YTF_WIEDERKEHREND = ['hausverwaltung', 'nk_umlf', 'nk_n_umlf', 'einnahmen_nk', 'kontofuehrung',
  'steuerber', 'telefon', 'porto', 'fahrtkosten', 'verpflegung', 'hotel', 'betr_sonst', 'verw_sonst',
  'finanz_sonst', 'sonst_kosten'];
function _ytfVorjahrUebernehmen(year) {
  var n = 0, schon = 0;
  YTF_WIEDERKEHREND.forEach(function (f) {
    var v = _getYearOverride(year - 1, f);
    if (v === undefined || v === null || v === '') return;
    if (_getYearOverride(year, f) !== undefined) { schon++; return; }
    _setYearOverride(year, f, v); n++;
  });
  renderYearlyTaxForm();
  if (typeof renderTaxTimeline === 'function') renderTaxTimeline();
  if (typeof calc === 'function') setTimeout(calc, 50);
  var msg = n ? ('✓ ' + n + ' wiederkehrende Werte aus ' + (year - 1) + ' übernommen' + (schon ? ' (' + schon + ' hatten schon eigene Werte)' : '') + ' — Schuldzinsen, AfA und Einmaliges bleiben')
    : ('In ' + (year - 1) + ' stehen keine eigenen Werte für wiederkehrende Posten' + (schon ? ' (oder sie sind in ' + year + ' schon eingetragen)' : '') + '.');
  if (typeof toast === 'function') toast(msg);
}
window._ytfVorjahrUebernehmen = _ytfVorjahrUebernehmen;

function setTaxFormMode(m) {
  window._taxFormMode = m;
  renderYearlyTaxForm();
}
/* v3900 · Detailgrad gewechselt: die Hinweise „einzeln ab Detailgrad …" und „sonst ab …" haengen an der
   gewaehlten Stufe - das Steuerformular neu aufbauen (die Zeilen selbst blendet style.css aus). */
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !window._ytfDgHoerer) {
  window._ytfDgHoerer = true;
  /* v3900a · Steuerverlauf neu zeichnen, wenn die Mietspiegel-Werte nachkommen (potenzial.js msWerteNachladen) -
     sonst bleibt er mit dem Stand vor den Soll-Mieten stehen. Gebuendelt, weil je Wohnung ein Ereignis kommt. */
  var _dpMsT = null;
  window.addEventListener('dp:mietspiegel-werte', function () {
    clearTimeout(_dpMsT);
    _dpMsT = setTimeout(function () { try { if (window.State && State.cfRows && State.cfRows.length && typeof renderTaxTimeline === 'function') renderTaxTimeline(); } catch (e) {} }, 250);
  });
  window.addEventListener('dp:detailgrad', function () {
    /* v3910 · jeder Wechsel baut neu: Detail-Modus und sein Knopf hängen jetzt an der Stufe */
    try { if (document.querySelector('#yearly-tax-form-box .ytf-toolbar')) renderYearlyTaxForm(); } catch (e) {}
  });
}

function resetAllTaxOverrides() {
  if (!confirm('Alle manuellen Jahres-Eingaben zurücksetzen?')) return;
  window._taxYearlyOverrides = {};
  renderYearlyTaxForm();
  if (typeof renderTaxTimeline === 'function') renderTaxTimeline();
  toast('✓ Alle Vorschläge wiederhergestellt');
}

function _renderQuickForm(years) {
  var _corp = !!_dpBegriff().corp;   /* v3691 */
  var html = '<div class="ytf-quick-wrap" data-dg-stufe="1"><table class="ytf-table"><thead><tr>' +
    '<th>Jahr</th>' +
    '<th class="num">' + (_corp ? 'Betriebseinnahmen' : 'Einnahmen V+V') + '</th>' +
    '<th class="num">Schuldzinsen</th>' +
    '<th class="num">AfA</th>' +
    '<th class="num">Bewirtschaftung</th>' +
    '<th class="num">' + (_corp ? 'Sonstige Betriebsausgaben' : 'Sonstige WK') + '</th>' +
    /* v3074 · Marcel 02.11.2026: „stehen die Erhaltung unten bei Steuer im Detail drin?" - im Detail ja
       (6.5), hier fehlte sie: Westerfeldstr. 2028 erklärten die Spalten 39.976 von 69.242 € Werbungskosten. */
    '<th class="num" title="Erhaltungsaufwand und anschaffungsnahe Herstellungskosten des Jahres (im Detail-Modus einzeln, ab Detailgrad Experte)">Erhaltung / Sanierung</th>' +
    '<th class="num ytf-result">' + (_corp ? '= Ergebnis vor Steuern' : '= Verlust/Überschuss') + '</th>' +
    '<th class="num ytf-result"' + (_corp ? ' title="Körperschaftsteuer, Soli und Gewerbesteuer der Gesellschaft auf alle ihre Objekte, nach Verlustvortrag (wie im Jahresabschluss)"' : '') + '>' + (_corp ? 'Steuer der GmbH (alle Objekte)' : 'Steuer-Effekt') + '</th>' +
    (window.DpJahresbuch ? '<th title="geplant, erklärt oder Bescheid. Ein Bescheid sperrt nichts, beim Ändern fragt DealPilot nach.">Status</th>' : '') +   /* v3363 · E6 */
    '</tr></thead><tbody>';

  years.forEach(function(y) {
    var totals = _computeYearTotal(y.year, y.idx);
    var v = totals.values;
    var bewirt = v.nk_n_umlf + v.betr_sonst;
    var sonst = v.kontofuehrung + v.bereitstellung + v.notar_grundschuld +
                v.vermittlung + v.finanz_sonst + v.hausverwaltung + v.steuerber +
                v.porto + v.verw_sonst + v.fahrtkosten + v.verpflegung +
                v.hotel + v.inserat + v.gericht + v.telefon + v.sonst_kosten +
                v.sonst_bewegl_wg +
                (window.AnlageVKern ? AnlageVKern.wirkung(v, 0).wk : 0);   /* v3800: weitere Werbungskosten der Anlage V */

    // V63.58: Math.round().toLocaleString() liefert für negative Zahlen "-1.701", für
    // positive "1.701" → wir hängen nur bei positiven manuell ein '+' davor (Minus ist schon da).
    var refundColor = totals.refund >= 0 ? 'var(--green)' : 'var(--red)';
    var refundSign = totals.refund > 0 ? '+' : '';
    var ergSign = totals.ergebnis > 0 ? '+' : '';

    html += '<tr>' +
      '<td class="ytf-year">' + y.year + '</td>' +
      _ytfCell(y.year, 'einnahmen_km', v.einnahmen_km, totals.auto.einnahmen_km) +
      _ytfCell(y.year, 'schuldzinsen', v.schuldzinsen, totals.auto.schuldzinsen) +
      _ytfCell(y.year, 'afa', v.afa, totals.auto.afa) +
      _ytfCellComputed(bewirt) +
      _ytfCellComputed(sonst) +
      _ytfCellComputed((v.erhaltungsaufwand || 0) + (v.anschaffungsnah || 0)) +   /* v3074 */
      '<td class="num ytf-result" style="color:' + (totals.ergebnis >= 0 ? 'var(--gold-d)' : 'var(--green)') + '">' +
        ergSign + (Math.round(totals.ergebnis) || 0).toLocaleString('de-DE') + ' €</td>' +   /* v4810: kein Minus vor null */
      (function () { var _st = _ytfSteuerAnzeige(y.year, totals);   /* v3691 */
        return '<td class="num ytf-result" style="color:' + _st.color + ';font-weight:700"' + (_st.title ? ' title="' + _st.title + '"' : '') + '>' + _st.text + '</td>'; })() +
      (window.DpJahresbuch ? '<td>' + (y.year <= new Date().getFullYear()
        ? '<select data-jb-status-jahr="' + y.year + '" onchange="DpJahresbuch.statusSetzen(' + y.year + ', this.value)" aria-label="Status der Steuer ' + y.year + '">'
          + DpJahresbuch.STATUS.map(function (s) { return '<option value="' + s[0] + '"' + (DpJahresbuch.status(y.year) === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>'
        : '–') + '</td>' : '') +   /* v3363 */
    '</tr>';
  });

  html += '</tbody></table></div>' +
    '<p class="hint" style="margin-top:8px">' +
      '💡 Klicke ein Feld an, um den App-Vorschlag manuell zu überschreiben (z.B. tatsächliche ' + _dpBegriff().wort + ' lt. ' + (_dpBegriff().corp ? 'Buchhaltung' : 'Steuerbescheid') + '). ' +
      'Der Pfeil ↺ neben einem überschriebenen Wert setzt ihn auf den Vorschlag zurück. ' +
      'Umlagefähige Nebenkosten sind Einnahme und ' + _dpBegriff().wort + ' zugleich und heben sich auf. Sie stehen einzeln im Detail-Modus, ab Detailgrad Experte.' +
    '</p>';

  return html;
}

function _renderDetailForm(years) {
  // Show one year at a time with a year selector
  var selected = window._detailYearIdx;
  if (selected == null || selected >= years.length) selected = 0;

  var y = years[selected];
  var totals = _computeYearTotal(y.year, y.idx);
  var v = totals.values;

  var html = '<div class="ytf-detail-wrap" data-dg-stufe="1">' +   /* v3900 · Karte ab Einsteiger, Zeilen je Stufe */
    '<div class="ytf-year-selector">' +
      '<label>' + (_dpBegriff().corp ? 'Geschäftsjahr' : 'Veranlagungsjahr') + ': </label>' +   /* v3691 */
      '<select onchange="window._detailYearIdx=parseInt(this.value);renderYearlyTaxForm()">';
  years.forEach(function(yy, i) {
    html += '<option value="' + i + '"' + (i === selected ? ' selected' : '') + '>' + yy.year + '</option>';
  });
  html += '</select>'
    /* v2194 · N62.10 Vorjahr uebernehmen - nur die WIEDERKEHRENDEN Posten */
    + (selected > 0 ? '<button type="button" class="btn btn-outline btn-sm ytf-vorjahr" style="margin-left:10px" onclick="_ytfVorjahrUebernehmen(' + y.year + ')" title="Übernimmt deine eigenen Werte aus ' + (y.year - 1) + ' für wiederkehrende Posten (Hausverwaltung, Nebenkosten, Kontoführung, Steuerberater, Telefon, Porto, Fahrten, sonstige Kosten). Nicht übernommen werden feste Werte wie Schuldzinsen, AfA, Erhaltungsaufwand oder Notar.">⧉ Werte aus ' + (y.year - 1) + ' übernehmen</button>' : '')
    + '</div>';

  // Hilfetexte zu jedem Feld (Punkt 8)
  var helpTexts = {
    schuldzinsen: 'Zinsen für das Immobiliendarlehen (ohne Tilgung). Werden lt. Tilgungsplan automatisch berechnet, können aber überschrieben werden.',
    kontofuehrung: 'Kosten für ein separates Konto, das nur für die Immobilie geführt wird. Pauschal i.d.R. 8-12 €/Jahr.',
    bereitstellung: 'Bereitstellungszinsen für noch nicht abgerufene Darlehen. Üblich: 3% p.a. nach 3-12 zinsfreien Monaten.',
    notar_grundschuld: 'Anteilige Notarkosten für die Bestellung der Grundschuld (NICHT die Kaufvertrag-Notarkosten - die gehören zu Anschaffungskosten).',
    vermittlung: 'Provision an einen Finanzierungsvermittler oder -berater (z.B. Interhyp, Dr. Klein).',
    finanz_sonst: 'Weitere finanzierungsbezogene Kosten (z.B. Wertgutachten für die Bank).',
    nk_n_umlf: 'Betriebskosten, die NICHT auf den Mieter umgelegt werden können (z.B. Hausverwaltung, Bankgebühren, Reparaturen).',
    betr_sonst: 'Weitere Betriebskosten, die nicht in andere Kategorien passen.',
    hausverwaltung: 'Kosten der Hausverwaltung / Mietsonderverwaltung (NICHT umlagefähige Anteile).',
    steuerber: 'Anteilige Steuerberatungskosten für die V+V-Anlage (Anlage V).',
    porto: 'Porto, Briefumschläge, Büromaterial im Zusammenhang mit der Vermietung.',
    verw_sonst: 'Sonstige Verwaltungskosten.',
    fahrtkosten: 'Fahrten zur Immobilie. Nachweispflichtig: 0,30 €/km mit eigenem PKW oder Bahn-Ticket.',
    verpflegung: 'Verpflegungsmehraufwand bei mehrtägiger Anreise (Pauschalen 14/28 € je nach Dauer).',
    hotel: 'Übernachtungskosten bei Anreise (Hotel, Pension, Camping mit Beleg).',
    inserat: 'Kosten für Vermietungsanzeigen (Immoscout24, Print, etc.).',
    gericht: 'Gerichts-, Anwalts- oder Mahnkosten (z.B. Räumungsklage, Streitigkeiten).',
    telefon: 'Telefon-/Internetkosten anteilig für die Vermietungstätigkeit.',
    sonst_kosten: 'Sonstige Kosten (z. B. Strom- und Gaskosten bei Leerstand). Reparaturen gehören in den Erhaltungsaufwand.',   /* v3380: „Reparaturen unter 4.000 €" war die Vereinfachungsregel R 21.1 Abs. 2 EStR und gehoerte nicht in diese Zeile */
    afa: 'Jährliche Abschreibung des Gebäudes (i.d.R. 2% linear vom Gebäudeanteil der Anschaffungskosten).',
    sonst_bewegl_wg: 'Bewegliche Wirtschaftsgüter (Einbauküche, Möbel, Geräte) linear über ihre Nutzungsdauer (Einbauküche typisch 10 Jahre), bis 800 € netto sofort (GWG). Eigene Wirtschaftsgüter, nicht Teil der 15-%-Grenze.',   /* v3530 */
    anschaffungsnah: 'Instandsetzung und Modernisierung in den ersten 3 Jahren nach der Anschaffung. Übersteigen sie ohne Umsatzsteuer 15 % der Anschaffungskosten des Gebäudes, sind es Herstellungskosten. Sie laufen dann mit dem AfA-Satz des Gebäudes und sind nicht sofort absetzbar. § 6 Abs. 1 Nr. 1a EStG.',
    erhaltungsaufwand: 'Reparaturen und Erhaltungsmaßnahmen, die keine anschaffungsnahen Herstellungskosten sind (auch in den ersten 3 Jahren, solange die 15-%-Grenze nicht überschritten ist). Absetzbar im Jahr der Zahlung, auf Antrag verteilt auf 2 bis 5 Jahre (§ 82b EStDV).',
    einnahmen_km: 'Kaltmiete (= Nettokaltmiete + zus. Einnahmen wie Stellplatz). Wird automatisch aus Tab "Miete & Steuern" übernommen.',
    einnahmen_nk: 'Umlagefähige Nebenkosten (durchlaufender Posten). Werden automatisch aus Tab "Bewirtschaftung" übernommen.'
  };

  /* ═══ v3900 · STEUERFORMULAR NACH DEN BLOECKEN DER ANLAGE V, DREI DETAILGRAD-STUFEN ═══
     Marcel 19.11.2026: „setz das für die Steuer so um, mach das genauso" (Vorschlag: Gliederung nach den
     Bloecken der Anlage V statt der Abschnitte 1.0 bis 8.4, Stufe je Zeile). Gemessen vorher (v3820a):
     - die ganze Karte erschien erst ab Experte: die Eingaben tragen keine id, und ein Feld ohne Zuordnung
       ist in js/detailgrad.js Experte;
     - Kontofuehrung stand unter „1.0 Finanzierung", gehoert aber zu den nicht umgelegten Kosten (Zeile 78
       im Formular 2025), Bereitstellungszinsen dort zu den Schuldzinsen (48), Notar/Grundschuld,
       Vermittlung und Sonstiges Finanzierung alle in Zeile 51; „2.0 Betriebskosten" und „3.0
       Verwaltung" beide Zeile 78, Steuerberatung und Porto unter 3.0 landeten in Zeile 82, „4.0" sieben
       Felder alle Zeile 82; §§ 7h/7i stand doppelt (AfA-Karte und av_7h7i unter 8.2).
     NUR ANZEIGE: jedes data-field, jede tax_records-Spalte und jede av_*-Angabe bleibt, _computeYearTotal
     ist unveraendert. Zusammenfassungen (Geldbeschaffung, Zeile 78, Sonstige Kosten) sind Anzeige-Summen.
     STUFE je Zeile ueber data-dg-stufe (js/detailgrad.js, Regel in style.css).
     KEINE STILLE VERWERFUNG: eine Zeile ueber der gewaehlten Stufe erscheint trotzdem, sobald sie in die
     Rechnung eingeht (eigener abweichender Wert oder ein Betrag, der die Summen aendert) - ausser eine
     sichtbare Summenzeile ihres Blocks zeigt den Betrag mit „einzeln ab Detailgrad …". Summenzeilen
     erscheinen, sobald sie einen Betrag tragen.
     ZEILENNUMMER nur aus der Abschrift DIESES Jahres (AnlageVKern.zeileFuer, seit v3800 streng je Jahr);
     ohne Abschrift keine Nummer. Fruehere Hinweise zum Tooltip (v1222, v1222b, v3800) gelten weiter:
     die Nummer steht auch unter dem Info-Zeichen, mit Kennzahl und Zeilentext. */
  var _dgS = (window.DpDetailgrad && typeof DpDetailgrad.stufe === 'function') ? DpDetailgrad.stufe() : 3;
  var _dgNamen = { 1: 'Einsteiger', 2: 'Fortgeschritten', 3: 'Experte' };
  var _corpF = !!_dpBegriff().corp;
  var _avK = window.AnlageVKern || null;
  var _avT = (_avK && !_corpF) ? _avK.tabelle(y.year) : null;
  var _FL = (_avK && _avK.FELDER) || {};
  var _num = function (x) { var n = Number(x); return isFinite(n) ? n : 0; };
  var _val = function (f) { return v[f] != null ? _num(v[f]) : _num(totals.auto[f]); };
  var _eigen = function (f) {
    var ov = _getYearOverride(y.year, f);
    return ov !== undefined && ov !== null && ov !== '' && Math.abs(_num(ov) - _num(totals.auto[f])) > 0.005;
  };
  /* geht die Zeile in die Rechnung ein? Teile der Kaltmiete, Flaechen, Ankreuzfelder und Zurechnung aendern
     die Summen nicht - sie zaehlen nur mit eigenem, abweichendem Wert. */
  var _wirkt = function (f) {
    if (_eigen(f)) return true;
    var b = _val(f); if (Math.abs(b) < 0.005) return false;
    var art = _FL[f] ? _FL[f].art : 'wk';
    if (art === 'anteil_pct') return b > 0 && b < 100;
    return ['wk', 'ein', 'ein_minus', 'kuerzung_pct', 'kuerzung_betrag'].indexOf(art) >= 0;
  };
  /* v3920 · Zeilentexte und Gliederung A bis F aus dem Kern (AnlageVKern.bloecke), dieselben wie in den PDFs.
     v2948 · der AfA-Satz kommt aus dem Objekt (#afa_satz) - stand fest „linear 2%" (Westerfeldstr. 140: 6,25 %) */
  var _afaSatz = parseFloat(String((document.getElementById('afa_satz') || {}).value || '').replace(',', '.'));
  /* verbilligte Vermietung: Kuerzung ab Fortgeschritten nur, wenn die Miete unter 66 % der ortsueblichen liegt */
  var _quoteUnter66 = false;
  try { var _q66 = (typeof _mieteQuote66 === 'function') ? _mieteQuote66() : null; _quoteUnter66 = !!(_q66 && _q66.stand === 'ok' && _q66.quote < 66); } catch (_eQ) {}
  var _erhVSumme = 0;
  if (totals.erhV) Object.keys(totals.erhV).forEach(function (k) { _erhVSumme += _num(totals.erhV[k]); });

  /* Zeilenarten: { f } Eingabe (ro: nur Anzeige, mit eigenem Wert doch Eingabe, damit er zurueckgesetzt
     werden kann) · { sum: [Felder] } Anzeige-Summe · { anzeige } Auskunft ohne eigenes Feld.
     st = ab welcher Stufe, davon = Teil der Summenzeile darueber. */
  var bloecke = _avK && typeof _avK.bloecke === 'function'
    ? _avK.bloecke(y.year, { afaSatz: _afaSatz, afaArt: totals.afaArt || null, erhG: totals.erhG, quoteUnter66: _quoteUnter66, woher: true }) : [];
  bloecke.forEach(function (b) {
    if (_avT && _avT.summen && b.zus) b.zus = b.zus.filter(function (z) { return z != null; }); else b.zus = [];
    b.rows.forEach(function (r) {
      r.l = r.text;
      if (r.anzeige === 'afa7b') { r.wert = _num(totals.afaSonder7b); r.nur = r.wert > 0.005; if (!_avT) r.zeile = null; }
      if (r.anzeige === 'erhV') { r.wert = _erhVSumme; r.nur = _erhVSumme > 0.005 || _num(totals.erhG) > 0.005; if (!_avT) r.zeile = null; }
    });
  });
  /* Privatvermoegen: die Angaben der Anlage V (av_*) nur mit dem Kern und nicht fuer eine Gesellschaft (wie v3800) */
  bloecke.forEach(function (b) {
    b.rows = b.rows.filter(function (r) {
      if (r.f && r.f.indexOf('av_') === 0) return !!_avK && !_corpF && !!_FL[r.f];
      if (r.anzeige === 'afa7b' || r.anzeige === 'erhV') return r.nur;
      return true;
    });
    b.rows.forEach(function (r) { if (r.f && _FL[r.f]) helpTexts[r.f] = _FL[r.f].hilfe || ''; });
  });
  if (window._ytfBloeckeTest) window._ytfBloeckeTest(bloecke);   /* nur Pruefstand (tools/anlage-v-pruefen.mjs) */

  /* Tooltip: Erklaerung des Postens und darunter die Zeile der Anlage V DIESES Jahres (v1222, v3800 streng) */
  var _hilfe = function (f) {
    var help = helpTexts[f] || '';
    var _avZ = (_avK && !_corpF) ? _avK.zeileFuer(y.year, f) : null;
    if (_avZ) {
      var _herkunft = (_avZ.quelle === 'formular') ? 'Wörtlich aus dem Formular übernommen.'
          : (_avZ.quelle === 'auffang') ? 'Steht in keiner spezielleren Zeile, das Formular führt dafür „Sonstige Kosten".'
          : (_avZ.quelle === 'sachlogik') ? 'Zuordnung aus der Art des Aufwands, nicht aus dem Formulartext. Bitte prüfen.' : '';
      help += (help ? '\n\n' : '') + '── ANLAGE V ' + y.year + ' ──\n'
        + 'Zeile ' + _avZ.zeile + (_avZ.kz ? '  ·  Kennzahl ' + _avZ.kz : '') + '\n'
        + (_avZ.text ? _avZ.text + '\n' : '') + (_avZ.grund ? '\n' + _avZ.grund + '\n' : '') + (_herkunft ? '\n' + _herkunft : '');
    } else if (_avK && !_corpF && !_avK.tabelle(y.year) && f !== 'einnahmen_km' && f !== 'einnahmen_nk') {
      help += (help ? '\n\n' : '') + '── ANLAGE V ' + y.year + ' ──\nDer amtliche Vordruck ' + y.year + ' ist in DealPilot noch nicht abgeschrieben. '
        + 'Die Zeilennummer erscheint, sobald er vorliegt. Zeilennummern ändern sich je Veranlagungsjahr.';
    }
    return help ? ' <span class="ytf-help" title="' + help.replace(/"/g, '&quot;') + '">ℹ</span>' : '';
  };
  var _zNr = function (r) {
    if (!_avT) return null;
    if (r.zeile != null) return { zeile: r.zeile, kz: (_avT.zeilen[r.zeile] || {}).kz || null };
    if (r.sum) {
      /* eine Summe kann im Vordruck eines Jahres auf mehrere Zeilen fallen (vor 2023: Verwaltung 48, Sonstiges 50) */
      var nrs = [];
      r.sum.forEach(function (sf) { var sz = _avK.zeileFuer(y.year, sf); if (sz && nrs.indexOf(sz.zeile) < 0) nrs.push(sz.zeile); });
      nrs.sort(function (a, b) { return a - b; });
      if (nrs.length > 1) return { zeile: nrs.join(', '), kz: null, alle: nrs };
      if (nrs.length === 1) { var z1 = _avK.zeileFuer(y.year, r.zf || r.sum[0]); return { zeile: nrs[0], kz: z1 && z1.zeile === nrs[0] ? z1.kz : (_avT.zeilen[nrs[0]] || {}).kz || null }; }
      return null;
    }
    var f = r.f || r.zf; if (!f) return null;
    var z = _avK.zeileFuer(y.year, f);
    return z ? { zeile: z.zeile, kz: z.kz } : null;
  };
  var _pille = function (r) {
    var z = _zNr(r); if (!z) return '';
    return ' <span class="ytf-zeile" title="Anlage V ' + y.year + (z.alle ? ', Zeilen ' : ', Zeile ') + z.zeile + (z.kz ? ', Kennzahl ' + z.kz : '') + '">Z. ' + z.zeile + '</span>';
  };
  var _anz = function (wert, f) {
    var e = (f && _FL[f] && _FL[f].einheit) || '€';
    if (e === '€') return _ytfReadonlyValue(wert);
    return '<div class="ytf-readonly" title="Wird automatisch übernommen">' + (Math.round(_num(wert) * 100) / 100).toLocaleString('de-DE') + ' ' + e + '</div>';
  };

  bloecke.forEach(function (b) {
    if (!b.rows.length) return;
    /* gedeckt: ein Feld, das eine Summenzeile desselben Blocks mitzaehlt - es erscheint nie einzeln
       vor seiner Stufe, die Summe zeigt den Betrag */
    var gedeckt = {};
    b.rows.forEach(function (r) { if (r.sum) r.sum.forEach(function (f) { gedeckt[f] = r; }); });
    b.rows.forEach(function (r) {
      var eff = r.st, sichtbarWeil = false;
      if (r.sum) {
        if (eff > 1 && r.sum.some(function (f) { return _wirkt(f); })) { eff = 1; sichtbarWeil = r.st > _dgS; }
      } else if (r.f && !gedeckt[r.f] && eff > 1 && _wirkt(r.f)) { eff = 1; sichtbarWeil = r.st > _dgS; }
      r.eff = eff; r.sichtbarWeil = sichtbarWeil;
    });
    var minEff = Math.min.apply(null, b.rows.map(function (r) { return r.eff; }));
    var zeilen = [];
    b.rows.forEach(function (r) { var z = _zNr(r); if (z) zeilen = zeilen.concat(z.alle || [z.zeile]); });
    (b.zus || []).forEach(function (z) { if (z != null) zeilen.push(z); });
    var bereich = (_avT && zeilen.length) ? ' <span class="ytf-block-zeilen">Anlage V ' + y.year + ', Zeilen ' + Math.min.apply(null, zeilen) + ' bis ' + Math.max.apply(null, zeilen) + '</span>' : '';
    html += '<div class="ytf-section" data-ytf-block="' + b.k + '" data-dg-stufe="' + minEff + '"><div class="ytf-section-title">' + b.k + ' · ' + b.titel + bereich + '</div>' +
      '<table class="ytf-section-table"><tbody>';
    b.rows.forEach(function (r) {
      var label = r.l, zelle;
      if (r.sum) {
        var summe = 0, verborgen = 0, mitBetrag = 0, abSt = 3, abBetrag = 3;
        r.sum.forEach(function (f) {
          summe += _val(f);
          var t = null; b.rows.forEach(function (x) { if (x.f === f) t = x; });
          if (t && t.st > _dgS) { verborgen++; abSt = Math.min(abSt, t.st); if (Math.abs(_val(f)) > 0.005) { mitBetrag++; abBetrag = Math.min(abBetrag, t.st); } }
        });
        label = r.l + _pille(r);   /* v4043 · Marcel 23.11.: Summenzeilen nicht mehr fett, wie die übrigen Zeilen */
        if (verborgen) label += ' <span class="ytf-sum-hint">' + (mitBetrag ? '+' + mitBetrag + (mitBetrag === 1 ? ' Angabe' : ' Angaben') + ' mit Betrag, einzeln ab Detailgrad ' + _dgNamen[abBetrag] : 'einzeln ab Detailgrad ' + _dgNamen[abSt]) + '</span>';
        zelle = '<div class="ytf-readonly ytf-summe" title="Summe der Einzelposten">' + Math.round(summe).toLocaleString('de-DE') + ' €</div>';
      } else if (r.anzeige) {
        label = r.l + _pille(r);
        zelle = _ytfReadonlyValue(r.wert);
      } else {
        var auto = totals.auto[r.f] || 0;
        var val = v[r.f] != null ? v[r.f] : auto;
        label = r.l + _pille(r) + _hilfe(r.f) + _ytfQuelle(y.year, r.f, totals.auto);
        zelle = (r.ro && _getYearOverride(y.year, r.f) === undefined) ? _anz(val, r.f) : _ytfDetailInput(y.year, r.f, val, auto);
      }
      if (r.sichtbarWeil && !r.sum) label += ' <span class="ytf-dg-note">sonst ab Detailgrad ' + _dgNamen[r.st] + ', hier sichtbar, weil der Betrag in die Rechnung eingeht</span>';
      html += '<tr data-dg-stufe="' + r.eff + '"' + (r.f ? ' data-ytf-feld="' + r.f + '"' : '') + (r.davon ? ' class="ytf-davon"' : (r.sum ? ' class="ytf-zwischensumme"' : '')) + '>' +
        '<td class="ytf-section-label">' + label + '</td>' +
        '<td class="num">' + zelle + '</td>' +
        '<td class="ytf-bemerkung-cell">' + (r.f ? _ytfBemerkungInput(y.year, r.f) : '') + '</td></tr>';
    });
    html += '</tbody></table></div>';
  });

  // Summary box
  var _corpD = !!_dpBegriff().corp, _stD = _ytfSteuerAnzeige(y.year, totals);   /* v3691 */
  html += '<div class="ytf-summary">' +
    '<div class="ytf-sum-row"><span>' + _dpBegriff().wort + ' gesamt:</span><span class="num">' +
      Math.round(totals.werbungskosten).toLocaleString('de-DE') + ' €</span></div>' +
    '<div class="ytf-sum-row"><span>' + (_corpD ? 'Betriebseinnahmen' : 'Einnahmen V+V') + ':</span><span class="num">' +
      Math.round(totals.einnahmen).toLocaleString('de-DE') + ' €</span></div>' +
    '<div class="ytf-sum-row ytf-sum-result"><span><b>' + (_corpD ? 'Ergebnis vor Steuern' : 'Verlust/Überschuss V+V') + ':</b></span><span class="num"><b>' +
      (Math.round(totals.ergebnis) > 0 ? '+' : '') + (Math.round(totals.ergebnis) || 0).toLocaleString('de-DE') + ' €</b></span></div>' +
    '<div class="ytf-sum-row" style="color:' + _stD.color + '"' + (_stD.title ? ' title="' + _stD.title + '"' : '') + '><span><b>' + (_corpD ? 'Steuer der Gesellschaft (alle Objekte, KSt, Soli, GewSt)' : 'Steuer-Effekt') + ':</b></span><span class="num"><b>' +
      _stD.text + '</b></span></div>' +
    '</div>';

  html += '</div>';
  return html;
}

function _ytfCell(year, field, val, auto) {
  var override = _getYearOverride(year, field);
  var isOverride = override !== undefined;
  return '<td class="num ytf-cell ' + (isOverride ? 'ytf-overridden' : '') + '">' +
    '<div class="ytf-input-wrap">' +
      /* v646-empty-input: 0 ohne Override -> leeres Feld + Placeholder */
      '<input type="number" step="1" value="' + (Math.round(val) === 0 && !isOverride ? '' : Math.round(val)) + '" placeholder="0"' +
        ' data-year="' + year + '" data-field="' + field + '"' +
        ' onchange="updateTaxOverride(this)" />' +
      (isOverride ? '<button class="ytf-reset" onclick="resetTaxOverride(\'' + year + '\',\'' + field + '\')" title="Auf Vorschlag zurücksetzen (' + Math.round(auto).toLocaleString('de-DE') + ' €)">↺</button>' : '') +
    '</div>' +
  '</td>';
}

function _ytfDetailInput(year, field, val, auto) {
  var override = _getYearOverride(year, field);
  var isOverride = override !== undefined;
  return '<div class="ytf-input-wrap">' +
    /* v646-empty-input */
    '<input type="number" step="1" value="' + (Math.round(val) === 0 && !isOverride ? '' : Math.round(val)) + '" placeholder="0"' +
      ' data-year="' + year + '" data-field="' + field + '"' +
      ' onchange="updateTaxOverride(this)" />' +
    (isOverride ?
      '<button class="ytf-reset" onclick="resetTaxOverride(\'' + year + '\',\'' + field + '\')" title="Vorschlag: ' + Math.round(auto).toLocaleString('de-DE') + ' €">↺</button>'
      : '<span class="ytf-auto-hint" title="App-Vorschlag">●</span>') +
  '</div>';
}

function _ytfCellComputed(val) {
  return '<td class="num ytf-computed">' + Math.round(val).toLocaleString('de-DE') + ' €</td>';
}

/* v3017 · Marcel 28.10.2026: Unterlagen (Wirtschaftsplan, Abrechnung, Sonderumlage) schlagen Werte
   für den Steuer-Reiter vor - „erstmal drauf hinweisen, dass dort eine Änderung zum jetzigen ist und ob
   man das übernehmen möchte". Lesen liefert den Wert, der heute gilt (eigene Angabe vor Vorschlag). */
window.dpSteuerWert = function (year, field) {
  var ov = _getYearOverride(year, field);
  if (ov !== undefined) return { wert: Number(ov) || 0, eigen: true };
  try {
    var idx = year - _v269_getStartYear();
    if (State && State.cfRows && idx >= 0 && idx < State.cfRows.length) {
      var a = _computeAutoForYear(idx, year, true);
      if (a && a[field] !== undefined) return { wert: Number(a[field]) || 0, eigen: false };
    }
  } catch (e) { /* ohne Zeitleiste kein Vorschlag */ }
  return null;
};
window.dpSteuerSetzen = function (year, field, val) {
  if (window.dpSteuerWert(year, field) === null) return false;   /* Jahr liegt nicht in der Zeitleiste */
  _setYearOverride(year, field, Math.round(Number(val) || 0));
  try { renderYearlyTaxForm(); } catch (e) {}
  try { if (typeof renderTaxTimeline === 'function') renderTaxTimeline(); } catch (e) {}
  if (typeof calc === 'function') setTimeout(calc, 50);
  return true;
};

function updateTaxOverride(input) {
  var year = parseInt(input.dataset.year);
  /* v3363 · E6: erklärt oder Bescheid sperrt nicht - aber es wird nachgefragt (jahresbuch.js) */
  if (window.DpJahresbuch && !window.DpJahresbuch.aenderungErlaubt(year)) { renderYearlyTaxForm(); return; }
  var field = input.dataset.field;
  var rawVal = input.value;
  var val = rawVal === '' ? undefined : parseFloat(rawVal);

  // V24-Fix: Wenn der User den Wert NICHT geändert hat (gleich dem Auto-Wert
  // oder leer), KEIN Override setzen. Verhindert, dass beim Tab-durchgehen
  // versehentlich überall "0" als sticky Override hängenbleibt.
  if (val !== undefined && State && State.cfRows) {
    try {
      // Auto-Wert für dieses Feld neu berechnen
      var yearIdx = -1;
      var startYear = _v269_getStartYear(); // V269a1 (Bug: .year war undefined)
      yearIdx = year - startYear;
      if (yearIdx >= 0 && yearIdx < State.cfRows.length) {
        var auto = _computeAutoForYear(yearIdx, year, true);
        var autoVal = auto[field];
        if (autoVal !== undefined && Math.round(val) === Math.round(autoVal)) {
          // Wert entspricht Auto-Vorschlag → KEIN Override, bestehenden löschen
          val = undefined;
        }
      }
    } catch (e) { /* fallback: normal speichern */ }
  }

  _setYearOverride(year, field, val);
  renderYearlyTaxForm();
  if (typeof renderTaxTimeline === 'function') renderTaxTimeline();
  if (typeof calc === 'function') setTimeout(calc, 50);
}


/* ═══════════════════════════════════════════════════════════════════════
   v1406 · BELEGE IN DIE JAHRESFELDER ÜBERNEHMEN
   ═══════════════════════════════════════════════════════════════════════
   Marcel: „da wäre schon cool, wenn wir … eine Nebenkostenabrechnung oder
   Hausgeld … da reingeben könnten und der teilt das passend auf."

   Der Beleg-Import liest und teilt auf; HIER landet das Ergebnis. Bewusst
   eine eigene Funktion statt `updateTaxOverride()`: die erwartet ein
   DOM-Element mit `dataset`, und ein Beleg hat keins.

   DAS JAHR IST NICHT VERHANDELBAR. Eine Hausgeldabrechnung für 2025, die
   im Mai 2026 kommt, gehört ins Veranlagungsjahr 2025 — deshalb nimmt diese
   Funktion das Jahr als Pflichtangabe und schreibt niemals „ins aktuelle".
   Der Beleg-Import liest es aus der Abrechnung; findet er keins, fragt er.

   ADDIEREN IST DER VORGABEFALL. Ein Jahr hat mehrere Handwerkerrechnungen,
   und die zweite darf die erste nicht löschen. Ersetzen nur, wenn der
   Aufrufer es ausdrücklich sagt.                                          */
/* v5250f2 · BELEG ERSETZT DEN PLAN (Marcel 30.11.2026 „mach das bitte alles fertig“, Frage 3 entschieden von Claude):
   Steht im Jahr eine geplante Sanierung als Erhaltungsaufwand (Auto-Vorschlag aus #san bzw. „Weitere Sanierungen“),
   ersetzt ein Beleg den Plan bis zu seiner Höhe, der Rest des Plans bleibt stehen. Angesetzt wird also
   max(Plan, Summe der Belege). Bis hier SETZTE der erste Beleg den Wert: 36.000 € Plan und eine Rechnung über
   2.618 € ergaben 2.618 €, der Rest der Sanierung fiel still weg, ein zweiter Beleg wurde addiert.
   Die Summe der früheren Belege kommt aus den Buchungen je Position (_dok_eingang, unterlagen-eingang.js).
   Hat der Nutzer den Wert von Hand geändert (passt weder zum Plan noch zu den Belegen), wird wie bisher addiert. */
function _dpBelegSumme(j, feld) {
  try {
    var e = document.getElementById('_dok_eingang'), o = e && e.value ? JSON.parse(e.value) : null;
    return ((o && o.buchungen) || []).reduce(function (s, b) {
      var f = b.zuordnung || b.feld;
      return (Number(b.jahr) === j && f === feld && isFinite(Number(b.betrag))) ? s + Number(b.betrag) : s;
    }, 0);
  } catch (e) { return 0; }
}
function dpWkBelegNeu(jahr, feld, betrag) {
  var j = parseInt(jahr, 10), alt = _getYearOverride(j, feld), b = Number(betrag) || 0;
  var hatAlt = !(alt === undefined || alt === null || !isFinite(Number(alt)));
  /* v5890 · nicht umlagefähig: der Beleg kommt zur Pauschale dazu (dpWkUebernehmen setzt keinen Jahreswert), Vorschau = Stand + Beleg */
  if (feld === 'nk_n_umlf' && !hatAlt) {
    var planN = 0; try { planN = Number(dpWkStand(j, feld).auto) || 0; } catch (e) { planN = 0; }
    return { neu: planN + b, plan: planN, belege: _dpBelegSumme(j, feld) + b, ersetzt: false, zurPauschale: true };
  }
  /* v5800 · nk_umlf wie die Erhaltung: die Umlage der Bewirtschaftung (Vorauszahlungen) ist die Pauschale, ein Beleg ersetzt
     sie bis zu ihrer Hoehe (vorher setzte ein einzelner Grundsteuerbescheid die ganzen umgelegten Kosten auf seinen Betrag) */
  if (feld === 'erhaltungsaufwand' || feld === 'nk_umlf') {
    var plan = 0; try { plan = Number(dpWkStand(j, feld).auto) || 0; } catch (e) { plan = 0; }
    if (plan > 0) {
      var vor = _dpBelegSumme(j, feld);
      if (!hatAlt || Math.abs(Number(alt) - Math.max(plan, vor)) < 0.5) return { neu: Math.max(plan, vor + b), plan: plan, belege: vor + b, ersetzt: true };
    }
  }
  return { neu: hatAlt ? Number(alt) + b : b, plan: 0, belege: null, ersetzt: false };
}
window.dpWkBelegNeu = dpWkBelegNeu;
function dpWkUebernehmen(jahr, posten, modus) {
  var j = parseInt(jahr, 10);
  if (!j || j < 1990 || j > 2200) return { ok: false, grund: 'kein gültiges Jahr' };
  if (!posten || typeof posten !== 'object') return { ok: false, grund: 'keine Posten' };
  var ersetzen = (modus === 'replace');
  var n = 0, felder = [];
  Object.keys(posten).forEach(function (feld) {
    var betrag = Number(posten[feld]);
    if (!isFinite(betrag) || betrag === 0) return;
    var alt = _getYearOverride(j, feld);
    var neu;
    /* v5890 · nicht umlagefähige Nebenkosten aus einem Beleg: kein eigener Jahreswert, solange keiner von Hand steht. Der
       Beleg steht in den Buchungen (_dok_eingang) und geht über _computeAutoForYear in die Zeile, neben dem Rest der
       Pauschale. Vorher ersetzte ein einzelner Beleg die ganze Pauschale (gemessen 640 € statt 21.497 €). */
    if (!ersetzen && feld === 'nk_n_umlf' && (alt === undefined || alt === null || alt === '' || !isFinite(Number(alt)))) {
      felder.push(feld);
      n++;
      return;
    }
    if (!ersetzen && (feld === 'erhaltungsaufwand' || feld === 'nk_umlf') && dpWkBelegNeu(j, feld, betrag).ersetzt) {
      neu = dpWkBelegNeu(j, feld, betrag).neu;   /* v5250f2 · Beleg ersetzt den Plan bis zu seiner Höhe */
    } else if (ersetzen || alt === undefined || alt === null || !isFinite(Number(alt))) {
      /* Kein Override vorhanden: der Beleg SETZT den Wert. Der Auto-Vorschlag
         der App wird damit überschrieben — genau das ist gewollt, ein Beleg
         ist die bessere Auskunft als eine Schätzung. */
      neu = betrag;
    } else {
      neu = Number(alt) + betrag;
    }
    _setYearOverride(j, feld, neu);
    felder.push(feld);
    n++;
  });
  if (!n) return { ok: false, grund: 'keine übernehmbaren Beträge' };
  try { if (typeof renderYearlyTaxForm === 'function') renderYearlyTaxForm(); } catch (e) {}
  try { if (typeof renderTaxTimeline === 'function') renderTaxTimeline(); } catch (e) {}
  try { if (typeof renderTaxModule === 'function') renderTaxModule(); } catch (e) {}
  try { if (typeof calc === 'function') setTimeout(calc, 60); } catch (e) {}
  return { ok: true, anzahl: n, jahr: j, felder: felder, modus: ersetzen ? 'replace' : 'add' };
}
window.dpWkUebernehmen = dpWkUebernehmen;

/* v3155 · Marcel 03.11.2026: „wenn wir Fahrtkosten schon eingetragen haben … summieren und draufrechnen,
   und da Neuer und Alter Wert schreiben". Das Prüffenster der Belege zeigt je Feld den bisherigen Stand:
   override = von Hand oder aus einem Beleg eingetragen (wird addiert), auto = Schätzung der App
   (Schuldzinsen, Nebenkosten, Verwaltung - ein Beleg ersetzt sie, wie dpWkUebernehmen es tut). */
function dpWkStand(jahr, feld) {
  var j = parseInt(jahr, 10), ov = _getYearOverride(j, feld), auto = null;
  try {
    var s = (typeof _v269_getStartYear === 'function') ? _v269_getStartYear() : null, idx = s != null ? j - s : -1;
    if (window.State && State.cfRows && idx >= 0 && idx < State.cfRows.length) { var a = _computeAutoForYear(idx, j, true); if (a && typeof a[feld] === 'number' && isFinite(a[feld])) auto = a[feld]; }
  } catch (e) {}
  return { override: (typeof ov === 'number' && isFinite(ov)) ? ov : null, auto: auto };
}
window.dpWkStand = dpWkStand;

/** Welche Jahre der Tab Steuern gerade führt — damit der Beleg-Import
 *  merkt, wenn ein Beleg in ein Jahr fällt, das es hier gar nicht gibt. */
function dpWkJahre() {
  try {
    if (!State || !State.cfRows || !State.cfRows.length) return [];
    var basis = (typeof _taxBaseYear === 'function') ? _taxBaseYear() : null;
    if (!basis) {
      var k = document.getElementById('kaufdat');
      var w = document.getElementById('wirtschaftlicher_uebergang');
      var raw = (k && k.value) || (w && w.value) || '';
      basis = raw.length >= 4 ? parseInt(raw.substring(0, 4), 10) : new Date().getFullYear();
    }
    var out = [];
    for (var i = 0; i < State.cfRows.length; i++) out.push(basis + i);
    return out;
  } catch (e) { return []; }
}
window.dpWkJahre = dpWkJahre;

function resetTaxOverride(year, field) {
  _setYearOverride(parseInt(year), field, undefined);
  renderYearlyTaxForm();
  if (typeof renderTaxTimeline === 'function') renderTaxTimeline();
  if (typeof calc === 'function') setTimeout(calc, 50);
}

/**
 * V110 BUG-FIX: Doppelung entfernt — die Original renderTaxTimeline (Z. 246) nutzt jetzt
 * selbst _computeYearTotal() und ist damit konsistent zum Steuerformular pro Jahr.
 * Vorher gab's eine Override hier die fast identisch war (auch _computeYearTotal nutzte),
 * aber mit subtil anderem Aufbau (startYear=heute statt r.cal). Beide Versionen sollten
 * identische Ergebnisse liefern, aber die Doppelung war Source of Bugs — wenn jemand die
 * eine änderte, drifteten sie auseinander.
 *
 * Wichtig: Die Original-Funktion ruft am Ende NICHT renderYearlyTaxForm() auf — die
 * Override tat das. Wir machen das jetzt explizit hier, aber als kleine Brücke statt
 * Re-Implementierung.
 */
var _origRenderTaxTimeline_V110 = renderTaxTimeline;
renderTaxTimeline = function() {
  _origRenderTaxTimeline_V110();
  // Yearly-Form mit derselben Quelle nachziehen
  if (typeof renderYearlyTaxForm === 'function') {
    try { renderYearlyTaxForm(); } catch(e) { /* ok */ }
  }
};

// ═══════════════════════════════════════════════════
// Grenzsteuersatz automatisch aus zvE (Punkt 2)
// ═══════════════════════════════════════════════════
/* ═══ v1383-GRENZAUTO · EINE AUTOMATIK, DIE ANGEHAKT WAR UND NICHT LIEF ══
 *
 * Marcels Frage: „Grauen wir den aus?"
 *
 * GEMESSEN: Die Checkbox steht in index.html:1940 auf `checked` — sie ist
 * also ab Werk an. Gerufen wurde `onGrenzAutoToggle()` aber NUR an zwei
 * Stellen: beim Klick auf die Checkbox selbst und beim Tippen ins
 * zvE-Feld. Beim LADEN eines Objekts feuert weder das eine noch das
 * andere (kein dispatchEvent in storage.js oder main.js).
 *
 * Folge: Wer ein Objekt oeffnet, sieht eine angehakte Automatik und ein
 * FREI EDITIERBARES Feld mit dem gespeicherten alten Wert. Beides
 * zusammen ist eine Luege — der Haken sagt „wird berechnet", und
 * berechnet wird nichts.
 *
 * Die Nachfuehrung steht deshalb jetzt in einer eigenen Funktion, die
 * auch STILL laufen kann: `calc()` ruft sie bei jedem Lauf, und ein
 * Toast bei jedem Rechenlauf waere unbrauchbar. */
function _grenzAutoNachziehen(mitToast) {
  var auto = document.getElementById('grenz_auto');
  var grenzInput = document.getElementById('grenz');
  if (!grenzInput) return false;
  /* v4070 · Marcel 23.11.2026: „kann die raus? sollten wir das nicht immer daraus ermitteln?“ Der Haken
     #grenz_auto ist aus der Ansicht genommen, der Satz kommt IMMER aus dem zvE. Alte Objekte mit Haken aus
     werden beim Laden still auf an gestellt (kein Speichern), von Hand eintragen geht nur ohne zvE. */
  if (auto) auto.checked = true;
  {
    /* v3188: dasselbe zvE wie die Jahresrechnung des laufenden Jahres (_dpZveFuerJahr), nicht blind das Feld */
    var zve = parseDe((document.getElementById('zve') || {}).value) || 0;
    try { var _zj = window._dpZveFuerJahr && window._dpZveFuerJahr(new Date().getFullYear()); if (_zj && _zj.zve > 0 && _zj.quelle !== 'ersatz') zve = _zj.zve; } catch (_eZ) {}
    if (zve > 0) {
      var gss = Tax.grenzsatzGesamt(zve, new Date().getFullYear()) * 100;   /* v2891: inkl. Soli, Kirchensteuer, Splitting; v2892: Jahr, damit ein Steuerzeitraum mit eigener Veranlagung greift */
      var neu = gss.toFixed(2);
      var geaendert = (String(grenzInput.value).replace(',', '.') !== neu);
      grenzInput.value = neu;
      grenzInput.disabled = true;
      grenzInput.style.background = 'rgba(201,168,76,0.12)';
      /* ═══ v1398 · DAS FELD ZEIGT DEN PERSOENLICHEN SATZ, NICHT DEN WIRKSAMEN
         Seit v1397 rechnet das Objekt gegen eine Basis, die um die Ergebnisse
         frueher gekaufter Objekte verschoben ist. Der hier angezeigte Satz
         bleibt bewusst der auf das VOLLE zvE — das ist der persoenliche
         Grenzsteuersatz, und danach fragt das Feld.
         Gemessen an drei Objekten (zvE 80.000): das Feld zeigt dreimal
         42,00 %, waehrend die wirksame Basis 80.000 / 55.000 / 35.000 betraegt
         und dort 42,00 / 37,00 / 30,10 % gelten. Ohne diesen Zusatz stuende
         die Abweichung unerklaert da. */
      var _salT = 0;
      try {
        if (typeof window._dpBestandSaldo === 'function') {
          _salT = window._dpBestandSaldo(
            (State && State._taxDisplayYear) || new Date().getFullYear()) || 0;
        }
      } catch (_eT) { _salT = 0; }
      grenzInput.title = '';   /* v3186: Erklaerung steht sichtbar unter dem Feld (_grenzErklaeren) - kein zweites Popup */
      void ('Wird aus deinem zu versteuernden Einkommen berechnet '
        + '(§ 32a EStG). Zum Ändern den Haken darunter entfernen.'
        + (Math.abs(_salT) >= 1
            ? ' — Achtung: das ist dein persönlicher Satz auf das volle zvE. '
              + 'Dieses Objekt rechnet auf einer um '
              + Math.round(Math.abs(_salT)).toLocaleString('de-DE') + ' € '
              + (_salT < 0 ? 'gesenkten' : 'erhöhten')
              + ' Basis, weil früher gekaufte Bestandsobjekte einfließen. Der '
              + 'tatsächlich wirkende Satz steht im Hinweis „Dein Steuersatz '
              + 'wurde angepasst".'
            : ''));
      try { _grenzErklaeren(); } catch (_eE) {}
      if (mitToast && typeof toast === 'function') {
        toast('✓ Grenzsteuersatz aus zvE berechnet: ' + neu + ' %');
      }
      return geaendert;
    }
    /* Haken an, aber kein zvE: dann kann nichts berechnet werden. Das
       Feld bleibt frei — sonst waere es gesperrt UND leer. */
    grenzInput.disabled = false;
    grenzInput.style.background = '';
    grenzInput.title = '';
    try { _grenzErklaeren(); } catch (_eE) {}
    return false;
  }
  grenzInput.disabled = false;
  grenzInput.style.background = '';
  grenzInput.title = '';
  try { _grenzErklaeren(); } catch (_eE) {}
  return false;
}

/* ═══ v3186 · DER GRENZSTEUERSATZ ERKLÄRT SICH SELBST ═══════════════════════
   Marcel 05.11.2026: „persönlicher Grenzsteuersatz 47 Prozent bei Einkommensteuer
   90.000 Euro. Da frage ich mich: Wie kann das sein? Wenn ich mit der Maus
   drüberfahre, kommen auf einmal zwei Pop-ups … Dann sollte das auch nur mit einer
   Checkbox erklärt werden."
   Gemessen: 47 % stimmen - 42 % Einkommensteuer, und die ESt (26.664 €) liegt knapp
   über der Soli-Freigrenze, in der Milderungszone: dort wächst der Soli mit 11,9 %
   jeder Mehrsteuer, 42 % × 1,119 = 47,0 %. Die Erklärung stand nur im title des
   Feldes (Browser-Popup) über dem ?-Tooltip. Jetzt: eine sichtbare Zeile unter dem
   Feld, das title entfällt, die Beschriftung sagt, was im Satz steckt. */
function _grenzErklaeren() {
  var g = document.getElementById('grenz'); if (!g || !window.Tax) return;
  var f = g.closest('.f'); if (!f) return;
  var box = document.getElementById('grenz_erkl');
  if (!box) {
    box = document.createElement('div');
    box.id = 'grenz_erkl'; box.className = 'hint';
    box.style.cssText = 'margin-top:4px';
    f.appendChild(box);
  }
  g.title = '';
  var jahr = new Date().getFullYear();
  var feldZve = parseDe((document.getElementById('zve') || {}).value) || 0, zve = feldZve, zq = null;
  try { zq = window._dpZveFuerJahr && window._dpZveFuerJahr(jahr); if (zq && zq.zve > 0 && zq.quelle !== 'ersatz') zve = zq.zve; } catch (_eZ) {}
  var o = Tax.optionen ? Tax.optionen(null, jahr) : { splitting: false, kist: 0 };
  var lbl = f.querySelector('label');
  if (lbl && lbl.firstChild && lbl.firstChild.nodeType === 3) {
    lbl.firstChild.nodeValue = 'Persönl. Grenzsteuersatz ' + (o.kist > 0 ? 'inkl. Soli und Kirchensteuer' : 'inkl. Soli') + ' (%) ';
  }
  if (!(zve > 0)) { box.textContent = 'Ohne zvE lässt sich der Satz nicht berechnen, trage ihn selbst ein oder ergänze das zvE.'; return; }
  var pz = function (x, d) { return (x * 100).toFixed(d == null ? 2 : d).replace('.', ',') + ' %'; };
  var L = Tax.steuerLast(zve, jahr, o);
  var basis = Math.max(0, Math.floor(zve) - Math.floor(L.kist || 0));
  var gEst = Tax.calcGrenzsteuersatz(o.splitting ? basis / 2 : basis, jahr);
  var gGes = Tax.grenzsatzGesamt(zve, jahr, o);
  var teile = [pz(gEst, 1) + ' Einkommensteuer'];
  if (L.soli > 0) {
    var mild = L.soli < 0.055 * L.est - 0.5;   /* unter dem vollen Satz = Milderungszone (Tax.soli rechnet sie) */
    teile.push('Solidaritätszuschlag' + (mild ? ' in der Milderungszone (er wächst dort mit 11,9 % jeder Mehrsteuer, bis er 5,5 % erreicht)' : ' 5,5 %'));
  }
  if (o.kist > 0) teile.push('Kirchensteuer ' + Math.round(o.kist * 100) + ' %');
  var t = true   /* v4070: immer aus dem zvE */
    ? 'Aus dem zvE ' + Math.round(zve).toLocaleString('de-DE') + ' € (' + jahr + (zq && zq.quelle === 'steuerzeitraum' ? ', Steuerzeitraum' : '') + (o.splitting ? ', Splitting' : '') + '): ' + teile.join(' + ') + ' = ' + pz(gGes, 1) + ' auf jeden weiteren Euro.'
    : 'Von Hand eingetragen. Aus dem zvE ergäben sich ' + pz(gGes, 1) + ' (' + teile.join(' + ') + ').';
  /* v3188 · Steuerzeitraum des laufenden Jahres und Feld widersprechen sich: sagen, was gilt */
  if (zq && zq.quelle === 'steuerzeitraum' && feldZve > 0 && Math.abs(feldZve - zve) >= 1) {
    t += ' Für ' + jahr + ' ist ein eigener Steuerzeitraum mit ' + Math.round(zve).toLocaleString('de-DE') + ' € hinterlegt, er gilt für dieses Jahr. Das Feld (' + Math.round(feldZve).toLocaleString('de-DE') + ' €) gilt für die folgenden Jahre ohne eigenen Zeitraum.';
  }
  /* Wo früher gekaufte Objekte das zvE verschieben, wirkt für DIESES Objekt ein anderer Satz */
  try {
    var r = State && State.taxResult;
    if (r && r.baseIncome != null && r.zveOhneBestand != null && Math.abs(r.baseIncome - r.zveOhneBestand) >= 1) {
      var d = r.baseIncome - r.zveOhneBestand, jj = r.jahr || jahr;
      t += ' Für dieses Objekt wirkt ' + jj + ' ein Satz von ' + pz(Tax.grenzsatzGesamt(r.baseIncome, jj), 1)
        + ': zvE ' + Math.round(r.zveOhneBestand).toLocaleString('de-DE') + ' € ' + (d > 0 ? '+ ' : '− ') + Math.round(Math.abs(d)).toLocaleString('de-DE')
        + ' € aus früher gekauften Objekten.';
    }
  } catch (e) {}
  /* v4043 · Marcel 23.11.2026: „das ist relativ viel … in den Tooltip nehmen, wenn man mit der Maus drüberfährt“.
     Die Herleitung steht jetzt im Hover-Text des Feldes (feld-hilfe.js liest tooltip-content.js beim Überfahren, EIN
     Popup), unter dem Feld steht nichts mehr. */
  box.textContent = ''; box.hidden = true;
  _tipZusatz('tab4.grenzsteuersatz', t);
  try { _zveFeldErklaeren(feldZve, zve, zq, jahr); } catch (_eF) {}
}
/* Stellt einem gepflegten Tooltip einen errechneten Satz voran. Der Grundtext wird beim ersten Mal gemerkt. */
function _tipZusatz(id, zusatz) {
  try {
    var C = window.DpTooltips && window.DpTooltips.content; if (!C || !C[id]) return;
    if (C[id]._grund == null) C[id]._grund = C[id].body || '';
    C[id].body = zusatz ? zusatz + ' ' + C[id]._grund : C[id]._grund;
  } catch (e) {}
}
window._grenzErklaeren = _grenzErklaeren;

/* ═══ v4041 · DAS zvE-FELD SAGT, WELCHER WERT DIESES JAHR GILT ═════════════
   Marcel 23.11.2026 (Demostraße): Feld zvE 68.000 €, Grenzsteuersatz 47 %.
   Gemessen: 2026 rechnet die App mit 90.000 € aus dem Steuerzeitraum 2026
   (_dpZveFuerJahr → quelle 'steuerzeitraum'), 68.000 € ergäben 41,35 %. Die
   Erklärung stand nur unter dem Grenzsteuersatz, am Feld selbst nichts.
   Der Feldwert bleibt bewusst stehen: er ist das aktuelle zvE des Profils
   (zve-manager.js) und gilt für jedes Jahr OHNE eigenen Zeitraum. Ihn mit
   90.000 zu überschreiben, änderte still die Folgejahre. Deshalb eine
   sichtbare Zeile direkt unter dem Feld mit dem geltenden Wert und dem Weg
   zu den Steuerzeiträumen. */
function _zveFeldErklaeren(feldZve, zve, zq, jahr) {
  var inp = document.getElementById('zve'); if (!inp) return;
  var f = inp.closest('.f'); if (!f) return;
  var box = document.getElementById('zve_erkl');
  var abw = zq && zq.quelle === 'steuerzeitraum' && zve > 0 && Math.abs((feldZve || 0) - zve) >= 1;
  /* v4043 · der ganze Satz steht im Hover-Text, unter dem Feld nur noch der kurze Hinweis */
  _tipZusatz('tab4.zve', abw ? jahr + ' gilt ' + Math.round(zve).toLocaleString('de-DE') + ' € aus deinem Steuerzeitraum. Dieses Feld gilt nur für Jahre ohne eigenen Zeitraum.' : '');
  if (!abw) { if (box) box.hidden = true; return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'zve_erkl'; box.className = 'hint';
    box.style.cssText = 'margin-top:4px';
    f.appendChild(box);
  }
  box.hidden = false;
  box.textContent = '';
  var a = document.createElement('a');
  a.href = '#'; a.textContent = jahr + ': ' + Math.round(zve).toLocaleString('de-DE') + ' € laut Steuerzeitraum';
  a.title = 'Steuerzeiträume ansehen';
  a.style.cssText = 'color:var(--wl-7a5d18, #7a5d18);font-weight:600;text-decoration:underline';
  a.onclick = function (e) { e.preventDefault(); try { window._v842OpenTaxPeriods && window._v842OpenTaxPeriods(); } catch (_e) {} };
  box.appendChild(a);
}

function onGrenzAutoToggle() {
  _grenzAutoNachziehen(true);
  if (typeof calcNow === 'function') calcNow();
}
window._grenzAutoNachziehen = _grenzAutoNachziehen;

/* ═══ v1397 · EIN WEG ZUR BESTANDSSALDIERUNG, NICHT ZWEI ═══════════════════
 *
 * GEMESSEN am 14.09.2026, ausgeloest durch Marcels Frage "warum steht das
 * noch drin?" zum Hinweistext im Tab Steuern.
 *
 * Der Text behauptet: "Die Objekte verschieben sich gegenseitig nicht die
 * Progression." Das stimmt seit V276 nur noch zur HAELFTE:
 *
 *   tax.js  (Tab Steuern)   rechnet baseIncome + _bestandInfo.sum und
 *                           DANN erst calcImmoTaxImpact  -> saldiert
 *   calc.js (Cashflow/KPI)  rechnet _estDelta gegen das rohe zvE-Feld
 *                           -> saldiert NICHT
 *
 * In calc.js steht der Grund woertlich im Kommentar: "Effektives zvE ohne
 * Immobilie + WK anderer Objekte (nur Display)". Die Zahl wurde also
 * ermittelt, angezeigt - und nicht gerechnet.
 *
 * Damit weist dieselbe App fuer dasselbe Objekt zwei verschiedene
 * Steuerwirkungen aus, und die Summe im Portfolio-Cockpit haengt an der
 * ungenaueren von beiden.
 *
 * DIESE FUNKTION IST DER EINE WEG. Sie liegt hier, weil hier auch der
 * Kaufdatums-Filter liegt (V280: nur Objekte, die VOR dem eigenen gekauft
 * wurden und im Bezugsjahr schon existierten). `getWKForOtherObjects` des
 * Aggregators filtert das NICHT - wer sie nimmt, bekommt eine andere Zahl
 * als der Tab Steuern. Genau diese Dublette soll hier nicht entstehen.
 *
 * Rueckgabe 0 heisst: kein Saldo anzuwenden. Das ist der richtige
 * Rueckfall, wenn der Aggregator-Cache noch nicht geladen ist - dann
 * rechnet calc.js wie bisher, statt mit einer halben Wahrheit.
 */
window._dpBestandSaldo = function (jahr) {
  try {
    if (typeof _getBestandLossesForYear !== 'function') return 0;
    var r = _getBestandLossesForYear(jahr);
    if (!r || !r.loaded) return 0;
    return (typeof r.sum === 'number' && isFinite(r.sum)) ? r.sum : 0;
  } catch (_e) { return 0; }
};

/* Wie viele andere Bestandsobjekte in den Saldo eingegangen sind — fuer die
 * Anzeige, damit eine gesenkte Basis nicht unerklaert dasteht. */
window._dpBestandAnzahl = function (jahr) {
  try {
    if (typeof _getBestandLossesForYear !== 'function') return 0;
    var r = _getBestandLossesForYear(jahr);
    return (r && r.loaded && Array.isArray(r.list)) ? r.list.length : 0;
  } catch (_e) { return 0; }
};

/* ═══ v2890 · EIN zvE-WEG UND EINE BASIS FUER ALLE STEUERSTELLEN ═════════
 *
 * GEMESSEN am 23.10.2026 an der echten tax.js: zvE 80.000, ein frueher
 * gekauftes Objekt mit −25.000, dieses Objekt −3.300. Die Ergebnisbox des
 * Tabs zeigte 1.197 EUR Erstattung, die Jahreskarte desselben Jahres
 * 1.386 EUR — +16 %, immer zu gut. Die Box rechnete saldiert,
 * `_computeYearTotal` gegen das rohe zvE, und weil calc.js die Projektion
 * aus `_computeYearTotal` ueberschreibt (Steuer je Jahr, Cashflow nach
 * Steuern, Steuerverlauf, Vermoegenszuwachs, kpis.steuer), galt die
 * unsaldierte Zahl fast ueberall. Dazu drei verschiedene zvE-Wege: die Box
 * fiel auf den letzten frueheren Steuerzeitraum zurueck, die beiden
 * anderen nur auf das Feld `zve`.
 *
 * JETZT EIN WEG, in dieser Reihenfolge:
 *   1. Steuerzeitraum, der das Jahr enthaelt (Stichtag 15.06.)
 *   2. letzter frueherer Steuerzeitraum
 *   3. Feld `zve`
 *   4. das zvE, dessen Grenzsteuersatz dem eingestellten entspricht (v2239)
 * und darauf der Bestandssaldo aus `_dpBestandSaldo` (v1397). Eine Basis
 * unter null gibt es im Tarif nicht; sie wird auf 0 gesetzt. */
window._dpZveFuerJahr = function (jahr) {
  var j = (typeof jahr === 'number' && jahr > 1900) ? jahr : new Date().getFullYear();
  /* v3700 · P2: Kundenstand ohne freigegebene Steuerdaten rechnet mit NICHTS, auch nicht mit dem Feld eines vorher
     geladenen eigenen Objekts. Die Anzeige zeigt dort keine Steuerzahl (steuer-kontext.js, „nicht freigegeben“). */
  try { if (window.DpSteuerKontext && DpSteuerKontext.gesperrt()) return { zve: 0, source: 'Steuerdaten nicht freigegeben', quelle: 'gesperrt' }; } catch (_eK) {}
  /* v3188 · VORWÄRTS: JEDES JAHR SEIN EIGENES zvE (Jahressteuerprinzip, § 2 Abs. 7 und § 25 Abs. 1 EStG).
     Marcel 05.11.2026: „Wir machen ja eine Forward-Betrachtung … In welchem Jahr stehen wir? Gilt dieser
     Steuersatz noch?" Gemessen: Zeiträume 2023–2025 und 2026 je 68.000 €, 01–07/2027 75.000 €, Feld zvE
     90.000 € - ab 2028 rechnete jedes Jahr mit dem letzten Zeitraum (75.000 €), das Feld kam nie an.
     Jetzt: 1. Zeitraum, der das Jahr enthält; 2. ab dem laufenden Jahr das aktuelle zvE (Feld);
     3. für vergangene Lücken der letzte frühere Zeitraum; 4. Ersatz aus dem Grenzsteuersatz. */
  var f = 0;
  try { f = parseDe((document.getElementById('zve') || {}).value) || 0; } catch (_e) { f = 0; }
  try {
    var info = _getZveForDateWithFallback(String(j));
    if (info && info.zve > 0 && info.exact) return { zve: info.zve, source: info.source, quelle: 'steuerzeitraum' };
    if (f > 0 && j >= new Date().getFullYear()) return { zve: f, source: 'aktuelles zvE (ab ' + new Date().getFullYear() + ', ohne eigenen Steuerzeitraum)', quelle: 'feld-zve' };
    if (info && info.zve > 0) return { zve: info.zve, source: info.source, quelle: 'letzter-zeitraum' };
  } catch (_e) {}
  if (f > 0) return { zve: f, source: 'aktueller zvE-Wert', quelle: 'feld-zve' };
  return { zve: window._dpZveErsatz(), source: 'kein zvE hinterlegt - abgeleitet aus dem Grenzsteuersatz', quelle: 'ersatz' };
};
window._dpSteuerBasis = function (jahr) {
  var j = (typeof jahr === 'number' && jahr > 1900) ? jahr : new Date().getFullYear();
  var z = window._dpZveFuerJahr(j);
  var s = window._dpBestandSaldo(j);
  var b = z.zve + s;
  if (!(b > 0)) b = 0;
  return { zve: z.zve, saldo: s, basis: b, source: z.source, quelle: z.quelle };
};

/* ═══ v2891 · STEUERANGABEN: VERANLAGUNG UND KIRCHENSTEUER ════════════════
 * Marcel 23.10.2026: „kommt es mit unter die Steuerangaben, da wo man auch
 * sein zvE angibt?" - ja. Die beiden Auswahlfelder stehen im Tab Steuern
 * unter dem zvE (#st_splitting, #st_kist), im Investmentprofil und im
 * Einrichtungsfenster. Gespeichert wird an EINER Stelle: im Investmentprofil
 * (`splitting`, `kirchensteuer`), dort, wo auch das zvE liegt. Am Objekt
 * steht nichts davon - es ist eine Angabe ueber den Steuerpflichtigen, nicht
 * ueber die Immobilie. */
window.DpSteuerAngaben = (function () {
  function _prof() {
    try { if (window.DpSteuerKontext && DpSteuerKontext.aktiv()) return DpSteuerKontext.angaben(); } catch (e) {}   /* v3700 */
    try { return (window.DealPilotInvestmentProfile && DealPilotInvestmentProfile.load()) || {}; }
    catch (e) { return {}; }
  }
  function zeigen() {
    var p = _prof();
    var a = document.getElementById('st_splitting');
    var b = document.getElementById('st_kist');
    if (a) a.value = (p.splitting === true || p.splitting === 'true') ? '1' : '0';
    if (b) b.value = String(parseInt(p.kirchensteuer, 10) === 8 ? 8 : (parseInt(p.kirchensteuer, 10) === 9 ? 9 : 0));
    _zeitraeumeZeigen();
  }
  /* v2892: Ueberstimmt ein Steuerzeitraum die Angabe oben, steht das hier -
     sonst wundert sich, wer oben "Einzelveranlagung" sieht und fuer 2027
     mit Splitting gerechnet bekommt. */
  function _fmtD(s) { var t = String(s || '').split('-'); return t.length === 3 ? t[2] + '.' + t[1] + '.' + t[0] : String(s || ''); }
  function _zeitraeumeZeigen() {
    var el = document.getElementById('st_veranl_zeitraeume');
    if (!el) return;
    var liste = [];
    try {
      if (window.DealPilotTaxPeriods && typeof DealPilotTaxPeriods.getAllSync === 'function') liste = DealPilotTaxPeriods.getAllSync();
    } catch (e) { liste = []; }
    var teile = liste.filter(function (z) {
      return z && (z.splitting === true || z.splitting === false || z.kirchensteuer === 0 || z.kirchensteuer === 8 || z.kirchensteuer === 9);
    }).sort(function (a, b) { return a.valid_from < b.valid_from ? -1 : 1; }).map(function (z) {
      var w = [];
      if (z.splitting === true) w.push('Zusammenveranlagung');
      else if (z.splitting === false) w.push('Einzelveranlagung');
      if (z.kirchensteuer === 0) w.push('keine Kirchensteuer');
      else if (z.kirchensteuer === 8 || z.kirchensteuer === 9) w.push(z.kirchensteuer + ' % Kirchensteuer');
      return _fmtD(z.valid_from) + '–' + (z.valid_to ? _fmtD(z.valid_to) : 'laufend') + ': ' + w.join(', ');
    });
    if (!teile.length) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = 'Abweichend in deinen Steuerzeiträumen (gilt dort vor der Angabe oben): ' + teile.join(' · ') + '.';
  }
  function speichern(splitting, kist) {
    try { if (window.DpSteuerKontext && DpSteuerKontext.aktiv()) return false; } catch (e) {}   /* v3700 · nie ins Profil des Partners */
    try {
      var P = window.DealPilotInvestmentProfile;
      if (!P || !P.load || !P.save) return false;
      var akt = P.load() || {};
      akt.splitting = !!splitting;
      akt.kirchensteuer = (kist === 8 || kist === 9) ? kist : 0;
      return P.save(akt);
    } catch (e) { return false; }
  }
  function aendern() {
    try { if (window.DpSteuerKontext && DpSteuerKontext.aktiv()) { if (typeof toast === 'function') toast('Veranlagung und Kirchensteuer kommen aus dem Steuerprofil des Kunden.'); zeigen(); return; } } catch (e) {}   /* v3700 */
    var a = document.getElementById('st_splitting');
    var b = document.getElementById('st_kist');
    speichern(a && a.value === '1', b ? (parseInt(b.value, 10) || 0) : 0);
    try { if (typeof _grenzAutoNachziehen === 'function') _grenzAutoNachziehen(false); } catch (e) {}
    if (typeof calcNow === 'function') calcNow(); else if (typeof calc === 'function') calc();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', zeigen);
  else setTimeout(zeigen, 0);
  return { zeigen: zeigen, speichern: speichern, aendern: aendern };
})();

// Hook zvE input to update Grenz when auto is on
document.addEventListener('DOMContentLoaded', function() {
  var zveInp = document.getElementById('zve');
  if (zveInp) {
    zveInp.addEventListener('input', function() {
      var auto = document.getElementById('grenz_auto');
      if (auto && auto.checked) {
        onGrenzAutoToggle();
      }
    });
  }
});

// ═══════════════════════════════════════════════════
// Steuerprogression-Chart (vor / nach Investition)
// ═══════════════════════════════════════════════════
function showProgressionChart() {
  // V248-02: Funktion deaktiviert (Card aus HTML entfernt)
  return;

  // Remove existing if any
  var existing = document.getElementById('progression-modal');
  if (existing) existing.remove();

  var zve = parseDe((document.getElementById('zve') || {}).value) || window._dpZveErsatz();   /* v2239 */
  // Estimate immo result for "after investment" scenario - use first year tax data
  var immoResult = 0;
  if (State.cfRows && State.cfRows.length) {
    var year1 = State.cfRows[0];
    var afa = State.kpis ? (State.kpis.afa || 0) : 0;
    immoResult = year1.wm_y - year1.bwk_y - year1.zy - afa;
  }

  // Build chart data: zvE on X, ESt on Y
  // Range: 0 to zve+50000
  var maxZve = Math.max(zve + 50000, 120000);
  var step = 1000;
  var labels = [];
  var taxBefore = [];
  var taxAfter = [];
  for (var z = 0; z <= maxZve; z += step) {
    labels.push(z);
    taxBefore.push(Tax.calcEStG(z));
    taxAfter.push(Tax.calcEStG(Math.max(0, z + immoResult)));
  }

  var modal = document.createElement('div');
  modal.id = 'progression-modal';
  modal.className = 'global-view-overlay';
  modal.innerHTML =
    '<div class="global-view-modal" style="max-width:900px">' +
      '<button class="pricing-close" onclick="document.getElementById(\'progression-modal\').remove()">×</button>' +
      '<h2>📈 Steuerprogression · vor und nach Investition</h2>' +
      '<p style="color:var(--muted);font-size:12.5px;margin-bottom:14px">' +
        'Vergleich der Einkommensteuer (EStG-Tarif 2026) ohne und mit Berücksichtigung des Vermietungsergebnisses.' +
        ' Aktueller zvE: <b>' + zve.toLocaleString('de-DE') + ' €</b>, Verlust V+V: <b>' + Math.round(immoResult).toLocaleString('de-DE') + ' €</b>' +
      '</p>' +
      '<div style="position:relative;height:380px"><canvas id="progressionCanvas"></canvas></div>' +
      '<div class="prog-legend">' +
        '<div class="prog-legend-item"><span class="prog-dot" style="background:#999"></span> ESt VOR Investition</div>' +
        '<div class="prog-legend-item"><span class="prog-dot" style="background:var(--gold)"></span> ESt NACH Investition</div>' +
        '<div class="prog-legend-item"><span class="prog-dot" style="background:var(--green);border-radius:0;width:12px;height:2px;align-self:center"></span> Aktueller zvE-Punkt</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);

  // Render chart
  setTimeout(function() {
    var ctx = document.getElementById('progressionCanvas');
    if (!ctx || typeof Chart === 'undefined') return;
    new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels.map(function(l) { return Math.round(l/1000) + 'k'; }),
        datasets: [
          {
            label: 'ESt VOR Investition',
            data: taxBefore,
            borderColor: '#999',
            backgroundColor: 'rgba(150,150,150,0.10)',
            borderWidth: 2,
            tension: 0.1,
            pointRadius: 0,
            fill: false
          },
          {
            label: 'ESt NACH Investition',
            data: taxAfter,
            borderColor: '#C9A84C',
            backgroundColor: 'rgba(201,168,76,0.18)',
            borderWidth: 2.5,
            tension: 0.1,
            pointRadius: 0,
            fill: '-1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(ctx) {
                return ctx.dataset.label + ': ' + Math.round(ctx.raw).toLocaleString('de-DE') + ' €';
              }
            }
          },
          annotation: {
            annotations: {
              currentZve: {
                type: 'line',
                xMin: zve / step,
                xMax: zve / step,
                borderColor: '#2A9A5A',
                borderWidth: 2,
                borderDash: [4, 4],
                label: { content: 'Dein zvE', enabled: true, position: 'start' }
              }
            }
          }
        },
        scales: {
          x: { title: { display: true, text: 'zu versteuerndes Einkommen (€)' } },
          y: {
            title: { display: true, text: 'Einkommensteuer (€)' },
            ticks: { callback: function(v) { return Math.round(v/1000) + 'k'; } }
          }
        }
      }
    });
  }, 100);
}

function _ytfReadonlyValue(val) {
  return '<div class="ytf-readonly" title="Wird automatisch übernommen">' +
    Math.round(val).toLocaleString('de-DE') + ' €' +
  '</div>';
}

function _ytfBemerkungInput(year, field) {
  var note = '';
  try {
    var key = _yearKey(year);
    if (window._taxYearlyBemerkungen && window._taxYearlyBemerkungen[key]) {
      note = window._taxYearlyBemerkungen[key][field] || '';
    }
  } catch(e) {}
  return '<input type="text" class="ytf-bemerkung-input" placeholder="Bemerkung..." value="' +
    (note || '').replace(/"/g, '&quot;') + '" data-year="' + year + '" data-field="' + field +
    '" onchange="updateTaxBemerkung(this)" />';
}

function updateTaxBemerkung(input) {
  if (!window._taxYearlyBemerkungen) window._taxYearlyBemerkungen = {};
  var year = parseInt(input.dataset.year);
  var field = input.dataset.field;
  var key = _yearKey(year);
  if (!window._taxYearlyBemerkungen[key]) window._taxYearlyBemerkungen[key] = {};
  window._taxYearlyBemerkungen[key][field] = input.value;
}

// V277.3-expose-yt: _computeYearTotal als window-Funktion verfuegbar fuer calc.js
if (typeof _computeYearTotal === 'function' && typeof window !== 'undefined') {
  window._computeYearTotal = _computeYearTotal;
}


/* ═══════════════════════════════════════════════════════════════
   V286 — Bestand-Overlay (>5 Objekte): Suche, Sortierung, Schließen
   ═══════════════════════════════════════════════════════════════ */
(function(){
  if (window._taxBestandOverlayInit) return;
  window._taxBestandOverlayInit = true;

  var fmtVal = function(n) { n = Math.round(n) || 0; return (n > 0 ? '+' : '') + n.toLocaleString('de-DE') + ' €'; };   /* ft-1205: kein „+0 €“ und kein „-0 €“ */
  var fmtDate = function(s) {
    if (!s || s.length < 10) return '';
    var parts = s.substring(0, 10).split('-');
    if (parts.length !== 3) return s;
    return parts[2] + '.' + parts[1] + '.' + parts[0];
  };
  var escHtml = function(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  var _state = { sortKey: 'kaufdat', sortDir: 'asc', query: '' };

  function renderRows() {
    var data = window._taxBestandData;
    if (!data || !data.list) return '';
    var list = data.list.slice();
    /* Filter */
    var q = _state.query.trim().toLowerCase();
    if (q) {
      list = list.filter(function(o) {
        var hay = (o.name || '') + ' ' + (o.address || '') + ' ' + (o.objName || '') + ' ' + (o.kaufdat || '') + ' ' + (o.value || 0);
        return hay.toLowerCase().indexOf(q) >= 0;
      });
    }
    /* Sort */
    list.sort(function(a, b) {
      var av, bv;
      if (_state.sortKey === 'value') { av = a.value || 0; bv = b.value || 0; }
      else if (_state.sortKey === 'kaufdat') { av = a.kaufdat || ''; bv = b.kaufdat || ''; }
      else if (_state.sortKey === 'address') { av = (a.address || a.name || '').toLowerCase(); bv = (b.address || b.name || '').toLowerCase(); }
      else { av = (a.name || '').toLowerCase(); bv = (b.name || '').toLowerCase(); }
      if (av < bv) return _state.sortDir === 'asc' ? -1 : 1;
      if (av > bv) return _state.sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    if (list.length === 0) {
      return '<div class="tax-bestand-overlay-empty">Keine Treffer für “' + escHtml(_state.query) + '”</div>';
    }
    return list.map(function(o) {
      var vColor = o.value < 0 ? 'c-red' : (o.value > 0 ? 'c-green' : '');
      return '<tr>'
           + '<td class="tax-bo-name">' + escHtml(o.name) + '</td>'
           + '<td class="tax-bo-date">' + escHtml(fmtDate(o.kaufdat)) + '</td>'
           + '<td class="tax-bo-addr">' + escHtml(o.address || o.objName || '—') + '</td>'
           + '<td class="tax-bo-val ' + vColor + '">' + fmtVal(o.value) + '</td>'
           + '</tr>';
    }).join('');
  }

  function updateBody() {
    var tbody = document.getElementById('tax-bestand-overlay-tbody');
    if (tbody) tbody.innerHTML = renderRows();
    var sortArrows = document.querySelectorAll('#tax-bestand-overlay th[data-sort]');
    sortArrows.forEach(function(th) {
      var key = th.getAttribute('data-sort');
      var arrow = th.querySelector('.tax-bo-arrow');
      if (!arrow) return;
      if (key === _state.sortKey) {
        arrow.textContent = _state.sortDir === 'asc' ? ' ▴' : ' ▾';
      } else {
        arrow.textContent = '';
      }
    });
  }

  function buildOverlay() {
    var data = window._taxBestandData;
    if (!data) return null;
    var ov = document.createElement('div');
    ov.id = 'tax-bestand-overlay';
    ov.className = 'tax-bestand-overlay';
    ov.innerHTML =
      '<div class="tax-bestand-overlay-panel" role="dialog" aria-modal="true" aria-label="Liste Bestandsobjekte">'
      + '<div class="tax-bestand-overlay-head">'
      +   '<div class="tax-bestand-overlay-title">'
      +     'Bestandsobjekte <span class="tax-bo-count">' + data.list.length + '</span>'
      +     '<span class="tax-bo-year">(Berechnung für ' + data.year + ')</span>'
      +   '</div>'
      +   '<button class="tax-bestand-overlay-close" type="button" aria-label="Schließen">×</button>'
      + '</div>'
      + '<div class="tax-bestand-overlay-search">'
      +   '<input id="tax-bestand-overlay-q" type="search" placeholder="Suche (Name, Adresse, Datum, Saldo)…" autocomplete="off" />'
      + '</div>'
      + '<div class="tax-bestand-overlay-tablewrap">'
      +   '<table class="tax-bestand-overlay-table">'
      +     '<thead><tr>'
      +       '<th data-sort="name">Name<span class="tax-bo-arrow"></span></th>'
      +       '<th data-sort="kaufdat">Kaufdatum<span class="tax-bo-arrow"></span></th>'
      +       '<th data-sort="address">Adresse<span class="tax-bo-arrow"></span></th>'
      +       '<th data-sort="value" class="tax-bo-th-right">Saldo<span class="tax-bo-arrow"></span></th>'
      +     '</tr></thead>'
      +     '<tbody id="tax-bestand-overlay-tbody"></tbody>'
      +   '</table>'
      + '</div>'
      + '<div class="tax-bestand-overlay-foot">'
      +   '<span class="tax-bo-foot-label">Saldo gesamt</span>'
      +   '<span class="tax-bo-foot-val ' + (data.sum < 0 ? 'c-red' : (data.sum > 0 ? 'c-green' : '')) + '">' + fmtVal(data.sum) + '</span>'
      + '</div>'
      + '</div>';
    document.body.appendChild(ov);
    /* Initial render */
    updateBody();
    /* Event-Wires */
    var input = ov.querySelector('#tax-bestand-overlay-q');
    if (input) {
      input.addEventListener('input', function(e) {
        _state.query = e.target.value || '';
        updateBody();
      });
      setTimeout(function(){ try { input.focus(); } catch(_) {} }, 50);
    }
    ov.querySelectorAll('th[data-sort]').forEach(function(th) {
      th.addEventListener('click', function() {
        var key = th.getAttribute('data-sort');
        if (_state.sortKey === key) {
          _state.sortDir = _state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          _state.sortKey = key;
          _state.sortDir = (key === 'value') ? 'asc' : 'asc';
        }
        updateBody();
      });
    });
    var closeBtn = ov.querySelector('.tax-bestand-overlay-close');
    if (closeBtn) closeBtn.addEventListener('click', closeOverlay);
    /* Klick auf Backdrop (außerhalb Panel) schließt */
    ov.addEventListener('click', function(e) {
      if (e.target === ov) closeOverlay();
    });
    return ov;
  }

  function openOverlay() {
    closeOverlay(); /* falls schon offen */
    /* state default */
    _state = { sortKey: 'kaufdat', sortDir: 'asc', query: '' };
    buildOverlay();
    /* ESC-Listener */
    document.addEventListener('keydown', escHandler);
  }

  function closeOverlay() {
    var ov = document.getElementById('tax-bestand-overlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    document.removeEventListener('keydown', escHandler);
  }

  function escHandler(e) {
    if (e.key === 'Escape' || e.keyCode === 27) closeOverlay();
  }

  /* Delegated click: Trigger-Item öffnet Overlay */
  document.addEventListener('click', function(e) {
    var trigger = e.target.closest && e.target.closest('[data-tax-bestand-open]');
    if (trigger) {
      e.preventDefault();
      openOverlay();
    }
  });
  /* Tastatur: Enter/Space auf Trigger */
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = document.activeElement;
    if (t && t.matches && t.matches('[data-tax-bestand-open]')) {
      e.preventDefault();
      openOverlay();
    }
  });

  /* Expose für Debug */
  window._taxBestandOverlay = { open: openOverlay, close: closeOverlay };
})();

/* ═══════════════════════════════════════════════════════════════════════════
   v1216-miete66 · DIE 66-%-GRENZE DES § 21 ABS. 2 EStG
   ───────────────────────────────────────────────────────────────────────────
   Der Nebenfund aus Backlog-Punkt 5: dieselbe Art Falle wie die 15-%-Grenze,
   fuer die es in beleg-import.js schon eine Ampel gibt. DealPilot kennt die
   Ist-Miete (#nkm) und die Marktmiete (#ds2_marktmiete x #wfl) bereits — es
   kann von selbst warnen, statt dass der Nutzer es merkt, wenn das Finanzamt
   den Werbungskostenabzug kuerzt.

   DIE SCHWELLEN STEHEN IM GESETZ, nicht in einem Formular: sie wechseln
   nicht jaehrlich wie die Zeilennummern der Anlage V. Deshalb duerfen sie
   hier stehen — aber als HINWEIS, nicht als Beratung. Der Text nennt die
   Grenze und fordert zur Pruefung auf, genau wie die 15-%-Ampel.

   Kein Wert, kein Kasten: fehlt die Marktmiete oder die Wohnflaeche, sagt
   der Kasten das und rechnet NICHT mit einer geratenen Vergleichsmiete.
   ═══════════════════════════════════════════════════════════════════════════ */
function _mieteQuote66() {
  function n(id) {
    var e = document.getElementById(id);
    if (!e) return null;
    var v = (typeof parseDe === 'function') ? parseDe(e.value) : parseFloat(String(e.value || '').replace(',', '.'));
    return (isFinite(v) && v > 0) ? v : null;
  }
  var ist = n('nkm');              /* Nettokaltmiete pro Monat */
  var marktQm = n('ds2_marktmiete'); /* ortsuebliche Miete in EUR/m2 */
  var wfl = n('wfl');
  if (ist == null) return { stand: 'keine-ist' };
  if (marktQm == null || wfl == null) return { stand: 'keine-markt', ist: ist };
  var markt = marktQm * wfl;
  if (!(markt > 0)) return { stand: 'keine-markt', ist: ist };
  /* v3380 · R 21.3 Satz 2 EStR, BFH 10.05.2016 IX R 44/15: verglichen wird die WARMMIETE -
     ortsuebliche Kaltmiete zuzueglich der nach der BetrKV umlagefaehigen Kosten gegen
     Kaltmiete zuzueglich der gezahlten Umlagen. Bis v3379 kalt gegen kalt: bei 5,00 gegen
     8,00 EUR/m2 und 2,50 EUR/m2 Umlagen 62,5 % („Pruefung noetig"), richtig 71,4 %
     (vollentgeltlich). Die tatsaechlichen Umlagen (#umlagef) stehen auf beiden Seiten -
     die ortsueblichen kennt DealPilot nicht getrennt. Ohne Umlagen bleibt es kalt. */
  var uml = n('umlagef') || 0;
  return { stand: 'ok', ist: ist + uml, markt: markt + uml, kalt: { ist: ist, markt: markt },
           umlagen: uml, quote: ((ist + uml) / (markt + uml)) * 100 };
}

function renderMiete66() {
  var box = document.getElementById('tax-miete66-box');
  if (!box) return;
  var r = _mieteQuote66();
  var eur = function (v) { return Math.round(v).toLocaleString('de-DE') + ' €'; };

  if (r.stand === 'keine-ist') {
    box.innerHTML = '<div class="m66 m66-n">Für die Prüfung nach § 21 Abs. 2 EStG fehlt die '
      + '<b>Nettokaltmiete</b> im Tab Miete.</div>';
    return;
  }
  if (r.stand === 'keine-markt') {
    box.innerHTML = '<div class="m66 m66-n">Für die Prüfung nach § 21 Abs. 2 EStG fehlt die '
      + '<b>ortsübliche Marktmiete</b> (Tab Bewertung, Feld „Marktmiete €/m²") oder die Wohnfläche. '
      + 'Ohne beide wird hier <b>nicht</b> mit einer geschätzten Vergleichsmiete gerechnet.</div>';
    return;
  }

  var q = r.quote, cls, kopf, txt;
  var zahlen = (r.umlagen > 0 ? 'Warmmiete ' : 'Kaltmiete ') + eur(r.ist) + ' / Monat gegen ortsüblich ' + eur(r.markt)
             + ' / Monat, <b>' + q.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %</b>.'
             + (r.umlagen > 0 ? ' Verglichen wird mit den umlagefähigen Kosten (' + eur(r.umlagen) + ' / Monat), wie es die Finanzverwaltung tut.'
                              : ' Ohne eingetragene Umlagen kalt verglichen. Die Finanzverwaltung vergleicht mit den umlagefähigen Kosten.');

  if (q >= 66) {
    cls = 'g'; kopf = 'Vollentgeltlich';
    txt = 'Die Miete erreicht mindestens 66 % der ortsüblichen Marktmiete. Die Werbungskosten '
        + 'sind in voller Höhe abziehbar.';
  } else if (q >= 50) {
    cls = 'a'; kopf = 'Prüfung nötig';
    txt = 'Die Miete liegt zwischen 50 % und 66 % der ortsüblichen Marktmiete. In diesem Bereich '
        + 'entscheidet eine <b>Totalüberschussprognose</b> darüber, ob die Werbungskosten voll '
        + 'abziehbar bleiben. <b>Bitte steuerlich prüfen lassen.</b>';
  } else {
    cls = 'r'; kopf = 'Aufteilung droht';
    txt = 'Die Miete liegt unter 50 % der ortsüblichen Marktmiete. Die Nutzungsüberlassung wird '
        + 'dann in einen entgeltlichen und einen unentgeltlichen Teil aufgeteilt, die '
        + 'Werbungskosten sind nur <b>anteilig</b> abziehbar. <b>Bitte steuerlich prüfen lassen.</b>';
  }

  box.innerHTML =
      '<div class="m66 m66-' + cls + '">'
    +   '<div class="m66-k"><span class="m66-p">§ 21 Abs. 2 EStG</span>' + kopf + '</div>'
    +   '<div class="m66-z">' + zahlen + '</div>'
    +   '<div class="m66-t">' + txt + '</div>'
    +   '<div class="m66-f">Orientierung, keine Steuerberatung. Maßgeblich ist die ortsübliche '
    +     'Marktmiete im Sinne der Rechtsprechung, hier wird der im Tab Bewertung erfasste Wert '
    +     'verwendet.</div>'
    + '</div>';
}

function _miete66Css() {
  if (document.getElementById('m66-css')) return;
  var s = document.createElement('style');
  s.id = 'm66-css';
  s.textContent =
    '.m66{border:1px solid rgba(128,128,128,.25);border-left-width:4px;border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.55}'
  + '.m66-n{border-left-color:#8a8a92;opacity:.85}'
  + '.m66-g{border-left-color:#3FA56C}'
  + '.m66-a{border-left-color:var(--wl-c9a84c,#C9A84C)}'
  + '.m66-r{border-left-color:#B8625C}'
  + '.m66-k{font-weight:700;margin-bottom:6px;display:flex;align-items:center;gap:9px;flex-wrap:wrap}'
  + '.m66-p{font:600 9.5px ui-monospace,monospace;letter-spacing:.1em;opacity:.65;'
  +   'border:1px solid rgba(128,128,128,.3);border-radius:999px;padding:2px 8px}'
  + '.m66-z{margin-bottom:6px}'
  + '.m66-t{margin-bottom:8px}'
  + '.m66-f{font-size:11.5px;opacity:.6;line-height:1.45}';
  document.head.appendChild(s);
}

/* An die Rechenkette haengen: die Quote aendert sich, sobald Miete, Marktmiete
   oder Flaeche angefasst werden. calc() laeuft bei jeder dieser Aenderungen. */
(function () {
  function _hook() {
    try { _miete66Css(); renderMiete66(); } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    window.renderMiete66 = renderMiete66;
    ['nkm', 'ds2_marktmiete', 'wfl'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) { e.addEventListener('input', _hook); e.addEventListener('change', _hook); }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _hook);
    else setTimeout(_hook, 300);
    /* v5230t2 · loadData setzt nkm, ds2_marktmiete und wfl ohne input-Ereignis: der Kasten blieb nach dem Laden auf
       „fehlt die Nettokaltmiete“ stehen, obwohl sie eingetragen war (gemessen T2-ETW 2026-1210). */
    window.addEventListener('dp:object-ready', function () { setTimeout(_hook, 80); });
  }
})();

/* v4043 · Sammelblock Sonder-AfA (§ 7b, § 7h, § 7i): die Überschrift sagt, ob etwas davon aktiv ist, damit der
   zugeklappte Block nichts verschweigt. Liest nur die vorhandenen Felder, rechnet nichts. */
function _sonderAfaStatus() {
  var el = document.getElementById('sonder_afa_status'); if (!el) return;
  var t = [];
  var b = document.getElementById('afa_sonder7b_aktiv'); if (b && b.checked) t.push('§ 7b aktiv');
  var h = document.getElementById('av7h_art'); if (h && h.value) t.push('§ ' + h.value + ' aktiv');
  el.textContent = t.length ? '· ' + t.join(', ') : '';
}
window._sonderAfaStatus = _sonderAfaStatus;
document.addEventListener('change', function (e) { var id = e.target && e.target.id; if (id === 'afa_sonder7b_aktiv' || id === 'av7h_art') _sonderAfaStatus(); }, true);
window.addEventListener('dp:object-ready', function () { setTimeout(_sonderAfaStatus, 300); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _sonderAfaStatus); else setTimeout(_sonderAfaStatus, 0);
