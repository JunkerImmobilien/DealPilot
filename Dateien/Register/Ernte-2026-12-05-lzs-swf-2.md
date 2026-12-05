# Ernte 05.12.2026 (2) · Jahrgang 2026 bei Liegenschaftszinssatz und Sachwertfaktor

Dauerauftrag Marcel 05.12.2026 („neben bei durchgehend ernten“). Gebiet: Jahrgang-2026-Abgleich
LZS/SWF in NW, NI, SN, SH, BW (freie Berichte) und BE. Je Ausschuss den jüngsten Jahrgang im
Register gegen den jüngsten veröffentlichten Bericht gestellt. Nur Registerdateien, keine
Datenbank, kein Prod. Vergleichsfaktoren, UK und Mietspiegel nicht angefasst (parallele Agenten).

## Ergebnis in Zahlen

| | Anzahl |
|---|---:|
| neue Werte | **8** (LZS, Stadt Unna, aus dem zuständigen Kreis Unna, Berichtsjahr 2025) |
| neue Sperren | 0 |
| Werte mit Vermerk „neuerer Jahrgang kostenpflichtig“ | 8 (Heilbronn, 4 LZS + 4 SWF) |
| neue Datei | `lzs-nw-unna-2026.json` (in SAATDATEIEN) |

## Lage gemessen (jüngster Jahrgang mit Wert je Ausschuss)

Messung über `leseSaatdateien()` je `gaa_name`, LZS und SWF getrennt.

| Land | Befund |
|---|---|
| **NW** (73 Ausschüsse) | LZS Berichtsjahr 2025 aus den Grundstücksmarktdaten NRW (GMD 2026, Zeitstempel 15.09.2026), SWF 2026 aus den GMB 2026. Das ist der jüngste Jahrgang (GMB 2027 erscheint ab Februar 2027). **Einzige Ausnahme: Stadt Unna, LZS nur 2024** → siehe unten. |
| **NI** (9 Ausschüsse + OGA) | LZS aus GMD 2026 (Berichtsjahr 2025), SWF 2026. Aktuell. |
| **SN** | Dresden und Leipzig 2026 mit Wert, die übrigen elf Ausschüsse 2026 als Sperre (Vorgänger: Zwickau gekürzt, Bautzen genehmigungspflichtig, Meißen ohne Werte). Aktuell. |
| **SH** | Ernte 22.11./26.11.; Lübeck, Ostholstein, Hzgt. Lauenburg „Berichtszeitraum 2021–2025“ sind die jüngsten Blätter, die übrigen Kreise Sperren 2025 mit Grund. Aktuell. |
| **BE** | LZS und SWF 2026 (05-02-010-2600, 05-03-010-2600). Aktuell. |
| **BW** | 11 Ausschüsse mit Werten älter als 2026, einzeln geprüft (unten). Die großen Städte (Stuttgart, Karlsruhe, Mannheim, Freiburg, Heidelberg, Pforzheim, Reutlingen, Tübingen) sind Sperren mit Preis und Bestellweg. |

## Was neu ist

### NW · Stadt Unna, AGS 05978036 — 8 Werte
- **Grundstücksmarktbericht 2026 für den Kreis Unna, S. 4:** „Eine weitere Zusammenführung hat zum
  1. Januar 2025 mit dem Gutachterausschuss im Kreis Unna und dem Gutachterausschuss in der Stadt
  Unna stattgefunden. Somit umfasst der Zuständigkeitsbereich des Gutachterausschusses im Kreis Unna
  jetzt alle Städte und Gemeinden … Ab dem Jahr 2024 sind auch die Daten der Stadt Unna enthalten.“
  https://www.gars.nrw/images/user/GA_Kreis_Unna/pdf/GMB_33200_2026.pdf (dl-de/zero-2-0, S. 2)
- Für die Stadt Unna gibt es keinen GMB 2026 mehr (BORIS `GMB_28700_2026.pdf` → 404, 2025 → 200).
- **Fehler im Register:** Die Kaskade sucht zuerst unter der 8-stelligen AGS. Dort lagen nur die
  Sätze des aufgelösten Stadtausschusses (Berichtsjahr 2023/2024). Jede Bewertung in Unna rechnete
  deshalb mit dem Zinssatz 2024 eines Ausschusses, den es nicht mehr gibt, und nie mit dem
  zuständigen Kreis (efh 1,3 statt 0,9 %, mfh 3,2 statt 3,5 %, we_v 2,1 statt 1,9 %).
