# v6180 · Linien des Hubs in Claude, Datenbankadresse maskiert

Stand 04.12.2026 · nur Staging, Prod unverändert · Commits `35abf0043` (v6180-a), `a47099f30` (v6180-b), dazu Bericht und Live-Prüfer (v6180-c)

## Teil A · Linien-Schalter (MCP)

### Weg für flowLinien (gab es schon, nur ergänzt)

| Was | Datei:Zeile |
|---|---|
| Admin-Route, setzt den Zusatz `flow` mit Linien, Audit `user.zusatz_flow_an/aus` | `backend/src/routes/admin.js:2019` `POST /api/v1/admin/users/:id/zusaetze/flow`, `requireAdmin` + `requireRole('owner','support')` |
| Admin-Oberfläche (Häkchen Makler, Privat, Investor) | `frontend/admin/js/admin-app.js:1138` `handleZusatzFlow`, API `frontend/admin/js/admin-api.js:159` |
| Rechnung, die Hub (`GET /hub/konto` → `paket.flow_linien`), `auth.js` und `requireFlowLinie` nutzen | `backend/src/services/zusatzService.js:55` `flowLinienHerkunft` |
| Speicher | `user_zusaetze` (Zusatz `flow`, Spalte `linien`, Migration 098) |

Es gab den Admin-Weg bereits (owner und support, mit Audit). Keine neue Route und keine Migration nötig.

**Ergänzt in v6180:**
- `flowLinienHerkunft` liefert jetzt `paket` (Plan ∪ Zusatz), `abgewaehlt` und `linien` = Paket ohne Abwahl.
- Die Abwahl des Kunden steht in `user_settings`, Schlüssel `flow_linien_abwahl`. Dafür war keine Migration nötig.
- Admin-Route: freigeschaltete Linien heben die Abwahl genau dieser Linien auf (`abwahlAufheben`, steht im Audit-Payload als `abwahl_aufgehoben`). Danach stößt sie den Abgleich mit dem Hub an. Die Admin-Anzeige zeigt „vom Kunden abgewählt“.

### Werkzeuge (`backend/src/services/mcp/linien.js`)

- **`hub_linien`** (lesen): liefert für makler, privat und investor je `aktiv`, `im_paket`, `abgewaehlt`, `herkunft` (Plan/Zusatz), `bedeutung` und `ohne` (was ohne die Linie wegfällt). Dazu kommt, ob ein Hub verbunden ist.
- **`hub_linien_setzen`** `{ linien[] }` (schreiben, Einmal-Token über das bestehende Tor `mcpWerkzeuge.aufrufen`):
  - Die Rückfrage nennt alt und neu und die Folgen, z. B. „Ohne Investor stoppt die Akquise im Hub, ImmoMetrica-Meldungen kommen nicht mehr an. DealPilot nimmt vom Hub dann auch keine Objektberechnung, keine Offerte und keine Anfragen an den Flow-Agenten mehr an.“
  - Gleiche Linien: `ok`, `unveraendert`, kein Token.
  - Nach dem Ja wird die Abwahl am eigenen Konto gespeichert (`ctx.userId`). Danach werden die Hub-Werkzeugliste vergessen (`mcpHub.vergessen`) und der Abgleich angestoßen.
- **Abgleich** (`maklerHubService.linienGeaendert`, `backend/src/services/maklerHubService.js:262`):
  - Der Bereich eines vorhandenen Hub-Schlüssels wird sofort nachgezogen. Ein neuer Schlüssel entsteht dabei nie, weil dessen Klartext hier niemand übergeben könnte.
  - Der Webhook `paket.geaendert` mit `{ anlass: "flow_linien", flow_linien }` geht an den Hub, worauf er `GET /hub/konto` neu liest.
  - Ohne Webhook greift die Änderung beim nächsten Abruf des Hubs (täglich und bei jeder Anmeldung).
  - In DealPilot wirkt die Abwahl sofort, weil `auth.js` und `requireFlowLinie` dieselbe Rechnung nutzen.
- **Namensraum:** Die Vorsilbe `hub_` leitete bisher alles an den Hub weiter. `mcpHub.EIGENE_MIT_VORSILBE` (`mcpHub.js:134`) nimmt die beiden aus. Ein gleichnamiges Hub-Werkzeug `linien` fällt aus der Hub-Liste.
- **Hub-Kanal** (`/api/v1/hub/mcp`): Dort gibt es die beiden Werkzeuge nicht, weder gelistet noch aufrufbar. Der Hub liest seine Linien über `/hub/konto` und soll sie sich nicht selbst abwählen.
- **Rechte:** Beide Werkzeuge stehen in `mcpRechte.IMMER`, damit ein Konto, das nur den Hub hat (Free, ohne `mcp_schreiben`), eine Linie abwählen kann. Der Schreibweg bleibt Stufe `schreiben`, also mit Einmal-Token.

