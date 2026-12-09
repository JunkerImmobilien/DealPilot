'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   feld-hilfe.js — v1858 · Hover-Hilfe an JEDEM Feld
   ═══════════════════════════════════════════════════════════════════════

   Marcel, 04.10.2026: „wenn man mit der Maus drüber fährt … kommt so ein
   Fragezeichen und dann werden die Hilfen angezeigt. Kannst du das bei
   allen anderen auch so machen? Also wirklich bei allen Feldern? Weil
   dann hat man diese gelben Tooltip-Dinger nicht mehr … Das kann man ja
   unter Einstellungen einstellen."

   Was dieses Modul tut:
   · Mauszeiger über einem Feldkasten (`.f`) → nach 300 ms ein Popup.
   · Text: der gepflegte Tooltip aus tooltip-content.js, wenn das Feld
     einen `.dp-tip[data-tip-id]` trägt (89 Texte) — sonst ein ehrlicher
     Satz aus dem, was messbar ist: Beschriftung, und WOFÜR das Feld
     gebraucht wird (Pflicht für Stufe 1/2/3 aus objekt-reiter.js, Investor
     Deal Score, Marktbericht-Verfeinerung). Nichts Erfundenes.
   · Folgt dem Tooltip-Modus der Einstellungen (dp_tooltip_mode): „Aus"
     schaltet die Hover-Hilfe ab; „Profi"/„Anfänger" schalten sie an. Dann
     sind die gelben i-Knöpfe ausgeblendet (Klasse am body) — sie bleiben
     im DOM, damit nichts anderes bricht.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var DS2 = ['ds2_zustand', 'ds2_energie', 'makrolage', 'mikrolage', 'ds2_bevoelkerung', 'ds2_nachfrage', 'ds2_wertsteigerung', 'ds2_entwicklung',
             'ausst_aussenwaende', 'ausst_dach', 'ausst_fenster', 'ausst_innenwaende', 'ausst_decken', 'ausst_fussboeden', 'ausst_sanitaer', 'ausst_heizung', 'ausst_technik'];
  var _pop = null, _timer = null, _aktiv = null, _aktivFeld = null;

  function modusAn() {
    try { return !(window.DpTip && typeof DpTip.getMode === 'function' && DpTip.getMode() === 'off'); } catch (e) { return true; }
  }
  function bodyKlasse() { document.body.classList.toggle('dp-feldhilfe-an', modusAn()); }

  function beschriftung(f) {
    var lab = f.querySelector('label'); if (!lab) return '';
    var k = lab.cloneNode(true);
    k.querySelectorAll('button, .ds2-tag, .oe-opt, .dp-oa-pflicht, .dp-oa-tipp, .dp-oa-warum, span[style*="font-size:11px"]').forEach(function (x) { x.remove(); });
    return k.textContent.replace(/\s+/g, ' ').replace(/\*/g, '').trim();
  }
  function wofuer(id) {
    var R = window.DealPilotObjektReiter, teile = [];
    try {
      if (R && typeof R.pflichtFuer === 'function') {
        var p1 = R.pflichtFuer(1), p2 = R.pflichtFuer(2), p3 = R.pflichtFuer(3);
        if (p1.indexOf(id) >= 0) teile.push('Pflicht für jede Marktbewertung (Stufe 1)');
        else if (p2.indexOf(id) >= 0) teile.push('Pflicht ab Stufe 2 (erweiterte Indikation)');
        else if (p3.indexOf(id) >= 0) teile.push('Pflicht für Stufe 3 (Sach- und Ertragswert)');
      }
    } catch (e) {}
    if (DS2.indexOf(id) >= 0) teile.push('geht in den Investor Deal Score');
    var e3 = document.querySelector('.card[data-collapsible="wm-obj"]');   /* v3073: Karte Sach- und Ertragswert */
    var el = $(id);
    if (el && e3 && e3.contains(el) && !teile.some(function (t) { return /Stufe 3/.test(t); })) teile.push('verfeinert Sach- und Ertragswert (ohne Angabe gilt der Ansatz der Anlage 3 ImmoWertV)');
    if (el && /^(eq_|mod_)/.test(id)) teile.push(/^mod_/.test(id) ? 'Modernisierungspunkte nach Anlage 2 ImmoWertV (Restnutzungsdauer)' : 'Vorschlag der Standardstufe je Gewerk (Anlage 4 ImmoWertV)');
    return teile;
  }
  /* feld-erklaerungen-1 (v6730) · Marcel 08.12.2026: „es müssen auch Erklärungen her für die anderen Felder“.
     Texte je Feld-id aus js/data/feld-erklaerungen.js (EINE Datendatei). Reihenfolge: gepflegter Tooltip
     am ERSTEN Feld des Kastens, dann die Datendatei, dann title, Label-title, Hinweiszeile. Ein Kasten mit
     mehreren Feldern (Bankstand, Halter, Vollgeschosse) erklärt jetzt das Feld unter der Maus. */
  var FELD = 'input:not([type=hidden]):not([type=button]):not([type=submit]),select,textarea';
  function tipInhalt(id) { var c = window.DpTooltips && window.DpTooltips.content; return (id && c && c[id]) || null; }
  function erklaerung(id) { var E = window.DpFeldErklaerungen && window.DpFeldErklaerungen.texte; return (id && E && E[id]) || null; }
  function eigenesLabel(el) {
    var l = el.closest && el.closest('label'); if (l) return l;
    if (el.id) { try { return document.querySelector('label[for="' + el.id.replace(/"/g, '') + '"]'); } catch (e) {} }
    return null;
  }
  function zeilenName(f) {
    var n = f && f.querySelector && f.querySelector('.ass-l, .fesh-name'); if (!n) return '';
    var k = n.cloneNode(true); k.querySelectorAll('button').forEach(function (x) { x.remove(); });
    return k.textContent.replace(/\s+/g, ' ').trim();
  }
  function par(p) { return p ? ('§ ' + String(p).replace(/^§\s*/, '')) : ''; }
  function textFuer(f, el) {
    var erstes = f && f.querySelector && f.querySelector(FELD);
    el = el || erstes; if (!el) return null;
    var istErstes = (el === erstes);
    var tipBtn = istErstes && f.querySelector('.dp-tip[data-tip-id]');
    var t = tipBtn && tipInhalt(tipBtn.getAttribute('data-tip-id'));
    var lab = eigenesLabel(el);
    var titel = (lab && f && f.contains(lab) && !istErstes ? lab.textContent.replace(/\s+/g, ' ').replace(/\*/g, '').trim() : '') || (f && f.classList && f.classList.contains('f') ? beschriftung(f) : '') || zeilenName(f) || (lab ? lab.textContent.replace(/\s+/g, ' ').trim() : '') || (t && t.title) || el.id;
    if (t) return { titel: t.title || titel, body: t.body || '', zusatz: par(t.paragraph), gepflegt: true, id: el.id };
    var e = erklaerung(el.id);
    if (e && e.tip) { var tt = tipInhalt(e.tip); if (tt) return { titel: tt.title || titel, body: tt.body || '', zusatz: par(tt.paragraph), gepflegt: true, id: el.id }; }
    var w = wofuer(el.id);
    if (e && e.text) return { titel: titel, body: e.text, zusatz: par(e.par), wofuer: w, gepflegt: true, id: el.id };
    if (!lab && istErstes && f) lab = f.querySelector('label');
    var hint = istErstes && f && f.querySelector('.hint, .cf-hint, .dz-sub');
    var body = (el.getAttribute('title') || (lab && lab.getAttribute('title')) || (hint ? hint.textContent.trim() : '') || (el.placeholder ? 'Beispiel: ' + el.placeholder : ''));
    return { titel: titel, body: body, wofuer: w, gepflegt: false, id: el.id };
  }
  function zeigen(f, el) {
    if (!modusAn()) return;
    var d = textFuer(f, el); if (!d) return;
    verstecken();
    var pop = document.createElement('div');
    pop.className = 'dp-tip-popup dp-feldhilfe-popup';
    var w = (d.wofuer || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    pop.innerHTML = '<div class="dp-feldhilfe-titel">' + esc(d.titel) + (d.zusatz ? ' <span class="dp-feldhilfe-par">' + esc(d.zusatz) + '</span>' : '') + '</div>'
      + (d.body ? '<div class="dp-feldhilfe-body">' + esc(d.body) + '</div>' : '')
      + (w ? '<ul class="dp-feldhilfe-wofuer">' + w + '</ul>' : '')
      + (!d.gepflegt && !d.body && !w ? '<div class="dp-feldhilfe-body dp-feldhilfe-leer">Zu diesem Feld gibt es noch keinen Hilfetext.</div>' : '')
      /* pilot-eins-1 · am Rechner ist das Fragezeichen am Feld dieses Fenster: der Weg in den Piloten zum selben Feld */
      + (window.DpPilot && DpPilot.aktiv && DpPilot.aktiv() ? '<div class="dp-feldhilfe-pilot" style="margin-top:7px;font:600 10.5px JetBrains Mono,monospace;letter-spacing:.06em;opacity:.75">F1 · MEHR IM PILOTEN</div>' : '');
    document.body.appendChild(pop);
    var r = f.getBoundingClientRect(), pr = pop.getBoundingClientRect();
    /* v1871a · Marcel (BMF-Rechner): „wenn ich mit der Maus über ein Feld fahre,
       kann man das teilweise nicht richtig lesen." Gemessen: das Popup stand
       bei (8, 0) — Seitenkoordinaten (scrollY) für ein Feld in einem
       position:fixed-Modal. Jetzt fixed im Viewport, ohne Scroll-Versatz,
       und in den Rand geklemmt. */
    pop.style.position = 'fixed';
    var top = r.bottom + 4, left = r.left;
    var maxLeft = window.innerWidth - pr.width - 12; if (left > maxLeft) left = maxLeft; if (left < 8) left = 8;
    if (r.bottom + pr.height + 16 > window.innerHeight) top = r.top - pr.height - 4;
    if (top < 8) top = 8;
    pop.style.top = top + 'px'; pop.style.left = left + 'px';
    _pop = pop; _aktiv = f; _aktivFeld = el || null;
  }
  function verstecken() { if (_pop && _pop.parentNode) _pop.parentNode.removeChild(_pop); _pop = null; _aktiv = null; _aktivFeld = null; }

  /* Wo steht die Maus (oder der Finger)? → [Kasten, Feld]. Der Kasten ist der Feldkasten .f, sonst (Kacheln,
     Prognose-Zeilen, Haken mit eigenem Label) das Label oder die Zeile um ein Feld mit Erklärung. */
  function ziel(t) {
    if (!t || !t.closest) return null;
    if (t.closest('.dp-tip, .oe-btn, button, .dp-feldhilfe-popup')) return null;
    var el = null;
    if (t.matches && t.matches(FELD)) el = t;
    else { var l = t.closest('label'); if (l) el = l.control || l.querySelector(FELD); }
    var f = t.closest('.f');
    if (f && f.classList.contains('dp-gt-zelle')) return null;   /* v6590e · Gewerke-Stufe: js/gewerke-tipps.js */
    if (f) { if (el && !f.contains(el)) el = null; return [f, el]; }
    var zeile = t.closest('.ass-row, .fesh-tile, label');
    if (!el && zeile) el = zeile.querySelector(FELD);
    if (el && el.id && erklaerung(el.id)) return [zeile || el, el];
    return null;
  }

  function verdrahten() {
    document.addEventListener('mouseover', function (e) {
      var z = ziel(e.target); if (!z) return;
      var f = z[0], el = z[1];
      /* Im selben Kasten nur neu, wenn die Maus auf ein anderes Feld mit eigener Erklärung wechselt */
      if (f === _aktiv && (!el || el === _aktivFeld || !(el.id && erklaerung(el.id)))) return;
      clearTimeout(_timer);
      _timer = setTimeout(function () { zeigen(f, el); }, 300);
    });
    document.addEventListener('mouseout', function (e) {
      var nach = e.relatedTarget;
      var kasten = _aktiv || (e.target.closest && e.target.closest('.f'));
      if (!kasten || !kasten.contains(e.target)) { clearTimeout(_timer); return; }
      if (nach && kasten.contains(nach)) return;
      clearTimeout(_timer); verstecken();
    });
    /* Handy (kein Hover): Antippen der BESCHRIFTUNG zeigt die Erklärung. Nie preventDefault, das Feld bleibt
       bedienbar, das Antippen des Feldes selbst öffnet nichts. Tippen daneben schließt. */
    document.addEventListener('click', function (e) {
      var ohneHover = false; try { ohneHover = window.matchMedia('(hover: none)').matches; } catch (x) {}
      if (!ohneHover || !modusAn()) return;
      var t = e.target;
      if (_pop && !(t.closest && t.closest('.dp-feldhilfe-popup'))) verstecken();
      if (!t.closest || t.matches(FELD) || !t.closest('label')) return;
      var z = ziel(t); if (!z) return;
      zeigen(z[0], z[1]);
    }, true);
    document.addEventListener('scroll', verstecken, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') verstecken(); });
    bodyKlasse();
    /* Modus-Wechsel in den Einstellungen: DpTip.setMode ruft applyBodyClass — wir hängen uns dahinter */
    try {
      if (window.DpTip && typeof DpTip.setMode === 'function' && !DpTip.setMode._dpFeldhilfe) {
        var orig = DpTip.setMode;
        DpTip.setMode = function (m) { var ok = orig.apply(this, arguments); bodyKlasse(); verstecken(); return ok; };
        DpTip.setMode._dpFeldhilfe = true;
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', verdrahten); else verdrahten();
  window.DealPilotFeldHilfe = { zeigen: zeigen, verstecken: verstecken, textFuer: textFuer, modusAn: modusAn };
})();
