'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * DealPilot V227 — AfA-UI-Glue
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Bindet window.Afa (afa-engine.js) an die UI in Tab Steuer-Details:
 *   - onAfaSatzChange()        — bei Select-Wechsel: Vorschau befüllen, calc() triggern
 *   - onAfaSonder7bToggle()    — bei Checkbox: Details öffnen, calc() triggern
 *   - afaSwitchToDegressiv()   — Banner-Button-Handler
 *   - afaDismissNeubauHint()   — X-Button im Banner
 *   - afaCheckNeubauHint()     — Wird von calc.js bei jedem calc() aufgerufen
 *   - afaUpdatePreview()       — Tabelle für die ersten 10 Jahre
 *
 * Diese Datei macht KEINE Steuerberechnung, nur UI-Glue.
 * ═══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ───── Helpers ─────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function fE(n, dec) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    dec = dec == null ? 0 : dec;
    return n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' €';
  }
  function safeCalc() {
    if (typeof window.calc === 'function') {
      try { window.calc(); } catch (e) { console.warn('calc() failed:', e); }
    }
  }
  function getNum(id) {
    var el = $(id);
    if (!el) return 0;
    var v = (typeof parseDe === 'function') ? parseDe(el.value) : parseFloat(el.value);
    return isNaN(v) ? 0 : v;
  }

  // ───── Banner ──────────────────────────────────────────────────────────
  /**
   * Prüft Eligibility und zeigt/versteckt den Neubau-Hinweis.
   * Wird von calc.js bei jedem calc() aufgerufen.
   */
  /* v3480 · Warnung „Fertigstellung vor 1925, 2,0 % statt 2,5 %" unter der Auswahl des AfA-Satzes.
     Die Regel steht in afa-engine.js (Afa.pruefeSatzFertigstellung) - hier nur die Anzeige.
     Ein eigener Satz (Option data-eigen aus afa-eigen.js) ist nie ein Fehlalarm. Laeuft bei jedem
     calc() (ueber afaCheckNeubauHint) und bei jeder Aenderung der Auswahl. */
  function afaCheck1925() {
    var sel = $('afa_satz');
    if (!sel || !window.Afa || typeof window.Afa.pruefeSatzFertigstellung !== 'function') return;
    var box = $('afa-1925-hint');
    var opt = sel.options && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
    var eigen = !!(opt && opt.hasAttribute && opt.hasAttribute('data-eigen'));
    var corp = false;
    try { corp = !!(window._dpBegriff && window._dpBegriff().corp); } catch (e) {}
    var st = window.State && window.State._afaStempel;
    var r = window.Afa.pruefeSatzFertigstellung({
      baujahr: ($('baujahr') || {}).value || '', afaSatz: sel.value, eigen: eigen,
      basis: st && isFinite(st.geb) ? st.geb : null, gesellschaft: corp });
    if (!r.warnen) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'afa-1925-hint';
      box.setAttribute('role', 'note');
      box.style.cssText = 'margin-top:8px;padding:9px 12px;border-left:3px solid #B8625C;background:#FAF0EC;border-radius:6px;font-size:12px;line-height:1.5;color:#3a2a28';
      var f = sel.closest ? sel.closest('.f') : null;
      var nach = $('v234-neubau-afa-banner');
      if (nach && nach.parentNode === f) f.insertBefore(box, nach); else (f || sel.parentNode).appendChild(box);
      box.addEventListener('click', function (e) {
        var b = e.target && e.target.closest && e.target.closest('[data-afa1925]');
        if (!b) return;
        sel.value = '2.5';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    box.innerHTML = '<div style="font-weight:600;color:#8a3f39;margin-bottom:2px">' + r.titel + '</div><div>' + r.text + '</div>'
      + '<button type="button" class="btn btn-outline btn-sm" data-afa1925="1" style="margin-top:6px">Auf 2,5 % umstellen</button>';
    box.hidden = false;
  }
  window.afaCheck1925 = afaCheck1925;

  /* v5600j · Marcel 01.12.2026: „da wo wir 2,5 Prozent AfA haben, soll er das auch automatisch setzen“.
     Wird das Baujahr EINGETRAGEN oder GEÄNDERT (Eingabe, Import, Quick-Check-Übernahme) und liegt es vor 1925,
     springt die Auswahl von 2,0 % auf 2,5 %. Nie beim blossen Laden eines Objekts: gespeicherte Objekte
     (z. B. Demo Bismarckstr. 27, bewusst 2,0 %) bleiben, wie sie sind; dort bleibt die Warnung oben.
     Nur der Fall 2,0 → 2,5; ein eigener Satz (data-eigen) oder ein anderer gewählter Satz bleibt stehen. */
  function afaAutoFertigstellung() {
    var sel = $('afa_satz'), bjEl = $('baujahr');
    if (!sel || !bjEl || !window.Afa || typeof window.Afa.linearNachFertigstellung !== 'function') return false;
    var soll = window.Afa.linearNachFertigstellung(bjEl.value);
    if (!soll || soll.buchst !== 'c') return false;
    var opt = sel.options && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
    if (opt && opt.hasAttribute && opt.hasAttribute('data-eigen')) return false;
    if (Math.abs(parseFloat(String(sel.value).replace(',', '.')) - 2.0) > 1e-9) return false;
    if (![].some.call(sel.options || [], function (o) { return o.value === '2.5'; })) return false;
    sel.value = '2.5';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  window.afaAutoFertigstellung = afaAutoFertigstellung;
  function afaAutoBinden() {
    var bjEl = $('baujahr');
    if (!bjEl || bjEl._afaAuto) return;
    bjEl._afaAuto = 1;
    var lauf = function () { if (/^\d{4}$/.test(String(bjEl.value || '').trim())) afaAutoFertigstellung(); };
    bjEl.addEventListener('change', lauf);
    bjEl.addEventListener('input', lauf);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', afaAutoBinden); else afaAutoBinden();

  window.afaCheckNeubauHint = function () {
    try { afaCheck1925(); } catch (e) {}   /* v3480 · vor dem Ausblende-Ausstieg darunter */
    var hint = $('afa-neubau-hint');
    if (!hint) return;

    // User hat Banner explizit weggeklickt? Dann nicht mehr zeigen (Session)
    if (window._afaHintDismissed === true) {
      hint.style.display = 'none';
      return;
    }

    var zustand = ($('ds2_zustand') || {}).value || '';
    /* v1439: das Feld heisst baujahr (index.html) - #bj gibt es nur im Quick Check. */
    var baujahr = ($('baujahr') || $('bj') || {}).value || '';
    var afaSatz = ($('afa_satz') || {}).value || '';

    var elig = window.Afa.checkDegressivEligibility({
      ds2_zustand: zustand,
      baujahr: baujahr,
      afaSatz: afaSatz,
      kaufdatum: ($('kaufdat') || {}).value || ''   /* v3006: § 7 Abs. 5a knuepft am Vertrag, nicht am Baujahr */
    });

    hint.style.display = elig.eligible ? 'flex' : 'none';
    /* v3006 · Der Text nennt die Voraussetzungen des Gesetzes. Bis v3005 stand
       dort „Bauantrag/Kaufvertrag ab 10/2023" - der Bauantrag ist § 7b. */
    var txt = $('afa-neubau-hint-text');
    if (txt && elig.eligible) {
      txt.textContent = (elig.pruefen
        ? 'Bei Neubau erlaubt § 7 Abs. 5a EStG 5 % degressiv vom Restbuchwert, wenn der Baubeginn (Baubeginnsanzeige) oder der Kaufvertrag zwischen dem 01.10.2023 und dem 30.09.2029 liegt - beim Kauf nur bis zum Ende des Fertigstellungsjahres.'
        : 'Kaufvertrag zwischen dem 01.10.2023 und dem 30.09.2029 und im Fertigstellungsjahr: § 7 Abs. 5a EStG erlaubt 5 % degressiv vom Restbuchwert.')
        + ' Vorteil: deutlich höhere Abschreibung in den ersten Jahren.';
    }
  };

  /**
   * Banner-Button "Auf degressiv 5% wechseln"
   */
  window.afaSwitchToDegressiv = function () {
    var sel = $('afa_satz');
    if (!sel) return;
    // Wechsel-Variante als Default (kommt User-Optimum näher)
    sel.value = '5.0_deg_wechsel';
    // Trigger Change
    var ev = new Event('change', { bubbles: true });
    sel.dispatchEvent(ev);
    afaDismissNeubauHint();
  };

  /**
   * Banner-X-Button
   */
  window.afaDismissNeubauHint = function () {
    window._afaHintDismissed = true;
    var hint = $('afa-neubau-hint');
    if (hint) hint.style.display = 'none';
  };

  // ───── AfA-Select-Change ───────────────────────────────────────────────
  /**
   * Wird beim onchange des AfA-Select aufgerufen.
   * Triggert calc() (damit alle abhängigen Werte updaten) und
   * aktualisiert die Vorschau-Tabelle.
   */
  window.onAfaSatzChange = function () {
    afaUpdateMethodLabel();
    safeCalc();
    afaUpdatePreview();
  };

  function afaUpdateMethodLabel() {
    var sel = $('afa_satz');
    var label = $('afa_methode_label');
    if (!sel || !label) return;

    var parsed = window.Afa.parseSelectValue(sel.value);
    var methodeLabel = '';
    if (parsed.methode === 'linear') {
      methodeLabel = '· ' + parsed.satzPct.toFixed(1).replace('.', ',') + ' % linear';
    } else if (parsed.methode === 'degressiv') {
      methodeLabel = '· ' + parsed.satzPct.toFixed(1).replace('.', ',') + ' % degressiv (vom Restbuchwert)';
    } else if (parsed.methode === 'degressiv_wechsel') {
      methodeLabel = '· degressiv mit Wechsel auf linear';
    }
    label.textContent = methodeLabel;
  }

  // ───── § 7b ────────────────────────────────────────────────────────────
  /**
   * Toggle Sonder-§ 7b — Details öffnen/schließen, calc() triggern.
   */
  window.onAfaSonder7bToggle = function () {
    var aktiv = ($('afa_sonder7b_aktiv') || {}).checked || false;
    var details = $('afa_sonder7b_details');
    if (details) details.style.display = aktiv ? 'block' : 'none';
    safeCalc();
  };

  // Auch bei Bedingungs-Checkboxen → calc neu
  function bindSonder7bConditions() {
    ['afa_sonder7b_eh40', 'afa_sonder7b_baukosten', 'afa_sonder7b_vermietung', 'afa_sonder7b_neubau']
      .forEach(function (id) {
        var el = $(id);
        if (el && !el.dataset.v227Bound) {
          el.addEventListener('change', safeCalc);
          el.dataset.v227Bound = '1';
        }
      });
  }

  /**
   * Prüft ob § 7b gültig anwendbar ist — alle 4 Bedingungen müssen TRUE sein.
   */
  window.afaSonder7bIsValid = function () {
    if (!($('afa_sonder7b_aktiv') || {}).checked) return false;
    var c1 = ($('afa_sonder7b_eh40') || {}).checked;
    var c2 = ($('afa_sonder7b_baukosten') || {}).checked;
    var c3 = ($('afa_sonder7b_vermietung') || {}).checked;
    var c4 = ($('afa_sonder7b_neubau') || {}).checked;
    return !!(c1 && c2 && c3 && c4);
  };

  /**
   * Aktualisiert die § 7b-Anzeigen (Basis, Jahres-Betrag, Warnung).
   * Wird von calc.js am Ende aufgerufen, NACHDEM die Engine gelaufen ist.
   * @param {object} info - { basis, jaehrlich, gueltig }
   */
  window.afaSonder7bUpdateDisplay = function (info) {
    info = info || {};
    var b = $('afa_sonder7b_basis');
    var j = $('afa_sonder7b_jaehrlich');
    var w = $('afa_sonder7b_warning');
    var wflWarn = $('afa_sonder7b_wfl_warning');
    if (b) b.textContent = info.basis != null ? fE(info.basis, 0) : '—';
    if (j) j.textContent = info.jaehrlich != null ? fE(info.jaehrlich, 0) : '—';
    // V227.1: Spezialfall — Bedingungen alle ✓ aber Wfl fehlt
    var aktiv = ($('afa_sonder7b_aktiv') || {}).checked || false;
    var wflFehlt = false;
    if (aktiv) {
      var wfl = parseFloat(($('wfl') || {}).value) || 0;
      var allOk = (typeof window.afaSonder7bIsValid === 'function') ? window.afaSonder7bIsValid() : false;
      wflFehlt = allOk && wfl <= 0;
    }
    if (wflWarn) wflWarn.style.display = wflFehlt ? 'block' : 'none';
    if (w) {
      // Generelle Warnung NUR zeigen wenn nicht alle Bedingungen ✓ — und nicht der Wfl-Spezialfall
      w.style.display = (aktiv && !info.gueltig && !wflFehlt) ? 'block' : 'none';
    }

    /* v1260 · Die abgehakte Baukostenobergrenze gegen die eigenen Zahlen halten.
       calc.js reicht `baukosten` durch (Ergebnis von Afa.sonder7bBaukosten).
       Gezeigt wird die Warnung NUR, wenn drei Dinge zusammenkommen: der Nutzer
       hat die Grenze bestätigt, sie ist rechnerisch prüfbar, und sie ist
       gerissen. Fehlen Angaben (`pruefbar:false`), bleibt es still — „zu wenig
       Daten" ist keine Beanstandung, und eine Warnung, die bei leerem Formular
       aufblitzt, wird nach dem dritten Mal weggeklickt statt gelesen. */
    var bkWarn = $('afa_sonder7b_baukosten_warning');
    if (bkWarn) {
      var bk = info.baukosten;
      var bestaetigt = ($('afa_sonder7b_baukosten') || {}).checked || false;
      /* v3687: auch ohne Haken zeigen, wenn die Rechnung die Grenze reisst - die Sonder-AfA ist dann gesperrt */
      var zeigen = !!(aktiv && bk && bk.pruefbar && !bk.ok);
      var abwEl = $('afa_sonder7b_bk_abw_row'); if (abwEl) abwEl.style.display = zeigen ? '' : 'none';
      bkWarn.style.display = zeigen ? 'block' : 'none';
      if (zeigen) {
        var pq = $('afa_sonder7b_proqm');
        if (pq) pq.textContent = fE(bk.proQm, 0) + '/m²';
      }
    }
  };

  // ───── Vorschau-Tabelle ────────────────────────────────────────────────
  /**
   * Befüllt die Vorschau-Tabelle (erste 10 Jahre) im Details-Block.
   * Verwendet State._afaSeries wenn vorhanden, sonst on-the-fly.
   */
  window.afaUpdatePreview = function () {
    var wrap = $('afa_deg_preview_wrap');
    var body = $('afa_deg_preview_body');
    if (!wrap || !body) return;

    var sel = $('afa_satz');
    if (!sel) return;
    var parsed = window.Afa.parseSelectValue(sel.value);

    // Vorschau nur bei degressiv sinnvoll
    if (parsed.methode === 'linear') {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = 'block';

    // Daten aus State holen (gesetzt von calc.js)
    var st = window.State || {};
    var series = st._afaSeriesNormal || [];
    var sonder = st._afaSeriesSonder || new Array(series.length).fill(0);

    if (!series.length) {
      body.innerHTML = '<div class="hint">Werte erst nach Eingabe verfügbar.</div>';
      return;
    }

    var sumNormal = 0, sumSonder = 0;
    var rows = '';
    var wechsel = st._afaWechselJahr;
    for (var i = 0; i < Math.min(10, series.length); i++) {
      var year = i + 1;
      var n = series[i];
      var s = sonder[i] || 0;
      var t = n + s;
      sumNormal += n;
      sumSonder += s;
      var cls = '';
      if (wechsel && year === wechsel) cls = ' class="afa-wechsel"';
      rows += '<tr' + cls + '><td class="tal">Jahr ' + year + (wechsel === year ? ' (Wechsel)' : '') + '</td>' +
        '<td>' + fE(n, 0) + '</td>' +
        '<td>' + (s > 0 ? fE(s, 0) : '—') + '</td>' +
        '<td>' + fE(t, 0) + '</td></tr>';
    }
    var total = sumNormal + sumSonder;
    rows += '<tr class="afa-total"><td class="tal">Summe 10 J.</td>' +
      '<td>' + fE(sumNormal, 0) + '</td>' +
      '<td>' + fE(sumSonder, 0) + '</td>' +
      '<td>' + fE(total, 0) + '</td></tr>';

    body.innerHTML =
      '<table>' +
      '<thead><tr><th class="tal">Jahr</th><th>Normal-AfA</th><th>§ 7b</th><th>Gesamt</th></tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
      '</table>' +
      (wechsel
        ? '<div class="hint" style="margin-top:6px">↳ Ab Jahr ' + wechsel + ' wechselt die AfA automatisch auf linear, weil das ab da günstiger ist.</div>'
        : '') +
      (parsed.methode === 'degressiv'
        ? '<div class="hint" style="margin-top:6px">Hinweis: Bei "ohne Wechsel" sinkt die AfA jedes Jahr. Tipp: "mit Wechsel" wählen um automatisch zu linear zu switchen wenn günstiger.</div>'
        : '');
  };

  // ───── Auto-Wire bei DOM-Ready ────────────────────────────────────────
  function init() {
    bindSonder7bConditions();
    afaUpdateMethodLabel();
    // Initial-Check für Banner (nach kurzem Delay damit calc.js fertig ist)
    setTimeout(function () {
      if (typeof window.afaCheckNeubauHint === 'function') {
        window.afaCheckNeubauHint();
      }
      afaUpdatePreview();
    }, 500);

    // Auch bei Änderung des Zustands oder Baujahrs → Banner neu prüfen
    ['ds2_zustand', 'bj'].forEach(function (id) {
      var el = $(id);
      if (el && !el.dataset.v227Bound) {
        el.addEventListener('change', function () {
          window.afaCheckNeubauHint();
        });
        el.dataset.v227Bound = '1';
      }
    });

    // V227.1: wfl-Input triggert calc() damit § 7b-Basis live updated
    var wflEl = $('wfl');
    if (wflEl && !wflEl.dataset.v227bound) {
      wflEl.addEventListener('input', function () { safeCalc(); });
      wflEl.dataset.v227bound = '1';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
