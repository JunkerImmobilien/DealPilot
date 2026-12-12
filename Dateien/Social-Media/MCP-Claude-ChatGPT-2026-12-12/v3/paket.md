# Paket v3 · DealPilot in Claude und ChatGPT · 12.12.2026

Rückmeldung Marcel zu v2: „bei der werbung wäre es besser wenn wir häuser nehmen also mfh und es ist tag und nicht
abend. etwas freundlicher und logos kannst du drauf setzen.“ Dazu am 12.12.: kein Text „Bild KI-erzeugt“ im Bild und in
der Caption, die Markierung erfolgt beim Hochladen in der Plattform. v1 und v2 liegen unverändert eine Ebene höher.

**Aufbau jedes Motivs:** KI-Szene aus Higgsfield (gpt_image_2_6): Handy mit leerem magentafarbenem Bildschirm vor
einem Mehrfamilienhaus bei Tag, Vormittags- oder Mittagslicht, blauer Himmel, Grün, keine Personen, kein echtes
Gebäude, keine Schilder, keine Hausnummern. Vier Häuser: Gründerzeit-MFH creme (s0, s4, s6), moderner Neubau
weiß und Holz (s1, s5, s7 Reserve), Klinker-MFH (s2), saniertes 60er-Jahre-MFH gelb (s3). In den Bildschirm setzt
`quelle/compose.py` perspektivisch echte Ausschnitte aus dem Lauf in Claude vom 12.12.2026 (dieselben Frames wie v2,
`quelle/frames/`). Magenta statt Grün, weil Bäume und Rasen bei Tag grün sind und sonst mit ausgestanzt würden.
Text, Logos und Handlung kommen aus `quelle/wb.html`, gerendert mit `quelle/render.sh` (eigener Headless-Chrome,
eigenes Profil, nicht Marcels Chrome).

**Gestaltung:** helle Flächen (Creme `#FDFCFA` oben und im Fuß, Karten `#FBF6E9` mit Goldrand), Überschrift Obsidian
mit Goldakzent, DealPilot-Logo gerahmt aus `design/logo/neu/dealpilot-logo-rahmen.svg`. Dunkel ist nur noch die
kleine Plakette „Funktioniert mit“, weil beide Original-Logos für dunklen Grund gemacht sind.

