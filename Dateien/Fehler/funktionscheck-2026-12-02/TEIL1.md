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
| 8 | Küchenzuschlag aus dem Mietvertrag (MFH) | 25 € an WE 2 und in den Zusatzeinnahmen | ging verloren | **teilweise behoben v5710d** | An der Wohnung gemessen: `kueche_miete 25`, Ausstattung „Einbauküche“. Beim Nachreichen in ein bestehendes Objekt kommt er aber nicht in `ze_kueche_monat` (nur beim „Einheiten übernehmen“) → **offen**  → **behoben v5740**: `unterlagen-eingang.js` `_mvNachziehen` ruft jetzt auch `kuecheNachziehen` (exportiert aus `mfh-einheiten.js`). Gemessen an einer Kopie (2026-1290): Küche geleert, Mietvertrag WE 2 eingespielt, danach Teil Küche 85 € |
| 9 | Inventar aus dem Kaufvertrag (6.000 €) | Inventar-Box | nicht gelesen | **Fehler, behoben v5710d** | Gemessen: `inv_kueche 6000`, `moebl 6.000` |
| 10 | **Unterlagen nachreichen** (2 PDF in ein bestehendes Objekt) | Risiken und These der Erstauswertung bleiben | **Risiken geleert** (843 Zeichen → 0). These neu aus nur 2 Unterlagen, sagt „vollvermietet“, obwohl 2 Wohnungen leer sind. Gespeicherte Unterlagenliste hat danach 2 Einträge | **Fehler, Behebung siehe unten** | `object-actions.js` `_unterlagenZeilen` (v5610f-Regel „keine Risiken → alten Block entfernen“) |
| 11 | Quick-Boarding-Score | plausibel | 29 KRITISCH, Cashflow −2.424 €/Monat, DSCR 0,66, LTV 100 % | ok | Das Eigenkapital aus dem Profil (146.028 €) deckt nur die Nebenkosten. Kapitaldienst 6,66 % auf 1,28 Mio. € |
| 12 | Nicht umlagefähige Kosten im Quick Boarding | Abrechnung 12.500 €/Jahr | 20.962 €/Jahr (40 % nach Anlage 3) | Hinweis | Die Betriebskostenabrechnung „ändert keine Felder“, der Quick-Check rechnet mit dem Anlage-3-Ansatz. Entscheidung Marcel |
| 13 | Notar % | GNotKG | 0,8007 % | ok | |
| 14 | Staffel WE 6 | heutige Stufe | Ist 505 € (erste Stufe) | Testdaten | Meine Mieterliste nannte 505 € statt 565 €, die App folgt richtig der Liste |
| 15 | PDF-Testunterlagen im Repo | binär | git meldet „LF will be replaced by CRLF“ für die PDF | Hinweis | `.gitattributes` behandelt `Dateien/**/*.pdf` nicht als binär |

