/* l1c · 29.11.2026 · Blog-Motive als SVG (eine Quelle fuer Seite und Titelbild-Erzeugung).
   DpBlogMotiv.svg(name, {titel:false}) liefert ein 1200x630-SVG. Auf der Seite ersetzt
   DpBlogMotiv.einsetzen() jedes img[data-motiv] durch das animierte SVG, das WebP bleibt Rueckfall. */
(function (g) {
  var GD = 'var(--gd,#C9A84C)', GH = 'var(--gdh,#E8CC7A)', GN = '#3FA56C', RT = '#D8564C', TX = '#ece6d6', MU = 'rgba(236,230,214,.6)';
  var F = "font-family:'Space Grotesk',sans-serif;font-weight:700", M = "font-family:'JetBrains Mono',monospace;font-weight:700;letter-spacing:.14em";
  function t(x, y, s, gr, st, an, extra) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (an || 'start') + '" style="' + (st || F) + ';font-size:' + gr + 'px;fill:' + (extra || '#fff') + '">' + s + '</text>'; }
  function grund(id) {
    return '<defs>' +
      '<radialGradient id="' + id + 'g" cx="78%" cy="18%" r="75%"><stop offset="0" stop-color="#C9A84C" stop-opacity=".28"/><stop offset=".55" stop-color="#C9A84C" stop-opacity=".04"/><stop offset="1" stop-color="#070707" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8CC7A"/><stop offset=".55" stop-color="#C9A84C"/><stop offset="1" stop-color="#b8932f"/></linearGradient>' +
      '<linearGradient id="' + id + 'glas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset="1" stop-color="#fff" stop-opacity=".015"/></linearGradient>' +
      '<filter id="' + id + 'glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<pattern id="' + id + 'r" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#E8CC7A" stroke-opacity=".07"/></pattern>' +
      '</defs><rect width="1200" height="630" fill="#070707"/><rect width="1200" height="630" fill="url(#' + id + 'r)"/><rect width="1200" height="630" fill="url(#' + id + 'g)"/>' +
      '<rect y="622" width="1200" height="8" fill="url(#' + id + 'gold)"/>';
  }
  function glas(id, x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="26" fill="url(#' + id + 'glas)" stroke="#E8CC7A" stroke-opacity=".22"/>'; }
  function ring(cx, cy, r, w, frac, farbe, id, cls) {
    var u = 2 * Math.PI * r;
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="' + w + '"/>' +
      '<circle class="' + (cls || 'bm-ring') + '" style="--u:' + u.toFixed(1) + ';--z:' + (u * (1 - frac)).toFixed(1) + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + farbe + '" stroke-width="' + w + '" stroke-linecap="round" stroke-dasharray="' + u.toFixed(1) + '" stroke-dashoffset="' + (u * (1 - frac)).toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" filter="url(#' + id + 'glow)"/>';
  }
  /* Jedes Motiv zeichnet in eine Flaeche 0..W (W = 1200 ohne Titel, rechts ab x0 mit Titel) */
  var MOTIV = {
    rendite: function (id, x0, W) {
      var h = [120, 150, 175, 205, 240, 280, 330], bw = Math.min(70, (W - 140) / 7 - 22), s = '', gap = (W - 120 - bw * 7) / 6;
      var punkte = [];
      h.forEach(function (v, i) {
        var x = x0 + 60 + i * (bw + gap), y = 540 - v; punkte.push((x + bw / 2) + ',' + (y - 26));
        s += '<rect class="bm-bal" style="--d:' + (i * 90) + 'ms" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + v + '" rx="10" fill="' + (i === 6 ? 'url(#' + id + 'gold)' : 'rgba(201,168,76,' + (0.18 + i * 0.06) + ')') + '"/>';
      });
      s += '<polyline class="bm-linie" pathLength="1" points="' + punkte.join(' ') + '" fill="none" stroke="#E8CC7A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" filter="url(#' + id + 'glow)"/>';
      s += t(x0 + 60, 150, '<tspan class="bm-zahl" data-ziel="8.7" data-nk="1">8,7</tspan> %', 96, F, 'start', '#E8CC7A') + t(x0 + 64, 196, 'RENDITE', 28, M, 'start', MU);
      return s;
    },
    cashflow: function (id, x0, W) {
      var posten = [['Miete', 1300, GN], ['Kosten', -210, RT], ['Zins', -520, RT], ['Tilgung', -183, RT], ['Cashflow', 387, 'url(#' + id + 'gold)']];
      var sk = 0.26, base = 560, bw = (W - 160) / 5 - 26, gap = 26, lauf = 0, s = '';
      posten.forEach(function (p, i) {
        var x = x0 + 80 + i * (bw + gap), y, hh;
        if (i === 4) { hh = p[1] * sk; y = base - hh; }
        else if (p[1] > 0) { hh = p[1] * sk; y = base - lauf * sk - hh; lauf += p[1]; }
        else { hh = -p[1] * sk; y = base - lauf * sk; lauf += p[1]; }
        s += '<rect class="bm-bal" style="--d:' + (i * 140) + 'ms" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + hh + '" rx="10" fill="' + p[2] + '"' + (i === 4 ? ' filter="url(#' + id + 'glow)"' : '') + '/>';
        if (bw > 110 || i === 4) s += t(x + bw / 2, y - 16, (p[1] > 0 ? '+' : '−') + Math.abs(p[1]).toLocaleString('de-DE'), 30, F, 'middle', i === 4 ? '#E8CC7A' : (p[1] > 0 ? '#7fd3a2' : '#f09a92'));
        if (bw > 110) s += t(x + bw / 2, 600, p[0].toUpperCase(), 28, M, 'middle', MU);
        if (i < 3) s += '<line x1="' + (x + bw) + '" x2="' + (x + bw + gap) + '" y1="' + (base - lauf * sk) + '" y2="' + (base - lauf * sk) + '" stroke="rgba(232,204,122,.45)" stroke-dasharray="4 5"/>';
      });
      return s;
    },
    dscr: function (id, x0, W) {
      var cx = x0 + W / 2, cy = 430, r = Math.min(260, W / 2 - 110), s = '';
      function pkt(v, rr) { var a = Math.PI * (1 - (v - 0.6) / 1.2); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; }
      function bogen(a, b, farbe, w) { var p = pkt(a, r), q = pkt(b, r); return '<path d="M' + p[0] + ' ' + p[1] + ' A' + r + ' ' + r + ' 0 0 1 ' + q[0] + ' ' + q[1] + '" fill="none" stroke="' + farbe + '" stroke-width="' + w + '"/>'; }
      s += bogen(0.6, 1.0, 'rgba(216,86,76,.6)', 24) + bogen(1.0, 1.2, 'rgba(201,168,76,.7)', 24) + bogen(1.2, 1.8, 'rgba(63,165,108,.6)', 24);
      for (var k = 0; k <= 12; k++) { var v = 0.6 + k * 0.1, p1 = pkt(v, r - 22), p2 = pkt(v, r - (k % 2 ? 40 : 54)); s += '<line x1="' + p1[0] + '" y1="' + p1[1] + '" x2="' + p2[0] + '" y2="' + p2[1] + '" stroke="rgba(236,230,214,.5)" stroke-width="3"/>'; }
      [0.8, 1.0, 1.2, 1.4, 1.6].forEach(function (v) { var p = pkt(v, r + 46); s += t(p[0], p[1] + 10, v.toFixed(1).replace('.', ','), 28, F, 'middle', MU); });
      var winkel = ((1.14 - 0.6) / 1.2) * 180 - 90;
      s += '<g class="bm-nadel" style="--w:' + winkel.toFixed(1) + 'deg;transform-origin:' + cx + 'px ' + cy + 'px;transform:rotate(' + winkel.toFixed(1) + 'deg)"><polygon points="' + (cx - 9) + ',' + cy + ' ' + (cx + 9) + ',' + cy + ' ' + cx + ',' + (cy - r + 60) + '" fill="#E8CC7A"/></g>';
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="24" fill="url(#' + id + 'gold)" filter="url(#' + id + 'glow)"/>';
      s += t(cx - 20, cy + 116, '<tspan class="bm-zahl" data-ziel="1.14" data-nk="2">1,14</tspan>', 96, F, 'end') + t(cx + 4, cy + 116, 'DSCR', 30, M, 'start', '#E8CC7A');
      return s;
    },
    steuer: function (id, x0, W) {
      var s = '', bx = x0 + W / 2 - 230;
      s += '<path d="M' + bx + ' 560 V330 L' + (bx + 230) + ' 170 L' + (bx + 460) + ' 330 V560" fill="none" stroke="rgba(232,204,122,.18)" stroke-width="3"/>';
      s += '<path d="M' + (bx + 40) + ' 560 V420 H' + (bx + 160) + ' V560 M' + (bx + 290) + ' 380 h110 v80 h-110z M' + (bx + 290) + ' 470 h110" fill="none" stroke="rgba(232,204,122,.12)" stroke-width="3"/>';
      var y0 = 390; s += '<line x1="' + (x0 + 60) + '" x2="' + (x0 + W - 60) + '" y1="' + y0 + '" y2="' + y0 + '" stroke="rgba(236,230,214,.35)" stroke-width="2" stroke-dasharray="8 10"/>';
      if (W > 900) s += t(x0 + 70, y0 - 16, 'STEUER 0', 28, M, 'start', MU);
      var x1 = x0 + 70, x2 = x0 + W - 70, xm = (x1 + x2) / 2;
      s += '<path class="bm-linie" pathLength="1" d="M' + x1 + ' 540 C' + (x1 + 200) + ' 530 ' + (xm - 120) + ' 470 ' + xm + ' ' + y0 + ' S' + (x2 - 160) + ' 230 ' + x2 + ' 200" fill="none" stroke="#E8CC7A" stroke-width="7" stroke-linecap="round" filter="url(#' + id + 'glow)"/>';
      s += '<circle class="bm-punkt" cx="' + xm + '" cy="' + y0 + '" r="16" fill="url(#' + id + 'gold)"/>' + t(xm + 28, y0 + 56, 'WENDEPUNKT', 28, M, 'start', '#E8CC7A');
      s += t(x0 + W - 60, 120, 'AfA <tspan class="bm-zahl" data-ziel="2" data-nk="0">2</tspan> %', 72, F, 'end', '#fff');
      return s;
    },
    score: function (id, x0, W) {
      var s = '', rr = W > 900 ? 140 : 112, d = W > 900 ? 170 : 140, a = x0 + W / 2 - d, b = x0 + W / 2 + d, cy = 300;
      s += ring(a, cy, rr, 26, 0.81, 'url(#' + id + 'gold)', id) + t(a, cy + 30, '<tspan class="bm-zahl" data-ziel="81" data-nk="0">81</tspan>', 92, F, 'middle') + t(a, 515, 'INVESTMENT', 28, M, 'middle', MU);
      s += ring(b, cy, rr, 26, 0.97, GN, id) + t(b, cy + 30, '<tspan class="bm-zahl" data-ziel="97" data-nk="0">97</tspan>', 92, F, 'middle') + t(b, 515, 'FINANZIERUNG', 28, M, 'middle', MU);
      return s;
    }
  };
  var zaehler = 0;
  function svg(name, opt) {
    opt = opt || {}; var id = 'bm' + (++zaehler) + '_', mit = !!opt.titel;
    var x0 = mit ? 560 : 0, W = mit ? 640 : 1200;
    var s = '<svg class="bm" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">' + grund(id);
    if (!mit) s += glas(id, 40, 40, 1120, 550);
    s += '<g class="bm-motiv">' + MOTIV[name](id, x0, W) + '</g>';
    if (mit) {
      s += t(72, 110, 'DEALPILOT · BLOG', 28, M, 'start', '#E8CC7A');
      s += '<rect x="72" y="160" width="' + (opt.kat.length * 22 + 52) + '" height="56" rx="28" fill="none" stroke="#E8CC7A" stroke-opacity=".5"/>' + t(98, 198, opt.kat.toUpperCase(), 28, M, 'start', '#E8CC7A');
      var lang = Math.max.apply(null, opt.zeilen.map(function (z) { return z.length; })), gr = Math.min(68, Math.floor(480 / (0.56 * lang)));
      opt.zeilen.forEach(function (z, i) { s += t(72, 320 + i * (gr + 10), z, gr, F); });
    }
    return s + '</svg>';
  }
  g.DpBlogMotiv = { svg: svg, namen: Object.keys(MOTIV) };
  if (typeof document === 'undefined' || !document.querySelector) return;

  /* Seite: einsetzen und animieren */
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function zahlen(el) {
    el.querySelectorAll('.bm-zahl').forEach(function (z) {
      var ziel = parseFloat(z.getAttribute('data-ziel')), nk = +z.getAttribute('data-nk'), t0 = null;
      function schritt(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / 1100), e = 1 - Math.pow(1 - p, 3); z.textContent = (ziel * e).toFixed(nk).replace('.', ','); if (p < 1) requestAnimationFrame(schritt); }
      if (ruhig) z.textContent = ziel.toFixed(nk).replace('.', ','); else requestAnimationFrame(schritt);
    });
  }
  function abspielen(box) { if (ruhig) return; box.classList.remove('bm-an'); void box.offsetWidth; box.classList.add('bm-an'); zahlen(box); }
  function einsetzen() {
    var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { abspielen(e.target); io.unobserve(e.target); } }); }, { threshold: 0.35 }) : null;
    document.querySelectorAll('img[data-motiv]').forEach(function (img) {
      var n = img.getAttribute('data-motiv'); if (!MOTIV[n]) return;
      var box = document.createElement('span'); box.className = 'bm-box' + (ruhig ? ' bm-ruhig' : ''); box.innerHTML = svg(n);
      img.parentNode.insertBefore(box, img); img.style.display = 'none';
      var karte = box.closest('a'); if (karte && !ruhig) karte.addEventListener('mouseenter', function () { abspielen(box); });
      if (io && !ruhig) io.observe(box); else zahlen(box);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', einsetzen); else einsetzen();
})(typeof window !== 'undefined' ? window : globalThis);
