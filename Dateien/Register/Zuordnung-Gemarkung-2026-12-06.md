# Zuordnung Gemarkung / Ortsteil / Zone · Ernte 06.12.2026

Auftrag 2 aus `naechste-ernte-2026-12-05.md`, von Marcel am 06.12.2026 freigegeben. Geerntet wurden die
**Zuordnungstabellen** (Gemarkung/Ort/Gemeinde/Zone → Klasse) aus denselben Dokumenten, deren Zahl im
Register als Sperre mit `zugang: 'frei'` steht. **Nichts ist verdrahtet, keine Sperre ist umgebaut.** Die
Tabellen liegen als Datendateien neben dem Register, stehen nicht in `SAATDATEIEN` und werden von keinem
Rechenweg gelesen. Ob Gemarkung bzw. Bodenrichtwertzone ein Merkmal im Kern wird, entscheidet Marcel.

## Geerntete Dateien

`marktbericht/backend/src/lib/register/zuordnung/`

| Datei | Inhalt | Quelle, Fundstelle | Lizenz |
|---|---|---|---|
| `ni-northeim-2026.json` | GAG Northeim, Reihenhäuser/DHH: **ein** Modell für Northeim, Goslar, Holzminden, Altkreis Osterode und Altkreis Göttingen (gleiche Stichprobe, Normobjekt 1.590 €/m² ± 307 in LAGE 03). Zuordnung Gemarkung/Ort → LAGE 01–05: Northeim 164 Einträge (Blatt 25), Goslar 94 (Blatt 25), Holzminden 80 (Blatt 27, **alle Lage05**), Altkreis Osterode 35 (Blatt 24, **alle Lage05**); Klassenwerte LAGE 01–05 × mod. Baujahr 1950–2000. Dazu die Lagekoeffizienten mit Ortsteil-Wortlaut für EFH Northeim, Goslar, Altkreis Göttingen und ETW Northeim, Goslar (Blätter „UK LAGE“) | Tableau Public `2026_vg_rh_nomnom/Dash` u. a., Datenbasis 01.01.2026, veröffentlicht 08.04.2026 | dl-de/by-2-0, Vermerk der GAG NI |
| `ni-otterndorf-2026.json` | GAG Otterndorf, LK Rotenburg (Wümme), EFH und RH: Lage **je Gemeinde/Samtgemeinde wörtlich** (EFH 1,03 / 1,00; RH 1,01 / 0,97), alle 57 Gemeinden zugeordnet | `2026_efh_vg_ottrow`, `2026_rh_vg_ottrow`, Blatt „UK LAGE“ | dl-de/by-2-0 |
| `ni-boris-gemarkungen-wgfz-2026.json` | (a) Gemarkungsverzeichnis Gemeinde × Gemarkung (Nummer, Name, Zahl der Baulandzonen) für 21 NI-Kreise, (b) für die 42 WGFZ-Sperren jede Baulandzone, die die WGFZ-Tabelle trägt (BRW-Nummer, Gemarkung, BRW, Nutzung, WGFZ der Zone, Tabellen-ID) | BORIS-NI WFS `boris_2026_wfs` (Stichtag 01.01.2026), Felder `boris:gemarkung`, `boris:listeUmrechnungstabelle` | dl-de/by-2-0, © GDI-NI |
| `st-gaa-regionstypen-2025.json` | GAA Sachsen-Anhalt: Gemarkungen der Großstadtrandlage (Börde 19, Jerichower Land 8, Saalekreis 27, Salzlandkreis 1, kreisfreie Städte 3; *) = Wolfsburg), dazu die drei Regelsätze des Dokuments („Alle nicht genannten … Dörfer“) | „Zuordnung der Gemarkungen in Regionstypen“ (15.01.2025), S. 1–4 | kein Vermerk im Dokument; LVermGeo-Nutzungsbedingungen Nr. 2 → dl-de/by-2-0 (wie `vgf-st-2025.json`) |

