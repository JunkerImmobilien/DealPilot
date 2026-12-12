# Paket · DealPilot in Claude und ChatGPT · 12.12.2026

Neun Anzeigen- und Feedbilder plus eine LinkedIn-Fassung zum Connector (MCP), dazu eine 29-s-Bilderstrecke 9:16 für
TikTok und YouTube Shorts. Gebaut in `quelle/wb.html`, gerendert mit `quelle/render.sh` (eigener Headless-Chrome).

**Material, alles echt:** die Ansichten sind Bildschirmfotos des Connectors aus dem Testkonto für den Film
„Auto, Makler, Bank“ (`G:\Meine Ablage\DealPilot\Werbung\2026-12-10 Auto-Makler-Bank\v5\ansichten\q1.png, q2.png, u1.png`
und `v4\arbeit\ansichten\stufe3-v4.png`), Portfolio aus `Dateien/MCP/ansichten-stil-2026-12-07/portfolio-dunkel.png`.
Ausschnitte in `quelle/material/`. Beispielobjekt Lindenallee 14, 32049 Herford, ist erfunden. Das KI-Hausfoto im Kopf des
Marktberichts ist bewusst weggeschnitten.

**Belege der Aussagen:** Hochladen bis 15 Dateien (`backend/src/services/mcp/dokumente.js` MAX_DATEIEN = 15, Landing
`claude-chatgpt.html` Abschnitt 04), Risiken je Datei (Ansicht u1 „laut Datei 3 (Grundbuchauszug)“), Score, Zielkaufpreis,
Mietspanne, Kappungsgrenze, Mietpotenzial (Quick-Check-Ansichten q1/q2), Ertragswert nach ImmoWertV (Marktbericht Stufe 3,
Bericht 711), Portfolio-Ansicht (`portfolio_lesen`), Einrichtung in drei Schritten (Landing „In drei Schritten verbunden“),
Schreiben und Kosten nur nach Ja (Landing Hero), „ab Paket Investor“ (Landing, Migration 146). Zahlen: Score 30 Kritisch beim
Angebot 1.090.000 € mit Ist-Miete (q1), Zielkaufpreis 852.000 € mit Wohnung 5 neu vermietet (q2), Ertragswert 910.000 €
(Stufe 3), Miete 4.260 € heute, 5.221 € bei Neuvermietung (q2). Score 30 = Kritisch, rot, Stempel „Keine Freigabe“.

Link-Ziel ist die Connector-Seite `https://dealpilot.immo/claude-chatgpt.html` (dort Einrichtung, alle Funktionen,
Beispielbericht). Wer lieber die Startseite will: `https://dealpilot.immo?utm_…` mit denselben Zusätzen.

Hashtags: Grundlage `quickboarding-2026-10-27/hashtags.md` und die Auswahl im Paket „Vom Auto zum Preisband“ vom selben Tag
(12.12.2026), keine neue Recherche.

## Text im Bild

```kunde bild
01 · DealPilot in Claude und ChatGPT
Frag deinen KI-Assistenten, ob sich das Haus lohnt.
Du, in Claude oder ChatGPT: Lohnt sich die Lindenallee 14 für 1,09 Millionen?
DealPilot: 30 von 100. Kritisch. Mit der leeren Wohnung neu vermietet liegt der Zielkaufpreis bei 852.000 €.
Stempel: Keine Freigabe
Jetzt verbinden auf dealpilot.immo
Beispielobjekt Lindenallee 14 (erfunden), Zahlen aus einer Beispielrechnung. Indikative Wertermittlung, kein Gutachten. Echte Ansicht aus DealPilot mit Beispieldaten. Claude und ChatGPT sind Marken ihrer Anbieter.
```

```kunde bild
02 · Beispiel · Lindenallee 14
Angebot 1,09 Mio. Dein Rahmen liegt woanders.
Eine Frage im Chat. DealPilot rechnet den Zielkaufpreis und den Ertragswert nach ImmoWertV. Du verhandelst mit Begründung.
Du, in Claude oder ChatGPT: Was soll ich für die Lindenallee 14 bieten?
1,09 Mio. € Angebot. Verhandlungsrahmen. 852.000 € Zielkaufpreis, 6 % brutto. 910.000 € Ertragswert, ImmoWertV.
Score beim Angebot: 30, Kritisch, Keine Freigabe. Mit Mietpotenzial: 852.000 €, Wohnung 5 neu vermietet.
Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.
```

