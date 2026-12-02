# Pilot-Analyse: Strategie, Finanzierung und Bankargumente (Plan 02.12.2026)

Grundlage ist Marcels Auftrag vom 02.12.2026 mit den Abschnitten 1 bis 13 (Kurzfassung in `Pilotanalyse-Strategie-Bankargumente-Auftrag-2026-12-02.md`).
Dieses Papier ist eine Bestandsaufnahme mit Umsetzungsplan. Code und Daten sind dafür nicht geändert worden.
Ein Mockup liegt unter `Dateien/Demos/pilotanalyse-strategie-2026-12-02/index.html`.

## 1. Was es schon gibt (gemessen im Code)

| Baustein | Datei / Funktion | Was er heute leistet |
|---|---|---|
| Pilot-Analyse, Reiter | `frontend/js/pilot-analyse-v4.js` | Reiter Übersicht, Ankauf · Soll · Zielbild, Wert & Lage, Steuer, Haus & Unterlagen, Potenzial & Risiken, Kaufpreis & Offerte, Finanzierung & Bank, ViVi. Zwei Ansichten „Einfach“ und „Detail“. Kasten „Stand vom …“ mit dem Hinweis „Seitdem haben sich … geändert“ und dem Knopf „Neu abrufen“. |
| KI-Antwortformat | `backend/src/services/openaiService.js` `buildPrompt` (~1880 bis 2015) | `gesamtbewertung`, `staerken`, `risiken`, `risikoanalyse` (Finanzierungsrisiko, Cashflow-Stabilität, Annahmen), `szenarien` (nur worst/best, qualitativ), `investor_fit`, `empfehlung` (Kaufen / Prüfen / Nicht kaufen), `kernpunkte`, `verhandlungsempfehlung` bzw. im Bestand die Bestandsstrategie, `kaufpreis_offerte`, `offerte_mail`, **`bankargumente` (5 freie Sätze, nur Pro)**, `anschlussfinanzierung`, `exit_strategien` (Fragen und Antworten im Bestand), `potenzial_text`, `steuer_zusammenfassung`, Lage-Recherche. |
| Gerechnete Blöcke im Prompt | `openaiService.js` (~119 bis 330) | Potenzial-Block mit Ist / Soll / Zielbild, Ertragswert je Stufe und **Aufteilung** (Aufteilerwert aus dem Vergleichswert je Wohnung, führend vor dem Ertragswert). Bestand-Block mit Anschluss je Zins (Rate, Mehrbetrag, CF, DSCR), Zehnjahresfrist § 23, Marktpreisindikation, Restschuld, **Beleihungsspielraum pauschal 80 % des Marktpreises**, Netto-Erlös vor Steuer. |
| Bestand-Analyse | `frontend/js/bestand-analyse.js` | Rechnet den Bestand-Block (Anschlussszenarien, `beleihungsreserve = max(0, Marktwert × 0,8 − Restschuld)`). |
| Mietpotenzial und Zielbild | `frontend/js/mietpotenzial-kern.js`, `potenzial.js`, `wert-zielbild.js`, `zielbild-fassungen.js` | Soll-Miete nach § 558 BGB (Kappung, Sperrfrist, Bremse), Zielbild, Ertragswert je Stufe, Aufteilung (`aufteilungHtml`). „Aufteilerwert nur daneben“ (Marcel 24.11.). |
| Beleihungswert | `marktbericht/backend/src/lib/beleihungswert.js` (v2630) | **Indikativer** Beleihungswert nach BelWertV (Mindestkapitalisierungszins 5,5 %, Sicherheitsabschläge). Ausdrücklich kein Gutachten. Parameter aus `config.js beleihungswert`, Prüfer `beleihungswert-pruefen.mjs`. |
| Kennzahlen-Kerne | `dscr-engine.js`, `deal-kpis.js`, `dealscore.js`, `score-tiers.js`, `calc.js` | DSCR, LTV (auf Kaufpreis bzw. auf den Sachverständigenwert), Cashflow vor und nach Steuer, EK-Rendite, Score. |
| Stresstest | `frontend/js/bank-charts.js` (Matrix) | DSCR bei Zins −2 bis +5 pp und Mietausfall, gerechnet. Nur Darstellung im Bank-Cockpit, nicht als Szenario-Kern für die Analyse. |
| Sanierung, Förderung | `sanierung-plan.js` (spätere Sanierungen), `foerderung.js` (KfW-Register, Kern ohne Einstellungen) | Förderprogramme je Vorhaben, Sanierungen je Jahr im Cashflow. |
| Portfolio | `portfolio-pilot.js`, `portfolio-strategie.js` (F&E, hinter Schalter), `portfolio-export.js` (Bankexport) | Portfolio-Fragen, Bankexport aller Darlehen. Keine Sicherheiten-Logik je Grundschuld. |
| Ausgabe | `pdf.js`, `pdf-investment-bank.js`, `dp-dokumente.js`, `pdf-wahl.js` | Investment-PDF und Bank-PDF. PDF-Auswahl „Für mich / Für die Bank / Kurz“ (v5690, heute auf Prod). Datum der Analyse im PDF (v5690). |
| Prüfer | `ki-text-zahlen-pruefen.mjs`, `prompt-lecks-pruefen.mjs`, `ki-deckel-pruefen.mjs`, `beleihungswert-pruefen.mjs`, `score-ketten-pruefen.mjs` | KI-Zahlen gegen vorab gerechnete Prüfzahlen, Felder im Prompt, KI-Kosten. |

