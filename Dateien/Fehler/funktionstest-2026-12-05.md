# Funktionstest Staging · 05.12.2026

Konto: Marcels Staging-Konto (53 Objekte, Layout v1b, helle Fassung). Gemessen im Browser auf
`app.staging.dealpilot.immo` und `staging.dealpilot.immo`, die Messkabine (`messkabine.html`) im selben Tab.
Prod nicht angefasst.

## 1 · Pilot ausblenden (Auftrag 1)

| | |
|---|---|
| Vorher | Aufgeklappter Pilot hatte nur das × (schließt das Fenster, die Figur bleibt). Ganz weg nur über Einstellungen › Allgemein › Pilot. Der Hinweis nach dem Umschalten rief `showToast`, das es im Hauptfenster nicht gibt (gemessen `typeof showToast === "undefined"`): er kam nie an. |
| Jetzt | Im Kopf des Pilot-Fensters der Knopf **„Ausblenden“**: `setzeAn(false)`, also dieselbe Einstellung wie in Einstellungen › Allgemein › Pilot (am Konto, Rückfall Gerät). Danach 6 s ein Hinweis unten rechts: „Pilot ausgeblendet. Zurück holst du ihn jederzeit mit F1 oder dem Fragezeichen oben. Dauerhaft wieder einblenden unter Einstellungen › Allgemein › Pilot.“ Per F1 geöffnet heißt der Knopf **„Einblenden“**. Das Kontrollkästchen in den Einstellungen folgt. × und Esc schließen wie bisher nur das Fenster. |
| Bis 1080 px | Knopf ausgeblendet (dort steht die Figur ohnehin nie, Entscheidung v3962). |
| Messung Staging | Desktop 2133 px: Klick „Ausblenden“ → `istAn false`, Figur `display:none`, Hinweis sichtbar. F1 → Fenster offen, Knopf „Einblenden“, Hinweis tritt zurück (lag sonst über dem Fensterfuß, behoben in pilot-aus-1a). „Einblenden“ → Figur wieder da. 390 px: Knopf `display:none`, × trifft (elementFromPoint), Kopf ohne Überlauf (386/386). Einstellung am Ende wieder an. |
| Commits | `361df0dbc` pilot-aus-1, `cc7c8b8b3` pilot-aus-1a |

## 2 · Funktionstest

### Gefunden und behoben

| # | Befund (gemessen) | Ursache | Commit |
|---|---|---|---|
| F1 | Objektliste: 15 Karten mit Score 54 bis 69 trugen „SOLIDE“ in **Grün** `rgb(31,122,69)` wie GUT. | Seit Layout v1b liegt `#sb-list` in `.dpl-schiene`, die Gold-Regel der hellen Fassung hing an `aside.sidebar`, die grüne Grundregel `body.dp-chrome-hell .sbc-score-label` gewann. Rot hatte schon einen Selektor ohne Anker, Gold nicht. Nachher: SOLIDE `rgb(138,109,31)`. | `819630118` ft-1205a |
| F2 | Quick-Check Barkauf (KP 60.000, NKM 700, EK 100.000): Score 68 „Solide“, Kacheln „LTV 50/100“, „Risiko 50/100“, „DSCR 0“. | `DpQcScore.rechne` (qc-score-weg.js) gab `computeFromKpis` kein `darlehen`, der Barkauf-Zweig aus v2141 griff nie. Nachher 75 „Gut“, LTV und Risiko „–“, DSCR „—“. Gilt auch für den Deal-Check der Landing (gemessen 88 „Sehr gut“ mit „0 % Finanzierung“) und den Connector (Backend-Spiegel, Backend auf Staging neu gebaut). | `1faf7118d` ft-1205b |
| F3 | gold-audit auf Staging RC=1: `js/calc.js` 5 → 6. | Score-Band (v5750) mit `#E8C964` im style-Attribut. Jetzt `var(--wl-e8c964, #E8C964)`, Audit RC=0. | `51dca705b` ft-1205d |
| F4 | 390 px, Reiter Miete: „Mieten nach Baujahr und Größe“ stand bei x 256 bis 509, abgeschnitten (`div.body` overflow hidden, sw 509 / cw 386). | `.kmu-start` nowrap aus v4060, der zweite Knopf kam später. Unter 640 px umbrechen. Nachher x 43 bis 342, sw = cw = 386. | `9acf858ed` ft-1205e |
| F5 | Reiter Steuer, Jahrestabelle: 15× „-0 €“. | `Math.round(-0,3)` ist -0. Steuerwirkung, Summen und Bestandsliste runden einmal, Vorzeichen und Farbe folgen der gerundeten Zahl (kein „+0 €“, kein „-0 €“, keine Nachkommastellen aus anteiligen Werten). Nachher 0 Treffer. | `9acf858ed` ft-1205e |

