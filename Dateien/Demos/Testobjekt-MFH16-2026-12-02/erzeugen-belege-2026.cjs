/* Funktionscheck 02.12.2026 Teil 2: Belege 2026 und WEG-Unterlagen fuer das Testobjekt MFH Musterallee 16, 33613 Bielefeld.
 * Alle Namen, Firmen und Betraege sind erfunden. Aufruf: node erzeugen-belege-2026.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
global.window = global;
const HIER = path.join(__dirname, 'Bestand-2026');
const geschrieben = [];
const { jsPDF } = require(path.join(__dirname, '../../../frontend/vendor/cdn/jspdf/2.5.1/jspdf.umd.min.js'));

const eur = (n) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const OBJ = 'Musterallee 16, 33613 Bielefeld';
const EIG = 'Max Mustermann, Musterstraße 1, 12345 Musterstadt';

class Doc {
  constructor(kopf) { this.d = new jsPDF({ unit: 'mm', format: 'a4' }); this.d.setProperties({ creator: 'DealPilot Testdaten (erfunden, 02.12.2026)' }); this.kopf = kopf || ''; this.y = 20; this.seite = 1; this._kopf(); }
  _kopf() { const d = this.d; if (this.kopf) { d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(110); d.text(this.kopf, 20, 12); d.setTextColor(0); } }
  _fuss() { const d = this.d; d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(120); d.text('Testunterlage Funktionscheck 02.12.2026, alle Angaben erfunden. Seite ' + this.seite, 20, 289); d.setTextColor(0); }
  platz(h) { if (this.y + h > 278) { this._fuss(); this.d.addPage(); this.seite++; this.y = 20; this._kopf(); } }
  titel(t, gr) { this.platz(12); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(gr || 15); this.d.text(t, 20, this.y); this.y += (gr || 15) * 0.5 + 3; }
  h(t) { this.platz(10); this.y += 2; this.d.setFont('helvetica', 'bold'); this.d.setFontSize(11); this.d.text(t, 20, this.y); this.y += 6; }
  p(t, gr) { this.d.setFont('helvetica', 'normal'); this.d.setFontSize(gr || 10); const z = this.d.splitTextToSize(String(t), 170); z.forEach((s) => { this.platz(5.2); this.d.text(s, 20, this.y); this.y += (gr || 10) * 0.48; }); this.y += 1.5; }
  kv(paare) { paare.forEach(([k, v]) => { this.platz(6); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(10); this.d.text(String(k), 20, this.y); this.d.setFont('helvetica', 'normal'); const z = this.d.splitTextToSize(String(v), 105); this.d.text(z, 85, this.y); this.y += Math.max(1, z.length) * 5 + 0.6; }); this.y += 2; }
  tab(sp, zeilen, opts) {
    opts = opts || {}; const br = opts.breiten || sp.map(() => 170 / sp.length); const re = opts.rechts || [];
    const x = []; let a = 20; br.forEach((b) => { x.push(a); a += b; });
    const zeile = (w, fett) => { this.platz(6.5); this.d.setFont('helvetica', fett ? 'bold' : 'normal'); this.d.setFontSize(9);
      w.forEach((v, i) => { const t = String(v == null ? '' : v); if (re.indexOf(i) >= 0) this.d.text(t, x[i] + br[i] - 1, this.y, { align: 'right' }); else this.d.text(this.d.splitTextToSize(t, br[i] - 2)[0], x[i], this.y); }); this.y += 5.6; };
    zeile(sp, true); this.d.line(20, this.y - 4, 190, this.y - 4);
    zeilen.forEach((z) => { if (z && z.__summe) { this.d.line(20, this.y - 4, 190, this.y - 4); zeile(z.werte, true); } else zeile(z, false); });
    this.y += 3;
  }
  speichern(name) { this._fuss(); const f = path.join(HIER, name); fs.mkdirSync(HIER, { recursive: true }); fs.writeFileSync(f, Buffer.from(this.d.output('arraybuffer'))); geschrieben.push(name); }
}

function rechnung(datei, absender, nr, datum, betreff, posten, ustSatz, zusatz) {
  const d = new Doc(absender);
  d.p(EIG, 9); d.y += 4;
  d.titel('Rechnung ' + nr, 14);
  d.kv([['Rechnungsdatum', datum], ['Leistungsort / Objekt', OBJ], ['Betreff', betreff]]);
  const netto = posten.reduce((s, p) => s + p[1], 0); const ust = Math.round(netto * ustSatz) / 100;
  d.tab(['Leistung', 'Betrag netto'], posten.map((p) => [p[0], eur(p[1])]).concat([{ __summe: true, werte: ['Summe netto', eur(netto)] }, ['Umsatzsteuer ' + ustSatz + ' %', eur(ust)], { __summe: true, werte: ['Rechnungsbetrag', eur(netto + ust)] }]), { breiten: [125, 45], rechts: [1] });
  if (zusatz) d.p(zusatz, 9);
  d.p('Zahlbar innerhalb von 14 Tagen ohne Abzug. Bankverbindung: Beispielbank eG, IBAN DE00 0000 0000 0000 0000 00 (Testwert).', 9);
  d.speichern(datei);
}

/* 1 Grundsteuer */
{ const d = new Doc('Steueramt der Gemeinde (Testunterlage)');
  d.p(EIG, 9); d.y += 4; d.titel('Grundsteuerbescheid 2026', 14);
  d.kv([['Bescheiddatum', '20.01.2026'], ['Objekt', OBJ], ['Kassenzeichen', '000.111.222 (Testwert)'], ['Grundsteuermessbetrag', '412,50 €'], ['Hebesatz Grundsteuer B', '660 %'], ['Jahresbetrag 2026', eur(2722.50)]]);
  d.tab(['Fälligkeit', 'Betrag'], [['15.02.2026', eur(680.63)], ['15.05.2026', eur(680.63)], ['15.08.2026', eur(680.62)], ['15.11.2026', eur(680.62)]], { breiten: [120, 50], rechts: [1] });
  d.p('Der Eigentümerwechsel zum 01.03.2026 ist berücksichtigt. Der Steuerschuldner für das Kalenderjahr 2026 ist nach § 9 GrStG der Eigentümer zu Beginn des Kalenderjahres, die Aufteilung regelt der Kaufvertrag.', 9);
  d.speichern('01-grundsteuerbescheid-2026.pdf'); }

