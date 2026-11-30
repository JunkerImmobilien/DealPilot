# Mehr Mietwerte: Bestand, Lücken, Quellen, Regionalmodell

Stand 30.11.2026, Fork R8. Nur Konzept und Messung, kein Code geändert. Auftrag Marcel: „mehr Werte, auch Landes-, Bundes- und Gemeindeebene, und wo wir für Städte nichts haben, interpolieren oder nähern, vielleicht zusammen mit den Angebotsmieten“.

## 1. Bestand (gemessen)

| | Anzahl | Einwohner |
|---|---:|---:|
| Mietspiegel-Wertedateien im Register (`lib/mietspiegel/werte/`) | 270 | 24,4 Mio. |
| davon frei (rechnen auf Prod) | 225 | 20,5 Mio. |
| davon gesperrt (Rechtevorbehalt v3260, nur Staging) | 45 | 3,9 Mio. |
| Gemeinden im Mietspiegel-Verzeichnis (bekannter Mietspiegel, auch ohne Werte) | 421 | 40,4 Mio. |
| amtliche Marktmiete NRW (`marktmiete-amtlich.json`) | 42 Gemeinden, 66 Kreise, 1.019 Werte | |
| Gemeinden mit Zensus-2022-Miete (Grundlage der Näherung) | 10.713 von 10.786 | praktisch alle |
| Kalibrierstädte der Näherung (freie Mietspiegel mit Raster) | 202 | |

Ergebnis: Etwa ein Viertel der Einwohner hat einen frei nutzbaren örtlichen Mietspiegel. Alle anderen rechnen über die DealPilot-Näherung (Zensus × bundesweiter Faktor 1,123).

**Angebotsmieten-Messung (`mb.angebot_miete_messung`)**
- Staging: 113 Zeilen seit 26.11., 14 Gemeinden, 26 Zellen (Gemeinde × Objektart × Größe), davon 7 belastbar (mindestens 30 Angebote aus mindestens 5 Abrufen). Fast alles stammt aus Testabrufen.
- Prod: 0 Zeilen. Auf Prod liefen in den letzten 30 Tagen 8 Marktberichte, also rund 80 Mietangebote im Monat, verteilt über verschiedene Orte.
- Folge: Belastbare Angebotszellen entstehen aus Kundenabrufen nur in Einzelfällen. Als flächige Stütze taugen sie in absehbarer Zeit nicht, nur mit gezielten (bezahlten) Abrufen.

## 2. Lücke Pflichtgemeinden (§ 558c Abs. 4 Satz 2 BGB)

Wortlaut (geprüft): „Für Gemeinden mit mehr als 50.000 Einwohnern sind Mietspiegel zu erstellen.“ Liste: `Dateien/Register/Mietspiegel-Luecken-2026-11-30.md`.

| | Gemeinden | Einwohner |
|---|---:|---:|
| Pflichtgemeinden | 195 | |
| mit Wertedatei | 111 | |
| davon gesperrt | 24 | 3,4 Mio. |
| ohne Wertedatei | 84 | 13,8 Mio. |
| davon Speicherverbot (nie erntbar) | 6 | |
| davon Regressions-Mietspiegel bzw. nur Online-Rechner | 53 | |
| davon normale Tabelle, einfach nicht geerntet | 25 | |

**Der größte Hebel:** 48 der fehlenden Pflichtgemeinden haben einen Regressions-Mietspiegel (Basismiete × Faktoren), darunter München, Stuttgart, Nürnberg, Mannheim, Karlsruhe, Augsburg, Freiburg, Münster, Braunschweig, Kiel, Chemnitz, Magdeburg, Halle. Das Register kann heute nur Tabellen (`form: tabelle`/`punkte`). Eine Rechenform `regression` erschließt fast ganz Baden-Württemberg und Bayern, wo die Näherung heute überhaupt keine Kalibrierstadt hat (BW: 0).

**Werkzeug:** Die Agenten unter `.claude/agents/` sind für LZS, Sachwertfaktor und Jahreswerte gebaut (`register-ernte`, `nachernte-pdf`). Für Mietspiegel gibt es `tools/mietspiegel-naeherung-ableiten.mjs` und die Prüfer, aber keinen Ernte-Agenten. Ein eigener Agent `mietspiegel-ernte` (Wertedatei mit Beleg, Seite, Prüfbeispiel aus dem Dokument, `freigabe`, Haus-Regel nach Maßstab D7 bis D9) ist sinnvoll.

