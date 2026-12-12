# Paket v2 · DealPilot in Claude und ChatGPT · 12.12.2026

Neuauftrag Marcel 12.12.2026 zur ersten Fassung: „die werbung gefällt mir nicht. das ist nicht professionell genug.
besser wäre ein handy und der text in claude und irgendwie dann immobilien und dealpilot und logos von claude und
chatgpt“. Die erste Fassung liegt unverändert eine Ebene höher.

**Aufbau jedes Motivs:** KI-Szene aus Higgsfield (Handy mit leerem grünem Bildschirm vor einer Stadtvilla bzw. einem
Mehrfamilienhaus im Abendlicht, keine Personen, kein echtes Gebäude, Bild KI-erzeugt). In den Bildschirm sind mit
`quelle/compose.py` perspektivisch echte Ausschnitte aus dem heutigen Lauf in Claude mit dem DealPilot-Connector
gesetzt (`G:\Meine Ablage\DealPilot\Werbung\2026-12-12 Lindenallee-Claude-Lauf\lindenallee-claude-ergebnisse.mp4`,
Frames bei 0, 290, 370, 384, 392 und 400 s in `quelle/frames/`). Daneben schwebt je Motiv eine vergrößerte echte
Ansicht aus demselben Lauf (`quelle/callouts/`). Text, Logo und Handlung kommen aus `quelle/wb.html`, gerendert mit
`quelle/render.sh` (eigener Headless-Chrome).

**Zahlen, alle aus dem EINEN Lauf vom 12.12.2026 (Beispielobjekt Lindenallee 14, 32049 Herford, erfunden):**
Angebot 1.090.000 €, Score 18, Urteil Kritisch („Finger weg. Weitersuchen“), Ertragswert nach ImmoWertV 780.000 €,
Marktwert (Indikation) 725.000 €, 15 Dateien gelesen, 10 offene Risiken, Belastungen 63.400 € (Angebot Fassade und
Fenster), 4 Baulasten, Miete im Monat Ist 3.660 €, Soll 3.723 €, Zielbild 5.117 €. Keine Zahl aus dem alten Lauf
(910.000 €, Score 30) kommt in v2 vor. Auf den Bildschirmen stehen klein noch weitere Werte desselben Laufs.
Score 18 = Kritisch, rot, Stempel „Keine Freigabe“.

**Weggeschnitten:** jede Kopfzeile „DealPilot Staging“, die Bitten um die Aufteilung in Eigentumswohnungen und die
Antwort dazu, die Zeile mit dem Leitungsrecht (nennt ein echtes Versorgungsunternehmen). Anschriften Dritter stehen
im Lauf nur als Platzhalter [Anschrift 1], [Anschrift 2].

**Zwei Fassungen je Motiv:** `-wort.png` mit „Funktioniert mit Claude ChatGPT“ als Wortmarken in neutraler Schrift
(postbar), `-slot.png` mit markiertem Platz „PLATZ LOGOS Claude · ChatGPT“ (nur intern, nicht posten). Dazu eine
Probe mit dem Claude-Logo in `vorschau/logo-probe-NICHT-POSTEN-01-feed.png`, Gründe in `quelle/marken/README.md`.

Link-Ziel: `https://dealpilot.immo/claude-chatgpt.html` (Connector-Seite). Hashtags wie in der ersten Fassung vom
selben Tag (Grundlage `quickboarding-2026-10-27/hashtags.md`), keine neue Recherche.

## Text im Bild

```kunde bild
01 Feed: Frag Claude, ob sich das Haus lohnt.
In Claude und ChatGPT. DealPilot rechnet Score, Risiken und Wert.
Score 18, Kritisch. Stempel: Keine Freigabe
```

```kunde bild
02 Feed: 15 Unterlagen rein. Jedes Risiko raus.
DealPilot liest alles und nennt jeden Punkt mit Datei.
Unterlagen geprüft, 15 Dateien
```

```kunde bild
03 Feed: Was ist das Haus wirklich wert?
Ertragswert nach ImmoWertV. Gerechnet wie beim Sachverständigen.
Wertermittlung nach ImmoWertV
```

```kunde bild
04 Feed: Was gibt die Miete wirklich her?
Ist, Soll und Zielbild. Mit Kappungsgrenze, direkt im Chat.
Miete im Monat, Ist, Soll, Zielbild
```

```kunde bild
05 Feed: Vor der Besichtigung wissen, was du fragst.
Argumente für Besichtigung und Verhandlung, aus deinen Unterlagen.
Argumente aus den Unterlagen
```

```kunde bild
06 Feed: Ein Satz. Die ganze Prüfung.
Unterlagen hochladen, fragen. DealPilot liest, rechnet und bewertet.
Du, in Claude
```

