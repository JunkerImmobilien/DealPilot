# dc-kompakt-1 · Deal-Check-Karte ab Baujahr aufklappbar, Freigabe-Stempel je Score-Stufe (04.12.2026)

Auftrag Marcel (04.12.2026): Karte ab Baujahr zum Aufklappen mit erweiterten Angaben, kompakter auf der Landing und in
der Einbettung auf junker-immobilien.io. Bei 53 Punkten stand „Freigabe erteilt“, das darf nicht sein.

## 1 · Kompakt: Pflichtfelder vor und nach dem Baujahr

Gemessen an den Rechenwegen, nicht an den Beschriftungen:

| Modus | sichtbar (vor dem Baujahr) | davon Pflicht | hinter dem Baujahr (zugeklappt) | Pflicht dahinter |
|---|---|---|---|---|
| Vermieten (`dp2-dealcheck.js`) | Straße, PLZ, Ort, Kaufpreis, Kaltmiete, Objektart | PLZ (`plzFehlt()`), Kaufpreis, Kaltmiete (`pruefen()`) | Baujahr, Wohnfläche, Wohnungen im Haus, Zustand, Hausgeld · Finanzierung (Eigenkapital, Zinsbindung, Zins, Tilgung) · Optional (Zusatzeinnahmen) | **keins.** Zins und Tilgung prüft `pruefen()` zwar, sie haben aber Vorgaben (indikativer Zins, Tilgung vorbelegt), Eigenkapital leer = 80 % Finanzierung |
| Selbst nutzen (`haus-check-landing.js`, `eigennutzer-kern.js rechne()`) | Straße, PLZ, Ort, Kaufpreis, Wohnfläche, **Baujahr** | PLZ (`dealcheck-reiter.js`), Kaufpreis, Wohnfläche, **Baujahr** | Objektart (Vorgabe Einfamilienhaus), Keller, Geschosse, Dach · Finanzierung · Zustand · Bericht | **keins** |

**Baujahr ist im Haus-Check ein Pflichtfeld** (`rechne()` gibt ohne `bj > 1000` `ok:false` zurück). Es bleibt deshalb dort
sichtbar, zugeklappt wird ab der Objektart. Im Deal-Check (Vermieten) ist Baujahr optional und der Bereich beginnt beim Baujahr.

Umsetzung (`frontend/landing/dealcheck-reiter.js`, `dealcheck-reiter.css`, nur Darstellung, alle IDs bleiben, gerechnet wird
mit denselben Kernen):
- Pflichtteil `.rt-feld.rt-pflicht` oben mit Satz „Pflicht sind …“, darunter der Knopf **„Erweiterte Angaben“** mit Zähler
  („11 weitere Angaben, optional“ Vermieten, „15 …“ Selbst nutzen, „12 …“ in der Einbettung) und Pfeil. Darin die Reiter
  wie bisher: Vermieten Objekt, Finanzierung, Optional; Selbst nutzen Objekt, Finanzierung, Zustand, Bericht (der Objekt-Reiter
  mit acht Feldern war mit 418 px der höchste, deshalb in Objekt und Zustand geteilt, dc-kompakt-1a).
- Gesetzte Vorgaben bleiben wirksam (Felder werden nur verschoben). Musterwerte der Einbettung (Baujahr 1975, 75 m²) liegen
  im zugeklappten Bereich und rechnen mit.
- Barrierefreiheit: `<button aria-expanded aria-controls>`, Bereich `role=region`, zugeklappt `inert` (nicht per Tab
  erreichbar), Enter/Leertaste klappt auf (nachgemessen mit echter Taste: `aria-expanded=true`, `inert=false`).
- Springt ein Skript ein Feld im zugeklappten Bereich an (leeres Feld, Haus-Check-Kauf „Straße/Grundstück eintragen“ über
  `egMehr.open = true`), klappt der Bereich vorher auf.
- Zustand je Modus in der Sitzung: `sessionStorage` `dp_dc_erw_inv` / `dp_dc_erw_selbst`, ohne Speicher einfach zu.
- Aufklappen per `grid-template-rows` 0fr → 1fr (0,32 s), `prefers-reduced-motion`: ohne Übergang (nur im Code geprüft).
- Einbettung: `dealcheck-einbettung.js` meldet nach `dp:erweitert` zweimal neu (60 ms, 450 ms), zusätzlich zu Klick,
  `transitionend` und ResizeObserver. Der Hinweis „Beispiel ist eingetragen“ mit „Deal prüfen“ stand vor `.rt-box` und war
  damit im zugeklappten Bereich verschwunden; jetzt vor dem Pflichtteil (dc-kompakt-1c).