**Zusammengefasst:** Die Grundlagen sind da. Ankauf, Bestand und Zielbild werden gerechnet, Aufteilerwert, Anschlussszenarien, indikativer Beleihungswert, Stresstest, Förderung und Bankargumente (als freie Sätze) gibt es ebenfalls.
Es fehlen:
- ein **Strategie-Kern**, der Kapitalfreisetzung, Nachbeleihung und Teilverkauf rechnet,
- eine **regelbasierte Strategie-Erkennung**,
- **strukturierte Bankargumente mit Freigabe**,
- **Bankeinwände**,
- **drei gerechnete Szenarien** statt zwei qualitativer.

## 2. Abgleich mit dem Auftrag

Legende: ✔ vorhanden · ◐ teilweise · ✘ fehlt.

| Abschnitt / Strategie | Stand | Vorhanden (Datei, Funktion) | Rechenkern | Datenlage / fehlende Felder |
|---|---|---|---|---|
| 1 Zielsetzung | ◐ | Pilot-Analyse mit Bankargumenten (5 Sätze) | — | — |
| 2 Rollen der KI | ◐ | Prompt mit Investor- und Sachverständigen-Ton | — | Rollen Kreditanalyst und Aufteiler fehlen im Prompt |
| 3 Datengrundlage, nichts erfinden | ✔ | Prompt-Regeln „fehlt: … sagen statt schätzen“, `prompt-lecks` (88 Felder) | ja | Fehlend: bankindividueller Auslauf, weitere Belastungen bzw. Grundschulden, Liquiditätsreserve, Einzelverkaufspreise je Wohnung (nur Vergleichswert-Näherung), Aufteilungskosten |
| 4 Phasen Ankauf / Bestand / Zielbild | ✔ | `potenzial.js`, `wert-zielbild.js`, Reiter „Ankauf · Soll · Zielbild“, eingefrorener Ankauf-Stand | ja | Ankauf-Analyse fehlt bei nachträglich gesetztem Ankauf-Stand (Backlog 02.12.) |
| A Buy & Hold | ✔ | Projektion, Cashflow, Tilgung, EK-Rendite, Score | ja | — |
| B Ankauf unter Marktwert | ◐ | Kaufpreisniveau, Kaufpreis-Offerte, Marktbericht (Ertragswert / Verkehrswert) | ◐ | Einkaufsvorteil in € und % ist nicht als Kennzahl ausgewiesen, Effekt auf den Auslauf fehlt |
| C BRRRR / rollierendes EK | ✘ | — | ✘ | Formeln aus Abschnitt 6 fehlen, Refinanzierungskosten und Vorfälligkeit fehlen als Felder |
| D Nachbeleihung | ◐ | `bestand-analyse.js` pauschal 80 % × Marktwert − Restschuld, indikativer Beleihungswert separat | ◐ | Kein Bezug Beleihungswert × Auslauf, keine kapitaldienstbezogene Grenze, keine Kosten |
| E WEG-Aufteilung | ◐ | Aufteilerwert (Summe Einzelwerte, Vergleichswert führend), `aufteilungHtml` | ◐ | Aufteilungskosten, Paketabschlag, Genehmigung § 172/§ 250 BauGB, Mieterrechte, Varianten (ohne / Teil / voll / Einzelbeleihung) fehlen |
| F Teilverkauf | ✘ | — | ✘ | Netto-Erlös je Wohnung nach Kosten, Pfandfreigabe und Steuer, wegfallende Miete, Bestand vorher und nachher |
| G Sanierung / energetisch | ◐ | Zielbild mit Modernisierungspunkten, Sanierung-Plan, Förderung, RND | ◐ | Einteilung werterhaltend / wertsteigernd / energetisch fehlt, Netto-Effekt nach Kosten nicht als Kennzahl |
| H Finanzierungsoptimierung | ◐ | Mehrere Darlehen, BSV, KfW, Beleihungsstufen, Stresstest | ◐ | Varianten-Vergleich (100 %, tilgungsfrei, Nachrang, Verkäuferdarlehen) fehlt |
| I Portfolio / Zusatzsicherheiten | ◐ | Portfolio-Pilot, Bankexport, Vermögen & Haushalt | ✘ | Grundschulden je Objekt, Beleihungsreserve im Bestand je Objekt, Schutz vor Doppelanrechnung |
| J Nutzungspotenziale | ✘ | Zusatzeinnahmen (Stellplatz, Küche) | — | DG-Ausbau, Nachverdichtung: keine Felder, nur Hinweis „nicht bewertbar“ möglich |
| 6 Finanzierungs- und Beleihungsanalyse | ◐ | indikativer Beleihungswert, LTV, Restschuld | ◐ | Alle fünf Formeln fehlen als Kern, siehe 3.1 |
| 7 DSCR, Sensitivität 3 Szenarien | ◐ | DSCR-Kern, Stresstest-Matrix, KI-Szenarien worst/best | ◐ | Drei gerechnete Szenarien und Break-even-Miete, maximal tragbarer Kaufpreis (Zielkaufpreis gibt es, v1956) bzw. maximal tragbares Darlehen |
| 8 Priorisierte Empfehlung (5 Stufen) | ◐ | `empfehlung` Kaufen / Prüfen / Nicht kaufen | — | Stufenliste je Strategie fehlt |
| 9 Bankargumente mit 7 Teilen | ◐ | `bankargumente` (5 freie Sätze) | — | Struktur, Kennzahlen und Datengrundlage je Argument fehlen |
| 10 Intern / extern, Freigabe | ✘ | PDF-Auswahl je Block (seit heute) | — | Je Argument: auswählen, bearbeiten, freigeben, ausblenden, neu generieren. Pflicht-Risiken fehlen. |
| 11 Bankeinwände | ✘ | Risiken bzw. Risikoanalyse (frei) | — | Struktur Einwand, Gegenargument, Maßnahme, Nachweis, offen |
| 12 Darstellung in 12 Bereichen | ◐ | 9 Reiter | — | neue Bereiche 3, 4, 6, 7, 10, 11, 12 |
| 13 Abschlussfragen | ◐ | Gesamtbewertung, Kernpunkte | — | als feste Liste mit Antwort je Frage |

