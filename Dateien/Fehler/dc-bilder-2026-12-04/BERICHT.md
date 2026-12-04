# dc-bilder-1 · Bildwechsel hinter der Deal-Check-Karte, Junker-Seite ohne Klick (04.12.2026)

Auftrag Marcel (04.12.2026): bei „Selbst nutzen“ ein Einfamilienhaus hinter der Karte, bei „Vermieten“ ein
Mehrfamilienhaus, leicht transparent, zwei bis drei Bilder je rund 5 s, langsam überblendet. Dasselbe in der
Einbettung auf junker-immobilien.io, und dort ohne vorheriges Klicken in den Rechner.

## Bilder (nur KI, keine Objektfotos)

| Datei (frontend/landing/assets/img/dc-bg/) | Modus | Herkunft | 1600 px | 800 px |
|---|---|---|---:|---:|
| efh-1 | Selbst nutzen | Higgsfield nano_banana_2, 2k, neu: modernes EFH, weißer Putz, Holz | 170 KB | 43 KB |
| efh-2 | Selbst nutzen | Higgsfield, neu: saniertes Haus der 1930er, Ziegeldach, Garten | 209 KB | 60 KB |
| efh-3 | Selbst nutzen | Higgsfield, neu: Flachdach, Klinker, Terrasse | 171 KB | 48 KB |
| mfh-1 | Vermieten | Higgsfield, aus der KI-Vorlage `Dateien/Häuser/hf_20260924_105849_*.png` modernisiert (Fassade, Fenster, Glasgeländer, ohne Auto, Tonnen, Klingelschild) | 128 KB | 34 KB |
| mfh-2 | Vermieten | `Dateien/Demos/landing-freundlich-2026-12-03/bilder/mfh-1.png` | 123 KB | 39 KB |
| mfh-3 | Vermieten | `…/landing-freundlich-2026-12-03/bilder/mfh-3.png` | 185 KB | 52 KB |

Credits: 4 Bilder × 2 = **8 Credits** (Schätzung vorab `estimate_image_cost` 2,0 je 2k-Bild; Budget 20).
`balance` und `models_explore` gaben nur einen Schemafehler zurück, der Kontostand ist deshalb nicht gemessen.
Rohbilder (PNG, nicht im Repo): `Dateien/Fehler/dc-bilder-2026-12-04/roh/`.

## Änderungen DealPilot

- `frontend/landing/dealcheck-bilder.js` (neu): Ebene `.dkb` mit sechs Bildern. Modus aus `#dealcheck.eg-an`
  (Selbst nutzen) bzw. ohne (Vermieten), MutationObserver blendet beim Reiterwechsel auf das andere Set.
  Bilder erst laden, wenn der Abschnitt 300 px vor dem Bild ist (IntersectionObserver), nächstes Bild vorladen,
  Wechsel alle 5 s plus 1,8 s Überblenden, nur solange sichtbar und Tab sichtbar. Bis 760 px die 800er Fassung.
  `prefers-reduced-motion`: ein Bild je Modus, kein Wechsel, kein Zoom, keine Überblendung.
  Einbettung: Ebene in `.dk-szene` genau über der sichtbaren Karte (`top`/`height` aus `.dk-karte` bzw.
  `.eg-karte`, ResizeObserver), Reiter und Seitengrund außerhalb bleiben durchsichtig.
- `frontend/landing/dealcheck-bilder.css` (neu): Bild 62 % deckend, Schleier links dunkler (Textspalte),
  Ränder oben/unten laufen in den Abschnittsgrund, am Handy senkrechter Schleier .66 bis .84. Leiser Ken Burns
  (4 % in 9 s). Einbettung: Bild 85 %, Kartenflächen nur mit geladenem Bild (`html.dkb-an`) durchscheinend
  (.84 bis .88), gedämpfte Beschriftungen dort `--d3-dim` .50 statt .40.
- Eingebunden: `frontend/landing/index.html:741`, `frontend/landing/haus-check.html:464`,
  `frontend/landing/dealcheck-einbettung.html:29` (CSS) und `:74` (Skript). Buster CSS `dc-bilder-1b`, JS `dc-bilder-1`.
- Keine Layoutverschiebung: Ebene ist `position:absolute`, `contain:strict`.

