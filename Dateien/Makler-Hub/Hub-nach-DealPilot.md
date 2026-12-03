# Hub → DealPilot: der Hub-Assistent nutzt die DealPilot-Werkzeuge

Stand 03.12.2026 · v6010 · Vertrag zwischen DealPilot und dem Makler-Hub für die Richtung **Hub ruft DealPilot**
(der Hub-Assistent für Siri, Telegram und WhatsApp). Die Gegenrichtung (DealPilot ruft den Hub, Werkzeuge `hub_…` im
Claude-Connector) steht in `Dateien/MCP/BERICHT-v5900.md` und bleibt unverändert. Ändert eine Seite etwas an diesem
Vertrag, erst hier ändern.

## Kurzfassung

```
POST {DEALPILOT_HUB_MCP_URL}
Content-Type: application/json
X-DP-Zeit: <Unix-Sekunden>
X-DP-Signatur: hex(HMAC-SHA256(DP_HUB_SECRET, `${zeit}.${rohRumpf}`))

{ "dealpilotUserId": "<UUID des DealPilot-Kontos>", "method": "tools/list" | "tools/call", "params": { … } }
```

Dasselbe Format wie DealPilot → Hub, nur mit **eigenem Secret** `DP_HUB_SECRET` (nicht `HUB_MCP_SECRET`). Beide Seiten
tragen denselben Wert ein, mindestens 32 zufällige Zeichen. Signiert wird der **rohe Rumpf** genau so, wie er gesendet
wird (Byte für Byte), Zeitfenster ±300 Sekunden.

## 1. Adresse (Frage 1)

| Umgebung | Adresse |
|---|---|
| Produktion | `https://app.dealpilot.immo/api/v1/hub/mcp` |
| Staging | `https://app.staging.dealpilot.immo/api/v1/hub/mcp` |

Vorschlag übernommen: im Hub die Umgebungsvariable `DEALPILOT_HUB_MCP_URL`, Vorgabe die Produktionsadresse. Der Hub
nimmt sonst nichts an, kein zweiter Pfad, keine Abfrageparameter.

## 2. Anfrage

| Feld | Inhalt |
|---|---|
| `dealpilotUserId` | UUID des DealPilot-Inhaberkontos, so wie der Hub sie bei der Anmeldung (`konto.id`) bekommen hat |
| `method` | `tools/list` oder `tools/call` (sonst 400) |
| `params` | bei `tools/call`: `{ "name": "<werkzeug>", "arguments": { … } }`, bei `tools/list`: `{}` |

Höchstens 1 MB Rumpf. Bedingung: das Konto hat eine **aktive Hub-Verknüpfung** (`hub_verbindungen`, nicht getrennt),
ist aktiv und hat die E-Mail bestätigt.

## 3. Antworten

| Status | Bedeutung | Rumpf |
|---|---|---|
| 200 | `tools/list` | `{ "tools": [ … ] }` |
| 200 | `tools/call` | `{ "content": [{ "type": "text", "text": "…" }], "isError": false, "structuredContent": { … } }` |
| 400 | Rumpf kein JSON, `method` unbekannt, `dealpilotUserId` fehlt | `{ "error": "…" }` |
| 401 | Signatur falsch, Kopf fehlt, Zeit außerhalb ±300 s | `{ "error": "signatur" }` |
| 403 | Konto nicht aktiv oder E-Mail nicht bestätigt, oder die Funktion ist für dieses Konto noch nicht freigeschaltet (Vorschau `mcp`, auf Produktion zuerst Admin und Freigabeliste) | `{ "error": "…", "code": "konto" \| "vorschau" }` |
| 404 | Konto unbekannt oder ohne aktive Hub-Verknüpfung | `{ "error": "nicht_verknuepft" }` |
| 429 | mehr als 120 Aufrufe je Minute für dieses Konto | `{ "error": "zu_viele" }` |
| 503 | `DP_HUB_SECRET` fehlt auf dem DealPilot-Server | `{ "error": "nicht_eingerichtet" }` |

