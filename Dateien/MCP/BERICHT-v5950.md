# v5950 · Objektauswahl bei doppelter Adresse, Kaufpreisniveau nicht als Miete

Stand 03.12.2026. Staging ausgerollt (Backend und mb-backend neu gebaut). Prod nicht angefasst, in Prod-Datenbanken nur gelesen.

Zwei Befunde von Marcel am Claude-Connector, beide zu „Am Markt 9, Kabelsketal".

## A · Objektauswahl bei doppelter Adresse

**Marcel:** Claude bot „Objekt 23“ und „Objekt 2“ an. „damit kann man gar nichts anfangen. Vielleicht sollten wir die ID mit angeben. Und ob die im Ankauf sind oder im Bestand. Und worin die sich unterscheiden oder wann die angelegt wurden.“

### Ursache (gemessen)

- Die Mehrdeutigkeit entsteht in `agentWerkzeuge.js` `_findeObjekt` (drei Stellen, Adresse trifft mehrere Objekte gleich gut, `telegramDialogService.objektRaten` meldet `mehrdeutig`). Die Kandidaten trugen nur `{ nummer, adresse }`. Bei gleicher Adresse ist die Adresse genau das, was nicht unterscheidet, und die laufende Nummer gibt es in der App nicht.
- `objekte_liste` lieferte je Objekt Nummer, id, Adresse, Kaufpreis und Scores, aber keine Objektnummer, keinen Status, kein Datum. `telegramDialogService.objekteListe` las die Objektnummer aus `data.seq`, die Objektnummer der App steht aber in der Spalte `objects.seq_no`, also kam dort immer `null` an.
- Auf Prod (nur gelesen) gibt es „Am Markt 9“ zweimal: Objektnummer 2026-1002 (Verloren, angelegt 07.07.2026) und 2026-1007 (Gewonnen · im Bestand, angelegt 04.09.2026), Kaufpreis, Wohnfläche und Baujahr gleich. Der Bericht vom 03.12. (Bericht 90) lief für **2026-1002, das verlorene Objekt**.

### Änderung

| Teil | Stelle |
|---|---|
| Steckbrief je Objekt: Objektnummer (`seq_no`), Adresse, Status mit den Worten der App (In Prüfung (Ankauf), Gewonnen · im Bestand, Verloren), angelegt am, geändert am, Objektart, Kaufpreis, Wohnfläche, Baujahr | `backend/src/services/telegramDialogService.js` `objektSteckbrief` Z. 110 (eine Stelle für Claude, Telegram-Agent und Telegram-Unterlagen) |
| `unterscheidet_sich_in`: nur die Felder, die zwischen den Kandidaten verschieden sind (Status, Kaufpreis, Wohnfläche, Baujahr, Objektart, Anzahl Marktberichte, angelegt, geändert), sonst „in keinem gespeicherten Feld (vermutlich doppelt angelegt)“ | `telegramDialogService.js` `unterschiedeSetzen` Z. 135 |
| `objekteListe` liest `seq_no`, Status und Datum | `telegramDialogService.js` Z. 165 |
| Kandidatenliste mit Steckbrief und Zahl der Marktberichte (Historie des Objekts, 5 s Frist) an allen drei Rückfragestellen | `agentWerkzeuge.js` `kandidatenListe` Z. 4217, Aufrufe Z. 4034, 4051, 4121 |
| Hinweis an das Modell: Objektnummer, Status, angelegt am und Unterschied nennen, nie nur „Objekt 2“, id für den Folgeaufruf | `agentWerkzeuge.js` `HINWEIS_RUECKFRAGE` Z. 4231, genutzt in `mcpWerkzeuge.js` Z. 861 (Claude) und `agentLauf.js` Z. 395 (Telegram-Agent) |
| `objekte_liste`: je Objekt Objektnummer, Status, angelegt, geändert, Objektart, Wohnfläche, Baujahr, bei gleicher Adresse `unterscheidet_sich_in` und `gleiche_adresse_wie`, Hinweisfeld, Werkzeugbeschreibung | `agentWerkzeuge.js` Z. 66 bis 135, Beschreibung im Werkzeugkatalog |
| `objekt_schnellblick` nennt Objektnummer, Status und angelegt am | `agentWerkzeuge.js` `_objektKopf` Z. 4209, Rückgabe Z. 2812 |
| Telegram „Unterlagen anfragen“: Objektliste mit Nr. und Status, Rückfrage bei mehreren Treffern mit Objektnummer und Unterschied (vorher „Das passt zu mehreren: Am Markt 9 · Am Markt 9. Welche Nummer?“), die Kandidaten werden die neue Liste | `telegramUnterlagenService.js` Z. 377, Z. 412 |

