#!/usr/bin/env node
/* tools/dokumentarten-pruefen.mjs · v5610dk (01.12.2026)
 *
 * Marcel 01.12.2026: „Für Grundsteuerbescheid, Modernisierungsliste, Wohnflächenberechnung und Grundrisse … eine
 * Dokumentenart anlegen“ und „mit den KI-Risiken … dass wir da was Besseres hinbekommen“.
 *
 * Prüft am ECHTEN Code, ohne KI und ohne Netz, nur mit erfundenen Texten:
 *   A  Erkennung (backend dokumentSchemas.klassifiziere) der vier neuen Arten, die alten bleiben, wie sie waren
 *   B  Weiche im Frontend (object-actions.js istDokument): die vier landen beim Dokument-Leser, ein Exposé nicht
 *   C  Risiko-Regeln im Prompt (nur Schemata mit "risiken") und risikenPruefen()
 *   D  auswertungRisikenPruefen() der Gesamtauswertung, risiken_text neu gesetzt
 *   E  dokument-import.js: Abgleich der vier Arten (Zeilen, Hinweise, keine Gedankenstriche)
 *   F  Verdrahtung in openaiService.js (extractDokument, dokumenteAuswerten)
 * Gegenproben: je Regel ein Fall, der rot werden MUSS, wenn die Regel fehlt.
 * RC 0 = sauber.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let gut = 0, schlecht = 0;
const ok = (b, t) => { if (b) gut++; else { schlecht++; console.log('  ROT  ' + t); } };

/* ── Module laden ── */
const mod = { exports: {} };
new Function('module', 'exports', 'require', lies('backend/src/services/dokumentSchemas.js'))(mod, mod.exports, () => ({}));
const DS = mod.exports;

/* ── A · Erkennung ── */
{
  const neu = [
    ['Stadt Musterstadt Der Bürgermeister\nBescheid über Grundbesitzabgaben\nFestsetzungen Grundsteuer B Jahresveranlagung neuer Messbetrag 120,00 € Hebesatz 600 % neue Jahressteuer 720,00 €\nStraßenreinigung Winterdienst', 'Bescheid_2026.pdf', 'grundsteuerbescheid'],
    ['Mehrfamilienhaus Musterweg 3\nAufstellung von Modernisierungs- und Renovierungsmaßnahmen\nJahr Maßnahmen Preis\n2016 Erneuerung der Heizungsanlage 12.000,00 €\n2019 Renovierung EG links 8.000,00 €', 'Liste.pdf', 'modernisierungsliste'],
    ['Musterweg 3 Technische Berechnungen\nII. Berechnung der Wohnfläche (m²) nach DIN 283\nEG re: Wohnzimmer 15,00 m² Schlafzimmer 11,00 m² Küche 10,00 m² Bad 6,00 m² Flur 4,00 m² rd. 46 m²\nWohnfläche insgesamt = 230 m²', 'Scan_3.pdf', 'wohnflaechenberechnung'],
    ['Grundriss Erdgeschoss M 1:100\nWohnzimmer Schlafzimmer Kinderzimmer Diele Bad Balkon', 'Plan_EG.pdf', 'grundriss']
  ];
  neu.forEach((f) => { const k = DS.klassifiziere(f[0], f[1]).typ; ok(k === f[2], 'A Art ' + f[2] + ' erkannt (Ist ' + k + ')'); });
  ['grundsteuerbescheid', 'modernisierungsliste', 'wohnflaechenberechnung', 'grundriss'].forEach((t) => ok(DS.SCHEMATA[t] && DS.SCHEMATA[t].schema.length >= 3 && DS.DOKUMENT_TYPEN[t], 'A Schema und Art für ' + t));
  ok(DS.typenListe().some((x) => x.id === 'wohnflaechenberechnung' && x.extrahierbar), 'A typenListe (Auswahl „Art wählen“) führt die neuen Arten');
  /* die alten bleiben */
  const alt = [
    ['Energieausweis für Wohngebäude gemäß GEG Endenergieverbrauch 79 kWh Energieeffizienzklasse C', 'Energieausweis.pdf', 'energieausweis'],
    ['Mieterliste Musterweg 3 Nr. Status Nutzung m² Kaltmiete Summe', 'Mieterliste.pdf', 'mietaufstellung'],
    ['Betriebskostenabrechnung 2024 Grundsteuer Müllabfuhr Vorauszahlungen Nachzahlung', 'Betriebskostenabrechnung 2024.pdf', 'betriebskosten'],
    ['Kostenvoranschlag Angebot Nr. A-1 Badmodernisierung Summe netto 10.000,00 € Umsatzsteuer', 'Angebot Bad.pdf', 'sanierungsangebot']
  ];
  alt.forEach((f) => { const k = DS.klassifiziere(f[0], f[1]).typ; ok(k === f[2], 'A alte Art ' + f[2] + ' unverändert (Ist ' + k + ')'); });
  /* Gegenprobe: eine Betriebskostenabrechnung nennt „Grundsteuer“, wird aber nicht zum Bescheid */
  ok(DS.klassifiziere('Betriebskostenabrechnung 2024 Grundsteuer Straßenreinigung Vorauszahlungen', 'BK 2024.pdf').typ === 'betriebskosten', 'A Gegenprobe: Betriebskostenabrechnung mit Grundsteuer-Posten bleibt Betriebskosten');
}

