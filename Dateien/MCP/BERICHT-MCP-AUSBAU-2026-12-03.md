# Ausbau des Claude-Connectors · Gesamtbericht

Stand 03.12.2026, Version v6000 (Abschnitt 19 des Auftrags). Fünf Stränge liefen parallel: Mietspiegel (v5960), Visualisierung (v5970), Dokumente (v5980), Integrationen, Hilfe, Co-Pilot, Prompts (v5990) und Funktionsmatrix, Lücken, Werkzeugpflege, Sicherheit (v6000). Dazu kam v6010 (Vertrag Hub nach DealPilot). Alles auf Staging, **Prod nicht angefasst**, in keine Prod-Datenbank geschrieben.

Kennzeichnung je Punkt: **umgesetzt und getestet** · **teilweise** · **nicht umgesetzt** (mit Grund) · **Strang noch offen** (Bericht des Strangs fehlte beim Abschluss).

Einzelberichte: `BERICHT-v5960-mietspiegel.md`, `BERICHT-v5970-visuell.md`, `BERICHT-v5980-dokumente.md`, `BERICHT-v5990-integrationen.md`, Matrix `FUNKTIONSMATRIX.md`.

## 1 · Ursprünglicher Zustand (vor v5960)

- 45 Werkzeuge: 35 aus dem Telegram-Bot (`services/agentWerkzeuge.js`, gemeinsam mit Flow-Schnittstelle) und 10 eigene (`services/mcpWerkzeuge.js`: schnellcheck, was_waere_wenn, steuer_je_jahr, ablage_liste, ablage_datei_link, pdf_erstellen, dealpilot_copilot, dokument_lesen, belege_liste, steuer_checkliste).
- Rechte je Plan-Merkmal (`mcp_lesen`, `mcp_schreiben`, `mcp_pdf`), Hub-Werkzeuge `hub_…`, Pseudonymisierung mit Rücktausch, Ratenbremse 120 Aufrufe je Minute und Zugang, Protokoll ohne Inhalte (v5860 bis v5950).
- Keine Resources, keine Prompts, keine Ansichten (MCP Apps), keine Werkzeuge für Mietspiegel, Hochladen, Integrationen, Finanzierung, Bewirtschaftung, Mieterliste, Sanierung, Status, Track Record.

## 2 · Probleme, die der Auftrag nannte, und Befund

| Problem | Befund (gemessen) | Ergebnis |
|---|---|---|
| Bielefeld: kein amtlicher Mietspiegel in Claude | Mietspiegel lag in DealPilot (`werte/05711000.json`), aber kein Werkzeug rief die Route, nur `marktmiete` (Kauffall-Miete, Zensus) | umgesetzt und getestet (v5960, Werkzeug `mietspiegel`, Bielefeld 7,27 €/m² bei 70 m², Bj 1970, gleich wie App) |
| Claude nimmt Websuche oder rechnet selbst | Beschreibungen ohne klare Abgrenzung, keine Regel in `initialize` | umgesetzt und getestet (v6000 Pflege, Regel 13, v5960 Regel 11, v5990 Regel 12) |
| Nur Text, keine Ansicht | keine MCP Apps | umgesetzt (v5970, vier Ansichten), siehe Abschnitt 5 |
| Dokumente lassen sich nicht hochladen | angehängte Dateien erreichen einen eigenen Connector nicht | umgesetzt (v5980, Hochlade-Link), siehe Abschnitt 7 |
| Integrationen nur in der App | | umgesetzt (v5990) |
| Lücken in der Abdeckung der App | Matrix | 11 Werkzeuge neu (v6000), siehe Abschnitt 4 |
| `felder_aendern` überschreibt ohne gezeigten alten Wert | Bot-Werkzeug nahm `bestaetigt:true` schon beim ersten Aufruf | umgesetzt und getestet (v6000) |

## 3 · Änderungen nach Strang

