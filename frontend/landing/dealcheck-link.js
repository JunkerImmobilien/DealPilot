/* ═══════════════════════════════════════════════════════════════════════
   dealcheck-link.js · landing-link-1 (02.12.2026)
   Deal-Check und Haus-Check per Link vorbelegt öffnen, z. B. von
   junker-immobilien.io (Sitzung Junker Immobilien, Auftrag über den Koordinator).

     https://dealpilot.immo/#dealcheck&kp=180000&nkm=1050&plz=32609&quelle=junker
     https://dealpilot.immo/haus-check.html#dealcheck&kp=320000&wfl=120&bj=1985&plz=32609&quelle=junker

   Die Werte stehen NUR im Fragment (gehen an keinen Server). Jedes Feld ist
   optional, ganze Zahlen; die PLZ immer als Zeichenkette mit fünf Ziffern
   (führende Null bleibt, z. B. 01067). Unplausible oder unbekannte Werte
   werden still verworfen, nie durch einen erfundenen Wert ersetzt.
   Stehen alle Pflichtangaben da, erscheint das Ergebnis sofort (wie nach
   „prüfen“), sonst sind die Felder gefüllt und das erste fehlende hat den Fokus.
   Danach steht in der Adresszeile nur noch #dealcheck.

   Herkunft „quelle“: nur aus der Weißliste QUELLEN, wird in sessionStorage
   (dp_quelle) gemerkt und mitgegeben: Registrieren-Links (&quelle=),
   „In DealPilot weiterrechnen“ (#dc=…&quelle=, dp2-dealcheck.js) und die
   Käufe (Einzel-Check, Haus-Check, Stripe-metadata quelle, Weißliste auch
   im Backend: services/einzelcheck.js quelleSauber). Keine personenbezogene Angabe.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var QUELLEN = ['junker'];
  var JAHR = new Date().getFullYear();

  function merke(q) { try { sessionStorage.setItem('dp_quelle', q); } catch (e) {} }
  function quelle() { try { var q = sessionStorage.getItem('dp_quelle'); return QUELLEN.indexOf(q) >= 0 ? q : null; } catch (e) { return null; } }

  /* Registrieren-Links tragen die Herkunft mit (die App kann sie lesen, sobald sie es braucht) */
  function links() {
    var q = quelle(); if (!q) return;
    [].forEach.call(document.querySelectorAll('a[href*="register=1"]'), function (a) {
      var h = a.getAttribute('href') || ''; if (/[?&]quelle=/.test(h)) return;
      var i = h.indexOf('#'), vor = i < 0 ? h : h.slice(0, i), nach = i < 0 ? '' : h.slice(i);
      a.setAttribute('href', vor + (vor.indexOf('?') < 0 ? '?' : '&') + 'quelle=' + q + nach);
    });
  }

  var h = location.hash || '';
  if (!/^#dealcheck&/.test(h)) { links(); setTimeout(links, 2500); return; }

  var p; try { p = new URLSearchParams(h.slice('#dealcheck&'.length)); } catch (e) { return; }
  function ganz(k, min, max) {
    var v = p.get(k); if (v == null || !/^\d{1,9}$/.test(v)) return null;
    var n = parseInt(v, 10); return n >= min && n <= max ? n : null;
  }
  var w = {
    kp: ganz('kp', 10000, 50000000),
    nkm: ganz('nkm', 50, 500000),
    wfl: ganz('wfl', 10, 5000),
    bj: ganz('bj', 1800, JAHR + 5),
    plz: /^\d{5}$/.test(p.get('plz') || '') ? p.get('plz') : null   /* Zeichenkette, die führende Null bleibt */
  };
  var q = String(p.get('quelle') || '').toLowerCase();
  if (QUELLEN.indexOf(q) >= 0) merke(q);
  /* Adresszeile auf den Anker zurück, ohne neu zu laden oder zu springen */
  try { history.replaceState(null, '', location.pathname + location.search + '#dealcheck'); } catch (e) {}
  links(); setTimeout(links, 2500);

  function tausend(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function setze(id, v) {
    var e = document.getElementById(id); if (!e || v == null) return false;
    e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  /* landing-einbettung-dc-1 · in der Einbettung (dealcheck-einbettung.html) wählt dealcheck-einbettung.js den Reiter */
  var haus = /haus-check/.test(location.pathname) || window._dpEinbettungHaus === true;
  var rahmen = window._dpDcEinbettung === true;   /* im iframe nicht scrollen: scrollIntoView zöge die Elternseite mit */

  function los() {
    var sec = document.getElementById('dealcheck');
    if (haus) {
      if (!document.getElementById('egKp') || !document.getElementById('egStart')) return false;
      setze('egKp', w.kp != null ? tausend(w.kp) : null); setze('egWfl', w.wfl); setze('egBj', w.bj); setze('egPlz', w.plz);
      if (sec && !rahmen) sec.scrollIntoView({ block: 'start' });
      /* Ergebnis sofort nur, wenn Kaufpreis, Wohnfläche, Baujahr und PLZ aus dem Link kommen (sonst rechneten Beispielwerte mit) */
      /* Ergebnis sofort: so lange erneut starten, bis die Rückseite steht (höchstens 15 Mal alle 0,8 s). Ein einzelner
         Klick nach 0,7 s griff bei kaltem Laden nicht (Befund Junker-Sitzung 02.12.2026: Felder voll, Ergebnis blieb aus):
         Kern, Reiter oder Zinsabruf waren noch nicht so weit. Geklickt wird nur, wenn der Knopf sichtbar und frei ist. */
      if (w.kp != null && w.wfl != null && w.bj != null && w.plz) {
        var v = 0;
        (function starte() {
          var b = document.getElementById('egStart'), hi = document.getElementById('egHinten');
          if (!b || !hi || !hi.hidden || v++ > 15) return;
          if (!b.disabled && b.offsetParent && (window.DpEigennutzerKern || window.DemoEigennutzer)) b.click();
          setTimeout(starte, 800);
        })();
      }
      else { var f = [['egKp', w.kp], ['egWfl', w.wfl], ['egBj', w.bj], ['egPlz', w.plz]].filter(function (x) { return x[1] == null; })[0]; if (f && document.getElementById(f[0])) document.getElementById(f[0]).focus({ preventScroll: true }); }
      return true;
    }
    if (!document.getElementById('dcKp') || !document.getElementById('dkDreh')) return false;
    setze('dcKp', w.kp != null ? tausend(w.kp) : null); setze('dcNkm', w.nkm != null ? tausend(w.nkm) : null);
    setze('dcPlz', w.plz); setze('dcWfl', w.wfl); setze('dcBj', w.bj);
    if (sec && !rahmen) sec.scrollIntoView({ block: 'start' });
    /* Ergebnis erst, wenn der Zins da ist: solange die Karte nicht gedreht ist, alle 0,7 s erneut (höchstens 8 Mal) */
    if (w.kp != null && w.nkm != null && w.plz) {
      var v = 0;
      (function drehe() {
        var k = document.getElementById('dkKarte'), b = document.getElementById('dkDreh');
        if (!k || !b || k.classList.contains('gedreht') || v++ > 8) return;
        b.click(); setTimeout(drehe, 700);
      })();
    }
    else { var g = [['dcKp', w.kp], ['dcNkm', w.nkm], ['dcPlz', w.plz]].filter(function (x) { return x[1] == null; })[0]; if (g && document.getElementById(g[0])) document.getElementById(g[0]).focus({ preventScroll: true }); }
    return true;
  }
  var n = 0;
  (function warte() { if (los()) return; if (n++ < 60) setTimeout(warte, 250); })();
})();
