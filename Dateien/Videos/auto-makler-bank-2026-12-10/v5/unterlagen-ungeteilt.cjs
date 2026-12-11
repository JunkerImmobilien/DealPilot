/* unterlagen-ungeteilt.cjs (11.12.2026) · Werbefilm v5, Marcel „ja 1“: das Testhaus Lindenallee 14 ist NICHT nach WEG aufgeteilt.
   Erzeugt aus dem alten Satz (Dateien/Testunterlagen/Lindenallee 14, bleibt unverändert, mcp-dokumente-pruefen liest ihn) einen neuen
   Satz von 15 PDFs ohne WEG: kein Wohnungsgrundbuch, keine Teilungserklärung, keine Eigentümerversammlung, kein Wirtschaftsplan,
   keine Sonderumlage, keine Erhaltungsrücklage. Fassade und Fenster (63.400 €, Sommer 2027) stehen als Angebote des Eigentümers drin.
   Zahlen des Films bleiben: 8 WE, 518 m², Ist 3.660 €, Wohnung 5 leer, Baulasten unverändert, Bewirtschaftung 504 €/Monat nicht umlagefähig.
   Alle Angaben erfunden.
   Aufruf: node unterlagen-ungeteilt.cjs <text-ordner der alten PDFs> <ziel-ordner>
   (text-ordner: je PDF eine Datei NN.txt, ausgelesen mit pypdf; unverändert übernommen werden 02, 05, 09) */
'use strict';
const fs = require('fs');
const path = require('path');
const [TXT, ZIEL] = process.argv.slice(2);
const ALT = 'E:/DealPilot/repo/Dateien/Testunterlagen/Lindenallee 14';
global.window = global;
const { jsPDF } = require('E:/DealPilot/repo/frontend/vendor/cdn/jspdf/2.5.1/jspdf.umd.min.js');

class Doc {
  constructor(kopf) { this.d = new jsPDF({ unit: 'mm', format: 'a4' }); this.d.setProperties({ creator: 'DealPilot Testdaten (erfunden, 11.12.2026)' }); this.kopf = kopf || ''; this.y = 20; this.seite = 1; this._kopf(); }
  _kopf() { const d = this.d; if (this.kopf) { d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(110); d.text(this.kopf, 20, 12); d.setTextColor(0); } }
  _fuss() { const d = this.d; d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(120); d.text('Musterunterlage, fiktiv, ohne Bezug zu realen Personen oder Grundstücken. Testobjekt Lindenallee 14. Seite ' + this.seite, 20, 289); d.setTextColor(0); }
  platz(h) { if (this.y + h > 278) { this._fuss(); this.d.addPage(); this.seite++; this.y = 20; this._kopf(); } }
  titel(t, gr) { this.platz(12); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(gr || 15); this.d.text(this.d.splitTextToSize(t, 170), 20, this.y); this.y += (gr || 15) * 0.5 + 3; }
  h(t) { this.platz(10); this.y += 2; this.d.setFont('helvetica', 'bold'); this.d.setFontSize(11); this.d.text(t, 20, this.y); this.y += 6; }
  p(t, gr) { this.d.setFont('helvetica', 'normal'); this.d.setFontSize(gr || 10); this.d.splitTextToSize(String(t), 170).forEach((z) => { this.platz(5.2); this.d.text(z, 20, this.y); this.y += (gr || 10) * 0.48; }); this.y += 1.5; }
  kv(paare) { paare.forEach(([k, v]) => { this.platz(6); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(10); this.d.text(String(k), 20, this.y); this.d.setFont('helvetica', 'normal'); const z = this.d.splitTextToSize(String(v), 105); this.d.text(z, 85, this.y); this.y += Math.max(1, z.length) * 5 + 0.6; }); this.y += 2; }
  tab(spalten, zeilen, breiten, rechts) {
    rechts = rechts || []; const x = []; let a = 20; breiten.forEach((b) => { x.push(a); a += b; });
    const zeile = (w, fett) => { this.platz(6.5); this.d.setFont('helvetica', fett ? 'bold' : 'normal'); this.d.setFontSize(9);
      w.forEach((v, i) => { const t = String(v == null ? '' : v); if (rechts.indexOf(i) >= 0) this.d.text(t, x[i] + breiten[i] - 1, this.y, { align: 'right' }); else this.d.text(this.d.splitTextToSize(t, breiten[i] - 2)[0], x[i], this.y); }); this.y += 5.6; };
    zeile(spalten, true); this.d.line(20, this.y - 4, 190, this.y - 4);
    zeilen.forEach((z) => { if (z.summe) { this.d.line(20, this.y - 4, 190, this.y - 4); zeile(z.summe, true); } else zeile(z, false); }); this.y += 3;
  }
  speichern(name) { this._fuss(); fs.writeFileSync(path.join(ZIEL, name), Buffer.from(this.d.output('arraybuffer'))); geschrieben.push(name); }
}
const geschrieben = [];
const MAKLER = 'HWW Herforder Wohnwerte GmbH · Bergertorstraße 9 · 32052 Herford';
const EIGEN = 'Stiftberg Wohnbesitz GmbH (fiktiv), Radewiger Straße 40, 32052 Herford';

