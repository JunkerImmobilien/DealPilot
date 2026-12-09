# Freigabe · Runde 3b: neue Deal-Check-Karte, richtiger Stempel, „DealPilot meets Claude“

**Stand 05.12.2026, Marcels Wünsche umgesetzt:**
- **A-Reels** (`A-reel-abend.mp4`, `A-reel-tageslicht.mp4`): beide jetzt mit dem helleren Hausfoto aus A1-abend-feed
  (efh-1) als durchgehendem Hauptbild, heller als vorher (Deckung 0,85 statt 0,62, kein Bildwechsel mehr). Einblendungen
  auf dunkler Fläche. Kontrast gemessen, kleinster Wert 4,95. Score-Kette: 66, Gold, Solide, „Prüfen und verhandeln“ in Gold.
- **C-Reel:** unter „Die Plattform für Immobilieninvestoren“ jetzt ein Mehrfamilienhaus der 1990er im Hintergrund
  (Klinker, Giebel, Balkone): `anlage-10` aus `frontend/landing/assets/img/anlage-bg/` auf origin/main, laut Kontaktübersicht
  „KI mfh-2“, also ein KI-Bild und kein Foto eines echten Hauses. Gedämpft, Text 6,4 und besser. **Keine Credits.**
  Nicht genommen: anlage-11 (KI-bearbeitetes echtes Foto) und anlage-14 (Foto).
- **„DealPilot × Claude“ als echter Film:** Vorlage und Schnitt stehen (Aufbau und Tempo wie das ViVi-Reel: Logo-Zeile,
  Kick, Überschrift mit Gold, gesprochener Satz in Claude, darunter die echte Aufnahme, Schluss mit Link). Logo-Zeile
  „DealPilot-Logo × Claude“: **„Claude“ nur als Wort in unserer Schrift, kein Claude- oder Anthropic-Logo** (die Markenrechte
  liegen bei Anthropic, ein fremdes Logo in Werbung bräuchte deren Zustimmung). **Die Aufnahmen fehlen noch:** ich konnte
  Marcels Chrome aus dieser Sitzung nicht bedienen. `D-film-PROBESCHNITT-platzhalter.mp4` zeigt nur den Schnitt mit
  Platzhaltern, **nicht posten.** Fehlende Szenen: Steckbrief, Quick-Check, Bewertung, Jahresabschluss (Drehbuch Szene 2, 3, 9, 10).

**Zweite Fassung von C und A (nach Marcels Rückmeldung):** Die erste 3b-Fassung von C und A war aus
`dealcheck-einbettung.html` aufgenommen. Dort liegt das Hausbild IN der Karte, das ist als falsch erklärt.
**Die erste 3b-Fassung ist ersetzt (gleiche Dateinamen, alte Dateien gibt es nicht mehr), nicht verwenden, falls du sie
schon heruntergeladen hast.** Neu: Karte von der Startseite (`#dealcheck`) bzw. `haus-check.html` aufgenommen, das Hausbild
liegt im Bildaufbau HINTER der Karte (Motive der Landing, gedämpft wie dort), Kontrast aller Texte gemessen.

Übersicht zum Durchklicken: `index.html` (alle Bilder, Reels, Texte mit Kopierknopf).
Entwürfe zur Auswahl. **Nichts ist veröffentlicht oder eingeplant.** Die alten Ordner der Runden 1 bis 3 sind unverändert.

Prüfskript (`pruefe-text.mjs`, jetzt mit Score-Kette): **0 ROT**, GELB nur Beispielbeträge und Bereichsnamen (begründet unten).
Kosten: **keine.** Higgsfield nicht genutzt (0 Credits), alles aus Aufnahmen der Prod-Karten und eigenem Satz.
Keine Produktpreise von DealPilot in Bild, Text oder Reel (der Kaufkasten des Haus-Checks ist in der Aufnahme ausgeblendet).

## Entscheidungen Marcel 09.12.2026 (umgesetzt)

