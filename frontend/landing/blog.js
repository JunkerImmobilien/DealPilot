/* l1d · Vorschau ?variante=foto: Grafik-Artikel mit Hausfoto und Plakette (nur zum Vergleich auf Staging) */
(function () {
  if (!/[?&]variante=foto(&|$)/.test(location.search)) return;
  document.querySelectorAll('img[data-foto]').forEach(function (img) {
    var s = img.getAttribute('data-foto');
    img.src = 'assets/blog/' + s + '-foto.webp';
    img.srcset = 'assets/blog/' + s + '-foto-600.webp 600w, assets/blog/' + s + '-foto.webp 1200w, assets/blog/' + s + '-foto-2400.webp 2400w';
  });
  document.querySelectorAll('a[href$=".html"]').forEach(function (a) {
    if (a.closest('.bl-raster,.bl-held') && !/variante=/.test(a.href)) a.href = a.getAttribute('href') + '?variante=foto';
  });
})();
/* l1 · 29.11.2026 · Blog: Kategorie-Filter (Uebersicht) und Inhaltsverzeichnis (Artikel) */
(function () {
  // Filter
  var leiste = document.querySelector('.bl-filter');
  if (leiste) {
    leiste.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-kat]'); if (!b) return;
      var k = b.getAttribute('data-kat');
      leiste.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      document.querySelectorAll('.bl-raster .bl-karte').forEach(function (c) {
        c.hidden = !(k === 'alle' || c.getAttribute('data-kat') === k);
      });
    });
  }
  // Inhaltsverzeichnis aus den Zwischenueberschriften
  if (!document.body.classList.contains('bl-art')) return;
  var hs = Array.prototype.slice.call(document.querySelectorAll('main > section:not(.bl-verwandt) .kz h2'));
  if (hs.length < 3) return;
  var nav = document.createElement('nav'); nav.className = 'bl-toc'; nav.setAttribute('aria-label', 'Inhalt');
  nav.innerHTML = '<b>Inhalt</b>';
  hs.forEach(function (h, i) {
    var sec = h.closest('section'); if (!sec.id) sec.id = 'abschnitt-' + (i + 1);
    var a = document.createElement('a'); a.href = '#' + sec.id; a.textContent = h.textContent; nav.appendChild(a);
  });
  document.body.appendChild(nav);
  var kopf = document.querySelector('.bl-kopf'), ende = document.querySelector('.bl-verwandt');
  var links = nav.querySelectorAll('a');
  function lauf() {
    var y = window.scrollY, an = kopf && y > kopf.offsetTop + kopf.offsetHeight - 200;
    if (an && ende && ende.getBoundingClientRect().top < window.innerHeight * 0.6) an = false;
    nav.classList.toggle('an', !!an);
    var akt = -1; hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < 160) akt = i; });
    links.forEach(function (a, i) { a.classList.toggle('hier', i === akt); });
  }
  window.addEventListener('scroll', lauf, { passive: true }); lauf();
})();