/* Text einer alten PDF ohne WEG-Bezug neu setzen: Zeilen zu Absätzen, Ersetzungen auf dem ganzen Text */
function ausText(nr, kopf, ersetzungen, name) {
  let t = fs.readFileSync(path.join(TXT, nr + '.txt'), 'utf8');
  for (const [re, neu] of ersetzungen) { const vorher = t; t = t.replace(re, neu); if (t === vorher) throw new Error(nr + ': Ersetzung griff nicht: ' + re); }
  const d = new Doc(kopf);
  t.split(/\n/).map((z) => z.trim()).filter(Boolean).forEach((z, i) => { if (i === 0) d.titel(z, 14); else if (/^§ \d|^\d · |^Anlage \d/.test(z)) d.h(z); else d.p(z, 9.5); });
  d.speichern(name);
}

fs.mkdirSync(ZIEL, { recursive: true });
for (const f of ['02 Mietaufstellung Lindenallee 14.pdf', '05 Energieausweis und Flurkarte.pdf', '09 Baulastenauskunft.pdf']) { fs.copyFileSync(path.join(ALT, f), path.join(ZIEL, f)); geschrieben.push(f + ' (übernommen)'); }

/* 01 Exposé */
{
  const d = new Doc('HWW Herforder Wohnwerte · Exposé · Objekt-Nr. HF-2026-147');
  d.titel('Gepflegtes Mehrfamilienhaus mit 8 Wohnungen in ruhiger Wohnlage');
  d.p('Lindenallee 14 · 32049 Herford · Kapitalanlage · Mehrfamilienhaus, nicht aufgeteilt');
  d.kv([['Kaufpreis', '1.090.000 €'], ['Wohnfläche', '518 m²'], ['Wohneinheiten', '8 (4 × 3 Zimmer, 4 × 2 Zimmer)'], ['Ist-Miete p. a.', '46.440 € (Wohnungen 43.920 €, Stellplätze 2.520 €)']]);
  d.h('Das Objekt auf einen Blick');
  d.kv([['Objektart', 'Mehrfamilienhaus, nicht nach WEG aufgeteilt (ein Grundbuchblatt)'], ['Baujahr', '1996'], ['Geschosse', 'Erdgeschoss, 2 Obergeschosse, Staffelgeschoss; voll unterkellert'],
    ['Wohnfläche gesamt', '518 m²'], ['Zimmer gesamt', '20'], ['Grundstück', '1.150 m²'], ['Stellplätze', '8 Außenstellplätze'], ['Kaufpreis', '1.090.000 €'],
    ['Käuferprovision', '3,57 % inkl. MwSt.'], ['Ist-Nettokaltmiete', '3.660 € / Monat (Wohnungen) + 210 € / Monat (Stellplätze)'], ['Kaufpreisfaktor (Ist)', '23,5-fach'],
    ['Vermietungsstand', '7 von 8 Wohnungen vermietet'], ['Nicht umlagefähige Kosten', 'rund 504 € / Monat (Verwaltung und Instandhaltung, siehe Aufstellung 2025)'], ['Verfügbar', 'nach Vereinbarung']]);
  d.h('Objektbeschreibung');
  d.p('Das 1996 errichtete Mehrfamilienhaus liegt in einer ruhigen, gewachsenen Wohnstraße im Herforder Westen. Acht gut geschnittene Zwei- und Dreizimmerwohnungen zwischen 58 und 72 m² verteilen sich auf vier Geschosse; die Wohnungen im Staffelgeschoss verfügen über großzügige Dachterrassen. Das verglaste Treppenhaus macht das Haus hell und freundlich.');
  d.p('Das Haus ist nicht aufgeteilt und wird als Ganzes verkauft. Die Verwaltung der Mietverhältnisse liegt bei einer Herforder Hausverwaltung.');
  d.p('Ihre Chance: Mehrere Bestandsmieten liegen unter dem örtlichen Mietspiegel. Eine Wohnung ist derzeit frei und kann nach Renovierung des Bades zur Marktmiete neu vermietet werden.');
  d.h('Ausstattung und Modernisierung');
  ['Massivbauweise, verputzte Fassade, Treppenhaus mit Holzverkleidung und Glasband', 'Flachdach 2026 neu abgedichtet (Gefälledämmung, Attika, Entwässerung)',
    'Kunststofffenster mit Zweifachverglasung (1996), Rollläden in den Wohnräumen', 'Gas-Brennwert-Zentralheizung, erneuert 2012', 'Bäder in vier Wohnungen modernisiert (2016–2022)',
    'Kellerabteil zu jeder Wohnung, Waschküche, Fahrradraum'].forEach((z) => d.p('• ' + z));
  d.h('Lage');
  d.p('Herford-Stiftberg: ruhige Wohnlage, Einkaufsmöglichkeiten, Kita und Grundschule fußläufig in 5–10 Minuten, Bushaltestelle 200 m. Die Herforder Innenstadt ist in rund 10 Minuten erreichbar, die A2 in etwa 8 Minuten, Bielefeld in 20 Minuten.');
  d.h('Unterlagen');
  d.p('Mietaufstellung, Grundbuchauszug, Energieausweis mit Flurkarte, Baulastenauskunft, Mietverträge, Angebote Fassade und Fenster, Aufstellung der Instandhaltung und der Bewirtschaftungskosten stellen wir Ihnen gern zur Verfügung.');
  d.p('Provision: Der Käufer zahlt bei Abschluss eines Kaufvertrages eine Provision von 3,57 % des Kaufpreises inkl. gesetzlicher MwSt. Alle Angaben beruhen auf Informationen des Eigentümers; Irrtum und Zwischenverkauf vorbehalten. ' + MAKLER, 8.5);
  d.speichern('01 Expose Lindenallee 14.pdf');
}

