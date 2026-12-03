# v5920 · Belege führt ViVi · 03.12.2026

Auftrag Marcel 03.12.2026 („die ViVi-Punkte so umsetzen“). Ausgangslage gemessen: Die ViVi-API liest Belege nur
(`GET /receipts`, `GET /tax-overview` mit `line_details`). Belege anlegen oder Dateien hochladen geht nicht.

## Was gebaut ist

**Einstellung je Objekt** (Vorgabe AN bei verknüpften Objekten, ab Investor über die bestehende Plansperre)
- `backend/src/services/vivi/viviSteuer.js:89` `einstellungNormal` führt `belege_vivi: { <objekt-uuid>: false }` im
  Einstellungsspeicher `user_settings 'vivi_steuer'` (nur ausgeschaltete Objekte). `:101` `belegeFuehrtViVi`
  (Steuer-Einstellung „aus“ = nie). `:113` `belegListeAus` (Belegliste aus `/receipts`: Betrag, Datum, Absender,
  Rechnungsnummer, nur Ausgaben).
- `backend/src/services/vivi/viviDienst.js:537` `belegeFuehrungSetzen` (nur verknüpfte Objekte, schreibt nur die
  Einstellung, nie `objects.data`). Die Karte in den Einstellungen überschreibt die Liste nicht mehr.
  `:567` `steuerLesen` liest bei „ViVi führt“ je Jahr zusätzlich `GET /receipts` (eine Anfrage je Jahr) als
  `steuer.<jahr>.belege_liste`. `:609` `werte()` meldet `belege_fuehrung`.
- `backend/src/routes/vivi.js:140` `PUT /vivi/objekt/:id/belege-fuehrung { an }`.
- KI liest die Rechnungsnummer mit (`openaiService.js:4646`, Prompt WK, durchgereicht in `routes/ai.js`).

**Beleg-Import** (`frontend/js/beleg-import.js`)
- `:45` `_viviFuehrt`, `:1266` Weiche in `_applyWk`: führt ViVi, gibt es kein `dpWkUebernehmen`. `:1250`
  `_applyViVi` merkt je Beleg (Datei, Jahr) Betrag, Datum, Zahlungsdatum, Absender, Rechnungsnummer und Posten in
  `_dok_eingang.vivi_belege`, schreibt den Verlauf und legt die Datei wie bisher in die Ablage (Häkchen „Original
  aufbewahren“), die Datei-Kennung hängt danach am Beleg. Derselbe Beleg kommt nicht zweimal.
- `:820` Vorschau im Fenster zeigt die Abgleichsliste, der Knopf heißt „Zum Abgleich mit ViVi merken“, oben der
  Hinweis. Abrechnungen, Protokolle, Wirtschaftspläne, Mietverträge laufen unverändert über den Unterlagen-Weg.
- Hinweis auch im Einlese-Fenster „Belege, Unterlagen & Rechnungen einlesen“ (`object-actions.js:3093`).

**Abgleich je Steuerjahr** (`frontend/js/vivi-steuer-abgleich.js`, Kern ohne DOM, auch im Node-Prüfer)
- `:148` `belegeAbgleich`: Rechnungsnummer gleich und Betrag gleich, sonst Betrag gleich und Datum ±3 Tage (der
  nähere gewinnt, abweichende Rechnungsnummern nie gleich, Zahlungsdatum des Belegs zählt mit).
- `:178` `viviBelege` (Posten der Anlage V, angereichert aus der Belegliste, aufgeteilte Belege, Belege ohne Zeile),
  `:212` `dpBelege` (Abgleichsliste und schon gebuchte Belege, ViVi-Buchungen zählen nicht), `:229` `offeneTeile`,
  `:242` `belegeJahr`.
- `:552` `belegeHtml`: drei Gruppen „In DealPilot, fehlt in ViVi“ (Hinweis „In ViVi erfassen“, „Datei öffnen“, aus
  der Liste nehmen), „In ViVi, fehlt in DealPilot“ (übernehmen mit einem Klick über den vorhandenen Weg
  `uebernehmen` → `dpWkUebernehmen`, Sperren für erklärte und festgeschriebene Jahre wie bisher), „Gleich“. Schalter
  „Belege in DealPilot führen“ / „Belege von ViVi führen lassen“.
- Steht im Reiter ViVi der Pilot-Analyse (`vivi-reiter.js:197`) und unter Steuern › Belege je Jahr
  (`unterlagen-eingang.js:934`).
- Nichts doppelt: `:295` `jahrAbgleich` zählt bei „ViVi führt“ frühere Buchungen mit ±3 Tagen als erfasst. Die
  gemerkten Belege sind keine Buchungen, die Anlage V füllt nur ViVi.

**Einstellung aus:** alter Weg unverändert (Prüfer F11 bis F13).

## Nachweis