/* ── B · Weiche im Frontend ── */
{
  const oa = lies('frontend/js/object-actions.js');
  const a = oa.indexOf('var DOK_LEIT'), e = oa.indexOf('function classifyType');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(oa.slice(a, e) + '\n;this.istDokument = istDokument;', ctx);
  const ist = ctx.istDokument;
  ok(ist('Stadt Musterstadt\nBescheid über Grundbesitzabgaben\nGrundsteuer B', 'Scan 7.pdf'), 'B Grundsteuerbescheid geht an den Dokument-Leser');
  ok(ist('Aufstellung von Modernisierungs- und Renovierungsmaßnahmen\nJahr Maßnahmen', 'Liste.pdf'), 'B Modernisierungsliste (Kopf) geht an den Dokument-Leser');
  ok(ist('Technische Berechnungen\nII. Berechnung der Wohnfläche (m²) nach DIN 283', 'Scan.pdf'), 'B Wohnflächenberechnung (Kopf) geht an den Dokument-Leser');
  ok(ist('', 'Grundrisse_(2).pdf'), 'B Grundrisse über den Dateinamen');
  ok(ist('', 'Wohnflächenberechnung_(3)_pdf.pdf') && ist('', 'Grundsteuer_2026.pdf') && ist('', 'Renovierungen_Erhaltungsmaßnahmen.pdf'), 'B Dateinamen Wohnfläche, Grundsteuer, Renovierungen');
  /* Gegenprobe: ein Exposé nennt Grundriss und Modernisierungsmaßnahmen im Text (nach 800 Zeichen) und bleibt Exposé */
  const expo = 'Renditestarkes Mehrfamilienhaus mit fünf Wohneinheiten\nKaufpreis 449.000 € Käuferprovision 7,14 %\n' + 'x'.repeat(900) + '\nGrundriss siehe Anlage. Modernisierungsmaßnahmen: Heizung 2015.';
  ok(!ist(expo, 'Expose Musterweg 3.pdf'), 'B Gegenprobe: Exposé mit „Grundriss“ und „Modernisierungsmaßnahmen“ im Text bleibt Exposé');
  ok(!ist('Lage Wohnlage Einkaufen ' + 'y'.repeat(900) + ' Grundriss', 'Marktbericht Musterstrasse.pdf'), 'B Gegenprobe: „Grundriss“ tief im Text macht keinen Marktbericht zum Dokument');
}

