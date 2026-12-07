# API-Vollständigkeit, Stand 07.12.2026 (landing-connector-1)

Marcel 07.12.2026: „Und vielleicht auch für Entwickler, dass wir den Bereich dann auch noch weitermachen. Da müssen wir auch gucken, ist unsere API da jetzt vollständig? Müssen wir da noch was hinzufügen?“

Gemessen an `origin/staging` (9eda8d89f, v6390). Keine neue Route gebaut, nur Doku ergänzt und diese Liste geschrieben.

## 1. Was gemessen wurde

| Quelle | Inhalt |
|---|---|
| `frontend/landing/api.html` | öffentliche Doku (dealpilot.immo/api.html), Ziel von `resource_documentation` des MCP-Servers |
| `frontend/landing/api-docs.html` | ältere Kurzfassung, `noindex`, nicht in der Sitemap |
| `frontend/api-doku.html` | Doku der Rechenkerne und Flow-Punkte in der App (app.dealpilot.immo/api-doku.html), verlinkt aus `js/apikeys.js` und `preise.html` |
| `backend/src/middleware/auth.js` | API-Schlüssel (`X-API-Key`), Bereiche `read`/`write`/`crud`/`delete`/`flow`, 120 je Minute |
| `backend/src/middleware/flow.js` | `FLOW_ROUTEN`, 19 Muster für den Hub-Schlüssel (Bereich `flow`) |
| `backend/src/routes/*.js`, `index.js` | tatsächliche Routen |
| `backend/src/routes/mcpServer.js`, `services/mcpWerkzeuge.liste()` | MCP-Endpunkt und Werkzeugliste (107 DealPilot-Werkzeuge plus Hub-Werkzeuge) |

## 2. Abgleich

### 2a. Dokumentiert und vorhanden: 21 von 21

`GET/POST /objects`, `GET/PUT/DELETE /objects/:id`, `GET /objects/portfolio-export`, `GET /objects/felder`, `POST /objects/:id/berechnen`, `POST /objects/:id/offerte`, `GET /rechenkerne/`, `POST /rechenkerne/rnd`, `POST /rechenkerne/verkehrswert`, `GET /rechenkerne/kontingent`, `GET /marktbericht/objects`, `GET /marktbericht/objects/history`, `GET /marktbericht/reports/one`, `POST /agent/frage`, `POST /kosten/anfrage`, `GET/PUT /flow/profil`, `GET /immometrica/ereignisse`.

### 2b. Dokumentiert, aber nicht vorhanden: 0 Routen, aber 4 falsche Aussagen

| Stelle | Befund | erledigt |
|---|---|---|
| `api-docs.html` Beispiel „Miete aktualisieren“ | `PUT {"data":{"nkm":1050}}` ersetzt `data` KOMPLETT (`objectService.update`, `data = $9`), das Beispiel hätte jedes andere Feld gelöscht. Ebenso „Objekt einer Gesellschaft zuweisen“ | ja, Read-Modify-Write mit `expectedVersion` |
| `api.html` „Noch nicht per API“ | nannte Co-Pilot, PDF-Erzeugung und Score auf Zuruf als fehlend. Vorhanden: `/agent/frage`, `/rechenkerne/dok-pdf`, `/objects/:id/berechnen` (die beiden Flow-Routen nur mit Linie Investor) | ja |
| `api.html` Sprungnavigation | die sieben Links hatten kein `href`, das Skript der Seite fand keine Ziele | ja |
| `api-docs.html` | alte Adresse `app.dealpilot.junker-immobilien.io` und Mail `dealpilot@junker-immobilien.io` | ja, auf `app.dealpilot.immo` / `info@dealpilot.immo`, Verweis auf api.html |

### 2c. Vorhanden, aber nicht dokumentiert (öffentlich sinnvoll): 26, jetzt in api.html

| Bereich | Routen |
|---|---|
| Objekte | `GET /objects/:id/wissen` (steht in FLOW_ROUTEN), `GET /objects/voll?ids=` |
| Unterlagen-Ablage (Kopf von `routes/dateien.js`: „Auch mit API-Schlüssel nutzbar“) | `GET /dateien`, `GET /dateien/speicher`, `GET /dateien/ordner`, `POST /dateien`, `GET /dateien/:id`, `PATCH /dateien/:id`, `DELETE /dateien/:id` |
| PDF | `POST /rechenkerne/dok-pdf`, `GET /rechenkerne/profi-pdf` |
| Marktbericht und Flow | `GET /marktbericht/stufenpreis`, `POST /marktbericht/reports/from-dealpilot`, `POST /agent/bestaetigen`, `POST /agent/verwerfen`, `POST /kosten/freigeben`, `POST /kosten/ablehnen` |
| MCP-Connector (neuer Abschnitt 08) | `GET /.well-known/oauth-protected-resource[/mcp]`, `GET /.well-known/oauth-authorization-server[/mcp]`, `GET /.well-known/openid-configuration`, `POST /oauth2/register`, `GET /oauth2/authorize`, `POST /oauth2/token`, `POST /oauth2/revoke`, `POST /mcp`, `GET /mcp/datei/:token` |

Dazu in api.html: Bereiche des Schlüssels (`read`, `write`, `crud`, `delete`, `flow`), Zusatz „Schnittstelle Rechenkerne“ für rnd/verkehrswert, `409` Versionskonflikt, Link auf die App-Doku `api-doku.html`.

### 2d. Vorhanden, bewusst nicht dokumentiert

`POST /rechenkerne/html-pdf` (druckt HTML der App), `POST /objects/bgf-vorschlag`, `/objects/track-usage`, `/objects/:id/steuer-snapshot`, `/objects/demo-rundgang`, Ordner anlegen/umbenennen/löschen und Sammellöschen der Ablage, Vorschläge der Ablage, alle Proxy-Routen unter `/marktbericht/*` (Karten, Geocoder, BORIS …), `user-settings`, `tax-*`, `market-*`, Admin, Reseller, Partner. Sie sind App-intern.

