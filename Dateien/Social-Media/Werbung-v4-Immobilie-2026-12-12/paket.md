# Werbung v4 · Immobilie · 12.12.2026

20 Motive für LinkedIn (1200×627) und 7 davon zusätzlich als Feed (1080×1350). Ziel ist die Kundengewinnung.
Auf den Motiven sind helle Mehrfamilienhäuser bei Tag zu sehen. Davor steht ein Handy mit einer echten DealPilot-Ansicht.
Daneben sitzt eine Karte mit echten Zahlen aus DealPilot. Als Oberbegriff steht immer „Immobilie“, nie „das Haus“.
Alle Beispiele sind positiv. Es gibt nur die Stufe **Gut** (grün, Stempel „Freigabe mit Hinweisen“).

## Aufbau (intern)

- **Szenen:** Higgsfield gpt_image_2_6, 10 neue Bilder (`quelle/ki/q0` bis `q9`, Handy mit Magenta-Bildschirm). Dazu kommen zwei Szenen aus v3 (`q10`, `q11` = v3 s6/s7). Es sind keine Personen zu sehen.
  - Stile: Gründerzeit creme, Holzfassade Neubau, Klinker 1920er, Altbau mit Efeu und Garten, saniertes 60er-Jahre-Haus, Jugendstil hellblau.
- **Handy-Bildschirm:** Das sind die echten MCP-App-Ansichten aus `backend/src/services/mcp/ui/` (auswertung.html, eingabe.html). Gerendert sind sie lokal mit der echten Werkzeugausgabe (`quelle/ansicht.py`, Daten in `quelle/daten/`, Bilder in `quelle/ansichten/`).
  - Die Adressen, Objektnummern und Links sind neutralisiert („Mehrfamilienhaus, 8 Wohnungen“, „Beispielobjekt im Ankauf/Bestand“).
  - Lagenamen, Nachbarorte und Quellenblöcke sind entfernt. Alle Zahlen sind unverändert.
- **Zusammensetzen:** `quelle/compose.py` setzt die Ansicht perspektivisch in das Handy, das Gerüst stammt aus v3.
- **Text und Karten:** `quelle/wb.html?i=<nr>&f=li|feed`.
- **Rendern:** `sh quelle/render.sh`, mit eigenem Headless-Chrome und eigenem Profil. Den Browser des Nutzers habe ich nicht benutzt.
- **Score-Kette in wb.html:** ≥ 85 Sehr gut, ≥ 70 Gut (grün, „Freigabe mit Hinweisen“), ≥ 50 Solide (gold). Die Grenzen sind dieselben wie in js/score-tiers.js.
- **Logos:** DealPilot-Rahmenlogo. Claude (Ivory) und OpenAI-Blossom kommen nur in der Plakette „Funktioniert mit“ vor und sind unverändert, wie in v3.

## Zahlenherkunft (alle am 12.12.2026, Staging-Connector, nur lesende Werkzeuge)

**Objekt A · Ankauf**
- Mehrfamilienhaus, 8 Wohnungen, Bj 1966, Status In Prüfung. Die Objekt-id ist `46b268c1-4871-4a5e-b9ef-bda5e03e38fc`, die Anschrift ist im Motiv entfernt.

| Zahl | Wert | Werkzeug |
|---|---|---|
| Investor Deal Score | 72, Gut (green) | score_detail, objekt_steckbrief |
| Investment / Finanzierung | 68 Solide (76 %) / 83 Gut (24 %) | score_detail (`zwei`) |
| Bruttomietrendite / Nettomietrendite | 7,79 % / 5,76 % | score_detail (ampel), objekt_kennzahlen |
| Cashflow im Monat | +840 € | score_detail (ampel „Cashflow je Monat“) |
| DSCR / LTV | 1,30 (eigene Schwelle 1,20) / 80 % | score_detail (ampel) |
| Kaufpreis / Zielkaufpreis | 690.000 € / 690.000 €, „Kaufpreis erfuellt alle Grenzen“ | score_detail (`zielpreis`, `zielpreis_grund`) |
| 8 von 8 Wohnungen vermietet | 8 Einheiten, 8 mit Miete und Mietvertrag | objekt_steckbrief (`aus_unterlagen.einheiten`, Stärke „Vollvermietung“) |

