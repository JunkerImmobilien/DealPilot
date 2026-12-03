# v5970 · Claude-Connector visuell: Objektsteckbrief, Vergleich, Score im Detail, Quick-Check mit Gesamtauswertung

Stand 03.12.2026. Staging ausgerollt (Commits `a2d7e673f`, `8e4f43782`, Backend neu gebaut). Prod nicht angefasst.
Abschnitte 2 bis 5 aus Marcels Auftrag zum Ausbau des Connectors.

## Kompatibilität der Darstellung (Stand Dezember 2026)

| Baustein | Spezifikation | Claude (Web, Desktop) | ChatGPT (Apps SDK) | andere Clients |
|---|---|---|---|---|
| Text mit Markdown-Tabellen | MCP `content[type=text]` | wird gezeigt, Modell liest ihn | wird gezeigt | überall |
| `structuredContent` + `outputSchema` | MCP 2025-06-18 ff. | angenommen, Modell nutzt ihn | Pflichtteil der Apps, auch fürs Modell | je nach Client, sonst Text |
| MCP-App-Ansicht `ui://…`, Mimetype `text/html;profile=mcp-app`, Werkzeug `_meta.ui.resourceUri` | Erweiterung `io.modelcontextprotocol/ui`, Fassung 2026-01-26 | ja, „interaktive Connectors“ seit 26.01.2026 in Web und Desktop, mobil noch nicht | ja, ChatGPT setzt den offenen Standard um, `_meta["openai/outputTemplate"]` gilt als Alias | VS Code Copilot, M365 Copilot, Goose, Postman, MCPJam |
| Werkzeugaufruf aus der Ansicht (`tools/call` über postMessage) | ext-apps | ja (mit den Freigaben des Connectors) | ja (`tools/call`, Alias `window.openai.callTool`) | je nach Host |
| Link öffnen (`ui/open-link`), Folge-Nachricht (`ui/message`) | ext-apps | ja | `ui/message` ja, Links über die Domain-Angabe | je nach Host |
| Bild im Ergebnis (`ImageContent`) | MCP | Modell sieht es | Modell sieht es | je nach Client |

