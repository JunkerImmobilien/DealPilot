#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
   tools/mcp-bewertung-pruefen.mjs — v7220 · Claude-Connector, Werkzeug wohnung_bewerten (services/mcp/bewertung.js)
   Ohne Datenbank und ohne Netz, an den ECHTEN Dateien: das mb-Backend und die Haupt-App-Datenbank sind nachgebaut
   (_setzeDeps), Pflichtangaben je Stufe kommen aus dem echten telegramMarktService.fehlendeAngaben und dem echten
   agentWerkzeuge._freiAus, Mietspiegel-Helfer (routeAnfrage, _wohnung, _mietspiegelKopf) echt.
   Prüft:
     A  Verdrahtung: Werkzeug registriert (eine Zeile mcpWerkzeuge.js), Ansicht in visuell.js (ANSICHT_FUER, RESSOURCEN,
        ressourceLesen, markdown), Kartenbild nur in _meta, Server-Anweisung nennt wohnung_bewerten, SERVER_VERSION 7220.
     B  Nur Adresse: Kauf-Spanne aus den amtlichen Durchschnittspreisen, Miet-Spanne aus der Miettabelle, Stufe 1 nicht
        abrufbar mit den fehlenden Angaben, Stufen 2 und 3 brauchen ein Objekt (objekt_anlegen), Rückfragen.
     C  Adresse mit Angaben: Stufe 1 abrufbar, nächster Schritt marktpreis_ohne_objekt (Preisansage, nie _abrufen),
        Vergleichsmiete mit Treppe (jede Stufe = vorige + Änderung, Ergebnis = Vergleichsmiete der Route), Investor-Ansatz.
     D  Objekt: Stufen aus fehlendeAngaben, nächster Schritt marktbericht_preis mit stufe, fremdes Objekt abgewiesen.
     E  M8: gesperrter Gemeinde-Mietspiegel, kein Tabellenfeld, keine Zu-/Abschlagsbeträge, ein Wert. mb-Backend löscht
        feld_basis/bausteine im Einzelwertfall (Quelltext).
     F  Kontingent: kein _abrufen-Aufruf, kein merkeAngebot, keine Preiszahl. Texte ohne Gedankenstrich und Semikolon,
        keine Portal- und Anbieternamen (Modul, Ansicht, Markdown).
     G  Gegenproben: Treppenprüfung schlägt bei falscher Änderung an, M8-Prüfung bei freier Antwort, Kartenprüfung bei
        einer fremden Bildadresse.
   Aufruf:  node tools/mcp-bewertung-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
const POOL = { query: async () => ({ rows: [], rowCount: 0 }) };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const BW = require(B('services/mcp/bewertung.js'));
const V = require(B('services/mcp/visuell.js'));

/* ── Nachbau mb-Backend (Werte wie auf Staging gemessen, Bielefeld 09.12.2026, gerundet) ── */
const DP_ALLE = { verfuegbar: true, stufe: 'B', gemeinde: 'Bielefeld', berichtsjahr: 2024, stichtag: '2024-12-31', quellenvermerk: 'Oberer Gutachterausschuss für Grundstückswerte im Land Nordrhein-Westfalen',
  lizenz: 'dl-de/zero-2-0', arten: { we: { bezeichnung: 'Wohnungseigentum (Weiterverkauf)' } }, art: 'we',
  klassen: { 1974: { anzahl: 62, wohnflaeche_qm: 72, preis_eur_qm: 1860, bezeichnung: 'Baujahr 1950 bis 1974' }, 1994: { anzahl: 54, wohnflaeche_qm: 76, preis_eur_qm: 2220, bezeichnung: 'Baujahr 1975 bis 1994' },
    2009: { anzahl: 40, preis_eur_qm: 2750, bezeichnung: 'Baujahr 1995 bis 2009' }, neu: { anzahl: 30, preis_eur_qm: 4230, bezeichnung: 'Erstverkauf Neubau' } } };
function freieAntwort() {
  return { ags: '05711000', gemeinde: 'Bielefeld', art: 'qualifiziert', vorhanden: true,
    werte: { unten: 6.6, mittel: 7.71, oben: 8.9, zelle: 'Baujahr 1961 bis 1977, 60 bis 70 m², normale Wohnlage', rechnung: 'Tabellenfeld 7,27 €/m², Balkon +0,20 €/m², Einbauküche +3 % = 7,71 €/m²',
      feld_basis: { unten: 6.18, mittel: 7.27, oben: 8.43 }, bausteine: [{ label: 'Balkon', art: 'eur', wert: 0.2 }, { label: 'Einbauküche', art: 'pct', wert: 3 }] },
    vergleich_wohnung: { quelle: 'mietspiegel', unten: 6.6, mittel: 7.71, oben: 8.9, etikett: 'Mietspiegel der Gemeinde', herkunft: 'Mietspiegel der Stadt, Stand 2024' },
    ziel_maximum: { bestand_max_qm: 8.9, bestand_zulaessig_qm: 7.71, neu_max_qm: 9.79, neu_zulaessig_qm: 8.48, faktor: 1.1, bremse_gilt: true, texte: ['Bestand bis zum Oberwert.'] },
    auswahl: { lage: [{ schluessel: 'normal', label: 'normale Wohnlage', standard: true }, { schluessel: 'gut', label: 'gute Wohnlage' }], merkmale: [{ merkmal: 'balkon', label: 'Balkon' }] } };
}
function einzelAntwort() {
  const s = freieAntwort();
  s.werte_einzelwert = true;   /* gesperrter Gemeinde-Mietspiegel (M8); feld_basis absichtlich noch drin: das Modul muss es selbst weglassen */
  return s;
}
const RASTER = { quelle: 'mietspiegel', etikett: 'Mietspiegel der Gemeinde', zeilen: [
  { baujahr: 1960, punkte: 0, werte: [{ wfl: 50, mittel: 7.1, unten: 6.2, oben: 8.0 }, { wfl: 80, mittel: 6.8, unten: 6.0, oben: 7.7 }] },
  { baujahr: 1975, punkte: 0, werte: [{ wfl: 50, mittel: 7.6, unten: 6.6, oben: 8.6 }, { wfl: 80, mittel: 7.2, unten: 6.3, oben: 8.1 }] },
  { baujahr: 2010, punkte: 0, werte: [{ wfl: 50, mittel: 9.5, unten: 8.4, oben: 10.6 }, { wfl: 80, mittel: 9.1, unten: 8.0, oben: 10.2 }] },
  { baujahr: 1975, punkte: 8, werte: [{ wfl: 50, mittel: 99, unten: 99, oben: 99 }] } ] };
