# Bericht chatgpt-1 · DealPilot-MCP-Server auch für ChatGPT (06.12.2026)

Marcel 06.12.2026: „können wir das auch mit OpenAI bzw. ChatGPT machen? kann man das kombinieren? dann setz es um“

**Ergebnis:** Ja, kombiniert. Ein Server (`/mcp`), dieselben 96 Werkzeuge, dieselbe Schwärzung, dieselben Rückfragen.
Auf Staging ausgerollt und mit einem simulierten ChatGPT-Client über die öffentliche Adresse nachgewiesen (44 Punkte grün).
**Nicht auf Prod.** Echt in ChatGPT verbinden muss Marcel (Anleitung: `Dateien/MCP/ANLEITUNG-CHATGPT.md`).

## Recherche (abgerufen 06.12.2026)

| Thema | Was OpenAI verlangt | Unser Server |
|---|---|---|
| Transport | Streamable HTTP oder SSE, öffentliches https mit `/mcp` | Streamable HTTP ohne Sitzung, JSON-Antworten, GET 405 (erlaubt) — passte schon |
| Registrierung | CIMD bevorzugt, DCR wird genutzt, wenn `registration_endpoint` da ist | DCR (RFC 7591), öffentliche Clients `none` — passte schon |
| Rückleitung | `https://chatgpt.com/connector/oauth/{callback_id}` ohne RFC 9207, `…/connector_platform_oauth_redirect` mit | jede https-Adresse erlaubt — passte, jetzt am Host als ChatGPT erkannt |
| PKCE | S256 Pflicht und in den Metadaten | ja — passte |
| resource | bei authorize UND token, gehört in den Token (aud) | authorize prüfte schon, **token prüft jetzt auch** (invalid_target) |
| Scopes | `scopes_supported` in den Ressourcen-Metadaten, OIDC-Scopes würden angefragt | nur `dealpilot`, kein OIDC — passt |
| Metadaten | RFC 9728 + RFC 8414, 401 mit `resource_metadata` | ja — passte |
| Annotationen | `readOnlyHint` wird beachtet, ohne Hinweis = Schreibaktion mit Rückfrage | alle 96 mit `readOnlyHint` (74 lesend, 22 schreibend) |
| Instruktionen | nur die ersten 512 Zeichen sind verlässlich | Kernregeln stehen vorn — geprüft |
| Ansichten | ChatGPT setzt den offenen Standard **MCP Apps** um: `text/html;profile=mcp-app`, `_meta.ui.resourceUri`, `ui/*`-Brücke. `text/html+skybridge` nicht nötig, `window.openai` nur optional, `openai/outputTemplate` Alias | alles schon da (seit v5970), Ansichten sprechen zusätzlich `window.openai`. **Neu:** `openai/widgetDomain` an jeder Ansicht. `ui.domain` bewusst NICHT, weil Claude es als eigene Sandbox-Herkunft deutet |
| CORS | ChatGPT ruft vom Server | `*` schon gesetzt, Vorabfrage von chatgpt.com 204 |