### Höhen (px, Karte Vorderseite, gemessen auf staging.dealpilot.immo)

| Stelle | vorher | zugeklappt | aufgeklappt |
|---|---:|---:|---:|
| Startseite 1280, Vermieten | 934 | **666** | 1037 |
| Startseite 390, Vermieten | 1007 | **737** | 1161 |
| haus-check.html 1280, Selbst nutzen | 650 | **532** | 952 |
| haus-check.html 390, Selbst nutzen | 678 | **566** | 992 |
| haus-check.html 1280 / 390, Vermieten | 934 / 979 | 666 / 737 | 1037 / 1161 |
| Einbettung 520, Vermieten (Rahmen aus `dp:hoehe`) | 617 | **450** | 813 |
| Einbettung 358, Vermieten | 720 | **475** | 934 |
| Einbettung 520 / 358, Selbst nutzen | 643 / 659 | **548 / 574** | |

Aufgeklappt ist die Karte höher als vorher, weil der Pflichtteil jetzt über den Reitern steht und die Reiterfläche weiter
so hoch ist wie der höchste Reiter. Zu sieht man bis 270 px (Startseite 390) bzw. 245 px (Einbettung 358) weniger.

Einbettung zusätzlich: keine innere Scrollleiste (innerHeight = scrollHeight in allen Zuständen), kein waagrechter
Überlauf (scrollWidth 518 / 356), „Deal prüfen“ oben ein Klick → 87 „Sehr gut“, Stempel „Freigabe erteilt“, Rahmen 746 / 731
(wie vorher). Bildebene `.dkb` deckt die Karte genau (Vermieten 53/317 = Karte 53/317, Selbst nutzen 53/480 = 53/480).

## 2 · Urteil bei 53: Fundstelle und Ursache

**Fundstelle:** `frontend/landing/dealcheck-glanz.js`, Funktion `stempel()` (landing-checks-glanz-1, 02.12.2026):

```js
var gut = score >= 50;
s.textContent = gut ? 'Freigabe erteilt' : 'Erst prüfen';
```

Der Stempel kannte nur zwei Stufen und schnitt bei 50. Jeder Score von 50 bis 100 bekam „Freigabe erteilt“, also auch Solide.
Der Kopfkommentar behauptete „Schwellen wie ScoreTier“. Es ist die einzige Stelle mit „Freigabe erteilt“ im Frontend.
Gilt für Deal-Check (`#dcErg`) und Haus-Check (`.eg-urteil`), beide über dieselbe Funktion.

**Neue Zuordnung** (Stufe aus `ScoreTier.stufe()`, `score-tiers.js` ist auf der Landing über `dealcheck-laden.js` bzw. die
Ladelisten von haus-check.html und der Einbettung schon eingebunden; Rückfall mit derselben Kette lokal):

| Stufe | Stempel | Farbe | passt zu Quick-Check (`qc-auswertung.js`) |
|---|---|---|---|
| Sehr gut (≥ 85) | Freigabe erteilt | Grün | KAUFEN „Starker Kauf. Empfehlenswert“ |
| Gut (70 bis 84) | Freigabe mit Hinweisen | Grün | KAUFEN |
| Solide (50 bis 69) | Prüfen und verhandeln | Gold (`--wl-e8cc7a`) | VERHANDELN „Verhandeln nötig“ / PRUEFEN „Genauer prüfen“ |
| Schwach (35 bis 49) | Nur mit Nachbesserung | Rot | KRITISCH „Nur mit Nachbesserung tragfähig“ |
| Kritisch (< 35) | Keine Freigabe | Rot | PASS „Finger weg“ |

Ampel- und Farblogik im Ergebnis geprüft, alle auf der Farbkette 85/70/50 (Grün ab 70, Gold ab 50, Rot darunter):
Ring und Stufenwort Deal-Check (`dp2-dealcheck.js` `ScoreTier.stufe`), Haus-Check-Urteil (`eigennutzer-kern.js`
ScoreTier mit gleichem Rückfall), Ring-Farbe Haus-Check (`dealcheck-glanz.js` `data-gl` 70/50, `haus-check-landing.js farbe()` 70/50),
Gründe-Punkte (`dealcheck-reiter.js` 70/50), Funken ab 70. Keine Abweichung.