### Rechtegrenze, begründet

Das **Paket** (Plan-Merkmal `flow_linien` bzw. `makler_hub` plus der Zusatz `flow` vom Admin) gibt allein DealPilot frei. Der Kunde kann daraus nur **abwählen** und Abgewähltes **wieder dazunehmen**. Eine Linie außerhalb des Pakets weist das Werkzeug ab: es gibt keinen Token, es wird nichts gespeichert, und der Hinweis lautet „Freischalten kann nur DealPilot“.

Gründe:
- Flow Investor ist ein eigenes Produkt mit offenem Preis (Marcel 11.11.2026, `zusatzService.js` Kopf). Eine Selbstfreischaltung wäre eine Preisentscheidung, und die gehört nicht in ein Werkzeug.
- Gespeichert wird bewusst nur die **Abwahl**, nie eine Freigabe. Selbst wer `flow_linien_abwahl` über `PUT /user-settings` selbst beschreibt, bekommt höchstens weniger Linien, nie mehr als das Paket. Die Grenze hängt damit an der Rechnung, nicht nur am Werkzeug.
- Mindestens eine Linie muss bleiben. Den Hub ganz trennen geht über `integration_trennen`.

### Befehl für Marcels Konto (NICHT ausgeführt, Prod unverändert)

Am einfachsten geht es über die App: Admin-Portal auf Prod › Nutzer › Marcels Konto › Zusatz „DealPilot Flow“ › Häkchen **Privat** und **Investor** › „Freischalten / speichern“. Das läuft über dieselbe Route mit Audit.

Als Aufruf, mit einem Admin-Token des Owners (Kopf `x-admin-token`, aus der Admin-Anmeldung):

```
# 1. Stand lesen (Plan, Zusatz, Abwahl, wirksam), Nutzer-ID aus Admin › Nutzer
curl -s -H "x-admin-token: $ADMIN_TOKEN" https://app.dealpilot.immo/api/v1/admin/users/<MARCEL_USER_ID>/zusaetze

# 2. setzen (Audit user.zusatz_flow_an, Abwahl dieser Linien aufgehoben, Webhook paket.geaendert an den Hub)
curl -s -X POST -H "x-admin-token: $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"aktiv":true,"linien":["privat","investor"]}' \
  https://app.dealpilot.immo/api/v1/admin/users/<MARCEL_USER_ID>/zusaetze/flow
```

**Wichtig, vorher in Schritt 1 nachsehen:** Wirksam ist Plan ∪ Zusatz. Führt Marcels Plan `makler_hub: true`, bleibt **makler** zusätzlich aktiv (`flow_linien_herkunft.plan`).

Für genau `['privat','investor']` gibt es zwei Wege:
- Marcel wählt makler in Claude ab: `hub_linien_setzen { "linien": ["privat","investor"] }` und nach der Rückfrage Ja.
- Man lässt makler aus dem Plan stehen.

Folge der Abwahl von makler: Der Hub-Schlüssel geht von `crud flow` auf `flow`, damit verliert der Hub den vollen Objektzugriff (Makler-Funktionen). Das sagt die Rückfrage auch.

Die Route liefert dabei `hub_abgleich`. Ist Marcels Hub verbunden und `MAKLERHUB_WEBHOOK` gesetzt, liest der Hub sofort neu. Sonst holt er sich die Linien beim nächsten Abgleich.

Das Werkzeug funktioniert in Claude erst, wenn v6180 auf Prod liegt. Die Admin-Route gibt es auf Prod schon (v3289). Abgleich und Aufheben der Abwahl kommen erst mit v6180.

## Teil B · migrate.js

- **Fundstelle:** `backend/src/db/migrate.js` schrieb bei jedem Start `config.db.connectionString` (DATABASE_URL samt Passwort) ins Protokoll.
- **Fix:** `backend/src/utils/adresseMaskieren.js` gibt nur noch `postgres://user:***@host:port/db` aus. Der Abfrageteil fällt weg, und Adressen ohne Schema laufen über einen Rückfall per Muster.
- Die Zeile steht jetzt in `migrate.js:120`.
- **mb-Backend:** `marktbericht/backend/src/lib/migrate.js`, `lib/db.js`, `lib/seed.js` und `server.js` geben keine Adresse und kein Geheimnis aus. Hier gab es nichts zu ändern.

**So geprüft:**
1. **Quelltext:** Ich habe in beiden Backends nach `console.*` mit `connectionString`, `DATABASE_URL` und `process.env.*SECRET/KEY/TOKEN/PASSWORD` gesucht.
   - Treffer gab es nur in `migrate.js`, und der ist behoben.
   - Außerhalb der Startwege steht noch `backend/src/db/seed-demo.js`. Es gibt das Demo-Passwort aus und läuft nur mit `SEED_DEMO_DATA=1`. Ich habe es nicht angefasst, es ist ein Hinweis für später.
   - `objektUebergabe.js` schreibt einen Link nur bei Testadressen. Das gehört nicht zum Start.
