'use strict';
/* ============================================================================
   hinterland-1 (v6670) · WERTANSATZ HINTERLAND: KNOPF „berechnen“ UND ART DER ZUSATZFLAECHE
   ----------------------------------------------------------------------------
   Marcel 08.12.2026: „Recherchier bitte, was man als Hinterland so angibt und ob wir dort eine Näherung oder
   Formel ansetzen können, mit einem kleinen Knopf der Berechnung.“

   Regeln:
   - Der Knopf rechnet einen VORSCHLAG (mb-Backend lib/hinterland.js, EINE Stelle): amtlicher Ansatz des
     Gutachterausschusses, sonst Mitte seiner Spanne, sonst DealPilot-Näherung (Stufe N, Median der amtlichen
     Prozentsätze), bei einer selbständig nutzbaren Teilfläche der Bodenrichtwert. Ohne Bodenrichtwert kein Wert.
   - NIE still eintragen: der Vorschlag steht unter dem Feld, übernommen wird er nur per Klick auf „übernehmen“.
   - Herkunft im versteckten Feld `hinterland_herkunft` („naeherung|N|25|17|22.5|2026-12-08“). Wer den Betrag
     danach selbst ändert, hat eine eigene Angabe (Feld wird geleert; das Backend prüft den Betrag zusätzlich).
   - Art der Zusatzfläche `hinterland_art` statt des Hakens „rentierlich“. Altbestand: rentierlich „ja“ und keine
     Art → „verpachtet“ (rechnet wie vorher), sonst Garten/Hinterland (rechnet wie vorher). `hinterland_rentierlich`
     bleibt als verstecktes Feld und folgt der Art (ja nur bei „verpachtet“).
   ============================================================================ */