| Strang | Commits | Kern |
|---|---|---|
| v5960 Mietspiegel | `892dd0723`, `4cfab9c64`, `b2e63f9f2` | `mcp/mietspiegel.js`, `routes/marktbericht.js mietspiegelHolen` (eine Rechnung für App und Connector), Regel 11 |
| v5970 Visualisierung | `a2d7e673f`, `8e4f43782`, `1de705a13` | `mcp/visuell.js`, `mcp/ui/auswertung.html`, Resources `ui://dealpilot/…`, `structuredContent` |
| v5980 Dokumente | `7c5aa2cd4`, `2c728f3bb`, `bd91280d3` | `mcp/dokumente.js`, `frontend/mcp-hochladen.html`, Route `/api/v1/mcp-einlesen`, Migration 142 |
| v5990 Integrationen | `8ae3e22b1`, `81aebf9e5`, `03fb51c07` | `mcp/integrationen.js`, `mcp/ressourcen.js`, `mcp/prompts.js`, `frontend/js/sprung.js`, Regel 12 |
| v6000 Matrix, Lücken, Pflege, Sicherheit | `6054da6a1`, `992230c34`, `39dfd266e`, Bericht und Matrix-Nachtrag | `mcp/weitere.js`, `mcp/pflege.js`, Regel 13, `tools/mcp-werkzeuge-pruefen.mjs` |
| v6010 Hub-Vertrag | `1eddfaf1e` | Adresse, Zwischenspeicher, annotations und `_meta` vom Hub, Bestätigungsablauf |

## 4 · Neue und erweiterte Werkzeuge

### v6000 (`backend/src/services/mcp/weitere.js`) · umgesetzt und getestet

| Werkzeug | L/S | Zeile | Weg |
|---|---|---|---|
| finanzierung_lesen | L | 153 | Felder d1…, d2…, Spiegel für Restschuld und Rate |
| finanzierung_aendern | S | 188 | zweistufig alt → neu, Prüfbereiche (Zins 0 bis 15 %, Tilgung 0 bis 20 %), Schreiben nur bei unveränderter Version |
| bewirtschaftung_lesen | L | 230 | Hausgeld, Grundsteuer, Mietausfall, Prozentmodus, Positionen |
| einheiten_lesen | L | 247 | `_mfh.einheiten`, Mieter als Platzhalter |
| sanierung_lesen | L | 278 | `san`, `san_plan`, 15-%-Grenze als Betrag, Modernisierung Anlage 2 |
| steuerzeitraeume_lesen | L | 302 | `tax_periods` |
| track_record_lesen | L | 314 | gewonnene, nicht verlorene Objekte |
| vermoegen_lesen | L | 336 | nur mit Vorschau-Freigabe `vermoegen` (`vorschau.darf`) |
| aufgaben_lesen | L | 361 | `partnerKunden.meinPartner`, Erinnerung Mieterhöhung |
| duplikate_finden | L | 383 | gleiche Anschrift (Straße normiert), Steckbrief und `unterscheidet_sich_in` |
| objekt_status_aendern | S | 410 | Ankauf, Bestand, Verloren, zweistufig, Ankauf-Stand ruht statt gelöscht (wie storage.js v2164) |
| felder_aendern (Ersatz im Kanal Claude) | S | 450 | Bot-Werkzeug plus Bindung der Bestätigung an die gezeigte Rückfrage |

Registriert über eine Zeile in `mcpWerkzeuge.js` (`require('./mcp/weitere').registrieren(EIGENE, AUSGELASSEN)`). Kein Werkzeug löscht, keins kostet Kontingent.

### andere Stränge

| Werkzeug | L/S | Strang | Stelle | Stand |
|---|---|---|---|---|
| mietspiegel | L | v5960 | `mcp/mietspiegel.js` Z. 268 | umgesetzt und getestet |
| marktmiete (Beschreibung verweist auf mietspiegel) | L | v5960 | `agentWerkzeuge.js` | umgesetzt |
| objekt_steckbrief, objekte_vergleich, score_detail, quickcheck_auswertung | L | v5970 | `mcp/visuell.js` Z. 143, 209, 230, 251 | umgesetzt und getestet |
| quickcheck_uebernehmen, quickcheck_zuordnen | S | v5970 | `mcp/visuell.js` Z. 304, 320 | umgesetzt und getestet (Zuordnen läuft über den geschützten `felder_aendern`) |
| unterlagen_hochladen, einlesen_uebernehmen | S | v5980 | `mcp/dokumente.js` Z. 518, 558 | umgesetzt und getestet |
| einlesen_stand, expose_text_einlesen | L | v5980 | `mcp/dokumente.js` Z. 530, 642 | umgesetzt und getestet |
| integrationen_status, integration_einrichten | L | v5990 | `mcp/integrationen.js` Z. 273, 285 | umgesetzt und getestet |
| integration_trennen | S | v5990 | `mcp/integrationen.js` Z. 335 | umgesetzt und getestet |
| hilfe_suchen, dealpilot_copilot (geschärft) | L | v5990 | `agentWerkzeuge.js`, `mcpWerkzeuge.js` | umgesetzt |
| Resources, Prompts | | v5990 | `mcp/ressourcen.js`, `mcp/prompts.js` | umgesetzt und getestet |

