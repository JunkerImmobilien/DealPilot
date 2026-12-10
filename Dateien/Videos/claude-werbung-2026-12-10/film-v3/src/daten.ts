// Werbefilm v3 (10.12.2026, Marcel: „im video DealPilot in Claude und ChatGPT muss rausgehen das wir wie ein investor denken.
// keinen mittelwert für miete. sondern was wirklich geht“). Alle Zahlen frisch aus DealPilot Staging (Stand v7340, 4b833c721),
// abgerufen 10.12.2026 10:10 über den echten MCP-Server als Beispielkonto beispiel@landing-beispiel.dealpilot.test
// (tools/video-mcp-daten.cjs, nur lesend). Nichts geschätzt, nichts gerundet außer der Anzeige.
//
// 1) quickcheck_auswertung · MFH Westerallee 146, 33613 Bielefeld, Daten des Beispielobjekts 2026-0001: 495.000 €,
//    Nettokaltmiete 3.285 € (davon 90 € Stellplätze), 390 m², 6 WE, Bj 1967, Bewirtschaftung 1.588 €/Monat, davon 7.680 €/Jahr
//    nicht umlagefähig, Leerstand 5 %, Lageklasse B, Beleihung 85 % zum Marktzins 4,31 %, objekt_id fürs Urteil:
//    Score 72 Gut, „Starker Kauf. Empfehlenswert“, Cashflow +444 €/Monat, Bruttorendite 8,0 %, DSCR 1,22, Faktor 12,6,
//    Verkehrswert (indikativ) 735.000 €, Kaufpreis 33 % darunter (+240.000 €).
//    Zielkaufpreis (seit v7340 wie die App, Ziel 5 % brutto B-Lage aus dem Lageprofil): Stufe 1 und 2 je 495.000 €,
//    „kein Nachlass nötig“, Verhandlungsrahmen, kein Wert.
// 2) mietpotenzial_objekt (id des Objekts, Mieterliste mit 6 Wohnungen): qualifizierter Mietspiegel Stand 03/2026,
//    Mittel 7,27 · Spanne 6,18 bis 8,43 €/m² (Baujahr 1961 bis 1977, normale Wohnlage), Mietpreisbremse gilt bis 31.12.2029,
//    Kappungsgrenze 15 % in 3 Jahren. „Was du nehmen darfst: Bestand bis zum Oberwert 8,43 €/m², Neuvermietung höchstens
//    Vergleichsmiete plus 10 %, DealPilot rechnet mit 9,27 €/m².“ Kacheln: Potenzial im Monat +103 €, MIT DEM MITTELWERT +0 €,
//    heute gesamt 3.195 € (Wohnungen, im Schnitt 8,19 €/m²).
// 3) objekt_zielbild: Ist 3.195 € · Soll (Mieterhöhung) 3.298 € ab 2027 · Zielbild 3.615 € · zulässig heute nach § 558 mit dem
//    Mittelwert 2.835 €. Zielbild = Neuvermietung je Wohnung zum Maximum 9,27 €/m² (4 × 648,90 + 2 × 509,85 = 3.615 €).
//    Der Quick-Check aus 1) zeigt dieselben 3.615 € bei Neuvermietung.
// Marktpreisindikation NICHT abgerufen (kostet Kontingent). Keine Angebotsmieten im Film (Datenquelle).
export const D = {
  adresse: 'Westerallee 146, 33613 Bielefeld',
  kurzAdresse: 'WESTERALLEE 146',
  gesprochen: 'Mehrfamilienhaus Westerallee 146 in Bielefeld. 495.000 Euro, 3.285 Euro Kaltmiete, 390 Quadratmeter, sechs Wohnungen, Baujahr 1967. Trägt sich das?',
  kaufpreis: '495.000 €',
  score: 72, stufe: 'GUT', urteil: 'Starker Kauf. Empfehlenswert.',
  cashflow: '+444 €', bruttorendite: '8,0 %', dscr: '1,22', faktor: '12,6',
  verkehrswert: '735.000 €', wertpuffer: '+240.000 €',
  zielkaufpreis: '495.000 €', zielText: 'kein Nachlass nötig',
  fussnote: 'Beispielhaus, Anschrift geändert. Quick-Check mit 85 % Finanzierung zum Marktzins, Lageklasse B.',
};

// Mietspiegel und was DealPilot ansetzt (€/m²)
export const SPANNE = { unten: 6.18, mittel: 7.27, oben: 8.43, neu: 9.27, stand: 'Qualifizierter Mietspiegel, Stand 03/2026' };

// Miete im Monat (Wohnungen, ohne Stellplätze)
export const MIETE = {
  ist: 3195,          // heute
  mittel: 3195,       // mit dem Mittelwert: +0 € (alle Wohnungen liegen schon darüber)
  bestand: 3298,      // Soll im Bestand bis zum Oberwert, +103 €, wirksam ab 03/2027
  ziel: 3615,         // Zielbild: Neuvermietung zum Maximum 9,27 €/m², +420 €
};
