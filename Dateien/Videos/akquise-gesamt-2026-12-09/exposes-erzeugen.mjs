// Demo-Exposés und weitere Unterlagen für das Akquise-Gesamtvideo (09.12.2026).
// Liest anzeigen.json, schreibt je Fall HTML und druckt es mit Chrome headless als PDF nach exposes/.
// Alles erfunden außer den Eckdaten der Anzeige (Preis, Fläche, Zimmer, PLZ, Ort, Baujahr): die müssen
// gleich sein, damit die Zuordnung über die Zahlen greift. Anbieter immer „Demo Immobilien“, keine echten Namen.
// Aufruf: node exposes-erzeugen.mjs   (RC 0, wenn alle PDFs entstanden sind)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const AUS = path.join(HIER, 'exposes');
const HTML = path.join(AUS, 'html');
fs.mkdirSync(HTML, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const { anzeigen } = JSON.parse(fs.readFileSync(path.join(HIER, 'anzeigen.json'), 'utf8'));

const eur = (n, st = 0) => n == null ? 'k. A.' : Number(n).toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st }) + ' €';
const zahl = (n, st = 2) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: st });

// Ergänzungen, die die Anzeige nicht hat (erfunden, plausibel). Straßen sind erkennbar ausgedacht.
const ERG = {
  L1: { strasse: 'Demostraße 4', etage: 'Erdgeschoss', mea: '38/1.000', einheiten: 6, ruecklage_weg: 41200, stellplatz: 'keiner', heizung: 'Fernwärme', modernisierung: 'Kernsanierung 2021: Leitungen, Bäder, Fenster, Elektrik', mieter_seit: '03/2022', staffel: 'Staffelmiete, nächste Stufe 15.08.2027 (645,74 €)' },
  L2: { strasse: 'Musterallee 19', etage: '2. Obergeschoss', mea: '52/1.000', einheiten: 24, ruecklage_weg: 96800, stellplatz: 'Tiefgarage, im Preis enthalten', heizung: 'Gas-Zentralheizung', modernisierung: 'Aufzug 2019, Fassade 2016', mieter_seit: '07/2020', staffel: null, unklar: true },
  D1: { strasse: 'Beispielweg 11', etage: '2. Obergeschoss', mea: '61/1.000', einheiten: 8, ruecklage_weg: 18900, stellplatz: 'keiner', heizung: 'Gas-Etagenheizung (2014)', modernisierung: 'Fenster 2009, Dach 2017', mieter_seit: '12/2015', staffel: null },
  E1: { strasse: 'Probestraße 7', etage: '1. Obergeschoss', mea: '44/1.000', einheiten: 12, ruecklage_weg: 63500, stellplatz: 'Außenstellplatz 9.000 € extra', heizung: 'Gas-Zentralheizung (2018)', modernisierung: 'Bad und Böden 2023, Fenster 2011', mieter_seit: '04/2021', staffel: null,
        kaltmiete_monat: 890, hausgeld_monat: 310, hausgeld_nicht_umlagefaehig: 92 },
  M1: { strasse: 'Testplatz 2', heizung: 'Gas-Zentralheizung (2012)', modernisierung: 'Dach 2008, Fenster 2010, Heizung 2012', einheiten_liste: [
          ['WE 1', 'EG links', 68.2, 540], ['WE 2', 'EG rechts', 61.4, 470], ['WE 3', '1. OG', 89.0, 650], ['WE 4', '2. OG', 89.0, 700], ['Gewerbe', 'EG Laden (Nutzfläche)', 71.21, 0]] },
  M2: { strasse: 'Musterring 30', heizung: 'Fernwärme', modernisierung: 'Kernsanierung 2019: Dach, Fassade, Leitungen, Bäder', einheiten_liste: [
          ['WE 1', 'EG links', 42.0, 330.00], ['WE 2', 'EG rechts', 42.0, 320.00], ['WE 3', '1. OG links', 42.0, 335.50], ['WE 4', '1. OG rechts', 42.0, 330.00],
          ['WE 5', '2. OG links', 42.0, 315.00], ['WE 6', '2. OG rechts', 42.0, 322.33], ['WE 7', '3. OG links', 42.0, 300.00], ['WE 8', '3. OG rechts', 42.0, 309.50]] }
};

