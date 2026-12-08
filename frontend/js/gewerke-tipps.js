'use strict';
/* v6590 · gewerke-tipps-1 · Stufenbeschreibung je Gewerk und Mehrfachauswahl
   v6720 · gewerke-praxis-1 · ohne ⓘ-Knopf, einstellbare Anteile, eigene MFH-Texte
   ─────────────────────────────────────────────────────────────────────────
   Marcel 08.12.2026: „Es wäre super, wenn man, wenn man die Tipps anhat und mit
   der Maus über Gewerke und Ausstattung über Standardstufen fährt, eine
   Beschreibung bekommt, was die unterschiedlichen Stufen sind. Geht bei
   Fußböden eigentlich auch eine Mehrfachauswahl?“
   Marcel 08.12.2026 (v6720): „du hast jetzt ein i hinter jedes Feld der
   Standardstufe gesetzt, das bitte raus, weil die Beschreibung haben wir ja,
   wenn wir mit der Maus drüber fahren.“

   - Reiter Objekt, Karte „Gewerke & Ausstattung“, Spalte Standardstufe
     (#oe-gewerke, Selects ausst_*). KEIN Knopf mehr neben dem Select (v6720).
   - Tipps an (DpTip.getMode() !== 'off', Schalter der Tooltip-Engine): die
     Tafel öffnet beim Überfahren des Selects oder des Gewerk-Namens (erste
     Spalte). Tipps aus: öffnet beim Überfahren nicht.
   - Klick/Tippen auf den Gewerk-Namen (td.oe-g, am Handy auch die Beschriftung
     über dem Select) öffnet die Tafel fest - so bleibt „Gemischt“ auch mit
     Tipps aus und am Handy erreichbar. Das Select selbst öffnet nie per Tippen,
     damit die normale Auswahl unverändert funktioniert.
   - Texte NUR aus js/data/gebaeudestandard-anlage4.js. Mehrfamilienhaus
     (objart MFH/WGH): Texte der Anlage 4 III Nr. 2, nur Stufe 3 bis 5.
   - Eine Zeile anklicken setzt die Stufe. „Gemischt“: mehrere Stufen ankreuzen,
     je Stufe ein Anteil in Prozent des Gewerks (Vorgabe gleichmäßig). Das
     amtliche Beispiel teilt die Heizung 0,6/0,4 (ImmoWertA zu Anlage 4,
     IV.(III).5). Gespeichert in #ausst_anteile: gleichmäßig als Liste
     { fussboeden: [3, 4] }, sonst { heizung: { "3": 60, "4": 40 } }. Das Select
     trägt das gewogene Mittel auf halbe Stufen. Gerechnet wird die Mischung nur
     im Sachwert (nhk2010.gewogenerKennwert), und nur, wenn das Mittel zur Stufe
     im Select passt. Wer das Select von Hand ändert, löscht die Mischung.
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
  function istMfh() { return /^(MFH|WGH)/i.test(String(($('objart') || {}).value || '')); }
  function zahl(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }

  /* ── Mischung lesen/schreiben ────────────────────────────────────── */
  function anteileLesen() {
    var el = $(ANT_ID); if (!el || !el.value) return {};
    try { var o = JSON.parse(el.value); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
  }
  /* Ein Eintrag -> [[stufe, prozent], ...] (Summe 100) oder null */
  function paareAus(roh) {
    var p = [];
    if (Array.isArray(roh)) {
      var st = roh.map(Number).filter(function (v, i, a) { return v % 1 === 0 && v >= 1 && v <= 5 && a.indexOf(v) === i; }).sort();
      st.forEach(function (s) { p.push([s, 100 / st.length]); });
    } else if (roh && typeof roh === 'object') {
      Object.keys(roh).forEach(function (k) { var s = Number(k), w = Number(roh[k]); if (s % 1 === 0 && s >= 1 && s <= 5 && w > 0) p.push([s, w]); });
      p.sort(function (a, b) { return a[0] - b[0]; });
      var sum = p.reduce(function (a, x) { return a + x[1]; }, 0);
      p = sum > 0 ? p.map(function (x) { return [x[0], x[1] * 100 / sum]; }) : [];
    }
    return p.length >= 2 ? p : null;
  }
  function gleich(p) { return p.every(function (x) { return Math.abs(x[1] - 100 / p.length) < 0.05; }); }
  function eintragAus(p) {
    if (gleich(p)) return p.map(function (x) { return x[0]; });
    var o = {}; p.forEach(function (x) { o[String(x[0])] = Math.round(x[1] * 10) / 10; }); return o;
  }
  function anteileSchreiben(o) {
    var el = $(ANT_ID); if (!el) return;
    var sauber = {};
    Object.keys(o || {}).forEach(function (k) { if (paareAus(o[k])) sauber[k] = o[k]; });
    el.value = Object.keys(sauber).length ? JSON.stringify(sauber) : '';
    try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
  }
  function mittelHalb(a) {
    var p = Array.isArray(a) && !Array.isArray(a[0]) ? a.map(function (s) { return [s, 100 / a.length]; }) : a;
    var m = p.reduce(function (x, y) { return x + y[0] * y[1] / 100; }, 0);
    return Math.round(m * 2) / 2;
  }
  /* Mischung eines Gewerks — nur gültig, wenn das Select noch das Mittel trägt */
  function paareVon(g) {
    var p = paareAus(anteileLesen()[g.key]); if (!p) return null;
    var sel = $(g.feld); var v = sel ? parseFloat(String(sel.value).replace(',', '.')) : NaN;
    return (Number.isFinite(v) && Math.abs(mittelHalb(p) - v) < 1e-9) ? p : null;
  }
  function stufenVon(g) { var p = paareVon(g); return p ? p.map(function (x) { return x[0]; }) : null; }
  function selectSetzen(sel, wert) {
    sel.value = String(wert);
    sel.__dpGtIntern = true;
    try { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } finally { sel.__dpGtIntern = false; }
  }
  /* v7060 · Marcel 08.12.2026: neben jeder Mischung die entstehende Zahl (gewogenes Mittel, ungerundet auf halbe Stufen) */
  function mittelGenau(p) { return p.reduce(function (a, x) { return a + x[0] * x[1] / 100; }, 0); }
  function mischText(p) {
    return (gleich(p) ? 'gemischt ' + p.map(function (x) { return x[0]; }).join('+')
      : 'gemischt ' + p.map(function (x) { return x[0] + ' (' + zahl(x[1]) + ' %)'; }).join(' + ')) + ' = ' + zahl(mittelGenau(p));
  }

  /* ── Anbinden: Select, Gewerk-Name, Handy-Beschriftung ───────────── */
  function zeileVon(sel) { var n = sel; while (n && n.tagName !== 'TR') n = n.parentNode; return n || null; }
  function binden() {
    var d = D(); if (!d || !$('oe-gewerke')) return;
    d.gewerke.forEach(function (g) {
      var sel = $(g.feld); if (!sel) return;
      var tr = zeileVon(sel);
      var name = tr && tr.querySelector ? tr.querySelector('td.oe-g') : null;
      if (!sel.__dpGt) {
        sel.__dpGt = true;
        if (sel.parentNode && sel.parentNode.classList) sel.parentNode.classList.add('dp-gt-zelle');   /* feld-hilfe.js schweigt hier (v6590e) */
        sel.addEventListener('mouseenter', function () { if (hoverGeraet() && tippsAn()) planeAuf(g.feld, sel); });
        sel.addEventListener('mouseleave', planeZu);
        sel.addEventListener('mousedown', function () { clearTimeout(aufTimer); if (tafel && !tafel.__fest) zu(); });   /* die native Liste nicht verdecken */
        sel.addEventListener('change', function () {
          if (sel.__dpGtIntern) return;
          var o = anteileLesen(); if (o[g.key]) { delete o[g.key]; anteileSchreiben(o); }   /* Hand am Select = Einzelstufe */
          beschriften();
        });
        /* Handy: die Beschriftung „Standardstufe“ über dem Select (label.oe-sr, ohne for) */
        var lab = sel.parentNode && sel.parentNode.querySelector ? sel.parentNode.querySelector('label.oe-sr') : null;
        if (lab) lab.addEventListener('click', function (e) { e.preventDefault(); auf(g.feld, sel, true); });
      }
      if (name && !name.__dpGt) {
        name.__dpGt = true;
        name.classList.add('dp-gt-name');
        name.addEventListener('mouseenter', function () { if (hoverGeraet() && tippsAn()) planeAuf(g.feld, sel); });
        name.addEventListener('mouseleave', planeZu);
        name.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('.dp-tip')) return;   /* Feld-Hilfe-Knopf der Zeile bleibt eigenständig */
          e.preventDefault(); if (tafel && tafelFeld === g.feld && tafel.__fest) zu(); else auf(g.feld, sel, true);
        });
      }
      if (name) {
        var m = name.querySelector('.dp-gt-misch');
        var p = paareVon(g);
        if (p) {
          if (!m) { m = document.createElement('span'); m.className = 'dp-gt-misch'; name.appendChild(m); }
          m.textContent = mischText(p);
        } else if (m) m.remove();
        name.title = 'Was bedeuten die Stufen? (Anlage 4 ImmoWertV) · Klicken für Gemischt';
      }
    });
  }
  function beschriften() { binden(); if (tafel && tafelFeld) zeichne(); }

  /* ── Tafel ───────────────────────────────────────────────────────── */
  function planeAuf(feld, anker) { clearTimeout(zuTimer); clearTimeout(aufTimer); aufTimer = setTimeout(function () { auf(feld, anker, false); }, tafel ? 0 : 220); }
  function planeZu() { clearTimeout(aufTimer); if (!tafel || tafel.__fest) return; clearTimeout(zuTimer); zuTimer = setTimeout(zu, 280); }
  function zu() {
    clearTimeout(zuTimer); clearTimeout(aufTimer);
    if (tafel) { tafel.remove(); tafel = null; tafelFeld = null; }
    document.removeEventListener('mousedown', aussen, true); document.removeEventListener('keydown', taste, true);
  }
  function aussen(e) { if (!tafel) return; if (tafel.contains(e.target) || (e.target.closest && e.target.closest('.dp-gt-name'))) return; zu(); }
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
      tafel.addEventListener('change', anteilEingabe);
      document.body.appendChild(tafel);
      tafelFeld = feld;
      mehrModus = !!paareVon(g);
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
    var p = paareVon(g);
    var gewaehlt = p ? p.map(function (x) { return x[0]; }) : (Number.isFinite(v) ? (v % 1 ? [Math.floor(v), Math.ceil(v)] : [v]) : []);
    var mfh = istMfh() && Array.isArray(g.mfh);
    var texte = mfh ? [null, null].concat(g.mfh) : g.stufen;
    var h = '<div class="dp-gt-kopf"><span class="dp-gt-titel">' + esc(mfh && g.key === 'decken_treppen' ? 'Deckenkonstruktion' : g.name)
      + ' <span class="dp-gt-anteil">' + (mfh ? 'Mehrfamilienhaus' : 'Wägungsanteil ' + g.anteil + ' %') + '</span></span>'
      + '<button type="button" class="dp-gt-zu" data-gt="zu" aria-label="Schließen">✕</button></div>'
      + '<div class="dp-gt-modus"><button type="button" data-gt="einzel" class="' + (mehrModus ? '' : 'an') + '">Eine Stufe</button>'
      + '<button type="button" data-gt="mehr" class="' + (mehrModus ? 'an' : '') + '">Gemischt (mehrere)</button></div>'
      + '<ol class="dp-gt-liste">';
    texte.forEach(function (text, i) {
      if (text == null) return;   /* MFH: Stufe 1 und 2 gibt es nicht */
      var n = i + 1, an = gewaehlt.indexOf(n) >= 0;
      var pct = null; if (p) p.forEach(function (x) { if (x[0] === n) pct = x[1]; });
      h += '<li class="dp-gt-zeile"><button type="button" class="dp-gt-stufe' + (an ? ' an' : '') + '" data-gt-stufe="' + n + '" aria-pressed="' + an + '">'
        + '<span class="dp-gt-n">' + (mehrModus ? '<span class="dp-gt-box">' + (an ? '✓' : '') + '</span>' : '') + n + '</span>'
        + '<span class="dp-gt-text">' + esc(text) + '</span></button>'
        + (mehrModus && an && p ? '<label class="dp-gt-pct"><input type="number" inputmode="decimal" min="1" max="99" step="5" data-gt-pct="' + n + '" value="' + (Math.round(pct * 10) / 10) + '" aria-label="Anteil Stufe ' + n + ' in Prozent"> %</label>' : '')
        + '</li>';
    });
    h += '</ol>';
    if (mehrModus) {
      h += '<p class="dp-gt-fuss">' + (p
        ? p.map(function (x) { return zahl(x[1]) + ' % Stufe ' + x[0]; }).join(' · ') + ' = Stufe ' + zahl(mittelGenau(p)) + (mfh ? '' : ' (= ' + p.map(function (x) { return zahl(g.anteil * x[1] / 100); }).join(' + ') + ' von ' + g.anteil + ' Wägungsanteilen)')
          + '. Im Feld steht das Mittel ' + zahl(mittelHalb(p)) + '. Anteil je Stufe nach dem Bestand, z. B. Fläche je Belag (amtliches Beispiel: Heizung 60/40).'
        : 'Mindestens zwei Stufen ankreuzen. Vorgabe ist gleichmäßig, die Anteile lassen sich danach ändern.') + '</p>';
    } else if (Number.isFinite(v) && v % 1) {
      h += '<p class="dp-gt-fuss">Halbe Stufe ' + zahl(v) + ' = je zur Hälfte Stufe ' + Math.floor(v) + ' und ' + Math.ceil(v) + '.</p>';
    }
    if (mfh && Number.isFinite(v) && v < 3) h += '<p class="dp-gt-fuss">Eingetragen ist ' + zahl(v) + '. Für Mehrfamilienhäuser gibt es keinen Kostenkennwert unter Stufe 3.</p>';
    h += '<p class="dp-gt-quelle">' + esc(mfh ? d.quelleMfh + '. ' + d.hinweisMfh : d.quelle) + '</p>';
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

  /* Prozent einer Stufe geändert: bei zwei Stufen geht der Rest an die andere, sonst wird normiert */
  function anteilEingabe(e) {
    var t = e.target; if (!t || !t.getAttribute || !t.getAttribute('data-gt-pct')) return;
    var d = D(); var g = d && d.gewerk(tafelFeld); var sel = g && $(g.feld); if (!sel) return;
    var p = paareVon(g); if (!p) return;
    var n = Number(t.getAttribute('data-gt-pct'));
    var w = Math.max(1, Math.min(99, parseFloat(String(t.value).replace(',', '.')) || 0));
    if (p.length === 2) p = p.map(function (x) { return [x[0], x[0] === n ? w : 100 - w]; });
    else p = p.map(function (x) { return [x[0], x[0] === n ? w : x[1]]; });
    var o = anteileLesen(); o[g.key] = eintragAus(p);
    var neu = paareAus(o[g.key]);
    anteileSchreiben(o); selectSetzen(sel, mittelHalb(neu));
    tafel.__fest = true;
    beschriften();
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
    /* Ankreuzen setzt die Anteile auf gleichmäßig zurück - die Vorgabe */
    if (akt.length >= 2) { o[g.key] = akt; anteileSchreiben(o); selectSetzen(sel, mittelHalb(akt)); }
    else { delete o[g.key]; anteileSchreiben(o); if (akt.length === 1) selectSetzen(sel, akt[0]); }
    beschriften();
  }

  /* ── Stil (Whitelabel: nur var(--gold)) ──────────────────────────── */
  function stil() {
    if ($('dp-gt-stil')) return;
    var s = document.createElement('style'); s.id = 'dp-gt-stil';
    s.textContent = [
      /* Handy (<= 520 px): modernisiert und Standardstufe je halbe Breite (v6590g, gemessen: Stufe war abgeschnitten) */
      '@media (max-width:520px){html body #oe-karte-gewerke #oe-gewerke tr{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important}html body #oe-karte-gewerke #oe-gewerke .dp-gt-zelle > label.oe-sr{cursor:pointer;text-decoration:underline dotted color-mix(in srgb,var(--gold) 60%,transparent)}}',
      'table.oe-gewerke td.oe-g.dp-gt-name{cursor:help}',
      '.dp-gt-misch{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:9px;background:color-mix(in srgb,var(--gold) 16%,#fff);border:1px solid color-mix(in srgb,var(--gold) 45%,transparent);font:500 10px "JetBrains Mono",monospace;color:var(--ch,#2A2727);white-space:nowrap;vertical-align:1px}',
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
      '.dp-gt-zeile{display:flex;align-items:center;gap:6px}',
      '.dp-gt-stufe{display:flex;gap:10px;flex:1 1 auto;min-width:0;text-align:left;border:1px solid transparent;background:transparent;border-radius:6px;padding:6px 8px;cursor:pointer;color:inherit;font:inherit}',
      '.dp-gt-stufe:hover,.dp-gt-stufe:focus-visible{background:color-mix(in srgb,var(--gold) 10%,#fff);border-color:color-mix(in srgb,var(--gold) 35%,transparent);outline:none}',
      '.dp-gt-stufe.an{background:color-mix(in srgb,var(--gold) 16%,#fff);border-color:var(--gold)}',
      '.dp-gt-pct{flex:0 0 auto;display:inline-flex;align-items:center;gap:3px;font:500 11px "JetBrains Mono",monospace;white-space:nowrap}',
      '.dp-gt-pct input{width:54px;min-height:30px;padding:3px 5px;border:1px solid var(--gold);border-radius:5px;font:inherit;text-align:right;background:#fff;color:var(--ch,#2A2727)}',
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
    binden();
    window.addEventListener('dp:object-ready', function () { setTimeout(beschriften, 50); setTimeout(beschriften, 900); });
    window.addEventListener('resize', function () { if (tafel) { tafel.classList.toggle('blatt', schmal()); lage(); } });
    window.addEventListener('scroll', function () { if (tafel && !tafel.classList.contains('blatt')) { if (tafel.__fest) lage(); else zu(); } }, true);
    /* Werte kommen per loadData ohne Ereignis: beim Öffnen des Reiters und bei jedem Fokus nachziehen */
    document.addEventListener('focusin', function (e) { if (e.target && e.target.id && /^ausst_/.test(e.target.id)) binden(); });
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('[data-tab],.tab,.tabs button')) setTimeout(binden, 120); }, true);
  }

  window.DpGewerkeTipps = { VERSION: 'v7060', auf: function (feld) { var s = $(feld); if (s) auf(feld, s, true); }, zu: zu, beschriften: beschriften,
    anteile: anteileLesen, mittelHalb: mittelHalb, paareAus: paareAus, eintragAus: eintragAus, mischText: mischText, mittelGenau: mittelGenau,
    stufenVon: function (feld) { var d = D(); var g = d && d.gewerk(feld); return g ? stufenVon(g) : null; },
    paareVon: function (feld) { var d = D(); var g = d && d.gewerk(feld); return g ? paareVon(g) : null; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
