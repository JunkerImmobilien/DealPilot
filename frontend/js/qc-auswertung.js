'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   qc-auswertung.js · v6090 · DIE AUSWERTUNG DES QUICK-CHECKS, OHNE DOM

   Marcel 04.12.2026 zum Claude-Connector: „Mir fehlt im MCP, wenn wir einen
   Quick-Check machen, die komplette Auswertung, wie wir sie im Quick-Check
   haben … die gesamte hundertprozentige Visualisierung.“

   Bis v6089 stand diese Auswertung nur als Inline-Skript in
   quickcheck-app.html: Mietkette (_qcMietpotenzial), Score-Weg
   (_dpPilotScore), Cashflow-null-Preis (_qcKpCf0), Dafür/Dagegen (renderAI),
   Urteil (_qcUrteil) und die Bewertungskarte (_renderBewertungNeu). Das
   Backend erreicht kein Inline-Skript, ein Nachbau im Connector wäre eine
   zweite Rechnung (CLAUDE.md „Rechenkerne nie duplizieren“). Deshalb liegen
   die Teile JETZT HIER, wörtlich aus quickcheck-app.html herausgelöst, der
   Quick-Check ruft sie auf, und tools/rechenkerne-spiegeln.mjs spiegelt die
   Datei ins Backend-Image (services/mcp/quickcheck.js).

   KEIN DOM, KEIN fetch, KEIN localStorage, KEINE Einstellung. Was der Browser
   bisher aus Feldern, dem Elternfenster oder dem Schnappschuss der
   Marktbewertung las, kommt als Parameter. Gerechnet wird mit den Kernen
   DpQcScore (qc-score-weg.js), DealKpis, DealScore, QcHeuristik und
   DpMietpotenzial, die am selben Fenster hängen.

   bewertung() gibt die Karte als STRUKTUR zurück (Urteil, Prüfsteine,
   Zielkaufpreis, angesetzte Miete, Mietpotenzial, Dafür/Dagegen),
   bewertungHtml() setzt daraus genau das HTML, das der Quick-Check bis v6089
   inline gebaut hat. Der Connector zeigt dieselbe Struktur in seiner Ansicht.
   Prüfer: tools/mcp-quickcheck-pruefen.mjs.
   ═══════════════════════════════════════════════════════════════════════ */
