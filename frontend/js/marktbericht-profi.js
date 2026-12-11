/* ═══════════════════════════════════════════════════════════════════════
   marktbericht-profi.js · v3176 — der Marktbericht in der PROFI-FASSUNG
   Marcel 04.11.2026: „bau mal eine zusätzliche Fassung mit allem was wir
   können, professionell, und auch eine schöne Energieeffizienzskala so wie
   man die kennt, mit Logo und Anschrift und allem … und Bilder“ und
   „bitte nutze professionelle Schriften, nicht so ein Geschnörkel“.

   WAS ES IST
     Ein A4-Dokument aus HTML, kein jsPDF: Fotos, Lagekarte, Energieskala
     und Rechentabellen setzt der Browser sauber. Gedruckt wird es
       · in der App über das Druckfenster des Browsers (Vorschau + Knopf),
       · auf dem Server vom PDF-Dienst (Art `marktbericht_profi`), der
         `DpProfi.html()` in der App ruft und das Ergebnis mit Chrome druckt.
     Beide Wege bauen dasselbe HTML an EINER Stelle (hier).

   WOHER DIE ZAHLEN KOMMEN
     Nur aus dem gespeicherten Stufe-3-Bericht (cross_check, valuation,
     land_value, micro, makro_kennzahlen, zensus, sale, rent) und dem Objekt
     (Fotos, Effizienzklasse). Hier wird NICHTS gerechnet — jede Zeile ist
     eine Zeile des Kerns, mit seiner Fundstelle. Fehlt ein Verfahren, fehlt
     sein Abschnitt (Kein Verfahren rechnet halb).

   Schriften: Inter (Text), Space Grotesk (Überschriften), JetBrains Mono
   (Zahlen) — selbst gehostet unter /fonts/dp-fonts.css. Keine Serifen.
   Quellen: amtliche Stellen werden genannt; Angebotsdaten nur als
   „aktueller Marktdurchschnitt“ (keine Anbieter nach außen).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var VERSION = 'v7070';
  /* v6200 · Datenaufbereitung (js/marktbericht-profi-daten.js, vor dieser Datei geladen) */
  var PD = window.DpProfiDaten;

  /* ── kleine Helfer ─────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function istZahl(v) { return v !== null && v !== undefined && v !== '' && isFinite(Number(v)); }
  function eur(v) { return istZahl(v) ? Math.round(Number(v)).toLocaleString('de-DE') + ' €' : '–'; }
  function zahl(v, d) {
    if (!istZahl(v)) return '–';
    return Number(v).toLocaleString('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function jahr(v) { return istZahl(v) ? String(Math.round(Number(v))) : '–'; }   /* Baujahr nie durch Intl */
  function datum(s) { if (!s) return ''; try { var d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  function nz(v) { return v != null && v !== ''; }

  /* ── Energieeffizienzskala nach GEG (Anlage 10), kWh/(m²·a) ─────────── */
  var EFFIZIENZ = [
    { k: 'A+', von: 0,   bis: 30,  f: '#00843d' },
    { k: 'A',  von: 30,  bis: 50,  f: '#2ba13a' },
    { k: 'B',  von: 50,  bis: 75,  f: '#8cbf26' },
    { k: 'C',  von: 75,  bis: 100, f: '#cddc28' },
    { k: 'D',  von: 100, bis: 130, f: '#fde70a' },
    { k: 'E',  von: 130, bis: 160, f: '#fbb913' },
    { k: 'F',  von: 160, bis: 200, f: '#f18a1d' },
    { k: 'G',  von: 200, bis: 250, f: '#e5361d' },
    { k: 'H',  von: 250, bis: null, f: '#b3191e' }
  ];
  function klasseAusKwh(kwh) {
    if (!istZahl(kwh)) return null;
    for (var i = 0; i < EFFIZIENZ.length; i++) {
      var e = EFFIZIENZ[i];
      if (e.bis == null || Number(kwh) < e.bis) return e.k;
    }
    return 'H';
  }
  function energieSkala(klasse, kwh) {
    var k = klasse ? String(klasse).toUpperCase().replace(/\s/g, '') : klasseAusKwh(kwh);
    var seg = EFFIZIENZ.map(function (e) {
      var an = e.k === k;
      return '<div class="ek-seg' + (an ? ' an' : '') + '" style="background:' + e.f + '">'
        + '<span>' + e.k + '</span>' + (an ? '<i class="ek-pfeil"></i>' : '') + '</div>';
    }).join('');
    var skala = EFFIZIENZ.map(function (e) { return '<span>' + (e.bis == null ? '&gt; 250' : e.von) + '</span>'; }).join('');
    var txt = k
      ? 'Energieeffizienzklasse <b>' + esc(k) + '</b>' + (istZahl(kwh) ? ' · ' + zahl(kwh, 0) + ' kWh/(m²·a)' : '')
        + (istZahl(kwh) ? '' : ' · laut Angabe zum Objekt, Kennwert nicht erfasst')
      : 'Keine Angabe zur Energieeffizienz';
    return '<div class="ek"><div class="ek-band">' + seg + '</div><div class="ek-skala">' + skala + '</div>'
      + '<p class="ek-txt">' + txt + '</p></div>';
  }

  /* ── Rechentabelle aus einer Staffel des Kerns (Zeilen aus DpProfiDaten.staffelZeilen) ── */
  function staffelTabelle(staffel, fundstellen) {
    if (!Array.isArray(staffel) || !staffel.length) return '';
    var zeilen = PD.staffelZeilen(staffel, fundstellen).map(function (z) {
      return '<tr class="' + z.klasse + '"><td class="op">' + esc(z.op) + '</td>'
        + '<td>' + esc(z.text) + (z.detail ? '<div class="det">' + esc(z.detail) + '</div>' : '') + '</td>'
        + '<td class="r num">' + z.betrag + '</td>'
        + (fundstellen ? '<td class="q">' + esc(z.fundstelle) + '</td>' : '') + '</tr>';
    }).join('');
    return '<table class="rt"><thead><tr><th></th><th>Position</th><th class="r">Betrag</th>'
      + (fundstellen ? '<th>Fundstelle</th>' : '') + '</tr></thead><tbody>' + zeilen + '</tbody></table>';
  }

  /* ── welches Verfahren führt: v6200 in js/marktbericht-profi-daten.js (eine Stelle für PDF und Connector) ── */
  function verfahren(p) { return PD.verfahren(p); }

  /* ── Spanne der Verfahren als waagerechtes Band (SVG, maßstäblich) ── */
  function spanneSvg(liste, kp) {
    var werte = liste.map(function (x) { return Number(x.wert); }).concat(istZahl(kp) ? [Number(kp)] : []);
    if (werte.length < 2) return '';
    var min = Math.min.apply(null, werte), max = Math.max.apply(null, werte);
    var pad = (max - min) * 0.12 || max * 0.05; min -= pad; max += pad;
    var B = 640, x = function (v) { return 20 + (Number(v) - min) / (max - min) * (B - 40); };
    var s = '<svg viewBox="0 0 ' + B + ' ' + (60 + liste.length * 26) + '" class="spanne" role="img" aria-label="Werte der Verfahren im Vergleich">';
    s += '<line x1="20" y1="30" x2="' + (B - 20) + '" y2="30" stroke="#C9C6BC" stroke-width="2"/>';
    if (istZahl(kp)) s += '<line x1="' + x(kp) + '" y1="16" x2="' + x(kp) + '" y2="' + (44 + liste.length * 26) + '" stroke="#16161A" stroke-dasharray="3 3" stroke-width="1"/>'
      + '<text x="' + x(kp) + '" y="11" text-anchor="middle" font-size="10" fill="#16161A">Kaufpreis ' + eur(kp) + '</text>';
    liste.forEach(function (v, i) {
      var y = 52 + i * 26;
      s += '<circle cx="' + x(v.wert) + '" cy="30" r="' + (v.fuehrend ? 7 : 5) + '" class="' + (v.fuehrend ? 'pf' : 'pn') + '" stroke="#fff" stroke-width="2"/>';
      s += '<line x1="' + x(v.wert) + '" y1="36" x2="' + x(v.wert) + '" y2="' + (y - 9) + '" stroke="#E3E1DA" stroke-width="1"/>';
      var anker = x(v.wert) > B * 0.7 ? 'end' : x(v.wert) < B * 0.3 ? 'start' : 'middle';
      s += '<text x="' + x(v.wert) + '" y="' + y + '" text-anchor="' + anker + '" font-size="10.5" class="' + (v.fuehrend ? 'tf' : 'tn') + '">'
        + esc(v.name.replace(/ \(.*\)$/, '')) + ' · ' + eur(v.wert) + '</text>';
    });
    return s + '</svg>';
  }

  /* ── v6200 · Ab hier ZEICHNEN die Funktionen nur noch: die Zahlen und Texte kommen aus DpProfiDaten.bericht()
     (js/marktbericht-profi-daten.js), dieselbe Aufbereitung, die der Claude-Connector zeigt. Das HTML ist unverändert. ── */

  /* ── Markdown des KI-Textes: nur Abschnitt A, als Absätze ─────────── */
  function zusammenfassung(abs) {
    return abs.map(function (a) { return '<p>' + esc(a) + '</p>'; }).join('');
  }

  /* ── Lage: Teilnoten der Mikrolage ────────────────────────────────── */
  function mikrolage(z) {
    if (!z) return '';
    return '<table class="lt"><thead><tr><th>Bereich</th><th style="width:38%">Teilnote</th><th class="r">0–100</th><th>Nächster Ort</th></tr></thead><tbody>' + z.map(function (x) {
      return '<tr><td>' + esc(x.bereich) + '</td><td><div class="balken"><span style="width:' + x.breite + '%"></span></div></td>'
        + '<td class="r num">' + x.punkteText + '</td><td class="q">' + esc(x.naechst) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  /* ── v3177 · Was in der Nähe ist (wie der normale Bericht: je Bereich bis zu fünf Orte) ── */
  function umgebung(u) {
    var bloecke = u.map(function (b) {
      var it = b.orte.map(function (x) { return '<li><span>' + esc(x.name) + '</span><span class="num">' + x.entfernung + '</span></li>'; }).join('');
      return '<div class="umg"><b>' + esc(b.bereich) + (b.anzahl != null ? ' <span>· ' + b.anzahl + ' im Umkreis</span>' : '') + '</b><ul>' + it + '</ul></div>';
    }).join('');
    return bloecke ? '<h3>In der Nähe</h3><div class="umg-raster">' + bloecke + '</div>' : '';
  }

  /* ── v3177 · Vergleichsangebote (entdoppelt wie _mbCompsEindeutig im normalen Bericht) ── */
  function vergleichsangebote(va) {
    if (!va) return '';
    var z = va.zeilen.map(function (c) {
      return '<tr><td>' + esc(c[0]) + '</td><td>' + esc(c[1]) + '</td>'
        + '<td class="r num">' + c[2] + '</td><td class="r num">' + c[3] + '</td>'
        + '<td class="r num">' + c[4] + '</td><td class="r num">' + c[5] + '</td>'
        + '<td class="r num">' + c[6] + '</td></tr>';
    }).join('');
    return '<h3>Vergleichsangebote (' + va.gezeigt + (va.gesamt > va.gezeigt ? ' von ' + zahl(va.gesamt, 0) : '') + ')</h3>'
      + '<table><thead><tr><th>Art</th><th>Ort</th><th class="r">Fläche</th><th class="r">Baujahr</th><th class="r">Angebotspreis</th><th class="r">€/m²</th><th class="r">Entfernung</th></tr></thead><tbody>' + z + '</tbody></table>'
      + '<p class="det">Angebotspreise, keine Kaufpreise. ' + (va.gesamt > va.gezeigt ? 'Median und Quartile oben stammen aus allen ' + zahl(va.gesamt, 0) + ' Angeboten. ' : '')
      + (va.doppelt > 0 ? va.doppelt + ' doppelt eingestellte Angebote sind nur einmal gezählt.' : '') + '</p>';
  }

  /* ── v3178c · Ausfuehrlicher Text: KI-Abschnitte B-D (A steht schon als Einschaetzung) ── */
  function mdInline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function ausfuehrlich(bl) {
    if (!bl.length) return '';
    return bl.map(function (b) {
      var html = b.teile.map(function (t) {
        if (t.art === 'ul') return '<ul class="md">' + t.punkte.map(function (l) { return '<li>' + mdInline(l) + '</li>'; }).join('') + '</ul>';
        if (t.art === 'h4') return '<h4>' + mdInline(t.text) + '</h4>';
        return '<p>' + mdInline(t.text) + '</p>';
      }).join('');
      return '<div class="md-blk"><h3>' + esc(b.kopf) + '</h3>' + html + '</div>';
    }).join('');
  }
  /* Bewertung & Potenzial (assessment) wie im normalen Bericht */
  function bewertung(bw) {
    var z = bw.map(function (b) { return '<div><span>' + esc(b.name) + '</span><b>' + esc(b.wert) + '</b></div>'; }).join('');
    return z ? '<h3>Bewertung &amp; Potenzial</h3><div class="bew">' + z + '</div>' : '';
  }
  /* Marktentwicklung: Median je Jahr, Kaufpreis und Miete je m² (SVG, massstaeblich) */
  function verlauf(vl) {
    if (!vl) return '';
    var r = vl.punkte, titel = vl.titel, nk = vl.nk;
    var W = 300, H = 120, L = 34, R = 10, T = 14, B = 22;
    var min = Math.min.apply(null, r.map(function (x) { return x.median; })), max = Math.max.apply(null, r.map(function (x) { return x.median; }));
    var pad = (max - min) * 0.15 || max * 0.05; min = Math.max(0, min - pad); max += pad;
    var x0 = r[0].jahr, x1 = r[r.length - 1].jahr;
    var X = function (y) { return L + (y - x0) / Math.max(1, (x1 - x0)) * (W - L - R); };
    var Y = function (v) { return T + (1 - (v - min) / (max - min)) * (H - T - B); };
    var pfad = r.map(function (x, i) { return (i ? 'L' : 'M') + X(x.jahr).toFixed(1) + ' ' + Y(x.median).toFixed(1); }).join(' ');
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="vl" role="img" aria-label="' + esc(titel) + '">';
    [min, (min + max) / 2, max].forEach(function (v) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="g"/>'
        + '<text x="' + (L - 4) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="a">' + zahl(v, nk) + '</text>';
    });
    s += '<path d="' + pfad + '" class="l"/>';
    r.forEach(function (x, i) {
      s += '<circle cx="' + X(x.jahr).toFixed(1) + '" cy="' + Y(x.median).toFixed(1) + '" r="' + (i === r.length - 1 ? 3.2 : 2.2) + '" class="' + (i === r.length - 1 ? 'pe' : 'p') + '"/>'
        + '<text x="' + X(x.jahr).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="a">' + x.jahr + '</text>';
    });
    return '<div class="vl-box"><div class="vl-t">' + esc(titel) + ' <span class="num">' + vl.letzter + '</span>'
      + (vl.veraenderung != null ? ' <span class="det">' + vl.veraenderung + '</span>' : '') + '</div>' + s + '</svg></div>';
  }
  function marktentwicklung(vls) {
    var a = verlauf(vls.filter(function (x) { return x.nk === 0; })[0]), b = verlauf(vls.filter(function (x) { return x.nk === 2; })[0]);
    return (a || b) ? '<div class="block"><h3>Marktentwicklung</h3><div class="zwei">' + a + b + '</div></div>' : '';
  }
  /* Rendite-Kennzahlen (valuation.yield) */
  function kennzahlen(z) {
    return z.length ? '<div class="block"><h3>Kennzahlen</h3><div class="kv">' + z.map(function (k) { return '<div><span>' + esc(k[0]) + '</span><span class="num">' + k[1] + '</span></div>'; }).join('') + '</div></div>' : '';
  }
  /* Sachwertfaktor: wo der Wert zu bekommen ist (wenn er fehlt oder zur Quelle) */
  function swfWeg(w) {
    if (!w) return '';
    return '<div class="hinweis"><b>Sachwertfaktor, Quelle:</b> ' + esc(w.text) + (w.url ? ' <span class="det">' + esc(w.url) + '</span>' : '')
      + (w.hinweis ? '<br><span class="det">' + esc(w.hinweis) + '</span>' : '') + '</div>';
  }

  /* ── v3212 · Wertspanne als Band (Variante D): Marken je Verfahren, fuehrendes Gold, Kaufpreis schwarz;
     Beschriftung abwechselnd oben/unten, damit nahe Werte sich nicht ueberdecken. ── */
  function spanneBand(sp) {
    if (!sp) return '';
    var m = sp.marken, a = sp.a, z = sp.z;
    var pos = function (w) { return ((w - a) / (z - a) * 100).toFixed(2); };
    var vLo = sp.vLo, vHi = sp.vHi;
    var h = '<div class="sp"><div class="sb"></div>' + (sp.anzahl > 1 ? '<div class="sband" style="left:' + pos(vLo) + '%;width:' + (pos(vHi) - pos(vLo)).toFixed(2) + '%"></div>' : '');
    /* v5400d1c · Beschriftung in Bahnen: abwechselnd oben/unten wie bisher, aber liegt die letzte Beschriftung
       derselben Bahn naeher als MIN_ABST Prozent, weicht sie auf die andere Seite bzw. eine zweite Zeile aus
       (Habighorst Bericht 630: Vergleichswert 424 T€ und Sachwert 439 T€ standen uebereinander). */
    var MIN_ABST = 13, BAHN = ['', ' u', ' o2', ' u2'], letzte = [null, null, null, null], zweite = false, teile = '';
    m.slice().sort(function (x, y) { return x.w - y.w; }).forEach(function (x, i) {
      var farbe = x.k ? '#050505' : x.f ? 'var(--gold)' : '#8a8478';
      var p = Number(pos(x.w)), folge = (i % 2) ? [1, 0, 3, 2] : [0, 1, 2, 3], bahn = -1;
      for (var j = 0; j < folge.length; j++) { var b = folge[j]; if (letzte[b] == null || p - letzte[b] >= MIN_ABST) { bahn = b; break; } }
      if (bahn < 0) bahn = folge.slice().sort(function (u, v) { return (letzte[u] || 0) - (letzte[v] || 0); })[0];
      letzte[bahn] = p; if (bahn > 1) zweite = true;
      teile += '<div class="sm" style="left:' + pos(x.w) + '%;background:' + farbe + '"></div><div class="st' + BAHN[bahn] + '" style="left:' + pos(x.w) + '%">' + esc(x.t) + '<br><b>' + zahl(Math.round(x.w / 1000), 0) + ' T€</b></div>';
    });
    if (zweite) h = h.replace('<div class="sp">', '<div class="sp sp2">');
    h += teile;
    return h + '</div><div class="spl"><span>' + sp.links + '</span><span>' + sp.text + '</span><span>' + sp.rechts + '</span></div>';
  }
  /* v3212 · die Verfahren als Balken, senkrechter Strich = Marktwert-Indikation (fuehrendes Verfahren) */
  function verfahrenBalken(bk) {
    if (!bk) return '';
    var h = bk.zeilen.map(function (x) {
      return '<div class="vb"><div class="vn">' + esc(x.name) + '<i>' + esc(x.zeile) + '</i></div>'
        + '<div class="vt"><div class="vf' + (x.fuehrend ? ' g' : '') + '" style="width:' + x.breite + '%"></div>'
        + (bk.strich ? '<div class="vm" style="left:' + bk.strich + '%"></div>' : '') + '</div>'
        + '<div class="vw">' + x.betrag + (x.qm ? '<small>' + x.qm + '</small>' : '') + '</div></div>'
        + (x.zus ? '<p class="det" style="margin:-1mm 0 2mm 49mm">' + esc(x.zus) + '</p>' : '');
    }).join('');
    return h + (bk.strichText ? '<p class="det">' + esc(bk.strichText) + '</p>' : '');
  }
  function fuehrendBox(fk) {
    if (!fk) return '';
    return '<div class="fuehrt"><div class="fuehrt-k">Führendes Verfahren</div><div class="fuehrt-n">' + esc(fk.titel) + '</div>'
      + '<p>' + esc(fk.grund) + (fk.quelle ? ' <span class="det">(' + esc(fk.quelle) + ')</span>' : '') + '</p>'
      + (fk.stuetzend ? '<p class="det">' + esc(fk.stuetzend) + '</p>' : '') + '</div>';
  }

  /* ── Daten sammeln ────────────────────────────────────────────────── */
  function api(pfad, opt) { return window.Auth.apiCall(pfad, opt); }
  function alsDataUrl(blob) {
    return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { ok(null); }; r.readAsDataURL(blob); });
  }
  function karte(lat, lon, zoom, w, h) {
    if (!istZahl(lat) || !istZahl(lon)) return Promise.resolve(null);
    var t = ''; try { t = localStorage.getItem('ji_token') || ''; } catch (e) {}
    var url = '/api/v1/marktbericht/static-map?lat=' + lat + '&lon=' + lon + '&zoom=' + zoom + '&width=' + w + '&height=' + h;
    return fetch(url, { headers: t ? { Authorization: 'Bearer ' + t } : {} })
      .then(function (r) { return r.ok && /image/.test(r.headers.get('content-type') || '') ? r.blob() : null; })
      .then(function (b) { return b ? alsDataUrl(b) : null; }).catch(function () { return null; });
  }
  /* v3210 · Bodenrichtwertzonen ueber die Nahkarte (bundesweiter BORIS-D-WMS, derselbe wie in der
     Web-Ansicht v3209). Der Dienst antwortet mit CORS, also holt der Browser das Bild selbst und
     malt es auf die Geoapify-Karte. ZONEN_KACHEL ist die Kachelgroesse, in der Geoapify den Zoom
     rechnet: 512 (gemessen 07.11. an Minden, 256 traf die Strassen nicht). Faellt der Dienst aus, bleibt die Karte ohne Zonen -
     nie ohne Karte. In BY und SH liefert der Dienst nichts, dann bleibt das Bild ohne Flaechen. */
  var BRW_WMS = 'https://www.wms.nrw.de/boris/wms_de_bodenrichtwerte';
  var BRW_LAYER = 'brw_wohnbauflaeche,brw_gemischte_bauweise,brw_gewerbliche_bauweise,brw_sonderbauflaeche';
  var BRW_VERMERK = 'Bodenrichtwertzonen \u00a9 Gutachteraussch\u00fcsse f\u00fcr Grundst\u00fcckswerte, dl-de/by-2-0 (bodenrichtwerte-boris.de)';
  var ZONEN_KACHEL = 512;
  /* v3338 · Namensnennung der Kartengrundlage (ODbL, Pflicht). Die Kacheln von /marktbericht/static-map
     beruhen auf OpenStreetMap-Daten; der Vermerk wird unten rechts ins Bild gemalt, damit er an jeder
     Stelle mitreist, an der die Karte steht. Den Kartendienst selbst nennen wir nicht (Anbieter-Neutralitaet). */
  var OSM_VERMERK = '© OpenStreetMap-Mitwirkende';
  function mitOsmVermerk(basis, w, h) {
    if (!basis) return Promise.resolve(basis);
    return bildLaden(basis).then(function (im) {
      if (!im) return basis;
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d');
        g.drawImage(im, 0, 0, w, h);
        g.font = '15px Inter, Arial, sans-serif';
        var tw = g.measureText(OSM_VERMERK).width;
        /* ueber dem Zuschreibungsstreifen, den der Kartendienst selbst unten rechts ins Bild setzt
           (gemessen 12.11.: rund 20 px hoch) - der bleibt unverdeckt */
        var y0 = h - 24 - 22;
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(w - tw - 16, y0, tw + 16, 24);
        g.fillStyle = '#333'; g.fillText(OSM_VERMERK, w - tw - 8, y0 + 17);
        return c.toDataURL('image/jpeg', 0.9);
      } catch (e) { return basis; }
    });
  }
  function zonenBbox(lat, lon, zoom, w, h) {
    var R = 6378137, x = R * lon * Math.PI / 180, y = R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    var res = 2 * Math.PI * R / (ZONEN_KACHEL * Math.pow(2, zoom));
    return [x - w / 2 * res, y - h / 2 * res, x + w / 2 * res, y + h / 2 * res];
  }
  function bildLaden(src) {
    return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; });
  }
  function mitZonen(basis, lat, lon, zoom, w, h) {
    if (!basis || !istZahl(lat) || !istZahl(lon)) return Promise.resolve(basis);
    var b = zonenBbox(Number(lat), Number(lon), zoom, w, h);
    var url = BRW_WMS + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:3857&FORMAT=image/png&TRANSPARENT=true'
      + '&LAYERS=' + BRW_LAYER + '&WIDTH=' + w + '&HEIGHT=' + h + '&BBOX=' + b.map(function (v) { return v.toFixed(2); }).join(',');
    var zeit = new Promise(function (ok) { setTimeout(function () { ok(null); }, 15000); });
    var holen = fetch(url).then(function (r) { return r.ok && /image\/png/.test(r.headers.get('content-type') || '') ? r.blob() : null; })
      .then(function (bl) { return bl ? alsDataUrl(bl) : null; }).catch(function () { return null; });
    return Promise.race([holen, zeit]).then(function (zonen) {
      if (!zonen) return basis;
      return Promise.all([bildLaden(basis), bildLaden(zonen)]).then(function (im) {
        if (!im[0] || !im[1]) return basis;
        try {
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var g = c.getContext('2d');
          g.drawImage(im[0], 0, 0, w, h);
          g.globalAlpha = 0.85; g.drawImage(im[1], 0, 0, w, h); g.globalAlpha = 1;
          g.font = '15px Inter, Arial, sans-serif';
          var tw = g.measureText(BRW_VERMERK).width;
          g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, h - 24, tw + 16, 24);
          g.fillStyle = '#333'; g.fillText(BRW_VERMERK, 8, h - 7);
          return c.toDataURL('image/jpeg', 0.9);
        } catch (e) { return basis; }
      });
    });
  }
  /* v3212 · Bodenrichtwerte im Kartenausschnitt (Marcel 08.11.2026: "die Bodenrichtwert-Bereiche
     auch angeben"). GetFeatureInfo desselben WMS an 15 Punkten (5 x 3) der Nahkarte, die Mitte ist das
     Objekt. Je Zone der juengste Stichtag. Eine Stichprobe: sehr kleine Zonen zwischen den Punkten
     koennen fehlen - der Bericht sagt das. */
  var BRW_NUTZUNG = { brw_wohnbauflaeche: 'Wohnbaufläche', brw_gemischte_bauweise: 'gemischte Baufläche',
    brw_gewerbliche_bauweise: 'gewerbliche Baufläche', brw_sonderbauflaeche: 'Sonderbaufläche' };
  function zonenListe(lat, lon, zoom, w, h) {
    if (!istZahl(lat) || !istZahl(lon)) return Promise.resolve(null);
    var b = zonenBbox(Number(lat), Number(lon), zoom, w, h);
    var res = (b[2] - b[0]) / w * Math.cos(Number(lat) * Math.PI / 180);   /* Meter je Pixel am Boden */
    var punkte = [];
    [0.17, 0.5, 0.83].forEach(function (fy) { [0.1, 0.3, 0.5, 0.7, 0.9].forEach(function (fx) { punkte.push([Math.round(w * fx), Math.round(h * fy)]); }); });
    var basis = BRW_WMS + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&STYLES=&CRS=EPSG:3857&INFO_FORMAT=application/geo%2Bjson&FEATURE_COUNT=10'
      + '&LAYERS=' + BRW_LAYER + '&QUERY_LAYERS=' + BRW_LAYER + '&WIDTH=' + w + '&HEIGHT=' + h + '&BBOX=' + b.map(function (v) { return v.toFixed(2); }).join(',');
    var zonen = {};
    var abfragen = punkte.map(function (pt) {
      return fetch(basis + '&I=' + pt[0] + '&J=' + pt[1]).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var dist = Math.round(Math.sqrt(Math.pow(pt[0] - w / 2, 2) + Math.pow(pt[1] - h / 2, 2)) * res);
        ((j && j.features) || []).forEach(function (f) {
          var q = f.properties || {}, wert = parseFloat(String(q.Bodenrichtwert || '').replace(',', '.'));
          if (!isFinite(wert)) return;
          var key = (q.Gutachterausschussnummer || '') + '|' + (q.BodenrichtwertNummer || '') + '|' + (f.layerName || '');
          var alt = zonen[key];
          var neu = { wert: wert, stichtag: q.Stichtag || '', nr: q.BodenrichtwertNummer || '', ort: q.ortsteilName || q.Gemeindename || '',
            nutzung: BRW_NUTZUNG[f.layerName] || 'Bodenrichtwertzone', gfz: q.Geschossflaechenzahl || q['wertrelevante Geschossflaechenzahl'] || '',
            ausschuss: q.Gutachterausschussname || '', dist: dist, objekt: dist === 0 };
          if (!alt) { zonen[key] = neu; return; }
          if (neu.stichtag > alt.stichtag) { neu.dist = Math.min(neu.dist, alt.dist); neu.objekt = neu.objekt || alt.objekt; zonen[key] = neu; }
          else { alt.dist = Math.min(alt.dist, dist); alt.objekt = alt.objekt || dist === 0; }
        });
      }).catch(function () {});
    });
    var zeit = new Promise(function (ok) { setTimeout(ok, 15000); });
    return Promise.race([Promise.all(abfragen), zeit]).then(function () {
      var l = Object.keys(zonen).map(function (k) { return zonen[k]; });
      l.sort(function (x, y) { return (y.objekt - x.objekt) || (x.dist - y.dist); });
      return l.length ? { liste: l, punkte: punkte.length } : null;
    });
  }
  function zonenTabelle(z) {
    if (!z || !z.liste || !z.liste.length) return '';
    var l = z.liste.slice(0, 10), werte = z.liste.map(function (x) { return x.wert; });
    var lo = Math.min.apply(null, werte), hi = Math.max.apply(null, werte);
    var obj = z.liste.filter(function (x) { return x.objekt; })[0];
    var st = z.liste.map(function (x) { return x.stichtag; }).sort().pop();
    return '<div class="block"><h3>Bodenrichtwerte im Kartenausschnitt</h3><p class="det" style="margin:0 0 2mm">'
      + (obj ? 'Das Objekt liegt in einer Zone mit ' + zahl(obj.wert, 0) + ' €/m² (' + esc(obj.nutzung) + '). ' : '')
      + 'Im Ausschnitt der Nahkarte ' + (lo === hi ? zahl(lo, 0) + ' €/m²' : zahl(lo, 0) + ' bis ' + zahl(hi, 0) + ' €/m²') + ' in ' + z.liste.length + ' Zone' + (z.liste.length === 1 ? '' : 'n')
      + (st ? ', Stichtag ' + esc(datum(st)) : '') + '.</p>'
      + '<table class="lt"><thead><tr><th>Zone</th><th>Nutzung</th><th class="r">€/m²</th><th class="r">Stichtag</th><th class="r">Entfernung</th></tr></thead><tbody>'
      + l.map(function (x) {
        return '<tr' + (x.objekt ? ' class="ende"' : '') + '><td>' + (x.objekt ? 'Lage des Objekts' : 'Zone ' + esc(x.nr)) + (x.ort && !x.objekt ? ' · ' + esc(x.ort) : '') + '</td><td>' + esc(x.nutzung) + (x.gfz ? ', GFZ ' + esc(x.gfz) : '') + '</td>'
          + '<td class="r num">' + zahl(x.wert, 0) + '</td><td class="r num">' + esc(datum(x.stichtag)) + '</td><td class="r num">' + (x.objekt ? '–' : 'ca. ' + zahl(Math.round(x.dist / 10) * 10, 0) + ' m') + '</td></tr>';
      }).join('') + '</tbody></table>'
      + '<p class="det">Abgefragt an ' + z.punkte + ' Punkten der Nahkarte, sehr kleine Zonen dazwischen können fehlen. Entfernung bis zum nächsten abgefragten Punkt der Zone. '
      + (z.liste.length > l.length ? 'Gezeigt die ' + l.length + ' nächsten von ' + z.liste.length + ' Zonen. ' : '') + esc(BRW_VERMERK.replace(/^Bodenrichtwertzonen /, 'Quelle: ')) + '.</p></div>';
  }
  /* v3219 · Seiten einpassen (Marcel 08.11.2026: "zwei oder drei Zeilen auf ein neues Blatt und der Rest ist
     leer"; "die ausfuehrliche Einschaetzung maximal eine Seite"). Gemessen wird jeder Abschnitt in mm gegen die
     Druckhoehe einer Seite (297 - 13 - 17 mm Rand). Laeuft ein Abschnitt nur um ein kurzes Stueck auf eine neue
     Seite, wird er bis 88 % verkleinert (zoom). Die ausfuehrliche Einschaetzung wird auf eine Seite gebracht:
     erst kleiner, dann von hinten gekuerzt, mit Hinweis. window.__dpFertig sagt dem PDF-Dienst, wann es fertig ist. */
  var EINPASSEN = '(' + function () {
    var MM = 96 / 25.4, SEITE = 262;
    function hoehe(s) { var f = s.querySelector('.fuss'), h = s.getBoundingClientRect().height; if (f) h -= f.getBoundingClientRect().height + 8 * MM; return h / MM; }
    function pass(s, ziel) { return hoehe(s) <= ziel * SEITE; }
    function lauf() {
      [].forEach.call(document.querySelectorAll('section.seite'), function (s) {
        if (s.classList.contains('deck')) return;
        var ausf = !!s.querySelector('.dp-ausf-marke');
        var n = hoehe(s) / SEITE, voll = Math.floor(n), rest = n - voll;
        if (ausf) {
          var z = 1;
          while (!pass(s, 1) && z > 0.86) { z -= 0.02; s.style.zoom = z; s.style.width = 'calc(210mm / ' + z + ')'; }
          if (!pass(s, 1)) {
            var gekuerzt = false, sicher = 400;
            while (!pass(s, 1) && sicher-- > 0) {
              var bl = [].slice.call(s.querySelectorAll('.md-blk'));
              var langer = bl.filter(function (b) { return b.querySelectorAll('p,li').length > 1; }).pop();
              if (!langer) break;
              var el = [].slice.call(langer.querySelectorAll('p,li')).pop();
              (el.parentNode.tagName === 'UL' && el.parentNode.children.length === 1 ? el.parentNode : el).remove();
              gekuerzt = true;
            }
            if (gekuerzt) { var h = document.createElement('p'); h.className = 'det'; h.textContent = 'Auf eine Seite gekürzt. Den vollständigen Text enthält der Marktbericht in der App.'; var l = s.querySelectorAll('.md-blk'); l[l.length - 1].appendChild(h); }
          }
          return;
        }
        if (voll >= 1 && rest > 0 && rest < 0.22) {
          var z2 = 1;
          while (z2 > 0.88 && hoehe(s) / SEITE > voll) { z2 -= 0.02; s.style.zoom = z2; s.style.width = 'calc(210mm / ' + z2 + ')'; }
          if (hoehe(s) / SEITE > voll) { s.style.zoom = ''; s.style.width = ''; }
        }
      });
    }
    var bilder = [].slice.call(document.images).map(function (i) { return i.complete ? null : new Promise(function (ok) { i.onload = i.onerror = ok; }); });
    window.__dpFertig = Promise.all(bilder).then(function () { return document.fonts && document.fonts.ready; }).then(function () { try { lauf(); } catch (e) {} return true; });
  } + ')();';
  function marke() {
    try {
      var b = window.DealPilotConfig && DealPilotConfig.branding;
      if (b) return (b.fuerPdf ? b.fuerPdf() : b.get()) || {};
    } catch (e) {}
    return {};
  }
  /** Neuester Stufe-3-Bericht zu einem Objekt, oder null. */
  function berichtFuer(objKey) {
    return api('/marktbericht/objects/history?ref=' + encodeURIComponent(objKey)).then(function (h) {
      /* v5840 · Testreihe B in der App 03.12.2026: /objects/history liefert ÄLTESTE zuerst (api.js ORDER BY created_at ASC).
         Ohne Sortierung nahm [0] den ältesten Stufe-3-Bericht. Ein neu gerechneter Bericht (eigener Zins) kam so nie ins
         PDF der PDF-Wahl. Gemessen an 2026-1292: Berichte 679 (Register) und 680 (eigener Zins), das PDF zeigte 679.
         Gleiche Sortierung wie mb-abgleich.js und dp-dokumente.js. */
      var l = ((h && h.history) || []).slice().sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      var drei = l.filter(function (x) { return String(x.wert_stufe || '') === '3'; });
      /* v5400d1 · Marcel 30.11.2026: es gibt nur noch dieses Design. Ohne Stufe 3 der neueste Bericht ab Stufe 2 */
      var zwei = l.filter(function (x) { return Number(x.wert_stufe || 0) >= 2; });
      var x = drei[0] || zwei[0] || null;
      return x ? x.report_id : null;
    }).catch(function () { return null; });
  }
  /* v6850 · Marcel 08.12.2026: „Geben wir den BelWertV jetzt auch an … Sicherheitsabschlag … Kapitalisierungszins?
     Also wie es richtig gerechnet wird?“ Gerechnet wird im Marktbericht-Dienst (lib/beleihungswert.js, EINE Stelle)
     aus dem gespeicherten Bericht. Die Marktparameter (Mindestzins der BaFin) stehen in config.js und gehen mit,
     der Kern liest keine Einstellungen. Hier wird nur dargestellt. Fehler = kein Abschnitt. */
  /* v7100 · ezb: bleibt der Erbbauzins nach einer Versteigerung bestehen (Feld am Objekt, geht vor dem Stand des Berichts) */
  function beleihungLaden(id, ezb) {
    var cfg = (window.DealPilotConfig && DealPilotConfig.beleihungswert) || {};
    return api('/marktbericht/beleihungswert', { method: 'POST', body: { report_id: id, erbbauzins_bestehen_bleibt: ezb || null, parameter: { mindestzins: cfg.mindestzins || null, rendite_30j: cfg.rendite_30j || null } } })
      .then(function (j) { return (j && j.bericht && j.bericht.verfuegbar) ? j.bericht : null; })
      .catch(function () { return null; });
  }
  function sammeln(objKey, reportId) {
    var rid = reportId ? Promise.resolve(reportId) : berichtFuer(objKey);
    return rid.then(function (id) {
      if (!id) throw new Error('Für dieses Objekt liegt noch kein Marktbericht vor. Bitte zuerst einen Marktbericht erstellen.');
      return Promise.all([
        api('/marktbericht/reports/one?id=' + encodeURIComponent(id)),
        objKey ? api('/objects/' + encodeURIComponent(objKey)).catch(function () { return null; }) : Promise.resolve(null)
      ]).then(function (r) {
        var rep = r[0] || {}, obj = r[1] || {};
        var p = rep.payload || rep.data || rep;
        /* v5400d1 · auch Stufe 2 (Marktpreisindikation, Lage, Markt, Text) im selben Design; Stufe 3 bringt die Rechenwege dazu */
        var _mvS = p && p.valuation && p.valuation.market_value;
        var _wer = p && p.cross_check && p.cross_check.available && !p.cross_check.nicht_im_umfang;
        if (!p || (!_wer && !(_mvS && istZahl(_mvS.estimated)))) {
          throw new Error('Dieser Bericht enthält weder eine Wertermittlung noch eine Marktpreisindikation.');
        }
        var lat = p.ref && p.ref.lat, lon = p.ref && p.ref.lon;
        var b = marke();
        return Promise.all([
          karte(lat, lon, 16, 1200, 620).then(function (k) { return mitZonen(k, lat, lon, 16, 1200, 620); }).then(function (k) { return mitOsmVermerk(k, 1200, 620); }),
          karte(lat, lon, 12, 1200, 620).then(function (k) { return mitOsmVermerk(k, 1200, 620); }),
          ((obj && obj.photos) || []).length ? Promise.resolve(null) : karte(lat, lon, 15, 1000, 800),
          zonenListe(lat, lon, 16, 1200, 620).catch(function () { return null; }),
          window.DealPilotPdfLogo ? DealPilotPdfLogo.fuerMarke(b).catch(function () { return null; }) : Promise.resolve(null),
          (_wer && ((window.DealPilotConfig && DealPilotConfig.beleihungswert) || {}).imPdf !== false) ? beleihungLaden(id, (obj && obj.data && obj.data.erbbauzins_bestehen_bleibt) || null) : Promise.resolve(null)   /* v6850 · Beleihungswert nach BelWertV zu genau diesem Bericht */
        ]).then(function (z) {
          return { id: id, p: p, md: rep.report_md || p.report_md || '', erstellt: rep.created_at || null,
            obj: obj, fotos: (obj && obj.photos) || [], karteNah: z[0], karteFern: z[1], karteTitel: z[2], brwZonen: z[3], logo: z[4], marke: b, belw: z[5] };
        });
      });
    });
  }

  /* ── das Dokument ─────────────────────────────────────────────────── */
  var CSS = [
    '@page{size:A4;margin:13mm 0 17mm}@page:first{margin:0}',
    ':root{--ink:#16161A;--muted:#5F5E66;--line:#E3E1DA;--soft:#F5F3EE;--gold:var(--wl-b8932f, #b8932f);--gold-l:color-mix(in srgb,var(--gold) 14%,#fff);--obs:#0B0B0D}',
    '.spanne .pf{fill:var(--gold)}.spanne .pn{fill:#5F5E66}.spanne .tf{fill:color-mix(in srgb,var(--gold) 70%,#000)}.spanne .tn{fill:#5F5E66}',
    '*{box-sizing:border-box}html,body{margin:0;background:#fff;color:var(--ink)}',
    'body{font:9.6pt/1.5 Inter,system-ui,"Segoe UI",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.seite{width:210mm;padding:3mm 17mm 0;page-break-before:always;break-before:page}',
    '.seite.deck{page-break-before:auto;break-before:auto}',
    '.num{font-family:"JetBrains Mono",ui-monospace,Consolas,monospace;font-variant-numeric:tabular-nums}',
    'h1,h2,h3{font-family:"Space Grotesk",Inter,sans-serif;font-weight:600;margin:0;letter-spacing:-.01em}',
    'h2{font-size:17pt;margin-bottom:2mm}h3{font-size:11pt;margin:6mm 0 2.5mm}',
    '.kopf{display:flex;justify-content:space-between;align-items:center;border-bottom:.3mm solid var(--ink);padding-bottom:3mm;margin-bottom:8mm}',
    '.kopf img{height:9mm;width:auto}.kopf .r{font:7.5pt/1.3 "JetBrains Mono",monospace;color:var(--muted);text-align:right;letter-spacing:.04em;text-transform:uppercase}',
    '.eyebrow{font:7.5pt/1 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin-bottom:2mm}',
    '.sub{color:var(--muted);margin:0 0 5mm}',
    'p{margin:0 0 2.5mm}',
    '.fuss{margin-top:8mm;display:flex;justify-content:space-between;gap:6mm;font:7pt/1.3 Inter,sans-serif;color:var(--muted);border-top:.2mm solid var(--line);padding-top:2mm;break-inside:avoid}',
    'td.num,.r.num{white-space:nowrap}',
    /* Deckblatt */
    '.deck{padding:0;display:flex;flex-direction:column;height:297mm;overflow:hidden}',
    /* v3212 · Variante D: Bild ganz zeigen (contain) ueber einer unscharfen Kopie, Karte fuellt */
    /* v3219 · Marcel 08.11.: Kopf links/rechts sauberer - links Obsidian mit Logo, rechts Foto (kaum angeschnitten) */
    '.deck .bild{height:100mm;display:grid;grid-template-columns:76mm 1fr;background:#050505}',
    '.deck .bild .links{position:relative;background:#050505 radial-gradient(ellipse at 20% 0%,color-mix(in srgb,var(--gold) 28%,transparent),transparent 62%);color:#fff;padding:14mm 9mm 10mm 17mm;display:flex;flex-direction:column;justify-content:space-between}',
    '.deck .bild .rechts{position:relative;overflow:hidden;background:#1b1b1d}.deck .bild .rechts img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}',
    '.deck .bild .rechts .osm{position:absolute;right:0;bottom:0;background:rgba(255,255,255,.85);color:#333;font:5.6pt/1 Inter,Arial,sans-serif;padding:.9mm 1.6mm}',
    '.deck .bild .logo{position:static;align-self:flex-start;background:#fff;border-radius:1.6mm;padding:3mm 4mm;display:inline-flex;align-items:center;justify-content:center;max-width:52mm}',
    '.deck .bild .logo img{display:block;max-height:14mm;max-width:44mm;width:auto;height:auto;object-fit:contain}',
    '.deck .bild .lk{font:6.8pt/1.5 "JetBrains Mono",monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--wl-e8cc7a, #E8CC7A)}.deck .bild .lk b{display:block;font:600 11pt/1.3 "Space Grotesk",Inter,sans-serif;letter-spacing:0;text-transform:none;color:#fff;margin-top:1.5mm}',
    '.kpis{display:grid;gap:3mm;margin:2mm 0 0}.kpi{border:.3mm solid var(--line);border-top:.9mm solid var(--gold);border-radius:1.2mm;padding:2.6mm 3.2mm}.kpi.hl{background:var(--gold-l)}',
    '.kpi .kl{font:6.3pt/1.3 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}.kpi .kw{font:600 13pt/1.2 "JetBrains Mono",monospace;margin-top:1mm;white-space:nowrap}.kpi .ks{font-size:7.2pt;color:var(--muted);margin-top:.4mm}',
    '.umf{background:var(--gold-l);border-radius:1.4mm;padding:3mm 4mm;margin-top:6mm}.umk{display:flex;justify-content:space-between;align-items:center;margin-bottom:1.5mm;font:600 8pt "Space Grotesk",Inter,sans-serif}.umk .eyebrow{margin:0}',
    '.toc2{display:grid;grid-template-columns:1fr 1fr;column-gap:8mm}.tz{display:flex;gap:2.4mm;padding:1.3mm 0;border-bottom:.25mm dotted color-mix(in srgb,var(--gold) 45%,#fff);font-size:8.4pt}.tz .tn{font:600 7pt/1.6 "JetBrains Mono",monospace;color:var(--gold);width:5mm}',
    '.sp{position:relative;height:17mm;margin:10mm 2mm 0}.sp .sb{position:absolute;left:0;right:0;top:6mm;height:2.4mm;border-radius:2mm;background:#efece4}',
    '.sp .sband{position:absolute;top:5.2mm;height:4mm;border-radius:2mm;background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--gold) 55%,var(--wl-b8932f, #b8932f));opacity:.5}',
    '.sp .sm{position:absolute;top:4.2mm;width:1mm;height:6mm;margin-left:-.5mm;border-radius:.5mm}.sp .st{position:absolute;top:-7.4mm;transform:translateX(-50%);font-size:6.6pt;color:var(--muted);text-align:center;line-height:1.2;white-space:nowrap}',
    '.sp .st b{font:600 7.2pt "JetBrains Mono",monospace;color:var(--ink)}.sp .st.u{top:11.4mm}.sp .st.o2{top:-14.6mm}.sp .st.u2{top:18.6mm}.sp.sp2{margin-top:17mm;height:24mm}.spl{display:flex;justify-content:space-between;font:6.2pt "JetBrains Mono",monospace;color:#888;margin:3mm 2mm 0}',
    '.vb{display:grid;grid-template-columns:46mm 1fr 30mm;align-items:center;gap:3mm;margin-bottom:2.2mm;break-inside:avoid}.vb .vn{font-size:8.2pt;line-height:1.3}.vb .vn i{font-style:normal;color:color-mix(in srgb,var(--gold) 70%,#000);font-size:6.8pt;display:block}',
    '.vb .vt{position:relative;height:3mm;background:#efece4;border-radius:2mm}.vb .vf{height:100%;border-radius:2mm;background:#d9cfb3}.vb .vf.g{background:linear-gradient(110deg,var(--wl-e8cc7a, #E8CC7A),var(--gold) 55%,var(--wl-b8932f, #b8932f))}.vb .vm{position:absolute;top:-1mm;width:.6mm;height:5mm;background:var(--ink)}',
    '.vb .vw{font:600 8.4pt/1.3 "JetBrains Mono",monospace;text-align:right}.vb .vw small{display:block;font-weight:400;font-size:7pt;color:var(--muted)}',
    /* v3219 · Blocksatz, keine Schusterjungen/Hurenkinder, Rechenwege nicht zerreissen */
    'p,.md-blk li,.hinweis,.fuehrt p,.det{text-align:justify;hyphens:auto;-webkit-hyphens:auto;orphans:3;widows:3}',
    '.karte.gross{width:100%;margin:0 0 4mm;break-inside:avoid}',
    'table{break-inside:auto}h2,h3,h4{break-after:avoid}.rw-blk table{break-before:avoid}',
    '.ausf .md-blk p,.ausf ul.md{font-size:8.6pt;line-height:1.45}.ausf h3{font-size:10pt;margin:3.5mm 0 1.5mm}',
    '.rw-h{font-size:13pt;margin:8mm 0 1mm;padding-top:3mm;border-top:.3mm solid var(--ink)}.rw-h:first-of-type{margin-top:2mm;border-top:0;padding-top:0}',
    '.fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin:2mm 0}.fotos img{width:100%;height:40mm;object-fit:cover;border-radius:1.2mm;display:block}',
    '.deck .inhalt{padding:9mm 17mm 0;flex:1}',
    '.deck h1{font-size:25pt;line-height:1.12;margin:2mm 0 2mm}',
    '.deck .adr{font-size:11pt;color:var(--muted);margin-bottom:5mm}',
    '.deck .wertbox{display:grid;grid-template-columns:1.1fr 1fr;gap:8mm;align-items:end;border-top:.3mm solid var(--ink);border-bottom:.2mm solid var(--line);padding:6mm 0}',
    '.deck .wert{font:500 30pt/1 "JetBrains Mono",monospace;letter-spacing:-.02em}',
    '.deck .lbl{font:7.5pt/1.3 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:2.5mm}',
    '.deck .meta{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:5mm;font-size:8.6pt}',
    '.deck .meta b{display:block;font:7pt/1.3 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:400;margin-bottom:1mm}',
    '.deck .abs{padding:0 17mm 14mm;display:flex;justify-content:space-between;align-items:flex-end;gap:8mm;font-size:8.4pt;color:var(--muted)}',
    '.deck .abs strong{color:var(--ink);font-weight:600}',
    /* Kacheln der Verfahren */
    '.verf{display:grid;grid-template-columns:repeat(2,1fr);gap:0;border:.2mm solid var(--line);margin:4mm 0}',
    '.verf>div{padding:3.5mm 4mm;border-bottom:.2mm solid var(--line)}.verf>div:nth-child(odd){border-right:.2mm solid var(--line)}',
    '.verf .t{font-size:8pt;color:var(--muted)}.verf .v{font:500 14pt/1.3 "JetBrains Mono",monospace;margin:.5mm 0 1mm}',
    '.verf .f{background:var(--gold-l)}',
    '.block{break-inside:avoid}h3{break-after:avoid}',
    '.bew{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2mm}.bew div{border:.2mm solid var(--line);border-radius:1mm;padding:2mm 2.5mm}.bew span{display:block;font-size:7pt;color:var(--muted)}.bew b{font:600 9.5pt/1.3 "Space Grotesk",Inter,sans-serif}',
    '.vl-box{break-inside:avoid}.vl-t{font-size:8.4pt;margin-bottom:1mm}.vl{width:100%;height:auto;font-family:"JetBrains Mono",monospace}.vl .g{stroke:var(--line);stroke-width:.6}.vl .a{font-size:7px;fill:#5F5E66}.vl .l{fill:none;stroke:var(--gold);stroke-width:1.6}.vl .p{fill:#fff;stroke:var(--gold);stroke-width:1.2}.vl .pe{fill:var(--gold)}',
    '.md-blk{break-inside:auto}.md-blk p{font-size:9pt;margin:0 0 2mm}.md-blk h4{font:600 9.2pt/1.3 Inter,sans-serif;margin:3mm 0 1mm}ul.md{margin:0 0 2mm;padding-left:5mm;font-size:9pt}ul.md li{margin-bottom:.8mm}',
    '.verf .qm{font:500 9pt/1.3 "JetBrains Mono",monospace;color:var(--muted);margin:-.5mm 0 1mm}.verf .zus{font-size:7.6pt;color:var(--muted);margin-bottom:1mm}',
    '.tag{display:inline-block;font:6.8pt/1 "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;padding:1mm 1.5mm;border-radius:.8mm;background:var(--soft);color:var(--muted)}',
    '.tag.g{background:var(--obs);color:#fff}',
    '.spanne{width:100%;height:auto;margin:3mm 0;font-family:Inter,sans-serif}',
    /* Tabellen */
    'table{border-collapse:collapse;width:100%;font-size:8.6pt;page-break-inside:auto}tr{page-break-inside:avoid}',
    'th{font:6.8pt/1.3 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:left;padding:1.8mm 2mm;border-bottom:.3mm solid var(--ink)}',
    'td{padding:1.8mm 2mm;border-bottom:.2mm solid var(--line);vertical-align:top}',
    '.r{text-align:right}td.op{width:5mm;color:var(--muted);font-family:"JetBrains Mono",monospace}',
    'td.q{color:var(--muted);font-size:7.6pt;width:34%}.det{color:var(--muted);font-size:7.6pt;margin-top:.6mm;font-weight:400}',
    'tr.summe td{font-weight:600;border-bottom:.3mm solid var(--ink)}tr.ende td{font-weight:600;background:var(--gold-l);border-bottom:0}',
    '.kv{display:grid;grid-template-columns:1fr 1fr;gap:0 9mm}.kv div{display:flex;justify-content:space-between;gap:4mm;border-bottom:.2mm solid var(--line);padding:1.8mm 0}',
    '.kv span:first-child{color:var(--muted)}',
    '.hinweis{border-left:.8mm solid var(--gold);background:var(--gold-l);padding:3mm 4mm;margin:4mm 0;font-size:8.4pt}',
    '.zwei{display:grid;grid-template-columns:1fr 1fr;gap:6mm}',
    '.galerie{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin:4mm 0}.galerie img{width:100%;height:52mm;object-fit:cover;display:block;border-radius:1mm}',
    '.karte{width:100%;height:auto;display:block;border:.2mm solid var(--line);border-radius:1mm}',
    '.balken{height:2.2mm;background:var(--soft);border-radius:1mm;overflow:hidden}.balken span{display:block;height:100%;background:var(--gold)}',
    /* Energieskala */
    '.ek{margin:3mm 0 1mm}.ek-band{display:grid;grid-template-columns:repeat(9,1fr);gap:.8mm;height:11mm}',
    '.ek-seg{position:relative;display:flex;align-items:center;justify-content:center;clip-path:polygon(0 0,86% 0,100% 50%,86% 100%,0 100%,14% 50%);opacity:.38}',
    '.ek-seg:first-child{clip-path:polygon(0 0,86% 0,100% 50%,86% 100%,0 100%)}',
    '.ek-seg span{font:600 9.5pt/1 "Space Grotesk",sans-serif;color:#16161A}',
    '.ek-seg.an{opacity:1;transform:scaleY(1.18)}.ek-seg.an span{font-size:11pt}',
    '.ek-skala{display:grid;grid-template-columns:repeat(9,1fr);font:6.8pt "JetBrains Mono",monospace;color:var(--muted);margin-top:1.4mm}',
    '.ek-txt{font-size:8.4pt;margin-top:2mm}',
    'ol.quellen{padding-left:5mm;font-size:8pt;color:var(--muted)}ol.quellen li{margin-bottom:1.6mm}',
    '.lt td,.lt th{padding:1.4mm 2mm}',
    '.umg-raster{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3mm 6mm}.umg{break-inside:avoid}',
    '.umg b{display:block;font:600 8.6pt/1.3 Inter,sans-serif;border-bottom:.3mm solid var(--ink);padding-bottom:1mm;margin-bottom:1mm}.umg b span{font-weight:400;color:var(--muted)}',
    '.umg ul{list-style:none;margin:0;padding:0;font-size:7.8pt}.umg li{display:flex;justify-content:space-between;gap:2mm;padding:.8mm 0;border-bottom:.2mm solid var(--line)}',
    '.umg li span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.umg li span.num{white-space:nowrap;flex:0 0 auto}',
    '.fuehrt{border:.3mm solid var(--ink);border-left:1.6mm solid var(--gold);padding:3.5mm 4.5mm;margin:4mm 0 2mm;break-inside:avoid}',
    '.fuehrt-k{font:7pt/1 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:1.5mm}',
    '.fuehrt-n{font:600 13pt/1.25 "Space Grotesk",Inter,sans-serif;margin-bottom:1.5mm}.fuehrt p{font-size:8.6pt;margin:0 0 1mm}'
  ].join('\n');

  /* Gold der aktiven Marke (Whitelabel setzt --gold am <html>), sonst bleibt der Rueckfall im :root. */
  function markenGold() {
    try {
      var g = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim();
      return /^(#[0-9a-f]{3,8}|rgb)/i.test(g) ? ':root{--gold:' + g + '}' : '';
    } catch (e) { return ''; }
  }
  function kopf(d, titel) {
    var l = d.logo && d.logo.b64 ? '<img src="' + d.logo.b64 + '" alt="">' : '<strong>' + esc(d.marke.company || '') + '</strong>';
    return '<div class="kopf">' + l + '<div class="r">' + esc(titel) + '<br>' + esc((d.p.ref && d.p.ref.address) || '') + '</div></div>';
  }
  function fuss(d) {
    var b = d.marke || {};
    var a = [b.company, [b.address, ((b.plz || '') + ' ' + (b.city || '')).trim()].filter(Boolean).join(', '), b.phone, b.email].filter(Boolean).join(' · ');
    return '<div class="fuss"><span>' + esc(a) + '</span><span>Marktbericht · Bericht ' + esc(d.id) + '</span></div>';
  }
  function seite(d, titel, innen) { return '<section class="seite">' + kopf(d, titel) + innen + fuss(d) + '</section>'; }

  /* v5400d1 · Score der APP wie die Kopfzeile (calc.js): Investor-Score nur bei vollem Merkmal, Free hat 'demo'. Das Wort aus ScoreTier.
     Kein gespeicherter App-Score (z. B. unter 70 % der Kennzahlen) = keine Zeile, nie der Marktbericht-Score. */
  function appScore(od) {
    var hat = false, sc = null;
    try {
      var pr = window.DealPilotConfig && DealPilotConfig.pricing;
      hat = !!(pr && (typeof pr.hasFullFeature === 'function' ? pr.hasFullFeature('deal_score_v2') : pr.hasFeature('deal_score_v2')));
    } catch (e) {}
    if (hat && istZahl(od._ds2_score)) sc = { score: Math.round(Number(od._ds2_score)), name: 'Investor Deal Score' };
    else if (istZahl(od._dealpilot_score)) sc = { score: Math.round(Number(od._dealpilot_score)), name: 'DealPilot Score' };
    if (sc) { sc.wort = ''; try { sc.wort = window.ScoreTier ? ScoreTier.stufe(sc.score).wort : ''; } catch (e) {} }
    return sc;
  }

  function html(d) {
    var od = (d.obj && d.obj.data) || {};
    /* v6200 · alle Zahlen und Texte aus der gemeinsamen Aufbereitung (dieselbe wie der Claude-Connector) */
    var B = PD.bericht(d.p, d.md, { id: d.id, erstellt: d.erstellt, od: od, score: appScore(od), zonen: !!d.brwZonen,
      karten: !!(d.karteNah || d.karteFern || (!d.fotos[0] && d.karteTitel)) });
    var p = d.p, r = p.ref || {};
    var v = B.verfahren, e = B.ergebnis, stufe = B.stufe;
    var b = d.marke || {};
    var teile = [];
    /* v3212 · Variante D (Marcel 08.11.2026): nummerierte Abschnitte, Inhalt auf dem Deckblatt */
    var inhalt = [];
    function ab(titel) { inhalt.push(titel); return '<div class="eyebrow">Abschnitt ' + ('0' + inhalt.length).slice(-2) + '</div>'; }
    /* Rechenwege laufen hintereinander auf EINER Strecke statt je einer eigenen Seite */
    var rw = [];
    function rwTeil(innen) {
      rw.push('<div class="rw-blk">' + String(innen).replace(/<div class="eyebrow">[^<]*<\/div>/, '').replace('<h2>', '<h2 class="rw-h">') + '</div>');
    }

    /* 1 · Deckblatt · v3211 Variante D: Foto ganz (nicht angeschnitten), ohne Foto die Karte (Zoom 15);
       Kennzahl-Karten OHNE Angebotspreis (Marcel 08.11.: "brauchen wir im Ankauf nicht"), Inhalt */
    var titelbild = d.fotos[0] || d.karteTitel || d.karteNah || '';
    var istKarte = !d.fotos[0];
    var kpis = B.kacheln.map(function (k) {
      return '<div class="kpi' + (k.hl ? ' hl' : '') + '"><div class="kl">' + esc(k.kl) + '</div><div class="kw">' + k.kw + '</div><div class="ks">'
        + esc(k.ks) + (k.ks2 ? '<br>' + esc(k.ks2) : '') + '</div></div>';
    });
    teile.push('<section class="seite deck">'
      + '<div class="bild"><div class="links">'
      + (d.logo && d.logo.b64 ? '<div class="logo"><img src="' + d.logo.b64 + '" alt=""></div>' : '<div class="logo" style="font:600 12pt Space Grotesk,sans-serif;color:#111">' + esc(b.company || '') + '</div>')
      + '<div class="lk">Marktbericht<b>' + esc(B.kopf.gemeinde) + '</b></div></div>'
      + '<div class="rechts">' + (titelbild ? '<img src="' + titelbild + '" alt="' + (istKarte ? 'Karte' : 'Objektfoto') + '">' : '')
      + (titelbild && istKarte ? '<span class="osm">' + esc(OSM_VERMERK) + '</span>' : '') + '</div></div>'
      + '<div class="inhalt"><div class="eyebrow">' + B.kopf.eyebrow + '</div>'
      + '<h1>' + esc(B.kopf.adresse) + '</h1><div class="adr">' + esc(B.kopf.zeile) + '</div>'
      + '<div class="kpis" style="grid-template-columns:repeat(' + kpis.length + ',1fr)">' + kpis.join('') + '</div>'
      + '<div class="meta">' + B.kopf.meta.map(function (m) { return '<div><b>' + m[0] + '</b>' + esc(m[1]) + '</div>'; }).join('') + '</div>'
      + '%%INHALT%%</div>'
      + '<div class="abs"><div><strong>' + esc(b.company || '') + '</strong>' + (b.name && b.name !== b.company ? '<br>' + esc(b.name) : '')
      + '<br>' + esc([b.address, ((b.plz || '') + ' ' + (b.city || '')).trim()].filter(Boolean).join(', '))
      + '<br>' + esc([b.phone, b.email].filter(Boolean).join(' · ')) + '</div>'
      + '<div style="text-align:right">' + B.kopf.hinweis.replace(', kein', ',<br>kein') + '</div></div></section>');

    /* 2 · Ergebnis */
    teile.push(seite(d, 'Ergebnis', ab('Ergebnis') + '<h2>' + e.name + ' ' + eur(e.wert) + '</h2>'
      + (B.erbbauSub ? '<p class="sub">' + B.erbbauSub + '</p>' : '')
      + '<p class="sub">' + esc(B.ergebnisSub) + '</p>'
      + fuehrendBox(B.fuehrend) + ergZusatz() + belwKurz(d.belw) + '<h3>Wertspanne</h3>' + spanneBand(B.spanne) + '<h3>Die Verfahren</h3>' + verfahrenBalken(B.balken)
      + (d.md ? '<h3>Einschätzung</h3>' + zusammenfassung(B.einschaetzung) : '')));

    /* v6850 · Beleihungswert in einem Satz auf der Ergebnisseite, der Rechenweg steht unter Rechenwege */
    function belwKurz(bw) {
      if (!bw || !istZahl(bw.beleihungswert)) return '';
      return '<div class="hinweis"><b>Beleihungswert nach BelWertV, indikativ: ' + eur(bw.beleihungswert) + '</b>'
        + (istZahl(bw.verhaeltnis_zum_verkehrswert_pct) ? ', das sind ' + zahl(bw.verhaeltnis_zum_verkehrswert_pct, 0) + ' % des Verkehrswerts' : '')
        + (bw.erbbaurecht && istZahl(bw.erbbaurecht.wert) ? ' und ' + zahl(bw.beleihungswert / bw.erbbaurecht.wert * 100, 0) + ' % des Werts des Erbbaurechts' : '')
        /* v7100 · Erbbauzins unbekannt: beide Werte (bleibt bestehen bzw. nur Vorlast) */
        + (bw.erbbauzins && bw.erbbauzins.spanne ? '. Bleibt der Erbbauzins nach einer Versteigerung nicht bestehen, sind es ' + eur(bw.erbbauzins.wert_vorlast)
          + ', dann zählt er als Vorlast (pfandbrieffähig ' + eur(bw.erbbauzins.deckungsfaehig_vorlast) + '). Was gilt, steht im Erbbaurechtsvertrag' : '')
        + '. Eine Plausibilisierung nach der Systematik der Beleihungswertermittlungsverordnung, keine Beleihungswertermittlung durch die Bank. Rechenweg im Abschnitt Beleihungswert.</div>';
    }
    /* v5400d1 · Aussagekraft der Indikation, Marktpreisindikation im Erbbaurecht, Deal-Score, Angaben, die geprüft gehören */
    function ergZusatz() {
      var out = [], z = B.zusatz;
      if (z.kv.length) out.push('<div class="kv" style="margin-top:4mm">' + z.kv.map(function (k) { return '<div><span>' + esc(k[0]) + '</span><span>' + esc(k[1]) + '</span></div>'; }).join('') + '</div>');
      if (z.pruefen.length) out.push('<div class="hinweis"><b>Angaben, die geprüft gehören</b><br>' + z.pruefen.map(function (t, i) { return (i + 1) + '. ' + esc(t); }).join('<br>') + '</div>');
      return out.join('');
    }

    /* 3 · Objekt */
    var kv = B.objekt.map(function (z) { return '<div><span>' + esc(z[0]) + '</span><span>' + esc(z[1]) + '</span></div>'; }).join('');
    var gal = d.fotos.slice(1, 4).map(function (f) { return '<img src="' + f + '" alt="">'; }).join('');
    var mietTab = B.mieten.length ? '<div class="block"><h3>Mieten je m² Wohnfläche</h3><table><tbody>' + B.mieten.map(function (z) {
      return '<tr><td>' + esc(z.art) + '</td><td class="r num">' + z.text + '</td><td class="q">' + esc(z.hinweis) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '';
    teile.push(seite(d, 'Objekt', ab('Das Objekt') + '<h2>Das Objekt</h2><p class="sub">Angaben zum Objekt, wie sie dem Bericht zugrunde liegen.</p>'
      + '<div class="kv">' + kv + '</div>'
      + (gal ? '<h3>Objektfotos</h3><div class="fotos">' + gal + '</div>' : '')
      + '<h3>Energieeffizienz</h3>' + energieSkala(od.ds2_energie || r.eq_energie, od.endenergie || od.energie_kwh || null)
      + mietTab));

    /* 4 · Lage */
    var L = B.lage;
    var makro = L.makro.map(function (w) {
      return '<tr><td>' + esc(w.kennzahl) + '</td><td>' + esc(w.gebiet) + '</td><td class="r num">' + esc(w.wert) + '</td><td class="q">' + esc(w.stand) + '</td></tr>';
    }).join('');
    var regionTabL = (L.makro.length ? '<div class="block"><h3>Region</h3><table><thead><tr><th>Kennzahl</th><th>Gebiet</th><th class="r">Wert</th><th></th></tr></thead><tbody>' + makro + '</tbody></table>'
      + (L.zensus ? '<p class="det" style="margin-top:2mm">' + esc(L.zensus) + '</p>' : '') + '</div>' : '');
    teile.push(seite(d, 'Lage', ab('Lage') + '<h2>Lage</h2>'
      + '<p class="sub">' + esc(L.sub) + '</p>'
      + (d.karteNah ? '<img class="karte gross" src="' + d.karteNah + '" alt="Karte Umgebung">' : '') + (d.karteFern ? '<img class="karte gross" src="' + d.karteFern + '" alt="Karte Region">' : '')
      + zonenTabelle(d.brwZonen)
      + '<h3>Mikrolage' + (L.mikroPunkte != null ? ' · ' + L.mikroPunkte + ' von 100' : '') + '</h3>' + mikrolage(L.mikro) + umgebung(L.umgebung) + regionTabL));

    /* 5 · Markt */
    var M = B.markt;
    var markt = '<table><thead><tr><th></th><th class="r">Unteres Quartil</th><th class="r">Median</th><th class="r">Oberes Quartil</th><th class="r">Angebote</th></tr></thead><tbody>'
      + M.quartile.map(function (q) { return '<tr><td>' + q[0] + '</td><td class="r num">' + q[1] + '</td><td class="r num">' + q[2] + '</td><td class="r num">' + q[3] + '</td><td class="r num">' + q[4] + '</td></tr>'; }).join('')
      + '</tbody></table>';
    teile.push(seite(d, 'Markt', ab('Markt') + '<h2>Markt</h2>'
      + '<p class="sub">' + M.sub + '</p>'
      + markt
      + '<div class="kv" style="margin-top:4mm">' + M.entwicklung.map(function (k) { return '<div><span>' + k[0] + '</span><span class="num">' + k[1] + '</span></div>'; }).join('') + '</div>'
      + (M.notes ? '<p class="det" style="margin-top:3mm">' + esc(M.notes) + '</p>' : '')
      + kennzahlen(M.kennzahlen) + marktentwicklung(M.verlaeufe) + bewertung(L.bewertung)));
    var vgl = vergleichsangebote(M.vergleich);
    if (vgl) teile.push(seite(d, 'Vergleichsangebote', ab('Vergleichsangebote') + '<h2>Vergleichsangebote</h2><p class="sub">Vergleichbare Angebote im Umkreis, nach Entfernung.</p>' + vgl));

    /* 6 · Bodenwert + Sachwert, 7 · Vergleichswert, 8 · Ertragswert, 9 · Erbbaurecht: Zeilen des Kerns mit Fundstellen */
    var RW = B.rechenwege;
    if (RW.sachwert) {
      var S = RW.sachwert;
      rwTeil('<div class="eyebrow">Abschnitt 4</div><h2>' + S.titel + '</h2><p class="sub">Zeile für Zeile, mit der Fundstelle jeder Zahl.</p>'
        + (S.boden ? '<h3>Bodenwert</h3>' + staffelTabelle(S.boden.zeilen, S.boden.fundstellen) : '')
        + (S.sach ? '<h3>Sachwert</h3>' + staffelTabelle(S.sach.zeilen, S.sach.fundstellen)
          + (S.sach.rndHinweis ? '<p class="det">' + esc(S.sach.rndHinweis) + '</p>' : '')
          + '<div class="hinweis">' + esc(S.sach.faktor) + '</div>' : '')
        + swfWeg(S.weg));
    }
    if (RW.vergleich && RW.vergleich.art === 'irw') {
      var irwT = '<table class="rt"><thead><tr><th>Position</th><th>Merkmal</th><th class="r">Faktor / Wert</th></tr></thead><tbody>'
        + RW.vergleich.zeilen.map(function (x) {
          return '<tr class="' + x.klasse + '"><td>' + esc(x.pos) + '</td><td class="q">' + esc(x.detail) + '</td><td class="r num">' + x.wert + '</td></tr>';
        }).join('') + '</tbody></table>';
      rwTeil('<div class="eyebrow">Abschnitt 5</div><h2>Vergleichswert</h2><p class="sub">Immobilienrichtwert des Gutachterausschusses, umgerechnet nach seinen Koeffizienten.</p>'
        + irwT + RW.vergleich.hinweise.map(function (h) { return '<p class="det">' + esc(h) + '</p>'; }).join('')
        + (RW.vergleich.quelle ? '<p class="det">' + esc(RW.vergleich.quelle) + '</p>' : ''));
    } else if (RW.vergleich) {
      rwTeil('<div class="eyebrow">Abschnitt 5</div><h2>Vergleichswert</h2><p>' + esc(RW.vergleich.text) + '</p><p class="det">' + esc(RW.vergleich.quelle) + '</p>');
    }
    if (RW.ertrag) {
      var zins = RW.ertrag.zins.map(function (t) { return '<p class="det">' + (t.fett ? '<b>' + esc(t.fett) + '</b>' : '') + esc(t.text) + '</p>'; }).join('');
      rwTeil('<div class="eyebrow">Abschnitt 6</div><h2>Ertragswert</h2><p class="sub">Allgemeines Ertragswertverfahren. Liegenschaftszins: ' + esc(RW.ertrag.quelle) + '.</p>'
        + staffelTabelle(RW.ertrag.zeilen, RW.ertrag.fundstellen) + (zins ? '<div class="block">' + zins + '</div>' : ''));
    }
    /* v5320e3 · Begriff: am Bildschirm als Tooltip, gedruckt als Satz unter der Überschrift */
    var EB_TIP = 'Erbbaurecht, umgangssprachlich Erbpacht. Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins.';
    var EB_BEGRIFF = '<span title="' + EB_TIP + '" style="border-bottom:1px dotted currentColor;cursor:help">Erbbaurecht</span>';
    var EB_SATZ = '<p class="sub">Erbbaurecht (umgangssprachlich Erbpacht): Das Grundstück gehört einem anderen, gezahlt wird ein jährlicher Erbbauzins.</p>';
    var EBR = RW.erbbau;
    var ebHinw = EBR ? EBR.hinweise.map(function (h) { return '<p class="det">' + esc(h) + '</p>'; }).join('') : '';
    var ebKv = function (kv) { return '<div class="kv">' + kv.map(function (z) { return '<div><span>' + esc(z[0]) + '</span><span class="num">' + (z[2] ? '<b>' + z[1] + '</b>' : z[1]) + '</span></div>'; }).join('') + '</div>'; };
    /* v7070 · Marcel 08.12.2026: „Das Erbbaurecht im Bericht auf die nächste Seite (Seitenumbruch) und dort den Rechenweg
       ausweisen.“ Erbbaurecht und Beleihungswert stehen jeweils auf einer eigenen Seite nach den Rechenwegen. Bis v6850 liefen
       sie auf derselben Strecke, und „Herstellungswert der baulichen Anlage 446.880 €“ stand direkt unter dem Erbbaurecht. */
    var ebInnen = '';
    var ebEckdaten = (function () {
      var eb = (p.cross_check && p.cross_check.erbbaurecht) || p.erbbaurecht;
      if (!eb || !eb.ok || !istZahl(eb.erbbaurechtswert)) return '';
      var a = eb.annahmen || {}, kv = [];
      var voll = istZahl(eb.volleigentum_eur) ? eb.volleigentum_eur : (e.volleigentum != null ? e.volleigentum : null);
      if (istZahl(voll)) kv.push(['Wert bei Volleigentum', eur(voll)]);
      if (istZahl(eb.abschlag)) kv.push(['Abschlag für das Erbbaurecht', eur(eb.abschlag) + (istZahl(eb.abschlagPct) ? ' (' + zahl(eb.abschlagPct, 1) + ' %)' : '')]);
      if (istZahl(a.restlaufzeit)) kv.push(['Restlaufzeit des Erbbaurechts', zahl(a.restlaufzeit, 0) + ' Jahre']);
      if (istZahl(a.restnutzungsdauer)) kv.push(['Restnutzungsdauer des Gebäudes', zahl(a.restnutzungsdauer, 0) + ' Jahre']);
      kv.push(['Wert des Erbbaurechts', eur(eb.erbbaurechtswert), true]);
      return '<h3>Ergebnis</h3>' + ebKv(kv);
    })();
    if (EBR && EBR.art === 'rechenweg') {
      ebInnen = '<h2>' + EB_BEGRIFF + (EBR.vorlaeufig ? ', vorläufig' : '') + '</h2>' + EB_SATZ
        + '<p class="sub">Rechenweg nach § 50 ImmoWertV und ImmoWertA 50: Wert bei Volleigentum minus Bodenwert, plus Bodenwertanteil des Erbbaurechts '
        + '(angemessener Erbbauzins minus vertraglicher, als Barwert über die Restlaufzeit), minus Gebäude bei Ablauf ohne Entschädigung.</p>'
        + staffelTabelle(EBR.zeilen) + ebEckdaten + ebHinw;
    } else if (EBR && EBR.art === 'vorlaeufig') {
      ebInnen = '<h2>' + EB_BEGRIFF + '</h2>' + EB_SATZ + ebKv(EBR.kv) + ebHinw;
    } else if (EBR) {
      ebInnen = '<h2>' + EB_BEGRIFF + '</h2>' + EB_SATZ + ebKv(EBR.kv) + ebHinw + '<p class="det">' + esc(EBR.quelle) + '</p>';
    }

    /* v7070 · Beleihungswert nach BelWertV, eigene Seite, gegliedert wie die Verordnung: maßgebliches Verfahren, Kontrollwerte,
       Ergebnis mit Begrenzung. Jede Zeile mit Paragraf. Kennzeichnung: Plausibilisierung, keine Beleihungswertermittlung. */
    var BW = d.belw, BR = BW && BW.rechenweg, bwInnen = '';
    if (BR && BR.ergebnis) {
      var bwWarum = (BW.hinweise || []).filter(function (h) { return /^Warum der Sachwert nach BelWertV/.test(String(h)); });
      var bwHinw = (BW.hinweise || []).filter(function (h) { return !/^Warum der Sachwert nach BelWertV/.test(String(h)); })
        .map(function (h) { return '<p class="det">' + esc(h) + '</p>'; }).join('');
      var bwBasis = String(BW.basis || '');
      var swMass = /^sachwert/.test(bwBasis), vgMass = /^vergleichswert/.test(bwBasis);
      var nr = 0, bwKopf = function (t) { nr++; return '<h3>' + nr + ' · ' + t + '</h3>'; };
      bwInnen = '<h2>Beleihungswert nach BelWertV, indikativ</h2>'
        + '<p class="sub">So ungefähr rechnet eine Bank, die nach der Beleihungswertermittlungsverordnung bewertet: dauerhaft erzielbare Miete, '
        + 'Bewirtschaftungskosten mindestens 15 %, ein gesetzlicher Mindestzins und Sicherheitsabschläge auf Baukosten und Vergleichswert.</p>'
        + '<div class="hinweis"><b>Was dieser Wert ist. </b>Eine Plausibilisierung nach der Systematik der Beleihungswertermittlungsverordnung, gerechnet aus den Zahlen dieses Berichts. '
        + '<b>Was er nicht ist. </b>Eine Beleihungswertermittlung. Den Beleihungswert setzt die Bank selbst fest, auf Grundlage eines Gutachtens mit Besichtigung durch einen Gutachter, '
        + 'der von der Kreditentscheidung unabhängig ist (§§ 5 bis 7 BelWertV), bei Darlehen bis 600.000 € auch einer vereinfachten Wertermittlung (§ 24 BelWertV). '
        + 'Ein Gutachten, das der Darlehensnehmer selbst in Auftrag gibt, darf die Bank dafür nicht verwenden (§ 5 Abs. 2 BelWertV). Sparkassen und Genossenschaftsbanken bewerten oft nach eigenen Beleihungsgrundsätzen. '
        + 'Der Wert eignet sich als Gesprächsgrundlage. Er bindet keine Bank und ersetzt kein Gutachten.</div>'
        + (BR.ertrag
          ? bwKopf('Ertragswert nach BelWertV, maßgeblich (§§ 8 bis 13)') + staffelTabelle(BR.ertrag.zeilen, BR.ertrag.fundstellen)
            + (BW.zins_text ? '<p class="det"><b>Kapitalisierungszins. </b>' + esc(BW.zins_text) + '</p>' : '')
          : (BW.eigennutzung ? bwKopf('Ertragswert entfällt (§ 4 Abs. 2)') + '<p class="det">Selbst genutztes Ein- oder Zweifamilienhaus bzw. Wohnung: die Bank darf sich am Sach- oder Vergleichswert orientieren, '
            + 'wenn das Objekt zweifelsfrei zur Eigennutzung taugt und dauerhaft nachgefragt wird. Ein Ertragswert aus einer gedachten Miete wird dann nicht gerechnet.</p>' : ''))
        + (BR.sach ? bwKopf('Sachwert nach BelWertV' + (swMass ? ', maßgeblich' : ', zur Kontrolle') + ' (§§ 14 bis 17' + (swMass ? ', § 4 Abs. 2' : '') + ')')
          + staffelTabelle(BR.sach.zeilen, BR.sach.fundstellen)
          + bwWarum.map(function (h) { return '<p class="det"><b>Warum der Sachwert nach BelWertV über dem marktangepassten Sachwert liegen kann. </b>' + esc(String(h).replace(/^Warum[^:]*:\s*/, '')) + '</p>'; }).join('') : '')
        + (BR.vergleich ? bwKopf('Vergleichswert nach BelWertV' + (vgMass ? ', maßgeblich' : ', zur Kontrolle') + ' (§ 19)') + staffelTabelle(BR.vergleich.zeilen, BR.vergleich.fundstellen) : '')
        + bwKopf('Ergebnis mit Begrenzung auf den Marktwert (§ 4 BelWertV, § 16 Abs. 2 PfandBG)') + staffelTabelle(BR.ergebnis.zeilen, BR.ergebnis.fundstellen)
        + (bwHinw ? '<h3>Hinweise</h3><div class="block">' + bwHinw + '</div>' : '');
    }

    if (rw.length) teile.push(seite(d, 'Rechenwege', ab('Rechenwege') + '<h2>Rechenwege</h2><p class="sub">Jedes Verfahren Zeile für Zeile, mit der Fundstelle jeder Zahl.</p>' + rw.join('')));
    if (ebInnen) teile.push(seite(d, 'Erbbaurecht', ab('Erbbaurecht') + ebInnen));
    if (bwInnen) teile.push(seite(d, 'Beleihungswert', ab('Beleihungswert nach BelWertV') + bwInnen));

    /* v3178c · Ausfuehrliche Einschaetzung (KI-Abschnitte B-D, wie der normale Bericht) */
    var ausf = ausfuehrlich(B.ausfuehrlich);
    if (ausf) teile.push(seite(d, 'Ausführliche Einschätzung', '<span class="dp-ausf-marke"></span>' + ab('Ausführliche Einschätzung') + '<h2>Ausführliche Einschätzung</h2><p class="sub">Text der KI-Auswertung auf Grundlage der Zahlen dieses Berichts. Maßgeblich sind die Rechenwege oben.</p>' + ausf));

    /* 10 · Quellen */
    teile.push(seite(d, 'Quellen', ab('Quellen und Grundlagen') + '<h2>Quellen und Grundlagen</h2>'
      + '<ol class="quellen">' + B.quellen.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>'
      + (B.hinweiseRechnung.length ? '<h3>Hinweise zur Rechnung</h3>' + B.hinweiseRechnung.map(function (n) { return '<p class="det" style="font-size:7.8pt">' + esc(n) + '</p>'; }).join('') : '')
      + '<h3>Zu diesem Bericht</h3><p>' + B.zuDiesemBericht + '</p>'
      + '<p class="det">Erstellt am ' + esc(datum(d.erstellt || new Date())) + ' mit DealPilot · Fassung ' + VERSION + '</p>'));

    /* v3219 · Marcel 08.11.2026: "keine Semikolons oder Bindestriche, normale Werte, normale Saetze mit Punkt
       und Komma". Gilt fuer jeden Text im Koerper (KI-Text und eigene Saetze), nicht fuer Stil und Attribute.
       Ein einzelnes "–" als Platzhalter fuer "kein Wert" bleibt. Die Regel steht seit v6200 in DpProfiDaten.satz. */
    var toc = '<div class="umf"><div class="umk"><span class="eyebrow">Inhalt</span><span>Stufe ' + stufe + '</span></div><div class="toc2">'
      + inhalt.map(function (t, i) { return '<div class="tz"><span class="tn">' + ('0' + (i + 1)).slice(-2) + '</span><span>' + esc(t) + '</span></div>'; }).join('') + '</div></div>';
    teile[0] = teile[0].replace('%%INHALT%%', toc);
    var fonts = (location && location.origin ? location.origin : '') + '/fonts/dp-fonts.css';
    var koerper = teile.join('').replace(/>([^<]+)</g, function (m, t) { return '>' + PD.satz(t) + '<'; });
    return '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Marktbericht · ' + esc(r.address || '') + '</title>'
      + '<link rel="stylesheet" href="' + fonts + '"><style>' + CSS + markenGold() + '</style></head><body>' + koerper
      + '<script>' + EINPASSEN + '</scr' + 'ipt></body></html>';
  }

  /* ── in der App: Vorschau mit Druckknopf ──────────────────────────── */
  function vorschau(doc, titel) {
    var alt = document.getElementById('dp-profi-vorschau'); if (alt) alt.remove();
    var w = document.createElement('div');
    w.id = 'dp-profi-vorschau';
    w.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(5,5,5,.72);display:flex;flex-direction:column';
    w.innerHTML = '<div style="display:flex;gap:10px;align-items:center;justify-content:flex-end;padding:10px 16px;background:#0B0B0D;color:#fff;font:13px Inter,sans-serif">'
      + '<span style="margin-right:auto">' + esc(titel) + '</span>'
      + '<button type="button" data-a="druck" style="background:var(--wl-c9a84c,#C9A84C);color:#0a0a0a;border:0;border-radius:999px;padding:8px 16px;font-weight:600;cursor:pointer">Drucken / als PDF speichern</button>'
      + '<button type="button" data-a="zu" style="background:transparent;color:#fff;border:1px solid #444;border-radius:999px;padding:8px 14px;cursor:pointer">Schließen</button></div>'
      + '<iframe title="Marktbericht Profi" style="flex:1;border:0;background:#E9E7E1"></iframe>';
    document.body.appendChild(w);
    var f = w.querySelector('iframe');
    f.srcdoc = doc.replace('</style>', 'body{background:#E9E7E1}.seite{background:#fff;margin:8mm auto;box-shadow:0 2px 14px rgba(0,0,0,.18)}@media print{body{background:#fff}.seite{margin:0;box-shadow:none}}</style>');
    w.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute('data-a');
      if (a === 'zu') w.remove();
      if (a === 'druck') { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (x) {} }
    });
  }
  function oeffnen(objKey, reportId) {
    /* Mit Bericht-Nummer, aber ohne Objekt: KEIN Rueckgriff auf das offene Objekt - dessen Fotos gehoerten
       sonst in einen fremden Bericht. Dann eben ohne Fotos. */
    var key = objKey || (reportId ? null : window._currentObjKey);
    if (!key && !reportId) { alertlos('Bitte zuerst ein Objekt öffnen.'); return Promise.resolve(); }
    if (typeof window.toast === 'function') window.toast('Marktbericht wird zusammengestellt …');
    return sammeln(key, reportId).then(function (d) { vorschau(html(d), 'Marktbericht · ' + ((d.p.ref && d.p.ref.address) || '')); })
      .catch(function (e) { alertlos(e && e.message ? e.message : 'Der Marktbericht ließ sich nicht erstellen.'); });
  }
  function alertlos(t) {
    if (typeof window.toast === 'function') window.toast(t);
    else try { console.warn('[profi] ' + t); } catch (e) {}
  }

  window.DpProfi = {
    VERSION: VERSION, _zonenBbox: zonenBbox, _mitZonen: mitZonen, _setZonenKachel: function (k) { ZONEN_KACHEL = k; },
    oeffnen: oeffnen,
    /** Für den PDF-Dienst: fertiges HTML-Dokument (String). */
    dokument: function (objKey, reportId) { return sammeln(objKey, reportId).then(html); },
    berichtFuer: berichtFuer,
    _html: html, _zonenListe: zonenListe, _energieSkala: energieSkala, _verfahren: verfahren
  };
})();
