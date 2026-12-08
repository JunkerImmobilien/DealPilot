/* checks-ideen.js · landing-checks-ideen-1 (Leiste seit start-wahl-1 nur mit ?ideen=) · NUR STAGING · Marcel 02.12.2026: „ideen möchte ich sehen als demo“.
   Ideen aus der Durchsicht von Deal-Check und Haus-Check, jede einzeln schaltbar (Leiste unten links, Merker
   localStorage dp_checks_ideen), damit Marcel einzeln entscheidet. Läuft nur auf staging.* bzw. localhost.
     1  Haus-Check: Netto-Einkommen und Grundstück als Platzhalter statt Vorbelegung. Ohne eigenes Netto keine
        Belastungsquote (der Kern rechnet dann quote = null, Anzeige „Netto-Einkommen eintragen …“).
     2  Deal-Check: Feld „Hausgeld nicht umlagefähig €/Monat“. Eingetragen ersetzt es die 17-%-Pauschale
        (Hook in dp2-dealcheck.js), leer bleibt die Pauschale.
     3  Ergebnis mit kurzer Zusammenfassung der Eingaben oben (beide Checks).
     9  Haus-Check: „Leistbar bis Kaufpreis …“ aus dem Eigennutzer-Kern (rechne() mit denselben Daten, Suche
        über den Kaufpreis bis zur grünen Grenze des Kerns), nur mit eigenem Netto.
   Rechnet nichts selbst: Zahlen kommen aus DpEigennutzerKern bzw. aus den Feldern. Kundentext ohne „–“ und „;“. */
