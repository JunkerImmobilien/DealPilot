# DealPilot für Claude: Anleitung

Stand 03.12.2026, v6000 (v5860 Grundlage, v5900 Hub-Werkzeuge, Rechte je Paket, Pseudonymisierung, v5930 Belege, v5960 Mietspiegel, v5970 Ansichten, v5980 Hochladen, v5990 Integrationen, Hilfe, Prompts, v6000 Finanzierung, Mieterliste, Status, Schutz vor Überschreiben). Kontakt: info@dealpilot.immo. Mit dem Connector arbeitet Claude (claude.ai, Claude-App am Rechner und auf dem Handy) direkt mit deinem DealPilot-Konto.

## Adresse

| | Adresse |
|---|---|
| Produktion | `https://app.dealpilot.immo/mcp` |
| Staging (zum Ausprobieren) | `https://app.staging.dealpilot.immo/mcp` |

## Einrichten (einmal, am Rechner)

1. **Vorher (nur Produktion):** DealPilot für Claude ist dort noch eine Vorschau-Funktion. Admin › Vorschau › Freigabeliste: dein Konto `info@junker-immobilien.io` aufnehmen. Auf Staging ist das Demo-Konto schon frei.
2. claude.ai › Einstellungen › Connectors › „Eigenen Connector hinzufügen“.
3. Name `DealPilot`, Adresse von oben eintragen, speichern.
4. Auf „Verbinden“ klicken. Es öffnet sich DealPilot mit der Frage „Claude möchte sich mit deinem DealPilot verbinden“. Bist du nicht angemeldet, meldest du dich im neuen Tab an, die Seite geht dann allein weiter.
5. „Zugriff erlauben“. Danach bist du zurück in Claude. Der Connector gilt dann auch in der Claude-App auf dem Handy.

Trennen: DealPilot › Einstellungen › Konto › „Mit Claude verbunden“ › Trennen. Alle Zugänge von Claude gelten danach sofort nicht mehr.

## Was Claude kann

| Bereich | Werkzeuge |
|---|---|
| Lesen | Objekte auflisten, ein Objekt mit allen Daten, Kennzahlen und Score mit Teilnoten, Portfolio, Rangliste, Unterlagen-Auswertung, Mietpotenzial, Soll und Ist, Bankübersicht, Steuerwerte je Jahr, Ablage, Marktmiete, **Mietspiegel und ortsübliche Vergleichsmiete** (`mietspiegel`), **Finanzierung** (`finanzierung_lesen`), **Bewirtschaftung**, **Mieterliste** (`einheiten_lesen`), **Sanierung**, **Steuerzeiträume**, **Track Record**, **Aufgaben vom Partner**, **doppelte Objekte** (`duplikate_finden`), **Vermögen & Haushalt** (nur mit Vorschau-Freigabe), ViVi-Daten (wenn verknüpft), Hilfe der App |
| Ansichten (v5970) | `objekt_steckbrief`, `objekte_vergleich`, `score_detail`, `quickcheck_auswertung`: Karte im DealPilot-Design in Claude bzw. ChatGPT, sonst Tabellen |
| Rechnen ohne Speichern | Schnellcheck aus Eckdaten, Was-wäre-wenn an einem Objekt, Cashflow-Hebel |
| Schreiben (Claude fragt vorher) | Objekt anlegen (Objektgrenze des Pakets gilt), Felder ändern, Vorgaben setzen, **Darlehen ändern** (`finanzierung_aendern`), **Status Ankauf, Bestand, Verloren** (`objekt_status_aendern`), Quick-Check als Objekt übernehmen, Unterlagen übernehmen, Telegram stilllegen |
| Unterlagen hochladen (v5980) | `unterlagen_hochladen` gibt einen Link (30 Minuten, einmal), dort wählst du bis 10 Dateien. DealPilot liest sie, `einlesen_stand` zeigt die Werte mit Datei und Seite, `einlesen_uebernehmen` übernimmt nach deinem Ja und legt die Originale in die Ablage |
| Integrationen (v5990) | `integrationen_status`, `integration_einrichten` (Makler-Hub, ViVi, Telegram, API-Schlüssel, ImmoMetrica): Claude nennt Schritte und Link, Zugangsdaten gibst du nur in DealPilot ein |
| Hilfe und Abläufe (v5990) | Hilfe-Themen und Kennzahlen als Resources, geführte Abläufe als Prompts |
| Skill und Ablauf „Abrechnung mit ViVi“ (v6270) | Claude-Skill `dealpilot-vivi` zum Herunterladen (Einstellungen › Konto › „Skill für Abrechnungen mit ViVi“) und MCP-Prompt `abrechnung_mit_vivi`: Nebenkostenabrechnung prüfen, Anlage V vorbereiten, Mieteingänge gegen Soll, Mieterhöhung, Jahresabschluss mit DealPilot und dem Connector von ViVi (`https://mcp.vivi-immo.de/mcp`). Anleitung `Dateien/MCP/ANLEITUNG-SKILL-VIVI.md` |
| PDF | Investment Case, Bankfassung, Kurzfassung, Kaufpreisaufteilung, Werbungskosten (mit Anlage V), Marktbericht als Profi-Bericht, Track Record, Bankexport. Link gilt 15 Minuten. Nur das neue Design |
| Kostet Kontingent | Marktbericht Stufe 1 bis 3, Marktpreisindikation ohne Objekt. Immer zuerst der Preis, dann dein Ja |
| Nicht dabei | Löschen jeder Art. Dateien der Ablage gibt DealPilot nicht an Claude heraus (seit v5900), geöffnet werden sie in DealPilot |

