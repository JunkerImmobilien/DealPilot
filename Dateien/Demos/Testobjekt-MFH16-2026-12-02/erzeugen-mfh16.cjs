/* Funktionscheck 02.12.2026 Teil 1: MFH 16 WE, Bj 1965, Bielefeld. Aufruf: node erzeugen-mfh16.cjs "<Ordner>" · alle Angaben erfunden */
'use strict';
/* Gesamtflow-Test 22.11.2026: erzeugt je Testobjekt die Unterlagen als PDF aus daten.json.
 * Alle Namen, Firmen und Straßen sind erfunden.
 *   node Dateien/Testunterlagen/Gesamtflow-2026-11-22/werkzeug/erzeugen.cjs
 * Excel danach: python Dateien/Testunterlagen/Gesamtflow-2026-11-22/werkzeug/xlsx.py */
const fs = require('fs');
const path = require('path');
const HIER = process.argv[2];
const WURZEL = 'E:/DealPilot/repo';
global.window = global;
const { jsPDF } = require(path.join(WURZEL, 'frontend/vendor/cdn/jspdf/2.5.1/jspdf.umd.min.js'));
const D = { firmen: { makler: 'Musterhaus Makler GmbH, Musterplatz 1, 12345 Musterstadt', verkaeufer: 'Muster Grundbesitz GmbH, Musterplatz 3, 12345 Musterstadt', verwaltung: 'Musterverwaltung Haus & Hof GmbH, Verwalterring 5, 12345 Musterstadt', bank: 'Beispielbank eG, Bankplatz 1, 12345 Musterstadt', kaeufer: 'Max Mustermann, Musterstraße 1, 12345 Musterstadt' } };
const F = D.firmen;

const eur = (n) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const eur0 = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €';
const zahl = (n, s) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: s || 0, maximumFractionDigits: s || 2 });
const anschrift = (o) => o.str + ' ' + o.hnr + ', ' + o.plz + ' ' + o.ort;

/* Ein Dokument = Liste von Blöcken. Seitenumbruch automatisch. */
class Doc {
  constructor(kopf) {
    this.d = new jsPDF({ unit: 'mm', format: 'a4' });
    this.d.setProperties({ creator: 'DealPilot Testdaten (erfunden, 30.11.2026)' });
    this.kopf = kopf || '';
    this.y = 20; this.seite = 1; this._kopf();
  }
  _kopf() { const d = this.d; if (this.kopf) { d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(110); d.text(this.kopf, 20, 12); d.setTextColor(0); } }
  _fuss() { const d = this.d; d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(120); d.text('Testunterlage Testobjekt MFH 30.11.2026, alle Angaben erfunden. Seite ' + this.seite, 20, 289); d.setTextColor(0); }
  platz(h) { if (this.y + h > 278) { this._fuss(); this.d.addPage(); this.seite++; this.y = 20; this._kopf(); } }
  titel(t, gr) { this.platz(12); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(gr || 15); this.d.text(t, 20, this.y); this.y += (gr || 15) * 0.5 + 3; }
  h(t) { this.platz(10); this.y += 2; this.d.setFont('helvetica', 'bold'); this.d.setFontSize(11); this.d.text(t, 20, this.y); this.y += 6; }
  p(t, gr) {
    this.d.setFont('helvetica', 'normal'); this.d.setFontSize(gr || 10);
    const zeilen = this.d.splitTextToSize(String(t), 170);
    zeilen.forEach((z) => { this.platz(5.2); this.d.text(z, 20, this.y); this.y += (gr || 10) * 0.48; });
    this.y += 1.5;
  }
  kv(paare) { paare.forEach(([k, v]) => { this.platz(6); this.d.setFont('helvetica', 'bold'); this.d.setFontSize(10); this.d.text(String(k), 20, this.y); this.d.setFont('helvetica', 'normal'); const z = this.d.splitTextToSize(String(v), 105); this.d.text(z, 85, this.y); this.y += Math.max(1, z.length) * 5 + 0.6; }); this.y += 2; }
  tab(spalten, zeilen, opts) {
    opts = opts || {};
    const breite = opts.breiten || spalten.map(() => 170 / spalten.length);
    const rechts = opts.rechts || [];
    const x = []; let a = 20; breite.forEach((b) => { x.push(a); a += b; });
    const zeile = (werte, fett) => {
      this.platz(6.5);
      this.d.setFont('helvetica', fett ? 'bold' : 'normal'); this.d.setFontSize(opts.gr || 9);
      werte.forEach((w, i) => { const t = String(w == null ? '' : w); if (rechts.indexOf(i) >= 0) this.d.text(t, x[i] + breite[i] - 1, this.y, { align: 'right' }); else this.d.text(this.d.splitTextToSize(t, breite[i] - 2)[0], x[i], this.y); });
      this.y += 5.6;
    };
    zeile(spalten, true); this.d.line(20, this.y - 4, 190, this.y - 4);
    zeilen.forEach((z) => { if (z && z.__summe) { this.d.line(20, this.y - 4, 190, this.y - 4); zeile(z.werte, true); } else zeile(z, false); });
    this.y += 3;
  }
  speichern(datei) { this._fuss(); fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, Buffer.from(this.d.output('arraybuffer'))); geschrieben.push(path.relative(path.join(HIER, '..'), datei)); }
}
const geschrieben = [];
const summe = (werte) => ({ __summe: true, werte });