## 3. Architektur-Vorschlag (Hausregeln)

Es gelten:
- Kerne werden nie dupliziert.
- Ein Kern liest keine Einstellungen.
- **Die KI rechnet nicht.** Sie bekommt gerechnete Werte und schreibt Text dazu.
- `ki-text-zahlen-pruefen` prüft, dass jede Zahl im Text aus den Prüfzahlen stammt.

### 3.1 Neue Rechenkerne (Frontend, ins Backend-Image gespiegelt wie die übrigen 5 Kerne)

**`js/kapitalfreisetzung.js`** (Strategien C, D, Abschnitt 6). Alle Werte kommen als Parameter. Die Funktion liefert pro Phase (Ankauf / Bestand / Zielbild):
- `rahmen = beleihungswert × auslauf`. Beleihungswert aus `beleihungswert.js` (indikativ) bzw. eigener Angabe der Bank. Auslauf aus eigener Angabe, sonst Modell 60 / 70 / 80 % als drei Varianten.
- `potenzial_sicherheit = max(0, rahmen − restschuld − weitere_vorrangige_belastungen)`
- `potenzial_kapitaldienst`: Das maximale Zusatzdarlehen, bei dem `DSCR ≥ Ziel-DSCR` bleibt (z. B. 1,2, Parameter). Gerechnet über `Dscr.compute` mit dem neuen Kapitaldienst `annuitaet(zins, tilgung)`.
- `nutzbar = max(0, min(potenzial_sicherheit, potenzial_kapitaldienst))`
- `netto_liquiditaet = nutzbar − refinanzierungskosten − vorfaelligkeit − liquiditaetsreserve`
- `ek_rueckfuehrung = netto_liquiditaet / ek_liquide`, nur wenn `ek_liquide > 0`
- `herkunft`: Liste aus Wertsteigerung, Tilgung und Einkauf unter Wert, jeweils in €
- `ziel_rueckrechnung(gewuenschte_freisetzung)`: erforderlicher Beleihungswert bzw. Jahresreinertrag bzw. Marktwert

