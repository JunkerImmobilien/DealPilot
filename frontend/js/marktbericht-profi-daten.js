/* ═══════════════════════════════════════════════════════════════════════
   marktbericht-profi-daten.js · v6200 — DIE DATENAUFBEREITUNG des Profi-Marktberichts

   Marcel 06.12.2026: „Kann der Marktbericht auch visualisiert werden im MCP, dass er so dargestellt wird wie das
   PDF, nur in Claude?“

   Bis v6200 stand diese Aufbereitung mitten im HTML-Bau von marktbericht-profi.js (verfahren(), ergName, Kacheln,
   Mieten, Fundstellen, Quellen, KI-Text). Der Connector (backend/src/services/mcp/marktbericht.js) führte eine
   zweite, „wörtlich übertragene“ Fassung davon. Zwei Fassungen laufen auseinander (gemessen v6200: andere
   Mietzeilen, andere Quellenzeilen, „amtlich, Stufe“ statt „amtlich · Stufe“).

   Jetzt EINE Stelle: dieses Modul. marktbericht-profi.js baut sein HTML aus DpProfiDaten.bericht(), der Connector
   bekommt dieselbe Funktion über die Spiegelung (tools/rechenkerne-spiegeln.mjs → backend/src/generated/rechenkerne/,
   services/rechenkerne.js profiDaten()). Herausgelöst, nicht umgeschrieben: das PDF-HTML ist Byte für Byte gleich
   (Beleg im Bericht Dateien/MCP/BERICHT-v6200.md).

   Regeln wie im Profi-Bericht: nur der gespeicherte Bericht, NICHTS gerechnet außer € je m² und Abweichungen in
   Prozent, wie das PDF sie zeigt. Kein DOM, kein localStorage, keine Einstellung: was der Browser beiträgt (Score der
   App, Karten, Zonen, Fotos) kommt als Parameter. Der Kern liest nie selbst.
   ═══════════════════════════════════════════════════════════════════════ */
