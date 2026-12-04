# laden-1 · Mandanten-Marke ohne Aufblitzen, HTML nie aus dem alten Cache, Marktpreisindikation automatisch

Stand 04.12.2026, nur Staging (116.203.214.11). Commits `ba9a38fe9` (laden-1), `b4b7cd4a9` (laden-1a). Caddy auf
Staging von Hand geändert (Caddyfile wird nie committet). Nicht auf Prod.

## A1 · Warum beim Neuladen das DealPilot-Design unter der Kanzlei-Optik lag

**Gemessen:**
- Die Marke aus dem Merker `dp_wl_cache` wendet `mandant-branding.js` an (`_fromCache`). Das Skript steht am Ende des
  body (`index.html` ~Z. 4819), läuft also erst, wenn alle Skripte davor geladen sind.
- Die Seite bleibt bis dahin nur über die Vorab-Sperre des Layouts verborgen (`data-dpl-vorab`, v3353), und die fällt
  spätestens nach **3 s** von selbst.
- DOMContentLoaded auf Staging: 1,9 s mit warmem Cache, **4,9 s** beim ersten Laden, **24,7 s** in einem Tab im
  Hintergrund. Liegt DOMContentLoaded über 3 s, fällt die Sperre, bevor die Marke da ist. Dann steht das
  Standard-Design mit DealPilot-Logo, bis `mandant-branding.js` läuft, und die Marke legt sich darüber.
- Kein Service Worker auf app.staging (`getRegistrations()` leer, keine Caches).

## A2 · Warum app.staging das alte Design lud

`curl -I` vor der Änderung, gleich auf Staging und Prod: `index.html`, `/`, `quickcheck-app.html` kamen **ohne
Cache-Control**, nur mit `ETag` und `Last-Modified`. Dann darf der Browser die Seite heuristisch eine Zeit lang
ungefragt aus dem Cache nehmen (10 % des Alters seit Last-Modified), mit den **alten Bustern** darin, also alte js/css.
Strg+Shift+R umgeht den Cache, deshalb kam dort das neue Design. Das passt zum Nebenbefund aus start-wahl-2
(`transferSize 0`, alte Buster). js/css: `max-age=300, must-revalidate`, Bilder `immutable`. Daran ändert sich nichts.

## Änderungen

**`frontend/index.html` Z. 41-55 (head, vor der Layout-Sperre):** kleines Inline-Skript. Nur wenn `ji_token` und
`dp_wl_cache` mit `whitelabel_enabled` da sind:
- `html[data-wl-wartet]` hält den body verborgen, bis die Marke steht, höchstens 3 s.
- `--gold`, `--gold-hi`, `--gold-lo`, `--obsidian` sofort aus dem Merker (vor dem ersten Bild).
- `html[data-wl-logo-wartet]` verbirgt die Logo-Flächen (DealPilot-Logo-Bilder, `.dpl-marke`, `.dpl-wm`,
  `.dp-wordmark`, `.hdr-brand` …), bis die Marke da ist. Rückfall: 2 s nach DOMContentLoaded, höchstens 30 s (laden-1a,
  vorher fest 12 s, gemessen reichte das bei 24,7 s nicht).
- `window.__dpWlFertig()` löst beides.
- Ohne Merker (kein Mandant): nichts gesetzt, DealPilot wie bisher.

**`frontend/js/mandant-branding.js` Z. 283-296, Aufruf nach `apply()` in `_fromCache`:** nach DOMContentLoaded einmal
`DealPilotWhitelabel.resweep()` (die Layout-Schiene `.dpl-marke` entsteht erst dort, der Beobachter tauscht sonst
erst nach 220 ms), dann im nächsten Frame `__dpWlFertig()`.