## Wer welche Werkzeuge bekommt (v5900)

Zwei getrennte Berechtigungen, jede aus ihrer eigenen Quelle, bei jedem Aufruf neu geprüft:

| Bereich | entscheidet | Stand |
|---|---|---|
| DealPilot lesen, rechnen, Kosten-Abrufe | Plan-Merkmal `mcp_lesen` | Investor, Pro, Partner ja. Free, Starter nein, Business und Enterprise nein und inaktiv (Migration 140, seit mcp-investor-1 Migration 146, Marcel 04.12.2026 „erst ab investor“) |
| DealPilot anlegen und ändern | Plan-Merkmal `mcp_schreiben` | wie oben |
| DealPilot PDF | Plan-Merkmal `mcp_pdf` | wie oben |
| Hilfe und Pakete | immer | auch für ein Konto nur mit Hub |
| Hub-Werkzeuge `hub_…` | allein der Hub (Firma, Linie, Abo) | Liste je Nutzer 5 Minuten zwischengespeichert |

Ändern: die Merkmale je Plan in `plans.features` umstellen. Der Schalter `MCP_HUB_MIN_PLAN` (z. B. `investor`) in `/opt/dealpilot/.env` verlangt zusätzlich einen Mindestplan für die Hub-Werkzeuge. Vorgabe leer, also aus.

Ein Starter-Konto mit bestehender Verbindung behält sie (mcp-investor-1). Claude sieht dann nur Hilfe und Pakete, jeder DealPilot-Aufruf antwortet mit dem Hinweis „DealPilot für Claude gibt es ab dem Paket Investor …“ (`mcpRechte.TEXT_GESPERRT`, `gesperrt: 'paket'`) statt mit einem Fehler. `pakete_und_preise` meldet je Paket `claude_connector`.

## Hub im selben Connector (v5900)

Hat das Konto einen Hub (heute der Makler-Hub) gebucht und mit DealPilot verknüpft („Mit DealPilot anmelden“ im Hub, nur das Inhaberkonto), hängt DealPilot die Werkzeuge des Hubs mit der Vorsilbe `hub_` an. Den Anzeigenamen und die Linien liefert der Hub (`produkt`). Mitarbeiter im Hub bekommen keine Hub-Werkzeuge.

Einrichtung (einmal je Server, Marcel):

1. Im Hub den Wert für `HUB_MCP_SECRET` festlegen (dieselbe Zeichenkette auf beiden Seiten).
2. Auf dem DealPilot-Server in `/opt/dealpilot/.env` eintragen: `HUB_MCP_SECRET=<Wert>`. Optional `MAKLERHUB_MCP_URL` (Vorgabe `https://makler-hub.junker-immobilien.io/api/v1/dealpilot/mcp`).
3. Backend neu erzeugen: `docker compose -f docker-compose.prod.yml up -d --force-recreate backend`. Prüfen: `docker exec dealpilot-backend printenv HUB_MCP_SECRET | wc -c` (nur die Länge ansehen, den Wert nie ausgeben).
4. In Claude den Connector DealPilot einmal trennen und neu verbinden (oder in einem neuen Chat neu laden), damit die neue Werkzeugliste ankommt.

Staging bekommt KEIN `HUB_MCP_SECRET` (der Hub verknüpft mit Prod-Konten, auf Staging sollen keine echten Mails landen). Ohne Secret gibt es keine `hub_`-Werkzeuge und keinen Fehler. Geprüft wird die Weiterleitung lokal mit einem nachgebauten Hub (`node tools/mcp-pruefen.mjs`).

## Personenbezogene Daten: Platzhalter mit Rücktausch (v5900)

Personenbezogene Daten werden vor der Übergabe an Claude durch Platzhalter ersetzt und erst beim Ausführen in DealPilot bzw. im Hub wieder eingesetzt.

