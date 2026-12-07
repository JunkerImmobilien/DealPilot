# Mietspiegel-Ernte 07.12.2026, Runde 8: Region Süd (BW, BY), „offen“ und „unklar“

Auftrag: alle Orte in BW und BY mit Status „offen“, dann „unklar“ nach Einwohnern. Nur Dateien, keine Datenbank, kein Server,
kein Prod, kein Browser. Zweig `ms-ernte-1207-sued` ab `origin/staging` (8999e2f88). Die im Auftrag genannte
`naechste-ernte-2026-12-05.md` gibt es im Repo nicht (weder im Zweig noch im Verlauf gefunden); gearbeitet nach der
Arbeitsliste, den Ernteberichten 06.12. und `wissen/2026-12-07.md` (Runde 7).

**Pforzheim** (größte Stadt der Liste) war schon erledigt: Wertedatei `werte/08231000.json` seit 05.12. (Runde 3, Vorbehalt).

## Ergebnis in Zahlen

| | Anzahl | Orte |
|---|---:|---|
| neue Wertedatei (`werte/`) | 0 | – |
| Kalibrier-Raster, wartet auf Standard-Lage (und Zensus) | 10 | Leonberg, Bietigheim-Bissingen, Vaihingen/Enz, Geislingen/Steige, Weinstadt, Remseck, Calw, Ditzingen, Mössingen, Pfullingen |
| Kalibrier-Raster, wartet auf Zensuszeile | 1 | Schramberg (qualifiziert 2026, Speicherverbot) |
| Verband, nur notiert | 1 | Rottweil |
| neu „keiner“ (amtliche Aussage) | 3 | Schwäbisch Hall, Traunstein, Traunreut |
| weiter „unklar“ (Belege nachgetragen) | 53 | 24 BW, 29 BY |

Arbeitsliste Region Süd vorher → nachher: verboten 72 → **73**, kein 20 → **23**, unklar 56 → **53**, offen 12 → **11**,
gesperrt 18, fertig 16 unverändert. Gesamt: 716 Gemeinden · verboten 130 · fertig 265 · unklar 159 · kein 66 · gesperrt 55 ·
offen 39 · nicht_frei 2.

## 1 · Die zehn Punkte-Mietspiegel (Ulrich Stein, „Rechenschema A Basispreis × B Punkte“)

**Befund:** Die Punkte sind Prozent: Rechenschema „A × C / 100“ mit C = 100 + Punkte. Also additiv und mit der heutigen Form
`tabelle` + `pct`-Zuschlägen abbildbar, keine Kern-Erweiterung nötig. Herausgeber ist jeweils die Stadt (Gruppe a), Rechte:
„Alle Rechte vorbehalten. Abdruck (auch auszugsweise) nur mit ausdrücklicher Genehmigung …“ (Vorbehalt, kein Speicherverbot).
Nach der Regel aus Runde 5 also keine Wertedatei, nur Raster.

**Warum nicht nach `raster/`:** Die Wohnlage steckt ebenfalls in den Punkten (Zonen bzw. Ortsteile, PDF-Seite in der Tabelle),
und 0 Punkte sind fast überall die **schwächste** Lage (Leonberg Zone A 0 bis Zone F +17, Ditzingen Heimerdingen 0 bis Kernstadt
+9, Bietigheim Untermberg 0 bis Bietigheim +9). Die Basis ohne Lage ist damit kein typischer Wert der Stadt; als Kalibrierpunkt
würde sie die Region nach unten ziehen. Das Dokument nennt keine Standardlage. Wie Altenburg (Runde 7) liegen die Raster deshalb
in `raster-wartet-standard/`. Außerdem fehlt allen die Zensuszeile (von Staging, hier nicht erlaubt).