Commits: `123567e31` (dc-bilder-1), `cba969c8c` (1a, Schleier Handy), `0c578e9f0` (1b, Einbettung Kontrast).
Auf Staging per `git pull --ff-only` ausgerollt. **Nicht auf Prod.**

## Nachweis (Staging)

Prüfer: `buster-ebenen-pruefen` SAUBER RC 0, `landing-schema-pruefen` 39 Adressen sauber, `sitemap-lastmod --pruefen` 0 abweichend.

Bildwechsel (haus-check.html): Start Selbst nutzen `efh-1`, Reiter Vermieten → sofort `mfh-1`, nach 7,2 s `mfh-2`,
zurück auf Selbst nutzen → `efh-1`. Startseite: nur Vermieten (dort führt „Selbst nutzen“ auf haus-check.html).

Kontrast (WCAG, gerechnet aus den echten Bildpixeln unter jeder Textzeile, Bilddeckung, Schleier, Textfarbe mit Alpha,
schlechtester Punkt über alle sechs Bilder):

| Stelle | schlechtester Wert | Element |
|---|---:|---|
| haus-check.html, 1920 px, Textspalte | 4,77 | „Vier Angaben genügen“ (gedämpfter Absatz) |
| Startseite, 1920 px | 4,86 | „Kaufpreis, Miete und PLZ …“ |
| Startseite, 390 px (iframe 390 × 844) | 4,85 | derselbe Absatz |
| Einbettung 520 / 358 px, Karte vorn | 3,99 / 3,94 | „Pre-Flight“ (gedämpfte Kopfzeile) |

Überschriften, „Ergebnis sofort“ und die Punkteliste liegen darüber. In der Einbettung lag dieselbe gedämpfte
Beschriftung ohne Bild bei 3,24; mit Bild und hellerer Stufe liegt sie jetzt höher als vorher.
Eingabefelder haben eigenen deckenden Grund und sind nicht betroffen.

Einbettung (Testseite auf staging.dealpilot.immo, Rahmen 520 und 358 px, Elternseite setzt `dp:hoehe`):
- Höhe mit und ohne Bildebene gleich (520: 613/613, 358: 716/716 body), gemeldet 617 bzw. 720. **dp:hoehe unverändert.**
- „Deal prüfen“ oben ein Klick: Score 87 „Sehr gut“, Rahmen 746 px, keine innere Scrollleiste, kein waagrechter Überlauf.
- Selbst nutzen: Ebene folgt der Haus-Check-Karte (53/592 = Karte 53/592), Bild `efh-1`.

Messgrenzen: Das Browserfenster ließ sich wieder nicht verkleinern (1920 px innen), 390 px ist über einen gleich-
herkünftigen iframe gemessen. `prefers-reduced-motion` nur im Code geprüft, nicht im Browser emuliert.

Bilder: `01-haus-check-1568-selbst-efh.jpg`, `02-haus-check-1568-vermieten-mfh.jpg`, `03-startseite-390-vermieten.png`,
`04-einbettung-520-358-vorn.jpg`, `05-einbettung-520-ergebnis-358-selbst.jpg` (nicht im Repo).

## Junker-Seite (E:\JunkerSolution\JunkerImmobilien_Homepage)

Commit `adfc106` im Junker-Repo (Zweig main, **nicht gepusht, nicht ausgeliefert**).

- `assets/site.js:1992-2045` (Block „Deal-Check-Karte von DealPilot“): `laden()` startet per IntersectionObserver
  (`rootMargin: '600px 0px'`), ohne IntersectionObserver sofort. Klick/pointerdown auf das Vorschaubild bleibt Rückfall
  (`klick()` Z. 2006). `dp:fokus` und `f.focus()` nur mit `perKlick` (Z. 2026, 2031). Der Hinweis bleibt nach dem Laden stehen.
- `build.py:1049-1051`: Vorschaubild 520 × 613 (vorher 887), Hinweis „Der Rechner wird von DealPilot (dealpilot.immo) geladen.“
- `assets/img/dp-karte-vorschau.webp`: neue Karte, **Staging-Stand** (mit Bildwechsel, 520 × 613, 64 KB), gerendert wie
  `intern/dp-vorschau-bauen.py`, nur mit Staging-Adresse. Nach dem Prod-Rollout mit dem Original-Skript neu machen.
