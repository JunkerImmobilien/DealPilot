/* dealcheck-bilder.js · dc-bilder-1 (04.12.2026), verallgemeinert landing-bilder-1 (05.12.2026) · Bildwechsel im Hintergrund,
   nur Darstellung, rechnet nichts. Gestaltung in dealcheck-bilder.css.

   Drei Ebenen, dieselbe Technik (5 s stehen, 1,8 s überblenden, leiser Zoom, Wechsel nur solange die Ebene sichtbar ist):
   1. #dealcheck (dc-bilder-1, Marcel 04.12.2026): „Selbst nutzen“ → Einfamilienhäuser, „Vermieten“ → Mehrfamilienhäuser
      (assets/img/dc-bg/). Modus: #dealcheck.eg-an (setzt haus-check-landing.js) = Selbst nutzen, sonst Vermieten. Auch in der
      Einbettung (dealcheck-einbettung.html, junker-immobilien.io).
   2. Hero der Startseite (.abw-hero, landing-bilder-1, Marcel 05.12.2026: „oben im Hero-Bereich … die Kapitalanlageimmobilien-
      Bilder … im Wechsel“). Das erste Bild steht als <img> im HTML (sofort, vorgeladen, LCP), die übrigen kommen erst nach dem
      Laden der Seite.
   3. „So fliegt ein Deal“ (#workflow .abw-strecke, gedämpft): dieselbe Reihe RÜCKWÄRTS, beginnt mit dem letzten Bild
      („starte mit dem letzten, dann sieht man immer was anderes“).
   Hero und Strecke zeigen nie gleichzeitig dasselbe Bild: jede Ebene meldet ihr Bild in der Gruppe an, die andere überspringt es.
   prefers-reduced-motion: je Ebene ein ruhiges Bild, kein Wechsel, kein Zoom, keine Überblendung. */