const OBJ = { id: '11111111-2222-4333-8444-555555555555', d: { str: 'Musterweg', hnr: '1', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '70', baujahr: '1975', objektnummer: '2026-099' } };
let aufrufe = [], antwortMs = freieAntwort;
function deps(extra) {
  BW._setzeDeps(Object.assign({
    mbJson: async (p, q) => {
      aufrufe.push(p + '?' + new URLSearchParams(q));
      if (p === '/geocode') return { lat: 52.0219, lon: 8.5345, components: { district: 'Mitte' } };
      if (p === '/schnell/ort') return { einwohner: { wert: 338000, jahr: 2024, ebene: 'gemeinde', gebiet: 'Bielefeld' }, mietpreisbremse: { gilt: true, bis: '2029-12-31' }, kappung: { pct: 15 } };
      if (p === '/register/probe' && q.kennzahl === 'durchschnittspreis') {
        if (!q.baujahr) return { ergebnis: DP_ALLE };
        return { ergebnis: Object.assign({}, DP_ALLE, { klasse: '1994', preis_eur_qm: 2220 }) };
      }
      if (p === '/register/probe') return { ergebnis: { verfuegbar: false, grund: 'kein_ausschuss_hinterlegt' } };
      return null;
    },
    mbBild: async () => 'data:image/jpeg;base64,/9j/AAAA',
    mietspiegel: async (u, qo) => { aufrufe.push('/mietspiegel?' + new URLSearchParams(qo)); return antwortMs(); },
    raster: async (u, qo) => { aufrufe.push('/mietspiegel/raster?' + new URLSearchParams(qo)); return RASTER; },
    objekt: async (u, id) => (id === OBJ.id ? OBJ : null),
    ags: async () => ({ ags: '05711000', weg: 'PLZ' }),
    faktorOhne: async () => null,
    berichte: async () => ({ ok: true, berichte: [] })
  }, extra || {}));
}
function ctxNeu() {
  const c = { userId: 'u-pruefer', angebote: 0, uiMeta: null };
  c.merkeAngebot = () => { c.angebote++; };
  c.merkeObjekt = () => {};
  return c;
}
/* Treppe: jede Änderungsstufe = vorige Stufe + Änderung, Ergebnis = Vergleichsmiete der Route */
function treppeStimmt(aufbau, mitte) {
  if (!Array.isArray(aufbau) || aufbau.length < 2) return false;
  for (let i = 1; i < aufbau.length; i++) {
    const s = aufbau[i], vor = aufbau[i - 1].eur_qm;
    if (s.art === 'ergebnis') { if (Math.abs(s.eur_qm - mitte) > 0.005) return false; if (Math.abs(vor - mitte) > 0.005) return false; continue; }
    if (s.delta_eur_qm == null || Math.abs(vor + s.delta_eur_qm - s.eur_qm) > 0.011) return false;
  }
  return aufbau.some((s) => s.art === 'ergebnis');
}
function m8Sauber(e) {
  const a = (e.miete && e.miete.aufbau) || [];
  return a.length >= 1 && !a.some((s) => /Tabellenfeld/.test(s.text) || s.art === 'zuschlag' || s.art === 'abschlag') && !!e.miete.einschraenkung;
}
const STRICH = /[–;]/;
const PORTALE = /ImmobilienScout|Immowelt|Immonet|GeoMap|PriceHubble|Sprengnetter|Geoapify|ImmoMetrica|Kleinanzeigen/i;

console.log('A  Verdrahtung');
const w = BW.WERKZEUGE.find((x) => x.name === 'wohnung_bewerten');
ok(!!w && w.stufe === 'lesen' && typeof w.fn === 'function', 'Werkzeug wohnung_bewerten, Stufe lesen');
ok(w && /Wann nehmen:/.test(w.beschreibung) && /Wann nicht:/.test(w.beschreibung) && /KOSTET NICHTS/.test(w.beschreibung), 'Beschreibung mit Wann nehmen, Wann nicht, kostet nichts');
const mw = lies('backend/src/services/mcpWerkzeuge.js');
ok((mw.match(/require\('\.\/mcp\/bewertung'\)\.registrieren\(EIGENE\)/g) || []).length === 1, 'mcpWerkzeuge.js: genau eine Registrierungszeile');
ok(V.ANSICHT_FUER.wohnung_bewerten === BW.UI_URI && /v7220/.test(BW.UI_URI), 'visuell.js: Ansicht für wohnung_bewerten (' + BW.UI_URI + ')');
ok(V.RESSOURCEN.some((r) => r.uri === BW.UI_URI && r.mimeType === 'text/html;profile=mcp-app'), 'visuell.js: Ressource gelistet');
const html = (typeof V.ressourceLesen === 'function') ? V.ressourceLesen(BW.UI_URI) : null;
const htmlText = html && (html.contents ? html.contents[0].text : (html.text || (typeof html === 'string' ? html : JSON.stringify(html))));
ok(!!htmlText && /DealPilot Bewertung/.test(htmlText) && /dealpilot\/karte/.test(htmlText), 'visuell.js ressourceLesen liefert die Ansicht');
const rpc = lies('backend/src/services/mcpRpc.js');
ok(Number((/SERVER_VERSION = '(\d+)'/.exec(rpc) || [])[1]) >= 7220 && /wohnung_bewerten zeigt Kauf- und Mietpreise/.test(rpc), 'mcpRpc.js: SERVER_VERSION ab 7220, Anweisung nennt wohnung_bewerten');

console.log('B  nur Adresse');
deps(); aufrufe = [];
let c = ctxNeu();
let e = await BW.wohnung_bewerten(c, { adresse: 'Musterweg 1, 33602 Bielefeld' });
ok(e.ok && e.art === 'bewertung' && e.gilt_fuer === 'Musterweg 1, 33602 Bielefeld', 'Adresse gelesen: ' + e.gilt_fuer);
ok(e.kauf.gefunden && e.kauf.art === 'durchschnittspreis' && e.kauf.spanne_eur_qm.unten === 1860 && e.kauf.spanne_eur_qm.oben === 4230 && !e.kauf.passend, 'Kauf-Spanne 1.860 bis 4.230 €/m², ohne Baujahr keine passende Klasse');
ok(e.miete.gefunden && e.miete.art === 'ort' && e.miete.spanne_ort.unten_eur_qm === 6 && e.miete.spanne_ort.oben_eur_qm === 10.6, 'Miet-Spanne aus der Miettabelle 6,00 bis 10,60 €/m² (nur Zeilen ohne Modernisierung)');
ok(e.miete.stufe === 'mietspiegel' && e.miete.je_baujahr.length === 3, 'Miettabelle: Stufe mietspiegel, Mitte je Baujahr (3 Zeilen)');
ok(aufrufe.some((x) => /^\/mietspiegel\/raster\?ags=05711000/.test(x)) && !aufrufe.some((x) => /^\/mietspiegel\?/.test(x)), 'ohne Baujahr und Fläche: Raster, nicht die Wohnungsabfrage');
ok(e.stufen.length === 3 && e.stufen[0].abrufbar === false && ['Wohnfläche', 'Baujahr'].every((f) => e.stufen[0].fehlende_angaben.join(' ').indexOf(f) >= 0), 'Stufe 1 nicht abrufbar, fehlt: ' + e.stufen[0].fehlende_angaben.join(', '));
ok(e.stufen[1].braucht_objekt && e.stufen[2].braucht_objekt && e.stufen[1].naechster_schritt.werkzeug === 'objekt_anlegen' && e.stufen[1].naechster_schritt.argumente.felder.plz === '33602', 'Stufen 2 und 3 brauchen ein Objekt (objekt_anlegen mit der Adresse)');
ok(['wohnflaeche', 'baujahr', 'objektart'].every((f) => e.rueckfragen.some((r) => r.feld === f)), 'Rückfragen nach Wohnfläche, Baujahr, Objektart');
ok(e.lage.karte === true && e.lage.mietpreisbremse.gilt && e.lage.kappungsgrenze.pct === 15 && c.uiMeta && /^data:image\/jpeg/.test(c.uiMeta.karte), 'Lage: Karte, Mietpreisbremse, Kappung 15 %');
const nurOrt = await BW.wohnung_bewerten(ctxNeu(), { ort: 'Bielefeld' });
ok(nurOrt.ok && nurOrt.lage.karte === false && /Straße/.test(nurOrt.lage.ohne_karte), 'nur Ort: keine Karte, ehrlich gesagt');
const leer = await BW.wohnung_bewerten(ctxNeu(), {});
ok(leer.ok === false && leer.rueckfragen && leer.rueckfragen[0].feld === 'adresse', 'ohne Adresse: Rückfrage, nichts berechnet');