Quellen: [Authentication](https://developers.openai.com/apps-sdk/build/auth), [MCP Apps in ChatGPT](https://developers.openai.com/apps-sdk/mcp-apps-in-chatgpt), [Connect from ChatGPT](https://developers.openai.com/apps-sdk/deploy/connect-chatgpt), [Developer mode](https://developers.openai.com/api/docs/guides/developer-mode.md), [Hilfe: Developer mode and MCP apps](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt).

## Was ChatGPT anders macht

- **Tarife:** voller Umfang (auch schreiben) nur **Business, Enterprise, Edu**, dort legen Admins und Inhaber an. **Pro** nur lesen und abrufen. **Plus** in der aktuellen Hilfe nicht genannt (2025 hieß es Plus und Pro mit Developer Mode). Für Kunden heißt das: privat meist nur lesen und rechnen.
- **Nur im Web einrichten**, nicht in der App.
- **Doppelte Rückfrage** bei Schreibwerkzeugen (ChatGPT selbst plus unser Bestätigungstor). Gewollt.
- **Werkzeugliste:** nach einem Rollout im Plugin „Refresh“, dann neuer Chat.
- **Datenschutz:** OpenAI ist eigener Verantwortlicher (wie Anthropic bei Claude). Der AVV mit OpenAI (Telegram-Bot, Alexa) gilt nur für die API, nicht für ChatGPT.

## Umgesetzt (Commit `c4a2bc495`, Prüfer-Nachtrag siehe unten)

| Datei | Änderung |
|---|---|
| `backend/src/services/mcpZugang.js` | `anbieterAusRueckleitung()` (Host `chatgpt.com`, `chat.openai.com`, nicht der frei wählbare Name), `zugangsName()`: Verbindung heißt „ChatGPT · DealPilot“ |
| `backend/src/routes/mcpZugaenge.js` | Zustimmung für ChatGPT: Anbieter, Texte mit ChatGPT, Datenschutz mit OpenAI statt Anthropic. Claude und Alexa unverändert |
| `backend/src/routes/mcpServer.js` | `resource` am Token-Endpunkt geprüft, Fehlertexte nennen Claude bzw. ChatGPT |
| `backend/src/services/mcpRpc.js` | `openai/widgetDomain` an jeder Ansicht in `resources/read` |
| `frontend/js/mcp-apps.js` (Buster `chatgpt-1`) | Einstellungen › Konto: Abschnitt „Mit ChatGPT verbinden“ mit Knopf „Anleitung für ChatGPT“. Im Verbinden-Fenster aufklappbarer Teil „So verbindest du ChatGPT“ (5 Schritte, Tarifhinweis, Datenschutz kurz). Häkchen je Verbindung nennt den richtigen Anbieter |
| `frontend/mcp-verbinden.html` | Hinweis ohne Anmeldevorgang nennt Claude und ChatGPT |
| `tools/mcp-chatgpt-pruefen.mjs` + `.live.cjs` | neuer Prüfer, A ohne DB (17), B `--live` Staging (27) |
| `Dateien/MCP/DATENSCHUTZ-ENTWURF.md` | Absatz ChatGPT (OpenAI Ireland), **Entwurf**, `datenschutz.html` nicht geändert |
| `Dateien/MCP/ANLEITUNG-CHATGPT.md` | Schritt-für-Schritt für Marcel |

## Nachweis

- `node tools/mcp-chatgpt-pruefen.mjs --live`: **sauber, 44 Punkte**. Der simulierte ChatGPT-Client: 401 mit `resource_metadata` → Metadaten → DCR mit `https://chatgpt.com/connector/oauth/<id>` → authorize mit PKCE, scope, resource (fremde resource: invalid_target) → Zustimmung über die echte API der Seite (erkennt ChatGPT, Texte ohne Claude/Anthropic, ohne „–“ und „;“) → zurück zu chatgpt.com mit code und state → Token mit resource (fremde: invalid_target) → initialize, `notifications/initialized` 202, tools/list (96, alle mit readOnlyHint, 12 mit Ansicht), resources/read (mcp-app, ui.csp, widgetDomain), `objekte_liste` und `hilfe_suchen` → Erneuern mit resource → Verbindung „ChatGPT · DealPilot“ in den Einstellungen → Trennen, danach 401. Testkonto abgeräumt.
- Alle 19 bestehenden MCP-Prüfer ohne DB: grün bis auf **zwei vorbestehende Rote**, auf `origin/staging` ohne diese Änderung genauso: `mcp-pipeline-pruefen` („sprung.js kennt zu=datei, Buster v6150“) und `mcp-quickcheck-pruefen` („quickcheck-app.html lädt qc-auswertung.js“).
- `mcp-pruefen.mjs --live` (Claude-Ablauf): 227 von 230 grün. Die drei Roten sind veraltete Erwartungen des Prüfers, nicht diese Änderung: „ohne Vorschau 403“ (seit mcp-frei-1 ist DealPilot für Claude für alle frei), „Instruktionen … DealPilot-Paket“ (Text heißt seit mcp-investor-1 „ab dem Paket“), „ohne HUB_MCP_SECRET kein hub_“ (Staging hat einen Hub). Der Prüfer gehört nachgezogen (eigener Punkt).
- `mcp-visuell-pruefen.mjs --live` 202/202, `buster-ebenen-pruefen` sauber, `vorschau-pruefen` sauber.
- Staging: Backend neu gebaut (`docker compose … up -d --build backend`), `mcp-apps.js?v=chatgpt-1` wird ausgeliefert.
- **Nicht im Browser nachgemessen:** im Chrome lief zur selben Zeit eine Messe-Studio-Aufnahme einer anderen Sitzung. Der neue Abschnitt in Einstellungen › Konto und das Fenster sind Abnahmepunkt.

## Abnahme für Marcel

1. In ChatGPT (Browser, Business/Enterprise/Edu für alles, Pro nur lesen) nach `ANLEITUNG-CHATGPT.md` die **Staging-Adresse** `https://app.staging.dealpilot.immo/mcp` verbinden.
2. Zustimmungsseite: steht dort „ChatGPT möchte sich …“ und unter Details OpenAI statt Anthropic?
3. Objekte, Score mit Ansicht, Quick-Check mit Ansicht, PDF. **Wichtigster Punkt: zeigt ChatGPT die Ansichten (Karten)?**
4. Einstellungen › Konto auf Staging: Abschnitt „Mit ChatGPT verbinden“, Verbindung „ChatGPT · …“, Trennen.
5. Datenschutz-Absatz im Entwurf abnehmen. Erst danach Prod-Rollout und `datenschutz.html` mit neuer Fassung.

## Offen

- Prod-Rollout nach Marcels Test.
- Registrierungsbremse 30 je Stunde und IP (`/oauth2/register`) und Token-Bremse 60 je Minute: ChatGPT registriert von wenigen OpenAI-Adressen aus für viele Nutzer. Bei vielen Kunden anheben (gilt für Claude genauso).
- Optional später: CIMD (`client_id_metadata_document_supported`) und RFC 9207 `iss` in jeder Rückleitung, dann nimmt ChatGPT die feste Rückleitung. Nicht nötig für den Start.
- Viele Werkzeugbeschreibungen und Hinweise sagen „Claude“ (z. B. „In Claude: nur mit naechster_aufruf …“). ChatGPT versteht sie, schöner wäre „im Chat“. Abtragen, wenn die Dateien ohnehin angefasst werden.
- `mcp-pruefen.mjs --live`: drei veraltete Erwartungen nachziehen.
