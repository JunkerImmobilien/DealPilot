#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
   tools/mcp-akquise-ablauf-pruefen.mjs  v7120/v7130 · Akquise-Ablauf im Connector (Demo Dateien/Demos/akquise-ablauf-2026-12-08)

   Marcel 08.12.2026: Grobeinschätzung mehrerer Anzeigen, „Spannend, anfragen“ / „Nicht spannend“, Exposé dem Fall zuordnen,
   Gegenprüfung (alt/neu, Score vorher und nachher, Offerte erst jetzt), Pipeline „Angefragt“, Marktpreisindikation per Ja/Nein-Karte
   im Quick-Check, Unterlagen über den Hochlade-Link mit Schwärzung auf dem Server.

   Ohne Datenbank und ohne Netz, an den ECHTEN Modulen (grob.js, quickcheck.js mit echtem Kern, steuerung.js, dokumente.js,
   schwaerzen.js, akquise.js, Ansichten):
     1  Ortskern-Satz nur ohne Straße (und nur mit Ort).
     2  Grobeinschätzung am echten Quick-Check: Score, Stufe aus ScoreTier, Urteil, Zielkaufpreis, KEINE Offerte, Ortskern nur an der
        Karte ohne Straße, geschätztes Hausgeld als Annahme gekennzeichnet.
     3  Gegenprüfung: Offerte nur, wenn der Kern (offerte.js) eine liefert, sonst offerte null mit Grund. Tabelle neu/geändert.
     4  Marktpreis nur mit Bestätigung: die Hülle fragt (mpi_frage) und verbraucht nichts. Ohne Straße kein Abruf-Angebot. Mit
        marktbericht_report_id nur der eigene Bericht, kein neuer Abruf. Die Ansicht ruft den Abruf nur über naechster_aufruf.
     5  Schwärzung vor dem Senden: expose_text_einlesen und leseEine (Hochlade-Weg) geben der KI nur geschwärzten Text.
        akquise_expose mit einlesen_vorgang liest erst bei Status fertig.
     6  Kein Portalname und kein „–“ bzw. „;“ in Kundentexten (Ausgaben und Ansicht akquise.html).
     7  v7140: „Alle grob einschätzen“ aus den Angeboten (nur Speicher, höchstens 10), Exposé-Mail im Postfach dem wartenden Fall
        zugeordnet (Klartext vor der Pseudonymisierung, nur eigener Fall zurück, lieber kein Hinweis als ein falscher),
        „Unterlagen dazu hochladen“ im Quick-Check, Abschluss der Grobeinschätzung.
     Gegenproben: die Detektoren schlagen bei absichtlich falschen Eingaben an.
   Aufruf:  node tools/mcp-akquise-ablauf-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { _q: async () => ({ rowCount: 0, rows: [] }) };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool' || req === '../../db/pool') return POOL;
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

/* ── Detektoren (mit Gegenprobe unten) ── */
const PORTAL = /immo\s*scout|immobilienscout|immowelt|kleinanzeigen|immonet|ebay[- ]?kleinanzeigen|idealista/i;
function texte(o, aus) {   /* alle Zeichenketten eines Ergebnisses, ohne Schlüssel */
  aus = aus || [];
  if (typeof o === 'string') aus.push(o);
  else if (Array.isArray(o)) o.forEach((x) => texte(x, aus));
  else if (o && typeof o === 'object') Object.keys(o).forEach((k) => texte(o[k], aus));
  return aus;
}
const strichSemi = (arr) => arr.filter((s) => /[–—]/.test(s) || /[A-Za-zÄÖÜäöüß0-9)]\s*;\s*[A-Za-zÄÖÜäöüß]/.test(s));
const portale = (arr) => arr.filter((s) => PORTAL.test(s));
const hatSchluessel = (o, k) => JSON.stringify(o).indexOf('"' + k + '"') >= 0;

/* ── Module ── */
const PROFIL = { investment: {}, lage: { klassen: { A: { ziel_bmr: 3.75 }, B: { ziel_bmr: 5 }, C: { ziel_bmr: 7 } } }, ds: {}, schwellen: {} };
const QC = require(B('services/mcp/quickcheck.js'));
QC._setzeDeps({ profil: async () => PROFIL, bauzins: async () => null, ags: async () => null, mietspiegel: async () => null, faktorOhne: async () => null });
const GR = require(B('services/mcp/grob.js'));
const PIPE = { holen: async () => null, STATUS_WORT: { treffer: 'Treffer', angeschrieben: 'Angefragt' } };
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => PIPE, jetzt: () => Date.parse('2026-12-08T10:00:00Z') });
const ctx = { userId: 'u-pruefer', kanal: 'mcp' };
const FIN = { zins: 3.8, tilgung: 2 };

console.log('1 · Ortskern-Satz');
ok(/Ortskern von Bielefeld/.test(GR.ortskernSatz({ ort: 'Bielefeld' }) || ''), 'ohne Straße: „Lage angenommen: Ortskern von Bielefeld“');
ok(GR.ortskernSatz({ ort: 'Bielefeld', strasse: 'Hermannstr.' }) == null, 'mit Straße: kein Ortskern-Satz (Gegenprobe zur Zeile darüber)');
ok(GR.ortskernSatz({ plz: '33602' }) == null, 'ohne Ort: kein Ortskern-Satz');

console.log('2 · Grobeinschätzung am echten Quick-Check');
const ANZ = [
  { titel: 'Anzeige A', kaufpreis: 189000, wohnflaeche: 74, plz: '33602', ort: 'Bielefeld', objektart: 'ETW', baujahr: 1994, nettokaltmiete_monat: 610 },
  { titel: 'Anzeige B', kaufpreis: 640000, wohnflaeche: 412, plz: '32049', ort: 'Herford', strasse: 'Musterweg', hausnummer: '3', objektart: 'MFH', baujahr: 1962, einheiten: 6, nettokaltmiete_monat: 2900 }
];
const g = await GR.WERKZEUGE.find((w) => w.name === 'akquise_grobeinschaetzung').fn(ctx, { angebote: ANZ, angaben: FIN });
const karten = (g && g.karten) || [];
ok(g && g.ok !== false && karten.length === 2, 'zwei Karten (' + karten.length + ')');
const kA = karten[0] || {}, kB = karten[1] || {};
ok(kA.gerechnet === true && kB.gerechnet === true, 'beide gerechnet (Pflichtangaben vollständig, Hausgeld geschätzt)');
ok(kA.score != null && kA.stufe && ['Sehr gut', 'Gut', 'Solide', 'Schwach', 'Kritisch'].indexOf(kA.stufe.wort) >= 0, 'Score ' + kA.score + ' mit Stufe aus ScoreTier (' + (kA.stufe && kA.stufe.wort) + ')');
const ST = require(B('generated/rechenkerne/score-tiers.js'));
const stier = (global.ScoreTier || (ST && ST.ScoreTier) || ST);
if (stier && typeof stier.stufe === 'function') ok(stier.stufe(kA.score).wort === kA.stufe.wort, 'Stufe == ScoreTier.stufe(score)');
ok(kA.urteil && kA.urteil.wort, 'Urteil: ' + (kA.urteil && kA.urteil.wort));
ok(kA.zielkaufpreis === undefined || (kA.zielkaufpreis.betrag > 0), 'Zielkaufpreis als Betrag (falls der Kern einen nennt)');
ok(!hatSchluessel(g, 'offerte'), 'KEINE Offerte in der Grobeinschätzung (Schlüssel „offerte“ fehlt ganz)');
ok(!!kA.ortskern && !kB.ortskern, 'Ortskern nur an der Karte ohne Straße (A ja, B nein)');
ok(kA.hausgeld_geschaetzt === true && (kA.annahmen || []).some((x) => /Hausgeld|Bewirtschaftung|geschätzt/i.test(x)), 'geschätztes Hausgeld als Annahme gekennzeichnet');
ok(kA.vormerken && kA.vormerken.anfragen && kA.vormerken.anfragen.name === 'akquise_vormerken' && kA.vormerken.verwerfen, 'Knöpfe „Spannend, anfragen“ und „Nicht spannend“ als akquise_vormerken');
const gT = texte(g);
ok(strichSemi(gT).length === 0, 'kein „–“ und kein „;“ in der Grobeinschätzung' + (strichSemi(gT).length ? ': ' + strichSemi(gT)[0].slice(0, 80) : ''));
ok(portale(gT).length === 0, 'kein Portalname in der Grobeinschätzung');

console.log('3 · Gegenprüfung: Offerte nur, wenn offerte.js eine liefert');
const zeile = { daten: { anzeige: ANZ[0], grob: kA.vormerken.anfragen.arguments.grob } };   /* genau das, was akquise_vormerken speichert */
ok(zeile.daten.grob.angaben && zeile.daten.grob.angaben.zins === 3.8, 'Vorgaben der Grobeinschätzung (Zins, Tilgung) gehen mit in den Fall');
const EXPOSE = { eckdaten: { kaufpreis_eur: 185000, wohnflaeche_m2: 74, hausgeld_monat_laut_expose: 280, nettokaltmiete_monat_eur: 610, baujahr: 1994, objektart: 'ETW' },
  felder: [{ feld: 'str', aus_dokument: [{ wert: 'Musterstr.' }] }, { feld: 'hnr', aus_dokument: [{ wert: '5' }] }] };
const echt = await GR.gegenpruefungRechnen(ctx, zeile, EXPOSE);
ok(echt && echt.nachher && echt.nachher.score != null && echt.vorher && echt.vorher.score === kA.score, 'Score vorher ' + (echt.vorher && echt.vorher.score) + ' → nachher ' + (echt.nachher && echt.nachher.score));
ok(echt.zeilen.some((z) => z.neu) && echt.zeilen.some((z) => z.geaendert), 'Tabelle: Angaben neu (Hausgeld, Straße) und geändert (Kaufpreis)');
ok((echt.offerte && echt.offerte.preis > 0) || (echt.offerte === null && !!echt.offerte_grund), 'echter Kern: Offerte ' + (echt.offerte ? echt.offerte.preis + ' €' : 'keine, Grund: ' + echt.offerte_grund));
/* Kern ohne Offerte bzw. mit Offerte nachgestellt: grob.js darf keine erfinden und keine verschlucken */
const QCecht = QC;
function qcMit(v) {
  return Object.assign({}, QCecht, { quickcheck_auswertung: async (c, qa) => {
    const r = await QCecht.quickcheck_auswertung(c, qa);
    if (r && r.ok) r.verhandlung = Object.assign({}, r.verhandlung || {}, v);
    return r;
  } });
}
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => PIPE, jetzt: () => Date.parse('2026-12-08T10:00:00Z'),
  qc: () => qcMit({ offerte: null, offerte_grund: 'Der Preis passt.', preis_passt: true }) });
const ohne = await GR.gegenpruefungRechnen(ctx, zeile, EXPOSE);
ok(ohne.offerte === null && ohne.offerte_grund === 'Der Preis passt.', 'offerte.js liefert keine → offerte null, Grund übernommen');
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => PIPE, jetzt: () => Date.parse('2026-12-08T10:00:00Z'),
  qc: () => qcMit({ offerte: { preis: 171000, nachlass_eur: 14000, begruendung: ['Zielkaufpreis'], betreff: 'Offerte', text: 'Entwurf' } }) });
const mit = await GR.gegenpruefungRechnen(ctx, zeile, EXPOSE);
ok(mit.offerte && mit.offerte.preis === 171000, 'offerte.js liefert eine → genau diese (171.000 €)');
const gk = await (async () => { const r = await GR.WERKZEUGE.find((w) => w.name === 'akquise_grobeinschaetzung').fn(ctx, { angebote: [ANZ[0]], angaben: FIN }); return r; })();
ok(!hatSchluessel(gk, 'offerte'), 'Gegenprobe: auch wenn der Kern eine Offerte liefert, zeigt die Grobeinschätzung keine');
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => PIPE, jetzt: () => Date.parse('2026-12-08T10:00:00Z') });
ok(strichSemi(texte(echt)).length === 0 && portale(texte(echt)).length === 0, 'Gegenprüfung ohne „–“, „;“ und Portalnamen');

