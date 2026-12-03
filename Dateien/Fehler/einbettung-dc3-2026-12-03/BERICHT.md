# einbettung-dc-3 · Deal-Check auf junker-immobilien.io kompakter (03.12.2026)

Auftrag Marcel (Sprachnachricht 03.12.2026): Karte auf junker-immobilien.io kompakter, mit den Reitern
„Objekt, Finanzierung, Optional“ wie auf dealpilot.immo, Grundfelder grob vorbelegt, „Deal prüfen“ oben,
am liebsten ohne vorheriges Klicken.

## Befund (gemessen 03.12.2026)

1. **`dealpilot.immo/dealcheck` gibt es nicht** (Seite „nicht gefunden“). Gemeint ist die Karte der Startseite
   `dealpilot.immo/#dealcheck`. Dort: Reiter Objekt, Finanzierung, Optional, Karte 934 px hoch.
2. **Die Reiter sind in der Einbettung schon da.** `dealcheck-einbettung.html` lädt dieselben Dateien
   (dp2-dealcheck.js, dealcheck-reiter.js). Auf Prod direkt und auf junker-immobilien.io nach dem Klick gemessen:
   Reiter `1 Objekt Pflicht · 2 Finanzierung · 3 Optional`, dazu oben „Zum Vermieten / Selbst nutzen“.
   Auch das Vorschaubild auf Marcels Seite (`assets/img/dp-karte-vorschau.webp`) zeigt sie.
   Vermutung zum Eindruck „keine Reiter“: die Karte war in der Einbettung **lang** (Rahmen 891 px, Reiter Objekt
   565 px mit Straße, Objektart, Baujahr, Fläche, Zustand, Hausgeld), die Reiter gehen darin unter.
   Eine andere Ursache (anderes Markup, fehlende CSS, eigene Klasse) gibt es nicht, `dk-einbettung` ändert nur
   Hintergrund und Abstände.
3. **„Erst auf die Karte drücken“ liegt auf Marcels Seite**, nicht bei DealPilot. `assets/site.js` auf
   junker-immobilien.io zeigt zuerst ein Bild der Karte und lädt den iframe erst beim ersten Klick
   (Kommentar dort: „Vorher geht keine Anfrage an DealPilot“). Erst danach kommen `dp:bereit`, `dp:fokus`, `dp:hoehe`.
   Ohne Änderung an Marcels Seite bleibt dieser Klick. Schnipsel unten.
4. **PLZ war leer.** Seit landing-reiter-2b ist die PLZ Pflicht und steht nicht als Wert im Feld. „Deal prüfen“
   ohne PLZ springt nur ins PLZ-Feld. Deshalb rechnete die Karte ohne Eintippen nichts.

## Änderungen (Commit 5e2e06c87, Nachtrag siehe unten)

- `frontend/landing/dealcheck-einbettung.js`
  - setzt `html.dp-dc-kompakt` (nur diese Seite).
  - **Musterwerte als echte Werte**, nur ohne Link-Vorbelegung (`#dealcheck&…`) und nur in leere Felder:
    PLZ 12345, Eigentumswohnung, Baujahr 1975, 75 m² (Kaufpreis 150.000 und Kaltmiete 950 sind die Startwerte der Karte).
    Selbst nutzen: PLZ 12345 (Kaufpreis, Fläche, Baujahr hat die Karte schon). Keine echte PLZ und keine Anschrift
    (Regel „Platzhalter nur Muster“).
  - **Hinweis oben** über den Reitern: „Beispiel ist eingetragen. Direkt prüfen oder eigene Zahlen eintragen.“ mit
    Knopf „Deal prüfen →“, der denselben Startknopf `#dkDreh` drückt. Mit Link-Vorbelegung: „Deine Werte sind eingetragen.“
  - `dp:fokus` setzt den Fokus wie bisher und **markiert den Musterwert**: Tippen ersetzt ihn, Enter prüft.
  - Höhe zusätzlich nach Tastatur (Reiterwechsel per Pfeiltaste) und `toggle` („Mehr anzeigen“) neu melden.
  - Verträge unverändert: `dp:hoehe`, `dp:bereit` (einmal), `dp:fokus` nur von der erlaubten Elternseite, nie an `'*'`.
- `frontend/landing/dealcheck-reiter.js`: nur mit `html.dp-dc-kompakt` trägt der Reiter Objekt die Grundfelder
  (PLZ neben Objektart, Kaufpreis und Kaltmiete, Baujahr und Wohnfläche). Straße, Zustand und Hausgeld stehen im
  Reiter Optional. Elemente werden verschoben, IDs bleiben, gerechnet wird mit denselben Kernen. Startseite und
  Haus-Check-Seite unverändert (nachgemessen auf Staging: Objekt dort weiter mit Straße bis Hausgeld).
- `frontend/landing/dealcheck-einbettung.html`: engere Abstände, kleinere Felder, Hinweise in den Reitern aus,
  Buster `einbettung-dc-3`. Nachtrag: Erklärsatz der Zusatzeinnahmen in der Einbettung aus (Reiter Optional war der
  höchste und bestimmte die Kartenhöhe).
- `frontend/landing/index.html`, `haus-check.html`: Buster `dealcheck-reiter.js?v=einbettung-dc-3`.
- `node tools/buster-ebenen-pruefen.mjs`: SAUBER, RC 0. `sitemap-lastmod.mjs`: 0 neu.

## Nachweis (Staging)

Testseite: iframe auf staging.dealpilot.immo (die auf Staging erlaubte Test-Elternseite), Breite 520 px
(Kartenspalte auf junker-immobilien.io) und 358 px (390 px minus 2 × 16 px Rand). Elternseite setzt die Höhe aus
`dp:hoehe` und schickt auf `dp:bereit` ein `dp:fokus`, genau wie `site.js` auf junker-immobilien.io.

