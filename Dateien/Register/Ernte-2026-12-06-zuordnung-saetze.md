# Ernte 06.12.2026 · Zuordnung → Gemeindesätze (ohne Kernänderung)

Auftrag: die Fälle aus `Zuordnung-Gemarkung-2026-12-06.md`, bei denen laut amtlichem Dashboard die **ganze
Gemeinde EINE Lage** hat (`zuordnung-messen.mjs`: „durch_ags“), als gewöhnliche Gemeindesätze ins Register
bauen. Gemarkung/Zone als Merkmal ist **nicht** gebaut (Entscheidung Marcel offen). Die Sperren nur für genau
diese AGS/Zweige aufgelöst, alle anderen bleiben.

## Ergebnis

| | Sätze |
|---|---:|
| neue Werte (`vgf-ni-2026-zuordnung.json`, in `SAATDATEIEN`) | **132** |
| davon GAG Northeim, Reihenhäuser/DHH | 18 |
| davon GAG Otterndorf, LK Rotenburg (Wümme), EFH 57 + RH 57 | 114 |
| aufgelöste Sperren (aus `vgf-ni-2026-teil2.json` genommen) | **20** (18 RH-Gemeinde/Kreis + 2 Rotenburger Kreis-Sperren) |
| Zweifelsfall, bleibt Sperre | 1 (Kalefeld, RH) |

Register danach (`messe-schleife-daten.mjs`): 168 Dateien, 18.663 Sätze, **6.337 Werte**
(vorher 167 / 18.551 / 6.205). Sperren mit `zugang: 'frei'`: 462 → 442.

### A · GAG Northeim, Reihenhäuser/Doppelhaushälften (18 Sätze, Stufe B)

| Gebiet | AGS | Lage | Dashboard, Zuordnungsblatt |
|---|---|---|---|
| Landkreis Holzminden (Kreissatz, alle 77 Gemarkungen) | 03255 | LAGE 05 | `2026_vg_rh_nomhol`, Blatt 27 |
| Altkreis Osterode: Bad Grund, Bad Lauterberg, Bad Sachsa, Herzberg, Osterode, Walkenried, Elbingerode, Hattorf, Hörden, Wulften | 03159002 … 039 | LAGE 05 | `2026_vg_rh_nomakoha`, Blatt 24 |
| Bodenfelde | 03155002 | LAGE 05 | `2026_vg_rh_nomnom`, Blatt 25 |
| Katlenburg-Lindau | 03155007 | LAGE 03 | `2026_vg_rh_nomnom`, Blatt 25 |
| Liebenburg, Seesen, Braunlage, Clausthal-Zellerfeld, Langelsheim | 03153008/012/016/018/019 | LAGE 04 | `2026_vg_rh_nomgs`, Blatt 25 |

- **Wert:** Zeile der Lage aus der Tabelle „Wert je m² Wohnfläche in Abhängigkeit von Baujahr und Lage“
  (Blatt `Tabbjmolage`) als `stufen_1d` über das modifizierte Baujahr 1950–2000 (LAGE 05: 850 … 1.760 €/m²,
  LAGE 04: 980 … 1.950, LAGE 03: 1.000 … 1.980). Jede Zeile gegen `klassen_werte` der Zuordnungsdatei verglichen.
- **Korrekturen** aus demselben Dashboard: Bodenrichtwert 20–130 €/m² (`Diabrw`), Grundstücksfläche 200–800 m²
  (`Diaflac`), Wohnfläche 80–160 m² (`Diawofl`), Unterkellerung nicht unterkellert 0,92 / voll 1
  (`Tabweitere` bzw. Blatt 26). Normobjekt: Kaufzeitpunkt 01.07.2025, BRW 60, Modernisierungsgrad 4, Bj 1980,
  400 m², 120 m², Mittelhaus/Endhaus, voll unterkellert, massiv, Garage; 626 Kauffälle; ± 307 €/m².
- **Stichtag** 2025-07-01 (Kaufzeitpunkt Normobjekt), Datenbasis 01.01.2026, veröffentlicht 08.04.2026
  (Dashboard-Fuß: „Quelle: 2026 Gutachterausschüsse für Grundstückswerte in Niedersachsen, Datenbasis:
  01.01.2026, Tag der Veröffentlichung: 08.04.2026“).
- **Normprobe** (`formel.pruefbeispiel`): Zelle der Lage bei Bj 1980, z. B. Osterode 1.390 €/m². Am echten Kern
  nachgerechnet: Osterode Norm 1.390, ohne Keller 1.279 (× 0,92), Seesen 1.560, Holzminden (Stadt, über den
  Kreissatz) 1.390.

### B · GAG Otterndorf, LK Rotenburg (Wümme), EFH und RH (114 Sätze, Stufe B)

- Blatt „UK LAGE“ beider Dashboards nennt die Klassen **wörtlich mit Gemeinden und Samtgemeinden**:
  „Rotenburg (Wümme), Stadt; Scheeßel; SG Sittensen; SG Sottrum; SG Zeven“ (EFH 1,0348 / RH 1,0111) und
  „SG Bothel; Bremervörde, Stadt; Gnarrenburg; SG Fintel; SG Selsingen; SG Geestequelle; Visselhövede, Stadt;
  SG Tarmstedt“ (EFH 0,9994 / RH 0,9731). 13 Einheiten = 57 Gemeinden, je 22 / 35.
