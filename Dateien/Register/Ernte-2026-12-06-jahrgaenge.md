# Ernte 06.12.2026 · Jahrgangs-Nachlese (Auftrag 5 aus `naechste-ernte-2026-12-05.md`)

Freigabe: Marcel 06.12.2026 (weitere Ernte). Nur Dateien, keine Datenbank geschrieben, kein Prod.

**Ergebnis in einem Satz:** Kein neuer Wert. Jeder geprüfte Ausschuss führt im Register bereits den jüngsten frei
veröffentlichten Jahrgang; Sachsen-Anhalt war den ganzen Tag nicht erreichbar (HTTP 500) und bleibt offen.
Registerdateien unverändert, deshalb keine neuen `register-stand.js` (die Läufe änderten nur den Zeitstempel).

## 1 · Jahrgänge je Ausschuss

| Land / Ausschuss | im Register | gemessen 06.12.2026 | Befund |
|---|---|---|---|
| **ST** Gutachterausschuss Sachsen-Anhalt, Sachwertfaktor (28 Werte, 14 Sperren) | Blätter „veröffentlicht am 22.01.2025“ bzw. 13.02.2025, Kauffälle 07/2022–06/2024, Stichtag 01.03.2024 / 01.07.2024 | `www.lvermgeo.sachsen-anhalt.de` und `geodatenportal.sachsen-anhalt.de/gfds` antworten ganztägig mit **HTTP 500 „Cannot connect to the database“** (Seiten und `datei/anzeigen`-PDFs, 6 Versuche zwischen 14:00 und 15:20 Uhr). Websuche (zwei Läufe) findet nur die Blätter vom 22.01.2025, kein Blatt 2026. | **offen** — neu prüfen, sobald der Server antwortet. Eine Suchzusammenfassung nannte „Überprüfung veröffentlicht am 10.11.2026“ auf der Seite; **nicht belegt**, weil die Seite nicht lädt. Nicht übernommen. |
| **TH** Gotha/Wartburgkreis (LZS 8 W, SWF 8 W) | LZS „LiegRohGotha2024“, SWF „Sachwertfaktoren 2024“ | JPortal (ThULB) über die MyCoRe-API gelesen: Reihe LZS `jportal_jpjournal_00002515` jüngster Band angelegt 08.10.2024, Reihe SWF `jportal_jpjournal_00002514` jüngster Band 08.10.2024 | kein Band 2025/2026 veröffentlicht |
| **TH** Kyffhäuserkreis/Nordhausen (SWF 4 W, LZS nur Sperren) | SWF 2024 (`…00362095/2024_SWF_R263…`), LZS-Band 2022 | Reihe SWF `jportal_jpjournal_00002517` jüngster Band 17.04.2025 (= der im Register), Reihe LZS `jportal_jpjournal_00002516` jüngster Band 2022 | kein neuer Band; die LZS-Sperren (Band 2022 ohne EZFH/RH) bleiben richtig |
| **BB** Spree-Neiße / Oberspreewald-Lausitz (LZS 4 W) | GMB 2024 | `GMB-SPN_OSL.pdf` = **Grundstücksmarktbericht 2024**, Version 2024.1 vom 21.11.2025, Lizenz dl-de/by-2-0 | GMB 2025 noch nicht erschienen (dieser Ausschuss veröffentlicht im Oktober/November, die übrigen BB-Ausschüsse im April/Mai) |
| **HE** Immobilienmarktbericht Hessen 2026 (ZGGH) | `ernte-he-zggh-2026.json`, 26 Sätze, Landeswerte auf AGS 06 mit Vorbehalt | geladen und gelesen: **Version 1, Datum 31.07.2026**, 92 Seiten — dieselbe Fassung | nichts Neues. Die Landeswerte stehen bereits mit dem Vorbehalt „Landeswert, kein Ortswert“; die Kaskade erreicht sie nicht, weil alle 26 Kreise örtliche Sätze führen. |

