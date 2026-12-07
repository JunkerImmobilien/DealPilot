# Ernte 05.12.2026 · Vergleichsfaktoren, UK Fläche, WGFZ

Dauerauftrag Marcel 05.12.2026 („neben bei durchgehend ernten“). Gebiet dieses Laufs:
Vergleichsfaktoren ETW/EFH je Ausschuss, Umrechnungskoeffizienten Grundstücksgröße und WGFZ.
Nur Dateien unter `marktbericht/backend/src/lib/register/`, keine Datenbank.

## Ergebnis

**47 neue Werte, 0 neue Sperren** (Register: 6.134 → 6.181 Werte, `vgf` 1.305 → 1.350, `uk_wgfz` 118 → 120).

| Land | Ausschuss | Kennzahl | Werte | Jahrgang / Stichtag | Lizenz | Fundstelle |
|---|---|---|---:|---|---|---|
| BB | Landkreis Havelland | vergleichsfaktor EFH/ZFH | 12 | GMB 2025 / 01.07.2025 | dl-de/by-2-0 | S. 65–69 |
| BB | Landkreis Havelland | vergleichsfaktor DHH/REH/RMH/RH | 24 | GMB 2025 / 01.07.2025 | dl-de/by-2-0 | S. 79–83 |
| BB | Landkreis Havelland | vergleichsfaktor ETW | 6 | GMB 2025 / 01.07.2025 | dl-de/by-2-0 | S. 101–105 |
| NI | GAG Lüneburg (Jesteburg EFH, Tostedt ETW, Amelinghausen EFH) | vergleichsfaktor | 3 | Dashboards 2026 / 01.01.2026 | dl-de/by-2-0 | Dashboards 2026_vg_efh_lgwl, 2026_vg_etw_lgwl, 2026_vg_efh_lglg |
| SN | Stadt Leipzig | umrechnungskoeffizient_wgfz | 1 | Marktbericht 2026 / 01.01.2026 | Alle Rechte vorbehalten, Erlaubnis lt. Marcel | Tab. 128, S. 88–89 |
| SN | Landeshauptstadt Dresden | umrechnungskoeffizient_wgfz | 1 | GMB 2026 / 01.07.2025 | urheberrechtlich geschützt, Erlaubnis lt. Marcel | Kap. 7.2.2, S. 69–70 |

Quellen:
- Havelland: https://gutachterausschuss.brandenburg.de/sixcms/media.php/9/GMB_HVL.pdf
- NI: https://public.tableau.com/views/2026_vg_etw_lgwl/dash (und die zwei EFH-Dashboards), Profil ogagmd2026
- Leipzig: https://static.leipzig.de/fileadmin/mediendatenbank/leipzig-de/Stadt/02.6_Dez6_Stadtentwicklung_Bau/62_Amt_fuer_Geoinformationen_und_Bodenordnung/Gutachterausschuss/Marktbericht_Leipzig_2026.pdf
- Dresden: https://www.dresden.de/media/pdf/vermessung/2026-Grundstuecksmarktbericht.pdf

## Was die Sperren waren und warum sie nicht mehr gelten

**Havelland (42 Sätze, `vgf-bb-kreise-2026.json`).** Seit der Ernte vom 27.10.2026 vorgemerkt,
mit zwei technischen Sperrgründen:
1. Häuser: Gebäudefaktoren je m² **Brutto-Grundfläche**. Die Leseroutine las die Bezugsart damals
   als Zahl der Wohnfläche. Seit v3008 liest `gutachterausschuss.js` sie aus `liefert_einheit`
   und `vergleichsfaktor_eingabe.js` multipliziert mit der BGF. Ohne BGF am Objekt kein Wert.
2. ETW: zwei Tabellen je Vermietungszustand, „ein Merkmal, das DealPilot nicht führt“. Seit v3008
   gibt es das Merkmal `vermietet` (aus dem Vermietungsstand: Vollvermietet = ja, Leer = nein).
   Umgesetzt als `verzweigt` über `vermietet`; teilweise leer oder ohne Angabe = kein Wert.