/* Annuität mit tilgungsfreier Anlaufzeit, Monatsraten, Ergebnis Restschuld nach Bindung */
function annuitaet(dl) {
  const rate = Math.round(dl.summe * (dl.zins + dl.tilgung) / 100 / 12 * 100) / 100;
  const zinsrate = Math.round(dl.summe * dl.zins / 100 / 12 * 100) / 100;
  let rest = dl.summe; const plan = [];
  for (let m = 1; m <= dl.bindung * 12; m++) {
    const z = rest * dl.zins / 100 / 12;
    const t = m <= dl.tilgungsfrei_monate ? 0 : rate - z;
    rest -= t;
    if (m % 12 === 0) plan.push({ jahr: m / 12, rest: Math.round(rest * 100) / 100 });
  }
  return { rate, zinsrate, rest: Math.round(rest * 100) / 100, plan };
}
function expose(o, ziel) {
  const d = new Doc('Musterhaus Makler GmbH · Exposé');
  const e = o.expose;
  d.titel('Exposé · Kapitalanlage');
  d.p(o.art === 'ETW' ? 'Vermietete Eigentumswohnung' : 'Mehrfamilienhaus als Kapitalanlage', 12);
  d.p(anschrift(o) + (o.lage_einheit ? ', ' + o.lage_einheit : ''), 12);
  d.h('Kaufpreis ' + eur0(o.kaufpreis) + ' zzgl. Käuferprovision ' + zahl(o.makler_pct, 2) + ' % inkl. USt');
  d.p(e.text);
  d.h('Das Objekt auf einen Blick');
  const paare = [['Objektart', o.art === 'ETW' ? 'Eigentumswohnung' : 'Mehrfamilienhaus'], ['Baujahr', String(o.baujahr)],
    ['Wohnfläche', zahl(e.wfl, 1) + ' m²']];
  if (o.art === 'ETW') {
    paare.push(['Zimmer', String(o.zimmer)], ['Etage', o.etage === 0 ? 'Erdgeschoss' : o.etage + '. Obergeschoss'], ['Wohnanlage', o.we_gesamt + ' Einheiten'],
      ['Miteigentumsanteil', o.mea], ['Kaltmiete', eur(e.kalt) + ' im Monat (vermietet)'], ['Hausgeld', eur(e.hausgeld) + ' im Monat, davon umlagefähig ca. ' + eur(e.hausgeld_umlagefaehig)],
      ['Erhaltungsrücklage', 'ca. ' + eur0(e.ruecklage) + ' (Gemeinschaft)'], ['Sonderumlagen', e.sonderumlagen]);
  } else {
    const we = o.mieter.filter((m) => !m.nutzung).length, st = o.mieter.filter((m) => m.nutzung).length;
    paare.push(['Einheiten', we + ' Wohnungen, ' + st + (o.mieter.some((m) => m.nutzung === 'garage') ? ' Garagen' : ' Stellplätze')], ['Grundstück', zahl(o.grundstueck_m2) + ' m²'],
      ['Ist-Miete', e.ist_miete_text + ', ' + eur0(e.ist_miete_jahr) + ' im Jahr'], ['Nicht umlagefähige Kosten', 'ca. ' + eur0(e.bwk_nul) + ' im Jahr']);
  }
  paare.push(['Heizung', e.heizung], ['Energieausweis', o.energie.art + ', ' + o.energie.wert + ' kWh/(m²·a), Klasse ' + o.energie.klasse], ['Übergang', 'nach Vereinbarung, geplant ' + o.uebergang]);
  d.kv(paare);
  d.h('Lage');
  d.p('Ruhige Wohnlage im Stadtgebiet ' + o.ort + '. Einkaufsmöglichkeiten, Schulen und Bushaltestelle fußläufig erreichbar.');
  d.h('Kaufnebenkosten');
  d.kv([['Grunderwerbsteuer', zahl(o.grest_pct, 1) + ' %'], ['Notar und Grundbuch', 'ca. ' + zahl(o.notar_pct + o.grundbuch_pct, 1) + ' %'], ['Käuferprovision', zahl(o.makler_pct, 2) + ' % inkl. USt']]);
  d.p('Anbieter: ' + F.makler + '. Alle Angaben ohne Gewähr, sie stammen vom Verkäufer.', 8.5);
  d.speichern(ziel);
}

function mieterliste(o, ziel, stichtag) {
  const d = new Doc('Mieterliste · ' + anschrift(o));
  d.titel('Mieterliste');
  d.p('Objekt: ' + anschrift(o) + '. Stichtag ' + stichtag + '. Mieternamen sind aus Datenschutzgründen nicht enthalten.');
  const zeilen = o.mieter.map((m) => [m.nr, m.lage, m.nutzung ? m.nutzung === 'garage' ? 'Garage' : 'Stellplatz' : 'Wohnen', m.wfl ? zahl(m.wfl, 1) : '', m.kalt ? eur(m.kalt) : 'leer', m.nk ? eur(m.nk) : '', m.beginn || (m.leer_seit ? 'seit ' + m.leer_seit : ''), m.letzte_erhoehung || '', m.kaution ? eur0(m.kaution) : '']);
  const wfl = o.mieter.reduce((s, m) => s + (m.wfl || 0), 0), kalt = o.mieter.reduce((s, m) => s + (m.kalt || 0), 0), nk = o.mieter.reduce((s, m) => s + (m.nk || 0), 0);
  zeilen.push(summe(['Summe', '', '', zahl(wfl, 1), eur(kalt), eur(nk), '', '', '']));
  d.tab(['Nr.', 'Lage', 'Nutzung', 'm²', 'Kaltmiete', 'NK-VZ', 'Mietbeginn', 'letzte Erh.', 'Kaution'], zeilen,
    { breiten: [12, 22, 17, 12, 21, 20, 26, 22, 18], rechts: [3, 4, 5, 8], gr: 8.5 });
  d.p('Summe Kaltmiete ' + eur(kalt) + ' im Monat, ' + eur(kalt * 12) + ' im Jahr. Nebenkosten-Vorauszahlungen ' + eur(nk) + ' im Monat.');
  d.speichern(ziel);
}

function grundbuch(o, ziel) {
  const d = new Doc('Amtsgericht ' + o.ort + ' · Grundbuch (Muster)');
  d.titel('Grundbuchauszug (Muster)');
  const blatt = o.art === 'ETW' ? 'Wohnungsgrundbuch von ' + o.ort + ' Blatt 4' + o.hnr + '17' : 'Grundbuch von ' + o.ort + ' Blatt 3' + o.hnr + '08';
  d.p('Amtsgericht ' + o.ort + ' · ' + blatt + ' · Abruf vom 01.11.2023 (Muster, nicht amtlich)');
  d.h('Bestandsverzeichnis');
  if (o.art === 'ETW') d.p('Lfd. Nr. 1: ' + o.mea + ' Miteigentumsanteil an dem Grundstück Gemarkung ' + o.ort + ', Flur 12, Flurstück 345, Gebäude- und Freifläche, ' + o.str + ' ' + o.hnr + ', ' + zahl(o.grundstueck_m2) + ' m², verbunden mit dem Sondereigentum an der Wohnung Nr. ' + o.lage_einheit.split(',')[0].replace('WE ', '') + ' des Aufteilungsplans.');
  else d.p('Lfd. Nr. 1: Gemarkung ' + o.ort + ', Flur 12, Flurstück 346, Gebäude- und Freifläche, ' + o.str + ' ' + o.hnr + ', ' + zahl(o.grundstueck_m2) + ' m².');
  d.h('Abteilung I · Eigentümer');
  d.p('Muster Grundbesitz GmbH, Sitz Musterstadt. Aufgelassen am 12.03.2008, eingetragen am 30.05.2008.');
  d.h('Abteilung II · Lasten und Beschränkungen');
  d.p('Lfd. Nr. 1: Beschränkte persönliche Dienstbarkeit (Leitungsrecht) für die Stadtwerke Musterstadt GmbH. Eingetragen am 14.06.1975.');
  d.h('Abteilung III · Hypotheken, Grundschulden');
  d.p('Lfd. Nr. 1: Grundschuld ohne Brief zu ' + eur0(Math.round(o.kaufpreis * 0.4 / 1000) * 1000) + ' für die Musterbank eG. Zur Löschung bei Kaufpreiszahlung vorgesehen.');
  d.speichern(ziel);
}