```kunde bild
03 · 15 Unterlagen rein. Jedes Risiko raus.
Exposé, Grundbuch, Baulasten, Mietverträge, Angebote. DealPilot liest alles und nennt jedes Risiko mit Datei.
Du, in Claude oder ChatGPT: Gib mir einen Link zum Hochladen und lies alles aus.
```

```kunde bild
04 · Was gibt die Miete her? Eine Frage.
Mietpreisspanne, Kappungsgrenze und Mietpotenzial je Wohnung. Gerechnet, nicht geschätzt.
Du, in Claude oder ChatGPT: Was ist bei der Miete drin, und wo liegt die Kappungsgrenze?
DealPilot: Heute 4.260 €. Bei Neuvermietung bis 5.221 € im Monat.
```

```kunde bild
05 · Was ist das Haus wert? Nach ImmoWertV.
Der Marktbericht mit Wertermittlung und Rechenweg, direkt im Chat. Wie ein Sachverständiger rechnet.
DealPilot: Vorläufiger Ertragswert 910.000 €. Das Angebot liegt 19,8 % darüber.
Die Wertermittlung nutzt dein Kontingent, DealPilot fragt vorher.
```

```kunde bild
06 · „Wie steht mein Portfolio?“
Alle Objekte, Cashflow, Restschuld und Score. Als Ansicht im Chat, aus deinem DealPilot.
```

```kunde bild
07 · Prompt zum Speichern
Dieser Prompt prüft dein nächstes Objekt.
Ich will dieses Objekt prüfen. Gib mir einen Link, damit ich alle Unterlagen hochladen kann, und lies sie komplett aus: Exposé, Grundbuch, Baulasten, Energieausweis, Mietverträge, Angebote.
Gib mir eine Gesamtbewertung mit Score und nenn mir die Risiken.
Rechne mir Mietpreisspanne, Kappungsgrenze und Mietpotenzial je Wohnung.
Sag mir den Zielkaufpreis für 6 Prozent brutto, den Ertragswert nach ImmoWertV und die Argumente für Verhandlung und Bank.
Speichern und beim nächsten Exposé einfügen. Die Wertermittlung nutzt dein Kontingent, DealPilot fragt vorher.
```

```kunde bild
08 · Story · Vor der Besichtigung. Ein Chat. Ein Preis.
Du, in Claude oder ChatGPT: Mach mir einen Quick-Check und sag mir den Zielkaufpreis.
Stempel: Keine Freigabe
```

```kunde bild
09 · Story · In drei Schritten
DealPilot in deinen KI-Assistenten holen.
1 Connector hinzufügen. In Claude unter Connectors, in ChatGPT unter Apps. Die Adresse steht auf dealpilot.immo.
2 Zugriff erlauben. Anmelden, lesen, was der Assistent darf, bestätigen. Trennen jederzeit.
3 Einfach fragen. „Lohnt sich das Objekt?“ Speichern oder Kosten nur nach deinem Ja.
Du, in Claude oder ChatGPT: Lohnt sich das Objekt im Anhang?
DealPilot: Score, Risiken, Zielkaufpreis. Aus deinem DealPilot.
Ab Paket Investor. Vier Wochen Pro kostenlos testen.
```

```kunde bild
10 · LinkedIn quer
Frag deinen Assistenten, ob sich das Haus lohnt.
Score, Risiken, Mietpotenzial, Zielkaufpreis und Ertragswert nach ImmoWertV. Aus deinem DealPilot.
```

## Anzeigentext je Bild (Meta, Primärtext), utm_content = Bildnummer

```kunde anzeige
01: Frag Claude oder ChatGPT, ob sich das Haus lohnt. DealPilot antwortet mit Score, Risiken und Zielkaufpreis. Im Beispiel: 30 von 100, Kritisch, Keine Freigabe. Beispielobjekt, Zahlen aus einer Beispielrechnung.
02: Angebot 1,09 Millionen. Zielkaufpreis 852.000 €, Ertragswert nach ImmoWertV 910.000 €. Dazwischen wird verhandelt. Eine Frage im Chat. Beispielobjekt, Zielkaufpreis ist ein Verhandlungsrahmen, kein Wert.
03: Bis zu 15 Unterlagen hochladen. DealPilot liest alles aus und nennt jedes Risiko mit Datei. Direkt aus Claude oder ChatGPT.
04: Mietpreisspanne, Kappungsgrenze, Mietpotenzial je Wohnung. Frag einfach im Chat, DealPilot rechnet.
05: Was ist das Haus wert? Wertermittlung nach ImmoWertV mit Rechenweg, direkt im Chat. Indikative Wertermittlung, kein Gutachten.
06: „Wie steht mein Portfolio?“ Alle Objekte, Cashflow, Restschuld und Score als Ansicht im Chat.
07: Speicher dir diesen Prompt. Er prüft dein nächstes Objekt in Claude oder ChatGPT mit DealPilot.
08: Vor der Besichtigung ein Chat. Danach kennst du deinen Preis. Beispielobjekt, Zahlen aus einer Beispielrechnung.
09: DealPilot in Claude oder ChatGPT holen, in drei Schritten. Vier Wochen Pro kostenlos testen.
```