**Lesart:** Die `-layout`-Textschicht ist in allen zehn Dokumenten verschoben (Zeilen um eins versetzt, Zonenpunkte falsch
zugeordnet: Leonberg las als „Zone B 0“, richtig ist „Zone A 0, Zone B 3“). Gelesen wurde deshalb die Poppler-Wortlage
(`pdftotext -bbox`, Zeilen nach y, Spalten nach x) und an Seitenbildern gegengeprüft (Leonberg S. 14 und 17, Mössingen S. 6,
Calw S. 13: alle Stichproben gleich). Achsen lückenlos und Zellenzahl = Zeilen × Spalten, am echten Kern
(`mietspiegelWerteFuer`) nachgerechnet. **Keines der zehn Dokumente hat ein Anwendungs- oder Rechenbeispiel** (Volltext ohne
„Beispiel“); Prüfmaßstab ist das Seitenbild.

| Gemeinde | AGS | Stand | Raster | Bj 1975 / 70 m² (0 Punkte) | Spanne | Lage 0 Punkte = | Lagepunkte |
|---|---|---|---|---|---|---|---|
| Leonberg | 08115028 | gilt ab 01.04.2025 | 13 Bj × 19 Fl. | Feld „bis 1981 · 70 bis unter 80“: **8,51** (7,40–9,62), am Seitenbild S. 14 bestätigt | ±13 % | Zone A | A 0 · B 3 · C 6 · D 10 · E 13 · F 17 (S. 17) |
| Bietigheim-Bissingen | 08118079 | ab 01.01.2026 | 11 × 12 | **9,11** (8,11–10,11) | ±11 % | Untermberg/Kammgarnspinnerei | Bietigheim 9 · Bissingen 8 · Metterzimmern 6 (S. 13) |
| Vaihingen an der Enz | 08118073 | ab 01.01.2026 | 11 × 12 | **8,25** (7,34–9,16) | ±11 % | übrige Ortsteile | Vaihingen 6 · Kleinglattbach 4 · Enzweihingen 2 (S. 15) |
| Geislingen an der Steige | 08117024 | ab 01.07.2025 | 15 × 23 | **7,00** (6,09–7,91) | ±13 % | Zone E (Eybach) | A −17 … D −3 · F 2 · G 6 · H 12 (S. 15) |
| Weinstadt | 08119091 | ab 11.04.2025 | 15 × 23 | **8,65** (7,53–9,77) | ±13 % | Zone B | A −9 · C 3 · D 5 · E 7 (S. 17) |
| Remseck am Neckar | 08118081 | ab 01.02.2026 | 11 × 12 | **8,92** (7,94–9,90) | ±11 % | Zone A | B 6 · C 7 · D 11 · E 15 (S. 17) |
| Calw | 08235085 | ab 01.07.2026 | 14 × 19 | **7,34** (6,39–8,29) | ±13 % | Zone B | A −6 · C 4 · D 9 · E 15 (S. 15) |
| Ditzingen | 08118011 | ab 01.03.2026 | 11 × 12 | **9,22** (8,21–10,23) | ±11 % | Heimerdingen | Ditzingen 9 · Hirschlanden 7 · Schöckingen 5 (S. 17) |
| Mössingen | 08416025 | ab 01.02.2025 | 14 × 30 | **7,86** (6,68–9,04), am Seitenbild S. 6 bestätigt | ±15 % | Öschingen/Talheim | Mössingen 7 · Bästenhardt/Belsen 5 (S. 9) |
| Pfullingen | 08415059 | ab 01.10.2025 | 14 × 25 | **8,45** (7,35–9,55) | ±13 % | Zone A | B 3 · C 5 · S −5 (S. 17) |

Die vier Ludwigsburger Ableger (Bietigheim, Vaihingen, Remseck, Ditzingen) führen ganzzahlige Flächenklassen („70 - 79“) und
sagen „kaufmännisch auf volle Quadratmeter gerundet“ → `wfl_runden: 0`. Die Lagepunkte stehen im Raster als `lage:<schluessel>`
mit `pct`; die Ausstattungspunkte nicht. Mit Lage z. B. Leonberg Zone D: 8,51 × 1,10 = 9,36 €/m².

