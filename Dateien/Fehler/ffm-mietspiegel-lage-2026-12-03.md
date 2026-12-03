# Frankfurter Mietspiegel 2026: Lage 1 bis 10 je Adresse (v5910, 03.12.2026)

Auftrag Marcel 03.12.2026: „Frankfurter Mietspiegel? Da haben wir zehn eigene Lagekategorien. Schau und recherchiere, wie
genau das richtig ist. Und übernimm das, was deine Recherche ergibt.“

Commits: `5180831f0` (Code, Verzeichnis, Prüfer), `26c702714` (Frontend-Konstanten). Staging ausgerollt, mb-backend neu
gebaut. Nicht auf Prod.

## 1. Recherche (amtliche Quellen der Stadt)

| Frage | Befund | Beleg |
|---|---|---|
| Jahrgang | Frankfurter Mietspiegel 2026, qualifiziert, anerkannt 25.06.2026, gültig bis 31.05.2028 | frankfurt.de/mietspiegel, Mietspiegel-PDF S. 4 bis 5 |
| Wie wird die Lage bestimmt? | „Der Mietspiegel weist unterschiedliche und adressgenaue Wohnlagen aus: Die Lage-Kategorien 1 bis 10“. Neue Methode 2026: Lagefaktoren statistisch geprüft, Preis-Einfluss je Adresspunkt bestimmt, daraus Preis-Klassen gebildet | Mietspiegel 2026 S. 9 |
| Stufen und Namen | zehn Stufen „Lage 1“ bis „Lage 10“, ohne Namen. Wörtlich: „Sie stellen Preis-Klassen dar und sind nicht wertend als ‚einfache‘, ‚gute‘ oder ‚sehr gute‘ Lagen zu verstehen.“ | S. 9 |
| Wirkung | Zuschlag in €/m² auf die Basis-Netto-Miete: Lage 1 ±0,00, 2 +0,59, 3 +0,77, 4 +1,06, 5 +1,49, 6 +1,92, 7 +2,46, 8 +2,76, 9 +4,68, 10 +5,32 | S. 22 Tabelle Wohnlagen |
| Wo steht die Lage je Adresse? | vier Wege: Online-Mietspiegel-Rechner (frankfurt.de/mietspiegel-rechner), tabellarisches Wohnlagen-Verzeichnis (Downloads auf frankfurt.de/mietspiegel), Geoportal (geoportal.frankfurt.de/wohnlagen), Behördenauskunft 115. Übersichtskarte S. 24 nur zur groben Orientierung | S. 22 |
| Verzeichnis | „Lage-Verzeichnis für den Mietspiegel 2026“, Stand 15.06.2026 (Adressbestand 15.04.2026), 1.901 Seiten, Spalten Straße, Hausnummer, Zusatz, Lage-Kategorie. Bei Hausnummernbereichen die erste Nummer. 254 Adressen ohne Zuordnung (Flughafen, Gewerbe, Mainufer, Grünflächen), nicht enthalten | Verzeichnis S. 1 |
| Maschinell nutzbar? | Ja. Geoportal-Ebene „Wohnlagen laut Mietspiegel 2026“ = WMS und WFS `https://geowebdienste.frankfurt.de/WFS_Wohnlagen_2026` (93.078 Adresspunkte mit Lage_Kategorie, Zuschlag, Adresse). Metadatensatz 5ca18249-e58c-4586-bcf8-82aa757c0db5 im Geodatenkatalog Frankfurt: „Es gilt die Datenlizenz Deutschland – Namensnennung – Version 2.0“, Vermerk „© Amt für Wohnungswesen Frankfurt am Main“ | geodatenkatalog.frankfurt.de, CSW GetRecordById |
| Rechtsgruppe | Mietspiegel selbst: Gruppe a, Impressum S. 2 „© Alle Rechte vorbehalten“ (bleibt gesperrt, M8 Einzelwert). **Das Lage-Verzeichnis ist dagegen ausdrücklich offen lizenziert** (dl-de/by-2-0), nur Namensnennung | Rechtsbericht `Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md`, Metadaten oben |
| Zuordnung Wohnlage des Ausschusses → Lage-Kategorie | gibt es nicht, die Stadt schließt sie aus (Zitat S. 9 oben). Deshalb keine Umrechnung von einfach/mittel/gut auf 1 bis 10 | S. 9 |

