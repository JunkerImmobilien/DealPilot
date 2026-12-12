# FREIGABE · Werbung v5 · Immobilie · 12.12.2026

**Status:** wartet auf Marcels Freigabe. Nichts ist veröffentlicht, nichts committet.

**Was anders ist als v4 (Marcels Rückmeldung):**
- Ein Ablauf statt Einzelthemen: Hochladen, Auswerten, Beide Scores als ruhige Leiste in jedem Motiv.
- Investment-Score und Finanzierungs-Score nebeneinander, mit Kategorien, in 02 und 05 mit jeder Teilbewertung.
- Pflichtzeile groß in jedem Motiv: „DealPilot jetzt mit ChatGPT und Claude verbinden.“ mit beiden Logos.
- Bilder: gewöhnliche Mehrfamilienhäuser der 80er und 90er, bewölkt, Augenhöhe, Stellplätze, Straßenbaum, keine Blumen, kein Bokeh.
- Sechs Motive statt 27, viel Weißraum, keine Callouts.

**Prüfskript:** 0 ROT, 4 GELB (dreimal „kein Gutachten“ im Kleingedruckten, gewollt, einmal diese Datei ohne kunde-Block) (`node .claude/skills/freigabe-pruefung/pruefe-text.mjs Dateien/Social-Media/Werbung-v5-Immobilie-2026-12-12`).

**Bildherkunft:**
- Im Repo gibt es kein eigenes echtes Außenfoto eines Mehrfamilienhauses, das passt. `Dateien/Demos/landing-claude-seite-2026-12-10/objektfotos/0-haus.jpg` ist laut wissen/2026-12-10.md selbst ein bearbeitetes Landingbild (nicht eigener Bestand), das Anmeldebild ist ein Neubau in Hochglanz. Keine Stockfotos.
- Alle sechs Fotos sind daher KI-erzeugt (Higgsfield). Zwei Proben verglichen: gpt_image_2_6 (high, 2k) und nano_banana_3 (2k). Nano Banana 3 wirkt natürlicher (Fassadenflecken, Gehweg, Laternen), damit die übrigen vier erzeugt. Eingangsbereiche vergrößert geprüft: keine lesbare Hausnummer, kein Schild, kein Kennzeichen, keine Person, keine Autos.
- Ablage: `quelle/ki/probe-gpt.png`, `probe-nb3.png`, `mfh-1..4.png`, verwendet als `foto-a..f.jpg`.

**Kosten Higgsfield:**
- Eigene Aufträge: 1× gpt_image_2_6 (2 Credits) und 5× nano_banana_3 (je 0,75 Credits), zusammen **5,75 Credits**.
- Kontostand vor v5 (Ende v4) 958,43, jetzt 940,68. Die Differenz von 17,75 enthält also auch Aufträge anderer Sitzungen am selben Konto.

**KI-Kennzeichnung:**
- Die Fotos sind KI-erzeugt. Im Motiv steht bewusst kein Hinweis „Bild KI-erzeugt“, so hat Marcel es entschieden.
- Beim Posten in der Plattform kennzeichnen: LinkedIn Hinweis bzw. C2PA-Label, Instagram/Facebook „KI-Info“, TikTok „KI-generierte Inhalte“, YouTube „veränderte oder synthetische Inhalte“.

**Score-Kette einzeln geprüft (jedes PNG geöffnet):**
- Gesamturteil 77 Gut, grüner Stempel „Freigabe mit Hinweisen“.
- Investment-Score 74 Gut (grün). Finanzierungs-Score 85 Sehr gut (grün).
- Kategorien: Objektrendite 88 Sehr gut, Risiko & Zustand 82 Gut, Lage & Markt 72 Gut, Potenzial & Preis 55 Solide (gold), Kapitaldienst & Beleihung 91 Sehr gut, Cashflow & EK-Rendite 76 Gut.
- Die Handy-Ansicht in 06 ist die echte App-Ansicht mit derselben Ausgabe (zeigt zusätzlich „Halten und optimieren“, das Objekt ist im Bestand).

**Regeln geprüft:** keine Preise, keine Datenquellen, keine Banknamen, kein Wettbewerber, kein Gedankenstrich und kein Semikolon im Kundentext, Du-Form, Kleingedrucktes in jedem Motiv, „Mehrfamilienhaus“ und „Immobilie“ als Oberbegriff.

## Motive

| Nr | Format | Datei | Überschrift | Foto |
|---|---|---|---|---|
| 01 | LinkedIn | 01-zwei-scores-linkedin.png | Unterlagen hochladen. Zwei Scores zurück. | foto-b (80er, braune Fenster, Carport) |
| 02 | LinkedIn | 02-jede-bewertung-linkedin.png | Investment und Finanzierung. Jede Bewertung offen. | foto-d (Doppelblock, gelber Putz) |
| 03 | LinkedIn | 03-chat-linkedin.png | Deine Unterlagen. Dein Chat. Zwei Scores. | foto-c (90er, Glasbrüstung) |
| 04 | Feed + Story | 04-vor-dem-kauf-feed.png, 04-vor-dem-kauf-story.png | Vor dem Kauf. Zwei klare Scores. | foto-a (Probe Nano Banana 3) |
| 05 | Feed | 05-teilbewertungen-feed.png | Zwei Scores. Jede Teilbewertung sichtbar. | foto-e (Garagen) |
| 06 | Feed | 06-handy-feed.png | Die ganze Auswertung auf deinem Handy. | foto-f (Probe GPT Image) |

## Offene Punkte für Marcel

1. Fotos sind KI-erzeugt, weil kein eigenes Außenfoto im Bestand liegt. Hast du ein eigenes Foto eines Objekts ohne Hausnummer und Kennzeichen, tausche ich es ein (Werkbank `quelle/wb5.html`, Fotos `quelle/ki/foto-*.jpg`).
2. Beispielobjekt ist ein Demo-Objekt im Bestand (App-Empfehlung „Halten und optimieren“, sichtbar in der Handy-Ansicht von 06). Die Scores sind für Ankauf und Bestand gleich gerechnet.
3. Story: oben und unten bleibt Platz für die Bedienleisten von Instagram.
