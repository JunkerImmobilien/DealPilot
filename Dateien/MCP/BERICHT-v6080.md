# v6080 · Akquise-Exposé, ImmoMetrica und geführte Eingabe über den Connector

Stand 04.12.2026. Commits `cdbbaa8ad` (v6080), `2d8a8d8ed` (v6080a), `12443e7b8` (v6080b), dieser Bericht im Folgecommit.
Staging: `git pull --ff-only`, `docker compose -f docker-compose.prod.yml up -d --build backend`. Keine Migration (die Tabellen
`mcp_einlesen`, `dateien`, `immometrica_ereignisse` gibt es schon), deshalb keine Sicherung nötig. **Prod nicht angefasst.**

Auftrag Marcel 04.12.2026: Exposés aus dem Akquise-Postfach einlesen, ablegen, als Aufgabe vorschlagen und gleich per Quick-Check
rechnen, Marktpreisindikation nur mit Freigabe. ImmoMetrica-Angebote direkt öffnen, Link für die Anfrage, Ergebnisse in den
Akquise-Ordner. Und: „Können wir die geführte Eingabe auch über den MCP abbilden?“ Postfach, Kalender und Drive baut die Hub-Sitzung.

## 1 · Werkzeuge

| Werkzeug | Stufe | Stelle | Weg |
|---|---|---|---|
| `akquise_expose` | lesen (legt nur das Original in die eigene Ablage) | `backend/src/services/mcp/akquise.js` Z. 212, Liste Z. 398 | Auslese über `dokumente.verarbeiten` bzw. `expose_text_einlesen` (Text, Anweisungsverdacht, Schwärzung, Art, `extractExpose`, Feldtabelle), Ordner Akquise, Quick-Check über das Werkzeug `schnellcheck`, Dublette, `naechste_aufrufe` |
| `akquise_anlegen` | schreiben | `akquise.js` Z. 367, Liste Z. 419, Vorschau im Tor Z. 434 | Dublette vor dem Token, dann `einlesen_uebernehmen` (Objekt im Status In Prüfung, Exposé ans Objekt, Kennzahlen neu) |
| `immometrica_treffer` | lesen | `backend/src/services/mcp/immometrica.js` Z. 92, Liste Z. 206 | `getSearches`, `getResults`, Ereignisse aus `immometrica_ereignisse`, Abbildung `mapToDp` |
| `immometrica_uebernehmen` | schreiben | `immometrica.js` Z. 158, Liste Z. 219 | Vorschau mit Quick-Check, `objectService.create` mit `_immometrica_id` |
| `objekt_gefuehrt` | lesen (schreibt nie) | `backend/src/services/mcp/gefuehrt.js` Z. 188, Liste Z. 269 | Blöcke aus `fuehrungService`, Speichern über die Rückfrage von `felder_aendern` bzw. `objekt_anlegen` |
| Prompt „Objekt geführt erfassen“ | | `backend/src/services/mcp/prompts.js` Z. 85 | |
| Prompt „Akquise-Exposé prüfen“ | | `prompts.js` Z. 96 | |
| Registrierung | | `backend/src/services/mcpWerkzeuge.js` Z. 766 bis 768, je Modul eine Zeile | |
| `so_sagen` | | `backend/src/services/mcp/soSagen.js` Z. 217 ff. | Akquise und geführte Eingabe: Ergebnis UND Rückfrage in einem Satz (`KOMBI`) |

Helfer in `akquise.js`: `adressePrivat` Z. 75, `urlPruefen` Z. 85, `holeUrl` Z. 100, `dubletten` Z. 166, `kennzahlenAus` Z. 199
(eine Stelle für die Kennzahlen aus `schnellcheck` bzw. `ergebnisBauen`, nur umbenannt, nichts gerechnet).

Weitere Änderungen:

- **Token nicht mehr im content-Text** (Wunsch Hub): `soSagen.js` Z. 327 `_ohneToken`. Im Kanal Hub und Alexa steht `naechster_aufruf`
  im Text nur als `{ name, bestaetigung_noetig: true, vollstaendig_in: "structuredContent" }`, auch verschachtelt. `structuredContent`
  unverändert. Alexa liest `naechster_aufruf` aus `structuredContent` (`alexaSkill.js` Z. 124 und 188, geprüft), Claude `/mcp` unverändert.
