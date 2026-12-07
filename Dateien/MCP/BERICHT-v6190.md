# v6190 · Kopf des Steckbriefs in Claude (Bild, Adresse, Ringe)

Stand 04.12.2026. Commit Staging `1f19e9492`, Prod (Cherry-pick auf `ad9a9d7f7`) `567eccd92`.

Befund Marcel (Prod-Connector, Claude Desktop): „Der Steckbrief wird nicht richtig visualisiert, oben mit Bild und so. Erst ab
‚01 Gesamtbewertung‘ ist es passend.“

## 1 · Messung (erst messen)

Nachgebauter Host in echtem Chrome: Sandbox-iframe (`allow-scripts allow-same-origin`), die Ansicht mit dem
`Content-Security-Policy`-Kopf, den der Host aus `_meta.ui.csp` baut (nur Inline, `data:`, `connectDomains` = eigener Ursprung,
`resourceDomains` leer), `ui/initialize` mit `hostContext.theme`, danach `ui/notifications/tool-result` mit `structuredContent` und
dem Titelbild in `_meta['dealpilot/foto']`. Daten: der Steckbrief aus dem Prüfer (Prüferweg 7, drei Ringe bzw. Bestand mit einem Ring)
und ein echter Steckbrief eines Demo-Objekts von Staging (nur lesend über `mcpRpc` `tools/call`, Titelbild 11 kB `data:`).

| Ansichtsbreite | Textspalte des Kopfes vorher | Kopfhöhe vorher |
|---|---|---|
| 1280 | 636 px | 221 px |
| 800 | 156 px | 434 px (Demo-Objekt 460 px) |
| **700** (Chat-Spalte in Claude) | **56 px** | **1.125 px** (Demo-Objekt 1.257 px) |
| 600 und 390 | sauber (die alte `@media (max-width:640px)` griff) | |

**Ursache:** Das Raster des Kopfes `minmax(0,250px) minmax(0,1fr) auto` gibt dem Bild seine 250 px und den drei Score-Ringen ihre
~345 px, bevor der Text etwas bekommt. Die einzige Stufe (`@media max-width:640px`) liegt unter der Breite, mit der Claude die Ansicht
im Chat zeigt. Bei rund 700 px blieben dem Text 56 px: Titel, Adresse, Objektart und Kaufpreis Wort für Wort bzw. Buchstabe für
Buchstabe untereinander, das Bild auf 1.125 px gestreckt. Ab Abschnitt 01 stimmt es, weil dort eigene Raster mit `auto-fit` greifen.
Bild vorher: `Dateien/MCP/v6190/vorher-700.png`, `echt-vorher-700.png`.

**Geprüft und ausgeschlossen:** keine CSP-Sperre (Foto als `data:`-URL lädt, `naturalWidth` 320 bzw. 240), keine Webfonts (Ansicht
lädt keine, Rückfall Systemschrift), kein Skriptfehler, SVG-Ringe ohne `var()` in Präsentationsattributen, dunkles Thema mit Kontrast
(Kopf immer Obsidian), keine Doppelung mit `dpzHtml` im Kopf (v6150 steht ab Abschnitt „Zusammensetzung“). Die Ansicht erwartet keine
CSS-Variablen des Hosts, sie liest aus `hostContext` nur `theme`.

## 2 · Änderung

`backend/src/services/mcp/ui/auswertung.html`
- Z. 79–83: Kopf in `.heroz` (`container-type:inline-size`), Raster mit `grid-template-areas` (bild, txt, ring).
- Z. 97–104: drei Stufen nach Breite der Ansicht statt des Fensters: nebeneinander ab 900 px (mit einem Ring ab 640 px), darunter
  Ringe in eigener Zeile unter Bild und Text, unter 520 px alles untereinander. Preis und Preis je m² brechen nur zwischen den Teilen.
- Z. 375–381 `heroKopf`: zählt die Ringe (Klasse `r1`), Preis in zwei Teilen (`ph`, `pz`). Die alte `.hero`-Zeile im `@media 640` ist raus.
- `appInfo.version` 6190.

