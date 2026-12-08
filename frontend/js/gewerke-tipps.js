'use strict';
/* v6590 · gewerke-tipps-1 · Stufenbeschreibung je Gewerk und Mehrfachauswahl
   ─────────────────────────────────────────────────────────────────────────
   Marcel 08.12.2026: „Es wäre super, wenn man, wenn man die Tipps anhat und mit
   der Maus über Gewerke und Ausstattung über Standardstufen fährt, eine
   Beschreibung bekommt, was die unterschiedlichen Stufen sind. Geht bei
   Fußböden eigentlich auch eine Mehrfachauswahl?“

   - Reiter Objekt, Karte „Gewerke & Ausstattung“, Spalte Standardstufe
     (#oe-gewerke, Selects ausst_*). Neben jedem Select ein kleiner Knopf
     „1–5“; er öffnet die Tafel mit den fünf amtlichen Beschreibungen
     (Texte NUR aus js/data/gebaeudestandard-anlage4.js, nie abgeschrieben).
   - Tipps an (DpTip.getMode() !== 'off', Schalter der Tooltip-Engine): die
     Tafel öffnet beim Überfahren des Selects oder des Knopfs mit der Maus.
     Tipps aus: nur auf Klick/Tippen am Knopf. Am Handy (kein Hover) immer
     per Tippen, als Blatt am unteren Rand.
   - Eine Zeile anklicken setzt die Stufe. „Gemischt“ schaltet auf
     Mehrfachauswahl: mehrere Stufen ankreuzen, der Wägungsanteil wird
     gleichmäßig aufgeteilt (SW-RL 2012 Anlage 2). Gespeichert in
     #ausst_anteile (JSON { fussboeden: [3, 4] }); das Select trägt das auf
     halbe Stufen gerundete Mittel, damit jede bisherige Stelle (RND,
     Score, Vorschlag, Bericht) weiter einen Wert liest. Gerechnet wird
     die Mehrfachauswahl NUR im Sachwert (nhk2010.gewogenerKennwert), und nur,
     wenn das Mittel zur Stufe im Select passt. Wer das Select von Hand
     ändert, löscht die Mehrfachauswahl dieses Gewerks.
   Farben: var(--gold) (Whitelabel), keine Gold-Literale. */
