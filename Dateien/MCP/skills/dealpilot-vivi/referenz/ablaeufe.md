# Abläufe im Einzelnen

Werkzeuge mit Namen in `code` gehören zum Connector DealPilot. „Connector ViVi“ meint die Werkzeuge des eigenen Connectors von ViVi, ihre Namen nimmst du so, wie der Connector sie anbietet.

## 1 · Nebenkostenabrechnung prüfen

**Ziel:** Bevor die Abrechnung an die Mieter geht, prüfen, ob Kosten, Schlüssel und Vorauszahlungen stimmen. Die Abrechnung mit Mieterbrief erstellt ViVi selbst (Bereich Nebenkostenabrechnung in ViVi).

1. `objekte_liste` → Objekt, `einheiten_lesen` (id) → Wohnungen mit Fläche, vermietet oder leer.
2. `vivi_einheiten` (id) → je Mietverhältnis Beginn, Ende, Nebenkosten-Vorauszahlung je Monat. Mieterwechsel im Jahr: Zeitanteile nach Tagen.
3. Kosten des Jahres:
   - mit Connector ViVi: Kosten des Objekts im Abrechnungsjahr je Kostenart.
   - sonst `vivi_belege` (id, jahr) → `kostenarten` mit Posten. `belege` (Belegliste) nur für den Zahlstatus, nicht addieren.
4. `bewirtschaftung_lesen` (id) → umlagefähig und nicht umlagefähig, Grundsteuer, Versicherung, bei WEG das Hausgeld. `belege_liste` (id, jahr) für die Belege in DealPilot mit Merkmal umlagefähig (braucht das Häkchen „Belege und Unterlagen lesen“ der Verbindung, sonst sagen und ohne weitermachen).
5. Zuordnen nach den Kostenarten der Betriebskostenverordnung (§ 2 BetrKV): Grundsteuer, Wasser und Abwasser, Heizung und Warmwasser, Aufzug, Straßenreinigung und Müll, Gebäudereinigung, Garten, Beleuchtung, Schornsteinfeger, Sach- und Haftpflichtversicherung, Hauswart, Antenne oder Kabel, Wäschepflege, sonstige vereinbarte Betriebskosten.
   **Nicht umlagefähig** und deshalb markieren: Verwaltung, Instandhaltung und Reparaturen, Bankgebühren, Rücklage, Leerstandsanteil.
6. Schlüssel: was ViVi bzw. der Mietvertrag festlegt. Ist nichts bekannt, Wohnfläche als Vorgabe nennen (§ 556a BGB) und als Annahme kennzeichnen. Heizung und Warmwasser nach Heizkostenverordnung zu 50 bis 70 Prozent nach Verbrauch, die Verbrauchswerte stehen in ViVi bzw. bei der Ablesefirma. Fehlen sie, sagen und nicht rechnen.
7. Je Wohnung rechnen: Anteil der umlagefähigen Kosten, minus Vorauszahlungen, ergibt Nachzahlung (plus) oder Guthaben (minus). Leerstand trägt der Vermieter.
8. Auffälligkeiten:
   - Posten, die nicht umlagefähig sind, aber umgelegt würden
   - Kostenart mit mehr als 20 Prozent Sprung zum Vorjahr (Vorjahr mit `vivi_belege` jahr-1)
   - Monate ohne Beleg bei laufenden Kosten (Müll, Wasser, Strom Allgemein)
   - Frist: Die Abrechnung muss den Mietern spätestens zwölf Monate nach Ende des Abrechnungszeitraums zugehen (§ 556 Abs. 3 BGB). Für das Jahr 2025 also bis 31.12.2026. `objekt_termine` (id) führt die Frist mit.
   - Vorauszahlung, die nach dem Ergebnis deutlich zu niedrig oder zu hoch ist (Vorschlag für die Anpassung, nur als Hinweis)
9. Ausgabe: Tabelle Kostenart · Betrag · umlagefähig ja oder nein · Schlüssel, dann Tabelle je Wohnung · Anteil · Vorauszahlung · Ergebnis. Dann Hinweis ohne Rechtsberatung.

## 2 · Anlage V vorbereiten

1. `steuer_checkliste` (jahr) → je Bestandsobjekt die Ampel und was fehlt.
2. `vivi_belege` (id, jahr) → `anlage_v_summen` (Einnahmen und Ausgaben je Zeile), `kostenarten` mit Posten.
3. `steuer_je_jahr` (id) → Einnahmen, Schuldzinsen, AfA, Bewirtschaftung, Ergebnis laut DealPilot. `steuerzeitraeume_lesen` für Kaufdatum und Zeitraum.
4. Zinsen: `vivi_darlehen` (id, jahr) → Zinsen und Tilgung des Jahres laut Tilgungsplan. Gegen `finanzierung_lesen` und gegen die Zinsbescheinigung der Bank, wenn sie in den Belegen liegt.
5. Tabelle Zeile der Anlage V · laut ViVi · laut DealPilot · Abweichung. Jede Abweichung über 50 Euro mit möglicher Ursache (Beleg nur in einem System, anderes Jahr gebucht, Zinsen statt Rate, Erhaltung oder Herstellung).
6. Hinweise ohne Beratung, nur zum Nachfragen bei der Steuerberatung: anschaffungsnahe Herstellungskosten (15 Prozent der Gebäudekosten in den ersten drei Jahren), Verteilung größerer Erhaltung auf zwei bis fünf Jahre, verbilligte Vermietung unter 66 Prozent der ortsüblichen Miete.
7. Auf Wunsch `pdf_erstellen` mit Art `werbungskosten_anlage_v` (Link gilt 15 Minuten). Fehlende Werte nach meinem Ja mit `jahresabgleich_gefuehrt` in DealPilot eintragen.

