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
