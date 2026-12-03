# v5960 · Mietspiegel über den Claude-Connector

Stand 03.12.2026. Staging ausgerollt (Backend neu gebaut, mb-backend unverändert). Prod nicht angefasst, keine Prod-Datenbank gelesen.

**Marcel:** „Ich habe über den MCP-Connector in Claude versucht, den Mietspiegel für Bielefeld abzurufen. Dabei wurde mir kein amtlicher Mietspiegel ausgegeben … Das darf nicht passieren, wenn die Informationen im Deal Piloten bereits vorhanden sind.“

## Ursache Bielefeld (gemessen)

- Der Mietspiegel war da: `marktbericht/backend/src/lib/mietspiegel/werte/05711000.json` (Bielefelder Mietspiegel 2026, qualifiziert, Tabelle, frei, gültig 01.07.2026 bis 30.06.2028). Die Route `GET /mietspiegel?ags=05711000&baujahr=1970&wfl=70` auf Staging liefert 6,18 / 7,27 / 8,43 €/m², Seite 11.
- **Kein Werkzeug des Connectors rief diese Route.** Für Mietfragen gab es nur `marktmiete` (`agentWerkzeuge.js` → `objektWissen.marktmiete`). Das liest vier Dinge: Register (durchschnittliche Miete der Kauffälle, aus denen der Ausschuss den Liegenschaftszins ableitet), Zensus 2022 (Bestandsmiete), Angebote aus vorhandenen Marktberichten, Ist-Mieten eigener Objekte. Verzeichnis, Wertedatei, Näherung Stufe N und Vergleichsmiete der Wohnung fehlten.
- Nachgestellt über `/mcp` mit einem Testkonto auf Staging: `marktmiete { ort: Bielefeld, ETW, 70 m², 1970 }` liefert die Quellen „amtlich (Miete der Kauffälle)“ und „Bestand (Zensus)“, kein Mietspiegel. Claude hatte also nur Kauffall-Miete und Zensus und keine ortsübliche Vergleichsmiete.

## Quellen und Erreichbarkeit über den Connector

| Quelle | Ort | vorher | nachher |
|---|---|---|---|
| Mietspiegel-Verzeichnis (Art, Stand, Gültigkeit, Vermutungsfrist, Herausgeber, Link) | `lib/mietspiegel/verzeichnis.json`, Route `/mietspiegel` | nein | ja, `mietspiegel` |
| Mietspiegel-Werte frei (Tabellenfeld, Rechenweg, Spanne, Lage, Ausstattung, Zu-/Abschläge) | `werte/<ags>.json`, `werte.js` | nein | ja |
| Gesperrte Gemeinde-Mietspiegel a, c (M8, nur der eine Wert) | `werte/` mit freigabe gesperrt, `daten-lokal/mietspiegel-gesperrt/` | nein | ja, nur Wert und Spanne der Anfrage |
| Verbands-Mietspiegel b | `werte/` gesperrt b | nein | nie (Existenz und Link ja, Werte nein) |
| Lage-Verzeichnis je Adresse (Frankfurt Lage 1 bis 10, v5910) | `lib/mietspiegel/lage.js` | nein | ja (strasse, hnr) |
| DealPilot-Näherung Stufe N | `naeherung.js` | nein | ja, gekennzeichnet |
| Vergleichsmiete der Wohnung, Einordnung, Zielbild-Maximum (Bestand, Neuvermietung) | `lib/mietanker.js` in der Route | nein | ja |
| Mietpreisbremse, Kappungsgrenze | `/schnell/ort` | nein | ja |
| Zensus 2022 Bestandsmiete | `/zensus/objekt` | ja, `marktmiete` | ja, beide (in `mietspiegel` nur als Teil der Näherung, als Bestandsmiete benannt) |
| Miete der Kauffälle (Register) | `/register/probe` | ja, `marktmiete` | ja, `marktmiete` |
| Angebotsmiete aus Marktberichten | `mietBelegeService` | ja, `marktmiete` | ja, `marktmiete` |
| Raster `/mietspiegel/raster` | Route | nein | nein (bewusst: Tabelle, für gesperrte Spiegel ohnehin nur Näherung) |

## Gebaut