function teilungserklaerung(o, ziel) {
  const d = new Doc('Teilungserklärung · ' + o.str + ' ' + o.hnr);
  d.titel('Teilungserklärung mit Gemeinschaftsordnung (Auszug)');
  d.p('Nach § 8 Wohnungseigentumsgesetz teilt die Eigentümerin das Grundstück ' + anschrift(o) + ' (' + zahl(o.grundstueck_m2) + ' m²) in ' + o.we_gesamt + ' Miteigentumsanteile, jeweils verbunden mit dem Sondereigentum an einer Wohnung. Urkunde Nr. 1234/1993 (Muster).');
  d.h('§ 1 Aufteilung');
  const rest = o.mea_n - o.mea_z;
  const n = o.we_gesamt - 1, je = Math.floor(rest / n);
  const zeilen = []; let vergeben = 0; const nrEig = parseInt(o.lage_einheit.replace(/\D+/g, ' ').trim().split(' ')[0], 10);
  for (let i = 1; i <= o.we_gesamt; i++) {
    if (i === nrEig) { zeilen.push(['WE ' + i, o.lage_einheit.split(', ')[1] || '', zahl(o.wfl, 1) + ' m²', o.mea]); continue; }
    const mea = (vergeben + je * 2 > rest && i === o.we_gesamt) ? rest - vergeben : (i === o.we_gesamt ? rest - vergeben : je); vergeben += mea;
    zeilen.push(['WE ' + i, '', zahl(Math.round(o.wfl * mea / o.mea_z * 10) / 10, 1) + ' m²', mea + '/' + o.mea_n]);
  }
  d.tab(['Einheit', 'Lage', 'Wohnfläche', 'Miteigentumsanteil'], zeilen, { breiten: [30, 50, 40, 50], rechts: [2, 3] });
  d.h('§ 5 Kostenverteilung');
  d.p('Die Lasten und Kosten des gemeinschaftlichen Eigentums tragen die Wohnungseigentümer nach dem Verhältnis ihrer Miteigentumsanteile, soweit nicht verbrauchsabhängig abgerechnet wird. Sonderumlagen werden nach Miteigentumsanteilen verteilt.');
  d.h('§ 7 Erhaltungsrücklage');
  d.p('Es wird eine angemessene Erhaltungsrücklage gebildet. Ihre Höhe beschließt die Versammlung mit dem Wirtschaftsplan.');
  d.h('§ 9 Sondernutzungsrechte');
  d.p('Der Einheit ' + o.lage_einheit.split(',')[0] + ' steht das Sondernutzungsrecht an dem Kellerraum gleicher Nummer zu.');
  d.speichern(ziel);
}

function energieausweis(o, ziel) {
  const e = o.energie;
  const d = new Doc('Energieausweis für Wohngebäude (Muster)');
  d.titel('Energieausweis für Wohngebäude');
  d.p('gemäß Gebäudeenergiegesetz (GEG) · ' + e.art + ' · gültig bis ' + e.gueltig + ' · Registriernummer NW-2021-000' + o.hnr + '-MUSTER');
  d.kv([['Gebäude', anschrift(o)], ['Gebäudetyp', o.art === 'ETW' ? 'Mehrfamilienhaus (Wohnanlage)' : 'Mehrfamilienhaus'], ['Baujahr Gebäude', String(o.baujahr)], ['Baujahr Wärmeerzeuger', String(e.heizung_bj)],
    ['Gebäudenutzfläche (AN)', zahl(e.nutzflaeche) + ' m²'], ['Wesentlicher Energieträger', e.traeger],
    [e.art === 'Verbrauchsausweis' ? 'Endenergieverbrauch' : 'Endenergiebedarf', e.wert + ' kWh/(m²·a)'], ['Energieeffizienzklasse', e.klasse]]);
  d.h('Modernisierungsempfehlungen');
  d.p('Dämmung der obersten Geschossdecke, Austausch des Wärmeerzeugers gegen eine Wärmepumpe, hydraulischer Abgleich.');
  d.speichern(ziel);
}

function protokoll(o, w, ziel) {
  const d = new Doc('WEG ' + o.str + ' ' + o.hnr + ' · Protokoll ' + w.jahr);
  d.titel('Protokoll der ordentlichen Eigentümerversammlung ' + w.jahr);
  d.p('Wohnungseigentümergemeinschaft ' + anschrift(o) + '. Versammlung am ' + w.datum + ', 18:00 Uhr, Gemeinschaftsraum. Verwalter: ' + F.verwaltung + '.');
  d.p('Anwesend oder vertreten: ' + Math.round(o.mea_n * 0.71) + '/' + o.mea_n + ' Miteigentumsanteile. Die Versammlung ist beschlussfähig.');
  d.h('Beschlüsse');
  w.beschluesse.forEach((b) => d.p(b));
  d.h('Erhaltungsrücklage');
  d.p('Stand der Erhaltungsrücklage zum 31.12.' + (w.jahr - 1) + ': ' + eur(w.ruecklage_stand) + '.');
  if (w.angekuendigt) { d.h('Ausblick'); d.p('Angekündigt, noch nicht beschlossen: ' + w.angekuendigt.zweck + ', geschätzt ' + eur0(w.angekuendigt.betrag) + ', voraussichtlich ' + w.angekuendigt.jahr + '.'); }
  d.p('Ende der Versammlung 19:40 Uhr. Für die Richtigkeit: die Verwaltung, die Vorsitzende des Verwaltungsbeirats (Namen nicht wiedergegeben).', 9);
  d.speichern(ziel);
}

