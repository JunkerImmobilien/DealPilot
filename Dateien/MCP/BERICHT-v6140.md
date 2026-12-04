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