Quellen: [MCP Apps Überblick](https://modelcontextprotocol.io/docs/extensions/apps), [Spezifikation 2026-01-26](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx), [MCP Apps in ChatGPT](https://developers.openai.com/apps-sdk/mcp-apps-in-chatgpt), [Apps SDK Changelog](https://developers.openai.com/apps-sdk/changelog), [Interaktive Connectors in Claude](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude), [Ankündigung Claude](https://claude.com/blog/interactive-tools-in-claude).

**Nicht abgenommen:** ob claude.ai die Ansicht für einen *eigenen* (nicht im Verzeichnis gelisteten) Connector schon zeigt. Die Hilfe nennt für eigene interaktive Connectors zusätzliche Anforderungen. Fällt die Ansicht weg, bleiben Text und structuredContent, also dieselbe Auswertung als Tabellen. Abnahme: Connector in Claude neu verbinden und „Zeig mir den Steckbrief von …“ fragen.

## Gebaut

| Teil | Datei:Zeile |
|---|---|
| Modul, Werkzeuge, Schemas | `backend/src/services/mcp/visuell.js` (Liste Z. 348) |
| `objekt_steckbrief` {id} | `visuell.js:143` |
| `objekte_vergleich` {ids[2..6]} | `visuell.js:209` |
| `score_detail` {id} | `visuell.js:230`, Score-Block `scoreBlock` Z. 117, Investor-Kategorien `ds2Kategorien` Z. 100 |
| `quickcheck_auswertung` (Eingaben wie schnellcheck) | `visuell.js:251`, ruft `schnellcheck` selbst |
| `quickcheck_uebernehmen` (schreiben, bestaetigt) | `visuell.js:304`, läuft über `objekt_anlegen` samt Objektgrenze |
| `quickcheck_zuordnen` (schreiben, Rückfrage) | `visuell.js:320`, läuft über `felder_aendern` (belegte Felder werden gemeldet, nicht überschrieben) |
| outputSchema und `_meta.ui` an tools/list | `visuell.js:393` `listeErgaenzen` |
| Ressource `ui://dealpilot/auswertung-v5970.html` | `visuell.js:405`, `ressourceLesen` Z. 409 |
| Antwort: Markdown + JSON-Text, structuredContent, Titelbild nur in `_meta` | `visuell.js:487` `antwort`, Markdown Z. 437 |
| Ansicht (HTML, kein externes Skript, keine Fremdschrift) | `backend/src/services/mcp/ui/auswertung.html` (Score-Ring Z. 93, Säulen-SVG Z. 108, Steckbrief Z. 146, Vergleich Z. 174, Score Z. 187, Quick-Check Z. 197, Verbindung zum Host Z. 270) |
| Anbindung | `mcpWerkzeuge.js:886` (eine Zeile), `mcpRpc.js:16, 144, 147, 149, 217`, `initialize` mit `resources` und `extensions['io.modelcontextprotocol/ui']` |
| Prüfer | `tools/mcp-visuell-pruefen.mjs`, `tools/mcp-visuell-pruefen.live.cjs` |

### Woher jede Zahl kommt

- **Scores:** `_dealpilot_score`, `_ds2_score` mit dem Gate `_ds2_computed` (dieselbe Lesestelle wie `objekt_lesen`: `telegramDialogService.scoreLesen`), Stufe aus `score-tiers.js` über `rechenkerne.stufe`. Investor-Kategorien, Kennzahlen, Werte, Punkte und Gewichte aus `_ds2_categories` (beim Speichern von `DealScore2.compute` geschrieben), Namen wie im Tab Bewertung (`dealscore2-ui.js` catNames). Keine eigene Score-Logik.
- **Teilscores des DealPilot-Scores:** aus `flowBerechnung.ergebnisBauen` (derselbe Weg wie `schnellcheck` und `POST /objects/:id/berechnen`) mit dem Bewertungsprofil des Kontos. `kern_passt` sagt, ob die Zerlegung die gespeicherte Zahl trifft; sonst steht in der Ansicht, dass sie sich beim nächsten Speichern angleicht.
- **Kennzahlen:** gespeicherte `_kpis_*` (Quelle „App“), nur wo keine stehen die Kernrechnung (Quelle „Kern“). DSCR wie `objekt_lesen` (`_kpis_dscr`).
- **Miete:** Ist aus `nkm`/`ze`, Soll und Zielbild aus `_potenzial` (dieselben Daten wie `potenzial_lesen`), Vergleichsmiete `ds2_marktmiete` (Marktmiete des Investor Deal Scores).
- **Chancen und Risiken:** Stärken und Risiken der Pilot-Analyse über `pilot_analyse_lesen` (nicht, wenn sie nachweislich zu einem anderen Objekt gehört), dazu die Einschätzung der Quick-Check-Heuristik im Score.
- **Dokumente:** Anzahl je Ordner der Ablage und Zahl der ausgewerteten Unterlagen, keine Dateinamen.
- **Link:** `<App>/?zu=1&obj=<id>&reiter=objekt` bzw. `reiter=bewertung`, das Format von `frontend/js/sprung.js` (v3682).
- **Quick-Check:** `quickcheck_auswertung` ruft `schnellcheck` und ordnet dessen Ergebnis nur neu (Wirtschaftlichkeit, Rendite, Cashflow mit Zusammensetzung Miete, Bewirtschaftung, Kapitaldienst, Finanzierung, laufende Kosten, Teilscores, Ampel, Einschätzung, Empfehlung, Zielpreis, Annahmen inklusive Kaufnebenkosten).

## Was in welchem Client wie aussieht

- **Claude, ChatGPT mit Ansicht:** Karte im DealPilot-Design (Creme bzw. Obsidian je nach Thema des Hosts, Gold als Akzent, Space Grotesk, Inter und JetBrains Mono, wenn auf dem Gerät vorhanden, sonst Systemschrift), Score-Ringe wie in der App mit Stufe in Versalien, KPI-Karten, Säulen für Kaltmiete je Stufe und Darlehen gegen Restschuld am Ende der Zinsbindung, Quick-Check mit Cashflow-Zusammensetzung. Knöpfe: „In DealPilot öffnen“ (`ui/open-link`), „Score im Detail“ und „Steckbrief“ (`tools/call`), im Quick-Check „Neu rechnen“ mit geänderten Annahmen und „Als Objekt anlegen“ (erst Rückfrage mit den Feldern, dann „Ja, anlegen“ mit `bestaetigt:true`). Lässt der Host keinen Werkzeugaufruf zu, schickt die Ansicht stattdessen eine Nachricht in den Chat (`ui/message`).
- **Ohne Ansicht:** Markdown-Tabellen (Eckdaten, Kennzahlen, Scores, Teilscores, Kategorien mit Kennzahlen, Chancen, Risiken, Link) und das JSON.
- Bildschirmfotos der Ansicht (lokal gerendert, nachgebauter Host, erfundene Daten): `Dateien/MCP/v5970/steckbrief-1280.png`, `steckbrief-390.png`, `score-*.png`, `vergleich-*.png`, `quickcheck-*.png` (nicht committet).

## Datenschutz

Das Ergebnis läuft wie jedes Werkzeug durch `mcpSchwaerzen.struktur`; Text und structuredContent entstehen erst danach. Gemessen: ein Name und eine Telefonnummer in einem Risiko der Pilot-Analyse kommen als `[Name n]` und `[Telefon n]` an, im Text und im structuredContent. Das Titelbild (das kleine Vorschaubild `data._thumb`, höchstens 200 KB) steht nur in `_meta['dealpilot/foto']` des Ergebnisses: nach der Erweiterung bekommt das die Ansicht, nicht das Modell. Rechte über `mcpRechte` (Lesen `mcp_lesen`, Anlegen und Zuordnen `mcp_schreiben`).

Stufe `MCP_SCHWAERZEN=dokumente`: dort gehen Steckbrief und Score unverändert hinaus wie `objekt_lesen` und `pilot_analyse_lesen` auch (Gegenprobe: der Schwärzungspunkt des Prüfers wird dann rot).

## PNG-Karte

Bewusst weggelassen. Ein Bild der Steckbrief-Karte über den PDF-Dienst ginge als `ImageContent` an das Modell (Anbieter), und die Ansicht zeigt dieselbe Karte in Claude und ChatGPT ohne diesen Umweg. Der PDF-Weg (`pdf_erstellen`) bleibt für Ausdrucke.

## Nachweise

- `node tools/mcp-visuell-pruefen.mjs`: 43 Punkte grün (Liste, Schemas, Ansicht ohne externe Quellen, Steckbrief und Score gleich den gespeicherten Werten, Investor-Kategorien gleich `_ds2_categories`, Quick-Check gleich `schnellcheck` in elf Zahlen, Schwärzung, Foto nur in `_meta`, Anlegen ohne Bestätigung schreibt nichts, drei Gegenproben).
- `node tools/mcp-visuell-pruefen.mjs --live` gegen Staging: 62 Punkte grün, mit echter Anmeldung (OAuth, PKCE), eigenem Testkonto: Steckbrief gleich `objekt_lesen` (Score, Stufe, DSCR, Bruttorendite), `quickcheck_auswertung` gleich `schnellcheck`, Anlegen mit Bestätigung legt genau ein Objekt an, Zuordnen überschreibt keinen belegten Kaufpreis, Testkonto danach 0.
- `mcp-pruefen` (auch `--live`, 217 Punkte), `mcp-schwaerzen-pruefen` (69), `score-ketten-pruefen` (216) sauber.

## Offen

1. **Abnahme in Claude und ChatGPT** mit dem echten Connector (eigener Connector auf Staging): zeigt claude.ai die Ansicht, wirken die Knöpfe, passt die Höhe.
2. **Cashflow- und Tilgungsverlauf je Jahr:** im Backend gibt es keinen Kern für die Jahresprojektion (`calc.js projectAll` ist nicht gespiegelt). Die Ansicht zeigt deshalb Bestand, Mieterhöhung, Zielbild und Darlehen gegen Restschuld am Ende der Zinsbindung, beides gespeicherte Werte. Für eine Kurve je Jahr müsste die Projektion in die Spiegelung (`rechenkerne-spiegeln.mjs`).
3. **Gewichte der fünf Investor-Kategorien** stehen nicht am Objekt (nur die Gewichte je Kennzahl). Sie liegen im Bewertungsprofil des Browsers, `dealscore2.js` ist nicht gespiegelt. Angezeigt werden Kategorie-Punkte und Kennzahl-Gewichte.
4. **Quick-Check übernehmen:** die Bewirtschaftung in Prozent der Miete wird nicht übertragen (das Feld `_bwk_mode` ist kein Katalogfeld), nur Euro im Jahr als `nul_sonst`.
5. **Whitelabel:** die Ansicht trägt die DealPilot-Farben, keine Partnermarke.
6. Schriften: keine Webfonts (keine Fremd-CDN), die Ansicht nimmt die Systemschrift, wenn Space Grotesk und Inter fehlen.