Jede Tabellenzeile (Häuser 8–11 Zeilen je Tabelle, ETW 5–6) gegen `pdftotext -raw` der Seiten
67, 69, 81, 83, 103 und 105 geprüft: alle Zeilen gleich. Anpassungsfaktoren RND und
Grundstücksfläche gegen die Seiten gelesen. Ein Anwendungsbeispiel druckt der Bericht nicht;
geprüft wurde deshalb die Leseroutine an neun Fällen gegen Hand-Sollwerte aus den Tabellen:

| Fall | Soll | Ist |
|---|---:|---:|
| Falkensee EFH, BGF 200, BRW 300, RND 45, 700 m² | 2.248 × 0,90 × 0,96 = 1.942,27 €/m² BGF | 1.942,27 (Objektwert 388.454 € = × 200 m² BGF) |
| Nauen EFH an der Norm (BGF 250, BRW 100, RND 35, 1.000 m²) | 1.036 | 1.036 |
| Nauen EFH, BRW 125, RND 40, 1.125 m² | 1.090 × 1,10 × 1,04 = 1.246,96 | 1.246,96 |
| Falkensee RH an der Norm | 2.309 | 2.309 |
| Falkensee ETW vermietet / leer (RND 55, BRW 450) | 3.144 / 3.714 | 3.144 / 3.714 |
| Falkensee ETW ohne Vermietungsangabe | kein Wert | kategorie_fehlt |
| Rathenow ETW vermietet (RND 45, BRW 100) | 1.288 | 1.288 |
| Falkensee EFH ohne BGF | kein Wert | bedingung_nicht_pruefbar |

**NI (3 Sätze).** Die Dashboards führen einen Lagekoeffizienten unter einem Namen, der Gemeinde
oder Samtgemeinde bedeuten kann („Tostedt“ 0,85, „Jesteburg“ 1,05, „Amelinghausen“ 0,76). Für die
NAMENSGLEICHE Mitgliedsgemeinde ist der Koeffizient in beiden Lesarten derselbe; so steht
Lüchow (Wendland) 03354018 schon als Wert im Register. Die übrigen Mitgliedsgemeinden bleiben
gesperrt. Gebaut aus einem Geschwistersatz desselben Dashboards, Lage als feste Korrektur.
Gegenprobe: Quotient zum Geschwistersatz = Verhältnis der Lagekoeffizienten (0,8500; 1,05/1,03;
0,76/1,01).

**Leipzig und Dresden WGFZ (`uk-wgfz-ost-west-2026.json`).** Einziger Sperrgrund war die Lizenz.
Marcel hat am 22.11.2026 die Umrechnungskoeffizienten derselben Berichte freigegeben („wie LZS
weiter nutzen“); umgestellt wurden damals nur die Flächen-UK. Die Freigabe ist im Satz unter
`freigabe` vermerkt.
- Leipzig: Tabelle 128 (WGFZ 0,1–6,0); alle 60 Werte gleich der Gleichung 0,2586 + 0,7414 × WGFZ
  auf zwei Stellen. Anwendungsbeispiel S. 89: 300 × 2,04 / 1,74 = 352 €/m², Kern 351,72.
- Dresden: ln(Bodenpreis) = 0,7359 × ln(WGFZ) + 6,1763 (S. 70) als `wgfz_potenz`.
  Anwendungsbeispiel: 590 × 680,00 / 408,34 = 983 €/m², Kern 982,62.
- Geltung: Geschossbau (mfh, etw, gemischt; Dresden auch Büro). EFH/ZFH/DHH/RH sind
  ausgeschlossen, dort rechnen beide Städte über die Fläche (sonst doppelte Anpassung).

## Geprüft und unverändert (keine neue Zahl möglich)

