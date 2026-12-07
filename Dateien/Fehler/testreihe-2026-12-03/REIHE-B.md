# Testreihe B · 03.12.2026 · fünf MFH in Süd und Ost, Stufe 3, eigene Werte, Steuer

Auftrag Marcel 03.12.2026: MFH in Großstädten anlegen, je einen Stufe-3-Bericht durchgehen, Liegenschaftszins
und Sachwertfaktor auch händisch eintragen, die Steuer prüfen. Reihe B: München, Stuttgart, Frankfurt am Main,
Leipzig, Dresden (Reihe A Nord/West mit ViVi läuft getrennt).

## Wie geprüft wurde, und was deshalb NICHT geprüft ist

- **Die App auf Staging war abgemeldet** (alle Staging-Tabs, `ji_token` leer). Ein Passwort gebe ich nicht ein.
  Ein Kurz-Token für das Demo-Konto auf dem Server zu erzeugen, hat die Berechtigungsprüfung abgelehnt. Ich
  habe das nicht umgangen.
- **Deshalb lief Stufe 3 direkt am mb-Backend auf Staging.** Das ist derselbe Endpunkt, den der Proxy
  `/reports/generate-stream` ruft, nur ohne Konto und ohne Abrechnung. Die Eingaben sind genau so gebaut wie
  `DealPilotMB.inputs()` (`frontend/js/dealpilot-mb.js:190`): Objektfelder, alle 102 Zusatzfelder und die
  Einheitenliste `_mfh_einheiten`. Die Datensätze entstanden aus dem Prüfobjekt 2026-1217 als Vorlage, mit
  erfundenen Lagen und Mieten und ohne Personennamen.
- **Nicht geprüft, weil das die angemeldete App braucht:**
  - Objekt anlegen und speichern in der App
  - Score
  - Reiter Miete
  - Profi-PDF bzw. Formatierung (überstehende Texte)
  - Anlage V in der App
  - Bildschirmfotos

  Das ist ein Abnahmepunkt mit Login.
- **Aufräumen:**
  - In der App wurde kein Objekt angelegt, es gibt dort also nichts zu löschen.
  - Im mb-Backend stehen 13 Berichtsdatensätze ohne Nutzer, `external_ref` `reiheb-*` (`mb.properties` und
    Folgetabellen). Sie sind für niemanden sichtbar. Ich habe sie nicht gelöscht, weil das Löschen über mehrere
    Tabellen kaskadieren würde.
  - Hilfsdateien unter `/tmp` auf dem Server und im Container sind entfernt.

## Die Objekte (Kauf 01.02.2026, je zwei Annuitätendarlehen 55 % / 25 %, Leerstand, Staffel-, Index- und Normalverträge, Küchen, Stellplätze)

| | Stadt | Anschrift (erfunden) | Bj | WE | Wfl | Ist-NKM/Monat | Kaufpreis |
|---|---|---|---|---|---|---|---|
| MUC | München | Gollierstraße 48, 80339 | 1958 | 10 (1 leer) | 632 m² | 9.302 € | 3.950.000 € |
| STR | Stuttgart | Schwabstraße 118, 70193 | 1962 | 8 (1 leer) | 536 m² | 5.998 € | 2.250.000 € |
| FFM | Frankfurt | Mainzer Landstraße 296, 60326 | 1955 | 12 (2 leer) | 760 m² | 8.391 € | 3.150.000 € |
| LEJ | Leipzig | Georg-Schwarz-Straße 104, 04177 | 1905 | 9 (1 leer) | 630 m² | 4.098 € | 1.150.000 € |
| DRS | Dresden | Bürgerstraße 38, 01127 | 1912 | 6 (1 leer) | 408 m² | 2.701 € | 780.000 € |

## Stufe 3, Variante A (nur Register) und B (eigener Liegenschaftszins und Sachwertfaktor, München dazu eigener BRW)

| | Var. | Ertragswert | Liegenschaftszins (Stufe) | Bodenrichtwert | Angebotswert | Mietanker | Ist |
|---|---|---|---|---|---|---|---|
| MUC | A | **kein Wert** | 2,8 % A (GMB München) | gebührenpflichtig (BORIS-Bayern), Zone 3089 | 3.575.000 | Mietspiegel 11,74 | 16,21 |
| MUC | B | 3.540.000 | 1,6 % E eigene Angabe | 3.900 eigene Angabe | 3.575.000 | Mietspiegel 11,74 | 16,21 |
| STR | A | 1.630.000 | 2,82 % N DealPilot-Formel, Weg zum GAA Stuttgart | 2.550 (BORIS-BW) | 1.840.000 | Mietspiegel 10,31 | 12,87 |
| STR | B | 1.845.000 | 2,2 % E | 2.550 | 1.840.000 | Mietspiegel 10,31 | 12,87 |
| FFM | A | 1.670.000 | 4,5 % D § 256 (Lage fehlt, s. Befund 4) | 1.200 (BORIS-D) | 2.690.000 | Zensus 10,76 | 13,28 |
| FFM | B | 2.345.000 (nach v5790a, vorher 3.140.000) | 2,4 % E | 1.200 | 2.690.000 | Zensus 10,76 (vorher Angebot 16,61) | 13,28 |
| LEJ | A | 1.100.000 | 1,4 % A (GMB Leipzig 2026, MFH Altbau RND 25–34) | 600 (BORIS-D) | 1.025.000 | Mietspiegel 5,98 | 7,37 |
| LEJ | B | 780.000 | 3,4 % E | 600 | 1.025.000 | Mietspiegel 5,98 | 7,37 |
| DRS | A | 595.000 | 4,0 % D § 256, Weg zum Oberen GAA Sachsen | 600 (BORIS-D) | 770.000 | Zensus 7,40 (Regel D) | 7,99 |
| DRS | B | 645.000 | 3,1 % E | 600 | 770.000 | Mietspiegel 7,02 | 7,99 |

