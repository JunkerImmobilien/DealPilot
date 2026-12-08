'use strict';
/* ============================================================================
   flurstueck-1 · GEMARKUNG, FLUR, FLURSTUECK AUS DEM AMTLICHEN LIEGENSCHAFTSKATASTER
   ----------------------------------------------------------------------------
   Marcel 08.12.2026: „können wir uns Flurstück, Flur und Gemarkung nicht auch
   automatisch ziehen?"

   Regeln:
   - VORSCHLAG: belegt nur LEERE Felder vor. Eine eigene Angabe schlaegt ihn,
     es wird nie still ueberschrieben.
   - Herkunft im versteckten Feld `flurstueck_herkunft` („kataster|NW|2026-12-08"
     bzw. „eigene Angabe", sobald jemand eines der drei Felder aendert), die
     Flurstuecke des Abrufs (ohne Geometrie) in `flurstuecke_kataster` (JSON).
   - Mehrere Flurstuecke derselben Anschrift kommen als Liste; uebernommen wird
     ein weiteres nur auf Klick. Ob eines davon Hinterland ist, entscheidet
     der Nutzer (Feld „Zusätzliche Fläche / Hinterland"), nie dieses Modul.
   - Kundentext nennt die Quelle „amtliches Liegenschaftskataster", der
     Lizenzvermerk steht klein darunter (dl-de/by, CC BY verlangen ihn).
   - Abruf: Geokodierung + /marktbericht/flurstueck (mb-Backend, Zeitlimit und
     Zwischenspeicher dort). Ohne offenen Dienst im Land: Hinweis mit Weg.
   ============================================================================ */