function wirtschaftsplan(o, w, ziel) {
  const d = new Doc('WEG ' + o.str + ' ' + o.hnr + ' · Wirtschaftsplan ' + w.jahr);
  const einh = o.lage_einheit.split(',')[0];
  d.titel('Einzelwirtschaftsplan ' + w.jahr);
  d.p('Wohnungseigentümergemeinschaft ' + anschrift(o) + '. Verwaltung: ' + F.verwaltung + '. Beschlossen in der Eigentümerversammlung ' + w.jahr + ', gültig ab 01.01.' + w.jahr + '.');
  d.p('Einheit ' + einh + ', Miteigentumsanteil ' + o.mea + '.');
  const pos = verteilen(w);
  d.tab(['Position', 'umlagefähig', 'Betrag je Jahr'], pos.map((p) => [p[0], p[1] === true ? 'ja' : p[1] === false ? 'nein' : 'Rücklage', eur(p[2])]), { breiten: [100, 30, 40], rechts: [2] });
  const ges = w.uml + w.nul + w.rue;
  d.kv([['Summe umlagefähige Kosten', eur(w.uml)], ['Summe nicht umlagefähige Kosten', eur(w.nul)], ['Zuführung Erhaltungsrücklage', eur(w.rue)], ['Hausgeld gesamt je Jahr', eur(ges)], ['Hausgeld je Monat', eur(ges / 12)]]);
  d.h('Gesamtwirtschaftsplan der Gemeinschaft');
  const f = o.mea_n / o.mea_z;
  d.kv([['Umlagefähige Kosten gesamt', eur(Math.round(w.uml * f))], ['Nicht umlagefähige Kosten gesamt', eur(Math.round(w.nul * f))], ['Zuführung Erhaltungsrücklage gesamt', eur(Math.round(w.rue * f))]]);
  d.p('Das Hausgeld ist monatlich im Voraus bis zum 3. Werktag fällig.');
  d.speichern(ziel);
}

/* Positionen so verteilen, dass die Summen exakt stimmen */
function verteilen(w) {
  const u = [['Heizung und Warmwasser', 0.36], ['Wasser und Abwasser', 0.16], ['Müllabfuhr', 0.07], ['Gebäudeversicherung', 0.12], ['Allgemeinstrom', 0.03], ['Hausreinigung', 0.12], ['Gartenpflege', 0.06], ['Hausmeister', 0.06], ['Schornsteinfeger', 0.02]];
  const n = [['Verwaltervergütung', 0.55], ['Instandhaltung laufend', 0.35], ['Bankgebühren und Sonstiges', 0.10]];
  const aus = (liste, gesamt, flag) => { let rest = gesamt; return liste.map((p, i) => { const b = i === liste.length - 1 ? rest : Math.round(gesamt * p[1]); rest -= b; return [p[0], flag, b]; }); };
  return aus(u, w.uml, true).concat(aus(n, w.nul, false)).concat([['Zuführung Erhaltungsrücklage', null, w.rue]]);
}

function hausgeldabrechnung(o, a, ziel, wp) {
  const d = new Doc('WEG ' + o.str + ' ' + o.hnr + ' · Jahresabrechnung ' + a.jahr);
  const einh = o.lage_einheit.split(',')[0];
  d.titel('Hausgeldabrechnung ' + a.jahr + ' · Einzelabrechnung');
  d.p('Wohnungseigentümergemeinschaft ' + anschrift(o) + '. Abrechnungszeitraum 01.01.' + a.jahr + ' bis 31.12.' + a.jahr + '. Einheit ' + einh + ', Miteigentumsanteil ' + o.mea + '.');
  const pos = verteilen(a);
  d.tab(['Position', 'umlagefähig', 'Anteil Einheit'], pos.map((p) => [p[0], p[1] === true ? 'ja' : p[1] === false ? 'nein' : 'Rücklage', eur(p[2])]), { breiten: [100, 30, 40], rechts: [2] });
  const ist = a.uml + a.nul + a.rue, vz = wp.uml + wp.nul + wp.rue;
  d.kv([['Summe umlagefähige Kosten', eur(a.uml)], ['Summe nicht umlagefähige Kosten', eur(a.nul)], ['Zuführung Erhaltungsrücklage', eur(a.rue)], ['Kosten gesamt', eur(ist)], ['Geleistete Hausgeldvorauszahlungen', eur(vz)],
    [ist >= vz ? 'Nachzahlung' : 'Guthaben', eur(Math.abs(ist - vz))]]);
  const so = (o.weg || []).find((w) => w.sonderumlage && w.jahr === a.jahr);
  if (so) { d.h('Sonderumlage'); d.p('Zusätzlich zum Hausgeld: Sonderumlage ' + so.sonderumlage.zweck + ', Anteil der Einheit ' + eur(so.sonderumlage.einheit) + ', gezahlt in ' + so.sonderumlage.raten.length + ' Rate(n) (' + so.sonderumlage.raten.map((r) => r[0] + ': ' + eur(r[1])).join(', ') + '). Nicht in den Summen oben enthalten.'); }
  d.speichern(ziel);
}

function nkAbrechnungMieter(o, ziel) {
  const n = o.nk_abrechnung;
  const d = new Doc('Betriebskostenabrechnung ' + n.jahr + ' · ' + o.lage_einheit.split(',')[0]);
  d.titel('Betriebskostenabrechnung ' + n.jahr);
  d.p('Vermieter: ' + F.kaeufer + '. Mieter der Wohnung ' + o.lage_einheit + ', ' + anschrift(o) + ' (Name nicht wiedergegeben). Abrechnungszeitraum 01.01. bis 31.12.' + n.jahr + '.');
  const s = n.kosten.reduce((a, k) => a + k[1], 0), vz = n.vz_monat * 12;
  d.tab(['Kostenart (§ 2 BetrKV)', 'Anteil Wohnung'], n.kosten.map((k) => [k[0], eur(k[1])]).concat([summe(['Summe', eur(s)])]), { breiten: [120, 50], rechts: [1] });
  d.kv([['Vorauszahlungen (12 × ' + eur(n.vz_monat) + ')', eur(vz)], [s > vz ? 'Nachzahlung Mieter' : 'Guthaben Mieter', eur(Math.abs(s - vz))]]);
  d.speichern(ziel);
}

function bkAbrechnungHaus(o, b, ziel) {
  const d = new Doc('Betriebskostenabrechnung ' + b.jahr + ' · ' + anschrift(o));
  d.titel('Betriebskostenabrechnung ' + b.jahr + ' (Gesamthaus)');
  d.p('Objekt: ' + anschrift(o) + ', Wohnfläche ' + zahl(o.wfl) + ' m². Abrechnungszeitraum 01.01. bis 31.12.' + b.jahr + '. Verteilung nach Wohnfläche, Wasser nach Zählern.');
  const s = b.kosten.reduce((a, k) => a + k[1], 0);
  d.tab(['Umlagefähige Kosten (§ 2 BetrKV)', 'Betrag'], b.kosten.map((k) => [k[0], eur(k[1])]).concat([summe(['Summe umlagefähig', eur(s)])]), { breiten: [120, 50], rechts: [1] });
  const n = b.nicht_umlagefaehig.reduce((a, k) => a + k[1], 0);
  d.tab(['Nicht umlagefähige Kosten (Eigentümer)', 'Betrag'], b.nicht_umlagefaehig.map((k) => [k[0], eur(k[1])]).concat([summe(['Summe nicht umlagefähig', eur(n)])]), { breiten: [120, 50], rechts: [1] });
  d.p('Je Quadratmeter Wohnfläche umlagefähig: ' + eur(s / o.wfl) + ' im Jahr, ' + eur(s / o.wfl / 12) + ' im Monat.');
  d.speichern(ziel);
}