const CSS = `@page{size:A4;margin:16mm}body{font-family:Arial,Helvetica,sans-serif;color:#1d2733;font-size:11pt;line-height:1.45}
.kopf{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2e6f9e;padding-bottom:8px;margin-bottom:14px}
.marke{font-size:18pt;font-weight:700;color:#2e6f9e}.marke small{display:block;font-size:9pt;font-weight:400;color:#5b6b7a}
h1{font-size:17pt;margin:6px 0 4px}h2{font-size:12.5pt;color:#2e6f9e;margin:16px 0 6px;border-bottom:1px solid #d5dde5;padding-bottom:3px}
table{border-collapse:collapse;width:100%}td,th{padding:4px 6px;border-bottom:1px solid #e3e8ee;text-align:left;vertical-align:top}th{background:#f1f5f9}
td.r,th.r{text-align:right}.hinweis{font-size:8.5pt;color:#6b7785;margin-top:18px;border-top:1px solid #d5dde5;padding-top:6px}
.bild{height:120px;background:repeating-linear-gradient(45deg,#e9eef3,#e9eef3 10px,#f5f8fa 10px,#f5f8fa 20px);display:flex;align-items:center;justify-content:center;color:#7d8b99;font-size:10pt;margin:8px 0}
.skizze{border:2px solid #1d2733;height:300px;position:relative;margin-top:10px}.raum{position:absolute;border:1.5px solid #1d2733;display:flex;align-items:center;justify-content:center;font-size:9pt;text-align:center}`;

