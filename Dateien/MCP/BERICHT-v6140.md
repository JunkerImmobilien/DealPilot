# v6140 · Tagesplan des Hubs im Connector: Termine und Aufgaben als Ansicht

Stand 04.12.2026. Auftrag Marcel 04.12.2026: Aufgaben und Termine im Connector als Visualisierung, abhaken, verschieben mit
Grund, löschen, Notizen. Staging ausgerollt, **Prod nicht angefasst**. Der echte Hub wurde nicht angesprochen (Staging hat kein
`HUB_MCP_SECRET`), geprüft ist gegen einen Nachbau mit dem Schema des Makler-Hubs 0.38.0.

## Gebaut

| Teil | Datei:Zeile |
|---|---|
| Werkzeug `tagesplan {tag?}`, lesend, Eintrag nur mit verknüpftem Hub, der `tagesliste` anbietet | `backend/src/services/mcp/tagesplan.js:50` (`eintrag`) |
| Aufbereitung: Termine sortiert (ganztägig zuerst), Überschneidungen, Aufgaben nach überfällig, heute, morgen, später, erledigt, Zählung, angebotene Aktionen | `tagesplan.js:95` (`aufbereiten`) |
| `so_sagen` | `tagesplan.js:163` |
| Text-Rückfall (Markdown-Tabellen mit nr, dazu JSON) | `tagesplan.js:183` (`markdown`), `:203` (`antwort`) |
| Hinweise ohne Hub (nicht verknüpft, ohne Secret, ohne `tagesliste`, Ausfall) mit `integration_einrichten` (art `makler_hub`) | `tagesplan.js:211`, Texte `:217` |
| Ansicht `ui://dealpilot/tagesplan-v6140.html` | `backend/src/services/mcp/ui/tagesplan.html` (Anzeige Z. 119, Termine 142, Aufgaben 186, Ablauf je Aktion 261 bis 296, Löschen 298, Ziehen 366, Host 393) |
| Anbindung | `backend/src/services/mcpRpc.js:17` (require), `:150` (tools/list), `:154`/`:158` (Ressource), `:179` (tools/call), `:300` (`tagesplanAufruf`) |
| gemeinsame Rechteprüfung für hub_ und tagesplan | `mcpRpc.js:233` (`_hubPruefen`) |
| Einmal-Token-Tor für destruktive Hub-Werkzeuge | `mcpRpc.js:249` (`_hubTor`), Aufruf in `hubAufruf` Z. 268 |
| structuredContent des Hubs wird mitgenommen und pseudonymisiert | `backend/src/services/mcpHub.js:142` (`aufrufen`), `mcpRpc.js:292` |
| Feld `bestaetigung` im Schema destruktiver Hub-Werkzeuge | `mcpHub.js:121` (`_schemaMitToken`) |
| Prüfer | `tools/mcp-tagesplan-pruefen.mjs` |

Der Ressourcenname trägt die Versionsnummer (`tagesplan-v6140.html`) wie die übrigen Ansichten, damit ein Host keine alte
Fassung aus dem Zwischenspeicher zeigt. Das Werkzeug steht bewusst **nicht** in `mcpWerkzeuge.js`: es hängt am Hub (Liste und
Rechte wie die hub_-Werkzeuge, auch für ein Konto nur mit Hub ohne `mcp_lesen`) und soll nicht über den Hub- oder Alexa-Kanal
zurück in den Hub laufen. `SERVER_VERSION` in `mcpRpc.js` ist unverändert (geteilte Zeile).

## Ablauf

1. `tagesplan` prüft wie jedes hub_-Werkzeug (Schalter `MCP_HUB_MIN_PLAN`, Verknüpfung, Werkzeugliste des Hubs), ruft im Hub
   `tagesliste` über den signierten Weg aus `mcpHub.js`, pseudonymisiert das Ergebnis mit denselben Regeln wie alle Hub-Ergebnisse
   (`namenFelder`) und bereitet es auf. Antwort: Markdown, JSON, `structuredContent`, Ansicht über `_meta.ui`.