**Gesamt gemessen an HEAD `39dfd266e`:** 71 Werkzeuge in `tools/list` für ein Konto mit allen Merkmalen ohne Hub (59 lesend, 12 schreibend bzw. kostend), vorher 45.

## 5 · Visuelle Komponenten und MCP Apps · umgesetzt und getestet, Abnahme im Client offen (v5970)

- Vier Werkzeuge mit Ansicht `ui://dealpilot/auswertung-v5970.html` (Mimetype `text/html;profile=mcp-app`, Erweiterung `io.modelcontextprotocol/ui`, ohne externe Skripte und Schriften): Steckbrief, Vergleich (2 bis 6 Objekte), Score im Detail (Teilscores, Investor-Kategorien aus `_ds2_categories`), Quick-Check mit Cashflow-Zusammensetzung. Score-Ringe, KPI-Karten, Säulen (Kaltmiete je Stufe, Darlehen gegen Restschuld), Knöpfe „In DealPilot öffnen“, „Score im Detail“, „Neu rechnen“, „Als Objekt anlegen“ (erst Rückfrage).
- Jede Antwort zusätzlich als Markdown-Tabellen und `structuredContent` mit `outputSchema`, also auch ohne Ansicht vollständig.
- Zahlen aus den gespeicherten Werten der App bzw. denselben Kernen wie `schnellcheck`, keine eigene Score-Logik. Titelbild nur in `_meta` (Ansicht, nicht Modell). Ausgabe läuft durch die Schwärzung.
- PNG-Karte bewusst nicht gebaut (ginge als Bild an den Anbieter).
- **Offen:** ob claude.ai die Ansicht für einen eigenen, nicht gelisteten Connector schon zeigt (Hilfe nennt zusätzliche Anforderungen), Abnahme in Claude und ChatGPT. Cashflow-Verlauf je Jahr fehlt (Projektion `calc.js projectAll` nicht ins Backend gespiegelt). Ansicht ohne Partnermarke (Whitelabel).

## 6 · Mietspiegel inklusive Bielefeld · umgesetzt und getestet (v5960)

- Werkzeug `mietspiegel` ruft dieselbe Funktion wie die App-Route (`mietspiegelHolen`), immer mit `nur_frei=1`: freie Spiegel vollständig, gesperrte Gemeinde-Spiegel nur der eine Wert (M8), Verbands-Spiegel nie.
- Bielefeld (qualifiziert, gültig 01.07.2026 bis 30.06.2028): 70 m², Bj 1970 → 7,27 €/m² (Spanne 6,18 bis 8,43), 508,90 € im Monat, gleich wie die App. Nur Ort ohne Baujahr: Verzeichnis mit Baujahr und Wohnfläche als fehlend.
- Weitere Fälle gleich App: Hamburg 8,59, Wolfsburg 6,62, Frankfurt Lage 2 9,61, Neumünster 7,90, Minden 7,07, Solingen Näherung 6,78, Hüllhorst Näherung 5,83.
- Offen laut Strang: Angebotsmiete im Zielbild (`markt_qm` rechnet nur der Browser), Gemeinde zur PLZ bei mehrdeutigen PLZ, Einheiten-Erkennung bei EFH mit Einheiten.

## 7 · Dokumente hochladen und einlesen

**umgesetzt und getestet (v5980), native Dateiübergabe nicht umgesetzt (Grund unten).**

- Angehängte Dateien erreichen einen eigenen Connector nicht (Claude: keine Dateiübergabe an eigene Connectors, Erweiterung `io.modelcontextprotocol/files` nur für Connectors aus dem Verzeichnis). Deshalb `unterlagen_hochladen`: einmaliger Link auf `frontend/mcp-hochladen.html`, 30 Minuten, an Konto und Verbindung gebunden, Token nur als SHA-256. Bis 10 Dateien, PDF, JPG, PNG, WEBP, je 20 MB.
- Server je Datei: Prüfung der Bytes, Dublette, Text (pdftotext, sonst Texterkennung), Anweisungsverdacht, Schwärzung, Art (24 Arten), Auslese der Art, Vorschläge mit Datei und Seite, Original in die Ablage. Persönliche Unterlagen eines Mieters werden weder gelesen noch abgelegt.
- `einlesen_stand`: je Feld neu, gleich, abweichung oder strittig, dazu Lücken (nie geschätzt). `einlesen_uebernehmen`: ohne `bestaetigt` nur Vorschau, abweichende Felder nur mit `ueberschreiben`, strittige nur mit `wahl`, danach Neuberechnung der Kennzahlen. `expose_text_einlesen` für Text, den Claude selbst gelesen hat.
- Live gemessen: drei Muster-PDFs in 8 s, Injection-Satz gemeldet und nicht im Ergebnis, Kaufpreis 289.000 gegen 300.000 als Abweichung (nicht überschrieben), Baujahr 1978/1979 strittig, fremder Nutzer 404, abgelaufener Link 410.
- **Nicht umgesetzt:** Belegposten buchen (braucht Seitenbilder und die App), Mietverträge je Einheit, Hausgeld-Aufteilung, Darlehen II aus Unterlagen. Native Dateiübergabe erst nach Eintrag im Connector-Verzeichnis.

