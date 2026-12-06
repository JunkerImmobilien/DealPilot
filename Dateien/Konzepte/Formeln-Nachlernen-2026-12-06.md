# Formeln nachlernen nach der Ernte 05.12.2026

Stand 06.12.2026. Frage Marcel: *„Passen wir Formeln und Interpolationen immer wieder an? Sammeln wir auch für
Sachwertfaktor, LZS, UK und Verkehrswerte aus Angebotspreisen, und können wir für den Sachwertfaktor eine
Formel anbieten, wenn wir es zurückrechnen können?"*

Kurzantwort: **Ja, ab jetzt automatisch.** `tools/formeln-nachlernen.mjs` lernt nach jeder Ernte alle
DealPilot-Formeln der Stufe N neu und behält eine neue Fassung nur, wenn sie gemessen gleich gut oder besser
ist. Der Sachwertfaktor besteht die Schwelle **nicht** (Zahlen unten), er wird deshalb nicht gebaut. Der
Angebotsabschlag lässt sich mit den heutigen Daten **nicht** regional zurückrechnen.

Letztes Neulernen davor: Commit `e0cbc3f90` (26.11.2026).

## 1 · Alt gegen neu je Formel

Vergleich: gespeicherte Kreuzvalidierung der alten Datei gegen die neue an den heutigen Daten. Toleranz 1 %
(Rundungsrauschen). Eine Kennzahl schlechter = alte Datei bleibt.

| Formel | Prüfmaß | alt | neu | Entscheidung |
|---|---|---:|---:|---|
| LZS (`lzs-naeherung.json`) | LOLO Median PP | 0,693 | 0,698 | **übernommen** (Median +0,7 % in der Toleranz, P90 besser) |
| | LOLO P90 PP | 1,718 | 1,691 | |
| | LOAO Median PP | 0,540 | 0,543 | |
| | Einsatzländer | BB BW HE NW RP SN | unverändert | Landesmittel: dieselben 9 Zellen |
| UK Fläche (`uk-naeherung.json`) | LOTO Median % | 2,014 | 2,014 | **behalten** (alte Datei) |
| | LOTO P80 % | 7,584 | 7,835 | schlechter, deshalb behalten |
| | LOTO P95 % | 17,337 | 17,337 | |
| | b (alle/Stadt/Land) | −0,213/−0,241/−0,213 | gleich | Formel inhaltlich identisch |
| WGFZ (`uk-wgfz-naeherung.json`) | LOTO Median % | 3,573 | 3,495 | **übernommen** (besser) |
| | LOTO P80 % | 9,398 | 9,238 | |
| | LOLO Median % | 3,517 | 3,405 | |
| | b alle / GWB | 0,494 / 0,498 | 0,495 / 0,500 | 89 statt 88 Kurven |
| Mietnäherung (`naeherung.json`) | Raster MAPE % | 8,6 | 8,6 | unverändert (nur Stand) |
| Mietmodell regional | Felder Median % (s) | 6,31 | 6,30 | gleich, **nicht angefasst** |
| Mietmodell Form | | | | **nicht angefasst** |
| SWF (Messung) | LOLO Median / P90 % | – | 14,4 / 32,0 | SWF = 1: 13,0 / 33,3, lohnt nicht |

Die Mietdateien pflegt der Mietspiegel-Strang nach jeder Mietspiegel-Ernte selbst („Ableitungen neu",
zuletzt `b58e7058b`), und seine Raster liegen nur lokal und waren während dieser Messung in Bearbeitung. Der
Unterschied alt/neu liegt im Rundungsrauschen. Deshalb kein Commit dieser Dateien hier.

Prüfer nach der Übernahme: `wertermittlung-pruefen` RC 0 (Ebene C 99 von 99 grün, **kein Neueinfrieren
nötig**), `uk-flaeche-pruefen` RC 0, `uk-wgfz-pruefen` RC 0, `irw-pruefen` RC 0.