### Prüfer, die rot waren, ohne dass das Produkt falsch rechnete

| Prüfer | Ursache | Commit |
|---|---|---|
| `qc-objekt-gleich-pruefen` | seit v6090 tot: die vm lud `qc-auswertung.js`/`qc-score-weg.js` nicht („liefert kein Ergebnis“). Danach Score 84/83: gewollt, seit v3075 gibt nur der Quick-Check die Mietsteigerung in den Score. Vergleich jetzt mit derselben Angabe, dazu Barkauf und Gegenprobe. | ft-1205b |
| `mcp-quickcheck-pruefen` | Buster von `qc-auswertung.js` fest auf v6090 erwartet. | ft-1205b |
| `jahresabgleich-pruefen` | kannte als Buster nur v#### und mh-fuehrung-N, `object-actions.js` trägt `start-wahl-2`. | `6266e44e0` ft-1205c |
| `landing-zahlen-pruefen` | `demo-hero-3d*.html` (nur Staging) führen `data-umfang`, luden `landing-zahlen.js` nicht. | ft-1205c |
| `vivi-pruefen` | nur im Worktree: `Dateien/Architektur/vivi/vivi-openapi-v1.json` liegt untracked im Hauptverzeichnis. Mit der Datei 406 Punkte grün. | kein Commit |
| `pilot-feedback-pruefen` | RC 2 ohne `--live`. Mit `--live` (Staging-Container) 13 Punkte grün. | kein Commit |

### Geprüft und in Ordnung

- **Score-Kette:** Objektliste 33 Karten (GUT 70 bis 81, SOLIDE 54 bis 69, SCHWACH 36 bis 49), Wort = `ScoreTier.stufe()`. Reiter Bewertung Musterweg 7: „Schwach 49 / 100“. Portfolio-Cockpit „Solide 67“, Pille gold. Quick-Check: Solide 68 / Solide 54 / Kritisch 22, Pille gold bzw. rot. Deal-Check: 88 „Sehr gut“, Ring grün.
- **Quick-Check, drei Fälle** (Musteradressen): ETW Herford 62 m², 69.000 € → Solide 68, NMR 6,9 %, CF +117 €. MFH Bielefeld 420 m², 640.000 € → Schwach 38, DSCR 0,93. ETW München 55 m², 520.000 € → Kritisch 22, DSCR 0,49. Plus Barkauf (F2).
- **Ankauf/Bestand** (Musterweg 7, Bestand seit 2023): alle neun Reiter ohne NaN/undefined, keine Skriptfehler. Zweiter Rundgang über alle Reiter: Daten bis auf `_at` und den Zeitstempel in `_jahresstaende` gleich.
- **Steuern:** Reiter Steuer mit Steuerjahr und zvE aus dem Steuerzeitraum; `anlage-v`, `steuerjahr`, `steuerzeichen`, `steuer-audit`, `steuer-gesellschaft`, `unterlagen-steuer` grün.
- **ViVi** (`vivi-pruefen`, `vivi-belege-fuehrung`, `vivi-copilot`), **Jahresabgleich/Mieterhöhung** (`jahresabgleich`, `jahresbuch`, `mieterhoehung-termine`), **Portfolio** (`portfolio-pilot`, `cockpit-tempo`), **Marktbericht/Wertkern** (`wertermittlung`), **Haus-Check** (`hauscheck`, `eigennutzer`, `verkauf-schalter`), **Deal-Check** (`dealcheck-pauschale`, `einzelcheck`): grün.
- **Pilot:** Suche ohne KI antwortet, „Problem melden“ öffnet das Support-Formular im Fenster (nicht abgeschickt), Feedback/Support-Kette per `pilot-feedback-pruefen --live`.
- Dazu grün: score-ketten, rnd-kerne, zielurteil, mietpotenzial, objekt-mapper, sonderumlage, gnotkg, vorschau, flow-berechnen, teamplatz, beleihungswert, jahreswerte, bestand-reiter, landing-schema, landing-zaehlen, pilot, buster-ebenen, gold-audit (Server).

