// landing-zaehlen-2 (30.11.2026): Admin-Ansicht "Landing". Vorgaenger v973.
// Zeitraum (7/30/90 Tage, seit Beginn der Zaehlung, frei von/bis), Einordnung der Besuche, Tagesansicht, Trichter,
// Absprung, Herkunft und Geraet mit Absprung, Kampagnen, Seiten, Klicks, Umwandlung, Wochenstand und Empfehlungen.
// Rechnung im Backend (services/landingAuswertung.js). Eigener fetch wie admin-stats.js.
(function () {
  'use strict';
  var zeit = { days: 30 };
  var BASE = '/api/v1/admin';
  var GOLD = '#c9a042', ROT = '#b8625c', GRUEN = '#3fa56c', GRAU = '#8a8578';
  function _token() { return localStorage.getItem('dp_admin_token') || ''; }
  async function _call(method, path) {
    var headers = {}; var t = _token(); if (t) headers['X-Admin-Token'] = t;
    var r = await fetch(BASE + path, { method: method, headers: headers });
    var data = null; try { data = await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error((data && (data.message || data.error)) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
    return data;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zahl(n) { return n == null ? '–' : new Intl.NumberFormat('de-DE').format(Math.round(n)); }
  function pz(n) { return n == null ? '–' : String(Math.round(n * 10) / 10).replace('.', ',') + ' %'; }
  function sek(n) { return n == null ? '–' : String(Math.round(n * 10) / 10).replace('.', ',') + ' s'; }
  function datum(t) { return t ? t.slice(8, 10) + '.' + t.slice(5, 7) + '.' + t.slice(0, 4) : ''; }
  var KL = { aktiv: ['angesehen', GRUEN], startbild: ['im Startbild weg', ROT], kurz: ['Unterseite, nichts getan', '#d0915a'], vorschau: ['unter 1 s', GRAU], unbekannt: ['ohne Dauer', '#55524a'] };

  function kpi(label, val, sub) {
    return '<div class="lp-kpi"><div class="lp-kpi-v">' + val + '</div><div class="lp-kpi-l">' + label + '</div>' +
      (sub ? '<div class="lp-kpi-s">' + sub + '</div>' : '') + '</div>';
  }
  function bar(label, val, max, color, extra) {
    var w = max > 0 ? Math.max(2, Math.round(val / max * 100)) : 0;
    return '<div class="lp-bar"><div class="lp-bar-l">' + label + '</div>' +
      '<div class="lp-bar-t"><div class="lp-bar-f" style="width:' + w + '%;background:' + (color || GOLD) + '"></div></div>' +
      '<div class="lp-bar-v">' + zahl(val) + (extra ? ' <span>' + extra + '</span>' : '') + '</div></div>';
  }
  function karte(titel, inhalt, hinweis) {
    return '<div class="lp-card"><h3>' + titel + '</h3>' + (hinweis ? '<div class="lp-hint">' + hinweis + '</div>' : '') + inhalt + '</div>';
  }
  function stapel(k, n) {
    if (!n) return '';
    return '<div class="lp-stapel">' + Object.keys(KL).map(function (c) {
      var v = (k && k[c]) || 0; if (!v) return '';
      return '<i style="width:' + (v / n * 100) + '%;background:' + KL[c][1] + '" title="' + KL[c][0] + ': ' + v + '"></i>';
    }).join('') + '</div>';
  }
  function tabelle(kopf, zeilen) {
    return '<div class="lp-tw"><table class="lp-t"><thead><tr>' + kopf.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
      '</tr></thead><tbody>' + zeilen.map(function (z) { return '<tr>' + z.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>';
  }

  function render(d) {
    var host = document.getElementById('lp-body'); if (!host) return;
    var g = d.gesamt || { klassen: {} }, z = d.zeitraum || {};
    var html = '<div class="lp-zeit">Zeitraum ' + datum(z.von) + ' bis ' + datum(z.bis) + ' · gezählt seit ' + datum(z.zaehl_beginn) +
      ' · anonym, ohne Cookie, ohne IP und seit 30.11.2026 ohne Speicherung im Browser</div>';

    var em = d.empfehlungen || [];
    html += karte('Auswertung und Empfehlungen', em.length ? em.map(function (e) {
      return '<div class="lp-em lp-em-' + e.stufe + '"><b>' + esc(e.titel) + '</b><div>' + esc(e.text) + '</div></div>';
    }).join('') : '<div class="lp-empty">Keine Auffälligkeiten.</div>', 'Regeln mit festen Schwellen, jede ab 30 Besuchern. Die Zahl steht immer dabei.');

    html += '<div class="lp-kpis">' +
      kpi('Besucher', zahl(g.n), (z.von < z.zaehl_v3 ? 'bis 30.11. je Tab, danach je Aufruf' : 'je Aufruf, Folgeseiten nicht mitgezählt') + (d.folgeseiten ? ' · ' + zahl(d.folgeseiten) + ' Folgeseiten' : '')) +
      kpi('Angesehen', zahl(g.klassen.aktiv), pz(g.aktiv_pct) + ' gescrollt, geklickt oder weiter') +
      kpi('Im Startbild weg', zahl(g.klassen.startbild), pz(g.startbild_pct) + ' der Startseiten-Besucher') +
      kpi('Unter 1 Sekunde', zahl(g.klassen.vorschau), pz(g.vorschau_pct) + ' Fehlklick oder Vorschau') +
      kpi('Verweildauer', sek(g.dauer_median), 'Median') +
      kpi('Klickt einen Knopf', pz(g.klick_pct), 'Anteil der Besucher') +
      '</div>';
    html += '<div class="lp-legende">' + Object.keys(KL).map(function (c) { return '<span><i style="background:' + KL[c][1] + '"></i>' + KL[c][0] + ' ' + zahl(g.klassen[c]) + '</span>'; }).join('') + '</div>';

    var tage = d.tage || [], tmax = tage.reduce(function (a, x) { return Math.max(a, x.n); }, 0);
    html += karte('Besucher je Tag', tage.length ? tage.map(function (t) {
      return '<div class="lp-tag"><div class="lp-bar-l">' + datum(t.tag).slice(0, 6) + '</div><div class="lp-tag-t"><div style="width:' + (tmax ? t.n / tmax * 100 : 0) + '%">' +
        stapel(t, t.n) + '</div></div><div class="lp-bar-v">' + zahl(t.n) + ' <span>' + zahl(t.aktiv) + ' angesehen</span></div></div>';
    }).join('') : '<div class="lp-empty">Keine Besucher im Zeitraum.</div>');

    var tr = d.trichter || [];
    html += karte('Wie weit kommen Besucher der Startseite', tr.map(function (x) { return bar(esc(x.name), x.n, tr[0] ? tr[0].n : 0, GOLD, pz(x.pct)); }).join(''),
      z.von < z.zaehl_v2 ? 'Bis zum 30.11.2026 wurden Bildband und Ablauf nicht gezählt. Für die Zeit davor sind diese Zeilen zu niedrig.' : '');

    var ab = d.absprung || [], amax = ab.reduce(function (a, x) { return Math.max(a, x.n); }, 0);
    html += karte('Wo sie gehen (tiefster erreichter Abschnitt, ohne Klick auf einen Knopf oder Link)', ab.length ? ab.map(function (x) { return bar(esc(x.name), x.n, amax, ROT); }).join('') : '<div class="lp-empty">Keine Daten.</div>');

    var zeile = function (name, x) { return [name, zahl(x.n), pz(x.startbild_pct), pz(x.aktiv_pct), pz(x.vorschau_pct), sek(x.dauer_median), pz(x.klick_pct), stapel(x.klassen, x.n)]; };
    var kopf = ['', 'Besucher', 'im Startbild weg', 'angesehen', 'unter 1 s', 'Dauer (Median)', 'klickt', ''];
    html += karte('Herkunft', tabelle(kopf, (d.nachHerkunft || []).map(function (x) { return zeile(esc(x.herkunft), x); })));
    html += karte('Gerät', tabelle(kopf, (d.nachGeraet || []).map(function (x) { return zeile(esc({ mobile: 'Handy', desktop: 'Rechner', tablet: 'Tablet' }[x.geraet] || x.geraet), x); })));
    if ((d.kampagnen || []).length) html += karte('Anzeigen-Kampagnen (utm_campaign)', tabelle(kopf, d.kampagnen.map(function (x) { return zeile(esc(x.kampagne), x); })));

    var kg = d.klickGruppen || [], kmax = kg.reduce(function (a, x) { return Math.max(a, x.n); }, 0);
    var KN = { registrieren: 'Registrieren / Starten', dealcheck: 'Deal-Check', hauscheck: 'Haus-Check', preise: 'Preise', video: 'Videos', kontakt: 'Kontakt', kauf: 'Kaufen', weiter: 'Weiter auf eine Unterseite' };
    html += '<div class="lp-row"><div class="lp-half">' + karte('Klicks auf Knöpfe (Aufrufe je Gruppe)', kg.length ? kg.map(function (x) { return bar(esc(KN[x.gruppe] || x.gruppe), x.n, kmax, GRUEN, pz(x.pct)); }).join('') +
      '<div class="lp-klein">' + (d.klickTexte || []).map(function (x) { return esc(x.text) + ' (' + x.n + ')'; }).join(' · ') + '</div>' : '<div class="lp-empty">Keine Klicks.</div>') + '</div>';
    var se = d.seiten || [], smax = se.reduce(function (a, x) { return Math.max(a, x.n); }, 0);
    html += '<div class="lp-half">' + karte('Seiten (Aufrufe je Seite, mit Folgeseiten)', se.map(function (x) { return bar(esc(x.pfad), x.n, smax, GOLD); }).join('')) + '</div></div>';

    var u = d.umwandlung || {};
    var jp = u.je_produkt || {};
    html += karte('Umwandlung im Zeitraum', '<div class="lp-kpis lp-kpis-3">' +
      kpi('Neue Konten', zahl(u.registrierungen), 'ohne Testkonten') +
      kpi('Einzelberichte begonnen', zahl(u.kauf_begonnen), Object.keys(jp).map(function (p) { return p + ' ' + jp[p].begonnen; }).join(' · ')) +
      kpi('Einzelberichte bezahlt', zahl(u.kauf_bezahlt), Object.keys(jp).map(function (p) { return p + ' ' + jp[p].bezahlt; }).join(' · ')) + '</div>',
      'Nebeneinander gezählt. Eine Sitzung wird keinem Konto und keinem Kauf zugeordnet.');

    /* v7630 · Anmeldungen je Kampagne (Marcel 12.12.2026): utm-Werte reisen über die Adresse bis zur Registrierung und
       stehen am Konto (registrierung_utm). Feste Fenster 30 und 90 Tage, unabhängig vom Zeitraum oben. */
    var ka = d.kampagnen_anmeldungen;
    if (ka) {
      var kz = ka.zeilen || [], s30 = (ka.summe || {}).t30 || {}, s90 = (ka.summe || {}).t90 || {}, oh = ka.ohne_kampagne || {};
      var wert = function (x) { return x ? esc(x) : '<span style="opacity:.5">(ohne)</span>'; };
      html += karte('Anmeldungen je Kampagne (letzte 30 und 90 Tage)', kz.length ? tabelle(
        ['Quelle', 'Kampagne', 'Motiv', 'Besuche 30 T', 'Registrieren-Klicks 30 T', 'Anmeldungen 30 T', 'Besuche 90 T', 'Registrieren-Klicks 90 T', 'Anmeldungen 90 T'],
        kz.map(function (x) { return [wert(x.source), wert(x.campaign), wert(x.content), zahl(x.t30.besuche), zahl(x.t30.klicks), '<b>' + zahl(x.t30.anmeldungen) + '</b>',
          zahl(x.t90.besuche), zahl(x.t90.klicks), '<b>' + zahl(x.t90.anmeldungen) + '</b>']; }).concat([[ '<b>Summe</b>', '', '', zahl(s30.besuche), zahl(s30.klicks), '<b>' + zahl(s30.anmeldungen) + '</b>',
          zahl(s90.besuche), zahl(s90.klicks), '<b>' + zahl(s90.anmeldungen) + '</b>']]))
        + (ka.weitere ? '<div class="lp-klein">' + zahl(ka.weitere) + ' weitere Kampagnen nicht gezeigt.</div>' : '')
        : '<div class="lp-empty">Noch keine Besuche oder Anmeldungen mit Kampagnenangabe.</div>',
        'Anmeldungen ohne Kampagne: ' + zahl(oh.t30) + ' in 30 Tagen, ' + zahl(oh.t90) + ' in 90 Tagen. Erfasst ab 12.12.2026 (v7630), ohne Testkonten. ' +
        'Besuche zählen Einstiege mit utm-Angabe (Folgeseiten nicht), Klicks die Knöpfe „Registrieren“. Motiv = utm_content, vor dem 12.12. nicht gezählt.');
    }

    var w = d.wochen || [];
    html += karte('Wochenstand (gespeichert je abgeschlossene Woche)', w.length ? tabelle(['Woche ab', 'Besucher', 'angesehen', 'im Startbild weg', 'Dauer', 'klickt', 'Instagram-Anzeige weg', 'neue Konten', 'bezahlt'],
      w.map(function (x) { return [datum(x.woche), zahl(x.besucher), zahl(x.aktiv), pz(x.startbild_pct), sek(x.dauer_median), pz(x.klick_pct),
        x.instagram_anzeige ? pz(x.instagram_anzeige.startbild_pct) + ' von ' + zahl(x.instagram_anzeige.n) : '–', zahl(x.registrierungen), zahl(x.kauf_bezahlt)]; }))
      : '<div class="lp-empty">Der erste Wochenstand entsteht nach der ersten abgeschlossenen Woche.</div>');

    host.innerHTML = html;
  }

  function query() {
    if (zeit.alles) return '?alles=1';
    if (zeit.von) return '?von=' + zeit.von + (zeit.bis ? '&bis=' + zeit.bis : '');
    return '?days=' + (zeit.days || 30);
  }
  function load() {
    var host = document.getElementById('lp-body'); if (!host) return;
    host.innerHTML = '<div class="lp-empty">Lade Auswertung …</div>';
    _call('GET', '/landing-analytics' + query())
      .then(function (d) { render(d || {}); })
      .catch(function (e) { host.innerHTML = '<div class="lp-empty">Konnte die Auswertung nicht laden: ' + esc(e.message) + '</div>'; });
  }

  function init() {
    var link = document.querySelector('.nav-link[data-view="landing"]');
    if (link) link.addEventListener('click', function () { setTimeout(load, 30); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('#lp-days button'); if (!b) return;
      var d = b.getAttribute('data-d');
      if (d === 'frei') {
        var v = document.getElementById('lp-von'), bi = document.getElementById('lp-bis');
        if (!v || !v.value) return;
        zeit = { von: v.value, bis: bi && bi.value ? bi.value : '' };
      } else if (d === 'alles') zeit = { alles: true };
      else zeit = { days: parseInt(d, 10) || 30 };
      document.querySelectorAll('#lp-days button').forEach(function (x) { x.classList.toggle('on', x === b); });
      load();
    });
    if (!document.getElementById('lp-css')) {
      var st = document.createElement('style'); st.id = 'lp-css';
      st.textContent = [
        '.lp-zeit{font-size:12px;color:#A89F8E;margin:0 0 14px}',
        '.lp-kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin-bottom:10px}.lp-kpis-3{grid-template-columns:repeat(3,1fr)}',
        '@media (max-width:1100px){.lp-kpis{grid-template-columns:repeat(3,1fr)}}@media (max-width:640px){.lp-kpis{grid-template-columns:repeat(2,1fr)}.lp-row{flex-direction:column}}',
        '.lp-kpi{background:var(--surface,#141414);border:1px solid var(--border,#2a2a2a);border-radius:12px;padding:14px}',
        '.lp-kpi-v{font-size:24px;font-weight:700;color:#F2ECDC}.lp-kpi-l{font-size:12px;color:#E8E2D4;margin-top:3px}.lp-kpi-s{font-size:10.5px;color:#A89F8E;margin-top:2px}',
        '.lp-legende{display:flex;flex-wrap:wrap;gap:14px;font-size:11.5px;color:#A89F8E;margin:0 0 16px}.lp-legende i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}',
        '.lp-card{background:var(--surface,#141414);border:1px solid var(--border,#2a2a2a);border-radius:12px;padding:16px 18px;margin-bottom:16px}',
        '.lp-card h3{font-size:14px;margin:0 0 10px;color:#F2ECDC}.lp-hint{font-size:11.5px;color:#A89F8E;margin:-4px 0 10px}',
        '.lp-row{display:flex;gap:16px}.lp-half{flex:1;min-width:0}',
        '.lp-bar,.lp-tag{display:flex;align-items:center;gap:12px;margin-bottom:7px}.lp-bar-l{width:150px;font-size:12.5px;color:#E8E2D4;flex:0 0 auto;overflow-wrap:anywhere}',
        '.lp-bar-t,.lp-tag-t{flex:1;height:14px;background:rgba(140,140,140,.14);border-radius:7px;overflow:hidden}.lp-bar-f{height:100%;border-radius:7px}',
        '.lp-tag-t>div{height:100%}.lp-stapel{display:flex;height:100%;width:100%;border-radius:7px;overflow:hidden}.lp-stapel i{display:block;height:100%}',
        '.lp-tw .lp-stapel{height:10px;min-width:90px}',
        '.lp-bar-v{width:150px;text-align:right;font-size:12px;color:#E8E2D4;font-variant-numeric:tabular-nums}.lp-bar-v span{color:#A89F8E;font-size:11px}',
        '.lp-em{border-left:3px solid #55524a;padding:8px 12px;margin-bottom:10px;background:rgba(140,140,140,.06);border-radius:0 8px 8px 0}.lp-em b{display:block;color:#F2ECDC;font-size:13px;margin-bottom:3px}.lp-em div{font-size:12.5px;color:#D8D2C4;line-height:1.5}',
        '.lp-em-hoch{border-left-color:' + ROT + '}.lp-em-mittel{border-left-color:' + GOLD + '}',
        '.lp-tw{overflow-x:auto}.lp-t{width:100%;border-collapse:collapse;font-size:12px}.lp-t th{text-align:left;color:#A89F8E;font-weight:500;padding:5px 8px;border-bottom:1px solid var(--border,#2a2a2a);white-space:nowrap}.lp-t td{padding:6px 8px;color:#E8E2D4;border-bottom:1px solid rgba(140,140,140,.1);font-variant-numeric:tabular-nums}',
        '.lp-klein{font-size:11px;color:#A89F8E;margin-top:8px;line-height:1.6}',
        '.lp-empty{padding:20px;text-align:center;color:#A89F8E;font-size:13px}',
        '#lp-days{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px;margin-left:12px}#lp-days button{background:transparent;border:1px solid var(--border,#2a2a2a);color:#A89F8E;border-radius:8px;padding:5px 11px;font-size:12px;cursor:pointer}#lp-days button.on{background:' + GOLD + ';color:#1a1407;border-color:transparent}',
        '#lp-days input{background:transparent;border:1px solid var(--border,#2a2a2a);color:#E8E2D4;border-radius:8px;padding:4px 6px;font-size:12px}'
      ].join('');
      document.head.appendChild(st);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
