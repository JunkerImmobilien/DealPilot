# v6160 · Postfach des Hubs im Connector, Termine des Hubs verschieben

Stand 04.12.2026. Auftrag: Makler-Hub 0.41.0 liefert `hub_mails`, `hub_mail_lesen`, `hub_termin_verschieben`, dazu 0.41.1
`hub_expose_an_dealpilot` im DP-Kanal. Staging und **Prod ausgerollt** (Prod nur per Cherry-Pick). Der echte Hub wurde nicht
angesprochen, geprüft ist gegen einen Nachbau mit dem Schema 0.41.0/0.41.1.

| | Commit |
|---|---|
| Staging | `df9dfbc65` v6160 |
| Prod (main) | `9028815ef` v6160 (Cherry-Pick) + `927ffb5e1` v6160b Serverkennung 6160 |

## 1 · Tagesplan: Termine verschieben

| Teil | Datei:Zeile |
|---|---|
| Aktion `termin_verschieben`, Feld `verschiebbar` (= `hub === true`), Beschreibung und Hinweis | `backend/src/services/mcp/tagesplan.js:34`, `:40`, `:161` |
| Ansicht `tagesplan-v6160.html`: Knopf „Verschieben“ nur bei `hub:true` und gelistetem Werkzeug, sonst „Verschoben vermerken“ | `backend/src/services/mcp/ui/tagesplan.html:165` |
| Fenster Datum, Beginn, Ende, Grund | `tagesplan.html:305` (`terminZeitFenster`) |
| Ablauf mit Konflikt und „Trotzdem verschieben“ | `tagesplan.html:317` (`terminVerschieben`) |

**Ablauf:** `tagesplan` neu → nr per id → `hub_termin_verschieben {nr, start, ende?, grund?}` → liefert der Hub `konflikte`,
zeigt die Ansicht „Termin überschneidet sich“ mit den Konflikten (pseudonymisiert) und „Noch ist nichts verschoben“. Abbrechen
sendet nichts. „Trotzdem verschieben“ → `tagesplan` neu → `hub_termin_verschieben {…, trotzdem:true}` → `tagesplan` neu.
Termine mit `hub:false`: „Verschoben vermerken“ = `hub_termin_status {status:'verschoben', grund}` wie bisher.
`termin_verschieben` geht ohne Einmal-Token (nicht destruktiv, der Hub fragt bei Konflikten selbst).

## 2 · Neue Ansicht `postfach`

| Teil | Datei:Zeile |
|---|---|
| Werkzeug `postfach {stunden?, nur_unbeantwortet?, postfach?, ordner?}`, lesend, nur mit Hub, der `mails` anbietet | `backend/src/services/mcp/postfach.js:58` (`eintrag`), Argumente `:76` |
| Aufbereitung (Art-Text, Anhänge mit Größe, Zählung, Feldnamen von `entwurf_senden` aus dem Hub-Schema) | `postfach.js:135` |
| `so_sagen` | `postfach.js:167` |
| Ansicht `ui://dealpilot/postfach-v6160.html` | `backend/src/services/mcp/ui/postfach.html` (Liste 138, Mail 158, Öffnen 263, Antwort 276, Senden 296, Exposé 317) |
| Anbindung (nicht in `mcpWerkzeuge`, über `_hubPruefen`) | `backend/src/services/mcpRpc.js:18`, `:152`, `:156`, `:162`, `:184`, `:328` (`postfachAufruf`) |
| `entwurf_senden` immer durch das Einmal-Token-Tor, auch ohne `destructiveHint` des Hubs | `backend/src/services/mcpHub.js:32` (`TOR_IMMER`), `:35` (`torPflicht`), `mcpRpc.js:255` |
| `expose_an_dealpilot` wartet 120 s statt 8 s (der Hub ruft dabei unser `akquise_expose`) | `mcpHub.js:34`, `:146` |

**Knöpfe der Ansicht** (nur, was der Hub für das Konto listet; vor jeder Aktion `postfach` neu und die nr per id):