function seite(titel, inhalt, nr) {
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title><style>${CSS}</style></head><body>
<div class="kopf"><div class="marke">Demo Immobilien<small>Beispielanbieter für Vorführungen · keine echte Firma</small></div><div style="text-align:right;font-size:9pt">Objekt-Nr. ${nr}<br>Stand 09.12.2026</div></div>
${inhalt}
<div class="hinweis">Demo-Unterlage für eine Vorführung. Erfundener Anbieter, erfundene Anschrift und Mieter. Alle Angaben ohne Gewähr.</div></body></html>`;
}

function expose(a, e) {
  const ist = { ...a, ...Object.fromEntries(Object.entries(e).filter(([k]) => ['kaltmiete_monat', 'hausgeld_monat', 'hausgeld_nicht_umlagefaehig'].includes(k))) };
  const mfh = a.objektart === 'MFH';
  // Der unklare Fall nennt Preis und Fläche nur ungefähr und ohne PLZ-Ortsteil, damit die Zuordnung nachfragen muss.
  const preis = e.unklar ? 'Verhandlungsbasis, auf Anfrage' : eur(a.kaufpreis);
  const flaeche = e.unklar ? 'ca. 60 m²' : zahl(a.wohnflaeche) + ' m²';
  const ort = e.unklar ? 'Leipzig' : `${e.strasse}, ${a.plz} ${a.ort}${a.ortsteil ? ' (' + a.ortsteil + ')' : ''}`;
  const zeilen = [
    ['Objektart', mfh ? 'Mehrfamilienhaus' : 'Eigentumswohnung'], ['Lage', ort], ['Kaufpreis', preis],
    ['Wohnfläche', flaeche], ...(a.nutzflaeche ? [['Gewerbe-/Nutzfläche', zahl(a.nutzflaeche) + ' m²']] : []),
    ['Zimmer', e.unklar ? '2' : zahl(a.zimmer, 1)], ['Baujahr', String(a.baujahr)],
    ...(mfh ? [['Grundstück', zahl(a.grundstueck, 0) + ' m²'], ['Wohneinheiten', String(e.einheiten_liste.filter(x => x[0].startsWith('WE')).length)],
      ['Mieteinnahmen (Ist, kalt)', eur(a.mieteinnahmen_monat, 2) + ' im Monat']]
      : [['Etage', e.etage], ['Miteigentumsanteil', e.mea], ['Einheiten in der Anlage', String(e.einheiten)],
        ['Kaltmiete (Ist)', ist.kaltmiete_monat ? eur(ist.kaltmiete_monat) + ' im Monat, Mieter seit ' + e.mieter_seit : 'bezugsfrei'],
        ['Hausgeld', ist.hausgeld_monat ? eur(ist.hausgeld_monat, 2) + ' im Monat' + (ist.hausgeld_nicht_umlagefaehig ? ', davon nicht umlagefähig ' + eur(ist.hausgeld_nicht_umlagefaehig, 2) : '') : 'k. A.'],
        ['Erhaltungsrücklage der WEG', eur(e.ruecklage_weg)], ['Stellplatz', e.stellplatz]]),
    ['Heizung', e.heizung], ['Modernisierung', e.modernisierung], ...(e.staffel ? [['Mietvertrag', e.staffel]] : []),
    ['Energieausweis', a.energie_kwh ? 'Verbrauchsausweis, ' + zahl(a.energie_kwh) + ' kWh/(m²·a)' : 'liegt vor, siehe Anlage'],
    ['Käuferprovision', a.provision_kaeufer_pct ? zahl(a.provision_kaeufer_pct) + ' % inkl. MwSt.' : 'provisionsfrei']
  ];
  const tab = '<table>' + zeilen.map(([k, v]) => `<tr><th style="width:36%">${k}</th><td>${v}</td></tr>`).join('') + '</table>';
  const titel = (mfh ? 'Mehrfamilienhaus ' : 'Eigentumswohnung ') + 'in ' + a.ort + (a.ortsteil && !e.unklar ? '-' + a.ortsteil : '');
  return seite('Exposé ' + a.fall, `<h1>Exposé: ${titel}</h1><div class="bild">Objektfoto (Platzhalter)</div><h2>Eckdaten</h2>${tab}
<h2>Beschreibung</h2><p>${mfh ? 'Gepflegtes Mehrfamilienhaus mit stabiler Vermietung. Die Mieterliste und der Energieausweis liegen als Anlage bei.' : 'Gut geschnittene Wohnung in einer gepflegten Wohnanlage. Teilungserklärung (Auszug) und Energieausweis liegen als Anlage bei.'}
Besichtigungen nach Absprache. Bitte nennen Sie bei Rückfragen die Objekt-Nr.</p>`, 'DEMO-' + a.fall);
}

function mieterliste(a, e) {
  const sum = e.einheiten_liste.reduce((s, x) => s + x[3], 0);
  const z = e.einheiten_liste.map(([n, lage, qm, m]) => `<tr><td>${n}</td><td>${lage}</td><td class="r">${zahl(qm)} m²</td><td class="r">${m ? eur(m, 2) : 'leer'}</td><td class="r">${m ? zahl(m / qm) + ' €/m²' : 'k. A.'}</td></tr>`).join('');
  return seite('Mieterliste ' + a.fall, `<h1>Mieterliste (anonymisiert)</h1><p>${e.strasse}, ${a.plz} ${a.ort} · Stichtag 01.12.2026</p>
<table><tr><th>Einheit</th><th>Lage</th><th class="r">Fläche</th><th class="r">Kaltmiete</th><th class="r">je m²</th></tr>${z}
<tr><th colspan="3">Summe Ist-Kaltmiete</th><th class="r">${eur(sum, 2)}</th><th></th></tr></table>
<p style="font-size:9pt">Mieter sind bewusst nicht namentlich genannt.</p>`, 'DEMO-' + a.fall);
}

function energieausweis(a, e) {
  const kwh = a.energie_kwh || 160;
  const klasse = kwh < 75 ? 'B' : kwh < 100 ? 'C' : kwh < 130 ? 'D' : kwh < 160 ? 'E' : kwh < 200 ? 'F' : 'G';
  return seite('Energieausweis ' + a.fall, `<h1>Energieausweis (Auszug Seite 3)</h1><table>
<tr><th style="width:40%">Art</th><td>Verbrauchsausweis für Wohngebäude</td></tr><tr><th>Gebäude</th><td>${e.strasse}, ${a.plz} ${a.ort}</td></tr>
<tr><th>Baujahr Gebäude</th><td>${a.baujahr}</td></tr><tr><th>Wesentlicher Energieträger</th><td>${e.heizung}</td></tr>
<tr><th>Endenergieverbrauch</th><td>${zahl(kwh)} kWh/(m²·a)</td></tr><tr><th>Effizienzklasse</th><td>${klasse}</td></tr>
<tr><th>Gültig bis</th><td>14.03.2031</td></tr></table>`, 'DEMO-' + a.fall);
}

function teilung(a, e) {
  return seite('Teilungserklärung ' + a.fall, `<h1>Teilungserklärung (Auszug)</h1><p>Wohnungseigentumsanlage ${e.strasse}, ${a.plz} ${a.ort}</p>
<table><tr><th style="width:40%">Sondereigentum</th><td>Wohnung im ${e.etage}, im Aufteilungsplan bezeichnet als Nr. ${a.fall.slice(1)}</td></tr>
<tr><th>Miteigentumsanteil</th><td>${e.mea}</td></tr><tr><th>Sondernutzungsrecht</th><td>${e.stellplatz === 'keiner' ? 'Kellerabteil' : 'Kellerabteil, ' + e.stellplatz}</td></tr>
<tr><th>Kostenverteilung</th><td>nach Miteigentumsanteilen, Heizung und Wasser nach Verbrauch</td></tr></table>
<h2>Grundriss (Skizze)</h2><div class="skizze"><div class="raum" style="left:0;top:0;width:45%;height:60%">Wohnen</div>
<div class="raum" style="left:45%;top:0;width:55%;height:60%">${a.zimmer >= 2 ? 'Schlafen' : 'Schlafnische'}</div><div class="raum" style="left:0;top:60%;width:30%;height:40%">Küche</div>
<div class="raum" style="left:30%;top:60%;width:25%;height:40%">Bad</div><div class="raum" style="left:55%;top:60%;width:45%;height:40%">Flur / Balkon</div></div>
<p style="font-size:9pt">Skizze nicht maßstäblich, Wohnfläche ${zahl(a.wohnflaeche)} m².</p>`, 'DEMO-' + a.fall);
}

const auftraege = [];
for (const a of anzeigen) {
  const e = ERG[a.fall];
  if (!e) throw new Error('keine Ergänzung für ' + a.fall);
  auftraege.push([`${a.fall}-expose`, expose(a, e)]);
  auftraege.push([`${a.fall}-energieausweis`, energieausweis(a, e)]);
  auftraege.push(a.objektart === 'MFH' ? [`${a.fall}-mieterliste`, mieterliste(a, e)] : [`${a.fall}-teilungserklaerung`, teilung(a, e)]);
}
let fehler = 0;
for (const [name, html] of auftraege) {
  const h = path.join(HTML, name + '.html'), p = path.join(AUS, name + '.pdf');
  fs.writeFileSync(h, html, 'utf8');
  try { fs.unlinkSync(p); } catch (_) { /* fehlt noch */ }
  try {
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + p, 'file:///' + h.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 60000 });
  } catch (err) { /* Chrome meldet trotz Erfolg manchmal einen Fehler, gezählt wird die Datei */ }
  const ok = fs.existsSync(p) && fs.statSync(p).size > 5000;
  if (!ok) fehler++;
  console.log((ok ? 'ok    ' : 'FEHLT ') + name + '.pdf' + (ok ? ' ' + Math.round(fs.statSync(p).size / 1024) + ' KB' : ''));
}
console.log(auftraege.length - fehler + '/' + auftraege.length);
process.exit(fehler ? 1 : 0);