**Befund dazu (Punkt 1 unten):** Ein Schlüssel mit `crud`, `read` oder `write` erreicht heute JEDE Route hinter `authenticate`, auch diese internen. Begrenzt ist nur der Bereich `flow` (über FLOW_ROUTEN).

## 3. Vorschlag: was für eine vollständige API fehlt, nach Nutzen

| # | Vorschlag | Nutzen | Aufwand |
|---|---|---|---|
| 1 | **Freigabeliste für normale Schlüssel** wie FLOW_ROUTEN (`OEFFENTLICHE_ROUTEN` in `middleware/flow.js` oder eigener Datei). Alles außerhalb = 403 für `X-API-Key` | Sicherheit und Stabilität: interne Routen ändern sich ohne Rücksicht, ein Kunde darf sich nicht darauf stützen | klein, Prüfer analog `flow-zugang-pruefen.mjs` |
| 2 | **`PATCH /objects/:id`** mit Zusammenführen einzelner `data`-Felder (gleiche Prüfung wie `felder_aendern`: Auswahlwerte, alt und neu, `expectedVersion`) | Das heutige PUT löscht still alles, was nicht mitgesendet wird. Häufigste Fehlerquelle jeder Anbindung | klein bis mittel, Kern gibt es im Connector (`services/mcp/weitere.js`) |
| 3 | **Kennzahlen und Score auf Zuruf für jeden Schlüssel**: `POST /objects/:id/berechnen` ohne Flow-Linie, dazu `POST /rechnen` mit Eckdaten ohne Speichern (wie `schnellcheck` / `quickcheck_auswertung`) | Heute liefert die API für Nicht-Hub-Kunden nur den gespeicherten KPI-Stand. Mit den Kernen aus `generated/rechenkerne` vorhanden | klein, Rechte über Plan-Merkmal statt Flow-Linie |
| 4 | **OpenAPI 3.1** unter `/api/v1/openapi.json`, aus den zod-Schemas der Routen erzeugt | Client-Generatoren, Postman, KI-Agenten lesen sie direkt. Eine Doku, die nicht veralten kann | mittel |
| 5 | **Webhooks**: `object.created`, `object.updated`, `marktbericht.fertig`, `immometrica.ereignis`, signiert (HMAC) mit Wiederholung | Sync ohne Abfrage-Schleife, Voraussetzung für CRM-Anbindungen | mittel, Muster wie Stripe-Webhook |
| 6 | **Suche und Filter** auf `GET /objects`: `status`, `objart`, `ort`, `plz`, `geaendert_seit`, `sort` | Delta-Sync und Auswertungen ohne den ganzen Bestand | klein |
| 7 | **Marktbericht für jeden Schlüssel** über den vorhandenen Ablauf `kosten/anfrage` → Freigabe → `reports/from-dealpilot`, dazu Marktpreisindikation zu einer Adresse ohne Objekt | Bewertung ist der Kern des Produkts, heute nur über Hub oder Connector | mittel, Freigabe-Oberfläche für Nicht-Hub-Kunden nötig (Mail- oder App-Knopf) |
| 8 | **Miete als eigene Endpunkte**: Mieterliste je Wohnung, Mietleiter nach § 558 (`mietpotenzial-kern`), Mietspiegel und Miettabelle je Gemeinde | Verwalter und Vermieter-Software. Kerne gibt es im Connector (`mieterhoehung.js`, `mietspiegel.js`, `miettabelle.js`) | klein bis mittel |
| 9 | **Steuer und Jahresabschluss lesend**: Steuerwerte je Jahr, Anlage V als JSON, Steuer-Checkliste, Belege je Jahr | Steuerberater-Anbindung (DATEV-Export ist der nächste Schritt) | mittel |
| 10 | **Portfolio-Kennzahlen, Track Record, Bankübersicht als JSON** (heute nur PDF oder Connector) | eigenes Reporting, Bankportale | klein |
| 11 | **Antwortköpfe zur Ratenbremse** (`RateLimit-Limit/Remaining/Reset`) und `Retry-After` bei 429 | robuste Clients | sehr klein |
| 12 | **Versionierung und Änderungsprotokoll** (`/api/v1` festschreiben, Ankündigungsfrist, `Deprecation`-Kopf) | Vertrauen für Partner-Integrationen | klein, organisatorisch |
| 13 | **Doku zusammenführen**: `api-doku.html` (App) in `api.html` aufnehmen, `api-docs.html` per 301 auf `api.html` | eine Quelle statt drei | klein |
| 14 | **MCP-Serverbeschreibung** (`/.well-known/mcp.json` bzw. Server Card) mit Name, Adresse, Anmeldung, Werkzeugzahl | Auffindbarkeit in Verzeichnissen der Assistenten | klein |

## 4. Offen für Marcel

- **Connector auf Prod noch Vorschau:** `vorschau-funktionen.json` Schlüssel `mcp`, `frei_fuer: admin, vorschau`. Die neue Landing-Seite und der Hinweis auf preise.html (v6380) sagen „ab Paket Investor“. Vor dem Prod-Rollout der Landing muss die Vorschau-Sperre für `mcp` fallen, sonst bekommt ein Investor-Kunde „noch nicht freigeschaltet“.
- **Datenschutzerklärung 6a nennt nur Claude (Anthropic)**, nicht ChatGPT (OpenAI). Die Landing verlinkt `/datenschutz.html#claude`. Für ChatGPT als Connector-Gegenstelle gehört ein Absatz dazu (Rechtstext, nicht von mir geändert).