Zusätzlich gekennzeichnet: `ist_fremdkapital: true` und `modellhaft: true`, wenn der Beleihungswert nicht von der Bank stammt.

**`js/aufteilung.js`** (Strategien E und F). Grundlage sind die vorhandenen Aufteilerwerte aus `potenzial.js` (nicht neu rechnen).
- Werthebel = Summe Einzelwerte × (1 − Paketabschlag) − Verkehrswert ungeteilt − Aufteilungskosten
- Varianten ohne Verkauf, Teilverkauf von n Wohnungen, vollständiger Verkauf, Einzelbeleihung
- Teilverkauf: Netto-Erlös = Verkaufspreis − Verkaufskosten − Pfandfreigabe (anteilige Restschuld × Freigabefaktor) − Steuer (Hinweis § 23 / gewerblicher Grundstückshandel, nur Hinweis)
- Bestand vorher gegen nachher: Miete, DSCR, LTV

**`js/szenarien.js`** (Abschnitt 7). Drei Szenarien mit veränderbaren, sichtbar gekennzeichneten Annahmen, z. B.:
- konservativ: Zins +1,5 pp, Miete −5 %, Leerstand +3 pp, Kosten +10 %, Sanierung +20 %, Bewertung −10 %, Auslauf −10 pp
- optimistisch: entsprechend umgekehrt

Gerechnet wird über die vorhandenen Kerne (`calc` bzw. `Dscr`), keine zweite Rechnung. Dazu Break-even-Miete, maximal tragbares Darlehen und maximal tragbarer Kaufpreis (vorhandenes `zielKaufpreis` wiederverwenden).

### 3.2 Strategie-Erkennung (regelbasiert vor der KI)

`js/strategie-erkennung.js` liefert für A bis J jeweils `{relevant, grund, fehlt[]}`, zum Beispiel:
- E Aufteilung nur bei MFH mit mindestens 3 Wohnungen, sonst „nicht relevant: kein Mehrfamilienhaus“. Fehlt der Vergleichswert je Wohnung: „nicht ausreichend bewertbar“.
- C BRRRR nur, wenn Zielbild-Wert > Ankauf-Wert und Sanierung bzw. Mietpotenzial > 0.
- I Portfolio nur, wenn weitere Objekte mit Marktwert und Restschuld vorliegen.
- J ohne Felder immer „nicht ausreichend bewertbar“.

Die Einstufung in fünf Stufen kommt aus einer Punktregel (Wirtschaftlichkeit, Finanzierbarkeit, EK-Bedarf, Freisetzung, Umsetzbarkeit, Risiko). Die KI begründet sie nur in Worten und darf die Stufe nicht ändern.

### 3.3 Bankargumente und Einwände als Datenmodell

Je Objekt im Feld `_bank_argumente` (eigenes Feld, nicht in `_aiAnalysis`, damit ein neuer Abruf die Bearbeitungen nicht überschreibt):

```
{ id, typ: 'argument'|'einwand', quelle: 'ki'|'eigen', titel, kernaussage, kennzahlen: [{name, wert, kern}],
  bedeutung_bank, risikoreduktion, voraussetzungen, datengrundlage, status: 'vorschlag'|'ausgewaehlt'|'bearbeitet'|'freigegeben'|'ausgeblendet',
  text_bearbeitet, stand_analyse, pflicht: true|false }
```

