/* ═══════════════════════════════════════════════════════════════════════
   landing-claude.js · landing-claude-1 (10.12.2026) · nur claude-chatgpt.html
   Marcel 10.12.2026:
   1. Hero: das Erklärvideo „Akquise mit Claude“ läuft direkt (stumm, in
      Schleife, mit Ton-Knopf). Datei, Poster und Titel aus dem Eintrag der
      Videothek (assets/videothek/videos.json über window.DpVideoQuelle aus
      dp2-live.js), NIE ein fester Dateiname. Läuft nur, solange es zu sehen
      ist. Bei „Bewegung reduzieren“ kein Autostart, nur Startknopf.
   2. Laufband: die Fragen stehen einmal im HTML, hier wird die Spur
      verdoppelt (Kopie aria-hidden), erst dann läuft sie.
   3. Blätterer der Beispielberichte: Seitenbilder unter medien/beispiele/
      (<praefix>N.webp, gitignored, per scp), Marktbericht und Investment
      Case umschaltbar, vor/zurück, Tasten, Wischen, Vollbild, PDF.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TON_AUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"/></svg>';
  var TON_AN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm11.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM13 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

  /* ── 1 · Film im Hero ───────────────────────────────────────────────── */
  var platz = document.getElementById('claude-film');
  var Q = window.DpVideoQuelle;
  function ohneFilm() { if (platz) { platz.hidden = true; var g = platz.closest('.cgh-g'); if (g) g.classList.add('ohne-film'); } }
  if (platz && Q && typeof Q.laden === 'function') {
    Q.laden().then(function (D) {
      var vid = platz.getAttribute('data-film');
      var v = (D.videos || []).filter(function (x) { return x.id === vid && x.datei && !x.geplant; })[0];
      if (!v) { ohneFilm(); return; }
      var poster = Q.bild(v, D);
      platz.innerHTML =
        '<div class="cgh-rahmen">' +
          '<video muted loop playsinline preload="metadata" poster="' + esc(poster) + '" aria-label="Erklärvideo: ' + esc(v.titel) + '"></video>' +
          '<span class="cgh-oben"><span class="cgh-punkt"></span>Erklärvideo</span>' +
          '<button type="button" class="cgh-ton" aria-pressed="false">' + TON_AUS + '<span>Ton an</span></button>' +
          '<span class="cgh-lauf"></span>' +
        '</div>' +
        /* landing-start-3 · Marcel 10.12.2026: keine Zeitangaben unter dem Video (vorher „n Kapitel · x Min.“) */
        '<div class="cgh-u"><div><b>' + esc(v.titel) + '</b></div>' +
          '<a href="videothek.html?v=' + encodeURIComponent(v.id) + '">Mit Kapiteln in der Videothek →</a></div>';
      platz.hidden = false;
      var video = platz.querySelector('video'), ton = platz.querySelector('.cgh-ton'), lauf = platz.querySelector('.cgh-lauf');
      video.muted = true; video.defaultMuted = true; video.setAttribute('muted', '');
      video.src = D.basis_medien + Q.datei(v);
      var gewollt = !ruhig;   /* „Bewegung reduzieren“: kein Autostart */
      function spielen() { var p = video.play(); if (p && p.catch) p.catch(function () { startKnopf(); }); }
      function startKnopf() {
        if (platz.querySelector('.cgh-start')) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'cgh-start'; b.setAttribute('aria-label', 'Video abspielen');
        b.addEventListener('click', function () { gewollt = true; b.remove(); spielen(); });
        platz.querySelector('.cgh-rahmen').appendChild(b);
      }
      if (!gewollt) startKnopf();
      /* nur abspielen, solange der Film zu sehen ist */
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) {
          if (!gewollt) return;
          if (e[0].isIntersecting) spielen(); else video.pause();
        }, { threshold: 0.25 }).observe(video);
      } else if (gewollt) spielen();
      ton.addEventListener('click', function () {
        var an = video.muted;
        video.muted = !an;
        ton.setAttribute('aria-pressed', an ? 'true' : 'false');
        ton.innerHTML = (an ? TON_AN : TON_AUS) + '<span>' + (an ? 'Ton aus' : 'Ton an') + '</span>';
        if (an) {   /* mit Ton von vorn, damit der Sprecher nicht mitten im Satz einsetzt */
          gewollt = true; var s = platz.querySelector('.cgh-start'); if (s) s.remove();
          try { video.currentTime = 0; } catch (e) {}
          spielen();
        }
      });
      video.addEventListener('timeupdate', function () {
        if (video.duration) lauf.style.width = (100 * video.currentTime / video.duration).toFixed(2) + '%';
      });
    }).catch(ohneFilm);
  } else ohneFilm();

  /* ── 2 · Laufband ───────────────────────────────────────────────────── */
  var band = document.querySelector('.cgh-band');
  if (band && !ruhig) {
    Array.prototype.forEach.call(band.querySelectorAll('.cgh-spur'), function (spur) {
      var n = spur.children.length;
      for (var i = 0; i < n; i++) { var k = spur.children[i].cloneNode(true); k.setAttribute('aria-hidden', 'true'); spur.appendChild(k); }
      spur.style.setProperty('--dauer', Math.max(40, n * 7) + 's');
    });
    band.classList.add('laeuft');
  }

  /* ── 3 · Blätterer ──────────────────────────────────────────────────── */
  var V = document.querySelector('[data-blaetterer]');
  if (!V) return;
  var tabs = V.querySelectorAll('.cgb-tab');
  var buehne = V.querySelector('.cgb-buehne'), b1 = V.querySelector('.cgb-blatt.eins'), b2 = V.querySelector('.cgb-blatt.zwei');
  var zur = V.querySelector('.cgb-d.zur'), vor = V.querySelector('.cgb-d.vor');
  var zahl = V.querySelector('.cgb-zahl'), strip = V.querySelector('.cgb-strip');
  var pdf = V.querySelector('.cgb-pdf'), vollK = V.querySelector('.cgb-voll');
  var doc = null, seite = 1;
  var schmal = window.matchMedia ? matchMedia('(max-width:700px)') : { matches: false };
  function doppel() { return !schmal.matches && !V.classList.contains('voll-einzeln'); }
  var BSP_STAND = 'bsp-2026-12-11a';   /* landing-bsp-stand · gleich wie landing-faecher.js, bei jedem Austausch der Beispiele hochziehen */
  function src(n) { return doc.praefix + n + '.webp?v=' + BSP_STAND; }
  function setzeBild(blatt, n) {
    var img = blatt.querySelector('img');
    if (!n || n > doc.n) { blatt.classList.add('leer'); return; }
    blatt.classList.remove('leer');
    if (img.getAttribute('src') !== src(n)) { img.src = src(n); img.alt = doc.name + ', Seite ' + n + ' von ' + doc.n; }
  }
  function zeigen(n, sanft) {
    var d = doppel();
    /* Doppelseite: Deckblatt allein, danach 2 und 3, 4 und 5 … */
    if (d) n = n <= 1 ? 1 : (n % 2 === 0 ? n : n - 1);
    n = Math.max(1, Math.min(doc.n, n));
    seite = n;   /* sofort, damit ein schneller zweiter Klick von hier weiterzählt */
    var weiter = function () {
      setzeBild(b1, n);
      setzeBild(b2, d && n > 1 ? n + 1 : 0);
      if (d && n === 1) b2.classList.add('leer');
      var bis = d && n > 1 && n + 1 <= doc.n ? n + 1 : null;
      zahl.textContent = (bis ? 'Seiten ' + n + ' und ' + bis : 'Seite ' + n) + ' von ' + doc.n;
      zur.disabled = n <= 1; vor.disabled = (bis || n) >= doc.n;
      Array.prototype.forEach.call(strip.children, function (m, i) { var an = i + 1 === n || i + 1 === bis; m.classList.toggle('an', an); if (i + 1 === n) m.setAttribute('aria-current', 'page'); else m.removeAttribute('aria-current'); });
      var akt = strip.children[n - 1]; if (akt && sanft) akt.scrollIntoView({ block: 'nearest', inline: 'center', behavior: ruhig ? 'auto' : 'smooth' });
      [n + 2, n + 3].forEach(function (k) { if (k <= doc.n) { var p = new Image(); p.src = src(k); } });   /* vorladen */
      buehne.classList.remove('wechselt');
    };
    if (sanft && !ruhig) { buehne.classList.add('wechselt'); setTimeout(weiter, 160); } else weiter();
  }
  function schritt(r) { var d = doppel(); var n = seite; if (d) n = r > 0 ? (seite === 1 ? 2 : seite + 2) : (seite <= 2 ? 1 : seite - 2); else n = seite + r; zeigen(n, true); }
  function waehlen(tab) {
    Array.prototype.forEach.call(tabs, function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); t.tabIndex = t === tab ? 0 : -1; });
    doc = { n: Number(tab.getAttribute('data-seiten')), praefix: tab.getAttribute('data-praefix'), pdf: tab.getAttribute('data-pdf'), name: tab.getAttribute('data-name') };
    pdf.href = doc.pdf;
    strip.innerHTML = '';
    for (var i = 1; i <= doc.n; i++) {
      var m = document.createElement('button');
      m.type = 'button'; m.className = 'cgb-mini'; m.setAttribute('aria-label', 'Seite ' + i);
      m.innerHTML = '<img src="' + esc(src(i)) + '" alt="" loading="lazy" width="46" height="65">';
      (function (k) { m.addEventListener('click', function () { zeigen(k, true); }); })(i);
      strip.appendChild(m);
    }
    zeigen(1, false);
  }
  Array.prototype.forEach.call(tabs, function (t, i) {
    t.addEventListener('click', function () { if (t.getAttribute('aria-selected') !== 'true') waehlen(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); waehlen(n);
    });
  });
  zur.addEventListener('click', function () { schritt(-1); });
  vor.addEventListener('click', function () { schritt(1); });
  V.addEventListener('keydown', function (e) {
    if (e.target.classList && e.target.classList.contains('cgb-tab')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); schritt(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); schritt(-1); }
    else if (e.key === 'Escape' && V.classList.contains('voll')) vollbild(false);
  });
  /* Wischen */
  var x0 = null, y0 = null;
  buehne.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  buehne.addEventListener('touchend', function (e) {
    if (x0 == null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) schritt(dx < 0 ? 1 : -1);
  }, { passive: true });
  /* Vollbild als eigene Ebene (auch auf dem iPhone, das kein Element-Vollbild kennt) */
  function vollbild(an) {
    V.classList.toggle('voll', an);
    document.body.classList.toggle('cgb-gesperrt', an);
    vollK.setAttribute('aria-pressed', an ? 'true' : 'false');
    vollK.querySelector('span').textContent = an ? 'Schließen' : 'Vollbild';
    if (an) { V.setAttribute('role', 'dialog'); V.setAttribute('aria-modal', 'true'); vollK.focus(); }
    else { V.removeAttribute('role'); V.removeAttribute('aria-modal'); }
    zeigen(seite, false);
  }
  vollK.addEventListener('click', function () { vollbild(!V.classList.contains('voll')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && V.classList.contains('voll')) vollbild(false); });
  if (schmal.addEventListener) schmal.addEventListener('change', function () { zeigen(seite, false); });
  waehlen(tabs[0]);
})();
