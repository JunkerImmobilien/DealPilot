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
ok(/\(20\) Akquise/.test(RPCJS) && /Chrome-Erweiterung/.test(RPCJS) && /ausdrückliches Ja/.test(RPCJS), 'Server-Anleitung Regel (20): Chrome-Erweiterung nur mit ausdrücklichem Ja je Anfrage');
ok(/akquise_anzeigen_pruefen/.test(PRJS) && /Chrome-Erweiterung/.test(PRJS), 'geführter Ablauf akquise_anzeigen_pruefen (auch ChatGPT)');
const regel20 = (RPCJS.match(/\(20\) Akquise[\s\S]*?Offerte\.'/) || [''])[0];
ok(regel20 && !PORTAL.test(regel20) && !/[–—]/.test(regel20), 'Regel (20) ohne Portalnamen und ohne „–“');
const PH = fs.readFileSync(B('services/mcp/ui/pipeline.html'), 'utf8');
ok(/repeat\(auto-fit,minmax\(190px,1fr\)\)/.test(PH) && !/overflow-x:\s*auto/.test(PH), 'Pipeline bricht um statt waagrecht zu rollen');

console.log('Gegenproben');
ok(strichSemi(['Score fällt – bitte prüfen']).length === 1 && strichSemi(['Kaufpreis; Miete']).length === 1 && strichSemi(['Score 62, Solide.']).length === 0, 'Detektor „–“/„;“ schlägt an und schweigt bei sauberem Text');
ok(portale(['Anzeige auf ImmoScout24']).length === 1 && portale(['Anzeige bei Kleinanzeigen']).length === 1 && portale(['Anzeige A']).length === 0, 'Detektor Portalname schlägt an');
ok(hatSchluessel({ karten: [{ offerte: null }] }, 'offerte'), 'Detektor Offerte findet auch eine leere Offerte');

console.log('\n' + (fehler ? 'ROT: ' + fehler + ' von ' + n : 'Alle ' + n + ' Punkte grün'));
process.exit(fehler ? 1 : 0);