- **Pflicht-Risiken:** Einträge mit `pflicht: true`, z. B. DSCR < 1,0, LTV > 100 %, „Beleihungswert nur modellhaft“, „Liquidität aus Nachbeleihung ist Fremdkapital“. Sie lassen sich nicht ausblenden, sobald irgendein Argument freigegeben ist. So wird nichts irreführend verschwiegen (Abschnitt 10).
- **„Neu generieren“** pro Eintrag ruft nur diesen Teil der KI ab. Das ist billiger und steht unter dem KI-Deckel.
- **Kennzahlen** im Argument werden immer aus dem Kern eingesetzt (Platzhalter `{dscr}`), nicht aus dem KI-Text.

### 3.4 „Veraltet bei Datenänderung“

Der Stand-Kasten und das Datum der Analyse sind vorhanden. Neu dazu:
- ein Hash der Eingaben, die die Strategie-Kerne lesen
- Weicht er ab, gilt: Die Kerne rechnen sofort neu (sie sind lokal), Texte und Argumente bekommen „aktualisierungsbedürftig“, freigegebene Argumente bleiben, tragen aber einen Hinweis und blockieren den Bank-Export, bis bestätigt.
- Es gibt nie eine automatische Übernahme in die Objektdaten.

### 3.5 Ausgabe

- **Bank-PDF:** nur Einträge mit `status = freigegeben` plus Pflicht-Risiken plus gerechnete Kapitel. Interne Strategien nie.
- **Investment-PDF „Für mich“:** zusätzlich Strategievergleich, Kapitalfreisetzung und Aufteilung.
- Die PDF-Auswahl (v5690) bekommt neue Blöcke: „Strategien“, „Kapitalfreisetzung“, „Aufteilung“, „Szenarien“, „Bankeinwände“.

### 3a. Fachliche Stolpersteine

1. **Beleihungswert nur modellhaft:** Immer „indikativ nach BelWertV, keine Bankbewertung“. Wo die Bank einen Wert genannt hat, eigenes Feld „Beleihungswert der Bank“, dieses hat Vorrang.
2. **Nachbeleihungsgeld ist Fremdkapital:** Pflicht-Satz in jeder Freisetzungsanzeige. Bei Folgeinvestitionen ist es kein Eigenkapital im Sinne der nächsten Bank.
3. **Aufteilung:**
   - Genehmigungsvorbehalt § 172 Abs. 1 Satz 4 BauGB (Milieuschutz) und § 250 BauGB (Umwandlungsverbot in angespannten Märkten, gilt nur, wo das Land es per Verordnung bestimmt)
   - Vorkaufsrecht der Mieter § 577 BGB
   - Kündigungssperrfrist § 577a BGB (3 bis 10 Jahre je Land)
   - Abgeschlossenheitsbescheinigung, Teilungserklärung, Kosten

   Ohne Prüfung des Orts lautet die Einstufung „Voraussetzungen offen“, nie „empfehlenswert“.
4. **Teilverkauf:** Spekulationsfrist § 23 EStG und gewerblicher Grundstückshandel (Drei-Objekt-Grenze) nur als Hinweis, keine Steuerberatung.
5. **Rechtstexte:** Haftungshinweis „keine Anlage-, Finanzierungs- oder Rechtsberatung“ in Bereich 1 und im PDF. Die bestehenden Texte zur Pilot-Analyse prüfen.
6. **Kosten:** Der größere Prompt erhöht die Tokens. Vorschlag: Rechenblöcke kompakt, Strategien und Argumente als getrennte Teilabrufe (nur bei Bedarf), im KI-Deckel (`ki-deckel-pruefen`) eigene Preisposition.
7. **Score und Urteil** bleiben bei der bestehenden Logik. Die Strategie-Einstufung ist eine zweite, eigene Achse.

## 4. Umsetzungsplan in Paketen (jedes nützt allein)

