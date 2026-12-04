# v6150 · Akquise über den Connector fremd steuern: Pipeline, Wächter, Einstellung, Datei öffnen, Herkunft

Stand 04.12.2026. Commits `3ae10c721` (v6150) und `6d17f11ae` (v6150a), dieser Bericht im Folgecommit. Staging: Sicherung
`/root/backups/haupt-20261204-1020-v6150.sql.gz` (66 MB, Kopf gelesen), `git pull --ff-only`, Backend neu gebaut, **Migration 144 angewandt**.
**Prod nicht angefasst.**

Marcel 04.12.2026: „Dass wir das alles fremd steuern können.“ Gebaut ist die DealPilot-Seite. Postfach, Aufgaben und Mail-Entwürfe führt
der Makler-Hub. DealPilot ruft dessen Werkzeuge serverseitig über `services/mcpHub.js`, wenn das Konto verknüpft ist (Hub 0.40.0:
`aufgabe_anlegen`, `mail_entwerfen`).

## 1 · Ablauf Treffer → Anschreiben → Exposé → Prüfung → Entscheidung

1. **Treffer.** Der Wächter einer ImmoMetrica-Suche (`immometrica_regel_setzen`: an/aus, höchster Preis, Mindest-Bruttorendite, Meldung ab
   x Prozent Preissenkung) wertet im vorhandenen Abgleich jedes Angebot aus. Ziel erreicht → Fall `treffer` + Aufgabe „Anbieter anschreiben: …“
   mit Link zum Inserat (Hub `aufgabe_anlegen` mit `ref = pipeline_id`, sonst in DealPilot). Preissenkung an einem offenen Fall → Preis
   vorher, Ereignis, Aufgabe „Preis gesenkt: …“. Von Hand: `akquise_fall_anlegen`.
2. **Angeschrieben.** Marcel hakt die Aufgabe im Hub ab → der Hub ruft `akquise_status_setzen { pipeline_id: ref, status: "angeschrieben" }`
   (Rückfrage, dann sofort `naechster_aufruf`, siehe 5). In Claude: Knopf „Angeschrieben“ im Board.
3. **Exposé erhalten.** Kommt das Exposé im Postfach an, ruft der Hub wie bisher `akquise_expose` (neu: `pipeline_id`, `absender`). DealPilot
   ordnet zu: `pipeline_id` > derselbe Vorgang > Link bzw. Inserats-Id im Text > Anschrift > Absender-Domain (genau ein wartender Fall) >
   PLZ und Preis ±3 % bzw. Fläche ±2 m² > sonst neuer Fall (Quelle Exposé). `pipeline_id` steht **oben** in `structuredContent`.
4. **Geprüft.** Rechnet der Quick-Check (v6130, wie die App), steht der Fall auf `geprueft` mit Score, Stufe, Urteil, Gesamturteil, Offerte,
   Marktspanne. Fehlen Angaben, bleibt er `expose_erhalten`. Aufgabe „Wie weiter mit <Anschrift>?“ (Gesamturteil, Offerte, Absprung) bzw.
   „Exposé prüfen: Angaben ergänzen für …“. Im Hub-Kanal legt DealPilot keine eigene Aufgabe an (der Hub legt „Exposé prüfen“ mit
   `ref = pipeline_id` an), sondern liefert `aufgabe_vorschlag { titel, notiz, link, ref }`. Ist die MPI-Einstellung aus: `einstellung_mpi`
   mit Frage, Kosten und `naechster_aufruf` auf `einstellung_mpi_automatik`.
5. **Entschieden.** `akquise_anlegen` bzw. `immometrica_uebernehmen` legen das Objekt an und stellen den Fall selbst auf `entschieden`
   (`anlegen`, mit `objekt_id`). `akquise_verwerfen` mit Grund. Wieder öffnen über `akquise_status_setzen` mit `geprueft`.

Live gemessen (Staging, erfundene Daten): Regel 300.000 € / 3,5 % → ein Fall aus zwei Angeboten, zweiter Lauf legt keinen an → Angeschrieben
nach Bestätigung → Exposé-Text mit Inserats-Link zugeordnet (`inserat`), Quick-Check Score 18 KRITISCH „Finger weg. Weitersuchen“, Status
`geprueft` → Aufgabe „Wie weiter mit …?“ → `akquise_anlegen` → Fall `entschieden/anlegen` mit Objekt → Steckbrief „Aus Unterlagen übernommen“
10 Felder.