## 2. Abgleich mit dem Repo

- `werte/06412000.json` (Mietspiegel 2026) **stimmt**: Jahrgang 2026, Stand 06/2026, Skala Lage 1 bis 10 mit allen zehn
  Zuschlägen gleich S. 22. Tabelle 1 (Basis-Netto-Miete 16 bis 234 m²) gegen das PDF maschinell verglichen: 219 von 219
  Werten gleich. Alle 32 Zu- und Abschläge der Tabelle 2 gleich (die Datei teilt „gedämmtes Dach oder Baualter ab 1978“
  bewusst in zwei Faktoren, daher 33).
- **Falsch bzw. fehlend war die Verdrahtung:** die Lage kam im Wertkern nie an (`mietanker_kontext.js` setzte keine),
  und die App bot das vorhandene Feld `ms_lage` für Frankfurt nicht an, weil die Route die Auswahl nur für
  Tabellen-Mietspiegel lieferte (Frankfurt ist eine Regression). Ergebnis bisher: in Frankfurt rechnete der Mietspiegel
  nie, weder in der App noch im Bericht.
- Hinweis zur Ablage: `werte/06412000.json` liegt seit v5080 im Repo (Rechtevorbehalt, kein Speicherverbot). Die Regel M7
  (Raster nur lokal) gilt für Raster mit Speicherverbot, Frankfurt fällt nicht darunter. Nicht verändert.

## 3. Umgesetzt (v5910)

Bevorzugter Weg aus dem Auftrag: **Lage automatisch aus der Adresse**, weil ein amtlicher, offen lizenzierter Dienst
existiert.

- `marktbericht/backend/src/lib/mietspiegel/lage/06412000.json`: Lage-Verzeichnis aus dem WFS, 92.789 Adressen in 2.995
  Straßen (93.078 Punkte, 289 doppelte Punkte mit gleicher Kategorie), keine Adresse mit zwei Kategorien. Herkunft im
  Kopf (Dienst, Metadaten, Karte, Beleg S. 9 und 22, Lizenz, Vermerk, Abrufdatum). **Gegenprobe gegen das
  PDF-Verzeichnis Stand 15.06.2026: 92.887 von 92.887 Zeilen gleich.**
- `tools/ffm-wohnlagen-holen.mjs`: holt das Verzeichnis neu (`--pruefen` nur zählen). Bei der nächsten Fortschreibung
  (spätestens 2028) laufen lassen.
- `lib/mietspiegel/lage.js`: `lageWaehlen` als EINE Stelle für Route und Wertkern. Eigene Angabe vor Verzeichnis.
  Treffer nur an gleicher Straße und Hausnummer, Zusatz zählt (Ackermannstraße 2 = Lage 3, 2a = Lage 2, 2b = keine Lage).
  Ohne Zusatz nur dann über die Zusätze, wenn alle dieselbe Kategorie tragen. Kein Treffer = keine Lage, nie Nachbarnummer
  oder Straßenmittel. „Str.“ und „Straße“ gleich, Bereiche „13-15“ = 13 (Regel der Stadt).
- Route `GET /mietspiegel`: nimmt `strasse` und `hnr` (oder `adresse`), liefert `lage_wahl` (Text, Vermerk) bzw.
  `lage_fehlt`, und für Frankfurt `auswahl.lage` = Lage 1 bis 10 **ohne Beträge** (M8) mit `lage_noetig`.
- Wertkern: `mietanker_kontext.js` nimmt `ref.mietspiegel_lage` (Feld `ms_lage`) bzw. die Adresse. Die Herkunft der
  Vergleichsmiete nennt die Lage und den Lizenzvermerk („Lage 5 laut Lage-Verzeichnis zum Frankfurter Mietspiegel 2026
  (Berger Straße 100), © Amt für Wohnungswesen Frankfurt am Main, Datenlizenz Deutschland Namensnennung 2.0“) bzw.
  „Lage 9 (eigene Angabe)“. Ohne Lage kein Mittelwert, `CrossCheckService` schreibt den Hinweis „Lage fehlt. …“ in die
  Notizen (`mietspiegel_lage_fehlt`), die Miete kommt dann wie bisher aus der nächsten Stufe der Rangfolge.