- **1 Beispiel:** gewechselt auf 96.000 € / 520 € / 75 m² / Baujahr 1975 (ETW, „Zum Vermieten“, 44137). Nur das Reel ist neu:
  `Dateien/Social-Media/2026-12-09-dealcheck-reel/C-reel-deal-check.mp4` (30 s, 1080x1920), Kopie auf G als
  `C-reel-deal-check-v2.mp4`. **Heute neu gemessen (Prod, Startseite, eigener Headless-Chrome, nichts gespeichert): 63,
  Solide, Ring Gold, Stempel „Prüfen und verhandeln“ (Gold), +7 € Cashflow, DSCR 1,02, Bruttorendite 6,5 %**, Zins 10 J
  4,45 % (Stand 08.12.). Die 62 / +2 € / 1,01 vom 05.12. sind damit überholt (Zins seitdem von 4,52 auf 4,45 % gefallen).
  Die Karussellbilder c1 bis c4 und das alte C-Reel hier im Ordner zeigen weiter 81 / Gut mit 180.000 € und sind nicht neu gebaut.
- **Nachtrag 09.12.:** Reel mit Sprecher in deiner Klonstimme (Higgsfield, 20 Takes, 4,65 Credits, Kontostand 945,66 auf 941,01) und eingebrannten Untertiteln, SRT dabei. Keine Musik.
- **3 Plattformen:** Instagram, TikTok, YouTube Shorts, LinkedIn Unternehmensseite. **LinkedIn Profil Marcel entfällt.**
- **4 LinkedIn-Ich-Sätze:** entfallen mit dem Profil.
- **7 KI-Kennzeichnung:** beim Posten „KI-generiert“ setzen (Hausbilder hinter der Karte, jetzt auch die Klonstimme), nicht ins Bild.
- **8 neu, offen: Wortlaut der Klonstimme.** Steht in `2026-12-09-dealcheck-reel/texte.md`, Abschnitt Sprechertext.
  [ ] freigegeben  [ ] ändern:
- **Link:** öffnet den leeren Deal-Check. Ein Link mit den Beispielwerten rechnet heute 72, Gut, weil der Link die Objektart
  nicht setzen kann (Einzelheiten in `texte.md`).

## Zuerst: offene Entscheidungen (aus Runde 3, Stand vor dem 09.12.)

1. **Beispiel im Deal-Check:** 180.000 € / 1.050 € (wie der Startseiten-Link) ergibt heute **81, Gut, „Freigabe mit
   Hinweisen“**, +149 €, DSCR 1,21. Wer „Mehr anzeigen“ öffnet, sieht Vergleichsmiete bis 6,96 €/m², die Miete im Beispiel
   ist also hoch. Realistisch gemessen: **96.000 € / 520 € / 75 m² → 62, Solide, „Prüfen und verhandeln“**, +2 €, DSCR 1,01.
   [ ] bleibt 180.000/1.050  [ ] auf 96.000/520 wechseln (dann baue ich C neu, ohne Credits)
2. **Reihenfolge:** Vorschlag C-Reel zuerst, dann Karussell c0 + c1, A1-Reel als Haus-Check-Gegenstück. D erst nach der
   echten Claude-Aufnahme.  [ ] so  [ ] anders:
3. **Plattformen:** unten ankreuzen. Ohne Antwort wird nirgends hochgeladen.
4. **LinkedIn-Ich-Sätze** (Profil Marcel, C und D): beschreiben dein eigenes Vorgehen. Nur posten, wenn sie so stimmen.
   [ ] stimmen  [ ] Ersatzsatz nehmen (steht je texte.md)
5. **Neu: Fußnote „Claude ist eine Marke von Anthropic.“** Vorschlag: in Captions von D lassen (Klarstellung, keine
   Partnerschaft behauptet), nicht ins Bild.  [ ] lassen  [ ] streichen