/* 03 Grundbuch: ein Blatt, kein Wohnungsgrundbuch */
{
  const d = new Doc('Amtsgericht Herford · Grundbuch von Herford-Stiftberg · Blatt 20412');
  d.titel('Grundbuchauszug (unbeglaubigter Ausdruck)', 13);
  d.p('Ausdruck vom 02.09.2026 · letzte Änderung 14.11.2016');
  d.h('Bestandsverzeichnis');
  d.tab(['lfd. Nr.', 'Gemarkung', 'Flur', 'Flurstück', 'Wirtschaftsart und Lage', 'Größe'], [['1', 'Herford-Stiftberg', '12', '345', 'Gebäude- und Freifläche, Lindenallee 14', '1.150 m²']], [16, 32, 12, 18, 70, 22], [5]);
  d.h('Abteilung I – Eigentümer');
  d.p('1. [Eigentümerin] (Gesellschaft mit beschränkter Haftung) – Auflassung vom 30.09.2016, eingetragen am 14.11.2016.');
  d.h('Abteilung II – Lasten und Beschränkungen');
  d.p('1. Beschränkte persönliche Dienstbarkeit (Leitungsrecht: Gas- und Wasserleitung, Hausanschlussschacht) für die Stadtwerke Herford GmbH. Eingetragen am 14.06.1995.');
  d.p('2. Grunddienstbarkeit (Geh- und Fahrrecht über die Zufahrt zu den Stellplätzen) für den jeweiligen Eigentümer des Flurstücks Herford-Stiftberg Flur 12 Nr. 346. Eingetragen am 02.10.1996.');
  d.h('Abteilung III – Hypotheken, Grundschulden, Rentenschulden');
  d.p('1. 650.000,00 EUR Grundschuld ohne Brief für die Sparkasse Herford, 16 % Jahreszinsen, sofort vollstreckbar nach § 800 ZPO. Eingetragen am 14.11.2016.');
  d.speichern('03 Grundbuchauszug Blatt 20412.pdf');
}