```kunde bild
07 Feed: DealPilot. Jetzt in Claude und ChatGPT.
Deine Objekte, Kennzahlen und Wertermittlung im Chat.
1 Connector hinzufügen. 2 Zugriff erlauben. 3 Einfach fragen. Speichern und Kosten nur nach deinem Ja.
```

```kunde bild
08 Story: Frag Claude, ob sich das Haus lohnt.
Score 18, Kritisch. Stempel: Keine Freigabe
09 Story: Was ist das Haus wirklich wert?
10 LinkedIn: Frag deinen KI-Assistenten, ob sich das Haus lohnt.
DealPilot in Claude und ChatGPT. Score, Risiken und Wert im Chat.
```

```kunde bild
In jedem Bild: Funktioniert mit Claude ChatGPT. Jetzt verbinden auf dealpilot.immo
Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Werte, kein Gutachten. Bild KI-erzeugt. Claude und ChatGPT sind Marken ihrer Anbieter.
```

## Anzeigentext je Bild (Meta, Primärtext), utm_content = v2-bild-<nr>

```kunde anzeige
01: Frag Claude oder ChatGPT, ob sich das Haus lohnt. DealPilot antwortet im Chat mit Score, Risiken und Wert. Im Beispiel: Score 18, Kritisch, Keine Freigabe. Beispielobjekt, erfunden.
02: 15 Unterlagen hochladen, eine Frage stellen. DealPilot liest alles und nennt jedes Risiko mit Datei. Direkt in Claude oder ChatGPT.
03: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV mit Rechenweg, direkt im Chat. Im Beispiel 780.000 € bei einem Angebot von 1,09 Millionen. Indikative Wertermittlung, kein Gutachten.
04: Ist, Soll und Zielbild der Miete, mit Kappungsgrenze. Frag einfach im Chat, DealPilot rechnet.
05: Vor der Besichtigung wissen, was du fragst. DealPilot zieht die Argumente für Besichtigung und Verhandlung aus deinen Unterlagen.
06: Ein Satz reicht. Unterlagen hochladen, „Zeig mir alles“ schreiben. DealPilot liest, rechnet und bewertet.
07: DealPilot jetzt in Claude und ChatGPT. Connector hinzufügen, Zugriff erlauben, fragen. Speichern und Kosten nur nach deinem Ja.
08: Frag Claude, ob sich das Haus lohnt. Im Beispiel: Score 18, Kritisch, Keine Freigabe.
09: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV, direkt im Chat. Indikative Wertermittlung, kein Gutachten.
```

Überschrift der Anzeige für alle: „DealPilot in Claude und ChatGPT“. Handlung: „Mehr dazu“. Ziel-URL je Bild:
`https://dealpilot.immo/claude-chatgpt.html?utm_source=meta&utm_campaign=mcp-claude-chatgpt&utm_content=v2-bild-01` (… v2-bild-09).

## Instagram (Karussell 01, 02, 03, 04, 05, 06, 07 oder Einzelposts, Stories 08 und 09)

```kunde instagram
Frag Claude, ob sich das Haus lohnt.

DealPilot läuft direkt in Claude und ChatGPT. Du lädst die Unterlagen hoch, schreibst einen Satz, und DealPilot rechnet im Chat:

✈️ alle Unterlagen gelesen, jedes Risiko mit Datei
📊 Gesamtbewertung mit Score
🏠 Miete im Monat: Ist, Soll und Zielbild, mit Kappungsgrenze
🎯 Ertragswert nach ImmoWertV
📝 Argumente für Besichtigung und Verhandlung

Im Beispiel: Angebot 1,09 Millionen, Ertragswert 780.000 €. Score 18, Kritisch, Keine Freigabe.

Speichern oder Kosten nur nach deinem Ja.
Verbinden: Link in der Bio.

Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Wertermittlung, kein Gutachten. Bild KI-erzeugt. Claude und ChatGPT sind Marken ihrer Anbieter.

#immobilieninvestment #kapitalanlage #immobilienbewertung #mehrfamilienhaus #proptech #ki #dealpilot #claude
```

Bio-Link: `https://dealpilot.immo/claude-chatgpt.html?utm_source=instagram&utm_campaign=mcp-claude-chatgpt&utm_content=v2-karussell`
Stories 08 und 09 mit Link-Sticker, `utm_content=v2-story-08` bzw. `v2-story-09`. In Instagram „KI-Info“ setzen.

## TikTok (Fotomodus mit 08, 09 und den Feedbildern)

```kunde tiktok
Frag Claude, ob sich das Haus lohnt. DealPilot liest deine Unterlagen und rechnet Score, Risiken und Wert im Chat. Beispielobjekt, erfunden. Bild KI-erzeugt. Link im Profil. #immobilien #kapitalanlage #immobilieninvestment #dealpilot #ki
```

## YouTube Shorts (Hochformat 08 und 09 als Standbild-Short, Marcel legt Musik darunter)