Überschrift der Anzeige für alle: „DealPilot in Claude und ChatGPT“. Handlung: „Mehr dazu“. Ziel-URL je Bild:
`https://dealpilot.immo/claude-chatgpt.html?utm_source=meta&utm_campaign=mcp-claude-chatgpt&utm_content=bild-01` (… bild-09).

## Instagram (Karussell 01, 03, 04, 05, 02, 06, 07, oder jedes Bild einzeln)

```kunde instagram
Frag deinen KI-Assistenten, ob sich das Haus lohnt. 🏠

DealPilot läuft jetzt direkt in Claude und ChatGPT. Du fragst wie einen Kollegen, DealPilot rechnet mit denselben Rechenkernen wie die App:

✈️ Bis zu 15 Unterlagen hochladen, alles wird ausgelesen
⚠️ Jedes Risiko mit Datei, zum Beispiel Baulasten aus dem Grundbuch
📊 Gesamtbewertung mit Score
🏠 Mietpreisspanne, Kappungsgrenze und Mietpotenzial je Wohnung
🎯 Zielkaufpreis und Ertragswert nach ImmoWertV
💼 „Wie steht mein Portfolio?“ als Ansicht im Chat

Im Beispiel: Angebot 1,09 Millionen, Score 30, Kritisch, Keine Freigabe. Zielkaufpreis 852.000 €, Ertragswert 910.000 €. Verhandelt wird dazwischen.

Speichern oder Kosten nur nach deinem Ja. Den Prompt zum Mitnehmen findest du auf Bild 7.
Verbinden: Link in der Bio.

Beispielobjekt, Zahlen aus einer Beispielrechnung. Indikative Wertermittlung, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter.

#immobilieninvestment #kapitalanlage #immobilienbewertung #mehrfamilienhaus #proptech #ki #dealpilot #claude
```

Bio-Link: `https://dealpilot.immo/claude-chatgpt.html?utm_source=instagram&utm_campaign=mcp-claude-chatgpt&utm_content=karussell`
Story 08 und 09 mit Link-Sticker, `utm_content=story-08` bzw. `story-09`.

## TikTok (Fotomodus mit denselben Bildern oder 11-shorts-tiktok-9x16.mp4)

```kunde tiktok
Frag Claude oder ChatGPT, ob sich das Haus lohnt. DealPilot liest deine Unterlagen, nennt Risiken, Score, Mietpotenzial und Zielkaufpreis. Beispielobjekt, Zahlen aus einer Beispielrechnung. Link im Profil. #immobilien #kapitalanlage #immobilieninvestment #dealpilot #ki
```

## YouTube Shorts (11-shorts-tiktok-9x16.mp4)

```kunde shorts
DealPilot in Claude und ChatGPT: Lohnt sich das Haus?

Unterlagen hochladen, im Chat fragen: Risiken mit Datei, Score, Mietpreisspanne, Kappungsgrenze, Mietpotenzial, Zielkaufpreis und Ertragswert nach ImmoWertV. Dazu dein Portfolio als Ansicht im Chat.

Im Beispiel: Angebot 1,09 Millionen, Score 30, Kritisch, Keine Freigabe. Zielkaufpreis 852.000 €, Ertragswert 910.000 €.

Beispielobjekt, Zahlen aus einer Beispielrechnung. Indikative Wertermittlung, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter.
https://dealpilot.immo/claude-chatgpt.html?utm_source=youtube&utm_campaign=mcp-claude-chatgpt&utm_content=shorts

#immobilien #kapitalanlage #dealpilot
```

## LinkedIn (Marcels Profil, Ich-Form, Bild 10 oder Karussell als PDF)