(function (wurzel) {
  'use strict';
  var VERSION = 'v6540';   /* v6540 · Altbericht ohne Abschlag: kein „bereinigt“ */

  /* ── kleine Helfer (wie bisher in marktbericht-profi.js) ───────────── */
  function istZahl(v) { return v !== null && v !== undefined && v !== '' && isFinite(Number(v)); }
  function eur(v) { return istZahl(v) ? Math.round(Number(v)).toLocaleString('de-DE') + ' €' : '–'; }
  function zahl(v, d) {
    if (!istZahl(v)) return '–';
    return Number(v).toLocaleString('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function jahr(v) { return istZahl(v) ? String(Math.round(Number(v))) : '–'; }   /* Baujahr nie durch Intl */
  function datum(s) { if (!s) return ''; try { var d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleDateString('de-DE'); } catch (e) { return ''; } }
  /* v3219 · Marcel 08.11.2026: „keine Semikolons oder Bindestriche, normale Werte, normale Saetze mit Punkt und Komma“.
     Das PDF wendet sie auf jeden Textknoten an, die Ansicht im Connector auf jeden Text des Ergebnisses (satzTief). */
  /* v7230 · Marcel 09.12.2026 (Beispielbericht auf der Landing): der Name des Bewertungspartners steht NUR im Quellenblock
     („© by RealEstatePilot“, Zustimmung 26.11.2026), nie im Fliesstext. Gespeicherte Berichte trugen „(GeoMap-Quartile)“ aus
     ValuationService - hier fuer jeden Text des Berichts ersetzt, auch fuer alte Berichte. */
  function satz(t) {
    return String(t)
      .replace(/GeoMap-Quartile/g, 'Quartile der Vergleichsangebote')
      .replace(/GeoMap[- ](Aggregate|Inserate|Portalinserate|Daten)/g, 'Angebotsdaten')
      .replace(/\b(von|bei) GeoMap\b/g, function (m, p) { return p === 'von' ? 'vom unabhängigen Bewertungspartner' : 'beim unabhängigen Bewertungspartner'; })
      .replace(/\bGeoMap\b/g, 'unabhängiger Bewertungspartner')
      .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 bis $2')
      .replace(/(\d\s?(?:€|%|€\/m²|T€|m²))\s*[–—]\s*(\d)/g, '$1 bis $2')
      .replace(/\s+[–—]\s+/g, ', ')
      .replace(/\s+-\s+/g, ', ')
      .replace(/(&[#\w]+;)|;\s*/g, function (m, e) { return e || ', '; })
      .replace(/,\s*,/g, ',').replace(/,\s*\./g, '.');
  }
  /** satz() auf jeden Text eines Ergebnisses, Zahlen und data:-Adressen bleiben. Für die Ansicht im Connector. */
  function satzTief(x) {
    if (typeof x === 'string') return /^data:/.test(x) ? x : satz(x);
    if (Array.isArray(x)) return x.map(satzTief);
    if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { o[k] = satzTief(x[k]); }); return o; }
    return x;
  }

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
  function energieKlasse(klasse, kwh) { return klasse ? String(klasse).toUpperCase().replace(/\s/g, '') : klasseAusKwh(kwh); }

  /* ── welches Verfahren führt (aus dem Kern, sonst nach Objektart) ───── */
  function verfahren(p) {
    var c = p.cross_check || {};
    var sw = c.sachwert || {}, ew = c.ertragswert || {}, irw = c.vergleichswert_irw || {}, rvf = c.register_vergleichsfaktor || {};
    var mv = (p.valuation && p.valuation.market_value) || {};
    var liste = [];
    var swMarkt = sw.value_eur != null && sw.sachwertfaktor && sw.sachwertfaktor.wert;
    if (istZahl(sw.value_eur)) liste.push({ id: 'sachwert', name: swMarkt ? 'Sachwert (marktangepasst)' : 'Sachwert (vorläufig, ohne Sachwertfaktor)', wert: sw.value_eur, recht: '§§ 35–39 ImmoWertV', tag: swMarkt ? 'amtlich angepasst' : 'ohne Marktanpassung', voll: !!swMarkt });
    if (irw.verfuegbar && istZahl(irw.vergleichswert_eur)) liste.push({ id: 'vergleichswert', name: 'Vergleichswert (Immobilienrichtwert)', wert: irw.vergleichswert_eur, recht: '§§ 24–26 ImmoWertV', tag: 'amtlich · Stufe ' + (irw.stufe || 'A'), voll: true });
    else if (rvf.verfuegbar && istZahl(rvf.vergleichswert_eur)) liste.push({ id: 'vergleichswert', name: 'Vergleichswert (Vergleichsfaktor)', wert: rvf.vergleichswert_eur, recht: '§ 20 ImmoWertV', tag: 'amtlich', voll: true });
    if (istZahl(ew.value_eur)) liste.push({ id: 'ertragswert', name: 'Ertragswert', wert: ew.value_eur, recht: '§§ 27–34 ImmoWertV', tag: 'Zins Stufe ' + (ew.liegenschaftszins_stufe || '–'), voll: true });
    /* mb-altabschlag (07.12.2026) · Bericht vor v2367 (18.10.2026): ohne angebot_abschlag ist der Wert das Angebotsniveau.
       Bis hierher stand dort trotzdem „bereinigt um den Angebotsabschlag“. Kein Abschlag wird nachgerechnet. */
    var _mvAlt = istZahl(mv.estimated) && !mv.angebot_abschlag;
    if (istZahl(mv.estimated)) liste.push({ id: 'angebote', name: 'Marktpreisindikation aus Angeboten', wert: mv.estimated, recht: _mvAlt ? 'ohne Abschlag auf Angebotspreise (älterer Bericht, bitte neu abrufen)' : 'bereinigt um den Angebotsabschlag', alt: _mvAlt, tag: (p.sale && p.sale.sample_size ? p.sale.sample_size + ' Angebote' : 'Angebote'), voll: true, low: mv.low, high: mv.high,
      abschlag: mv.angebot_abschlag || null });

    var vw = c.verfahrenswahl || {};
    /* v3242 · Stufe M: ETW ohne amtliche Grundlage - die Angebotszahl IST der fuehrende Vergleichswert, indikativ */
    if (vw.verfahren === 'vergleichswert' && vw.basis === 'angebote') {
      liste.forEach(function (x) {
        if (x.id === 'angebote') { x.name = 'Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)'; x.recht = '§ 24 ImmoWertV, Ausnahme von § 25 Abs. 1'; x.tag = 'Stufe ' + (vw.stufe || 'M') + ' · ' + x.tag; }
      });
    }
    var art = String((p.ref && p.ref.property_type) || '').toLowerCase();
    var soll = vw.verfahren || (/etw|wohnung/.test(art) ? 'vergleichswert' : /haus|efh|zfh|dhh|reihen/.test(art) ? 'sachwert' : 'ertragswert');
    /* v6120 · fuehrt nach dem Kern ein Verfahren, das hier gerechnet vorliegt, ist ES das fuehrende (auch vorlaeufig,
       der Name sagt es dann: „Wertindikation aus dem Sachwert“). Sonst wie bisher. */
    var fuehrend = (vw.verfahren && liste.filter(function (x) { return x.id === vw.verfahren; })[0])
      || liste.filter(function (x) { return x.id === soll && x.voll; })[0]
      || liste.filter(function (x) { return x.id === 'vergleichswert'; })[0]
      || liste.filter(function (x) { return x.id === 'angebote'; })[0] || liste[0] || null;
    if (fuehrend) fuehrend.fuehrend = true;
    /* v6120 · Marcel 04.12.2026: „nur das führende und das unterstützende Verfahren“. Das stützende waehlt der Kern
       (cross_check.verfahrenswahl.stuetzend, lib/zwei_verfahren.js), die Marktpreisindikation aus Angeboten ist kein
       Verfahren und steht hier nur, wenn sie fuehrt. Ein drittes Verfahren erscheint nicht. */
    var stz = vw.stuetzend ? (liste.filter(function (x) { return x.id === vw.stuetzend && x !== fuehrend; })[0] || null) : null;
    if (stz) {
      stz.stuetzend = true;
      stz.abw = (fuehrend && Number(fuehrend.wert) > 0) ? Math.round((Number(stz.wert) / Number(fuehrend.wert) - 1) * 1000) / 10 : null;
    }
    return { liste: [fuehrend, stz].filter(Boolean), fuehrend: fuehrend, stuetzend: stz, stuetzendGrund: vw.stuetzend_grund || '',
      plausibilisierung: !!vw.plausibilisierung, grund: vw.grund || '', grundQuelle: vw.quelle || '' };
  }

  var VERF_NAME = { sachwert: 'Sachwertverfahren', vergleichswert: 'Vergleichswertverfahren', ertragswert: 'Ertragswertverfahren', angebote: 'Marktpreisindikation aus Angeboten' };
  var VERF_KURZ = { sachwert: 'Sachwert', vergleichswert: 'Vergleichswert', ertragswert: 'Ertragswert', angebote: 'aus Angeboten' };
  var OBJART = { haus: 'Ein-/Zweifamilienhaus', efh: 'Einfamilienhaus', zfh: 'Zweifamilienhaus', etw: 'Eigentumswohnung', wohnung: 'Eigentumswohnung',
    mfh: 'Mehrfamilienhaus', gewerbe: 'Gewerbeobjekt', dhh: 'Doppelhaushälfte', rh: 'Reihenhaus' };

  /* ── Ergebnis: Name nach bb6/bb6b, Erbbaurecht v5400d1, Stufe, Stichtag ── */
  function ergebnis(p, v, erstellt) {
    var r = p.ref || {}, c = p.cross_check || {};
    var stichtag = (p.wertermittlungsstichtag && typeof p.wertermittlungsstichtag === 'object' ? p.wertermittlungsstichtag.datum : p.wertermittlungsstichtag) || (p.ref && p.ref.wertermittlungsstichtag) || erstellt;
    var wert = v.fuehrend ? v.fuehrend.wert : null;
    /* bb6 · Marcel 26.11.2026: Wert aus Angebotspreisen heisst Marktpreisindikation, das Ergebnis eines amtlichen Verfahrens (Stufe 3) bleibt Verkehrswert */
    /* bb6b · „Verkehrswert" nur nach ImmoWertV: Stufe 3, Ertragswert ohne offene boG und mit Zins Stufe A, Sachwert marktangepasst,
       Vergleichswert amtlich; sonst „Wertindikation aus dem …“ bzw. „vorläufiger Ertragswert“ (gleiche Regel wie ki_text_pruefung.textFakten) */
    var _cc = p.cross_check || {}, _ewB = _cc.ertragswert || {}, _swB = _cc.sachwert || {};
    /* v5400d1 · Stufe des Berichts: Stufe 3 nur mit Wertermittlung im Bericht */
    var _wer3 = !!(c.available && !c.nicht_im_umfang);
    var stufe = _wer3 ? 3 : 2;
    var _st3 = Number(r.wert_stufe) >= 3 && _wer3, _lzsA = String((_cc.assumptions && _cc.assumptions.liegenschaftszins_stufe) || '').toUpperCase() === 'A';
    var _fid = v.fuehrend ? v.fuehrend.id : null;
    var _vorl = _fid === 'ertragswert' ? (!!(_ewB.vorlaeufig_vor_bog || _ewB.vorlaeufig) || !_lzsA) : _fid === 'sachwert' ? !!_swB.vorlaeufig : _fid !== 'vergleichswert';
    var name = (!_fid || _fid === 'angebote') ? 'Marktpreisindikation'
      : (_st3 && !_vorl) ? 'Verkehrswert'
      : (_fid === 'ertragswert' && _ewB.vorlaeufig_vor_bog) ? 'Vorläufiger Ertragswert'
      : 'Wertindikation aus dem ' + ({ ertragswert: 'Ertragswert', sachwert: 'Sachwert', vergleichswert: 'Vergleichswert' })[_fid];
    /* v5400d1 · Erbbaurecht: Ergebnis ist der Wert des Rechts (§ 50 ImmoWertV), das Volleigentum steht daneben.
       Bisher stand oben der Wert bei Volleigentum (Habighorst: 438.551 statt 421.574 €). */
    var voll = null, eb = c.erbbaurecht || p.erbbaurecht;
    if (eb && eb.ok && istZahl(eb.erbbaurechtswert) && istZahl(wert)) {
      voll = wert; wert = Number(eb.erbbaurechtswert);
      name = eb.vorlaeufig ? 'Wert im Erbbaurecht, vorläufig' : name + ' im Erbbaurecht';
    }
    var wfl = istZahl(r.living_area) && Number(r.living_area) > 0 ? Number(r.living_area) : null;
    return { name: name, wert: wert, volleigentum: voll, erbbau: eb || null, stufe: stufe, stichtag: stichtag, fuehrendId: _fid, wfl: wfl };
  }
  function objektart(p, od) {
    var r = p.ref || {}; od = od || {};
    return OBJART[String(od.objart || r.property_type || '').toLowerCase()] || OBJART[String(r.property_type || '').toLowerCase()] || (od.objart || r.property_type || 'Immobilie');
  }

  /* ── Deckblatt: Kennzahl-Karten (v3211 Variante D, v6120 stützend statt Spanne, v5400d1 Erbbaurecht) ── */
  function kacheln(p, v, e) {
    var r = p.ref || {}, c = p.cross_check || {}, lvD = p.land_value || {}, k = [];
    var ks0 = (istZahl(e.wert) && istZahl(r.living_area) && Number(r.living_area) > 0 ? zahl(Number(e.wert) / Number(r.living_area), 0) + ' €/m²' : '')
      + (v.fuehrend ? (istZahl(r.living_area) ? ' · ' : '') + (VERF_KURZ[v.fuehrend.id] || v.fuehrend.name) : '');
    k.push({ art: 'ergebnis', hl: true, kl: e.name, kw: eur(e.wert), ks: ks0, ks2: e.volleigentum != null ? 'bei Volleigentum ' + eur(e.volleigentum) : null });
    if (v.stuetzend && istZahl(v.stuetzend.wert)) k.push({ art: 'stuetzend', kl: (v.plausibilisierung ? 'Zur Plausibilisierung' : 'Stützend') + ' · ' + (({ sachwert: 'Sachwert', vergleichswert: 'Vergleichswert', ertragswert: 'Ertragswert' })[v.stuetzend.id] || v.stuetzend.name.replace(/ \(.*\)$/, '')),
      kw: eur(v.stuetzend.wert), ks: v.stuetzend.abw != null ? (Math.abs(v.stuetzend.abw) < 0.05 ? 'gleichauf mit dem führenden' : zahl(Math.abs(v.stuetzend.abw), 1) + ' % ' + (v.stuetzend.abw > 0 ? 'über' : 'unter') + ' dem führenden') : 'zur Plausibilisierung' });
    if (istZahl(r.purchase_price)) {
      var abw = istZahl(e.wert) && Number(e.wert) > 0 ? (Number(r.purchase_price) / Number(e.wert) - 1) * 100 : null;
      k.push({ art: 'kaufpreis', kl: 'Kaufpreis', kw: eur(r.purchase_price), ks: abw == null ? '' : Math.abs(abw) < 0.5 ? 'gleich dem Marktwert' : zahl(Math.abs(abw), 1) + ' % ' + (abw < 0 ? 'unter' : 'über') + ' dem Marktwert' });
    }
    if (istZahl(lvD.value_sqm)) k.push({ art: 'bodenrichtwert', kl: 'Bodenrichtwert', kw: zahl(lvD.value_sqm, 0) + ' €/m²', ks: lvD.stichtag ? 'Stichtag ' + datum(lvD.stichtag) : 'amtlich' });
    /* v5400d1 · Erbbaurecht auf dem Deckblatt (wie im bisherigen PDF): Wert des Rechts neben dem Volleigentum */
    var eb = (c && c.erbbaurecht) || p.erbbaurecht;
    if (eb && eb.ok && istZahl(eb.erbbaurechtswert) && k.length < 4 && e.volleigentum == null) k.push({ art: 'erbbau', kl: 'Im Erbbaurecht' + (eb.vorlaeufig ? ', vorläufig' : ''), kw: eur(eb.erbbaurechtswert),
      ks: istZahl(eb.abschlagPct) ? 'Abschlag ' + zahl(eb.abschlagPct, 1) + ' % nach § 50 ImmoWertV' : '§ 50 ImmoWertV' });
    return k;
  }

  /* ── v3212 · Wertspanne (Variante D): Marken je Verfahren, Kaufpreis; Lage der Beschriftung bleibt dem Zeichner ── */
  function spanne(liste, kp) {
    var m = liste.map(function (x) { return { t: x.name.replace(/ \(.*\)$/, '').replace(/^Marktpreisindikation aus Angeboten$/, 'Angebote'), w: Number(x.wert), f: !!x.fuehrend }; })
      .filter(function (x) { return isFinite(x.w) && x.w > 0; });
    if (istZahl(kp)) m.push({ t: 'Kaufpreis', w: Number(kp), k: true });
    if (m.length < 2) return null;
    var lo = Math.min.apply(null, m.map(function (x) { return x.w; })), hi = Math.max.apply(null, m.map(function (x) { return x.w; }));
    var pad = (hi - lo) * 0.15 || hi * 0.05, a = lo - pad, z = hi + pad;
    var vw = m.filter(function (x) { return !x.k; }).map(function (x) { return x.w; });
    var vLo = Math.min.apply(null, vw), vHi = Math.max.apply(null, vw);
    return { marken: m, a: a, z: z, vLo: vLo, vHi: vHi, anzahl: vw.length,
      links: zahl(Math.round(a / 1000), 0) + ' T€', rechts: zahl(Math.round(z / 1000), 0) + ' T€',
      text: 'Spanne der Verfahren ' + zahl(Math.round(vLo / 1000), 0) + '–' + zahl(Math.round(vHi / 1000), 0) + ' T€'
        + (vLo > 0 && vw.length > 1 ? ' (' + zahl((vHi / vLo - 1) * 100, 1) + ' % auseinander)' : '') };
  }
  /* ── v3212 · die Verfahren als Balken, Strich = führendes Verfahren ── */
  function balken(v, wfl) {
    if (!v.liste.length) return null;
    var max = Math.max.apply(null, v.liste.map(function (x) { return Number(x.wert) || 0; })) * 1.08;
    var mw = v.fuehrend ? Number(v.fuehrend.wert) : null;
    var zeilen = v.liste.map(function (x) {
      var w = Number(x.wert) || 0, zus = '';
      if (x.id === 'angebote') {
        if (istZahl(x.low) && istZahl(x.high)) zus += 'Spanne ' + eur(x.low) + ' bis ' + eur(x.high) + '. ';
        if (x.alt) zus += 'Der Bericht stammt aus der Zeit vor dem Angebotsabschlag und steht auf Angebotsniveau. Ein neuer Abruf rechnet den Abschlag nur auf den Anteil aus Angebotspreisen. ';
        if (x.abschlag && istZahl(x.abschlag.pct)) zus += 'Angebotsabschlag ' + zahl(x.abschlag.pct, 1) + ' %' + (x.abschlag.roh && istZahl(x.abschlag.roh.estimated) ? ' auf ' + eur(x.abschlag.roh.estimated) : '') + '.';
      }
      return { id: x.id, name: x.name, fuehrend: !!x.fuehrend, stuetzend: !!x.stuetzend, abw: x.abw != null ? x.abw : null, wert: w,
        zeile: (x.fuehrend ? 'führend · ' : (x.stuetzend ? 'stützend' + (x.abw != null ? ' ' + (x.abw > 0 ? '+' : (x.abw < 0 ? '−' : '')) + zahl(Math.abs(x.abw), 1) + ' %' : '') + ' · ' : '')) + x.recht + ' · ' + x.tag,
        breite: (w / max * 100).toFixed(1), betrag: eur(w), qm: wfl ? zahl(w / wfl, 0) + ' €/m²' : null, zus: zus.trim() };
    });
    return { zeilen: zeilen, strich: mw ? (mw / max * 100).toFixed(1) : null,
      strichText: mw ? 'Senkrechter Strich: ' + ((!v.fuehrend || v.fuehrend.id === 'angebote') ? 'Marktpreisindikation' : 'führendes Verfahren, ' + v.fuehrend.name) + ' ' + eur(mw) + '.' : null };
  }
  /* ── v3177 · Führendes Verfahren, deutlich und begründet (v6120 darunter das stützende) ── */
  function fuehrendKasten(v) {
    if (!v.fuehrend) return null;
    var f = v.fuehrend, s = v.stuetzend;
    var stz = s ? (v.plausibilisierung ? 'Zur Plausibilisierung: ' : 'Stützendes Verfahren zur Plausibilisierung: ') + (VERF_NAME[s.id] || s.name) + ' ' + eur(s.wert)
        + (s.abw != null ? ', ' + (Math.abs(s.abw) < 0.05 ? 'gleichauf mit dem führenden' : zahl(Math.abs(s.abw), 1) + ' % ' + (s.abw > 0 ? 'über' : 'unter') + ' dem führenden Verfahren') : '') + '.'
      : (v.stuetzendGrund ? 'Kein stützendes Verfahren. ' + v.stuetzendGrund : '');
    return { titel: (VERF_NAME[f.id] || f.name) + ' · ' + eur(f.wert), grund: v.grund || '', quelle: v.grundQuelle || '', stuetzend: stz };
  }

  /* ── v3178 · Mieten je m²: Ist, im Ertragswert angesetzt, Band der Marktüblichkeit, Angebote, Zensus, Mietspiegel ── */
  function mieten(p) {
    var c = p.cross_check || {}, ewM = c.ertragswert || {}, band = ewM.miete_band || {}, rm = p.rent || {}, zm = p.zensus || {};
    return [
      ['Ist-Miete laut Objekt', ewM.miete_ist_qm != null ? ewM.miete_ist_qm : band.ist_qm, 'eigene Angabe'],
      ['Im Ertragswert angesetzt', ewM.miete_qm, ewM.miete_modellkonform_grund || (ewM.miete_herkunft && ewM.miete_herkunft.vergleich ? 'marktüblich erzielbar' : 'marktüblich erzielbar')],
      ['Band der Marktüblichkeit', istZahl(band.unten_qm) && istZahl(band.oben_qm) ? null : undefined, istZahl(band.unten_qm) ? zahl(band.unten_qm, 2) + ' bis ' + zahl(band.oben_qm, 2) + ' €/m² (± ' + zahl(band.band_pct, 0) + ' %)' : ''],
      ['Angebotsmieten (Median)', rm.median_per_sqm, istZahl(rm.q25_per_sqm) ? 'Quartile ' + zahl(rm.q25_per_sqm, 2) + ' bis ' + zahl(rm.q75_per_sqm, 2) + ' €/m², ' + zahl(rm.sample_size, 0) + ' Angebote' : ''],
      ['Bestandsmiete Zensus 2022', zm.nettokaltmiete_qm, zm.available ? 'Gemeinde/Kreis, Stichtag Zensus' : ''],
      /* D10 · Prüfbericht D9 Befund 1: endet der Mietspiegel vor der Wohnung, steht das im Bericht */
      ['Mietspiegel', (c.mietspiegel_ende || band.mietspiegel_ende || ewM.mietspiegel_ende) ? null : undefined, c.mietspiegel_ende || band.mietspiegel_ende || ewM.mietspiegel_ende || '']
    ].filter(function (z) { return istZahl(z[1]) || (z[1] === null && z[2]); })
      .map(function (z) { return { art: z[0], wert: istZahl(z[1]) ? Number(z[1]) : null, text: istZahl(z[1]) ? zahl(z[1], 2) + ' €/m²' : '', hinweis: String(z[2] || '').slice(0, 200) }; });
  }
  /* Band der Marktüblichkeit als Zahlen (für das Band in der Ansicht): dieselben Felder wie die Zeile oben */
  function mietband(p) {
    var c = p.cross_check || {}, ewM = c.ertragswert || {}, band = ewM.miete_band || {};
    if (!istZahl(band.unten_qm) || !istZahl(band.oben_qm)) return null;
    return { unten: Number(band.unten_qm), oben: Number(band.oben_qm), pct: istZahl(band.band_pct) ? Number(band.band_pct) : null,
      ist: istZahl(ewM.miete_ist_qm) ? Number(ewM.miete_ist_qm) : (istZahl(band.ist_qm) ? Number(band.ist_qm) : null), angesetzt: istZahl(ewM.miete_qm) ? Number(ewM.miete_qm) : null };
  }

  /* ── v5400d1 · Ergebnisseite: Aussagekraft, Marktpreisindikation im Erbbaurecht, Score der App, Angaben zum Prüfen ── */
  function ergZusatz(p, sc) {
    var mvE = (p.valuation && p.valuation.market_value) || {}, kv = [];
    if (istZahl(mvE.confidence_pct)) kv.push(['Aussagekraft der Indikation', (mvE.confidence_label ? mvE.confidence_label + ', ' : '') + zahl(mvE.confidence_pct, 0) + ' %'
      + (p.sale && istZahl(p.sale.sample_size) ? ' · ' + zahl(p.sale.sample_size, 0) + ' Vergleiche' : '')
      + (istZahl(mvE.input_filled) && istZahl(mvE.input_total) ? ' · ' + mvE.input_filled + ' von ' + mvE.input_total + ' Objektangaben' : '')]);
    var em = p.erbbaurecht_mpi;
    if (em && em.ok && istZahl(em.erbbaurechtswert) && istZahl(mvE.estimated)) kv.push(['Marktpreisindikation', 'für Volleigentum ' + eur(mvE.estimated) + ', im Erbbaurecht ' + eur(em.erbbaurechtswert) + (em.vorlaeufig ? ' (vorläufig)' : '')]);
    /* v5820 · der Score der APP (gespeichert am Objekt), nie p.deal_score. Den Score und sein Wort reicht der Aufrufer herein. */
    if (sc) kv.push([sc.name, zahl(sc.score, 0) + ' von 100' + (sc.wort ? ', ' + sc.wort : '')]);
    var pl = Array.isArray(p.plausibilitaet) ? p.plausibilitaet.filter(Boolean).map(function (t) { return String(t); }) : [];
    return { kv: kv, pruefen: pl };
  }

  /* ── Objekt ─────────────────────────────────────────────────────────── */
  function objekt(p, od, art) {
    var r = p.ref || {}; od = od || {};
    return [
      ['Objektart', art], ['Baujahr', jahr(r.build_year)], ['Wohnfläche', istZahl(r.living_area) ? zahl(r.living_area, 0) + ' m²' : '–'],
      ['Grundstück', istZahl(r.plot_area) ? zahl(r.plot_area, 0) + ' m²' : '–'], ['Einheiten', istZahl(r.units) ? zahl(r.units, 0) : '–'],
      ['Zimmer', istZahl(r.rooms) ? zahl(r.rooms, 0) : (istZahl(od.zimmer) ? zahl(od.zimmer, 0) : '–')],
      ['Zustand', r.condition || od.ds2_zustand || '–'], ['Ausstattung', r.quality || '–'],
      ['Modernisierungspunkte', istZahl(r.mod_punkte) ? zahl(r.mod_punkte, 0) + ' (Anlage 2 ImmoWertV)' : 'keine Angabe'],
      ['Garagen / Stellplätze', istZahl(r.garages) ? zahl(r.garages, 0) : (od.garagen || '–')]
    ];
  }

  /* ── Lage ───────────────────────────────────────────────────────────── */
  var KAT = { verkehr: 'Verkehr', bildung: 'Bildung', einkaufen: 'Einkaufen', gesundheit: 'Gesundheit',
    freizeit: 'Freizeit', gastronomie: 'Gastronomie', natur: 'Natur', kultur: 'Kultur' };
  var KAT_ORD = ['einkaufen', 'verkehr', 'gesundheit', 'bildung', 'freizeit', 'gastronomie'];
  var BEW = [['mikrolage', 'Mikrolage'], ['makrolage', 'Makrolage'], ['nachfrage', 'Nachfrage'], ['entwicklung', 'Entwicklung'],
    ['bevoelkerung', 'Bevölkerung'], ['wertsteigerung', 'Wertsteigerungspotenzial'], ['mietentwicklung', 'Mietentwicklung'], ['mietausfallrisiko', 'Mietausfallrisiko']];
  function mikrolage(m) {
    if (!m || !m.categories) return null;
    return Object.keys(m.categories).map(function (k) {
      var c = m.categories[k] || {};
      var naechst = m.groups && m.groups[k] && m.groups[k].items && m.groups[k].items[0];
      return { bereich: KAT[k] || k, punkte: istZahl(c.subscore) ? Number(c.subscore) : null, punkteText: zahl(c.subscore, 0), breite: Math.max(2, Math.min(100, Number(c.subscore) || 0)),
        naechst: naechst ? String(naechst.name).split(',')[0] + ' · ' + zahl(naechst.distance_m, 0) + ' m' : (istZahl(c.nearest_m) ? zahl(c.nearest_m, 0) + ' m' : '–') };
    });
  }
  function umgebung(m) {
    var g = m && m.groups; if (!g) return [];
    return KAT_ORD.filter(function (k) { return g[k] && (g[k].items || []).length; }).map(function (k) {
      return { bereich: KAT[k] || k, anzahl: istZahl(g[k].count) ? zahl(g[k].count, 0) : null,
        orte: g[k].items.slice(0, 4).map(function (x) { return { name: String(x.name || '').split(',')[0], entfernung: istZahl(x.distance_m) ? zahl(x.distance_m, 0) + ' m' : '–' }; }) };
    });
  }
  function bewertung(a) {
    if (!a) return [];
    return BEW.filter(function (b) { return a[b[0]]; }).map(function (b) { return { name: b[1], wert: String(a[b[0]]).charAt(0).toUpperCase() + String(a[b[0]]).slice(1) }; });
  }
  function makro(p) {
    var mk = (p.makro_kennzahlen && p.makro_kennzahlen.werte) || [];
    return mk.slice(0, 8).map(function (w) {
      return { kennzahl: w.label, gebiet: w.gebiet || '', wert: (istZahl(w.wert) ? (w.vorzeichen && Number(w.wert) > 0 ? '+' : '') + zahl(w.wert, istZahl(w.nachkomma) ? w.nachkomma : 1) : '–') + ' ' + (w.einheit || ''),
        stand: w.jahr ? 'Stand ' + w.jahr : '' };
    });
  }
  function zensusSatz(z) {
    if (!z || !z.available) return '';
    return 'Zensus 2022 (' + ((z.gemeinde && z.gemeinde.name) || z.kreis_name || '') + '): Leerstandsquote ' + zahl(z.leerstandsquote, 1) + ' %, Eigentümerquote ' + zahl(z.eigentuemerquote, 1) + ' %.';
  }
  function lage(p) {
    var r = p.ref || {};
    return { sub: [r.ortsteil, r.gemeinde].filter(Boolean).join(', ') + (p.assessment ? ' · Mikrolage ' + (p.assessment.mikrolage || '–') + ', Makrolage ' + (p.assessment.makrolage || '–') : ''),
      mikroPunkte: p.micro && istZahl(p.micro.score) ? zahl(p.micro.score, 0) : null, mikro: mikrolage(p.micro), umgebung: umgebung(p.micro),
      makro: makro(p), zensus: zensusSatz(p.zensus), bewertung: bewertung(p.assessment) };
  }

  /* ── Markt ──────────────────────────────────────────────────────────── */
  function verlauf(reihe, titel, nk) {
    var r = (reihe || []).filter(function (x) { return istZahl(x.median) && istZahl(x.year); });
    if (r.length < 2) return null;
    var e = r[r.length - 1], a0 = r[0];
    var veraend = a0.median > 0 ? (e.median / a0.median - 1) * 100 : null;
    return { titel: titel, nk: nk, punkte: r.map(function (x) { return { jahr: Number(x.year), median: Number(x.median) }; }), letzter: zahl(e.median, nk),
      veraenderung: veraend != null ? '(' + (veraend > 0 ? '+' : '') + zahl(veraend, 0) + ' % seit ' + a0.year + ')' : null };
  }
  var ARTWORT = { apartment: 'Wohnung', wohnung: 'Wohnung', etw: 'Wohnung', house: 'Haus', haus: 'Haus', efh: 'Haus', mfh: 'Mehrfamilienhaus', multi_family: 'Mehrfamilienhaus' };
  function vergleichsangebote(p) {
    var comps = (p.sale && p.sale.comparables) || [];
    if (!comps.length) return null;
    var mp = new Map();
    comps.forEach(function (c) {
      var k = [c.postcode || '', c.city || '', c.living_area, c.price, c.build_year].join('|');
      var alt = mp.get(k);
      if (!alt || (c.distance_m != null && (alt.distance_m == null || c.distance_m < alt.distance_m))) mp.set(k, c);
    });
    var e = comps.filter(function (c) { return Array.from(mp.values()).indexOf(c) >= 0; })
      .sort(function (a, b) { return (a.distance_m == null ? 1e9 : a.distance_m) - (b.distance_m == null ? 1e9 : b.distance_m); });
    var ges = (p.sale && p.sale.sample_size) || e.length;
    var zeig = e.slice(0, 14);
    return { gesamt: ges, gezeigt: zeig.length, doppelt: comps.length - e.length,
      zeilen: zeig.map(function (c) {
        return [ARTWORT[String(c.property_type || '').toLowerCase()] || c.property_type || '–', [c.postcode, c.city].filter(Boolean).join(' ') || '–',
          istZahl(c.living_area) ? zahl(c.living_area, 0) + ' m²' : '–', jahr(c.build_year), eur(c.price), istZahl(c.price_per_sqm) ? zahl(c.price_per_sqm, 0) : '–',
          istZahl(c.distance_m) ? zahl(c.distance_m, 0) + ' m' : '–'];
      }) };
  }
  function markt(p) {
    var s = p.sale || {}, m = p.rent || {}, r = p.ref || {};
    var mv = (p.valuation && p.valuation.market_value) || {}, y = (p.valuation && p.valuation.yield) || {};
    var quartile = [];
    if (istZahl(s.median_per_sqm)) quartile.push(['Kaufpreise €/m²', zahl(s.q25_per_sqm, 0), zahl(s.median_per_sqm, 0), zahl(s.q75_per_sqm, 0), zahl(s.sample_size, 0)]);
    if (istZahl(m.median_per_sqm)) quartile.push(['Mieten €/m²', zahl(m.q25_per_sqm, 2), zahl(m.median_per_sqm, 2), zahl(m.q75_per_sqm, 2), zahl(m.sample_size, 0)]);
    var kz = [];
    if (istZahl(r.purchase_price)) kz.push(['Kaufpreis', eur(r.purchase_price) + (istZahl(r.living_area) && r.living_area > 0 ? ' · ' + zahl(r.purchase_price / r.living_area, 0) + ' €/m²' : '')]);
    if (istZahl(y.annual_net_rent)) kz.push(['Jahresnettokaltmiete', eur(y.annual_net_rent)]);
    if (istZahl(y.gross_yield_pct)) kz.push(['Bruttorendite', zahl(y.gross_yield_pct, 1) + ' %']);
    if (istZahl(y.rent_multiplier)) kz.push(['Kaufpreisfaktor', zahl(y.rent_multiplier, 1) + '-fach']);
    var h = p.market_history;
    return {
      sub: 'Aktueller Marktdurchschnitt vergleichbarer Angebote im Umkreis von ' + zahl((s.used_radius_m || 0) / 1000, 0) + ' km. Angebotspreise sind keine Kaufpreise, ' + (istZahl(mv.estimated) && !mv.angebot_abschlag ? 'dieser ältere Bericht ist noch ohne Abschlag gerechnet, ein neuer Abruf bereinigt ihn.' : 'sie werden um den Angebotsabschlag bereinigt.'),
      quartile: quartile,
      entwicklung: [
        ['Preisentwicklung', istZahl(p.price_trend_pct) ? (p.price_trend_pct > 0 ? '+' : '') + zahl(p.price_trend_pct, 1) + ' %' : '–'],
        ['Mietentwicklung', istZahl(p.rent_trend_pct) ? (p.rent_trend_pct > 0 ? '+' : '') + zahl(p.rent_trend_pct, 1) + ' %' : '–'],
        ['Vermarktungsdauer', p.market_dynamics && istZahl(p.market_dynamics.days_on_market) ? zahl(p.market_dynamics.days_on_market, 0) + ' Tage' : '–'],
        ['Marktpreisindikation', eur(mv.estimated) + (istZahl(mv.low) ? ' (' + eur(mv.low) + ' bis ' + eur(mv.high) + ')' : '')]],
      notes: (p.valuation && p.valuation.notes || []).length ? p.valuation.notes.join(' ') : '',
      kennzahlen: kz,
      verlaeufe: h ? [verlauf(h.price, 'Angebotspreise €/m² (Median)', 0), verlauf(h.rent, 'Angebotsmieten €/m² (Median)', 2)].filter(Boolean) : [],
      vergleich: vergleichsangebote(p) };
  }

  /* ── Rechenwege: Zeilen des Kerns mit der Fundstelle jeder Zahl ──────── */
  function swfWeg(sw) {
    var l = sw && sw.sachwertfaktor_quelle_link;
    /* v3207 · satz ist ein Objekt {text, warum_kein_wert, kosten, hinweis} wie in der Marktbericht-App (quelleBlock) */
    if (!l || !l.satz || !istZahl(sw.value_eur)) return null;
    var s = typeof l.satz === 'string' ? { text: l.satz } : l.satz;
    var t = [s.text, s.warum_kein_wert, s.kosten].filter(Boolean).join(' ');
    if (!t) return null;
    return { text: t, url: l.url || '', hinweis: s.hinweis || '' };
  }
  function lzsTexte(e) {
    var t = [];
    if (istZahl(e.liegenschaftszins_pct)) t.push({ fett: 'Liegenschaftszinssatz ' + zahl(e.liegenschaftszins_pct, 2) + ' %', text: e.liegenschaftszins_quelle ? ', ' + e.liegenschaftszins_quelle : '' });
    /* v7440 · RND-Anpassung (Stufe N): amtlicher Satz und Anpassung nebeneinander, wie Web und Connector */
    var ra = e.liegenschaftszins_anpassung;
    if (ra && ra.angepasst && ra.art === 'rnd_dealpilot' && ra.kurz) t.push({ fett: 'An die Restnutzungsdauer angepasst.', text: ' ' + ra.kurz + (ra.herleitung ? ' ' + ra.herleitung : '') });
    if (e.belastbarkeit && istZahl(e.belastbarkeit.pct)) t.push({ fett: '', text: 'Belastbarkeit ' + zahl(e.belastbarkeit.pct, 0) + ' %' + (e.belastbarkeit.label ? ' (' + e.belastbarkeit.label + ')' : '')
      + (Array.isArray(e.belastbarkeit.abzuege) && e.belastbarkeit.abzuege.length ? ': ' + e.belastbarkeit.abzuege.join(', ') : '') });
    var mp = e.modellpruefung;
    if (mp && mp.geprueft && Array.isArray(mp.abweichend) && mp.abweichend.length && mp.text) t.push({ fett: 'Modellprüfung des Liegenschaftszinses.', text: ' ' + mp.text + (mp.rnd_angepasst ? ' Der Ertragswert rechnet mit dem angepassten Zins.' : ' Der Ertragswert ist unverändert.') });   /* v7440 */
    var sv = e.sensitivitaet && e.sensitivitaet.lzs_plus_05;
    if (sv && istZahl(sv.wert)) t.push({ fett: '', text: 'Ein halber Zinspunkt mehr (' + zahl(sv.lzs_pct, 2) + ' %) ergibt ' + eur(sv.wert) + (istZahl(sv.abweichung_pct) ? ', das sind ' + zahl(sv.abweichung_pct, 1) + ' %' : '') + '.' });
    return t;
  }
  var EB_BASIS = { sachwert: 'Sachwert', ertragswert: 'Ertragswert', vergleichswert: 'Vergleichswert', marktpreisindikation: 'Marktpreisindikation' };
  function rechenwege(p) {
    var c = p.cross_check || {}, aus = {};
    var bw = c.bodenwert || {}, sw = c.sachwert || {}, lv = p.land_value || {};
    var bwRows = (bw.schritte || []).map(function (x) { return { pos: x.pos, detail: x.detail, wert: x.wert }; });
    if (bwRows.length) bwRows.push({ pos: '= Bodenwert', wert: bw.wert, summe: true });
    var bwQ = bwRows.map(function (x, i) {
      return i === 0 ? ('Bodenrichtwert ' + zahl(lv.value_sqm, 0) + ' €/m², ' + (lv.source || '') + (lv.stichtag ? ', Stichtag ' + datum(lv.stichtag) : '') + (lv.license ? ', ' + lv.license : '')) : (i === bwRows.length - 1 ? '§ 40 ImmoWertV' : '');
    });
    var swQ = (sw.staffel || []).map(function (x) {
      var t = String(x.pos || '');
      if (/Normalherstellungskosten/.test(t)) return 'NHK 2010, Anlage 4 ImmoWertV';
      if (/Baupreisindex/.test(t)) return (sw.baupreisindex && sw.baupreisindex.text) || 'Statistisches Bundesamt';
      if (/Alterswertminderung/.test(t)) return '§ 38 ImmoWertV, RND ' + zahl(sw.restnutzungsdauer_jahre, 0) + '/' + zahl(sw.gesamtnutzungsdauer_jahre, 0) + ' J.';
      if (/Sachwertfaktor/.test(t)) return sw.sachwertfaktor ? (sw.sachwertfaktor.quelle || '') + ' · Stufe ' + (sw.sachwertfaktor.stufe || '') : '';
      if (/Garage/.test(t)) return 'NHK 2010, Garagen';
      if (/marktangepasst/.test(t)) return '§ 39 ImmoWertV';
      return '';
    });
    if (bwRows.length || istZahl(sw.value_eur)) {
      /* v3207 · ohne Sachwert (z. B. Eigentumswohnung) heisst die Seite nur „Bodenwert" */
      aus.sachwert = { titel: istZahl(sw.value_eur) ? (bwRows.length ? 'Bodenwert und Sachwert' : 'Sachwert') : 'Bodenwert',
        boden: bwRows.length ? { zeilen: bwRows, fundstellen: bwQ } : null,
        sach: istZahl(sw.value_eur) ? { zeilen: sw.staffel, fundstellen: swQ, rndHinweis: sw.restnutzungsdauer_herkunft && sw.restnutzungsdauer_herkunft.hinweis ? sw.restnutzungsdauer_herkunft.hinweis : '',
          faktor: sw.sachwertfaktor ? 'Sachwertfaktor: ' + (sw.sachwertfaktor_ausschuss || 'zuständiger Gutachterausschuss') + '. Er ist nach demselben Modell abgeleitet, in dem hier gerechnet wird (NHK 2010, lineare Alterswertminderung, § 10 ImmoWertV).'
            : 'Für diesen Ort liegt kein Sachwertfaktor vor. Ausgewiesen ist der vorläufige Sachwert ohne Marktanpassung, er ist eine Herstellungskostenrechnung, kein Marktwert.' } : null,
        weg: swfWeg(sw) };
    }
    var irw = c.vergleichswert_irw || {}, rvf = c.register_vergleichsfaktor || {};
    if (irw.verfuegbar && Array.isArray(irw.rechenweg)) {
      aus.vergleich = { art: 'irw', zeilen: irw.rechenweg.map(function (x, i) {
        var ende = i === irw.rechenweg.length - 1;
        var w = istZahl(x.faktor) ? zahl(x.faktor, 3) : (istZahl(x.wert) ? (x.einheit === '€/m²' ? zahl(x.wert, 2) + ' €/m²' : eur(x.wert)) : (istZahl(x.zuschlag_prozent) ? zahl(x.zuschlag_prozent, 1) + ' %' : ''));
        return { pos: x.pos, detail: x.detail || '', wert: w, klasse: ende ? 'ende' : /^=/.test(x.pos) ? 'summe' : '' };
      }), hinweise: irw.hinweise || [], quelle: irw.quellennachweis || '' };
    } else if (rvf.verfuegbar && rvf.rechenweg) {
      aus.vergleich = { art: 'faktor', text: rvf.rechenweg, quelle: rvf.quelle || rvf.hinweis || '' };
    }
    var ew = c.ertragswert || {};
    if (istZahl(ew.value_eur) && Array.isArray(ew.staffel)) {
      aus.ertrag = { quelle: ew.liegenschaftszins_quelle || '–', zeilen: ew.staffel, fundstellen: ew.staffel.map(function (x) {
        var t = String(x.pos || '');
        if (/^Rohertrag/.test(t)) return (/Ist-Miete/.test(t) ? 'Ist-Miete, nach dem Modell des Ausschusses marktüblich' : 'marktüblich erzielbar') + (istZahl(ew.miete_qm) ? ', ' + zahl(ew.miete_qm, 2) + ' €/m²' : '');
        if (/Bewirtschaftungskosten \(/.test(t)) return 'Anlage 3 ImmoWertV bzw. Modell des Ausschusses';
        if (/Bodenwertverzinsung/.test(t)) return 'Liegenschaftszins ' + zahl(ew.liegenschaftszins_pct, 2) + ' %, Stufe ' + (ew.liegenschaftszins_stufe || '–');
        if (/Barwertfaktor/.test(t)) return '§ 34 ImmoWertV, RND ' + zahl(ew.restnutzungsdauer_jahre, 1) + ' J.';
        if (/Ertragswert$|vorläufiger Ertragswert/.test(t)) return '§ 28 ImmoWertV';
        return '';
      }), zins: lzsTexte(ew) };
    }
    var eb = (c && c.erbbaurecht) || p.erbbaurecht;   /* v5340e4 · am fuehrenden Verfahren, sonst die erste Rechnung */
    var ebRw = eb && eb.ok && eb.rechenweg && Array.isArray(eb.rechenweg.zeilen) ? eb.rechenweg.zeilen : null;
    if (ebRw) {
      aus.erbbau = { art: 'rechenweg', vorlaeufig: !!eb.vorlaeufig, hinweise: eb.hinweise || [], zeilen: ebRw.map(function (z) {
        var t = String(z.text || ''), i = t.indexOf(': ');
        var kopf = i > 0 ? t.slice(0, i) : t, rest = i > 0 ? t.slice(i + 2) : '';
        if (z.einheit === 'eur_jahr' && !/je Jahr\s*$/.test(kopf)) kopf += ' je Jahr';   /* v5370f6 · stand „Vorteil je Jahr je Jahr“ */
        var op = z.art === 'minus' ? '− ' : z.art === 'plus' ? '+ ' : z.art === 'ergebnis' ? '= ' : '';
        return { pos: op + kopf, detail: rest || null, wert: z.einheit === 'eur' || z.einheit === 'eur_jahr' ? z.betrag : null, faktor: z.einheit === 'faktor' ? z.betrag : null };
      }) };
    } else if (eb && eb.ok && eb.vorlaeufig) {
      aus.erbbau = { art: 'vorlaeufig', vorlaeufig: true, hinweise: eb.hinweise || [], kv: [
        ['Wert bei Volleigentum (' + (EB_BASIS[eb.basis] || 'Marktpreisindikation') + ')', eur(eb.volleigentum_eur)],
        ['Bodenwert, nicht enthalten', eur(eb.teile && eb.teile.bodenwert)],
        ['Wert des Erbbaurechts, vorläufig', eur(eb.erbbaurechtswert), true]] };
    } else if (eb && eb.ok) {
      aus.erbbau = { art: 'kurz', vorlaeufig: false, hinweise: eb.hinweise || [], quelle: eb.annahmen && eb.annahmen.quelle || '', kv: [
        ['Wert bei Volleigentum', eur(eb.volleigentum_eur != null ? eb.volleigentum_eur : (eb.teile && eb.teile.gebaeudeanteil || 0) + (eb.teile && eb.teile.bodenwert || 0))],
        ['Abschlag nach § 50 ImmoWertV', eur(eb.abschlag) + ' (' + zahl(eb.abschlagPct, 1) + ' %)'],
        ['Erbbauzins vertraglich', eur(eb.teile && eb.teile.zinsVertragEur) + ' / Jahr'],
        ['Erbbauzins angemessen', eur(eb.teile && eb.teile.zinsAngemessenEur) + ' / Jahr (' + zahl(eb.annahmen && eb.annahmen.zinssatzAngemessen, 1) + ' %)'],
        ['Restlaufzeit', zahl(eb.annahmen && eb.annahmen.restlaufzeit, 0) + ' Jahre'],
        ['Erbbaurechtswert', eur(eb.erbbaurechtswert), true]] };
    }
    return aus;
  }
  /** Zeile einer Rechentabelle wie staffelTabelle(): Rechenzeichen, Text, Betrag, Klasse */
  function staffelZeilen(staffel, fundstellen) {
    if (!Array.isArray(staffel) || !staffel.length) return [];
    return staffel.map(function (z, i) {
      var pos = String(z.pos || '');
      var op = /^[×x−\-+=]/.test(pos) ? pos.charAt(0).replace('x', '×').replace('-', '−') : '';
      var text = op ? pos.slice(1).trim() : pos;
      var summe = z.summe || op === '=';
      var ende = i === staffel.length - 1;
      return { op: op, text: text, detail: z.detail || '', betrag: istZahl(z.wert) ? eur(Math.abs(Number(z.wert))) : (istZahl(z.faktor) ? zahl(z.faktor, 3) : ''),
        klasse: ende ? 'ende' : summe ? 'summe' : '', fundstelle: (fundstellen && fundstellen[i]) || '' };
    });
  }

  /* ── Quellen und Grundlagen (Karten und Zonen nur, wenn der Bericht sie zeigt) ── */
  function quellen(p, opt) {
    opt = opt || {};
    var c = p.cross_check || {}, lv = p.land_value || {}, sw = c.sachwert || {}, irw = c.vergleichswert_irw || {}, z = p.zensus || {};
    var q = [];
    if (lv.source) q.push('Bodenrichtwert: ' + lv.source + (lv.stichtag ? ', Stichtag ' + datum(lv.stichtag) : '') + (lv.quellenvermerk ? ' — ' + lv.quellenvermerk : (lv.license ? ', ' + lv.license : '')));
    (c.quellen_nachweis || []).forEach(function (x) { q.push((x.kennzahlen ? x.kennzahlen.join(', ') + ': ' : '') + (x.vermerk || '') + (x.url ? ' (' + x.url + ')' : '')); });
    if (sw.sachwertfaktor && sw.sachwertfaktor.quelle) q.push('Sachwertfaktor: ' + sw.sachwertfaktor.quelle);
    if (opt.zonen) q.push('Bodenrichtwertzonen in Karte und Tabelle: Gutachterausschüsse für Grundstückswerte, BORIS-D, dl-de/by-2-0 (bodenrichtwerte-boris.de)');
    if (opt.karten) q.push('Kartengrundlage: © OpenStreetMap-Mitwirkende (Open Database License, openstreetmap.org/copyright)');
    if (irw.quellennachweis) q.push('Immobilienrichtwert: ' + irw.quellennachweis);
    /* v5090 · Pflichtvermerk des Angebotsdaten-Partners, nur wenn der Bericht seine Daten nutzt */
    (p.quellen_nachweis_markt || []).forEach(function (x) { if (x && x.vermerk === '© by RealEstatePilot') q.push('Angebotspreise und Angebotsmieten am Markt: ' + x.vermerk); });
    var mq = p.makro_kennzahlen && p.makro_kennzahlen.quellennachweis;
    if (mq) q.push('Regionaldaten: ' + (typeof mq === 'object' ? [mq.vermerk, mq.lizenz].filter(Boolean).join(' · ') : mq));
    if (z.available) q.push('Zensus 2022: Statistische Ämter des Bundes und der Länder' + (z.license ? ', ' + z.license : ''));
    q.push('Normalherstellungskosten: Anlage 4 ImmoWertV (NHK 2010). Baupreisindex: Statistisches Bundesamt.');
    q.push('Angebotsdaten: aktueller Marktdurchschnitt vergleichbarer Angebote.');
    return q.filter(function (x, i) { return x && q.indexOf(x) === i; });
  }

  /* ── KI-Text: Abschnitt A als Einschätzung (bis drei Absätze), B bis D als ausführliche Einschätzung ── */
  function einschaetzung(md) {
    if (!md) return [];
    var t = String(md).split(/\n#\s/)[0].replace(/^#[^\n]*\n/, '');
    return t.split(/\n\s*\n/).map(function (a) { return a.replace(/\*\*/g, '').replace(/^[-*]\s+/gm, '').trim(); })
      .filter(function (a) { return a && !/^#/.test(a); }).slice(0, 3);
  }
  /** Blöcke {kopf, teile:[{art:'p'|'h4'|'ul', text|punkte}]}; ** bleibt im Text (fett), wie im PDF (mdInline). */
  function ausfuehrlich(md) {
    if (!md) return [];
    var teile = String(md).replace(/\r/g, '').split(/\n(?=#\s)/).slice(1);
    return teile.map(function (blk) {
      var zeilen = blk.split('\n'), kopf = zeilen.shift().replace(/^#+\s*/, '').replace(/^[A-Z]\)\s*/, '');
      var aus = [], liste = [], abs = [];
      var flush = function () { if (liste.length) { aus.push({ art: 'ul', punkte: liste }); liste = []; } };
      var absFlush = function () { if (abs.length) { aus.push({ art: 'p', text: abs.join(' ') }); abs = []; } };
      zeilen.forEach(function (z) {
        var t = z.trim();
        if (!t) { absFlush(); flush(); return; }
        if (/^#{2,}\s/.test(t)) { absFlush(); flush(); aus.push({ art: 'h4', text: t.replace(/^#+\s*/, '') }); return; }
        if (/^[-*•]\s+/.test(t)) { absFlush(); liste.push(t.replace(/^[-*•]\s+/, '')); return; }
        flush(); abs.push(t);
      });
      absFlush(); flush();
      return { kopf: kopf, teile: aus };
    });
  }

  /* ── Alles für einen Bericht (PDF und Ansicht im Connector) ──────────
     opt: { id, erstellt, od (Objektdaten der App), score ({score, name, wort}, der Score der App), zonen (bool),
            karten (bool: Kartengrundlage im Bericht) } */
  function bericht(p, md, opt) {
    opt = opt || {};
    var r = p.ref || {}, c = p.cross_check || {};
    var v = verfahren(p), e = ergebnis(p, v, opt.erstellt), art = objektart(p, opt.od);
    var od = opt.od || {};
    return {
      version: VERSION, id: opt.id != null ? opt.id : null, stufe: e.stufe, stichtag: e.stichtag, stichtagText: datum(e.stichtag),
      kopf: { adresse: r.address || '', gemeinde: r.gemeinde || r.city || '', art: art,
        zeile: art + (istZahl(r.living_area) ? ' · ' + zahl(r.living_area, 0) + ' m² Wohnfläche' : '') + (istZahl(r.build_year) ? ' · Baujahr ' + jahr(r.build_year) : '') + (istZahl(r.plot_area) ? ' · Grundstück ' + zahl(r.plot_area, 0) + ' m²' : ''),
        eyebrow: e.stufe >= 3 ? 'Marktbericht · Wertermittlung mit Herleitung' : 'Marktbericht · Marktpreisindikation, Lage und Markt',
        meta: [[e.stufe >= 3 ? 'Wertermittlungsstichtag' : 'Stichtag', datum(e.stichtag)], ['Grundlage', e.stufe >= 3 ? 'ImmoWertV 2021' : 'Angebotsdaten und amtliche Statistik'], ['Bericht', 'Nr. ' + (opt.id != null ? opt.id : '') + ' · Stufe ' + e.stufe]],
        hinweis: e.stufe >= 3 ? 'Indikative Wertermittlung, kein Gutachten nach § 194 BauGB' : 'Indikative Marktpreiseinschätzung, kein Gutachten nach § 194 BauGB' },
      verfahren: v, ergebnis: e, kacheln: kacheln(p, v, e),
      ergebnisSub: (istZahl(e.wert) && e.wfl ? zahl(Number(e.wert) / e.wfl, 0) + ' €/m² Wohnfläche' : '')
        + (p.sale && istZahl(p.sale.sample_size) ? (e.wfl ? ' · ' : '') + zahl(p.sale.sample_size, 0) + ' Vergleichsangebote' : '') + (v.fuehrend ? '' : ' · ' + v.grund),
      erbbauSub: e.volleigentum != null && e.erbbau ? 'Bei Volleigentum ' + eur(e.volleigentum) + ', Abschlag nach § 50 ImmoWertV ' + eur(e.erbbau.abschlag) + (istZahl(e.erbbau.abschlagPct) ? ' (' + zahl(e.erbbau.abschlagPct, 1) + ' %)' : '') + '. Der Rechenweg steht im Abschnitt Rechenwege.' : '',
      fuehrend: fuehrendKasten(v), zusatz: ergZusatz(p, opt.score || null), spanne: spanne(v.liste, r.purchase_price), balken: balken(v, e.wfl),
      einschaetzung: einschaetzung(md), objekt: objekt(p, od, art), energie: { klasse: energieKlasse(od.ds2_energie || r.eq_energie, od.endenergie || od.energie_kwh || null), kwh: istZahl(od.endenergie || od.energie_kwh) ? Number(od.endenergie || od.energie_kwh) : null,
        angegeben: !!(od.ds2_energie || r.eq_energie) },
      mieten: mieten(p), mietband: mietband(p), lage: lage(p), markt: markt(p), rechenwege: rechenwege(p),
      ausfuehrlich: ausfuehrlich(md), quellen: quellen(p, { zonen: !!opt.zonen, karten: !!opt.karten }),
      hinweiseRechnung: (c.notes || []).slice(),
      zuDiesemBericht: 'Die Wertermittlung folgt der Immobilienwertermittlungsverordnung 2021. Sie ist indikativ und ersetzt kein Verkehrswertgutachten nach § 194 BauGB. Grundlage sind die Angaben zum Objekt, eine Besichtigung hat nicht stattgefunden. Jede Zahl stammt aus einer genannten Quelle oder ist als Annahme gekennzeichnet.'
    };
  }

  wurzel.DpProfiDaten = {
    VERSION: VERSION, bericht: bericht, verfahren: verfahren, ergebnis: ergebnis, kacheln: kacheln, spanne: spanne, balken: balken, fuehrendKasten: fuehrendKasten,
    mieten: mieten, mietband: mietband, ergZusatz: ergZusatz, objekt: objekt, objektart: objektart, lage: lage, markt: markt, rechenwege: rechenwege, staffelZeilen: staffelZeilen,
    quellen: quellen, einschaetzung: einschaetzung, ausfuehrlich: ausfuehrlich, satz: satz, satzTief: satzTief,
    istZahl: istZahl, eur: eur, zahl: zahl, jahr: jahr, datum: datum, klasseAusKwh: klasseAusKwh, energieKlasse: energieKlasse,
    EFFIZIENZ: EFFIZIENZ, VERF_NAME: VERF_NAME, KAT: KAT, OBJART: OBJART
  };
})(typeof window !== 'undefined' ? window : this);