**Leseweg NI:** VizQL-Sitzung je Blatt (`tools/swf-register/ernter/vizql/tab.mjs`), SVG-Export, Texte mit
Position zeilenweise. Die Spalten `ags`/`gemarkungsnr` in `ni-northeim` stammen **nicht** aus dem Dashboard,
sondern aus dem Namensabgleich mit BORIS-NI; Gemeindeverbände (Samtgemeinden) aus dem Gemeindeverzeichnis
Destatis GV-ISys 31.12.2024. Offen im Abgleich: Northeim 2 (Oldenrode zweimal, „Solling-Bodenfelde“),
Goslar 23 (Wohnplätze wie Oderbrück, Dammhaus — keine Gemarkungen), Holzminden 3 Doppelnamen.

**ST-Abruf:** Das Geodatenportal lieferte am 06.12. durchgehend HTTP 500 („Cannot connect to the
database“). Gelesen wurde die Sicherung im Internet Archive vom 23.11.2026 (PDF 1.7, Word 2016, erstellt
15.01.2025 — Originaldatei). Beim nächsten Abruf gegen das Original prüfen.

## Messung: was bei Verdrahtung zu Werten würde

`node tools/zuordnung-messen.mjs` (`--saetze` je Sperre). 462 Sperren tragen `zugang: 'frei'`
(Auftrag nannte 461; dazugekommen ist eine Sperre seit dem 05.12.).

| Ergebnis | Sätze | AGS | was der Kern bräuchte |
|---|---:|---:|---|
| **durch_ags** | **21** | 20 | **nichts Neues**: die ganze Gemeinde hat eine Klasse bzw. die Klasse hängt an der Gemeinde |
| davon Kreis-Sperren Rotenburg | 2 | 1 | daraus würden **114** Gemeindesätze (57 Gemeinden × EFH, RH) |
| **mit_gemarkung** | **41** | 26 | die Gemarkung des Objekts (NI 21 Sätze, ST 20) |
| **mit_zone** | **42** | 42 | die Bodenrichtwertzone bzw. ihre Tabellen-ID (NI WGFZ) — Wert nur in den Zonen, die die Tabelle tragen |
| teilweise | 6 | 6 | Gemarkung; Wert nur für die genannten Orte (ETW Goslar je Ort) |
| keine | 352 | – | Zuordnung hilft nicht (Gründe unten) |

**Zusammen 110 Sätze, die mit einer Zuordnung zu Werten würden** (21 + 41 + 42 + 6), plus 114 neue
Gemeindesätze aus den beiden Rotenburger Kreis-Sperren (57 Gemeinden × EFH, RH).

### durch_ags — Werte ohne neues Merkmal (21 Sätze)

- **Reihenhäuser/DHH GAG Northeim, eine Lage je Gemeinde:** Holzminden (Kreis, alle 77 Gemarkungen Lage05),
  Altkreis Osterode 10 Gemeinden (Lage05), Northeim: Bodenfelde (Lage05), Kalefeld, Katlenburg-Lindau
  (Lage03); Goslar: Liebenburg, Seesen, Braunlage, Clausthal-Zellerfeld, Langelsheim (Lage04).
- **Rotenburg (Wümme) EFH und RH:** Lage je Gemeinde wörtlich. Die Register-Sperre sagt „Nordkreis/Südkreis
  ohne Grenze“ — **das stimmt nicht**: das Blatt „UK LAGE“ nennt beide Klassen mit ihren Gemeinden und
  Samtgemeinden, alle 13 Einheiten (57 Gemeinden) sind zugeordnet.

Diese Sätze bräuchten **keine Kernänderung**: sie ließen sich als gewöhnliche Gemeindesätze bauen (Klasse =
Wert aus der Tabelle). Das wäre eine Ernteentscheidung, keine Merkmalsentscheidung.

### mit_gemarkung (41 Sätze)

- **NI 21:** RH Northeim (Bad Gandersheim, Dassel, Hardegsen, Moringen, Nörten-Hardenberg, Northeim, Uslar,
  Einbeck), RH Goslar (Bad Harzburg, Goslar), EFH Ortsteil-Klassen (Northeim, Einbeck, Nörten-Hardenberg,
  Bad Harzburg, Braunlage, Goslar, Clausthal-Zellerfeld, Gleichen, Staufenberg, Bovenden, Rosdorf). Bei den
  EFH-Klassen sind alle genannten Orte eigene Gemarkungen (gemessen am BORIS-NI-Verzeichnis).
