# v6050 · Steckbrief im Stil des Investment-Case-PDFs, Gesamtbewertung, Marktberichte im Connector

Stand 04.12.2026. Marcels Rückmeldung vom Test auf Prod (dort lief v5970 ohne v6030): „Beim Steckbrief steht oben ‚Deal Score nicht
gerechnet‘ … Investor-Deal-Score in die beiden Kategorien aufteilen, aber weiter alle Werte anzeigen … professioneller … mit einer
Gesamtbewertung … Marktberichte abrufen … mit Auszügen, Bildern, Statistiken, Verläufen.“

## 1 · „Deal Score nicht gerechnet“ und der Investor Deal Score

- v6030 zeigt im Paket mit Plan-Merkmal `deal_score_v2` nur den Investor Deal Score in zwei Teilen (Investment, Finanzierung).
- **Neu gefunden:** `telegramDialogService.scoreLesen` las einen LEEREN `_dealpilot_score` (null) über `Number(null)` als **0** („Kritisch“).
  Behoben (`telegramDialogService.js:243`, erst auf Abwesenheit prüfen). Gilt auch für Bot und `objekt_lesen`.
- **Neu:** Ist der Investor Deal Score gerechnet und kein DealPilot-Score gespeichert, zeigt der Connector den Investor Deal Score auch ohne
  Plan-Merkmal (`visuell.js:188`). So steht „nicht gerechnet“ in keinem Fall mehr neben einem vorhandenen Investor-Score, auch nicht als
  Kopf-Ring. Im Vergleich entscheidet das je Objekt (`score_anzeige` „gemischt“).
- **Alle Kennzahlen je Gruppe** mit Wert, Gewicht und Punkten (`visuell.js` `zweiTeile`, `kz`): auch Kennzahlen mit gespeichertem Wert, die nicht
  in den Score eingehen (`gewertet: false`, ohne Punkte, „nicht gewertet“ in der Ansicht). Ansicht: Spalte Gewicht, Anteil der Gruppe am Teil.
  Geprüft: Zahl der Kennzahlen je Gruppe == `DealScore2._zweiScores` der App.

## 2 · Steckbrief professioneller (`ui/auswertung.html:315` `steckbrief`, Text-Rückfall `visuell.js` `_gesamtMd`)

Kopf in Obsidian mit Titelbild (nur über `_meta`), Eyebrow, Adresse, Objektart, Fläche, Einheiten, Baujahr, Kaufpreis groß in JetBrains Mono,
Score-Ringe rechts. Darunter nummerierte Abschnitte wie im PDF: 01 Gesamtbewertung, 02 Kennzahlen (KPI-Kacheln mit Goldkante oben),
03 Miete und Finanzierung, 04 Investor Deal Score, 05 Marktberichte, 06 Dokumente. Hell und dunkel, 390 px ohne waagrechtes Scrollen.

**Gesamtbewertung** (`visuell.js:233` `gesamtbewertung`), nur aus Gespeichertem, nichts formuliert:
- Score und Stufe: der angezeigte Score (Stufe aus `score-tiers.js`).
- Empfehlung: die des Investor-Kerns (`_zweiScores`, wie Seitenleiste und PDF), sonst die gespeicherte Empfehlung der Pilot-Analyse.
  Keine live gerechnete Heuristik.
- Stärken und Risiken (bis 5): Pilot-Analyse (mit Stand aus ihrem Stempel `_fuer.stand`), sonst die Kennzahlen des Investor Deal Scores
  ab 75 bzw. bis 50 Punkte (`positives`/`negatives` des Kerns), Quelle steht darunter.
- Nächste Schritte: `portfolio_todos` (gespeicherte Daten).
- Fehlt alles: kein Abschnitt (`null`).
- **Bestand:** keine Kaufempfehlung, kein Zielpreis (auch nicht im Score-Block und im Objekt-Cockpit, das den Score-Block übernimmt),
  stattdessen Ist, Soll, Zielbild und Soll/Ist seit Ankauf (`soll_ist_lesen`) und die offenen Punkte.

## 3 · Marktberichte im Steckbrief

