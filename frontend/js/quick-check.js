'use strict';
/* v405-bridge-backing ============================================================
   ROLLE DIESER DATEI (Stand QC-Integration Etappe B, v405):
   Diese Datei ist BRIDGE-BACKING-LOGIK fuer das iframe-QuickCheck
   (frontend/quickcheck-app.html / QcApp). Das iframe ist die AKTIVE QC-UI.
   Die fruehere Parent-QC-Oberflaeche ist seit v400 stillgelegt (Render-Block raus).

   OEFFENTLICH GENUTZTE API (NICHT entfernen - hat externe Aufrufer):
     - showQuickCheck(), closeQuickCheck(), qcCalc()   <- ui.js (enterQuickCheckMode)
     - qcSaveAsObject()                                 <- qc-bridge.js (_handleSave),
                                                           auto-save.js (Wrapper),
                                                           index.html (v236 Tab-Switch-Wrapper)
     - qcImportPdfTrigger()                             <- qc-bridge.js (_handleImportPdf)
   Die Bruecke (qc-bridge.js) kennt nur 2 iframe-Nachrichten: qc-save und qc-import-pdf.

   HINWEIS: Weitere qc*-Exporte (qcSetLtv, qcEkChanged, qcBewirtMode/Period, qcAiFillAll,
   qcHandlePhotos/qcDelPhoto, qcAiResearchInfo/qcCloseAiInfo/qcApplyAiMiete,
   qcImportFromUrl/qcRunUrlImport/qcCancelUrlImport, qcMieteAddUp, _qcSyncFromMain)
   stammen aus der alten Parent-UI und sind aktuell ohne externen Aufrufer. Sie werden
   beim Laden NICHT ausgefuehrt (nur definiert) und sind daher unkritisch. Entfernen ist
   ein optionaler spaeterer Aufraeumschritt (Etappe B2) - nur nach Einzel-Grep je Funktion.
   ============================================================================= */
/* ═══════════════════════════════════════════════════════════════════════════
   DealPilot V41 — Quick Check (komplett neu)

   Änderungen V41:
   - EINE zentrale "✨ Mit KI ausfüllen"-Aktion statt 3 Pro-Sektion-Buttons
   - Score-Visualisierung wie DS2 (Donut + 5 Mini-Bars)
   - Bilder-Upload (max 6) + automatisch aus PDF-Import
   - Bewirtschaftung: umlagefähig + nicht-umlagefähig (statt Instandhaltung+Verwaltung)
   - Quellen-Anzeige mit klickbarem Link
═══════════════════════════════════════════════════════════════════════════ */