- **Rumpfgrenzen** für Base64 bis 20 MB: `routes/hubMcp.js` Z. 86 (30 MB nur mit Secret und gültig geformten Köpfen im Zeitfenster,
  sonst 1 MB, Signatur wie bisher), `routes/mcpServer.js` Z. 47 (30 MB nur mit Bearer-Kopf, ohne Anmeldung 1 MB).
- Hub-Vertrag: `Dateien/Makler-Hub/Hub-nach-DealPilot.md` Abschnitt 9 (Eingabe, Antwortfelder, SSRF-Regeln, Ablauf) und 3a (Token).

## 2 · Was ImmoMetrica hergibt (gemessen an `immometricaService.js`, `immometricaFlow.js`, `immometricaMapping.js`)

| Fähigkeit | vorhanden | im Connector |
|---|---|---|
| Suchaufträge des Kontos | `getSearches` (kostet kein Kontingent) | `immometrica_treffer` ohne `suche_id` |
| Treffer je Suche, 50 je Seite | `getResults` (ImmoMetrica zählt jedes neu gesehene Angebot je Monat, Tarif 600) | `immometrica_treffer` mit `suche_id`, `seite`, `sortieren`, `max` |
| nur neue Angebote | `offer_id_gt` | `neuer_als_id` |
| Ereignisse neu, Preis gesenkt, unter Zielpreis, offline, wieder online | `immometrica_ereignisse` (Flow, Job meist aus) | `immometrica_treffer` ohne `suche_id`, aus der Datenbank, ohne Abruf |
| Link zum Angebot | `platforms[].url` | `link_angebot` (Portalnamen gehen nicht nach außen) |
| Anfrage-Link, Kontaktdaten | **nein** (Support 04.11.2026: keine Kontaktdaten) | `link_anfrage` = Link zum Inserat, ausdrücklich so beschrieben |
| Preisverlauf, Webhooks | nein | nein |
| Übernahme nach DealPilot | `mapToDp` (wie der Import der App) | `immometrica_uebernehmen`, Verknüpfung `_immometrica_id`, `_expose` |
| Suchauftrag anlegen, löschen | `createSearch`, `deleteSearch` | nicht freigegeben (nicht beauftragt) |
| ohne hinterlegten Schlüssel | `providerCredentialsService` | `kein_zugang` mit Hinweis auf `integration_einrichten` (art `immometrica`) |

„Ergebnisse in den Akquise-Ordner“: übernommene Angebote sind Objekte im Status In Prüfung. Eine Datei liefert ImmoMetrica nicht, im
Ordner Akquise der Ablage liegen deshalb nur Exposés aus `akquise_expose`. Den Drive-Ordner führt der Hub.

## 3 · Beispielablauf Exposé → Quick-Check → Freigabe → Objekt (Staging, erfundenes Muster-Exposé)

1. Hub: `akquise_expose { datei_url | datei_base64, dateiname, groesse, mime: "application/pdf", quelle: "Akquise-Postfach", vorgang_ref }`.
   Ergebnis (gemessen): Kaufpreis 245.000, Miete 820, 72,5 m², Baujahr 1985, ETW, Original im Ordner Akquise ohne Objekt, Anweisung im
   Exposé gemeldet und nicht befolgt, Bruttorendite 4,02 Prozent, `fehlende_angaben`: Zinssatz und Tilgung (Konto ohne Vorgaben),
   nicht umlagefähige Kosten. `so_sagen`: „Das Exposé für … ist eingelesen und im Ordner Akquise abgelegt. Der Quick-Check ist gerechnet,
   für den Deal-Score fehlen noch Angaben, Bruttomietrendite 4,02 Prozent. Soll ich es als Objekt anlegen oder eine Marktpreisindikation holen?“
2. Nutzer: „anlegen“ → `akquise_anlegen { vorgang }` → Rückfrage mit Vorschau (10 Felder, Ablage) und Einmal-Token, nichts geschrieben.
3. Ja → `naechster_aufruf` aus `structuredContent` → Objekt 2026-001 im Status In Prüfung, Exposé hängt am Objekt, Kennzahlen neu.
4. Dasselbe Exposé noch einmal → `dublette` mit Objektnummer 2026-001, Vorschlag „Werte in das vorhandene Objekt übernehmen“,
   `akquise_anlegen` ohne `ziel` gibt keinen Token.