console.log('C  Adresse mit Angaben');
aufrufe = []; c = ctxNeu();
e = await BW.wohnung_bewerten(c, { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975 });
ok(e.stufen[0].abrufbar === true && e.stufen[0].naechster_schritt.werkzeug === 'marktpreis_ohne_objekt' && e.stufen[0].naechster_schritt.argumente.wohnflaeche === 70, 'Stufe 1 abrufbar, nächster Schritt Preisansage marktpreis_ohne_objekt');
ok(e.kauf.passend && e.kauf.passend.eur_qm === 2220 && e.kauf.klassen.find((k) => k.passt).schluessel === '1994', 'passende Baujahrsklasse 1975 bis 1994: 2.220 €/m²');
const vm = e.miete.vergleichsmiete;
ok(e.miete.art === 'wohnung' && vm && vm.mittel_eur_qm === 7.71 && vm.unten_eur_qm === 6.6 && vm.oben_eur_qm === 8.9, 'Vergleichsmiete der Wohnung 6,60 / 7,71 / 8,90 €/m²');
ok(aufrufe.some((x) => /^\/mietspiegel\?.*baujahr=1975.*wfl_objekt=70/.test(x)), 'Wohnungsabfrage mit Baujahr und Fläche (dieselbe Abfrage wie mietspiegel)');
ok(treppeStimmt(e.miete.aufbau, 7.71), 'Treppe stimmt: ' + e.miete.aufbau.map((s) => s.art + ' ' + s.eur_qm).join(' → '));
ok(e.miete.aufbau[0].art === 'basis' && e.miete.aufbau[0].eur_qm === 7.27 && e.miete.aufbau.filter((s) => s.art === 'zuschlag').length === 2, 'Treppe: Tabellenfeld 7,27, Balkon und Einbauküche einzeln');
ok(e.miete.aufbau.some((s) => s.art === 'investor' && s.eur_qm === 9.79 && /Mietpreisbremse/.test(s.text)), 'Treppe endet beim Investor-Ansatz Neuvermietung 9,79 €/m² mit Bremse');
ok(e.miete.investor && e.miete.investor.bestand_oben_eur_qm === 8.9 && /Oberwert/.test(e.miete.investor.kennzeichnung), 'Investor-Ansatz mit Kennzeichnung (strategie.HOCHRECHNUNG)');
ok(e.rueckfragen.some((r) => r.feld === 'lage') && e.miete.lage_moeglich.length === 2, 'Mietspiegel mit Lagen: Rückfrage nach der Wohnlage');

console.log('D  Objekt');
c = ctxNeu();
e = await BW.wohnung_bewerten(c, { id: OBJ.id });
ok(e.ok && e.objekt_id === OBJ.id && e.gilt_fuer === 'Musterweg 1, 33602 Bielefeld', 'Objekt: Adresse aus dem Objekt');
ok(e.stufen.every((s) => s.naechster_schritt && (s.abrufbar ? s.naechster_schritt.werkzeug === 'marktbericht_preis' && s.naechster_schritt.argumente.stufe === s.stufe : s.naechster_schritt.werkzeug === 'felder_fehlend')), 'Stufen: marktbericht_preis mit stufe bzw. felder_fehlend (' + e.stufen.map((s) => s.stufe + ':' + (s.abrufbar ? 'ja' : s.fehlende_angaben.length)).join(' ') + ')');
ok(e.stufen[0].abrufbar === true, 'Objekt mit Adresse, Art, Fläche, Baujahr: Stufe 1 abrufbar');
const fremd = await BW.wohnung_bewerten(ctxNeu(), { id: '99999999-2222-4333-8444-555555555555' });
ok(fremd.ok === false && /Kein eigenes Objekt/.test(fremd.hinweis), 'fremdes Objekt abgewiesen');

