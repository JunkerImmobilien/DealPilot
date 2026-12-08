/* js/stufe3-vorschau.js · stufe3-vorschau-1 (08.12.2026)
 *
 * Marcel 08.12.2026: „was auch noch gut wäre, wenn wir prüfen während der Eingabe, welches Level A–D
 * oder was wir mit Stufe-3-Marktbericht erreichen können. So sieht der Kunde gleich, ob es sich für ihn
 * lohnt, einen Marktbericht abzurufen. Kann ja oben mit unter die Karte Detailgrad bei Stufe 3. Klein,
 * kompakt, mit Erklärung, wenn man drüber fährt mit der Maus."
 *
 * Eine Zeile unter der Karte Detailgrad (#oe-ziel-hint im Reiter Objekt), nur wenn die Marktbericht-
 * Stufe 3 gewählt ist: je Verfahren eine Pille mit der erwartbaren Stufe (A amtlich … D Auffangwert,
 * M Angebotspreise, N DealPilot-Formel). Überfahren (am Handy Antippen) zeigt je Kennzahl die Stufe,
 * die Erklärung und den Weg zu einem genaueren Wert.
 *
 * Gerechnet wird hier NICHTS. POST /marktbericht/stufe3-vorschau läuft im Marktbericht-Dienst denselben
 * Weg wie der Bericht bis zum Quercheck (ohne KI, ohne Kontingent, ohne Marktdatenabruf) und liest die
 * Stufen mit derselben Funktion wie aus dem gespeicherten Bericht (lib/stufe3_vorschau.js).
 * Statusfarben (Grün, Rot, Orange) bewusst nicht tokenisiert, Gold über die Whitelabel-Tokens.
 */
