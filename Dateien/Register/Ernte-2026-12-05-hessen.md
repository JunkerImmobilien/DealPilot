# Ernte 05.12.2026 (4) · Landesbericht Hessen 2026, Jahrgangs-Nachlese, Kassel-Sperre

Dauerauftrag Marcel 05.12.2026, Punkt 5 aus `naechste-ernte-2026-12-05.md`. Nur Dateien unter
`marktbericht/backend/src/lib/register/` (dazu SAATDATEIEN und die Kontaktdatei), keine Datenbank, kein Prod.

## 1 · Immobilienmarktbericht Hessen 2026 (ZGGH)

**Quelle:** gds.hessen.de › Downloadcenter › Immobilienwerte › Immobilienmarktberichte Hessen, Datei
„`2026-IMMOBILIENMARKTBERICHT HESSEN.pdf“ (15,2 MB, Kennung DP0111133, eingestellt 21.08.2026, Version 1 vom
31.07.2026). Gefunden über die REST-Schnittstelle des Downloadcenters
(`/INTERSHOP/rest/WFS/HLBG-Geodaten-Site/-/downloadcenter?path=Immobilienwerte%2FImmobilienmarktberichte+Hessen`).
Die Ernte vom Vormittag hatte den Bericht nicht gefunden, weil die hvbg-Seite nur auf das Portal verweist.

**Lizenz:** Impressum S. 2 im Wortlaut der dl-de/zero-2-0 („Jede Nutzung … ohne Einschränkung oder Bedingung
erlaubt“, kommerziell eingeschlossen). Damit trägt die Lizenz alles.

**Rang:** „Sie wurden nicht von einem Gutachterausschuss beschlossen. Es handelt sich deshalb nicht um sonstige
zur Wertermittlung erforderliche Daten gem. § 193 Abs. 5 BauGB.“ (Kap. 8, S. 60). Alle Sätze stehen deshalb auf
AGS 06, Ebene `land`, Stufe C, mit `rang: landeswert_nachrangig`.

**Neue Datei `ernte-he-zggh-2026.json`, 26 Sätze, in SAATDATEIEN eingetragen:**

| Kennzahl | Werte | Sperren | Fundstelle |
|---|---:|---:|---|
| Sachwertfaktor EZFH (Matrix 9 BRW-Bereiche × 19 Sachwertstufen, 1.038 Kauffälle) | 1 | | Tab. 8.3.1.1, S. 72 |
| Sachwertfaktor RH/DHH (7 × 17, 518 Kauffälle) | 1 | | Tab. 8.3.2.1, S. 74 |
| Sachwertfaktor MFH | | 1 | S. 69–70 (Modell nur für Eigenheime) |
| LZS EZFH je Marktbereich (MB 1–6, MB 5 nach BRW < / ≥ 700) | 7 | | Tab. 8.2.1, S. 67 |
| LZS MFH < 700 m² Wfl (MB 1, 2, 3, MB 5 < 300 / < 700 m²) | 5 | 2 (MB 4, MB 6: „<5 Fälle“) | Tab. 8.2.2, S. 68 |
| LZS Wohn- und Geschäftshaus (MB 5, BRW 600–2.000 / > 2.000) | 2 | 3 (MB 3, MB 5 < 600, MB 1/2/4/6) | Tab. 8.2.3, S. 69 |
| LZS Gewerbe, ETW | | 2 | S. 64 |
| UK Fläche, UK WGFZ | | 2 | S. 60–62 (keine eigene Tabelle mehr, nur BewG Anl. 36 als Abbildung) |
| **Summe** | **16** | **10** | |

**Modell (Pflichtfelder Sachwertfaktor):** `gnd_jahre: 80` („gem. Leitfaden I* (80 Jahre)“, S. 70),
`baupreisindex_bezug: 'kaufzeitpunkt'` mit Wortlaut „aktueller Index zum Beurkundungsdatum (quartalsweise)“ und
Seite S. 70, kein Regionalfaktor, RND mindestens 20 Jahre, NHK 2010, BGF. Damit ist der Landessatz kein
Rückfall-Satz mehr ohne GND und Indexbezug. Der Satz 2025 in `swf-he.json` bleibt (altes Modell, Kauffälle 2024).
Der Bericht selbst sagt, dass 2024er und 2025er Faktoren nicht vermischt werden dürfen (S. 71); über den Stichtag
(v3010) wählt das Register ohnehin den passenden Jahrgang.

**LZS-Modell:** Ertragswertmodell Hessen S. 63, GND 80 für Wohnen (seit 01.01.2025), BWK Anlage 3 ImmoWertV,
Rohertrag „auf Marktüblichkeit überprüfter Ist-Ertrag“ ohne Zahl (`rohertrag_regel: ohne_zahl`). Je Satz Standard-
abweichung, Fallzahl, Rohertragsfaktor, Ø NKM, Ø BRW mit Spannen, Ø RND und BWK. Der Marktbereich steht in
`geltungsbereich.lage` und, wegen des Upsert-Schlüssels, wie bei Frankfurt im Zweig (`ezfh_mb_5_brw_ab_700`,
`zweig_basis: ezfh`).

**Wirkung im Rechenweg: keine, bewusst.** Gemessen: alle 26 hessischen Kreise und kreisfreien Städte haben
örtliche LZS-Sätze (21 fünfstellige, 9 achtstellige AGS); die Kaskade 8 → 5 → 3 → 2 erreicht AGS 06 deshalb nie.
Den Sachwertfaktor auf Ebene `land` filtert `EBENE_GESPERRT` (v1085). Die Sätze belegen die Landesauswertung und
stehen bereit, falls Marcel eine Ersatzebene will (offene Frage 2 unten). Die Gemeindezuordnung zu den
Marktbereichen steht nicht im Bericht, nur online (hvbg.hessen.de › Marktanalyse › Vergleichsfaktoren).

**Lesung und Prüfung:** pdftotext -layout, jede Tabelle zusätzlich als Seitenbild gelesen (100 bzw. 200 dpi) und
gegen die Textebene (pymupdf, Spalten nach x-Lage) gegengelesen.
**Befund im PDF:** In beiden SWF-Tabellen sind die hellblau hinterlegten Zeilen im gerenderten Bericht leer
(Tab. 8.3.1.1: 150.000, 250.000 … 950.000 €; Tab. 8.3.2.1: 100.000, 200.000 … 900.000 €). Die Zahlen stehen aber
in der Textebene, in derselben Schriftfarbe wie alle Zellen; die Schattierung liegt über dem Text. Gegenprobe:
jede sichtbare Zeile ist zeichengleich mit der Textebene, die verdeckten Werte setzen jede Spalte monoton fort,
2025 waren alle Zeilen sichtbar. Übernommen ist die volle Matrix; `formel.stuetzstellen_sichtbar` nennt die
sichtbaren Zeilen, `stuetzstellen_hinweis` den Befund (offene Frage 1).

**Kontakt:** ZGGH-Eintrag in `ausschuss_kontakte.json` jetzt aus dem amtlichen Impressum belegt (vorher ein
privater Abdruck des Berichts 2025), mit Telefon, Webseite und Alias ohne „(ZGGH)“.

**Nicht geerntet:** Kap. 9 Vergleichsfaktoren nach § 183 BewG (steuerliche Bewertung, landesweit). Sie liegen
bereits über `vgf-he-2026.json` aus dem Downloadcenter vor.

## 2 · Jahrgangs-Nachlese (jüngster LZS/SWF-Wert ≤ 2024)

Gemessen über `leseSaatdateien()` je Ausschussname und Kennzahl:

| Ausschuss | Kennzahl, Jahrgang | Ergebnis |
|---|---|---|
| ST, Gutachterausschuss Sachsen-Anhalt | SWF 2024 (28 Werte) | **kein neuerer frei.** Die SWF-Blätter mit Zeitbezug 2024 wurden am 22.01.2025 veröffentlicht, ein Jahrgang 2025/2026 ist nicht bekannt (Ernte vom Vormittag: „SWF-Blätter 2026 noch nicht erschienen“). LVermGeo und Geodatenportal antworten heute auf jede Seite und jede Datei mit HTTP 500 („Cannot connect to the database“). Nachsehen, sobald das Portal wieder läuft. |
| TH, LK Gotha/Wartburgkreis | LZS + SWF 2024 (16) | **kein neuerer.** JPortal der ThULB (Solr): Reihen „Liegenschaftszinssätze und Rohertragsfaktoren“ (jpjournal_00002515) und „Sachwertfaktoren“ (00002514) erscheinen zweijährlich: 2018, 2020, 2022, 2024 (16.09.2024). Die Ausgabe 2026 ist noch nicht eingestellt. Die TLBG-Seite liefert automatisierten Abrufen nur eine CAPTCHA-Seite. |
| TH, Kyffhäuserkreis/LK Nordhausen | SWF 2024 (4) | **kein neuerer.** Reihe „Sachwertfaktoren und Umsatzberichte“ (00002517) zweijährlich: 2020, 2022, 2024 (eingestellt 02.04.2025). |
| BB, Spree-Neiße/Oberspreewald-Lausitz | LZS 2024 (4) | **kein neuerer** (Ernte vom Vormittag: GMB 2024 weiter aktuell). |
| NI, Otterndorf | SWF 2024 in `sued-nord.json` | **erledigt:** 2026er Sätze liegen in `swf-ni.json` (anderer Ausschussname), die Zählung trennt nur die Namen. |
| NW, Stadt Unna | LZS 2024 | **erledigt:** seit heute `lzs-nw-unna-2026.json` (Kreis Unna 2025). |
| HE, „Stadt Wiesbaden“ | LZS 2024 in `laender2.json` (8) | **Namensdublette:** derselbe Ausschuss führt 2026er Sätze als „Landeshauptstadt Wiesbaden“. Der Jahrgang 2024 bleibt für frühere Stichtage. Den Namen vereinheitlichen, wenn `laender2.json` ohnehin angefasst wird. |

## 3 · Kassel-Sperre `bodenpreisindex` (`laender3.json`)

`zugang: "frei"` mit `zugang_grund`. Die Sperre liegt nicht am Zugang, sondern an unserer Lesung: Die Zeile
„Preiskategorie 4“ gibt es erst seit 2022, sie hat nur die Spalten 2010, 2022 und 2024, daher die wechselnden
Spaltenzuordnungen. Der Folgebericht **IMB 2026 Stadt Kassel, Kap. 4.3.1, Tabelle 7, S. 25** (Stand 01.01.2026)
druckt sie eindeutig: 2010 = 100, 2022 = 179, 2024 = 191, 2026 = 203. Die sechs übrigen Zeilen stimmen bis 2024
zeichengleich mit dem Registersatz. Ein Satz 2026 ist nicht angelegt, weil der Bodenpreisindex keinen Rechenweg im
Kern hat (nur `formel_vorgemerkt`). Im Register ist jetzt keine Sperre mehr ohne `zugang`.

## Prüfer
- `node tools/saat-pruefen.mjs marktbericht/backend/src/lib/register/ernte-he-zggh-2026.json` → RC 0 (alle Pflichtfelder, keine Dublette)
- `node tools/saat-pruefen.mjs --basislinie` → RC 0 (nichts über dem Deckel; 167 Dateien, 18.551 Sätze)
- `node tools/uk-flaeche-pruefen.mjs` → RC 0 · `node tools/uk-wgfz-pruefen.mjs` → RC 0
- `node tools/wertermittlung-pruefen.mjs` → RC 0 sauber
- `node tools/messe-schleife-daten.mjs` → RC 0: 6.205 Werte (LZS 2.538, SWF 849, UK 297), 202 Ausschüsse; `videothek-liste.js` zurückgesetzt
- `node tools/sperren-anfrageliste.mjs` → RC 0: 12.346 Sperren, 397 Ausschüsse, Kontaktdatei sauber (381)

## Offene Fragen an Marcel
1. **Verdeckte Tabellenzeilen im Landesbericht:** volle Matrix aus der Textebene (so übernommen) oder nur die
   sichtbaren 100.000-€-Zeilen? Rechnerisch ohne Folgen, solange der Landes-SWF ausgefiltert bleibt.
2. **Ersatzebene Hessen:** Soll der Landes-LZS je Marktbereich dort greifen, wo der örtliche Ausschuss selbst auf
   die ZGGH verweist (Bad Homburg: „empfiehlt … die von Seiten der ZGGH … ermittelten Liegenschaftszinssätze zu
   nutzen“)? Dann braucht es die Gemeindeliste der Marktbereiche und eine bewusste Kaskaden-Regel.