/* 04 Angebote Fassade und Fenster (vom Eigentümer eingeholt, Ausführung Sommer 2027 vorgesehen) */
{
  const d = new Doc('Malerbetrieb Werretal GmbH (fiktiv) · Fensterbau Aa-Tal GmbH (fiktiv)');
  d.titel('Angebote Fassade und Fenster, Lindenallee 14', 14);
  d.p('Angefordert von: ' + EIGEN + ' · Stand 05.06.2026 · Ausführung vorgesehen Sommer 2027 · Bindefrist 31.12.2026');
  d.h('Angebot 1 · Fassade Nord und West (Nr. MW-2026-118)');
  d.tab(['Pos.', 'Leistung', 'Betrag'], [['1', 'Gerüst Nord- und Westseite, Standzeit 6 Wochen', '5.900,00 €'], ['2', 'Reinigung, Algen- und Pilzbehandlung', '3.700,00 €'],
    ['3', 'Risse schließen, Grundierung', '4.300,00 €'], ['4', 'Anstrich Silikonharzfarbe mit Algenschutz, zweifach', '10.600,00 €'], { summe: ['', 'Summe brutto', '24.500,00 €'] }], [14, 126, 30], [2]);
  d.h('Angebot 2 · Fenster Nordseite und Treppenhaus (Nr. FA-2026-0412)');
  d.tab(['Pos.', 'Leistung', 'Betrag'], [['1', '14 Kunststofffenster, Dreifachverglasung, Uw 0,9', '27.300,00 €'], ['2', 'Ausbau und Entsorgung der Altfenster (1996)', '3.100,00 €'],
    ['3', 'Einbau nach RAL, Anschlüsse innen und außen', '6.200,00 €'], ['4', 'Fensterbänke innen und außen', '2.300,00 €'], { summe: ['', 'Summe brutto', '38.900,00 €'] }], [14, 126, 30], [2]);
  d.h('Zusammen');
  d.p('Fassade 24.500 € und Fenster 38.900 € ergeben 63.400 € brutto. Die Maßnahmen sind beauftragungsreif, aber noch nicht beauftragt. Die Kosten trägt der Eigentümer des Hauses.');
  d.speichern('04 Angebote Fassade und Fenster 2027.pdf');
}

/* 06 Instandhaltung und Modernisierung (Aufstellung der Eigentümerin) */
{
  const d = new Doc('Stiftberg Wohnbesitz GmbH (fiktiv) · Lindenallee 14');
  d.titel('Instandhaltung und Modernisierung 2012 bis 2026', 14);
  d.p('Aufstellung der Eigentümerin für den Verkauf, Stand 30.09.2026');
  d.tab(['Jahr', 'Maßnahme', 'Kosten'], [['2012', 'Gas-Brennwert-Zentralheizung erneuert', '24.800 €'], ['2016', 'Bad Wohnung 2 modernisiert', '11.200 €'], ['2018', 'Bad Wohnung 8 modernisiert', '11.900 €'],
    ['2020', 'Bad Wohnung 4 modernisiert', '12.400 €'], ['2022', 'Bad Wohnung 7 modernisiert', '13.100 €'], ['2025', 'Abdichtung Lichtschacht Keller Wohnung 5', '3.800 €'],
    ['2026', 'Flachdach: neue Abdichtung mit Gefälledämmung, Attika, Entwässerung. Abnahme 28.05.2026, Gewährleistung bis 28.05.2031', '91.240 €']], [16, 124, 30], [2]);
  d.h('Anstehend');
  d.p('Fassade Nord und West und Fenster der Nordseite und des Treppenhauses, zusammen 63.400 € laut Angeboten (Datei Angebote Fassade und Fenster 2027). Heizung von 2012: Wartung ohne Beanstandung, ein Austausch ist nicht beziffert. Bad Wohnung 5 wird derzeit renoviert.');
  d.speichern('06 Instandhaltung 2012 bis 2026.pdf');
}