2. **Knöpfe der Ansicht** (nur die, deren hub_-Werkzeug der Hub für das Konto listet, `aktionen`):

| Knopf | hub_-Werkzeug | Argumente |
|---|---|---|
| Kästchen an der Aufgabe | `hub_aufgabe_erledigt` | `{nr, erledigt: true}` bzw. `false` zum Wiederöffnen |
| Verschieben (Datum, Grund) | `hub_aufgabe_verschieben` | `{nr, faellig, grund?}` |
| Notiz (Aufgabe) | `hub_aufgabe_aendern` | `{nr, notiz}` |
| Ändern (Titel, Fälligkeit, nur geänderte Felder) | `hub_aufgabe_aendern` | `{nr, titel?, faellig?}` |
| Erledigt, Nicht stattgefunden (Grund), Verschoben (Grund) | `hub_termin_status` | `{nr, status, grund?}` |
| Notiz (Termin) | `hub_termin_notiz` | `{nr, text}` |
| Löschen | `hub_loeschen` → Rückfrage in der Ansicht → `hub_loeschen_bestaetigen` | `{aufgaben:[nr]}` bzw. `{termine:[nr]}`, dann `{id, bestaetigt:true}` |
| Ziehen auf Heute, Morgen, Später | öffnet Verschieben mit dem Zieldatum (Später = Tag plus 7) | |
| ‹ › Heute, Neu laden | `tagesplan {tag}` | |

   **Jede Aktion:** erst `tagesplan` neu (die nr des Hubs gilt für die letzte Liste), den Eintrag über seine `id` suchen und dessen
   nr nehmen, dann genau ein hub_-Werkzeug, danach `tagesplan` neu. Steht der Eintrag nicht mehr in der Liste, wird nichts gesendet.
3. **Löschen zweistufig plus Token:** `hub_loeschen` löscht nicht und liefert `loeschen.id`. Die Ansicht zeigt, was gelöscht würde
   („Ja, löschen“ oder Abbrechen). Nach dem Ja geht `hub_loeschen_bestaetigen` hinaus. Weil der Hub es als `destructiveHint`
   führt, hält DealPilot den ersten Aufruf an (`bestaetigung_noetig`, `naechster_aufruf` mit Einmal-Token, 30 Minuten, einmal,
   an Werkzeug, Argumente, Konto und Verbindung gebunden, v6020) und die Ansicht sendet nach demselben Klick genau diesen
   `naechster_aufruf`. Das Modell muss im Chat dagegen erst fragen. Gilt für jedes destruktive Hub-Werkzeug, nicht nur für dieses.
4. Lässt der Host keine Werkzeugaufrufe aus der Ansicht zu, geht die Bitte als `ui/message` in den Chat.
5. Fenster schließen nur mit ×, Abbrechen oder Esc (kein Klick daneben).

## Rechte

`tagesplan` ist lesend und frei, sobald der Hub verknüpft ist und `tagesliste` anbietet (dieselbe Prüfung wie die hub_-Werkzeuge,
bei jedem Aufruf neu). Schreiben läuft ausschließlich über die hub_-Werkzeuge mit deren Annotations, Platzhalter-Rücktausch und,
bei `destructiveHint`, dem Einmal-Token-Tor.

## Datenschutz

Namen in Titeln, Orten und Notizen kommen als Platzhalter an (Text, structuredContent und Ansicht), z. B.
„Rückruf Herr [Name 2] wegen Besichtigung“. Sendet die Ansicht einen Titel mit Platzhalter zurück, tauscht `mcpRpc` ihn vor dem
Hub zurück (gemessen: der Hub speichert den Klartext). Ein unbekannter Platzhalter oder einer aus einer anderen Verbindung wird
abgewiesen, der Hub nicht gerufen. Straßen Dritter werden zu `[Anschrift n]` (eigene Objektanschriften bleiben, wie überall).
Neu seit v6140: der `structuredContent` eines Hub-Ergebnisses ging bisher gar nicht hinaus, jetzt pseudonymisiert.

## Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `node tools/mcp-tagesplan-pruefen.mjs` (neu) | sauber, 82 Punkte |
| `mcp-werkzeuge-pruefen` | sauber, 83 |
| `mcp-bestaetigung-pruefen` | sauber, 67 |
| `hub-dp-pruefen` | grün, 68 |
| `mcp-pruefen` | sauber, 152 |
| `mcp-schwaerzen-pruefen` | sauber, 69 |
| `mcp-visuell-pruefen` | 98 von 98 |
| `mcp-integrationen-pruefen` | sauber, 79 |

Der neue Prüfer: A Liste (nur mit Hub und `tagesliste`, lesend, `_meta.ui`), B Ansicht ohne externe Quellen, ohne fremdes Logo,
ohne – und ; im sichtbaren Text, C Aufbereitung (Reihenfolge, Überschneidung, Gruppen, `so_sagen`, Tabellen mit nr), D
Pseudonymisierung mit Rücktausch, E Hinweise ohne Verknüpfung, ohne Secret, ohne `tagesliste`, F Löschen zweistufig mit Token
(ohne Token, geänderte Argumente, andere Verbindung, zweimal), G die Ansicht im echten Chrome mit nachgebautem Host (CDP): jede
Aktion als `tagesplan → hub_… {nr} → tagesplan` und trifft die richtige `id`, auch nachdem `hub_aufgaben` die nr verschoben hat,
Löschen mit Abbrechen und Ja, Ziehen, Esc, Folgetag, Host ohne Werkzeugaufruf. Gegenproben: eine veraltete nr trifft den falschen
Eintrag, ohne `destructiveHint` führt der erste Aufruf aus.

Bilder (lokal gerendert, erfundene Daten, nicht committet): `Dateien/MCP/v6140/tagesplan-1280.png`, `tagesplan-800.png`,
`tagesplan-600.png`, `tagesplan-390.png`, `tagesplan-390-dunkel.png`.

## Mails (Punkt 3)

Nicht gebaut. Ob der Hub für `mails_suchen` bzw. `mail_lesen` structuredContent liefert, ließ sich nicht messen: Staging hat kein
`HUB_MCP_SECRET`, und der echte Hub wird bewusst nicht mit eigenen Secrets angesprochen. In der vorliegenden Hub-Doku steht dazu
nichts. **Frage an die Hub-Sitzung:** liefert `mails_suchen`/`mail_lesen` structuredContent, und in welchem Schema? Gebraucht
würde je Mail `{ nr, id, von: {name, email}, an, betreff, datum, vorschau, gelesen, anhaenge: [{name, groesse}], vorgang }`, bei
`mail_lesen` dazu `text` und die Werkzeuge für Antwortentwurf und Zuordnung. Der Weg ist seit v6140 offen
(`hubAufruf` gibt den structuredContent pseudonymisiert weiter), die Ansicht wäre ein Modul wie `tagesplan.js`.

## Offen

1. Abnahme in Claude mit dem echten Connector und verknüpftem Hub (Prod oder Staging mit Secret): erscheint die Ansicht, wirken die
   Knöpfe, passt die Höhe.
2. Ziehen und Ablegen ist für die Maus gebaut, auf dem Handy gelten die Knöpfe.
3. Termine verschieben (neue Uhrzeit) bietet das Hub-Schema nicht, nur den Status „verschoben“ mit Grund.

## v6140c · Ansicht im echten Test, Berliner Zeit, Preissenkungen (04.12.2026)

Befund aus Marcels Test in Claude (Prod, verknüpfter Makler-Hub): keine Ansicht, nur Text; Uhrzeiten eine Stunde zu früh;
19 von 21 Aufgaben sind ImmoMetrica-Meldungen „Preis gesenkt um …“.

