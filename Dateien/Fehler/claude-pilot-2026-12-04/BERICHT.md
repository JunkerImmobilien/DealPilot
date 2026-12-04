# claude-pilot-1 · Pilot-Chat im Fenster „DealPilot mit Claude verbinden“

Stand 04.12.2026, nur Staging (116.203.214.11, `git pull --ff-only`). Nicht auf Prod.

Marcel 04.12.2026: „Was Claude mit DealPilot kann, da wäre es cool, dass wir so einen Piloten einsetzen … Rubriken: Ansichten,
Lesen, Unterlagen hochladen, Verbinden … Und darunter dann Datenschutz kurz. Und das mit Amazon und Alexa nehmen wir erst mal raus.“

## Was gebaut ist

**Fenster** (`frontend/js/mcp-apps.js`, `anleitung()` ab Z. 227): „Was Claude mit DealPilot kann“ ist jetzt der Pilot
(Z. 255 Platzhalter `#dpcv-pilot`, Z. 266 `DpClaudePilot.mount`). Die Liste aus dem Hilfe-Thema `claude` bleibt nur als
Rückfall, falls die Pilot-Skripte fehlen. „Datenschutz kurz“ kommt aus der Wissensbasis (Z. 201 `datenschutzKurz()`, Z. 257),
vier Sätze plus Link dealpilot.immo/datenschutz.html und „Mehr in der Hilfe“. Der Alexa-Abschnitt samt `.dpcv-bald` ist entfernt.
Schließen weiter nur per ×, Esc oder Fertig (gemessen: Klick auf die Fläche daneben lässt das Fenster offen, Esc schließt).

**Pilot** (`frontend/js/claude-pilot.js`, neu): Figur aus `pilot-figur.js` als Büste wie `#dp-pilot.buste`, dunkle Fläche
`#141210`, Blasen und Knöpfe wie der Tower, Gold nur über `var(--wl-…)` bzw. `color-mix` mit Token. Oben 11 Rubrik-Chips,
Klick zeigt die Fähigkeiten als Fragen, Klick auf eine Frage antwortet mit Erklärung, „Sag zum Beispiel in Claude: …“, ggf.
Kostenzeile und Marken (Ansicht, PDF, Fragt vorher, Kostet Kontingent, Mit verknüpftem Makler-Hub). Freitext darunter.
Am Handy laufen die Chips als eine wischbare Zeile (die App setzt Knöpfe dort auf 44 px, vorher sieben Reihen, Bild
`pilot-390-vorher-fix-chips-sieben-reihen.jpg`, behoben in 1c).

**Freitext ohne KI.** Der vorhandene Pilot hat einen KI-Weg (`pilot-tower.js` → `POST /ai/copilot`), der auf das Tageslimit
des Co-Piloten zählt. Er ist bewusst NICHT angebunden: Neugierfragen zum Connector sollen nichts kosten und kein Limit
verbrauchen. Stattdessen eine lokale Suche (`suche()` Z. 81): Normalisieren (Umlaute), Füllwörter weg, Wortformen über
gemeinsamen Anfang (Z. 52 `gleich`, „daten“ trifft „datenschutz“ bewusst nicht), 28 deutsche Synonymgruppen, Gewicht Frage 6,
Schlagwort 5, Antworttext 2, Bonus wenn alle Wörter treffen, Schwelle 6. Ohne Treffer: „Dazu habe ich keine sichere Antwort“,
vier Rubriken und „Hilfe öffnen“ (Thema `claude`).

## Wissensbasis aus dem Code

- `tools/claude-pilot-wissen.mjs` liest ohne Datenbank (Pool-Attrappe wie mcp-werkzeuge-pruefen):
  `mcpWerkzeuge.liste()` + `visuell.listeErgaenzen()` (wie tools/list), `mcpRechte.gruppe()` (lesen, schreiben, pdf, kostet,
  immer), `_meta.ui.resourceUri` (Ansicht), alle **git-getrackten** `services/mcp/*.js` mit `eintrag()` und `NAME`
  (tagesplan, postfach, nur mit Hub gelistet) samt deren `AKTIONEN` als `hub_<aktion>`, und `prompts.liste()`.
- Texte: `tools/claude-pilot-tabelle.mjs` (RUBRIKEN, EINTRAEGE, INTERN, SYNONYME, DATENSCHUTZ, TESTFRAGEN).
- Ausgabe: `frontend/js/claude-pilot-wissen.js` (`window.DpClaudePilotWissen`), nie von Hand ändern.
- Stand: **108 Werkzeuge, 9 geführte Abläufe, 69 Einträge, 11 Rubriken, 1 intern** (`vermoegen_lesen`, nur Vorschau „vermoegen“).

| Rubrik | Einträge (eine Fähigkeit kann in zwei Rubriken stehen) |
|---|---|
| Ansichten | 12 |
| Lesen und Auswerten | 18 |
| Rechnen und Quick-Check | 5 |
| Anlegen und Ändern | 9 |
| Unterlagen hochladen | 5 |
| Steuer und Jahresabschluss | 5 |
| Berichte und PDFs | 7 |
| Akquise und Exposés | 9 |
| Aufgaben und Termine | 8 |
| Verbinden und Einrichten | 10 |
| Sicherheit | 7 |