(function () {
  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function apiBase() { var m = document.querySelector('meta[name="ji-api-base"]'); return m ? m.content : ''; }
  function token() { try { return localStorage.getItem('ji_token') || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zahl(s) { if (typeof s === 'number') return isFinite(s) ? s : 0; var t =String(s == null ? '' : s).trim(); if (!t) return 0; var n = (typeof window.parseDe === 'function') ? window.parseDe(t) : parseFloat(t.replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function eur(n) { return Number(n).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function setzen(id, w) { var e = $(id); if (e) { e.value = w; try { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} } }

  function art() { return val('hinterland_art') || (/^ja$/i.test(val('hinterland_rentierlich')) ? 'verpachtet' : 'garten'); }
  function brw() { var m = zahl(val('brw_manuell')); return m > 0 ? m : zahl(val('brw')); }

  /* Altbestand und Gleichlauf des versteckten Hakens */
  function abgleichen() {
    var a = $('hinterland_art'), r = $('hinterland_rentierlich');
    if (!a || !r) return;
    if (!a.value && /^ja$/i.test(r.value)) a.value = 'verpachtet';
    var soll = a.value === 'verpachtet' ? 'ja' : '';
    if (r.value !== soll) r.value = soll;
  }

  var letzter = null;
  function zeigen(d) {
    var box = $('hinterland-hinweis'); if (!box) return;
    if (!d) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = '';
    if (typeof d === 'string') { box.innerHTML = esc(d); return; }
    if (!d.verfuegbar) { box.innerHTML = esc(d.hinweis || 'Kein Vorschlag möglich.'); return; }
    var q = d.quelle || {};
    var tip = (d.rechnung || '') + (d.n_quellen ? ' · ' + d.n_quellen + ' amtliche Quellen' : '')
      + (q.ausschuss ? ' · ' + q.ausschuss : '') + (q.fundstelle ? ', ' + q.fundstelle : '') + (q.jahrgang ? ' (' + q.jahrgang + ')' : '');
    var html = '<b>Vorschlag ' + eur(d.eur_qm) + ' €/m²</b> <span title="' + esc(tip) + '" style="cursor:help;border-bottom:1px dotted currentColor">('
      + esc(d.kennzeichnung) + ')</span> <button type="button" class="btn-clean" id="hinterland-uebernehmen" style="margin-left:6px;padding:0 6px;font-size:10.5px;line-height:15px;height:17px;border:1px solid var(--wl-c9a84c, #C9A84C);border-radius:4px;background:transparent;color:inherit;cursor:pointer">übernehmen</button>'
      + '<div style="margin-top:3px;font-size:11.5px;opacity:.85">' + esc(d.rechnung || '') + '</div>';
    if (d.spanne_eur_qm && d.spanne_eur_qm.length === 2) html += '<div style="font-size:11.5px;opacity:.85">Spanne ' + eur(d.spanne_eur_qm[0]) + ' bis ' + eur(d.spanne_eur_qm[1]) + ' €/m²'
      + (d.stufe === 'N' ? ' (mittlere Hälfte der amtlichen Ansätze)' : '') + '</div>';
    if (q.ausschuss || q.url) html += '<div style="font-size:11px;opacity:.75">Quelle: ' + esc(q.ausschuss || '') + (q.fundstelle ? ', ' + esc(q.fundstelle) : '')
      + (q.jahrgang ? ' (' + esc(q.jahrgang) + ')' : '') + (q.url ? ' · <a href="' + esc(q.url) + '" target="_blank" rel="noopener">Dokument</a>' : '') + '</div>';
    if (d.hinweis) html += '<div style="font-size:11px;opacity:.75;margin-top:2px">' + esc(d.hinweis) + '</div>';
    box.innerHTML = html;
    var b = $('hinterland-uebernehmen');
    if (b) b.addEventListener('click', function () { uebernehmen(d); });
  }

  function uebernehmen(d) {
    if (!d || !d.verfuegbar) return;
    var t = String(d.eur_qm).replace('.', ',');
    setzen('hinterland_eur_qm', t);
    setzen('hinterland_herkunft', d.herkunft || '');
    letzter = { eur: Number(d.eur_qm), herkunft: d.herkunft || '' };
    zeigen('Übernommen: ' + eur(d.eur_qm) + ' €/m² (' + d.kennzeichnung + '). Eine eigene Angabe ist genauer.');
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
  }

  var laeuft = false;
  async function berechnen() {
    if (laeuft) return { ok: false, grund: 'laeuft' };
    var b = brw();   /* ohne Bodenrichtwert kann nur ein Pauschalbetrag des Ausschusses kommen - gefragt wird trotzdem */
    var tk = token(); if (!tk) { zeigen('Für den Vorschlag bitte anmelden.'); return { ok: false, grund: 'kein_token' }; }
    laeuft = true;
    var knopf = $('hinterland-btn'); if (knopf) knopf.disabled = true;
    try {
      var u = apiBase() + '/marktbericht/hinterland/vorschlag?art=' + encodeURIComponent(art())
        + (b > 0 ? '&brw=' + encodeURIComponent(String(b)) : '')
        + (val('plz') ? '&plz=' + encodeURIComponent(val('plz')) : '') + (val('ort') ? '&ort=' + encodeURIComponent(val('ort')) : '');
      var r = await fetch(u, { headers: { Authorization: 'Bearer ' + tk } });
      var d = await r.json().catch(function () { return null; });
      if (!r.ok || !d) { zeigen('Der Vorschlag ist gerade nicht verfügbar.'); return { ok: false, grund: 'dienst' }; }
      zeigen(d);
      return { ok: !!d.verfuegbar, antwort: d };
    } catch (e) {
      zeigen('Der Vorschlag ist gerade nicht verfügbar.');
      return { ok: false, grund: 'fehler' };
    } finally { laeuft = false; if (knopf) knopf.disabled = false; }
  }

  function binden() {
    var e = $('hinterland_eur_qm');
    if (e && !e._hlGebunden) {
      e._hlGebunden = true;
      /* eigene Eingabe = eigene Angabe */
      e.addEventListener('input', function (ev) {
        if (!ev.isTrusted) return;
        if (val('hinterland_herkunft')) { var h = $('hinterland_herkunft'); if (h) h.value = ''; }
      });
    }
    var a = $('hinterland_art');
    if (a && !a._hlGebunden) { a._hlGebunden = true; a.addEventListener('change', function () { abgleichen(); zeigen(null); }); }
  }

  /* Nach dem Laden eines Objekts (loadData setzt nur Werte) Altbestand abgleichen */
  setInterval(function () { abgleichen(); }, 1500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { binden(); abgleichen(); }); else { binden(); abgleichen(); }
  /* hinterland-1 · BMF-Arbeitshilfe Kaufpreisaufteilung (Anleitung „KPA 2 - 2026“, Stand März 2026, S. 2):
     Ziffer 11 „in der Regel … die gesamte Größe des Grundstücks“, Ausnahme Ziffern 13/14 = zweite Teilfläche mit
     eigenem Wert; übergroße Teilflächen „regelmäßig mit 25 Prozent des Bodenrichtwerts“, eine bebaubare Teilfläche
     „mit dem vollen Bodenwert“ (Beispiel a). Bis v6670 ging das Hinterland gar nicht an die Arbeitshilfe.
     Regel (gespiegelt in backend/src/services/bmfPipelineService.js hinterlandFlaeche2):
     Fläche 2 = Hinterland; Wert 2 = eigener Wertansatz, sonst Teilfläche → Bodenrichtwert, sonst 25 % des BRW. */
  function bmfFlaeche2(brwWert) {
    var qm = zahl(val('hinterland_qm'));
    if (!(qm > 0)) return null;
    var b = zahl(brwWert) || brw(), eigen = zahl(val('hinterland_eur_qm'));
    var w = eigen > 0 ? eigen : (art() === 'teilflaeche' ? b : Math.round(b * 25) / 100);
    return w > 0 ? { qm: qm, eur_qm: w, quelle: eigen > 0 ? 'wertansatz' : (art() === 'teilflaeche' ? 'brw' : 'bmf_25') } : null;
  }

  window.DpHinterland = { berechnen: berechnen, uebernehmen: uebernehmen, zeigen: zeigen, abgleichen: abgleichen, art: art, bmfFlaeche2: bmfFlaeche2 };
})();