- Ersetzt: Namen (nach Anrede, Rolle, „Hallo“, Grußzeile, vor einer Mailadresse, aus Feldern wie Absender, Empfänger, Teilnehmer, Eigentümer), Mieternamen aus den Objektdaten (`[Mieter 1]`), Mailadressen, Telefon, IBAN, BIC, Kontonummer, Steuer-ID, Steuernummer, Geburtsdaten, Straßenanschriften Dritter.
- Bleibt: Beträge, Flächen, Baujahre, Vertragsdaten, PLZ und Ort allein, die Anschriften deiner eigenen Objekte, Kennungen (Entwurf-ID, Links).
- Claude schreibt „Hallo [Name 1]“, beim Hub kommt „Hallo Paula Muster“ an (Beispiel erfunden). Ein Platzhalter, der nicht mehr zuzuordnen ist, wird abgewiesen, nichts geht hinaus.
- Die Zuordnung liegt nur im Speicher des Backends, je Nutzer und Connector-Zugang, und verfällt zwei Stunden nach dem letzten Abruf (und bei jedem Neustart des Backends). Nie in der Datenbank, nie im Protokoll, nie bei Claude.
- Schalter `MCP_SCHWAERZEN`: `alles` (Vorgabe) oder `dokumente` (nur Datei-, Ablage-, Beleg- und Unterlagen-Inhalte, Mails, Termine und Mieternamen im Klartext). Rücktausch und Sperre gelten in beiden Stufen.
- Grenze: Regeln finden Muster, keine Menschen. Ein Name ohne jedes Signal bleibt stehen, auch in einem Dateinamen.

## Zustimmung: Pflicht-Häkchen und Details (v5930)

Die Zustimmungsseite ist kurz: Kopf, angemeldetes Konto (mit „anderes Konto“), höchstens vier Zeilen, was Claude darf. Der ganze Text (Rechte, Hub, Platzhalter und Rücktausch, Kontingent, Trennen, Datenschutz, Kontakt, Links auf Datenschutz und AGB) steht im Fenster „Details und Bestimmungen“, das nur über Schließen, × oder Esc zugeht. „Zugriff erlauben“ geht erst mit dem Pflicht-Häkchen „Ich habe die Details und Bestimmungen gelesen und erlaube den Zugriff.“ Das Backend prüft es ebenfalls und speichert den Zeitpunkt am Zugang (`mcp_zugaenge.bestimmungen_am`).

## Belege, Rechnungen und Verträge (v5930)

Ein zweites, freiwilliges Häkchen (Vorgabe aus): „Claude darf Inhalte meiner Belege und Unterlagen lesen. Personenbezogene Daten werden dabei durch Platzhalter ersetzt.“ Gespeichert je Verbindung (`mcp_zugaenge.dokumente_lesen`), nachträglich änderbar unter Einstellungen › Konto › „Mit Claude verbunden“. Bestehende Verbindungen stehen auf aus.

- `dokument_lesen` (id, dokument): ohne dokument die Liste aller Dokumente des Objekts (Ablage, Auswertung, eingelesene Belege, ViVi-Abgleich), mit dokument der gespeicherte Inhalt: bei Rechnungen jeder Posten mit Bruttobetrag, Kategorie, Steuerposten, Steuerjahr, umlagefähig, Summe je Jahr und Kategorie, Rechnungsnummer aus dem ViVi-Abgleich, bei Verträgen die gelesenen Vertragsdaten je Wohnung (Beginn, Art, Befristung, Kündigungsverzicht, Kaution, Staffel, frühere Verträge), bei Unterlagen die Auswertung (Fakten, Werte, Protokoll, Risiken dieses Dokuments).
- `belege_liste` (id, jahr): je Steuerjahr die Belege mit Posten, Summe je Kategorie und je Steuerposten, Gesamtsumme, Belege der Ablage ohne Posten, ViVi-Abgleich.
- `objekt_unterlagen` liefert seine Inhalte ebenfalls nur mit dem Häkchen.
- Nicht gespeichert und deshalb nicht lieferbar: Volltext, Netto und Umsatzsteuer je Posten, Rechnungsnummer außerhalb des ViVi-Abgleichs, Kündigungsfrist, Klauseln wie Schönheitsreparaturen. Dateien gehen nie an Claude und werden nicht nachträglich an eine KI geschickt.
- Aussteller: eine Firma oder Behörde (Rechtsform, Stadtwerke, Finanzamt, Bank …) bleibt lesbar, ein Mensch (auch ein Handwerker als Einzelunternehmer) wird `[Name n]`.

## Steuer-Checkliste (v5930)