function mieterhoehung(o, m, ziel) {
  const d = new Doc('Mieterhöhungsverlangen ' + m.nr);
  d.titel('Mieterhöhungsverlangen nach § 558 BGB', 13);
  d.p('Vermieter: ' + F.kaeufer + '. An den Mieter der Wohnung ' + m.nr + ', ' + anschrift(o) + ' (Name nicht wiedergegeben). Datum ' + m.datum + '.');
  d.p('Sehr geehrte Damen und Herren, die Nettokaltmiete Ihrer Wohnung (' + zahl(m.wfl) + ' m²) beträgt derzeit ' + eur(m.alt) + ' im Monat (' + zahl(m.alt / m.wfl, 2) + ' €/m²). Sie ist seit mindestens 15 Monaten unverändert.');
  d.p('Ich bitte Sie, einer Erhöhung der Nettokaltmiete auf ' + eur(m.neu) + ' im Monat (' + zahl(m.neu / m.wfl, 2) + ' €/m²) mit Wirkung ab ' + m.ab + ' zuzustimmen. Das ist eine Erhöhung um ' + eur(m.neu - m.alt) + ' oder ' + zahl((m.neu / m.alt - 1) * 100, 1) + ' %.');
  d.p('Begründung: Mietspiegel der Stadt ' + o.ort + ', Baualtersklasse ' + (o.baujahr < 1970 ? '1949 bis 1969' : o.baujahr >= 1990 ? '1990 bis 2004' : '1970 bis 1979') + ', mittlere Lage. Die neue Miete liegt innerhalb der dort genannten Spanne. Die Nebenkostenvorauszahlung bleibt unverändert.');
  d.p('Bitte erklären Sie Ihre Zustimmung bis zum Ablauf des zweiten Kalendermonats nach Zugang dieses Schreibens. Mit freundlichen Grüßen, der Vermieter.');
  d.speichern(ziel);
}

function mietvertrag(o, m, ziel) {
  const d = new Doc('Wohnraummietvertrag ' + m.nr);
  d.titel('Wohnraummietvertrag');
  d.p('Vermieter: Muster Grundbesitz GmbH, Musterplatz 3, 12345 Musterstadt. Mieter: Mieter ' + m.nr + ' (Platzhalter).');
  d.h('§ 1 Mietsache'); d.p('Vermietet wird die Wohnung ' + o.lage_einheit + ' im Haus ' + anschrift(o) + ', Wohnfläche ' + zahl(m.wfl, 1) + ' m², ' + m.zimmer + ' Zimmer, Küche, Bad, Balkon, Kellerraum.');
  d.h('§ 2 Mietzeit'); d.p('Das Mietverhältnis beginnt am ' + m.beginn + ' und läuft auf unbestimmte Zeit.');
  d.h('§ 3 Miete'); d.p('Die Nettokaltmiete beträgt ' + eur(m.vorher || m.kalt) + ' im Monat. Dazu kommt eine Vorauszahlung auf die Betriebskosten von ' + eur(m.nk) + (m.hk ? ' und auf die Heizkosten von ' + eur(m.hk) : '') + '.');
  if (m.vorher) d.p('Nachtrag vom ' + m.letzte_erhoehung + ': Die Nettokaltmiete beträgt ab ' + m.letzte_erhoehung + ' ' + eur(m.kalt) + ' im Monat (Zustimmung zur Mieterhöhung nach § 558 BGB).');
  d.h('§ 4 Kaution'); d.p('Der Mieter leistet eine Kaution von ' + eur(m.kaution) + '.');
  d.speichern(ziel);
}

function sanierungsangebot(o, ziel) {
  const s = o.sanierung;
  const d = new Doc(s.firma.split(',')[0] + ' · Angebot');
  d.titel('Angebot Nr. A-' + o.hnr + '-2023');
  d.p(s.firma + '. An ' + F.kaeufer + '. Bauvorhaben: ' + s.titel + ', ' + anschrift(o) + '. Angebotsdatum 20.11.2023, gültig 3 Monate. Ausführung geplant ' + s.ausfuehrung + '.');
  const netto = s.pos.reduce((a, p) => a + p[1], 0), ust = Math.round(netto * s.ust) / 100;
  d.tab(['Pos.', 'Leistung', 'Netto'], s.pos.map((p, i) => [String(i + 1), p[0], eur(p[1])]), { breiten: [15, 115, 40], rechts: [2] });
  d.kv([['Summe netto', eur(netto)], ['Umsatzsteuer ' + s.ust + ' %', eur(ust)], ['Angebotssumme brutto', eur(netto + ust)]]);
  d.p('Darin enthaltene Lohnkosten rund 45 % der Nettosumme. Zahlung nach Baufortschritt.');
  d.speichern(ziel);
  return netto + ust;
}

function darlehen(o, ziel) {
  const dl = o.darlehen, a = annuitaet(dl);
  const d = new Doc('Musterbank eG · Darlehensvertrag ' + dl.vertrag);
  d.titel('Darlehensvertrag (Annuitätendarlehen)');
  d.p('Darlehensgeberin: ' + F.bank + '. Darlehensnehmer: ' + F.kaeufer + '. Vertragsnummer ' + dl.vertrag + '. Beleihungsobjekt: ' + anschrift(o) + (o.lage_einheit ? ', ' + o.lage_einheit : '') + '.');
  d.kv([['Darlehensart', 'Annuitätendarlehen'], ['Nettodarlehensbetrag', eur(dl.summe)], ['Auszahlungskurs', zahl(dl.auszahlung_pct) + ' % (kein Disagio)'], ['Auszahlung', 'voll am ' + dl.auszahlung],
    ['Sollzins gebunden', zahl(dl.zins, 2) + ' % p. a., fest für ' + dl.bindung + ' Jahre'], ['Anfängliche Tilgung', zahl(dl.tilgung, 2) + ' % p. a. zuzüglich ersparter Zinsen'],
    ['Tilgungsfreie Anlaufzeit', dl.tilgungsfrei_monate ? dl.tilgungsfrei_monate + ' Monate (nur Zinsen, ' + eur(a.zinsrate) + ' im Monat)' : 'keine'],
    ['Monatsrate', eur(a.rate) + (dl.tilgungsfrei_monate ? ' ab dem ' + (dl.tilgungsfrei_monate + 1) + '. Monat' : '')],
    ['Sondertilgung', 'jährlich bis ' + dl.sondertilgung_pct + ' % des Nettodarlehensbetrags (' + eur(dl.summe * dl.sondertilgung_pct / 100) + ') ohne Vorfälligkeitsentschädigung'],
    ['Bereitstellungszins', dl.bereitstellungsfrei_monate + ' Monate frei, danach ' + zahl(dl.bereitstellung_pct_monat, 2) + ' % im Monat'],
    ['Restschuld Ende Zinsbindung', eur(a.rest) + ' (ohne Sondertilgungen)'],
    ['Anschlussfinanzierung', 'Angebot spätestens 6 Monate vor Ablauf. Kalkulatorisch angenommen: ' + zahl(dl.anschluss_zins, 2) + ' % Sollzins'],
    ['Sicherheit', 'Buchgrundschuld über ' + eur0(dl.summe) + ' an erster Rangstelle']]);
  d.h('Tilgungsplan (Jahresende, ohne Sondertilgungen)');
  d.tab(['Jahr', 'Restschuld'], a.plan.map((p) => [String(p.jahr), eur(p.rest)]), { breiten: [40, 60], rechts: [1] });
  d.speichern(ziel);
  return a;
}


