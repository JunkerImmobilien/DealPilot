# FREIGABE · Werbung v4 · Immobilie · 12.12.2026

**Status:** wartet auf Marcels Freigabe. Nichts ist veröffentlicht, nichts committet.

**Prüfskript:** 0 ROT, 51 GELB (40 aus paket.md, begründet unten, 11 aus dieser FREIGABE.md, die ohne kunde-Blöcke ganz geprüft wird) (`node .claude/skills/freigabe-pruefung/pruefe-text.mjs Dateien/Social-Media/Werbung-v4-Immobilie-2026-12-12`)

**Kosten:**
- Higgsfield gpt_image_2_6: 10 Bilder zu je 1 Credit (Schätzung), also 10 Credits.
- Kontostand vorher 968,43, nachher 958,43.
- Zwei Szenen sind aus v3 wiederverwendet und haben nichts gekostet.

**KI-Kennzeichnung:**
- Die Hintergründe sind KI-erzeugt (Higgsfield). Im Motiv steht bewusst kein Hinweis „Bild KI-erzeugt“, so hat Marcel es entschieden.
- Die Kennzeichnung muss beim Posten **in der Plattform** gesetzt werden:
  - LinkedIn: Hinweis in der Beschreibung bzw. das C2PA-Label.
  - Instagram/Facebook: „KI-Info“ einschalten.
  - TikTok: „KI-generierte Inhalte“.
  - YouTube: Offenlegung „veränderte oder synthetische Inhalte“.

**Score-Kette einzeln geprüft (jedes PNG geöffnet):**
- Alle Score-Motive zeigen Investor Deal Score 72, 75, 77 und 81. Das ist immer **Gut**, mit grünem Ring, grüner Pille „Score … · Gut“ und grünem Stempel „Freigabe mit Hinweisen“.
- Motiv 20 zeigt dazu die Teilscores Investment 68 **Solide** (gold) und Finanzierung 83 **Gut** (grün).
- Kein Motiv ist „Sehr gut“.

## Motive

| Nr | Format | Datei | Überschrift | Thema | Zahlenherkunft |
|---|---|---|---|---|---|
| 01 | LI + Feed | 01-lohnt-sich-linkedin.png, 01-lohnt-sich-feed.png | Frag deinen KI-Assistenten, ob sich die Immobilie lohnt. | Ankauf, lohnt sich | Objekt A, score_detail |
| 02 | LI + Feed | 02-unterlagen-linkedin.png, 02-unterlagen-feed.png | Alle Unterlagen hochladen. Die komplette Auswertung zurück. | Unterlagen hochladen, komplette Auswertung | keine Zahlen |
| 03 | LI | 03-zielkaufpreis-linkedin.png | Passt der Kaufpreis zu deiner Zielrendite? | Zielkaufpreis | Objekt A, score_detail |
| 04 | LI | 04-argumente-bank-linkedin.png | Argumente für die Verhandlung und die Bank. | Verhandlung und Bank | Objekt A, score_detail, objekt_steckbrief |
| 05 | LI | 05-kennzahlen-ampel-linkedin.png | Jede Kennzahl mit Ampel. | Ankauf-Kennzahlen | Objekt A, score_detail (Ampel) |
| 06 | LI + Feed | 06-mietpotenzial-linkedin.png, 06-mietpotenzial-feed.png | Wie viel Miete steckt noch in deiner Immobilie? | Mietpotenzial | Objekt B, mieterhoehung_berechnen |
| 07 | LI | 07-kappungsgrenze-linkedin.png | Mieterhöhung mit Kappungsgrenze gerechnet. | Mieterhöhung | Objekt B, mieterhoehung_berechnen |
| 08 | LI | 08-cashflow-hebel-linkedin.png | Wo steckt mehr Cashflow? | Cashflow-Hebel | Objekt B, cashflow_hebel |
| 09 | LI | 09-portfolio-linkedin.png | Dein ganzes Portfolio mit Score. | Portfolio | objekte_rangliste, score_detail |
| 10 | LI | 10-afa-linkedin.png | Die AfA deiner Immobilie auf einen Blick. | Steuer, AfA | Objekt B, objekt_steuer |
| 11 | LI | 11-anlage-v-linkedin.png | Anlage V vorbereitet. | Steuer, Anlage V | Objekt B, objekt_steuer (2025, geplant) |
| 12 | LI | 12-steuer-je-jahr-linkedin.png | Deine Steuer je Jahr. | Steuer je Jahr | Objekt B, steuer_verlauf, objekt_steuer |
| 13 | LI + Feed | 13-jahresabgleich-linkedin.png, 13-jahresabgleich-feed.png | Jahresabgleich: Soll und Ist seit dem Kauf. | Jahresabgleich | Objekt B, objekt_cockpit |
| 14 | LI + Feed | 14-ertragswert-linkedin.png, 14-ertragswert-feed.png | Ertragswert nach ImmoWertV. | Ertragswert | Objekt B, marktbericht_anzeigen (vorhandener Bericht 371) |
| 15 | LI | 15-marktwert-linkedin.png | Was ist deine Immobilie am Markt wert? | Marktwert-Indikation | Objekt B, marktbericht_anzeigen (Bericht 371) |
| 16 | LI + Feed | 16-sicherheit-linkedin.png, 16-sicherheit-feed.png | Deine Unterlagen bleiben geschützt. | Sicherheit und Schwärzen | keine Zahlen, Satz wörtlich nach Vorgabe |
| 17 | LI | 17-prompt-startseite-linkedin.png | Der Prompt steht schon in DealPilot. | Prompt auf der Startseite | Text aus prompt-fragen.js / prompt-auswahl.js |
| 18 | LI | 18-quick-check-linkedin.png | Exposé rein. Einschätzung in zwei Minuten. | Quick-Check in Claude und ChatGPT | Frage wörtlich aus prompt-fragen.js |
| 19 | LI + Feed | 19-halten-optimieren-linkedin.png, 19-halten-optimieren-feed.png | Halten und optimieren. | Bestand | Objekt B, score_detail, objekt_cockpit |
| 20 | LI | 20-score-erklaert-linkedin.png | Der Score, erklärt. | Score erklärt | Objekt A, score_detail (zwei) |

