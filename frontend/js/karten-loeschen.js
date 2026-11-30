/* v5200k1 · Löschen an der Objektkarte ohne Browser-Rückfrage
 *
 * Marcel 30.11.2026: „Jedes Löschen löst im Browser oben eine Aktion ‚wirklich löschen‘ aus.
 * Geht das vielleicht anders und einfacher trotz dieser Bestätigung?“ und „am besten nah am Cursor“.
 *
 * Ablauf an der Karte (alles an der Stelle des Papierkorbs, nichts oben am Fensterrand):
 *   1. Klick auf den Papierkorb  -> die Knopfleiste wird zu „Löschen? [×] [✓]“.
 *      Der Haken sitzt genau dort, wo der Papierkorb war, also unter dem Mauszeiger.
 *      Ohne zweiten Klick nach 4 s zurück, Esc und × brechen ab.
 *   2. Klick auf den Haken      -> die Karte wird blass, an derselben Stelle steht „Rückgängig“.
 *   3. Nach 5 s ohne Rückgängig -> delSaved(k, { bestaetigt: true }), der bisherige Löschweg.
 *
 * Gelöscht wird also erst nach Ablauf der 5 s. Wird die Seite vorher verlassen, bleibt das
 * Objekt erhalten (sichere Richtung). Der Server löscht endgültig (DELETE FROM objects), ein
 * Rückgängig NACH dem DELETE gäbe es nur mit einem neuen Speicherweg. Deshalb das Fenster davor.
 *
 * Andere Aufrufer von delSaved (messe-drehbuch.js) bleiben unverändert beim confirm().
 */
