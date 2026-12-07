# Ernte 05.12.2026 (3) · Feld `zugang` für die restlichen Sperren (N112 (1))

Dauerauftrag Marcel 05.12.2026. Fortsetzung von `Ernte-2026-12-05-vf-uk-2.md`: Dort bekamen 273
Sperren in HE RP SH MV TH ST BB NW ein `zugang`. Dieser Lauf: der Rest in BW, NI, SN, SL, HH, BE
und HB. Nur Dateien unter `marktbericht/backend/src/lib/register/`, keine Datenbank, kein Prod.

## Ergebnis

**1.905 Sperren tragen jetzt `zugang`. Im ganzen Register ist keine Sperre der Kennzahlen
Vergleichsfaktor, UK Fläche, UK WGFZ und IRW mehr ohne `zugang`.** Neue Werte oder neue Sperren
gibt es in diesem Lauf nicht.

| zugang | BW | NI | SN | SL | HH | BE | HB | Summe |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| nicht abgeleitet | 1.327 | | 4 | | 1 | 1 | | 1.333 |
| nicht veröffentlicht | 418 | | 6 | 10 | | | | 434 |
| frei | 8 | 42 | | | 3 | | 1 | 54 |
| genehmigungspflichtig | 43 | | | | | | | 43 |
| kostenpflichtig | 41 | | | | | | | 41 |
| **Summe** | **1.837** | **42** | **10** | **10** | **4** | **1** | **1** | **1.905** |

Was hinter den Gründen steht:

- **nicht abgeleitet:** Der Ausschuss sagt ausdrücklich, dass er keine Koeffizienten ermittelt hat,
  oder „keine Abhängigkeit nachgewiesen“. Oder er rechnet nur über Tiefe bzw. Mehrfläche, oder nur
  über die WGFZ (Sperre Fläche) bzw. nur über die Fläche (Sperre WGFZ). Oder er übernimmt eine fremde
  Tabelle (VW-RL, WertR Anl. 11, BewG Anl. 36, privates Loseblattwerk, Nachbarausschuss Heilbronn
  bzw. Karlsruhe), ohne eigene Ableitung. Dazu kommen die Textsuche ohne Treffer und die VGF-Fälle
  Böblingen und Heilbronn: Dort stehen nur Durchschnittspreise, und eine gebührenpflichtige Auskunft
  liefert keinen Vergleichsfaktor (Regel aus Lauf 2).
- **nicht veröffentlicht:** Laut Sperrtext ist kein Dokument des Ausschusses frei abrufbar, bzw. kein
  Grundstücksmarktbericht. Bei den 138 WGFZ-Sätzen „Kein frei abrufbares Dokument gemessen“ ist das
  gegengeprüft: 129 Flächensperren desselben AGS sagen dasselbe, 9 (Bopfingen) nennen einen nur
  auszugsweise verbreiteten Bericht. Dazu kommt Lörrach WGFZ: Der Ausschuss „hält an Koeffizienten
  fest“, aber im freien Dokument steht keine Tabelle.
- **frei:** Das Dokument ist frei und hat Koeffizienten, die der Kern aber nicht abbildet. NI 42:
  WGFZ-Tabelle je Bodenrichtwertzone statt je Gemeinde (N112 (4)). HH 3: Potenzformel mit 3–4
  Stellen bzw. feste Untergrenze. HB 1: Gewerbe nach Teilgebiet. Aalen 2: Bezug der Tabelle unklar.
  Philippsburg 5: eigene Regel aus Fläche und Tiefe. Konstanz VGF 1: Achsen Wohnlage und
  Ausstattungsklasse.
- **genehmigungspflichtig:** Müllheim/Markgräflerland 32 (Vervielfältigung untersagt, wartet auf
  Marcel), Bopfingen 9 (Kap. 7.2 nur im Vollbericht, Genehmigung), Heidelberg WGFZ 1 (Sonderheft
  untersagt Nachdruck), Tübingen WGFZ 1 („Alle Rechte vorbehalten“).
- **kostenpflichtig:** Landkreis Esslingen 40 (Tabelle Kap. 5.4 nur im Bericht, PDF 60 Euro) und
  Karlsruhe 1 (Kap. 5.3.2 nur im Vollbericht, PDF 50 Euro). Bei beiden steht der Preis aus dem
  Sperrtext jetzt auch in `gebuehr`, damit die Anfrageliste ihn zeigt.

## Vorgehen

1. Die Sperren ohne `zugang` habe ich nach Datei, Kennzahl und genauem Wortlaut von
   `warum_kein_wert` gruppiert. Das ergab 189 Textgruppen (BW 134, NI 42, übrige 13).