`structuredContent` ist das Ergebnis des Werkzeugs als Objekt (für den Hub zum Auswerten), `content[0].text` dasselbe
als Text (bei manchen Werkzeugen zuerst eine lesbare Fassung in Markdown, dann das JSON als zweiter Text). Ein
Werkzeug, das gesperrt ist oder nicht ausgeführt wurde, antwortet mit **200** und `isError: true` bzw.
`structuredContent.nicht_ausgefuehrt: true` und einem `hinweis`, den der Assistent dem Nutzer sinngemäß weitergibt.

## 4. Werkzeugliste und Zwischenspeicher (Fragen 2 und 3)

Die Liste ist **dieselbe wie im Claude-Connector** (`/mcp`), gefiltert nach dem DealPilot-Paket des Kontos
(Plan-Merkmale `mcp_lesen`, `mcp_schreiben`, `mcp_pdf`). Hilfe, Pakete und Integrationen gibt es immer. **Keine
`hub_`-Werkzeuge** in dieser Richtung, damit keine Schleife Hub → DealPilot → Hub entsteht.

Jedes Werkzeug trägt:

```json
{ "name": "marktbericht_abrufen", "title": "…", "description": "…", "inputSchema": { "type": "object", … },
  "annotations": { "title": "…", "readOnlyHint": false, "destructiveHint": false, "idempotentHint": false, "openWorldHint": true },
  "_meta": { "kostet_kontingent": true, "bestaetigung_noetig": true, "unterlagen_inhalt": false, "stufe": "kostet" } }
```

- `annotations`: ja, alle vier Hinweise wie im Connector.
- `_meta.kostet_kontingent: true` bei `marktbericht_abrufen` und `marktpreis_ohne_objekt_abrufen` (die Abrufe selbst).
  Die Preisansagen `marktbericht_preis`, `marktbericht_preis_alle` und `marktpreis_ohne_objekt` kosten nichts.
- `_meta.bestaetigung_noetig: true` bei allen schreibenden und kostenpflichtigen Werkzeugen.
- `_meta.unterlagen_inhalt: true` bei `dokument_lesen`, `belege_liste`, `objekt_unterlagen` (siehe Abschnitt 6).
- `_meta.stufe`: `lesen`, `schreiben` oder `kostet`.

**Zwischenspeicher: ja, 5 Minuten** (Vorschlag übernommen). Rechte und Paket prüft DealPilot bei **jedem**
`tools/call` neu. Kommt ein Aufruf mit `structuredContent.gesperrt: "paket"` zurück, die Liste sofort neu holen.

## 5. Bestätigung (Frage 4)

Kein schreibendes oder kostenpflichtiges Werkzeug läuft beim ersten Aufruf. Der Ablauf passt auf den „Entwurf und
Ja"-Ablauf des Hubs.

**Seit v6020 (03.12.2026) trägt `naechster_aufruf.arguments` zusätzlich das Feld `bestaetigung`, einen Einmal-Token.**
Für den Hub ändert sich nichts, solange er `naechster_aufruf` UNVERÄNDERT zurückschickt. Der Token
- wird von DealPilot im Speicher gehalten, je Konto und Weg (Hub, Claude-Verbindung, Alexa-Verbindung getrennt),
- ist gebunden an den Werkzeugnamen und an die übrigen Argumente (Schlüsselreihenfolge egal, `bestaetigt` und
  `bestaetigung` ausgenommen),
- gilt 30 Minuten und genau einmal (jedes Vorzeigen verbraucht ihn, auch ein abgewiesenes),
- geht bei einem Neustart von DealPilot verloren (dann kommt einfach eine neue Rückfrage).

