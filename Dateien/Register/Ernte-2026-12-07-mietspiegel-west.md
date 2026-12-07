# Mietspiegel-Ernte 07.12.2026, Runde 8: West und Mitte (NW, HE, RP, SL)

Auftrag: zuerst Auftrag 1 aus `naechste-ernte-2026-12-05.md` für diese Länder (abgelaufene oder bis 31.03.2027 ablaufende
Mietspiegel), dann NW „offen“ (19) und „unklar“ (29), dann HE/RP/SL „offen“ und „unklar“. Nur Dateien geändert, keine
Datenbank, kein Server, kein Prod, kein Browser. Die Art-Klärung der „unklar“-Orte haben zwei Recherche-Teilagenten
gemacht, die tragenden Zitate (Kreis Borken, StädteRegion Aachen, Kreis Mettmann, Grevenbroich/Jüchen, Heiligenhaus)
sind selbst im PDF nachgelesen und mit PDF-Seite belegt.

## Ergebnis in Zahlen

| | Anzahl | Orte |
|---|---:|---|
| neue Wertedatei, frei | 2 | Wetter (Ruhr) 05954032, Herdecke 05954020 (ein gemeinsamer Mietspiegel) |
| neues Kalibrier-Raster | 0 | kein abrufbarer gesperrter Gemeinde-Mietspiegel ohne Raster in der Region (Gladbeck 2024 nicht abrufbar) |
| `unklar` → `keiner` (Kreisaussage, Marcels Regel 06.12.) | 4 | Borken, Vreden, Stadtlohn (GAA Kreis Borken), Baesweiler (GAA StädteRegion Aachen) |
| `unklar` → Art geklärt, keine Datei | 8 | Ahaus (einfach, Ausgabe 2023 nicht online), Erkrath, Haan, Mettmann, Wülfrath, Monheim (Verbands-Mietwerttabellen gegen Schutzgebühr), Heiligenhaus, Jüchen (Verband, Vorbehalt) |
| Auftrag 1: neue Ausgabe gefunden | 0 | Dortmund, Bochum, Herne, Koblenz, Siegburg, Sprockhövel, Haltern, Herzogenrath, Saarpfalz-Kreis: noch nichts Neues |
| bleibt `unklar`, Hinweis nachgezogen | 44 | NW 17, HE 27 (davon Main-Taunus 6 mit unbelegter Kreisaussage), RP 1, SL 1 |

Kennzahlen Arbeitsliste NW vorher → nachher (`mietspiegel-arbeitsliste.mjs`): fertig 152 → 154, unklar 29 → 17,
kein 8 → 12, nicht_frei 2 → 8 (Kreis Mettmann 5, Heiligenhaus), offen 19 → 19 (Wetter und Herdecke raus, Ahaus und
Jüchen rein, beide ohne Datei). HE/RP/SL unverändert (unklar 27/1/1). Gesamt: fertig 265 → 267, unklar 162 → 150,
kein 63 → 67, nicht_frei 2 → 8.

## Neue Wertedateien

**Wetter (Ruhr) und Herdecke**, Vergleichsmietentabelle gültig ab 01.12.2024, Laufzeit vier Jahren (bis 30.11.2028),
Anpassung nach zwei Jahren angekündigt (noch nicht erschienen).
- Art: einfacher Mietspiegel laut „Dokumentation gemäß § 4 Mietspiegelverordnung“ (PDF-S. 3). Fragebögen über die
  Städte verschickt, „Die beteiligten Vereine sowie die Städte Wetter und Herdecke haben den Mietspiegel anerkannt“.
  Also Gemeinde beteiligt, kein reiner Verbands-Mietspiegel. Download auf der Dienstleistungsseite der Stadt Herdecke.
- Rechte: kein Vermerk auf allen drei Seiten (Bild-PDF, am Druckbild gelesen).
- Form: 6 Baujahresklassen × Lage a/b/c, fett gedruckter Wert = mittel, darunter Spanne. In der Tabelle steht
  „Ausstattung“, die Erläuterung sagt aber a/b/c = einfache/mittlere/gute Wohnlage. Abgebildet als Lage, Standard
  mittel. Zuschläge Größe (Appartements bis 45 m², über 100/120 m²), Gäste-WC, fehlende Heizung, einfache Verglasung,
  fehlender Keller.
