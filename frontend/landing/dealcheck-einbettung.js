/* ═══════════════════════════════════════════════════════════════════════
   dealcheck-einbettung.js · landing-einbettung-dc-1 (02.12.2026)
   Nur auf dealcheck-einbettung.html: die Deal-Check-Karte (Reiter „Zum
   Vermieten / Selbst nutzen") im iframe auf junker-immobilien.io.
   Auftrag der Junker-Immobilien-Sitzung (Marcel: „genau so übernehmen“).

   1. Elternseite prüfen: nur ERLAUBT (junker-immobilien.io, www., dev.).
      Auf Staging zusätzlich staging.dealpilot.immo als Test-Eltern.
      Herkunft aus location.ancestorOrigins, sonst document.referrer.
   2. Höhe melden: window.parent.postMessage({type:'dp:hoehe', hoehe:px}, eltern)
      bei jeder Größenänderung (ResizeObserver, gedrosselt), NIE an '*'.
   3. Herkunft: Elternseite junker-immobilien.io => quelle=junker
      (sessionStorage dp_quelle, wie dealcheck-link.js).
   4. Absprünge in neuem Fenster: jeder Link, der die Karte verlässt
      (Registrieren, „In DealPilot weiterrechnen“, App), target=_blank +
      rel=noopener. Der Kauf des Haus-Check-Berichts (Stripe geht nicht im
      Rahmen) öffnet haus-check.html auf dealpilot.immo, vorbelegt per
      Fragment mit quelle.
   5. Vorbelegung per Fragment wie dealcheck-link.js. Welcher Reiter:
      mit nkm Vermieten, mit wfl/bj ohne nkm Selbst nutzen, oder
      #dealcheck&modus=selbst. Sonst Vermieten.
   Keine Besucherzählung, keine Pop-ups (die Seite lädt dp2.js nicht).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var STAGING = /(^|\.)staging\.dealpilot\.immo$/.test(location.hostname);
  var ERLAUBT = /^https:\/\/((www|dev)\.)?junker-immobilien\.io$/;
  var JUNKER = ERLAUBT;
  function erlaubt(o) { return !!o && (ERLAUBT.test(o) || (STAGING && o === 'https://staging.dealpilot.immo')); }

  var imRahmen = true; try { imRahmen = window.top !== window; } catch (e) { imRahmen = true; }
  var eltern = null;
  try { if (location.ancestorOrigins && location.ancestorOrigins.length) eltern = location.ancestorOrigins[0]; } catch (e) {}
  if (!eltern) { try { eltern = document.referrer ? new URL(document.referrer).origin : null; } catch (e) { eltern = null; } }
  if (!imRahmen || !erlaubt(eltern)) eltern = null;

  document.documentElement.classList.add('dp-dc-einbettung');
  window._dpDcEinbettung = true;

  /* 3 · Herkunft */
  if (eltern && JUNKER.test(eltern)) { try { sessionStorage.setItem('dp_quelle', 'junker'); } catch (e) {} }
  function quelle() { try { var q = sessionStorage.getItem('dp_quelle'); return q === 'junker' ? q : null; } catch (e) { return null; } }

  /* 5 · Reiter aus dem Fragment (dealcheck-link.js liest window._dpEinbettungHaus) */
  var h = location.hash || '', p = null;
  try { p = /^#dealcheck&/.test(h) ? new URLSearchParams(h.slice('#dealcheck&'.length)) : null; } catch (e) { p = null; }
  var selbst = !!(p && (p.get('modus') === 'selbst' || (!p.get('nkm') && (p.get('wfl') || p.get('bj')))));   /* Boolean: dealcheck-link.js prüft === true */
  window._dpEinbettungHaus = selbst;
  if (selbst) {
    var n = 0;
    (function reiter() {
      var b = document.querySelector('#dealcheck .eg-umsch button[data-m="selbst"]');
      if (b) { if (b.getAttribute('aria-selected') !== 'true') b.click(); return; }
      if (n++ < 80) setTimeout(reiter, 150);
    })();
  }

  /* 4 · Absprünge: alles außerhalb der Karte in neuem Fenster */
  function basis() { return STAGING ? 'https://staging.dealpilot.immo' : 'https://dealpilot.immo'; }
  function mitQuelle(url) {
    var q = quelle(); if (!q || /[?&#]quelle=/.test(url)) return url;
    var i = url.indexOf('#'); if (i >= 0 && /#(dc=|dealcheck&)/.test(url.slice(i))) return url + '&quelle=' + q;
    var vor = i < 0 ? url : url.slice(0, i), nach = i < 0 ? '' : url.slice(i);
    return vor + (vor.indexOf('?') < 0 ? '?' : '&') + 'quelle=' + q + nach;
  }
  function wert(id) { var e = document.getElementById(id); var s = e ? String(e.value || '').replace(/\D/g, '') : ''; return s; }
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    /* Haus-Check-Bericht kaufen: auf dealpilot.immo weiter, mit den Angaben */
    var kauf = t && t.closest && t.closest('#hcKaufen');
    if (kauf) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      var f = [['kp', wert('egKp')], ['wfl', wert('egWfl')], ['bj', wert('egBj')], ['plz', wert('egPlz')]].filter(function (x) { return x[1]; })
        .map(function (x) { return x[0] + '=' + x[1]; });
      var q = quelle(); if (q) f.push('quelle=' + q);
      window.open(basis() + '/haus-check.html#dealcheck' + (f.length ? '&' + f.join('&') : ''), '_blank', 'noopener');
      return;
    }
    var a = t && t.closest && t.closest('a[href]'); if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) return;
    a.setAttribute('href', mitQuelle(a.href));
    a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener');
  }, true);

  /* 2 · Höhe an die Elternseite, nur bei Änderung, gedrosselt */
  if (!eltern) return;
  var letzte = 0, plan = null;
  function melden() {
    plan = null;
    var b = document.body; if (!b) return;
    /* landing-einbettung-dc-1c · gemessen: documentElement.scrollHeight ist mindestens die Rahmenhöhe (wuchs dadurch mit jeder
       Meldung), und zugeklappte Inhalte („Mehr anzeigen“) haben eine Höhe, sind aber abgeschnitten. Maßgeblich ist der body
       bzw. das Ende des Abschnitts, nachgemessen nach jedem Klick und jeder Transition. */
    var s = document.getElementById('dealcheck'), y = window.scrollY || 0;
    var h = Math.max(b.scrollHeight, s ? s.getBoundingClientRect().bottom + y : 0);
    var hoehe = Math.ceil(h) + 4;   /* kleiner Puffer gegen 1 bis 2 px Rundung, sonst Scrollleiste im Rahmen */
    if (hoehe && Math.abs(hoehe - letzte) > 2) {
      letzte = hoehe;
      try { window.parent.postMessage({ type: 'dp:hoehe', hoehe: hoehe }, eltern); } catch (e) {}
    }
  }
  function bald() { if (!plan) plan = setTimeout(melden, 120); }
  function start() {
    melden();
    if (window.ResizeObserver) new ResizeObserver(bald).observe(document.body);
    window.addEventListener('load', bald);
    /* nach Drehen, „Mehr anzeigen“ und Reiterwechsel zweimal nachmessen, vor und nach der Animation */
    document.addEventListener('click', function () { setTimeout(bald, 60); setTimeout(bald, 750); }, true);
    document.addEventListener('transitionend', bald, true);
    setInterval(bald, 1500);   /* Rückfall, falls ein Umbau ohne Größenänderung des body die Höhe verschiebt */
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  /* landing-einbettung-dc-2 · Junker-Sitzung: Vorschaubild auf der Elternseite, beim ersten Klick die echte Karte.
     dp:bereit genau einmal, sobald die Felder des aktiven Reiters da sind und der Kern geladen ist,
     dp:fokus (nur von der erlaubten Elternseite) setzt den Fokus ins erste leere Pflichtfeld des aktiven Reiters. */
  function selbstAktiv() { var b = document.querySelector('#dealcheck .eg-umsch button[data-m="selbst"]'); return !!(b && b.getAttribute('aria-selected') === 'true'); }
  function felder() { return selbstAktiv() ? ['egKp', 'egWfl', 'egBj', 'egPlz'] : ['dcKp', 'dcNkm', 'dcPlz']; }
  function sichtbar(e) { return !!(e && e.offsetParent !== null && !e.disabled); }
  function fokus() {
    var ids = felder(), erstes = null, leer = null;
    for (var i = 0; i < ids.length; i++) {
      var e = document.getElementById(ids[i]); if (!sichtbar(e)) continue;
      if (!erstes) erstes = e;
      if (!leer && !String(e.value || '').trim()) leer = e;
    }
    var z = leer || erstes; if (!z) return;
    try { z.focus({ preventScroll: true }); } catch (x) { z.focus(); }
  }
  window.addEventListener('message', function (ev) {
    if (ev.origin !== eltern || !ev.data || ev.data.type !== 'dp:fokus') return;
    var n = 0; (function versuch() { var e = document.getElementById(felder()[0]); if (sichtbar(e)) fokus(); else if (n++ < 40) setTimeout(versuch, 150); })();
  });
  var bereitGemeldet = false, bn = 0;
  (function bereit() {
    if (bereitGemeldet) return;
    var e = document.getElementById(felder()[0]);
    if (document.readyState === 'complete' && sichtbar(e) && window.ScoreTier) {
      bereitGemeldet = true;
      try { window.parent.postMessage({ type: 'dp:bereit' }, eltern); } catch (x) {}
      return;
    }
    if (bn++ < 200) setTimeout(bereit, 150);
  })();
})();