- Die Wohnlage des Ausschusses (`vgf_wohnlage` → `ref.lage`, Zins, v5880) bleibt getrennt und geht nie in den Mietspiegel.
- Mapper und Orchestrator: `ms_lage` → `mietspiegel_lage`.
- App (`potenzial.js`, Buster v5910): Feld „Lage laut Mietspiegel“ im Kasten „Merkmale laut Mietspiegel“ (erscheint nur
  bei Mietspiegeln mit Lage je Adresse, heute nur Frankfurt). Leere Auswahl zeigt „aus der Adresse, Lage N“ bzw. den
  Hinweis „Lage fehlt. …“. Straße und Hausnummer gehen mit jeder Mietspiegel-Abfrage mit.
- Kundentexte ohne Gedankenstrich und Semikolon (Prüfer B74 prüft den Hinweis).

## 4. Prüfung

- `wertermittlung-pruefen` RC 0, neu **B74** (9 Punkte): Verzeichnis mit Zusatz, Schreibweisen, Gegenprobe ohne Raten,
  Adresse → Lage 5 = 9,02 + 1,49 = 10,51 €/m² mit Vermerk, eigene Lage 9 = 13,70, ohne Lage kein Wert mit Hinweis,
  Wohnlage des Ausschusses wird nicht zur Lage-Kategorie, Mapper, Route-Auswahl ohne Beträge.
- `mietmodell-pruefen`, `objekt-mapper-pruefen`, `prompt-lecks-pruefen`, `buster-ebenen-pruefen`,
  `mietpotenzial-pruefen` (320/320) RC 0.
- `deploy-staging.ps1`: ausgerollt 26c702714. Er meldet zwei fremde, schon vorher bestehende Befunde (Register-Deckung
  „Abweichung formel/geltungsbereich: 12“, Register und Datenbank weichen ab), nicht aus diesem Paket.

**Nachweis Staging** (Route `/api/v1/marktbericht/mietspiegel` im mb-backend-Container, ohne Kontingent, Frankfurt,
Baujahr 1960, 70 m²):

| Anfrage | Mietspiegel Mittelwert | Lage |
|---|---:|---|
| ohne Adresse | kein Wert | „Lage fehlt. …“ |
| Berger Straße 100 (Muster) | 10,51 | Lage 5 aus dem Verzeichnis |
| Berger Straße 100, eigene Lage 9 | 13,70 | Lage 9 (eigene Angabe) |
| Ackermannstraße 2a | 9,61 | Lage 2 aus dem Verzeichnis |
| erfundene Straße | kein Wert | „Lage fehlt. …“ |
| Berger Straße 100 mit `nur_frei=1` (Prod-Weg) | 10,51 | Lage 5 (Einzelwert M8) |

Wertkern im Container (`vergleichsmieteKontext` mit echter Datenbank): Adresse → Lage 5, 10,51 €/m² mit Vermerk.
Ohne Adresse, nur Ausschuss-Wohnlage „mittel“ → keine Lage, Hinweis. Eigene Lage 9 → 13,70.

## 5. Offen

- Abnahme in der App (nicht im Browser gemessen): Frankfurter Objekt öffnen, Reiter Miete, Kasten „Merkmale laut
  Mietspiegel“ zeigt „Lage laut Mietspiegel“ mit „aus der Adresse, Lage N“. Danach Stufe-3-Bericht (Kontingent).
- Die Herkunftszeile der Frankfurter Wertedatei trägt Seitenangaben mit Halbgeviertstrich („S. 5–6“). Alttext aus der
  Ernte, im Bericht sichtbar. Nicht in diesem Paket geändert.
- Das Verzeichnis gilt bis zur Fortschreibung. Eintrag im Jahreswerte-Register oder im Mietspiegel-Wächter wäre sinnvoll
  (heute nur der Hinweis im Kopf von `tools/ffm-wohnlagen-holen.mjs`).
- Andere Städte mit Lage je Adresse (z. B. Berlin, München Wohnlagenkarte) laufen noch nicht über `lage/`. Der Weg ist
  allgemein gebaut (Datei je AGS), es fehlt nur die Ernte.
