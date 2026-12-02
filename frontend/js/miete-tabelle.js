/* MT3 · 01.12.2026 · Knopf „Tabelle“ an der Vergleichsmiete (Reiter Miete, Mietspiegel-Zeile #ms-hinweis).
   Marcel: „wäre es auch sinnvoll eine Tabelle anzugeben … quasi ein Knopf ‚Tabelle‘ und ein Modal öffnet bei dem Objekt
   mit der Liste?“ Das Fenster zeigt die Vergleichsmiete der Wohnung für DIESE Gemeinde als Raster
   Baujahr × Modernisierungspunkte × Wohnfläche. Gerechnet wird nichts im Browser: jede Zelle kommt aus
   GET /marktbericht/mietspiegel/raster, und die Route ruft je Zelle dieselbe Rechnung wie /mietspiegel (mietanker.js).
   Die Merkmale (Lage, Ausstattung, Merkmale laut Mietspiegel, Standardstufe, Mikrolage, Zustand, Objektart) reisen
   über DpPotenzial.msMerkmalQuery() mit, also genau wie bei der Zahl in der App.
   Schließen nur über ×, „Schließen“ und Esc (Marcel 24.11.2026), Farben über die Whitelabel-Tokens. */
(function () {
  'use strict';
  var ID = 'dp-mt-fenster';
  function el(id) { return document.getElementById(id); }
  function wert(id) { var e = el(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; }
  function zahl(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : null; }
  function zahlPunkt(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dez(v) { return v > 0 ? v.toFixed(2).replace('.', ',') : ''; }

  /* Abfrage ohne die Größen, die das Raster selbst setzt (Baujahr, Fläche, Punkte) */
  function query() {
    var P = window.DpPotenzial;
    var q = P && typeof P.msMerkmalQuery === 'function' ? P.msMerkmalQuery() : '';
    return q.split('&').filter(function (x) { return x && !/^(mod_punkte|zieljahr|mietstg|markt_qm|baujahr|wfl|wfl_objekt|ist_qm)=/.test(x); })
      .map(function (x) { return '&' + x; }).join('');
  }
  function ags() { var P = window.DpPotenzial; return P && typeof P.agsJetzt === 'function' ? P.agsJetzt() : null; }

  /* Markierung: nächstliegende Zeile und Spalte zum Objekt */
  function naechste(liste, x) {
    if (!(x > 0)) return null;
    var best = null; liste.forEach(function (v) { if (best === null || Math.abs(v - x) < Math.abs(best - x)) best = v; }); return best;
  }
  function punkteStufe(liste, p) {
    if (p == null) return 0;
    var s = 0; liste.forEach(function (v) { if (p >= v) s = v; }); return s;
  }

  function zu() { var f = el(ID); if (f) f.remove(); document.removeEventListener('keydown', taste, true); }
  function taste(ev) { if (ev.key === 'Escape' && el(ID)) { ev.stopPropagation(); zu(); } }

  function rahmen(inhalt) {
    zu(); stil();
    var ov = document.createElement('div');
    ov.id = ID;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Mieten nach Baujahr und Größe');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100050;background:rgba(5,5,5,.55);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box';
    ov.innerHTML = '<div class="dp-mt-box" style="background:#FDFCFA;color:#050505;border-radius:14px;max-width:880px;width:100%;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 18px 60px rgba(0,0,0,.35);border-top:4px solid var(--wl-c9a84c, #C9A84C);font-family:Inter,system-ui,sans-serif">'
      + '<div style="display:flex;align-items:center;gap:10px;padding:14px 16px 10px;border-bottom:1px solid #EFE7D6">'
      + '<div style="flex:1;min-width:0"><div style="font-family:\'JetBrains Mono\',monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--wl-b8932f, #b8932f)">Vergleichsmiete nach Baujahr und Größe</div>'
      + '<div id="dp-mt-titel" style="font-family:\'Space Grotesk\',sans-serif;font-size:18px;font-weight:600">Mieten in dieser Gemeinde</div></div>'
      + '<button type="button" data-mt-zu aria-label="Schließen" style="border:0;background:transparent;font-size:24px;line-height:1;cursor:pointer;color:#050505;padding:4px 8px">×</button></div>'
      + '<div id="dp-mt-inhalt" style="overflow:auto;padding:12px 16px;flex:1 1 auto">' + inhalt + '</div>'
      + '<div style="padding:10px 16px 14px;border-top:1px solid #EFE7D6;text-align:right"><button type="button" data-mt-zu style="border:1px solid var(--wl-c9a84c, #C9A84C);background:var(--wl-c9a84c, #C9A84C);color:#050505;border-radius:8px;padding:8px 18px;font-weight:600;cursor:pointer">Schließen</button></div></div>';
    /* bewusst KEIN Schließen per Klick daneben */
    Array.prototype.forEach.call(ov.querySelectorAll('[data-mt-zu]'), function (b) { b.addEventListener('click', zu); });
    document.addEventListener('keydown', taste, true);
    document.body.appendChild(ov);
    var b = ov.querySelector('[data-mt-zu]'); if (b) try { b.focus(); } catch (e) {}
    return ov;
  }

  /* v5660 · Marcel 02.12.2026: Modernisierung in Worten („gut, mittel …“), die Punkte dahinter. Die Wörter sind die Grade
     nach Anlage 2 ImmoWertV aus DpModernisierung.grad() (modernisierung-herkunft.js), hier nur verkürzt beschriftet. */
  var KURZ = { 0: 'nicht modernisiert', 8: 'mittel', 14: 'überwiegend', 19: 'umfassend' };
  function gradText(p) {
    var M = window.DpModernisierung, lang = M && typeof M.grad === 'function' ? M.grad(p) : '';
    return { kurz: KURZ[p] || lang || (p + ' Punkte'), lang: lang || KURZ[p] || '' };
  }
  var DATEN = null, WAHL = 0;

  /* v5660 · Raster Baujahr × Wohnfläche für EINE Modernisierungsstufe (Auswahl oben), statt alle Stufen untereinander */
  function tabelleNeu(d, mp) {
    var bjObj = parseInt(wert('baujahr'), 10), wflObj = zahl(wert('wfl'));
    var bjM = naechste(d.baujahre, bjObj), flM = naechste(d.flaechen, wflObj), ptObj = punkteStufe(d.punkte, zahlPunkt(wert('mod_punkte')));
    var th = 'padding:7px 8px;font-family:\'JetBrains Mono\',monospace;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#6b6355;text-align:right;white-space:nowrap;background:#FDFCFA;position:sticky;top:0;z-index:1';
    var chips = '<div class="dp-mt-chips" role="radiogroup" aria-label="Modernisierung">' + d.punkte.map(function (p) {
      var g = gradText(p), an = p === mp;
      return '<button type="button" class="btn-clean" role="radio" aria-checked="' + an + '" data-mt-mp="' + p + '" title="' + esc(g.lang + ', ' + p + ' Punkte nach Anlage 2 ImmoWertV') + '">'
        + esc(g.kurz) + ' <span class="dp-mt-p">(' + p + ' P.)</span>' + (p === ptObj ? ' <span class="dp-mt-dein">dein Objekt</span>' : '') + '</button>';
    }).join('') + '</div>';
    var h = chips + '<div class="dp-mt-scroll"><table data-dptk-nein class="dp-mt-tab"><thead><tr><th style="' + th + ';text-align:left;left:0;z-index:2">Baujahr</th>'
      + d.flaechen.map(function (f) { return '<th style="' + th + (f === flM ? ';color:var(--wl-b8932f, #b8932f)' : '') + '">' + f + ' m²</th>'; }).join('') + '</tr></thead><tbody>';
    d.baujahre.forEach(function (bj) {
      var z = d.zeilen.filter(function (x) { return x.baujahr === bj && x.punkte === mp; })[0]
        || d.zeilen.filter(function (x) { return x.baujahr === bj && x.punkte === 0; })[0];   /* Neubau: nur ohne Punkte gerechnet */
      if (!z) return;
      var neubau = z.punkte !== mp;
      var obj = bj === bjM;
      h += '<tr' + (obj ? ' class="dp-mt-obj"' : '') + '><td class="dp-mt-bj">' + bj + (neubau ? '<small>Neubau</small>' : '') + '</td>'
        + z.werte.map(function (w) {
          var hier = obj && w.wfl === flM && (mp === ptObj || neubau);
          var st = hier ? ' class="dp-mt-hier"' : '';
          if (!(w.mittel > 0)) return '<td' + st + ' style="color:#9a917f" title="' + esc(w.hinweis || '') + '">kein Wert</td>';
          return '<td' + st + '><b>' + (w.ca ? '<span class="dp-mt-lang">ca. </span>' : '') + dez(w.mittel) + '</b>'
            + (w.unten > 0 && w.oben > 0 ? '<small>' + dez(w.unten) + ' bis ' + dez(w.oben) + '</small>' : '') + '</td>';
        }).join('') + '</tr>';
    });
    h += '</tbody></table></div>';
    var quelle = d.etikett || d.herkunft || (d.quelle === 'naeherung' ? 'DealPilot-Näherung aus amtlichen Mietdaten der Gemeinde' : 'Mietspiegel der Gemeinde');
    h += '<p class="dp-mt-fuss">Nettokaltmiete in €/m² Wohnfläche, Mittelwert und darunter die Spanne. Quelle: ' + esc(quelle)
      + (d.stand ? ', Stand ' + esc(String(d.stand).replace(/^(\d{4})-(\d{2}).*$/, '$2/$1')) : '') + '. '
      + 'Modernisierung nach Anlage 2 ImmoWertV. Lage, Ausstattung und Merkmale wie am Objekt eingetragen'
      + (bjObj > 1000 ? '. Markiert ist die Zelle, die deinem Objekt am nächsten liegt (Baujahr ' + bjObj + (wflObj > 0 ? ', ' + String(wflObj).replace('.', ',') + ' m²' : '') + ')' : '') + '.</p>';
    return h;
  }
  function zeichnen() {
    var box = el('dp-mt-inhalt'); if (!box || !DATEN) return;
    box.innerHTML = tabelleNeu(DATEN, WAHL);
    Array.prototype.forEach.call(box.querySelectorAll('[data-mt-mp]'), function (b) {
      b.addEventListener('click', function () { WAHL = parseInt(b.getAttribute('data-mt-mp'), 10) || 0; zeichnen(); var n = el('dp-mt-inhalt').querySelector('[data-mt-mp="' + WAHL + '"]'); if (n) try { n.focus(); } catch (e) {} });
    });
  }

  function tabelle(d) {   /* MT3, bis v5650 · bleibt als Rückfall für Antworten im alten Format */
    var bjObj = parseInt(wert('baujahr'), 10), wflObj = zahl(wert('wfl')), ptObj = zahlPunkt(wert('mod_punkte'));
    var bjM = naechste(d.baujahre, bjObj), flM = naechste(d.flaechen, wflObj), ptM = punkteStufe(d.punkte, ptObj);
    if (bjM >= 2015) ptM = 0;
    var th = 'padding:6px 8px;font-family:\'JetBrains Mono\',monospace;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#6b6355;text-align:right;white-space:nowrap';
    var h = '<table data-dptk-nein style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr>'
      + '<th style="' + th + ';text-align:left">Baujahr</th><th style="' + th + ';text-align:left"><span class="dp-mt-lang">Modernisierung</span><span class="dp-mt-kurz">Mod.</span></th>'
      + d.flaechen.map(function (f) { return '<th style="' + th + (f === flM ? ';color:var(--wl-b8932f, #b8932f)' : '') + '">' + f + ' m²</th>'; }).join('') + '</tr></thead><tbody>';
    var vorher = null;
    d.zeilen.forEach(function (z) {
      var neu = z.baujahr !== vorher; vorher = z.baujahr;
      var zeileObj = z.baujahr === bjM && z.punkte === ptM;
      h += '<tr style="' + (neu ? 'border-top:1px solid #EFE7D6;' : '') + (zeileObj ? 'background:#FBF6E9;' : '') + '">'
        + '<td style="padding:6px 8px;font-weight:' + (neu ? '600' : '400') + ';color:' + (neu ? '#050505' : 'transparent') + '">' + (z.baujahr >= 2015 ? 'ab ' + z.baujahr : z.baujahr) + '</td>'
        + '<td style="padding:6px 8px;color:#6b6355;white-space:nowrap">' + (z.punkte ? '<span class="dp-mt-lang">' + z.punkte + ' Punkte</span><span class="dp-mt-kurz">' + z.punkte + ' P.</span>' : (z.baujahr >= 2015 ? 'Neubau' : 'keine')) + '</td>'
        + z.werte.map(function (w) {
          var hier = zeileObj && w.wfl === flM;
          var st = 'padding:6px 8px;text-align:right;white-space:nowrap' + (hier ? ';outline:2px solid var(--wl-c9a84c, #C9A84C);outline-offset:-2px;border-radius:4px;font-weight:700' : '');
          if (!(w.mittel > 0)) return '<td style="' + st + ';color:#9a917f" title="' + esc(w.hinweis || '') + '">kein Wert</td>';
          return '<td style="' + st + '">' + (w.ca ? '<span class="dp-mt-lang">ca. </span>' : '') + dez(w.mittel) + '<span class="dp-mt-lang"> €</span>'
            + (w.unten > 0 && w.oben > 0 ? '<div style="font-size:10.5px;color:#6b6355;font-weight:400">' + dez(w.unten) + ' bis ' + dez(w.oben) + '</div>' : '') + '</td>';
        }).join('') + '</tr>';
    });
    h += '</tbody></table>';
    var quelle = d.etikett || d.herkunft || (d.quelle === 'naeherung' ? 'DealPilot-Näherung aus amtlichen Mietdaten der Gemeinde' : 'Mietspiegel der Gemeinde');
    h += '<p style="margin:12px 0 0;font-size:12px;color:#3a352c;line-height:1.5">Nettokaltmiete in €/m² Wohnfläche, Mittelwert und darunter die Spanne. '
      + 'Quelle: ' + esc(quelle) + (d.stand ? ', Stand ' + esc(String(d.stand).replace(/^(\d{4})-(\d{2}).*$/, '$2/$1')) : '') + '. '
      + 'Modernisierung in Punkten nach Anlage 2 ImmoWertV. Die markierte Zelle liegt deinem Objekt am nächsten'
      + (bjObj > 1000 ? ' (Baujahr ' + bjObj + (wflObj > 0 ? ', ' + String(wflObj).replace('.', ',') + ' m²' : '') + (ptObj != null ? ', ' + String(ptObj).replace('.', ',') + ' Punkte' : '') + ')' : '') + '. '
      + 'Lage, Ausstattung und Merkmale wie am Objekt eingetragen.</p>';
    return h;
  }

  function oeffnen() {
    var g = ags();
    if (!g) { rahmen('<p style="margin:0">Für diese Adresse ist die Gemeinde noch nicht bekannt. Trag bitte zuerst die Postleitzahl ein.</p>'); return; }
    rahmen('<p style="margin:0;color:#6b6355">Die Tabelle wird gerechnet …</p>');
    if (!window.Auth || typeof Auth.apiCall !== 'function') return;
    Auth.apiCall('/marktbericht/mietspiegel/raster?ags=' + encodeURIComponent(g) + query(), { method: 'GET' }).then(function (d) {
      var box = el('dp-mt-inhalt'); if (!box) return;
      if (!d || d.error || !Array.isArray(d.zeilen)) { box.innerHTML = '<p style="margin:0">Die Tabelle ließ sich gerade nicht rechnen. Bitte später noch einmal versuchen.</p>'; return; }
      var t = el('dp-mt-titel'); if (t && d.gemeinde) t.textContent = 'Mieten in ' + d.gemeinde;
      if (Array.isArray(d.punkte) && d.punkte.length) {
        DATEN = d; WAHL = punkteStufe(d.punkte, zahlPunkt(wert('mod_punkte')));
        zeichnen();
      } else box.innerHTML = tabelle(d);
    }).catch(function () {
      var box = el('dp-mt-inhalt'); if (box) box.innerHTML = '<p style="margin:0">Die Tabelle ließ sich gerade nicht rechnen. Bitte später noch einmal versuchen.</p>';
    });
  }

  /* Knopf an die Mietspiegel-Zeile hängen (potenzial.js msHinweis zeichnet sie neu, deshalb jedes Mal) */
  /* gemessen 01.12.2026: die globale Knopf-Regel der App setzt padding 10px 16px, daher eigene Regeln mit Vorrang */
  function stil() {
    if (el('dp-mt-stil')) return;
    var st = document.createElement('style'); st.id = 'dp-mt-stil';
    st.textContent = '[data-mt-knopf]{padding:2px 10px!important;min-height:0!important;height:auto!important;line-height:1.5!important;font-size:11.5px!important;width:auto!important;box-shadow:none!important}'
      + '.zahl [data-mt-knopf]{display:block!important;margin:6px 0 0!important}'
      + '#dp-mt-fenster button{min-height:0!important;height:auto!important;width:auto!important;box-shadow:none!important}'
      + '#dp-mt-fenster .dp-mt-box{max-height:92vh}'
      + '.dp-mt-kurz{display:none}'
      /* v5660 · Auswahl der Modernisierung und großes Raster */
      + '#dp-mt-fenster .dp-mt-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}'
      + '#dp-mt-fenster .dp-mt-chips button{border:1px solid #E6DCC6!important;background:#fff!important;color:#3a352c!important;border-radius:999px!important;padding:6px 12px!important;font:600 12.5px Inter,system-ui,sans-serif!important;cursor:pointer;line-height:1.3!important}'
      + '#dp-mt-fenster .dp-mt-chips button[aria-checked="true"]{background:#050505!important;color:#FDFCFA!important;border-color:#050505!important;box-shadow:inset 0 -2px 0 var(--wl-c9a84c, #C9A84C)!important}'
      + '#dp-mt-fenster .dp-mt-p{font-weight:400;opacity:.7}'
      + '#dp-mt-fenster .dp-mt-dein{font:600 9.5px \'JetBrains Mono\',monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--wl-b8932f, #b8932f);margin-left:2px}'
      + '#dp-mt-fenster .dp-mt-chips button[aria-checked="true"] .dp-mt-dein{color:var(--wl-e8cc7a, #E8CC7A)}'
      + '#dp-mt-fenster .dp-mt-scroll{overflow:auto;border:1px solid #EFE7D6;border-radius:10px;max-height:58vh}'
      + '#dp-mt-fenster .dp-mt-tab{border-collapse:separate;border-spacing:0;width:100%;font-size:13px;font-variant-numeric:tabular-nums}'
      + '#dp-mt-fenster .dp-mt-tab td{padding:7px 8px;text-align:right;white-space:nowrap;border-top:1px solid #F3ECDD}'
      + '#dp-mt-fenster .dp-mt-tab td small{display:block;font-size:10.5px;color:#6b6355;font-weight:400}'
      + '#dp-mt-fenster .dp-mt-tab td b{font-weight:600}'
      + '#dp-mt-fenster .dp-mt-bj{text-align:left!important;font-weight:600;position:sticky;left:0;background:#FDFCFA;z-index:1}'
      + '#dp-mt-fenster .dp-mt-bj small{font:400 9.5px \'JetBrains Mono\',monospace;letter-spacing:.04em;text-transform:uppercase}'
      + '#dp-mt-fenster .dp-mt-obj td{background:#FBF6E9}'
      + '#dp-mt-fenster .dp-mt-hier{outline:2px solid var(--wl-c9a84c, #C9A84C);outline-offset:-2px;border-radius:4px}'
      + '#dp-mt-fenster .dp-mt-hier b{font-weight:700}'
      + '#dp-mt-fenster .dp-mt-fuss{margin:12px 0 0;font-size:12px;color:#3a352c;line-height:1.5}'
      /* 390 px: gemessen 436 px Tabellenbreite bei 362 px Platz, deshalb kurze Beschriftungen und engere Zellen */
      + '@media (max-width:520px){#dp-mt-fenster{padding:6px!important}#dp-mt-inhalt{padding:8px 8px!important}#dp-mt-fenster table{font-size:12px!important}'
      + '#dp-mt-fenster td,#dp-mt-fenster th{padding:5px 3px!important}.dp-mt-lang{display:none!important}.dp-mt-kurz{display:inline!important}#dp-mt-fenster td div{font-size:9.5px!important}}';
    document.head.appendChild(st);
  }
  function knopf(h) {
    if (!h || h.querySelector('[data-mt-knopf]')) return;
    stil();
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-clean'; b.setAttribute('data-mt-knopf', '1');   /* btn-clean: von der Sammelregel .sec button:not(...) ausgenommen */ b.textContent = 'Nach Baujahr und Größe';   /* v5660, vorher „Tabelle“ */
    b.title = 'Vergleichsmiete dieser Gemeinde nach Baujahr, Wohnfläche und Modernisierung';
    b.style.cssText = 'margin-left:8px;border:1px solid var(--wl-c9a84c, #C9A84C);background:transparent;color:var(--wl-b8932f, #b8932f);border-radius:6px;padding:2px 10px;font-size:11.5px;font-weight:600;cursor:pointer;vertical-align:baseline';
    b.addEventListener('click', function (ev) { ev.preventDefault(); oeffnen(); });
    h.appendChild(b);
  }

  window.DpMieteTabelle = { oeffnen: oeffnen, knopf: knopf, zu: zu };
})();