| | Prod vorher (520 px) | Staging dc-3, 520 px | Staging dc-3, 358 px |
|---|---:|---:|---:|
| Rahmenhöhe Vorderseite | 891 px | 581 px, nach Nachtrag 3a 555 px | 639 px, nach 3a 604 px |
| Reiter da | ja | ja | ja |
| Vorbelegung | 150.000 / 950, PLZ leer | 12345, ETW, 150.000, 950, 1975, 75 m² | dieselbe |
| Ein Klick „Deal prüfen“ (oben) | springt ins PLZ-Feld | Score 87 „Sehr gut“, +226 € Cashflow | Score 87 „Sehr gut“ |
| Rahmen nach Ergebnis | | 745 px, keine innere Scrollleiste | 731 px, keine innere Scrollleiste |
| Fokus nach `dp:fokus` | | Kaufpreis, Wert markiert | Kaufpreis, Wert markiert |
| waagrechter Überlauf | | nein (scrollWidth 520) | nein (scrollWidth 358) |

- Reiterwechsel ändert die Höhe nicht (gleiche Reiterhöhe wie auf der Startseite), Höhe wird trotzdem neu gemessen.
- Selbst nutzen: PLZ 12345 vorbelegt, ein Klick ergibt Score 78 „Gut“. Mit der Muster-PLZ gibt es keine
  Vergleichsmiete, deshalb „ersparte Miete 0 €“. Das ist die Folge der Muster-PLZ, kein Rechenfehler.
- Link-Vorbelegung `#dealcheck&kp=180000&nkm=1050&plz=12345`: Musterwerte werden NICHT eingetragen, Ergebnis
  sofort (Score 80), Hinweis „Deine Werte sind eingetragen.“
- Startseite staging.dealpilot.immo/#dealcheck: unverändert, kein Hinweis oben, PLZ leer.

Bilder (nicht im Repo):
- `00-prod-junker-vorschaubild.jpg`, `00b-junker-vorschaubild-dp-karte-vorschau.webp`: Vorschaubild auf Marcels Seite
- `01-prod-junker-1280-nach-klick.jpg`: junker-immobilien.io nach dem Klick, Prod-Stand
- `02-staging-dc3-vorn-520-und-358.jpg`: neue Vorderseite, beide Breiten
- `03-staging-dc3-ergebnis-520-und-358.jpg`: Ergebnis nach einem Klick, beide Breiten

Messgrenze: Das Browserfenster ließ sich nicht auf 1280 bzw. 390 px verkleinern (Fenster blieb bei 1568 px).
Die Kartenspalte auf junker-immobilien.io ist auf dem Desktop fest 520 px breit, deshalb die Messung über
iframe-Breiten. Die Junker-Seite selbst bei 390 px ist nicht gemessen.

Ausrollen: `tools/deploy-staging.ps1` brach ab, weil im gemeinsamen Arbeitsverzeichnis fremde, nicht committete
Änderungen einer anderen Sitzung lagen (frontend/index.html, help.js, marktbericht/…). Nicht angefasst. Der
Server-Schritt des Skripts (Zweig staging prüfen, sauber prüfen, `git pull --ff-only`) lief von Hand, Serverstand =
lokaler Stand. Nur Landing-Dateien, kein Backend, kein Rebuild.

Nicht auf Prod. Prod bekommt es mit dem nächsten Rollout. Bis dahin zeigt junker-immobilien.io den alten Stand.

## Was Marcel auf junker-immobilien.io ändern müsste

1. **Ohne Klick laden.** In `assets/site.js` den Block „Deal-Check-Karte von DealPilot“ so ändern, dass `laden()`
   nicht erst auf Klick läuft, sondern sobald die Karte in die Nähe des Bildschirms kommt. Der Klick bleibt als Rückfall:

   ```js
   /* statt nur knopf.addEventListener('click'/'pointerdown', laden): */
   if ('IntersectionObserver' in window) {
     var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); laden(); } }, { rootMargin: '600px 0px' });
     io.observe(box);
   } else { laden(); }
   knopf.addEventListener('click', laden);
   knopf.addEventListener('pointerdown', laden);
   ```

   In `zeigen()` sollte `f.focus()` und das `dp:fokus` dann **nur nach einem Klick** laufen, sonst springt der Fokus
   beim Scrollen in die Karte (und auf dem Handy geht die Tastatur auf). Vorschlag: `var perKlick = false;` setzen,
   in den beiden Klick-Hörern `perKlick = true`, und in `zeigen()` bzw. beim `dp:bereit` das `dp:fokus` plus
   `f.focus()` nur bei `perKlick`.

   Datenschutz: Dann geht beim Scrollen eine Anfrage an dealpilot.immo, ohne Klick. Der Hinweis
   „Mit dem ersten Klick in die Karte wird sie von dealpilot.immo geladen. Vorher geht keine Anfrage dorthin.“
   (`small.dp-dc-hinw` in index.html) muss dann weg oder geändert werden, und die Datenschutzerklärung von
   junker-immobilien.io sollte die eingebettete Karte nennen. Das entscheidet Marcel.
2. **Vorschaubild erneuern** (falls es bleibt): `assets/img/dp-karte-vorschau.webp` zeigt die alte, lange Karte
   (520 × 887). Die neue Karte ist rund 520 × 580. Ein neues Bild der neuen Karte erst nach dem Prod-Rollout machen.
   Die Starthöhe des Rahmens (`f.style.height = knopf.offsetHeight`) passt sich danach über `dp:hoehe` selbst an.
3. Sonst nichts: `dp:hoehe`, `dp:bereit`, `dp:fokus` und die erlaubten Herkünfte sind unverändert.
