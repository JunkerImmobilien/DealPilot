/* ═══════════════════════════════════════════════════════════════════════
   landing-videoband.js · landing-start-1 (10.12.2026)
   ───────────────────────────────────────────────────────────────────────
   Marcel 10.12.2026:
   1. „Die Slider-Leiste mit den Videos direkt unter dem Hero bleibt, aber
      professioneller, und prüfen, ob die Videos dort aktuell sind.“
      Gemessen 10.12.2026: von den 15 Absprüngen des alten Streifens
      (landing-faecher.js D.streifen, Bilder aus assets/dp-strecke/) trafen 9
      nach den Neuaufnahmen vom 30.11. bis 09.12. nicht mehr ihr Kapitel
      (z. B. Modul 12 „Das Gesamturteil“ stand bei 27 s, heute 58 s), und
      Ü4 „Akquise mit Claude“ fehlte ganz. Das Band baut sich deshalb jetzt
      aus assets/videothek/videos.json (window.DpVideoQuelle, dp2-live.js):
      Vorschaubild, Titel, Reihe und Dauer kommen aus dem Eintrag, ein neuer
      Schnitt ist ohne Änderung hier sofort im Band. Fehlt ein Eintrag oder
      ist er „geplant“, fällt die Kachel weg.
      Auf den Bildern kein Play-Zeichen und keine Zeitmarke (Marcel
      20.11.2026), Dauer und Reihe stehen in der Zeile darunter.
   2. „Videothek-Seite: oben dieselbe Slider-Leiste, darunter die Auflistung.“
      Dasselbe Band; dort öffnet ein Klick das Video im Kino der Seite
      (window.DpVideothekOeffne aus dp2-live.js), sonst geht er auf
      videothek.html?v=<id>.
   5. Abschnitt „DealPilot in Claude und ChatGPT“ der Startseite: das Video
      läuft beim Drüberfahren stumm als Vorschau, am Handy (kein Hover),
      sobald es zu sehen ist. Ein Klick spielt es wie bisher mit Ton und
      Bedienleiste (landing-beispiele.js).

   „Weniger Bewegung“: kein Lauf und keine Vorschau, das Band lässt sich
   von Hand schieben.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hover = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);

  /* Reihenfolge des Bandes: der neueste Überblick zuerst, dann der Weg einer Immobilie durch die App.
     Nur IDs, alles andere kommt aus videos.json. */
  var AUSWAHL = [
    'ueberblick-4-akquise-mit-claude', 'spot-das-haus-hab-ich', 'ueberblick-1-quick-boarding',
    'ueberblick-2-objekt-bis-investment-pdf', 'modul-36-deal-check', 'modul-12-bewertung-und-kpis',
    'modul-28-unterlagen-einlesen', 'modul-08-finanzierung', 'modul-27-steuerverlauf-mit-wendepunkt',
    'modul-39-marktbericht', 'modul-26-mieterhoehung-und-zielbild', 'modul-14-ankauf-in-den-bestand',
    'ueberblick-3-komplettbeispiel-mehrfamilienhaus', 'modul-21-portfolio-cockpit-und-pilot',
    'partner-1', 'ueberblick-0-einrichten'
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sauber(t) { return String(t || '').replace(/\s*[—–]\s*/g, ', ').replace(/;/g, ','); }
  function mmss(s) { s = Math.max(0, Math.round(Number(s) || 0)); return s >= 3600 ? Math.floor(s / 3600) + ':' + ('0' + Math.floor(s % 3600 / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2) : Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  /* ══ 1/2 · Das Band ═════════════════════════════════════════════════ */
  function band(host, Q, J) {
    var by = {}; (J.videos || []).forEach(function (v) { by[v.id] = v; });
    var kat = {}; (J.kategorien || []).forEach(function (k) { kat[k.id] = k.name; });
    var L = AUSWAHL.map(function (id) { return by[id]; }).filter(function (v) { return v && !v.geplant && v.datei && v.poster && Q.dauer(v); });
    if (!L.length) { host.hidden = true; return; }
    function kachel(v, kopie) {
      var nr = v.nr === 'Spot' ? 'Spot' : (/^\d/.test(v.nr) ? 'Modul ' + v.nr : v.nr);
      var reihe = sauber(kat[v.kategorie] || '');
      var hinweis = sauber(v.titel) + ', ' + reihe + ', ' + mmss(Q.dauer(v)) + ' Minuten';
      return '<a class="vb-k" href="videothek.html?v=' + encodeURIComponent(v.id) + '" data-id="' + esc(v.id) + '"'
        + (kopie ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="Video: ' + esc(hinweis) + '"') + '>'
        + '<span class="vb-b"><img src="' + esc(Q.bild(v, J)) + '" alt="" loading="lazy" decoding="async" width="1280" height="720"></span>'
        + '<span class="vb-t"><small><span>' + esc(reihe) + '</span><span>' + esc(nr) + ' · ' + mmss(Q.dauer(v)) + '</span></small>'
        + '<b>' + esc(sauber(v.titel)) + '</b></span></a>';
    }
    var satz = L.map(function (v) { return kachel(v, false); }).join('');
    var bahn = $('.vb-bahn', host);
    bahn.innerHTML = '<div class="vb-zug">' + satz + (ruhig ? '' : L.map(function (v) { return kachel(v, true); }).join('')) + '</div>';
    host.classList.add('bereit');

    /* Videothek-Seite: im Kino der Seite öffnen */
    bahn.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a.vb-k'); if (!a) return;
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (typeof window.DpVideothekOeffne === 'function') { e.preventDefault(); window.DpVideothekOeffne(a.getAttribute('data-id')); }
    });

    if (ruhig) return;
    /* Lauf: ruhig nach links, beim Drüberfahren oder Fokus fast stehend, mit Ziehen und Wischen von Hand */
    var zug = $('.vb-zug', bahn), x = 0, t0 = null, sicht = true, halt = false, tempo = 34, zieh = null, gezogen = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { sicht = es[0].isIntersecting; }).observe(bahn);
    bahn.addEventListener('mouseenter', function () { halt = true; });
    bahn.addEventListener('mouseleave', function () { halt = false; });
    bahn.addEventListener('focusin', function () { halt = true; });
    bahn.addEventListener('focusout', function () { halt = false; });
    bahn.addEventListener('pointerdown', function (e) { zieh = { x: e.clientX, x0: x }; gezogen = false; halt = true; });
    addEventListener('pointermove', function (e) { if (!zieh) return; var d = e.clientX - zieh.x; if (Math.abs(d) > 6) gezogen = true; x = zieh.x0 - d; });
    addEventListener('pointerup', function (e) { if (!zieh) return; zieh = null; if (e.pointerType !== 'mouse') setTimeout(function () { halt = false; }, 1200); });
    /* nach dem Ziehen kein Klick auf die Kachel */
    bahn.addEventListener('click', function (e) { if (gezogen) { e.preventDefault(); e.stopImmediatePropagation(); gezogen = false; } }, true);
    $$('img, a', bahn).forEach(function (i) { i.draggable = false; });
    (function lauf(t) {
      if (t0 == null) t0 = t;
      var dt = Math.min(64, t - t0); t0 = t;
      if (sicht) {
        var w = zug.scrollWidth / 2 || 1;
        if (!zieh) x += (halt ? tempo * .1 : tempo) * dt / 1000;
        var v = (x % w + w) % w;
        zug.style.transform = 'translate3d(' + (-v).toFixed(1) + 'px,0,0)';
      }
      requestAnimationFrame(lauf);
    })(performance.now());
  }

  /* ══ 5 · Vorschau im Abschnitt „In Claude und ChatGPT“ ═══════════════
     landing-beispiele.js baut dort den Film (.lbf-start mit Vorschaubild). Hier kommt ein stummes
     Vorschauvideo darüber, das läuft, sobald es im Blick ist (landing-start-3). Ab dem Kapitel
     „Grobeinschätzung in Sekunden“ (aus videos.json, sonst ab 0). Geladen wird erst beim ersten Start. */
  function vorschau(platz, Q, J) {
    if (ruhig || !platz) return;
    var id = platz.getAttribute('data-vt-film'), v = (J.videos || []).filter(function (x) { return x.id === id; })[0];
    if (!v) return;
    var ab = 0, kapTitel = platz.getAttribute('data-vorschau-kapitel') || '';
    (Q.kapitel(v) || []).forEach(function (k) { if (kapTitel && k.titel === kapTitel && k.t != null) ab = k.t; });
    var start = null, vid = null, wartet = 0;
    (function suche() {
      start = $('.lbf-start', platz);
      if (!start) { if (++wartet < 60) setTimeout(suche, 250); return; }
      platz.classList.add('mit-vorschau');
      start.insertAdjacentHTML('beforeend', '<span class="lbf-live" aria-hidden="true"><i></i>Vorschau</span>');
      function spiel() {
        if (!start.isConnected) return;
        if (!vid) {
          vid = document.createElement('video');
          vid.className = 'lbf-vorschau'; vid.muted = true; vid.defaultMuted = true; vid.playsInline = true; vid.loop = true;
          vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('aria-hidden', 'true'); vid.preload = 'auto';
          /* immer die Fassung ohne Sprecher: stumm, und die Kapitel passen zu v.kapitel */
          vid.src = (J.basis_medien || 'medien/videothek/') + v.datei + '#t=' + ab;
          start.insertBefore(vid, start.firstChild.nextSibling);
          vid.addEventListener('playing', function () { start.classList.add('spielt'); });
          vid.addEventListener('error', function () { start.classList.remove('spielt'); });
        }
        var p = vid.play(); if (p && p.catch) p.catch(function () {});
      }
      function pause() { if (vid) { try { vid.pause(); } catch (e) {} } start.classList.remove('spielt'); }
      /* landing-start-3 · Marcel 10.12.2026: das Video läuft SOFORT, nicht erst beim Drüberfahren. Stumm, Schleife, inline,
         sobald es im Bild ist, auf jedem Gerät gleich (vorher Hover am Rechner, 60 % im Bild am Handy). Aus dem Bild: Pause. */
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { if (es[0].isIntersecting) spiel(); else pause(); }, { threshold: .25 }).observe(start);
      } else spiel();
      /* Klick: landing-beispiele.js ersetzt den Knopf durch das Video mit Ton, die Vorschau hört auf */
      start.addEventListener('click', function () { pause(); if (vid) vid.removeAttribute('src'); });
    })();
  }

  function los() {
    var Q = window.DpVideoQuelle;
    var hosts = $$('[data-videoband]'), film = $('[data-vt-film][data-vorschau]');
    if (!Q || typeof Q.laden !== 'function') { hosts.forEach(function (h) { h.hidden = true; }); return; }
    if (!hosts.length && !film && !$('[data-kap-von]')) return;
    Q.laden().then(function (J) {
      hosts.forEach(function (h) { band(h, Q, J || {}); });
      if (film) vorschau(film, Q, J || {});
      /* Kapitel als Sprungmarken in die Videothek (ohne „Einstieg“, höchstens acht) */
      $$('[data-kap-von]').forEach(function (ul) {
        var id = ul.getAttribute('data-kap-von'), v = ((J && J.videos) || []).filter(function (x) { return x.id === id && x.datei && !x.geplant; })[0];
        if (!v) { ul.hidden = true; return; }
        ul.innerHTML = (Q.kapitel(v) || []).filter(function (k) { return k.t != null && k.t > 0; }).slice(0, 8).map(function (k) {
          return '<li><a href="videothek.html?v=' + encodeURIComponent(v.id) + '&amp;t=' + k.t + '"><span>' + mmss(k.t) + '</span>' + esc(sauber(k.titel)) + '</a></li>';
        }).join('');
      });
    }).catch(function () { hosts.forEach(function (h) { h.hidden = true; }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
})();