## 2 · Werkzeuge und Ansichten

| Werkzeug | Stufe | Stelle |
|---|---|---|
| `akquise_pipeline` (Board, Ansicht `ui://dealpilot/pipeline-v6150.html`) | lesen | `backend/src/services/mcp/pipeline.js:218`, Ansicht `mcp/ui/pipeline.html`, Registrierung `visuell.js` (PIPE) |
| `akquise_status_setzen` | schreiben (Token) | `pipeline.js:245` |
| `akquise_verwerfen` | schreiben (Token) | `pipeline.js:283` |
| `akquise_fall_anlegen` | schreiben (Token) | `pipeline.js:288` |
| Exposé → Fall, Aufgabe, Mail-Entwurf, Fall schließen | intern | `pipeline.js:315` `exposeZuordnen`, `:180` `aufgabe`, `:204` `mailEntwurf`, `:404` `objektAngelegt` |
| `immometrica_regeln` | lesen | `backend/src/services/mcp/waechter.js:160` |
| `immometrica_regel_setzen` | schreiben (Token) | `waechter.js:185` |
| Wächter im Takt | intern | `waechter.js:64` `pruefen`, `:101` `auswerten`; Haken `backend/src/services/immometricaFlow.js:134, 140, 163, 199` |
| `einstellung_mpi_automatik` | schreiben (Token) | `backend/src/services/mcp/steuerung.js:109`, Kosten `:66`, Bewahren `:96` (Aufruf in `routes/userSettings.js`) |
| Quick-Check mit MPI (Einstellung an) | intern | `steuerung.js:200` `qcHuelle`, `:152` `mpiFuerQuickcheck`, Merker `mcp_mpi_merker` |
| `ablage_datei_oeffnen` | lesen | `steuerung.js:217`, Absprung `frontend/js/sprung.js:88` (`zu=datei`), Buster `index.html` v6150 |
| Aus Unterlagen übernommen | intern | `steuerung.js:235` `ausUnterlagen` (+ `ausExpose`), Ansicht `auswertung.html:305` |
| Nachbereitung je Werkzeug | intern | `steuerung.js:293`, eine Zeile in `mcpWerkzeuge.js:995` (vor `so_sagen`) |
| Steckbrief wie die App | Ansicht | `auswertung.html:291` `dpzHtml` (Abschnitt „Zusammensetzung der Bewertung“ und Score im Detail) |

Registrierung: `mcpWerkzeuge.js:769–770` (Pipeline, Wächter), `:1003` (Steuerung, nach `visuell`). `akquise_expose`: Parameter
`pipeline_id`, `absender` (`akquise.js`). `SERVER_VERSION` 6150. Migration `backend/migrations/144_akquise_pipeline.sql`:
`akquise_pipeline`, `akquise_waechter`, `mcp_mpi_merker`.

**Bilder** (`Dateien/MCP/v6150/`, nicht committet, lokal gerendert in Chrome, Board mit erfundenen Fällen, Steckbrief mit dem Demo-Objekt
Staging): `pipeline-1280.png`, `pipeline-800.png`, `pipeline-390.png` (5, 2 bzw. 1 Spalte, ohne waagrechten Überlauf), `steckbrief-1280.png`,
`steckbrief-800.png`, `steckbrief-390.png`, `steckbrief-1280-investor-score.png`, `steckbrief-800-investor-score.png`.

## 3 · Die Punkte des Auftrags

- **A Pipeline:** umgesetzt und getestet. Karte: Preis, Preisänderung in Prozent, Bruttorendite, Score-Ring, Urteil, nächster Schritt, Verlauf
  (bis 60 Ereignisse), Knöpfe (Inserat öffnen, Angeschrieben, Exposé ist da, Quick-Check, Als Objekt anlegen, Verwerfen, Wieder öffnen).
  Schreibende Knöpfe zeigen in der Ansicht die Rückfrage von DealPilot und senden den `naechster_aufruf` erst nach „Ja“.