### Beispiel einer neuen Kandidatenliste (erfundene Daten)

```json
{ "ok": false, "rueckfrage": true,
  "kandidaten": [
    { "nummer": 1, "id": "aaaaaaaa-…-0001", "objektnummer": "2026-1001", "adresse": "Musterweg 3, 12345 Beispielstadt",
      "status": "verloren", "status_text": "Verloren", "angelegt_am": "07.07.2026", "geaendert_am": "27.10.2026",
      "objektart": "ETW", "kaufpreis_eur": 132000, "wohnflaeche_m2": 118, "baujahr": "1998", "marktberichte": 2,
      "unterscheidet_sich_in": "Status Verloren, Anzahl Marktberichte 2, angelegt am 07.07.2026, zuletzt geändert 27.10.2026" },
    { "nummer": 2, "id": "aaaaaaaa-…-0002", "objektnummer": "2026-1007", "adresse": "Musterweg 3, 12345 Beispielstadt",
      "status": "bestand", "status_text": "Gewonnen · im Bestand", "angelegt_am": "04.09.2026", "geaendert_am": "03.12.2026",
      "objektart": "ETW", "kaufpreis_eur": 132000, "wohnflaeche_m2": 118, "baujahr": "1998", "marktberichte": 0,
      "unterscheidet_sich_in": "Status Gewonnen · im Bestand, Anzahl Marktberichte 0, angelegt am 04.09.2026, zuletzt geändert 03.12.2026" } ],
  "hinweis": "Mehrere Objekte passen. Frag zurück und nenne je Objekt die OBJEKTNUMMER (z. B. 2026-1056), den Status (status_text), angelegt am und, was es von den anderen unterscheidet (unterscheidet_sich_in). Nie nur eine laufende Nummer wie „Objekt 2“. …" }
```

Claude fragt damit etwa: „Musterweg 3 gibt es zweimal: 2026-1001 (Verloren, angelegt 07.07.2026, 2 Marktberichte) und 2026-1007 (Gewonnen · im Bestand, angelegt 04.09.2026). Welches meinst du?“

## B · Falsche Zahl im Bericht: Kaufpreis je m² als „Mietniveau“

### Ursache (gemessen, Prod nur lesend)

- Bericht 90 (`mb.market_reports`, 03.12.2026, Stufe 2, Objekt 2026-1002): im KI-Text steht „Das Mietniveau für vergleichbare Bestandswohnungen wird mit 1.411,84 Euro je Quadratmeter bei 25 vermieteten Wohnungen dokumentiert“.
- Die Zahl ist `payload.marktkontext.vermietung.vermietet_median_sqm` = 1411.84 (n = 25, frei 1.560,05, n = 66). Sie kommt aus `MarktkontextService.js`: `offerType: 'Kauf'`, `analyzedField: 'PREISPROQM'`, also der **Median der Kauf-Angebotspreise je m² vermieteter Wohnungen**. Das Feld des Partners ist ein Kaufpreis, keine Miete.
- Der KI-Auftrag (`ReportGenerationService.js`, Kapitelgruppen g2/g3) nannte die Zahl nur „vermietete Wohnungen liegen bei 1.411,84 EUR/m2 (25 Angebote)“, ohne „Kauf“. Das Modell machte daraus eine Miete. Kein Code beschriftet das Feld falsch, die Verwechslung entsteht im Fließtext.
- Wie oft: mit der neuen Prüfung über alle gespeicherten Berichte mit Marktkontext gemessen, **Staging 10 von 396, Prod 1 von 57** (Bericht 90). Alle Treffer sind echte Verwechslungen („medianen Mieten von 2.132 €/m² für vermietete Objekte“, „Mieten um 2.370 Euro je Quadratmeter“ …).
- App-Ansicht und Profi-PDF zeigen den Marktkontext nicht als eigene Zeile, sondern nur über den KI-Text (`report_md`). Die Verwechslung steckte also in allen drei Ausgaben (App, Profi-PDF, Claude), über denselben Text. Dieselbe nackte Formulierung stand im Pilot-Analyse-Auftrag (`openaiService.js`) und im Sprach-Kontext (`voice-import.js`).