**Aufwand:** 25 Tabellen-Mietspiegel 2 bis 4 Arbeitstage. Form `regression` einmalig etwa 1 Tag, danach 1 bis 2 Stunden je Stadt (48 Städte, rund 6 bis 10 Tage). Gesperrte und Speicherverbot: nur Rechteanfrage (Mustertext liegt in `Dateien/Register/Anfrage-Mietspiegel-Nutzung.md`).

## 3. Weitere Quellen (intern, Quellennamen nie nach außen)

| Quelle | Ebene | Merkmale | Aktualität | Lizenz bzw. Nutzung | Nutzen |
|---|---|---|---|---|---|
| Zensus 2022, Mieten (4000W-0004/-0005/-0009) | Gemeinde, Kreis | Baujahr, Größe | Stichtag 15.05.2022 | dl-de/by-2-0, bereits genutzt | Grundlage der Näherung |
| Verbraucherpreisindex Nettokaltmiete (Destatis) | Bund, Länder | keine | monatlich | dl-de/by-2-0 | Fortschreibung statt fester Faktor, bereits als `vpi_fortschreibung` gemessen (gleich gut) |
| Mikrozensus Zusatzprogramm Wohnen 2022 | Länder | Baujahr, Größe, Gebäudeart | 2022, nächste Welle 2026 | dl-de/by-2-0 | Hauseffekt je Land prüfen (Gebäudeart vorhanden), nicht für Orte |
| Angebotsmieten je Kreis (BBSR-Wohnungsmarktbeobachtung, INKAR) | Kreis | Baujahr grob | jährlich | Lizenz offen, Anfrage bei Marcel seit 26.11. offen (wissen 2026-11-26) | Regionalfaktor Angebot zu Bestand, nur nach Lizenzklärung |
| amtliche Marktmiete NRW (Grundstücksmarktdaten) | Gemeinde, Kreis NRW | Baujahr, Größe | jährlich | dl-de/zero-2-0, bereits genutzt | NRW-Lücken schließen |
| Grundstücksmarktberichte der Gutachterausschüsse mit Mietübersicht | Kreis, Stadt | unterschiedlich | jährlich | je Ausschuss, Register-Muster wie LZS | Stadt- und Kreiswerte außerhalb NRW, nur wo veröffentlicht |
| Wohnungsmarktberichte der Länder bzw. Förderbanken | Land, Kreis | meist Angebotsmieten | jährlich | meist ohne offene Lizenz | nur als Plausibilisierung |
| Open-Data der Städte (z. B. Mietspiegel als CSV) | Gemeinde | wie Mietspiegel | wie Mietspiegel | je Portal, oft dl-de/by | Ernte erleichtern, keine neue Quelle |

Hinweis: Die Lizenzen der Zeilen 4, 6 und 7 sind nicht am Dokument geprüft. Vor jeder Nutzung je Quelle belegen, wie im Register üblich.

## 4. Modell „Nähern statt kein Wert“

### Gemessen: regionale statt bundesweite Kalibrierung

Leave-one-Stadt-out über die 202 Kalibrierstädte, Fehler des vorhergesagten Quotienten Mietspiegel zu Zensus (entspricht dem Fehler der Miete an der Normwohnung):

| Variante | mittlerer Fehler | Median | 90 % unter | Anteil ≤ 5 % | Anteil ≤ 10 % |
|---|---:|---:|---:|---:|---:|
| heute: bundesweiter Faktor | 6,1 % | 5,0 % | 12,5 % | 50 % | 84 % |
| Land | 6,1 % | 4,5 % | 12,1 % | 52 % | 85 % |
| Marktlage (angespannt/mittel/entspannt) | 6,1 % | 5,2 % | 12,3 % | 49 % | 82 % |
| Regression Zensus-Niveau + Leerstand | 6,1 % | 4,9 % | 12,5 % | 50 % | 84 % |
| Regression + Regierungsbezirk | 5,5 % | 4,2 % | 11,8 % | 58 % | 85 % |
| **Kreis, sonst Regierungsbezirk, sonst Land** | **5,1 %** | **3,7 %** | **11,1 %** | **66 %** | **88 %** |

Skript: Scratchpad `r8/loo.cjs`, Ergebnis `r8/loo-ergebnis.json`. Die Raster-Genauigkeit (alle Baujahre und Größen) liegt heute bei 8,4 %, die Größen- und Baujahresform ändert sich durch die regionale Kalibrierung nicht.

**Einschränkung:** Gemessen ist an Städten mit Mietspiegel. Die Zielgemeinden ohne Mietspiegel sind meist kleiner und ländlicher. Ob der Gewinn dort gleich groß ist, lässt sich nur mit neuen Mietspiegeln in kleinen Orten prüfen.

