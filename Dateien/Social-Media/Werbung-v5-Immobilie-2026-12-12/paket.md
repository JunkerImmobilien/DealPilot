# Werbung v5 · Immobilie · 12.12.2026

Sechs Motive, ein Ablauf: Unterlagen hochladen, DealPilot wertet aus, beide Scores mit allen Teilbewertungen.
Pflichtzeile in jedem Motiv: „DealPilot jetzt mit ChatGPT und Claude verbinden.“ mit beiden Logos.

## Dateien

| Nr | Format | Datei | Überschrift |
|---|---|---|---|
| 01 | LinkedIn 1200×627 | 01-zwei-scores-linkedin.png | Unterlagen hochladen. Zwei Scores zurück. |
| 02 | LinkedIn 1200×627 | 02-jede-bewertung-linkedin.png | Investment und Finanzierung. Jede Bewertung offen. |
| 03 | LinkedIn 1200×627 | 03-chat-linkedin.png | Deine Unterlagen. Dein Chat. Zwei Scores. |
| 04 | Feed 1080×1350 + Story 1080×1920 | 04-vor-dem-kauf-feed.png, 04-vor-dem-kauf-story.png | Vor dem Kauf. Zwei klare Scores. |
| 05 | Feed 1080×1350 | 05-teilbewertungen-feed.png | Zwei Scores. Jede Teilbewertung sichtbar. |
| 06 | Feed 1080×1350 | 06-handy-feed.png | Die ganze Auswertung auf deinem Handy. |

## Zahlenherkunft

Alle Zahlen aus **einem** Werkzeugaufruf: `score_detail` (DealPilot Staging, gelesen 12.12.2026) für das
Demo-Mehrfamilienhaus `6ed75c42-…` im Demo-Konto. Anschrift im Motiv neutralisiert („Mehrfamilienhaus,
Beispielobjekt“), keine Objektnummer. Gesichert in `quelle/daten/score-bestand.json` (Erzeuger `quelle/daten/mk.py`).
Auswahl: `objekte_rangliste` geprüft, einziges Objekt mit beiden Scores ≥ 70 und Vollständigkeit 100 %
(Objekt A aus v4 hat Investment 68 Solide).

| Im Motiv | Wert | Feld |
|---|---|---|
| Gesamturteil | 77 · Gut, Stempel „Freigabe mit Hinweisen“ | `investor_deal_score.zwei.gesamt` |
| Investment-Score | 74 · Gut (grün) | `zwei.investment` |
| Objektrendite | 88 · Sehr gut, Brutto 8,02 % (90), Netto 5,5 % (87) | `investment.gruppen[0]` |
| Risiko & Zustand | 82 · Gut, Leerstand 2 % (100), Instandhaltung 9,24 % (94), Bausubstanz gut (85), Energieklasse C (80), Mietausfall niedrig (80), Ausstattung 3,06 von 5 (51) | `gruppen[1]` |
| Lage & Markt | 72 · Gut, Ist-/Marktmiete 100,29 % (69), Mietwachstum 1,5 % (60), Bevölkerung wachsend (80), Nachfrage stark (80), Mikrolage gut (80) | `gruppen[2]` |
| Potenzial & Preis | 55 · Solide (gold), Mietsteigerung −0,29 % (31), Faktor 0,99 (66), Wertsteigerung mittel (60), Entwicklung eine starke (80) | `gruppen[3]` |
| Finanzierungs-Score | 85 · Sehr gut (grün) | `zwei.finanzierung` |
| Kapitaldienst & Beleihung | 91 · Sehr gut, DSCR 1,41 (100), LTV 77,84 % (95), Zins 3,65 % (81), Tilgung 2 % (100), EK-Bedarf 32,31 % (53) | `finanzierung.gruppen[0]` |
| Cashflow & EK-Rendite | 76 · Gut, Cashflow 1.553 € im Monat (1.553,15, gerundet) (100), EK-Rendite nach Steuer 6,66 % (45) | `finanzierung.gruppen[1]` |
| „sechs Kategorien, vierundzwanzig Teilbewertungen“ | 4 + 2 Gruppen, 17 + 7 Kennzahlen | gezählt |