/* 2 Gebaeudeversicherung */
{ const d = new Doc('Musterversicherung AG, Versicherungsplatz 2, 12345 Musterstadt');
  d.p(EIG, 9); d.y += 4; d.titel('Beitragsrechnung Wohngebäudeversicherung 2026', 13);
  d.kv([['Datum', '05.03.2026'], ['Versicherungsort', OBJ], ['Vertrag', 'WG-4711-0815 (Testwert)'], ['Zeitraum', '01.03.2026 bis 31.12.2026']]);
  d.tab(['Baustein', 'Beitrag'], [['Feuer, Leitungswasser, Sturm/Hagel', eur(2840.00)], ['Elementar', eur(410.00)], ['Gebäudehaftpflicht', eur(190.00)], { __summe: true, werte: ['Beitrag inkl. 19 % Versicherungsteuer', eur(3440.00)] }], { breiten: [120, 50], rechts: [1] });
  d.p('Umlagefähig nach § 2 Nr. 13 BetrKV.', 9);
  d.speichern('02-gebaeudeversicherung-2026.pdf'); }

/* 3 Heizungsreparatur (Erhaltung) */
rechnung('03-rechnung-heizung-reparatur.pdf', 'Muster Haustechnik GmbH, Heizweg 3, 12345 Musterstadt', 'HT-2026-0142', '18.04.2026', 'Reparatur Brennwertkessel, Austausch Umwälzpumpe',
  [['Umwälzpumpe Hocheffizienz, Austausch', 690.00], ['Brennerreinigung und Abgasmessung', 210.00], ['Arbeitszeit 8 Std. à 75,00 €', 600.00], ['Anfahrt', 45.00]], 19);

/* 4 Badsanierung WE 7 (Leerstand, Sanierung) */
rechnung('04-rechnung-badsanierung-we7.pdf', 'Muster Bad & Fliese GmbH, Fliesenring 9, 12345 Musterstadt', 'BF-27-311', '30.06.2026', 'Badsanierung Wohnung 7 (2. OG links), Leerstand',
  [['Abbruch Altbad, Entsorgung', 1450.00], ['Sanitärinstallation, neue Vorwand', 3900.00], ['Fliesenarbeiten Boden und Wand 24 m²', 3360.00], ['Sanitärobjekte (WC, Waschtisch, bodengleiche Dusche)', 2850.00], ['Elektro Bad', 980.00]], 19,
  'Hinweis: Die Leistung ersetzt das vorhandene Bad gleichwertig, keine Erweiterung der Wohnfläche.');

/* 5 Hausverwaltung */
rechnung('05-rechnung-hausverwaltung-2026.pdf', 'Musterverwaltung Haus & Hof GmbH, Verwalterring 5, 12345 Musterstadt', 'MV-2026-016', '15.12.2026', 'Mietverwaltung März bis Dezember 2026, 16 Einheiten',
  [['Verwaltergebühr 16 Einheiten × 10 Monate × 28,00 €', 4480.00], ['Erstellung Betriebskostenabrechnung 2026', 320.00]], 19);

