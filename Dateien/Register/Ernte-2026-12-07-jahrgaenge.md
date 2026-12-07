# Ernte 07.12.2026 · Jahrgangs-Nachlese, Teil 2 (Auftrag 5 aus `naechste-ernte-2026-12-05.md`)

Nur Dateien, keine Datenbank, kein Server, kein Prod. Zweig `ernte-1207-jahrgaenge` ab `origin/staging` (`8999e2f88`).

**Ergebnis in einem Satz:** Sachsen-Anhalt antwortet wieder. Ein Blatt 2026 gibt es dort NICHT, nur eine
„Überprüfung“ vom 10.11.2026, die die Modelle von 2025 bestätigt. Dabei fielen zwei Blätter auf, die nie im
Register standen (Reihenhäuser/Doppelhaushälften Magdeburg und Altmark/Stendal): **5 neue Sachwertfaktor-Werte**.
Dazu ein Jahrgangsfehler in Wiesbaden behoben (EFH bekam den Zins 2024 statt 2026).

| | vorher | nachher |
|---|---:|---:|
| Werte (messe-schleife-daten) | 6.347 | **6.352** |
| davon SWF | 857 | **862** |
| LZS | 2.540 | 2.540 |
| Sätze | 18.673 | 18.678 |
| Dateien | 169 | 169 |

## 1 · Sachsen-Anhalt, Sachwertfaktor

`www.lvermgeo.sachsen-anhalt.de` und `geodatenportal.sachsen-anhalt.de/gfds` antworten am 07.12.2026 mit 200.

**Befund `gdp-sachwertfaktoren.html`:** Die Tabelle hat zwei Spalten, „Sachwertfaktor veröffentlicht am“ (22.01.2025
bzw. 13.02.2025) und „Überprüfung veröffentlicht am“ (10.11.2026). Der Hinweis vom 06.12. war also richtig, aber er
meint **kein neues Blatt**. Wortlaut der Seite: „Im November 2025 wurden nachbewertete Kauffälle … mit der
Regressionsfunktion ausgewertet … und ein Soll-Ist-Vergleich durchgeführt. Die Ergebnisse werden für jede Regression
einzeln dargestellt, wenn mindestens 30 Vergleiche vorliegen.“ Die 17 Überprüfungsseiten (`…/gfds_webshare/download/
LVermGeo/Geodatenportal/content/GWE_SWF/Nov26/*.html`, Kauffälle ausgelesen 26./27.10.2026) drucken dieselben
Modellfunktionen wie die Blätter von 2025, mit MdAPE 7 % (Magdeburg EFH ab 1991) bis 25 % (Altmark RH/DHH).
Für Dessau-Roßlau, Anhalt-Bitterfeld, Wittenberg und Jerichower Land gibt es keine Überprüfung (unter 30 Fälle).

**Abgleich Register gegen Überprüfung:** alle 28 Werte-Sätze von `swf-st.json` stimmen Glied für Glied (die
Dummys sind als Absolutglied bzw. diskrete Zuschläge eingerechnet, die Zeitterme eingefroren). Die Überprüfung ist
jetzt als zweiter Beleg an 20 Sätzen vermerkt (Datum, Fallzahl, MdAPE, MAPE, URL).

**Lücke gefunden und geschlossen:** zwei Blätter vom 22.01.2025 standen nie im Register, die Zweige RH/DHH fehlten
dort ganz.

| AGS | Zweig | Blatt | Werte | Prüfmaßstab |
|---|---|---|---|---|
| 15003000 Magdeburg | rhdhh | `sachwertfaktor_drh_g_grl_md.pdf` (112 Kauffälle 11/2022–07/2024, R² 0,47, MAPE ± 9 %) | SWF = (1,11920816 − 0,00122093·vSW^0,5 + 0,00071663·BRW + 0,10563308·GStd + 0,00082851·WF)² — Tagterm wie vorgeschrieben auf Tag 424 (31.12.2023) eingefroren | Normobjekt-Kurve S. 2: **14 von 14** Stützstellen zeichengleich (Tag 320 = zeitlicher Bezug), UK BRW 50/110/290 → 0,84/0,92/1,17 und Tag 4. Quartal 2022 → 1,078 bestätigt. Kern liefert am Normobjekt heute 1,09 |
| 15081 Altmarkkreis Salzwedel | dhh, rh | `sachwertfaktor_drh_lk_saw_sdl.pdf` (136 Kauffälle 04/2022–05/2024, R² 0,35, MAPE ± 16 %, Stichtag 01.07.2024) | SWF = 1,041 − 0,00000096·vSW − 0,2008·Dorf + 0,1396·Lage(SDL, GA, Tgm) + 0,142·Gebäudeart(EFH/DHH) | Normobjekt-Kurve S. 2 (130.000 €): **18 von 18** Stützstellen; UK Dorf 0,81, Lage 1,13, SH/RH/ZFH 0,87 bestätigt. Kern: DHH Zentrum 1,06, DHH Stendal 1,20, RH Stendal 1,06, DHH Dorf 0,86, RH Dorf 0,72, außerhalb 36.000–257.000 € kein Wert |
| 15090 Landkreis Stendal | dhh, rh | dasselbe Blatt | wie 15081 | wie 15081 |

