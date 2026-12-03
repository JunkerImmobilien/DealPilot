# v5990 · DealPilot für Claude: Integrationen einrichten, Browser-Automatisierung, Zugangsdaten, Hilfe, Co-Pilot

Stand 03.12.2026. Abschnitte 9 bis 13 aus Marcels Auftrag zum Ausbau des Claude-Connectors. Staging, Prod nicht angefasst.

## 1 · Gemessen vorher

| Integration | wo eingerichtet | Zugangsdaten | Test, den es schon gab |
|---|---|---|---|
| Makler-Hub | im Hub „Mit DealPilot anmelden“ (OAuth mit PKCE, `routes/maklerHub.js`), Zustimmung in DealPilot `/hub/anmelden` | keine beim Nutzer, `hub_verbindungen` (nur Hash) | `mcpHub.stand()` (Werkzeugliste des Hubs, 404 = nicht verknüpft) |
| ViVi | Einstellungen › Konto, Karte ViVi (`js/vivi.js verbindungKarte`, Host `pk-vivi-host`) | Token, `providerCredentialsService` Anbieter `vivi` | `POST /vivi/verbindung/probe` → `viviDienst.probe()` (GET /accounts) |
| Telegram-Bot | Einstellungen › Konto (`js/telegram-panel.js`, `dp-telegram-host`) | eigener Bot-Token, Anbieter `telegram`, Einwilligung mit Fassung | `telegram_bots.webhook_gesetzt`, `letzter_fehler` |
| API-Schlüssel, Flow-Linien | Einstellungen › Konto (`js/apikeys.js`, `dp-apikey-host`) | Schlüssel nur einmal sichtbar, gespeichert als Hash | keiner nötig |
| ImmoMetrica | Einstellungen › Konto › Externe Anbieter (`js/provider-keys.js`, `anbieter-host`) | Token, Anbieter `immometrica` | keiner |
| Claude-Connector | Einstellungen › Konto › „Mit Claude verbunden“ (`js/mcp-apps.js`, `dp-mcp-host`) | OAuth, `mcp_zugaenge` | läuft gerade |
| Abo | Einstellungen › Paket | Stripe | `subscriptionService.getEffectivePlan` |

**Ergebnis für „sichere Zugangsdaten“:** jede Integration mit Token hat schon eine Eingabemaske in der App, alle speichern über `providerCredentialsService` verschlüsselt (`credentialVault`, AES-256-GCM). **Eine neue Maske war nicht nötig.** Der Absprung in die Einstellungen existierte (`js/sprung.js`, `?zu=einstellungen&tab=…`), konnte aber nicht auf eine Karte scrollen und kannte das Hilfe-Fenster nicht.

## 2 · Gebaut