### Änderung

| Teil | Stelle |
|---|---|
| Faktenzeilen im KI-Auftrag: „Kaufpreisniveau (Kauf-Angebotspreise je m2 Wohnflaeche, KEINE Miete): vermietete Wohnungen …“, Energieklassen und Vergleichsbasis ebenso | `marktbericht/backend/src/services/ReportGenerationService.js` Z. 80 bis 82, Z. 338 bis 342 |
| Prüfzahlen: alle Kaufpreisniveaus mit Namen und Verbot „Mietniveau“ im Auftrag | `marktbericht/backend/src/lib/ki_text_pruefung.js` `kaufQmWerte` Z. 117, `faktenAnweisung` Z. 191 |
| Nachprüfung Befund 10 `kaufpreis_als_miete`: Satz nennt eine dieser Zahlen (±1 €), trägt ein Mietwort (Mietniveau, Miete, Mietpreis …, nicht „vermietet“) und kein Kaufwort → neu schreiben lassen, sonst Satz entfernen | `ki_text_pruefung.js` Z. 313 |
| Gespeicherte Berichte: `GET /reports/one` gibt den Text ohne den falschen Satz aus (Datenbank unberührt), also App-Ansicht, Profi-PDF und Claude | `ki_text_pruefung.js` `ohneKaufpreisAlsMiete` Z. 405, `marktbericht/backend/src/routes/api.js` Z. 1611 |
| Claude bekommt die Zahl mit fertigem Namen: `zahlen.kaufpreisniveau_eur_qm` { alle_wohnungen, vermietete_wohnungen, freie_wohnungen, Anzahl Angebote, bedeutung „Kaufpreisniveau, keine Miete“ }, Hinweis: bei Widerspruch gilt die Bezeichnung aus `zahlen` | `backend/src/services/agentWerkzeuge.js` `_berichtZahlen` Z. 3789, Hinweis in `marktbericht_abrufen` |
| Pilot-Analyse-Auftrag und Sprach-Kontext gleich benannt | `backend/src/services/openaiService.js` Z. 772 bis 774, `frontend/js/voice-import.js` Z. 3954, Buster `index.html` `voice-import.js?v=v5950` |

Anbieternamen kommen in keinem neuen Kundentext vor. Neue Kundentexte ohne „–“ und „;“ (Prüfer).

**Offen, nicht in diesem Paket:** der Stub-Bericht (ohne KI) trägt in der Überschrift „Marktkontext (GeoMap-Aggregate …)“. Laut Zustimmung vom 26.11. gehört der Vermerk nur in den Quellenblock. Gemeldet, nicht geändert.

## Kontingent: „dafür wurde keins verbraucht“ ist richtig

Gemessen auf Prod, nur lesend:

| Wann | Was | Kontingent |
|---|---|---|
| 27.10.2026 12:56 | Objekt 2026-1002, Stufe 1 | 1 (`ai_credits_log`, cost 1) |
| 27.10.2026 12:57 | Objekt 2026-1002, Stufe 3 (Wertermittlung) | 1 (cost 1, wert_stufe 3) |
| 03.12.2026 13:15 | Objekt 2026-1002, Stufe 2 (Bericht 90) | **0** (`marktbericht_cost_log` liters 0, kein Eintrag in `ai_credits_log`) |