/* ── C · Risiko-Regeln im Prompt und risikenPruefen ── */
{
  const pE = DS.baueprompt('energieausweis', 'TEXT');
  const pG = DS.baueprompt('grundsteuerbescheid', 'TEXT');
  ok(/"zitat"/.test(pE) && /Binsen/.test(pE) && /Keine Austauschpflicht fuer alte Heizkessel nennen: § 72 GEG ist seit 29\.07\.2026 aufgehoben/.test(pE) && !/Austauschpflicht § 72 GEG|Austauschpflicht nach § 72 GEG nur/.test(pE), 'C Energieausweis-Prompt trägt die Risiko-Regeln (Zitat, Binsen, § 72 GEG aufgehoben seit 29.07.2026, v6420)');
  ok(DS.DOKUMENT_TYPEN.energieausweis.keywords.indexOf('GModG') >= 0 && /GEG bzw\. GModG/.test(pE), 'C Energieausweis erkannt und gelesen nach GEG und GModG (v6420)');
  ok(!/Regeln fuer "risiken"/.test(pG), 'C Schemata ohne "risiken" bekommen keine Risiko-Regeln');
  const text = 'Energieausweis für Wohngebäude. Baujahr Wärmeerzeuger 2015. Anzahl der Wohnungen 5. '
    + 'TOP 4 Dachsanierung beschlossen, Sonderumlage 45.000 € fällig am 01.03.2027. Die Erhaltungsrücklage beträgt 0,00 €.';
  const risk = (titel, beschreibung, zitat, schwere = 'mittel') => ({ titel, beschreibung, zitat, schwere, fundstelle: 'Seite 1' });
  const ext = { baujahr_waermeerzeuger: 2015, risiken: [
    risk('Sonderumlage Dach', 'Beschlossene Sonderumlage für das Dach.', 'Dachsanierung beschlossen, Sonderumlage 45.000 € fällig', 'hoch'),
    risk('Erhaltungsrücklage fehlt', 'Keine Rücklage vorhanden.', 'Die Erhaltungsrücklage beträgt 0,00 €'),
    risk('Mögliche Austauschpflicht für Wärmeerzeuger', 'Baujahr unklar, § 72 GEG.', 'Baujahr Wärmeerzeuger 2015'),
    risk('Keine Leerstandsreserve', 'Alle Einheiten sind vermietet.', 'Anzahl der Wohnungen 5'),
    risk('Effizienzklasse unklar', 'Die Klasse ist nicht angegeben.', 'Energieausweis für Wohngebäude'),
    risk('Feuchte im Keller', 'Feuchteschäden im Keller.', 'Keller stark durchfeuchtet'),
    { titel: 'Ohne Zitat', beschreibung: 'Behauptung.', schwere: 'mittel' }
  ] };
  const r = DS.risikenPruefen(ext, text, new Date('2026-12-01'));
  const bt = r.behalten.map((x) => x.titel);
  ok(bt.includes('Sonderumlage Dach') && bt.includes('Erhaltungsrücklage fehlt'), 'C belegte Risiken bleiben (Sonderumlage, Rücklage fehlt) (Ist ' + bt.join(', ') + ')');
  ok(!bt.includes('Mögliche Austauschpflicht für Wärmeerzeuger'), 'C § 72 GEG bei Wärmeerzeuger 2015 verworfen');
  ok(!bt.includes('Keine Leerstandsreserve'), 'C Binse „Vollvermietung“ verworfen');
  ok(!bt.includes('Effizienzklasse unklar'), 'C Aussage über Fehlendes verworfen');
  ok(!bt.includes('Feuchte im Keller'), 'C Zitat, das nicht im Dokument steht, verworfen');
  ok(!bt.includes('Ohne Zitat'), 'C Risiko ohne Zitat verworfen');
  ok(r.verworfen.length === 5 && r.verworfen.every((v) => v.grund), 'C jedes verworfene Risiko trägt einen Grund (nie still) (Ist ' + r.verworfen.length + ')');
  /* v6420 · § 72 GEG ist seit 29.07.2026 gestrichen (Art. 1 Nr. 32, BGBl. 2026 I Nr. 226): auch beim alten Kessel keine Pflicht mehr.
     Bis v6410 blieb das Risiko bei Wärmeerzeuger 1988 stehen. Das Alter als Kostenpunkt (ohne „Pflicht“) bleibt. */
  const alt = DS.risikenPruefen({ baujahr_waermeerzeuger: 1988, risiken: [risk('Austauschpflicht Heizkessel', 'Kessel von 1988, § 72 GEG.', 'Baujahr Wärmeerzeuger 1988'),
    risk('Heizkessel über 30 Jahre alt', 'Kessel von 1988, Erneuerung absehbar.', 'Baujahr Wärmeerzeuger 1988')] }, 'Baujahr Wärmeerzeuger 1988', new Date('2026-12-01'));
  ok(alt.verworfen.length === 1 && /aufgehoben/.test(alt.verworfen[0].grund) && alt.behalten.length === 1 && alt.behalten[0].titel === 'Heizkessel über 30 Jahre alt',
    'C Austauschpflicht auch bei Wärmeerzeuger 1988 verworfen (Grund: aufgehoben), der alte Kessel als Kostenpunkt bleibt');
  /* OCR: Zeilenumbruch und Satzzeichen im Zitat */
  const ocr = DS.risikenPruefen({ risiken: [risk('Sonderumlage Dach', 'x', 'Dachsanierung  beschlossen,\nSonderumlage 45.000 €')] }, text, new Date('2026-12-01'));
  ok(ocr.behalten.length === 1, 'C Zitat mit Zeilenumbruch und doppeltem Leerzeichen wird gefunden');
}