- **Wert Bj 1975, 70 m², mittlere Lage: 6,30 €/m² (5,70–6,90)**, PDF-S. 1. Kein Anwendungsbeispiel im Dokument,
  drei Tabellenzellen als Prüfbeispiele, `mietspiegel-werte-pruefen` RC 0.
- **Noch nicht in der Kalibrierung:** Zensuszeilen fehlen in `naeherung-zensus.json` (nur per
  `mietspiegel-naeherung-ableiten.mjs --holen` von Staging, ohne Server in dieser Runde nicht gelesen). Die Ableitung
  führt beide als „kein Zensus“.

## Je Ort (Art, Wert bei Bj 1975 / 70 m², Rechenbeispiel)

| Ort | AGS | Ergebnis | Wert 1975/70 m² | Beispiel |
|---|---|---|---|---|
| Wetter (Ruhr), Herdecke | 05954032, 05954020 | frei, Gemeinde beteiligt, **Wertedatei** | 6,30 (5,70–6,90) | keines im Dokument, Zellen getroffen |
| Mechernich | 05366028 | frei, Verband, von der Stadt veröffentlicht; **keine Datei** | um 60 m² 5,51–6,41, um 80 m² 5,41–6,41 (kein Wert für 70 m²) | keines |
| Siegburg | 05382060 | qualifiziert 2025, bis 31.12.2026; PDF auf beiden Adressen 404 | – | – |
| Gladbeck | 05562014 | verboten (Gemeinde, Gruppe a); Fortschreibung 2024 nicht abrufbar, kein Raster | – | – |
| Warstein | 05974044 | Verband, Stadt verweist nur; notiert | – | – |
| Gevelsberg, Ennepetal, Schwelm | 05954012/008/024 | reiner Verband, PDF nur bei Breckerfeld; notiert | – | – |
| Kreis Viersen (Willich, Nettetal, Kempen, Tönisvorst), Jülich, Beckum | | schon Raster (Runde 6), Status „OFFEN“ nur weil keine Wertedatei | – | – |
| Oberberg (Gummersbach, Wiehl, Lindlar, Wipperfürth, Radevormwald) | | nur Online-Rechner, am 06.12. geprüft, nicht wiederholt | – | – |
| Borken, Vreden, Stadtlohn | 05554012/068/056 | **keiner** (GMB 2026 GAA Kreis Borken, PDF-S. 203: „nur in der Stadt Ahaus“) | – | – |
| Baesweiler | 05334008 | **keiner** (GMB 2026 GAA StädteRegion Aachen, PDF-S. 119: „für die Stadt Baesweiler ist kein Mietspiegel veröffentlicht worden“) | – | – |
| Ahaus | 05554004 | einfach (Stadt mit Verbänden), geltende Ausgabe 01.04.2023 nicht online; nur 2019 | (2019, veraltet) | keines |
| Erkrath, Haan, Mettmann, Wülfrath | 05158004/008/024/036 | gemeinsame Verbands-Mietwerttabelle gegen Schutzgebühr (GMB 2025 Kreis Mettmann, PDF-S. 84) | – | – |
| Monheim am Rhein | 05158026 | Verbands-Mietwerttabelle Langenfeld/Monheim gegen Schutzgebühr | – | – |
| Heiligenhaus | 05158012 | Verband, 01.02.2025, „Vervielfältigungen sind nicht erlaubt“, 3 € | 40–70 m²: 5,33–6,82, 70–90 m²: 5,21–6,64 (Grenze 70 offen) | keines |
| Jüchen | 05162012 | Grevenbroicher Verbands-Mietspiegel 2024 mit rund −4 % (S. 4), Vorbehalt | Grevenbroich 7,11 (6,41–7,81), −4 % ≈ 6,83 (gerechnet) | keines |
| Greven | 05566012 | nur qualifizierter Mietspiegel 2005 (GAA Kreis Steinfurt), abgelaufen; bleibt unklar | – | – |
| Delbrück, Salzkotten | 05774020/036 | nur Mietwertübersicht GAA Paderborn („kein Mietspiegel gem. § 558c oder 558d BGB“); unklar | – | – |
| Warburg | 05762036 | nur Mietwertübersicht GAA Höxter; unklar | – | – |
| Übach-Palenberg | 05370028 | GMB Kreis Heinsberg nennt die Stadt bei den Bezugsstellen nicht; unklar | – | – |
| Rhein-Sieg (Bornheim, Königswinter, Niederkassel, Alfter, Rheinbach, Bad Honnef, Neunkirchen-Seelscheid) | | nichts Amtliches; unklar | – | – |
| Minden-Lübbecke (Lübbecke, Espelkamp, Hüllhorst), Ochtrup, Hörstel | | nichts Amtliches; unklar | – | – |
| Main-Taunus (Hofheim, Hattersheim, Kelkheim, Bad Soden, Eschborn, Flörsheim) | | Kreisseite „keine Stadt und Gemeinde hat einen Mietspiegel“ nur als Suchtreffer, Seite 404/403; bleibt unklar | – | – |
| übrige 20 HE-Orte, Bensheim (Prüfauftrag 2021 ohne Ergebnis) | | nichts Amtliches; unklar | – | – |
| Landau i. d. Pfalz, Neunkirchen (Saar) | 07313000, 10043114 | nichts Amtliches; unklar | – | – |
| Homburg, St. Ingbert | 10045114/117 | Kreis-Mietspiegel 2026 weiter nicht erschienen | – | – |

