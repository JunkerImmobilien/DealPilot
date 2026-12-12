/* ═══════════════════════════════════════════════════════════════════════
 * V292 BMF-Modal Refactor — Pipeline-basiert mit 3 Varianten
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Was V292 macht:
 *   - Modal-Open triggert die V290-Backend-Pipeline (POST /pipeline)
 *   - Pane 1: Read-only Anzeige der AK-Berechnung aus Phase 2/3
 *   - Pane 2: KI-GAA bleibt editierbar, debounced 500ms triggert Pipeline neu
 *   - Pane 3: 3-Spalten-Varianten-Vergleich (Konservativ / Optimiert / Aggressiv)
 *   - Pane 4: Variant-Wahl (Radio) + Risikoampel + Klausel + Übernehmen
 *   - applyToTax() ersetzt: schreibt gewählten Boden/Gebäude-% in #geb_ant
 *
 * Globale Variablen (alle als window._v292*):
 *   _v292State            { response, selectedVariant, isLoading }
 *   _v292DebounceTimer    setTimeout-Handle
 *   _v292CollectInputs()  liest DOM-Werte
 *   _v292Pipeline()       debounced POST /api/v1/bmf/pipeline
 *   _v292RenderAll()      rendert alle 4 Panes aus State
 *   _v292Apply()          übernimmt gewählte Variante ins Steuermodul
 *
 * Singletons:
 *   window.applyToTax = _v292Apply  (overrides V289.2.5)
 *
 * Engine-Version: v292.0.0
 * ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  // ─── State ───────────────────────────────────────────────────────────
  window._v292State = {
    response: null,           // Backend-Response von /pipeline
    /* v1491: Vorauswahl ist die AMTLICHE Zahl - wer abweichen will, waehlt
       das bewusst, nicht durch Nichtstun. */
    selectedVariant: 'amtlich',
    isLoading: false,
    lastError: null,
    lastInputs: null
  };

  var _debounceTimer = null;
  var DEBOUNCE_MS = 500;

  // ─── Helpers ─────────────────────────────────────────────────────────
  function _v(id){
    var el = document.getElementById(id);
    return el ? (el.value || '').trim() : '';
  }

  function _parseDe(s){
    if (s == null) return 0;
    s = String(s).replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
    var v = parseFloat(s);
    return isNaN(v) ? 0 : v;
  }

  function _fmtEur(v, decimals){
    if (decimals == null) decimals = 0;
    if (!isFinite(v)) return '—';
    return new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(v) + ' €';
  }

  function _fmtPct(v, decimals){
    if (decimals == null) decimals = 2;
    if (!isFinite(v)) return '—';
    return new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(v) + ' %';
  }

  function _authHeaders(){
    /* V292.1-auth-fix: nutze vorhandene _authHeaders aus V289 wenn da,
     * sonst Fallback auf ji_token (der echte Key, nicht dp_token). */
    try {
      // V289 hat eine globale _authHeaders Funktion in bmf-modal.js
      // sie ist nicht window-exported, aber im selben Scope sichtbar
      if (typeof window.__bmfAuthHeaders === 'function') {
        return window.__bmfAuthHeaders();
      }
    } catch(e) {}
    var token = localStorage.getItem('ji_token') || localStorage.getItem('dp_token') || '';
    var h = { 'Content-Type': 'application/json' };
    if (token) h['Authorization'] = 'Bearer ' + token;
    return h;
  }

  // ─── Phase 1: Inputs aus DOM sammeln ─────────────────────────────────
  window._v292CollectInputs = function(){
    // Inventar-Detail-Box (V291)
    var inventar = {
      kueche:     _parseDe(_v('inv_kueche')),
      moebel:     _parseDe(_v('inv_moebel')),
      geraete:    _parseDe(_v('inv_geraete')),
      pv:         _parseDe(_v('inv_pv')),
      stellplatz: _parseDe(_v('inv_stellplatz')),
      sonstiges:  _parseDe(_v('inv_sonst'))
    };

    /* v2265 · Inventar, das nur in #moebl steht (Detailbox leer, „Legacy-Modus" von
     inventar-sync.js), kam im BMF-Fenster als 0 an. Gemessen am Ravensberger Weg 38
     (15.10.2026): moebl 7.000, Detailbox leer -> Pipeline rechnete mit 1.240.000 statt
     1.233.000 Immobilien-Kaufpreis, Gebaeude-AK 927.768 statt 922.531 EUR. Jetzt gilt
     #moebl als „Sonstiges", wenn die Detailbox nichts traegt. */
    try {
      var _invSum = 0; Object.keys(inventar).forEach(function (k) { _invSum += Number(inventar[k]) || 0; });
      var _moeblW = _parseDe(_v('moebl'));
      if (!(_invSum > 0) && _moeblW > 0) inventar.sonstiges = _moeblW;
    } catch (e) {}

    // Investition (Tab Investition)
    var investition = {
      kp_brutto:  _parseDe(_v('kp')),
      gest_e:     _parseDe(_v('gest_e')),
      notar_e:    _parseDe(_v('notar_e')),
      gba_e:      _parseDe(_v('gba_e')),
      makler_e:   _parseDe(_v('makler_e')),
      ji_sonst_e: _parseDe(_v('ji_e')),
      gs_kosten_ak: (window.State && State.gs_kosten_ak) || 0,   /* v3006d: Grundschuld aus der Pipeline-AfA-Basis (calc.js v3006) */
      kaufdat:    _v('kaufdat'),
      /* v3512 · Kosten der Kaufpreisaufteilung als Anschaffungsnebenkosten (js/kpa-kosten.js; 0 bei „sofort
         abziehbar"). Marcel 16.11.2026: „mit dem Kauf verbundene Kosten ... die KPA kommt ja in den Kaufvertrag" */
      kpa_kosten_e: window.DpKpaKosten ? DpKpaKosten().ank : 0
    };

    // Objekt (Tab Objekt)
    var objekt = {
      plz:        _v('plz'),
      ort:        _v('ort'),
      /* v1846b · GEMESSEN im Modal an der Hermannstraße: Jacoby antwortete
         „Objektart nicht erkannt". Hier reiste nur `objart_bmf` (die
         BMF-Grundstücksart, „Wohnungseigentum [WE]") — der Marktbericht-
         Mapper liest aber `objart` (ETW/MFH/…) und `einheiten`. Zwei
         Vokabulare für dieselbe Sache; die Register-Abfrage braucht das
         der App. Beide gehen jetzt mit, das BMF-Feld bleibt unberührt. */
      objart:      _v('objart'),
      einheiten:   _v('einheiten'),
      haustyp:     _v('haustyp'),
      nutzungsart: _v('nutzungsart'),
      str:        _v('str'),
      hnr:        _v('hnr'),
      /* v1474 · Hier stand 'Wohnungseigentum [WE]' FEST verdrahtet. Die
         Pipeline rechnete damit jedes Objekt als Eigentumswohnung — auch ein
         Mietwohngrundstueck. Gemessen am MFH Rinteln (21.09.2026): 81,54 %
         Gebaeudeanteil statt 80,59 %, Ertragswert 647.019 statt 615.123 EUR.
         Betroffen waren Reiter 3 und 4 inklusive des VERTRAGSTEXTES, waehrend
         Reiter 2 (amtlicher Lauf) richtig rechnete — zwei Aufteilungen im
         selben Fenster. Die Art kommt jetzt aus der Auswahl; der alte Wert
         bleibt nur noch Rueckfall, wenn das Feld fehlt. */
      objart_bmf: (_v('bmf_art') || 'Wohnungseigentum [WE]'),
      /* v7560 · Gebäudeart nach NHK 2010 wie runBmf (bmfService grundstuecksartVorlage) */
      nhk_haus: _v('nhk_haus'), nhk_geschosse: _v('nhk_geschosse'), nhk_dach: _v('nhk_dach'),
      zfh: String(_v('objart')).toUpperCase() === 'ZFH',
      /* V293d-pane2-bevorzugt: Pane-2-Felder (bmf_*) BEVORZUGT vor Tab-Quellen.
       * Grund: Listener haengen auf bmf_* — Aenderung dort muss in die Berechnung.
       * Fallback auf Tab-Quelle, falls Pane-2-Feld leer. */
      wfl:        _parseDe(_v('bmf_wfl')) || _parseDe(_v('wfl')),
      baujahr:    parseInt(_v('bmf_bj'), 10) || parseInt(_v('baujahr'), 10) || 0,
      gsfl:       _parseDe(_v('bmf_gsfl')) || _parseDe(_v('gsfl')),
      /* hinterland-1 (v6670) · Hinterland als zweite Teilflaeche der Arbeitshilfe (bmfPipelineService hinterlandFlaeche2) */
      hinterland_qm: _parseDe(_v('hinterland_qm')) || 0,
      hinterland_eur_qm: _parseDe(_v('hinterland_eur_qm')) || 0,
      hinterland_art: _v('hinterland_art') || '',
      hinterland_rentierlich: _v('hinterland_rentierlich') || '',
      brw:        _parseDe(_v('bmf_brw')) || _parseDe(_v('brw')),
      mea:        _parseDe(_v('bmf_mea')) || _parseDe(_v('mea')),
      /* v2260 · DIE MODERNISIERUNG FEHLTE IN DER PIPELINE. Der amtliche Lauf
         (bmf-modal.js runBmf -> /bmf/aufteilung) schickt die acht Elemente
         der Arbeitshilfe mit, die Pipeline nicht - die Arbeitshilfe rechnete
         dort ohne Modernisierung: fiktives Baujahr 1978 statt 1979, Ertragswert
         1.257.553 statt 1.269.575 EUR, Gebaeudeanteil 74,57 statt 74,82 %.
         Gemessen am 15.10.2026, Ravensberger Weg 38 (Heizung ja, Fenster
         teilweise), am echten Rechenkern nachgestellt: ohne die Angaben 74,57,
         mit ihnen 74,82 - der Kaufpreis aendert den Anteil nicht. Dieselben
         Felder wie runBmf, damit beide Laeufe dieselbe Zahl liefern. */
      mod_dach:           _v('bmf_mod_dach')    || 'nein',
      mod_fenster:        _v('bmf_mod_fenster') || 'nein',
      mod_leitungen:      _v('mod_leit')  || 'nein',
      mod_heizung:        _v('mod_heiz')  || 'nein',
      mod_waermedaemmung: _v('mod_daemm') || 'nein',
      mod_baeder:         _v('mod_bad')   || 'nein',
      mod_innenausbau:    _v('mod_innen') || 'nein',
      mod_grundriss:      _v('mod_grdr')  || 'nein',
      /* v3512 · GARAGEN UND WOHNEINHEITEN FEHLTEN IN DER PIPELINE (Freigabe Marcel 16.11.2026: „setz das um
         wie es muss" - zwei Eingabefelder, kein Umbau). v3345 hatte sie nur in runBmf (/bmf/aufteilung, KPA
         G13/G42). Gemessen 16.11.2026, Andersenweg 3 (MFH, 6 WE, 6 Garagen), Vorlage Maerz 2026: ohne beide
         61,25 %, mit beiden 58,45 % - zwei Aufteilungen im selben Fenster. Wohneinheiten filtert das Backend
         (_phase4_bmf) nach Objektart wie runBmf. */
      garagen:    parseInt(_v('garagen'), 10) > 0 ? parseInt(_v('garagen'), 10) : 0,
      einheiten:  parseInt(_v('einheiten'), 10) > 0 ? parseInt(_v('einheiten'), 10) : 0
    };

    // Miete (Tab Miete)
    var miete = {
      /* V293-C-miete-pane2: bmf_miete (Pane-2-Feld) bevorzugt, Fallback nkm (Tab).
       * Vorher nur nkm -> Aenderung im bmf_miete-Feld wirkte nicht auf die Berechnung. */
      nkm:           _parseDe(_v('bmf_miete')) || (typeof window._bmfRohertragMonat === 'function' ? window._bmfRohertragMonat().summe : 0) || _parseDe(_v('nkm')),   /* v5740: inkl. Stellplätze */
      marktmiete_qm: _parseDe(_v('ds2_marktmiete')),
      leerstand:     (document.getElementById('leerstand') || {}).checked === true
    };

    // GAA (KI-GAA-Block im Pane 2, falls editiert)
    var gaa = {
      brw_user:           _parseDe(_v('bmf_brw')),
      vergleichsmiete_low: _parseDe(_v('bmf_vm_low')),
      /* v7560 · Vergleichsfaktor (KPA G28) wie runBmf - ohne ihn rechnete die Pipeline (Schritt 3/4/5) Ertrags-
         oder Sachwert, Schritt 2 das Vergleichswertverfahren (Anleitung Anhang I). bmfPipelineService _phase4_bmf. */
      vergleichsfaktor:   _parseDe(_v('bmf_vergl')) || 0,
      vergleichsmiete_high: _parseDe(_v('bmf_vm_high')),
      /* ── v1846 · DER ZINSSATZ GING ALS SACHWERTFAKTOR RAUS ──────────────
       *
       * GEMESSEN am 04.10.2026: hier stand `sachwertfaktor: _v('bmf_lzs')`.
       * `bmf_lzs` ist das Feld „Liegenschaftszins" — Suffix %, Platzhalter
       * „leer = Modellwert". Wer dort 2,5 eintrug, bekam Sachwertfaktor
       * 2,5 statt rund 1,0: Sachwert mal zweieinhalb, Gebäudeanteil
       * entsprechend, AfA-Bemessungsgrundlage entsprechend.
       *
       *   > Ein Feld, das an der falschen Zelle hängt, rechnet nicht
       *   > falsch — es rechnet richtig mit der falschen Zahl. Das sieht
       *   > man dem Ergebnis nicht an.
       *
       * Das Sachwertfaktor-Feld gibt es: `gaa_swf` („aus KI-Vorschlag").
       * Der Zins geht jetzt als das, was er ist, an Zelle K37. */
      sachwertfaktor:        _parseDe(_v('gaa_swf')) || 1,
      liegenschaftszinssatz: _parseDe(_v('bmf_lzs')) || null
    };

    // Renovierung
    var renovierung = {
      san_geplant_3j:         _parseDe(_v('san')),
      san_ust:                _v('san_ust') || 'brutto',   /* v7560 · 15-%-Grenze netto auch in Phase 9/11 */
      moebl_verteilung_jahre: 10  // Default — könnte aus moebl_tax_years gelesen werden
    };
    var moeblYearsEl = document.getElementById('moebl_tax_years');
    if (moeblYearsEl && moeblYearsEl.value) {
      var y = parseInt(moeblYearsEl.value, 10);
      if (y > 0) renovierung.moebl_verteilung_jahre = y;
    }

    return {
      phase1_inputs: {
        objekt: objekt,
        investition: investition,
        inventar: inventar,
        renovierung: renovierung,
        miete: miete,
        gaa: gaa
      }
    };
  };

  // ─── Phase 4: Pipeline-Call (debounced) ──────────────────────────────
  function _doPipelineCall(){
    var inputs = window._v292CollectInputs();
    window._v292State.lastInputs = inputs;

    // Pflichtfelder-Check
    var obj = inputs.phase1_inputs.objekt;
    var missing = [];
    if (!obj.wfl)       missing.push('Wohnfläche');
    if (!obj.baujahr)   missing.push('Baujahr');
    if (!obj.plz)       missing.push('PLZ');
    if (!obj.ort)       missing.push('Ort');
    if (!obj.str)       missing.push('Straße');
    if (!inputs.phase1_inputs.investition.kp_brutto) missing.push('Kaufpreis');

    if (missing.length) {
      _v292ShowError('Pflichtfelder fehlen: ' + missing.join(', '));
      return;
    }

    window._v292State.isLoading = true;
    window._v292State.lastError = null;
    _v292RenderLoading();

    fetch('/api/v1/bmf/pipeline', {
      method: 'POST',
      headers: _authHeaders(),
      /* v1872 · stiller Vorlauf (bmf-modal.js _bmfVorwaermen): der Server weiss, dass niemand wartet */
      body: JSON.stringify(window._bmfPrewarm ? Object.assign({}, inputs, { prewarm: true }) : inputs)
    })
    .then(function(r){
      if (!r.ok) {
        return r.json().then(function(e){
          throw new Error(e.error || ('HTTP ' + r.status));
        });
      }
      return r.json();
    })
    .then(function(data){
      if (!data.ok) {
        throw new Error(data.error || 'Pipeline-Response nicht ok');
      }
      window._v292State.response = data;
      try { data._fuer = window._currentObjKey || null; } catch (e) {}   /* v3184b: Ergebnis gehoert zu DIESEM Objekt (Schritt 5, Deal-Aktion) */
      window._v292State.isLoading = false;
      window._v292State.lastError = null;
      window._v292RenderAll();
    })
    .catch(function(err){
      console.error('[v292] Pipeline-Fehler:', err);
      window._v292State.isLoading = false;
      window._v292State.lastError = err.message;
      _v292ShowError(err.message);
    });
  }

  window._v292Pipeline = function(){
    // Debounced: clear vorheriger Timer, neuer Timer 500ms
    if (_debounceTimer) clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(function(){
      _debounceTimer = null;
      _doPipelineCall();
    }, DEBOUNCE_MS);
  };

  // ─── Variant-Wahl ────────────────────────────────────────────────────
  window._v292SelectVariant = function(name){
    if (!['amtlich', 'konservativ', 'optimiert', 'aggressiv'].includes(name)) return;
    window._v292State.selectedVariant = name;
    window._v292RenderAll();
    /* v1491 · Marcel: "wenn man das auswaehlt, dass das auch uebernommen wird
       und man dort nicht einfach eine Zahl eingeben kann" - der Reiter
       Bodenabschlag zieht den Prozentsatz der gewaehlten Variante nach.
       Aendern bleibt erlaubt; das Feld sagt dann nur nicht mehr, es komme
       von hier. Die Uebernahme selbst steht in bmf-bodenabschlag.js. */
    try {
      if (typeof window._dpBodenAusVariante === 'function') window._dpBodenAusVariante(name);
    } catch (e) { console.warn('[v1491] Bodenabschlag-Sync:', e.message); }
    /* V292.6.3-variant-klausel-sync: Klauseltext auch updaten
     * (selectKlausel updated 'AKTUELLE VARIANTE: XYZ' + Klauseltext-Box) */
    try {
      if (typeof window.selectKlausel === 'function') {
        window.selectKlausel(name);
      }
    } catch(e) { console.warn('[v292.6.3] selectKlausel sync:', e.message); }
  };

  // ─── Render: Pane 1 (Anschaffungskosten) ─────────────────────────────
  function _renderPane1(){
    var r = window._v292State.response;
    if (!r || !r.ok) return;

    var p2 = r.phase2_inventar;
    var p3 = r.phase3_prognose_ak;

    // Read-only Box oben in Pane 1 finden/erstellen
    var box = document.getElementById('v292_ak_summary');
    if (!box) {
      var paneAk = document.getElementById('p-ak');
      if (!paneAk) return;
      box = document.createElement('div');
      box.id = 'v292_ak_summary';
      box.className = 'v292-summary-box';
      paneAk.insertBefore(box, paneAk.firstChild);
    }

    // Bestehende Inputs in Pane 1 ausblenden (alte Eingabefelder bleiben unverändert
    // im DOM für Rückwärtskompatibilität, sind aber visuell ausgeblendet)
    var bannerInfo = document.querySelector('#p-ak .banner.info');
    if (bannerInfo) bannerInfo.style.display = 'none';
    /* V292.5-accordion-fix: ENTFERNT — alte Inputs bleiben sichtbar.
     * Vorher: blendete <div class="g2"> INSIDE <details class="fold"> mit aus
     *         → Fahrtkosten-Helfer + Weitere Positionen liessen sich nicht öffnen.
     * Jetzt: Summary-Box oben dient als Übersicht,
     *        Eingabefelder bleiben darunter editierbar verfügbar.
     */

    /* V292.4-pane1-compact: kompakter + Reisekosten-Zeile */
    function _domVal(id){
      var el = document.getElementById(id);
      if (!el) return 0;
      var s = (el.value || el.textContent || '').toString();
      s = s.replace(/\./g,'').replace(',','.').replace(/[^\d.\-]/g,'');
      var v = parseFloat(s);
      return isNaN(v) ? 0 : v;
    }
    var reiseFahrt   = _domVal('ak_fahrt');
    var reiseVerpfl  = _domVal('ak_verpfl');
    var reiseHotel   = _domVal('ak_hotel');
    var reiseTotal   = reiseFahrt + reiseVerpfl + reiseHotel;
    var sonstGuta    = _domVal('ak_gutachten');
    var sonstAnwalt  = _domVal('ak_anwalt');
    var sonstAndere  = _domVal('ak_sonst');
    var sonstTotal   = sonstGuta + sonstAnwalt + sonstAndere;
    var bruttoKp = p2.aufschluesselung.kueche + p2.aufschluesselung.moebel +
                   p2.aufschluesselung.geraete + p2.aufschluesselung.pv +
                   p2.aufschluesselung.stellplatz + p2.aufschluesselung.sonstiges +
                   p2.immobilien_kp;
    box.innerHTML =
      '<div class="v292-summary-banner v292-compact">' +
        'Werte aus Tab Investition + Inventar-Detail-Box. Änderungen bitte dort.' +
      '</div>' +
      '<div class="v292-summary-grid v292-compact">' +
        '<div class="v292-row"><span>Brutto-Kaufpreis</span><span>' + _fmtEur(bruttoKp) + '</span></div>' +
        '<div class="v292-row v292-row-minus"><span>− Inventar (Detail-Box)</span><span>' + _fmtEur(p2.inventar_gesamt) + '</span></div>' +
        '<div class="v292-row v292-row-result"><span><b>= Immobilien-KP</b> <span class="v292-arrow">→ Basis für BMF</span></span><span><b>' + _fmtEur(p2.immobilien_kp) + '</b></span></div>' +
        '<div class="v292-row v292-row-plus"><span>+ Nebenkosten</span><span>' + _fmtEur(p3.nk_gesamt) + '</span></div>' +
        '<div class="v292-nk-detail">' +
          '<div>├ Grunderwerbsteuer: <b>' + _fmtEur(p3.nk_aufschluesselung.grest) + '</b></div>' +
          '<div>├ Notar: <b>' + _fmtEur(p3.nk_aufschluesselung.notar) + '</b></div>' +
          '<div>├ Grundbuchamt: <b>' + _fmtEur(p3.nk_aufschluesselung.gba) + '</b></div>' +
          '<div>├ Makler: <b>' + _fmtEur(p3.nk_aufschluesselung.makler) + '</b></div>' +
          '<div>└ Sonstiges (ji_e): <b>' + _fmtEur(p3.nk_aufschluesselung.ji_sonst) + '</b></div>' +
        '</div>' +
        (reiseTotal > 0 ?
          '<div class="v292-row v292-row-plus"><span>+ Reise & Aufwand <span class="v292-info-tag">in NK enthalten</span></span><span>' + _fmtEur(reiseTotal) + '</span></div>' +
          '<div class="v292-nk-detail">' +
            (reiseFahrt > 0 ? '<div>├ Fahrtkosten: <b>' + _fmtEur(reiseFahrt, 2) + '</b></div>' : '') +
            (reiseVerpfl > 0 ? '<div>├ Verpflegungsmehraufwand: <b>' + _fmtEur(reiseVerpfl, 2) + '</b></div>' : '') +
            (reiseHotel > 0 ? '<div>└ Unterkunft: <b>' + _fmtEur(reiseHotel, 2) + '</b></div>' : '') +
          '</div>'
          : '') +
        (sonstTotal > 0 ?
          '<div class="v292-row v292-row-plus"><span>+ Gutachten/Anwalt/Sonstiges <span class="v292-info-tag">in NK enthalten</span></span><span>' + _fmtEur(sonstTotal) + '</span></div>'
          : '') +
        '<div class="v292-row v292-row-final"><span><b>= Prognose-AK</b> <span class="v292-arrow">→ Basis für AfA</span></span><span class="v292-final-value"><b>' + _fmtEur(p3.prognose_ak) + '</b></span></div>' +
      '</div>';
    try { if (typeof window._dpInjectTreeHk === 'function') window._dpInjectTreeHk(); } catch (e3704) {}   /* v3704 · anschaffungsnahe HK und Basis fuer AfA nach jedem Neuaufbau */

    // Inventar-Aufschlüsselung anzeigen wenn > 0
    if (p2.inventar_gesamt > 0) {
      var detail = [];
      var a = p2.aufschluesselung;
      if (a.kueche > 0)     detail.push('Küche ' + _fmtEur(a.kueche));
      if (a.moebel > 0)     detail.push('Möbel ' + _fmtEur(a.moebel));
      if (a.geraete > 0)    detail.push('Geräte ' + _fmtEur(a.geraete));
      if (a.pv > 0)         detail.push('PV ' + _fmtEur(a.pv));
      if (a.stellplatz > 0) detail.push('Stellplatz ' + _fmtEur(a.stellplatz));
      if (a.sonstiges > 0)  detail.push('Sonstiges ' + _fmtEur(a.sonstiges));

      var invHint = document.createElement('div');
      invHint.className = 'v292-inv-hint';
      invHint.innerHTML = '<small><b>Inventar-Aufschlüsselung:</b> ' + detail.join(' · ') + '</small>';
      box.querySelector('.v292-summary-grid').appendChild(invHint);
    }
  }

  // ─── Render: Pane 2 (BMF-Aufteilung) ─────────────────────────────────
  function _renderPane2(){
    var r = window._v292State.response;
    if (!r || !r.ok) return;

    var p4 = r.phase4_bmf;

    // Aktualisiere die bestehenden Output-Felder
    var elGebPct = document.getElementById('bmf_geb_anteil');
    if (elGebPct) elGebPct.textContent = _fmtPct(p4.gebaeudeanteil_prozent);

    var elAfaBasis = document.getElementById('bmf_afa_basis');
    if (elAfaBasis) elAfaBasis.textContent = _fmtEur(p4.gebaeudewert);

    // Verfahren-Anzeige
    var verfMap = {
      'ertragswert': 'Ertragswert',
      'sachwert':    'Sachwert (marktangepasst)',
      'vergleichswert': 'Vergleichswert'
    };
    var verfLabel = verfMap[p4.verfahren] || p4.verfahren;

    // Verfahren-Anzeige aktualisieren
    var elHint = document.getElementById('bmfAutoHint');
    if (elHint) {
      elHint.textContent = '✓ Maßgebend: ' + verfLabel + ' (' + _fmtPct(p4.gebaeudeanteil_prozent) + ' Gebäude)';
      elHint.style.color = '';
    }

    /* ── v1846 · JACOBY NEBEN BMF ────────────────────────────────────────
     *
     * Marcel: „Beide Verfahren nebeneinander … mit Rechenweg und Hinweis,
     * dass die Wahl steuerlich begründet sein muss. Nur wo ein amtlicher
     * Zinssatz (Stufe A/B) vorliegt."
     *
     * Die Zeile steht unter dem BMF-Ergebnis, nie an seiner Stelle. Fehlt
     * der amtliche Zins, steht der GRUND da — keine Zahl. Der Rechenweg
     * liegt zugeklappt darunter: wer ihn braucht, klappt ihn auf, und wer
     * nicht, sieht nur das eine Prozent. */
    (function(){
      var jz = p4.jacoby;
      var host = document.getElementById('bmfJacobyZeile');
      if (!host) {
        host = document.createElement('div');
        host.id = 'bmfJacobyZeile';
        host.style.cssText = 'margin-top:8px;padding:10px 12px;border:1px solid color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 35%, transparent);'
          + 'border-radius:8px;font-size:12.5px;line-height:1.55;color:#2A2727;background:#FFFFFF';
        /* v3184 · Marcel 05.11.2026: die Jacoby-Zeile „gehört da gar nicht hin" (Reiter 2) - sie steht jetzt
           im Vergleich (Reiter 3), neben den Varianten, gegen die sie antritt. */
        var pAfa = document.getElementById('p-afa');
        if (pAfa) pAfa.appendChild(host); else if (elHint && elHint.parentNode) elHint.parentNode.insertBefore(host, elHint.nextSibling);
      }
      /* v1859 · Marcel: „Kaufpreisaufteilung als PDF … BMF-Arbeitshilfe als
         PDF … die Originalvorlage als Excel" — der Ausgabe-Block hängt hier
         unter dem Ergebnis, nicht nur im alten, von dieser Schicht
         verdeckten Render (gemessen: #bmf-ausgaben fehlte in Reiter 2). */
      /* v3184 · die Ausgabe-Leiste steht nicht mehr in Reiter 2, sondern als Karten in Schritt 5 (bmf-ausgabe.js) */
      try { var altA = document.getElementById('bmf-ausgaben'); if (altA) altA.remove(); } catch (e) {}
      if (!jz) { host.style.display = 'none'; return; }
      host.style.display = '';
      var esc = function(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); };
      var fmtE = function(n){ return (Math.round(n)).toLocaleString('de-DE') + ' €'; };
      if (!jz.verfuegbar) {
        host.innerHTML = '<b>Nach Jacoby (umgekehrte Ertragswertmethode):</b> nicht gerechnet — '
          + esc(jz.grund || 'kein amtlicher Zinssatz')
          + (jz.lzs_pct != null ? ' <span style="color:#6f6960">(vorliegend: ' + esc(jz.lzs_pct) + ' %, Stufe ' + esc(jz.stufe||'?') + ')</span>' : '');
        return;
      }
      var diff = (jz.gebaeudeanteil_prozent - p4.gebaeudeanteil_prozent);
      var schritte = (jz.schritte || []).map(function(s){
        var w = (s.einheit === '%') ? (Number(s.wert).toFixed(2).replace('.',',') + ' %')
              : (Math.abs(Number(s.wert)) < 100 && String(s.text).indexOf('faktor') >= 0
                  ? Number(s.wert).toFixed(4).replace('.',',') : fmtE(s.wert));
        return '<tr><td style="padding:2px 8px 2px 0;color:#6f6960">' + esc(s.text) + '</td>'
             + '<td style="padding:2px 0;text-align:right;white-space:nowrap">' + w + '</td></tr>';
      }).join('');
      host.innerHTML =
          '<b>Nach Jacoby (umgekehrte Ertragswertmethode):</b> '
        + '<b style="color:#050505">' + _fmtPct(jz.gebaeudeanteil_prozent) + ' Gebäude</b>'
        + ' <span style="color:#6f6960">(' + (diff >= 0 ? '+' : '') + diff.toFixed(1).replace('.',',') + ' Punkte gegenüber der Arbeitshilfe)</span>'
        + '<br><span style="color:#6f6960">Liegenschaftszins ' + esc(jz.lzs_pct) + ' % · Stufe ' + esc(jz.lzs_stufe)
        + (jz.ausschuss ? ' · ' + esc(jz.ausschuss) : '') + ' · RND ' + esc(jz.rnd_jahre) + ' J.'
        + (jz.gnd_jahre ? ' (GND ' + esc(jz.gnd_jahre) + ')' : '') + '</span>'
        + '<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--wl-b8932f,#b8932f)">Rechenweg (BFH IX R 12/21)</summary>'
        + '<table style="margin-top:6px;border-collapse:collapse;font-size:12px">' + schritte + '</table>'
        + '<div style="margin-top:6px;color:#6f6960;font-size:11.5px">' + esc(jz.hinweis) + '</div></details>';
    })();

    // Verfahren-Toggle-Buttons: maßgebendes Verfahren markieren
    var verfBtnMap = { ertragswert: 'vb-ertrag', sachwert: 'vb-sach', vergleichswert: 'vb-vergl' };
    document.querySelectorAll('.bmfmo-verf-btn').forEach(function(b){ b.classList.remove('active'); });
    var activeBtn = document.getElementById(verfBtnMap[p4.verfahren]);
    if (activeBtn) activeBtn.classList.add('active');
  }

  // ─── Render: Pane 3 (3-Spalten-Varianten-Vergleich) ──────────────────
  function _renderPane3(){
    var r = window._v292State.response;
    if (!r || !r.ok) return;

    var paneAfa = document.getElementById('p-afa');
    if (!paneAfa) return;

    // Pane 3 komplett ersetzen mit V292-Varianten-Vergleich
    var v292Container = document.getElementById('v292_pane3_container');
    if (!v292Container) {
      // Alte Inhalte ausblenden
      [].forEach.call(paneAfa.children, function(child){
        if (child.id === 'bmfJacobyZeile') return;   /* v3184 */
        child.style.display = 'none';
      });
      v292Container = document.createElement('div');
      v292Container.id = 'v292_pane3_container';
      paneAfa.appendChild(v292Container);
    }

    var p5  = r.phase5_varianten;
    var p8  = r.phase8_finale_ak;
    var p9  = r.phase9_15pct;
    var p10 = r.phase10_afa;
    var p11 = r.phase11_risiko;

    var ampelEmoji = { gruen: '🟢', gelb: '🟡', rot: '🔴' };
    /* v3184 · Marcel 05.11.2026: „erst mal die aggressive Version rausnehmen … die amtliche, die
       konservative und optimierte Form mit dem Ertragswert nach Jacoby gegenüberstellen".
       Drei Pipeline-Spalten plus Jacoby; Jacoby ausgegraut mit Grund, wo sie nicht trägt. */
    var variants = ['amtlich', 'konservativ', 'optimiert'];
    var labels = {
      amtlich:     { name: 'Amtlich',     sub: 'BMF-Arbeitshilfe' },
      konservativ: { name: 'Konservativ', sub: 'Boden −15 %' },
      optimiert:   { name: 'Optimiert',   sub: 'Boden −20 %' }
    };
    /* v3184a · AfA-Satz und Steuer wie Schritt 4 und 5: der Satz aus dem Reiter Steuer und der Grenzsteuersatz
       des Rechners (DpBmfWahlTafel.daten). Vorher rechnete Schritt 3 mit den 2,0 % der Pipeline - Westerfeldstr.:
       AfA 1.946 € in Schritt 3 gegen 6.083 € in Schritt 4 für dieselbe Variante. */
    var T = _tafelDaten(r), tz = function (n) { return T ? T.zeilen.filter(function (z) { return z.id === n; })[0] : null; };
    var satzV = function (n) { return T ? T.satz : p10[n].afa_satz_pct; };
    /* v3705 · Marcel 18.11.2026: die 15-%-Grenze haengt am Gebaeudeanteil der Variante. Je Variante: ist die Sanierung
       (netto, plus Erhaltung im Drei-Jahres-Fenster) ueber 15 % der Gebaeude-AK, kommt sie (brutto) zu 100 % auf die
       Gebaeude-AfA, sonst ist sie sofort abziehbar. Eine feste Wahl im Reiter Investition (san_tax_years) gilt fuer alle. */
    var SAN = (typeof window._dpAnschaffungsnah === 'function') ? window._dpAnschaffungsnah() : null;
    var sanAn = function (max) {
      if (!SAN || !(SAN.san > 0) || SAN.grund === 'keine Sanierung übernommen') return null;
      if (SAN.wahl === '50') return true;
      if (SAN.wahl !== 'auto') return false;
      return (SAN.netto + (SAN.fenster || 0)) > max;
    };
    var sanAfa = function (max, satz) { return sanAn(max) === true ? SAN.san * (satz || 0) / 100 : 0; };
    var afaV = function (n) { var z = tz(n); var a = z && z.afa != null ? z.afa : p10[n].afa_jahr; return a + sanAfa(p9[n].max, satzV(n)); };
    var grenzQ = T && T.grenz ? T.grenz / 100 : null;
    var steuerV = function (n) { return grenzQ != null ? (afaV(n) + (p10[n].inventar_afa_jahr || 0)) * grenzQ : p10[n].steuerersparnis_jahr; };
    var J = _jacobySpalte(r, T);
    if (J && J.ok && typeof sanAfa === 'function') { var _jS = sanAfa(J.gebAk * 0.15, J.satz); if (_jS > 0) { J.afa += _jS; if (grenzQ != null && isFinite(J.steuer)) J.steuer += _jS * grenzQ; } }   /* v3705 */

    var html = '<div class="v292-pane3-header">' +
      '<div class="banner info"><strong>Amtlich, zwei Abschläge auf den Bodenwert und die umgekehrte Ertragswertmethode nach Jacoby.</strong> ' +
      'Gewählt wird in Schritt 4. Grundlage ist die BMF-Berechnung (' + _fmtPct(r.phase4_bmf.gebaeudeanteil_prozent) + ' Gebäude).</div>' +
      '</div>' +
      '<table class="v292-vergleich-tbl">' +
      '<thead><tr><th>Kennzahl</th>';

    variants.forEach(function(name){
      var risk = p11[name];
      html += '<th class="v292-th-' + risk.ampel + '">' +
        ampelEmoji[risk.ampel] + ' ' + labels[name].name +
        '<div class="v292-th-sub">' + labels[name].sub + '</div></th>';
    });
    html += J.ok
      ? '<th class="v292-th-gelb">🟡 Jacoby<div class="v292-th-sub">umgekehrte Ertragswertmethode</div></th>'
      : '<th style="color:#9A9384">Jacoby<div class="v292-th-sub">nicht anwendbar</div></th>';
    html += '</tr></thead><tbody>';

    function _row(label, values, jw, opts){
      opts = opts || {};
      var cls = opts.bold ? 'v292-row-bold' : '';
      var s = '<tr class="' + cls + '"><td>' + label + '</td>';
      values.forEach(function(v){ s += '<td>' + v + '</td>'; });
      s += J.ok ? '<td>' + jw + '</td>' : '<td style="color:#9A9384">' + '—' + '</td>';
      s += '</tr>';
      return s;
    }

    html += _row('Gebäude %', variants.map(function(n){ return _fmtPct(p5[n].gebaeude_pct); }), J.ok && _fmtPct(J.geb), { grund: true });
    html += _row('Boden %', variants.map(function(n){ return _fmtPct(p5[n].boden_pct); }), J.ok && _fmtPct(100 - J.geb));
    /* v3991 · F13 Gesamt-Flow 22.11.2026: Gebäude-AK 216.128 € hier gegen 216.138 € in Schritt 5. Die Gebäude-AK der
       Pipeline (phase8) ist Anschaffungskosten × Anteil auf ZWEI Stellen, der Vertragsbetrag (phase5) kam aus dem
       ungerundeten Anteil. Jetzt beide aus dem gerundeten Anteil, wie bei Jacoby und im Reiter Steuer. */
    var _kpI = (r.phase2_inventar && r.phase2_inventar.immobilien_kp) || 0;
    var _gebV = function (n) { return _kpI > 0 && isFinite(Number(p5[n].gebaeude_pct)) ? _kpI * Number(p5[n].gebaeude_pct) / 100 : p5[n].gebaeude_eur_vertrag; };
    var _bodV = function (n) { return _kpI > 0 && isFinite(Number(p5[n].gebaeude_pct)) ? _kpI - _gebV(n) : p5[n].boden_eur_vertrag; };
    html += _row('Gebäude im Vertrag', variants.map(function(n){ return _fmtEur(_gebV(n)); }), J.ok && _fmtEur(J.gebVertrag));
    html += _row('Boden im Vertrag', variants.map(function(n){ return _fmtEur(_bodV(n)); }), J.ok && _fmtEur(J.bodenVertrag));
    html += _row('Gebäude-AK (mit NK)', variants.map(function(n){ return _fmtEur(p8[n].gebaeude_ak); }), J.ok && _fmtEur(J.gebAk), { bold: true });
    html += _row('15-%-Grenze (max. Sanierung)', variants.map(function(n){ return _fmtEur(p9[n].max); }), J.ok && _fmtEur(J.gebAk * 0.15));
    if (SAN && SAN.san > 0 && sanAn(0) !== null) {   /* v3705 */
      var _sanTxt = function (an) { return an ? '<b style="color:#B8625C">anschaffungsnah</b><br><small>100 % Gebäude-AfA</small>' : '<b style="color:#2E8455">sofort abziehbar</b><br><small>Werbungskosten</small>'; };
      html += _row('Sanierung ' + _fmtEur(SAN.san) + '<br><small>netto ' + _fmtEur(SAN.netto + (SAN.fenster || 0)) + (SAN.wahl !== 'auto' ? ', feste Wahl im Reiter Investition' : '') + '</small>',
        variants.map(function(n){ return _sanTxt(sanAn(p9[n].max)); }), J.ok && _sanTxt(sanAn(J.gebAk * 0.15)));
      html += _row('davon AfA/Jahr auf die Sanierung', variants.map(function(n){ return sanAn(p9[n].max) ? _fmtEur(sanAfa(p9[n].max, satzV(n))) : '–'; }), J.ok && (sanAn(J.gebAk * 0.15) ? _fmtEur(SAN.san * (J.satz || 0) / 100) : '–'));
      html += _row('Sofort abziehbar (einmalig)' + (grenzQ != null ? '<br><small>Steuerwirkung bei ' + _fmtPct(T.grenz, 2) + '</small>' : ''),
        variants.map(function(n){ return sanAn(p9[n].max) ? '–' : _fmtEur(SAN.san) + (grenzQ != null ? '<br><small>≈ ' + _fmtEur(SAN.san * grenzQ) + ' Steuer</small>' : ''); }),
        J.ok && (sanAn(J.gebAk * 0.15) ? '–' : _fmtEur(SAN.san)));
    }
    html += _row('AfA-Satz' + (T ? ' (Reiter Steuer)' : ''), variants.map(function(n){ return _fmtPct(satzV(n), 2); }), J.ok && _fmtPct(J.satz, 2));
    html += _row('AfA Gebäude/Jahr', variants.map(function(n){ return _fmtEur(afaV(n)); }), J.ok && _fmtEur(J.afa));
    html += _row('AfA Inventar/Jahr', variants.map(function(n){ return _fmtEur(p10[n].inventar_afa_jahr); }), J.ok && _fmtEur(J.inv));
    html += _row('Σ AfA pro Jahr', variants.map(function(n){ return _fmtEur(afaV(n) + (p10[n].inventar_afa_jahr || 0)); }), J.ok && _fmtEur(J.afa + J.inv), { bold: true });
    html += _row('Steuerersparnis/Jahr' + (grenzQ != null ? ' (' + _fmtPct(T.grenz, 2) + ')' : ' (~40 %)'), variants.map(function(n){ return _fmtEur(steuerV(n)); }), J.ok && _fmtEur(J.steuer));

    html += '<tr class="v292-row-risiko"><td>Risiko-Begründung</td>';
    variants.forEach(function(name){
      var risk = p11[name];
      html += '<td class="v292-risk-cell"><b>Score ' + risk.score + '</b><br><small>' + risk.begruendungen.join('<br>') + '</small></td>';
    });
    html += J.ok
      ? '<td class="v292-risk-cell"><b>Herleitung nötig</b><br><small>Zulässig (BFH IX R 12/21), die Wahl muss sachlich begründet werden; Rechenweg unten.</small></td>'
      : '<td class="v292-risk-cell" style="color:#9A9384"><small>Nur bei vermieteten Objekten, deren Wert nicht im Boden liegt.</small></td>';
    html += '</tr>';

    html += '</tbody></table>' +
      (J.ok ? '' : '<p class="hint" style="margin-top:10px"><strong>Jacoby nicht anwendbar:</strong> ' + J.grund + '</p>') + '<p class="hint" style="margin-top:10px"><strong>Amtlich</strong> entspricht exakt der BMF-Arbeitshilfe. Jede Abweichung braucht eine Begründung, sie geht in Schritt 5 in den Text für Kaufvertrag und Berater.</p>';

    v292Container.innerHTML = html;
    try { var jzH = document.getElementById('bmfJacobyZeile'); if (jzH) paneAfa.appendChild(jzH); } catch (e) {}
  }

  /* v3184 · Jacoby als vierte Spalte: Gebäude-AK über denselben Kern wie die Wahl-Tafel
     (DpBmfWahlTafel.daten, mit Gegenprobe an „amtlich"), sonst verhältnisgleich zur Pipeline. */
  function _tafelDaten(r){
    try {
      if (!window.DpBmfWahlTafel) return null;
      var s = document.getElementById('afa_satz'), v = s ? s.value : '2.0';
      var afa = (window.Afa && typeof Afa.parseSelectValue === 'function') ? Afa.parseSelectValue(v) : { methode: 'linear', satzPct: parseFloat(String(v).replace(',', '.')) || 2 };
      var D = window.DealPilotConfig && DealPilotConfig.investmentProfileDefaults, g = D ? Number(D.grenzsteuersatz) : NaN;
      return DpBmfWahlTafel.daten(r, window._v292State && _v292State.lastInputs, { afa: afa, grenzPct: isFinite(g) && g > 0 ? g : null, gebaeudeAhk: window.DealKpis && DealKpis.gebaeudeAhk });
    } catch (e) { return null; }
  }
  function _jacobySpalte(r, T){
    var j = r.phase4_bmf && r.phase4_bmf.jacoby, p5 = r.phase5_varianten, p8 = r.phase8_finale_ak, p10 = r.phase10_afa;
    if (!j || !j.verfuegbar) return { ok: false, grund: String((j && (j.grund || j.hinweis)) || 'keine Angaben').replace(/[<>&]/g, '') };
    var g = Number(Number(j.gebaeudeanteil_prozent).toFixed(2));
    if (!(g > 0 && g < 100)) return { ok: false, grund: 'kein plausibler Gebäudeanteil' };
    var A = p5.amtlich, kpI = (A.gebaeude_eur_vertrag || 0) + (A.boden_eur_vertrag || 0);
    var gebAk = null;
    try { var z = T && T.zeilen.filter(function (x) { return x.id === 'jacoby'; })[0]; if (z && z.gebAk > 0) gebAk = z.gebAk; } catch (e) {}
    if (gebAk == null) gebAk = A.gebaeude_pct > 0 ? p8.amtlich.gebaeude_ak * g / A.gebaeude_pct : 0;
    var satz = T ? T.satz : p10.amtlich.afa_satz_pct, afa = gebAk * satz / 100, inv = p10.amtlich.inventar_afa_jahr || 0;
    var quote = T && T.grenz ? T.grenz / 100 : (p10.amtlich.afa_summe_jahr > 0 ? p10.amtlich.steuerersparnis_jahr / p10.amtlich.afa_summe_jahr : 0.4);
    return { ok: true, geb: g, gebVertrag: kpI * g / 100, bodenVertrag: kpI * (100 - g) / 100, gebAk: gebAk, satz: satz, afa: afa, inv: inv, steuer: (afa + inv) * quote };
  }

  // ─── Render: Pane 4 (Variant-Wahl + Übernehmen) ──────────────────────
  function _renderPane4(){
    var r = window._v292State.response;
    if (!r || !r.ok) return;

    // Varianten-Grid (existiert schon als #varGrid)
    var varGrid = document.getElementById('varGrid');
    if (!varGrid) return;

    var p5  = r.phase5_varianten;
    var p10 = r.phase10_afa;
    var p11 = r.phase11_risiko;
    var selected = window._v292State.selectedVariant;

    var ampelEmoji = { gruen: '🟢', gelb: '🟡', rot: '🔴' };
    var labels = {
      amtlich:     'Amtlich',
      konservativ: 'Konservativ',
      optimiert:   'Optimiert',
      aggressiv:   'Aggressiv'
    };
    var subLabels = {
      amtlich:     '× 1,00 · BMF-Arbeitshilfe',
      konservativ: '× 0,85 · Boden −15 %',
      optimiert:   '× 0,80 · Boden −20 %',
      aggressiv:   '× 0,75 · Boden −25 %'
    };

    var html = '';
    ['amtlich', 'konservativ', 'optimiert', 'aggressiv'].forEach(function(name){
      var v = p5[name];
      if (!v) return;
      var afa = p10[name];
      var risk = p11[name];
      var isSelected = name === selected;
      /* V292.5-variant-eur: €-Werte zusätzlich neben % anzeigen */
      var card =
        '<div class="v292-var-card v292-var-' + risk.ampel + (isSelected ? ' v292-var-selected' : '') + '" ' +
             'onclick="window._v292SelectVariant(\'' + name + '\')">' +
          '<div class="v292-var-radio">' +
            '<input type="radio" name="v292_variant" value="' + name + '" ' + (isSelected ? 'checked' : '') + ' onclick="event.stopPropagation();window._v292SelectVariant(\'' + name + '\')">' +
            '<span class="v292-var-ampel">' + ampelEmoji[risk.ampel] + '</span>' +
            '<span class="v292-var-name">' + labels[name] + '</span>' +
          '</div>' +
          '<div class="v292-var-sub">' + subLabels[name] + '</div>' +
          '<div class="v292-var-row v292-var-row-2line">' +
            '<span>Gebäude</span>' +
            '<span class="v292-var-2line"><b>' + _fmtPct(v.gebaeude_pct) + '</b><small>' + _fmtEur(v.gebaeude_eur_vertrag) + '</small></span>' +
          '</div>' +
          '<div class="v292-var-row v292-var-row-2line">' +
            '<span>Boden</span>' +
            '<span class="v292-var-2line"><b>' + _fmtPct(v.boden_pct) + '</b><small>' + _fmtEur(v.boden_eur_vertrag) + '</small></span>' +
          '</div>' +
          /* V297-afa-inventar-split: Gebaeude-AfA als Hauptzeile, Inventar separat (nur >0) */
          '<div class="v292-var-row v292-var-row-hi"><span>AfA Geb\u00e4ude / Jahr</span><b>' + _fmtEur(afa.afa_jahr) + '</b></div>' +
          ((afa.inventar_afa_jahr && afa.inventar_afa_jahr > 0)
            ? '<div class="v292-var-row"><span>AfA Inventar / Jahr</span><b>' + _fmtEur(afa.inventar_afa_jahr) + '</b></div>'
            : '') +
          '<div class="v292-var-row"><span>Steuerersparnis</span><b>~' + _fmtEur(afa.steuerersparnis_jahr) + '</b></div>' +
          '<div class="v292-var-risk"><small>Risiko Score ' + risk.score + '</small></div>' +
        '</div>';
      html += card;
    });
    varGrid.innerHTML = html;

    /* V292.6.1-pane4-hint: Anteilig-Rechnung im Steuermodul */
    var hintWrap = document.getElementById('v292_pane4_hint');
    if (!hintWrap) {
      hintWrap = document.createElement('div');
      hintWrap.id = 'v292_pane4_hint';
      hintWrap.className = 'v292-pane4-hint';
      hintWrap.innerHTML =
        'ⓘ <strong>AfA-Werte zeigen das volle Jahr</strong> nach BMF-Berechnung. ' +
        'Bei unterjährigem Kauf rechnet das Steuermodul anteilig ab Kaufmonat ' +
        '(§ 7 Abs. 1 EStG: AfA ab Anschaffungsmonat).';
      varGrid.parentNode.insertBefore(hintWrap, varGrid.nextSibling);
    }

    // 15-%-Grenze für gewählte Variante
    var p9 = r.phase9_15pct[selected];
    var p8 = r.phase8_finale_ak[selected];
    var g15max = document.getElementById('g15_max');
    var g15basis = document.getElementById('g15_basis');
    var g15puffer = document.getElementById('g15_puffer');
    var g15status = document.getElementById('g15_status');
    var g15bar = document.getElementById('g15_bar');
    var g15geplant = document.getElementById('g15_geplant');

    /* v2260 · Die 15-%-Grenze zeichnet EINE Funktion (bmf-modal.js
       updateG15 -> _bmfG15): Schwelle aus phase8 der gewaehlten Variante,
       Sanierung NETTO. phase9.geplant ist der Bruttobetrag - hier stand er
       gegen eine Netto-Grenze, und bmf-modal.js ueberschrieb den Block danach
       mit einer zweiten, falschen Rechnung. Der alte Weg bleibt Rueckfall. */
    if (typeof window.__updateG15 === 'function' && typeof window._bmfG15 === 'function') {
      try { window.__updateG15(); p9 = null; } catch (e) { console.warn('[v2260] updateG15:', e.message); }
    }
    if (!p9) { /* gezeichnet */ }
    else {
    if (g15max)    g15max.textContent = _fmtEur(p9.max);
    if (g15basis)  g15basis.textContent = _fmtEur(p8.gebaeude_ak);
    if (g15puffer) g15puffer.textContent = _fmtEur(p9.puffer);
    if (g15geplant) g15geplant.value = _fmtEur(p9.geplant).replace(' €', '').trim();
    if (g15status) {
      var statusText = { puffer: '🟢 Puffer', eng: '🟡 Knapp', ueberschritten: '🔴 Überschritten' };
      g15status.textContent = statusText[p9.status] || p9.status;
    }
    if (g15bar) {
      var pct = p9.max > 0 ? Math.min(100, (p9.geplant / p9.max) * 100) : 0;
      g15bar.style.width = pct + '%';
      g15bar.style.background = p9.status === 'ueberschritten' ? '#B8625C' : (p9.status === 'eng' ? '#E0A030' : '#3FA56C');
    }
    }

    // Inventar-Hint (V292.2-bugfixes-applied — Scope-Fix für afa)
    var invHint = document.getElementById('invDisclaimerText');
    if (invHint) {
      var selectedAfa = r.phase10_afa[selected] || {};
      var invYears = selectedAfa.inventar_afa_jahre || 10;
      invHint.textContent = _fmtEur(r.phase2_inventar.inventar_gesamt) +
        ' (aus Inventar-Detail-Box · ' +
        invYears + ' Jahre AfA, separat in Pane 4 ausgewiesen)';
    }

    // V292.2 Bug C: bestehende Sanierung-Viz aus V289.2.5 triggern
    try {
      if (typeof window._syncSanierungViz === 'function') {
        window._syncSanierungViz();
      } else if (typeof _syncSanierungViz === 'function') {
        _syncSanierungViz();
      }
    } catch(e) { console.warn('[v292.2] _syncSanierungViz:', e); }

    // V292.2 Bug D: Klausel initial triggern wenn noch nicht geschehen
    try {
      var klauselTextEl = document.getElementById('klauselText');
      if (klauselTextEl && (!klauselTextEl.innerHTML || klauselTextEl.innerHTML.trim() === '')) {
        if (typeof window.selectKlausel === 'function') {
          /* v1491: vier Varianten auf die drei Klauseltexte abbilden. */
          /* v2260 · die Klausel kennt jetzt alle vier Varianten - die
             Abbildung auf drei Texte schrieb „amtlich" als „konservativ" und
             wuerde heute die Variante im ganzen Fenster umstellen. */
          window.selectKlausel(selected);
        }
      }
    } catch(e) { console.warn('[v292.2] selectKlausel:', e); }
  }

  function _renderLoading(){
    var hint = document.getElementById('bmfAutoHint');
    if (hint) {
      hint.textContent = '⏳ Pipeline berechnet (LibreOffice + Risiko + 3 Varianten)...';
      hint.style.color = 'var(--gold-d)';
    }
  }
  window._v292RenderLoading = _renderLoading;

  function _showError(msg){
    var hint = document.getElementById('bmfAutoHint');
    if (hint) {
      hint.textContent = '✗ ' + msg;
      hint.style.color = 'var(--red, #B8625C)';
    }
  }
  window._v292ShowError = _showError;

  // ─── Master-Render ───────────────────────────────────────────────────
  window._v292RenderAll = function(){
    try {
      _renderPane1();
      /* v993-render-hook: HK-Zeilen/Endzeile nach jedem Render neu setzen */
      try{ if(typeof _dpInjectTreeHk === 'function') setTimeout(_dpInjectTreeHk, 0); }catch(_e){}
      _renderPane2();
      _renderPane3();
      _renderPane4();
    } catch(e) {
      console.error('[v292] Render-Fehler:', e);
    }
  };

  // ─── Apply: Variante → Steuermodul ──────────────────────────────────
  window._v292Apply = function(){
    var st = window._v292State;
    if (!st.response || !st.response.ok) {
      if (typeof toast === 'function') toast('Bitte warten, Pipeline-Berechnung läuft noch');
      return;
    }

    var selected = st.selectedVariant;
    var v = st.response.phase5_varianten[selected];
    var afa = st.response.phase10_afa[selected];
    /* v2213 · Ein Gebaeudeanteil ausserhalb 0-100 % wird NIE uebernommen
       (gemessen: -96,6 % an 2026-1056 landete im Objekt). */
    if (!v || !(v.gebaeude_pct > 0 && v.gebaeude_pct < 100)) {
      var _w = (st.response.phase4_bmf && st.response.phase4_bmf.warnings || []).filter(function (x) { return /nicht plausibel/.test(String(x)); })[0];
      if (typeof toast === 'function') toast('⚠ Nicht übernommen: Gebäudeanteil ' + (v ? String(v.gebaeude_pct).replace('.', ',') : '–') + ' % ist nicht plausibel. ' + (_w ? 'Miete, Baujahr und Bodenrichtwert prüfen.' : ''));
      return;
    }

    // Gebäudeanteil-% ins Steuermodul schreiben
    var gebAntEl = document.getElementById('geb_ant');
    if (gebAntEl) {
      gebAntEl.value = v.gebaeude_pct.toFixed(2).replace('.', ',');
      gebAntEl.classList.add('from-bmf-v292');
      gebAntEl.style.background = 'var(--gold-bg, #FFF7E0)';
      gebAntEl.style.borderColor = 'var(--gold, #C9A84C)';
      gebAntEl.title = 'Aus BMF-Pipeline V292 übernommen · Variante: ' + selected + ' · ' + new Date().toLocaleString('de-DE');
      gebAntEl.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Label-Badge setzen
    var label = gebAntEl && gebAntEl.closest('.f') && gebAntEl.closest('.f').querySelector('label');
    if (label) {
      var existingBadge = label.querySelector('.v292-bmf-badge');
      if (!existingBadge) {
        var badge = document.createElement('span');
        badge.className = 'v292-bmf-badge';
        badge.title = 'Aus BMF-Pipeline V292 übernommen';
        badge.innerHTML = '🤖 BMF';
        badge.style.cssText = 'margin-left:6px;padding:2px 6px;background:var(--gold,#C9A84C);color:#fff;border-radius:3px;font-size:10px;font-weight:600;letter-spacing:.05em';
        label.appendChild(badge);
      } else {
        existingBadge.textContent = '🤖 BMF · ' + ({amtlich:'Amtl',konservativ:'Kons',optimiert:'Opt',aggressiv:'Aggr'}[selected] || selected);
      }
    }

    // calc() triggern
    if (typeof window.calc === 'function') window.calc();

    /* V292.2-bugfixes-applied: tax-snapshots-Persistenz entfernt.
     * Backend-Endpoint POST /api/v1/tax-snapshots/:id/bmf existiert nicht.
     * Persistenz erfolgt implizit über calc() + Object-Save im Tab.
     */

    // V292.2 Bonus: Reset-Button hinzufügen
    _v292InjectResetButton(gebAntEl);

    // Toast
    if (typeof toast === 'function') {
      toast('✓ Variante "' + selected + '" übernommen, Gebäudeanteil ' + _fmtPct(v.gebaeude_pct) + ' im Steuermodul');
    }

    // Modal schließen
    if (typeof closeBMFModal === 'function') closeBMFModal();
  };

  // V292.2: Reset-Button im AfA-Konfig — erscheint nach Übernehmen
  function _v292InjectResetButton(gebAntEl){
    if (!gebAntEl) return;
    var wrap = gebAntEl.closest('.iw') || gebAntEl.parentElement;
    if (!wrap) return;
    if (wrap.querySelector('.v292-reset-btn')) return;  // schon da

    var btn = document.createElement('button');
    btn.className = 'v292-reset-btn';
    btn.type = 'button';
    btn.title = 'BMF-Wert zurücksetzen auf Standard 80 %';
    btn.innerHTML = '↺';
    btn.style.cssText = 'margin-left:6px;padding:4px 9px;background:transparent;border:1px solid var(--gold,#C9A84C);color:var(--gold-d,#8A7340);border-radius:4px;cursor:pointer;font-size:14px;font-weight:600;line-height:1;vertical-align:middle';
    btn.onclick = function(){
      // Bestätigung
      if (!confirm('Gebäudeanteil zurücksetzen auf 80 % (Standard)?\nDie BMF-Berechnung bleibt erhalten, du kannst sie wieder übernehmen.')) return;
      // Wert zurücksetzen
      gebAntEl.value = '80,00';
      gebAntEl.classList.remove('from-bmf-v292');
      gebAntEl.style.background = '';
      gebAntEl.style.borderColor = '';
      gebAntEl.title = '';
      // Badge entfernen
      var label = gebAntEl.closest('.f') && gebAntEl.closest('.f').querySelector('label');
      if (label) {
        var badge = label.querySelector('.v292-bmf-badge');
        if (badge) badge.remove();
      }
      // Reset-Button selbst entfernen
      btn.remove();
      // calc() triggern
      gebAntEl.dispatchEvent(new Event('input', { bubbles: true }));
      if (typeof window.calc === 'function') window.calc();
      if (typeof toast === 'function') toast('↺ Gebäudeanteil zurückgesetzt auf 80 %');
    };
    wrap.appendChild(btn);
  }

  function _currentObjectIdSafe(){
    try {
      if (typeof _currentObjectId === 'function') return _currentObjectId();
    } catch(e) {}
    return null;
  }

  // ─── Hook in openBMFModal: V292-Init nach Lazy-Load ─────────────────
  // Wir wrappen die bestehende openBMFModal-Funktion
  var _origOpenBMFModal = window.openBMFModal;
  window.openBMFModal = function(){
    if (typeof _origOpenBMFModal === 'function') {
      _origOpenBMFModal();
    }
    // Nach Lazy-Load: V292-Init + erster Pipeline-Call
    /* v3991 · F12: beim ersten Öffnen lädt das Fenster erst aus dem Netz. War es nach 100 ms noch nicht offen,
       fiel die Sofortsumme ganz aus und Schritt 1 zeigte den Stand des stillen Vorlaufs. Jetzt bis 3 s nachfassen. */
    var _v3991Versuch = 0;
    setTimeout(function _v3991Init(){
      var ov = document.getElementById('bmfOverlay');
      if (!ov || !ov.classList.contains('open')) { if (++_v3991Versuch < 30) setTimeout(_v3991Init, 100); return; }

      /* V292.6.2-flicker-fix: SOFORT V289-Banner ausblenden + V292-Skeleton
       * Vorher: User sah 3-4s das alte V289-Layout während Pipeline läuft.
       */
      var bannerInfo = document.querySelector('#p-ak .banner.info');
      if (bannerInfo) bannerInfo.style.display = 'none';

      /* v1499b: hier stand eine Platzhalterbox mit 'Pipeline berechnet...'
         und Punkten statt Zahlen. Sie ist ersatzlos weg - die Werte stehen
         sofort zur Verfuegung, es gibt nichts zu ueberbruecken. */
      /* v1499: Reiter 1 wird sofort aus den Feldern gefuellt. Die Pipeline
         laeuft NICHT mehr beim Oeffnen - sie fuettert Reiter 3 und 4, und die
         sind zu, solange keine Pflichtangabe fehlt. Angestossen wird sie beim
         Wechsel dorthin (switchPane in bmf-modal.js). Vorher standen beim
         Oeffnen zwei Backend-Rufe von je rund drei Sekunden an, fuer einen
         Reiter, der sie gar nicht braucht. */
      /* v3991 · F12: erst die Felder aus den Reitern holen, dann summieren. Der Abgleich (syncFromTabInvest) laeuft in
         openBMFModal 50 ms nach dem Laden des Fensters - beim ersten Laden kann das NACH diesen 100 ms sein. */
      try { if (typeof window.syncFromTabInvest === 'function') window.syncFromTabInvest(); } catch (e3991) {}
      try { _v292SofortSumme(); } catch (e) { console.warn('[v1499] Sofortsumme:', e.message); }

      // Event-Listener für Live-Berechnung bei Pane 2 GAA-Änderungen
      _attachLivePipelineListeners();
    }, 100);
  };

  /* v1499 · Marcel 21.09.2026: "wenn ich auf BMF-Rechner klicke dauert es
     extrem lange bis die Anschaffungskosten geladen sind."
     Gemessen: die Zahlen sind nach 1 ms da - aber der Reiter zeigte ein
     Skelett mit "Pipeline berechnet..." und Platzhalterpunkten, bis das
     Backend nach rund drei Sekunden antwortete. Und die Antwort enthaelt
     NICHTS, was der Browser nicht schon wuesste: Brutto-Kaufpreis, Inventar,
     Nebenkosten und Prognose-AK stehen alle als Felder im DOM (gegengeprueft
     an Rinteln: prognose_ak 738.300 = ak_total, nk_aufschluesselung = die
     vier ak_-Felder). Das Backend hat drei Sekunden lang nachgerechnet, was
     daneben schon stand.
     Also: die Box wird SOFORT aus den Feldern gefuellt. Die Pipeline
     ueberschreibt sie spaeter - und ist damit eine Gegenprobe statt einer
     Wartezeit. */
  function _v292SofortSumme(){
    var paneAk = document.getElementById('p-ak');
    if (!paneAk) return;
    /* v3991 · F12 Gesamt-Flow 22.11.2026: Schritt 1 zeigte beim ersten Öffnen nach einer Feldänderung 230.805 statt
       245.433 €. Gemessen: die Endzeile schreibt _dpInjectTreeHk (bmf-modal.js) aus ak_total.dataset.raw, und das
       setzt nur calcAk() - die lief 50 ms NACH dieser Summe (syncFromTabInvest plant sie per setTimeout). Die Endzeile
       rechnete also neuen Kaufpreis gegen die alte Summe des vorigen Öffnens. Erst die Summe des Fensters auffrischen. */
    try { if (typeof window.calcAk === 'function') window.calcAk(); } catch (e3991) {}
    function z(id){
      var el = document.getElementById(id);
      if (!el) return 0;
      var s = (el.value || el.textContent || '').toString();
      s = s.replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
      var v = parseFloat(s);
      return isNaN(v) ? 0 : v;
    }
    var kp       = z('ak_kp');
    var inv      = z('inv_kueche') + z('inv_moebel') + z('inv_geraete')
                 + z('inv_pv') + z('inv_stellplatz') + z('inv_sonst');
    if (!(inv > 0) && typeof window.dpInventarSumme === 'function') inv = window.dpInventarSumme();   /* v2269 */
    var grest    = z('ak_grest'), notar = z('ak_notar'), gba = z('ak_gba');
    var makler   = z('ak_makler'), jiSonst = z('ak_ji');
    var reise    = z('ak_fahrt') + z('ak_verpfl') + z('ak_hotel');
    var sonstige = z('ak_gutachten') + z('ak_anwalt') + z('ak_sonst');
    var nk       = grest + notar + gba + makler + jiSonst + reise + sonstige;
    var immoKp   = kp - inv;
    var ak       = immoKp + nk;
    if (!kp && !nk) return;   /* nichts zu zeigen - dann auch keine leere Box */

    var box = document.getElementById('v292_ak_summary');
    if (!box) {
      box = document.createElement('div');
      box.id = 'v292_ak_summary';
      box.className = 'v292-summary-box';
      paneAk.insertBefore(box, paneAk.firstChild);
    }
    box.innerHTML =
      '<div class="v292-summary-banner v292-compact">' +
        'Werte aus Tab Investition + Inventar-Detail-Box. Änderungen bitte dort.' +
      '</div>' +
      '<div class="v292-summary-grid v292-compact">' +
        '<div class="v292-row"><span>Brutto-Kaufpreis</span><span>' + _fmtEur(kp) + '</span></div>' +
        '<div class="v292-row v292-row-minus"><span>− Inventar (Detail-Box)</span><span>' + _fmtEur(inv) + '</span></div>' +
        '<div class="v292-row v292-row-result"><span><b>= Immobilien-KP</b> <span class="v292-arrow">→ Basis für BMF</span></span><span><b>' + _fmtEur(immoKp) + '</b></span></div>' +
        '<div class="v292-row v292-row-plus"><span>+ Nebenkosten</span><span>' + _fmtEur(nk) + '</span></div>' +
        '<div class="v292-nk-detail">' +
          /* v1504: dieselben Zeilen wie nach der Pipeline, auch mit null -
             eine Aufstellung, die beim Oeffnen kuerzer ist als zwei Sekunden
             spaeter, liest sich wie eine fehlende Tabelle. */
          '<div>├ Grunderwerbsteuer: <b>' + _fmtEur(grest) + '</b></div>' +
          '<div>├ Notar: <b>' + _fmtEur(notar) + '</b></div>' +
          '<div>├ Grundbuchamt: <b>' + _fmtEur(gba) + '</b></div>' +
          '<div>├ Makler: <b>' + _fmtEur(makler) + '</b></div>' +
          '<div>├ Sonstiges (ji_e): <b>' + _fmtEur(jiSonst) + '</b></div>' +
          (reise    > 0 ? '<div>├ Fahrtkosten: <b>' + _fmtEur(reise, 2) + '</b></div>' : '') +
          (sonstige > 0 ? '<div>└ Gutachten/Anwalt/Sonstiges: <b>' + _fmtEur(sonstige, 2) + '</b></div>' : '') +
        '</div>' +
        '<div class="v292-row v292-row-final"><span><b>= Prognose-AK</b> <span class="v292-arrow">→ Basis für AfA</span></span><span class="v292-final-value"><b>' + _fmtEur(ak) + '</b></span></div>' +
      '</div>';
    try { if (typeof window._dpInjectTreeHk === 'function') window._dpInjectTreeHk(); } catch (e3704) {}   /* v3704 */
  }
  window._v292SofortSumme = _v292SofortSumme;

  function _attachLivePipelineListeners(){
    // Verhindere doppeltes Anhängen
    if (window._v292ListenersAttached) return;
    window._v292ListenersAttached = true;

    // Pane 2: bei jeder GAA-Eingabe → debounced Pipeline-Call
    var gaaIds = ['bmf_brw', 'bmf_vm_low', 'bmf_vm_high', 'bmf_lzs', 'bmf_mea',
                  'bmf_wfl', 'bmf_gsfl', 'bmf_bj', 'bmf_datum', 'bmf_miete'];
    gaaIds.forEach(function(id){
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', window._v292Pipeline);
        el.addEventListener('change', window._v292Pipeline);
      }
    });
  }

  // ─── applyToTax-Override ─────────────────────────────────────────────
  // V289.2.5 applyToTax wird durch V292 ersetzt
  window.applyToTax = window._v292Apply;

  console.log('[v292] BMF-Modal-Refactor V292 geladen, Pipeline-basiert, 3 Varianten, Live-Debounced 500ms');

})();
