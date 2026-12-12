/* utm-herkunft.js · v7630 (Marcel 12.12.2026, „ja“): welche Kampagne zu einer fertigen Anmeldung fuehrt.
   Die Landing haengt die utm-Werte einer Anzeige an den Registrieren-Link (frontend/landing/utm-weitergeben.js).
   Diese Datei liest sie beim Laden der App aus der Adresse, BEVOR auth.js bei ?register=1 die Parameter per
   history.replaceState entfernt, und haelt sie nur im Speicher dieser offenen Seite (kein Cookie, kein Storage).
   register-easter-egg.js und auth.js schicken DpUtmHerkunft.werte() als { utm } mit der Registrierung.
   Nur die fuenf Schluessel, Wert getrimmt, auf 80 Zeichen gekuerzt, nur Buchstaben, Ziffern, Leerzeichen und
   . _ - + ~ : (dieselbe Regel wie backend/src/services/utmHerkunft.js, das ein zweites Mal saeubert).
   Pruefer: tools/utm-anmeldung-pruefen.mjs. */
(function (w) {
  'use strict';
  var SCHLUESSEL = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var MAX = 80;
  var ZEICHEN = /^[\p{L}\p{N} ._+~:-]+$/u;
  function sauber(v) {
    if (v == null) return null;
    var s = String(v).trim();
    if (!s) return null;
    if (s.length > MAX) s = s.slice(0, MAX).trim();
    return ZEICHEN.test(s) ? s : null;
  }
  function ausSuche(search) {
    var q; try { q = new URLSearchParams(search || ''); } catch (e) { return null; }
    var out = {}, n = 0;
    SCHLUESSEL.forEach(function (k) { var v = sauber(q.get(k)); if (v) { out[k] = v; n++; } });
    return n ? out : null;
  }
  var gelesen = null;
  try { gelesen = ausSuche(w.location && w.location.search); } catch (e) { gelesen = null; }
  w.DpUtmHerkunft = {
    sauber: sauber, ausSuche: ausSuche,
    /* Kopie der beim Laden gelesenen Werte oder undefined (dann schickt die Registrierung nichts mit) */
    werte: function () { return gelesen ? JSON.parse(JSON.stringify(gelesen)) : undefined; }
  };
})(window);