**Zweiter Fund (dc-kompakt-1b):** Der Haus-Check-Stempel las den Score aus der hochzählenden Zahl im Ring (`#egZahl`,
900 ms nach dem Umdrehen). Bei gedrosseltem Bildaufbau stand dort ein Zwischenwert, gemessen: Stempel
„Nur mit Nachbesserung“ bei Endwert 78. `haus-check-landing.js` setzt jetzt `data-score` mit dem Endwert, der Stempel liest ihn zuerst.

### Nachweis im Browser (Staging, 1280)

| Eingabe | Score | Stufe | Stempel |
|---|---:|---|---|
| Deal-Check PLZ 12345, 150.000 €, Miete 670 € | **53** | Solide | **Prüfen und verhandeln** (gold) |
| Miete 950 € | 87 | Sehr gut | Freigabe erteilt |
| Miete 800 € | 74 | Gut | Freigabe mit Hinweisen |
| Miete 620 € | 43 | Schwach | Nur mit Nachbesserung |
| Miete 500 € | 29 | Kritisch | Keine Freigabe |
| Haus-Check PLZ 12345, 500.000 €, Bj 1980 | 62 | Solide | Prüfen und verhandeln |
| Haus-Check 550.000 €, Bj 1960 | 48 | Schwach | Nur mit Nachbesserung |

Einen Haus-Score von genau 53 habe ich nicht getroffen (die Punkte springen dort grob, 48 → 62); Solide ist mit 62 belegt.

## Prüfer

- `tools/score-ketten-pruefen.mjs` **erweitert**: schneidet `FREIGABE` und `freigabe()` aus der echten
  `dealcheck-glanz.js` und prüft beide Pfade (mit `ScoreTier` und Rückfall) über 0..100 plus Grenzen plus Abwesenheit,
  „Freigabe erteilt“ nur bei Sehr gut. Grün, 442 Punkte (davon 226 Stempel). **Gegenprobe:** Solide wieder auf
  „Freigabe erteilt“ → 88 Abweichungen, RC 1; Rückfallgrenze 50 → 45 → 6 Abweichungen, RC 1.
- `buster-ebenen-pruefen`: SAUBER. `landing-schema-pruefen`: 39 Adressen, sauber. `sitemap-lastmod --pruefen`: 0 abweichend.
  `gold-audit.py` auf Staging: RC 0. `node --check` aller geänderten Skripte.

Buster: `dealcheck-reiter.css` dc-kompakt-1, `dealcheck-reiter.js` dc-kompakt-1a, `dealcheck-glanz.css` dc-kompakt-1,
`dealcheck-glanz.js` dc-kompakt-1b, `haus-check-landing.js` dc-kompakt-1b, `dealcheck-einbettung.js` dc-kompakt-1c
in index.html, haus-check.html und dealcheck-einbettung.html.

## Commits (Zweig staging, auf 116.203.214.11 per `git pull --ff-only`, **nicht auf Prod**)

- `6a8b6748f` dc-kompakt-1: aufklappbarer Bereich, Stempel je Stufe, Prüfer
- `830e50e2b` dc-kompakt-1a: Haus-Check Objekt und Zustand geteilt
- `18674b7a4` dc-kompakt-1b: Haus-Check-Stempel liest `data-score`
- `b917db5e0` dc-kompakt-1c: Einbettung, Hinweis „Deal prüfen“ wieder sichtbar
- dieser Bericht

## Messgrenzen

- Das Browserfenster ließ sich nicht verkleinern; 1280 und 390 px über gleich-herkünftige iframes gemessen.
- Ohne neu gezeichnete Bilder (Fenster nicht im Vordergrund) bleiben CSS-Übergang und ResizeObserver stehen. Die Höhen
  oben sind deshalb mit abgeschaltetem Übergang bzw. nach einem Bildschirmfoto gemessen; mit Bildaufbau öffnet der Bereich
  und die Karte folgt (390 px: 737 → 1161).
- `prefers-reduced-motion` nur im Code geprüft.
- Der Stempel ragt bei den längeren Texten auf dem Desktop leicht über die Ringkante oben rechts (Bild 02), wie vorher bei
  „Freigabe erteilt“ in kleinerem Maß. Nicht geändert.

## Junker-Seite (E:\JunkerSolution\JunkerImmobilien_Homepage)

Nichts geändert. **Das Vorschaubild `assets/img/dp-karte-vorschau.webp` (eingebunden in index.html, kapitalanlage-neu.html,
kapitalanlageimmobilien.html, leistungen.html, projektentwicklung.html) zeigt noch die lange Karte und muss nach dem
Prod-Rollout neu aufgenommen werden** (Einbettung 520 px, zugeklappt, Höhe jetzt 450 statt 617 px).

