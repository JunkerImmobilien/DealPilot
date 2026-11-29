/* demo-hero-3d-geraet-1 (H1, 29.11.2026) · Marcel: „Kannst du bei der Demo den Laptop so grafisch darstellen, dass er echt wirkt?“
   Zwei Varianten neben der CSS-Fassung (demo-hero-3d.html), gewählt über <body data-geraet>:
     foto  · Variante A: Studiobild des Laptops (assets/demo-hero-3d/laptop-studio-*.webp mit Alphakanal; AVIF verworfen, ffmpeg schreibt dort kein Alpha), der Bildschirm
             (#lpSchirm: iframe demo-hero-3d-screen.html und Video) per matrix3d exakt auf die vier Ecken der Glasfläche.
             Das Bild ist ein Standbild aus Variante B (demo-hero-3d-webgl.js ?standbild=1, 2400 × 1500), die Ecken hat
             dieselbe Rechnung dabei mitgeliefert, sie sind also nicht geschätzt.
     webgl · Variante B: three.js-Szene, Bildschirm als CSS3DObject. Ohne WebGL, auf schwachen Geräten oder bei einem
             Ladefehler fällt sie auf A zurück.
   Bis 980 px bleibt in beiden der flache Bildschirm aus demo-hero-3d.css (Handy wie bisher). */
(function () {
  'use strict';
  var modus = document.body.dataset.geraet;
  if (!modus || innerWidth <= 980) return;
  var ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var buehne = document.getElementById('h3Buehne'), schirm = document.getElementById('lpSchirm'), hero = document.querySelector('.h3-hero');
  /* Ecken der Glasfläche im Standbild (2400 × 1500 gerendert, Ausschnitt 1760 × 1100 ab x 345, y 150, mit Alphakanal): oben links, oben rechts, unten rechts, unten links */
  var ECKEN = [[179.8, 96.5], [1094.7, 93.7], [1150.3, 681.7], [235.7, 758.4]], BILD_B = 1760, SB = 1240, SH = 775;
  function bereit() { try { document.dispatchEvent(new CustomEvent('dp:geraet-bereit')); } catch (e) {} }

  /* Projektive Abbildung des Rechtecks SB × SH auf das Viereck q (Heckbert), als CSS matrix3d (spaltenweise) */
  function matrix3d(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
    var a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
    var m = [a / SB, d / SB, 0, g / SB, b / SH, e / SH, 0, h / SH, 0, 0, 1, 0, c, f, 0, 1];
    return 'matrix3d(' + m.map(function (v) { return +v.toFixed(8); }).join(',') + ')';
  }

  function foto() {
    document.body.classList.add('geraet-foto');
    var fx = document.createElement('div'); fx.className = 'fx'; fx.id = 'fx';
    var p = 'assets/demo-hero-3d/laptop-studio-', bv = '.webp?v=2';
    fx.innerHTML = '<picture class="fx-bild">'
      + '<img src="' + p + '1600' + bv + '" srcset="' + p + '1000' + bv + ' 1000w, ' + p + '1600' + bv + ' 1600w" sizes="(max-width:1400px) 56vw, 780px" width="1600" height="1000" alt="" fetchpriority="high"></picture>'
      + '<div class="fx-flaeche"></div>';
    buehne.insertBefore(fx, buehne.firstChild);
    var fl = fx.querySelector('.fx-flaeche');
    schirm.style.width = SB + 'px'; schirm.style.height = SH + 'px';
    fl.appendChild(schirm);
    function setze() {
      var k = fx.clientWidth / BILD_B;
      fl.style.transform = matrix3d(ECKEN.map(function (e) { return [e[0] * k, e[1] * k]; }));
    }
    if ('ResizeObserver' in window) new ResizeObserver(setze).observe(fx); else addEventListener('resize', setze);
    setze();
    /* dezenter Parallax: Bild und Bildschirm bewegen sich gemeinsam, nie gegeneinander */
    if (!ruhig && hero) {
      var z = null;
      hero.addEventListener('pointermove', function (ev) {
        if (ev.pointerType === 'touch') return;
        var r = hero.getBoundingClientRect(), dx = (ev.clientX - r.left) / r.width - .5, dy = (ev.clientY - r.top) / r.height - .5;
        cancelAnimationFrame(z);
        z = requestAnimationFrame(function () { fx.style.transform = 'perspective(1800px) rotateY(' + (dx * 4).toFixed(2) + 'deg) rotateX(' + (-dy * 2.5).toFixed(2) + 'deg) translate3d(' + (dx * -8).toFixed(1) + 'px,' + (dy * -5).toFixed(1) + 'px,0)'; });
      });
      hero.addEventListener('pointerleave', function () { fx.style.transform = ''; });
    }
    bereit();
  }

  function schwach() {
    var n = navigator, c = n.connection || {};
    if (c.saveData) return true;
    if (n.hardwareConcurrency && n.hardwareConcurrency <= 2) return true;
    if (n.deviceMemory && n.deviceMemory <= 2) return true;
    try { var cv = document.createElement('canvas'); return !(cv.getContext('webgl2') || cv.getContext('webgl')); } catch (e) { return true; }
  }

  if (modus === 'foto' || schwach() || /[?&]rueckfall=1\b/.test(location.search)) { foto(); return; }
  document.body.classList.add('geraet-webgl');
  var gb = document.createElement('div'); gb.className = 'gl-buehne'; gb.id = 'glBuehne';
  buehne.insertBefore(gb, buehne.firstChild);
  import('./demo-hero-3d-webgl.js?v=demo-hero-3d-webgl-2').then(function (m) {
    if (!m.starteLive()) throw new Error('kein Start');
    bereit();
  }).catch(function (e) {
    console.warn('[demo-hero-3d] WebGL nicht verfügbar, Rückfall auf das Foto', e);
    document.body.classList.remove('geraet-webgl'); gb.remove(); foto();
  });
})();