2. **Prüfer `tools/geheimnis-ausgabe-pruefen.mjs`** (19 Punkte, RC=0):
   - Maskierer-Fälle.
   - Echter Lauf von `migrate.js` mit einem Prüfwort als Passwort, Pool als Attrappe: das Prüfwort steht nicht in der Ausgabe.
   - Quelltext-Scan der acht Startdateien.
   - Gegenprobe 3/3: die alte Zeile im Scan, ein Maskierer, der nichts tut, und ein echter Lauf mit der alten Zeile werden alle ROT.
3. **Staging:** Backend neu gebaut, dann `docker logs --since 5m dealpilot-backend` nur gezählt:
   - Zeilen „Database:“ 1, maskiert (`:***@`) 1.
   - Das Passwort aus `DATABASE_URL` (im Container per `printenv` gelesen, nie ausgegeben) kommt 0-mal vor.
   - Migration complete 1, Server listening 1, Container healthy.
4. **Alle Startausgaben:**
   - Jeder Wert ab 8 Zeichen aus den Umgebungsvariablen `*SECRET|KEY|TOKEN|PASSWORD|PASS|_URL` des Containers wurde gegen das Log gezählt, ausgegeben wurden nur Namen.
   - Backend: 27 Werte geprüft, Treffer nur `APP_URL` und `FRONTEND_BASE_URL`. Das sind öffentliche Adressen aus der CORS-Zeile, kein Geheimnis.
   - mb-Backend: ganzes Log, 7 Werte, 0 Treffer.

**Offen, nur nach Freigabe:**
- Auf Prod steht das Passwort bis zum nächsten Rollout im Log des laufenden Containers. Mit dem Rollout wird der Container neu erzeugt, und das alte Log fällt weg.
- Ob das DB-Passwort zusätzlich gewechselt werden soll (Logs lagen nur auf dem Server), entscheidet Marcel.

## Prüfer (alle RC=0)

| Prüfer | Ergebnis |
|---|---|
| `hub-linien-pruefen.mjs` (neu) | 30 Punkte, Gegenprobe 5/5 rot. Mit `--live` auf Staging 39 Punkte: echte DB, echtes Tor, Testkonten ohne Hub-Verbindung, abgeräumt |
| `geheimnis-ausgabe-pruefen.mjs` (neu) | 19 Punkte, Gegenprobe 3/3 |
| `mcp-werkzeuge-pruefen` | 83 |
| `mcp-bestaetigung-pruefen` | 73 (Prüfargumente für `hub_linien_setzen`, im Hub-Kanal abgewiesen) |
| `mcp-pruefen` | 152 („vom Hub“ jetzt `mcpHub.istHub` statt `/^hub_/`) |
| `hub-dp-pruefen` | 68 |
| `claude-pilot-pruefen` | 51 |
| `vorschau-pruefen` | sauber, Gegenprobe 19/19 |
| `flow-zugang-pruefen` | 46 |
| `mcp-integrationen-pruefen` | 79 |
| `mcp-pipeline-pruefen` | 94 |
| `mcp-tagesplan-pruefen` | 150 |
| `mcp-postfach-pruefen` | 96 |
| `buster-ebenen-pruefen` | sauber, 0 ROT im Log |

Zu `claude-pilot-pruefen`: Er war schon vor v6180 rot. Er verlangte „claude-pilot“ im Buster von `mcp-apps.js`, und den hatte mcp-frei-1 mit einem neueren Buster ersetzt. Jetzt verlangt die Regel nur noch „nicht der Stand vor claude-pilot-1“. Ob ein Buster älter ist als seine Datei, prüft `buster-ebenen-pruefen`.

**Pilot-Wissensbasis:**
- Eintrag `hub_linien` in `tools/claude-pilot-tabelle.mjs`, Rubriken Verbinden und Akquise.
- `claude-pilot-wissen.js` neu erzeugt (110 Werkzeuge, 70 Einträge), Buster `v6180`.
- Admin `admin-app.js` mit Buster `v6180`.

**Vertrag:** `Dateien/Makler-Hub/Hub-nach-DealPilot.md`, neuer Abschnitt 11.

## Nicht gemacht

- Prod nicht angefasst, Marcels Konto nicht geändert.
- Den echten Hub nicht angesprochen. Die Prüfer arbeiten mit einer fetch-Attrappe bzw. mit Testkonten ohne Hub-Verbindung.
- `wissen/` nicht geschrieben.
- Die neuen Prüfer stehen noch nicht in `deploy-staging.ps1`.
