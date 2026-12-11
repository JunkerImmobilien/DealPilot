// v3b (10.12.2026, Marcel „ja“): Testhaus auf Staging geändert, Gewerke nicht modernisiert (mod_punkte 0, RND 50), leere Wohnung 5 als boG
//   (6 Monate Mietausfall 3.003 € + Herrichtung 10.000 €), ablauf-v3e.cjs und einheit5-bog.cjs. Neuer Bericht 711 Stufe 3: Ertragswert 910.000 €
//   (1.757 €/m², vorläufig 922.141 € minus boG 13.003 €, LZS 2,8 % Stufe A, RND 50). Beleihungswert steht nicht im Bericht, kommt nicht ins Bild.
//   Zielkaufpreis gemessen (ablauf-v3f.cjs, quickcheck_auswertung Miete 4.260 € = Wohnung 5 zu 8,34 €/m² neu vermietet): Rendite-Ziel B-Lage
//   852.000 € (6 % brutto). Beim Zuschlag 852.000 €: Darlehen 852.000 €, Eigenkapital 97.298 €, Zins 4,65 %. Ertragswert über Kaufpreis 58.000 €.
//   Zielbild-Ertragswert 1.035.000 € (Investment Case vom alten Stand) fällt aus dem Bild: anderer Objektstand, eine Größe, eine Quelle.
// Werbefilm „Vom Auto bis zur Bank“ v3 (10.12.2026). NEU in v3: Marktbericht Stufe 3, Bericht 709 (Staging, Testkonto, Objekt 2026-044,
//   ablauf-v3b.cjs): vorläufiger Ertragswert 940.000 € (1.815 €/m², führend Ertragswert, LZS Stufe A, BRW 245 €/m² zum 1.1.2026).
//   Er ersetzt im ganzen Film den Ertragswert heute (v2: 920.000 € aus dem Investment Case). Zielbild 1.035.000 € bleibt aus dem Investment Case
//   (andere Größe, im Bild so beschriftet). Die Marktpreisindikation im Film bleibt Bericht 708 (765.000 €), die von 709 kommt nicht ins Bild.
// Aus v2: Ein Haus durchgehend: Beispielobjekt Lindenallee 14, 32049 Herford, fiktive
// Testunterlagen (15 PDFs). Alle Zahlen aus dem echten Connector auf Staging (Testkonto videoreihe@video-demo.dealpilot.test, Lage B,
// Renditeziel 6 %), Läufe mit lauf-echt.cjs (Rohdaten: G:\…\v2\arbeit\connector\). Nichts geschätzt, nichts gerechnet außer der Anzeige.
//
// Lauf 2 (11:55, ablauf-v2b.cjs, Kaufpreis 1.090.000 €): quickcheck_auswertung 23 · Kritisch, Bruttorendite 4,0 %, Zielkaufpreis mit Miete heute
//   732.000 €, Zielkaufpreis Bestand (zulässige Miete in 3 Jahren 4.323 €) 864.000 €. mietpotenzial_objekt: Wohnungen 1 und 4 jetzt verlangbar,
//   wirksam ab 03/2027, Kappung 20 % in 3 Jahren, keine Mietpreisbremse. Marktpreisindikation Bericht 708: 765.000 € (685.000 bis 915.000 €).
// Lauf 3 (13:15, ablauf-v2c.cjs, nur lesend): objekt_zielbild Objekt 2026-044 nach v7380: Ist 3.660 €, Soll 3.723 € ab 03/2027, Zielbild 4.387,12 €.
// Lauf 4 (13:16, ablauf-v2c.cjs, Unterlagen neu hochgeladen, v7390): akquise_expose mit Ansicht „Unterlagen geprüft“: 15 offene Risiken (2 hoch),
//   Sonderumlage Fassade und Fenster 63.400 € in 2 Raten 2027, Rücklage 5.060 € (31.05.2026), voraussichtlich 10.660 € (31.12.2026), 4 Baulasten
//   (2 schwer), Flachdach erledigt 28.05.2026 (91.240 €), Grundschuld nur Hinweis.
// Lauf 5 (13:20, ablauf-v2d.cjs, nur lesend): quickcheck_auswertung beim Zuschlag 864.000 €: Darlehen 864.000 € (100 %), Eigenkapital 98.582 €
//   für die Nebenkosten (11,41 %), Zins 4,65 %, Tilgung 1,5 %. Score 29 · Kritisch, DSCR 0,70 (Bestand in 3 Jahren 0,84).
// Investment Case (pdf_erstellen art investment, Lauf 1): Ertragswert je Stufe S. 8: Ist 920.000 €, Soll 935.000 €, Zielbild 1.035.000 €.
export const D = {
  adresse: 'Lindenallee 14, 32049 Herford',
  kurz: 'LINDENALLEE 14',
  angebot: '1.090.000 €',
  zielkaufpreis: '852.000 €',
  zuschlag: '852.000 €',
  score: 23, stufe: 'KRITISCH',
  sprach: 'Mach mir mal schnell einen Quick-Check von dem Objekt und sag mir, welches Potenzial es hat, welchen Zielkaufpreis ich anstreben sollte und welche Argumente ich bei der Besichtigung bringen kann.',
  botschaft: 'Wohnung 5 neu vermietet, B-Lage, 6 % Ziel, das ergibt 852.000 €.',
  /* v5u (11.12.2026, Marcel „ja 1“): Haus NICHT aufgeteilt, ein Grundbuchblatt, keine WEG. Unterlagen Dateien/Testunterlagen/Lindenallee 14 ungeteilt (Film v5) */
  dateien: ['Exposé', 'Mietaufstellung', 'Grundbuchauszug', 'Angebote Fassade und Fenster', 'Energieausweis und Flurkarte', 'Instandhaltung 2012 bis 2026',
    'Betriebskostenabrechnung 2025', 'Bewirtschaftungskosten 2025', 'Baulastenauskunft', 'Marktbericht', 'Mietvertrag WE 1', 'Mietvertrag WE 3', 'Mietvertrag WE 6',
    'Gebäudeversicherung 2026', 'Wohnflächenberechnung'],
};