Kein Abrechnungsfehler: `routes/marktbericht.js` `_faelligeStufeFuer` liest die bezahlte Tiefe je Objekt (`aiCreditsService.bezahlteStufeMarktbericht`). Für 2026-1002 war Stufe 3 am 27.10. bezahlt, eine Stufe 2 ist darin enthalten, also fällig 0 (Regel seit v1125/v1183). Es wurde ein **neuer** Bericht erzeugt, kein alter wiederverwendet. Kosten für DealPilot: Bewertungspartner 0,65 €, KI 0,0234 €.

Nebenbefund: der Bericht lief für das verlorene Objekt 2026-1002, nicht für den Bestand 2026-1007. Genau das verhindert die neue Rückfrage.

## Prüfungen

| Prüfer | Ergebnis |
|---|---|
| `tools/mcp-pruefen.mjs` | sauber, 149 Punkte (neu: Abschnitt „v5950 Objektauswahl“, 16 Punkte). Gegenprobe: alte Kandidatenform → ROT |
| `tools/ki-text-zahlen-pruefen.mjs` | GRÜN 75/75 (neu: Abschnitt 10, echter Satz aus Bericht 90, Rundung, Gegenfälle, gespeicherter Bericht) |
| `tools/prompt-lecks-pruefen.mjs` | sauber |
| `tools/flow-zugang-pruefen.mjs` | 46/46 |
| `tools/buster-ebenen-pruefen.mjs` | sauber |
| `tools/mcp-schwaerzen-pruefen.mjs` | 69 Punkte sauber |
| `tools/flow-agent-pruefen.mjs` | 12/12 |
| Telegram-Läufer im Container (`tools/agent-pruefung/`) | siehe Nachweis unten |

## Nachweis Staging

Ausgerollt: `git pull --ff-only` auf Staging, `docker compose -f docker-compose.prod.yml up -d --build backend mb-backend` (Commit 213f29f81, danach v5950a für das Status-Wort, nur Backend). Beide Container tragen den neuen Stand (grep im Container).

| Messung | Ergebnis |
|---|---|
| `tools/mcp-pruefen.mjs --live` (Staging, echte DB, öffentliche Adresse) | sauber, 217 Punkte |
| echte Kandidatenliste auf Staging (nur lesend, Konto des Telegram-Prüfers, Adresse „Musterstr“) | 7 Kandidaten mit Objektnummer, Status, angelegt am, Zahl der Marktberichte und Unterschied, z. B. „Musterallee 16“ zweimal: 2026-1291 (Gewonnen · im Bestand, 0 Marktberichte) und 2026-1217 (In Prüfung (Ankauf), 2 Marktberichte) |
| gespeicherte Berichte über `GET /reports/one` im mb-backend | Bericht 263 und 666: in der Datenbank steht „Mieten von 2.132 €/m²“ bzw. „Mieten um 2.370 Euro je Quadratmeter“, ausgeliefert wird der Text ohne diesen Satz. Datenbank unverändert |
| `pruef-telegram-unterlagen.js` im Container | 57 Prüfungen, 0 fehlgeschlagen |
| `pruef-adresssuche.js` im Container | 23 von 23 grün, „Am Markt“ bleibt mehrdeutig |
| `pruef-aktionen.js` im Container | bricht bei „Musterstr“ mit `mehrdeutig` ab. **Nicht durch v5950:** auf dem Staging-Konto des Prüfers gibt es seit dem 22.11. sieben Muster-Adressen (Musterhof, Musterallee zweimal, Musterweg …), „Musterstr“ ist dort wirklich mehrdeutig. Der Abbruch zeigt jetzt die Kandidaten mit Objektnummer. Die Probe gehört auf eine eindeutige Adresse umgestellt, hier nicht geändert |

**Staging-Abnahmepunkt, nicht gemessen:** ein neu erzeugter Bericht Stufe 2 mit Marktkontext (kostet beim Bewertungspartner rund 0,65 €). Die Nachprüfung ist am echten Satz aus Bericht 90 und an den gespeicherten Texten belegt, der Neuschreib-Lauf des Modells nicht.

Prod nicht ausgerollt (Auftrag). In Prod-Datenbanken nur gelesen.
