# FREIGABE · Werbung v7 · Immobilie · Handy · 12.12.2026

**Status:** wartet auf Marcels Freigabe. Nichts ist veröffentlicht, nichts committet.

**Grundlage:** v6 Motiv 06 (Haus oben, Handy, Positionierung unverändert). Alle anderen Motive sind raus.

**Neu gegenüber v6:**
- Vier Schritte: Registrieren, Verbinden, Unterlagen hochladen, Volle Bewertung bekommen. Titel 28 px, Text 20 px, goldene Ziffern. „ab Paket Investor und im Test“ ist aus dem Schritt gestrichen.
- Unten groß: „Jetzt testen auf www.dealpilot.immo“.
- Im Kleingedruckten: „Verbindung mit ChatGPT und Claude ab Paket Investor, auch in der Testphase.“
- Sechs Fassungen mit verschiedenen Fotos, Überschriften und echten Ansichten, Handy abwechselnd rechts und links. Fassung 01 auch als Story.
- Quick-Check als fünfter Schritt weggelassen (keine echte Quick-Check-Ansicht im Bestand, Leiste würde zu eng).

**Prüfskript (nach Nachtrag Foto):** 0 ROT, 13 GELB: die bekannten 9 (kein Gutachten, Steuerthema, Datei ohne kunde-Block) plus vier Beträge im Nachtrag unten, das sind die Beispielwerte aus der echten Ausgabe, im Bild als „Beispielobjekt“ gekennzeichnet. Vorher: 0 ROT, 7 GELB (dreimal „kein Gutachten“, dreimal Steuerthema zu Fassung 05, dort steht „Allgemeine Information, keine Steuerberatung.“ im Bild, einmal diese Datei ohne kunde-Block).

**Bildherkunft:** die sechs KI-Fotos aus v5 (Higgsfield, Nano Banana 3 bzw. eine GPT-Image-Probe). Keine neuen Bilder, keine Credits in v7.

**KI-Kennzeichnung:** im Motiv bewusst kein Hinweis. Beim Posten in der Plattform kennzeichnen: Instagram/Facebook „KI-Info“, LinkedIn Hinweis bzw. C2PA-Label, TikTok „KI-generierte Inhalte“, YouTube „veränderte oder synthetische Inhalte“.

**Score-Kette auf den Handys (echte Ansichten):** 01 Gesamt 77 Gut, Investment 74 Gut, Finanzierung 85 Sehr gut. 02 Gesamt 72 Gut, Investment 68 Solide (gold), Finanzierung 83 Gut, Empfehlung „Verhandeln“. 03 72 Gut, 68 Solide, 83 Gut. 04 75 Gut, 75 Gut, 77 Gut. Alles grün bzw. Solide gold, wie die App es zeigt.

**Handy-Eindruck (alle PNG auf 50 % angesehen):** Logo, Überschrift, alle vier Schritte, Pflichtzeile und „Jetzt testen auf www.dealpilot.immo“ sind gut lesbar. Auf dem Handy-Bildschirm sind Score-Ringe und Überschriften lesbar, Kleintext der Ansicht nur als Eindruck. Kleingedrucktes ist klein.

## Nachtrag 12.12.: Objektfoto im Handy

Marcel: auf dem Handy soll das Haus aus dem Hintergrund erscheinen, wie im echten Marktbericht.

