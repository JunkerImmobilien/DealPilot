# qc-score-1 · Quick-Check-Score flach, Werte in der Seitenleiste

Auftrag Marcel 03.12.2026: Score-Karte im Quick-Check „wie im Tab Bewertung, flacher und schmal“, Werte links in der Menüleiste, damit man beim Ändern nicht hochscrollen muss.

Nur Staging (Commits `2485d0649`, `1b538a278`, `55042f1e1`). Optik zur Abnahme, nicht auf Prod.

## Befund vorher (gemessen, Messkabine)

| | 1280 px | 390 px |
|---|---:|---:|
| Score-Karte `#qb-bp` (Kopfband, Ring 128 px, fünf Balken, Kennzahlenreihe, Pass-Abriss mit QR) | **409 px** | **547 px** |
| Score-Teil der Seitenleiste im Quick Boarding | ausgeblendet (v3061, und in der Bestand-Ansicht zusätzlich durch `data-dpl-portfolio=auf`) | keine Seitenleiste |

Der QR im Abriss füllt sich seit v3231 nicht mehr (Teilen raus), er zeigte nur „QR nach Score“.
Reiter Bewertung zum Vergleich: `js/dpsh-score-hero.js`, dunkle Kopfzeile `.dpz-kopf` (93 px) und weiße Karten `.dpz-karte` mit Goldband, Ring, Stufen-Pille und Balken je Teilscore.

## Nachher

| | 1280 px | 390 px |
|---|---:|---:|
| Score-Karte `#qb-flach` | **96 px** | **247 px** |

- **Karte:** dieselbe Bauart wie die Score-Karten im Reiter Bewertung (Goldband, Ring, Stufe aus `ScoreTier`, Pille, fünf Teilscores mit Balken, darunter die zugehörige Kennzahl: Nettomietrendite, Cashflow/Mo, LTV, DSCR, Wertpuffer). Alles in einer Zeile, am Handy Ring oben und Teilscores zweispaltig. Der Pass-Abriss entfällt. Rechenkern unverändert, die Zahlen kommen aus denselben Feldern wie bisher.
- **Seitenleiste (ab 1025 px):** solange der Quick-Check offen ist und einen Score hat, zeigt der Score-Block unten links den Quick-Check-Score live (Ring, Stufe, fünf Teilscores mit Kennzahl), zuklappbar wie der normale Block. Gemessen: Kaufpreis unten im Formular von 150.000 auf 120.000 geändert, Seitenleiste sprang ohne Scrollen von 39 (Schwach) auf 66 (Solide).
- **Handy / ohne Seitenleiste:** eine flache dunkle Leiste klebt unter dem Kopf, sobald die Karte aus dem Bild ist (Score, Stufe, CF, NMR, LTV, DSCR, Puffer). Ein „sticky“ im Quick-Check selbst geht nicht: das iframe ist so hoch wie sein Inhalt, gerollt wird die App. Gemessen bei 390 px: oben nicht sichtbar, beim Kaufpreis sichtbar (39 px hoch), Wechsel 39 → 66 ohne Scrollen. Tippen springt zur Karte.
- **Nach dem Schließen** zeigt die Seitenleiste wieder den Objekt-Score (gemessen: Investor 75 Gut vor und nach dem Quick-Check).

## Bilder

- vorher-1280.png, vorher-390.png
- nachher-1280-karte.png, nachher-1280-seitenleiste-unten.png, nachher-390-leiste-unten.png
- Ein Bild der Karte oben bei 390 px fehlt: Chrome lieferte zuletzt keine Bildschirmfotos mehr (Zeitüberschreitung). Gemessen ist sie: 248 px hoch, Score 66.

## Prüfer

- `buster-ebenen-pruefen.mjs`: SAUBER. Dazu `IFRAME_SRC` in qc-bridge.js auf `qc-score-1a` (prüft der Buster-Prüfer nicht).
- `score-ketten-pruefen.mjs`: alle fünf Stellen gleich.
- `gold-audit.py`: harte Gold-Fundstellen der vier Dateien vorher = nachher (Vergleich alter/neuer Stand); Gold nur als `var(--wl-…)`.

## Zum Entscheiden

1. Ist die flache Karte so richtig, oder lieber die dunkle Kopfzeile wie „Gesamturteil“?
2. Der Pass-Abriss mit dem (leeren) QR ist weg. Soll er zurück?
3. In der Bestand-Ansicht der Seitenleiste wird die Objektliste kürzer, solange der Live-Score steht (zuklappbar).