**Objekt B · Bestand**
- Mehrfamilienhaus, 5 Wohnungen, Bj 1905, 427 m², gewonnen und im Bestand. Die Objekt-id ist `0da7e9b6-da19-4910-8259-905f5ac10123`, die Anschrift ist im Motiv entfernt.

| Zahl | Wert | Werkzeug |
|---|---|---|
| Investor Deal Score | 75, Gut, Empfehlung „Halten und optimieren“ | score_detail, objekt_cockpit |
| Cashflow nach Steuer | 9.732 € im Jahr = +811 € im Monat | objekt_cockpit |
| DSCR | 1,96 | objekt_cockpit |
| Miete heute / zulässig / Neuvermietung | 3.195 / 3.237,71 (gerundet 3.238) / 3.794 € im Monat, +599 € | mieterhoehung_berechnen |
| Wohnung 5 | 455 € → 497,71 €, Kappungsgrenze 20 %, verlangbar ab sofort, wirksam ab 03/2027 | mieterhoehung_berechnen |
| Cashflow-Hebel | Zins −0,5 Punkte +1.620 € im Jahr, nicht umlagefähig 8.478 € im Jahr, Zinsbindung bis 01/2035 | cashflow_hebel |
| AfA 2025 | 2 %, Gebäudeanteil 54,31 %, 4.794,79 € im Jahr | objekt_steuer |
| Anlage V 2025 (Stand geplant) | Einnahmen 41.074,31 €, Werbungskosten 73.840,85 €, Ergebnis −32.766,54 € | objekt_steuer |
| Steuerverlauf | 15 Jahre, Wendepunkt 2029, 15-%-Grenze bis 23.12.2027, steuerfreier Verkauf ab 24.12.2034 | steuer_verlauf, objekt_steuer |
| Soll/Ist seit Ankauf (23.12.2024) | Nettokaltmiete 2.321 → 3.195 €, Cashflow nach Steuer 3.626 → 9.732 €, Score 65 → 75, 10 besser, 1 schlechter | objekt_cockpit |
| Ertragswert | vorläufig 499.000 €, Liegenschaftszins 3,10 % amtlich, Kaufpreis 395.000 € | marktbericht_anzeigen (vorhandener Bericht 371 vom 27.10.2026, nicht neu gekauft) |
| Marktpreisindikation | 453.000 €, Spanne 387.000 bis 535.000 €, Kaufpreis 12,8 % darunter | marktbericht_anzeigen (Bericht 371) |

**Rangliste (Motiv 9)**
- 81 Gut: Eigentumswohnung, Bestwert der Rangliste.
- 77 Gut: Mehrfamilienhaus Bielefeld, id `6ed75c42-f1fd-4c00-a2b5-0fa40be3cf09`.
- 75 Gut: Objekt B.
- Werkzeuge: objekte_rangliste, score_detail. Alle Werte sind Investor Deal Scores.
- Der DealPilot-Score ist im Konto ausgeblendet und wird nicht genannt.

**Ohne Zahlen:**
- Motive 2, 16, 17 und 18.
- Bei Motiv 17 und 18 stammt der Text wörtlich aus `frontend/js/prompt-fragen.js` (v7600) und `prompt-auswahl.js`. Der Starttext heißt „Zeig mir, was ich mit DealPilot fragen kann.“, die Quick-Check-Frage steht dort ebenfalls.

**Bewusst nicht verwendet:**
- Ertragswert Objekt A (490.000 €, liegt unter dem Kaufpreis).
- Ertragswert Bielefeld (1.760.000 €, unplausibel).
- Empfehlung Objekt A: score_detail sagt „Verhandeln“, objekt_kennzahlen sagt „KAUFEN“. Das widerspricht sich, deshalb steht sie nicht in einer Karte.
- Cashflow Objekt A: 10.750 € im Jahr wären 896 € im Monat. Die Ampel zeigt dagegen +840 €. Im Motiv steht der Ampelwert.