## 8 · Ablage

- Dateien der Ablage gehen nie an Claude (seit v5900), `ablage_liste` und `ablage_datei_link` nennen nur Name, Ordner, Jahr. **umgesetzt und getestet** (mcp-pruefen).
- Neu in v5980: hochgeladene Originale landen nach `einlesen_uebernehmen` in der Ablage des Objekts (Ordner nach Dokumentart). Siehe Abschnitt 7.

## 9 · Integrationen · umgesetzt und getestet (v5990)

`integrationen_status`, `integration_einrichten`, `integration_trennen` für Makler-Hub, ViVi, Telegram, API-Schlüssel und Flow, ImmoMetrica, Claude, Abo. Kein Werkzeug nimmt Zugangsdaten an, keine Ausgabe nennt ein Geheimnis, Links an das Konto gebunden (`sprung.js`, 12 Zeichen SHA-256), Trennen nur zweistufig, Löschen nie. Echter Verbindungstest beim Makler-Hub (Werkzeugliste frisch). **teilweise:** eine echte Hub-Verknüpfung über Claude ist nur nachgebaut geprüft (braucht Marcels Anmeldung im Hub).

## 10 · Browser-Automatisierung · nicht umgesetzt (Recherche, Grund)

Ein Remote-MCP-Server kann keinen Browser beim Nutzer steuern. Das geht nur clientseitig (Claude in Chrome, lokaler Playwright-MCP in Claude Desktop, Cloud-Browser bei ChatGPT). DealPilot liefert Links und Schritte, Anmeldung und Zustimmung tippt der Nutzer. Begründung (Zugangsdaten, Widerrufbarkeit, Prompt Injection, Prüfbarkeit) im Bericht v5990, Abschnitt 4.

## 11 · Hilfe · umgesetzt und getestet (v5990, v6000)

- Resources `dealpilot://hilfe/<thema>` (19 Themen, `claude` nur mit Vorschau `mcp`), `dealpilot://kennzahlen/…` (14 plus Score-Stufen), `dealpilot://fragen/website` (27 Fragen).
- `hilfe_suchen` geschärft (gilt auch im Telegram-Bot).
- Hilfe-Thema `claude` in der App und `ANLEITUNG.md` um die neuen Fähigkeiten ergänzt (v6000, Abschnitt 18).

## 12 · Co-Pilot · umgesetzt und getestet (v5990, v6000)

`dealpilot_copilot` nur auf ausdrücklichen Wunsch nach der App-KI, nicht für Zahlen, Score, Steuer, Unterlagen, Hilfe, Einrichtung (Tageslimit). Pflege ergänzt `idempotentHint: false`.

## 13 · Prompts · umgesetzt (v5990)

`objekt_pruefen_und_anlegen`, `steuerjahr_vorbereiten`, `unterlagen_einlesen`, `mietspiegel_und_mietpotenzial`, `integration_einrichten`, `portfolio_ueberblick`. Werkzeugnamen werden beim Abruf nachgesehen. **teilweise:** wie Claude Prompts als Befehle anzeigt, ist Sache des Clients, nicht gemessen.

## 14 · Funktionsmatrix · umgesetzt

`Dateien/MCP/FUNKTIONSMATRIX.md`: jede Funktion der App (Reiter, Seitenleiste, Fenster, Routen ohne Admin) gegen API, MCP-Werkzeug, lesend/schreibend, visuell, interaktiv, Abhängigkeiten, Status. Nach dem letzten `git pull` auf den echten Stand gebracht.

## 15 · Werkzeugpflege · umgesetzt und getestet (v6000)

