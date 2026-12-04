# landing-bilder-1 · Bildwechsel im Hero und in „So fliegt ein Deal“ (04./05.12.2026)

Marcel (05./06.12.2026): im Hero die Kapitalanlage-Bilder wie hinter dem Deal-Check, dazu bearbeitete Fotos aus
`Dateien/Häuser`, im Wechsel. In „So fliegt ein Deal“ dieselben Bilder im Hintergrund, rückwärts ab dem letzten.
10 bis 15 Bilder.

**Nur Staging. Nicht auf Prod.** Marcel sieht es sich zuerst an.

## Motive (13, `frontend/landing/assets/img/anlage-bg/`, webp 1600 und 800 px, alle unter 250 KB)

| Datei | Quelle | 1600 | 800 |
|---|---|---:|---:|
| anlage-01 | KI-bearbeitet aus Foto `IMG_1389.HEIC` (Gründerzeit-Altbau-MFH), Hero-Startbild weich gezeichnet und stärker komprimiert | 59 KB | 34 KB |
| anlage-02 | bestehend: KI `Dateien/Demos/landing-freundlich-2026-12-03/bilder/mfh-4.png` (Altbau-Zeile) | 233 KB | 71 KB |
| anlage-03 | KI-bearbeitet aus Foto `Großkugel2.jpg` (Klinker-MFH), zweiter Durchgang: Auto, Briefkasten, Schild entfernt, Restschild per Bildretusche | 236 KB | 59 KB |
| anlage-04 | bestehend: KI freundlich `mfh-1.png` (= dc-bg mfh-2) | 120 KB | 37 KB |
| anlage-05 | KI-bearbeitet aus Foto `Herford2.jpg` (MFH mit Dachterrassen) | 189 KB | 49 KB |
| anlage-06 | bestehend: KI dc-bg `mfh-1` (aus der KI-Vorlage `hf_20260924_*.png`) | 127 KB | 32 KB |
| anlage-07 | KI-bearbeitet aus Foto `MFH_10EH_Saniert_Kassel.png` (saniertes MFH mit PV) | 152 KB | 38 KB |
| anlage-08 | bestehend: KI freundlich `mfh-3.png` (= dc-bg mfh-3) | 182 KB | 51 KB |
| anlage-09 | KI-bearbeitet aus Foto `IMG_9619.HEIC` (große Anlage mit Balkonen), links 10 % beschnitten (Auto) | 144 KB | 44 KB |
| anlage-10 | bestehend: KI freundlich `mfh-2.png` (Klinker-MFH) | 124 KB | 37 KB |
| anlage-11 | KI-bearbeitet aus Foto `IMG_1328.HEIC` (Reihen-MFH Klinker), zweiter Durchgang: Briefkästen, Sprechanlage, Schachtdeckel entfernt | 226 KB | 54 KB |
| anlage-12 | bestehend: KI freundlich `mfh-6.png` (Reihen-MFH), Ränder je 6 % beschnitten (Autos) | 167 KB | 50 KB |
| anlage-13 | bestehend: KI freundlich `mfh-7.png` (Luftbild Wohnanlage) | 238 KB | 69 KB |

Kontaktübersicht aller Motive mit Quelle: `Dateien/Fehler/landing-bilder-2026-12-05/kontaktuebersicht-motive.png`.
Roh- und Zwischendateien (Eingaben `in-a..f.jpg`, Ergebnisse `out-*.png`, Vorschauen): `…/roh/` (nicht im Repo).

**Higgsfield:** nano_banana_2, 2k, 16:9, Bild-zu-Bild. Schätzung vorab 2 Credits je Bild. 6 Bearbeitungen + 3 Nachbesserungen
= **9 Bilder, 18 Credits** (Budget 30). Vorgaben im Prompt: Hausnummern, Schilder, Klingeln, Kennzeichen, Menschen, Logos,
Werbung entfernen, freundliches Tageslicht, modernisiert, Fassadenfarben und Details deutlich verändert. Jedes Ergebnis an
Türen und Rändern vergrößert angesehen.

### Verworfen