6. **Konto für die Claude-Aufnahme: erledigt (dein Ja).** Staging, `videoreihe@video-demo.dealpilot.test`: Passwort gesetzt
   (Anmeldung geprüft, Zugang in einer Datei außerhalb des Repos), vier Objekte in 12345 Musterstadt angelegt (2026-039 bis
   042). Die 37 älteren Kopien der Videoreihe mit realistischen Straßennamen liegen weiter im Konto, das Drehbuch fragt
   deshalb gezielt nach Musterstadt. Szenen 5 bis 7 (Hub) nur auf Prod mit deinem Konto und nur nach Prüfung.
   [ ] so drehen  [ ] die 37 Kopien vorher auf „Verloren“ setzen (ändert die Videoreihe)
7. **KI-Hausbilder hinter der Karte** (C und A, Motive `dc-bg` der Landing, KI-erzeugt): beim Posten „KI-generiert“
   setzen. Im Bild steht bei A „Bild KI-erzeugt“, bei C bisher nicht.  [ ] ja, kennzeichnen  [ ] bei C zusätzlich ins Bild

## Alte Stücke: NICHT VERWENDEN (Score und Stempel passen nicht zur Kette)

Befund Marcel (sinngemäß): eine gelbe 66 mit grünem Stempel „Freigabe erteilt“ darunter passt nicht. Das war der alte Stempel,
der bis zum 04.12.2026 alles ab 50 als „Freigabe erteilt“ zeigte. Ich habe alle Bilder und Reels der Ordner
`2026-12-03-*` geöffnet und gegen die Kette gelesen:

| Ordner | Stück | Befund | Ersatz |
|---|---|---|---|
| `2026-12-06-runde3b` (erste Fassung, ersetzt) | C1 bis C4, C-Reel, A1 bis A3, A-Reels | Kette stimmte (81 Gut „Freigabe mit Hinweisen“, 66 Solide „Prüfen und verhandeln“), aber Karte aus der Einbettung mit Hausbild IN der Karte | zweite Fassung, gleiche Dateinamen |
| `2026-12-03-runde2/A-haus-check` | A1, A2, A3 (Feed, Story), `A-reel-abend.mp4`, `A-reel-tageslicht.mp4` | **66 Solide in Gold, Stempel „Freigabe erteilt“ in Grün** | Runde 3b `A-haus-check` (gleiche Dateinamen) |
| `2026-12-03-runde3/C-deal-check` | `c1`, `c2` (Feed, Story), `C-reel-deal-check.mp4` | **80 Gut mit Stempel „Freigabe erteilt“** (richtig: „Freigabe mit Hinweisen“), alte lange Karte | Runde 3b `C-deal-check` |
| `2026-12-03-runde3/C-deal-check` | `c3` (Feed, Story), `c0` | Kette passt (kein Stempel im Ausschnitt), aber alte Karte und alte Zahlen (80, +141 €) | Runde 3b `c3`, `c0` |
| `2026-12-03-dealcheck-hauscheck` | `01-drei-zahlen` (Feed, Story, Reel) | **80 Gut mit Stempel „Freigabe erteilt“** | Runde 3b C1 (gleicher Hook) |
| `2026-12-03-dealcheck-hauscheck` | `04-haus-check` (Feed, Story, Short) | **66 Solide mit Stempel „Freigabe erteilt“ in Grün** | Runde 3b A1 (gleicher Hook) |
| `2026-12-03-runde3/D-dealpilot-meets-claude` | `d0` bis `d4`, `D-video` | Kette passt (81, 74 Gut grün, 58 Solide Gold, 80 Gut grün), aber **„ab DealPilot Starter“ ist falsch** (heute ab Investor) | Runde 3b D (Text korrigiert), wartet auf echte Aufnahmen |
| `2026-12-03-runde2/B1` bis `B4`, `B-video` | Bilder und Video | Kette passt (81, 74 Gut, 58 Solide, kein Stempel), aber **„In den Paketen ab Starter“ ist falsch** | nicht neu gebaut, B geht in D auf. Nicht verwenden |
| `2026-12-03-dealcheck-hauscheck` | `02`, `03`, `05` | Kette passt (02: 80 Gut ohne Stempel, 03 und 05 ohne Score) | verwendbar wie freigegeben |