- **Die alte Kreis-Sperre war falsch** („Nordkreis/Südkreis ohne Grenze“): die Grenze steht als Gemeindeliste da.
- Je Gemeinde ein Satz im Muster der Celler Gemeindesätze (Winsen): Normobjekt (EFH 2.003,42 €/m²: BRW 100,
  800 m², Kaufdatum 2026-01-01, mod. Bj 1985, 140 m²; RH 1.862,73 €/m²: BRW 120, 2026-01-01, mod. Bj 1985,
  120 m²), Umrechnungskoeffizienten mod. Baujahr, BRW, Grundstücksfläche (nur EFH; RH führt keine), Wohnfläche,
  dazu die Lage als **fester** Faktor (4 Nachkommastellen ungerundet, angezeigt 1,03/1,00 bzw. 1,01/0,97).
- **Normobjekt ohne Normlage:** keine der beiden Klassen ist 1,00; der Normwert gilt erst mit der Lage. Am Kern:
  Zeven RH 1.883 (= 1.862,73 × 1,0111), Bremervörde EFH 2.002 (= 2.003,42 × 0,9994), ETW Rotenburg rechnet
  weiter über den Kreissatz (1.766).
- **Stichtag** 2026-01-01, Datenbasis 01.01.2026, **veröffentlicht 02.03.2026** (Dashboard-Fuß). Die
  Zuordnungsdatei `ni-otterndorf-2026.json` trug 2026-04-08 (Datum der Northeim-Dashboards) — berichtigt.

### Herkunft je Satz

- `quelle_url` = Dashboard, `belege[0]` = Blätter + Fußzeile wörtlich, `belege[1]` = Zuordnungsblatt
  (Gemarkungen mit Lage bzw. Klasse wörtlich), `belege[2]` = Beschreibung der Dashboards 2026, Kap. 7.1, S. 68–69.
- `lizenz` dl-de/by-2-0 mit `quellenvermerk` der GAG NI (wie alle NI-Dashboard-Sätze; die Dashboards selbst
  nennen keine Lizenz, die Open-Data-Angabe steht auf immobilienmarkt.niedersachsen.de).
- **Vermerk der Zuordnung:** `zuordnung_herkunft` (Tabelle, Datei `register/zuordnung/…`, Klasse, Gemarkungen
  bzw. Gemeinde/Samtgemeinde, Abgleichsweg BORIS-NI / Destatis GV-ISys, gelesen am) und
  `geltungsbereich.lage_dashboard`.
- Gelesen am 06.12.2026 live über die VizQL-Sitzung (Bootstrap-Daten), Bau reproduzierbar:
  `tools/swf-register/ernter/vizql/bau-zuordnung.mjs` (Trockenlauf, dann `--schreiben`; bricht bei jeder
  Abweichung zur Zuordnungsdatei ab).

## Zweifelsfälle (bleiben Sperren)

- **Kalefeld (03155006), RH:** die Gemarkung **Oldenrode gibt es zweimal** im Kreis Northeim (Kalefeld 036342,
  Moringen 036121), das Blatt 25 nennt „Oldenrode – Lage03“ nur **einmal**, ohne Nummer. Wahrscheinlich hat
  Tableau zwei gleichlautende Zeilen zusammengelegt (beide Lage03), aber das Dokument sagt es nicht. Ohne diese
  Gemarkung sind 10 von 11 Gemarkungen Lage03. Nachfrage beim GAG Northeim würde es klären.
  Folge in `zuordnung-messen.mjs`: ein Eintrag mit `abgleich: 'mehrdeutig'` ordnet keine Gemarkung mehr zu;
  Kalefeld und Moringen stehen jetzt unter „teilweise“ (vorher durch_ags bzw. mit_gemarkung).
- Holzminden: drei Doppelnamen im Blatt (Brevörde-Polle, Fürstenberg-Derental, Ottenstein-Hehlen) ohne Abgleich —
  **kein** Zweifel, weil alle 77 BORIS-Gemarkungen des Kreises über die Nummer zugeordnet sind und das Dashboard
  nur die Zeile LAGE 05 führt.
- Goslar: 23 Wohnplätze ohne Abgleich, alle Lage04 — betrifft die fünf Gemeinden nicht (alle ihre Gemarkungen
  über die Nummer zugeordnet, alle Lage04).

## Prüfer

- `node tools/saat-pruefen.mjs marktbericht/backend/src/lib/register/vgf-ni-2026-zuordnung.json` RC=0 (132 Sätze,
  alle Pflichtfelder, keine Dublette)
- `node tools/saat-pruefen.mjs --basislinie` RC=0 (168 Dateien, 18.663 Sätze, nichts über dem Deckel)
- `node tools/wertermittlung-pruefen.mjs` RC=0
- `node tools/zuordnung-messen.mjs` RC=0 — neu mit **Gegenprobe**: jeder Satz mit `zuordnung_herkunft` wird aus der
  Zuordnungstabelle nachgeleitet (RH: alle Gemarkungen eine Lage + Stufen = Zeile; Rotenburg: Gemeinde in der
  Klasse, Faktor gleich) und darf neben keiner Sperre desselben Gebiets stehen. 132 Sätze, 0 Fehler; mit einem
  verfälschten Faktor und einer verfälschten Stufe gegengeprüft → 2 ROT, RC=1.
- `node tools/messe-schleife-daten.mjs`, `node tools/sperren-anfrageliste.mjs` gelaufen, Ergebnisse mitcommittet.
