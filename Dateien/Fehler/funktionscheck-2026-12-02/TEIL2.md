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
- ~~17 ViVi Küchenzuschlag geht ohne Hinweis nicht mit.~~ erledigt v5770 (Hinweis)
- 18 ViVi Anlegen nicht ausgeführt (Abo-Limit des Testkontos).
- ~~20 Wirtschaftsplan: Summe umlagefähig gegen die Positionen prüfen.~~ erledigt v5770
- ~~21 „Seite verlassen?“ nach dem Speichern.~~ erledigt v5770b
- ~~Co-Pilot ohne Steuerwerte je Jahr.~~ erledigt v5770
- ~~CSV, Excel-Export, .dpkt-Sicherung nicht mehr geprüft (Zeit).~~ geprüft v5770c, siehe Nachtrag. Schnittstelle nur über `flow-berechnen-pruefen`.
- Testobjekte: 2026-1217 unverändert bis auf neu gerechnetes `_potenzial`; Kopie 2026-1291 (gewonnen, Belege 2026) bleibt als Bestandsobjekt stehen. Steuerzeitraum ab 01.08.2027 (Zusammenveranlagung, 140.000 €) im Demo-Konto angelegt, gilt kontoweit.


## Nachtrag v5770 (02.12.2026 nachmittags): offene Punkte abgeschlossen

Staging `26ffcd38a`, `ba80d89c0`, `10e30811a`, `15b57b38a` · Prod `dc6bb7b7b` (Backend neu gebaut, vorher `haupt-20261202-1400-vor-v5770.sql.gz`).

| Nr. | Prüfpunkt | Ursache | Behebung | Nachweis |
|---|---|---|---|---|
| 20 | Wirtschaftsplan Summe umlagefähig 9.240 statt 11.240 € | `dokument-import.js` `_hausgeldBasis` nahm die KI-Summenzeile `umlagefaehig_jahr_eur` ungeprüft | `_ulAusPositionen`: sind ALLE Positionen eingestuft und beziffert (Einzel- bzw. Gesamtebene), zählt ihre Summe; Abweichung > 1 € ersetzt die Summenzeile, Herleitung nennt beide Zahlen. Unvollständige Positionen ändern nichts | echter Kern im vm: 9.240 → 11.240; richtige Summe unverändert; eine Position ohne Einstufung → 9.240 bleibt; ETW × MEA 10 % → 1.124 |
| 21 | „Seite verlassen?“ nach dem Speichern | (a) nur `performSave` setzte das Dirty-Kennzeichen zurück, `saveObj` aus Statuswechsel, Ablage, Dokumentweiche nicht; (b) gemessen: schon die LEERE App stand nach dem Laden auf ungesichert, `objekt-bloecke.js` `stichtag()` füllt `wertermittlungsstichtag` und feuert ein input-Ereignis | `storage.js`: jeder erfolgreiche `saveObj` ruft `dpMarkClean(Startzeit)`; der Tracker zählt nur echte Eingaben (`isTrusted`) | Staging: leere App nicht mehr ungesichert; getippte Eingabe in 2026-1291 → ungesichert, `saveObj` → gesichert, Neuladen ohne Dialog; DB-Vergleich nur Zeitstempel |
| 17 | ViVi Küchenzuschlag ohne Hinweis | `viviMapping.js` `miete()` kannte nur den Stellplatz | Vorschau nennt den Zuschlag je Mietverhältnis, Hinweis „geht nicht mit, in ViVi als Ausstattung Sonstiges nachtragen“ | `nachVivi` mit den echten Daten 2026-1291: WE 2 25 €, WE 7 30 €, WE 12 30 €; `vivi-pruefen` 388 grün |
| Co-Pilot | kannte die Steuerwerte je Jahr nicht | `routes/ai.js` `_copilotObjektwissen` gab nur Unterlagen, Potenzial, To-dos mit | `_copilotSteuerJahre`: `tax_records` Vorjahr bis nächstes Jahr, `_tax_overrides` je Jahr in Wörtern der Anlage V, Belege der Ablage je Jahr | dieselben Fragen erneut: Schuldzinsen 2026 laut Zinsbescheinigung **34.979,17 €**, Erhaltung 2026 aus Belegen **17.121,72 €**, angesetzte Beträge 2026 vollständig; `prompt-lecks` und `ki-deckel` grün |
| Excel | zwei Darlehen | `_buildXlsxRowForObject` las nur Darlehen I: 900.000 € Fremdkapital fehlten | Spalten Darlehen_Art, Darlehen_2, Darlehen_2_Art, Zins_2_pct, Tilgung_2_pct, Bindung_2_J, Bank_2, Bausparvertrag_Summe, Bausparvertrag_Rate_Monat | Staging: 250.000 Tilgungsaussetzung + 900.000 Annuität 3,75 % / 2 % / 10 J, Bausparvertrag 250.000 / 1.250 € |
| CSV | Portfolio-CSV Baujahr leer | `portfolio-export.js` Spalte las `daten.bj`, das Feld heißt `baujahr` | Spalte auf `daten.baujahr` | Staging: 1965 |
| .dpkt | Sicherung und Import | | geprüft, nichts geändert | Paket 2026-1291: `daten` 404 Felder, gleich dem Server; Einheiten 16, Verträge unbefristet/Staffel/Index, Küchen 2/7/12, beide Darlehen, `_tax_overrides`. Import über `importJSON` → **2026-1292**, 404 Felder gleich, nur `_obj_seq` neu; danach auf „Verloren“ gesetzt (`setStatus('lost')`) |