```kunde shorts
DealPilot in Claude und ChatGPT: Lohnt sich das Haus?

Unterlagen hochladen, im Chat fragen: Risiken mit Datei, Score, Miete mit Ist, Soll und Zielbild, Ertragswert nach ImmoWertV.

Im Beispiel: Angebot 1,09 Millionen, Ertragswert 780.000 €. Score 18, Kritisch, Keine Freigabe.

Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Wertermittlung, kein Gutachten. Bild KI-erzeugt. Claude und ChatGPT sind Marken ihrer Anbieter.
https://dealpilot.immo/claude-chatgpt.html?utm_source=youtube&utm_campaign=mcp-claude-chatgpt&utm_content=v2-shorts

#immobilien #kapitalanlage #dealpilot
```

## LinkedIn (Marcels Profil, Ich-Form, Bild 10)

```kunde linkedin
Ich frage Claude inzwischen, ob sich ein Haus lohnt. Und die Antwort rechnet DealPilot.

Ein Beispielobjekt, 15 Unterlagen hochgeladen, ein Satz im Chat. Zurück kommen:

▸ jedes Risiko aus den Unterlagen, mit Datei
▸ eine Gesamtbewertung mit Score
▸ die Miete mit Ist, Soll und Zielbild
▸ der Ertragswert nach ImmoWertV
▸ die Argumente für Besichtigung und Verhandlung

Angebot 1,09 Millionen, Ertragswert 780.000 €. Score 18, Kritisch, Keine Freigabe.

DealPilot funktioniert in Claude und ChatGPT. Was speichert oder Kontingent kostet, passiert erst nach deinem Ja.

Wie du DealPilot verbindest, steht im ersten Kommentar.

Beispielobjekt, erfunden. Indikative Wertermittlung, kein Gutachten. Bild KI-erzeugt.

#immobilieninvestment #proptech #kuenstlicheintelligenz #immobilienbewertung
```

```kunde linkedin
Erster Kommentar: In drei Schritten verbunden, alle Funktionen und ein Beispielbericht: https://dealpilot.immo/claude-chatgpt.html?utm_source=linkedin&utm_campaign=mcp-claude-chatgpt&utm_content=v2-marcel
```

LinkedIn-Unternehmensseite: Marcels Beitrag teilen, Kommentar mit `utm_content=v2-firma`.

## Alt-Texte

```kunde alt
01: Nachtaufnahme einer Gründerzeit-Stadtvilla mit warm beleuchteten Fenstern, davor ein Smartphone mit einem Chat in Claude und DealPilot-Ansichten. Überschrift: Frag Claude, ob sich das Haus lohnt. Daneben vergrößert das Urteil von DealPilot: Score 18, Kritisch, Finger weg, weitersuchen, roter Stempel Keine Freigabe.
02: Smartphone vor einer hell beleuchteten Stadtvilla am Abend. Überschrift: 15 Unterlagen rein, jedes Risiko raus. Vergrößert die Kacheln aus Unterlagen geprüft: 10 offene Risiken, Belastungen 63.400 Euro, Eigentum ungeteilt, 4 Baulasten.
03: Smartphone vor einer Gründerzeit-Stadtvilla am Abend. Überschrift: Was ist das Haus wirklich wert? Vergrößert die Wertermittlung nach ImmoWertV: Ertragswert 780.000 Euro, Marktwert als Indikation 725.000 Euro.
04: Smartphone vor einer Stadtvilla am Abend. Überschrift: Was gibt die Miete wirklich her? Vergrößert die Miete im Monat: Ist 3.660 Euro, Soll 3.723 Euro, Zielbild 5.117 Euro.
05: Smartphone vor einer Gründerzeit-Stadtvilla am Abend. Überschrift: Vor der Besichtigung wissen, was du fragst. Vergrößert die Argumente für Besichtigung und Verhandlung aus den Unterlagen.
06: Smartphone vor einer Stadtvilla am Abend. Überschrift: Ein Satz, die ganze Prüfung. Vergrößert die Nachricht im Chat: Fertig, alle 15 Unterlagen sind hochgeladen. Zeig mir alles.
07: Smartphone vor einer Stadtvilla am Abend. Überschrift: DealPilot, jetzt in Claude und ChatGPT. Daneben drei Schritte: Connector hinzufügen, Zugriff erlauben, einfach fragen.
08: Hochformat. Smartphone mit Chat vor einer Stadtvilla bei Nacht. Überschrift: Frag Claude, ob sich das Haus lohnt. Urteil von DealPilot: Score 18, Kritisch, roter Stempel Keine Freigabe.
09: Hochformat. Smartphone mit Chat vor einer Stadtvilla bei Nacht. Überschrift: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV 780.000 Euro.
10: Querformat. Links die Überschrift Frag deinen KI-Assistenten, ob sich das Haus lohnt, rechts ein Smartphone mit Chat vor einer Stadtvilla und das Urteil Score 18, Kritisch, Stempel Keine Freigabe.
```