**Caddy (nur Staging, `/opt/dealpilot/Caddyfile`, Sicherung `Caddyfile.pre-laden-1`, in place geschrieben, Inode
270251 vorher und nachher gleich, `caddy validate` und `caddy reload`):** in BEIDEN `handle`-Blöcken (Landing und App),
direkt vor `file_server`:
```
        # laden-1 (04.12.2026) · HTML nie ohne Rueckfrage aus dem Cache: no-cache = jedes Mal per ETag pruefen (304, wenn gleich)
        @html not path *.js *.css *.png *.jpg *.jpeg *.svg *.woff *.woff2 *.ico *.webp *.gif *.mp4 *.webm *.mp3 *.json *.webmanifest *.pdf *.txt *.xml *.map
        header @html Cache-Control "no-cache"
```
`not path` statt `*.html`, weil die App unbekannte Pfade per `try_files` auf `/index.html` umschreibt (z. B.
`/hub/anmelden`), die Landing saubere Adressen ohne `.html` hat und `marktbericht-app/` auf `/` endet. Damit tragen
alle fünf Dokumente (index.html, quickcheck-app.html, marktbericht-app/index.html, messkabine.html, landing/index.html)
`no-cache`. Express liefert kein Frontend aus, es gibt keinen zweiten Ort.

**Nachgemessen (`curl -I` Staging):** `/`, `/index.html`, `/quickcheck-app.html`, `/messkabine.html`,
`/marktbericht-app/`, `/hub/anmelden`, Landing `/` und `/preise.html`: `Cache-Control: no-cache`. js mit Buster weiter
`public, max-age=300, must-revalidate`, png weiter `immutable`. Mit `If-None-Match` antwortet `/` mit **304** (kein
Neuladen der 115 KB, wenn unverändert).

### Prod-Schritt für Caddy (noch offen, nicht ausgeführt)

Das Caddyfile liegt nicht im Repo, `rollout-prod.ps1` nimmt es nicht mit. Auf 157.90.117.167:
1. `cd /opt/dealpilot && cp -p Caddyfile Caddyfile.pre-laden-1`
2. Die drei Zeilen oben in beide `handle { … file_server }`-Blöcke (Landing und App) vor `file_server` einfügen, **in
   place** (Editor oder `cat neu > Caddyfile`, nicht `sed -i` und nicht `mv`: der Bind-Mount hängt am Inode).
   Vorher `diff` gegen die Staging-Datei, die beiden Dateien weichen sonst nur bei den Domains ab.
3. `docker exec dealpilot-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`, dann
   `… caddy reload …`.
4. `curl -I https://app.dealpilot.immo/` muss `Cache-Control: no-cache` zeigen, `…/js/…?v=…` weiter `max-age=300`.
   Auch die zweite Adresse app.dealpilot.junker-immobilien.io prüfen.

## A · Nachweis im Browser (Staging, Konto mit Test-Marke)

Auf Staging gibt es am angemeldeten Konto keine Mandanten-Marke. Gemessen mit einer erfundenen Marke im Merker
(„Testkanzlei“, #7B2D3B, SVG-Logo). `mandant-branding.js` räumt den Merker danach selbst weg (Abruf liefert keine
Marke), das Nachladen war per sessionStorage nur in diesem Tab ausgesetzt.

Bildfolge per requestAnimationFrame aus dem Elterndokument, App in einem iframe 1280 × 700:

| ms | body | DealPilot-Logo sichtbar | Partnerlogo sichtbar | Sperren |
|---:|---|---:|---:|---|
| 1.367 | verborgen | 0 | 0 | dpl-vorab, wl-wartet, wl-logo-wartet, `--gold` schon #7B2D3B |
| 3.912 | verborgen | 0 | 0 | Layout-Sperre fällt, **wl-wartet hält** |
| 4.807 | sichtbar | 0 | 1 | alle gelöst |

Ohne die neue Sperre wäre der body von 3,9 s bis 4,8 s ohne Marke sichtbar gewesen, das ist genau Marcels Bild. Im
Vordergrund-Tab: `dp-wl-fertig` bei 2.635 ms, first-contentful-paint bei 8.972 ms, also kein Bild vor der Marke.
Ohne Merker (normales Konto): kein Attribut gesetzt, Ablauf wie bisher.

## B · Marktpreisindikation automatisch abrufen

**Befund:** start-wahl-2 hat nur vorausgewählt. Abgerufen wurde nur mit „Abrufen“ (`_runSelected`). Der Weg
Start › Vermieten › Nur Quick-Check schickt die ausgelesenen Werte direkt als `qc-import-result` in den Quick-Check,
ohne „Abrufen“: die Kachel stand angehakt, die Indikation kam nie.