**Befunde ohne Änderung:**
- Die .dpkt trägt die Ablage nur als Liste (Name, Ordner, Download-Verweis), nicht die Dateien selbst. Nach einem Import hat das neue Objekt keine Belege in der Ablage; die Steuerwerte rechnen aus den Daten (`_tax_overrides`) weiter. Ob die Dateien in die Sicherung gehören (Größe), ist eine Produktentscheidung.
- Excel-Spalte Vertragsart nennt bewusst nur die häufigste Art (v2086); bei Gleichstand die erste („unbefristet (1 von 16)“, obwohl auch Staffel und Index erfasst sind).
- Portfolio-CSV führt keine Darlehensspalten (flache Auswahl, LTV steht darin).
- Die Sicherung eines Objekts fragt vor dem Schreiben mit `confirm`, ob ein veralteter Stand erst aktualisiert werden soll (`standPruefenUndFragen`); beim Messen per Skript blockierte das den Tab.
- Prod nur über die ausgelieferten Dateien und den Container nachgemessen (Buster, Funktionen im Image, Backend gesund), kein Browserlauf auf Prod.

Testobjekte: 2026-1217 unverändert (Version 16), 2026-1291 nur `_jahresstaende`/`_at` mit neuem Zeitstempel (Sicherungen `/root/backups/obj-*-vor-fc3-20261202.tsv`), Kopie 2026-1292 verloren.

## Nachtrag 03.12.2026: umgesetzt (Marcel 03.12.: „da musst du eine Lösung finden, dass es passt“)

| Nr. | Was | Lösung | Nachweis |
|---|---|---|---|
| 13 | Pauschale und Belege doppelt | **umgesetzt v5800.** Belege ersetzen je Kostenart ihren Teil der Pauschale nk_n_umlf: Verwaltung (hausverwaltung, nk_n_umlf) bis zum Anlage-3-Anteil, bei der ETW das ganze Hausgeld; Erhaltung über dem Sanierungsplan gegen den Rest (nur Haus). Leerstand und Erbbauzins bleiben pauschal. Steuerformular zeigt „Pauschale …, davon … durch Belege ersetzt“ bzw. „aus Belegen“. | `pauschale-belege-pruefen.mjs` 18 grün, mit den Zahlen von 2026-1291: Gruppe Verwaltung/Erhaltung/Pauschale 41.642 → 24.116 € (Rest 1.282 € = Leerstandsanteil) |
| 14 | Umlagefähige Belege ohne Umlage | **umgesetzt v5800.** Grundsteuer/Versicherung nach nk_umlf (Zeile 75), wenn das Objekt umlegt (umlagef, hg_ul oder ul_sonst > 0), sonst wie bisher betr_sonst. einnahmen_nk folgt nk_umlf, solange nicht selbst eingetragen. Ein Beleg ersetzt die Umlage-Pauschale nur bis zu ihrer Höhe (dpWkBelegNeu). | Prüfer Teil E: 6.162,50 € Belege, Umlage 6.162,50 €, Ergebnis neutral |
| .dpkt | Ablage nur als Liste | **umgesetzt v5800a.** Je Objekt `ablage` mit Inhalt (base64, vom Server entschlüsselt), Grenze 50 MB, Import legt die Dateien ins neue Objekt (Quelle „sicherung“). Format bleibt JSON, Verschlüsselung mit Passwort deckt die Dateien mit ab. | `sicherung-ablage-pruefen.mjs` 18 grün; **Browser-Abnahme offen** |
| 17 | Küchenzuschlag nach ViVi | **umgesetzt v5800a.** amenity other „Küche“, Rückweg kuecheMiete() in kueche_miete / ze_kueche_monat, Jahresmiete zählt ihn. | vivi-pruefen K1–K8 (395 grün); live Staging: Testobjekt ETW 30 € → ViVi → zurück 30 €, Projekt prj_0PWXM53b98oT danach gelöscht (204, GET 404) |

Testobjekte 2026-1216 (mit 12 Ablage-Dateien), 2026-1290 und 2026-1292 auf Staging gelöscht (Marcel 03.12.), Sicherung `/root/backups/obj-testobjekte-1216-1290-1292-vor-loeschen-20261203.tsv` und `dateien-2026-1216-vor-loeschen-20261203.tsv`. 2026-1217 und 2026-1291 bleiben als Prüfobjekte.
