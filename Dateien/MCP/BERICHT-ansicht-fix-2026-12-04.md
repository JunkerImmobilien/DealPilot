# ansicht-fix · Keine Ansicht in Claude (04.12.2026)

Befund Marcel, 04.12.2026 mittags: Claude ruft „Quick-Check mit Gesamtauswertung“ und „Marktbericht anzeigen“ auf und schreibt
„der Quick-Check ist oben eingeblendet“, zu sehen ist nichts. Verbindung: **Prod-Connector** `https://app.dealpilot.immo/mcp`,
Claude Desktop.

## 1 · Messung (nur lesend)

**`mcp_protokoll` Prod, Marcels Konto, Berliner Zeit:** 11:33:13 `marktpreis_ohne_objekt_abrufen` ok, 11:33:18
`quickcheck_auswertung` **fehlgeschlagen**, 11:33:24 `hilfe_suchen`, 11:33:29 `quickcheck_auswertung` **fehlgeschlagen**,
11:33:33 `quickcheck_auswertung` ok (21,6 kB Antwort), 11:33:36 `marktbericht_anzeigen` **fehlgeschlagen** (975 Byte, also kein
Bericht geliefert). Das Protokoll führt nur `tools/call`, nicht `resources/read`.

**Caddy-Zugriffsprotokoll** (Claude sendet seit Kurzem die Kopfzeilen `Mcp-Method`, `Mcp-Name`, `X-Anthropic-Client`; Auswertung
über 4 Tage, Prod ab 03.12. 08:08 UTC, Staging ab 03.12. 16:09 UTC):

| | Prod | Staging |
|---|---|---|
| `resources/read` insgesamt | **0** | 3 (alle vom Client `ClaudeAI`) |
| Werkzeugaufrufe aus dem Chat | Client `Cowork` | Client `Cowork` |
| letzte Werkzeugliste (`tools/list`) des Clients `ClaudeAI` | **04.12. 05:59:47 UTC** | 04.12. 06:04:05 UTC |

Auf Staging folgt dem Aufruf eines Ansicht-Werkzeugs aus `Cowork` binnen ein bis zwei Sekunden ein `resources/read` vom Client
`ClaudeAI` (z. B. 08:46:34 `objekt_steckbrief` → 08:46:36 `resources/read ui://dealpilot/auswertung-v6050c.html`). Die Ansicht
wird also über die `ClaudeAI`-Verbindung geholt, mit deren Werkzeugliste.

**Prod hatte zum Zeitpunkt dieser Liste noch gar keine Ansichten:** Commit `7292bf3bf` (Stand bis 06:27:52 UTC) enthält kein
`services/mcp/visuell.js` und kein `ui/`. Die Ansichten kamen mit `60175a228` um 06:27 UTC auf Prod, `quickcheck-v6090` erst um
10:23 UTC. Seit 05:59 UTC hat die `ClaudeAI`-Seite die Prod-Liste nicht neu geholt (nur `server/discover`, das der Server mit
„Method not found“ beantwortet, danach kein neues `initialize`). Ergebnis: Claude kennt auf Prod keine `_meta.ui.resourceUri`,
fragt nie eine Ansicht an, und der Server wird gar nicht gefragt.

> **Ursache: nicht serverseitig.** Die Werkzeugliste, mit der Claude die Ansicht holt, stammt aus der Zeit vor den Ansichten auf
> Prod. Die Desktop-App muss den Connector neu laden (Anleitung unten). Früher (02./03.12.) sah Marcel Ansichten auf **Staging**,
> wo sie seit dem 03.12. liegen.

## 2 · Server geprüft: passt alles zusammen

Am echten Code in beiden Containern (`ressourceLesen`, `listeErgaenzen`) und lokal über `mcpRpc.bearbeiten`:

- Jedes Werkzeug mit Ansicht hat `_meta.ui.resourceUri == openai/outputTemplate` (Prod 10, Staging 11 eigene, dazu `tagesplan`,
  `postfach` mit Hub).
- Jede dieser Adressen steht in `resources/list` und liefert per `resources/read` HTML mit `text/html;profile=mcp-app` und
  `_meta.ui.csp`. Prod: `auswertung-v6050c`, `hochladen-v6050c`, `quickcheck-v6090`, `tagesplan-v6140c`, `postfach-v6140c`.
  Staging zusätzlich `quickcheck-v6170`, `pipeline-v6150`.
- `initialize` meldet `extensions.io.modelcontextprotocol/ui` (unverändert seit v5970).

**Aber eine echte Schwachstelle gefunden:** ältere Namen lieferten „Resource not found“. Gemessen: `Cowork` holte die Prod-Liste
um 10:06 UTC, damals mit `tagesplan-v6140`. Seit 10:31 UTC (v6140c) lieferte Prod diese Adresse nicht mehr. Auf Staging las
`ClaudeAI` heute `auswertung-v5970` und `auswertung-v6030`, Namen, die der Server seit Tagen nicht mehr kennt. Jede Umbenennung
(v6050c, v6090, v6140c, v6170) erzeugt für Stunden einen Host mit veralteter Adresse.

