# start-verbinden-1 · Startseite „Verbinden und lernen“, DealPilot mit Claude verbinden, Verbindungen, Prozess-Atlas im DealPilot-Stil

Stand 04.12.2026, nur Staging (116.203.214.11, `git pull --ff-only`). Commits `49af04a98` (1), `d8562379f` (1a),
`198f254a1` (1b), `90e11112f` (1c). Nicht auf Prod.

Marcel 04.12.2026: „Wir müssen unseren Kunden die MCP-Verbindung zur Verfügung stellen … auf der Startseite den
Absprung machen … darunter solche Sachen wie Videothek, Verbindungen, Konnektoren … Prozess-Atlas. Hatten wir den
überarbeitet? Brauchen wir den? Können wir den im DealPilot-Stil darstellen?“

## 1 · Startseite: zweiter Bereich „Verbinden und lernen“

`frontend/js/startbereich.js`
- Hauptkacheln „Oder direkt“ wie bisher: Neues Objekt, Quick Boarding, Mein Bestand bzw. Alle Objekte, Partner-Cockpit
  (nur mit freiem Menüeintrag). Die Videothek ist von dort in den neuen Bereich gewandert.
- Neu darunter „Verbinden und lernen“ (Z. 117 `karte2`, Z. 126-131 Kacheln, Z. 146 Raster): kleinere Kacheln
  - **Videothek**: dealpilot.immo/videothek.html im eigenen Tab (wie bisher).
  - **Mit Claude verbinden** mit Marke „Vorschau“: ausgeblendet (`hidden`), erst sichtbar, wenn `DpVorschau.frei('mcp')`
    ja sagt und `DpMcpApps` geladen ist. Öffnet das Fenster aus Punkt 2.
  - **Verbindungen**: Fenster mit dem Stand je Integration (Z. 384 `verbindungen()`).
  - **Hilfe**: `showHelp()` (Themen, Prozess-Atlas, Pilot).
- Raster: bei 1280 vier in einer Reihe (je 238 × 87 px), bei 390 zwei Spalten (176 px), unter 360 eine. Kein Überlauf
  (`scrollWidth` = Breite in beiden Fällen).

**Fenster „Verbindungen“** im Look von „Was hast du vor?“ (Obsidian-Leiste, Goldkopf, helle Fläche, Klasse `dpsw-*`
wiederverwendet). Je Zeile Symbol, Name, Satz, Stand-Pille und ein Knopf. Gelesen wird nur, was die vorhandenen
Einstellungs-Karten selbst lesen (keine neue Route, nichts geschrieben, keine Zugangsdaten und keine Endziffern):

| Zeile | gelesen | Knopf führt nach |
|---|---|---|
| Claude (nur Vorschau `mcp`) | `GET /mcp-zugaenge` | Fenster „DealPilot mit Claude verbinden“ |
| Makler-Hub | `GET /hub/status` (`verbunden`, `paket.makler_hub`) | Hub-Seite (verknüpft oder im Paket), sonst Einstellungen › Paket |
| ViVi | `GET /vivi/verbindung` (403 = „Ab Investor“) | Einstellungen › Konto › `pk-vivi-host` |
| Telegram-Bot | `GET /telegram/status` | Einstellungen › Konto › `dp-telegram-host` |
| ImmoMetrica | `GET /immometrica/credentials` | Einstellungen › Konto › `anbieter-host` |
| API-Schlüssel | `GET /api-keys/` (403 = nicht im Paket) | Einstellungen › Konto › `dp-apikey-host` |

Die Sprungziele sind dieselben, die Claude im Werkzeug `integrationen_status` nennt (`services/mcp/integrationen.js`).
Gesprungen wird über `sprung.js` (`dp_sprung` + `DpSprung.ausfuehren()`), also mit dessen Warten und Hinscrollen.
Schließen nur per ×, Esc oder „Fertig“.

## 2 · Fenster „DealPilot mit Claude verbinden“

`frontend/js/mcp-apps.js`, `DpMcpApps.anleitung()` (Z. 207), nur mit `DpVorschau.frei('mcp')`, sonst öffnet sich nichts.
- Stand der Verbindung aus `/mcp-zugaenge`: „Verbunden, seit …, zuletzt genutzt …“ mit grünem Punkt oder „Noch nicht
  verbunden“. Link „Verwalten oder trennen“ springt nach Einstellungen › Konto › „Mit Claude verbunden“
  (`dp-mcp-host`), dort Trennen mit zwei Klicks wie bisher.