console.log('E  M8');
antwortMs = einzelAntwort;
e = await BW.wohnung_bewerten(ctxNeu(), { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', wohnflaeche: 70, baujahr: 1975 });
ok(m8Sauber(e), 'gesperrter Gemeinde-Mietspiegel: kein Tabellenfeld, keine Zu-/Abschläge, Einschränkung genannt');
ok(e.miete.aufbau[0].art === 'basis' && /nur der Wert dieser Anfrage/.test(e.miete.aufbau[0].text) && e.miete.aufbau[0].eur_qm === 7.71, 'M8: ein Wert 7,71 €/m²');
antwortMs = freieAntwort;
const wq = lies('marktbericht/backend/src/lib/mietspiegel/werte.js');
ok(/if \(aw\.einzelwert && satz\.werte\) \{ delete satz\.werte\.feld_basis; delete satz\.werte\.bausteine; \}/.test(wq), 'mb-Backend: feld_basis und bausteine im Einzelwertfall gelöscht');
ok(/bausteine\.push\(\{ label: String\(z\.label \|\| z\.merkmal\), art: z\.art === 'pct' \? 'pct' : 'eur', wert \}\)/.test(wq), 'mb-Backend: bausteine aus derselben Schleife wie die Rechnung');

console.log('F  Kontingent, Texte, Namen');
const src = lies('backend/src/services/mcp/bewertung.js');
ok(!/_abrufen\s*\(|abrufen\(|abrufenFrei|merkeAngebot/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'Modul ruft nie ab und legt kein Angebot an');
c = ctxNeu(); e = await BW.wohnung_bewerten(c, { adresse: 'Musterweg 1, 33602 Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975 });
ok(c.angebote === 0 && e.kostet === 'nichts', 'kein Angebot gemerkt, kostet nichts');
ok(!/\d+[,.]\d{2}\s*€(?!\/m²)/.test(JSON.stringify(e.stufen)), 'keine Preiszahl in den Stufen');
const literale = (src.replace(/\/\*[\s\S]*?\*\//g, '').match(/'(?:[^'\\\n]|\\.)*'/g) || []).filter((s) => s.length > 3 && !/base64|image\\\/|profile=mcp-app/.test(s));
const strichLit = literale.filter((s) => STRICH.test(s));
ok(!strichLit.length, 'Modul: Texte ohne Gedankenstrich und Semikolon' + (strichLit.length ? ': ' + strichLit.slice(0, 3).join(' | ') : ''));
const htmlSrc = lies('backend/src/services/mcp/ui/bewertung.html');
const skript = htmlSrc.slice(htmlSrc.indexOf('<script>'));
const htmlLit = (skript.replace(/\/\*[\s\S]*?\*\//g, '').match(/'(?:[^'\\\n]|\\.)*'/g) || []).filter((s) => s.length > 3 && /[A-Za-zÄÖÜäöü]{3,}\s/.test(s) && !/&amp;|&lt;|&#39;|base64|stop-color|font-|stroke|<svg|<line|<rect|<text|viewBox|style=|class=/.test(s));
const strichHtml = htmlLit.filter((s) => STRICH.test(s));
ok(!strichHtml.length, 'Ansicht: Texte ohne Gedankenstrich und Semikolon' + (strichHtml.length ? ': ' + strichHtml.slice(0, 3).join(' | ') : ''));
const md = BW.markdown(e);
ok(!STRICH.test(md.replace(/&[a-z]+;/g, '')), 'Markdown ohne Gedankenstrich und Semikolon');
ok(!PORTALE.test(src) && !PORTALE.test(htmlSrc) && !PORTALE.test(md) && !PORTALE.test(JSON.stringify(e)), 'keine Portal- oder Anbieternamen (Modul, Ansicht, Markdown, Ergebnis)');
ok(!/<script[^>]+src=|<link[^>]+href=|@import|url\(http/.test(htmlSrc), 'Ansicht ohne externe Skripte, Schriften, Bilder');
ok(/Kein Marktwert in Euro aus den Durchschnittspreisen/.test(e.hinweis) && /Regel 4/.test(e.hinweis), 'Hinweis an Claude: kein Euro-Wert aus Gemeindemitteln, Regel 4');

console.log('G  Kartenbild und Gegenproben');
const res = V.antwort('wohnung_bewerten', e, c);
ok(res._meta && /^data:image\/jpeg;base64,/.test(res._meta['dealpilot/karte']) && !/data:image/.test(res.content.map((x) => x.text).join(' ')) && !/data:image/.test(JSON.stringify(res.structuredContent)), 'Karte nur in _meta, nicht im Text und nicht in structuredContent');
const res2 = V.antwort('wohnung_bewerten', e, { uiMeta: { karte: 'https://fremd.example/kachel.png' } });
ok(!(res2._meta && res2._meta['dealpilot/karte']), 'Gegenprobe: fremde Bildadresse geht nicht in _meta');
const res3 = V.antwort('portfolio_lesen', { ok: true, art: 'aktion' }, c);
ok(!(res3._meta && res3._meta['dealpilot/karte']), 'Gegenprobe: andere Werkzeuge ohne Kartenbild');
const kaputt = JSON.parse(JSON.stringify(BW.aufbauAus(freieAntwort(), {})));
kaputt[1].delta_eur_qm += 0.5;
ok(!treppeStimmt(kaputt, 7.71), 'Gegenprobe: Treppe mit falscher Änderung wird erkannt');
e = await BW.wohnung_bewerten(ctxNeu(), { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', wohnflaeche: 70, baujahr: 1975 });
ok(!m8Sauber(e), 'Gegenprobe: M8-Prüfung schlägt bei freier Antwort an');

console.log('H  v7230 Quick-Check im Connector, Ziel-Cashflow, Wunschmiete, Marcels Beispiel');
{
  const QC = require(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'quickcheck.js'));
  const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } }, ds: {}, schwellen: {} };
  QC._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async () => '05711000', mietspiegel: async () => null, faktorOhne: async () => null });
  deps();
  const EIN = { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975, kaufpreis: 189000, nettokaltmiete_monat: 540, hausgeld_monat: 260, nicht_umlagefaehig_prozent: 35, zins: 3.8 };
  const eq = await BW.wohnung_bewerten(ctxNeu(), EIN);
  const q = eq.quickcheck || {};
  ok(q.gerechnet === true && q.kostenlos === true, 'mit Eckdaten rechnet der Quick-Check, kostenlos');
  const direkt = await QC.quickcheck_auswertung(ctxNeu(), q.eingaben);
  ok(direkt && direkt.ok && direkt.ersteinschaetzung.score === q.score && JSON.stringify(direkt.zielkaufpreis) === JSON.stringify(q.zielkaufpreis)
    && JSON.stringify(direkt.kennzahlen.cashflow_monat) === JSON.stringify(q.kennzahlen.cashflow_monat), 'Quick-Check im Connector == quickcheck_auswertung (Score ' + q.score + ', Zielkaufpreis, Cashflow) bei denselben Eingaben');
  ok(q.eingaben.kaufpreis === 189000 && q.eingaben.nettokaltmiete_monat === 540 && q.eingaben.plz === '33602', 'Eingaben unverändert durchgereicht');
  const eo = await BW.wohnung_bewerten(ctxNeu(), { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld' });
  ok(eo.quickcheck && eo.quickcheck.gerechnet === false && (eo.quickcheck.fehlt || []).some((f) => f.feld === 'kaufpreis'), 'nur Adresse: kein Quick-Check, fehlende Pflichtangaben als Rückfrage (nie geschätzt)');
  /* Kaufpreis für Ziel-Cashflow: mit dem Ergebnis neu gerechnet trifft der Cashflow das Ziel */
  const z = await QC.quickcheck_auswertung(ctxNeu(), Object.assign({}, q.eingaben, { cashflow_ziel_monat: 50 }));
  const kc = z.kaufpreis_fuer_cashflow || {};
  ok(kc.ziel_cashflow_monat === 50 && kc.kaufpreis > 0 && kc.kaufpreis < 189000, 'Kaufpreis für +50 € Cashflow: ' + kc.kaufpreis + ' € (unter dem Angebot)');
  if (kc.kaufpreis > 0) {
    const zz = await QC.quickcheck_auswertung(ctxNeu(), Object.assign({}, q.eingaben, { kaufpreis: kc.kaufpreis }));
    ok(Math.abs(zz.kennzahlen.cashflow_monat - 50) <= 15, 'Gegenrechnung: mit ' + kc.kaufpreis + ' € liegt der Cashflow bei ' + zz.kennzahlen.cashflow_monat + ' € (Ziel 50, Rundung des Kaufpreises)');
  }
  const z0 = await QC.quickcheck_auswertung(ctxNeu(), q.eingaben);
  ok(!z0.kaufpreis_fuer_cashflow && (z0.zielkaufpreis.karten || []).some((c) => /cashflow/i.test(c.titel + ' ' + c.art)), 'ohne Ziel: Cashflow-0-Grenze steht wie in der App unter den Zielkaufpreis-Karten (' + z0.zielkaufpreis.karten.map((c) => c.art).join(', ') + ')');
  /* Wunschmiete: Einordnung und zweiter Quick-Check */
  const ew = await BW.wohnung_bewerten(ctxNeu(), Object.assign({}, EIN, { miete_wunsch_qm: 9 }));
  const w = ew.mietvergleich && ew.mietvergleich.wunsch;
  ok(w && w.miete_qm === 9 && /^(einfach|normal|gut|neuvermietung|ueber_grenze|markt)$/.test(w.stufe), 'Wunschmiete 9 €/m² eingeordnet: ' + (w && w.stufe));
  ok(ew.quickcheck.mit_wunschmiete && ew.quickcheck.mit_wunschmiete.nettokaltmiete_monat === 630, 'Quick-Check mit Wunschmiete: 9 × 70 = 630 € im Monat, sonst gleich');
  const dw = await QC.quickcheck_auswertung(ctxNeu(), Object.assign({}, q.eingaben, { nettokaltmiete_monat: 630 }));
  ok(dw.ersteinschaetzung.score === ew.quickcheck.mit_wunschmiete.score, 'Gegenprobe Wunschmiete == direkter Quick-Check mit 630 €');
  const mvArten = (ew.mietvergleich.zeilen || []).map((x) => x.art);
  ok(mvArten.includes('vergleich') && mvArten.includes('markt') && mvArten.includes('wunsch'), 'Mietvergleich: Vergleichsmiete, Marktdurchschnitt (Stufe 1), Wunsch');
  ok(!/ImmobilienScout|Immowelt|Immonet|Kleinanzeigen/i.test(JSON.stringify(ew.mietvergleich)), 'Marktdurchschnitt ohne Quellennamen');
  /* Marcels Beispiel am gespiegelten Kern (derselbe, den der Connector nutzt) */
  const K = require(path.join(WURZEL, 'backend', 'src', 'services', 'rechenkerne.js')).qcKerne();
  const zk20 = K.QcHeuristik.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, nkmZul: 1080, zielBmr: 8, cfMon: 132 });
  const zk15 = K.QcHeuristik.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, nkmZul: 1035, zielBmr: 8, cfMon: 132 });
  ok(Math.round(zk20.heute) === 135000 && Math.round(zk20.nach3) === 162000 && Math.round(zk15.nach3) === 155250, 'Marcels Beispiel 180.000 / 8 %: 135.000, 162.000 bzw. 155.250 € (gespiegelter Kern)');
  ok(Math.round(K.QcHeuristik.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, nkmZul: 1080, zielBmr: 7, cfMon: 132 }).heute) !== 135000, 'Gegenprobe: anderer Zielwert gibt anderen Zielkaufpreis');
  /* Ansicht kennt die neuen Teile */
  const html = fs.readFileSync(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'ui', 'bewertung.html'), 'utf8');
  ok(/function qcKarte/.test(html) && /function mvKarte/.test(html) && /function lageKarte/.test(html), 'Ansicht zeigt Quick-Check, Mietvergleich und gemessene Lage');
  const md2 = BW.markdown(ew);
  ok(/Quick-Check/.test(md2) && /Deine Miete/.test(md2) && !/[–;]/.test(md2.replace(/&[a-z]+;/g, '')), 'Markdown mit Quick-Check und Wunschmiete, ohne – und ;');
}

console.log('I  v7230 Unterlagen: Risiken und Sonderumlagen aus allen Dateien, Quick-Check unverändert');
{
  const AK = require(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'akquise.js'));
  const FELD = (feld, wert) => ({ feld, aus_dokument: [{ wert }] });
  const EXPOSE = { nr: 1, art: 'Exposé', gelesen: true, weitere_angaben: [{ angabe: 'Hausgeld', wert: 260 }], risiken: [{ titel: 'Dach älter als 40 Jahre', schwere: 'mittel' }] };
  const WEG = { nr: 2, art: 'WEG-Protokoll', gelesen: true, weitere_angaben: [{ angabe: 'Hausgeld', wert: 999 }, { angabe: 'Rücklage', wert: 42000 }],
    risiken: [{ titel: 'Fassadensanierung beschlossen', schwere: 'hoch', kosten_eur: 180000, jahr: 2027 }],
    sonderumlagen: [{ zweck: 'Fassade und Fenster', betrag_gesamt_eur: 180000, betrag_einheit_eur: 15000, jahr: 2027, status: 'beschlossen' }] };
  const felder = [FELD('kp', 189000), FELD('nkm', 540), FELD('wfl', 70), FELD('plz', '33602'), FELD('ort', 'Bielefeld')];
  const ue1 = { daten_aus_dokumenten: { felder, dateien: [EXPOSE] } };
  const ue2 = { daten_aus_dokumenten: { felder, dateien: [EXPOSE, WEG] } };
  const u1 = AK.unterlagenAuswertung(ue1.daten_aus_dokumenten.dateien), u2 = AK.unterlagenAuswertung(ue2.daten_aus_dokumenten.dateien);
  ok(u2.sonderumlagen.length === 1 && /2027/.test(u2.text) && /15\.000 € für die Wohnung/.test(u2.text) && /Datei 2 \(WEG-Protokoll\)/.test(u2.text), 'WEG-Protokoll: Sonderumlage 2027 mit Betrag der Wohnung und Fundstelle genannt');
  ok(u2.risiken[0].titel === 'Fassadensanierung beschlossen' && u2.risiken.length === 2, 'Risiken aus allen Dateien, hohe zuerst (bis v7220 nur aus Datei 1)');
  ok(u2.weitere_angaben.find((w) => w.angabe === 'Hausgeld').wert === 260 && u2.weitere_angaben.some((w) => w.angabe === 'Rücklage'), 'weitere Angaben aller Dateien, erste Angabe bleibt (Hausgeld aus dem Exposé)');
  const q1 = AK.quickcheckArgs(AK.eckdatenAus(ue1), 260), q2 = AK.quickcheckArgs(AK.eckdatenAus(ue2), 260);
  ok(JSON.stringify(q1) === JSON.stringify(q2), 'Gegenprobe: zusätzliche PDF ändert die Quick-Check-Eingaben nicht');
  ok(u1.sonderumlagen.length === 0 && u1.text === null, 'Gegenprobe: nur Exposé, keine Sonderumlage erfunden');
  ok(!/[–;]/.test(u2.text), 'Text ohne – und ;');
}

console.log('J  v7250 gehaltene Werte bei der Übernahme, Stufen ohne Objekt');
{
  const AK = require(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'akquise.js'));
  const D1 = (wert, nr, seite, anzeige) => ({ wert, anzeige: anzeige || String(wert), datei_nr: nr, datei: 'Datei ' + nr + (nr === 1 ? ' (Exposé)' : ' (WEG-Protokoll)'), seite });
  const FELDER = [
    { feld: 'kp', wort: 'Kaufpreis', status: 'neu', aus_dokument: [D1('189000', 1, 1, '189.000 €')] },
    { feld: 'hausgeld', wort: 'Hausgeld', status: 'strittig', aus_dokument: [D1('260', 1, 2, '260 €'), D1('285', 2, 4, '285 €')] },
    { feld: 'nkm', wort: 'Nettokaltmiete', status: 'strittig', aus_dokument: [D1('540', 1, 1), D1('560', 2, 3)] },
    { feld: 'ruecklage', wort: 'Erhaltungsrücklage', status: 'neu', aus_dokument: [D1('42000', 2, 5, '42.000 €')] },
    { feld: 'energieklasse', wort: 'Energieklasse', status: 'neu', aus_dokument: [D1('D', 1, 3)] }];
  const QCF = { kp: '189000', nkm: '540', wfl: '70', plz: '33602', ort: 'Bielefeld' };
  const g = AK.gehalteneWerteAus(FELDER, QCF);
  ok(g.uebernehmen.ruecklage === '42000' && g.uebernehmen.energieklasse === 'D' && g.uebernehmen.hausgeld === '260', 'gehaltene Werte aus Datei 1 und Datei 2 kommen an (Rücklage, Energieklasse, Hausgeld)');
  ok(g.uebernehmen.kp === undefined && g.uebernehmen.nkm === undefined, 'Eckdaten des Quick-Checks werden nicht aus den Unterlagen überschrieben');
  ok(g.abweichend.length === 1 && g.abweichend[0].feld === 'nkm' && g.abweichend[0].quick_check === '540' && /Datei 2/.test(g.abweichend[0].fundstelle), 'Widerspruch beim Eckdatum: Quick-Check 540 bleibt, Unterlage 560 mit Fundstelle gemeldet');
  ok(g.liste.every((x) => /Datei \d/.test(x.fundstelle)) && g.liste.find((x) => x.feld === 'ruecklage').fundstelle === 'Datei 2 (WEG-Protokoll), S. 5', 'jede übernommene Angabe mit Fundstelle (alt/neu)');
  ok(/285/.test(g.liste.find((x) => x.feld === 'hausgeld').strittig || ''), 'Hausgeld: andere Datei nennt 285 € (offen gezeigt)');
  /* quickcheck_uebernehmen: Rückfrage enthält die gehaltenen Werte, Quick-Check-Felder unverändert */
  const W = V.WERKZEUGE.find((w) => w.name === 'quickcheck_uebernehmen');
  const altGW = AK.gehalteneWerte;
  AK.gehalteneWerte = async (u, id, qc) => AK.gehalteneWerteAus(FELDER, qc);
  const ARGS = { kaufpreis: 189000, nettokaltmiete_monat: 540, wohnflaeche: 70, plz: '33602', ort: 'Bielefeld' };
  const ohne = await W.fn(ctxNeu(), Object.assign({}, ARGS));
  const mit = await W.fn(ctxNeu(), Object.assign({ akquise_vorgang: '11111111-2222-3333-4444-555555555555' }, ARGS));
  AK.gehalteneWerte = altGW;
  ok(mit.rueckfrage && mit.felder.ruecklage === '42000' && (mit.aus_unterlagen || []).length === 3, 'quickcheck_uebernehmen mit akquise_vorgang: Rückfrage zeigt die gehaltenen Werte (ohne Neueinlesen)');
  ok(['kp', 'nkm', 'wfl', 'plz', 'ort'].every((k) => mit.felder[k] === ohne.felder[k]), 'Gegenprobe: Quick-Check-Felder mit und ohne Vorgang gleich');
  ok(!ohne.aus_unterlagen && ohne.felder.ruecklage === undefined, 'Gegenprobe: ohne Vorgang keine Werte aus Unterlagen');
  const P = W.parameter;
  ok(P.properties.akquise_vorgang && P.additionalProperties === false, 'Parameter akquise_vorgang im Schema');
  /* Stufen 2 und 3 ohne Objekt */
  deps();
  const es = await BW.wohnung_bewerten(ctxNeu(), { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975, kaufpreis: 189000, nettokaltmiete_monat: 540, zins: 3.8 });
  const s2 = es.stufen.find((x) => x.stufe === 2);
  ok(!s2.fehlende_angaben.some((x) => /Kaufpreis|Nettokaltmiete/.test(x)) && (s2.wird_beim_anlegen_uebernommen || []).includes('Kaufpreis') && s2.naechster_schritt.argumente.felder.kp === '189000', 'Stufe 2 ohne Objekt: Kaufpreis und Miete nicht fehlend, sondern beim Anlegen übernommen');
  const es0 = await BW.wohnung_bewerten(ctxNeu(), { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975 });
  ok(es0.stufen.find((x) => x.stufe === 2).fehlende_angaben.some((x) => /Kaufpreis/.test(x)), 'Gegenprobe: ohne genannten Kaufpreis bleibt er fehlend');
}

