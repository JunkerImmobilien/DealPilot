/* claude-pilot.js — claude-pilot-1 · Der Pilot im Fenster „DealPilot mit Claude verbinden“
 *
 * Marcel 04.12.2026: „Was Claude mit DealPilot kann, da wäre es cool, dass wir so einen Piloten einsetzen, den wir haben.
 * Also diesen Chat, wo wir angeben, was er alles kann. Man kann da chatten und dann kann man das einfach auswählen, und dann
 * geben wir so Rubriken … Und darunter dann Datenschutz kurz. Und das mit Amazon und Alexa nehmen wir erst mal raus.“
 *
 * Gestaltung wie der Pilot-Tower (pilot-tower.js): dunkle Fläche, dieselbe Figur (pilot-figur.js, DealPilotFigur) als
 * Büste, Goldtöne nur über Whitelabel-Tokens. Oben Rubrik-Chips, Klick zeigt die Fähigkeiten als Fragen, Klick auf eine
 * Frage antwortet mit Erklärung, Beispielsatz für Claude und Hinweis auf Kosten bzw. Makler-Hub.
 *
 * Freitext OHNE KI: die Antwort kommt aus der lokalen Wissensbasis (claude-pilot-wissen.js, erzeugt aus dem echten
 * Werkzeugbestand von tools/claude-pilot-wissen.mjs) über Schlagwort- und Ähnlichkeitssuche mit deutschen Synonymen. Der
 * KI-Weg des Piloten (/ai/copilot) ist bewusst NICHT angebunden: er zählt auf das Tageslimit des Nutzers, und Neugierfragen
 * zum Connector sollen nichts kosten. Findet die Suche nichts, sagt der Pilot das ehrlich und bietet Rubriken und die Hilfe an.
 *
 * Kundentexte stehen in TEXTE (geprüft von tools/claude-pilot-pruefen.mjs: kein „–“, kein „;“). Speichert nichts. */