/* ── D · Gesamtauswertung ── */
{
  const ausw = { risiken: [
    { titel: 'Sonderumlage Dach', beschreibung: 'Beschluss über 45.000 €. Anteil prüfen.', schwere: 'hoch', quelle: 'Protokoll 2025, TOP 4' },
    { titel: 'Keine Gewerbe- oder Sondernutzung', beschreibung: 'Alle Einnahmen aus Wohnen.', schwere: 'niedrig', quelle: 'Mieterliste' },
    { titel: 'Mögliche Austauschpflicht für Wärmeerzeuger', beschreibung: 'Baujahr des Wärmeerzeugers unklar, § 72 GEG.', schwere: 'mittel', quelle: 'Energieausweis' }
  ], risiken_text: '– Sonderumlage Dach: x\n– Keine Gewerbe- oder Sondernutzung: y\n– Mögliche Austauschpflicht für Wärmeerzeuger: z' };
  const doks = [{ dokument: 'Energieausweis', daten: { baujahr_waermeerzeuger: 2015 } }];
  const r = DS.auswertungRisikenPruefen(ausw, doks, new Date('2026-12-01'));
  ok(r.auswertung.risiken.length === 1 && r.auswertung.risiken[0].titel === 'Sonderumlage Dach', 'D Gesamtauswertung: Binse und § 72 (Wärmeerzeuger 2015) verworfen');
  ok(r.auswertung.risiken_text === '– Sonderumlage Dach: Beschluss über 45.000 €. (Protokoll 2025, TOP 4)', 'D risiken_text aus den verbliebenen Risiken neu gesetzt (Ist ' + JSON.stringify(r.auswertung.risiken_text) + ')');
  const unv = DS.auswertungRisikenPruefen({ risiken: [ausw.risiken[0]], risiken_text: 'UNVERAENDERT' }, doks);
  ok(unv.auswertung.risiken_text === 'UNVERAENDERT' && unv.verworfen.length === 0, 'D ohne Verworfenes bleibt risiken_text der KI unverändert');
}