## 2 · Gefundener Fehler: UK- und WGFZ-Ableiter sahen nicht alle Sätze

Am 26.11. wurde die UK-Formel nicht übernommen, weil „Stadt-Tabellen 53 → 23" fielen, Ursache offen.
**Ursache gefunden:** die Ableiter lasen nur Dateien mit dem Präfix `uk-` bzw. `uk-wgfz-`. Seit der Ernte
22.11. stehen UK-Sätze auch in gemischten Erntedateien (`ernte-bw-20261122.json` mit Freiburg, 29 Tabellen,
und Bruchsal; dazu `ernte-he-zggh-2026.json`, `ernte-sh-20261122.json`, `lzs-swf-uk-ulm-2026.json`,
`nachernte-2026-10-mv.json`, `sperren-sl-hb-2026-ernte-20261126.json`). Freiburg war vorher als Stützstelle
in `uk-flaeche-bw-2026.json` und ist mit der Ernte 22.11. als Wert in die Erntedatei gewandert. Seit heute
lesen beide Ableiter alle `SAATDATEIEN` nach Kennzahl (wie LZS und SWF schon immer). Mit dem alten Register
(Stand 03.11.) ergibt der neue Leser exakt die gespeicherten 172 Tabellen, mit dem heutigen 173.

## 3 · Sachwertfaktor-Näherung: nein

Marcel 06.12.2026: *„sachwertfaktor formel kannst du bauen wenn das genauer ist"*. Schwelle im Werkzeug:
Leave-one-Land-out Median UND P90 mindestens 25 % unter „kein Faktor" (SWF = 1).

Datenbasis: 743 Sachwertfaktoren EZFH/RDH (jüngster Jahrgang), 9.826 Rasterpunkte aus 132 Ausschüssen,
12 Ländern.

| Weg | Median | P90 | gegen SWF = 1 (13,0 / 33,3) |
|---|---:|---:|---|
| Formel (Sachwert, RND, Hausart, Stadt, Ost), LOLO | 14,4 % | 32,0 % | schlechter / −4 % |
| dieselbe, LOAO | 13,5 % | 29,6 % | −11 % P90 |
| Formel mit BRW, LOLO (nur Formeln mit BRW) | 13,4 % | 32,2 % | |
| Formel + Landeseffekt, LOAO | 11,7 % | 28,1 % | −10 % / −16 % |
| regional (Median der übrigen Ausschüsse im Regierungsbezirk, sonst Land), LOAO, Deckung 87 % | 8,9 % | 26,0 % | gegen 12,4 / 33,3 an denselben Punkten: −28 % / −22 % |

**Entscheidend ist, wo sie rechnen dürfte** (Gemeinde ohne SWF-Satz für EZFH/RDH oder nur mit Zugangssperre,
wie beim LZS): BY 1.836, RP 2.291, BW 891, SH 590, MV 581, SN 388, SL 52, HB 1 Gemeinden. In NI und NW,
wo der regionale Weg klar besteht (NI 7,5/21,7 gegen 14,9/42,6, NW 7,3/21,3 gegen 13,8/31,0), gibt es
**keine** solche Gemeinde, dort führt das Register überall einen Satz oder eine fachliche Sperre.

| Land mit Einsatzgemeinden | SWF = 1 | bester Weg | Ausschüsse mit Wert | Befund |
|---|---|---|---:|---|
| BY, SL, HB | – | nur LOLO-Formel | 0 | schlechter als SWF = 1 |
| RP | 35,1 / 46,8 | Formel LOLO 35,0 / 38,5 | 1 | keine Messung möglich |
| BW | 9,1 / 24,2 | alle Wege schlechter | 7 | nein |
| MV | 7,4 / 15,3 | alle Wege schlechter | 2 | nein |
| SN | 15,0 / 31,0 | Formel + Land 7,9 / 21,8 | 2 | zu dünn |
| SH | 15,2 / 27,5 | regional 3,2 / 8,6 (42 Punkte) | 3 | zu dünn |

