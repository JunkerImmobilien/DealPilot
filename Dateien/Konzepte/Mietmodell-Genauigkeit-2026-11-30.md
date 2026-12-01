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


## M4 · Abgleichsfaktoren aus Mietspiegeln mit Speicherverbot (01.12.2026)

Marcel 30.11.2026: „ja mach das“. Aus Mietspiegeln mit Speicherverbot, deren Herausgeber eine Gemeinde ist (Gruppen a und c), liegt je Gemeinde nur EIN Quotient in `marktbericht/backend/src/lib/mietspiegel/naeherung-speicherverbot.json`: Median über die Rasterfelder (Baujahr 1955 bis 2005 × 50/70/90 m²) von Mietspiegel-Mittelwert bzw. Basismiete (nur Baujahrszuschlag, keine Merkmalszuschläge) geteilt durch das Zensus-Modell. Die Tabellen wurden am 01.12.2026 einmal gelesen (Text bzw. Bild) und danach gelöscht. In der Datei stehen keine Tabellenzellen. Nach außen nur „DealPilot-Näherung, abgeglichen an …“.

**Genutzt: 61 Gemeinden** (von 94 Gemeinde-Mietspiegeln mit Speicherverbot): Aalen, Augsburg, Backnang, Bad Waldsee, Baden-Baden, Bremerhaven, Buxtehude, Böblingen, Celle, Dachau, Delmenhorst, Dessau-Roßlau, Duisburg, Erding, Essen, Esslingen am Neckar, Ettlingen, Feucht, Flensburg, Freiberg, Freiburg im Breisgau, Freising, Fulda, Göppingen, Halle (Saale), Hameln, Hennef (Sieg), Hoyerswerda, Kiel, Koblenz, Landshut, Lauf a.d.Pegnitz, Laupheim, Leverkusen, Ludwigsburg, Ludwigshafen am Rhein, Mannheim, Münster, Neckarsulm, Neu-Ulm, Neumarkt in der Oberpfalz, Nürtingen, Offenburg, Pfaffenhofen a.d.Ilm, Plauen, Radolfzell am Bodensee, Ravensburg, Reinbek, Salzgitter, Schwabach, Sindelfingen, Speyer, Straubing, Stuttgart, Villingen-Schwenningen, Wangen im Allgäu, Wismar, Worms, Würzburg, Zweibrücken, Überlingen.

**(d) Messung**
- Leave-one-Familie-out an den 222 Städten mit Rasterpunkten, Verfahren s (frei plus Speicherverbot-Quotienten in Kreis bzw. Region): Feld-Median 6,50 % (unter 5 %: 40 %), Normwohnung 5,11 %. Zum Vergleich (a) 6,82 % (unter 5 %: 37 %), Normwohnung 5,59 %, (b) 6,49 % (unter 5 %: 40 %), Normwohnung 5,05 %, (c) 6,56 % (unter 5 %: 39 %), Normwohnung 5,23 %.
- s ist nicht besser als b, die Quotienten gehen deshalb **nicht** in die Nachbarschaft ein (`mit_speicherverbot: false`), nur als eigener Faktor ihrer Gemeinde.
- An der eigenen Stadt (feste Messung, nicht vorhergesagt, 1.085 Felder): Bundesfaktor 5,86 % (unter 5 %: 45 %), Normwohnung 4,21 %, regional heute 5,92 % (unter 5 %: 45 %), Normwohnung 4,31 %, eigener Faktor 3,22 % (unter 5 %: 67 %), Normwohnung 2,31 %.
- Quotienten zwischen 0,96 (Celle) und 1,28 (Dachau), Bundesfaktor 1,123.

**Bestand Prod:** 0 Objekte in diesen Gemeinden (PLZ der 72 Prod-Objekte gegen die Gemeindeschlüssel, nur lesend).

**Zweite Runde** (33 Gemeinde-Mietspiegel mit Speicherverbot nicht gelesen):
- kein PDF über den Link gefunden (Seite oder Online-Rechner): Reutlingen, Schwäbisch Gmünd, Friedrichshafen, Waiblingen, Greifswald, Stralsund, Göttingen, Hildesheim, Nordhorn, Bad Salzuflen, Neustadt an der Weinstraße
- geladen war nur Methodenbericht oder Dokumentation, keine Werttabelle: Konstanz, Nürnberg, Chemnitz, Allensbach, Reichenau
- Bild-PDF oder Tabelle nicht im Textauszug gefunden, nicht bearbeitet: Aschaffenburg, Passau, Braunschweig, Remscheid, Arnsberg, Wesel, Hilden, Pirna, Weiden in der Oberpfalz, Puchheim
- Layout nicht eindeutig zuordenbar (Spalten oder Klassen): Brandenburg an der Havel, Wiesbaden, Zwickau, Rheinstetten
- Punkte-Mietspiegel, nicht bearbeitet: Kaiserslautern, Neuwied, Magdeburg
- dazu die 48 Formel-Städte mit Speicherverbot aus M5 (`Dateien/Register/Formel-Mietspiegel-Rechte-2026-12-01.md`), soweit nicht oben genutzt.