(function() {

  var _qcImgs = [];

  // V197: PLZ-Bereiche → Bundesland-Mapping (vereinfacht, gängige Bereiche)
  // Quelle: Deutsche Post PLZ-Leitzonen-Konvention
  function _qcPlzToBundesland(plz) {
    if (!plz || !/^\d{5}$/.test(plz)) return null;
    var p = parseInt(plz, 10);
    // 01xxx-09xxx: SAC (Sachsen) — 01000-09999
    if (p <= 9999) return 'SAC';
    // 10xxx-14xxx: BLN (Berlin) + BRB
    if (p <= 14999) {
      if (p < 12000) return 'BLN';
      if (p < 13000) return 'BLN';
      if (p < 14000) return 'BLN';
      return 'BRB'; // 14xxx ist meist Brandenburg
    }
    // 15xxx-16xxx: BRB
    if (p <= 16999) return 'BRB';
    // 17xxx-19xxx: MVP (Mecklenburg-Vorpommern) — 17000-19999
    if (p <= 19999) return 'MVP';
    // 20xxx-22xxx: HAM (Hamburg) — 20000-22999
    if (p <= 22999) return 'HAM';
    // 23xxx-24xxx: SHL (Schleswig-Holstein)
    if (p <= 24999) return 'SHL';
    // 25xxx: SHL
    if (p <= 25999) return 'SHL';
    // 26xxx-29xxx: NDS (Niedersachsen) inkl. Bremen-Umland — 26000-29999
    if (p <= 29999) {
      // 28xxx ist Bremen
      if (p >= 28000 && p <= 28999) return 'BRE';
      return 'NDS';
    }
    // 30xxx-31xxx: NDS — 30000-31999
    if (p <= 31999) return 'NDS';
    // 32xxx-33xxx: NRW (Ostwestfalen-Lippe) — 32000-33999
    if (p <= 33999) return 'NRW';
    // 34xxx: HES (Nordhessen) — 34000-34999
    if (p <= 34999) return 'HES';
    // 35xxx: HES — 35000-35999
    if (p <= 35999) return 'HES';
    // 36xxx: HES/THÜ
    if (p <= 36999) return p < 36400 ? 'HES' : 'THÜ';
    // 37xxx-38xxx: NDS — 37000-38999
    if (p <= 38999) return 'NDS';
    // 39xxx: SAH (Sachsen-Anhalt) — 39000-39999
    if (p <= 39999) return 'SAH';
    // 40xxx-48xxx: NRW — 40000-48999
    if (p <= 48999) return 'NRW';
    // 49xxx: NDS
    if (p <= 49999) return 'NDS';
    // 50xxx-53xxx: NRW (Köln/Bonn) — 50000-53999
    if (p <= 53999) return 'NRW';
    // 54xxx: RLP — 54000-54999
    if (p <= 54999) return 'RLP';
    // 55xxx-56xxx: RLP
    if (p <= 56999) return 'RLP';
    // 57xxx: NRW (Siegen) — meistens NRW
    if (p <= 57999) return 'NRW';
    // 58xxx-59xxx: NRW
    if (p <= 59999) return 'NRW';
    // 60xxx-65xxx: HES (Frankfurt) — 60000-65999
    if (p <= 65999) return 'HES';
    // 66xxx: SLD (Saarland) + RLP
    if (p <= 66999) return p < 66500 ? 'SLD' : 'RLP';
    // 67xxx: RLP
    if (p <= 67999) return 'RLP';
    // 68xxx-69xxx: BAW (Baden-Württemberg) — 68000-69999
    if (p <= 69999) return 'BAW';
    // 70xxx-89xxx: BAW (Stuttgart) — 70000-79999 + BAY ab 80000
    if (p <= 79999) return 'BAW';
    // 80xxx-87xxx: BAY (Bayern)
    if (p <= 87999) return 'BAY';
    // 88xxx: BAW
    if (p <= 88999) return 'BAW';
    // 89xxx: BAW oder BAY (Ulm)
    if (p <= 89999) return 'BAW';
    // 90xxx-96xxx: BAY (Nürnberg, Bamberg)
    if (p <= 96999) return 'BAY';
    // 97xxx: BAY (Würzburg)
    if (p <= 97999) return 'BAY';
    // 98xxx-99xxx: THÜ (Thüringen)
    if (p <= 99999) return 'THÜ';
    return null;
  }

  // V197: Grunderwerbsteuer-Sätze nach Bundesland (Stand 2025)
  // Quelle: Finanzministerien der Länder
  var _qcGrEStByLand = {
    'BAW': 5.0,   // Baden-Württemberg
    'BAY': 3.5,   // Bayern (niedrigster Satz)
    'BLN': 6.0,   // Berlin
    'BRB': 6.5,   // Brandenburg
    'BRE': 5.5,   // Bremen (seit 01.07.2025; v2207)
    'HAM': 5.5,   // Hamburg
    'HES': 6.0,   // Hessen
    'MVP': 6.0,   // Mecklenburg-Vorpommern
    'NDS': 5.0,   // Niedersachsen
    'NRW': 6.5,   // Nordrhein-Westfalen (höchster Satz)
    'RLP': 5.0,   // Rheinland-Pfalz
    'SAA': 6.5,   // Saarland — Fix Code 'SLD' unten
    'SLD': 6.5,   // Saarland (alternativer Code)
    'SAC': 5.5,   // Sachsen
    'SAH': 5.0,   // Sachsen-Anhalt
    'SHL': 6.5,   // Schleswig-Holstein
    'THÜ': 5.0    // Thüringen (seit 01.01.2024; v2207)
  };

  // V197: KNK aus PLZ ermitteln — GrESt + Notar/Grundbuch (~1,5-2%) + Makler (~3,57%)
  function _qcKnkFromPlz(plz) {
    var land = _qcPlzToBundesland(plz);
    if (!land) return null;
    var grest = _qcGrEStByLand[land];
    if (typeof grest !== 'number') return null;
    var notar = 1.5;  // Notar + Grundbuch ~1,5%
    // Makler aus User-Settings holen, sonst default 3,57% (üblich Käuferanteil bei geteilten Provisionen)
    var makler = 3.57;
    try {
      var s = JSON.parse(localStorage.getItem('dp_user_settings') || '{}');
      if (s && typeof s.makler_kaufer_pct === 'number') makler = s.makler_kaufer_pct;
    } catch(e) {}
    return grest + notar + makler;
  }

  // V202: Save-Button-State updaten basierend auf Pflichtfeld-Liste
  function _updateQcSaveButton(missing) {
    var saveBtn = document.getElementById('qc-save-btn');
    if (!saveBtn) return;
    if (missing && missing.length > 0) {
      saveBtn.disabled = true;
      saveBtn.title = 'Pflichtfelder fehlen: ' + missing.join(', ');
      saveBtn.style.opacity = '0.5';
      saveBtn.style.cursor = 'not-allowed';
    } else {
      saveBtn.disabled = false;
      saveBtn.title = '';
      saveBtn.style.opacity = '';
      saveBtn.style.cursor = '';
    }
  }


  function showQuickCheck() {
    /* v400-slim-showqc: Der QuickCheck wird ueber die iframe-Seite (quickcheck-app.html)
       gerendert. Das frueher hier eingebettete Parent-Markup (alter QC) wurde nie angezeigt
       (Z.162 sprang immer ins iframe) und ist entfernt. Logik (qcCalc/qcSaveAsObject/
       qcImportPdfTrigger etc.) liegt ausserhalb dieser Funktion und bleibt unveraendert. */
    var host = document.getElementById('qc-tab-host');
    if (host && window.__qcMountIframe) { window.__qcMountIframe(host); return; }
    /* Fallback (sollte praktisch nie passieren: Bruecke fehlt) — nur Hinweis anzeigen. */
    if (host && host.dataset.rendered !== '1') {
      host.innerHTML = '<p class="hint" style="text-align:center;padding:60px 20px;color:var(--muted)">Quick-Check konnte nicht geladen werden (Bridge fehlt). Bitte Seite neu laden.</p>';
      host.dataset.rendered = '1';
    }
  }

  function closeQuickCheck() {
    // V53: Im Tab-Modus — nichts zu schließen, einfach ignorieren wenn Modal nicht da
    // V54: _qcImgs NICHT mehr löschen — Fotos sollen im QC bleiben bis User explizit auf "Zurücksetzen"
    var m = document.getElementById('qc-modal');
    if (m) m.remove();
  }

  /* v3006c · Erwerbsnebenkosten des Quick-Checks: Gesamtsatz qc_knk auf den Kaufpreis, die
     Grunderwerbsteuer darin aber nur auf den Kaufpreis OHNE ausgewiesenes Inventar (§ 2 GrEStG,
     DealKpis.grestBasis). Inventar kennt der Quick-Check nur aus dem Objekt (inv_kueche/moebl,
     wie die AfA seit v3006b); der GrESt-Satz kommt aus qc_knk_teile, sonst aus gest_p. Ohne
     Inventar rechnet alles wie bisher. */
  function _qcKnk(kp, knkP) {
    var pd = function (id) { var e = document.getElementById(id); return e ? (parseDe(e.value || '0') || 0) : 0; };
    var inv = Math.max(0, pd('inv_kueche'), pd('moebl'));
    var gestP = 0;
    var tt = String((document.getElementById('qc_knk_teile') || {}).value || '').split(';');
    if (tt.length === 5 && isFinite(+tt[0]) && tt[0] !== '') gestP = +tt[0]; else gestP = pd('gest_p');
    if (!(gestP > 0) || gestP > knkP) gestP = 0;
    var basis = (window.DealKpis && DealKpis.grestBasis) ? DealKpis.grestBasis(kp, inv) : Math.max(0, kp - inv);
    var grest = basis * gestP / 100;
    return { abs: kp * (knkP - gestP) / 100 + grest, grest: grest, inv: Math.min(kp, inv) };
  }

  /* ══ v3075 · ZULAESSIGES MIETPOTENZIAL FUER DEN SCORE ══════════════════
     Dieselbe Rechnung wie im Quick-Check-iframe (_qcMietpotenzial) und im Objekt
     (potenzial.js): js/mietpotenzial-kern.js. Die Liste der Landesverordnungen
     liegt bei potenzial.js (kappungDaten); ohne sie gilt das Gesetz (20 %). */
  function _qcMietPotPct(v, n, nkm) {
    try {
      var K = window.DpMietpotenzial;
      if (!K || !(nkm > 0)) return null;
      var D = (window.DpPotenzial && DpPotenzial.kappungDaten) ? DpPotenzial.kappungDaten() : null;
      var plz = String(v('qc_plz') || '').trim(), land = null;
      if (plz.length === 5 && window.DealPilotGrest && DealPilotGrest.forPlz) { var g = DealPilotGrest.forPlz(plz); land = (g && g.bundesland) || null; }
      var kapp = K.kappungAus(D, { land: land, ort: v('qc_ort') }, { eigen_pct: n('qc_kappung') });
      /* v3670 · Wohnungsmiete ohne Stellplatz/Kueche/Sonstiges, auch ohne eingetragene Grundmiete (wie _qcMietpotenzial) */
      var _zt = (n('qc_nkm_stp') || 0) + (n('qc_nkm_garage') || 0) + (n('qc_nkm_kueche') || 0) + (n('qc_nkm_sonst') || 0);
      var grund = n('qc_nkm_grund') > 0 ? Math.min(n('qc_nkm_grund'), nkm) : (nkm - _zt > 0 ? nkm - _zt : nkm);
      var lz = String(v('qc_mv_letzte') || '').trim(), m = /^(\d{1,2})[.\/](\d{4})$/.exec(lz) || null;
      var z = K.zulaessig({ ist: grund, wfl: n('qc_wfl'), vgl_qm: n('qc_vgl_qm') || null, kappung_pct: kapp.pct,
        letzte: m ? m[2] + '-' + String(+m[1]).padStart(2, '0') : (/^\d{4}-\d{2}/.test(lz) ? lz.slice(0, 7) : null) });
      return (z && z.grund && z.grund !== 'keine_miete' && z.grund !== 'vertrag') ? z.plus_pct : null;
    } catch (e) { return null; }
  }
  /* v3075 · versteckte Traeger fuer die neuen Quick-Check-Felder. qc-bridge.js schreibt
     jeden Eingabewert des iframes nach qc_<id> - aber nur, wo es das Feld gibt. Hier
     angelegt statt in qc-bridge.js, damit die Bruecke unberuehrt bleibt. */
  function _qcTraegerAnlegen() {
    ['qc_zustand', 'qc_san', 'qc_vgl_qm', 'qc_mv_letzte', 'qc_kappung'].forEach(function (id) {
      if (document.getElementById(id) || !document.body) return;
      var e = document.createElement('input'); e.type = 'hidden'; e.id = id; e.value = '';
      (document.getElementById('qc-carrier') || document.body).appendChild(e);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _qcTraegerAnlegen); else _qcTraegerAnlegen();

  function qcCalc() {
    function v(id) { var e = document.getElementById(id); return e ? e.value : ''; }
    function n(id) { return (typeof parseDe === 'function') ? parseDe(v(id)) : (parseFloat((v(id)||'').replace(',', '.')) || 0); }

    // V197: Adresse aus den 4 Einzelfeldern zusammenbauen (für Backward-Compat
    // mit Pfaden die qc_adresse erwarten)
    try {
      var parts = [];
      var str = v('qc_str'), hnr = v('qc_hnr'), plz = v('qc_plz'), ort = v('qc_ort');
      var strHnr = (str + (hnr ? ' ' + hnr : '')).trim();
      var plzOrt = ((plz || '') + ' ' + (ort || '')).trim();
      if (strHnr) parts.push(strHnr);
      if (plzOrt) parts.push(plzOrt);
      var combined = parts.join(', ');
      var hidden = document.getElementById('qc_adresse');
      if (hidden) hidden.value = combined;
    } catch(e) {}

    // V197: Bei PLZ-Eingabe → Kaufnebenkosten automatisch nach Bundesland setzen
    try {
      if (event && event.target && event.target.id === 'qc_plz') {
        var plzVal = (v('qc_plz') || '').trim();
        if (/^\d{5}$/.test(plzVal)) {
          /* qb-plz-ort: Ort aus PLZ ableiten (openPLZ, EU/DSGVO, kein Key). Nur fuellen wenn Ort leer. */
          try {
            var _ortF = document.getElementById('qc_ort');
            if (_ortF && !_ortF.value.trim() && !_ortF.dataset.userSet && window.__qbPlzOrtLast !== plzVal) {
              window.__qbPlzOrtLast = plzVal;
              fetch('https://openplzapi.org/de/Localities?postalCode=' + plzVal)
                .then(function(r){ return r.ok ? r.json() : null; })
                .then(function(arr){
                  if (arr && arr.length && arr[0] && arr[0].name) {
                    var of = document.getElementById('qc_ort');
                    if (of && !of.value.trim() && !of.dataset.userSet) {
                      of.value = arr[0].name;
                      try { of.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
                    }
                  }
                })
                .catch(function(){});
            }
          } catch (e) {}
          var knkField = document.getElementById('qc_knk');
          // Nur überschreiben wenn User nicht selbst was eingetragen hat
          if (knkField && !knkField.dataset.userSet) {
            var knk = _qcKnkFromPlz(plzVal);
            if (knk) {
              knkField.value = knk.toFixed(1).replace('.', ',');
              // Source-Annotation
              var parent2 = knkField.closest('.qc-field');
              if (parent2 && !parent2.querySelector('.qc-ai-src')) {
                var src = document.createElement('span');
                src.className = 'qc-ai-src';
                src.style.cssText = 'display:block;font-size:11px;color:#7A7370;margin-top:4px;font-style:italic';
                src.textContent = '📍 Aus PLZ → ' + knk.toFixed(1).replace('.', ',') + ' % (GrESt + Notar + Makler)';
                parent2.appendChild(src);
              }
            }
          }
        }
      }
    } catch(e) {}

    // V43: Wenn User in einem Feld tippt, AI-Set-Marker entfernen + User-Set markieren
    if (event && event.target && event.target.id) {
      var t = event.target;
      if (t.dataset) {
        delete t.dataset.aiSet;
        t.dataset.userSet = '1';
        // Source-Annotation entfernen wenn User überschreibt
        var parent = t.closest('.qc-field');
        if (parent) {
          var src = parent.querySelector('.qc-ai-src');
          if (src) src.remove();
        }
      }
    }

    // V62.3: Quick-Check Score = DealPilot Score (Tab Kennzahlen) — IMMER identisch.
    // Strategie: wenn Hauptfelder (#kp, #nkm) befüllt sind, nutze die — NICHT die QC-eigenen.
    // Das stellt sicher dass beide Scores nie auseinanderlaufen können.
    function _mainV(id) {
      var e = document.getElementById(id);
      if (!e) return 0;
      return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
    }

    // V63.24: KEIN Auto-Sync von QC → Hauptfeldern mehr.
    // Vorher: qcCalc rief _syncToMain auf, was qc_-Werte direkt in Hauptfelder schrieb.
    // Konsequenz: Workflow-Bar wurde nach PDF-Import VORZEITIG grün, weil die
    // Hauptfelder befüllt aussahen — obwohl der User das Objekt noch nicht gespeichert hatte.
    // Lösung: Sync passiert NUR beim expliziten "Als Objekt speichern" (qcSaveAsObject).
    // QC und Hauptobjekt sind unabhängig (siehe V63.23 Bug-1-Fix).

    // V63.17: KEIN calc() mehr aufrufen — das verursachte qcCalc → calc → qcCalc Endlos-Loop.
    // Bug 4 (DealScore updatet nicht im QC) wird später anders gelöst (z.B. nur DealScore.compute neu rufen,
    // ohne den ganzen calc() durchlauf zu triggern).

    // V63.23 KRITISCHER FIX (Score-Sprung Wurzel):
    // V62.3 las "kp = mainKp || n('qc_kp')" — d.h. wenn das Hauptfeld befüllt war, wurde
    // dieser Wert genommen statt der QC-Wert. Nach "Als Objekt speichern" sind die Hauptfelder
    // befüllt → QC zeigt plötzlich Werte aus dem Hauptobjekt (z.B. d1z=3.8 default statt qc_zins=3.5).
    // → Score springt.
    //
    // Lösung: QC liest IMMER NUR qc_-Werte. Die Hauptfelder sind die "Vollbild-Sicht",
    // der QC ist die "QC-Sicht". Beide sind unabhängig.
    var kp   = n('qc_kp');
    var nkm  = n('qc_nkm');
    var knkP = n('qc_knk') || 10.5;
    var nulRaw = n('qc_nul');
    var ulRaw  = n('qc_ul');
    var ek   = n('qc_ek');
    var zinsP = n('qc_zins') || n('qc_zinsen') || 3.8;
    var tilgP = n('qc_tilg') || 1.5;

    // V57: Auto-EK setzen wenn KP eingegeben wurde aber EK noch leer ist
    // V206: Auto-EK setzen oder aktualisieren wenn nicht user-/ai-gesetzt.
    // FIX: vorher griff der Block nur wenn EK-Feld leer war (!ekInp.value).
    // Problem: Beim Wechsel des Objekts (oder PDF-Import mit anderem KP) blieb
    // der alte EK-Wert stehen, weil das Feld nicht mehr leer war.
    // Jetzt: wenn EK weder userSet noch aiSet ist → ist es ein automatisch
    // berechneter Wert und darf bei KP/LTV-Änderung neu gerechnet werden.
    if (kp > 0) {
      var ekInp = document.getElementById('qc_ek');
      var isAuto = ekInp && ekInp.dataset.userSet !== '1' && ekInp.dataset.aiSet !== '1';
      if (ekInp && isAuto) {
        var activeBtn = document.querySelector('.qc-ltv-btn.active');
        var ltvDef = activeBtn ? parseInt(activeBtn.getAttribute('data-ltv')) : 100;
        var nkAbs = kp * (knkP / 100);
        var ekKpPart = kp * (1 - ltvDef / 100);
        var ekAuto = Math.round(ekKpPart + nkAbs);
        // Nur überschreiben wenn sich der berechnete Wert vom aktuellen Feld unterscheidet
        if (String(ekAuto) !== ekInp.value) {
          ekInp.value = String(ekAuto);
        }
        ek = ekAuto;
      }
    }

    var bewirtMode = v('qc_bewirt_mode') || 'hg';
    var bewirtPeriod = v('qc_bewirt_period') || 'y';     // V63.24: y=Jahr, m=Monat
    var nkmJahrTmp = nkm * 12;
    var nul, ul;
    if (bewirtMode === 'pct') {
      nul = nkmJahrTmp * (nulRaw / 100);
      ul  = nkmJahrTmp * (ulRaw / 100);
    } else if (bewirtMode === 'hg') {
      // V54: Hausgeld-Direkt-Modus
      var hgM = n('qc_hg');           // Hausgeld pro Monat
      var splitNul = n('qc_hg_split'); // % nicht-umlagefähig (Default 60)
      if (!splitNul) splitNul = 60;
      var hgY = hgM * 12;
      nul = hgY * splitNul / 100;
      ul  = hgY * (100 - splitNul) / 100;
    } else {
      // V63.24: Period-Toggle — wenn Monat, ×12 für Jahresberechnung
      if (bewirtPeriod === 'm') {
        nul = nulRaw * 12;
        ul  = ulRaw * 12;
      } else {
        nul = nulRaw;
        ul  = ulRaw;
      }
    }
    // V63.28: Echte User-BWK speichern BEVOR Defaults greifen — für NMR
    var nulOrig = nul || 0;
    var ulOrig  = ul || 0;
    /* ═══ v1898 · WARUM HIER KEIN `bwk_nul_st` MITGEHT ════════════════════
     *
     * Das Mietausfallwagnis gehoert in den Cashflow, nicht in die
     * Werbungskosten (§ 9 Abs. 1 Satz 1 EStG verlangt eine Aufwendung).
     * `DealKpis.compute()` nimmt dafuer seit v1898 ein optionales
     * `bwk_nul_st` — der Quick-Check gibt es NICHT mit, und das ist kein
     * Versehen:
     *
     * `nul` entsteht hier in drei Modi (% der NKM, Hausgeld-Split, direkt)
     * und ist in JEDEM davon EINE Zahl ohne benannten Mietausfall. Es gibt
     * nichts herauszurechnen. Eine Zahl aus einem anderen Formular davon
     * abzuziehen waere eine stille Verschiebung in einer Steuerzeile.
     *
     * GEMESSEN am 06.10.2026, und es aendert die Lage: von den Feldern, die
     * diese Funktion liest, existiert im ganzen Repo KEINES —
     * `qc_ul`, `qc_nul`, `qc_bewirt_mode`, `qc_bewirt_period`, `qc_hg`
     * stehen in keiner HTML-Datei, es gibt keinen Quick-Check-Reiter und
     * kein Quick-Check-iframe im Hauptdokument. Der Kommentar bei
     * `_qcSyncFromMain` sagt das seit Langem („unbenutzt im neuen UI"), und
     * `_qcSyncFromMain` selbst hat ausser seinem window-Export keinen
     * Aufrufer. Dieser Weg erreicht also keinen Nutzer.
     *
     *   > Ein Weg ohne Felder rechnet nicht falsch — er rechnet gar nicht.
     *     Hier etwas einzubauen, das sich nicht nachmessen laesst, waere
     *     teurer als die Luecke. */
    if (!nul && kp > 0) nul = kp * 0.01;
    if (!ul && nkm > 0) ul = nkm * 12 * 0.10;
    var nulReal = nulOrig;
    var ulReal  = ulOrig;
    var bwkReal = nulReal + ulReal;

    var scoreVal = document.getElementById('qc-score-value');
    var scoreTag = document.getElementById('qc-score-tag');
    var scoreCircle = document.getElementById('qc-score-circle');
    var scoreRing = document.getElementById('qc-score-ring');
    var evalBox = document.getElementById('qc-eval');

    // V207: Pflichtfeld-Check für plausible Score-Berechnung.
    // Marcels Pflichtfelder: PLZ, Ort, Wfl, KP, NKM, EK, Zinssatz, Tilgung, Hausgeld, NUL-Split.
    // V207 hat nur EINEN Bewirt-Mode (Hausgeld + Split) — kein qc_nul/qc_ul mehr.
    var pflichtFehlt = [];
    if (!v('qc_plz').trim())   pflichtFehlt.push('PLZ');
    if (!v('qc_ort').trim())   pflichtFehlt.push('Ort');
    if (!n('qc_wfl'))          pflichtFehlt.push('Wohnfläche');
    if (!kp)                   pflichtFehlt.push('Kaufpreis');
    if (!nkm)                  pflichtFehlt.push('Nettokaltmiete');
    if (!n('qc_ek'))           pflichtFehlt.push('Eigenkapital');
    if (!n('qc_zins'))         pflichtFehlt.push('Zinssatz');
    if (!n('qc_tilg'))         pflichtFehlt.push('Tilgung');
    if (!n('qc_hg'))           pflichtFehlt.push('Hausgeld');
    // qc_hg_split hat Default 22 — wird also nie leer sein, kein Check nötig

    // V207: Live-Preview der Aufschlüsselung anzeigen (auch wenn Pflicht-Check noch nicht durch)
    try {
      var hgM = n('qc_hg');
      var splitNul = n('qc_hg_split');
      var derivedBox = document.getElementById('qc-bewirt-derived-text');
      if (derivedBox) {
        if (hgM > 0 && splitNul > 0) {
          var hgY = hgM * 12;
          var nulY = Math.round(hgY * splitNul / 100);
          var ulY  = Math.round(hgY * (100 - splitNul) / 100);
          var pctNkm = nkm > 0 ? (hgY / (nkm * 12) * 100).toFixed(0) : '–';
          derivedBox.innerHTML =
            '<strong>' + hgY.toLocaleString('de-DE') + ' €/Jahr</strong> gesamt ' +
            '(' + pctNkm + '% der NKM) · ' +
            '<span style="color:#B8625C">nicht-umlagef.: ' + nulY.toLocaleString('de-DE') + ' €/Jahr</span> · ' +
            '<span style="color:#3FA56C">umlagef.: ' + ulY.toLocaleString('de-DE') + ' €/Jahr</span>';
        } else {
          derivedBox.textContent = 'Tragen Sie Hausgeld und NUL-Anteil ein …';
        }
      }
    } catch (e) { /* nicht kritisch */ }

    // Auch globalen Save-Button-State updaten
    _updateQcSaveButton(pflichtFehlt);

    if (pflichtFehlt.length > 0) {
      if (scoreVal) scoreVal.textContent = '–';
      if (scoreTag) scoreTag.textContent = 'Pflichtfelder fehlen';
      if (scoreCircle) scoreCircle.setAttribute('class', 'qc-score-circle-v41');
      if (scoreRing) scoreRing.setAttribute('stroke-dasharray', '0 314');
      _setQcCat('rendite', null);
      _setQcCat('cashflow', null);
      _setQcCat('sicherheit', null);
      _setQcCat('finanzierung', null);
      _setQcCat('bewirt', null);
      if (evalBox) {
        evalBox.innerHTML = '<div class="qc-eval-empty" style="padding:24px;text-align:center">' +
          '<div style="font-size:28px;margin-bottom:10px">📝</div>' +
          '<div style="font-weight:600;color:#2A2727;font-size:14px;margin-bottom:8px">Erst Pflichtfelder ausfüllen</div>' +
          '<div style="font-size:12.5px;color:#7A7370;line-height:1.6">' +
            'Für eine plausible Bewertung fehlen noch:<br><strong style="color:#B8625C">' +
            pflichtFehlt.join(', ') +
          '</strong></div>' +
          '<div style="font-size:11px;color:#9C9893;margin-top:10px;font-style:italic">' +
            'Der Quick-Check Score wird erst angezeigt, wenn alle Pflichtfelder befüllt sind.' +
          '</div>' +
        '</div>';
      }
      return;
    }

    if (!kp || !nkm) {
      if (scoreVal) scoreVal.textContent = '–';
      if (scoreTag) scoreTag.textContent = 'Kaufpreis + Miete fehlt';
      if (scoreCircle) scoreCircle.setAttribute('class', 'qc-score-circle-v41');
      if (scoreRing) scoreRing.setAttribute('stroke-dasharray', '0 314');
      _setQcCat('rendite', null);
      _setQcCat('cashflow', null);
      _setQcCat('sicherheit', null);
      _setQcCat('finanzierung', null);
      _setQcCat('bewirt', null);
      if (evalBox) evalBox.innerHTML = '<div class="qc-eval-empty">Sobald Kaufpreis und Nettokaltmiete eingetragen sind, siehst du eine erste Bewertung.</div>';
      return;
    }

    // ════════════════════════════════════════════════════════════════
    // V63.30 ZENTRALE BERECHNUNG via DealKpis.compute()
    // Identische Pipeline wie Tab Kennzahlen (calc.js) — beide rufen
    // dieselbe reine Funktion mit denselben Inputs.
    // ════════════════════════════════════════════════════════════════
    //
    // QC-Variablen-Mapping → DealKpis-Inputs:
    //   qc_nkm_grund   → nkm    (Grundmiete monatlich)
    //   stp+gar+kü+so  → ze     (Zusatzeinnahmen)
    //   uf = 0                  (Umlagen — gibt's im QC nicht)
    //   nulOrig+ulOrig → bwk_ul/bwk_nul  (echte User-BWK ohne QC-Defaults)
    //   knkAbs = kp×knkP/100    → nk     (Erwerbsnebenkosten)
    //   san=0, moebl=0          (im QC nicht separat)
    //   darlehen = gi − ek      → d1
    //   qc_zins                 → d1z (%)
    //   qc_tilg                 → d1t (%)

    var nkmGrundMon = n('qc_nkm_grund') || nkm; // Fallback: gesamte qc_nkm als Grundmiete
    var zeMon = (n('qc_nkm_stp') || 0) + (n('qc_nkm_garage') || 0) +
                (n('qc_nkm_kueche') || 0) + (n('qc_nkm_sonst') || 0);
    // Wenn qc_nkm_grund nicht existiert aber qc_nkm gefüllt: alles als Grundmiete behandeln
    if (!n('qc_nkm_grund') && nkm > 0) {
      nkmGrundMon = nkm;
      zeMon = 0;
    }
    var _knkQ = _qcKnk(kp, knkP);   /* v3006c */
    var knkAbs = _knkQ.abs;
    var gi = kp + knkAbs;
    var darlehen = Math.max(0, gi - ek);

    // V63.30: AfA + Grenzsteuersatz aus Hauptfeldern lesen (falls vorhanden) damit
    // QC und Tab Kennzahlen IDENTISCHE cf_ns/cf_m liefern. Im reinen QC-Modus (ohne
    // Hauptobjekt-Felder befüllt) bleiben afa=0, grenz=0 → Brutto-Cashflow = Netto-Cashflow.
    var afaQc = 0;
    var grenzQc = 0;
    try {
      var afaSatzEl = document.getElementById('afa_satz');
      var gebAntEl = document.getElementById('geb_ant');
      if (afaSatzEl && gebAntEl) {
        var afaSatz = parseDe(afaSatzEl.value || '2') || 2;
        var gebAnt = parseDe(gebAntEl.value || '0') || 0;
        /* v3006b · Bemessungsgrundlage sind die Gebaeude-ANSCHAFFUNGSKOSTEN mit den anteiligen
           Erwerbsnebenkosten, ohne Inventar - dieselbe Rechnung wie im Reiter Investition
           (DealKpis.gebaeudeAhk). Bis v3006a: kp x geb_ant, ohne Nebenkosten. */
        var _invQc = 0;
        var _invE1 = document.getElementById('inv_kueche'), _invE2 = document.getElementById('moebl');
        _invQc = Math.max(0, _invE1 ? (parseDe(_invE1.value || '0') || 0) : 0, _invE2 ? (parseDe(_invE2.value || '0') || 0) : 0);
        var _ahkQc = (window.DealKpis && DealKpis.gebaeudeAhk)
          ? DealKpis.gebaeudeAhk({ kp: kp, nk: knkAbs, nkNurImmo: _knkQ.grest, gebAntPct: gebAnt, inventar: _invQc }).gebAhk
          : (kp + knkAbs) * (gebAnt / 100);
        if (gebAnt > 0) afaQc = _ahkQc * (afaSatz / 100);
      }
      var grenzEl = document.getElementById('grenz');
      if (grenzEl) grenzQc = parseDe(grenzEl.value || '0') || 0;
    } catch(e) {}

    // V63.35.1: LTV-Bezug aus Haupt-Checkbox übernehmen (Konsistenz Quick-Check ↔ DealPilot Score)
    var _qc_ekInklNkLtv = false;   /* v3213 · W-16: Haken ek_inkl_nk entfernt (rechnete lockerer statt strenger) */
    // V63.36: SVW aus Hauptfeld übernehmen (für 3-stufige LTV-Logik)
    var _qc_svw = 0;
    var svwEl = document.getElementById('svwert');
    /* v3006 · parseDe statt parseFloat: „237.000" war hier 237 (Punkt als Komma). */
    if (svwEl) _qc_svw = parseDe(svwEl.value || '0') || 0;
    /* v3006 · Die Herkunft wie calc.js (v2996): Auswahl am Feld, sonst der Vermerk
       der Marktbericht-Uebernahme, sonst „eigene". Nur Gutachten und Bank tragen den
       LTV - bis v3005 nahm der Quick-Check jede Wertangabe. */
    var _qc_herk = null;
    if (_qc_svw > 0) {
      var _hEl = document.getElementById('svw_herkunft');
      if (_hEl && _hEl.value) _qc_herk = _hEl.value;
      else {
        try { var _hMb = window._dpSvHerkunftMb ? window._dpSvHerkunftMb() : null; if (_hMb) _qc_herk = _hMb.amtlich ? 'marktbericht' : 'indikation'; } catch (_eH) {}
        if (!_qc_herk) _qc_herk = 'eigene';
      }
    }
    /* v3006a · Keine Bankbewertung mehr daneben: seit v3003a steht sie als Herkunft
       „bank" an svwert (wertangabe.js), calc.js liest bankval nicht mehr. */
    var _qc_bank = 0;
    var kpis = (window.DealKpis && DealKpis.compute) ? DealKpis.compute({
      kp:      kp,
      nk:      knkAbs,
      san:     0,
      moebl:   0,
      nkm:     nkmGrundMon,
      ze:      zeMon,
      uf:      0,
      bwk_ul:  ulOrig  || 0,
      bwk_nul: nulOrig || 0,
      /* v1898: KEIN `bwk_nul_st` — Begruendung am Block oben. Ohne das Feld
         rechnet DealKpis die Steuerzeile gegen `bwk_nul`, also bitgleich zu
         vorher. */
      d1:      darlehen,
      d1z:     zinsP,
      d1t:     tilgP,
      ek:      ek,
      afa:     afaQc,
      grenz:   grenzQc,
      ekInklNkLtv: _qc_ekInklNkLtv,
      svw:     _qc_svw,
      svw_herkunft: _qc_herk,   /* v3006 */
      bankval: _qc_bank         /* v3006 */
    }) : null;

    // KPIs aus DealKpis übernehmen (gleicher Pfad wie Tab Kennzahlen)
    var bmr        = kpis ? kpis.bmy : 0;
    var nmr        = kpis ? kpis.nmy : 0;
    var ltvPct     = kpis ? kpis.ltv : 0;
    var dscr       = kpis ? kpis.dscr : 0;
    var zinsJahr   = kpis ? kpis.zins_j : 0;
    var tilgJahr   = kpis ? kpis.tilg_j : 0;
    var rateJahr   = kpis ? kpis.rate_j : 0;
    var cfOpJahr   = kpis ? kpis.cf_op : 0;
    var cfMon      = kpis ? kpis.cf_m : 0;             // ← geht in Score
    var cfBankerJahr = kpis ? kpis.cf_banker_j : 0;
    var cfBankerMon  = kpis ? kpis.cf_banker_m : 0;
    var ekr        = kpis ? kpis.ekr : 0;
    var nkmJahr    = kpis ? kpis.nkm_j : 0;
    // V63.35: Excel-Logik — NOI = NKM − NUL (UL durchlaufend)
    var noiJahr    = kpis ? (kpis.nkm_j - (kpis.bwk_cf || 0)) : 0;
    // bewirtPctNkm bleibt auf Brutto-BWK (Anzeige-Quote)
    var bewirtPctNkm = nkmJahr > 0 && kpis ? (kpis.bwk / nkmJahr * 100) : 0;

    function lerp(x, x1, x2, y1, y2) {
      if (x <= x1) return y1; if (x >= x2) return y2;
      return y1 + (x - x1) * (y2 - y1) / (x2 - x1);
    }

    // V63.22 KRITISCHER FIX (User-Bug "Score springt nach Save"):
    // V62.3 hatte einen Doppel-Pfad: bei vollen Hauptfeldern → DealScore.compute() (State.kpis),
    // sonst → computeFromKpis(qc-Werte). Das Problem: nach "Als Objekt speichern" sind die
    // Hauptfelder ausgefüllt → der QC zeigt plötzlich den State.kpis-Score (mit Default-KNK,
    // Hausgeld, Verwaltung, etc.) der HÖHER ist als der reine QC-Score.
    // → Score "springt" von z.B. 76 auf 87 nach Save + Tab-Wechsel.
    //
    // Lösung: QC zeigt IMMER den Score basierend auf den QC-Eingaben (computeFromKpis).
    // Der Vollbild-Score in Tab Kennzahlen ist eine eigene, präzisere Sicht — die beiden
    // dürfen sich unterscheiden, müssen aber jeweils stabil sein.
    var dsResult = null;
    var score, sRendite, sCashflow, sSicherheit, sFinanz, sBewirt;

    if (typeof window.DealScore !== 'undefined' && typeof window.DealScore.computeFromKpis === 'function') {
      try {
        var wpEstimate = kp * 0.05;
        dsResult = window.DealScore.computeFromKpis({
          kp: kp,
          cf_m: cfMon,
          nmy: nmr,
          ltv: ltvPct,
          dscr: dscr,
          wp_kpi: wpEstimate,
          /* v3075 · hier stand `mstg: 1.5` - der Bonus im Kern verlangt > 1,5 und kam
             nie. Jetzt die rechtlich zulaessige Steigerung der Bestandsmiete in drei
             Jahren (js/mietpotenzial-kern.js), dazu Zustand und Sanierung. */
          miet_potenzial_pct: _qcMietPotPct(v, n, nkm),
          zustand: v('qc_zustand') || null,
          san: n('qc_san') || 0,
          /* v2141: Marcel am 12.10.2026: "das mit dem score muss aber
             auch beim quickcheck passen und auch beim investor deal
             score. also in der gesamten app."

             Ohne Darlehen entfallen LTV und DSCR im Score, statt mit je
             50 von 100 zu Buche zu stehen. `d_total` ist die Summe
             beider Darlehen aus DealKpis; fehlt sie, rechnet der Kern
             wie bisher. */
          darlehen: (kpis && kpis.d_total != null && isFinite(kpis.d_total))
            ? kpis.d_total : null
        });
        score = dsResult.score;
        var bd = dsResult.breakdown || [];
        function _bdScore(key) {
          var b = bd.find(function(x){ return x.key === key; });
          return b ? Math.round(b.score) : 50;
        }
        sCashflow   = _bdScore('cashflow');
        sRendite    = _bdScore('rendite');
        sFinanz     = _bdScore('ltv');
        sSicherheit = _bdScore('risiko');
        sBewirt     = _bdScore('potenzial');
      } catch(e) {
        console.warn('[QC-Score V63.22] computeFromKpis failed, fallback:', e.message);
        dsResult = null;
      }
    }


    if (dsResult === null) {
      // Fallback (alte interne Formel)
      sRendite      = (bmr <= 3 ? 0 : bmr >= 7 ? 100 : lerp(bmr, 3, 7, 0, 100)) * 0.4 +
                      (nmr <= 1 ? 0 : nmr >= 5 ? 100 : lerp(nmr, 1, 5, 0, 100)) * 0.4 +
                      (ekr <= 0 ? 0 : ekr >= 12 ? 100 : lerp(ekr, 0, 12, 0, 100)) * 0.2;
      sCashflow     = cfMon <= -200 ? 0 : cfMon >= 300 ? 100 : lerp(cfMon, -200, 300, 0, 100);
      sSicherheit   = dscr <= 0.9 ? 0 : dscr >= 1.5 ? 100 : lerp(dscr, 0.9, 1.5, 0, 100);  // V317-dscr-15: 1.4->1.5, angeglichen an dealscore/pdf/portfolio
      sFinanz       = (ltvPct >= 100 ? 30 : ltvPct >= 90 ? 60 : ltvPct >= 80 ? 80 : 90);
      sBewirt       = bewirtPctNkm <= 18 ? 100 : bewirtPctNkm >= 40 ? 30 : lerp(bewirtPctNkm, 18, 40, 100, 30);
      score = Math.round(
        sRendite * 0.30 + sCashflow * 0.25 + sSicherheit * 0.20 +
        sFinanz * 0.15 + sBewirt * 0.10
      );
    }
    score = Math.max(0, Math.min(100, score));

    // V63.1: WICHTIG — Quick-Check zeigt den klassischen DealPilot Score
    // (Cashflow/Rendite/LTV/Risiko/Potenzial). Der bleibt IMMER sichtbar — nicht ab 70% gesperrt.
    // Die 70%-Sperre gilt NUR für den Investor Deal Score (DS2, 24 KPIs) im Tab Kennzahlen.

    var tag, cls, ringColor;
    var _k = (window.ScoreTier ? window.ScoreTier.classify(score) : (score>=85?'top':score>=70?'green':score>=50?'gold':'red'));
    /* v1861: Wort aus EINER Kette (score-tiers.js) */
    if (_k === 'top')        { tag = 'Sehr gut'; cls = 'ds-score-green-strong'; ringColor = '#10A65C'; }
    else if (_k === 'green') { tag = 'Gut';      cls = 'ds-score-green';        ringColor = '#2FBE6E'; }
    else if (_k === 'gold')  { tag = 'Solide';   cls = 'ds-score-gold';         ringColor = '#E5BD53'; }
    else                     { tag = (score >= 35 ? 'Schwach' : 'Kritisch'); cls = 'ds-score-red'; ringColor = '#D55B5B'; }
    if (window.ScoreTier && window.ScoreTier.stufe) tag = window.ScoreTier.stufe(score).wort;

    if (scoreVal) scoreVal.textContent = score;
    if (scoreTag) {
      scoreTag.textContent = tag.toUpperCase();
      scoreTag.style.color = ringColor;
    }
    var topDescAct = document.getElementById('qc-top-deal-desc');
    /* v1936: der Satz steht in js/qc-heuristik.js — damit der Telegram-Bot
       dieselbe Heuristik VOLLSTAENDIG ausgeben kann und nicht nur das
       Urteil. Wortlaut unveraendert. */
    if (topDescAct && window.QcHeuristik && QcHeuristik.stufensatz) {
      topDescAct.textContent = QcHeuristik.stufensatz(_k);
    }
    if (scoreRing) {
      var dash = (score / 100 * 327).toFixed(1);
      scoreRing.setAttribute('stroke-dasharray', dash + ' 327');
      scoreRing.setAttribute('stroke', ringColor);
    }
    var pill = document.getElementById('qc-score-pill');
    if (pill) {
      pill.textContent = tag;
      pill.style.color = ringColor;
      pill.style.borderColor = ringColor;
      pill.style.display = '';
    }
    var topIcon = document.getElementById('qc-top-deal-icon');
    if (topIcon && window.Icons && Icons.brain) topIcon.innerHTML = Icons.brain({ size: 22 });

    // V56: Berechnungs-Werte in den 7 KPI-Karten anzeigen (statt 1-Zeilen-Hint)
    /* ══ v2148 · DIE SKALA BEKOMMT EINEN LESER ══════════════════════════

       `kennzahlenAmpel()` liefert seit v2143 je Kennzahl ein Feld
       `skala` — bei der Bruttomietrendite den Satz „Ziel 3,5 % (A-Lage)
       erreicht = gruen · ab 75 % gelb · 130 % = volle Punktzahl".

       GEMESSEN am 12.10.2026: im ganzen Repo gab es dafuer NULL
       Verbraucher. `_setKpi` nahm drei Argumente und kannte das vierte
       nicht, also fiel die Begruendung still auf den Boden.

       > Eine Note ohne ihren Massstab ist nicht nachvollziehbar — und
       > genau deshalb war der Satz gebaut worden. Er stand nur nie
       > irgendwo.

       Er haengt jetzt als `title` an der Kachel: dort, wo auch die
       feste Skala steht, wenn kein Ziel gilt. Kein neues Element, kein
       Layout-Risiko. */
    function _setKpi(kpi, valText, ratioGood, skala) {
      var card = document.querySelector('.qc-score-kpi[data-kpi="' + kpi + '"]');
      if (!card) return;
      var v = card.querySelector('.qc-score-kpi-v');
      if (v) v.textContent = valText;
      if (skala) card.setAttribute('title', skala);
      card.classList.remove('qc-kpi-good', 'qc-kpi-mid', 'qc-kpi-bad');
      if (ratioGood == null) return;
      if (ratioGood >= 0.75) card.classList.add('qc-kpi-good');
      else if (ratioGood >= 0.4) card.classList.add('qc-kpi-mid');
      else card.classList.add('qc-kpi-bad');
    }

    /* ══ v2148 · DIE ZIELRENDITE GILT FUER DIE GANZE ANSICHT ════════════

       Bis v2147 stand die Ermittlung INNERHALB des `if (kp > 0 && nkm > 0)`
       darunter. Damit war sie fuer die Empfehlungsbox weiter unten nicht
       verlaesslich da: lief der else-Zweig, waren beide Namen
       `undefined`, und `zielKaufpreis()` rechnete still mit seinem
       Rueckfall von 6 % — in JEDER Lage dieselbe Zahl.

       > Gemessen: `_renderQcRecommendation()` (Z. 793) bekam weder
       > `zielBmr` noch `lageklasse`. Ein Nutzer mit A-Lage-Ziel 3,5 %
       > sah einen Zielpreis, der auf 6 % gerechnet war — rund 42 %
       > zu niedrig. Der Riegel griff also nicht als Riegel, sondern
       > als stiller Ersatz der Eingabe.

       Darum steht sie jetzt VOR dem `if` und gilt fuer alles darunter. */
    var _lk = null, _zielB = null;
    try {
      _lk = v('qc_lageklasse') || null;
      if (_lk && window.DealPilotLageProfil && DealPilotLageProfil.zielBmr) {
        _zielB = DealPilotLageProfil.zielBmr(_lk);
      }
    } catch (e) { _zielB = null; }

    if (kp > 0 && nkm > 0) {
      /* ── v1936 · WERTE UND AMPEL AUS DEM KERN ──────────────────────────
       * Die sieben Skalen standen hier als Zeichencode und waren fuer das
       * Backend unerreichbar — der Bot konnte die Kennzahlen nennen, aber
       * nicht sagen, WELCHE davon das Urteil traegt. Sie liegen jetzt
       * WOERTLICH in `js/qc-heuristik.js`. Die Ampelklassen bleiben hier:
       * sie sind Anzeige. */
      /* ══ v2143 · DIE LAGEKLASSE ALS MASSSTAB DER BRUTTOMIETRENDITE ══
         Marcel: "kann man das nicht an den Lage Klassen koppeln? … nur
         beruecksichtigen." Also auf die AMPEL, nicht auf den Score:
         dieselbe Wohnung behaelt fuer jeden Nutzer denselben Score.

         `zielBmr()` gibt null, wenn der Nutzer keine Klasse gewaehlt
         oder keine Zielrendite gesetzt hat - dann bleibt die feste
         Skala (3 % = 0 Pkt, 7 % = 100 Pkt). Das ist Marcels Riegel:
         ohne Eingabe wird nichts erfunden, sondern das Vorhandene
         genommen.

         v2148: die Ermittlung steht jetzt oberhalb dieses `if` — sie
         wird auch von der Empfehlungsbox gebraucht. */
      var _amp = (window.QcHeuristik && QcHeuristik.kennzahlenAmpel)
        ? QcHeuristik.kennzahlenAmpel({ bmr: bmr, nmr: nmr, ekr: ekr, cfMon: cfMon,
            dscr: dscr, ltv: ltvPct, bewirtPctNkm: bewirtPctNkm,
            zielBmr: _zielB, lageklasse: _lk }, null,
            /* v2240 · Alle Ampeln: die persoenlichen Mindest-Schwellen
               (DSCR, LTV, Cashflow) faerben auch diese drei Kacheln */
            window.DealPilotSchwellen ? DealPilotSchwellen.get() : null)
        : [];
      /* Die Ampelstufe wird in die Quote zurueckuebersetzt, die `_setKpi`
         erwartet — die Schwellen dort (>= 0,75 gruen, >= 0,40 gelb) sind
         dieselben, die der Kern anwendet. Zwei kleine Anzeigeunterschiede
         sind dabei bewusst in Kauf genommen und gemessen: der Kern setzt
         ein Leerzeichen vor das Prozentzeichen ("6,00 %" statt "6,00%")
         und gruppiert Tausender beim Cashflow ("+1.234 €" statt
         "+1234 €"). Beides ist richtiger als vorher; mehr aendert sich
         nicht. */
      var _ampQuote = { gruen: 1, gelb: 0.5, rot: 0 };
      _amp.forEach(function (k) {
        _setKpi(k.id, k.wert == null ? '—' : k.wert,
                k.ampel == null ? null : _ampQuote[k.ampel],
                k.skala);                       /* v2148: der Massstab geht mit */
      });
    } else {
      ['bmr','nmr','ekr','cf','dscr','ltv','bwk'].forEach(function(k){ _setKpi(k, '—', null); });
    }

    /* ── v1936 · DIE FUENF KATEGORIEN AUS DEM KERN ───────────────────────
     * Punkte, Wert und Rechenweg standen hier als Zeichencode. Sie liegen
     * jetzt in `js/qc-heuristik.js`, damit der Bot dieselbe Heuristik
     * VOLLSTAENDIG ausgeben kann. Die PUNKTE kommen weiterhin von
     * `DealScore.computeFromKpis()` und werden nur durchgereicht — hier
     * wird nichts nachgerechnet. */
    var _kat = (window.QcHeuristik && QcHeuristik.kategorien)
      ? QcHeuristik.kategorien(
          { bmr: bmr, nmr: nmr, ekr: ekr, cfMon: cfMon, dscr: dscr,
            ltv: ltvPct, bewirtPctNkm: bewirtPctNkm },
          { rendite: sRendite, cashflow: sCashflow, risiko: sSicherheit,
            ltv: sFinanz, potenzial: sBewirt })
      : [];
    var _katPunkte = { rendite: sRendite, cashflow: sCashflow, sicherheit: sSicherheit,
                       finanzierung: sFinanz, bewirt: sBewirt };
    _kat.forEach(function (k) {
      _setQcCat(k.id, Math.round(_katPunkte[k.id]), k.wert,
        'Berechnung ' + k.was + ' (' + Math.round(_katPunkte[k.id]) + '/100):\n• '
          + k.rechenweg.split(' · ').join('\n• '));
    });

    /* ── v1925 · DIE EINSCHAETZUNG KOMMT AUS EINEM KERN ──────────────────
     *
     * Hier standen die sieben Satzbausteine der Bewertungsbox im
     * Zeichencode. Fuer das Backend — und damit fuer den Telegram-Bot, der
     * dieselbe Einschaetzung aussprechen soll — waren sie unerreichbar.
     * Sie liegen jetzt in `js/qc-heuristik.js`, WOERTLICH unveraendert.
     *
     * KEIN RUECKFALL: fehlt das Modul, sagt die Box das. Eine zweite,
     * hier nachgebaute Einschaetzung waere eine zweite Meinung. */
    var msgs = (window.QcHeuristik && QcHeuristik.einschaetzung)
      ? QcHeuristik.einschaetzung({
          bmr: bmr, nmr: nmr, cfMon: cfMon, dscr: dscr,
          ekr: ekr, bewirtPctNkm: bewirtPctNkm
        })
      : ['Die Bewertung ist gerade nicht ladbar (js/qc-heuristik.js). Die Zahlen oben stimmen.'];

    if (evalBox) {
      evalBox.innerHTML = msgs.map(function(m) {
        return '<div class="qc-eval-line">• ' + m + '</div>';
      }).join('');
    }

    // V54: Kauf-Empfehlung — pragmatisch + handlungsorientiert
    /* v2148: `zielBmr` und `lageklasse` gehen mit. Ohne sie rechnete
       `zielKaufpreis()` mit ZIEL_BMR_RUECKFALL = 6 % statt mit der
       Zielrendite der Lage — in A-Lage (Ziel 3,5 %) ergab das einen
       Zielpreis, der rund 42 % zu niedrig lag. */
    _renderQcRecommendation({
      score: score, kp: kp, nkm: nkm, bmr: bmr, nmr: nmr, cfMon: cfMon,
      dscr: dscr, ltv: ltvPct, ekr: ekr,
      kd: kpis ? kpis.kd_dscr : 0, dscrBrutto: kpis ? kpis.dscr_brutto : 0,   /* v3031 */
      zielBmr: _zielB, lageklasse: _lk,
      /* v6100 · E1: im Bestand kein Kaufurteil und kein Zielkaufpreis, Hebel aus DpBestand.hebel() */
      bestand: (function () { try { return typeof window._dpPaIstBestand === 'function' && !!window._dpPaIstBestand(); } catch (e) { return false; } })(),
      hebel: (function () { try { return window.DpBestand && DpBestand.hebel && typeof window._dpPaIstBestand === 'function' && window._dpPaIstBestand() ? DpBestand.hebel() : []; } catch (e) { return []; } })()
    });

    // V63.23: Berechnungs-Info — zeigt was in den Score eingeht
    _renderQcCalcInfo({
      kp: kp,
      nkm: nkm,
      nkm_grund: n('qc_nkm_grund'),
      nkm_stp: n('qc_nkm_stp'),
      nkm_garage: n('qc_nkm_garage'),
      nkm_sonst: n('qc_nkm_sonst'),
      ek: ek,
      knkP: knkP,
      knk: kp * (knkP / 100),
      d1: Math.max(0, kp * (1 + knkP/100) - ek),
      zinsP: zinsP,
      tilgP: tilgP,
      cfMon: cfMon,
      bmr: bmr,
      nmr: nmr,
      ltvPct: ltvPct,
      dscr: dscr
    });
  }

  // V63.23: Info-Box "So setzt sich die Berechnung zusammen"
  function _renderQcCalcInfo(d) {
    var box = document.getElementById('qc-calc-info');
    var body = document.getElementById('qc-calc-info-body');
    if (!box || !body) return;
    if (!d.kp || !d.nkm) {
      box.style.display = 'none';
      return;
    }
    function fmt(v, suffix) {
      suffix = suffix || '';
      if (v == null || isNaN(v)) return '–';
      var s = Math.round(v).toLocaleString('de-DE');
      return s + suffix;
    }
    function fmtP(v) { return (v == null || isNaN(v)) ? '–' : v.toFixed(2).replace('.', ',') + ' %'; }
    function fmtR(v) { return (v == null || isNaN(v)) ? '–' : v.toFixed(2).replace('.', ','); }

    // NKM-Komponenten — wenn Komponenten eingegeben sind, zeige Summe
    var nkmSum = (d.nkm_grund || 0) + (d.nkm_stp || 0) + (d.nkm_garage || 0) + (d.nkm_sonst || 0);
    var nkmDetail = '';
    if (nkmSum > 0 && Math.abs(nkmSum - d.nkm) < 1) {
      var parts = [];
      if (d.nkm_grund)  parts.push(fmt(d.nkm_grund) + ' € Grund');
      if (d.nkm_stp)    parts.push(fmt(d.nkm_stp) + ' € Stp');
      if (d.nkm_garage) parts.push(fmt(d.nkm_garage) + ' € Garage');
      if (d.nkm_sonst)  parts.push(fmt(d.nkm_sonst) + ' € Sonst');
      nkmDetail = ' (' + parts.join(' + ') + ')';
    } else if (nkmSum > 0 && Math.abs(nkmSum - d.nkm) > 1) {
      nkmDetail = ' ⚠ Komponenten-Summe ' + fmt(nkmSum) + ' € weicht ab!';
    }

    body.innerHTML =
      '<div class="qc-calc-row"><span class="qc-calc-label">Kaufpreis:</span><span class="qc-calc-val">' + fmt(d.kp, ' €') + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">+ Kaufnebenkosten (' + fmtP(d.knkP) + '):</span><span class="qc-calc-val">' + fmt(d.knk, ' €') + '</span></div>' +
      '<div class="qc-calc-row qc-calc-row-strong"><span class="qc-calc-label">= Gesamtinvestition:</span><span class="qc-calc-val">' + fmt(d.kp + d.knk, ' €') + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">– Eigenkapital:</span><span class="qc-calc-val">' + fmt(d.ek, ' €') + '</span></div>' +
      '<div class="qc-calc-row qc-calc-row-strong"><span class="qc-calc-label">= Darlehen:</span><span class="qc-calc-val">' + fmt(d.d1, ' €') + ' @ ' + fmtP(d.zinsP) + ' / ' + fmtP(d.tilgP) + ' Tilg.</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">Nettokaltmiete (Mon):</span><span class="qc-calc-val">' + fmt(d.nkm, ' €') + nkmDetail + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">Bruttomietrendite:</span><span class="qc-calc-val">' + fmtP(d.bmr) + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">Nettomietrendite:</span><span class="qc-calc-val">' + fmtP(d.nmr) + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">Cashflow / Monat:</span><span class="qc-calc-val">' + fmt(d.cfMon, ' €') + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">DSCR:</span><span class="qc-calc-val">' + fmtR(d.dscr) + '</span></div>' +
      '<div class="qc-calc-row"><span class="qc-calc-label">LTV:</span><span class="qc-calc-val">' + fmtP(d.ltvPct) + '</span></div>';
    box.style.display = 'block';
  }

  /**
   * V54: Erzeugt eine Kauf-Empfehlung mit konkretem Handlungsvorschlag.
   * - Bei guter Lage: KAUF
   * - Bei mittlerer: VERHANDELN — und sagt bei welchem KP der Deal solide wird
   * - Bei schlechter: PASS — und bei welchem KP die Schmerzschwelle wäre
   */
  function _renderQcRecommendation(d) {
    var box = document.getElementById('qc-recommendation');
    var body = document.getElementById('qc-rec-body');
    if (!box || !body) return;

    // V63.2: Leerzustand — wenn weder KP noch NKM ist, Empfehlungsbox KOMPLETT verstecken.
    if (!d.kp || !d.nkm) {
      box.style.display = 'none';
      // V63.3: Auch Kennzahlen-Empfehlungsbox verstecken
      var kRec0 = document.getElementById('kennzahlen-qc-recommendation');
      if (kRec0) kRec0.style.display = 'none';
      return;
    }
    box.style.display = '';

    if (!isFinite(d.score)) {
      box.style.display = 'none';
      var kRec1 = document.getElementById('kennzahlen-qc-recommendation');
      if (kRec1) kRec1.style.display = 'none';
      return;
    }

    /* ── v1925 · DIE EMPFEHLUNG KOMMT AUS EINEM KERN ─────────────────────
     *
     * Hier standen die Schmerzschwellen-Rechnung (V63.25) und die vier
     * Urteile KAUFEN / VERHANDELN / KRITISCH / PASS samt ihren Texten.
     * Sie liegen jetzt WOERTLICH in `js/qc-heuristik.js` — damit der
     * Telegram-Bot dieselbe Empfehlung aussprechen kann, ohne sie
     * nachzubauen. Die Betonung des Kaufpreises ist Anzeige und bleibt
     * hier: `<strong>` im Browser, nackt im Chat.
     *
     * KEIN RUECKFALL auf eine eigene Empfehlung — fehlt das Modul, bleibt
     * die Box leer und sagt warum. */
    if (!(window.QcHeuristik && QcHeuristik.empfehlung)) {
      body.innerHTML = '<div class="qc-rec-text">Die Kaufempfehlung ist gerade nicht '
        + 'ladbar (js/qc-heuristik.js). Die Kennzahlen und der Score oben stimmen.</div>';
      return;
    }
    var _emp = QcHeuristik.empfehlung(d, function (s) { return '<strong>' + s + '</strong>'; });

    body.innerHTML =
      '<div class="qc-rec-verdict ' + _emp.farbklasse + '">' + _emp.verdict + '</div>' +
      '<div class="qc-rec-text">' + _emp.text + '</div>';

    // V63.8: Empfehlung NICHT mehr im Tab Kennzahlen spiegeln (User-Wunsch).
    // Die Empfehlung erscheint nur noch im Quick-Check selbst.
    var kennzahlenBox = document.getElementById('kennzahlen-qc-recommendation');
    if (kennzahlenBox) {
      kennzahlenBox.style.display = 'none';
      kennzahlenBox.innerHTML = '';
    }
  }

  function _fmtEur(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('de-DE') + ' €';
  }

  function _setQcCat(catId, score, valueText, details) {
    var box = document.getElementById('qc-cat-' + catId);
    if (!box) return;
    var bar = box.querySelector('.qc-cat-bar-fill') || box.querySelector('.ds2-metric-bar-fill');
    var val = box.querySelector('.qc-cat-v') || box.querySelector('.ds2-metric-score');
    var icoBox = box.querySelector('.ds2-metric-icon');

    if (score == null) {
      if (bar) bar.style.width = '0%';
      if (val) val.innerHTML = '<span class="qc-cat-num">–</span><span class="qc-cat-max">/100</span>';
      if (icoBox) { icoBox.style.color = '#9C9C9C'; icoBox.style.borderColor = '#9C9C9C40'; }
      box.classList.remove('qc-cat-green', 'qc-cat-gold', 'qc-cat-red');
      box.removeAttribute('title');
      return;
    }

    var color = score >= 75 ? '#2FBE6E' : score >= 50 ? '#E5BD53' : '#D55B5B';
    if (bar) {
      bar.style.width = score + '%';
      bar.style.background = color;
    }
    // V54: Score-Wert klar getrennt formatieren — große Zahl gold, "/100" klein/gedämpft
    if (val) {
      val.innerHTML = '<span class="qc-cat-num">' + score + '</span><span class="qc-cat-max">/100</span>';
    }
    // V54: Tooltip mit Berechnungsdetails (welche Werte fließen ein)
    if (details) {
      box.setAttribute('title', details);
    }
    if (icoBox) {
      icoBox.style.color = color;
      icoBox.style.borderColor = color + '40';
      // Icon nachladen falls Icons-Lib da ist
      if (!icoBox.querySelector('svg') && window.Icons) {
        var iconName = icoBox.getAttribute('data-qc-icon');
        if (iconName && Icons[iconName]) icoBox.innerHTML = Icons[iconName]({ size: 20 });
      }
    }
    box.classList.remove('qc-cat-green', 'qc-cat-gold', 'qc-cat-red');
    if (score >= 75) box.classList.add('qc-cat-green');
    else if (score >= 50) box.classList.add('qc-cat-gold');
    else box.classList.add('qc-cat-red');
    if (valueText) box.title = valueText;
  }

  function qcSetLtv(ltvPct) {
    function v(id) { var e = document.getElementById(id); return e ? e.value : ''; }
    function n(id) { return (typeof parseDe === 'function') ? parseDe(v(id)) : (parseFloat((v(id)||'').replace(',', '.')) || 0); }

    var kp = n('qc_kp');
    var knkP = n('qc_knk') || 10.5;

    document.querySelectorAll('.qc-ltv-btn').forEach(function(b) {
      b.classList.toggle('active', parseInt(b.getAttribute('data-ltv')) === ltvPct);
    });

    if (!kp) {
      var hint = document.getElementById('qc-ek-hint');
      if (hint) hint.textContent = 'Erst Kaufpreis eintragen';
      return;
    }

    // V43: Wenn EK-Feld bereits manuell oder per KI befüllt ist, nicht überschreiben.
    // Erkennbar an: Feld hat Wert UND data-user-set="1" oder data-ai-set="1"
    var inp = document.getElementById('qc_ek');
    if (inp && inp.value && (inp.dataset.userSet === '1' || inp.dataset.aiSet === '1')) {
      // User hat schon einen Wert eingetragen — bestätigen ob überschreiben
      if (!confirm('Eigenkapital ist bereits gesetzt (' + inp.value + ' €). Trotzdem überschreiben?')) {
        // Active-Button-Markierung zurück
        document.querySelectorAll('.qc-ltv-btn').forEach(function(b) { b.classList.remove('active'); });
        return;
      }
    }

    var nk = _qcKnk(kp, knkP).abs;   /* v3006c */
    var ekKp = kp * (1 - ltvPct / 100);
    var ek = ekKp + nk;
    if (inp) {
      inp.value = String(Math.round(ek));
      delete inp.dataset.userSet;
      delete inp.dataset.aiSet;
    }
    var hint2 = document.getElementById('qc-ek-hint');
    if (hint2) {
      if (ltvPct === 100) {
        hint2.innerHTML = '100% LTV: nur Nebenkosten ' + Math.round(nk).toLocaleString('de-DE') + ' € als EK';
      } else {
        hint2.innerHTML = ltvPct + '% LTV: ' + Math.round(ekKp).toLocaleString('de-DE') + ' € EK + ' + Math.round(nk).toLocaleString('de-DE') + ' € NK';
      }
    }
    qcCalc();
  }

  function qcEkChanged() {
    document.querySelectorAll('.qc-ltv-btn').forEach(function(b) { b.classList.remove('active'); });
    // V43: Markieren als user-gesetzt
    var ekInp = document.getElementById('qc_ek');
    if (ekInp) ekInp.dataset.userSet = '1';
    var hint = document.getElementById('qc-ek-hint');
    if (hint) hint.textContent = 'Manuell, LTV-Buttons setzen automatisch passenden Wert';
    qcCalc();
  }

  // V63.24: Monat/Jahr-Umschaltung für EUR-Modus
  function qcBewirtPeriod(period) {
    // 'y' = Jahr (Default), 'm' = Monat
    var hidden = document.getElementById('qc_bewirt_period');
    var btnY = document.getElementById('qc-bewirt-period-y');
    var btnM = document.getElementById('qc-bewirt-period-m');
    var labels = document.querySelectorAll('.qc-bewirt-period-label');
    if (!hidden) return;
    var oldPeriod = hidden.value || 'y';
    if (oldPeriod === period) return;
    hidden.value = period;
    if (btnY && btnM) {
      btnY.classList.toggle('active', period === 'y');
      btnM.classList.toggle('active', period === 'm');
    }
    labels.forEach(function(el) { el.textContent = (period === 'm' ? 'Monat' : 'Jahr'); });
    // Werte umrechnen wenn schon befüllt
    function _val(id) {
      var e = document.getElementById(id);
      if (!e) return 0;
      return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
    }
    var nul = _val('qc_nul');
    var ul  = _val('qc_ul');
    var nulInp = document.getElementById('qc_nul');
    var ulInp  = document.getElementById('qc_ul');
    if (period === 'm' && oldPeriod === 'y') {
      // Jahr → Monat
      if (nulInp && nul) nulInp.value = String(Math.round(nul / 12));
      if (ulInp  && ul)  ulInp.value  = String(Math.round(ul / 12));
    } else if (period === 'y' && oldPeriod === 'm') {
      // Monat → Jahr
      if (nulInp && nul) nulInp.value = String(Math.round(nul * 12));
      if (ulInp  && ul)  ulInp.value  = String(Math.round(ul * 12));
    }
    if (typeof qcCalc === 'function') qcCalc();
  }
  window.qcBewirtPeriod = qcBewirtPeriod;

  // V207: qcBewirtMode war für Modi-Picker — Picker ist raus, Mode ist immer 'hg'.
  // Funktion bleibt als No-Op für alte Saves / externe Code-Pfade (no-throw).
  function qcBewirtMode(mode) {
    // No-Op — Modi-Picker wurde in V207 entfernt.
    // Sicherheitshalber Mode-Feld auf 'hg' setzen falls jemand was anderes versucht.
    var modeInp = document.getElementById('qc_bewirt_mode');
    if (modeInp) modeInp.value = 'hg';
    if (typeof qcCalc === 'function') qcCalc();
  }

  async function qcAiFillAll() {
    function v(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
    function n(id) { return (typeof parseDe === 'function') ? parseDe(v(id)) : (parseFloat((v(id)||'').replace(',', '.')) || 0); }

    var ctx = {
      adresse: v('qc_adresse'),
      ort: '',
      kaufpreis: n('qc_kp'),
      wohnflaeche: n('qc_wfl'),
      baujahr: parseInt(v('qc_bj')) || 0
    };
    if (ctx.adresse) {
      var m = ctx.adresse.match(/(\d{5})\s+(.+?)(?:[,;]|$)/);
      if (m) ctx.ort = m[2].trim();
      else {
        var p = ctx.adresse.split(',');
        if (p.length >= 2) ctx.ort = p[p.length - 1].replace(/\d{5}/, '').trim();
      }
    }
    if (!ctx.ort && !ctx.adresse) {
      if (typeof toast === 'function') toast('⚠ Bitte zuerst Adresse oder PLZ+Ort eintragen.');
      return;
    }

    var btn = document.getElementById('qc-ai-fill-all');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span style="font-size:14px">⏳</span> KI recherchiert…'; }

    try {
      var groups = ['rent', 'mgmt', 'finance'];
      var results = await Promise.all(groups.map(function(g) {
        return fetch('/api/v1/ai/qc-suggest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + (localStorage.getItem('ji_token') || '')
          },
          body: JSON.stringify({ group: g, context: ctx, userApiKey: _userApiKey() })
        }).then(function(r) { return r.json().catch(function(){ return {}; }); });
      }));

      var combined = {};
      results.forEach(function(r) {
        if (r && r.suggestions) Object.assign(combined, r.suggestions);
      });

      // V44: Source-Sammlung statt Mini-Boxen pro Feld → in qc-ki-detail unter Donut
      var collected = [];

      if (combined.nettokaltmiete) {
        var inp = document.getElementById('qc_nkm');
        if (inp) { inp.value = String(Math.round(combined.nettokaltmiete.value)); inp.dataset.aiSet = '1'; }
        collected.push({ label: 'Nettokaltmiete', value: Math.round(combined.nettokaltmiete.value) + ' €/Mon', sugg: combined.nettokaltmiete });
      }
      if (combined.instandhaltung_pct || combined.verwaltung_pct) {
        qcBewirtMode('pct');
        var nulPct = ((combined.verwaltung_pct && combined.verwaltung_pct.value) || 4) +
                     ((combined.instandhaltung_pct && combined.instandhaltung_pct.value) || 8) + 2;
        var ulPct = 8;
        var nulInp = document.getElementById('qc_nul');
        var ulInp  = document.getElementById('qc_ul');
        if (nulInp) { nulInp.value = nulPct.toFixed(1).replace('.', ','); nulInp.dataset.aiSet = '1'; }
        if (ulInp)  { ulInp.value  = ulPct.toFixed(1).replace('.', ',');  ulInp.dataset.aiSet  = '1'; }
        if (combined.verwaltung_pct) collected.push({
          label: 'Bewirtschaftung (nicht umlagefähig)',
          value: nulPct.toFixed(1).replace('.', ',') + ' % NKM',
          sugg: combined.verwaltung_pct
        });
        if (combined.instandhaltung_pct) collected.push({
          label: 'Instandhaltung',
          value: combined.instandhaltung_pct.value.toFixed(1).replace('.', ',') + ' % NKM',
          sugg: combined.instandhaltung_pct
        });
      }
      if (combined.zinssatz) {
        var z = document.getElementById('qc_zins');
        if (z) { z.value = combined.zinssatz.value.toFixed(2).replace('.', ','); z.dataset.aiSet = '1'; }
        collected.push({ label: 'Zinssatz', value: combined.zinssatz.value.toFixed(2).replace('.', ',') + ' %', sugg: combined.zinssatz });
      }
      if (combined.tilgung) {
        var t = document.getElementById('qc_tilg');
        if (t) { t.value = combined.tilgung.value.toFixed(1).replace('.', ','); t.dataset.aiSet = '1'; }
        collected.push({ label: 'Tilgung', value: combined.tilgung.value.toFixed(1).replace('.', ',') + ' %', sugg: combined.tilgung });
      }
      _qcRenderKiDetail(collected);
      qcCalc();
      var nn = Object.keys(combined).length;
      if (typeof toast === 'function') toast('✓ KI hat ' + nn + ' Feld' + (nn===1?'':'er') + ' befüllt, Quellen unter dem Score');
    } catch (err) {
      if (typeof toast === 'function') toast('⚠ KI-Fehler: ' + (err.message || 'unbekannt'));
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<span style="font-size:14px">✨</span> Werte mit KI recherchieren'; }
    }
  }

  /**
   * V44: KI-Detail-Box rendern mit allen Quellen + Reasoning
   * (ersetzt die einzelnen Mini-Source-Boxen unter den Feldern)
   */
  function _qcRenderKiDetail(items) {
    var box = document.getElementById('qc-ki-detail');
    var body = document.getElementById('qc-ki-detail-body');
    if (!box || !body) return;
    if (!items || items.length === 0) { box.style.display = 'none'; return; }

    body.innerHTML = items.map(function(it) {
      var src = it.sugg && it.sugg.source ? it.sugg.source : 'KI-Recherche';
      var reasoning = it.sugg && it.sugg.reasoning ? it.sugg.reasoning : '';
      var srcHtml;
      if (typeof window._ds2RenderSourceLink === 'function') {
        srcHtml = window._ds2RenderSourceLink(src);
      } else {
        srcHtml = '<strong>' + _escHtmlQc(src) + '</strong>';
      }
      return '<div class="qc-ki-detail-row">' +
        '<div class="qc-ki-detail-label">' + _escHtmlQc(it.label) + '</div>' +
        '<div class="qc-ki-detail-value">' + _escHtmlQc(it.value) + '</div>' +
        '<div class="qc-ki-detail-src">' + srcHtml + (reasoning ? ' · <span class="qc-ki-detail-reason">' + _escHtmlQc(reasoning) + '</span>' : '') + '</div>' +
      '</div>';
    }).join('');
    box.style.display = '';
  }

  function _userApiKey() {
    try { return JSON.parse(localStorage.getItem('dp_user_settings') || '{}').openaiApiKey || ''; }
    catch(e) { return ''; }
  }

  function _qcShowMiniSrc(fieldId, sugg) {
    var inp = document.getElementById(fieldId);
    if (!inp) return;
    var parent = inp.closest('.qc-field') || inp.parentElement;
    if (!parent) return;
    var existing = parent.querySelector('.qc-ai-src');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.className = 'qc-ai-src';
    var src = sugg.source || 'KI-Recherche';
    var reasoning = sugg.reasoning || '';
    var srcHtml;
    if (typeof window._ds2RenderSourceLink === 'function') {
      srcHtml = window._ds2RenderSourceLink(src);
    } else {
      srcHtml = '<strong>' + _escHtmlQc(src) + '</strong>';
    }
    el.innerHTML = '<span class="qc-ai-src-icon">✨</span><span class="qc-ai-src-text">' + srcHtml + (reasoning ? ' · ' + _escHtmlQc(reasoning) : '') + '</span>';
    parent.appendChild(el);

    // V43: Wenn User das Feld manuell editiert → KI-Markierung + Source-Box entfernen
    // (sonst zeigt die Source eine Quelle die nicht mehr zum Wert passt)
    inp.dataset.aiSet = '1';
    inp.dataset.userTouched = '0';
    var aiValue = inp.value;
    var onUserEdit = function() {
      if (inp.value !== aiValue && inp.dataset.userTouched !== '1') {
        inp.dataset.userTouched = '1';
        inp.dataset.aiSet = '0';
        var box = parent.querySelector('.qc-ai-src');
        if (box) box.remove();
      }
    };
    inp.addEventListener('input', onUserEdit);
  }

  // V197: Schließt die KI-Info-Box
  function qcCloseAiInfo() {
    var box = document.getElementById('qc-ai-info-box');
    if (box) box.style.display = 'none';
  }

  // V197: KI-Recherche mit Quellen + Konfidenz-Score.
  // Holt Marktmiete (übernehmbar in qc_nkm) + Lage-Score + Bodenrichtwert
  // + Wertentwicklung (informativ, kein Feld). Bei Konfidenz < 60% wird
  // statt einem Wert ein "Nicht aussagekräftig"-Hinweis gezeigt.
  async function qcAiResearchInfo() {
    function v(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
    function n(id) { return (typeof parseDe === 'function') ? parseDe(v(id)) : (parseFloat((v(id)||'').replace(',', '.')) || 0); }

    var plz = v('qc_plz');
    var ort = v('qc_ort');
    var str = v('qc_str');
    var hnr = v('qc_hnr');

    if (!plz && !ort) {
      if (typeof toast === 'function') toast('⚠ Bitte zuerst PLZ + Ort eintragen.');
      return;
    }

    var ctx = {
      adresse: (str + (hnr ? ' ' + hnr : '') + (str || hnr ? ', ' : '') + plz + ' ' + ort).trim(),
      plz: plz,
      ort: ort,
      strasse: str,
      hausnr: hnr,
      kaufpreis: n('qc_kp'),
      wohnflaeche: n('qc_wfl'),
      baujahr: parseInt(v('qc_bj')) || 0,
      objektart: v('qc_objektart') || ''
    };

    var btn = document.getElementById('qc-ai-research-btn');
    var origBtnText = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span style="font-size:14px">⏳</span> KI recherchiert…';
    }

    // Info-Box öffnen mit Loading-State
    var box = document.getElementById('qc-ai-info-box');
    var content = document.getElementById('qc-ai-info-content');
    if (box) box.style.display = 'block';
    if (content) {
      content.innerHTML = '<div style="padding:20px;text-align:center;color:#7A7370">' +
        '<div style="font-size:24px;margin-bottom:8px">⏳</div>' +
        '<div>KI recherchiert Marktmiete, Lage-Score, Bodenrichtwert…</div>' +
        '<div style="font-size:12px;margin-top:6px;font-style:italic">Dauert ~5-15 Sekunden</div>' +
      '</div>';
    }

    try {
      // V199: Parallel alle 3 Groups holen (rent + mgmt + finance) für volle
      // Recherche inkl. Bewirtschaftungs-Annahme + Marktzins.
      var groups = ['rent', 'mgmt', 'finance'];
      var results = await Promise.all(groups.map(function(g) {
        return fetch('/api/v1/ai/qc-suggest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + (localStorage.getItem('ji_token') || '')
          },
          body: JSON.stringify({
            group: g,
            context: ctx,
            userApiKey: _userApiKey(),
            extra: g === 'rent' ? ['lage_score', 'bodenrichtwert', 'wertentwicklung'] : undefined
          })
        }).then(function(r) { return r.json().catch(function(){ return {}; }); });
      }));

      // Alle Suggestions zusammenführen
      var suggestions = {};
      results.forEach(function(r) {
        if (r && r.suggestions) Object.assign(suggestions, r.suggestions);
      });

      // V199: Source-Link-Helper — nutzt _ds2RenderSourceLink wenn verfügbar,
      // sonst plain text. Liefert renderbares HTML für die Source-Zeile.
      function _renderSrcLine(label, source) {
        if (!source) return '';
        var srcHtml;
        if (typeof window._ds2RenderSourceLink === 'function') {
          srcHtml = window._ds2RenderSourceLink(source);
        } else {
          srcHtml = _escHtmlQc(source);
        }
        return '<div class="qc-ai-result-source">' + label + ': ' + srcHtml + '</div>';
      }

      // V207: Bewirtschaftung übernehmen — single mode (Hausgeld + NUL-Split).
      // Backend liefert ab V207: hausgeld_pct (% NKM) + nul_pct (% vom HG).
      // Backward-Compat: instandhaltung_pct/verwaltung_pct werden alternativ akzeptiert.
      try {
        var hgSugg  = suggestions.hausgeld_pct;
        var nulSugg = suggestions.nul_pct;
        // Backward-Compat zu V206-Antwort
        var legacyNul = suggestions.instandhaltung_pct;
        var legacyUl  = suggestions.verwaltung_pct || suggestions.umlagefaehig_pct;

        console.log('[V207 bewirt] KI-Suggestions:', { hg: hgSugg, nul: nulSugg, legacyNul, legacyUl });

        var nkmMon = n('qc_nkm');
        if (nkmMon <= 0) {
          console.log('[V207 bewirt] qc_nkm leer/0, kann nichts berechnen');
        } else {
          // Werte ermitteln
          var hgPctVal, nulPctVal, quelle, isAi;

          if (hgSugg && hgSugg.value != null && nulSugg && nulSugg.value != null) {
            // V207 Backend
            hgPctVal  = Number(hgSugg.value);
            nulPctVal = Number(nulSugg.value);
            quelle = hgSugg.source || nulSugg.source || 'KI-Schätzung';
            isAi = true;
            console.log('[V207 bewirt] Aus V207-KI: HG=' + hgPctVal + '% NKM, NUL=' + nulPctVal + '% vom HG');
          } else if (legacyNul && legacyNul.value != null) {
            // V206-Backend-Antwort: instandhaltung_pct = % NKM (nicht-umlagef.)
            // → konvertieren: Gesamt-HG schätzen aus (NUL + UL), NUL-Anteil davon ableiten
            var legNul = Number(legacyNul.value);
            var legUl  = (legacyUl && legacyUl.value != null) ? Number(legacyUl.value) : 4.5;
            var totalPctNkm = legNul + legUl;
            hgPctVal = totalPctNkm;
            nulPctVal = totalPctNkm > 0 ? Math.round(legNul / totalPctNkm * 100) : 22;
            quelle = legacyNul.source || legacyUl?.source || 'KI-Schätzung (Legacy-Format)';
            isAi = true;
            console.log('[V207 bewirt] Legacy-V206-Format konvertiert: HG=' + hgPctVal + '%, NUL=' + nulPctVal + '%');
          } else {
            // Faustregel-Fallback
            hgPctVal  = 26;
            nulPctVal = 22;
            quelle = 'Faustregel IVD (Hausgeld 26% NKM · nicht-umlagef. 22% vom HG)';
            isAi = false;
            console.log('[V207 bewirt] Faustregel-Fallback: HG=26%, NUL=22%');
          }

          // In Felder schreiben (nur wenn nicht user-gesetzt)
          var hgInput = document.getElementById('qc_hg');
          var hgSplit = document.getElementById('qc_hg_split');
          var hgMon = Math.round(nkmMon * (hgPctVal / 100));

          if (hgInput && hgInput.dataset.userSet !== '1') {
            hgInput.value = String(hgMon);
            hgInput.dataset.aiSet = '1';
            try { hgInput.dispatchEvent(new Event('input', { bubbles: true })); } catch(e){}
          }
          if (hgSplit && hgSplit.dataset.userSet !== '1') {
            hgSplit.value = String(Math.round(nulPctVal));
            hgSplit.dataset.aiSet = '1';
            try { hgSplit.dispatchEvent(new Event('input', { bubbles: true })); } catch(e){}
          }

          // Source-Annotation
          if (hgInput) {
            var hgParent = hgInput.closest('.qc-field');
            if (hgParent) {
              var ex = hgParent.querySelector('.qc-ai-src');
              if (ex) ex.remove();
              var hgSrc = document.createElement('div');
              hgSrc.className = 'qc-ai-src';
              hgSrc.style.cssText = 'display:block;font-size:11px;color:#7A7370;margin-top:4px;font-style:italic';
              var lbl = isAi ? '✨ KI-Schätzung' : '📐 Faustregel';
              hgSrc.innerHTML = lbl + ' — ' +
                (typeof window._ds2RenderSourceLink === 'function' && isAi ?
                  window._ds2RenderSourceLink(quelle) : _escHtmlQc(quelle));
              hgParent.appendChild(hgSrc);
            }
          }
          console.log('[V207 bewirt] OK, HG=' + hgMon + '€/Mo (=' + hgPctVal + '% NKM), Split=' + nulPctVal + '%');

          // In KI-Info-Box eine Bewirt-Karte zeigen
          suggestions._bewirtCard = {
            hausgeld: hgMon, hgPct: hgPctVal, nulPct: nulPctVal,
            source: quelle, isAi: isAi
          };
        }
      } catch(e) { console.warn('[v207 bewirt-apply]', e); }

      // V199: Marktzinsen automatisch übernehmen
      try {
        var zins = suggestions.zinssatz || suggestions.zins;
        var zinsInput = document.getElementById('qc_zins');
        if (zins && zins.value && zinsInput && !zinsInput.dataset.userSet) {
          var zinsVal = Number(zins.value);
          if (zinsVal > 0 && zinsVal < 15) { // Sanity 0-15%
            zinsInput.value = zinsVal.toFixed(2).replace('.', ',');
            zinsInput.dataset.aiSet = '1';
            var zinsParent = zinsInput.closest('.qc-field');
            if (zinsParent && !zinsParent.querySelector('.qc-ai-src')) {
              var zinsSrc = document.createElement('span');
              zinsSrc.className = 'qc-ai-src';
              zinsSrc.style.cssText = 'display:block;font-size:11px;color:#7A7370;margin-top:4px;font-style:italic';
              zinsSrc.innerHTML = '✨ Marktzins, Quelle: ' +
                (typeof window._ds2RenderSourceLink === 'function' ?
                  window._ds2RenderSourceLink(zins.source || 'Interhyp') :
                  _escHtmlQc(zins.source || 'Interhyp'));
              zinsParent.appendChild(zinsSrc);
            }
          }
        }
      } catch(e) { console.warn('[v199 zins-apply]', e); }

      // V199: qcCalc triggern, damit Score-Anzeige + KPIs sich aktualisieren
      try { if (typeof qcCalc === 'function') qcCalc(); } catch(e){}

      // Konfidenz-Scores extrahieren (Backend liefert evtl. confidence 0-1)
      // Schwellwert: < 0.6 = nicht aussagekräftig
      var CONFIDENCE_THRESHOLD = 0.6;

      var html = '';

      // ────── 1) MARKTMIETE (übernehmbar) ─────────────────────────────
      var nkmSugg = suggestions.nettokaltmiete || suggestions.marktmiete;
      if (nkmSugg && nkmSugg.value) {
        var conf = typeof nkmSugg.confidence === 'number' ? nkmSugg.confidence : 0.7;
        var wfl = ctx.wohnflaeche || 0;
        var miePerSqm = wfl > 0 ? (nkmSugg.value / wfl) : null;
        if (conf >= CONFIDENCE_THRESHOLD) {
          html += '<div class="qc-ai-result-card">' +
            '<div class="qc-ai-result-head">' +
              '<span class="qc-ai-result-icon"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 9.5a4 4 0 1 0 0 5\"/><path d=\"M4 10h7\"/><path d=\"M4 14h7\"/></svg></span>' +
              '<span class="qc-ai-result-label">Marktmiete (NKM)</span>' +
              _renderConfBadge(conf) +
            '</div>' +
            '<div class="qc-ai-result-value">' +
              Math.round(nkmSugg.value).toLocaleString('de-DE') + ' € / Monat' +
              (miePerSqm ? ' <span class="qc-ai-result-sub">≈ ' + miePerSqm.toFixed(2).replace('.', ',') + ' €/m²</span>' : '') +
            '</div>' +
            _renderSrcLine('Quelle', nkmSugg.source) +
            (nkmSugg.reasoning ? '<div class="qc-ai-result-reasoning">' + _escHtmlQc(nkmSugg.reasoning) + '</div>' : '') +
            '<button type="button" class="btn btn-gold btn-sm qc-ai-apply" onclick="qcApplyAiMiete(' + Math.round(nkmSugg.value) + ')">' +
              '✓ In Mietfeld übernehmen' +
            '</button>' +
          '</div>';
        } else {
          html += _renderLowConfCard('Marktmiete', conf, nkmSugg.source);
        }
      }

      // ────── 2) LAGE-SCORE (informativ) ──────────────────────────────
      var lage = suggestions.lage_score || suggestions.lagescore;
      if (lage && lage.value != null) {
        var lconf = typeof lage.confidence === 'number' ? lage.confidence : 0.7;
        if (lconf >= CONFIDENCE_THRESHOLD) {
          var lageVal = Math.round(lage.value);
          var lageColor = lageVal >= 7 ? '#3FA56C' : lageVal >= 4 ? '#C9A84C' : '#B8625C';
          html += '<div class="qc-ai-result-card">' +
            '<div class="qc-ai-result-head">' +
              '<span class="qc-ai-result-icon"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/></svg></span>' +
              '<span class="qc-ai-result-label">Lage-Score</span>' +
              _renderConfBadge(lconf) +
            '</div>' +
            '<div class="qc-ai-result-value">' +
              '<span style="color:' + lageColor + '">' + lageVal + '</span>' +
              ' <span class="qc-ai-result-sub">/ 10</span>' +
            '</div>' +
            _renderSrcLine('Quelle', lage.source) +
            (lage.reasoning ? '<div class="qc-ai-result-reasoning">' + _escHtmlQc(lage.reasoning) + '</div>' : '') +
          '</div>';
        } else {
          html += _renderLowConfCard('Lage-Score', lconf, lage.source);
        }
      }

      // ────── 3) BODENRICHTWERT (informativ) ──────────────────────────
      var bw = suggestions.bodenrichtwert;
      if (bw && bw.value) {
        var bconf = typeof bw.confidence === 'number' ? bw.confidence : 0.7;
        if (bconf >= CONFIDENCE_THRESHOLD) {
          html += '<div class="qc-ai-result-card">' +
            '<div class="qc-ai-result-head">' +
              '<span class="qc-ai-result-icon"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3Z\"/><path d=\"M9 3v15\"/><path d=\"M15 6v15\"/></svg></span>' +
              '<span class="qc-ai-result-label">Bodenrichtwert</span>' +
              _renderConfBadge(bconf) +
            '</div>' +
            '<div class="qc-ai-result-value">' +
              Math.round(bw.value).toLocaleString('de-DE') + ' € / m²' +
            '</div>' +
            _renderSrcLine('Quelle', bw.source) +
            (bw.reasoning ? '<div class="qc-ai-result-reasoning">' + _escHtmlQc(bw.reasoning) + '</div>' : '') +
          '</div>';
        } else {
          html += _renderLowConfCard('Bodenrichtwert', bconf, bw.source);
        }
      }

      // ────── 4) WERTENTWICKLUNG-PROGNOSE (informativ) ────────────────
      var wert = suggestions.wertentwicklung || suggestions.wertentwicklung_prognose;
      if (wert && (wert.value != null || wert.text)) {
        var wconf = typeof wert.confidence === 'number' ? wert.confidence : 0.6;
        if (wconf >= CONFIDENCE_THRESHOLD) {
          var wertText = wert.text || (wert.value > 0 ? '+' + wert.value : wert.value) + ' % p.a.';
          html += '<div class="qc-ai-result-card">' +
            '<div class="qc-ai-result-head">' +
              '<span class="qc-ai-result-icon"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 17l6-6 4 4 8-8\"/><path d=\"M17 7h4v4\"/></svg></span>' +
              '<span class="qc-ai-result-label">Wertentwicklung-Prognose</span>' +
              _renderConfBadge(wconf) +
            '</div>' +
            '<div class="qc-ai-result-value">' + _escHtmlQc(wertText) + '</div>' +
            _renderSrcLine('Quelle', wert.source) +
            (wert.reasoning ? '<div class="qc-ai-result-reasoning">' + _escHtmlQc(wert.reasoning) + '</div>' : '') +
          '</div>';
        } else {
          html += _renderLowConfCard('Wertentwicklung-Prognose', wconf, wert.source);
        }
      }

      // V207: Bewirtschaftungs-Karte zeigen wenn übernommen
      var bewirtCard = suggestions._bewirtCard;
      if (bewirtCard) {
        var bIsFaust = !bewirtCard.isAi;
        var hgPctVisual  = bewirtCard.hgPct != null ? bewirtCard.hgPct : (bewirtCard.totalPct || 0);
        var nulPctVisual = bewirtCard.nulPct != null ? bewirtCard.nulPct : 22;
        html += '<div class="qc-ai-result-card">' +
          '<div class="qc-ai-result-head">' +
            '<span class="qc-ai-result-icon">' + (bIsFaust ? '<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m21.3 8.7-8.6 8.6-9.4-9.4 8.6-8.6 9.4 9.4Z\"/><path d=\"m7.5 10.5 2 2\"/><path d=\"m10.5 7.5 2 2\"/><path d=\"m13.5 13.5 2 2\"/></svg>' : '<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 10.5 12 3l9 7.5\"/><path d=\"M5 9.5V21h14V9.5\"/></svg>') + '</span>' +
            '<span class="qc-ai-result-label">Bewirtschaftung übernommen</span>' +
            (bIsFaust ?
              '<span class="qc-ai-conf-badge" style="background:#C9A84C20;color:#C9A84C;border:1px solid #C9A84C40">Faustregel</span>' :
              '<span class="qc-ai-conf-badge" style="background:#3FA56C20;color:#3FA56C;border:1px solid #3FA56C40">KI-Schätzung</span>') +
          '</div>' +
          '<div class="qc-ai-result-value">' +
            (bewirtCard.hausgeld || 0).toLocaleString('de-DE') + ' € / Monat' +
            ' <span class="qc-ai-result-sub">≈ ' + (Number(hgPctVisual)).toFixed(0) + ' % der NKM</span>' +
          '</div>' +
          '<div class="qc-ai-result-reasoning">' +
            'Davon nicht-umlagefähig: ' + Math.round(nulPctVisual) + ' % vom Hausgeld' +
            (bIsFaust ? ' · Faustregel: HG 26% NKM · NUL 22% vom HG' : '') +
          '</div>' +
          _renderSrcLine('Quelle', bewirtCard.source) +
        '</div>';
      }

      if (!html) {
        html = '<div style="padding:20px;text-align:center;color:#7A7370">' +
          '<div style="font-size:24px;margin-bottom:8px">⚠️</div>' +
          '<div>KI konnte keine verlässlichen Werte ermitteln.</div>' +
          '<div style="font-size:12px;margin-top:6px;font-style:italic">Bitte Adresse + Eckdaten prüfen oder Werte manuell eintragen.</div>' +
        '</div>';
      }

      if (content) content.innerHTML = html;

    } catch (err) {
      console.error('[qc-ai-research]', err);
      if (content) {
        content.innerHTML = '<div style="padding:20px;text-align:center;color:#B8625C">' +
          '<div style="font-size:24px;margin-bottom:8px">⚠️</div>' +
          '<div>Fehler bei der KI-Recherche</div>' +
          '<div style="font-size:12px;margin-top:6px">' + _escHtmlQc(err.message || 'Unbekannter Fehler') + '</div>' +
        '</div>';
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origBtnText;
      }
    }
  }

  // V197: Konfidenz-Badge (visualisiert 0-1 als Prozent + Farbe)
  function _renderConfBadge(conf) {
    var pct = Math.round(conf * 100);
    var color, label;
    if (pct >= 80) { color = '#3FA56C'; label = 'Hoch'; }
    else if (pct >= 60) { color = '#C9A84C'; label = 'Mittel'; }
    else { color = '#B8625C'; label = 'Niedrig'; }
    return '<span class="qc-ai-conf-badge" style="background:' + color + '20;color:' + color + ';border:1px solid ' + color + '40">' +
      'Konfidenz: ' + pct + ' % (' + label + ')' +
    '</span>';
  }

  // V197: "Nicht aussagekräftig"-Karte für Konfidenz < 60%
  function _renderLowConfCard(label, conf, source) {
    var pct = Math.round(conf * 100);
    return '<div class="qc-ai-result-card qc-ai-result-card-low">' +
      '<div class="qc-ai-result-head">' +
        '<span class="qc-ai-result-icon"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/><path d=\"M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z\"/></svg></span>' +
        '<span class="qc-ai-result-label">' + _escHtmlQc(label) + '</span>' +
        '<span class="qc-ai-conf-badge" style="background:#B8625C20;color:#B8625C;border:1px solid #B8625C40">' +
          'Konfidenz: ' + pct + ' %' +
        '</span>' +
      '</div>' +
      '<div class="qc-ai-result-value" style="color:#7A7370;font-style:italic;font-size:13px">' +
        'Nicht aussagekräftig, KI hat zu wenig verlässliche Datenpunkte.' +
      '</div>' +
      (source ? '<div class="qc-ai-result-source">' +
        (typeof window._ds2RenderSourceLink === 'function' ?
          window._ds2RenderSourceLink(source) : _escHtmlQc(source)) +
      '</div>' : '') +
    '</div>';
  }

  // V197: Übernimmt KI-Marktmiete in qc_nkm-Feld
  function qcApplyAiMiete(value) {
    var inp = document.getElementById('qc_nkm');
    if (!inp) return;
    inp.value = String(Math.round(value));
    inp.dataset.aiSet = '1';
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch(e){}
    if (typeof toast === 'function') toast('✓ Marktmiete übernommen');
    // Source-Annotation am Feld
    var parent = inp.closest('.qc-field');
    if (parent) {
      var existing = parent.querySelector('.qc-ai-src');
      if (existing) existing.remove();
      var el = document.createElement('div');
      el.className = 'qc-ai-src';
      el.innerHTML = '<span class="qc-ai-src-icon">✨</span><span class="qc-ai-src-text">Aus KI-Recherche übernommen</span>';
      parent.appendChild(el);
    }
  }

  function _escHtmlQc(s) {
    return ('' + (s == null ? '' : s)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function qcHandlePhotos(files) {
    Array.from(files).forEach(function(f) {
      if (_qcImgs.length >= 6) return;
      var r = new FileReader();
      r.onload = function(e) {
        _qcImgs.push({ src: e.target.result, name: f.name });
        _qcRenderPhotos();
      };
      r.readAsDataURL(f);
    });
    var inp = document.getElementById('qc-photos-inp');
    if (inp) inp.value = '';
  }

  function _qcRenderPhotos() {
    function _doRender() {
      var grid = document.getElementById('qc-photos-grid');
      if (!grid) return false;
      grid.innerHTML = _qcImgs.map(function(img, i) {
        return '<div class="qc-photo-thumb">' +
          '<img src="' + img.src + '" alt="">' +
          '<button type="button" class="qc-photo-del" onclick="qcDelPhoto(' + i + ')" title="Foto entfernen">×</button>' +
        '</div>';
      }).join('');
      console.log('[QC] qc-photos-grid mit', _qcImgs.length, 'Fotos befüllt');
      return true;
    }
    // V61: Robust — sofort + 50ms + 200ms + 500ms versuchen
    if (_doRender()) return;
    setTimeout(function() { if (!_doRender()) {
      setTimeout(function() { if (!_doRender()) {
        setTimeout(_doRender, 500);
      } }, 200);
    } }, 50);
  }

  function qcDelPhoto(i) {
    _qcImgs.splice(i, 1);
    _qcRenderPhotos();
  }

  function qcSaveAsObject() {
    function v(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
    function n(id) { return (typeof parseDe === 'function') ? parseDe(v(id)) : (parseFloat((v(id)||'').replace(',', '.')) || 0); }

    // V63.9 KRITISCHER FIX: Erst ALLE qc_-Werte in einen Snapshot sammeln,
    // BEVOR newObj() die Felder leert. Dann den Snapshot zurück in die Hauptfelder schreiben.
    var snapshot = {
      // Pflichtfelder
      kp:           n('qc_kp'),
      nkm:          n('qc_nkm'),
      // Adresse
      adresse:      v('qc_adresse'),
      // Mieteinnahmen-Komponenten (V63.24: nkm_kueche dazu)
      nkm_grund:    n('qc_nkm_grund'),
      nkm_stp:      n('qc_nkm_stp'),
      nkm_garage:   n('qc_nkm_garage'),    // Backwards-Compat
      nkm_kueche:   n('qc_nkm_kueche'),
      nkm_sonst:    n('qc_nkm_sonst'),
      // Objektdaten
      wfl:          n('qc_wfl'),
      bj:           n('qc_bj'),
      ek:           n('qc_ek'),
      knk_pct:      n('qc_knk'),
      d1z:          n('qc_zins') || n('qc_zinsen'),
      d1t:          n('qc_tilg'),
      // Optional
      objektart:    v('qc_objektart'),
      einheiten:    n('qc_einheiten'),   /* D4 · Wohnungen aus dem Quick-Check (ZFH/DHH/EFH/MFH) */
      energieklasse:v('qc_energieklasse'),
      /* v1958: die Lageklasse aus dem Quick-Check. Der versteckte
         Traeger `qc_lageklasse` kommt aus qc-bridge.js (v1956). */
      lageklasse:   v('qc_lageklasse'),
      zimmer:       v('qc_zimmer'),
      stellplatz:   v('qc_stellplatz'),
      bewirt_mode:  v('qc_bewirt_mode') || 'hg',
      bewirt_period: v('qc_bewirt_period') || 'y',     // V63.24
      nul_raw:      n('qc_nul'),
      ul_raw:       n('qc_ul'),
      /* v3075 · Zustand, Sanierung, Vergleichsmiete, letzte Erhoehung aus dem Quick-Check */
      zustand:      v('qc_zustand'),
      san:          n('qc_san'),
      vgl_qm:       n('qc_vgl_qm'),
      mv_letzte:    v('qc_mv_letzte')
    };

    if (!snapshot.kp || !snapshot.nkm) {
      if (typeof toast === 'function') toast('⚠ Kaufpreis und Nettokaltmiete sind Pflichtfelder.');
      return;
    }

    // V202: Vollständige Pflichtfeld-Validierung (Marcels Liste)
    // WICHTIG: Wir prüfen den ROHEN Feld-Wert über n(), das gibt 0 zurück wenn leer.
    // snapshot.d1z hat schon den Fallback eingebaut — daher hier nochmal direkt prüfen.
    var saveFehlt = [];
    if (!v('qc_plz').trim()) saveFehlt.push('PLZ');
    if (!v('qc_ort').trim()) saveFehlt.push('Ort');
    if (!n('qc_wfl'))        saveFehlt.push('Wohnfläche');
    if (!n('qc_ek'))         saveFehlt.push('Eigenkapital');
    if (!n('qc_zins'))       saveFehlt.push('Zinssatz');
    if (!n('qc_tilg'))       saveFehlt.push('Tilgung');
    if (!n('qc_hg'))         saveFehlt.push('Hausgeld');
    if (saveFehlt.length > 0) {
      var msg = '⚠ Bitte erst alle Pflichtfelder ausfüllen:\n\n' + saveFehlt.join(', ');
      if (typeof toast === 'function') {
        toast(msg);
      } else {
        alert(msg);
      }
      return;
    }

    // Adresse parsen
    var plz = '', ort = '', str = '', hnr = '';
    if (snapshot.adresse) {
      var parts = snapshot.adresse.split(',');
      if (parts.length >= 1) {
        var streetPart = parts[0].trim();
        var m = streetPart.match(/^(.+?)\s+(\d+\w*)$/);
        if (m) { str = m[1]; hnr = m[2]; } else { str = streetPart; }
      }
      if (parts.length >= 2) {
        var locPart = parts[1].trim();
        var m2 = locPart.match(/^(\d{5})\s+(.+)$/);
        if (m2) { plz = m2[1]; ort = m2[2]; } else { ort = locPart; }
      }
    }

    function set(id, val) { var e = document.getElementById(id); if (e) { e.value = val; } }

    // V63.9 KRITISCHER FIX: KEIN newObj() mehr aufrufen!
    // newObj() löscht alle DOM-Felder + setzt Defaults — das überschreibt unsere QC-Werte.
    // Stattdessen: nur die Hauptfelder befüllen, Werte bleiben in qc_-Feldern unangetastet.
    // Wenn der User noch nicht in einem aktiven Objekt war, bekommen wir trotzdem
    // eine gültige Objekt-Numerierung weil _currentObjSeq bereits gesetzt ist (Preview-Mode).

    // V63.9: Jetzt ALLE Werte aus Snapshot in Hauptfelder zurückschreiben
    if (str) set('str', str);
    if (hnr) set('hnr', hnr);
    if (plz) set('plz', plz);
    if (ort) set('ort', ort);
    set('kp',  String(snapshot.kp));
    // V63.24: NKM-Differenzierung
    // Tab Miete hat zwei Felder: nkm (Grundmiete) + ze (Zusatzeinnahmen).
    // Wenn Komponenten im QC ausgefüllt sind: nkm = nkm_grund, ze = stp+garage+kueche+sonst.
    // Sonst (Legacy) Gesamtbetrag in nkm und ze auf 0.
    var qcZusatz = (snapshot.nkm_stp || 0) + (snapshot.nkm_garage || 0) +
                   (snapshot.nkm_kueche || 0) + (snapshot.nkm_sonst || 0);
    /* v3670 · auf den Cent (Math.round machte aus 812,50 € Grundmiete 813 €) und mit Aufteilung:
       Stellplatz/Garage, Kueche, Sonstiges gehen in die Teile von ze (js/ze-aufteilung.js), ze = Summe.
       Ohne Grundmiete, aber mit Teilen: Wohnung = Gesamtmiete - Teile (bis v3669 stand dann die
       Gesamtmiete in nkm und ze blieb auf dem Wert des vorigen Objekts). */
    var _c2 = function (x) { return String(Math.round(x * 100) / 100).replace('.', ','); };
    var _qcStp = (snapshot.nkm_stp || 0) + (snapshot.nkm_garage || 0), _qcKue = snapshot.nkm_kueche || 0, _qcSon = snapshot.nkm_sonst || 0;
    var _qcWohn = snapshot.nkm_grund > 0 ? snapshot.nkm_grund : (qcZusatz > 0 && snapshot.nkm > qcZusatz ? snapshot.nkm - qcZusatz : null);
    if (_qcWohn > 0) {
      set('nkm', _c2(_qcWohn));
      if (qcZusatz > 0) set('ze', _c2(qcZusatz));
    } else {
      // Legacy: User hat nur Gesamtbetrag im qc_nkm
      set('nkm', String(snapshot.nkm));
    }
    set('ze_stp_monat', _qcWohn > 0 && _qcStp > 0 ? _c2(_qcStp) : '');
    set('ze_kueche_monat', _qcWohn > 0 && _qcKue > 0 ? _c2(_qcKue) : '');
    set('ze_sonst_monat', _qcWohn > 0 && _qcSon > 0 ? _c2(_qcSon) : '');
    try { if (window.DpZeAufteilung) window.DpZeAufteilung.zeichnen(); } catch (e) {}
    if (snapshot.wfl)  set('wfl', String(snapshot.wfl));
    if (snapshot.bj)   set('baujahr', String(snapshot.bj));
    /* v5600j · Baujahr vor 1925: AfA 2,5 % statt 2,0 % (afa-ui.js), auch bei der Übernahme aus dem Quick-Check */
    try { if (snapshot.bj && typeof window.afaAutoFertigstellung === 'function') window.afaAutoFertigstellung(); } catch (e) {}
    if (snapshot.zimmer) set('zimmer', String(snapshot.zimmer));   /* v1877a: der Snapshot trug die Zimmer, zurueckgeschrieben wurden sie nie (gemessen 05.10.2026) */
    if (snapshot.ek)   set('ek', String(snapshot.ek));
    if (snapshot.d1z)  set('d1z', String(snapshot.d1z));
    if (snapshot.d1t)  set('d1t', String(snapshot.d1t));
    if (snapshot.knk_pct) set('ji_p', String(snapshot.knk_pct));

    // V63.53: Quick-Check übernimmt standardmäßig Annuitätendarlehen-Default
    // + Auszahlungsdatum aus Kaufdatum (falls vorhanden, sonst aktueller Monat)
    var d1TypeEl = document.getElementById('d1_type');
    if (d1TypeEl && !d1TypeEl.value) {
      d1TypeEl.value = 'annuitaet';
      try { d1TypeEl.dispatchEvent(new Event('change', { bubbles: true })); } catch(_) {}
    }
    var d1AuszahlEl = document.getElementById('d1_auszahl');
    if (d1AuszahlEl && !d1AuszahlEl.value) {
      var kaufdat = (document.getElementById('kaufdat') || {}).value;
      if (kaufdat && /^\d{2}\.\d{2}\.\d{4}$/.test(kaufdat)) {
        // DD.MM.YYYY → MM.YYYY
        var kdParts = kaufdat.split('.');
        d1AuszahlEl.value = kdParts[1] + '.' + kdParts[2];
      } else {
        var nowD = new Date();
        var mm = String(nowD.getMonth() + 1).padStart(2, '0');
        d1AuszahlEl.value = mm + '.' + nowD.getFullYear();
      }
    }
    // Anschluss-Defaults: optimistische Werte falls noch leer
    var anschlZEl = document.getElementById('anschl_z');
    if (anschlZEl && (!anschlZEl.value || parseFloat(anschlZEl.value) === 0)) {
      anschlZEl.value = '5';
    }
    var anschlTEl = document.getElementById('anschl_t');
    if (anschlTEl && (!anschlTEl.value || parseFloat(anschlTEl.value) === 0)) {
      anschlTEl.value = '1';
    }

    // Darlehen aus EK + KP
    if (snapshot.ek && snapshot.kp) {
      /* v2272 · Hier stand kp x 1,105 - fest 10,5 % Nebenkosten. Seit v2261
         kommen die Saetze aus den Einstellungen (13,8 % mit Makler); Darlehen +
         Eigenkapital deckten die Gesamtinvestition dann nicht (Videoreihe Modul 02:
         198.900 gegen 204.786 EUR). Jetzt die Saetze des neuen Objekts, die
         Grunderwerbsteuer nach PLZ, wenn die Automatik an ist. */
      var _pz = function (id) { var e = document.getElementById(id); return e ? (parseDe(e.value) || 0) : 0; };
      var _gest = _pz('gest_p');
      try {
        var _IP = window.DealPilotInvestmentProfile, _G = window.DealPilotGrest;
        var _plz = String(snapshot.plz || ((document.getElementById('qc_plz') || {}).value) || '').trim();
        if (_G && _plz && !(_IP && _IP.get && _IP.get('grest_auto') === false)) {
          var _r = _G.forPlz(_plz); if (_r && isFinite(_r.rate)) _gest = Number(_r.rate);
        }
      } catch (e) {}
      /* v2546a · Marcel 21.10.2026: abgewaehlte Kaufnebenkosten (z. B. kein
         Makler) muessen ins Objekt durchgehen. Der Quick-Check schickt seine
         wirksamen Saetze (qc_knk_teile); liegen sie vor, bekommt das Objekt
         GENAU diese - sonst stuenden dort wieder 3,57 % Makler aus den
         Einstellungen, und das Darlehen deckte die Gesamtinvestition nicht. */
      try {
        var _tt = String((document.getElementById('qc_knk_teile') || {}).value || '').split(';');
        if (_tt.length === 5 && _tt.every(function (x) { return x !== '' && isFinite(+x); })) {
          var _fmtP = function (x) { return String(Math.round(+x * 100) / 100).replace('.', ','); };
          set('gest_p', _fmtP(_tt[0])); set('notar_p', _fmtP(_tt[1])); set('gba_p', _fmtP(_tt[2]));
          set('makler_p', _fmtP(_tt[3])); set('ji_p', _fmtP(_tt[4]));
          _gest = +_tt[0];
          try { ['gest', 'notar', 'gba', 'makler', 'ji'].forEach(function (k) { if (typeof window.syncCostPct === 'function') window.syncCostPct(k); }); } catch (e) {}
        }
      } catch (e) {}
      var _nkP = _pz('makler_p') + _pz('notar_p') + _pz('gba_p') + _pz('ji_p') + _gest;
      /* v3075 · die Sanierung gehoert zur Gesamtinvestition - wie im Quick-Check traegt das Darlehen sie, soweit das Eigenkapital es nicht tut */
      var darlehen = Math.max(0, snapshot.kp * (1 + _nkP / 100) + (snapshot.san > 0 ? snapshot.san : 0) - snapshot.ek);
      set('d1', String(Math.round(darlehen)));
    }

    // Objektart
    if (snapshot.objektart) {
      var sel = document.getElementById('objart');
      if (sel) {
        /* D3 · DHH und RH wurden hier zum EFH, obwohl das Objektformular beide führt; ZFH neu im Quick-Check */
        var lowMap = { 'ETW': 'ETW', 'EFH': 'EFH', 'ZFH': 'ZFH', 'MFH': 'MFH', 'DHH': 'DHH', 'RH': 'RH', 'Gewerbe': 'GEW' };
        var target = lowMap[snapshot.objektart] || snapshot.objektart;
        for (var oi = 0; oi < sel.options.length; oi++) {
          if (sel.options[oi].value === target || sel.options[oi].text === target) {
            sel.selectedIndex = oi; break;
          }
        }
        /* D4 · R4 · wie eine Wahl von Hand: objektart-felder.js blendet passend und belegt die Hausform vor (DHH → 2) */
        try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
        /* D4 · F3 · die Wohnungen gehen mit (vorher still verworfen: ZFH 5,95 im Quick-Check, 5,19 nach dem Übernehmen) */
        if (snapshot.einheiten > 0 && /^(MFH|ZFH|DHH|EFH)$/.test(target)) set('einheiten', String(Math.round(snapshot.einheiten)));
      }
    } else {
      // V63.31: Default ETW wenn der User keine Objektart gewählt hat
      // → sonst bleibt der Objekt-Tab im Workflow grau auch nach Save.
      var selDef = document.getElementById('objart');
      if (selDef && !selDef.value) {
        for (var oj = 0; oj < selDef.options.length; oj++) {
          if (selDef.options[oj].value === 'ETW') { selDef.selectedIndex = oj; break; }
        }
      }
    }
    if (snapshot.energieklasse) set('ds2_energie', snapshot.energieklasse.toUpperCase());

    /* ══ v1958 · DIE LAGEKLASSE WANDERT MIT ════════════════════════════
       Marcel: „wenn ich das Objekt speichere aus dem Quick-Check, muss es
       mit uebernommen werden in Tab Objekt."

       Nur A, B oder C werden uebernommen. Alles andere - auch ein
       Tippfehler aus einem Import - bleibt leer: eine Lageklasse zu RATEN
       waere genau das, was Marcel ausgeschlossen hat ("nur der Kunde
       waehlt"). Leer ist ein gueltiger Zustand, dann rechnet die
       Heuristik mit ihrem Rueckfall weiter. */
    if (snapshot.lageklasse) {
      var _lk = String(snapshot.lageklasse).trim().toUpperCase();
      if (_lk === 'A' || _lk === 'B' || _lk === 'C') set('lageklasse', _lk);
    }

    // Zimmer + Stellplatz in 'thesis'
    /* v3984 · F5: „3-Zimmer" stand vor der Investitionsthese der Unterlagen (Investment-PDF). Die Zimmer haben ein eigenes Feld
       (oben, v1877a) - in die These gehört nur ein Stellplatz-Text, den es als Zahl nicht gibt. */
    var notesParts = [];
    if (snapshot.stellplatz && !/^\d{1,3}$/.test(String(snapshot.stellplatz).trim())) notesParts.push('Stellplatz: ' + snapshot.stellplatz);
    /* v3349 · eine Anzahl (aus dem Import, z. B. „8 Außenstellplätze“) gehört ins Feld des Objekts */
    if (/^\d{1,3}$/.test(String(snapshot.stellplatz || '').trim()) && !v('stellpl_aussen')) set('stellpl_aussen', String(snapshot.stellplatz).trim());
    if (notesParts.length && !v('thesis')) {
      set('thesis', notesParts.join(' · '));
    }

    // V63.24 KOMPLETT NEU: Bewirtschaftungs-Sync
    // Tab Bewirtschaftung erwartet ALLE Werte in JÄHRLICHEN Beträgen.
    // QC-Modi:
    //   eur: qc_nul/qc_ul sind JÄHRLICH → 1:1 mappen
    //   pct: Anteile von NKM-Jahr → in € umrechnen, dann jährlich
    //   hg:  qc_hg ist MONATLICH → ×12 = Jahresbetrag → mit Split aufteilen
    // Ziel-Hauptfelder (alle JÄHRLICH):
    //   hg_ul       = umlagefähig (Hausgeld-Anteil)
    //   hg_nul      = nicht umlagefähig (Hausgeld-Anteil)
    //   mietausfall = kalk. Mietausfall (separater Bereich, nicht aus QC)
    //   nul_sonst   = Sonderverwaltung (Sammelfeld für Rest, nicht aus QC)
    //
    // Vorher (Bug): nul/12 wurde in nicht existierendes 'verwaltung'-Feld geschrieben.
    // ul/12 wurde in hg_ul (jährlich) geschrieben → ergab z.B. 138 statt 1660 €.

    var bewirtMode = snapshot.bewirt_mode;
    var nkmJahr = snapshot.nkm_grund > 0
                  ? snapshot.nkm_grund * 12       // Bei differenzierter NKM nur Grundmiete
                  : snapshot.nkm * 12;             // Legacy
    var nulY, ulY;       // Jahresbeträge

    if (bewirtMode === 'pct') {
      var nulPct = snapshot.nul_raw || 0;
      var ulPct  = snapshot.ul_raw || 0;
      nulY = nkmJahr * (nulPct / 100);
      ulY  = nkmJahr * (ulPct / 100);
    } else if (bewirtMode === 'hg') {
      // Hausgeld monatlich → Jahr → Split
      var hgM       = n('qc_hg');           // monatlich
      var splitNul  = n('qc_hg_split') || 60; // % nicht-umlagefähig
      var hgY       = hgM * 12;             // jährlich
      nulY = hgY * (splitNul / 100);
      ulY  = hgY * ((100 - splitNul) / 100);
    } else {
      // eur-Modus: Period-Toggle berücksichtigen
      var rawNul = snapshot.nul_raw || 0;
      var rawUl  = snapshot.ul_raw || 0;
      if (snapshot.bewirt_period === 'm') {
        nulY = rawNul * 12;
        ulY  = rawUl * 12;
      } else {
        nulY = rawNul;
        ulY  = rawUl;
      }
    }

    // V63.31: hg_ul und hg_nul IMMER setzen (auch wenn 0), damit der Workflow den
    // Bewirtschaftungs-Tab als ausgefüllt erkennt (Pflichtfeld 'hg_ul' im einfach-Modus).
    set('hg_ul',  String(Math.round(ulY  || 0)));
    // V187: auch in Miete-Tab #umlagef schreiben (Monatswert)
    if (ulY > 0) set('umlagef', (ulY / 12).toFixed(2).replace('.', ','));
    set('hg_nul', String(Math.round(nulY || 0)));
    // V63.31 KRITISCHER FIX: Alle anderen BWK-Felder müssen auf 0 gesetzt werden,
    // sonst summiert calc.js sie zu hg_ul/hg_nul dazu → andere BWK → andere NMR/Cashflow.
    // calc.js Z.545–547:
    //   ul  = hg_ul + grundsteuer + ul_sonst + kp1+kp2+kp3+kp4
    //   nul = hg_nul + eigen_r + mietausfall + nul_sonst
    // Wenn das vorherige Objekt grundsteuer=336 hatte, wird's bei neuem QC-Save nicht überschrieben.
    set('grundsteuer', '0');
    set('ul_sonst',    '0');
    set('eigen_r',     '0');
    set('mietausfall', '0');
    set('nul_sonst',   '0');
    set('weg_r',       '0');
    set('kp1',         '0');
    set('kp2',         '0');
    set('kp3',         '0');
    set('kp4',         '0');
    /* v5740 · Funktionscheck 02.12. Punkt 28: hier stand set('umlagef', '0') (V63.31) und löschte die Zeile oben (V187),
       die umlagef aus den umlagefähigen Kosten gesetzt hatte. Ergebnis: hg_ul 31.442 €/Jahr, „Umlagefähige Kosten / Monat 0“.
       umlagef ist seit v2484 nur die Warmmiete (nkm_j und der Cashflow lesen es nicht), also gilt dieselbe Zahl wie hg_ul. */
    set('umlagef', ulY > 0 ? (ulY / 12).toFixed(2).replace('.', ',') : '0');
    // V63.32 KRITISCHER FIX: san und moebl explizit auf 0 setzen.
    // calc.js Z.433: gi = kp + nk + san + moebl. Wenn san/moebl vom Demo-Datensatz
    // oder vorherigen Objekt befüllt sind, wird GI größer als im QC angezeigt → NMR/LTV stimmen nicht.
    /* v3075 · die Sanierungskosten aus dem Quick-Check gehen mit (Feld `san`, wie dort);
       ohne Angabe bleibt die 0 aus V63.32. */
    set('san',   snapshot.san > 0 ? String(Math.round(snapshot.san)) : '0');
    set('moebl', '0');
    /* v3075 · Zustand (dieselben Werte wie ds2_zustand), Vergleichsmiete (§ 558, Tab
       Investition) und letzte Mieterhoehung (Mietvertrag, Datumsfeld) */
    var _zOk = { neubau: 1, gut: 1, normal: 1, renovierungsbeduerftig: 1, stark_sanierungsbeduerftig: 1 };
    if (snapshot.zustand && _zOk[snapshot.zustand]) {
      set('ds2_zustand', snapshot.zustand);
      try { var _zs = document.getElementById('ds2_zustand'); if (_zs) _zs.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    }
    if (snapshot.vgl_qm > 0) set('zb_vgl_qm', snapshot.vgl_qm.toFixed(2).replace('.', ','));
    (function () {
      var s = String(snapshot.mv_letzte || '').trim(), m = /^(\d{1,2})[.\/](\d{4})$/.exec(s);
      var ym = m ? m[2] + '-' + String(+m[1]).padStart(2, '0') : (/^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : null);
      if (ym) set('mv_letzte_erhoehung', ym + '-01');
    })();
    // V63.32: ze (Zusatzeinnahmen) auf 0 wenn keine Komponenten — sonst Demo-Wert ze=90
    if (!qcZusatz) {
      set('ze', '0');
      ['ze_stp_monat', 'ze_kueche_monat', 'ze_sonst_monat'].forEach(function (k) { set(k, ''); });   /* v3670 */
      try { if (window.DpZeAufteilung) window.DpZeAufteilung.zeichnen(); } catch (e) {}
    }
    // V63.31: BWK-Modus auf 'detail' setzen damit hg_ul/hg_nul tatsächlich genutzt werden.
    // Wenn vorher ein Objekt im 'percent'-Modus war, bleibt window._bwkMode='percent' → hg_ul/hg_nul werden ignoriert!
    if (typeof window !== 'undefined') {
      window._bwkMode = 'detail';
      // Buttons im Bewirtschaftungs-Tab visuell auf "Detail" setzen falls vorhanden
      try {
        document.querySelectorAll('.bwk-mode-btn').forEach(function(b) {
          b.classList.toggle('active', b.getAttribute('data-mode') === 'detail');
        });
        var detailBlock = document.getElementById('bwk-detail-block');
        var pctBlock    = document.getElementById('bwk-percent-block');
        if (detailBlock) detailBlock.style.display = '';
        if (pctBlock)    pctBlock.style.display = 'none';
      } catch(e) {}
    }
    // Sonderfelder (Mietausfall, Sonderverwaltung) bleiben leer — kommen aus dem
    // Vollbild-Bewirtschaftungs-Tab, nicht aus dem QC.

    // V59: Foto-Sync — triple-redundant um sicher zu gehen dass die Fotos
    // im Tab Objekt landen, egal in welchem Zustand newObj() das hinterlässt
    function _qcSyncPhotos() {
      if (_qcImgs.length === 0) return;
      var photos = _qcImgs.slice();
      console.log('[QC-Save] Sync', photos.length, 'Fotos → Tab Objekt');
      if (typeof window.dpSetImgs === 'function') {
        window.dpSetImgs(photos);
      }
    }

    // 1. sofort
    _qcSyncPhotos();
    // 2. nach 150ms (failsafe gegen newObj-Side-Effects)
    setTimeout(_qcSyncPhotos, 150);
    // 3. nach 500ms (final, falls async-Renders noch laufen)
    setTimeout(_qcSyncPhotos, 500);

    if (typeof calc === 'function') calc();
    // V63.76: Standalone-Mode verlassen, in normale Tab-Ansicht (Objekt = Tab 0) wechseln.
    // Vorher (V63.9): User blieb im Quick-Check. Jetzt explizit: Quick-Check-Übernahme = Workflow weiter.
    if (typeof toast === 'function') toast('✓ Übernommen, du bist jetzt im Tab Objekt.');
    if (typeof exitQuickCheckMode === 'function') {
      setTimeout(function() {
        exitQuickCheckMode();
        if (typeof switchTab === 'function') switchTab(0);
      }, 200);
    }
    if (typeof autoSaveTrigger === 'function') setTimeout(autoSaveTrigger, 250);
    // V63.29: Workflow-Bar (Tab-Status grün/grau) explizit refreshen nachdem Felder gesetzt wurden
    if (window.DealPilotWorkflow && typeof DealPilotWorkflow.renderProgressBar === 'function') {
      setTimeout(DealPilotWorkflow.renderProgressBar, 100);
      setTimeout(DealPilotWorkflow.renderProgressBar, 500);
    }
  }

  function qcImportPdfTrigger() {
    if (typeof showPdfImport !== 'function') {
      if (typeof toast === 'function') toast('PDF-Import wird gerade geladen \u2014 bitte erneut probieren.');
      return;
    }
    // v417: skipReview -> Parent zeigt KEINE eigene Pick-Tabelle; volle Extraktion
    // kommt in den Callback. Wir bauen daraus rows[] und legen sie als Payload ab.
    // Die Bridge pollt _qcImportPayload und postet sie an den iframe (Review dort).
    showPdfImport(function (extracted) {
      try { window._qcExposePhotos = (extracted && extracted._photos) ? extracted._photos.slice() : []; } catch (e) {}
      try {
        window._qcImportPayload = {
          rows: _qcBuildImportRows(extracted || {}),
          photos: (window._qcExposePhotos || []).slice()
        };
      } catch (e) { console.error('[QC-PDF v417] buildRows:', e); window._qcImportPayload = { rows: [], photos: [] }; }
    }, { skipReview: true });
  }

  // v417: extracted (pdf-import EXPOSE_FIELDS + Backend-Extras) -> rows[] fuer die
  // iframe-Review-Tabelle. NUR Felder mit echtem qc_-Ziel (E4: nebenkosten/
  // verwaltung/instandhaltung/kaufnebenkosten/balkon bewusst weggelassen).
  function _qcBuildImportRows(x) {
    function _fmtEur(v) {
      var n = parseFloat(String(v).replace(/\./g, '').replace(',', '.'));
      return isNaN(n) ? String(v) : Math.round(n).toLocaleString('de-DE') + ' \u20AC';
    }
    var str = x.strasse || '', hnr = x.hausnummer || x.hausnr || '';
    var plz = x.plz ? String(x.plz) : '', ort = x.ort || '';
    if (x.adresse) {
      var addr = String(x.adresse).trim();
      var m = addr.match(/^(.+?)\s+(\d+[a-zA-Z]?)(?:\s*,\s*|\s+)(\d{5})\s+(.+)$/);
      if (m) { str = str || m[1].trim(); hnr = hnr || m[2].trim(); plz = plz || m[3].trim(); ort = ort || m[4].trim(); }
      else {
        var m2 = addr.match(/^(.+?)\s*,\s*(\d{5})\s+(.+)$/);
        if (m2) { str = str || m2[1].trim(); plz = plz || m2[2].trim(); ort = ort || m2[3].trim(); }
        else {
          var m3 = addr.match(/(\d{5})\s+(.+?)(?:[,;]|$)/);
          if (m3) {
            plz = plz || m3[1].trim(); ort = ort || m3[2].trim();
            var bp = addr.split(/\d{5}/)[0].replace(/[,;]\s*$/, '').trim();
            if (bp) {
              var sm = bp.match(/^(.+?)\s+(\d+[a-zA-Z]?)\s*$/);
              if (sm) { str = str || sm[1].trim(); hnr = hnr || sm[2].trim(); }
              else { str = str || bp; }
            }
          } else { str = str || addr; }
        }
      }
    }
    var rows = [];
    function push(id, label, val, display, sel) {
      if (val == null || String(val).trim() === '') return;
      rows.push({ id: id, label: label, value: String(val).trim(), display: display || String(val).trim(), sel: !!sel });
    }
    push('qc_str', 'Stra\u00DFe', str);
    push('qc_hnr', 'Hausnummer', hnr);
    push('qc_plz', 'PLZ', plz);
    push('qc_ort', 'Ort', ort);
    push('qc_kp', 'Kaufpreis', x.kaufpreis, x.kaufpreis ? _fmtEur(x.kaufpreis) : null);
    push('qc_wfl', 'Wohnfl\u00E4che', x.wohnflaeche, x.wohnflaeche ? (x.wohnflaeche + ' m\u00B2') : null);
    push('qc_bj', 'Baujahr', x.baujahr);
    push('qc_objektart', 'Objektart', x.objektart, x.objektart, true);
    push('qc_zimmer', 'Zimmer', x.zimmer);
    push('qc_nkm', 'Nettokaltmiete', x.nettokaltmiete, x.nettokaltmiete ? _fmtEur(x.nettokaltmiete) : null);
    push('qc_energieklasse', 'Energieklasse', x.energieklasse, x.energieklasse, true);
    push('qc_hg', 'Hausgeld', x.hausgeld, x.hausgeld ? _fmtEur(x.hausgeld) : null);
    push('qc_ek', 'Eigenkapital', x.eigenkapital, x.eigenkapital ? _fmtEur(x.eigenkapital) : null);
    push('qc_stellplatz', 'Stellplatz', x.stellplatz);
    return rows;
  }

  // V63.85: URL-Import — Inserat-URL → Backend Scraper → Felder befüllen
  function qcImportFromUrl() {
    var row = document.getElementById('qc-url-import-row');
    if (!row) return;
    row.style.display = 'flex';
    var input = document.getElementById('qc_url_input');
    if (input) input.focus();
  }
  function qcCancelUrlImport() {
    var row = document.getElementById('qc-url-import-row');
    if (row) row.style.display = 'none';
    var st = document.getElementById('qc-url-status');
    if (st) { st.textContent = ''; st.className = 'qc-url-status'; }
    var input = document.getElementById('qc_url_input');
    if (input) input.value = '';
  }
  async function qcRunUrlImport() {
    var input = document.getElementById('qc_url_input');
    var status = document.getElementById('qc-url-status');
    var url = input ? input.value.trim() : '';
    if (!url) {
      if (status) { status.textContent = 'Bitte URL eingeben.'; status.className = 'qc-url-status qc-url-err'; }
      return;
    }
    if (status) { status.textContent = 'Lade Inserat…'; status.className = 'qc-url-status qc-url-info'; }

    try {
      var apiBase = (document.querySelector('meta[name="ji-api-base"]') || {}).content || '';
      var token = localStorage.getItem('ji_token');
      var headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = 'Bearer ' + token;
      var resp = await fetch(apiBase + '/listing/scrape', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ url: url })
      });
      var json = await resp.json();
      if (!resp.ok) {
        var msg = json.error || ('HTTP ' + resp.status);
        if (json.hint) msg += ' — ' + json.hint;
        if (status) { status.textContent = '✗ ' + msg; status.className = 'qc-url-status qc-url-err'; }
        return;
      }
      if (!json.success) {
        // V63.91: is_search_page → klar erklären dass das eine Liste ist
        if (json.is_search_page) {
          if (status) {
            status.innerHTML = '<strong>⚠ Suchergebnis-Seite erkannt</strong><br>' +
              '<span style="font-size:12px;line-height:1.5;display:block;margin-top:6px">' +
              (json.note || 'Diese URL ist eine Liste, kein einzelnes Inserat.') +
              '</span>';
            status.className = 'qc-url-status qc-url-warn';
          }
          return;
        }
        // V63.87: is_blocked → prominent Workaround zeigen, nicht nur als Status-Text
        if (json.is_blocked) {
          var note = json.note || 'Diese Plattform blockiert automatische Abfragen.';
          var platform = json.platform || 'Diese Plattform';
          if (status) {
            status.innerHTML = '<strong>⚠ ' + platform + ' blockiert automatischen Abruf.</strong><br>' +
              '<span style="font-size:12px;line-height:1.5;display:block;margin-top:6px">' +
              note + '</span>' +
              '<button type="button" class="btn btn-gold btn-sm" style="margin-top:10px" ' +
              'onclick="qcCancelUrlImport(); qcImportPdfTrigger();">📄 Stattdessen PDF importieren</button>';
            status.className = 'qc-url-status qc-url-blocked';
          }
          return;
        }
        var note2 = (json.note || 'Strukturierte Daten nicht gefunden. Bitte manuell eintragen.');
        if (status) { status.textContent = '⚠ ' + note2; status.className = 'qc-url-status qc-url-warn'; }
        // Trotzdem partial-Daten ggf. einsetzen
        if (json.partial) _qcApplyImported(json.partial);
        return;
      }
      _qcApplyImported(json.data);
      // V63.91: missing_fields anzeigen — User weiß was er manuell ergänzen muss
      if (json.partial && Array.isArray(json.missing_fields) && json.missing_fields.length > 0) {
        if (status) {
          status.innerHTML = '<strong>✓ Daten teilweise übernommen.</strong><br>' +
            '<span style="font-size:12px;line-height:1.5;display:block;margin-top:6px">' +
            'Bitte ergänzen: <b>' + json.missing_fields.join(', ') + '</b>. ' +
            'Tipp: Wenn die Plattform Daten nicht freigibt, das Inserat als PDF speichern (Strg+P) und ' +
            'mit "PDF importieren" hochladen, die KI extrahiert dann zuverlässig alle Felder.' +
            '</span>';
          status.className = 'qc-url-status qc-url-warn';
        }
      } else if (status) {
        status.textContent = '✓ Daten übernommen, bitte prüfen.';
        status.className = 'qc-url-status qc-url-ok';
      }
      qcCalc();
    } catch (e) {
      if (status) { status.textContent = '✗ Fehler: ' + (e.message || 'unbekannt'); status.className = 'qc-url-status qc-url-err'; }
    }
  }
  function _qcApplyImported(d) {
    function _set(id, val) {
      var el = document.getElementById(id);
      if (!el || val == null || val === '') return;
      el.value = String(val).replace('.', ',');
    }
    if (d.address) {
      // V197: Adresse auf qc_str/qc_hnr/qc_plz/qc_ort splitten
      var addr = String(d.address).trim();
      var m = addr.match(/^(.+?)\s+(\d+[a-zA-Z]?)(?:\s*,\s*|\s+)(\d{5})\s+(.+)$/);
      if (m) {
        _set('qc_str', m[1].trim());
        _set('qc_hnr', m[2].trim());
        _set('qc_plz', m[3].trim());
        _set('qc_ort', m[4].trim());
      } else {
        var m2 = addr.match(/^(.+?)\s*,\s*(\d{5})\s+(.+)$/);
        if (m2) {
          _set('qc_str', m2[1].trim());
          _set('qc_plz', m2[2].trim());
          _set('qc_ort', m2[3].trim());
        } else {
          var m3 = addr.match(/(\d{5})\s+(.+)/);
          if (m3) { _set('qc_plz', m3[1].trim()); _set('qc_ort', m3[2].trim()); }
          else _set('qc_str', addr);
        }
      }
      _set('qc_adresse', addr);
    }
    if (d.livingArea) _set('qc_wfl', d.livingArea);
    if (d.yearBuilt)  _set('qc_bj', d.yearBuilt);
    if (d.rooms)      _set('qc_zimmer', d.rooms);
    if (d.price)      _set('qc_kp', d.price);
    if (d.rentNet)    _set('qc_nkm', d.rentNet);
  }

  window.showQuickCheck    = showQuickCheck;
  window.closeQuickCheck   = closeQuickCheck;
  window.qcCalc            = qcCalc;
  window.qcSaveAsObject    = qcSaveAsObject;
  window.qcImportPdfTrigger = qcImportPdfTrigger;
  window.qcSetLtv          = qcSetLtv;
  window.qcEkChanged       = qcEkChanged;
  window.qcBewirtMode      = qcBewirtMode;
  window.qcAiFillAll       = qcAiFillAll;
  window.qcHandlePhotos    = qcHandlePhotos;
  window.qcDelPhoto        = qcDelPhoto;
  // V197: KI-Recherche-Info-Box + Übernehmen
  window.qcAiResearchInfo  = qcAiResearchInfo;
  window.qcCloseAiInfo     = qcCloseAiInfo;
  window.qcApplyAiMiete    = qcApplyAiMiete;
  // V63.85 (Stubs für alten URL-Loader — bleiben für Backward-Compat)
  window.qcImportFromUrl   = qcImportFromUrl;
  window.qcRunUrlImport    = qcRunUrlImport;
  window.qcCancelUrlImport = qcCancelUrlImport;
})();

// ═══════════════════════════════════════════════════════════════
// V63.4: QC-Sync — Hauptfeld-Werte in qc_-Felder übernehmen.
// Wird bei Tab-Wechsel zum QC-Tab aufgerufen damit der QC
// IMMER den aktuellen Stand zeigt (nicht alte qc_-Werte).
// ═══════════════════════════════════════════════════════════════
function _qcSyncFromMain() {
  function _setVal(qcId, mainId) {
    var qcEl = document.getElementById(qcId);
    var mainEl = document.getElementById(mainId);
    if (!qcEl || !mainEl) return;
    var mainVal = (mainEl.value || '').trim();
    if (!mainVal) return;
    // Nur überschreiben wenn der Wert sich unterscheidet (verhindert Cursor-Sprung)
    if (qcEl.value !== mainVal) {
      qcEl.value = mainVal;
    }
  }
  // KP, NKM, Wohnfläche, Baujahr, Adresse — alles vom Hauptobjekt übernehmen
  _setVal('qc_kp',      'kp');
  _setVal('qc_nkm',     'nkm');
  _setVal('qc_wfl',     'wfl');
  _setVal('qc_bj',      'bj');
  _setVal('qc_adresse', 'adresse');
  _setVal('qc_zinsen',  'd1z');
  _setVal('qc_zins',    'd1z');     // Alias
  _setVal('qc_tilg',    'd1t');
  _setVal('qc_ek',      'ek');
  _setVal('qc_knk',     'knk');

  // Bewirtschaftung: aus den echten Bewirt-Feldern den NU-Wert (nicht-umlagefähig) ziehen
  // (qc_nul / qc_ul = unbenutzt im neuen UI, aber für Konsistenz setzen)
  function _n(id) {
    var e = document.getElementById(id);
    if (!e) return 0;
    return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
  }
  /* ═══ v1898 · DERSELBE FELDSATZ WIE DER RECHENKERN ════════════════════════
   *
   * Hier standen zwei unvollstaendige Summen. Gemessen am 06.10.2026 gegen
   * `calc.js:1345` - das ist die Stelle, die `ul` und `nul` wirklich bildet:
   *
   *     ul  = hg_ul + grundsteuer + ul_sonst + kp1 + kp2 + kp3 + kp4
   *     nul = hg_nul + eigen_r + mietausfall + nul_sonst
   *
   * FEHLTEN beim Sync in den Quick-Check: `eigen_r` auf der nicht
   * umlagefaehigen Seite (die eigene Ruecklage - bei Marcels Objekten 14 von
   * 20 gefuellt) und `grundsteuer` plus die vier `kp*`-Posten auf der
   * umlagefaehigen. Sie verschwanden lautlos: der Quick-Check zeigte eine
   * niedrigere Bewirtschaftung als der Objekt-Reiter, mit demselben Objekt
   * im selben Fenster.
   *
   * `weg_r` steht BEWUSST NICHT dabei - das Feld sagt am UI „nur Info, wird
   * NICHT zusaetzlich summiert", weil die Ruecklage schon im Hausgeld
   * steckt. calc.js laesst sie ebenfalls weg. */
  var ulSum  = _n('hg_ul')  + _n('grundsteuer') + _n('ul_sonst')
             + _n('kp1') + _n('kp2') + _n('kp3') + _n('kp4');
  var nulSum = _n('hg_nul') + _n('eigen_r') + _n('mietausfall') + _n('nul_sonst');
  /* v1898 · GEMESSEN: DIESE FUNKTION ERREICHT KEINEN NUTZER.
   * `qc_ul` und `qc_nul` stehen in KEINER HTML-Datei des Repos, und
   * `_qcSyncFromMain` hat ausser seinem window-Export keinen Aufrufer
   * (beides am 06.10.2026 geprueft). Der Feldsatz oben ist trotzdem
   * geradegezogen - eine Summe, die falsch ist, bleibt falsch, auch wenn
   * sie gerade niemand liest. Gebaut wird hier aber nichts Neues. */
  var qcUlEl  = document.getElementById('qc_ul');
  var qcNulEl = document.getElementById('qc_nul');
  if (qcUlEl  && ulSum  > 0 && qcUlEl.value !== '') qcUlEl.value  = (ulSum / 12).toFixed(0);
  if (qcNulEl && nulSum > 0 && qcNulEl.value !== '') qcNulEl.value = (nulSum / 12).toFixed(0);

  // Nach dem Sync neuen QC-Score berechnen
  if (typeof qcCalc === 'function') {
    setTimeout(qcCalc, 30);
  }
}
window._qcSyncFromMain = _qcSyncFromMain;

// ═══════════════════════════════════════════════════════════════
// V63.8: Mieteinnahmen automatisch summieren wenn die einzelnen
// Komponenten (Grund/Stellplatz/Garage/Sonstige) eingegeben werden.
// User kann den Gesamt-NKM-Wert auch direkt überschreiben.
// ═══════════════════════════════════════════════════════════════
function qcMieteAddUp() {
  function _val(id) {
    var e = document.getElementById(id);
    if (!e) return 0;
    return (typeof parseDe === 'function') ? parseDe(e.value) : (parseFloat((e.value||'').replace(',','.')) || 0);
  }
  var grund   = _val('qc_nkm_grund');
  var stp     = _val('qc_nkm_stp');
  var garage  = _val('qc_nkm_garage');     // Backwards-Compat (alter PDF-Import)
  var kueche  = _val('qc_nkm_kueche');     // V63.24 NEU
  var sonst   = _val('qc_nkm_sonst');
  var sum = grund + stp + garage + kueche + sonst;
  if (sum > 0) {
    // V63.24: NUR qc_nkm setzen, NICHT mehr Hauptfeld 'nkm' (Auto-Sync raus, siehe Punkt 2)
    var nkmEl = document.getElementById('qc_nkm');
    if (nkmEl) nkmEl.value = Math.round(sum);
    if (typeof qcCalc === 'function') qcCalc();
  }
}
window.qcMieteAddUp = qcMieteAddUp;