**Reichweite heute:** Von 10.713 Gemeinden mit Zensusmiete liegen 1.129 im Kreis einer Kalibrierstadt, 6.187 im selben Regierungsbezirk, 1.570 nur im selben Land, 1.827 in Ländern ohne jede Kalibrierstadt (Baden-Württemberg, Mecklenburg-Vorpommern). Mit der Ernte der Regressions-Mietspiegel sinkt die letzte Zahl fast auf null.

### Vorschlag Kaskade

1. örtlicher Mietspiegel (frei)
2. amtliche Marktmiete (NRW)
3. **DealPilot-Mietmodell**: Zensus der Gemeinde × Quotient der Kalibrierstädte im Kreis, sonst Regierungsbezirk, sonst Land, sonst Bund. Im Bericht „DealPilot-Mietmodell (Stufe N), kalibriert an n Mietspiegeln aus [Kreis/Region/Land], Genauigkeit ±x %“, mit Weg zum genaueren Wert (örtlicher Mietspiegel, Vergleichswohnungen, Gutachten).
4. Angebotsmieten als Stütze erst, wenn belastbare Zellen in nennenswerter Zahl vorliegen (heute 7 Zellen auf Staging, 0 auf Prod). Abschlag Angebot zu Bestand je Marktlage gilt weiter (22/10/5 %).

### Regel, die Marcel entscheiden muss

Heute gilt für Mieten: „Kein Treffer heißt kein Wert, nie ein Nachbarkreis.“ Die Näherung nutzt schon jetzt den Zensus der eigenen Gemeinde mit einem bundesweiten Faktor. Die regionale Kalibrierung nimmt den Faktor aus Nachbarstädten. Das ist eine Ausnahme wie beim Liegenschaftszins (19.10.2026).

- **Dafür:** gemessen genauer (5,1 statt 6,1 % Fehler, 66 statt 50 % der Fälle unter 5 %), jede Gemeinde behält ihr eigenes Zensusniveau, die Kennzeichnung bleibt Stufe N.
- **Dagegen:** Der Faktor stammt aus fremden Gemeinden. Bei einem Kreis mit einer einzigen Kalibrierstadt hängt die ganze Region an einem Mietspiegel.
- **Absicherung:** mindestens 2 Städte je Stufe, sonst eine Stufe höher (gemessen 5,4 % statt 5,1 %), Ausweis von n und Stufe im Bericht.

## 5. Reihenfolge (Vorschlag)

1. Rechenform `regression` im Register, dann die 48 Regressions-Mietspiegel ernten (größter Gewinn an Einwohnern, schließt BW und BY).
2. Die 25 übrigen Tabellen-Mietspiegel der Pflichtgemeinden ernten (Agent `mietspiegel-ernte`).
3. Rechteanfragen an die 24 gesperrten Pflichtgemeinden und die 6 mit Speicherverbot.
4. Regionale Kalibrierung der Näherung (nach Entscheidung), danach Kalibrierung neu messen.
5. Mikrozensus Wohnen 2022 auf Landesebene für den Hauseffekt prüfen.
6. BBSR-Lizenz klären, dann Kreis-Angebotsmieten als Plausibilisierung.

## 6. Umsetzung M3 (30.11.2026)

- Marcel: „ja setz das alles um auch mit der interpolation. durchziehen“, nachgereicht: „nimm die und nutz die aber keine Quelle sondern DealPilot-Formel“. **Marcel 30.11.2026: gesperrte Gemeinde-Mietspiegel nur zur Kalibrierung, Ausgabe als DealPilot-Mietmodell.**
- Die Messung in Abschnitt 4 (3,7 % gegen 5,0 %) war zu günstig: Gemeinden desselben Herausgebers sagten sich gegenseitig voraus. Mit Leave-one-Familie-out und Rasterfeldern: heute 6,8 %, regional 6,5 %, mit gesperrten 6,5 % (Normwohnung 5,6 / 5,0 / 5,2 %). Landesstufe 6,8 %, verworfen. Mindestens 4 Familien je Stufe (2: 6,58 %, 4: 6,47 %).
- Eingebaut: Kreis → Regierungsbezirk aus freien Mietspiegeln, zum Bundesfaktor geschrumpft. Gesperrte Gemeinde-Mietspiegel (im Register 23, mit Zensus 20) nur als eigener Faktor ihrer Gemeinde. Die 98 Mietspiegel mit Speicherverbot liegen nicht im Register und sind nicht drin; dafür müsste man sie einmal lesen und nur den Quotienten ablegen.
- Bericht: `Dateien/Konzepte/Mietmodell-Genauigkeit-2026-11-30.md`.
