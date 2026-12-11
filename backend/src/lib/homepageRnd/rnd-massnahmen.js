/* Kopie aus JunkerImmobilien_Homepage/assets/rnd/rnd-massnahmen.js, Stand 11.12.2026 (hp-rnd-1, v7490).
   Marcel 11.12.2026: die Homepage rechnet nicht mehr selbst, DealPilot rechnet. Rechenkern bleibt
   frontend/js/rnd-calc.js; diese Datei liefert nur Punkte aus Zeitraum und Umfang bzw. die Spanne. */
/* =====================================================================
   Junker Immobilien — Modernisierungsmaßnahmen: die eine Quelle
   =====================================================================

   Bis zum 16.09.2026 stand die Erfassung der Modernisierungen an vier
   Stellen nebeneinander: rnd-strecke.js, rnd-auftrag.js,
   rnd-assistent.js und noch einmal als Kopie in rnd-spanne-test.mjs.
   Vier Kopien heißen vier Gelegenheiten, dass eine zurückbleibt — und
   die Kopie im Prüfskript war der schlimmste Fall: Sie hätte jede
   Änderung an den echten Dateien bestätigt, ohne sie je zu sehen
   (FALLEN.md 1). Diese Datei ist ab jetzt die einzige Quelle.

   ---------------------------------------------------------------------
   WOHER DIE WERTE STAMMEN
   ---------------------------------------------------------------------

   Die acht Bauteile und ihre Höchstpunkte stehen in Anlage 2 zu § 12
   Absatz 5 Satz 1 ImmoWertV und kommen aus rnd-calc.js (MOD_ELEMENTS) —
   hier wird nichts davon wiederholt.

   Neu ist, dass die Punkte auf ZWEI Größen skaliert werden statt auf
   einer. Bis zum 16.09.2026 zählte nur, wie lange die Maßnahme her ist.
   Das Gutachten Westerfeldstraße 140 (SVB Schopohl, Stichtag
   01.04.2025) zeigt, dass ein Sachverständiger zusätzlich den ANTEIL am
   Gebäude ansetzt, und es schreibt seine Teilpunkte einzeln hin:

     Fenster 2004, ca. 80 %          0,2   (von 2)
     Heizung 2009                    1,0   (von 2)
     Giebel 2004, 2 von 4 Seiten     0,2   (von 4)
     Bad 2019, eines von sechs       0,3   (von 2)   "2/6 = 0,3"
     Böden 2024, vereinzelt          0,5   (von 2)
                                     ---
                                     2,2

   Ohne Anteil kam unsere Strecke für denselben Sachverhalt auf 4,0
   Punkte — und damit auf 19,78 statt 15,05 Jahre. Mit ZEIT × ANTEIL
   liefert sie 2,21. Drei der fünf Positionen stimmen exakt, die Summe
   auf ein Hundertstel. Nachgerechnet in rnd-massnahmen-test.mjs.

   Zwei Zeitfaktoren sind am Gutachten GEMESSEN, nicht geschätzt:

     15 bis 20 Jahre → 0,5   Heizung 2009, 16 Jahre her: 1,0 von 2.
     über 20 Jahre   → 0,1   wörtlich: "(2 Seiten = 2 Punkte, Maßnahme
                             länger als 20 Jahre her = 0,2 Punkte)".

   Der bisherige Wert für "über 20 Jahre" war 0, also gar keine Punkte.
   Das ist nachweislich zu hart: Der Gutachter vergibt dort ein Zehntel.

   ---------------------------------------------------------------------
   ACHTUNG, FACHWERTE — von Marcel zu bestätigen
   ---------------------------------------------------------------------
   Gemessen sind nur '15bis20' (0,5) und 'ueber20' (0,1). 'unter5' (1,0)
   und '5bis10' (0,7) standen schon vorher so da, '10bis15' (0,6) ist
   dazwischen eingehängt. Die vier ANTEIL-Stufen sind so gewählt, dass
   sie die Teilpunkte oben treffen — sie stehen in keiner Vorschrift.
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---- Wie lange ist die Maßnahme her? -------------------------------
     Sechs Bänder, genau die des Erfassungsbogens von gutachten.org und
     genau die, die der Anfrage-Assistent in build.py (MOD_ZEITEN) schon
     immer abgefragt hat. Bis heute warf rnd-assistent.js "10 – 15" und
     "15 – 20" auf eine gemeinsame Stufe zusammen, weil die Rechner nur
     fünf kannten. Diese Auflösung war also längst da und ging verloren. */
  var ZEIT_STUFEN = [
    ['keine',   'nie gemacht'],
    ['ueber20', 'vor mehr als 20 Jahren'],
    ['15bis20', 'vor 15 bis 20 Jahren'],
    ['10bis15', 'vor 10 bis 15 Jahren'],
    ['5bis10',  'vor 5 bis 10 Jahren'],
    ['unter5',  'in den letzten 5 Jahren'],
    ['kern',    'im Zuge einer Kernsanierung'],
    /* Marcel 22.11.2026: „mit weiß ich nicht eher immer über 20 Jahre
       dann nehmen als Standard“. Eigene Stufe statt still 'ueber20':
       So rechnet sie wie „vor mehr als 20 Jahren“, aber Mail und Portal
       sehen, dass der Kunde es nicht wusste, und Marcel fragt nach. */
    ['unbekannt', 'weiß ich nicht']
  ];

  var ZEIT_FAKTOR = {
    keine: 0,
    ueber20: 0.1,     // gemessen, Westerfeldstr. 140 B05
    '15bis20': 0.5,   // gemessen, Westerfeldstr. 140 B04
    '10bis15': 0.6,
    '5bis10': 0.7,
    unter5: 1,
    kern: 1
  };
  ZEIT_FAKTOR.unbekannt = ZEIT_FAKTOR.ueber20;   // Marcel 22.11.2026, siehe ZEIT_STUFEN

  /* ---- Welcher Anteil des Bauteils? ----------------------------------
     Der Erfassungsbogen von gutachten.org löst dasselbe Problem mit
     einer Schwelle: "Erst ab 80 % Anteil berücksichtigen." Das ist
     eindeutig, verschenkt aber genau die Teilpunkte, die der Gutachter
     vergibt — ein Bad von sechs wäre damit null statt 0,3. Wir fragen
     deshalb den Anteil ab und nennen die Schwelle des Bogens als
     Hinweis dazu (SCHWELLE unten). */
  var ANTEIL_STUFEN = [
    ['ganz',         'vollständig'],
    ['ueberwiegend', 'überwiegend (ab 80 %)'],
    ['teilweise',    'etwa zur Hälfte'],
    ['einzeln',      'nur einzelne Stellen']
  ];

  var ANTEIL_FAKTOR = { ganz: 1, ueberwiegend: 0.8, teilweise: 0.5, einzeln: 0.25 };

  /* ---- Ab wann zählt eine Maßnahme als vollständig? ------------------
     Wortlaut aus der Kommentarspalte des Erfassungsbogens von
     gutachten.org. Der Bogen benutzt sie als Ausschluss, wir als
     Erklärung: Sie sagt dem Nutzer, was "vollständig" bei diesem
     Bauteil bedeutet, damit er den Anteil nicht überschätzt. */
  var SCHWELLE = {
    dach:        'Nur die Kompletterneuerung inklusive Dämmung zählt.',
    fenster:     'Vollständig heißt: alle Fenster und Außentüren.',
    leitungen:   'Vollständig heißt: alle Leitungen (Strom, Gas, Wasser, Abwasser).',
    heizung:     'Vollständige Erneuerung oder wesentliche Modernisierung.',
    aussenwand:  'Nur die vollständige Wärmedämmung zählt, keine einzelnen Flächen.',
    baeder:      'Vollständig heißt: alle Bäder.',
    innenausbau: 'Wände, Decken, Fußböden, Treppen — ohne Bäder.',
    grundriss:   'Erst ab etwa der Hälfte der Grundrissfläche.'
  };

  /* ---- Wie lange verschleißt das Bauteil schon? ----------------------
     Für die Zustandsableitung in rnd-spanne.js. null heißt "nie
     gemacht", dann zählt das Gebäudealter.

     Maßgeblich ist das OBERE Ende des Bandes, nicht seine Mitte: "vor
     10 bis 15 Jahren" heißt, das Bauteil ist bis zu 15 Jahre alt, und
     für die Frage "ist das noch zeitgemäß" zählt das ungünstigere Ende.

     Das ist keine Vorsichtsregel, sondern gemessen. Referenzgutachten
     25DG06644/MK (ETW Baujahr 1998, Stichtag 31.07.2024, nur die
     Heizung vor 10 bis 15 Jahren erneuert): Der Sachverständige stuft
     nach dem Ortstermin ALLE NEUN Gewerke als veraltet ein und kommt
     auf 22,00 Jahre. Mit dem oberen Ende (15 Jahre) trifft unsere
     Ableitung beides genau; mit der Bandmitte (12,5) kämen Heizung und
     technische Ausstattung auf "aktueller Standard" und daraus 35,2
     Jahre — mehr als ein Drittel zu viel.

     "über 20 Jahre" hat kein oberes Ende; dort bleibt es bei 28. */
  var SEITHER = {
    unter5: 5, kern: 5, '5bis10': 10, '10bis15': 15,
    '15bis20': 20, ueber20: 28, keine: null
  };
  SEITHER.unbekannt = SEITHER.ueber20;

  /* Unterhalb dieses Anteils gilt ein Bauteil für die Zustandsableitung
     als NICHT erneuert. Ein Bad von sechs macht das Gewerk Sanitär
     nicht zeitgemäß — ohne diese Grenze stufte die Ableitung es als
     "gehoben" ein und die technische Restnutzungsdauer sprang hoch. */
  var ANTEIL_ZAEHLT_AB = 0.5;

  function zeitFaktor(stufe) {
    var f = ZEIT_FAKTOR[stufe];
    return typeof f === 'number' ? f : 0;
  }

  /* Kein stiller Rückfall: Ein unbekannter Anteil ist "vollständig",
     weil genau das der Stand vor dem 16.09.2026 war — wer nichts
     angibt, bekommt dieselbe Zahl wie bisher und keine stillschweigend
     schlechtere. */
  function anteilFaktor(stufe) {
    var f = ANTEIL_FAKTOR[stufe];
    return typeof f === 'number' ? f : 1;
  }

  /* Modernisierungspunkte nach Anlage 2.
       mod    – { bauteil: zeitstufe }
       anteil – { bauteil: anteilstufe }, darf fehlen
       elemente – MOD_ELEMENTS aus rnd-calc.js

     Gerundet wird die SUMME, nicht jeder Posten. Der Gutachter addiert
     Teilpunkte wie 0,2 und 0,3 und rundet erst am Ende; rundete man je
     Bauteil, wären aus fünf Teilpunkten von zusammen 2,2 schnell 4. */
  function punkte(mod, anteil, elemente) {
    var summe = roh(mod, anteil, elemente);
    return Math.max(0, Math.min(20, Math.round(summe)));
  }

  function roh(mod, anteil, elemente) {
    var summe = 0;
    (elemente || []).forEach(function (m) {
      var z = zeitFaktor(mod ? mod[m.id] : null);
      if (z === 0) return;
      summe += m.max * z * anteilFaktor(anteil ? anteil[m.id] : null);
    });
    return summe;
  }

  /* Kernsanierung nur, wenn sie für mindestens die Hälfte der Bauteile
     angegeben ist — unverändert gegenüber der bisherigen Fassung. */
  function kernsaniert(mod, elemente) {
    var n = 0, liste = elemente || [];
    liste.forEach(function (m) { if (mod && mod[m.id] === 'kern') n++; });
    return liste.length > 0 && n >= Math.ceil(liste.length / 2);
  }

  /* Zeitstufe für die Zustandsableitung: Was nur an einzelnen Stellen
     gemacht wurde, gilt dort als nicht gemacht. */
  function zeitFuerZustand(stufe, anteilStufe) {
    if (!stufe || stufe === 'keine') return 'keine';
    return anteilFaktor(anteilStufe) < ANTEIL_ZAEHLT_AB ? 'keine' : stufe;
  }

  global.JunkerRND_Massnahmen = {
    ZEIT_STUFEN: ZEIT_STUFEN,
    ZEIT_FAKTOR: ZEIT_FAKTOR,
    ANTEIL_STUFEN: ANTEIL_STUFEN,
    ANTEIL_FAKTOR: ANTEIL_FAKTOR,
    ANTEIL_ZAEHLT_AB: ANTEIL_ZAEHLT_AB,
    SCHWELLE: SCHWELLE,
    SEITHER: SEITHER,
    zeitFaktor: zeitFaktor,
    anteilFaktor: anteilFaktor,
    punkte: punkte,
    roh: roh,
    kernsaniert: kernsaniert,
    zeitFuerZustand: zeitFuerZustand
  };
})(typeof window !== 'undefined' ? window : globalThis);