`mcp/marktbericht.js:278` `fuerObjekt`: die Berichte des Objekts über `/marktbericht/objects/history`, je Bericht `/reports/one`
(`telegramMarktService.js:311` `bericht`, neu, kostet nichts, Proxy bindet den Nutzer). Bis 6 neueste mit Stufe, Stichtag, Ergebnis
(„Verkehrswert“, „Marktpreisindikation“ oder „Wertindikation aus dem …“ nach der Regel des Profi-Berichts, `verfahren`/`ergebnis` Z. 72/100),
Spanne, Belastbarkeit bzw. Aussagekraft, Kernaussage aus dem Text. Je Karte „Anzeigen“ (`marktbericht_anzeigen`) und „Als PDF“
(`pdf_erstellen` art marktbericht mit `report_id`, `mcpWerkzeuge.js:230`; nur Berichte dieses Objekts, ohne `report_id` wie bisher der neueste
Stufe 3). Ohne Bericht: Hinweis und Knopf „Preis anzeigen“ (`marktbericht_preis`, zeigt die drei Stufen mit Inhalt und Satz zum Kontingent).

## 4 · Neues Werkzeug `marktbericht_anzeigen` {id, report_id?} (`mcp/marktbericht.js:296`, Ansicht `ui/auswertung.html:380`)

Lesen, keine Kosten. Kopf (Stufe, Stichtag, Bericht), Kacheln (Ergebnis, Spanne der Verfahren, Kaufpreis mit Abweichung, Bodenrichtwert,
Belastbarkeit, Liegenschaftszins), Verfahren als Balken mit führendem Verfahren und Grund, Marktpreisindikation als Band mit Kaufpreis,
Mieten (Ist, im Ertragswert, Vergleichsmiete, Band, Angebotsmieten, Zensus) als Tabelle und Säulen, Markt (Quartile, Preis- und
Mietentwicklung, Vermarktungsdauer, Bevölkerung), Verläufe Kaufpreis und Miete je Jahr als Linien, Lage (Teilnoten, Bewertung), Region,
Auszüge aus dem KI-Text (Abschnitt A, Anfang von B bis D), Angaben zum Prüfen, Quellen wie im Profi-PDF. Zahlen wörtlich aus dem Payload,
gerechnet wird nur € je m² (wie der Profi-Bericht).
Nach außen keine Anbieternamen (`ohneAnbieter`), Pflichtnennung „© by RealEstatePilot“ nur im Quellenblock, Kundentext ohne „–“ und „;“
(`satz`, dieselbe Regel wie Profi v3219). Schwärzung über `mcpSchwaerzen` wie jedes Werkzeug. **Bilder:** Karten liegen nicht im
gespeicherten Bericht (der Profi-Bericht holt sie beim Drucken), gezeigt wird nur das Titelbild des Objekts über `_meta`; der Bericht sagt das.
Beschreibung mit „Wann nehmen / Wann nicht“.

## 5 · Befunde aus Marcels Staging-Test (Objekt 2026-1007, Am Markt 9), gegen die App geprüft

| # | Befund | Ursache | Ergebnis |
|---|---|---|---|
| 1 | Ist-Miete 6,27 gegen 5,93 €/m² | Steckbrief rechnete (Nettokaltmiete + Zusatzmiete 40 €) / 118 m², `mietspiegel` und Reiter Miete nur die Wohnungsmiete 700 / 118 | **behoben**: 5,93 €/m², Zusatzmiete getrennt (`visuell.js:347`). Auf Staging nachgemessen |
| 2 | 8,61 €/m² als „Vergleichsmiete“ | `ds2_marktmiete` ist die Angebotsmiete des Investor Deal Scores | **behoben**: heißt „Angebotsmiete (Markt)“, daneben die ortsübliche Vergleichsmiete aus derselben Rechnung wie `mietspiegel` (Am Markt 9: 6,06 €/m², 5,29 bis 6,85, DealPilot-Näherung Stufe N) |
| 3 | DSCR 1,16 gegen 1,35 im Chancen-Text | Text der Pilot-Analyse vom 28.10.2026, Kennzahl von heute | **behoben**: Stand der Analyse steht bei Stärken, Risiken und Fazit, mit dem Satz, dass Zahlen im Text zu diesem Stand gelten |
| 4 | Ampel Bruttorendite gelb, `am_ziel: true` | `am_ziel` heißt in `qc-heuristik.js` „an der Zielrendite der Lageklasse gemessen“, nicht „erreicht“ | **behoben** in der Ausgabe: `am_ziel` entfällt, `gemessen_an` sagt woran (v6060 ergänzt `ziel_erreicht`, bleibt erhalten) |
| 5 | Cashflow nach Steuer = vor Steuer (1.080 €) | Steckbrief liest richtig `_kpis_cf_ns`, die App hat am Objekt 1.080 gespeichert (`_kpis_cf_vs` und `_kpis_cf_ns` gleich, in allen fünf Kopien des Objekts auf Staging) | **App-Befund**, nicht geändert. Vermutlich Steuergrundlagen beim Speichern nicht geladen (vgl. `steuerjahr-pruefen`, `_kpis_cf_ns` bleibt bei vorläufiger Steuer stehen). In der App prüfen |
| 6 | „Stand“ von Chancen und Risiken leer | `pilot_analyse_lesen` gibt das Änderungsdatum des Objekts aus `objektKontext`, das dort fehlt | **behoben** im Steckbrief: Stand aus dem Stempel der Analyse (`_fuer.stand`, 28.10.2026) |
| 7 | „Kaufen“/„Verhandeln“ und Zielpreis bei Objekt im Bestand | Score-Block zeigte die Ankaufsempfehlung auch im Bestand | **behoben**: im Bestand keine Kaufempfehlung und kein Zielpreis, Ist/Soll, Potenzial, offene Punkte (Pilot-Empfehlung mit „Kauf“ oder „Verhandel“ entfällt ebenfalls) |
| 8 | „steht nicht in der — Landesliste“ | Text der Mietpreisbremse in `frontend/js/mietpotenzial-kern.js` (App-Kern) und gleich gespiegelt in `marktbericht/backend/src/lib/kappung.js`: `voKurz()` ergibt für Länder ohne Verordnung (Sachsen-Anhalt: `verordnung: null`) einen leeren Namen, dazu der Gedankenstrich | **App-Befund**, nicht geändert (Kern und Spiegel, `mietrecht-spiegel-pruefen` vergleicht die Texte). Vorschlag: ohne Verordnungsnamen „die Gemeinde steht in keiner Landesverordnung“ und „. Landesliste unsicher, bitte prüfen.“ in beiden Dateien gleich |