(function () {
  'use strict';
  if (window.DpKartenLoeschen) return;

  var FRAGE_MS = 4000;
  var WARTE_MS = 5000;
  var frage = null;            /* { key, leiste, alt, timer } */
  var warte = {};              /* key -> { timer } */

  var ICON_HAKEN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function _esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function _leiste(key) {
    var css = (window.CSS && CSS.escape) ? CSS.escape(key) : String(key).replace(/"/g, '\\"');
    var l = document.querySelectorAll('.sbc-actions[data-key="' + css + '"]');
    for (var i = 0; i < l.length; i++) { if (l[i].getBoundingClientRect().width > 0) return l[i]; }
    return l[0] || null;
  }

  function abbrechen() {
    if (!frage) return;
    var f = frage; frage = null;
    clearTimeout(f.timer);
    var l = _leiste(f.key) || f.leiste;
    if (l && l.isConnected) {
      l.innerHTML = f.alt;
      l.classList.remove('sbc-fragt');
      var k = l.closest('.sb-card'); if (k) k.classList.remove('sbc-fragt');
      var del = l.querySelector('.sbc-del'); if (del && f.fokus) { try { del.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  /* v5380p2 · Vorschau-Funktion karten_loeschen: ohne Freigabe der bisherige Weg (delSaved mit confirm) */
  try { if (window.DpVorschau) window.DpVorschau.frei('karten_loeschen'); } catch (e) {}
  function fragen(btn, key) {
    if (!(window.DpVorschau && window.DpVorschau.istFrei && window.DpVorschau.istFrei('karten_loeschen') === true)) {
      if (typeof window.delSaved === 'function') window.delSaved(key);
      return;
    }
    if (warte[key]) return;
    if (frage) abbrechen();
    var l = btn.closest('.sbc-actions'); if (!l) return;
    var karte = l.closest('.sb-card');
    /* nur bei Tastatur (Enter/Leertaste, detail 0) den Fokus weiterreichen, sonst zeigt die Maus einen Fokusring */
    var ev = window.event, fokus = !!(ev && ev.type === 'click' && ev.detail === 0);
    frage = { key: key, leiste: l, alt: l.innerHTML, fokus: fokus, timer: setTimeout(abbrechen, FRAGE_MS) };
    l.classList.add('sbc-fragt'); if (karte) karte.classList.add('sbc-fragt');
    l.innerHTML =
      '<span class="sbc-frage-text">Löschen?</span>' +
      '<button type="button" class="sbc-btn sbc-akt sbc-nein" data-kl="nein" title="Abbrechen" aria-label="Abbrechen">' + ICON_X + '</button>' +
      '<button type="button" class="sbc-btn sbc-akt sbc-ja" data-kl="ja" title="Ja, löschen" aria-label="Ja, löschen">' + ICON_HAKEN + '</button>';
    var ja = l.querySelector('.sbc-ja'); if (ja && fokus) { try { ja.focus({ preventScroll: true }); } catch (e) {} }
  }

  function _warteZeigen(key) {
    var l = _leiste(key); if (!l || l.classList.contains('sbc-geht')) return;
    var karte = l.closest('.sb-card'); if (karte) karte.classList.add('sbc-geht');
    l.classList.remove('sbc-fragt'); if (karte) karte.classList.remove('sbc-fragt');
    l.classList.add('sbc-geht');
    l.innerHTML = '<span class="sbc-frage-text">Gelöscht</span>' +
      '<button type="button" class="sbc-btn sbc-akt sbc-zurueck" data-kl="zurueck" data-key="' + _esc(key) + '" title="Rückgängig" aria-label="Rückgängig">Rückgängig</button>';
  }

  function bestaetigen() {
    if (!frage) return;
    var key = frage.key, tastatur = !!frage.fokus; clearTimeout(frage.timer); frage = null;
    warte[key] = {
      timer: setTimeout(function () {
        delete warte[key];
        try { if (typeof window.delSaved === 'function') window.delSaved(key, { bestaetigt: true }); } catch (e) {}
      }, WARTE_MS)
    };
    _warteZeigen(key);
    var z = (_leiste(key) || {}).querySelector && _leiste(key).querySelector('.sbc-zurueck');
    if (z && tastatur) { try { z.focus({ preventScroll: true }); } catch (e) {} }
  }

  function zurueck(key) {
    var w = warte[key]; if (!w) return;
    clearTimeout(w.timer); delete warte[key];
    if (typeof window.renderSaved === 'function') { try { window.renderSaved(); return; } catch (e) {} }
  }

  /* Klicks in der Leiste: im Capture, damit der Klick nie die Karte öffnet */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-kl]') : null;
    if (t) {
      e.stopPropagation(); e.preventDefault();
      var art = t.getAttribute('data-kl');
      if (art === 'ja') bestaetigen();
      else if (art === 'nein') abbrechen();
      else if (art === 'zurueck') zurueck(t.getAttribute('data-key'));
      return;
    }
    /* Klick auf die blasse Karte selbst: nicht öffnen, solange sie wartet */
    var k = e.target && e.target.closest ? e.target.closest('.sb-card.sbc-geht') : null;
    if (k) { e.stopPropagation(); e.preventDefault(); return; }
    if (frage && !(e.target.closest && e.target.closest('.sbc-actions.sbc-fragt'))) abbrechen();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && frage) { e.stopPropagation(); frage.fokus = true; abbrechen(); }
  }, true);

  /* Die Liste wird oft neu gezeichnet (renderSaved). Wartende Karten danach wieder blass zeigen,
     eine offene Frage fällt mit dem Neuzeichnen weg. */
  var geplant = false;
  new MutationObserver(function () {
    if (geplant) return;
    if (!frage && !Object.keys(warte).length) return;
    geplant = true;
    requestAnimationFrame(function () {
      geplant = false;
      if (frage && !(frage.leiste && frage.leiste.isConnected)) { clearTimeout(frage.timer); frage = null; }
      Object.keys(warte).forEach(_warteZeigen);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.DpKartenLoeschen = {
    frage: fragen,
    wartet: function (k) { return !!warte[k]; },
    _zustand: function () { return { frage: frage && frage.key, warte: Object.keys(warte) }; }
  };
})();