- Fünf Schritte nach `Dateien/MCP/ANLEITUNG.md`: Claude › Einstellungen › Connectors › Eigenen Connector hinzufügen ›
  Name DealPilot › Adresse › Verbinden › Häkchen und Zugriff erlauben. Adresse ist `location.origin + '/mcp'`
  (Staging `https://app.staging.dealpilot.immo/mcp`, Prod `https://app.dealpilot.immo/mcp`), Knopf „Adresse kopieren“.
- „Was Claude mit DealPilot kann“: die Aufzählung aus dem Hilfe-Thema `claude` (help.js), keine zweite Fassung.
- Datenschutz kurz (Platzhalter, Anthropic als Anbieter, kein Löschen, Ändern nur nach Ja), Link
  dealpilot.immo/datenschutz.html, „Mehr in der Hilfe“ öffnet das Thema `claude`.
- Abschnitt „Amazon Alexa · bald“, nur Text.
- Einstellungen › Konto › „Mit Claude verbunden“ hat zusätzlich den Knopf „Anleitung Schritt für Schritt“ (Z. 45, 57).
- Kein Claude-/Anthropic-Logo, nur das Wort.

**Gemessen:** 1280: Karte 680 × 726 px, Text scrollt im Rumpf. 390: Karte 372 × 742 px, 5 Schritte, 9 Punkte
„Was Claude kann“, kein Überlauf. Klick daneben: Fenster bleibt. Esc: zu.

## 3 · Prozess-Atlas: Befund und Empfehlung

**Wo er erscheint (gemessen im Code):** Hilfe-Fenster › Thema „Abläufe“ Banner „✈ Atlas öffnen“ (`help.js:1277`),
Verweise aus Hilfe-Abschnitten (`help.js:1441`) und der Pilot (F1, `pilot-tower.js:170/650`, liest
`DealPilotAtlas.stationen()`). In den Einstellungen steht er nicht selbst, der Reiter „Hilfe“ dort öffnet nur das
Hilfe-Fenster.

**Was er zeigt:** 11 Abläufe mit 73 Stationen (mit Vorschau `mcp` 12 / 81, dazu der Ablauf „DealPilot für Claude“),
Gesamtnetz nach Phasen, Netzplan je Ablauf mit Schritten, Eingaben, Ergebnissen, Gewichtungen, Datum-Spur, Beleg im Code
je Station, abspielbare Unterkarten (`frontend/atlas/*.html`) und Absprung in die App.

**Zuletzt angepasst:** ja, v5870 (`dbe282bba`, 03.12.2026) hat den Ablauf „DealPilot für Claude“ ergänzt. Die Optik
stammt aber unverändert von v2188/v2218 (Oktober), ganz dunkel.

**Empfehlung: behalten, nicht in die Hilfe auflösen.** Gründe: der Pilot und die Hilfe-Verweise springen in einzelne
Stationen (der Atlas ist deren Ziel), jede Station trägt einen Beleg, den `tools/prozess-atlas-pruefen.mjs` gegen den
Code prüft (er ist damit die einzige geprüfte Ablaufbeschreibung), und das Gesamtnetz zeigt Zusammenhänge, die eine
Textseite nicht zeigt. Was fehlt, ist ein sichtbarer Einstieg: Vorschlag (nicht gebaut, Produktentscheidung) die
Hilfe-Kachel der Startseite oder ein eigener Eintrag „Prozess-Atlas“ in der Hilfe-Seitenleiste.

**Optik umgestellt (atlas-stil-1, `prozess-atlas.js:686-770` `stilCss()`):** Obsidian-Leiste oben mit Goldkante,
darunter helle Fläche #FDFCFA, weiße Karten mit hellem Rand, aktive Station Goldrand mit hellem Goldton, Chips hell,
Panel weiß, Gesamtnetz (`prozess-atlas-gesamt.js`) mit denselben Farben. Gold nur über `var(--wl-…)`, kein hartes und
kein rgba-Gold neu. Eigener Stilblock mit `html #dp-atlas` davor, er schlägt beide alten Blöcke gleich welcher
Ladereihenfolge. Inhalte, Aufbau und Animationen unverändert. Die Unterkarten (`frontend/atlas/*.html`, iframe) bleiben
dunkel, sie sind eigene Dokumente.

