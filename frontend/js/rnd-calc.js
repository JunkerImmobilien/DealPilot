/**
 * DealPilot — Restnutzungsdauer-Rechner V3
 * ============================================
 * KORRIGIERTE Technische RND-Formel basierend auf beiden Original-Gutachten:
 *   - 25DG06644 (Großkugel WE 03): 100% veraltet → 22 J. ✓
 *   - 25DG02661 (Großkugel WE 18): 85% veraltet, 15% standard, 0% gehoben → 26 J. ✓
 *
 * Korrekte Formel (aus beiden Gutachten Kap. 5.3.3 abgeleitet):
 *   RND-Basis      = GND - Alter
 *   Abzug          = RND-Basis × veraltet% / 2
 *   Aufschlag Std. = RND-Basis × standard% / 2
 *   Aufschlag Geh. = RND-Basis × gehoben%
 *   RND            = RND-Basis − Abzug + Aufschlag_Std + Aufschlag_Geh
 *
 * Die GUTACHTER-LOGIK behandelt Standard NICHT neutral, sondern als positive
 * Halbierung. "Gehoben" wirkt mit voller Gewichtung.
 *
 * Punktrastermethode: identisch geblieben, war korrekt.
 *
 * v1426 · Kern 3.1.0 aus dem Gutachten-Paket 1.0.0 (17.09.2026) uebernommen:
 *   Anwendungsgrenzen der Anlage 2 (Schwelle, 70/90-%-Streckung, kein
 *   Extrapolieren ab Alter >= GND), kein stiller 5-Jahres-Boden mehr,
 *   Plausibilitaetsanker 30 % GND. Gegen drei unterschriebene Gutachten
 *   geprueft (tools/rnd-pruefung/rnd-gutachten-test.mjs, 22/22).
 *   DealPilot-eigene Staende bleiben: v1364 Steuertarif, V193 999 EUR.
 */