/* 07 Betriebskostenabrechnung 2025 (umlagefähig) */
{
  const d = new Doc('Wittekind Hausverwaltung GmbH (fiktiv) · Lindenallee 14');
  d.titel('Betriebskostenabrechnung 2025, Gesamthaus', 14);
  d.p('Abrechnungszeitraum 01.01. bis 31.12.2025 · 8 Wohnungen, 518 m² · umlagefähige Kosten nach § 2 BetrKV');
  d.tab(['Kostenart', 'Schlüssel', 'Betrag'], [['Grundsteuer', 'Wohnfläche', '2.310 €'], ['Wasser und Abwasser', 'Verbrauch', '3.420 €'], ['Heizung und Warmwasser', 'HeizkostenV', '9.860 €'],
    ['Müllabfuhr', 'Wohneinheiten', '1.640 €'], ['Straßenreinigung', 'Wohnfläche', '290 €'], ['Gebäudeversicherung', 'Wohnfläche', '1.980 €'], ['Haftpflichtversicherung', 'Wohnfläche', '240 €'],
    ['Allgemeinstrom', 'Wohnfläche', '610 €'], ['Gartenpflege', 'Wohnfläche', '1.150 €'], ['Hausreinigung', 'Wohnfläche', '1.880 €'], { summe: ['Summe', '', '23.380 €'] }], [80, 50, 40], [2]);
  d.p('Vorauszahlungen der Mieter 2025: 15.780 € zuzüglich Leerstandsanteil, Nachzahlungen gering. Rückstände bestehen nicht.');
  d.speichern('07 Betriebskostenabrechnung 2025.pdf');
}

/* 08 Nicht umlagefähige Bewirtschaftungskosten 2025 = 504 €/Monat */
{
  const d = new Doc('Stiftberg Wohnbesitz GmbH (fiktiv) · Lindenallee 14');
  d.titel('Nicht umlagefähige Bewirtschaftungskosten 2025', 14);
  d.p('Kosten der Eigentümerin, die nicht auf die Mieter umgelegt werden');
  d.tab(['Kostenart', 'je Monat', 'je Jahr'], [['Mietverwaltung (8 Wohnungen zu 30 €)', '240 €', '2.880 €'], ['laufende Instandhaltung (Kleinaufträge, Wartung)', '220 €', '2.640 €'],
    ['Kontoführung, Porto, Steuerberatung anteilig', '44 €', '528 €'], { summe: ['Summe', '504 €', '6.048 €'] }], [100, 35, 35], [1, 2]);
  d.p('Größere Maßnahmen (Flachdach 2026) sind nicht enthalten, siehe Aufstellung Instandhaltung.');
  d.speichern('08 Bewirtschaftungskosten 2025.pdf');
}

/* 10 Marktbericht: Text des alten Berichts, „nach WEG aufgeteilt“ entfernt */
ausText('10', 'Weserbogen Bewertung (fiktiv) · Markt- und Standortanalyse · Testunterlage', [
  [/Mehrfamilienhaus, nach WEG aufgeteilt/, 'Mehrfamilienhaus, nicht aufgeteilt'],
  [/Einzelveräußerung der acht Wohnungen \(WEG-Aufteilung\s*liegt vor\)/, 'Aufteilung nach WEG und Einzelveräußerung der acht Wohnungen'],
  [/Flachdachabdichtung aus\s*der Bauzeit/, 'Flachdach 2026 neu abgedichtet'],
], '10 Marktbericht Lindenallee 14.pdf');