- **Großstädte BW ETW-Vergleichsfaktor:** Stuttgart (Kap. 6 nur im Kaufbericht, Internetversion
  2026 nachgelesen), Karlsruhe (Kap. 5.9 nur im Kaufbericht; Informationen 2026 vom 09.10.2026 sind
  Zwischenbericht), Heilbronn (Bericht 2026 noch nicht online), Tübingen (2026 nicht online),
  Mannheim, Freiburg, Heidelberg, Pforzheim. Die Sperren mit Weg bleiben.
- **Bielefeld:** Der ETW-Vergleichswert läuft in NRW über den Immobilienrichtwert. Bielefeld führt
  Umrechnungstabellen für ETW und EFH/ZFH (`uk-irw-nw-owl-2026.json`, Werte). Der Satz im Backlog
  („amtlicher ETW-Vergleichsfaktor für Bielefeld nicht im Register“, Westerfeld-Aufteilerwert)
  betrifft also nicht das Register. Zu prüfen ist, warum der Aufteilerwert je Einheit den IRW nicht
  nimmt, sondern Stufe M aus Angeboten (Code, nicht Ernte).
- **BW Fachinformationen 2026:** 53 der 2022/2023/2025er-Dateinamen auf 2026 umgeschrieben und
  abgefragt: 52 × HTTP 404, die Dateinamen ändern sich je Jahrgang. Gefunden wurde nur
  Linzgau – Gehrenberg (2 Seiten, „Es wurden keine örtlichen Umrechnungskoeffizienten abgeleitet“,
  wie im Register). Ein Verzeichnis gibt es nicht (403).
  Bleibt N112 (5): nur einzeln über BORIS-BW auffindbar.

## Offene Fragen an Marcel

1. **Havelland `verwendung`:** Der Ausschuss schreibt „geeignete Grundlage für die Ermittlung des
   Vergleichswertes im Sinne des Bewertungsgesetzes“ und „empfiehlt, … für die Ermittlung des
   Verkehrswertes … auf ihre Verwendbarkeit eingehend zu prüfen“. Das ist eine Prüfempfehlung, kein
   Ausschluss wie in Berlin. Deshalb steht `produkt`. Bei `intern` nur dieses Feld in den 42 Sätzen
   ändern. Achtung: Der Hinweistext für `intern` in `vergleichsfaktor_eingabe.js` sagt dann
   „ausdrücklich nur für die steuerliche Bedarfsbewertung“. Das passt nicht zum Havelland-Wortlaut.
2. **WGFZ Leipzig/Dresden:** Die Freigabe vom 22.11. („Umrechnungskoeffizienten“) habe ich auf die
   WGFZ desselben Berichts bezogen. Bei Einwand beide Sätze zurück auf Sperre (`freigabe.vorher`).
3. Weiter offen aus früheren Läufen: Markgräflerland-Breisgau UK-Fläche (Vervielfältigungsverbot),
   Calw/Sinsheim (Anlage 36 BewG als „passend“ übernommen), OGA Brandenburg (Zustimmung angefragt).

## Prüferläufe

| Werkzeug | RC |
|---|---|
| `saat-pruefen.mjs` (die vier geänderten Dateien, voller Vertrag) | 0 |
| `saat-pruefen.mjs --basislinie` | 0 (nichts über dem Deckel) |
| `uk-flaeche-pruefen.mjs` | 0 (123 Anwendungsbeispiele) |
| `uk-wgfz-pruefen.mjs` | 0 (119 Werte, 119 Beispiele getroffen) |
| `irw-pruefen.mjs` | 0 |
| `sperren-anfrageliste.mjs` | neu erzeugt (12.332 Sperren, 397 Ausschüsse) |
| `messe-schleife-daten.mjs` | 6.181 Werte, `register-stand.js` beider Ordner neu |

`uk-naeherung-ableiten.mjs` nicht gelaufen: keine neue Flächentabelle.