Die Handy-Ansicht (Motiv 06) ist die echte MCP-App `backend/src/services/mcp/ui/auswertung.html` mit derselben
Ausgabe, gerendert mit `quelle/ansicht.py`. Im Konto heißt der Gesamtwert Investor Deal Score, der DealPilot-Score
wird nicht genannt.

## Texte im Bild

```kunde bild
01 Unterlagen hochladen. Zwei Scores zurück. DealPilot wertet die Unterlagen deines Mehrfamilienhauses aus und bewertet es zweimal: als Investment und als Finanzierung.
02 Investment und Finanzierung. Jede Bewertung offen. Zwei Scores, sechs Kategorien, vierundzwanzig Teilbewertungen. Du siehst, woher jede Zahl kommt.
03 Deine Unterlagen. Dein Chat. Zwei Scores. Lade Exposé und Mietverträge im Chat hoch. DealPilot liefert Investment-Score und Finanzierungs-Score direkt dorthin.
04 Vor dem Kauf. Zwei klare Scores. Unterlagen hochladen, DealPilot wertet aus. Du bekommst den Investment-Score und den Finanzierungs-Score mit allen Teilbewertungen.
05 Zwei Scores. Jede Teilbewertung sichtbar. Rendite, Risiko, Lage und Potenzial für die Immobilie. Kapitaldienst, Beleihung und Cashflow für die Finanzierung.
06 Die ganze Auswertung auf deinem Handy. Unterlagen hochladen, auswerten lassen, beide Scores lesen. In DealPilot oder direkt in ChatGPT und Claude.
Ablauf: 1 Hochladen. Exposé, Mietverträge, Energieausweis. 2 Auswerten. DealPilot liest und rechnet. 3 Beide Scores. Mit jeder Teilbewertung.
Pflichtzeile: DealPilot jetzt mit ChatGPT und Claude verbinden.
Gesamturteil Gut 77 / 100. Freigabe mit Hinweisen.
Investment-Score 74 Gut. Finanzierungs-Score 85 Sehr gut.
Jetzt testen auf dealpilot.immo
Beispielobjekt. Indikative Werte, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.
```

## Begleittexte

```kunde linkedin
Unterlagen hochladen, zwei Scores zurück. DealPilot liest Exposé, Mietverträge und Energieausweis und bewertet dein Mehrfamilienhaus zweimal: als Investment und als Finanzierung. Jede der vierundzwanzig Teilbewertungen ist sichtbar, von der Nettorendite bis zum Kapitaldienst. Neu: DealPilot jetzt mit ChatGPT und Claude verbinden. Beispielobjekt, indikative Werte, kein Gutachten.
```

```kunde instagram
Vor dem Kauf. Zwei klare Scores.
Unterlagen hochladen, DealPilot wertet aus, du bekommst zwei Scores: Investment und Finanzierung. Mit allen Teilbewertungen.
Neu: DealPilot jetzt mit ChatGPT und Claude verbinden.
Beispielobjekt. Indikative Werte, kein Gutachten.
#immobilien #kapitalanlage #mehrfamilienhaus #immobilieninvestment #dealpilot
```

## Alt-Texte

```kunde alt
01 Anzeige: links Überschrift und Ablauf in drei Schritten, rechts ein Mehrfamilienhaus mit Satteldach und eine Karte mit Investment-Score und Finanzierungs-Score.
02 Anzeige: schmales Foto eines gelben Mehrfamilienhauses, daneben beide Scores mit allen Kategorien und Kennzahlen.
03 Anzeige: Überschrift zum Chat, rechts ein graues Mehrfamilienhaus mit Stellplätzen und die Karte mit beiden Scores.
04 Anzeige: Foto eines Mehrfamilienhauses, darüber die Karte mit beiden Scores, darunter Überschrift und Ablauf.
05 Anzeige: Mehrfamilienhaus mit Garagen, darunter beide Scores mit jeder Teilbewertung.
06 Anzeige: Mehrfamilienhaus aus den Achtzigern, davor ein Handy mit der Auswertung in DealPilot.
```