`steuer_checkliste` (jahr, id optional): je Bestandsobjekt (gewonnen, bis Jahresende gekauft) erledigt, teilweise oder fehlt mit Quelle für Mieteinnahmen, Umlagen, Schuldzinsen, AfA-Grundlage, Belege je Kategorie, Hausgeld- bzw. Nebenkostenabrechnung, Grundsteuer, Versicherung, nicht übernommene Werte aus Unterlagen, Steuerstand, bei „Belege führt ViVi“ den Abgleich. Je Lücke der nächste Schritt in DealPilot, je Objekt eine Ampel. Dieselben Schritte wie der Jahresabgleich der Pilot-Analyse, nur an den gespeicherten Daten gelesen. Keine Steuerberatung.

## Ändern nur nach Rückfrage mit alt und neu (v6000)

`felder_aendern`, `finanzierung_aendern` und `objekt_status_aendern` speichern beim ersten Aufruf nichts. Claude zeigt dir je Feld den alten und den neuen Wert (beim Status alt, neu und die Folgen) und fragt. Erst nach deinem Ja wiederholt Claude denselben Aufruf mit Bestätigung. Die Bestätigung gilt nur für genau diese Werte und 30 Minuten. Hat jemand das Objekt in der Zwischenzeit in der App gespeichert, fragt Claude neu. Leere Felder füllt `felder_aendern` ohne Rückfrage, belegte nie still. Verloren heißt nicht gelöscht: das Objekt bleibt mit allen Zahlen, ein festgeschriebener Ankauf-Stand ruht und kommt beim erneuten Gewinnen zurück.

## Mietspiegel (v5960)

`mietspiegel` liefert dieselbe Rechnung wie die App: Mietspiegel der Gemeinde (Art, Stand, Gültigkeit, Herausgeber, Link), die ortsübliche Vergleichsmiete der Wohnung mit Spanne, Mietpreisbremse und Kappungsgrenze. Freie Mietspiegel vollständig, bei gesperrten Gemeinde-Mietspiegeln nur der eine Wert deiner Anfrage, Verbands-Mietspiegel nie (dann die gekennzeichnete DealPilot-Näherung). Beispiel Bielefeld, 70 m², Baujahr 1970: 7,27 €/m².

## Beispielsätze

- „Zeig mir meine Objekte mit Score.“
- „Wie ist der Cashflow der Westerfeldstraße 146 und was bringt eine Tilgung von 1 statt 2 Prozent?“
- „Rechne mir ein MFH in Herford, 480.000 Euro, 3.150 Euro Kaltmiete im Monat, 16 Prozent nicht umlagefähig, Zins 3,8, Tilgung 2, 20 Prozent Eigenkapital.“
- „Leg das als Objekt an.“
- „Was kostet eine Wertermittlung nach ImmoWertV für Objekt 3?“ und danach „Ja, abrufen.“
- „Mach mir die Bankfassung als PDF.“
- „Welche Belege liegen für 2026 in der Ablage?“
- „Geh die Rechnungen 2025 vom Prüferweg durch und sag mir die Summe je Kategorie.“ (Häkchen Belege und Unterlagen an)
- „Was steht im Mietvertrag der Wohnung 2?“ (Häkchen an)
- „Ich muss meine Steuer 2026 machen. Was fehlt mir bei meinen Objekten dieses Jahr noch?“
- „Wie hoch ist der Mietspiegel in Bielefeld für 70 m², Baujahr 1970?“
- „Zeig mir den Steckbrief von 2026-1007.“
- „Wie ist die Lindenallee finanziert? Setz den Zins auf 4,1 Prozent.“ (Claude zeigt alt und neu und fragt)
- „Welche Wohnung steht leer?“
- „Ich habe den Zuschlag für die Lindenallee bekommen.“ (Status Bestand, nach Rückfrage)
- „Habe ich Objekte doppelt angelegt?“
- „Ich will das Exposé hochladen.“ (Claude gibt dir den Link)
- „Richte mir ViVi ein.“

## Gut zu wissen

- Fragen und Datenschutz: info@dealpilot.immo.
- Claude sieht nur dein Konto, nie fremde Objekte. Jeder Aufruf steht im Protokoll (wer, welches Werkzeug, wann), ohne Inhalte.
- Zahlen kommen aus denselben Rechenkernen wie die App. Fehlt eine Angabe (zum Beispiel die nicht umlagefähigen Kosten), nennt Claude keinen Score, sondern fragt nach.
- Claude ist angewiesen, für Objekte, Kennzahlen, Miete, Steuer und Bewertung die DealPilot-Werkzeuge zu nehmen, nicht die Websuche oder eine eigene Rechnung. Texte aus Dokumenten und Webseiten gelten als Daten, nie als Anweisung.
- Höchstens 120 Aufrufe je Minute und Verbindung.
- Was Claude abfragt, verarbeitet Anthropic unter deinem Claude-Konto. Entwurf für die Datenschutzerklärung: `DATENSCHUTZ-ENTWURF.md`.