## 3 · Mieteingänge gegen Soll

1. `einheiten_lesen` (id) → Ist-Kaltmiete je Wohnung laut DealPilot. `vivi_einheiten` (id) → Kaltmiete und Vorauszahlung je Mietverhältnis laut ViVi, Beginn und Ende.
2. Soll je Monat = Kaltmiete plus Vorauszahlung, nur für Monate des Mietverhältnisses.
3. Ist:
   - mit Connector ViVi: Mietzahlungen des Zeitraums bzw. das Mieterkonto je Mietverhältnis.
   - sonst: nur die Jahressumme der Einnahmen aus `vivi_belege` (`anlage_v_summen`, Seite Einnahme), dann nur Soll gegen Jahressumme.
4. `soll_ist_lesen` (id) → Plan beim Kauf gegen Ist des Objekts.
5. Ausgabe: Tabelle Wohnung · Soll · Ist · offen · seit Monat. Summe offen. Leerstand mit Monaten. Bei Rückstand von zwei Monatsmieten nur den Hinweis, dass rechtliche Schritte möglich sein können, keine Rechtsberatung. Mahnungen oder Mails an Mieter nur als Entwurf und nur nach meinem Ja.

## 4 · Mieterhöhungsspielraum

1. `vivi_einheiten` (id, einheit) → letzte Erhöhung mit Datum, Index- oder Staffelmiete, Mietverlauf.
2. `mietspiegel` → ortsübliche Vergleichsmiete der Wohnung mit Spanne und Kappungsgrenze.
3. `potenzial_lesen` bzw. `mieterhoehung_berechnen` (id) → zulässige Miete, Sperrfrist, frühester Termin.
4. Bei Index- oder Staffelmiete keine Erhöhung nach Mietspiegel vorschlagen, nur den Hinweis.
5. Ausgabe: Wohnung · heute · zulässig · Mehrmiete je Monat und Jahr · frühester Termin. Eintragen in DealPilot mit `mieterhoehung_eintragen` nur nach meinem Ja. Eine Mietänderung in ViVi legst du nur an, wenn ich es ausdrücklich verlange, erst die Vorschau zeigen, dann mein Ja.

## 5 · Jahresabschluss je Objekt

1. `jahresabschluss` (jahr, id) → Strecke mit fünf Schritten (Miete, Wert, Haus und Belege, Steuer, Festschreiben), je Schritt was fehlt, und die Jahreszahlen. Ohne Werkzeug `steuer_checkliste`. Fehlende Belege über `unterlagen_hochladen` (id, jahr), in der Ansicht per Ziehen, danach `einlesen_stand`.
2. Abläufe 1 bis 3 für das Objekt in Kurzform.
3. `vivi_vorgaenge` (id, nur_offen true) und `vivi_handwerker` (id) → offene Schäden, Aufträge ohne Rechnung.
   `objekt_termine` (id) → Fristen des kommenden Jahres (Zinsbindung, Mieterhöhung, Steuererklärung, Grundsteuer, Ablauf des Energieausweises). `objekt_versicherungen` (id) → Versicherungsbelege des Jahres in DealPilot, gegen die Versicherungskosten aus ViVi.
4. `vivi_darlehen` (id, jahr) → Restschuld zum 31.12. und Zinsen des Jahres.
5. Offene Werte nacheinander abfragen und mit `jahresabgleich_gefuehrt` (id, jahr, schritt) eintragen, gespeichert erst nach meinem Ja.
6. Zusammenfassung „Jahr … für Objekt … abgeschlossen“ mit Einnahmen, Kosten, Zinsen, AfA, Ergebnis vor Steuern, Rückständen, offenen Punkten und den nächsten Fristen.
7. `jahresabschluss_festschreiben` nur auf meinen ausdrücklichen Wunsch, mit Rückfrage.

## Fragen je Objekt außerhalb der Abläufe

- Verkauf: `objekt_verkauf` (id). Die Steuer auf den Gewinn ist eine Rechnung von DealPilot nach § 23 EStG, keine Steuerberatung. Für eine Gesellschaft gibt es keine Zehnjahresfrist.
- Energie: `objekt_energie` (id). Der Energieausweis gilt zehn Jahre (§ 79 Abs. 3 GModG). Gültigkeit und Baujahr des Wärmeerzeugers übernimmt DealPilot beim Einlesen des Ausweises. Fehlen sie, Ausweis mit `unterlagen_hochladen` erneut einlesen.
- Versicherungen: `objekt_versicherungen` (id). Nur was in DealPilot steht, dazu die üblichen Policen als Hinweis.
- Termine: `objekt_termine`, mit id für ein Objekt, ohne id für den ganzen Bestand.