| Teil | Stelle |
|---|---|
| Werkzeug `mietspiegel` (lesen, kostet nichts) | `backend/src/services/mcp/mietspiegel.js` Z. 370 (`WERKZEUGE`), Funktion `mietspiegel` Z. 268 |
| EINE Rechnung: der Connector ruft dieselbe Funktion wie die App-Route | `backend/src/routes/marktbericht.js` `mietspiegelHolen` Z. 560, Route `/mietspiegel` Z. 570 ruft sie auch |
| Parameter wie die App (potenzial.js `msWerteFuer`, `msMerkmalQuery`, `DpMieteRegel.query`): Merkmale in derselben Reihenfolge, `wfl_objekt` + `einheiten` beim ganzen Objekt, je Wohnungsgröße bei erfassten Einheiten, Faktor Neuvermietung aus `browser_vorgaben` | `mcp/mietspiegel.js` Z. 47, Z. 58, Z. 298 bis 325 |
| Registrierung, eine Zeile | `backend/src/services/mcpWerkzeuge.js` Ende der Liste `EIGENE` |
| Server-Instruktion Regel (11): Mietspiegel, Vergleichsmiete, Miethöhe, Mieterhöhung, Kappung, Bremse immer `mietspiegel`, keine Websuche, keine Schätzung | `backend/src/services/mcpRpc.js` `ANLEITUNG` |
| Ausgabe Markdown (Tabelle) + JSON-Text + `structuredContent` für Werkzeuge mit `_darstellung.markdown` | `mcpRpc.js` `eigenerAufruf`, letzte Zeilen |
| `marktmiete`: Beschreibung verweist auf `mietspiegel` (nur Beschreibung) | `backend/src/services/agentWerkzeuge.js` Werkzeugkatalog `marktmiete` |
| Prüfer | `tools/mcp-mietspiegel-pruefen.mjs` (A ohne DB, 21 Punkte), `tools/mcp-mietspiegel-pruefen.live.cjs` (B Staging) |

**Ausgabe je Aufruf:** Mietspiegel (vorhanden, Art qualifiziert/einfach, Stand, Erhebung, gültig ab/bis, Vermutung § 558d bis, Herausgeber, Link, Häuser-Regel, „Werte in DealPilot“ frei / nur Einzelwert / nicht ausgebbar), Auswahl (Lage, Lagegebiete, Ausstattung, Zu-/Abschläge mit Betrag nur bei freien Spiegeln), je Wohnung Stufe, ortsübliche Vergleichsmiete je m² und je Monat mit Spanne und Einordnung, Tabellenfeld und Rechenweg (nur frei), Näherung mit Rechenweg und Zensus-Bestandsmiete, mögliche Miete Bestand und Neuvermietung, Ist-Miete getrennt, Mietpreisbremse und Kappungsgrenze, fehlende Angaben mit Grund, Einschränkungen, sechs Begriffe getrennt erklärt (Vergleichsmiete, Mietspiegel, Angebotsmiete, Ist-Miete, potenzielle Miete, Näherung).

**Rechte:** der Connector schickt immer `nur_frei=1`, auch auf Staging (die Ausgabe verlässt DealPilot). Damit gilt M8 ohne eigene Regel: freie Spiegel vollständig, Gemeinde-Spiegel a, c nur der eine Wert, beim Connector zusätzlich ohne Tabellenfeld, Seite, Rechenweg und Zu-/Abschlagsbeträge, Verbands-Spiegel b nie (Herausgeber nur „Mieter- und Vermieterverbände“, die Route rechnet die Näherung).

## Testfälle: Connector gegen App-Route (Staging, gleiche Eingaben, Zahl für Zahl)

Die App-Abfrage baut der Prüfer selbst nach `potenzial.js` (nicht aus dem Modul), die Gemeinde holt er wie die App (`POST /wertparameter/zinssatz`), gefragt wird `GET /mietspiegel` mit `nur_frei=1` (= Proxy der App auf Prod). Verglichen: Vergleichsmiete, unten, mittel, oben, Mietspiegel-Mittelwert, Näherung, Bestand zulässig, Neuvermietung max, Wohnfläche. Alle gleich.