(function () {
  'use strict';
  var VERSION = 'v6680';   /* stufe3-vorschau-1 */
  var KLASSE = { A: 's3a', B: 's3b', C: 's3b', E: 's3b', N: 's3n', M: 's3n', D: 's3x', S: 's3x', F: 's3x' };
  var ZUORDNUNG = {   /* welche Kennzahlen je Verfahren in die Erklärung gehören */
    ertragswert: ['lzs', 'brw', 'miete', 'uk', 'wgfz'],
    sachwert: ['swf', 'brw', 'uk', 'wgfz'],
    vergleichswert: ['vergleich']
  };
  var _sig = null, _antwort = null, _timer = null, _laeuft = 0, _offen = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function stil() {
    if ($('oe-s3v-stil')) return;
    var s = document.createElement('style'); s.id = 'oe-s3v-stil';
    s.textContent = [
      '.oe-s3v{flex:1 1 100%;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0 0;position:relative;font:12px Inter,system-ui,sans-serif;color:var(--text,#2A2727)}',
      '.oe-s3v[hidden]{display:none}',
      '.oe-s3v-lbl{font:500 10.5px "JetBrains Mono",monospace;color:#5f5955;letter-spacing:.04em;margin-right:2px}',
      '.oe-s3v-p{display:inline-flex;align-items:center;gap:5px;padding:2px 8px 2px 7px;border-radius:999px;border:1px solid var(--border-g,#e9dcb3);background:#fff;cursor:help;line-height:18px;white-space:nowrap}',
      '.oe-s3v-p:focus-visible{outline:2px solid var(--wl-c9a84c,#C9A84C);outline-offset:1px}',
      '.oe-s3v-p b{font:600 10.5px "JetBrains Mono",monospace;min-width:16px;height:16px;line-height:14px;text-align:center;border-radius:4px;border:1px solid;padding:0 2px}',
      '.oe-s3v-p.s3fu{border-color:var(--wl-c9a84c,#C9A84C);background:color-mix(in srgb,var(--wl-c9a84c,#C9A84C) 9%,#fff)}',
      '.oe-s3v-p i{font-style:normal;font-size:10px;color:var(--wl-b8932f,#b8932f);font-weight:600}',
      '.oe-s3v-p.leise{opacity:.62}',
      '.oe-s3v .s3a{color:#3FA56C;border-color:#3FA56C}',
      '.oe-s3v .s3b{color:var(--wl-b8932f,#b8932f);border-color:var(--wl-c9a84c,#C9A84C)}',
      '.oe-s3v .s3n{color:#B87A46;border-color:#B87A46}',
      '.oe-s3v .s3x{color:#B8625C;border-color:#B8625C}',
      '.oe-s3v .s3g{color:#7A7370;border-color:#b9b2aa}',
      '.oe-s3v-q{font-size:11px;color:#5f5955}',
      '.oe-s3v-p u.s3dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#B8625C;margin-left:-2px;text-decoration:none}',
      '.oe-s3v-tip{position:absolute;z-index:60;left:0;top:calc(100% + 6px);width:min(420px,calc(100vw - 32px));background:#fff;border:1px solid var(--border-g,#e9dcb3);border-left:3px solid var(--wl-c9a84c,#C9A84C);border-radius:10px;box-shadow:0 10px 28px rgba(5,5,5,.16);padding:10px 12px;font-size:12px;line-height:1.45;color:#2A2727;white-space:normal}',
      '.oe-s3v-tip h4{margin:0 0 4px;font:600 12.5px "Space Grotesk",Inter,sans-serif}',
      '.oe-s3v-tip p{margin:0 0 6px;color:#5f5955}',
      '.oe-s3v-tip ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}',
      '.oe-s3v-tip li{display:grid;grid-template-columns:22px 1fr;gap:6px;align-items:start}',
      '.oe-s3v-tip li b{font:600 10.5px "JetBrains Mono",monospace;text-align:center;border:1px solid;border-radius:4px;line-height:16px}',
      '.oe-s3v-tip li span{display:block}',
      '.oe-s3v-tip li em{display:block;font-style:normal;color:#5f5955;font-size:11.5px;margin-top:1px}',
      '.oe-s3v-tip .fuss{margin-top:8px;padding-top:6px;border-top:1px dashed var(--border-g,#e9dcb3);font-size:11px;color:#7A7370}',
      '@media (max-width:600px){.oe-s3v{gap:5px}.oe-s3v-lbl{flex:1 1 100%}.oe-s3v-tip{position:fixed;left:16px;right:16px;top:auto;bottom:16px;width:auto;max-height:60vh;overflow:auto}}',
      /* dunkle Fassung der App (Obsidian-Kopf bleibt hell, die Karte .oe-kopf ist hell) */
      'body.dp-dunkel .oe-s3v-p{background:transparent}'
    ].join('');
    document.head.appendChild(s);
  }

  function host() {
    var h = $('oe-s3v');
    if (h) return h;
    var hint = $('oe-ziel-hint'); if (!hint || !hint.parentNode) return null;
    h = document.createElement('div'); h.id = 'oe-s3v'; h.className = 'oe-s3v'; h.hidden = true;
    h.setAttribute('aria-live', 'polite');
    hint.parentNode.insertBefore(h, hint.nextSibling);
    return h;
  }

  function stufe3Aktiv() {
    try { var R = window.DealPilotObjektReiter; return !!(R && typeof R.mbWahl === 'function' && R.mbWahl() === 3); } catch (e) { return false; }
  }

  function objekt() {
    try { return (window.DealPilotMB && typeof DealPilotMB.inputs === 'function') ? DealPilotMB.inputs() : null; } catch (e) { return null; }
  }
  function signatur(o) {
    if (!o) return null;
    try { return JSON.stringify(o); } catch (e) { return null; }
  }

  /* Offene Bausteine des Verfahrens (Sperre oder fehlend): ein roter Punkt an der Pille, die Erklärung im Hinweis */
  function offen(a, id) {
    var K = {}; ((a && a.kennzahlen) || []).forEach(function (k) { K[k.id] = k; });
    return (ZUORDNUNG[id] || []).filter(function (kid) { return K[kid] && (K[kid].stufe === 'S' || K[kid].stufe === 'F'); }).length;
  }
  function pilleHtml(v, a) {
    var st = v.stufe, cls = st ? (KLASSE[st] || 's3g') : 's3g';
    var zeichen = st ? (st === 'F' ? '?' : st) : '·';
    var o = (st && st !== 'F') ? offen(a, v.id) : 0;
    return '<span class="oe-s3v-p' + (v.fuehrend ? ' s3fu' : '') + (!v.massgeblich && !v.fuehrend ? ' leise' : '') + '" tabindex="0" role="button" aria-haspopup="true" data-s3v="' + esc(v.id) + '"'
      + ' aria-label="' + esc(v.name + ' Stufe ' + zeichen + (o ? ', eine Angabe offen' : '')) + '">'
      + esc(v.name) + ' <b class="' + cls + '">' + esc(zeichen) + '</b>' + (o ? '<u class="s3dot" title="Ein Baustein ist offen, Details beim Überfahren"></u>' : '') + (v.fuehrend ? '<i>führt</i>' : '') + '</span>';
  }

  function zeichnen(h, a) {
    h = h || host(); if (!h) return;
    stil();
    if (!a) { h.innerHTML = ''; return; }
    if (a.laedt) { h.innerHTML = '<span class="oe-s3v-lbl">Stufe 3 erreichbar</span><span class="oe-s3v-q">wird geprüft …</span>'; return; }
    if (!a.verfuegbar) {
      h.innerHTML = '<span class="oe-s3v-lbl">Stufe 3 erreichbar</span><span class="oe-s3v-q">' + esc(a.grund || 'Noch keine Vorschau möglich.') + '</span>';
      return;
    }
    var vs = (a.verfahren || []).filter(function (v) { return v.massgeblich || v.fuehrend; });
    h.innerHTML = '<span class="oe-s3v-lbl" title="Welche Qualität ein Marktbericht Stufe 3 mit deinen bisherigen Angaben erreicht">Stufe 3 erreichbar</span>'
      + vs.map(function (v) { return pilleHtml(v, a); }).join('')
      + '<span class="oe-s3v-q">A amtlich · N Formel · M Angebote · D Auffangwert</span>';
    if (_offen) tipZeigen(_offen);
  }

  function tipHtml(id) {
    var a = _antwort; if (!a || !a.verfuegbar) return '';
    var v = (a.verfahren || []).filter(function (x) { return x.id === id; })[0]; if (!v) return '';
    var K = {}; (a.kennzahlen || []).forEach(function (k) { K[k.id] = k; });
    var S = a.stufen || {};
    var kopf = v.name + (v.stufe && S[v.stufe] ? ': Stufe ' + (v.stufe === 'F' ? 'offen' : v.stufe) + ', ' + S[v.stufe].name : (v.stufe ? '' : ': nicht maßgeblich'));
    var zeilen = (ZUORDNUNG[id] || []).map(function (kid) { return K[kid]; }).filter(function (k) { return k && k.stufe; });
    return '<h4>' + esc(kopf) + (v.fuehrend ? ' · führt' : (v.stuetzend ? ' · stützt' : '')) + '</h4>'
      + (v.stufe && S[v.stufe] ? '<p>' + esc(S[v.stufe].text) + '</p>' : '<p>' + esc(v.text || '') + '</p>')
      + (zeilen.length ? '<ul>' + zeilen.map(function (k) {
        return '<li><b class="' + (KLASSE[k.stufe] || 's3g') + '">' + esc(k.stufe === 'F' ? '?' : k.stufe) + '</b><span>' + esc(k.name) + ': ' + esc(k.text || '')
          + (k.weg ? '<em>Genauer: ' + esc(k.weg) + '</em>' : '') + '</span></li>';
      }).join('') + '</ul>' : '')
      + '<div class="fuss">' + esc(a.hinweis || 'Vorschau aus deinen bisherigen Angaben.') + '</div>';
  }
  function tipZu() {
    var t = document.querySelector('#oe-s3v .oe-s3v-tip'); if (t) t.remove();
    _offen = null;
  }
  function tipZeigen(id) {
    var h = $('oe-s3v'); if (!h) return;
    var alt = h.querySelector('.oe-s3v-tip'); if (alt) alt.remove();
    var html = tipHtml(id); if (!html) return;
    var p = h.querySelector('[data-s3v="' + id + '"]');
    var t = document.createElement('div'); t.className = 'oe-s3v-tip'; t.setAttribute('role', 'tooltip'); t.innerHTML = html;
    h.appendChild(t);
    if (p && window.innerWidth > 600) {
      var x = Math.max(0, Math.min(p.offsetLeft, h.clientWidth - t.offsetWidth));
      t.style.left = x + 'px';
    }
    _offen = id;
  }

  function anzeigen() {
    var h = host(); if (!h) return;
    var an = stufe3Aktiv();
    h.hidden = !an;
    if (!an) { tipZu(); return; }
    planen(0);
  }

  function planen(ms) {
    clearTimeout(_timer);
    _timer = setTimeout(holen, ms == null ? 1200 : ms);
  }

  function holen() {
    var h = host(); if (!h || h.hidden) return;
    var o = objekt(); var sig = signatur(o);
    if (!o || !sig) return;
    if (sig === _sig && _antwort) { zeichnen(h, _antwort); return; }
    if (!String(o.plz || '').trim() || !String(o.str || '').trim() || !String(o.objart || '').trim()) {
      _sig = sig; _antwort = { verfuegbar: false, grund: 'Mit Anschrift und Objektart zeigt sich hier, welche Qualität der Bericht erreicht.' };
      zeichnen(h, _antwort); return;
    }
    if (!window.Auth || typeof Auth.apiCall !== 'function') return;
    var nr = ++_laeuft;
    if (!_antwort || _sig !== sig) zeichnen(h, { laedt: true });
    Auth.apiCall('/marktbericht/stufe3-vorschau', { method: 'POST', body: { object: o } }).then(function (r) {
      if (nr !== _laeuft) return;   /* eine neuere Eingabe ist unterwegs */
      _sig = sig; _antwort = r || { verfuegbar: false };
      zeichnen(h, _antwort);
    }).catch(function () {
      if (nr !== _laeuft) return;
      _antwort = { verfuegbar: false, grund: 'Die Vorschau ist gerade nicht verfügbar.' }; _sig = null;
      zeichnen(h, _antwort);
    });
  }

  /* Eingaben: entprellt neu prüfen. Gefragt wird nur, wenn sich die Objektdaten (DealPilotMB.inputs, dieselben
     wie beim Abruf des Berichts) wirklich geändert haben, siehe Signatur in holen(). */
  function istRelevant(el) { return !!(el && el.id && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !(el.closest && el.closest('#oe-s3v'))); }
  document.addEventListener('change', function (e) { if (istRelevant(e.target) && stufe3Aktiv()) planen(); }, true);
  document.addEventListener('input', function (e) { if (istRelevant(e.target) && stufe3Aktiv()) planen(1500); }, true);

  /* Überfahren zeigt, Antippen schaltet, Esc und ein Klick daneben schließen den Hinweis */
  document.addEventListener('mouseover', function (e) {
    var p = e.target && e.target.closest ? e.target.closest('#oe-s3v [data-s3v]') : null;
    if (p && window.matchMedia && window.matchMedia('(hover: hover)').matches) { var id = p.getAttribute('data-s3v'); if (_offen !== id) tipZeigen(id); }
  });
  document.addEventListener('mouseout', function (e) {
    if (!_offen || !(window.matchMedia && window.matchMedia('(hover: hover)').matches)) return;
    var h = $('oe-s3v'); var nach = e.relatedTarget;
    if (h && (!nach || !h.contains(nach))) tipZu();
  });
  document.addEventListener('click', function (e) {
    var p = e.target && e.target.closest ? e.target.closest('#oe-s3v [data-s3v]') : null;
    if (p) { var id = p.getAttribute('data-s3v'); if (_offen === id && !(window.matchMedia && window.matchMedia('(hover: hover)').matches)) tipZu(); else tipZeigen(id); return; }
    if (_offen && !(e.target.closest && e.target.closest('#oe-s3v .oe-s3v-tip'))) tipZu();
    /* die Wahl der Marktbericht-Stufe (Pillen 1-2-3, Abrufzeilen) blendet die Zeile ein oder aus */
    if (e.target.closest && e.target.closest('[data-oe-mb],[data-oe-zeile],[data-oe-stufe]')) setTimeout(anzeigen, 60);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && _offen) tipZu();
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('#oe-s3v [data-s3v]')) { e.preventDefault(); tipZeigen(e.target.getAttribute('data-s3v')); }
  });
  document.addEventListener('focusin', function (e) { if (e.target && e.target.matches && e.target.matches('#oe-s3v [data-s3v]')) tipZeigen(e.target.getAttribute('data-s3v')); });
  ['dp:detailgrad', 'dp:object-ready', 'dp:mb-ready'].forEach(function (ev) { document.addEventListener(ev, function () { _sig = null; setTimeout(anzeigen, 150); }); window.addEventListener(ev, function () { _sig = null; setTimeout(anzeigen, 150); }); });

  function start() { host(); anzeigen(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); }); else setTimeout(start, 400);

  window.DpStufe3Vorschau = { VERSION: VERSION, zeichnen: zeichnen, tipZeigen: tipZeigen, tipZu: tipZu, aktualisieren: function () { _sig = null; anzeigen(); },
    _setzen: function (a) { _antwort = a; _sig = '__test__'; var h = host(); if (h) { h.hidden = false; zeichnen(h, a); } } };
})();