## M6 · zweite Runde Speicherverbot (01.12.2026)

24 weitere Gemeinden mit Speicherverbot (nur Gemeinde-Herausgeber, Gruppen a und c) haben einen eigenen Abgleichsfaktor. Gelesen wurde einmal, danach wurden PDFs, Bilder und Zwischentabellen gelöscht. In `naeherung-speicherverbot.json` stehen nur Quotient, Zahl der Felder, Streuung, Link, Stand, Gruppe und Vermerk (jetzt 85 Gemeinden).

Neu mit Faktor: Reutlingen 1,113 · Konstanz 1,090 · Allensbach 1,099 · Reichenau 1,054 (gemeinsamer Mietspiegel, eine Familie) · Waiblingen 1,185 · Ingolstadt 1,059 · Aschaffenburg 1,130 · Wiesbaden 1,137 · Stralsund 1,221 · Braunschweig 0,957 · Göttingen 1,018 · Remscheid 1,026 · Arnsberg 1,085 · Wesel 0,915 · Hilden 1,107 · Bad Salzuflen 1,100 · Kaiserslautern 1,148 · Neuwied 1,151 · Neustadt a. d. W. 1,146 · Pirna 1,075 · Weiden 1,055 · Rheinstetten 0,997 · Ulm 1,117 · Chemnitz 1,082.

Nicht gelesen (Rest, Grund):
- Nürnberg: nur Dokumentation mit Basistabelle, Baualterszuschläge nicht auffindbar
- Magdeburg: Punkte-Mietspiegel ohne genannte Normausprägung
- Zwickau: Tabelle nach Ausstattungsklassen ohne Normausprägung
- Brandenburg a. d. H.: Tabelle nach Lage und Zustand ohne Baujahr, Normlage unklar
- Nordhorn: nur Tabellen je Stadtteil, keine Gesamttabelle
- Puchheim: Formel ohne lesbare Basistabelle
- Hildesheim: kein Tabellenwerk im geladenen Dokument
- Passau: Bild-PDF ohne Textebene, nicht abgelesen
- Schwäbisch Gmünd, Friedrichshafen, Greifswald: kein Dokument über amtliche Quellen gefunden

Genauigkeit (Leave-one-Familie-out, 222 Städte mit freiem Mietspiegel, Feld-Median): a Bundesfaktor 6,82 % · b regional frei 6,49 % · c mit gesperrten 6,56 % · s mit Speicherverbot-Quotienten 6,46 %. Damit ist s nach der Regel im Ableitungswerkzeug (Median besser als b) jetzt in Kreis und Region eingebaut (`mit_speicherverbot: true`, 17 statt 8 Regionen). Die Normwohnung (1975, 70 m²) ist mit s etwas schlechter (5,31 gegen 5,05 %).

An der eigenen Stadt der 24 neuen Gemeinden (427 Felder, keine Vorhersage): Bundesfaktor 6,30 % · regional heute 6,33 % · eigener Faktor 3,76 % (unter 5 %: 41 / 41 / 60 %).

Bestand Prod (nur lesend, über PLZ): 35 Objekte mit geändertem Faktor, alle unter 6 %. Größte Änderung −5,8 % (PLZ 01640), Konstanz −2,9 %, alle anderen unter 1,1 %. Wirkt nur dort, wo die Näherung rechnet.

## M7 · Formkorrektur und gespeicherte Raster (01.12.2026, v5627, Prod)

Marcel 01.12.2026: „können wir noch genauer werden? mach das wir dürfen auch speichern“ und „mach das mit den mieten ganz genau“.

**Gespeichert:** 45 von 85 Gemeinde-Mietspiegeln mit Speicherverbot neu gelesen und als Raster gespeichert, NUR LOKAL (Dateien/Mietspiegel-Kalibrierung, in .gitignore). Ins Repo und auf den Server gehen nur Quotienten und Formfaktoren. Gegenprobe gegen die M4/M6-Quotienten: 38 von 45 auf ±1 %, die übrigen am Seitenbild geprüft (Stuttgart +6,1 %, Sindelfingen −4,3 %, Ingolstadt −3,4 %, Ludwigshafen +2,8 %, Leverkusen +2,1 %, Villingen −1,3 %, Worms +1,1 %).

**Formkorrektur (eingebaut):** basis × (Zensus Größe / gesamt)^(0,5 − 1) × c[Klassenpaar] / 0,9915, 48 Klassenpaare, bundesweit.