## Bilder (nicht im Repo, `Dateien/Fehler/dc-kompakt-2026-12-04/`)

`01-haus-check-1280-selbst-zugeklappt.jpg`, `02-startseite-1280-ergebnis-53-solide.png`,
`03-startseite-1280-ergebnis-87-freigabe.png`, `04-haus-check-1280-ergebnis-62-solide.png`, `05-startseite-390-zugeklappt.png`,
`06-startseite-390-aufgeklappt.png`, `07-einbettung-520-358-zugeklappt.png`

## Nachtrag 04.12.2026 mittags · Prod und Junker live (dcprod-1)

- **Stempel-Fix** `3b19ae328` (dcprod-1, staging): am Desktop (ab 641 px) zweizeilig, höchstens 118 px, 10 px Schrift, rechts
  neben dem Ring. Gemessen auf Staging bei 700, 900, 1024, 1280 px: frei von Ring und Stufenwort, innerhalb der Karte
  (1280: Stempel x 1043 bis 1166, Ring bis 1032). 390 px unverändert im Fluss unter der Skala. Buster `dealcheck-glanz.css?v=dcprod-1`.
- **Prod:** dc-bilder-1 bis 1b samt Bericht und den zwölf webp unter `frontend/landing/assets/img/dc-bg/`, dc-kompakt-1 bis 1d und
  der Stempel-Fix per cherry-pick auf origin/main, **main `ad9a9d7f7`**. Prüfer grün: score-ketten (442), buster-ebenen,
  landing-schema (39), sitemap-lastmod (0 abweichend), vorschau (9, Gegenprobe 19/19). Prod: Haupt-DB gesichert
  (`/root/backups/haupt-20261204-1100-dcprod.sql.gz`, 7,4 MB, 124 Tabellen), kein Build lief, `git pull --ff-only`.
- **Nachgemessen auf dealpilot.immo:** 53 Punkte (150.000 € / 670 € / PLZ 12345) „Prüfen und verhandeln“ gold, 1280 und 390 ohne
  Überlappung. Aufklappen 1280: 666 → 1037 → 666 px, 390: 737 → 1149 px, `inert` offen false. haus-check.html: Selbst nutzen
  `efh-1` → nach 6,5 s `efh-2`, Vermieten `mfh-1`, zurück `efh-1`, Haus-Check zu/auf 532/952 px, 62 „Prüfen und verhandeln“.
  Einbettung zugeklappt: 520 px → 450 px (wie `melden()` rechnet), 358 px → 487 px.
- **Junker live:** Commits `adfc106`, `6de4b0b` (Datenschutzabschnitt „Deal-Check von DealPilot“, Vorschaubild vom Prod-Stand
  520 × 446), `dd00a41` (Journal). dev im Browser geprüft, `-Uebernehmen -Bestaetigt`, 10 Dateien lokal = dev = live (sha256).
  Live 1280: Karte lädt beim Scrollen ohne Klick von dealpilot.immo, `dp:hoehe` 561 → 512 → 450, Fokus bleibt auf BODY.
- **Datenschutz, gemessen statt angenommen:** Die Einbettung überträgt an app.dealpilot.immo nur PLZ und optional Ort, Baujahr,
  Wohnfläche, Objektart, Wohnungen, Modernisierungspunkte (`/market-stats/schnellcheck`), dazu `/market-rates/bauzins` und
  `/public/hauscheck/preis` ohne Parameter. **Kaufpreis und Miete gehen nicht raus** (der Vorschlag oben nannte den Kaufpreis,
  das war falsch). Keine DB-Zeile je Abfrage, Antwort 24 h im Arbeitsspeicher. Caddy protokolliert mit `ip_mask 16 32` nach
  stdout (Docker json-file ohne Rotation, Log beginnt am 03.12.). sessionStorage `dp_quelle`, `dp_dc_erw_*`, keine Cookies.

Offen: DealPilots Datenschutzerklärung verspricht für Server-Logs 30 Tage, auf Prod ist für den Caddy-Container keine
Log-Rotation eingestellt (kein `daemon.json`, LogConfig leer). Gekürzt sind die IPs schon beim Schreiben, eine feste
Löschfrist ist damit aber nicht technisch belegt. Für den Junker-Abschnitt offen: § 25 TDDDG zu `dp_quelle` (Anwalt).
