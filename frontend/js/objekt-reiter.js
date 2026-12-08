'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   objekt-reiter.js — v1851 · N4 · Der Reiter Objekt in drei Ebenen
   ═══════════════════════════════════════════════════════════════════════

   Marcel, 04.10.2026: „Liegenschaftszinssatz und allem, die können wir ja
   automatisch ermitteln, genauso wie den Bodenrichtwert." Und zur
   Vorlage: „sieht gut aus … in dem Stil und layout wie es aktuell auch
   im dealpilot ist."

   Dieses Modul rechnet NICHTS selbst. Es liest:
     · den amtlichen Zins, GND/RND, die Sachwertfaktor-QUELLE und den
       Baupreisindex aus dem Marktbericht-Dienst (/wertparameter/zinssatz,
       seit v1846 bzw. v1851) — derselbe Weg, den der Bericht geht;
     · den Standardstufen-Vorschlag je Gewerk aus demselben Dienst
       (/ausstattung/vorschlag) — dieselbe Tabelle wie im Bericht;
     · die Modernisierungspunkte aus DealPilotRND_Wizard.modPunkte()
       (ein Rechenkern, keine Kopie);
     · das Kontingent aus /ai/credits.

   Die Feld-IDs sind die alten (tools/n4-umbau-index.mjs). Was hier steht,
   ist Anzeige und Ableitung — gespeichert wird weiter über storage.FIELDS.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var _v = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var deNum = function (n, d) { try { return new Intl.NumberFormat('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(n); } catch (e) { return String(n); } };

  async function api(path, body) {
    if (!window.Auth || typeof Auth.apiCall !== 'function') return null;
    try { return await Auth.apiCall(path, body ? { method: 'POST', body: body } : undefined); }
    catch (e) { return null; }
  }

  /* ── Objekt, wie es der Dienst braucht (nur was den Zins bestimmt) ──── */
  function objektFuerApi() {
    /* v1965: die MODERNISIERUNGSPUNKTE gehen mit. Ohne sie kann der
       Endpunkt Anlage 2 nicht anwenden - er fiel still auf die Schaetzung
       zurueck, waehrend die Oberflaeche „rechnet nach Anlage 2 neu"
       versprach. Der Wert kommt aus derselben Quelle wie die Zeile
       darunter (`modPunkte()`), damit nicht zwei Zahlen entstehen. */
    var _mp = modPunkte();
    return { plz: _v('plz'), ort: _v('ort'), str: _v('str'), hnr: _v('hnr'), objart: _v('objart'),
             baujahr: _v('baujahr'), einheiten: _v('einheiten'), nutzungsart: _v('nutzungsart'), wfl: _v('wfl'),
             mod_punkte: _mp ? _mp.total : null, modernis: _v('modernis'),
             /* v3294: Grundstueck, BGF, Gebaeudeart und eigene WGFZ gehen mit - ohne sie konnte
                der Endpunkt die WGFZ nie ableiten (v3293), der Reiter meldete „fehlt die Grundstuecksflaeche“. */
             gsfl: _v('gsfl'), bgf: _v('bgf'), wgfz_objekt: _v('wgfz_objekt'),
             vgf_wohnlage: _v('vgf_wohnlage'),   /* v5880 · Wohnlage, staffelt den Zins (Frankfurt) */
             nhk_haus: _v('nhk_haus'), nhk_geschosse: _v('nhk_geschosse'), nhk_dach: _v('nhk_dach') };
  }

  /* ═══ Automatik-Leiste ═══════════════════════════════════════════════ */
  var _autoLauf = 0;
  function zeile(k, w, q, aktion) {
    return '<div class="oe-row"><span class="oe-k">' + k + '</span><span class="oe-w">' + w + '</span><span class="oe-q">' + q + '</span><span>' + (aktion || '') + '</span></div>';
  }
  /* v1865 · Marcel: „nirgendwo ist beschrieben, wofür welche Stufe steht." Die
     Bedeutung kommt aus WertParameterService (A/B/C/N/D/E), hier als Tooltip
     an jeder Pille und als Legende unter der Leiste. v2401: N zwischen C und D. */
  var STUFEN = {
    A: 'Stufe A, amtlich: vom zuständigen Gutachterausschuss für dieses Gebiet und diese Objektart abgeleitet.',
    B: 'Stufe B, amtlich, aber übergeordnet (Kreis- oder Landesebene) oder Modellansatz des Ausschusses; indikativ.',
    C: 'Stufe C, amtlicher Wert einer anderen Gemeinde desselben Ausschusses; indikativ.',
    N: 'Stufe N, abgeleitet aus der DealPilot-Formel (aus den amtlichen Werten der Gutachterausschüsse), nicht amtlich; indikativ. Genauer: den Wert des Ausschusses eintragen.',
    D: 'Stufe D, gesetzlicher Auffangwert nach § 256 BewG, nicht marktabgeleitet.',
    E: 'Stufe E, eigene Angabe des Nutzers.'
  };
  function st(cls, txt) {
    var m = String(txt || '').match(/^Stufe ([A-EN])$/);
    var tip = m && STUFEN[m[1]] ? ' title="' + esc(STUFEN[m[1]]) + '"' : '';
    return '<span class="oe-st ' + cls + '"' + tip + '>' + esc(txt) + '</span>';
  }
  /* ══ v1967 · WELCHE RESTNUTZUNGSDAUER HIER STEHT ══════════════════════

     Marcel am 08.10.2026: „Es koennte ja sein, dass die Leute, wenn sie
     Restnutzungsdauer lesen, dann denken, dass sie sich auf ein
     Restnutzungsdauergutachten bezieht. Das ist ja in diesem Fall nicht
     so. Wenn das so ist, muesstest du mir das einmal sagen."

     ES IST SO. Die Zahl in dieser Leiste ist die Restnutzungsdauer FUER
     DIE VERKEHRSWERTERMITTLUNG: sie traegt die lineare
     Alterswertminderung im Sachwertverfahren (Paragraf 38 Abs. 1
     ImmoWertV) und den Vervielfaeltiger im Ertragswertverfahren
     (Paragraf 34). Ein Restnutzungsdauergutachten nach Paragraf 7
     Abs. 4 Satz 2 EStG verfolgt einen ANDEREN Zweck — die
     Abschreibungsdauer gegenueber dem Finanzamt — und wird vom Modul
     fuer Nutzungsdauergutachten erstellt, nicht hier.

     Dieselbe Formel, zwei Zwecke. Deshalb steht es jetzt dran, statt
     dass der Leser es sich zusammenreimt. */
  var RND_HINWEIS = '<div class="oe-legende"><b>Restnutzungsdauer:</b> die hier '
    + 'gezeigte Zahl gilt für die <b>Verkehrswertermittlung</b>, Alterswertminderung '
    + 'im Sachwertverfahren (§ 38 ImmoWertV) und Vervielfältiger im Ertragswertverfahren '
    + '(§ 34). Ein <b>Restnutzungsdauergutachten</b> für die Abschreibung '
    + '(§ 7 Abs. 4 Satz 2 EStG) ist etwas anderes und entsteht nicht hier.</div>';

  var LEGENDE = '<div class="oe-legende"><b>Stufen:</b> A amtlich für Gebiet und Objektart · B amtlich, übergeordnet oder Modellansatz · '
    + 'C amtlich aus einer Nachbargemeinde desselben Ausschusses · N abgeleitet aus der DealPilot-Formel, nicht amtlich · D gesetzlicher Auffangwert (§ 256 BewG) · E eigene Angabe. '
    + 'Eingabetiefe 1/2/3 = Marktpreisindikation / erweiterte Indikation / Sach- und Ertragswert.</div>';
  function knopf(txt, feld) { return '<button type="button" class="oe-btn" data-oe-feld="' + feld + '">' + txt + '</button>'; }

  function brwZeile() {
    var brw = _v('brw'), stich = _v('brw_stichtag');
    var status = $('brw-ai-status') ? String($('brw-ai-status').textContent || '').trim() : '';
    var manuell = _v('brw_manuell');
    var q = status ? esc(status) : (brw ? 'gespeicherter Wert, Herkunft nicht vermerkt (Abruf oder Eingabe)' : 'noch nicht abgerufen, Knopf „Bodenrichtwert abrufen" oben');
    if (stich) q += ' · Stichtag ' + esc(stich);
    if (manuell) q = st('b', 'abweichend') + 'eigener Ansatz ' + deEin(manuell) + ' €/m² — ' + q;
    return zeile('Bodenrichtwert', brw ? deEin(brw) + ' €/m²' : '—', q, knopf(manuell ? 'ändern' : 'eintragen', 'brw_manuell'));   /* v3247 · Tausenderpunkt */
  }
  /* v3247 · Marcel 09.11.2026: „die Werte besser formatieren". Eingaben stehen roh im Feld
     („1200", „1.200", „3,5", „3.5"); hier wird daraus eine Zahl. Ein Punkt ist nur dann ein
     Tausenderpunkt, wenn danach genau drei Ziffern folgen (1.200) — „3.5" bleibt 3,5. */
  function zahlDe(s) {
    var t = String(s == null ? '' : s).replace(/[\s €%]/g, '').replace(/m²$/, '');
    if (!t) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(',', '.');
    var n = Number(t);
    return isFinite(n) ? n : null;
  }
  /* eine Eingabe deutsch formatiert, dMin..dMax Nachkommastellen; nicht lesbar → roh */
  function deEin(s, dMin, dMax) {
    var n = zahlDe(s); if (n == null) return esc(s);
    try { return new Intl.NumberFormat('de-DE', { minimumFractionDigits: dMin || 0, maximumFractionDigits: dMax == null ? 2 : dMax }).format(n); } catch (e) { return esc(s); }
  }
  /* v3247 · Wert einer Kachel in Zahl und Einheit zerlegen: die Zahl groß, die Einheit klein
     dahinter („180 €/m²", „2,45 %", „80 / 34 J.", „8 von 20", „× 0,93"). Text bleibt Text.
     Kein „undefined"/„NaN" auf einer Kachel — das wird zum Gedankenstrich. */
  function wertTeile(w) {
    var t = String(w == null ? '' : w).replace(/\s+/g, ' ').trim();
    if (!t || /undefined|NaN|null|Infinity/.test(t)) return { z: '—', e: '' };
    var m = t.match(/^((?:× ?)?(?:[−-]?[\d.,]+|—)(?: \/ (?:[\d.,]+|—))?)(?: (.+))?$/);
    if (!m) return { z: t, e: '', text: t !== '—' && t !== '…' };
    var e = m[2] || '';
    if (/^J\.?$/.test(e)) e = 'Jahre';
    return { z: m[1], e: e };
  }

  /* ══ v3237 · DIE PARAMETER ALS KACHELN ═══════════════════════════════

     Marcel am 09.11.2026: „Die Parameter der Verkehrswertermittlung
     könnten auf Karten einfach dargestellt werden und erst unter ‚genau'
     so erscheinen wie jetzt."

     Die Zeilen (zeile(), oben) bleiben die Quelle und werden NICHT
     umgebaut: dieselbe HTML-Kette steht unverändert in <details
     class="oe-genau">. Die Kacheln darüber lesen sie nur ab — Bezeichnung
     (.oe-k), Wert (.oe-w), die Marken der Herkunft (.oe-st: Stufe A–E/N,
     Anlage 2, Standard …) und den Knopf. Keine Zahl entsteht hier neu.
     „indikativ" steht dabei, wo die Stufe es ist (B, C, N — Tooltip der
     Pille sagt dasselbe), D heisst „Auffangwert". Ohne Marke steht der
     Herkunftssatz zweizeilig gekürzt da, ganz im Tooltip.
     Ein Klick auf die Kachel klappt „Genau ansehen" auf und springt zur
     Zeile. */
  var _genauOffen = false;
  function kachelnSetzen(box, html) {
    box.classList.add('oe-mit-kacheln');
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    var rows = Array.prototype.filter.call(tmp.children, function (c) { return c.classList && c.classList.contains('oe-row'); });
    if (!rows.length) { box.innerHTML = html; return; }
    var kacheln = rows.map(function (r, i) {
      r.setAttribute('data-oe-kachel-ziel', String(i));
      var kEl = r.querySelector('.oe-k'), wEl = r.querySelector('.oe-w'), qEl = r.querySelector('.oe-q');
      var aEl = r.lastElementChild && r.lastElementChild !== qEl ? r.lastElementChild : null;
      var k = kEl ? kEl.textContent.trim() : '';
      var w = wEl ? wEl.textContent.trim() : '—';
      var marken = qEl ? Array.prototype.slice.call(qEl.querySelectorAll('.oe-st')).slice(0, 2) : [];
      var ind = '';
      marken.forEach(function (m) {
        var t = String(m.textContent || '').trim();
        if (/^Stufe [BCN]$/.test(t)) ind = 'indikativ';
        else if (/^Stufe D$/.test(t) && !ind) ind = 'Auffangwert';
      });
      var qText = '';
      if (qEl) { var qc = qEl.cloneNode(true); Array.prototype.forEach.call(qc.querySelectorAll('.oe-st,.oe-chips,br'), function (x) { x.parentNode.removeChild(x); }); qText = String(qc.textContent || '').replace(/\s+/g, ' ').trim(); }
      /* v3247 · Marcel 09.11.2026: „bei Bodenrichtwert auf der Karte den Punkt Karte rausnehmen
         und dort nur Eintragen anzeigen". Die Karte bleibt am Knopf neben „Bodenrichtwert abrufen". */
      var wt = wertTeile(w);
      var leer = wt.z === '—' || wt.z === '…';
      return '<div class="oe-kachel' + (leer ? ' leer' : '') + '" data-oe-kachel="' + i + '" role="button" tabindex="0" title="' + esc(qText ? k + ' — ' + qText : k) + '">'
        /* v5240f1 · lange Wörter mit weicher Trennung, die Kachel ist unter 430 px schmaler als „Modernisierungspunkte" (Messkabine T1) */
        + '<span class="oe-kachel-k">' + esc(k).replace(/(Modernisierungs|Grundstücks|Bodenrichtwert|Liegenschafts|Sachwert|Restnutzungs)(?=[a-zäöü])/g, '$1&shy;') + '</span>'
        + '<span class="oe-kachel-w' + (wt.text && wt.z.length > 11 ? ' lang' : '') + (wt.text ? ' text' : '') + '"><span class="oe-kachel-z">' + esc(wt.z) + '</span>'
        + (wt.e ? '<span class="oe-kachel-e">' + esc(wt.e) + '</span>' : '') + '</span>'
        + (marken.length || ind ? '<span class="oe-kachel-m">' + marken.map(function (m) { return m.outerHTML; }).join('') + (ind ? '<span class="oe-kachel-ind">' + ind + '</span>' : '') + '</span>' : '')
        + (!marken.length && qText ? '<span class="oe-kachel-q">' + esc(qText) + '</span>' : '')
        /* btn-clean: nimmt die Knöpfe aus der Sammelregel .sec button:not(…) (style.css, !important, 9 Klassen
           Spezifität) — sonst wird „eintragen" auf der Kachel ein weißer Kasten (gemessen v3247) */
        + (aEl && aEl.innerHTML.trim() ? '<span class="oe-kachel-a">' + aEl.innerHTML.replace(/class="oe-btn"/g, 'class="oe-btn btn-clean"') + '</span>' : '')
        + '<span class="oe-kachel-skala" aria-hidden="true"></span>'
        + '</div>';
    }).join('');
    box.innerHTML = '<div class="oe-kacheln">' + kacheln + '</div>'
      + '<details class="oe-genau"' + (_genauOffen ? ' open' : '') + '><summary><span class="oe-genau-k">Genau ansehen</span>'
      + '<span class="oe-genau-h">Herkunft, Quellen und Stufen je Parameter</span></summary>' + tmp.innerHTML + '</details>';
    if (!box._oeKachelnVerdrahtet) {
      box._oeKachelnVerdrahtet = true;
      box.addEventListener('toggle', function (e) { if (e.target && e.target.classList && e.target.classList.contains('oe-genau')) _genauOffen = e.target.open; }, true);
      var springen = function (e) {
        if (e.target.closest('button,a,[data-oe-feld]')) return;
        var kk = e.target.closest('[data-oe-kachel]'); if (!kk) return;
        var det = box.querySelector('.oe-genau'); if (!det) return;
        det.open = true; _genauOffen = true;
        var z = det.querySelector('[data-oe-kachel-ziel="' + kk.getAttribute('data-oe-kachel') + '"]');
        if (z) { try { z.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} z.classList.add('oe-kachel-blitz'); setTimeout(function () { z.classList.remove('oe-kachel-blitz'); }, 1600); }
      };
      box.addEventListener('click', springen);
      box.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-oe-kachel]')) { e.preventDefault(); springen(e); } });
    }
  }

  /* ══ v1972 · DER WEG ZUR ANLAGE 2 ════════════════════════════════════

     Marcel am 08.10.2026: „das brauchst du nicht weiter anzeigen, also
     dass das gemacht wird. Aber es wäre schon gut, dass man signalisiert
     bekommt: Wo ist denn die Anlage 2 und wo muss ich die aufstellen?
     Dass der Weg klar ist. Vielleicht, ja, dass man da irgendwie einen
     kleinen Absprung hat ... Oder wenigstens das rauslesen kann dann im
     Tab Objekt, welche Felder da wo gefüllt werden müssten."

     Die Zeile sagte bisher, wie viel schon erfasst IST („5 von 8
     Bauteilen angegeben, gerechnet"). Das ist eine Auskunft über den
     Stand, keine über den WEG. Jetzt stehen die acht Felder als Chips
     da, die leeren hervorgehoben, und ein Klick springt hin.

     Der Absprung ist nicht neu gebaut: `abweichend(feld)` gibt es seit
     v1852 und macht genau das Richtige — es öffnet die Detailkarte
     (`#oe-karte-gewerke`; seit v3073 hebt es den Detailgrad, bis das Feld
     sichtbar ist), klappt auf, rollt hin und setzt den Fokus. Der
     Klick-Verteiler auf `[data-oe-feld]` liegt schon. Es fehlte nur der
     Knopf.

     > Die Beschriftungen stehen HIER und nicht im HTML abgelesen: ein
     > `<label class="oe-sr">` ist für Bildschirmleser gedacht und heißt
     > „Außenwände · modernisiert" — in einem Chip ist der Zusatz
     > Füllmaterial. Dafür sind es dieselben acht Schlüssel wie in
     > `modPunkte()` darunter, damit nicht zwei Listen entstehen. */
  var MOD_FELDER = [
    ['mod_dach',        'Dach'],
    ['mod_fenster',     'Fenster'],
    ['mod_leitungen',   'Leitungen'],
    ['mod_heizung',     'Heizung'],
    ['mod_aussenwand',  'Außenwände'],
    ['mod_baeder',      'Bäder'],
    ['mod_innenausbau', 'Innenausbau'],
    ['mod_grundriss',   'Grundriss'],
  ];

  function modPunkte() {
    var W = window.DealPilotRND_Wizard;
    if (!W || typeof W.modPunkte !== 'function') return null;
    var mod = { dach: _v('mod_dach'), fenster: _v('mod_fenster'), leitungen: _v('mod_leitungen'), heizung: _v('mod_heizung'),
                aussenwand: _v('mod_aussenwand'), baeder: _v('mod_baeder'), innenausbau: _v('mod_innenausbau'), grundriss: _v('mod_grundriss') };
    var n = 0; Object.keys(mod).forEach(function (k) { if (mod[k]) n++; });
    /* ══ v2483 · BEIM MFH ZAEHLEN DIE EINHEITEN ═════════════════════════
       Ein Haus, zwei Punktzahlen: der Konfigurator fuehrt Fenster, Baeder,
       Innenausbau und Grundriss JE WOHNUNG, die acht Felder hier nur einmal.
       Gemessen an Westerfeldstr. 140: hier 6 Punkte (Fenster „> 20 Jahre"),
       im Konfigurator 7 (Fenster „teilweise erneuert") - Wertpotenzial 32 J.,
       Mieterliste 35 J. Sind Einheiten erfasst, gelten ihre flaechengewich-
       teten Punkte (DpMfhEinheiten.hausPunkte) - fuer das Feld mod_punkte und
       damit fuer jeden, der es liest. */
    var hp = null;
    try { hp = (window.DpMfhEinheiten && typeof DpMfhEinheiten.hausPunkte === 'function') ? DpMfhEinheiten.hausPunkte() : null; } catch (e) { hp = null; }
    if (!n && !hp) return null;
    var p0 = null;
    try { p0 = n ? W.modPunkte(mod) : null; } catch (e) { p0 = null; }
    if (hp) return { total: hp.punkte, elements: p0 ? p0.elements : null, angaben: n, mfh: hp };
    return p0 ? { total: p0.total, elements: p0.elements, angaben: n } : null;
  }

  /* Die Punkte wandern ins Feld mod_punkte (Select mit festen Stufen): die
     exakte Zahl bekommt eine eigene Option, damit nichts gerundet wird. */
  function modPunkteSchreiben(p) {
    var sel = $('mod_punkte'); if (!sel) return;
    if (!p) return;
    var v = String(p.total);
    /* v2273 · alte Auto-Optionen weg - gemessen standen nach zwei Änderungen
       „9 Punkte (aus den Gewerken)“ UND „13 Punkte (aus den Gewerken)“ im Feld */
    Array.prototype.slice.call(sel.querySelectorAll('option[data-oe-auto]')).forEach(function (o) { if (o.value !== v) o.parentNode.removeChild(o); });
    var opt = Array.prototype.find.call(sel.options, function (o) { return o.value === v; });
    if (!opt) { opt = document.createElement('option'); opt.value = v; opt.textContent = v + ' Punkte (aus den Gewerken)'; opt.setAttribute('data-oe-auto', '1'); sel.appendChild(opt); }
    /* ══ v1973 · GESETZT IST NICHT GESPEICHERT ═════════════════════════

       Hier stand nur `sel.value = v;`.

       Ein programmatisch gesetzter Wert loest KEIN `change`-Ereignis aus.
       Die Punkte standen damit im Auswahlfeld, aber die Speicherung hat
       sie nie gesehen — obwohl `storage.js:43` `mod_punkte` ausdruecklich
       unter den gesicherten Feldern fuehrt.

       GEMESSEN am 08.10.2026 in der Produktionsdatenbank:

         21 Objekte fuehren die acht Modernisierungsfelder
         10 davon haben ein LEERES `mod_punkte`

       Bei diesen zehn faellt der Bericht auf die Schaetzung zurueck,
       obwohl die Antworten vorliegen — und nichts widerspricht. Genau
       der stille Rueckfall, den dieselbe Datei an anderer Stelle als
       „schlimmer als ein Fehler" bezeichnet.

       `mfh-einheiten.js:624` macht es seit Langem richtig und ist die
       Vorlage: `dispatchEvent(new Event('change', { bubbles: true }))`.

       > KEINE SCHLEIFE: die `change`-Listener fuer die Automatik haengen
       > an den ACHT Gewerke-Feldern (`mod_dach` bis `mod_grundriss`),
       > nicht an `mod_punkte`. Vorher gegengelesen — `mod_punkte` wird in
       > dieser Datei von keinem Listener beobachtet. */
    if (sel.value !== v) {
      sel.value = v;
      try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    }
  }

  /* ══ v1979 · WORIN SICH ZWEI BERICHTE UNTERSCHEIDEN ══════════════════

     Marcel: „man hat die hintereinander abgerufen und wuerde ja jetzt
     erwarten, dass die gleich sind ... kann ja sein, dass er da wieder
     was eingetippt hat, zwei unterschiedliche Sachen, und dann passt das
     nicht mehr und er kann sich nicht mehr dran erinnern."

     Verglichen wird mit dem naechstaelteren Bericht DERSELBEN ART —
     einen Ertragswert gegen einen Sachwert zu stellen waere sinnlos.

     Gezeigt wird die ZEILE des Rechenwegs, die sich unterscheidet, nicht
     eine Prozentzahl. „9.256 EUR mehr" sagt nichts; „sonstige Ertraege
     1.080 EUR x Barwertfaktor" sagt, was eingetippt war.

     > Der Vergleich ueber die BESCHRIFTUNG, nicht ueber die Position:
     > fehlt eine Zeile, verschieben sich alle folgenden um eins, und ein
     > Vergleich nach Index meldet dann fuenf Unterschiede statt einem.
     > Gemessen an den beiden Parkstr.-Berichten: 11 gegen 12 Zeilen. */
  function _wegMap(weg) {
    var m = {};
    (weg || []).forEach(function (z) {
      if (!z || !z.pos) return;
      /* Die Beschriftung traegt teils Zahlen in Klammern. Fuer
         den Vergleich zaehlt der Name davor, die Klammer steht
         in der Anzeige. */
      var name = String(z.pos).replace(/\s*\(.*$/, '').trim();
      m[name] = { wert: z.wert, voll: String(z.pos) };
    });
    return m;
  }
  function _unterschiedZeigen(liste, i) {
    var ziel = document.getElementById('oe-vw-diff');
    if (!ziel) return;
    var h = liste[i];
    ziel.innerHTML = '';
    if (!h || !h.weg || !h.weg.length) return;
    /* den naechstaelteren Bericht DERSELBEN Art finden */
    var vor = null;
    for (var j = i + 1; j < liste.length; j++) {
      if (liste[j].art === h.art && liste[j].weg && liste[j].weg.length) { vor = liste[j]; break; }
    }
    if (!vor) return;
    var a = _wegMap(h.weg), b = _wegMap(vor.weg);
    var zeilen = [];
    Object.keys(b).forEach(function (k) {
      if (!(k in a)) zeilen.push({ art: 'weg', k: k, voll: b[k].voll, wert: b[k].wert });
    });
    Object.keys(a).forEach(function (k) {
      if (!(k in b)) zeilen.push({ art: 'neu', k: k, voll: a[k].voll, wert: a[k].wert });
      else if (String(a[k].wert) !== String(b[k].wert)) {
        zeilen.push({ art: 'anders', k: k, voll: a[k].voll, wert: a[k].wert, alt: b[k].wert });
      }
    });
    if (!zeilen.length) {
      ziel.innerHTML = '<span class="oe-q">Rechenweg identisch zum Bericht vom '
        + _datum(vor.created_at) + '.</span>';
      return;
    }
    /* v3225 · Marcel 08.11.2026: „Unterschied zum Bericht vom … nimmt viel Platz,
       und links ist dann sehr viel Weiß". Der Block stand in der dritten Spalte
       des Wertankers und zog die Zeile in die Höhe. Jetzt steht #oe-vw-diff als
       eigene, volle Zeile unter dem Raster (index.html), eingeklappt: die
       Kopfzeile nennt Datum und Zahl der Positionen, aufgeklappt stehen die
       Zeilen nebeneinander im Raster. Der Auf/Zu-Zustand bleibt beim
       Umschalten des Berichts stehen (ziel._offen). */
    var MAX = 12;
    var pos = zeilen.length === 1 ? '1 Position' : zeilen.length + ' Positionen';
    var kopf = '<summary><b>Unterschied zum Bericht vom ' + _datum(vor.created_at) + '</b>'
      + '<span class="oe-q"> · ' + pos + ' im Rechenweg anders</span></summary>';
    var txt = zeilen.slice(0, MAX).map(function (z) {
      var w = (z.wert == null || z.wert === '') ? '' : deNum(Number(z.wert)) + ' €';
      if (z.art === 'weg') return '<li class="oe-d-weg" title="damals dabei, jetzt nicht">− ' + esc(z.voll) + (w ? ' (' + w + ')' : '') + ' <i>damals dabei, jetzt nicht</i></li>';
      if (z.art === 'neu') return '<li class="oe-d-neu" title="jetzt dabei, damals nicht">+ ' + esc(z.voll) + (w ? ' (' + w + ')' : '') + ' <i>jetzt dabei, damals nicht</i></li>';
      return '<li class="oe-d-and">' + esc(z.k) + ': ' + deNum(Number(z.alt)) + ' € → ' + w + '</li>';
    }).join('');
    ziel.innerHTML = '<details class="oe-q oe-vw-diff-box"' + (ziel._offen ? ' open' : '') + '>' + kopf
      + '<ul class="oe-vw-diff-liste">' + txt + '</ul>'
      + (zeilen.length > MAX ? '<span class="oe-q">… und ' + (zeilen.length - MAX) + ' weitere</span>' : '')
      + '</details>';
    var det = ziel.querySelector('details');
    if (det) det.addEventListener('toggle', function () { ziel._offen = det.open; });
  }

  /* ══ v3252 · WERT STATT STATUS ═══════════════════════════════════════
     Marcel am 09.11.2026: „Bei Umrechnung WGFZ steht nur ‚Tabelle
     vorhanden'. Können wir den Wert dort nicht angeben?"
     Gemessen: die Kachel liest den Text der Zeile, und die Zeile setzte für
     WGFZ, Sachwertfaktor und Grundstücksgröße (amtlich) einen festen
     Status — der Abruf /wertparameter/zinssatz sagt nur, OB der Ausschuss
     eine Tabelle führt. Die Zahl entsteht erst im Marktbericht (Zone, GFZ,
     vorläufiger Sachwert). Liegt einer vor, liest die Zeile sie aus dem
     Verlauf (DpWertZielbild.bericht(): sw_faktor, uk_k_*, wgfz_angewandt,
     wgfz_schritt). Nichts wird hier neu gerechnet. */
  function _berV() { try { return window.DpWertZielbild && DpWertZielbild.bericht ? DpWertZielbild.bericht() : null; } catch (e) { return null; } }
  function _berDatum(b) { try { return b && b.created_at ? new Date(b.created_at).toLocaleDateString('de-DE') : ''; } catch (e) { return ''; } }
  function _de(n, d) { var x = Number(n); return (n != null && n !== '' && isFinite(x)) ? x.toLocaleString('de-DE', { minimumFractionDigits: d == null ? 2 : Math.min(d, 2), maximumFractionDigits: d == null ? 4 : d }) : '—'; }
  var _berNachladen = false;

  async function automatik() {
    var box = $('oe-auto'); if (!box) return;
    var lauf = ++_autoLauf;
    var o = objektFuerApi();
    var mp = modPunkte();
    modPunkteSchreiben(mp);
    /* ══ v1967 · 0 PUNKTE IST EIN BEFUND, KEIN LEERES FELD ═════════════

       Gemessen an Parkstr. 9: 5 von 8 Bauteilen sind angegeben, und es
       kommen 0 von 20 Punkten heraus. Das ist RICHTIG gerechnet — die
       Anlage 2 vergibt weniger als die Maximalpunkte, wenn die
       Massnahmen weiter zurueckliegen, und bei alten Jahrgaengen null.

       Es ist aber nicht dasselbe wie „nichts angegeben", und der
       Bericht schrieb bisher genau das: „Es wurde kein
       Modernisierungsgrad erfasst." Deshalb steht hier jetzt, WAS die
       Zahl bedeutet und was sie kostet.

       Warum es der staerkste Hebel ist, am echten Kern gemessen
       (Parkstr. 9, Baujahr 1905, GND 80):

         0 Punkte   ->  10 Jahre   (Rueckfall: GND minus Alter, Untergrenze)
         8 Punkte   ->  Anlage 2 greift
        14 Punkte   ->  deutlich mehr

       Und die Restnutzungsdauer traegt den Gebaeudesachwert linear
       (Paragraf 38 Abs. 1 ImmoWertV). */
    /* v1972: die Chips sind der Weg. Die LEEREN tragen `fehlt` und
       stehen vorn — wer etwas nachtragen will, sieht zuerst, was fehlt. */
    var mpChips = (function () {
      var voll = [], leer = [];
      MOD_FELDER.forEach(function (f) {
        var c = '<span class="oe-chip' + (_v(f[0]) ? '' : ' fehlt')
          + '" data-oe-feld="' + f[0] + '">' + esc(f[1]) + '</span>';
        (_v(f[0]) ? voll : leer).push(c);
      });
      return '<span class="oe-chips">' + leer.concat(voll).join('') + '</span>';
    })();
    /* v2983 · Marcel 27.10.2026 (Lindenhof 14, MFH Bj 1972, alle acht Felder „Keine/Nie" oder
       „> 20 Jahre"): hier stand bei 0 Punkten immer „Anlage 2 greift nicht". Seit v2541/v2975
       rechnet Anlage 2 auch mit 0 Punkten - sie greift, nur ohne Modernisierungszuschlag. Rot
       ist nur noch, wenn die Felder FEHLEN: 0 aus acht Antworten ist ein Befund, keine Luecke. */
    var _mpGef = MOD_FELDER.filter(function (f) { return !!_v(f[0]); }).length;
    var mpQ = (mp && mp.total > 0 ? st('a', 'Anlage 2 greift')
        : (_mpGef ? st('a', 'Anlage 2 mit 0 Punkten') : st('x', 'Angaben fehlen')))
      + (mp && mp.total === 0 && _mpGef
          ? 'Keines der Gewerke ist in den letzten 20 Jahren modernisiert: Anlage 2 ImmoWertV rechnet die Restnutzungsdauer ohne Modernisierungszuschlag. '
          : '')
      + 'Die Punkte entstehen aus der Spalte „modernisiert" der Gewerke-Tabelle (Anlage 2 ImmoWertV) und tragen die Restnutzungsdauer. Klick springt zum Feld:'
      + '<br>' + mpChips;
    /* v3660e · ohne eigene Punkte und ohne Gewerke stand hier rot „Angaben fehlen" - gerechnet wird aber mit der
       Rangfolge (Zustand, Exposé/Bilder, Rueckfall mittel). Die Kachel sagt jetzt, womit und woher. */
    var _mb = null;
    if (!(mp && mp.total > 0) && !_mpGef && !(mp && mp.mfh) && window.DpModUI) { try { _mb = window.DpModUI.bestimmen(); } catch (e) { _mb = null; } }
    if (_mb && _mb.herkunft !== 'eigene') mpQ = st('n', _mb.herkunft === 'abgeleitet' ? 'abgeleitet' : (_mb.herkunft === 'jung' ? '0 Punkte' : (_mb.herkunft === 'zustand' ? 'aus Zustand' : 'angenommen')))
      + esc(_mb.satz) + '<br>' + mpChips;
    if (mp && mp.mfh) mpQ = st('a', 'Anlage 2 greift') + 'Aus den ' + mp.mfh.einheiten + ' Einheiten des MFH-Konfigurators, flächengewichtet ('
      + deNum(mp.mfh.gewichtet, 1) + ' Punkte, angesetzt ' + mp.total + '). Dieselbe Zahl rechnen Marktbericht, Ertragswert und Wertpotenzial.';   /* v2483 */
    /* v2540 · Marcel 20.10.2026: „konfigurierbar machen" - beim MFH mit Einheiten
       waehlbar, woher die Punkte kommen (Merker mod_quelle, mfh-einheiten.js modQuelle) */
    var _DM = window.DpMfhEinheiten;
    if (_DM && _DM.hatEinheiten && _DM.hatEinheiten()) {
      var _q = _DM.modQuelle();
      if (_q === 'felder') mpQ += '<br>Beim MFH nach deiner Wahl aus diesen acht Feldern, nicht aus den Einheiten. Dieselbe Zahl rechnen Marktbericht, Ertragswert, Wertpotenzial und Mieterliste.';
      mpQ += '<br><span class="oe-chips">Punkte aus: '
        + '<span class="oe-chip' + (_q === 'einheiten' ? ' gewaehlt' : '') + '" data-oe-modquelle="" role="button" aria-pressed="' + (_q === 'einheiten') + '">den Einheiten (Konfigurator)</span>'
        + '<span class="oe-chip' + (_q === 'felder' ? ' gewaehlt' : '') + '" data-oe-modquelle="felder" role="button" aria-pressed="' + (_q === 'felder') + '">den acht Feldern</span></span>';
    }
    var mpZeile = zeile('Modernisierungspunkte', mp ? mp.total + ' von 20' : (_mb && _mb.herkunft !== 'eigene' ? _mb.punkte + ' von 20' : '—'), mpQ, '');
    if (!o.plz) {
      kachelnSetzen(box, brwZeile() + zeile('Liegenschaftszins', '—', 'PLZ eintragen, dann holt DealPilot den amtlichen Satz', '')
        + zeile('Sachwertfaktor', '—', 'PLZ eintragen', '') + zeile('GND / RND', '—', 'Baujahr und Objektart eintragen', '') + mpZeile);   /* v3237 */
      return;
    }
    kachelnSetzen(box, brwZeile() + zeile('Liegenschaftszins', '…', 'wird aus dem Register gelesen', '') + mpZeile);   /* v3237 */
    var r = await api('/marktbericht/wertparameter/zinssatz', { object: o });
    if (lauf !== _autoLauf) return;
    /* v3002 · der Abgleich mit dem Marktbericht (mb-abgleich.js) liest denselben Abruf, keinen zweiten */
    try { window._dpZinsAbruf = { key: (typeof window._currentObjKey === 'string' && window._currentObjKey) || null, r: r || null, zeit: Date.now() };
          window.dispatchEvent(new CustomEvent('dp:zins-abruf', { detail: {} })); } catch (e) {}
    /* v2483 · die RND des Hauses fuer Mieterliste und Bankfassung (mfh-einheiten.js
       hausRnd): dieselbe Zahl wie diese Zeile, nicht ein zweiter Weg */
    try {
      window._dpHausRnd = (r && r.verfuegbar && r.rnd_jahre != null)
        ? { key: (typeof window._currentObjKey === 'string' && window._currentObjKey) || null, baujahr: Number(o.baujahr) || null,
            punkte: o.mod_punkte, gnd: r.gnd_jahre || null, gnd_quelle: r.gnd_quelle || null, rnd: Number(r.rnd_jahre), quelle: r.rnd_quelle || null }
        : null;
    } catch (e) {}
    /* v2273 · gemessen Bismarckstr. 27 (Bj 1908, 9 Punkte): die Zeile sagte „Anlage 2
       greift", die Zeile GND / RND darüber „Anlage 2 wurde nicht angewandt“. Rechnet
       der Endpunkt den Rückfall, sagt das jetzt auch die Punkte-Zeile. */
    if (r && r.rnd_quelle === 'geschaetzt' && mp && mp.total > 0) {
      mpZeile = zeile('Modernisierungspunkte', mp.total + ' von 20', st('x', 'Anlage 2 greift hier nicht')
        + 'Die Restnutzungsdauer ist geschätzt, den Grund nennt die Zeile GND / RND. Die Punkte entstehen aus der Spalte „modernisiert" der Gewerke-Tabelle. Klick springt zum Feld:'
        + '<br>' + mpChips, '');
    }
    var html = brwZeile();
    if (!r || !r.verfuegbar) {
      var grund = (r && r.grund) || 'Register nicht erreichbar';
      var aus = r && r.ausschuss ? ' · ' + esc(r.ausschuss) : '';
      html += zeile('Liegenschaftszins', '—', st('x', 'kein Wert') + esc(grund) + aus, knopf('eintragen', 'lzs_pct'));
      html += zeile('Sachwertfaktor', '—', st('x', 'kein Wert') + 'ohne Zuordnung zum Ausschuss keine Tabelle', knopf('eintragen', 'sachwertfaktor'));
      html += zeile('GND / RND', '—', 'Anlage 1/2 ImmoWertV, wird im Bericht aus Baujahr und Modernisierungspunkten abgeleitet', '');
    } else {
      var stufe = r.stufe || '?';
      var cls = stufe === 'A' ? 'a' : (stufe === 'B' || stufe === 'C') ? 'b' : stufe === 'N' ? 'n' : 'x';
      /* Die Quelle ist ein ganzer Satz (Ausschuss, Traeger, Lizenz) — in der
         Zeile steht der erste Teil, der Rest als Tooltip. */
      var qv = String(r.quelle || r.ausschuss || ''), qk = qv.split(',')[0];
      var q = st(cls, 'Stufe ' + stufe) + '<span title="' + esc(qv) + '">' + esc(qk) + '</span>' + (r.berichtsjahr ? ' · ' + esc(r.berichtsjahr) : '')
            + (r.zweig ? ' · ' + esc(r.zweig) : '') + (r.quelle_url ? ' · <a href="' + esc(r.quelle_url) + '" target="_blank" rel="noopener">Quelle</a>' : '');
      /* v2401 · Stufe N: sagen, was es ist und wie es genauer geht (Rechenweg als Tooltip) */
      if (stufe === 'N') {
        var _zw = r.zins_herkunft && r.zins_herkunft.weg;
        q += ' · <span title="' + esc(r.hinweis || '') + '">abgeleitet, nicht amtlich</span>, genauer: den Satz des Gutachterausschusses eintragen'
          + (_zw && _zw.url ? ' (<a href="' + esc(_zw.url) + '" target="_blank" rel="noopener">' + esc(String(_zw.ausschuss || 'Ausschuss').split(',')[0]) + '</a>)' : '');
      }
      /* v5880 · Befund 4 Testreihe B: der Zins staffelt nach Wohnlage. Fehlt sie, sagt die Zeile es und springt zum Feld. */
      var _wl = r.wohnlage;
      if (_wl && _wl.noetig) q += ' · ' + st('x', 'Wohnlage fehlt') + 'der amtliche Zins ist hier nach Wohnlage gestaffelt (' + esc((_wl.stufen || []).map(function (s) { return s.text; }).join(', ')) + ') ' + knopf('Wohnlage angeben', 'vgf_wohnlage_wahl');
      else if (_wl && _wl.gewaehlt) { var _wlS = (_wl.stufen || []).filter(function (s) { return s.wert === _wl.gewaehlt; })[0]; q += ' · Wohnlage ' + esc(_wlS ? _wlS.text : _wl.gewaehlt); }
      var eigen = _v('lzs_pct');
      if (eigen) q = st('b', 'abweichend') + 'eigener Ansatz ' + deEin(eigen, 2, 2) + ' %, amtlich ' + q;
      html += zeile('Liegenschaftszins', r.wert_pct == null || !isFinite(Number(r.wert_pct)) ? '—' : deNum(r.wert_pct, 2) + ' %', q,   /* v3247 · kein „NaN %" */ knopf(eigen ? 'ändern' : 'eintragen', 'lzs_pct'));
      var sq = r.sachwertfaktor_quelle;
      var swfEigen = _v('sachwertfaktor');
      if (swfEigen) html += zeile('Sachwertfaktor', deEin(swfEigen, 2, 3), st('b', 'eigener Ansatz') + 'statt der Tabelle des Ausschusses', knopf('ändern', 'sachwertfaktor'));
      /* v1852 · Marcel an der Bismarckstraße: „steht ‚im Bericht' — was ist
         damit gemeint?" Jetzt steht da, WAS der Ausschuss führt: eine
         Tabelle (dann wird der Faktor im Bericht aus dem vorläufigen
         Sachwert abgelesen, § 21 Abs. 3 — vorher gibt es ihn nicht) oder
         eben keine für diese Objektart (Lippe: nur EZFH). Eintragen geht
         immer, als eigener Ansatz. */
      else if (sq && sq.verfuegbar) {
        /* v3252 · liegt ein Bericht vor, steht der dort abgelesene Faktor da, nicht „Tabelle vorhanden" */
        var _swB = _berV(), _swF = _swB && _swB.sw_faktor != null && isFinite(Number(_swB.sw_faktor)) ? Number(_swB.sw_faktor) : null;
        var _swA = st('a', 'Ausschuss') + '<span title="' + esc(sq.ausschuss || '') + '">' + esc((sq.ausschuss || r.ausschuss || '').split(',')[0]) + '</span>';
        html += _swF != null
          ? zeile('Sachwertfaktor', _de(_swF, 2), _swA + ' — im Marktbericht vom ' + _berDatum(_swB) + ' aus der Tabelle abgelesen (§ 21 Abs. 3, am vorläufigen Sachwert)'
              + (_swB.swf_stufe ? ' · Stufe ' + esc(_swB.swf_stufe) : '') + '. Ändern sich Fläche, Baujahr oder Ausstattung, liest ein neuer Bericht neu ab.', knopf('eintragen', 'sachwertfaktor'))
          : zeile('Sachwertfaktor', 'folgt im Bericht', _swA + ' — der Ausschuss führt eine Tabelle, der Faktor wird im Marktbericht am vorläufigen Sachwert abgelesen (§ 21 Abs. 3), vorher gibt es keine Zahl', knopf('eintragen', 'sachwertfaktor'));
      }
      else {
        /* v1867 · Marcel: „dass der fehlt, aber auch warum und dass man den nicht
           braucht … und mit welchem Standardwert gerechnet wird". Der Bericht
           rechnet dann mit 1,0 (ohne Marktanpassung, § 7 Abs. 2 ImmoWertV). */
        var _artS = _v('objart').toUpperCase(), _mfh = /MFH|GESCH|BUERO/.test(_artS) || parseInt(_v('einheiten'), 10) >= 3;
        html += zeile('Sachwertfaktor', '1,00', st('b', 'Standard') + 'ohne Marktanpassung — ' + esc((sq && sq.hinweis) || 'Für diesen Ausschuss sind keine Sachwertfaktoren hinterlegt.')
          + (sq && sq.ausschuss ? ' <span class="oe-q" title="' + esc(sq.ausschuss) + '">(' + esc(String(sq.ausschuss).split(',')[0]) + ')</span>' : '')
          + (_mfh ? ' Für Mehrfamilienhäuser ist der Ertragswert das Verfahren, der Sachwert dient nur der Plausibilität, der Faktor wird nicht gebraucht.'
                  : ' Der vorläufige Sachwert ist damit eine Herstellungskostenrechnung, kein Marktwert.')
          + ' Eigener Ansatz möglich:', knopf('eintragen', 'sachwertfaktor'));
      }
      /* v2282 · Umrechnungskoeffizient Grundstuecksgroesse (§ 19 ImmoWertV) -
         nur bei Haeusern mit Grundstueck. Amtlich nur, wo der Ausschuss ihn
         fuehrt und er fuer diese Objektart gilt; sonst der Weg zur Quelle und
         die Moeglichkeit, ihn selbst einzutragen. */
      var uq = r.uk_flaeche_quelle, ukEigen = _v('uk_flaeche');
      var _istWhg = /ETW|WOHN/.test(_v('objart').toUpperCase());
      if (!_istWhg && uq) {
        var _ukQ = uq.quelle_url ? ' · <a href="' + esc(uq.quelle_url) + '" target="_blank" rel="noopener">Quelle</a>' : '';
        if (ukEigen) html += zeile('Umrechnung Grundstücksgröße', deEin(ukEigen, 2, 4), st('b', 'eigener Ansatz') + (uq.verfuegbar ? 'statt des Werts des Ausschusses' : 'eigene Angabe') + _ukQ, knopf('ändern', 'uk_flaeche'));
        else if (uq.verfuegbar && uq.anwendbar) {
          /* v3252 · wie bei der Näherung (v2987): hat ein Bericht den Koeffizienten angewandt, steht er da */
          var _uaB = _berV(), _uaK = _uaB && _uaB.uk_k_bauland != null && Number(_uaB.uk_k_bezug) > 0 ? Number(_uaB.uk_k_bauland) / Number(_uaB.uk_k_bezug) : null;
          var _uaHat = _uaK != null && isFinite(_uaK);
          var _uaW = _uaHat ? '× ' + _de(_uaK) : (uq.form_text === 'kein Einfluss (1,00)' ? '1,00' : 'folgt im Bericht');
          html += zeile('Umrechnung Grundstücksgröße', _uaW, st('a', uq.ebene === 'land' ? 'Landeswert' : 'Ausschuss') + '<span title="' + esc(uq.ausschuss || '') + '">' + esc(String(uq.ausschuss || '').split(',')[0]) + '</span>' + (uq.jahrgang ? ' · ' + esc(uq.jahrgang) : '') + _ukQ
            + (_uaHat ? ' — im Marktbericht vom ' + _berDatum(_uaB) + ' angewandt (Koeffizient Objekt ' + _de(_uaB.uk_k_bauland) + ' / Richtwertgrundstück ' + _de(_uaB.uk_k_bezug)
                + (_uaB.uk_bezug_qm ? ', Bezugsgröße ' + _de(_uaB.uk_bezug_qm, 0) + ' m²' : '') + ')'
                + (_uaB.uk_bw_qm ? ', angepasster Bodenwert ' + _de(_uaB.uk_bw_qm, 2) + ' €/m²' : '')
              : ' — ' + esc(uq.form_text || 'Tabelle vorhanden') + '; der Koeffizient entsteht im Bericht aus Fläche und Bezugsgröße des Richtwertgrundstücks'), '');
        }
        /* v2358 · Greift im Bericht die DealPilot-Formel, sagt der Reiter es auch. */
        /* v2987 · Marcel 27.10.2026: „DealPilot-Formel - aber wie ist der Wert? Können wir den dort hinschreiben?"
           Der Koeffizient haengt an der Bezugsgroesse der Bodenrichtwertzone, die erst der Marktbericht kennt.
           Liegt ein Bericht vor, steht hier, was er angewandt hat (Verlauf: uk_k_bauland / uk_k_bezug). */
        else if (uq.naeherung) {
          var _ukB = null; try { _ukB = window.DpWertZielbild && DpWertZielbild.bericht ? DpWertZielbild.bericht() : null; } catch (e) {}
          var _ukK = _ukB && _ukB.uk_k_bauland != null && Number(_ukB.uk_k_bezug) > 0 ? Number(_ukB.uk_k_bauland) / Number(_ukB.uk_k_bezug) : null;
          var _ukWert = _ukK != null && isFinite(_ukK) ? '× ' + _ukK.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : 'DealPilot-Formel';
          var _ukText = _ukK != null && isFinite(_ukK)
            ? 'Im Marktbericht vom ' + (function () { try { return new Date(_ukB.created_at).toLocaleDateString('de-DE'); } catch (e) { return ''; } })()
              + ' angewandt' + (_ukB.uk_bezug_qm ? ' (Bezugsgröße der Richtwertzone ' + Number(_ukB.uk_bezug_qm).toLocaleString('de-DE') + ' m²' : ' (')
              + (_ukB.uk_bw_qm ? ', angepasster Bodenwert ' + Number(_ukB.uk_bw_qm).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' €/m²' : '') + ')'
              + (_ukB.uk_quelle_art ? ' · ' + esc(_ukB.uk_quelle_art) : '') + '. '
            : 'Der Wert entsteht im Marktbericht: er braucht die Bezugsgröße der Bodenrichtwertzone. ';
          html += zeile('Umrechnung Grundstücksgröße', _ukWert, st('b', 'Näherung') + _ukText + esc(uq.naeherung_text || '') + (uq.hinweis ? ' ' + esc(uq.hinweis) : '') + _ukQ + ' Eigener Ansatz möglich:', knopf('eintragen', 'uk_flaeche'));
        }
        else html += zeile('Umrechnung Grundstücksgröße', '—', st('x', 'kein Wert') + esc(uq.hinweis || 'Für diesen Ort ist kein Umrechnungskoeffizient hinterlegt, der Bodenwert wird nicht an die Grundstücksgröße angepasst.') + _ukQ + ' Eigener Ansatz möglich:', knopf('eintragen', 'uk_flaeche'));
      }
      /* v2361 · Umrechnung nach der WGFZ (§ 16 Abs. 4 ImmoWertV): nur wo der Ausschuss
         sie fuer diese Objektart fuehrt. Ob sie greift, entscheidet die Zone (GFZ im
         Bodenrichtwert) - das sagt erst der Bericht. */
      var wq = r.wgfz_quelle, wEigen = _v('wgfz_objekt');
      if (!_istWhg && wq && wq.verfuegbar) {
        var _wQ = wq.quelle_url ? ' · <a href="' + esc(wq.quelle_url) + '" target="_blank" rel="noopener">Quelle</a>' : '';
        /* v3252 · Wert statt „Tabelle vorhanden": gerechnet → Faktor mit Kurzform
           (× Faktor WGFZ Zone → Objekt), ohne WGFZ des Objekts → „WGFZ fehlt — eintragen",
           sonst sagt die Zeile, warum der Bericht nicht umgerechnet hat. wgfz_angewandt und
           wgfz_schritt liefert der Verlauf erst ab v3252 (marktbericht api.js) — fehlen die
           Spalten (älteres mb-Image), bleibt es beim Text von vorher. */
        var _wB = _berV(), _wA = _wB ? _wB.wgfz_angewandt : null, _wS = _wB ? _wB.wgfz_schritt : null;
        var _wObjN = zahlDe(wEigen);
        var _wPasst = !!(_wA && _wA.wgfz_objekt != null && _wObjN != null && Math.abs(Number(_wA.wgfz_objekt) - _wObjN) < 0.005);
        var _wWert, _wText;
        var _wKopf = st('a', 'Ausschuss') + esc(String(wq.ausschuss || '').split(',')[0]) + (wq.seite ? ' · ' + esc(wq.seite) : '') + _wQ;
        /* v3293 · Marcel 11.11.2026: „Wir haben oft ‚WGFZ fehlt'. Können wir das ändern?"
           Ohne eingetragene WGFZ zeigt die Zeile die abgeleitete (r.wgfz_abgeleitet, dieselbe
           Rechnung wie der Bericht: Haus aus BGF und Gebäudeart, MFH aus Wohnfläche : 0,8),
           immer als „abgeleitet" mit dem Eingabeknopf. Hat der Bericht damit umgerechnet,
           steht sein Faktor da. „fehlt" bleibt nur, wo nichts abzuleiten ist (ETW, keine Fläche). */
        var _wAbl = r.wgfz_abgeleitet && r.wgfz_abgeleitet.verfuegbar ? r.wgfz_abgeleitet : null;
        if (!wEigen && _wAbl) {
          var _wAblPasst = !!(_wA && _wA.wgfz_objekt != null && Math.abs(Number(_wA.wgfz_objekt) - Number(_wAbl.wgfz)) < 0.005);
          if (_wA && _wA.verfuegbar && _wAblPasst && _wA.faktor != null) {
            _wWert = '× ' + _de(_wA.faktor) + ' WGFZ ' + _de(_wA.wgfz_zone, 2) + ' → ' + _de(_wAbl.wgfz, 2) + ' (abgeleitet)';
            _wText = ' — im Marktbericht vom ' + _berDatum(_wB) + ' angewandt' + (_wA.naeherung ? ' (Umrechnung abgeleitet aus der DealPilot-Formel)' : '')
              + ': Koeffizient Objekt ' + _de(_wA.uk_objekt) + ' / Zone ' + _de(_wA.uk_zone)
              + (_wA.bodenwert_eur_qm != null ? ', angepasster Bodenwert ' + _de(_wA.bodenwert_eur_qm, 2) + ' €/m²' : '') + '. ';
          } else {
            _wWert = 'WGFZ ' + _de(_wAbl.wgfz, 2) + ' · abgeleitet';
            _wText = ' — ';
          }
          _wText += esc(_wAbl.hinweis || _wAbl.kennung || '') + ' Eigene Angabe möglich:';
        } else if (!wEigen) {
          _wWert = 'WGFZ fehlt, eintragen';
          _wText = ' Der Ausschuss führt eine Umrechnung nach der WGFZ. Trag die WGFZ des Objekts ein (oberirdische Geschossfläche / Grundstück), sonst bleibt der Bodenwert insoweit unangepasst.'
            + (r.wgfz_abgeleitet && r.wgfz_abgeleitet.hinweis ? ' ' + esc(r.wgfz_abgeleitet.hinweis) : '');
        } else if (_wA && _wA.verfuegbar && _wPasst && _wA.faktor != null) {
          _wWert = '× ' + _de(_wA.faktor) + ' WGFZ ' + _de(_wA.wgfz_zone, 2) + ' → ' + _de(_wA.wgfz_objekt, 2);
          _wText = ' — im Marktbericht vom ' + _berDatum(_wB) + ' angewandt' + (_wA.naeherung ? ' (abgeleitet aus der DealPilot-Formel)' : '')
            + ': Koeffizient Objekt ' + _de(_wA.uk_objekt) + ' / Zone ' + _de(_wA.uk_zone)
            + (_wA.bodenwert_eur_qm != null ? ', angepasster Bodenwert ' + _de(_wA.bodenwert_eur_qm, 2) + ' €/m²' : '') + (_wA.begrenzt ? ' (begrenzt)' : '') + '.';
        } else if (_wS && !_wA) {
          _wWert = 'WGFZ ' + deEin(wEigen, 1, 2) + ' · umgerechnet';
          _wText = ' — im Marktbericht vom ' + _berDatum(_wB) + ' angewandt: ' + esc(_wS) + '.';
        } else if (_wA && !_wA.verfuegbar && _wPasst) {
          _wWert = 'WGFZ ' + deEin(wEigen, 1, 2) + ' · nicht umgerechnet';
          _wText = ' — ' + esc(_wA.hinweis || ('Der Marktbericht vom ' + _berDatum(_wB) + ' hat nicht umgerechnet (' + (_wA.grund || 'ohne Grund') + ').'));
        } else if (_wB && ('wgfz_angewandt' in _wB) && !_wA && !_wS) {
          _wWert = 'WGFZ ' + deEin(wEigen, 1, 2) + ' · nicht umgerechnet';
          _wText = ' — im Marktbericht vom ' + _berDatum(_wB) + ' keine Umrechnung: entweder nennt die Bodenrichtwertzone keine GFZ, oder der Bericht lief vor der Eingabe. Ein neuer Bericht klärt es.';
        } else {
          _wWert = 'WGFZ ' + deEin(wEigen, 1, 2);
          _wText = _wA && !_wPasst && _wA.wgfz_objekt != null
            ? ' — der Marktbericht vom ' + _berDatum(_wB) + ' rechnete mit WGFZ ' + _de(_wA.wgfz_objekt, 2) + '; ein neuer Bericht rechnet mit der eingetragenen.'
            : ' Greift, wenn die Bodenrichtwertzone eine GFZ nennt, der Faktor entsteht im Marktbericht.';
        }
        html += zeile('Umrechnung WGFZ', _wWert, _wKopf + _wText, knopf(wEigen ? 'ändern' : 'eintragen', 'wgfz_objekt'));
      }
      var gq = r.gnd_quelle === 'register' ? st('a', 'Register') : st('b', 'Anlage 1');
      /* ══ v1965 · DIE RESTNUTZUNGSDAUER MIT IHRER HERKUNFT ════════════

         Hier stand `r.rnd_jahre` ohne jede Einordnung, und dahinter die
         feste Zusage „mit N Modernisierungspunkten rechnet der Bericht
         nach Anlage 2 neu". Beides war an dieser Stelle nicht gedeckt:
         der Endpunkt hat Anlage 2 nie angewandt (siehe api.js, v1965),
         und eine 0 kam als Gedankenstrich an.

         Jetzt steht da, welcher der beiden Wege gerechnet hat:

           anlage2      das Modell der Anlage 2 aus den Punkten
           geschaetzt   Gesamtnutzungsdauer minus Alter — der RUECKFALL

         Beim Rueckfall steht auch, WARUM, denn das ist die Antwort auf
         Marcels Frage „wo muss ich die Eingaben machen": die
         Modernisierungspunkte sind der einzige Hebel. */
      var rndTxt = (r.rnd_jahre == null) ? '—' : deNum(Math.round(r.rnd_jahre), 0);   /* v2483 · ganze Jahre wie Mieterliste, Wertpotenzial und PDFs */
      var rndQ = r.rnd_quelle === 'anlage2' ? st('a', 'Anlage 2')
              : r.rnd_quelle === 'geschaetzt' ? st('b', 'geschätzt') : '';
      var rndSatz = r.rnd_hinweis ? esc(r.rnd_hinweis)
              : 'Restnutzungsdauer aus Baujahr und Modernisierungspunkten (Anlage 2 ImmoWertV).';
      html += zeile('GND / RND', (r.gnd_jahre || '—') + ' / ' + rndTxt + ' J.',
        gq + 'Gesamtnutzungsdauer ' + (r.gnd_quelle === 'register' ? 'aus dem Modell des Ausschusses' : 'nach Anlage 1 ImmoWertV')
        + ' · ' + rndQ + rndSatz, '');
      var bpi = r.baupreisindex;
      if (bpi && bpi.wert) html += zeile('Baupreisindex', deNum(bpi.wert, 2), st('b', 'Konstante') + '2010 → ' + esc(bpi.stichtag || '') + ' · noch nicht je Ausschuss (Backlog B1)', '');
    }
    html += mpZeile;
    html += RND_HINWEIS + LEGENDE;   /* v1967 + v1865 */
    kachelnSetzen(box, html);   /* v3237 · Kacheln oben, die Zeilen unverändert unter „Genau ansehen" */
    /* v3252 · der Verlauf lädt unabhängig (wert-zielbild.js). War er beim Zeichnen noch nicht da,
       einmal nachziehen, sobald er es ist — nur wenn danach wirklich ein Bericht vorliegt (keine Schleife). */
    if (!_berV() && !_berNachladen && window.DpWertZielbild && typeof DpWertZielbild.laden === 'function') {
      _berNachladen = true;
      try { DpWertZielbild.laden().then(function () { _berNachladen = false; if (lauf === _autoLauf && _berV()) automatik(); }, function () { _berNachladen = false; }); } catch (e) { _berNachladen = false; }
    }
    /* v1855 · was der Anfragen-Block wissen muss: fehlt der Zins, fehlt der Faktor? */
    /* v1865 · Stufe D ist der gesetzliche Auffangwert (§ 256 BewG) — ein Wert,
       aber keiner aus dem Register. Der Anfragen-Block muss das wissen, sonst
       nennt er eine Quelle, die der Bericht gar nicht benutzt (Parkstr. 9, MFH). */
    /* v2401 · Stufe N (DealPilot-Formel) ist wie D kein Satz des Ausschusses - der Anfragen-Block bleibt offen. */
    _leiste = { zins: !!(r && r.verfuegbar && r.stufe && ['D', 'E', 'N'].indexOf(r.stufe) < 0), zinsStufe: (r && r.stufe) || null,
                zinsGrund: (r && (r.quelle || r.grund)) || null,
                swf: !!(r && r.sachwertfaktor_quelle && r.sachwertfaktor_quelle.verfuegbar),
                ausschuss: (r && (r.ausschuss || r.quelle)) || null, swfHinweis: (r && r.sachwertfaktor_quelle && r.sachwertfaktor_quelle.hinweis) || null };
    quellen();
  }

  /* ═══ Quellen und Anfragen ═══════════════════════════════════════════
     Marcel: „für die Sachwertfaktoren und Liegenschaftszinsen … auch dort
     diese Unterlagenanfrage … und dann geben wir dann auch die Quelle an …
     die passende Seite, gleich die Verlinkung … oder halt das PDF direkt."
     Quelle ist das Register (/marktbericht/quellen?plz=): je Kennzahl der
     Ausschuss, der Jahrgang und der Link — oder „fehlt" mit dem Weg. */
  var _leiste = null, _quellenLauf = 0;
  /* v5810a · amtlicher Zins des letzten Marktberichts (Stufe A bis C), sonst null */
  function _zinsAusBericht() {
    try {
      var d = window.DpWertZielbild && typeof DpWertZielbild.daten === 'function' ? DpWertZielbild.daten() : null;
      var e = d && d.wert && d.wert.ertragswert;
      return (e && /^[ABC]$/.test(String(e.lzs_stufe || '')) && Number(e.lzs_pct) > 0) ? e : null;
    } catch (x) { return null; }
  }
  async function quellen() {
    var box = $('oe-quellen'), hint = $('oe-anfragen-hint'); if (!box) return;
    var plz = _v('plz');
    if (!plz) { box.innerHTML = ''; if (hint) hint.textContent = ''; return; }
    var lauf = ++_quellenLauf;
    var q = await api('/marktbericht/quellen?plz=' + encodeURIComponent(plz));
    if (lauf !== _quellenLauf) return;
    var NAME = { lzs: 'Liegenschaftszins', liegenschaftszins: 'Liegenschaftszins', swf: 'Sachwertfaktor', sachwertfaktor: 'Sachwertfaktor', brw: 'Bodenrichtwert', bodenrichtwert: 'Bodenrichtwert', vergleichsfaktor: 'Vergleichsfaktor', gnd: 'Gesamtnutzungsdauer' };
    var zeilen = [];
    /* Nur die drei Kennzahlen, die der Bericht rechnet — Erbbau-Koeffizienten,
       Preisentwicklung und Durchschnittspreise bleiben im Register, nicht hier. */
    var relevant = function (e) { var k = String(e.kennzahl || '') + ' ' + String(e.name || ''); return /liegenschaft|lzs|sachwert|swf|bodenricht/i.test(k); };
    var hinterlegt = ((q && q.hinterlegt) || []).filter(relevant), fehlt = ((q && q.fehlt) || []).filter(relevant);
    /* v1858a · Parkstr. 9: zweimal „Sachwertfaktor" (zwei Tabellen desselben
       Ausschusses) — je Kennzahl eine Zeile, die erste gewinnt. */
    (function () { var gesehen = {}; hinterlegt = hinterlegt.filter(function (e) { var n = NAME[e.kennzahl] || e.name || e.kennzahl; if (gesehen[n]) return false; gesehen[n] = true; return true; }); })();
    var kurz = function (s) { return String(s || '').replace(/^Der Gutachterausschuss für Grundstückswerte /, 'GAA ').split(',')[0]; };
    /* v1869 · Marcel (Parkstr. 9): „den brauchen wir ja nicht … dann könnten wir
       es auch rausnehmen." Für Mehrfamilien- und Gewerbeobjekte ist der
       Ertragswert das Verfahren — der Sachwertfaktor ist dort keine Lücke,
       also keine Zeile und keine Anfrage. Die Leiste oben erklärt den Standard. */
    var _artQ = _v('objart').toUpperCase();
    var swfRelevant = !(/MFH|GESCH|BUERO|HOTEL|GEW/.test(_artQ) || parseInt(_v('einheiten'), 10) >= 3);
    if (!swfRelevant) {
      var _ohneSwf = function (e) { return !/sachwert|swf/i.test(String(e.kennzahl) + String(e.name)); };
      hinterlegt = hinterlegt.filter(_ohneSwf); fehlt = fehlt.filter(_ohneSwf);
    }
    /* v2994 · EIGENE ANGABEN ZAEHLEN. Marcel 27.10.2026 (Hermannstr. 9, Huellhorst): Sachwertfaktor
       1,15 und Zins 2,56 % selbst eingetragen, trotzdem rot „fehlt eine amtliche Kennzahl" und beim Zins
       „der Bericht nimmt den gesetzlichen Auffangwert (Stufe E)" - Stufe E ist die eigene Angabe. Mit
       eigener Angabe rechnet der Bericht damit; die Zeile sagt das, ohne Rot und ohne Anfrage-Pflicht. */
    var _zahlEigen = function (id) { var t = String(_v(id) || '').trim().replace(',', '.'); var n = parseFloat(t); return t && isFinite(n) && n > 0 ? n : null; };
    var eigenSwf = _zahlEigen('sachwertfaktor'), eigenLzs = _zahlEigen('lzs_pct');
    var zinsEigen = !!(_leiste && _leiste.zinsStufe === 'E') || eigenLzs != null;
    var _de = function (n, d) { return String(Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ','); };
    var swfOhneArt = swfRelevant && _leiste && !_leiste.swf;
    /* v1858c · steht der Sachwertfaktor schon in „fehlt" (Register führt
       keinen), kommt keine zweite Zeile dazu — Parkstr. 9 hatte zwei. */
    if (fehlt.some(function (e) { return /sachwert|swf/i.test(String(e.kennzahl) + String(e.name)); })) swfOhneArt = false;
    hinterlegt.forEach(function (e) {
      var istSwf = /sachwert|swf/i.test(String(e.kennzahl) + e.name);
      var link = e.quelle_url ? '<a href="' + esc(e.quelle_url) + '" target="_blank" rel="noopener">' + (/\.pdf(\?|$)/i.test(e.quelle_url) ? 'Bericht (PDF)' : 'Quelle öffnen') + '</a>' : '<span class="oe-leer">kein Link hinterlegt</span>';
      var text = esc(kurz(e.ausschuss || q.ausschuss)) + (e.jahrgang || e.berichtsjahr ? ' · ' + esc(e.jahrgang || e.berichtsjahr) : '') + (e.gebiet ? ' · ' + esc(e.gebiet) : '');
      /* Faktor hinterlegt, aber nicht für diese Objektart (Lippe: nur EZFH) — EINE Zeile, nicht zwei */
      if (istSwf && swfOhneArt) { text += ' · <span title="' + esc(_leiste.swfHinweis || '') + '">nicht für diese Objektart</span>'
        + (eigenSwf != null ? ' · deine eigene Angabe ' + _de(eigenSwf, 2) + ' gilt' : ''); swfOhneArt = false; }
      /* v1865 · dasselbe für den Zins: Register führt ihn, aber nicht für diese
         Objektart (Minden-Lübbecke: ETW, EFH, ZFH — kein MFH) — der Bericht
         rechnet dann mit dem Auffangwert. Die Zeile sagt das, statt „hinterlegt". */
      var istZins = /liegenschaft|lzs/i.test(String(e.kennzahl) + e.name);
      if (istZins && zinsEigen) {
        text += ' · deine eigene Angabe' + (eigenLzs != null ? ' ' + _de(eigenLzs, 2) + ' %' : '') + ' gilt (Stufe E)';
      } else if (istZins && _leiste && !_leiste.zins && _leiste.zinsStufe && _zinsAusBericht()) {
        /* v5810a · Testreihe A 03.12.2026, Hamburg MFH: die Vorschau (/wertparameter/zinssatz) kennt weder Lage noch
           Stadtteil und fiel auf Stufe D, der Stufe-3-Bericht rechnete amtlich (2,46 %, Stufe A). Die Zeile sagte trotzdem
           „nicht für die Objektart MFH, Auffangwert“. Liegt ein Bericht mit amtlichem Zins vor, gilt er. */
        var _zb = _zinsAusBericht();
        text += ' · im Marktbericht amtlich gerechnet: ' + _de(_zb.lzs_pct, 2) + ' % (Stufe ' + esc(_zb.lzs_stufe) + ')';
      } else if (istZins && _leiste && !_leiste.zins && _leiste.zinsStufe) {
        text += ' · <span title="' + esc(_leiste.zinsGrund || '') + '">nicht für die Objektart ' + esc(_v('objart').toUpperCase() || '?')
              + ' — der Bericht nimmt ' + (_leiste.zinsStufe === 'N' ? 'die DealPilot-Formel (Stufe N)' : 'den gesetzlichen Auffangwert (Stufe ' + esc(_leiste.zinsStufe) + ')') + '</span>';
      }
      zeilen.push('<div class="oe-qz' + ((istSwf && /nicht für diese Objektart/.test(text) && eigenSwf == null) || (istZins && /Auffangwert|DealPilot-Formel/.test(text) && !zinsEigen) ? ' fehlt' : '') + '"><b>' + esc(NAME[e.kennzahl] || e.name || e.kennzahl) + '</b><span title="' + esc(e.ausschuss || q.ausschuss || '') + '">' + text + '</span>' + link + '</div>');
    });
    fehlt.forEach(function (e) {
      var _eSwf = /sachwert|swf/i.test(String(e.kennzahl) + String(e.name)), _eZins = /liegenschaft|lzs/i.test(String(e.kennzahl) + String(e.name));
      if ((_eSwf && eigenSwf != null) || (_eZins && zinsEigen)) {
        zeilen.push('<div class="oe-qz"><b>' + esc(NAME[e.kennzahl] || e.name || e.kennzahl) + '</b><span>nicht im Register, deine eigene Angabe'
          + (_eSwf ? ' ' + _de(eigenSwf, 2) : (eigenLzs != null ? ' ' + _de(eigenLzs, 2) + ' %' : '')) + ' gilt (Stufe E)</span></div>');
        return;
      }
      zeilen.push('<div class="oe-qz fehlt"><b>' + esc(NAME[e.kennzahl] || e.name || e.kennzahl) + '</b><span>nicht im Register — ' + esc(kurz(q && q.ausschuss) || 'Gutachterausschuss') + ' anfragen oder dem Grundstücksmarktbericht entnehmen</span><button type="button" class="oe-btn" data-oe-amt="gutachterausschuss">anfragen</button></div>');
    });
    if (swfOhneArt && eigenSwf != null) {
      zeilen.push('<div class="oe-qz"><b>Sachwertfaktor</b><span title="' + esc(_leiste.swfHinweis || '') + '">für diese Objektart nicht abgeleitet, deine eigene Angabe ' + _de(eigenSwf, 2) + ' gilt (Stufe E)</span></div>');
    } else if (swfOhneArt) {
      zeilen.push('<div class="oe-qz fehlt"><b>Sachwertfaktor</b><span title="' + esc(_leiste.swfHinweis || '') + '">für diese Objektart nicht abgeleitet — ' + esc(kurz(_leiste.ausschuss || (q && q.ausschuss)) || 'Gutachterausschuss') + ' anfragen</span><button type="button" class="oe-btn" data-oe-amt="gutachterausschuss">anfragen</button></div>');
    }
    if (zeilen.some(function (z) { return /fehlt/.test(z); })) zeilen.push('<div class="oe-qz"><b></b><span class="oe-q">Unterlagen und Grundstücksmarktbericht anfragen:</span><button type="button" class="oe-btn" data-oe-amt="gutachterausschuss">beim Amt anfragen</button></div>');
    var _fehltOhneEigen = fehlt.filter(function (e) { var k = String(e.kennzahl) + String(e.name); return !((/sachwert|swf/i.test(k) && eigenSwf != null) || (/liegenschaft|lzs/i.test(k) && zinsEigen)); });
    var brauchtAnfrage = _fehltOhneEigen.length > 0 || (_leiste && ((!_leiste.zins && !zinsEigen) || (swfRelevant && !_leiste.swf && eigenSwf == null)));
    var mitEigen = zinsEigen || (swfRelevant && eigenSwf != null && !(_leiste && _leiste.swf));
    if (hint) hint.innerHTML = brauchtAnfrage
      ? st('x', 'nötig') + 'Für dieses Objekt fehlt eine amtliche Kennzahl, Quelle unten, Anfrage mit einem Klick.'
      : (mitEigen ? st('a', 'vollständig') + 'Alle Kennzahlen liegen vor, teils aus dem Register' + (q && q.ausschuss ? ' (' + esc(q.ausschuss) + ')' : '') + ', teils als deine eigene Angabe (Stufe E).'
      : (q && q.ausschuss ? st('a', 'vollständig') + 'Alle Kennzahlen liegen im Register (' + esc(q.ausschuss) + ').' : ''));
    box.innerHTML = zeilen.join('');
    box.style.display = zeilen.length ? '' : 'none';
  }

  /* „abweichend eintragen": Ebene 3 öffnen und das Feld zeigen */
  function abweichend(feld) {
    var el = $(feld); if (!el) return;
    /* v3073 · liegt das Feld über dem gewählten Detailgrad (Gewerke ab
       Fortgeschritten, Sach- und Ertragswert ab Experte), will der Nutzer
       genau dorthin: der Detailgrad folgt dem Klick (ersetzt v1852/v1854:
       Eingabetiefe und Haken „weitere Objektdetails"). */
    if (window.DpDetailgrad) { try { DpDetailgrad.feldZeigen(el); } catch (e) {} }
    var card = document.querySelector('.card[data-collapsible="wm-obj"]');
    if (card && card.contains(el)) {
      if (card.classList.contains('v212-collapsed')) { var t = card.querySelector('.v212-collapse-toggle'); if (t) t.click(); }
    }
    /* Reiterwechsel, wenn das Feld woanders liegt (Kaufpreis, Miete) */
    var sec = el.closest('.sec');
    if (sec && !sec.classList.contains('active')) { var tab = document.querySelector('[data-target-sec="' + sec.id + '"]'); if (tab) tab.click(); }
    setTimeout(function () { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus(); } catch (e) {} }, 120);
  }

  /* ═══ Was jede Stufe braucht ═════════════════════════════════════════
     Dieselbe Staffel wie tools/objekt-vollstaendigkeit.mjs (dort als Lauf
     über alle Objekte, hier je Feld am Bildschirm). Ändert sich eine Seite,
     muss die andere nachziehen — beide nennen die Quelle:
       Stufe 1  Adresse, Objektart, Wohnfläche, Baujahr
       Stufe 2  dazu Kaufpreis und Nettokaltmiete
       Stufe 3  dazu Grundstück, Bodenrichtwert, Zustand, Standardstufe,
                MEA bei ETW, Einheiten bei MFH, BGF + NHK-Typ bei Häusern */
  var FELDNAMEN = { plz: 'PLZ', ort: 'Ort', str: 'Straße', objart: 'Objektart', wfl: 'Wohnfläche', baujahr: 'Baujahr',
    kp: 'Kaufpreis (Reiter Investition)', nkm: 'Nettokaltmiete (Reiter Miete)', gsfl: 'Grundstücksfläche', brw: 'Bodenrichtwert',
    ds2_zustand: 'Zustand', ds2_energie: 'Energieklasse', standardstufe: 'Standardstufe', zimmer: 'Zimmer', etage: 'Etage',
    mea: 'Miteigentumsanteil', einheiten: 'Wohneinheiten', nutzungsart: 'Nutzungsart',
    bgf: 'Bruttogrundfläche', nhk_haus: 'Hausform (NHK)', nhk_geschosse: 'Geschosse und Unterkellerung', nhk_dach: 'Dachausbildung',
    garagen_bgf_qm: 'Garage · Bruttogrundfläche', garagen_stufe: 'Garage · Standardstufe', garagen_baujahr: 'Garage · Baujahr' };   /* v3043 */
  /* v1854 · Marcel: „bei der Stufe 2, dass da alle wichtigen Felder rot
     markiert sind und dann halt bei der Stufe 3 auch" — Stufe 2 nimmt die
     Felder, die die erweiterte Indikation rechnet (Zustand, Energie,
     Standardstufe → Qualitätsfaktor, Zimmer, Etage bei ETW, Einheiten bei
     MFH), Stufe 3 dazu alles, was Sach- und Ertragswert brauchen —
     einschließlich der Felder im Block „Sach- und Ertragswert". */
  /* v1862 · `artOpt`/`garOpt`: die geführte Eingabe kennt Art und Garagen
     schon aus dem Gespräch, bevor sie im Formular stehen. */
  function pflichtFuer(stufe, artOpt, garOpt) {
    var art = String(artOpt || _v('objart')).toUpperCase();
    /* v2245 · Unbebautes Grundstueck: kein Gebaeude, also weder Wohnflaeche
       noch Baujahr. Der Wert ist der Bodenwert - Pflicht sind Lage,
       Grundstuecksflaeche und (ab Stufe 2) der Bodenrichtwert. Marcel am
       15.10.2026: „nur angezeigt, wenn wir es auch wirklich brauchen". */
    if (art === 'GRST') {
      var g = ['plz', 'ort', 'str', 'objart', 'gsfl'];
      if (stufe >= 2) g = g.concat(['kp', 'brw']);
      return g;
    }
    var l = ['plz', 'ort', 'str', 'objart', 'wfl', 'baujahr'];
    if (stufe >= 2) {
      l = l.concat(['kp', 'nkm', 'ds2_zustand', 'ds2_energie', 'standardstufe']);
      if (art !== 'MFH') l.push('zimmer');   /* v2557: beim MFH blendet objektart-felder.js Zimmer aus - kein Pflichtfeld, das man nicht sieht */
      if (art === 'ETW') l.push('etage');
      if (art === 'MFH') l.push('einheiten');
    }
    if (stufe >= 3) {
      /* v1857 · am Rechenkern gemessen (CrossCheckService / nhk2010):
         - ETW: Sachwert braucht BGF der Wohnung UND Standardstufe — die BGF
           wird bei Wohnungen NICHT aus der Wohnfläche genähert (Z. 650 ff.);
         - Haus: NHK-Typ (Hausform · Geschosse · Dach) + Standardstufe, BGF
           sonst Näherung aus der Wohnfläche („nicht verlässlich");
         - MFH: Einheiten (NHK-Typ daraus) + Standardstufe;
         - Bodenwert: Grundstück + Bodenrichtwert, bei ETW der MEA — sonst
           „Sachwert OHNE Bodenwert";
         - Ertragswert: Miete, Baujahr (RND), Nutzungsart.
         Alles Weitere im Block verfeinert nur (Anlage-3-Ansätze als Rückfall). */
      l = l.concat(['nutzungsart', 'gsfl', 'brw', 'bgf']);
      if (art === 'ETW') l.push('mea');
      if (/^(EFH|ZFH|DHH|RH)$/.test(art)) l = l.concat(['nhk_haus', 'nhk_geschosse', 'nhk_dach']);
      var gar = parseFloat(String(garOpt != null && garOpt !== '' ? garOpt : _v('garagen')).replace(',', '.'));
      if (gar > 0) l = l.concat(['garagen_bgf_qm', 'garagen_stufe']);
    }
    return l;
  }
  /* v1857 · Die Felder des Stufe-3-Blocks, die NICHT Pflicht sind, tragen
     ein „optional"-Schild — Marcel: „Diese Angaben müssen doch auch alle
     gemacht werden?" Nein: ohne sie rechnet der Bericht mit den Ansätzen
     der Anlage 3; sie verfeinern. Das steht jetzt dran, statt dass ein
     fehlender Rahmen wie ein Fehler wirkt. */
  function optionalMarkieren() {
    var e3 = document.querySelector('.card[data-collapsible="wm-obj"]'); if (!e3) return;   /* v3073: Karte Sach- und Ertragswert (Experte) */
    var pflicht = pflichtFuer(3);
    e3.querySelectorAll('.f').forEach(function (f) {
      var el = f.querySelector('input,select'); if (!el || !el.id) return;
      var lab = f.querySelector('label'); if (!lab) return;
      var alt = lab.querySelector('.oe-opt'); if (alt) alt.remove();
      if (pflicht.indexOf(el.id) < 0) { var s = document.createElement('span'); s.className = 'oe-opt'; s.textContent = 'optional'; s.title = 'Verfeinert den Bericht, ohne Angabe gilt der Ansatz der Anlage 3 ImmoWertV bzw. kein Zuschlag.'; lab.appendChild(s); }
    });
  }
  function fehltFuer(stufe) { return pflichtFuer(stufe).filter(function (id) { return !_v(id); }); }

  function fehlendeZeigen(stufe, liste) {
    var box = $('oe-fehlt'); if (!box) return;
    if (!liste.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.innerHTML = '<b>Für Stufe ' + stufe + ' fehlt noch:</b> '
      + liste.map(function (id) { return '<span class="oe-chip" data-oe-feld="' + id + '">' + esc(FELDNAMEN[id] || id) + '</span>'; }).join('')
      + '<div class="hint" style="margin:6px 0 0">Klick auf einen Eintrag springt zum Feld. Die Stufe lässt sich erst abrufen, wenn alles da ist, der Bericht rechnet nie halb.</div>';
    box.style.display = '';
  }

  /* ═══ Stufe = Detailgrad (v3073) ═══════════════════════════════════════
     Bis v3072 stand hier die Eingabetiefe 1/2/3 (Merker je
     Nutzer) und der Haken „weitere Objektdetails". Marcel 02.11.2026: EIN
     Schalter Einsteiger · Fortgeschritten · Experte, gemerkt je Objekt,
     gekoppelt an die Stufe des Marktberichts — js/detailgrad.js. Was
     sichtbar ist, entscheidet dort die Zuordnung; hier bleiben nur die
     Pflichtfelder der Stufe (pflichtFuer) und ihre Markierung. */
  function dgStufe() { try { return window.DpDetailgrad ? DpDetailgrad.stufe() : 3; } catch (e) { return 3; } }
  var DG_NAMEN = { 1: 'Einsteiger', 2: 'Fortgeschritten', 3: 'Experte' };
  /* v3078 · Marcel 02.11.2026: „können wir das trennen und es je nach Wahl
     freigeben?" Die Marktbericht-Stufe (Pillen 1-2-3 auf der Kachel
     DealPilot, Zeilen „Marktbericht abrufen") ist eine EIGENE Wahl und
     ändert den Detailgrad nicht mehr. Der Detailgrad (Einstellungen) gibt
     frei, bis wohin gewählt werden kann: Einsteiger 1, Fortgeschritten
     1–2, Experte 1–3. Darüber: gesperrt, mit dem Weg in die Einstellungen.
     Ohne eigene Wahl gilt die höchste freigegebene Stufe. */
  var _mbWahl = null;
  function mbWahl() { var z = dgStufe(); return Math.min(_mbWahl || z, z); }
  function mbWaehlen(s) {
    if (!(s >= 1 && s <= dgStufe())) return false;
    _mbWahl = s;
    try { zielAnwenden(); } catch (e) {}
    try { stufen(); } catch (e) {}
    try { preflightPillen(); } catch (e) {}
    try { fehlZeileSetzen(s); } catch (e) {}
    return true;
  }
  function gesperrtSatz(s) {
    return 'Stufe ' + s + ' ist ab dem Detailgrad ' + DG_NAMEN[s] + ' freigegeben.';
  }
  /* Klick auf eine freigegebene Pille. Capture: die Pille liegt in der
     Kachel (label), die sonst mit an- oder abgewählt würde. */
  document.addEventListener('click', function (e) {
    var p = e.target && e.target.closest ? e.target.closest('[data-oe-mb]') : null;
    if (!p) return;
    e.preventDefault(); e.stopPropagation();
    mbWaehlen(parseInt(p.getAttribute('data-oe-mb'), 10));
  }, true);
  /* v2001 · Marcel: „wenn ich oben mit den kleinen Kreisen wechsle, dann
     steht immer noch: fuer Stufe 3 fehlt noch." Gemessen: `_fehlStufe`
     wurde NUR in stufeAbrufen() gesetzt - die Zeile unten zeigte die
     zuletzt ABGERUFENE Stufe, nicht die gewaehlte. Jetzt folgt sie der
     Wahl. Die Eingabetiefe selbst bleibt ein Merker je NUTZER (siehe
     oben) - verwirrend war nicht die gemerkte Tiefe, sondern dass die
     Zeile ihr nicht folgte. */
  function zielAnwenden() {
    var z = dgStufe();
    /* v1866 · im Reiter Objekt nur noch der Stand; gewählt wird oben (Pre-Flight) */
    var stat = $('oe-ziel-status');
    if (stat) {
      /* v3078 · Detailgrad und gewählte Marktbericht-Stufe getrennt */
      var w = mbWahl(), fz = fehltFuer(w).length;
      stat.innerHTML = '<b>' + DG_NAMEN[z] + '</b> · Marktbericht Stufe ' + w + ' ' + (fz ? st('x', fz + ' fehlt') + '<span class="oe-q">„' + fz + ' fehlt" in der Zeile unten zeigt die Felder.</span>' : st('a', 'bereit'));
    }
    var hint = $('oe-ziel-hint');
    /* v1868 · ein Satz je Stufe — Marcel: „ein bisschen schmaler, dass wir alles draufkriegen" */
    if (hint) hint.textContent = z === 1 ? 'Einsteiger: die wichtigsten Felder je Reiter, der Rest rechnet mit Vorgaben. Dazu Marktbericht Stufe 1 (Marktpreisindikation).'
      : z === 2 ? 'Fortgeschritten: dazu Gewerke, Sanierung, Mietvertrag, Darlehen II, wirtschaftlicher Übergang und Erbbaurecht. Dazu Marktbericht Stufe 2 (erweiterte Indikation).'
      : 'Experte: alle Felder, dazu Zielbild, Bauteile und Sach- und Ertragswert. Dazu Marktbericht Stufe 3 (Wertermittlung nach ImmoWertV).';
    /* v3073 · Ausblenden ist Sache von detailgrad.js (das alte Stufen-Attribut und
       der Haken „weitere Objektdetails" sind ausgebaut). Der Block Sach- und
       Ertragswert wird beim Wechsel auf Experte aufgeklappt (Listener
       dp:detailgrad unten). Ausgeblendet heisst nur Anzeige: die Felder
       behalten ihre Werte und rechnen weiter. */
    /* ══ v1967 · ALLE Stufe-3-Bereiche, nicht nur der erste ════════════

       Hier stand `querySelector` — SINGULAR. Der Mechanismus war gebaut,
       deckte aber genau ein Element ab, und ein zweites Element mit
       demselben Attribut waere lautlos sichtbar geblieben.

       Marcel am 08.10.2026: „wenn wir natuerlich einfache Stufe haben,
       Stufe 1 oder Stufe 2, dann brauchen wir das ja gar nicht angeben,
       ne?" — richtig. Die Leiste zeigt Bodenrichtwert,
       Liegenschaftszins, Sachwertfaktor, GND/RND und Baupreisindex;
       alles davon braucht erst die Wertermittlung nach ImmoWertV. Kein
       einziges dieser Felder steht in pflichtFuer(1) oder
       pflichtFuer(2) — `brw` kommt erst bei `stufe >= 3` dazu. */
    /* Pflichtfelder markieren: nur die der Zielstufe, nur solange leer.
       v1852b: die Stylesheet-Regel kam am Eingabefeld nicht an (gemessen:
       Rahmen blieb var(--border), auch der Schatten fehlte — eine
       staerkere Regel gewinnt). Inline mit !important schlaegt alles,
       und beim Loeschen wird es wieder entfernt. */
    document.querySelectorAll('.f.oe-pflicht-fehlt').forEach(function (f) {
      f.classList.remove('oe-pflicht-fehlt');
      f.querySelectorAll('input,select').forEach(function (el) { el.style.removeProperty('border-color'); el.style.removeProperty('box-shadow'); });
    });
    /* v1978: die Hebel-Markierung MIT abräumen — sonst bleibt der Rahmen
       stehen, wenn jemand das Feld gerade gefüllt hat. Gemessen am
       Vorgänger: `oe-pflicht-fehlt` wurde abgeräumt, eine zweite Klasse
       hätte überlebt. */
    document.querySelectorAll('.oe-hebel-leer').forEach(function (f) {
      f.classList.remove('oe-hebel-leer');
      f.querySelectorAll('input,select').forEach(function (el) { el.style.removeProperty('border-color'); el.style.removeProperty('box-shadow'); });
    });
    /* ══ v1978 · DIE LEEREN MODERNISIERUNGSFELDER WERDEN MITMARKIERT ════

       Marcel am 08.10.2026: „wenn wir Sachen haben, die noch fehlen, dann
       kann man ja draufklicken. Da wäre es gut, wenn du auch so eine rote
       Umrahmung um das Feld setzt. Die, die du jetzt gemacht hast, kann
       man nicht richtig erkennen."

       Die acht Gewerke-Felder sind seit v1972 als Chips verlinkt, das
       ZIELFELD selbst blieb aber unmarkiert — wer hinsprang, landete auf
       einem Feld wie jedem anderen.

       Markiert wird mit DERSELBEN Farbe und demselben Schatten wie die
       Pflichtfelder (`#B8625C`), nicht mit einer zweiten. Zwei Rottöne
       für dieselbe Aussage wären genau die Verwirrung, die hier gerade
       behoben wird.

       > SIE ZÄHLEN NICHT ALS PFLICHT. `fehltFuer()` bleibt unberührt, die
       > Stufen-Leiste sagt weiter „bereit". Marcels Entscheidung vom
       > 08.10.2026 war ausdrücklich, dass ohne Modernisierungspunkte
       > trotzdem ein Bericht entsteht — nur mit der Schätzung statt
       > Anlage 2. Ein roter Rahmen zeigt den Hebel, er sperrt nicht.

       Deshalb eine eigene Klasse `oe-hebel-leer` statt
       `oe-pflicht-fehlt`: die Optik ist dieselbe, die BEDEUTUNG nicht,
       und beim Aufräumen darf das eine nicht das andere mitnehmen. */
    fehltFuer(z).forEach(function (id) {
      var el = $(id); var f = el && el.closest('.f'); if (!f) return;
      f.classList.add('oe-pflicht-fehlt');
      el.style.setProperty('border-color', '#B8625C', 'important');
      el.style.setProperty('box-shadow', '0 0 0 2px rgba(184,98,92,.18)', 'important');
    });
    if (z >= 3) {
      MOD_FELDER.forEach(function (mf) {
        if (_v(mf[0])) return;
        var el = $(mf[0]); if (!el) return;
        var f = el.closest('.f') || el.closest('td') || el.parentElement;
        if (f) f.classList.add('oe-hebel-leer');
        el.style.setProperty('border-color', '#B8625C', 'important');
        el.style.setProperty('box-shadow', '0 0 0 2px rgba(184,98,92,.18)', 'important');
      });
    }
    optionalMarkieren();
    preflightPillen();
  }

  /* ═══ Stufen-Knöpfe: Kontingent UND Vollständigkeit ══════════════════ */
  var _kont = null;
  async function stufen() {
    var box = $('oe-stufen'); if (!box) return;
    if (!_kont) _kont = await api('/ai/credits');
    var arten = (_kont && _kont.arten) || {};
    var rest = function (art) { var a = arten[art]; return (a && typeof a.rest === 'number') ? a.rest : null; };
    var konto = { 1: rest('mpi'), 2: rest('mpi_plus'), 3: rest('wev') };
    /* v1855 · drei Kacheln unten in der Karte „Marktbericht abrufen" */
    var kacheln = {
      /* v3213 · W-13: „kurz" steht sichtbar unter der Kachel (bis v3212 nur im title) */
      1: { name: 'Einsteiger · Stufe 1', kurz: 'Marktwert, Spanne und Lage aus Adresse, Fläche und Baujahr', sub: 'Marktpreisindikation aus Adresse, Objektart, Fläche und Baujahr, Marktwert, Spanne, Lage-Scores.', art: 'Marktpreisindikation' },
      2: { name: 'Fortgeschritten · Stufe 2', kurz: 'Dazu Rendite und Abschlag zum Markt aus Kaufpreis, Miete und Zustand', sub: 'Erweiterte Indikation: dazu Kaufpreis, Miete, Zustand, Energie und Ausstattung, mit Rendite und Abschlag zum Markt.', art: 'erweiterte Indikation' },
      3: { name: 'Experte · Stufe 3', kurz: 'Boden-, Ertrags- und Sachwert nach ImmoWertV mit amtlichen Werten', sub: 'Wertermittlung nach ImmoWertV: Boden-, Ertrags- und Sachwert mit amtlichem Zins und Sachwertfaktor, Quellennachweis.', art: 'Wertermittlung' }
    };
    /* v5270f4 · selbst genutzt (Eigennutzer-Modus, body.eig-obj): Stufe 2 ohne Rendite. Beide Fassungen stehen im HTML,
       eigennutzer-app.js blendet per Klasse um, damit ein Wechsel des Modus ohne neues Zeichnen stimmt. */
    kacheln[2].kurzEig = 'Dazu der Abschlag zum Markt aus Kaufpreis, Zustand und Ausstattung';
    if (document.body && document.body.classList.contains('eig-obj')) kacheln[2].sub = 'Erweiterte Indikation: dazu Kaufpreis, Zustand, Energie und Ausstattung, mit dem Abschlag zum Markt.';
    var ab = { 2: 'ab Investor', 3: 'ab Pro' };
    var z = dgStufe(), w = mbWahl();
    /* v1858 · Marcel: „nicht so viel Weiß … in der gleichen Größe wie oben
       auch das Feld Bodenrichtwert … den Button an die Seite." Drei Zeilen
       im Raster der Leiste statt drei Kacheln. */
    box.innerHTML = '<div class="oe-auto oe-abruf-zeilen">' + [1, 2, 3].map(function (s) {
      var fehlt = fehltFuer(s).length, r = konto[s], k = kacheln[s];
      var aus = r === 0;
      /* v3073 · Marcel 02.11.2026: die Wertermittlung (Stufe 3) gibt es nur
         im Detailgrad Experte. Darunter ist sie nicht wählbar — die Zeile
         sagt, wohin man schalten muss. Am Abruf und am Kontingent ändert
         sich nichts. */
      /* v3078 · jede Stufe über dem Detailgrad ist gesperrt; freigeschaltet
         wird in den Einstellungen, nicht hier */
      /* v3079 · Marcel: „wenn wir Einsteiger ausgewählt haben, gibt es halt nur
         die Stufe und fertig" — Stufen über dem Detailgrad erscheinen nicht. */
      if (s > z) return '';
      var title = aus ? ('Kontingent aufgebraucht — ' + (ab[s] || '')) : 'abrufen';
      /* v1868 · kompakt: Name, frei, Pille — der Satz dazu steckt im Tooltip */
      return '<div class="oe-row' + (s === w ? ' on' : '') + '" data-oe-zeile="' + s + '" role="button" tabindex="0" aria-pressed="' + (s === w) + '" title="' + esc(k.sub) + (aus && ab[s] ? ' · ' + ab[s] : '') + (fehlt ? ' · Klick zeigt die fehlenden Felder' : '') + '">'
        + '<span class="oe-k">' + k.name + '</span>'
        + '<span class="oe-w">' + (r == null ? '—' : r + ' frei') + ' ' + (fehlt ? st('x', fehlt + ' fehlt') : st('a', 'bereit')) + '</span>'
        + '<span class="oe-q oe-q-kompakt">' + (k.kurzEig ? '<span class="eig-aus">' + esc(k.kurz) + '</span><span class="eig-nur">' + esc(k.kurzEig) + '</span>' : esc(k.kurz || k.sub)) + (aus && ab[s] ? ' · ' + ab[s] : '') + '</span>'   /* v5270f4 */
        /* v3213 · W-13 (Partner): der Knopf „was fehlt" doppelte die Chip-Liste „Für Stufe n
           fehlt noch" (#oe-fehlt), die ein Klick auf die Zeile ohnehin zeigt. Ohne fehlende
           Felder steht weiter „abrufen"; mit fehlenden bleibt die Pille „n fehlt". */
        + '<span>' + (fehlt ? '' : '<button type="button" class="oe-btn' + (s === w ? ' solid' : '') + '" data-oe-stufe="' + s + '"' + (aus ? ' disabled' : '') + ' title="' + esc(title) + '">abrufen</button>') + '</span>'
        + '</div>';
    }).join('') + '</div>';
    preflightPillen();
  }
  /* v1858 · drei Pillen in der Pre-Flight-Kachel „DealPilot"
     (object-actions.js, #oab-dp-stufen). v3073: sie setzen den Detailgrad
     (data-dp-dg-setzen, Klick verdrahtet detailgrad.js) — im Reiter Objekt
     steht statt der Pillen der Schalter Einsteiger · Fortgeschritten · Experte. */
  function preflightPillen() {
    var hosts = [].slice.call(document.querySelectorAll('#oab-dp-stufen'));
    hosts.forEach(pillenIn);
  }
  function pillenIn(host) {
    if (!host) return;
    var z = dgStufe(), w = mbWahl();
    /* v3078 · eigene Wahl (data-oe-mb); über dem Detailgrad gesperrt (data-dp-dg-einst → Einstellungen) */
    host.innerHTML = [1, 2, 3].map(function (s) {
      if (s > z) return '';   /* v3079: nur freigegebene Stufen */
      var fehlt = fehltFuer(s).length;
      return '<i class="dp-pf-pille' + (s === w ? ' on' : '') + (fehlt ? ' fehlt' : '') + '" data-oe-mb="' + s + '" title="Marktbericht Stufe ' + s + (fehlt ? ' · ' + fehlt + ' Feld(er) fehlen' : ' · bereit') + '">' + s + '</i>';
    }).join('');
    /* Klick: detailgrad.js (Capture am document, die Kachel bleibt unberührt) */
  }
  var _fehlStufe = null;   /* v1852: die zuletzt angefragte Stufe — die Fehlliste folgt der Eingabe */
  function fehlendeNachziehen() { if (_fehlStufe) fehlendeZeigen(_fehlStufe, fehltFuer(_fehlStufe)); }
  /* v2001 · eine Stelle, die die Zeile auf eine Stufe stellt - gerufen
     von den Kreisen UND beim Objektwechsel. Ohne den Objektwechsel blieb
     nach dem Loeschen die Fehlliste des geloeschten Objekts stehen. */
  function fehlZeileSetzen(z) { _fehlStufe = z; fehlendeZeigen(z, fehltFuer(z)); }
  function stufeAbrufen(s) {
    /* v3078 · nur bis zum Detailgrad (Einstellungen) */
    if (s > dgStufe()) {
      _fehlStufe = null;
      var box = $('oe-fehlt');
      if (box) { box.innerHTML = ''; box.style.display = 'none'; }   /* v3079: kein Hinweis im Reiter */
      return;
    }
    _mbWahl = s;
    var fehlt = fehltFuer(s);
    _fehlStufe = s;
    if (fehlt.length) { fehlendeZeigen(s, fehlt); abweichend(fehlt[0]); return; }
    fehlendeZeigen(s, []);
    if (window.DealPilotMB && typeof DealPilotMB.run === 'function') {
      var p = DealPilotMB.run({ stufe: s });
      /* danach den Verlauf nachladen — der neue Bericht gehört in die Übernahme-Auswahl */
      var nach = function () { setTimeout(verkehrswertUebernahme, 1500); };
      if (p && typeof p.then === 'function') p.then(nach, nach); else setTimeout(nach, 10000);
    }
  }

  /* ═══ Gewerke: Stufenvorschlag aus derselben Tabelle wie der Bericht ══ */
  var EQ = ['eq_walls', 'eq_roof', 'eq_windows', 'eq_bath', 'eq_guest_wc', 'eq_heating', 'eq_floor'];
  var GEWERKE = { aussenwaende: 'ausst_aussenwaende', dach: 'ausst_dach', fenster_tueren: 'ausst_fenster', innenwaende: 'ausst_innenwaende',
                  decken_treppen: 'ausst_decken', fussboeden: 'ausst_fussboeden', sanitaer: 'ausst_sanitaer', heizung: 'ausst_heizung', sonstige_technik: 'ausst_technik' };
  var _gewLauf = 0;
  function eigeneGewerke() {
    var o = {}; Object.keys(GEWERKE).forEach(function (k) { var v = parseFloat(_v(GEWERKE[k]).replace(',', '.')); if (v >= 1 && v <= 5) o[k] = v; }); return o;
  }
  function vorschlagZeigen(sel, n) {
    if (!sel) return;
    var o0 = sel.options[0];
    if (!o0) return;
    if (!o0.hasAttribute('data-oe-orig')) o0.setAttribute('data-oe-orig', o0.textContent);
    if (n && !sel.value) { o0.textContent = 'Vorschlag ' + String(n).replace('.', ','); sel.classList.add('oe-vorschlag'); sel.setAttribute('data-oe-vorschlag', String(n)); }
    else { o0.textContent = o0.getAttribute('data-oe-orig'); sel.classList.remove('oe-vorschlag'); sel.removeAttribute('data-oe-vorschlag'); }
  }
  async function gewerke() {
    if (!$('oe-gewerke')) return;
    var lauf = ++_gewLauf;
    var eq = {}; var n = 0; EQ.forEach(function (id) { var v = _v(id); if (v) { eq[id] = v; n++; } });
    var eigene = eigeneGewerke();
    /* gewerke-praxis-1 (v6720) · Baujahr und Modernisierung je Gewerk: die Jahreszahlen der Anlage 4
       (Wärmeschutz nach ca. 1995 / 2005) entscheiden mit - dieselben Regeln wie im Bericht */
    var kontext = { baujahr: parseInt(_v('baujahr'), 10) || null, mod: {} };
    [['aussenwand', 'mod_aussenwand'], ['dach', 'mod_dach'], ['fenster', 'mod_fenster'], ['heizung', 'mod_heizung']]
      .forEach(function (p) { var w = _v(p[1]); if (w) kontext.mod[p[0]] = w; });
    var r = n ? await api('/marktbericht/ausstattung/vorschlag', { eq: eq, gewerke: eigene, kontext: kontext }) : null;
    if (lauf !== _gewLauf) return;
    var vor = (r && r.gewerke) || {};
    Object.keys(GEWERKE).forEach(function (k) { vorschlagZeigen($(GEWERKE[k]), vor[k] || null); });
    /* Standardstufe des Gebäudes: nur als Vorschlag im leeren Select */
    var ss = $('standardstufe');
    if (ss) {
      var text = null;
      if (r && r.standardstufe) text = 'Vorschlag ' + r.standardstufe + ' (alle neun Gewerke)';
      else if (r && r.standardstufe_roh) text = 'Vorschlag ' + String(r.standardstufe_roh).replace('.', ',') + ' · erst ' + r.abdeckung_pct + ' von 100 Anteilen';
      var o0 = ss.options[0];
      if (o0) {
        if (!o0.hasAttribute('data-oe-orig')) o0.setAttribute('data-oe-orig', o0.textContent);
        o0.textContent = (text && !ss.value) ? text : o0.getAttribute('data-oe-orig');
        ss.classList.toggle('oe-vorschlag', !!(text && !ss.value));
      }
    }
    var hint = $('oe-gewerke-hint');
    if (hint && r && r.hinweise && r.hinweise.length) hint.setAttribute('title', r.hinweise.join(' '));
  }

  /* ══ v1964 · WOHER DIE ZAHLEN STAMMEN ════════════════════════════════
     Marcel am 08.10.2026: „Unter Lage und Einschaetzung muss die Quelle
     dran, woher wir das bezogen haben und aus welchem Bericht."

     Vorher stand dort eine feste Beschriftung: „(Marktdaten, Zensus,
     Makro-Score)" - eine Aufzaehlung dessen, was es GEBEN KOENNTE, nicht
     dessen, was in DIESEM Bericht steckt. Eine Herkunftsangabe, die
     immer dieselbe ist, ist keine.

     Jetzt kommt sie aus `meta.provenance` des tatsaechlichen Berichts,
     mit seinem Datum. Fehlt beides, steht gar nichts da - lieber keine
     Angabe als eine erfundene. */
  function _lageHerkunft(D) {
    if (!D) return '';
    var teile = [];
    if (D.quelle_lage) teile.push(esc(D.quelle_lage));
    if (D.bericht_datum) teile.push('Bericht vom ' + esc(D.bericht_datum));
    return teile.length ? ' <span class="oe-q">(' + teile.join(' · ') + ')</span>' : '';
  }

  /* ═══ Lage: Einschätzung neben Datenlage (sobald ein Bericht da ist) ═ */
  function lageVergleich() {
    var box = $('oe-lage-vergleich'); if (!box) return;
    var D = null;
    try { D = (window.DealPilotMB && typeof DealPilotMB.letzter === 'function') ? DealPilotMB.letzter() : null; } catch (e) {}
    /* v1958b: die Lageklasse zuerst - sie ist die Entscheidung, die
       anderen sind Einschaetzungen. `_v()` liefert den rohen Wert (A/B/C),
       daraus wird "A-Lage". Leer bleibt leer und faellt durch den
       vorhandenen filter() heraus. */
    var eig = [['Lageklasse', (_v('lageklasse') ? _v('lageklasse') + '-Lage' : '')], ['Makrolage', _v('makrolage')], ['Mikrolage', _v('mikrolage')], ['Bevölkerung', _v('ds2_bevoelkerung')], ['Nachfrage', _v('ds2_nachfrage')]]
      .filter(function (p) { return p[1]; }).map(function (p) { return p[0] + ' <b>' + esc(p[1].replace(/_/g, ' ')) + '</b>'; });
    if (!eig.length && !D) { box.style.display = 'none'; return; }
    var dat = [];
    if (D) {
      if (D.makro && D.makro !== '–') dat.push('Makrolage <b>' + esc(D.makro) + '</b>');
      if (D.mikro && D.mikro !== '–') dat.push('Mikrolage <b>' + esc(D.mikro) + '</b>');
      if (D.tageRaw != null) dat.push('Vermarktungsdauer <b>' + esc(D.tageRaw) + ' Tage</b>');
      if (D.bevRaw != null) dat.push('Bevölkerung <b>' + (D.bevRaw >= 0 ? '+' : '') + esc(deNum(D.bevRaw, 1)) + ' %</b>');
    }
    box.innerHTML = '<div class="oe-box"><h5>IHRE EINSCHÄTZUNG</h5>' + (eig.length ? eig.join(' · ') : '<span class="oe-leer">noch keine</span>') + '</div>'
      + '<div class="oe-box"><h5>DATENLAGE · GEMESSEN' + _lageHerkunft(D) + '</h5>' + (dat.length ? dat.join(' · ') : '<span class="oe-leer">erscheint nach dem ersten Marktbericht</span>') + '</div>';
    box.style.display = '';
  }

  /* ═══ Verkehrswert aus dem Marktbericht übernehmen ═══════════════════
     Marcel, 04.10.2026: „Wenn wir einen Verkehrswert ermittelt haben
     sollten wir am feld verkehrswert auch ein button haben mit übernahme.
     wenn es mehrere marktberichte gibt dann zum auswählen."
     Quelle ist der Verlauf (mb.object_snapshots über
     /marktbericht/objects/history?ref=…), derselbe, den Deal-Aktion und
     Portfolio-Pilot lesen. Übernommen wird der Marktwert des gewählten
     Berichts — mit Datum und Stufe, damit klar ist, was da steht. */
  var _vwLauf = 0;
  function _datum(iso) { try { return new Date(iso).toLocaleDateString('de-DE'); } catch (e) { return String(iso || '').slice(0, 10); } }
  /* ai_mode im Verlauf heisst 'schnell' (= fast, Stufe 1), 'openai' (KI-Lauf)
     oder traegt die Stufe im Namen — gemessen an 31 Staenden der Hermannstrasse. */
  function _stufeAus(h) {
    var a = String(h.ai_mode || '');
    var m = a.match(/stufe[_\s]?(\d)/i); if (m) return 'Stufe ' + m[1];
    if (/schnell|fast/i.test(a)) return 'Stufe 1';
    return a ? 'KI-Lauf' : '';
  }
  async function verkehrswertUebernahme() {
    var box = $('oe-vw'); if (!box) return;
    /* v3225: #oe-vw-diff liegt jetzt AUSSERHALB von #oe-vw und wird von
       box.innerHTML nicht mehr mitgeleert - sonst bliebe der Vergleich des
       vorigen Objekts stehen. */
    var _dz = $('oe-vw-diff'); if (_dz) _dz.innerHTML = '';
    var ref = window._currentObjKey; if (!ref) { box.style.display = 'none'; return; }
    var lauf = ++_vwLauf;
    var j = await api('/marktbericht/objects/history?ref=' + encodeURIComponent(ref));
    if (lauf !== _vwLauf) return;
    /* ══ v1963 · JEDE ZAHL IST EIN EIGENER EINTRAG ═══════════════════
       Vorher stand hier nur der Marktwert je Bericht. Nach einer Stufe-3-
       Wertermittlung gibt es aber DREI Zahlen, und welche als Verkehrswert
       gilt, entscheidet der Sachverstaendige - nicht die Software.

       Deshalb wird je Bericht fuer jede vorhandene Zahl ein eigener
       Eintrag gebaut, benannt und datiert. Wer den Ertragswert will,
       waehlt den Ertragswert.

       > Die Reihenfolge ist Absicht: Ertragswert und Sachwert ZUERST,
       > denn sie stammen aus einem Verfahren nach ImmoWertV. Der
       > Marktwert ist eine Indikation aus Angebotspreisen. */
    var roh = (j && j.history) || [];
    var liste = [];
    roh.forEach(function (h) {
      /* v1965: `fuehrend` kommt aus `cross_check.verfahrenswahl` des
         Berichts - die Software entscheidet das nicht selbst, sie gibt
         die Entscheidung des Berichts weiter (Paragraf 6 Abs. 1
         ImmoWertV: das Verfahren richtet sich nach dem im gewoehnlichen
         Geschaeftsverkehr Ueblichen). Der MARKTWERT kann nie fuehrend
         sein - er ist eine Indikation aus Angebotspreisen, kein
         Verfahren nach ImmoWertV. */
      /* v1979: der Rechenweg je Art wandert mit in den Eintrag, damit
         zwei Berichte derselben Art verglichen werden koennen. */
      var basis = { created_at: h.created_at, ai_mode: h.ai_mode,
                    fuehrend_grund: h.fuehrend_grund, fuehrend_quelle: h.fuehrend_quelle };
      /* v2393 · Herkunftsstufe je Wert (Marcel 19.10.2026: „dass der Kunde sofort
         weiss, wie weit er dem Wert trauen kann"). */
      var _trE = h.lzs_stufe || null;
      var _trS = h.sachwert_vorlaeufig ? 'V' : (h.swf_stufe || null);
      var fv = String(h.fuehrend || '');
      var e = Number(h.ertragswert_eur), s = Number(h.sachwert_eur), m = Number(h.market_value);
      /* v6120 · Marcel 04.12.2026: nur das führende und das stützende Verfahren. Der Verlauf nennt je Stand, welche
         beiden das sind (marktbericht api.js, lib/zwei_verfahren.js); ein drittes wird nicht angeboten. Ältere
         Antworten ohne die Angabe bleiben wie bisher. */
      var _zv = Array.isArray(h.verfahren_ausgewiesen) ? h.verfahren_ausgewiesen : null;
      var _zeig = function (k) { return !_zv || _zv.indexOf(k) >= 0; };
      if (!_zeig('ertragswert')) e = NaN;
      if (!_zeig('sachwert')) s = NaN;
      if (isFinite(e) && e > 0) liste.push(Object.assign({}, basis, { wert: e, art: 'Ertragswert', fuehrend: fv === 'ertragswert', weg: h.ertrag_weg || null, trau: _trE }));
      if (isFinite(s) && s > 0) liste.push(Object.assign({}, basis, { wert: s, art: 'Sachwert', fuehrend: fv === 'sachwert', weg: h.sachwert_weg || null, trau: _trS }));
      /* v2256 · Vergleichswert als eigener Eintrag (Marcel 15.10.2026). Er
         ist nur dann amtlich, wenn ein Vergleichsfaktor des zustaendigen
         Ausschusses dahintersteht; sonst traegt er den Zusatz
         „Angebotspreise" und wird als Indikation uebernommen. */
      var vg = Number(h.vergleichswert_eur);
      if (!_zeig('vergleichswert') && h.vergleichsfaktor_amtlich) vg = NaN;   /* v6120 · amtlicher Vergleichswert als drittes Verfahren */
      /* v3242 · Stufe M: fuehrt der Vergleichswert ohne amtliche Grundlage (ETW, aus Angebotspreisen
         abgeleitet, Marcel 09.11.2026), traegt er Stufe M statt „Indikation" */
      if (isFinite(vg) && vg > 0) liste.push(Object.assign({}, basis, { wert: vg, art: 'Vergleichswert', amtlich: !!h.vergleichsfaktor_amtlich, fuehrend: fv === 'vergleichswert',
        trau: h.vergleichsfaktor_amtlich ? 'A' : (fv === 'vergleichswert' ? 'M' : 'I') }));
      /* v2255 · Der Marktwert im Verlauf ist der ROHE Wert aus Angebotspreisen
         (gemessen: Bericht 212, 246.000 €), die Karte zeigt ihn nach Abschlag
         (232.000 €). Hier ging bis v2254 der rohe Wert ins Feld - als
         „Verkehrswert". Jetzt derselbe Abschlag wie auf der Karte
         (DealPilotAbschlag, Satz aus den Einstellungen, sonst Marktdurchschnitt). */
      if (isFinite(m) && m > 0) {
        var ab = null, mw = m;
        /* v2490 · Seit v2367 zieht der BERICHT den Abschlag ab (örtlich gemessen,
           eigener Wert oder Marktdurchschnitt) - market_value ist dann schon
           bereinigt und der Satz steht in angebot_abschlag_pct. Bis hier wurde
           er ein zweites Mal abgezogen (Westerfeldstr. 140: Karte 795.000 nach
           15,9 %, Verlauf 749.000 „−5,8 %"). Nur Berichte vor v2367 sind roh. */
        var abB = (h.angebot_abschlag_pct != null && h.angebot_abschlag_pct !== '') ? Number(h.angebot_abschlag_pct) : NaN;
        if (isFinite(abB)) { ab = abB; mw = m; }
        else try {
          var A = window.DealPilotAbschlag;
          if (A && typeof A.satz === 'function') { ab = A.satz(); mw = Math.round(m * (1 - ab / 100) / 1000) * 1000; }
        } catch (x) { ab = null; mw = m; }
        liste.push(Object.assign({}, basis, { wert: mw, roh: (isFinite(abB) && Number(h.market_value_roh) > 0) ? Number(h.market_value_roh) : m, abschlag: ab, art: 'Marktwert', fuehrend: false, trau: 'I' }));
      }
    });
    if (!liste.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    /* v1963: neueste zuerst. Innerhalb desselben Berichts bleibt die
       Einfuegereihenfolge (Ertrag, Sach, Markt) stehen - Array.sort ist
       in modernen Browsern stabil. */
    liste.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    var opt = function (h, i) {
      /* v1963: die ART steht vorn - sie ist die Information, nicht das Datum. */
      /* v1965: das Kennzeichen steht HINTEN und klein, wie Marcel es
         wollte. Der Grund wandert in den Tooltip - im Dropdown ist kein
         Platz fuer einen Satz. */
      var _f = h.fuehrend ? ' · führend' : '';
      var _t = h.fuehrend && h.fuehrend_grund
        ? ' title="' + esc(h.fuehrend_grund + (h.fuehrend_quelle ? ' (' + h.fuehrend_quelle + ')' : '')) + '"' : '';
      /* v2255: der Marktwert heisst hier, was er ist - Marktwertindikation,
         mit dem Abschlag dahinter */
      var _art = h.art === 'Marktwert' ? 'Marktpreisindikation'
        : (h.art === 'Vergleichswert' && !h.amtlich ? 'Marktpreisindikation (aus Angebotspreisen)' /* v5270f4, vorher Vergleichswert (indikativ, aus Angebotspreisen) */ : (h.art || 'Marktpreisindikation'));   /* v3242 */
      var _ab = (h.art === 'Marktwert' && h.abschlag > 0) ? ' (−' + String(h.abschlag).replace('.', ',') + ' %)' : '';
      var _tr = _trauen(h.trau);
      return '<option value="' + i + '"' + _t + '>' + _art + ' · '
        + _datum(h.created_at) + ' · ' + deNum(h.wert) + ' €' + _ab + _f + (_tr ? ' · ' + (_tr.buchst ? _tr.buchst + ' ' : '') + _tr.kurz : '') + '</option>';
    };
    var _k0 = liste[0].art === 'Marktwert' ? 'Marktpreisindikation' : (liste[0].art || 'Marktpreisindikation');
    box.innerHTML = (liste.length > 1
      ? '<select id="oe-vw-wahl" aria-label="Marktbericht wählen">' + liste.map(opt).join('') + '</select>'   /* v3225: #oe-vw-diff steht als eigene Zeile in index.html */
      : '<span class="oe-q">' + _k0 + ' · '
        + _datum(liste[0].created_at) + ': <b>' + deNum(liste[0].wert) + ' €</b></span>')
      + '<span id="oe-vw-trau"></span>'
      + '<button type="button" class="oe-btn" id="oe-vw-btn">' + _vwKnopf(liste[0]) + '</button>'
      + (liste.length > 1 ? '<span class="oe-q">' + liste.length + ' Berichte im Verlauf</span>' : '');
    box.style.display = '';
    box._liste = liste;
    /* v1979a: beim Rendern sofort den Unterschied des ersten Eintrags,
       und bei jeder Auswahl neu. Ohne den Listener blieb die Zeile leer —
       live gemessen, und es sah aus wie „es gibt keinen Unterschied". */
    var _s = $('oe-vw-wahl');
    if (_s) {
      _s.addEventListener('change', function () {
        var _i = parseInt(_s.value, 10) || 0;
        _unterschiedZeigen(liste, _i);
        var _b = $('oe-vw-btn'); if (_b && liste[_i]) _b.textContent = _vwKnopf(liste[_i]);   /* v2255 */
        _trauZeigen(liste[_i]);   /* v2393 */
      });
    }
    _unterschiedZeigen(liste, _s ? (parseInt(_s.value, 10) || 0) : 0);
    _trauZeigen(liste[_s ? (parseInt(_s.value, 10) || 0) : 0]);   /* v2393 */
  }
  /* v2393 · Wie weit traut man dem Wert? Dieselben Stufen wie in Bericht und Hilfe
     („Herkunftsstufen A bis E", seit v2401 mit N). Ertragswert: Stufe des Liegenschaftszinssatzes;
     Sachwert: Stufe des Sachwertfaktors, ohne Faktor „vorläufig"; Marktwert und
     Vergleichswert aus Angeboten: „Indikation". Statusfarben bleiben hart (Grün/Rot). */
  var TRAUEN = {
    A: { buchst: 'A', kurz: 'amtlich', farbe: '#3FA56C', lang: 'Amtlicher Wert des zuständigen Gutachterausschusses, belastbar.' },
    B: { buchst: 'B', kurz: 'amtlich, regional', farbe: '#3FA56C', lang: 'Amtlich, aber aus dem Landesbericht, für den Kreis liegt kein eigener Wert vor. Genauer: den örtlichen Wert eintragen.' },
    C: { buchst: 'C', kurz: 'abgeleitet', farbe: 'var(--wl-b8932f, #b8932f)', lang: 'Abgeleitet, schmale Datenbasis, Nachbarwert desselben Ausschusses oder übertragene Tabelle. Mit dem örtlichen Wert wird es genauer.' },
    /* v2401 · N zwischen C (Gold) und D (Rot): Statusfarbe, bewusst nicht tokenisiert */
    N: { buchst: 'N', kurz: 'DealPilot-Formel', farbe: '#B87A46', lang: 'Abgeleitet aus der DealPilot-Formel, aus den amtlichen Werten der Gutachterausschüsse gerechnet, nicht amtlich und nicht für diesen Ort ermittelt. Genauer: den Liegenschaftszinssatz des Ausschusses eintragen.' },
    D: { buchst: 'D', kurz: 'Auffangwert', farbe: '#B8625C', lang: 'Gesetzlicher Auffangwert (§ 256 BewG), kein örtlicher Zins. Nur eine grobe Einordnung: trag den Liegenschaftszinssatz des Ausschusses ein.' },
    /* v3242 · M zwischen N und D: aus Angebotspreisen, keine amtliche Zahl (Statusfarbe wie N, nicht tokenisiert) */
    M: { buchst: 'M', kurz: 'aus Angebotspreisen', farbe: '#B87A46', lang: 'Vergleichswert indikativ aus Angebotspreisen vergleichbarer Wohnungen abgeleitet, abzüglich des Abschlags zwischen Angebots- und Kaufpreisen, kein amtlicher Wert. Genauer: mit einem amtlichen Vergleichsfaktor des Gutachterausschusses.' },
    E: { buchst: 'E', kurz: 'eigene Angabe', farbe: '#8a8378', lang: 'Mit deiner eigenen Angabe gerechnet.' },
    V: { buchst: '', kurz: 'vorläufig', farbe: '#B8625C', lang: 'Vorläufig, ohne Sachwertfaktor des Ausschusses (keine Marktanpassung). Trag den Sachwertfaktor ein, wenn du ihn hast.' },
    I: { buchst: '', kurz: 'Indikation', farbe: '#8a8378', lang: 'Indikation aus Angebotspreisen, kein Verfahren nach ImmoWertV.' }
  };
  function _trauen(code) { return code && TRAUEN[String(code).toUpperCase()] ? TRAUEN[String(code).toUpperCase()] : null; }
  function _trauZeigen(h) {
    var el = $('oe-vw-trau'); if (!el) return;
    var t = h ? _trauen(h.trau) : null;
    if (!t) { el.innerHTML = ''; return; }
    el.innerHTML = '<span title="' + esc(t.lang + ' Mehr in der Hilfe unter „Herkunftsstufen".') + '" style="display:inline-flex;align-items:center;gap:6px;'
      + 'padding:3px 10px;border-radius:99px;border:1px solid ' + t.farbe + ';color:' + t.farbe + ';font:600 11.5px Inter,system-ui,sans-serif;'
      + 'white-space:nowrap;cursor:help;margin:0 6px">'
      + '<i style="width:8px;height:8px;border-radius:50%;background:' + t.farbe + ';display:inline-block"></i>'
      + (t.buchst ? 'Stufe ' + t.buchst + ' · ' : '') + esc(t.kurz) + '</span>';
  }
  /* v2255 · der Knopf sagt, ALS WAS übernommen wird */
  function _vwAmtlich(h) { return !!h && (h.art === 'Ertragswert' || h.art === 'Sachwert' || (h.art === 'Vergleichswert' && !!h.amtlich)); }   /* v2256 */
  function _vwKnopf(h) { return _vwAmtlich(h) ? 'als Verkehrswert übernehmen' : 'als Marktpreisindikation übernehmen' /* v5270f4 · nicht amtlicher Vergleichswert = Angebotspreise */; }   /* v5160v1 · Kundentext Marktpreisindikation */
  function verkehrswertSetzen() {
    var box = $('oe-vw'), el = $('svwert'); if (!box || !el || !box._liste) return;
    /* v1979a: der Aufruf von `_unterschiedZeigen` stand HIER — in
       `verkehrswertSetzen()`, also im Weg zum Knopf „als Verkehrswert
       uebernehmen". Der Unterschied erschien damit erst NACH dem
       Uebernehmen, nicht beim Auswaehlen. Genau verkehrt: man will
       wissen, worin sich zwei Berichte unterscheiden, BEVOR man einen
       von ihnen uebernimmt. Er haengt jetzt am Dropdown. */
    var sel = $('oe-vw-wahl'); var h = box._liste[sel ? parseInt(sel.value, 10) || 0 : 0]; if (!h) return;
    /* v1963: `wert` statt `market_value` - der Eintrag weiss selbst,
       welche Zahl er traegt (Ertrags-, Sach- oder Marktwert). */
    var _wert = Math.round(Number(h.wert != null ? h.wert : h.market_value));
    /* v2255 · Herkunft vermerken, BEVOR der Wert ins Feld geht: die
       Beschriftung (dealpilot-mb.js _svLabel) liest den Vermerk `sv` in
       #_mb_state. Ertrags-/Sachwert = amtlich (Stufe 3), Marktwert =
       Indikation. Ohne Vermerk fiel sie auf den HTML-Text „Verkehrswert"
       zurück - auch für den rohen Angebotswert. */
    var _amtlich = _vwAmtlich(h);   /* v2256: auch ein amtlicher Vergleichswert */
    try {
      var st = $('_mb_state');
      if (st) {
        var s = null; try { s = st.value ? JSON.parse(st.value) : null; } catch (x) { s = null; }
        s = (s && typeof s === 'object') ? s : {};
        s.sv = { wert: _wert, art: h.art || 'Marktwert', amtlich: _amtlich, stufe: _amtlich ? 3 : null, datum: h.created_at || null };
        st.value = JSON.stringify(s);
        st.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch (x) {}
    el.value = String(_wert);
    /* v2996 · Herkunft mitsetzen: Ertrags-/Sach-/amtlicher Vergleichswert = Marktbericht, sonst Indikation */
    try { var _hs = $('svw_herkunft'); if (_hs) _hs.value = _amtlich ? 'marktbericht' : 'indikation'; } catch (x) {}
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (typeof calc === 'function') { try { calc(); } catch (e) {} }
    if (typeof toast === 'function') { try { toast('✓ ' + (_amtlich ? h.art + ' als Verkehrswert' : 'Marktpreisindikation') + ' ' + deNum(_wert, 0) + ' € übernommen (Marktbericht ' + _datum(h.created_at) + ')'); } catch (e) {} }
  }

  /* ═══ Verdrahtung ════════════════════════════════════════════════════ */
  /* v2255e · EIN Zeitgeber je Aufgabe, nicht einer für alle. GEMESSEN
     (Videoreihe Modul 04, Baujahr als letztes Feld getippt): das Feld trägt
     zwei change-Horcher - erst „Pflicht nachziehen" (150 ms), dann
     „automatik". Der zweite löschte den Zeitgeber des ersten, die Zeile
     blieb auf „3 fehlt", obwohl alles da war. Benannte Funktionen bekommen
     ihren eigenen Zeitgeber, die namenlosen (Pflicht) teilen sich einen. */
  /* ── bgf-1 · BGF-Vorschlag aus der Wohnfläche (Knopf im Reiter Objekt) ──────────────────────────────
     Rechnet nicht hier: der Server nimmt nhk2010.bgf() (SW-RL Anl. 1 je NHK-Gebäudeart), wie der Connector. */
  var BGF_REITER_FELDER = ['objart', 'wfl', 'nhk_haus', 'nhk_geschosse', 'nhk_dach', 'einheiten', 'standardstufe'];
  var BGF_ANGABE_LABEL = { wohnflaeche: 'Wohnfläche', hausform: 'Hausform', keller: 'Geschosse und Unterkellerung',
    vollgeschosse: 'Geschosse und Unterkellerung', dach: 'Dachausbildung', einheiten: 'Einheiten', standardstufe: 'Standardstufe' };
  var _bgfVorschlag = null;
  function bgfDaten() { var d = {}; BGF_REITER_FELDER.forEach(function (k) { d[k] = _v(k); }); return d; }
  function bgfHinweisOhneWert(r) {
    if (!r) return 'Der Vorschlag ließ sich gerade nicht abrufen. Bitte später erneut versuchen.';
    if (r.grund === 'etw_ohne_naeherung') return 'Für eine Eigentumswohnung gibt es keine belegte Näherung aus der Wohnfläche. Die BGF bitte aus Teilungserklärung, Aufteilungsplan oder Flächenberechnung übernehmen.';
    if (r.grund === 'objektart') return r.objektart ? 'Für diese Objektart gibt es keine belegte Näherung aus der Wohnfläche. Die BGF bitte aus der Bauzeichnung (DIN 277) übernehmen.' : 'Für den Vorschlag fehlt die Objektart.';
    if (r.grund === 'standardstufe_ausserhalb') return 'Für Mehrfamilienhäuser gibt es belegte Faktoren nur für die Standardstufen 3 bis 5. Die BGF bitte aus der Bauzeichnung (DIN 277) übernehmen.';
    if (r.fehlende_angaben && r.fehlende_angaben.length) {
      var l = []; r.fehlende_angaben.forEach(function (k) { var t = BGF_ANGABE_LABEL[k] || k; if (l.indexOf(t) < 0) l.push(t); });
      return 'Für den Vorschlag fehlt: ' + l.join(', ') + '. Der Faktor hängt an der Gebäudeart (NHK 2010), eine Pauschale nehmen wir nicht.';
    }
    return 'Für diese Angaben gibt es keinen belegten Faktor. Die BGF bitte aus der Bauzeichnung (DIN 277) übernehmen.';
  }
  async function bgfVorschlagHolen() {
    var bh = $('oe-bgf-hint'); _bgfVorschlag = null;
    if (bh) bh.textContent = 'Vorschlag wird gerechnet …';
    var daten = bgfDaten();
    var r = await api('/objects/bgf-vorschlag', { daten: daten });
    if (!bh) return;
    if (!r || !r.ok || !(r.vorschlag > 0)) { bh.textContent = bgfHinweisOhneWert(r); return; }
    _bgfVorschlag = { daten: JSON.stringify(daten), r: r };
    bh.innerHTML = 'Vorschlag <b>' + esc(deNum(r.vorschlag, 0)) + ' m² BGF</b>: ' + esc(r.rechenweg) + '. '
      + esc(r.kennzeichnung) + (r.spanne_hinweis ? '. ' + esc(r.spanne_hinweis) : '') + ' '
      + '<button type="button" class="oe-btn oe-btn-klein" id="oe-bgf-uebernehmen" title="' + esc('Quelle: ' + r.quelle) + '">übernehmen</button>';
  }
  function bgfVorschlagUebernehmen() {
    var bh = $('oe-bgf-hint'), bgfEl = $('bgf'), v = _bgfVorschlag;
    if (!v || !bgfEl) return;
    if (v.daten !== JSON.stringify(bgfDaten())) { _bgfVorschlag = null; if (bh) bh.textContent = 'Die Angaben haben sich geändert. Bitte neu schätzen.'; return; }
    bgfEl.value = String(v.r.vorschlag);
    bgfEl.dispatchEvent(new Event('input', { bubbles: true })); bgfEl.dispatchEvent(new Event('change', { bubbles: true }));
    try { var hk = $('_dp_herkunft'); if (hk) { var o = {}; try { o = JSON.parse(hk.value || '{}') || {}; } catch (e2) {} o.bgf = v.r.herkunft; hk.value = JSON.stringify(o); hk.dispatchEvent(new Event('change', { bubbles: true })); } } catch (e3) {}
    _bgfVorschlag = null;
    if (bh) bh.textContent = 'Übernommen: ' + deNum(v.r.vorschlag, 0) + ' m² BGF (' + v.r.rechenweg + '). ' + v.r.kennzeichnung + '. Aufmaß oder Bauzeichnung (DIN 277) sind genauer.';
  }

  var _tt = {};
  function spaeter(fn, ms) { var k = (fn && fn.name) || '_'; clearTimeout(_tt[k]); _tt[k] = setTimeout(fn, ms || 350); }
  function alles() { zielAnwenden(); automatik(); gewerke(); lageVergleich(); verkehrswertUebernahme(); }
  var _verdrahtet = false;
  function verdrahten() {
    if (_verdrahtet || !$('oe-auto')) return;
    _verdrahtet = true;
    document.addEventListener('click', function (e) {
      /* bgf-1 · Marcel 04.12.2026: „Ja, stell den Knopf auf die amtlichen Werte um.“ Bis bgf-1 stand hier
         Wohnfläche × 1,35 (v1867), der Sachwert-Kern (nhk2010.bgf) und der Claude-Connector (feld_vorschlag)
         nehmen die SW-RL-Faktoren je NHK-Gebäudeart (140 m² Typ 1.01: 322 statt 189 m²). Jetzt rechnet der
         Knopf NICHT selbst: POST /objects/bgf-vorschlag ist dieselbe Funktion wie der Connector
         (services/mcp/vorschlaege.js bgfVorschlagReiter, Kern gespiegelt). Erst Vorschlag mit Rechenweg,
         übernommen wird nur auf „übernehmen“, erst dann steht die Herkunft in _dp_herkunft.bgf.
         Fehlt die Gebäudeart, kein Pauschalfaktor, sondern die fehlende Angabe. Prüfer: tools/bgf-knopf-pruefen.mjs */
      if (e.target.closest('#oe-bgf-schaetzen')) { bgfVorschlagHolen(); return; }
      if (e.target.closest('#oe-bgf-uebernehmen')) { bgfVorschlagUebernehmen(); return; }
      /* v2540 · Quelle der Modernisierungspunkte beim MFH umschalten */
      var mq = e.target.closest('[data-oe-modquelle]');
      if (mq) {
        var mqF = $('mod_quelle'), mqV = mq.getAttribute('data-oe-modquelle') || '';
        if (mqF && mqF.value !== mqV) {
          mqF.value = mqV;
          try { mqF.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
          /* die Zahl aus den Einheiten gilt nicht mehr: ohne Angabe in den acht
             Feldern steht das Feld danach auf „keine Angabe", nicht auf ihr */
          var mpS = $('mod_punkte'), mpO = mpS && mpS.selectedIndex >= 0 ? mpS.options[mpS.selectedIndex] : null;
          if (mqV === 'felder' && mpO && mpO.hasAttribute('data-oe-auto')) {
            mpS.value = '';
            try { mpS.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
          }
          automatik();
        }
        return;
      }
      var b = e.target.closest('[data-oe-feld]'); if (b) { abweichend(b.getAttribute('data-oe-feld')); return; }
      if (e.target.closest('#oe-vw-btn')) { verkehrswertSetzen(); return; }
      /* v3201 · Marcel 07.11.2026: die gespeicherten Berichte stehen in der Deal-Aktion - Absprung dorthin, Liste aufgeklappt */
      if (e.target.closest('#oe-mb-liste')) {
        /* v6640 · Marcel 08.12.2026: die Liste steht jetzt hier im Reiter Objekt (mb-berichtsliste.js), auch im Modus
           „Selbst nutzen“, der keinen Reiter Deal-Aktion hat. Ohne das Modul bleibt der alte Weg.
           v6690 · der Knopf heißt „Alle Berichte (n)“, steht in der Kopfzeile der Box und öffnet in beiden Modi das
           Fenster „Marktberichte dieses Objekts“. */
        if (window.DpMbBerichte && typeof window.DpMbBerichte.zeigen === 'function') { window.DpMbBerichte.zeigen(); return; }
        var host = document.getElementById('dab-mb-host');
        var sec = host ? host.closest('.sec') : document.getElementById('s8');
        var tabs = document.querySelectorAll('.tab');
        for (var ti = 0; ti < tabs.length; ti++) if (sec && tabs[ti].getAttribute('data-target-sec') === sec.id && typeof window.switchTab === 'function') { try { window.switchTab(ti); } catch (x) {} break; }
        setTimeout(function () {
          var h = document.getElementById('dab-mb-host');
          try { if (window._dabMbRefresh) window._dabMbRefresh(); } catch (x) {}
          if (h) { h.classList.add('mb-open'); try { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (x) { h.scrollIntoView(); } }
        }, 350);
        return;
      }
      /* v1855 · Absprung in den Marktbericht (derselbe Weg wie der Kopf-Knopf) */
      if (e.target.closest('#oe-mb-oeffnen')) {
        var mb = [].slice.call(document.querySelectorAll('button,a')).find(function (b) { return /^\s*MARKTBERICHT\s*$/i.test(b.textContent || ''); });
        if (mb) mb.click(); else if (typeof openMarktberichtView === 'function') openMarktberichtView();
        return;
      }
      var amt = e.target.closest('[data-oe-amt]');
      if (amt && window.DealPilotUnterlagen && typeof DealPilotUnterlagen.oeffnen === 'function') { DealPilotUnterlagen.oeffnen(amt.getAttribute('data-oe-amt')); return; }
      var s = e.target.closest('[data-oe-stufe]');
      if (s && !s.disabled) { stufeAbrufen(parseInt(s.getAttribute('data-oe-stufe'), 10)); return; }
      /* v2969 · die ganze Zeile waehlt die Stufe. v3078: die Marktbericht-
         Stufe, nicht mehr den Detailgrad. */
      var zr = e.target.closest('[data-oe-zeile]');
      if (zr) mbWaehlen(parseInt(zr.getAttribute('data-oe-zeile'), 10));
    });
    /* Pflichtfelder: Markierung und Fehlzahl folgen der Eingabe */
    Object.keys(FELDNAMEN).forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () { spaeter(function () { zielAnwenden(); stufen(); fehlendeNachziehen(); }, 400); });
      el.addEventListener('change', function () { spaeter(function () { zielAnwenden(); stufen(); fehlendeNachziehen(); }, 150); });
    });
    ['plz', 'ort', 'objart', 'baujahr', 'einheiten', 'nutzungsart', 'brw', 'brw_stichtag', 'lzs_pct', 'sachwertfaktor', 'brw_manuell', 'uk_flaeche', 'wgfz_objekt', 'vgf_wohnlage' /* v5880 */, 'gsfl', 'mod_ableitung', 'ds2_zustand', 'ds2_energie' /* v3660e: Kachel Modernisierungspunkte */].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('change', function () { spaeter(automatik); });
      el.addEventListener('input', function () { spaeter(automatik, 700); });
    });
    /* gewerke-praxis-1 (v6720): Baujahr und Modernisierung je Gewerk ändern den Vorschlag mit */
    EQ.concat(['baujahr', 'mod_aussenwand', 'mod_dach', 'mod_fenster', 'mod_heizung']).forEach(function (id) { var el = $(id); if (el) el.addEventListener('change', function () { spaeter(gewerke, 150); }); });
    Object.keys(GEWERKE).forEach(function (k) {
      var el = $(GEWERKE[k]); if (!el) return;
      el.addEventListener('change', function () {
        spaeter(gewerke, 150);
        /* die Stufen gehen in den Investor Deal Score (statt der Sterne) */
        if (typeof renderDealScore2 === 'function') { try { renderDealScore2(); } catch (e) {} }
        if (typeof calc === 'function') { try { calc(); } catch (e) {} }
      });
    });
    /* v1972: dieselbe Liste wie MOD_FELDER oben — sie stand hier ein
       zweites Mal ausgeschrieben. */
    MOD_FELDER.map(function (f) { return f[0]; }).forEach(function (id) {
      var el = $(id); if (el) el.addEventListener('change', function () { spaeter(automatik, 100); });
    });
    ['makrolage', 'mikrolage', 'ds2_bevoelkerung', 'ds2_nachfrage'].forEach(function (id) { var el = $(id); if (el) el.addEventListener('change', function () { spaeter(lageVergleich, 100); }); });
    /* storage.js:206 feuert auf WINDOW, nicht auf document — ein Listener am
       document hoert es nie (gemessen v1851: die Leiste blieb auf
       „PLZ eintragen", obwohl die Hermannstrasse geladen war). Zweimal
       nachziehen: sofort nach dem Befuellen und nach dem Bodenrichtwert-
       Autolauf, der etwas spaeter seinen Status schreibt. */
    window.addEventListener('dp:object-ready', function () {
      /* v2001 · fehlZeileSetzen mit: ein frisches (leeres) Objekt trug
         sonst die Fehlliste des vorigen weiter. */
      setTimeout(function () { alles(); stufen(); fehlZeileSetzen(mbWahl()); }, 120);
      setTimeout(alles, 1800);
    });
    window.addEventListener('dp:plan-ready', function () { stufen(); });
    document.addEventListener('dp:plan-ready', function () { stufen(); });
    /* v3073 · der Detailgrad wechselt: Pflichtfelder, Abruf-Zeilen und
       Fehlliste folgen; beim Wechsel auf Experte klappt der Block Sach- und
       Ertragswert auf (wie zuvor bei Eingabetiefe 3). */
    window.addEventListener('dp:detailgrad', function (ev) {
      _mbWahl = null;   /* v3078: nach einem Wechsel gilt die höchste freigegebene Stufe */
      var d = (ev && ev.detail) || {};
      if (d.stufe === 3 && d.alt < 3) {
        var e3 = document.querySelector('.card[data-collapsible="wm-obj"]');
        if (e3 && e3.classList.contains('v212-collapsed')) { var t = e3.querySelector('.v212-collapse-toggle'); if (t) t.click(); }
      }
      zielAnwenden(); stufen(); fehlZeileSetzen(mbWahl());
    });
    alles(); stufen();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', verdrahten); else verdrahten();
  setTimeout(verdrahten, 600); setTimeout(verdrahten, 2500);

  /* v1862b · ein Bericht, der aus dem Dialog (geführte Eingabe, Sprechlauf)
     kam: Verkehrswert-Übernahme und Leiste nachziehen. */
  /* v1866 · die Pre-Flight-Karte wird neu gebaut (render in object-actions.js):
     Abruf-Box und Pillen dort neu füllen. „ändern ↑" im Reiter springt hoch. */
  window.addEventListener('dp:preflight-rendered', function () {
    try { zielAnwenden(); } catch (e) {}
    try { stufen(); } catch (e) {}
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#oe-ziel-aendern')) return;
    var bar = $('oab-bar') || $('oab-dp-stufen'); if (!bar) return;
    bar.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var p = $('oab-dp-stufen'); if (p) { p.classList.add('oe-blink'); setTimeout(function () { p.classList.remove('oe-blink'); }, 2400); }
  });
  window.addEventListener('dp:mb-ready', function () {
    setTimeout(function () { try { verkehrswertUebernahme(); } catch (e) {} try { automatik(); } catch (e) {} }, 1500);
  });
  /* ══ v1980 · DER VERLAUF GEHOERT ZUM OBJEKTWISSEN ════════════════════

     Marcel am 08.10.2026: „wichtig ist auch, dass natuerlich dieser
     Verlauf auch immer mit in das Objektwissen mit reingeht. Das haben
     wir ja irgendwie mit der Pilotanalyse gemacht."

     GEMESSEN, was der Co-Pilot heute bekommt (copilot.js, context()):

       pilot_analyse           seit v1847
       marktpreis_indikation   seit v1703
       die WERTERMITTLUNG      gar nicht

     Dabei liegt sie fertig da: die Wertanker-Liste fuehrt je Bericht
     Art, Wert, das fuehrende Verfahren samt Grund und seit v1979 den
     Rechenweg. An Parkstr. 9 sind das acht Eintraege aus vier Berichten.

     Der Chat fragte das Modell also zu einem Objekt, dessen
     Wertermittlung im Reiter daneben stand — genau der Befund, den v1847
     fuer die Pilot-Analyse behoben hat.

     Herausgegeben wird VERDICHTET: Art, Wert, Datum, fuehrend, Grund.
     Der Rechenweg bleibt drin, weil er die Frage „warum zwei
     verschiedene Ertragswerte?" beantwortet — aber nur die
     Positionsnamen und Betraege, nicht die ganze Staffel.

     > Gerechnet wird NICHTS. Nur gelesen, was die Leiste schon hat. */
  function verlauf() {
    var box = $('oe-vw');
    if (!box || !box._liste || !box._liste.length) return null;
    return box._liste.map(function (h) {
      return {
        art: h.art || null,
        wert_eur: h.wert != null ? Math.round(Number(h.wert)) : null,
        datum: h.created_at || null,
        fuehrend: !!h.fuehrend,
        fuehrend_grund: h.fuehrend || null ? (h.fuehrend_grund || null) : null,
        rechenweg: (h.weg || []).map(function (z) {
          return { pos: z && z.pos ? String(z.pos) : null, wert: z ? z.wert : null };
        }),
      };
    });
  }

  window.DealPilotObjektReiter = { automatik: automatik, gewerke: gewerke, stufen: stufen, lageVergleich: lageVergleich, abweichend: abweichend, modPunkte: modPunkte, verlauf: verlauf,
    /* v3073: die Stufe liest und setzt window.DpDetailgrad (stufe/setzen) */
    fehltFuer: fehltFuer, pflichtFuer: pflichtFuer, stufeAbrufen: stufeAbrufen,
    mbWahl: mbWahl, mbWaehlen: mbWaehlen,   /* v3078: Marktbericht-Stufe, freigegeben bis zum Detailgrad */
    /* v2079: die Beschriftungen mit exportiert - der Readycheck in
       deal-action-readycheck.js braucht sie, und eine zweite Namensliste
       dort waere genau die Doppelung, die pflichtFuer vermeidet. */
    FELDNAMEN: FELDNAMEN };
})();