**Änderung `frontend/quickcheck-app.html`:**
- `_mpiAutoPruefen` / `_mpiAutoLos` (Z. ~6926-6985): Einstellung `dp_qc_mpi_auto` an, Kachel laut Einstellung
  vorausgewählt (`_mpiVorwahl.aktiv`, Rest ≥ 1 aus `/ai/credits`), Pflichtangaben da (PLZ fünfstellig oder Ort,
  Objektart, Wohnfläche, Kaufpreis) → 2,5 s nach der letzten Änderung `DealPilotMBQc.run()`.
- Ausgelöst aus `scheduleUpdate()` (also nach jedem Rechnen, auch nach dem Import) und nach der Vorauswahl (Werte
  können vor dem Kontingent da sein).
- Höchstens einmal je Vorgang: nach Erfolg `_qbAbgerufen.dpmb = true`, danach nichts mehr bis „Neuer Vorgang“.
  Derselbe Eingabestand, der fehlschlug, wird nicht erneut versucht. Läuft „Abrufen“ (`_qbLaeuft`, `_runSelected`
  jetzt mit `finally`) oder ein Import aus dessen Ablauf, wartet die Automatik, denn dort ist dpmb Teil des Ablaufs.
- Aufnahmen (`?drehbuch`, `?messe`, `?tour` im Elterndokument) rufen nicht automatisch ab.
- Hinweis in der Pille: „Marktpreisindikation wird abgerufen (1 aus deinem Kontingent, noch N).“, danach
  „Marktpreisindikation abgerufen, laut Einstellungen automatisch (noch N im Kontingent). Das Ergebnis steht in der
  Marktspanne.“, bei Fehler der Grund und „Mit Abrufen erneut versuchen.“
- Einstellung aus oder Kontingent leer: nichts automatisch (unverändert aus start-wahl-2).
- Das Ergebnis schreibt `run()` wie beim Knopf nach `#_mb_state`. Der vorhandene Weg „Als Objekt speichern“ nimmt es mit.

**Nachgemessen (Staging, ein echter Abruf, Kontingent 13 → 12):** Quick-Check geöffnet (`quickcheck-app.html?v=laden-1`),
Kachel vorausgewählt. Dieselbe Nachricht wie der Import vom Start (`qc-import-result`, erfundene Angaben „Teststraße 1“,
32052, ETW 70 m², 150.000 €):
- 2,7 s: Hinweis „wird abgerufen (… noch 13)“, 1 Aufruf `/marktbericht/reports/from-dealpilot`
- 5,9 s: „abgerufen … (noch 12 im Kontingent)“, Marktspanne DealPilot Unten 124.000 € · Ø 138.000 € · Oben 161.000 €,
  `#_mb_state` 712 Zeichen, Knopf „Neuer Vorgang“
- **Doppelabruf:** danach Kaufpreis und Hausnummer geändert, 6 s gewartet: weiter 1 Aufruf, Kontingent am Server 12.

**Abnahmepunkte:** der Weg mit echtem PDF vom Start (Dateiwahl lässt sich nicht automatisieren, die Nachricht ist
dieselbe), „Als Objekt speichern“ mit dem automatisch abgerufenen Bericht (vorhandener Weg, nicht neu gebaut), Fall
„Kontingent leer“ nur aus dem Code.

## Buster

`mandant-branding.js` `laden-1`, `qc-bridge.js` `laden-1`, `IFRAME_SRC` `quickcheck-app.html?v=laden-1` (qcpm-Overlay
unberührt). Beide Dateien lädt nur `index.html`.

## Prüfer

buster-ebenen-pruefen SAUBER · vorschau-pruefen SAUBER (8 Funktionen, Gegenprobe 16/16) · score-ketten-pruefen alle
fünf Stellen gleich (216 Punkte) · gold-audit auf Staging RC=0, keine Datei gestiegen · Skriptblöcke von index.html (11)
und quickcheck-app.html (19) geparst, `node --check mandant-branding.js`.

## Bilder

Keine: die Bildschirmfotos des Prüf-Tabs liefen in eine Zeitüberschreitung des Browsers. Belegt ist alles über die
Messwerte oben.