**Logos Claude und ChatGPT (Marcels Entscheidung 12.12.2026):**
- Claude: `quelle/marken/Claude logo - Ivory.svg`, aus dem Pressepaket von Anthropic (wie v2, gleiche Datei, MD5 0477fe4a…).
- ChatGPT: `quelle/marken/OAI_OpenAI-Blossom_White.svg`, aus `openai-logos.zip` von openai.com/brand. Genau die Datei
  aus dem Video-Paket vom 10.12.2026 (`wissen/2026-12-10.md` Z. 818, Original in
  `G:\Meine Ablage\DealPilot\Werbung\2026-12-10 Auto-Makler-Bank\arbeit\logos\`, MD5 3ade2774…, gleich mit der Kopie
  im Werbefilm v3). OpenAI bietet kein eigenes ChatGPT-Logo zum Herunterladen, darum Blossom plus „ChatGPT“ als Text.
- Unverändert, nur proportional skaliert. Nur in der Plakette „Funktioniert mit“, mit Trennlinie und Abstand.
  Größen im Feed: DealPilot-Logo 62 px hoch und 197 px breit, Claude-Logo 25 px hoch (rund 115 px breit),
  Blossom sichtbar rund 24 px. Story gleich, LinkedIn DealPilot 46 px, Claude 20 px.
- In jedem Bild klein: „Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.“

**Zahlen, alle aus dem EINEN Lauf vom 12.12.2026 (Beispielobjekt Lindenallee 14, 32049 Herford, erfunden), wie v2:**
Angebot 1.090.000 €, Score 18, Urteil Kritisch („Finger weg. Weitersuchen“), Ertragswert nach ImmoWertV 780.000 €,
Marktwert (Indikation) 725.000 €, 15 Dateien gelesen, 10 offene Risiken, Belastungen 63.400 €, 4 Baulasten, Miete im
Monat Ist 3.660 €, Soll 3.723 €, Zielbild 5.117 €. Score 18 = Kritisch, rot, Stempel „Keine Freigabe“.

**Weggeschnitten wie in v2:** jede Kopfzeile „DealPilot Staging“, die Aufteilung in Eigentumswohnungen, die Zeile mit
dem Leitungsrecht (echtes Versorgungsunternehmen).

Link-Ziel: `https://dealpilot.immo/claude-chatgpt.html` (Connector-Seite). Hashtags wie v2.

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
In jedem Bild: Funktioniert mit [Claude-Logo] [OpenAI-Zeichen] ChatGPT. Jetzt verbinden auf dealpilot.immo
Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Werte, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.
```

## Anzeigentext je Bild (Meta, Primärtext), utm_content = v3-bild-<nr>

```kunde anzeige
01: Frag Claude oder ChatGPT, ob sich das Haus lohnt. DealPilot antwortet im Chat mit Score, Risiken und Wert. Im Beispiel: Score 18, Kritisch, Keine Freigabe. Beispielobjekt, erfunden.
02: 15 Unterlagen hochladen, eine Frage stellen. DealPilot liest alles und nennt jedes Risiko mit Datei. Die Unterlagen liegen gesichert auf dem DealPilot-Server, persönliche Daten werden geschwärzt, bevor die KI sie liest.
03: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV mit Rechenweg, direkt im Chat. Im Beispiel 780.000 € bei einem Angebot von 1,09 Millionen. Indikative Wertermittlung, kein Gutachten.
04: Ist, Soll und Zielbild der Miete, mit Kappungsgrenze. Frag einfach im Chat, DealPilot rechnet.
05: Vor der Besichtigung wissen, was du fragst. DealPilot zieht die Argumente für Besichtigung und Verhandlung aus deinen Unterlagen.
06: Ein Satz reicht. Unterlagen hochladen, „Zeig mir alles“ schreiben. DealPilot liest, rechnet und bewertet. Namen und Bankdaten werden vorher automatisch geschwärzt.
07: DealPilot jetzt in Claude und ChatGPT. Connector hinzufügen, Zugriff erlauben, fragen. Speichern und Kosten nur nach deinem Ja.
08: Frag Claude, ob sich das Haus lohnt. Im Beispiel: Score 18, Kritisch, Keine Freigabe.
09: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV, direkt im Chat. Indikative Wertermittlung, kein Gutachten.
```

Überschrift der Anzeige für alle: „DealPilot in Claude und ChatGPT“. Handlung: „Mehr dazu“. Ziel-URL je Bild:
`https://dealpilot.immo/claude-chatgpt.html?utm_source=meta&utm_campaign=mcp-claude-chatgpt&utm_content=v3-bild-01` (… v3-bild-09).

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

🔒 Die Unterlagen gehen gesichert auf den DealPilot-Server. Persönliche Daten wie Namen, Geburtsdaten und Bankdaten werden automatisch geschwärzt, bevor die KI den Text liest.
Speichern oder Kosten nur nach deinem Ja.
Verbinden: Link in der Bio.

Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Wertermittlung, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.

#immobilieninvestment #kapitalanlage #immobilienbewertung #mehrfamilienhaus #proptech #ki #dealpilot #claude
```

Bio-Link: `https://dealpilot.immo/claude-chatgpt.html?utm_source=instagram&utm_campaign=mcp-claude-chatgpt&utm_content=v3-karussell`
Stories 08 und 09 mit Link-Sticker, `utm_content=v3-story-08` bzw. `v3-story-09`. Beim Hochladen „KI-Info“ setzen.

## TikTok (Fotomodus mit 08, 09 und den Feedbildern)

```kunde tiktok
Frag Claude, ob sich das Haus lohnt. DealPilot liest deine Unterlagen und rechnet Score, Risiken und Wert im Chat. Unterlagen gesichert, persönliche Daten geschwärzt. Beispielobjekt, erfunden. Link im Profil. #immobilien #kapitalanlage #immobilieninvestment #dealpilot #ki
```

Beim Hochladen „KI-generiert“ einschalten.

## YouTube Shorts (Hochformat 08 und 09 als Standbild-Short, Marcel legt Musik darunter)

```kunde shorts
DealPilot in Claude und ChatGPT: Lohnt sich das Haus?

Unterlagen hochladen, im Chat fragen: Risiken mit Datei, Score, Miete mit Ist, Soll und Zielbild, Ertragswert nach ImmoWertV.

Die Unterlagen gehen gesichert auf den DealPilot-Server. Persönliche Daten wie Namen, Geburtsdaten und Bankdaten werden automatisch geschwärzt, bevor die KI den Text liest.

Im Beispiel: Angebot 1,09 Millionen, Ertragswert 780.000 €. Score 18, Kritisch, Keine Freigabe.

Beispielobjekt, erfunden. Echter Chat in Claude mit DealPilot. Indikative Wertermittlung, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.
https://dealpilot.immo/claude-chatgpt.html?utm_source=youtube&utm_campaign=mcp-claude-chatgpt&utm_content=v3-shorts

#immobilien #kapitalanlage #dealpilot
```

Beim Hochladen „veränderte oder synthetische Inhalte“ auf Ja.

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

DealPilot funktioniert in Claude und ChatGPT. Was speichert oder Kontingent kostet, passiert erst nach deinem Ja. Die Unterlagen gehen gesichert auf den DealPilot-Server. Persönliche Daten wie Namen, Geburtsdaten und Bankdaten werden automatisch geschwärzt, bevor die KI den Text liest.

Wie du DealPilot verbindest, steht im ersten Kommentar.

Beispielobjekt, erfunden. Indikative Wertermittlung, kein Gutachten. Claude und ChatGPT sind Marken ihrer Anbieter. Keine Partnerschaft.

#immobilieninvestment #proptech #kuenstlicheintelligenz #immobilienbewertung
```

```kunde linkedin
Erster Kommentar: In drei Schritten verbunden, alle Funktionen und ein Beispielbericht: https://dealpilot.immo/claude-chatgpt.html?utm_source=linkedin&utm_campaign=mcp-claude-chatgpt&utm_content=v3-marcel
```

LinkedIn-Unternehmensseite: Marcels Beitrag teilen, Kommentar mit `utm_content=v3-firma`.

## Alt-Texte

```kunde alt
01: Helles Gründerzeit-Mehrfamilienhaus mit Blumenbalkonen an einem sonnigen Vormittag, davor ein Smartphone mit einem Chat in Claude und DealPilot-Ansichten. Überschrift: Frag Claude, ob sich das Haus lohnt. Daneben vergrößert das Urteil von DealPilot: Score 18, Kritisch, Finger weg, weitersuchen, roter Stempel Keine Freigabe. Unten: Funktioniert mit Claude und ChatGPT.
02: Moderner Wohnungsbau mit Holzfassade und Balkonen bei Sonne, davor ein Smartphone mit Chat. Überschrift: 15 Unterlagen rein, jedes Risiko raus. Vergrößert die Kacheln aus Unterlagen geprüft: 10 offene Risiken, Belastungen 63.400 Euro, Eigentum ungeteilt, 4 Baulasten.
03: Saniertes gelbes Mehrfamilienhaus mit grünem Hof bei Sonne, davor ein Smartphone mit Chat. Überschrift: Was ist das Haus wirklich wert? Vergrößert die Wertermittlung nach ImmoWertV: Ertragswert 780.000 Euro, Marktwert als Indikation 725.000 Euro.
04: Klinker-Mehrfamilienhaus mit Balkonen und blühenden Sträuchern bei Sonne, davor ein Smartphone mit Chat. Überschrift: Was gibt die Miete wirklich her? Vergrößert die Miete im Monat: Ist 3.660 Euro, Soll 3.723 Euro, Zielbild 5.117 Euro.
05: Helles Gründerzeit-Mehrfamilienhaus bei Sonne, davor ein Smartphone mit Chat. Überschrift: Vor der Besichtigung wissen, was du fragst. Vergrößert die Argumente für Besichtigung und Verhandlung aus den Unterlagen.
06: Klinker-Mehrfamilienhaus mit blühendem Flieder bei Sonne, davor ein Smartphone mit Chat. Überschrift: Ein Satz, die ganze Prüfung. Vergrößert die Nachricht im Chat: Fertig, alle 15 Unterlagen sind hochgeladen. Zeig mir alles.
07: Moderner Wohnungsbau mit Holzfassade bei Sonne, davor ein Smartphone mit Chat. Überschrift: DealPilot, jetzt in Claude und ChatGPT. Daneben drei Schritte: Connector hinzufügen, Zugriff erlauben, einfach fragen.
08: Hochformat. Smartphone mit Chat vor einem hellen Gründerzeit-Mehrfamilienhaus bei Sonne. Überschrift: Frag Claude, ob sich das Haus lohnt. Urteil von DealPilot: Score 18, Kritisch, roter Stempel Keine Freigabe.
09: Hochformat. Smartphone mit Chat vor einem modernen Wohnungsbau bei Sonne. Überschrift: Was ist das Haus wirklich wert? Ertragswert nach ImmoWertV 780.000 Euro.
10: Querformat. Links auf hellem Grund die Überschrift Frag deinen KI-Assistenten, ob sich das Haus lohnt, rechts ein Smartphone mit Chat vor einem Mehrfamilienhaus bei Sonne und das Urteil Score 18, Kritisch, Stempel Keine Freigabe.
```