| Teil | Stelle |
|---|---|
| Werkzeuge `integrationen_status`, `integration_einrichten`, `integration_trennen` | `backend/src/services/mcp/integrationen.js` Z. 273, 285, 335, Liste Z. 365 bis 385 |
| Prüfung je Integration (Makler-Hub, ViVi, Telegram, API und Flow, ImmoMetrica, Claude, Abo) | dieselbe Datei ab Z. 99, Schritte je Art `SCHRITTE` Z. 302 |
| Registrierung, eine Zeile | `backend/src/services/mcpWerkzeuge.js` Z. 747 |
| Annotations eigener Werkzeuge: `readOnlyHint` folgt der stufe (Vorgabe war fest `true`) | `mcpWerkzeuge.js` `liste()`. Nebenbei richtig gestellt: `quickcheck_uebernehmen`, `quickcheck_zuordnen` (mcp/weitere.js, v6000) trugen als Schreib-Werkzeuge `readOnlyHint: true` |
| Diese Verbindung im Kontext (`ctx.zugangId`) | `mcpWerkzeuge.js` `ctxAus` Z. 799 |
| Status und Einrichten auch ohne `mcp_lesen` (Konto nur mit Hub), Trennen nur mit `mcp_schreiben` | `backend/src/services/mcpRechte.js` Z. 23 |
| Resources `resources/list`, `resources/read` | `backend/src/services/mcp/ressourcen.js` (Liste Z. 105, Lesen Z. 111), `mcpRpc.js` Fälle `resources/list`, `resources/read` |
| Prompts `prompts/list`, `prompts/get` | `backend/src/services/mcp/prompts.js` (Z. 17, 71, 76), `mcpRpc.js` Fälle `prompts/list`, `prompts/get` |
| Capabilities `resources`, `prompts`, Instruktion Regel (12) | `mcpRpc.js` initialize, `ANLEITUNG` |
| FAQ der Landing für das Backend gespiegelt | `tools/frontend-konstanten.mjs` Abschnitt 6b → `generated/frontend-konstanten.json` `daten.landing_fragen` (27 Fragen, `--pruefen` im Deploy schlägt bei Änderung an) |
| Absprung: Kontoprüfung, Karte in den Einstellungen, Hilfe-Fenster | `frontend/js/sprung.js` (`konto`, `feld` in den Einstellungen, `zu=hilfe&thema&abschnitt`), Buster `index.html` `sprung.js?v=v5990` |
| `hilfe_suchen` geschärft | `backend/src/services/agentWerkzeuge.js` Z. 4585 (gilt auch für den Telegram-Bot) |
| `dealpilot_copilot` abgegrenzt | `mcpWerkzeuge.js` Eintrag `dealpilot_copilot` |
| Prüfer | `tools/mcp-integrationen-pruefen.mjs` (+ `.live.cjs`), `tools/mcp-pruefen.mjs` und `.live.cjs` lesen die Liste der immer freien Werkzeuge jetzt aus `mcpRechte.IMMER` |

### Regeln, die der Code durchsetzt

- **Kein Werkzeug nimmt Zugangsdaten an.** Die Schemas haben kein Feld wie token, passwort, secret, key, und `additionalProperties: false`. Der Prüfer prüft das an den echten Schemas.
- **Keine Ausgabe nennt ein Geheimnis.** Auch nicht die letzten vier Zeichen (`getMeta().hint` wird im Modul verworfen), keine Schlüsselpräfixe, keine Chat-Kennung, kein Bot-Name, keine Nutzer-ID. Nur „gesetzt“ bzw. „fehlt“ und Datum.
- **Links sind an das Konto gebunden:** `?zu=einstellungen&tab=account&feld=pk-vivi-host&konto=<12 Zeichen SHA-256 der Nutzer-ID>`. `sprung.js` rechnet dieselbe Kennung aus der Sitzung (`crypto.subtle`) und springt nur, wenn sie passt, sonst der Hinweis „Dieser Link gehört zu einem anderen DealPilot-Konto …“. Der Link trägt keine Berechtigung, ohne Anmeldung führt er zur Anmeldung und überlebt sie (sessionStorage).
- **Schreiben nur mit Rückfrage:** `integration_trennen` ohne `bestaetigt` setzt `ctx.bestaetigung`, `mcpWerkzeuge.aufrufen` gibt sie als `bestaetigungsfrage` an Claude, nichts geändert. Makler-Hub: `maklerHubService.trennenFuerNutzer` (Widerruf, wie in den Einstellungen, neu verbinden jederzeit). Telegram: nur `aktiv` umschalten (stilllegen, wieder einschalten). Telegram trennen (`DELETE /telegram/link`) löscht den Chatverlauf und bleibt deshalb in der App. ViVi-Token entfernen, API-Schlüssel widerrufen, Claude-Verbindung trennen: nur in der App. **Löschen gibt es nicht.**

## 3 · Ablauf „Richte mir den Makler-Hub ein“

