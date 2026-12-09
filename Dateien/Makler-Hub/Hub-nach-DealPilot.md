# Hub → DealPilot: der Hub-Assistent nutzt die DealPilot-Werkzeuge

Stand 04.12.2026 · v6010, v6040 (so_sagen, knappe Fassung), v6080 (Akquise, ImmoMetrica, geführte Eingabe, Token nicht im Text), v6150 (Akquise-Pipeline, Wächter, Einstellung, Abschnitt 10), v6180 (Linien, Abschnitt 11) · Vertrag zwischen DealPilot und dem Makler-Hub für die Richtung **Hub ruft DealPilot**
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

Höchstens 1 MB Rumpf, seit v6080 bis **30 MB**, wenn `X-DP-Zeit` im Zeitfenster und `X-DP-Signatur` als 64 Hex-Zeichen mitkommen (für `akquise_expose` mit `datei_base64`, Abschnitt 9). Bedingung: das Konto hat eine **aktive Hub-Verknüpfung** (`hub_verbindungen`, nicht getrennt),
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

`structuredContent` ist das volle Ergebnis des Werkzeugs als Objekt (für den Hub zum Auswerten), `content[0].text`
seit v6040 eine **knappe Fassung** für das Sprachmodell (Abschnitt 3a). Ein
Werkzeug, das gesperrt ist oder nicht ausgeführt wurde, antwortet mit **200** und `isError: true` bzw.
`structuredContent.nicht_ausgefuehrt: true` und einem `hinweis`, den der Assistent dem Nutzer sinngemäß weitergibt.

## 3a. `so_sagen`, `anzahl` und die knappe Fassung (seit v6040, 04.12.2026)

Anlass: auf Siri „Wie viele Objekte im Bestand?“ war der Text von `objekte_liste` 12.952 Zeichen lang, der von
`portfolio_lesen` 41.831. Der Hub kürzte, die Zählung fiel weg, das Modell rief erneut auf.

**`structuredContent.so_sagen`**: ein bis drei kurze deutsche Sätze mit den Kernzahlen, fertig zum Vorlesen. Keine
Tabellen, kein Markdown, kein „–“ und kein „;“, Einheiten ausgeschrieben („Euro“, „Prozent“, „Quadratmeter“), Beträge
mit Tausenderpunkt („18.450 Euro“). Gebildet aus denselben Daten wie das Ergebnis, keine zweite Rechnung. Der Assistent
kann es unverändert sprechen. Es steht bei:

| Werkzeug | Beispiel (erfundene Zahlen) |
|---|---|
| `objekte_liste` | Du hast 12 Objekte, 9 im Bestand und 3 in Prüfung. Den besten Deal-Score hat Musterweg 3, 12345 Beispielstadt mit 74. |
| `portfolio_lesen` | Du hast 12 Objekte angelegt, davon 9 im Bestand. Der Cashflow nach Steuer im Bestand liegt bei 14.250 Euro im Jahr. Die Kaltmiete beträgt 98.400 Euro im Jahr, die Restschuld 1.840.000 Euro. |
| `objekte_rangliste` | Nach Investor Deal Score liegt Musterweg 3 in Beispielstadt vorn mit 82. Danach folgen … |
| `objekt_kennzahlen` | Musterweg 3, 12345 Beispielstadt hat einen DealPilot-Score von 68, Stufe Solide. Der Investor Deal Score ist 71. Der Cashflow nach Steuer liegt bei 122 Euro im Monat. |
| `objekt_schnellblick` | … hat einen Deal-Score von 64, Stufe Solide. Die Bruttomietrendite ist 6,27 Prozent, der Kaufpreisfaktor 16,0-fach. Der Cashflow liegt bei minus 85 Euro im Monat vor Steuer. |
| `cashflow_hebel_portfolio` | Dein Bestand bringt nach Steuer 14.250 Euro im Jahr, der Kapitaldienst liegt bei 96.000 Euro im Jahr. Am meisten kostet … |
| `steuer_checkliste` | Für die Steuer 2026 hast du 9 Objekte im Bestand, 2 mit Lücken, 3 teilweise fertig, 4 vollständig. Am meisten fehlt bei … |
| `mietspiegel` | Beispielstadt: es gibt einen qualifizierten Mietspiegel. Die ortsübliche Vergleichsmiete liegt bei 8,20 Euro je Quadratmeter, rund 558 Euro im Monat. |
| `hilfe_suchen` | Laut Hilfe unter Objekte: … (die ersten zwei Sätze des besten Abschnitts) |
| `objekt_anlegen` | Ich habe das Objekt Musterweg 3 in Beispielstadt in DealPilot angelegt. 2 von 7 Blöcken sind ausgefüllt. |
| `marktbericht_preis` | ohne Stufe: Für … gibt es 3 Stufen: … Welche möchtest du? Mit Stufe: die Rückfrage (siehe unten) |
| `marktbericht_abrufen` | Marktpreisindikation für … ist fertig. Der Marktwert liegt bei etwa 186.000 Euro, Spanne 171.000 Euro bis 199.000 Euro. Das ist eine Indikation, kein Gutachten. |

Dazu bei **jeder Rückfrage** (`bestaetigung_noetig: true` mit `frage`, schreibend wie kostenpflichtig): `so_sagen` ist
die Frage in sprechbarer Form, ohne „Antworte Ja oder Nein“ und ohne Token.

**Zählung**: `objekte_liste` trägt `anzahl` und `anzahl_je_status` (`bestand`, `in_pruefung`, `verloren`),
`portfolio_lesen` `objekte_angelegt`, `objekte_im_bestand` und `anzahl` (= im Bestand), `steuer_checkliste` `anzahl`,
`ampeln` und `anzahl_je_status` (`rot`, `gelb`, `gruen`), `objekte_rangliste` `anzahl` und `von_insgesamt`.

**Knappe Fassung in `content[0].text` (nur Hub und Alexa)**: genau ein Text, höchstens 3.000 Zeichen:

