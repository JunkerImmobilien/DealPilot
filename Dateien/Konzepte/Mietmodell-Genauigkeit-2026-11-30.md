# DealPilot-Mietmodell: Genauigkeit gegen die echten Mietspiegel

Stand 30.11.2026 · Fork M3 · Messung: tools/mietmodell-regional-ableiten.mjs, Leave-one-Familie-out

## Grundlage

- 222 Städte mit Mietspiegel und Zensusmiete: 202 freie, 20 gesperrte gemeindliche (Gruppen a und c, Rechtevorbehalt im Register). Mietspiegel mit Speicherverbot liegen nicht im Register und sind nicht gemessen.
- Je Stadt das Raster Baujahr 1955 bis 2005 × 50, 70, 90 m² (zusammen 3979 Felder), dazu die Normwohnung Baujahr 1975, 70 m².
- Jede Stadt wird vorhergesagt, ohne dass ihr eigener Mietspiegel und alle Mietspiegel desselben Herausgebers mitrechnen (Leave-one-Familie-out). Fehler = Abweichung der Vorhersage vom Mietspiegel-Mittelwert.
- Die amtliche Marktmiete (Gewicht 25 % in der App) ist in dieser Messung nicht enthalten.
- Die Konzeptmessung R8 (3,7 % gegen 5,0 %) war zu günstig: Gemeinden desselben Herausgebers (Region Hannover, Kreis Coesfeld) sagten sich dort gegenseitig voraus.

## Kernzahlen

| Verfahren | Median Feld | Mittel Feld | unter 5 % | unter 10 % | Median Normwohnung |
|---|---|---|---|---|---|
| Heute: Bundesfaktor 1,123 | 6,8 % | 8,5 % | 37 % | 68 % | 5,6 % |
| Regional aus freien Mietspiegeln (eingebaut) | 6,5 % | 8,3 % | 40 % | 69 % | 5,0 % |
| Regional mit gesperrten Gemeinde-Mietspiegeln | 6,5 % | 8,3 % | 39 % | 68 % | 5,2 % |
| wie b mit Landesstufe (verworfen) | 6,8 % | 8,5 % | 38 % | 67 % | 5,2 % |

Eingebaut ist b: Kreis bzw. Regierungsbezirk mit mindestens 4 Herausgeber-Familien, zum Bundesfaktor geschrumpft (K = 2). c ist gemessen nicht besser als b. Die gesperrten Gemeinde-Mietspiegel gehen deshalb nicht in die Nachbarschaft ein, nur als eigener Faktor ihrer Gemeinde.

## Nach Stufe (Städte, die in b diese Stufe bekommen, gegen heute)

| Stufe | Städte | heute Median | regional Median | heute unter 5 % | regional unter 5 % |
|---|---|---|---|---|---|
| Kreis | 20 | 5,0 % | 4,9 % | 50 % | 51 % |
| Regierungsbezirk | 122 | 6,8 % | 6,2 % | 37 % | 42 % |
| keine Gruppe, Bundesfaktor | 80 | 7,4 % | 7,4 % | 34 % | 34 % |
| Land (nur Test d) | 52 | 7,4 % | 9,0 % | 33 % | 26 % |

## Nach Land (Median Feld)

| Land | Städte | heute | regional (b) | mit gesperrten (c) |
|---|---|---|---|---|
| BB | 3 | 6,1 % | 6,1 % | 6,1 % |
| BW | 9 | 5,5 % | 5,5 % | 5,5 % |
| BY | 12 | 7,5 % | 7,5 % | 7,5 % |
| HB | 1 | 20,2 % | 20,2 % | 20,2 % |
| HE | 20 | 7,5 % | 7,4 % | 7,4 % |
| HH | 1 | 9,5 % | 9,5 % | 9,5 % |
| NI | 31 | 7,5 % | 7,5 % | 7,5 % |
| NW | 126 | 6,4 % | 5,9 % | 6,0 % |
| RP | 5 | 5,7 % | 5,7 % | 5,7 % |
| SH | 4 | 8,3 % | 8,3 % | 8,3 % |
| SL | 1 | 6,5 % | 6,5 % | 6,5 % |
| SN | 4 | 12,4 % | 12,4 % | 12,4 % |
| ST | 1 | 5,0 % | 5,0 % | 5,0 % |
| TH | 4 | 4,9 % | 4,9 % | 4,9 % |

## Nach Stadtgröße (Median Feld)