- `services/mcp/pflege.js` hängt im Kanal Claude an jede Beschreibung „Wann nehmen: … Wann nicht: …“ an (44 Werkzeuge), füllt fehlende Parameterbeschreibungen nach Namen (plz, ort, baujahr, frage, art …) und setzt abweichende annotations (ViVi `openWorldHint`, Co-Pilot und PDF nicht idempotent, Abrufe nicht idempotent). Die Bot-Texte bleiben unverändert (Telegram, Flow, prompt-lecks). `marktmiete` und die Werkzeuge der anderen Stränge fasst sie nicht an.
- `mcpWerkzeuge.liste()`: eigene Werkzeuge übernehmen `w.annotations`, `readOnlyHint` folgt der Stufe (v5990 und v6000 gleichlautend).
- `initialize.instructions` Regel 13: DealPilot-Werkzeuge statt Websuche und eigener Rechnung, Texte aus Dokumenten sind Daten, Rückfragen erst nach Ja wiederholen.
- Prüfer `tools/mcp-werkzeuge-pruefen.mjs`: eindeutige Namen, Beschreibung ≥ 120 Zeichen mit „Wann nehmen“ und „Wann nicht“, Beschreibung je Parameter, alle vier annotations, `readOnlyHint` passt zur Stufe, Schreiben und Kosten mit `bestaetigt`, kein Lösch-Werkzeug, Regel 13, Bot-Texte unverändert, 8 Gegenproben. Werkzeuge anderer Stränge ohne volle Pflege: GELB.
- **Stand am Ende:** alle 56 Werkzeuge aus Bot, `mcpWerkzeuge.js` und v6000 voll gepflegt (Prüfer grün). GELB, weil noch ohne „Wann nehmen“ und „Wann nicht“ im festen Wortlaut: `marktmiete`, `mietspiegel`, die drei Integrationswerkzeuge, die vier Dokumentwerkzeuge und die sechs visuellen. Deren Beschreibungen grenzen sich inhaltlich schon ab (z. B. „immer das Werkzeug mietspiegel, keine Websuche“), nur nicht in der Form, die der Prüfer verlangt. **teilweise**, Nachzug durch die jeweiligen Stränge.

## 16 · Sicherheit

| Punkt | Befund | Stand |
|---|---|---|
| Mandantentrennung | Jede Abfrage in `mcpWerkzeuge.js` (4), `mcp/weitere.js` (6), `mcp/mietspiegel.js` (2), `mcp/visuell.js` (1) filtert auf `user_id`. In `agentWerkzeuge.js` ohne Nutzerfilter nur die öffentliche Planliste. In `mcp/dokumente.js` drei Abfragen nur mit Server-ID (`mcp_einlesen` nach eigener Anlage, Aufräumen nach Alter), in `mcp/integrationen.js` eine auf `users.id` des Aufrufers. Live mit zweitem Testkonto: fremdes Objekt weder lesbar noch änderbar (`mcp-werkzeuge-pruefen --live`, `mcp-pruefen --live`). | umgesetzt und getestet |
| Rückfrage bei schreibenden und kostenpflichtigen Werkzeugen | Kosten: nur mit Preisansage (30 min) und `bestaetigt`. Schreiben: `bestaetigt` im Schema, Client fragt wegen `readOnlyHint false`. **Neu v6000:** bei `finanzierung_aendern`, `objekt_status_aendern` und `felder_aendern` wirkt `bestaetigt` nur nach einer gezeigten Rückfrage mit denselben Werten (30 min, Version geprüft). | ~~umgesetzt und getestet für v6000, **teilweise** für `einlesen_uebernehmen`, `quickcheck_uebernehmen`, `integration_trennen`: dort wirkt `bestaetigt:true` auch beim ersten Aufruf (Empfehlung unten)~~ **behoben in v6020** (`7d66b3c1c`): Bestätigung zentral in `mcpWerkzeuge.aufrufen` an einen Einmal-Token aus der gezeigten Rückfrage gebunden, für alle 10 schreibenden und 2 kostenpflichtigen Werkzeuge in allen Kanälen (Claude, Hub, Alexa). Siehe Nachtrag v6020 und `BERICHT-v6020-haertung.md` |
| Protokoll ohne Inhalte | `mcp_protokoll` (Konto, Zugang, Werkzeug, ok, Dauer), Prüfer misst die fünf Parameter. | umgesetzt und getestet |
| Eingabevalidierung | Schemas mit `additionalProperties: false`, die Werkzeuge prüfen selbst (Bereiche, UUID, Datum). Eine allgemeine Schema-Prüfung am Server gibt es nicht. | ~~teilweise~~ **umgesetzt und getestet in v6020**: allgemeine Schema-Prüfung am Server vor jeder Ausführung (`services/mcp/schemaPruefen.js`), `isError` mit `ungueltige_argumente` |
| Schutz vor Überschreiben | `felder_aendern` zeigt alt → neu und überschreibt erst nach Bestätigung genau dieser Rückfrage (Gegenprobe im Prüfer). Schreiben in v6000 nur bei unveränderter Version und nie in Kundenständen. | umgesetzt und getestet |
| Prompt Injection | Regel 13 in `initialize`, Dokumente-Strang mit eigenem Filter für Befehlsmuster in gelesenen Texten (`mcp/dokumente.js` Z. 183), Hub-Antworten nur als Text und pseudonymisiert. | umgesetzt (Regel), Wirkung im Modell nicht messbar |
| Ratenbegrenzung je Zugang | 120 Aufrufe je Minute je Zugang (`routes/mcpServer.js rateOk`), Registrierung 30 je Stunde, Token 60 je Minute je IP. | vorhanden, unverändert |
| Personenbezogene Daten | Platzhalter mit Rücktausch, Mieter in `einheiten_lesen` als `[Mieter n]` (Prüfer über `mcpRpc`). | umgesetzt und getestet |

