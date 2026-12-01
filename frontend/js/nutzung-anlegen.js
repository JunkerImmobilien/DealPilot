/* nutzung-anlegen.js · v5420e5 — Vermieten oder Selbst nutzen, gefragt beim Anlegen

   Marcel 30.11.2026: „das ‚selbst genutzt‘ muss nicht in der Objekt Kartei im menü stehen bei jeder einheit.
   aber ich möchte danach sortieren können. das Vermieten oder Selbstgenutzt wäre doch top zu fragen wenn man ein
   Objekt neu anlegt oder?“

   Nur mit der Vorschau-Funktion eigennutzer (DpVorschau.frei('eigennutzer')). Ohne sie bleibt newObj() unberührt.

   Was sie tut: Ein Mensch legt in der App ein Objekt an (Seitenleiste „+ Neues Objekt“, Aktionsmenü, Handy-Leiste,
   leere Liste, Knopf im Dashboard, alle rufen newObj() ohne Argument). Dann erscheint vorher ein kleines Fenster
   „Wofür ist das Objekt?“ mit zwei Knöpfen. Ein Klick wählt und legt an. × oder Esc legen nichts an.
   Ein Klick daneben schließt nicht (Marcel 24.11.2026).

   Die Wahl setzt dasselbe Feld wie der Umschalter im Reiter Objekt: _nutzung (eigennutzer-app.js DpEigApp.nutzung),
   kein zweites Feld.

   Was sie NICHT tut: Aufrufe mit Argument (newObj({ohneAuswahl:true}) aus Quick-Check/QuickBoarding, Deal-Check-
   Übernahme, Paket-Import, Onboarding, Überführung) laufen still durch und bleiben Vermieten, ebenso alles, was das
   Backend anlegt (Telegram, Flow-API). Duplizieren kopiert die Daten samt _nutzung des Originals.

   Warum ein eigenes Skript und nicht die Checkliste neues-objekt-quellen.js: die ist seit v1697 auf Marcels Wunsch
   ausgehängt („nimm bitte auch das Modal bei neues Objekt anlegen erstmal raus“). Sie wieder einzuhängen hieße, ihre
   Datenquellen-Frage mit zurückzuholen.

   Umhüllung: newobj-fixes.js, object-actions.js und auto-save.js legen sich ebenfalls um window.newObj und geben
   ihre Marken weiter. Diese Hülle hält ihr Original selbst fest (siehe neues-objekt-quellen.js v1695) und prüft
   per Wache, ob sie noch außen liegt. Gibt eine spätere Hülle die Marke __nu nicht weiter, legt die Wache eine neue
   darüber, mit der alten als Original. Ein Ring entsteht nicht, weil `laeuft` den inneren Aufruf durchreicht. */