```
so_sagen: Du hast 40 Objekte, 27 im Bestand, 10 in Prüfung und 3 verloren. …

{"anzahl":40,"anzahl_je_status":{…},"objekte":[{"id":"…","nummer":"2026-1000","adresse":"…","status":"Gewonnen · im Bestand","score":40,"investor_score":50}, …],"objekte_weitere":25,"vollstaendig_in":"structuredContent"}
```

- Listen nur mit den wichtigsten Feldern je Objekt (id, Nummer, Anschrift, Status, Score, Cashflow, soweit das
  Werkzeug sie liefert). Passt nicht alles hinein, stehen so viele Objekte da wie passen, der Rest als
  `<liste>_weitere` (Zahl) mit `vollstaendig_in: "structuredContent"`. Die Zählung steht immer drin.
- Übrige Werkzeuge: ohne Hinweise an das Modell und ohne große Blöcke (`daten`, `rumpf`, `bericht_text`, `begriffe`),
  lange Texte und Listen gekürzt. Bei `ok: false`, `nicht_ausgefuehrt` oder `gesperrt` bleibt `hinweis` drin.
- `bestaetigung_noetig`, `frage` und `gueltig_bis` bleiben drin. **Seit v6080 (Wunsch Hub 04.12.2026) steht `naechster_aufruf` im Text nur noch als
  `{"name": "<werkzeug>", "bestaetigung_noetig": true, "vollstaendig_in": "structuredContent"}`, ohne Argumente und ohne Token**, auch in
  verschachtelten Feldern (`anlegen`, `speichern`). Den vollständigen `naechster_aufruf` mit `bestaetigung` liest der Hub aus
  `structuredContent` (Alexa ebenso, `alexaSkill.js` merkt ihn sich dort). Geprüft: `hub-dp-pruefen` („Token nicht im content-Text, aber in structuredContent“).
- Die Markdown-Fassung (bei `mietspiegel` und den Ansichten) geht über diesen Weg nicht mehr mit.
- **Das volle Ergebnis steht unverändert in `structuredContent`.** Im Claude-Connector (`/mcp`) bleibt der Text wie
  bisher, dort kommen nur `so_sagen` und die Zählung dazu.

Gemessen am Prüfer (erfundene Daten): `objekte_liste` mit 40 Objekten 20.988 → 2.986 Zeichen, `portfolio_lesen` mit 27
Objekten im Bestand 49.243 → 2.978 Zeichen.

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
  ohne Schalter, keine `hub_`-Werkzeuge, seit v6040 `so_sagen` und die knappe Fassung (unter 3.500 Zeichen).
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

## 9. Akquise, ImmoMetrica und geführte Eingabe (seit v6080, 04.12.2026)

Anlass: Marcel 04.12.2026, Akquise-Ablauf. Der Hub liest Postfach, Kalender und Drive und gibt Exposés an DealPilot. DealPilot
liest aus, legt ab, rechnet kostenlos und legt erst nach dem Ja an. Alle Werkzeuge laufen über denselben Weg wie in Abschnitt 2
bis 5 (Rechte, Schema-Prüfung, Bestätigung mit Einmal-Token, `so_sagen`, knappe Fassung).

### 9a. `akquise_expose` (`_meta.stufe: "lesen"`, Plan-Merkmal `mcp_lesen`)

Genau **einer** der drei Datei-Wege:

| Feld | Typ | Bedeutung |
|---|---|---|
| `datei_url` | string, bis 2.000 Zeichen | kurzlebige Adresse des Hubs, z. B. `https://makler-hub.junker-immobilien.io/api/v1/dateiabholung/<einmal-token>` (15 min, einmal abrufbar, ohne Anmeldung) |
| `datei_base64` | string, bis 28.000.000 Zeichen | die Datei als Base64 (auch `data:…;base64,` und base64url), höchstens 20 MB nach dem Dekodieren |
| `text` | string, bis 60.000 Zeichen | Text des Exposés (z. B. Mail-Text ohne Anhang) |
| `dateiname` | string, bis 200 | Dateiname mit Endung (Endung bestimmt den Typ, wenn `mime` fehlt) |
| `groesse` | integer ≥ 1 | Größe in Byte, wird **vor** dem Abruf geprüft (über 20 MB: nicht abgerufen) |
| `mime` | string | `application/pdf`, `image/jpeg`, `image/png` oder `image/webp` |
| `quelle` | string, bis 80 | z. B. `Akquise-Postfach`, `Drive` |
| `vorgang_ref` | string, bis 120 | Kennung im Hub (Mail-Id o. ä.), wird am Vorgang gemerkt |
| `objekt_anlegen` | boolean | `true`: die Rückfrage zum Anlegen kommt gleich mit (siehe unten), angelegt wird trotzdem erst nach dem Ja |
| `angaben` | object (seit v6130) | Angaben des Nutzers für den Quick-Check, die im Exposé fehlen, **nie geschätzt**: `hausgeld_monat`, `nicht_umlagefaehig_prozent` bzw. `nicht_umlagefaehig_jahr`, `zins`, `tilgung`, `eigenkapital`, `beleihung` (`voll`/`100`/`95`/`90`/`85`/`80`), `lageklasse` (`A`/`B`/`C`), `zustand`, `leerstand_prozent`, `kaufnebenkosten_prozent`, `makler_prozent`, `sanierung`, `einheiten`, `miete_*_monat`. Sie schlagen das Dokument |

`download_url` wird als älterer Name von `datei_url` ebenfalls angenommen.

**Abruf von `datei_url` (SSRF-Schutz):** nur `https`, nur Port 443, keine Zugangsdaten in der Adresse, keine IP-Adressen. Host muss
auf der Liste stehen: der Host aus `MAKLERHUB_MCP_URL` (falls gesetzt) plus `AKQUISE_URL_HOSTS` (Komma-Liste, Vorgabe
`makler-hub.junker-immobilien.io`). Jede aufgelöste IP-Adresse muss öffentlich sein (geprüft beim Verbinden, keine internen Netze,
auch nicht über DNS). **Keine Weiterleitung** (3xx = Fehler). Größe: `groesse` vorab, `Content-Length` und beim Lesen hart 20 MB.
Zeitlimit 30 Sekunden. **Genau ein Versuch**: schlägt der Abruf fehl, kommt `ok: false`, `abruf_fehlgeschlagen: true`, `code`
(`STATUS`, `WEITERLEITUNG`, `GROESSE`, `ZEIT`, `SSRF`, `ABRUF`) und `hinweis`. Der Hub erzeugt dann eine neue Adresse.