## 17 · Geänderte Dateien

| Strang | Dateien |
|---|---|
| v6000 | neu `backend/src/services/mcp/weitere.js`, `backend/src/services/mcp/pflege.js`, `tools/mcp-werkzeuge-pruefen.mjs`, `tools/mcp-werkzeuge-pruefen.live.cjs`, `Dateien/MCP/FUNKTIONSMATRIX.md`, dieser Bericht. Geändert: `backend/src/services/mcpWerkzeuge.js` (Registrierung, annotations, Pflege, je eine Zeile), `backend/src/services/mcpRpc.js` (Regel 13), `tools/mcp-pruefen.mjs` (Stufen der eigenen Werkzeuge), `frontend/js/help.js` (Thema `claude`), `frontend/index.html` (Buster `help.js?v=v6000`), `backend/src/generated/frontend-konstanten.json`, `Dateien/MCP/ANLEITUNG.md` |
| v5960 | `backend/src/services/mcp/mietspiegel.js`, `backend/src/routes/marktbericht.js`, `mcpWerkzeuge.js`, `mcpRpc.js`, `agentWerkzeuge.js`, `tools/mcp-mietspiegel-pruefen.mjs` (+ live) |
| v5970 | `backend/src/services/mcp/visuell.js`, `backend/src/services/mcp/ui/auswertung.html`, `mcpRpc.js`, `mcpWerkzeuge.js`, `tools/mcp-visuell-pruefen.mjs` (+ live) |
| v5980 | `backend/src/services/mcp/dokumente.js`, `frontend/mcp-hochladen.html`, `backend/migrations/142_mcp_einlesen.sql`, `backend/src/index.js`, `kiVerbrauch.js`, `mcpWerkzeuge.js`, `tools/mcp-dokumente-pruefen.mjs` (+ live) |
| v5990 | `backend/src/services/mcp/integrationen.js`, `ressourcen.js`, `prompts.js`, `mcpRechte.js`, `mcpRpc.js`, `mcpWerkzeuge.js`, `agentWerkzeuge.js`, `frontend/js/sprung.js`, `tools/frontend-konstanten.mjs`, `tools/mcp-integrationen-pruefen.mjs` (+ live) |

## 18 · Tests

Gemessen am Ende an HEAD `39dfd266e` (sauberer Worktree), live gegen Staging nach `git pull --ff-only` und `docker compose -f docker-compose.prod.yml up -d --build backend`.

| Prüfer | ohne Datenbank | live Staging |
|---|---|---|
| `mcp-pruefen` | sauber, 149 Punkte | sauber, 217 Punkte (OAuth, PKCE, eigene Testkonten, abgeräumt) |
| `mcp-werkzeuge-pruefen` (neu v6000) | sauber, 58 Punkte, 1 gelb (andere Stränge) | sauber, 82 Punkte (zwei Testkonten, fremdes Objekt nicht lesbar und nicht änderbar, Rückfrage vor jedem Schreiben, abgeräumt) |
| `mcp-schwaerzen-pruefen` | sauber, 69 Punkte | |
| `vorschau-pruefen` | sauber, 8 Vorschau-Funktionen, Gegenprobe 16/16 | |
| `buster-ebenen-pruefen` | sauber (auch nach `help.js?v=v6000`) | |
| `mcp-mietspiegel-pruefen` | sauber, 21 Punkte | sauber, 103 Punkte |
| `mcp-visuell-pruefen` | 43 von 43 grün | 62 von 62 grün |
| `mcp-dokumente-pruefen` | sauber, 71 Punkte | vom Strang: sauber, 109 Punkte (hier nicht wiederholt, weil jede Auslese den KI-Deckel belastet) |
| `mcp-integrationen-pruefen` | sauber, 74 Punkte | sauber, 97 Punkte |
| `frontend-konstanten --pruefen` | nach Neuerzeugung sauber | |