2. Für jede Gruppe habe ich per Regel einen Entwurf gemacht und danach **jede Gruppe gelesen**, bei
   Zweifel im vollen Wortlaut und mit Querblick auf die Schwesterkennzahl desselben Ausschusses.
   34 Gruppen habe ich gegenüber dem Entwurf umgestellt. Die NI-Gruppen „Zonenabhängig“ stehen
   geschlossen auf `frei`.
3. Das Feld ist **textuell** hinter `"vollstaendig": false` eingefügt (CRLF und Einrückung bleiben).
   Gegenprobe je Datei: Jeder Satz ist gleich bis auf `zugang` (und `gebuehr` bei den 41
   kostenpflichtigen), Reihenfolge, Satzzahl und Kopf sind gleich. Der `git diff` zeigt 7 Dateien,
   1.946 Zeilen hinzu, 0 entfernt (1.905 × `zugang` + 41 × `gebuehr`).

Skript (nicht im Repo): `C:\Users\ThinkPad\AppData\Local\Temp\claude\f8bb0012475d5c5f\63b13a37-20da-4fea-833d-f73ee964bf17\scratchpad\zug\anwenden.mjs`,
die Zuordnung je Gruppe steht dort unter `UEBER`.

## Zweifelsfälle (als „nicht abgeleitet“ eingetragen)

Der Sperrtext lässt offen, ob ein nicht frei abrufbarer Bericht die Koeffizienten doch führt. Nach
der Vorgabe stehen sie auf `nicht abgeleitet`. Eine Anfrage beim Ausschuss klärt es.

| Land | Ausschuss | Kennzahl | Sätze | warum Zweifel |
|---|---|---|---:|---|
| BW | Westlicher Landkreis Ravensburg | UK WGFZ | 23 | verweist auf Koeffizienten im Grundstücksmarktbericht (nur Mittleres Schussental), ob frei, sagt der Text nicht |
| BW | Künzelsau | UK Fläche | 11 | freie Unterlagen ohne Koeffizienten, zum Bericht sagt der Text nichts |
| BW | Biberach-Mitte | UK Fläche | 10 | Inhaltsverzeichnis der Leseprobe ohne Abschnitt, Vollbericht 15 Euro ungelesen |
| BW | Öhringen | UK Fläche | 5 | freie Unterlagen ohne Koeffizienten, zum Bericht sagt der Text nichts |
| BW | Tübingen (Gemeinsamer GAA) | UK Fläche | 1 | freie Fassung nur WGFZ, Vollbericht 70 Euro ungelesen |
| BW | Gerlingen | UK Fläche | 1 | ein freies Dokument ohne Koeffizienten, zum Bericht sagt der Text nichts |
| SN | Landkreis Meißen | UK WGFZ | 1 | „kein frei abrufbares Dokument ausgewertet“, der Satz verlinkt aber einen Bericht |

## Weitere Prüfpunkte

- **ST Gebäudefaktoren 2026:** Das Geodatenportal (`geodatenportal.sachsen-anhalt.de/gfds/`) und
  `lvermgeo.sachsen-anhalt.de` antworten am 05.12.2026 weiter mit HTTP 500 („Cannot connect to the
  database“), auch die Dateiadressen der Gebäudefaktoren aus `vgf-st-2025.json`. Ungeprüft, bleibt
  offen.
- **Rest ohne `zugang` außerhalb dieser vier Kennzahlen:** 1 Satz, `laender3.json` #8, Kassel
  `bodenpreisindex`. Er hat kein `warum_kein_wert` und eine vorgemerkte Matrix, aus dem Text lässt
  sich also kein Grund ableiten. Nicht angefasst.

## Prüferläufe

| Werkzeug | RC |
|---|---|
| `saat-pruefen.mjs` (7 geänderte Dateien, voller Vertrag) | 0 (4.993 Sätze, alle Pflichtfelder, keine Dublette) |
| `saat-pruefen.mjs --basislinie` | 0 (nichts über dem Deckel, 166 Dateien, 18.525 Sätze) |
| `uk-flaeche-pruefen.mjs` | 0 |
| `uk-wgfz-pruefen.mjs` | 0 |
| `sperren-anfrageliste.mjs` | 0 (12.336 Sperren, 397 Ausschüsse, 368 mit E-Mail, Kontaktdatei sauber; „ohne Angabe“ nur noch 1, der Kassel-Index) |
| `messe-schleife-daten.mjs` | 0 (6.189 Werte, `register-stand.js` beider Ordner neu, `videothek-liste.js` zurückgesetzt) |

Commits auf `staging`: `06b6f61d6` (Registerdateien) und der Folgecommit mit Liste, Registerstand,
Bericht, Backlog und Wissen.