Dateien: PDF (Kopf `%PDF-`), JPG, PNG, WEBP wie die Ablage. Gescannte PDFs und Fotos liest DealPilot per Texterkennung.

**Antwort (`structuredContent`):**

| Feld | Inhalt |
|---|---|
| `ok` | true, wenn gelesen |
| `vorgang` | UUID des Einlese-Vorgangs (für `akquise_anlegen`) |
| `quelle`, `vorgang_ref` | wie übergeben |
| `datei` | `{ name, groesse, mime, ablage: "abgelegt" \| "dublette" \| "nicht_abgelegt" \| "keine_datei", ordner: "Akquise", datei_id, gleiche_datei_schon_abgelegt? }` |
| `art`, `gelesen`, `grund?`, `texterkennung?` | erkannte Dokumentart, ob ausgelesen |
| `anweisungsverdacht`, `anweisungsverdacht_hinweis` | `true`, wenn im Dokument Sätze an eine KI stehen. Sie wurden nicht befolgt |
| `eckdaten` | `{ adresse, objektart, kaufpreis_eur, nettokaltmiete_monat_eur, wohnflaeche_m2, baujahr, grundstueck_m2, einheiten, energieklasse, maklerprovision_pct, hausgeld_monat_laut_expose? }`, `null`, wo nichts im Dokument stand |
| `felder` | je Feld Wert, Datei und Seite (wie `einlesen_stand`) |
| `quickcheck` | seit v6130 über **denselben Weg wie `quickcheck_auswertung`** (js/qc-auswertung.js, der Quick-Check der App): `{ gerechnet, kostenlos, gespeichert: false, weg, score, stufe (Versalien), ampel, empfehlung, bruttorendite_pct, nettorendite_pct, kaufpreisfaktor, cashflow_vor_steuer_monat, dscr, gesamtinvest_eur, eigenkapital_eur, kaufnebenkosten_pct, dafuer, dagegen, annahmen, entfaellt, eingaben }`, oder `{ gerechnet: false, rueckfrage, grund }`. Pflicht wie im Quick-Check: Kaufpreis, Nettokaltmiete, Wohnfläche, PLZ, Ort, Hausgeld, nicht umlagefähiger Anteil. Hausgeld und Käuferprovision laut Exposé werden übernommen, der nicht umlagefähige Anteil steht fast nie im Exposé: dann `fehlende_angaben` und der Aufruf `quickcheck_auswertung` bzw. ein neuer `akquise_expose` mit `angaben` |
| `urteil` | `{ verdict (KAUFEN \| VERHANDELN \| PRUEFEN \| KRITISCH \| PASS \| NICHT KAUFEN \| HALTEN), wort ("Kauf möglich. Verhandeln nötig"), begruendung, verhandeln (bool), ampel }` oder `null` (Pflicht fehlt) |
| `zielkaufpreis` | `{ stufe1: { betrag, greift: rendite\|cashflow\|markt\|null, grenze, text }, stufe2: { betrag, titel, text } \| null, grenzen: [{ art, titel, betrag, greift }], hinweis }`. Stufe 1 = Zielkaufpreis des Kerns (auf volle 1.000 Euro abgerundet), Stufe 2 = Rendite-Ziel mit der zulässigen Miete in drei Jahren. `null` im Bestand und ohne Pflichtangaben |
| `verhandlungsspanne` | `{ eur, pct }` = Kaufpreis − Zielkaufpreis Stufe 1 (0, wenn der Preis passt) |
| `offerte` | nur wenn der Kern verhandeln lässt (Zielkaufpreis unter dem Kaufpreis und Urteil VERHANDELN, KRITISCH, NICHT KAUFEN oder PRUEFEN mit Nachlass): `{ preis, nachlass_eur, nachlass_pct, spanne_von_bis?: { von, bis, hinweis }, begruendung: [Stichpunkte], betreff, text, platzhalter: ["[Ihr Name]"], unverbindlich: true, quelle_text }`. `text` ist ein fertiges Schreiben an den anbietenden Makler (Anrede „Sehr geehrte Damen und Herren“, Objekt, Angebot, kurze Begründung ohne Finanzierungskennzahlen und ohne Datenquellen, Vorbehalt Besichtigung, Unterlagen, Finanzierungszusage, Grußformel mit `[Ihr Name]`), ohne „–“ und „;“. Sonst `null` |
| `offerte_grund` | warum keine Offerte: Preis passt, Kauf zum Angebotspreis gerechtfertigt (KAUFEN), Absage (PASS, „auch starkes Verhandeln rettet die Rechnung nicht“), im Bestand (E1), Pflichtangaben fehlen |
| `preis_passt` | `true`, wenn der Kaufpreis nicht über dem Zielkaufpreis liegt |
| `miete_annahme` | seit v6170, nur wenn im Exposé keine Kaltmiete stand. Im **Hub-Kanal knapp, als JSON höchstens 300 Zeichen** (seit v6150b): `{ angenommen: true, quelle, eur_qm, eur_monat, stand, hinweis }` bzw. ohne Annahme `{ angenommen: false, quelle: null, eingeschaltet, hinweis }`. `quelle`: `marktpreisindikation` (Angebotsmiete der Marktpreisindikation dieses Vorgangs, kein eigener Abruf), `vergleichsmiete` (Mietspiegel der Gemeinde, Mitte der Spanne), `fortgeschrieben` (fortgeschriebener Mietspiegel), `mietmodell` (DealPilot-Mietmodell). `eur_monat` = `eur_qm` × Wohnfläche laut Exposé (MFH gesamt). `stand` = Datum der Quelle oder `null`. `hinweis` ist ein kurzer Satz für den Nutzer, z. B. „Kaltmiete stand nicht im Exposé. Angenommen: 7,20 €/m² aus der Marktpreisindikation, also 468 € im Monat.“ (wird er zu lang, kürzt DealPilot an der Satzgrenze). **Immer sagen, dass die Miete angenommen ist**, nie als Angabe des Exposés. Mit Annahme rechnet der Quick-Check, die Offerte an den Makler nennt dann weder Miete noch Rendite. Not-Aus am Server: `AKQUISE_MIETE_ANNEHMEN=0` (dann `angenommen: false, eingeschaltet: false`). In Claude kommt das volle Objekt (zusätzlich `wohnflaeche`, `herkunft`, `text`, `kennzeichen`). Dieselben Felder in `quickcheck_auswertung` mit `akquise_vorgang` |
| `marktpreisindikation` | `{ status, hinweis, spanne?: { unten, mitte, oben }, angebotsabschlag_pct?, marktmiete_monat?, report_id?, abgerufen_am?, zustimmung?, fehlt? }`. `status`: `abgerufen` (Einstellung an, 1 aus dem Kontingent), `wiederverwendet` (frühere Akquise derselben Anschrift, nichts verbraucht), `aus_objekt` (Bericht am vorhandenen Objekt), `aus` (Einstellung aus), `angaben_fehlen`, `kontingent_leer`, `gesperrt` (Freigabe „nie“), `keine_daten`, `fehler` |
| `gesamturteil` | für die Aufgabe „Exposé geprüft“: `{ urteil, verdict, score, stufe, ampel, marktspanne, saetze: [2 bis 3 Kernsätze] }` |
| `links` | `{ app: <Deep-Link, kontogebunden, sprung.js-Format: ?zu=1 bzw. ?zu=1&obj=<id>&reiter=objekt bei Dublette>, ansicht: { werkzeug: "quickcheck_auswertung", arguments, hinweis } }`. In Claude zeigt `quickcheck_auswertung` mit `arguments` die volle Ansicht (mit `akquise_vorgang` auch die Marktspanne) |
| `fehlende_angaben` | `[{ feld, wort, wofuer }]`, z. B. Nettokaltmiete, nicht umlagefähige Kosten (Deal-Score), PLZ. Nie angenommen |
| `dublette?` | `{ objekte: [{ id, objektnummer, adresse, status }], hinweis }`: die Anschrift gibt es schon als Objekt, dann wird kein neues vorgeschlagen |
| `link` | Link in DealPilot (an das Konto gebunden) |
| `naechste_aufrufe` | Liste `{ zweck, name, arguments, hinweis }`: 1. `akquise_anlegen` `{ vorgang }` (bei Dublette `{ vorgang, ziel: <id> }`), 2. nur mit Offerte: `{ name: "mail_entwurf", seite: "hub", werkzeug_im_hub: "mail_entwerfen", arguments: { an?, betreff, text, preis, ref } }` = **kein DealPilot-Werkzeug**, der Hub legt den Entwurf an den Absender des Exposés an (nach dem Ja). Seit v6150b `ref = pipeline_id` und `an` = `absender` des Aufrufs in Kleinschrift, wenn er eine Mail-Adresse war, 3. ohne Marktspanne `marktpreis_ohne_objekt` mit Anschrift, Art, Fläche, Baujahr (Preisansage kostenlos, Abruf nur mit Token), 4. `quickcheck_auswertung` mit den Eckdaten (volle Ansicht bzw. mit den fehlenden Angaben des Nutzers). Bis v6080 stand hier `schnellcheck` |
| `anlegen?` | nur mit `objekt_anlegen: true`: `{ bestaetigung_noetig, frage, vorschau, naechster_aufruf, gueltig_bis }` bzw. `{ moeglich: false, hinweis }` ohne `mcp_schreiben` |
| `bestaetigung_noetig`, `frage`, `naechster_aufruf`, `gueltig_bis` | mit `objekt_anlegen: true` auch oben, damit der „Entwurf und Ja“-Ablauf greift |
| `so_sagen` | z. B. „Das Exposé für Musterweg 7, 32052 Herford ist eingelesen. Score 50, Solide. Zielkaufpreis 408.000 Euro, also 12.000 Euro unter dem Angebot. Ich schlage eine Offerte über 408.000 Euro vor. Soll ich die Offerte als Mail an den Makler vorbereiten oder es als Objekt anlegen?“ Ohne Anteil: „… Für den Quick-Check fehlt noch der nicht umlagefähige Anteil des Hausgelds.“ |

