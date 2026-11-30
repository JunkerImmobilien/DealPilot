/* ═══════════════════════════════════════════════════════════════════════
   landing-kopf.js · landing-kopf-1 (30.11.2026)
   Kopf und Startbild nach Entwurf 3.01 (siehe landing-kopf.css).
   - Kopf wird beim Rollen fest (Obsidian), die obere Zeile klappt weg.
   - „Produkte“ (Mega-Menü) und „Wissen“ öffnen per Maus (nur feiner Zeiger) und per Klick,
     Esc und Klick daneben schließen, aria-expanded wird mitgeführt.
   - Am Handy: Menü-Knopf mit Akkordeon, Esc schließt.
   - Das Video im Rahmen lädt erst nach dem Laden der Seite (Poster zuerst), nicht bei Datensparmodus
     und nicht bei „weniger Bewegung“.
   - Aktiver Menüpunkt beim Rollen über die Abschnitte der Seite.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var kopf = document.getElementById('lk-kopf');
  if (!kopf) return;
  var burger = document.getElementById('lk-burger');
  var panel = document.getElementById('lk-panel');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fein = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ── fest beim Rollen ── */
  function fest() { kopf.classList.toggle('lk-fest', window.scrollY > 30); panelTop(); }
  window.addEventListener('scroll', fest, { passive: true });
  fest();

  /* ── Handy-Menü ── */
  function panelTop() { if (panel) panel.style.top = Math.round(kopf.getBoundingClientRect().bottom) + 'px'; }
  function zu() {
    if (!burger) return;
    kopf.classList.remove('lk-auf');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Menü öffnen');
  }
  if (burger) {
    burger.addEventListener('click', function () {
      var auf = !kopf.classList.contains('lk-auf');
      kopf.classList.toggle('lk-auf', auf);
      burger.setAttribute('aria-expanded', auf ? 'true' : 'false');
      burger.setAttribute('aria-label', auf ? 'Menü schließen' : 'Menü öffnen');
      panelTop();
    });
  }
  if (panel) {
    panel.addEventListener('click', function (e) { if (e.target === panel) zu(); });
    panel.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', zu); });
    panel.querySelectorAll('.lk-acc-b').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = document.getElementById(b.getAttribute('aria-controls'));
        var auf = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', auf ? 'true' : 'false');
        if (p) p.hidden = !auf;
      });
    });
  }
  window.addEventListener('resize', function () { if (window.innerWidth > 980) zu(); panelTop(); });

  /* ── Menüs am Rechner ── */
  var mlis = [].slice.call(kopf.querySelectorAll('.lk-hat-m')), tmr;
  function setM(li, auf) {
    li.classList.toggle('lk-auf', auf);
    var b = li.querySelector('.lk-tl'); if (b) b.setAttribute('aria-expanded', auf ? 'true' : 'false');
    kopf.classList.toggle('lk-mauf', mlis.some(function (x) { return x.classList.contains('lk-auf'); }));
  }
  function alleZu() { mlis.forEach(function (li) { setM(li, false); }); }
  mlis.forEach(function (li) {
    var b = li.querySelector('.lk-tl');
    /* Ein Klick auf ein Menü, das gerade per Maus aufgegangen ist, lässt es offen (sonst schloss der Klick es sofort
       wieder, auf Staging gemessen). Erst ein zweiter Klick schließt. */
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var offen = li.classList.contains('lk-auf');
      var auf = offen && !li._perKlick ? true : !offen;
      alleZu(); setM(li, auf); li._perKlick = auf;
    });
    li.addEventListener('mouseenter', function () {
      if (!fein.matches) return; clearTimeout(tmr);
      mlis.forEach(function (x) { if (x !== li) setM(x, false); });
      if (!li.classList.contains('lk-auf')) li._perKlick = false;
      setM(li, true);
    });
    li.addEventListener('mouseleave', function () {
      if (!fein.matches) return; clearTimeout(tmr);
      tmr = setTimeout(function () { setM(li, false); }, 160);
    });
    li.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', alleZu); });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.lk-hat-m')) alleZu(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var offen = mlis.filter(function (li) { return li.classList.contains('lk-auf'); })[0];
    alleZu(); if (offen) offen.querySelector('.lk-tl').focus();
    if (kopf.classList.contains('lk-auf')) { zu(); if (burger) burger.focus(); }
  });

  /* ── aktiver Punkt beim Rollen ── */
  var spuren = [
    ['dealcheck', 'produkte'], ['einlesen', 'produkte'], ['workflow', 'produkte'],
    ['pricing', 'preise'], ['fuer-partner', 'partner'], ['partner', 'partner'], ['ratgeber', 'wissen']
  ];
  var tops = kopf.querySelectorAll('[data-lk-top]');
  function spur() {
    var y = window.scrollY + window.innerHeight * 0.35, akt = '';
    spuren.forEach(function (s) { var el = document.getElementById(s[0]); if (el && el.offsetTop <= y) akt = s[1]; });
    if (window.scrollY < 200) akt = '';
    tops.forEach(function (el) {
      /* data-lk-top sitzt bei Produkte/Wissen am li, die Markierung gehört an den Knopf (.lk-tl) */
      var ziel = el.classList.contains('lk-tl') ? el : el.querySelector('.lk-tl');
      if (ziel) ziel.classList.toggle('lk-akt', el.getAttribute('data-lk-top') === akt);
    });
  }
  window.addEventListener('scroll', spur, { passive: true });
  spur();

  /* ── Video im Rahmen: erst Poster, dann das Video ── */
  var v = document.querySelector('.lk-video[data-src]');
  function lohnt() {
    try { if (navigator.connection && navigator.connection.saveData) return false; } catch (e) {}
    return !still.matches;
  }
  function los() {
    if (!v || v.getAttribute('src') || !lohnt()) return;
    var webm = v.getAttribute('data-webm'), mp4 = v.getAttribute('data-src');
    var src = (webm && v.canPlayType && v.canPlayType('video/webm; codecs="vp9"')) ? webm : mp4;
    v.setAttribute('src', src);
    v.muted = true;
    var p = v.play && v.play(); if (p && p.catch) p.catch(function () {});
  }
  if (document.readyState === 'complete') setTimeout(los, 400);
  else window.addEventListener('load', function () { setTimeout(los, 400); });
})();
