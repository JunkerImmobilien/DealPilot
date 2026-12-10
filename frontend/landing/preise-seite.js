/* ═══════════════════════════════════════════════════════════════════════
   preise-seite.js · landing-preise-1 (10.12.2026) · preise.html, seit
   landing-preise-2 auch der Preisteaser der Startseite (index.html #pricing)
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

   landing-preise-2 (Marcel 10.12.2026):
   · Rabatt im ersten Jahr, NUR Investor jährlich: Zahlen aus der EINEN
     Quelle js/erstjahr-rabatt.js (vom App-Host geladen, wie partner-pakete.js
     die Staffeln lädt). Das HTML trägt denselben Satz als Rückfall, der
     Prüfer tools/erstjahr-rabatt-pruefen.mjs hält beide gleich.
     Sichtbar nur bei „jährlich“: [data-erstjahr] unter den Karten und die
     Notiz der Investor-Karte.
   · „Monatlich kündbar“ in der Vertrauensleiste ([data-pr1-nur-monat]) nur
     bei „monatlich“.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var box = document.getElementById('boxEinzel');
  if (!box) return;

  var h = location.hostname, app = /(^|\.)staging\.dealpilot\.immo$/.test(h) ? 'https://app.staging.dealpilot.immo/' : 'https://app.dealpilot.immo/';
  if (/^(localhost|127\.0\.0\.1)$/.test(h) || /^app\./.test(h)) app = '/';
  var QUELLE = 'js/erstjahr-rabatt.js?v=landing-preise-2';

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
  /* Rabatt im ersten Jahr: nur wenn die Quelle geladen ist UND ihr Jahrespreis dem der Karte entspricht */
  /* Rückfall, solange die Quelle nicht geladen ist: dieselben Zahlen aus data-* am Satz unter den Karten (Prüfer hält sie gleich) */
  function rueckfall() {
    var el = document.querySelector('[data-erstjahr][data-plan][data-erstes-jahr][data-jahrespreis]');
    if (!el) return null;
    var e = parseFloat(el.getAttribute('data-erstes-jahr')), j = parseFloat(el.getAttribute('data-jahrespreis'));
    if (!(e > 0) || !(j > e)) return null;
    return { PLAN: el.getAttribute('data-plan'), ERSTES_JAHR: e, JAHRESPREIS: j,
      monatText: function () { return 'entspricht ' + eur(Math.round(e / 12 * 100) / 100) + ' € im Monat im ersten Jahr'; } };
  }
  function erstjahr(k, w) {
    var E = window.DpErstjahr || rueckfall();
    if (!E || !w || k.getAttribute('data-plan') !== E.PLAN) return null;
    return Math.abs(w.y - E.JAHRESPREIS) < 0.005 ? E : null;
  }

  function malen() {
    var z = zeit();
    box.querySelectorAll('.tk').forEach(function (k) {
      var note = k.querySelector('.pr1-note'), w = zahlen(k);
      if (!note) return;
      if (!w) { note.textContent = ''; return; }
      if (z === 'm') { note.textContent = 'oder ' + eur(w.y) + ' € im Jahr'; return; }
      note.innerHTML = '';
      var E = erstjahr(k, w);
      if (E) {
        var b = document.createElement('span');
        b.className = 'pr1-erst';
        b.textContent = 'im ersten Jahr ' + eur(E.ERSTES_JAHR) + ' €';
        note.appendChild(b);
        note.appendChild(document.createElement('br'));
        note.appendChild(document.createTextNode(E.monatText()));
        return;
      }
      note.appendChild(document.createTextNode('entspricht ' + eur(w.y / 12) + ' € im Monat'));
      if (w.spar > 0) {
        var s = document.createElement('span');
        s.className = 'pr1-spart';
        s.textContent = 'du sparst ' + eur(w.spar) + ' € gegenüber monatlich';
        note.appendChild(document.createElement('br'));
        note.appendChild(s);
      }
    });
    /* Satz unter den Karten und Vertrauensleiste */
    document.querySelectorAll('[data-erstjahr]').forEach(function (el) {
      if (window.DpErstjahr) {
        var t = el.querySelector('[data-erstjahr-text]');
        if (t) t.textContent = window.DpErstjahr.text();
      }
      el.hidden = z !== 'j';
    });
    document.querySelectorAll('[data-pr1-nur-monat]').forEach(function (el) { el.hidden = z !== 'm'; });
  }

  /* Etikett am Umschalter aus den Karten */
  function etikett() {
    var alle = [].map.call(box.querySelectorAll('.tk'), zahlen).filter(Boolean);
    var text = '';
    if (alle.length) {
      var monat = alle.every(function (w) { return w.y <= w.m * 11 + 0.005; });
      if (monat) text = '1 Monat gratis';
      else {
        var min = Math.min.apply(null, alle.map(function (w) { return w.spar / (w.m * 12) * 100; }));
        text = min > 0 ? '−' + String(Math.floor(min * 10) / 10).replace('.', ',') + ' %' : '';
      }
    }
    document.querySelectorAll('[data-pr1-spar]').forEach(function (el) { el.textContent = text; });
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
  /* Die Unterzeile setzt dp2-inhalt.js beim Umschalten (seit landing-preise-2 ohne Strich). Hier dieselbe Aussage,
     falls eine ältere dp2-inhalt.js aus dem Zwischenspeicher kommt. */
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

  /* Quelle des Erstjahr-Rabatts nachladen, danach neu malen */
  if (!window.DpErstjahr) {
    var s = document.createElement('script');
    s.src = app + QUELLE; s.async = true;
    s.onload = malen;
    document.body.appendChild(s);
  }
})();