## Stücke

| Nr | Stück | Hook | Dateien | Marcel |
|----|-------|------|---------|--------|
| C-Reel | Deal-Check, neue Karte | „Rechnet sich die Wohnung? Prüf es, bevor du anrufst.“ | `C-deal-check/C-reel-deal-check.mp4` (30 s) | [ ] ja  [ ] ändern: |
| C1 | Ergebnis groß, Stempel „Freigabe mit Hinweisen“ | „Kaufpreis, Miete, PLZ. Dann siehst du, ob es trägt.“ | `c0` + `c1`, Feed und Story | [ ] ja  [ ] ändern: |
| C2 | kompakte Vorderseite und Rückseite | „Vorne drei Zahlen. Hinten das Urteil.“ | `c0` + `c2`, Feed und Story | [ ] ja  [ ] ändern: |
| C3 | Rückseite mit Kennzahlen, Lage, Markt | „Hinter dem Score: Kennzahlen, Lage, Markt.“ | `c0` + `c3`, Feed und Story | [ ] ja  [ ] ändern: |
| C4 | neu: die fünf Stufen mit Stempel | „Der Stempel folgt dem Score.“ | `c0` + `c4`, Feed und Story | [ ] ja  [ ] ändern: |
| A1 | Haus-Check, Abend (neu aufgenommen) | „Ist das Haus sein Geld wert?“ | Feed, Story, Reel `A-reel-abend.mp4` (18 s) | [ ] ja  [ ] ändern: |
| A2 | Haus-Check, Tageslicht (neu aufgenommen) | „Bevor du unterschreibst: Passt der Preis zum Haus?“ | Feed, Story, Reel `A-reel-tageslicht.mp4` (18 s) | [ ] ja  [ ] ändern: |
| A3 | Haus-Check, zwei Karten (neu aufgenommen) | „Vier Angaben. Ein Klick. Dein Haus-Score.“ | Feed, Story | [ ] ja  [ ] ändern: |
| D-Serie | **wartet auf echte Aufnahmen.** Sieben Seiten, neu d5 Tagesplan, d6 Exposé aus der Mail | „Frag einfach Claude über deinen Bestand.“ | `d0` bis `d6`, Feed und Story | [ ] erst nach Aufnahme |
| D-Film | **wartet auf echte Aufnahmen.** „DealPilot × Claude“, Logo, Hook, 4 Szenen à 6 s, Schluss | „Frag Claude. DealPilot rechnet.“ | `D-film-PROBESCHNITT-platzhalter.mp4` (32 s, nur Probeschnitt) | [ ] erst nach Aufnahme |
| D-Video | **wartet auf echte Aufnahmen.** Abspann und Schnellcheck korrigiert | „DealPilot meets Claude.“ | `D-video-dealpilot-meets-claude.mp4` (37 s) | [ ] erst nach Aufnahme |

Hook B, Captions je Plattform, Links mit UTM und Alt-Texte: `<ordner>/texte.md`.

## Je Plattform (gilt für jedes Stück)

| Plattform | Fassung | Link | Marcel |
|---|---|---|---|
| Instagram @dealpilot.immo | Reel, Karussell 4:5 (c0 + Variante), Story 9:16 mit Link-Sticker | Bio und Sticker, UTM `instagram` | [ ] |
| TikTok @dealpilot.immo | Reel, Foto-Beitrag aus der Serie | Bio, UTM `tiktok` | [ ] |
| YouTube Shorts | Reel | Beschreibung, UTM `youtube` | [ ] |
| LinkedIn Unternehmensseite DealPilot | Reel oder Feedbild 4:5 plus Text „Unternehmensseite“ | erster Kommentar, UTM `linkedin` | [ ] |
| LinkedIn Profil Marcel | Reel oder Feedbild 4:5 plus Text „Profil Marcel“ (Ich-Form) | erster Kommentar, UTM `linkedin` | [ ] |