- **B Wächter:** umgesetzt und getestet mit nachgebauter Schnittstelle. Kein eigener Abruf. Konten mit aktiver Regel kommen zum vorhandenen
  Abgleich (`takt('immometricaFlow')`) dazu und fragen nur ihre überwachten Suchen ab. Halt bei 95 Prozent des Monatskontingents (Tarif 600),
  höchstens 25 neue Fälle je Suche und Lauf. Mail-Entwurf an den Anbieter **geht nicht**: ImmoMetrica liefert keine Kontaktdaten, die Aufgabe
  trägt den Link zum Inserat. **Wichtig:** Der Abgleich läuft auf Staging nicht (`FLOW_IMMOMETRICA_JOB` nicht gesetzt, gemessen per
  `printenv`). Solange er aus ist, entstehen keine Wächter-Fälle. Einschalten ist Marcels Entscheidung (Kontingent).
- **C Exposé-Rückläufer:** umgesetzt und getestet (Zuordnung, Status, Aufgabe). MPI läuft über v6130 (`dp_akquise_mpi_auto`).
- **D Datei öffnen:** umgesetzt. Der Link öffnet DealPilot mit einem Fenster „Ansehen oder herunterladen“ bzw. „In der Ablage bearbeiten“
  (Explorer am Objekt, sonst Einstellungen › Dokumente). Kein Inhalt an Claude. **Im Browser nicht nachgemessen** (Staging-Abnahmepunkt:
  Link aus `ablage_datei_oeffnen` angemeldet öffnen).
- **E Aus Unterlagen übernommen:** umgesetzt und getestet. Quellen: übernommene Einlese-Vorgänge (Feld, Wert, Datei, Seite, Datum),
  `_dp_herkunft` am Objekt, Mieterliste (Einheiten, mit Miete, mit Mietvertrag). **Befund:** am Demo-Konto stehen in `_dp_herkunft`
  19 Einträge „geschaetzt (Demo-Vorbelegung v1854)“. Die erste Fassung hätte sie als „aus Unterlagen“ gezeigt. Seit v6150a zählen
  geschätzte, angesetzte und vorbelegte Werte nicht (`geschaetzt_nicht_aufgefuehrt`). In `quickcheck_auswertung` nur mit `akquise_vorgang`
  (die Werte des Exposés), in `objekt_steckbrief` und `einlesen_stand` (mit Ziel) für das Objekt. In der Quick-Check-Ansicht (`quickcheck.html`)
  nicht gezeichnet (die Datei bearbeitete gerade ein anderer Strang), im Text und in `structuredContent` vorhanden.
- **F Einstellung per MCP:** umgesetzt und getestet. Rückfrage live: „Jeder automatische Abruf kostet 1 Marktpreisindikation aus deinem
  Kontingent (je Exposé mit vollständiger Anschrift, als Einzelpreis 0,90 Euro). Für dieselbe Anschrift wird nicht erneut abgerufen. Aktuell
  hast du noch 1 Marktpreisindikation. Überbuchen geht nicht: ist das Kontingent leer, wird nichts abgerufen und nichts berechnet.“ Freigabe
  „nie“ wird genannt und gilt weiter. Gespeichert am Konto (`browser_vorgaben.keys`, Vermerk `mcp_gesetzt`), ein alter Browser-Tab ohne den
  Schlüssel überschreibt ihn nicht (`routes/userSettings.js`). Hinweis mit `naechster_aufruf` in `akquise_expose`, `quickcheck_auswertung`
  und `tagesplan` (dort zusätzlich `akquise_offen` je Status).
  **Entscheidung (bitte bestätigen):** `dp_qc_mpi_auto` heißt in der App „vorausgewählt“ mit Vorgabe **an** (abgerufen wird erst auf Klick).
  Der Connector holt die MPI im Quick-Check deshalb nur, wenn der Wert am Konto **ausdrücklich `1`** ist (Haken in der App gesetzt oder
  `einstellung_mpi_automatik`). Ein nie angefasster Schalter kostet im Connector nichts. Abruf je Anschrift einmal (Merker, auch Akquise-Merker).