Fehler ohne Ausführung: `ok: false`, `nicht_ausgefuehrt: true`, `abgewiesen` (`datei_url`, `groesse`, `datei_base64`, `datei`) und `hinweis`.

### 9b. `akquise_anlegen` (`_meta.stufe: "schreiben"`, `mcp_schreiben`)

`{ vorgang, ziel?: "neu" | <Objekt-UUID>, gleiche_anschrift_ok?: boolean }`. Erster Aufruf: Rückfrage wie Abschnitt 5a, `vorschau.ergebnis`
mit `wuerde_schreiben` (Feld, Wert, `ueberschreibt`), `nicht_ueberschrieben`, `ablage`. Nach dem Ja: Objekt im Status **In Prüfung**
(nicht gewonnen, nicht verloren) bzw. Werte im vorhandenen Objekt (belegte Felder nie still), das Exposé wandert aus dem Ordner
Akquise an das Objekt, Kennzahlen neu gerechnet. Antwort `{ ok, objekt_id, neu_angelegt, status, uebernommen, abgelegt, kennzahlen_neu, link }`.
Gibt es die Anschrift schon, kommt **kein** Token, sondern `dublette` mit Objektnummer.

### 9c. ImmoMetrica

| Werkzeug | Stufe | Eingabe | liefert |
|---|---|---|---|
| `immometrica_treffer` | lesen | ohne `suche_id` | `suchauftraege [{ suche_id, name, treffer }]`, `ereignisse` der letzten 14 Tage (neu, preis_gesenkt, unter_zielpreis, offline, wieder_online) aus der Datenbank, ohne Abruf |
| | | `{ suche_id, seite?, neuer_als_id?, sortieren?: "rendite"\|"eingang", max? }` | `treffer [{ angebot_id, titel, adresse, objektart, kaufpreis_eur, wohnflaeche_m2, zimmer, baujahr, kaltmiete_monat_eur, kaufpreis_je_m2_eur, bruttorendite_pct, vermietet, online_seit, online, link_angebot, link_anfrage, in_dealpilot? { id, objektnummer } }]`, `insgesamt`, `weitere_seite`, `kontingent { limit, genutzt }` |
| `immometrica_uebernehmen` | schreiben | `{ suche_id, angebot_id, gleiche_anschrift_ok? }` | Rückfrage mit `vorschau.ergebnis { angebot, wuerde_anlegen, status_neu: "In Prüfung", quickcheck }`, nach dem Ja `{ ok, objekt_id, objektnummer, status, uebernommen, link }` |