## 2 · Schramberg (08325053): qualifiziert 2026, Speicherverbot → Raster, Anwendungsbeispiel getroffen

- Dokument gefunden über die Gemeinde Hardt (die Stadtseite lädt per Skript):
  `https://www.hardt-online.de/fileadmin/Website/Dateien/Wohnen_und_Leben/Mietspiegel/Schramberg_2026_Mietspiegel_V7.pdf`.
  Gemeinsamer Mietspiegel Schramberg, Schiltach, Aichhalden, Hardt, Lauterbach, EMA, gültig 01.06.2026 bis 31.05.2028.
- Impressum S. 16: „… nicht gestattet, ohne ausdrückliche Genehmigung der Herausgeberin die Daten des Mietspiegels oder Teile
  daraus zu vervielfältigen und in elektronischen Systemen zu speichern …“ → `verboten`, Gruppe a, keine Wertedatei.
- Tabelle 1 (S. 8, Basis = mittlerer Standard, mittlere Wohnlage) aus der Wortlage, 12 Baujahre × 13 Flächen; Spanne ±19 % (S. 13).
- **Anwendungsbeispiel S. 15:** 84 m², Baujahr 1978 → Basis **6,24 €/m²** — am Kern getroffen. Das Dokument rechnet weiter
  6,24 × 23 : 100 = 1,44 → 7,68 €/m² (Punkte nicht abgebildet).
- Bj 1975 / 70 m²: **6,45 €/m²** (5,22–7,68).
- Liegt in `raster-wartet-zensus/`: erst die Zensuszeile (SELECT auf Staging wie Runde 7), dann nach `raster/` und scp.

## 3 · Rottweil (08325049): Verband, nur notiert

Mietwerttabelle 2025–2027 von Haus- und Grundeigentümerverein und Mieterverein „im Einvernehmen mit der Stadt“, die
Stadtverwaltung unterzeichnet mit (S. 7). Kein Rechtevermerk. Tabelle S. 6: Baujahr × Ausstattung A–D (Punkte) × Lage
einfach/mittel/gut (Punkte), keine Flächenachse (≤ 40 m² +10 %, > 100 m² −10 %), nur Einzelwerte. Kein Standard für
Ausstattung und Lage. Bj 1971–1980, Ausstattung B, mittlere Lage wäre 6,30 €/m² — **nicht gebaut**, Verband (Marcel entscheidet)
und ohne Standard.

## 4 · „unklar“-Orte (Recherche-Teilagenten, Kernbelege selbst nachgeprüft)

**Neu „keiner“:**
- **Schwäbisch Hall:** FAQ der Stadt „Für die Stadt Schwäbisch Hall gibt es keinen festgelegten Mietspiegel.“ (nachgelesen).
- **Traunstein, Traunreut:** Gutachterausschuss Landkreis Traunstein, Auswertung Mieten 2023/2024, PDF-S. 2: „Im Landkreis
  Traunstein gibt es bei keiner Kommune einen Mietspiegel …“ (nachgelesen). Die Auswertung selbst ist kein Mietspiegel.

**Weiter unklar, aber mit Fund (im Verzeichnis nachgetragen):** Heidenheim (nur qualifiziert verneint, Vorlage 2016, Wortlaut
nicht selbst gesehen), Bad Mergentheim und Bad Kissingen (nur „kein qualifizierter“), Emmendingen und Waldkirch (Landtag
Drucksache 16/7197 von 2019: kein Mietspiegel im Landkreis), Bretten (Gemeinderat erkennt den qualifizierten 2021 nicht an),
Sinsheim (Mietwertübersicht des GAA in Erhebung, „keine Mietspiegelmiete nach § 558 c oder § 558 d BGB“), Herrenberg (seit dem
Mietspiegel 2026 nicht mehr im Böblinger Mietspiegel), Weil am Rhein (Haushalt 2025: qualifizierter Mietspiegel als Maßnahme),
Horb (GAA rechnet mit dem Freudenstädter Mietspiegel), Leimen (GAA stellt keinen bereit). Alte oder nur auf den qualifizierten
bezogene Aussagen sind bewusst nicht als „keiner“ gezählt.

