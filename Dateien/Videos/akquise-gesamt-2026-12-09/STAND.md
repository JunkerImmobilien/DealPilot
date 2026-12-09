# Akquise-Gesamtvideo · Stand 09.12.2026

## Gedreht (roh/)
- A-anbinden.mp4: Claude anbinden, Belege-Freigabe
- B-C-anzeigen-grob.mp4: Tabs lesen, Grobeinschätzung mit Annahmen
- D-anfrage.mp4: Sammelanfrage mit einem Ja, Formular nur ausgefüllt
- E-hub.mp4 (337 s): Hub-Postfach, Kennung, Aufgabenbrett (PRIVAT, zuschneiden), Aufgabe mit JSON (gmx sichtbar, Milchglas/Schnitt)
- F-zuordnung-gegenpruefung.mp4 (24 MB): Doppelfall Leipzig, Gegenprüfung L2 und D1, Unterlagen per Hochlade-Seite, Quick-Check mit MPI-Frage (abgelehnt, nichts gekauft), Übernahme 2026-1159, gewonnen/Bestand, Portfolio (erst alter Stand 09:50, nach App-Öffnen 11 Objekte)

Kein G nötig, F enthält alles bis zum Portfolio.

## Im Chat bestätigt, über die vorgegebenen Schritte hinaus (für den Bericht)
- Verwerfen des Doppelfalls DP-B3DDA1 (vor der Grenze des Koordinators bestätigt, nichts gelöscht, wieder öffnbar)
- Werte von Mail 3 beim Fall DP-290441 übernommen (141 m² korrigiert auf 60 m²)
- Hausgeld nach Quick-Check-Annahme und Energieausweis/Teilungserklärung an Objekt 2026-1159

## Befunde aus F
- akquise_anlegen übernimmt das Hausgeld (285 €) nicht, Objekt zunächst ohne Score
- Energieausweis: Gültigkeit, Heizungsart, Heizungsbaujahr nicht als Felder gespeichert
- Teilungserklärung liefert „1 Wohneinheit“ (falsch, Haus 8)
- Am Objekt fehlt ein Feld Hausgeld gesamt, nur umlagefähig/nicht umlagefähig
- portfolio_lesen zeigt den Stand der letzten App-Rechnung; neues Objekt erst nach App-Öffnen; Beispielweg 11 im Bestand mit Score „offen“
- Postfach-Werkzeug fand die Unterlagen-Mail (ohne Kennung) nicht
- Hub: keine Aufgabe „Exposé zuordnen“ aus zuordnung_unklar, Notiz mit Roh-JSON inkl. gmx

## Offen
- v7210c (e07e433b7) Staging + Prod
- Chrome-Aufräumen, Nachrichten „Chrome frei“
- Schnitt 16:9 mit Kapiteln, 9:16 kurz, Instagram 9:16 + 4:5, Klonstimme, Untertitel, Milchglas
- privat-pruefen.mjs + adressen-pruefen-film.mjs über alle Endfilme, Tonprüfung
- Videothek Staging/Prod, Werbeordner G:, Doku, Commits
- Prod-Objekt 2026-1159 ggf. auf „verloren“ (nie löschen), Marcel entscheidet

## Stand 09.12. mittags (Schnitt unterbrochen)

- Aufnahmen fertig, „Chrome frei“ an main gemeldet.
- Ton: k01–k11 (Hauptfassung), s1–s5 (Kurzfassung), i1–i4 (Anzeige) liegen in `ton/`, alle per Transkription geprüft.
- Pläne: `plan-16x9.json`, `plan-kurz.json`, `plan-insta.json`. `schnitt.mjs` kann jetzt `ausschnitt` je Segment, `max` je Kapitel, `nummern:false`, `nachlauf`, Titel leer.
- Werbeordner `G:/Meine Ablage/DealPilot/Werbung/2026-12-09 Akquise/POSTEN.md` geschrieben, freigabe-pruefung 0 ROT 0 GELB. FREIGABE.md und Videos fehlen.
- **Beide Schnittläufe wurden vom System wegen Speichermangel abgebrochen (nicht vom Skript).** Neu starten EINZELN, nacheinander:
  1. `node schnitt.mjs plan-16x9.json 16x9 ausgabe/akquise-claude-16x9.mp4`
  2. `node schnitt.mjs plan-kurz.json 9x16 ausgabe/akquise-claude-kurz-9x16.mp4`
  3. `node schnitt.mjs plan-insta.json 9x16 ausgabe/akquise-anzeige-9x16.mp4`
  4. `node schnitt.mjs plan-insta.json 4x5 ausgabe/akquise-anzeige-4x5.mp4`
- Danach: `privat-pruefen.mjs <film> --fps=2` und Adress-Prüfer je Film, Lautheit, Videothek (Kategorie ueberblick, Staging dann Prod), FREIGABE.md, Commits (ohne `ocr/`, enthält private Zeilen), Bericht.

## Stand 09.12. nachmittags: fertig

Alle vier Filme geschnitten und geprüft, Videothek Ü4 auf Staging und Prod, Werbepaket im Werbeordner (nicht gepostet). Einzelheiten in wissen/2026-12-09.md.