- **Anfrage-Link:** ImmoMetrica liefert keine Kontaktdaten und keinen eigenen Anfrage-Link. `link_anfrage` ist deshalb der Link zum
  Inserat (`link_angebot`), dort stellt der Nutzer die Anfrage. Portalnamen gehen nicht nach außen.
- Kontingent: ImmoMetrica zählt jedes neu gesehene Angebot je Monat (Tarif 600). Die Suchliste und die Ereignisse kosten nichts.
- Ohne hinterlegten ImmoMetrica-Schlüssel: `ok: false`, `kein_zugang: true`, `naechster_aufruf_vorschlag { name: "integration_einrichten", arguments: { art: "immometrica" } }`.
- Übernommene Angebote tragen die Verknüpfung (`_immometrica_id`), der Abgleich meldet dann Preisänderungen am Objekt. Ein schon
  übernommenes Angebot oder eine vorhandene Anschrift wird nicht doppelt angelegt (`schon_in_dealpilot` bzw. `dublette`).

### 9d. `objekt_gefuehrt` (lesen)

Die geführte Eingabe der App Schritt für Schritt: `{ id?, antworten?: { feld: wert }, ueberspringen?: [schritt], schritt?, jetzt_anlegen? }`.
Antwort: `schritt { schritt, etappe, etappe_name, pflicht, frage, fragen [{ feld, bezeichnung, einheit, erlaubte_werte?, hilfe?, steht_auf?, vorgabe_aus_profil?, vorschlag? }] }`,
`fortschritt`, `pflicht_erfasst`, `abgewiesen`, `angenommen`, bei neuem Objekt `gesammelt` (beim nächsten Aufruf ALLE wieder mitschicken),
`speichern` mit der Rückfrage (`felder_aendern` je Block bzw. `objekt_anlegen` am Ende), `kennzahlen` mit Deal-Score. Schreibt selbst nie.

### 9e. Für den Hub-Assistenten

1. Exposé im Postfach erkannt → `akquise_expose` mit `datei_url`, `dateiname`, `groesse`, `mime`, `quelle`, `vorgang_ref` (oder `text`).
2. `so_sagen` als Aufgabe bzw. Nachricht nennen („eingelesen, Quick-Check …, anlegen oder Marktpreisindikation?“).
3. „Anlegen“ → `akquise_anlegen` `{ vorgang }` → Rückfrage zeigen → nach dem Ja `naechster_aufruf` aus `structuredContent`.
4. „Marktwert“ → `marktpreis_ohne_objekt` mit den `arguments` aus `naechste_aufrufe` → Preis nennen → nach dem Ja `naechster_aufruf`.
5. Die Dateien des Hubs (Drive-Ordner Akquise) bleiben beim Hub. In DealPilot liegt das Original im Ordner Akquise der Ablage.
6. **Aufgabe „Exposé geprüft“ (seit v6130):** `gesamturteil.saetze` und `so_sagen` als Text, `links.app` als Absprung in die App, `links.ansicht` als Absprung in Claude. Mit `offerte`: Knopf „Offerte als Mail“ → `mail_entwerfen { an: Absender-E-Mail, betreff: offerte.betreff, text: offerte.text, ref: pipeline_id }` (Hub 0.43.0, `structuredContent.entwurf.id`), `[Ihr Name]` ersetzen, gesendet wird erst nach dem Ja. Ohne `offerte`: `offerte_grund` zeigen. Mit `miete_annahme.angenommen`: `miete_annahme.hinweis` mit nennen.
7. Fehlen Angaben (`fehlende_angaben`, meist der nicht umlagefähige Anteil): den Nutzer fragen und `quickcheck_auswertung` mit `naechste_aufrufe[…].arguments` plus seinen Angaben aufrufen, das Ergebnis trägt dieselben Felder unter `verhandlung` (`urteil`, `zielkaufpreis`, `verhandlungsspanne`, `offerte`, `offerte_grund`, `preis_passt`). Hat der Hub die Angaben schon (Vorgaben des Nutzers), gleich `akquise_expose` mit `angaben`.
8. **Marktpreisindikation automatisch:** nur, wenn der Nutzer in DealPilot unter Einstellungen › Darstellung › Quick-Check „Marktpreisindikation bei Akquise-Exposés automatisch abrufen“ eingeschaltet hat (Vorgabe aus, Merker `dp_akquise_mpi_auto` am Konto). Die Einstellung ist die Zustimmung (vermerkt am Vorgang und in der Kostenfreigabe als `einstellung_akquise`), je Anschrift einmal, ohne Kontingent nur ein Hinweis, die Freigabe-Regel „nie“ gilt weiter. Ist sie aus, bleibt der Weg über `marktpreis_ohne_objekt` mit Preisansage und Ja.

### 9f. Exposé aus dem Postfach dem angefragten Fall zuordnen (seit v7140/v7150, 09.12.2026)

Marcel 09.12.2026: mit Makler-Hub läuft die Akquise über das private Postfach im Hub, ein Exposé wandert von dort in den Akquise-Fall.

**Wunsch an den Hub (Schnittstelle, im Hub zu bauen):** bei jeder Mail, die der Hub als Exposé erkennt, `akquise_expose` wie in 9e aufrufen und
zusätzlich den **Betreff** (`betreff`, bis 300 Zeichen) und, wenn kein Anhang da ist, den Mailtext (`text`) mitgeben. Jede Anfrage von DealPilot
trägt eine Kennung `DP-xxxxxx` (die ersten sechs Hex-Zeichen der pipeline_id). Antwortet der Anbieter, steht sie meist im Betreff („AW: …“).