/* 6 Zinsbescheinigung */
{ const d = new Doc('Beispielbank eG, Bankplatz 1, 12345 Musterstadt');
  d.p(EIG, 9); d.y += 4; d.titel('Jahreskontoauszug und Zinsbescheinigung 2026', 13);
  d.kv([['Datum', '05.01.2027'], ['Finanzierungsobjekt', OBJ]]);
  d.tab(['Darlehen', 'Zinsen 2026', 'Tilgung 2026', 'Restschuld 31.12.2026'], [['Annuitätendarlehen 900.000 €', eur(26437.50), eur(14512.31), eur(885487.69)], ['Tilgungsaussetzung 250.000 € (Bausparvertrag)', eur(8541.67), eur(0), eur(250000.00)], { __summe: true, werte: ['Summe', eur(34979.17), eur(14512.31), ''] }], { breiten: [70, 30, 30, 40], rechts: [1, 2, 3] });
  d.p('Zinsen ab Auszahlung 01.03.2026. Bausparbeiträge 2026: 10 × 625,00 € = 6.250,00 €.', 9);
  d.speichern('06-zinsbescheinigung-2026.pdf'); }

/* 7 Kleinteile: Rauchwarnmelder (Wartung, umlagefaehig) */
rechnung('07-rechnung-rauchwarnmelder.pdf', 'Muster Sicherheitsdienst KG, Wachstraße 4, 12345 Musterstadt', 'RW-27-090', '12.09.2026', 'Wartung Rauchwarnmelder 48 Stück',
  [['Jahreswartung 48 Melder à 4,50 €', 216.00], ['Austausch 3 Melder', 87.00]], 19);

/* 8 WEG-Protokoll (bewusst fuer ein MFH: die App soll erkennen, dass das Objekt keine WEG ist) */
{ const d = new Doc('Musterverwaltung Haus & Hof GmbH, WEG-Verwaltung');
  d.titel('Niederschrift der Eigentümerversammlung 2026', 13);
  d.kv([['Gemeinschaft', 'WEG ' + OBJ], ['Datum', '14.10.2026, 18:00 Uhr'], ['Versammlungsleiter', 'Verwalter (Testperson)'], ['Anwesend', '612,4/1.000 MEA']]);
  d.h('TOP 3 Beschluss über eine Sonderumlage Dachsanierung');
  d.p('Die Gemeinschaft beschließt die Sanierung der Dacheindeckung mit Gesamtkosten von 96.000 €. Die Finanzierung erfolgt über eine Sonderumlage von 96.000 € nach Miteigentumsanteilen, fällig in zwei Raten zum 01.12.2026 und 01.03.2027. Ja 9, Nein 1, Enthaltung 0. Beschluss angenommen.');
  d.h('TOP 4 Wirtschaftsplan 2027');
  d.p('Der Wirtschaftsplan 2027 wird in der vorgelegten Fassung mit einem Hausgeld von gesamt 38.400 € und einer Zuführung zur Erhaltungsrücklage von 9.600 € beschlossen.');
  d.speichern('08-weg-protokoll-2026.pdf'); }

/* 9 Wirtschaftsplan */
{ const d = new Doc('Musterverwaltung Haus & Hof GmbH, WEG-Verwaltung');
  d.titel('Wirtschaftsplan 2027', 14);
  d.kv([['Gemeinschaft', 'WEG ' + OBJ], ['Einheit', 'Wohnung 7, 62,5/1.000 MEA'], ['Beschluss', '14.10.2026']]);
  d.tab(['Kostenart', 'Gesamt', 'Anteil Einheit', 'umlagefähig'], [['Grundsteuer (nicht über WEG)', '', '', ''], ['Gebäudeversicherung', eur(3440), eur(215), 'ja'], ['Hausmeister', eur(6000), eur(375), 'ja'], ['Allgemeinstrom', eur(1800), eur(112.50), 'ja'], ['Verwaltung', eur(5760), eur(360), 'nein'], ['Instandhaltung laufend', eur(4000), eur(250), 'nein'], ['Zuführung Erhaltungsrücklage', eur(9600), eur(600), 'nein'], { __summe: true, werte: ['Hausgeld gesamt', eur(30600), eur(1912.50), ''] }], { breiten: [70, 35, 35, 30], rechts: [1, 2] });
  d.p('Monatliches Hausgeld Wohnung 7 ab 01.01.2027: 159,38 €.', 9);
  d.speichern('09-wirtschaftsplan-2027.pdf'); }

console.log(geschrieben.length + ' Dateien:\n' + geschrieben.join('\n'));