console.log('4 · Marktpreis nur mit Bestätigung');
const STG = require(B('services/mcp/steuerung.js'));
let verbraucht = 0, berichtGelesen = null;
const KARTE = { mw: { low: 170000, med: 182000, high: 195000 }, mm: { med: 640 } };
STG._setzeDeps({
  query: async (sql) => { if (/user_settings/.test(sql)) return { rowCount: 0, rows: [] }; return { rowCount: 0, rows: [] }; },
  rest: async () => 7, regel: async () => 'frage',
  kosten: { anfrage: async () => { verbraucht++; return { ok: true, token: 't' }; }, freigeben: async () => { verbraucht++; return { ok: true }; } },
  markt: { abrufenFrei: async () => { verbraucht++; return { report_id: 99 }; }, bericht: async (uid, id) => { berichtGelesen = [uid, id]; return String(id) === '4711' ? { ok: true, report_id: 4711, data: {} } : { ok: false }; } },
  qc: Object.assign({}, QC, { karteAusBericht: () => KARTE }),
  freiAus: (a) => require(B('services/agentWerkzeuge.js'))._freiAus(a),
  jetzt: () => Date.parse('2026-12-08T10:00:00Z')
});
const hq = STG.qcHuelle(QC.quickcheck_auswertung);
const QA = { kaufpreis: 189000, nettokaltmiete_monat: 610, wohnflaeche: 74, plz: '33602', ort: 'Bielefeld', objektart: 'ETW', baujahr: 1994, hausgeld_monat: 290, nicht_umlagefaehig_prozent: 30, zins: 3.8, tilgung: 2 };
const ohneStr = await hq(ctx, Object.assign({}, QA));
ok(ohneStr.ok === true && ohneStr.mpi_frage && ohneStr.mpi_frage.moeglich === false && !ohneStr.mpi_frage.preisansage, 'ohne Straße: Hinweis, kein Abruf-Angebot');
const mitStr = await hq(ctx, Object.assign({ strasse: 'Musterstr.', hausnummer: '5' }, QA));
const f = mitStr.mpi_frage || {};
ok(f.moeglich === true && f.preisansage && f.preisansage.name === 'marktpreis_ohne_objekt', 'mit Anschrift: Frage mit Preisansage marktpreis_ohne_objekt (nicht der Abruf)');
ok(/7 Abrufe frei/.test(f.frage || '') && !/€|Euro/.test(f.frage || ''), 'Kontingent als Zahl der Abrufe, nie Euro: „' + (f.frage || '').slice(0, 90) + '…“');
ok(verbraucht === 0, 'Fragen verbraucht nichts (kein kosten.anfrage, kein Abruf)');
const ausB = await hq(ctx, Object.assign({ strasse: 'Musterstr.', hausnummer: '5', marktbericht_report_id: 4711 }, QA));
ok(berichtGelesen && berichtGelesen[0] === 'u-pruefer' && String(berichtGelesen[1]) === '4711', 'marktbericht_report_id: nur der eigene Bericht des Nutzers wird gelesen');
ok(ausB.marktpreisindikation && ausB.marktpreisindikation.status === 'aus_bericht' && ausB.marktpreisindikation.spanne && ausB.marktpreisindikation.spanne.mitte === 182000, 'Marktspanne aus dem Bericht in der Auswertung');
ok(verbraucht === 0 && !ausB.mpi_frage, 'mit Bericht: kein neuer Abruf, keine zweite Frage');
const fremd = await hq(ctx, Object.assign({ marktbericht_report_id: 5 }, QA));
ok(fremd.marktpreisindikation && fremd.marktpreisindikation.status === 'fehler' && !fremd.marktpreisindikation.spanne, 'fremder oder unbekannter Bericht: keine Spanne');
const BS = require(B('services/mcp/bestaetigung.js'));
ok(BS.ABRUF_NACH && BS.ABRUF_NACH.marktpreis_ohne_objekt === 'marktpreis_ohne_objekt_abrufen', 'Preisansage → Abruf nur mit Einmal-Token (bestaetigung.js ABRUF_NACH)');
const QHTML = fs.readFileSync(B('services/mcp/ui/quickcheck.html'), 'utf8');
ok(!/werkzeug\(\s*'marktpreis_ohne_objekt_abrufen'/.test(QHTML) && /naechster_aufruf\.name, a\.naechster_aufruf\.arguments/.test(QHTML), 'Ansicht ruft den Abruf nur über naechster_aufruf der Preisansage');
ok(/data-mpi="ja"/.test(QHTML) && /data-mpi="nein"/.test(QHTML), 'Ansicht: Ja/Nein-Karte');

console.log('5 · Schwärzung vor dem Senden');
const DOK = require(B('services/mcp/dokumente.js'));
let anKI = [];
const ROH = 'Exposé Eigentumswohnung in Bielefeld\nKaufpreis 189.000 Euro, Wohnfläche 74 m², Baujahr 1994, Hausgeld 290 Euro.\n'
  + 'Ihr Ansprechpartner: Herr Max Mustermann, Telefon 0521 1234567, max.mustermann@beispiel-makler.de, IBAN DE89 3704 0044 0532 0130 00.\n'
  + 'Die Wohnung liegt im dritten Obergeschoss, Balkon nach Süden, Keller, Stellplatz.';
DOK._setzeDeps({
  query: async () => ({ rowCount: 1, rows: [{ id: 'x' }] }),
  ki: { mitKontext: async (k, fn) => fn() },
  openai: { extractExpose: async (t) => { anKI.push(t); return { success: true, extracted: { kaufpreis: 189000 } }; }, extractDokument: async (t) => { anKI.push(t); return { success: true, extracted: {} }; } },
  pdfText: async () => ROH,
  dokumentSchemas: { klassifiziere: () => ({}) },
  einzelcheck: { istWertbericht: () => false, istExpose: () => true }
});
const SW = require(B('services/schwaerzen.js'));
const roh = SW.schwaerze(ROH);
ok(roh.gesamt >= 2, 'Gegenprobe: der Rohtext enthält Personendaten (' + roh.gesamt + ' Treffer der Schwärzung)');
await DOK.expose_text_einlesen(ctx, { text: ROH });
const t1 = anKI[0] || '';
ok(t1.length > 0 && !/@beispiel-makler|1234567|0532 0130/.test(t1), 'expose_text_einlesen: an die KI ohne Mail, Telefon, IBAN');
anKI = [];
const le = await DOK.leseEine({ name: 'expose.pdf', mime: 'application/pdf', puffer: Buffer.from('%PDF-1.4') });
const t2 = anKI[0] || '';
ok(t2.length > 0 && !/@beispiel-makler|1234567|0532 0130/.test(t2) && le.geschwaerzt > 0, 'Hochlade-Weg (leseEine): an die KI nur geschwärzt (' + le.geschwaerzt + ' Stellen)');
const AK = require(B('services/mcp/akquise.js'));
const VID = '11111111-2222-3333-4444-555555555555';
POOL._q = async (sql) => (/FROM mcp_einlesen/.test(sql) ? { rowCount: 1, rows: [{ id: VID, user_id: 'u-pruefer', status: 'wartet', ergebnis: {} }] } : { rowCount: 0, rows: [] });
const AKdeps = { query: (...a) => POOL.query(...a) };
if (typeof AK._setzeDeps === 'function') AK._setzeDeps(AKdeps);
const w1 = await AK.akquise_expose(ctx, { einlesen_vorgang: VID });
ok(w1 && w1.ok === false && w1.noch_nicht === true, 'einlesen_vorgang „wartet“: noch nichts gelesen, keine Auslese');
POOL._q = async (sql) => (/FROM mcp_einlesen/.test(sql) ? { rowCount: 1, rows: [{ id: VID, user_id: 'u-pruefer', status: 'uebernommen', ergebnis: {} }] } : { rowCount: 0, rows: [] });
const w2 = await AK.akquise_expose(ctx, { einlesen_vorgang: VID });
ok(w2 && w2.ok === false && /übernommen/.test(w2.hinweis || ''), 'einlesen_vorgang „uebernommen“: abgewiesen');
POOL._q = async () => ({ rowCount: 0, rows: [] });

console.log('6b · v7360 Unterlagen-Kette einlesen_stand → akquise_expose: Erledigtes und Grundschuld (erfundene Musterdaten)');
{
  const SCH = require(B('services/dokumentSchemas.js'));
  /* wie leseEine es am Vorgang hält: Grundbuch mit Grundschuld (Risiko aus der KI, nach risikenPruefen), drei Protokolle, Wirtschaftsplan */
  const gb = SCH.risikenPruefen({ grundschulden_gesamt_eur: 400000, risiken: [{ titel: 'Grundschuld Musterbank Süd', schwere: 'hoch', kosten_eur: 400000,
    zitat: 'Grundschuld 400.000 EUR Musterbank Süd', beschreibung: 'Grundschuld der Musterbank Süd über 400.000 EUR.' }] }, 'Abt. III Grundschuld 400.000 EUR Musterbank Süd');
  const dateienV = [
    { nr: 3, name: 'gb.pdf', art: 'Grundbuchauszug', typ: 'grundbuch', gelesen: true, risiken: SCH.grundschuldAlsHinweis(gb.behalten, { grundschulden_gesamt_eur: 400000 }, true) },
    { nr: 6, name: 'p24.pdf', art: 'WEG-Protokoll', typ: 'weg_protokoll', gelesen: true, datum: '12.06.2024',
      risiken: [{ titel: 'Erwartete Flachdachsanierung', schwere: 'hoch', jahr: 2026, beschreibung: 'Kosten fallen 2026 an.' }] },
    { nr: 7, name: 'p25.pdf', art: 'WEG-Protokoll', typ: 'weg_protokoll', gelesen: true, datum: '18.06.2025',
      risiken: [{ titel: 'Flachdachsanierung beschlossen', schwere: 'hoch', kosten_eur: 92000, jahr: 2026, beschreibung: 'Kosten fallen 2026 an.' }] },
    { nr: 14, name: 'p26.pdf', art: 'WEG-Protokoll', typ: 'weg_protokoll', gelesen: true, datum: '17.06.2026',
      massnahmen_erledigt: DOK.massnahmenAus({ massnahmen_abgeschlossen: [{ gewerk: 'Flachdach', titel: 'Flachdachsanierung', abgeschlossen_am: '28.05.2026', kosten_eur: 91240, fundstelle: 'TOP 2' }] }),
      ruecklage_staende: DOK.ruecklageAus({ ruecklage_staende: [{ stichtag: '31.05.2026', betrag_eur: 5060, fundstelle: 'TOP 3' }] }) },
    { nr: 15, name: 'wp27.pdf', art: 'Wirtschaftsplan', typ: 'hausgeld', gelesen: true, datum: '20.11.2026',
      ruecklage_staende: DOK.ruecklageAus({ ruecklage_staende: [{ stichtag: '31.12.2026', betrag_eur: 10660, voraussichtlich: true }] }) }
  ];
  DOK._setzeDeps(null);
  const ue = await DOK.uebersicht('u-pruefer', { id: VID, status: 'fertig', ergebnis: { dateien: dateienV, felder: [] } }, null);
  const dd = ue.daten_aus_dokumenten;
  ok(!dd.dateien.some((x) => (x.risiken || []).some((r) => /flachdach/i.test(r.titel))) && dd.dateien[1].risiken_erledigt[0].erledigt_am === '28.05.2026'
    && dd.erledigte_massnahmen[0].kosten_eur === 91240 && dd.ruecklage.length === 2,
    'einlesen_stand: Flachdach je Datei als erledigt (28.05.2026, 91.240 €), Rücklage zu zwei Stichtagen');
  const U = AK.unterlagenAuswertung(dd.dateien);
  ok(!U.risiken.some((r) => r.schwere === 'hoch' && /dach|grundschuld/i.test(r.titel)) && U.erledigte_massnahmen[0].herkunft === 'Datei 14 (WEG-Protokoll), TOP 2'
    && U.ruecklage[0].betrag_eur === 5060 && U.ruecklage[1].betrag_eur === 10660 && U.ruecklage[1].voraussichtlich,
    'akquise_expose: kein hohes Risiko Flachdach oder Grundschuld, erledigt mit Herkunft, Rücklage 5.060 € und voraussichtlich 10.660 €');
  const gh = U.hinweise.find((r) => r.grundschuld);
  ok(!U.risiken.some((r) => r.grundschuld) && gh && gh.schwere === 'niedrig' && gh.hinweis && /Löschung bzw\. Ablöse im Kaufvertrag/.test(gh.beschreibung), 'Grundschuld nur als Hinweis (eigene Liste, nicht in risiken) „Löschung bzw. Ablöse im Kaufvertrag regeln“');
  const alles = texte(ue).concat(texte(U));
  ok(!alles.some((s) => /Musterbank/.test(s)), 'kein Bankname in einlesen_stand und akquise_expose, obwohl das KI-Risiko ihn im Titel trug');
  ok(strichSemi(texte(U)).length === 0 && portale(alles).length === 0, 'Unterlagen-Texte ohne „–“, „;“ und Portalnamen');
  /* Gegenprobe: ohne Protokoll 2026 bleibt das Flachdach ein hohes Risiko */
  const ue2 = await DOK.uebersicht('u-pruefer', { id: VID, status: 'fertig', ergebnis: { dateien: dateienV.slice(0, 3), felder: [] } }, null);
  const U2 = AK.unterlagenAuswertung(ue2.daten_aus_dokumenten.dateien);
  ok(U2.risiken.filter((r) => r.schwere === 'hoch' && /flachdach/i.test(r.titel)).length === 2 && !U2.erledigte_massnahmen.length,
    'Gegenprobe: ohne jüngeres Protokoll bleibt das Flachdach hohes Risiko');
}

console.log('6c · v7390 Kette einlesen_stand → akquise_expose: Grundschuld trotz „sofort vollstreckbar“ Hinweis, Fassade überholt, Ansicht Unterlagen geprüft (erfundene Musterdaten)');
{
  const SCH = require(B('services/dokumentSchemas.js'));
  const V = require(B('services/mcp/visuell.js'));
  const UL = require(B('services/mcp/unterlagen.js'));
  /* wie leseEine es am Vorgang hält: die KI schrieb „sofort vollstreckbar“ und den Gläubiger in den Titel (Befund Staging-Lauf 10.12.) */
  const gb = SCH.risikenPruefen({ grundschulden_gesamt_eur: 300000, risiken: [{ titel: 'Grundschuld Kreissparkasse Musterstadt', schwere: 'hoch', kosten_eur: 300000,
    zitat: 'Grundschuld 300.000 EUR sofort vollstreckbar', beschreibung: 'Grundschuld über 300.000 EUR (sofort vollstreckbar), Unterwerfung unter die sofortige Zwangsvollstreckung.' }] },
  'Abt. III Grundschuld 300.000 EUR sofort vollstreckbar Kreissparkasse Musterstadt');
  const dateienV = [
    { nr: 3, name: 'gb.pdf', art: 'Grundbuchauszug', typ: 'grundbuch', gelesen: true, risiken: SCH.grundschuldAlsHinweis(gb.behalten, { grundschulden_gesamt_eur: 300000 }, true) },
    { nr: 7, name: 'p25.pdf', art: 'WEG-Protokoll', typ: 'weg_protokoll', gelesen: true, datum: '18.06.2025',
      risiken: [{ titel: 'Geplante Fassadensanierung', schwere: 'mittel', kosten_eur: 24500, jahr: 2026, beschreibung: 'Fassade Nord und West 2026.' }] },
    { nr: 14, name: 'p26.pdf', art: 'WEG-Protokoll', typ: 'weg_protokoll', gelesen: true, datum: '17.06.2026',
      sonderumlagen: [{ zweck: 'Sonderumlage für Fassade und Fenster', betrag_gesamt_eur: 63400, jahr: 2027, status: 'beschlossen' }],
      ruecklage_staende: DOK.ruecklageAus({ ruecklage_staende: [{ stichtag: '31.05.2026', betrag_eur: 5060, fundstelle: 'TOP 3' }] }) }
  ];
  DOK._setzeDeps(null);
  const ue = await DOK.uebersicht('u-pruefer', { id: VID, status: 'fertig', ergebnis: { dateien: dateienV, felder: [] } }, null);
  const dd = ue.daten_aus_dokumenten;
  ok(dd.dateien[1].risiken === undefined && dd.dateien[1].risiken_ueberholt && /Datei 14/.test(dd.dateien[1].risiken_ueberholt[0].herkunft),
    'einlesen_stand: „Geplante Fassadensanierung 2026“ je Datei als überholt durch den Beschluss in Datei 14');
  const U = AK.unterlagenAuswertung(dd.dateien, { heute: new Date('2026-12-10T12:00:00Z') });
  ok(!U.risiken.some((r) => /grundschuld/i.test(r.titel)) && U.hinweise.length === 1 && U.hinweise[0].grundschuld,
    'akquise_expose: Grundschuld trotz „sofort vollstreckbar“ nur in hinweise_unterlagen, nicht in risiken');
  ok(!U.risiken.some((r) => /Fassadensanierung/.test(r.titel)) && U.risiken.filter((r) => r.aus_beschluss && r.kosten_eur === 63400).length === 1 && U.risiken_ueberholt.length === 1,
    'akquise_expose: Fassade 2026 nicht neben der Umlage 2027, die Umlage 2027 ist das offene Risiko mit Herkunft');
  const alles = texte(ue).concat(texte(U));
  ok(!alles.some((s) => /Kreissparkasse|Musterstadt/.test(s)), 'kein Bankname in einlesen_stand und akquise_expose (Titel der KI trug ihn)');
  /* Gegenprobe: ohne Protokoll 2026 bleibt die Fassade 2026 offen */
  const ue3 = await DOK.uebersicht('u-pruefer', { id: VID, status: 'fertig', ergebnis: { dateien: dateienV.slice(0, 2), felder: [] } }, null);
  ok(AK.unterlagenAuswertung(ue3.daten_aus_dokumenten.dateien).risiken.some((r) => /Fassadensanierung/.test(r.titel)), 'Gegenprobe: ohne jüngeren Beschluss bleibt die Fassadensanierung offen');
  /* Ansicht: tools/list trägt die Ressource, resources/read liefert sie, Text mit Abschnitten */
  const t = V.listeErgaenzen([{ name: 'akquise_expose', description: 'x' }])[0];
  ok(t._meta && t._meta.ui && t._meta.ui.resourceUri === UL.UI_URI && t._meta['openai/outputTemplate'] === UL.UI_URI && /^ui:\/\/dealpilot\/unterlagen-v7450\.html$/.test(UL.UI_URI),
    'akquise_expose zeigt die Ansicht ui://dealpilot/unterlagen-v7450.html (tools/list)');
  const rr = V.ressourceLesen(UL.UI_URI, 'https://app.test');
  ok(rr && rr.contents[0].mimeType === 'text/html;profile=mcp-app' && /Unterlagen geprüft/.test(rr.contents[0].text) && /dp-stil-js/.test(rr.contents[0].text)
    && V.RESSOURCEN.some((r) => r.uri === UL.UI_URI), 'Ressource gelistet und lesbar, mit DealPilot-Stil');
  const e = { ok: true, version: 'v6130', vorgang: VID, eckdaten: { adresse: 'Musterallee 1, 12345 Musterstadt' }, unterlagen_geprueft: U.geprueft, hinweis: 'x' };
  const an = V.antwort('akquise_expose', e, {});
  ok(/^## Unterlagen geprüft/.test(an.content[0].text) && an.structuredContent.unterlagen_geprueft && JSON.parse(an.content[1].text).unterlagen_geprueft,
    'Antwort: Text „Unterlagen geprüft“ (Rückfall), JSON und structuredContent für die Ansicht');
  ok(!UL.art({ ok: true, art: 'grob', karten: [] }) && !UL.art({ ok: false, unterlagen_geprueft: {} }), 'Gegenprobe: andere Ergebnisse gehen nicht in diese Ansicht');
  const UH = fs.readFileSync(B('services/mcp/ui/unterlagen.html'), 'utf8');
  const oK = UH.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  const lit = (oK.match(/'(?:[^'\\\n]|\\.)*'/g) || []).map((s) => s.slice(1, -1)).filter((s) => /[a-zäöüß]{3,} [a-zäöüß]/i.test(s));
  ok(lit.length > 15 && strichSemi(lit).length === 0 && !PORTAL.test(oK), 'unterlagen.html: Kundentexte ohne „–“, „;“ und Portalnamen (' + lit.length + ')');
  ok(/data-theme="dark"/.test(UH) && /prefers-color-scheme: dark/.test(UH) && /max-width:620px/.test(UH) && /min-width:860px/.test(UH) && !/<script[^>]+src=/.test(UH) && /function esc\(/.test(UH),
    'unterlagen.html: hell und dunkel, schmal und breit, kein fremdes Skript, Texte über esc');
  ok(/Ansicht „Unterlagen geprüft“/.test(fs.readFileSync(B('services/mcp/akquise.js'), 'utf8')) && /Unterlagen geprüft/.test(fs.readFileSync(path.join(WURZEL, 'Dateien/MCP/skills/dealpilot-vivi/referenz/funktionen.md'), 'utf8')),
    'Werkzeugbeschreibung und funktionen.md nennen die Ansicht');
}

console.log('6 · Kundentexte: kein Portalname, kein „–“, kein „;“');
const AHTML = fs.readFileSync(B('services/mcp/ui/akquise.html'), 'utf8');
const ohneKommentar = AHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<style[\s\S]*?<\/style>/g, '');
const literale = (ohneKommentar.match(/'(?:[^'\\\n]|\\.)*'/g) || []).map((s) => s.slice(1, -1)).filter((s) => /[a-zäöüß]{3,} [a-zäöüß]/i.test(s));
ok(literale.length > 20, 'Texte der Ansicht gefunden (' + literale.length + ')');
const lStrich = literale.filter((s) => /[–—]/.test(s) || /[a-zäöüß)]\s*;\s+[a-zäöüß]/i.test(s));
ok(lStrich.length === 0, 'akquise.html: kein „–“ und kein „;“ im Kundentext' + (lStrich.length ? ': ' + lStrich[0].slice(0, 80) : ''));
ok(!PORTAL.test(ohneKommentar), 'akquise.html: kein Portalname');
const PIPEJS = fs.readFileSync(B('services/mcp/pipeline.js'), 'utf8');
ok(/angeschrieben:\s*'Angefragt'/.test(PIPEJS), 'Pipeline zeigt „Angefragt“ (intern angeschrieben)');
const RPCJS = fs.readFileSync(B('services/mcpRpc.js'), 'utf8'), PRJS = fs.readFileSync(B('services/mcp/prompts.js'), 'utf8');
ok(/\(20\) Akquise/.test(RPCJS) && /Chrome-Erweiterung/.test(RPCJS) && /ausdrücklichen? Ja/.test(RPCJS), 'Server-Anleitung Regel (20): Chrome-Erweiterung nur mit ausdrücklichem Ja je Anfrage');
ok(/akquise_anzeigen_pruefen/.test(PRJS) && /Chrome-Erweiterung/.test(PRJS), 'geführter Ablauf akquise_anzeigen_pruefen (auch ChatGPT)');
const regel20 = (RPCJS.match(/\(20\) Akquise[\s\S]*?Offerte\.'/) || [''])[0];
ok(regel20 && !PORTAL.test(regel20) && !/[–—]/.test(regel20), 'Regel (20) ohne Portalnamen und ohne „–“');
const PH = fs.readFileSync(B('services/mcp/ui/pipeline.html'), 'utf8');
ok(/repeat\(auto-fit,minmax\(190px,1fr\)\)/.test(PH) && !/overflow-x:\s*auto/.test(PH), 'Pipeline bricht um statt waagrecht zu rollen');

console.log('7 · v7140 Lücken der Demo: Alle grob einschätzen, Exposé-Mail zum Fall, Unterlagen aus dem Quick-Check, Abschluss');
const IMO = require(B('services/mcp/immometrica.js'));
const gA = IMO.grobAufruf('110695', [{ angebot_id: '1' }, { angebot_id: '2', in_dealpilot: true }, { angebot_id: '3' }]);
ok(gA && gA.name === 'akquise_grobeinschaetzung' && gA.arguments.suche_id === '110695' && gA.arguments.angebot_ids.join(',') === '1,3' && gA.wort === 'Alle 2 grob einschätzen',
  'Angebote: grob_aufruf nimmt nur Angebote, die noch nicht in DealPilot sind');
const viele = Array.from({ length: 14 }, (_, i) => ({ angebot_id: String(i + 1) }));
ok(IMO.grobAufruf('1', viele).arguments.angebot_ids.length === IMO.GROB_MAX && IMO.GROB_MAX === 10, 'Angebote: höchstens 10 auf einmal (Grenze der Grobeinschätzung)');
ok(IMO.grobAufruf('1', [{ angebot_id: '9', in_dealpilot: true }]) === undefined && IMO.grobAufruf('1', []) === undefined, 'Angebote: alles schon in DealPilot bzw. leer → kein Knopf');
const IMOJS = fs.readFileSync(B('services/mcp/immometrica.js'), 'utf8');
ok((IMOJS.match(/ansicht: 'angebote'[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*grob_aufruf: grobAufruf/g) || []).length === 2 || (IMOJS.match(/grob_aufruf: grobAufruf\(a\.suche_id, liste\.slice\(0, max\)\)/g) || []).length === 2,
  'Angebote: grob_aufruf an beiden Listen (aus dem Speicher und nach dem Abruf), nicht am Einzelangebot');
const GROBJS = fs.readFileSync(B('services/mcp/grob.js'), 'utf8');
ok(/cacheAngebot\(/.test(GROBJS) && !/getResults|immometrica_angebote'\s*,/.test(GROBJS), 'Grobeinschätzung mit suche_id liest nur den 24-Stunden-Speicher, nie einen Abruf');
const EHTML = fs.readFileSync(B('services/mcp/ui/eingabe.html'), 'utf8');
ok(/id="grob"/.test(EHTML) && /nachricht\('Schätz diese/.test(EHTML) && /akquise_grobeinschaetzung mit suche_id/.test(EHTML) && /Kein neuer Abruf/.test(EHTML),
  'Ansicht Angebote: Knopf „Alle grob einschätzen“ bittet im Chat um akquise_grobeinschaetzung, kein Abruf');

const P7 = require(B('services/mcp/pipeline.js'));
const FL = [
  { id: 'p1', status: 'angeschrieben', titel: 'Eigentumswohnung, 3 Zimmer', adresse: '32657 Lemgo', ereignisse: [{ am: '2026-12-03T10:00:00.000Z', art: 'vorgemerkt', text: 'Beim Anbieter angefragt, Exposé erbeten (Grobeinschätzung Score 63)' }] },
  { id: 'p2', status: 'angeschrieben', titel: 'Mehrfamilienhaus mit 6 Wohnungen', adresse: 'Musterstraße 12, 32052 Herford', inserat_link: 'https://example.test/expose/998877', ereignisse: [] },
  { id: 'p3', status: 'treffer', titel: 'Eigentumswohnung, 2 Zimmer', adresse: 'Beispielweg 7, 33602 Bielefeld', immometrica_id: '4455667', ereignisse: [] }];
const m1 = P7.mailFall({ betreff: 'Ihre Anfrage: Eigentumswohnung in Lemgo', vorschau: 'anbei das Exposé', art: 'expose', anhaenge: [{ name: 'Expose.pdf' }] }, FL);
ok(m1 && m1.fall && m1.fall.id === 'p1' && m1.ueber === 'zahlen' && m1.sicher === false && m1.treffer.join(',') === 'Ort,Objektart' && m1.guete === 'mittel', 'Mail „Eigentumswohnung in Lemgo“ → Fall Lemgo, vermutlich (Ort und Objektart, klar vor dem nächsten)');
const f1 = P7.mailFallForm(m1);
ok(f1 && /^Gehört vermutlich zu Eigentumswohnung, 3 Zimmer in Lemgo, angefragt am 03\.12\. \(gleich: Ort, Objektart\)$/.test(f1.text) && f1.angefragt_am && f1.status_wort === 'Angefragt', 'Kurzform: „Gehört vermutlich zu … in Lemgo, angefragt am 03.12. (gleich: Ort, Objektart)“ (' + (f1 && f1.text) + ')');
ok(f1 && Object.keys(f1).every((k) => ['pipeline_id', 'titel', 'ort', 'status', 'status_wort', 'angefragt_am', 'zugeordnet_ueber', 'sicher', 'text', 'kennung', 'treffer', 'guete', 'rueckfrage', 'kandidaten'].indexOf(k) >= 0), 'Kurzform trägt nur eigene Fallangaben, nichts aus der Mail');
const m2 = P7.mailFall({ betreff: 'Unterlagen Musterstr. 12', anhaenge: ['Expose_MFH.pdf'] }, FL);
ok(m2 && m2.fall.id === 'p2' && m2.ueber === 'anschrift' && m2.sicher === true, 'Straße der Anschrift im Betreff → Fall Herford, sicher');
const m3 = P7.mailFall({ betreff: 'Ihr Interesse', vorschau: 'Link: https://example.test/expose/998877', art: 'anfrage' }, FL);
ok(m3 && m3.fall.id === 'p2' && m3.ueber === 'inserat', 'Inseratslink im Text → Fall, sicher');
const m4 = P7.mailFall({ betreff: 'Objekt 4455667, Exposé anbei', art: 'expose' }, FL);
ok(m4 && m4.fall.id === 'p3' && m4.ueber === 'inserat', 'Inserats-Id im Betreff → Fall (auch vorgemerkt, noch nicht angefragt)');
const m5 = P7.mailFall({ betreff: 'Exposé zum Objekt in 33602', art: 'expose' }, FL);
ok(m5 && m5.rueckfrage === true && m5.kandidaten.length === 1 && m5.kandidaten[0].fall.id === 'p3' && /^Gehört das zu .* Übereinstimmung nur bei PLZ\. Bitte sag/.test(P7.mailFallForm(m5).text), 'Nur die PLZ passt: Rückfrage mit dem einen Kandidaten, keine Zuordnung');
const UID = 'a1b2c3d4-0000-4000-8000-000000000001';
ok(P7.kennung(UID) === 'DP-A1B2C3' && P7.kennung('p1') === null, 'Kennung aus der pipeline_id: DP-A1B2C3');
const FK = FL.concat([{ id: UID, status: 'angeschrieben', titel: 'Zweifamilienhaus mit Garten', adresse: '32423 Minden', kaufpreis: 349000, wohnflaeche: 196, ereignisse: [] }]);
const mk = P7.mailFall({ betreff: 'AW: Anfrage Exposé Zweifamilienhaus (dp-a1b2c3)', vorschau: 'gern anbei' }, FK);
ok(mk && mk.fall && mk.fall.id === UID && mk.ueber === 'kennung' && mk.sicher === true, 'Kennung im Betreff (auch klein geschrieben) → Fall sicher, vor allen anderen Merkmalen');
ok(/\(Kennung DP-A1B2C3\)$/.test(P7.mailFallForm(mk).text), 'Kurzform nennt die Kennung');
/* v7190 · Dreh 09.12.2026: der Hub hatte das Exposé schon zugeordnet (Fall Geprüft), die Liste schrieb es über Ort und Objektart einem zweiten Fall zu */
const UG = 'b2c3d4e5-0000-4000-8000-000000000002';
const FG = [{ id: UG, status: 'geprueft', titel: 'Wohnung Leipzig', adresse: '04275 Leipzig', kaufpreis: 144500, wohnflaeche: 40.79, ereignisse: [] },
  { id: 'g2', status: 'treffer', titel: 'Vermietete 2-Zimmer-Wohnung', adresse: '04275 Leipzig', kaufpreis: 180000, wohnflaeche: 60.11, ereignisse: [] }];
const mg = P7.mailFall({ betreff: 'AW: Ihre Anfrage DP-B2C3D4 Wohnung Leipzig', vorschau: 'Anbei das Exposé zur Wohnung in Leipzig', art: 'expose', anhaenge: ['Expose.pdf'] }, FG);
ok(mg && mg.fall && mg.fall.id === UG && mg.ueber === 'kennung', 'Kennung eines schon geprüften Falls: bleibt bei diesem Fall, nie über die Zahlen ein anderer');
const mg2 = P7.mailFall({ betreff: 'Exposé Wohnung Leipzig', vorschau: 'Wohnung in Leipzig, 144.500 €, 40,79 m²', art: 'expose' }, FG);
ok(!mg2 || (mg2.fall && mg2.fall.id === 'g2') || (mg2.rueckfrage && mg2.kandidaten.every((k) => k.fall.id !== UG)), 'Ohne Kennung zählen für die Zahlen nur wartende Fälle (Geprüft nicht)');
/* v7200 · Dreh 09.12.2026: Eching-Exposé (85386, 59 m², 2 Zimmer) hing am Leipziger Fall (04275, 60,11 m², 2 Zimmer) */
const FP = [{ id: 'l2', status: 'treffer', titel: 'Vermietete 2-Zimmer-Wohnung', adresse: '04275 Leipzig', kaufpreis: 180000, wohnflaeche: 60.11, daten: { anzeige: { zimmer: 2 } }, ereignisse: [] }];
const mp = P7.mailFall({ betreff: 'Exposé Eigentumswohnung Eching', vorschau: 'anbei das Exposé zur 2-Zimmer-Wohnung in Eching: 59 m², 2 Zimmer, Kaufpreis 315.000 €, 85386 Eching', art: 'expose', anhaenge: ['Expose.pdf'] }, FP);
ok(!mp || (!mp.fall && !(mp.kandidaten || []).length), 'Fremde Postleitzahl in der Mail: der Fall scheidet für die Zahlen aus, auch bei gleicher Fläche und Zimmerzahl');
const mp2 = P7.mailFall({ betreff: 'Exposé Wohnung', vorschau: 'Wohnung 60 m², 2 Zimmer, 04275 Leipzig', art: 'expose' }, FP);
ok(mp2 && mp2.fall && mp2.fall.id === 'l2', 'Gegenprobe: dieselbe Mail mit der Postleitzahl des Falls ordnet weiter zu');
/* v7210 · gemessen im Dreh 09.12.2026: EFH-Exposé ohne PLZ hing über die gmx-Absenderdomain am Leipziger ETW-Fall */
{ const l2 = { titel: 'Vermietete 2-Zimmer-Wohnung mit Balkon', adresse: 'Leipzig', kaufpreis: 180000, wohnflaeche: 60, daten: { anzeige: { objektart: 'ETW' } } };
  ok(P7.widersprichtFall(l2, { objektart: 'EFH', wohnflaeche: 141 }) === true, 'Absender-Zuordnung: EFH 141 m² widerspricht ETW 60 m²');
  ok(P7.widersprichtFall(l2, { objektart: 'ETW', wohnflaeche: 60.5, kaufpreis: 180000 }) === false, 'Gegenprobe: gleiche Wohnung widerspricht nicht');
  ok(P7.widersprichtFall(l2, {}) === false, 'Gegenprobe: ohne Eckdaten kein Widerspruch');
  ok(P7.FREEMAIL.test('gmx.net') && P7.FREEMAIL.test('googlemail.com') && !P7.FREEMAIL.test('demo-immobilien.de'), 'Freemail-Domains ordnen nie über den Absender zu, Firmendomains schon');
  ok(/AND vorgang_ref = \$2/.test(fs.readFileSync(B('services/mcp/pipeline.js'), 'utf8')), 'dieselbe Hub-Mail noch einmal eingelesen findet ihren Fall über vorgang_ref (kein doppelter Fall)');
  ok(/!FREEMAIL\.test\(domain\)/.test(fs.readFileSync(B('services/mcp/pipeline.js'), 'utf8')), 'exposeZuordnen prüft die Freemail-Domain vor der Absender-Regel'); }
const zh = P7.zahlenAus('ETW 68,5 m², 3 Zimmer, Kaufpreis 129.000 €, 32657 Lemgo, Hausgeld 290 €, Baujahr 1972');
ok(zh.preise.join() === '129000' && zh.flaechen.join() === '68.5' && zh.zimmer.join() === '3' && zh.plz.join() === '32657', 'Zahlen aus der Mail: Preis, Fläche, Zimmer, PLZ (Hausgeld und Baujahr nicht)');
const FZ = [{ id: 'z1', status: 'angeschrieben', titel: 'Eigentumswohnung', adresse: '32657 Lemgo', kaufpreis: 129000, wohnflaeche: 68, daten: { anzeige: { zimmer: 3 } } },
  { id: 'z2', status: 'angeschrieben', titel: 'Eigentumswohnung', adresse: '32657 Lemgo', kaufpreis: 189000, wohnflaeche: 90 }];
const mz = P7.mailFall({ betreff: 'Exposé', vorschau: 'Wohnung 68 m², 3 Zimmer, Kaufpreis 129.000 €, 32657 Lemgo', art: 'expose' }, FZ);
ok(mz && mz.fall && mz.fall.id === 'z1' && mz.ueber === 'zahlen' && mz.guete === 'hoch' && ['Kaufpreis', 'Wohnfläche', 'Zimmer', 'PLZ'].every((x) => mz.treffer.indexOf(x) >= 0), 'Zahlen: Preis, Fläche, Zimmer, PLZ → der richtige von zwei Fällen im selben Ort, Güte hoch');
ok(!/\d+ ?%/.test(JSON.stringify(P7.mailFallForm(mz))), 'Keine erfundene Prozent-Wahrscheinlichkeit, genannt wird, was übereinstimmt');
const AE = P7.anfrageEntwurf({ id: UID, titel: 'Zweifamilienhaus mit Garten', adresse: '32423 Minden', inserat_link: 'https://example.test/expose/1' });
ok(AE && AE.kennung === 'DP-A1B2C3' && /DP-A1B2C3/.test(AE.betreff) && /Bitte lassen|bitte lassen Sie mir das Exposé/.test(AE.text) && /Kennung DP-A1B2C3/.test(AE.text) && AE.link && /ausdrücklichen Ja/.test(AE.senden),
  'Anfrage-Entwurf: Betreff und Text mit Kennung, Link, Senden erst nach dem Ja');
ok(strichSemi([AE.text, AE.betreff, AE.absender, AE.senden]).length === 0 && portale([AE.text]).length === 0 && !/@/.test(JSON.stringify(AE)), 'Anfrage-Entwurf ohne „–“, „;“, Portalnamen und ohne Mailadresse');
ok(P7.karte({ id: UID, status: 'angeschrieben', quelle: 'manuell', daten: {}, ereignisse: [] }, null, false).kennung === 'DP-A1B2C3', 'Pipeline-Karte zeigt die Kennung');
const GJ = fs.readFileSync(B('services/mcp/grob.js'), 'utf8');
ok(/const anfrage = wahl === 'anfragen' \? P\.anfrageEntwurf\(z, \{ mail: mail, name: eigenName \}\)/.test(GJ) && /anfrage: anfrage && !angefragt/.test(GJ), 'akquise_vormerken (anfragen) liefert den Anfrage-Entwurf mit Kennung');
ok(/Kennung ' \+ ken/.test(AHTML) && /mit der Kennung/.test(AHTML), 'Ansicht: „Anfrage vorbereiten“ trägt die Kennung in den Chat');
const POOLK = []; const altQK = POOL._q;
POOL._q = async (sql, w) => { POOLK.push({ sql: sql, w: w }); return { rowCount: 0, rows: [] }; };
try { await P7.exposeZuordnen({ userId: 'u-pruefer' }, { betreff: 'AW: Exposé (DP-A1B2C3)' }, { eckdaten: {}, vorgang: null }); } catch (e) { /* nach der Kennung geht es mit anderen Abfragen weiter */ }
const kq = POOLK.find((x) => /replace\(id::text/.test(x.sql));
ok(kq && kq.w[1] === 'a1b2c3%' && /user_id = \$1/.test(kq.sql) && kq.w[0] === 'u-pruefer', 'Exposé-Zuordnung (akquise_expose) sucht zuerst die Kennung aus dem Betreff, nur im eigenen Konto');
POOL._q = altQK;
const AKJS = fs.readFileSync(B('services/mcp/akquise.js'), 'utf8');
ok(/betreff: \{ type: 'string', maxLength: 300/.test(AKJS), 'akquise_expose nimmt den Betreff der Mail an (für die Kennung)');
const MP = require(B('services/immometricaMapping.js'));
const pa = MP.parseAddr({ address_raw: '32049 Herford (Innenstadt)' }), pb = MP.parseAddr({ address_raw: '32469 Petershagen (Petershagen)' });
ok(pa.ort === 'Herford' && pa.ortsteil === 'Innenstadt' && pb.ort === 'Petershagen' && !pb.ortsteil, 'Anschrift „32049 Herford (Innenstadt)“: Ort Herford, Stadtgebiet Innenstadt (Wiederholung des Orts zählt nicht)');
ok(MP.mapToDp({ address_raw: '32049 Herford (Innenstadt)', platforms: [] })._ortsteil === 'Innenstadt', 'Mapping reicht das Stadtgebiet als _ortsteil weiter');
ok(GR.ortskernSatz({ ort: 'Herford', ortsteil: 'Innenstadt' }) === 'Lage angenommen: Stadtgebiet Innenstadt in Herford. Grobeinschätzung, genauer mit der Anschrift.'
  && GR.ortskernSatz({ ort: 'Herford', ortsteil: 'Innenstadt', strasse: 'Hansastr.' }) == null, 'Stadtgebiet aus der Anzeige: „Lage angenommen: Stadtgebiet Innenstadt in Herford“, mit Straße kein Satz');
ok(/ortskernSatz\(Object\.assign\(\{\}, qa, \{ ortsteil: an\.ortsteil \}\)\)/.test(GJ) && /ortsteil: dp\._ortsteil/.test(GJ), 'Grobeinschätzung reicht das Stadtgebiet der Anzeige bis zum Satz durch');
const POOL7 = []; const altQ = POOL._q;
POOL._q = async (sql, w) => { POOL7.push({ sql: sql, w: w }); return /FROM akquise_pipeline/.test(sql) ? { rowCount: FL.length, rows: FL } : { rowCount: 0, rows: [] }; };
const zuo = await P7.mailsZuFaellen('u-pruefer', [{ betreff: 'Ihre Anfrage: Eigentumswohnung in Lemgo', art: 'expose' }, { betreff: 'Angebot Dachrinne', anhaenge: ['Angebot.pdf'] }]);
const sq = POOL7.find((x) => /FROM akquise_pipeline/.test(x.sql));
ok(sq && /user_id = \$1/.test(sq.sql) && sq.w[0] === 'u-pruefer' && JSON.stringify(sq.w[1]) === JSON.stringify(['treffer', 'angeschrieben', 'expose_erhalten', 'geprueft']), 'Nur eigene offene Fälle, nie entschiedene (v7190: Exposé erhalten und Geprüft nur für die Kennung, die Zahlen nur wartende)');
ok(zuo.length === 2 && zuo[0] && zuo[0].pipeline_id === 'p1' && zuo[1] === undefined, 'Liste: Lemgo-Mail zugeordnet, Handwerker-Angebot nicht');
POOL._q = async () => { throw new Error('DB weg'); };
ok(Array.isArray(await P7.mailsZuFaellen('u-pruefer', [{ betreff: 'x' }])), 'Datenbankfehler: Postfach kommt trotzdem, nur ohne Zuordnung');
POOL._q = altQ;
const PF7 = require(B('services/mcp/postfach.js'));
const pe = PF7.aufbereiten({ mails: [{ nr: 1, betreff: 'Ihre Anfrage: Eigentumswohnung in Lemgo', von: '[Name 1]', art: 'expose', anhaenge: ['Expose.pdf'] }, { nr: 2, betreff: 'Rückfrage', von: '[Name 2]' }] },
  { faelle: [P7.mailFallForm(m1), undefined] });
ok(pe.mails[0].akquise_fall && pe.mails[0].akquise_fall.pipeline_id === 'p1' && !pe.mails[1].akquise_fall && pe.anzahl.zu_faellen === 1, 'Postfach: Fall an der richtigen Mail, Zählung zu_faellen');
ok(/Eine Mail gehört vermutlich zu einem angefragten Akquise-Fall: Eigentumswohnung, 3 Zimmer in Lemgo\./.test(pe.so_sagen) && strichSemi([pe.so_sagen]).length === 0, 'Postfach so_sagen nennt den Fall (' + pe.so_sagen.slice(-80) + ')');
ok(/Gehört vermutlich zu/.test(PF7.markdown(pe)), 'Postfach-Tabelle (ohne Ansicht) nennt den Fall');
ok(PF7.rohMails({ mails: [null, { a: 1 }, 'x', { b: 2 }] }).length === 2, 'rohMails zählt wie aufbereiten (nur Objekte), damit Klartext und Pseudonym-Liste gleich laufen');
const iZu = RPCJS.indexOf('mailsZuFaellen(z.user_id, postfach.rohMails(roh))'), iPs = RPCJS.indexOf("_pseudonymisieren(z, postfach.HUB_LISTE, true, roh, 'struktur')");
ok(iZu > 0 && iPs > iZu && /faelle: faelle \}\);\s*\r?\n\s*return ende\(true, postfach\.antwort\(e\)\)/.test(RPCJS), 'mcpRpc: Zuordnung auf dem Klartext vor der Pseudonymisierung, an die Liste nur der eigene Fall');
const PFH = fs.readFileSync(B('services/mcp/ui/postfach.html'), 'utf8');
ok(/badge fall/.test(PFH) && /class="fallzeile"/.test(PFH) && /Exposé an DealPilot“ wird es ausgelesen und dem Fall zugeordnet/.test(PFH), 'Ansicht Postfach: Marke „Angefragter Fall“ und Zeile in der Mail');
const QH = fs.readFileSync(B('services/mcp/ui/quickcheck.html'), 'utf8');
ok(/data-unterlagen="1">Unterlagen dazu hochladen/.test(QH) && /unterlagen_hochladen mit neu true/.test(QH) && /akquise_expose mit einlesen_vorgang/.test(QH) && /DPB\.weiter\(kurzQ, kxQ/.test(QH), 'Ansicht Quick-Check: „Unterlagen dazu hochladen“ → Hochlade-Link, dann akquise_expose (v7400: Ablauf im Modellkontext, sichtbar kurz)');
ok(/function abschluss\(e\)/.test(AHTML) && /in der Pipeline vorgemerkt/.test(AHTML) && /ordnet DealPilot es dem Fall zu/.test(AHTML), 'Ansicht Grobeinschätzung: Abschluss, wenn alle Anzeigen entschieden sind');
const neueTexte = [EHTML.match(/'Schätz diese[^\n]*/)[0], (PFH.match(/<b>Akquise<\/b>[^\n]*/) || [''])[0], (QH.match(/'Ich habe Unterlagen[^\n]*\n[^\n]*\n[^\n]*/) || [''])[0]];
ok(strichSemi(neueTexte).length === 0 && portale(neueTexte).length === 0, 'neue Kundentexte ohne „–“, „;“ und Portalnamen');
const uriVon = (datei) => (fs.readFileSync(B('services/mcp/' + datei), 'utf8').match(/const UI_URI = '([^']+)'/) || [])[1];
ok(['grob.js', 'quickcheck.js', 'eingabe.js', 'postfach.js'].every((d) => /-v7(?:1[45]0|3[12347]0a?|420|430)\.html$/.test(uriVon(d) || '')), 'geänderte Ansichten tragen den neuen Namen v7140/v7150/v7310/v7320/v7330/v7340/v7370/v7420/v7430 (Akquise, Quick-Check, Eingabe, Postfach)');

console.log('8 · v7150 Sammelanfrage, eigene Mailadresse, Anzeigen aus Tabs, Exposé aus dem Hub-Postfach');
/* 8a · Schwärzung: die EIGENE Mailadresse bleibt, jede fremde wird [E-Mail n] */
const SW8 = require(B("services/mcpSchwaerzen.js"));
const zoM = SW8.zuordnung('u-mail-pruefer', 'z1');
SW8.eigeneMailsSetzen(zoM, ['Nutzer@Example.test']);
const tM = SW8.text(zoM, 'Antwort an nutzer@example.test, Kopie an makler@example.test und nutzer@example.test.evil');
ok(/nutzer@example\.test,/.test(tM) && /\[E-Mail \d+\] und/.test(tM) && !/makler@example\.test/.test(tM), 'eigene Mailadresse bleibt im Klartext (auch bei anderer Schreibweise), die des Maklers wird [E-Mail n] (' + tM + ')');
ok(!/nutzer@example\.test\.evil/.test(tM), 'Gegenprobe: eine längere Adresse, die mit der eigenen beginnt, wird geschwärzt');
const sM = SW8.struktur(zoM, { absender_mail: 'nutzer@example.test', email: 'dritte@example.test', an: 'nutzer@example.test' }, { mieter: true, namenFelder: true });
ok(sM.absender_mail === 'nutzer@example.test' && /^\[E-Mail \d+\]$/.test(sM.email), 'Struktur: Feld absender_mail bleibt, Feld email eines Dritten wird ersetzt');
const zoN = SW8.zuordnung('u-mail-pruefer-2', 'z1');
ok(/^\[E-Mail \d+\]$/.test(SW8.struktur(zoN, { email: 'nutzer@example.test' }, {}).email), 'Gegenprobe: ohne gesetzte eigene Adresse wird auch sie geschwärzt (je Konto getrennt)');
SW8.eigeneMailsSetzen(zoN, ['kein-mail', '', null, 'x@y']);
ok(zoN.eigeneMails.size === 0, 'nur gültige Adressen zählen als eigene');
ok(/eigeneMailsSetzen\(zo, await require\('\.\/eigeneObjekte'\)\.eigeneMail\(z\.user_id\)\)/.test(RPCJS), 'mcpRpc setzt die eigene Mailadresse vor jeder Schwärzung');
const EO = require(B('services/eigeneObjekte.js'));
let eoSql = null; EO._setzeAbfrage(async (sql, w) => { eoSql = { sql: sql, w: w }; return { rows: [{ email: 'nutzer@example.test' }] }; });
const eoM = await EO.eigeneMail('u-eo');
ok(eoM[0] === 'nutzer@example.test' && /FROM users WHERE id = \$1/.test(eoSql.sql) && eoSql.w[0] === 'u-eo', 'eigeneMail liest nur die Anmeldeadresse des eigenen Kontos');
EO._setzeAbfrage(null);

/* 8b · Anfrage-Entwurf mit eigener Mailadresse */
const AEm = P7.anfrageEntwurf({ id: UID, titel: 'Zweifamilienhaus mit Garten', adresse: '32423 Minden' }, { mail: 'nutzer@example.test' });
ok(AEm.absender_mail === 'nutzer@example.test' && /absender_mail/.test(AEm.absender), 'Anfrage-Entwurf trägt die eigene Mailadresse (absender_mail)');
ok(!/@/.test(JSON.stringify(P7.anfrageEntwurf({ id: UID, titel: 'X' }))), 'Gegenprobe: ohne Mail keine Adresse im Entwurf');

/* 8c · Sammelanfrage: ein Ja für die ganze Liste */
const ANL = [];
const fakeP = Object.assign(Object.create(P7), {
  holen: async () => null,
  fallAnlegen: async (u, f) => { ANL.push(f); return { neu: true, zeile: { id: f.id || 'ohne-id', status: f.status, titel: f.titel, inserat_link: f.inserat_link, daten: {}, ereignisse: [] } }; },
  aendern: async (u, id, felder) => ({ id: id, status: felder.status || 'angeschrieben', titel: 'x', daten: {}, ereignisse: [] }),
  aufgabe: async () => null, karte: () => ({}) });
let uuidN = 0;
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => fakeP, jetzt: () => Date.parse('2026-12-09T10:00:00Z'),
  eigeneMail: async () => 'nutzer@example.test', eigenerName: async () => 'Paula Nutzerin', uuid: () => ['a1b2c3d4-0000-4000-8000-00000000000' + (++uuidN), 'b1b2c3d4-0000-4000-8000-00000000000' + (++uuidN)][uuidN % 2] });
const SAM = { anzeigen: [
  { anzeige: { titel: 'Eigentumswohnung, 3 Zimmer', link: 'https://example.test/a', kaufpreis: 129000, plz: '32657', ort: 'Lemgo' }, grob: { score: 63, stufe: 'Solide' } },
  { anzeige: { titel: 'Mehrfamilienhaus', link: 'https://example.test/b', kaufpreis: 595000, plz: '32052', ort: 'Herford' }, grob: { score: 72, stufe: 'Gut' } }] };
const WA = GR.WERKZEUGE.find((w) => w.name === 'akquise_anfragen');
ok(WA && WA.stufe === 'schreiben' && WA.parameter.properties.anzeigen.maxItems === 10, 'Werkzeug akquise_anfragen: schreibend, höchstens 10 Anzeigen');
const BE = require(B('services/mcp/bestaetigung.js'));
GR.registrieren([]);
const vs = await BE.VORSCHAU.akquise_anfragen(ctx, Object.assign({}, SAM, { _ids: ['c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002'] }), WA);
const vE = vs.ergebnis || {};
ok(vE.vorschau === true && vE.anfragen.length === 2 && vE.anfragen.every((x) => /^DP-[0-9A-F]{6}$/.test(x.kennung) && x.text.indexOf(x.kennung) >= 0 && x.link), 'Vorschau zeigt beide Texte mit eigener Kennung und Link');
ok(/Ein Ja gilt für alle 2/.test(vE.bestaetigungsfrage) && /deiner Mailadresse/.test(vE.bestaetigungsfrage), 'Frage: ein Ja gilt für alle 2, mit deiner Mailadresse');
ok(!('_ids' in vE) && Array.isArray(vs.ausfuehren._ids) && vs.ausfuehren._ids.length === 2 && vs.ausfuehren._sammel === true, 'ids der neuen Fälle nur in der gespeicherten Ausführung, nicht im Ergebnis an Claude');
ok(vs.ausfuehren._ids.every((id) => !/^c0000000/.test(id)), 'Gegenprobe: vom Client mitgeschickte ids werden verworfen');
ok(vE.anfragen.map((x) => x.kennung).join() === vs.ausfuehren._ids.map((id) => P7.kennung(id)).join(), 'Kennungen der Vorschau = Kennungen der späteren Fälle');
ANL.length = 0;
const ctxK = Object.assign({}, ctx, { _kanal: 'mcp:z-pruefer' });
const ex = await WA.fn(ctxK, Object.assign({}, vs.ausfuehren, { bestaetigt: true }));
ok(ex.ok === true && ex.anzahl === 2 && ANL.length === 2 && ANL.map((f) => f.id).join() === vs.ausfuehren._ids.join(), 'nach dem einen Ja: beide Fälle mit genau den ids der Vorschau angelegt');
ok(ANL.every((f) => f.status === 'treffer' && f.daten && f.daten.anfrage && f.daten.anfrage.freigegeben_am && !f.daten.anfrage.gesendet_am) && ex.anfragen.every((x) => x.text && x.kennung),
  'v7170 · nach dem Ja stehen beide NICHT auf Angefragt (Treffer, Anfrage freigegeben), Texte und Kennungen kommen zum Senden zurück');
ok(ex.absender_mail === 'nutzer@example.test' && ex.absender_name === 'Paula Nutzerin' && /nicht raten/.test(ex.hinweis) && /gesendet_melden NICHT/.test(ex.hinweis) && /erst nach dem Senden/.test(ex.hinweis),
  'Ergebnis: eigene Mailadresse und eigener Name, gesendet_melden erst nach dem Senden, bei Fehlschlag nicht');
const gm = ex.anfragen.map((x) => x.gesendet_melden);
ok(gm.every((m) => m && m.name === 'akquise_vormerken' && m.arguments.angefragt === true && m.arguments.gesendet === true && m.arguments.bestaetigt === true && /^dpb/.test(m.arguments.bestaetigung))
  && gm.map((m) => m.arguments.pipeline_id).join() === vs.ausfuehren._ids.join(), 'je Fall gesendet_melden: akquise_vormerken mit angefragt, gesendet und Einmal-Token, an genau diesen Fall gebunden');
const ohneB = (x) => { const o = Object.assign({}, x); delete o.bestaetigt; delete o.bestaetigung; return o; };
ok(BE.einloesen({ userId: ctx.userId, kanal: 'mcp:z-pruefer', name: 'akquise_vormerken', args: ohneB(gm[0].arguments), token: gm[0].arguments.bestaetigung }).ok === true,
  'Token aus gesendet_melden löst genau diesen Aufruf ein (keine zweite Rückfrage nötig)');
ok(BE.einloesen({ userId: ctx.userId, kanal: 'mcp:z-pruefer', name: 'akquise_vormerken', args: ohneB(gm[0].arguments), token: gm[0].arguments.bestaetigung }).ok === false,
  'Gegenprobe: der Token gilt nur einmal');
ok(BE.einloesen({ userId: ctx.userId, kanal: 'mcp:z-pruefer', name: 'akquise_vormerken', args: Object.assign(ohneB(gm[1].arguments), { pipeline_id: gm[0].arguments.pipeline_id }), token: gm[1].arguments.bestaetigung }).ok === false,
  'Gegenprobe: der Token des zweiten Falls meldet nicht den ersten');
const exOhneK = await WA.fn(ctx, Object.assign({}, vs.ausfuehren, { bestaetigt: true }));
ok(exOhneK.anfragen.every((x) => !x.gesendet_melden), 'Gegenprobe: ohne Kanal kein Token (nie ein ungebundener)');
ANL.length = 0;
const fremdIds = await WA.fn(ctx, Object.assign({}, SAM, { bestaetigt: true, _ids: ['c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002'] }));
ok(ANL.every((f) => !/^c0000000/.test(f.id)), 'Gegenprobe: ids ohne die gespeicherte Ausführung (_sammel) zählen nicht');
const elf = await WA.fn(ctx, { anzeigen: Array.from({ length: 11 }, () => SAM.anzeigen[0]) });
ok(elf.ok === false && /Höchstens 10/.test(elf.hinweis), 'Gegenprobe: 11 Anzeigen werden abgewiesen');
ok(strichSemi([vE.bestaetigungsfrage, ex.hinweis].concat(vE.anfragen.map((x) => x.text))).length === 0 && portale([vE.bestaetigungsfrage, ex.hinweis]).length === 0, 'Texte der Sammelanfrage ohne „–“, „;“ und Portalnamen');
/* fallAnlegen nimmt eine id nur als UUID v4 */
const SQLF = []; const altQF = POOL._q;
POOL._q = async (sql, w) => { SQLF.push({ sql: sql, w: w }); return { rowCount: 1, rows: [{ id: w[w.length - 1] }] }; };
await P7.fallAnlegen('u1', { titel: 'A', id: 'a1b2c3d4-0000-4000-8000-000000000009' });
await P7.fallAnlegen('u1', { titel: 'B', id: "x'; DROP TABLE" });
POOL._q = altQF;
ok(/^INSERT INTO akquise_pipeline \(id, user_id/.test(SQLF[0].sql) && SQLF[0].w[17] === 'a1b2c3d4-0000-4000-8000-000000000009', 'fallAnlegen setzt eine vorgegebene UUID als id');
ok(/^INSERT INTO akquise_pipeline \(user_id/.test(SQLF[1].sql) && SQLF[1].w.length === 17, 'Gegenprobe: keine UUID → keine vorgegebene id');
const AHT = fs.readFileSync(B('services/mcp/ui/akquise.html'), 'utf8');
ok(/Mehrere gemeinsam anfragen/.test(AHT) && /akquise_anfragen/.test(AHT) && /ein Ja gilt für alle/.test(AHT), 'Ansicht: Knopf „Mehrere gemeinsam anfragen“ bittet um akquise_anfragen');
GR._setzeDeps({ profil: async () => PROFIL, bwkProfil: async () => null, mieteAnnehmen: () => false, pipeline: () => PIPE, jetzt: () => Date.parse('2026-12-08T10:00:00Z') });

/* 8d · Anzeigen aus offenen Tabs bzw. eingefügtem Text */
const AT = GR.ausText('Schöne Eigentumswohnung, 3 Zimmer\nKaufpreis: 129.000 €\nWohnfläche ca. 68,5 m²\nBaujahr 1972\nHausgeld 290 €\n32657 Lemgo (Brake)\nKaltmiete 485 € monatlich\nProvision 3,57 % inkl. MwSt.\nTel. 0171 2345678');
ok(AT.kaufpreis === 129000 && AT.wohnflaeche === 68.5 && AT.zimmer === 3 && AT.baujahr === 1972 && AT.hausgeld_monat === 290 && AT.nettokaltmiete_monat === 485 && AT.makler_prozent === 3.57
  && AT.plz === '32657' && /^Lemgo/.test(AT.ort) && AT.objektart === 'ETW', 'Anzeigentext: beschriftete Werte gelesen (' + JSON.stringify(AT) + ')');
const AT2 = GR.ausText('Mehrfamilienhaus mit 6 Wohnungen, Mieteinnahmen p.a. 32.160 €, provisionsfrei, Grundstück 780 m²');
ok(AT2.nettokaltmiete_monat === 2680 && AT2.einheiten === 6 && AT2.makler_prozent === 0 && AT2.grundstueck_m2 === 780 && AT2.objektart === 'MFH', 'Jahresmiete durch 12, provisionsfrei = 0 %, Wohnungen, Grundstück');
ok(Object.keys(GR.ausText('Tolle Wohnung 129.000 68 3 1972')).length === 0, 'Gegenprobe: unbeschriftete Zahlen werden nicht geraten');
ok(GR.mitText({ kaufpreis: 120000, text: 'Kaufpreis 129.000 €, 3 Zimmer' }).roh.kaufpreis === 120000, 'Gegenprobe: eine übergebene Angabe schlägt den Text');
const gTab = await GR.WERKZEUGE.find((w) => w.name === 'akquise_grobeinschaetzung').fn(ctx, { angaben: FIN, angebote: [
  { link: 'https://example.test/c', herkunft: 'text', text: 'Eigentumswohnung\nKaufpreis 129.000 €\nWohnfläche 68 m²\nBaujahr 1972\nKaltmiete 485 €\n32657 Lemgo (Brake)\nIhr Ansprechpartner Max Beispiel, Tel. 0171 2345678' },
  { titel: 'Haus aus Tab', herkunft: 'tab', kaufpreis: 289000, wohnflaeche: 140, plz: '32105', ort: 'Bad Salzuflen', objektart: 'EFH', baujahr: 1985 }] });
const kT = (gTab.karten || [])[0] || {}, kT2 = (gTab.karten || [])[1] || {};
ok(kT.gerechnet === true && kT.kaufpreis_eur === 129000 && kT.gelesen === 'aus eingefügtem Anzeigentext' && (kT.aus_text || []).length >= 5, 'eingefügter Text: gerechnet, gekennzeichnet, ' + (kT.aus_text || []).length + ' Angaben übernommen');
ok(/Stadtgebiet Brake in Lemgo/.test(kT.ortskern || ''), 'Stadtgebiet aus dem Text: „Lage angenommen: Stadtgebiet Brake in Lemgo“');
ok(kT2.gelesen === 'aus Anzeige gelesen', 'Anzeige aus einem Tab: „aus Anzeige gelesen“');
ok(!/Max Beispiel|0171/.test(JSON.stringify(gTab)), 'der Anzeigentext (mit Namen und Telefon) kommt nicht zurück und wird nicht gespeichert');
ok(!('text' in ((kT.vormerken && kT.vormerken.anfragen.arguments.anzeige) || {})), 'vormerken trägt den Text nicht weiter');
const DESC = GR.WERKZEUGE.find((w) => w.name === 'akquise_grobeinschaetzung').beschreibung;
ok(/offenen Tabs/.test(DESC) && /Chrome-Erweiterung/.test(DESC) && /Anzeigentext einzufügen/.test(DESC) && /keine Portalnamen/.test(DESC) && portale([DESC]).length === 0, 'Werkzeugbeschreibung: Tabs mit Chrome-Erweiterung, sonst Text einfügen, keine Portalnamen');

/* 8e · Exposé aus dem Hub-Postfach: Zahlen-Zuordnung, Rückfrage statt neuem Fall, Merkmal */
const AP = require(B('services/akquisePostfach.js'));
const altModus = process.env.AKQUISE_POSTFACH_MODUS;
delete process.env.AKQUISE_POSTFACH_MODUS;
AP._setze({ linien: async () => ({ linien: ['makler'] }) });
ok(AP.modus() === 'investor' && await AP.frei('u') === false, 'Vorgabe seit v7170 (Marcel 09.12.): nur mit Hub-Linie Investor, ohne Linie keine Zuordnung');
process.env.AKQUISE_POSTFACH_MODUS = 'quatsch';
ok(AP.modus() === 'investor', 'unbekannter Modus fällt auf die Vorgabe investor');
process.env.AKQUISE_POSTFACH_MODUS = 'immer';
ok(await AP.frei('u') === true, 'Modus immer: jedes Konto mit Hub');
process.env.AKQUISE_POSTFACH_MODUS = 'investor';
AP._setze({ linien: async () => ({ linien: ['makler'] }) });
ok(await AP.frei('u') === false, 'Modus investor: ohne Linie Investor keine Zuordnung');
AP._setze({ linien: async () => ({ linien: ['makler', 'investor'] }) });
ok(await AP.frei('u') === true, 'Modus investor: mit Linie Investor');
process.env.AKQUISE_POSTFACH_MODUS = 'merkmal';
AP._setze({ plan: async () => ({ plan_features: {} }) });
ok(await AP.frei('u') === false, 'Modus merkmal: ohne Plan-Merkmal akquise_postfach keine Zuordnung');
AP._setze({ plan: async () => { throw new Error('kaputt'); } });
ok(await AP.frei('u') === false, 'Gegenprobe: Plan nicht lesbar = nicht frei');
process.env.AKQUISE_POSTFACH_MODUS = 'aus';
ok(await AP.frei('u') === false, 'Modus aus');
if (altModus === undefined) delete process.env.AKQUISE_POSTFACH_MODUS; else process.env.AKQUISE_POSTFACH_MODUS = altModus;
ok(/if \(await require\('\.\/akquisePostfach'\)\.frei\(z\.user_id\)\) faelle = /.test(RPCJS), 'Postfach-Marke nur, wenn das Konto die Zuordnung hat');
const WART = [{ id: 'aaaaaaaa-0000-4000-8000-000000000001', status: 'angeschrieben', titel: 'Eigentumswohnung', adresse: '32657 Lemgo', kaufpreis: 129000, wohnflaeche: 68, daten: { anzeige: { zimmer: 3 } }, ereignisse: [] },
  { id: 'bbbbbbbb-0000-4000-8000-000000000002', status: 'angeschrieben', titel: 'Eigentumswohnung', adresse: '32657 Lemgo', kaufpreis: 189000, wohnflaeche: 90, daten: {}, ereignisse: [] }];
const lauf = async (eck, args, frei) => {
  const Q = []; const alt = POOL._q;
  P7._setzeDeps({ postfachFrei: async () => frei !== false, appLink: () => null, hub: () => ({}) });
  POOL._q = async (sql, w) => { Q.push(sql); if (/status = ANY\(\$2\)/.test(sql)) return { rowCount: WART.length, rows: WART };
    if (/^SELECT \* FROM akquise_pipeline WHERE id = \$1|WHERE user_id = \$1 AND id = \$2/.test(sql)) return { rowCount: 1, rows: [WART.find((x) => x.id === w[1] || x.id === w[0]) || WART[0]] };
    if (/^UPDATE/.test(sql)) return { rowCount: 1, rows: [WART[0]] };
    if (/^INSERT INTO akquise_pipeline/.test(sql)) return { rowCount: 1, rows: [{ id: 'cccccccc-0000-4000-8000-000000000003', status: 'expose_erhalten', titel: 'Exposé', daten: {}, ereignisse: [] }] };
    return { rowCount: 0, rows: [] }; };
  let z = null; try { z = await P7.exposeZuordnen({ userId: 'u-pruefer', kanal: 'hub' }, args, { vorgang: 'eeeeeeee-0000-4000-8000-000000000001', eckdaten: eck, quickcheck: {} }); } catch (e) { z = { fehler: String(e.message) }; }
  POOL._q = alt; P7._setzeDeps(null);
  return { z: z, Q: Q };
};
const L1 = await lauf({ kaufpreis_eur: 129000, wohnflaeche_m2: 68, zimmer: 3, plz: '32657', ort: 'Lemgo', objektart: 'ETW' }, { betreff: 'Exposé Wohnung' });
ok(L1.z && L1.z.zugeordnet_ueber === 'zahlen' && L1.z.pipeline_id === WART[0].id && !L1.Q.some((s) => /^INSERT/.test(s)), 'Exposé mit Preis, Fläche, Zimmer, PLZ: dem richtigen angefragten Fall zugeordnet, kein neuer Fall (' + JSON.stringify(L1.z && (L1.z.zugeordnet_ueber || L1.z.fehler)) + ')');
const L2 = await lauf({ plz: '32657', ort: 'Lemgo', objektart: 'ETW' }, { betreff: 'Exposé Wohnung' });
ok(L2.z && L2.z.pipeline_id === null && L2.z.zuordnung_unklar && L2.z.zuordnung_unklar.kandidaten.length === 2 && !L2.Q.some((s) => /^INSERT/.test(s)), 'nur Ort und Art: Rückfrage mit beiden Kandidaten, KEIN neuer Fall');
ok(L2.z && L2.z.naechste_aufrufe.length === 3 && L2.z.naechste_aufrufe.every((x) => x.name === 'akquise_expose' && x.arguments.einlesen_vorgang) && L2.z.naechste_aufrufe[2].arguments.neuer_fall === true
  && /^Exposé zuordnen/.test(L2.z.aufgabe_vorschlag.titel), 'Rückfrage: je Kandidat ein Aufruf, dazu „neuer Fall“, Aufgabe „Exposé zuordnen“ für den Hub');
ok(strichSemi([L2.z.so_sagen, L2.z.zuordnung_unklar.text]).length === 0, 'Rückfrage-Text ohne „–“ und „;“');
const L5 = await lauf({ plz: '32657', ort: 'Lemgo', objektart: 'ETW', zimmer: 3 }, { betreff: 'Exposé Wohnung' });
ok(L5.z && L5.z.pipeline_id === null && L5.z.zuordnung_unklar && L5.z.zuordnung_unklar.kandidaten.length === 1 && L5.z.zuordnung_unklar.kandidaten[0].pipeline_id === WART[0].id,
  'vorne, aber nur Güte mittel (ohne Preis und Fläche): Rückfrage mit dem einen Kandidaten statt Zuordnung');
const L3 = await lauf({ plz: '32657', ort: 'Lemgo', objektart: 'ETW' }, { betreff: 'Exposé Wohnung', neuer_fall: true });
ok(L3.z && L3.z.zugeordnet_ueber === 'neu' && !L3.z.zuordnung_unklar && L3.Q.some((s) => /^INSERT/.test(s)), 'neuer_fall true: keine Rückfrage, neuer Fall');
const L4 = await lauf({ kaufpreis_eur: 129000, wohnflaeche_m2: 68, zimmer: 3, plz: '32657', ort: 'Lemgo', objektart: 'ETW' }, { betreff: 'Exposé Wohnung' }, false);
ok(L4.z && L4.z.zugeordnet_ueber === 'neu' && !L4.Q.some((s) => /status = ANY\(\$2\)/.test(s)), 'Gegenprobe: ohne Zuordnung im Paket (Merkmal) keine Zahlen-Zuordnung, Verhalten wie vor v7150');
const STJ = fs.readFileSync(B('services/mcp/steuerung.js'), 'utf8');
ok(/if \(z\.zuordnung_unklar\) \{ erg\.zuordnung_unklar = z\.zuordnung_unklar/.test(STJ), 'akquise_expose zeigt die Rückfrage oben im Ergebnis');
const AKJ7 = fs.readFileSync(B('services/mcp/akquise.js'), 'utf8');
ok(/neuer_fall: \{ type: 'boolean'/.test(AKJ7), 'akquise_expose nimmt neuer_fall an');
const VERTRAG = fs.readFileSync(path.join(WURZEL, 'Dateien/Makler-Hub/Hub-nach-DealPilot.md'), 'utf8');
ok(/### 9f\. Exposé aus dem Postfach/.test(VERTRAG) && /zuordnung_unklar/.test(VERTRAG) && /AKQUISE_POSTFACH_MODUS/.test(VERTRAG), 'Hub-Vertrag beschreibt Betreff, Rückfrage und Modus (Abschnitt 9f)');

console.log('9 · v7170 Postfach nur Investor, eigener Name, Angefragt erst nach dem Senden, Exposé-Quick-Check mit Annahmen');
/* 9a · eigener Name bleibt, fremde Namen werden geschwärzt */
const zoNa = SW8.zuordnung('u-name-pruefer', 'z1');
SW8.eigeneNamenSetzen(zoNa, ['Paula Nutzerin']);
const tNa = SW8.text(zoNa, 'Viele Grüße\nPaula Nutzerin\n\nHallo Max Makler, danke.');
ok(/Paula Nutzerin/.test(tNa) && !/Max Makler/.test(tNa) && /\[Name \d+\]/.test(tNa), 'eigener Name bleibt im Klartext, der des Maklers wird [Name n] (' + tNa.replace(/\n/g, ' ') + ')');
const sNa = SW8.struktur(zoNa, { absender_name: 'Paula Nutzerin', ansprechpartner: 'Max Makler' }, { mieter: true, namenFelder: true });
ok(sNa.absender_name === 'Paula Nutzerin' && /^\[Name \d+\]$/.test(sNa.ansprechpartner), 'Struktur: eigener Name bleibt, Ansprechpartner wird ersetzt');
const zoNa2 = SW8.zuordnung('u-name-pruefer-2', 'z1');
ok(/^\[Name \d+\]$/.test(SW8.struktur(zoNa2, { absender_name: 'Paula Nutzerin' }, { namenFelder: true }).absender_name), 'Gegenprobe: ohne gesetzten eigenen Namen wird auch er geschwärzt (je Konto getrennt)');
SW8.eigeneNamenSetzen(zoNa2, ['Paula', 'a@b.de', '', null]);
ok(zoNa2.eigeneNamen.size === 0, 'Gegenprobe: ein Vorname allein oder eine Mailadresse zählt nicht als eigener Name');
ok(/eigeneNamenSetzen\(zo, \[await require\('\.\/eigeneObjekte'\)\.eigenerName\(z\.user_id\)\]\)/.test(RPCJS), 'mcpRpc setzt den eigenen Namen vor jeder Schwärzung');
const AEn = P7.anfrageEntwurf({ id: UID, titel: 'Zweifamilienhaus mit Garten', adresse: '32423 Minden' }, { mail: 'nutzer@example.test', name: 'Paula Nutzerin' });
ok(AEn.absender_name === 'Paula Nutzerin' && /Grüße\nPaula Nutzerin$/.test(AEn.text) && /absender_name/.test(AEn.absender), 'Anfrage-Entwurf: eigener Name unter dem Gruß und als absender_name');
ok(!/Paula/.test(JSON.stringify(P7.anfrageEntwurf({ id: UID, titel: 'X' }))), 'Gegenprobe: ohne Name kein Name im Entwurf');
let eoN = null;
EO._setzeAbfrage(async (sql, w) => { eoN = { sql: sql, w: w }; return { rows: [{ name: 'Paula Nutzerin' }] }; });
ok(await EO.eigenerName('u-eo-n') === 'Paula Nutzerin' && /SELECT name FROM users WHERE id = \$1/.test(eoN.sql) && eoN.w[0] === 'u-eo-n', 'eigenerName liest nur den Namen des eigenen Kontos');
EO._setzeAbfrage(async () => ({ rows: [{ name: 'info@example.test' }] }));
ok(await EO.eigenerName('u-eo-n2') === null, 'Gegenprobe: eine Mailadresse im Namensfeld ist kein Name');
EO._setzeAbfrage(null);
/* 9b · Angefragt erst nach dem Senden */
const KA = P7.karte({ id: UID, status: 'treffer', quelle: 'manuell', daten: { anfrage: { freigegeben_am: '2026-12-09T10:00:00Z' } }, ereignisse: [] }, null, false);
ok(KA.anfrage_offen === true && /noch nicht gesendet/.test(KA.naechster_schritt) && KA.status_wort === 'Treffer', 'Karte: Anfrage freigegeben, noch nicht gesendet, Status Treffer');
const KB = P7.karte({ id: UID, status: 'angeschrieben', quelle: 'manuell', daten: { anfrage: { freigegeben_am: '2026-12-09T10:00:00Z', gesendet_am: '2026-12-09T10:05:00Z' } }, ereignisse: [] }, null, false);
ok(!KB.anfrage_offen && KB.status_wort === 'Angefragt', 'Gegenprobe: nach dem Senden Angefragt, kein offener Hinweis');
const AEND = [];
const fakeP2 = Object.assign(Object.create(P7), {
  holen: async (u, id) => ({ id: id, status: 'treffer', titel: 'ETW Lemgo', inserat_link: 'https://example.test/a', daten: { anfrage: { freigegeben_am: '2026-12-09T10:00:00Z' } }, ereignisse: [] }),
  aendern: async (u, id, felder) => { AEND.push(felder); return { id: id, status: felder.status || 'treffer', titel: 'ETW Lemgo', daten: {}, ereignisse: [] }; },
  aufgabe: async () => null });
GR._setzeDeps({ pipeline: () => fakeP2, eigeneMail: async () => null, eigenerName: async () => null, jetzt: () => Date.parse('2026-12-09T10:05:00Z') });
const WV = GR.WERKZEUGE.find((w) => w.name === 'akquise_vormerken');
const gv = await WV.fn(ctx, { wahl: 'anfragen', pipeline_id: 'a1b2c3d4-0000-4000-8000-000000000001', angefragt: true, gesendet: true, bestaetigt: true });
ok(gv.ok && AEND[0].status === 'angeschrieben' && AEND[0].daten.anfrage.gesendet_am && AEND[0].daten.anfrage.freigegeben_am && AEND[0].daten.anfrage.gemeldet === 'nach_senden',
  'gesendet melden: Status Angefragt, Zeitpunkt gesendet, Freigabe bleibt erhalten');
ok(WV.parameter.properties.gesendet && WV.parameter.properties.gesendet.type === 'boolean' && !WV.parameter.properties.freigegeben, 'Schema: gesendet ist ein Parameter, freigegeben nur intern');
GR._setzeDeps(null);
/* 9c · Exposé-Quick-Check rechnet mit gekennzeichneten Annahmen wie Grobeinschätzung und Gegenprüfung */
GR._setzeDeps({ bewirtschaftung: () => ({ hg_monat: 210, hg_text: 'Hausgeld 210 € im Monat angenommen (Standard je m²)', nul_pct: 35, nul_text: 'Vorgabe' }) });
const qa1 = { wohnflaeche: 70, objektart: 'ETW' }, an1 = [];
ok(GR.bewirtschaftungAnnehmen(qa1, null, an1) === true && qa1.hausgeld_monat === 210 && qa1.nicht_umlagefaehig_prozent === 35 && an1.length === 2, 'fehlendes Hausgeld und Anteil: Annahme wie die App, beide gekennzeichnet');
const qa2 = { wohnflaeche: 70, objektart: 'ETW', hausgeld_monat: 300, nicht_umlagefaehig_prozent: 40 }, an2 = [];
ok(GR.bewirtschaftungAnnehmen(qa2, null, an2) === false && qa2.hausgeld_monat === 300 && an2.length === 0, 'Gegenprobe: Hausgeld laut Exposé bzw. eigene Angabe geht vor, keine Annahme');
GR._setzeDeps(null);
const AKS = fs.readFileSync(B('services/mcp/akquise.js'), 'utf8');
ok(/G\.bewirtschaftungAnnehmen\(qa, await G\.bwkProfilVon\(ctx\.userId\), bwAnnahmen\)/.test(AKS) && AKS.indexOf('G.bewirtschaftungAnnehmen') < AKS.indexOf('let fehlt = QCM.pflichtPruefen(qa)')
  && /if \(gerechnet && bwAnnahmen\.length\) qc\.annahmen = bwAnnahmen\.concat\(Array\.isArray\(qc\.annahmen\) \? qc\.annahmen : \[\]\)/.test(AKS) && /hausgeld_geschaetzt: hausgeldGeschaetzt/.test(AKS), 'akquise_expose: Annahme vor der Pflichtprüfung, an der Karte unter annahmen, Kennzeichen hausgeld_geschaetzt');
ok(/hgGeschaetzt = bewirtschaftungAnnehmen\(qa, kontext\.bwk, annahmen\)/.test(GJ), 'Grobeinschätzung nutzt dieselbe Stelle');

console.log('Gegenproben');
const zweiL = P7.mailFall({ betreff: 'Ihre Anfrage: Eigentumswohnung in Lemgo', art: 'expose' }, FL.concat([{ id: 'p4', status: 'angeschrieben', titel: 'Eigentumswohnung mit Garten', adresse: '32657 Lemgo', ereignisse: [] }]));
ok(zweiL && zweiL.rueckfrage === true && zweiL.kandidaten.length === 2 && !zweiL.fall, 'Gegenprobe: zwei gleich gute Fälle in Lemgo → Rückfrage mit beiden statt Raten');
ok(P7.mailFall({ betreff: 'Immobilien-Newsletter: Neues aus Lemgo', art: 'newsletter' }, FL) === null, 'Gegenprobe: Newsletter wird nie einem Fall zugeordnet');
ok(P7.mailFall({ betreff: 'Exposé Lemgoer Straße 4', art: 'expose' }, FL.slice(0, 1)) === null, 'Gegenprobe: „Lemgoer“ ist nicht der Ort Lemgo');
ok(P7.mailFall({ betreff: 'Angebot Dachrinne', anhaenge: ['Angebot.pdf'] }, FL) === null, 'Gegenprobe: Mail ohne Bezug bleibt ohne Fall');
const zweiP = P7.mailFall({ betreff: 'Exposé 33602 und 32052', art: 'expose' }, [{ id: 'a', adresse: '33602 Bielefeld' }, { id: 'b', adresse: '33602 Bielefeld' }]);
ok(zweiP && zweiP.rueckfrage === true && !zweiP.fall, 'Gegenprobe: dieselbe PLZ bei zwei Fällen → Rückfrage, keine Zuordnung');
ok(P7.mailFall({ betreff: 'Kaufpreis 129.000 €', art: 'expose' }, [{ id: 'a', adresse: '32657 Lemgo', kaufpreis: 150000 }]) === null, 'Gegenprobe: Preis 14 % daneben zählt nicht');
ok(P7.mailFall({ betreff: 'Ihre Anfrage DP-FFFFFF', art: 'anfrage' }, FL) === null || P7.mailFall({ betreff: 'Ihre Anfrage DP-FFFFFF', art: 'anfrage' }, FL).ueber !== 'kennung', 'Gegenprobe: fremde Kennung ordnet nichts zu');
ok(strichSemi(['Score fällt – bitte prüfen']).length === 1 && strichSemi(['Kaufpreis; Miete']).length === 1 && strichSemi(['Score 62, Solide.']).length === 0, 'Detektor „–“/„;“ schlägt an und schweigt bei sauberem Text');
ok(portale(['Anzeige auf ImmoScout24']).length === 1 && portale(['Anzeige bei Kleinanzeigen']).length === 1 && portale(['Anzeige A']).length === 0, 'Detektor Portalname schlägt an');
ok(hatSchluessel({ karten: [{ offerte: null }] }, 'offerte'), 'Detektor Offerte findet auch eine leere Offerte');

console.log('\n' + (fehler ? 'ROT: ' + fehler + ' von ' + n : 'Alle ' + n + ' Punkte grün'));
process.exit(fehler ? 1 : 0);