/* ───────── Funktionscheck 02.12.2026 · MFH 16 WE, nicht aufgeteilt, Ankauf ───────── */
const W = (nr, lage, wfl, zimmer, kalt, nk, beginn, extra) => Object.assign({ nr: 'WE ' + nr, lage, wfl, zimmer, kalt, nk, beginn, kaution: kalt ? Math.round(kalt * 3) : 0, art: 'unbefristet' }, extra || {});
const O = {
  str: 'Musterallee', hnr: '16', plz: '33613', ort: 'Bielefeld', art: 'MFH', baujahr: 1965, wfl: 1048, grundstueck_m2: 1450,
  kaufpreis: 1290000, makler_pct: 3.57, grest_pct: 6.5, notar_pct: 1.5, grundbuch_pct: 0.5, uebergang: '01.03.2027', kaufdatum: '15.01.2027',
  inventar: 6000,
  mieter: [
    W(1, 'EG links', 58, 2, 395, 170, '01.03.2009', { letzte_erhoehung: '01.04.2021' }),
    W(2, 'EG Mitte links', 64, 2.5, 470, 185, '01.06.2019', { letzte_erhoehung: '01.06.2023', kueche: 25, art: 'unbefristet, Einbauküche mitvermietet (25 € Zuschlag)' }),
    W(3, 'EG Mitte rechts', 68, 3, 0, 0, '', { leer_seit: '01.05.2026', art: 'leer, sanierungsbedürftig (Bad, Elektrik, Böden)' }),
    W(4, 'EG rechts', 72, 3, 520, 205, '01.10.2016', { letzte_erhoehung: '01.10.2022' }),
    W(5, '1. OG links', 58, 2, 360, 170, '01.01.2004', { letzte_erhoehung: '01.07.2019' }),
    W(6, '1. OG Mitte links', 64, 2.5, 505, 185, '01.08.2022', { art: 'Staffelmiete (+15 € jährlich zum 01.08.)', staffel: 15 }),
    W(7, '1. OG Mitte rechts', 68, 3, 515, 195, '01.04.2020', { letzte_erhoehung: '01.04.2024', kueche: 30, art: 'unbefristet, Einbauküche mitvermietet (30 € Zuschlag)' }),
    W(8, '1. OG rechts', 72, 3, 455, 205, '01.05.2012', { letzte_erhoehung: '01.02.2022' }),
    W(9, '2. OG links', 58, 2, 430, 170, '01.09.2021', { art: 'Indexmiete (VPI, Basis 2020 = 100)', index: true, letzte_erhoehung: '01.09.2025' }),
    W(10, '2. OG Mitte links', 64, 2.5, 415, 185, '01.11.2014', { letzte_erhoehung: '01.11.2020' }),
    W(11, '2. OG Mitte rechts', 68, 3, 0, 0, '', { leer_seit: '01.09.2026', art: 'leer, Mieterwechsel, renoviert' }),
    W(12, '2. OG rechts', 72, 3, 560, 205, '01.02.2023', { kueche: 30, art: 'unbefristet, Einbauküche mitvermietet (30 € Zuschlag)' }),
    W(13, 'DG links', 58, 2, 410, 165, '01.07.2018', { letzte_erhoehung: '01.07.2022' }),
    W(14, 'DG Mitte links', 64, 2.5, 475, 180, '01.03.2022', { art: 'Indexmiete (VPI, Basis 2020 = 100)', index: true, letzte_erhoehung: '01.03.2025' }),
    W(15, 'DG Mitte rechts', 68, 3, 340, 190, '01.10.1998', { letzte_erhoehung: '01.10.2017' }),
    W(16, 'DG rechts', 72, 3, 540, 200, '01.12.2019', { letzte_erhoehung: '01.12.2023' }),
    { nr: 'SP 1', lage: 'Stellplatz 1', nutzung: 'stellplatz', wfl: 0, kalt: 35, nk: 0, beginn: '01.06.2019', art: 'unbefristet' },
    { nr: 'SP 2', lage: 'Stellplatz 2', nutzung: 'stellplatz', wfl: 0, kalt: 35, nk: 0, beginn: '01.10.2016', art: 'unbefristet' },
    { nr: 'SP 3', lage: 'Stellplatz 3', nutzung: 'stellplatz', wfl: 0, kalt: 35, nk: 0, beginn: '01.08.2022', art: 'unbefristet' },
    { nr: 'SP 4', lage: 'Stellplatz 4', nutzung: 'stellplatz', wfl: 0, kalt: 0, nk: 0, beginn: '', leer_seit: '01.01.2026', art: 'leer' },
    { nr: 'G 1', lage: 'Garage 1', nutzung: 'garage', wfl: 0, kalt: 60, nk: 0, beginn: '01.04.2020', art: 'unbefristet' },
    { nr: 'G 2', lage: 'Garage 2', nutzung: 'garage', wfl: 0, kalt: 60, nk: 0, beginn: '01.02.2023', art: 'unbefristet' }
  ],
  energie: { art: 'Verbrauchsausweis', wert: 168, klasse: 'F', traeger: 'Erdgas', heizung_bj: 2008, gueltig: '31.03.2031', nutzflaeche: 1258 },
  sanierung: { firma: 'Muster Bau GmbH, Handwerkerweg 2, 12345 Musterstadt', titel: 'Sanierung der Leerwohnungen WE 3 und WE 11, Dachdämmung und Fenstertausch', ausfuehrung: '2027', ust: 19,
    pos: [['WE 3: Bad komplett, Elektrik erneuern, Böden und Malerarbeiten', 38500], ['WE 11: Bad modernisieren, Böden', 16500], ['Dachdämmung (Zwischensparren) und Dachfenster, 420 m²', 62000], ['Fenstertausch Treppenhaus und 8 Wohnungen (Kunststoff, 3-fach)', 41000], ['Treppenhaus: Malerarbeiten und LED-Beleuchtung', 9800]] },
  darlehen: { summe: 900000, zins: 3.75, tilgung: 2, bindung: 10, auszahlung: '01.03.2027', auszahlung_pct: 100, tilgungsfrei_monate: 0, sondertilgung_pct: 5,
    bereitstellungsfrei_monate: 3, bereitstellung_pct_monat: 0.25, anschluss_zins: 4.5, vertrag: 'BB-2027-0216' },
  tad: { summe: 250000, zins: 3.95, bindung: 15, vertrag: 'BB-2027-0217', bspv: { summe: 250000, sparrate: 1250, guthaben_zins: 0.1, darlehen_zins: 2.35, abschlussgebuehr_pct: 1.6, zuteilung: '2041', tarif: 'Muster Bauspar Tarif N25', vertrag: 'BSV-55-123456' } },
  bk: { jahr: 2025, kosten: [['Grundsteuer', 3920], ['Wasser und Abwasser', 9860], ['Müllabfuhr', 3240], ['Gebäudeversicherung', 4680], ['Allgemeinstrom', 980], ['Hausreinigung', 4320], ['Gartenpflege', 1850], ['Hausmeister', 2900], ['Schornsteinfeger', 520], ['Heizung und Warmwasser', 17600]],
    nicht_umlagefaehig: [['Verwaltung (16 × 300 €, 6 × 40 €)', 5040], ['Instandhaltung laufend', 7100], ['Bankgebühren und Sonstiges', 360]] }
};
const kaltSumme = O.mieter.reduce((s, m) => s + (m.kalt || 0), 0) + O.mieter.reduce((s, m) => s + (m.kueche || 0), 0);
O.expose = { wfl: O.wfl, ist_miete_jahr: kaltSumme * 12, ist_miete_text: 'Ist-Miete ' + eur0(kaltSumme) + ' im Monat (14 von 16 Wohnungen vermietet, WE 3 und WE 11 leer)', bwk_nul: 12500,
  heizung: 'Gas-Zentralheizung 2008', text: 'Solides Mehrfamilienhaus von 1965 mit 16 Wohnungen, vier Stellplätzen und zwei Garagen in Bielefeld. Zwei Wohnungen stehen leer (eine sanierungsbedürftig), viele Mieten liegen deutlich unter dem Mietspiegel. Fenster überwiegend 1994, Heizung 2008, Dach ungedämmt. Ideal für Investoren mit Wertsteigerungsstrategie. Mitverkauft werden drei Einbauküchen (WE 2, 7, 12) für zusammen 6.000 €.' };

