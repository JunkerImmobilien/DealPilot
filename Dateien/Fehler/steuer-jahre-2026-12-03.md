# Steuerjahre: Anlage V je Jahr und ESt-Progression je Jahr (03.12.2026)

Marcel, 03.12.2026: „Schau dir einmal an, ob wir für die Jahre auch immer die passende Anlage V haben … Wird die Steuerprogression für die jüngeren Jahre richtig gezogen, auch für Häuser, die schon länger im Bestand sind? Haben wir dafür eine automatische Tabelle …?“

## Ergebnis in einem Satz

Die Anlage V ist für 2020 bis 2025 amtlich abgeschrieben und stimmt mit den Vordrucken überein. Für 2026 gibt es den amtlichen Vordruck noch nicht. Der Einkommensteuertarif war ein echter Fehler: Die Jahre 2020 bis 2024 wurden mit dem Tarif 2025 gerechnet. Seit v5780 rechnet jedes Jahr mit seinem eigenen Tarif.

## Tabelle

| Jahr | Vordruck vorhanden | Zeilen geprüft | Tarif § 32a | Rechnung geprüft | Befund |
|---|---|---|---|---|---|
| 2020 | ja, `design/mockups/Anlage_V_2020.pdf`, `anlage-v-2020.js` | Stichprobe Kz 01/04/30/33/36 ok | **neu v5780** (vorher Tarif 2025) | ESt 50 T€ Grund 12.141 € (vorher 10.691) | behoben. Soli 2020 mit Freigrenze 972 € und Milderung 20 % (SolZG a.F.) |
| 2021 | ja, `Anlage_V_2021.pdf`, `anlage-v-2021.js` | Stichprobe ok | **neu v5780** | 50 T€ 11.994 € | behoben |
| 2022 | ja, `Anlage_V_2022.pdf`, `anlage-v-2022.js` | Stichprobe ok | **neu v5780** | 50 T€ 11.816 € | behoben |
| 2023 | ja, `Anlage_V_2023.pdf`, `anlage-v-2023.js` | Stichprobe ok (Z. 15/20/35/47/54/77) | **neu v5780** | 50 T€ 11.343 € | behoben |
| 2024 | ja, `Anlage_V_2024.pdf`, `anlage-v-2024.js` | Stichprobe ok (Z. 15/20/35/48/55/78) | **neu v5780**, am BGBl. 2024 I Nr. 386 gegengelesen | 50 T€ 10.872 € | behoben |
| 2025 | ja, `Anlage_V_2025.pdf` + `Anlage V-Sonstige_2025.pdf` + `Anlage V-FeWo (2025).pdf`, `anlage-v-2025.js` | Stichprobe ok | vorhanden seit v3021 | 50 T€ 10.691 € | ok |
| 2026 | **nein**, amtlich noch nicht erschienen. Gemessen 03.12.2026: im Formularcenter der Bundesfinanzverwaltung gibt es die Ordner est19 bis est25, est26 fehlt | entfällt | vorhanden | 50 T€ 10.548 € | ok. Die App zeigt für 2026 bewusst keine Zeilennummern (strenge Regel seit v3800). Fällig gestellt im Jahreswerte-Register auf 31.01.2027 |
| 2027 | nein | entfällt | **noch nicht verkündet**. Laut Presse im November vom Bundestag beschlossen, Bundesrat voraussichtlich 18.12.2026 | rechnet bis dahin mit 2026, `tarifInfo().exakt = false` | Register fällig 22.12.2026, dann mit dem Agenten `jahreswerte` nachziehen |

## Was falsch war (Ursache)

- `frontend/js/tax.js` `TARIFE` kannte nur 2025 und 2026.
- `tarifFuer(jahr)` nimmt für ein fehlendes Jahr den nächstälteren Jahrgang. Für Jahre vor 2025 gab es keinen älteren, dann griff `TARIF_JAHRE[0]` = **2025**, also ein neuerer Tarif. Der Kommentar dort versprach das Gegenteil.
- Wirkung: Jede Projektionszeile bzw. jedes Steuerjahr vor 2025 (`calc.js` `_mtxYear(base, calYear)` → `_estDelta` → `Tax.steuerLast(z, jahr)`, dazu `tax.js` `calcImmoTaxImpact(…, year)` im Steuer-Reiter und in der Steuer-Mappe) rechnete mit Grundfreibetrag 12.096 € statt 9.408 bis 11.784 €.
- Bei 50.000 € zvE lag die Steuer damit 2020 um 1.450 € zu niedrig, 2024 um 181 €. Die Steuerwirkung des Objekts ist eine Differenz zweier Steuern, deshalb ist der Effekt auf die Wirkung kleiner. Er trifft aber jedes Objekt mit Kauf oder Ist-Jahren vor 2025.

## Behebung v5780

- `tax.js` `TARIFE` um 2020, 2021, 2022, 2023, 2024 ergänzt.
  - Quelle: BMF, Datensammlung zur Steuerpolitik, Ausgabe 2026, Tabellen „Einkommensteuertarif 2020“ bis „… 2024“.
  - Gegengelesen 2024 am Wortlaut BGBl. 2024 I Nr. 386 und 2022/2023 an § 32a a.F./n.F. (Inflationsausgleichsgesetz).
