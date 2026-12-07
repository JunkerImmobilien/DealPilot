# landing-bilder-2 · echte Hausfotos im Bildwechsel, Hero-Wechsel auf Prod (04.12.2026)

Marcel (06.12.2026): „Die Motive sind super. Du kannst aber gerne auch die Fotos aus Dateien\Häuser nehmen, vielleicht nur
etwas bearbeiten.“ Zugleich seine Freigabe für Prod: die Hausbilder ersetzen das Flug-Video im Hero.

## Neue Motive (7, `frontend/landing/assets/img/anlage-bg/`, webp 1600 und 800 px, alle unter 250 KB)

Diesmal **leicht** bearbeitet, damit sie echt bleiben. Lokal (Pillow): 16:9-Ausschnitt, Tonwert, Helligkeit, Kontrast, Sättigung
um 3 bis 8 %, stürzende Linien leicht begradigt (Trapez 2 bis 6 %). Higgsfield (nano_banana_2, 2k, 16:9) nur zum Entfernen, mit
der Anweisung „Keep this photograph exactly as it is … do not redesign or modernize anything. Only remove …“.

| Datei | Quelle | Bearbeitung | 1600 | 800 |
|---|---|---|---:|---:|
| anlage-14 | Foto `Großkugel1.jpg` (Klinker-MFH mit Balkonen) | lokal Licht, Higgsfield ohne Fund (nur hochgerechnet von 1168 px) | 234 KB | 93 KB |
| anlage-15 | Foto `IMG_9620.HEIC` (MFH, Treppenhaus verglast) | Trapez 3,5 %, Higgsfield: Hausnummer „18“, Zettel an der Tür, Kasten am Eingang | 212 KB | 60 KB |
| anlage-16 | Foto `Herford1.jpg` (MFH mit Dachterrassen) | lokal Licht, Higgsfield ohne sichtbaren Fund | 229 KB | 82 KB |
| anlage-17 | Foto `IMG_1182.HEIC` (Wohn- und Geschäftshaus Klinker) | lokal Licht, Higgsfield: Ladenschild am Vordach, Klingel/Sprechanlage, Aufkleber in Fenstern, Auto rechts | 227 KB | 80 KB |
| anlage-18 | Foto `Hüllhorst.png` (Hermannstr. 9, Marcels Firmenanschrift, von ihm freigegeben) | Trapez 2 %, Higgsfield: Hausnummernschild neben der Tür | 146 KB | 46 KB |
| anlage-19 | Foto `IMG_1345.HEIC` (Gründerzeit-Villa, Mittelteil) | Trapez 4,5 %, Higgsfield: Oberleitungen, Restschild unten links lokal überstempelt (blanke Fläche, keine Ziffer) | 113 KB | 42 KB |
| anlage-20 | Foto `IMG_1450.HEIC` (Wohnhochhaus Klinker, oberer Teil) | nur lokal, Trapez 6 %, Licht. Keine KI, nichts zu entfernen | 123 KB | 39 KB |

**Higgsfield:** Schätzung vorab 2 Credits je Bild. 6 Bearbeitungen, **12 Credits** (Budget 20), keine Nachbesserung nötig.
Jedes Ergebnis an Eingang, Fassade und Rändern vergrößert angesehen. Schrift, Nummern, Gesichter: keine mehr sichtbar.
Ein Auto spiegelt sich in einem Schaufenster von anlage-17, ohne lesbares Kennzeichen.

**Hüllhorst (anlage-18):** Marcels Firmenanschrift aus dem Impressum. Als Anlage-Motiv tragfähig (Zwei- bis Dreifamilienhaus,
saniert), Hausnummer entfernt. Wer das Haus kennt, erkennt es trotzdem.

Kontaktübersicht aller 20 Motive in Reihenfolge, Quelle je Bild (rot = neue echte Fotos):
`Dateien/Fehler/landing-bilder-2026-12-06/kontaktuebersicht-motive.png` (Reihenfolge wie ausgeliefert). Rohdateien (`crop-*`, `lokal-*`, `in-*`, `out-*`, Vorschauen): `…/roh/` (nicht im Repo).

### Verworfen

| Foto | Grund |
|---|---|
| `8d70090e…JPG`, `IMG_9768.JPG` | hochkant, starke Untersicht, Tor/Hecke im Vordergrund, 16:9-Ausschnitt ohne Haus |
| `IMG_9769.JPG` | Weitwinkel verzerrt, Auto mit Tür offen am Rand |
| `Großkugel3.jpg` | hochkant, Weg und Bäume dominieren |
| `IMG_0034.HEIC` | Einfamilienhaus mit Doppelgarage, kein Anlage-Motiv |
| `MFH_10EH_teil*_Kassel` | Vorher-Nachher-Montage mit Pfeil, das Haus steckt schon in anlage-07 |
| `ChatGPT-Bild…png`, `hf_20260924…png` | bereits KI |
| alle PDFs | Vorgabe |

## Reihenfolge (`dealcheck-bilder.js` Z. 22–27, nur die Liste geändert)

`01, 15, 02, 03, 17, 04, 05, 18, 06, 07, 14, 08, 09, 16, 10, 11, 19, 12, 13, 20`

echte Fotos zwischen den KI-Bildern, anlage-01 bleibt vorn (steht im HTML, ist vorgeladen, LCP). Fotos desselben Hauses stehen
weit auseinander: 14 (Großkugel1) und 03 (aus Großkugel2) sieben Plätze, 16 (Herford1) und 05 (aus Herford2) sieben Plätze.
Die Strecke beginnt rückwärts mit anlage-20.

## Prüfer