function mietvertragStaffel(o, m, ziel) {
  const d = new Doc('Wohnraummietvertrag ' + m.nr + ' (Staffelmiete)');
  d.titel('Wohnraummietvertrag mit Staffelmiete');
  d.p('Vermieter: ' + F.verkaeufer + '. Mieter: Mieter ' + m.nr + ' (Platzhalter).');
  d.h('§ 1 Mietsache'); d.p('Vermietet wird die Wohnung ' + m.nr + ', ' + m.lage + ', im Haus ' + anschrift(o) + ', Wohnfläche ' + zahl(m.wfl, 1) + ' m², ' + zahl(m.zimmer) + ' Zimmer, Küche, Bad, Kellerraum.');
  d.h('§ 2 Mietzeit'); d.p('Das Mietverhältnis beginnt am ' + m.beginn + ' und läuft auf unbestimmte Zeit.');
  d.h('§ 3 Miete (Staffelmiete nach § 557a BGB)');
  const st = [['ab ' + m.beginn, m.kalt]]; const j0 = parseInt(m.beginn.slice(-4), 10);
  for (let i = 1; i <= 6; i++) st.push(['ab 01.08.' + (j0 + i), m.kalt + m.staffel * i]);
  d.tab(['Zeitraum', 'Nettokaltmiete je Monat'], st.map((s) => [s[0], eur(s[1])]), { breiten: [60, 60], rechts: [1] });
  d.p('Während der Laufzeit der Staffelmiete ist eine Erhöhung nach §§ 558 bis 559b BGB ausgeschlossen. Vorauszahlung Betriebskosten ' + eur(m.nk) + ' im Monat.');
  d.h('§ 4 Kaution'); d.p('Der Mieter leistet eine Kaution von ' + eur(m.kaution) + '.');
  d.speichern(ziel);
}
function mietvertragIndex(o, m, ziel) {
  const d = new Doc('Wohnraummietvertrag ' + m.nr + ' (Indexmiete)');
  d.titel('Wohnraummietvertrag mit Indexmiete');
  d.p('Vermieter: ' + F.verkaeufer + '. Mieter: Mieter ' + m.nr + ' (Platzhalter).');
  d.h('§ 1 Mietsache'); d.p('Vermietet wird die Wohnung ' + m.nr + ', ' + m.lage + ', im Haus ' + anschrift(o) + ', Wohnfläche ' + zahl(m.wfl, 1) + ' m², ' + zahl(m.zimmer) + ' Zimmer, Küche, Bad, Kellerraum.');
  d.h('§ 2 Mietzeit'); d.p('Das Mietverhältnis beginnt am ' + m.beginn + ' und läuft auf unbestimmte Zeit.');
  d.h('§ 3 Miete (Indexmiete nach § 557b BGB)');
  d.p('Die Nettokaltmiete beträgt zu Beginn ' + eur(Math.round(m.kalt / 1.11)) + ' im Monat. Sie ist an den Verbraucherpreisindex für Deutschland (VPI, 2020 = 100) gebunden. Ändert sich der Index, kann jede Partei durch Erklärung in Textform eine entsprechende Anpassung verlangen, frühestens ein Jahr nach der letzten Änderung.');
  d.p('Letzte Anpassung zum ' + m.letzte_erhoehung + ' auf ' + eur(m.kalt) + ' im Monat. Vorauszahlung Betriebskosten ' + eur(m.nk) + ' im Monat.');
  d.h('§ 4 Kaution'); d.p('Der Mieter leistet eine Kaution von ' + eur(m.kaution) + '.');
  d.speichern(ziel);
}
function mietvertragKueche(o, m, ziel) {
  const d = new Doc('Wohnraummietvertrag ' + m.nr);
  d.titel('Wohnraummietvertrag');
  d.p('Vermieter: ' + F.verkaeufer + '. Mieter: Mieter ' + m.nr + ' (Platzhalter).');
  d.h('§ 1 Mietsache'); d.p('Vermietet wird die Wohnung ' + m.nr + ', ' + m.lage + ', im Haus ' + anschrift(o) + ', Wohnfläche ' + zahl(m.wfl, 1) + ' m², ' + zahl(m.zimmer) + ' Zimmer, Bad, Kellerraum. Mitvermietet ist die Einbauküche (Herd, Kühlschrank, Spüle, Unterschränke).');
  d.h('§ 2 Mietzeit'); d.p('Das Mietverhältnis beginnt am ' + m.beginn + ' und läuft auf unbestimmte Zeit.');
  d.h('§ 3 Miete'); d.p('Die Nettokaltmiete für die Wohnung beträgt ' + eur(m.kalt) + ' im Monat. Für die Einbauküche wird ein Zuschlag von ' + eur(m.kueche) + ' im Monat vereinbart. Vorauszahlung Betriebskosten ' + eur(m.nk) + ' im Monat.');
  d.h('§ 4 Kaution'); d.p('Der Mieter leistet eine Kaution von ' + eur(m.kaution) + '.');
  d.speichern(ziel);
}
function tadAngebot(o, ziel) {
  const t = o.tad, b = t.bspv, zj = Math.round(t.summe * t.zins) / 100;
  const d = new Doc('Beispielbank eG · Finanzierungsangebot ' + t.vertrag);
  d.titel('Angebot Tilgungsaussetzungsdarlehen mit Bausparvertrag');
  d.p('Darlehensgeberin: ' + F.bank + '. Darlehensnehmer: ' + F.kaeufer + '. Beleihungsobjekt: ' + anschrift(o) + ', zweitrangig hinter ' + o.darlehen.vertrag + '.');
  d.kv([['Darlehensart', 'Festdarlehen (Tilgungsaussetzung), Tilgung über Bausparvertrag'], ['Nettodarlehensbetrag', eur(t.summe)], ['Sollzins gebunden', zahl(t.zins, 2) + ' % p. a., fest für ' + t.bindung + ' Jahre'],
    ['Zinszahlung', eur(zj) + ' im Jahr (' + eur(zj / 12) + ' im Monat), keine Tilgung'], ['Auszahlung', 'voll am ' + o.darlehen.auszahlung],
    ['Tilgungsersatz', 'Bausparvertrag ' + b.vertrag + ', ' + b.tarif + ', Bausparsumme ' + eur(b.summe)], ['Sparrate Bausparvertrag', eur(b.sparrate) + ' im Monat'],
    ['Guthabenzins / Darlehenszins Bauspardarlehen', zahl(b.guthaben_zins, 2) + ' % / ' + zahl(b.darlehen_zins, 2) + ' %'], ['Abschlussgebühr', zahl(b.abschlussgebuehr_pct, 1) + ' % der Bausparsumme (' + eur(b.summe * b.abschlussgebuehr_pct / 100) + ')'],
    ['Voraussichtliche Zuteilung', b.zuteilung + ', danach Ablösung des Festdarlehens durch Bausparguthaben und Bauspardarlehen'], ['Sicherheit', 'Buchgrundschuld über ' + eur0(t.summe) + ' an zweiter Rangstelle']]);
  d.speichern(ziel);
}
function kaufvertragMFH(o, ziel) {
  const d = new Doc('Notar Muster · Kaufvertragsentwurf (Muster)');
  d.titel('Grundstückskaufvertrag (Entwurf, Auszug)');
  d.p('Beurkundung vorgesehen am ' + o.kaufdatum + ' vor dem Notar Muster in Musterstadt. Verkäuferin: ' + F.verkaeufer + '. Käufer: ' + F.kaeufer + '.');
  d.h('§ 1 Kaufgegenstand'); d.p('Grundbuch von ' + o.ort + ', Flur 12, Flurstück 346, Gebäude- und Freifläche, ' + anschrift(o) + ', ' + zahl(o.grundstueck_m2) + ' m², bebaut mit einem Mehrfamilienhaus mit 16 Wohnungen, vier Stellplätzen und zwei Garagen.');
  d.h('§ 2 Kaufpreis'); d.p('Der Kaufpreis beträgt ' + eur0(o.kaufpreis) + '. Davon entfallen auf mitverkauftes Inventar (Einbauküchen WE 2, WE 7 und WE 12) ' + eur0(o.inventar) + '. Eine Aufteilung des übrigen Kaufpreises auf Grund und Boden und Gebäude nehmen die Parteien nicht vor.');
  d.h('§ 4 Besitzübergang'); d.p('Besitz, Nutzen und Lasten gehen am ' + o.uebergang + ' auf den Käufer über.');
  d.h('§ 6 Mietverhältnisse'); d.p('Der Käufer tritt in die bestehenden 14 Wohnraummietverträge, drei Stellplatz- und zwei Garagenmietverträge ein. Die Wohnungen WE 3 und WE 11 sind nicht vermietet.');
  d.speichern(ziel);
}