## Was gemessen ist (Belege)

- **Deal-Check, Prod, Startseite `dealpilot.immo/#dealcheck`**, eigener Headless-Chrome, ohne Anmeldung, nichts gespeichert:
  „Zum Vermieten“, PLZ 44137, Eigentumswohnung, 180.000 €, 1.050 €, Baujahr 1975 (unter „Erweiterte Angaben“), Wohnfläche leer
  → **81, Gut, Stempel „Freigabe mit Hinweisen“ (grün), +149 € Cashflow, DSCR 1,21, Bruttorendite 7,0 %**, Zins 10 J 4,52 %
  (Stand laut Karte 03.12.2026). Skript `quelle/m5.mjs dc`, Geometrie und Beleg `quelle/mess/dc-geo.js`.
  Der Block „Kompletten Bericht für … holen“ (mit Preis) ist in der Aufnahme ausgeblendet.
- **Haus-Check, Prod `dealpilot.immo/haus-check.html`, „Selbst nutzen“**, Musterwerte der Karte (310.000 €, 130 m², Baujahr
  1998, EFH) plus PLZ 32120 → **66, Solide, Ring Gold #C9A84C, Stempel „Prüfen und verhandeln“ (Gold, rgb 232 204 122)**,
  Rate 1.298 €, ersparte Miete 897 €. Skript `quelle/m5.mjs hc`, Beleg `quelle/mess/hc-geo.js`. Kaufkasten ausgeblendet.
- **Bild hinter dem Abschnitt, Karte deckend (gemessen auf beiden Seiten):** Bildebene der Seite ist Kind von
  `section#dealcheck`, nicht Teil der Karte. Aktives Bild Deckung 0,62 (Startseite mfh-2, Haus-Check efh-2). Kartenflächen
  (`#dkVorn`, `#dcErg`, `.eg-karte`) mit Verlauf rgb(18,17,16) bis rgb(9,9,8), Deckung 1, Element-Deckung 1.
- **Hintergrund im Bildaufbau:** `frontend/landing/assets/img/dc-bg/` (C: mfh-1 bis 3, A: efh-1 bis 3), Deckung 0,62 auf
  #070707 wie auf der Seite, Schleier oben und unten. In den Reels Bildwechsel alle 5 s mit 1,8 s Überblendung.
  `anlage-bg` gibt es im Zweig staging nicht (nur auf einem Nebenzweig mit echten Hausfotos), deshalb nicht verwendet.
