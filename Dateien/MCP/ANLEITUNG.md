# DealPilot für Claude: Anleitung

Stand 03.12.2026, v5860. Mit dem Connector arbeitet Claude (claude.ai, Claude-App am Rechner und auf dem Handy) direkt mit deinem DealPilot-Konto.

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
| Lesen | Objekte auflisten, ein Objekt mit allen Daten, Kennzahlen und Score mit Teilnoten, Portfolio, Rangliste, Unterlagen-Auswertung, Mietpotenzial, Soll und Ist, Bankübersicht, Steuerwerte je Jahr, Ablage, Marktmiete, ViVi-Daten (wenn verknüpft), Hilfe der App |
| Rechnen ohne Speichern | Schnellcheck aus Eckdaten, Was-wäre-wenn an einem Objekt, Cashflow-Hebel |
| Schreiben (Claude fragt vorher) | Objekt anlegen (Objektgrenze des Pakets gilt), Felder ändern, Vorgaben setzen |
| PDF | Investment Case, Bankfassung, Kurzfassung, Kaufpreisaufteilung, Werbungskosten (mit Anlage V), Marktbericht als Profi-Bericht, Track Record, Bankexport. Link gilt 15 Minuten. Nur das neue Design |
| Kostet Kontingent | Marktbericht Stufe 1 bis 3, Marktpreisindikation ohne Objekt. Immer zuerst der Preis, dann dein Ja |
| Nicht dabei | Löschen jeder Art |

## Beispielsätze

- „Zeig mir meine Objekte mit Score.“
- „Wie ist der Cashflow der Westerfeldstraße 146 und was bringt eine Tilgung von 1 statt 2 Prozent?“
- „Rechne mir ein MFH in Herford, 480.000 Euro, 3.150 Euro Kaltmiete im Monat, 16 Prozent nicht umlagefähig, Zins 3,8, Tilgung 2, 20 Prozent Eigenkapital.“
- „Leg das als Objekt an.“
- „Was kostet eine Wertermittlung nach ImmoWertV für Objekt 3?“ und danach „Ja, abrufen.“
- „Mach mir die Bankfassung als PDF.“
- „Welche Belege liegen für 2026 in der Ablage?“

## Gut zu wissen

- Claude sieht nur dein Konto, nie fremde Objekte. Jeder Aufruf steht im Protokoll (wer, welches Werkzeug, wann), ohne Inhalte.
- Zahlen kommen aus denselben Rechenkernen wie die App. Fehlt eine Angabe (zum Beispiel die nicht umlagefähigen Kosten), nennt Claude keinen Score, sondern fragt nach.
- Was Claude abfragt, verarbeitet Anthropic unter deinem Claude-Konto. Entwurf für die Datenschutzerklärung: `DATENSCHUTZ-ENTWURF.md`.
