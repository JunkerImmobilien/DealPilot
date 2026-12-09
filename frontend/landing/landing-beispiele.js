/* ═══════════════════════════════════════════════════════════════════════
   landing-beispiele.js · landing-beispiele-1 (09.12.2026)
   ───────────────────────────────────────────────────────────────────────
   Marcel 09.12.2026:
   1. Im Abschnitt „DealPilot in Claude und ChatGPT.“ läuft das Erklärvideo
      „Akquise mit Claude“. Eingebunden über den Eintrag der Videothek
      (assets/videothek/videos.json, window.DpVideoQuelle aus dp2-live.js),
      NIE über einen festen Dateinamen: ein neuer Schnitt kommt mit dem
      Eintrag an. Platz: jedes Element mit data-vt-film="<id>".
   2./3. Beispielberichte (Marktbericht Stufe 3 und Investment Case) zum
      Ansehen, Block #beispielberichte in claude-chatgpt.html. Die Dateien
      liegen unter medien/beispiele/ (gitignored, per scp).

   NUR STAGING bis zu Marcels Abnahme: eine echte Adresse und neue Optik
   werden öffentlich, und rollout-prod.ps1 nimmt den ganzen Zweig mit.
   Auf jeder anderen Adresse bleibt alles mit data-lb-abnahme verborgen
   und die bisherige Ansicht steht. Nach der Abnahme: NUR_STAGING = false,
   Buster hoch, medien/beispiele/ per scp auf Prod.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var NUR_STAGING = false;   /* landing-beispiele-2 · Marcel hat am 09.12.2026 abgenommen */
  var frei = !NUR_STAGING || /(^|\.)staging\.|^localhost$|^127\./.test(location.hostname);
  if (!frei) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mmss(s) { s = Math.max(0, Math.round(Number(s) || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /* Beispielberichte: nur freischalten */
  Array.prototype.forEach.call(document.querySelectorAll('[data-lb-abnahme]:not([data-vt-film])'), function (el) { el.hidden = false; });

  /* Film aus der Videothek */
  var plaetze = document.querySelectorAll('[data-vt-film]');
  if (!plaetze.length) return;
  var Q = window.DpVideoQuelle;
  if (!Q || typeof Q.laden !== 'function') return;   /* ohne dp2-live.js bleibt die bisherige Ansicht */
  Q.laden().then(function (D) {
    Array.prototype.forEach.call(plaetze, function (platz) {
      var vid = platz.getAttribute('data-vt-film');
      var v = (D.videos || []).filter(function (x) { return x.id === vid && x.datei && !x.geplant; })[0];
      if (!v) return;   /* Eintrag fehlt oder ist geplant: bisherige Ansicht bleibt */
      var titel = String(v.titel || '');
      var kap = (Q.kapitel(v) || []).filter(function (c) { return c && c.t != null; });
      platz.innerHTML =
        '<div class="lbf">' +
          '<button type="button" class="lbf-start" aria-label="Video abspielen: ' + esc(titel) + '">' +
            '<img src="' + esc(Q.bild(v, D)) + '" alt="" loading="lazy" width="1280" height="720">' +
            '<span class="lbf-play" aria-hidden="true"></span>' +
            '<span class="lbf-zeit">' + mmss(Q.dauer(v)) + ' Min.</span>' +
          '</button>' +
          '<div class="lbf-u"><div><span class="lbf-kick">Erklärvideo' + (kap.length ? ' · ' + kap.length + ' Kapitel' : '') + '</span>' +
            '<b>' + esc(titel) + '</b>' + (v.unterzeile ? '<span class="lbf-unter">' + esc(v.unterzeile) + '</span>' : '') + '</div>' +
            '<a class="lbf-thek" href="videothek.html?v=' + encodeURIComponent(v.id) + '">Mit Kapiteln in der Videothek →</a></div>' +
        '</div>';
      platz.hidden = false;
      var ersetzt = platz.getAttribute('data-ersetzt');
      if (ersetzt) { var alt = document.querySelector(ersetzt); if (alt) alt.hidden = true; }
      var huelle = platz.getAttribute('data-huelle');
      if (huelle) { var h = platz.closest(huelle); if (h) h.classList.add('mit-film'); }
      var knopf = platz.querySelector('.lbf-start');
      knopf.addEventListener('click', function () {
        var video = document.createElement('video');
        video.className = 'lbf-video';
        video.controls = true; video.playsInline = true; video.preload = 'auto';
        video.setAttribute('poster', Q.bild(v, D));
        video.src = D.basis_medien + Q.datei(v);
        knopf.parentNode.replaceChild(video, knopf);
        var p = video.play(); if (p && p.catch) p.catch(function () {});
        video.focus();
      });
    });
  }).catch(function () { /* ohne Liste bleibt die bisherige Ansicht */ });
})();