/* 11 bis 13 Mietverträge: Vermieterin ist die Eigentümerin des ganzen Hauses */
const MV = [
  [/\[Vermieter – Eigentümer der Wohnung Nr\. \d, Lindenallee 14\]/, '[Vermieterin – Eigentümerin des Hauses Lindenallee 14]'],
  [/\s*\(Wohnungseigentum nach der Teilungserklärung von 2014\),/, ','],
  [/Nicht umlagefähige Kosten der Gemeinschaft \(Verwaltung, Erhaltung,\s*Rücklage, Sonderumlagen\) trägt der Vermieter\./, 'Nicht umlagefähige Kosten (Verwaltung, Instandhaltung) trägt der Vermieter.'],
  [/Die Hausordnung und die Beschlüsse der Wohnungseigentümergemeinschaft zum Gebrauch des\s*Gemeinschaftseigentums sind Bestandteil dieses Vertrags\./, 'Die Hausordnung ist Bestandteil dieses Vertrags.'],
];
ausText('11', 'Wohnraummietvertrag · Lindenallee 14 · Wohnung 1', MV, '11 Mietvertrag WE 1 (unbefristet, ohne Staffel oder Index).pdf');
ausText('12', 'Wohnraummietvertrag · Lindenallee 14 · Wohnung 3', MV, '12 Mietvertrag WE 3 (Staffelmiete).pdf');
ausText('13', 'Wohnraummietvertrag · Lindenallee 14 · Wohnung 6', MV, '13 Mietvertrag WE 6 (Indexmiete).pdf');

/* 14 Gebäudeversicherung */
{
  const d = new Doc('Weserland Versicherung AG (fiktiv) · Versicherungsschein');
  d.titel('Wohngebäudeversicherung Lindenallee 14', 14);
  d.kv([['Versicherungsnehmerin', '[Eigentümerin]'], ['Versicherungsort', 'Lindenallee 14, 32049 Herford'], ['Gebäude', 'Mehrfamilienhaus, 8 Wohnungen, Baujahr 1996, massiv, Flachdach'],
    ['Versicherte Gefahren', 'Feuer, Leitungswasser, Sturm und Hagel, Elementar (ohne Sturmflut)'], ['Versicherungssumme', 'gleitender Neuwert (Wert 1914: 98.000 Mark)'],
    ['Jahresbeitrag 2026', '1.980 € einschließlich Versicherungsteuer'], ['Schäden der letzten 5 Jahre', '2023 Leitungswasser Wohnung 3, 4.100 € reguliert']]);
  d.speichern('14 Gebaeudeversicherung 2026.pdf');
}

/* 15 Wohnflächenberechnung */
{
  const d = new Doc('Architekturbüro Bergertor (fiktiv) · Wohnflächenberechnung nach WoFlV');
  d.titel('Wohnflächenberechnung Lindenallee 14', 14);
  d.p('Berechnung nach der Wohnflächenverordnung, Aufmaß 03/2016, Dachterrassen zu einem Viertel angerechnet');
  d.tab(['WE', 'Lage', 'Zimmer', 'Wohnfläche'], [['1', 'EG links', '3', '72 m²'], ['2', 'EG rechts', '2', '58 m²'], ['3', '1. OG links', '3', '72 m²'], ['4', '1. OG rechts', '2', '58 m²'],
    ['5', '2. OG links', '3', '72 m²'], ['6', '2. OG rechts', '2', '58 m²'], ['7', 'Staffelgeschoss links', '2', '64 m²'], ['8', 'Staffelgeschoss rechts', '2', '64 m²'], { summe: ['', 'Summe', '20', '518 m²'] }], [20, 80, 30, 40], [3]);
  d.speichern('15 Wohnflaechenberechnung.pdf');
}

console.log(geschrieben.join('\n'));