| Fall | Stufe | m² | Connector €/m² | App €/m² | Spanne | je Monat |
|---|---|---:|---:|---:|---|---:|
| Bielefeld, nur Ort (Marcels Frage) | Verzeichnis, Baujahr/Wohnfläche als fehlend | | | | | |
| Bielefeld, Ort, Bj 1970 | qualifiziert | 70 | 7,27 | 7,27 | 6,18 bis 8,43 | 508,90 |
| Bielefeld, Objekt, gute Lage, Bj 1985 | qualifiziert | 82 | 8,53 | 8,53 | 7,25 bis 9,89 | 699,46 |
| Bielefeld, MFH 3 Wohnungen + Gewerbe | qualifiziert | 55 / 75 / 80 | 7,27 / 7,36 / 7,36 | gleich | | 399,85 / 552,00 / 588,80 |
| Hamburg, Tabelle, normale Lage | qualifiziert | 65 | 8,59 | 8,59 | 7,70 bis 11,31 | 558,35 |
| Hamburg ohne Lage (unvollständig) | kein Wert, Lage fehlt ohne Standard | 65 | | | | |
| Hamburg ohne Baujahr (unvollständig) | kein Wert, Baujahr fehlt | 65 | | | | |
| Wolfsburg, Regression | qualifiziert | 75 | 6,62 | 6,62 | 5,87 bis 6,85 | 496,50 |
| Frankfurt, Zeil 10, Lage 2 aus Lage-Verzeichnis | Einzelwert (gesperrt a) | 70 | 9,61 | 9,61 | 8,07 bis 11,15 | 672,70 |
| Neumünster | einfach | 60 | 7,90 | 7,90 | 7,00 bis 8,80 | 474,00 |
| Minden | Einzelwert (gesperrt a) | 70 | 7,07 | 7,07 | 6,01 bis 8,20 | 494,90 |
| Solingen, Verbands-Spiegel | Näherung N | 70 | 6,78 | 6,78 | 5,92 bis 7,66 | 474,60 |
| Hüllhorst, kein Mietspiegel | Näherung N | 70 | 5,83 | 5,83 | 5,09 bis 6,59 | 408,10 |

`node tools/mcp-mietspiegel-pruefen.mjs --live`: sauber (RC=0), 103 Punkte. `node tools/mcp-pruefen.mjs` (A): sauber, 149 Punkte.

## Commits

- `892dd0723` v5960: Werkzeug mietspiegel, mietspiegelHolen, Registrierung, Regel 11, structuredContent, marktmiete-Beschreibung
- `4cfab9c64` v5960a: fehlende Lage ohne Standard (Hamburg), Prüfer

## Offen

- **Angebotsmiete im Zielbild:** die App schickt `markt_qm` (Angebotsmiete des Objekts nach Abschlag, `config.js mieteAngebotAbschlag`, rechnet der Browser) mit. Das ändert nur „Neuvermietung ohne Mietpreisbremse“. Der Connector schickt es nicht, dort rechnet die Route mit dem Faktor der Einstellung. Die Vergleichsmiete selbst ist davon nicht berührt. Für Gleichheit müsste die Abschlagsstufe ins Backend (Kern als Parameter).
- **Gemeinde zur PLZ:** ohne Objekt nimmt der Connector die Gemeinde aus PLZ (`/ags`) bzw. Ort (öffentliches PLZ-Verzeichnis wie `marktmiete`). Die App nimmt `gemeindeEindeutig(plz, ort)`. Bei allen Testfällen gleich, bei PLZ über mehrere Gemeinden kann der Kreis gewählt werden. Abhilfe bei Bedarf: `ags` oder Ort mitgeben.
- **Einheiten-Erkennung:** der Connector rechnet je Wohnung, sobald `_mfh.einheiten` Wohnungen mit Fläche führt. Die App prüft zusätzlich `artAktiv(objart)` (DHH/EFH erst mit Einheiten). Bei EFH mit gespeicherten Einheiten kann das abweichen.
- **Staging-Unterschied gewollt:** auf Staging zeigt die App bei Verbands-Spiegeln (z. B. Solingen) die Werte, weil ihr Proxy dort ohne `nur_frei` fragt (5,81 €/m²). Der Connector gibt sie nie aus. Auf Prod sind App und Connector gleich.
- **Prod-Rollout** nicht gemacht (Auftrag). Danach in Claude echt nachfragen: „Wie hoch ist der Mietspiegel in Bielefeld für 70 m², Baujahr 1970?“.