- `tools/vivi-belege-fuehrung-pruefen.mjs` 53 von 53 grün (A Abgleich, B ViVi-Seite, C DealPilot-Seite,
  D Steuerjahr, E Backend, F Browser-Nachbau mit den echten Dateien). Gegenproben: Weiche im Import entfernt → rot,
  Toleranz im Kern entfernt → rot.
- `vivi-pruefen` 406 grün (zwei Punkte angepasst: Steuerlauf mit und ohne Belegliste, neuer Anker der Gegenprobe
  `gleicherPosten`), `pauschale-belege-pruefen`, `steuerjahr-pruefen`, `unterlagen-steuer-pruefen`,
  `beleg-adresse-pruefen`, `vivi-copilot-pruefen`, `ki-deckel-pruefen`, `vorschau-pruefen`,
  `dealcheck-pauschale-pruefen` grün. `buster-ebenen-pruefen` sauber (fünf Buster auf v5920).
- Staging (Commit a353ee28b, `deploy-staging.ps1` brach wegen fremder ungespeicherter Dateien ab, Server-Schritte von
  Hand: `git pull --ff-only`, Backend neu gebaut). Im Browser gemessen: alle fünf Dateien mit `?v=v5920` geladen,
  `DpViviSteuer.VERSION = v5920`. Echte API: `werte()` eines verknüpften Objekts meldet `belege_fuehrung: true`
  (Vorgabe), Schalter aus → `false`, an → `true`, Endstand `belege_vivi: {}` wie vorher. Nicht verknüpftes Objekt
  404, ungültige Eingabe 400. Oberfläche mit einem nachgebauten ViVi-Stand (erfundene Belege) im echten Dokument:
  drei Gruppen, Knöpfe übernehmen, aus der Liste nehmen, Schalter. Beleg-Import-Fenster zeigt den Hinweis, Knopf
  „Zum Abgleich mit ViVi merken“. Danach alles zurückgesetzt, Tab geschlossen. In ViVi nichts angelegt oder gelöscht.

## Offen

- **Kein echter Lauf mit ViVi-Belegen.** Auf Staging führen die verknüpften Objekte für 2026 nur Summenzeilen (Miete,
  NK, Zinsen), keine Belegzeilen und noch keine Belegliste (`belege_liste` kommt erst mit dem nächsten Abgleich je
  Objekt). Ein eigenes Testobjekt habe ich nicht verknüpft: dafür hätte ich in ViVi ein Objekt anlegen oder ein schon
  verknüpftes ViVi-Objekt doppelt zuordnen müssen. Abnahmepunkt: an einem verknüpften Objekt mit Belegen
  „Mit ViVi abgleichen“, eine Rechnung einlesen, die drei Gruppen ansehen.
- Gemerkte Belege bleiben in der Abgleichsliste, wenn der Schalter später auf DealPilot geht. Sie werden dann nicht
  nachträglich in die Steuerjahre gebucht (bei Bedarf neu einlesen).
- Hausgeldabrechnungen über den Unterlagen-Weg buchen weiter Gesamtzahlen in die Anlage V, auch wenn ViVi dieselben
  Hausgeldzahlungen als Belege führt. Das war schon vor v5920 so und ist hier nicht geändert.
- `/receipts` liest nur die erste Seite (100 Belege je Jahr), mehr wird als „gekürzt“ gemerkt.

# Nachtrag v5920a · Hausgeld nur aus ViVi · 03.12.2026

Marcel: „Hausgeld dann nur aus ViVi, aber im Objekt-Cockpit, falls wir einen Wirtschaftsplan hochgeladen haben und es
Abweichungen gibt, angeben. Ich meine, das machen wir eh schon.“ Commit `7786739bc`.

## Befund Cockpit (gab es das schon?)

Teilweise. Der Jahresabgleich (erster Unterreiter der Pilot-Analyse bzw. des Objekt-Cockpits, `jahresabgleich.js`,
Schritt Haus) verglich seit v3993 (F22) den Wirtschaftsplan mit dem Ist und meldete ab 10 % „Abrechnung x % über dem
Wirtschaftsplan“. Ist war die Abrechnung, ViVi nur, wenn keine Abrechnung vorlag (v4100, `hausMitViviRein`). Damit
1. verglich ein ViVi-geführtes Objekt mit Abrechnung nie gegen ViVi, und 2. hieß der Satz auch bei Ist laut ViVi
„Abrechnung …“. Der Hausverlauf („Haus ansehen“) zeigt Plan und Abrechnung je Jahr ohne ViVi, unverändert.

## Änderungen

