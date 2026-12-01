/*
 * v5630 · Schalter „E-Mails mit Neuigkeiten und Angeboten“ in Einstellungen › Account.
 *
 * Marcel 01.12.2026: Kunden willigen bei der Registrierung ein. Bestandskunden
 * (und alle, die es sich anders überlegen) schalten es hier ein oder aus. Kein
 * Popup, kein Banner. Jede Änderung protokolliert das Backend mit Wortlaut in
 * consent_log (POST /consent/newsletter → services/newsletterService.js).
 *
 * Host: #dp-newsletter-host, gesetzt von settings.js (nur API-Modus). Der Host
 * entsteht bei jedem Öffnen der Einstellungen neu, deshalb ein Beobachter.
 */
(function () {
  'use strict';
  if (window.DpNewsletterSchalter) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function datum(iso) {
    try { var d = new Date(iso); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }
    catch (e) { return ''; }
  }

  function zeichne(host, st, meldung) {
    var an = !!(st && st.an);
    var unbest = an && st && st.adresse_bestaetigt === false;
    host.innerHTML =
      '<hr class="dvd">' +
      '<h3 class="set-section-h">E-Mails mit Neuigkeiten und Angeboten</h3>' +
      '<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;max-width:640px">' +
        '<input type="checkbox" id="dp-nl-schalter" style="width:18px;height:18px;margin-top:3px;flex-shrink:0;accent-color:var(--wl-c9a84c, #C9A84C)"' + (an ? ' checked' : '') + '>' +
        '<span>' + esc((st && st.text) || 'Ja, ich möchte Neuigkeiten, Tipps und Angebote von DealPilot per E-Mail erhalten. Abmelden geht jederzeit mit einem Klick.') + '</span>' +
      '</label>' +
      '<p class="hint" id="dp-nl-stand" style="margin-top:6px">' +
        (an ? ('Eingeschaltet' + (st.seit ? ' seit ' + esc(datum(st.seit)) : '') + '.' +
               (unbest ? ' Die Mails kommen, sobald deine E-Mail-Adresse bestätigt ist.' : ''))
            : 'Ausgeschaltet. Mails zu deinem Konto bekommst du trotzdem.') +
        (meldung ? ' <span style="color:var(--green, #3FA56C)">' + esc(meldung) + '</span>' : '') +
      '</p>';
    var cb = host.querySelector('#dp-nl-schalter');
    if (cb) cb.addEventListener('change', function () { speichere(host, cb.checked); });
  }

  function speichere(host, an) {
    var cb = host.querySelector('#dp-nl-schalter');
    if (cb) cb.disabled = true;
    window.Auth.apiCall('/consent/newsletter', { method: 'POST', body: { an: an } })
      .then(function (st) { zeichne(host, st, an ? 'Gespeichert.' : 'Abgemeldet.'); })
      .catch(function () {
        if (cb) { cb.disabled = false; cb.checked = !an; }
        var p = host.querySelector('#dp-nl-stand');
        if (p) p.innerHTML = '<span style="color:#B8625C">Speichern hat nicht geklappt. Bitte noch einmal versuchen.</span>';
      });
  }

  function laden(host) {
    if (!host || host.getAttribute('data-nl') === '1') return;
    if (!(window.Auth && window.Auth.apiCall)) return;
    host.setAttribute('data-nl', '1');
    window.Auth.apiCall('/consent/newsletter')
      .then(function (st) { zeichne(host, st); })
      .catch(function () { host.innerHTML = ''; });
  }

  function suche() { laden(document.getElementById('dp-newsletter-host')); }

  var beob = new MutationObserver(function () { suche(); });
  function start() {
    beob.observe(document.body, { childList: true, subtree: true });
    suche();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.DpNewsletterSchalter = { laden: laden };
})();