## Kleingedrucktes (auf jedem Motiv)

```kunde bild
Beispielobjekt. Indikative Werte, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.
Zusatz bei 10, 11, 12: Allgemeine Information, keine Steuerberatung.
Zusatz bei 7: Orientierung, keine Rechtsberatung.
```

## Text im Bild je Motiv

```kunde bild
01 Frag deinen KI-Assistenten, ob sich die Immobilie lohnt. DealPilot in Claude und ChatGPT. Score, Kennzahlen und Wert direkt im Chat. Score 72 · Gut. Investor Deal Score. Bruttomietrendite 7,79 %. Cashflow vor Steuer +840 € im Monat. DSCR 1,30. Stempel Freigabe mit Hinweisen.
02 Alle Unterlagen hochladen. Die komplette Auswertung zurück. Exposé, Grundbuch, Mietverträge, Energieausweis. DealPilot liest alles und bewertet. Score mit Begründung. Risiken aus den Unterlagen. Wert nach ImmoWertV. Miete je Wohnung.
03 Passt der Kaufpreis zu deiner Zielrendite? DealPilot rechnet den Zielkaufpreis aus deinen eigenen Grenzen. Kaufpreis 690.000 €. Zielkaufpreis 690.000 €. Kaufpreis erfüllt alle Grenzen.
04 Argumente für die Verhandlung und die Bank. Aus deinen Zahlen und Unterlagen, klar formuliert für das Gespräch. Score 72 · Gut. DSCR 1,30 (Schwelle 1,20). LTV 80 %. Vermietet 8 von 8 Wohnungen. Cashflow vor Steuer +840 € im Monat. Stempel Freigabe mit Hinweisen.
05 Jede Kennzahl mit Ampel. Rendite, Cashflow, DSCR und LTV, gemessen an deinen eigenen Schwellen. Bruttomietrendite 7,79 %. Nettomietrendite 5,76 %. Cashflow im Monat +840 €. DSCR 1,30. LTV 80 %.
06 Wie viel Miete steckt noch in deiner Immobilie? Mietpotenzial je Wohnung. Heute, zulässig und bei Neuvermietung. Heute 3.195 € im Monat. Zulässig nach § 558 BGB 3.238 € im Monat. Bei Neuvermietung 3.794 € im Monat. +599 € im Monat Potenzial bei Neuvermietung.
07 Mieterhöhung mit Kappungsgrenze gerechnet. Was du heute verlangen kannst, ab wann und warum. Wohnung 5 · 71 m². Miete heute 455 €. Zulässig 497,71 €. Kappungsgrenze 20 % in 3 Jahren. Verlangbar ab sofort, wirksam ab 03/2027.
08 Wo steckt mehr Cashflow? DealPilot zeigt die Hebel deiner Immobilie, mit Betrag je Jahr. Zins 0,5 Punkte niedriger +1.620 € im Jahr. Nicht umlagefähige Kosten 8.478 € im Jahr. Zinsbindung bis 01/2035.
09 Dein ganzes Portfolio mit Score. Jede Immobilie bewertet und sortiert. Du siehst sofort, wo du ansetzt. Rangliste Bestand: Eigentumswohnung Score 81 · Gut. Mehrfamilienhaus Score 77 · Gut. Mehrfamilienhaus Score 75 · Gut.
10 Die AfA deiner Immobilie auf einen Blick. Gebäudeanteil, Satz und Betrag. Jahr für Jahr gerechnet. AfA Steuerjahr 2025. AfA-Satz 2 %. Gebäudeanteil 54,31 %. AfA im Jahr 4.794,79 €. Allgemeine Information, keine Steuerberatung.
11 Anlage V vorbereitet. Einnahmen und Werbungskosten je Immobilie, fertig für deine Steuerberatung. Anlage V 2025 geplant. Einnahmen 41.074,31 €. Werbungskosten 73.840,85 €. Ergebnis −32.766,54 €. Allgemeine Information, keine Steuerberatung.
12 Deine Steuer je Jahr. 15 Jahre Verlauf, mit Wendepunkt und den Fristen deiner Immobilie. Wendepunkt 2029. 15-%-Grenze bis 23.12.2027. Spekulationsfrist endet 23.12.2034. Allgemeine Information, keine Steuerberatung.
13 Jahresabgleich: Soll und Ist seit dem Kauf. Miete, Cashflow und Score, verglichen mit dem Ankauf. Score 75 · Gut. Nettokaltmiete im Monat 2.321 → 3.195 €. Cashflow nach Steuer im Jahr 3.626 → 9.732 €. Investor Deal Score 65 → 75. 10 Kennzahlen besser, 1 schlechter. Stempel Freigabe mit Hinweisen.
14 Ertragswert nach ImmoWertV. Gerechnet nach Verordnung, mit amtlichem Liegenschaftszins. Wertermittlung Stufe 3. Vorläufiger Ertragswert 499.000 €. Kaufpreis 395.000 €. Liegenschaftszins 3,10 % amtlich.
15 Was ist deine Immobilie am Markt wert? Marktpreisindikation mit Spanne, aus vergleichbaren Angeboten. 453.000 €. Spanne 387.000 bis 535.000 €. Kaufpreis 12,8 % darunter.
16 Deine Unterlagen bleiben geschützt. Du lädst hoch, DealPilot wertet aus. Sicher abgelegt. Unterlagen gesichert auf dem DealPilot-Server. Persönliche Daten wie Namen, Geburtsdaten und Bankdaten werden automatisch geschwärzt, bevor die KI den Text liest.
17 Der Prompt steht schon in DealPilot. Auf der Startseite unter „Mit Claude oder ChatGPT prüfen“. Zeig mir, was ich mit DealPilot fragen kann. Claude. ChatGPT. Kopieren.
18 Exposé rein. Einschätzung in zwei Minuten. Score, Urteil, Zielkaufpreis und Verhandlungsspanne direkt im Chat. Mach mit mir einen Quick-Check für ein Angebot. Ich füge dir den Text des Exposés ein oder nenne dir die Zahlen.
19 Halten und optimieren. DealPilot bewertet deine Immobilie im Bestand und zeigt den nächsten Schritt. Score 75 · Gut. Empfehlung Halten und optimieren. Cashflow nach Steuer +811 € im Monat. DSCR 1,96. Stempel Freigabe mit Hinweisen.
20 Der Score, erklärt. Jeder Punkt nachvollziehbar, aus Investment und Finanzierung. Score 72 · Gut. Gesamt 72 Gut. Investment 68 Solide, Anteil 76 %. Finanzierung 83 Gut, Anteil 24 %. Stempel Freigabe mit Hinweisen.
Unten auf jedem Motiv: Funktioniert mit Claude, ChatGPT. Jetzt verbinden auf dealpilot.immo
```