### Ursache der fehlenden Ansicht

Gemessen im Protokoll auf Prod (`mcp_protokoll`, nur lesend): um 11:07:05 rief Claude **`hub_tagesliste`** (das Hub-Werkzeug
selbst, ohne Ansicht, liefert Markdown plus JSON), erst um 11:10:14 `tagesplan`. Beide standen in `tools/list`, das Modell nahm das
rohe Hub-Werkzeug. Die Listeneinträge selbst sind gleich gebaut: am echten Code verglichen tragen `tagesplan` und der funktionierende
`objekt_steckbrief` dieselben Felder (`_meta`, `annotations`, `description`, `inputSchema`, `name`, `outputSchema`, `title`) und
dieselben `_meta`-Schlüssel (`ui.resourceUri`, `ui.visibility [model, app]`, `openai/outputTemplate`); `resources/list` und
`resources/read` (mimeType `text/html;profile=mcp-app`, `_meta.ui.prefersBorder`, `csp`) ebenso. Ein Fehler im Meta war also
nicht die Ursache. Ob die Ansicht beim zweiten Aufruf (11:10) in Claude erschien, ist vom Server aus nicht messbar.

Behoben:
- `hub_tagesliste` steht nicht mehr in `tools/list`, solange `tagesplan` gelistet ist (`mcpRpc.js:153`).
- Ruft ein Chat mit älterer Liste trotzdem `hub_tagesliste`, läuft es über die Tagesplan-Aufbereitung (`mcpRpc.js:185`).
- Anleitung des Servers: Tagesübersicht über `tagesplan`, nicht über `hub_termine`/`hub_aufgaben` (`mcpRpc.js:102`).
- Ansicht unter neuem Namen `ui://dealpilot/tagesplan-v6140c.html` (`tagesplan.js:26`), damit kein Host eine alte Fassung hält.

**Postfach (v6160) hatte denselben Aufbau:** `hub_mails` stand neben `postfach`. Gleich behoben: `hub_mails` nicht gelistet, solange
`postfach` da ist, ein Aufruf von `hub_mails` mit Argumenten, die `postfach` versteht, läuft über `postfach`, Anleitung nennt
`postfach`. Mail-Datum in Berliner Zeit (`postfach.js` `datumText`, Ansicht `datumText`). Neue Namen:
`ui://dealpilot/tagesplan-v6140c.html` (vorher `-v6160`) und `ui://dealpilot/postfach-v6140c.html` (vorher `-v6160`). In der Ansicht
nimmt „Termin verschieben“ (v6160) Datum und Uhrzeit jetzt ebenfalls in Berliner Zeit vor.

### Berliner Zeit

Der Hub liefert Termine in UTC (`2026-12-04T08:00:00Z`). `berlin()` (`tagesplan.js:87`) rechnet Zeitpunkte mit Zone über
`Intl.DateTimeFormat` mit `timeZone: 'Europe/Berlin'` um, unabhängig von der Container-Zeitzone; ohne Zone bleibt der Text Ortszeit.
Gilt für Zeitleiste, Überschneidungen, `so_sagen`, Tabelle und die Fälligkeit (`faellig_tag`), ganztägige Termine werden nicht
verschoben. Neu je Termin `zeit_von`, `zeit_bis`, im Ergebnis `zeitzone`. Die Ansicht nimmt beim Ändern `faellig_tag`.

### Preissenkungen aus ImmoMetrica