(function () {
  'use strict';
  if (window.DpClaudePilot) return;

  var TEXTE = {
    kopf: 'Pilot · Claude mit DealPilot',
    gruss: 'Hallo, ich bin dein Pilot. Frag mich, was Claude mit DealPilot alles kann, oder wähl oben ein Thema.',
    platzhalter: 'Deine Frage, zum Beispiel: Sieht Claude meine Mieter?',
    fragen: 'Fragen',
    sag: 'Sag zum Beispiel in Claude:',
    auch: 'Passt vielleicht auch:',
    nichts: 'Dazu habe ich keine sichere Antwort. Schau in eines dieser Themen oder öffne die Hilfe.',
    hilfe: 'Hilfe öffnen',
    ansicht: 'Ansicht',
    fragt: 'Fragt vorher',
    kostet: 'Kostet Kontingent',
    hub: 'Mit verknüpftem Makler-Hub',
    pdf: 'PDF',
    thema: 'Thema'
  };

  /* ── Suche (ohne DOM, damit der Prüfer sie in Node laufen lassen kann) ── */
  var STOP = ' claude claudes dealpilot ich du mir mich mein meine meinen meiner meinem dein deine das der die den dem des ein eine einen '
    + 'einem einer und oder wie was wo wann warum wer ist sind bin auch geht gehts es mit von zu zum zur im in an am auf fuer bei aus ob wenn '
    + 'dann dass noch bitte gibt habe hat haben etwas alles mal so da hier wird werden kann kannst koennen konnte darf denn eigentlich '
    + 'welche welches welcher dafuer damit dir dich sich man uns unsere ja eigene eigenen machen macht mache tun geben gib gibst ';
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/<[^>]+>/g, ' ')
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é/g, 'e')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function woerter(s) { return norm(s).split(' ').filter(function (w) { return w.length >= 2 && STOP.indexOf(' ' + w + ' ') < 0; }); }
  /* zwei Wortformen gehören zusammen, wenn die kürzere der Anfang der längeren ist (zins und zinsen, steuer und
     steuererklaerung, aber nicht daten und datenschutz) oder beide einen langen gemeinsamen Anfang haben (loeschen und
     loescht, kosten und kostet) */
  function gleich(a, b) {
    if (a === b) return true;
    var k = a.length < b.length ? a : b, l = a.length < b.length ? b : a, i = 0;
    while (i < k.length && k.charAt(i) === l.charAt(i)) i++;
    if (i === k.length) return (k.length >= 4 && (l.length - k.length <= 3 || k.length >= 6)) || (k.length === 3 && l.length - k.length <= 2);
    return i >= 5 && i >= k.length - 3;
  }
  function trifft(liste, formen) {
    for (var i = 0; i < formen.length; i++) for (var j = 0; j < liste.length; j++) if (gleich(formen[i], liste[j])) return true;
    return false;
  }
  var _idx = null;
  function index() {
    var W = window.DpClaudePilotWissen;
    if (!W) return null;
    if (_idx && _idx.W === W) return _idx;
    var syn = (W.synonyme || []).map(function (g) { return g.map(norm); });
    var L = (W.liste || []).map(function (e) {
      return { e: e, f: woerter(e.frage), w: woerter(e.worte), t: woerter(e.antwort + ' ' + e.sagen + ' ' + (e.kosten || '')) };
    });
    _idx = { W: W, syn: syn, L: L };
    return _idx;
  }
  function formen(w, syn) {
    var f = [w];
    syn.forEach(function (g) { if (g.some(function (x) { return gleich(x, w); })) g.forEach(function (x) { if (f.indexOf(x) < 0) f.push(x); }); });
    return f;
  }
  /** → [{e, p}] absteigend, nur Treffer ab der Schwelle */
  function suche(q, n) {
    var I = index();
    if (!I) return [];
    var w = woerter(q);
    if (!w.length) return [];
    var F = w.map(function (x) { return formen(x, I.syn); });
    var res = [];
    I.L.forEach(function (z) {
      var p = 0, treffer = 0;
      var inF = 0;
      F.forEach(function (fo) {
        var b = trifft(z.f, fo) ? 6 : (trifft(z.w, fo) ? 5 : (trifft(z.t, fo) ? 2 : 0));
        if (b) treffer++;
        if (b === 6) inF++;
        if (b >= 5 && trifft(z.f.concat(z.w), [fo[0]])) b += 1;   /* das Wort selbst wiegt mehr als ein Synonym */
        p += b;
      });
      if (!p) return;
      if (treffer === F.length) p += 3;
      p += inF / (z.f.length + 1);   /* Gleichstand: die Frage, die der Eingabe am nächsten ist */
      res.push({ e: z.e, p: p });
    });
    res.sort(function (a, b) { return b.p - a.p; });
    return res.filter(function (r) { return r.p >= 6; }).slice(0, n || 3);
  }

  /* ── Oberfläche ── */
  var G = 'var(--wl-c9a84c, #C9A84C)', GH = 'var(--wl-e8cc7a, #E8CC7A)', GL = 'var(--wl-b8932f, #b8932f)';
  var GM = function (p) { return 'color-mix(in srgb, var(--wl-c9a84c, #C9A84C) ' + p + '%, transparent)'; };
  var CSS = [
    '.dcp{background:#141210;color:#f3ead0;border:1px solid ' + GM(45) + ';border-radius:16px;padding:12px 12px 12px;font:400 13.5px/1.5 Inter,system-ui,sans-serif}',
    '.dcp-k{display:flex;align-items:center;gap:10px;margin-bottom:10px}',
    '.dcp-buste{position:relative;flex:0 0 auto;width:38px;height:38px;border-radius:50%;overflow:hidden;background:#141210;border:2px solid ' + G + ';box-shadow:0 4px 12px rgba(0,0,0,.35)}',
    '.dcp-buste .pf-wrap{display:block;width:64px;height:103px;margin:-2px 0 0 -12px}.dcp-buste svg.pf{width:100%;height:100%;display:block}.dcp-buste .schatten{display:none}',
    '.dcp-k .u{flex:1;min-width:0;font:500 10.5px/1.3 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:' + GH + '}',
    '.dcp-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}',
    '.dcp-chip{border:1px solid ' + GM(60) + ';background:transparent;color:' + GH + ';border-radius:999px;padding:5px 11px;font:600 12px/1.3 Inter,sans-serif;cursor:pointer;min-height:0}',
    '.dcp-chip:hover,.dcp-chip.an{background:' + GM(18) + ';border-color:' + G + '}',
    '.dcp-log{display:flex;flex-direction:column;gap:8px;max-height:360px;overflow:auto;padding:2px 2px 4px;overscroll-behavior:contain}',
    '.dcp-b{max-width:92%;padding:10px 12px;border-radius:12px;background:#0b0a09;border:1px solid #2c2720;color:#ece5d6;align-self:flex-start;border-top-left-radius:4px}',
    '.dcp-b.ich{align-self:flex-end;background:linear-gradient(110deg,' + GH + ',' + G + ' 55%,' + GL + ');color:#1a1407;border:0;border-top-left-radius:12px;border-top-right-radius:4px;font-weight:500}',
    '.dcp-b.sofort{border-color:' + GM(45) + '}',
    '.dcp-b .q{font:600 14px/1.35 "Space Grotesk",Inter,sans-serif;color:' + GH + ';margin-bottom:4px}',
    '.dcp-b p{margin:0}',
    '.dcp-sag{margin-top:8px;padding:8px 10px;border-radius:9px;background:' + GM(10) + ';border:1px solid ' + GM(30) + ';color:#f3ead0}',
    '.dcp-sag small{display:block;font:500 10px "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:#b9ad8f;margin-bottom:2px}',
    '.dcp-sag i{font-style:normal}',
    '.dcp-marken{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}',
    '.dcp-m{font:600 9.5px/1.7 "JetBrains Mono",monospace;padding:0 6px;border-radius:5px;background:#2a251d;color:' + GH + ';text-transform:uppercase;letter-spacing:.05em}',
    '.dcp-m.fragt{background:#1f2a22;color:#8fd3a9}.dcp-m.hub{background:#2a2230;color:#d6b8e8}.dcp-m.kostet{background:#33261a;color:#f0c48a}',
    '.dcp-kosten{margin-top:6px;font-size:12px;color:#cdbf9f}',
    '.dcp-fl{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}',
    '.dcp-fl button{display:flex;gap:8px;align-items:flex-start;width:100%;text-align:left;border:0;background:transparent;color:#f3ead0;border-radius:9px;padding:7px 8px;font:500 13px/1.4 Inter,sans-serif;cursor:pointer;min-height:0}',
    '.dcp-fl button:hover,.dcp-fl button:focus-visible{background:' + GM(14) + ';outline:none}',
    '.dcp-fl button::before{content:"›";color:' + G + ';font-weight:700}',
    '.dcp-rubs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.dcp-ein{display:flex;gap:8px;margin-top:10px}',
    '.dcp-ein input{flex:1;min-width:0;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid ' + GM(40) + ';background:#0b0a09;color:#f3ead0;font:500 14px Inter,sans-serif;min-height:0}',
    '.dcp-ein input::placeholder{color:#8f8672}',
    '.dcp-ein input:focus{outline:2px solid ' + G + ';outline-offset:0}',
    '.dcp-los{flex:0 0 auto;border:0;border-radius:10px;padding:0 16px;background:linear-gradient(110deg,' + GH + ',' + G + ' 55%,' + GL + ');color:#1a1407;font:600 13px "Space Grotesk",sans-serif;cursor:pointer;min-height:0}',
    '.dcp-hilfe{border:1px solid ' + G + ';background:transparent;color:' + GH + ';border-radius:8px;padding:5px 10px;font:600 12px Inter,sans-serif;cursor:pointer;margin-top:8px;min-height:0}',
    /* am Handy setzt die App Knöpfe auf 44 px Höhe (Tippziel): die Chips laufen dann als eine wischbare Zeile statt sieben Reihen */
    '@media (max-width:560px){.dcp{padding:10px}.dcp-log{max-height:300px}.dcp-ein input{font-size:16px !important}.dcp-b{max-width:100%}'
    + '.dcp-chips{flex-wrap:nowrap;overflow-x:auto;margin:0 -10px 10px;padding:0 10px 2px;scrollbar-width:none;-webkit-overflow-scrolling:touch}'
    + '.dcp-chips::-webkit-scrollbar{display:none}.dcp-chips .dcp-chip{flex:0 0 auto;white-space:nowrap}}'
  ].join('\n');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function marken(e) {
    var m = [];
    if (e.ansicht) m.push('<span class="dcp-m">' + TEXTE.ansicht + '</span>');
    if (e.pdf) m.push('<span class="dcp-m">' + TEXTE.pdf + '</span>');
    if (e.fragtVorher) m.push('<span class="dcp-m fragt">' + TEXTE.fragt + '</span>');
    if (e.kostet) m.push('<span class="dcp-m kostet">' + TEXTE.kostet + '</span>');
    if (e.hub) m.push('<span class="dcp-m hub">' + TEXTE.hub + '</span>');
    return m.length ? '<div class="dcp-marken">' + m.join('') + '</div>' : '';
  }
  function antwortHtml(e, auch) {
    return '<div class="q">' + esc(e.frage) + '</div><p>' + esc(e.antwort) + '</p>'
      + (e.sagen ? '<div class="dcp-sag"><small>' + TEXTE.sag + '</small><i>„' + esc(e.sagen) + '“</i></div>' : '')
      + (e.kosten ? '<div class="dcp-kosten">' + esc(e.kosten) + '</div>' : '')
      + marken(e)
      + (auch && auch.length ? '<div class="dcp-kosten" style="margin-top:9px">' + TEXTE.auch + '</div><ul class="dcp-fl">'
        + auch.map(function (x) { return '<li><button type="button" data-dcp-e="' + esc(x.id) + '">' + esc(x.frage) + '</button></li>'; }).join('') + '</ul>' : '');
  }

  /** Baut den Piloten in host. opts.hilfe: function() für „Hilfe öffnen“. → true, wenn gebaut */
  function mount(host, opts) {
    var W = window.DpClaudePilotWissen;
    if (!host || !W || !(W.liste || []).length) return false;
    opts = opts || {};
    if (!document.getElementById('dcp-css')) { var st = document.createElement('style'); st.id = 'dcp-css'; st.textContent = CSS; document.head.appendChild(st); }
    try { if (window.DealPilotFigur && DealPilotFigur.css) DealPilotFigur.css(); } catch (e) {}
    var fig = '';
    try { fig = window.DealPilotFigur && DealPilotFigur.svg ? DealPilotFigur.svg({}) : ''; } catch (e) { fig = ''; }
    host.innerHTML = '<div class="dcp" data-dcp>'
      + '<div class="dcp-k"><span class="dcp-buste" aria-hidden="true"><span class="pf-wrap">' + fig + '</span></span><span class="u">' + TEXTE.kopf + '</span></div>'
      + '<div class="dcp-chips" role="toolbar" aria-label="' + TEXTE.thema + '">' + W.rubriken.map(function (r) {
        return '<button type="button" class="dcp-chip" data-dcp-r="' + esc(r.id) + '">' + esc(r.titel) + '</button>'; }).join('') + '</div>'
      + '<div class="dcp-log" aria-live="polite"></div>'
      + '<form class="dcp-ein" autocomplete="off"><input type="text" maxlength="200" aria-label="' + TEXTE.fragen + '" placeholder="' + esc(TEXTE.platzhalter) + '">'
      + '<button type="submit" class="dcp-los">' + TEXTE.fragen + '</button></form></div>';
    var log = host.querySelector('.dcp-log'), inp = host.querySelector('.dcp-ein input');
    function blase(html, art) {
      var b = document.createElement('div'); b.className = 'dcp-b' + (art ? ' ' + art : ''); b.innerHTML = html;
      log.appendChild(b);
      while (log.children.length > 14) log.removeChild(log.firstChild);
      log.scrollTop = log.scrollHeight;
      return b;
    }
    function figurZeigt() { try { var s = host.querySelector('.dcp-buste svg.pf'); if (s) { s.classList.remove('erklaert'); void s.offsetWidth; s.classList.add('erklaert'); } } catch (e) {} }
    function eintrag(id) { return (W.liste || []).filter(function (e) { return e.id === id; })[0] || null; }
    function rubrik(id) {
      var r = W.rubriken.filter(function (x) { return x.id === id; })[0]; if (!r) return;
      Array.prototype.forEach.call(host.querySelectorAll('.dcp-chip'), function (c) { c.classList.toggle('an', c.getAttribute('data-dcp-r') === id); });
      var L = W.liste.filter(function (e) { return e.rubriken.indexOf(id) >= 0; });
      blase(esc(r.titel), 'ich');
      blase('<div class="q">' + esc(r.titel) + '</div><p>' + esc(r.satz) + '</p><ul class="dcp-fl">'
        + L.map(function (e) { return '<li><button type="button" data-dcp-e="' + esc(e.id) + '">' + esc(e.frage) + '</button></li>'; }).join('') + '</ul>');
      figurZeigt();
    }
    function zeige(id, frage) {
      var e = eintrag(id); if (!e) return;
      blase(esc(frage || e.frage), 'ich');
      blase(antwortHtml(e), 'sofort');
      figurZeigt();
    }
    function frage(q) {
      q = String(q || '').trim(); if (!q) return;
      blase(esc(q), 'ich');
      var t = suche(q, 3);
      if (!t.length) {
        var vorschlag = W.rubriken.slice(0, 4);
        blase('<p>' + TEXTE.nichts + '</p><div class="dcp-rubs">' + vorschlag.map(function (r) {
          return '<button type="button" class="dcp-chip" data-dcp-r="' + esc(r.id) + '">' + esc(r.titel) + '</button>'; }).join('')
          + '</div>' + (opts.hilfe ? '<button type="button" class="dcp-hilfe" data-dcp-hilfe>' + TEXTE.hilfe + '</button>' : ''));
        return;
      }
      blase(antwortHtml(t[0].e, t.slice(1).map(function (x) { return x.e; })), 'sofort');
      figurZeigt();
    }
    host.addEventListener('click', function (ev) {
      var t = ev.target;
      var r = t.closest && t.closest('[data-dcp-r]'); if (r) { rubrik(r.getAttribute('data-dcp-r')); return; }
      var e = t.closest && t.closest('[data-dcp-e]'); if (e) { zeige(e.getAttribute('data-dcp-e')); return; }
      if (t.closest && t.closest('[data-dcp-hilfe]') && opts.hilfe) opts.hilfe();
    });
    host.querySelector('.dcp-ein').addEventListener('submit', function (ev) { ev.preventDefault(); frage(inp.value); inp.value = ''; });
    blase('<p>' + TEXTE.gruss + '</p>');
    try { var s0 = host.querySelector('.dcp-buste svg.pf'); if (s0) s0.classList.add('winkt'); } catch (e) {}
    return true;
  }

  window.DpClaudePilot = { mount: mount, suche: suche, norm: norm, TEXTE: TEXTE };
})();