- **G Steckbrief wie die App:** umgesetzt (Darstellung, Zahlen unverändert). Kopf in Obsidian mit Gesamturteil und Empfehlungspille, zwei
  Karten mit Goldband, Ring 104 px (Spur `#f0ece3`, Farbe ≥ 70 Grün, ≥ 50 Gold, sonst Rot), Stufenpille, Balken je Gruppe mit Anteil,
  Kennzahlen und „x/y KPIs“, Fuß „Zählt … % zum Gesamtscore“, Positive und Negative Faktoren, wie `dpsh-score-hero.js zweiAnsichtHtml`.
  Die Tabellen mit allen Kennzahlen bleiben darunter. Die Karten sind wie in der App immer hell, auch im dunklen Host.

## 4 · Prüfer

| Prüfer | Ergebnis |
|---|---|
| `tools/mcp-pipeline-pruefen.mjs` (neu) | sauber, 82 Punkte (Werkzeuge, Board, Statuswechsel mit Token, Hub- und DealPilot-Aufgaben, Exposé-Zuordnung auf allen Wegen, Kosten-Text, Einstellung mit Token, bewahren, Quick-Check-Hülle, Datei öffnen, Herkunft, Kundentext, Gegenprobe) |
| `… --live` gegen Staging | sauber, 104 Punkte (22 live: Migration, Wächter, Board, fremdes Konto, Exposé → Fall, Einstellung an/aus, Anlegen, Herkunft, Hub-Kanal, aufgeräumt). Kein ImmoMetrica-Abruf, keine MPI abgerufen |
| `tools/mcp-immometrica-regeln-pruefen.mjs` (neu, nachgebaute Schnittstelle) | sauber, 33 Punkte (Ziele, Deckel 25, Takt nur überwachte Suchen, Halt bei 95 %, Regeln setzen mit Token, null löscht, Schema) |
| `mcp-bestaetigung-pruefen` (Prüfargumente der 5 neuen schreibenden) | sauber, 72 |
| `mcp-werkzeuge-pruefen` 83 · `mcp-pruefen` 152 · `mcp-akquise-pruefen` 124 · `mcp-quickcheck-pruefen` 62 · `mcp-visuell-pruefen` 98 · `hub-dp-pruefen` 68 · `takt-sperre-pruefen` · `mcp-immometrica-pruefen` 30 · `mcp-dokumente-pruefen` 71 · `alexa-pruefen` 64 · `vorschau-pruefen` · `prompt-lecks-pruefen` · `ki-deckel-pruefen` · `buster-ebenen-pruefen` | alle sauber |

`gold-audit.py` nicht gelaufen (kein Python hier). Die Ansicht des Connectors trägt Gold als Literal wie die übrigen Connector-Ansichten.

## 5 · Abhaken im Hub (Wunsch Hub 0.40.0, Punkt 4): wie gelöst

Kein Sonderweg. `akquise_status_setzen` läuft im Hub-Kanal durch dasselbe Einmal-Token-Tor: erster Aufruf → `naechster_aufruf` in
`structuredContent` → der Hub sendet ihn im selben Zug zurück. Das Abhaken ist das Ja des Nutzers. Der Token gilt einmal, 30 Minuten, nur
im Hub-Kanal (live und offline geprüft: ein Hub-Token wirkt in Claude nicht) und nur für genau diese Argumente. Statusübergänge kosten nie
etwas und löschen nichts. Gleicher Status: `ok: true, unveraendert: true` ohne Token.

## 6 · Was der Makler-Hub liefern muss

1. `aufgabe_anlegen { titel, faellig?, notiz?, link?, ref }` mit `structuredContent.aufgabe.id` (liegt mit 0.40.0 vor). DealPilot setzt
   `ref = pipeline_id`. Bitte `ref` in `hub_aufgaben` und `hub_tagesliste` mitliefern (zugesagt).
2. Beim Abhaken einer Aufgabe mit `ref`: `akquise_status_setzen { pipeline_id: ref, status }` und sofort den `naechster_aufruf` senden
   (Zuordnung Vorschlag: „Anbieter anschreiben“ → `angeschrieben`; „Wie weiter mit …?“ → Marcel wählt `akquise_anlegen` oder `akquise_verwerfen`).