- **Behebung:** die 8 Kreissätze (GMD 2026, Berichtsjahr 2025, Region gesamt, Stichtag 2025-12-31,
  Modell und Lizenz unverändert) auf AGS 05978036 gespiegelt, mit Beleg der Zuständigkeit
  (`belege[].art = zustaendigkeit`, Feld `zustaendigkeit`) und Fundstelle Kap. 5.1.5 S. 38.
  Die alten Stadt-Unna-Sätze bleiben als Geschichte: mit Wertermittlungsstichtag 30.06.2025
  greift weiter 2024 (gemessen mit `mitRegisterStichtag`), heute der Kreis.
- SWF: die Stadt Unna hatte nie eigene Sätze, die Kaskade fällt dort schon auf den Kreis (2026).
- Gemessen: das ist der einzige NW-Ausschuss mit älterem LZS-Jahrgang. Lünen (Zusammenführung
  02/2023) führt keine eigenen LZS-Sätze.

### BW · Heilbronn, AGS 08121000 — Vermerk am Satz
- Stadtseite „Wertermittlung von Immobilien“ (gelesen 05.12.2026): „Den Immobilienmarktbericht 2026
  gibt es beim Vermessungs- und Katasteramt für 40 Euro zu kaufen (als PDF-Datei oder in
  Papierform erhältlich).“ Frei verlinkt sind nur 2025 und älter.
  https://www.heilbronn.de/rathaus/stadtverwaltung-aemter-a-z/dezernat-iv-buergermeister-andreas-ringle/vermessungs-und-katasteramt/wertermittlung-von-immobilien.html
- Die 8 Werte aus dem IMB 2025 (lzs-bw.json, swf-bw.json) tragen jetzt `neuerer_jahrgang`
  (Konvention wie Waiblingen/Korb): Bericht, `zugang: kostenpflichtig`, Gebühr, Bestell-Link,
  Wortlaut. **Keine Sperre 2026 angelegt** — sie würde im Index den jüngeren Platz nehmen und die
  nutzbaren 2025er-Werte verdrängen.

## Geprüft, ohne neuen Wert (BW)
| Ausschuss | jüngster Satz | Befund 05.12.2026 |
|---|---|---|
| Bruchsal | GMB 2025 | GMB 2026 ist nur „Zwischeninformation (ohne Bodenrichtwertfortschreibung)“, 15 S., Kap. 1–4 ohne LZS/SWF; Vorwort: „Grundlage der Modellbeschreibungen … bleibt zunächst der zuletzt veröffentlichte Grundstücksmarktbericht 2025.“ Künftig nur noch zweijährige Fortschreibung. |
| Böblingen/Schönbuch | GMB 2025 | Seite führt 2025 als jüngsten (davor 2023, 2022 …): zweijährig. |
| Pfullingen | LZS 01.01.2025 | Seite führt nur 2025. |
| Württembergisches Allgäu (Wangen) | Übersicht 01.01.2025 | Seite führt nur 2025. |
| Hegau-Hochrhein, Bodensee West, Horb, Lahr (2023/2024), SW Schwarzwald-Baar, Östl. Bodenseekreis | 2025 | kein 2026er-Dokument auffindbar; BW-Bodenrichtwerte und die meisten Ableitungen laufen im Zwei-Jahres-Takt (01.01.2025 → 01.01.2027). Geratene 2026er-Dateinamen (Radolfzell, Pfullingen, Wangen, Horb) → 404. |

## Offene Fragen an Marcel
1. **Heilbronn 2026 (40 €):** kaufen? Die schriftliche Genehmigung vom 23.09.2026 nennt „ganzer
   Bericht“ — gilt sie auch für den Bericht 2026, oder braucht es eine neue?
2. **Aufgelöste Ausschüsse allgemein:** Unna war in NW der einzige Fall. Soll die Kaskade künftig
   eine Zuständigkeitsliste kennen (8-stellig → Kreis ab Datum), statt Sätze zu spiegeln? Das wäre
   Code, nicht Register — hier bewusst nicht angefasst.

## Prüfer
- `node tools/saat-pruefen.mjs marktbericht/backend/src/lib/register/lzs-nw-unna-2026.json` → RC 0
- `node tools/saat-pruefen.mjs --basislinie` → RC 0 (nichts über dem Deckel, 166 Dateien)
- `node tools/wertermittlung-pruefen.mjs` → RC 0
- `node tools/messe-schleife-daten.mjs` → RC 0: 166 Dateien, 18.525 Sätze, 6.189 Werte (LZS 2.524, SWF 847, UK 297)
- `node tools/sperren-anfrageliste.mjs` → RC 0, 12.336 Sperren, 397 Ausschüsse, 368 mit E-Mail (unverändert), Kontaktdatei sauber
- LZS-Näherung nicht neu abgeleitet: 8 Sätze, Kopien bestehender Kreiswerte, keine starke Änderung.
