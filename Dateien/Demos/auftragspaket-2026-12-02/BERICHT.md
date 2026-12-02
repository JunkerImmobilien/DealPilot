# Auftragspaket 02.12.2026 · Demos und Konzepte

Eigenständige HTML-Seiten. Kein App- oder Landing-Code geändert. Öffnen: `index.html` in diesem Ordner.
Alle Zahlen sind Beispielwerte, die Rechnung in `checks-demo.html` ist eine vereinfachte Demo-Formel.

| Datei | Punkt | Inhalt |
|---|---|---|
| `checks-demo.html` | 1 | Deal-Check und Haus-Check. Fünf Kartenideen: A Ergebnis darunter, B Schritte, C zweispaltig, D Boarding-Pass, E heute mit Drehen. Ideen 1 bis 10 einzeln schaltbar. Ansicht Computer oder 390 px. |
| `felder-und-bericht.html` | 1 | Felderbewertung je Check, Prüfung des Haus-Check-Berichts (`haus-check-pdf.js`) gegen die Kaufbox-Versprechen |
| `startbereich.html` | 3 | „Womit willst du starten?“ in 10 Varianten im App-Rahmen. Rollen: neu, Bestand, Partner. Nur echte Wege aus `index.html` (Aktionen, Datenaufnahme-Leiste). |
| `ablage.html` | 5, 6 | Reiter „Ablage“ mit Ordnerbaum und Reiter „Speicherort“ (Server oder Cloud). Bestand, Vorschlag, Aufwand, Datenschutz-Hinweise. |
| `mietenliste.html` | 9 | Gibt es schon: MT3, `miete-tabelle.js`, Knopf „Tabelle“ im Reiter Miete. M8 eingehalten. Vorschläge, damit man sie leichter findet. |

## Befunde

- **Haus-Check:** Netto 5.200 €, Grundstück 600 m² und Eigenkapital 100.000 € sind Werte im Feld, keine Platzhalter. Die Leistbarkeit und der Bericht rechnen damit, und im Bericht steht „deine Angabe“ (`haus-check-pdf.js:505` „Jede Zahl steht mit ihrer Herkunft da“).
- **Deal-Check:** Das Feld Straße liest der kostenlose Check nicht, nur der Einzel-Check (`einzelcheck.js:176, 412`). Vorschlag: das Feld erst im Kaufschritt zeigen.
- **Deal-Check:** Stellplatz, Küche und Sonstiges sind drei Felder für kleine Beträge. Vorschlag: zu einem Feld zusammenfassen.
- **Bericht:** Er passt zu den neuen Texten. Beleihungswert nur, wenn er vorliegt (Z. 480), „Verkehrswert“ nur bei vollständigem Wert (Z. 82). Die Bankliste ist allgemein, nicht objektbezogen.
- **Ablage:** Die Server-Ablage kann schon verschieben und zuordnen (PATCH `/dateien/:id`). Es fehlt nur die Oberfläche. Der Datenraum besteht heute nur aus Links und einer Checkliste im Browser, ohne Abgleich. Eine echte Cloud-Verbindung wäre neu und groß.
- **„Verwalten“ öffnet dahinter:** wird parallel als Fehler behoben (v5650).

## Empfehlungen

1. **Checks:** Kartenidee A am Handy, C am Computer. Ideen 1, 2, 3 und 9 zuerst, danach 4, 6 und 7. Straße erst beim Kauf, Zusatzeinnahmen zu einem Feld.
2. **Startbereich:** Variante 1 (drei große Karten je Rolle) als Standard, dazu Variante 3 (Frage zuerst). Variante 3 ersetzt die doppelte Nutzungswahl im Reiter Objekt.
3. **Ablage:** Reiter „Ablage“ im Fenster bauen (1 bis 2 Tage). Cloud zuerst als Link, eine echte Verbindung erst, wenn Kunden danach fragen.
4. **Mietenliste:** Den Knopf umbenennen in „Mieten nach Baujahr und Größe“ und neben „Mietpreis recherchieren“ stellen.

## Entscheidungen für Marcel

- welche Kartenidee
- welche Ideen live gehen
- welche Startbereich-Variante
- ob die Ablage als Reiter gebaut wird
- ob die Cloud-Verbindung eingeplant wird
