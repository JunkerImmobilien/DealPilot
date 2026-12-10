// Alle Zahlen aus DealPilot Staging, abgerufen 10.12.2026 über den Connector (nichts geschätzt, nichts erfunden):
//  quickcheck_auswertung · MFH Lindenallee 14, 32049 Herford (Testunterlage „01 Expose Lindenallee 14“: 1.090.000 €, 518 m²,
//    8 WE, Bj 1996, 3.660 € Wohnungen + 210 € Stellplätze, Käuferprovision 3,57 %), Beleihung 80 %, Zustand gut,
//    Bewirtschaftung 2.161 €/Monat und 40,1 % nicht umlagefähig wie von akquise_grobeinschaetzung geschätzt (ImmoWertV Anl. 3).
//  mietspiegel · Herford, Bj 1996, 518 m², 8 WE: einfacher Mietspiegel 10/2025, Vergleichsmiete 6,95 €/m² (6,30 bis 8,40).
// Die Marktpreisindikation wurde NICHT abgerufen (kostet Kontingent, kein Ja des Nutzers): im Film ohne Zahl.
export const D = {
  adresse: 'Lindenallee 14, 32049 Herford',
  objekt: 'Mehrfamilienhaus · 8 Wohnungen · 518 m² · Bj 1996',
  gesprochen: 'Mehrfamilienhaus Lindenallee 14 in Herford. 1,09 Millionen, 3.660 Euro Kaltmiete, 518 Quadratmeter, acht Wohnungen, Baujahr 1996. Trägt sich das?',
  kaufpreis: '1.090.000 €',
  score: 29, stufe: 'KRITISCH', urteil: 'Finger weg. Weitersuchen.',
  cashflow: '−1.216 €', bruttorendite: '4,3 %', dscr: '0,71', faktor: '23,5',
  zielkaufpreis: '770.000 €', nachlass: '−320.000 € (29 %)',
  ziel2: '912.000 €', ziel2Text: 'mit zulässiger Miete in 3 Jahren',
  miete: { ist: 3660, soll: 4351, neu: 4320, istT: '3.660 €', sollT: '4.351 €', neuT: '4.320 €', sollP: '+19 %', neuP: '+18 %' },
  vergleich: { qm: '6,95 €/m²', spanne: '6,30 bis 8,40 €/m²', quelle: 'Mietspiegel Herford, Stand 10/2025', istQm: '7,07 €/m²' },
  fussnote: 'Beispiel mit Testunterlagen, 80 % finanziert, Bewirtschaftung von DealPilot geschätzt.',
};