5. „Marktwert?“ → `marktpreis_ohne_objekt` mit den `arguments` aus `naechste_aufrufe` → Preisansage (kostenlos, nennt Kontingent) →
   erst nach dem Ja `marktpreis_ohne_objekt_abrufen` mit Token. Im Prüfer nur bis zur Preisansage, ein Abruf ohne Token wurde abgewiesen.

Mit `objekt_anlegen: true` kommt die Rückfrage aus Schritt 2 gleich in Schritt 1 mit (nur mit Plan-Merkmal `mcp_schreiben`).

## 4 · Geführte Eingabe über den Connector

Gemessen: die geführte Eingabe der App (Datenaufnahme › „Geführte Eingabe“, `voice-import.js` `_gefuehrt` mit ETAPPEN und RFRAGEN) ist
für den Server schon in `services/fuehrungService.js` abgeleitet (aus `generated/frontend-konstanten.json`: 21 Blöcke, 8 Etappen,
293 Felder mit Art und Auswahlwerten). Keine zweite Blockliste.

1. `objekt_gefuehrt {}` (neu) bzw. `{ id }` → nächster offener Schritt in der Reihenfolge der App (Adresse zuerst), je Feld Bezeichnung,
   Einheit, erlaubte Werte, Hilfe, was schon steht, Vorgabe aus dem Profil, Vorschlag mit Herkunft (Grunderwerbsteuer), bei vorhandenem
   Objekt ein Verweis auf `feld_vorschlag` (Strang v6070, nur wenn das Werkzeug da ist).
2. Antworten mit `antworten { feld: wert }`: Auswahlwerte (Klartext oder Kürzel), Zahlen deutsch, Datum TT.MM.JJJJ, Baujahr vierstellig.
   Ungültiges steht unter `abgewiesen` mit den erlaubten Werten.
3. Vorhandenes Objekt: je Block die Rückfrage von `felder_aendern` (alt → neu, Einmal-Token). Neues Objekt: der Aufrufer schickt alle
   bisherigen Antworten mit (`gesammelt`), sind die Pflichtschritte erfasst, kommt EINE Rückfrage von `objekt_anlegen` mit allen Werten.
4. Pflicht: Etappe 1 (Adresse, Art und Größe, Baujahr und Kaufpreis, Miete), dazu, was der Kern für den Deal-Score vermisst
   (`quickcheck.fehlt`: Bewirtschaftung bzw. Zinssatz und Tilgung). Ein Block gilt als beantwortet, sobald sein Kern steht, freiwillige
   Felder halten ihn nicht offen. „Weiß ich nicht“: `ueberspringen`, dann wird nichts angenommen.
5. Danach Kennzahlen aus denselben Kernen (live: Bruttorendite 4,60, Deal-Score 23, Stufe Kritisch mit den Antworten des Prüfers).

## 5 · Prüfergebnisse (an `12443e7b8`)

| Prüfer | ohne Datenbank | live Staging |
|---|---|---|
| `mcp-akquise-pruefen` (neu) | sauber, 72 Punkte | sauber, 98 Punkte (26 live) |
| `mcp-gefuehrt-pruefen` (neu) | sauber, 37 | im Lauf von `mcp-akquise --live` (3 Punkte) |
| `mcp-immometrica-pruefen` (neu, nachgebaute Schnittstelle) | sauber, 30 | ohne Zugang im Akquise-Lauf (1 Punkt) |
| `hub-dp-pruefen` (neuer Fall Token nicht im Text, mit Gegenprobe) | grün, 68 | grün, 70 |
| `mcp-bestaetigung-pruefen` (Prüfargumente der zwei neuen schreibenden Werkzeuge) | sauber, 67 | sauber, 89 |
| `mcp-werkzeuge-pruefen` | sauber, 83 | sauber, 107 |
| `mcp-pruefen` | sauber, 152 | sauber, 220 |
| `mcp-dokumente-pruefen` | sauber, 71 | sauber, 111 |
| `alexa-pruefen` | grün, 64 | |
| `ki-deckel-pruefen` | grün (keine neue OpenAI-Aufrufstelle, Auslese über `mcp/einlesen`) | |
| `mcp-integrationen`, `mcp-visuell`, `mcp-schwaerzen`, `mcp-mietspiegel`, `mcp-jahresabschluss`, `mcp-vorschlaege`, `vorschau`, `prompt-lecks` | alle sauber | |