| Motiv | Grund |
|---|---|
| Nachbesserung von anlage-09 (`IMG_9619`, 2. Durchgang) | Auto danach größer und deutlicher als vorher. Stattdessen das erste Ergebnis links beschnitten |
| freundlich `mfh-5.png` (Eck-Altbau) | Straßenschilder und ein Hausnummernschild sichtbar |
| `8d70090e…JPG`, `IMG_9768/9769.JPG`, `Großkugel1/3.jpg`, `IMG_1345.HEIC`, `IMG_1450.HEIC` (Hochhaus), `IMG_0034.HEIC` (EFH mit Garage), `IMG_9620.HEIC`, `IMG_1182.HEIC` (Gewerbe), `Herford1.jpg` (Doppel zu Herford2), `Hüllhorst.png` (Testobjekt), `MFH_10EH_teil*` (Vorher-Nachher mit Pfeil), `ChatGPT-Bild` (bereits KI), `hf_20260924…png` (steckt schon in anlage-06) | hochkant, schräg, Doppel, Einfamilienhaus oder Testobjekt mit bekannter Adresse; „lieber weniger in guter Qualität“ |
| alle PDFs | Vorgabe |

HEIC wurde mit Pillow + pillow_heif gewandelt.

## Was vorher im Hero passierte (gemessen auf Staging)

`<video class="hero-bg">` mit Poster `assets/bild/hero.webp` (26 KB, Handy `hero-handy.webp` 13 KB), das Flug-Video
`dp-hero-flug.mp4` (3,6 MB, Handy 0,34 MB) lud `dp2-kern.js` 600 ms nach dem load-Ereignis. Einen Haus-Wechsel gibt es nur auf
`haus-check.html` (eigenes Bild `.hero-haus`, unverändert). Rechts die Boarding-Pass-Karte mit ihrer Animation (unverändert).

## Änderungen

- `frontend/landing/dealcheck-bilder.js` (ganz): ein Wechsler für alle drei Ebenen statt der Logik nur für den Deal-Check.
  Liste der Motive Z. 23, Gruppenregister (nie dasselbe Bild in Hero und Strecke) Z. 30 ff. und `frei()`, Hero wechselt erst
  nach `load` (Z. 100–106), Deal-Check unverändert im Verhalten (Moduswechsel, Einbettung), Hero und Strecke ab Z. 153.
  Strecke beginnt mit dem letzten Bild und läuft rückwärts. Wechsel nur, solange die Ebene sichtbar ist und der Tab offen.
- `frontend/landing/dealcheck-bilder.css` Z. 42–81: Ebenen `.abw-hero` und `.abw-strecke`, 1,8 s Überblenden, Zoom 4 % in 9 s,
  Hero-Schleier für helle Häuser (Desktop links .94/.90, Handy von oben .30 bis .95), Kleinzeilen unter den Hero-Zahlen
  weiß .52 statt .42 (Z. 62), Strecke sticky im Fenster, Bild 34 % (Handy 26 %), Ränder laufen in den Abschnitt aus,
  `prefers-reduced-motion` ohne Zoom und Überblenden.
- `frontend/landing/index.html` Z. 35–38 Vorladen `anlage-01` je Breite (gleiche Grenze wie die `<picture>`), Z. 147–152
  Hero: Video ersetzt durch `.hero-bg.abw-hero` mit erstem Bild als `<img fetchpriority="high" width height>`, Z. 374 Ebene in
  `#workflow`, Z. 739 Buster `landing-bilder-1b`.
- `frontend/landing/haus-check.html:464` und `frontend/landing/dealcheck-einbettung.html:29/74`: nur Buster (dieselbe Datei).
- `dp2-kern.js` unverändert: ohne `.hero-bg[data-src]` lädt es kein Video mehr.

Andere Seiten mit demselben Hero-Baustein: keine. `haus-check.html` hat einen eigenen Hero (`.hero-haus`), die `entwurf-*`,
`alt-original.html` und `demo-hero-3d*` sind Entwürfe. „So fliegt ein Deal“ (`dp-strecke`) gibt es nur auf `index.html`
(`partner.html #strecke` ist die Partner-Strecke, nicht angefasst).

## Messungen (Staging)

**Kontrast** (WCAG, aus den echten Bildpixeln aller 13 Motive je Textelement, Ebenen Grund, Bild mit Deckkraft und Maske,
Schleier, Textfarbe mit Alpha. Strecke: Text gegen jede Höhe des stehenden Bildes. Schlechtester Wert):

| | Hero | „So fliegt ein Deal“ |
|---|---:|---:|
| 1920 px | 5,37 (Kleinzeile „Gutachterausschüsse …“, anlage-07) | 5,79 („Keine Zahlungsdaten …“, anlage-02) |
| 1280 px | 5,45 (Kleinzeile, anlage-09) | 5,79 („DealPilot liest Exposé …“, anlage-02) |
| 390 px | 5,17 („Immobilien-Investmentanalyse“, anlage-13) | 6,77 (Absatz, anlage-01) |

