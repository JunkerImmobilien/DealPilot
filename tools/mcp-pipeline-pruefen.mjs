#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-pipeline-pruefen.mjs — v6150 · Akquise-Pipeline, Einstellung Marktpreisindikation, Datei öffnen, Herkunft
   (services/mcp/pipeline.js, services/mcp/steuerung.js), ohne Datenbank (Speicher-Tabelle im Prüfer) mit ECHTEM Tor.
   A  Werkzeuge: registriert, Stufen, Schemas, Vorschau-Einträge, Ansicht und Ressource, Hülle um quickcheck_auswertung
   B  Board: Spalten je Status, Karte (Preisänderung, Rendite, nächster Schritt, Knöpfe), Text-Rückfall
   C  Statuswechsel: erst Rückfrage mit Einmal-Token (nichts gespeichert), mit Token genau einmal, Verlauf, anlegen ohne Objekt abgewiesen,
      fremder Fall nicht gefunden, unveränderter Status liest nur
   D  Aufgaben: Hub verknüpft → aufgabe_anlegen mit ref = pipeline_id (Hub 0.40.0), Hub-Fehler → DealPilot, ohne Hub → DealPilot;
      Mail-Entwurf nur mit Empfänger
   E  Exposé → Fall: pipeline_id, Inserats-Link im Text, Anschrift, PLZ und Preis, sonst neuer Fall; geprueft nur mit Quick-Check;
      Hub-Kanal ohne eigene Aufgabe (Vorschlag); pipeline_id OBEN in der Antwort
   F  Einstellung: Kosten-Text (1 Marktpreisindikation, Einzelpreis, Rest, kein Überbuchen, Freigabe nie), Rückfrage mit Token, gespeichert
      am Konto, bewahren() gegen einen alten Tab, Hinweis mit naechster_aufruf bei aus, Quick-Check-Hülle kostet nur bei '1'
   G  Datei öffnen: Link zu=datei mit konto, kein Inhalt, fremde Datei nicht gefunden; Aus Unterlagen übernommen
   H  Kundentext ohne „–“ und „;“, keine Portalnamen
   Aufruf: node tools/mcp-pipeline-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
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
const W = require(B('services/mcpWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const P = require(B('services/mcp/pipeline.js'));
const S = require(B('services/mcp/steuerung.js'));
const V = require(B('services/mcp/visuell.js'));
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* ── Speicher-Tabelle akquise_pipeline (nur die Anweisungen aus pipeline.js) ── */
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const OBJ = '33333333-3333-4333-8333-333333333333';
let ZEILEN = [], nr = 0, SQL = [];
function neueId() { nr++; return 'aaaaaaaa-0000-4000-8000-' + String(nr).padStart(12, '0'); }
function offen(z) { return ['treffer', 'angeschrieben', 'expose_erhalten'].indexOf(z.status) >= 0; }
const DB = async (sql, w) => {
  w = w || []; SQL.push(sql);
  const mein = (z) => z.user_id === w[0];
  if (/^SELECT \* FROM akquise_pipeline WHERE id = \$1 AND user_id = \$2/.test(sql)) { const z = ZEILEN.filter((x) => x.id === w[0] && x.user_id === w[1]); return { rows: z, rowCount: z.length }; }
  if (/^UPDATE akquise_pipeline SET/.test(sql)) {
    const z = ZEILEN.find((x) => x.id === w[0] && x.user_id === w[1]); if (!z) return { rows: [], rowCount: 0 };
    const teile = sql.slice(sql.indexOf('SET ') + 4, sql.indexOf(' WHERE id = $1')).split(/, (?=[a-z_]+ = )/);
    teile.forEach((t) => {
      const m = /^([a-z_]+) = (.*)$/.exec(t); if (!m) return;
      const sp = m[1], ausdr = m[2], idx = (/\$(\d+)/.exec(ausdr) || [])[1];
      if (sp === 'updated_at') { z.updated_at = new Date().toISOString(); return; }
      if (sp === 'daten') { z.daten = Object.assign({}, z.daten, JSON.parse(w[idx - 1])); return; }
      if (sp === 'ereignisse') { z.ereignisse = z.ereignisse.concat(JSON.parse(w[idx - 1])).slice(-60); return; }
      z[sp] = w[idx - 1];
    });
    return { rows: [Object.assign({}, z)], rowCount: 1 };
  }
  if (/^SELECT \* FROM akquise_pipeline WHERE user_id = \$1 AND immometrica_id = \$2/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && x.immometrica_id === w[1]); return { rows: z, rowCount: z.length }; }
  if (/^INSERT INTO akquise_pipeline/.test(sql)) {
    if (w[10] && ZEILEN.some((x) => x.user_id === w[0] && x.immometrica_id === w[10])) return { rows: [], rowCount: 0 };
    const z = { id: neueId(), user_id: w[0], status: w[1], entscheidung: null, quelle: w[2], titel: w[3], adresse: w[4], adresse_schluessel: w[5], kaufpreis: w[6], kaufpreis_vorher: null,
      kaltmiete_monat: w[7], wohnflaeche: w[8], bruttorendite: w[9], score: null, stufe: null, urteil: null, immometrica_id: w[10], suche_id: w[11], inserat_link: w[12],
      expose_vorgang: w[13], vorgang_ref: w[14], objekt_id: null, hub_aufgabe_id: null, hub_entwurf_id: null, ereignisse: JSON.parse(w[15]), daten: JSON.parse(w[16]),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    ZEILEN.push(z); return { rows: [Object.assign({}, z)], rowCount: 1 };
  }
  if (/^SELECT \* FROM akquise_pipeline WHERE user_id = \$1 AND expose_vorgang = \$2/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && x.expose_vorgang === w[1]); return { rows: z.slice(0, 1), rowCount: Math.min(1, z.length) }; }
  if (/AND \(immometrica_id IS NOT NULL OR inserat_link IS NOT NULL\)/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && offen(x) && (x.immometrica_id || x.inserat_link)); return { rows: z, rowCount: z.length }; }
  if (/AND adresse_schluessel = \$2/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && offen(x) && x.adresse_schluessel === w[1]); return { rows: z.slice(0, 1), rowCount: Math.min(1, z.length) }; }
  if (/daten->>'absender_domain' = \$2/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && offen(x) && x.daten && x.daten.absender_domain === w[1]); return { rows: z.slice(0, 2), rowCount: Math.min(2, z.length) }; }
  if (/adresse LIKE '%' \|\| \$2/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && offen(x) && String(x.adresse || '').indexOf(w[1]) >= 0); return { rows: z, rowCount: z.length }; }
  if (/^SELECT \* FROM akquise_pipeline WHERE user_id = \$1/.test(sql)) {
    let z = ZEILEN.filter(mein);
    if (/status = \$2/.test(sql)) z = z.filter((x) => x.status === w[1]);
    z = z.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    return { rows: z, rowCount: z.length };
  }
  if (/^SELECT id FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) { const t = w[0] === OBJ && w[1] === U1; return { rows: t ? [{ id: OBJ }] : [], rowCount: t ? 1 : 0 }; }
  if (/status <> 'entschieden' LIMIT 1/.test(sql)) { const k = /expose_vorgang/.test(sql) ? 'expose_vorgang' : 'immometrica_id'; const z = ZEILEN.filter((x) => mein(x) && x[k] === w[1] && x.status !== 'entschieden'); return { rows: z.slice(0, 1), rowCount: Math.min(1, z.length) }; }
  if (/immometrica_id = ANY/.test(sql)) { const z = ZEILEN.filter((x) => mein(x) && w[1].indexOf(x.immometrica_id) >= 0); return { rows: z, rowCount: z.length }; }
  if (/GROUP BY status/.test(sql)) { const o = {}; ZEILEN.filter((x) => mein(x) && x.status !== 'entschieden').forEach((x) => { o[x.status] = (o[x.status] || 0) + 1; }); return { rows: Object.keys(o).map((k) => ({ status: k, n: o[k] })), rowCount: 1 }; }
  return { rows: [], rowCount: 0 };
};
let HUB = { bereit: false, tools: [], aufrufe: [], antwort: null };
const hubAtrappe = { bereit: () => HUB.bereit, stand: async () => ({ stand: HUB.bereit ? 'ok' : 'aus', tools: HUB.tools.map((t) => ({ name: t })) }),
  aufrufen: async (uid, name, args) => { HUB.aufrufe.push({ uid, name, args }); return HUB.antwort ? HUB.antwort(name, args) : { fehler: 'aus' }; } };
