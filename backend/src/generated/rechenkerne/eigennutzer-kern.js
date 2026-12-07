/* eigennutzer-kern.js · v5130 · KERN EIGENNUTZER-CHECK „Ist das Haus gut?“
   (v5130, KK6: aus dem Demo-Kern v5120ii6 sauber geschnitten. Annahmen in KONFIGURATION,
   Haus-Score Preis 35 · Zustand 35 · Lage 30, Leistbarkeit eigene Ampel, gespiegelt, Prüfer
   tools/eigennutzer-pruefen.mjs. Die alte Demo-Schnittstelle rechne(e, d) bleibt über einen
   Adapter erhalten, damit eigennutzer-qc-demo.js / eigennutzer-app-demo.js weiterlaufen.)
   ─────────────────────────────────────────────────────────────────────────
   Marcel 26.11.2026: Bericht 9,99 €, Einkommen freiwillig, ersparte Miete mit dem
   MITTELWERT der Vergleichsmiete (nicht dem Oberwert der Investorenlogik), bei ETW
   der WEG-Teil (Protokolle, Rücklage, Sonderumlagen) im Kurzurteil.

   Gewichte (Vorschlag Claude, Marcel 26.11.: „ja passt“ zur Trennung):
     HAUS-SCORE „Ist das Haus gut?“  = Preis 35 · Zustand 35 · Lage 30
     LEISTBARKEIT „Passt es zu mir?“ = eigene Ampel (Belastungsquote), NICHT im Haus-Score,
       weil sie etwas über den Käufer sagt, nicht über das Haus.
   Wer die Gewichte ändert, ändert nur GEWICHT unten und lässt tools/eigennutzer-pruefen.mjs laufen.

   EIN KERN LIEST NIE EINSTELLUNGEN. Alles kommt als Parameter. Kaufnebenkosten über
   DealPilotGnotkg (gnotkg.js, Notar/Grundbuch) und den übergebenen GrESt-Satz
   (Aufrufer: DealPilotGrest.forPlz). Gespiegelt ins Backend (tools/rechenkerne-spiegeln.mjs).

   NUR für EFH, ZFH, DHH, RH und ETW. Beim MFH: { ok:false, grund:'mfh' } mit dem Hinweis
   „Für Mehrfamilienhäuser den Modus Vermieten nutzen“.

   Stufenwörter aus ScoreTier (score-tiers.js), wenn geladen, sonst dieselbe Kette lokal. */