- `CLAUDE.md:716ff`: Abschnitt Deal-Check fortgeschrieben (lädt ohne Klick, Datenschutz offen).
- `python build.py`: alle Seiten neu gebaut (nur Buster von site.js, Vorschaubild und Hinweis; Karte steht auf 5 Seiten).

Lokal gemessen (python http.server, Fenster 889 px hoch): oben kein iframe, 800 px vor dem Bild kein iframe,
550 px davor iframe erzeugt (`laedt`, dann `geladen`), Fokus bleibt auf `BODY`, Scrollposition unverändert,
Rahmen startet mit 613 px. Lokal lädt der iframe Prod (`data-dp-quelle`), nur dev nimmt Staging.

### Deploy-Weg der Junker-Seite (nicht ausgeführt)

Laut `CLAUDE.md` dort, Abschnitt „Ausliefern“ (Server root@2.28.64.219, dev `/var/www/junker/dev`, live `/var/www/junker/live`):

1. `git push` im Junker-Repo (privat `JunkerImmobilien/JunkerImmobilien_Homepage`, main).
2. `.\server\paket-bauen.ps1` (alle Prüfstrecken, erzeugt `junker-live.tar.gz`).
3. `.\veroeffentlichen.ps1 -Nachricht "Deal-Check lädt ohne Klick"` → dev.junker-immobilien.io (dort lädt die Karte von Staging, mit Bildwechsel).
4. Auf dev im Browser ansehen, dann `.\veroeffentlichen.ps1 -Uebernehmen -Bestaetigt "<was geprüft wurde>"` → live.
5. Danach geänderte Dateien per sha256 gegen den Server.

Das Skript ist dokumentiert und braucht keine Passworteingabe. **Rückfrage an Marcel:** Soll ich es ausführen?
Erst sinnvoll **nach** der Datenschutzergänzung und nach dem DealPilot-Prod-Rollout (sonst lädt live die Prod-Karte ohne Bildwechsel).

### Datenschutzerklärung junker-immobilien.io (Marcel muss ergänzen)

Bisher stand dort nichts zu DealPilot, weil vor dem Klick keine Anfrage ging. Jetzt lädt der Browser die Karte beim
Scrollen. Textvorschlag (neuer Abschnitt, vom Anwalt mit dem nächsten Datenschutz-Paket prüfen lassen):

> **Deal-Check von DealPilot**
> Auf der Startseite und einigen Leistungsseiten binden wir den Deal-Check-Rechner von DealPilot ein. DealPilot ist eine
> Marke der Junker Solution, Marcel Junker, Hermannstr. 9, 32609 Hüllhorst, also desselben Verantwortlichen wie diese
> Website. Der Rechner wird von dealpilot.immo geladen, sobald Sie zu dem Abschnitt scrollen. Dabei baut Ihr Browser eine
> Verbindung zu den Servern von DealPilot auf (Hetzner Online GmbH, Standort Deutschland) und überträgt Ihre IP-Adresse,
> Datum und Uhrzeit, die aufgerufene Adresse und technische Angaben zu Ihrem Browser. Ihre Eingaben im Rechner werden in
> Ihrem Browser gerechnet. Für Zinsen, Marktdaten und Lageangaben werden Kaufpreis, Fläche und Postleitzahl an DealPilot
> übermittelt, nicht gespeichert und nicht mit Ihrer Person verknüpft. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO,
> unser berechtigtes Interesse an einem direkt nutzbaren Rechner. Klicken Sie auf „In DealPilot weiterrechnen“ oder
> registrieren Sie sich, gelten die Datenschutzhinweise von DealPilot (dealpilot.immo/datenschutz.html).

Vor dem Einsetzen prüfen: ob die Rechner-Anfragen (Zins, Schnellcheck) wirklich nichts speichern (Server-Protokolle von
DealPilot) und ob „einige Leistungsseiten“ stimmt (die Karte steht derzeit auf fünf Seiten).

## Rest

- DealPilot-Prod-Rollout macht der Hauptchat. Danach `intern/dp-vorschau-bauen.py` im Junker-Repo gegen Prod laufen lassen und das Vorschaubild ersetzen.
- Junker: push, dev, live nach Datenschutzergänzung (siehe oben).
