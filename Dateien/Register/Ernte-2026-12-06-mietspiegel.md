# Ernte 06.12.2026 · Mietspiegel-Neuauflagen zum Jahreswechsel

Auftrag 1 aus `Dateien/Register/naechste-ernte-2026-12-05.md`, freigegeben von Marcel am 06.12.2026. Nur amtliche
Quellen (Stadtseiten, Ratsinformationssysteme), keine Portale, kein Login, kein Captcha.

## Ergebnis je Ort

| Ort | AGS | Stand vorher | Befund 06.12.2026 | Handlung |
|---|---|---|---|---|
| **Wuppertal** | 05124000 | 2024, bis 30.11.2026 | **Mietspiegel 2026 erschienen**, gilt 01.12.2026–30.11.2028, Stichtag 01.04.2026, qualifiziert (Anpassung per Stichprobe) | Wertedatei auf 2026 gehoben, Verzeichnis-Satz neu |
| Tübingen | 08416041 | – | schon am 05.12. auf 2026 gehoben (gilt bis 30.11.2028) | nichts |
| Aschersleben | 15089015 | 2024/2025, außer Kraft 31.12.2025 | Stadtseite verlinkt weiter nur 2024/2025 (PDF vom 15.02.2024) | Datei bleibt (gesperrt, Vorbehalt), Hinweis |
| Dortmund | 05913000 | 2025/2026, bis 31.12.2026 | Nachfolger ab 01.01.2027 angekündigt, nicht veröffentlicht | Anfang Januar prüfen |
| Dresden | 14612000 | 2025, bis 31.12.2026 | 2027 liegt vorbereitet, gilt ab 01.01.2027; Datei im Werte-Ordner gegengeprüft (Prüfer grün), PDF weiter erreichbar | **nicht vorgezogen**; neues Werkzeug für die Umschaltung (unten) |
| Bochum | 05911000 | 2025, bis 31.03.2027 | Stadtseite: „gültig bis maximal 31. März 2027“, kein Nachfolger angekündigt | im März 2027 prüfen |
| Karlsruhe | 08212000 | 2025, bis 31.12.2026 | kein Mietspiegel 2027, auch keine Vorlage im Ratsinformationssystem gefunden | nach Dezembersitzung des Gemeinderats prüfen |
| Herne | 05916000 | 2025, bis 31.12.2026 | fester PDF-Name liefert weiter die Ausgabe 2025 | Anfang Januar prüfen |
| Rastatt | 08216043 | 2025/2026, bis 31.12.2026 | Mietspiegelseite verlinkt nur 2025/2026 | Anfang Januar prüfen |
| Coswig | 14627010 | 2025/2026, bis 31.12.2026 | Stadtseite: „vom 01.01.2025 bis 31.12.2026 gültig“ | Anfang Januar prüfen |
| Wilhelmshaven | 03405000 | Werte-Link 404 | altes PDF ist 404, dasselbe Dokument liegt als Download der Stadtseite; die Stadtseite (Feld `url` und `quelle.url`) antwortet 200 | nur Hinweis; die 404-Zeile im Wächter ist eine verwaiste alte URL |
| Schwerin | 13004000 | Werte-Link 404 | schwerin.de liefert beide PDFs 2026/2027 weiter mit 404, Startseite meldet Teilbetrieb | Werte bleiben aus der archivierten Fassung; neu verlinken, sobald die Stadt sie wieder ausliefert |

Für jeden geprüften Satz stehen `quelle_geprueft_am = 2026-12-06` und ein datierter Satz im `hinweis` von
`verzeichnis.json`. `gueltig_bis` bleibt überall, wie das Dokument es sagt.

## Wuppertal 2026 im Einzelnen

- Quelle: Anlage „2610 Mietspiegel A5 v2 WEB“ zur Ratsvorlage VO/1244/26
  (`https://ris.wuppertal.de/getfile.asp?id=371638&type=do`), Dokumentation 2026 daneben (id 371639). Die Stadtseite
  `wuppertal.de` weist automatische Abrufe mit 403 ab; das Ratsinformationssystem ist dieselbe Herausgeberin.
- Gelesen mit `pdftotext -table` (Spalten eindeutig), 22 Zellen wie 2024 (VII A, VIII A ohne Aussage), 20 Zu-/Abschläge
  einschließlich Wohnlage, Anwendungsbeispiel Kap. 7 (Bj 1995, 85 m², +0,89 €/m²) als Prüfbeispiel: 7,74 / 8,78 / 9,52.
- Gegenprobe: jede Zelle liegt 7,6–7,7 % über 2024, die Zuschläge um denselben Faktor. Das passt zu einer Anpassung
  über alle Felder.
- Unverändert: kein Feld `haus` (Dokument schließt Ein-/Zweifamilien- und Reihenhäuser aus, wie 2024; die Haus-Regel D7
  greift wie bisher).

## Kalibrier-Raster (gesperrte Gemeinde-Mietspiegel, nur lokal)

Keine neue Ausgabe erschienen, also kein neues Raster und kein scp:

| Ort | Befund |
|---|---|
| Stuttgart | Raster 2027/2028 liegt schon lokal (vor dieser Ernte) |
| Freiburg | Stadtseite: nur 2025/2026 |
| Reutlingen | Seite „Mietspiegel 2027“: Fragebögen werden ausgewertet, Inkrafttreten geplant zum 01.02.2027 |
| Koblenz | Erhebung 2026 lief, Ersatz zum 01.01.2027 laut Dokumentation, noch nicht veröffentlicht |
| Landshut | nur Ausgabe 2025 (bis 28.02.2027) |
| Villingen-Schwenningen | Stadtseite: Mietspiegel 2024 ist der neueste |
| Schwäbisch Gmünd | Neuerstellung 2026–2028 läuft (Erhebung ab 23.07.2026), noch kein Raster vorhanden |

## Umschaltung Dresden

`tools/mietspiegel-vorbereitet-umschalten.mjs` liest `Dateien/Register/Mietspiegel-vorbereitet/<ags>-ab-<datum>.json`
samt `.verzeichnis.json`, prüft AGS und `gueltig_ab` gegen den Dateinamen und schaltet am Stichtag um
(`--ausfuehren`: Kopie nach `werte/`, Verzeichnisfelder setzen, Vorlage nach `umgeschaltet/`). Trockenlauf heute:
„wartet 14612000 Dresden ab 2027-01-01“; mit `--heute=2027-01-01`: fällig. Danach Prüfer und beide Ableitungen.

## Wann wieder nachsehen

- **Anfang Januar 2027:** Dortmund, Karlsruhe, Herne, Rastatt, Coswig, Koblenz (Raster); Dresden umschalten.
- **Februar 2027:** Reutlingen (Raster, ab 01.02.2027 geplant), Landshut (bis 28.02.2027).
- **März 2027:** Bochum (bis 31.03.2027).
- Laufend: Aschersleben, Schwerin (Server), Villingen-Schwenningen, Schwäbisch Gmünd.
