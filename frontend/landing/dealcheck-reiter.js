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
  /* Zahl aus einem Feld, deutsch geschrieben („310.000“, „4,1“) */
  function zahlFeld(id) {
    var e = document.getElementById(id), s = e ? String(e.value || '').trim().replace(/\s|€|%/g, '') : '';
    if (!s) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s.replace(',', '.')); return isFinite(n) ? n : null;
  }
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
      if (r.hinweis) p.appendChild(el('p', 'rt-hinweis', r.hinweis));
      else if (r.pflicht) p.appendChild(el('p', 'rt-hinweis', 'Pflichtangaben. Mit ihnen kannst du sofort prüfen.'));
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
    return { zeige: zeige, felder: felder, messen: messen, box: box };
  }

  /* ── dc-kompakt-1 · „Erweiterte Angaben“: die Reiter in einem zugeklappten Bereich ─────────────────────
     Knopf mit Pfeil und Zähler, aria-expanded/aria-controls, zugeklappt inert (nicht per Tab erreichbar),
     Zustand je Modus in der Sitzung (sessionStorage, ohne Speicher einfach zu). Aufklappen über
     grid-template-rows (0fr → 1fr), bei ruhiger Darstellung ohne Bewegung (CSS). Springt ein Skript ein Feld
     im zugeklappten Bereich an (leeres Feld, „Mehr“ im Haus-Check-Kauf), klappt er vorher auf.
     Meldet jede Änderung als dp:erweitert (die Einbettung misst dann die Höhe neu). */
  function erweitert(R, modus) {
    var box = R.box, k = 'dp_dc_erw_' + modus;
    var w = el('div', 'rt-erw'), knopf = el('button', 'rt-erw-knopf'), zelle = el('div', 'rt-erw-zelle'), innen = el('div', 'rt-erw-in');
    var id = 'rtErw' + (++lfd);
    knopf.type = 'button'; knopf.setAttribute('aria-expanded', 'false'); knopf.setAttribute('aria-controls', id);
    knopf.innerHTML = '<span class="rt-erw-t">Erweiterte Angaben</span><small class="rt-erw-n"></small><i class="rt-erw-pfeil" aria-hidden="true"></i>';
    zelle.id = id; zelle.setAttribute('role', 'region'); zelle.setAttribute('aria-label', 'Erweiterte Angaben');
    box.parentNode.insertBefore(w, box);
    innen.appendChild(box); zelle.appendChild(innen); w.appendChild(knopf); w.appendChild(zelle);
    /* Zähler: sichtbare Eingaben (die Reiter selbst zählen nicht als verdeckt), die Zinsbindung als eine Angabe */
    function zaehle() {
      var n = 0;
      [].forEach.call(box.querySelectorAll('input:not([type=hidden]),select,textarea,.rt-zb'), function (f) {
        if (f.closest('.rt-zb') && f !== f.closest('.rt-zb')) return;
        for (var e = f; e && e !== box; e = e.parentElement) {
          if (e.classList.contains('rt-feld')) continue;
          if (e.hidden || e.style.display === 'none') return;
        }
        n++;
      });
      knopf.querySelector('.rt-erw-n').textContent = n + ' weitere Angabe' + (n === 1 ? '' : 'n') + ', optional';
    }
    var auf = false;
    function setze(an, still) {
      auf = !!an;
      w.classList.toggle('auf', auf);
      knopf.setAttribute('aria-expanded', auf ? 'true' : 'false');
      if ('inert' in zelle) zelle.inert = !auf; else zelle.setAttribute('aria-hidden', auf ? 'false' : 'true');
      if (!still) { try { sessionStorage.setItem(k, auf ? '1' : '0'); } catch (e) {} }
      if (auf) setTimeout(R.messen, 0);
      try { document.dispatchEvent(new CustomEvent('dp:erweitert', { detail: { modus: modus, auf: auf } })); } catch (e) {}
    }
    knopf.addEventListener('click', function () { setze(!auf); });
    box.addEventListener('change', zaehle);
    [].forEach.call(box.querySelectorAll('input,select,textarea,button'), function (f) {
      var orig = f.focus;
      f.focus = function () { if (!auf) setze(true); return orig.apply(this, arguments); };
    });
    var gemerkt = null; try { gemerkt = sessionStorage.getItem(k); } catch (e) {}
    zaehle(); setze(gemerkt === '1', true);
    return { setze: setze, offen: function () { return auf; } };
  }

  /* ════ 1 · Investor (dp2-dealcheck.js, geordnet von dp2-dealcheck-d3.js) ════ */
  function investorVorn() {
    var karte = document.getElementById('dkKarte'), vorn = document.getElementById('dkVorn');
    if (!karte || !vorn || karte.getAttribute('data-d3') !== '1') return false;
    if (vorn.getAttribute('data-rt') === '1') return true;
    vorn.setAttribute('data-rt', '1');
    var $ = function (id) { return document.getElementById(id); };
    var haupt = vorn.querySelector('.d3-haupt'), bind = vorn.querySelector('.dk-bind'), tilg = vorn.querySelector('.dk-tilg'),
        zusatz = $('dkZusatz'), plz = vorn.querySelector('.dk-plz'), obj = $('dkObj'), mehr = vorn.querySelector('.d3-mehr'), los = $('dkDreh'),
        str = vorn.querySelector('.dk-str'), ort = $('dcOrtF'), ek = vorn.querySelector('.dk-ek'), zinsE = $('dkZinsEigen'), chips = $('dkChips');
    if (!haupt || !bind || !los) return true;
    /* landing-reiter-2 · Reiter Objekt wie im Haus-Check: Anschrift (Straße und Hausnummer, PLZ, Ort), dann die Zahlen */
    var adr = el('div', 'rt-adr'); [str, plz, ort].forEach(function (x) { if (x) adr.appendChild(x); });
    var pl = plz && plz.querySelector('span'); if (pl) pl.innerHTML = 'PLZ';
    if (obj) { obj.classList.add('rt-zwei'); [].forEach.call(obj.querySelectorAll('.dk-f span'), function (s) { s.innerHTML = s.innerHTML.replace(/\s*<em>optional<\/em>/, ' <em>optional</em>'); }); }
    /* landing-reiter-2 · Finanzierung in derselben Reihenfolge wie im Haus-Check: Eigenkapital, Zinsbindung, Zins, Tilgung */
    var fin = el('div', 'rt-fin'), leg = bind.querySelector('legend');
    if (ek) fin.appendChild(ek);
    var zb = el('div', 'rt-zb', '<span class="rt-lab">Zinsbindung</span>'); if (chips) zb.appendChild(chips); fin.appendChild(zb);
    if (zinsE) { zinsE.hidden = false; zinsE.removeAttribute('hidden'); var zs = zinsE.querySelector('span'); if (zs) zs.innerHTML = 'Zins <em>leer = indikativ</em>'; fin.appendChild(zinsE); }
    if (tilg) fin.appendChild(tilg);
    var stand = $('dkStand'); if (stand) fin.appendChild(stand);
    if (leg) leg.hidden = true;
    bind.appendChild(fin);
    /* Platzhalter des Zinsfelds = gerade gewählter indikativer Zins */
    var zf = $('dcZins'), zinsPh = function () { var a = chips && chips.querySelector('button.an small'); if (zf && a && /\d/.test(a.textContent)) zf.placeholder = a.textContent.replace(' %', ''); };
    if (chips) { new MutationObserver(zinsPh).observe(chips, { subtree: true, childList: true, characterData: true, attributes: true }); zinsPh(); }
    /* Zusatzeinnahmen: im Reiter offen, ohne Klappe */
    if (zusatz) {
      zusatz.open = true; zusatz.classList.add('rt-offen');
      var sm = zusatz.querySelector('summary');
      if (sm) { sm.tabIndex = -1; sm.addEventListener('click', function (e) { e.preventDefault(); }); }
    }
    /* einbettung-dc-3 · Marcel 03.12.2026 „die kompakte Karte … ein bisschen kompakter“: NUR in der Einbettung
       (html.dp-dc-kompakt, gesetzt von dealcheck-einbettung.js). Objekt trägt nur die Grundfelder (PLZ neben Objektart,
       Kaufpreis und Kaltmiete, Baujahr und Wohnfläche), Straße, Zustand und Hausgeld wandern in den Reiter Optional.
       Elemente werden verschoben, nicht neu gebaut, alle IDs bleiben. Startseite und Haus-Check-Seite unverändert. */
    var extra = null;
    if (document.documentElement.classList.contains('dp-dc-kompakt')) {
      var art = obj && obj.querySelector('.dk-art'), zst = obj && obj.querySelector('.dk-zst'), hg = obj && obj.querySelector('.dk-hg');
      if (str && str.parentNode === adr) adr.removeChild(str);
      if (art) { art.style.gridColumn = 'auto'; if (ort && ort.parentNode === adr) adr.insertBefore(art, ort); else adr.appendChild(art); }
      extra = el('div', 'rt-adr rt-kompakt-opt');
      [str, zst, hg].forEach(function (x) { if (x) { x.style.gridColumn = 'auto'; extra.appendChild(x); } });
      if (str) str.style.gridColumn = '1 / -1';
    }
    /* dc-kompakt-1 · Marcel 04.12.2026 „ab Baujahr zum Aufklappen mit erweiterten Angaben“: sichtbar bleibt alles vor dem
       Baujahr (Anschrift, Kaufpreis, Kaltmiete, Objektart). Pflicht sind davon PLZ, Kaufpreis und Kaltmiete, hinter dem
       Baujahr liegt kein Pflichtfeld (Eigenkapital, Zins und Tilgung haben Vorgaben). Ab Baujahr stehen die Reiter im
       zugeklappten Bereich „Erweiterte Angaben“, alle IDs bleiben, die Vorgaben gelten weiter. */
    var pfl = el('div', 'rt-feld rt-pflicht');
    pfl.appendChild(el('p', 'rt-hinweis', 'Pflicht sind PLZ, Kaufpreis und Kaltmiete. Alles Weitere ist optional.'));
    pfl.appendChild(adr); pfl.appendChild(haupt);
    var artI = obj && obj.querySelector('.dk-art');
    if (artI && !extra) { artI.style.gridColumn = 'auto'; pfl.appendChild(artI); }
    var R = reiter(vorn, los, [
      { titel: 'Objekt', hinweis: 'Genauer mit Baujahr, Fläche und Zustand.', knoten: [obj] },
      { titel: 'Finanzierung', hinweis: 'Ohne Angabe rechnen wir mit 80 % Finanzierung und dem indikativen Zins.', knoten: [bind] },
      { titel: 'Optional', optional: true, knoten: [extra, zusatz] }
    ], 'Eingaben Deal-Check');
    R.box.parentNode.insertBefore(pfl, R.box);
    erweitert(R, 'inv');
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
    var fin = el('div', 'eg-felder'), zus = el('div', 'eg-felder'), ber = el('div', 'eg-felder'), adr = el('div', 'eg-felder rt-adr');
    /* landing-reiter-2 · Reiter Objekt wie beim Investor: Anschrift zuerst (Straße und Hausnummer, PLZ, Ort), dann die Zahlen */
    var fStr = feld('egStr'), fPlz = feld('egPlz'), fOrt = $('egOrtF');
    if (fStr) { var sl = fStr.querySelector('span'); if (sl) sl.innerHTML = 'Straße und Hausnummer <em>optional · genauer mit Adresse</em>'; fStr.classList.add('eg-breit'); adr.appendChild(fStr); }
    if (fPlz) adr.appendChild(fPlz);
    if (fOrt) adr.appendChild(fOrt);
    grund.parentNode.insertBefore(adr, grund);
    /* landing-reiter-2 · Finanzierung in derselben Reihenfolge wie beim Investor: Eigenkapital, Zinsbindung, Zins, Tilgung, dann Netto */
    var fEk = feld('egEk'); if (fEk) { fEk.classList.add('eg-breit'); fin.appendChild(fEk); }
    var sel = $('egBindung'), chipsBox = el('div', 'eg-breit rt-zb', '<span class="rt-lab">Zinsbindung</span>');
    var chips = el('div', 'dk-chips rt-chips'); chips.setAttribute('role', 'radiogroup'); chips.setAttribute('aria-label', 'Zinsbindung');
    if (sel && !sel.querySelector('option[value="5"]')) { var o5 = document.createElement('option'); o5.value = '5'; o5.textContent = '5 Jahre'; sel.insertBefore(o5, sel.firstChild); }
    ['5', '10', '15', '20'].forEach(function (b) {
      var k = el('button', '', '<b>' + b + ' J</b><small>–</small>'); k.type = 'button'; k.setAttribute('role', 'radio'); k.setAttribute('data-b', b);
      k.addEventListener('click', function () { if (sel) { sel.value = b; sel.dispatchEvent(new Event('change')); } chipsSetzen(); });
      chips.appendChild(k);
    });
    chipsBox.appendChild(chips); fin.appendChild(chipsBox);
    if (sel) { var fb = sel.closest('.eg-f'); if (fb) { fb.hidden = true; fb.style.display = 'none'; ber.appendChild(fb); } }
    var fZ = feld('egZins'); if (fZ) { var zl = fZ.querySelector('span'); if (zl) zl.innerHTML = 'Zins <em>leer = indikativ</em>'; fin.appendChild(fZ); }
    var fT = feld('egTilg'); if (fT) { var tl = fT.querySelector('span'); if (tl) tl.innerHTML = 'Tilgung im Jahr'; fin.appendChild(fT); }
    var fN = feld('egNetto'); if (fN) fin.appendChild(fN);
    var stand = el('small', 'dk-stand eg-breit rt-stand', 'Zins wird geladen …'); fin.appendChild(stand);
    /* indikativer Zins je Bindung: dieselbe Quelle und Stufe wie der Kern (eigennutzer-kern.js daten/rechneDemo) */
    var IR = null, ST = null, standT = '';
    function stufe() {
      var kp = zahlFeld('egKp'), ek = zahlFeld('egEk') || 0;
      /* landing-checks-ux-4 · Eigenkapital leer = Annahme Darlehen 80 % (haus-check-landing.js), also Stufe standard wie der Deal-Check */
      if (!String(($('egEk') || {}).value || '').trim()) return 'standard';
      if (!(kp > 0) || !ST) return 'standard';
      var ltv = Math.max(0, kp * 1.1 - ek) / kp * 100;
      return ltv <= ST.premium ? 'premium' : ltv <= ST.standard ? 'standard' : ltv <= ST.schwach ? 'schwach' : 'voll';
    }
    function chipsSetzen() {
      var s = stufe(), cur = sel ? sel.value : '10', zf = $('egZins');
      [].forEach.call(chips.querySelectorAll('button'), function (k) {
        var b = k.getAttribute('data-b'), an = b === cur, w = IR && IR[b] && IR[b][s];
        k.classList.toggle('an', an); k.setAttribute('aria-checked', an ? 'true' : 'false');
        k.querySelector('small').textContent = w != null && isFinite(w) ? Number(w).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %' : '–';
        if (an && zf && w != null) zf.placeholder = Number(w).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      });
      if (ST && ST[s] && standT) stand.textContent = standT.replace(/@@/, ST[s]);
    }
    ['egKp', 'egEk'].forEach(function (id) { var f = $(id); if (f) f.addEventListener('input', chipsSetzen); });
    var h = location.hostname, api = (/^app\./.test(h) || h === 'localhost' ? location.origin : (/staging/.test(h) ? 'https://app.staging.dealpilot.immo' : 'https://app.dealpilot.immo')) + '/api/v1/market-rates/bauzins';
    fetch(api).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.indicativeRates) throw 0;
      IR = d.indicativeRates; ST = d.stufen_ltv || null;
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d.abgerufen || '')), st = m ? m[3] + '.' + m[2] + '.' + m[1] : '';
      standT = 'Zins für @@ % Beleihung, indikativ aus amtlichen Zinsdaten' + (st ? ' · Stand ' + st : '');
      chipsSetzen();
    }).catch(function () { stand.textContent = 'Der Tageszins ist gerade nicht abrufbar. Ohne eigenen Zins rechnet der Haus-Check mit dem gespeicherten Stand.'; chipsSetzen(); });
    chipsSetzen();
    /* Optional in zwei Reitern, sonst wäre er doppelt so hoch wie die übrigen (gemessen 733 gegen 277 px):
       Zustand des Hauses, dann was nur der Bericht braucht (Straße, Grundstück, Erbbaurecht) */
    ['egKeller', 'egGeschosse', 'egDach', 'egAusst', 'egZustand', 'egHzBj', 'egEkl'].forEach(function (id) { var f = feld(id); if (f) zus.appendChild(f); });
    var rest = mehr.querySelector('.eg-felder');
    if (rest) [].slice.call(rest.children).forEach(function (c) { ber.appendChild(c); });
    /* dc-kompakt-1 · sichtbar bleibt alles bis einschließlich Baujahr: Baujahr ist hier PFLICHT (eigennutzer-kern.js
       rechne(): Kaufpreis, Wohnfläche, Baujahr), deshalb nicht im zugeklappten Bereich. Ab der Objektart (Vorgabe
       Einfamilienhaus) liegt alles unter „Erweiterte Angaben“: Objekt (Objektart, Keller, Geschosse, Dach), Finanzierung,
       Zustand (Ausstattung, Zustand, Heizung, Energieklasse), Bericht. Zwei Hausreiter statt einem, sonst wäre der
       Objekt-Reiter mit acht Feldern der höchste (gemessen 418 px) und bestimmte die Höhe aufgeklappt. */
    var obj = el('div', 'eg-felder'), fArt = feld('egArt');
    if (fArt) obj.appendChild(fArt);
    ['egKeller', 'egGeschosse', 'egDach'].forEach(function (id) { var f = feld(id); if (f) obj.appendChild(f); });
    var pfl = el('div', 'rt-feld rt-pflicht');
    pfl.appendChild(el('p', 'rt-hinweis', 'Pflicht sind PLZ, Kaufpreis, Wohnfläche und Baujahr. Alles Weitere ist optional.'));
    pfl.appendChild(adr); pfl.appendChild(grund);
    var R = reiter(vorne, start, [
      { titel: 'Objekt', hinweis: 'Vorbelegt mit einem typischen Einfamilienhaus. Ändern, wenn es anders ist.', knoten: [obj] },
      { titel: 'Finanzierung', hinweis: 'Ohne Angabe rechnen wir mit 80 % Finanzierung und dem indikativen Zins.', knoten: [fin] },
      { titel: 'Zustand', optional: true, knoten: [zus] },
      { titel: 'Bericht', optional: true, knoten: [ber] }
    ], 'Eingaben Haus-Check');
    R.box.parentNode.insertBefore(pfl, R.box);
    var ERW = erweitert(R, 'selbst');
    /* haus-check-kauf.js öffnet für Straße und Grundstück $('egMehr').open = true: das zeigt jetzt den Reiter Bericht
       (dc-kompakt-1: und klappt die erweiterten Angaben auf) */
    mehr.parentNode.removeChild(mehr);
    var anker = R.felder[3]; anker.id = 'egMehr';
    try { Object.defineProperty(anker, 'open', { configurable: true, get: function () { return !anker.hidden && ERW.offen(); }, set: function (v) { if (v) { ERW.setze(true); R.zeige(3, false); } } }); } catch (x) {}
    /* Erbbaurecht blendet zwei Felder ein und aus: danach neu messen */
    var erb = $('egErb'); if (erb) erb.addEventListener('change', function () { setTimeout(R.messen, 30); });
    /* landing-reiter-2b · PLZ ist Pflicht und steht nicht mehr als Beispielwert im Feld: ohne PLZ wird nicht geprüft,
       das Feld wird markiert und angesprungen (wie beim Investor). Läuft vor dem Klick-Hörer von haus-check-landing.js. */
    document.addEventListener('click', function (ev) {
      if (!ev.target.closest || !ev.target.closest('#egStart')) return;
      var p = $('egPlz'); if (!p || /^\d{5}$/.test(String(p.value || '').trim())) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      var f = p.closest('.eg-f'); if (f) { f.classList.add('dk-fehlt'); setTimeout(function () { f.classList.remove('dk-fehlt'); }, 2400); }
      p.focus();
    }, true);
    return true;
  }

  /* Rückseite Selbst nutzen: Urteil, Kernzahl, die drei Gruppen als Gründe; der Rest unter „Mehr anzeigen“ */
  var BEHALTE = ['eg-oben', 'rt-kern', 'rt-gruende', 'hc-kauf', 'rt-mehr'];   /* landing-reiter-2 · Balken der Gruppen unter „Mehr anzeigen“, Gründe als Liste wie beim Investor */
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
        var ob = erg.querySelector('.eg-oben'); erg.insertBefore(kern, ob ? ob.nextSibling : erg.firstChild);
      }
      /* landing-reiter-2 · die drei Gruppen (Preis, Zustand, Leistbarkeit) als Gründe mit Ampelpunkt, Schwellen wie farbe() in haus-check-landing.js */
      if (kern && !erg.querySelector(':scope > .rt-gruende')) {
        var g = [].map.call(erg.querySelectorAll('.eg-gr .eg-g'), function (x) {
          var s = parseFloat((x.querySelector('b') || {}).textContent), k = txt((x.querySelector('span') || {}).textContent), t = txt((x.querySelector('small') || {}).textContent);
          return { ton: !isFinite(s) ? '' : s >= 70 ? 'gut' : s < 50 ? 'schlecht' : '', t: (k ? k.charAt(0) + k.slice(1).toLowerCase() + ': ' : '') + t };
        }).filter(function (x) { return x.t; }).slice(0, 3);
        if (g.length) { var ul = el('div', '', listeHtml(g)).firstChild; erg.insertBefore(ul, kern.nextSibling); }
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