- **ST 20:** 10 Gemeinden × EFH/RH mit Gemarkungen der Großstadtrandlage (Hohe Börde, Niedere Börde,
  Oebisfelde-Weferlingen, Sülzetal, Wanzleben-Börde, Wolmirstedt, Biederitz, Burg, Möser, Bördeland).
  GRL-Gemarkung → Blatt Magdeburg/Großstadtrandlage, jede andere → Blatt „ohne Großstadtrandlage“ des Kreises.

### mit_zone (42 Sätze, NI WGFZ)

Die Tabelle hängt an der Zone, nicht an der Gemeinde: Braunschweig 126 von 345 Baulandzonen, Hannover 86
von 296, Göttingen 74 von 330, Lüneburg 122 von 312 … (je AGS in der Datei). In den übrigen Zonen gibt es
keinen amtlichen WGFZ-Koeffizienten.

### keine (352 Sätze) — warum die Zuordnung dort nicht hilft

| Grund | Sätze | Beispiele |
|---|---:|---|
| keine Zuordnungsfrage | 166 | **NW `umrechnung_irw` 50** (fehlendes/widersprüchliches Anwendungsbeispiel, Spannen „bis 1,15“, Ertragsverhältnis), **SH Vergleichsfaktor 37** (Eckwerte ohne Normobjekt, Gebäudezeitwert ohne Boden, nur Kaufpreise), BW/BB/BY/HE/HH/NW/TH-Einzelfälle, ST LZS 9 |
| Objektart/Gebiet nicht geführt | 46 | ETW Celle außer Stadt, Inseln, ETW Bodenfelde/Dassel/Kalefeld, ETW Altkreis Osterode |
| Klassen ohne Ortsliste im Dokument | 45 + 7 | Aurich/Ostfriesland „Küste (Orte mit Tourismus)“, Emden städtisch/ländlich, Hameln „Kleinstädte/Dörfer“, Nienburg Nord/Süd/Rand, Cuxhaven Kurlagen, Lüneburg Rotes Feld/Kaltenmoor; SWF-Kalkulatoren Aurich, Hameln |
| Mehrdeutigkeit im Dokument | 36 + 1 | Lüneburg: „Jesteburg“, „Tostedt“, „Lüchow“, „Amelinghausen“ — Gemeinde oder Samtgemeinde?; Harpstedt (OL) |
| Tabelle im Dashboard nicht exportierbar | 28 | RH Altkreis Göttingen: Zuordnung hinter „Lage einblenden“ (Blatt 26) leer im Export |
| Kalkulator verlangt fremde Merkmale | 14 | SWF Lüneburg (Entfernung zum Marktplatz, Energieklasse), Aurich RH (Keller, Flachdach) |
| Altkreis Querfurt | 8 | ST Mücheln, Teutschenthal: Ortsteile des Altkreises stehen in keinem Dokument |
| ETW Goslar, Ort nicht genannt | 1 | Liebenburg: kein Ort der Gemeinde in der ETW-Lagetabelle |

**Nebenbefund für die Pflege:** Die 50 NW-IRW- und 37 SH-Vergleichsfaktor-Sperren tragen `zugang: 'frei'`,
sind aber keine Zuordnungsfrage — der Grund ist ein Modell- oder Belegmangel. Für die Anfrageliste wäre
`nicht abgeleitet` bzw. ein eigener Wert (`beispiel_fehlt`) genauer. Nicht geändert (Register gehört
parallel arbeitenden Agenten, Auftrag sagt „Sperren bleiben Sperren“).

