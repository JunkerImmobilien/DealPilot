/* demo-hero-3d-1 (H1, 29.11.2026) · Demo-Startseite mit 3D-Laptop.
   Laptop:  Deckel klappt beim Laden auf, die Kamera senkt sich, die Maus kippt ihn dezent mit.
   Bildschirm: zuerst demo-hero-3d-screen.html (Exposé einlesen, Kacheln, Hero-Karte reißt in zwei Scores),
           nach dessen Meldung „fertig“ der Spot aus der Videothek (stumm, Untertitel im Bild), danach von vorn.
           Die Knöpfe darunter wählen weitere Videos aus assets/videothek/videos.json (nur fertige Einträge mit Datei).
   Darunter die Vorschläge 1 bis 6 (siehe demo-hero-3d.html). */
(function () {
  'use strict';
  var ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  var flach = function () { return innerWidth <= 980; };

  /* ══ Laptop ══════════════════════════════════════════════════════════ */
  var lp = $('#lp'), rig = $('#lpRig'), schirm = $('#lpSchirm'), frame = $('#lpFrame'), video = $('#lpVideo');
  var glanz = $('#lpGlanz'), wahl = $('#h3Wahl'), ton = $('#h3Ton'), hero = $('.h3-hero');
  var SCREEN_SRC = 'demo-hero-3d-screen.html?v=demo-hero-3d-geraet-2';

  function skaliere() {
    var w = schirm.clientWidth, h = schirm.clientHeight; if (!w) return;
    var basisB = flach() ? 680 : 1240, s = w / basisB;
    frame.style.width = basisB + 'px';
    frame.style.transform = 'scale(' + s + ')';
    frame.style.height = Math.ceil(h / s) + 'px';
  }
  if ('ResizeObserver' in window) new ResizeObserver(skaliere).observe(schirm); else addEventListener('resize', skaliere);

  /* Kamera: von oben herab, dann ruhiger Blick; Maus kippt um höchstens rund 4 Grad */
  var basis = { rx: 3, ry: -14 };
  function setzeWinkel(rx, ry) { lp.style.setProperty('--rx', rx + 'deg'); lp.style.setProperty('--ry', ry + 'deg'); }
  if (!ruhig) {
    setzeWinkel(16, -26);
    requestAnimationFrame(function () { setTimeout(function () { lp.classList.add('offen'); setzeWinkel(basis.rx, basis.ry); }, 250); });
    var mz = null;
    hero.addEventListener('pointermove', function (e) {
      if (flach() || e.pointerType === 'touch') return;
      var r = hero.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
      cancelAnimationFrame(mz);
      mz = requestAnimationFrame(function () {
        setzeWinkel((basis.rx - dy * 5).toFixed(2), (basis.ry + dx * 9).toFixed(2));
        glanz.style.setProperty('--gx', (dx * 14).toFixed(1) + 'deg');
        glanz.style.setProperty('--gp', (20 + dx * 50).toFixed(0) + '%');
      });
    });
    hero.addEventListener('pointerleave', function () { setzeWinkel(basis.rx, basis.ry); });
  } else {
    lp.classList.add('offen'); setzeWinkel(basis.rx, basis.ry);
  }

  /* ══ Bildschirm: Score, dann Videos ═══════════════════════════════════ */
  var V = [], basisMedien = 'medien/videothek/', basisBilder = 'assets/videothek/';
  var modus = 'score', auto = !ruhig, imBlick = true, wartet = null, notfall = null;
  /* Reihenfolge der Knöpfe: der Spot zuerst (Marcel 29.11.2026), dann drei kurze Überblicke */
  var WAHL = [['spot-das-haus-hab-ich', 'Spot'], ['ueberblick-1-quick-boarding', 'Quick-Check'], ['modul-12-bewertung-und-kpis', 'Bewertung'], ['modul-27-steuerverlauf-mit-wendepunkt', 'Steuer']];

  function knopfAn(id) { $$('button[data-wahl]', wahl).forEach(function (b) { b.classList.toggle('an', b.dataset.wahl === id); }); }
  function zeigeScore() {
    clearTimeout(wartet); clearTimeout(notfall);
    modus = 'score'; knopfAn('score');
    video.pause(); schirm.classList.remove('video'); ton.hidden = true;
    frame.src = SCREEN_SRC + '&n=' + Date.now();
    /* falls die Meldung ausbleibt (Netz, alter Browser): nach 30 s trotzdem weiter */
    if (auto) notfall = setTimeout(function () { naechstes(); }, 30000);
  }
  function spiele(id, vonHand) {
    var v = V.filter(function (x) { return x.id === id; })[0]; if (!v) return;
    clearTimeout(wartet); clearTimeout(notfall);
    modus = id; knopfAn(id);
    if (vonHand) auto = !ruhig;
    video.poster = v.poster ? basisBilder + v.poster : '';
    var src = basisMedien + (v.datei_ton || v.datei);
    if (video.getAttribute('src') !== src) video.src = src;
    video.currentTime = 0; video.muted = ton.getAttribute('aria-pressed') !== 'true';
    schirm.classList.add('video'); ton.hidden = false;
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  function naechstes() {
    if (!auto || modus !== 'score') return;
    clearTimeout(notfall);
    wartet = setTimeout(function () { if (imBlick && !document.hidden) spiele(WAHL[0][0]); else naechstes(); }, 2600);
  }
  video.addEventListener('ended', function () { zeigeScore(); });
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.dpBildschirm !== 'fertig') return;
    if (modus === 'score') naechstes();
  });
  ton.addEventListener('click', function () {
    var an = ton.getAttribute('aria-pressed') !== 'true';
    ton.setAttribute('aria-pressed', an ? 'true' : 'false'); ton.textContent = an ? 'Ton aus' : 'Ton an';
    video.muted = !an; if (an && video.paused) video.play();
  });
  wahl.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-wahl]'); if (!b) return;
    if (b.dataset.wahl === 'score') { auto = !ruhig; zeigeScore(); } else spiele(b.dataset.wahl, true);
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    imBlick = es[0].isIntersecting;
    if (!imBlick && !video.paused) video.pause();
    else if (imBlick && modus !== 'score' && video.paused && video.currentTime > 0 && !video.ended) video.play();
  }, { threshold: .2 }).observe(schirm);

  fetch(basisBilder + 'videos.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    basisMedien = d.basis_medien || basisMedien; basisBilder = d.basis_bilder || basisBilder;
    V = (d.videos || []).filter(function (v) { return !v.geplant && (v.datei || v.datei_ton); });
    var html = WAHL.filter(function (w) { return V.some(function (v) { return v.id === w[0]; }); })
      .map(function (w) { return '<button type="button" data-wahl="' + w[0] + '">' + w[1] + '</button>'; }).join('');
    ton.insertAdjacentHTML('beforebegin', html);
  }).catch(function () {});

  /* demo-hero-3d-foto/-webgl · dort hängt demo-hero-3d-geraet.js den Bildschirm erst in das Foto bzw. die 3D-Szene um.
     Ein iframe lädt beim Umhängen neu, deshalb startet der Ablauf erst danach (spätestens nach 5 s). */
  if (document.body.dataset.geraet && !flach()) {
    var los = false, start = function () { if (!los) { los = true; skaliere(); zeigeScore(); } };
    document.addEventListener('dp:geraet-bereit', start); setTimeout(start, 5000);
  } else zeigeScore();

  /* ══ Idee 1 · Zahlenleiste ═════════════════════════════════════════════ */
  function zahlenleiste() {
    var U = window.DPS_UMFANG, R = window.DPS_REGISTER, sec = $('#idee1');
    if (!U || !U.teile || !R || !R.kopf || !sec) return;
    var summe = Object.keys(U.teile).reduce(function (a, k) { return a + (+U.teile[k] || 0); }, 0);
    var mio = Math.floor(summe / 100000) / 10;   /* abgerundet auf 0,1 Mio., nie aufgerundet */
    var z = {
      punkte: '> ' + mio.toLocaleString('de-DE', { minimumFractionDigits: 1 }) + ' Mio.',
      ausschuesse: R.kopf.ausschuesse.toLocaleString('de-DE'),
      werte: R.kopf.werte_gesamt.toLocaleString('de-DE'),
      boris: String((U.boris_dienste || []).length)
    };
    $$('[data-z]', sec).forEach(function (el) { if (z[el.dataset.z]) el.textContent = z[el.dataset.z]; });
    var st = String(U.stand || '').split('-');
    if (st.length === 3) $('[data-z="stand"]', sec).textContent = 'Gemessen am ' + st[2] + '.' + st[1] + '.' + st[0] + '. Zählt die selbst gehaltenen amtlichen Datenpunkte, ohne Doppelungen.';
    sec.hidden = false;
  }
  if (document.readyState === 'complete') zahlenleiste(); else addEventListener('load', zahlenleiste);

  /* ══ Idee 2 · Scroll-Erzählung ═════════════════════════════════════════ */
  (function () {
    var sec = $('#idee2'), bild = $('#h3Story'); if (!sec || !bild) return;
    var kach = $$('.h3-kachel', bild), li = $$('.h3-story-liste li', sec);
    var RICHT = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    function setze(p) {
      /* p 0 … 1: bis .15 zusammen als ein Bildschirm, dann auseinander, dann je Viertel ein Modul vorn */
      var auf = Math.max(0, Math.min(1, (p - .08) / .17)), aktiv = p < .2 ? -1 : Math.min(3, Math.floor((p - .2) / .2));
      bild.classList.toggle('zerlegt', auf > .5);
      bild.style.transform = 'rotateX(' + (14 * (1 - auf) + 4).toFixed(2) + 'deg) rotateY(' + (-18 * (1 - auf) - 4).toFixed(2) + 'deg)';
      kach.forEach(function (k, i) {
        var a = i === aktiv, d = RICHT[i];
        k.style.transform = 'translate3d(' + (d[0] * 5 * auf) + '%,' + (d[1] * 6 * auf) + '%,' + (a ? 70 : 0) + 'px) scale(' + (a ? 1.06 : 1 - .06 * auf) + ')';
        k.style.filter = aktiv >= 0 && !a ? 'brightness(.5) saturate(.6)' : 'none';
        k.classList.toggle('an', a);
      });
      li.forEach(function (l, i) { l.classList.toggle('an', aktiv < 0 ? false : i === aktiv); });
    }
    function lauf() {
      if (flach() || ruhig) { bild.style.transform = 'none'; bild.classList.add('zerlegt'); kach.forEach(function (k) { k.style.transform = 'none'; k.style.filter = 'none'; }); li.forEach(function (l) { l.classList.add('an'); }); return; }
      var r = sec.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
      setze(p);
    }
    var t = null;
    addEventListener('scroll', function () { cancelAnimationFrame(t); t = requestAnimationFrame(lauf); }, { passive: true });
    addEventListener('resize', lauf); lauf();
  })();

  /* ══ Idee 3 · Vorher und nachher ═══════════════════════════════════════ */
  (function () {
    var f = $('#h3Vn'); if (!f) return;
    var r = $('.h3-vn-regler', f);
    r.addEventListener('input', function () { f.style.setProperty('--teil', r.value + '%'); });
    /* einmal anstupsen, damit man sieht, dass es ein Regler ist */
    if (!ruhig && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; io.disconnect();
        var t0 = performance.now();
        (function s(t) { var p = Math.min(1, (t - t0) / 1600), v = 50 + Math.sin(p * Math.PI * 2) * 22 * (1 - p);
          f.style.setProperty('--teil', v.toFixed(1) + '%'); r.value = v; if (p < 1) requestAnimationFrame(s); })(t0);
      }, { threshold: .5 });
      io.observe(f);
    }
  })();

  /* ══ Idee 4 · Partnerleiste ohne Sprung ════════════════════════════════ */
  (function () { var l = $('.h3-partner-lauf'); if (l && !ruhig) l.innerHTML += l.innerHTML.replace(/alt="[^"]*"/g, 'alt="" aria-hidden="true"'); })();

  /* ══ Idee 6 · Score-Dial am Schluss ════════════════════════════════════ */
  (function () {
    var d = $('#h3Dial'); if (!d) return;
    var pg = $('.pg', d), b = $('b', d), ZIEL = 87;
    function los() {
      pg.style.strokeDashoffset = (333 * (1 - ZIEL / 100)).toFixed(1);
      if (ruhig) { b.textContent = ZIEL; return; }
      var t0 = performance.now();
      (function s(t) { var p = Math.min(1, (t - t0) / 1800), e = 1 - Math.pow(1 - p, 3); b.textContent = Math.round(ZIEL * e); if (p < 1) requestAnimationFrame(s); })(t0);
    }
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); los(); } }, { threshold: .5 }); io.observe(d); }
    else los();
  })();

  /* Stufenwort aus score-tiers.js (dieselbe Datei und derselbe Buster wie dealcheck-laden.js) */
  (function () {
    var h = location.hostname, app = /(^|\.)staging\.dealpilot\.immo$/.test(h) ? 'https://app.staging.dealpilot.immo/' : 'https://app.dealpilot.immo/';
    var s = document.createElement('script'); s.src = app + 'js/score-tiers.js?v=v3254'; s.async = true;
    s.onload = function () { $$('[data-stufe]').forEach(function (el) { if (window.ScoreTier) el.textContent = ScoreTier.stufe(+el.dataset.stufe).wort; }); };
    document.body.appendChild(s);
  })();
})();