**Gemessen (Staging, nur lesend, Code und Ausgabe):**
- Marktbericht `marktbericht_anzeigen` (Ansicht `ui/marktbericht.html`): Deckblatt mit schwarzem Kopf (DealPilot, „Marktbericht“, Ort), darunter das Titelbild des Objekts. Auf dem Handy über die volle Breite, mindestens 170 px hoch, `object-fit: cover`, ohne Beschriftung, Alt-Text „Objektfoto“. Das Foto kommt als `_meta['dealpilot/foto']` (Titelbild des Objekts). Ohne Foto steht dort „Kein Titelbild am Objekt“.
- Steckbrief (`ui/auswertung.html`, `heroKopf`): Bildfeld oben in der dunklen Kopfkarte, auf dem Handy volle Breite, mindestens 170 px, Rundung der Karte 16 px. Der Server schickt das Foto mit (`MIT_ANSICHT`).
- Cockpit: die Ansicht hat zwar einen Fotoplatz (112 × 84, auf dem Handy volle Breite), aber `objekt_cockpit` schickt heute **kein** Foto mit. Damit das Motiv nichts zeigt, was es in Claude nicht gibt, bleibt 04 **ohne** Foto.

**Umgesetzt:**
- 06: die Ansicht ist jetzt die echte Marktbericht-Ansicht (statt der Auswertungs-Ansicht mit „MW“) mit Foto a im Deckblatt. Zahlen unverändert aus der echten Ausgabe von `marktbericht_anzeigen` (Bericht Stufe 3, 27.10.2026): Ertragswert 499.000 €, Sachwert 535.172 €, Kaufpreis 395.000 €, Bodenrichtwert 250 €/m². Anschrift und Ort durch „Beispielobjekt“ ersetzt, Lagenamen, Vergleichsangebote und Freitexte entfernt (liegen unterhalb des sichtbaren Teils).
- 03: Foto c im Bildfeld des Steckbriefs.
- Gerendert mit `quelle/ansicht7.py` (gibt das Foto als `_meta['dealpilot/foto']` mit, wie der Server). Für das Rendern reicht `ansicht7.py` die Metadaten auch im Vorschau-Zweig der Marktbericht-Ansicht weiter, im Claude-Zweig tut die Ansicht das selbst.
- Neue Dateien: `quelle/ansicht7.py`, `quelle/daten/mk-marktbericht.py`, `quelle/daten/marktbericht-anzeigen.json`, `quelle/ansichten/marktbericht-foto.png/.html`, `quelle/ansichten/steckbrief-foto.png/.html`. Geändert: `quelle/wb7.html` (V[3], V[6]), `03-steckbrief-handy-feed.png`, `06-wert-handy-feed.png`. Keine Credits.
- Beide Bilder voll und auf 50 % angesehen: Haus im Handy klar als dasselbe Haus erkennbar, Kennzahlen-Kacheln lesbar.

## Fassungen

| Nr | Datei | Überschrift | Handy | Ansicht |
|---|---|---|---|---|
| 01 | 01-auswertung-handy-feed.png, 01-auswertung-handy-story.png | Die ganze Auswertung auf deinem Handy. | rechts | Score-Auswertung Bestand |
| 02 | 02-zwei-scores-handy-feed.png | Zwei Scores. In deiner Tasche. | links | Score-Auswertung Ankauf |
| 03 | 03-steckbrief-handy-feed.png | Jedes Objekt. Ein Steckbrief. | rechts | Objektsteckbrief, mit Foto c im Bildfeld |
| 04 | 04-bestand-handy-feed.png | Dein Bestand. Immer im Blick. | links | Objekt-Cockpit |
| 05 | 05-steuer-handy-feed.png | Deine Steuer. Jahr für Jahr. | rechts | Steuerverlauf (Zusatz „Allgemeine Information, keine Steuerberatung.“) |
| 06 | 06-wert-handy-feed.png | Was ist sie wert? Klar gerechnet. | links | Marktbericht Stufe 3 in der echten Ansicht `marktbericht_anzeigen`, mit Foto a im Deckblatt |

## Offene Punkte für Marcel

1. Eine Ansicht „Unterlagen einlesen“ oder „Quick-Check“ gibt es im Bestand nicht als echte Ausgabe. Soll eine dazukommen, müsste ich sie auf Staging lesend erzeugen (Quick-Check mit einem Beispiel-Exposé).
2. Story gibt es nur für 01. Weitere auf Zuruf, das Layout ist fertig (`wb7.html?i=<nr>&f=story`).