(function (global) {
  'use strict';

  // PUNKTRASTER-KOEFFIZIENTEN (Anlage 2 ImmoWertV) — unverändert
  const PUNKTRASTER_KOEFF = [
    { a: 1.2500, b: 2.6250, c: 1.5250, rel: 60 },
    { a: 1.2500, b: 2.6250, c: 1.5250, rel: 60 },
    { a: 1.0767, b: 2.2757, c: 1.3878, rel: 55 },
    { a: 0.9033, b: 1.9263, c: 1.2505, rel: 55 },
    { a: 0.7300, b: 1.5770, c: 1.1133, rel: 40 },
    { a: 0.6725, b: 1.4578, c: 1.0850, rel: 35 },
    { a: 0.6150, b: 1.3385, c: 1.0567, rel: 30 },
    { a: 0.5575, b: 1.2193, c: 1.0283, rel: 25 },
    { a: 0.5000, b: 1.1000, c: 1.0000, rel: 20 },
    { a: 0.4660, b: 1.0270, c: 0.9906, rel: 19 },
    { a: 0.4320, b: 0.9540, c: 0.9811, rel: 18 },
    { a: 0.3980, b: 0.8810, c: 0.9717, rel: 17 },
    /* ══ v1966 · HIER STAND b: 0.8810 — EIN TIPPFEHLER ══════════════════
       Die 0.8810 der Zeile DARUEBER (11 Punkte) stand ein zweites Mal
       hier bei 12 Punkten. Die b-Reihe der Tabelle 3 faellt ab 9 Punkten
       um genau 0,0730 je Schritt:

         P9 1.0270 · P10 0.9540 · P11 0.8810 · P12 0.8080 · P13 0.7350

       BELEGT am Verordnungstext (gesetze-im-internet.de, Anlage 2
       ImmoWertV, Tabelle 3): bei 12 Punkten gilt a=0,3640 b=0,8080
       c=0,9622, relatives Alter 16 %. Beide anderen Kerne im Haus
       (marktbericht anlage2.js und das Modul v4.2.2) fuehren 0.8080 —
       nur diese Datei nicht.

       WIRKUNG, am echten Kern gemessen (GND 80, 12 Punkte):

         Baujahr 1995  54,04 statt 56,00 Jahre
         Baujahr 1990  51,16 statt 53,78
         Baujahr 1980  46,08 statt 49,44
         Baujahr 1970  41,91 statt 46,00
         Baujahr 1964  39,84 statt 44,37
         Baujahr 1955  37,36 statt 42,54

       Die Restnutzungsdauer fiel also bei genau EINER Punktzahl um bis zu
       4,5 Jahre zu niedrig aus. Betroffen war nur P12 — P11 und P13 sind
       richtig, deshalb sah die Tabelle beim Drueberlesen stimmig aus.

       > Der Pruefer dieser Datei (tools/rnd-pruefung/, 22 Faelle gegen
       > drei unterschriebene Gutachten) hat es nicht gefunden: unter den
       > 22 Faellen war kein Objekt mit 12 Modernisierungspunkten. Ein
       > Pruefer, der seine DECKUNG nicht nennt, wird gruen, ohne die
       > Luecke zu zeigen. Deshalb gibt es jetzt
       > tools/rnd-kerne-pruefen.mjs, der alle 21 Punktzahlen abfaehrt. */
    { a: 0.3640, b: 0.8080, c: 0.9622, rel: 16 },
    { a: 0.3300, b: 0.7350, c: 0.9528, rel: 15 },
    { a: 0.3040, b: 0.6760, c: 0.9506, rel: 14 },
    { a: 0.2780, b: 0.6170, c: 0.9485, rel: 13 },
    { a: 0.2520, b: 0.5580, c: 0.9463, rel: 12 },
    { a: 0.2260, b: 0.4990, c: 0.9442, rel: 11 },
    { a: 0.2000, b: 0.4400, c: 0.9420, rel: 10 },
    { a: 0.2000, b: 0.4400, c: 0.9420, rel: 10 },
    { a: 0.2000, b: 0.4400, c: 0.9420, rel: 10 }
  ];

  const MOD_ELEMENTS = [
    { id: 'dach',         label: 'Dacherneuerung inkl. Wärmedämmung',          max: 4 },
    { id: 'fenster',      label: 'Modernisierung Fenster und Außentüren',      max: 2 },
    { id: 'leitungen',    label: 'Leitungssysteme (Strom/Gas/Wasser/Abwasser)', max: 2 },
    { id: 'heizung',      label: 'Modernisierung Heizungsanlage',              max: 2 },
    { id: 'aussenwand',   label: 'Wärmedämmung Außenwände',                    max: 4 },
    { id: 'baeder',       label: 'Modernisierung Bäder',                       max: 2 },
    { id: 'innenausbau',  label: 'Innenausbau (Decken/Fußböden/Treppen)',      max: 2 },
    { id: 'grundriss',    label: 'Verbesserung Grundrissgestaltung',           max: 2 }
  ];

  /* v2995 · GEWICHTE NACH DEN WÄGUNGSANTEILEN DER NHK 2010 (Anlage 4 ImmoWertV, Tabelle 1).
     Bis v2994 stand hier die Gewichtung einer Gutachter-Hausvorlage (15/15/5/15/10/5/5/15/15,
     Kap. 5.3.2 der Gutachten 25DG02661/25DG06644) - ohne veröffentlichte Quelle, mit
     „Grundriss" (kein alterndes Bauteil, wirkt schon über die Modernisierungspunkte) und
     „Leitungen" neben „Technik" (überschneidend). Recherche 27.10.2026: amtlich belegt sind nur
     die NHK-Anteile; ein Musterrestnutzungsdauergutachten gewichtet ausdrücklich „an der
     Gewichtung der Herstellungskosten der NHK2010". Für ETW/MFH führt Anlage 4 keine eigenen
     Anteile - dort ist es eine Analogie, und das Gutachten sagt es. Dieselben neun Gruppen
     bewertet der Reiter Objekt (ausst_*). Die Vorlage bleibt als GEWERKE_VORLAGE, damit der
     Prüfer die Gutachten mit IHRER Gewichtung nachrechnen kann. */
  const GEWERKE = [
    { id: 'aussenwand',   label: 'Außenwände',                                  weight: 23 },
    { id: 'dach',         label: 'Dach',                                        weight: 15 },
    { id: 'fenster',      label: 'Fenster und Außentüren',                      weight: 11 },
    { id: 'innenwaende',  label: 'Innenwände und -türen',                       weight: 11 },
    { id: 'decken',       label: 'Decken und Treppen',                          weight: 11 },
    { id: 'fussboeden',   label: 'Fußböden',                                    weight:  5 },
    { id: 'baeder',       label: 'Sanitär',                                     weight:  9 },
    { id: 'heizung',      label: 'Heizung',                                     weight:  9 },
    { id: 'technik',      label: 'Sonstige technische Ausstattung (Elektro)',   weight:  6 }
  ];
  const GEWERKE_VORLAGE = { dach: 15, fenster: 15, leitungen: 5, heizung: 15, aussenwand: 10,
                            baeder: 5, decken: 5, technik: 15, grundriss: 15 };
  const GEWICHT_QUELLE = 'Wägungsanteile der Normalherstellungskosten 2010 (Anlage 4 ImmoWertV, Tabelle 1)';

  /* v2943 · VIER STUFEN, nicht drei. Die Gutachten (25DG02661, 25DG06644,
     Kap. 5.3.2) meinen mit „aktueller Standard" ein ERNEUERTES Gewerk
     (Am Markt 18: technische Ausstattung, Sanierung vor 5-10 Jahren) und
     mit „niedrig / veraltet" ein ursprüngliches (> 20 Jahre). Die App
     fragte „entspricht heutigen Anforderungen" - darunter fiel auch das
     ursprüngliche, aber zeitgemäße Bauteil. Das bleibt neutral
     (`standard`, Marcels Festlegung 1 vom 10.10.2026: es wirkt über die
     Punkte nach Anlage 2); das erneuerte bekommt die eigene Stufe
     `erneuert`. Die Kennung `standard` behält ihre Wirkung seit v2074,
     damit gespeicherte Bewertungen nicht still umrechnen. */
  const GRADE = {
    veraltet: { id: 'veraltet', label: 'niedrig / veraltet', hinweis: 'ursprünglich, nicht mehr zeitgemäß' },
    standard: { id: 'standard', label: 'zeitgemäß, ursprünglich', hinweis: 'nie erneuert, entspricht aber heutigen Anforderungen' },
    erneuert: { id: 'erneuert', label: 'aktueller Standard (erneuert)', hinweis: 'in den letzten rund 20 Jahren erneuert' },
    gehoben:  { id: 'gehoben',  label: 'zukunftsorientiert / gehoben', hinweis: 'erneuert und über dem heutigen Standard' }
  };

  /* ── Schadens-Katalog mit orientierenden RND-Abschlägen ──────────────
   *
   * v2080: HIER STAND „(BFH IX R 7/12)" als Quelle. Das Aktenzeichen
   * belegt die Prozentsätze unten NICHT — kein BFH-Urteil nennt
   * 5 % für einen feuchten Keller oder 25 % für Tragwerksmängel. Die
   * Werte sind ein eigener Modellansatz.
   *
   * Gemeldet vom zweiten Chat am 10.10.2026: im Register steht das
   * Urteil als „offen", der Leitsatz ist nicht geprüft. Nachgemessen:
   * das Zitat steht **nur in diesem Kommentar** und in keinem Nutztext,
   * erscheint also in keinem Gutachten und keiner Oberfläche. Das
   * Risiko war damit nie der Kunde, sondern der nächste Entwickler —
   * wer ein Aktenzeichen danebenstehen sieht, hält die Zahlen für
   * belegt und prüft sie nicht nach.
   *
   * > Ein Aktenzeichen verleiht Autorität, auch wenn es die Zahl nicht
   * > trägt. Das ist dieselbe Falle, die Marcel am Gutachten kritisiert
   * > hat: dort stand „Anlage 1 ImmoWertV" unter einer GND, die aus
   * > Anlage 22 BewG kam.
   *
   * Was die Abschläge WIRKLICH sind: sachverständige Orientierungswerte
   * dieses Hauses, anzuwenden nur über `applySchadensAbschlag` und
   * danach zu würdigen. Wird ein Urteil als Grundlage gebraucht, gehört
   * es vorher geprüft und mit Leitsatz zitiert — im Backlog unter
   * N60.27. */
  const SCHADEN_KATALOG = [
    { id: 'feuchte_keller',     label: 'Aufsteigende Feuchtigkeit im Keller',      abschlag: 5 },
    { id: 'feuchte_wand',       label: 'Feuchteschäden in Wohnräumen',             abschlag: 8 },
    { id: 'schimmel',           label: 'Schimmelbefall',                           abschlag: 10 },
    { id: 'rohrleitung_defekt', label: 'Rohrleitungen häufig verstopft/defekt',    abschlag: 5 },
    { id: 'schaedling',         label: 'Schädlingsbefall (Mäuse, Holzwurm etc.)',  abschlag: 5 },
    { id: 'rissbildung_innen',  label: 'Rissbildung Innenwände (nicht statisch)',  abschlag: 3 },
    { id: 'rissbildung_aussen', label: 'Rissbildung Fassade (nicht statisch)',     abschlag: 5 },
    { id: 'standsicherheit',    label: 'Standsicherheits-/Tragwerksmängel',        abschlag: 25 },
    { id: 'dach_undicht',       label: 'Dach undicht / Wassereintritt',            abschlag: 10 },
    { id: 'heizung_defekt',     label: 'Heizung dauerhaft defekt/unterdimensioniert', abschlag: 8 },
    { id: 'asbest',             label: 'Asbestbelastung',                          abschlag: 15 },
    { id: 'schadstoff_andere',  label: 'Andere Schadstoffe (PCB, KMF etc.)',       abschlag: 10 },
    { id: 'energetisch_kritisch', label: 'Energieausweis F/G/H',                   abschlag: 5 }
  ];

  // ============================================================
  // VERFAHREN 1: Linear
  // ============================================================
  function calcLinear(alter, gnd) {
    const rnd = Math.max(0, gnd - alter);
    const awm = gnd > 0 ? (alter / gnd) * 100 : 0;
    return {
      method: 'linear',
      label: 'Lineare Alterswertminderung',
      alterswertminderung_pct: round2(awm),
      restnutzungsdauer: round2(rnd),
      formula: alter + ' Jahre / ' + gnd + ' Jahre × 100 = ' + round2(awm) + ' %',
      formula_short: 'w = A/G × 100',
      result_text: 'Lineare RND: ' + round2(rnd) + ' Jahre (' + round2(awm) + '% AWM)'
    };
  }

  // ============================================================
  // VERFAHREN 2: Vogels
  // ============================================================
  function calcVogels(alter, gnd) {
    if (gnd <= 0) return null;
    const ratio = alter / gnd;
    const awm = (-0.4 * ratio * ratio + 1.2 * ratio) * 100;
    const awmClamped = Math.max(0, Math.min(100, awm));
    const rnd = Math.max(0, gnd * (1 - awmClamped / 100));
    return {
      method: 'vogels',
      label: 'Alterswertminderung nach Vogels',
      alterswertminderung_pct: round2(awmClamped),
      restnutzungsdauer: round2(rnd),
      formula: '(-0,4 × (' + alter + '/' + gnd + ')² + 1,2 × (' + alter + '/' + gnd + ')) × 100 = '
             + round2(awmClamped) + ' %',
      formula_short: 'w = (-0,4·(A/G)² + 1,2·(A/G)) × 100',
      result_text: 'Vogels-RND: ' + round2(rnd) + ' Jahre (' + round2(awmClamped) + '% AWM)'
    };
  }

  // ============================================================
  // VERFAHREN 3: Ross
  // ============================================================
  function calcRoss(alter, gnd) {
    if (gnd <= 0) return null;
    const ratio = alter / gnd;
    const awm = 0.5 * (ratio * ratio + ratio) * 100;
    const awmClamped = Math.max(0, Math.min(100, awm));
    const rnd = Math.max(0, gnd * (1 - awmClamped / 100));
    return {
      method: 'ross',
      label: 'Alterswertminderung nach Ross',
      alterswertminderung_pct: round2(awmClamped),
      restnutzungsdauer: round2(rnd),
      formula: '½ × ((' + alter + '/' + gnd + ')² + (' + alter + '/' + gnd + ')) × 100 = '
             + round2(awmClamped) + ' %',
      formula_short: 'w = ½ · ((A/G)² + (A/G)) × 100',
      result_text: 'Ross-RND: ' + round2(rnd) + ' Jahre (' + round2(awmClamped) + '% AWM)',
      note: 'Historisches Verfahren — in ImmoWertV nicht mehr aufgenommen.'
    };
  }

  // ============================================================
  // VERFAHREN 4: Parabel
  // ============================================================
  function calcParabel(alter, gnd) {
    if (gnd <= 0) return null;
    const ratio = alter / gnd;
    const awm = ratio * ratio * 100;
    const awmClamped = Math.max(0, Math.min(100, awm));
    const rnd = Math.max(0, gnd * (1 - awmClamped / 100));
    return {
      method: 'parabel',
      label: 'Parabelförmige Wertminderung',
      alterswertminderung_pct: round2(awmClamped),
      restnutzungsdauer: round2(rnd),
      formula: '(' + alter + '/' + gnd + ')² × 100 = ' + round2(awmClamped) + ' %',
      formula_short: 'w = (A/G)² × 100',
      result_text: 'Parabel-RND: ' + round2(rnd) + ' Jahre (' + round2(awmClamped) + '% AWM)'
    };
  }

  // ============================================================
  // VERFAHREN 5: Punktrastermethode (unverändert — war korrekt)
  // ============================================================
  function calcPunktraster(alter, gnd, modPoints, kernsaniert) {
    /* v3.1.0-GRENZ — Anlage 2 zu Paragraf 12 Abs. 5 Satz 1 ImmoWertV kennt drei
       Grenzen, die V3.0.0 nicht geprueft hat:
         1. Die Formel ist erst ab einem relativen Alter anwendbar, das die
            Tabelle je Punktzahl nennt. Darunter gilt RND = GND - Alter.
         2. Die RND wird auf hoechstens 70 % der GND gestreckt, bei
            nachgewiesener Kernsanierung auf bis zu 90 %.
         3. Die Parabel hat ihren Scheitel bei Alter = b*GND/(2a) und steigt
            danach wieder. Seit v2275 wird sie dort GEHALTEN (Plateau),
            nie ueber den steigenden Ast fortgerechnet.
       Ohne 1. lieferte die Methode bei jungen Gebaeuden mehr RND als linear,
       ohne 3. bekam ein Haus von 1900 mehr RND als eines von 1964.          */
    const punkte = clampInt(modPoints, 0, 20);
    const k = PUNKTRASTER_KOEFF[punkte];
    const relAlter = gnd > 0 ? (alter / gnd) * 100 : 0;
    const quote = kernsaniert ? 0.90 : 0.70;
    const kappe = gnd * quote;

    let rnd, rohwert = null, anwendbar = true, grenze = null, hinweis = null;
    let alterFormel = alter;   /* v2275: hinter dem Scheitel = Scheitelalter */

    if (gnd <= 0) {
      rnd = 0; anwendbar = false; grenze = 'keine_gnd';
      hinweis = 'Ohne Gesamtnutzungsdauer keine Rechnung.';
    } else if (alter >= gnd) {
      /* v2275 · PLATEAU HINTER DEM SCHEITEL — Marcels Entscheidung vom 16.10.2026
       („Variante 1"). Anlage 2 regelt den Fall Alter >= GND nicht. Bis hier
       lieferte der Kern dort keine Zahl (Basis 0, Auffang 10 Jahre) — ein
       Haus mit 13 Modernisierungspunkten fiel so mit dem ersten Jahr ueber
       der GND von 43,5 auf 10 Jahre. Jetzt wird die Kurve bis zu ihrem
       Scheitel (Alter = b*GND/(2a), bei jeder Punktzahl hinter der GND)
       fortgefuehrt und DAHINTER GEHALTEN — der Tiefpunkt der Parabel, nie
       der wieder steigende Ast. Monoton (aelter nie mehr), stetig an der
       GND, und die Modernisierung wirkt weiter (GND 80: 13 Punkte -> 43,5 J,
       9 Punkte -> 34,3 J, 0 Punkte -> 11,75 J). Deckel 70/90 % und die
       Untergrenze RND_MIN bleiben. Kennzeichnung bleibt: sachverstaendig
       zu wuerdigen. */
      /* v2939 · Alter hoechstens GND (ImmoWertA zu Anlage 2, II.5), Marcel 23.10.2026.
         Bis v2938 bis zum Scheitel fortgefuehrt und dort gehalten (GND 80, 0 P: 11,75 statt 12,0 J). */
      alterFormel = gnd;
      rohwert = (k.a * alterFormel * alterFormel / gnd) - (k.b * alterFormel) + (k.c * gnd);
      rnd = Math.min(Math.max(0, rohwert), kappe);
      grenze = 'plateau';
      hinweis = 'Das Alter (' + alter + ' Jahre) erreicht oder überschreitet die Gesamtnutzungsdauer ('
              + gnd + ' Jahre). Nach der ImmoWertA (zu Anlage 2) wird als Alter höchstens die '
              + 'Gesamtnutzungsdauer angesetzt. Die Restnutzungsdauer ist sachverständig zu würdigen.';
    } else if (relAlter < k.rel) {
      rnd = Math.max(0, gnd - alter); anwendbar = false; grenze = 'unter_schwelle';
      hinweis = 'Relatives Alter ' + round2(relAlter) + ' % liegt unter der Schwelle von '
              + k.rel + ' % für ' + punkte + ' Modernisierungspunkte. '
              + 'Modernisierungen wirken sich erst ab dieser Schwelle aus; '
              + 'bis dahin gilt RND = GND - Alter.';
    } else {
      rohwert = (k.a * alter * alter / gnd) - (k.b * alter) + (k.c * gnd);
      rnd = Math.max(0, rohwert);
      /* v2974 · DER DECKEL KUERZT NIE UNTER GND - ALTER (tools/rnd-strecke-pruefen.mjs, B3).
         Gemessen GND 80, Baujahr 2010: 4 Punkte 64 J., 8 Punkte 56 J. — mehr Modernisierung
         gab WENIGER Restnutzungsdauer, weil der 70-%-Deckel unter den unmodernisierten Wert
         (GND - Alter) schnitt. Der Deckel begrenzt die Streckung durch Modernisierung; was
         ein Gebaeude ohne Modernisierung hat, nimmt er nicht weg. Gleiche Regel in
         marktbericht/backend/src/lib/anlage2.js. */
      const kappeWirksam = Math.max(kappe, gnd - alter);
      if (rnd > kappeWirksam) {
        grenze = 'gestreckt';
        hinweis = 'Rohwert ' + round2(rohwert) + ' Jahre auf ' + round2(kappeWirksam)
                + ' Jahre gekappt (' + (kappeWirksam > kappe
                  ? 'Gesamtnutzungsdauer minus Alter — der Deckel von ' + Math.round(quote * 100) + ' % kürzt nicht darunter'
                  : Math.round(quote * 100) + ' % der Gesamtnutzungsdauer')
                + (kernsaniert ? ', Kernsanierung nachgewiesen' : '') + ').';
        rnd = kappeWirksam;
      }
    }

    const awm = gnd > 0 ? ((gnd - rnd) / gnd) * 100 : 0;

    // Formatiere wie im Original-Gutachten:
    // "1,2500 x 30 Jahre² / 70 Jahre - 2,6250 x 30 Jahre + 1,5250 * 70 Jahre = 44,07 Jahre"
    const formula = anwendbar
      ? (fmtNum4(k.a) + ' × ' + round2(alterFormel) + ' Jahre² / ' + gnd + ' Jahre - '
         + fmtNum4(k.b) + ' × ' + round2(alterFormel) + ' Jahre + '
         + fmtNum4(k.c) + ' × ' + gnd + ' Jahre = '
         + fmtNum2(rohwert === null ? rnd : rohwert) + ' Jahre')
      : (grenze === 'unter_schwelle'
          ? (gnd + ' Jahre - ' + alter + ' Jahre = ' + fmtNum2(rnd) + ' Jahre (linear, Formel noch nicht anwendbar)')
          : 'Formel nicht anwendbar');

    return {
      method: 'punktraster',
      label: 'Punktrastermethode (ImmoWertV Anl. 2)',
      modernisierungspunkte: punkte,
      modernisierungsgrad_text: punkteToGrad(punkte),
      relatives_alter_pct: round2(relAlter),
      koeffizienten: { a: k.a, b: k.b, c: k.c, schwelle_rel: k.rel },
      /* v3.1.0-GRENZ */
      anwendbar: anwendbar,
      grenze: grenze,
      hinweis: hinweis,
      rohwert: rohwert === null ? null : round2(rohwert),
      streckungsgrenze: round2(kappe),
      streckungsquote_pct: Math.round(quote * 100),
      alterswertminderung_pct: round2(awm),
      restnutzungsdauer: round2(rnd),
      formula: formula,
      formula_short: 'RND = a·A²/G - b·A + c·G',
      result_text: 'Punktraster-RND: ' + round2(rnd) + ' Jahre (' + round2(awm) + '% AWM, '
                 + punkte + ' Mod.-Punkte)'
    };
  }

  // ============================================================
  // VERFAHREN 6: Technische Restnutzungsdauer — KORRIGIERT V3
  // ============================================================
  /**
   * Technische Restnutzungsdauer aus dem Zustand der Gewerke.
   *
   *   veraltet:  RND-Basis × Anteil/100 / 2  → ABZUG
   *   zeitgemaess (standard): NEUTRAL        → siehe unten
   *   gehoben:   RND-Basis × Anteil/100 / 2  → maessiger AUFSCHLAG
   *
   *   (Stand v2074 bis v2942 - seit v2943 gilt wieder die Formel der
   *   Gutachten mit vier Stufen, siehe den Block direkt ueber calcTechnisch.)
   *
   * ── v2074 · ZEITGEMAESSHEIT IST KEIN AUFSCHLAG ──────────────────────
   *
   * HIER STAND "Aktueller Standard: AUFSCHLAG (NICHT neutral!)" mit
   * halber und fuer `gehoben` mit VOLLER Gewichtung. Am 10.10.2026
   * nachgemessen, was das bedeutet (GND 80, alle Gewerke zeitgemaess):
   *
   *     Alter 10 -> 80 Jahre von 80   =  0,00 % Alterswertminderung
   *     Alter 28 -> 78 Jahre          =  2,50 %
   *     Alter 48 -> 48 Jahre          = 40,00 %
   *
   * Ein zehn Jahre genutztes Gebaeude ohne jede Abnutzung ist kein
   * Bewertungsergebnis. Und mit `gehoben` erreichte schon ein Alter von
   * 10 die volle Gesamtnutzungsdauer.
   *
   * Marcels Festlegung 1 vom 10.10.2026 ordnet das richtig zu:
   * "Ursprüngliche, aber nachweislich zeitgemäße Bauteile dürfen
   * Modernisierungspunkte erhalten." Zeitgemaessheit wirkt also ueber
   * die PUNKTE in Anlage 2 - dort ist sie ausdruecklich vorgesehen und
   * modellkonform gedeckelt. Ein zweites Mal als Aufschlag auf die
   * technische RND gerechnet, zaehlt sie doppelt.
   *
   * Deshalb: zeitgemaess = Normalfall = Basis (GND - Alter). Nur
   * nachweislich gehobene, also erneuerte Gewerke geben einen
   * Aufschlag, und zwar den halben statt den vollen.
   *
   * ── DER DECKEL ──────────────────────────────────────────────────────
   * Zusaetzlich 0,90 × GND als Obergrenze. Begruendung: Anlage 2 streckt
   * selbst bei vollstaendiger Kernsanierung nur auf 90 Prozent der GND -
   * es bleibt ein Abschlag fuer die verbliebene Altsubstanz. Was nach
   * einer Kernsanierung nicht erreichbar ist, kann ein Gebaeude ohne
   * eine solche nicht ueberschreiten.
   *
   * > Die Zahlenwerte dieser Formel (halbe Gewichtung, 0,90-Deckel) sind
   * > ein MODELLANSATZ und gehoeren sachverstaendig bestaetigt. Der
   * > Befund, den sie behebt, ist dagegen gemessen: 0,00 Prozent
   * > Alterswertminderung bei zehn Jahren Alter.
   *
   * ── FEHLENDE ANGABE IST NICHT "ZEITGEMAESS" ─────────────────────────
   * HIER STAND `|| 'standard'`: ein Gewerk ohne Bewertung galt als
   * zeitgemaess und bekam den Aufschlag. `calcTechnisch(28, 80, {})`
   * ergab deshalb 78 statt 52 Jahre - ohne eine einzige Angabe. Nicht
   * bewertete Gewerke werden jetzt gezaehlt und in `unbewertet_pct`
   * ausgewiesen; sie wirken neutral, behaupten aber nichts.
   */
  /*
   * ── v2943 · ZURÜCK ZUM RECHENWEG DER GUTACHTEN ───────────────────────
   * v2074 hatte den Aufschlag für „aktueller Standard" gestrichen und
   * `gehoben` halbiert. Die Ursache war richtig gemessen (ein 28 Jahre
   * altes, nie modernisiertes Haus kam auf 78 von 80 Jahren), lag aber
   * in der BEDEUTUNG der Stufe, nicht in der Formel: „aktueller Standard"
   * heißt im Gutachten ERNEUERT. Nachgerechnet am 23.10.2026:
   *
   *   Am Markt 18 (25DG02661): 40 - 40x85%/2 + 40x15%/2 = 26,00  Gutachten 26,00
   *   Am Markt 9  (25DG06644): 44 - 44x100%/2           = 22,00  Gutachten 22,00
   *
   * Seit v2074 kam Am Markt 18 auf 23. Jetzt wieder die Formel des
   * Gutachtens - mit vier Stufen (siehe GRADE):
   *
   *   veraltet:  - Basis x Anteil / 2
   *   standard:  0  (zeitgemäß, ursprünglich - v2074, Festlegung 1)
   *   erneuert:  + Basis x Anteil / 2   (Gutachten: „aktueller Standard")
   *   gehoben:   + Basis x Anteil       (Gutachten: volle Gewichtung)
   *
   * Der 0,90-Deckel und „nicht bewertet ist nicht zeitgemäß" aus v2074
   * bleiben. Prüfer: tools/rnd-pruefung/rnd-gutachten-test.mjs.
   */
  function calcTechnisch(alter, gnd, gewerkeBewertung, gewerkeWeights, gewerkeRestlebensdauer) {
    const weights = gewerkeWeights || {};
    let pctVeraltet = 0, pctStandard = 0, pctErneuert = 0, pctGehoben = 0, pctUnbewertet = 0, totalWeight = 0;
    /* v2995 · ein vollständiger eigener Gewichtssatz (z. B. GEWERKE_VORLAGE) bringt seine
       Gewerke selbst mit; sonst die NHK-Gruppen. */
    const LISTE = Object.keys(weights).length ? Object.keys(weights).map(function (id) { return { id: id, weight: Number(weights[id]) }; }) : GEWERKE;

    // Gewerke mit ihren prozentualen Anteilen aufaddieren
    LISTE.forEach(function (g) {
      const w = (weights[g.id] != null) ? Number(weights[g.id]) : g.weight;
      totalWeight += w;
      const grad = (gewerkeBewertung && gewerkeBewertung[g.id]) || null;
      if (grad === 'veraltet') pctVeraltet += w;
      else if (grad === 'erneuert') pctErneuert += w;
      else if (grad === 'gehoben') pctGehoben += w;
      else if (grad === 'standard') pctStandard += w;
      else pctUnbewertet += w;   /* v2074: nicht bewertet, nicht "zeitgemaess" */
    });

    // Auf 100% normieren falls Gewichte abweichen
    if (totalWeight > 0 && totalWeight !== 100) {
      pctVeraltet   = (pctVeraltet   / totalWeight) * 100;
      pctStandard   = (pctStandard   / totalWeight) * 100;
      pctErneuert   = (pctErneuert   / totalWeight) * 100;
      pctGehoben    = (pctGehoben    / totalWeight) * 100;
      pctUnbewertet = (pctUnbewertet / totalWeight) * 100;
    }

    // Lineare Basis (= Regelfallformel: GND - Alter)
    const rndBasis = Math.max(0, gnd - alter);

    /* v2943: Formel der Gutachten (siehe oben); zeitgemäß-ursprünglich neutral. */
    const abzugVeraltet     = rndBasis * pctVeraltet / 100 / 2;
    const aufschlagStandard = 0;
    const aufschlagErneuert = rndBasis * pctErneuert / 100 / 2;
    const aufschlagGehoben  = rndBasis * pctGehoben  / 100;

    let rnd = rndBasis - abzugVeraltet + aufschlagStandard + aufschlagErneuert + aufschlagGehoben;
    /* v2074: Obergrenze 0,90 x GND - was eine Kernsanierung nach
       Anlage 2 nicht erreicht, erreicht ein Gebaeude ohne sie nicht. */
    /* v7470 · Wie der Deckel der Anlage 2 (v2974): er begrenzt die Streckung, er kuerzt nie unter
       GND - Alter. Bj 2020, GND 80: 72 statt 74 J. (gefunden beim Abgleich mit dem Homepage-Kern 11.12.2026). */
    const technischMax = Math.max(gnd * 0.90, gnd - (Number.isFinite(alter) ? alter : gnd));
    const gedeckelt = rnd > technischMax;
    rnd = Math.max(0, Math.min(rnd, technischMax, gnd));

    const awm = gnd > 0 ? ((gnd - rnd) / gnd) * 100 : 0;

    // Optional: BTE-basierter Plausibilitätscheck
    let btePlausibilitaet = null;
    if (gewerkeRestlebensdauer && Object.keys(gewerkeRestlebensdauer).length > 0) {
      let rldGewichtet = 0, w_sum = 0;
      LISTE.forEach(function (g) {
        if (gewerkeRestlebensdauer[g.id] != null) {
          const rld = Number(gewerkeRestlebensdauer[g.id]);
          const w = (weights[g.id] != null) ? Number(weights[g.id]) : g.weight;
          rldGewichtet += rld * w;
          w_sum += w;
        }
      });
      if (w_sum > 0) btePlausibilitaet = round2(rldGewichtet / w_sum);
    }

    // Formel im Gutachter-Format (1:1 wie im Original):
    const formula = fmtNum2(rndBasis) + ' Jahre - ' + fmtNum2(abzugVeraltet) + ' Jahre + '
                  + fmtNum2(aufschlagErneuert) + ' Jahre + '
                  + fmtNum2(aufschlagGehoben) + ' Jahre = ' + fmtNum2(rnd) + ' Jahre'
                  /* v7480 · Text nennt den Deckel, der wirklich griff (seit v7470 kann es GND - Alter sein). */
                  + (gedeckelt ? (technischMax > gnd * 0.90
                      ? ' (gedeckelt auf GND - Alter = ' + fmtNum2(technischMax) + ')'
                      : ' (gedeckelt auf 0,90 x GND = ' + fmtNum2(technischMax) + ')') : '');

    return {
      method: 'technisch',
      label: 'Technische Restnutzungsdauer',
      /* v2074 - Deckung der Bewertung: ohne sie sieht ein Ergebnis aus
         Annahmen genauso aus wie eines aus Angaben. */
      anteil_unbewertet_pct: round2(pctUnbewertet),
      gedeckelt_auf_90_prozent: gedeckelt && !(technischMax > gnd * 0.90),
      gedeckelt_auf: gedeckelt ? (technischMax > gnd * 0.90 ? 'gnd_minus_alter' : 'gnd_90') : null,
      anteil_veraltet_pct: round2(pctVeraltet),
      anteil_standard_pct: round2(pctStandard),
      anteil_erneuert_pct: round2(pctErneuert),
      anteil_gehoben_pct: round2(pctGehoben),
      rnd_basis_linear: round2(rndBasis),
      abzug_veraltet: round2(abzugVeraltet),
      aufschlag_standard: round2(aufschlagStandard),
      aufschlag_erneuert: round2(aufschlagErneuert),
      aufschlag_gehoben: round2(aufschlagGehoben),
      alterswertminderung_pct: round2(awm),
      restnutzungsdauer: round2(rnd),
      bte_plausibilitaet: btePlausibilitaet,
      formula: formula,
      formula_short: 'RND = (G-A) - V/2 + E/2 + Geh',
      result_text: 'Technische RND: ' + round2(rnd) + ' Jahre (' + round2(awm) + '% AWM)'
    };
  }

  // ============================================================
  // SCHADENS-VERARBEITUNG
  // ============================================================
  function processSchaeden(schaeden) {
    if (!Array.isArray(schaeden) || schaeden.length === 0) {
      return {
        schaeden: [],
        gesamtAbschlag_pct: 0,
        beschreibung: 'Keine wesentlichen Mängel erfasst.'
      };
    }
    let gesamt = 0;
    const enriched = schaeden.map(function (s) {
      let id, abschlag, label;
      if (typeof s === 'string') { id = s; }
      else if (s && typeof s === 'object') {
        id = s.id; abschlag = s.abschlag; label = s.label;
      }
      const def = SCHADEN_KATALOG.find(function (k) { return k.id === id; });
      const finalAbschlag = (typeof abschlag === 'number') ? abschlag
                           : def ? def.abschlag : 0;
      const finalLabel = label || (def ? def.label : id);
      gesamt += finalAbschlag;
      return { id: id, label: finalLabel, abschlag: finalAbschlag };
    });
    const capped = Math.min(50, gesamt);
    const beschreibung = enriched.map(function (s) {
      return s.label + ' (-' + s.abschlag + '%)';
    }).join('; ');
    return {
      schaeden: enriched,
      gesamtAbschlag_pct: capped,
      gesamtAbschlag_pct_uncapped: gesamt,
      beschreibung: beschreibung,
      capped: gesamt > 50
    };
  }

  // ============================================================
  // GESAMTBERECHNUNG
  // ============================================================
  function calcAll(input) {
    const baujahr = Number(input.baujahr);
    const stichtagJahr = parseStichtagYear(input.stichtag);
    const alter = Math.max(0, stichtagJahr - baujahr);
    const gnd = Number(input.gnd) || 70;
    const modPoints = clampInt(input.modPoints, 0, 20);
    const gewerke = input.gewerkeBewertung || {};
    const weights = input.gewerkeWeights || null;
    const gewerkeRLD = input.gewerkeRestlebensdauer || null;
    const schaeden = input.schaeden || [];
    const applySchadensAbschlag = input.applySchadensAbschlag === true;

    const linear = calcLinear(alter, gnd);
    const vogels = calcVogels(alter, gnd);
    const ross = calcRoss(alter, gnd);
    const parabel = calcParabel(alter, gnd);
    const kernsaniert = input.kernsaniert === true;
    const punktraster = calcPunktraster(alter, gnd, modPoints, kernsaniert);
    /* v2975 · DIE TECHNIK RECHNET VOM MODELL BEI 0 PUNKTEN AUS, NICHT VON GND - ALTER.
       Marcel 27.10.2026 („ja bau das so"), nach Recherche (ImmoWertA zu Anlage 2 II.5,
       BFH IX R 25/19 und IX R 14/23, BTE-Arbeitsblatt, Heid): eine Bauteilrechnung auf
       GND - Alter faellt zur GND hin auf 0 (Homepage 26B0025: Bj 1947 1,5 J., ab 1946
       keine Zahl); die Literatur laesst alte Substanz nie auf 0 fallen. Basis ist deshalb
       die RND nach Anlage 2 mit 0 Punkten (Alter hoechstens GND). Unter der Schwelle ist
       das GND - Alter, die Gutachten Am Markt 18/9 bleiben unberuehrt. Gerechnet wird ueber
       ein Ersatzalter (GND - Basis), denn calcTechnisch kennt nur „GND - Alter". */
    /* v2976 · BASIS IST DAS MODELL MIT DEN TATSAECHLICHEN PUNKTEN (Variante 4, Marcel
       27.10.2026 „ja bau variante 4"). v2975 rechnete die Technik immer vom Modell mit
       0 Punkten aus und schaltete ab 1 Punkt auf das Modell um: WE03 Am Markt 9 (Heizung
       erneuert = 1 P.) sprang von 22 auf 44 J., im Raster ein Punkt um bis zu 40 J. Jetzt
       zaehlt die Modernisierung ueber die Punkte, der Zustand der Gewerke kann nur kuerzen. */
    const basisModell = Math.max(0, punktraster.restnutzungsdauer);
    const technisch = calcTechnisch(Math.max(0, gnd - basisModell), gnd, gewerke, weights, gewerkeRLD);
    technisch.basis_herkunft = 'RND nach Anlage 2 ImmoWertV mit ' + modPoints + ' Modernisierungspunkten (' + round2(basisModell) + ' Jahre)';

    const schadensInfo = processSchaeden(schaeden);

    let recommended = technisch.restnutzungsdauer;
    let recommendedNachSchaden = recommended;
    if (applySchadensAbschlag && schadensInfo.gesamtAbschlag_pct > 0) {
      recommendedNachSchaden = recommended * (1 - schadensInfo.gesamtAbschlag_pct / 100);
      recommendedNachSchaden = Math.max(0, recommendedNachSchaden);
    }

    /* v3.1.0-GRENZ — Verfahrenswahl mit Herkunft statt stillem Rueckfall.
       Die technische Alterswertminderung fuehrt, solange sie eine Basis hat
       (GND > Alter). Hat sie keine, tritt das Punktraster an ihre Stelle,
       aber nur wenn es nach Anlage 2 ueberhaupt anwendbar ist. Sonst gibt es
       KEINEN Wert - eine Zahl ohne Verfahren waere schlimmer als keine.     */
    const grenzen = [];
    const basisTechnisch = Math.max(0, gnd - alter);

    /* ══ v2074 · DIE BERECHNUNGSREIHENFOLGE ════════════════════════════
       Marcels verbindliche Festlegung vom 10.10.2026, Schritt 3 bis 6:

         3. Modernisierungspunkte nach Anlage 2 ImmoWertV
         4. Berechnung der modellhaften wirtschaftlichen Restnutzungsdauer
         5. Sachverstaendige Plausibilitaetspruefung anhand des
            tatsaechlichen technischen Zustands
         6. Festlegung der endgueltigen wirtschaftlichen RND

       und Regel 3: "Die technische Restlebensdauer eines einzelnen
       Bauteils darf die wirtschaftliche Gebaeude-RND nicht automatisch
       begrenzen" sowie "Das rechnerische Modellergebnis darf nicht
       ungeprueft als endgueltige wirtschaftliche Restnutzungsdauer
       uebernommen werden."

       HIER STAND DIE UMGEKEHRTE REIHENFOLGE: die technische
       Alterswertminderung war "vorrangig" und wurde Endwert, das
       Punktraster lief als Beiwerk mit. Das hat drei unplausible
       Ergebnisse erzeugt, am 10.10.2026 am echten Portfolio gemessen:

         Objekt    Bj    Alter  Basis  Punktraster  technisch  Endwert
         2026-1002 1998  28     52     52,00        78         78
         2026-1007 1998  28     52     52,00        78         78
         2026-999  1998  28     52     52,00        78         78

       78 Jahre bei einem 28 Jahre alten Gebaeude sind 2,5 Prozent
       Alterswertminderung - praktisch ein Neubau. Bei Alter 10 kommt
       dieselbe Formel auf 80 von 80 Jahren, also NULL Abnutzung.

       Die Ursache liegt in calcTechnisch: ein als zeitgemaess
       bewertetes Gewerk gibt dort einen AUFSCHLAG von 50 Prozent auf
       die Basis-RND, ein fehlendes gilt als zeitgemaess und bekommt ihn
       ebenfalls. Zeitgemaessheit gehoert nach Marcels Festlegung 1 aber
       in die MODERNISIERUNGSPUNKTE nach Anlage 2 - dort darf ein nie
       modernisiertes, aber zeitgemaesses Bauteil Punkte erhalten - und
       nicht in einen Aufschlag auf die technische Restnutzungsdauer.

       > Das Modell rechnet. Die Technik prueft. Der Sachverstaendige
       > entscheidet. In dieser Reihenfolge.

       Die technische RND bleibt vollstaendig in `methods.technisch`
       erhalten und wird als Plausibilitaetspruefung ausgewiesen - sie
       verschwindet nicht, sie urteilt nur nicht mehr allein.         */
    let final, finalSource, verfahren;
    /* v2974 · GEPRUEFT UND BEWUSST NICHT GEAENDERT: unter der Schwelle fuehrt die
       technische Rechnung. tools/rnd-strecke-pruefen.mjs zeigt daran einen Sprung an der
       Schwelle (GND 80, 4 P., alle Gewerke veraltet: Bj 1990 44,1 J. Modell, Bj 1995
       29,4 J. Technik). Ein Umbau auf „Modell fuehrt auch unter der Schwelle" scheiterte
       am unterschriebenen Gutachten Am Markt 18 (25DG02661): dort gilt unter der Schwelle
       die technische RND 26 J., nicht GND - Alter 40 J. (rnd-gutachten-test.mjs). Ob ueber
       der Schwelle die Technik ebenfalls fuehren soll, ist Marcels Fachfrage (Journal v2974). */
    /* v2975 · VERFAHRENSWAHL - ERSETZT DURCH v2976 (darunter). Die Grenze bei 1 Punkt war
       falsch: sie schaltete von der Technik auf das Modell um (WE03: 22 -> 44 J.), und der
       Pruefer sah es nicht (er pruefte nur „mehr Punkte nie weniger"). Stand bis v2975: */
    /* (alt) VERFAHRENSWAHL (Marcel 27.10.2026, Recherche im Journal v2975):
         ab 1 Punkt   Anlage 2 fuehrt durchgehend - unter der Schwelle GND - Alter,
                      darueber die Formel, ueber der GND Alter = GND (ImmoWertA II.5).
                      So rechnen die Gutachten Alexanderstr. (33) und Westerfeldstr. (16).
                      Die Technik prueft (Abweichung >= 20 % wird gemeldet).
         0 Punkte     das Niedrigere aus Technik (Basis: Anlage 2 mit 0 Punkten) und
                      Modell - Am Markt 18 (26) und Am Markt 9 (22). Die Technik darf
                      die RND nur KUERZEN: ein Gebaeude ohne Modernisierung bekommt
                      durch „erneuerte" Gewerke nicht mehr als das Modell, sonst gaebe
                      1 Punkt weniger als 0 (gemessen 507 Rasterfaelle).
       Ergebnis rnd-strecke-pruefen: nie keine Zahl, aelter nie mehr, mehr Punkte nie
       weniger, groesster Sprung 1,1 J. (vorher mit Gewerken 28 J.). */
    /* v2976 · fuer ALLE Punktzahlen das Niedrigere aus Technik und Modell. Die Technik
       rechnet vom Modell mit den tatsaechlichen Punkten aus (oben), kann also nur kuerzen.
       Ein Punkt mehr hebt hoechstens um die Steigung der Verordnungstabelle (Raster: +3,1 J.). */
    const modellFuehrt = punktraster.restnutzungsdauer > 0;
    const technikKuerzt = modellFuehrt
      && recommendedNachSchaden != null && recommendedNachSchaden < punktraster.restnutzungsdauer - 0.005;
    /* v7490 · Marcel 11.12.2026 („ja top“ auf den Vorschlag Mittelwert): Kuerzt die Technik, gilt
       der MITTELWERT aus technischer Alterswertminderung und Modellergebnis, wie die Gutachten
       Minden (26HOE03330: 22 und 36 -> 29) und Loehne (26HOE05072: 14 und 32 -> 23). Vorher (v2976)
       das Niedrigere, wie Am Markt 18 und Am Markt 9. Wer die alte Regel braucht, gibt
       leitwertRegel: 'niedriger' mit. Ohne kuerzende Technik aendert sich nichts. */
    const leitwertRegel = input && input.leitwertRegel === 'niedriger' ? 'niedriger' : 'mittel';
    if (technikKuerzt && leitwertRegel === 'mittel') {
      final = (recommendedNachSchaden + punktraster.restnutzungsdauer) / 2;
      verfahren = 'mittelwert';
      finalSource = 'Mittelwert aus technischer Alterswertminderung ('
        + round2(recommendedNachSchaden) + ' Jahre'
        + (applySchadensAbschlag && schadensInfo.gesamtAbschlag_pct > 0
           ? ', mit Schadensabschlag -' + schadensInfo.gesamtAbschlag_pct + ' %' : '')
        + ') und Modellergebnis nach Anlage 2 mit ' + modPoints + ' Punkten ('
        + round2(punktraster.restnutzungsdauer) + ' Jahre)';
    } else if (technikKuerzt) {
      final = recommendedNachSchaden;
      verfahren = 'technisch';
      finalSource = (applySchadensAbschlag && schadensInfo.gesamtAbschlag_pct > 0
        ? 'technische Alterswertminderung + Schadensabschlag (-' + schadensInfo.gesamtAbschlag_pct + '%)'
        : 'technische Alterswertminderung')
        + ' - Basis Anlage 2 mit ' + modPoints + ' Punkten, niedriger als das Modellergebnis';
    } else if (modellFuehrt) {
      final = punktraster.restnutzungsdauer;
      verfahren = 'punktraster';
      finalSource = punktraster.grenze === 'unter_schwelle'
        ? 'Anlage 2 ImmoWertV - unter der Schwelle: Gesamtnutzungsdauer minus Alter (Modellergebnis)'
        : 'Punktrastermethode (Anlage 2 ImmoWertV) - Modellergebnis';
      /* Schritt 5: die Technik prueft das Modell, ersetzt es nicht. */
      if (basisTechnisch > 0 && recommendedNachSchaden != null) {
        const abw = recommendedNachSchaden - final;
        const abwPct = final > 0 ? Math.abs(abw / final) * 100 : 0;
        if (abwPct >= 20) {
          grenzen.push({
            greift: true, art: 'technik_weicht_ab',
            text: 'Die technische Alterswertminderung ergibt '
                + round2(recommendedNachSchaden) + ' Jahre und weicht damit um '
                + round2(abw) + ' Jahre (' + round2(abwPct) + ' %) vom Modellergebnis ab. '
                + (abw < 0
                   ? 'Der bauliche Zustand ist schlechter, als das Modell unterstellt - '
                   + 'Erneuerungsbedarf und Instandhaltungsrückstand prüfen.'
                   : 'Der bauliche Zustand ist besser, als das Modell unterstellt - '
                   + 'prüfen, ob zeitgemäße Bauteile als Modernisierungspunkte '
                   + 'anzusetzen sind (Anlage 2 lässt das zu).')
                + ' Eine Abweichung wird sachverständig gewürdigt und begründet, '
                + 'nicht automatisch übernommen.',
            quelle: 'Fachliche Festlegung 10.10.2026, Schritt 5 - Plausibilitätsprüfung'
          });
        }
      }
    } else if (basisTechnisch > 0) {
      /* Kein Modellergebnis (relatives Alter unter der Schwelle der
         Anlage 2, oder keine Punkte) - dann traegt die technische
         Ermittlung, und das wird benannt. */
      final = recommendedNachSchaden;
      verfahren = 'technisch';
      finalSource = applySchadensAbschlag && schadensInfo.gesamtAbschlag_pct > 0
        ? 'technische Alterswertminderung + Schadensabschlag (-' + schadensInfo.gesamtAbschlag_pct + '%)'
        : 'technische Alterswertminderung - kein Modellergebnis nach Anlage 2';
    } else if (punktraster.anwendbar && punktraster.restnutzungsdauer > 0) {
      final = punktraster.restnutzungsdauer;
      verfahren = 'punktraster';
      finalSource = 'Punktrastermethode - technisch nicht mehr ableitbar (Alter >= GND)';
    } else {
      /* ── v2073 · ALTER >= GND: BASIS NULL, ABER KEIN URTEIL ───────────
         Marcels fachliche Festlegung vom 10.10.2026:

           „Die rechnerische Basis-RND beträgt 0 Jahre. Daraus darf jedoch
            nicht automatisch die tatsächliche wirtschaftliche
            Restnutzungsdauer mit 0 Jahren abgeleitet werden. Eine
            unkontrollierte Extrapolation der quadratischen
            Modernisierungsformel über ihren fachlich plausiblen Bereich
            ist ebenfalls nicht zulässig."

         HIER STAND: „kein Verfahren liefert einen Wert (Alter >= GND,
         Anlage 2 nicht anwendbar)". Das ist genau die Aussage, die
         Marcel untersagt — Anlage 2 ist bei Alter >= GND nicht
         GESETZLICH ausgeschlossen; was dort endet, ist der fachlich
         plausible Bereich ihrer Formel. Der Unterschied ist nicht
         akademisch: ein Gutachten, das sich auf einen Ausschluss beruft,
         den die Verordnung nicht hergibt, ist angreifbar.

         Was die Gegenprobe am Gutachten-Modul V4.2 zeigt, warum hier
         NICHT extrapoliert wird (am echten `verfahrenPunktraster`
         gerechnet, GND 80, 8 Punkte):

             Alter  56 ->  38,0 Jahre
             Alter  88 ->  31,6   (Scheitel)
             Alter 130 ->  42,6
             Alter 160 ->  56,0   = Kappe 0,7 * GND

         Hinter dem Scheitel STEIGT die Parabel wieder. Ein 160 Jahre
         altes Gebaeude bekaeme dort 56 Jahre Restnutzungsdauer - mehr
         als ein 56 Jahre altes mit 38. Die Formel rechnet weiter, aber
         sie bedeutet dort nichts mehr.

         Deshalb: Basis 0 ausweisen, die Pruefung VERLANGEN, und einen
         positiven Wert nur ueber `input.reelleRND` annehmen - also erst
         nach dokumentierter fachlicher Beurteilung.                    */
      final = 0;
      verfahren = 'keines';
      finalSource = 'rechnerische Basis 0 Jahre - tatsächliche Restnutzungsdauer '
                  + 'sachverständig zu beurteilen';
      grenzen.push({
        greift: true, art: 'pruefung_erforderlich',
        text: 'Das Alter (' + alter + ' J.) erreicht die Gesamtnutzungsdauer (' + gnd + ' J.). '
            + 'Die rechnerische Basis beträgt damit 0 Jahre. Daraus folgt NICHT, dass die '
            + 'wirtschaftliche Restnutzungsdauer 0 ist: ein genutztes Gebäude hat eine. '
            + 'Die Formel der Anlage 2 wird hier NICHT fortgerechnet - sie liegt hinter '
            + 'ihrem Scheitelpunkt und steigt dort wieder an, was fachlich nicht tragfähig ist. '
            + 'Zu beurteilen sind Modernisierung, Sanierung, baulicher Zustand und '
            + 'wirtschaftliche Nutzbarkeit; bei Kernsanierung ist ein fiktives Baujahr zu '
            + 'prüfen. Ein positiver Wert wird erst nach dokumentierter Beurteilung '
            + 'übernommen (reelle Restnutzungsdauer).',
        quelle: 'Fachliche Festlegung 10.10.2026 - Grenze des Modellbereichs der Anlage 2, '
              + 'kein gesetzlicher Ausschluss'
      });
    }

    if (punktraster.grenze) {
      grenzen.push({
        greift: true, art: punktraster.grenze, text: punktraster.hinweis,
        quelle: punktraster.grenze === 'unter_schwelle'
          ? 'Anlage 2 ImmoWertV, Spalte "ab einem relativen Alter von"'
          : 'Anlage 2 ImmoWertV - Modellansatz'
      });
    }

    /* Plausibilitaetsanker 30 % der GND. Paragraf 185 Abs. 3 Satz 5 BewG:
       "Die Restnutzungsdauer eines noch nutzbaren Gebaeudes betraegt regelmaessig
       mindestens 30 Prozent der wirtschaftlichen Gesamtnutzungsdauer."
       Das gilt fuer die steuerliche Grundbesitzbewertung. Fuer ein Gutachten nach
       Paragraf 7 Abs. 4 Satz 2 EStG ist es KEIN bindender Grenzwert - deshalb
       wird gemeldet und nicht gekappt.                                        */
    const mindest30 = round2(gnd * 0.30);
    const unter30 = final > 0 && final < mindest30;
    if (unter30) {
      grenzen.push({
        greift: true, art: 'unter_30_prozent',
        text: 'Ergebnis ' + round2(final) + ' Jahre liegt unter 30 % der Gesamtnutzungsdauer ('
            + mindest30 + ' Jahre) und entspräche einem AfA-Satz von '
            + round2(100 / final) + ' % gegenüber 2 % im gesetzlichen Normalfall. '
            + 'Sachverständig würdigen, bevor der Wert übernommen wird.',
        quelle: 'Paragraf 185 Abs. 3 Satz 5 BewG - dort bindend, hier Plausibilitätsanker'
      });
    }

    /* v2974 · OHNE BAUJAHR KEINE ZAHL. `Number(null)` ist 0 - ein Objekt ohne Baujahr galt
       als 2026 Jahre alt und bekam 21,3 J. (GND 80, 4 P.; gemessen am Bot-Weg
       routes/rechenkerne.js -> mapDealPilotObject, baujahr null). Die Oberflaechen pruefen
       das Baujahr vorher (deal-action, bmf-bodenabschlag, mfh-einheiten, Wizard) - der Bot nicht. */
    if (!(Number.isFinite(baujahr) && baujahr > 1000)) {
      final = 0;
      verfahren = 'keines';
      finalSource = 'kein Baujahr - keine Restnutzungsdauer';
      grenzen.unshift({ greift: true, art: 'kein_baujahr',
        text: 'Ohne Baujahr lässt sich keine Restnutzungsdauer ermitteln.', quelle: 'Eingabe' });
    }

    let reell = null;
    if (input.reelleRND != null && input.reelleRND > 0) {
      reell = round2(Number(input.reelleRND));
      final = Number(input.reelleRND);
      verfahren = 'reell';
      finalSource = 'reelle Restnutzungsdauer - sachverständige Korrektur';
    }

    return {
      input: {
        baujahr: baujahr,
        stichtag_jahr: stichtagJahr,
        alter: alter,
        gnd: gnd,
        modPoints: modPoints
      },
      methods: {
        linear: linear,
        vogels: vogels,
        ross: ross,
        parabel: parabel,
        punktraster: punktraster,
        technisch: technisch
      },
      schaeden: schadensInfo,
      recommended_rnd: round2(recommended),
      recommended_rnd_nach_schaden: round2(recommendedNachSchaden),
      final_rnd: round2(final),
      final_source: finalSource,
      /* v3.1.0-GRENZ */
      verfahren: verfahren,
      leitwert_regel: technikKuerzt ? leitwertRegel : null,
      reelle_rnd: reell,
      grenzen: grenzen,
      plausibilitaet: {
        mindest_30_prozent: mindest30,
        unterschritten: unter30,
        afa_satz_pct: final > 0 ? round2(100 / final) : null
      },
      /* ── v2073 · DIE PRUEFPFLICHT ALS FLAGGE, NICHT ALS FLIESSTEXT ────
         Marcel am 10.10.2026: „Bei überschrittener GND soll die Software
         eine sachverständige Prüfung verlangen … Ein endgültiger
         positiver RND-Wert wird erst nach dokumentierter fachlicher
         Beurteilung übernommen."

         Ein Hinweis, der nur in `grenzen[].text` steht, kann eine
         Oberflaeche nicht abfragen - sie muesste Text durchsuchen. Also
         gibt es die Pflicht als EIN Feld, das jeder Aufrufer prueft,
         bevor er einen Wert uebernimmt. Die beiden Faelle sind
         absichtlich getrennt: die 30-%-Marke ist ein Anker, der gemeldet
         und nicht gekappt wird; die ueberschrittene GND ist eine Sperre. */
      pruefung: {
        erforderlich: basisTechnisch <= 0 || unter30,
        grund: basisTechnisch <= 0
          ? 'alter_erreicht_gnd'
          : (unter30 ? 'unter_30_prozent_der_gnd' : null),
        /* Darf das Ergebnis ohne Beurteilung uebernommen werden? */
        uebernahme_gesperrt: basisTechnisch <= 0 && reell == null,
        /* Was die Sperre loest: eine dokumentierte reelle RND. */
        loest_die_sperre: 'input.reelleRND (sachverständig, mit Begründung)',
        basis_rnd_jahre: round2(Math.max(0, gnd - alter)),
        hinweis: basisTechnisch <= 0
          ? 'Rechnerische Basis 0 Jahre. Das ist KEINE Aussage, dass die wirtschaftliche '
          + 'Restnutzungsdauer 0 ist - sie ist sachverständig zu beurteilen.'
          : null
      }
    };
  }

  // ============================================================
  // AfA-VERGLEICH
  // ============================================================
  function calcAfaVergleich(input) {
    const gebAnteil = Number(input.gebaeudeanteil) || 0;
    const rnd = Number(input.rnd) || 0;
    const grenz = Number(input.grenzsteuersatz) || 0.42;
    const standardSatz = Number(input.standardAfaSatz) || 0.02;
    // V193: Default 1000 → 999 (Marcels Wunsch: "999 Euro ohne Außenbesichtigung")
    const gutachterkosten = Number(input.gutachterkosten) || 999;
    const i = Number(input.abzinsung) || 0;

    if (gebAnteil <= 0 || rnd <= 0) {
      return { valid: false, reason: 'Gebäudeanteil und RND müssen > 0 sein' };
    }

    const kurzSatz = 1 / rnd;
    const afaStandardJahr = gebAnteil * standardSatz;
    const afaKurzJahr = gebAnteil * kurzSatz;
    const mehrAfaJahr = afaKurzJahr - afaStandardJahr;
    const steuerErsparnisJahr = mehrAfaJahr * grenz;

    /* ── v3402 · DER VORTEIL IST EINE VERSCHIEBUNG, KEIN GESCHENK ─────────
       Steuer-Audit 14.11.2026 (Abschnitt 7), Marcel 15.11.2026 „anpassen, wenn es
       reinpasst". Bis v3401 stand hier die Mehr-AfA × Grenzsatz als Rente ueber die
       ganze RND. Verrechnet war nicht, dass die Standard-AfA nach der RND weiterliefe:
       die Summe der AfA bleibt dieselbe (die AHK), nur der Zeitpunkt aendert sich.
       Beispiel Gebaeude 300.000 €, RND 25, 42 %, 3 %: bis v3401 43.881 €, als Barwert
       der Verschiebung 22.923 €, bei steuerfreiem Verkauf nach 10 Jahren 21.496 €.

       Jetzt Jahr fuer Jahr bis zur Haltedauer H:
         Vorteil = Σ (AfA kurz_t − AfA Standard_t) × Grenzsatz / (1+i)^t
       AfA kurz laeuft rnd Jahre, die Standard-AfA 1/Satz Jahre (das letzte Jahr anteilig).
       Ohne Haltedauer: bis beide Reihen ausgelaufen sind (Halten auf Dauer).
       Verkauf innerhalb der Zehnjahresfrist (§ 23 EStG, privat; Vorgabe H ≤ 10): die
       hoehere AfA mindert die fortgefuehrten AK (§ 23 Abs. 3 Satz 4) und kommt beim
       Verkauf als Gewinn zurueck, abgezinst auf das Verkaufsjahr. Der Kern liest keine
       Einstellungen: Haltedauer und Steuerpflicht kommen als Parameter. */
    const _hEin = Number(input.haltedauer);
    const _tStd = standardSatz > 0 ? 1 / standardSatz : rnd;
    const _voll = Math.ceil(Math.max(rnd, _tStd) - 1e-9);
    const haltedauer = (_hEin > 0) ? Math.round(_hEin) : _voll;
    const verkaufStpfl = (_hEin > 0)
      ? (typeof input.verkaufSteuerpflichtig === 'boolean' ? input.verkaufSteuerpflichtig : haltedauer <= 10)
      : false;
    const _anteil = (t, dauer) => Math.max(0, Math.min(1, dauer - (t - 1)));
    let barwert = 0, mehrAfaSumme = 0;
    for (let t = 1; t <= haltedauer; t++) {
      const d = afaKurzJahr * _anteil(t, rnd) - afaStandardJahr * _anteil(t, _tStd);
      mehrAfaSumme += d;
      barwert += d * grenz / Math.pow(1 + i, t);
    }
    const rueckholung = verkaufStpfl ? Math.max(0, mehrAfaSumme) * grenz / Math.pow(1 + i, haltedauer) : 0;
    barwert -= rueckholung;
    /* die alte Lesart nur noch zum Vergleich (Rente ueber die RND, ohne Ausgleich) */
    const barwertAlt = i > 0 ? steuerErsparnisJahr * (1 - Math.pow(1 + i, -rnd)) / i : steuerErsparnisJahr * rnd;

    const netto = barwert - gutachterkosten;
    const roi = gutachterkosten > 0 ? (netto / gutachterkosten) : 0;

    let ampel, empfehlung;
    if (netto >= 5000) {
      ampel = 'gruen';
      empfehlung = 'Gutachten lohnt sich klar. Hohe Steuerersparnis erwartbar';
    } else if (netto >= 1000) {
      ampel = 'gelb';
      empfehlung = 'Gutachten könnte sich lohnen. Einzelfall abwägen';
    } else if (netto >= 0) {
      ampel = 'gelb';
      empfehlung = 'Grenzfall. ROI nur knapp positiv';
    } else {
      ampel = 'rot';
      empfehlung = 'Gutachten lohnt sich nicht. Standard-AfA bleibt wirtschaftlicher';
    }

    return {
      valid: true,
      input: {
        gebaeudeanteil: gebAnteil, rnd: rnd,
        grenzsteuersatz_pct: round2(grenz * 100),
        standardAfaSatz_pct: round2(standardSatz * 100),
        gutachterkosten: gutachterkosten,
        abzinsung_pct: round2(i * 100)
      },
      afa_standard: {
        satz_pct: round2(standardSatz * 100),
        jahresbetrag: round2(afaStandardJahr),
        steuerersparnis_jahr: round2(afaStandardJahr * grenz)
      },
      afa_kurz: {
        satz_pct: round2(kurzSatz * 100),
        jahresbetrag: round2(afaKurzJahr),
        steuerersparnis_jahr: round2(afaKurzJahr * grenz)
      },
      mehr_afa_jahr: round2(mehrAfaJahr),
      steuerersparnis_jahr: round2(steuerErsparnisJahr),
      steuerersparnis_barwert: round2(barwert),
      /* v3402 */
      haltedauer: haltedauer,
      haltedauer_vorgabe: !(_hEin > 0),
      verkauf_steuerpflichtig: verkaufStpfl,
      mehr_afa_bis_verkauf: round2(mehrAfaSumme),
      rueckholung_23: round2(rueckholung),
      barwert_rente_rnd_alt: round2(barwertAlt),
      gutachterkosten: gutachterkosten,
      netto_vorteil: round2(netto),
      roi_factor: round2(roi),
      ampel: ampel,
      empfehlung: empfehlung
    };
  }

  /* ═══ v1364 · DIE ZONENGRENZEN KOMMEN AUS DEM TARIF ══════════════════
     Hier stand eine dritte Steuerstaffel mit eigenen Grenzen (12.096 /
     17.443 / 68.480) - der Jahrgang 2025. Zusammen mit tax.js (11.604)
     und dashboard.js (11.784) waren das DREI verschiedene
     Grundfreibetraege im selben Programm, keiner davon 2026.

     Marcels Vorgabe: „das darf ja nicht an 3 stellen unterschiedlich
     sein." Der Satz kommt jetzt aus `Tax.calcGrenzsteuersatz()`, also aus
     demselben Tarif wie jede andere Steuerzahl der App.

     WAS BLEIBT: der Solidaritaetszuschlag ab 96.000 EUR und der Deckel
     bei 47,5 %. Beides gehoert nicht in den §-32a-Tarif, sondern ist die
     Naeherung DIESER Stelle - sie zu entfernen waere eine Aenderung am
     Ergebnis, und genau die soll es nicht geben.

     Der Rueckfall rechnet wie bisher, falls tax.js einmal fehlt. Er
     traegt bewusst KEINE eigenen Jahreszahlen mehr, sondern die lineare
     Naeherung - eine zweite Staffel waere wieder eine dritte Wahrheit. */

  function estimateGrenzsteuersatz(zve) {
    const z = Number(zve) || 0;
    let satz;
    /* v2891: der Satz der ganzen Last aus tax.js (Soli mit Freigrenze und
       Milderungszone, Kirchensteuer, Splitting aus den Steuerangaben) - hier
       stand Soli pauschal ab 96.000 EUR zvE. */
    if (typeof Tax !== 'undefined' && Tax && typeof Tax.grenzsatzGesamt === 'function') {
      return Tax.grenzsatzGesamt(z);
    }
    if (typeof Tax !== 'undefined' && Tax && typeof Tax.calcGrenzsteuersatz === 'function') {
      satz = Tax.calcGrenzsteuersatz(z);
    } else {
      /* grobe Naeherung ohne Jahresbezug - nur, wenn tax.js fehlt */
      satz = z <= 12000 ? 0 : (z <= 70000 ? 0.14 + (z - 12000) / 58000 * 0.28 : 0.42);
    }
    const soli = (z > 96000) ? satz * 0.055 : 0;
    return Math.min(0.475, satz + soli);
  }

  /* ============================================================
     v2073 · DREI ABLEITUNGEN, DIE IM WIZARD LAGEN

     Marcel am 10.10.2026, nach einem Abgleich mit seinem
     Gutachten-Modul: „schauen das die felder aus tab objekt für rnd
     wichtig sind auch tatsächlich reingehen".

     GEMESSEN: sie gingen nicht rein. `calcAll` liest `input.modPoints`,
     `input.gnd` und `input.kernsaniert` — `mapDealPilotObject` hat
     keines davon gesetzt. Die Folge war still und teuer:

       modPoints  -> clampInt(undefined,0,20) = 0   schlechteste Koeffizienten
       gnd        -> (Number(undefined) || 70) = 70  statt 80 (Anlage 1)
       kernsaniert-> false                           Kappe 0,70 statt 0,90

     Ein Objekt mit `mod_punkte = 11` rechnete also mit NULL Punkten,
     und ein ETW-Baujahr 1962 gegen eine Gesamtnutzungsdauer von 70
     statt 80 Jahren. Am Objekt 2026-001 gemessen: 10,5 Jahre statt
     einer plausiblen Zahl — und weil Anlage 2 mit 0 Punkten nichts
     hergab, gewann das technische Verfahren.

     > **Die Ableitungen FEHLTEN nicht — sie lagen im Wizard**
     > (`rnd-wizard.js`: `computeModPoints` 645, `istKernsaniert` 1282,
     > `gndFromObjektTyp` 673). Wer den Wizard bedient, bekam richtige
     > Zahlen; wer den Kern direkt rief, bekam die Defaults. Genau das
     > trennt die App von der Schnittstelle — und deshalb stehen sie
     > jetzt HIER, am Kern, und werden nicht ein zweites Mal
     > geschrieben.

     Die Zahlen sind aus dem Wizard übernommen, nicht neu erfunden:
     dieselben Höchstpunkte je Bauteil, dieselbe Staffel, dieselbe
     GND-Liste (Wohngebäude 80 seit v1439, Anlage 1 ImmoWertV).
     ============================================================ */

  /* Höchstpunkte je Bauteil nach Anlage 2 ImmoWertV, Summe 20.
     ABGELEITET aus MOD_ELEMENTS, nicht daneben geschrieben.

     v2075: In v2073 stand hier eine eigene Liste mit denselben acht
     Zahlen. Gemessen waren sie identisch - also eine Doppelung, und
     zwar genau die, die zwei Absaetze weiter unten kritisiert wird
     ("vier Ableitungen derselben Zahl laufen auseinander"). Sie wurde
     im selben Zug eingebaut, in dem der Kern die Punktevergabe
     uebernahm. Eine zweite Liste ist nicht falsch, solange sie stimmt -
     sie ist falsch, SOBALD jemand eine der beiden aendert. */
  var MOD_MAX = (function () {
    var m = {};
    MOD_ELEMENTS.forEach(function (e) { m[e.id] = e.max; });
    return m;
  })();

  /**
   * Modernisierungspunkte aus den acht Bauteil-Angaben.
   * Erwartet die Klartext-Stufen des Reiters Objekt
   * ("Keine/Nie", "> 20 Jahre", "10 - 20 Jahre", "5 - 10 Jahre",
   *  "< 5 Jahre", "Kernsanierung").
   */
  function punkteAusMod(mod) {
    if (!mod) return { total: 0, elemente: {} };
    var elemente = {}, total = 0;
    Object.keys(MOD_MAX).forEach(function (key) {
      var z = String(mod[key] || 'Keine/Nie');
      var p = 0;
      if (z.indexOf('< 5') >= 0 || /kernsanier/i.test(z)) p = MOD_MAX[key];
      else if (z.indexOf('5 - 10') >= 0 || z.indexOf('5-10') >= 0) p = Math.round(MOD_MAX[key] * 0.7);
      else if (z.indexOf('10 - 20') >= 0 || z.indexOf('10-20') >= 0) p = Math.round(MOD_MAX[key] * 0.4);
      elemente[key] = p;
      total += p;
    });
    return { total: Math.min(20, total), elemente: elemente };
  }

  /**
   * Modernisierungspunkte aus einer ja/teilweise/nein-Angabe je Bauteil.
   *
   * Dieselben Hoechstpunkte wie `punkteAusMod`, nur ein anderes
   * Eingabeformat: der BMF-Rechner und die Wohnungsliste fragen nicht
   * nach Zeitstufen, sondern nach "modernisiert ja / teilweise / nein".
   *
   * ── v2075 · WARUM DAS HIER STEHT UND NICHT DORT ─────────────────────
   * `bmf-bodenabschlag.js` hat die Punkte selbst vergeben, mit PAUSCHAL
   * 2 je Bauteil. Anlage 2 gibt Dach und Aussenwand aber je 4 - die
   * Summe ist 20, nicht 16. Am 10.10.2026 gemessen:
   *
   *     Fall                 BMF alt   Anlage 2
   *     alles modernisiert        16         20
   *     nur Dach                   2          4
   *     Dach + Aussenwand          4          8
   *
   * Wirkung auf die Restnutzungsdauer bei GND 80: bei Alter 64 sind das
   * 3,11 Jahre. Dasselbe Objekt bekam im BMF-Rechner also eine andere
   * Restnutzungsdauer als im Wizard, und zwar lautlos.
   *
   * Es war die VIERTE Stelle, die Punkte vergibt (Wizard, Kern,
   * BMF-Rechner, deal-action aus `sanstand`). Vier Ableitungen derselben
   * Zahl laufen auseinander - das hat `score-tiers.js` schon einmal
   * gezeigt. Deshalb steht sie jetzt am Kern.
   *
   * Erkannt werden: ja / voll / v / true  -> volle Punkte
   *                 teil / teilweise / h  -> halbe, aufgerundet
   *                 alles andere          -> 0
   */
  function punkteAusJaTeilNein(werte) {
    if (!werte) return { total: 0, elemente: {}, bewertet: 0 };
    var elemente = {}, total = 0, bewertet = 0;
    Object.keys(MOD_MAX).forEach(function (id) {
      var v = String(werte[id] == null ? '' : werte[id]).toLowerCase().trim();
      var p = 0;
      if (v === 'ja' || v === 'voll' || v === 'v' || v === 'true') { p = MOD_MAX[id]; bewertet++; }
      else if (v === 'teil' || v === 'teilweise' || v === 'h') { p = Math.round(MOD_MAX[id] * 0.5); bewertet++; }
      elemente[id] = p;
      total += p;
    });
    return { total: Math.min(20, total), elemente: elemente, bewertet: bewertet };
  }

  /** Kernsanierung an irgendeinem Bauteil? Dann gilt die Streckung auf 0,90·GND. */
  function istKernsaniert(mod) {
    if (!mod) return false;
    return Object.keys(mod).some(function (k) { return /kernsanier/i.test(String(mod[k] || '')); });
  }

  /**
   * Gesamtnutzungsdauer aus der Objektart, Anlage 1 ImmoWertV 2021.
   *
   * Marcels fachliche Festlegung vom 10.10.2026: „Für Eigentumswohnungen
   * in Mehrfamilienhäusern gilt standardmäßig eine GND von 80 Jahren
   * gemäß Anlage 1 ImmoWertV. Abweichende Modellvorgaben oder
   * sachverständig begründete Ansätze müssen gesondert auswählbar und
   * dokumentierbar sein."
   *
   * Das Auswählbare ist `input.gnd`: wer eine andere GND führt, setzt
   * sie und übersteuert diese Ableitung. Woher sie dann kommt, gehört
   * in den Modellvermerk — nicht hierher.
   *
   * Die Werte stimmen mit `rnd-wizard.js:673` überein. Die zentrale
   * Tabelle (`rnd-gnd-table.js`) direkt zu fragen geht NICHT: dort
   * landen unbekannte Bezeichnungen bei mfh = 80 statt bei 60 (v1439).
   */
  function gndAusObjektTyp(typ) {
    if (!typ) return 80;
    var t = String(typ).toLowerCase();
    if (t.indexOf('hotel') >= 0 || t.indexOf('budget') >= 0) return 40;
    if (t.indexOf('büro') >= 0 || t.indexOf('buero') >= 0 || t.indexOf('geschäft') >= 0
        || t.indexOf('geschaeft') >= 0) return 60;
    if (t.indexOf('industrie') >= 0 || t.indexOf('lager') >= 0 || t.indexOf('werk') >= 0) return 40;
    if (t.indexOf('garage') >= 0) return 60;
    return 80;  /* ETW, MFH, EFH, DHH, RH - Anlage 1 ImmoWertV */
  }

  // ============================================================
  // DEALPILOT-OBJEKT IMPORT (NEU V3)
  // ============================================================
  /**
   * Mappt ein DealPilot-JSON-Objekt auf RND-Eingaben.
   * Nutzt die rate_*-Felder zur automatischen Gewerke-Bewertung.
   *
   * Mapping:
   *   rate_X = 1-2 → 'veraltet'
   *   rate_X = 3   → 'standard'
   *   rate_X = 4 → 'erneuert', 5 → 'gehoben' (v2943)
   *   ds2_zustand = 'gut' / 'mittel' / 'schlecht' beeinflusst nicht-gerateten Gewerke
   *   ds2_energie F/G/H → Schaden 'energetisch_kritisch'
   *
   * Zweiter Parameter `opt` (v2073), alles optional:
   *   opt.stichtag  — der Wertermittlungsstichtag. OHNE Angabe gilt
   *                   HEUTE, nicht das Kaufdatum (siehe unten).
   *   opt.zweck     — 'verkehrswert' (Vorgabe) oder 'afa'
   *   opt.gnd       — übersteuert die Ableitung aus der Objektart
   */
  function mapDealPilotObject(d, opt) {
    if (!d) return {};
    if (d.data) d = d.data;  // ggf. wrapper auspacken

    /* v2080: macht aus jedem Wert einen String - auch aus Zahlen, 0 und
       false. Siehe die Begruendung bei `objekt_adresse` weiter unten. */
    function _text(v) { return (v == null) ? '' : String(v); }

    function rateToGrad(rate) {
      const n = parseInt(rate, 10);
      if (isNaN(n) || n === 0) return null;
      if (n <= 2) return 'veraltet';
      if (n === 3) return 'standard';
      /* v2943: gut = erneuert (halber Aufschlag wie bis v2942), nur sehr gut = gehoben */
      return n === 4 ? 'erneuert' : 'gehoben';
    }

    /* ── v2080 · DIE VERGLEICHSWERTE PASSTEN ZU KEINER ECHTEN OPTION ────
     *
     * HIER STAND eine Prüfung auf `schlecht`, `veraltet`, `sehr gut`,
     * `hochwertig`, `gehoben`. Gemessen am 10.10.2026 bietet
     * `index.html` bei `ds2_zustand` aber genau diese fünf Werte an:
     *
     *     Neubau / kernsaniert
     *     Guter Zustand
     *     Normaler Zustand
     *     Renovierungsbedürftig
     *     Stark sanierungsbedürftig
     *
     * **Keiner davon enthielt eines der gesuchten Wörter.** „Guter
     * Zustand" trägt „gut", gesucht wurde „sehr gut". Ergebnis: ALLE
     * fünf Optionen ergaben `standard`. Das Feld hatte auf die
     * Restnutzungsdauer praktisch keine Wirkung — ein stark
     * sanierungsbedürftiges Objekt wurde wie ein normales gerechnet.
     *
     * Gemeldet vom zweiten Chat am 10.10.2026, hier nachgemessen und
     * bestätigt. Dasselbe Muster wie `avm.scoreLocation`
     * (`feldname-nur-im-testdatensatz`): ein plausibler Vergleich, der
     * nie trifft, weil die Werte aus einer anderen Quelle stammen als
     * die, die der Nutzer anklickt.
     *
     * > Ein Rückfall, der immer denselben Wert liefert, ist kein
     * > Rückfall. Er ist eine Konstante mit Begründung.
     *
     * Die Zuordnung ist bewusst konservativ: „gut" ist nach Anlage 2
     * kein gehobener Standard, sondern der zeitgemäße Normalfall —
     * dieselbe Linie wie `calcTechnisch` seit v2074. Nur eine
     * Kernsanierung hebt. Die alten Wörter bleiben als Rückfall für
     * Altdatensätze stehen. */
    function zustandFallback(zustand) {
      if (zustand == null || zustand === '') return 'standard';
      const z = String(zustand).toLowerCase();
      /* Die echten Optionen des Formulars, zuerst geprüft. */
      if (z.indexOf('sanierungsbed') >= 0 || z.indexOf('renovierungsbed') >= 0) return 'veraltet';
      /* v2943: kernsaniert/Neubau = erneuert (aktueller Standard), nicht gehoben */
      if (z.indexOf('kernsaniert') >= 0 || z.indexOf('neubau') >= 0) return 'erneuert';
      if (z.indexOf('normal') >= 0 || z.indexOf('gut') >= 0) return 'standard';
      /* Altdatensätze und freie Eingaben. */
      if (z.indexOf('schlecht') >= 0 || z.indexOf('veraltet') >= 0
          || z.indexOf('abgewohnt') >= 0) return 'veraltet';
      if (z.indexOf('sehr gut') >= 0 || z.indexOf('hochwertig') >= 0
          || z.indexOf('gehoben') >= 0 || z.indexOf('neuwertig') >= 0) return 'gehoben';
      return 'standard';
    }

    // Energieklassen-Mapping (konservativ):
    //   A/A+ → 'erneuert' (energetisch top, Heizung/Dämmung modern; v2943: nicht 'gehoben')
    //   B/C/D → 'standard' (zeitgemäß)
    //   E → 'standard' (durchschnittlich, kein Veraltetheitssignal)
    //   F/G/H → 'veraltet' + Schaden-Eintrag
    function energieToGrad(energie) {
      const e = String(energie || '').toUpperCase().trim();
      if (e === 'A' || e === 'A+') return 'erneuert';
      if (e === 'B' || e === 'C' || e === 'D' || e === 'E') return null; // neutral
      if (e === 'F' || e === 'G' || e === 'H') return 'veraltet';
      return null;
    }

    const fallbackGrad = zustandFallback(d.ds2_zustand);
    const energieGrad = energieToGrad(d.ds2_energie);

    /* v1851 · N4: Gewerke-Stufen (ausst_*, Anlage 4, 1-5) ersetzen die
       Sterne - dieselbe Schwelle (<=2 veraltet, 3 standard, >=4 gehoben),
       nur die Quelle ist jetzt die Gewerke-Tabelle. Altobjekte ohne
       Gewerke-Stufen fallen auf die Sterne zurueck, bis sie einmal
       gespeichert wurden. Kueche bleibt bei den Baedern (kein Gewerk). */
    const gradBaeder   = rateToGrad(d.ausst_sanitaer)   || rateToGrad(d.rate_bad)     || fallbackGrad;
    const gradFenster  = rateToGrad(d.ausst_fenster)    || rateToGrad(d.rate_fenster) || fallbackGrad;
    const gradBoden    = rateToGrad(d.ausst_fussboeden) || rateToGrad(d.rate_boden);  // boden mappt auf "innenausbau"
    const gradKueche   = rateToGrad(d.rate_kueche); // küche kein direktes Gewerk — mit Bädern
    
    // Mehrheits-Heuristik für unbewertete Gewerke
    const counter = { veraltet: 0, standard: 0, erneuert: 0, gehoben: 0 };   /* v2943: erneuert */
    [gradBaeder, gradFenster, gradBoden, gradKueche].forEach(function (g) {
      if (g) counter[g]++;
    });
    let mehrheit = fallbackGrad;
    let max = -1;
    Object.keys(counter).forEach(function (k) {
      if (counter[k] > max) { max = counter[k]; mehrheit = k; }
    });

    // Gewerke-Bewertung: explizite rates wo verfügbar, sonst Mehrheit/fallback
    // Energieklasse beeinflusst Heizung und Außenwand (Wärmedämmung)
    /* v1856 · Marcel: „Bedachung, Fenster, Heizungsart, das haben wir ja
       alles. Das können wir ja alles schon angeben." Die Gewerke-Stufen aus
       dem Reiter Objekt (ausst_*, Anlage 4) gehen jetzt je Gewerk vor den
       Energie-Rückschluss — dieselbe Schwelle wie bei Bad/Fenster/Boden. */
    const gradDach    = rateToGrad(d.ausst_dach);
    const gradHeizung = rateToGrad(d.ausst_heizung);
    const gradWand    = rateToGrad(d.ausst_aussenwaende);
    const gradTechnik = rateToGrad(d.ausst_technik);
    const gradDecken  = rateToGrad(d.ausst_decken);
    const gradInnen   = rateToGrad(d.ausst_innenwaende);
    const gewerkeBewertung = {
      dach:       gradDach || energieGrad || mehrheit,    // Wärmedämmung Dach
      fenster:    gradFenster || energieGrad || mehrheit,
      leitungen:  gradTechnik || mehrheit,
      heizung:    gradHeizung || energieGrad || mehrheit,    // Heizung wird stark vom Energiekennwert geprägt
      aussenwand: gradWand || energieGrad || mehrheit,    // Wärmedämmung Außenwand
      baeder:     gradBaeder || mehrheit,
      decken:     gradDecken || gradInnen || mehrheit,
      technik:    gradTechnik || gradKueche || mehrheit,
      /* v2995 · NHK-Gruppen Innenwände und Fußböden */
      innenwaende: gradInnen || mehrheit,
      fussboeden:  gradBoden || mehrheit,
      grundriss:  fallbackGrad
    };

    /* v3174 · BEFUND PARKSTR. 9 (Portfolio-Modul, 04.11.2026): Heizung und Leitungen „veraltet“ aus Energieklasse G,
       obwohl `mod_heizung`/`mod_leitungen` „< 5 Jahre“ sagten - technische RND 18,4 statt 32 (Punkteverfahren).
       Die Modernisierungsjahre sind eine Aussage zum ZUSTAND des Gewerks und gehen deshalb VOR den Rückschluss aus
       der Energieklasse und vor die Mehrheit: < 5 und 5–10 Jahre -> mindestens „erneuert“, 10–20 Jahre -> mindestens
       „standard“. Sie heben nur an, nie ab (eine gehobene Stufe aus ausst_* bleibt). */
    (function () {
      var rang = { veraltet: 0, standard: 1, erneuert: 2, gehoben: 3 };
      var ausMod = function (z) {
        z = String(z || '');
        if (z.indexOf('< 5') >= 0 || /kernsanier/i.test(z) || z.indexOf('5 - 10') >= 0 || z.indexOf('5-10') >= 0) return 'erneuert';
        if (z.indexOf('10 - 20') >= 0 || z.indexOf('10-20') >= 0) return 'standard';
        return null;
      };
      var ziel = { dach: ['dach'], fenster: ['fenster'], leitungen: ['leitungen', 'technik'], heizung: ['heizung'],
        aussenwand: ['aussenwand'], baeder: ['baeder'], innenausbau: ['decken', 'innenwaende', 'fussboeden'] };
      var quelle = { dach: d.mod_dach, fenster: d.mod_fenster, leitungen: d.mod_leitungen, heizung: d.mod_heizung,
        aussenwand: d.mod_aussenwand, baeder: d.mod_baeder, innenausbau: d.mod_innenausbau };
      Object.keys(ziel).forEach(function (k) {
        var g = ausMod(quelle[k]); if (!g) return;
        ziel[k].forEach(function (gw) {
          var ist = gewerkeBewertung[gw];
          if (!ist || (rang[ist] != null && rang[ist] < rang[g])) gewerkeBewertung[gw] = g;
        });
      });
    })();

    // Energetisch kritisch?
    const schaeden = [];
    const energie = String(d.ds2_energie || '').toUpperCase();
    if (energie === 'F' || energie === 'G' || energie === 'H') {
      schaeden.push('energetisch_kritisch');
    }

    // Gebäudeanteil = Kaufpreis × geb_ant%
    let gebAnteil = 0;
    const kp = Number(d.kp || d.kaufpreis || 0);
    const ga_pct = Number((d.geb_ant != null ? d.geb_ant : 80));
    if (kp > 0) gebAnteil = kp * ga_pct / 100;

    // Grenzsteuersatz
    const grenz = parseGermanNum(d.grenz);
    const afaSatz = parseGermanNum(d.afa_satz);

    /* ── v2073 · Die acht Bauteil-Angaben aus dem Reiter Objekt ──────────
       Sie heissen dort `mod_<bauteil>` und tragen Klartext-Stufen.
       `mod_punkte` ist die im Objekt GESPEICHERTE Punktzahl (geschrieben
       von objekt-reiter.js) und hat Vorrang - sie ist das, was der
       Nutzer in der App sieht. Fehlt sie, wird aus den acht Feldern
       gerechnet: gemessen am 10.10.2026 hatten 10 von 21 Objekten
       gefuellte `mod_*` und ein LEERES `mod_punkte`. Wer nur auf
       `mod_punkte` baut, verliert bei knapp der Haelfte die Angaben. */
    var mod = {
      dach: d.mod_dach, fenster: d.mod_fenster, leitungen: d.mod_leitungen,
      heizung: d.mod_heizung, aussenwand: d.mod_aussenwand, baeder: d.mod_baeder,
      innenausbau: d.mod_innenausbau, grundriss: d.mod_grundriss
    };
    var modHatAngaben = Object.keys(mod).some(function (k) {
      var v = String(mod[k] || '').trim();
      return v !== '' && v !== 'Keine/Nie';
    });
    var gespeichertePunkte = parseInt(d.mod_punkte, 10);
    var punkteObj = punkteAusMod(mod);
    /* v3660 · Eine gespeicherte 0 ist eine ANTWORT („nicht modernisiert" im Auswahlfeld
       oder acht Mal „Keine/Nie") - sie zaehlt wie jede andere Punktzahl. Nur ein LEERES
       Feld ohne Gewerke-Angaben geht an die Rangfolge (modernisierung-herkunft.js). */
    var punkteEigen = !isNaN(gespeichertePunkte) && gespeichertePunkte >= 0
      && String(d.mod_punkte).trim() !== '';
    var modPoints = (punkteEigen && gespeichertePunkte > 0)
      ? Math.min(20, gespeichertePunkte)
      : (modHatAngaben ? punkteObj.total : (punkteEigen ? 0 : null));

    /* ── v2073 · Der Stichtag ist eine FESTLEGUNG, keine Nebenwirkung ───
       Marcel am 10.10.2026: „Maßgeblich ist der explizit festgelegte
       Wertermittlungs- beziehungsweise steuerlich relevante Stichtag.
       Für aktuelle Verkehrswertgutachten ist nicht automatisch das
       Kaufdatum maßgeblich. Für AfA-Gutachten ist der steuerlich
       relevante Betrachtungsbeginn zu berücksichtigen."

       HIER STAND `stichtag: d.kaufdat || d._at || null`. Das hat jedes
       Objekt stillschweigend zu seinem Kaufdatum gerechnet - bei einem
       2019 gekauften Haus also sieben Jahre zu jung. Am Objekt
       2026-001 gemessen: Stichtag 2026-07-01 statt heute.

       Drei Wege, in dieser Rangfolge:
         1. `opt.stichtag` - ausdruecklich gesetzt, gilt immer
         2. zweck 'afa'   - wirtschaftlicher Uebergang (Nutzen-/Lasten-
                            wechsel), sonst Kaufdatum
         3. Vorgabe       - HEUTE, denn ein Verkehrswert wird auf einen
                            aktuellen Stichtag ermittelt
       Welcher Weg gegriffen hat, steht in `stichtag_herkunft` - eine
       Herkunftsangabe gehoert an den Wert, nicht in ein Protokoll. */
    var zweck = (opt && opt.zweck) || 'verkehrswert';
    var stichtag, stichtagHerkunft;
    if (opt && opt.stichtag) {
      stichtag = opt.stichtag;
      stichtagHerkunft = 'ausdruecklich gesetzt';
    } else if (zweck === 'afa') {
      stichtag = d.wirtschaftlicher_uebergang || d.kaufdat || d._at || null;
      stichtagHerkunft = d.wirtschaftlicher_uebergang
        ? 'wirtschaftlicher Übergang (steuerlicher Betrachtungsbeginn)'
        : (d.kaufdat ? 'Kaufdatum - wirtschaftlicher Übergang fehlt' : 'nicht bestimmbar');
    } else {
      stichtag = new Date().toISOString().slice(0, 10);
      stichtagHerkunft = 'heute (Verkehrswert-Stichtag)';
    }

    var gndGesetzt = opt && opt.gnd != null && Number(opt.gnd) > 0;
    var gnd = gndGesetzt ? Number(opt.gnd) : gndAusObjektTyp(d.objart);

    /* ══ v3660 · KEIN STILLES 0 MEHR ═══════════════════════════════════════
       Hier stand `: 0` - ein Objekt ohne jede Modernisierungsangabe rechnete
       die Anlage 2 mit „nicht modernisiert". Gemessen 17.11.2026 an einem
       Paket von Haeusern der 1950er mit WDVS, Dachdaemmung und Brennwert-
       heizung im Exposé: RND 12 bis 14 Jahre. Die Rangfolge (eigene Angabe,
       Zustand, Exposé/Bilder, Rueckfall nach Alter und Energieklasse) liegt
       in modernisierung-herkunft.js; dieser Kern bekommt nur die Zahl. */
    var modHerkunft = null;
    var DpM = (typeof window !== 'undefined' && window.DpModernisierung) || null;
    if (modPoints == null) {
      if (DpM && typeof DpM.bestimmen === 'function') {
        var _ab = d.mod_ableitung;
        if (typeof _ab === 'string') { try { _ab = _ab ? JSON.parse(_ab) : null; } catch (e) { _ab = null; } }
        var _sj = parseInt(String(stichtag || '').slice(0, 4), 10) || new Date().getFullYear();
        try {
          modHerkunft = DpM.bestimmen({ zustand: d.ds2_zustand, zustand_quelle: d.ds2_zustand_quelle || 'eigene',
            ableitung: _ab, baujahr: d.baujahr, stichtag_jahr: _sj, energieklasse: d.ds2_energie });
        } catch (e) { modHerkunft = null; }
      }
      modPoints = modHerkunft ? modHerkunft.punkte : 0;
    }

    return {
      baujahr: parseInt(d.baujahr, 10) || null,
      stichtag: stichtag,
      stichtag_herkunft: stichtagHerkunft,
      zweck: zweck,
      objektTyp: mapObjektTyp(d.objart),
      /* v2073 - vorher fehlten diese drei und liefen in die Defaults */
      gnd: gnd,
      gnd_herkunft: gndGesetzt
        ? 'ausdruecklich gesetzt'
        : 'Anlage 1 ImmoWertV, abgeleitet aus der Objektart "' + (d.objart || 'unbekannt') + '"',
      modPoints: modPoints,
      modPoints_herkunft: modHerkunft ? modHerkunft.kurz
        : ((punkteEigen && gespeichertePunkte > 0) ? 'Feld mod_punkte im Objekt'
        : (modHatAngaben ? 'gerechnet aus den acht mod_*-Angaben'
        : (punkteEigen ? 'Feld mod_punkte im Objekt' : 'keine Modernisierungsangaben'))),
      /* v3660 · Herkunft samt Satz und Gewerken, wenn die Punkte nicht eingetragen sind */
      modernisierung: modHerkunft,
      modPoints_elemente: punkteObj.elemente,
      kernsaniert: istKernsaniert(mod),
      gewerkeBewertung: gewerkeBewertung,
      schaeden: schaeden,
      // Gutachten-Metadaten
      /* ── v2080 · ZWEI ABSTURZSTELLEN BEI ZAHLEN ─────────────────────
         HIER STAND `(d.plz || '').trim()` und `(d.ort || '').trim()`.
         Kommt die PLZ als ZAHL statt als Text - und aus einer fremden
         Datenquelle kommt sie so - gibt `32609 || ''` die Zahl zurueck,
         und Zahlen haben kein `.trim`:

             TypeError: (d.plz || "").trim is not a function

         Der zweite Chat hat es an der PLZ gemeldet; nachgemessen trifft
         es auch `d.ort`. `d.str` und `d.hnr` sind robust, weil sie nur
         verkettet und erst am Ende getrimmt werden - derselbe Ausdruck,
         andere Reihenfolge, anderer Ausgang.

         `_text()` macht aus allem einen String, auch aus 0 und false.
         Ein Absturz in der Abbildung nimmt den ganzen Aufruf mit, und
         zwar bevor irgendetwas gerechnet wurde. */
      objekt_adresse: (_text(d.str) + ' ' + _text(d.hnr)).trim()
                    + (d.plz || d.ort
                       ? ', ' + _text(d.plz).trim() + ' ' + _text(d.ort).trim()
                       : ''),
      objekt_einheit: d._name || '',
      wohnflaeche: parseGermanNum(d.wfl),
      // AfA
      gebaeudeanteil: gebAnteil,
      grenzsteuerMode: grenz > 0 ? 'manual' : 'manual',
      grenzsteuerManual: grenz > 0 ? grenz / 100 : 0.42,
      standardAfaSatz: afaSatz > 0 ? afaSatz / 100 : 0.02,
      zveAuto: parseGermanNum(d.zve) || 60000,
      // Energie-Info zur Anzeige
      energieklasse: d.ds2_energie || '',
      // Audit-Trail
      _imported_from: 'DealPilot',
      _import_kuerzel: d.kuerzel || d._name
    };
  }

  function mapObjektTyp(objart) {
    if (!objart) return 'mfh';
    const o = String(objart).toLowerCase();
    if (o === 'etw' || o.indexOf('eigentum') >= 0) return 'etw';
    if (o === 'mfh' || o.indexOf('mehrfamilien') >= 0) return 'mfh';
    if (o === 'efh' || o.indexOf('einfamilien') >= 0) return 'efh';
    if (o.indexOf('büro') >= 0 || o.indexOf('buero') >= 0) return 'buero';
    if (o.indexOf('hotel') >= 0) return 'hotel';
    return 'etw';
  }

  function parseGermanNum(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v;
    return parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;
  }

  // ============================================================
  // HELPERS
  // ============================================================
  function round2(n) {
    if (!isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  }
  function clampInt(n, min, max) {
    n = parseInt(n, 10);
    if (isNaN(n)) n = min;
    return Math.max(min, Math.min(max, n));
  }
  function parseStichtagYear(stichtag) {
    if (stichtag == null) return new Date().getFullYear();
    if (typeof stichtag === 'number') return stichtag;
    if (stichtag instanceof Date) return stichtag.getFullYear();
    const s = String(stichtag).trim();
    const m1 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m1) return parseInt(m1[1], 10);
    const m2 = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
    if (m2) return parseInt(m2[3], 10);
    const m3 = s.match(/^(\d{4})$/);
    if (m3) return parseInt(m3[1], 10);
    return new Date().getFullYear();
  }
  function punkteToGrad(p) {
    if (p <= 1) return 'nicht modernisiert';
    if (p <= 5) return 'kleine Modernisierungen im Rahmen der Instandhaltung';
    if (p <= 10) return 'mittlerer Modernisierungsgrad';
    if (p <= 17) return 'überwiegend modernisiert';
    return 'umfassend modernisiert';
  }

  // Zahlen formatieren wie im Original-Gutachten (deutsches Komma)
  function fmtNum2(n) {
    return Number(n).toFixed(2).replace('.', ',');
  }
  function fmtNum4(n) {
    return Number(n).toFixed(4).replace('.', ',');
  }

  // EXPORT
  global.DealPilotRND = {
    VERSION: '3.2.0',   /* v3.1.0-GRENZ · 3.2.0 = v7490 Mittelwert-Regel */
    MOD_ELEMENTS: MOD_ELEMENTS,
    GEWERKE: GEWERKE,
    GEWERKE_VORLAGE: GEWERKE_VORLAGE,   /* v2995 */
    GEWICHT_QUELLE: GEWICHT_QUELLE,
    GRADE: GRADE,
    PUNKTRASTER_KOEFF: PUNKTRASTER_KOEFF,
    SCHADEN_KATALOG: SCHADEN_KATALOG,
    calcLinear: calcLinear,
    calcVogels: calcVogels,
    calcRoss: calcRoss,
    calcParabel: calcParabel,
    calcPunktraster: calcPunktraster,
    calcTechnisch: calcTechnisch,
    processSchaeden: processSchaeden,
    calcAll: calcAll,
    calcAfaVergleich: calcAfaVergleich,
    estimateGrenzsteuersatz: estimateGrenzsteuersatz,
    mapDealPilotObject: mapDealPilotObject,
    /* v2073 - die drei Ableitungen, die bis dahin nur im Wizard lagen.
       Sie stehen hier, damit der Wizard sie von HIER nimmt und keine
       zweite Fassung entsteht: `score-tiers.js` hat gezeigt, was eine
       erlaubte Doppelung kostet (vier Kopien, drei davon abweichend). */
    MOD_MAX: MOD_MAX,
    punkteAusMod: punkteAusMod,
    punkteAusJaTeilNein: punkteAusJaTeilNein,
    istKernsaniert: istKernsaniert,
    gndAusObjektTyp: gndAusObjektTyp,
    punkteToGrad: punkteToGrad,
    parseStichtagYear: parseStichtagYear,
    fmtNum2: fmtNum2,
    fmtNum4: fmtNum4
  };
})(typeof window !== 'undefined' ? window : globalThis);
