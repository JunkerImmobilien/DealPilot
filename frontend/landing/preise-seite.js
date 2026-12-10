/* ═══════════════════════════════════════════════════════════════════════
   preise-seite.js · landing-preise-1 (10.12.2026) · nur preise.html
   ───────────────────────────────────────────────────────────────────────
   Marcel 10.12.2026: Der Umschalter Monatlich/Jährlich bleibt. Bei
   „jährlich“ zeigt die Karte die Ersparnis gegenüber monatlich, gerechnet
   aus den echten Preisen der Seite (data-m, data-y an .tk-price), nicht aus
   einer festen Zahl. Den Preis selbst schreibt weiter dp2-inhalt.js
   (preise()), hier steht nur die Notiz darunter und das Etikett am
   Umschalter. Keine Preisangabe wird hier erfunden: fehlt data-m oder
   data-y, bleibt die Notiz leer.

   Das Etikett am Umschalter stand bis hierher fest auf „−17 %“. Gemessen
   an den Preisen der Seite sind es 8,5 bis 8,7 % (Jahrespreis = 11 Monate,
   config.js v1246 „1 Freimonat“). Es heißt jetzt „1 Monat gratis“, und
   zwar nur, wenn das für JEDE Karte stimmt (Jahrespreis höchstens
   11 Monatspreise), sonst schreibt das Skript den kleinsten echten Anteil.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var box = document.getElementById('boxEinzel');
  if (!box) return;

  function eur(n) {
    return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',').replace(/,00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function zahlen(k) {
    var pr = k.querySelector('.tk-price[data-m][data-y]');
    if (!pr) return null;
    var m = parseFloat(pr.getAttribute('data-m')), y = parseFloat(pr.getAttribute('data-y'));
    if (!(m > 0) || !(y > 0)) return null;
    return { m: m, y: y, spar: Math.round((m * 12 - y) * 100) / 100 };
  }
  function zeit() {
    var on = document.querySelector('#segZeit button.on');
    return on && on.getAttribute('data-zeit') === 'j' ? 'j' : 'm';
  }

  function malen() {
    var z = zeit();
    box.querySelectorAll('.tk').forEach(function (k) {
      var note = k.querySelector('.pr1-note'), w = zahlen(k);
      if (!note) return;
      if (!w) { note.textContent = ''; return; }
      if (z === 'm') { note.textContent = 'oder ' + eur(w.y) + ' € im Jahr'; return; }
      note.innerHTML = '';
      note.appendChild(document.createTextNode('entspricht ' + eur(w.y / 12) + ' € im Monat'));
      if (w.spar > 0) {
        var s = document.createElement('span');
        s.className = 'pr1-spart';
        s.textContent = 'du sparst ' + eur(w.spar) + ' € gegenüber monatlich';
        note.appendChild(document.createElement('br'));
        note.appendChild(s);
      }
    });
  }

  /* Etikett am Umschalter aus den Karten */
  function etikett() {
    var el = document.querySelector('[data-pr1-spar]');
    if (!el) return;
    var alle = [].map.call(box.querySelectorAll('.tk'), zahlen).filter(Boolean);
    if (!alle.length) { el.textContent = ''; return; }
    var monat = alle.every(function (w) { return w.y <= w.m * 11 + 0.005; });
    if (monat) { el.textContent = '1 Monat gratis'; return; }
    var min = Math.min.apply(null, alle.map(function (w) { return w.spar / (w.m * 12) * 100; }));
    el.textContent = min > 0 ? '−' + String(Math.floor(min * 10) / 10).replace('.', ',') + ' %' : '';
  }

  /* Die einzige Zahl im Block „Die kurze Rechnung“: Monatspreis aus der Karte */
  function rechnung() {
    document.querySelectorAll('[data-pr1-preis]').forEach(function (el) {
      var k = box.querySelector('.tk[data-plan="' + el.getAttribute('data-pr1-preis') + '"]');
      var w = k && zahlen(k);
      if (w) el.textContent = eur(w.m) + ' €';
    });
  }

  var sz = document.getElementById('segZeit');
  /* nach preise() aus dp2-inhalt.js, das am selben Umschalter hängt */
  if (sz) sz.addEventListener('click', function () { setTimeout(malen, 0); });
  /* Die Unterzeile setzt dp2-inhalt.js beim Umschalten mit Gedankenstrich („—“). Kundentext ohne Strich, dieselbe
     Aussage. dp2-inhalt.js bleibt unverändert, weil auch index.html es lädt. */
  var SUB = {
    einzel: 'Für private Investoren. Ein Konto, deine Objekte.',
    partner: 'Für Kanzleien, Maklerbüros und Finanzierer. Deine Mandanten unter deiner Marke.'
  };
  var sa = document.getElementById('segArt');
  if (sa) sa.addEventListener('click', function () {
    setTimeout(function () {
      var on = document.querySelector('#segArt button.on'), sub = document.getElementById('segSub');
      var art = on && on.getAttribute('data-art');
      if (sub && SUB[art]) sub.textContent = SUB[art];
    }, 0);
  });
  etikett();
  rechnung();
  malen();
})();