(function () {
  if (window.DpGewerkeTipps) return;
  var D = function () { return window.DpGebaeudestandard || null; };
  var ANT_ID = 'ausst_anteile';
  var tafel = null, tafelFeld = null, zuTimer = null, aufTimer = null, mehrModus = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tippsAn() { try { return !(window.DpTip && DpTip.getMode && DpTip.getMode() === 'off'); } catch (e) { return true; } }
  function hoverGeraet() { try { return window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return true; } }
  function schmal() { return (window.innerWidth || 1280) <= 640; }

  /* ── Mehrfachauswahl lesen/schreiben ─────────────────────────────── */
  function anteileLesen() {
    var el = $(ANT_ID); if (!el || !el.value) return {};
    try { var o = JSON.parse(el.value); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
  }
  function anteileSchreiben(o) {
    var el = $(ANT_ID); if (!el) return;
    var sauber = {};
    Object.keys(o || {}).forEach(function (k) { if (Array.isArray(o[k]) && o[k].length >= 2) sauber[k] = o[k]; });
    el.value = Object.keys(sauber).length ? JSON.stringify(sauber) : '';
    try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
  }
  function mittelHalb(a) { var m = a.reduce(function (x, y) { return x + y; }, 0) / a.length; return Math.round(m * 2) / 2; }
  /* Mehrfachauswahl eines Gewerks — nur gültig, wenn das Select noch das Mittel trägt */
  function stufenVon(g) {
    var a = anteileLesen()[g.key];
    if (!Array.isArray(a) || a.length < 2) return null;
    var sel = $(g.feld); var v = sel ? parseFloat(String(sel.value).replace(',', '.')) : NaN;
    return (Number.isFinite(v) && Math.abs(mittelHalb(a) - v) < 1e-9) ? a.slice().sort() : null;
  }
  function selectSetzen(sel, wert) {
    sel.value = String(wert);
    sel.__dpGtIntern = true;
    try { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } finally { sel.__dpGtIntern = false; }
  }

  /* ── Knopf neben jedem Select ────────────────────────────────────── */
  function knopfText(g) {
    var st = stufenVon(g);
    return st ? st.join('+') : 'ⓘ';   /* kompakt: die Spalte ist bei 1280 px knapp (gemessen: Gewicht-Spalte rutschte raus) */
  }
  function knoepfe() {
    var d = D(); if (!d || !$('oe-gewerke')) return;
    d.gewerke.forEach(function (g) {
      var sel = $(g.feld); if (!sel) return;
      var b = sel.parentNode.querySelector('.dp-gt-knopf');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.className = 'dp-gt-knopf'; b.setAttribute('data-gt-feld', g.feld);
        b.setAttribute('aria-label', 'Stufen ' + g.name + ' erklärt (Anlage 4 ImmoWertV)');
        sel.parentNode.classList.add('dp-gt-zelle');
        sel.parentNode.appendChild(b);
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (tafel && tafelFeld === g.feld) zu(); else auf(g.feld, b, true); });
        b.addEventListener('mouseenter', function () { if (hoverGeraet() && tippsAn()) planeAuf(g.feld, b); });
        b.addEventListener('mouseleave', planeZu);
        sel.addEventListener('mouseenter', function () { if (hoverGeraet() && tippsAn()) planeAuf(g.feld, sel); });
        sel.addEventListener('mouseleave', planeZu);
        sel.addEventListener('mousedown', function () { clearTimeout(aufTimer); if (tafel && !tafel.__fest) zu(); });   /* die native Liste nicht verdecken */
        sel.addEventListener('change', function () {
          if (sel.__dpGtIntern) return;
          var o = anteileLesen(); if (o[g.key]) { delete o[g.key]; anteileSchreiben(o); }   /* Hand am Select = Einzelstufe */
          beschriften();
        });
      }
      var st = stufenVon(g);
      b.textContent = knopfText(g);
      b.classList.toggle('gemischt', !!st);
      b.title = st ? 'Gemischt: Stufen ' + st.join(', ') + ' je zu gleichen Teilen. Klicken zum Ändern.' : 'Was bedeuten die Stufen? (Anlage 4 ImmoWertV)';
    });
  }
  function beschriften() { knoepfe(); if (tafel && tafelFeld) zeichne(); }

  /* ── Tafel ───────────────────────────────────────────────────────── */
  function planeAuf(feld, anker) { clearTimeout(zuTimer); clearTimeout(aufTimer); aufTimer = setTimeout(function () { auf(feld, anker, false); }, tafel ? 0 : 220); }
  function planeZu() { clearTimeout(aufTimer); if (!tafel || tafel.__fest) return; clearTimeout(zuTimer); zuTimer = setTimeout(zu, 280); }
  function zu() {
    clearTimeout(zuTimer); clearTimeout(aufTimer);
    if (tafel) { tafel.remove(); tafel = null; tafelFeld = null; }
    document.removeEventListener('mousedown', aussen, true); document.removeEventListener('keydown', taste, true);
  }
  function aussen(e) { if (!tafel) return; if (tafel.contains(e.target) || (e.target.closest && e.target.closest('.dp-gt-knopf'))) return; zu(); }
  function taste(e) { if (e.key === 'Escape') zu(); }

  function auf(feld, anker, fest) {
    var d = D(); if (!d) return;
    var g = d.gewerk(feld); if (!g) return;
    if (!tafel || tafelFeld !== feld) {
      zu();
      tafel = document.createElement('div');
      tafel.className = 'dp-gt-tafel' + (schmal() ? ' blatt' : '');
      tafel.setAttribute('role', 'dialog'); tafel.setAttribute('aria-label', 'Standardstufen ' + g.name);
      tafel.addEventListener('mouseenter', function () { clearTimeout(zuTimer); });
      tafel.addEventListener('mouseleave', planeZu);
      tafel.addEventListener('click', klick);
      document.body.appendChild(tafel);
      tafelFeld = feld;
      mehrModus = !!stufenVon(g);
      setTimeout(function () { document.addEventListener('mousedown', aussen, true); document.addEventListener('keydown', taste, true); }, 10);
    }
    if (fest) tafel.__fest = true;
    tafel.__anker = anker;
    zeichne();
  }

  function zeichne() {
    var d = D(); var g = d && d.gewerk(tafelFeld); if (!g || !tafel) return;
    var sel = $(g.feld);
    var v = sel ? parseFloat(String(sel.value).replace(',', '.')) : NaN;
    var st = stufenVon(g);
    var gewaehlt = st || (Number.isFinite(v) ? (v % 1 ? [Math.floor(v), Math.ceil(v)] : [v]) : []);
    var mfh = /^(MFH|WGH|GEW)/i.test(String(($('objart') || {}).value || ''));
    var h = '<div class="dp-gt-kopf"><span class="dp-gt-titel">' + esc(g.name) + ' <span class="dp-gt-anteil">Wägungsanteil ' + g.anteil + ' %</span></span>'
      + '<button type="button" class="dp-gt-zu" data-gt="zu" aria-label="Schließen">✕</button></div>'
      + '<div class="dp-gt-modus"><button type="button" data-gt="einzel" class="' + (mehrModus ? '' : 'an') + '">Eine Stufe</button>'
      + '<button type="button" data-gt="mehr" class="' + (mehrModus ? 'an' : '') + '">Gemischt (mehrere)</button></div>'
      + '<ol class="dp-gt-liste">';
    g.stufen.forEach(function (text, i) {
      var n = i + 1, an = gewaehlt.indexOf(n) >= 0;
      h += '<li><button type="button" class="dp-gt-stufe' + (an ? ' an' : '') + '" data-gt-stufe="' + n + '" aria-pressed="' + an + '">'
        + '<span class="dp-gt-n">' + (mehrModus ? '<span class="dp-gt-box">' + (an ? '✓' : '') + '</span>' : '') + n + '</span>'
        + '<span class="dp-gt-text">' + esc(text) + '</span></button></li>';
    });
    h += '</ol>';
    if (mehrModus) {
      h += '<p class="dp-gt-fuss">' + (st ? 'Je ' + String(Math.round(g.anteil / st.length * 100) / 100).replace('.', ',') + ' % auf Stufe ' + st.join(', ')
        + ' (gleichmäßig). Im Feld steht das Mittel ' + String(mittelHalb(st)).replace('.', ',') + '.'
        : 'Mindestens zwei Stufen ankreuzen. Der Wägungsanteil wird gleichmäßig aufgeteilt.') + '</p>';
    } else if (Number.isFinite(v) && v % 1) {
      h += '<p class="dp-gt-fuss">Halbe Stufe ' + String(v).replace('.', ',') + ' = je zur Hälfte Stufe ' + Math.floor(v) + ' und ' + Math.ceil(v) + '.</p>';
    }
    h += '<p class="dp-gt-quelle">' + esc(d.quelle) + (mfh ? '. Für Mehrfamilienhäuser beschreibt Abschnitt III Nr. 2 nur die Stufen 3 bis 5.' : '') + '</p>';
    tafel.innerHTML = h;
    lage();
  }

  function lage() {
    if (!tafel) return;
    if (tafel.classList.contains('blatt')) { tafel.style.left = ''; tafel.style.top = ''; return; }
    var a = tafel.__anker; if (!a || !a.getBoundingClientRect) return;
    var r = a.getBoundingClientRect(), b = tafel.offsetWidth || 420, hgt = tafel.offsetHeight || 300;
    var vw = window.innerWidth, vh = window.innerHeight;
    /* links neben der Zelle (die native Liste des Selects öffnet nach unten), sonst darunter */
    var left = r.left - b - 10, top = r.top + r.height / 2 - hgt / 2;
    if (left < 8) { left = Math.min(Math.max(8, r.right - b), vw - b - 8); top = r.bottom + 6; if (top + hgt > vh - 8) top = r.top - hgt - 6; }
    top = Math.max(8, Math.min(top, vh - hgt - 8));
    tafel.style.left = (left + window.scrollX) + 'px';
    tafel.style.top = (top + window.scrollY) + 'px';
  }

  function klick(e) {
    var t = e.target.closest && e.target.closest('[data-gt],[data-gt-stufe]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var d = D(); var g = d && d.gewerk(tafelFeld); var sel = g && $(g.feld); if (!sel) return;
    tafel.__fest = true;
    var was = t.getAttribute('data-gt');
    if (was === 'zu') { zu(); return; }
    if (was === 'einzel' || was === 'mehr') {
      mehrModus = (was === 'mehr');
      if (!mehrModus) { var o0 = anteileLesen(); if (o0[g.key]) { delete o0[g.key]; anteileSchreiben(o0); } }
      beschriften(); return;
    }
    var n = Number(t.getAttribute('data-gt-stufe'));
    if (!mehrModus) {
      var o1 = anteileLesen(); if (o1[g.key]) { delete o1[g.key]; anteileSchreiben(o1); }
      selectSetzen(sel, n); beschriften(); return;
    }
    var o = anteileLesen();
    var akt = stufenVon(g) || (function () { var v = parseFloat(String(sel.value).replace(',', '.')); return Number.isFinite(v) && v % 1 === 0 ? [v] : []; })();
    var i = akt.indexOf(n); if (i >= 0) akt.splice(i, 1); else akt.push(n);
    akt.sort();
    if (akt.length >= 2) { o[g.key] = akt; anteileSchreiben(o); selectSetzen(sel, mittelHalb(akt)); }
    else { delete o[g.key]; anteileSchreiben(o); if (akt.length === 1) selectSetzen(sel, akt[0]); }
    beschriften();
  }

  /* ── Stil (Whitelabel: nur var(--gold)) ──────────────────────────── */
  function stil() {
    if ($('dp-gt-stil')) return;
    var s = document.createElement('style'); s.id = 'dp-gt-stil';
    s.textContent = [
      /* .f ist im Formular eine Spalte (Label über Feld): Select und Knopf hier ausdrücklich nebeneinander (gemessen: Knopf brach unter das Select) */
      'table.oe-gewerke .f.oe-cell.dp-gt-zelle{display:flex !important;flex-direction:row !important;flex-wrap:nowrap !important;align-items:center;gap:6px}',
      'table.oe-gewerke .f.oe-cell.dp-gt-zelle > select{flex:1 1 auto;min-width:0;width:auto !important}',
      /* Handy (<= 520 px, style.css macht je Gewerk einen Block mit Beschriftung über dem Feld): Beschriftung volle Breite, darunter Select und Knopf (gemessen: Select rutschte rechts aus der Karte) */
      '@media (max-width:520px){html body #oe-karte-gewerke #oe-gewerke tr{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important}html body #oe-karte-gewerke #oe-gewerke .f.oe-cell.dp-gt-zelle{flex-wrap:wrap !important}html body #oe-karte-gewerke #oe-gewerke .f.oe-cell.dp-gt-zelle > .oe-sr{flex:0 0 100%}html body #oe-karte-gewerke #oe-gewerke .f.oe-cell.dp-gt-zelle > select{flex:1 1 0 !important;width:auto !important;min-width:0 !important}}',
      '.dp-gt-knopf{flex:0 0 auto;border:1px solid color-mix(in srgb,var(--gold) 45%,transparent);background:color-mix(in srgb,var(--gold) 8%,#fff);color:var(--ch,#2A2727);font:600 10.5px "JetBrains Mono",monospace;border-radius:11px;padding:2px 6px;min-width:22px;min-height:22px;text-align:center;cursor:pointer;white-space:nowrap;line-height:1.2}',
      '.dp-gt-knopf:hover,.dp-gt-knopf:focus-visible{background:color-mix(in srgb,var(--gold) 20%,#fff);outline:none}',
      '.dp-gt-knopf.gemischt{background:var(--gold);color:#fff;border-color:var(--gold)}',
      'body.dp-tt-off .dp-gt-knopf{opacity:.7}',
      '.dp-gt-tafel{position:absolute;z-index:10001;width:440px;max-width:calc(100vw - 32px);max-height:calc(100vh - 16px);overflow:auto;background:#fff;border:1px solid color-mix(in srgb,var(--gold) 40%,transparent);border-radius:8px;box-shadow:0 8px 24px rgba(42,39,39,.18),0 2px 6px rgba(42,39,39,.10);font-size:12.5px;line-height:1.45;color:var(--ch,#2A2727)}',
      '.dp-gt-tafel.blatt{position:fixed;left:16px;right:16px;bottom:16px;top:auto;width:auto;max-height:72vh}',
      '.dp-gt-kopf{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;background:linear-gradient(135deg,color-mix(in srgb,var(--gold) 12%,transparent),color-mix(in srgb,var(--gold) 4%,transparent));border-bottom:1px solid color-mix(in srgb,var(--gold) 22%,transparent);position:sticky;top:0}',
      '.dp-gt-titel{font-weight:600;font-size:13px}',
      '.dp-gt-anteil{font:500 10.5px "JetBrains Mono",monospace;color:var(--muted,#7A7370);margin-left:6px}',
      '.dp-gt-zu{border:0;background:transparent;color:var(--muted,#7A7370);cursor:pointer;font-size:14px;padding:4px 8px;border-radius:4px;min-width:32px;min-height:32px}',
      '.dp-gt-modus{display:flex;gap:6px;padding:8px 12px 2px}',
      '.dp-gt-modus button{flex:1 1 0;border:1px solid var(--border,#E0DBD3);background:#fff;border-radius:6px;padding:5px 8px;font-size:12px;cursor:pointer;color:var(--ch,#2A2727);min-height:30px}',
      '.dp-gt-modus button.an{border-color:var(--gold);background:color-mix(in srgb,var(--gold) 14%,#fff);font-weight:600}',
      '.dp-gt-liste{list-style:none;margin:0;padding:6px 8px 4px}',
      '.dp-gt-stufe{display:flex;gap:10px;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:6px;padding:6px 8px;cursor:pointer;color:inherit;font:inherit}',
      '.dp-gt-stufe:hover,.dp-gt-stufe:focus-visible{background:color-mix(in srgb,var(--gold) 10%,#fff);border-color:color-mix(in srgb,var(--gold) 35%,transparent);outline:none}',
      '.dp-gt-stufe.an{background:color-mix(in srgb,var(--gold) 16%,#fff);border-color:var(--gold)}',
      '.dp-gt-n{flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;font:600 12px "JetBrains Mono",monospace;min-width:18px;padding-top:1px}',
      '.dp-gt-box{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border:1px solid var(--gold);border-radius:3px;font-size:10px;line-height:1;background:#fff}',
      '.dp-gt-text{flex:1 1 auto}',
      '.dp-gt-fuss{margin:2px 12px 4px;font-size:11.5px;color:var(--ch,#2A2727)}',
      '.dp-gt-quelle{margin:2px 12px 10px;font-size:10.5px;color:var(--muted,#7A7370)}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function start() {
    stil();
    knoepfe();
    window.addEventListener('dp:object-ready', function () { setTimeout(beschriften, 50); setTimeout(beschriften, 900); });
    window.addEventListener('resize', function () { if (tafel) { tafel.classList.toggle('blatt', schmal()); lage(); } });
    window.addEventListener('scroll', function () { if (tafel && !tafel.classList.contains('blatt')) { if (tafel.__fest) lage(); else zu(); } }, true);
    /* Werte kommen per loadData ohne Ereignis: beim Öffnen des Reiters und bei jedem Fokus nachziehen */
    document.addEventListener('focusin', function (e) { if (e.target && e.target.id && /^ausst_/.test(e.target.id)) knoepfe(); });
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('[data-tab],.tab,.tabs button')) setTimeout(knoepfe, 120); }, true);
  }

  window.DpGewerkeTipps = { VERSION: 'v6590', auf: function (feld) { var s = $(feld); if (s) auf(feld, s, true); }, zu: zu, beschriften: beschriften,
    anteile: anteileLesen, stufenVon: function (feld) { var d = D(); var g = d && d.gewerk(feld); return g ? stufenVon(g) : null; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
