'use strict';
/* ============================================================================
   vollgeschosse-feld · 07.12.2026 · ZEILE UNTER „ANZAHL ETAGEN“ (nur Haus)
   ----------------------------------------------------------------------------
   Marcel 07.12.2026: „ja“ zum Feld Vollgeschosse, dann der Einwand „Wir haben
   aber ein Feld Anzahl Etagen.“ Deshalb kein zweites, losgeloestes Feld,
   sondern eine Zeile direkt neben „Anzahl Etagen“ (Feld `vollgeschosse`).

   Warum „Anzahl Etagen“ beim Haus nicht selbst reicht: Etagen sind keine
   Vollgeschosse. Ein Einfamilienhaus mit Erd- und ausgebautem Dachgeschoss
   hat 2 Etagen, aber meist 1 Vollgeschoss (Landesbauordnung: ein Geschoss mit
   Dachschraegen ist nur Vollgeschoss, wenn es die lichte Hoehe ueber den
   groessten Teil seiner Flaeche hat). Still als 2 gelesen, rechnete Minden-
   Luebbecke mit UK 1,051 statt 1,000. Und Siegen zaehlt wieder anders: alle
   Geschosse mit Keller und Dach (2 bis 5).

   Die Zeile erscheint NUR bei EFH, ZFH, DHH und RH und nur, wenn das Modell
   des Gutachterausschusses an der Adresse (Immobilienrichtwert) die
   Geschosszahl fuehrt. Gefragt wird der Marktbericht-Dienst selbst
   (/marktbericht/irw/geschosse, derselbe Weg wie im Bericht). Beschriftung
   und Hinweis kommen aus dem Modell (lib/vergleichswert_irw.js
   geschosseMerkmal): „davon Vollgeschosse“ bzw. „Geschosse laut Modell des
   Ausschusses“. Ein Vorschlag aus der Hausform (NHK 2010) steht nur als
   Platzhalter da, nie als Wert: die Ableitung macht der Bericht selbst,
   gekennzeichnet, und nur wo das Modell sie traegt.

   Gespeichert wird in storage.js WM_FIELDS (beim Objektwechsel geleert, siehe
   Memory „Versteckte Felder erben“), mitgeschickt ueber dealpilot-mb.js.
   ============================================================================ */
