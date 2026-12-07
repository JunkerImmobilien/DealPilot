# Mietspiegel-Ernte 05.12.2026, Runde 4

Dauerauftrag Marcel 05.12.2026. Vorgänger: `Ernte-2026-12-05-mietspiegel.md`, `-2.md`, `-3.md`. Nur Dateien, kein Prod, kein Chrome,
keine Datenbank geschrieben. Einziger Serverzugriff: `mietspiegel-naeherung-ableiten.mjs --holen` (lesend). Zweig von `origin/staging`.
Alle Ableitungen und Prüfer mit `MIETMODELL_KAL=E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster`.
`zensus-ergaenzen.mjs` und `sv-aktualisieren.mjs` nicht benutzt (schreiben in den Hauptarbeitsbaum).

Die Brille aus Runde 3 (Pforzheim): **Ist die Wirkung der Punkte bzw. Merkmale eine feste Größe je Merkmal, unabhängig vom Tabellenfeld?**
Dann trägt die bestehende Form (`tabelle` mit €/m²- oder %-Zuschlägen, `regression` mit Summe) den Mietspiegel ohne Kern-Erweiterung.

## 1 · Punkte- und Regressions-Mietspiegel

| Gemeinde | additiv? | Ergebnis |
|---|---|---|
| **Magdeburg** 2026 (qualifiziert, Gruppe a, Speicherverbot) | **ja, in €/m²**: jedes Merkmal = Punkte × €/Punkt, das Dokument druckt den Betrag je Merkmal und addiert (Schritt 4 b), dann × 1,04549 (VPI) | **Raster gebaut** (`raster-wartet-zensus/15003000.json`, nie git): Basis Tabelle 1 (160 Zeilen 20–200 m², aus der Poppler-Wortlage, die `-layout`-Textschicht verschiebt die Zeilen um eine), 48 Merkmale aus 2.1–2.5 und 4.1, Baualter, Fortschreibung als Faktor, jeder €-Zuschlag mit 1,04549 vormultipliziert. Berechnungsbeispiel S. 23–31: ohne Lage 8,77 €/m² am Kern, mit Lage +0,17 ergibt die Rechnung genau die 760,70 € / 8,95 €/m² des Dokuments. Nicht abgebildet: Lage je Adresse (Straßenverzeichnis, −0,45 bis +0,31 €/m²), Einbauküche und Stellplatz (€/Monat, siehe unten), Spanne (eigene Spalten). **Wartet auf die Zensuszeile** (wie Puchheim in Runde 2) |
| **Schweinfurt** 2025 (einfach) | Punkte wählen nur die **Klasse** (≤ 1 einfach, 2–4 mittel, 5–7 gut, ≥ 8 sehr gut), die Klasse ist eine Tabellenachse | **schon vollständig geerntet** (Wertedatei seit 26.11.). Was fehlt, ist nur die automatische Klassenwahl aus Merkmalen, die Werte selbst rechnet der Kern |
| **Gera** 2026 (einfach) | **nein.** Punktzahl A wirkt als Zehntel der Differenz Basiswert–Spannengrenze **des jeweiligen Feldes** (z. B. 1,30 € bzw. 1,90 € je zehn Punkte in zwei Feldern), nur Punktzahl B (Wohnlage ±0,10 €/m² je Kriterium) ist additiv | Wertedatei bleibt (Spanne und Basiswert). **Kern-Erweiterung nötig, nicht gebaut**, siehe unten |
| **Siegen** 2026 (einfach, Altkreis, 8 Dateien) | **nein.** Mietwert = unterer Wert + (Punkte − Untergrenze der Stufe) / Punktespanne × (oberer − unterer Wert) der Zelle. €/Punkt je Zelle verschieden (Bj-Gruppe 1 mittel 0,071, Bj-Gruppe 7 mittel 0,092 €/Punkt). Danach Wohnflächen- und Gebietsfaktor MULTIPLIKATIV | Wertedateien bleiben (Spannenmitte, jetzt als „Mitte der Spanne laut Mietspiegel“ ausgewiesen). **Kern-Erweiterung nötig, nicht gebaut** |
| **München** 2025 (qualifiziert) | **ja, in €/m²** (Tabelle 3) | **schon geerntet** (M5, 01.12.2026, `tabelle` mit €/m²-Zuschlägen). Offen bleibt nur die Wohnlage je Adresse (Stadtplan) |
| **Essen** 2026 (qualifiziert, Gruppe a, Speicherverbot) | **ja, in %**: Summe der Zu-/Abschläge der Kategorien 1–6 auf die Basis | **Raster vervollständigt** (bisher nur Basis × Baujahr): 26 Merkmale + Wohnlage I–VII (ohne Angabe V), Spanne × 0,83 / × 1,18. Anwendungsbeispiel S. 12–14 am Kern exakt: 6,81 / **8,20** / 9,68 €/m². Kategorie 3 am Seitenbild gegengelesen (Textschicht verschiebt die Prozente) |
| **Duisburg** 2026 (qualifiziert, Gruppe a, Speicherverbot) | Kategorien 1, 2, 4, 5 **ja, in %**. Kategorie 3 (Bad) ist eine Punkte-**Stufe** (Summe ≤ −1: −1 %, 0/+1: 0 %, ≥ +2: +4 %), nicht additiv je Merkmal | **Raster vervollständigt**: 16 Merkmale + Wohnlage A–D (Aliase laut Wohnlagenkarte einfach/mittel/gut/sehr gut), Bad als **Auswahl** einfach/mittel/gut (der Kern kennt `auswahl`, die Punkte zählt er nicht), Spanne −11 % / +12 %. Anwendungsbeispiel S. 13 am Kern exakt: 7,38 / **8,29** / 9,28 €/m² |