- **Kontrast (WCAG):** `quelle/kontrast.mjs` misst jeden Text außerhalb der Karte gegen den Hintergrund ohne Text
  (95. Perzentil, Verlaufsschrift mit der dunkelsten Stufe #b8932f, Alpha gemischt). Ergebnis unten unter „Von Hand geprüft“.
- **Stempel-Kette:** `frontend/landing/dealcheck-glanz.js` auf Prod (Buster dc-kompakt-1b, Z. 56 bis 60): Sehr gut „Freigabe
  erteilt“, Gut „Freigabe mit Hinweisen“, Solide „Prüfen und verhandeln“, Schwach „Nur mit Nachbesserung“, Kritisch „Keine Freigabe“.
- **Connector ab Investor:** Migration 146, Commit `ad806b213` (mcp-investor-1), `Dateien/MCP/FUNKTIONSMATRIX.md` Z. 107.
- **D-Ansichten:** `Dateien/MCP/v6160/tagesplan-800.png`, `v6160/postfach-1280-expose.png`, erfundene Daten mit Platzhaltern,
  einzeln angesehen. Nicht genommen: Steckbrief und Pipeline aus v6150 (Anschriften, die echt sein könnten), v6190 „echt“.

## GELB begründet

- 180.000 €, 1.050 €, 149 €, 1,21, 7,0 % (C, D4): Beispielrechnung, gemessen, im Bild als Beispielrechnung gekennzeichnet.
- 1.298 €, 897 €, 310.000 € (A): Musterwerte der Karte, gemessen, „Beispielrechnung mit Musterwerten“ im Bild.
- 470 €, 412 €, 96 €, 38 € (D1): Musterdaten im Chat.
- „Steuer“ (c0, D1): Bereichsname bzw. „Cashflow nach Steuern“, kein Steuerrat.

## Von Hand geprüft

- Jedes Bild und Stichproben aus jedem Reel geöffnet: Score-Zahl, Farbe, Stufenwort und Stempel passen zur Kette
  (C: 81 grün, Gut, „Freigabe mit Hinweisen“ grün. A: 66 Gold, Solide, „Prüfen und verhandeln“ Gold. D: 81/74 Gut grün,
  58 Solide Gold, 64 Solide im Postfach).
- **Kontrast gemessen** (`quelle/kontrast.mjs`): alle 26 Standbilder (c0 bis c4, A1 bis A3, je Feed und Story) und
  22 Standbilder aus den drei Reels, **kleinster Wert 4,85** (c4, Stempel „Keine Freigabe“ in Rot auf dunkler Fläche),
  alle Überschriften und Fußtexte über dem Hausbild 5,7 bis 7,0. Ausgenommen sind nur die Bruchteile einer Sekunde,
  in denen eine Einblendung ein- oder ausblendet.
- **Hausbild liegt hinter der Karte, nicht in ihr:** die Karte ist eine Aufnahme mit deckender Fläche, das Hausbild
  liegt eine Ebene darunter im Bildaufbau (C: `quelle/basis.js` `baueHausGrund`, A: `quelle-a/hc.html` Ebene `.bg`).
- Kein Gedankenstrich, kein Semikolon, keine Datenquelle, kein Portal, kein Bankname, keine Produktpreise, nichts zugesichert.
- Kein Claude- oder Anthropic-Logo, kein Nachbau der Claude-Oberfläche. „Claude“ nur als Wort.
- Keine echten Anschriften oder Namen. Musteranschriften, Platzhalter [Name 1], PLZ 44137 und Hiddenhausen nur als Ort.
- Musik keine, stille Tonspur. Keine Gesichter, keine Figuren.
- **KI-Kennzeichnung:** A (Hausbilder, „Bild KI-erzeugt“ im Bild) und C (KI-Hausbild hinter der Karte, Entscheidung 7)
  beim Posten als KI-generiert markieren.

## Prüfskript erweitert

`.claude/skills/freigabe-pruefung/pruefe-text.mjs` prüft jetzt die **Score-Kette**: steht in einer Zeile ein Score (mit
„Score“, „Ring“, „von 100“ oder „/100“) und danach ein Stufenwort oder ein Stempel, der nicht zur Kette passt, ist das ROT.
Dazu ROT für den alten Stempel, der bis 04.12. unter 50 stand. In `SKILL.md` steht der neue Punkt in der Prüfliste (Bild und Reel öffnen,
Zahl, Farbe, Stufenwort, Stempel, Karten nur frisch von Prod). Gegenprobe: am alten Alt-Text von Runde 3 C1 („80 von 100,
Gut, Stempel Freigabe erteilt“) meldet es ROT.

## Wo soll hochgeladen werden?

Bitte ankreuzen. Vorschlag ist **alle**. Ohne deine Antwort wird nirgends hochgeladen.

- [ ] Instagram @dealpilot.immo
- [ ] TikTok @dealpilot.immo
- [ ] YouTube Shorts
- [ ] LinkedIn Unternehmensseite DealPilot
- [ ] LinkedIn Profil Marcel
- [ ] alle

Hashtags wie Runde 2 und 3 (Grundlage `Dateien/Social-Media/quickboarding-2026-10-27/hashtags.md`), vor dem Posten in der
App gegenprüfen.