1. Claude ruft `integration_einrichten` mit `art: "makler_hub"` (der Prompt `integration_einrichten` gibt das vor, ebenso die Beschreibung).
2. **Ohne Paket mit Makler-Hub** (`plan_features.makler_hub`): `stand: nicht_im_paket`, Link `?zu=einstellungen&tab=plan&konto=…` und die Preisseite. Ist die Anbindung auf dem Server nicht eingerichtet (`MAKLERHUB_CLIENT_*` fehlt): `nicht_eingerichtet`, Kontakt.
3. **Paket da, nicht verknüpft:** `stand: nicht_verbunden`, Schritt 1 erledigt, Schritt 2 offen: „Im Makler-Hub ‚Mit DealPilot anmelden‘ (Inhaberkonto) und in DealPilot zustimmen“, Link auf die Startseite des Hubs (Ursprung der ersten https-Rücksprungadresse aus `MAKLERHUB_REDIRECT_URIS`, sonst `https://makler-hub.junker-immobilien.io/`). Die Anmeldung und Zustimmung macht der Nutzer dort selbst (OAuth mit PKCE, DealPilot-Seite `/hub/anmelden`), nie im Chat.
4. Der Nutzer sagt „fertig“. Claude ruft `integration_einrichten` erneut: DealPilot sieht die Verknüpfung (`hub_verbindungen`) und **testet echt**: `mcpHub.stand(…, {frisch:true})` holt die Werkzeugliste beim Hub. `ok` → `stand: verbunden, fertig: true, test: ok, hub_werkzeuge_in_claude: n`, Hinweis, den Connector in Claude einmal neu zu laden, damit die `hub_`-Werkzeuge erscheinen. Hub meldet 404 → `fehlerhaft` mit „im Hub erneut verbinden“, Hub antwortet nicht → `fehlerhaft`, DealPilot-Werkzeuge gehen weiter.
5. `integrationen_status` zeigt danach den Makler-Hub `verbunden`.

Am echten Kern mit nachgebauter Welt nachgestellt (Prüfer Abschnitt A4, Schritte 1 bis 4). Live auf Staging nur Schritt 2 (Testkonto ohne Hub-Paket), weil eine echte Hub-Verknüpfung eine Anmeldung im Hub braucht und kein Server-Token sie ersetzen darf.

## 4 · Browser-Automatisierung (Abschnitt 10, nur Recherche)

**Ein Remote-MCP-Server wie DealPilot kann keinen Browser beim Nutzer steuern.** Er beantwortet JSON-RPC-Aufrufe auf dem Server. Das Werkzeug, das klickt, muss beim Client laufen: als Erweiterung im Browser oder als lokaler MCP-Server neben der Desktop-App. DealPilot liefert dafür nur Links und Anleitungen.