**Lohnende Nacharbeit ohne Kernänderung:** die Klärungsfälle (37) und fehlenden Ortslisten (52) sind genau
das, was die Anfrageliste an die Ämter tragen sollte — Aurich (Küstenorte), Hameln (Kleinstädte/Dörfer),
Lüneburg (Samtgemeinden), Nienburg (Lagen). Die Aurich-SWF-Karte führt Klassen 30–39 als Kartenflächen; ob
sich die Orte aus den Kartenmarken (Tooltip) lesen lassen, ist ungeprüft.

## Was der Kern bräuchte

**Eingabe des Kunden: in Niedersachsen keine.** Die Gemarkung kommt aus der Adresse über die
Bodenrichtwertabfrage:

- **BORIS-D** (der NI/ST-Weg im Bericht): `ReportOrchestrator.js` hebt seit v1624 `Gemarkungsname` und
  `Gemarkungsnummer` aus `properties_raw` auf `ref.gemarkung`/`ref.gemarkungsnr` (gemessen an Goslar:
  036271 / „Goslar“; Dashboards führen sie vierstellig). Heute liest sie nur der Sachwertfaktor
  (`gutachterausschuss.js` `lageAusOrt`, `geltungsbereich.zuordnung.art = 'gemarkung'`).
- **BORIS-NI WFS** (`connectors/boris/ni-zone.js`, läuft schon je Bericht für die UK-Flächen-Tabelle): die
  Zone trägt `boris:gemarkung` (Nummer + Name) und `boris:listeUmrechnungstabelle`. Heute fragt `PROPS` die
  Gemarkung nicht ab — ein Feld mehr, und NI hätte die Gemarkung amtlich aus dem Landesdienst,
  unabhängig von BORIS-D.
- **Sachsen-Anhalt: nicht gemessen.** Ob BORIS-D dort `Gemarkungsname` füllt, ließ sich heute nicht
  nachmessen (der Dienst verlangt die Portal-Kennung; der Abruf ist hier bewusst unterblieben). Messweg:
  `mb.object_snapshots` eines ST-Berichts auf Staging (`properties_raw`) oder ein Bericht für eine
  Adresse in Irxleben. Rückfall: Eingabefeld „Gemarkung“ (steht im Grundbuchauszug und im Kaufvertrag).
- **Ortsteil aus der Geokodierung (`geo.components.district`) taugt nicht** als Ersatz — dieselbe Falle wie
  Berlin/Hamburg (`gebietsgruppe.js`); für NI reicht die Gemarkung, weil die Ortsteil-Klassen der
  Dashboards gemessen alle auf Gemarkungen fallen (EFH Northeim, Goslar, Göttingen).

**Code, falls Marcel entscheidet:**

1. `vergleichsfaktor_eingabe.js` (`regVfEingabe`): `gemarkung`, `gemarkungsnr` aus `ref` mitgeben.
2. Vergleichsfaktor-Kern: Lagevarianten je Satz wie beim Sachwertfaktor (`geltungsbereich.lage` +
   `zuordnung.art = 'gemarkung'`, Tabelle aus der Zuordnungsdatei), ohne Gemarkung `lage_noetig` mit der
   Liste der Lagen — nie raten.
3. WGFZ (`lib/umrechnung_wgfz.js`): Tabellen-ID der Zone wie bei `umrechnung_flaeche.js`
   (`tabellen_id`, `nur_ueber_tabellen_id`, v2284) — `ReportOrchestrator` hat `_niZone.tabellen_ids`
   schon in der Hand.
4. `ni-zone.js` `PROPS` um `boris:gemarkung` ergänzen (Rückfall, wenn BORIS-D sie nicht liefert).
5. Danach aus den Zuordnungsdateien Registersätze bauen und die Sperren ersetzen; Prüfer
   `tools/zuordnung-messen.mjs` als Gegenprobe (jede `mit_gemarkung`-Sperre muss danach Wert oder
   `lage_noetig` sein, nie ein Wert ohne Gemarkung).

## Prüfer

- `node tools/saat-pruefen.mjs --basislinie` RC=0 (167 Dateien, 18.551 Sätze, nichts über dem Deckel —
  die Zuordnungsdateien liegen in einem Unterordner und zählen nicht als Saatdateien)
- `node tools/zuordnung-messen.mjs` RC=0
