# Mietspiegel-Ernte 05.12.2026, Runde 2

Dauerauftrag Marcel 05.12.2026 („neben bei durchgehend ernten“). Nur Dateien, keine Datenbank, kein Prod, kein Chrome.
Vorgänger: `Dateien/Register/Ernte-2026-12-05-mietspiegel.md`. Rechtsgruppen nach `Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md`.

## Geerntet (frei, Wertedatei)

| AGS | Gemeinde | Ausgabe | Gültig | Form | Prüfung |
|---|---|---|---|---|---|
| 08416041 | Tübingen | Qualifizierter Mietspiegel 2026 = Fortschreibung des Mietspiegels 2024 nach VPI (S. 3) | 01.12.2026–30.11.2028 | Tabelle Wohnfläche × Baujahr + Punkte (unverändert) | alle 420 Basismieten aus der Wortlage (Poppler `pdftotext -bbox`) gelesen; Quotient zu 2024 1,0473–1,0483 in jeder Zelle (nur Rundung), Tabelle 2 Punktwerte wörtlich gleich, letzte Baujahresklasse jetzt 2023–2026 |
| 09184119 | Garching b. München | Qualifizierter Mietspiegel 2026, Neuerstellung (EMA) | 01.12.2026–30.11.2028 | neu `tabelle`: Wohnfläche (35–140 m², kaufmännisch gerundet) × Baujahr (bis 2026), Punkte = % | Anwendungsbeispiel S. 11 (84 m², Bj 1979, +18/−6 Punkte = 12,61 €/m²) vom Kern auf den Cent; Zuschlag/Abschlag nach der Spalte im Druckbild (Wortlage x ≈ 403 bzw. 442) |

Garching-Merkmale nach der Regel aus Runde 1 benannt: `unsaniert_seit_2012` (−4, nur Bj bis 1979), `teilsaniert_seit_2012` (+5),
nur die oberste Stufe `umfassend_modernisiert` (+10, Bj ab 1990) trägt „modernis“ und greift damit ab 18 Punkten Anlage 2
automatisch. Die Datei 2024 hieß den Abschlag noch `ohne_modernisierung_seit_2012` (wäre ab 18 Punkten fälschlich gezogen
worden); in keiner anderen Wertedatei gibt es einen negativen „modernis“-Wert.

Beide ohne Rechtevorbehalt und ohne Speicherverbot (Impressum und Text durchsucht). Verzeichnis-Sätze nachgezogen.

**Haus-Zuschlag Garching sinkt von +10 % (2024) auf +3 Punkte (2026).** Das zieht den bundesweiten Median in
`haus-zuschlag.json` (`hauszuschlag-ableiten`): EFH/ZFH/RH 10,5 → 9,3 %, DHH 10 → 9,6 %, Median aller Familien 9,6 → 9,2 %.
Das ist die Rechnung des Werkzeugs auf den neuen Daten, kein Fehler, wirkt aber in allen Gemeinden ohne eigene Hausregel.

## Vorbereitet, nicht scharf: Dresden 2027

Der Dresdner Mietspiegel 2027 ist erschienen (`https://www.dresden.de/media/pdf/sozialamt/Mietspiegel_Dresden_2027.pdf`,
November 2026, qualifiziert anerkannt 26.10.2026), **gilt aber erst ab 01.01.2027**. Bis dahin ist 2025 die geltende
Vergleichsmiete; der Kern kennt keinen Stichtag je Datei und würde die neuen Werte sofort ausgeben (Mieterhöhungs- und
Mietrechtsrechnung im Dezember rund 5 % zu hoch). Deshalb:

- `werte/14612000.json` bleibt 2025.
- Fertige Datei: `Dateien/Register/Mietspiegel-vorbereitet/14612000-ab-2027-01-01.json` (Prüfer grün, als sie im
  Werte-Ordner lag), Verzeichnisfelder daneben in `…-ab-2027-01-01.verzeichnis.json`.
- Inhalt: Indexanpassung, nur Tabelle 1 neu (126 Basismieten 25–150 m² aus der Wortlage, die Textschicht verschiebt die
  rechte Tabellenhälfte; Quotient zu 2025 1,0493–1,0508), Faktoren der Tabellen 2–8 und Spanne −14/+15 % unverändert
  (Zahlen beider Ausgaben verglichen), Seitenangaben auf die neue Broschüre umgestellt. Enddatum nennt die Broschüre nicht.
- **Am 01.01.2027 übernehmen**, dann Ableitungen und Prüfer (Backlog-Punkt angelegt).

## Kandidaten ohne neue Ausgabe (Stand 05.12.2026)

| Gemeinde | Befund |
|---|---|
| Herne | Mietspiegel 2025 bis 31.12.2026, PDF unverändert (Last-Modified 10.12.2024), kein Nachfolger |
| Karlsruhe | 2025 bis 31.12.2026, Stadtseite ohne Nachfolger |
| Rastatt | 2025/2026 bis 31.12.2026, Stadtseite ohne Nachfolger |
| Coswig | 2025/2026 bis 31.12.2026, Stadtseite ohne Nachfolger |
| Düren | 2025 „für vier Jahre gültig“, Stichprobenanpassung zum 01.01.2027 angekündigt, noch nicht veröffentlicht |
| Görlitz | nur Ausgabe 2024 (ab 01.11.2024), keine 2026er Datei |
| Cottbus | Erhebung 2026 beendet, „neuer Mietspiegel voraussichtlich Ende 2026“ |
| Teltow | Neuerstellung „Mitte 2026“ angekündigt, Stadtseite führt weiter 2022 |
| Freiburg (Raster) | Fortschreibung zum 01.01.2027 angekündigt, Stadtseite nur per JavaScript, PDF nicht gefunden |
| Zirndorf, Aschersleben, Lahr, Heidenheim | kein neuer bzw. kein Mietspiegel gefunden |