## 3 · Handy und Messkabine

- **App in der Messkabine** (`DPM.lauf`, Layout v1b, Start + 17 Reiter je Breite) bei 390, 768, 1024, 1440: kein Seitenquerscroll, nichts unerreichbar. 390: einziger echter Befund F4. 768: „Überlauf 1“ ist der Body 768 gegen Fenster 767 (Rahmen), `scrollWidth` = `innerWidth`, kein Fehler; die Reiterleiste scrollt gewollt. 1024/1440: „verdeckt 2 bis 3“ sind die letzten Einträge des Aktionen-Menüs unter dem Nutzerblock, sie liegen in einem Scrollbereich (`.dpl-teil-aktionen` 550/456) und sind nach dem Scrollen frei (gemessen per elementFromPoint).
- **Landing** (Startseite, preise, partner, haus-check, immobilien-rendite-berechnen, fragen, methodik) je 390/768/1024/1440 im iframe: kein Querscroll, nichts ragt aus dem Bild, keine abgeschnittenen Überschriften oder Knöpfe. Einziger Treffer „API“ 24×20 in `fragen.html` ist ein Link im Fließtext (keine Zielgrößenpflicht).

## Offen

1. **Portfolio-Score und seine Teile passen rechnerisch nicht zusammen:** Kopf „Solide 67“, darunter „Gesamt aus Investment 69 (76 %) und Finanzierung 67 (24 %)“, 0,76 × 69 + 0,24 × 67 = 68,5. Der Gesamtwert ist der Mittelwert der gespeicherten Scores (22 Objekte, mit DSCR-Grenze), die Teile kommen aus 18 von 21 Objekten ohne Grenze (`dashboard.js _zweiPortfolioHtml`). Der Satz behauptet eine Herleitung, die so nicht stimmt. Braucht Marcels Entscheidung (Satz ändern oder Gesamt aus den Teilen).
2. **Jeder Reiterwechsel speichert:** Musterweg 7 stieg beim Durchklicken von Version 115 auf 129, Inhalt gleich bis auf Zeitstempel. Kein Datenfehler, aber unnötige Schreibvorgänge.
3. **Kontrast im Handy-Menü:** Plan-Pille „Partner“ im aufgezogenen Menü 1,99:1 (`rgb(191,183,169)` auf Weiß, 10 px), bei 768 und 390. Am Desktop (dunkle Leiste) in Ordnung. Dazu weitere Kontraststellen aus der Messkabine (z. B. „Prognose“ weiß auf Gold 2,29:1, „Standby“-Chip 2,06:1), Liste in `DPM.lauf`.
4. Pilot-Suche „Wie ändere ich die Miete“ trifft zuerst die Feld-Erklärung „Kaltmiete geplant“, kein Hinweis auf den Co-Pilot (Werte per Chat ändern).
5. Der Quick-Check rief beim ersten Fall die Marktpreisindikation automatisch ab (Einstellung „automatisch“, 1 aus dem Kontingent). Danach im Test abgeschaltet.