`bestaetigt: true` ohne gültigen Token wirkt wie ein erster Aufruf: nichts wird ausgeführt, es kommt eine neue
Rückfrage mit neuem Token, bei einem abgewiesenen Token mit `grund` (`argumente_geaendert`, `anderer_nutzer`,
`anderer_kanal`, `abgelaufen`, `unbekannt_oder_abgelaufen`, `andere_preisansage`, `ohne_token`).
**Der Token darf nicht an das Sprachmodell des Hubs gehen** und nur nach dem Ja des Nutzers gesendet werden: er beweist
DealPilot, dass genau diese Rückfrage gezeigt wurde. Ändert der Nutzer etwas, das Werkzeug mit den neuen Angaben ohne
`bestaetigt` aufrufen.

Vor jeder Ausführung prüft DealPilot die Argumente gegen das `inputSchema` (Typen, Pflichtangaben, erlaubte Werte,
unbekannte Parameter; Zahlen dürfen als Text ohne Tausenderpunkt kommen). Passt etwas nicht: `isError: true`,
`structuredContent.ungueltige_argumente` (Liste) und `hinweis`, nichts ausgeführt.

### 5a. Schreibend (`_meta.stufe: "schreiben"`: `objekt_anlegen`, `felder_aendern`, `vorgaben_setzen`,
`finanzierung_aendern`, `objekt_status_aendern`, `quickcheck_uebernehmen`, `quickcheck_zuordnen`, `integration_trennen`,
`unterlagen_hochladen`, `einlesen_uebernehmen`)

1. Erster Aufruf (mit oder ohne `bestaetigt`):
   ```json
   { "method": "tools/call", "params": { "name": "objekt_anlegen", "arguments": { "beschreibung": "ETW in Bielefeld, 68 m², 189.000 €" } } }
   ```
   Antwort 200, nichts geändert:
   ```json
   { "isError": false, "content": [ … ],
     "structuredContent": { "ok": false, "nicht_ausgefuehrt": true, "bestaetigung_noetig": true,
       "frage": "Soll ich das so in DealPilot ausführen: Objekt anlegen (ETW in Bielefeld …)?",
       "vorschau": { "werkzeug": "objekt_anlegen", "argumente": { … }, "ergebnis": { "wuerde_anlegen": { … } } },
       "naechster_aufruf": { "name": "objekt_anlegen", "arguments": { …dieselben…, "bestaetigt": true, "bestaetigung": "dpb…" } },
       "gueltig_bis": "2026-12-03T18:30:00.000Z" } }
   ```
   `vorschau.ergebnis` enthält, wo das Werkzeug eine Vorschau rechnet, was geschrieben würde (z. B. `wuerde_anlegen`,
   bei `felder_aendern` je Feld alter und neuer Wert, bei `vorgaben_setzen` `wuerde_setzen` mit alt und neu).
2. Der Hub zeigt bzw. spricht `frage` und wartet auf das Ja des Nutzers.
3. Nach dem Ja `naechster_aufruf` **unverändert** senden. Erst jetzt wird geschrieben, und zwar genau das, was die
   Vorschau gezeigt hat. Ohne Ja: nichts senden.