Live geprüft (Testkonten `@mcp-akquise-pruefer.dealpilot.test`, abgeräumt): echte Auslese des Muster-PDFs, Ablage im Ordner Akquise
ohne Objekt, Quick-Check gleich `schnellcheck` (Bruttorendite, Cashflow, DSCR, Score), Anweisungsverdacht ohne Wirkung, Preisansage ohne
Abruf, Abruf ohne Token am Tor abgewiesen, Anlegen erst mit Token und genau einmal, Exposé am Objekt, Dublette mit Objektnummer,
SSRF (interne Adresse, Metadaten-Adresse, nicht freigegebener Host nie abgerufen), `groesse` über 20 MB vorab abgewiesen, echter
`datei_url`-Abruf (öffentliches Demo-Exposé auf Staging, Host nur in diesem Lauf freigegeben), 404 als sauberer Fehler ohne zweiten
Versuch, Hub-Kanal ohne Token im Text, geführte Eingabe mit Kennzahlen, ImmoMetrica ohne Zugang. **Kein kostenpflichtiger Abruf.**

Erster Live-Lauf rot gemessen und behoben: (1) Bruttorendite und Cashflow kamen als `undefined` an, weil `schnellcheck` sie unter
`kennzahlen` liefert. Der Vergleich im Prüfer war dabei grün, weil er `undefined === undefined` verglich. Jetzt verlangt er Zahlen
(v6080a). (2) Ohne Vorgaben im Profil meldet der Kern „Zinssatz und Tilgung“, `akquise_expose` nannte nur die Bewirtschaftung (v6080b).

## 6 · Was die Hub-Sitzung wissen muss

- Eingabe `akquise_expose`: `{ datei_url, dateiname, groesse, quelle, mime }`, zusätzlich `vorgang_ref`, `objekt_anlegen`; `datei_base64`
  und `text` gehen ebenfalls. Ausgabefelder und Fehlercodes: Hub-Vertrag Abschnitt 9a.
- **Host:** DealPilot holt nur von `MAKLERHUB_MCP_URL`-Host und `AKQUISE_URL_HOSTS` (Vorgabe `makler-hub.junker-immobilien.io`). Auf
  Staging ist keine der beiden Variablen gesetzt (gemessen per printenv im Container), es gilt die Vorgabe. Prod nicht gemessen. Für eine Staging-Hub-Adresse muss Marcel
  `AKQUISE_URL_HOSTS` in `/opt/dealpilot/.env` setzen.
- Die Datei-Adresse muss **ohne Weiterleitung** mit 200 und dem Dateiinhalt antworten, innerhalb von 30 Sekunden. DealPilot ruft sie
  genau einmal ab.
- Base64 im Rumpf bis 30 MB nur mit gültig geformten `X-DP-Zeit`/`X-DP-Signatur` (sonst 1 MB wie bisher).
- `naechster_aufruf` mit Token steht nur noch in `structuredContent`, im Text nur Name und `bestaetigung_noetig`.
- ImmoMetrica: `link_anfrage` ist der Link zum Inserat (es gibt keinen Anfrage-Link und keine Kontaktdaten).

## 7 · Grenzen (ehrlich)

- `akquise_expose` ist als lesend eingestuft (`readOnlyHint: true`), legt aber das Original in die eigene Ablage (Ordner Akquise) und einen
  Einlese-Vorgang an (wie `expose_text_einlesen`). Kein Objekt, keine Kosten. Gewollt für die Postfach-Automatik des Hubs.
- In Claude (`/mcp`) läuft die Ausgabe wie bei den Einlese-Werkzeugen durch die Pseudonymisierung: die Anschrift aus dem Exposé erscheint
  dort als Platzhalter (`[Anschrift 1]`), der Rücktausch beim nächsten Aufruf greift. Im Hub Klartext.
- Ein Exposé, dessen Anschrift die Auslese nicht vollständig liest, wird nicht als Dublette erkannt (Vergleich über Straße, Hausnummer, PLZ bzw. Ort).
- `SERVER_VERSION` in `mcpRpc.js` nicht erhöht (die Datei hatte offene Änderungen eines anderen Strangs).
- Prod: nicht ausgerollt.