`backend/src/services/mcp/visuell.js` Z. 26–27: neue Adressen `ui://dealpilot/auswertung-v6190.html` und `hochladen-v6190.html`
(neuer Inhalt, neuer Name). Der Alias aus ansicht-fix (`mcpRpc.js` `ansichtAlias`, nach Stamm) liefert für `auswertung-v6050c`,
`auswertung-v5970`, `hochladen-v6050c` die neue Fassung, im Prod-Container nachgemessen.

## 3 · Prüfer

`tools/mcp-visuell-pruefen.mjs`, neuer Block **K**: Kopf in echtem Chrome im Sandbox-Rahmen mit der CSP aus `_meta.ui.csp`, 1280/800/700/600/390,
hell und dunkel, mit drei Ringen und mit einem Ring (20 Fälle). Je Fall: keine CSP-Sperre (Ereignis und Konsole), kein Skriptfehler, Foto
sichtbar, Textspalte mindestens 240 px (bei schmaler Ansicht 45 %), Titel höchstens zwei Zeilen, Bild, Text und Ringe überlappen nicht,
Ringe im Kopf, kein waagrechter Überlauf, Kopf höchstens 620 px hoch. **Gegenproben:** ohne Container-Stufen bei 700 px → ROT („Text nur
66 px breit“), Fremd-Stylesheet → CSP-Sperre erkannt. Alias-Prüfung um `v6050c` erweitert. Ohne Chrome: `--ohne-browser`.

| Prüfer | Staging | main (Prod) |
|---|---|---|
| mcp-visuell | 128 grün, `--live` 155 grün | 128 grün |
| mcp-pruefen | 152 | 152 |
| mcp-werkzeuge | 83 | 83 |

## 4 · Bilder (`Dateien/MCP/v6190/`, nicht committet)

Vorher: `vorher-{1280,800,700,600}.png` (+ `-dunkel`), `echt-vorher-*.png` (Demo-Objekt Staging).
Nachher: `nachher-{1280,800,700,600,390}.png` und `-dunkel`, `nachher-bestand-*` (ein Ring), `echt-nachher-*` (Demo-Objekt).
Die 390er-Bilder „vorher“ sind wegen eines Fehlers im Hilfsrahmen (mobile Emulation, 980 px Layout) nicht aussagekräftig.

## 5 · Stand

- **Staging:** `1f19e9492` gepusht, `git pull` auf 116.203.214.11, Backend neu gebaut, im Container: neue Adresse, `resources/read`
  mit `heroz`, Alias `v6050c` → neue Fassung.
- **Prod:** Cherry-pick auf aktuelles `origin/main` (`ad9a9d7f7`, enthält v6150 mit `dpzHtml`) → `567eccd92`, kein anderer Build lief.
  Sicherung `/root/backups/haupt-20261204-1104-v6190.sql.gz` (7,4 MB wie die beiden davor, Kopf gelesen). Backend gebaut, `healthy`,
  im Container: `auswertung-v6190`, `hochladen-v6190`, Alias für `auswertung-v6050c`, `auswertung-v5970`, `hochladen-v6050c` liefert die
  neue Fassung, CSP `connectDomains` = `https://app.dealpilot.immo`.

## 6 · Hinweis für Marcel

Neuer Chat reicht meist: Claude holt die Ansicht beim nächsten Steckbrief neu. Hält Claude Desktop die alte Werkzeugliste
(`auswertung-v6050c`), fängt der Alias das ab und liefert trotzdem die neue Fassung. Sieht der Kopf danach noch schmal aus: Claude Desktop
einmal ganz beenden und neu starten (bzw. Connector unter Einstellungen › Connectors trennen und neu verbinden).

Am Rand gesehen, nicht geändert: `mcp/ui/pipeline.html:78` setzt `stroke="var(--rand)"` als SVG-Präsentationsattribut. Das greift
nicht zuverlässig (Spur des Rings dann schwarz bzw. unsichtbar); gehört in ein `style`-Attribut. Nicht Teil dieses Befunds.