Auftrag 1 im Einzelnen: Dortmund (Stadtseite nur 2025/2026), Herne (PDF weiter Ausgabe 2025), Bochum (bis 31.03.2027,
im März prüfen), Koblenz (2027 nicht erschienen), Siegburg (404), Sprockhövel (abgelaufen 31.12.2025, nichts Neues),
Haltern (gilt bis 31.01.2027, nichts Neues), Oelde (Stadt lehnt Fortschreibung ab 2027 ab, bekannt), Herzogenrath
(abgelaufen, nichts Neues).

## Raster

Keine neuen Raster. Gesperrte Gemeinde-Mietspiegel (Gruppe a/c) in West/Mitte ohne Raster gibt es nur noch in Gladbeck
(nicht abrufbar). Köln, Düsseldorf, Ratingen, Wermelskirchen sind Verbands-Mietspiegel (Gruppe b, nie Kalibrierung).

## Ableitungen und Prüfer

- `mietspiegel-naeherung-ableiten.mjs`: Faktor 1,116, n 241, inhaltlich unverändert (Wetter und Herdecke „kein Zensus“).
- `mietmodell-regional-ableiten.mjs`: RC 0, Datei inhaltlich unverändert (Verfahren s, Felder-Median 6,33 %, Norm 4,95 %).
- `mietmodell-form-ableiten.mjs`: RC 0, übernommen beta 0,5, 48 Klassenpaare, k 0,9875 (wie Runde 7), Datei inhaltlich gleich.
- `formeln-nachlernen.mjs`: RC 0. Miete unverändert (241 Städte, Faktor 1,116), regional unverändert (387), Form unverändert;
  LZS und UK behalten (neue Fassung schlechter), WGFZ unverändert, SWF nur Messung.
- `mietmodell-pruefen.mjs` RC 0 (SAUBER), `mietanker-pruefen.mjs` RC 0, `dhh-pruefen.mjs` RC 0,
  `mietspiegel-werte-pruefen.mjs` RC 0, `mietspiegel-verzeichnis-pruefen.mjs` RC 0.
- Die Ableitungen schrieben ihre JSON-Dateien nur mit anderem Zeilenende neu (Inhalt gleich), deshalb nicht mitcommittet.

## Offen für Marcel

1. **Verbands-Mietspiegel ohne Gemeinde als Mitersteller** (Warstein, Gevelsberg/Ennepetal/Schwelm, Mechernich, Heiligenhaus,
   Jüchen über Grevenbroich, Kreis Mettmann gegen Schutzgebühr): nur notiert. Nutzen ja/nein je Fall?
2. **Mechernich und Ahaus** haben Größen als Stützpunkte („um 60 / um 80 m²“) wie Emden und Aurich. Gleiche Entscheidung.
3. **Main-Taunus-Kreis:** die Kreisaussage „keine Stadt und Gemeinde im Kreis hat einen Mietspiegel“ ließ sich nicht wörtlich
   abrufen. Wenn sie im Browser bestätigt wird, werden sechs Orte zu „keiner“.
4. **Wetter/Herdecke:** Zensuszeilen per `--holen` von Staging lesen, dann gehen beide in die Kalibrierung ein.
5. 23 hessische Orte, Rhein-Sieg und Minden-Lübbecke: weiter nur per Anfrage an die Städte.