| Knopf | Aufrufe |
|---|---|
| Klick auf eine Mail | `postfach` → `hub_mail_lesen {nr}` → `postfach` (gelesen aktualisiert, die Mail bleibt offen) |
| Antwort entwerfen (Textfeld, vorbelegt „Hallo [Name n],“) | `postfach` → `hub_antwort_entwerfen {nr, text}` → Entwurf mit An, Betreff, Text |
| Senden | Rückfrage in der Ansicht → `hub_entwurf_senden {entwurf_id, bestaetigt:true}` → DealPilot-Rückfrage mit Token → genau `naechster_aufruf` → `postfach` |
| Exposé an DealPilot (bei Art Exposé oder Anhang) | `postfach` → `hub_expose_an_dealpilot {nr}` → Ergebnis mit `so_sagen`, Text, Akquise-Vorgang |
| Quick-Check ansehen, In der Pipeline ansehen | Nachricht in den Chat (`ui/message`), Claude ruft dann das Werkzeug mit eigener Ansicht |
| 24 Std., 3/7/14 Tage, Nur unbeantwortet, Neu laden | `postfach` mit Filter |

Ohne `hub_expose_an_dealpilot` (älterer Hub) steht bei Exposé-Mails der Hinweis „Das Exposé liegt im Hub“. Lässt der Host keine
Werkzeugaufrufe zu, geht die Bitte als `ui/message` in den Chat. Fenster schließen nur mit ×, Abbrechen oder Esc. Unter 900 px
steht die geöffnete Mail über der Liste.

**Datenschutz:** Liste, Mailtext, Entwurf, Konflikte und Exposé-Ergebnis laufen durch dieselbe Pseudonymisierung wie alle
Hub-Ergebnisse (`namenFelder`). Die Ansicht bekommt nur die pseudonymisierte Fassung (`[Name n]`, `[E-Mail n]`, `[Telefon n]`,
`[Anschrift n]`), Firmen bleiben lesbar. Antworttexte mit Platzhalter tauscht DealPilot vor dem Hub zurück (gemessen: der Hub
bekommt „Hallo Erik Beispiel“). Unbekannte oder fremde Platzhalter werden abgewiesen. Gemessen: `MCP_SCHWAERZEN` ist auf
Staging und Prod nicht gesetzt, also Stufe „alles“. **Hinweis:** in Stufe „dokumente“ würden Mails nicht pseudonymisiert
(`mcpSchwaerzen.betroffen`), das gilt für alle Hub-Mailwerkzeuge, nicht nur hier.

## 3 · so_sagen

Beispiele (erfundene Daten): „In den letzten 24 Stunden kamen 4 Mails, zwei davon ungelesen und zwei unbeantwortet. Eine mit
Exposé von [Name 1].“ · „In den letzten 3 Tagen kam eine Mail, noch ungelesen.“ · „In den letzten 24 Stunden sind keine neuen
Mails gekommen.“ · bei 10 Mails: „… Gezeigt werden die neuesten 10.“ Platzhalter bleiben wie geliefert, ohne – und ;.

## 4 · Prüfungen

| Prüfer | Staging-Stand | Prod-Arbeitskopie |
|---|---|---|
| `mcp-postfach-pruefen` (neu) | sauber, 85 | sauber, 85 |
| `mcp-tagesplan-pruefen` (erweitert) | sauber, 100 | sauber, 100 |
| `mcp-werkzeuge-pruefen` | sauber, 83 | sauber, 83 |
| `mcp-bestaetigung-pruefen` | sauber, 67 | sauber, 67 |
| `hub-dp-pruefen` | grün, 68 | grün, 68 |
| `mcp-pruefen` | sauber, 152 | sauber, 152 |
| `mcp-schwaerzen-pruefen` | sauber, 69 | sauber, 69 |
| `mcp-visuell-pruefen` | 98 von 98 | 95 von 95 |
| `mcp-integrationen-pruefen` | sauber, 79 | sauber, 79 |

`mcp-postfach-pruefen`: A Liste (nur mit `mails`, readOnly, `_meta.ui`, Token-Feld an `hub_entwurf_senden`), B Ansicht ohne
externe Quellen, ohne fremdes Logo, ohne – und ;, C Filter, Reihenfolge, Zählung, Art, Größe, `so_sagen`, Tabelle, `stunden 400`
abgewiesen ohne Hub, D Pseudonymisierung in Liste und Mailtext, Rücktausch beim Entwurf, fremde Platzhalter abgewiesen, E ohne
Verknüpfung, ohne Secret, ohne `mails`, F Senden: erster Aufruf nicht, geänderte Argumente nicht, mit Token genau einmal, zweimal
nicht, G Exposé mit `pipeline_id`, Mail ohne Anhang und Text = Fehler, Hub ohne Werkzeug = keine Aktion, H Chrome mit
nachgebautem Host: Lesen per id nachdem eine andere Liste die nr verschoben hat, Antwort, Senden mit Abbrechen und Ja (Token
`dpb…`), Exposé mit Absprung, Hinweis ohne Werkzeug, Host ohne Werkzeugaufrufe. Gegenprobe: veraltete nr trifft eine andere Mail.

