// Werbefilm „Vom Auto bis zur Bank“ (10.12.2026). Alle Zahlen aus DealPilot Staging, Beispielkonto
// beispiel@landing-beispiel.dealpilot.test, abgerufen am 10.12.2026 über den echten MCP-Server (tools/video-mcp-daten.cjs,
// nur lesend), bzw. aus dem Beispiel-Investment-Case frontend/landing/medien/beispiele/beispiel-investment-case.pdf
// (Stand 10.12.2026, „Beispiel mit veränderten Werten“). Nichts geschätzt, nichts gerechnet außer der Anzeige.
//
// 1) quickcheck_auswertung, 10.12.2026 ca. 11:35 · MFH Westerallee 146, 33613 Bielefeld, Eingaben des Objekts 2026-0001:
//    Kaufpreis 495.000 €, Nettokaltmiete 3.285 €, 390 m², 6 WE, Bj 1967, Bewirtschaftung 1.588 €/Monat, davon 7.680 €/Jahr
//    nicht umlagefähig, Leerstand 5 %, Lageklasse B, Beleihung 85 % (Marktzins 4,31 %), objekt_id fürs Urteil.
//    → Score 71 Gut, „Starker Kauf. Empfehlenswert · 33 % unter dem Verkehrswert (indikativ)“, Bruttorendite 8,0 %,
//      Verkehrswert (indikativ) 735.000 €, Zielkaufpreis Stufe 1 und 2 je 495.000 € „kein Nachlass nötig“, Verhandlungsrahmen.
//    Gegenprobe mit höheren Preisen (nur zur Einordnung, NICHT im Film): bei 945.000 € Score 24, Zielkaufpreis 602.000 €.
// 2) mietpotenzial_objekt (id): Mietspiegel Mittel 7,27 · Oberwert 8,43 €/m², Neuvermietung 9,27 €/m² (Vergleichsmiete + 10 %),
//    Mietpreisbremse bis 31.12.2029, Kappungsgrenze 15 % in 3 Jahren, +102,5 € im Monat nach § 558 (wirksam ab 03/2027).
// 3) objekt_zielbild (id): Miete Ist 3.195 € · Soll 3.298 € ab 2027 · Zielbild 3.615 € (Wohnungen ohne Stellplätze).
// 4) Investment Case (PDF): S. 1 Ertragswert führend 735.000 €, S. 8 DSCR 1,52 („von Anfang an über 1,2“),
//    S. 9, 22, 25 Ertragswert Zielbild 2030 890.000 €, Maßnahmen 62.000 € (Stufentabelle S. 9: Bestand 745.000 €, gezeigt ist S. 1).
//    Hinweis: objekt_zielbild (Stand 07.12.2026) führt 880.000 € für das Zielbild, der PDF (Stand 10.12.2026) 890.000 €.
//    Im Film steht nur der PDF-Wert, weil die Szene den PDF zeigt.
export const D = {
  adresse: 'Westerallee 146, 33613 Bielefeld',
  kurzAdresse: 'WESTERALLEE 146',
  gesprochen: 'Mehrfamilienhaus Westerallee 146 in Bielefeld. 495.000 Euro, 3.285 Euro Kaltmiete, sechs Wohnungen, Baujahr 1967. Trägt sich das?',
  kaufpreis: '495.000 €',
  score: 71, stufe: 'GUT', urteil: 'Starker Kauf. Empfehlenswert.',
  bruttorendite: '8,0 %', verkehrswert: '735.000 €', unterWert: '33 % darunter',
  zielkaufpreis: '495.000 €', zielText: 'kein Nachlass nötig',
  fussnote: 'Beispielhaus, Anschrift geändert. Quick-Check mit 85 % Finanzierung zum Marktzins, Lageklasse B, Bewirtschaftung aus dem Objekt.',
};

export const SPANNE = { unten: 6.18, mittel: 7.27, oben: 8.43, neu: 9.27 };

// Miete im Monat, Wohnungen ohne Stellplätze
export const MIETE = { ist: 3195, bestand: 3298, ziel: 3615 };

// Investment Case (PDF), Bankgespräch
export const IC = { wertHeute: '735.000 €', wertZiel: '890.000 €', massnahmen: '62.000 €', dscr: '1,52' };
