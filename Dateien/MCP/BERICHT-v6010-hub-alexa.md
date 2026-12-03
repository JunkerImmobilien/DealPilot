# Bericht v6010 · Hub-Assistent → DealPilot und Alexa-Skill

Stand 03.12.2026. Freigabe Marcel 03.12.2026: „ja mach das alles fertig“ (abgestimmt mit der Makler-Hub-Sitzung).
Staging ausgerollt, nicht auf Produktion.

## A · Hub → DealPilot

**Vertrag für die Hub-Sitzung:** `Dateien/Makler-Hub/Hub-nach-DealPilot.md` (Commit `1eddfaf1e`).

```
POST https://app.dealpilot.immo/api/v1/hub/mcp      (Staging: https://app.staging.dealpilot.immo/api/v1/hub/mcp)
X-DP-Zeit: <Unix-Sekunden>   X-DP-Signatur: hex(HMAC-SHA256(DP_HUB_SECRET, `${zeit}.${rohRumpf}`)), ±300 s
{ "dealpilotUserId": "<UUID>", "method": "tools/list" | "tools/call", "params": { "name", "arguments" } }
200 tools/list {tools}   ·   200 tools/call {content, isError, structuredContent}
503 ohne DP_HUB_SECRET · 401 Signatur · 400 kaputt · 404 ohne aktive Hub-Verknüpfung · 403 Konto/Vorschau · 429 (120/min)
```

- Liste, Rechte (Plan-Merkmale je Aufruf frisch) und Ausführung wie `/mcp`: `services/mcpKanal.js` `fuehreAus(k, method,
  params)`. Eigenes Modul statt Export aus `mcpRpc.js`, weil `mcpRpc.js` gerade von den parallelen Modul-Agenten geändert
  wurde. Es nutzt `mcpWerkzeuge.liste/finde/aufrufen`, `mcpRechte.darf`, `mcpHub`, `mcpSchwaerzen`, also keine zweite
  Werkzeugschicht.
- Keine `hub_`-Werkzeuge in dieser Richtung. `_meta` je Werkzeug: `stufe`, `kostet_kontingent`, `bestaetigung_noetig`,
  `unterlagen_inhalt`. Dazu `annotations` wie im Connector.
- Schreibend: der erste Aufruf liefert `bestaetigung_noetig`, `frage`, `vorschau` und `naechster_aufruf` (dieselben
  Argumente plus `bestaetigt:true`). Kostenpflichtig: zuerst die Preisansage (`marktbericht_preis` mit Stufe), deren
  Antwort `naechster_aufruf: marktbericht_abrufen {bestaetigt:true}` trägt. Die Preisansage liegt 30 Minuten im Speicher je
  Konto.
- Unterlagen-Inhalte (`dokument_lesen`, `belege_liste`, `objekt_unterlagen`) nur mit dem Schalter in Einstellungen ›
  Konto › „Hub-Assistent“ (`user_settings.hub_assistent.unterlagen_lesen`, Vorgabe aus), dann geschwärzt. Alle übrigen
  Ausgaben im Klartext.
- Protokoll `mcp_protokoll` ohne Inhalte, Werkzeug als `hub/<name>`. `zugang_id` ist dort eine Zahl, für den Hub deshalb
  leer.
- Vorschau-Funktion `mcp` gilt auch hier (403 `code: vorschau`).

## B · Alexa-Skill

- `POST /api/v1/alexa` (`routes/alexa.js`). Prüfung nach Amazon (`services/alexaSignatur.js`):
  - SignatureCertChainUrl: https, s3.amazonaws.com, Pfad `/echo.api/`, Port 443
  - Kette bis zu einer Wurzel aus `tls.rootCertificates`, Blatt gültig, SAN `echo-api.amazon.com`
  - `Signature-256` (SHA-256) über den rohen Rumpf
  - Zeitstempel ±150 s, dann die Skill-ID gegen `ALEXA_SKILL_ID`
  - Ohne `ALEXA_SKILL_ID` 503, jeder andere Fehler 400
- Account Linking über den vorhandenen OAuth-Server (`services/mcpZugang.js`). Es gibt einen festen vertraulichen
  Client aus `ALEXA_CLIENT_ID`, `ALEXA_CLIENT_SECRET` und `ALEXA_REDIRECT_URIS`:
  - Anmeldung per HTTP Basic oder im Rumpf
  - PKCE nur, wenn Alexa es schickt
  - Erneuerungs-Token 365 Tage, er bleibt beim Erneuern gültig (Amazon verlangt mindestens 180 Tage und kein vorzeitiges
    Widerrufen)
  - Öffentliche Claude-Clients sind davon unberührt.