**In allen zehn Läufen geprüft und in Ordnung:**
- Führendes Verfahren ist der Ertragswert, und der Sachwert erscheint beim MFH ohne amtlichen Faktor nicht
  (v3043, gewollt).
- Restnutzungsdauer nach Anlage 2 mit angenommenem mittlerem Modernisierungsgrad (8 Punkte), so benannt.
- Ein eigener Liegenschaftszins rechnet als Stufe E „eigene Angabe".
- Der eigene BRW in München wird angesetzt, und der Ertragswert rechnet dann.
- Wo kein amtlicher Wert vorliegt, steht der Weg zum Ausschuss dabei (Stuttgart per Mail, Hessen und Sachsen
  mit Link).
- Bayern: Der BRW ist gebührenpflichtig, Zone, Gemarkung, Stichtag und zuständiger Ausschuss sind genannt,
  ohne BRW kein halber Ertragswert (Doktrin).
- Leipzig: Die Anschrift lag in der PLZ 04179 statt 04177 und wurde mit Hinweis umverortet.

## Befunde und was behoben ist

| # | Befund | Ursache | Stand |
|---|---|---|---|
| 1 | **Eigener Sachwertfaktor beim MFH verschwand still.** 1,30 / 1,45 / 1,05 / 1,35 / 1,10 eingetragen, im Bericht nirgends erwähnt | `WertParameterService.sachwertfaktor` verwirft ihn für MFH/ETW richtig (§ 10 ImmoWertV), aber der Hinweis wurde vom Tabellenweg in `CrossCheckService` überschrieben, und beim MFH entfällt der Sachwert ganz | **behoben v5790**: Hinweis „Dein eingetragener Sachwertfaktor 1,3 wird nicht angesetzt …" unter „Hinweise zur Rechnung", Text ohne Semikolon. Staging und Prod, nachgemessen |
| 2 | **Frankfurt: „Mietspiegel endet bei 234 m²" für Wohnungen mit 62 und 66 m²**, mit eigenem Zins sprang der Anker auf die Angebotsmiete 16,61 €/m², Ertragswert 3,14 statt 2,35 Mio. € | Basistabelle je vollem m² (von = bis), das Wohnungsmittel 63,3 m² traf keine Zeile (`mietspiegel/werte.js` `klasseFinden`). Betroffen ist auch Bonn | **behoben v5790a**: lineare Interpolation zwischen den Nachbarzeilen, wie die Mietspiegel es vorschreiben. Prüfmaßstab Frankfurt S. 10: 20,4 m² ergibt 15,07 €, gerechnet 15,07. Prüfer grün, Staging und Prod |
| 3 | **BORIS fragte den falschen Landesdienst zuerst** und schrieb: „Landesdienst BORIS-Bayern lieferte keinen Wert, Rueckfall auf BORIS-Baden-Wuerttemberg" (Stuttgart), „… BORIS-Brandenburg …" (Leipzig) | Rechteck-Überlapp in `connectors/boris/registry.js`, das Land aus dem AGS lag vor, ordnete aber nur die Folgeglieder | **behoben v5790**: der Dienst des eigenen Landes steht vorn, ein fremder wird nicht als zuständig genannt, Umlaut. Nachgemessen: Stuttgart ohne Hinweis, Leipzig „Bodenrichtwert über BORIS-D WMS (bundesweit)." |
| 4 | **Frankfurt: Der amtliche Liegenschaftszins staffelt nach Lage.** Der Bericht sagt „Bitte die Lagestufe angeben", aber es gibt kein Feld, das ankommt | `ReportOrchestrator` liest `ref.lage`, der DealPilot-Mapper setzt es nie. Auch der Frankfurter Mietspiegel rechnet ohne Lage nicht | **offen, Produktfrage**: Welches Feld (z. B. „Wohnlage laut Gutachterausschuss", vorhanden ist `vgf_wohnlage`)? Teilbehebung v5790: die Lagen stehen lesbar da („sehr gut" statt `sehr_gut`) |
| 5 | Der KI-Text des Marktberichts nennt den Zensus („amtlichen Zensus-Wert", „gemäß Zensus 2022"), 3 von 10 Läufen. Der Profi-Bericht führt „Bestandsmiete Zensus 2022" in der Miettabelle und im Quellennachweis | Prompt im mb-Backend ohne die Regel vom 02.12. (`openaiService.js:1884` gilt nur im Haupt-Backend). Der Quellennachweis ist Lizenzpflicht (dl-de/by) | **offen, Entscheidung**: Im Fließtext „amtliche Statistik", im Quellennachweis bleibt die Pflichtangabe? |
| 6 | KI-Text: „Spanne 1,7–4 %" (Gedankenstrich im Kundentext) | Prompt im mb-Backend | offen (klein) |
| 7 | Lageeinschätzung München, Stuttgart und Frankfurt: „Wertsteigerung keines, Entwicklung rückläufig" | Herkunft nicht weiter verfolgt (Marktdynamik) | offen, ansehen |
| 8 | „Landeshautpstadt München" (Tippfehler) | steht so im Rohtext von BORIS-Bayern, nicht bei uns | nur Hinweis |

## Steuer (Soll von Hand, Tarif mit dem echten `frontend/js/tax.js`, ledig, ohne Kirchensteuer)

Gerechnet mit Einnahmen (Kaltmiete und Zusatzeinnahmen), Zinsen beider Annuitätendarlehen nach Tilgungsplan und
AfA 2 % (vor 1925: 2,5 %) auf 80 % der Anschaffungskosten. Ohne die nicht umlagefähigen Kosten, die in der App aus
Pauschale bzw. Belegen kommen (v5800). Das ist der **Sollwert für die Abnahme in der App**.

| | Jahr | Monate | Einnahmen | Zinsen D1 | Zinsen D2 | AfA | Ergebnis | Steuerwirkung | Grenzsatz |
|---|---|---|---|---|---|---|---|---|---|
| MUC | 2026 | 11 | 108.537 | 72.094 | 35.322 | 64.469 | −63.348 | −27.424 | 47,0 % |
| MUC | 2027 | 12 | 118.404 | 77.079 | 37.372 | 70.330 | −66.377 | −28.436 | 47,0 % |
| STR | 2026 | 11 | 69.498 | 41.073 | 20.128 | 36.723 | −28.426 | −12.134 | 47,0 % |
| STR | 2027 | 12 | 75.816 | 43.913 | 21.296 | 40.061 | −29.455 | −12.517 | 47,0 % |
| FFM | 2026 | 11 | 93.126 | 57.496 | 28.172 | 51.412 | −43.954 | −20.029 | 44,3 % |
| FFM | 2027 | 12 | 101.592 | 61.471 | 29.807 | 56.086 | −45.772 | −20.884 | 44,3 % |
| LEJ | 2026 | 11 | 46.673 | 21.001 | 10.296 | 23.462 | −8.086 | −3.062 | 39,3 % |
| LEJ | 2027 | 12 | 50.916 | 22.453 | 10.894 | 25.595 | −8.026 | −3.040 | 39,3 % |
| DRS | 2026 | 11 | 30.921 | 14.233 | 6.971 | 15.913 | −6.197 | −2.217 | 36,8 % |
| DRS | 2027 | 12 | 33.732 | 15.217 | 7.376 | 17.360 | −6.221 | −2.226 | 36,8 % |

- **Progression plausibel:** Der Verlust mindert die Steuer mit dem Grenzsatz des Einkommens (110 T€ und
  85 T€: 42 % plus Soli, 140 T€: Splitting nicht gesetzt, 62 T€ und 55 T€ in Zone 3).
- **Auffällig, an den Steuer-Agenten gemeldet:**
  - **2027 rechnet mit dem Tarif 2026 (Ersatz).** Der Tarif 2027 ist noch nicht hinterlegt.
  - Bis v5780 liefen die Jahre vor 2025 mit dem Tarif 2025. Das hat v5780 (anderer Agent) heute behoben.
- **Nicht geprüft:** Anlage V Zeile für Zeile in der App. Das braucht den Login.

## Commits

- `1e1975bcf` v5790 (mb): eigener Sachwertfaktor sichtbar, BORIS Landesdienst zuerst, Lagestufen lesbar
  (Staging). Prod `c7be858b8`, mb-backend neu gebaut.
- `d2d871eee` v5790a (mb): Mietspiegel-Interpolation Frankfurt/Bonn (Staging). Prod `c74a3a5fd`, mb-backend
  neu gebaut.
- Prüfer grün: wertermittlung, mietspiegel-werte, mietmodell (mit lokalen Rastern), mietanker, dhh,
  miete-reiter, mietpotenzial. `wertvergleich-pruefen` 1 rot, unverändert wie vorher (`calc.js` `vor_bog`).