3. `akquise_expose` mit `pipeline_id` (wenn die Mail zu einer Aufgabe mit `ref` gehört, z. B. Antwort auf die Anfrage) und `absender`
   (Absenderadresse der Mail). Danach `structuredContent.pipeline_id` als `ref` der Aufgabe „Exposé prüfen“, Titel und Notiz aus
   `pipeline.aufgabe_vorschlag`.
4. `mail_entwerfen { an, betreff, text }`: Offerte (v6130 `offerte.betreff`, `offerte.text`) an den Absender des Exposés. DealPilot kennt die
   Adresse nicht, deshalb legt der **Hub** diesen Entwurf an. Gibt die Antwort `structuredContent.entwurf.id` zurück, kann DealPilot sie am
   Fall merken (Funktion `mailEntwurf` vorhanden, wird nur mit bekanntem Empfänger gerufen).
5. Anfrage an den Anbieter eines ImmoMetrica-Treffers: ImmoMetrica liefert keine Kontaktdaten. Optional kann der Hub aus dem Inserat-Link
   einen Entwurf vorbereiten, DealPilot liefert nur Link und Eckdaten.
6. Hinweis `einstellung_mpi` in Antworten von `akquise_expose` und `tagesplan`: dem Nutzer die `frage` zeigen und erst nach seinem Ja
   `einstellung_mpi_automatik` aufrufen (fragt selbst noch einmal mit Kosten zurück).
7. Auf Staging ist `HUB_MCP_SECRET` nicht gesetzt (gemessen), die Hub-Aufgaben aus DealPilot wurden deshalb nur mit nachgebautem Hub geprüft.
   Für den echten Durchstich braucht Staging das Secret und eine Hub-Verknüpfung.

Vertrag: `Dateien/Makler-Hub/Hub-nach-DealPilot.md` Abschnitt 10 (Schema aller Werkzeuge, Karte, Abhaken, Zuordnung, Wächter).

## 7 · Offen und Grenzen

- Abgleich (`FLOW_IMMOMETRICA_JOB`) auf Staging und Prod aus: Wächter wirkt erst nach Marcels Freigabe. Danach `immometrica_regeln`
  zeigt `abgleich_laeuft: true`.
- In Claude laufen Anschriften durch die Pseudonymisierung (Aufgabentitel im Chat „Wie weiter mit [Anschrift 1]?“, in der Datenbank und im
  Hub Klartext).
- Datei öffnen (`zu=datei`) und die Pipeline-Ansicht in Claude selbst sind nicht im echten Client abgenommen.
- Aus Unterlagen in der Quick-Check-Ansicht nicht gezeichnet (siehe E).
- Prod: nicht ausgerollt.

## v6150b · Abgleich mit Makler-Hub 0.43.0 (04.12.2026)

Commit `6430b4fe3`. Staging: `git pull --ff-only`, Backend neu gebaut (healthy), keine Migration. **Prod nicht angefasst.** Der echte Hub wurde nicht angesprochen.

**Regel gegen Doppelungen.** Die Hub-Aufgaben „Preis gesenkt um x % auf y €“ legt der Hub aus unseren Ereignissen an. Der Wächter legt für `preis_gesenkt` und
`unter_zielpreis` deshalb keine eigene Aufgabe mehr an (`waechter.js:123`, `:142`). Stattdessen findet bzw. legt `fallFuerEreignis` (`waechter.js:158`) den
Akquise-Fall an, **bevor** das Ereignis gespeichert und gesendet wird (`immometricaFlow.js:87–90`). Der Webhook-Body trägt `pipeline_id` (`immometricaFlow.js:98`),
`GET /immometrica/ereignisse` liefert sie über den Fall desselben Angebots (`immometricaFlow.js:183–195`, LEFT JOIN über den eindeutigen Index
`akquise_pipeline_angebot`, keine Migration). Ist das Angebot schon ein DealPilot-Objekt ohne Fall, bleibt `pipeline_id` `null`.

**Status beim Abhaken** (`pipeline.js:181` `BEI_ERLEDIGT`, `:186` `_beiErledigt`, `:199` an `aufgabe_anlegen`):

