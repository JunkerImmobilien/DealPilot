/* ============================================================================
   DealPilot v863 – dp-band-fix.js
   MISST das schwarze Brand-Band (Settings- + Hilfe-Modal) live aus und setzt
   das Schliessen-X per JS EXAKT in dessen vertikale Mitte; der Schriftzug
   (EINSTELLUNGEN/HILFE) sitzt mit festem Abstand links daneben auf derselben
   Mittellinie. Unabhaengig von jeder CSS-Regel (setProperty '!important').
   Laeuft bei jedem Modal-Aufbau (MutationObserver) + bei Resize.
   ============================================================================ */
(function () {
  'use strict';
  /* v1117: 28 -> 32 und SVG 13 -> 15. Diese Datei schreibt INLINE mit
     '!important' und schlaegt damit jedes Stylesheet — die v1116-Regel in
     css/style.css kam an dieser Stelle deshalb nie an (im Browser gemessen).
     Wer die Groesse aendern will, aendert sie hier, nicht im CSS. */
  var X_SIZE = 32, X_RIGHT = 16, GAP = 18;

  function fixOne(tb) {
    var brand = tb.querySelector('.dp-mtb-brand');
    var x = tb.querySelector('.dp-band-close');
    if (!brand || !x) return;
    var tag = tb.querySelector('.dp-mtb-tag');
    var tbr = tb.getBoundingClientRect();
    var br = brand.getBoundingClientRect();
    if (!br.height || !tbr.height) return;
    var midY = (br.top - tbr.top) + br.height / 2;   // Mitte des SCHWARZEN Bands, relativ zum Topband
    /* cockpit-tempo-2 · schon gesetzt und gleiche Mitte: nichts schreiben. Jedes setProperty machte die Seite neu
       ungültig, und der Beobachter unten läuft bei JEDER DOM-Änderung im Dokument (gemessen in „Ansicht anpassen“:
       5,4 s erzwungene Layouts über einen Prüflauf). */
    if (tb.dataset.dpBandFixed === '1' && tb._dpBandMid === midY && x.style.getPropertyValue('top') === (midY - X_SIZE / 2) + 'px') return;
    tb._dpBandMid = midY;

    if (getComputedStyle(tb).position === 'static') tb.style.setProperty('position', 'relative', 'important');

    function imp(el, prop, val) { el.style.setProperty(prop, val, 'important'); }
    imp(x, 'position', 'absolute');
    imp(x, 'left', 'auto');
    imp(x, 'right', X_RIGHT + 'px');
    imp(x, 'top', (midY - X_SIZE / 2) + 'px');
    imp(x, 'bottom', 'auto');
    imp(x, 'transform', 'none');
    imp(x, 'margin', '0');
    imp(x, 'width', X_SIZE + 'px');
    imp(x, 'height', X_SIZE + 'px');
    imp(x, 'display', 'flex');
    imp(x, 'align-items', 'center');
    imp(x, 'justify-content', 'center');
    imp(x, 'padding', '0');
    imp(x, 'z-index', '30');
    var svg = x.querySelector('svg');
    if (svg) { imp(svg, 'width', '15px'); imp(svg, 'height', '15px'); }   /* v1117 */

    if (tag) {
      imp(tag, 'position', 'absolute');
      imp(tag, 'left', 'auto');
      imp(tag, 'right', (X_RIGHT + X_SIZE + GAP) + 'px');  // fester Abstand links vom X
      imp(tag, 'top', midY + 'px');
      imp(tag, 'transform', 'translateY(-50%)');
      imp(tag, 'margin', '0');
      imp(tag, 'white-space', 'nowrap');
    }
    tb.dataset.dpBandFixed = '1';
  }

  function fixAll() {
    try {
      document.querySelectorAll('.dp-modal-topband').forEach(function (tb) { fixOne(tb); });
    } catch (e) {}
  }

  function boot() {
    fixAll();
    try {
      var _raf = 0;   /* cockpit-tempo-2 · ein Durchgang je Bild, nicht einer je Änderung */
      new MutationObserver(function () {
        // rAF: erst nach Layout messen
        if (!document.querySelector('.dp-modal-topband')) return;
        if (!_raf) _raf = requestAnimationFrame(function () { _raf = 0; fixAll(); });
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    window.addEventListener('resize', function () { requestAnimationFrame(fixAll); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window._dpBandFix = fixAll;
})();
