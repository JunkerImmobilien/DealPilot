/* M8 26.11.2026 · Drehbuch für die LANDING im Messe-Studio (Video „Der Deal-Check“).
   Das Studio lädt mit REIHE.<x>.seite eine andere Seite als die App (hier landing/index.html) und hängt
   diese Datei nach dem Laden in das iframe. Gleiches Protokoll wie messe-drehbuch.js: 'bereit' an das Studio,
   auf 'los' warten, je Szene 'kapitel', am Ende 'ende'.
   Nichts wird gekauft: der Lauf endet vor „Bericht kaufen“. Die zwei Unterlagen sind die erfundenen
   Muster unter /messe-dateien/lindenallee-14/ (Exposé und Mietaufstellung). Ausgelesen wird echt (Staging). */
(function () {
  'use strict';
  if (window.__dpmLanding) return; window.__dpmLanding = true;
  /* V1 26.11.2026 · Aktions-Leiste und -Fenster (Black Week) nie im Video: sie veralten und verdecken das Fenster */
  try { var _bf = document.createElement('style'); _bf.textContent = '#dp-bf-leiste,#dp-bf-pop,[id^="dp-bf-"]:not(style){display:none!important}'; document.head.appendChild(_bf); } catch (e) {}
  function an(m) { try { m.source = 'dp-messe-studio'; window.parent.postMessage(m, location.origin); } catch (e) {} }
  function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function q(s, w) { return (w || document).querySelector(s); }
  function qa(s, w) { return [].slice.call((w || document).querySelectorAll(s)); }
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }
  async function warteAuf(f, ms) { var t0 = Date.now(); while (Date.now() - t0 < (ms || 8000)) { try { var x = f(); if (x) return x; } catch (e) {} await warte(250); } return null; }
  function lies(t, x) { return Math.round(4000 + 1000 * (String(t).length + String(x).replace(/<[^>]+>/g, '').length) / 15); }

  /* Rahmen um das Ziel (Gold, wie der Kegel der App), scrollt es in die Mitte */
  var rahmen = null, ziel = null, takt = null;
  function css() {
    if (q('#dpm-l-css')) return;
    var s = document.createElement('style'); s.id = 'dpm-l-css';
    s.textContent = '#dpm-l-rahmen{position:fixed;z-index:2147483000;pointer-events:none;border:3px solid var(--wl-c9a84c, #C9A84C);border-radius:14px;'
      + 'box-shadow:0 0 0 9999px rgba(5,5,5,.28),0 0 26px color-mix(in srgb, var(--wl-c9a84c, #C9A84C) 60%, transparent);transition:all .45s cubic-bezier(.2,.8,.2,1);opacity:0}'
      + '#dpm-l-rahmen.an{opacity:1}'
      + 'html.dpm-l #bwPopup,html.dpm-l .bw-popup,html.dpm-l #dp-cookie,html.dpm-l .cookie-banner,html.dpm-l [id*="cookie"],html.dpm-l .ec-demo{display:none!important}';
    document.head.appendChild(s);
    document.documentElement.classList.add('dpm-l');
  }
  function zeige(e, pad) {
    ziel = e || null; pad = pad || 10;
    if (!rahmen) { rahmen = document.createElement('div'); rahmen.id = 'dpm-l-rahmen'; document.body.appendChild(rahmen); }
    if (!ziel) { rahmen.classList.remove('an'); return; }
    try { ziel.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {}
    if (!takt) takt = setInterval(function () {
      if (!ziel || !ziel.isConnected) { rahmen.classList.remove('an'); return; }
      var r = ziel.getBoundingClientRect();
      rahmen.style.left = (r.left - pad) + 'px'; rahmen.style.top = (r.top - pad) + 'px';
      rahmen.style.width = (r.width + 2 * pad) + 'px'; rahmen.style.height = (r.height + 2 * pad) + 'px';
      rahmen.classList.add('an');
    }, 120);
  }
  var N = 0, I = -1, KICK = 'Der Deal-Check';
  function fuellen() {   /* Pflichtfelder, die leer sind, mit Musterwerten (nichts Echtes) */
    var setz = function (sel, v) { var e = q(sel, fenster()); if (e && String(e.value).trim() === '') { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
    setz('#ecgEk', '300000'); setz('#ecgZins', '3,9');
    qa('.ec-wahl', fenster()).forEach(function (w) { if (!q('button.an', w)) { var b0 = q('button', w); if (b0) b0.click(); } });
  }
  async function zeile(titel, text, extra) { I++; an({ type: 'kapitel', kick: KICK, titel: titel, text: text, i: I, n: N }); await warte(lies(titel, text) + (extra || 0)); }
  function fenster() { return q('.ec-fenster:not([hidden]) .ec-box'); }
  function inhalt() { var f = fenster(); return f && (q('.ec-inhalt', f) || f); }

  var SZENEN = [
    async function () {   /* 1 · Deal-Check auf der Startseite */
      var k = await warteAuf(function () { return q('#dkKarte'); }, 6000);
      zeige(k ? (k.closest('.dk-szene') || k) : q('#dealcheck'), 14);
      await warte(1200);
      await zeile('Der Deal-Check', 'Kaufpreis und Miete rein, ein Score raus. Ohne Anmeldung, mit derselben Rechnung wie im Quick-Check.');
    },
    async function () {   /* 2 · Unterlagen statt Tippen */
      var b = await warteAuf(function () { return qa('.ec-start').filter(function (x) { return x.offsetWidth; })[0]; }, 8000);
      if (b) { zeige(b, 8); await warte(1600); b.click(); }
      else if (window.DpEinzelCheck) DpEinzelCheck.auf();
      var inp = await warteAuf(function () { var f = fenster(); return f && q('input[type=file]', f); }, 8000);
      if (inp) {
        var namen = ['01-expose-lindenallee-14.pdf', '02-mietaufstellung-lindenallee-14.pdf'], dt = new DataTransfer();
        for (var i = 0; i < namen.length; i++) {
          try { var r = await fetch('/messe-dateien/lindenallee-14/' + namen[i]); var bl = await r.blob(); dt.items.add(new File([bl], namen[i], { type: 'application/pdf' })); } catch (e) {}
        }
        inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await warteAuf(function () { return q('.ec-ablage .ec-dok', fenster()); }, 6000);
      zeige(q('.ec-ablage', fenster()) || fenster(), 10);
      await zeile('Unterlagen statt Tippen', 'Exposé und Mietaufstellung hochladen. Zwei Unterlagen liest DealPilot kostenlos aus.');
    },
    async function () {   /* 3 · Erst auslesen */
      var los = await warteAuf(function () { var x = q('.ec-los', fenster()); return x && !x.disabled && x; }, 5000);
      if (los) { zeige(los, 8); await warte(1200); los.click(); }
      await warte(600);
      zeige(q('.ec-lesen', fenster()) || inhalt(), 10);
      var t0 = Date.now();
      I++; an({ type: 'kapitel', kick: KICK, titel: 'Erst auslesen', text: 'Die Unterlagen werden geschwärzt und ausgelesen. Erst danach fragt DealPilot, was noch fehlt.', i: I, n: N });
      await warteAuf(function () { return q('.ec-grund', fenster()); }, 120000);
      fuellen();   /* M9 26.11.: sofort, sonst steht 'Es fehlt noch' rot im Bild */
      var rest = lies('Erst auslesen', 'Die Unterlagen werden geschwärzt und ausgelesen. Erst danach fragt DealPilot, was noch fehlt.') - (Date.now() - t0);
      if (rest > 0) await warte(rest);
    },
    async function () {   /* 4 · Grundangaben mit Herkunft */
      var g = q('.ec-grund', fenster());
      /* M9 26.11.: VOR der Zeile füllen, sonst stehen Eigenkapital und Zins leer und rot im Bild. Pflichtfelder, die noch leer sind, mit Musterwerten füllen (nichts Echtes) */
      fuellen();
      await warte(400);
      zeige(g || inhalt(), 8);
      await warte(800);
      await zeile('Die Grundangaben', 'Was in den Unterlagen steht, ist schon eingetragen, mit Herkunft. Du ergänzt nur, was fehlt.');
      var sub = g && (q('button[type=submit]', g) || qa('button', g).filter(function (x) { return /weiter|rechnen|prüfen|Ergebnis/i.test(txt(x)); })[0]);
      if (sub) { zeige(sub, 8); await warte(1200); sub.click(); }
    },
    async function () {   /* 5 · Ergebnis */
      var u = await warteAuf(function () { return q('.ec-urteil', fenster()); }, 20000);
      zeige(u || inhalt(), 10);
      await warte(600);
      await zeile('Das Ergebnis', 'Ein Score wie im Quick-Check, darunter Objekt gegen Finanzierung. So siehst du, ob das Haus trägt oder nur die Finanzierung.');
    },
    async function () {   /* 6 · Mietpotenzial und was die Unterlagen sagen */
      var m = qa('.ec-l', fenster()).filter(function (x) { return x.offsetWidth && /^Unterlagen|gelesen/i.test(txt(x)); })[0];
      if (m) zeige(m.parentElement || m, 10);
      await zeile('Gelesen, nicht getippt', 'Was aus den Unterlagen kommt, steht dabei. Weicht etwas von deiner Angabe ab, übernimmst du es mit einem Klick.');
    },
    async function () {   /* 7 · Bericht, vor dem Kauf */
      var k = await warteAuf(function () { return q('.ec-weg-1', fenster()); }, 6000);
      if (k) zeige(k, 10);
      await zeile('Der Bericht', 'Für den ganzen Bericht mit Marktwert, Mietspiegel und Rechenweg als PDF. Vorher siehst du, wie tief er für dieses Haus rechnen kann.');
    }
  ];
  /* V5 30.11.2026 · Video „Der Haus-Check“ (landing/haus-check.html, Karte „Selbst nutzen“). Marcel: „ja mach die videos fertig“.
     Gerechnet wird die kostenlose Schnellrechnung (Bauzins und Mietspiegel, keine KI, kein Marktbericht). Nichts wird gekauft:
     der Lauf endet vor „Haus-Check kaufen“. Die Eingaben sind die Beispielwerte der Karte (erfunden). Jede Zahl im Text
     wird aus der Karte gelesen. */
  function hc(s) { return q(s, q('.eg-karte') || document); }
  function hcText(s) { return txt(hc(s)); }
  var SZENEN_HC = [
    async function () {   /* 1 · die Karte */
      var k = await warteAuf(function () { var x = q('.eg-karte'); return x && x.offsetHeight && x; }, 8000);
      var um = q('.eg-umsch'); if (um) { var b = qa('button', um).filter(function (x) { return /selbst/i.test(txt(x)); })[0]; if (b && !b.classList.contains('an')) b.click(); }
      zeige(k ? (k.closest('.dk-szene') || k) : q('#dealcheck'), 14);
      await warte(1200);
      await zeile('Ist das Haus gut?', 'Der Haus-Check ist für alle, die selbst einziehen. Kaufpreis, Wohnfläche, Baujahr und Postleitzahl reichen.');
    },
    async function () {   /* 2 · die Eingaben */
      /* vp-1205 · seit landing-reiter-2b (30.11.2026 abends) ist die PLZ Pflicht und steht nicht mehr als Beispielwert im
         Feld; ohne sie startet „Haus prüfen“ nicht. Eingetragen wird die frühere Beispiel-PLZ der Karte (33602). */
      var p = hc('#egPlz') || q('#egPlz');
      if (p && !/^\d{5}$/.test(String(p.value || '').trim())) { p.value = '33602'; p.dispatchEvent(new Event('input', { bubbles: true })); p.dispatchEvent(new Event('change', { bubbles: true })); }
      await warte(500);
      var f = q('.rt-pflicht', q('#egVorne') || document) || hc('.eg-vorne .eg-felder'); zeige(f || hc('.eg-vorne'), 10);
      await warte(700);
      await zeile('Die Eingaben', 'Hier ein Beispiel: <b>' + (hc('#egKp') || {}).value + ' €</b> für <b>' + (hc('#egWfl') || {}).value + ' m²</b>, Baujahr ' + (hc('#egBj') || {}).value + (p && p.value ? ', PLZ ' + p.value : '') + '. Vorne nur das Nötigste.');
    },
    async function () {   /* 3 · erweiterte Angaben (vp-1205: seit dc-kompakt-1, 04.12.2026, zugeklappt mit vier Reitern) */
      /* vid-1206 · im Aufnahmelauf 06.12. einmal nicht gefunden (Rückfall #egMehr, Reiter Bericht offen): bis 4 s warten */
      var k = await warteAuf(function () { return qa('.rt-erw-knopf', q('#egVorne') || document).filter(function (x) { return x.offsetWidth; })[0]; }, 4000);
      if (k) {
        if (k.getAttribute('aria-expanded') !== 'true') k.click();
        await warte(900);
        var w = k.closest('.rt-erw') || k.parentNode; zeige(w, 10);
        var tabs = qa('.rt-tab', w).map(function (t) { var c = t.cloneNode(true); qa('.rt-n,.rt-pfl', c).forEach(function (x) { x.remove(); }); return txt(c); }).filter(Boolean);
        var liste = tabs.length > 1 ? tabs.slice(0, -1).join(', ') + ' und ' + tabs[tabs.length - 1] : (tabs[0] || '');
        var zahlw = ['', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs'][tabs.length] || String(tabs.length);
        /* vid-1206 · Netto im Monat ist seit dc-kompakt-1 leer (vorher kam die Leistbarkeit mit): ohne ihn zeigte das
           Video „Leistbarkeit –“ und „Netto-Einkommen eintragen“. Beispielwert = Platzhalter des Feldes (5.200). */
        var nf = hc('#egNetto') || q('#egNetto'), netto = '';
        if (nf) {
          var ft = qa('.rt-tab', w).filter(function (t) { return /Finanz/i.test(txt(t)); })[0];
          if (ft) { ft.click(); await warte(700); }
          if (!String(nf.value || '').trim()) { nf.value = '5.200'; nf.dispatchEvent(new Event('input', { bubbles: true })); nf.dispatchEvent(new Event('change', { bubbles: true })); }
          netto = String(nf.value || '').trim();
          if (nf.offsetWidth) zeige(nf.closest('.eg-f') || nf, 10);
        }
        await zeile('Erweiterte Angaben', (liste ? 'In ' + zahlw + ' Reiter' + (tabs.length === 1 ? ': <b>' : 'n: <b>') + liste + '</b>. ' : '') + 'Alles freiwillig.' + (netto ? ' Im Beispiel <b>' + netto + ' €</b> Netto im Monat.' : ''));
        if (k.getAttribute('aria-expanded') === 'true') k.click();
        await warte(600);
        return;
      }
      var d = hc('#egMehr'); if (d) d.open = true;
      await warte(700);
      zeige(d, 10);
      await zeile('Weitere Angaben', 'Eigenkapital, Netto-Einkommen, Zustand, Zinsbindung und Tilgung. Alles freiwillig, die Schnellrechnung kommt auch ohne aus.');
      if (d) d.open = false;
      await warte(500);
    },
    async function () {   /* 4 · prüfen und umdrehen */
      var sb = hc('#egStart'); if (sb) { zeige(sb, 8); await warte(1200); sb.click(); }
      var h = await warteAuf(function () { var x = hc('#egHinten'); return x && !x.hidden && hc('.eg-oben') && x; }, 20000);
      await warte(2200);   /* der Ring zählt hoch */
      zeige(hc('.eg-oben') || h, 10);
      var sc = hcText('#egZahl'), u = hcText('.eg-urteil h3');
      await zeile('Das Urteil', (u ? u.replace(/^Ist das Haus gut\?\s*/, 'Ist das Haus gut? <b>').replace(/\.?$/, '</b>') : 'Das Urteil') + (sc ? ', <b>' + sc + ' von 100</b>' : '') + '. Gerechnet mit dem Zins von heute und der ortsüblichen Miete.');
    },
    async function () {   /* 5 · drei Gruppen */
      /* vid-1206 · seit landing-reiter-2 liegen Gruppen, Zahlen, Monatsrechnung und Nebenkosten unter „Mehr anzeigen“
         (details.rt-mehr, zu): zugeklappt haben sie ein Rechteck, sind aber nicht zu sehen, der Rahmen zeigte ins Leere */
      var md = hc('.rt-mehr'); if (md && !md.open) { md.open = true; await warte(600); }
      zeige(hc('.eg-gr'), 10);
      var g = qa('.eg-g', q('.eg-karte')).map(function (x) { return { k: txt(q('span', x)), s: txt(q('b', x)) }; }).filter(function (x) { return x.k; });
      await zeile('Preis, Zustand, Leistbarkeit', g.length ? g.map(function (x) { return x.k.charAt(0) + x.k.slice(1).toLowerCase() + ' <b>' + x.s + '</b>'; }).join(', ') + '. Unter jedem Balken steht der Grund in einem Satz.' : 'Drei Gruppen mit je einem Satz dazu.');
    },
    async function () {   /* 6 · ersparte Miete, Rate, kaufen oder mieten */
      var z = hc('.eg-zahlen'); zeige(z && z.parentNode ? z : hc('.eg-erg'), 10);
      var w = qa('.eg-zahlen > div', q('.eg-karte')).map(function (x) { return { b: txt(q('b', x)), s: txt(q('span', x)) }; });
      var mi = w[0] || {}, ra = w[1] || {};
      await zeile('Kaufen oder mieten?', (mi.b ? 'Ersparte Miete <b>' + mi.b + '</b>, Rate <b>' + ra.b + '</b> im Monat. ' : '') + hcText('.eg-satz'));
    },
    async function () {   /* 7 · passt es zu mir */
      var a = hc('.eg-zusatz'); zeige(a || hc('.eg-amp'), 10);
      var sum = qa('.eg-mon .eg-sum b', q('.eg-karte')).map(txt)[0];
      await zeile('Passt es zu mir?', hcText('.eg-amp').replace(/^Passt es zu mir\?\s*/, '') + (sum ? ' Alles zusammen <b>' + sum + '</b> im Monat, die Nebenkosten einzeln aufklappbar.' : ''));
    },
    async function () {   /* 8 · Kurzurteil und Kaufnebenkosten */
      var nk = qa('.eg-zusatz .eg-nk', q('.eg-karte')).filter(function (x) { return /^Kaufnebenkosten \d/.test(txt(x)); })[0];   /* vid-1206 · auch der Eigenkapital-Hinweis nennt das Wort */
      zeige(nk || hc('.eg-urt'), 10);
      var m = /Kaufnebenkosten ([\d.]+[\s ]€) \(([\d,]+[\s ]%)\)/.exec(txt(nk));   /* vid-1206 · geschütztes Leerzeichen vor € und % */
      await zeile('Kaufnebenkosten', (m ? '<b>' + m[1] + '</b>, ' + m[2] + ' vom Kaufpreis: ' : '') + 'Grunderwerbsteuer, Notar, Grundbuch und Makler einzeln, für die Gemeinde gerechnet.');
    },
    async function () {   /* 9 · der Bericht, nicht gekauft */
      var k = await warteAuf(function () { return hc('#hcKauf'); }, 5000);
      zeige(k, 10);
      var p = (/([\d,]+ €)/.exec(hcText('#hcKaufen')) || [])[1];
      await zeile('Der ganze Haus-Check als PDF', 'Wert nach ImmoWertV mit Rechenweg, indikativer Beleihungswert, Haushaltsrechnung, Lage und Umfeld. Einmalig' + (p ? ' <b>' + p + '</b>' : '') + ', ohne Abo.');
    }
  ];
  var NAME = (function () { try { return new URLSearchParams(location.search).get('messe') || ''; } catch (e) { return ''; } })();
  if (NAME === 'landing-hauscheck') { SZENEN = SZENEN_HC; KICK = 'Der Haus-Check'; }
  N = SZENEN.length;

  async function lauf() {
    css();
    var t0 = Date.now();
    for (var i = 0; i < SZENEN.length; i++) { try { await SZENEN[i](); } catch (e) { try { console.warn('[messe-landing]', e); } catch (x) {} } }
    /* V5 30.11.2026 · Soll je Drehbuch wie in messe-drehbuch.js (sollPruefen): zu wenige Kapitel oder zu kurz = Aufnahme verworfen */
    var SOLL = { 'landing-dealcheck': { zeilen: 7, sek: 45 }, 'landing-hauscheck': { zeilen: 9, sek: 60 } }[NAME || 'landing-dealcheck'];
    var sek = (Date.now() - t0) / 1000;
    window.DPM_SOLL_FEHLER = null;
    if (SOLL && (I + 1 < SOLL.zeilen || sek < SOLL.sek)) {
      window.DPM_SOLL_FEHLER = (NAME || 'landing-dealcheck') + ': ' + (I + 1) + ' Kapitel, ' + Math.round(sek) + ' s, Soll ' + SOLL.zeilen + ' Kapitel und ' + SOLL.sek + ' s';
      try { console.error('[messe-landing] SOLL VERFEHLT ' + window.DPM_SOLL_FEHLER); } catch (x) {}
      an({ type: 'soll', text: window.DPM_SOLL_FEHLER });
    }
    an({ type: 'ende' });
    await warte(1400);
    zeige(null);
  }
  addEventListener('message', function h(e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'dp-messe-studio' || e.data.type !== 'los') return;
    removeEventListener('message', h); lauf();
  });
  css();
  setTimeout(function () { an({ type: 'bereit', titel: KICK, n: N }); }, 1500);
  window.DPM_LANDING = { lauf: lauf };
})();
