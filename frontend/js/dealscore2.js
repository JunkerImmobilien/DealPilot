'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   DealPilot V36 — DealScore 2.0 / Investor Deal Score
   
   Bewertet einen Deal von 0-100 in 5 Hauptkategorien mit Sub-KPIs.
   Vollständige Implementierung des Konzepts vom 29.04.2026.
   
   Public API (window.DealScore2):
     compute(deal, config?)  → { score, label, color, categories, factors, explanation }
     getDefaults()           → DEFAULT_CONFIG (Hauptgewichtungen, Sub-Gewichtungen, Schwellen)
     loadConfig()            → liest aus localStorage oder Defaults
     saveConfig(config)      → persistiert in localStorage
     resetConfig()           → löscht User-Override, fällt auf Defaults zurück
     interpolate(value, points) → Helper für lineare Interpolation
   
   Datenmodell `deal`:
     {
       kaufpreis, gesamtkosten, eigenkapital, jahreskaltmiete, monatlicheNkm,
       monatlicheEinnahmen, monatlicheAusgaben, monatlicheKreditrate, jahresCashflow,
       dscr, ltv, zinsSatz, tilgung, eigenkapitalQuote,
       leerstandPct, instandhaltungPctNkm,
       zustand,             // "neubau"|"gut"|"normal"|"renovierungsbeduerftig"|"stark_sanierungsbeduerftig"
       energieKlasse,       // "A+"|"A"|"B"|"C"|"D"|"E"|"F"|"G"|"H" oder ""
       mietausfallRisiko,   // "sehr_niedrig"|"niedrig"|"mittel"|"erhoeht"|"hoch"
       istMieteEurQm, marktmieteEurQm, mietwachstumPct,
       bevoelkerung,        // "stark_wachsend"|"wachsend"|"stabil"|"leicht_fallend"|"stark_fallend"
       nachfrage,           // "sehr_stark"|"stark"|"mittel"|"schwach"|"sehr_schwach"
       mikrolage,           // "sehr_gut"|"gut"|"mittel"|"einfach"|"problematisch"
       wertsteigerung, entwicklungsmoeglichkeiten,
       eigenerFaktor, marktFaktor
     }
═══════════════════════════════════════════════════════════════════════════ */