| 10b | Nachreichen nach v5710e, gemessen | Liste 11, Risiken und These bleiben | Liste 11, Risiken 843 Zeichen unverändert, These unverändert, Inventar 6.000 € gesetzt | **ok** | |
| 16 | Wirtschaftlicher Übergang aus dem Kaufvertrag | 01.03.2027 | stand auf dem Kaufdatum 15.01.2027 (AfA 2027 voll) | **Fehler, behoben v5710f** (Schema) | Von Hand gesetzt und gemessen: AfA 2027 = 22.862 × 10/12 = 19.051 € ✓ |
| 17 | Kaufnebenkosten | GrESt 6,5 % ohne Inventar, Makler 3,57 %, Notar und Grundbuch nach GNotKG | GrESt 83.460 € (= 6,5 % × 1.284.000), Makler 46.053 €, Notar 10.329 €, Grundbuch 5.298 €, zusammen 145.140 € | ok | BMF-Fenster Schritt 1 |
| 18 | Gebäude-AHK und AfA (Reiter, 80/20) | (1.284.000 + NK ohne Inventaranteil) × 80 % | 1.143.082 €, AfA 2 % = 22.862 €/Jahr | ok rechnerisch | Baujahr 1965 → 2 % richtig |
| 19 | **15-%-Grenze** | Sanierung netto gegen 15 % der Gebäude-AHK | Reiter (80 % Gebäude): Grenze 171.462 €, Sanierung netto 167.800 € → **unter der Grenze, sofort abziehbar**. Nach BMF (39,86 % Gebäude) Grenze 85.431 €, mit 20 % Bodenabschlag 111.215 € → **überschritten, anschaffungsnahe HK** | **Befund, Entscheidung Marcel** | Die Pauschale 80/20 im Reiter entscheidet hier die steuerliche Einordnung. Der Bodenrichtwert von 490 €/m² (1.450 m²) gibt amtlich 60 % Boden. Vorschlag: Warnhinweis, sobald BRW × Fläche über 20 % des Kaufpreises liegt |
| 20 | BMF-Arbeitshilfe | Ertragswert maßgebend bei MFH | Ertragswert, 39,86 % Gebäude. Varianten: Boden −15 % 48,88 %, Boden −20 % 51,89 %, Jacoby 55,74 %. Gebäude im Vertrag 511.802 / 627.619 / 666.268 / 715.702 € | ok (nachgerechnet) | Inventar-AfA 629 €/Jahr ((6.000 + 287) / 10) ✓ |
| 21 | BMF-Fenster Schritt 2 „AK aus Schritt 1“ | 1.428.853 € | 1.634.822 € (mit Sanierung und Inventar) | **Anzeige-Fehler, behoben v5710f** | Rechnung `_bmfAhk` war richtig |
| 22 | BMF: Miete für den Ertragswert | Wohnungen und Stellplätze | 6.390 € (ohne Stellplätze 225 €) | Hinweis, offen | „Aus Tab Miete übernehmen“ nimmt nur die Nettokaltmiete  → **behoben v5740**: Die Arbeitshilfe (Vorlage März 2026, KPA G40) fragt wörtlich den „monatlichen Gesamtrohertrag (sog. Nettokaltmiete) incl. Stellplätze“. `bmf_miete` = nkm + Stellplatzteil der Zusatzeinnahmen (`_bmfRohertragMonat`, `bmf-modal.js`). Gemessen 6.390 + 225 = 6.615 €. Küche, Werbefläche, Sonstiges nicht, die Arbeitshilfe nennt nur Stellplätze |
| 23 | Finanzierung | D1 Aussetzung 250.000 € mit Bausparrate 1.250 €, D2 Annuität 900.000 € | D2-Rate 4.312,50 € = 900.000 × 5,75 % / 12 ✓, Bausparrate 1.250 € im Stand ✓, D2 eingeschaltet ✓ | ok | Eigenkapital laut Profil 146.028 €, die Sanierung ist nicht finanziert (Testdaten) |
| 24 | Marktbericht Stufe 3 (Nr. 643) | Ertragswert für MFH | Vorläufiger Ertragswert 1.105.000 €, LZS 2,5 % (Stufe A, MFH, 2025), Mietspiegel-Vergleichsmiete 7,27 €/m², Ist 7,01 €/m² | ok | Profi-PDF 13 Seiten, 1,28 MB, kein Überstand in der Vorschau gemessen (keine Blattzelle mit scrollWidth > clientWidth, keine Zeile unter der Seitenkante) |
| 25 | Marktbericht Stufe 1 (Nr. 644) | | Profi-PDF 9 Seiten | ok | Der Zähler in der Kopfzeile blieb bei 14 frei, prüfen  → **kein Fehler**: Stufe 3 wurde um 12:55 auf demselben Objekt bezahlt (`ai_credits_log`, wev, external_ref 1b985c6d). Nach der Regel „schon bezahlt ≥ Zielstufe → nichts fällig“ (`routes/marktbericht.js` v1183) kostet die spätere Stufe 1 nichts, der Zähler bleibt zu Recht |
| 26 | **Kopfkarte gegen Stufe 3** | eine Aussage zum Preis | Kopfkarte: Marktwert 1.555.000 € (Angebotsindikation), „Deutlich unter Markt +20,5 %“, Marktmiete 9.883 €/Monat (9,43 €/m²). Stufe-3-Bericht: Ertragswert 1.105.000 €, Kaufpreis **16,7 % über** dem Wert, Vergleichsmiete 7,27 €/m² | **Widerspruch, Entscheidung Marcel** | Beim MFH führt laut Bericht das Ertragswertverfahren. Die Kopfkarte sollte dann nicht „deutlich unter Markt“ sagen |
| 27 | Miete-Reiter | Kappung, Mietpreisbremse, Potenzial | „Kappung 15 % in 3 Jahren · Vergleichsmiete bis fehlt“. Potenzial „ausgereizt · über dem Mietspiegel“, obwohl die Ist-Miete 7,01 €/m² unter der Vergleichsmiete 7,27 €/m² liegt | **offen, nicht tief geprüft** | Screenshot Reiter Miete  → **behoben v5740**: „ausgereizt · über dem Mietspiegel“ ist die Legende der Hauskacheln. Die Kacheln zeigten AUSGEREIZT auch ohne Vergleichsmiete (Stand vor dem Mietspiegel, daher „Vergleichsmiete bis fehlt“) und bei Staffel/Index. Jetzt „OHNE VERGLEICH“ bzw. „LAUT VERTRAG“ (`miete-demo.js` daten(), `miete-max.js` Feld `vertrag`). Mit geladenem Mietspiegel gemessen: 13 Potenzial, 2 leer, WE 6 laut Vertrag, Vergleichsmiete bis 8,43 €/m² |
| 28 | Umlagefähige Kosten | aus der BK-Abrechnung 49.870 €/Jahr | Reiter Miete „Umlagefähige Kosten / Monat 0“ | Hinweis | Die BK-Abrechnung „ändert keine Felder“ (bewusst?)  → **behoben v5740/v5740a**: (1) Ursache der 0: `quick-check.js` setzte `umlagef` aus den umlagefähigen Kosten (V187) und gleich danach wieder auf 0 (V63.31). Cashflow und Steuer neutral (nk_umlf = einnahmen_nk), falsch waren Warmmiete und Anlage-V-Zeilen. (2) Die BK-Abrechnung des ganzen Hauses bietet jetzt „Umlagefähige Kosten / Jahr“ an (nie vorgehakt), eine ausgewiesene Grundsteuer getrennt. Gemessen: 49.870 € → 45.950 € + Grundsteuer 3.920 € |
| 29 | Quick-Boarding-Score gegen Objekt-Score | nachvollziehbar | QB 29 KRITISCH, Objekt: Investor Deal Score 49 SCHWACH (Investment 69 bis 72, Finanzierung 45) | ok, begründet | Das Objekt kennt beide Darlehen, das Eigenkapital und die Marktdaten |
| 30 | AfA-Erstjahr im State | aktuell | `State._afa_year1_factor`/`_relDate` bleiben stehen, wenn der neue Faktor 1 ist (calc.js ~1662) | Kleinigkeit, offen | Nur Anzeige bzw. Folgeleser  → **behoben v5740**: Faktor und Datum werden vor jedem Lauf zurückgesetzt (`calc.js` V268-05). Gemessen: Übergang 01.01.2027 → Faktor 1, zurück auf 01.03.2027 → 0,833 |