- Soli-Freigrenzen je Jahr: 972 / 16.956 / 16.956 / 17.543 / 18.130 €.
- 2020 mit Milderungszone 20 % (`soliMilderung`). `soli()` und `grenzsatzGesamt()` lesen den Satz je Jahr, sonst 11,9 %.
- Jahre vor 2020 nehmen den ältesten Jahrgang (2020), sichtbar über `tarifInfo().exakt = false`.
- Buster `tax.js?v=v5780` (`index.html`, einziges Dokument).

## Nachweis

- **Am echten Kern** (vm, `tax.js`), vorher und nachher:

  | Jahr | genutzt vorher | ESt 50 T€ vorher | genutzt nachher | ESt 50 T€ nachher | ESt 120 T€ Splitting nachher |
  |---|---|---|---|---|---|
  | 2020 | 2025 | 10.691 | 2020 | 12.141 | 32.472 |
  | 2021 | 2025 | 10.691 | 2021 | 11.994 | 32.126 |
  | 2022 | 2025 | 10.691 | 2022 | 11.816 | 31.726 |
  | 2023 | 2025 | 10.691 | 2023 | 11.343 | 30.484 |
  | 2024 | 2025 | 10.691 | 2024 | 10.872 | 29.292 |
  | 2025 | 2025 | 10.691 | 2025 | 10.691 | 28.830 |
  | 2026 | 2026 | 10.548 | 2026 | 10.548 | 28.466 |

- **Nachgerechnet von Hand an der Gesetzesformel 2023:** z = (50.000 − 15.999) / 10.000 = 3,4001, (192,59 · z + 2.397) · z + 966,53 = 11.343,06, abgerundet 11.343 €. Der Kern liefert dasselbe.
- **Stetigkeit an allen Zonengrenzen** (`tools/jahreswerte-pruefen.mjs`, jetzt über 7 Jahrgänge): größter Sprung 0,09 €, das ist Rundung. Falsche Koeffizienten würden springen.
- **Prüfer:**
  - grün: `steuerjahr-pruefen` 43/0, `anlage-v-pruefen` 5.280 grün, `flow-berechnen-pruefen` RC 0, `rechen-audit-pruefen` 103/103, `buster-ebenen-pruefen` sauber.
  - `steuer-audit-pruefen` 125/1 und `jahresabgleich-pruefen` 178/179 haben je ein ROT, mit dem alten `tax.js` genauso. Das ist also älter und nicht aus v5780:
    - Werbungskosten-PDF, Spalte Betriebskosten (Pauschale bzw. Umlage-Thema, liegt beim parallelen Agenten).
    - Antwortlänge des Jahresabgleichs.
- **Anlage-V-Stichprobe gegen die amtlichen PDFs** (`pdftotext -layout`, je Jahr die Zeilen von Kaltmiete, Umlagen, AfA, Schuldzinsen, Erhaltung, Verwaltung): Jede Zeile trägt im PDF die passende Kennzahl (01, 04, 30, 33, 36, 48). Die Verschiebung 2023 → 2024 um eine Zeile ist richtig abgebildet (Schuldzinsen Z. 47 → 48).

## Automatik (Frage „automatische Tabelle“)

- **Gibt es:** das Jahreswerte-Register `marktbericht/backend/src/lib/data/jahreswerte.json` mit `faellig_am` je Wert, den Prüfer `tools/jahreswerte-pruefen.mjs` (läuft in `deploy-staging.ps1`), den Admin-Reiter „Register & Ernte › Jahreswerte“ und den Agenten `jahreswerte`, der nachzieht.
- **Gibt es nicht und lässt sich auch nicht bauen:** einen maschinenlesbaren amtlichen Abruf des Tarifs. Der Tarif steht nur im Gesetzestext (BGBl. als PDF) und in der BMF-Datensammlung (PDF). Ein automatischer Abruf müsste PDF-Text deuten, und ein Lesefehler würde still falsch rechnen. Deshalb bleibt der Weg: Das Register meldet fällig, der Agent liest die Verkündung, der Prüfer prüft Stetigkeit und Spiegel.
- **Neu fällig gestellt:**
  - `est_tarif_32a` auf 22.12.2026, wegen 2027.
  - `anlage_v` auf 31.01.2027, Vordruck 2026, vorher 01.03.2027.

## Offen

- Anleitungen zur Anlage V liegen nicht als Datei vor, nur die Vordrucke. Das Formularcenter liefert PDFs nur in einer Browsersitzung, per Skript nicht abrufbar.
- Anlage V-Sonstige und V-FeWo gibt es nur für 2025. Die App bildet sie nicht ab.
- Tarif 2027 nach Verkündung nachtragen (Bundesrat voraussichtlich 18.12.2026).
- Anlage V 2026 abschreiben, sobald `est26` im Formularcenter steht (üblich: Januar).
- `jahreswerte.json` liegt im mb-backend-Image. Der Admin-Reiter zeigt die neuen Fälligkeiten erst nach dem nächsten Neubau des mb-backend. Die Rechnung selbst hängt davon nicht ab.