**Hessen, Fundstelle des Harvest-Takts:** die Dokumente 2352 und 2728 in `mb.gaa_documents` zeigen auf
`gds.hessen.de/downloadcenter/20260825/…` bzw. `…/20261126/…` — **beide heute 404**. Das Downloadcenter legt die
Datei unter einem Tagesordner ab, der wandert; heute liegt sie unter `…/downloadcenter/20261205/Immobilienwerte/
Immobilienmarktberichte%20Hessen/%602026-IMMOBILIENMARKTBERICHT%20HESSEN.pdf` (200, 15,9 MB). Die Register-Sätze
verweisen richtigerweise auf die Startseite des Downloadcenters, nicht auf den Tagesordner.

## 2 · Brandenburg: die 14 Quellen `portal_defekt` (nur gelesen, nichts geschrieben)

Gelesen aus `mb.gaa_sources` (Staging): ids 4, 19–22, 26–34, `fehler_seit` 08./12./26.11., `fehler_anzahl` 3–4,
`letzter_fehler` überall `UND_ERR_CONNECT_TIMEOUT · fetch failed`, letzter Versuch 23.11. bis 02.12.

| Messung 06.12.2026 | Ergebnis |
|---|---|
| curl vom Arbeitsplatz, alle 13 PDFs + Übersichtsseite | alle **200**, 0,6–1,5 s |
| curl vom Staging-Host | 200 in 0,17–0,43 s |
| `fetch` IM Container `dealpilot-mb-backend`, mit der Kennung des Takts (`DealPilot-Harvest/1.0 …`) und mit Browser-Kennung, volle PDF | alle **200**, 234–351 ms; DNS 194.76.232.185 (nur IPv4) |

**Jahrgänge:** BRB, BAR, CB, LDS, OHV, LOS/FF, OPR, P, PM, PR, UM und TF (`GMB_TF.pdf`) sind **Grundstücksmarktbericht 2025**
(veröffentlicht April/Mai 2026) — genau der Jahrgang, der im Register steht (`lzs-be-bb-hh-hb-2026.json`,
`swf-bb.json`, alle `berichtsjahr` 2025). SPN/OSL ist GMB 2024 (oben). **Kein neuer Wert zu holen.**

**Zwei Befunde für die Quellenliste (Entscheidung Marcel, nicht geschrieben):**
1. Die Sperre ist keine Einbahnstraße mehr: `HarvestService.discover()` nimmt `portal_defekt` 14 Tage nach
   `letzter_check` wieder dran und setzt bei Erfolg `aktiv` (Z. 106, 199). Die Quellen kommen also ab etwa
   07.–16.12. von selbst zurück, wenn der Abruf dann klappt. Sofort zurücksetzen hieße
   `UPDATE mb.gaa_sources SET status='aktiv', fehler_anzahl=0 … WHERE id IN (4,19,20,21,22,26,27,28,29,30,31,32,33,34)`.
   Die Zeitüberschreitungen lagen beim Server des Landes (heute aus demselben Container einwandfrei).
2. **id 33 (Teltow-Fläming) zeigt auf `GMB_TF_2024.pdf`** — das ist der Vorjahresbericht. Der aktuelle liegt unter
   `GMB_TF.pdf` (GMB 2025, das Register nutzt ihn schon). Selbst nach dem Zurücksetzen fände der Takt hier nie einen
   neuen Jahrgang. Vorschlag: `portal_url` auf `…/sixcms/media.php/9/GMB_TF.pdf`.

Nebenbei: Die Landesübersicht `GMB_Land.pdf` ist der „Grundstücksmarktbericht 2025 Land Brandenburg“ (115 S.,
dl-de/by-2-0) — sie nennt Liegenschaftszinssätze und Sachwertfaktoren nur als Aufgabe, ohne Tabelle. Das OGA-Heft
`LIZI_2025_OGA.pdf` bleibt genehmigungspflichtig (Sperre in `lzs-bb.json`, Anfrage vom 20.11.2026); ein
`LIZI_2026_OGA.pdf` gibt es nicht (404).

