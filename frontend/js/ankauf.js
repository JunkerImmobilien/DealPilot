/* ankauf.js - v2030
 * ═════════════════════════════════════════════════════════════════════
 * DER ANKAUF-STAND: derselbe Datensatz, zwei Zeitpunkte.
 *
 * Marcels Entscheidungen vom 09.10.2026 (Konzept-Dokument, Backlog
 * N60.12):
 *
 *   Bauart        B - ein Objekt, darin ein eingefrorener Stand
 *   Woerter       Ankauf · Bestand · Abweichung
 *   Stichtag      Nutzen-/Lastenwechsel
 *   Nachfragen    ja, nie stillschweigend einfrieren
 *   Ausloeser     unter „Gewonnen", kein eigener Knopf woanders
 *   Korrigierbar  ja, aber mit Nachweis
 *
 * ── WAS HIER NICHT PASSIERT ─────────────────────────────────────────
 *
 * **Dieses Modul rechnet nichts.** Kein Score, kein DSCR, keine
 * Rendite. Alles, was der Vergleich braucht, steht schon im Datensatz:
 * die App persistiert ihre Kennzahlen als `_kpis_*` und `_ds2_score`,
 * gerechnet von den echten Kernen zum jeweiligen Zeitpunkt.
 *
 *   > Ein zweiter Rechenweg fuer dieselbe Zahl waere hier besonders
 *   > teuer: er wuerde die ALTEN Daten mit dem HEUTIGEN Kern rechnen
 *   > und das Ergebnis „Ankauf" nennen. Dann misst die Abweichung nicht
 *   > das Objekt, sondern unsere eigenen Kernaenderungen.
 *
 * Der Ankauf traegt die Zahlen, die damals galten. Punkt.
 *
 * ── WAS EINGEFROREN WIRD ────────────────────────────────────────────
 *
 * Der GANZE Datensatz, bis auf zwei Dinge:
 *
 *   `_ankauf`  - sonst friert der Ankauf sich selbst ein, und beim
 *                zweiten Mal steckt der erste Stand im zweiten. Nach
 *                drei Korrekturen ist das Objekt eine Matrjoschka.
 *   `_thumb`   - ein base64-Bild, das sich jederzeit neu erzeugen
 *                laesst. Es verdoppelt nur das Gewicht der Zeile.
 *
 * Alles andere bleibt: Eingaben, Einheiten (`_mfh`), die Pilot-Analyse
 * (`_ai`) samt Stempel, die Kennzahlen, die Lageklasse.
 *
 * ── DIE KURZFASSUNG IST KEIN KOMFORT ────────────────────────────────
 *
 * `kurz` traegt neun Zahlen doppelt - sie stehen auch in `daten`. Das
 * ist Absicht: die Objektliste bekommt vom Server NUR Spalten, die die
 * Abfrage aus dem JSON zieht (`objectService.listForUser`), nicht den
 * ganzen Datensatz. Ohne `kurz` muesste die Karten-Rueckseite je Objekt
 * nachladen - 21 Abrufe fuer eine Liste.
 *
 * Doppelte Zahlen muessen zusammenbleiben: `kurz` wird NUR in
 * `_kurzfassung()` erzeugt, aus `daten`, nie von Hand gefuellt.
 * ═════════════════════════════════════════════════════════════════════
 */