(function (root) {
  'use strict';

  var GEWICHT = { preis: 0.35, zustand: 0.35, lage: 0.30 };
  /* ── KONFIGURATION (Annahmen, jede einzeln überschreibbar über den Eingang) ── */
  var STANDARD = {
    tilgung_pct: 2.0,          /* anfängliche Tilgung */
    makler_pct: 3.57,          /* Käuferanteil Maklerprovision inkl. USt (Halbteilung § 656c BGB, häufigster Satz) */
    bewirt_qm: 3.0,            /* Eigennutzer-Kosten, die ein Mieter NICHT trägt: Instandhaltung 1,50 + Rücklage/Versicherungsanteil 1,50 €/m² mtl. */
    wertsteigerung_pct: 1.5,   /* Wertentwicklung p. a. (vorsichtig) */
    mietsteigerung_pct: 2.0,   /* Mietsteigerung p. a. */
    anlagezins_pct: 3.0,       /* Anlagezins des Mieters für Eigenkapital und Differenz */
    jahre: 20,
    /* v5130j KK6 · BETRIEBSKOSTEN des Eigentümers für die Leistbarkeit (Marcel 26.11.2026, Zusatz)
       Grundsteuer, Wasser und Abwasser, Müll, Gebäudeversicherung, Strom Allgemein: pauschal 2,00 €/m² mtl.
       (Marcels Spanne 2,00 bis 2,50, untere Kante). Gegenprobe intern: DMB-Betriebskostenspiegel Abrechnungsjahr
       2024 (erschienen 18.12.2025), Bundesmittel Wasser/Abwasser 0,29, Grundsteuer 0,18, Müll 0,16, Versicherungen
       0,31 €/m² mtl., zusammen rund 1,0 €/m² ohne Heizung. Die Pauschale liegt bewusst darüber (Haus: Niederschlagswasser,
       Schornsteinfeger, Allgemeinstrom, Garten, regionale Spreizung bei Grundsteuer und Wasser). Vorrang: Angabe aus den
       Unterlagen (betriebskosten_monat, bei der ETW das umlagefähige Hausgeld). */
    betriebskosten_qm: 2.0,
    /* Heizung: Endenergie aus dem Energieausweis × Wohnfläche × Preis je Energieträger (ct/kWh brutto, Stand Oktober
       2026, intern: Erdgas 12,2 BDEW 10/2026, Heizöl 14,1 und Fernwärme 15,6 gewichtetes Mittel Sommer 2026,
       Wärmepumpe 27,4 Wärmestromtarif, Pellets 9,3, Strom direkt 37,0 Haushaltsstrom). Beim Wärmepumpen-Ausweis ist
       die Endenergie schon der Strom. Ohne Ausweis: Mitte der Energieklasse, ohne Klasse nach Baujahr. */
    energiepreis_ct: { gas: 12.2, oel: 14.1, fernwaerme: 15.6, waermepumpe: 27.4, pellets: 9.3, strom: 37.0 },
    energiepreis_stand: '2026-10',
    /* Ampel der Belastung (Rate + Eigentümerkosten + Betriebskosten) / Netto. Die übliche Bank-Faustregel „höchstens
       40 % vom Netto“ gilt für die RATE allein (Verbraucherzentrale, Interhyp, Dr. Klein 35 bis 40 %). Eigentümer- und
       Betriebskosten kommen hinzu (130 m²: rund 650 € mtl., bei 5.000 € netto gut 10 Punkte). Deshalb grün bis 40 %,
       gelb bis 50 %, darüber rot. */
    ampel_gruen_pct: 40,
    ampel_gelb_pct: 50
  };
  /* Endenergie kWh/(m²·a) ohne Ausweis: Mitte der Klasse (GEG Anlage 10), sonst grobe Bestandsmittel nach Baujahr */
  var KLASSE_KWH = { 'A+': 25, A: 40, B: 62, C: 87, D: 115, E: 145, F: 180, G: 225, H: 275 };
  function kwhNachBaujahr(bj) { return bj >= 2016 ? 45 : bj >= 2002 ? 80 : bj >= 1995 ? 110 : bj >= 1978 ? 145 : bj >= 1949 ? 180 : 200; }
  function traeger(t) {
    var s = String(t || '').toLowerCase();
    if (/w(ä|ae)rmepumpe|^wp$/.test(s)) return 'waermepumpe';
    if (/fern/.test(s)) return 'fernwaerme';
    if (/(ö|oe)l/.test(s)) return 'oel';
    if (/pellet|holz/.test(s)) return 'pellets';
    if (/strom|nachtspeicher/.test(s)) return 'strom';
    return 'gas';
  }
  /** Heizkosten im Monat: Ausweis, sonst Klasse, sonst Baujahr. Mit Herkunft für die Aufstellung. */
  function heizung(z, wfl, bj, A) {
    z = z || {};
    var tr = traeger(z.energietraeger || z.heizung_art);
    var preise = A.energiepreis_ct || STANDARD.energiepreis_ct;
    var ct = num(preise[tr]) || STANDARD.energiepreis_ct.gas;
    var kwh = num(z.endenergie_kwh), herkunft = 'Energieausweis';
    if (kwh == null) { var kl = String(z.energieklasse || '').toUpperCase().replace(/\s/g, ''); if (KLASSE_KWH[kl] != null) { kwh = KLASSE_KWH[kl]; herkunft = 'Mitte der Energieklasse ' + kl; } }
    if (kwh == null) { kwh = kwhNachBaujahr(bj); herkunft = 'Annahme nach Baujahr ' + bj; }
    return { monat: kwh * wfl * ct / 100 / 12, kwh_qm: kwh, traeger: tr, ct: ct, herkunft: herkunft };
  }

  var ARTEN = ['efh', 'zfh', 'dhh', 'rh', 'etw'];
  var MFH_HINWEIS = 'Für Mehrfamilienhäuser den Modus Vermieten nutzen.';

  function num(v) { if (v == null || v === '') return null; var n = Number(v); return isFinite(n) ? n : null; }
  function r0(x) { return Math.round(x); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function lin(x, pts) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    }
    return pts[pts.length - 1][1];
  }
  function klemm(x) { return Math.max(0, Math.min(100, x)); }
  function stufe(s) {
    var T = root.ScoreTier;
    if (T && typeof T.stufe === 'function') { var t = T.stufe(s); if (t && t.wort) return { wort: t.wort, versal: t.versal || t.wort.toUpperCase() }; }
    var w = s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 50 ? 'Solide' : s >= 35 ? 'Schwach' : 'Kritisch';
    return { wort: w, versal: w.toUpperCase() };
  }
  function eur(n) { return (n < 0 ? '−' : '') + Math.round(Math.abs(n)).toLocaleString('de-DE') + ' €'; }
  function komma(x, d) { return x.toFixed(d == null ? 1 : d).replace('.', ','); }

  /* ── Kaufnebenkosten ─────────────────────────────────────────────── */
  function nebenkosten(kp, darlehen, grestPct, maklerPct) {
    var G = root.DealPilotGnotkg;
    var grest = kp * (num(grestPct) != null ? grestPct : 6.5) / 100;
    var notar = G ? (G.notar(kp, darlehen) || {}).eur : kp * 0.015;
    var gb = G ? (G.grundbuch(kp, darlehen) || {}).eur : kp * 0.005;
    var makler = kp * (num(maklerPct) != null ? maklerPct : STANDARD.makler_pct) / 100;
    var summe = grest + notar + gb + makler;
    return { grest: r0(grest), notar: r0(notar), grundbuch: r0(gb), makler: r0(makler), summe: r0(summe), pct: r2(summe / kp * 100),
      gnotkg: !!G };
  }

  /* ── Zustand nach Baujahr (gekürzt aus besichtigung.js) + Merkmale ─ */
  /* pp6 · Zustand als Stufe wie im Deal-Check, mit Punkten nach Anlage 2 ImmoWertV (Modernisierungsgrad):
     nicht modernisiert ≤ 1, mittel 6 bis 10, überwiegend 11 bis 17, umfassend ≥ 18 (Mitte je Band, wie modernisierung-herkunft.js). */
  var ZSTUFE = {
    unsaniert:    { punkte: 0,  text: 'unsaniert', wort: 'nicht modernisiert' },
    teilweise:    { punkte: 8,  text: 'teilweise modernisiert', wort: 'mittlerer Modernisierungsgrad' },
    ueberwiegend: { punkte: 14, text: 'überwiegend modernisiert', wort: 'überwiegend modernisiert' },
    kernsaniert:  { punkte: 19, text: 'kernsaniert', wort: 'umfassend modernisiert' }
  };
  function zustand(bj, z, objektart, weg) {
    var s, punkte;
    if (bj >= 2010) { s = 90; punkte = ['Gewährleistung und Bauabnahme prüfen', 'Lüftungsanlage und Wartung', 'Energieausweis mit Bedarfswerten']; }
    else if (bj >= 1995) { s = 78; punkte = ['Wärmedämmfassade auf Risse prüfen', 'Fenster und Lüftung', 'Heizung: Alter, Wartung und Effizienz prüfen']; }
    else if (bj >= 1978) { s = 62; punkte = ['Asbest möglich bis 1993', 'Flachdach und Isolierglas', 'Heizung oft schon über 30 Jahre']; }
    else if (bj >= 1949) { s = 48; punkte = ['Asbest, PCB und Bleileitungen möglich', 'kaum Dämmung, hohe Energiekosten', 'Elektrik und Bäder oft veraltet']; }
    else { s = 42; punkte = ['Holzbalkendecken und Feuchte', 'Elektrik erneuern', 'Denkmalschutz prüfen']; }
    var hinweise = [];
    z = z || {};
    var zs = z.stufe && ZSTUFE[z.stufe] ? ZSTUFE[z.stufe] : null;
    /* v5240f1 · eigene Modernisierungspunkte des Objekts (App, Reiter Objekt) statt der Bandmitte: Text und Punkte nach Anlage 2.
       v5270f4 · seit Marcels Freigabe 30.11.2026 bestimmen die GENAUEN Punkte auch den Score (nicht mehr die Stufe):
       Grad nach Anlage 2 ImmoWertV aus DpModernisierung.grad() (modernisierung-herkunft.js), wo geladen, sonst dieselben Grenzen.
       ab 6 Punkten (mittlerer Grad) hebt die Modernisierung auf 40 + 2,5 je Punkt, 2 bis 5 Punkte (kleine Modernisierungen
       im Rahmen der Instandhaltung) weder Hebung noch Abzug, unter 2 Punkten der Abzug wie unsaniert.
       Der Haus-Check der Landing gibt keine Punkte mit und rechnet wie bisher mit der Bandmitte der Stufe. */
    var mpEigen = num(z.mod_punkte);
    if (mpEigen != null && mpEigen >= 0 && mpEigen <= 20) {
      var DM = root.DpModernisierung;
      var band = DM && DM.grad ? DM.grad(mpEigen) : (mpEigen >= 17.5 ? 'umfassend modernisiert' : mpEigen >= 10.5 ? 'überwiegend modernisiert' : mpEigen >= 5.5 ? 'mittlerer Modernisierungsgrad' : mpEigen >= 1.5 ? 'kleine Modernisierungen im Rahmen der Instandhaltung' : 'nicht modernisiert');
      var txt = { 'nicht modernisiert': 'unsaniert', 'kleine Modernisierungen im Rahmen der Instandhaltung': 'mit kleinen Modernisierungen',
        'mittlerer Modernisierungsgrad': 'teilweise modernisiert', 'überwiegend modernisiert': 'überwiegend modernisiert', 'umfassend modernisiert': 'kernsaniert' }[band] || (zs ? zs.text : 'modernisiert');
      zs = { punkte: Math.round(mpEigen * 10) / 10, eigen: Math.round(mpEigen * 10) / 10, text: txt, wort: band, genau: true };
    }
    if (zs) {
      /* Modernisierung hebt den Zustand auf das Niveau ihrer Punkte (40 + 2,5 je Punkt), unsaniert senkt ihn bei älteren Häusern */
      var sMod = 40 + zs.punkte * 2.5;
      var hebt = zs.genau ? zs.punkte >= 5.5 : zs.punkte >= 8;
      var neutral = zs.genau && zs.punkte >= 1.5 && zs.punkte < 5.5;
      if (hebt) s = Math.max(s, sMod); else if (!neutral && bj < 2010) s -= bj < 1995 ? 8 : 4;
      hinweise.push('Zustand ' + zs.text + ' (deine Angabe), nach Anlage 2 ImmoWertV ' + komma(zs.eigen != null ? zs.eigen : zs.punkte, zs.eigen != null && zs.eigen % 1 ? 1 : 0) + ' Punkte, ' + zs.wort + '.');
    }
    var ek = z.energieklasse ? String(z.energieklasse).toUpperCase() : null;
    if (ek) {
      var ekAdj = { 'A+': 10, A: 8, B: 5, C: 2, D: 0, E: -4, F: -8, G: -12, H: -15 }[ek];
      if (ekAdj != null) { s += ekAdj; if (ekAdj <= -8) hinweise.push('Energieklasse ' + ek + ': hohe Energiekosten, Sanierung einplanen.'); }
    }
    var hz = num(z.heizung_baujahr), jetzt = num(z.stichjahr) || new Date().getFullYear();
    if (hz != null && jetzt - hz >= 30) { s -= 8; hinweise.push('Heizung von ' + hz + ': über 30 Jahre alt, Erneuerung einplanen. Eine Austauschpflicht gibt es seit dem 29.07.2026 nicht mehr.'); }   /* v6420 · § 72 GEG gestrichen, BGBl. 2026 I Nr. 226 */
    if (z.renovierungsbeduerftig) { s -= 12; hinweise.push('Laut Unterlagen renovierungsbedürftig.'); }
    var risk = num(z.risiken_n); if (risk) { s -= Math.min(15, risk * 4); hinweise.push(risk + (risk === 1 ? ' Risiko' : ' Risiken') + ' aus den Unterlagen.'); }
    if (objektart === 'etw' && weg) {
      if (num(weg.sonderumlage_eur) > 0) { s -= 10; hinweise.push('Sonderumlage ' + eur(weg.sonderumlage_eur) + ' laut Protokoll.'); }
      var rq = num(weg.ruecklage_eur_qm);
      if (rq != null && rq < 10) { s -= 8; hinweise.push('Rücklage nur ' + komma(rq) + ' €/m², eher knapp.'); }
      if (weg.sanierung_beschlossen) { s -= 5; hinweise.push('Beschlossene Sanierung in der Gemeinschaft: ' + String(weg.sanierung_beschlossen) + '.'); }
    }
    return { score: r0(klemm(s)), punkte: punkte, hinweise: hinweise, mod_punkte: zs ? (zs.eigen != null ? zs.eigen : zs.punkte) : null, stufe: zs ? (z.stufe || null) : null, grad: zs ? zs.wort : null };
  }

  /* ── Preis: Kaufpreis gegen Wert und gegen ersparte Miete ─────────── */
  function preis(kp, wert, faktor) {
    var sFak = faktor != null ? r0(lin(faktor, [[18, 100], [22, 85], [26, 65], [30, 45], [35, 20], [40, 5]])) : null;
    var w = wert && num(wert.betrag) > 0 ? num(wert.betrag) : null;
    if (w == null) return sFak == null ? null : { score: sFak, faktor_score: sFak, wert_score: null, abweichung_pct: null };
    var abw = (kp / w - 1) * 100;
    var sWert = r0(lin(abw, [[-15, 100], [0, 82], [10, 58], [20, 32], [35, 5]]));
    if (sFak == null) return { score: sWert, faktor_score: null, wert_score: sWert, abweichung_pct: r2(abw), ohne_miete: true };
    return { score: r0(sWert * 0.6 + sFak * 0.4), faktor_score: sFak, wert_score: sWert, abweichung_pct: r2(abw) };
  }

  /* ── Hauptrechnung ───────────────────────────────────────────────── */
  function rechne(e) {
    e = e || {};
    var kp = num(e.kaufpreis), wfl = num(e.wfl), bj = num(e.baujahr);
    if (!(kp > 0) || !(wfl > 0) || !(bj > 1000)) return { ok: false, fehlt: ['kaufpreis', 'wfl', 'baujahr'].filter(function (k) { return !(num(e[k]) > 0); }) };
    var A = {}; for (var k in STANDARD) A[k] = num(e[k]) != null ? num(e[k]) : STANDARD[k];
    var art = String(e.objektart || 'efh').toLowerCase();
    if (ARTEN.indexOf(art) < 0) return { ok: false, grund: art === 'mfh' ? 'mfh' : 'objektart', hinweis: art === 'mfh' ? MFH_HINWEIS : 'Der Eigennutzer-Check gilt für Einfamilien-, Zweifamilien-, Doppel- und Reihenhäuser und Eigentumswohnungen.' };
    var ek = num(e.ek) || 0, netto = num(e.netto);
    var zins = num(e.zins_pct); if (zins == null) zins = 4.0;

    /* Darlehen: Kaufpreis + Nebenkosten − EK; Nebenkosten hängen über Notar/Grundbuch am Darlehen → zwei Durchläufe */
    var nk = nebenkosten(kp, 0, e.grest_pct, e.makler_pct);
    /* v5240f1 · Sanierung beim Kauf (App: Feld san) wird mitfinanziert wie im Reiter Investition. Ohne Angabe 0, die Landing gibt keine mit. */
    var san = Math.max(0, num(e.sanierung) || 0);
    var darlehen = Math.max(0, kp + nk.summe + san - ek);
    nk = nebenkosten(kp, darlehen, e.grest_pct, e.makler_pct);
    /* v5250f2 · App: die Kaufnebenkosten des Objekts in Euro (Reiter Investition, Notar und Grundbuch dort nach derselben
       Gebührenordnung), statt sie hier ein zweites Mal zu rechnen (gemessen F1: 33.421 gegen 34.882 €). Die Landing gibt keine mit. */
    var nkE = e.nebenkosten_eur;
    /* v5410h3 · auch 0 € aus dem Objekt gilt (Reiter Investition mit 0 %), sonst rechnete der Kern still eigene Nebenkosten
       dazu (gemessen 2026-1132: 25.224 € statt 0 €). Die Landing gibt keine mit. */
    if (nkE && typeof nkE === 'object' && (num(nkE.summe) > 0 || (nkE.objekt === true && num(nkE.summe) === 0))) {
      nk = { grest: r0(num(nkE.grest) || 0), notar: r0(num(nkE.notar) || 0), grundbuch: r0(num(nkE.grundbuch) || 0), makler: r0(num(nkE.makler) || 0),
        sonstige: r0(num(nkE.sonstige) || 0), summe: r0(num(nkE.summe)), pct: r2(num(nkE.summe) / kp * 100), gnotkg: !!nkE.gnotkg, objekt: true };
    }
    darlehen = Math.max(0, kp + nk.summe + san - ek);
    var tilg = num(e.tilgung_pct); if (tilg == null || tilg < 0.5 || tilg > 10) tilg = A.tilgung_pct;   /* pp6 · eigene Tilgung, sonst 2 % */
    var rate = darlehen * (zins + tilg) / 100 / 12;
    var bewirt = wfl * A.bewirt_qm;
    if (art === 'etw' && e.weg && num(e.weg.hausgeld_nicht_umlagefaehig) != null) bewirt = num(e.weg.hausgeld_nicht_umlagefaehig);
    /* Betriebskosten: Heizung + übrige. Vorrang Unterlagen (Exposé: heizkosten_monat, betriebskosten_monat. ETW: umlagefähiges
       Hausgeld, das die Heizung meist schon enthält, ausser weg.heizung_im_hausgeld === false, etwa bei Gasetagenheizung) */
    var heiz = heizung(e.zustand, wfl, bj, A), heizMonat = heiz.monat, heizHerkunft = heiz.herkunft;
    var uebrig = wfl * A.betriebskosten_qm, uebrigHerkunft = 'Pauschale ' + komma(A.betriebskosten_qm, 2) + ' €/m²';
    /* Schnittstelle ortsgenaue Werte (Marcel 26.11.2026: eine Datenbank folgt, die Pauschale bleibt Rückfall):
       e.nebenkosten_qm = Zahl oder { wert: €/m² mtl., herkunft: 'Text für die Aufstellung' }. Rangfolge:
       Unterlagen (betriebskosten_monat, umlagefähiges Hausgeld) > ortsgenauer Wert > Pauschale. */
    var nkq = e.nebenkosten_qm, nkqW = nkq != null && typeof nkq === 'object' ? num(nkq.wert) : num(nkq);
    /* pp6 · die Posten einzeln (nkq.posten: [{ id, name, qm, herkunft: 'gemeinde'|'land'|'bund' }]), nur solange der ortsgenaue
       Wert gilt. Werte aus den Unterlagen ersetzen die Summe, dann gibt es keine Posten. */
    var HK = { gemeinde: 'je Gemeinde', kreis: 'je Kreis', land: 'Landesmittel', bund: 'Bundesschnitt' }, uebrigPosten = [];
    if (nkqW != null && nkqW > 0 && nkqW < 20) {
      uebrig = wfl * nkqW; uebrigHerkunft = (nkq && typeof nkq === 'object' && nkq.herkunft ? String(nkq.herkunft).slice(0, 80) : 'ortsüblicher Wert') + ', ' + komma(nkqW, 2) + ' €/m²';
      if (nkq && typeof nkq === 'object' && Array.isArray(nkq.posten)) uebrigPosten = nkq.posten.filter(function (p) { return p && num(p.qm) != null; }).map(function (p) {
        var eurP = num(p.eur_monat) != null ? num(p.eur_monat) : num(p.qm) * wfl;
        return { k: 'nk_' + String(p.id || ''), l: 'davon ' + String(p.name || ''), eur: r0(eurP), herkunft: HK[p.herkunft] || 'Bundesschnitt', teil: true };
      });
      /* Summe aus den Posten, damit Zeilen und Summe auf den Euro übereinstimmen (Grundgebühr Wasser ist absolut, nicht je m²) */
      if (uebrigPosten.length) uebrig = uebrigPosten.reduce(function (s, p) { return s + p.eur; }, 0);
    }
    var hgU = art === 'etw' && e.weg ? num(e.weg.hausgeld_umlagefaehig) : null;
    if (num(e.betriebskosten_monat) != null) { uebrig = num(e.betriebskosten_monat); uebrigHerkunft = 'aus den Unterlagen'; uebrigPosten = []; }
    if (hgU != null) {
      uebrig = hgU; uebrigHerkunft = 'umlagefähiges Hausgeld'; uebrigPosten = [];
      if (e.weg.heizung_im_hausgeld !== false) { heizMonat = 0; heizHerkunft = 'im Hausgeld enthalten'; }
    }
    if (num(e.heizkosten_monat) != null) { heizMonat = num(e.heizkosten_monat); heizHerkunft = 'aus den Unterlagen'; }

    /* Ersparte Miete = MITTELWERT der Vergleichsmiete (+ Hauszuschlag laut Mietspiegel bei Häusern) */
    var vm = num(e.vergleichsmiete_qm);
    var zuschlag = art === 'etw' ? 0 : (num(e.hauszuschlag_pct) || 0);
    var mieteQm = vm != null ? vm * (1 + zuschlag / 100) : null;
    var miete = mieteQm != null ? mieteQm * wfl : null;
    var faktor = miete ? kp / (miete * 12) : null;

    /* D10 · 30.11.2026 · Prüfbericht D9 Befund 7: ohne Miete kein angenommener Faktor 26 mehr. Die Preisgruppe rechnet
       dann nur mit dem Wert und sagt das (ohne_miete). */
    var pr = faktor != null ? preis(kp, e.wert, faktor) : (e.wert ? preis(kp, e.wert, null) : null);
    var zu = zustand(bj, e.zustand, art, e.weg);
    var lage = num(e.lage_score);

    /* Haus-Score: nur vorhandene Gruppen, Gewichte neu verteilt */
    var teile = [], summeW = 0, summe = 0;
    if (pr) { teile.push(['preis', pr.score]); }
    teile.push(['zustand', zu.score]);
    if (lage != null) teile.push(['lage', klemm(lage)]);
    teile.forEach(function (t) { summeW += GEWICHT[t[0]]; summe += GEWICHT[t[0]] * t[1]; });
    var haus = r0(summe / summeW);

    /* Leistbarkeit (eigene Ampel) */
    /* v5130j · Belastung = (Rate + Eigentümerkosten + Betriebskosten) / Netto */
    var wohnkosten = rate + bewirt + heizMonat + uebrig;
    var quote = netto > 0 ? wohnkosten / netto * 100 : null;
    var ampel = quote == null ? null : quote <= A.ampel_gruen_pct ? 'gruen' : quote <= A.ampel_gelb_pct ? 'gelb' : 'rot';
    var aufstellung = [
      { k: 'rate', l: 'Rate (Zins und Tilgung)', eur: r0(rate) },
      { k: 'eigentuemer', l: art === 'etw' && e.weg && num(e.weg.hausgeld_nicht_umlagefaehig) != null ? 'Eigentümerkosten (nicht umlagefähiges Hausgeld)' : 'Eigentümerkosten (Instandhaltung, Rücklage)', eur: r0(bewirt) },
      { k: 'heizung', l: 'Heizung', eur: r0(heizMonat), herkunft: heizHerkunft },
      { k: 'uebrige', l: 'Übrige Nebenkosten (Grundsteuer, Wasser, Müll, Versicherung, Strom Allgemein)', eur: r0(uebrig), herkunft: uebrigHerkunft }
    ].concat(uebrigPosten, [
      { k: 'summe', l: 'Summe im Monat', eur: r0(wohnkosten), summe: true }
    ]);

    /* Kaufen gegen Mieten über A.jahre */
    var reihe = [], wert = kp, schuld = darlehen, depot = ek, mieteJ = miete ? miete * 12 : null, jahr = null;
    if (mieteJ) for (var t = 0; t <= A.jahre; t++) {
      var kauf = wert - schuld;
      reihe.push({ jahr: t, kaufen: r0(kauf), mieten: r0(depot) });
      if (jahr == null && t > 0 && kauf >= depot) jahr = t;
      var zinsJ = schuld * zins / 100, tilgJ = Math.min(schuld, rate * 12 - zinsJ);
      schuld = Math.max(0, schuld - tilgJ);
      wert *= 1 + A.wertsteigerung_pct / 100;
      /* Betriebskosten (Heizung, übrige) zahlt ein Mieter genauso, sie heben sich auf: nur Rate + Eigentümerkosten */
      depot = depot * (1 + A.anlagezins_pct / 100) + Math.max(0, (rate + bewirt) * 12 - mieteJ);
      mieteJ *= 1 + A.mietsteigerung_pct / 100;
    }

    /* Kurzurteil, Sätze ohne Gedankenstrich und Semikolon */
    var urteil = [];
    var st = stufe(haus);
    urteil.push('Das Haus ist insgesamt ' + st.wort.toLowerCase() + ' (' + haus + ' von 100).');
    if (pr && pr.abweichung_pct != null) urteil.push(pr.abweichung_pct > 0
      ? 'Der Kaufpreis liegt ' + komma(pr.abweichung_pct) + ' % über dem ermittelten Wert.'
      : 'Der Kaufpreis liegt ' + komma(-pr.abweichung_pct) + ' % unter dem ermittelten Wert.');
    if (faktor) urteil.push('Du zahlst ' + komma(faktor) + ' Jahresmieten für das, was du an Miete sparst.');
    zu.hinweise.slice(0, art === 'etw' ? 4 : 2).forEach(function (h) { urteil.push(h); });
    if (ampel) urteil.push('Rate und alle Wohnkosten zusammen liegen bei ' + r0(quote) + ' % vom Netto-Einkommen' + (ampel === 'gruen' ? ', das ist gut tragbar.' : ampel === 'gelb' ? ', das ist knapp.' : ', das ist zu hoch.'));
    if (reihe.length) urteil.push(jahr ? 'Kaufen ist nach ' + (jahr === 1 ? 'einem Jahr' : jahr + ' Jahren') + ' günstiger als mieten.' : 'In ' + A.jahre + ' Jahren wird Kaufen hier nicht günstiger als mieten.');   /* D8 · „1 Jahren“ */

    return {
      ok: true, version: 'v5150pp6',
      haus: { score: haus, stufe: st, gewichte: GEWICHT,
        gruppen: { preis: pr, zustand: zu, lage: lage != null ? { score: r0(klemm(lage)) } : null } },
      leistbarkeit: { quote: quote != null ? r2(quote) : null, ampel: ampel, wohnkosten: r0(wohnkosten), netto: netto, aufstellung: aufstellung,
        grenzen: { gruen: A.ampel_gruen_pct, gelb: A.ampel_gelb_pct }, betriebskosten: r0(heizMonat + uebrig),
        heizung: { kwh_qm: heiz.kwh_qm, traeger: heiz.traeger, ct: heiz.ct, herkunft: heizHerkunft } },
      finanzierung: { zins_pct: zins, tilgung_pct: tilg, bindung_jahre: num(e.bindung_jahre) || 10, zins_herkunft: e.zins_herkunft || null, darlehen: r0(darlehen), rate: r0(rate), ltv_pct: r2(darlehen / kp * 100), bewirt: r0(bewirt), sanierung: san > 0 ? r0(san) : null },
      nebenkosten: nk,
      miete: { vergleich_qm: vm, hauszuschlag_pct: zuschlag || (num(e.hauszuschlag_enthalten_pct) || 0), hauszuschlag_enthalten: !zuschlag && num(e.hauszuschlag_enthalten_pct) > 0, qm: mieteQm != null ? r2(mieteQm) : null, monat: miete != null ? r0(miete) : null,
        faktor: faktor != null ? r2(faktor) : null, basis: 'Mittelwert der Vergleichsmiete' },
      kaufen_mieten: { reihe: reihe, jahr: jahr, annahmen: { wertsteigerung_pct: A.wertsteigerung_pct, mietsteigerung_pct: A.mietsteigerung_pct, anlagezins_pct: A.anlagezins_pct } },
      urteil: urteil
    };
  }


  /* ── ADAPTER für die Demo-Schnittstelle v5120ii6: rechne(e, d) ─────────
     e = { kp, wfl, bj, ek, netto, plz, objektart }, d = Ergebnis von daten(): { zinsFn, mieteQm, makro, leer, bev, gebiet, quelle }.
     Liefert die alte Form (gesamt, gruppen[4], reihe {t,kauf,mieten} …) aus dem neuen Kern. gesamt = HAUS-Score
     (ohne Leistbarkeit), die Gruppe Leistbarkeit trägt nur die Ampel-Zahl. */
  function lageAusMarkt(d) {
    if (!d || d.makro == null) return null;
    return klemm(d.makro + (d.leer === 'gut' ? 6 : d.leer === 'schlecht' ? -6 : 0) + (d.bev > 0.3 ? 4 : d.bev < -0.3 ? -4 : 0));
  }
  function rechneDemo(e, d) {
    e = e || {}; d = d || {};
    var kp = num(e.kp), ek = num(e.ek) || 0;
    var ltv0 = kp > 0 ? Math.max(0, kp * 1.1 - ek) / kp * 100 : 80;
    var bindung = [5, 10, 15, 20].indexOf(Number(e.bindung)) >= 0 ? Number(e.bindung) : 10;
    var zins = typeof d.zinsFn === 'function' ? d.zinsFn(ltv0, bindung) : num(d.zins), zinsHer = d.zinsLive ? 'tagesaktuell' : 'Durchschnitt, nicht tagesaktuell';
    if (num(e.zins_eigen) != null && num(e.zins_eigen) > 0 && num(e.zins_eigen) < 15) { zins = num(e.zins_eigen); zinsHer = e.zins_text ? String(e.zins_text) : 'deine Angabe'; }   /* v5410h3 · zins_text: Mittel aus mehreren Darlehen */
    var art = String(e.objektart || 'efh').toLowerCase();
    var r = rechne({ kaufpreis: kp, wfl: e.wfl, baujahr: e.bj, objektart: art, ek: ek, netto: e.netto, sanierung: e.sanierung, nebenkosten_eur: e.nebenkosten_eur,   /* v5250f2 */
      zins_pct: zins, tilgung_pct: e.tilgung, bindung_jahre: bindung, zins_herkunft: zinsHer, grest_pct: e.grest_pct, vergleichsmiete_qm: d.mieteQm,
      /* D7 · 30.11.2026 · EINE Haus-Regel: die Route rechnet das Haus selbst (Regel des Mietspiegels bzw. abgeleiteter
         Hauszuschlag, werte.js hausWerteAnwenden; D8: Näherung mit gemessenem Hausansatz, hausAnsatzAufNaeherung).
         Der pauschale Zuschlag von 15 % entfällt, angezeigt wird der Zuschlag der Route. */
      hauszuschlag_pct: e.hauszuschlag_pct != null ? e.hauszuschlag_pct : 0,
      hauszuschlag_enthalten_pct: d.hausZuschlagPct || null,
      lage_score: lageAusMarkt(d), zustand: e.zustand, weg: e.weg, wert: e.wert,
      /* nn6 · ortsgenaue Nebenkosten (ohne Heizung), Rückfall bleibt die Pauschale im Kern */
      nebenkosten_qm: d.nebenkosten && d.nebenkosten.qm > 0 ? { wert: d.nebenkosten.qm, posten: d.nebenkosten.posten || null,
        herkunft: (d.nebenkosten.ortsgenau && d.nebenkosten.ortsgenau.length ? 'teils ortsgenau, übrige Posten Durchschnitt' : 'Durchschnittswerte') } : null });
    if (!r.ok) return r;
    var G = r.haus.gruppen, L = r.leistbarkeit;
    var leistS = L.quote == null ? null : r0(lin(L.quote, [[30, 100], [35, 90], [40, 72], [45, 50], [50, 30], [60, 5]]));
    return {
      ok: true, kern: r, gesamt: r.haus.score, stufe: r.haus.stufe, zins: r.finanzierung.zins_pct, rate: r.finanzierung.rate,
      bew: r.finanzierung.bewirt, miete: r.miete.monat, faktor: r.miete.faktor, quote: L.quote, ampel: L.ampel,
      darlehen: r.finanzierung.darlehen, ltv: r.finanzierung.ltv_pct, jahr: r.kaufen_mieten.jahr,
      reihe: r.kaufen_mieten.reihe.map(function (p) { return { t: p.jahr, kauf: p.kaufen, mieten: p.mieten }; }),
      gebiet: d.gebiet, quelle: d.quelle, miete_ende: d.mieteEnde || null, ort_unklar: !!d.ortUnklar, gemeinden: d.gemeinden || null, nebenkosten: r.nebenkosten, urteil: r.urteil,
      gruppen: [
        { k: 'Preis', s: G.preis ? G.preis.score : null, t: r.miete.faktor ? 'Du zahlst ' + komma(r.miete.faktor) + ' Jahresmieten. Üblich sind rund 22 bis 26.' : (G.preis && G.preis.ohne_miete ? 'Nur am Wert gemessen, ohne Vergleichsmiete.' : 'Ohne Vergleichsmiete keine Preiseinordnung.') },
        { k: 'Zustand', s: G.zustand.score, t: 'Baujahr ' + e.bj + ': ' + G.zustand.punkte[0] + '.', punkte: G.zustand.punkte.concat(G.zustand.hinweise) },
        { k: 'Lage', s: G.lage ? G.lage.score : null, t: d.makro != null ? 'Makrolage ' + d.makro + ' von 100, Leerstand ' + (d.leer === 'gut' ? 'niedrig' : 'erhöht') + '.' : 'Keine Lagedaten.' },
        { k: 'Leistbarkeit', s: leistS, ampel: L.ampel, eigen: true, t: L.quote == null ? 'Netto-Einkommen eintragen, dann rechnen wir die Belastung.' : 'Wohnkosten ' + r0(L.quote) + ' % vom Netto-Einkommen.' }
      ]
    };
  }

  /* ── Datenholer der Demo (Browser, öffentliche Endpunkte). Kein Rechenteil. ── */
  /* D8 · 30.11.2026 · Prüfbericht D7 Befund 2: hier stand miete 7,87 (Bielefeld) als Rückfall, wenn die Route keine
     Vergleichsmiete lieferte - auf der Landing als „DealPilot-Näherung mit Hauszuschlag“ beschriftet. Ohne Vergleichsmiete
     rechnet der Haus-Check jetzt ohne ersparte Miete und sagt es (quelle 'keine'). Kein Treffer heißt kein Wert. */
  /* D10 · 30.11.2026 · Prüfbericht D9 Befund 4: auch Makrolage 51, Leerstand „gut“, Bevölkerung und „Bielefeld, Stadt“
     waren erfundene Rückfälle, die in Adresse und Lage-Score eingingen. Ohne Daten steht „nicht ermittelt“. Der Zins
     bleibt als Rückfall, weil er nur die Vorbelegung der Finanzierung ist und im Ergebnis als Zins genannt wird. */
  var RUECK = { zins: 4.09, miete: null, makro: null, leer: null, bev: null, gebiet: null, quelle: 'keine' };
  function daten(plz, bj, wfl, opt) {
    opt = opt || {};
    var d = { zinsFn: function () { return RUECK.zins; }, mieteQm: RUECK.miete, makro: RUECK.makro, leer: RUECK.leer, bev: RUECK.bev, gebiet: RUECK.gebiet, quelle: RUECK.quelle };
    if (typeof fetch !== 'function' || typeof location === 'undefined') return Promise.resolve(d);
    /* App-Domain: dort liegt /api/v1. Auf der Landing (dealpilot.immo, staging.dealpilot.immo) die passende App-Domain. */
    var h = location.hostname, API = (/^app\./.test(h) || /localhost|127\.0\.0\.1/.test(h) ? (location.origin || '')
      : /staging/.test(h) ? 'https://app.staging.dealpilot.immo' : 'https://app.dealpilot.immo') + '/api/v1';
    var z = fetch(API + '/market-rates/bauzins').then(function (r) { return r.json(); }).then(function (j) {
      var IR = j.indicativeRates || {}, st = j.stufen_ltv || { premium: 60, standard: 80, schwach: 90, voll: 100 };
      /* pp6 · Zins zur gewählten Zinsbindung (5, 10, 15, 20 Jahre), Beleihungsstufe aus dem Auslauf */
      /* v5440h5b · Stand und angebotene Zinsbindungen für den Satz zum Anschluss im Haus-Bericht */
      if (IR['10']) { d.zinsStand = j.abgerufen || null; d.zinsBindungen = Object.keys(IR).map(Number).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
        d.zinsLive = j.quelle === 'live';
        /* v5640 · landing-dealcheck-zustand-1 (Marcel 02.12.2026): stufenlos wie die App. Dieselbe Rechnung wie
           js/indicative-zins.js dpBauzinsRechnen (Bund + Aufschlag + K + Zuschlag linear aus den Stützstellen) mit der Formel
           derselben Antwort. Vorher Stufen 60/80/90 %: bei 70 % 4,15 statt 4,05, bei 85 % 4,37 statt 4,26.
           Ohne indicative-zins.js (Kern im Backend, Prüfer) oder ohne Formel: die Stufe wie bisher. */
        var FORMEL = j.formel || null;
        d.zinsFn = function (ltv, bindung) {
          var R = root.dpBauzinsRechnen;
          if (FORMEL && typeof R === 'function' && num(ltv) > 0) { var w = R(FORMEL, bindung || 10, num(ltv)); if (w != null && isFinite(w)) return w; }
          var ir = IR[String(bindung || 10)] || IR['10']; var k = ltv <= st.premium ? 'premium' : ltv <= st.standard ? 'standard' : ltv <= st.schwach ? 'schwach' : 'voll'; return ir[k]; }; }
    }).catch(function () {});
    var m = fetch(API + '/market-stats/schnellcheck?plz=' + encodeURIComponent(plz) + '&baujahr=' + bj + '&wfl=' + wfl + (num(opt.mod_punkte) != null ? '&mod_punkte=' + num(opt.mod_punkte) : '')
      /* D5 · R2 · Objektart (und Wohnungen) an die Route: Haus ab 180 m² mit Ersatzklasse, Haus-Regel des Mietspiegels */
      + (/^(efh|zfh|dhh|rh|etw|haus)$/.test(String(opt.objektart || '').toLowerCase()) ? '&objektart=' + String(opt.objektart).toLowerCase() : '')
      + (num(opt.einheiten) > 0 ? '&einheiten=' + Math.round(num(opt.einheiten)) : '')
      /* D10 · Befund 4: bei mehrdeutiger PLZ der gewählte Ort */
      + (opt.ort ? '&ort=' + encodeURIComponent(String(opt.ort).slice(0, 60)) : ''))
      .then(function (r) { return r.json(); }).then(function (j) {
        if (j.vergleichsmiete && j.vergleichsmiete.qm) { d.mieteQm = j.vergleichsmiete.qm; d.mieteEinordnung = j.vergleichsmiete.einordnung || null; d.quelle = j.vergleichsmiete.quelle === 'mietspiegel' ? 'Mietspiegel' : 'DealPilot-Näherung' + (j.vergleichsmiete.kalibrierung_text ? ', ' + String(j.vergleichsmiete.kalibrierung_text) : '');   /* M3 */
          d.hausRegelEnthalten = !!j.vergleichsmiete.haus_regel_enthalten;   /* D5 · R2 */
          d.hausZuschlagPct = Number(j.vergleichsmiete.haus_zuschlag_pct) > 0 ? Number(j.vergleichsmiete.haus_zuschlag_pct) : null; }   /* D7 */
        if (j.vergleichsmiete && !j.vergleichsmiete.qm && j.vergleichsmiete.ende) d.mieteEnde = String(j.vergleichsmiete.ende);   /* D9 · Mietspiegel endet vor dem Objekt, kein Wert (Option B) */
        if (j.makrolage && j.makrolage.wert != null) d.makro = j.makrolage.wert;
        if (j.leerstand && j.leerstand.ton) d.leer = j.leerstand.ton;
        if (j.bevoelkerung && j.bevoelkerung.wert != null) d.bev = j.bevoelkerung.wert;
        if (j.gebiet) d.gebiet = j.gebiet;
        /* D10 · Befund 4: PLZ über mehrere Gemeinden, die Oberfläche fragt nach dem Ort */
        if (j.gemeinde_eindeutig === false) { d.ortUnklar = true; d.gemeinden = Array.isArray(j.gemeinden_zur_plz) ? j.gemeinden_zur_plz.slice(0, 40) : []; }
        if (j.nebenkosten && j.nebenkosten.qm > 0) d.nebenkosten = j.nebenkosten;   /* nn6 · Grundsteuer je Gemeinde, übrige Posten Bundesschnitt */
      }).catch(function () {});
    return Promise.all([z, m]).then(function () { return d; });
  }

  /* ── Umfeld (Supermarkt, Kita, Bus und Bahn …) über GET /market-stats/umfeld, OSM-Daten. Kein Rechenteil. ── */
  function umfeld(adresse, lat, lon) {
    if (typeof fetch !== 'function' || typeof location === 'undefined') return Promise.resolve(null);
    var h = location.hostname, base = (/^app\./.test(h) || /localhost|127\.0\.0\.1/.test(h) ? (location.origin || '')
      : /staging/.test(h) ? 'https://app.staging.dealpilot.immo' : 'https://app.dealpilot.immo') + '/api/v1/market-stats/umfeld';
    var q = (lat != null && lon != null) ? '?lat=' + lat + '&lon=' + lon : '?adresse=' + encodeURIComponent(adresse || '');
    return fetch(base + q).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  /* v5440h6 · Eigenkapital beim Kauf im Bestand. Ein eingetragenes Eigenkapital geht vor dem aus den Darlehen von heute
     abgeleiteten (Anschlussfinanzierung ist nicht die Kauffinanzierung). Darlehen beim Kauf = Kosten minus Eigenkapital,
     Tilgung so, dass dieses Darlehen x (Zins + Tilgung) die Rate von heute ergibt. Ausserhalb 0,5 bis 10 % Tilgung bleibt
     es beim abgeleiteten Eigenkapital (der Kern setzt sonst 2 % und die Rate stimmt nicht mehr). Liest keine Einstellung. */
  function kaufEk(p) {
    p = p || {};
    var kosten = num(p.kosten), abg = num(p.ek_abgeleitet), ein = num(p.ek_eingetragen), rate = num(p.rate_monat), zins = num(p.zins_pct);
    var aus = { ek: abg != null ? abg : 0, tilgung_pct: null, eingetragen: false, darlehen_kauf: null };
    if (!(kosten > 0) || !(ein > 0) || abg == null || Math.abs(ein - abg) <= 1 || !(rate > 0) || zins == null) return aus;
    var dK = Math.max(0, kosten - ein); if (!(dK > 0)) return aus;
    var t = rate * 1200 / dK - zins;
    if (!(t >= 0.5 && t <= 10)) return aus;
    return { ek: ein, tilgung_pct: t, eingetragen: true, darlehen_kauf: dK };
  }

  var api = { rechne: function (e, d) { return arguments.length >= 2 || (e && e.kp != null) ? rechneDemo(e, d) : rechne(e); },
    kern: rechne, rechneDemo: rechneDemo, daten: daten, ZSTUFE: ZSTUFE, umfeld: umfeld, nebenkosten: nebenkosten, eur: eur, stufe: stufe, kaufEk: kaufEk,
    GEWICHT: GEWICHT, STANDARD: STANDARD, ARTEN: ARTEN, MFH_HINWEIS: MFH_HINWEIS, version: 'v5640' };
  root.DpEigennutzerKern = api;
  root.DpEigennutzer = api;

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
