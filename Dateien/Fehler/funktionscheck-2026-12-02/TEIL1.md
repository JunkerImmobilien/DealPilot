# Funktionscheck 02.12.2026 · Teil 1 · Anlage bis Berichte

Staging, Demo-Konto info@, Objekt **2026-1217** `1b985c6d-dc39-4e15-a739-8cdba4f60119` (Musterallee 16, 33613 Bielefeld).
Testunterlagen (erfunden): `Dateien/Demos/Testobjekt-MFH16-2026-12-02/` mit 12 PDF und dem Erzeuger `erzeugen-mfh16.cjs`.

Eckdaten: MFH, Baujahr 1965, 16 Wohnungen auf 1.048 m², 4 Stellplätze (einer leer) und 2 Garagen, Grundstück 1.450 m².
- Kaufpreis 1.290.000 €, davon Inventar (Küchen) 6.000 €.
- Ist-Miete 6.390 € Wohnungen, dazu 225 € Stellplätze und 85 € Küchenzuschläge (Faktor 16).
- WE 3 steht leer und ist sanierungsbedürftig, WE 11 steht leer.
- Mietverträge: WE 6 Staffel, WE 9 und WE 14 Index, WE 2, 7 und 12 mit Küche.
- Sanierungsangebot 199.682 € brutto.
- Finanzierung: Annuitätendarlehen 900.000 € (3,75 %, 2 %, 10 Jahre) und Tilgungsaussetzungsdarlehen 250.000 € (3,95 %, 15 Jahre) mit Bausparvertrag (Sparrate 1.250 €).

## Warum das Quick Boarding viermal lief

Das lag an meinem Vorgehen, nicht daran, dass die App beim Import ausgefallen wäre. Jeder Lauf deckte aber einen echten Fehler der App auf. Ich habe ihn behoben, auf Staging ausgerollt und dann neu eingelesen, damit das Testobjekt sauber entsteht:

1. **Lauf 1** (nicht gespeichert): Die beiden Darlehen vermischten sich in Darlehen I. → v5710
2. **Lauf 2** (nicht gespeichert): 2 von 3 Mietverträgen blieben ohne Einheit. → v5710a
3. **Lauf 3** (gespeichert als 2026-1216):
   - Das Quick Boarding rechnete mit Tilgung 0. → v5710b
   - Beim Speichern wurden aus 16 Wohnungen 14, und Darlehen I bekam den Mischzins. → v5710c
4. **Lauf 4** (gespeichert als **2026-1217**): Der Stand ist sauber, das ist das Testobjekt.

2026-1216 ist fehlerhaft. Es wird auf „Verloren“ gesetzt, nicht gelöscht.

## Befunde

| # | Prüfpunkt | Erwartung | Ist (vorher) | Ergebnis | Beleg / Stand |
|---|---|---|---|---|---|
| 1 | Zwei Darlehensverträge im Import | Annuität und Aussetzung getrennt | Beide in Darlehen I, halb überschrieben: Summe 250.000 und Zins 3,95 % der Aussetzung, Tilgung 2 % der Annuität | **Fehler, behoben v5710** | `dokument-import.js` `_abgleichAllg`, `object-actions.js` `mergeDokument`. Jetzt Aussetzung → Darlehen I mit Bausparvertrag, Annuität → Darlehen II |
| 2 | Bausparvertrag aus dem Angebot | Summe, Sparrate, Zinsen, Nummer | Schema las sie nicht | **Fehler, behoben v5710** | `dokumentSchemas.js` darlehensvertrag |
| 3 | Darlehen II eingeschaltet, wenn Werte kommen | Haken an | Werte im ausgeblendeten Block, rechnete nicht (betraf auch KfW) | **Fehler, behoben v5710** | `object-actions.js` `_wertSchreiben` |
| 4 | Mietvertrag → Einheit | WE 6, 9, 2 zugeordnet | Nur WE 9 | **Fehler, behoben v5710a** | „1. OG Mitte“ passte auf zwei Wohnungen, jetzt entscheidet die Wohnfläche. Meine erste Diagnose in v5710 (Nummer „WE 6“ gegen „6“) war falsch und ist im Commit v5710a zurückgenommen |
| 5 | Quick Boarding mit zwei Darlehen | gewogener Zins und Tilgung | 3,95 % / Tilgung 0 | **Fehler, behoben v5710b** | Jetzt 3,79 % / 2,87 % (Bausparrate zählt als Tilgung) |
| 6 | Speichern aus dem Quick Boarding: Einheiten | 16 Wohnungen, 1.048 m², 6.390 € | **14 Wohnungen, 912 m², 5.460 €.** WE 7 ging in WE 6 auf, WE 11 (leer) in WE 10, und die Miete von WE 10 zählte als Leerstand | **Fehler, behoben v5710c** | `mfh-einheiten.js` `vorbelegen`: mit Nummer entscheidet nur die Nummer, nicht die Lage |
| 7 | Speichern aus dem Quick Boarding: Zins Darlehen I | 3,95 % | 3,79 % (Mischzins zurückgeschrieben) | **Fehler, behoben v5710c** | |
| 8 | Küchenzuschlag aus dem Mietvertrag (MFH) | 25 € an WE 2 und in den Zusatzeinnahmen | ging verloren | **teilweise behoben v5710d** | An der Wohnung gemessen: `kueche_miete 25`, Ausstattung „Einbauküche“. Beim Nachreichen in ein bestehendes Objekt kommt er aber nicht in `ze_kueche_monat` (nur beim „Einheiten übernehmen“) → **offen** |
| 9 | Inventar aus dem Kaufvertrag (6.000 €) | Inventar-Box | nicht gelesen | **Fehler, behoben v5710d** | Gemessen: `inv_kueche 6000`, `moebl 6.000` |
| 10 | **Unterlagen nachreichen** (2 PDF in ein bestehendes Objekt) | Risiken und These der Erstauswertung bleiben | **Risiken geleert** (843 Zeichen → 0). These neu aus nur 2 Unterlagen, sagt „vollvermietet“, obwohl 2 Wohnungen leer sind. Gespeicherte Unterlagenliste hat danach 2 Einträge | **Fehler, Behebung siehe unten** | `object-actions.js` `_unterlagenZeilen` (v5610f-Regel „keine Risiken → alten Block entfernen“) |
| 11 | Quick-Boarding-Score | plausibel | 29 KRITISCH, Cashflow −2.424 €/Monat, DSCR 0,66, LTV 100 % | ok | Das Eigenkapital aus dem Profil (146.028 €) deckt nur die Nebenkosten. Kapitaldienst 6,66 % auf 1,28 Mio. € |
| 12 | Nicht umlagefähige Kosten im Quick Boarding | Abrechnung 12.500 €/Jahr | 20.962 €/Jahr (40 % nach Anlage 3) | Hinweis | Die Betriebskostenabrechnung „ändert keine Felder“, der Quick-Check rechnet mit dem Anlage-3-Ansatz. Entscheidung Marcel |
| 13 | Notar % | GNotKG | 0,8007 % | ok | |
| 14 | Staffel WE 6 | heutige Stufe | Ist 505 € (erste Stufe) | Testdaten | Meine Mieterliste nannte 505 € statt 565 €, die App folgt richtig der Liste |
| 15 | PDF-Testunterlagen im Repo | binär | git meldet „LF will be replaced by CRLF“ für die PDF | Hinweis | `.gitattributes` behandelt `Dateien/**/*.pdf` nicht als binär |

## Noch zu prüfen bzw. offen

Steht unten, sobald gemessen.
