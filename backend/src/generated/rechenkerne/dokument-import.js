'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   DealPilot v1678 — Dokument-Import

   Nimmt EIN PDF, erkennt die Art und liest sie mit dem passenden Schema
   aus. Neun Arten: Grundbuch, Kataster, Kaufvertrag, WEG-Protokoll,
   BORIS, Verkehrswertgutachten, Restnutzungsdauergutachten,
   Kaufpreisaufteilung, Marktbericht.

   Die Schemata stammen aus dem Import-Modul v1.1.0, die Rechnung bleibt
   in DealPilot. Fremde Gutachten liefern EINGABEN, nie Ergebnisse —
   deshalb wird ein mitgelesener Gutachtenwert (`rnd_jahre`,
   `verkehrswert_eur`, `gebaeudeanteil_pct_laut_gutachten`) hier als
   VERGLEICH angezeigt und nicht uebernommen.

   Textextraktion und pdf.js kommen aus `pdf-import.js`
   (`window.PdfImport.extractText` / `.ensurePdfJs`) — nicht noch einmal
   gebaut, weil zwei Fassungen derselben Funktion auseinanderlaufen.
═══════════════════════════════════════════════════════════════════════════ */

(function () {

  var _arten = null;      /* Auswahlliste vom Server, einmal geholt */
  var _letzter = null;    /* letztes Ergebnis, fuer die Uebernahme  */

  /* Felder, die ein ERGEBNIS des fremden Gutachtens sind. Sie werden
     angezeigt, aber nie in die eigene Rechnung uebernommen.          */
  var VERGLEICHSFELDER = {
    rnd_jahre: 'Restnutzungsdauer laut Gutachten',
    verkehrswert_eur: 'Verkehrswert laut Gutachten',
    gebaeudeanteil_pct_laut_gutachten: 'Gebäudeanteil laut Gutachten',
    bodenwert_eur_laut_gutachten: 'Bodenwert laut Gutachten'
  };

  function _esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* _euro(null) ergibt "–" und ist damit truthy — nie als ||-Fallback
     verwenden. Steht so in CLAUDE.md.                                 */
  function _zahl(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function _fmt(v) {
    var n = _zahl(v);
    if (n === null) return null;
    return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  }

  async function _artenHolen() {
    if (_arten) return _arten;
    try {
      var r = await Auth.apiCall('/ai/dokument-arten', { method: 'GET' });
      _arten = (r && r.arten) || [];
    } catch (e) { _arten = []; }
    return _arten;
  }

  /* ── Bedienung ──────────────────────────────────────────────────── */

  /* v2217 · Rueckruf fuer die Kette der Datenaufnahme (object-actions.js
     runSelected): sie wartet, bis dieses Fenster zu ist. */
  var _beiSchluss = null;

  async function oeffnen(opts) {
    _beiSchluss = (opts && typeof opts.beiSchluss === 'function') ? opts.beiSchluss : null;
    var wrap = document.getElementById('dpdi-modal');
    if (wrap) { wrap.remove(); }
    wrap = document.createElement('div');
    wrap.id = 'dpdi-modal';
    wrap.className = 'dpdi-modal';
    wrap.innerHTML =
        '<div class="dpdi-box">'
      +   '<button class="dpdi-close" type="button" aria-label="Schliessen">&times;</button>'
      +   '<h2 class="dpdi-title">Dokument einlesen</h2>'
      +   '<p class="dpdi-sub">Grundbuch, Kataster, Kaufvertrag, WEG-Protokoll, '
      +     'Bodenrichtwert, Verkehrswert- oder Restnutzungsdauergutachten, '
      +     'Kaufpreisaufteilung oder Marktbericht. Die Art wird erkannt.</p>'
      +   '<label class="dpdi-drop" for="dpdi-file">'
      +     '<span class="dpdi-drop-icon">&#128196;</span>'
      +     '<span class="dpdi-drop-text">PDF auswählen</span>'
      +     '<input type="file" id="dpdi-file" accept="application/pdf,.pdf" hidden>'
      +   '</label>'
      +   '<div class="dpdi-status" id="dpdi-status" hidden></div>'
      +   '<div class="dpdi-result" id="dpdi-result" hidden></div>'
      + '</div>';
    document.body.appendChild(wrap);

    wrap.querySelector('.dpdi-close').addEventListener('click', schliessen);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) schliessen(); });
    wrap.querySelector('#dpdi-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) _verarbeite(f);
    });

    _artenHolen();
  }

  function schliessen() {
    var w = document.getElementById('dpdi-modal');
    if (w) w.remove();
    var cb = _beiSchluss; _beiSchluss = null;
    if (cb) { try { cb(); } catch (e) {} }
  }

  /* ── v2217 · ABGLEICH UND UEBERNAHME ─────────────────────────────────
     Marcel 14.10.2026: „Werden Abweichungen bei PDFs gemeldet?" Gemessen:
     dieser Import las aus, zeigte die Rohschluessel (kaufpreis_eur …) und
     konnte NICHTS uebernehmen - es gab weder Abgleich noch Knopf.
     Jetzt: jedes Feld, das es im Objekt gibt, steht mit „im Dokument" und
     „im Objekt" nebeneinander. Leer → vorgehakt. Gleich → nichts zu tun.
     Abweichend → markiert und NICHT vorgehakt; still ueberschrieben wird
     nie. Die Ergebnisse fremder Gutachten (VERGLEICHSFELDER) bleiben, wie
     sie waren, ein Vergleich. */
  var ZIEL = {
    kaufpreis_eur: ['kp', 'Kaufpreis', 'eur'], kaufpreis: ['kp', 'Kaufpreis', 'eur'],
    wohnflaeche_m2: ['wfl', 'Wohnfläche', 'm2'], wohnflaeche: ['wfl', 'Wohnfläche', 'm2'],
    baujahr: ['baujahr', 'Baujahr', 'jahr'],
    bgf_m2: ['bgf', 'Bruttogrundfläche', 'm2'],
    grundstuecksflaeche_m2: ['gsfl', 'Grundstücksfläche', 'm2'],
    brw_eur_m2: ['brw', 'Bodenrichtwert', 'eurm2'], bodenrichtwert_eur_m2: ['brw', 'Bodenrichtwert', 'eurm2'], bodenrichtwert: ['brw', 'Bodenrichtwert', 'eurm2'],
    grunderwerbsteuer_pct: ['gest_p', 'Grunderwerbsteuer', 'pct'],
    kaufdatum: ['kaufdat', 'Kaufdatum', 'datum'],
    /* v5710f · Funktionscheck 02.12.2026: „Besitz, Nutzen und Lasten gehen am 01.03.2027 über“ - gelesen wurde nur das Kaufdatum,
       der wirtschaftliche Übergang (AfA-Beginn, Mieten ab Übergang) stand danach auf dem Kaufdatum */
    besitzuebergang: ['wirtschaftlicher_uebergang', 'Wirtschaftlicher Übergang', 'datum'],
    gemarkung: ['gemarkung', 'Gemarkung', 'text'], flur: ['flur', 'Flur', 'text'], flurstueck: ['flurstueck', 'Flurstück', 'text'],
    /* v3016 · Unterlagen: Grundbuch/Teilung (MEA), Energieausweis, Mietvertrag (ETW) */
    mea_pct: ['mea', 'Miteigentumsanteil', 'pct'],
    energieeffizienzklasse: ['ds2_energie', 'Energieklasse', 'auswahl'],
    baujahr_gebaeude: ['baujahr', 'Baujahr', 'jahr'],
    kaltmiete_eur: ['nkm', 'Nettokaltmiete (Monat)', 'eur'],
    zimmer: ['zimmer', 'Zimmer', 'zahl'],
    /* v3029-import · gelesen, aber nirgends hin: Wohnungen im Gebäude (Energieausweis,
       Teilungserklärung) und die Stellplatzmiete des Mietvertrags. wohnflaeche_m2 stand hier
       doppelt (der zweite Eintrag überschrieb den ersten - gleicher Inhalt, entfernt). */
    anzahl_wohnungen: ['einheiten', 'Wohneinheiten im Gebäude', 'zahl'],
    einheiten_anzahl: ['einheiten', 'Wohneinheiten im Gebäude', 'zahl'],
    /* v3670 · in die Aufteilung der Zusatzeinnahmen (js/ze-aufteilung.js): der Stellplatz ersetzt nicht mehr
       die ganze Summe ze (eine Kuechenmiete darin ging verloren), ze wird Summe der Teile */
    /* v3982 · F11: Darlehensvertrag → Reiter Finanzierung (Darlehen I), Sanierungsangebot → Sanierungskosten */
    darlehensbetrag_eur: ['d1', 'Darlehenssumme', 'eur'], sollzins_pct: ['d1z', 'Zinssatz nominal', 'pct'], tilgung_pct: ['d1t', 'Tilgung', 'pct'],
    zinsbindung_jahre: ['d1_bindj', 'Zinsbindung (Jahre)', 'zahl'], tilgungsfrei_monate: ['d1_tf_mon', 'Tilgungsfrei (Monate)', 'zahl'],
    auszahlung: ['d1_auszahl', 'Auszahlung', 'monat'], bank: ['bank_inst', 'Bank', 'text'], vertragsnummer: ['d1_vertrag', 'Vertragsnummer', 'text'],
    /* v3992 · F6/F7 Marcel 23.11.2026: Auszahlungskurs (Disagio) und Bereitstellungszins rechnen ab Experte mit
       (js/finanzierungskosten.js), das Sondertilgungsrecht ist nur Angabe und wird nicht eingerechnet */
    auszahlungskurs_pct: ['d1_kurs', 'Auszahlungskurs', 'pct'], bereitstellungsfrei_monate: ['d1_bz_frei', 'Bereitstellungsfrei (Monate)', 'zahl'],
    bereitstellungszins_pct_monat: ['d1_bz_satz', 'Bereitstellungszins je Monat', 'pct'], sondertilgung_pct: ['d1_st_pct', 'Sondertilgungsrecht (nur Angabe)', 'pct'],
    brutto_eur: ['san', 'Sanierungskosten (Angebot brutto)', 'eur'],
    stellplatz_miete_eur: ['ze_stp_monat', 'Zusätzliche Einnahmen: Stellplatz / Monat', 'eur'],
    kueche_miete_eur: ['ze_kueche_monat', 'Zusätzliche Einnahmen: Küche / Möblierung / Monat', 'eur'],
    /* v5610dk · Grundsteuerbescheid → Bewirtschaftung, Grundsteuer / Jahr (umlagefähig) */
    grundsteuer_jahr_eur: ['grundsteuer', 'Grundsteuer / Jahr', 'eur'],
    /* v6420 · Energieausweis: gültig bis, Baujahr des Wärmeerzeugers und Energieträger der Heizung wurden gelesen, aber nirgends
       gespeichert (Staging 07.12.2026: 0 Objekte). Jetzt in eigene Felder am Objekt, objekt_termine führt den Ablauf. */
    gueltig_bis: ['ea_gueltig_bis', 'Energieausweis gültig bis', 'datum'],
    baujahr_waermeerzeuger: ['ea_bj_waermeerzeuger', 'Wärmeerzeuger Baujahr (Energieausweis)', 'jahr'],
    wesentlicher_energietraeger: ['ea_energietraeger', 'Energieträger Heizung (Energieausweis)', 'text']
  };
  /* v3016 · nur aus diesen Arten - eine Kaltmiete aus der Mieterliste eines MFH ist
     die Summe vieler Wohnungen und geht über die Einheiten, nicht in ein Feld */
  /* v3029-import · die Wohnfläche des Verkehrswertgutachtens (objekt.wohnflaeche_m2) fiel bis v3028 mit
     unter diese Sperre und kam nie an. Beim Haus mit mehreren Einheiten entfernt object-actions.js
     Miete/Fläche/Zimmer/Stellplatz eines Mietvertrags wieder (eine Einheit ist nicht das Haus). */
  var NUR_AUS = { darlehensbetrag_eur: { darlehensvertrag: 1 }, sollzins_pct: { darlehensvertrag: 1 }, tilgung_pct: { darlehensvertrag: 1 }, zinsbindung_jahre: { darlehensvertrag: 1 },
    tilgungsfrei_monate: { darlehensvertrag: 1 }, auszahlung: { darlehensvertrag: 1 }, auszahlungskurs_pct: { darlehensvertrag: 1 }, bereitstellungsfrei_monate: { darlehensvertrag: 1 },
    bereitstellungszins_pct_monat: { darlehensvertrag: 1 }, sondertilgung_pct: { darlehensvertrag: 1 },   /* v3992 */ bank: { darlehensvertrag: 1 }, vertragsnummer: { darlehensvertrag: 1 }, brutto_eur: { sanierungsangebot: 1 },   /* v3982 */
    kaltmiete_eur: { mietvertrag: 1 }, wohnflaeche_m2: { mietvertrag: 1, vwg_vorgutachten: 1 }, zimmer: { mietvertrag: 1 }, stellplatz_miete_eur: { mietvertrag: 1 }, kueche_miete_eur: { mietvertrag: 1 },
    grundsteuer_jahr_eur: { grundsteuerbescheid: 1 } /* v5610dk */, besitzuebergang: { kaufvertrag: 1 } /* v5710f */,
    gueltig_bis: { energieausweis: 1 }, baujahr_waermeerzeuger: { energieausweis: 1 }, wesentlicher_energietraeger: { energieausweis: 1 } /* v6420 */ };
  /* Klartext statt Schluessel fuer die uebrigen Angaben */
  var NAMEN = {
    notar: 'Notar', ur_nr: 'Urkundennummer', nebenkosten_eur: 'Nebenkosten', verkaeufer_anzahl: 'Verkäufer (Anzahl)', kaeufer_anzahl: 'Käufer (Anzahl)',
    reparaturbedarf_eur: 'Reparaturbedarf', hausgeld_monatlich_eur: 'Hausgeld je Monat', instandhaltungsruecklage_eur: 'Instandhaltungsrücklage',
    gnd_jahre: 'Gesamtnutzungsdauer', gesamtnutzungsdauer_jahre: 'Gesamtnutzungsdauer', modernisierungspunkte: 'Modernisierungspunkte',
    liegenschaftszinssatz_pct: 'Liegenschaftszinssatz', sachwertfaktor: 'Sachwertfaktor', stichtag: 'Stichtag', bewertungsstichtag: 'Bewertungsstichtag',
    amtsgericht: 'Amtsgericht', blatt_nr: 'Blatt', grundschulden_gesamt_eur: 'Grundschulden gesamt', nutzung: 'Nutzung', nutzungsart: 'Nutzungsart',
    zone_nr: 'Bodenrichtwertzone', versammlungsdatum: 'Versammlung am', verwalter: 'Verwalter', berichtsjahr: 'Berichtsjahr', gutachterausschuss: 'Gutachterausschuss'
  };
  function _flach(ext) {
    var o = {};
    /* v3016 · Flurstücke stehen als Liste - das erste füllt Gemarkung, Flur, Flurstück */
    var fs0 = ext && Array.isArray(ext.flurstuecke) && ext.flurstuecke[0];
    if (fs0) ['gemarkung', 'flur', 'flurstueck'].forEach(function (k) { if (fs0[k] != null && fs0[k] !== '' && (ext[k] == null || ext[k] === '')) o[k] = fs0[k]; });
    if (fs0 && fs0.flaeche_m2 && ext.flurstuecke.length === 1 && !(ext.grundstuecksflaeche_m2 > 0)) o.grundstuecksflaeche_m2 = fs0.flaeche_m2;
    if (ext && ext.miteigentumsanteil && window.DpUnterlagen) { var mp = window.DpUnterlagen.meaProzent(ext.miteigentumsanteil); if (mp != null) o.mea_pct = mp; }
    if (ext && ext.energieeffizienzklasse) o.energieeffizienzklasse = String(ext.energieeffizienzklasse).toUpperCase().replace(/\s/g, '');
    Object.keys(ext || {}).forEach(function (k) {
      var v = ext[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(function (k2) { if (o[k2] === undefined) o[k2] = v[k2]; });
      else if (!((v === null || v === undefined || v === '') && o[k] != null && o[k] !== '')) o[k] = v;   /* v3016: leer überschreibt nie die Flurstücksliste */
    });
    return o;
  }
  function _datumIso(v) {
    var m = String(v || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
  }
  function _schreibwert(v, art) {
    if (art === 'datum') return _datumIso(v);
    if (art === 'monat') { var _mi = _datumIso(v); return _mi ? _mi.slice(5, 7) + '.' + _mi.slice(0, 4) : null; }   /* v3982 · d1_auszahl MM.JJJJ */
    if (art === 'text') return String(v).trim();
    if (art === 'auswahl') return String(v).trim().toUpperCase().replace(/\s/g, '');   /* Energieklasse: „b" → „B" wie im Auswahlfeld */
    var n = _zahl(v); if (n === null) return null;
    if (art === 'jahr') return String(Math.round(n));
    return (n % 1 === 0) ? String(n) : String(n).replace('.', ',');
  }
  function _gleich(ist, neu, art) {
    if (art === 'text' || art === 'datum' || art === 'auswahl' || art === 'monat') return String(ist).trim().toLowerCase() === String(neu).trim().toLowerCase();
    var a = (typeof parseDe === 'function') ? parseDe(ist) : parseFloat(ist), b = (typeof parseDe === 'function') ? parseDe(neu) : parseFloat(neu);
    return Math.abs(a - b) < 0.005;
  }
  /* v3017 · Marcel 28.10.2026: „den Wirtschaftsplan oder die Abrechnung hochladen, damit Hausgeld bzw.
     Umlage und nicht umlagefähige Kosten automatisch gesetzt werden". Welche Zahlen gelten, entscheidet
     der Kaufumfang: eine Wohnung (ETW mit MEA) nimmt den Einzelplan oder den Gesamtplan × MEA, das ganze
     Haus den Gesamtplan. hg_nul trägt die Rücklage MIT (tab6.hg_nicht_umlagefaehig), weg_r ist nur Info. */
  function _feldWert(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  /* v3029-import · Objektart und MEA kommen vom Aufrufer (ktx: was im selben Paket gerade gelesen
     wird - Exposé, Grundbuch), sonst aus dem Formular. Bis v3028 nur aus dem Formular: bei einem
     neuen Objekt war die Objektart leer, „nicht ETW" griff, und der Gesamtplan der ganzen
     Gemeinschaft ging vorgehakt in eine einzelne Wohnung. Unbekannte Objektart rät nicht mehr.
     Fehlt der MEA, gilt der des Wirtschaftsplans selbst (ext.mea, z. B. „85/1000"). */
  function _ktxArt(ktx) { var a = (ktx && ktx.objart != null && ktx.objart !== '') ? ktx.objart : _feldWert('objart'); return String(a || '').toUpperCase(); }
  function _hausgeldBasis(ext, ktx) {
    if (!ext) return null;
    var art = _ktxArt(ktx), etw = art === 'ETW';
    var mea = (ktx && ktx.mea > 0) ? ktx.mea : ((typeof parseDe === 'function' ? parseDe(_feldWert('mea')) : parseFloat(_feldWert('mea'))) || 0);
    var meaWie = '';
    if (!(mea > 0) && ext.mea && window.DpUnterlagen && window.DpUnterlagen.meaProzent) { var mp = window.DpUnterlagen.meaProzent(ext.mea); if (mp > 0) { mea = mp; meaWie = ' (laut Plan ' + ext.mea + ')'; } }
    var g = ext.gesamt || null, e = ext.einzel || null;
    var hatE = e && (_zahl(e.umlagefaehig_jahr_eur) != null || _zahl(e.nicht_umlagefaehig_jahr_eur) != null);
    if (!art) return _ulAusPositionen(ext, hatE ? { w: e, faktor: 1, wie: 'Einzelplan der Wohnung' + (ext.einheit ? ' (' + ext.einheit + ')' : '') + ' - Objektart noch offen, bitte prüfen' } : null);
    if (etw && hatE) return _ulAusPositionen(ext, { w: e, faktor: 1, wie: 'Einzelplan der Wohnung' + (ext.einheit ? ' (' + ext.einheit + ')' : '') });
    if (etw && g && mea > 0) return _ulAusPositionen(ext, { w: g, faktor: mea / 100, wie: 'Gesamtplan × Miteigentumsanteil ' + String(mea).replace('.', ',') + ' %' + meaWie });
    if (!etw && g) return _ulAusPositionen(ext, { w: g, faktor: 1, wie: 'Gesamtplan der Gemeinschaft (ganzes Haus)' });
    return null;
  }
  /* v5770 · Funktionscheck 02.12.2026 (TEIL2 Nr. 20): die KI-Summe umlagefaehig_jahr_eur stand bei 9.240 €, die Positionen
     (3.440 + 6.000 + 1.800, alle umlagefähig) ergeben 11.240 €. Die Summe wurde nie gegen die Positionen geprüft.
     Sind ALLE Positionen eingestuft (umlagefähig ja/nein) und tragen sie einen Betrag auf derselben Ebene (Einzelplan:
     betrag_einheit_eur, Gesamtplan: betrag_gesamt_eur), zählt die Summe der umlagefähigen Positionen. Weicht die KI-Summe
     um mehr als 1 € ab, wird sie ersetzt und die Herleitung nennt beide Zahlen. Unvollständige Positionen ändern nichts. */
  function _ulAusPositionen(ext, b) {
    if (!b || !ext || !Array.isArray(ext.positionen) || !ext.positionen.length) return b;
    var einzel = b.w === ext.einzel, summe = 0, ok = true;
    ext.positionen.forEach(function (p) {
      if (!ok) return;
      if (!p || (p.umlagefaehig !== true && p.umlagefaehig !== false)) { ok = false; return; }
      var v = _zahl(einzel ? p.betrag_einheit_eur : p.betrag_gesamt_eur);
      if (v == null) { ok = false; return; }
      if (p.umlagefaehig === true) summe += v;
    });
    if (!ok || !(summe > 0)) return b;
    var ki = _zahl(b.w.umlagefaehig_jahr_eur);
    if (ki != null && Math.abs(ki - summe) <= 1) return b;
    var w2 = {}; for (var k in b.w) if (Object.prototype.hasOwnProperty.call(b.w, k)) w2[k] = b.w[k];
    w2.umlagefaehig_jahr_eur = Math.round(summe * 100) / 100;
    return { w: w2, faktor: b.faktor, wie: b.wie + ' · Summe umlagefähig aus den Positionen ' + _fmt(Math.round(summe)) + ' €' + (ki != null ? ' (Summenzeile des Plans ' + _fmt(Math.round(ki)) + ' €)' : ''), ausPositionen: true, original: b.w };
  }
  /* v3029-import · warum aus einem gelesenen Plan nichts übernommen wird - statt still nichts */
  function _hausgeldHinweis(ext, ktx) {
    if (!ext || !(ext.gesamt || ext.einzel)) return null;
    var art = _ktxArt(ktx);
    if (!art) return 'Wirtschaftsplan/Abrechnung: Hausgeld nicht übernommen - die Objektart fehlt noch. Ohne sie ist offen, ob der Gesamtplan für das ganze Haus oder eine Wohnung gilt.';
    if (art === 'ETW') return 'Wirtschaftsplan/Abrechnung: Hausgeld nicht übernommen - es gibt nur den Gesamtplan und keinen Miteigentumsanteil. Trag den MEA im Reiter Objekt ein und lies den Plan erneut ein.';
    return null;
  }
  /* v3951 · Paket V5 (ViVi): ist das Feld mit ViVi verknuepft, zaehlt der ViVi-Wert. Weicht die Unterlage davon ab,
     heisst der Zustand vivi_abweichung (nie vorgehakt, Pruefliste zeigt „laut ViVi“). Stimmt sie, ist es „gleich“
     mit dem Zusatz viviGleich. Ohne Verknuepfung bleibt alles wie bisher. */
  function _viviPruefen(z) {
    var F = window.DpViviFelder;
    if (!z || !z.feld || z.hinweis || !F || typeof F.vergleich !== 'function') return z;
    var c = F.vergleich(z.feld, z.neu); if (!c) return z;
    z.vivi = c.anzeige; z.viviWert = c.wert;
    if (c.gleich) { z.status = 'gleich'; z.viviGleich = true; }
    else { z.status = 'vivi_abweichung'; if (c.entschieden) z.viviEntschieden = c.entschieden; }
    return z;
  }
  function _abgleichHausgeld(ext, ktx) {
    var b = _hausgeldBasis(ext, ktx); if (!b) { var h = _hausgeldHinweis(ext, ktx); return h ? [{ hinweis: h }] : []; }
    var w = b.w, f = b.faktor, rd = function (x) { var n = _zahl(x); return n == null ? null : Math.round(n * f); };
    var ul = rd(w.umlagefaehig_jahr_eur), nul = rd(w.nicht_umlagefaehig_jahr_eur), rl = rd(w.ruecklage_zufuehrung_jahr_eur);
    var werte = [['hg_ul', 'Hausgeld umlagefähig', ul], ['hg_nul', 'Hausgeld nicht umlagefähig (inkl. Rücklage)', nul == null && rl == null ? null : (nul || 0) + (rl || 0)], ['weg_r', 'WEG-Rücklage (Zuführung)', rl]];
    var zeilen = [], verw = rd(w.verwaltung_jahr_eur);
    /* Aufschlüsselung, damit ein großer Abstand zum bisherigen Wert lesbar ist (gemessen Lindenallee:
       im Objekt stand nur die Verwaltervergütung) */
    var teileNul = [];
    if (verw) teileNul.push('Verwaltung ' + _fmt(verw) + ' €');
    if (nul != null) teileNul.push((verw ? 'übrige nicht umlagefähige Kosten ' + _fmt(Math.max(0, nul - verw)) : 'nicht umlagefähige Kosten ' + _fmt(nul)) + ' €');
    if (rl) teileNul.push('Zuführung Rücklage ' + _fmt(rl) + ' €');
    werte.forEach(function (z) {
      if (z[2] == null || !document.getElementById(z[0])) return;
      var ist = _feldWert(z[0]), neu = String(z[2]);
      zeilen.push({ feld: z[0], wort: z[1], neu: neu, anzeige: _fmt(z[2]) + ' € / Jahr' + (ext.jahr ? ' (' + (ext.art || 'Wirtschaftsplan') + ' ' + ext.jahr + ')' : ''), ist: ist, einheit: '€ / Jahr', ort: 'Bewirtschaftung', status: ist === '' ? 'neu' : (_gleich(ist, neu, 'eur') ? 'gleich' : 'abweichung'), herleitung: (ext.art || 'Wirtschaftsplan') + (ext.jahr ? ' ' + ext.jahr : '') + ' · ' + b.wie + (z[0] === 'hg_nul' && teileNul.length > 1 ? ' · darin: ' + teileNul.join(' + ') : '') });
    });
    /* v3860 · Marcel 19.11.2026 (Steuerberater): umlagefähige und nicht umlagefähige Kosten aufgliedern. Die Positionen
       des Plans gehen als JSON in hg_pos (hausgeld-positionen.js zeigt sie aufklappbar im Reiter Bewirtschaftung).
       Betrag je Position: Einzelplan direkt, sonst Gesamtplan × Faktor (wie die Summen oben). */
    var pos = Array.isArray(ext.positionen) ? ext.positionen.map(function (p) {
      var bz = String((p && p.bezeichnung) || '').trim(); if (!bz) return null;
      var be = _zahl(p.betrag_einheit_eur), bg = _zahl(p.betrag_gesamt_eur);
      var betr = ((b.original || b.w) === ext.einzel && be != null) ? be : (bg != null ? bg * f : (be != null ? be : null));
      return betr == null ? null : { b: bz.slice(0, 80), e: Math.round(betr), u: p.umlagefaehig === true ? 1 : (p.umlagefaehig === false ? 0 : null) };
    }).filter(Boolean) : [];
    if (pos.length && document.getElementById('hg_pos')) {
      var pj = JSON.stringify({ jahr: _zahl(ext.jahr) || null, art: ext.art || 'Wirtschaftsplan', wie: b.wie, p: pos });
      var istP = _feldWert('hg_pos');
      zeilen.push({ feld: 'hg_pos', wort: 'Aufstellung des Hausgelds', neu: pj, anzeige: pos.length + ' Positionen' + (ext.jahr ? ' (' + (ext.art || 'Wirtschaftsplan') + ' ' + ext.jahr + ')' : ''), ist: istP ? 'andere Aufstellung' : '', einheit: '', ort: 'Bewirtschaftung', status: istP === '' ? 'neu' : (istP === pj ? 'gleich' : 'abweichung'), herleitung: (ext.art || 'Wirtschaftsplan') + (ext.jahr ? ' ' + ext.jahr : '') + ' · ' + b.wie });
    }
    return zeilen.map(_viviPruefen);   /* v3951 */
  }
  /* v3993 · F22 Marcel 23.11.2026: „Bewirtschaftungskosten im Jahresabgleich: maßgeblich ist immer die Abrechnung.
     Der Wirtschaftsplan wird nur zur Plausibilität herangezogen." Bis hier gewann beim Einlesen mehrerer Hausgeld-
     Unterlagen die zuletzt gelesene (Dateireihenfolge), auch ein älteres Jahr oder ein Plan.
     Jetzt: die Felder (hg_ul, hg_nul, weg_r, hg_pos) kommen aus der JÜNGSTEN Abrechnung, nur ohne jede Abrechnung
     aus dem jüngsten Wirtschaftsplan. Liegen Abrechnung und Wirtschaftsplan DESSELBEN Jahres mehr als 10 % auseinander
     (Summe umlagefähig + nicht umlagefähig + Rücklage, anteilig wie _hausgeldBasis), kommt ein Hinweis, nichts wird
     überschrieben. Steuer-Vorschläge eines Wirtschaftsplans entfallen für ein Jahr, zu dem die Abrechnung vorliegt.
     liste: [{ ext, ref }] → { gewaehlt: ref, ohneSteuer: [ref …], hinweise: [Text …], abweichungen: [{ jahr, abr, plan, pct }] } */
  var HG_PLAUSI_GRENZE = 0.10;
  function _hgIstAbr(ext) { return /abrechnung/i.test(String((ext && ext.art) || '')); }
  function _hgSumme(ext, ktx) {
    var b = _hausgeldBasis(ext, ktx); if (!b) return null;
    var w = b.w, n = function (x) { var v = _zahl(x); return v == null ? null : v; };
    var u = n(w.umlagefaehig_jahr_eur), nu = n(w.nicht_umlagefaehig_jahr_eur), r = n(w.ruecklage_zufuehrung_jahr_eur);
    var t = (u != null || nu != null) ? (u || 0) + (nu || 0) + (r || 0) : n(w.kosten_jahr_eur);
    return t != null && t > 0 ? t * b.faktor : null;
  }
  function hausgeldWahl(liste, ktx) {
    var L = (Array.isArray(liste) ? liste : []).filter(function (x) { return x && x.ext; });
    var aus = { gewaehlt: null, ohneSteuer: [], hinweise: [], abweichungen: [] };
    if (!L.length) return aus;
    var jahr = function (x) { return _zahl(x.ext.jahr) || 0; };
    var abr = L.filter(function (x) { return _hgIstAbr(x.ext); }), plan = L.filter(function (x) { return !_hgIstAbr(x.ext); });
    var pool = abr.length ? abr : plan, best = null;
    pool.forEach(function (x) { if (!best || jahr(x) >= jahr(best)) best = x; });
    aus.gewaehlt = best ? best.ref : null;
    if (L.length > 1 && best) {
      var rest = L.filter(function (x) { return x !== best; }).map(function (x) { return (_hgIstAbr(x.ext) ? 'Abrechnung' : 'Wirtschaftsplan') + (jahr(x) ? ' ' + jahr(x) : ''); });
      aus.hinweise.push('Für das Hausgeld zählt ' + (_hgIstAbr(best.ext) ? 'die Abrechnung' : 'der Wirtschaftsplan') + (jahr(best) ? ' ' + jahr(best) : '') + '. '
        + (abr.length ? 'Maßgeblich ist die Abrechnung (Ist), ' : 'Eine Abrechnung liegt nicht vor, ')
        + 'die übrigen Unterlagen (' + rest.join(', ') + ') ändern das Hausgeld nicht.');
    }
    plan.forEach(function (pl) {
      var a = abr.filter(function (x) { return jahr(x) && jahr(x) === jahr(pl); })[0]; if (!a) return;
      aus.ohneSteuer.push(pl.ref);
      var sa = _hgSumme(a.ext, ktx), sp = _hgSumme(pl.ext, ktx);
      if (!(sa > 0 && sp > 0)) return;
      var d = (sa - sp) / sp;
      if (Math.abs(d) > HG_PLAUSI_GRENZE) {
        var pct = Math.round(Math.abs(d) * 1000) / 10;
        aus.abweichungen.push({ jahr: jahr(pl), abr: Math.round(sa), plan: Math.round(sp), pct: Math.round(d * 1000) / 10 });
        aus.hinweise.push('Plausibilität Hausgeld ' + jahr(pl) + ': die Abrechnung nennt ' + _fmt(Math.round(sa)) + ' € im Jahr, der Wirtschaftsplan ' + _fmt(Math.round(sp)) + ' €. Das sind '
          + String(pct).replace('.', ',') + ' % ' + (d > 0 ? 'mehr' : 'weniger') + ' als geplant. Maßgeblich bleibt die Abrechnung. Bitte die Abweichung prüfen.');
      }
    });
    return aus;
  }
  /* v5920a · Marcel 03.12.2026: „Hausgeld dann nur aus ViVi“. Führt ViVi die Belege des offenen Objekts
     (DpViviSteuer.belegeFuehrt, vivi-steuer-abgleich.js), buchen Wirtschaftsplan und Abrechnung keine Steuerzahlen
     mehr in die Steuerjahre: ViVi führt die Hausgeldzahlungen schon als Belege, sonst stünde das Hausgeld doppelt in
     der Anlage V. Die gelesenen Zahlen bleiben Unterlagen-Werte (Bewirtschaftung, Hausverlauf, Jahresabgleich).
     steuerVorschlaege() bleibt rein, die Weiche sitzt bei den Aufrufern (Übernahme und Jahresabschluss). */
  function hausgeldNurViVi() {
    try { var V = window.DpViviSteuer; return !!(V && typeof V.belegeFuehrt === 'function' && V.belegeFuehrt()); } catch (e) { return false; }
  }
  var HG_VIVI_HINWEIS = 'Für dieses Objekt führt ViVi die Belege. Verwaltung und Kosten aus Wirtschaftsplan oder Abrechnung gehen deshalb nicht in die Steuerjahre, das Hausgeld der Anlage V kommt aus ViVi. Die Zahlen bleiben im Objekt gespeichert, Abweichungen zum Wirtschaftsplan zeigt der Jahresabgleich im Objekt-Cockpit.';
  /** Vorschläge, die in die Steuerjahre dürfen: bei „Belege führt ViVi“ keine aus Hausgeld-Unterlagen */
  function steuerVorschlaegeWirksam(ext, typ, ktx) {
    if (typ === 'hausgeld' && hausgeldNurViVi()) return [];
    return steuerVorschlaege(ext, typ, ktx);
  }
  /* Vorschläge für den Steuer-Reiter: Verwaltung, übrige nicht umlagefähige Kosten (OHNE Rücklage -
     die Zuführung ist erst absetzbar, wenn die Gemeinschaft sie ausgibt), Erhaltungsaufwand aus
     Rücklagen-Entnahmen und Sonderumlagen im Jahr ihrer Verwendung. */
  function steuerVorschlaege(ext, typ, ktx) {
    if (typ !== 'hausgeld' || !ext) return [];
    var b = _hausgeldBasis(ext, ktx); if (!b) return [];
    var jahr = _zahl(ext.jahr) || new Date().getFullYear(), f = b.faktor, aus = [];
    var verw = _zahl(b.w.verwaltung_jahr_eur), nul = _zahl(b.w.nicht_umlagefaehig_jahr_eur);
    if (verw != null && verw > 0) aus.push({ jahr: jahr, feld: 'hausverwaltung', wort: 'Hausverwaltung', betrag: Math.round(verw * f), hinweis: b.wie });
    if (nul != null && nul > 0) aus.push({ jahr: jahr, feld: 'nk_n_umlf', wort: 'Nicht-umlagefähige Nebenkosten (ohne Rücklage und Verwaltung)', betrag: Math.max(0, Math.round((nul - (verw || 0)) * f)), hinweis: b.wie + ' · die Rücklagen-Zuführung ist erst absetzbar, wenn die Gemeinschaft sie ausgibt' });
    var erh = 0, teile = [];
    /* v3090 · Gemessen 02.11.2026 im Browser (Prod, Testunterlage Lindenallee, Einzelplan WE 5, MEA 118/1.000):
       Vorschlag „Erhaltungsaufwand 92.000 €" für EINE Wohnung - Rücklagen-Entnahme 50.000 € und Sonderumlage
       42.000 € der ganzen Gemeinschaft, multipliziert mit dem Faktor des Einzelplans (1). Beträge der
       Gemeinschaft gehen jetzt mit dem Miteigentumsanteil ein: beim Gesamtplan × MEA ist das f, beim Einzelplan
       der MEA aus dem Objekt oder aus dem Plan selbst. Ohne MEA kein Vorschlag (statt einer falschen Zahl). */
    var anteil = f;
    if (b.w === ext.einzel && ext.umfang !== 'einzel') {
      var _mea = (ktx && ktx.mea > 0) ? ktx.mea : 0;
      if (!(_mea > 0) && ext.mea && window.DpUnterlagen && window.DpUnterlagen.meaProzent) _mea = window.DpUnterlagen.meaProzent(ext.mea) || 0;
      anteil = _mea > 0 ? _mea / 100 : null;
    }
    var gemeinschaft = function (n) { return ext.umfang === 'einzel' ? n : (anteil == null ? null : n * anteil); };
    var ohneMea = false;
    (ext.ruecklage_entnahmen || []).forEach(function (x) { var n = _zahl(x.betrag_eur); if (n > 0) { var a = gemeinschaft(n); if (a == null) { ohneMea = true; return; } erh += a; teile.push((x.zweck || 'Entnahme') + ' (Rücklage)'); } });
    /* v3092 · N100 (Marcel 02.11.2026 „so wie dein Vorschlag"): die Sonderumlage steht hier NICHT mehr im
       Erhaltungsaufwand des Planjahres. Sie läuft über sonderumlagenAus() in die Liste im Reiter
       Bewirtschaftung (sonderumlage.js): Cashflow automatisch im Fälligkeitsjahr, Steuer nur als Vorschlag
       mit „Jahr der Verwendung" und „Art" (BFH IX R 19/24: absetzbar erst, wenn die Gemeinschaft das Geld
       ausgibt) und Prüfung gegen die 15-%-Grenze. Hier mitgerechnet, stünde sie doppelt im Steuer-Reiter. */
    if (ohneMea) teile.push('ohne Miteigentumsanteil nicht anteilig rechenbar');
    if (anteil != null && anteil !== 1 && erh > 0) teile.push('Anteil ' + String(Math.round(anteil * 10000) / 100).replace('.', ',') + ' %');
    if (erh > 0) aus.push({ jahr: jahr, feld: 'erhaltungsaufwand', wort: 'Erhaltungsaufwand', betrag: Math.round(erh), hinweis: teile.join(', ') + ' · absetzbar im Jahr, in dem die Gemeinschaft das Geld für Erhaltung ausgibt, in den ersten drei Jahren nach Kauf zählt es zur 15-%-Grenze - mit dem Steuerberater abstimmen' });
    return aus;
  }
  /* v3092 · N100 · die Sonderumlagen eines Wirtschaftsplans/einer Abrechnung (sonderumlagen) oder eines
     Versammlungsprotokolls (sonderumlagen_geplant) als ANTEIL dieses Objekts. Dieselbe Anteilsregel wie
     der Erhaltungsaufwand (v3090a): Wohnung → Betrag der Einheit laut Plan, sonst Betrag der Gemeinschaft ×
     Miteigentumsanteil; ganzes Haus → Betrag der Gemeinschaft. Ohne MEA bei einer Wohnung kein Betrag
     (Hinweis statt einer falschen Zahl). Bis v3091 nahm der Steuer-Vorschlag den Betrag der Einheit auch
     beim ganzen Haus (Lindenallee 14, MFH: 4.956 statt 42.000 €). */
  function sonderumlagenAus(ext, typ, ktx) {
    if (!ext || (typ !== 'hausgeld' && typ !== 'weg_protokoll')) return [];
    var art = _ktxArt(ktx), etw = art === 'ETW';
    var mea = (ktx && ktx.mea > 0) ? ktx.mea : ((typeof parseDe === 'function' ? parseDe(_feldWert('mea')) : parseFloat(_feldWert('mea'))) || 0);
    var meaWie = '';
    if (!(mea > 0) && ext.mea && window.DpUnterlagen && window.DpUnterlagen.meaProzent) { var mp = window.DpUnterlagen.meaProzent(ext.mea); if (mp > 0) { mea = mp; meaWie = ' (laut Plan ' + ext.mea + ')'; } }
    var quelle = typ === 'hausgeld' ? ((ext.art || 'Wirtschaftsplan') + (ext.jahr ? ' ' + ext.jahr : '')) : ('Protokoll' + (ext.versammlungsdatum ? ' ' + ext.versammlungsdatum : ''));
    /* v3211 · Raten, Fälligkeit und Status auch aus dem Protokoll (Schema seit v3211: betrag_gesamt_eur/
       betrag_einheit_eur/faellig/raten/status). Gespeicherte Auswertungen von vorher tragen nur
       beschreibung/betrag_eur/jahr - die werden weiter gelesen wie bisher (ohne Status = wie beschlossen). */
    var roh = typ === 'hausgeld'
      ? (ext.sonderumlagen || []).map(function (x) { return { zweck: x.zweck, gesamt: _zahl(x.betrag_gesamt_eur), einheit: _zahl(x.betrag_einheit_eur), jahr: _zahl(x.jahr) || _zahl(ext.jahr), faellig: x.faellig || '', raten: x.raten, status: x.status }; })
      : (ext.sonderumlagen_geplant || []).map(function (x) {
          var g = _zahl(x.betrag_gesamt_eur); if (g == null) g = _zahl(x.betrag_eur);
          return { zweck: String(x.beschreibung || x.zweck || '').replace(/^\s*sonderumlage\s*(für|fuer)?\s*/i, ''), gesamt: g, einheit: _zahl(x.betrag_einheit_eur), jahr: _zahl(x.jahr), faellig: x.faellig || '', raten: x.raten, status: x.status };
        });
    var meaText = String(Math.round(mea * 100) / 100).replace('.', ',');
    /* Anteil dieses Objekts an EINEM Betrag (Einmalbetrag oder Rate). gesamtGanz/einheitGanz: die Beträge
       der ganzen Umlage, damit eine Rate ohne eigenen Wohnungsbetrag anteilig aus dem Wohnungsbetrag der
       Umlage folgt (gleicher Anteil, keine Schätzung). */
    function anteil(gesamt, einheit, gesamtGanz, einheitGanz) {
      if (etw) {
        if (einheit != null && einheit > 0) return { betrag: einheit, wie: 'Betrag der Wohnung laut ' + quelle };
        if (gesamt > 0 && mea > 0) return { betrag: gesamt * mea / 100, wie: _fmt(gesamt) + ' € der Gemeinschaft × Miteigentumsanteil ' + meaText + ' %' + meaWie };
        if (gesamt > 0 && einheitGanz > 0 && gesamtGanz > 0) return { betrag: einheitGanz * gesamt / gesamtGanz, wie: 'Betrag der Wohnung ' + _fmt(einheitGanz) + ' € laut ' + quelle + ', anteilig auf die Rate (' + _fmt(gesamt) + ' von ' + _fmt(gesamtGanz) + ' € der Gemeinschaft)' };
        if (gesamt > 0) return { ohneMea: true };
        return null;
      }
      if (art) return gesamt > 0 ? { betrag: gesamt, wie: 'Betrag der Gemeinschaft laut ' + quelle + ' (ganzes Haus)' } : null;
      return einheit > 0 ? { betrag: einheit, wie: 'Betrag der Wohnung laut ' + quelle + ' - Objektart noch offen, bitte prüfen' } : null;
    }
    var aus = [];
    roh.forEach(function (x) {
      var zweck = String(x.zweck || 'Sonderumlage').trim() || 'Sonderumlage';
      var f = _datumNorm(x.faellig), jahr = f.jahr || x.jahr;
      var status = String(x.status || '').toLowerCase();
      var raten = (Array.isArray(x.raten) ? x.raten : []).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
        var rf = _datumNorm(r.faellig);
        return { gesamt: _zahl(r.betrag_gesamt_eur), einheit: _zahl(r.betrag_einheit_eur), faellig: rf.text, jahr: rf.jahr || _zahl(r.jahr) };
      });
      var nurAngekuendigt = status && status !== 'beschlossen';   /* „angekuendigt", „diskutiert" … */
      /* Ankündigung: Hinweis mit dem Anteil, wenn er sich rechnen lässt - nie in den Cashflow */
      if (nurAngekuendigt) {
        var summe = x.gesamt, summeE = x.einheit;
        if (!(summe > 0) && raten.length) summe = raten.reduce(function (s, r) { return s + (r.gesamt || 0); }, 0) || null;
        var a0 = anteil(summe, summeE, null, null);
        aus.push({ hinweis: 'Sonderumlage ' + zweck + (summe > 0 ? ' (' + _fmt(summe) + ' € der Gemeinschaft' + (jahr ? ', ' + jahr : '') + ')' : (jahr ? ' (' + jahr + ')' : ''))
          + ' laut ' + quelle + ' nur angekündigt, nicht beschlossen - nicht in den Cashflow übernommen'
          + (a0 && a0.betrag > 0 ? '; Anteil dieses Objekts rund ' + _fmt(Math.round(a0.betrag)) + ' €' : '')
          + '. Kommt der Beschluss, trag sie im Reiter Bewirtschaftung unter Sonderumlagen ein.', angekuendigt: true });
        return;
      }
      if (!raten.length) {
        var a = anteil(x.gesamt, x.einheit, null, null);
        if (a && a.ohneMea) { aus.push({ hinweis: 'Sonderumlage ' + (x.zweck || '') + ' (' + _fmt(x.gesamt) + ' € der Gemeinschaft) nicht übernommen - ohne Miteigentumsanteil ist der Anteil der Wohnung offen. Trag den MEA im Reiter Objekt ein und lies die Unterlage erneut ein.' }); return; }
        if (!a || !(a.betrag > 0) || !jahr) return;
        aus.push({ zweck: zweck, jahr: jahr, faellig: f.text, betrag: Math.round(a.betrag), gesamt: x.gesamt || null, wie: a.wie, quelle: quelle });
        return;
      }
      /* Raten: Summe gegen den Gesamtbetrag prüfen (1 € Rundung je Rate). Passt sie nicht, oder fehlt einer
         Rate Betrag oder Jahr, kommt ein Hinweis - keine stille Rechnung mit einer der beiden Zahlen. */
      var n = raten.length, tol = n;
      var rateText = raten.map(function (r, i) { return 'Rate ' + (i + 1) + ': ' + (r.gesamt != null ? _fmt(r.gesamt) + ' €' : (r.einheit != null ? _fmt(r.einheit) + ' € Wohnung' : 'ohne Betrag')) + (r.faellig ? ' am ' + r.faellig : (r.jahr ? ' ' + r.jahr : ' ohne Termin')); }).join(', ');
      var problem = '';
      if (raten.some(function (r) { return !(r.gesamt > 0) && !(r.einheit > 0); })) problem = 'nicht jede Rate hat einen Betrag';
      else if (raten.some(function (r) { return !r.jahr; })) problem = 'nicht jede Rate hat einen Termin';
      else {
        var sG = raten.every(function (r) { return r.gesamt != null; }) ? raten.reduce(function (s, r) { return s + r.gesamt; }, 0) : null;
        var sE = raten.every(function (r) { return r.einheit != null; }) ? raten.reduce(function (s, r) { return s + r.einheit; }, 0) : null;
        if (x.gesamt > 0 && sG != null && Math.abs(sG - x.gesamt) > tol) problem = 'die Raten ergeben ' + _fmt(sG) + ' €, der Gesamtbetrag ist ' + _fmt(x.gesamt) + ' €';
        else if (x.einheit > 0 && sE != null && Math.abs(sE - x.einheit) > tol) problem = 'die Raten der Wohnung ergeben ' + _fmt(sE) + ' €, der Betrag der Wohnung ist ' + _fmt(x.einheit) + ' €';
      }
      if (problem) { aus.push({ hinweis: 'Sonderumlage ' + zweck + ' laut ' + quelle + ' nicht übernommen - ' + problem + ' (' + rateText + '). Bitte im Dokument prüfen und die Raten im Reiter Bewirtschaftung unter Sonderumlagen eintragen.' }); return; }
      var teile = [], ohneMea = false;
      raten.forEach(function (r, i) {
        var ar = anteil(r.gesamt, r.einheit, x.gesamt, x.einheit);
        if (ar && ar.ohneMea) { ohneMea = true; return; }
        if (!ar || !(ar.betrag > 0)) return;
        teile.push({ zweck: zweck + ' · Rate ' + (i + 1) + '/' + n, jahr: r.jahr, faellig: r.faellig, betrag: Math.round(ar.betrag), gesamt: r.gesamt || null, wie: ar.wie + ' · Rate ' + (i + 1) + ' von ' + n, quelle: quelle });
      });
      if (ohneMea) { aus.push({ hinweis: 'Sonderumlage ' + zweck + ' (' + rateText + ') nicht übernommen - ohne Miteigentumsanteil ist der Anteil der Wohnung offen. Trag den MEA im Reiter Objekt ein und lies die Unterlage erneut ein.' }); return; }
      if (teile.length !== n) { aus.push({ hinweis: 'Sonderumlage ' + zweck + ' laut ' + quelle + ' nicht übernommen - nicht jede Rate lässt sich diesem Objekt zuordnen (' + rateText + '). Bitte im Reiter Bewirtschaftung unter Sonderumlagen eintragen.' }); return; }
      teile.forEach(function (t) { aus.push(t); });
    });
    return aus;
  }
  /* v3211 · Fälligkeit „1.3.2027" oder „2027-03-01" → „01.03.2027" mit Jahr; anderes bleibt Text ohne Jahr */
  function _datumNorm(s) {
    s = String(s == null ? '' : s).trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return { text: ('0' + m[3]).slice(-2) + '.' + ('0' + m[2]).slice(-2) + '.' + m[1], jahr: +m[1] };
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return { text: ('0' + m[1]).slice(-2) + '.' + ('0' + m[2]).slice(-2) + '.' + m[3], jahr: +m[3] };
    return { text: s, jahr: null };
  }
  /* v5250f2 · KfW-Kreditzusage (oder KfW-Darlehensvertrag) gehört in Darlehen II, Art „KfW-Darlehen“, mit
     tilgungsfreier Anlaufzeit und Tilgungszuschuss. Bis hier landete jeder Darlehensvertrag in Darlehen I. */
  var ZIEL_D2 = { darlehensbetrag_eur: ['d2', 'Darlehen II: Darlehenssumme', 'eur'], sollzins_pct: ['d2z', 'Darlehen II: Zinssatz nominal', 'pct'],
    tilgung_pct: ['d2t', 'Darlehen II: Tilgung', 'pct'], zinsbindung_jahre: ['d2_bindj', 'Darlehen II: Zinsbindung (Jahre)', 'zahl'],
    tilgungsfrei_monate: ['d2_tf_mon', 'Darlehen II: Tilgungsfrei (Monate)', 'zahl'], tilgungszuschuss_pct: ['d2_tz_pct', 'Darlehen II: Tilgungszuschuss', 'pct'],
    auszahlung: ['d2_auszahl', 'Darlehen II: Auszahlung', 'monat'], bank: ['d2_inst', 'Darlehen II: Institution', 'text'], vertragsnummer: ['d2_vertrag', 'Darlehen II: Vertragsnummer', 'text'],
    auszahlungskurs_pct: ['d2_kurs', 'Darlehen II: Auszahlungskurs', 'pct'], bereitstellungsfrei_monate: ['d2_bz_frei', 'Darlehen II: Bereitstellungsfrei (Monate)', 'zahl'],
    bereitstellungszins_pct_monat: ['d2_bz_satz', 'Darlehen II: Bereitstellungszins je Monat', 'pct'], sondertilgung_pct: ['d2_st_pct', 'Darlehen II: Sondertilgungsrecht (nur Angabe)', 'pct'] };
  function _istKfw(f) {
    return String(f.darlehensart || '').toLowerCase() === 'kfw' || /\bkfw\b|kreditanstalt für wiederaufbau/i.test(String(f.bank || '') + ' ' + String(f.foerderprogramm || ''))
      || (Number(f.tilgungszuschuss_pct) > 0);
  }
  /* v5610dk · Marcel 01.12.2026: vier neue Arten. Wohnflächenberechnung ist Prüfwert (Fläche nur, wenn im
     Quick-Check noch keine da ist), Modernisierungsliste und Grundriss nur Hinweis, Grundsteuer zusätzlich Gebühren. */
  var GEWERK_WORT = { heizung: 'Heizung', dach: 'Dach', fenster: 'Fenster', fassade_daemmung: 'Fassade/Dämmung', leitungen: 'Leitungen', bad: 'Bad', kueche: 'Küche',
    innenausbau: 'Innenausbau', grundriss: 'Grundriss', keller: 'Keller', aussenanlagen: 'Außenanlagen', sonstiges: 'Sonstiges' };
  function _qm(n) { return _fmt(n) + ' m²'; }
  function _abgleichWfl(ext, ktx) {
    var ges = _zahl(ext.wohnflaeche_gesamt_m2), we = Array.isArray(ext.einheiten) ? ext.einheiten : [];
    var summe = we.reduce(function (s, e) { return s + (_zahl(e && e.wfl_m2) || 0); }, 0);
    if (ges == null && summe > 0) ges = Math.round(summe * 100) / 100;
    if (ges == null) return [];
    var teile = we.filter(function (e) { return e && _zahl(e.wfl_m2) > 0; }).map(function (e) { return (e.lage || 'Wohnung') + ' ' + _qm(e.wfl_m2); });
    var aus = [], txt = 'Wohnflächenberechnung' + (ext.grundlage ? ' (' + ext.grundlage + ')' : '') + ': ' + _qm(ges) + ' gesamt' + (teile.length ? ', je Wohnung ' + teile.join(', ') : '') + '.';
    if (summe > 0 && Math.abs(summe - ges) > ges * 0.01) txt += ' Die Wohnungen ergeben zusammen ' + _qm(summe) + ', bitte prüfen.';
    var _de = function (v) { if (v == null || v === '') return null; var t = String(v).trim(); if (/,/.test(t)) t = t.split('.').join('').replace(',', '.'); var n = parseFloat(t); return isFinite(n) ? n : null; };
    var ist = _de(ktx && ktx.eckdaten ? ktx.eckdaten.wohnflaeche : null);
    if (ist == null && !(ktx && ktx.eckdaten)) { var _w = _feldWert('wfl'); ist = _de(_w); }
    if (ist > 0) txt += Math.abs(ist - ges) <= Math.max(1, ges * 0.01) ? ' Sie bestätigt die übernommene Wohnfläche.' : ' Übernommen sind ' + _qm(ist) + ', die Wohnflächenberechnung weicht ab. Bitte prüfen, welcher Wert gilt.';
    aus.push({ hinweis: txt });
    /* Fläche nur im Quick-Check und nur, wenn keine andere Unterlage eine nennt (im Objekt kennt diese Stelle den Stand nicht) */
    if (ktx && ktx.eckdaten && !(ist > 0) && document.getElementById('wfl')) aus.push({ feld: 'wfl', wort: 'Wohnfläche', neu: String(ges), anzeige: _qm(ges), ist: '', status: 'neu' });
    return aus;
  }
  function _abgleichModListe(ext) {
    var m = (Array.isArray(ext.massnahmen) ? ext.massnahmen : []).filter(function (x) { return x && (x.massnahme || x.gewerk); });
    if (!m.length) return [];
    var jahre = m.map(function (x) { return _zahl(x.jahr); }).filter(function (j) { return j > 1800; });
    var summe = _zahl(ext.summe_eur); if (summe == null) { var s = m.reduce(function (a, x) { return a + (_zahl(x.kosten_eur) || 0); }, 0); summe = s > 0 ? s : null; }
    var jeGewerk = {};
    m.forEach(function (x) { var g = GEWERK_WORT[x.gewerk] || null, j = _zahl(x.jahr); if (!g || g === 'Sonstiges' || !(j > 1800)) return; if (!jeGewerk[g] || jeGewerk[g] < j) jeGewerk[g] = j; });
    var gw = Object.keys(jeGewerk).map(function (g) { return g + ' ' + jeGewerk[g]; });
    var txt = 'Modernisierungsliste: ' + m.length + ' Maßnahmen' + (jahre.length ? ' von ' + Math.min.apply(null, jahre) + ' bis ' + Math.max.apply(null, jahre) : '')
      + (summe != null ? ', zusammen ' + _fmt(summe) + ' €' : '') + '.' + (gw.length ? ' Zuletzt: ' + gw.join(', ') + '.' : '')
      + ' Für den Modernisierungsgrad (Anlage 2 ImmoWertV) bitte im Objekt die Gewerke bewerten, die Liste setzt keine Punkte.';
    return [{ hinweis: txt }];
  }
  function _abgleichGrundriss(ext) {
    var g = (Array.isArray(ext.geschosse) ? ext.geschosse : []).map(function (x) { return x && x.geschoss; }).filter(Boolean);
    return [{ hinweis: 'Grundriss erkannt' + (g.length ? ' (' + g.join(', ') + ')' : '') + '. Er liegt bei den Unterlagen, Werte werden daraus nicht übernommen.' }];
  }
  function _gebuehrenHinweis(ext) {
    var gs = _zahl(ext.grundsteuer_jahr_eur), geb = (Array.isArray(ext.gebuehren) ? ext.gebuehren : []).filter(function (x) { return x && _zahl(x.jahr_eur) > 0; });
    if (gs == null && !geb.length) return null;
    return 'Grundsteuerbescheid' + (ext.jahr ? ' ' + ext.jahr : '') + ': ' + (gs != null ? 'Grundsteuer ' + _fmt(gs) + ' € im Jahr' + (_zahl(ext.hebesatz_pct) != null ? ' (Hebesatz ' + _fmt(ext.hebesatz_pct) + ' %)' : '') : '')
      + (geb.length ? (gs != null ? ', dazu ' : '') + geb.map(function (x) { return (x.bezeichnung || 'Gebühr') + ' ' + _fmt(x.jahr_eur) + ' €'; }).join(', ') : '')
      + '. Grundsteuer und Straßenreinigung sind umlagefähig (§ 2 BetrKV) und gehen über die Nebenkosten an die Mieter.';
  }
  function _abgleich(ext, typ, ktx) {
    if (typ === 'hausgeld') return _abgleichHausgeld(ext, ktx);   /* v3017 · v3029-import: ktx */
    if (typ === 'wohnflaechenberechnung') return _abgleichWfl(ext || {}, ktx);   /* v5610dk */
    if (typ === 'modernisierungsliste') return _abgleichModListe(ext || {});
    if (typ === 'grundriss') return _abgleichGrundriss(ext || {});
    if (typ === 'grundsteuerbescheid') { var _gh = _gebuehrenHinweis(ext || {}); var _gz = _abgleichAllg(ext, typ, ktx); return _gh ? _gz.concat([{ hinweis: _gh }]) : _gz; }
    return _abgleichAllg(ext, typ, ktx);
  }
  function _abgleichAllg(ext, typ, ktx) {
    var f = _flach(ext), zeilen = [], gesehen = {};
    /* v5710 · Funktionscheck 02.12.2026 (MFH 16 WE): Annuitätendarlehen UND Tilgungsaussetzungsdarlehen in einem Import.
       Beide landeten in Darlehen I, das zweite überschrieb das erste halb (Summe 250.000 und Zins 3,95 % der Aussetzung,
       Tilgung 2 % der Annuität). Jetzt: KfW und ein zweites Darlehen (ktx.darlehenZiel 'd2', object-actions.js) gehen
       nach Darlehen II. Die Tilgungsaussetzung geht nach Darlehen I, weil nur dort der Bausparvertrag (Sparrate,
       Zuteilung, Bauspardarlehen) mitrechnet - in Darlehen II zahlte die Rechnung nur Zinsen ohne Sparrate. */
    var _dArt = String(f.darlehensart || '').toLowerCase(), _tad = typ === 'darlehensvertrag' && /tilgungsaussetz|endf/.test(_dArt);
    var _zahlZeile = function (z, wert, roh) {
      var el = document.getElementById(z[0]); if (!el) return null;
      var neu = _schreibwert(wert, z[2]); if (neu === null || neu === '') return null;
      var ist = String(el.value || '').trim();
      var anz = (_zahl(wert) != null && { eur: ' €', pct: ' %' }[z[2]]) ? _fmt(wert) + { eur: ' €', pct: ' %' }[z[2]] : typeof wert === 'number' ? _fmt(wert) : String(roh != null ? roh : wert);
      return { feld: z[0], wort: z[1], neu: neu, anzeige: anz, ist: ist, status: ist === '' ? 'neu' : (_gleich(ist, neu, z[2]) ? 'gleich' : 'abweichung') };
    };
    if (typ === 'darlehensvertrag' && (_istKfw(f) || (ktx && ktx.darlehenZiel === 'd2'))) {
      var _kfw = _istKfw(f), _typD2 = _kfw ? 'kfw' : _tad ? 'tilgungsaussetzung' : 'annuitaet';
      Object.keys(ZIEL_D2).forEach(function (k) {
        if (k === 'tilgung_pct' && _tad) return;
        if (f[k] === undefined || f[k] === null || f[k] === '') return;
        var zl = _zahlZeile(ZIEL_D2[k], f[k]); if (zl) zeilen.push(zl);
      });
      if (_tad) { var _t0 = _zahlZeile(ZIEL_D2.tilgung_pct, 0); if (_t0) zeilen.push(_t0); var _bn = f.bauspar_vertragsnummer; if (_bn) { var _bz = _zahlZeile(['d2_bspar', 'Darlehen II: Bausparvertrag', 'text'], String(_bn)); if (_bz) zeilen.push(_bz); } }
      var tEl = document.getElementById('d2_type');
      if (tEl) zeilen.push({ feld: 'd2_type', wort: 'Darlehen II: Art', neu: _typD2, anzeige: { kfw: 'KfW-Darlehen', tilgungsaussetzung: 'Tilgungsaussetzungsdarlehen', annuitaet: 'Annuitätendarlehen' }[_typD2], ist: String(tEl.value || ''), status: String(tEl.value || '') === _typD2 ? 'gleich' : 'neu' });
      return zeilen;
    }
    /* v5710d · Funktionscheck 02.12.2026: „Davon entfallen auf mitverkauftes Inventar (Einbauküchen) 6.000 €" im Kaufvertrag
       kam nirgends an - die Inventar-Box blieb 0, Gebäude-AfA und Grunderwerbsteuer rechneten auf den vollen Kaufpreis.
       Inventar ist Teil des Kaufpreises (calc.js v2261), es wird nicht zusätzlich gezählt. */
    if (typ === 'kaufvertrag' && _zahl(f.inventar_eur) > 0) {
      var _invZ = f.inventar_nur_kueche === true ? ['inv_kueche', 'Inventar: Einbauküche (im Kaufpreis)', 'eur'] : ['moebl', 'Inventar (im Kaufpreis)', 'eur'];
      var _invZl = _zahlZeile(_invZ, f.inventar_eur); if (_invZl) zeilen.push(_invZl);
    }
    if (_tad) {
      /* Darlehen I als Tilgungsaussetzung: Art, Tilgung 0 und der Bausparvertrag als Tilgungsträger */
      var BSP = { bauspar_kasse: ['bspar_inst', 'Bausparvertrag: Bausparkasse', 'text'], bauspar_vertragsnummer: ['bspar_vertrag', 'Bausparvertrag: Vertragsnummer', 'text'],
        bauspar_summe_eur: ['bspar_sum', 'Bausparvertrag: Bausparsumme', 'eur'], bauspar_sparrate_monat_eur: ['bspar_rate', 'Bausparvertrag: Sparrate / Monat', 'eur'],
        bauspar_guthabenzins_pct: ['bspar_zins', 'Bausparvertrag: Guthabenzins', 'pct'], bauspar_darlehenszins_pct: ['bspar_dar_z', 'Bausparvertrag: Zins Bauspardarlehen', 'pct'] };
      var d1tEl = document.getElementById('d1_type');
      if (d1tEl) zeilen.push({ feld: 'd1_type', wort: 'Darlehen I: Art', neu: 'tilgungsaussetzung', anzeige: 'Tilgungsaussetzungsdarlehen', ist: String(d1tEl.value || ''), status: String(d1tEl.value || '') === 'tilgungsaussetzung' ? 'gleich' : 'neu' });
      var _t1 = _zahlZeile(ZIEL.tilgung_pct, 0); if (_t1) { zeilen.push(_t1); gesehen.d1t = 1; }
      Object.keys(BSP).forEach(function (k) { if (f[k] === undefined || f[k] === null || f[k] === '') return; var zl = _zahlZeile(BSP[k], f[k]); if (zl) zeilen.push(zl); });
    }
    Object.keys(ZIEL).forEach(function (k) {
      if (f[k] === undefined || f[k] === null || f[k] === '') return;
      if (NUR_AUS[k] && !(typ && NUR_AUS[k][typ])) return;   /* v3016 */
      var z = ZIEL[k]; if (gesehen[z[0]]) return;
      var el = document.getElementById(z[0]); if (!el) return;
      var neu = _schreibwert(f[k], z[2]); if (neu === null || neu === '') return;
      gesehen[z[0]] = 1;
      var ist = String(el.value || '').trim();
      var status = ist === '' ? 'neu' : (_gleich(ist, neu, z[2]) ? 'gleich' : 'abweichung');
      /* v3017d · Einheit nach Feldtyp: m², €, €/m², % (Baujahr nie mit Tausenderpunkt) */
      var EINH = { m2: ' m²', eur: ' €', eurm2: ' €/m²', pct: ' %' };
      var anz = z[2] === 'jahr' ? String(Math.round(_zahl(f[k]))) : (_zahl(f[k]) != null && EINH[z[2]]) ? _fmt(f[k]) + EINH[z[2]] : typeof f[k] === 'number' ? _fmt(f[k]) : String(f[k]);
      zeilen.push({ feld: z[0], wort: z[1], neu: neu, anzeige: anz,   /* Baujahr nie „1.967" */ ist: ist, status: status });
    });
    return zeilen.map(_viviPruefen);   /* v3951 */
  }
  function _uebernehmen(zeilen) {
    var n = 0;
    /* v5250f2 · Felder von Darlehen II: Darlehen II einschalten, sonst rechnet calc() sie nicht */
    var d2An = zeilen.some(function (z) { var cb = document.querySelector('#dpdi-abgleich input[data-feld="' + z.feld + '"]'); return cb && cb.checked && /^d2/.test(z.feld); });
    var d2Cb = document.getElementById('d2_enable');
    if (d2An && d2Cb && !d2Cb.checked) { d2Cb.checked = true; try { if (typeof window.toggleD2 === 'function') window.toggleD2(); } catch (e) {} }
    zeilen.forEach(function (z) {
      var cb = document.querySelector('#dpdi-abgleich input[data-feld="' + z.feld + '"]');
      if (!cb || !cb.checked) return;
      var el = document.getElementById(z.feld); if (!el) return;
      /* v3951 · verknuepft mit ViVi und abweichend: lokal festlegen (eigene Angabe), nie nach ViVi */
      if (z.status === 'vivi_abweichung' && window.DpViviFelder) { window.DpViviFelder.lokalFestlegen(z.feld, z.neu, 'Unterlage'); window.DpViviFelder.entscheiden(z.feld, { wahl: 'unterlage', dok: 'Unterlage', dok_wert: z.neu, vivi_wert: z.viviWert }); }
      el.value = z.neu;
      try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
      n++;
    });
    try { if (typeof window.calc === 'function') window.calc(); } catch (e) {}
    return n;
  }

  function _status(text, art) {
    var el = document.getElementById('dpdi-status');
    if (!el) return;
    el.hidden = false;
    el.className = 'dpdi-status' + (art ? ' dpdi-' + art : '');
    el.textContent = text;
  }

  async function _verarbeite(file, typUeberschreiben) {
    var res = document.getElementById('dpdi-result');
    if (res) { res.hidden = true; res.innerHTML = ''; }
    _status('PDF wird gelesen …');

    try {
      if (!window.PdfImport || typeof window.PdfImport.extractText !== 'function') {
        throw new Error('Die PDF-Leseschicht fehlt (pdf-import.js nicht geladen).');
      }
      await window.PdfImport.ensurePdfJs();
      var text = await window.PdfImport.extractText(file);

      /* Ein gescanntes PDF gibt fast nichts her. Das gehoert benannt,
         sonst sucht der Nutzer den Fehler bei sich.                  */
      if (!text || text.replace(/\s/g, '').length < 120) {
        _status('Aus diesem PDF kommt kaum Text, vermutlich ein Scan. '
              + 'Texterkennung ist für diesen Weg noch nicht eingebaut.', 'warn');
        return;
      }

      _status('Dokumentart wird bestimmt und ausgelesen …');
      var antwort = await Auth.apiCall('/ai/extract-dokument', {
        method: 'POST',
        body: { text: text.slice(0, 15000), dateiname: file.name, typ: typUeberschreiben || undefined }
      });

      if (antwort && antwort.unklar) { _zeigeAuswahl(antwort, file); return; }
      if (!antwort || !antwort.success) {
        _status((antwort && antwort.error) || 'Das Dokument konnte nicht ausgelesen werden.', 'fehler');
        return;
      }

      _letzter = antwort;
      _zeigeErgebnis(antwort, file);
    } catch (err) {
      _status(err.message || 'Unbekannter Fehler beim Einlesen.', 'fehler');
    }
  }

  function _zeigeAuswahl(antwort, file) {
    _status('Die Art liess sich nicht sicher bestimmen, bitte auswählen.', 'warn');
    var res = document.getElementById('dpdi-result');
    if (!res) return;
    var liste = (antwort.auswahl || []).filter(function (a) { return a.extrahierbar; });
    res.hidden = false;
    res.innerHTML = '<div class="dpdi-wahl">'
      + liste.map(function (a) {
          return '<button type="button" class="dpdi-wahl-btn" data-typ="' + _esc(a.id) + '">'
               + _esc(a.label) + '</button>';
        }).join('')
      + '</div>';
    Array.prototype.forEach.call(res.querySelectorAll('.dpdi-wahl-btn'), function (b) {
      b.addEventListener('click', function () { _verarbeite(file, b.getAttribute('data-typ')); });
    });
  }

  /* v3279 · ADRESSE DES DOKUMENTS GEGEN DAS OBJEKT (Marcel 10.11.2026). Die Schemata für
     Kaufvertrag, Gutachten, RND-Gutachten, Mietvertrag und Mietaufstellung lesen die Anschrift
     schon aus (objekt.adresse, objekt_adresse, adresse) - bis v3278 wurde sie nirgends
     verglichen. Abweichung = Straße, Hausnummer oder PLZ des Objekts stehen nicht im Dokument.
     Ohne Anschrift im Dokument oder ohne Straße im Objekt: kein Urteil (null). */
  function _adresseDok(ext) {
    ext = ext || {};
    var o = (ext.objekt && typeof ext.objekt === 'object') ? ext.objekt : {};
    var a = o.adresse || ext.objekt_adresse || ext.adresse || '';
    return typeof a === 'string' ? a.trim() : '';
  }
  function _adresseObjekt() {
    var g = function (id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; };
    return { str: g('str'), hnr: g('hnr'), plz: g('plz'), ort: g('ort') };
  }
  function adresseAbweichung(ext) {
    /* v4930 · gemeinsamer, normalisierter Vergleich (Str./Straße, Umlaute, Hausnummernbereiche) */
    if (window.DpAdressPruefung) { var AP = window.DpAdressPruefung, da = AP.ausAuslese(ext), oa = AP.objekt(); if (!da || !oa) return null;
      var r = AP.pruefen(da, oa); return r.urteil === 'anders' ? { dok: r.dokText, obj: r.objText, meldung: AP.meldung(r) } : null; }
    var d = _adresseDok(ext); if (!d) return null;
    var o = _adresseObjekt(); if (!o.str) return null;
    var n = function (x) { return String(x || '').toLowerCase().replace(/stra(ss|ß)e/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9äöüß]/g, ''); };
    var strOk = n(d).indexOf(n(o.str)) >= 0;
    var hd = (o.hnr.match(/\d+/) || [])[0];
    var hnrOk = !hd || new RegExp('(^|\\D)' + hd + '(\\D|$)').test(d);
    var dp = (d.match(/(^|\D)(\d{5})(\D|$)/) || [])[2];
    var plzOk = !dp || !o.plz || dp === o.plz;
    if (strOk && hnrOk && plzOk) return null;
    var objText = ((o.str + ' ' + o.hnr).trim() + (o.plz || o.ort ? ', ' + (o.plz + ' ' + o.ort).trim() : ''));
    return { dok: d, obj: objText };
  }
  var _adrBestaetigt = {};   /* Dokument-Anschrift -> 1, wenn der Nutzer „gehört dazu" gesagt hat */

  function _zeigeErgebnis(a, file) {
    var res = document.getElementById('dpdi-result');
    if (!res) return;
    var ext = a.extracted || {};

    var sicher = Math.round((a.erkennung && a.erkennung.sicherheit || 0) * 100);
    _status('Erkannt als ' + (a.label || a.typ) + ' (' + sicher + ' % Trefferquote im Stichwortabgleich).', 'ok');

    var zeilen = [], vergleich = [];
    Object.keys(ext).forEach(function (k) {
      var v = ext[k];
      if (v === null || v === undefined || v === '') return;
      var text;
      if (typeof v === 'object' && !Array.isArray(v)) {
        /* v2217 · statt Rohtext {"veraltet_pct":null,…}: je Unterfeld eine
           Zeile, leere fallen weg, Felder aus dem Abgleich auch */
        Object.keys(v).forEach(function (k2) {
          var v2 = v[k2];
          if (v2 === null || v2 === undefined || v2 === '' || typeof v2 === 'object' || ZIEL[k2]) return;
          zeilen.push('<tr><td>' + _esc(NAMEN[k2] || k2.replace(/_/g, ' ')) + '</td><td class="num">' + _esc(typeof v2 === 'number' ? _fmt(v2) : String(v2)) + '</td></tr>');
        });
        return;
      }
      if (typeof v === 'object') {
        text = v.length + ' Einträge';
      } else {
        text = (typeof v === 'number') ? _fmt(v) : String(v);
      }
      if (ZIEL[k] && !VERGLEICHSFELDER[k]) return;   /* v2217: steht im Abgleich */
      var eigen = '';
      /* v2217 · der Vergleich braucht die zweite Zahl: was DealPilot selbst
         rechnet (Anlage 2, im Objekt unter _rnd). Ohne sie ist er keiner. */
      if (k === 'rnd_jahre') {
        var r = (window._currentObjData || {})._rnd;
        if (r && _zahl(r.rnd_jahre) !== null) eigen = 'DealPilot: ' + _fmt(Math.round(_zahl(r.rnd_jahre) * 10) / 10) + ' Jahre' + (r.gnd_jahre ? ' (GND ' + r.gnd_jahre + ')' : '');
      }
      var zeile = '<tr><td>' + _esc(VERGLEICHSFELDER[k] || NAMEN[k] || k.replace(/_/g, ' ')) + '</td>'
                + '<td class="num">' + _esc(text) + '</td>' + (VERGLEICHSFELDER[k] ? '<td class="num" style="color:#7A7370">' + _esc(eigen) + '</td>' : '') + '</tr>';
      if (VERGLEICHSFELDER[k]) vergleich.push(zeile); else zeilen.push(zeile);
    });

    var html = '';
    var _adr = adresseAbweichung(ext), _adrOffen = !!_adr;   /* v4930 · Marcel 25.11.: fremde Adresse wird abgelehnt, kein „trotzdem“ */
    if (_adrOffen) {
      html += '<div class="dpdi-warn" id="dpdi-adr" style="border-color:#B8625C"><strong>\u26A0 Andere Adresse als im Objekt</strong><br>'
        + 'Im Objekt: <b>' + _esc(_adr.obj) + '</b><br>Im Dokument: <b>' + _esc(_adr.dok) + '</b><br>'
        + _esc(_adr.meldung || 'Diese Unterlage gehört nicht zu diesem Objekt. Nicht übernommen.') + ' Lies sie im passenden Objekt ein.</div>';
    }

    if (!a.rechenbar && (a.fehlende_pflichtfelder || []).length) {
      html += '<div class="dpdi-warn"><strong>Fehlende Pflichtangaben:</strong> '
            + _esc(a.fehlende_pflichtfelder.join(', '))
            + '. Ohne sie wird nicht gerechnet, eine Zahl aus Standardwerten '
            + 'saehe richtig aus und wäre es nicht.</div>';
    }

    if ((a.verworfene_werte || []).length) {
      html += '<div class="dpdi-warn"><strong>Unplausible Werte verworfen:</strong> '
            + a.verworfene_werte.map(function (v) {
                return _esc(v.feld) + ' = ' + _esc(v.wert) + ' (erwartet ' + _esc(v.erwartet) + ')';
              }).join(' · ')
            + '</div>';
    }

    var abg = _abgleich(ext).filter(function (z) { return !z.hinweis; });   /* v3029-import */
    /* v3236 · Marcel 09.11.2026: beim Import nur die Felder des gewählten Detailgrads füllen
       (detailgrad.js importErlaubt). Was ausgeblendet ist, steht als Liste darunter und kommt
       beim erneuten Einlesen nach höherer Stufe dazu - leere Felder vorgehakt, abweichende nicht. */
    var _DG = window.DpDetailgrad, _dgAus = [];
    if (_DG && typeof _DG.importErlaubt === 'function') {
      abg = abg.filter(function (z) { if (_DG.importErlaubt(z.feld)) return true; _dgAus.push(z); return false; });
    }
    if (_dgAus.length) {
      html += '<div class="dpdi-hinweis" style="border:1px dashed rgba(42,39,39,.25);border-radius:8px;padding:8px 10px;margin:8px 0">'
        + '<strong>' + _dgAus.length + (_dgAus.length === 1 ? ' Angabe' : ' Angaben') + ' nicht übernommen (Detailgrad ' + _esc(_DG.NAMEN[_DG.stufe()]) + '):</strong> '
        + _dgAus.map(function (z) { return _esc(z.wort) + ' ' + _esc(z.anzeige); }).join(' · ')
        + '. Stellst du den Detailgrad in den Einstellungen höher und liest das Dokument erneut ein, werden diese Felder gefüllt, soweit sie noch leer sind.</div>';
    }
    if (abg.length) {
      var nAbw = abg.filter(function (z) { return z.status === 'abweichung'; }).length;
      var objekt = window._currentObjKey ? 'diesem Objekt' : 'dem offenen Formular';
      html += '<h3 class="dpdi-h3">Abgleich mit ' + objekt + '</h3>'
        + (nAbw ? '<div class="dpdi-warn"><strong>' + nAbw + (nAbw === 1 ? ' Angabe weicht' : ' Angaben weichen') + ' vom Objekt ab.</strong> '
            + 'Sie sind nicht vorgehakt, hak sie an, wenn das Dokument recht hat.</div>' : '')
        + '<table class="dpdi-table" id="dpdi-abgleich"><tr><th></th><th>Feld</th><th>im Dokument</th><th>im Objekt</th></tr>'
        + abg.map(function (z) {
            var farbe = (z.status === 'abweichung' || z.status === 'vivi_abweichung') ? ' style="background:rgba(217,164,65,.14)"' : '';
            var stat = z.status === 'gleich' ? '<span style="color:#3FA56C">' + (z.viviGleich ? 'stimmt mit ViVi überein' : 'gleich') + '</span>' : z.status === 'neu' ? '<span style="color:#7A7370">leer</span>'
              : z.status === 'vivi_abweichung' ? '<b style="color:#b5651d">laut ViVi ' + _esc(z.vivi) + '</b><div style="font-size:11.5px">' + _esc(window.DpViviFelder ? window.DpViviFelder.HINWEIS_ABWEICHUNG : '') + '</div>'
              : '<b style="color:#b5651d">' + _esc(z.ist) + '</b>';
            return '<tr' + farbe + '><td><input type="checkbox" data-feld="' + _esc(z.feld) + '"' + (z.status === 'neu' ? ' checked' : '') + (z.status === 'gleich' ? ' disabled' : '') + '></td>'
              + '<td>' + _esc(z.wort) + '</td><td class="num">' + _esc(z.anzeige) + '</td><td class="num">' + stat + '</td></tr>';
          }).join('') + '</table>'
        + (abg.some(function (z) { return z.status !== 'gleich'; })
            ? '<div class="dpdi-actions" style="margin-top:8px"><button type="button" class="dpdi-btn" id="dpdi-uebernehmen">Ausgewählte übernehmen</button></div>'
            : '<p class="dpdi-hinweis">Alles, was im Objekt schon steht, stimmt mit dem Dokument überein.</p>');
    }

    if (zeilen.length) {
      html += '<h3 class="dpdi-h3">Weitere gelesene Angaben</h3>'
            + '<table class="dpdi-table">' + zeilen.join('') + '</table>';
    }

    if (vergleich.length) {
      html += '<h3 class="dpdi-h3">Ergebnis des fremden Gutachtens</h3>'
            + '<table class="dpdi-table dpdi-table-vgl">' + vergleich.join('') + '</table>'
            + '<p class="dpdi-hinweis">Diese Werte werden <strong>nicht übernommen</strong>. '
            + 'DealPilot rechnet selbst, sie dienen dem Abgleich. Eine übernommene Zahl, '
            + 'die niemand gegenprueft, ist eine Behauptung.</p>';
    }

    html += '<div class="dpdi-actions">'
         +   '<button type="button" class="dpdi-btn dpdi-btn-sec" id="dpdi-json">Rohdaten anzeigen</button>'
         + '</div>'
         + '<pre class="dpdi-json" id="dpdi-json-out" hidden>' + _esc(JSON.stringify(ext, null, 2)) + '</pre>';

    res.hidden = false;
    res.innerHTML = html;

    var ub = document.getElementById('dpdi-uebernehmen');
    if (_adrOffen) {   /* v3279 · Rückfrage offen: nichts angehakt, Übernehmen gesperrt */
      Array.prototype.forEach.call(res.querySelectorAll('#dpdi-abgleich input[type="checkbox"]'), function (cb) { cb.checked = false; });
      if (ub) ub.disabled = true;
      var _aj = document.getElementById('dpdi-adr-ja'), _an = document.getElementById('dpdi-adr-nein');
      if (_an) _an.addEventListener('click', function () { res.innerHTML = ''; res.hidden = true; _status('Abgebrochen: das Dokument gehört nicht zu diesem Objekt. Nichts übernommen.', 'warn'); });
    }
    if (ub) ub.addEventListener('click', function () {
      var n = _uebernehmen(abg);
      ub.disabled = true; ub.textContent = n ? ('✓ ' + n + ' übernommen') : 'Nichts ausgewählt';
      try { if (typeof toast === 'function') toast('✓ ' + n + ' Angaben aus ' + (a.label || 'dem Dokument') + ' übernommen'); } catch (e) {}
    });
    var b = document.getElementById('dpdi-json');
    if (b) b.addEventListener('click', function () {
      var o = document.getElementById('dpdi-json-out');
      if (o) o.hidden = !o.hidden;
    });
  }

  /* v2218h · Marcel 14.10.2026: „das neue Dokumenten-Einlesen sollten wir
     herausnehmen und mit über PDF/Marktbericht-Import integrieren." Der Import
     in object-actions.js ruft dieselbe Auslese und denselben Abgleich - ohne
     dieses Fenster. Eine Auslese, ein Abgleich, zwei Eingänge. */
  async function lesenText(text, dateiname, typ) {
    var r = await Auth.apiCall('/ai/extract-dokument', {
      method: 'POST',
      /* v3016 · 45.000 statt 15.000 Zeichen: ein WEG-Protokoll mit 10 Seiten hat ~28.000, die
         Beschlüsse zur Sanierung standen hinter Zeichen 15.000 */
      body: { text: String(text || '').slice(0, 45000), dateiname: dateiname || '', typ: typ || undefined }
    });
    try { ergebnisNachtragen(r, text); } catch (e) {}
    return r;
  }
  /* v4200 · B7 (Musterhof 8, 23.11.2026): „Nachzahlung 681,00 €“ stand wörtlich in der Hausgeldabrechnung 2022, die KI gab
     abrechnungsergebnis_eur null zurück (2021, 2023, 2024 richtig). Fehlt das Ergebnis einer Jahresabrechnung, wird es aus
     dem Text gelesen, aber nur, wenn genau EIN Betrag hinter „Nachzahlung“ bzw. „Guthaben“ steht. Sonst bleibt es leer. */
  function ergebnisAusText(text) {
    var t = String(text || ''), treffer = {};
    var re = /(nachzahlung|guthaben)[^0-9\n]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})\s*(?:€|eur)/gi, m;
    while ((m = re.exec(t))) { var n = Number(m[2].replace(/\./g, '').replace(',', '.')); if (n > 0) treffer[(/guthaben/i.test(m[1]) ? -1 : 1) * n] = 1; }
    var k = Object.keys(treffer); return k.length === 1 ? Number(k[0]) : null;
  }
  function ergebnisNachtragen(r, text) {
    if (!r || !r.success) return;
    [r].concat(Array.isArray(r.weitere) ? r.weitere : []).forEach(function (t) {
      var ex = t && t.extracted; if (!ex || t.typ !== 'hausgeld' || !/abrechnung/i.test(String(ex.art || ''))) return;
      if (ex.abrechnungsergebnis_eur != null && ex.abrechnungsergebnis_eur !== '') return;
      var e = ergebnisAusText(text); if (e != null) { ex.abrechnungsergebnis_eur = e; ex._ergebnis_aus_text = true; }
    });
  }
  function vergleich(ext) {
    var aus = [];
    Object.keys(VERGLEICHSFELDER).forEach(function (k) {
      var v = (ext || {})[k];
      if (v === null || v === undefined || v === '') return;
      var eigen = '';
      if (k === 'rnd_jahre') {
        var r = (window._currentObjData || {})._rnd;
        if (r && _zahl(r.rnd_jahre) !== null) eigen = _fmt(Math.round(_zahl(r.rnd_jahre) * 10) / 10) + ' Jahre' + (r.gnd_jahre ? ' (GND ' + r.gnd_jahre + ')' : '');
      }
      aus.push({ feld: k, wort: VERGLEICHSFELDER[k], wert: (typeof v === 'number' ? _fmt(v) : String(v)), eigen: eigen });
    });
    return aus;
  }

  window.DokumentImport = {
    oeffnen: oeffnen,
    schliessen: schliessen,
    letztes: function () { return _letzter; },
    lesenText: lesenText,
    abgleich: _abgleich,
    steuerVorschlaege: steuerVorschlaege,   /* v3017 */
    steuerVorschlaegeWirksam: steuerVorschlaegeWirksam, hausgeldNurViVi: hausgeldNurViVi, hgViviHinweis: HG_VIVI_HINWEIS,   /* v5920a */
    sonderumlagenAus: sonderumlagenAus,
    ergebnisAusText: ergebnisAusText,   /* v4200 · B7 */     /* v3092 · N100 */
    hausgeldWahl: hausgeldWahl,             /* v3993 · F22 */
    vergleich: vergleich,
    adresseAbweichung: adresseAbweichung   /* v3279 */
  };

})();