(function () {
  if (!/(^|\.)staging\.|^localhost$|^127\./.test(location.hostname)) return;
  var MERK = 'dp_checks_ideen';
  var IDEEN = [
    ['1', 'Beispielwerte nur als Platzhalter (Haus-Check)'],
    ['2', 'Hausgeld statt Pauschale (Deal-Check)'],
    ['3', 'Zusammenfassung über dem Ergebnis'],
    ['9', 'Leistbar bis Kaufpreis (Haus-Check)']
  ];
  var an = {};
  try { (JSON.parse(localStorage.getItem(MERK) || 'null') || ['1', '2', '3', '9']).forEach(function (k) { an[k] = true; }); } catch (e) { an = { 1: true, 2: true, 3: true, 9: true }; }
  var q = new URLSearchParams(location.search).get('ideen');
  if (q != null) { an = {}; q.split(',').forEach(function (k) { if (k) an[k.trim()] = true; }); }
  function $(id) { return document.getElementById(id); }
  function eur(n) { return Math.round(n).toLocaleString('de-DE') + ' €'; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ── Schalterleiste ── */
  function leiste() {
    var box = el('div', 'ci-leiste');
    box.appendChild(el('b', '', 'Ideen-Demo (nur Staging)'));
    IDEEN.forEach(function (i) {
      var l = el('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!an[i[0]];
      c.addEventListener('change', function () { an[i[0]] = c.checked; var liste = IDEEN.map(function (x) { return x[0]; }).filter(function (k) { return an[k]; });
        try { localStorage.setItem(MERK, JSON.stringify(liste)); } catch (e) {} var u = new URL(location.href); u.searchParams.delete('ideen'); location.href = u.toString(); });
      l.appendChild(c); l.appendChild(document.createTextNode(' ' + i[0] + ' · ' + i[1])); box.appendChild(l);
    });
    document.body.appendChild(box);
  }
  var css = '.ci-leiste{position:fixed;left:12px;bottom:12px;z-index:9999;background:rgba(5,5,5,.94);color:#FDFCFA;border:1px solid rgba(255,255,255,.2);'
    + 'border-radius:10px;padding:10px 12px;font:12px/1.5 Inter,system-ui,sans-serif;max-width:280px}.ci-leiste b{display:block;margin:0 0 4px;font:600 11px/1.4 "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;opacity:.75}'
    + '.ci-leiste label{display:block;cursor:pointer}.ci-sum{margin:0 0 10px;padding:8px 10px;border:1px solid rgba(255,255,255,.14);border-radius:8px;font:500 12px/1.5 "JetBrains Mono",monospace;color:rgba(255,255,255,.78);letter-spacing:.02em}'
    + '.eg-oben .ci-sum{grid-column:1 / -1;flex:0 0 100%}.ci-leistbar{display:block;margin:8px 0 0;padding:10px 12px;border-radius:8px;border:1px solid rgba(63,165,108,.45);background:rgba(63,165,108,.08);font-size:13px;line-height:1.45}.ci-leistbar b{color:#FDFCFA}'
    + '@media(max-width:760px){.ci-leiste{left:8px;right:8px;max-width:none;bottom:70px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ── Idee 1 ── */
  function idee1() {
    [['egNetto', 'z. B. 3.800'], ['egGsfl', 'z. B. 600']].forEach(function (x) {
      var f = $(x[0]); if (!f || f.dataset.ciLeer) return; f.dataset.ciLeer = '1'; f.value = ''; f.placeholder = x[1];
    });
  }
  /* ── Idee 2 ── */
  function idee2() {
    if ($('dcHg')) return;
    var anker = $('dcZst') || $('dcWfl'); if (!anker) return;
    var lab = anker.closest('label'); if (!lab) return;
    var neu = el('label', lab.className);
    neu.innerHTML = '<span>Hausgeld nicht umlagefähig <em>optional</em></span><input id="dcHg" inputmode="numeric" placeholder="leer = 17 % der Miete" aria-label="Hausgeld nicht umlagefähig je Monat, optional"><i>€/Monat</i>';
    lab.parentNode.insertBefore(neu, lab.nextSibling);
    var f = $('dcHg'); f.addEventListener('input', function () { var k = $('dcKp'); if (k) k.dispatchEvent(new Event('input', { bubbles: true })); });
  }
  /* ── Idee 3 ── */
  function summeHaus() {
    var erg = $('egErg'); if (!erg || !erg.classList.contains('da') || erg.querySelector('.ci-sum') || !erg.querySelector('.eg-oben')) return;
    var t = [($('egKp') || {}).value && $('egKp').value + ' €', ($('egWfl') || {}).value && $('egWfl').value + ' m²', ($('egBj') || {}).value && 'Bj ' + $('egBj').value,
      ($('egPlz') || {}).value && 'PLZ ' + $('egPlz').value, ($('egArt') || {}).selectedOptions && $('egArt').selectedOptions[0] && $('egArt').selectedOptions[0].text].filter(Boolean).join(' · ');
    /* dealcheck-reiter.js schiebt alles außer eg-oben, rt-kern, rt-gruende, hc-kauf unter „Mehr anzeigen“: deshalb IN eg-oben */
    var ob = erg.querySelector('.eg-oben') || erg; ob.insertBefore(el('div', 'ci-sum', 'Gerechnet mit: ' + t), ob.firstChild);
  }
  function summeDeal() {
    var erg = $('dcErg'); if (!erg || !erg.offsetParent) return;
    var t = 'Gerechnet mit: ' + [($('dcKp') || {}).value && $('dcKp').value + ' €', ($('dcNkm') || {}).value && 'Miete ' + $('dcNkm').value + ' €', ($('dcWfl') || {}).value && $('dcWfl').value + ' m²',
      ($('dcBj') || {}).value && 'Bj ' + $('dcBj').value, ($('dcPlz') || {}).value && 'PLZ ' + $('dcPlz').value, ($('dcHg') || {}).value && 'Hausgeld ' + $('dcHg').value + ' €'].filter(Boolean).join(' · ');
    var alt = erg.querySelector('.ci-sum');   /* nach „Eingaben ändern“ neu schreiben, nicht stehen lassen */
    if (alt) { if (alt.textContent !== t) alt.textContent = t; return; }
    erg.insertBefore(el('div', 'ci-sum', t), erg.firstChild);
  }
  /* ── Idee 9 ── */
  var rechnet9 = false;
  function idee9() {
    var erg = $('egErg'), E = window.DpEigennutzerKern; if (!erg || !E || !erg.classList.contains('da') || erg.querySelector('.ci-leistbar') || rechnet9) return;
    var zahl = function (id) { var v = String(($(id) || {}).value || '').replace(/\./g, '').replace(',', '.'); return v ? Number(v) : null; };
    var e = { kp: zahl('egKp'), wfl: zahl('egWfl'), bj: zahl('egBj'), ek: zahl('egEk'), netto: zahl('egNetto'), plz: ($('egPlz') || {}).value || '', objektart: ($('egArt') || {}).value || 'efh',
      bindung: Number(($('egBindung') || {}).value) || 10, tilgung: zahl('egTilg') };
    if (!(e.netto > 0) || !(e.kp > 0) || !/^\d{5}$/.test(e.plz)) return;
    rechnet9 = true;
    E.daten(e.plz, e.bj, e.wfl, { objektart: e.objektart }).then(function (d) {
      rechnet9 = false;
      var r0 = E.rechne(e, d), gr = r0 && r0.kern && r0.kern.leistbarkeit && r0.kern.leistbarkeit.grenzen; if (!gr) return;
      var quote = function (kp) { var r = E.rechne(Object.assign({}, e, { kp: kp }), d); return r && r.kern && r.kern.leistbarkeit ? r.kern.leistbarkeit.quote : null; };
      var lo = 10000, hi = Math.max(e.kp * 3, 300000);
      if (quote(lo) == null || quote(lo) > gr.gruen) return;
      for (var i = 0; i < 40 && hi - lo > 1000; i++) { var m = (lo + hi) / 2; if (quote(m) <= gr.gruen) lo = m; else hi = m; }
      var grenze = Math.floor(lo / 5000) * 5000;
      var box = el('span', 'ci-leistbar');
      box.innerHTML = 'Bei deinem Netto von <b>' + eur(e.netto) + '</b> bleibt die Belastung bis zu einem Kaufpreis von etwa <b>' + eur(grenze) + '</b> im grünen Bereich (bis '
        + gr.gruen + ' % vom Netto), mit deinem Eigenkapital und dem Zins von heute.';
      var kern = erg.querySelector('.rt-kern'); if (kern) kern.appendChild(box); else erg.appendChild(box);
    }).catch(function () { rechnet9 = false; });
  }

  function lauf() {
    if (an['1']) idee1();
    if (an['2']) idee2();
    if (an['3']) { summeHaus(); summeDeal(); }
    if (an['9']) idee9();
  }
  function start() {
    /* start-wahl-1 · Marcel 04.12.2026: „unten links immer noch so ein Kästchen … Das hatten wir als Test gemacht. Das können
       wir rausnehmen.“ Die Leiste erscheint nur noch mit ?ideen= in der Adresse, die Ideen selbst bleiben wie gemerkt. */
    if (q != null) leiste();
    lauf();
    /* der Haus-Check rendert außerhalb von #dkKarte (#egErg), deshalb die ganze Seite, gedrosselt */
    var t = null;
    new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; lauf(); }, 250); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 600); }); else setTimeout(start, 600);
})();