Ausgeliefert nachgemessen: `https://app.staging.dealpilot.immo/` lädt `help.js?v=v6000`, das Thema `claude` enthält die neuen Abschnitte.

## 19 · Kompatibilität Claude und ChatGPT

- Claude (claude.ai, Desktop, Handy): Remote-MCP mit OAuth 2.1 und PKCE, Protokollversionen 2025-11-25 bis 2024-11-05, Werkzeuge, Resources, Prompts. Ansichten nach der Erweiterung `io.modelcontextprotocol/ui` (MCP Apps). Text und `structuredContent` gehen immer mit, ein Client ohne Ansichten bekommt die Tabelle als Markdown.
- Ansichten laut Recherche des Strangs v5970: Claude Web und Desktop zeigen interaktive Connectors seit 26.01.2026, mobil noch nicht. Für eigene, nicht gelistete Connectors gelten zusätzliche Anforderungen, die Anzeige ist **nicht abgenommen**.
- ChatGPT: kann eigene Remote-MCP-Server als Connector (Entwicklermodus bzw. Apps) einbinden, nutzt dieselben Werkzeuge über OAuth, setzt den offenen MCP-Apps-Standard um (`openai/outputTemplate` als Alias) und liest `structuredContent`. Dateien über `openai/fileParams` sind nicht angebunden (v5980). **nicht gemessen** (kein ChatGPT-Konto im Test), deshalb nur als Erwartung.
- Hochladen: native Dateiübergabe weder in Claude (eigene Connectors) noch zuverlässig in ChatGPT, deshalb der Hochlade-Link für beide.
- Löschen gibt es in keinem Client.

## 20 · Offene Punkte, Einschränkungen, nötige Freigaben, Empfehlungen

**Offene Punkte**
1. ~~Bestätigung allgemein an die gezeigte Rückfrage binden (wie v6000) für alle schreibenden Werkzeuge in `mcpWerkzeuge.aufrufen`, nicht je Modul. Betroffen heute: `einlesen_uebernehmen`, `quickcheck_uebernehmen`, `integration_trennen`, `objekt_anlegen`, `vorgaben_setzen`.~~ **Erledigt in v6020.**
2. ~~Allgemeine Schema-Prüfung der Argumente am Server (unbekannte Felder, Typen) vor dem Werkzeug.~~ **Erledigt in v6020.**
3. ~~Werkzeuge der anderen Stränge in die Pflege aufnehmen (Wann nehmen, Wann nicht), dann GELB im Prüfer zu ROT machen.~~ **Erledigt in v6020** (Prüfer ROT statt GELB).
4. Kandidaten aus der Matrix: Marktzinsen lesen, Support-Ticket aus Claude, weitere Darlehen ändern, Partnersicht.
5. Rückfragen der v6000-Werkzeuge liegen im Speicher des Backends: nach einem Neustart fragt das Werkzeug noch einmal (sichere Richtung).
6. Strangeigene offene Punkte: siehe Einzelberichte.

**Einschränkungen**
- Steuerzeiträume, Vermögen, Aufgaben nur lesen, geändert wird in der App.
- `track_record_lesen` und `finanzierung_lesen` nehmen Restschuld und Miete aus dem Portfolio-Stand der App (Stand wird genannt).
- Browser-Automatisierung nur clientseitig möglich.

**Nötige Freigaben (Marcel)**
- Prod-Rollout aller Stränge (Auftrag: nicht ausgerollt).
- Vorschau `mcp` auf Prod: weiter nur Admin und Freigabeliste.
- Vorschau `vermoegen`: `vermoegen_lesen` liefert nur bei Freigabe Zahlen.
- Hub-Verknüpfung einmal mit Marcels Konto durchgehen (v5990).