/* ── K · v7260 Sonderumlage und Hausgeld über die Kette der App ─────────── */
console.log('K  v7260 Sonderumlage und Hausgeld aus den Unterlagen ins Objekt');
{
  const KE = require(B('services/mcp/sonderumlageKette.js'));
  const DK = require(B('services/mcp/dokumente.js'));
  const gleichDatei = (a, b) => fs.readFileSync(path.join(WURZEL, a), 'utf8') === fs.readFileSync(path.join(WURZEL, b), 'utf8');
  ok(gleichDatei('frontend/js/dokument-import.js', 'backend/src/generated/rechenkerne/dokument-import.js') && gleichDatei('frontend/js/sonderumlage.js', 'backend/src/generated/rechenkerne/sonderumlage.js'),
    'Kette wörtlich gespiegelt (dokument-import.js, sonderumlage.js)');
  const PROT = { versammlungsdatum: '12.05.2026', sonderumlagen_geplant: [{ beschreibung: 'Fassade und Fenster', betrag_eur: 180000, betrag_einheit_eur: 14940, jahr: 2027, faellig: '01.03.2027', status: 'beschlossen' }] };
  const r1 = KE.vorschlag({ ext: PROT, objart: 'ETW', quelle: 'Datei 2 (WEG-Protokoll)' });
  ok(r1.neu.length === 1 && r1.neu[0].betrag === 14940 && r1.neu[0].jahr === 2027 && r1.neu[0].faellig === '01.03.2027' && r1.neu[0].fundstelle === 'Datei 2 (WEG-Protokoll)'
    && JSON.parse(r1.weg_su_neu).length === 1, 'Sonderumlage: Betrag der Wohnung, Fälligkeit, Fundstelle, weg_su wie in der App');
  const r2 = KE.vorschlag({ ext: { sonderumlagen_geplant: [{ beschreibung: 'Dach', betrag_eur: 50000, jahr: 2027, status: 'beschlossen' }] }, objart: 'ETW', mea: 8.3 });
  ok(r2.neu.length === 1 && r2.neu[0].betrag === 4150 && /Miteigentumsanteil/.test(r2.neu[0].wie), 'Sonderumlage ohne Wohnungsbetrag: Gemeinschaft × MEA (50.000 × 8,3 % = 4.150 €)');
  const r3 = KE.vorschlag({ ext: { sonderumlagen_geplant: [{ beschreibung: 'Dach', betrag_eur: 50000, jahr: 2027, status: 'beschlossen' }] }, objart: 'ETW' });
  ok(!r3.neu.length && r3.weg_su_neu === null && /Miteigentumsanteil/.test(r3.hinweise[0] || ''), 'Gegenprobe: ohne MEA kein Betrag, Hinweis statt Zahl');
  const r4 = KE.vorschlag({ ext: { sonderumlagen_geplant: [{ beschreibung: 'Aufzug', betrag_eur: 80000, betrag_einheit_eur: 6640, jahr: 2028, status: 'angekuendigt' }] }, objart: 'ETW' });
  ok(!r4.neu.length && /nur angekündigt/.test(r4.hinweise[0] || ''), 'Gegenprobe: nur angekündigt geht nicht ins Objekt, nur Hinweis');
  const r5 = KE.vorschlag({ ext: PROT, objart: 'ETW', weg_su_alt: r1.weg_su_neu });
  ok(!r5.neu.length && r5.alt.length === 1 && r5.weg_su_neu === null, 'Gegenprobe: gleiche Umlage schon im Objekt (alt) wird nicht doppelt angelegt');
  const dat = [{ nr: 1, art: 'Exposé' }, { nr: 2, art: 'WEG-Protokoll', su_ext: Object.assign({ typ: 'weg_protokoll', hausgeld_monatlich_eur: 270, ruecklage_stand_eur: 38000 }, PROT) }];
  const sv = DK.sonderumlagenVorschlag(dat, { objart: 'ETW', mea: '8,3' });
  ok(sv.neu.length === 1 && sv.neu[0].fundstelle === 'Datei 2 (WEG-Protokoll)' && sv.alt.length === 0, 'sonderumlagenVorschlag über alle Dateien: alt/neu und Fundstelle');
  const hp = DK.hausgeldVorschlagDateien(dat, { objart: 'ETW', mea: '8,3' });
  ok(!hp.schreiben.length && hp.hinweise.some((h) => /270 € im Monat/.test(h)) && hp.hinweise.some((h) => /38\.000 €.*rund 3\.154 €.*kein Feld/.test(h)),
    'Protokoll: Hausgeld im Mittel und Rücklage nur als Hinweis (Rücklagen-Anteil nach MEA, kein Objektfeld)');
  const WP = { nr: 3, art: 'Wirtschaftsplan', su_ext: { typ: 'hausgeld', art: 'Wirtschaftsplan', jahr: 2026, gesamt: { umlagefaehig_jahr_eur: 24000, nicht_umlagefaehig_jahr_eur: 6000, ruecklage_zufuehrung_jahr_eur: 12000 } } };
  const h1 = DK.hausgeldVorschlagDateien([WP], { objart: 'ETW', mea: '8,3' });
  const f1 = Object.fromEntries(h1.schreiben.map((z) => [z.feld, z.neu]));
  ok(f1.hg_ul === '1992' && f1.hg_nul === '1494' && f1.weg_r === '996' && h1.schreiben.every((z) => z.fundstelle === 'Datei 3 (Wirtschaftsplan)'),
    'Wirtschaftsplan × MEA: hg_ul 1.992, hg_nul 1.494 (inkl. Rücklage), weg_r 996 € im Jahr, mit Fundstelle');
  const h2 = DK.hausgeldVorschlagDateien([WP], { objart: 'ETW', mea: '8,3', ist: { hg_ul: '1500' } });
  ok(!h2.schreiben.some((z) => z.feld === 'hg_ul') && h2.hinweise.some((h) => /schon 1500/.test(h)), 'Gegenprobe: belegtes Feld bleibt, Unterlage als Hinweis');
  const h3 = DK.hausgeldVorschlagDateien([WP], { objart: 'ETW', mea: '8,3', halten: 260 });
  ok(!h3.schreiben.some((z) => z.feld === 'hg_ul' || z.feld === 'hg_nul') && h3.schreiben.some((z) => z.feld === 'weg_r') && h3.hinweise.some((h) => /Quick-Checks \(260 €/.test(h)),
    'Hausgeld-Widerspruch: Quick-Check-Ansatz 260 € bleibt, Plan (290 €) nur Hinweis');
  const h4 = DK.hausgeldVorschlagDateien([WP], { objart: 'ETW', mea: '8,3', halten: 290 });
  ok(h4.schreiben.some((z) => z.feld === 'hg_ul'), 'Gegenprobe: Plan passt zum Quick-Check (290 €), dann gilt der Plan mit Aufteilung');
  const h5 = DK.hausgeldVorschlagDateien([WP], { objart: 'ETW', mea: '8,3', halten: 'immer' });
  ok(!h5.schreiben.some((z) => z.feld === 'hg_ul' || z.feld === 'hg_nul'), 'quickcheck_uebernehmen schreibt seinen Ansatz selbst: Plan nie daneben (keine Doppelzählung)');
  const quelle = lies('backend/src/services/mcp/dokumente.js') + lies('backend/src/services/mcp/visuell.js');
  ok((quelle.match(/jsonb_build_object\('weg_su'/g) || []).length === 2 && !/jsonb_build_object\('(hg_|weg_r)/.test(quelle), 'Nur weg_su direkt geschrieben, Hausgeld über die Feldführung');
  const texte = [].concat(r3.hinweise, r4.hinweise, hp.hinweise, h2.hinweise, h3.hinweise).join(' ');
  ok(!PORTALE.test(texte), 'Hinweise ohne Portal- oder Quellnamen');
}

/* ── L · v7280 Hausbild statt Karte, Angebotsmieten kostenlos ─────────── */
{
  console.log('L  v7280 Hausbild statt Lagekarte, Angebotsmieten kostenlos');
  const HB = require(B('services/mcp/hausbild.js'));
  const ANG = { verfuegbar: true, median_eur_qm: 9.4, q25_eur_qm: 8.6, q75_eur_qm: 10.3, anzahl: 46, umkreis_m: 2000 };
  let bilder = 0, angAufrufe = [];
  const mitAngebot = (extra) => deps(Object.assign({
    mbBild: async () => { bilder++; return 'data:image/jpeg;base64,/9j/KARTE'; },
    mbJson: async (p, q) => {
      if (p === '/markt/angebotsmiete') { angAufrufe.push(q); return ANG; }
      if (p === '/geocode') return /Musterweg/.test(q.address) ? { lat: 52.0219, lon: 8.5345 } : { lat: 52.02, lon: 8.53 };
      if (p === '/schnell/ort') return { mietpreisbremse: { gilt: true, bis: '2029-12-31' }, kappung: { pct: 15 } };
      return null;
    }
  }, extra || {}));
  /* 1 · Objekt mit Foto: Hausbild statt Karte, Bild nur in _meta */
  mitAngebot({ hausbildObjekt: async () => ({ bild: 'data:image/jpeg;base64,/9j/HAUS', herkunft: 'Objektfoto' }) });
  let c = ctxNeu(); bilder = 0;
  let e = await BW.wohnung_bewerten(c, { id: OBJ.id });
  ok(e.lage.hausbild && e.lage.hausbild.herkunft === 'Objektfoto' && c.uiMeta.hausbild === 'data:image/jpeg;base64,/9j/HAUS' && bilder === 0 && !e.lage.karte,
    'Objekt mit Foto: Hausbild in uiMeta, keine Karte geholt');
  const res = V.antwort('wohnung_bewerten', e, c);
  ok(res._meta && res._meta['dealpilot/hausbild'] && !JSON.stringify(res.structuredContent).includes('/9j/HAUS') && !res.content.map((x) => x.text).join(' ').includes('/9j/HAUS'),
    'Hausbild nur in _meta (dealpilot/hausbild), nie im Text oder structuredContent');
  /* 2 · Gegenprobe: ohne Bild die Lagekarte */
  mitAngebot({ hausbildObjekt: async () => null });
  c = ctxNeu(); bilder = 0;
  e = await BW.wohnung_bewerten(c, { id: OBJ.id });
  ok(!e.lage.hausbild && e.lage.karte && bilder === 1 && c.uiMeta.karte && !c.uiMeta.hausbild, 'Gegenprobe ohne Bild: Lagekarte wie bisher');
  /* 3 · Vorgang (Foto aus dem Exposé) ohne Objekt */
  mitAngebot({ hausbildVorgang: async (u, v) => (v === '99999999-2222-4333-8444-555555555555' ? { bild: 'data:image/jpeg;base64,/9j/EXP', herkunft: 'Foto aus dem Exposé' } : null) });
  c = ctxNeu();
  e = await BW.wohnung_bewerten(c, { adresse: 'Musterweg 1, 33602 Bielefeld', vorgang: '99999999-2222-4333-8444-555555555555' });
  ok(e.lage.hausbild && e.lage.hausbild.herkunft === 'Foto aus dem Exposé' && /Foto aus dem Exposé/.test(BW.markdown(e)), 'Vorgang: Foto aus dem Exposé, im Text nur die Herkunft');
  /* 4 · Angebotsmiete: Zeile mit Wert, ohne Kontingent, ohne Quellenname */
  mitAngebot();
  c = ctxNeu(); angAufrufe = [];
  e = await BW.wohnung_bewerten(c, { adresse: 'Musterweg 1, 33602 Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975 });
  const mz = e.mietvergleich.zeilen.find((z) => z.art === 'markt');
  ok(mz && mz.eur_qm === 9.4 && mz.eur_monat === 658 && mz.stufe === 'aktueller Marktdurchschnitt' && /46 Angeboten/.test(mz.hinweis) && !/Kontingent \(|kostet Kontingent/.test(mz.hinweis),
    'Angebotsmiete 9,40 €/m², 658 € im Monat, „aktueller Marktdurchschnitt“, kostenlos');
  ok(angAufrufe.length === 1 && angAufrufe[0].type === 'etw' && angAufrufe[0].area === '70' && angAufrufe[0].year === '1975' && c.angebote === 0, 'eine Abfrage mit Art, Fläche, Baujahr, kein Angebot gemerkt');
  ok(!PORTALE.test(JSON.stringify(e.mietvergleich)) && !PORTALE.test(BW.markdown(e)) && !/geomap|immoscout|immowelt/i.test(JSON.stringify(e)), 'kein Quellen- oder Anbietername');
  /* 5 · nur PLZ und Ort: Ortsmitte; Gegenprobe ohne Daten */
  c = ctxNeu(); angAufrufe = [];
  e = await BW.wohnung_bewerten(c, { plz: '33602', ort: 'Bielefeld' });
  ok(angAufrufe.length === 1 && /Ortsmitte/.test(e.mietvergleich.zeilen.find((z) => z.art === 'markt').hinweis), 'nur PLZ und Ort: Marktdurchschnitt um die Ortsmitte');
  deps(); c = ctxNeu();
  e = await BW.wohnung_bewerten(c, { adresse: 'Musterweg 1, 33602 Bielefeld', objektart: 'ETW', wohnflaeche: 70, baujahr: 1975 });
  const mz0 = e.mietvergleich.zeilen.find((z) => z.art === 'markt');
  ok(mz0 && mz0.eur_qm == null && /zu wenige Angebote/.test(mz0.hinweis), 'Gegenprobe ohne Angebotsdaten: kein Wert, ehrlicher Hinweis, nichts erfunden');
  /* 6 · mb-Route: nur Kennzahl, listings 0, kein Quellenname */
  const api = lies('marktbericht/backend/src/routes/api.js');
  const route = api.slice(api.indexOf("router.get('/markt/angebotsmiete'"), api.indexOf("// GET /comparables/:propertyId"));
  ok(/marketLevel\(ref, 'miete', \{ listings: 0 \}\)/.test(route) && !/comparables|source:|quelle/i.test(route.replace(/\/\*[\s\S]*?\*\//g, '')), 'mb-Route /markt/angebotsmiete: nur Kennzahl, keine Einzelangebote, keine Quelle');
  /* 7 · Bildkette: Hülle, größtes Bild, Reihenfolge */
  const j = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 200, 1, 44, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const mj = HB.jpegMasse(j);
  ok(mj && mj.w === 300 && mj.h === 200 && mj.k === 3, 'JPEG-Maße aus dem SOF-Marker (300 × 200, RGB)');
  const pdf = HB.pdfHuelle(j, 300, 200, '/DCTDecode', '/DeviceRGB').toString('latin1');
  ok(/^%PDF-1\.4/.test(pdf) && /\/Width 300 \/Height 200/.test(pdf) && /startxref\n\d+\n%%EOF/.test(pdf), 'PDF-Hülle mit einer Seite');
  const xml = '<page number="1"><image top="10" left="20" width="100" height="80" src="a"/><image top="300" left="30" width="500" height="320" src="b"/></page><page number="2"><image top="0" left="0" width="595" height="40" src="c"/></page>';
  const g = HB.groesstesBild(xml);
  ok(g && g.seite === 1 && g.w === 500 && g.h === 320, 'größtes Foto im Exposé, Logos und Bänder (zu klein, zu flach) fallen weg');
  const r = HB.reihenfolge([{ id: 1, mime: 'application/pdf', name: 'Grundbuch.pdf', meta: { art: 'Grundbuchauszug' } }, { id: 2, mime: 'application/pdf', name: 'x.pdf', meta: { art: 'Exposé' } }, { id: 3, mime: 'image/jpeg', name: 'Haus.jpg' }]);
  ok(r.map((x) => x.id).join() === '3,2', 'Reihenfolge: Foto, dann Exposé, nie Grundbuch');
  const hbSrc = lies('backend/src/services/mcp/hausbild.js');
  ok(/WHERE id = \$1 AND user_id = \$2/.test(hbSrc) && /rmSync\(dir/.test(hbSrc), 'Vorgang nur des eigenen Nutzers, Arbeitsordner wird geräumt');
  /* Gegenprobe Kette: ein Banner gilt nicht als Hausbild */
  ok(!HB.groesstesBild('<page number="1"><image top="0" left="0" width="595" height="60" src="x"/></page>'), 'Gegenprobe: Banner ohne Foto ergibt kein Hausbild');
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
