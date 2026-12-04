/* ═══════════════════════════════════════════════════════════════════════
   dealcheck-glanz.js · landing-checks-glanz-1 (02.12.2026)
   Hochglanz und Licht plus Boarding-Freigabe für die Ergebnisseite von
   Deal-Check (#dkKarte) und Haus-Check (.eg-karte). Marcel 02.12.2026, siehe
   dealcheck-glanz.css. NUR DARSTELLUNG: liest das fertige Ergebnis
   (Ereignis dp:dealcheck-ergebnis bzw. die Zahl im Haus-Check-Ring), rechnet
   nichts und ändert keine Eingabe.
     · Lichtschicht (Streif beim Ergebnis, Schein unter der Maus, Rand leuchtet)
     · 3D-Neigung nur mit Maus und nur am Ergebnis, nie bei ruhiger Darstellung
     · Score-Ring in der Stufenfarbe mit Glanzpunkt, Funken ab „Gut“ (70)
     · Stempel je Score-Stufe (dc-kompakt-1, siehe freigabe() unten), Stufe aus ScoreTier.stufe()
     · Perforation zwischen Score und Kennzahlen
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var sec = document.getElementById('dealcheck');
  if (!sec || !sec.classList.contains('dk-d3')) return;
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var maus = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function el(tag, kl, html) { var e = document.createElement(tag); if (kl) e.className = kl; if (html != null) e.innerHTML = html; return e; }

  /* Lichtschicht in eine Fläche legen (einmal), Schein folgt der Maus */
  function licht(flaeche) {
    if (!flaeche) return null;
    var l = flaeche.querySelector(':scope > .gl-licht');
    if (!l) { l = el('span', 'gl-licht'); l.setAttribute('aria-hidden', 'true'); l.appendChild(el('i', 'gl-rand')); flaeche.appendChild(l); }
    return l;
  }
  function streif(l) { if (!l || ruhig) return; l.classList.remove('gl-streif'); void l.offsetWidth; l.classList.add('gl-streif'); }

  /* Neigung: nur, solange das Ergebnis zu sehen ist */
  function neigung(karte, flaeche, aktiv) {
    if (!karte || !flaeche) return;
    flaeche.addEventListener('mousemove', function (e) {
      var l = flaeche.querySelector(':scope > .gl-licht'), r = flaeche.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (l) { l.style.setProperty('--gl-mx', (x * 100).toFixed(1) + '%'); l.style.setProperty('--gl-my', (y * 100).toFixed(1) + '%'); l.style.setProperty('--gl-schein', '1'); }
      if (!maus || ruhig || !aktiv()) return;
      /* dcbild2 · Marcel 06.12.2026: „Man kann nicht gut auf ‚Eingaben ändern‘ klicken, dann flimmert das immer.“ Über einem
         Bedienelement bleibt die Neigung stehen: sonst kippt die Karte mit jeder Mausbewegung weiter und der Knopf rutscht
         unter dem Zeiger weg (Haus-Check gemessen 4 bis 5 px bei 32 px Knopfhöhe, 26 von 35 Punkten getroffen). */
      if (e.target && e.target.closest && e.target.closest('button,a,summary,input,select,textarea,label,[role="button"]')) return;
      karte.style.setProperty('--gl-ry', ((x - 0.5) * 6).toFixed(2) + 'deg');
      karte.style.setProperty('--gl-rx', ((0.5 - y) * 5).toFixed(2) + 'deg');
      karte.classList.add('gl-neig');
    });
    flaeche.addEventListener('mouseleave', function () {
      var l = flaeche.querySelector(':scope > .gl-licht'); if (l) l.style.setProperty('--gl-schein', '0');
      karte.classList.remove('gl-neig'); karte.style.removeProperty('--gl-ry'); karte.style.removeProperty('--gl-rx');
    });
  }

  /* dc-kompakt-1 · Marcel 04.12.2026: „wenn es 53 Punkte sind, ‚Freigabe erteilt‘. Das darf nicht sein.“
     Bis hierher galt score >= 50 → „Freigabe erteilt“, also auch für Solide (50 bis 69). Jetzt je Stufe der Kette
     (ScoreTier.stufe, js/score-tiers.js), passend zum Urteil des Quick-Checks (qc-auswertung.js: Gut und Sehr gut
     „Kauf“, Solide „verhandeln/prüfen“, Schwach „Nur mit Nachbesserung“, Kritisch „Finger weg“).
     tools/score-ketten-pruefen.mjs schneidet FREIGABE und freigabe() aus und prüft sie gegen die Kette. */
  var FREIGABE = {
    'Sehr gut': { text: 'Freigabe erteilt', ton: 'gut' },
    'Gut': { text: 'Freigabe mit Hinweisen', ton: 'gut' },
    'Solide': { text: 'Prüfen und verhandeln', ton: 'gold' },
    'Schwach': { text: 'Nur mit Nachbesserung', ton: 'pruef' },
    'Kritisch': { text: 'Keine Freigabe', ton: 'pruef' }
  };
  function freigabe(score) {
    var T = window.ScoreTier, w = null;
    if (T && T.stufe) w = T.stufe(score).wort;
    else if (typeof score === 'number' && isFinite(score)) w = score >= 85 ? 'Sehr gut' : score >= 70 ? 'Gut' : score >= 50 ? 'Solide' : score >= 35 ? 'Schwach' : 'Kritisch';
    var f = w && FREIGABE[w];
    return f ? { wort: w, text: f.text, ton: f.ton } : null;
  }

  /* Stempel, Glanzpunkt, Funken */
  function stempel(wirt, score) {
    if (!wirt || score == null) return;
    var f = freigabe(score); if (!f) return;
    var s = wirt.querySelector(':scope > .gl-stempel');
    if (!s) { s = el('span', 'gl-stempel'); s.setAttribute('aria-hidden', 'true'); wirt.appendChild(s); }
    s.textContent = f.text;
    s.setAttribute('data-stufe', f.wort);
    s.className = 'gl-stempel ' + f.ton;
    void s.offsetWidth; s.classList.add('an');
  }
  function ringGlanz(ring, score) {
    if (!ring || ruhig) return;
    var g = ring.querySelector(':scope > .gl-ring-glanz');
    if (!g) { g = el('span', 'gl-ring-glanz'); g.setAttribute('aria-hidden', 'true'); ring.appendChild(g); }
    g.classList.remove('an'); void g.offsetWidth; g.classList.add('an');
    if (score == null || score < 70) return;
    setTimeout(function () {
      for (var i = 0; i < 12; i++) {
        var f = el('i', 'gl-funke'), w = i / 12 * Math.PI * 2, d = 62 + (i % 3) * 8;
        f.style.setProperty('--gl-dx', (Math.cos(w) * d).toFixed(1) + 'px');
        f.style.setProperty('--gl-dy', (Math.sin(w) * d).toFixed(1) + 'px');
        ring.appendChild(f);
        setTimeout(function (n) { return function () { if (n.parentNode) n.parentNode.removeChild(n); }; }(f), 1000);
      }
    }, 1100);
  }
  /* innen=true: als letztes Kind IN den Block (Haus-Check: dealcheck-reiter.js schiebt alles außer .eg-oben unter
     „Mehr anzeigen“, ein Geschwister von .eg-oben landete dort, gemessen 02.12.2026) */
  function perfo(block, innen) {
    if (!block || !block.parentNode) return;
    var n = innen ? block.lastElementChild : block.nextElementSibling;
    if (n && n.classList.contains('gl-perfo')) return;
    var p = el('div', 'gl-perfo', '<i></i><i></i>'); p.setAttribute('aria-hidden', 'true');
    if (innen) block.appendChild(p); else block.parentNode.insertBefore(p, block.nextSibling);
  }

  /* ── 1 · Deal-Check (Vermieten) ─────────────────────────────────── */
  function dealCheck() {
    var karte = document.getElementById('dkKarte'), hinten = document.getElementById('dcErg'), vorn = document.getElementById('dkVorn');
    if (!karte || !hinten || karte.getAttribute('data-gl')) return !!karte;
    karte.setAttribute('data-gl', '1');
    licht(vorn); var lh = licht(hinten);
    neigung(karte, hinten, function () { return karte.classList.contains('gedreht'); });
    /* zurück zur Vorderseite: Neigung sofort lösen, sonst dreht die Karte mit falschem Winkel */
    /* Achtung: classList.remove schreibt das Attribut auch dann, wenn die Klasse fehlt, und löst den Beobachter
       erneut aus (Endlosschleife, am 02.12.2026 auf Staging gemessen: Seite eingefroren). Deshalb nur bei Bedarf. */
    new MutationObserver(function () {
      if (karte.classList.contains('gedreht')) return;
      if (karte.classList.contains('gl-neig')) karte.classList.remove('gl-neig');
      if (hinten.classList.contains('gl-ergebnis')) hinten.classList.remove('gl-ergebnis');
    })
      .observe(karte, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('dp:dealcheck-ergebnis', function (ev) {
      var r = ev.detail || {}, score = typeof r.score === 'number' ? r.score : null;
      var sc = hinten.querySelector('.dk-score');
      perfo(sc);
      hinten.classList.add('gl-ergebnis');
      setTimeout(function () {   /* nach dem Drehen (0,8 s) */
        streif(lh); stempel(sc, score); ringGlanz(document.getElementById('dcRing'), score);
      }, ruhig ? 0 : 450);
    });
    return true;
  }

  /* ── 2 · Haus-Check (Selbst nutzen) ──────────────────────────────── */
  function hausCheck() {
    var karte = document.querySelector('#dealcheck .eg-karte'), hinten = document.getElementById('egHinten');
    if (!karte || !hinten || karte.getAttribute('data-gl')) return !!karte;
    karte.setAttribute('data-gl', '1');
    var aktiv = function () { return !hinten.hidden; };
    neigung(karte, karte, aktiv);
    var zuletzt = '';
    function zeige() {
      if (hinten.hidden) { karte.classList.remove('gl-ergebnis', 'gl-neig'); return; }
      var dial = hinten.querySelector('.eg-dial'), oben = hinten.querySelector('.eg-oben');
      if (!dial) return;
      /* Kennung aus dem Text des Ergebnisses, nicht aus dem HTML: eigene Einfügungen (Stempel, Perforation) ändern sie nicht */
      var kennung = [].map.call(hinten.querySelectorAll('.eg-urteil, .ci-sum, .eg-zahlen, .rt-kern'), function (e) { return e.textContent; }).join('|');
      if (kennung === zuletzt && dial.querySelector('.gl-stempel')) return;
      zuletzt = kennung;
      karte.classList.add('gl-ergebnis');
      var l = licht(karte);
      /* Score aus dem Ring: Endwert steht nach dem Hochzählen (bis ~0,8 s) in #egZahl.
         dc-kompakt-1: zuerst data-score (Endwert, gesetzt von haus-check-landing.js). Der Text kann noch mitten im
         Hochzählen stehen, wenn der Browser Bilder drosselt (gemessen 04.12.2026: Stempel „Nur mit Nachbesserung“ bei 78). */
      setTimeout(function () {
        var ze = document.getElementById('egZahl') || {}, ds = ze.getAttribute ? ze.getAttribute('data-score') : null;
        var z = parseInt(ds != null && ds !== '' ? ds : ze.textContent, 10), score = isFinite(z) ? z : null;
        dial.setAttribute('data-gl', score == null ? '' : score >= 70 ? 'gruen' : score >= 50 ? 'gold' : 'rot');
        perfo(oben, true); streif(l); stempel(hinten.querySelector('.eg-urteil') || dial, score); ringGlanz(dial, score);
      }, ruhig ? 50 : 900);
    }
    new MutationObserver(zeige).observe(hinten, { attributes: true, attributeFilter: ['hidden'] });
    var erg = document.getElementById('egErg');
    if (erg) new MutationObserver(zeige).observe(erg, { childList: true });
    zeige();   /* das Ergebnis kann schon stehen (Link-Vorbelegung dealcheck-link.js rechnet sofort) */
    return true;
  }

  /* Die Karten entstehen erst durch die Skripte der Seite (dealcheck-laden.js lädt asynchron) */
  /* beide Aufrufe sind wiederholbar (data-gl), daher einfach eine Weile nachsehen */
  var n = 0;
  (function warte() {
    dealCheck(); hausCheck();
    var k = document.getElementById('dkKarte'), e = document.querySelector('#dealcheck .eg-karte');
    /* nicht früher aufhören: auf haus-check.html entsteht .eg-karte erst nach dem Deal-Check (gemessen 02.12.2026,
       die Schleife war schon fertig, der Haus-Check blieb ohne Glanz). Ohne Haus-Karte (Startseite) läuft sie 30 s leer mit. */
    var fertig = k && k.getAttribute('data-gl') && e && e.getAttribute('data-gl');
    if (!fertig && n++ < 120) setTimeout(warte, 250);
  })();
})();