// Argumente im Treppenhaus, aus „Unterlagen geprüft“ (Lauf v5u, 11.12.2026, Staging v7450a: Angebot Fassade und Fenster 63.400 €,
//   Ausführung Sommer 2027, 4 Baulasten davon 2 schwer, Wohnung 5 leer) bzw. dem Quick-Check (Zielkaufpreis 852.000 €, unverändert)
export const ARGUMENTE = [
  { t: 'Zielkaufpreis', w: '852.000 €', gold: true },
  { t: 'Angebot Fassade und Fenster', w: '63.400 € · 2027' },
  { t: 'Baulasten', w: '2 schwer' },
  { t: 'Wohnung 5', w: 'leer' },
];

// Bankgespräch: Ertragswert aus Bericht 711 (Stufe 3), Differenz zum Zuschlag, Finanzierung aus ablauf-v3f.cjs (852.000 €), objekt_zielbild (Miete), Lauf 5 (Finanzierung beim Zuschlag)
// v4 (10.12.2026): Aufteilerwert 1.050.000 € (Vergleichswertverfahren nach Aufteilung) ist MARCELS VORGABE, keine Messung: potenzial_lesen
//   liefert für das Testhaus "aufteilung": null, pilot_analyse_lesen keine Analyse (ablauf-v4a.cjs). Im Bild deshalb als Annahme beschriftet.
//   Wertreserve aus der Aufteilung 1.050.000 − 852.000 = 198.000 € (reine Differenz, keine Bankzusage).
export const BANK = {
  aufteiler: '1.050.000 €', aufteilReserve: '+198.000 €',
  ankauf: '852.000 €',
  bestand: '910.000 €', reserve: '+58.000 €',
  miete: { ist: 3660, soll: 3723, ziel: 4387 },
  darlehen: '852.000 €', eigenkapital: '97.298 €', zins: '4,65 %',
};