- Gebäudeart: das Blatt führt 1 = „EFH, hier nicht-freistehendes Einfamilienhaus“, mit dem redaktionellen Hinweis
  vom 03.06.2025, dass eine DHH dazugehört; 0 = Siedlungshaus, Reihenhaus, Zweifamilienhaus. Deshalb zwei Zweige
  `dhh` (+0,142 im Absolutglied) und `rh` (Reihenendhaus fällt über die Zweigsuche ebenfalls auf `rh`).
- Regionstyp wie beim vorhandenen EFH-Satz über den Ortsnamen (Liste der Zentren aus dem Blatt „Regionstypen“).
  Lage „Gemarkung Stadt Stendal, Gardelegen, Tangermünde“ als diskreter Zuschlag über den Ortsnamen — das trifft die
  Kernstadt; eingemeindete Dörfer mit eigenem Ortsnamen treffen nicht. Im Vorbehalt des Satzes vermerkt. Keine
  Gemarkungs-Zuordnung gebaut (Marcels Entscheidung steht aus).
- Die Überprüfungsseite Altmark RH/DHH druckt das Absolutglied als „0,0410000“ — Druckfehler gegenüber dem Blatt
  (1,04100000). Das Blatt gilt; am Satz vermerkt.
- Magdeburg-Blatt gilt auch für die Großstadtrandlagen in Börde, Salzlandkreis, Jerichower Land — dort NICHT
  hinterlegt (Gemarkungsfrage), nur Stadt Magdeburg.
- Lizenz wie die übrigen ST-Sätze: Nutzungsbedingungen LVermGeo V 5.0 Nr. 2, dl-de/by-2-0, Vermerk
  „© GeoBasis-DE / LVermGeo ST“. GND 80 und Baupreisindex `stichtag_regelfall` aus der landesweiten Modellbeschreibung.
- Jahrgang: `berichtsjahr` 2024 (Beschluss 2024, veröffentlicht 22.01.2025), wie die übrigen ST-Blätter.

## 2 · Rest von Auftrag 5 (Jahrgang ≤ 2024)

Lauf über alle LZS-/SWF-Werte, jüngster `berichtsjahr` je Ausschuss ≤ 2024 (außer NW/NI, wo `berichtsjahr` das
Datenjahr ist): **4 Ausschüsse**.

| Ausschuss | Befund |
|---|---|
| ST Sachwertfaktor | siehe oben, kein neueres Blatt, Modelle 2025 per Überprüfung 10.11.2026 bestätigt |
| BB Spree-Neiße/OSL | GMB 2024 weiter aktuell (heute früh schon geprüft, Ernte LZS/SWF) |
| TH Gotha/Wartburgkreis, Kyffhäuserkreis | JPortal ohne neuen Band (06.12. und heute früh geprüft) |
| **HE Wiesbaden** | **Jahrgangsfehler, behoben.** `laender2.json` führte den GMB 2024 unter `efh` (1,7 %), `lzs-he-2026.json` den IMB 2026 unter `ezfh` (1,9 %). Die Zweigsuche fragt für ein Einfamilienhaus zuerst `efh` (ValuationService `efh: ['efh','ezfh']`) — gemessen am Kern: Wiesbaden EFH bekam **1,7 % aus 2024**. Der alte Satz trägt jetzt `ezfh` mit `zweig_hinweis`; damit entscheidet der Jahrgang (jüngster Satz, für frühere Stichtage `_zumStichtag`). Nachgemessen: `ezfh` liefert 2026. Büro (5,2 %), Geschäftsgrundstücke (3,5 %) und Gewerbe (4,6 %) bleiben 2024: der IMB 2026 (Downloadcenter `20261207/…/2026_IMB STADT WIESBADEN.pdf`, Kap. 7.1 S. 29–30) führt diese Spalten nicht mehr. |