| Client | was geht | Quelle |
|---|---|---|
| Claude in Chrome (Erweiterung) | Claude liest, klickt und navigiert im echten Chrome des Nutzers mit dessen Anmeldungen, je Website mit Erlaubnis. Bezahlte Pläne, Teile noch Beta, nur Chrome, nicht mobil. Lässt sich mit Claude Desktop verbinden (Connector, je Unterhaltung einzuschalten). Team und Enterprise: Admin-Freigabe und Listen erlaubter Seiten. | [Get started with Claude in Chrome](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome), [Using Claude in Chrome safely](https://support.claude.com/en/articles/12012173-using-claude-in-chrome-safely), [claude.com/chrome](https://claude.com/chrome) |
| Claude Desktop mit lokalem Browser-MCP | z. B. Microsoft Playwright MCP (`npx @playwright/mcp@latest` in `claude_desktop_config.json`), läuft als Prozess auf dem Rechner und steuert dort einen Browser: Seiten öffnen, klicken, Formulare, Bildschirmfotos. | [Playwright MCP, Claude Desktop](https://playwright.dev/mcp/clients/claude-desktop), [Getting started MCP](https://playwright.dev/docs/getting-started-mcp) |
| Claude Cowork | eingebauter Browser (Vorgabe), alternativ Claude in Chrome | [Hilfe-Center, Claude in Chrome](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome) |
| ChatGPT (Agent bzw. Cloud-Browser) | virtueller Browser in der Cloud von OpenAI, nicht der Browser des Nutzers. Bei einer Anmeldung pausiert er und lässt den Nutzer übernehmen. Laut der neuesten Hilfeseite ist „ChatGPT agent“ durch ChatGPT Work und den Cloud-Browser ersetzt (ältere Fassungen beschreiben ihn noch, vor Nutzung prüfen). | [OpenAI Help 11752874](https://help.openai.com/en/articles/11752874-chatgpt-agent) |

**Was DealPilot dafür tut:** jede Antwort von `integration_einrichten` enthält die genaue Seite (`link`) und den Schritt als Text. Ein Client mit Browser kann den Link öffnen, die Anmeldung und Zustimmung tippt aber der Nutzer. Der Absprung landet direkt auf der Karte (`feld=pk-vivi-host` usw.).

**Warum APIs und OAuth vor Browser-Automatisierung:**
1. Zugangsdaten bleiben beim Nutzer und in der verschlüsselten Ablage. Ein klickender Agent müsste Passwörter oder Tokens sehen oder tippen, und alles, was er sieht, geht an den Modellanbieter.
2. OAuth mit PKCE ist widerrufbar und begrenzt (Bereich je Verbindung). Eine Browser-Sitzung des Agenten hat die volle Sitzung des Nutzers.
3. Seiten können versteckte Anweisungen enthalten (Prompt Injection), davor warnt Anthropic bei Claude in Chrome ausdrücklich.
4. Ein API-Aufruf ist prüfbar (`mcp_protokoll`, Prüfer), ein Klickweg bricht bei jeder Layoutänderung still.
5. Zustimmung und Zwei-Faktor sollen beim Menschen bleiben, das ist bei DealPilot (Zustimmungsseite mit Pflicht-Häkchen) und beim Hub gewollt.

## 5 · Hilfe als Resources (Abschnitt 12)

| URI | Inhalt | Link |
|---|---|---|
| `dealpilot://hilfe/<thema>` | jedes Thema des Hilfe-Fensters (19, davon 18 frei, „DealPilot für Claude“ nur mit Vorschau `mcp`, bei list UND read je Konto entschieden) | `?zu=hilfe&thema=<id>&konto=…` |
| `dealpilot://kennzahlen/<abschnitt>` | jede Erklärung aus „Kennzahlen verstehen“ einzeln (14: Rendite, DSCR, LTV, Cashflow, Score …) | `?zu=hilfe&thema=kennzahlen&abschnitt=<Überschrift>` |
| `dealpilot://kennzahlen/score-stufen` | fünf Stufen mit Grenzen aus `generated/rechenkerne/score-tiers.js` (85, 70, 50, 35) | Hilfe Kennzahlen |
| `dealpilot://fragen/website` | 27 sichtbare Fragen von `fragen.html` | `https://dealpilot.immo/fragen.html` |

Link je Ressource in `_meta["dealpilot/link"]` und als letzte Zeile des Textes. Gesperrtes oder Unbekanntes: `-32002 Resource not found`. `hilfe_suchen` sagt jetzt: bei Bedienfragen IMMER zuerst, nie Menüs aus dem Gedächtnis, Preise an `pakete_und_preise`, Verbinden an `integration_einrichten`.

## 6 · Prompts (Abschnitt 13)

`objekt_pruefen_und_anlegen` (schnellcheck, objekt_anlegen, was_waere_wenn), `steuerjahr_vorbereiten` (steuer_checkliste, steuer_je_jahr, belege_liste), `unterlagen_einlesen` (objekt_unterlagen, dokument_lesen, `unterlagen_hochladen` falls vorhanden), `mietspiegel_und_mietpotenzial` (`mietspiegel` falls vorhanden, sonst marktmiete, dazu potenzial_lesen), `integration_einrichten`, `portfolio_ueberblick` (portfolio_lesen, objekte_rangliste, cashflow_hebel_portfolio, portfolio_potenzial).

Werkzeuge anderer Stränge werden beim Abruf nachgesehen (`mcpWerkzeuge.finde`): gibt es sie, nennt der Prompt den Namen, sonst bleibt er neutral. Stand beim Commit: `mietspiegel` vorhanden (v5960), `unterlagen_hochladen` noch nicht im Stand (Dokumente-Strang v5980 arbeitet daran), der Prompt sagt dann „Hochladen in DealPilot im Objekt über ‚Unterlagen einlesen‘“. Der Prüfer stellt sicher, dass jeder in einem Prompt genannte Werkzeugname existiert.

`dealpilot_copilot`: nur auf ausdrücklichen Wunsch nach der App-KI, NICHT für Zahlen, Score, Steuer, Unterlagen, Hilfe, Einrichtung (dafür die direkten Werkzeuge mit Namen genannt, genauer und ohne Tageslimit).

## 7 · Nachweis

Staging ausgerollt: `8ae3e22b1` (Backend neu gebaut, keine Migration), `81aebf9e5` (v5990a, nur Frontend).

- `node tools/mcp-integrationen-pruefen.mjs` RC=0, 74 Punkte, dazu `--live` gegen Staging RC=0, **97 Punkte** (23 live): Testkonto über die echte OAuth-Anmeldung, Free sieht Status und Einrichten, nicht Trennen (beim Aufruf gesperrt), 7 Integrationen, ein erfundener ViVi-Token steht nur als „gesetzt“ da und wird echt bei ViVi getestet (abgelehnt → fehlerhaft, ohne Token in der Antwort), keine Chat-Kennung, keine Nutzer-ID, 7 Links mit Kontokennung, Telegram erst Rückfrage, dann stillgelegt, wieder eingeschaltet, 35 Hilfe-Ressourcen, `resources/read` dscr mit Link, 6 Prompts, `sprung.js` ausgeliefert. Abgeräumt: kein Testkonto, keine Zugangsdaten.
- Stand HEAD plus nur diese Änderungen in einem eigenen Arbeitsbaum geprüft (andere Stränge hatten im gemeinsamen Arbeitsbaum offene Änderungen an `mcpRpc.js` und `mcpWerkzeuge.js`, die nicht mitcommittet wurden): `mcp-pruefen` 149, `mcp-schwaerzen-pruefen` 69, `mcp-mietspiegel-pruefen` 21, `mcp-werkzeuge-pruefen` 58, `vorschau-pruefen` sauber, `buster-ebenen-pruefen` sauber.
- `node tools/mcp-pruefen.mjs --live` gegen Staging RC=0, 217 Punkte.
- Browser (Staging, angemeldetes Konto): Link mit fremder Kontokennung öffnet nichts. Mit passender Kennung öffnet `?zu=einstellungen&tab=account&feld=pk-vivi-host` den Reiter Konto, erst mittig gescrollt lag der Kopf der 2.341 px hohen ViVi-Karte 617 px über dem Rand (behoben in v5990a, jetzt 152 px unter dem Fensterrand). `?zu=hilfe&thema=kennzahlen&abschnitt=DSCR, …` öffnet das Hilfe-Fenster, DSCR-Abschnitt bei 198 px, markiert.

## 8 · Offen

1. Echte Makler-Hub-Verknüpfung über Claude einmal mit Marcels Konto durchgehen (Schritt 3 bis 5 brauchen eine echte Anmeldung im Hub, ein Prüfkonto darf sie nicht umgehen).
2. Prompts als Slash-Befehle in Claude: ob und wie Claude sie anzeigt, ist Sache des Clients, nicht nachgemessen.
3. `sprung.js` wartet bis zu 15 Sekunden auf eine Objektkarte, bevor es springt. Für ein Konto ohne Objekte öffnet sich der Link deshalb erst nach 15 Sekunden.
4. `hilfe_suchen` ist zugleich das Werkzeug des Telegram-Bots, die schärfere Beschreibung gilt auch dort (gewollt, Marcel kurz informieren).
5. Prod: nicht ausgerollt (Auftrag).
