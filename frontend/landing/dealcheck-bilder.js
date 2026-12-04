/* dealcheck-bilder.js · dc-bilder-1 (04.12.2026) · Bildwechsel hinter der Deal-Check-Karte, nur Darstellung, rechnet nichts.
   Marcel 04.12.2026: „Selbst nutzen“ → Einfamilienhäuser, „Vermieten“ → Mehrfamilienhäuser, je Bild rund 5 s, langsam
   überblendet, leicht unauffällig. Auch in der Einbettung (dealcheck-einbettung.html, junker-immobilien.io).
   Modus: #dealcheck.eg-an (setzt haus-check-landing.js) = Selbst nutzen, sonst Vermieten. Die Startseite kennt nur Vermieten.
   Lädt die Bilder erst, wenn der Abschnitt in die Nähe kommt (IntersectionObserver), wechselt nur, solange er sichtbar ist.
   prefers-reduced-motion: ein ruhiges Bild je Modus, kein Wechsel. Gestaltung in dealcheck-bilder.css. */
(function () {
  'use strict';
  var sec = document.getElementById('dealcheck'); if (!sec || sec.querySelector('.dkb')) return;
  var BASIS = (function () {   /* Pfad relativ zu diesem Skript, damit es aus jeder Landing-Seite gleich lädt */
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^\/]*$/, '') + 'assets/img/dc-bg/' : 'assets/img/dc-bg/';
  })();
  var SETS = { selbst: ['efh-1', 'efh-2', 'efh-3'], verm: ['mfh-1', 'mfh-2', 'mfh-3'] };
  var STEHT = 5000;                     /* so lange steht ein Bild, dazu 1,8 s Überblenden (CSS) */
  var ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var schmal = window.matchMedia && matchMedia('(max-width: 760px)').matches;
  var einb = document.documentElement.classList.contains('dp-dc-einbettung');
  var root = einb ? sec.querySelector('.dk-szene') : sec;
  if (!root) return;

  var ebene = document.createElement('div'); ebene.className = 'dkb'; ebene.setAttribute('aria-hidden', 'true');
  var bilder = {};
  Object.keys(SETS).forEach(function (m) {
    bilder[m] = SETS[m].map(function (n) {
      var b = document.createElement('i'); b.className = 'dkb-b'; b.setAttribute('data-n', n);
      ebene.appendChild(b); return { el: b, n: n, geladen: false };
    });
  });
  root.insertBefore(ebene, root.firstChild);

  function url(n) { return BASIS + n + (schmal ? '-800' : '') + '.webp'; }
  function laden(x, fertig) {
    if (x.geladen) { fertig(true); return; }
    var img = new Image();
    img.onload = function () { x.geladen = true; x.el.style.backgroundImage = 'url("' + img.src + '")'; fertig(true); };
    img.onerror = function () { fertig(false); };
    img.src = url(x.n);
  }

  var modus = null, idx = 0, aktiv = null, sichtbar = false, gestartet = false, uhr = null;
  function modusJetzt() { return sec.classList.contains('eg-an') ? 'selbst' : 'verm'; }
  function zeige(x) {
    if (aktiv === x) return;
    if (aktiv) { aktiv.el.classList.remove('an'); aktiv.el.classList.add('aus'); var alt = aktiv.el; setTimeout(function () { if (!alt.classList.contains('an')) alt.classList.remove('aus'); }, 2000); }
    x.el.classList.remove('aus'); void x.el.offsetWidth;   /* Ken Burns von vorn */
    x.el.classList.add('an'); aktiv = x;
    document.documentElement.classList.add('dkb-an');
  }
  function schritt(neu) {
    var m = modusJetzt();
    if (m !== modus) { modus = m; idx = 0; }
    else if (!neu) idx = (idx + 1) % bilder[m].length;
    var x = bilder[m][idx];
    laden(x, function (ok) {
      if (ok && modusJetzt() === m) zeige(x);
      if (!ruhig) { var n = bilder[m][(idx + 1) % bilder[m].length]; laden(n, function () {}); }   /* nächstes vorladen */
    });
  }
  function takt() {
    clearTimeout(uhr); uhr = null;
    if (ruhig || !sichtbar || document.hidden) return;
    uhr = setTimeout(function () { schritt(false); takt(); }, STEHT + 1800);
  }
  function start() { if (gestartet) return; gestartet = true; schritt(true); takt(); }

  /* Moduswechsel („Zum Vermieten“ / „Selbst nutzen“): sanft auf das andere Set */
  new MutationObserver(function () {
    if (!gestartet || modusJetzt() === modus) return;
    schritt(true); takt();
  }).observe(sec, { attributes: true, attributeFilter: ['class'] });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      sichtbar = e.some(function (x) { return x.isIntersecting; });
      if (sichtbar) { start(); takt(); } else { clearTimeout(uhr); uhr = null; }
    }, { rootMargin: '300px 0px' }).observe(sec);
  } else { sichtbar = true; start(); }
  document.addEventListener('visibilitychange', takt);

  /* Einbettung: Ebene deckt genau die sichtbare Karte (unter den Reitern „Zum Vermieten / Selbst nutzen“) */
  if (einb) {
    var lage = function () {
      var k = sec.classList.contains('eg-an') ? root.querySelector('.eg-karte') : root.querySelector('.dk-karte');
      if (!k || !k.offsetHeight) return;
      ebene.style.top = k.offsetTop + 'px'; ebene.style.height = k.offsetHeight + 'px';
    };
    lage();
    if (window.ResizeObserver) { var ro = new ResizeObserver(lage); ro.observe(root); [].forEach.call(root.querySelectorAll('.dk-karte,.eg-karte'), function (k) { ro.observe(k); }); }
    window.addEventListener('resize', lage);
    new MutationObserver(function () { setTimeout(lage, 0); }).observe(sec, { attributes: true, attributeFilter: ['class'] });
    var n = 0; (function nach() { lage(); if (++n < 20) setTimeout(nach, 250); })();   /* .eg-karte entsteht nach dem Laden der Kerne */
  }
})();
