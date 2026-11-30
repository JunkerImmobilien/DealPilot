'use strict';
/**
 * mb-whitelabel.js (W36) — Whitelabel fuer die Marktbericht-App.
 *
 * WARUM EIGENES MODUL: marktbericht-app/index.html laeuft in einem IFRAME —
 * ein eigenes Dokument. Der Override im Elterndokument kommt hier nicht rein.
 * Exakt dieselbe Lage wie beim Quick-Check (qc-whitelabel.js, W18).
 *
 * Das iframe ist same-origin -> localStorage (ji_token) und /api/v1 erreichbar.
 * Es holt sein Branding selbst und uebergibt es an die Override-Ebene, die
 * hier ebenfalls geladen wird. Die setzt die Gold- und wl-Tokens dann auf
 * das documentElement DIESES Dokuments.
 */
(function () {
  function boot() {
    var tok = null;
    try { tok = localStorage.getItem('ji_token'); } catch (e) {}
    if (!tok) return;                       /* nicht eingeloggt -> DealPilot-Optik */
    if (!window.DealPilotWhitelabel) {      /* Override noch nicht da */
      return setTimeout(boot, 400);
    }
    var base = window.JI_API_BASE || '/api/v1';
    fetch(base + '/reseller-invite/my-branding', { headers: { Authorization: 'Bearer ' + tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var b = j && j.branding;
        if (!b) return;                     /* kein Mandant -> nichts tun */
        /* v5400d1e · window._mbMarkenName und window._mbMarke (v2273/v3299) fielen mit dem klassischen
           PDF-Deckblatt (app.js exportPdf) weg; das Marktbericht-PDF nimmt die Marke im PDF-Dienst selbst. */
        window.DealPilotWhitelabel.apply({
          accent: b.brand_accent, accentHi: b.brand_accent_hi, accentLo: b.brand_accent_lo,
          obsidian: b.brand_obsidian, name: b.brand_name, logo: b.brand_logo_b64,
          logoDunkel: b.brand_logo_auf_dunkel || '', logoHell: b.brand_logo_auf_hell || ''   /* v3299 */
        });
      })
      .catch(function () { /* Branding ist Kuer, nie berichtsblockierend */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