(function () {
  var IDS = ['gemarkung', 'flur', 'flurstueck'];
  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function apiBase() { var m = document.querySelector('meta[name="ji-api-base"]'); return m ? m.content : ''; }
  function token() { try { return localStorage.getItem('ji_token') || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zahl(s) { var n = parseFloat(String(s || '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function qm(n) { return n == null ? '–' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: n < 10 ? 1 : 0 }) + ' m²'; }

  /* Land: zuerst aus der Geokodierung (Bundesland des Punkts), sonst aus der PLZ. Gemessen headless 08.12.2026:
     32278 Kirchlengern ist eine Misch-PLZ („NRW-NI"), ohne Land blieb der Abruf leer. Bei Mischcode gehen beide
     Kandidaten mit, das Backend fragt der Reihe nach und nimmt nur einen echten Treffer. */
  var LAENDER = { 'nordrhein-westfalen': 'NW', 'niedersachsen': 'NI', 'brandenburg': 'BB', 'berlin': 'BE', 'hamburg': 'HH',
    'sachsen': 'SN', 'thüringen': 'TH', 'thueringen': 'TH', 'hessen': 'HE', 'mecklenburg-vorpommern': 'MV', 'rheinland-pfalz': 'RP',
    'baden-württemberg': 'BW', 'baden-wuerttemberg': 'BW', 'bayern': 'BY', 'saarland': 'SL', 'bremen': 'HB',
    'schleswig-holstein': 'SH', 'sachsen-anhalt': 'ST' };
  function landCode(gd) {
    var st = gd && gd.components && String(gd.components.state || '').trim().toLowerCase();
    if (st && LAENDER[st]) return LAENDER[st];
    var f = window.DealPilotBrw && DealPilotBrw._debug && DealPilotBrw._debug.plzToBundesland;
    var l = f ? f(val('plz')) : null;
    if (!l) return '';
    return String(l).split('-').map(function (x) { return x === 'NRW' ? 'NW' : x; }).join(',');
  }

  function liste() { try { var j = JSON.parse(val('flurstuecke_kataster') || 'null'); return j && Array.isArray(j.flurstuecke) ? j : null; } catch (e) { return null; } }

  /* ── Anzeige unter den drei Feldern ─────────────────────────────────── */
  function zeigen(meldung) {
    var box = $('flurstueck-hinweis');
    if (!box) return;
    var j = liste(), h = val('flurstueck_herkunft'), html = '';
    if (meldung) html += '<div>' + esc(meldung) + '</div>';
    if (j) {
      var eigene = /^eigene/.test(h);
      html += '<div>' + (eigene ? 'Eigene Angabe. Vorschlag aus dem amtlichen Liegenschaftskataster:' : 'Vorgeschlagen aus dem amtlichen Liegenschaftskataster') +
        (j.abruf ? ' (Abruf ' + esc(j.abruf.split('-').reverse().join('.')) + ')' : '') + '.</div>';
      var summe = 0;
      html += '<ul style="margin:4px 0 4px 18px;padding:0">' + j.flurstuecke.map(function (f, i) {
        summe += Number(f.flaeche_qm) || 0;
        return '<li>' + esc(f.gemarkung || '') + (f.flur ? ', Flur ' + esc(f.flur) : '') + ', Flurstück <b>' + esc(f.nummer) + '</b>, ' + qm(f.flaeche_qm) +
          (f.nutzung ? ' · ' + esc(f.nutzung) : '') + (f.lage ? ' · ' + esc(f.lage) : '') +
          (f.rolle === 'gleiche_lage' ? ' <button type="button" class="btn-brw" data-flst-add="' + i + '" style="padding:0 6px;font-size:11px">zum Flurstück hinzufügen</button>' : '') + '</li>';
      }).join('') + '</ul>';
      /* Plausibilitaet: Flurstuecksflaeche gegen Grundstuecks- und Hinterlandflaeche (nur Hinweis, keine Wertung) */
      var gs = zahl(val('gsfl')), hl = zahl(val('hinterland_qm'));
      if (summe > 0 && gs > 0) {
        if (hl > 0 && Math.abs(gs - summe) <= Math.max(5, summe * 0.02)) {
          html += '<div>Die Grundstücksfläche entspricht bereits der Fläche aller Flurstücke. Ist das Hinterland darin enthalten, zählt es doppelt: oben gehört nur das Bauland hinein, die zusätzliche Fläche nur ins Feld „Hinterland“.</div>';
        } else if (Math.abs(gs + hl - summe) > Math.max(5, summe * 0.02)) {
          html += '<div>Die Flurstücke umfassen zusammen ' + qm(summe) + ', eingetragen sind ' + qm(gs + hl) +
            (hl > 0 ? ' (Grundstück und Hinterland)' : '') + '. Gehören weitere Flurstücke dazu oder ist ein Teil Hinterland, bitte mit dem Grundbuch abgleichen.</div>';
        }
      }
      if (j.hinweis) html += '<div>' + esc(j.hinweis) + '</div>';
      if (j.vermerk) html += '<div style="opacity:.7;font-size:11px">Quelle: ' + esc(j.vermerk) + '</div>';
    }
    box.innerHTML = html;
    box.style.display = html ? '' : 'none';
    Array.prototype.forEach.call(box.querySelectorAll('[data-flst-add]'), function (b) {
      b.addEventListener('click', function () { hinzufuegen(Number(b.getAttribute('data-flst-add'))); });
    });
  }

  function setzen(id, w) { var e = $(id); if (e) { e.value = w; try { e.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} } }

  function hinzufuegen(i) {
    var j = liste(); if (!j || !j.flurstuecke[i]) return;
    var f = j.flurstuecke[i], t = j.flurstuecke[0];
    var teil = f.nummer;
    if (t && (f.gemarkung !== t.gemarkung || f.flur !== t.flur)) teil = (f.gemarkung || '') + (f.flur ? ' Flur ' + f.flur : '') + ' ' + f.nummer;
    var alt = val('flurstueck');
    if ((', ' + alt + ',').indexOf(', ' + teil + ',') >= 0) return;
    setzen('flurstueck', alt ? alt + ', ' + teil : teil);
    zeigen();
  }

  /* ── Abruf ───────────────────────────────────────────────────────────── */
  var laeuft = false;
  async function holen(opts) {
    opts = opts || {};
    if (laeuft) return { ok: false, grund: 'laeuft' };
    var plz = val('plz'), ort = val('ort'), str = val('str'), hnr = val('hnr');
    if (!/^\d{5}$/.test(plz) || !str) { if (!opts.still) zeigen('Für den Abruf aus dem Liegenschaftskataster fehlen Straße und Postleitzahl.'); return { ok: false, grund: 'adresse' }; }
    var tk = token(); if (!tk) return { ok: false, grund: 'kein_token' };
    laeuft = true;
    var knopf = $('flurstueck-btn'); if (knopf) knopf.disabled = true;
    try {
      var adr = [hnr && str.indexOf(hnr) < 0 ? str + ' ' + hnr : str, (plz + ' ' + ort).trim()].join(', ');
      var g = await fetch(apiBase() + '/marktbericht/geocode?address=' + encodeURIComponent(adr), { headers: { Authorization: 'Bearer ' + tk } });
      var gd = await g.json().catch(function () { return null; });
      if (!g.ok || !gd || gd.lat == null) { if (!opts.still) zeigen('Die Anschrift ließ sich nicht verorten. ' + 'Flur und Flurstück stehen im Grundbuchauszug.'); return { ok: false, grund: 'geocode' }; }
      var gp = gd.components && gd.components.postcode ? String(gd.components.postcode).trim() : '';
      if (gp && gp !== plz) { if (!opts.still) zeigen('Die Anschrift wurde nicht eindeutig gefunden (PLZ ' + gp + ' statt ' + plz + ').'); return { ok: false, grund: 'geocode' }; }
      var land = landCode(gd);
      var u = apiBase() + '/marktbericht/flurstueck?lat=' + gd.lat + '&lon=' + gd.lon + (land ? '&land=' + encodeURIComponent(land) : '') +
        '&strasse=' + encodeURIComponent(str) + (hnr ? '&hnr=' + encodeURIComponent(hnr) : '');
      var r = await fetch(u, { headers: { Authorization: 'Bearer ' + tk } });
      var d = await r.json().catch(function () { return null; });
      if (!r.ok || !d) { if (!opts.still) zeigen('Das Liegenschaftskataster ist gerade nicht erreichbar.'); return { ok: false, grund: 'dienst' }; }
      if (!d.verfuegbar) { if (!opts.still || d.grund === 'kein_offener_dienst') zeigen(d.hinweis || 'Kein Flurstück gefunden.'); return { ok: false, grund: d.grund, antwort: d }; }
      var t = d.flurstuecke[0];
      var leer = IDS.every(function (id) { return !val(id); });
      var gesetzt = [];
      /* Nur leere Felder - nie still ueberschreiben */
      if (!val('gemarkung') && t.gemarkung) { setzen('gemarkung', t.gemarkung); gesetzt.push('gemarkung'); }
      if (!val('flur') && t.flur) { setzen('flur', t.flur); gesetzt.push('flur'); }
      if (!val('flurstueck') && t.nummer) { setzen('flurstueck', t.nummer); gesetzt.push('flurstueck'); }
      setzen('flurstuecke_kataster', JSON.stringify({ land: d.land, abruf: d.quelle && d.quelle.abruf, vermerk: d.quelle && d.quelle.vermerk,
        hinweis: d.hinweis || null, flurstuecke: d.flurstuecke }));
      if (gesetzt.length && leer) setzen('flurstueck_herkunft', 'kataster|' + d.land + '|' + ((d.quelle && d.quelle.abruf) || ''));
      else if (!gesetzt.length) setzen('flurstueck_herkunft', val('flurstueck_herkunft') || 'eigene Angabe');
      zeigen(gesetzt.length ? null : (leer ? null : 'Deine Angaben bleiben stehen.'));
      return { ok: true, gesetzt: gesetzt, antwort: d };
    } catch (e) {
      if (!opts.still) zeigen('Das Liegenschaftskataster ist gerade nicht erreichbar.');
      return { ok: false, grund: 'fehler' };
    } finally { laeuft = false; if (knopf) knopf.disabled = false; }
  }

  /* Eigene Eingabe in einem der drei Felder = eigene Angabe */
  function binden() {
    IDS.forEach(function (id) {
      var e = $(id); if (!e || e._flstGebunden) return; e._flstGebunden = true;
      e.addEventListener('input', function () { if (val('flurstuecke_kataster')) { setzen('flurstueck_herkunft', 'eigene Angabe'); zeigen(); } });
    });
    ['str', 'hnr', 'plz'].forEach(function (id) {
      var e = $(id); if (!e || e._flstAuto) return; e._flstAuto = true;
      e.addEventListener('change', function () {
        /* automatisch nur, wenn alle drei Felder leer sind und kein Vorschlag aus diesem Abruf da ist */
        if (IDS.every(function (i) { return !val(i); }) && val('hnr')) holen({ still: true });
      });
    });
  }

  /* Nach dem Laden eines Objekts die Liste neu zeigen (loadData setzt nur Werte) */
  var letzte = null;
  setInterval(function () {
    var k = val('flurstuecke_kataster') + '|' + val('flurstueck_herkunft');
    if (k !== letzte) { letzte = k; zeigen(); }
  }, 1500);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', binden); else binden();
  window.DpFlurstueck = { holen: holen, zeigen: zeigen, hinzufuegen: hinzufuegen };
})();
