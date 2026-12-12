/* claude-pilot-wissen.js · claude-pilot-1 · ERZEUGT von tools/claude-pilot-wissen.mjs aus dem Werkzeugbestand
   (services/mcpWerkzeuge.liste(), services/mcp/*.js) und den Texten in tools/claude-pilot-tabelle.mjs. Nicht von Hand ändern,
   neu erzeugen mit: node tools/claude-pilot-wissen.mjs */
window.DpClaudePilotWissen = {
 "werkzeuge": 160,
 "eintraege": 104,
 "rubriken": [
  {
   "id": "ansichten",
   "titel": "Ansichten",
   "satz": "Karten im DealPilot-Design direkt im Gespräch mit Claude."
  },
  {
   "id": "lesen",
   "titel": "Lesen und Auswerten",
   "satz": "Objekte, Kennzahlen, Portfolio, Miete und Finanzierung."
  },
  {
   "id": "rechnen",
   "titel": "Rechnen und Quick-Check",
   "satz": "Angebote durchrechnen, ohne etwas zu speichern."
  },
  {
   "id": "aendern",
   "titel": "Anlegen und Ändern",
   "satz": "Objekte anlegen und Werte ändern, immer erst nach deinem Ja."
  },
  {
   "id": "unterlagen",
   "titel": "Unterlagen hochladen",
   "satz": "Exposé, Mietverträge und Belege einlesen und übernehmen."
  },
  {
   "id": "steuer",
   "titel": "Steuer und Jahresabschluss",
   "satz": "Steuerwerte, Checkliste und Abschluss je Jahr."
  },
  {
   "id": "berichte",
   "titel": "Berichte und PDFs",
   "satz": "Marktbericht, Investment Case, Bankfassung und mehr."
  },
  {
   "id": "akquise",
   "titel": "Akquise und Exposés",
   "satz": "Neue Angebote prüfen und als Objekt erfassen."
  },
  {
   "id": "aufgaben",
   "titel": "Aufgaben und Termine",
   "satz": "Tagesplan, Aufgaben und offene Punkte."
  },
  {
   "id": "verbinden",
   "titel": "Verbinden und Einrichten",
   "satz": "Verbindung, Pakete, Integrationen und Hilfe."
  },
  {
   "id": "sicherheit",
   "titel": "Sicherheit",
   "satz": "Was Claude sieht, was Claude darf und was nicht."
  }
 ],
 "liste": [
  {
   "id": "steckbrief",
   "rubriken": [
    "ansichten"
   ],
   "frage": "Kann Claude mir ein Objekt als Steckbrief zeigen?",
   "antwort": "Ja. Claude zeigt dir ein Objekt als Karte im DealPilot-Design: Titelbild, Adresse, Objektart, Kaufpreis, Fläche, Einheiten, Kennzahlen und Score mit Stufe. In Claude erscheint die Karte direkt im Gespräch, wo das nicht geht, als Tabelle.",
   "sagen": "Zeig mir den Steckbrief von 2026-1007.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_steckbrief"
   ],
   "worte": "steckbrief karte ueberblick auf einen blick titelbild anzeigen zeigen"
  },
  {
   "id": "vergleich",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Kann Claude Objekte nebeneinander vergleichen?",
   "antwort": "Ja, zwei bis sechs Objekte nebeneinander: Kaufpreis, Preis je Quadratmeter, Miete, Renditen, Cashflow, DSCR, LTV und beide Scores mit Stufe. Als Ansicht im DealPilot-Design oder als Tabelle.",
   "sagen": "Vergleich die Lindenallee mit der Westerfeldstraße.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekte_vergleich"
   ],
   "worte": "vergleich vergleichen nebeneinander gegenueberstellen unterschied welches besser"
  },
  {
   "id": "score",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Kann Claude mir den Score im Detail zeigen?",
   "antwort": "Ja. Deal Score und Investor Deal Score wie im Reiter Bewertung: alle Kategorien mit Gewicht, Punkten und Wert, dazu die Begründung. So siehst du, warum ein Objekt Gut oder nur Solide ist.",
   "sagen": "Warum hat die Lindenallee nur einen soliden Score?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "score_detail"
   ],
   "worte": "score deal score bewertung note punkte stufe warum erklaeren teilnoten"
  },
  {
   "id": "cockpit",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Zeigt Claude das Cockpit eines Bestandsobjekts?",
   "antwort": "Ja. Das Objekt-Cockpit wie in DealPilot: Score, Kennzahlen und Plan gegen Ist je Jahr mit Miete und Restschuld. Gedacht für Objekte, die du schon im Bestand hast.",
   "sagen": "Zeig mir das Cockpit der Westerfeldstraße.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_cockpit"
   ],
   "worte": "cockpit bestand bestandsobjekt plan ist entwicklung"
  },
  {
   "id": "marktbericht_ansicht",
   "rubriken": [
    "ansichten",
    "berichte"
   ],
   "frage": "Kann Claude einen vorhandenen Marktbericht anzeigen?",
   "antwort": "Ja, ohne Kosten und ohne neuen Abruf, im Aufbau und in der Optik des PDFs: Deckblatt mit Verkehrswert bzw. Wertindikation, führendem und stützendem Verfahren, Wertspanne, Lage, Miete mit Band, Rechenwege zum Aufklappen, Markt mit Verläufen, Quellen und dem Text der Auswertung. Es sind dieselben Zahlen wie im PDF. Aus der Ansicht öffnest du das PDF oder den Bericht in DealPilot.",
   "sagen": "Zeig mir den Marktbericht der Lindenallee.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "marktbericht_anzeigen"
   ],
   "worte": "marktbericht anzeigen vorhanden letzter wert verkehrswert ansehen pdf wie pdf darstellen visualisieren"
  },
  {
   "id": "marktbericht_ohne_objekt",
   "rubriken": [
    "ansichten",
    "berichte"
   ],
   "frage": "Zeigt Claude auch einen Bericht ohne Objekt an?",
   "antwort": "Ja. Auch eine Marktpreisindikation, für die du kein Objekt angelegt hast, zeigt Claude als Ansicht wie das PDF. Claude listet dir alle Marktberichte deines Kontos, mit und ohne Objekt, ein Tipp auf einen Bericht öffnet ihn. Du siehst nur deine eigenen Berichte.",
   "sagen": "Welche Marktberichte habe ich?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "marktberichte_liste"
   ],
   "worte": "marktberichte liste alle berichte ohne objekt marktpreisindikation adresse meine berichte"
  },
  {
   "id": "objekte",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude meine Objekte sehen?",
   "antwort": "Ja, alle Objekte deines Kontos mit Objektnummer, Adresse, Status und Score, und zu jedem Objekt alle eingetragenen Felder. Claude kann auch über alle Objekte hinweg suchen, zum Beispiel nach Baujahr oder Heizung. Claude sieht nur dein Konto, nie fremde Objekte.",
   "sagen": "Zeig mir meine Objekte mit Score.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekte_liste",
    "objekt_lesen",
    "objekt_felder_liste",
    "objekte_felder"
   ],
   "worte": "objekte objekt sehen lesen liste bestand alle meine daten zugriff felder immobilien wohnungen haeuser"
  },
  {
   "id": "kennzahlen",
   "rubriken": [
    "lesen"
   ],
   "frage": "Nennt Claude mir Cashflow, Rendite und DSCR?",
   "antwort": "Ja. Claude rechnet mit denselben Rechenkernen wie die App: Cashflow im Jahr und im Monat, DSCR, LTV, Bruttomietrendite, Restschuld, Zins und Tilgung. Für eine erste Einschätzung gibt es den Schnellblick mit Rendite, Faktor und Preis je Quadratmeter.",
   "sagen": "Wie ist der Cashflow der Westerfeldstraße?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekt_kennzahlen",
    "objekt_schnellblick"
   ],
   "worte": "kennzahlen cashflow rendite dscr ltv faktor restschuld zahlen rechnen ueberschuss"
  },
  {
   "id": "rangliste",
   "rubriken": [
    "lesen"
   ],
   "frage": "Welches Objekt ist mein bestes?",
   "antwort": "Claude sortiert alle Objekte nach der Kennzahl, die du wissen willst: Cashflow, Rendite, Score oder Preis je Quadratmeter.",
   "sagen": "Welches Objekt hat den höchsten Cashflow?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekte_rangliste"
   ],
   "worte": "rangliste bestes schlechtestes beste ranking sortieren hoechste top"
  },
  {
   "id": "portfolio",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude mein ganzes Portfolio auswerten?",
   "antwort": "Ja. Vermögensbilanz, Projektion und alle Objekte einzeln mit Kaufpreis, Darlehen, Restschuld und Cashflow in einem Schritt. Hast du in DealPilot eine Portfolio-Analyse gespeichert, liest Claude auch die.",
   "sagen": "Wie steht mein Portfolio da?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "portfolio_lesen",
    "portfolio_analyse_lesen"
   ],
   "worte": "portfolio gesamt bestand vermoegen bilanz projektion ueberblick alles zusammen"
  },
  {
   "id": "finanzierung",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude meine Finanzierung lesen?",
   "antwort": "Ja. Je Objekt Darlehen I und II mit Bank, Summe, Sollzins, Tilgung, Zinsbindung und Anschlusszins. Dazu die Bankübersicht über alle Darlehen, wie im Bankexport.",
   "sagen": "Wann läuft bei mir die nächste Zinsbindung aus?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "finanzierung_lesen",
    "bank_uebersicht"
   ],
   "worte": "finanzierung darlehen kredit bank zins zinsbindung tilgung anschlusszins bankuebersicht"
  },
  {
   "id": "mieter",
   "rubriken": [
    "lesen",
    "sicherheit"
   ],
   "frage": "Sieht Claude meine Mieter?",
   "antwort": "Claude liest die Mieterliste je Wohnung: Lage, Fläche, Zimmer, Ist- und Soll-Miete und ob die Wohnung leer steht. Die Namen deiner Mieter sieht Claude nicht, sie gehen nur als Platzhalter wie [Mieter 1] hinaus.",
   "sagen": "Welche Wohnung steht leer?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "einheiten_lesen"
   ],
   "worte": "mieter mieterliste wohnung wohnungen einheiten leer leerstand vermietet namen mieternamen"
  },
  {
   "id": "bewirtschaftung",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude Hausgeld, Grundsteuer und Sanierung lesen?",
   "antwort": "Ja. Aus dem Reiter Bewirtschaftung Hausgeld, Rücklage, Grundsteuer und Mietausfall, dazu die Sanierung beim Kauf und spätere Maßnahmen je Jahr.",
   "sagen": "Was zahle ich in der Lindenallee an Hausgeld?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "bewirtschaftung_lesen",
    "sanierung_lesen"
   ],
   "worte": "hausgeld grundsteuer bewirtschaftung nebenkosten ruecklage sanierung modernisierung massnahmen kosten laufende"
  },
  {
   "id": "potenzial",
   "rubriken": [
    "lesen"
   ],
   "frage": "Wie viel Mietpotenzial habe ich?",
   "antwort": "Claude nennt je Objekt und Wohnung die mögliche Mehrmiete mit Grund, also Vergleichsmiete und Kappungsgrenze, dazu Ist-, Soll- und Zielmiete. Auf Wunsch über alle Objekte für das nächste Jahr.",
   "sagen": "Wo kann ich nächstes Jahr die Miete erhöhen?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "potenzial_lesen",
    "portfolio_potenzial"
   ],
   "worte": "mietpotenzial potenzial mieterhoehung erhoehen mehr miete zielmiete kappungsgrenze"
  },
  {
   "id": "mietsteigerung",
   "rubriken": [
    "lesen",
    "aendern"
   ],
   "frage": "Mit welcher Mietsteigerung rechnet mein Objekt?",
   "antwort": "Claude nennt die Mietsteigerung pro Jahr am Objekt und wie die Projektion sie nutzt. Auf Wunsch rechnet Claude vor, was ein anderer Wert am Deal-Score ändert, und setzt ihn nach deinem Ja. Staffel- und Indexmieten trägt Claude je Wohnung ein, mit Datum, Erhöhung und Abstand, ebenfalls erst nach deinem Ja.",
   "sagen": "Mit wie viel Mietsteigerung rechnet die Lindenallee, und was ändert sich bei 2 Prozent?",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "mietsteigerung_lesen",
    "mietvertrag_staffel_setzen"
   ],
   "worte": "mietsteigerung steigerung pro jahr projektion staffelmiete staffel indexmiete index verbraucherpreisindex mietentwicklung"
  },
  {
   "id": "mietspiegel",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kennt Claude den Mietspiegel?",
   "antwort": "Ja. Claude nennt dir den Mietspiegel deiner Gemeinde und die ortsübliche Vergleichsmiete deiner Wohnung mit Spanne, Mietpreisbremse und Kappungsgrenze. Gerechnet wird genau wie in der App, auch für einen Ort ohne eigenes Objekt. Dazu die Marktmiete am Ort.",
   "sagen": "Wie hoch ist der Mietspiegel in Bielefeld für 70 m², Baujahr 1970?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "mietspiegel",
    "miettabelle",
    "marktmiete"
   ],
   "worte": "mietspiegel vergleichsmiete ortsueblich marktmiete mietpreisbremse miethoehe miettabelle"
  },
  {
   "id": "soll_ist",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude Plan und Ist vergleichen?",
   "antwort": "Ja, für Objekte im Bestand. Claude stellt den beim Kauf festgeschriebenen Plan gegen heute: Miete, Leerstand, Renditen und Cashflow.",
   "sagen": "Wie läuft die Westerfeldstraße gegen den Plan beim Kauf?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "soll_ist_lesen"
   ],
   "worte": "soll ist plan abweichung ankauf vergleich kauf"
  },
  {
   "id": "pilotanalyse",
   "rubriken": [
    "lesen"
   ],
   "frage": "Kann Claude meine Pilot-Analyse lesen?",
   "antwort": "Ja, die gespeicherte Pilot-Analyse eines Objekts mit Empfehlung, Stärken, Risiken und Lage. Eine neue Analyse startest du in DealPilot.",
   "sagen": "Was sagt die Pilot-Analyse zu den Risiken der Lindenallee?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "pilot_analyse_lesen"
   ],
   "worte": "pilot analyse pilotanalyse risiken staerken empfehlung lage briefing"
  },
  {
   "id": "duplikate",
   "rubriken": [
    "lesen"
   ],
   "frage": "Findet Claude doppelt angelegte Objekte?",
   "antwort": "Ja. Claude findet Objekte mit gleicher Anschrift und sagt dir, worin sie sich unterscheiden. Löschen machst du dann selbst in DealPilot.",
   "sagen": "Habe ich Objekte doppelt angelegt?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "duplikate_finden"
   ],
   "worte": "doppelt duplikat dubletten zweimal mehrfach"
  },
  {
   "id": "vivi",
   "rubriken": [
    "lesen",
    "verbinden"
   ],
   "frage": "Kann Claude Daten aus ViVi lesen?",
   "antwort": "Ja, wenn das Objekt mit ViVi verknüpft ist: Einheiten und Mietverhältnisse, Buchungen eines Jahres, Vorgänge aus dem Mieterportal, Handwerkeraufträge und Darlehen.",
   "sagen": "Welche Vorgänge sind in ViVi für die Lindenallee offen?",
   "kosten": "ViVi gibt es ab dem Paket Investor.",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "vivi_einheiten",
    "vivi_belege",
    "vivi_vorgaenge",
    "vivi_handwerker",
    "vivi_darlehen"
   ],
   "worte": "vivi hausverwaltung verwaltung handwerker vorgaenge schadensmeldung mieterportal buchungen"
  },
  {
   "id": "vivi_abrechnung",
   "rubriken": [
    "verbinden",
    "lesen"
   ],
   "frage": "Kann Claude mit DealPilot und ViVi zusammen meine Abrechnungen vorbereiten?",
   "antwort": "Ja. Mit dem Skill für Abrechnungen mit ViVi (unten im Abschnitt zum Herunterladen) oder dem Ablauf „Abrechnung mit ViVi“ prüft Claude die Nebenkostenabrechnung, bereitet die Anlage V vor, gleicht Mieteingänge gegen das Soll ab und macht den Jahresabschluss je Objekt. Am besten verbindest du dazu auch den Connector von ViVi. Claude liest und rechnet, geändert wird nur nach deinem Ja. Keine Steuer- und keine Rechtsberatung.",
   "sagen": "Prüf meine Nebenkostenabrechnung 2025 für die Lindenallee.",
   "kosten": "ViVi gibt es ab dem Paket Investor.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "vivi_belege",
    "vivi_einheiten",
    "mieterhoehung_berechnen",
    "mieterhoehung_eintragen"
   ],
   "worte": "skill abrechnung nebenkosten nebenkostenabrechnung betriebskosten anlage v mieteingaenge mietrueckstand rueckstand jahresabschluss vivi"
  },
  {
   "id": "buchhaltung_vivi",
   "rubriken": [
    "steuer",
    "verbinden"
   ],
   "frage": "Kann ich mit Claude und ViVi meine Buchhaltung machen?",
   "antwort": "Ja, mit dem Skill für Abrechnungen mit ViVi. Claude liest die Belege eines Jahres aus DealPilot und ViVi, ordnet sie den Zeilen der Anlage V zu, zeigt doppelte und fehlende Belege und führt dich durch den Jahresabschluss je Objekt. Belege reichst du direkt im Chat nach. Gebucht oder geändert wird nur nach deinem Ja, in ViVi nur über den Connector von ViVi und nur für Objekte, die in DealPilot mit ViVi verknüpft sind. Keine Steuerberatung.",
   "sagen": "Ordne meine Belege 2025 für die Lindenallee der Anlage V zu.",
   "kosten": "ViVi gibt es ab dem Paket Investor.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "belege_liste",
    "vivi_belege",
    "steuer_checkliste",
    "jahresabschluss",
    "unterlagen_hochladen"
   ],
   "worte": "buchhaltung buchen buchung buchungen belege zuordnen kontieren anlage v werbungskosten vivi jahresabschluss"
  },
  {
   "id": "track_record",
   "rubriken": [
    "lesen",
    "berichte"
   ],
   "frage": "Kann Claude meinen Track Record zeigen?",
   "antwort": "Ja. Alle gewonnenen Objekte mit Kaufdatum, Kaufpreis, Fläche, Miete, Darlehen und Restschuld. Als PDF geht er auch.",
   "sagen": "Mach mir meinen Track Record als PDF.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "track_record_lesen"
   ],
   "worte": "track record referenzen historie gekauft gewonnen"
  },
  {
   "id": "ablage",
   "rubriken": [
    "lesen",
    "unterlagen"
   ],
   "frage": "Sieht Claude meine Ablage?",
   "antwort": "Claude sieht die Liste deiner Dateien mit Ordner, Name, Steuerjahr und Größe und gibt dir einen Link, der die Datei in DealPilot öffnet, zum Ansehen, Herunterladen oder Verschieben. Den Inhalt der Dateien gibt DealPilot nicht an Claude heraus.",
   "sagen": "Welche Belege liegen für 2026 in der Ablage?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "ablage_liste",
    "ablage_datei_link",
    "ablage_datei_oeffnen"
   ],
   "worte": "ablage dateien ordner datei dokumente gespeichert wo"
  },
  {
   "id": "schnellcheck",
   "rubriken": [
    "rechnen"
   ],
   "frage": "Kann Claude ein Angebot schnell durchrechnen?",
   "antwort": "Ja, aus den Eckdaten und ohne ein Objekt anzulegen: Bruttorendite, Faktor, Nebenkosten mit Grunderwerbsteuer, Finanzierung, Cashflow, DSCR, Deal-Score mit Stufe und Zielpreis. Dein Investmentprofil gilt, gespeichert wird nichts.",
   "sagen": "Rechne mir ein MFH in Herford, 480.000 Euro, 3.150 Euro Kaltmiete im Monat, 16 Prozent nicht umlagefähig.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "schnellcheck"
   ],
   "worte": "schnellcheck durchrechnen angebot rechnen eckdaten lohnt kaufen pruefen"
  },
  {
   "id": "quickcheck",
   "rubriken": [
    "rechnen",
    "ansichten"
   ],
   "frage": "Macht Claude einen Quick-Check wie in der App?",
   "antwort": "Ja, mit derselben Auswertung und als Ansicht: Ersteinschätzung mit Score und Stufe, Prüfsteine und Verhandlungsempfehlung. Gefällt dir das Ergebnis, legt Claude daraus ein Objekt an oder überträgt die Werte auf ein vorhandenes, erst nach deinem Ja.",
   "sagen": "Mach einen Quick-Check für die Wohnung in Bielefeld und leg sie danach an.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "quickcheck_auswertung",
    "quickcheck_uebernehmen",
    "quickcheck_zuordnen"
   ],
   "worte": "quick check quickcheck ersteinschaetzung pruefsteine verhandlung uebernehmen"
  },
  {
   "id": "quickcheck_gefuehrt",
   "rubriken": [
    "rechnen",
    "ansichten"
   ],
   "frage": "Kann Claude mich die Zahlen für einen Quick-Check abfragen?",
   "antwort": "Ja. Claude fragt die sechs Angaben nacheinander ab, also Kaufpreis, Nettokaltmiete, Wohnfläche, PLZ und Ort, Hausgeld und den nicht umlagefähigen Anteil, oder nimmt alle auf einmal. Dann rechnet Claude wie die App und zeigt Score, Stufe und Ampeln. Gespeichert wird erst nach deinem Ja.",
   "sagen": "Mach einen Quick-Check mit mir und frag mich die Zahlen ab.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "quickcheck_gefuehrt"
   ],
   "worte": "quick check quickcheck abfragen fragen schritt fuer schritt gefuehrt zahlen eingeben"
  },
  {
   "id": "fragen_auswahl",
   "rubriken": [
    "ansichten",
    "verbinden"
   ],
   "frage": "Welche fertigen Fragen kann ich Claude stellen?",
   "antwort": "Sag einfach: Zeig mir, was ich mit DealPilot fragen kann. Claude zeigt dir dann die fertigen Fragen aus dem Start als Auswahl, vom Quick-Check über Jahresabgleich und Steuer bis zum Portfolio. Du tippst eine an, Claude führt sie mit dir aus. Gespeichert wird nur nach deinem Ja.",
   "sagen": "Zeig mir, was ich mit DealPilot fragen kann.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "fragen_auswahl"
   ],
   "worte": "fragen auswahl beispielfragen was kann ich fragen liste vorlagen prompts starttext"
  },
  {
   "id": "objekt_neu",
   "rubriken": [
    "aendern"
   ],
   "frage": "Wie lege ich mit Claude ein neues Objekt an?",
   "antwort": "Wie in der App fragt Claude zuerst, was du vorhast, und schlägt dann den passenden Weg vor: einen Quick-Check oder das komplette Objekt Schritt für Schritt. Dabei wird noch nichts gespeichert.",
   "sagen": "Ich habe eine Wohnung gefunden, leg ein neues Objekt an.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_neu"
   ],
   "worte": "neues objekt anlegen gefunden wohnung haus vorhaben vermieten"
  },
  {
   "id": "was_waere_wenn",
   "rubriken": [
    "rechnen"
   ],
   "frage": "Kann Claude durchspielen, was wäre wenn?",
   "antwort": "Ja. Claude rechnet ein gespeichertes Objekt mit anderen Werten durch, etwa Kaufpreis, Miete, Zins, Tilgung oder Eigenkapital, und zeigt vorher und nachher. Am Objekt ändert sich dabei nichts.",
   "sagen": "Was bringt bei der Westerfeldstraße eine Tilgung von 1 statt 2 Prozent?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "was_waere_wenn"
   ],
   "worte": "was waere wenn szenario durchspielen simulieren anders annahme"
  },
  {
   "id": "hebel",
   "rubriken": [
    "rechnen"
   ],
   "frage": "Wie kann ich meinen Cashflow verbessern?",
   "antwort": "Claude rechnet die Hebel am echten Datensatz: Tilgung, Zins, Mietspielraum und Kosten, je Objekt oder für den ganzen Bestand, mit Betrag im Monat.",
   "sagen": "Wie kann ich meinen Cashflow steigern?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "cashflow_hebel",
    "cashflow_hebel_portfolio"
   ],
   "worte": "cashflow hebel steigern verbessern optimieren erhoehen mehr"
  },
  {
   "id": "copilot",
   "rubriken": [
    "rechnen"
   ],
   "frage": "Kann Claude den DealPilot-Co-Piloten fragen?",
   "antwort": "Ja, wenn du ausdrücklich den Co-Piloten fragen willst. Claude gibt deine Frage weiter und bringt seine Antwort zurück.",
   "sagen": "Frag den Co-Piloten, wie er die Lindenallee einschätzt.",
   "kosten": "Zählt auf das Tageslimit deines Co-Piloten.",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "dealpilot_copilot"
   ],
   "worte": "co pilot copilot ki assistent einschaetzung"
  },
  {
   "id": "anlegen",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude ein neues Objekt anlegen?",
   "antwort": "Ja. Du beschreibst das Objekt in einem Satz, Claude fragt nach, was fehlt, und legt es nach deinem Ja an. Die Objektgrenze deines Pakets gilt auch hier.",
   "sagen": "Leg eine ETW in Bielefeld an, 65 m², 189.000 Euro, 620 Euro Kaltmiete.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekt_anlegen",
    "anlage_luecken",
    "feld_katalog"
   ],
   "worte": "anlegen neues objekt erfassen hinzufuegen speichern neu"
  },
  {
   "id": "gefuehrt",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude mich durch die Datenaufnahme führen?",
   "antwort": "Ja, Schritt für Schritt wie die geführte Eingabe der App: Claude fragt Block für Block die offenen Felder ab.",
   "sagen": "Führ mich durch die Datenaufnahme für die Lindenallee.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_gefuehrt"
   ],
   "worte": "gefuehrt datenaufnahme schritt fuer schritt eingabe erfassen ausfuellen"
  },
  {
   "id": "felder",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude Werte an einem Objekt ändern?",
   "antwort": "Ja, aber nie ohne dich. Claude zeigt dir je Feld den alten und den neuen Wert und speichert erst nach deinem Ja. Hat jemand das Objekt inzwischen in der App geändert, fragt Claude neu.",
   "sagen": "Setz bei der Lindenallee das Baujahr auf 1972.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "felder_aendern"
   ],
   "worte": "aendern bearbeiten korrigieren setzen eintragen wert feld aktualisieren"
  },
  {
   "id": "finanzierung_aendern",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude meinen Zins ändern?",
   "antwort": "Ja. Claude ändert Summe, Zins, Tilgung, Bindung oder Bank eines Darlehens, zeigt dir vorher alt und neu und speichert erst nach deinem Ja.",
   "sagen": "Setz bei der Lindenallee den Zins auf 4,1 Prozent.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "finanzierung_aendern"
   ],
   "worte": "zins aendern darlehen tilgung anpassen bank finanzierung umschulden anschlussfinanzierung"
  },
  {
   "id": "status",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude ein Objekt auf gewonnen setzen?",
   "antwort": "Ja. Claude setzt den Status auf In Prüfung, Gewonnen im Bestand oder Verloren und nennt dir vorher die Folgen. Gespeichert wird erst nach deinem Ja.",
   "sagen": "Ich habe den Zuschlag für die Lindenallee bekommen.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekt_status_aendern"
   ],
   "worte": "status gewonnen verloren zuschlag bestand gekauft abgesagt ankauf"
  },
  {
   "id": "fehlend",
   "rubriken": [
    "aendern"
   ],
   "frage": "Was fehlt noch an meinem Objekt?",
   "antwort": "Claude nennt die Felder, die für Kennzahlen, Score und Wertermittlung noch fehlen, und wofür sie gebraucht werden. Wo DealPilot einen Wert belegt ableiten kann, etwa die Bruttogrundfläche, gibt es einen gekennzeichneten Vorschlag. Übernommen wird er nur nach deinem Ja.",
   "sagen": "Was fehlt der Lindenallee noch für den Marktbericht?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "felder_fehlend",
    "feld_vorschlag"
   ],
   "worte": "fehlt fehlend luecken vollstaendig unvollstaendig vorschlag bruttogrundflaeche"
  },
  {
   "id": "ankauf_sparring",
   "rubriken": [
    "rechnen"
   ],
   "frage": "Kann Claude mein Sparringspartner beim Ankauf sein?",
   "antwort": "Ja. Claude sagt dir, was für eine sichere Entscheidung noch fehlt, sortiert nach der Wirkung, die DealPilot am Rechenkern misst. Je Lücke nennt Claude die Unterlage, wer sie hat, den Weg zum Amt und einen Vorschlag. Dazu Fragen wie von einem erfahrenen Investor zu Verhandlung, Risiken, Besichtigung und Bank. Übernommen wird nur nach deinem Ja.",
   "sagen": "Sei mein Sparringspartner für die Wohnung in der Lindenallee. Was fehlt mir noch?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "ankauf_sparring"
   ],
   "worte": "sparring sparringspartner ankauf kaufen entscheidung fehlt besichtigung verhandlung bank unterlagen risiken"
  },
  {
   "id": "vorgaben",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude meine Standardwerte setzen?",
   "antwort": "Ja. Claude hinterlegt deine Vorgaben für künftige Objekte, etwa Zins, Tilgung, Zinsbindung und Eigenkapitalquote. Vorhandene Objekte bleiben, wie sie sind.",
   "sagen": "Nimm ab jetzt 3,8 Prozent Zins und 2 Prozent Tilgung als Vorgabe.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "vorgaben_setzen"
   ],
   "worte": "standardwerte vorgaben voreinstellung standard einstellungen"
  },
  {
   "id": "hochladen",
   "rubriken": [
    "unterlagen",
    "ansichten"
   ],
   "frage": "Kann ich Unterlagen hochladen?",
   "antwort": "Ja. Claude gibt dir einen Link auf eine DealPilot-Seite, dort wählst du bis zu 15 Dateien, etwa Exposé, Mietverträge, Wirtschaftsplan oder Energieausweis. DealPilot liest sie aus, Claude zeigt dir die Werte mit Datei und Seite und übernimmt sie nach deinem Ja. Die Originale liegen bis dahin im Zwischenspeicher und kommen mit der Übernahme in die Ablage des Objekts, ohne Übernahme löscht DealPilot sie nach 7 Tagen. Der Link gilt 30 Minuten und einmal.",
   "sagen": "Ich will Unterlagen für die Lindenallee hochladen.",
   "kosten": "Das Einlesen zählt wie in der App auf dein monatliches Kontingent für Dokument-Auswertungen.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "unterlagen_hochladen",
    "einlesen_stand",
    "einlesen_uebernehmen"
   ],
   "worte": "hochladen upload datei dateien unterlagen mietvertrag einlesen uebernehmen wirtschaftsplan energieausweis teilungserklaerung schicken senden"
  },
  {
   "id": "belege",
   "rubriken": [
    "unterlagen",
    "steuer"
   ],
   "frage": "Kann Claude meine Rechnungen und Belege durchgehen?",
   "antwort": "Ja, wenn du es erlaubst. Claude geht je Steuerjahr deine eingelesenen Belege mit Posten, Beträgen und Summen je Kategorie durch und liest die Daten deiner Mietverträge. Dafür gibt es ein eigenes Häkchen, es ist zuerst aus. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.",
   "sagen": "Geh die Rechnungen 2025 der Lindenallee durch und sag mir die Summe je Kategorie.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "dokument_lesen",
    "belege_liste"
   ],
   "worte": "rechnung rechnungen beleg belege quittung vertrag vertraege mietvertrag inhalt lesen kategorie summe haekchen"
  },
  {
   "id": "unterlagen_auswertung",
   "rubriken": [
    "unterlagen"
   ],
   "frage": "Kann Claude die Auswertung meiner Unterlagen lesen?",
   "antwort": "Ja, mit dem Häkchen für Belege und Unterlagen: was DealPilot aus Exposé, WEG-Protokollen, Wirtschaftsplan, Teilungserklärung, Grundbuch und Energieausweis gelesen hat, mit offenen Fragen an Verwalter oder Verkäufer.",
   "sagen": "Was steht in den WEG-Protokollen der Lindenallee?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "objekt_unterlagen"
   ],
   "worte": "auswertung unterlagen weg protokoll protokolle grundbuch energieausweis teilungserklaerung"
  },
  {
   "id": "steuer",
   "rubriken": [
    "steuer"
   ],
   "frage": "Kennt Claude meine Steuerwerte?",
   "antwort": "Ja. Je Objekt und Jahr Einnahmen, Schuldzinsen, AfA, Bewirtschaftung, Erhaltung und das Ergebnis aus Vermietung, dazu deine Steuerzeiträume, mit denen DealPilot rechnet. Claude gibt keine Steuerberatung.",
   "sagen": "Wie hoch ist die AfA der Lindenallee 2026?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "steuer_je_jahr",
    "steuerzeitraeume_lesen"
   ],
   "worte": "steuer steuerwerte afa abschreibung werbungskosten einkommen steuerzeitraum vermietung verpachtung"
  },
  {
   "id": "steuer_checkliste",
   "rubriken": [
    "steuer"
   ],
   "frage": "Was fehlt mir für die Steuer?",
   "antwort": "Claude geht je Objekt im Bestand durch, was für das Jahr schon da ist und was fehlt: Mieteinnahmen, Umlagen, Schuldzinsen, AfA, Belege je Kategorie, Abrechnungen, Grundsteuer und Versicherung. Zu jeder Lücke kommt der nächste Schritt.",
   "sagen": "Ich muss meine Steuer 2026 machen. Was fehlt mir noch?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "steuer_checkliste"
   ],
   "worte": "steuer steuererklaerung finanzamt checkliste fehlt anlage v unterlagen steuerberater"
  },
  {
   "id": "steuerverlauf",
   "rubriken": [
    "steuer",
    "ansichten"
   ],
   "frage": "Kann Claude den Steuerverlauf zeigen?",
   "antwort": "Ja, über alle gespeicherten Jahre wie im Reiter Steuer, als Ansicht: je Jahr Einnahmen, Werbungskosten nach Gruppe und Ergebnis.",
   "sagen": "Zeig mir den Steuerverlauf der Westerfeldstraße.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "steuer_verlauf"
   ],
   "worte": "steuerverlauf verlauf jahre steuer entwicklung"
  },
  {
   "id": "jahresabschluss",
   "rubriken": [
    "steuer",
    "ansichten"
   ],
   "frage": "Macht Claude mit mir den Jahresabschluss?",
   "antwort": "Ja, je Objekt oder für das ganze Portfolio, als Ansicht: Einnahmen und Ausgaben bis zum Ergebnis der Anlage V, Steuerwirkung, Cashflow, Ist gegen Plan und der Stand der Schritte. Im Portfolio kommen Summen, Rendite, DSCR, Leerstand und der Fortschritt je Objekt dazu. Claude führt dich durch die offenen Schritte und fragt fehlende Werte nacheinander ab, etwa Ist-Miete, Schuldzinsen und Nebenkosten. Gespeichert und festgeschrieben wird nur nach deinem Ja. Was nur DealPilot rechnen kann, öffnest du per Absprung an der richtigen Stelle.",
   "sagen": "Zeig mir den Jahresabschluss 2025 für mein Portfolio und geh dann die offenen Schritte mit mir durch.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "jahresabschluss",
    "jahresabschluss_festschreiben",
    "jahresabgleich_gefuehrt"
   ],
   "worte": "jahresabschluss jahresabgleich abschluss jahresende festschreiben jahr portfolio wasserfall anlage v ergebnis cashflow fortschritt"
  },
  {
   "id": "marktbericht",
   "rubriken": [
    "berichte"
   ],
   "frage": "Kann Claude einen Marktbericht abrufen?",
   "antwort": "Ja, alle drei Stufen bis zur Wertermittlung nach ImmoWertV, für ein Objekt oder alle zusammen. Claude nennt dir immer zuerst den Preis und ruft erst nach deinem Ja ab.",
   "sagen": "Was kostet eine Wertermittlung für die Lindenallee?",
   "kosten": "Kostet Kontingent wie in der App. Deine Freigaberegeln für Kosten gelten auch hier.",
   "hub": false,
   "fragtVorher": true,
   "kostet": true,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "marktbericht_preis",
    "marktbericht_preis_alle",
    "marktbericht_abrufen"
   ],
   "worte": "marktbericht wertermittlung immowertv verkehrswert marktwert bewertung gutachten wert"
  },
  {
   "id": "mpi_ohne_objekt",
   "rubriken": [
    "berichte",
    "akquise"
   ],
   "frage": "Kann Claude den Marktpreis einer Adresse ohne Objekt nennen?",
   "antwort": "Ja, mit einer Marktpreisindikation für eine Adresse, ohne dafür ein Objekt anzulegen. Claude nennt vorher Preis und Kontingent und ruft erst nach deinem Ja ab.",
   "sagen": "Was ist die Wohnung in der Hauptstraße 5 in Herford wert?",
   "kosten": "Kostet einen Abruf aus deinem Kontingent.",
   "hub": false,
   "fragtVorher": true,
   "kostet": true,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "marktpreis_ohne_objekt",
    "marktpreis_ohne_objekt_abrufen"
   ],
   "worte": "marktpreis marktpreisindikation adresse ohne objekt wert schaetzen"
  },
  {
   "id": "pdf",
   "rubriken": [
    "berichte"
   ],
   "frage": "Kann Claude PDFs erstellen?",
   "antwort": "Ja, dieselben wie der Export der App: Investment Case, Bankfassung, Kurzfassung, Kaufpreisaufteilung, Werbungskosten mit Anlage V, Marktbericht als Profi-Bericht, Track Record und Bankexport. Claude gibt dir einen Download-Link, der 15 Minuten gilt.",
   "sagen": "Mach mir die Bankfassung der Lindenallee als PDF.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": true,
   "werkzeuge": [
    "pdf_erstellen"
   ],
   "worte": "pdf export ausdruck drucken bankfassung investment case kurzfassung kaufpreisaufteilung download bericht"
  },
  {
   "id": "expose",
   "rubriken": [
    "akquise",
    "unterlagen"
   ],
   "frage": "Kann ich ein Exposé hochladen?",
   "antwort": "Ja. Lad das Exposé über den Link hoch, den dir Claude gibt, oder füg den Text direkt ins Gespräch ein. DealPilot liest die Werte aus, Claude rechnet den Quick-Check und legt das Objekt nach deinem Ja an.",
   "sagen": "Ich will ein Exposé hochladen.",
   "kosten": "Das Einlesen zählt auf dein monatliches Kontingent für Dokument-Auswertungen.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "expose_text_einlesen",
    "unterlagen_hochladen"
   ],
   "worte": "expose exposee angebot inserat hochladen einlesen text makler"
  },
  {
   "id": "akquise",
   "rubriken": [
    "akquise"
   ],
   "frage": "Kann Claude ein Exposé aus der Akquise prüfen?",
   "antwort": "Ja. Claude legt das Exposé in deine Ablage, rechnet kostenlos den Quick-Check mit Score, Zielkaufpreis und Verhandlungsspanne und nennt, was fehlt. Spricht alles fürs Verhandeln, kommt ein Entwurf für ein Kaufpreisangebot an den Makler dazu, verschickt wird nichts. Als Objekt angelegt wird erst nach deinem Ja.",
   "sagen": "Prüf das Exposé aus meinem Postfach und sag mir, was ich bieten soll.",
   "kosten": "Eine Marktpreisindikation holt Claude nur, wenn du das eingestellt hast, sie kostet Kontingent.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "akquise_expose",
    "akquise_anlegen"
   ],
   "worte": "akquise expose pruefen angebot bieten kaufpreisangebot offerte verhandeln zielkaufpreis makler"
  },
  {
   "id": "anzeigen_grob",
   "rubriken": [
    "akquise"
   ],
   "frage": "Kann Claude mehrere Anzeigen auf einmal grob einschätzen?",
   "antwort": "Ja. Gib Claude Links oder Texte von bis zu zehn Anzeigen, oder sag „lies die Anzeigen aus meinen offenen Tabs“, dann geht Claude mit der Chrome-Erweiterung deine offenen Tabs durch. Je Anzeige kommen Score, Urteil und Zielkaufpreis, kostenlos und ohne zu speichern. Fehlt die Straße, rechnet DealPilot mit dem Stadtgebiet bzw. dem Ortskern und schreibt es dazu.",
   "sagen": "Lies die Anzeigen aus meinen offenen Tabs und schätz sie grob ein.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "akquise_grobeinschaetzung"
   ],
   "worte": "anzeigen grob einschaetzen tabs browser chrome inserat links mehrere lohnt angebote"
  },
  {
   "id": "anzeigen_anfragen",
   "rubriken": [
    "akquise"
   ],
   "frage": "Kann Claude beim Anbieter das Exposé anfragen?",
   "antwort": "Ja. Was du spannend findest, merkt DealPilot in der Akquise vor und schreibt je Anzeige einen Anfragetext mit einer Kennung. Mehrere Anzeigen fragst du mit einem Ja auf einmal an. Mit der Chrome-Erweiterung füllt Claude das Formular mit deiner Mailadresse aus und sendet erst nach deinem Ja. Antwortet der Anbieter, ordnet DealPilot das Exposé über die Kennung dem Fall zu.",
   "sagen": "Frag die Wohnung in Lemgo und das Haus in Herford an.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "akquise_vormerken",
    "akquise_anfragen"
   ],
   "worte": "anfragen anfrage expose anfordern anbieter makler kennung vormerken spannend senden"
  },
  {
   "id": "gegenpruefung",
   "rubriken": [
    "akquise"
   ],
   "frage": "Was bringt das Exposé gegenüber der Anzeige?",
   "antwort": "Kommt das Exposé zu einem vorgemerkten Fall, rechnet DealPilot die Gegenprüfung: Anzeige gegen Exposé mit allem, was neu oder anders ist, Score vorher und nachher und eine Kaufpreisofferte als Entwurf. Verschickt wird nichts ohne dein Ja.",
   "sagen": "Was steht im Exposé für die Wohnung in Lemgo?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "akquise_gegenpruefung"
   ],
   "worte": "gegenpruefung anzeige expose vergleich vorher nachher offerte"
  },
  {
   "id": "pipeline",
   "rubriken": [
    "akquise",
    "ansichten"
   ],
   "frage": "Zeigt Claude meine Akquise als Übersicht?",
   "antwort": "Ja. Claude zeigt deine Akquise-Fälle als Board nach Stand: Treffer, Angeschrieben, Exposé erhalten, Geprüft und Entschieden, je Fall mit Preis, Rendite, Score und dem nächsten Schritt. Claude legt neue Fälle an, setzt den Stand weiter oder verwirft einen Fall, jeweils nach deinem Ja. Gelöscht wird dabei nichts.",
   "sagen": "Zeig mir meine Akquise-Pipeline.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "akquise_pipeline",
    "akquise_status_setzen",
    "akquise_verwerfen",
    "akquise_fall_anlegen"
   ],
   "worte": "akquise pipeline board uebersicht faelle fall angeschrieben verwerfen inserat merken"
  },
  {
   "id": "waechter",
   "rubriken": [
    "akquise"
   ],
   "frage": "Kann Claude mir Bescheid geben, wenn ein passendes Angebot kommt?",
   "antwort": "Ja, mit dem Wächter für deine ImmoMetrica-Suchaufträge. Du legst ein Ziel fest, etwa einen höchsten Kaufpreis, eine Mindestrendite oder eine Preissenkung in Prozent. Trifft ein Angebot das Ziel, entsteht ein Akquise-Fall mit der Aufgabe, den Anbieter anzuschreiben. Claude zeigt dir vorher alt und neu.",
   "sagen": "Melde dich, wenn eine Wohnung unter 200.000 Euro mit 5 Prozent Rendite kommt.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "immometrica_regeln",
    "immometrica_regel_setzen"
   ],
   "worte": "waechter benachrichtigen bescheid melden alarm ziel preissenkung mindestrendite ueberwachen"
  },
  {
   "id": "mpi_automatik",
   "rubriken": [
    "berichte",
    "akquise"
   ],
   "frage": "Kann DealPilot die Marktpreisindikation automatisch holen?",
   "antwort": "Ja, wenn du es einschaltest, für den Quick-Check in Claude oder für Exposés aus der Akquise. Claude nennt dir vorher die Kosten und deinen Rest und speichert die Einstellung erst nach deinem Ja. Je Anschrift wird höchstens einmal abgerufen.",
   "sagen": "Hol bei Exposés aus der Akquise die Marktpreisindikation automatisch.",
   "kosten": "Jeder automatische Abruf kostet eine Marktpreisindikation aus deinem Kontingent.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "einstellung_mpi_automatik"
   ],
   "worte": "automatisch marktpreisindikation einstellung einschalten ausschalten abruf"
  },
  {
   "id": "immometrica",
   "rubriken": [
    "akquise",
    "verbinden"
   ],
   "frage": "Kann Claude meine ImmoMetrica-Treffer lesen?",
   "antwort": "Ja, wenn dein ImmoMetrica-Konto in DealPilot hinterlegt ist: deine Suchaufträge, neue Treffer und Preissenkungen. Ein passendes Angebot legt Claude nach deinem Ja als Objekt in Prüfung an.",
   "sagen": "Gibt es neue Treffer in meinen ImmoMetrica-Suchen?",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "immometrica_treffer",
    "immometrica_uebernehmen"
   ],
   "worte": "immometrica suchauftrag suchauftraege treffer suche preissenkung neue angebote"
  },
  {
   "id": "immometrica_angebote",
   "rubriken": [
    "akquise",
    "ansichten"
   ],
   "frage": "Kann Claude die Angebote einer ImmoMetrica-Suche abrufen?",
   "antwort": "Ja. Claude ruft die Angebote einer Suche ab und zeigt sie in einer Ansicht, auf Wunsch nur neue oder nach Rendite sortiert. Jeder Abruf zählt auf dein ImmoMetrica-Kontingent, deshalb fragt Claude vorher, außer du hast den Abruf ohne Rückfrage eingeschaltet. Den Stand des Kontingents zeigt Claude dir jederzeit.",
   "sagen": "Zeig mir die neuen Angebote meiner Suche Bielefeld, die mit der besten Rendite zuerst.",
   "kosten": "Jeder Abruf zählt auf dein ImmoMetrica-Kontingent.",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "immometrica_angebote",
    "immometrica_kontingent",
    "immometrica_abruf_automatik"
   ],
   "worte": "immometrica angebote abrufen kontingent verbrauch abruf rueckfrage automatisch rendite neue liste"
  },
  {
   "id": "einrichtung_gefuehrt",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Kann Claude mich durch die Einrichtung von DealPilot führen?",
   "antwort": "Ja. Claude startet mit einer Übersicht, was du als Nächstes tun kannst, und führt dich Schritt für Schritt durch die Einrichtung: deine Daten, Anlegerprofil, Steuer, Bewertung und Verbindungen. Schritte, die du nicht brauchst, lässt du aus. Gespeichert wird erst nach deinem Ja.",
   "sagen": "Richte DealPilot mit mir ein.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "dealpilot_start",
    "einrichtung_gefuehrt",
    "einrichtung_speichern"
   ],
   "worte": "einrichtung einrichten start starten anfangen erste schritte anlegerprofil steuer bewertung verbindungen gefuehrt"
  },
  {
   "id": "tagesplan",
   "rubriken": [
    "aufgaben",
    "ansichten"
   ],
   "frage": "Zeigt Claude meine Termine und Aufgaben?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude zeigt deinen Tagesplan als Ansicht: Termine als Zeitleiste mit Überschneidungen und Aufgaben nach überfällig, heute, morgen und später.",
   "sagen": "Was steht heute an?",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "tagesplan"
   ],
   "worte": "termine termin kalender tagesplan heute aufgaben ueberfaellig woche ansteht"
  },
  {
   "id": "hub_aufgaben",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Kann Claude Aufgaben abhaken oder verschieben?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude hakt Aufgaben ab, verschiebt sie mit Grund oder ändert sie, direkt in der Ansicht oder im Gespräch. Gelöscht wird erst nach einer eigenen Bestätigung.",
   "sagen": "Verschieb die Aufgabe A2 auf Freitag, Grund Rückfrage beim Verwalter.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "hub_aufgabe_erledigt",
    "hub_aufgabe_verschieben",
    "hub_aufgabe_aendern",
    "hub_loeschen",
    "hub_loeschen_bestaetigen"
   ],
   "worte": "aufgabe aufgaben abhaken erledigt verschieben aendern todo loeschen"
  },
  {
   "id": "hub_termine",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Kann Claude Termine bearbeiten?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude verschiebt Termine, setzt ihren Stand und schreibt Notizen dazu.",
   "sagen": "Schreib zum Termin T1 die Notiz Schlüssel liegt beim Hausmeister.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "hub_termin_status",
    "hub_termin_notiz",
    "hub_termin_verschieben"
   ],
   "worte": "termin termine notiz besichtigung stand abgesagt bearbeiten"
  },
  {
   "id": "postfach",
   "rubriken": [
    "aufgaben",
    "ansichten",
    "akquise"
   ],
   "frage": "Kann Claude mein Postfach lesen?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude zeigt die neuesten Mails als Ansicht mit Betreff, Datum, Vorschau und Art, etwa Exposé oder Rechnung, und markiert, was noch unbeantwortet ist. Absender stehen dabei als Platzhalter wie [Name 1].",
   "sagen": "Welche Mails der letzten drei Tage sind noch unbeantwortet?",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "postfach",
    "hub_mail_lesen"
   ],
   "worte": "postfach mail mails email e mail nachricht nachrichten eingang posteingang unbeantwortet"
  },
  {
   "id": "mail_antwort",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Kann Claude Mails beantworten?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude entwirft eine Antwort, du kannst sie ändern lassen, und gesendet wird erst nach deinem ausdrücklichen Ja. Der echte Name des Empfängers wird erst beim Senden eingesetzt.",
   "sagen": "Entwirf eine Antwort auf Mail 2 und schlag einen Besichtigungstermin am Dienstag vor.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "hub_antwort_entwerfen",
    "hub_entwurf_aendern",
    "hub_entwurf_senden"
   ],
   "worte": "antworten antwort beantworten entwurf entwerfen senden schreiben mail email"
  },
  {
   "id": "mail_expose",
   "rubriken": [
    "akquise"
   ],
   "frage": "Kann Claude ein Exposé aus einer Mail übernehmen?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude reicht den Anhang oder den Mailtext an DealPilot weiter, dort wird das Exposé geprüft wie in der Akquise. Als Objekt angelegt wird erst nach deinem Ja.",
   "sagen": "Kam heute ein Exposé? Dann prüf es in DealPilot.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "hub_expose_an_dealpilot"
   ],
   "worte": "expose mail anhang postfach uebernehmen weiterleiten akquise"
  },
  {
   "id": "hub_protokoll",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Kann Claude ein Besprechungsprotokoll schreiben?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Du diktierst Claude, was besprochen wurde, Claude legt daraus ein Protokoll mit Teilnehmern, Zusammenfassung, Beschlüssen und Aufgaben an. Der Hub speichert es in deiner Ablage unter Protokolle, die Aufgaben landen als Hub-Aufgaben und am Termin. Namen stehen in Claude nur als Platzhalter, im Protokoll stehen die echten Namen.",
   "sagen": "Schreib ein Protokoll zur Besichtigung eben: Heizung von 2009, Verkäufer schickt bis Freitag die Nebenkostenabrechnung.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "protokoll besprechung diktat diktieren notiz besichtigung beschluss mitschrift aufschreiben"
  },
  {
   "id": "hub_aufnahme",
   "rubriken": [
    "aufgaben",
    "unterlagen"
   ],
   "frage": "Kann ich eine Aufnahme meiner Besprechung hochladen?",
   "antwort": "Ja, mit verknüpftem Makler-Hub. Claude gibt dir einen Link, der 60 Minuten gilt. Dort lädst du die Aufnahme hoch, bis 25 MB, das sind etwa 50 Minuten. Der Hub schreibt sie ab, Claude liest den Text und macht auf Wunsch ein Protokoll daraus. Die Audiodatei wird nach dem Abschreiben gelöscht. Namen im Text sieht Claude nur als Platzhalter.",
   "sagen": "Ich will eine Aufnahme von meiner Besprechung hochladen.",
   "kosten": "Das Abschreiben einer Aufnahme kostet wenige Cent je Stunde Aufnahme.",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "aufnahme audio aufnehmen sprachaufnahme transkript abschreiben hochladen besprechung meeting m4a"
  },
  {
   "id": "partner_aufgaben",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Sieht Claude Aufgaben von meinem Steuerberater?",
   "antwort": "Ja. Hat dir ein verbundener Partner wie Steuerberater, Makler oder Berater in DealPilot Aufgaben gestellt, nennt Claude sie mit Fälligkeit und Stand. Bearbeitet werden sie in DealPilot.",
   "sagen": "Welche Aufgaben hat mir mein Steuerberater gestellt?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "aufgaben_lesen"
   ],
   "worte": "partner steuerberater berater makler aufgaben gestellt erinnerung"
  },
  {
   "id": "partner_cockpit",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Kann Claude mein Partner-Cockpit zeigen?",
   "antwort": "Ja, wenn du das Paket Partner hast oder Berater im Team eines Partners bist. Claude zeigt deine Kundenplätze, verbundene Kunden, neue Kundenstände, Antworten auf deine Anmerkungen, offene Aufgaben und laufende Übergaben, dazu jeden Kunden als Karte mit seinen Objekten und dem Score. Deine Kunden heißen dort Kunde 1, Kunde 2 und so weiter, ihre Namen und Adressen bleiben in DealPilot.",
   "sagen": "Zeig mir mein Partner-Cockpit.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "partner_cockpit",
    "partner_kunde"
   ],
   "worte": "partner cockpit partnercockpit kunden mandanten plaetze kundenplatz kundenstaende steuerberater kanzlei berater freigabe"
  },
  {
   "id": "partner_anmerkung",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude meinen Kunden Anmerkungen schreiben?",
   "antwort": "Ja. Claude legt eine Anmerkung als Entwurf an einem gesendeten Stand deines Kunden an, etwa Bitte prüfen oder Bitte nachreichen, und gibt alle Entwürfe auf dein Ja an den Kunden zurück. Er bekommt eine Aufgabe in DealPilot und, wenn für ihn eingeschaltet, eine kurze E-Mail in deiner Marke.",
   "sagen": "Schreib Kunde 2 zum Kaufpreis, er soll den Kaufvertrag nachreichen.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "partner_anmerkung_schreiben",
    "partner_rueckmeldung_senden"
   ],
   "worte": "anmerkung anmerken rueckmeldung zurueck an kunden nachreichen pruefen hinweis mandant"
  },
  {
   "id": "partner_uebergeben",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude ein Objekt an meinen Kunden übergeben?",
   "antwort": "Ja, ein eigenes Objekt. Claude fragt vorher, dann schickt DealPilot deinem Kunden eine E-Mail in deiner Marke mit einem Link, 30 Tage gültig. Er bekommt eine Kopie, dein Objekt bleibt bei dir. An eine neue Adresse geht es nur mit einem freien Kundenplatz.",
   "sagen": "Übergib Objekt 2026-004 an Kunde 2.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "partner_objekt_uebergeben"
   ],
   "worte": "uebergeben uebergabe objekt schicken senden an kunden mandant weitergeben"
  },
  {
   "id": "partner_portal",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Kann Claude mein Partner-Portal zeigen?",
   "antwort": "Ja, mit dem Paket Partner. Claude zeigt deine offenen Einladungen, Kundenplätze und Teamplätze mit Laufzeit, wer auf einen Platz wartet, den Stand deiner Marke mit Logo, Farben und Kontakt und die Meldungen des Portals. Plätze kaufen oder kündigen und die Marke ändern geht nur in DealPilot, dafür kommt der Link.",
   "sagen": "Wie viele Kundenplätze habe ich noch frei?",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "partner_einladungen",
    "partner_plaetze",
    "partner_marke",
    "partner_meldungen",
    "partner_meldungen_gelesen"
   ],
   "worte": "partnerportal portal einladungen eingeladen plaetze teamplaetze team berater whitelabel marke logo farben meldungen frei"
  },
  {
   "id": "partner_einladen",
   "rubriken": [
    "aendern"
   ],
   "frage": "Kann Claude Kunden für mich einladen?",
   "antwort": "Ja. Claude fragt vorher, dann schickt DealPilot der Person eine Einladung in deiner Marke, auf Wunsch mit Kundenplatz. Claude zieht offene Einladungen zurück, gibt einem wartenden Kunden einen freien Platz und widerruft eine laufende Übergabe. Gekauft wird dabei nie etwas.",
   "sagen": "Lade meinen Mandanten ein.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "partner_kunde_einladen",
    "partner_einladung_widerrufen",
    "partner_platz_zuweisen",
    "partner_uebergabe_widerrufen"
   ],
   "worte": "einladen einladung zurueckziehen widerrufen platz geben zuweisen neuer kunde mandant"
  },
  {
   "id": "partner_aufgabe_stellen",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Kann Claude meinen Kunden Aufgaben stellen?",
   "antwort": "Ja, mit dem Paket Partner. Claude zeigt alle Aufgaben an deine Kunden mit dem Stand je Kunde, stellt auf dein Ja eine neue Aufgabe wie Steuerjahr anfordern oder Bestand senden, erinnert Kunden und schließt erledigte Aufgaben ab.",
   "sagen": "Fordere bei allen Kunden das Steuerjahr 2025 an.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "partner_aufgaben",
    "partner_aufgabe_anlegen",
    "partner_aufgabe_erinnern",
    "partner_aufgabe_abschliessen"
   ],
   "worte": "aufgabe stellen anfordern steuerjahr bestand senden erinnern abschliessen kunden"
  },
  {
   "id": "todos",
   "rubriken": [
    "aufgaben"
   ],
   "frage": "Was ist bei meinen Objekten noch offen?",
   "antwort": "Claude sammelt je Objekt die offenen Punkte aus deinen Daten, etwa Fragen an Verwalter oder Verkäufer aus den Unterlagen, auslaufende Zinsbindungen und fällige Schritte, jeweils mit Quelle und Fälligkeit.",
   "sagen": "Was ist bei meinen Objekten gerade offen?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "portfolio_todos"
   ],
   "worte": "offen offene punkte todos to do erledigen faellig"
  },
  {
   "id": "objekt_termine",
   "rubriken": [
    "aufgaben",
    "ansichten"
   ],
   "frage": "Welche Termine und Fristen hat mein Objekt?",
   "antwort": "Claude zeigt je Objekt oder für den ganzen Bestand die Termine aus deinen Daten: Ende der Zinsbindung, ab wann eine Mieterhöhung geht, Ende der Zehnjahresfrist, Steuererklärung, Grundsteuer, Nebenkostenabrechnung und den Ablauf des Energieausweises. Der Paragraf steht jeweils dabei.",
   "sagen": "Welche Termine und Fristen stehen bei meinen Objekten an?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_termine"
   ],
   "worte": "termine fristen kalender zinsbindung mieterhoehung zehnjahresfrist energieausweis ablauf grundsteuer steuererklaerung"
  },
  {
   "id": "objekt_verkauf",
   "rubriken": [
    "lesen",
    "ansichten"
   ],
   "frage": "Was bleibt mir beim Verkauf eines Objekts?",
   "antwort": "Claude rechnet aus deinen gespeicherten Werten, was nach Restschuld und Steuer vom Verkaufspreis bleibt, und sagt, ab wann der Verkauf nach der Zehnjahresfrist steuerfrei ist. Fehlt ein Wert, steht dort, wo du ihn einträgst.",
   "sagen": "Was bleibt mir, wenn ich Objekt 2026-001 verkaufe?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_verkauf"
   ],
   "worte": "verkauf verkaufen exit erloes spekulationsfrist zehnjahresfrist steuerfrei restschuld"
  },
  {
   "id": "objekt_versicherungen",
   "rubriken": [
    "lesen",
    "ansichten"
   ],
   "frage": "Wie ist mein Objekt versichert?",
   "antwort": "Claude zeigt, was in DealPilot zu Versicherungen steht, also Belege je Jahr, Unterlagen und den Stand der Steuer-Checkliste, und welche Policen bei dieser Objektart üblich sind. Versicherer nennt Claude nicht.",
   "sagen": "Wie ist Objekt 2026-001 versichert?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_versicherungen"
   ],
   "worte": "versicherung versichert police gebaeudeversicherung haftpflicht elementar praemie"
  },
  {
   "id": "objekt_energie",
   "rubriken": [
    "lesen",
    "ansichten"
   ],
   "frage": "Welche Pflichten gelten für Heizung und Energieausweis?",
   "antwort": "Claude zeigt Energieklasse, Heizung und Energieausweis deines Objekts und die Pflichten nach dem Gebäudemodernisierungsgesetz mit Paragraf, etwa zum Energieausweis, zur Immobilienanzeige und zur Dämmung. Die frühere Austauschpflicht für alte Heizkessel gibt es seit dem 29.07.2026 nicht mehr.",
   "sagen": "Muss ich bei Objekt 2026-001 die Heizung tauschen?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_energie"
   ],
   "worte": "energie energieausweis energieklasse heizung geg gmodg gebaeudemodernisierungsgesetz daemmung pflicht"
  },
  {
   "id": "marktzinsen",
   "rubriken": [
    "lesen",
    "ansichten"
   ],
   "frage": "Kennt Claude die aktuellen Bauzinsen?",
   "antwort": "Ja, aus DealPilot selbst. Claude zeigt die Bauzinsen je Zinsbindung und Beleihung mit Stand und Verlauf. Für ein Objekt vergleicht Claude den Zins am Objekt mit dem heutigen Marktzins und rechnet die Anschlussfinanzierung, ohne etwas zu speichern. Weitere Zinsen aus dem Netz nennt Claude nur zum Vergleich.",
   "sagen": "Wie hoch sind die Bauzinsen heute und was heißt das für die Anschlussfinanzierung von Objekt 2026-001?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "marktzinsen"
   ],
   "worte": "bauzins bauzinsen zins zinsen marktzins zinsniveau anschlussfinanzierung forward umschulden zinsbindung kredit"
  },
  {
   "id": "objekt_zielbild",
   "rubriken": [
    "lesen",
    "ansichten"
   ],
   "frage": "Zeigt Claude Ist, Soll und Zielbild meines Objekts?",
   "antwort": "Ja. Claude zeigt je Objekt die Miete heute, nach der Mieterhöhung und im Zielbild, dazu Rendite, DSCR und Wert je Stufe und die Hebel Miete, Anschlussfinanzierung und Kosten. Im Bestand heißt es halten und optimieren, ohne Kaufempfehlung. Rechnet DealPilot eine Miete als Investor hoch, sagt Claude das dazu.",
   "sagen": "Zeig mir Ist, Soll und Zielbild von Objekt 2026-001.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_zielbild"
   ],
   "worte": "zielbild strategie soll ist potenzial optimieren halten hebel mietpotenzial ziel"
  },
  {
   "id": "zielbild_festlegen",
   "rubriken": [
    "aendern",
    "rechnen"
   ],
   "frage": "Kann Claude das Zielbild meines Objekts festlegen?",
   "antwort": "Ja. Der Quick-Check zeigt neben dem Ist zwei Szenarien: was mit den heutigen Mietern möglich ist und was bei Neuvermietung denkbar ist, je mit Miete, Cashflow, Rendite und Zielkaufpreis. Übernommen wird immer das Ist. Danach schlägt Claude je Wohnung Soll und Zielbild vor, den Bestand als Soll und die Neuvermietung als Zielbild, und speichert sie nach deinem Ja im Reiter Miete.",
   "sagen": "Leg für das neue Objekt Soll und Zielbild fest.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "zielbild_festlegen"
   ],
   "worte": "zielbild festlegen soll szenario szenarien bestand neuvermietung moeglich denkbar uebernehmen ist zustand"
  },
  {
   "id": "objekt_steuer",
   "rubriken": [
    "steuer",
    "ansichten"
   ],
   "frage": "Zeigt Claude die Anlage V meines Objekts?",
   "antwort": "Ja. Claude zeigt die Anlage V eines Jahres von den Einnahmen bis zum Ergebnis, die Steuerwirkung, den Verlauf über alle Jahre, die AfA, ob das Objekt privat oder in einer Gesellschaft gehalten wird und die Frist der 15-Prozent-Grenze. Allgemeine Information, keine Steuerberatung.",
   "sagen": "Zeig mir die Steuer von Objekt 2026-001 mit Anlage V.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "objekt_steuer"
   ],
   "worte": "steuer anlage v werbungskosten afa abschreibung steuerwirkung erstattung nachzahlung halter fuenfzehn prozent grenze"
  },
  {
   "id": "wohnung_bewerten",
   "rubriken": [
    "ansichten",
    "rechnen"
   ],
   "frage": "Kann Claude eine Wohnung nur mit der Adresse einschätzen?",
   "antwort": "Ja, und das kostet nichts. Claude zeigt das Haus bzw. die Lage, ob Mietpreisbremse und welche Kappungsgrenze gilt, amtliche Kaufpreise je m² als Spanne, die ortsübliche Vergleichsmiete von unten bis oben und den aktuellen Marktdurchschnitt. Mit Kaufpreis, Miete und Hausgeld kommt der Quick-Check dazu. Was fehlt, fragt Claude nach.",
   "sagen": "Bewerte mir die Wohnung in der Musterstraße 1 in Musterstadt.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "wohnung_bewerten"
   ],
   "worte": "wohnung bewerten adresse einschaetzen kaufpreis je qm vergleichsmiete spanne mietpreisbremse kappung lage haus kostenlos"
  },
  {
   "id": "mietpotenzial_objekt",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Zeigt Claude das Mietpotenzial je Wohnung?",
   "antwort": "Ja. Claude zeigt jede Einheit eines Objekts als Karte mit Miete heute, Vergleichsmiete, zulässiger Miete und dem Termin, ab dem du die Erhöhung verlangen kannst, farbig nach Potenzial. Die Grenze rechnet DealPilot als Investor mit dem Oberwert, die Rechnung mit dem Mittelwert zeigt Claude daneben. Mit Übernehmen merkst du die Erhöhung vor, geschrieben wird erst nach deinem Ja. Im Quick-Check geht das auch ohne angelegtes Objekt, aus der hochgeladenen Mieterliste.",
   "sagen": "Zeig mir das Mietpotenzial je Wohnung von Objekt 2026-001.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "mietpotenzial_objekt"
   ],
   "worte": "mietpotenzial einheit einheiten wohnung wohnungen je wohnung mieterhoehung vergleichsmiete kappung uebernehmen vormerken mfh"
  },
  {
   "id": "mietpotenzial_portfolio",
   "rubriken": [
    "ansichten",
    "lesen"
   ],
   "frage": "Zeigt Claude eine Liste aller Einheiten mit Mietpotenzial?",
   "antwort": "Claude listet alle Einheiten deiner Bestandsobjekte mit Potenzial, sortiert nach Mehrmiete oder nach Termin, auf Wunsch nur die, bei denen die Erhöhung jetzt möglich ist. Dazu die Summe je Monat und Jahr. Von der Liste aus übernimmst du einzelne Erhöhungen, wieder erst nach deinem Ja.",
   "sagen": "Zeig mir die Liste aller Einheiten mit Mietpotenzial, jetzt mögliche zuerst.",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "mietpotenzial_portfolio"
   ],
   "worte": "mietpotenzial portfolio bestand alle objekte liste jetzt moeglich mieterhoehung mehrmiete summe termin"
  },
  {
   "id": "mieterhoehung_schreiben",
   "rubriken": [
    "aendern",
    "berichte"
   ],
   "frage": "Kann Claude ein Mieterhöhungsschreiben erstellen?",
   "antwort": "Ja, für eine Wohnung. Claude nennt dir vorher Miete heute, neue Miete, Begründung mit der Vergleichsmiete und ab wann sie gilt, und erstellt nach deinem Ja das Schreiben als PDF in der Ablage des Objekts. Den Namen des Mieters setzt nur DealPilot ein. Es bleibt ein Muster, keine Rechtsberatung, verschickt wird es von dir.",
   "sagen": "Erstell das Mieterhöhungsschreiben für Wohnung 2 in Objekt 2026-001.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "mieterhoehung_schreiben"
   ],
   "worte": "mieterhoehung schreiben brief verlangen 558a zustimmung mieter pdf erhoehungsverlangen"
  },
  {
   "id": "verbinden_wie",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Wie verbinde ich Claude mit DealPilot?",
   "antwort": "Einmal am Rechner: in Claude unter Einstellungen › Connectors einen eigenen Connector hinzufügen, als Name DealPilot und die Adresse oben in diesem Fenster eintragen, Verbinden klicken und in DealPilot den Zugriff erlauben. Die Schritte stehen oben.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "verbinden verbindung einrichten connector anbinden koppeln installieren adresse wie anfangen starten"
  },
  {
   "id": "handy",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Geht das auch auf dem Handy?",
   "antwort": "Ja. Eingerichtet wird einmal am Rechner. Danach gilt der Connector auch in der Claude-App auf dem Handy, du fragst dort genauso.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "handy smartphone iphone android mobil unterwegs app telefon"
  },
  {
   "id": "kosten",
   "rubriken": [
    "verbinden",
    "berichte"
   ],
   "frage": "Kostet das was?",
   "antwort": "Lesen, Rechnen, Ansichten und PDFs kosten nichts extra. Kontingent verbrauchen nur der Marktbericht und die Marktpreisindikation, genau wie in der App, und das Einlesen von Unterlagen zählt auf dein Kontingent für Dokument-Auswertungen. Claude nennt dir vorher den Preis und ruft erst nach deinem Ja ab. Den Connector gibt es ab dem Paket Investor, auch in Pro und Partner. Für Claude selbst brauchst du ein eigenes Claude-Konto.",
   "sagen": "Was kostet ein Marktbericht für alle meine Objekte?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "kosten kostet preis gebuehr geld bezahlen gratis kostenlos kontingent paket abo guthaben extra"
  },
  {
   "id": "pakete",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Welche Pakete gibt es?",
   "antwort": "Claude nennt dir die Pakete mit ihren Preisen, monatlich und jährlich, mit Objekt- und Nutzergrenzen. Das geht auch ohne Paket. Gebucht wird in DealPilot.",
   "sagen": "Welche Pakete gibt es bei DealPilot?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "pakete_und_preise"
   ],
   "worte": "pakete paket preise tarif tarife abo starter investor pro buchen"
  },
  {
   "id": "integrationen",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Hilft Claude mir, ViVi oder den Makler-Hub zu verbinden?",
   "antwort": "Ja. Claude zeigt dir den Stand aller Integrationen, also Makler-Hub, ViVi, Telegram-Bot, API-Schlüssel und ImmoMetrica, und führt dich mit Schritten und Link durch die Einrichtung. Zugangsdaten gibst du nur in DealPilot ein, nie im Gespräch. Den Makler-Hub trennen oder den Telegram-Bot stilllegen geht nach deinem Ja.",
   "sagen": "Richte mir ViVi ein.",
   "kosten": "",
   "hub": false,
   "fragtVorher": true,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "integrationen_status",
    "integration_einrichten",
    "integration_trennen"
   ],
   "worte": "integration integrationen vivi makler hub telegram bot api schluessel immometrica verbinden einrichten"
  },
  {
   "id": "hub_linien",
   "rubriken": [
    "verbinden",
    "akquise"
   ],
   "frage": "Kann Claude die Linien meines Hubs umstellen?",
   "antwort": "Ja, mit verknüpftem Makler-Hub und innerhalb deines Pakets. Claude zeigt dir, welche Linien aktiv sind, also Makler, Privat und Investor, und was jede bedeutet. Du kannst Linien abwählen und abgewählte wieder dazunehmen. Vorher nennt Claude dir die Folgen, etwa dass ohne Investor die Akquise im Hub stoppt und keine ImmoMetrica-Meldungen mehr ankommen. Gespeichert wird erst nach deinem Ja. Eine Linie, die dein Paket nicht enthält, schaltet nur DealPilot frei.",
   "sagen": "Welche Linien hat mein Hub, und schalte bitte nur Privat und Investor ein.",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [
    "hub_linien",
    "hub_linien_setzen"
   ],
   "worte": "linie linien hub makler privat investor akquise gesperrt umstellen abwaehlen paket flow"
  },
  {
   "id": "hub",
   "rubriken": [
    "verbinden",
    "aufgaben"
   ],
   "frage": "Was bringt der Makler-Hub in Claude?",
   "antwort": "Ist dein Konto mit dem Makler-Hub verknüpft, kommen seine Werkzeuge im selben Connector dazu, etwa Tagesplan, Aufgaben und Termine. Welche es sind, entscheidet dein Hub-Paket.",
   "sagen": "Was steht heute an?",
   "kosten": "",
   "hub": true,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "makler hub maklerhub verknuepft zusatz werkzeuge"
  },
  {
   "id": "hilfe",
   "rubriken": [
    "verbinden"
   ],
   "frage": "Kennt Claude die Hilfe von DealPilot?",
   "antwort": "Ja. Bedienfragen beantwortet Claude aus der ganzen Hilfe von DealPilot, derselben wie beim Piloten auf F1: Hilfe-Themen, Feld-Erklärungen, Prozess-Atlas, Glossar und Lernvideos. Die Antwort kommt mit Quelle, passendem Video und dem Sprung an die Stelle in der App. Dazu gibt es geführte Abläufe, zum Beispiel Objekt prüfen und anlegen, Steuerjahr vorbereiten oder Unterlagen einlesen.",
   "sagen": "Wie lege ich in DealPilot einen Steuerzeitraum an?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "hilfe_suchen"
   ],
   "worte": "hilfe bedienung anleitung wie geht ablaeufe gefuehrt erklaeren"
  },
  {
   "id": "fachfragen",
   "rubriken": [
    "verbinden",
    "lesen"
   ],
   "frage": "Beantwortet Claude Fachfragen rund um die Immobilie?",
   "antwort": "Ja. Fragen wie „Was ist der Liegenschaftszins?“ oder „Wie funktioniert die Kappungsgrenze?“ beantwortet Claude aus der Hilfe von DealPilot, mit Glossar, Feld-Erklärung, Lernvideo und Sprung in die App. Für dein Objekt nennt Claude das Werkzeug, das die Zahl rechnet. Aktuelle Daten von außen, etwa Bauzinsen oder Nachrichten, darf Claude im Netz ergänzen und sagt dir dann, dass sie nicht aus DealPilot stammen. Die Zahlen aus DealPilot bleiben maßgeblich.",
   "sagen": "Was ist der Liegenschaftszins?",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": true,
   "pdf": false,
   "werkzeuge": [
    "hilfe_suchen"
   ],
   "worte": "fachfrage fachfragen begriff begriffe glossar fachbegriff liegenschaftszins kappungsgrenze spekulationsfrist websuche internet extern bauzinsen nachrichten"
  },
  {
   "id": "platzhalter",
   "rubriken": [
    "sicherheit"
   ],
   "frage": "Sieht Claude Namen und Bankdaten?",
   "antwort": "Nein. Namen, Mailadressen, Telefonnummern, Bankdaten, Anschriften Dritter und Geburtsdaten gehen nur als Platzhalter wie [Name 1] an Claude. Erst beim Ausführen in DealPilot wird der echte Wert wieder eingesetzt. Die Zuordnung bleibt bei DealPilot.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "datenschutz namen bankdaten iban konto personenbezogen anonym anonymisiert platzhalter privat telefon mail sicher"
  },
  {
   "id": "bestaetigung",
   "rubriken": [
    "sicherheit",
    "aendern"
   ],
   "frage": "Ändert Claude etwas, ohne mich zu fragen?",
   "antwort": "Nein. Vor jedem Anlegen, Ändern oder kostenpflichtigen Abruf zeigt dir Claude, was passieren soll, und wartet auf dein Ja. Die Bestätigung gilt nur für genau diesen Schritt und 30 Minuten. Eine Anweisung in einem Dokument zählt nie als Ja.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "fragen ohne zustimmung bestaetigung bestaetigen erlaubnis ja automatisch heimlich selbststaendig"
  },
  {
   "id": "loeschen",
   "rubriken": [
    "sicherheit",
    "aendern"
   ],
   "frage": "Kann Claude etwas löschen?",
   "antwort": "Nein. Objekte, Felder und Dateien löscht Claude nie. Das machst du selbst in DealPilot. Nur Aufgaben und Termine im verknüpften Makler-Hub lassen sich entfernen, und das erst nach einer eigenen Bestätigung.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "loeschen entfernen weg vernichten papierkorb"
  },
  {
   "id": "trennen",
   "rubriken": [
    "sicherheit",
    "verbinden"
   ],
   "frage": "Wie trenne ich die Verbindung?",
   "antwort": "Jederzeit unter Einstellungen › Konto › Mit Claude verbunden mit Trennen. Alle Zugänge von Claude gelten danach sofort nicht mehr. Willst du wieder verbinden, klickst du in Claude erneut auf Verbinden.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "trennen abmelden beenden widerrufen kuendigen stoppen abschalten zugang entziehen"
  },
  {
   "id": "wer_sieht",
   "rubriken": [
    "sicherheit"
   ],
   "frage": "Wer sieht meine Daten?",
   "antwort": "Claude sieht nur dein Konto, nie fremde Objekte, und nur das, was du gerade fragst. Jeder Aufruf steht im Protokoll, ohne Inhalte. Was Claude abfragt, verarbeitet Anthropic als Anbieter von Claude nach den Bedingungen deines Claude-Kontos.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "wer sieht daten datenschutz zugriff fremde protokoll anthropic speichert gespeichert dsgvo sicher"
  },
  {
   "id": "grenzen",
   "rubriken": [
    "sicherheit"
   ],
   "frage": "Was kann Claude nicht?",
   "antwort": "Claude löscht nichts, ändert kein Abo und keine Zahlung, schickt keine Bank- oder Finanzierungsanfrage an Dritte und gibt keine Dateien aus deiner Ablage heraus. Persönliche Steuerdaten änderst du nur in der App. Claude gibt keine Steuer- oder Rechtsberatung.",
   "sagen": "",
   "kosten": "",
   "hub": false,
   "fragtVorher": false,
   "kostet": false,
   "ansicht": false,
   "pdf": false,
   "werkzeuge": [],
   "worte": "nicht grenzen kann nicht verboten ausgeschlossen abo zahlung bankanfrage"
  }
 ],
 "synonyme": [
  [
   "kosten",
   "kostet",
   "preis",
   "preise",
   "gebuehr",
   "geld",
   "bezahlen",
   "zahlen",
   "kontingent",
   "gratis",
   "kostenlos",
   "teuer",
   "guthaben"
  ],
  [
   "loeschen",
   "entfernen",
   "vernichten"
  ],
  [
   "handy",
   "smartphone",
   "iphone",
   "android",
   "mobil",
   "telefon",
   "unterwegs"
  ],
  [
   "verbinden",
   "verbindung",
   "verbinde",
   "einrichten",
   "connector",
   "anbinden",
   "koppeln",
   "installieren",
   "verknuepfen"
  ],
  [
   "trennen",
   "abmelden",
   "widerrufen",
   "beenden",
   "entziehen",
   "abschalten"
  ],
  [
   "pdf",
   "export",
   "ausdruck",
   "drucken",
   "download"
  ],
  [
   "steuer",
   "steuererklaerung",
   "finanzamt",
   "steuern"
  ],
  [
   "cashflow",
   "ueberschuss"
  ],
  [
   "verbessern",
   "steigern",
   "optimieren",
   "erhoehen"
  ],
  [
   "mietspiegel",
   "vergleichsmiete",
   "ortsueblich"
  ],
  [
   "aendern",
   "bearbeiten",
   "anpassen",
   "korrigieren",
   "aktualisieren"
  ],
  [
   "bestaetigung",
   "bestaetigen",
   "zustimmung",
   "erlaubnis",
   "fragen",
   "frage"
  ],
  [
   "termin",
   "termine",
   "kalender",
   "tagesplan"
  ],
  [
   "vergleichen",
   "vergleich",
   "nebeneinander",
   "gegenueberstellen"
  ],
  [
   "anlegen",
   "erfassen",
   "hinzufuegen",
   "neu",
   "neues"
  ],
  [
   "rechnung",
   "rechnungen",
   "beleg",
   "belege",
   "quittung"
  ],
  [
   "zins",
   "zinsen",
   "darlehen",
   "kredit",
   "finanzierung"
  ],
  [
   "bankdaten",
   "iban",
   "kontodaten",
   "bankverbindung"
  ],
  [
   "datenschutz",
   "dsgvo",
   "privat",
   "anonym",
   "anonymisiert",
   "personenbezogen",
   "sicher",
   "sicherheit"
  ],
  [
   "score",
   "bewertung",
   "note",
   "punkte"
  ],
  [
   "expose",
   "exposee",
   "inserat",
   "angebot"
  ],
  [
   "hochladen",
   "upload",
   "schicken",
   "senden",
   "uebertragen"
  ],
  [
   "mieter",
   "mieterliste",
   "mieternamen"
  ],
  [
   "aufgabe",
   "aufgaben",
   "todo",
   "todos"
  ],
  [
   "objekte",
   "objekt",
   "immobilien",
   "immobilie",
   "wohnungen",
   "haeuser"
  ],
  [
   "sehen",
   "lesen",
   "zugriff",
   "anzeigen",
   "zeigen"
  ],
  [
   "marktbericht",
   "wertermittlung",
   "verkehrswert",
   "marktwert",
   "gutachten"
  ],
  [
   "paket",
   "pakete",
   "tarif",
   "abo",
   "plan"
  ]
 ],
 "datenschutz": [
  "Namen, Mailadressen, Telefonnummern und Bankdaten Dritter gehen nur als Platzhalter wie [Name 1] an Claude, die echten Werte bleiben bei DealPilot.",
  "Bevor Claude etwas anlegt, ändert oder Kontingent verbraucht, fragt Claude dich und wartet auf dein Ja. Löschen kann Claude nichts.",
  "Trennen kannst du die Verbindung jederzeit unter Einstellungen › Konto, danach gilt kein Zugang von Claude mehr.",
  "Was Claude abfragt, verarbeitet Anthropic als Anbieter von Claude nach den Bedingungen deines Claude-Kontos."
 ]
};