## 6 · Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `mcp-visuell-pruefen` (neu A3, 33 Punkte) | 89 grün, `--live` Staging 116 grün |
| `mcp-werkzeuge-pruefen`, `mcp-bestaetigung-pruefen`, `mcp-pruefen`, `mcp-jahresabschluss-pruefen`, `mcp-schwaerzen-pruefen`, `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mcp-vorschlaege-pruefen` | grün |
| `score-ketten-pruefen` (216), `zwei-scores-pruefen`, `vorschau-pruefen`, `ki-deckel-pruefen` | grün |

A3 prüft: kein „nicht gerechnet“ bei Investor (auch ohne Plan-Merkmal), alle Kennzahlen je Gruppe mit Gewicht, Gesamtbewertung nur aus
Gespeichertem (ohne Daten kein Abschnitt), Bestand ohne Kaufempfehlung, Marktbericht-Abschnitt mit Werten == Payload, `marktbericht_anzeigen`
Verfahren, Spanne, Bodenwert, Zins, Verläufe, Vermarktungsdauer, Region, Mieten == Payload (erfundener Bericht im Aufbau von Bericht 693),
keine Anbieternamen, Pflichtnennung nur in den Quellen, Schwärzung (Name, Telefon) in den Auszügen, kein „–“ und „;“, fremde `report_id`
abgewiesen, ohne Bericht Weg zu `marktbericht_preis`, `pdf_erstellen` mit `report_id`. Live: Testkonto über OAuth, fremder Bericht nicht lesbar.

Bildschirmfotos (lokal gerendert, erfundene Daten, Titelbild aus der Landing): `Dateien/MCP/v6050/steckbrief-investor-*.png`,
`steckbrief-bestand-*.png`, `steckbrief-ohne-bericht-*.png`, `marktbericht-*.png`, je 1280, 390 und dunkel 1280.

## 7 · Ausrollen

**Staging** (Zweig staging, git pull --ff-only, Backend neu gebaut): `10179ea30` v6050, `9128d5856` v6050a. Live-Prüfer 116 grün, Am Markt 9 nachgemessen (Ist-Miete 5,93 €/m², Vergleichsmiete 6,06 €/m², Stand der Pilot-Analyse 28.10.2026).

**Prod** (04.12.2026, stehende Freigabe): eigene Arbeitskopie auf origin/main (dort schon v6040, v6040a), Cherry-Pick von v6030 (`abd759e4f`, `0701c6683`) und v6050 (`10179ea30`, `9128d5856`), dazu `6a5a54062` v6050b (Serverkennung 6050). NICHT dabei: qc-score-1, start-wahl-1, v6060, v6070. Nur Backend und Prüfer, kein Frontend. Prüfer in der Arbeitskopie grün (visuell 89, werkzeuge 83, bestaetigung 64, mcp 152, jahresabschluss 49, schwaerzen 69, mietspiegel 21, dokumente 71, integrationen 77, zwei-scores, score-ketten 216, rechenkerne-spiegeln, vorschau, ki-deckel).