Objekt A ist ein Mehrfamilienhaus im Ankauf, Objekt B ein Mehrfamilienhaus im Bestand. Die ids und alle Zahlen stehen in paket.md. Die Anschriften sind in Bild und Handy entfernt.

## GELB begründet

- **Beträge (29×):** Das sind keine Produktpreise. Es sind Werte der Beispielobjekte aus DealPilot, jede Zahl ist in paket.md belegt. „Beispielobjekt“ steht im Kleingedruckten.
- **Steuerthema (10×):**
  - Motive 10, 11 und 12 tragen den Satz „Allgemeine Information, keine Steuerberatung.“ im Bild und in der Caption.
  - Motive 13 und 19 nennen nur „Cashflow nach Steuer“ als Kennzahl. Das ist keine Steuerauskunft, deshalb steht dort kein Zusatz.
- **Rendite (1×):** Das ist eine Kennzahl des Beispielobjekts und kein Versprechen.
- **Gutachten (1×):** Das Wort steht dort als „kein Gutachten“.
- **marken/README.md:** Das ist eine interne Notiz aus v3 und kein Kundentext.

## Braucht deine Entscheidung

1. **Keine Stufe „Sehr gut“ vorhanden.**
   - Im Staging-Konto erreicht kein Objekt einen Investor Deal Score von 85 oder mehr. Der beste ist 81.
   - Der DealPilot-Score von Objekt B (93) ist im Konto ausgeblendet und darf nicht genannt werden.
   - Deshalb ist kein Motiv „Sehr gut / Freigabe erteilt“. Wenn du eins willst, brauchen wir ein echtes Objekt mit Investor Deal Score ab 85.
2. **Kein positiver Unterlagen-Lauf mit konkreten Funden.**
   - Das einzige Objekt mit voll ausgewerteten Unterlagen im Konto hat Score 18.
   - Motiv 02 und 16 zeigen deshalb keine Datei- oder Risikozahlen.
3. **Objekt A widerspricht sich in der Empfehlung:** score_detail sagt „Verhandeln“, objekt_kennzahlen sagt „KAUFEN“. In den Karten steht deshalb keine Empfehlung. Auf dem kleinen Handy-Bildschirm ist „Verhandeln“ zu sehen.
4. **Der Cashflow von Objekt A ist nicht eindeutig:** Die Ampel zeigt +840 € im Monat, die Jahreszahl 10.750 € ergibt 896 €. Im Motiv steht der Ampelwert. Das ist ein möglicher Fehler in der App, der geprüft werden sollte.
5. **CTA:** Alle Motive tragen „Jetzt verbinden auf dealpilot.immo“, wie v3, mit Link auf claude-chatgpt.html. Falls die Kampagne auf die Startseite oder auf „Jetzt testen“ zielen soll, bitte sagen.