**Nebenbefund behoben (1b, 1c):** Stationen, Spaltenköpfe, Schritte und Kanten waren bei `animation:none`
(Messkabine „Standbild“, Energiesparen) unsichtbar (opacity 0, stroke-dashoffset 1). Jetzt sichtbar von sich aus, die
Animation blendet nur ein (wie `ag-pop` im Gesamtnetz seit v2218a).

## 4 · Eigene Fehler, im Browser gefunden

- 1a: Stand der Claude-Verbindung brach bei 390 den grünen Punkt allein in eine Zeile (flex-wrap). Jetzt Raster.
- 1b: Fenster „Verbindungen“ ist bei 1280 × 757 im Rahmen 867 px hoch, mittig im Raster lag der Kopf mit × bei −54 px
  und war nicht erreichbar. Jetzt Flex mit `margin:auto` (Kopf bei 16 px, Fenster scrollt).
- 1b: Mein Stilblock nahm dem aktiven Ablauf-Reiter im Atlas die Runway (weiße Pille). Behoben.

## Prüfer

- vorschau-pruefen: SAUBER, 8 Funktionen, `startbereich.js` und `mcp-apps.js` treffen die Erkennung `mcp` und fragen
  `DpVorschau.frei('mcp')`. Zwei neue Gegenproben (je Datei ohne `DpVorschau.frei('mcp')` → rot), 18/18 rot.
- buster-ebenen-pruefen: SAUBER (Buster `start-verbinden-1a` startbereich und mcp-apps, `start-verbinden-1b`
  prozess-atlas, nur `index.html` lädt sie).
- gold-audit auf Staging (`/opt/dealpilot/frontend`): RC 0, keine der drei Dateien in der Liste.
- prozess-atlas-pruefen: unverändert 2 Altfehler (deal/d3 „Vorflug-Check“, zielbild/z6), 71/73 Belege.
- `node --check` aller drei Skripte.

## Gemessen im Browser (Staging, Marcel angemeldet, eigener Tab mit Messkabine, danach geschlossen)

- 390 (iPhone 14): Start mit vier kleinen Kacheln in 2 Spalten, Claude-Kachel sichtbar (mcp frei). Verbindungen: alle
  sechs Zeilen mit Stand (Claude verbunden, Hub verknüpft, ViVi verbunden, Telegram verbunden, ImmoMetrica Token
  hinterlegt, 3 aktive API-Schlüssel). „Verwalten“ bei Telegram: Fenster und Start zu, Einstellungen auf Konto,
  `dp-telegram-host` bei 47 px oben im Bild.
- 1280: alle Fenster, Atlas Gesamtnetz und „Deal bis gewonnen“ im neuen Stil.
- Nicht gemessen: ein Konto ohne Vorschau `mcp` im Browser (Claude-Kachel und -Zeile bleiben dort `hidden`, im Code
  und per vorschau-pruefen belegt). Abnahmepunkt.

## Bilder (`Dateien/Fehler/start-verbinden-2026-12-04/`)

- `start-390.jpg`, `start-1280.jpg`
- `verbindungen-390.png`, `verbindungen-1280.png`, `verbindungen-1280-vorher-fix-kopf-abgeschnitten.png`
- `claude-anleitung-390.png`, `claude-anleitung-390-vorher-fix.png`, `claude-anleitung-1280.png`
- `atlas-gesamt-390.png`, `atlas-gesamt-1280.png`, `atlas-deal-1280.png`, `atlas-deal-1280-vorher-fix-standbild.png`

## Offen

- Vorschau `mcp` ist auf Prod nur für Admin und Freigabeliste. Für alle Kunden: Admin › Vorschau oder Eintrag in
  `vorschau-funktionen.json` entfernen, dann erscheinen Kachel, Zeile und Fenster ohne weiteren Umbau.
- Alexa-Abschnitt nennt keinen Termin. Sobald der Skill freigegeben ist, Text und Anleitung nachziehen.
- Der Hilfe-Text „Elf Abläufe“ (Abschnitt Prozess-Atlas) bleibt wie in hilfe-2026-12-03.md vermerkt.
