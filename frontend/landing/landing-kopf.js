/* landing-kopf.js · landing-kopf-e2-1 (30.11.2026)
   Verhalten des Kopfs „Menü E2“ (Marcel 30.11.2026). Das HTML schreibt tools/landing-kopf-schreiben.mjs in jede Seite.
   - Am Rechner (über 1020 px): „Überblick“ öffnet per Mausüberfahren oder Klick ein großes Menü über die volle Breite.
     Schließen mit Esc (Fokus zurück auf den Knopf), Klick daneben, Verlassen des Kopfs mit der Maus, Tab aus dem Menü.
   - Bis 1020 px: Menü-Knopf öffnet die Liste, „Überblick“ klappt als Akkordeon auf. Esc und Klick daneben schließen.
   - aria-expanded am Knopf und am Menü-Knopf, aktuelle Seite bei Preise bzw. Für Partner als .hier markiert.
   Klicks im Menü zählt besucher-zaehlen.js über data-nav (Gruppe „nav“). Kein Speicher im Browser. */
(function () {
  var nav = document.querySelector('.nav.nav-e2');
  if (!nav) return;
  var menue = nav.querySelector('.kopf-menue');
  var burger = nav.querySelector('.kopf-burger');
  var knoepfe = [].slice.call(nav.querySelectorAll('button.kopf-pkt[aria-controls]'));
  var schmal = function () { return window.matchMedia('(max-width:1020px)').matches; };
  var zuTimer = null;

  function flaeche(b) { return document.getElementById(b.getAttribute('aria-controls')); }
  function setze(b, an) {
    b.setAttribute('aria-expanded', an ? 'true' : 'false');
    var f = flaeche(b); if (f) f.classList.toggle('offen', an);
  }
  function alleZu(ausser) { knoepfe.forEach(function (b) { if (b !== ausser) setze(b, false); }); }
  function burgerSetzen(an) {
    nav.classList.toggle('kopf-auf', an);
    if (burger) {
      burger.setAttribute('aria-expanded', an ? 'true' : 'false');
      burger.setAttribute('aria-label', an ? 'Menü schließen' : 'Menü öffnen');
    }
    if (!an) alleZu(null);
  }

  knoepfe.forEach(function (b) {
    b.addEventListener('click', function () {
      var an = b.getAttribute('aria-expanded') !== 'true';
      /* Die Maus hat das Menü gerade erst geöffnet: der Klick darauf soll es nicht gleich wieder schließen (Falle aus L6) */
      if (!an && !schmal() && Date.now() - (b._dpHover || 0) < 700) return;
      alleZu(b); setze(b, an);
    });
    var li = b.parentNode;
    li.addEventListener('mouseenter', function () {
      if (schmal()) return; clearTimeout(zuTimer); alleZu(b);
      if (b.getAttribute('aria-expanded') !== 'true') { b._dpHover = Date.now(); setze(b, true); }
    });
  });
  nav.addEventListener('mouseleave', function () {
    if (schmal()) return; clearTimeout(zuTimer);
    zuTimer = setTimeout(function () { alleZu(null); }, 180);
  });
  nav.addEventListener('mouseenter', function () { clearTimeout(zuTimer); });
  /* Tab aus dem Menü heraus schließt es (am Rechner) */
  nav.addEventListener('focusout', function (e) {
    if (schmal()) return;
    if (e.relatedTarget && !nav.contains(e.relatedTarget)) alleZu(null);
  });
  if (burger) burger.addEventListener('click', function () { burgerSetzen(!nav.classList.contains('kopf-auf')); });

  document.addEventListener('click', function (e) {
    if (nav.contains(e.target)) {
      /* Ein Link im Menü schließt alles, auch am Handy (Sprung auf eine Stelle derselben Seite) */
      if (e.target.closest('a')) { alleZu(null); burgerSetzen(false); }
      return;
    }
    alleZu(null); if (nav.classList.contains('kopf-auf')) burgerSetzen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var offen = knoepfe.filter(function (b) { return b.getAttribute('aria-expanded') === 'true'; })[0];
    if (offen) { setze(offen, false); offen.focus(); return; }
    if (nav.classList.contains('kopf-auf')) { burgerSetzen(false); if (burger) burger.focus(); }
  });
  /* Wechsel zwischen Handy- und Rechner-Ansicht: alles zu, damit kein halb offenes Menü stehen bleibt */
  window.matchMedia('(max-width:1020px)').addEventListener('change', function () { burgerSetzen(false); });

  /* Aktuelle Seite markieren (Preise, Für Partner) */
  var pfad = location.pathname.replace(/\/$/, '/index.html');
  [].forEach.call(menue.querySelectorAll(':scope > li > a.kopf-pkt'), function (a) {
    var h = (a.getAttribute('href') || '').split('#')[0];
    if (h && h !== '/' && pfad.slice(-h.length) === h) a.classList.add('hier');
  });
})();

/* landing-fuss-6 · Kopieren-Knopf neben den E-Mail-Adressen im Fuß (Marcel 02.12.2026). Erst Zwischenablage-API,
   sonst Markieren + execCommand('copy'). Hinweis „kopiert“ im Knopf selbst (feste Mindestbreite, kein Layoutsprung). */
(function () {
  function hinweis(b, ok) {
    var t = b.querySelector('.fm-kop-t'); if (!t) return;
    t.textContent = ok ? 'Kopiert' : 'Markiert'; b.classList.add('ok');
    clearTimeout(b._dpT); b._dpT = setTimeout(function () { t.textContent = 'Kopieren'; b.classList.remove('ok'); }, 1800);
  }
  function markieren(b) {
    var adr = b.previousElementSibling; if (!adr) return false;
    var r = document.createRange(); r.selectNodeContents(adr);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    return ok;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.fm-kop'); if (!b) return;
    var m = b.getAttribute('data-mail') || '';
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(m).then(function () { hinweis(b, true); }, function () { hinweis(b, markieren(b)); });
    } else hinweis(b, markieren(b));
  });
})();
