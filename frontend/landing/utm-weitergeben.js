/* utm-weitergeben.js · v7630 (Marcel 12.12.2026, „ja“): welche Kampagne zu einer fertigen Anmeldung fuehrt.
   Die Landing speichert NICHTS im Browser (Variante B, 30.11.2026, § 25 TDDDG): kein Cookie, kein localStorage,
   kein sessionStorage. Die utm-Werte reisen deshalb nur ueber die ADRESSE:
     - steht beim Aufruf utm_* in der Adresse, bekommen die Links auf die App-Registrierung
       (app.dealpilot.immo bzw. app.staging.dealpilot.immo mit ?register=1) diese Werte angehaengt,
     - interne Links zwischen Landingpages tragen sie weiter.
   Nur die fuenf Schluessel utm_source, utm_medium, utm_campaign, utm_term, utm_content. Jeder Wert getrimmt, auf
   80 Zeichen gekuerzt und nur mit Buchstaben, Ziffern, Leerzeichen und . _ - + ~ : erlaubt, sonst faellt er weg
   (dieselbe Regel wie backend/src/services/utmHerkunft.js und frontend/js/utm-herkunft.js).
   Ein Link, der schon eigene utm-Werte traegt, bleibt, wie er ist. Ohne utm in der Adresse tut die Datei nichts.
   Umgeschrieben wird beim Laden und noch einmal beim Klick (Links, die erst spaeter entstehen, z. B. im Deal-Check).
   Pruefer: tools/utm-anmeldung-pruefen.mjs (laedt genau diese Datei). */
(function (w) {
  'use strict';
  var SCHLUESSEL = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var MAX = 80;
  var ZEICHEN = /^[\p{L}\p{N} ._+~:-]+$/u;
  var APP = /^app\.(staging\.)?dealpilot\.immo$/;

  function sauber(v) {
    if (v == null) return null;
    var s = String(v).trim();
    if (!s) return null;
    if (s.length > MAX) s = s.slice(0, MAX).trim();
    return ZEICHEN.test(s) ? s : null;
  }
  /* Liste [schluessel, wert] der gueltigen utm-Werte einer Suchzeichenkette (?a=b&...) */
  function ausSuche(search) {
    var q; try { q = new URLSearchParams(search || ''); } catch (e) { return []; }
    var out = [];
    SCHLUESSEL.forEach(function (k) { var v = sauber(q.get(k)); if (v) out.push([k, v]); });
    return out;
  }
  /* Ziel der Weitergabe? App-Registrierung oder eine Seite derselben Landing */
  function istZiel(u, hier) {
    if (!/^https?:$/.test(u.protocol)) return false;
    if (APP.test(u.hostname)) return u.searchParams.get('register') === '1';
    if (u.host !== hier.host) return false;
    if (u.pathname === hier.pathname && u.search === hier.search && u.hash) return false;   /* reiner Sprung auf der Seite */
    return /(^|\/)([^\/.]+|[^\/]+\.html?)?$/.test(u.pathname);   /* Seite, keine Datei wie .pdf, .mp4, .xml */
  }
  /* neue Adresse oder null (unveraendert). href wie im Attribut, basis = location.href */
  function umschreiben(href, basis, utm) {
    if (!href || !utm || !utm.length) return null;
    var roh = String(href).trim();
    if (/^(#|mailto:|tel:|javascript:|data:|blob:)/i.test(roh)) return null;
    var u, hier;
    try { hier = new URL(basis); u = new URL(roh, hier); } catch (e) { return null; }
    if (!istZiel(u, hier)) return null;
    for (var i = 0; i < SCHLUESSEL.length; i++) if (u.searchParams.has(SCHLUESSEL[i])) return null;
    utm.forEach(function (p) { u.searchParams.set(p[0], p[1]); });
    return u.href;
  }

  w.DpUtmWeiter = { SCHLUESSEL: SCHLUESSEL, MAX: MAX, sauber: sauber, ausSuche: ausSuche, umschreiben: umschreiben };

  var utm = ausSuche(w.location && w.location.search);
  if (!utm.length || !w.document) return;
  function link(a) {
    try {
      if (!a || !a.getAttribute) return;
      var neu = umschreiben(a.getAttribute('href'), w.location.href, utm);
      if (neu) a.setAttribute('href', neu);
    } catch (e) {}
  }
  function alle() { try { [].forEach.call(w.document.querySelectorAll('a[href]'), link); } catch (e) {} }
  if (w.document.readyState === 'loading') w.document.addEventListener('DOMContentLoaded', alle); else alle();
  /* am window in der Einfangphase: vor einstieg.js (document, Einfangphase), das den Registrieren-Link abfaengt */
  ['click', 'auxclick', 'contextmenu'].forEach(function (t) {
    w.addEventListener(t, function (e) { try { link(e.target && e.target.closest && e.target.closest('a[href]')); } catch (x) {} }, true);
  });
})(window);