Ergebnis: **kein Land** mit Einsatzgemeinden, in dem ein Weg die Schwelle mit mindestens 8 Ausschüssen
(Maßstab des LZS-Landesmittels) besteht. Nicht gebaut, CLAUDE.md unverändert („für SWF kein
Näherungswert"). Das Werkzeug misst die Einsatzdeckung und die Wege je Land ab heute bei jedem Nachlernen mit.

**Vorschlag, falls Marcel trotzdem will** (seine Entscheidung): Stufe N, im Bericht „Sachwertfaktor
abgeleitet aus der DealPilot-Formel (Median von n amtlichen Faktoren aus dem Regierungsbezirk), nicht amtlich,
typische Abweichung ±9 %, in 9 von 10 Fällen unter 26 %", Belastbarkeit −30 (wie Stufe M), immer mit dem Weg
zum Ausschuss. Rechnen dürfte sie heute praktisch nur in SH, SN und dem Norden von BW, und genau dort ist sie
nicht belegt.

## 4 · Verkehrswert aus Angebotspreisen (Stufe M): kein besserer Abschlag messbar

- **Rückrechnung am amtlichen Kaufpreis**: Staging führt `mb.angebot_kauf_messung` mit 106 Abrufen in nur
  23 Gemeinde×Objektart-Paaren. Davon hat genau **eines** (Wohnung, Konstanz 08335043) einen amtlichen
  ETW-Vergleichsfaktor im Register; IRW kommen in NRW zur Laufzeit von BORIS, keine dieser Gemeinden hat eine
  passende Wohnungsmessung. Für einen regional differenzierten Abschlag reicht das nicht.
- **Die laufende Ortsmessung** (`mb.angebot_abschlag_messung`, Staging): ETW 441 Messungen aus 6 Gemeinden,
  Median 18,3 %; Haus 42 aus 6, Median 25,0 %; MFH 1.576 aus 12, Median 15–21 %. Am Deckel 25 % stehen ETW 32 %, Haus 71 %,
  MFH 17 % der Messungen, keine unter 0 (der Code kappt auf 0 bis 25). Gemessen wird gegen den
  Ø-Kaufpreis der LZS- bzw. Rohertragsfaktor-Stichprobe des Ausschusses, also Bestandskaufpreise eines
  älteren Jahrgangs gegen heutige Angebote. Das ist kein reiner Verhandlungsabschlag.
- **Risiko:** `JahreswerteService` rechnet ab 15.01.2027 aus diesen Messungen den DealPilot-Marktdurchschnitt
  je Segment, sobald 20 verschiedene Ort×Satz-Messungen vorliegen (Staging heute 6/7/13). Auf Prod ist die
  Zahl nicht gemessen (Lesen auf Prod wurde in dieser Sitzung nicht freigegeben). Wird die Schwelle erreicht,
  ersetzt ein Wert um 18–21 % die recherchierten 5,8 %.
- Keine Verdrahtung. Kein externer Abruf.

## 5 · Entscheidungsfragen an Marcel

1. **SWF-Näherung:** gemessen nicht genauer, wo sie gebraucht würde. Bleibt es bei „kein Faktor, Weg zum
   Ausschuss"? (Empfehlung: ja, nach der nächsten großen SWF-Ernte in BW/SH/SN neu messen, das Werkzeug tut
   das automatisch.)
2. **Jährlicher Angebotsabschlag ab 15.01.2027:** die Ortsmessung vergleicht Bestandskaufpreise mit Angeboten
   und liegt bei 15–25 %. Soll die automatische Übernahme bis zur Prüfung ausgesetzt werden (z. B. MIN_N
   hoch oder nur Messungen mit Satz-Jahrgang = Angebotsjahr), oder soll ein Wert über 10 % nur mit
   Freigabe aktiv werden?
3. **Mietmodell-Dateien** pflegt weiter der Mietspiegel-Strang; das neue Werkzeug läuft sie mit, wenn die
   lokalen Raster da sind. Einverstanden?
