# Mietspiegel-Ernte 05.12.2026

Dauerauftrag Marcel 05.12.2026 („neben bei durchgehend ernten“). Nur Dateien, keine Datenbank, kein Prod, kein Chrome.
Rechtsgruppen nach `Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md` (a Gemeinde/GAA qualifiziert, b Verband, c Gemeinde einfach).

## Ausgangslage: die Backlog-Liste war veraltet

Die Zeile „Darmstadt, Frankfurt, Karlsruhe, Heidelberg, Ulm, Essen, Münster, Koblenz, Hamm: frei, noch nicht geerntet“
(BACKLOG.md, Abschnitt Mietspiegel VV5) stimmte am 05.12. nicht mehr, gemessen an `werte/` und am Raster-Ordner:

| Stadt | Stand vor dieser Ernte |
|---|---|
| Darmstadt, Frankfurt, Karlsruhe, Heidelberg, Hamm, Kassel, Mainz | Wertedatei vorhanden (Karlsruhe, Heidelberg, Frankfurt mit Vorbehalt `freigabe: gesperrt`) |
| Essen, Münster, Koblenz, Ulm, Wiesbaden, Stuttgart (schon 2027/2028), Mannheim, Freiburg | Speicherverbot, Gruppe a bzw. c, Kalibrier-Raster lokal vorhanden |

## Geerntet

### Frei (Wertedatei im Repo)

| AGS | Gemeinde | Ausgabe | Gültig | Form | Prüfbeispiel |
|---|---|---|---|---|---|
| 05558004 | Ascheberg | Qualifizierter Mietspiegel 2026 (Neuaufstellung, Regression) | 01.12.2026–30.11.2028 | Tabelle 9 × 11 + Zu-/Abschläge €/m² | Berechnungsbeispiel S. 6 = 8,10 € |
| 05558008 | Billerbeck | dto. | dto. | dto. | 7,80 € |
| 05558012 | Coesfeld | dto. | dto. | dto. | 8,45 € |
| 05558016 | Dülmen | dto. | dto. | dto. | 8,45 € |
| 05558020 | Havixbeck | dto. | dto. | dto. | 8,70 € |
| 05558024 | Lüdinghausen | dto. | dto. | dto. | 8,00 € (Beispiel nennt „Lagezone III −0,20“, es gibt nur I/II, Betrag = Zone I) |
| 05558028 | Nordkirchen | dto. | dto. | dto. | 8,00 € |
| 05558032 | Nottuln | dto. | dto. | dto. | 8,25 € |
| 05558036 | Olfen | dto. | dto. | dto. | 8,20 € |
| 05558040 | Rosendahl | dto. (keine Lagezonen) | dto. | dto. | 7,25 € |
| 05558044 | Senden | dto. | dto. | dto. | 8,70 € |
| 12072240 | Ludwigsfelde | Qualifizierter Mietspiegel 2026 (ALP) | 15.11.2026–14.11.2028 | Tabelle, Sanierung/Barrierefreiheit als Ausstattungsachse, Genshagen als Lage | 3 Tabellenzellen + 1 Grenze |

Quelle Kreis Coesfeld: `https://www.kreis-coesfeld.de/media/GAA/Downloads/Mietspiegel/<Ort>_2026.pdf`, Übersicht
`…/gutachterausschuss-kreis-coesfeld/produkte/mietspiegel` („gültig seit dem 01.12.2026“). Die alten Links (`…/Downloads/<Ort>2024.pdf`)
liefern 404. Kein Rechtevorbehalt, kein Speicherverbot (alle elf Dokumente durchsucht). Tabelle aus `pdftotext -table`; gegengeprüft:
jede Baujahresspalte liegt in allen elf Zeilen um denselben Betrag über der ersten (additives Regressionsmodell), und alle elf
Berechnungsbeispiele werden vom Kern auf den Cent nachgerechnet. Zu-/Abschläge: Art (EFH +0,50, DHH/RH +0,10), Ausstattungsstufen
(−0,75 … +0,85), Modernisierungsgrad nur bis Baujahr 2001 (+0,45 / +1,30 / +2,30), Lagezonen je Ort. Spanne ±15 %; das Dokument rundet
sie auf 0,05 €, der Kern auf Cent (Prüfbeispiel deshalb nur mit Mittelwert).