DealPilot ordnet in dieser Reihenfolge zu: `pipeline_id` → derselbe Einlese-Vorgang → **Kennung** → Inserats-Link bzw. -Id → Anschrift → Absender-Domain
→ PLZ und Preis → **Zahlen** (Kaufpreis ±1,5 %, Wohnfläche ±3 %, Zimmer, PLZ oder Ort, Objektart, nur angefragte Fälle, nur mit Güte hoch).

Neu in der Antwort, wenn unklar ist, zu welchem angefragten Fall das Exposé gehört (`structuredContent`):

| Feld | Bedeutung |
|---|---|
| `pipeline_id` | `null`, es wird **kein** neuer Fall angelegt |
| `zuordnung_unklar` | `{ text, kandidaten: [{ pipeline_id, titel, kennung, treffer }] }` |
| `pipeline.naechste_aufrufe` | je Kandidat `akquise_expose { einlesen_vorgang, pipeline_id }`, dazu `{ einlesen_vorgang, neuer_fall: true }` |
| `pipeline.aufgabe_vorschlag` | `{ titel: "Exposé zuordnen: …", notiz, ref: <Einlese-Vorgang> }` |

Der Hub legt daraus seine Aufgabe „Exposé zuordnen“ an und ruft nach der Antwort des Nutzers den passenden Aufruf. Meldung an den Nutzer bei Eingang:
`so_sagen` als Nachricht bzw. Aufgabe.

**Für wen:** die Zuordnung über die Zahlen und die Marke im Postfach hängen an `services/akquisePostfach.js` (Umgebung `AKQUISE_POSTFACH_MODUS`:
`immer` mit verknüpftem Hub, `investor` nur mit Linie Investor, `merkmal` nur mit Plan-Merkmal `akquise_postfach`, `aus`). **Vorgabe seit v7170
`investor`** (Marcel 09.12.2026: Akquise = Investor-Linie). Die Kennung ordnet in jedem Modus zu.

## 10. Akquise-Pipeline, Wächter, Einstellung, Datei öffnen (seit v6150, 04.12.2026)

Marcel 04.12.2026: „Dass wir das alles fremd steuern können.“ Ein Akquise-Fall läuft
`treffer → angeschrieben → expose_erhalten → geprueft → entschieden (anlegen | verwerfen)`. Quelle: ImmoMetrica-Wächter, Exposé (`akquise_expose`)
oder von Hand. DealPilot ruft dabei selbst Werkzeuge des Hubs (Richtung DealPilot → Hub, `services/mcpHub.js`), wenn das Konto verknüpft ist:
`aufgabe_anlegen { titel, faellig?, notiz?, link?, ref, status_bei_erledigt?, entscheidung_bei_erledigt? }` mit **`ref = pipeline_id`** und, nur mit bekanntem
Empfänger, `mail_entwerfen { an, betreff, text, ref }` (nur Entwurf, `ref = pipeline_id`). Ohne verknüpften Hub ist der offene Fall selbst die Aufgabe in DealPilot.

**Stand Hub 0.43.0 (live, abgeglichen mit DealPilot v6150b, 04.12.2026):**

| Aufgabe | wer legt sie an | `status_bei_erledigt` | warum |
|---|---|---|---|
| „Anbieter anschreiben: …“ (neuer Treffer des Wächters, `akquise_fall_anlegen`) | DealPilot per `aufgabe_anlegen` | `angeschrieben` | Abhaken heißt: Anfrage ist raus |
| „Preis gesenkt um x % auf y €“ (auch unter Zielpreis) | **der Hub** aus dem Ereignis `immometrica.preis_gesenkt` / `unter_zielpreis` (`ref = pipeline_id` des Ereignisses) | entscheidet der Hub | DealPilot legt dazu **keine** Aufgabe an (Regel gegen Doppelungen) |
| „Exposé prüfen“ | der Hub (`ref = pipeline_id` aus `akquise_expose`) | keiner | der Fall steht nach `akquise_expose` schon auf `geprueft` bzw. `expose_erhalten` |
| „Wie weiter mit …?“ (`aufgabe_vorschlag` bzw. in DealPilot) | DealPilot (Hub-Kanal: Vorschlag) | **keiner, Feld weggelassen** | anlegen oder verwerfen ist eine bewusste Entscheidung: `entschieden/anlegen` braucht ein DealPilot-Objekt mit eigener Rückfrage (`akquise_anlegen`), `verwerfen` beim bloßen Abhaken würde einen womöglich guten Fall still schließen. Der Hub-Assistent fragt Marcel und ruft dann `akquise_anlegen` bzw. `akquise_verwerfen` |
| „Exposé prüfen: Angaben ergänzen für …“ | DealPilot (Hub-Kanal: Vorschlag) | **keiner, Feld weggelassen** | der Fall rückt erst mit den Angaben vor (`akquise_expose` mit `angaben` bzw. `quickcheck_auswertung`) |

DealPilot schickt `status_bei_erledigt` nur mit gültigem Status und nie `entschieden` ohne `entscheidung_bei_erledigt: "verwerfen"` (`entschieden/anlegen` braucht
ein Objekt und kommt deshalb nie vom Abhaken). Der Hub rät nie: fehlt das Feld, setzt er beim Abhaken keinen Status.

### 10a. Werkzeuge