(function () {
  'use strict';
  var SKRIPT = document.currentScript && document.currentScript.src;
  var IMG = SKRIPT ? SKRIPT.replace(/[^\/]*$/, '') + 'assets/img/' : 'assets/img/';   /* relativ zu diesem Skript, gleich aus jeder Landing-Seite */
  var STEHT = 5000, BLENDE = 1800;      /* so lange steht ein Bild, dazu das Überblenden (CSS transition 1,8 s) */
  var ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var schmal = !!(window.matchMedia && matchMedia('(max-width: 759.98px)').matches);   /* Grenze wie das Vorladen in index.html */
  /* Kapitalanlage-Motive (assets/img/anlage-bg/, Herkunft je Bild in Dateien/Fehler/landing-bilder-2026-12-05/BERICHT.md,
     14 bis 20 in Dateien/Fehler/landing-bilder-2026-12-06/BERICHT.md). landing-bilder-2: echte, nur leicht bearbeitete Fotos
     (14 bis 20) gemischt zwischen die KI-Bilder. anlage-01 bleibt vorn (steht im HTML und ist vorgeladen). */
  var ANLAGE = ['anlage-01', 'anlage-15', 'anlage-02', 'anlage-03', 'anlage-17', 'anlage-04', 'anlage-05',
    'anlage-18', 'anlage-06', 'anlage-07', 'anlage-14', 'anlage-08', 'anlage-09', 'anlage-16', 'anlage-10',
    'anlage-11', 'anlage-19', 'anlage-12', 'anlage-13', 'anlage-20'];   /* 14/03 und 16/05 zeigen dasselbe Haus: weit auseinander */
  var gruppen = {};                     /* gruppe → { ebenen-id: gezeigtes Bild } */
  var geladenSeite = document.readyState === 'complete';
  if (!geladenSeite) window.addEventListener('load', function () { geladenSeite = true; });
  window.DpBildwechsel = { gruppen: gruppen };   /* nur zum Nachmessen (welche Ebene zeigt welches Bild) */

  function belegtVonAnderen(o, n) {
    var g = gruppen[o.gruppe] || {};
    for (var k in g) if (k !== o.id && g[k] === n) return true;
    return false;
  }

  /* o: id, gruppe, ordner, ebene (Behälter), beobachte (Element für die Sichtbarkeit), liste() → Namen, start(liste) → Index,
        richtung (+1/-1), tag ('i' = Hintergrundbild, 'img'), klasse, nachLaden (erst nach window.load nachladen), marge */
  function Wechsler(o) {
    var slots = {}, aktiv = null, idx = 0, sichtbar = false, gestartet = false, uhr = null, liste = null, listeKey = null;
    gruppen[o.gruppe] = gruppen[o.gruppe] || {};
    /* schon im HTML stehende Bilder übernehmen (Hero: das erste Bild) */
    [].forEach.call(o.ebene.querySelectorAll('[data-n]'), function (el) {
      var s = { el: el, n: el.getAttribute('data-n'), geladen: el.tagName !== 'IMG' || (el.complete && el.naturalWidth > 0) };
      if (!s.geladen) el.addEventListener('load', function () { s.geladen = true; }, { once: true });
      slots[s.n] = s;
      if (el.classList.contains('an')) { aktiv = s; gruppen[o.gruppe][o.id] = s.n; }
    });
    function slot(n) {
      if (slots[n]) return slots[n];
      var el = document.createElement(o.tag); el.className = o.klasse; el.setAttribute('data-n', n);
      if (o.tag === 'img') { el.alt = ''; el.decoding = 'async'; }
      o.ebene.appendChild(el);
      return (slots[n] = { el: el, n: n, geladen: false });
    }
    function url(n) { return IMG + o.ordner + '/' + n + (schmal ? '-800' : '') + '.webp'; }
    function laden(s, fertig) {
      if (s.geladen) { fertig(true); return; }
      var img = new Image();
      img.onload = function () {
        s.geladen = true;
        if (o.tag === 'img') s.el.src = img.src; else s.el.style.backgroundImage = 'url("' + img.src + '")';
        fertig(true);
      };
      img.onerror = function () { fertig(false); };
      img.src = url(s.n);
    }
    function zeige(s) {
      if (aktiv === s) return;
      if (aktiv) {
        aktiv.el.classList.remove('an'); aktiv.el.classList.add('aus');
        var alt = aktiv.el; setTimeout(function () { if (!alt.classList.contains('an')) alt.classList.remove('aus'); }, BLENDE + 200);
      }
      s.el.classList.remove('aus'); void s.el.offsetWidth;   /* Zoom von vorn */
      s.el.classList.add('an'); aktiv = s;
      gruppen[o.gruppe][o.id] = s.n;
      if (o.anzeigen) o.anzeigen();
    }
    function frei(i) {                  /* nächster Index ab i in Laufrichtung, der nicht gerade woanders zu sehen ist */
      var L = liste.length;
      for (var k = 0; k < L; k++) {
        var j = ((i + k * o.richtung) % L + L) % L;
        if (!belegtVonAnderen(o, liste[j])) return j;
      }
      return ((i % L) + L) % L;
    }
    function schritt(neu) {
      var l = o.liste(), key = l.join(',');
      if (key !== listeKey) { liste = l; listeKey = key; idx = frei(o.start(l)); }
      else if (!neu) idx = frei(idx + o.richtung);
      var s = slot(liste[idx]), k0 = listeKey;
      laden(s, function (ok) {
        if (ok && listeKey === k0) zeige(s);
        if (!ruhig) vorladen();
      });
    }
    function vorladen() {               /* das nächste Bild schon holen, beim Hero erst nach dem Laden der Seite */
      if (o.nachLaden && !geladenSeite) { window.addEventListener('load', vorladen, { once: true }); return; }
      var L = liste.length; laden(slot(liste[((idx + o.richtung) % L + L) % L]), function () {});
    }
    function takt() {
      clearTimeout(uhr); uhr = null;
      if (ruhig || !sichtbar || document.hidden) return;
      /* Hero: der erste Wechsel erst nach dem Laden der Seite, sonst holt er das zweite Bild mitten in den ersten Aufbau
         (gemessen: 234 KB vor dem load-Ereignis, LCP schlechter) */
      if (o.nachLaden && !geladenSeite) { window.addEventListener('load', takt, { once: true }); return; }
      uhr = setTimeout(function () { schritt(false); takt(); }, STEHT + BLENDE);
    }
    function start() { if (gestartet) return; gestartet = true; schritt(true); takt(); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        sichtbar = e.some(function (x) { return x.isIntersecting; });
        if (sichtbar) { start(); takt(); } else { clearTimeout(uhr); uhr = null; }
      }, { rootMargin: o.marge || '0px' }).observe(o.beobachte);
    } else { sichtbar = true; start(); }
    document.addEventListener('visibilitychange', takt);
    return { neu: function () {        /* andere Liste (Moduswechsel): sofort auf das neue Set */
      if (!gestartet || o.liste().join(',') === listeKey) return;
      schritt(true); takt();
    } };
  }

  /* ── 1. Deal-Check ─────────────────────────────────────────────────────────────── */
  (function () {
    var sec = document.getElementById('dealcheck'); if (!sec || sec.querySelector('.dkb') || document.querySelector('.hc-buehne > .dkb')) return;
    var einb = document.documentElement.classList.contains('dp-dc-einbettung');
    var buehne = !einb && sec.closest && sec.closest('.hc-buehne');   /* hc-buehne-1: Haus-Check, ein Bild über Kopf und Rechner */
    var root = einb ? sec.querySelector('.dk-szene') : (buehne || sec);
    if (!root) return;
    var SETS = { selbst: ['efh-1', 'efh-2', 'efh-3'], verm: ['mfh-1', 'mfh-2', 'mfh-3'] };
    var ebene = document.createElement('div'); ebene.className = 'dkb'; ebene.setAttribute('aria-hidden', 'true');
    root.insertBefore(ebene, root.firstChild);
    function modus() { return sec.classList.contains('eg-an') ? 'selbst' : 'verm'; }
    var w = Wechsler({ id: 'dc', gruppe: 'dc', ordner: 'dc-bg', ebene: ebene, beobachte: buehne || sec, tag: 'i', klasse: 'dkb-b',
      richtung: 1, marge: '300px 0px', liste: function () { return SETS[modus()]; }, start: function () { return 0; },
      anzeigen: function () { document.documentElement.classList.add('dkb-an'); } });
    /* Moduswechsel („Zum Vermieten“ / „Selbst nutzen“): sanft auf das andere Set */
    new MutationObserver(function () { w.neu(); }).observe(sec, { attributes: true, attributeFilter: ['class'] });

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

  /* ── 2. Hero und 3. „So fliegt ein Deal“: ein Set, gegenläufig ─────────────────────── */
  var hero = document.querySelector('.hero .abw-hero');
  if (hero) Wechsler({ id: 'hero', gruppe: 'anlage', ordner: 'anlage-bg', ebene: hero, beobachte: hero.parentNode, tag: 'img',
    klasse: 'abw-b', richtung: 1, nachLaden: true, liste: function () { return ANLAGE; }, start: function () { return 0; } });
  var strecke = document.querySelector('#workflow .abw-strecke .abw-klebe');
  if (strecke) Wechsler({ id: 'strecke', gruppe: 'anlage', ordner: 'anlage-bg', ebene: strecke,
    beobachte: document.getElementById('workflow'), tag: 'i', klasse: 'abw-b', richtung: -1, marge: '200px 0px',
    liste: function () { return ANLAGE; }, start: function (l) { return l.length - 1; } });
})();
/* hc-buehne-1 (05.12.2026): auf der Haus-Check-Seite liegt die Ebene auf .hc-buehne (Kopf + Rechner), erstes Bild sofort. */