/* ── E · dokument-import.js ── */
function dom(felder) {
  const els = {};
  Object.keys(felder || {}).forEach((id) => { els[id] = { id, value: felder[id], addEventListener() {}, dispatchEvent() { return true; } }; });
  return { getElementById: (id) => els[id] || null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), body: { appendChild() {} }, addEventListener() {} };
}
function lade(felder) {
  const d = dom(felder);
  const ctx = { console, Math, JSON, Number, String, isFinite, parseFloat, parseInt, Object, Array, Date, RegExp, Intl, Promise, setTimeout: () => 0, clearTimeout() {},
    document: d, localStorage: { getItem: () => null, setItem() {} }, fetch: () => new Promise(() => {}), addEventListener() {}, dispatchEvent() {} };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(lies('frontend/js/dokument-import.js'), ctx);
  return ctx.DokumentImport;
}
{
  const wflExt = { grundlage: 'DIN 283', wohnflaeche_gesamt_m2: 230, einheiten: [{ lage: 'EG links', wfl_m2: 46 }, { lage: 'EG rechts', wfl_m2: 46 }, { lage: '1. OG', wfl_m2: 92 }, { lage: 'DG', wfl_m2: 46 }] };
  const D1 = lade({ wfl: '' });
  const z1 = D1.abgleich(wflExt, 'wohnflaechenberechnung', { objart: 'MFH', eckdaten: { wohnflaeche: '' } });
  ok(z1.some((z) => z.feld === 'wfl' && z.neu === '230') && z1.some((z) => z.hinweis && /230 m² gesamt/.test(z.hinweis) && /1. OG 92 m²/.test(z.hinweis)), 'E Wohnflächenberechnung im Quick-Check ohne Fläche: Zeile 230 m² und Hinweis je Wohnung');
  const z2 = D1.abgleich(wflExt, 'wohnflaechenberechnung', { objart: 'MFH', eckdaten: { wohnflaeche: '230' } });
  ok(!z2.some((z) => z.feld) && z2.some((z) => /bestätigt/.test(z.hinweis || '')), 'E mit gleicher Fläche nur Hinweis „bestätigt“, keine Zeile');
  const z3 = D1.abgleich(wflExt, 'wohnflaechenberechnung', { objart: 'MFH', eckdaten: { wohnflaeche: '205,4' } });
  ok(!z3.some((z) => z.feld) && z3.some((z) => /weicht ab/.test(z.hinweis || '')), 'E abweichende Fläche: Hinweis, nichts überschrieben');
  const z4 = lade({ wfl: '' }).abgleich(wflExt, 'wohnflaechenberechnung', { objart: 'MFH' });
  ok(!z4.some((z) => z.feld), 'E im Objekt (ohne Eckdaten) nie eine Flächenzeile, nur Hinweis');
  const z5 = D1.abgleich({ wohnflaeche_gesamt_m2: 230, einheiten: [{ lage: 'EG', wfl_m2: 46 }, { lage: 'OG', wfl_m2: 92 }] }, 'wohnflaechenberechnung', { objart: 'MFH', eckdaten: { wohnflaeche: '230' } });
  ok(z5.some((z) => /ergeben zusammen 138 m², bitte prüfen/.test(z.hinweis || '')), 'E Wohnungen passen nicht zur Summe: Hinweis');

  const mod2 = { massnahmen: [{ jahr: 2016, massnahme: 'Erneuerung der Heizungsanlage', gewerk: 'heizung', kosten_eur: 12000 }, { jahr: 2019, massnahme: 'Renovierung EG links', gewerk: 'innenausbau', kosten_eur: 8000 },
    { jahr: 2024, massnahme: 'Bad 1. OG', gewerk: 'bad', kosten_eur: 9000 }, { jahr: 2025, massnahme: 'Verschiedenes', gewerk: 'sonstiges', kosten_eur: 3000 }], summe_eur: 32000 };
  const zm = D1.abgleich(mod2, 'modernisierungsliste', { objart: 'MFH' });
  ok(zm.length === 1 && /4 Maßnahmen von 2016 bis 2025, zusammen 32\.000 €/.test(zm[0].hinweis) && /Heizung 2016/.test(zm[0].hinweis) && /Bad 2024/.test(zm[0].hinweis) && !zm[0].feld, 'E Modernisierungsliste: Hinweis mit Zeitraum, Summe und Gewerken, keine Punkte (Ist ' + (zm[0] && zm[0].hinweis) + ')');

  const D2 = lade({ grundsteuer: '' });
  const zg = D2.abgleich({ jahr: 2026, grundsteuer_jahr_eur: 720, hebesatz_pct: 600, gebuehren: [{ bezeichnung: 'Straßenreinigung', jahr_eur: 28.4 }, { bezeichnung: 'Winterdienst', jahr_eur: 3.9 }] }, 'grundsteuerbescheid', { objart: 'MFH' });
  ok(zg.some((z) => z.feld === 'grundsteuer' && z.neu === '720') && zg.some((z) => /Grundsteuer 720 € im Jahr \(Hebesatz 600 %\), dazu Straßenreinigung 28,4 €, Winterdienst 3,9 €/.test(z.hinweis || '')), 'E Grundsteuerbescheid: Zeile Grundsteuer / Jahr und Hinweis mit Gebühren (Ist ' + JSON.stringify(zg.map((z) => z.hinweis || z.feld)) + ')');
  const zgx = D2.abgleich({ grundsteuer_jahr_eur: 720 }, 'betriebskosten', { objart: 'MFH' });
  ok(!zgx.some((z) => z.feld === 'grundsteuer'), 'E Gegenprobe: Grundsteuer aus einer Betriebskostenabrechnung geht nicht ins Feld');

  const zr = D1.abgleich({ geschosse: [{ geschoss: 'EG' }, { geschoss: 'DG' }] }, 'grundriss', {});
  ok(zr.length === 1 && /Grundriss erkannt \(EG, DG\)/.test(zr[0].hinweis) && !zr[0].feld, 'E Grundriss: nur Hinweis');

  const alle = [].concat(z1, z2, z3, z5, zm, zg, zr).map((z) => z.hinweis || '').join(' ');
  ok(!/[–—;]/.test(alle), 'E Hinweistexte ohne Gedankenstrich und Semikolon');
}

/* ── F · Verdrahtung ── */
{
  const os = lies('backend/src/services/openaiService.js');
  ok(/dokumentSchemas\.risikenPruefen\(ext, text\)/.test(os) && /risiken_verworfen: risikenVerworfen/.test(os), 'F extractDokument prüft die Risiken und meldet Verworfenes');
  ok(/dokumentSchemas\.auswertungRisikenPruefen\(parsed, doks\)/.test(os), 'F dokumenteAuswerten prüft die Risiken der Gesamtauswertung');
  ok(/modernisierungsliste: 1, wohnflaechenberechnung: 1/.test(os), 'F Listen-Arten bekommen die längere Antwort (3.500 Token)');
  const di = lies('frontend/js/dokument-import.js');
  ok(/grundsteuer_jahr_eur: \['grundsteuer', 'Grundsteuer \/ Jahr', 'eur'\]/.test(di) && /grundsteuer_jahr_eur: \{ grundsteuerbescheid: 1 \}/.test(di), 'F Grundsteuer nur aus dem Bescheid ins Feld grundsteuer');
}

console.log((schlecht ? 'ROT' : 'SAUBER') + ' · dokumentarten-pruefen: ' + gut + ' grün, ' + schlecht + ' rot');
process.exit(schlecht ? 1 : 0);
