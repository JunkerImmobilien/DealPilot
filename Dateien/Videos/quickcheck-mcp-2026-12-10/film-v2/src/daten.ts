// Film „Quick-Check mit Unterlagen in Claude“ v2 (10.12.2026). Alle Zahlen aus EINEM Trockenlauf des echten Connectors auf
// Staging nach v7350 (tools/video-mcp-trocken.cjs, Konto beispiel@landing-beispiel.dealpilot.test, ROLLBACK, nichts gespeichert,
// Ablauf Dateien/Videos/quickcheck-mcp-2026-12-10/ablauf.cjs, 15 Testunterlagen Lindenallee 14, alle erfunden):
//  akquise_expose · Risiken mit Datei: Baulast schwer Zufahrts-/Wegebaulast, Leitungsbaulast (Blatt 2231/1) und Vereinigungsbaulast
//    (Blatt 2232/1), Abstandsflächenbaulast mittel (1873/1), Stellplatzbaulast niedrig (1902/1, zugunsten), alle Datei 9.
//    Sonderumlagen: Flachdach 42.000 € fällig 01.03.2026 (vergangen: true), Fassade und Fenster 63.400 € 2027, Raten 01.03. und
//    01.09.2027 je 31.700 €. Rücklage nach der Flachdachsanierung 5.060 € (Datei 14). Wohnung leer (Datei 2).
//  quickcheck_auswertung · Kaufpreis 1.090.000 €, Hausgeld 504 €/Monat nicht umlagefähig: Score 23 Kritisch „Finger weg.
//    Weitersuchen“, Cashflow −2.503 €/Monat, DSCR 0,55, Bruttorendite 4,0 %, Darlehen 100 %. Mieten je Wohnung: Ist im Schnitt
//    8,21 €/m² über 7 vermietete Wohnungen (446 m²), 1 leer (72 m²).
//  neu rechnen (mieten_je_wohnung.neu_rechnen) · Miete 4.260 €, Score 25 Kritisch, Cashflow −1.915 €/Monat.
//  Mietpotenzial · Ist 3.660 €, Bestand in 3 Jahren 3.723 € (+63 €), leere Wohnung Neuvermietung 8,34 €/m² = 600 €, zusammen 4.323 €.
//  quickcheck_uebernehmen (nur Rückfrage) · Felder und Fundstellen siehe FELDER.
export const QC = { score: 23, score2: 25, stufe: 'KRITISCH', urteil: 'Finger weg. Weitersuchen.', cashflow: '−2.503 €', cashflow2: '−1.915 €', dscr: '0,55' };
export const MP = { ist: 3660, bestand: 3723, leer: 600, zusammen: 4323 };
export const DATEIEN: [number, string][] = [[1, 'Exposé'], [2, 'Mieterliste'], [3, 'Grundbuchauszug'], [4, 'Teilungserklärung'], [5, 'Energieausweis'],
  [6, 'WEG-Protokoll'], [7, 'WEG-Protokoll'], [8, 'Wirtschaftsplan'], [9, 'Baulastenauskunft'], [10, 'Marktbericht'], [11, 'Mietvertrag'],
  [12, 'Mietvertrag'], [13, 'Mietvertrag'], [14, 'WEG-Protokoll'], [15, 'Wirtschaftsplan']];
export const RISIKEN: { text: string; datei: string; farbe: 'rot' | 'gold' }[] = [
  { text: 'Baulast schwer: Zufahrt, Weg und Leitungen', datei: 'Datei 9', farbe: 'rot' },
  { text: 'Baulast schwer: Vereinigungsbaulast', datei: 'Datei 9', farbe: 'rot' },
  { text: 'Sonderumlage Fassade und Fenster 2027: 63.400 €', datei: 'Datei 14', farbe: 'gold' },
  { text: 'Rücklage nach der Flachdachsanierung: 5.060 €', datei: 'Datei 14', farbe: 'gold' },
  { text: 'Eine Wohnung steht leer', datei: 'Datei 2', farbe: 'gold' },
];
export const FELDER: [string, string][] = [['Kaufpreis', '1.090.000 €'], ['Nettokaltmiete', '4.260,48 € im Monat'], ['Wohnfläche', '518 m²'],
  ['Objektart · Baujahr', 'MFH · 1996'], ['Nicht umlagefähig', '6.048 € im Jahr'], ['Grundstück', '1.150 m² · Datei 1'], ['Einheiten', '8 · Datei 1'],
  ['Energieausweis', 'Klasse D, Erdgas · Datei 5'], ['WEG-Rücklage', '9.600 € im Jahr · Datei 15']];