(function (global) {
  var HAUS = ['EFH', 'ZFH', 'DHH', 'RH'];
  var LAUSCHEN = ['plz', 'ort', 'str', 'hnr', 'objart', 'nhk_haus', 'nhk_geschosse', 'nhk_dach', 'etagen_ges', 'vollgeschosse'];
  var _cache = {};
  var _letzt = '';
  var _m = null;
  var _timer = null;

  function $(id) { return document.getElementById(id); }
  function wert(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function istHaus() { return HAUS.indexOf(wert('objart').toUpperCase()) >= 0; }

  function objekt() {
    return { plz: wert('plz'), ort: wert('ort'), str: wert('str'), hnr: wert('hnr'), objart: wert('objart'),
      nhk_haus: wert('nhk_haus'), nhk_geschosse: wert('nhk_geschosse'), nhk_dach: wert('nhk_dach'), einheiten: wert('einheiten') };
  }

  function zahl(s) { var t = String(s || '').replace(',', '.').trim(); if (!/^\d+(\.\d+)?$/.test(t)) return null; return Number(t); }

  /* Pruefung der Eingabe gegen das Modell: nur Hinweis, nie still korrigieren */
  function warnung(m) {
    var v = wert('vollgeschosse');
    if (!v) return '';
    var z = zahl(v);
    if (z == null || z !== Math.round(z) || z < 1 || (z > 5 && !(m && m.werte && m.werte.length))) return 'Bitte eine ganze Zahl von 1 bis 5 eintragen.';
    if (m && Array.isArray(m.werte) && m.werte.length && m.werte.indexOf(String(z)) < 0) {
      return 'Der Gutachterausschuss führt nur ' + m.werte.join(', ') + '. Mit ' + z + ' rechnet der Vergleichswert aus dem Immobilienrichtwert nicht.';
    }
    var et = zahl(wert('etagen_ges'));
    if (m && m.zaehlweise === 'vollgeschosse' && et != null && z > et) return 'Mehr Vollgeschosse als Etagen. Bitte beide Angaben prüfen.';
    return '';
  }

  /* Kurzzeile unter der Eingabe (die Zelle ist schmal), der volle Hinweis steht aufklappbar darunter */
  var KURZ = {
    vollgeschosse: 'ohne Keller, Dachgeschoss nur wenn Vollgeschoss',
    alle_geschosse: 'mit Keller und Dachgeschoss, so zählt der Ausschuss',
    unbestimmt: 'Zählweise des Ausschusses nicht festgelegt',
  };

  function darstellen() {
    var w = $('vollgeschosse_feld'), lb = $('vollgeschosse_label'), hl = $('vollgeschosse_hilfe'), inp = $('vollgeschosse');
    var ku = $('vollgeschosse_kurz'), wa = $('vollgeschosse_warn');
    if (!w || !inp) return;
    var m = _m;
    /* Haus und Modell braucht es; oder ein eingetragener Wert (damit er sichtbar bleibt und geloescht werden kann) */
    var zeigen = istHaus() && (!!m || !!wert('vollgeschosse'));
    if (!zeigen) { w.style.display = 'none'; return; }
    var zw = m ? m.zaehlweise : 'vollgeschosse';
    if (lb) lb.textContent = m ? m.label : 'davon Vollgeschosse';
    inp.placeholder = m && m.vorschlag ? String(m.vorschlag.wert) : (m && m.werte && m.werte.length ? 'z.B. ' + m.werte[0] : 'z.B. 1');
    if (ku) {
      ku.textContent = (KURZ[zw] || KURZ.vollgeschosse)
        + (m && m.werte && m.werte.length ? ', ' + (m.werte.length === 2 ? m.werte.join(' oder ') : m.werte[0] + ' bis ' + m.werte[m.werte.length - 1]) : '')
        + (m && m.vorschlag ? '. Leer: ' + m.vorschlag.wert + ' aus der Hausform' : '');
    }
    var warn = warnung(m);
    if (hl) {
      hl.innerHTML = (m ? esc(m.hinweis) + (m.quelle_url ? ' <a href="' + esc(m.quelle_url) + '" target="_blank" rel="noopener">Modell nachlesen</a>' : '')
        : esc('Bauordnungsrechtliche Vollgeschosse, ohne Keller. Das Dachgeschoss zählt nur, wenn es selbst ein Vollgeschoss ist.'));
    }
    if (wa) { wa.textContent = warn; wa.style.display = warn ? 'block' : 'none'; }
    /* nur wo die Angabe fehlt und keine Ableitung traegt, faellt das Feld auf (Statusfarbe, nicht tokenisiert) */
    var fehlt = !!m && !wert('vollgeschosse') && !m.vorschlag;
    inp.style.borderColor = (fehlt || warn) ? '#B8625C' : '';
    inp.style.boxShadow = (fehlt || warn) ? '0 0 0 2px rgba(184,98,92,.18)' : '';
    w.style.display = '';
  }

  function pruefen() {
    if (!istHaus()) { _m = null; _letzt = ''; darstellen(); return; }
    var o = objekt();
    if (!o.plz || !o.str) { _m = null; _letzt = ''; darstellen(); return; }
    var schl = [o.plz, o.ort, o.str, o.hnr, o.objart, o.nhk_haus, o.nhk_geschosse, o.nhk_dach].join('|');
    if (schl === _letzt) { darstellen(); return; }
    _letzt = schl;
    if (_cache[schl] !== undefined) { _m = _cache[schl]; darstellen(); return; }
    if (!global.Auth || typeof global.Auth.apiCall !== 'function') return;
    global.Auth.apiCall('/marktbericht/irw/geschosse', { method: 'POST', body: { object: o } })
      .catch(function () { return null; })
      .then(function (r) {
        var m = (r && r.noetig) ? r : null;
        if (r && typeof r.noetig === 'boolean') _cache[schl] = m;   /* nur echte Antworten merken, keinen Netzfehler */
        if (_letzt !== schl) return;
        _m = m;
        darstellen();
      });
  }

  function planen() { clearTimeout(_timer); _timer = setTimeout(pruefen, 500); }

  function verdrahten() {
    LAUSCHEN.forEach(function (id) {
      var el = $(id);
      if (el && !el._vgDran) {
        el._vgDran = true;
        el.addEventListener('change', planen);
        if (id === 'vollgeschosse' || id === 'etagen_ges') el.addEventListener('input', darstellen);
      }
    });
  }

  /* Objektwechsel: Antwort des vorigen Objekts verwerfen, Feld neu pruefen (der Wert selbst wird von
     storage.js loadData geleert bzw. gesetzt, WM_FIELDS) */
  global.addEventListener('dp:object-ready', function () { _letzt = ''; _m = null; verdrahten(); darstellen(); planen(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { verdrahten(); planen(); });
  else { verdrahten(); planen(); }
  global.DpVollgeschosse = { pruefen: function () { _letzt = ''; pruefen(); }, stand: function () { return _m; } };
})(window);