**Kern-Erweiterung für Gera und Siegen (beschrieben, nicht gebaut):** ein neuer Zuschlagstyp in `tabelle`, etwa
`{ art: 'punkte_spanne', merkmal: 'wohnwert_punkte', modell: 'gera' | 'siegen' }`, der aus `objekt.punkte` (bzw. `merkmale.wohnwert_punkte`)
innerhalb der gewählten Zelle rechnet:
- Gera: `mittel + clamp(P_A, −10, +10) / 10 × (P_A > 0 ? oben − mittel : mittel − unten)` + `0,10 × P_B`, danach Rundung;
- Siegen: Stufe aus P wählen (0–9, 10–22, 23–35, 36–48, ersetzt die Achse `ausstattung`), dann `unten + (P − Untergrenze) / Punktespanne × (oben − unten)`,
  danach Wohnflächen- und Gebietsfaktor **multiplikativ** (heute addiert der Kern die Prozente, Abweichung bei beiden zugleich unter 0,5 %).
- Ohne Punkte bleibt alles wie heute (Basiswert bzw. Spannenmitte). Prüfer: Anwendungsbeispiele Gera S. 13 (6,64 €) und Siegen S. 8–12 (6,99 €).

**Kleine Kern-Erweiterung, die Magdeburg (und Werl, Weimar o. ä.) helfen würde:** Zuschlag in **€ je Monat**, den der Kern durch die
Wohnfläche teilt (`art: 'eur_monat'`), für Einbauküche 8,42 € und Stellplatz 24,67 € (Magdeburg Tabelle 4.2). Heute lassen sich
`wfl_klassen` nicht an ein Merkmal binden (ein Zuschlag mit `wfl_klassen` gilt immer, so in Pforzheim genutzt). Nicht gebaut.

## 2 · Die übrigen offenen Orte, mit derselben Brille

| Gemeinde | Befund | Ergebnis |
|---|---|---|
| **Werl** 2026 | Spannen ohne Mittelwert, nach Marcels Entscheidung 2 jetzt erntbar | **geerntet** (siehe Abschnitt 4) |
| **Emden** 2023 (Fortschreibung +8,2 %), **Aurich** 2022/2023 | Stützpunkt-Raster (Baujahr 1955 … 2015 × 40 … 120 m², je Vermietergruppe und Haustyp), **nicht additiv** (Emden private Vermieter: 40→60 m² −0,45 € bei Baujahr 1955, −0,90 € bei 2015; auch nicht multiplikativ). Das Dokument nennt **keine Interpolation**, Werte zwischen den Stützpunkten wären DealPilot-Lesart | nicht geerntet. Nötig: Form `stuetzpunkte` (bilinear) und Marcels Entscheidung, ob DealPilot zwischen Stützpunkten interpoliert. Beide Ausgaben sind ohnehin überfällig (§ 558c Abs. 3) |
| **Schwedt/Oder** 2026 (qualifiziert) | Tabellenmethode als **Kombinationsliste** (Baualter × Kernstadt/Ortsteile × Modernisierungsgrad × Balkon × Aufzug × energetische Beschaffenheit), viele Leerfelder, Werte nicht additiv (benachbarte Kombinationen 3,59 und 5,55 €) | nicht geerntet. Abbildbar ohne Kern-Erweiterung als EINE kombinierte Ausstattungsachse (wie Zirndorf), aber ohne Standardfeld im Dokument: welche Kombination ohne Angaben gilt, wäre eine Annahme. Frage an Marcel im Backlog |
| **Gummersbach** (Oberbergischer Kreis 2025) | nur Online-Rechner, kein Dokument | unverändert offen |
| Lahr, Heidenheim, Grevenbroich, Gronau, Hüllhorst, Oranienburg | Art unklar (Runde 3) | unverändert |