| Paket | Inhalt | Nutzen | Aufwand | Hängt ab von | Prüfer |
|---|---|---|---|---|---|
| **P1** Kapitalfreisetzung | `kapitalfreisetzung.js` mit allen Formeln aus Abschnitt 6, Felder Auslauf der Bank, Beleihungswert der Bank, weitere Belastungen, Liquiditätsreserve, Refinanzierungskosten. Anzeige im Reiter „Finanzierung & Bank“ als neuer Block. Ersetzt die pauschalen 80 % in `bestand-analyse.js`. | Bankgespräch und Nachbeleihung sofort rechenbar | 3 bis 4 Tage | — | neuer `kapitalfreisetzung-pruefen.mjs` (Handbeispiele), `rechenkerne-spiegeln`, `beleihungswert-pruefen` |
| **P2** Szenarien | `szenarien.js` mit drei Szenarien, Break-even-Miete, maximal tragbares Darlehen. Ersetzt die qualitativen KI-Szenarien durch gerechnete Werte plus Text. | belastbare Sensitivität | 2 bis 3 Tage | — | `szenarien-pruefen.mjs`, `score-ketten` |
| **P3** Strategie-Erkennung und Vergleich | `strategie-erkennung.js` für A bis J, Punktregel mit fünf Stufen, Bereich „Strategien“ (relevante ausführlich, übrige zusammengefasst mit Grund) | Überblick, welche Strategie passt | 3 Tage | P1, P2 | `strategie-pruefen.mjs` mit 20 Demo-Fällen |
| **P4** Bankargumente mit Freigabe | Datenmodell 3.3, Prompt-Teil mit Struktur aus 7 Teilen, Bedienung (auswählen, bearbeiten, freigeben, ausblenden, neu generieren), Pflicht-Risiken, Bank-PDF nur Freigegebenes | professionelle Bankmappe | 4 Tage | P1 | `ki-text-zahlen`, `prompt-lecks`, `ki-deckel`, neuer `bankargumente-pruefen.mjs` (Pflicht-Risiken nicht abwählbar) |
| **P5** Bankeinwände | Typ `einwand` im selben Modell, regelbasierte Auslöser (EK-Quote, Auslauf, DSCR, Sanierungsquote, Mietannahmen, Bewertung modellhaft), Text von der KI, offene Punkte | Vorbereitung auf das Kreditgespräch | 2 Tage | P4 | wie P4 |
| **P6** Aufteilung und Teilverkauf | `aufteilung.js` (Varianten, Kosten, Paketabschlag, Pfandfreigabe), rechtliche Voraussetzungen je Ort als Liste, Einzelbeleihung | Aufteiler-Entscheidung | 4 bis 5 Tage | P1 | `aufteilung-pruefen.mjs` mit Handbeispiel MFH |
| **P7** Darstellung in 12 Bereichen und PDF | Reiter neu geordnet nach den 12 Bereichen, „Abschlussfragen“ aus Abschnitt 13, veraltet bzw. aktualisierungsbedürftig, PDF-Blöcke in der Auswahl | Gesamtbild | 3 bis 4 Tage | P1 bis P6 | `vorschau-pruefen`, `buster-ebenen`, PDF-Sichtprüfung (nur `DpDokWeiche`) |
| (später) **P8** Portfolio und Zusatzsicherheiten | Grundschulden je Objekt, freie Beleihung im Bestand, Schutz vor Doppelanrechnung | Strategie I | 4 Tage | P1 | eigener Prüfer |
| (später) **P9** Nutzungspotenziale | Felder DG-Ausbau bzw. Nachverdichtung mit Kosten und Mehrfläche | Strategie J | 2 Tage | P3 | — |

Summe P1 bis P7: **etwa 21 bis 25 Arbeitstage**, P8 und P9 zusätzlich etwa 6.

## 5. Entscheidungen für Marcel

1. **Start mit P1 (Kapitalfreisetzung) und P2 (Szenarien)?** Beide sind reine Rechnung ohne mehr KI-Kosten und sofort im Bankgespräch nutzbar.
2. **Auslauf ohne Angabe der Bank:** drei Modellvarianten 60 / 70 / 80 % zeigen (Vorschlag) oder einen Standard aus dem Investmentprofil?
3. **Ziel-DSCR** für das kapitaldienstbezogene Potenzial: 1,2 als Standard, änderbar im Investmentprofil?
4. **Bankargumente** als eigene Freigabe-Liste (P4). Soll die heutige Fünf-Satz-Liste bis dahin bleiben?
5. **Aufteilung:** Rechtliche Voraussetzungen je Ort (Milieuschutz, § 250-Verordnung des Landes) recherchieren und als Register führen, wie die Gutachterausschüsse? Das ist aufwändig, aber nur so gibt es eine echte Einstufung.
6. **Plan-Zuordnung:** Welche Teile gehören in welchen Plan (Investor / Pro)?
7. **KI-Kosten:** Teilabrufe je Bereich statt eines großen Abrufs?