Hub-Fähigkeiten (Tagesplan, Aufgaben, Termine, Postfach, Mail beantworten, Exposé aus Mail) tragen „Mit verknüpftem Makler-Hub“.
Die Akquise-Pipeline (v6150) und das Postfach (v6160) stehen drin, weil sie während dieser Arbeit auf staging committet wurden.
Der Prüfer hat genau das gezeigt: nach dem ersten Pull war er auf Staging ROT mit 8 neuen v6150-Werkzeugen
(`akquise_pipeline`, `akquise_status_setzen`, `akquise_verwerfen`, `akquise_fall_anlegen`, `immometrica_regeln`,
`immometrica_regel_setzen`, `einstellung_mpi_automatik`, `ablage_datei_oeffnen`), nachgezogen in 1a.

**Pflege:** Jedes neue Werkzeug macht `tools/claude-pilot-pruefen.mjs` ROT, bis es in der Tabelle steht. Dann
`node tools/claude-pilot-wissen.mjs`, beide Dateien committen, Buster von `claude-pilot-wissen.js` hochziehen.

## Prüfungen

- `tools/claude-pilot-pruefen.mjs` (neu): **sauber 51 Punkte** lokal und auf Staging. A Abdeckung aller Werkzeuge und Abläufe,
  Datei aktuell. B 298 Kundentexte (Wissensbasis, TEXTE, Fenstertexte) ohne „–“, „—“, „;“, Quellen- und Portalnamen
  (ImmoMetrica erlaubt), Alexa, Kerosin, Sie-Form, kein Logo-Bild, Kosten bei jeder kostenpflichtigen Fähigkeit, Hub markiert.
  C 24 Fragen an der echten Suche (vm) als erster Treffer richtig, u. a. „Kann Claude meine Objekte sehen?“ → objekte,
  „Kostet das was?“ → kosten, „Kann ich ein Exposé hochladen?“ → expose, „Wie verbinde ich?“ → verbinden_wie,
  „Sieht Claude meine Mieter?“ → mieter, zwei fremde Fragen (Wetter, Rezept) finden nichts, kein `/ai/` und kein `apiCall`
  im Piloten. D Fenster (Pilot, Datenschutz mit Link, kein Alexa, Schließen), index.html mit Bustern. E Gegenprobe 4/4 rot.
- `vorschau-pruefen.mjs`: SAUBER (8 Funktionen, Gegenprobe 18/18). Die neuen Dateien enthalten keine Vorschau-Erkennung,
  der Pilot erscheint nur im Fenster, das selbst hinter `DpVorschau.frei('mcp')` steht.
- `buster-ebenen-pruefen.mjs`: SAUBER.
- `gold-audit.py /opt/dealpilot/frontend` auf Staging: RC 1 wegen `js/calc.js 5 → 6` (nicht aus diesem Paket). Die drei
  Dateien dieses Pakets haben keine Fundstelle.

## Im Browser (Staging, eigener Tab, Konto angemeldet, nichts gespeichert, Tab geschlossen)

- 1280: Karte 680 px breit, 11 Chips, Rubrik Ansichten zeigt 12 Fragen (Stand vor 1a), Steckbrief beantwortet, Freitext „Sieht Claude meine
  Mieter?“ richtig mit „Passt vielleicht auch“, Wetterfrage ehrlich ohne Treffer mit Rubriken und Hilfe-Knopf, kein Alexa.
- 390 (App im 390-px-Rahmen, weil sich das Fenster nicht verkleinern ließ): Karte 372 px, Pilot 335 px, Chips eine Zeile 46 px
  hoch, `scrollWidth` 387 = Breite, kein Element ragt über den Rand, Eingabe 16 px (kein Zoom am iPhone).
- Offen, klein: der Platzhalter im Eingabefeld wird bei 390 abgeschnitten („Deine Frage, zum Beispiel: S…“).

## Bilder (`Dateien/Fehler/claude-pilot-2026-12-04/`, nicht committet)

`pilot-1280-rubrik-frage-freitext.jpg`, `pilot-1280-ohne-treffer.png`, `pilot-390-rubrik-sicherheit.png`,
`pilot-390-antwort-datenschutz.png`, `pilot-390-vorher-fix-chips-sieben-reihen.jpg`

## Hinweis Text

„Datenschutz kurz“ nennt Anthropic als Anbieter von Claude (wie bisher). Das ist kein Logo und keine Werbung, sondern die
Angabe, wer die Abfragen verarbeitet. Soll der Name raus, ist es Satz 4 in `DATENSCHUTZ` der Tabelle.

## Commits

`d5865dc0e` claude-pilot-1 · `32cec426b` 1a (v6150 nachgezogen) · `679e00f7e` 1b (Buster) · `868d688fb` 1c (Chips am Handy)