Die Arbeitsliste ist neu erzeugt (`Mietspiegel-Arbeitsliste.md`): sie stand noch auf dem Stand vor Runde 3 (Pforzheim „OFFEN“).

## 3 · Marcels Entscheidung 1 (05.12.2026, „1 ja“): gleiche Vorlage = eine Familie im Hauszuschlag

- Neues Feld `haus.vorlage` in der Wertedatei; `tools/hauszuschlag-ableiten.mjs` zählt Dateien mit gleicher Vorlage als EINE Familie
  (`familieDatei()`, Schlüssel `vorlage:<name>`), sonst wie bisher Host + Ordner der Quelle. Dieselbe Regel in `hausansatz-naeherung-messen.mjs`
  und im Prüfer `dhh-pruefen` (Abschnitt L nur-frei-Prüfung).
- Gesetzt: `kreis-kleve` für Goch, Kalkar, Kleve, Straelen und Rees (Rees ist gesperrt und zählt ohnehin nicht).
- Weitere Vorlagen über verschiedene Hosts gesucht: Herten/Recklinghausen (gleiche Hausregel, Recklinghausen gesperrt, also schon nur eine
  Familie), Rheine und Maintal (gleicher Wert 24,1 % nur zufällig, verschiedene Regeln). Keine weitere Vorlage.
- Prüfer: `dhh-pruefen` M „Vorlage Kreis Kleve: Goch, Kalkar, Kleve, Straelen sind EINE Familie“.

| Hauszuschlag (Median je Familie) | Runde 3 | nur Kleve als eine Familie | Runde 4 (mit Werl) |
|---|---|---|---|
| EFH (n Familien) | 11,3 % (26) | 9,3 % (23) | **8,9 % (24)** |
| DHH | 10,0 % | 9,6 % | **9,3 %** |
| RH | 10,0 % | 9,3 % | **8,9 %** |
| alle Familien | 10,0 % (27) | 9,2 % (24) | **9,1 % (25)** |

Lesart: die drei Kleve-Kopien hatten den Median in Runde 3 um 2 Punkte gehoben, das ist zurückgenommen. Werl (Haus bis +10 %, Mitte 5 %)
kommt als neue Familie dazu und senkt um weitere 0,4 Punkte. Der Wert wirkt in allen Gemeinden ohne eigene Hausregel.

## 4 · Marcels Entscheidung 2 (05.12.2026, „2 ja“): Mitte der Spanne als Wert, ausgewiesen

- **Kern** (`werte.js mietspiegelWerteFuer`): eine Wertedatei mit `mittel_herkunft: "spannenmitte"` liefert im Ergebnis
  `mittel_herkunft: 'spannenmitte'`, den Hinweis „Mittelwert = Mitte der Spanne laut Mietspiegel, das Dokument nennt nur die Spanne“ und
  in der Rechnung „· Mittelwert = Mitte der Spanne laut Mietspiegel“. `mietanker.js` gibt das Feld weiter.
- **Werl** 2026 geerntet (`werte/05974052.json`, frei): Baujahr (bis 1948 … 2012–2020) × Wohnlage einfach/mittel/gut × Ausstattung A/B,
  45 Felder am Seitenbild S. 8 abgelesen (Textschicht verschiebt die Spalten), B 2012–2020 leer, ab 2021 frei vereinbar (kein Wert).
  Das Dokument selbst erlaubt den „Mittelwert der Ausstattungsklasse B“ (S. 7). Haus (EFH, RH, DHH mit Garten bzw. ab 100 m²) bis +10 %,
  als Mitte 5 %. Fünf Prüfbeispiele.
- **Die zurückgestellten Fälle:** Stolberg, Euskirchen und Erfurt hatten schon Wertedateien mit der Spannenmitte (nur in der
  Arbeitsnotiz erwähnt). Sie und alle übrigen Dateien derselben Lage tragen jetzt das Feld: **38 Dateien**, gefunden per Skript
  (jede Zelle = Mitte von unten und oben, ±0,005, UND die Arbeitsnotiz sagt „kein Mittelwert im Dokument“), die Zweifelsfälle von Hand:
  Zirndorf und der Altkreis Siegen (8 Dateien) ja; Dormagen, Kaarst, Korschenbroich, Meerbusch, Neuss, Recklinghausen, Herten,
  Viersen, Hagen, Bad Schwalbach, Idstein, Niedernhausen, Taunusstein, Rudolstadt nein (Mittelwert aus dem Dokument).
  Zwei Dateien (Stolberg 2 Felder, Karlsruhe 68 Felder) führen bei ,xx5-Mitten den abgeschnittenen statt des kaufmännisch gerundeten Cents
  (4,725 → 4,72), nicht geändert, der Prüfer lässt beide Rundungen zu.