| Werkzeug | Stufe | Eingabe | liefert |
|---|---|---|---|
| `akquise_pipeline` | lesen | `{ pipeline_id?, status?, entschiedene?, max? }` | Board: `spalten [{ status, wort, naechster_schritt, anzahl, faelle [Karte] }]`, `offen`, `aufgaben_im_hub`. Mit `pipeline_id`: `fall` (Karte mit `gesamturteil`, `offerte`, `verhandlungsspanne`, `marktspanne`, ganzer Verlauf) |
| `akquise_status_setzen` | schreiben | `{ pipeline_id, status, entscheidung?: "anlegen"\|"verwerfen", objekt_id?, grund? }` | Rückfrage (Abschnitt 5a), nach dem Ja `{ ok, fall }`. Gleicher Status: `ok: true, unveraendert: true` ohne Token. `entschieden` + `anlegen` nur mit Objekt (sonst Hinweis auf `akquise_anlegen` bzw. `immometrica_uebernehmen`) |
| `akquise_verwerfen` | schreiben | `{ pipeline_id, grund? }` | wie oben, Status `entschieden`, Entscheidung `verwerfen`, Grund im Verlauf. Wieder öffnen: `akquise_status_setzen` mit `geprueft` |
| `akquise_fall_anlegen` | schreiben | `{ titel?, adresse?, kaufpreis?, kaltmiete_monat?, wohnflaeche?, link?, notiz?, aufgabe? }` | Fall von Hand (Status Treffer), `aufgabe: false` ohne Aufgabe „Anbieter anschreiben“ (die Aufgabe trägt `status_bei_erledigt: "angeschrieben"`) |
| `immometrica_regeln` | lesen | `{}` | `suchauftraege [{ suche_id, name, treffer, aktiv, ziel { max_preis_eur, min_bruttorendite_pct, preissenkung_ab_pct }, letzte_auswertung }]`, `kontingent`, `abgleich_laeuft` |
| `immometrica_regel_setzen` | schreiben | `{ suche_id, aktiv?, max_preis?, min_rendite?, preissenkung_pct? }` (`null` löscht ein Ziel, nicht genannte bleiben) | Rückfrage mit `alt` und `neu`, nach dem Ja `{ ok, aktiv, ziel, abgleich_laeuft }` |
| `einstellung_mpi_automatik` | schreiben | `{ bereich: "quickcheck"\|"akquise", an }` | Rückfrage mit `kosten { je_abruf, einzelpreis_eur, kontingent_rest, ueberbuchen: false, freigabe_regel, text }`, nach dem Ja am Konto gesetzt |
| `ablage_datei_oeffnen` | lesen | `{ datei_id }` | `link` in DealPilot (`?zu=datei&datei=…&konto=…`, Anmeldung im Browser nötig). Kein Dateiinhalt |

Karte: `{ pipeline_id, status, status_wort, entscheidung?, quelle, quelle_wort, titel, adresse?, kaufpreis_eur, kaufpreis_vorher_eur?, preis_aenderung_pct?,
kaltmiete_monat_eur, wohnflaeche_m2, bruttorendite_pct, score?, stufe?, urteil?, link_inserat?, immometrica_id?, suche_id?, expose_vorgang?, objekt_id?, link_objekt?,
aufgabe? { ort: "hub"|"dealpilot", id?|titel? }, entwurf_id?, ziel?, naechster_schritt?, aktualisiert, ereignisse [{ am, art, text }], knoepfe [{ wort, name, arguments } | { wort, link }] }`.

### 10b. Abhaken im Hub (Wunsch Hub 0.40.0, Punkt 4, Stand Hub 0.43.0)

Hakt Marcel eine Aufgabe mit `ref` **und** `status_bei_erledigt` ab, ruft der Hub `akquise_status_setzen { pipeline_id: ref, status: status_bei_erledigt }`
(mit `entscheidung_bei_erledigt`, falls gesetzt) auf, genau mit diesem Status, und sendet den `naechster_aufruf` sofort zurück. Ergebnis im Hub
`{ aufgabe, dealpilot: { gemeldet, status } }`. Ohne `status_bei_erledigt` meldet der Hub beim Abhaken nichts an DealPilot. Das Werkzeug ist schreibend und läuft durch dasselbe
Einmal-Token-Tor wie jedes andere (kein Sonderweg): erster Aufruf → `naechster_aufruf` in `structuredContent` → der Hub sendet ihn sofort zurück. Das Abhaken ist das
Ja des Nutzers. Der Token gilt 30 Minuten, einmal, nur im Hub-Kanal und nur für genau diese Argumente. Statusübergänge kosten nie etwas und löschen nichts.
Zuordnung: siehe Tabelle oben in Abschnitt 10. „Anbieter anschreiben“ → `angeschrieben`, „Exposé prüfen“ und „Angaben ergänzen“ → nichts, „Wie weiter mit …?“
→ nichts beim Abhaken, nach Marcels Wahl `akquise_anlegen` (Objekt) oder `akquise_verwerfen`.

### 10c. `akquise_expose` (Ergänzung)

- Neue Eingaben: `pipeline_id` (gewinnt immer, z. B. aus `ref` der Aufgabe „Anbieter anschreiben“ oder aus `ref` der letzten ausgehenden Mail an diese Adresse,
  Hub 0.43.0) und `absender` (Adresse oder Domain, klein geschrieben, gemerkt wird nur die Domain).
- `aufgabe_vorschlag { titel, notiz, link, ref }`: seit v6150b bewusst **ohne** `status_bei_erledigt` und `entscheidung_bei_erledigt` (beide Titel, siehe Tabelle in 10).
- Offerte: `mail_entwerfen { an: Absender-E-Mail, betreff, text: offerte.text, ref: pipeline_id }` → `structuredContent.entwurf.id`. Die Argumente stehen fertig in
  `naechste_aufrufe` (Eintrag `mail_entwurf`, `werkzeug_im_hub: "mail_entwerfen"`).
- Neue Ausgabe **oben** in `structuredContent`: `pipeline_id`, dazu `pipeline { pipeline_id, zugeordnet_ueber: "pipeline_id"|"vorgang"|"inserat"|"anschrift"|"absender"|"plz_und_preis"|"neu",
  neu, status, status_wort, aufgabe, aufgabe_vorschlag { titel, notiz, link, ref } }`. Im Hub-Kanal legt DealPilot **keine** Aufgabe an (der Hub legt „Exposé prüfen“ mit
  `ref = pipeline_id` selbst an), `aufgabe_vorschlag` liefert Titel und Notiz („Wie weiter mit …?“ mit Gesamturteil und Offerte, bzw. „Exposé prüfen: Angaben ergänzen“).