(function (root) {
  if (root.QcAuswertung) return;

  /* Zahl wie im Quick-Check: QcEngine.num, wo es ihn gibt (Punkt = Tausender), sonst Punkt = Dezimal */
  function n(v) {
    var x = (typeof QcEngine !== 'undefined' && QcEngine.num) ? QcEngine.num(v) : parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return (x != null && isFinite(x)) ? x : 0;
  }
  function num(v) {
    if (typeof QcEngine !== 'undefined' && QcEngine.num) return QcEngine.num(v);
    if (v == null || v === '') return null;
    var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    return isFinite(x) ? x : null;
  }
  function r1(x) { return (x == null) ? null : Math.round(x * 10) / 10; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function e0(x) { return Math.round(x).toLocaleString('de-DE') + ' €'; }
  function p1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',') + ' %'; }

  /* ── Kaufnebenkosten wie im Objekt (bis v6089 in window._qcKnkPct) ──────
     Grunderwerbsteuer nach Bundesland (aus der PLZ, sonst Profil-Bundesland bei abgeschalteter Automatik, sonst 6,5 %),
     Notar und Grundbuch aus dem Profil oder nach GNotKG (Darlehen nach der gewählten Beleihung), Makler (Profil oder
     Exposé), Sonstige. Abgewählte Positionen zählen mit 0.
     o = { grestPlz ({rate, name, bundesland} oder null), grestRates, grestNames, profil (function (schluessel)), GN (DealPilotGnotkg),
           kp, ltv ('voll' oder Prozent, Vorgabe '100'), maklerImport (Zeichenkette oder ''), aus ({grest:true, …}) } */
  function knkSaetze(o) {
    o = o || {};
    var IP = typeof o.profil === 'function' ? o.profil : function () { return undefined; };
    var grest = 6.5, notar = 1.0, gb = 0.5, makler = 0, sonst = 0, gnotkg = false;
    if (o.grestPlz && isFinite(o.grestPlz.rate)) grest = Number(o.grestPlz.rate);
    var nm = function (k, d) { var x = parseFloat(IP(k)); return isFinite(x) ? x : d; };
    notar = nm('notar_pct', 1.0); gb = nm('grundbuch_pct', 0.5); makler = nm('maklerkosten', 0); sonst = nm('sonstige_nk_pct', 0);
    /* v3088 · Notar und Grundbuch nach Gebuehrenordnung, wenn die Einstellung an ist. Darlehen nach der gewaehlten Beleihung. */
    var GN = o.GN, kp = Number(o.kp) || 0;
    if (GN && kp > 0 && !(IP('nk_gnotkg') === false)) {
      var _lv = o.ltv == null ? '100' : String(o.ltv);
      var _q = _lv === 'voll' ? 1.1 : (parseFloat(_lv) > 0 ? parseFloat(_lv) / 100 : 1);
      notar = GN.notar(kp, kp * _q).pct; gb = GN.grundbuch(kp, kp * _q).pct; gnotkg = true;
    }
    var grestQ = o.grestPlz ? 'plz' : 'vorgabe', blName = o.grestPlz ? (o.grestPlz.name || o.grestPlz.bundesland || '') : '';
    if (IP('grest_auto') === false) {
      var bl = IP('bundesland');
      if (o.grestRates && bl && isFinite(o.grestRates[bl])) { grest = Number(o.grestRates[bl]); grestQ = 'profil'; blName = (o.grestNames && o.grestNames[bl]) || bl; }
      else { grestQ = 'vorgabe'; blName = ''; }
    }
    /* v5600g · eine aus dem Exposé ausgelesene Provision (auch 0) ersetzt die Vorgabe */
    var maklerQuelle = 'profil';
    var _mis = o.maklerImport == null ? '' : String(o.maklerImport).trim();
    if (_mis !== '') { var _mv = parseFloat(_mis.replace(',', '.')); if (isFinite(_mv) && _mv >= 0 && _mv <= 15) { makler = _mv; maklerQuelle = 'expose'; } }
    var roh = { grest: grest, notar: notar, gb: gb, makler: makler, sonst: sonst };
    var A = o.aus || {};
    var eff = {}; Object.keys(roh).forEach(function (k) { eff[k] = A[k] ? 0 : roh[k]; });
    return { grest: eff.grest, notar: eff.notar, gb: eff.gb, makler: eff.makler, sonst: eff.sonst, roh: roh, aus: A,
      grestQuelle: grestQ, bundesland: blName, maklerQuelle: maklerQuelle, gnotkg: gnotkg,
      summe: Math.round((eff.grest + eff.notar + eff.gb + eff.makler + eff.sonst) * 100) / 100 };
  }

  /* Eigenkapital nach dem Beleihungsknopf (bis v6089 _ekAuto): Darlehen = Beleihung x Kaufpreis, „voll“ = Kaufpreis und Nebenkosten */
  function ekAuto(kp, knkPct, ltv) {
    if (ltv === 'voll') return 0;
    return Math.max(0, Math.round(kp * (1 + knkPct / 100) - kp * Number(ltv) / 100));
  }

  /* ── Mietspiegel-Antwort → Vergleichsmiete (bis v6089 _qcVglAusMs) ── */
  /** v5140 · { qm, mittel, quelle_art, herkunft, genauigkeit } oder null */
  function vglAusMs(ms) {
    if (!ms) return null;
    var w = ms.werte, nz = ms.naeherung;
    if (w && (Number(w.oben) > 0 || Number(w.mittel) > 0)) {
      var o = Number(w.oben) > 0 ? Number(w.oben) : Number(w.mittel);
      return { qm: Math.round(o * 100) / 100, mittel: Number(w.mittel) || null, quelle_art: 'mietspiegel', ziel: ms.ziel_maximum || null,   /* M1a */
        herkunft: 'Mietspiegel der Gemeinde, oberer Spannenwert', genauigkeit: null };
    }
    if (nz && (Number(nz.oben) > 0 || Number(nz.qm) > 0)) {
      var q = Number(nz.oben) > 0 ? Number(nz.oben) : Number(nz.qm);
      /* D4 · R2 · Ersatz der Zensus-Größenklasse ab 180 m² sichtbar machen */
      var _ers = (Array.isArray(nz.hinweise) ? nz.hinweise : []).filter(function (h) { return /als eine Wohnung/.test(String(h)); })[0] || null;
      return { qm: Math.round(q * 100) / 100, mittel: Number(nz.qm) || null, quelle_art: 'dealpilot_naeherung', ziel: ms.ziel_maximum || null,   /* M1a */
        herkunft: (nz.text || 'DealPilot-Näherung') + ', oberer Wert' + (_ers ? '. ' + _ers : ''), genauigkeit: nz.genauigkeit_text || null, ersatz: _ers };
    }
    return null;
  }

  /* Q4 · Modernisierungspunkte für die Miete der Näherung: nur echte Angaben (eigene Punkte, gewählter Zustand,
     Ableitung je Gewerk). mb = DpModernisierung.bestimmen(...) */
  function modPunkte(mb) {
    if (!mb || !(Number(mb.punkte) > 0)) return null;
    return (mb.herkunft === 'eigene' || mb.herkunft === 'zustand' || mb.herkunft === 'abgeleitet') ? Number(mb.punkte) : null;
  }

  /* D3/D4 · Welche Mietspiegel-Anfrage der Quick-Check stellt (ein lesender Abruf je Gemeinde x Baujahr x Fläche x Objektart).
     Gibt { ags, bj, wfl, objart, mod_punkte, einheiten } oder null zurück. */
  function mietspiegelAnfrage(i, o) {
    i = i || {}; o = o || {};
    var _art = String(i.objektart || '');
    var _einh = n(o.einheiten);
    if (!/^(MFH|ZFH|DHH|EFH)$/.test(_art)) _einh = 0;
    var bj = parseInt(i.bj, 10), wflObj = n(i.wfl);
    if (!o.ags || _art === 'Gewerbe' || !(bj > 1000) || !(wflObj > 0)) return null;
    var mp = (Number(o.modP) > 0) ? Math.round(Number(o.modP) * 10) / 10 : 0;
    var eh = (Number(_einh) > 0) ? Math.round(Number(_einh)) : 0;
    return { ags: o.ags, bj: bj, wfl: Math.round(wflObj * 100) / 100, objart: _art, mod_punkte: mp, einheiten: eh };
  }

  /* v7400b · Angebotsmiete, die dem Quick-Check vorliegt: Marktmiete der DealPilot-Marktbewertung (Mitte der Spanne, card.mm),
     sonst die eines Bewertungspartners (avm). EINE Stelle für die Hausebene (mietpotenzial) und die Mietleiter je Wohnung
     (angebotQm, App /marktbericht/mieten-je-wohnung und Connector qcMieten). */
  function marktMonat(o) {
    o = o || {};
    var mm = 0, sp = null;
    try { var _c = o.card; if (_c && _c.mm) { sp = _c.mm; mm = Number(_c.mm.med) || 0; } } catch (e) {}
    if (!(mm > 0)) { try { mm = Number(o.avm && (o.avm.marktmiete || o.avm.marktmieteCold)) || 0; } catch (e) {} }
    return { mm: mm, spanne: sp };
  }
  /* €/m² wie mietpotenzial (Monat / Wohnfläche des Quick-Checks) oder null */
  function angebotQm(o, wfl) {
    var mm = marktMonat(o).mm, w = Number(wfl);
    return (mm > 0 && w > 0) ? mm / w : null;
  }

  /* ── Mietpotenzial (bis v6089 window._qcMietpotenzial) ───────────────
     o = { Km (DpMietpotenzial), kappDaten, ort ({ags} oder {land, ort}), teile ({nkm_grund, nkm_stp, nkm_garage, nkm_kueche,
           nkm_sonst}), card (Schnappschuss der Marktbewertung oder null), avm, abStufen (config mieteAngebotAbschlag.stufen),
           msRoh (Antwort der Mietspiegel-Route oder null), faktorOhne (DpMieteRegel, Vorgabe 1,2) } */
  function mietpotenzial(i, o) {
    o = o || {};
    var Km = o.Km || root.DpMietpotenzial; if (!Km) return null;
    i = i || {};
    var nkm = n(i.nkm), wfl = n(i.wfl);
    if (!(nkm > 0)) return null;
    /* v3670 · WOHNUNGSMIETE OHNE STELLPLATZ, KUECHE, SONSTIGES (Marcel 17.11.2026) */
    var T = o.teile || {};
    var _t = function (k) { var v = i[k]; if (v == null || v === '') v = T[k]; return n(v); };
    var _zt = _t('nkm_stp') + _t('nkm_garage') + _t('nkm_kueche') + _t('nkm_sonst');
    var grund = _t('nkm_grund') > 0 ? Math.min(_t('nkm_grund'), nkm) : (nkm - _zt > 0 ? nkm - _zt : nkm), zusatz = Math.max(0, Math.round((nkm - grund) * 100) / 100);
    var D = o.kappDaten || null;
    var ort = o.ort || {};
    var kapp = Km.kappungAus(D, ort, {});
    var bremse = Km.mietpreisbremseAus(D, ort);
    /* v3081d · Vergleichsgroesse ist die Marktmiete der DealPilot-Bewertung (Mitte der Spanne), sonst die eines
       Bewertungspartners. Eine Wohnung ohne Ist-Miete (die Miete im Feld IST die Marktmiete) gilt als frei. */
    var _mmA = marktMonat(o), mm = _mmA.mm, mmSpanne = _mmA.spanne;
    var leer = !!(mmSpanne && ['low', 'med', 'high'].some(function (x) { return Math.abs(Number(mmSpanne[x] || 0) - grund) < 1; }));   /* v3670: die Wohnung, nicht die Gesamtmiete */
    /* v3356 · Prüfung 13.11.2026 B1: Erstbezug nach dem 01.10.2014 - Bremse gilt nicht (§ 556f BGB) */
    var bjQ = parseInt(i.bj, 10);
    if (bremse && bremse.gilt === true && bjQ >= 2015) bremse = Object.assign({}, bremse, { gilt: false, neubau: true, text: 'Mietpreisbremse gilt hier nicht: Erstbezug nach dem 01.10.2014 (Baujahr ' + bjQ + ', § 556f BGB)' });
    /* v3356 · B5/A7: die Vergleichsmiete ist NICHT die Angebotsmiete - abzüglich des Abschlags nach Marktlage */
    var abS = null;
    try { var ab = o.abStufen; if (ab) { var st = (bremse && bremse.gilt === true && !bremse.neubau) ? 'angespannt' : 'mittel'; abS = { pct: ab[st], stufe: st }; } } catch (e) {}
    var msV = vglAusMs(o.msRoh || null);
    var _msRoh = o.msRoh || null;
    /* D10 · Prüfbericht D9 Befund 2: endet der Mietspiegel vor dem Objekt, wird das gesagt und ein Ersatz als Ersatz benannt */
    var _msEnde = (!msV && _msRoh) ? ((_msRoh.werte && Array.isArray(_msRoh.werte.hinweise) ? _msRoh.werte.hinweise : []).concat(_msRoh.ende ? [_msRoh.ende] : [])
      .filter(function (h) { return /Mietspiegel (endet|beginnt) bei|außerhalb des Mietspiegels/.test(String(h)); })[0] || null) : null;
    var vglA = (!msV && mm > 0 && wfl > 0 && Km.vglAusAngebot) ? Km.vglAusAngebot(mm / wfl, abS) : null;
    var vglQm = msV ? msV.qm : (vglA ? vglA.qm : ((mm > 0 && wfl > 0) ? Math.round(mm / wfl * 100) / 100 : null));
    var zul = leer ? null : Km.zulaessig({ ist: grund, wfl: wfl, vgl_qm: vglQm, kappung_pct: kapp.pct, letzte: null });
    var neu = (mm > 0 && wfl > 0) ? Km.neuvermietung({ markt_qm: mm / wfl, wfl: wfl, vgl_qm: null, bremse: bremse }) : null;
    /* v7400b · Marcel 10.12.2026 (Investor-Regel): Neuvermietung ohne Mietpreisbremse = Marktdurchschnitt nach Abschlag, sobald dem
       Quick-Check eine Angebotsmiete vorliegt (Marktpreisindikation: card.mm, sonst Marktmiete eines Bewertungspartners). DIESELBE
       Rechnung wie marktQmObjekt am Objekt und im Connector (abschlagStufe mit Mietpreisbremse, Kappung 15 %, Einwohnern, dann
       vglAusAngebot). Bis v7400b galt hier nur „mittel“, ohne Mietspiegel sogar der Marktdurchschnitt ohne Abschlag. */
    var _mit = !!(bremse && bremse.gilt === true);
    var mdN = null;
    if (!_mit && mm > 0 && wfl > 0 && Km.abschlagStufe && Km.vglAusAngebot) {
      var _cfgN = (o.abCfg && o.abCfg.stufen) ? o.abCfg : (o.abStufen ? { stufen: o.abStufen } : null);
      var _abN = null;
      try { _abN = _cfgN ? Km.abschlagStufe(_cfgN, { bremse_gilt: bremse ? bremse.gilt : null, kapp_pct: kapp ? kapp.pct : null, ags: ort.ags || null, einwohner: o.einwohner != null ? o.einwohner : null }) : null; } catch (e) { _abN = null; }
      var _vaN = _abN ? Km.vglAusAngebot(mm / wfl, _abN) : null;
      if (_vaN && !_vaN.ohne_abschlag && _vaN.qm > 0) mdN = _vaN;
    }
    var _txtOhne = (bremse && bremse.gilt === false) ? 'Keine Mietpreisbremse' : 'Mietpreisbremse nicht geprüft';
    if (mdN) {
      neu = { qm: mdN.qm, markt_qm: mdN.qm, faktor: null, basis: 'markt_abschlag', markt_roh_qm: Math.round(mdN.markt_qm * 100) / 100, abschlag_pct: mdN.pct, abschlag_stufe: mdN.stufe,
        bremse_gilt: bremse ? bremse.gilt : null, monat: Math.round(mdN.qm * wfl * 100) / 100, jahr: Math.round(mdN.qm * wfl * 12 * 100) / 100,
        text: _txtOhne + ', DealPilot rechnet mit dem aktuellen Marktdurchschnitt abzüglich ' + String(mdN.pct).replace('.', ',') + ' % Abschlag (' + String(mdN.qm.toFixed(2)).replace('.', ',') + ' €/m²)' };
    } else if (msV && wfl > 0) {
      /* v5140 · Investorenlogik wie in der App: mit Mietpreisbremse Vergleichsmiete x 1,10. Ohne Bremse und OHNE Angebotsmiete
         (keine Marktpreisindikation) bleibt als Rückfall die Vergleichsmiete x Faktor der Einstellung (Vorgabe 1,20, DpMieteRegel). */
      var _fo = (o.faktorOhne > 0) ? o.faktorOhne : 1.2;
      var _f = _mit ? 1.1 : _fo, _nq = Math.round(msV.qm * _f * 100) / 100;
      var _txtN = null;
      if (!_mit) {
        var _evm = (msV.ziel && Number(msV.ziel.bestand_zulaessig_qm) > 0) ? Number(msV.ziel.bestand_zulaessig_qm) : (Number(msV.mittel) > 0 ? Number(msV.mittel) : msV.qm);
        _nq = Math.round(_evm * _f * 100) / 100;
        _txtN = _txtOhne + ', DealPilot rechnet mit der Vergleichsmiete der Wohnung × ' + String(_f).replace('.', ',')
          + ', weil keine Angebotsmieten vorliegen. Mit der Marktpreisindikation rechnet DealPilot mit dem Marktdurchschnitt nach Abschlag';
      }
      neu = { qm: _nq, markt_qm: _nq, faktor: _f, basis: _mit ? 'bremse' : 'faktor', bremse_gilt: bremse ? bremse.gilt : null, monat: Math.round(_nq * wfl * 100) / 100, jahr: Math.round(_nq * wfl * 12 * 100) / 100,
        text: _mit ? 'Mietpreisbremse: höchstens Vergleichsmiete plus 10 % (§ 556d BGB)' : _txtN };
    }
    var teile = leer ? null : teileLeerstand(Km, { grund: grund, wfl: wfl, vglQm: vglQm, kapp: kapp, bremse: bremse, neu: neu, W: o.wohnungen || null, leerFlaeche: o.leerFlaeche });
    var aus = { kapp: kapp, bremse: bremse, zul: zul, neu: neu, zusatz: zusatz, grund: grund /* v3670 */, leer: leer, markt_monat: mm, vgl_qm: vglQm,
      /* v3356 · B6: eine „obere Spanne“ nur, wenn sie gemessen ist */
      markt_oben: (mmSpanne && Number(mmSpanne.high) > 0 && Number(mmSpanne.med) > 0 && Math.abs(Number(mmSpanne.high) / Number(mmSpanne.med) - 1.1) > 0.005 ? Number(mmSpanne.high) : null),
      vgl_abschlag: abS, vgl_text: vglA ? ((_msEnde ? 'Ersatz: ' : '') + vglA.text + (_msEnde ? ', ' + String(_msEnde).split('.')[0] : '')) : null,
      vgl_ende: _msEnde,
      grenze_monat: ((msV || mdN) && neu && neu.monat > 0) ? Math.round(neu.monat) : ((vglQm > 0 && wfl > 0) ? Math.round(vglQm * wfl * ((bremse && bremse.gilt === false) ? 1.2 : 1.1)) : null),   /* M1a */
      vgl_quelle: (msV ? msV.quelle_art : (vglQm ? 'marktbewertung' : null)), vgl_herkunft: (msV ? msV.herkunft : null), vgl_genauigkeit: (msV ? msV.genauigkeit : null), vgl_mittel: (msV ? msV.mittel : null),
      nkm_heute: nkm, nkm_3j: (zul && zul.miete_monat > 0 ? zul.miete_monat : grund) + zusatz };
    /* v7330 · nur mit Leerstand: Bestand und Neuvermietung getrennt, Summe in drei Jahren (Zielkaufpreis Stufe 2, Teilscore Potenzial).
       Ohne Leerstand bleibt das Ergebnis unverändert, auch ohne das Feld teile. */
    if (teile) { aus.teile = teile; aus.nkm_3j = Math.round((teile.gesamt.ziel_monat + zusatz) * 100) / 100; }
    return aus;
  }

  /* ── v7330 · Mietpotenzial bei Leerstand getrennt (Marcel 10.12.2026: „ja, aber gerne auch zusammen“) ──
     Bestand: nur die vermietete Fläche. Mit Mieterliste je Wohnung aus der Mietleiter (Kappung, Sperrfrist, Staffel und Index,
     Oberwert), die der Aufrufer fertig hereingibt (p.W, Connector mcp/qcMieten.teileAus, App über /marktbericht/mieten-je-wohnung,
     dieselbe Rechnung). Ohne Mieterliste auf Hausebene (Kern zulaessig) über die vermietete Fläche, wenn die leere Fläche bekannt ist.
     Neuvermietung der leeren Einheiten: Satz aus dem Kern (je Wohnung das Ziel der Mietleiter, sonst der Neuvermietungssatz der
     Mietkette: Bremse ja oder nein, Maximum). Gesamt = heute + Bestand plus + Neuvermietung plus. Ohne Leerstand null. */
  function teileLeerstand(Km, p) {
    var r2 = function (x) { return Math.round(x * 100) / 100; };
    /* Zahlen aus JSON bzw. vom Aufrufer, nie deutsch formatiert (QcEngine.num läse 600.48 als 60048) */
    var z = function (v) { var x = typeof v === 'number' ? v : parseFloat(v); return isFinite(x) ? x : 0; };
    var W = p.W, grund = p.grund, wfl = p.wfl;
    var leerL = W && Array.isArray(W.leer) ? W.leer.filter(function (x) { return x && z(x.wfl_m2) > 0; }) : [];
    var leerFl = W ? leerL.reduce(function (a, x) { return a + z(x.wfl_m2); }, 0) : z(p.leerFlaeche);
    if (!(leerFl > 0) || !(grund > 0)) return null;
    var bestand, leer;
    if (W && W.bestand && z(W.bestand.ist_monat) > 0) {
      var bi = z(W.bestand.ist_monat), bz = z(W.bestand.zulaessig_monat) > 0 ? z(W.bestand.zulaessig_monat) : bi;
      bestand = { quelle: 'wohnungen', ist_monat: r2(bi), zulaessig_monat: r2(bz), plus_monat: r2(Math.max(0, bz - bi)), flaeche_m2: r2(z(W.bestand.flaeche_m2)),
        wohnungen: z(W.bestand.wohnungen) || null };
      var lm = leerL.reduce(function (a, x) { return a + (z(x.monat) || 0); }, 0);
      leer = { quelle: 'wohnungen', flaeche_m2: r2(leerFl), einheiten: leerL.map(function (x) { return { nr: x.nr != null ? String(x.nr) : null, wfl_m2: r2(z(x.wfl_m2)), satz_qm: z(x.satz_qm) > 0 ? r2(z(x.satz_qm)) : null, monat: z(x.monat) > 0 ? r2(z(x.monat)) : null }; }),
        satz_qm: leerFl > 0 && lm > 0 ? r2(lm / leerFl) : null, ziel_monat: r2(lm), bremse_gilt: W.bremse_gilt != null ? W.bremse_gilt : (p.bremse ? p.bremse.gilt : null),
        heute_monat: r2(Math.max(0, grund - bi)) };
    } else {
      if (!(wfl > leerFl)) return null;
      var wflV = wfl - leerFl;
      var zb = Km.zulaessig({ ist: grund, wfl: wflV, vgl_qm: p.vglQm, kappung_pct: p.kapp ? p.kapp.pct : null, letzte: null });
      var zm = zb && zb.miete_monat > 0 ? zb.miete_monat : grund;
      bestand = { quelle: 'haus', ist_monat: r2(grund), zulaessig_monat: r2(zm), plus_monat: r2(Math.max(0, zm - grund)), flaeche_m2: r2(wflV), grund: zb ? zb.grund : null };
      var satz = p.neu && p.neu.qm > 0 ? p.neu.qm : null;
      leer = { quelle: 'haus', flaeche_m2: r2(leerFl), einheiten: [], satz_qm: satz ? r2(satz) : null, ziel_monat: satz ? r2(satz * leerFl) : 0,
        bremse_gilt: p.bremse ? p.bremse.gilt : null, heute_monat: 0 };
    }
    leer.plus_monat = r2(Math.max(0, leer.ziel_monat - leer.heute_monat));
    var ziel = r2(grund + bestand.plus_monat + leer.plus_monat);
    return { bestand: bestand, leer: leer,
      gesamt: { heute_monat: r2(grund), ziel_monat: ziel, plus_monat: r2(ziel - grund), plus_jahr: r2((ziel - grund) * 12), plus_pct: r2((ziel / grund - 1) * 100) },
      alle_neu_monat: W && z(W.alle_neu_monat) > 0 ? r2(z(W.alle_neu_monat)) : null };
  }

  /* ── Score-Weg (bis v6089 window._dpPilotScore) ──────────────────────
     o = { knkPct (Kaufnebenkosten in %), leerPct, mp (mietpotenzial()), marktwert (avm), gewichte (Score-Gewichte des
           Kontos, nur im Backend; der Browser nimmt die eigenen) } */
  function score(i, o) {
    o = o || {}; i = i || {};
    if (!root.DealKpis || !root.DealScore || typeof root.DealScore.computeFromKpis !== 'function') return null;
    var kp = n(i.kp), nkm = n(i.nkm);
    if (!kp || !nkm) return { score: null, label: '–', tier: null, sub: {}, kpi: {} };
    var hgY = n(i.hg) * 12, split = (n(i.hg_split) || 22) / 100, knk = (n(i.knk) || Number(o.knkPct) || 0) / 100;   /* v2254 */
    /* v3075 · Sanierungskosten gehoeren zur Gesamtinvestition (DealKpis gi = kp + nk + san) */
    var san = Math.max(0, n(i.san));
    var gesamt = kp * (1 + knk) + san, ek = n(i.ek), darlehen = Math.max(0, gesamt - ek);
    var mp = o.mp || null;
    /* v3339 · LEERSTAND WIE IM OBJEKT (leerstand_pct aus den Einstellungen) */
    var leerPct = Number(o.leerPct) || 0;
    var mw = Number(o.marktwert) || 0;
    /* v4720 · Die Abbildung Objekt -> DealKpis -> DealScore.computeFromKpis steht an EINER Stelle (js/qc-score-weg.js) */
    var W = (root.DpQcScore && root.DpQcScore.rechne) ? root.DpQcScore.rechne({ kp: kp, nk: kp * knk, san: san, nkm: nkm, ze: 0,
      leerstand_pct: leerPct, bwk_ul: hgY * (1 - split), bwk_nul: hgY * split, d1: darlehen, zins: (n(i.zins) || 3.8), tilg: (n(i.tilg) || 1.5), ek: ek,
      marktwert: mw,
      /* v7330 · bei Leerstand die getrennte Rechnung: Bestand zulässig plus Neuvermietung der leeren Einheiten, gemessen an der Miete heute */
      miet_potenzial_pct: (mp && mp.teile) ? mp.teile.gesamt.plus_pct
        : (mp && mp.zul && mp.zul.grund && mp.zul.grund !== 'keine_miete' && mp.zul.grund !== 'vertrag') ? mp.zul.plus_pct : null,
      zustand: (i.zustand || null), gewichte: o.gewichte || null }) : null;
    if (!W) return null;
    var k = W.k, r = W.r;
    var sub = {}; (r.breakdown || []).forEach(function (c) { sub[c.key] = (c.score != null) ? Math.round(c.score) : null; });
    var bwkPct = (k.nkm_j > 0) ? (k.bwk / k.nkm_j * 100) : null;
    return { score: r.score, label: r.label, tier: r.color, sub: sub, deckel: (r.deckel || null), interpretation: (r.interpretation || ''),   /* v3075 */
      breakdown: r.breakdown || [],
      kpi: { san: san, mietpot: mp,   /* v3075 */
        bmr: r1(k.bmy), nmr: r1(k.nmy), ekr: r1(k.ekr), cfMon: Math.round(k.cf_m),
        dscr: (k.dscr != null && darlehen > 0) ? Math.round(k.dscr * 100) / 100 : null, ltvPct: Math.round(k.ltv),   /* ft-1205: Barkauf ohne DSCR */
        bwkPctOfNkm: (bwkPct != null) ? Math.round(bwkPct) : null,
        gesamt: Math.round(gesamt), ekValue: Math.round(ek || 0),
        darlehen: Math.round(darlehen), knkPct: Math.round(knk * 1000) / 10,
        wpDiff: (mw > 0) ? Math.round(mw - kp) : null, ltvBasis: 'kaufpreis',
        hgY: Math.round(hgY), nulY: Math.round(hgY * split), ulY: Math.round(hgY * (1 - split)),
        leerPct: leerPct, leerY: Math.round(k.nkm_j * leerPct / 100),   /* v3339 */
        ltvKpPct: Math.round(darlehen / kp * 1000) / 10 },
      /* v6090 · Rohwerte von DealKpis.compute fuer den Connector (Kapitaldienst, Jahreswerte); der Quick-Check liest sie nicht */
      kern: { rate_j: k.rate_j, zins_j: k.zins_j, tilg_j: k.tilg_j, cf_m: k.cf_m, nkm_j: k.nkm_j, bwk: k.bwk, bwk_ul: k.bwk_ul, bwk_nul: k.bwk_nul, leer_j: k.leer_j, gi: k.gi, nk: kp * knk, fak: k.fak } };
  }

  /* ── Kaufpreis für Cashflow null (bis v6089 window._qcKpCf0), Suche über die echte Rechnung ──
     o = { score: function (j) -> score(), knkBei: function (x) -> Anteil (0,118), ekBei: function (x, knk) -> Eigenkapital
           oder null (EK bleibt stehen), zinsBei: function (x, j, knk) -> Zins oder null } */
  function kpCf0(i, o) {
    o = o || {}; i = i || {};
    var kp = n(i.kp);
    if (!(kp > 0) || typeof o.score !== 'function') return null;
    var basis = o.score(i);
    if (!basis || !basis.kpi || !(basis.kpi.cfMon < 0)) return null;
    function cfBei(x) {
      var knk = o.knkBei ? o.knkBei(x) : (n(i.knk) / 100);
      var j = {}; for (var key in i) j[key] = i[key];
      j.kp = String(Math.round(x)); j.knk = String(Math.round(knk * 100000) / 1000).replace('.', ',');
      if (o.ekBei) { var e = o.ekBei(x, knk); if (e != null) j.ek = String(e); }
      if (o.zinsBei) { var z = o.zinsBei(x, j, knk); if (z != null) j.zins = z; }
      var r = o.score(j);
      return (r && r.kpi) ? r.kpi.cfMon : null;
    }
    var lo = 0, hi = kp;
    var cLo = cfBei(1000); if (cLo == null || cLo < 0) return null;
    lo = 1000;
    for (var it = 0; it < 40 && hi - lo > 1; it++) {
      var mid = (lo + hi) / 2, c = cfBei(mid);
      if (c == null) return null;
      if (c >= 0) lo = mid; else hi = mid;
    }
    return Math.floor(lo);
  }

  /* ── Dafür und dagegen (bis v6089 renderAI) ──────────────────────────
     o = { S (Schwellen wie schwellen.js get()), zielBmr (Ziel der Lageklasse oder null), lageklasse,
           mitte ({pros, cons} der Bewertungspartner, nur im Browser), card (Schnappschuss der Marktbewertung) } */
  function prosCons(k, o) {
    o = o || {}; k = k || {};
    var pros = [], cons = [];
    var Q = root.QcHeuristik;
    var _p1 = function (x) { return (Math.round(x * 10) / 10).toFixed(1).replace('.', ',') + ' %'; };
    var _cfT = function (x) { return (x > 0 ? '+' : '') + Math.round(x).toLocaleString('de-DE') + ' €/Mo'; };
    var _zuB = null;
    try {
      var _zb = (o.zielBmr != null && o.lageklasse) ? o.zielBmr : null;
      if (_zb != null && Q && Q.zielUrteil) _zuB = Q.zielUrteil(k.bmr, _zb, o.lageklasse);
    } catch (_e) { _zuB = null; }
    if (_zuB) {
      var _zt = 'Bruttomietrendite <strong>' + _p1(k.bmr) + '</strong> ' + _zuB.wort + ' (' + _zuB.ziel.toFixed(2).replace(/0$/, '').replace(/\.$/, '').replace('.', ',') + ' %' + (_zuB.klasse ? ' für die ' + _zuB.klasse + '-Lage' : '') + ')';
      if (_zuB.ampel === 'gruen') pros.push(_zt); else cons.push(_zt);
    }
    else if (k.bmr >= 5)   pros.push('Bruttomietrendite <strong>' + _p1(k.bmr) + '</strong> — gut (ab 5 %)');
    else if (k.bmr >= 4)   pros.push('Bruttomietrendite <strong>' + _p1(k.bmr) + '</strong> — solide (4 bis 5 %)');
    else                   cons.push('Bruttomietrendite <strong>' + _p1(k.bmr) + '</strong> unter 4 % — Verhandlungsbedarf');
    if (k.nmr >= 3)        pros.push('Nettomietrendite <strong>' + _p1(k.nmr) + '</strong> — gut (ab 3 %)');
    else                   cons.push('Nettomietrendite <strong>' + _p1(k.nmr) + '</strong> zu niedrig (unter 3 %)');
    /* v2240 · Alle Ampeln: DSCR, LTV und Cashflow gegen die persoenlichen Mindest-Schwellen */
    var _S = o.S || { dscrGruen: 1.2, dscrGelb: 1.0, ltvGruen: 90, ltvRot: 100, cfMin: 0, cfGruen: 0, cfGelb: 0 };
    var _cfS = (_S.cfGruen > 0 ? '+' : '') + Math.round(_S.cfGruen).toLocaleString('de-DE');
    if (k.cfMon >= _S.cfGruen + 100) pros.push('Cashflow <strong>' + _cfT(k.cfMon) + '</strong> ist solide positiv');
    else if (k.cfMon >= _S.cfGruen)  pros.push(_S.cfGruen === 0 ? (k.cfMon > 0 ? 'Cashflow knapp positiv (' + _cfT(k.cfMon) + ')' : 'Cashflow ausgeglichen (0 €/Mo)') : 'Cashflow ' + _cfT(k.cfMon) + ' erreicht dein Minimum (' + _cfS + ' €)');
    else if (k.cfMon >= 0)           cons.push('Cashflow <strong>' + _cfT(k.cfMon) + '</strong> unter deinem Minimum (' + _cfS + ' €)');
    else                             cons.push('Cashflow <strong>' + _cfT(k.cfMon) + '</strong> — Zuzahlung nötig');
    if (k.dscr != null) {
      if (k.dscr >= _S.dscrGruen)     pros.push('DSCR <strong>' + k.dscr.toString().replace('.', ',') + '</strong> — Bank-tauglich');
      else if (k.dscr >= _S.dscrGelb) cons.push('DSCR <strong>' + k.dscr.toString().replace('.', ',') + '</strong> grenzwertig für die Bank');
      else                            cons.push('DSCR <strong>' + k.dscr.toString().replace('.', ',') + '</strong> kritisch — Finanzierung schwierig');
    }
    /* qc-v2450: der LTV steht auf Kaufpreis + Nebenkosten (wie die Knoepfe) */
    var _lg = String(Math.round(_S.ltvGruen * 10) / 10).replace('.', ',');
    if (k.ltvPct <= _S.ltvGruen)     pros.push('Beleihung <strong>' + k.ltvPct + ' %</strong> im Rahmen deines Maximal-LTV (' + _lg + ' %)');
    else if (k.ltvPct <= _S.ltvRot)  cons.push('Beleihung <strong>' + k.ltvPct + ' %</strong> über deinem Maximal-LTV (' + _lg + ' %)');
    else                             cons.push('Beleihung <strong>' + k.ltvPct + ' %</strong> — mehr als Kaufpreis und Nebenkosten finanziert');
    if (k.bwkPctOfNkm <= 25) pros.push('Bewirtschaftung <strong>' + k.bwkPctOfNkm + ' %</strong> der Nettokaltmiete — schlank');
    else if (k.bwkPctOfNkm > 35) cons.push('Bewirtschaftung <strong>' + k.bwkPctOfNkm + ' %</strong> der Nettokaltmiete — hoch (üblich 18 bis 35 %)');

    /* Bewertungspartner (nur im Browser): an derselben Stelle wie bisher */
    if (o.mitte) { (o.mitte.pros || []).forEach(function (x) { pros.push(x); }); (o.mitte.cons || []).forEach(function (x) { cons.push(x); }); }

    /* v2192 · Die eigenen Tabellen aus dem Schnappschuss der DealPilot-Marktbewertung */
    try {
      var _c = o.card || null;
      if (_c) {
        var _de = function (x, nn) { return Number(x).toFixed(nn).replace('.', ','); };
        var zs = _c.zensus;
        if (zs && zs.leer != null) {
          var wo = zs.ebene + (zs.name ? ' ' + zs.name : '');
          if (zs.leer >= 7)        cons.push('Leerstand <strong>' + _de(zs.leer, 1) + ' %</strong> (Zensus 2022, ' + wo + '), über dem Bundesschnitt');
          else if (zs.leer <= 2.5) pros.push('Leerstand nur <strong>' + _de(zs.leer, 1) + ' %</strong> (Zensus 2022, ' + wo + ') — angespannter Mietmarkt');
        }
        if (_c.macroRaw != null && _c.makroGemessen) {
          var m10 = _de(_c.macroRaw / 10, 1);
          if (_c.macroRaw >= 60)      pros.push('Makrolage <strong>' + m10 + '/10</strong> aus amtlichen Kreisdaten (' + _c.makroGemessen + ' von 4 Kennzahlen)');
          else if (_c.macroRaw < 45)  cons.push('Makrolage <strong>' + m10 + '/10</strong> aus amtlichen Kreisdaten (' + _c.makroGemessen + ' von 4 Kennzahlen) — schwache Region');
        }
      }
    } catch (e) { /* ohne Schnappschuss keine Zusatzzeilen */ }
    return { pros: pros, cons: cons };
  }

  /* ── Daten für das Urteil (bis v6089 in _qcUrteil) ──
     o = { mw, mwGrund (bereinigter Marktwert, nur mit Bewertung), zielBmr, kpCf0 } */
  function urteilDaten(sc, i, k, o) {
    o = o || {}; i = i || {}; k = k || {};
    return {
      score: sc.score, kp: num(i.kp) || 0, nkm: num(i.nkm) || 0,
      bmr: num(k.bmr) || 0, nmr: num(k.nmr) || 0,
      ekr: num(k.ekr) || 0, cfMon: num(k.cfMon) || 0,
      dscr: num(k.dscr) || 0, ltv: num(k.ltvPct) || 0,
      bewirtPctNkm: num(k.bwkPctOfNkm) || 0,
      marktwert: o.mw != null ? o.mw : null, marktwert_grund: o.mwGrund || null,
      /* mw-spanne-1 · welche Stelle der Spanne der Marktwert ist ('low' | 'mid' | 'high', ohne Angabe null = Mitte) */
      marktwert_stelle: (o.mwStelle === 'low' || o.mwStelle === 'high') ? o.mwStelle : null,
      /* marktvergleich-1 · Verkehrswert des Objekts (Stufe 3, Gutachten, Bank), wo der Aufrufer ihn hat. Ohne: Durchschnitt der Gegend */
      verkehrswert: num(o.vw) > 0 ? num(o.vw) : null,
      verkehrswert_art: (o.vwArt === 'gutachten' || o.vwArt === 'bank') ? o.vwArt : (num(o.vw) > 0 ? 'indikativ' : null),
      durchschnitt_qm: num(o.mwQm) > 0 ? num(o.mwQm) : ((o.mw != null && num(i.wfl) > 0) ? Math.round(num(o.mw) / num(i.wfl)) : null),
      teilnoten: (sc.sub && ('potenzial' in sc.sub || 'risiko' in sc.sub)) ? sc.sub : null,
      objektart: i.objektart || null,
      san: Math.max(0, num(i.san) || 0),
      /* v1956 · die Zielrendite der gewaehlten Lageklasse, vom Aufrufer gelesen */
      zielBmr: o.zielBmr != null ? o.zielBmr : null,
      lageklasse: (i.lageklasse || null),
      annuitaetPct: (num(i.zins) || 0) + (num(i.tilg) || 0),
      darlehen: num(k.darlehen) || 0,
      kpCf0: o.kpCf0 != null ? o.kpCf0 : null
    };
  }

  /* ── Das Urteil in den Worten des Quick-Checks (bis v6089 _qcUrteil) ── */
  function urteil(daten, cons) {
    var Q = root.QcHeuristik;
    var kp = daten && daten.kp;
    if (!(Q && Q.empfehlung) || !kp) {
      return { ton: 'warn', zeichen: '⚖️', verdict: null,
        ueberschrift: 'Bewertung nicht verfügbar',
        ueberschrift_kurz: 'nicht verfügbar',
        rat: 'Die Bewertung ist gerade nicht ladbar (js/qc-heuristik.js) oder es '
           + 'fehlt der Kaufpreis. Die Kennzahlen oben stimmen.',
        schluss: '' };
    }
    var e = Q.empfehlung(daten, function (s) { return '<strong>' + s + '</strong>'; });
    /* Handlung statt Note — Begruendung im Block darueber. */
    var WORTE = {
      KAUFEN:     { ton: '',     zeichen: '💚', kopf: 'Starker Kauf. Empfehlenswert', kurz: 'sachlich gerechtfertigt' },
      VERHANDELN: { ton: 'warn', zeichen: '⚖️', kopf: 'Kauf möglich. Verhandeln nötig', kurz: 'vertretbar, wenn der Preis nachgibt' },
      PRUEFEN:    { ton: 'warn', zeichen: '🔍', kopf: 'Kauf möglich. Genauer prüfen', kurz: 'vertretbar, aber noch nicht geprüft' },
      KRITISCH:   { ton: 'bad',  zeichen: '⚠️', kopf: 'Nur mit Nachbesserung tragfähig', kurz: 'so noch nicht tragfähig' },
      PASS:       { ton: 'bad',  zeichen: '🔴', kopf: 'Finger weg. Weitersuchen', kurz: 'nicht empfehlenswert' },
      /* v2226 · die Lage kippt das Urteil, nicht den Score (qc-heuristik) */
      'NICHT KAUFEN': { ton: 'bad', zeichen: '📍',
        kopf: 'Nicht kaufen. Rendite unter deinem Ziel für die ' + ((e.lage && e.lage.klasse) || '') + '-Lage',
        kurz: 'gemessen an deiner Lage-Vorgabe zu teuer' }
    };
    var w = WORTE[e.verdict] || WORTE.PRUEFEN;
    /* v7160 · Marcel 09.12.2026: „Objekt passt. Finanzierung prüfen“ stand neben KRITISCH (Score 25). Urteil und Score-Stufe
       dürfen sich nie widersprechen: der Finanzierungsfall (v3081) heißt nicht mehr „passt“, Ton aus der Stufe
       (Kritisch unter 35 rot, Schwach gelb, Schwellen wie js/score-tiers.js). Die Rechnung und das Eigenkapital bleiben. */
    if (e.finanzierung) {
      var _krit = !(num(daten.score) >= 35);
      w = { ton: _krit ? 'bad' : 'warn', zeichen: _krit ? '⚠️' : '🔍', kopf: 'Finanzierung trägt nicht. Mit mehr Eigenkapital prüfen',
        kurz: 'Lage und Preis stimmen, die Finanzierung nicht' };
    }
    var argumente = (cons && cons.length)
      ? cons.slice(0, 2).map(function (c) { return c.replace(/<strong>/g, '„').replace(/<\/strong>/g, '“'); }).join(' · ')
      : '';
    var kopf = w.kopf;
    if (e.wert && e.wert.pct > 0 && e.wert.vergleich) {
      var neg = (e.verdict === 'NICHT KAUFEN' || e.verdict === 'KRITISCH' || e.verdict === 'PASS');
      /* marktvergleich-1 · Marcel 07.12.2026: gegen den Verkehrswert des Objekts, sonst ausdrücklich „unter dem Durchschnitt der
         Gegend“ (mit der Stelle der Spanne, mw-spanne-1), nie „unter Marktwert“. Prozent auf die Vergleichszahl. */
      kopf += (neg ? ' · trotz ' : ' · ') + e.wert.vergleich.kurz;
    }
    return {
      ton: w.ton, zeichen: w.zeichen, verdict: e.verdict,
      ueberschrift: kopf, ueberschrift_kurz: w.kurz,
      rat: e.text + (argumente && (e.verdict === 'VERHANDELN' || e.verdict === 'KRITISCH')
        ? ' Argumente für das Gespräch: ' + argumente + '.' : ''),
      ziel_kp: e.ziel_kp,
      marktwert: daten.marktwert,
      vergleich: e.vergleich || null,   /* marktvergleich-1 */
      kern: e
    };
  }

  /* ── Die Bewertungskarte als Struktur (bis v6089 _renderBewertungNeu) ──
     o = { D (urteilDaten), span (card.mw der Marktbewertung oder null), modernisierung (DpModernisierung.bestimmen(...) oder
           null, wenn kein Zustand und keine Ableitung je Gewerk vorliegt: dann entfällt die Zeile, qc-fix-1), rnd (card.rnd),
           zielBmr (Ziel der Lageklasse), S (Schwellen), mp (mietpotenzial()) } */
  /* v7400b · Satz zur Neuvermietung nach Marcels Investor-Regel: Marktdurchschnitt nach Abschlag, wo eine Angebotsmiete vorliegt.
     Den Faktor nennt er nur als Rückfall und sagt warum. Bis v7400b stand hier immer „Die Grenze liegt bei rund 120 %“. */
  function neuSatz(mp, betrag) {
    var nb = mp && mp.neu ? mp.neu.basis : null;
    if (nb === 'markt_abschlag') return 'DealPilot rechnet bei Neuvermietung mit dem aktuellen Marktdurchschnitt nach Abschlag (' + String(mp.neu.abschlag_pct).replace('.', ',') + ' %), also etwa ' + betrag + '.';
    if (nb === 'faktor') return 'DealPilot rechnet bei Neuvermietung mit der Vergleichsmiete × ' + String(mp.neu.faktor).replace('.', ',') + ', also etwa ' + betrag + ', weil keine Angebotsmieten vorliegen.';
    return 'DealPilot rechnet bei Neuvermietung mit rund 120 % der ortsüblichen Miete, also etwa ' + betrag + ', weil kein Marktdurchschnitt nach Abschlag vorliegt.';
  }
  function bewertung(sc, inputs, u, pros, cons, o) {
    o = o || {}; inputs = inputs || {};
    var Q = root.QcHeuristik;
    var k = sc.kpi || {}, D = o.D || {}, e = (u && u.kern) || {};
    var kp = num(inputs.kp) || 0, nkm = num(inputs.nkm) || 0, wfl = num(inputs.wfl) || 0;
    var B = { score: sc.score, label: sc.label || '', ton: u && u.ton === 'bad' ? 'bad' : u && u.ton === 'warn' ? 'warn' : '',
      ueberschrift: u ? String(u.ueberschrift || '').replace(/ — /g, ', ') : '', rat: u ? String(u.rat || '').replace(/ — /g, ', ') : '',
      verdict: u ? u.verdict || null : null, lageklasse: inputs.lageklasse || '', zielT: '', pruefsteine: [], ziel: null, miete: null, potenzial: null,
      dafuer: [], dagegen: [] };
    var lk = B.lageklasse;
    if (o.zielBmr != null && lk) B.zielT = 'Ziel ' + String(o.zielBmr).replace('.', ',') + ' % brutto';
    var pz = function (art, ton, titel, text, wert, unter, extra, mehr) { B.pruefsteine.push({ art: art, ton: ton, titel: titel, text: text, wert: wert, unter: unter || '', extra: extra || '', mehr: mehr || null }); };

    /* 2 · Prüfsteine */
    var span = o.span || null;
    if (span && span.low > 0 && span.high > 0 && kp > 0) {
      var ab = Math.round((kp / span.med - 1) * 100);
      var unter = kp < span.low, ueber = kp > span.high;
      var lo = Math.min(span.low, kp), hi = Math.max(span.high, kp), br = hi - lo || 1, pos = function (x) { return Math.max(0, Math.min(100, Math.round((x - lo) / br * 1000) / 10)); };
      var balken = '<span class="qcb-sp" role="img" aria-label="Kaufpreis ' + e0(kp) + ', Marktspanne ' + e0(span.low) + ' bis ' + e0(span.high) + '">'
        + '<span class="qcb-sp-b" style="left:' + pos(span.low) + '%;right:' + (100 - pos(span.high)) + '%"></span><span class="qcb-sp-m" style="left:' + pos(span.med) + '%"></span>'
        + '<span class="qcb-sp-k ' + (ueber ? 'bad' : 'ok') + '" style="left:' + pos(kp) + '%"></span></span>'
        + '<span class="qcb-sp-z"><span>' + e0(span.low) + '</span><span>Mitte ' + e0(span.med) + '</span><span>' + e0(span.high) + '</span></span>';
      pz('preis', ueber ? 'bad' : 'ok', ueber ? 'Preis über der Marktspanne' : unter ? 'Preis unter der Marktspanne' : 'Preis in der Marktspanne',
        (wfl > 0 ? e0(kp / wfl) + '/m² · ' : '') + 'Spanne der DealPilot-Marktbewertung'
        + (!unter && !ueber ? '. Innerhalb der Spanne kein belastbarer Vor- oder Nachteil.' : '.'),
        e0(kp), (ab >= 0 ? '+' : '') + ab + ' % zur Mitte', balken);
      B.pruefsteine[B.pruefsteine.length - 1].spanne = { unten: span.low, mitte: span.med, oben: span.high, kaufpreis: kp,
        pos_unten: pos(span.low), pos_mitte: pos(span.med), pos_oben: pos(span.high), pos_kaufpreis: pos(kp), ueber: ueber, unter: unter };
    } else if (u && u.marktwert > 0 && kp > 0) {
      var ab2 = Math.round((kp / u.marktwert - 1) * 100);
      /* marktvergleich-1 · der Marktwert hier ist der Durchschnitt der Gegend (Marktbewertung aus Angeboten), so heißt er auch */
      pz('preis', ab2 > 5 ? 'bad' : 'ok', ab2 > 5 ? 'Preis über dem Durchschnitt der Gegend' : 'Preis im Rahmen des Durchschnitts der Gegend', 'Durchschnitt der Gegend ' + e0(u.marktwert), e0(kp), (ab2 >= 0 ? '+' : '') + ab2 + ' %');
    } else {
      pz('preis', '', 'Preis ohne Marktvergleich', 'Für den Vergleich oben die DealPilot-Marktbewertung abrufen.', kp ? e0(kp) : '–', '');
    }
    /* v3660 · Zustand stuetzt die Restnutzungsdauer (Anlage 2) der Marktbewertung. qc-fix-1: ohne Zustand und ohne
       Ableitung je Gewerk entfällt die Zeile (o.modernisierung = null). */
    var mb = o.modernisierung || null;
    if (mb) {
      var rnd = o.rnd || null;
      var bez = mb.herkunft === 'zustand' ? 'Abgeschätzt aus Zustand „' + mb.zustand + '“: ' + mb.grad
        : mb.herkunft === 'abgeleitet' ? 'Aus den Bildern abgeleitet: ' + mb.grad
        : mb.herkunft === 'jung' ? 'Gebäude jünger als 30 Jahre: ' + mb.grad
        : 'Angenommen, da kein Zustand angegeben: ' + mb.grad + (mb.herkunft === 'rueckfall_energie' ? ' (nach Energieklasse)' : '');
      var ann = mb.annahme_satz ? mb.annahme_satz.replace(/ ?Den Zustand kannst du je Gewerk einstellen\.$/, '') : '';
      pz('zustand', '', rnd && rnd.jahre != null ? 'Restnutzungsdauer ' + String(rnd.jahre).replace('.', ',') + ' Jahre' : 'Zustand und Modernisierung',
        esc('Je mehr modernisiert ist, desto länger hält das Haus wirtschaftlich. Das fließt in Wert und Miete ein. ' + bez + '. Genauer mit dem Feld Zustand oben oder je Gewerk im Objekt.'),
        String(mb.punkte).replace('.', ',') + ' von 20', 'Modernisierungspunkte',
        ann ? '<details class="qcb-mehr"><summary>Annahme je Gewerk</summary>' + esc(ann) + '</details>' : '', ann || null);
      B.pruefsteine[B.pruefsteine.length - 1].punkte = mb.punkte;
      B.pruefsteine[B.pruefsteine.length - 1].grad = mb.grad;
    }
    var bmr = num(k.bmr) || 0, kpf = nkm > 0 ? kp / (nkm * 12) : null;
    var lageE = e.lage || null;
    if (lageE) pz('rendite', lageE.passt ? 'ok' : 'bad', lageE.passt ? 'Rendite erfüllt das Ziel der ' + lageE.klasse + '-Lage' : 'Rendite unter dem Ziel der ' + lageE.klasse + '-Lage',
      'Bruttorendite · Ziel ' + String(lageE.ziel).replace('.', ',') + ' %' + (kpf ? ' · Kaufpreisfaktor ' + kpf.toFixed(1).replace('.', ',') : '')
      + (lageE.passt ? '' : '. Die Lageklasse ist deine Grenze, der Deal kann trotzdem gut sein (siehe Urteil).'),
      p1(bmr), 'Ziel ' + String(lageE.ziel).replace('.', ',') + ' %');
    else pz('rendite', bmr >= 5 ? 'ok' : bmr >= 4 ? 'mid' : 'bad', 'Bruttorendite', 'ohne Lageklasse an der festen Skala (ab 5 % gut)' + (kpf ? ' · Kaufpreisfaktor ' + kpf.toFixed(1).replace('.', ',') : ''), p1(bmr), '');
    var cf = num(k.cfMon) || 0, dscr = num(k.dscr) || 0, Sw = o.S || { cfGruen: 0, dscrGruen: 1.2 };
    var fin = e.finanzierung || null;
    var finTon = (cf >= Sw.cfGruen && (!dscr || dscr >= Sw.dscrGruen)) ? 'ok' : cf < 0 ? 'bad' : 'mid';
    var finT = (k.ltvPct != null ? k.ltvPct + ' % finanziert' : 'Finanzierung') + ' · ' + esc(String(inputs.zins || '–')) + ' % Zins · ' + esc(String(inputs.tilg || '–')) + ' % Tilgung' + (dscr ? ' · DSCR ' + dscr.toFixed(2).replace('.', ',') : '')
      + (fin && fin.ek_mehr ? '. Mit rund ' + e0(fin.ek_mehr) + ' mehr Eigenkapital läge der Cashflow bei null.' : '');
    pz('finanzierung', finTon, finTon === 'ok' ? 'Finanzierung trägt sich' : finTon === 'bad' ? 'Finanzierung trägt sich nicht' : 'Finanzierung knapp', finT, (cf > 0 ? '+' : '') + e0(cf), 'pro Monat');

    /* 3 · Zielkaufpreis mit der Grenze, die greift */
    try {
      var T = (Q && Q.zielKaufpreisTeile) ? Q.zielKaufpreisTeile(D) : null;
      if (T && kp > 0) {
        var karten = [];
        var zk = function (lbl, v, art, satz) { if (v == null) return; var vr = v >= kp ? kp : Math.floor(v / 1000) * 1000;
          karten.push({ art: art, lbl: lbl, betrag: v >= kp ? v : vr, wert: e0(v >= kp ? v : vr), greift: T.greift === art,
            unter: (v >= kp ? 'kein Nachlass nötig' : 'Nachlass ' + e0(kp - vr) + ' (' + Math.round((1 - vr / kp) * 100) + ' %)') + (T.greift === art ? ', diese Grenze greift' : '') + (satz ? ' · ' + satz : '') }); };
        var zr = D.zielBmr != null ? String(D.zielBmr).replace('.', ',') + ' %' : '6 %';
        zk('Rendite-Ziel ' + (lk ? lk + '-Lage' : '(ohne Lageklasse)'), T.rendite, 'rendite', zr + ' brutto');
        zk('Cashflow null vor Steuern · deine Finanzierung', T.cashflow, 'cashflow', '');
        if (T.markt != null) zk('Marktwert', T.markt, 'markt', '');
        B.ziel = { titel: 'Zielkaufpreis · was der Preis sein müsste', karten: karten, greift: T.greift || null, zweite: zweiteStufe(sc, inputs, D, kp, T.greift),
          fuss: 'Verhandlungsrahmen, kein Wert.' + (T.greift === 'cashflow' ? ' Den Preis bremst die Finanzierung, nicht die Lage, mehr Eigenkapital oder ein günstigerer Zins verschieben ihn.' : '') };
      }
    } catch (_) {}

    /* 4 · Miete: Ansatz, Herkunft und Potenzial (v3081d: nur eigene Werte, keine Eingabefelder) */
    if (nkm > 0) {
      var mp = o.mp || null;
      var link = function (t, url) { return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(t) + '</a>' : esc(t); };
      var qm = function (x) { return (x / (wfl || 1)).toFixed(2).replace('.', ',') + ' €/m²'; };
      var leer = !!(mp && mp.leer);
      var wohn = (mp && mp.grund > 0) ? mp.grund : nkm, zus = (mp && mp.zusatz > 0) ? mp.zusatz : 0;
      var q = [];
      if (mp && mp.bremse) q.push(mp.bremse.gilt === true
        ? 'Mietpreisbremse gilt, ' + link(mp.bremse.verordnung || 'Landesverordnung', mp.bremse.url) + ': bei Neuvermietung höchstens ortsübliche Vergleichsmiete + 10 % (§ 556d BGB); im Quick-Check ist die Vergleichsmiete aus der Marktmiete geschätzt, vor Vertragsschluss mit dem Mietspiegel prüfen'
        : mp.bremse.gilt === false ? (mp.bremse.neubau ? esc(mp.bremse.text) : 'keine Mietpreisbremse, die Gemeinde steht nicht in der ' + link(mp.bremse.verordnung || 'Landesverordnung', mp.bremse.url))
        : esc(mp.bremse.text || ''));
      if (mp && mp.kapp) q.push('Kappungsgrenze ' + mp.kapp.pct + ' % in drei Jahren (' + (mp.kapp.herkunft === 'verordnung' ? link(mp.kapp.verordnung || 'Landesverordnung', mp.kapp.url) : 'gesetzlich, § 558 Abs. 3 Satz 1 BGB') + ')'
        + (zus > 0 ? '. Gerechnet auf die Wohnungsmiete. Sind Wohnung und Stellplatz in einem Vertrag vereinbart, gilt die Kappungsgrenze für die Gesamtmiete' : ''));
      var kopfT, pot = '';
      if (leer) {
        kopfT = 'Keine Miete angegeben, angesetzt ist die Marktmiete der DealPilot-Bewertung.';
      } else {
        kopfT = (mp && mp.markt_monat > 0)
          ? 'Deine Ist-Miete, abgeglichen mit der Marktmiete der DealPilot-Bewertung (' + e0(mp.markt_monat) + ', ' + qm(mp.markt_monat) + ')' + (mp.vgl_abschlag && mp.vgl_qm > 0 ? '. Die ortsübliche Vergleichsmiete ist daraus geschätzt, abzüglich ' + mp.vgl_abschlag.pct + ' % (' + String(mp.vgl_qm.toFixed(2)).replace('.', ',') + ' €/m², nicht amtlich).' : ' als Annahme für die ortsübliche Miete.')
          : 'Deine Ist-Miete.';
        if (!(mp && mp.markt_monat > 0)) pot = span
          ? 'Die DealPilot-Marktbewertung fand für diese Adresse keine Vergleichsmieten, ein Abgleich und ein Mietpotenzial sind deshalb nicht möglich. Mietspiegel der Gemeinde oder aktuelle Angebote selbst prüfen.'
          : 'Für den Abgleich oben die DealPilot-Marktbewertung abrufen.';
        else if (wohn > mp.markt_monat * 1.03) {   /* v3356 · C3: erst ab 3 % darüber · v3670: Wohnung */
          var pctUeber = Math.round((wohn / mp.markt_monat - 1) * 100);
          var oben = mp.markt_oben > 0 ? mp.markt_oben : null, grenze = mp.grenze_monat || Math.round(mp.markt_monat * 1.2);
          var sp = 'Die Ist-Miete liegt ' + pctUeber + ' % über dem Mittel der Marktbewertung' + (oben ? ' (obere Spanne ' + e0(oben) + ', ' + qm(oben) + ')' : '') + '. ';
          if (mp.bremse && mp.bremse.gilt === false) pot = sp + 'Ohne Mietpreisbremse ist die Miete bei Neuvermietung frei vereinbar, ein rechtliches Risiko beim Mieterwechsel gibt es nicht. ' + neuSatz(mp, e0(grenze) + ' (' + qm(grenze) + ')') + ' ' + (nkm < grenze - 0.5 ? 'Bis dahin ist noch Luft.' : 'Die Ist-Miete liegt darüber. Ein Bußgeld nach § 5 WiStG kommt nur in Frage, wenn ein knappes Wohnungsangebot ausgenutzt wird, in Gemeinden ohne Mietpreisbremse ist das in der Regel nicht der Fall.');
          else if (mp.bremse && mp.bremse.gilt === true) pot = sp + 'Bei Neuvermietung darfst du die bisherige Miete weiter verlangen (Vormiete, § 556e BGB), auch wenn sie über der Mietpreisbremse liegt. Ob der Markt sie trägt, hängt an Ausstattung, Lage und Zustand.';
          else pot = sp + 'Ob die Mietpreisbremse an dieser Adresse gilt, bitte prüfen. Ohne Bremse ist die Miete bei Neuvermietung frei vereinbar, mit Bremse darf die Vormiete weiter verlangt werden (§ 556e BGB).';
        }
      }
      B.miete = { titel: 'Angesetzte Miete', kopf: kopfT, monat: nkm, wohnung: wohn, zusatz: zus, wert: e0(nkm) + ' / Monat',
        zeilen: zus > 0 ? [e0(wohn) + ' Wohnung' + (wfl > 0 ? ' (' + qm(wohn) + ')' : ''), '+ ' + e0(zus) + ' Stellplatz, Küche, Sonstiges'] : (wfl > 0 ? [qm(nkm) + ' kalt'] : []),
        pot: pot, quellen: q };

      /* Mietpotenzial: drei Balken (Ist, in drei Jahren zulässig, Neuvermietung), nur wenn die Ist-Miete darunter liegt */
      var kette = !!(mp && mp.neu && mp.neu.monat > 0 && (mp.vgl_herkunft || mp.neu.basis === 'markt_abschlag'));   /* v7400b · auch ohne Mietspiegel mit Marktdurchschnitt nach Abschlag */
      var neuMon = kette ? mp.neu.monat : (mp ? mp.markt_monat : 0);
      if (!leer && mp && mp.teile) B.potenzial = potenzialTeile(mp, wohn, zus, kette, neuMon);
      else if (!leer && mp && Math.max(neuMon || 0, kette ? 0 : (mp.grenze_monat || 0)) >= wohn + 1) {
        var z3 = (mp.zul && mp.zul.miete_monat > 0) ? mp.zul.miete_monat : null;
        var bal = [{ c: 'ist', t: 'Ist heute', v: wohn }];
        if (z3 != null && z3 > wohn + 0.5) bal.push({ c: 'soll', t: 'in 3 Jahren zulässig', v: z3 });
        if (kette) { if (neuMon >= wohn + 1) bal.push({ c: 'markt', t: 'Neuvermietung', v: neuMon }); }
        else {
          if (mp.markt_monat >= wohn + 1) bal.push({ c: 'markt', t: 'Neuvermietung Durchschnitt', v: mp.markt_monat });
          if (mp.grenze_monat > Math.max(wohn, mp.markt_monat) + 0.5) bal.push({ c: 'markt', t: 'Neuvermietung Maximum', v: mp.grenze_monat });
        }
        var max = Math.max.apply(null, bal.map(function (b) { return b.v; }));
        var jahr = function (x) { return e0(x * 12); };
        bal.forEach(function (b) { b.wert = e0(b.v); b.plus = b.c !== 'ist' ? '+' + Math.round((b.v / wohn - 1) * 100) + ' %' : ''; b.hoehe = Math.max(10, Math.round(b.v / max * 90)); });
        B.potenzial = { titel: 'Mietpotenzial', balken: bal,
          text: (z3 != null && z3 > wohn + 0.5
              ? 'Im laufenden Mietverhältnis: bis <b>' + e0(z3) + '</b> in drei Jahren (+' + jahr(z3 - wohn) + ' im Jahr), begrenzt durch ' + (mp.zul.grund === 'kappung' ? 'die Kappungsgrenze von ' + mp.kapp.pct + ' %' : (kette && mp.vgl_herkunft ? 'die Vergleichsmiete' : 'die Marktmiete')) + '. '
              : '')
            + (neuMon >= wohn + 1 ? 'Bei einem Mieterwechsel: <b>' + e0(neuMon) + '</b> (+' + jahr(neuMon - wohn) + ' im Jahr).' : '')
            + (zus > 0 ? ' Alle Beträge für die Wohnung, ohne Stellplatz, Küche und Sonstiges (' + e0(zus) + ' im Monat).' : ''),
          fuss: (kette && !mp.vgl_herkunft
              ? 'Vergleichsgröße ist die Marktmiete der DealPilot-Bewertung als Annahme für die ortsübliche Miete. ' + esc(mp.neu.text) + '. '
              : kette
              ? 'Vergleichsmiete ' + String(mp.vgl_qm.toFixed(2)).replace('.', ',') + ' €/m²: ' + esc(mp.vgl_herkunft) + (mp.vgl_genauigkeit ? ' (' + esc(mp.vgl_genauigkeit) + ')' : '') + '. ' + esc(mp.neu.text) + '. '
              : 'Vergleichsgröße ist die Marktmiete der DealPilot-Bewertung als Annahme für die ortsübliche Miete. ') + 'Wann die letzte Erhöhung war, sehen wir nicht, vor einer Erhöhung prüfen (§ 558 Abs. 1 BGB: frühestens 15 Monate nach der letzten).' };
      }
    }

    /* 5 · Dafür / Dagegen, je drei */
    B.dafuer = (pros || []).slice(0, 3).map(function (x) { return String(x).replace(/ — /g, ', '); });
    B.dagegen = (cons || []).slice(0, 3).map(function (x) { return String(x).replace(/ — /g, ', '); });
    return B;
  }

  /* v7330 · Mietpotenzial bei Leerstand: Bestand, Neuvermietung der leeren Einheiten und beides zusammen (Balken, Text, teile) */
  function potenzialTeile(mp, wohn, zus, kette, neuMon) {
    var T = mp.teile, Bs = T.bestand, L = T.leer, G = T.gesamt;
    var de2 = function (x) { return Number(x).toFixed(2).replace('.', ','); };
    var m2 = function (x) { return String(Math.round(x * 100) / 100).replace('.', ',') + ' m²'; };
    var jahr = function (x) { return e0(x * 12); };
    /* v7350 · Bestand in 3 Jahren = Bestand heute plus Erhöhung, NIE die Miete heute plus Erhöhung: nach „Neu rechnen“ trägt die Miete
       heute die leere Wohnung schon (Lindenallee 14: 3.660 + 600 = 4.260), und die Zeile zeigte 4.323 statt 3.723. */
    var bestand3 = Math.round((Bs.ist_monat + Bs.plus_monat) * 100) / 100;
    var bal = [{ c: 'ist', t: 'Ist heute', v: wohn }, { c: 'soll', t: 'Bestand in 3 Jahren', v: bestand3, basis: Bs.ist_monat },
      { c: 'markt', t: 'mit Neuvermietung leer', v: G.ziel_monat }];
    var alle = T.alle_neu_monat != null ? T.alle_neu_monat : (kette ? neuMon : null);
    if (alle != null && alle > G.ziel_monat + 1) bal.push({ c: 'markt', t: 'Neuvermietung aller Einheiten', v: alle });
    var max = Math.max.apply(null, bal.map(function (b) { return b.v; }));
    bal.forEach(function (b) { b.wert = e0(b.v); b.plus = b.c !== 'ist' ? '+' + Math.round((b.v / (b.basis > 0 ? b.basis : wohn) - 1) * 100) + ' %' : ''; b.hoehe = Math.max(10, Math.round(b.v / max * 90)); });
    var wo = Bs.quelle === 'wohnungen'
      ? (Bs.wohnungen ? Bs.wohnungen + ' vermietete Einheiten' : 'vermietete Einheiten') + (Bs.flaeche_m2 > 0 ? ', ' + m2(Bs.flaeche_m2) : '')
      : 'vermietete Fläche ' + m2(Bs.flaeche_m2);
    var grundB = Bs.quelle === 'wohnungen' ? 'je Wohnung nach Kappungsgrenze, Sperrfrist, Staffel und Index und Oberwert'
      : (Bs.grund === 'kappung' ? 'begrenzt durch die Kappungsgrenze von ' + mp.kapp.pct + ' %' : (kette && mp.vgl_herkunft ? 'begrenzt durch die Vergleichsmiete' : 'begrenzt durch die Marktmiete'));
    var leerWo = L.einheiten.length ? L.einheiten.map(function (x) { return 'Wohnung ' + (x.nr || '') + (x.wfl_m2 ? ' (' + m2(x.wfl_m2) + ')' : ''); }).join(' und ') : 'leere Fläche ' + m2(L.flaeche_m2);
    var br = L.bremse_gilt === true ? 'Mietpreisbremse, höchstens Vergleichsmiete plus 10 %' : L.bremse_gilt === false ? 'frei vereinbar, am Ort gilt keine Mietpreisbremse' : 'Mietpreisbremse bitte prüfen';
    var text = 'Bestand (' + wo + '): ' + (Bs.plus_monat > 0.5 ? 'bis <b>' + e0(bestand3) + '</b> in drei Jahren (+' + e0(Bs.plus_monat) + ' im Monat), ' + grundB + '. '
        : 'keine Erhöhung in drei Jahren, ' + grundB + '. ')
      + 'Leer (' + leerWo + '): Neuvermietung ' + (L.satz_qm ? 'zu ' + de2(L.satz_qm) + ' €/m² ' : '') + '= <b>' + e0(L.ziel_monat) + '</b> im Monat (' + br + ')'
      + (L.heute_monat > 0.5 ? ', davon ' + e0(L.heute_monat) + ' schon in deiner Miete' : '') + '. '
      + 'Zusammen: <b>' + e0(G.ziel_monat) + '</b> im Monat (+' + e0(G.plus_monat) + ', +' + Math.round(G.plus_pct) + ' %, +' + jahr(G.plus_monat) + ' im Jahr).'
      + (zus > 0 ? ' Alle Beträge für die Wohnungen, ohne Stellplatz, Küche und Sonstiges (' + e0(zus) + ' im Monat).' : '');
    var fuss = (Bs.quelle === 'wohnungen'
        ? 'Je Wohnung aus der Mieterliste mit der Mietleiter von DealPilot gerechnet, die leeren Einheiten mit dem Satz bei Neuvermietung. '
        : 'Bestand nur auf die vermietete Fläche gerechnet, die leere Fläche als Neuvermietung. '
          + (kette && mp.vgl_herkunft ? 'Vergleichsmiete ' + String(mp.vgl_qm.toFixed(2)).replace('.', ',') + ' €/m²: ' + esc(mp.vgl_herkunft) + '. ' : '')
          + 'Wann die letzte Erhöhung war, sehen wir nicht, vor einer Erhöhung prüfen (§ 558 Abs. 1 BGB: frühestens 15 Monate nach der letzten). ')
      + 'Zielkaufpreis Stufe 2 und Teilscore Potenzial rechnen mit der Summe.';
    return { titel: 'Mietpotenzial', balken: bal, text: text, fuss: fuss,
      teile: { bestand: Bs, leer: L, gesamt: G, alle_neu_monat: alle != null ? Math.round(alle * 100) / 100 : null } };
  }

  /* v3096 · Zweite Stufe des Zielkaufpreises: nur wenn die zulässige Miete in 3 Jahren über der heutigen liegt */
  function zweiteStufe(sc, inputs, D, kp, greift) {
    try {
      var Q = root.QcHeuristik;
      var mp = sc && sc.kpi && sc.kpi.mietpot;
      if (!mp || !(mp.zul || mp.teile) || !(mp.nkm_3j > mp.nkm_heute + 0.5) || !(kp > 0)) return null;
      if (!(Q && Q.zielKaufpreisZweistufig)) return null;
      var san = Math.max(0, num(inputs.san) || 0);
      var z = Q.zielKaufpreisZweistufig({ kp: kp, nkm: mp.nkm_heute, nkmZul: mp.nkm_3j, san: san,
        zielBmr: D.zielBmr, marktwert: D.marktwert, cfMon: D.cfMon, dscr: D.dscr, darlehen: D.darlehen, annuitaetPct: D.annuitaetPct, kpCf0: D.kpCf0 });
      if (!z || z.nach3 == null) return null;
      var v = z.nach3 >= kp ? kp : Math.floor(z.nach3 / 1000) * 1000;
      var nl = z.nach3 >= kp ? 'kein Nachlass nötig' : 'Nachlass ' + e0(kp - v) + ' (' + Math.round((1 - v / kp) * 100) + ' %)';
      return { titel: 'Rendite-Ziel mit zulässiger Miete in 3 Jahren', betrag: v, wert: e0(v),
        unter: nl + ' · Miete ' + e0(mp.nkm_heute) + ' → ' + e0(mp.nkm_3j) + ' im Monat' + (mp.teile ? ' (Bestand plus Neuvermietung leer)' : '') + ', höchstens Marktwert' + (greift === 'cashflow' ? ' · die Grenze der Finanzierung bleibt' : '') };
    } catch (_) { return null; }
  }

  /* ── Das HTML der Karte, genau wie bis v6089 inline in quickcheck-app.html ── */
  function bewertungHtml(B) {
    var pz = function (p) { return '<div class="qcb-pz"><span class="qcb-dot ' + p.ton + '"></span><b class="t">' + p.titel + '</b><span class="w">' + p.wert + (p.unter ? '<small>' + p.unter + '</small>' : '') + '</span><span class="u">' + p.text + (p.extra || '') + '</span></div>'; };
    var lk = B.lageklasse;
    var h = '<div class="qcb"><div class="qcb-box qcb-urteil ' + B.ton + '">'
      + '<div class="qcb-ring">' + (B.score != null ? Math.round(B.score) : '–') + '</div>'
      + '<div class="qcb-kopf"><span class="qcb-l">Ersteinschätzung · ' + esc(B.label || '') + '</span><h4>' + esc(B.ueberschrift) + '</h4></div>'
      + '<p class="qcb-rat">' + B.rat + '</p>'
      + '<div class="qcb-lage"><span class="qcb-l">Lageklasse</span><div class="qcb-seg" role="group" aria-label="Lageklasse">'
      + ['A', 'B', 'C'].map(function (x) { return '<button type="button" data-qcb-lage="' + x + '" class="' + (x === lk ? 'on' : '') + '">' + x + '</button>'; }).join('')
      + '</div><small>' + esc(B.zielT || 'keine Lageklasse') + '</small></div></div>';
    h += '<div class="qcb-box">' + B.pruefsteine.map(pz).join('') + '</div>';
    if (B.ziel) {
      var z2 = B.ziel.zweite;
      h += '<div class="qcb-box"><span class="qcb-l">Zielkaufpreis · was der Preis sein müsste</span><div class="qcb-ziel">'
        + B.ziel.karten.map(function (c) { return '<div class="qcb-zk' + (c.greift ? ' greift' : '') + '"><span class="qcb-l">' + c.lbl + '</span><div class="v">' + c.wert + '</div><span class="u">' + c.unter + '</span></div>'; }).join('')
        + '</div>' + (z2 ? '<div class="qcb-zk2"><span>' + z2.titel + '</span><b>' + z2.wert + '</b><small>' + z2.unter + '</small></div>' : '')
        + '<p class="qcb-fuss">' + B.ziel.fuss + '</p></div>';
    }
    if (B.miete) {
      var M = B.miete;
      h += '<div class="qcb-box qcb-miete"><span><span class="qcb-l">Angesetzte Miete</span><br>' + M.kopf + '</span>'
        + (M.zusatz > 0
          ? '<span class="v">' + M.wert + '<br><small style="font:500 12px Inter,sans-serif;color:#7A7370">' + M.zeilen[0] + '<br>' + M.zeilen[1] + '</small></span>'
          : '<span class="v">' + M.wert + (M.zeilen.length ? '<br><small style="font:500 12px Inter,sans-serif;color:#7A7370">' + M.zeilen[0] + '</small>' : '') + '</span>')
        + (M.pot ? '<p class="qcb-fuss" style="color:#2A2727;font-size:12.5px">' + M.pot + '</p>' : '')
        + (M.quellen.length ? '<p class="qcb-fuss">' + M.quellen.join(' · ') + '.</p>' : '') + '</div>';
    }
    if (B.potenzial) {
      var P = B.potenzial;
      h += '<div class="qcb-box qcb-pot"><span class="qcb-l">Mietpotenzial</span><div class="qcb-bal">'
        + P.balken.map(function (b) { return '<div class="qcb-b qcb-b-' + b.c + '"><b>' + b.wert + (b.c !== 'ist' ? ' <small>' + b.plus + '</small>' : '') + '</b>'
          + '<span class="qcb-bar" style="height:' + b.hoehe + 'px"></span><i>' + b.t + '</i></div>'; }).join('')
        + '</div><p class="qcb-fuss" style="color:#2A2727;font-size:12.5px">' + P.text + '</p><p class="qcb-fuss">' + P.fuss + '</p></div>';
    }
    var li = function (a) { return a.map(function (x) { return '<li>' + x + '</li>'; }).join(''); };
    h += '<div class="qcb-box qcb-pc"><div class="qcb-pro"><span class="qcb-l" style="color:#2f7d55">Dafür</span><ul>' + (li(B.dafuer) || '<li>keine</li>') + '</ul></div>'
      + '<div class="qcb-con"><span class="qcb-l" style="color:#B8625C">Dagegen</span><ul>' + (li(B.dagegen) || '<li>Keine kritischen Punkte</li>') + '</ul></div></div>';
    return h + '</div>';
  }

  var api = { version: 'v7400b', teileLeerstand: teileLeerstand, angebotQm: angebotQm, knkSaetze: knkSaetze, ekAuto: ekAuto, vglAusMs: vglAusMs, modPunkte: modPunkte, mietspiegelAnfrage: mietspiegelAnfrage, mietpotenzial: mietpotenzial,
    score: score, kpCf0: kpCf0, prosCons: prosCons, urteilDaten: urteilDaten, urteil: urteil, bewertung: bewertung, bewertungHtml: bewertungHtml };
  root.QcAuswertung = api;
})(typeof window !== 'undefined' ? window : globalThis);