- Zustimmungsseite (`frontend/mcp-verbinden.html`) mit Logo und Pflicht-Häkchen. Sie nennt „Amazon Alexa“ statt Claude
  und hat eigene Texte zu Datenschutz, Kontingent und Trennen. Die Anmeldung läuft jetzt im **selben Tab** mit Rücksprung
  (`dp_mcp_zurueck`, `js/mcp-apps.js`), weil Amazon im Account Linking keine Pop-ups erlaubt. Das gilt auch für Claude.
- Antwort (`services/alexaSkill.js`):
  - Die Frage geht an `agentLauf.laufen` (Schleife des Telegram-Bots). Diese hat jetzt die Optionen `werkzeugSatz` und
    `systemZusatz`, ohne sie läuft sie wie bisher.
  - Werkzeugsatz aus `mcpKanal` (Paket-Rechte) plus Hub-Werkzeuge über `mcpHub`, wenn das Konto verknüpft ist.
  - Das Modell kann nie selbst bestätigen, `bestaetigt` wird entfernt. Erst ein gesprochenes „ja“ (YesIntent oder „ja
    mach das“) führt den vorgemerkten Aufruf aus. Das gilt auch für schreibende Hub-Werkzeuge.
  - Sprechbar per SSML, maskiert, Einheiten ausgeschrieben, kein Markdown. Volltext und Links stehen auf der Karte in der
    Alexa-App. Die Sitzung bleibt offen.
  - Frist 6,5 s, danach „sag weiter“ (WeiterIntent).
  - Tageslimit über `copilotKontingent`, KI-Deckel über `kiVerbrauch` mit Endpunkt `alexa`. Es gibt keine neue
    OpenAI-Aufrufstelle, `ki-deckel-pruefen` bleibt grün.
- Interaktionsmodell: `Dateien/Alexa/interaktionsmodell-de-DE.json`
  - Invocation `deal pilot`: zwei Wörter, klein, ohne Artikel, nach den deutschen Regeln zulässig
  - `FrageIntent` mit `AMAZON.SearchQuery` und 38 Einleitungen, dazu `WeiterIntent`
  - Standard-Absichten Yes, No, Help, Stop, Cancel, NavigateHome, Fallback
- Anleitung für Marcel: `Dateien/Alexa/ANLEITUNG.md`.

## Gebaute Routen

| Route | Datei:Zeile |
|---|---|
| POST /api/v1/hub/mcp | `backend/src/routes/hubMcp.js:82` (Logik `bearbeiten` ab Z. 58) |
| POST /api/v1/alexa | `backend/src/routes/alexa.js:45` (Logik `bearbeiten` ab Z. 27) |
| Montage vor cors() und express.json() | `backend/src/index.js:52-53` |
| /oauth2/token Client-Anmeldung | `backend/src/routes/mcpServer.js` (Token-Route) |

Caddy: `handle /api/*` leitet beide Pfade schon ans Backend weiter (auf Staging gelesen, nicht geändert, keine Sicherung
nötig).

## Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `node tools/hub-dp-pruefen.mjs` | 51 grün. Signatur (gültig, falsch, 301 s alt, Zukunft, ohne Kopf, anderes Secret), 503 ohne `DP_HUB_SECRET` (auch wenn nur `HUB_MCP_SECRET` gesetzt ist), 401, 400, 404, 403, 429, Rechte Free, nur lesen, alles (dieselbe Liste wie /mcp ohne hub_), Bestätigung schreibend und kostenpflichtig, Unterlagen gesperrt, mit Schalter geschwärzt, sonst Klartext |
| `… --live=https://app.staging.dealpilot.immo` | 53 grün. Route über Caddy erreichbar, ohne Secret 503, GET 405 |
| `node tools/alexa-pruefen.mjs` | 58 grün. Siehe die Aufschlüsselung unter der Tabelle |
| `… --live=https://app.staging.dealpilot.immo` | 61 grün. POST ohne Signatur 503 (Staging ohne `ALEXA_SKILL_ID`), GET 405, Metadaten mit `client_secret_basic` |
| `mcp-pruefen` | RC 0, 149 Punkte |
| `ki-deckel-pruefen` | grün |
| `vorschau-pruefen` | sauber |
| `buster-ebenen-pruefen` | sauber |

`alexa-pruefen` prüft im Einzelnen:

- Zertifikatsadresse (9 Fälle)
- Signatur mit eigener Test-Wurzel, im Prozess mit openssl erzeugt und danach gelöscht: gültig, anderer Rumpf, ohne
  `Signature-256`, falscher SAN, fremde Wurzel, abgelaufen, 151 s und 140 s, nur SHA-1
- Route: 503, 400 Signatur, 400 Skill-ID, 200, LinkAccount-Karte
- Echte Schleife mit gestubbtem Modell: Antwort sprechbar, Werkzeuge nach Paket ohne `bestaetigt`
- Sprach-Ja und -Nein, Preisansage und Abruf, Hub-Werkzeuge erst nach Ja
- Tageslimit, KI-Deckel, Frist mit „weiter“
- OAuth des Alexa-Clients