(function () {
  'use strict';

  /* Die Kennzahlen, die verglichen werden. Reihenfolge = Anzeigereihenfolge.
     `schluessel` ist der Name IM DATENSATZ, nicht im Formular. */
  var KENNZAHLEN = [
    { schluessel: 'kp',             wort: 'Kaufpreis',          einheit: 'eur',  besser: 'kleiner' },
    { schluessel: 'nkm',            wort: 'Nettokaltmiete',     einheit: 'eur',  besser: 'groesser' },
    { schluessel: '_kpis_miete_j',  wort: 'Jahresmiete',        einheit: 'eur',  besser: 'groesser' },
    { schluessel: '_kpis_bmy',      wort: 'Bruttomietrendite',  einheit: 'pct',  besser: 'groesser' },
    { schluessel: '_kpis_nmy',      wort: 'Nettomietrendite',   einheit: 'pct',  besser: 'groesser' },
    { schluessel: '_kpis_dscr',     wort: 'DSCR',               einheit: 'zahl', besser: 'groesser' },
    { schluessel: '_kpis_cf_ns',    wort: 'Cashflow n. Steuer', einheit: 'eur',  besser: 'groesser' },
    { schluessel: '_kpis_ltv',      wort: 'LTV',                einheit: 'pct',  besser: 'kleiner' },
    { schluessel: '_ds2_score',     wort: 'DealScore',          einheit: 'score', besser: 'groesser' },
    /* v2160 · N62.6 — die Steuerwirkung p. a. = Cashflow nach minus vor
       Steuer (positiv = Erstattung). ABGELEITET aus zwei gespeicherten
       Kennzahlen, nicht neu gerechnet; alte Ankauf-Staende bekommen sie
       aus ihrem eingefrorenen Datensatz (`a.daten`). */
    { schluessel: '_steuerwirkung', wort: 'Steuerwirkung p. a.', einheit: 'eur', besser: 'groesser' },
    /* v2216e · Marcel 14.10.2026: „Soll/Ist … genauer beschrieben, vielleicht
       auch mehr Felder." Abgeleitet aus dem Datensatz, nicht neu gerechnet;
       alte Ankauf-Stände bekommen sie aus `a.daten` (siehe _vergleich). */
    { schluessel: '_nkm_qm',        wort: 'Miete je m²',          einheit: 'eurqm', besser: 'groesser' },
    { schluessel: '_leer_einheiten', wort: 'Leere Einheiten',     einheit: 'stk',  besser: 'kleiner' },
    { schluessel: '_kpis_bwk_nul_y', wort: 'Nicht umlagefähige Kosten p. a.', einheit: 'eur', besser: 'kleiner' },
    { schluessel: 'eigen_r',        wort: 'Instandhaltung p. a.',  einheit: 'eur',  besser: 'kleiner' },
    { schluessel: 'd1z',            wort: 'Zinssatz',             einheit: 'pct',  besser: 'kleiner' },
    { schluessel: '_kpis_cf_vs',    wort: 'Cashflow v. Steuer',   einheit: 'eur',  besser: 'groesser' },
    { schluessel: 'geb_ant',        wort: 'Gebäudeanteil (AfA-Basis)', einheit: 'pct', besser: 'groesser' },
    { schluessel: 'afa_satz',       wort: 'AfA-Satz',             einheit: 'pct',  besser: 'groesser' }
  ];
  /* v2216e · Gruppen für die Tafel - die Reihenfolge der Liste oben bleibt. */
  var GRUPPE = {
    nkm: 'Ertrag', _kpis_miete_j: 'Ertrag', _nkm_qm: 'Ertrag', _leer_einheiten: 'Ertrag',
    _kpis_bwk_nul_y: 'Kosten', eigen_r: 'Kosten',
    kp: 'Finanzierung', d1z: 'Finanzierung', _kpis_dscr: 'Finanzierung', _kpis_ltv: 'Finanzierung',
    geb_ant: 'Steuer', afa_satz: 'Steuer', _steuerwirkung: 'Steuer',
    _kpis_cf_vs: 'Ergebnis', _kpis_cf_ns: 'Ergebnis', _kpis_bmy: 'Ergebnis', _kpis_nmy: 'Ergebnis', _ds2_score: 'Ergebnis'
  };
  /* Zinssatz und AfA-Satz stehen mal als „4,0", mal als „3.5" oder „6.25" im
     Datensatz. zahl() streicht jeden Punkt (Tausender) - aus 6.25 würde 625.
     Ein einzelner Punkt mit 1-2 Nachkommastellen ist hier ein Dezimalpunkt. */
  function zahlSatz(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).trim();
    var m = s.match(/^(\d+)\.(\d{1,2})(?:_.*)?$/);
    if (m) return parseFloat(m[1] + '.' + m[2]);
    return zahl(s);
  }

  /* ── Zahlen ───────────────────────────────────────────────────────
     `Number(null)` ist 0 und besteht `Number.isFinite` - deshalb wird
     erst auf ABWESENHEIT geprueft und dann gerechnet (CLAUDE.md). */
  function zahl(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = (typeof v === 'number') ? v : parseFloat(String(v).replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function heute() { return new Date().toISOString().slice(0, 10); }

  /* ── Der Stichtag ─────────────────────────────────────────────────
     Marcel: „Der Stichtag ist eigentlich immer nur zum Lastenwechsel."
     Das Feld dafuer GIBT ES SCHON und ist Pflichtfeld: im Reiter
     Objekt, Gruppe „Erwerb & Besitzuebergang", beschriftet
     „Wirtsch. Uebergang · Nutzen-/Lastenwechsel".

     Fehlt es, wird NICHT heute eingesetzt. Ein eingefrorener Stand mit
     falschem Stichtag ist schlimmer als keiner - er sieht richtig aus. */
  function stichtagVorschlag() {
    var e = document.getElementById('wirtschaftlicher_uebergang');
    var v = e && e.value ? String(e.value).trim() : '';
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  }

  /* ── Lesen ────────────────────────────────────────────────────────
     Gehalten wird der Stand in `window._dpAnkauf` - dasselbe Muster wie
     `window._dpMfh` (storage.js schreibt ihn in `collectData`, liest
     ihn in `loadData`). Ein Modul, das sich seinen Zustand selbst aus
     der Datenbank holt, haette einen zweiten Ladeweg. */
  function stand() {
    var a = window._dpAnkauf;
    return (a && a.daten && typeof a.daten === 'object') ? a : null;
  }
  function vorhanden() { return !!stand(); }

  /* ── Die Kurzfassung ──────────────────────────────────────────────
     EINE Quelle: sie wird aus `daten` erzeugt, nie von Hand gesetzt. */
  function _kurzfassung(daten) {
    var k = {};
    for (var i = 0; i < KENNZAHLEN.length; i++) {
      var s = KENNZAHLEN[i].schluessel;
      k[s] = zahl(daten[s]);
    }
    /* Der Score heisst je nach Tarif anders - der Ankauf nimmt, was da
       ist, und merkt sich NICHT welcher. Beim Vergleich gilt dieselbe
       Reihenfolge auf beiden Seiten, sonst vergleicht man zwei Skalen. */
    if (k._ds2_score == null) k._ds2_score = zahl(daten._dealpilot_score);
    var _ns = zahl(daten._kpis_cf_ns), _vs = zahl(daten._kpis_cf_vs);
    k._steuerwirkung = (_ns !== null && _vs !== null) ? Math.round((_ns - _vs) * 100) / 100 : null;
    /* v2216e · abgeleitete Felder */
    k.d1z = zahlSatz(daten.d1z);
    k.afa_satz = (String(daten.afa_satz || '') === 'eigen') ? zahlSatz(daten.afa_eigen) : zahlSatz(daten.afa_satz);
    var _nkm = zahl(daten.nkm), _wfl = zahl(daten.wfl);
    k._nkm_qm = (_nkm !== null && _wfl) ? Math.round(_nkm / _wfl * 100) / 100 : null;
    try {
      var _e = daten._mfh && Array.isArray(daten._mfh.einheiten) ? daten._mfh.einheiten : null;
      k._leer_einheiten = _e && _e.length ? _e.filter(function (x) { return String(x.status || '') === 'leer'; }).length : null;
    } catch (e) { k._leer_einheiten = null; }
    return k;
  }

  /* ── Festschreiben ────────────────────────────────────────────────
     Gibt den neuen Stand zurueck oder wirft. Speichern macht der
     Aufrufer (ueber `saveObj`), damit ein Fehlschlag hier nichts halb
     geschriebenes hinterlaesst. */
  function _datensatzJetzt() {
    if (typeof collectData !== 'function') throw new Error('collectData fehlt');
    var d = collectData();
    if (!d || typeof d !== 'object') throw new Error('collectData gab nichts zurück');
    /* Kopie, damit das Original unberuehrt bleibt */
    var kopie = {};
    for (var k in d) {
      if (!Object.prototype.hasOwnProperty.call(d, k)) continue;
      if (k === '_ankauf') continue;   /* keine Matrjoschka */
      if (k === '_thumb') continue;    /* jederzeit neu erzeugbar */
      if (k === '_jahresstaende') continue;   /* v2989 · gehoeren zum Bestand, nicht zum Ankauf */
      if (k === '_zielbilder' || k === '_zielbild_aktiv' || k === '_erhoehungen' || k === '_jahre') continue;   /* v3361 · Fassungen, Erhoehungen, Jahresbuch: Bestand */
      kopie[k] = d[k];
    }
    /* v2216f · TIEFE Kopie. Gemessen 14.10.2026 an 2026-1056: `_mfh` (die
       Einheitenliste) ist ein Objekt - flach kopiert zeigten Ankauf-Stand und
       Formular auf DIESELBE Liste. Eine Einheit, die nach dem Festschreiben
       vermietet wurde, war damit auch im Plan vermietet („Leere Einheiten
       0 -> 0" statt 1 -> 0). Ein Maßstab, der sich mitbewegt, ist keiner. */
    try { kopie = JSON.parse(JSON.stringify(kopie)); } catch (e) {}
    /* v2217 · die Pilot-Analyse gehoert zum Soll. collectData() traegt `_ai`
       vom LADEN des Objekts; eine danach abgerufene Analyse steht nur in
       window._aiText. Festgeschrieben wird die, die gerade gilt. */
    if (typeof window._aiText === 'string' && window._aiText) kopie._ai = window._aiText;
    return kopie;
  }

  /* v2989 · RECHENSTAND UND PLAN. Mit welcher App-Version die eingefrorenen
     Kennzahlen gerechnet wurden (`version`, `kerne`: Buster der Rechenkerne)
     und die Projektion von DAMALS (`plan`: je Jahr Miete, Cashflow, Restschuld
     aus State.cfRows). Ohne den Rechenstand steckt eine spaetere
     Kernkorrektur unsichtbar in der Abweichung; ohne den Plan liesse sich
     „Plan gegen Ist" nur mit dem HEUTIGEN Kern nachrechnen - verboten (Kopf).
     Fehlt jahresstaende.js oder passen die Kennzahlen nicht zum Objekt, bleibt
     das Feld leer (null), nie geschaetzt. */
  function _anhang(st) {
    try {
      var J = window.DpJahresstaende;
      var an = J && typeof J.festschreibAnhang === 'function' ? J.festschreibAnhang() : null;
      st.version = an && an.version ? an.version : null;
      st.kerne = an && an.kerne ? an.kerne : null;
      st.plan = an && an.plan ? an.plan : null;
    } catch (e) { st.version = null; st.kerne = null; st.plan = null; }
    return st;
  }

  function festschreiben(stichtag) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(stichtag || '')))
      throw new Error('Kein gültiger Stichtag');
    /* v2164: Bestand heisst gewonnen (Marcel, 13.10.2026). */
    if ((document.getElementById('_deal_won_state') || {}).value !== 'true')
      throw new Error('Einen Ankauf-Stand gibt es nur für gewonnene Objekte');
    var daten = _datensatzJetzt();
    var neu = {
      stichtag: stichtag,
      am: new Date().toISOString(),
      kurz: _kurzfassung(daten),
      daten: daten,
      korrekturen: []
    };
    _anhang(neu);
    window._dpAnkauf = neu;
    /* v2173: der Ist|Soll-Umschalter im Objekt erscheint sofort */
    try { if (window.DealPilotAnkaufAnsicht) setTimeout(DealPilotAnkaufAnsicht.bannerZeichnen, 0); } catch (e) {}
    return neu;
  }

  /* ── Korrigieren ──────────────────────────────────────────────────
     Marcel: „es soll auf jeden Fall korrigierbar sein, aber dann halt
     mit einem Nachweis."

     Ein stiller nachtraeglicher Eingriff in den Massstab macht die
     ganze Abweichung wertlos: wer spaeter eine Luecke sieht, kann nicht
     unterscheiden, ob das Objekt sich bewegt hat oder der Massstab. */
  function korrigieren(was, neuerWert) {
    var a = stand();
    if (!a) throw new Error('Es ist kein Ankauf-Stand festgeschrieben');
    if (was === 'stichtag') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(neuerWert || '')))
        throw new Error('Kein gültiger Stichtag');
      if (neuerWert === a.stichtag) return a;   /* nichts zu tun, kein Eintrag */
      a.korrekturen = a.korrekturen || [];
      a.korrekturen.push({ am: new Date().toISOString(), was: 'stichtag', von: a.stichtag, auf: neuerWert });
      a.stichtag = neuerWert;
      return a;
    }
    if (was === 'daten') {
      /* Der ganze Stand wird neu genommen - der ALTE bleibt im Nachweis,
         aber nur seine Kurzfassung: den vollen Datensatz ein zweites Mal
         mitzuschleppen waere genau die Matrjoschka von oben. */
      var neueDaten = _datensatzJetzt();
      a.korrekturen = a.korrekturen || [];
      a.korrekturen.push({ am: new Date().toISOString(), was: 'daten', von: a.kurz, auf: _kurzfassung(neueDaten),
        version_von: a.version || null });   /* v2989 */
      a.daten = neueDaten;
      a.kurz = _kurzfassung(neueDaten);
      a.am = new Date().toISOString();
      _anhang(a);   /* v2989 · der neue Stand ist mit dem heutigen Kern gerechnet */
      return a;
    }
    throw new Error('Unbekannte Korrektur: ' + was);
  }

  function verwerfen() {
    window._dpAnkauf = null;
    try { if (window.DealPilotAnkaufAnsicht) setTimeout(DealPilotAnkaufAnsicht.bannerZeichnen, 0); } catch (e) {}   /* v2173 */
  }

  /* ── Die Abweichung ───────────────────────────────────────────────
     Liest beide Seiten aus PERSISTIERTEN Kennzahlen - die eine aus dem
     eingefrorenen Datensatz, die andere aus dem laufenden. Beide wurden
     von denselben Kernen gerechnet, jede zu ihrer Zeit.

     `null` heisst fehlt, nicht null. Eine fehlende Zahl erzeugt KEINE
     Zeile mit „0 %" - sie erzeugt gar keine. */
  /* ── v2098 · DIE ABWEICHUNG FUER EIN BELIEBIGES OBJEKT ────────────────
   *
   * `abweichung()` konnte nur das GERADE GELADENE Objekt: es liest
   * `window._dpAnkauf` und `collectData()`. Fuer das Portfolio-Cockpit
   * braucht es dieselbe Rechnung je Objekt aus der Liste (Backlog N60.16:
   * „die Abweichung ueber den ganzen Bestand - wie viele Objekte stehen
   * besser, wie viele schlechter als beim Ankauf").
   *
   * Die Schleife steht deshalb jetzt EINMAL in `_vergleich()`, und beide
   * Wege rufen sie. Eine zweite Fassung im Cockpit waere genau der Fehler,
   * den `score-tiers.js` vier Kopien gekostet hat - und hier waere er
   * noch teurer, weil `KENNZAHLEN` die Richtung je Kennzahl fuehrt
   * (`besser: 'kleiner'` beim Kaufpreis und beim LTV, `'groesser'` bei
   * den anderen sieben). Wer das nachbaut, verdreht genau diese zwei.
   */
  function _vergleich(a, jetzt) {
    var zeilen = [];
    for (var i = 0; i < KENNZAHLEN.length; i++) {
      var k = KENNZAHLEN[i];
      var vorher = zahl(a.kurz[k.schluessel]);
      /* v2160: eine spaeter dazugekommene Kennzahl fehlt in alten Kurzfassungen -
         sie kommt dann aus dem eingefrorenen Datensatz desselben Stichtags. */
      /* v2216e · für JEDE später dazugekommene Kennzahl, nicht nur die Steuerwirkung */
      if (vorher === null && a.daten) {
        try { vorher = zahl(_kurzfassung(a.daten)[k.schluessel]); } catch (e) {}
      }
      /* v4490 · alte Ankauf-Stände trugen den Brutto-DSCR (Westerfeldstr. 146: „Kauf gegen heute“ 1,67, Kennzahlen-Tabelle
         darüber 1,34). Dieselbe Lesung wie pilot-analyse-v4.js (v4440): Dscr.ausGespeichert rechnet den Stand netto nach. */
      if (k.schluessel === '_kpis_dscr' && vorher !== null && a.daten && window.Dscr && typeof window.Dscr.ausGespeichert === 'function') {
        try { var dn = zahl(window.Dscr.ausGespeichert(a.daten)); if (dn !== null) vorher = dn; } catch (e) {}
      }
      var nachher = zahl(jetzt[k.schluessel]);
      if (vorher === null || nachher === null) continue;
      var diff = nachher - vorher;
      var pct = (vorher !== 0) ? (diff / Math.abs(vorher)) * 100 : null;
      zeilen.push({
        wort: k.wort, einheit: k.einheit, schluessel: k.schluessel, gruppe: GRUPPE[k.schluessel] || 'Ergebnis',   /* v2216e */
        ankauf: vorher, bestand: nachher, diff: diff, pct: pct,
        richtung: diff === 0 ? 'gleich'
                : ((diff > 0) === (k.besser === 'groesser') ? 'besser' : 'schlechter')
      });
    }
    /* v2098: `urteil` ist der Stand am DealScore - der eigenen
       Gesamtkennzahl des Produkts. KEIN erfundenes Gewicht ueber die neun
       Kennzahlen: welche davon schwerer zaehlt, ist eine Bewertungsfrage.
       Der Score ist die Antwort, die das Produkt ohnehin gibt. `null`
       heisst: kein Score auf einer der beiden Seiten. */
    var sc = null;
    for (var j = 0; j < zeilen.length; j++) {
      if (zeilen[j].wort === 'DealScore') { sc = zeilen[j]; break; }
    }
    return { stichtag: a.stichtag, am: a.am, zeilen: zeilen,
             urteil: sc ? sc.richtung : null,
             urteilQuelle: sc ? 'DealScore' : null,
             scoreAnkauf: sc ? sc.ankauf : null,
             scoreJetzt: sc ? sc.bestand : null,
             korrekturen: (a.korrekturen || []).length };
  }

  function abweichung() {
    var a = stand();
    if (!a) return null;
    var jetzt;
    try { jetzt = _kurzfassung(collectData()); } catch (e) { return null; }
    return _vergleich(a, jetzt);
  }

  /* Dieselbe Rechnung fuer ein Objekt aus der LISTE. `daten` ist das
     flache Datenobjekt; der eingefrorene Stand liegt als `_ankauf` darin.
     Gibt `null`, wenn das Objekt keinen Ankauf-Stand hat - das ist kein
     Fehler, sondern die Mehrheit der Objekte. */
  function abweichungFuer(daten) {
    if (!daten || typeof daten !== 'object') return null;
    var a = daten._ankauf;
    if (!a || !a.kurz || typeof a.kurz !== 'object') return null;
    return _vergleich(a, _kurzfassung(daten));
  }

  /* ── Die Frage unter „Gewonnen" ───────────────────────────────────
     Kein eigener Knopf: sie klappt dort auf, wo der Zuschlag eingetragen
     wird, und sie fragt EINMAL. „Spaeter" ist eine echte Antwort - die
     Zeile bleibt stehen, bis sie beantwortet ist.

     Ein Umbau, der sich nicht abwaehlen laesst, ist kein Angebot
     sondern eine Ansage. */
  function _html() {
    var vorschlag = stichtagVorschlag();
    if (vorhanden()) {
      var a = stand();
      var auto = !!window._dpAnkaufAuto;
      return '<div class="ank-zeile ank-fest">'
        + '<div class="ank-txt"><b>Ankauf-Stand '
        + (auto ? 'automatisch festgeschrieben' : 'festgeschrieben') + '</b> zum '
        + _datum(a.stichtag) + '.'
        + (auto ? ' Beim Setzen auf <i>gewonnen</i>.' : '')
        + (a.korrekturen && a.korrekturen.length
            ? ' <span class="ank-korr">' + a.korrekturen.length
              + (a.korrekturen.length === 1 ? ' Korrektur' : ' Korrekturen') + '</span>'
            : '')
        + '</div>'
        + '<div class="ank-aktionen">'
        + '<button type="button" class="ank-btn-leise" onclick="DealPilotAnkauf.neuNehmen()">Stand neu nehmen</button>'
        + (auto ? '<button type="button" class="ank-btn-leise" onclick="DealPilotAnkauf.zuruecknehmen()">r\u00fcckg\u00e4ngig</button>' : '')
        + '</div></div>';
    }
    if (!vorschlag) {
      return '<div class="ank-zeile ank-frage ank-fehlt">'
        + '<div class="ank-txt"><b>Ankauf-Stand festschreiben?</b> Dafür fehlt der '
        + '<i>Nutzen-/Lastenwechsel</i> im Reiter Objekt. Ohne Stichtag wird nichts '
        + 'eingefroren, ein Stand mit falschem Datum sieht richtig aus und ist es nicht.</div>'
        + '</div>';
    }
    return '<div class="ank-zeile ank-frage">'
      + '<div class="ank-txt"><b>Ankauf-Stand festschreiben?</b> Zum Nutzen-/Lastenwechsel am <b>'
      + _datum(vorschlag) + '</b>. Danach läuft das Objekt als <i>Bestand</i> weiter, '
      + 'und DealPilot zeigt dir die Abweichung.</div>'
      + '<div class="ank-aktionen">'
      + '<button type="button" class="ank-btn" onclick="DealPilotAnkauf.jetzt()">Festschreiben</button>'
      + '<button type="button" class="ank-btn-leise" onclick="DealPilotAnkauf.spaeter()">später</button>'
      + '</div></div>';
  }

  function _datum(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return String(iso || '');
    var t = iso.split('-');
    return t[2] + '.' + t[1] + '.' + t[0];
  }

  var _spaeterGeklickt = false;

  /* v2041 - von selbst einfrieren. Marcel: „ein gewonnenes Objekt ist
     ja sowieso dann im Bestand ... wir sollten zusehen, dass wir es
     dann automatisch einfrieren."

     Am 09.10. hatte er entschieden: nie stillschweigend einfrieren.
     Das ist kein Widerspruch - der Punkt war nicht der KLICK, sondern
     dass nichts UNBEMERKT passiert. Automatisch heisst nicht heimlich:
     es sagt, was es getan hat, mit Datum, und laesst sich in derselben
     Zeile zuruecknehmen.

     Ohne Stichtag passiert NICHTS. Ein eingefrorener Stand mit
     falschem Datum sieht richtig aus und ist es nicht. */
  var _autoLaeuft = false;
  /* v2239: nach „rueckgaengig" friert das Modul fuer DIESES Objekt nicht
     sofort wieder ein - vorher rief zuruecknehmen() frageZeigen('won'),
     und vonSelbst() schrieb den Stand im selben Atemzug neu. */
  var _autoAus = false;
  function vonSelbst() {
    if (_autoLaeuft || _autoAus || vorhanden()) return false;
    /* v2239: liegt ein ruhender Stand vor (Objekt war schon einmal
       gewonnen), wird DER wieder aktiv - nicht der heutige eingefroren. */
    if (window._dpAnkaufRuhend && window._dpAnkaufRuhend.daten) {
      window._dpAnkauf = window._dpAnkaufRuhend;
      window._dpAnkaufRuhend = null;
      if (typeof saveObj === 'function') saveObj(true);
      if (typeof toast === 'function') toast('✓ Ankauf-Stand vom ' + _datum(window._dpAnkauf.stichtag) + ' wieder aktiv');
      return true;
    }
    var t = stichtagVorschlag();
    if (!t) return false;
    _autoLaeuft = true;
    try {
      festschreiben(t);
      window._dpAnkaufAuto = true;
      if (typeof saveObj === 'function') saveObj(true);
      if (typeof toast === 'function')
        toast('\u2713 Ankauf-Stand automatisch festgeschrieben zum ' + _datum(t));
      if (typeof renderSaved === 'function') { try { renderSaved({ forceFresh: true, _immediate: true }); } catch (e) {} }
      return true;
    } catch (e) {
      console.warn('[v2041] automatisch einfrieren:', e.message);
      return false;
    } finally { setTimeout(function () { _autoLaeuft = false; }, 1200); }
  }

  /* v5290f5 · Rückfrage im DealPilot-Design am Knopf (dp-bestaetigen.js) statt Browser-confirm, der den Tab blockierte. */
  function _ankFrage(o) {
    if (window.DpBestaetigen) return window.DpBestaetigen.frage(o);
    return Promise.resolve(window.confirm((o.titel ? o.titel + '\n\n' : '') + o.text));
  }
  function zuruecknehmen() {
    var anker = null; try { anker = window.event && window.event.target; } catch (e) {}
    return _ankFrage({ titel: 'Ankauf-Stand entfernen?', text: 'Der automatisch festgeschriebene Ankauf-Stand wird wieder entfernt.', ja: 'Entfernen', gefahr: true, anker: anker })
      .then(function (ok) { if (ok) _zuruecknehmen(); });
  }
  function _zuruecknehmen() {
    verwerfen();
    window._dpAnkaufAuto = false;
    _autoAus = true;
    if (typeof saveObj === 'function') saveObj(true);
    frageZeigen('won');
    if (typeof toast === 'function') toast('\u2713 Ankauf-Stand entfernt.');
    if (typeof renderSaved === 'function') { try { renderSaved({ forceFresh: true, _immediate: true }); } catch (e) {} }
  }

  function frageZeigen(status) {
    var host = document.getElementById('da-ankauf-frage');
    if (!host) return;
    /* v2041 - bei „gewonnen" zuerst versuchen, von selbst einzufrieren. */
    if (status === 'won') vonSelbst();
    /* Nur bei „gewonnen" - und wenn ein Stand da ist, auch bei den
       anderen, damit man ihn ueberhaupt wiederfindet. */
    if (status !== 'won' && !vorhanden()) { host.innerHTML = ''; return; }
    if (status === 'won' && _spaeterGeklickt && !vorhanden()) { host.innerHTML = ''; return; }
    host.innerHTML = _html();
  }

  function spaeter() {
    _spaeterGeklickt = true;
    var host = document.getElementById('da-ankauf-frage');
    if (host) host.innerHTML = '';
    if (typeof toast === 'function') toast('ℹ Du kannst den Ankauf-Stand jederzeit hier festschreiben.');
  }

  function jetzt() {
    var t = stichtagVorschlag();
    if (!t) { if (typeof toast === 'function') toast('⚠ Erst den Nutzen-/Lastenwechsel im Reiter Objekt eintragen.'); return; }
    try {
      festschreiben(t);
      if (typeof saveObj === 'function') saveObj(true);
      frageZeigen('won');
      if (typeof toast === 'function') toast('✓ Ankauf-Stand festgeschrieben zum ' + _datum(t));
      if (typeof renderSaved === 'function') { try { renderSaved({ forceFresh: true, _immediate: true }); } catch (e) {} }
    } catch (e) {
      if (typeof toast === 'function') toast('⚠ ' + (e.message || 'Festschreiben fehlgeschlagen'));
    }
  }

  function neuNehmen() {
    var anker = null; try { anker = window.event && window.event.target; } catch (e) {}
    return _ankFrage({ titel: 'Ankauf-Stand neu nehmen?', text: 'Der Ankauf-Stand wird durch den heutigen Stand ersetzt. Der bisherige bleibt als Nachweis erhalten (Kurzfassung).', ja: 'Neu nehmen', anker: anker })
      .then(function (ok) { if (ok) _neuNehmen(); });
  }
  function _neuNehmen() {
    try {
      korrigieren('daten', null);
      if (typeof saveObj === 'function') saveObj(true);
      frageZeigen('won');
      if (typeof toast === 'function') toast('✓ Ankauf-Stand neu genommen, mit Nachweis');
    } catch (e) {
      if (typeof toast === 'function') toast('⚠ ' + (e.message || 'Fehlgeschlagen'));
    }
  }

  /* Beim Objektwechsel faellt „spaeter" zurueck: die Frage gehoert zu
     DIESEM Objekt, nicht zur Sitzung. */
  window.addEventListener('dp:object-ready', function () {
    _spaeterGeklickt = false;
    _autoAus = false;
    setTimeout(function () {
      var st = 'open';
      try {
        /* v2030 - der Export heisst `isWon`, nicht `isDealWon`.
           `isDealWon` ist der INTERNE Name in deal-action.js; nach
           aussen gereicht wird er unter `isWon` (Z. 2443). Ein Griff
           auf den internen Namen waere still `undefined` geblieben und
           haette die Frage bei jedem gewonnenen Objekt verschluckt. */
        if (window._currentObjData && window._currentObjData._deal_lost) st = 'lost';
        else if (window.DealPilotDealAction && typeof DealPilotDealAction.isWon === 'function'
                 && DealPilotDealAction.isWon()) st = 'won';
      } catch (e) {}
      frageZeigen(st);
    }, 400);
  });

  window.DealPilotAnkauf = {
    vorhanden: vorhanden,
    stand: stand,
    kurz: function () { var a = stand(); return a ? a.kurz : null; },
    stichtagVorschlag: stichtagVorschlag,
    festschreiben: festschreiben,
    korrigieren: korrigieren,
    verwerfen: verwerfen,
    abweichung: abweichung,
    /* v2098: fuer das Portfolio-Cockpit - dieselbe Rechnung je Objekt */
    abweichungFuer: abweichungFuer,
    frageZeigen: frageZeigen,
    vonSelbst: vonSelbst,
    zuruecknehmen: zuruecknehmen,
    jetzt: jetzt,
    spaeter: spaeter,
    neuNehmen: neuNehmen,
    /* v2989 · fuer jahresstaende.js - dieselbe Kurzfassung, EINE Quelle */
    kurzfassung: _kurzfassung,
    KENNZAHLEN: KENNZAHLEN
  };
})();