Erkennung am Titel („Preis gesenkt|reduziert …“) oder an `art`/`typ`/`kategorie` (`tagesplan.js:117`). Sonstige Aufgaben obenauf,
Preissenkungen als eigene zugeklappte Gruppe „Preissenkungen n“ mit Knopf „alle erledigt“ (`ui/tagesplan.html:203`): Rückfrage in
der Ansicht, nach dem Ja einmal `tagesplan` neu, dann je Meldung `hub_aufgabe_erledigt {nr, erledigt: true}` mit der nr dieser
Liste, zum Schluss neu laden (`ui/tagesplan.html:342`). `so_sagen`: „Heute 2 Termine, 2 Aufgaben, dazu 19 Preissenkungen aus
ImmoMetrica.“ (`tagesplan.js:222`), Text-Rückfall mit eigener Tabelle. Neu in `anzahl`: `preissenkungen`, `aufgaben_sonst_offen`,
`ueberfaellig_sonst`.

### Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `mcp-tagesplan-pruefen` (Teil H neu: Meta wie Steckbrief, hub_tagesliste, Zeitzone Winter/Sommer/Umstellung/Container-TZ UTC, New York, Tokio, Preissenkungen, Browser: Gruppe, Abbrechen, Ja hakt genau 19 ab) | sauber, 149 |
| `mcp-werkzeuge-pruefen` | sauber, 83 |
| `mcp-bestaetigung-pruefen` | sauber, 67 |
| `hub-dp-pruefen` | grün, 68 |
| `mcp-pruefen` | sauber, 152 |
| `mcp-schwaerzen-pruefen` | sauber, 69 |
| `mcp-visuell-pruefen` | 98 von 98 |
| `mcp-integrationen-pruefen` | 78 von 79, rot nur „Buster sprung.js v5990 in index.html“ (aus v6150, nicht aus diesem Paket) |
| `mcp-postfach-pruefen` (v6140c-Punkte: Meta, hub_mails, Datum) | sauber, 91 |

Bilder (erfundene Daten, nicht committet): `Dateien/MCP/v6140c/tagesplan-1280-zu.png`, `tagesplan-1280-auf.png`,
`tagesplan-390.png`, `tagesplan-390-auf.png`.

### Offen

Abnahme in Claude: neuen Chat öffnen (die Werkzeugliste wird je Chat geholt), „Was steht heute an?“. Erscheint die Ansicht weiter
nicht, obwohl `tagesplan` gerufen wurde, den Connector in Claude einmal trennen und neu verbinden (Claude könnte die Ansichten der
Verbindung zwischenspeichern, nicht gemessen).

### Nachtrag v6140c: Makler-Hub 0.42.0

- **Ganztägig:** der Hub liefert `start` als Berliner Mitternacht in UTC (Vortag 23:00Z). `tagVon()` rechnet jetzt auch dort in
  Berlin, der Tag stimmt (vorher wäre der Vortag herausgekommen). Neu je Termin `datum`, `datum_text`.
- **Entwurf** `{ entwurf: { id, an, an_name, betreff, text, antwort_auf, postfach } }`: `an_name` lief ungeschwärzt durch (gemessen
  im Nachbau, Klarname im structuredContent). `mcpSchwaerzen.js` führt `von_name` und `an_name` jetzt als Personenfeld. Die Ansicht
  zeigt „an_name <an>“.
- **Exposé an DealPilot** `{ expose: { nr, pipeline_id, ergebnis, naechste_aufrufe[] } }`: „Quick-Check ansehen“ ruft
  `quickcheck_auswertung` mit den Argumenten aus `naechste_aufrufe` direkt aus der Ansicht auf und zeigt Score, Einschätzung,
  Bruttorendite und Zielkaufpreis im Postfach. Nur wenn der Host keine Werkzeugaufrufe erlaubt, geht die Bitte in den Chat.
- **entwurf_senden** mit `destructiveHint: true` (dazu weiter `TOR_IMMER`). Konflikt bei `termin_verschieben` wie v6160.
- Nachbau in `mcp-postfach-pruefen` auf diese Schemas umgestellt (UTC mit Z, Entwurf ersetzt den alten zur selben Mail), sauber 96.
  `mcp-tagesplan-pruefen` sauber 150.