(function () {
  'use strict';
  if (window.DpNutzungAnlegen) return;

  try { if (window.DpVorschau) DpVorschau.frei('eigennutzer'); } catch (e) {}
  function eigFrei() { try { return !!(window.DpVorschau && DpVorschau.istFrei && DpVorschau.istFrei('eigennutzer') === true); } catch (e) { return false; } }

  var CSS = '.dpnu-ov{position:fixed;inset:0;z-index:2147482400;display:grid;place-items:center;padding:16px;background:rgba(5,5,5,.55)}'
    + '.dpnu-k{width:min(460px,100%);background:#FDFCFA;border:1px solid #CEC6B6;border-radius:4px;padding:18px 20px 20px;color:#1A1A18;box-shadow:0 18px 50px rgba(0,0,0,.35)}'
    + '.dpnu-kopf{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}'
    + '.dpnu-kopf b{font-family:"Space Grotesk",system-ui,sans-serif;font-size:17px}'
    + '.dpnu-x{border:0;background:transparent;font-size:22px;line-height:1;cursor:pointer;color:#6B645A;padding:2px 6px}'
    + '.dpnu-x:hover{color:#1A1A18}'
    + '.dpnu-frage{margin:2px 0 14px;font-size:13px;color:#6B645A}'
    + '.dpnu-wahl{display:grid;grid-template-columns:1fr 1fr;gap:9px}'
    + '.dpnu-wahl button{font:600 14px Inter,sans-serif;padding:14px 13px;border-radius:3px;cursor:pointer;text-align:left;border:1px solid #CEC6B6;background:transparent;color:#1A1A18;line-height:1.25}'
    + '.dpnu-wahl button small{display:block;font-weight:400;font-size:11.5px;color:#6B645A;margin-top:4px}'
    + '.dpnu-wahl button:hover,.dpnu-wahl button:focus-visible{border-color:var(--wl-c9a84c,#C9A84C);background:var(--wl-fbf6e9,#FBF6E9);outline:none;box-shadow:inset 0 0 0 1px var(--wl-c9a84c,#C9A84C)}'
    + '@media (max-width:480px){.dpnu-wahl{grid-template-columns:1fr}}';

  function css() {
    if (document.getElementById('dpnu-css')) return;
    var s = document.createElement('style'); s.id = 'dpnu-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  /** Fenster zeigen. weiter(n) mit n = 'vermieten' | 'eigen', bei × oder Esc gar nicht. */
  function frage(weiter) {
    var alt = document.getElementById('dpnu'); if (alt) alt.remove();
    css();
    var ov = document.createElement('div');
    ov.id = 'dpnu'; ov.className = 'dpnu-ov';
    ov.innerHTML = '<div class="dpnu-k dpnu-nutzung" role="dialog" aria-modal="true" aria-label="Neues Objekt">'
      + '<div class="dpnu-kopf"><b>Neues Objekt</b><button type="button" class="dpnu-x" aria-label="Schließen">×</button></div>'
      + '<p class="dpnu-frage">Wofür ist das Objekt?</p>'
      + '<div class="dpnu-wahl">'
      + '<button type="button" data-n="vermieten">Vermieten<small>Rendite, Cashflow, Investor-Score</small></button>'
      + '<button type="button" data-n="eigen">Selbst nutzen<small>Haus-Score, Leistbarkeit, Kaufen oder mieten</small></button>'
      + '</div></div>';
    document.body.appendChild(ov);
    function esc(e) { if (e.key === 'Escape' && document.getElementById('dpnu')) { e.stopPropagation(); zu(); } }
    function zu() { ov.remove(); document.removeEventListener('keydown', esc, true); }
    document.addEventListener('keydown', esc, true);
    ov.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.dpnu-x')) { zu(); return; }
      var b = e.target.closest ? e.target.closest('.dpnu-wahl button') : null;
      if (!b) return;   /* Klick daneben schließt nicht */
      var n = b.getAttribute('data-n') === 'eigen' ? 'eigen' : 'vermieten';
      zu(); weiter(n);
    });
    try { ov.querySelector('.dpnu-wahl button').focus(); } catch (e) {}
  }

  /** Nutzung am frisch angelegten Objekt setzen. Erst sofort ins Feld (dann speichert die leere Karte aus
      newobj-fixes.js schon mit „eigen“), danach, wenn deren Sicherung durch ist, einmal über den Umschalter
      (DpEigApp.nutzung setzt Nutzungsart, Ansicht und speichert). */
  function setzen(n) {
    if (n !== 'eigen') return;
    var f = document.getElementById('_nutzung'); if (f) f.value = 'eigen';
    var t0 = Date.now();
    (function warten() {
      var bereit = window._currentObjKey && !window._dpEmptyCardSaving;
      if (!bereit && Date.now() - t0 < 4000) return setTimeout(warten, 150);
      try { if (window.DpEigApp && DpEigApp.nutzung) DpEigApp.nutzung('eigen'); else if (f) f.value = 'eigen'; } catch (e) {}
    })();
  }

  var laeuft = false;
  function umhuellen() {
    var orig = window.newObj;
    if (typeof orig !== 'function' || orig.__nu) return;
    var huelle = function (opt) {
      if (opt !== undefined || laeuft || !eigFrei()) return orig.apply(this, arguments);
      var selbst = this, args = arguments;
      frage(function (n) {
        var r;
        laeuft = true;
        try { r = orig.apply(selbst, args); }
        catch (e) { r = null; try { console.error('[nutzung-anlegen] Anlegen fehlgeschlagen:', e); } catch (x) {} }
        finally { laeuft = false; }
        if (r && typeof r.then === 'function') r.then(function () { setzen(n); }, function () {});
        else setzen(n);
      });
    };
    huelle.__nu = true;
    /* Marken der anderen Hüllen weitergeben, damit sie sich nicht erneut darumlegen */
    ['_v434Wrapped', '_dpWrapped', '__nq'].forEach(function (k) { if (orig[k]) huelle[k] = orig[k]; });
    window.newObj = huelle;
  }

  var n = 0;
  (function wache() {
    if (!window.newObj || !window.newObj.__nu) umhuellen();
    if (n++ < 120) setTimeout(wache, 250);
  })();
  window.addEventListener('load', function () { setTimeout(function () { if (!window.newObj || !window.newObj.__nu) umhuellen(); }, 400); });

  window.DpNutzungAnlegen = { frage: frage, version: 'v5420e5' };
})();