Die Kleinzeilen unter den Hero-Zahlen (8,5 px, weiß .42) lagen schon vorher auf reinem Schwarz nur bei 4,02, über den
Häusern bei 3,99, deshalb eine Stufe heller. Knöpfe haben eigenen Grund und sind nicht betroffen. Nicht aktive Etappen der
Strecke sind absichtlich gedimmt (.38) und nicht mitgezählt.

**LCP, CLS, Gewicht** (Chrome headless über CDP, ohne Cache, gedrosselt 1,6 Mbit/s, 150 ms, CPU ×4, Median aus 3 Läufen):

| | LCP vorher | LCP nachher | CLS vorher | CLS nachher | bis load vorher | bis load nachher | nach 6 s vorher | nach 6 s nachher |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1920 px | 4,51 s (`hero.webp`) | 4,08 s (`anlage-01.webp`) | 0,019 | 0,015 | 1.589 KB | 1.445 KB | 1.591 KB* | 1.861 KB |
| 390 px | 4,98 s (`hero-handy.webp`) | 4,58 s (`anlage-01-800.webp`) | 0 | 0 | 1.151 KB | 1.174 KB | 1.489 KB | 1.247 KB |

\* vorher lud danach noch das Flug-Video mit 3.631 KB, das in 6 s gedrosselt nicht fertig wurde. Es fällt jetzt ganz weg.
Nachher kommen nach dem Laden die nächsten Motive einzeln dazu (je 120 bis 240 KB, Handy 30 bis 70 KB).
Ein Zwischenstand (landing-bilder-1) lag bei 6,0 s LCP, weil der Wechsel das zweite Bild vor dem load-Ereignis holte und das
erste Motiv 133 KB hatte. Behoben in 1b. Die Werte schwanken je Lauf um rund 1 s, die Richtung ist in allen Läufen gleich.
Bei 1280 px nicht getrennt gemessen.

**Wechsel:** Seite auf 20 % gezoomt, damit Hero und Strecke gleichzeitig sichtbar sind, 53 s, 351 Proben: **0 Mal dasselbe
Bild**. Hero 01→02→…→08, Strecke 13→12→…, bei 42 s übersprang die Strecke die 07, weil der Hero sie zeigte (08→06).
Ohne Sichtbarkeit steht der Hero (gemessen: Hero blieb auf 04, während die Strecke wechselte). Strecke klebt im Fenster
(top 0, Höhe 945 px bei 1920).

**prefers-reduced-motion** (CDP-Emulation, 16 s): Hero nur `anlage-01`, Strecke nur `anlage-13`, keine Animation.

**Deal-Check unverändert:** haus-check.html Start `efh-1`, nach Umschalten `mfh-1`, Einbettung `mfh-1` → `efh-1`, Hero-Bild von
haus-check bleibt.

Prüfer: `buster-ebenen-pruefen` SAUBER RC 0, `landing-schema-pruefen` 39 Adressen sauber, `sitemap-lastmod --pruefen`
0 abweichend. `gold-audit.py /opt/dealpilot/frontend` auf Staging RC 1 nur wegen `js/calc.js 5 → 6` (nicht aus diesem
Paket), meine Dateien tauchen nicht auf, lokal unter Windows vor und nach der Änderung zeichengleiche Ausgabe.
Basislinie nicht angefasst.

Messgrenze: das Browserfenster lässt sich nicht verkleinern (innen immer 1920 px). 1280 und 390 px sind über einen
gleich-herkünftigen iframe gemessen und fotografiert.

Bilder der Seite (nicht im Repo): `01-hero-1920.jpg`, `02-strecke-1920.jpg`, `03-hero-1280.jpg` (rechts die Boarding-Karte
mitten in ihrer Animation), `04-strecke-1280.jpg`, `05-hero-390.png`, `06-strecke-390.png`.

## Offen für Marcel

- Ansehen auf Staging. Die Strecke ist am Handy mit 26 % sehr zurückhaltend, am Desktop 34 %. Beides lässt sich in
  `dealcheck-bilder.css` Z. 69 und 76 in einer Zahl ändern.
- Das Flug-Video ist aus dem Hero raus. Die Datei bleibt liegen.
- Prod erst nach Freigabe.
