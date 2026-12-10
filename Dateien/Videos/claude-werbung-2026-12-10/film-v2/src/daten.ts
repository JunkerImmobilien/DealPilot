// Werbefilm v2 (10.12.2026 abends, Marcel: „Werbefilm neu mit Westerallee 146 (Score 72 Gut)“).
// Alle Zahlen aus DealPilot Staging, abgerufen 10.12.2026 über den echten MCP-Server als Beispielkonto
// beispiel@landing-beispiel.dealpilot.test (tools/video-mcp-daten.cjs, nur lesend), nichts geschätzt, nichts erfunden:
//  quickcheck_auswertung · MFH Westerallee 146, 33613 Bielefeld (Daten des Beispielobjekts 2026-0001: 495.000 €, 390 m², 6 WE,
//    Bj 1967, 3.195 € Wohnungen + 90 € Stellplätze, Bewirtschaftung 1.588 €/Monat, davon 7.680 €/Jahr nicht umlagefähig,
//    Leerstand 5 %, Lageklasse B), Beleihung 85 % zum Marktzins (Quick-Check-Standard), objekt_id fürs Urteil gegen den
//    gespeicherten Verkehrswert: Score 72 Gut, „Starker Kauf. Empfehlenswert“, Cashflow +542 €, Bruttorendite 8,0 %, DSCR 1,27,
//    Zielkaufpreis 495.000 € „kein Nachlass nötig“, Verkehrswert (indikativ) 735.000 €, Kaufpreis 33 % darunter, +240.000 €.
//  mietspiegel · Bielefeld, qualifizierter Mietspiegel Stand 03/2026: 7,27 €/m² (6,18 bis 8,43), Bj 1961 bis 1977, 60 bis 70 m².
//  Objekt mit eigener Finanzierung (zwei Darlehen, objekt_kennzahlen): Investor Deal Score 72 Gut, +844 €/Monat, DSCR 1,52.
// Mietpotenzial: siehe MIETE unten (nach v7330 neu geholt, Bestand und Neuvermietung getrennt plus Summe).
export const D = {
  adresse: 'Westerallee 146, 33613 Bielefeld',
  kurzAdresse: 'WESTERALLEE 146',
  gesprochen: 'Mehrfamilienhaus Westerallee 146 in Bielefeld. 495.000 Euro, 3.285 Euro Kaltmiete, 390 Quadratmeter, sechs Wohnungen, Baujahr 1967. Trägt sich das?',
  kaufpreis: '495.000 €',
  score: 72, stufe: 'GUT', urteil: 'Starker Kauf. Empfehlenswert.',
  cashflow: '+542 €', bruttorendite: '8,0 %', dscr: '1,27', faktor: '12,6',
  zielkaufpreis: '495.000 €', zielText: 'Kein Nachlass nötig. Der Preis passt.',
  verkehrswert: '735.000 €', wertpuffer: '+240.000 €', vwText: 'Verkehrswert (indikativ) · Kaufpreis 33 % darunter',
  vergleich: { qm: '7,27 €/m²', spanne: '6,18 bis 8,43 €/m²', quelle: 'Mietspiegel Bielefeld, Stand 03/2026' },
  fussnote: 'Beispiel, Anschrift geändert. Quick-Check mit 85 % Finanzierung zum Marktzins, Lageklasse B.',
};

// Mietpotenzial (Quick-Check, Wohnungsmiete ohne Stellplätze). Vor v7330 (Stand 10.12. abends):
// Ist 3.195 € · in 3 Jahren zulässig 3.288 € (+3 %) · Neuvermietung 3.615 € (+13 %).
export const MIETE: {
  ist: number; istT: string;
  zeilen: { lab: string; betrag: number; text: string; plus: string; farbe?: string }[];
  summe?: { lab: string; text: string; plus: string };
  ohneZahl?: boolean; kurz?: string;
} = {
  /* Staging nach v7330 (10.12.2026, 09:35), quickcheck_auswertung wie oben: „Ist heute 3.195 € · in 3 Jahren zulässig 3.288 € (+3 %) ·
     Neuvermietung 3.615 € (+13 %)“. Bestand und Neuvermietung sind zwei Wege, keine Summe (kein Leerstand, also keine Aufteilung). */
  ist: 3195, istT: '3.195 €',
  zeilen: [
    { lab: 'Im Bestand, in 3 Jahren', betrag: 3288, text: '3.288 €', plus: '+93 €' },
    { lab: 'Bei Neuvermietung', betrag: 3615, text: '3.615 €', plus: '+420 €' },
  ],
  kurz: 'bis +420 € im Monat bei Neuvermietung',
};