## Systematische Suche, Ergebnis

Ab 50.000 Einwohnern ohne Wertedatei und ohne Raster bleiben: Pforzheim (Punkte), Lahr, Heidenheim, Grevenbroich, Gronau
(keiner bzw. unklar), Gummersbach (nur Online-Rechner), Gladbeck (veraltet), Zwickau, Schwedt; Verband nie. Gesperrte
Gemeinde-Mietspiegel ohne Raster: **Nordhorn 2026 (a)** hat elf Stadtgebietstabellen ohne Standardlage, wie Brandenburg
an der Havel kein Rasterwert ohne Annahme, nicht angelegt. Hildesheim (c) und Schwäbisch Gmünd (a) liegen ohne Zensuszeile
ohnehin in der Warteschlange (siehe unten).

**Neue Raster für die Server (scp): keines.**

## Zensus Puchheim und Ludwigsfelde: nur über Staging

Die Zensuszeilen der Gemeinden liegen lokal nicht vor. Im Repo gibt es nur `marktbericht/backend/data/zensus2022_kreise.csv`
(Kreisebene); `zensus-ergaenzen.mjs` und `sv-bau.mjs` lesen `zensus-gem.psv`, einen Abzug aus `mb.zensus_werte` auf Staging,
der nicht mehr da ist. Ergänzen geht nur über `node tools/mietspiegel-naeherung-ableiten.mjs --holen` bzw. einen neuen
`zensus-gem.psv` von Staging (ssh, nur SELECT). Nicht gemacht (Auftrag ohne Datenbank). Puchheim bleibt in
`raster-wartet-zensus/`.

## Rotpunkte dhh-pruefen und miete-zusatz-pruefen: Altbefund

Beide Prüfer auf dem Stand vor Commit `0322474e9` (also `bdba50a36`) laufen lassen:

| Prüfer | vor 0322474e9 | heute |
|---|---|---|
| `dhh-pruefen` | RC 1: G (2) „Quick-Check: Herkunftsregel der Punkte fehlt“, „Mietkette ohne Punkte gerufen“, I (1) „Quick-Check: _einh beim RH“ | dieselben drei |
| `miete-zusatz-pruefen` | RC 1: 16 rot, 72 grün, alle in Teil A (Quick-Check liefert null) | 16 rot, 72 grün |

Die Rotpunkte waren schon vor der Ernte da und berühren keine Mietspiegel-Datei. Nicht behoben.

## Ableitungen (Reihenfolge nach CLAUDE.md)

**Falle:** `mietmodell-regional-ableiten` liest die Raster aus `MIETMODELL_KAL`, sonst aus `Dateien/Mietspiegel-Kalibrierung/raster`
**unter der Wurzel des Arbeitsbaums**. Im Worktree gibt es den Ordner nicht (gitignored), die Ableitung lief beim ersten Mal
ohne Raster, und `mietanker-pruefen` wurde rot (N-Werte 6,10 → 6,12). Mit `MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`
neu gerechnet: Ergebnis gleich dem Vorgänger, `mietanker-pruefen` grün ohne Sollwertänderung.

| Werkzeug | Runde 1 | Runde 2 |
|---|---|---|
| `mietspiegel-naeherung-ableiten` | 8,5 % (Normwohnung 6,3 %), Faktor 1,122, n 207, Marktmiete nicht übernommen | 8,5 % (6,3 %), Faktor 1,122, n 207; **Marktmiete wieder übernommen** (Gemeinde 0,25 / Kreis 0,25, 8,5 → 8,4 %) |
| dto., Spanne | oben ×1,139, unten ×0,866 | unverändert |
| `mietmodell-regional-ableiten` (s / a) | 6,36 / 5,25 % · 6,65 / 5,25 % | unverändert |
| `mietmodell-form-ableiten` | beta 0,6 + Klasse | beta 0,6 + Klasse, dicht 6,98 %, Standard 6,24 % |
| `hauszuschlag-ableiten` | EFH 10,5 % | EFH 9,3 % (Garching) |

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen`, `mietspiegel-verzeichnis-pruefen` | 0 |
| `mietspiegel-naeherung-ableiten --pruefen`, `mietmodell-regional-ableiten --pruefen` | 0 |
| `mietmodell-pruefen` (mit `MIETMODELL_KAL` auf `…/raster`) | 0 |
| `mietanker-pruefen`, `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen` | 0 |
| `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `objekt-mapper-pruefen` | 0 |
| `dhh-pruefen` | 1, nur Altbefund G (2), I (1); L nach `hauszuschlag-ableiten` grün |
| `miete-zusatz-pruefen` | 1, Altbefund 16 rot in Teil A |