- **Prüfer** `mietspiegel-werte-pruefen`: neu (a) jede Zelle einer `spannenmitte`-Datei ist die Mitte ihrer Spanne, (b) jedes Prüfbeispiel
  mit Wert weist die Mitte im Ergebnis aus (Feld, Rechnung, Hinweis), (c) kein `mittel_herkunft` im Ergebnis ohne Feld in der Datei.
  Abgewiesen hat der Prüfer Spannen ohne Mittelwert nie (er verlangt nur ein `mittel` je Zelle), dort war nichts zu lockern.

## Ableitungen (Reihenfolge nach CLAUDE.md)

| Werkzeug | Runde 3 | Runde 4 |
|---|---|---|
| `mietspiegel-naeherung-ableiten --holen` | 8,6 %, Faktor 1,121, n 211 | 8,6 % (Normwohnung 6,3 %), Faktor 1,121, **n 212** (Werl; Zensus der freien Gemeinden neu von Staging gelesen) |
| dto., Spanne / Marktmiete | oben ×1,139, unten ×0,866 · Gemeinde 0 / Kreis 0,25 | unverändert |
| `mietmodell-regional-ableiten` s (Felder / Norm) | 6,30 / 5,27 % (325 Städte) | 6,31 / 5,26 % (326 Städte) |
| dto., Bundesfaktor a | 6,64 / 5,35 % | 6,64 / 5,36 % |
| `mietmodell-form-ableiten` | beta 0,5 + Klasse, k 0,9881 (dicht 6,94, Standard 6,28 %) | beta 0,5 + Klasse, 48 Klassenpaare, **k 0,9889** (dicht 6,94, Standard 6,28 %) |
| `hauszuschlag-ableiten` | EFH/ZFH 11,3 %, DHH/RH 10 % | **EFH/ZFH 8,9 %, DHH 9,3 %, RH 8,9 %** (Abschnitt 3) |
| `mietspiegel-arbeitsliste` | offen 5, unklar 12 (Liste stand vor Runde 3) | fertig 235, offen 4 (Emden, Aurich, Gummersbach, Schwedt), unklar 6 |

Die Raster Essen und Duisburg gehen in die Kalibrierung mit Basis × Baujahr ein wie vorher (die Ableitungen setzen keine Merkmale),
ihre Rasterpunkte sind unverändert. Magdeburg geht erst nach der Zensuszeile ein.

## Prüfer

| Prüfer | RC |
|---|---|
| `mietspiegel-werte-pruefen` (288 Dateien, 29.059 Felder, 853 Prüfbeispiele, 38 mit Mitte der Spanne), `mietspiegel-verzeichnis-pruefen` | 0 |
| `mietspiegel-naeherung-ableiten --pruefen`, `mietmodell-regional-ableiten --pruefen`, `hauszuschlag-ableiten --pruefen` | 0 |
| `mietmodell-pruefen` (A–M, mit `MIETMODELL_KAL`) | 0 |
| `mietanker-pruefen` | 0 nach Sollwert-Nachzug N/Z (Form k 0,9881 → 0,9889: Näherung 6,09 → 6,08, Oberwert 6,94 → 6,93, Band 4,87/7,31 → 4,86/7,30) |
| `mcp-mietspiegel-pruefen`, `mcp-miettabelle-pruefen`, `mietrecht-spiegel-pruefen` | 0 |
| `mietpotenzial-pruefen`, `wertermittlung-pruefen`, `objekt-mapper-pruefen` | 0 |
| `dhh-pruefen` | 1, nur Altbefund G (2), I (1) wie Runde 1–3; neu grün: M „Vorlage Kreis Kleve eine Familie“, L nachgerechnet |
| `miete-zusatz-pruefen` | 1, Altbefund Teil A (Quick-Check `_qcMietpotenzial` liefert null), wie Runde 1–3 |
| Anwendungsbeispiele am echten Kern (Skript im Scratchpad) | Essen 6,81/8,20/9,68, Duisburg 7,38/8,29/9,28, Magdeburg 8,77 (ohne Lage) bzw. 8,95 mit Lage, alle wie im Dokument |
| Gegenprobe Spannenmitte | Werl ohne Feld: kein `mittel_herkunft`, kein Hinweis; mit Feld: Rechnung und Hinweis tragen „Mitte der Spanne laut Mietspiegel“ |

## Neue Raster für die Server (scp)

- **Essen `05113000.json` und Duisburg `05112000.json`** (beide geändert, Gruppe a) nach `marktbericht/backend/daten-lokal/mietspiegel-gesperrt/`
  auf Staging und Prod, dann `up -d --build mb-backend`.
- Magdeburg `15003000.json` NOCH NICHT: liegt in `raster-wartet-zensus/`, erst Zensuszeile und Speicherverbot-Eintrag, dann nach `raster/` und scp.
- Puchheim `09179145.json` aus Runde 3 ist laut Backlog weiter offen.