Ludwigsfelde: Tabelle S. 9 am Druckbild abgelesen (Textschicht verschiebt Zeilen). Ohne Angabe gilt die geringere Sanierungsklasse und
kein barrierefreier Zugang; 1970–1989 ab 45 m² und bis 1948 ab 80 m² hat die Tabelle nur sanierte Felder (ohne Angabe kein Wert).
Noch nicht in der Kalibrierung: für Ludwigsfelde fehlt die Zensuszeile in `naeherung-zensus.json` (nur über `--holen` von Staging, nicht
gemacht: Auftrag ohne Datenbank).

### Gesperrt, Gemeinde-Herausgeber (Raster nur lokal, nie git)

| AGS | Gemeinde | Gruppe | Raster | Status |
|---|---|---|---|---|
| 09179145 | Puchheim | a | `Dateien/Mietspiegel-Kalibrierung/raster-wartet-zensus/09179145.json` (Basis S. 9 + Baujahr % S. 11, am Druckbild, Tabellen sind Bilder) | **noch nicht im Raster-Ordner**: ohne Zensuszeile in `naeherung-zensus-gesperrt.json` geht es nicht in die Kalibrierung, und `mietmodell-pruefen` K verlangt das für jedes Raster. Nach der nächsten Zensus-Ergänzung nach `raster/` verschieben, `zensus-ergaenzen.mjs`, `sv-aktualisieren.mjs`, dann scp |

**Neue Raster für die Server (scp): keines.** Puchheim erst nach der Zensus-Ergänzung.

### Verband (nie)

Köln, Düsseldorf, Ratingen, Castrop-Rauxel: Gruppe b, keine Datei, kein Raster (unverändert).

## Nicht geerntet, mit Grund

| Gemeinde | Grund |
|---|---|
| Wuppertal (neu ab 01.12.2026, gültig bis 30.11.2028, Mittel 7,45 €/m² laut Pressemitteilung 04.11.2026) | wuppertal.de liefert hinter einer Cloudflare-Abfrage nur 403 (WebFetch und curl). Neue PDF-Adresse unbekannt. **Marcel: PDF einmal im Browser laden und in den Arbeitsordner legen**, dann ernte ich sie |
| Dortmund 2027 | noch nicht veröffentlicht (Stand 05.12.2026: Mietspiegel 2025/2026 bis 31.12.2026) |
| Gladbeck (75.499 EW) | Ausgabe 2022 (Pflichtexemplar ULB Münster) trägt ein Speicherverbot, Gruppe a. Die Fortschreibung 2024 (VPI-Faktor 1,1213, nur Sekundärquelle) ist auf gladbeck.de nicht mehr abrufbar. Ein Raster aus 2022 würde über M8 einen veralteten Einzelwert ausgeben, deshalb keins. Verzeichnis: `werte_nutzung: verboten` mit Beleg nachgetragen |
| Schwedt/Oder | Tabelle ohne Wohnflächenachse mit sechs Merkmalen (Lage, Modernisierungsgrad, Balkon, Aufzug, energetische Beschaffenheit); ohne Standardklassen im Dokument nicht ohne Annahmen abbildbar |
| Emden, Aurich (GAA Aurich) | Stützpunkt-Raster (Baujahr 1955 … 2015 × 40 … 120 m²) mit Interpolation, getrennt nach Vermietergruppe; der Kern interpoliert nicht. Braucht eine Stützpunkt-Form in `werte.js` |
| Brandenburg an der Havel (a) | fünf Lagen nach Adresse, Zustand statt Baujahr; ohne Standardlage kein Rasterwert |
| Zwickau (c) | sechs Ausstattungsklassen nach Punkten, viele leere Felder, kein Standard |
| Friedrichshafen (a) | Seite verlangt ein JavaScript-Cookie, nicht umgangen |
| Greifswald (a) | städtische Website „nur stark eingeschränkt verfügbar“ |
| Gummersbach | nur Online-Rechner des Kreises |
| Pforzheim | Punkte-Mietspiegel (Kern rechnet Punkte nicht) |
| Tübingen | Nachfolger der Ausgabe 2024 (abgelaufen 30.11.2026) nicht gefunden |