Übrige: nichts Amtliches gefunden (Websuche, Suche auf der Stadtdomain). Nicht erreicht: gaa-nrnk.de (Zertifikatsfehler, nicht
umgangen), Ratsinformationssysteme kaum.

Nebenbefund: Das Landesgutachten Mietpreisbremse BW 2026 (F+B/IGES, S. 27) zählt 262 von 1.101 Gemeinden mit Mietspiegel, die
Einzeldaten führen aber kein Merkmal je Gemeinde.

## Ableitungen und Prüfer

Alle mit `MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`. Kein neuer Kalibrierpunkt (keine neue
Wertedatei, kein neues Raster in `raster/`), deshalb erwartungsgemäß alles inhaltlich gleich; die neu geschriebenen
`naeherung-regional.json` und `naeherung-form.json` unterschieden sich nur in den Zeilenenden und sind zurückgesetzt.

| Werkzeug | Ergebnis |
|---|---|
| `mietmodell-regional-ableiten` | RC 0 · 387 Städte (146 gesperrt, 120 Speicherverbot), Verfahren s Felder-Median 6,33 %, Norm 4,95 % (wie Runde 7), Bundesfaktor a 6,65 / 5,08 % |
| `mietmodell-form-ableiten` | RC 0 · übernommen beta 0,5, 48 Klassenpaare, k 0,9875 (wie Runde 7), dicht 6,94 %, Standard 6,23 % |
| `formeln-nachlernen` | RC 0 · LZS behalten (1.059 Sätze), UK behalten (P80 7,58 → 7,84 schlechter), WGFZ, Miete (241 Städte, Faktor 1,116), regional, Form unverändert, SWF nur Messung |
| `mietmodell-pruefen` | RC 0 · SAUBER |
| `mietspiegel-werte-pruefen` | RC 0 · sauber |
| `mietspiegel-verzeichnis-pruefen` | RC 0 · Form sauber |
| `mietspiegel-arbeitsliste` | neu erzeugt |

## Raster (lokal, gitignored, nicht per scp verteilt)

- `Dateien/Mietspiegel-Kalibrierung/raster-wartet-standard/`: 08115028, 08118079, 08118073, 08117024, 08119091, 08118081, 08235085,
  08118011, 08416025, 08415059.
- `Dateien/Mietspiegel-Kalibrierung/raster-wartet-zensus/08325053.json` (Schramberg).
- Kein scp: kein Raster liegt in `raster/`.

## Fragen an Marcel

1. **Standardlage der Stein-Punkte-Mietspiegel:** Welche Lage gilt ohne Angabe? Vorschlag: die Zone bzw. der Ortsteil der
   Kernstadt (Leonberg?, Bietigheim, Vaihingen, Ditzingen, Mössingen Kernort) oder „0 Punkte“ wie im Dokument. Erst danach
   Zensuszeile holen und nach `raster/`.
2. **Rottweil:** Verbands-Mietwerttabelle, von der Stadt mitunterzeichnet: nutzen (wie Voerde) oder nicht? Ohne Standard für
   Ausstattung und Lage käme ohnehin nur mit einer Festlegung ein Wert.
3. **Zensuszeilen** für Schramberg (und die zehn, sobald 1 entschieden ist) per SELECT auf Staging.
4. „Keiner“ nur aus Aussagen zum qualifizierten Mietspiegel oder aus alten Aussagen (Bad Mergentheim, Bad Kissingen, Heidenheim
   2016, Emmendingen/Waldkirch 2019, Bretten 2021) ist bewusst NICHT gesetzt. Reicht Marcel das als „keiner“?
