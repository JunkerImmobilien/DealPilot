/* demo-hero-3d-1 (H1, 29.11.2026) · Ablauf auf dem Laptop-Bildschirm.
   1 Exposé fliegt ein und wird gelesen, die Adresse tippt sich, die Kacheln füllen sich.
   2 Parallel steigt die Hero-Karte ein, der Ring zählt auf 87, dann reißt sie in Investment 81 und
     Finanzierung 97 (landing-faecher.js heroRiss, unverändert wie auf der Startseite).
   3 Danach meldet die Seite dem Eltern-Dokument „fertig“, das blendet zu den Videos über.
   Kachelwerte: DealKpis.compute() am Beispiel der Hero-Karte (Exposé + Darlehensvertrag + WEG-Protokoll aus
   landing-faecher.js D.unterlagen: kp 180.000, NK 10,5 %, NKM 1.300, Hausgeld n. u. 1.500 €/Jahr, Darlehen 168.900,
   3,6 % Zins, 2 % Tilgung). Gemessen 29.11.2026 mit den echten Kernen in Node: Cashflow 386,80 €/Monat, Bruttorendite 8,67 %.
   Lädt der Kern nicht, stehen genau diese Messwerte als Rückfall. */
(function () {
  'use strict';
  var ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var BSP = { kp: 180000, nkPct: 10.5, nkm: 1300, bwkNul: 1500, d1: 168900, zins: 3.6, tilg: 2 };
  var RUECKFALL = { cf: 386.8, bmy: 8.666666666666668 };

  /* demo-hero-3d-geraet-2 · Beim Aufklappen fliegen die zwei Score-Karten ein, ihr Inhalt (.zs-pad) blendet in
     landing-faecher.js erst nach 520 ms aus Deckkraft 0 und Unschärfe ein. Gemessen 29.11.2026 (Bildreihe alle 0,3 s):
     dazwischen standen zwei LEERE weiße Karten, bei langsamer Grafik deutlich länger. Hier, nur auf dem Laptop-
     Bildschirm (eigenes Dokument, die Startseite bleibt unberührt), startet der Inhalt sofort und halb sichtbar. */
  if (Element.prototype.animate) {
    var animOrig = Element.prototype.animate;
    Element.prototype.animate = function (kf, o) {
      if (this.classList && this.classList.contains('zs-pad')) {
        kf = [{ opacity: .6 }, { opacity: 1 }];
        o = Object.assign({}, o, { delay: 0, duration: 420 });
      }
      return animOrig.call(this, kf, o);
    };
  }
  function $(s) { return document.querySelector(s); }
  function eur(n, nachkomma) { return n.toLocaleString('de-DE', { minimumFractionDigits: nachkomma || 0, maximumFractionDigits: nachkomma || 0 }) + ' €'; }
  function melde(art) { try { parent.postMessage({ dpBildschirm: art }, location.origin); } catch (e) {} }

  /* Stufenwort aus der einen Quelle (score-tiers.js), sobald der Kern da ist */
  function stufe() {
    var el = $('[data-stufe]');
    if (el && window.ScoreTier && ScoreTier.stufe) el.textContent = ScoreTier.stufe(+el.dataset.stufe).wort;
  }
  function kerne(fertig) {
    var h = location.hostname, app = /(^|\.)staging\.dealpilot\.immo$/.test(h) || /^(localhost|127\.0\.0\.1)$/.test(h) ? 'https://app.staging.dealpilot.immo/' : 'https://app.dealpilot.immo/';
    /* dieselben Dateien und Buster wie dealcheck-laden.js */
    var liste = ['js/dscr-engine.js?v=v4440', 'js/deal-kpis.js?v=v3215', 'js/score-tiers.js?v=v3254'], n = 0;
    liste.forEach(function (s) {
      var e = document.createElement('script'); e.src = app + s; e.async = false;
      e.onload = e.onerror = function () { if (++n === liste.length) fertig(); };
      document.body.appendChild(e);
    });
  }
  function werte() {
    var w = { cf: RUECKFALL.cf, bmy: RUECKFALL.bmy };
    try {
      if (window.DealKpis && DealKpis.compute) {
        var nk = BSP.kp * BSP.nkPct / 100, ek = BSP.kp + nk - BSP.d1;
        var k = DealKpis.compute({ kp: BSP.kp, nk: nk, nkm: BSP.nkm, ze: 0, bwk_ul: 0, bwk_nul: BSP.bwkNul, d1: BSP.d1, d1z: BSP.zins, d1t: BSP.tilg,
          ek: ek, svw: 0, afa: 0, grenz: 0, ekInklNkLtv: false });
        if (isFinite(k.cf_m)) w.cf = k.cf_m;
        if (isFinite(k.bmy)) w.bmy = k.bmy;
      }
    } catch (e) {}
    return w;
  }
  function zaehle(el, ziel, ms, form) {
    if (ruhig) { el.textContent = form(ziel); return; }
    var t0 = performance.now();
    (function schritt(t) {
      var p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = form(ziel * e);
      if (p < 1) requestAnimationFrame(schritt);
    })(t0);
  }
  function tippe(el, text, ms, fertig) {
    var cur = $('.scr-cursor');
    if (ruhig) { el.textContent = text; if (cur) cur.style.display = 'none'; return fertig && fertig(); }
    var i = 0, d = ms / text.length;
    (function weiter() {
      el.textContent = text.slice(0, ++i);
      if (cur) cur.style.left = (14 + el.offsetWidth + 2) + 'px';
      if (i < text.length) setTimeout(weiter, d); else if (fertig) fertig();
    })();
  }

  function ablauf() {
    var datei = $('.scr-datei'), lauf = $('.scr-lauf i'), laufT = $('.scr-lauf-t'), haken = $('.scr-haken');
    var kach = [].slice.call(document.querySelectorAll('.scr-kacheln [data-k]'));
    var form = {
      kp: function (x) { return eur(Math.round(x / 1000) * 1000); },
      nkm: function (x) { return eur(Math.round(x)); },
      cf: function (x) { return (x >= 0 ? '+' : '') + eur(Math.round(x)); },
      bmy: function (x) { return x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %'; }
    };
    function kachelnLos() {
      var w = werte(), ziel = { kp: BSP.kp, nkm: BSP.nkm, cf: w.cf, bmy: w.bmy };
      kach.forEach(function (k, i) {
        setTimeout(function () { k.classList.add('an'); zaehle(k.querySelector('b'), ziel[k.dataset.k], 900, form[k.dataset.k]); }, ruhig ? 0 : i * 230);
      });
    }
    if (ruhig) {
      datei.style.opacity = 1; datei.style.transform = 'none'; haken.style.transform = 'scale(1)'; lauf.style.width = '100%'; laufT.style.opacity = 1;
      tippe($('[data-tipp]'), $('[data-tipp]').dataset.tipp, 0); kachelnLos(); melde('fertig'); return;
    }
    setTimeout(function () { datei.style.opacity = 1; datei.style.transform = 'none'; }, 250);
    setTimeout(function () { lauf.style.width = '100%'; }, 900);
    setTimeout(function () { haken.style.transform = 'scale(1)'; laufT.style.opacity = 1; }, 1900);
    setTimeout(function () { tippe($('[data-tipp]'), $('[data-tipp]').dataset.tipp, 900); }, 700);
    setTimeout(kachelnLos, 2000);
    /* „fertig“ erst, wenn die zwei Scores wirklich stehen: heroRiss startet nur, solange die Karte im Blick ist
       (am Handy liegt der Bildschirm anfangs unter dem Text). Danach 4 s zum Lesen. */
    var w = setInterval(function () {
      var zw = $('.n6-hk-zwei');
      if (zw && zw.style.display !== 'none') { clearInterval(w); setTimeout(function () { melde('fertig'); }, 4500); }
    }, 250);
  }

  kerne(function () { stufe(); });
  if (document.readyState === 'complete') ablauf(); else addEventListener('load', ablauf);
})();