## 3 · Neue Berichte 2026 außerhalb des Takts (NW, NI, RP, SN, BW)

Gemessen über alle LZS-/SWF-Sätze je Ausschuss: jüngster `berichtsjahr` unter 2026 (Skript im Scratchpad, liest
`leseSaatdateien()`).

| Land | Befund |
|---|---|
| **NW** | Alle Ausschüsse auf Jahrgang 2026 bis auf „Stadt Unna“ (2024). `GMDNRW_CSV.zip` vom 24.11.2026 führt Unna nur noch unter dem Kreis (gaa 32800, Berichtsjahr 2025). Bereits gelöst durch `lzs-nw-unna-2026.json` (Kreiswerte auf AGS 05978036). |
| **NI** | Die „2025“ bei Braunschweig-Wolfsburg, Hameln-Hannover, Osnabrück-Meppen, Otterndorf und dem OGA ist das Datenjahr der **Grundstücksmarktdaten 2026** (Stand 03./16.02.2026), also aktuell. |
| **SN** | alle Ausschüsse mit Jahrgang 2026 im Register. |
| **RP** | Landesgrundstücksmarktbericht 2025 ist kostenpflichtig (Sperren mit Preis), erscheint zweijährlich; Mainz: jüngster Bericht weiterhin 2025 (`Grundstuecksmarktbericht-2026.pdf` 404, Stadtseite listet nur 2025). |
| **BW** | 67 Ausschüsse unter 2026, fast alle mit `zugang` kostenpflichtig, genehmigungspflichtig oder nichtkommerziell. Gelesene 2026-Dokumente: neun „örtliche Fachinformationen 2026“ unter `borisfachdaten/lgd/2026/` (nördl. Rhein-Neckar-Kreis, Schwetzingen, Sinsheim, Heidelberg 08221000, Karlsruhe 08212000, Konstanz, Sindelfingen, Stuttgart-Hinweise, Linzgau-Gehrenberg) — **keines führt einen Liegenschaftszinssatz**, nur Sinsheim erwähnt Sachwertfaktoren, alle mit Genehmigungsvorbehalt. Sindelfingen/Magstadt GMB 2026 und Horb GMB 2025 (April 2026) stehen schon im Register. |

## 4 · Prüferläufe (Worktree, Stand origin/staging `d966cea13`)

| Prüfer | RC |
|---|---|
| `saat-pruefen.mjs --basislinie` | 0 (167 Dateien, 18.551 Sätze, nichts über dem Deckel) |
| `uk-flaeche-pruefen.mjs` | 0 |
| `uk-wgfz-pruefen.mjs` | 0 |
| `irw-pruefen.mjs` | 0 |
| `wertermittlung-pruefen.mjs` | 0 |
| `messe-schleife-daten.mjs` | 0 — 6.205 Werte (LZS 2.538, SWF 849, UK 297), unverändert; nur Zeitstempel → nicht committet |
| `sperren-anfrageliste.mjs` | 0 — 12.346 Sperren, 397 Ausschüsse, 368 mit E-Mail; unverändert → nicht committet |

## 5 · Fragen an Marcel

1. **BB-Quellen:** die 14 `portal_defekt` sofort auf `aktiv` setzen oder den 14-Tage-Rückweg des Takts abwarten
   (spätestens 16.12.)? Und id 33 auf `GMB_TF.pdf` umstellen?
2. **Harvest-Dokumente 2352/2728 (Hessen):** als „ausgewertet“ quittieren? Inhalt ist im Register, die URLs sind 404.
3. **Sachsen-Anhalt:** neu ansehen, sobald LVermGeo wieder antwortet (nächste Sitzung). Kein Wert ohne Blatt.