- `frontend/js/dokument-import.js:365` `hausgeldNurViVi()` (= `DpViviSteuer.belegeFuehrt()`), `:370`
  `steuerVorschlaegeWirksam()`: bei „ViVi führt“ keine Steuerzahlen aus Wirtschaftsplan/Abrechnung (Hausverwaltung,
  nicht umlagefähige Kosten, Erhaltung aus Rücklagen-Entnahmen). `steuerVorschlaege` bleibt rein, die Vorschläge
  bleiben am gemerkten Dokument (schaltet man auf DealPilot zurück, bietet der Jahresabschluss sie wieder an).
  Felder hg_ul, hg_nul, weg_r, hg_pos (Bewirtschaftung), Hausverlauf und WEG-Teil bekommen die Zahlen wie bisher.
- `frontend/js/object-actions.js:2364` Übernahme nimmt `steuerVorschlaegeWirksam`, einmal der Hinweis
  (`DokumentImport.hgViviHinweis`) in der Übernahmeliste.
- `frontend/js/jahresabschluss.js:165` `unterlagenOffen` bietet bei „ViVi führt“ keine Steuerbeträge aus Unterlagen an
  (Sonderumlagen bleiben). `:149` Zeile Plan gegen ViVi im Schritt „Haus & Belege“.
- `frontend/js/jahresabgleich.js:128` `hausMitViviRein(h, hgVivi, fest, viviFuehrt)`: bei „ViVi führt“ zählt das
  Hausgeld laut ViVi auch neben einer Abrechnung, die Abrechnung bleibt als `hg_abr_j` daneben („nur zur
  Information“). Festgeschriebener Haus-Schritt bleibt. `:137` `hgPlanVergleichRein`: Ist laut ViVi → „Hausgeld laut
  Wirtschaftsplan X €, laut ViVi Y €, Abweichung Z € (p %)“, **nur wenn beide Werte da sind und die Abweichung über
  5 % UND über 50 € im Jahr liegt**. Ist laut Abrechnung: wie bisher ab 10 %. `:839` im Schritt Haus.
- `frontend/js/vivi-steuer-abgleich.js:475` Hinweis im Einlese-Fenster (ohne Gedankenstrich und Semikolon), VERSION v5920a.
- Buster `index.html` auf v5920a: dokument-import, vivi-steuer-abgleich, jahresabgleich, jahresabschluss, object-actions.

## Nachweis

- `tools/vivi-belege-fuehrung-pruefen.mjs` Abschnitt H (16 Punkte, echte Dateien dokument-import, jahresabgleich,
  jahresabschluss): 69 von 69 grün. H1 ViVi führt keine Steuerbuchung, H5/H6 nicht ViVi-geführt wie bisher, H7 bis
  H14 Cockpit-Zeile, Schwellen, nur ein Wert, festgeschrieben. Gegenproben: Weiche in `steuerVorschlaegeWirksam`
  entfernt → H1/H15 rot, ViVi-Vorrang in `hausMitViviRein` entfernt → 2 rot.
- `pauschale-belege-pruefen` 24, `steuerjahr-pruefen` 43, `unterlagen-steuer-pruefen` 53, `sonderumlage-pruefen` 30,
  `vivi-pruefen` 406, `jahresabgleich-pruefen` 179, `hausverlauf-pruefen` 25 grün. `buster-ebenen-pruefen` sauber.
- Staging: `git pull --ff-only` auf 7786739bc (nur Frontend, kein Rebuild). Im Browser (eigener Tab, geschlossen):
  alle fünf Dateien mit `?v=v5920a`, `DpViviSteuer.VERSION = v5920a`. Mit nachgebautem ViVi-Stand an einem erfundenen
  Objektschlüssel (nichts geöffnet, nichts gespeichert, Schlüssel danach zurück): ViVi führt → Abrechnung 2 Vorschläge
  roh, 0 wirksam, Hinweis im Fenster. Schalter aus → 2 wirksam, kein Hinweis. Cockpit-Zeile „Hausgeld laut
  Wirtschaftsplan 3.000 €, laut ViVi 3.240 €, Abweichung +240 € (8 %)“. In ViVi nichts angelegt oder gelöscht.

## Offen

- Kein echter Lauf an einem verknüpften Objekt mit ViVi-Hausgeldbelegen und hochgeladenem Wirtschaftsplan (gleicher
  Grund wie oben). Abnahmepunkt: Objekt mit „Belege führt ViVi“, Abrechnung einlesen (keine Steuerzeilen, Hinweis),
  Jahresabgleich Schritt Haus zeigt Plan gegen ViVi.
- Sonderumlagen aus Unterlagen laufen weiter in die Liste im Reiter Bewirtschaftung, steuerlich nur auf Klick
  („Jahr der Verwendung“). Nicht geändert, weil ViVi die Verwendung durch die Gemeinschaft nicht kennt.
- Das Hausgeld je Jahr aus ViVi erkennt `hgViviRein` am Text der Posten (wie v4100). Heißt ein Posten in ViVi anders,
  fehlt ViVi als Ist, dann gilt wieder die Abrechnung.