| Aufgabe | `status_bei_erledigt` | Begründung |
|---|---|---|
| „Anbieter anschreiben: …“ (Wächter `waechter.js:145`, `akquise_fall_anlegen` `pipeline.js:325`) | `angeschrieben` | Abhaken heißt: Anfrage ist raus |
| „Exposé prüfen: Angaben ergänzen für …“ | weggelassen | der Fall rückt erst mit den Angaben vor |
| „Wie weiter mit …?“ | weggelassen (`pipeline.js:422`) | anlegen braucht ein Objekt mit eigener Rückfrage (`akquise_anlegen`), verwerfen beim bloßen Abhaken würde einen guten Fall still schließen. Der Hub-Assistent fragt und ruft `akquise_anlegen` bzw. `akquise_verwerfen` |
| „Preis gesenkt …“ | legt der Hub an | DealPilot liefert nur `pipeline_id` |

`entschieden` geht nie ohne `entscheidung_bei_erledigt: "verwerfen"` raus, ungültige Status werden weggelassen.

**Mail-Entwürfe.** `mail_entwerfen` mit `ref = pipeline_id` (`pipeline.js:230`). Offerte in `naechste_aufrufe` mit `ref` und `an` (Absender in Kleinschrift, nur wenn
eine Mail-Adresse kam), `werkzeug_im_hub: "mail_entwerfen"` (`steuerung.js:300–305`).

**Mietannahme im Hub-Kanal.** `miete_annahme` knapp `{ angenommen, quelle, eur_qm, eur_monat, stand, hinweis }`, als JSON höchstens 300 Zeichen, zu langer
`hinweis` an der Satzgrenze gekürzt (`mietannahme.js:107` `kompakt`, angewandt in `steuerung.js:338`). Gemessen am Beispiel Mietmodell: 209 Zeichen. Claude
bekommt weiter das volle Objekt.

**Doku.** `Dateien/Makler-Hub/Hub-nach-DealPilot.md` 9a (Zeile `miete_annahme`, Offerte mit `ref`), 9e Punkt 6, 10 (Tabelle Stand Hub 0.43.0), 10a, 10b
(Abhaken mit `status_bei_erledigt`, Ergebnis `{ aufgabe, dealpilot: { gemeldet, status } }`), 10c (`aufgabe_vorschlag` ohne Status, Offerte, `einstellung_mpi` als
„Frage von DealPilot“), 10d (Ereignisse mit `pipeline_id`, Webhook-Body und Ereignisliste).

**Roter Punkt in mcp-integrationen behoben.** Ursache: `sprung.js` wurde in v6150 geändert und der Buster in `index.html` auf v6150 gezogen, der Prüfer verlangte
aber genau `v5990`. Der Buster war richtig, der Prüfer veraltet. Er prüft jetzt „vorhanden, mindestens v5990“, den Gleichstand mit der Datei prüft
`buster-ebenen-pruefen` gegen git (sauber).

| Prüfer | Ergebnis |
|---|---|
| `mcp-immometrica-regeln-pruefen` | 50 Punkte RC=0, neu F (keine Doppel-Aufgabe im ganzen Takt, Fall vor dem Senden, `pipeline_id` im Webhook und in der Liste, `status_bei_erledigt`). Gegenprobe ohne `fallFuerEreignis` und ohne Sperre: 7 rot |
| `mcp-pipeline-pruefen` | 94 Punkte RC=0 (neu: `status_bei_erledigt`, Felder weggelassen, `ref` an `mail_entwerfen`, Offerte mit `ref`/`an`, `miete_annahme` ≤ 300) |
| `mcp-pipeline-pruefen --live` (Staging) | 116 Punkte RC=0 |
| `mcp-akquise` 124 · `mcp-bestaetigung` 72 · `hub-dp` 68 · `mcp-werkzeuge` 83 · `mcp-pruefen` 152 · `mcp-integrationen` 79 · `buster-ebenen` · `immometrica-flow` · `mcp-immometrica` 30 · `mcp-visuell` 106 · `mcp-quickcheck` 62 · `takt-sperre` · `prompt-lecks` | alle sauber |

Offen: Der Abgleich (`FLOW_IMMOMETRICA_JOB`) bleibt auf Staging aus, Ereignisse entstehen dort erst nach Marcels Freigabe. Gemessen: die neue Ereignisabfrage läuft
auf der Staging-Datenbank (0 Ereignisse vorhanden).