| Einwohner | Städte | heute | regional (b) | mit gesperrten (c) |
|---|---|---|---|---|
| unter 20.000 | 65 | 7,6 % | 7,2 % | 7,4 % |
| 20.000 bis 50.000 | 75 | 6,6 % | 6,2 % | 6,3 % |
| 50.000 bis 100.000 | 48 | 7,0 % | 6,9 % | 6,8 % |
| 100.000 bis 500.000 | 28 | 5,3 % | 5,3 % | 5,4 % |
| ab 500.000 | 6 | 10,2 % | 9,1 % | 9,2 % |

## Größte Ausreißer (regional b, Median der Felder je Stadt)

| Stadt | Land | gesperrt | heute | regional |
|---|---|---|---|---|
| Zirndorf | BY | nein | 57,7 % | 57,7 % |
| Otterndorf | NI | nein | 22,4 % | 22,4 % |
| Cuxhaven | NI | nein | 22,2 % | 22,2 % |
| Bremen | HB | nein | 20,2 % | 20,2 % |
| Leipzig | SN | ja | 18,2 % | 18,2 % |
| Hallenberg | NW | nein | 15,2 % | 17,6 % |
| Wachtendonk | NW | nein | 17,0 % | 16,5 % |
| Medebach | NW | nein | 15,0 % | 15,9 % |
| Garching b. München | BY | nein | 15,5 % | 15,5 % |
| Isernhagen | NI | nein | 15,0 % | 15,0 % |

## Gesperrte Gemeinde-Mietspiegel mit eigenem Faktor

Für 20 Gemeinden mit gesperrtem gemeindlichem Mietspiegel nimmt das Modell den eigenen Quotienten der Stadt (eine Zahl, nie eine Tabellenzelle). Gemessen an ihren eigenen Feldern, also nicht vorhergesagt: Median 4,4 % (heute 6,8 %, regional ohne eigene Zahl 6,9 %), Normwohnung 3,1 %. Der Rest ist die Form des Zensus-Modells (Baujahr × Größe), die der eigene Faktor nicht korrigiert.

## Was nicht messbar ist

Gemessen werden kann nur, wo es einen Mietspiegel gibt. Die Orte, für die das Modell gebraucht wird, haben keinen. Sie sind im Schnitt kleiner: Bei Städten unter 20.000 Einwohnern liegt der Median-Fehler heute bei 7,6 %, regional bei 7,2 %. Für kleine Orte ohne Mietspiegel ist mindestens dieser Fehler zu erwarten, eher mehr, weil der Zensus dort auf wenigen Wohnungen beruht. Der regionale Faktor wirkt nur, wo Kreis oder Regierungsbezirk mindestens vier unabhängige freie Mietspiegel haben (heute 2 Kreise, 8 Regierungsbezirke, vor allem NRW, Hessen, Teile Niedersachsens und Rheinland-Pfalz). Sonst bleibt es beim Bundesfaktor.

## Interne Liste der gesperrten Gemeinden in der Messung

- Wolfenbüttel (NI, 03158037): heute 5,2 %, regional 5,2 %
- Viersen (NW, 05166032): heute 11,2 %, regional 13,0 %
- Brühl (NW, 05362012): heute 8,6 %, regional 9,3 %
- Recklinghausen (NW, 05562032): heute 7,4 %, regional 6,2 %
- Warendorf (NW, 05570052): heute 4,9 %, regional 2,9 %
- Detmold (NW, 05766020): heute 5,9 %, regional 6,7 %
- Minden (NW, 05770024): heute 9,9 %, regional 9,2 %
- Hagen (NW, 05914000): heute 3,9 %, regional 6,3 %
- Heilbronn (BW, 08121000): heute 5,1 %, regional 5,1 %
- Altlußheim (BW, 08226003): heute 8,4 %, regional 8,4 %
- Brühl (BW, 08226009): heute 5,2 %, regional 5,2 %
- Eppelheim (BW, 08226018): heute 10,7 %, regional 10,7 %
- Hockenheim (BW, 08226032): heute 4,5 %, regional 4,5 %
- Ketsch (BW, 08226037): heute 4,9 %, regional 4,9 %
- Oftersheim (BW, 08226062): heute 2,8 %, regional 2,8 %
- Plankstadt (BW, 08226063): heute 4,1 %, regional 4,1 %
- Schwetzingen (BW, 08226084): heute 9,9 %, regional 9,9 %
- Regensburg (BY, 09362000): heute 6,6 %, regional 6,6 %
- Herzogenaurach (BY, 09572132): heute 6,7 %, regional 6,7 %
- Leipzig (SN, 14713000): heute 18,2 %, regional 18,2 %