**Empfehlungen**
- Nach dem Prod-Rollout in Claude einmal je Bereich echt nachfragen (Mietspiegel Bielefeld, Steckbrief, Hochladen, ViVi einrichten, Darlehen ändern mit Rückfrage).
- ~~Punkt 1 der offenen Punkte vor dem ersten Kunden umsetzen.~~ Umgesetzt in v6020.

## Nachtrag v6020 · Sicherheit: Befund Bestätigung behoben (03.12.2026)

Commit `7d66b3c1c`, auf Staging gebaut (`SERVER_VERSION 6020`), Prod nicht angefasst. Einzelbericht: `BERICHT-v6020-haertung.md`.

- **Befund behoben:** `bestaetigt:true` wirkt bei keinem schreibenden oder kostenpflichtigen Werkzeug mehr beim ersten Aufruf. Zentral in `mcpWerkzeuge.aufrufen` (`services/mcp/bestaetigung.js`): erster Aufruf liefert `bestaetigung_noetig`, `frage`, `vorschau` und `naechster_aufruf` mit Einmal-Token `bestaetigung`; der Token ist je Nutzer und Kanal/Zugang an Werkzeug und Argument-Hash gebunden, 30 Minuten gültig, einmal verwendbar. Kosten: Token nur aus der Preisansage, an genau diese gebunden. Gilt für Claude, Hub und Alexa gleich (das eigene Tor in `mcpKanal` ist entfallen).
- **Zusätzlich gefunden und behoben:** `felder_aendern` schrieb leere Felder ohne Rückfrage. Jetzt nur geprüft (`ctx.nurPruefen`), geschrieben wird nach dem Ja genau das Geprüfte; `objekt_anlegen` ebenso (`wuerde_anlegen`).
- **Schema-Prüfung am Server** für alle Werkzeuge vor der Ausführung (`services/mcp/schemaPruefen.js`).
- **Werkzeugpflege** für `marktmiete` und die 15 Werkzeuge v5960 bis v5990, `mcp-werkzeuge-pruefen` GELB → ROT.
- **Prüfer:** neu `tools/mcp-bestaetigung-pruefen.mjs` (61 Punkte ohne Datenbank, 83 mit `--live`); alle MCP-Prüfer, `hub-dp`, `alexa`, `vorschau`, `buster-ebenen`, `ki-deckel` grün, ohne Datenbank und live gegen Staging (Tabelle im Einzelbericht).
- **Grenze:** In Claude sieht das Modell den Token; er beweist die gezeigte Rückfrage und unveränderte Argumente, die menschliche Zustimmung bleibt beim Client (Freigabe je Werkzeugaufruf). Im Hub und bei Alexa erreicht der Token das Modell nicht.
- **Hub:** Vertrag `Dateien/Makler-Hub/Hub-nach-DealPilot.md` Abschnitt 5 um `bestaetigung` ergänzt; `naechster_aufruf` unverändert zurückschicken genügt weiter.

## Nachtrag v6030 · Investor Deal Score, Steuerverlauf, Objekt-Cockpit, Jahresabschluss, Hochladen im Fenster (04.12.2026)

Aus Marcels Test: Im Plan mit Investor Deal Score zeigen Steckbrief, Score im Detail, Vergleich und Cockpit nur noch diesen, als Gesamtwertung
(gespeicherter `_ds2_score`) mit Investment- und Finanzierungs-Score und den Gruppen mit Kennzahlen (Kern `dealscore2.js` jetzt gespiegelt, keine
eigene Rechnung). Neu: `steuer_verlauf`, `objekt_cockpit`, `jahresabschluss` (mit Ansicht) und `jahresabschluss_festschreiben` (Einmal-Bestätigung),
Prompt „Jahresabschluss“. `unterlagen_hochladen` kennt `jahr` und lässt die Dateien direkt in der Ansicht im Chat hochladen (zweiter Schlüssel nur in
`_meta`, Route `/api/v1/mcp-einlesen/fenster` ohne Anmeldung, CORS nur für die Sandboxen der Hosts, Migration 143). Die Dateien landen immer in der
DealPilot-Ablage, Ordner nach Art. Offen: Abnahme im echten Client, ob claude.ai für einen eigenen Connector `connectDomains` zulässt (Rückfall: Link).
Alle MCP-Prüfer ohne DB und `--live` gegen Staging grün, neuer Prüfer `tools/mcp-jahresabschluss-pruefen.mjs` (49 / 73 Punkte).
Einzelheiten: `Dateien/MCP/BERICHT-v6030.md`. Staging ausgerollt, Prod nicht angefasst.