## Ausgerollt

- **Staging:** v5710 bis v5710f, Zweig `staging` bis `5f44ff2cf`. Backend mit Leseschema neu gebaut, Sicherung `haupt-20261202-1224-vor-v5710.sql.gz`.
- **Prod:** dieselben 7 Commits per Cherry-pick auf `main` (`d6d1b25a4` … `f459b40dc`). Backend neu gebaut, Sicherung `haupt-20261202-1300-vor-v5710.sql.gz`. Gemessen: Schema im Container, `object-actions.js` mit v5710e ausgeliefert. Keine Daten auf Prod geändert.

## Offen

- 2026-1216 (fehlerhafter Lauf 3) auf „Verloren“ setzen. Mein Klick auf die Karte öffnete das Objekt nicht, Marcel bitte von Hand.
- Punkte 19 und 26 brauchen Marcels Entscheidung.
- Punkte 8, 22, 27, 28 und 30 sind mit v5740/v5740a behoben (Staging `a1fa0b235`, `d5c482e6f`, Prod `4683c3d75`, `393110f3c`), Punkt 25 ist kein Fehler.
- Nicht geprüft:
  - Marktbericht Stufe 2 (Kontingent geschont)
  - RND-Kern im Detail (keine Modernisierung eingetragen, `afa_rnd_jahre` leer)
  - Zielbild und Sanierungsplan je Wohnung
  - Bewirtschaftung im Einzelnen
- Profi-PDF nicht als Datei abgelegt. Ein Download in Marcels Download-Ordner hätte eine Rückfrage gebraucht. Gemessen per Abruf: Status 200, `application/pdf`.