window.DealScore2 = (function() {

  var STORAGE_KEY = 'dp_dealscore2_config';
  // V107: Preset-Schlüssel — gespeichert wird der Name des aktiven Presets,
  //       die eigentliche Config wird beim load aus dem Preset gelesen
  //       (außer der User hat manuell editiert → preset='custom').
  var PRESET_KEY  = 'dp_dealscore2_preset';

  /* ─────────────────────────────────────────────────────────────
     DEFAULTS — entsprechen 1:1 dem Konzeptdokument
  ───────────────────────────────────────────────────────────── */
  var DEFAULTS = {
    // Hauptgewichtungen (müssen 100 ergeben — werden bei Berechnung normalisiert)
    weights: {
      rendite:      35,
      finanzierung: 25,
      risiko:       20,
      lage:         10,
      upside:       10
    },
    // Sub-Gewichtungen je Kategorie
    subWeights: {
      rendite: {
        bruttorendite: 25,
        nettorendite:  30,
        cashflow:      25,
        cashOnCash:    20
      },
      finanzierung: {
        dscr:                35,
        ltv:                 30,
        zins:                15,
        tilgung:             10,
        eigenkapitalbedarf:  10
      },
      risiko: {
        leerstand:     20,
        instandhaltung:20,
        baujahr:       15,
        energie:       15,
        mietausfall:   10,
        qualitaet:     20    // V42: Q&Z-Sterne-Bewertung
      },
      lage: {
        marktVsIst:        25,
        mietwachstum:      25,
        bevoelkerung:      20,
        nachfrage:         15,
        mikrolage:         15
      },
      upside: {
        mietsteigerung:        35,
        kaufpreisFaktor:       30,
        wertsteigerung:        20,
        entwicklungs:          15
      }
    },
    // Schwellen (Punkt-Definitionen für lineare Interpolation)
    // Format: array of [value, points] - sortiert aufsteigend nach value
    thresholds: {
      bruttorendite:    [[4, 20], [5, 50], [7, 80], [9, 100]],
      nettorendite:     [[2.5, 20], [3.5, 50], [5, 80], [6.5, 100]],
      cashflow:         [[-300, 0], [-100, 30], [0, 60], [200, 85], [500, 100]],
      /* v4760: EK-Rendite Stufe 2 (nach Steuer, mit Tilgung) statt Cash-on-Cash.
         War [[0,0],[3,40],[6,70],[10,100]]. Um rund 2 bis 5 Punkte verschoben,
         weil Tilgung und Steuerwirkung jetzt mitzählen; an 44 Staging-Objekten
         gemessen: Gesamtscore im Mittel +0,5, Median 0 (Dateien/Score/umstellung-ek-rendite-2026-11-25.md). */
      cashOnCash:       [[2, 0], [6, 40], [10, 70], [15, 100]],
      dscr:             [[0.9, 0], [1.0, 40], [1.1, 60], [1.2, 80], [1.3, 100]],
      // LTV: investorfreundlich — Range-Buckets
      ltvBuckets: [
        { min: 0,    max: 70,   points: 85 },
        { min: 70,   max: 85,   points: 95 },
        { min: 85,   max: 95,   points: 100 },
        { min: 95,   max: 105,  points: 75 },
        { min: 105,  max: 999,  points: 30 }
      ],
      zins:    [[3.0, 100], [3.5, 85], [4.0, 70], [4.5, 50], [5.5, 20]],  // niedrig=besser
      tilgung: [
        { min: 0,    max: 1,    points: 40 },
        { min: 1,    max: 2,    points: 80 },
        { min: 2,    max: 3,    points: 100 },
        { min: 3,    max: 4,    points: 90 },
        { min: 4,    max: 999,  points: 60 }
      ],
      eigenkapitalbedarf: [[10, 100], [20, 80], [30, 60], [40, 30]],   // niedriger=besser
      leerstand:          [[3, 100], [5, 80], [8, 50], [12, 20]],      // niedriger=besser
      instandhaltung:     [[8, 100], [12.5, 80], [20, 50], [30, 20]],  // niedriger=besser, 10-15% mittig auf 12.5
      // Energieklassen-Mapping
      energieKlassen: {
        'A+': 100, 'A': 100, 'B': 90, 'C': 80, 'D': 65, 'E': 50, 'F': 35, 'G': 20, 'H': 10
      },
      // Marktmiete vs Ist-Miete: Quotient Ist/Markt × 100
      marktVsIst:    [[80, 100], [90, 85], [100, 70], [110, 45], [120, 20]],
      mietwachstum:  [[0, 20], [1, 50], [2, 70], [3, 85], [4, 100]],
      // Mietsteigerungspotenzial: (Markt - Ist) / Ist × 100
      mietsteigerung: [[-1, 10], [0, 40], [10, 70], [20, 85], [30, 100]],
      kaufpreisFaktor: [[0.8, 100], [0.9, 85], [1.0, 65], [1.1, 40], [1.2, 15]]
    },
    // Kategoriale Mappings (Strings → Punkte)
    categorical: {
      zustand: {
        'neubau':                       100,
        'gut':                          85,
        'normal':                       65,
        'renovierungsbeduerftig':       40,
        'stark_sanierungsbeduerftig':   15
      },
      mietausfall: {
        'sehr_niedrig': 100, 'niedrig': 80, 'mittel': 60, 'erhoeht': 35, 'hoch': 15
      },
      bevoelkerung: {
        'stark_wachsend': 100, 'wachsend': 80, 'stabil': 60, 'leicht_fallend': 35, 'stark_fallend': 10
      },
      nachfrage: {
        'sehr_stark': 100, 'stark': 80, 'mittel': 60, 'schwach': 35, 'sehr_schwach': 10
      },
      mikrolage: {
        'sehr_gut': 100, 'gut': 80, 'mittel': 60, 'einfach': 35, 'problematisch': 10
      },
      wertsteigerung: {
        'sehr_hoch': 100, 'hoch': 80, 'mittel': 60, 'niedrig': 35, 'keines': 10
      },
      entwicklungs: {
        'mehrere':   100, 'eine_starke': 80, 'begrenzt': 50, 'kaum': 25, 'keine': 10
      }
    },
    // LTV+DSCR Interaktion: Anpassung auf den Finanzierungs-Score
    ltvDscrInteraction: {
      bonusHighLtvHighDscr:        +5,   // LTV ≥ 95 + DSCR ≥ 1.20
      maluHighLtvLowDscr:          -20,  // LTV ≥ 95 + DSCR < 1.00
      maluVeryHighLtvLowDscr:      -25   // LTV > 105 + DSCR < 1.10
    },
    // Default-Punkte bei fehlenden Werten (neutral)
    neutralFallback: 60
  };

  /* ─────────────────────────────────────────────────────────────
     V107 — PRESETS (Bewertungsprofile)
     Drei vorkonfigurierte Profile + "custom" wenn der User editiert.
     Gleiche Struktur wie DEFAULTS, nur abweichende Werte überschreiben.
  ───────────────────────────────────────────────────────────── */
  var PRESETS = {
    /**
     * BALANCED = der bisherige Default. Ausgewogen, breit anwendbar.
     */
    balanced: {
      key: 'balanced',
      label: 'Ausgewogen',
      description: 'Breit einsetzbar — für Buy & Hold wie für Trade-Deals.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 6h6z"/><path d="m19 7-3 6h6z"/><path d="M8 21h8"/></svg>',
      // Keine Overrides nötig — nimmt 1:1 die DEFAULTS
      overrides: {}
    },

    /**
     * CONSERVATIVE = strenger. Mehr Gewicht auf Risiko + Finanzierung,
     * höhere Schwellen für gute Punkte. Geeignet für Anleger die Substanz
     * + Cashflow-Sicherheit über Renditejagd stellen.
     */
    conservative: {
      key: 'conservative',
      label: 'Vorsichtig',   /* v2548 · vorher „Konservativ" - ein Name mit dem Anlegerprofil */
      description: 'Substanz und Cashflow-Sicherheit vor Renditejagd.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      overrides: {
        // Hauptgewichtungen: Risiko + Finanzierung wichtiger, Upside weniger
        weights: {
          rendite:      30,   // war 35
          finanzierung: 30,   // war 25
          risiko:       25,   // war 20
          lage:         10,
          upside:        5    // war 10
        },
        // Strengere Renditen-Schwellen — gute Punkte erst ab höherer Brutto/Nettomietrendite
        thresholds: {
          bruttorendite:  [[5, 20], [6, 50], [8, 80], [10, 100]],   // war [4,20][5,50][7,80][9,100]
          nettorendite:   [[3.5, 20], [4.5, 50], [6, 80], [7.5, 100]],
          // Cashflow strenger — negativer CF bestraft härter
          cashflow:       [[-200, 0], [0, 30], [150, 60], [400, 85], [700, 100]],
          cashOnCash:     [[3, 0], [7, 40], [12, 70], [16, 100]],   // v4760 Stufe 2, war [[0,0],[4,40],[8,70],[12,100]]
          // DSCR strenger — 1.2 erst 70 Punkte (war 80), 1.3 nur 90
          dscr:           [[1.0, 0], [1.1, 30], [1.2, 60], [1.3, 85], [1.4, 100]],
          // LTV strenger — schon ab 80% volle Punkte verlieren
          ltvBuckets: [
            { min: 0,    max: 60,   points: 100 },
            { min: 60,   max: 75,   points: 90 },
            { min: 75,   max: 85,   points: 70 },
            { min: 85,   max: 95,   points: 45 },
            { min: 95,   max: 999,  points: 15 }
          ],
          // Tilgung strenger — mind. 2% für gute Punkte
          tilgung: [
            { min: 0,    max: 1.5,  points: 30 },
            { min: 1.5,  max: 2.5,  points: 70 },
            { min: 2.5,  max: 4,    points: 100 },
            { min: 4,    max: 999,  points: 80 }
          ]
        }
      }
    },

    /**
     * OPTIMISTIC = lockerer. Schon mittlere Werte werden positiv bewertet.
     * Gewichtung schiebt Rendite + Upside nach vorn — passt für aggressivere
     * Wachstumsstrategien.
     */
    optimistic: {
      key: 'optimistic',
      label: 'Renditeorientiert',   /* v2548 · vorher „Optimistisch" */
      description: 'Wachstum: Rendite und Upside zählen, LTV wird toleriert.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
      overrides: {
        // Hauptgewichtungen: Rendite + Upside wichtiger
        weights: {
          rendite:      40,   // war 35
          finanzierung: 20,   // war 25
          risiko:       15,   // war 20
          lage:         10,
          upside:       15    // war 10
        },
        // Niedrigere Schwellen — schon mittlere Werte sind "gut"
        thresholds: {
          bruttorendite:  [[3, 30], [4, 60], [6, 85], [8, 100]],     // war [4,20][5,50][7,80][9,100]
          nettorendite:   [[2, 30], [3, 60], [4.5, 85], [6, 100]],
          cashflow:       [[-400, 0], [-150, 40], [0, 70], [150, 90], [400, 100]],
          cashOnCash:     [[0, 0], [5, 50], [9, 80], [13, 100]],    // v4760 Stufe 2, war [[-2,0],[2,50],[5,80],[9,100]]
          dscr:           [[0.85, 0], [0.95, 40], [1.05, 65], [1.15, 85], [1.25, 100]],
          // LTV lockerer — auch hohe LTV bekommt noch ordentliche Punkte (Hebel-Strategie)
          ltvBuckets: [
            { min: 0,    max: 75,   points: 80 },
            { min: 75,   max: 90,   points: 95 },
            { min: 90,   max: 100,  points: 100 },
            { min: 100,  max: 110,  points: 80 },
            { min: 110,  max: 999,  points: 50 }
          ],
          // Tilgung lockerer — auch 1% reicht für ordentliche Punkte
          tilgung: [
            { min: 0,    max: 0.5,  points: 50 },
            { min: 0.5,  max: 1.5,  points: 80 },
            { min: 1.5,  max: 3,    points: 100 },
            { min: 3,    max: 999,  points: 75 }
          ]
        }
      }
    },

    /* V462 - Investor-Profile: Lage / Cashflow / Sicherheit */
    lage: {
      key: 'lage',
      label: 'Lage-Fokus',
      description: 'Die Lage entscheidet — für wertstabile A- und B-Lagen.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
      overrides: { weights: { rendite: 20, finanzierung: 15, risiko: 15, lage: 40, upside: 10 } }
    },
    cashflow: {
      key: 'cashflow',
      label: 'Cashflow-Fokus',
      description: 'Für alle, denen der monatliche Überschuss am wichtigsten ist.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 21a8 8 0 1 1 0-16"/><path d="M3 11h9"/><path d="M3 15h7"/></svg>',
      overrides: { weights: { rendite: 40, finanzierung: 25, risiko: 20, lage: 8, upside: 7 } }
    },
    sicherheit: {
      key: 'sicherheit',
      label: 'Sicherheit',
      description: 'Solide Finanzierung schlägt Renditejagd.',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
      overrides: { weights: { rendite: 25, finanzierung: 30, risiko: 30, lage: 10, upside: 5 } }
    }
  };
  // Default-Preset (Fallback wenn nichts gespeichert)
  var DEFAULT_PRESET_KEY = 'balanced';


  /* ─────────────────────────────────────────────────────────────
     HELPER: lineare Interpolation
     points: [[v1, p1], [v2, p2], ...] sortiert aufsteigend nach v
     - value < v1     → p1
     - value >= vN    → pN
     - dazwischen: lineare Interpolation
  ───────────────────────────────────────────────────────────── */
  function interpolate(value, points) {
    if (value === null || value === undefined || isNaN(value)) return null;
    if (!points || points.length === 0) return null;
    if (value <= points[0][0]) return points[0][1];
    if (value >= points[points.length - 1][0]) return points[points.length - 1][1];
    for (var i = 1; i < points.length; i++) {
      var p1 = points[i - 1], p2 = points[i];
      if (value < p2[0]) {
        var ratio = (value - p1[0]) / (p2[0] - p1[0]);
        return p1[1] + ratio * (p2[1] - p1[1]);
      }
    }
    return points[points.length - 1][1];
  }
  function bucketLookup(value, buckets) {
    if (value === null || value === undefined || isNaN(value)) return null;
    for (var i = 0; i < buckets.length; i++) {
      var b = buckets[i];
      // Bucket-Match: untere Grenze inklusiv, obere exklusiv (außer letzter)
      var isLast = (i === buckets.length - 1);
      if (value >= b.min && (isLast ? value <= b.max : value < b.max)) {
        return b.points;
      }
    }
    return null;
  }
  function clamp(n, lo, hi) {
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }
  function num(x) {
    if (x === null || x === undefined || x === '') return null;
    var n = (typeof x === 'number') ? x : parseFloat(x);
    return (isNaN(n) || !isFinite(n)) ? null : n;
  }

  /* ─────────────────────────────────────────────────────────────
     KATEGORIEN-BERECHNUNGEN
     Jede Funktion gibt ein Objekt mit { score, breakdown[] }
     breakdown[i] = { name, value, points, weight, applied }
   ─────────────────────────────────────────────────────────────*/

  function scoreRendite(deal, cfg) {
    var t = cfg.thresholds, w = cfg.subWeights.rendite;
    var bd = [];

    var bmr = num(deal.bruttorendite);
    bd.push({
      key: 'bruttorendite', name: 'Bruttorendite',
      value: bmr, unit: '%',
      points: bmr !== null ? interpolate(bmr, t.bruttorendite) : null,
      weight: w.bruttorendite
    });

    var nmr = num(deal.nettorendite);
    bd.push({
      key: 'nettorendite', name: 'Nettorendite',
      value: nmr, unit: '%',
      points: nmr !== null ? interpolate(nmr, t.nettorendite) : null,
      weight: w.nettorendite
    });

    var cf = num(deal.cashflowMonatlich);
    bd.push({
      key: 'cashflow', name: 'Cashflow / Mon.',
      value: cf, unit: '€',
      points: cf !== null ? interpolate(cf, t.cashflow) : null,
      weight: w.cashflow
    });

    var coc = num(deal.cashOnCash);
    bd.push({
      key: 'cashOnCash', name: _cocName(deal),   /* v6100 · E3: der Name folgt dem tatsächlich verwendeten Wert */
      value: coc, unit: '%',
      points: coc !== null ? interpolate(coc, t.cashOnCash) : null,
      weight: w.cashOnCash
    });

    return _aggregate(bd, cfg);
  }

  /* v2144 · Dieselbe Rangfolge der Feldnamen wie in `dealscore.js`
     (`_istBarkauf`): `darlehen` > `d_total` > `d1 + d2`. Zwei Kerne,
     die dieselbe Frage verschieden beantworten, waeren schlimmer als
     zwei, die sie gar nicht stellen.

     Eine 0 ist eine Zahl und beendet die Suche — sonst wuerde ein
     ausdruecklicher Barkauf (`darlehen: 0`) weitergereicht und an
     einem alten `d1` haengenbleiben.

     Sagt KEIN Aufrufer etwas, bleibt alles wie vor v2144. */
  function _ds2Barkauf(deal) {
    if (!deal) return false;
    var kandidaten = [deal.darlehen, deal.d_total];
    if (deal.d1 != null && deal.d1 !== '') {
      kandidaten.push(Number(deal.d1 || 0) + Number(deal.d2 || 0));
    }
    for (var i = 0; i < kandidaten.length; i++) {
      var d = kandidaten[i];
      if (d === undefined || d === null || d === '') continue;
      var n = Number(d);
      if (!isFinite(n)) continue;
      return n <= 0;
    }
    return false;
  }

  function scoreFinanzierung(deal, cfg) {
    var t = cfg.thresholds, w = cfg.subWeights.finanzierung;
    var bd = [];

    /* ══ v2144 · BEIM BARKAUF GIBT ES KEINEN DSCR UND KEINEN LTV ═════
       `null` statt `0` — damit greift `_aggregate()`, nimmt beide aus
       der Gewichtung und setzt `applied: false`. Der Mechanismus war
       schon da; er sah eine 0 nur nicht als Abwesenheit an.

       `grund` sagt der Anzeige, WARUM — eine Kennzahl, die nicht
       anwendbar ist, gehoert benannt und nicht beziffert. */
    var barkauf = _ds2Barkauf(deal);

    var dscr = barkauf ? null : num(deal.dscr);
    bd.push({
      key: 'dscr', name: 'DSCR', value: dscr, unit: '',
      points: dscr !== null ? interpolate(dscr, t.dscr) : null,
      weight: w.dscr,
      grund: barkauf ? 'ohne Kapitaldienst gibt es keinen Deckungsgrad' : undefined
    });

    var ltv = barkauf ? null : num(deal.ltv);
    bd.push({
      key: 'ltv', name: 'LTV', value: ltv, unit: '%',
      points: ltv !== null ? bucketLookup(ltv, t.ltvBuckets) : null,
      weight: w.ltv,
      grund: barkauf ? 'am Objekt ist kein Darlehen hinterlegt' : undefined
    });

    var zins = num(deal.zinsSatz);
    bd.push({
      key: 'zins', name: 'Zinssatz', value: zins, unit: '%',
      points: zins !== null ? interpolate(zins, t.zins) : null,
      weight: w.zins
    });

    var til = num(deal.tilgung);
    bd.push({
      key: 'tilgung', name: 'Tilgung', value: til, unit: '%',
      points: til !== null ? bucketLookup(til, t.tilgung) : null,
      weight: w.tilgung
    });

    var ekq = num(deal.eigenkapitalQuote);
    bd.push({
      key: 'eigenkapitalbedarf', name: 'EK-Bedarf', value: ekq, unit: '%',
      points: ekq !== null ? interpolate(ekq, t.eigenkapitalbedarf) : null,
      weight: w.eigenkapitalbedarf
    });

    var agg = _aggregate(bd, cfg);

    // LTV+DSCR Interaktion
    if (ltv !== null && dscr !== null) {
      var inter = cfg.ltvDscrInteraction;
      var adj = 0;
      var note = null;
      if (ltv >= 95 && dscr >= 1.20) {
        adj = inter.bonusHighLtvHighDscr;
        note = 'Hohe Finanzierung mit starkem DSCR (Bonus +' + adj + ')';
      } else if (ltv >= 95 && dscr < 1.00) {
        adj = inter.maluHighLtvLowDscr;
        note = 'Hohe Finanzierung mit schwachem DSCR (Malus ' + adj + ')';
      } else if (ltv > 105 && dscr < 1.10) {
        adj = inter.maluVeryHighLtvLowDscr;
        note = 'Sehr hohe Finanzierung + niedriger DSCR (Malus ' + adj + ')';
      }
      if (adj !== 0) {
        agg.score = clamp(agg.score + adj, 0, 100);
        agg.interactionAdjustment = adj;
        agg.interactionNote = note;
      }
    }
    return agg;
  }

  function scoreRisiko(deal, cfg) {
    var t = cfg.thresholds, w = cfg.subWeights.risiko, c = cfg.categorical;
    var bd = [];

    var ls = num(deal.leerstandPct);
    bd.push({
      key: 'leerstand', name: 'Leerstand', value: ls, unit: '%',
      points: ls !== null ? interpolate(ls, t.leerstand) : null,
      weight: w.leerstand
    });

    var ih = num(deal.instandhaltungPctNkm);
    bd.push({
      key: 'instandhaltung', name: 'Instandhaltung', value: ih, unit: '%',
      points: ih !== null ? interpolate(ih, t.instandhaltung) : null,
      weight: w.instandhaltung
    });

    var z = deal.zustand || null;
    bd.push({
      key: 'baujahr', name: 'Bausubstanz', value: z, unit: '',
      points: z && c.zustand[z] !== undefined ? c.zustand[z] : null,
      weight: w.baujahr
    });

    var en = deal.energieKlasse || null;
    var enPoints = null;
    if (en && t.energieKlassen[en] !== undefined) enPoints = t.energieKlassen[en];
    bd.push({
      key: 'energie', name: 'Energieklasse', value: en, unit: '',
      points: enPoints,                      // null wenn nicht vorhanden → Fallback unten greift
      weight: w.energie
    });

    var ma = deal.mietausfallRisiko || null;
    bd.push({
      key: 'mietausfall', name: 'Mietausfall-Risiko', value: ma, unit: '',
      points: ma && c.mietausfall[ma] !== undefined ? c.mietausfall[ma] : null,
      weight: w.mietausfall
    });

    /* V42 · Ausstattungsqualitaet (Sternebewertung) - 1-5 Sterne -> 0-100 Punkte.
       v1622: hiess bis zum 26.09.2026 "Qualitaet & Zustand" und stand damit
       neben "Baujahr / Zustand". Zwei KPIs, die dasselbe Wort tragen, liest
       niemand als zwei Dinge - Marcel hielt sie deshalb zu Recht fuer
       moeglicherweise doppelt. Sie sind es nicht: die Sterne messen die
       AUSSTATTUNG (Kueche, Bad, Boden, Fenster), `ds2_zustand` die
       BAUSUBSTANZ - und die treibt zusaetzlich Restnutzungsdauer und AfA. */
    var qz = num(deal.qualitaetSterne);
    var qzPts = null;
    if (qz !== null && qz > 0) {
      // 0-5 Skala → 0-100 (linear, mit Bonus für Top-Bewertung)
      qzPts = Math.min(100, Math.max(0, (qz - 1) / 4 * 100));
    }
    bd.push({
      key: 'qualitaet', name: 'Ausstattungsqualität', value: qz, unit: ' von 5',   /* v2548c · vorher ★ */
      points: qzPts,
      weight: w.qualitaet
    });

    return _aggregate(bd, cfg);
  }

  function scoreLage(deal, cfg) {
    var t = cfg.thresholds, w = cfg.subWeights.lage, c = cfg.categorical;
    var bd = [];

    var istMiete = num(deal.istMieteEurQm);
    var marktMiete = num(deal.marktmieteEurQm);
    var quot = (istMiete !== null && marktMiete !== null && marktMiete > 0)
      ? (istMiete / marktMiete * 100) : null;
    bd.push({
      key: 'marktVsIst', name: 'Ist-/Marktmiete',
      value: quot, unit: '%',
      points: quot !== null ? interpolate(quot, t.marktVsIst) : null,
      weight: w.marktVsIst
    });

    var mw = num(deal.mietwachstumPct);
    bd.push({
      key: 'mietwachstum', name: 'Mietwachstum p.a.',
      value: mw, unit: '%',
      points: mw !== null ? interpolate(mw, t.mietwachstum) : null,
      weight: w.mietwachstum
    });

    var bv = deal.bevoelkerung || null;
    bd.push({
      key: 'bevoelkerung', name: 'Bevölkerung', value: bv, unit: '',
      points: bv && c.bevoelkerung[bv] !== undefined ? c.bevoelkerung[bv] : null,
      weight: w.bevoelkerung
    });

    var nf = deal.nachfrage || null;
    bd.push({
      key: 'nachfrage', name: 'Nachfrage', value: nf, unit: '',
      points: nf && c.nachfrage[nf] !== undefined ? c.nachfrage[nf] : null,
      weight: w.nachfrage
    });

    var ml = deal.mikrolage || null;
    bd.push({
      key: 'mikrolage', name: 'Mikrolage', value: ml, unit: '',
      points: ml && c.mikrolage[ml] !== undefined ? c.mikrolage[ml] : null,
      weight: w.mikrolage
    });

    return _aggregate(bd, cfg);
  }

  function scoreUpside(deal, cfg) {
    var t = cfg.thresholds, w = cfg.subWeights.upside, c = cfg.categorical;
    var bd = [];

    var istMiete = num(deal.istMieteEurQm);
    var marktMiete = num(deal.marktmieteEurQm);
    var msPot = (istMiete !== null && marktMiete !== null && istMiete > 0)
      ? ((marktMiete - istMiete) / istMiete * 100) : null;
    bd.push({
      key: 'mietsteigerung', name: 'Mietsteigerung-Potenzial',
      value: msPot, unit: '%',
      points: msPot !== null ? interpolate(msPot, t.mietsteigerung) : null,
      weight: w.mietsteigerung
    });

    var ef = num(deal.eigenerFaktor);
    var mf = num(deal.marktFaktor);
    var fq = (ef !== null && mf !== null && mf > 0) ? (ef / mf) : null;
    bd.push({
      key: 'kaufpreisFaktor', name: 'Faktor vs. Markt',
      value: fq, unit: '',
      points: fq !== null ? interpolate(fq, t.kaufpreisFaktor) : null,
      weight: w.kaufpreisFaktor
    });

    var ws = deal.wertsteigerung || null;
    bd.push({
      key: 'wertsteigerung', name: 'Wertsteigerung',
      value: ws, unit: '',
      points: ws && c.wertsteigerung[ws] !== undefined ? c.wertsteigerung[ws] : null,
      weight: w.wertsteigerung
    });

    var ev = deal.entwicklungsmoeglichkeiten || null;
    bd.push({
      key: 'entwicklungs', name: 'Entwicklungsmöglichkeiten',
      value: ev, unit: '',
      points: ev && c.entwicklungs[ev] !== undefined ? c.entwicklungs[ev] : null,
      weight: w.entwicklungs
    });

    return _aggregate(bd, cfg);
  }

  /* ─────────────────────────────────────────────────────────────
     AGGREGATION mit Fallback-Logik
     Strategie: wenn ein Sub-KPI fehlt, wird er aus der Gewichtung
     herausgerechnet (= bessere Variante laut Konzept). Falls ALLE
     KPIs fehlen, fällt die Kategorie auf neutralFallback (60).
   ─────────────────────────────────────────────────────────────*/
  function _aggregate(breakdown, cfg) {
    var totalWeight = 0;
    var weightedSum = 0;
    var available = 0;
    breakdown.forEach(function(b) {
      if (b.points !== null && b.points !== undefined) {
        b.points = clamp(b.points, 0, 100);
        weightedSum += b.points * b.weight;
        totalWeight += b.weight;
        b.applied = true;
        available++;
      } else {
        b.applied = false;
      }
    });
    var score;
    if (available === 0) {
      score = cfg.neutralFallback;
    } else {
      score = totalWeight > 0 ? weightedSum / totalWeight : cfg.neutralFallback;
    }
    return {
      score: clamp(score, 0, 100),
      breakdown: breakdown,
      availableKpis: available,
      totalKpis: breakdown.length
    };
  }

  /* ─────────────────────────────────────────────────────────────
     GESAMT-COMPUTE
   ─────────────────────────────────────────────────────────────*/
  function compute(deal, cfg) {
    cfg = cfg || loadConfig();
    deal = deal || {};

    var cats = {
      rendite:      scoreRendite(deal, cfg),
      finanzierung: scoreFinanzierung(deal, cfg),
      risiko:       scoreRisiko(deal, cfg),
      lage:         scoreLage(deal, cfg),
      upside:       scoreUpside(deal, cfg)
    };

    // Gewichteten Gesamtscore berechnen
    var keys = ['rendite', 'finanzierung', 'risiko', 'lage', 'upside'];
    var totalW = 0, weightedSum = 0;
    keys.forEach(function(k) {
      var w = cfg.weights[k] || 0;
      totalW += w;
      weightedSum += cats[k].score * w;
    });
    var totalScore = totalW > 0 ? weightedSum / totalW : 0;
    totalScore = clamp(totalScore, 0, 100);
    /* v3069 · dieselbe harte Grenze wie dealscore.js: DSCR < 1,0 oder negativer Cashflow
       nach Kapitaldienst (vor Steuern) → höchstens 49 (Schwach). Beim Barkauf (dscr null) keine. */
    /* v3070 · Staffel aus score-tiers.js (ScoreTier.dscrDeckel). Den Marktwert kennt dieser
       Kern nicht - die Stufe „Kritisch bei Darlehen über Marktwert" greift hier daher nicht. */
    var _dscrD = num(deal.dscr), deckel = null;
    var _dk = (_dscrD !== null && window.ScoreTier && window.ScoreTier.dscrDeckel) ? window.ScoreTier.dscrDeckel(_dscrD, null) : null;
    if (_dk) deckel = _dk.grund;
    var scoreOhneDeckel = totalScore;
    if (_dk && totalScore > _dk.max) totalScore = _dk.max;

    // Ampel-Logik
    var label, color;
    var _k = (window.ScoreTier ? window.ScoreTier.classify(totalScore) : (totalScore>=85?'top':totalScore>=70?'green':totalScore>=50?'gold':'red'));
    // v1861: Wort aus EINER Kette (score-tiers.js) - Top/Gut/Solide/Schwach/Kritisch
    if (_k === 'red')        { label = (totalScore >= 35 ? 'Schwach' : 'Kritisch'); color = 'red'; }
    else if (_k === 'gold')  { label = 'Solide';   color = 'gold'; }
    else if (_k === 'green') { label = 'Gut';      color = 'green'; }
    else                     { label = 'Sehr gut'; color = 'green-strong'; }
    if (window.ScoreTier && window.ScoreTier.stufe) label = window.ScoreTier.stufe(totalScore).wort;

    // Top 3 positive + top 3 negative Sub-KPIs (über alle Kategorien) sammeln
    var allKpis = [];
    keys.forEach(function(k) {
      cats[k].breakdown.forEach(function(b) {
        if (b.applied) {
          allKpis.push({
            kategorie: k, name: b.name, points: b.points,
            value: b.value, unit: b.unit, weight: b.weight
          });
        }
      });
    });
    var sorted = allKpis.slice().sort(function(a, b) { return b.points - a.points; });
    var positives = sorted.filter(function(k) { return k.points >= 75; }).slice(0, 4);
    var negatives = sorted.slice().reverse().filter(function(k) { return k.points <= 50; }).slice(0, 4);

    // Erklärungs-Text
    var explanation = _buildExplanation(totalScore, label, cats, positives, negatives);

    // V59: Datenvollständigkeit über alle Kategorien zusammenrechnen
    // (= wieviele KPIs haben echte Werte vs. wieviele insgesamt)
    var totalAvailable = 0, totalKpis = 0;
    keys.forEach(function(k) {
      totalAvailable += cats[k].availableKpis || 0;
      totalKpis += cats[k].totalKpis || 0;
    });
    var completeness = totalKpis > 0 ? totalAvailable / totalKpis : 0;

    /* v3076 · zwei Scores, immer gerechnet; `score` oben bleibt unverändert. */
    var zwei = _zweiScores(cats, cfg, deal, scoreOhneDeckel);   /* v3088 */

    return {
      investment: zwei.investment,       /* v3076 */
      finanzierung: zwei.finanzierung,   /* v3076 · nicht verwechseln mit categories.finanzierung */
      gesamt: zwei.gesamt,               /* v3076 · Gesamturteil der Zwei-Score-Ansicht */
      score: Math.round(totalScore),
      deckel: deckel,   /* v3069 */
      score_ohne_deckel: Math.round(scoreOhneDeckel),
      label: label,
      color: color,
      categories: cats,
      positives: positives,
      negatives: negatives,
      /* v3254 · die Grenze als verständlicher Satz aus score-tiers.js (ScoreTier.deckelSatz) */
      explanation: (_dk && scoreOhneDeckel > _dk.max ? ((window.ScoreTier && window.ScoreTier.deckelSatz) ? window.ScoreTier.deckelSatz(_dk, Math.round(scoreOhneDeckel)) : 'Begrenzt auf höchstens ' + _dk.max + ': ' + deckel + ' (ohne Grenze ' + Math.round(scoreOhneDeckel) + ').') + ' ' : '') + explanation,
      configUsed: cfg,
      // V59: Vollständigkeit ausweisen — Konsumenten (UI) können Score "ausgrauen" wenn zu wenig Daten
      dataCompleteness: completeness,
      availableKpis: totalAvailable,
      totalKpis: totalKpis
    };
  }

  function _buildExplanation(score, label, cats, positives, negatives) {
    var parts = [];
    parts.push('Score ' + Math.round(score) + '/100 (' + label + ')');
    if (positives.length > 0) {
      var posText = positives.slice(0, 3).map(function(p) { return p.name; }).join(', ');
      parts.push('Stärken: ' + posText);
    }
    if (negatives.length > 0) {
      var negText = negatives.slice(0, 3).map(function(p) { return p.name; }).join(', ');
      parts.push('Abzüge wegen: ' + negText);
    }
    return parts.join(' · ');
  }

  /* ═══ v3076 · ZWEI SCORES: INVESTMENT UND FINANZIERUNG ═══════════════════
     Marcel 02.11.2026: „zwei getrennte Bewertungen anbieten … und in den
     Einstellungen zwischen beiden wählen". Grundlage: design/Vorschläge/
     score-benchmark-p1.md (Abschnitte 4 und 5) und die abgenommene Demo
     design/Vorschläge/zwei-scores-demo.html (Variante A).

     DER KERN RECHNET IMMER BEIDE. Ob einer oder zwei Scores ANGEZEIGT
     werden, entscheidet allein die Anzeige (Merker dp_score_ansicht, gelesen
     in dealscore2-ui.js und dpsh-score-hero.js — nie hier). Der bisherige
     `score` bleibt bitgleich: Snapshots, Objektkarte, Kopfzeile und PDF
     lesen ihn weiter.

     ZUORDNUNG — nur die vorhandenen 24 DS2-Kennzahlen, nichts neu erfunden:
       Investment (das Objekt, egal wie es finanziert wird)
         rendite      Bruttorendite, Nettorendite (Objektrendite vor Kapitaldienst)
         risiko       Leerstand, Instandhaltung, Bausubstanz, Energieklasse,
                      Mietausfall-Risiko, Ausstattungsqualität
         lage         Ist-/Marktmiete, Mietwachstum, Bevölkerung, Nachfrage, Mikrolage
         upside       Mietsteigerung, Faktor vs. Markt (Kaufpreis gegen Markt),
                      Wertsteigerung, Entwicklungsmöglichkeiten
       Finanzierung (trägt die geplante Finanzierung)
         finanzierung DSCR, LTV, Zinssatz, Tilgung, EK-Bedarf
                      (samt Wechselwirkung LTV × DSCR)
         rendite      Cashflow / Mon., Cash-on-Cash — beide erst nach dem
                      Kapitaldienst bzw. gegen das Eigenkapital gerechnet

     GEWICHTE: jede Kennzahl behält ihr effektives Gewicht aus dem aktiven
     Profil (Hauptgewicht × Untergewicht ÷ Summe der Untergewichte ihrer
     Kategorie). Die zwei Scores teilen die Kennzahlen nur auf, sie gewichten
     nicht neu. Bei „Ausgewogen": Investment = Objektrendite 19,25 · Risiko 20
     · Lage 10 · Upside 10 (auf 100 normiert); Finanzierung = Kapitaldienst &
     Beleihung 25 · Cashflow & EK-Rendite 15,75. Folge: sind alle vier
     Rendite-Kennzahlen da, ist das gewichtete Mittel beider Scores (vor der
     Grenze) genau der bisherige Score ohne Grenze — tools/zwei-scores-pruefen.mjs
     prüft das an jedem Fall.

     GRENZE: ScoreTier.dscrDeckel (score-tiers.js, v3070) deckelt den
     Finanzierungs-Score UND das Gesamturteil. Den Marktwert kennt dieser
     Kern nur, wenn der Aufrufer ihn als deal.marktwert mitgibt.
     GESAMTURTEIL (Demo-Variante A): Stufe des Investment-Scores, höchstens
     bis zur DSCR-Grenze.
     EMPFEHLUNG (Demo): „Kaufen" nur bei Investment ≥ 70 und Finanzierung
     ≥ 50 — und nur, wenn die Miete den Kapitaldienst trägt (DSCR ≥ 1,0).
     Beim Barkauf gilt die Finanzierung als erfüllt. */
  var ZWEI_SCHWELLE = { investment: 70, finanzierung: 50 };

  /* v6100 · E3 (Marcel 04.12.2026): vier Größen hießen „EK-Rendite“. Der Name der Kennzahl im Score
     folgt jetzt dem Wert, den der Aufrufer wirklich hereingibt (deal._cocStufe, dealscore2-ui.js):
       k2   EK-Rendite Stufe 2 aus DpEkRendite: Überschuss nach Steuer plus Tilgung, durch Eigenkapital
       coc  Rückfall ohne Stufenrechnung: Cashflow vor Steuer durch Eigenkapital (Cash-on-Cash)
       coc_ns  Rückfall aus dem Cashflow nach Steuer durch Eigenkapital
       Vollfinanzierung (deal._cocReason): ohne Eigenkapital keine Quote, nur die Richtung zählt
     Nur die Bezeichnung, keine Rechnung. Ohne Angabe bleibt der bisherige Name. */
  var COC_NAMEN = { k2: 'EK-Rendite nach Steuer', coc: 'Cash-on-Cash vor Steuer', coc_ns: 'Cash-on-Cash nach Steuer', voll: 'EK-Rendite (ohne Eigenkapital)' };
  function _cocName(deal) {
    deal = deal || {};
    if (/^vollfinanzierung/.test(String(deal._cocReason || ''))) return COC_NAMEN.voll;
    if (deal._cocStufe === 'coc' || deal._cocStufe === 'coc_ns') return COC_NAMEN[deal._cocStufe];
    return COC_NAMEN.k2;
  }
  /* v6100 · E1 (Marcel 04.12.2026): im Bestand keine Kaufempfehlung. Der Aufrufer gibt deal.bestand
     (true) herein, der Kern liest keinen Status selbst. Score und Stufe bleiben, nur das Wort ändert sich. */
  var BESTAND_EMPFEHLUNG = 'Halten und optimieren';
  var ZWEI_ZUORDNUNG = {
    investment: [
      { kat: 'rendite', keys: ['bruttorendite', 'nettorendite'], name: 'Objektrendite' },
      { kat: 'risiko', name: 'Risiko & Zustand' },
      { kat: 'lage',   name: 'Lage & Markt' },
      { kat: 'upside', name: 'Potenzial & Preis' }
    ],
    finanzierung: [
      { kat: 'finanzierung', name: 'Kapitaldienst & Beleihung' },
      { kat: 'rendite', keys: ['cashflow', 'cashOnCash'], name: 'Cashflow & EK-Rendite' }
    ]
  };

  function _zweiTeil(teile, cats, cfg) {
    var summe = 0, gSumme = 0, gruppen = [], kpis = [];
    teile.forEach(function (t) {
      var cat = cats[t.kat];
      if (!cat || !cat.breakdown) return;
      var sw = (cfg.subWeights && cfg.subWeights[t.kat]) || {};
      var subTot = 0;
      Object.keys(sw).forEach(function (k) { subTot += Number(sw[k]) || 0; });
      var bd = cat.breakdown.filter(function (b) { return !t.keys || t.keys.indexOf(b.key) >= 0; });
      var teilW = 0;
      bd.forEach(function (b) { teilW += Number(b.weight) || 0; });
      var gw = subTot > 0 ? (Number(cfg.weights[t.kat]) || 0) * teilW / subTot : 0;
      var s = 0, w = 0, n = 0;
      bd.forEach(function (b) {
        if (!b.applied) return;
        s += b.points * b.weight; w += b.weight; n++;
        kpis.push({ kategorie: t.kat, name: b.name, points: b.points, value: b.value, unit: b.unit, weight: b.weight });
      });
      /* Ganze Kategorie: deren Score (mit Rückfall und Wechselwirkung) unverändert.
         Teil einer Kategorie: nur die eigenen Kennzahlen, Rückfall wie _aggregate(). */
      var sc = !t.keys ? cat.score : (w > 0 ? s / w : cfg.neutralFallback);
      sc = clamp(sc, 0, 100);
      gruppen.push({
        key: t.kat + (t.keys ? '_teil' : ''), kat: t.kat, name: t.name,
        score: Math.round(sc), gewicht: gw,
        availableKpis: n, totalKpis: bd.length,
        kpis: bd.map(function (b) { return b.name; }),
        hinweis: (!t.keys && cat.interactionNote) ? cat.interactionNote : null
      });
      summe += sc * gw; gSumme += gw;
    });
    gruppen.forEach(function (g) {
      g.anteil = gSumme > 0 ? Math.round(g.gewicht / gSumme * 1000) / 10 : 0;
      g.gewicht = Math.round(g.gewicht * 100) / 100;
    });
    var sortiert = kpis.slice().sort(function (a, b) { return b.points - a.points; });
    return {
      roh: clamp(gSumme > 0 ? summe / gSumme : cfg.neutralFallback, 0, 100),
      gewicht: gSumme,
      gruppen: gruppen,
      positives: sortiert.filter(function (k) { return k.points >= 75; }).slice(0, 4),
      negatives: sortiert.slice().reverse().filter(function (k) { return k.points <= 50; }).slice(0, 4)
    };
  }

  function _zweiStufe(s) {
    if (window.ScoreTier && window.ScoreTier.stufe) return window.ScoreTier.stufe(s).wort;
    return s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 50 ? 'Solide' : s >= 35 ? 'Schwach' : 'Kritisch';
  }

  /* v3088 · Marcel 02.11.2026 (Westerfeldstr.: Seitenleiste 72, Gesamturteil 69): „oben in der
     schwarzen Leiste einfach den Gesamtscore anzeigen“. Das Gesamturteil ist jetzt der EINE
     Investor Deal Score (gewichtetes Mittel beider Teile, dieselbe Zahl wie Seitenleiste, Karte
     und PDF), begrenzt mit derselben DSCR-Staffel. Die Empfehlung haengt weiter an den zwei
     Schwellen. gesamtOhne fehlt nur im Pruefer-Aufruf V2 - dann wie bisher der Investment-Score. */
  function _zweiScores(cats, cfg, deal, gesamtOhne) {
    var inv = _zweiTeil(ZWEI_ZUORDNUNG.investment, cats, cfg);
    var fin = _zweiTeil(ZWEI_ZUORDNUNG.finanzierung, cats, cfg);
    var barkauf = _ds2Barkauf(deal);
    var dscr = barkauf ? null : num(deal.dscr);
    var mw = num(deal.marktwert), darl = num(deal.darlehen);
    var ueber = (mw !== null && mw > 0 && darl !== null) ? (darl > mw) : null;
    var dk = (dscr !== null && window.ScoreTier && window.ScoreTier.dscrDeckel) ? window.ScoreTier.dscrDeckel(dscr, ueber) : null;

    var iS = Math.round(inv.roh);
    var fRoh = Math.round(fin.roh);
    var fS = (dk && fRoh > dk.max) ? dk.max : fRoh;
    var gRoh = (gesamtOhne != null && isFinite(gesamtOhne)) ? Math.round(gesamtOhne) : iS;
    var gS = (dk && gRoh > dk.max) ? dk.max : gRoh;

    /* Trägt die Miete den Kapitaldienst nicht (Grenze unter 70, also DSCR < 1,0),
       ist die Finanzierung nicht erfüllt — auch wenn ihr Score noch 50 erreicht. */
    var traegtNicht = !!(dk && dk.max < ZWEI_SCHWELLE.investment);
    var invOk = iS >= ZWEI_SCHWELLE.investment;
    var finOk = barkauf || (fS >= ZWEI_SCHWELLE.finanzierung && !traegtNicht);
    var text, art;
    if (iS < 50)                                  { text = 'Nicht kaufen';                      art = 'nein'; }
    else if (traegtNicht && fS < 35 && !invOk)    { text = 'So nicht kaufen';                   art = 'nein'; }
    else if (invOk && finOk)                      { text = 'Kaufen';                            art = 'ja'; }
    else if (invOk)                               { text = 'Objekt passt, Finanzierung umbauen'; art = 'halb'; }
    else if (finOk)                               { text = 'Verhandeln';                        art = 'halb'; }
    else                                          { text = 'Verhandeln, Finanzierung umbauen';  art = 'halb'; }
    var fehlt = [];
    if (!invOk) fehlt.push('Investment');
    if (!finOk) fehlt.push('Finanzierung');
    if (deal && deal.bestand === true) { text = BESTAND_EMPFEHLUNG; art = 'bestand'; fehlt = []; }   /* v6100 · E1 */

    return {
      investment: {
        score: iS, stufe: _zweiStufe(iS), schwelle: ZWEI_SCHWELLE.investment,
        gruppen: inv.gruppen, positives: inv.positives, negatives: inv.negatives,
        anteil: Math.round(inv.gewicht / ((inv.gewicht + fin.gewicht) || 1) * 1000) / 10
      },
      finanzierung: {
        score: fS, score_ohne_deckel: fRoh, stufe: _zweiStufe(fS), schwelle: ZWEI_SCHWELLE.finanzierung,
        deckel: dk ? dk.grund : null, gedeckelt: fS < fRoh, barkauf: barkauf,
        gruppen: fin.gruppen, positives: fin.positives, negatives: fin.negatives,
        anteil: Math.round(fin.gewicht / ((inv.gewicht + fin.gewicht) || 1) * 1000) / 10
      },
      gesamt: {
        score: gS, stufe: _zweiStufe(gS),
        deckel: dk ? { max: dk.max, grund: dk.grund } : null,
        gedeckelt: gS < gRoh, score_ohne_deckel: gRoh,
        ueberMarktwert: ueber,
        empfehlung: { text: text, art: art, fehlt: fehlt }
      }
    };
  }

  /* ─────────────────────────────────────────────────────────────
     CONFIG-PERSISTENZ (localStorage)
   ─────────────────────────────────────────────────────────────*/
  function getDefaults() {
    // Deep-Copy damit Außenwelt das Original nicht verändert
    return JSON.parse(JSON.stringify(DEFAULTS));
  }

  /* V107 — Preset-API */
  /* === v1352 - EIN PROFIL ZEIGT SEINE ZAHLEN, NICHT SEINE ABSICHT ====
     Marcel zu den Bewertungsprofilen: „Wie setzen sie sich zusammen?
     Welchen Einfluss haben sie auf den Score? Das gehoert sichtbar."

     Bisher gab getPresets() nur label, description und icon zurueck - die
     Karte konnte also nur BESCHREIBEN, was ein Profil tut. „Strengere
     Bewertung mit Fokus auf Substanz" sagt niemandem, was sich aendert.

     Jetzt kommen zwei gemessene Groessen mit:

       weights   die effektiven Hauptgewichte (DEFAULTS + overrides).
                 NICHT die overrides allein - ein Profil, das nur drei von
                 fuenf Gewichten anfasst, wuerde sonst als Luecke erscheinen.
       schaerfe  +1 strenger / 0 Standard / -1 lockerer, abgelesen an der
                 Brutto-Renditeschwelle fuer 80 Punkte. Die Gewichte allein
                 verschweigen diesen zweiten Hebel: Konservativ verlangt 8 %
                 statt 7 %, Optimistisch gibt sich mit 6 % zufrieden.

     Die Werte werden bei JEDEM Aufruf frisch abgeleitet. Eine zweite Liste
     mit Prozentzahlen fuer die Anzeige waere genau die Doppelliste, an der
     schon die Score-Stufen auseinandergelaufen sind. */
  function _schwelle80(t) {
    try {
      var r = (t && t.bruttorendite) || DEFAULTS.thresholds.bruttorendite;
      for (var i = 0; i < r.length; i++) { if (r[i][1] >= 80) return r[i][0]; }
    } catch (e) {}
    return null;
  }

  function getPresets() {
    var basis = _schwelle80(DEFAULTS.thresholds);
    return Object.keys(PRESETS).map(function(k) {
      var p = PRESETS[k];
      var ov = (p.overrides || {});
      var w = {};
      ['rendite','finanzierung','risiko','lage','upside'].forEach(function(f) {
        w[f] = (ov.weights && ov.weights[f] != null) ? ov.weights[f] : DEFAULTS.weights[f];
      });
      var eigen = _schwelle80(ov.thresholds);
      var schaerfe = 0;
      if (eigen != null && basis != null && eigen !== basis) schaerfe = (eigen > basis) ? 1 : -1;
      return {
        key: k,
        label: p.label,
        description: p.description,
        icon: p.icon,
        weights: w,
        schaerfe: schaerfe,
        schwelle80: (eigen != null ? eigen : basis)
      };
    });
  }

  function getActivePreset() {
    try {
      var p = localStorage.getItem(PRESET_KEY);
      if (p && (PRESETS[p] || p === 'custom')) return p;
    } catch (e) {}
    return DEFAULT_PRESET_KEY;
  }
  function setActivePreset(presetKey) {
    if (presetKey !== 'custom' && !PRESETS[presetKey]) {
      console.warn('[DS2] Unbekanntes Preset:', presetKey);
      return false;
    }
    try {
      localStorage.setItem(PRESET_KEY, presetKey);
      // Bei Preset-Wechsel (NICHT custom): Custom-Override löschen damit beim nächsten
      // load die reine Preset-Config gezogen wird
      if (presetKey !== 'custom') {
        localStorage.removeItem(STORAGE_KEY);
        /* v2191: eine gewaehlte Vorlage gilt auch fuer den DealScore wieder (dealscore.js _getWeights) */
        localStorage.removeItem('dp_dealscore_eigen');
      }
      return true;
    } catch (e) { return false; }
  }
  function getPresetConfig(presetKey) {
    var p = PRESETS[presetKey] || PRESETS[DEFAULT_PRESET_KEY];
    var base = getDefaults();
    if (p && p.overrides) {
      return _mergeDeep(base, JSON.parse(JSON.stringify(p.overrides)));
    }
    return base;
  }

  function loadConfig() {
    var activePreset = getActivePreset();

    // Wenn ein Preset aktiv ist (nicht "custom") → reine Preset-Config zurückgeben
    if (activePreset !== 'custom' && PRESETS[activePreset]) {
      return getPresetConfig(activePreset);
    }

    // Custom-Modus: gespeicherte User-Config + Defaults mergen
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return _mergeDeep(getDefaults(), parsed);
      }
    } catch (e) { /* fallthrough */ }
    return getDefaults();
  }
  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      // V107: Wenn der User die Config manuell speichert, ist's "custom"
      localStorage.setItem(PRESET_KEY, 'custom');
      return true;
    } catch (e) { return false; }
  }
  function resetConfig() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      // V107: Bei Reset auf Default-Preset zurücksetzen
      localStorage.setItem(PRESET_KEY, DEFAULT_PRESET_KEY);
    } catch(e) {}
    return getPresetConfig(DEFAULT_PRESET_KEY);
  }
  function _mergeDeep(target, source) {
    if (!source || typeof source !== 'object') return target;
    Object.keys(source).forEach(function(k) {
      if (source[k] !== null && typeof source[k] === 'object' && !Array.isArray(source[k])) {
        target[k] = _mergeDeep(target[k] || {}, source[k]);
      } else {
        target[k] = source[k];
      }
    });
    return target;
  }

  /**
   * V63: KPI-Vollständigkeit pro Kategorie zählen.
   * Liefert {totalByCategory, filledByCategory, total, filled, percent}.
   * Ein Feld gilt als "ausgefüllt" wenn der Wert nicht null/undefined/"" ist.
   */
  /**
   * V63.2: KPI-Vollständigkeit über das echte DS2-Compute-Result zählen.
   * Single Source of Truth = b.applied (das Engine-Flag aus _aggregate).
   * Damit ist garantiert dass Häkchen + Counter konsistent sind.
   */
  function getKpiCompleteness(deal) {
    var result;
    try {
      result = compute(deal);
    } catch(e) {
      return { byCategory: {}, total: 24, filled: 0, percent: 0 };
    }
    var cats = (result && result.categories) || {};
    var byCat = {};
    var totalAll = 0, filledAll = 0;

    Object.keys(cats).forEach(function(catKey) {
      var bd = cats[catKey].breakdown || [];
      var total = bd.length;
      var filled = bd.filter(function(b) { return b.applied; }).length;
      byCat[catKey] = { total: total, filled: filled, percent: total ? Math.round(filled/total*100) : 0 };
      totalAll += total;
      filledAll += filled;
    });

    return {
      byCategory: byCat,
      total: totalAll,
      filled: filledAll,
      percent: totalAll ? Math.round(filledAll/totalAll*100) : 0
    };
  }

  return {
    compute: compute,
    getKpiCompleteness: getKpiCompleteness,
    getDefaults: getDefaults,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    resetConfig: resetConfig,
    // V107: Preset-API
    getPresets: getPresets,
    getActivePreset: getActivePreset,
    setActivePreset: setActivePreset,
    getPresetConfig: getPresetConfig,
    interpolate: interpolate,
    bucketLookup: bucketLookup,
    clamp: clamp,
    // Test-Hooks (intern, aber nutzbar)
    _scoreRendite: scoreRendite,
    _scoreFinanzierung: scoreFinanzierung,
    _scoreRisiko: scoreRisiko,
    _scoreLage: scoreLage,
    _scoreUpside: scoreUpside,
    _zweiScores: _zweiScores,          /* v3076 */
    ZWEI_ZUORDNUNG: ZWEI_ZUORDNUNG,    /* v3076 · für Anzeige und Prüfer */
    ZWEI_SCHWELLE: ZWEI_SCHWELLE,
    COC_NAMEN: COC_NAMEN,              /* v6100 · E3 */
    BESTAND_EMPFEHLUNG: BESTAND_EMPFEHLUNG   /* v6100 · E1 */
  };
})();
/* v838b-ds2-icons: 6 Profil-Emojis -> Inline-SVG (6 ersetzt) */