P._setzeDeps({ query: DB, hub: () => hubAtrappe, appLink: (ctx, w) => 'https://app.staging.dealpilot.immo/?' + new URLSearchParams(Object.assign({}, w, { konto: 'abc123abc123' })).toString() });
function leeren() { ZEILEN = []; SQL = []; HUB = { bereit: false, tools: [], aufrufe: [], antwort: null }; BE._leeren(); }
const ZUG = (u, kanal) => ({ user_id: u || U1, zugang_id: 1, kanal: kanal || 'mcp', zustand: {} });
async function ruf(name, args, u, kanal) { const r = await W.aufrufen(ZUG(u, kanal), name, args || {}, 'https://app.staging.dealpilot.immo'); return r.ergebnis || {}; }
const ohneStrich = (t) => !/[–;]/.test(String(t || ''));

(async () => {
  /* ── A ── */
  console.log('A  Werkzeuge');
  const L = W.liste(), nm = L.map((t) => t.name);
  ['akquise_pipeline', 'akquise_status_setzen', 'akquise_verwerfen', 'akquise_fall_anlegen', 'einstellung_mpi_automatik', 'ablage_datei_oeffnen', 'immometrica_regeln', 'immometrica_regel_setzen']
    .forEach((x) => ok(nm.indexOf(x) >= 0, x + ' in tools/list'));
  const st = (x) => (W.finde(x) || {}).stufe;
  ok(st('akquise_pipeline') === 'lesen' && st('ablage_datei_oeffnen') === 'lesen' && st('immometrica_regeln') === 'lesen', 'lesend: akquise_pipeline, ablage_datei_oeffnen, immometrica_regeln');
  ok(['akquise_status_setzen', 'akquise_verwerfen', 'akquise_fall_anlegen', 'einstellung_mpi_automatik', 'immometrica_regel_setzen'].every((x) => st(x) === 'schreiben' && BE.VORSCHAU[x] === 'fn'),
    'schreibend mit Vorschau fn (Einmal-Token): Status, Verwerfen, Fall, Einstellung, Wächter-Regel');
  ok(['akquise_status_setzen', 'einstellung_mpi_automatik'].every((x) => { const s = W._schema(W.finde(x)); return s.properties.bestaetigung && s.properties.bestaetigt; }), 'Schema der schreibenden mit bestaetigt und bestaetigung');
  const lp = V.listeErgaenzen(L).find((t) => t.name === 'akquise_pipeline');
  ok(lp && lp._meta && lp._meta.ui && lp._meta.ui.resourceUri === P.UI_URI && lp.outputSchema, 'Ansicht ' + P.UI_URI + ' mit outputSchema');
  const res = V.ressourceLesen(P.UI_URI, 'https://app.staging.dealpilot.immo');
  ok(res && res.contents[0].text.indexOf('Akquise-Pipeline') >= 0 && !/<script[^>]+src=|https?:\/\/(?!www\.w3)/.test(res.contents[0].text.replace(/xmlns="[^"]+"/g, '')), 'Ressource liefert die Ansicht, ohne externe Skripte und Adressen');
  ok(V.RESSOURCEN.some((r) => r.uri === P.UI_URI), 'Ressource in resources/list');
  ok(W.finde('quickcheck_auswertung').fn._v6150 === true, 'Hülle um quickcheck_auswertung (MPI nur mit Einstellung)');
  ok(lies('backend/migrations/144_akquise_pipeline.sql').indexOf("CHECK (status IN ('treffer', 'angeschrieben', 'expose_erhalten', 'geprueft', 'entschieden'))") >= 0, 'Migration 144: Status-Prüfung');
  const AKS = W._schema(W.finde('akquise_expose'));
  ok(AKS.properties.pipeline_id && AKS.properties.absender, 'akquise_expose nimmt pipeline_id und absender an');

  /* ── B ── */
  console.log('B  Board');
  leeren();
  const f1 = (await P.fallAnlegen(U1, { quelle: 'immometrica', titel: 'ETW Musterweg', adresse: 'Musterweg 3, 12345 Beispielstadt', kaufpreis: 150000, kaltmiete_monat: 600, immometrica_id: '501', suche_id: 's1',
    inserat_link: 'https://portal.beispiel.test/expose/501', ereignis: { art: 'ziel_erreicht', text: 'Ziel erreicht' } })).zeile;
  await P.aendern(U1, f1.id, { kaufpreis: 140000, kaufpreis_vorher: 150000 }, P._ereignis('preis_gesenkt', 'Preis gesenkt'));
  await P.fallAnlegen(U1, { quelle: 'manuell', status: 'angeschrieben', titel: 'MFH Testallee', kaufpreis: 480000 });
  await P.fallAnlegen(U2, { quelle: 'manuell', titel: 'fremd' });
  const doppel = await P.fallAnlegen(U1, { quelle: 'immometrica', titel: 'nochmal', immometrica_id: '501' });
  ok(doppel.neu === false && ZEILEN.filter((z) => z.immometrica_id === '501').length === 1, 'gleiches Angebot: kein zweiter Fall');
  const b = await ruf('akquise_pipeline', {});
  ok(b.ok && b.art === 'pipeline' && b.spalten.length === 5 && b.spalten.map((s) => s.status).join() === P.STATUS.join(), 'fünf Spalten in Reihenfolge');
  ok(b.anzahl === 2 && b.offen === 2, 'nur eigene Fälle (2), fremder nicht');
  const k = b.spalten[0].faelle[0];
  ok(k && k.kaufpreis_eur === 140000 && k.kaufpreis_vorher_eur === 150000 && k.preis_aenderung_pct === -6.67 && k.bruttorendite_pct === 4.8, 'Karte: Preis, vorher, Änderung −6,67 %, Bruttorendite 4,8');
  ok(k.naechster_schritt && /anfragen/.test(k.naechster_schritt) && k.knoepfe.some((x) => x.link) && k.knoepfe.some((x) => x.name === 'akquise_status_setzen' && x.arguments.status === 'angeschrieben'), 'nächster Schritt anfragen, Knöpfe Inserat und Angefragt (v7120, intern angeschrieben)');
  const md = V.antwort('akquise_pipeline', b, {}).content[0].text;
  ok(/Akquise-Pipeline/.test(md) && /Treffer \(1\)/.test(md) && /Angefragt \(1\)/.test(md), 'Text-Rückfall mit Spalten (v7120: Angefragt)');
  const d1 = await ruf('akquise_pipeline', { pipeline_id: f1.id });
  ok(d1.ansicht === 'fall' && d1.fall.ereignisse.length === 2, 'Fall im Detail mit Verlauf (2 Ereignisse)');
  const d2 = await ruf('akquise_pipeline', { pipeline_id: f1.id }, U2);
  ok(d2.ok === false, 'fremder Fall: nicht gefunden');

  /* ── C ── */
  console.log('C  Statuswechsel mit Einmal-Token');
  const c1 = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'angeschrieben' });
  ok(c1.bestaetigung_noetig && c1.naechster_aufruf && ZEILEN.find((z) => z.id === f1.id).status === 'treffer', 'erst Rückfrage (' + String(c1.frage).slice(0, 80) + '), nichts gespeichert');
  const c1b = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'angeschrieben', bestaetigt: true });
  ok(c1b.nicht_ausgefuehrt && ZEILEN.find((z) => z.id === f1.id).status === 'treffer', 'bestaetigt ohne Token: nichts gespeichert');
  const c2 = await ruf(c1.naechster_aufruf.name, c1.naechster_aufruf.arguments);
  const z1 = ZEILEN.find((z) => z.id === f1.id);
  ok(c2.ok && z1.status === 'angeschrieben' && z1.ereignisse.some((e) => /Treffer → Angefragt/.test(e.text)), 'mit Token: Angefragt (intern angeschrieben), im Verlauf');
  const c3 = await ruf(c1.naechster_aufruf.name, c1.naechster_aufruf.arguments);
  ok(c3.nicht_ausgefuehrt || c3.unveraendert, 'Token gilt nur einmal');
  const c4 = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'angeschrieben' });
  ok(c4.ok === true && c4.unveraendert && !c4.naechster_aufruf, 'gleicher Status: nur lesen, kein Token');
  const c5 = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'entschieden', entscheidung: 'anlegen' });
  ok(c5.nicht_ausgefuehrt && !c5.naechster_aufruf && /immometrica_uebernehmen/.test(JSON.stringify(c5)), 'anlegen ohne Objekt: abgewiesen, Hinweis auf immometrica_uebernehmen');
  const c6 = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'entschieden', entscheidung: 'anlegen', objekt_id: OBJ }, U1);
  const c6b = c6.naechster_aufruf ? await ruf(c6.naechster_aufruf.name, c6.naechster_aufruf.arguments) : {};
  ok(c6b.ok && ZEILEN.find((z) => z.id === f1.id).objekt_id === OBJ && ZEILEN.find((z) => z.id === f1.id).entscheidung === 'anlegen', 'anlegen mit eigenem Objekt: entschieden, verknüpft');
  const c7 = await ruf('akquise_status_setzen', { pipeline_id: f1.id, status: 'angeschrieben' }, U2);
  ok(c7.nicht_ausgefuehrt && !c7.naechster_aufruf, 'fremder Fall: kein Token');
  const f2 = ZEILEN.find((z) => z.titel === 'MFH Testallee');
  const v1 = await ruf('akquise_verwerfen', { pipeline_id: f2.id, grund: 'Preis zu hoch' });
  const v2 = await ruf(v1.naechster_aufruf.name, v1.naechster_aufruf.arguments);
  ok(v2.ok && f2.status === 'entschieden' && f2.entscheidung === 'verwerfen' && f2.daten.verworfen_grund === 'Preis zu hoch', 'verwerfen: Rückfrage, dann entschieden mit Grund');
  const h1 = await ruf('akquise_status_setzen', { pipeline_id: f2.id, status: 'geprueft' }, U1, 'hub');
  const h2 = await ruf(h1.naechster_aufruf.name, h1.naechster_aufruf.arguments, U1, 'hub');
  ok(h2.ok && f2.status === 'geprueft' && f2.entscheidung === null, 'Hub-Kanal (abgehakte Aufgabe): Rückfrage und naechster_aufruf, wieder geöffnet');
  const h4 = await ruf('akquise_status_setzen', { pipeline_id: f2.id, status: 'angeschrieben' }, U1, 'hub');
  const h3 = await ruf(h4.naechster_aufruf.name, h4.naechster_aufruf.arguments, U1, 'mcp');
  ok(h3.nicht_ausgefuehrt && f2.status === 'geprueft', 'Token aus dem Hub-Kanal gilt nicht in Claude');

  /* ── D ── */
  console.log('D  Aufgaben');
  leeren();
  const g1 = (await P.fallAnlegen(U1, { quelle: 'manuell', titel: 'Fall D' })).zeile;
  const a0 = await P.aufgabe(U1, g1, { titel: 'Anbieter anschreiben: Fall D', link: 'https://portal.beispiel.test/x' });
  ok(a0.ort === 'dealpilot' && !HUB.aufrufe.length && ZEILEN[0].daten.aufgabe.titel === 'Anbieter anschreiben: Fall D', 'ohne Hub: Aufgabe in DealPilot, kein Hub-Aufruf');
  HUB.bereit = true; HUB.tools = ['aufgabe_anlegen', 'mail_entwerfen'];
  HUB.antwort = (name, args) => (name === 'aufgabe_anlegen' ? { content: [{ type: 'text', text: 'ok' }], structuredContent: { aufgabe: { id: 'A-77', titel: args.titel, ref: args.ref } } }
    : { content: [{ type: 'text', text: 'ok' }], structuredContent: { entwurf: { id: 'E-5' } } });
  const a1 = await P.aufgabe(U1, g1, { titel: 'Wie weiter mit Fall D?', notiz: 'Score 50', link: 'https://app.staging.dealpilot.immo/?zu=1' });
  const auf = HUB.aufrufe[0];
  ok(a1.ort === 'hub' && a1.id === 'A-77' && auf.name === 'aufgabe_anlegen' && auf.args.ref === g1.id && auf.args.titel && auf.args.notiz && auf.args.link, 'Hub: aufgabe_anlegen { titel, notiz, link, ref = pipeline_id }');
  ok(ZEILEN[0].hub_aufgabe_id === 'A-77', 'Aufgaben-Id am Fall');
  HUB.antwort = () => ({ fehler: 'Der Hub antwortet gerade nicht' });
  const a2 = await P.aufgabe(U1, g1, { titel: 'Test' });
  ok(a2.ort === 'dealpilot' && a2.fehler, 'Hub-Fehler: Aufgabe bleibt in DealPilot, Fehler genannt');
  HUB.antwort = (name) => ({ content: [], structuredContent: name === 'mail_entwerfen' ? { entwurf: { id: 'E-5' } } : {} });
  const m0 = await P.mailEntwurf(U1, g1, { betreff: 'x', text: 'y' });
  const m1 = await P.mailEntwurf(U1, g1, { an: 'makler@beispiel.test', betreff: 'Kaufpreisangebot', text: 'Sehr geehrte Damen und Herren' });
  ok(m0 === null && m1 && m1.angelegt && ZEILEN[0].hub_entwurf_id === 'E-5', 'Mail-Entwurf nur mit Empfänger, Id am Fall');
  /* v6150b · Hub 0.43.0 */
  const me = HUB.aufrufe.filter((x) => x.name === 'mail_entwerfen').pop();
  ok(me && me.args.ref === g1.id && me.args.an === 'makler@beispiel.test', 'v6150b: mail_entwerfen mit ref = pipeline_id');
  HUB.antwort = (name, args) => ({ content: [], structuredContent: { aufgabe: { id: 'A-78', ref: args.ref } } });
  HUB.aufrufe = [];
  const a3 = await P.aufgabe(U1, g1, { titel: 'Anbieter anschreiben: Fall D', link: 'https://portal.beispiel.test/x', status_bei_erledigt: 'angeschrieben' });
  ok(a3.ort === 'hub' && HUB.aufrufe[0].args.status_bei_erledigt === 'angeschrieben' && HUB.aufrufe[0].args.ref === g1.id && !('entscheidung_bei_erledigt' in HUB.aufrufe[0].args), 'v6150b: „Anbieter anschreiben“ im Hub mit status_bei_erledigt angeschrieben');
  HUB.aufrufe = [];
  await P.aufgabe(U1, g1, { titel: 'Wie weiter mit Fall D?' });
  ok(!('status_bei_erledigt' in HUB.aufrufe[0].args) && !('entscheidung_bei_erledigt' in HUB.aufrufe[0].args), 'v6150b: ohne Angabe kein status_bei_erledigt (Feld weggelassen)');
  HUB.aufrufe = [];
  await P.aufgabe(U1, g1, { titel: 'x', status_bei_erledigt: 'entschieden', entscheidung_bei_erledigt: 'anlegen' });
  ok(!('status_bei_erledigt' in HUB.aufrufe[0].args), 'v6150b: entschieden/anlegen nie beim Abhaken (braucht ein Objekt)');
  HUB.aufrufe = [];
  const fm = await ruf('akquise_fall_anlegen', { titel: 'Fall M', link: 'https://portal.beispiel.test/m' });
  await ruf(fm.naechster_aufruf.name, fm.naechster_aufruf.arguments);
  const am = HUB.aufrufe.find((x) => x.name === 'aufgabe_anlegen');
  ok(am && /^Anbieter anschreiben: /.test(am.args.titel) && am.args.status_bei_erledigt === 'angeschrieben', 'v6150b: akquise_fall_anlegen legt „Anbieter anschreiben“ mit status_bei_erledigt angeschrieben an');
  HUB.bereit = false; HUB.tools = []; HUB.aufrufe = [];

  /* ── E ── */
  console.log('E  Exposé zum Fall');
  leeren();
  const t1 = (await P.fallAnlegen(U1, { quelle: 'immometrica', status: 'angeschrieben', titel: 'Vermietete 2-Zimmer-Wohnung', adresse: '12345 Beispielstadt', kaufpreis: 150000,
    immometrica_id: '501', suche_id: 's1', inserat_link: 'https://portal.beispiel.test/expose/501' })).zeile;
  const t2 = (await P.fallAnlegen(U1, { quelle: 'immometrica', status: 'treffer', titel: 'MFH', adresse: 'Testallee 5, 12345 Beispielstadt', adresse_schluessel: P.adressSchluessel('Testallee', '5', '12345'),
    kaufpreis: 480000, immometrica_id: '502', suche_id: 's1' })).zeile;
  const erg = (adr, kp, gerechnet, vorgang) => ({ ok: true, vorgang: vorgang, eckdaten: { adresse: adr, kaufpreis_eur: kp, nettokaltmiete_monat_eur: 600, wohnflaeche_m2: 60 },
    quickcheck: gerechnet ? { gerechnet: true, score: 50, stufe: 'SOLIDE', bruttorendite_pct: 4.9 } : { gerechnet: false },
    gesamturteil: gerechnet ? { urteil: 'Kauf möglich. Verhandeln nötig', saetze: ['Score 50, Solide: Kauf möglich. Verhandeln nötig.'] } : null,
    offerte: gerechnet ? { preis: 140000, betreff: 'Kaufpreisangebot' } : null, fehlende_angaben: gerechnet ? [] : [{ feld: 'nicht_umlagefaehig_prozent', wort: 'nicht umlagefähiger Anteil' }],
    datei: { datei_id: '44444444-4444-4444-8444-444444444444' }, link: 'https://app.staging.dealpilot.immo/?zu=1' });
  const VG = (i) => '55555555-5555-4555-8555-' + String(i).padStart(12, '0');
  const ctx = { userId: U1, kanal: 'mcp' };
  const e1 = await P.exposeZuordnen(ctx, { text: 'Exposé zum Inserat https://portal.beispiel.test/expose/501 im Anhang' }, erg('Musterweg 3, 12345 Beispielstadt', 150000, true, VG(1)));
  const Z = (id) => ZEILEN.find((z) => z.id === id);
  ok(e1.pipeline_id === t1.id && e1.zugeordnet_ueber === 'inserat' && Z(t1.id).status === 'geprueft' && Z(t1.id).expose_vorgang === VG(1) && Z(t1.id).score === 50, 'Inserats-Link im Text: Fall zugeordnet, geprueft (Quick-Check gerechnet), Score am Fall');
  ok(e1.aufgabe && e1.aufgabe.ort === 'dealpilot' && /^Wie weiter mit /.test(e1.aufgabe_vorschlag.titel) && /Offerte/.test(e1.aufgabe_vorschlag.notiz) && e1.aufgabe_vorschlag.ref === t1.id, 'Aufgabe „Wie weiter mit …?“ mit Gesamturteil, Offerte, ref');
  const e2 = await P.exposeZuordnen(ctx, {}, erg('Testallee 5, 12345 Beispielstadt', 470000, false, VG(2)));
  ok(e2.pipeline_id === t2.id && e2.zugeordnet_ueber === 'anschrift' && Z(t2.id).status === 'expose_erhalten' && Z(t2.id).kaufpreis_vorher === 480000, 'Anschrift: zugeordnet, ohne Quick-Check expose_erhalten, Preis vorher gemerkt');
  ok(/^Exposé prüfen: Angaben ergänzen/.test(e2.aufgabe_vorschlag.titel) && /nicht umlagefähiger Anteil/.test(e2.aufgabe_vorschlag.notiz), 'fehlende Angaben: Aufgabe „Angaben ergänzen“');
  const t3 = (await P.fallAnlegen(U1, { quelle: 'immometrica', status: 'angeschrieben', titel: 'ETW', adresse: '54321 Anderstadt', kaufpreis: 200000, immometrica_id: '503' })).zeile;
  const e3 = await P.exposeZuordnen(ctx, {}, erg('Ringstraße 9, 54321 Anderstadt', 201000, true, VG(3)));
  ok(e3.pipeline_id === t3.id && e3.zugeordnet_ueber === 'plz_und_preis', 'PLZ und Preis (±3 %): zugeordnet');
  const e4 = await P.exposeZuordnen(ctx, {}, erg('Neuweg 1, 99999 Irgendwo', 99000, true, VG(4)));
  ok(e4.neu && e4.zugeordnet_ueber === 'neu' && ZEILEN.find((z) => z.id === e4.pipeline_id).quelle === 'expose', 'kein offener Fall: neuer Fall (Quelle Exposé)');
  const e5 = await P.exposeZuordnen(ctx, { pipeline_id: t2.id }, erg('Testallee 5, 12345 Beispielstadt', 470000, true, VG(5)));
  ok(e5.pipeline_id === t2.id && e5.zugeordnet_ueber === 'pipeline_id' && Z(t2.id).status === 'geprueft', 'pipeline_id aus dem Aufruf gewinnt')
  const e6 = await P.exposeZuordnen({ userId: U1, kanal: 'hub' }, {}, erg('Neuweg 2, 88888 Dort', 120000, true, VG(6)));
  ok(e6.aufgabe.vom_hub && e6.aufgabe_vorschlag.ref === e6.pipeline_id, 'Hub-Kanal: keine eigene Aufgabe, Vorschlag mit ref für die Hub-Aufgabe');
  const e7 = await P.exposeZuordnen(ctx, {}, erg('Neuweg 1, 99999 Irgendwo', 99000, true, VG(4)));
  ok(e7.pipeline_id === e4.pipeline_id && e7.zugeordnet_ueber === 'vorgang', 'dasselbe Exposé noch einmal: derselbe Fall');
  const nb = await S.nachbereiten({ userId: U1, kanal: 'mcp', basis: 'https://x' }, 'akquise_expose', { text: 'x' }, Object.assign(erg('Neuweg 3, 77777 Hier', 100000, true, VG(7)), { marktpreisindikation: { status: 'abgerufen' } }));
  ok(Object.keys(nb)[0] === 'pipeline_id' && nb.pipeline && nb.pipeline.pipeline_id === nb.pipeline_id, 'akquise_expose: pipeline_id OBEN in der Antwort (Hub 0.40.0)');
  /* v6150b · status_bei_erledigt bewusst weggelassen bei „Wie weiter“ und „Angaben ergänzen“, Offerte mit ref */
  ok(!('status_bei_erledigt' in e1.aufgabe_vorschlag) && !('entscheidung_bei_erledigt' in e1.aufgabe_vorschlag) && !('status_bei_erledigt' in e2.aufgabe_vorschlag) && !('status_bei_erledigt' in e6.aufgabe_vorschlag),
    'v6150b: „Wie weiter mit …?“ und „Angaben ergänzen“ ohne status_bei_erledigt/entscheidung_bei_erledigt');
  const mailErg = Object.assign(erg('Neuweg 4, 66666 Da', 100000, true, VG(8)), { naechste_aufrufe: [{ zweck: 'Offerte', name: 'mail_entwurf', seite: 'hub', arguments: { betreff: 'Kaufpreisangebot', text: 'Sehr geehrte Damen und Herren', preis: 90000 } }] });
  const nm1 = await S.nachbereiten({ userId: U1, kanal: 'hub' }, 'akquise_expose', { text: 'x', absender: 'Anbieter@Beispiel.test' }, mailErg);
  const mz = nm1.naechste_aufrufe.find((x) => x.name === 'mail_entwurf');
  ok(mz.arguments.ref === nm1.pipeline_id && mz.arguments.an === 'anbieter@beispiel.test' && mz.werkzeug_im_hub === 'mail_entwerfen', 'v6150b: Offerte für mail_entwerfen mit ref = pipeline_id und an = Absender (klein)');
  const nm2 = await S.nachbereiten({ userId: U1, kanal: 'hub' }, 'akquise_expose', { text: 'x', absender: 'beispiel.test' },
    Object.assign(erg('Neuweg 5, 55555 Dort', 100000, true, VG(9)), { naechste_aufrufe: [{ name: 'mail_entwurf', arguments: { betreff: 'b', text: 't' } }] }));
  ok(nm2.naechste_aufrufe[0].arguments.ref === nm2.pipeline_id && !('an' in nm2.naechste_aufrufe[0].arguments), 'v6150b: nur Domain als absender: ref ja, kein an');
  /* v6150b · miete_annahme im Hub-Kanal ≤ 300 Zeichen JSON (Hub-nach-DealPilot.md 9a) */
  const MA = { angenommen: true, quelle: 'mietmodell', eur_qm: 6.5, eur_monat: 423, wohnflaeche: 65, stand: '2026-12-04',
    hinweis: 'Kaltmiete stand nicht im Exposé. Angenommen: 6,50 €/m² aus dem DealPilot-Mietmodell, also 423 € im Monat.',
    herkunft: 'DealPilot-Mietmodell, abgeglichen an 7 Mietspiegeln aus dem Kreis, Mitte der Spanne', text: 'Miete angenommen: 6,50 Euro je Quadratmeter (DealPilot-Mietmodell, Näherung der ortsüblichen Vergleichsmiete), 423 Euro im Monat. Im Exposé steht keine Kaltmiete.', kennzeichen: 'angenommen, Quelle: DealPilot-Mietmodell, Näherung der ortsüblichen Vergleichsmiete' };
  const mh = await S.nachbereiten({ userId: U1, kanal: 'hub' }, 'quickcheck_auswertung', {}, { ok: true, miete_annahme: Object.assign({}, MA) });
  ok(Object.keys(mh.miete_annahme).join() === 'angenommen,quelle,eur_qm,eur_monat,stand,hinweis' && JSON.stringify(mh.miete_annahme).length <= 300 && mh.miete_annahme.hinweis === MA.hinweis,
    'v6150b: Hub-Kanal miete_annahme { angenommen, quelle, eur_qm, eur_monat, stand, hinweis }, ' + JSON.stringify(mh.miete_annahme).length + ' Zeichen');
  const mc = await S.nachbereiten({ userId: U1, kanal: 'mcp' }, 'quickcheck_auswertung', {}, { ok: true, miete_annahme: Object.assign({}, MA) });
  ok(mc.miete_annahme.herkunft && mc.miete_annahme.text, 'v6150b: Claude behält das volle Objekt');
  const lang = require(path.join(WURZEL, 'backend/src/services/mcp/mietannahme.js')).kompakt(Object.assign({}, MA, { hinweis: MA.hinweis + ' ' + 'Sehr lange Erläuterung. '.repeat(20) }));
  ok(JSON.stringify(lang).length <= 300 && /^Kaltmiete stand nicht im Exposé\./.test(lang.hinweis), 'v6150b: zu langer hinweis wird an der Satzgrenze gekürzt (' + JSON.stringify(lang).length + ' Zeichen)');
  const ohne = require(path.join(WURZEL, 'backend/src/services/mcp/mietannahme.js')).kompakt({ angenommen: false, quelle: null, eingeschaltet: true, hinweis: 'Kaltmiete stand nicht im Exposé. Für die Anschrift liegt weder eine Marktpreisindikation noch eine Vergleichsmiete vor, deshalb keine Annahme.' });
  ok(ohne.angenommen === false && ohne.eingeschaltet === true && JSON.stringify(ohne).length <= 300, 'v6150b: ohne Annahme knapp mit eingeschaltet');
  const an = await S.nachbereiten({ userId: U1 }, 'akquise_anlegen', { vorgang: VG(7) }, { ok: true, objekt_id: OBJ });
  ok(an.pipeline_id === nb.pipeline_id && ZEILEN.find((z) => z.id === nb.pipeline_id).status === 'entschieden' && ZEILEN.find((z) => z.id === nb.pipeline_id).entscheidung === 'anlegen', 'akquise_anlegen: Fall entschieden (anlegen) mit Objekt');
  const tr = await S.nachbereiten({ userId: U1 }, 'immometrica_treffer', {}, { ok: true, treffer: [{ angebot_id: '502' }, { angebot_id: '999' }] });
  ok(tr.treffer[0].in_akquise && tr.treffer[0].in_akquise.pipeline_id === t2.id && !tr.treffer[1].in_akquise, 'immometrica_treffer: Angebote in der Pipeline markiert');

  /* ── F ── */
  console.log('F  Einstellung Marktpreisindikation');
  let BLOB = null; const SETZ = [];
  const SQ = async (sql, w) => {
    if (/FROM user_settings/.test(sql)) return BLOB ? { rows: [{ wert: BLOB }], rowCount: 1 } : { rows: [], rowCount: 0 };
    if (/INSERT INTO user_settings/.test(sql)) { BLOB = JSON.parse(w[1]); SETZ.push(BLOB); return { rowCount: 1, rows: [] }; }
    return DB(sql, w);
  };
  let REST = 37, REGEL = 'frage';
  S._setzeDeps({ query: SQ, rest: async () => REST, regel: async () => REGEL, appLink: (c, w) => 'https://app.staging.dealpilot.immo/?' + new URLSearchParams(Object.assign({}, w, { konto: 'abc123abc123' })) });
  const k1 = await S.kosten(U1, 'akquise');
  ok(/1 Marktpreisindikation aus deinem Kontingent/.test(k1.text) && /0,90 Euro/.test(k1.text) && /noch 37 Marktpreisindikationen/.test(k1.text) && /Überbuchen geht nicht/.test(k1.text) && k1.ueberbuchen === false,
    'Kosten-Text: 1 je Abruf, Einzelpreis 0,90 Euro, Rest 37, kein Überbuchen');
  REGEL = 'nie'; const k2 = await S.kosten(U1, 'quickcheck'); REGEL = 'frage';
  ok(/„nie“/.test(k2.text), 'Freigabe „nie“ wird genannt');
  ok(ohneStrich(k1.text) && ohneStrich(k2.text), 'Kosten-Text ohne „–“ und „;“');
  const i1 = await ruf('einstellung_mpi_automatik', { bereich: 'akquise', an: true });
  ok(i1.bestaetigung_noetig && i1.naechster_aufruf && /0,90 Euro/.test(i1.frage) && /noch 37/.test(i1.frage) && !SETZ.length, 'Rückfrage nennt Kosten und Rest, nichts gespeichert');
  const i2 = await ruf(i1.naechster_aufruf.name, i1.naechster_aufruf.arguments);
  ok(i2.ok && BLOB && BLOB.keys.dp_akquise_mpi_auto === '1' && BLOB.mcp_gesetzt.dp_akquise_mpi_auto.wert === '1', 'mit Token: am Konto gesetzt (keys.dp_akquise_mpi_auto = 1, vermerkt mcp_gesetzt)');
  ok(BLOB.flow_angelegt, 'neuer Blob mit Marke flow_angelegt (Browser führt zusammen statt zu ersetzen)');
  const i3 = await ruf('einstellung_mpi_automatik', { bereich: 'akquise', an: true });
  ok(i3.ok && i3.unveraendert && !i3.naechster_aufruf, 'schon an: nur lesen');
  const alt = { keys: { dp_akquise_mpi_auto: '1', dp_x: 'a' }, mcp_gesetzt: { dp_akquise_mpi_auto: { wert: '1', am: 'x' } } };
  const bw1 = S.bewahren({ keys: { dp_x: 'b' } }, alt), bw2 = S.bewahren({ keys: { dp_x: 'b', dp_akquise_mpi_auto: '0' } }, alt);
  ok(bw1.keys.dp_akquise_mpi_auto === '1' && bw1.keys.dp_x === 'b' && bw2.keys.dp_akquise_mpi_auto === '0', 'bewahren: alter Tab ohne Schlüssel behält den Wert, der Haken im Browser gewinnt');
  ok(lies('backend/src/routes/userSettings.js').indexOf("require('../services/mcp/steuerung').bewahren(wert, alt.rows[0].wert)") >= 0, 'PUT browser_vorgaben ruft bewahren()');
  BLOB = { keys: {} };
  const hq = await S.nachbereiten({ userId: U1 }, 'quickcheck_auswertung', { kaufpreis: 1 }, { ok: true, art: 'quickcheck' });
  ok(hq.einstellung_mpi && hq.einstellung_mpi.naechster_aufruf.name === 'einstellung_mpi_automatik' && hq.einstellung_mpi.naechster_aufruf.arguments.bereich === 'quickcheck'
    && /Soll ich die Einstellung/.test(hq.einstellung_mpi.frage), 'Quick-Check bei aus: Frage mit Kosten und naechster_aufruf einstellung_mpi_automatik');
  BLOB = { keys: { dp_qc_mpi_auto: '1' } };
  const hq2 = await S.nachbereiten({ userId: U1 }, 'quickcheck_auswertung', { kaufpreis: 1 }, { ok: true, art: 'quickcheck' });
  ok(!hq2.einstellung_mpi, 'Quick-Check bei an: kein Hinweis');
  BLOB = { keys: { dp_akquise_mpi_auto: '0' } };
  const ha = await S.nachbereiten({ userId: U1 }, 'akquise_expose', { text: 'x' }, Object.assign(erg('Weg 1, 11111 Ort', 100000, true, VG(9)), { marktpreisindikation: { status: 'aus' } }));
  ok(ha.einstellung_mpi && ha.einstellung_mpi.naechster_aufruf.arguments.bereich === 'akquise', 'akquise_expose bei aus: Hinweis mit naechster_aufruf');
  /* Hülle: kostet nur bei ausdrücklich '1' */
  let ABRUF = 0;
  S._setzeDeps({ query: SQ, rest: async () => REST, regel: async () => REGEL, kosten: { anfrage: async () => { ABRUF++; return { ok: true, status: 'frei', token: 't' }; }, freigeben: async () => ({ ok: true }) },
    markt: { abrufenFrei: async () => ({ report_id: 'R1', data: {} }) }, qc: { pflichtPruefen: () => [], karteAusBericht: () => ({ mw: { low: 1, med: 2, high: 3 } }) } });
  let mitMarkt = null; const huelle = S.qcHuelle(async (c, a, o) => { mitMarkt = o && o.markt; return { ok: true, art: 'quickcheck' }; });
  const QA = { kaufpreis: 200000, nettokaltmiete_monat: 700, wohnflaeche: 60, plz: '32052', ort: 'Herford', strasse: 'Musterweg', hausnummer: '7', objektart: 'ETW', baujahr: 1985 };
  BLOB = { keys: {} }; await huelle({ userId: U1 }, QA);
  ok(ABRUF === 0 && !mitMarkt, 'Einstellung nie gesetzt: kein Abruf (die Vorgabe „an“ der App kostet im Connector nichts)');
  BLOB = { keys: { dp_qc_mpi_auto: '1' } }; const hx = await huelle({ userId: U1 }, QA);
  ok(ABRUF === 1 && mitMarkt && mitMarkt.mw && hx.marktpreisindikation && hx.marktpreisindikation.status === 'abgerufen', 'Einstellung an: ein Abruf, Marktspanne geht in den Quick-Check');
  S._setzeDeps({ query: SQ, rest: async () => REST, regel: async () => REGEL, kosten: { anfrage: async () => { ABRUF++; return { ok: true, status: 'kontingent_leer' }; } }, qc: { pflichtPruefen: () => [] } });
  const hy = await huelle({ userId: U1 }, Object.assign({}, QA, { hausnummer: '8' }));
  ok(hy.marktpreisindikation.status === 'kontingent_leer' && /kein Überbuchen/.test(hy.marktpreisindikation.hinweis), 'Kontingent leer: nichts abgerufen, Hinweis');

  /* ── G ── */
  console.log('G  Datei öffnen, Aus Unterlagen');
  const DID = '66666666-6666-4666-8666-666666666666';
  S._setzeDeps({ query: async (sql, w) => {
    if (/FROM mcp_einlesen WHERE user_id = \$1 AND uebernommen_objekt/.test(sql)) return { rowCount: 1, rows: [{ id: 'v1', uebernommen_am: '2026-12-04T10:00:00Z', ergebnis: { uebernommen: { kp: '245000', baujahr: '1985' },
      felder: [{ feld: 'kp', wort: 'Kaufpreis', werte: [{ wert: '245000', anzeige: '245.000 €', datei: 'Expose.pdf', seite: 1 }] }, { feld: 'baujahr', wort: 'Baujahr', werte: [{ wert: '1985', anzeige: '1985', datei: 'Expose.pdf', seite: 2 }] }] } }] };
    if (/SELECT data, updated_at FROM objects/.test(sql)) return { rowCount: 1, rows: [{ data: { _dp_herkunft: JSON.stringify({ hg_nul: 'Hausgeldabrechnung 2025, Seite 3', kp: 'anders', wfl: 'geschaetzt (Demo-Vorbelegung v1854)' }), hg_nul: '1200', _mfh: { einheiten: [{ ist: '600', mv_beginn: '2020-01-01' }, { ist: '' }] } } }] };
    return { rows: [], rowCount: 0 };
  }, ablage: () => ({ liste: async (uid) => (uid === U1 ? [{ id: DID, name: 'Expose.pdf', ordner: 'Akquise', mime: 'application/pdf', groesse: 204800 }] : []) }),
  appLink: (c, w) => 'https://app.staging.dealpilot.immo/?' + new URLSearchParams(Object.assign({}, w, { konto: 'abc123abc123' })), feldWort: (k) => k });
  const o1 = await S.ablage_datei_oeffnen({ userId: U1 }, { datei_id: DID });
  ok(o1.ok && /zu=datei/.test(o1.link) && /datei=66666666/.test(o1.link) && /konto=/.test(o1.link) && !o1.inhalt && !o1.datei_base64, 'Link zu=datei mit Konto, kein Inhalt');
  const o2 = await S.ablage_datei_oeffnen({ userId: U2 }, { datei_id: DID });
  ok(o2.ok === false, 'fremde Datei: nicht gefunden');
  ok(lies('frontend/js/sprung.js').indexOf("s.zu === 'datei'") >= 0 && /sprung\.js\?v=[A-Za-z0-9._-]+/.test(lies('frontend/index.html')), 'sprung.js kennt zu=datei, mit Buster');
  const u = await S.ausUnterlagen(U1, OBJ);
  ok(u.anzahl === 3 && u.felder[0].datei === 'Expose.pdf' && u.felder[0].seite === 1 && u.felder[0].datum === '2026-12-04' && u.felder.find((f) => f.feld === 'hg_nul').quelle === 'Hausgeldabrechnung 2025, Seite 3',
    'Aus Unterlagen: Feld, Wert, Datei, Seite, Datum, dazu Herkunftsvermerk am Objekt (übernommener Wert gewinnt)');
  ok(u.geschaetzt_nicht_aufgefuehrt === 1 && !u.felder.some((f) => f.feld === 'wfl'), 'geschätzte bzw. vorbelegte Werte stehen nicht unter Aus Unterlagen (gemessen am Demo-Konto: 19 Vorbelegungen)');
  ok(u.einheiten && u.einheiten.anzahl === 2 && u.einheiten.mit_miete === 1 && u.einheiten.mit_mietvertrag === 1, 'Mieterliste: 2 Einheiten, 1 mit Miete, 1 mit Mietvertrag');
  const sb = V.antwort('objekt_steckbrief', { ok: false, hinweis: 'x' }, {});
  ok(sb, 'Antwort ohne Steckbrief bleibt heil');
  const zt = V.antwort('quickcheck_auswertung', { ok: true, art: 'aktion', hinweis: 'Quick-Check', aus_unterlagen: u, einstellung_mpi: { frage: 'Soll ich die Einstellung setzen?' } }, {}).content[0].text;
  ok(/Aus Unterlagen übernommen/.test(zt) && /Expose\.pdf, Seite 1/.test(zt) && /Frage an den Nutzer/.test(zt), 'Text-Rückfall: Aus Unterlagen übernommen und Frage zur Einstellung');
  const ah = lies('backend/src/services/mcp/ui/auswertung.html');
  ok(/function dpzHtml/.test(ah) && /\.dpz-ring\{width:104px;height:104px/.test(ah) && /#f0ece3/.test(ah) && /\.dpz-band\{height:4px/.test(ah) && /Aus Unterlagen übernommen/.test(ah), 'Steckbrief-Ansicht: Investor-Score wie die App (Ring 104 px, Spur #f0ece3, Goldband), Abschnitt Aus Unterlagen');

  /* ── H ── */
  console.log('H  Kundentext');
  const texte = [].concat(P.WERKZEUGE, [P.WERKZEUG_PIPELINE], S.WERKZEUGE, require(B('services/mcp/waechter.js')).WERKZEUGE).map((w) => w.beschreibung).join(' ');
  ok(ohneStrich(texte), 'Beschreibungen ohne „–“ und „;“');
  ok(!/ImmoScout|Immowelt|Kleinanzeigen|IS24/i.test(texte + lies('backend/src/services/mcp/ui/pipeline.html')), 'keine Portalnamen');
  ok(ohneStrich(lies('backend/src/services/mcp/ui/pipeline.html').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '')), 'Ansicht ohne „–“ im Text');
  ok(L.filter((t) => ['akquise_pipeline', 'akquise_status_setzen', 'akquise_verwerfen', 'akquise_fall_anlegen', 'einstellung_mpi_automatik', 'ablage_datei_oeffnen'].indexOf(t.name) >= 0)
    .every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description)), 'Wann nehmen / Wann nicht in jeder Beschreibung');

  /* ── Gegenprobe: ein Prüfer, der grün wird, muss auch rot werden können ── */
  console.log('Gegenprobe');
  leeren();
  const gx = (await P.fallAnlegen(U1, { quelle: 'manuell', titel: 'G' })).zeile;
  const gq = await ruf('akquise_status_setzen', { pipeline_id: gx.id, status: 'geprueft' });
  const falsch = Object.assign({}, gq.naechster_aufruf.arguments, { status: 'angeschrieben' });
  const gr = await ruf('akquise_status_setzen', falsch);
  ok(gr.nicht_ausgefuehrt && gx.status === 'treffer', 'Token mit geänderten Argumenten: abgewiesen (die Prüfung oben trennt)');

  if (process.argv.includes('--live')) {
    console.log('L  Staging, echte Datenbank (Testkonten werden abgeräumt)');
    const code = lies('tools/mcp-pipeline-pruefen.live.cjs');
    const r = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 900000 });
    const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
    for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
    if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
  }
  console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.log('ROT Abbruch: ' + (e && e.stack || e)); process.exit(1); });