`mcp-tagesplan-pruefen` neu: H `hub:false` abgewiesen, Konflikt ohne Verschieben, Konflikt-Titel pseudonymisiert, `trotzdem`
verschiebt, ohne Konflikt sofort mit gleicher Dauer, Ansicht: Knopf nur am Hub-Termin, Rückfrage mit Konflikt, Trotzdem-Lauf,
„Verschoben vermerken“ am fremden Termin.

Bilder (lokal, erfundene Daten, nicht committet): `Dateien/MCP/v6160/postfach-1280.png`, `postfach-800.png`, `postfach-390.png`,
`postfach-390-dunkel.png`, `postfach-1280-entwurf.png`, `postfach-1280-expose.png`, `postfach-390-mail.png`, `tagesplan-1280.png`,
`tagesplan-800.png`, `tagesplan-600.png`, `tagesplan-390.png`, `tagesplan-390-dunkel.png`.

## 5 · Ausrollen

- Staging: `git pull --ff-only`, `docker compose -f docker-compose.prod.yml up -d --build backend`, healthy, Container führt
  `postfach-v6160.html`, `/mcp` 401.
- Prod: `origin/main` hatte v6140 schon (`f9db674f6`). Arbeitskopie `../wt-prod6160` aus `origin/main`, nur `df9dfbc65`
  per Cherry-Pick (konfliktfrei) plus Serverkennung `6160`, alle Prüfer dort grün, Push auf `main`. Auf
  157.90.117.167: Haupt-DB gesichert (`/root/backups/haupt-20261204-1018-v6160.sql.gz`, 7,4 MB, Kopf angesehen),
  `git pull --ff-only`, Backend neu gebaut, healthy, `SERVER_VERSION 6160`, beide Ansichten v6160, `TOR_IMMER {entwurf_senden}`,
  `/mcp` auf beiden Prod-Adressen 401. Arbeitskopie entfernt. Nicht mitgenommen: v6090, v6100, v6120, v6130, v6150, start-*,
  laden-1, qc-score.

## 6 · Wünsche an den Hub

1. **Schema von `antwort_entwerfen` festschreiben:** die Ansicht erwartet `{ entwurf: { id, an, betreff, text } }` (Rückfall:
   `entwurf_id` oder die Zeile „Entwurf-ID …“ im Text). Der Feldname für `entwurf_senden` wird aus dessen inputSchema gelesen
   (`entwurf_id`, sonst `id`). Bitte bestätigen.
2. **`entwurf_senden` als `destructiveHint: true` führen.** DealPilot behandelt es seit v6160 ohnehin so (Einmal-Token), die
   Kennzeichnung im Hub macht es für jeden Client sichtbar.
3. **Konflikte von `termin_verschieben`:** je Konflikt `{ nr, titel, start, ende }` (nr hilft beim Zuordnen) und `frage`.
4. **`expose_an_dealpilot`:** im Ergebnis die Kennung des Akquise-Vorgangs und, falls vorhanden, `naechste_aufrufe` von
   `akquise_expose` mitgeben, dann kann die Ansicht den Quick-Check direkt anbieten statt über den Chat.
5. **Entwurf ändern:** `entwurf_aendern` ist gelistet, die Ansicht nutzt es noch nicht (ein neuer Entwurf ersetzt ihn). Wenn der Hub
   alte Entwürfe beim neuen `antwort_entwerfen` derselben Mail verwirft, reicht das.

## 7 · Offen

1. Abnahme in Claude mit dem echten Connector auf Prod: Ansicht `postfach` und der neue Verschieben-Knopf, Höhe, Senden mit Token.
2. Mailtexte: Namen mitten im Fließtext ohne Anrede oder Grußzeile erkennt die Pseudonymisierung nicht immer (bestehende Grenze
   der Regeln in `mcpSchwaerzen.js`).
3. Exposé-Auslesen dauert so lange wie `akquise_expose`. Die Ansicht wartet bis 150 s, der Hub-Aufruf 120 s.
