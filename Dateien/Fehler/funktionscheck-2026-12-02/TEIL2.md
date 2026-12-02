# Funktionscheck Teil 2 · 02.12.2026 · Steuer, Belege, Ablage, Bestand, ViVi, WEG-Unterlagen

Staging, Demo-Konto. Ausgangsobjekt **2026-1217** (`1b985c6d…`, Kauf 2027, aus Teil 1, unverändert gelassen).
Für Bestand und Belege braucht es vergangene Jahre, deshalb eine **Kopie 2026-1291** (`fa43cc7b-84d6-4fa0-b964-1fc641787b36`)
mit Kauf 15.01.2026, Übergang 01.03.2026, Auszahlung beider Darlehen 03.2026 (sonst 03.2027 aus der Vorlage).
Sicherung vorher: `/root/backups/obj-1b985c6d-vor-teil2-20261202.tsv`, Feldvergleich mit `/root/ftvgl.sh`.
Testbelege erfunden: `Dateien/Demos/Testobjekt-MFH16-2026-12-02/erzeugen-belege-2026.cjs` (und `-2027`), 9 PDF.

| # | Prüfpunkt | Erwartung | Ist | Ergebnis | Beleg |
|---|---|---|---|---|---|
| 1 | Steuerzeitraum anlegen (Modal „Steuerzeiträume verwalten“) | neuer Zeitraum ab 01.08.2027, zvE 140.000, Zusammenveranlagung, KiSt 9 % | angelegt, Liste sortiert, Toast | ok | Modal; Spalte Kirchensteuer schneidet „9 % (übrige Län…“ ab (Optik, klein) |
| 2 | Gesamtveranlagung | Steuer eines Jahres auf zvE + Ergebnis der früher gekauften Objekte, Zeitraum mit eigener Veranlagung | 2027: ESt 48.364 € auf 75.000 + 60.665 (Bestandssaldo) = `Tax.steuerLast` genau; Steuereffekte 2027/28/29 (+3.103 / −216 / −1.009 €) am echten Kern nachgerechnet, 2028 mit Splitting und KiSt 9 % | ok | `_dpBestandSaldo`, `Tax.steuerLast` |
| 3 | Grenzsteuersatz-Feld | Satz des Steuerjahres | zeigt 47 % = Satz auf 75.000 (Steuerjahr 2027) ohne Bestandssaldo, bewusst so (v1398, Text unter dem Feld) | ok (bewusst) | tax.js 3289 ff. |
| 4 | Objekt komplett gespeichert | Kopie gleich Original | 3.469 / 3.467 Blätter, Unterschied nur Kauf-/Übergangsdatum, Seq, abgeleitete Kennzahlen | ok | `/root/ftzwei.sh` |
| 5 | Öffnen ändert Eingaben? | nein | nur `_potenzial` (186 Blätter, jetzt MIT Neuvermietung, Fix v5700) und `_mb_state` | ok | Feldvergleich |
| 6 | Belege je Jahr, Objekt mit Kauf in der Zukunft | Jahre anlegbar | „Noch keine Steuerjahre“, Belege erst ab dem Kaufjahr, wenn es läuft | Hinweis | Objekt 2026-1217 |
| 7 | 7 Belege 2026 einlesen | Beträge brutto, Kategorie, Steuerjahr | Grundsteuer 2.722,50, Versicherung 3.440,00, Heizung 1.838,55 (4 Pos.), Bad 14.922,60, Verwaltung 5.712,00 (2 Pos.), Rauchmelder 360,57 alle richtig; Bad „prüfen“ (zwei Lesungen 14.922,60/14.922,50) | ok | Prüffenster |
| 8 | Zinsbescheinigung / Jahreskontoauszug der Bank | wird gelesen, Zinsen geprüft | **als „persönlich · nicht ausgelesen“ gesperrt**, weil „Kontoauszug“ im Titel steht | **Fehler, behoben v5760** | unterlagen.js PERSOENLICH; nach Fix: 34.979,17 € gelesen, `zinsPruefung(2026)` „ganzes Jahr belegt, 34.979,17 von 36.141,46 laut Tilgungsplan“, angesetzt |
| 9 | Original aufbewahren (Häkchen an) | Belege in der Ablage | **0 Dateien abgelegt**; Text sagte „Belege werden nicht gespeichert“ neben dem Häkchen | **Fehler, behoben v5760** | nach Fix: `06-zinsbescheinigung-2026.pdf ; Belege ; 2026 ; beleg` |
| 10 | Ganzes Steuerjahr herunterladen | ZIP eines Jahres | gab es nicht, nur Datei für Datei | **ergänzt v5760** | ZIP gemessen: `Ablage Musterallee 16 2026.zip`, PDF darin entschlüsselt (%PDF-, 6.047 Byte); Knopf im Reiter Ablage „Herunterladen (ZIP)“ mit Jahr, in „Meine Dokumente“ je Jahr „Alle herunterladen“; Bild `t2-01-ablage-zip.jpg` |
| 11 | Einzelne Datei löschen | weg, Abruf 404 | 2 → 1 Dateien, Abruf danach 404 | ok | |
| 12 | Eingangsfenster zweimal geöffnet | ein Fenster | drei gestapelte `#oabi-ov` mit gleicher ID, Schließen traf nur eines | **Fehler, behoben v5760** | nach Fix 1 Fenster |
| 13 | **Pauschale und Belege im selben Jahr** | keine Doppelung | „Nicht umlagefähige Nebenkosten“ 18.808 € (App-Pauschale aus hg_nul: Verwaltung + Instandhaltung) bleibt stehen, Belege für Verwaltung 5.712 und Erhaltung 17.122 kommen dazu: WK ohne AfA 18.808 → 47.805 € | **Entscheidung Marcel** | tax.js 1741 ff., dpWkUebernehmen; Vorschlag unten |
| 14 | Umlagefähige Belege (Grundsteuer, Versicherung) | WK nur mit Gegenbuchung der Umlage | 6.162,50 € als „Sonstige Betriebskosten“ abgezogen, Einnahmen zeigen nur Kaltmiete (nk_umlf/einnahmen_nk 0) | **Entscheidung Marcel** | Block E der Anlage V |
| 15 | Gewonnen / Bestand | Ankauf-Stand festgeschrieben | „Ankauf-Stand automatisch festgeschrieben zum 01.03.2026“, Ist/Soll-Umschalter, Objekt-Cockpit | ok | Deal-Aktion |
| 16 | ViVi Vorschau (ohne Anlegen) | alles drin | 16 Einheiten, 14 Mietverhältnisse, 2 leer, 2 Darlehen (Tilgungsersatz 250.000 / Annuität 900.000), Staffel mit künftigen Stufen, Index als `indexed_rent` | ok | `/vivi/objekt/:id/vorschau` |
| 17 | ViVi Küche und Stellplätze | gehen mit | Stellplatzmiete 225 € mit Hinweis „geht nicht mit“; **Küchenzuschlag (WE 2, 7, 12) geht ohne Hinweis nicht mit** | Befund | nutzlast |
| 18 | ViVi Anlegen | | nicht ausgeführt: Testkonto hat Einheiten-Limit (wissen 30.11.), 16 Einheiten würden halb anlegen; Rückweg am 30.11. gemessen (34 Felder gleich) | offen | |
| 19 | WEG-Protokoll + Wirtschaftsplan in ein MFH | erkannt, nichts still übernommen | beide erkannt, Sonderumlage 2 × 48.000 (ganzes Haus) und Hausgeld nicht vorgehakt; kein Hinweis, dass das Objekt als MFH ohne WEG geführt ist | ok / Hinweis | Eingang |
| 20 | Wirtschaftsplan Summe umlagefähig | 11.240 € (3.440 + 6.000 + 1.800) | **9.240 €** Gesamtplan, obwohl die Positionen richtig gelesen sind (Einzelplan 703 € stimmt) | **Fehler, offen** | KI-Summe `gesamt.umlagefaehig_jahr_eur` wird nicht gegen die Positionen geprüft |
| 21 | „Gespeichert“ und Verlassen der Seite | keine Rückfrage | nach saveObj „Gespeichert · gerade eben“, trotzdem „Seite verlassen?“ | Befund | |

## Behoben (v5760, Staging a45389a17)
- `frontend/js/unterlagen.js`: Darlehenskonto-Auszug nicht mehr als persönliche Unterlage gesperrt (6 Fälle geprüft).
- `frontend/js/beleg-import.js`: Häkchen „Original aufbewahren“ gilt für Belege, Ablage mit Steuerjahr, Verknüpfung im Verlauf, Satz im Prüffenster richtet sich nach dem Häkchen.
- `frontend/js/dateiablage.js`, `frontend/js/ablage-explorer.js`: ZIP je Jahr bzw. Ordner.
- `frontend/js/object-actions.js`: kein doppeltes Eingangsfenster.

## Vorschlag zu 13 und 14 (Entscheidung Marcel)
Sobald für ein Jahr Belege zu Verwaltung oder Erhaltung übernommen sind, die Pauschale „Nicht umlagefähige Nebenkosten“ dieses Jahres nicht mehr zusätzlich ansetzen (oder mit Hinweis zum Abwählen). Umlagefähige Belege nur abziehen, wenn die Umlage als Einnahme steht, sonst mit Hinweis.

## Co-Pilot, 10 Fragen am Objekt 2026-1291 (Bestand)

| Frage | Antwort | Ergebnis |
|---|---|---|
| Kaufpreis, Übergang | 1.290.000 €, 01.03.2026 | richtig |
| Wohnungen, Leerstand | 16, leer WE 3 und WE 11 | richtig |
| Staffel / Index | WE 6 Staffel, WE 9 Index § 557b | richtig |
| Schuldzinsen 2026 laut Zinsbescheinigung | „kann ich nicht abrufen“, nennt 36.141 € aus dem Tilgungsplan | **Lücke**: angesetzte Belegzinsen 34.979,17 € kennt er nicht |
| Darlehen | 250.000 € 3,95 % … (Liste) | richtig im Anfang |
| AfA 2026 | 19.051 € | richtig |
| Erhaltung 2026 aus Belegen | „liegt nicht vor“ | **Lücke**: 17.121,72 € aus 3 Rechnungen stehen in „Belege je Jahr“ |
| Nettokaltmiete | 6.390 € | richtig |
| 15-%-Grenze | Sanierung 199.682 € über der Grenze | passt zur BMF-Sicht aus Teil 1, widerspricht der Pauschale 80 % im Reiter Investition (Teil 1, offen) |
| Sonderumlage laut Protokoll | keine Angabe | richtig, Protokoll war nicht übernommen |

Befund: Die Steuerwerte je Jahr (Belege, angesetzte Zinsen, Overrides) reisen nicht im Co-Pilot-Kontext mit.

## Prüfer und Ausrollen
- `steuerjahr-pruefen` 43 grün, `sonderumlage-pruefen` 30/30, `flow-berechnen-pruefen` RC 0, `vorschau-pruefen` sauber, `score-ketten-pruefen` 216 gleich, `buster-ebenen-pruefen` sauber.
- Staging a45389a17 + 29b11bc77, Prod per Cherry-pick 27d6ee985 (nur Frontend, `unterlagen.js` mit DARLEHENSKONTO ausgeliefert gemessen).

## Offen
- 13/14 Pauschale gegen Belege, umlagefähige Belege: Entscheidung Marcel.
- 17 ViVi Küchenzuschlag geht ohne Hinweis nicht mit.
- 18 ViVi Anlegen nicht ausgeführt (Abo-Limit des Testkontos).
- 20 Wirtschaftsplan: Summe umlagefähig gegen die Positionen prüfen.
- 21 „Seite verlassen?“ nach dem Speichern.
- Co-Pilot ohne Steuerwerte je Jahr.
- CSV, Excel-Export, .dpkt-Sicherung nicht mehr geprüft (Zeit). Schnittstelle nur über `flow-berechnen-pruefen`.
- Testobjekte: 2026-1217 unverändert bis auf neu gerechnetes `_potenzial`; Kopie 2026-1291 (gewonnen, Belege 2026) bleibt als Bestandsobjekt stehen. Steuerzeitraum ab 01.08.2027 (Zusammenveranlagung, 140.000 €) im Demo-Konto angelegt, gilt kontoweit.
