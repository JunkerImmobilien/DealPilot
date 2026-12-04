'use strict';
/* ═════════════════════════════════════════════════════════════════════
   pilot-tower.js · v2188, seit pilotprod-2 (06.12.2026) nur noch Brücke und Sprünge

   Bis zur Abnahme des EINEN Piloten (pilot-eins.js) stand hier der „Tower“: ein dunkles Fenster auf F1
   mit eigener Suche und einer fliegenden Figur. Marcel am 06.12.2026: „Rest ist gut so machen“, damit
   ist die Oberfläche entfernt. Was bleibt:
   · Im Quick-Check- und Marktbericht-Fenster (eigene Dokumente, iframe) läuft diese Datei als Brücke:
     sie fängt F1 und ? ab und ruft den Piloten des Elternfensters (Memory: iframe-erbt-nichts).
   · Im Hauptfenster das Ziel dieser Brücke (rufen) und fliegeNach für Sprünge in die App.
   ═════════════════════════════════════════════════════════════════════ */
(function () {
  if (window.DealPilotPilot) return;

  /* ── Brücke im iframe ─────────────────────────────────────────────── */
  var eltern = null;
  try { if (window.parent && window.parent !== window && window.parent.DealPilotPilot) eltern = window.parent.DealPilotPilot; } catch (e) { eltern = null; }
  function tippt(el) {
    if (!el) return false;
    var t = (el.tagName || '').toUpperCase();
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  }
  function beschrift(el) {
    if (!el) return '';
    try { if (el.labels && el.labels[0]) return el.labels[0].textContent.replace(/\s+/g, ' ').trim(); } catch (e) {}
    var f = el.closest && el.closest('.f, .qc-field, .field, label');
    var lab = f && f.querySelector && f.querySelector('label');
    return (lab ? lab.textContent : (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder'))) || '').replace(/\s+/g, ' ').trim();
  }
  if (eltern) {
    var _letzt = null;
    document.addEventListener('mouseover', function (e) { _letzt = e.target; }, true);
    document.addEventListener('keydown', function (e) {
      var ae = document.activeElement;
      if (e.key === 'F1' || (e.key === '?' && !tippt(ae))) {
        e.preventDefault();
        var el = tippt(ae) ? ae : _letzt;
        var titel = beschrift(el);
        try { eltern.rufen({ titel: titel, quelle: 'Quick-Check' }); } catch (x) {}
      }
    }, true);
    window.DealPilotPilot = { bruecke: true };
    return;
  }

  /* ── Im Hauptfenster: nur noch Brückenziel und Sprünge ─────────────────
     pilotprod-2 (Marcel 06.12.2026, Abnahme des Piloten): die Tower-Oberfläche (dunkles Fenster, eigene
     Suche, fliegende Figur #dp-pilot, Ruheort-Wahl) ist entfernt. F1 und ? fängt pilot-eins.js am window ab
     und öffnet den EINEN Piloten. Hier bleiben:
     · rufen(von): Ziel der Brücke aus Quick-Check und Marktbericht, öffnet den Piloten mit dem Feld
     · fliegeNach(z): Sprung in die App (Atlas, Hilfe, Aktion, Funktion, Reiter, Feld), vom Piloten und vom
       Prozess-Atlas genutzt; das Feld wird ins Bild gescrollt und kurz golden umrandet
     · einstellungenHtml(): Abschnitt „Pilot“ in Einstellungen › Allgemein
     · ort()/setOrt(): Rest der Ruheort-Wahl, die das Setup (onboarding.js, Schritt Hilfe) noch schreibt. */
  function css() {
    if (document.getElementById('dp-pilot-css')) return;
    var st = document.createElement('style'); st.id = 'dp-pilot-css';
    st.textContent = '.dp-pilot-spot{box-shadow:0 0 0 3px var(--wl-c9a84c, #C9A84C),0 0 0 10px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 22%, transparent) !important;border-radius:10px;transition:box-shadow .3s}';
    (document.head || document.documentElement).appendChild(st);
  }

  function rufen(von) {
    try { if (window.DpPilot && DpPilot.f1) return DpPilot.f1(von); } catch (e) {}
    return false;
  }

  /* Der Pilot steht seit v3218 als Blase unten rechts, eine Ruheort-Wahl gibt es nicht mehr. */
  function ort() {
    if (window.DealPilotBlase) return 'aus';
    try { var o = localStorage.getItem('dp_pilot_ort'); if (o) return o; } catch (e) {}
    return 'aus';
  }
  function setOrt(o) {
    try { localStorage.setItem('dp_pilot_ort', o); } catch (e) {}
  }
  /* Abschnitt für Einstellungen › Allgemein (settings.js, pdf-wahl.js) */
  function einstellungenHtml() {
    var blase = '';
    if (window.DealPilotBlase) blase = '<label style="display:flex;gap:9px;align-items:flex-start;margin-top:12px;cursor:pointer;font-size:13px;line-height:1.4">'
      + '<input type="checkbox" id="dp-pilot-blase-an" style="margin-top:2px" ' + (DealPilotBlase.istAn && !DealPilotBlase.istAn() ? '' : 'checked ')
      + 'onchange="DealPilotBlase.setzeAn && DealPilotBlase.setzeAn(this.checked)">'
      + '<span><b>Pilot unten rechts anzeigen</b><br><span class="hint" style="color:var(--muted)">Ausgeschaltet rufst du ihn oben über das Fragezeichen oder mit F1. Gilt für dein Konto.</span></span></label>';
    return '<hr class="dvd"><h3 class="set-section-h">Pilot</h3>'
      + '<p class="hint" style="margin-bottom:10px">Der Pilot steht unten rechts, in jeder Ansicht. Unter „Hilfe“ findest du alle Erklärungen, Abläufe und Felder, dazu „Problem melden“ und „Feedback geben“. F1 erklärt das Feld, auf dem du gerade bist. Unter „Co-Pilot · KI“ stellst du Fragen und änderst Werte per Chat („Miete auf 9 €/m² erhöhen“, du bestätigst).</p>'
      + blase
      /* v2204 · N63.7: der Rückweg zu „Nicht mehr anzeigen“ in der geführten Eingabe */
      + '<label style="display:flex;gap:9px;align-items:flex-start;margin-top:12px;cursor:pointer;font-size:13px;line-height:1.4">'
      + '<input type="checkbox" style="margin-top:2px" ' + (window.DpHinweise && DpHinweise.aus('erklaer') ? '' : 'checked ')
      + 'onchange="window.DpHinweise && DpHinweise.setze(\'erklaer\', !this.checked)">'
      + '<span><b>Geführte Eingabe: „Erklär mir das“ anbieten</b><br><span class="hint" style="color:var(--muted)">Der Knopf unter jeder Frage. Ausgeschaltet kannst du trotzdem jederzeit „Erklär mir das“ sagen oder tippen. Gilt für dein Konto, auf allen Geräten.</span></span></label>';
  }

  /* ── Hinfliegen: Reiter, Aktion, Feld, Hilfe, Atlas ───────────────── */
  function reiterFuer(el) {
    var tabs = document.querySelectorAll('.tab[data-target-sec]');
    for (var i = 0; i < tabs.length; i++) {
      var sec = document.getElementById(tabs[i].getAttribute('data-target-sec'));
      if (sec && sec.contains(el)) return tabs[i];
    }
    return null;
  }
  function zeigeAuf(el) {
    if (!el) return;
    css();
    var tab = reiterFuer(el);
    if (tab && !tab.classList.contains('active')) tab.click();
    setTimeout(function () {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
      setTimeout(function () {
        document.querySelectorAll('.dp-pilot-spot').forEach(function (x) { x.classList.remove('dp-pilot-spot'); });
        el.classList.add('dp-pilot-spot');
        setTimeout(function () { el.classList.remove('dp-pilot-spot'); }, 3800);
      }, 450);
    }, tab ? 260 : 0);
  }
  function fliegeNach(z) {
    if (!z) return;
    if (z.atlas != null) {
      if (window.DealPilotAtlas && DealPilotAtlas.oeffne) DealPilotAtlas.oeffne(z.atlas || null, z.station || null);
      return;
    }
    if (z.hilfe) { if (window.DealPilotHilfe && DealPilotHilfe.oeffne) DealPilotHilfe.oeffne(z.hilfe, z.h); else if (window.showHelp) showHelp(); return; }
    if (z.aktion) { if (typeof window.sbActionsAction === 'function') window.sbActionsAction(z.aktion); return; }
    if (z.fn) { if (typeof window[z.fn] === 'function') window[z.fn](); return; }
    if (z.tab) {
      var t = document.querySelector('.tab[data-target-sec="' + z.tab + '"]');
      if (t) { t.click(); setTimeout(function () { var s = document.getElementById(z.tab); if (s) zeigeAuf(s.querySelector('.card') || s); }, 300); }
      return;
    }
    var el = null;
    if (z.tip) { var b = document.querySelector('.dp-tip[data-tip-id="' + z.tip + '"]'); el = b && (b.closest('.f') || b.closest('.card') || b); }
    if (z.feld) { var x = document.getElementById(z.feld); el = x && (x.closest('.f') || x); }
    if (el) zeigeAuf(el);
    else if (window.showToast) try { showToast('Dieses Feld ist im geöffneten Objekt gerade nicht zu sehen.'); } catch (e) {}
  }

  try { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', css); else css(); } catch (e) {}

  window.DealPilotPilot = { rufen: rufen, schliessen: function () {}, fliegeNach: fliegeNach, neuIndex: function () {},
    ort: ort, setOrt: setOrt, einstellungenHtml: einstellungenHtml };
})();