const A = path.join(HIER, 'Ankauf');
expose(O, path.join(A, '01 Expose Musterallee 16.pdf'));
mieterliste(O, path.join(A, '02 Mietaufstellung Musterallee 16.pdf'), '01.11.2026');
grundbuch(O, path.join(A, '03 Grundbuchauszug (Muster).pdf'));
energieausweis(O, path.join(A, '04 Energieausweis.pdf'));
mietvertragStaffel(O, O.mieter[5], path.join(A, '05 Mietvertrag WE 6 (Staffelmiete).pdf'));
mietvertragIndex(O, O.mieter[8], path.join(A, '06 Mietvertrag WE 9 (Indexmiete).pdf'));
mietvertragKueche(O, O.mieter[1], path.join(A, '07 Mietvertrag WE 2 (mit Einbaukueche).pdf'));
const san = sanierungsangebot(O, path.join(A, '08 Sanierungsangebot Leerwohnungen Dach Fenster.pdf'));
const dl = darlehen(O, path.join(A, '09 Darlehensangebot Annuitaet ' + O.darlehen.vertrag + '.pdf'));
tadAngebot(O, path.join(A, '10 Angebot Tilgungsaussetzung mit Bausparvertrag.pdf'));
bkAbrechnungHaus(O, O.bk, path.join(A, '11 Betriebskostenabrechnung 2025 (Gesamthaus).pdf'));
kaufvertragMFH(O, path.join(A, '12 Kaufvertragsentwurf (Auszug).pdf'));
fs.writeFileSync(path.join(HIER, 'auswertung.json'), JSON.stringify({ kaltmiete_monat_inkl_kueche: kaltSumme, kaltmiete_jahr: kaltSumme * 12, faktor: Math.round(O.kaufpreis / (kaltSumme * 12) * 100) / 100, sanierung_brutto: san, rate_d1: dl.rate, rest_d1_ende_bindung: dl.rest, tad_zins_jahr: Math.round(O.tad.summe * O.tad.zins) / 100, wfl: O.mieter.reduce((s, m) => s + (m.wfl || 0), 0) }, null, 2));
console.log(geschrieben.length + ' PDF geschrieben');
console.log(fs.readFileSync(path.join(HIER, 'auswertung.json'), 'utf8'));