Nächste Kandidaten (abgelaufen bzw. läuft am 31.12.2026 aus): Tübingen, Görlitz, Cottbus, Herne, Düren, Karlsruhe, Dresden, Rastatt, Coswig.

## Ableitungen (Reihenfolge nach CLAUDE.md)

| Werkzeug | vorher | nachher |
|---|---|---|
| `mietspiegel-naeherung-ableiten` (LOO, klassen_faktor, Raster) | 8,4 % (Normwohnung 6,4 %) | 8,5 % (Normwohnung 6,3 %), Faktor 1,122, n 207 |
| dto., Marktmiete-Beimischung | Gewicht Gemeinde 0,25 / Kreis 0,25, MAPE 8,4 → 8,3 % | **nicht mehr übernommen** (8,5 → 8,5 %, kein Gewinn), Block `marktmiete` entfällt |
| dto., Spanne | oben ×1,13, unten ×0,873 | oben ×1,139, unten ×0,866 |
| `mietmodell-regional-ableiten`, Verfahren s (Felder-Median / Normwohnung) | 6,20 % / 5,25 % | 6,36 % / 5,25 % |
| dto., Bundesfaktor a (Vergleich) | 6,50 % / 5,27 % | 6,65 % / 5,25 % |
| `mietmodell-form-ableiten` (beta 0,6 + Klasse), dichtes Raster | 7,32 → 6,85 % | 7,38 → 6,99 % |
| dto., Standardraster | 6,19 → 6,13 % | 6,35 → 6,26 % |

**Lesart:** Die Fehlerzahlen steigen leicht, weil der Prüfsatz härter geworden ist, nicht weil das Modell schlechter rechnet: elf
Kalibrierstädte tragen jetzt Mieten 2026 statt 2024, der Abstand zum Zensus 2022 wächst, und schon der unveränderte Bundesfaktor (a)
misst 6,65 statt 6,50 %. Der Gewinn der Region gegenüber dem Bund bleibt gleich (0,30 → 0,29 Prozentpunkte), die Formkorrektur
senkt weiterhin beide Raster. Zu beachten: die Beimischung der amtlichen Marktmiete (25 % Gemeinde, 25 % Kreis) fällt nach der Regel
des Werkzeugs weg, weil sie auf dem neuen Prüfsatz nichts mehr bringt; das ändert die Näherung in allen Gemeinden ohne Mietspiegel leicht.

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen` | 0 |
| `mietspiegel-verzeichnis-pruefen` | 0 |
| `mietspiegel-naeherung-ableiten --pruefen` | 0 |
| `mietmodell-regional-ableiten --pruefen` | 0 |
| `mietmodell-pruefen` (A–M, mit `MIETMODELL_KAL` auf den Raster-Ordner des Hauptrepos) | 0 |
| `mietanker-pruefen` | 0 (Sollwert N Oberwert 6,89 → 6,95 nachgezogen, Spannenfaktor 1,13 → 1,139) |
| `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen` | 0 |
| `hauszuschlag-ableiten` (neu geschrieben, Mediane unverändert: EFH 10,5 %, nur Familie Kreis Coesfeld neu benannt und p25/min verschoben) | – |
| `dhh-pruefen` | 1, L nach `hauszuschlag-ableiten` grün; offen G (2) und I (1): Quick-Check-Punkte und `_einh` beim RH, Altbefund, berührt keine Mietspiegel-Datei |
| `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `mcp-pruefen`, `mcp-werkzeuge-pruefen`, `objekt-mapper-pruefen`, `zwei-scores-pruefen` | 0 |
| `miete-zusatz-pruefen` | 1, Altbefund: 16 rote Punkte im Teil A (Quick-Check `_qcMietpotenzial` liefert null), berührt keine Mietspiegel-Datei |