```kunde linkedin
Ich frage meinen KI-Assistenten inzwischen, ob sich ein Haus lohnt. Und er antwortet mit meinen eigenen Zahlen.

DealPilot läuft direkt in Claude und ChatGPT. Ich lade die Unterlagen hoch, bis zu 15 Dateien, und frage. Zurück kommen:

▸ jedes Risiko aus den Unterlagen, mit Datei
▸ eine Gesamtbewertung mit Score
▸ Mietpreisspanne, Kappungsgrenze und Mietpotenzial je Wohnung
▸ Zielkaufpreis und Ertragswert nach ImmoWertV
▸ auf Wunsch der Überblick über das ganze Portfolio

Im Beispiel: Angebot 1,09 Millionen, Score 30, Kritisch, Keine Freigabe. Zielkaufpreis 852.000 €, Ertragswert 910.000 €. Mein Verhandlungsrahmen liegt dazwischen.

Gerechnet wird mit denselben Rechenkernen wie in der App. Was speichert oder Kontingent kostet, passiert erst nach meinem Ja.

Wie du DealPilot verbindest, steht im ersten Kommentar.

Beispielobjekt, Zahlen aus einer Beispielrechnung. Indikative Wertermittlung, kein Gutachten.

#immobilieninvestment #proptech #kuenstlicheintelligenz #immobilienbewertung
```

```kunde linkedin
Erster Kommentar: In drei Schritten verbunden, alle Funktionen und ein Beispielbericht: https://dealpilot.immo/claude-chatgpt.html?utm_source=linkedin&utm_campaign=mcp-claude-chatgpt&utm_content=marcel
```

LinkedIn-Unternehmensseite: Marcels Beitrag teilen, Kommentar mit `utm_content=firma`.

## Alt-Texte

```kunde alt
01: Anzeige in Schwarz und Gold. Überschrift: Frag deinen KI-Assistenten, ob sich das Haus lohnt. Eine Chat-Frage nach der Lindenallee 14 für 1,09 Millionen, die Antwort von DealPilot: 30 von 100, Kritisch, Zielkaufpreis 852.000 Euro mit der leeren Wohnung neu vermietet. Daneben die echte Quick-Check-Ansicht mit Score 30 und rotem Stempel Keine Freigabe.
02: Preisband von Grün nach Rot. Angebot 1,09 Millionen Euro rechts in Rot, links der Verhandlungsrahmen zwischen Zielkaufpreis 852.000 Euro und Ertragswert nach ImmoWertV 910.000 Euro. Darunter Score beim Angebot 30, Kritisch, Keine Freigabe.
03: Überschrift: 15 Unterlagen rein, jedes Risiko raus. Die Ansicht Unterlagen geprüft für die Lindenallee 14 mit 11 offenen Risiken, Belastungen 63.400 Euro und 4 Baulasten, davon 2 schwer. Eine Chat-Frage bittet um den Link zum Hochladen.
04: Überschrift: Was gibt die Miete her? Die Ansicht angesetzte Miete und Mietpotenzial mit drei Balken: heute 4.260 Euro, in drei Jahren zulässig 4.351 Euro, bei Neuvermietung 5.221 Euro im Monat, mit Kappungsgrenze 20 Prozent in drei Jahren.
05: Überschrift: Was ist das Haus wert? Nach ImmoWertV. Die Ansicht Marktbericht mit vorläufigem Ertragswert 910.000 Euro, Kaufpreis 1.090.000 Euro, 19,8 Prozent über dem Marktwert, Grundlage ImmoWertV 2021.
06: Überschrift: Wie steht mein Portfolio? Die Portfolio-Ansicht mit Score 72, Gut, 12 Objekten, Kennzahlen wie Restschuld und Cashflow und den Objekten im Bestand.
07: Ein Prompt zum Speichern auf heller Karte: Objekt prüfen, Link zum Hochladen aller Unterlagen, Gesamtbewertung mit Score, Risiken, Mietpreisspanne, Kappungsgrenze, Mietpotenzial, Zielkaufpreis für 6 Prozent brutto, Ertragswert nach ImmoWertV, Argumente für Verhandlung und Bank.
08: Hochformat. Überschrift: Vor der Besichtigung. Ein Chat. Ein Preis. Eine Chat-Frage nach Quick-Check und Zielkaufpreis, darunter die Quick-Check-Ansicht mit Score 30, Kritisch, Stempel Keine Freigabe, und die Karte Zielkaufpreis 852.000 Euro.
09: Hochformat. DealPilot in deinen KI-Assistenten holen, in drei Schritten: Connector hinzufügen, Zugriff erlauben, einfach fragen. Darunter ein kurzer Chat.
10: Querformat für LinkedIn. Links die Überschrift Frag deinen Assistenten, ob sich das Haus lohnt, rechts die Quick-Check-Ansicht mit Score 30, Kritisch, Stempel Keine Freigabe.
```
