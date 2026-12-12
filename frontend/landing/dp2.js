/* ═══════════════════════════════════════════════════════════════════════
   dp2.js · v1555 · Bewegung der DealPilot-Seite
   ───────────────────────────────────────────────────────────────────────
   Zwei Regeln, beide teuer gelernt:
   · Eine Animation darf NIE Bedingung dafuer sein, dass etwas sichtbar
     wird. Im Hintergrund-Tab feuert requestAnimationFrame nie, Timer
     werden auf ~1 s gedrosselt und CSS-Uebergaenge starten nicht. Jede
     Zahl steht deshalb fertig im HTML und wird nur ERSETZT, nie gesetzt.
   · Wer weniger Bewegung eingestellt hat, bekommt alles sofort und ohne.

   v1555 · Marcel am 23.09.2026: "Im Hero bewegt sich der Score nicht und
   die Zahlen." Gemessen, und es war ein Eigentor:

      700 ms  ringSetzen(false)  startet die CSS-Transition (1,6 s)
     2100 ms  ringSetzen(true)   setzt transition:none - MITTEN DRIN

   Das Sicherheitsnetz hat die Animation zerstoert, die es absichern
   sollte. Jetzt merkt sich jeder Teil, ob er gelaufen ist, und das Netz
   greift nur bei dem, der es NICHT ist. Dazu starten Ring und Zahlen
   spaeter und laufen laenger - eine Animation, die vorbei ist, bevor
   jemand hinsieht, ist keine.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function sichtbar() { return document.visibilityState === 'visible'; }

  /* ── Kopf wird fest beim Rollen ─────────────────────────────────── */
  var nav = document.querySelector('.nav');
  if (nav) {
    addEventListener('scroll', function () {
      nav.classList.toggle('fest', scrollY > 14);
    }, { passive: true });
  }

  /* ── Menue am Handy (landing-handy-1, Marcel 22.11.2026 IMG_2052: die Untermenues
        lagen absolut UEBER den anderen Punkten). Jetzt: Klasse .menue-auf an der nav,
        Untermenues klappen als Liste im Fluss auf (.zu-auf am li), erster Tipp auf einen
        Punkt mit Untermenue klappt nur auf, statt wegzuspringen. ─────────────────── */
  var burger = document.querySelector('.burger');
  var navEl = document.querySelector('.nav');
  if (burger && navEl) {
    burger.addEventListener('click', function () {
      var auf = navEl.classList.toggle('menue-auf');
      burger.setAttribute('aria-expanded', auf ? 'true' : 'false');
      if (!auf) navEl.querySelectorAll('li.zu-auf').forEach(function (li) { li.classList.remove('zu-auf'); });
    });
    navEl.querySelectorAll('.nav > .wrap > ul > li').forEach(function (li) {
      var sub = li.querySelector(':scope > ul.sub'); var a = li.querySelector(':scope > a');
      if (!sub || !a) return;
      a.addEventListener('click', function (ev) {
        if (!navEl.classList.contains('menue-auf')) return;
        ev.preventDefault();
        var war = li.classList.contains('zu-auf');
        navEl.querySelectorAll('li.zu-auf').forEach(function (x) { x.classList.remove('zu-auf'); });
        if (!war) li.classList.add('zu-auf');
      });
    });
    navEl.querySelectorAll('ul.sub a').forEach(function (a) {
      a.addEventListener('click', function () { navEl.classList.remove('menue-auf'); });
    });
  }

  /* ── Laufbaender verdoppeln, damit der Ruecksprung unsichtbar ist ─ */
  document.querySelectorAll('.laufband-t, .pmarq-track').forEach(function (t) {
    if (!t.dataset.doppelt) { t.innerHTML += t.innerHTML; t.dataset.doppelt = '1'; }
  });

  /* ── Score-Balken aus einer Liste, damit Zahl und Balken nie
        auseinanderlaufen. Gewichte und KPI-Angaben sind die der
        bisherigen Landing (index.html Z.1500). ────────────────────── */
  var CATS = [
    ['Rendite',            35, 98, '4/4', '#3FA56C'],
    ['Finanzierung',       25, 96, '5/5', '#3FA56C'],
    ['Risiko',             20, 88, '5/6', '#3FA56C'],
    ['Lage & Markt',       10, 60, '5/5', '#C9A84C'],
    ['Upside / Potenzial', 10, 53, '4/4', '#C9A84C'],
  ];
  var bars = document.getElementById('idsBars');
  if (bars) {
    bars.innerHTML = CATS.map(function (c) {
      return '<div class="ids-bar"><div class="top">'
        + '<span class="nm">' + c[0] + '<span class="wt">' + c[1] + '%</span></span>'
        + '<span class="sc" style="color:' + (c[4] === '#C9A84C' ? 'var(--gdi)' : c[4]) + '">' + c[2] + '<small>/100</small></span>'
        + '</div><span class="track"><i data-breit="' + c[2] + '" style="background:' + c[4] + '"></i></span>'
        + '<div class="kp">' + c[3] + ' KPIs</div></div>';
    }).join('');
  }

  /* ── QR im Stub (dekorativ, fester Startwert = immer dasselbe Bild) ─ */
  (function () {
    var host = document.getElementById('idsQr'); if (!host) return;
    var n = 11, cell = 3, svg = '<svg width="' + (n * cell) + '" height="' + (n * cell)
      + '" viewBox="0 0 ' + (n * cell) + ' ' + (n * cell) + '" aria-hidden="true">';
    function fp(x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="' + (7 * cell) + '" height="' + (7 * cell) + '" fill="#0c0b09"/>'
        + '<rect x="' + (x + cell) + '" y="' + (y + cell) + '" width="' + (5 * cell) + '" height="' + (5 * cell) + '" fill="#fff"/>'
        + '<rect x="' + (x + 2 * cell) + '" y="' + (y + 2 * cell) + '" width="' + (3 * cell) + '" height="' + (3 * cell) + '" fill="#0c0b09"/>';
    }
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if ((x < 7 && y < 7) || (x > 3 && y < 7 && x >= n - 7)) continue;
      if (rnd() > 0.55) svg += '<rect x="' + (x * cell) + '" y="' + (y * cell) + '" width="' + cell + '" height="' + cell + '" fill="#0c0b09"/>';
    }
    host.innerHTML = svg + fp(0, 0) + fp((n - 7) * cell, 0) + '</svg>';
  })();

  /* ══ Der Score-Ring und die Balken ═══════════════════════════════════
     Jeder Teil merkt sich, ob er gelaufen ist. Das Sicherheitsnetz
     greift nur bei dem, der es NICHT ist - sonst zerreisst es die
     laufende Animation, so wie bisher. */
  var UMFANG = 333;          /* 2 * PI * 53, siehe stroke-dasharray im CSS */
  var ring = document.querySelector('.ids-dial .pg');
  var zielScore = ring ? parseInt(ring.dataset.score || '87', 10) : 0;

  function ringLos(sofort) {
    if (!ring || ring.dataset.fertig) return;
    ring.dataset.fertig = '1';
    if (sofort) ring.style.transition = 'none';
    ring.style.strokeDashoffset = (UMFANG * (1 - zielScore / 100)).toFixed(1);
  }
  function balkenLos(sofort) {
    document.querySelectorAll('[data-breit]').forEach(function (i, n) {
      if (i.dataset.fertig) return;
      i.dataset.fertig = '1';
      if (sofort) { i.style.transition = 'none'; i.style.width = i.dataset.breit + '%'; return; }
      /* gestaffelt, damit die fuenf Balken nacheinander einlaufen */
      setTimeout(function () { i.style.width = i.dataset.breit + '%'; }, n * 130);
    });
  }

  /* ══ Zaehler ═════════════════════════════════════════════════════════
     Die Zahl steht fertig im HTML. Laeuft der Zaehler, faengt er bei
     null an und ersetzt sie; laeuft er nicht, bleibt sie stehen. */
  function zahlAus(el) {
    var z = parseInt(String(el.textContent).replace(/\D/g, ''), 10);
    return isFinite(z) ? z : null;
  }
  /* landing-strecke-3 · Marcel 18.11.2026: „oben 870 Nutzer, im Hero 879“. Ursache: zwei Läufe auf
     demselben Element. Der erste (0 bis 870 aus dem HTML, 1,6 s) lief weiter, als die frische Zahl
     879 einen zweiten (0,9 s) startete, und schrieb am Ende seine 870 darüber. Jeder Lauf trägt
     jetzt eine Nummer, nur der jüngste darf schreiben. */
  function hoch(el, ziel, dauer) {
    if (el.dataset.fertig) return;
    el.dataset.fertig = '1';
    var laufNr = el._dpLauf = (el._dpLauf || 0) + 1;
    var ende = el.dataset.suffix || '';
    function fertig() { if (el._dpLauf === laufNr) el.textContent = ziel.toLocaleString('de-DE') + ende; }
    if (ruhig || !sichtbar() || dauer === 0) { fertig(); return; }
    var start = null, d = dauer || 1600;
    requestAnimationFrame(function lauf(t) {
      if (el._dpLauf !== laufNr) return;
      if (!start) start = t;
      var p = Math.min(1, (t - start) / d), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(ziel * e).toLocaleString('de-DE') + ende;
      if (p < 1) requestAnimationFrame(lauf); else fertig();
    });
  }

  /* Die Zahlen im Hero laufen nach dem Einblenden los, gestaffelt.
     Vorher waren sie nach 1,1 s vorbei - bevor jemand hinsah. */
  var heroZahlen = [].slice.call(document.querySelectorAll('.hbeleg [data-zaehl]'));
  heroZahlen.forEach(function (e) {
    var z = zahlAus(e); if (z != null) e.dataset.ziel = z;
  });
  if (!ruhig && sichtbar()) {
    /* auf null setzen, damit das Hochlaufen ueberhaupt zu sehen ist */
    heroZahlen.forEach(function (e) { if (e.dataset.ziel) e.textContent = '0'; });
  }
  function heroLos() {
    heroZahlen.forEach(function (e, i) {
      var z = e.dataset.ziel != null ? parseInt(e.dataset.ziel, 10) : zahlAus(e);
      if (z == null) return;
      setTimeout(function () { hoch(e, z, 1500); }, i * 150);
    });
  }

  function alleZeigen() {
    document.querySelectorAll('.rv:not(.in)').forEach(function (e) { e.classList.add('in'); });
  }

  if (ruhig) {
    alleZeigen(); ringLos(true); balkenLos(true);
    heroZahlen.forEach(function (e) { var z = zahlAus(e); if (z != null) hoch(e, z, 0); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.rv').forEach(function (e) { io.observe(e); });

    /* Der Hero kommt zuletzt in Bewegung: erst faehrt die Karte hoch
       (ihre Animation laeuft bis 1,3 s), dann der Ring, dann die Zahlen. */
    setTimeout(function () { ringLos(false); balkenLos(false); }, 1050);
    setTimeout(heroLos, 1250);

    /* Sicherheitsnetz: nach vier Sekunden steht alles - aber nur das,
       was nicht ohnehin gelaufen ist. Die Marker verhindern, dass hier
       eine laufende Animation abgerissen wird. */
    setTimeout(function () {
      alleZeigen(); ringLos(true); balkenLos(true);
      heroZahlen.forEach(function (e) {
        var z = e.dataset.ziel != null ? parseInt(e.dataset.ziel, 10) : zahlAus(e);
        if (z != null) hoch(e, z, 0);
      });
    }, 4000);
  }

  /* ══ Wiederholung ═══════════════════════════════════════════════════
     v1561 · Marcel am 23.09.2026: "dass die Zahlen hochlaufen, irgendwie
     alle zehn Sekunden oder so. Genauso soll die Investor-Deal-Score-
     Karte - die sollte sich auch bewegen."

     Alle zehn Sekunden laufen Hero-Zahlen, Ring und Balken noch einmal.
     Drei Bedingungen, damit das nicht im Leeren passiert:
     · das Fenster ist vorn (im verborgenen Tab feuert rAF ohnehin nie)
     · der Hero steht im Bild - sonst laeuft eine Animation, die niemand
       sieht, und verbraucht nur Strom
     · niemand hat weniger Bewegung eingestellt                        */
  if (!ruhig) {
    var heroBereich = document.querySelector('.hero');
    var heroImBild = true;
    if (heroBereich) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { heroImBild = e.isIntersecting; });
      }, { threshold: 0.25 }).observe(heroBereich);
    }
    setInterval(function () {
      if (!sichtbar() || !heroImBild) return;
      /* Ring und Balken zuruecksetzen und neu ausfahren. */
      if (ring) {
        delete ring.dataset.fertig;
        ring.style.transition = 'none';
        ring.style.strokeDashoffset = UMFANG;
        /* Ein Bild abwarten, sonst fasst der Browser beides zusammen
           und es gibt gar keine Animation. */
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            ring.style.transition = '';
            ringLos(false);
          });
        });
      }
      document.querySelectorAll('[data-breit]').forEach(function (i) {
        delete i.dataset.fertig;
        i.style.transition = 'none';
        i.style.width = '0%';
      });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          document.querySelectorAll('[data-breit]').forEach(function (i) { i.style.transition = ''; });
          balkenLos(false);
        });
      });
      /* Und die Zahlen. */
      heroZahlen.forEach(function (e, i) {
        delete e.dataset.fertig;
        setTimeout(function () {
          var z = e.dataset.ziel != null ? parseInt(e.dataset.ziel, 10) : zahlAus(e);
          if (z != null) hoch(e, z, 1500);
        }, i * 150);
      });
    }, 10000);
  }

  /* Alle uebrigen Zahlen laufen, wenn sie ins Bild kommen. */
  var zio = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var z = e.target.dataset.ziel != null ? parseInt(e.target.dataset.ziel, 10) : zahlAus(e.target);
      if (z != null) hoch(e.target, z);
      zio.unobserve(e.target);
    });
  }, { threshold: 0.35 });
  document.querySelectorAll('[data-zaehl]').forEach(function (e) {
    if (e.closest('.hbeleg')) return;      /* die laufen oben mit */
    zio.observe(e);
  });

  /* ── landing-zahlen-1 · Modulzahl und Registerstand ───────────────── */
  /* Marcel 28.10.2026: „neben registrierte Nutzer auch unsere Daten aus dem Register … so dass sie sich
     automatisch anpassen, wenn neue Werte dazukommen; das gilt auch für die anderen Werte".
     Modulzahl aus window.DP_MODULE (dp2-daten.js), Register aus register-stand.js (nach jeder Ernte
     von tools/messe-schleife-daten.mjs erzeugt), tagesaktuell nachgeladen. */
  function setzeZahl(e, neu) {
    e.dataset.ziel = neu;
    if (!e.hasAttribute('data-zaehl')) { e.textContent = neu.toLocaleString('de-DE'); return; }
    /* ein Zähler, der noch läuft oder noch nicht gestartet ist, wird erst danach nachgezogen */
    (function warte(n) {
      if (!e.dataset.fertig && n < 40) { setTimeout(function () { warte(n + 1); }, 300); return; }
      if (zahlAus(e) === neu) return;
      if (sichtbar() && !ruhig) { delete e.dataset.fertig; hoch(e, neu, 900); }
      else e.textContent = neu.toLocaleString('de-DE');
    })(0);
  }
  window.DP2_setzeZahl = setzeZahl;   /* landing-zahlen-live-1 · landing-zahlen.js zählt live gesetzte Zahlen damit hoch */
  var ZW = ['Null','Ein','Zwei','Drei','Vier','Fünf','Sechs','Sieben','Acht','Neun','Zehn','Elf','Zwölf','Dreizehn','Vierzehn','Fünfzehn','Sechzehn','Siebzehn','Achtzehn','Neunzehn','Zwanzig','Einundzwanzig','Zweiundzwanzig','Dreiundzwanzig','Vierundzwanzig','Fünfundzwanzig'];
  if (window.DP_MODULE && window.DP_MODULE.length) {
    var nMod = window.DP_MODULE.length;
    document.querySelectorAll('[data-modulzahl]').forEach(function (e) { setzeZahl(e, nMod); });
    document.querySelectorAll('[data-modulwort]').forEach(function (e) { e.textContent = ZW[nMod] || String(nMod); });
  }
  if (document.querySelector('[data-reg]')) {
    var rs = document.createElement('script');
    rs.src = 'register-stand.js?d=' + new Date().toISOString().slice(0, 10);
    rs.onload = function () {
      var R = window.DPS_REGISTER; if (!R || !R.kopf) return;
      /* landing-zahlen-live-1 · was landing-zahlen.js schon live gesetzt hat (data-live), bleibt stehen */
      document.querySelectorAll('[data-reg]').forEach(function (e) { if (e.hasAttribute('data-live')) return; var v = R.kopf[e.getAttribute('data-reg')]; if (typeof v === 'number') setzeZahl(e, v); });
    };
    document.head.appendChild(rs);
  }

  /* ── Nutzerzahl vom eigenen Host ─────────────────────────────────── */
  /* Die Zahl steht fertig im HTML. Kommt sie frisch herein und hat sich
     geaendert, laeuft sie noch einmal hoch - dann sieht man, dass sie lebt. */
  /* landing-zahlen-2 · Die Landing liegt auf dealpilot.immo, die API auf app.dealpilot.immo. Der relative
     Pfad lieferte die Landing selbst (HTML), r.json() scheiterte still, und im Hero stand immer der
     Startwert 866 - gemessen 29.10.2026, der Server zaehlte 870. CORS fuer dealpilot.immo ist frei. */
  var _statsUrl = '/api/v1/public/stats', _h = location.hostname;
  if (/dealpilot\.immo$/.test(_h) && !/^app\./.test(_h)) _statsUrl = 'https://app.' + _h.replace(/^www\./, '') + '/api/v1/public/stats';
  fetch(_statsUrl)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.registrierte_nutzer) return;
      /* landing-strecke-3 · EINE Zahl, EINE Regel: auf Zehner abgerundet, davor steht „>“ (879 wird „> 870“).
         Dieselbe Regel nutzt tools/datenumfang-messen.mjs für die Zahl im HTML (data-umfang="nutzer_rund"). */
      var neu = Math.floor(d.registrierte_nutzer / 10) * 10;
      document.querySelectorAll('[data-nutzer]').forEach(function (e) {
        var alt = e.dataset.ziel != null ? parseInt(e.dataset.ziel, 10) : zahlAus(e);
        e.dataset.ziel = neu;
        if (alt === neu) return;
        if (e.hasAttribute('data-zaehl') && sichtbar() && !ruhig) {
          delete e.dataset.fertig;
          hoch(e, neu, 900);
        } else {
          e.textContent = neu.toLocaleString('de-DE');
        }
      });
    })
    .catch(function () {});
})();

/* landing-zaehlen-1/-2 · anonymes Besucherzaehlen (besucher-zaehlen.js) auf jeder Seite, die dp2.js laedt */
(function () {
  try {
    if (window.__dpZaehlen) return; window.__dpZaehlen = true;
    var s = document.createElement('script'); s.src = 'besucher-zaehlen.js?v=v7630'; s.defer = true;
    (document.body || document.documentElement).appendChild(s);
    /* v7630 · utm-Werte einer Anzeige ueber die Adresse an Registrieren-Links und interne Links weitergeben (nichts gespeichert) */
    var u = document.createElement('script'); u.src = 'utm-weitergeben.js?v=v7630'; u.defer = true;
    (document.body || document.documentElement).appendChild(u);
  } catch (e) {}
})();