## LinkedIn (Firma und Marcel), je Motiv

Link: `https://dealpilot.immo/claude-chatgpt.html?utm_source=linkedin&utm_medium=social&utm_campaign=werbung-v4-immobilie&utm_content=<nr>`

```kunde linkedin
01 Lohnt sich die Immobilie? Frag es direkt in Claude oder ChatGPT. DealPilot rechnet im Hintergrund: Score, Rendite, Cashflow und DSCR, für jede Immobilie gleich. Im Beispiel: Score 72 · Gut, Freigabe mit Hinweisen.
02 Exposé, Grundbuch, Mietverträge, Energieausweis. Du lädst alles hoch, DealPilot liest jede Seite und gibt dir die komplette Auswertung zurück: Score, Risiken, Wert und Miete je Wohnung.
03 Welcher Kaufpreis passt zu deiner Zielrendite? DealPilot rechnet den Zielkaufpreis aus deinen eigenen Grenzen. Im Beispiel erfüllt der Kaufpreis alle Grenzen.
04 Vor dem Termin bei der Bank solltest du deine Argumente kennen. DealPilot stellt sie aus deinen Zahlen zusammen: DSCR, Beleihung, Vermietung und Cashflow.
05 Jede Kennzahl mit Ampel, gemessen an deinen eigenen Schwellen. So siehst du auf einen Blick, wo die Immobilie steht.
06 Wie viel Miete steckt noch in deiner Immobilie? DealPilot zeigt je Wohnung, was heute gilt, was zulässig ist und was bei Neuvermietung möglich wäre.
07 Mieterhöhung mit Kappungsgrenze, Sperrfrist und Termin. DealPilot rechnet je Wohnung, was du verlangen kannst und ab wann. Orientierung, keine Rechtsberatung.
08 Wo steckt mehr Cashflow? DealPilot zeigt die Hebel deiner Immobilie mit Betrag je Jahr, vom Zins bis zu den nicht umlagefähigen Kosten.
09 Dein ganzes Portfolio auf einer Liste. Jede Immobilie mit Score, sortiert. Du siehst sofort, wo du ansetzt.
10 AfA, Gebäudeanteil und Betrag je Jahr, für jede Immobilie gerechnet. Allgemeine Information, keine Steuerberatung.
11 Anlage V vorbereitet: Einnahmen und Werbungskosten je Immobilie, fertig für deine Steuerberatung. Allgemeine Information, keine Steuerberatung.
12 Deine Steuer je Jahr, 15 Jahre im Verlauf. Mit Wendepunkt und den Fristen, die für deine Immobilie gelten. Allgemeine Information, keine Steuerberatung.
13 Einmal im Jahr Soll und Ist vergleichen: Miete, Cashflow und Score seit dem Kauf. DealPilot führt dich durch den Jahresabgleich.
14 Ertragswert nach ImmoWertV, mit amtlichem Liegenschaftszins und Rechenweg. Eine Indikation, kein Gutachten.
15 Was ist deine Immobilie am Markt wert? DealPilot zeigt die Marktpreisindikation mit Spanne und ordnet deinen Kaufpreis ein.
16 Deine Unterlagen sind gesichert auf dem DealPilot-Server. Persönliche Daten wie Namen, Geburtsdaten und Bankdaten werden automatisch geschwärzt, bevor die KI den Text liest.
17 Du musst keinen Prompt schreiben. In DealPilot steht er auf der Startseite unter „Mit Claude oder ChatGPT prüfen“. Ein Klick, und du fragst.
18 Exposé einfügen, Quick-Check starten. Score, Urteil, Zielkaufpreis und Verhandlungsspanne direkt im Chat.
19 Halten und optimieren: DealPilot bewertet deine Immobilie im Bestand und zeigt den nächsten Schritt. Im Beispiel Score 75 · Gut.
20 Woher kommt der Score? DealPilot zeigt jeden Punkt, aufgeteilt in Investment und Finanzierung.
Hashtags: #Immobilien #Immobilieninvestment #Mehrfamilienhaus #KI #DealPilot
```

## Instagram (nur die Feed-Motive 01, 02, 06, 13, 14, 16, 19)

```kunde instagram
Lohnt sich die Immobilie? Frag es direkt in Claude oder ChatGPT.

DealPilot rechnet Score, Rendite, Cashflow und Wert. Link in der Bio.

#Immobilien #Immobilieninvestment #Mehrfamilienhaus #DealPilot
```

Für die übrigen Feed-Motive gilt dieselbe Form. Die erste Zeile ist dann die LinkedIn-Zeile des Motivs.

## Alt-Texte

```kunde alt
Helles Mehrfamilienhaus bei Tag. Vorn steht ein Handy mit einer DealPilot-Auswertung. Daneben eine Karte mit Kennzahlen zu einer Beispielimmobilie und der Text des Motivs.
Motiv 16: Helles Mehrfamilienhaus mit Holzfassade, Handy mit DealPilot-Ansicht. Daneben der Hinweis, wie DealPilot Unterlagen sichert und persönliche Daten schwärzt.
```
