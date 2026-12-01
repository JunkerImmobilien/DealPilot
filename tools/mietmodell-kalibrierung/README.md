# Kalibrier-Raster gesperrter Gemeinde-Mietspiegel (M7, 01.12.2026)

Marcel 01.12.2026: „mach das wir dürfen auch speichern“. Die Raster liegen als reine Kalibrierdaten in
`Dateien/Mietspiegel-Kalibrierung/raster/<ags>.json` (nie Ausgabe, nicht in `werte/`), die Kurzangaben in
`Dateien/Mietspiegel-Kalibrierung/specs/`. **Beides nur lokal, nie in git und nie in ein Remote** (`.gitignore`): Speichern
heißt hier auf dem eigenen Rechner, nicht bei einem Dritten. Auf dem Server liegt nur das Ergebnis (Faktoren, Formkorrektur).

Ablauf, wie er am 01.12.2026 lief:
1. PDFs aus `naeherung-speicherverbot.json` (`link`) in einen Arbeitsordner `svpdf/` neben diesem Ordner laden,
   Text mit `pdftotext -table` (xpdf) als `<ags>.tbl` und mit `-layout` als `<ags>.txt`.
2. Zensus der Gemeinden aus Staging (`mb.zensus_werte`, ebene gemeinde, kennzahl nettokaltmiete_qm) als `zensus-gem.psv`.
3. Je Stadt eine Kurzangabe in `Dateien/Mietspiegel-Kalibrierung/specs/<ags>.json` (Tabelle direkt, Matrix-Seiten, oder Basis + Baujahr-Zu-/Abschlag).
   `lesen.mjs` liest die Tabellen aus dem Text, `mach.mjs` legt die Regression-Angabe an.
4. `node sv-bau.mjs [ags…]` baut und vergleicht, `--schreiben` legt die Kalibrierdateien an; `ohnemt1.mjs` vergleicht mit
   dem M4/M6-Quotienten (der vor MT1 gerechnet wurde).

Fallen: `-layout` verschiebt Zeilen und Spalten (Münster, Stuttgart). Punkte-Tabellen (EMA) haben Zuschlag und Abschlag in
getrennten Spalten ohne Vorzeichen, das Vorzeichen nur am Seitenbild ablesen.

Ergänzt in der zweiten Runde (01.12.2026 nachts): `zensus-ergaenzen.mjs` (Zensuszeilen der Raster-Gemeinden in
`naeherung-zensus-gesperrt.json`), `sv-aktualisieren.mjs` (q, n, Min/Max aus dem Raster in `naeherung-speicherverbot.json`),
`zeig.sh`/`kopf.sh` (Tabellenseiten und Kopfzeilen finden). **Basistabellen immer im Tabellenmodus lesen**: `-layout` hat bei
Flensburg, Delmenhorst, Wismar, Hoyerswerda und Schwabach Zeilen verschoben bzw. Werte der falschen Spalte zugeordnet.
Eine Zeile „bis 160“ am Tabellenende heißt „von der letzten Obergrenze bis 160“ (Überlingen), am Anfang „unter X“ (Backnang).