`buster-ebenen-pruefen` SAUBER RC 0, `landing-schema-pruefen` 39 Adressen sauber, `sitemap-lastmod --pruefen` 0 abweichend,
auf staging und main gleich. Auf main zusätzlich `vorschau-pruefen` RC 0.

## Kontrast (alle 20 Motive, gemessen)

Chrome headless gegen die echte Seite (lokal aus der Arbeitskopie): je Motiv das Bild in Hero bzw. Strecke gesetzt, Text
unsichtbar, Bildschirmfoto, dann je Textelement 27 Messpunkte pro Zeile (nur wo der Text oben liegt, `elementFromPoint`),
Textfarbe mit Alpha über den echten Bildpunkt, schlechtester Wert. Knöpfe und Karten mit eigenem Grund, gedimmte Etappen
(Deckkraft unter .9) nicht mitgezählt. Strecke an vier Scrollhöhen.

| | Hero | „So fliegt ein Deal“ |
|---|---:|---:|
| 1920 px | **5,24** (Kleinzeile „Gutachterausschüsse mit Werten“, anlage-17) | **5,85** (Absatz, anlage-18) |
| 1280 px | **7,83** (anlage-12) | **5,85** (Absatz, anlage-04) |
| 390 px | **5,13** („Immobilien-Investmentanalyse“, anlage-03) | **6,81** (Etappentext, anlage-03) |

Kein Motiv reißt 4,5, keins musste raus oder dunkler. Die neuen Fotos liegen im Hero bei 5,24 bis 5,68 (1920) und 5,44 bis
7,88 (390).

**Befund nebenbei, nicht aus diesem Paket:** bei 1920 und 1280 px ragt die weiße Boarding-Karte rechts in einem Moment ihrer
Kipp-Animation über das Zeilenende des Absatzes „Kaufpreis und Miete oder Wohnfläche …“ (gemessen x = 818 px bei 1920,
Kontrast dort 1,0). Das hängt nicht am Hintergrundbild, die Messung schließt diese weißen Kartenpunkte aus. Ansehen, ob die
Karte dort nicht weiter rechts beginnen sollte.

## Staging

`f7c383f78` auf staging, `git pull --ff-only` auf 116.203.214.11, 40 Bilddateien im Ordner.

## Prod (Marcels Freigabe 06.12.)

- Arbeitskopie von `origin/main` (9aa0fc20a, dc-bilder-2 war schon drauf als `b8c7b1420`), Cherry-Pick von landing-bilder-1
  (`cfa747f87`, `79b427e87`, `080217cf3`, `6e13e956b`) und `f7c383f78`. Konflikte nur in den Buster-Zeilen von `index.html`,
  `haus-check.html` und in `dealcheck-einbettung.html`: dc-bilder-2 bleibt (Glanz-Buster `dcbild2`, Einbettung lädt keine
  Bilderebene), dazu der Bilder-Buster des jeweiligen Picks. Ergebnis gegen staging verglichen: `dealcheck-bilder.js/.css` und
  alle Motive gleich, Unterschied nur die zwei Staging-Zeilen `checks-ideen.js`.
- **main: `200a2a505`** (d2e10e400, 782760699, a9d924b31, 2ed457b0a, 200a2a505).
- Server 157.90.117.167: kein Rollout lief, Haupt-DB gesichert `/root/backups/haupt-20261204-1310-lb2.sql.gz` (7,4 MB,
  Kopf „PostgreSQL database dump“ angesehen), `git pull --ff-only` ohne Ablehnung, nur `frontend/` und `Dateien/`, kein Build.

### Nachmessung auf https://dealpilot.immo (Chrome headless, eigenes frisches Profil, nichts gespeichert)

- Ausgeliefert: `dealcheck-bilder.js?v=landing-bilder-2`, Liste mit 20 Motiven, `anlage-17.webp` 200.
- **Wechsel 1920** (Seite auf 20 % gezoomt, Hero und Strecke gleichzeitig sichtbar, 60 s, 229 Proben): **0 Mal dasselbe
  Bild**. Hero `01>15>02>03>17>04>05>18>06`, Strecke rückwärts `20>13>12>19>11>10>16>09>08`.
- **390:** Hero `01>15>02>03>17>04>05>18>06`, 0 doppelt. Strecke einzeln gemessen: `20>13>12>19>11`.
- **LCP/CLS** (gedrosselt 1,6 Mbit/s, 150 ms, CPU ×4, ohne Cache, je 3 Läufe): 1920 LCP **4,03 s** (zweite Reihe, erste 5,08 s),
  LCP-Element `anlage-01.webp`, CLS **0,015**. 390 LCP **4,34 s** (erste Reihe 7,23 s mit einem Ausreißer), Element
  `anlage-01-800.webp`, CLS **0**. Ungedrosselt 390: 3,76 s. Bis zum load-Ereignis 1.441 KB bzw. 1.171 KB, gleich wie auf
  Staging zu landing-bilder-1. Die neuen Motive kommen erst nach dem Laden. Die Läufe schwanken um rund 1 s.
- **Deal-Check:** Startseite „Vermieten“ zeigt `mfh-1`, haus-check.html „Selbst nutzen“ `efh-2` (im Wechsel). Richtig.
- **haus-check.html:** Hero unverändert (`assets/bild/haus-hero.webp`, keine Bildwechsel-Ebene im Hero).

## Offen

- Boarding-Karte über dem Absatzende bei 1920/1280 (siehe oben), nicht angefasst.
- Das Flug-Video `dp-hero-flug.mp4` liegt weiter im Ordner, wird nicht mehr geladen.