**Live auf Staging im Container** (echte Datenbank, Test-Secret nur im Prozess, nicht in der .env), mit dem einzigen
dort verknüpften Konto:

- `tools/list`: 200, 71 Werkzeuge, 0 `hub_`
- fremde UUID: 404 `nicht_verknuepft`
- `objekte_liste`: 200, 51 Objekte im Klartext
- `objekt_anlegen` ohne Bestätigung: nicht ausgeführt, mit Frage
- `dokument_lesen`: gesperrt (dokumente)
- `marktbericht_abrufen {bestaetigt:true}` ohne Preisansage: nicht ausgeführt

Im Browser auf Staging: Einstellungen › Konto zeigt „Hub-Assistent“, `mcp-apps.js?v=v6010` geladen. Das Häkchen
speichert hin und zurück (`hub_assistent.unterlagen_lesen` true, dann false, Ausgangszustand wiederhergestellt).

Nicht live geprüft, weil echte Werte fehlen: eine echte Amazon-Anfrage und das Account Linking mit der Alexa-App. Das ist
der Abnahmepunkt nach Schritt 6 der Anleitung.

## Commits

- `1eddfaf1e` Vertrag Hub nach DealPilot
- `d077c54f7` Routen, Kanal, Alexa, Prüfer, Anleitung, Interaktionsmodell, Datenschutz-Entwurf
- Bericht und Feinschliff der Frage („Objekt anlegen“ groß) mit diesem Bericht

## Was Marcel tun muss

**Hub (A):**

1. Ein Secret mit mindestens 32 Zeichen festlegen.
2. Im Hub als `DP_HUB_SECRET` eintragen.
3. In `/opt/dealpilot/.env` ebenfalls als `DP_HUB_SECRET` eintragen.
4. `docker compose -f docker-compose.prod.yml up -d --force-recreate backend` ausführen.

Auf Produktion erst nach dem Rollout von v6010.

**Alexa (B):** Schritte 1 bis 8 in `Dateien/Alexa/ANLEITUNG.md`. Bei Amazon:

1. Entwicklerkonto anlegen.
2. Custom Skill auf Deutsch anlegen.
3. Das JSON-Modell hochladen und bauen.
4. Endpunkt `https://app.dealpilot.immo/api/v1/alexa` mit einem Zertifikat einer vertrauenswürdigen Stelle eintragen.
5. Account Linking mit Auth Code Grant einrichten:
   - Authorization URI `https://app.dealpilot.immo/oauth2/authorize`
   - Token URI `https://app.dealpilot.immo/oauth2/token`
   - eigene Client-ID und eigenes Secret, Schema HTTP Basic, Scope `dealpilot`

Danach in `/opt/dealpilot/.env` eintragen: `ALEXA_SKILL_ID`, `ALEXA_CLIENT_ID`, `ALEXA_CLIENT_SECRET`,
`ALEXA_REDIRECT_URIS` (die drei Redirect-URLs aus der Konsole), dann das Backend neu erzeugen. Für die
Zertifizierung muss der Datenschutz-Entwurf (`Dateien/MCP/DATENSCHUTZ-ENTWURF.md`, Absätze v6010) geprüft und
veröffentlicht sein.

## Offen und bewusst so

- Die Preisansage des Hub-Wegs und die Alexa-Sitzungen liegen im Speicher. Nach einem Neustart des Backends fragt der
  Nutzer die Preisansage neu ab, es wird nichts verbraucht.
- `AMAZON.SearchQuery` verlangt ein Einleitungswort, das Wort selbst kommt nicht an (in der Anleitung erklärt).
- Alexa hängt wie der Connector an der Vorschau `mcp`.

## Quellen

- Amazon, „Host a Custom Skill as a Web Service“ (Abschnitt Anfrage prüfen: Signature-256, Zertifikatsadresse, SAN,
  150 s, 400 bei Fehler): https://developer.amazon.com/en-US/docs/alexa/custom-skills/host-a-custom-skill-as-a-web-service.html
- Amazon, „Requirements for Account Linking“ (state, PKCE empfohlen, Token mindestens 1 h, Refresh mindestens 180 Tage,
  nicht vorzeitig widerrufen, Antwort in 4,5 s): https://developer.amazon.com/en-US/docs/alexa/account-linking/requirements-account-linking.html
- Amazon, „Configure Authorization Code Grant“: https://developer.amazon.com/en-US/docs/alexa/account-linking/configure-authorization-code-grant.html
- Amazon, „Choose the Invocation Name“ (Deutsch: zusammengesetzt aus zwei oder mehr Wörtern, klein, keine Startwörter):
  https://developer.amazon.com/en-US/docs/alexa/custom-skills/choose-the-invocation-name-for-a-custom-skill.html