Sicherungen vorher angesehen: `/root/backups/haupt-20261204-0718-v6050.sql.gz` (7,4 MB) und `/root/backups/mb-20261204-0718-v6050.sql.gz` (32 MB), Kopf je ein PostgreSQL-Dump. main = `6a5a54062`, `docker compose -f docker-compose.prod.yml up -d --build backend`: Migration 143 angewendet (schema_migrations 143), Container healthy, /health 200, /mcp ohne Token 401, Ansicht auswertung-v6050 im Container.

Hinweis für den nächsten rollout-prod: SERVER_VERSION steht auf main bei 6050, auf staging bei 6070, beim Zusammenführen die höhere nehmen.

## 8 · Offen

1. Abnahme in Claude mit echtem Bericht (Am Markt 9 hat auf Staging keinen Bericht im Konto dieses Objekts).
2. App-Befunde 5 und 8 (oben).
3. Kartenbilder im Connector gibt es erst, wenn der Bericht sie speichert.

## 9 · v6050c · Marcels zweite Rückmeldung (Steckbrief im echten Claude)

„Wäre geil, wenn wir außer der Bewertung mitnehmen, wie sie sich zusammensetzt, auch die Finanzierung … breiter darstellen, beim Investment-Score muss man
seitlich scrollen … aus dem Objekt-Cockpit ein paar Sachen … Ankauf heute, Mieteinnahmen, Zielerreichung, Potenzial und Exit … Auswertungen zu Haus und
Unterlagen, zu Wert und Lage, mit den Steuern, und einen geführten Jahresabgleich.“ (Name v6050c, weil v6050b auf main schon die Serverkennung ist.)

| Punkt | Umsetzung |
|---|---|
| Breite | Ansicht nutzt die volle Breite des Hosts (`.w` ohne max-width), Raster `auto-fit minmax(440px)`, KPI-Kacheln `auto-fill`. Schmale Karten (Container-Query ≤ 470 px) blenden die Balkenspalte aus und lassen Zahlen umbrechen. Gemessen im Rahmen 1200, 800, 600 und 390 px: **kein Element breiter als sein Rahmen** (alle fünf Ansichten, Messung im Render-Skript: scrollWidth gegen clientWidth) |
| Zusammensetzung | Abschnitt „Zusammensetzung der Bewertung“ (`ui/auswertung.html` `zusammensetzung`): Gesamtwertung als Leiste Investment gegen Finanzierung mit Anteil und Punkten, je Teil die Gewichte der Gruppen als Leiste und die Punkte je Gruppe als Balken. DealPilot-Score: Gewicht und Punkte je Teilscore. Nur Werte aus `zweiTeile` bzw. dem Kern |
| Finanzierung | Abschnitt „Finanzierung“ (`finanzHtml`): Darlehen, Eigenkapital, Zins, Tilgung, Kapitaldienst im Jahr, Zinsbindung bis (Jahre), Restschuld Ende Bindung, DSCR, LTV (gespeichert). Restschuld am Jahresende Plan gegen Ist aus `jahr.planGegenIst` (derselbe Hebel wie `objekt_cockpit`), Tilgung bis Ende Bindung |
| Cockpit-Teile im Bestand | Soll und Ist seit Ankauf (`soll_ist_lesen`) und offene Punkte in der Gesamtbewertung, Abschnitt „Bestand: Plan gegen Ist“ mit Kaltmiete Plan gegen Ist je Jahr und Hausgeld (`jahr.hausgeld`, jetzt exportiert). Nicht neu gebaut |
| Kennzahlen je Stufe | `visuell.js` `stufenTabelle`: Spalten Ankauf (`_ankauf.kurz`, Datum `_ankauf.am`), Heute bzw. Bestand, Mieterhöhung (Jahr), Zielbild (Jahr) aus `_potenzial.zusammenfassung.stufen` mit Stand. Zeilen Kaltmiete Monat und Jahr, Bruttorendite, DSCR, Cashflow nach Steuer, LTV, Ertragswert, Marktpreisindikation, Maßnahmen, Investor Deal Score (nur im Investor-Paket). Potenzial: Wert mit Neuvermietung und Barwert der Mehrmiete mit Annahmen. Exit und Potenzialtext aus der gespeicherten Pilot-Analyse (`exit_strategien`, `potenzial_text`) mit Stand. **Die Prozentzahl der Zielerreichung ist nicht gespeichert** (rechnet `jahresstaende.js` im Browser), sie steht deshalb nicht da, ein Satz sagt das |
| Auswertungen | Abschnitt „Auswertungen“ als Knöpfe: Haus & Unterlagen (Nachricht in den Chat, Claude ruft `objekt_unterlagen`), Wert & Lage (`marktbericht_anzeigen`, ohne Bericht `marktbericht_preis`), Steuern (`steuer_verlauf`), im Bestand Jahresabgleich (`jahresabgleich_gefuehrt`) und Objekt-Cockpit |
| Geführter Jahresabgleich | `jahresabschluss` zeigte die fünf Schritte nur auf einmal. Neu `jahresabgleich_gefuehrt` {id, jahr?, schritt?, antworten?} (`services/mcp/jahresabgleich.js`): je Schritt Frage, gespeicherte Werte, Felder. Speichert nur in dieselben Felder wie das Jahresbuch der App (`_jahre[J].nkm_j`, `leer_monate`, `rs_ist`, `steuer_status`, `geaendert_am`), Komma als Dezimal wie die Eingabe, Sperren wie `feldGesperrtRein`, nur vergangene Jahre, erst nach Rückfrage mit alt und neu (Einmal-Token, `bestaetigung.js` VORSCHAU 'fn'). Ein Aufruf ohne antworten liest nur (Kennzeichen `nur_lesen`, `mcpWerkzeuge.aufrufen` gibt ihn ohne Rückfrage zurück). Wert bleibt in der App (mit Marktbericht), Festschreiben über `jahresabschluss_festschreiben` |
| E4 (für v6100) | **mitgemacht:** Datum des Potenzial-Stands steht am Abschnitt „Miete, Zielbild und Exit“ und je Spalte der Stufen-Tabelle. Die heute zulässige Bestandsmiete (`zulaessige_miete`: €/m², € im Monat, Höchstwert, Rechtsstand, Datum heute) kommt aus derselben Rechnung wie `mietspiegel` (potenzielle_miete) und steht als Kachel „Zulässig heute“. v6100 kann E4 auslassen |