## 3 · Änderung

`backend/src/services/mcpRpc.js` (`ansichtAlias`, `ansichtAktuell`): `resources/read` für `ui://dealpilot/<stamm>-v<nr>.html`, die
es nicht mehr gibt, liefert die aktuelle Fassung desselben Stamms (auswertung, hochladen, quickcheck, pipeline, tagesplan,
postfach) unter der angefragten Adresse. Nicht in `resources/list`. Unbekannter Stamm und fremder Namensraum bleiben „not found“.

## 4 · Prüfer

`tools/mcp-visuell-pruefen.mjs`, neuer Block: jede Ansicht-Adresse aus `tools/list` (eigene Werkzeuge plus `tagesplan`/`postfach`
mit nachgebautem Hub) steht in `resources/list`, ist per `resources/read` lesbar (gleiche uri, Mimetype, HTML, csp),
`resourceUri == openai/outputTemplate`; jede `ui://`-Adresse aus `resources/list` lesbar; ältere Namen liefern die aktuelle
Fassung; Gegenprobe fremder Stamm. **Gegenprobe Alias ausgeschaltet → ROT** (7 Adressen).

| Prüfer | Staging | main (Prod) |
|---|---|---|
| mcp-visuell | 106 grün, `--live` 133 grün | 106 grün |
| mcp-pruefen | 152 | 152 |
| mcp-werkzeuge | 83 | 83 |
| mcp-quickcheck | 62 | 62 |
| mcp-tagesplan | 150 | 150 |
| mcp-postfach | 96 | 96 |
| mcp-pipeline | 82 | (auf main nicht vorhanden) |

## 5 · Stand

- **Staging:** `478a2e446` + `cd3fd8ae1`, Backend neu gebaut, im Container nachgemessen: `auswertung-v5970`, `quickcheck-v6090`,
  `tagesplan-v6160` liefern die aktuelle Fassung, `fremd-v1` −32002.
- **Prod:** Cherry-pick auf `cf479aeeb` → `6379d385e` + `47c44ffef`. Vorher gesichert und angesehen:
  `/root/backups/haupt-20261204-1045-ansichtfix.sql.gz` (7,4 MB), `/root/backups/mb-20261204-1045-ansichtfix.sql.gz` (32 MB).
  Backend neu gebaut, healthy, nachgemessen wie Staging (dazu `tagesplan-v6140c` direkt).

## 6 · Was Marcel tun muss

Die Claude Desktop-App hat die Werkzeugliste von DealPilot (Prod) zuletzt heute früh um 06:59 Uhr geholt, bevor die Ansichten auf
Prod waren. Sie muss sie neu holen:

1. **Claude Desktop ganz beenden** (auch das Symbol in der Taskleiste unten rechts: Rechtsklick › Beenden) und neu starten.
   Heute früh hat genau der Start die Liste geholt (05:59 UTC Prod, 06:04 UTC Staging).
2. **Neuen Chat** beginnen (ein laufender Chat behält seine alte Liste).
3. Hilft das nicht: Einstellungen › Konnektoren › DealPilot › Trennen, dann wieder Verbinden (mit DealPilot anmelden).
4. Test: „Zeig mir den Steckbrief von Objekt …“. Die Ansicht muss erscheinen.

Ob es gewirkt hat, sieht man im Caddy-Protokoll auf Prod: erst ein `tools/list` mit `X-Anthropic-Client: ClaudeAI`, nach dem
Werkzeugaufruf ein `resources/read` mit `Mcp-Name: ui://dealpilot/…`.

Zu den Fehlschlägen um 11:33: zwei `quickcheck_auswertung` mit `ok:false` (1,7 kB und 3,4 kB Antwort, der dritte Aufruf mit
21,6 kB war die Auswertung) und `marktbericht_anzeigen` mit `ok:false` (975 Byte). Den Grund führt das Protokoll nicht; die
Größen passen zu einer Rückmeldung statt eines Ergebnisses (nicht gemessen). Für die fehlende Ansicht spielt das keine Rolle: auch
nach dem erfolgreichen Aufruf kam kein `resources/read`.

## 7 · Offen

- **`server/discover`** (MCP 2026-07-28, SEP-2575, „Servers MUST implement“): Claude fragt es bei jedem Start und alle paar
  Minuten, DealPilot antwortet „Method not found“ (HTTP 200), Claude fällt auf `initialize` zurück. Funktioniert, ist aber nicht
  mehr spezifikationsgemäß. Eigenes Paket, nicht in diesem Fix; Antwort wäre `supportedVersions`, `capabilities` (mit
  `extensions.io.modelcontextprotocol/ui`), `instructions`.
- Der Server kann Claude nicht zum Neuladen bewegen (`listChanged: false`, kein Benachrichtigungskanal). Nach künftigen
  Umbenennungen fängt der Alias veraltete Adressen ab; eine Liste, die gar keine Ansicht kennt, nicht.