| Messung (Leave-one-Familie-out, 268 Städte, 157 Familien) | Median | Mittel | unter 5 % | Normwohnung |
|---|---|---|---|---|
| dichtes Raster (Bj 1950–2018 × 35–120 m²), heute | 7,38 % | 9,76 % | 35 % | |
| dichtes Raster mit Formkorrektur | 6,85 % | 8,72 % | 38 % | |
| Standardraster (1955–2005 × 50/70/90), heute | 6,24 % | 7,87 % | 41 % | 5,37 % |
| Standardraster mit Formkorrektur | 6,15 % | 7,87 % | 42 % | 5,32 % |

Zum Vergleich der frühere Stand auf 223 Städten (Standardraster): 6,33 % (MT1). Das Standardraster misst nur 18 Punkte je Stadt, das dichte Raster rund 600 und trifft die Lage echter Objekte besser.

**Eigene Stadt (gesperrte Gemeinde mit eigenem Faktor, nicht vorhergesagt):** 3,44 % Median, Normwohnung 1,92 % (vorher 4,32 % bzw. 2,99 %).

**Verworfen (mit Zahl):**
- Regionale Formkorrektur (Nord/West/Mitte/Süd/Ost, geschrumpft): 6,39 % statt 5,98 % (Experiment Standardraster).
- Korrektur nur an den 18 Gitterpunkten gelernt: zwischen den Punkten keine Wirkung (Testraster 6,95 → 6,95 %).
- Exponent 0,4: dicht 6,87 %, Standard 6,23 % (schlechter als 0,5).
- Niveau aus Zensusniveau bzw. Einwohnerzahl: Korrelation −0,06 bzw. −0,10, Regression 6,88 % statt 6,33 %.
- Angebotsmieten als Prädiktor: auf Staging nur 15 Gemeinden gemessen, zu dünn.

**Ausreißer (Ursache):** Zirndorf, Tabelle stimmt mit dem PDF, der einfache Mietspiegel liegt rund ein Drittel unter der Zensus-Bestandsmiete der Stadt. Cuxhaven/Otterndorf und Bremen: Basismiete ohne die Ausstattung einer typischen Wohnung (Heizung bzw. Bodenbelag, Dusche, Verglasung). Leipzig: echter Niveauunterschied. Noch nicht aus der Kalibrierung genommen (Entscheidung offen, siehe Bericht).

**Offen:** 40 Mietspiegel mit Speicherverbot noch nicht neu gelesen (Liste in naeherung-speicherverbot.json ohne kalibrier_raster). Gemessen ist nur bis 120 m² und 1950–2018, der Exponent wirkt auch darüber.

## M7 Runde 2 · alle 85 Speicherverbot-Mietspiegel und Nürnberg (01.12.2026 nachts, v5627b)

Gelesen und lokal gespeichert: alle 85 Gemeinde-Mietspiegel mit Speicherverbot und Nürnberg (Broschüre 2026). Nicht lesbar, mit Grund: Magdeburg, Zwickau, Brandenburg a. d. H. (keine Normausprägung), Puchheim (Formel ohne Basistabelle), Nordhorn (nur Stadtteile), Hildesheim (kein Tabellenwerk), Passau (Bild-PDF), Friedrichshafen und Greifswald (Browser-Prüfung, nicht umgangen), Schwäbisch Gmünd (kein Dokument). Gegenprobe Runde 2: 39 von 40 auf ±1 % am alten Quotienten, Neustadt a. d. W. −6,0 % (Dokument hinter dem Link ist von 2023, am Bild bestätigt).

| Messung (Leave-one-Familie-out, 309 Städte, 197 Familien) | Median | Mittel | unter 5 % | Normwohnung |
|---|---|---|---|---|
| dichtes Raster, ohne Formkorrektur | 7,32 % | 9,69 % | 36 % | |
| dichtes Raster, mit Formkorrektur (beta 0,5, 48 Klassenpaare, k 0,993) | 6,81 % | 8,67 % | 38 % | |
| Standardraster, ohne | 6,20 % | 7,83 % | 41 % | 5,31 % |
| Standardraster, mit | 6,17 % | 7,81 % | 42 % | 5,19 % |
| eigene Stadt mit eigenem Faktor (nicht vorhergesagt, ohne Form) | 3,45 % | 4,72 % | 64 % | 2,31 % |

Exponent 0,4 bis 0,9 jeweils schlechter oder gleich (0,6: 6,82 %, 0,4: 6,83 %), übernommen bleibt 0,5. Die Ausreißer (Zirndorf, Cuxhaven/Otterndorf, Bremen, Leipzig) sind weiter in der Kalibrierung, Marcel entscheidet.