Die frühere zweite Rückfrage beim zweiten Aufruf (`bestaetigungsfrage`, etwa „Feld ist schon belegt, überschreiben?")
gibt es nicht mehr: alter und neuer Wert stehen schon in `vorschau.ergebnis` der ersten Rückfrage.

### 5b. Kostenpflichtig (`_meta.kostet_kontingent: true`)

1. Preisansage: `marktbericht_preis` mit `id` (Objekt) und `stufe` (1, 2 oder 3), bzw. `marktpreis_ohne_objekt` mit der
   Adresse. Kostet nichts. Antwort:
   ```json
   { "structuredContent": { "ok": true, "abrufbar": true, "stufe": 1, "name": "Marktpreisindikation", …,
       "bestaetigung_noetig": true,
       "frage": "Bestätigung: Marktpreisindikation für Musterstraße 1, 33602 Bielefeld. Das verbraucht 1 … (noch 4 frei). Soll ich sie abrufen?",
       "naechster_aufruf": { "name": "marktbericht_abrufen", "arguments": { "bestaetigt": true, "bestaetigung": "dpb…" } },
       "gueltig_bis": "…" } }
   ```
   Ohne `stufe` liefert `marktbericht_preis` alle drei Stufen mit Preis, dann den Nutzer wählen lassen und noch
   einmal mit `stufe` aufrufen (erst diese Antwort trägt `naechster_aufruf`).
2. Der Hub nennt `frage` (Preis bzw. Kontingent) und wartet auf das Ja.
3. Abruf: `naechster_aufruf` unverändert senden. **Objekt und Stufe kommen aus der Preisansage**, nicht aus den
   Argumenten, und der Token gilt nur für genau diese Preisansage (eine neuere Preisansage macht ihn ungültig). Die
   Preisansage gilt 30 Minuten und nur für dieses Konto über diesen Weg. Fehlt sie oder ist sie abgelaufen (auch nach
   einem Neustart von DealPilot), kommt `nicht_ausgefuehrt: true` mit `hinweis`, dann Schritt 1 wiederholen. Nichts
   wird verbraucht.
4. Ein Abruf ohne gültigen Token wird nie ausgeführt (`bestaetigung_noetig: true`, `nicht_ausgefuehrt: true`).

## 6. Unterlagen und Datenschutz

- `dokument_lesen`, `belege_liste`, `objekt_unterlagen` (Inhalte von Belegen und Unterlagen) laufen nur, wenn der
  Nutzer in DealPilot unter **Einstellungen › Konto › „Hub-Assistent“** das Häkchen „Hub-Assistent darf
  Unterlagen-Inhalte lesen“ gesetzt hat (Vorgabe aus). Sonst `structuredContent.gesperrt: "dokumente"` mit dem Weg
  im `hinweis`. Wenn erlaubt, kommen sie **geschwärzt**: Namen, Mailadressen, Telefon, Bankdaten, Anschriften Dritter
  als Platzhalter wie `[Name 1]`. Platzhalter in späteren Argumenten setzt DealPilot beim Ausführen wieder ein
  (Zuordnung im Speicher, verfällt zwei Stunden nach dem letzten Abruf).
- **Alle übrigen Ausgaben im Klartext** (Marcels Entscheidung 03.12.2026: die Daten gehen an OpenAI als
  Auftragsverarbeiter, wie beim eigenen Telegram-Bot).
- `pdf_erstellen` liefert einen Link auf DealPilot, 15 Minuten gültig.
- DealPilot protokolliert je Aufruf nur Konto, Werkzeug (mit Vorsilbe `hub/`), Zeit, Erfolg und Dauer, keine Inhalte.

## 7. Prüfen

- `node tools/hub-dp-pruefen.mjs` (ohne Server und Datenbank) prüft Signatur gültig, falsch, abgelaufen, 503 ohne
  Secret, 404 ohne Verknüpfung, Rechte je Paket, Bestätigung bei schreibend und kostenpflichtig, Unterlagen gesperrt
  ohne Schalter, keine `hub_`-Werkzeuge.
- Beispiel zum Signieren (Node):
  ```js
  const roh = JSON.stringify({ dealpilotUserId: id, method: 'tools/list', params: {} });
  const zeit = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', process.env.DP_HUB_SECRET).update(zeit + '.' + roh).digest('hex');
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-DP-Zeit': String(zeit), 'X-DP-Signatur': sig }, body: roh });
  ```

## 8. Einrichten

1. Marcel legt einen Wert fest (mindestens 32 zufällige Zeichen) und trägt ihn selbst ein: im Hub als `DP_HUB_SECRET`,
   in DealPilot in `/opt/dealpilot/.env` als `DP_HUB_SECRET`. Danach das Backend neu erzeugen
   (`docker compose -f docker-compose.prod.yml up -d --force-recreate backend`).
2. Im Hub `DEALPILOT_HUB_MCP_URL` nur setzen, wenn nicht Produktion (Staging-Adresse oben).
3. Ohne `DP_HUB_SECRET` antwortet DealPilot mit 503, nichts sonst ändert sich.
