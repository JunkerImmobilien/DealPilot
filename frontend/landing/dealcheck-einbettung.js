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
   6. einbettung-dc-3 (03.12.2026): kompakte Reiter (html.dp-dc-kompakt,
      dealcheck-reiter.js), Musterwerte als echte Werte, Hinweis mit
      „Deal prüfen“ oben, dp:fokus markiert den Musterwert.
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
  /* einbettung-dc-3 · kompakte Reiter (dealcheck-reiter.js liest die Klasse, deshalb hier im Kopf vor allen Karten-Skripten) */
  document.documentElement.classList.add('dp-dc-kompakt');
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

  /* 6 · einbettung-dc-3 · Marcel 03.12.2026: „die Karte dann auch mit den Grundfeldern einfach grob vorbelegen. Dann kann
     man einfach auf Deal prüfen klicken. Und dass das irgendwie oben drinne steht.“
     Vorbelegung mit MUSTERWERTEN (Memory platzhalter-nur-muster: PLZ 12345, keine echte Anschrift), als echte Werte, damit
     „Deal prüfen“ sofort rechnet. Nur ohne Vorbelegung per Link (#dealcheck&…) und nur in leere Felder, Kaufpreis und
     Kaltmiete stehen schon als Startwerte der Karte (dp2-dealcheck.js 150.000 / 950). Gerechnet wird mit den Kernen der
     Karte, hier wird nur eingetragen. Oben steht ein Hinweis mit Knopf, der denselben Startknopf (#dkDreh) drückt. */
  var MUSTER_I = [['dcPlz', '12345'], ['dcArt', 'ETW'], ['dcBj', '1975'], ['dcWfl', '75']];
  var MUSTER_S = [['egPlz', '12345']];   /* Selbst nutzen: Kaufpreis, Wohnfläche und Baujahr hat die Karte schon */
  function eintragen(liste) {
    var alle = true;
    liste.forEach(function (x) {
      var e = document.getElementById(x[0]); if (!e) { alle = false; return; }
      if (e._dpMuster || String(e.value || '').trim()) { e._dpMuster = true; return; }
      if (e.tagName === 'SELECT' && !e.querySelector('option[value="' + x[1] + '"]')) { alle = false; return; }
      e.value = x[1]; e._dpMuster = true;
      e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    });
    return alle;
  }
  function hinweisOben(text) {
    /* dc-kompakt-1a · vor den Pflichtteil: die Reiter (.rt-box) liegen jetzt im zugeklappten Bereich „Erweiterte Angaben“,
       der Hinweis davor war damit unsichtbar (gemessen 04.12.2026) */
    var vorn = document.getElementById('dkVorn'), box = vorn && (vorn.querySelector('.rt-pflicht') || vorn.querySelector('.rt-box')), los = document.getElementById('dkDreh');
    if (!box || !los) return false;
    if (document.getElementById('dpEbOben')) return true;
    var d = document.createElement('div'); d.className = 'eb-oben'; d.id = 'dpEbOben';
    d.innerHTML = '<p>' + text + '</p>'
      + '<button type="button" class="eb-los">Deal prüfen <span aria-hidden="true">→</span></button>';
    d.querySelector('button').addEventListener('click', function () { los.click(); });
    box.parentNode.insertBefore(d, box);
    return true;
  }
  if (!p) {
    var mn = 0;
    (function muster() {
      var a = eintragen(MUSTER_I), b = eintragen(MUSTER_S), c = hinweisOben('<b>Beispiel ist eingetragen.</b> Direkt prüfen oder eigene Zahlen eintragen.');
      if ((a && b && c) || mn++ > 80) return;
      setTimeout(muster, 150);
    })();
  } else {
    var hn = 0; (function oben() { if (!hinweisOben('<b>Deine Werte sind eingetragen.</b> Direkt prüfen oder Zahlen ändern.') && hn++ < 80) setTimeout(oben, 150); })();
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
    /* einbettung-dc-3 · Reiterwechsel per Pfeiltaste (ohne Klick) und „Mehr anzeigen“ melden ebenfalls neu */
    document.addEventListener('keydown', function () { setTimeout(bald, 60); }, true);
    document.addEventListener('toggle', bald, true);
    /* dc-kompakt-1 · „Erweiterte Angaben“ auf- und zuklappen (dealcheck-reiter.js): vor und nach der Animation neu melden */
    document.addEventListener('dp:erweitert', function () { setTimeout(bald, 60); setTimeout(bald, 450); });
    setInterval(bald, 1500);   /* Rückfall, falls ein Umbau ohne Größenänderung des body die Höhe verschiebt */
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  /* dcbild2 · Marcel 06.12.2026: „Die Häuser werden in der Karte vom Rechner als Hintergrund angezeigt. Das soll aber im
     Hintergrund von dem Bereich dargestellt werden, wo ‚Deal-Check · 20 Sekunden‘ steht.“ Die Einbettung lädt deshalb keine
     Bildebene mehr (dealcheck-bilder.* hier nicht eingebunden, Karte deckend wie vor dc-bilder-1). Die Elternseite zeigt
     die Bilder in ihrem Abschnitt und braucht dafür nur den Modus: dp:modus 'selbst' | 'vermieten', beim Laden und bei
     jedem Reiterwechsel, nur an die geprüfte Elternseite (wie dp:hoehe). Feld typ wie verabredet, type wie die übrigen. */
  var modusZuletzt = null;
  function modusMelden(immer) {
    var s = document.getElementById('dealcheck'); if (!s) return;
    var m = s.classList.contains('eg-an') ? 'selbst' : 'vermieten';
    if (m === modusZuletzt && !immer) return;
    modusZuletzt = m;
    try { window.parent.postMessage({ type: 'dp:modus', typ: 'dp:modus', modus: m }, eltern); } catch (e) {}
  }
  (function modusStart() {
    var s = document.getElementById('dealcheck');
    if (!s) { document.addEventListener('DOMContentLoaded', modusStart); return; }
    modusMelden(true);
    new MutationObserver(function () { modusMelden(false); }).observe(s, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('load', function () { modusMelden(true); });
  })();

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
    /* einbettung-dc-3 · steht ein Musterwert drin, ist er markiert: Tippen ersetzt ihn, Enter prüft sofort */
    try { if (z.value && z.select) z.select(); } catch (x) {}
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
      modusMelden(true);   /* dcbild2 · nach dem Reiter aus dem Fragment noch einmal sicher melden */
      return;
    }
    if (bn++ < 200) setTimeout(bereit, 150);
  })();
})();