Prüfer: `mcp-visuell-pruefen` 95 (neu A4: Stufen == `_potenzial`, keine erfundene Zielerreichung, Finanzierung, Auswertungen, Breite), `mcp-jahresabschluss-pruefen` 59 (neu: geführter Abgleich liest ohne Rückfrage, Rückfrage alt/neu, nach dem Ja genau `nkm_j` und `leer_monate`, ungültige Antwort, laufendes Jahr, festgeschriebenes Jahr gesperrt), `mcp-bestaetigung-pruefen` 65, `mcp-werkzeuge-pruefen` 83, `mcp-pruefen` 152, übrige grün.
Bildschirmfotos neu: `Dateien/MCP/v6050/*-1200.png`, `-800.png`, `-600.png`, `-390.png`, `-dunkel-1200.png` (Steckbrief Investor, Bestand, ohne Bericht, Marktbericht, Jahresabgleich).

## 10 · Rollout v6050c

- **Staging:** `d246c3e2d`, Backend neu gebaut, Live-Prüfer `mcp-visuell` 122 grün, `mcp-jahresabschluss` 83 grün. Am Markt 9 lesend nachgemessen: Kennzahlen je Stufe Ankauf (10.10.2026), Heute und Mieterhöhung 2027 (Stand 03.11.2026), DSCR Ankauf 1,35 gegen heute 1,16 (erklärt Befund 3: der Text der Pilot-Analyse nennt den Ankaufsstand), heute zulässig 6,06 €/m² (715,08 € im Monat). Auffällig, nicht geändert: die Soll-Miete 840 € (Stand 03.11.2026) liegt über der heute zulässigen Miete, genau dafür steht jetzt das Datum daneben.
- **Prod:** Cherry-Pick als `4c980c35c` auf main (über `6a5a54062`), nur Backend, Prüfer grün. Sicherungen vorher angesehen: `/root/backups/haupt-20261204-0735-v6050c.sql.gz` (7,4 MB), `/root/backups/mb-20261204-0735-v6050c.sql.gz` (32 MB). Container healthy, /health 200, /mcp ohne Token 401, Ansicht auswertung-v6050c und jahresabgleich.js im Container. Keine Migration.