**Querprüfung auf dieselbe Falle** (älterer Satz in einem spezielleren Zweig, jüngerer im allgemeinen): 6 Treffer,
alle NRW und alle keine echte Falle (efh/zfh bzw. we_s/we_v sind dort verschiedene Teilmärkte der GMD; der jüngste
Jahrgang führt die Zelle nicht). Nicht angefasst.

## 3 · Ausschüsse mit 2025er Jahrgang (Bericht 2026 schon erschienen?)

| Ausschuss | Befund 07.12.2026 |
|---|---|
| HE Oberursel | Seite listet Immobilienmarktberichte 2018–2025, kein 2026 |
| BW Pfullingen | Seite listet LZS, SWF (EFH, RH/DHH, MFH) und Lageklassen nur Stichtag 01.01.2025. Die SWF sind Excel-Diagramme mit je ZWEI Trendlinien (linear und polynomisch bzw. exponentiell) ohne Angabe, welche gilt; EFH-Koeffizienten gerundet („2E-12“, „-2E-06“). Sperre FORM D bleibt (Frage 2) |
| BW Württembergisches Allgäu (Wangen) | Seite listet LZS und SWF nur 01.01.2025; SWF EFH ist ein Streudiagramm mit Kurve ohne Gleichung → Sperre bleibt |
| BW Bodensee West, Östl. Bodenseekreis, südwestl. Schwarzwald-Baar, Böblingen, Hegau-Hochrhein, Lahr | URL-Varianten 2026 → 404, Seiten nicht erreichbar oder ohne 2026-Dokument, Websuche ohne Treffer. Mehrere dieser Ausschüsse veröffentlichen zweijährlich (Böblingen „2023/2024“, Lahr „2023–2024“) |
| SH Dithmarschen, Hzgt. Lauenburg, Ostholstein, Lübeck | „2025“ ist dort der Berichtszeitraum bis 2025 (Stichtag 01.01.2026) — aktuell |
| BW Bruchsal, Heilbronn, Überlinger See; RP Mainz; TH | heute früh geprüft (Ernte LZS/SWF), nichts Neues |

## 4 · Prüferläufe (Worktree, nach den Änderungen)

| Prüfer | RC |
|---|---|
| `saat-pruefen.mjs swf-st.json` | 0 (33 Sätze, alle Pflichtfelder) |
| `saat-pruefen.mjs --basislinie` | 0 (169 Dateien, 18.678 Sätze, nichts über dem Deckel) |
| `uk-flaeche-pruefen.mjs` | 0 |
| `uk-wgfz-pruefen.mjs` | 0 |
| `irw-pruefen.mjs` | 0 |
| `wertermittlung-pruefen.mjs` | 0 |
| `formeln-nachlernen.mjs` | 0 — LZS behalten (neue Fassung LOLO-Median 0,68 → 0,689, schlechter; 1.059 → 1.058 Sätze durch Wiesbaden), UK behalten, WGFZ unverändert, SWF nur Messung, Miete übersprungen (Raster nicht im Worktree). Keine `*-naeherung.json` geändert |
| `messe-schleife-daten.mjs` | 0 — 6.352 Werte, beide `register-stand.js` mitcommittet |
| `sperren-anfrageliste.mjs` | 0 — 12.326 Sperren, 397 Ausschüsse, 368 mit E-Mail; Liste inhaltlich unverändert, nicht committet |

## 5 · Fragen an Marcel

1. **ST Großstadtrandlage:** Das Magdeburger RH/DHH-Blatt (und das EFH-Blatt) gilt auch für Gemarkungen in Börde,
   Salzlandkreis und Jerichower Land. Erst mit der Gemarkungs-Zuordnung (deine offene Entscheidung) erreichbar.
2. **Pfullingen SWF:** Jedes Diagramm trägt zwei Trendlinien, das Blatt sagt nicht, welche gilt. Beim Ausschuss
   nachfragen (gutachterausschuss@pfullingen.de) oder als Sperre lassen? RH/DHH und MFH wären mit voller Genauigkeit
   gedruckt, EFH nur gerundet.
3. **Altmark/Stendal RH/DHH:** die Überprüfung misst MdAPE 25 % (schwächstes ST-Modell). Trotzdem als Wert führen
   (so jetzt, mit Vorbehalt im Satz) — einverstanden?
