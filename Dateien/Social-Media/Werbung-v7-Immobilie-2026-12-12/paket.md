# Werbung v7 · Immobilie · Handy · 12.12.2026

Nur die Handy-Idee aus v6 Motiv 06 (Marcel: „nur das Handy-Feed weiterverfolgen“). Haus oben, Handy mit echter
DealPilot-Ansicht, Überschrift und vier Schritte daneben, Pflichtzeile mit Logos, groß „Jetzt testen auf www.dealpilot.immo“.
Sechs Fassungen im Feed 1080×1350, Fassung 01 zusätzlich als Story 1080×1920.

| Nr | Datei | Überschrift | Handy | Ansicht (echte Werkzeugausgabe) | Foto |
|---|---|---|---|---|---|
| 01 | 01-auswertung-handy-feed.png, 01-auswertung-handy-story.png | Die ganze Auswertung auf deinem Handy. | rechts | Auswertung Score, Bestand (`score_detail`, `daten/score-bestand.json`) | foto-f |
| 02 | 02-zwei-scores-handy-feed.png | Zwei Scores. In deiner Tasche. | links | Auswertung Score, Ankauf (`score_detail` Objekt A, `daten/score-ankauf.json`) | foto-b |
| 03 | 03-steckbrief-handy-feed.png | Jedes Objekt. Ein Steckbrief. | rechts | Objektsteckbrief (`objekt_steckbrief`, `daten/steckbrief-ankauf.json`) | foto-c |
| 04 | 04-bestand-handy-feed.png | Dein Bestand. Immer im Blick. | links | Objekt-Cockpit (`objekt_cockpit`, `daten/cockpit-bestand.json`) | foto-d |
| 05 | 05-steuer-handy-feed.png | Deine Steuer. Jahr für Jahr. | rechts | Steuerverlauf (`steuer_verlauf`, `daten/steuerverlauf-bestand.json`) | foto-e |
| 06 | 06-wert-handy-feed.png | Was ist sie wert? Klar gerechnet. | links | Marktbericht Stufe 3 (`marktbericht_anzeigen`, `daten/marktbericht-anzeigen.json`, Ansicht ui/marktbericht.html mit Foto a im Deckblatt) | foto-a |

Ansichten sind die MCP-App-Dateien aus `backend/src/services/mcp/ui/` mit diesen Ausgaben, gerendert mit `quelle/ansicht.py`
(übernommen aus v4 bzw. v5, alle Daten von Staging, gelesen am 12.12.2026, Anschriften neutralisiert, Zahlenherkunft je Feld
in `Werbung-v4-…/paket.md` und `Werbung-v5-…/paket.md`). Im Motiv selbst stehen außerhalb des Handys keine Zahlen.
Werkbank `quelle/wb7.html`, Rendern `sh quelle/render.sh`.

Quick-Check als fünfter Schritt ist weggelassen. Es gibt keine eigene echte Quick-Check-Ansicht im Bestand, und mit fünf
Schritten würde die Leiste neben dem Handy zu eng.

## Texte im Bild

```kunde bild
01 Die ganze Auswertung auf deinem Handy.
02 Zwei Scores. In deiner Tasche.
03 Jedes Objekt. Ein Steckbrief.
04 Dein Bestand. Immer im Blick.
05 Deine Steuer. Jahr für Jahr.
06 Was ist sie wert? Klar gerechnet.
Schritte: 1 Registrieren. Konto auf dealpilot.immo, vier Wochen testen. 2 Verbinden. Mit ChatGPT oder Claude. 3 Unterlagen hochladen. Exposé, Mietverträge, Energieausweis. 4 Volle Bewertung bekommen. Mit beiden Scores.
Pflichtzeile: DealPilot jetzt mit ChatGPT und Claude verbinden.
Jetzt testen auf www.dealpilot.immo
Beispielobjekt. Indikative Werte, kein Gutachten. Verbindung mit ChatGPT und Claude ab Paket Investor, auch in der Testphase. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.
Zusatz bei 05: Allgemeine Information, keine Steuerberatung.
```

## Begleittexte

```kunde instagram
Die ganze Auswertung deiner Immobilie auf dem Handy.
Registrieren, mit ChatGPT oder Claude verbinden, Unterlagen hochladen. Du bekommst die volle Bewertung mit Investment-Score und Finanzierungs-Score.
Jetzt testen auf www.dealpilot.immo
Verbindung mit ChatGPT und Claude ab Paket Investor, auch in der Testphase. Beispielobjekt, indikative Werte, kein Gutachten.
#immobilien #kapitalanlage #mehrfamilienhaus #immobilieninvestment #dealpilot
```

```kunde linkedin
In vier Schritten zur vollen Bewertung deiner Immobilie: registrieren, mit ChatGPT oder Claude verbinden, Unterlagen hochladen, beide Scores lesen. Auf dem Handy wie am Rechner. Jetzt testen auf www.dealpilot.immo. Verbindung ab Paket Investor, auch in der Testphase. Beispielobjekt, indikative Werte, kein Gutachten.
```

## Beleg Schritte

- Registrieren mit vier Wochen Test: `frontend/landing/preise.html` Z. 115 und 180 (vier Wochen voller Pro-Umfang, danach Free).
- Verbindung ab Paket Investor, auch in der Testphase: `frontend/landing/claude-chatgpt.html` und `preise.html` Z. 138 und 153. Steht im Kleingedruckten, nicht im Schritt (Marcels Entscheidung).

## Posten 06 (Marcel 12.12.2026: „am besten 06 erstmal“), Baujahr im Handy ausgeblendet (passte nicht zum Foto)

```kunde instagram
Was ist sie wert? Klar gerechnet.
⠀
Ertragswert und Sachwert nach ImmoWertV, dazu der Bodenrichtwert, jeweils mit Herleitung. Den Marktbericht siehst du direkt im Chat mit ChatGPT oder Claude, mit Foto, Kennzahlen und PDF.
⠀
So startest du:
1. Registrieren und vier Wochen testen
2. Mit ChatGPT oder Claude verbinden
3. Unterlagen hochladen
4. Volle Bewertung mit beiden Scores bekommen
⠀
Jetzt testen auf www.dealpilot.immo, Link in der Bio.
⠀
Verbindung mit ChatGPT und Claude ab Paket Investor, auch in der Testphase. Beispielobjekt, indikative Werte, kein Gutachten. Bild KI-erzeugt.
⠀
#immobilienbewertung #marktbericht #kapitalanlage #mehrfamilienhaus #immobilieninvestment #chatgpt #claude #dealpilot
```

```kunde linkedin
Was ist sie wert? Klar gerechnet.

Ertragswert und Sachwert nach ImmoWertV, dazu der Bodenrichtwert, jeweils mit Herleitung. Den Marktbericht siehst du direkt im Chat mit ChatGPT oder Claude, mit Foto, Kennzahlen und PDF.

So startest du:
1. Registrieren und vier Wochen testen
2. Mit ChatGPT oder Claude verbinden
3. Unterlagen hochladen
4. Volle Bewertung mit beiden Scores bekommen

Jetzt testen: https://dealpilot.immo/?utm_source=linkedin&utm_medium=social&utm_campaign=v7-marktbericht-handy

Verbindung mit ChatGPT und Claude ab Paket Investor, auch in der Testphase. Beispielobjekt, indikative Werte, kein Gutachten. Bild KI-erzeugt.

#Immobilienbewertung #Kapitalanlage #Immobilieninvestment #DealPilot
```
