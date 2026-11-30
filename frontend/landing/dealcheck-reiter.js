/* ════════════════════════════════════════════════════════════════════
   dealcheck-reiter.js · landing-reiter-1 (30.11.2026)
   Marcel 30.11.2026: „können wir die Karte für Deal-Check und selbst genutzt
   besser darstellen? … mit den erweiterten Feldern die gleiche Größe mit
   mehreren Reitern und zum Schluss die optionalen Sachen. Und Auswertung mit
   wenig Text, schnell ein Urteil und eine Begründung.“

   NUR DARSTELLUNG. Gerechnet wird weiter in dp2-dealcheck.js (Investor) und
   haus-check-landing.js mit DpEigennutzerKern (Selbst nutzen). Diese Datei
     1. verteilt die Eingaben der Vorderseite auf Reiter (die Elemente werden
        VERSCHOBEN, nicht neu gebaut, alle IDs bleiben, die Rechnung liest sie
        weiter), die Reiterfläche ist immer so hoch wie der höchste Reiter:
        die Karte hat zugeklappt und erweitert dieselbe Größe,
     2. kürzt die Rückseite auf Urteil, eine Kernzahl, zwei bis drei Gründe
        und den Knopf, alles Übrige steht unter „Mehr anzeigen“.
   Greift nur mit <section id="dealcheck" class="dk-d3"> (Startseite, Haus-Check-Seite).
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var sec = document.getElementById('dealcheck');
  if (!sec || !sec.classList.contains('dk-d3')) return;
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, kl, html) { var e = document.createElement(tag); if (kl) e.className = kl; if (html != null) e.innerHTML = html; return e; }
  function txt(n) { return String(n == null ? '' : n).replace(/[<>&]/g, ''); }
  var lfd = 0;

  /* ── Reiter-Gerüst, für beide Karten gleich ──────────────────────── */
  function reiter(wurzel, vorDiesem, liste, name) {
    var id = 'rt' + (++lfd);
    var box = el('div', 'rt-box'), leiste = el('div', 'rt-leiste'), flaeche = el('div', 'rt-flaeche');
    leiste.setAttribute('role', 'tablist'); leiste.setAttribute('aria-label', name);
    var knoepfe = [], felder = [];
    liste.forEach(function (r, i) {
      var b = el('button', 'rt-tab', '<span class="rt-n">' + (i + 1) + '</span>' + r.titel + (r.pflicht ? '<em class="rt-pfl" aria-hidden="true">Pflicht</em>' : ''));
      b.type = 'button'; b.id = id + 't' + i; b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', id + 'p' + i); b.setAttribute('aria-selected', i === 0 ? 'true' : 'false'); b.tabIndex = i === 0 ? 0 : -1;
      var p = el('div', 'rt-feld'); p.id = id + 'p' + i; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id);
      if (r.pflicht) p.appendChild(el('p', 'rt-hinweis', 'Pflichtangaben. Mit ihnen kannst du sofort prüfen.'));
      else if (r.optional) p.appendChild(el('p', 'rt-hinweis', 'Alles freiwillig. Es macht das Ergebnis genauer.'));
      r.knoten.forEach(function (k) { if (k) p.appendChild(k); });
      if (i < liste.length - 1) {
        var w = el('button', 'rt-weiter', 'Weiter zu ' + liste[i + 1].titel + ' <span aria-hidden="true">→</span>'); w.type = 'button';
        w.addEventListener('click', function () { zeige(i + 1, true); });
        p.appendChild(w);
      }
      if (i !== 0) p.hidden = true;
      leiste.appendChild(b); flaeche.appendChild(p); knoepfe.push(b); felder.push(p);
    });
    leiste.style.gridTemplateColumns = 'repeat(' + liste.length + ',1fr)';
    box.appendChild(leiste); box.appendChild(flaeche);
    vorDiesem.parentNode.insertBefore(box, vorDiesem);

    function zeige(i, fokus) {
      knoepfe.forEach(function (b, j) { var an = j === i; b.setAttribute('aria-selected', an ? 'true' : 'false'); b.tabIndex = an ? 0 : -1; b.classList.toggle('an', an); felder[j].hidden = !an; });
      if (fokus) { try { knoepfe[i].focus({ preventScroll: true }); } catch (e) {} }
    }
    knoepfe.forEach(function (b, i) {
      b.addEventListener('click', function () { zeige(i, false); });
      b.addEventListener('keydown', function (e) {
        var n = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (e.key === 'Home') n = -i; if (e.key === 'End') n = knoepfe.length - 1 - i;
        if (n == null) return; e.preventDefault(); zeige((i + n + knoepfe.length) % knoepfe.length, true);
      });
    });
    zeige(0, false);

    /* gleiche Größe: die Fläche ist so hoch wie der höchste Reiter (gemessen, nicht geschätzt) */
    function messen() {
      var sicht = felder.map(function (p) { return p.hidden; }), max = 0;
      flaeche.style.minHeight = '';
      felder.forEach(function (p) { p.hidden = false; p.style.position = 'absolute'; p.style.visibility = 'hidden'; p.style.left = '0'; p.style.right = '0'; });
      felder.forEach(function (p) { max = Math.max(max, p.offsetHeight); });
      felder.forEach(function (p, j) { p.style.position = ''; p.style.visibility = ''; p.style.left = ''; p.style.right = ''; p.hidden = sicht[j]; });
      if (max > 0) flaeche.style.minHeight = max + 'px';
    }
    messen();
    /* nur bei geänderter Breite neu messen: messen() selbst ändert die Höhe, sonst misst es sich endlos */
    var breite = wurzel.offsetWidth;
    var neu = function () { var b = wurzel.offsetWidth; if (b === breite || !b) return; breite = b; clearTimeout(box._t); box._t = setTimeout(messen, 80); };
    if ('ResizeObserver' in window) new ResizeObserver(neu).observe(wurzel);
    window.addEventListener('resize', neu);

    /* Wird ein Feld in einem verdeckten Reiter angesprungen (z. B. leeres Pflichtfeld), erst den Reiter zeigen */
    felder.forEach(function (p, i) {
      [].forEach.call(p.querySelectorAll('input,select,textarea,button'), function (f) {
        var orig = f.focus;
        f.focus = function () { if (p.hidden) zeige(i, false); return orig.apply(this, arguments); };
      });
    });
    return { zeige: zeige, felder: felder, messen: messen };
  }

  /* ════ 1 · Investor (dp2-dealcheck.js, geordnet von dp2-dealcheck-d3.js) ════ */
  function investorVorn() {
    var karte = document.getElementById('dkKarte'), vorn = document.getElementById('dkVorn');
    if (!karte || !vorn || karte.getAttribute('data-d3') !== '1') return false;
    if (vorn.getAttribute('data-rt') === '1') return true;
    vorn.setAttribute('data-rt', '1');
    var $ = function (id) { return document.getElementById(id); };
    var haupt = vorn.querySelector('.d3-haupt'), bind = vorn.querySelector('.dk-bind'), tilg = vorn.querySelector('.dk-tilg'),
        zusatz = $('dkZusatz'), plz = vorn.querySelector('.dk-plz'), obj = $('dkObj'), mehr = vorn.querySelector('.d3-mehr'), los = $('dkDreh');
    if (!haupt || !bind || !los) return true;
    /* Tilgung zurück in die Finanzierung, vor den Zinsstand */
    var stand = $('dkStand'); if (tilg) bind.insertBefore(tilg, stand || null);
    /* Zusatzeinnahmen: im Reiter offen, ohne Klappe */
    if (zusatz) {
      zusatz.open = true; zusatz.classList.add('rt-offen');
      var sm = zusatz.querySelector('summary');
      if (sm) { sm.tabIndex = -1; sm.addEventListener('click', function (e) { e.preventDefault(); }); }
    }
    reiter(vorn, los, [
      { titel: 'Kauf', pflicht: true, knoten: [haupt] },
      { titel: 'Finanzierung', knoten: [bind] },
      { titel: 'Optional', optional: true, knoten: [zusatz, plz, obj] }
    ], 'Eingaben Deal-Check');
    if (mehr && !mehr.querySelector('input')) mehr.parentNode.removeChild(mehr);
    return true;
  }

  /* Rückseite Investor: Urteil, Kernzahl, Gründe; Kennzahlen, Lage und Annahme unter „Mehr anzeigen“ */
  var EUR = function (n) { return Math.round(Math.abs(n)).toLocaleString('de-DE') + ' €'; };
  var DEZ = function (n, s) { return Number(n).toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s }); };
  function gruendeInvestor(k) {
    var g = [];
    /* Schwellen wie die Messbalken in dp2-dealcheck-d3.js (DSCR 1,2 gut, unter 1 schlecht, Bruttorendite 5 % gut) */
    if (isFinite(k.cf_m)) g.push(k.cf_m >= 0
      ? { ton: 'gut', t: 'Die Miete trägt Rate und Kosten.' }
      : { ton: 'schlecht', t: 'Die Miete reicht nicht für Rate und Kosten.' });
    if (k.d_total > 0 && isFinite(k.dscr)) g.push(k.dscr >= 1.2
      ? { ton: 'gut', t: 'Die Miete deckt den Kapitaldienst gut (DSCR ' + DEZ(k.dscr, 2) + ').' }
      : k.dscr >= 1 ? { ton: '', t: 'Die Miete deckt den Kapitaldienst nur knapp (DSCR ' + DEZ(k.dscr, 2) + ').' }
      : { ton: 'schlecht', t: 'Die Miete deckt den Kapitaldienst nicht (DSCR ' + DEZ(k.dscr, 2) + ').' });
    if (isFinite(k.bmy)) g.push(k.bmy >= 5
      ? { ton: 'gut', t: 'Bruttorendite ' + DEZ(k.bmy, 1) + ' %, der Preis passt zur Miete.' }
      : { ton: k.bmy < 4 ? 'schlecht' : '', t: 'Bruttorendite ' + DEZ(k.bmy, 1) + ' %, der Preis ist hoch im Verhältnis zur Miete.' });
    return g.slice(0, 3);
  }
  function listeHtml(g) {
    return '<ul class="rt-gruende">' + g.map(function (x) { return '<li' + (x.ton ? ' data-ton="' + x.ton + '"' : '') + '>' + txt(x.t) + '</li>'; }).join('') + '</ul>';
  }
  function investorHinten(r) {
    var erg = document.getElementById('dcErg'); if (!erg || !r || !r.k) return;
    var kpi = erg.querySelector('.dk-kpi'), lage = document.getElementById('dkLage'), ann = document.getElementById('dcAnnahme'),
        weiter = document.getElementById('dcLos'), score = erg.querySelector('.dk-score');
    if (!score || !weiter) return;
    var kurz = document.getElementById('rtKurz');
    if (!kurz) { kurz = el('div', 'rt-kurz'); kurz.id = 'rtKurz'; score.parentNode.insertBefore(kurz, score.nextSibling); }
    kurz.innerHTML = '<p class="rt-kern"><b class="' + (r.k.cf_m < 0 ? 'neg' : 'pos') + '">' + (r.k.cf_m >= 0 ? '+' : '−') + EUR(r.k.cf_m) + '</b> Cashflow im Monat</p>' + listeHtml(gruendeInvestor(r.k));
    var mehr = document.getElementById('rtMehrI');
    if (!mehr) {
      mehr = el('details', 'rt-mehr'); mehr.id = 'rtMehrI';
      mehr.innerHTML = '<summary><span>Mehr anzeigen</span><em>Kennzahlen, Lage und Annahmen</em></summary><div class="rt-mehr-in"></div>';
      weiter.parentNode.insertBefore(mehr, weiter.nextSibling);
      var inn = mehr.querySelector('.rt-mehr-in');
      [kpi, lage, ann].forEach(function (x) { if (x) inn.appendChild(x); });
      mehr.addEventListener('toggle', function () { var k = document.getElementById('dkKarte'); if (k) k.dispatchEvent(new Event('rt-hoehe')); });
    }
  }
  document.addEventListener('dp:dealcheck-ergebnis', function (e) { investorVorn(); investorHinten(e.detail); });

  /* ════ 2 · Selbst nutzen (haus-check-landing.js) ════ */
  function selbstVorn() {
    var vorne = document.getElementById('egVorne'); if (!vorne) return false;
    if (vorne.getAttribute('data-rt') === '1') return true;
    var mehr = document.getElementById('egMehr'), start = document.getElementById('egStart');
    var grund = vorne.querySelector('.eg-felder');
    if (!mehr || !start || !grund) return false;
    vorne.setAttribute('data-rt', '1');
    var $ = function (id) { return document.getElementById(id); };
    var feld = function (id) { var f = $(id); return f ? (f.closest('.eg-f') || f) : null; };
    var fin = el('div', 'eg-felder'), zus = el('div', 'eg-felder'), ber = el('div', 'eg-felder');
    ['egEk', 'egNetto', 'egBindung', 'egZins', 'egTilg'].forEach(function (id) { var f = feld(id); if (f) fin.appendChild(f); });
    /* Optional in zwei Reitern, sonst wäre er doppelt so hoch wie die übrigen (gemessen 733 gegen 277 px):
       Zustand des Hauses, dann was nur der Bericht braucht (Straße, Grundstück, Erbbaurecht) */
    ['egKeller', 'egGeschosse', 'egDach', 'egAusst', 'egZustand', 'egHzBj', 'egEkl'].forEach(function (id) { var f = feld(id); if (f) zus.appendChild(f); });
    var rest = mehr.querySelector('.eg-felder');
    if (rest) [].slice.call(rest.children).forEach(function (c) { ber.appendChild(c); });
    var R = reiter(vorne, start, [
      { titel: 'Haus', pflicht: true, knoten: [grund] },
      { titel: 'Finanzierung', knoten: [fin] },
      { titel: 'Zustand', optional: true, knoten: [zus] },
      { titel: 'Bericht', optional: true, knoten: [ber] }
    ], 'Eingaben Haus-Check');
    /* haus-check-kauf.js öffnet für Straße und Grundstück $('egMehr').open = true: das zeigt jetzt den Reiter Optional */
    mehr.parentNode.removeChild(mehr);
    var anker = R.felder[3]; anker.id = 'egMehr';
    try { Object.defineProperty(anker, 'open', { configurable: true, get: function () { return !anker.hidden; }, set: function (v) { if (v) R.zeige(3, false); } }); } catch (x) {}
    /* Erbbaurecht blendet zwei Felder ein und aus: danach neu messen */
    var erb = $('egErb'); if (erb) erb.addEventListener('change', function () { setTimeout(R.messen, 30); });
    return true;
  }

  /* Rückseite Selbst nutzen: Urteil, Kernzahl, die drei Gruppen als Gründe; der Rest unter „Mehr anzeigen“ */
  var BEHALTE = ['eg-oben', 'eg-gr', 'rt-kern', 'hc-kauf', 'rt-mehr'];
  var arbeitet = false;
  function selbstHinten() {
    var erg = document.getElementById('egErg'); if (!erg || arbeitet || !erg.querySelector('.eg-oben')) return;
    arbeitet = true;
    try {
      /* Kernzahl: Rate gegen ersparte Miete, dazu der Satz Kaufen oder Mieten */
      var kern = erg.querySelector(':scope > .rt-kern');
      var zahlen = erg.querySelectorAll('.eg-zahlen > div'), satz = erg.querySelector('.eg-satz');
      if (!kern && (zahlen.length || satz)) {
        var w = function (i) { var d = zahlen[i]; return d ? txt(d.querySelector('b') && d.querySelector('b').textContent) : ''; };
        var miete = w(0), rate = w(1);
        kern = el('p', 'rt-kern', (rate ? '<b>' + rate + '</b> Rate im Monat' + (miete && /\d/.test(miete) ? ', ersparte Miete <b>' + miete + '</b>' : '') + '. ' : '')
          + (satz ? '<span>' + txt(satz.textContent) + '</span>' : ''));
        var gr = erg.querySelector('.eg-gr'); erg.insertBefore(kern, gr ? gr.nextSibling : erg.firstChild.nextSibling);
      }
      var mehr = erg.querySelector(':scope > .rt-mehr');
      if (!mehr) {
        mehr = el('details', 'rt-mehr');
        mehr.innerHTML = '<summary><span>Mehr anzeigen</span><em>Monatsrechnung, Annahmen, Nebenkosten</em></summary><div class="rt-mehr-in"></div>';
        erg.appendChild(mehr);
      }
      var inn = mehr.querySelector('.rt-mehr-in');
      [].slice.call(erg.children).forEach(function (c) {
        if (c === mehr || BEHALTE.some(function (k) { return c.classList.contains(k); })) return;
        inn.appendChild(c);
      });
      /* Kaufbox vor „Mehr anzeigen“, damit der Weg zum Bericht sichtbar bleibt */
      var kauf = document.getElementById('hcKauf'); if (kauf && kauf.parentNode === erg && kauf.nextSibling !== mehr) erg.insertBefore(kauf, mehr);
    } finally { arbeitet = false; }
  }

  /* ── Start: beide Karten entstehen per Skript, deshalb warten, bis sie da sind ── */
  var n = 0, t = setInterval(function () {
    var a = investorVorn(), b = selbstVorn() || !document.querySelector('.eg-karte');
    if ((a && b) || ++n > 60) clearInterval(t);
  }, 200);
  var ergWache = function () {
    var erg = document.getElementById('egErg'); if (!erg || erg._rt) return !!erg;
    erg._rt = true;
    new MutationObserver(function () { if (!arbeitet) Promise.resolve().then(selbstHinten); }).observe(erg, { childList: true });
    selbstHinten(); return true;
  };
  var m = 0, t2 = setInterval(function () { if (ergWache() || ++m > 60) clearInterval(t2); }, 250);
  void ruhig;
})();