- Ist die Einstellung `dp_akquise_mpi_auto` aus: `einstellung_mpi { frage, kosten, naechster_aufruf { name: "einstellung_mpi_automatik", arguments: { bereich: "akquise", an: true } } }`.
  Nur nach dem Ja des Nutzers senden, das Werkzeug fragt dann noch einmal mit den Kosten zurück. Hub 0.43.0: der Hub schreibt `einstellung_mpi.frage` als
  „Frage von DealPilot: …“ in die Aufgabennotiz, bei Ja ruft der Hub-Assistent `dp_einstellung_mpi_automatik` mit Bestätigung (Einmal-Token wie 5a).
- `akquise_anlegen` und `immometrica_uebernehmen` stellen den Fall nach dem Anlegen selbst auf `entschieden` (`anlegen`) und geben `pipeline_id` zurück.
- `immometrica_treffer`: je Angebot `in_akquise { pipeline_id, status }`, wenn es schon einen Fall gibt.

### 10d. Wächter (Takt)

Der Wächter ruft selbst nichts bei ImmoMetrica ab. Er wertet den vorhandenen Abgleich aus (`services/immometricaFlow.js`, `takt('immometricaFlow')`, nur mit
`FLOW_IMMOMETRICA_JOB=an`). Konten mit aktiver Regel kommen zum Abgleich dazu und fragen nur ihre überwachten Suchen ab. Bei 95 Prozent des Monatskontingents
(Tarif 600) hält der Abgleich an. Höchstens 25 neue Fälle je Suche und Lauf. Treffer (Ziel erreicht, ohne Preis-Ereignis): neuer Fall `treffer` + Aufgabe
„Anbieter anschreiben: …“ mit Link zum Inserat, `ref = pipeline_id`, `status_bei_erledigt: "angeschrieben"` (ImmoMetrica liefert keine Kontaktdaten, deshalb kein
Mail-Entwurf).

**Preissenkung und Zielpreis (seit v6150b, Regel gegen Doppelungen mit Hub 0.43.0):** Für `preis_gesenkt` und `unter_zielpreis` legt DealPilot **keine** Aufgabe
an, die legt der Hub aus dem Ereignis an. Dafür trägt jedes Ereignis die `pipeline_id`: **bevor** das Ereignis gespeichert und gesendet wird, findet DealPilot den
Akquise-Fall des Angebots bzw. legt ihn an (Status Treffer, Quelle Suchauftrag, Preis vorher, Eintrag im Verlauf). Ist das Angebot schon ein DealPilot-Objekt und
gibt es keinen Fall, bleibt `pipeline_id` `null` (kein Akquise-Fall mehr). Für `neu`, `offline`, `wieder_online` wird nur ein vorhandener Fall genannt.

| Weg | Feld |
|---|---|
| Webhook an den Hub (`immometrica.<art>`, HMAC wie bisher) | Body `{ art, suche_id, offer_id, objekt_id, titel, link, preis_alt, preis_neu, senkung_pct, zielpreis, at, ereignis_id, pipeline_id }` |
| Nachholen `GET /api/v1/immometrica/ereignisse?seit=<ISO-Zeit oder Ereignis-Id>` | `ereignisse [{ id, art, suche_id, offer_id, objekt_id, titel, link, preis_alt, preis_neu, senkung_pct, zielpreis, at, pipeline_id }]` (`pipeline_id` = Fall desselben Angebots im Konto, sonst `null`) |

Der Hub verwirft doppelte `ereignis_id`. Eine weitere Preissenkung derselben `offer_id` aktualisiert seine offene Aufgabe (Titel, Fälligkeit, `ref = pipeline_id`).

## 11. Linien aus dem Paket, Abwahl durch den Kunden (seit v6180, 04.12.2026)

Der Hub (ab 0.44.0) übernimmt die Linien aus `GET /hub/konto` → `paket.flow_linien` (`makler`, `privat`, `investor`). Ohne
`investor` sperrt der Hub die Akquise und nimmt keine ImmoMetrica-Ereignisse an.

- **Paket** = Plan-Merkmal `flow_linien` bzw. `makler_hub` (→ `makler`) ∪ Zusatz `flow` je Konto (Admin › Nutzer › Zusatz DealPilot Flow,
  `POST /api/v1/admin/users/:id/zusaetze/flow`, `admin_audit_log`). Freischalten kann nur DealPilot.
- **Abwahl**: der Kunde kann Linien seines Pakets im Claude-Connector abwählen und wieder dazunehmen (`hub_linien`, `hub_linien_setzen`
  mit Einmal-Token, Rückfrage mit den Folgen). Gespeichert in `user_settings` Schlüssel `flow_linien_abwahl`. Eine Linie außerhalb des
  Pakets wird abgewiesen. Schaltet der Admin eine Linie frei, hebt das die Abwahl genau dieser Linie auf.
- **`paket.flow_linien` = Paket ohne Abwahl.** Dieselbe Rechnung gilt in DealPilot für den Hub-Schlüssel (`auth.js`) und
  `requireFlowLinie` (`/immometrica/ereignisse`, `/objects/:id/berechnen`, `/offerte`, Agent, Kosten, Flow-Profil): eine abgewählte Linie
  wirkt in DealPilot sofort.
- **Abgleich**: nach jeder Änderung (Admin oder Kunde) zieht DealPilot den Bereich eines vorhandenen Hub-Schlüssels nach (nie ein neuer
  Schlüssel) und sendet den Webhook `paket.geaendert` mit `{ anlass: "flow_linien", flow_linien }`. Der Hub liest daraufhin
  `GET /hub/konto`. Ohne Webhook greift die Änderung beim nächsten Abruf (täglich und bei jeder Anmeldung).
- Im Hub-Kanal (`/api/v1/hub/mcp`) gibt es `hub_linien` und `hub_linien_setzen` nicht. Die Namen tragen die Vorsilbe `hub_`, sind aber
  DealPilot-Werkzeuge (`mcpHub.EIGENE_MIT_VORSILBE`); ein gleichnamiges Hub-Werkzeug `linien` fällt aus der Liste im Connector.
