#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-immometrica-regeln-pruefen.mjs — v6150 · ImmoMetrica-Wächter (services/mcp/waechter.js) und sein Takt (immometricaFlow.lauf)
   Mit NACHGEBAUTER Schnittstelle (erfundene Angebote in der Form der Search API), ohne Datenbank, ohne echten Abruf. Abbildung
   (immometricaMapping.mapToDp), Tor (Einmal-Token) und die Erkennung des Takts (immometricaFlow.erkennen/verarbeiten) sind ECHT.
   A  pruefen(): Ziel Preis, Rendite, beides, Preissenkung ab x Prozent, aus
   B  auswerten(): neuer Fall „treffer“ + Aufgabe „Anbieter anschreiben“ mit Link, kein zweiter Fall, Preissenkung am vorhandenen Fall, Deckel 25 je Lauf
   C  Takt lauf(): nur Suchen mit aktiver Regel (Wächter-Konten), Halt bei 95 Prozent des Monatskontingents, Wächter wird je Suche gerufen
   D  Werkzeuge: immometrica_regeln (Regeln, Kontingent, Takt an/aus), immometrica_regel_setzen (Rückfrage alt/neu, Token, nicht genannte Ziele bleiben,
      null löscht, unbekannte Suche), ohne Zugang Hinweis
   E  Takt-Sperre: der Takt bleibt unter takt('immometricaFlow'), Konten mit Regel kommen dazu
   F  v6150b · Hub 0.43.0: bei preis_gesenkt/unter_zielpreis KEINE eigene Aufgabe (der Hub legt sie aus dem Ereignis an), Fall vor dem Senden
      gefunden bzw. angelegt, pipeline_id im Webhook und in der Ereignisliste, „Anbieter anschreiben“ mit status_bei_erledigt angeschrieben
   Aufruf: node tools/mcp-immometrica-regeln-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import path from 'node:path';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const POOL_ROH = { fn: async () => ({ rows: [], rowCount: 0 }) };
const POOL = { query: (...a) => POOL_ROH.fn(...a) };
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
delete process.env.IMMOMETRICA_MODE;
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const MAP = require(B('services/immometricaMapping.js'));
/* nachgebaute Search API und Zugang, VOR dem Laden des Takts in den Modul-Speicher */
const pl = (u) => ({ platform: 'X', url: u, active: true });
const ANGEBOTE = [
  { id: 601, title: 'Vermietete 2-Zimmer-Wohnung', real_estate_type: 'flatbuy', address_raw: 'Musterweg 3, 12345 Beispielstadt', address_zipcode: '12345', buying_price: 150000, rent_cold: 650, living_space: 60, construction_year: 1990, platforms: [pl('https://portal.beispiel.test/expose/601')] },
  { id: 602, title: 'Mehrfamilienhaus', real_estate_type: 'housebuy', house_type: 'Mehrfamilienhaus', address_raw: 'Testallee 5, 12345 Beispielstadt', address_zipcode: '12345', buying_price: 480000, rent_cold: 2400, living_space: 300, construction_year: 1965, platforms: [pl('https://portal.beispiel.test/expose/602')] },
  { id: 603, title: 'Teure Wohnung', real_estate_type: 'flatbuy', address_raw: 'Andere Gasse 1, 12345 Beispielstadt', address_zipcode: '12345', buying_price: 390000, rent_cold: 900, living_space: 70, construction_year: 2001, platforms: [pl('https://portal.beispiel.test/expose/603')] }
];
const API = { aufrufe: [], kontingent: { limit: 600, genutzt: 158 } };
const IMO = {
  getSearches: async () => { API.aufrufe.push(['suchen']); return [{ id: 's-a', name: 'Kapitalanlage A', count: 3 }, { id: 's-b', name: 'Suche B', count: 3 }]; },
  getResults: async (t, sid) => { API.aufrufe.push(['treffer', sid]); return { count: 3, next: null, kontingent: API.kontingent, items: ANGEBOTE.map((raw) => ({ raw: raw, dp: MAP.mapToDp(raw) })) }; },
  getAenderungen: async (t, sid, art) => { API.aufrufe.push(['aenderung', sid, art]); return { art: art, items: [], kontingent: API.kontingent }; }
};
require.cache[B('services/immometricaService.js')] = { id: B('services/immometricaService.js'), filename: B('services/immometricaService.js'), loaded: true, exports: IMO };
require.cache[B('services/providerCredentialsService.js')] = { id: 'pc', filename: B('services/providerCredentialsService.js'), loaded: true, exports: { getSecret: async () => 'pruefer-schluessel' } };
require.cache[B('services/flowProfil.js')] = { id: 'fp', filename: B('services/flowProfil.js'), loaded: true, exports: { lesen: async () => ({ alarme: { preissenkung_pct: null }, ziele: {} }) } };
const FLOW = require(B('services/immometricaFlow.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const WA = require(B('services/mcp/waechter.js'));
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
const U1 = '11111111-1111-4111-8111-111111111111';

/* Regeln und Pipeline im Speicher */
let REGELN = [], FAELLE = [], AUFGABEN = [], AENDERUNGEN = [];
const WQ = async (sql, w) => {
  if (/FROM akquise_waechter WHERE user_id = \$1 AND suche_id = \$2 AND aktiv/.test(sql)) { const r = REGELN.filter((x) => x.user_id === w[0] && x.suche_id === w[1] && x.aktiv); return { rows: r, rowCount: r.length }; }
  if (/FROM akquise_waechter WHERE user_id = \$1 AND suche_id = \$2/.test(sql)) { const r = REGELN.filter((x) => x.user_id === w[0] && x.suche_id === w[1]); return { rows: r, rowCount: r.length }; }
  if (/FROM akquise_waechter WHERE user_id = \$1 AND aktiv/.test(sql)) { const r = REGELN.filter((x) => x.user_id === w[0] && x.aktiv); return { rows: r, rowCount: r.length }; }
  if (/FROM akquise_waechter WHERE user_id = \$1 ORDER/.test(sql)) { const r = REGELN.filter((x) => x.user_id === w[0]); return { rows: r, rowCount: r.length }; }
  if (/INSERT INTO akquise_waechter/.test(sql)) {
    let r = REGELN.find((x) => x.user_id === w[0] && x.suche_id === w[1]);
    if (!r) { r = { user_id: w[0], suche_id: w[1] }; REGELN.push(r); }
    Object.assign(r, { name: w[2], aktiv: w[3], max_preis: w[4], min_rendite: w[5], preissenkung_pct: w[6], geaendert_at: new Date().toISOString() });
    return { rows: [], rowCount: 1 };
  }
  if (/UPDATE akquise_waechter SET letzte_auswertung_at/.test(sql)) return { rows: [], rowCount: 1 };
  if (/FROM akquise_pipeline WHERE user_id = \$1 AND immometrica_id = \$2/.test(sql)) { const r = FAELLE.filter((x) => x.user_id === w[0] && x.immometrica_id === w[1]); return { rows: r, rowCount: r.length }; }
  if (/FROM immometrica_abruf/.test(sql)) return { rows: [{ kontingent: { limit: 600, genutzt: 158 } }], rowCount: 1 };
  if (/JOIN user_provider_credentials/.test(sql)) { const r = REGELN.filter((x) => x.aktiv).map((x) => ({ user_id: x.user_id })); return { rows: r, rowCount: r.length }; }
  return { rows: [], rowCount: 0 };
};
const PIPE = {
  adressSchluessel: require(B('services/mcp/pipeline.js')).adressSchluessel,
  _ereignis: (art, text) => ({ art, text }),
  fallAnlegen: async (uid, f) => { if (FAELLE.some((x) => x.immometrica_id === f.immometrica_id)) return { neu: false, zeile: FAELLE.find((x) => x.immometrica_id === f.immometrica_id) };
    const z = Object.assign({ id: 'fall-' + (FAELLE.length + 1), user_id: uid }, f); FAELLE.push(z); return { neu: true, zeile: z }; },
  aufgabe: async (uid, z, a) => { AUFGABEN.push(Object.assign({ fall: z.id }, a)); return { ort: 'dealpilot', titel: a.titel }; },
  aendern: async (uid, id, felder, ev) => { AENDERUNGEN.push({ id, felder, ev }); const z = FAELLE.find((x) => x.id === id); Object.assign(z, felder); return z; }
};
let TAKT = false;
WA._setzeDeps({ query: WQ, pipeline: PIPE, token: async () => 'pruefer-schluessel', imo: IMO, taktAn: () => TAKT });
function leeren() { REGELN = []; FAELLE = []; AUFGABEN = []; AENDERUNGEN = []; API.aufrufe = []; BE._leeren(); }
const ZUG = { user_id: U1, zugang_id: 1, kanal: 'mcp', zustand: {} };
async function ruf(name, args) { const r = await W.aufrufen(ZUG, name, args || {}, 'https://app.staging.dealpilot.immo'); return r.ergebnis || {}; }
const items = () => ANGEBOTE.map((raw) => ({ raw: raw, dp: MAP.mapToDp(raw) }));

(async () => {
  console.log('A  pruefen()');
  const T = { kaufpreis: 150000, rendite: 5.2 };
  ok(WA.pruefen({ aktiv: true, max_preis: 200000 }, T).map((x) => x.art).join() === 'ziel_erreicht', 'Preis unter dem Ziel: ziel_erreicht');
  ok(WA.pruefen({ aktiv: true, max_preis: 100000 }, T).length === 0, 'Preis über dem Ziel: nichts');
  ok(WA.pruefen({ aktiv: true, min_rendite: 5 }, T).length === 1 && WA.pruefen({ aktiv: true, min_rendite: 6 }, T).length === 0, 'Mindestrendite 5 ja, 6 nein');
  ok(WA.pruefen({ aktiv: true, max_preis: 200000, min_rendite: 6 }, T).length === 0, 'beide Ziele: beide müssen stimmen');
  ok(WA.pruefen({ aktiv: true, min_rendite: 5 }, { kaufpreis: 150000, rendite: null }).length === 0, 'ohne Miete keine Rendite: kein Treffer (nichts geschätzt)');
  const ev = [{ art: 'preis_gesenkt', senkung_pct: 4.5, preis_alt: 157000, preis_neu: 150000 }];
  ok(WA.pruefen({ aktiv: true, preissenkung_pct: 3 }, T, ev).map((x) => x.art).join() === 'preis_gesenkt', 'Preissenkung 4,5 % ab 3 %: gemeldet');
  ok(WA.pruefen({ aktiv: true, preissenkung_pct: 5 }, T, ev).length === 0, 'Preissenkung 4,5 % ab 5 %: nicht gemeldet');
  ok(WA.pruefen({ aktiv: false, max_preis: 200000 }, T).length === 0, 'Wächter aus: nichts');
  ok(!/[–;]/.test(WA.pruefen({ aktiv: true, max_preis: 200000, min_rendite: 5 }, T)[0].text), 'Text ohne „–“ und „;“');

  console.log('B  auswerten()');
  leeren();
  REGELN.push({ user_id: U1, suche_id: 's-a', aktiv: true, max_preis: 500000, min_rendite: 4 });
  const b1 = await WA.auswerten(U1, 's-a', items(), []);
  ok(b1.faelle_neu === 2 && FAELLE.map((f) => f.immometrica_id).sort().join() === '601,602', 'zwei Angebote erfüllen das Ziel (603: Rendite 2,77 %): zwei Fälle');
  const f601 = FAELLE.find((f) => f.immometrica_id === '601');
  ok(f601.status === 'treffer' && f601.quelle === 'immometrica' && f601.inserat_link === 'https://portal.beispiel.test/expose/601' && f601.suche_id === 's-a' && f601.bruttorendite === 5.2, 'Fall: treffer, Quelle Suchauftrag, Link, Suche, Rendite 5,2');
  ok(AUFGABEN.length === 2 && /^Anbieter anschreiben: /.test(AUFGABEN[0].titel) && AUFGABEN[0].link && /keine Kontaktdaten/.test(AUFGABEN[0].notiz), 'Aufgabe „Anbieter anschreiben“ mit Link zum Inserat (keine Kontaktdaten)');
  const b2 = await WA.auswerten(U1, 's-a', items(), []);
  ok(b2.faelle_neu === 0 && FAELLE.length === 2 && AUFGABEN.length === 2, 'zweiter Lauf: kein zweiter Fall, keine zweite Aufgabe');
  REGELN[0].preissenkung_pct = 2;
  const b3 = await WA.auswerten(U1, 's-a', items(), [{ art: 'preis_gesenkt', offer_id: '601', senkung_pct: 6.25, preis_alt: 160000, preis_neu: 150000 }]);
  ok(AUFGABEN.every((a) => a.status_bei_erledigt === 'angeschrieben'), 'v6150b: „Anbieter anschreiben“ mit status_bei_erledigt angeschrieben');
  ok(b3.preis_meldungen === 1 && AUFGABEN.length === 2 && !AUFGABEN.some((a) => /Preis gesenkt/.test(a.titel)), 'v6150b: Preissenkung am vorhandenen Fall gezählt, KEINE eigene Aufgabe (der Hub legt sie aus dem Ereignis an)');
  FAELLE.find((f) => f.immometrica_id === '601').kaufpreis = 160000;   /* fallFuerEreignis lief nicht: der Wächter zieht den Preis nach, ohne Aufgabe */
  AENDERUNGEN = [];
  await WA.auswerten(U1, 's-a', items(), [{ art: 'preis_gesenkt', offer_id: '601', senkung_pct: 6.25, preis_alt: 160000, preis_neu: 150000 }]);
  ok(AENDERUNGEN.length === 1 && AENDERUNGEN[0].felder.kaufpreis_vorher === 160000 && AUFGABEN.length === 2, 'Rückfall: Preis vorher nachgezogen, trotzdem keine Aufgabe');
  const b4 = await WA.auswerten(U1, 's-b', items(), []);
  ok(b4.faelle_neu === 0, 'Suche ohne aktive Regel: nichts');
  leeren();
  REGELN.push({ user_id: U1, suche_id: 's-a', aktiv: true, max_preis: 1e9 });
  const viele = Array.from({ length: 40 }, (_, i) => ({ raw: Object.assign({}, ANGEBOTE[0], { id: 7000 + i }) }));
  const b5 = await WA.auswerten(U1, 's-a', viele, []);
  ok(b5.faelle_neu === WA.MAX_NEU_JE_LAUF && FAELLE.length === 25, 'höchstens 25 neue Fälle je Suche und Lauf');

  console.log('C  Takt lauf()');
  leeren();
  REGELN.push({ user_id: U1, suche_id: 's-a', aktiv: true, max_preis: 500000, min_rendite: 4 });
  const FQ = [];
  POOL_ROH.fn = async (sql, w) => { FQ.push(sql); if (/FROM immometrica_staende/.test(sql) || /FROM immometrica_abruf/.test(sql)) return { rows: [], rowCount: 0 }; if (/FROM objects/.test(sql)) return { rows: [], rowCount: 0 }; if (/INSERT INTO immometrica_ereignisse/.test(sql)) return { rows: [{ id: 1, at: new Date() }], rowCount: 1 }; return { rows: [], rowCount: 0 }; };
  const r1 = await FLOW.lauf(U1, { nurWaechter: true });
  const abgefragt = API.aufrufe.filter((x) => x[0] === 'treffer').map((x) => x[1]);
  ok(r1.ok && r1.suchen === 1 && abgefragt.join() === 's-a', 'Wächter-Konto: nur die Suche mit aktiver Regel abgefragt (s-a, nicht s-b)');
  ok(r1.waechter && r1.waechter.faelle_neu === 2 && FAELLE.length === 2, 'Takt ruft den Wächter: zwei Fälle');
  leeren(); REGELN.push({ user_id: U1, suche_id: 's-a', aktiv: true, max_preis: 400000 }, { user_id: U1, suche_id: 's-b', aktiv: true, max_preis: 400000 });
  API.kontingent = { limit: 600, genutzt: 575 };
  const r2 = await FLOW.lauf(U1, { nurWaechter: true });
  ok(r2.angehalten === 'kontingent' && API.aufrufe.filter((x) => x[0] === 'treffer').length === 1, 'Kontingent 575 von 600 (über 95 %): nach der ersten Suche angehalten');
  ok(WA.kontingentErschoepft({ limit: 600, genutzt: 570 }) && !WA.kontingentErschoepft({ limit: 600, genutzt: 569 }) && !WA.kontingentErschoepft(null), 'Grenze 95 Prozent (570 von 600)');
  API.kontingent = { limit: 600, genutzt: 158 };

  console.log('D  Werkzeuge');
  leeren(); REGELN.push({ user_id: U1, suche_id: 's-a', name: 'Kapitalanlage A', aktiv: true, max_preis: 400000, min_rendite: null, preissenkung_pct: 3 });
  const g1 = await ruf('immometrica_regeln', {});
  ok(g1.ok && g1.suchauftraege.length === 2 && g1.suchauftraege[0].aktiv && g1.suchauftraege[0].ziel.max_preis_eur === 400000 && g1.suchauftraege[1].aktiv === false, 'Regeln je Suchauftrag (an mit Ziel, aus)');
  ok(g1.kontingent && g1.kontingent.limit === 600 && g1.abgleich_laeuft === false && /ausgeschaltet/.test(g1.hinweis), 'Kontingent und Hinweis, dass der Abgleich aus ist');
  ok(!API.aufrufe.some((x) => x[0] === 'treffer'), 'Regeln lesen ruft keine Treffer ab (kein Kontingent)');
  const s1 = await ruf('immometrica_regel_setzen', { suche_id: 's-b', min_rendite: 5 });
  ok(s1.bestaetigung_noetig && s1.naechster_aufruf && REGELN.length === 1 && /Suche B/.test(s1.frage) && /5 Prozent/.test(s1.frage), 'erst Rückfrage mit Ziel, nichts gespeichert');
  const s2 = await ruf(s1.naechster_aufruf.name, s1.naechster_aufruf.arguments);
  const rb = REGELN.find((x) => x.suche_id === 's-b');
  ok(s2.ok && rb && rb.aktiv === true && rb.min_rendite === 5 && rb.max_preis === null, 'mit Token: Regel s-b an, Mindestrendite 5');
  const s3 = await ruf('immometrica_regel_setzen', { suche_id: 's-a', preissenkung_pct: null });
  await ruf(s3.naechster_aufruf.name, s3.naechster_aufruf.arguments);
  const ra = REGELN.find((x) => x.suche_id === 's-a');
  ok(ra.max_preis === 400000 && ra.preissenkung_pct === null, 'nicht genannte Ziele bleiben, null löscht');
  const s4 = await ruf('immometrica_regel_setzen', { suche_id: 's-a', aktiv: false });
  await ruf(s4.naechster_aufruf.name, s4.naechster_aufruf.arguments);
  ok(REGELN.find((x) => x.suche_id === 's-a').aktiv === false, 'ausschalten');
  const s5 = await ruf('immometrica_regel_setzen', { suche_id: 'gibt-es-nicht', max_preis: 100000 });
  ok(s5.nicht_ausgefuehrt && !s5.naechster_aufruf && /gibt es im ImmoMetrica-Konto nicht/.test(s5.hinweis), 'unbekannte Suche: kein Token');
  const s6 = await ruf('immometrica_regel_setzen', { suche_id: 's-b', min_rendite: null });
  ok(s6.nicht_ausgefuehrt && !s6.naechster_aufruf && /mindestens ein Ziel/.test(s6.hinweis), 'aktiv ohne jedes Ziel: abgewiesen');
  const s7 = await ruf('immometrica_regel_setzen', { suche_id: 's-b', min_rendite: 99 });
  ok(s7.nicht_ausgefuehrt && s7.ungueltige_argumente, 'Schema: Mindestrendite 99 abgewiesen');
  WA._setzeDeps({ query: WQ, pipeline: PIPE, token: async () => null, imo: IMO, taktAn: () => TAKT });
  const s8 = await ruf('immometrica_regeln', {});
  ok(s8.kein_zugang && s8.naechster_aufruf_vorschlag.name === 'integration_einrichten', 'ohne Zugang: Hinweis integration_einrichten');

  console.log('E  Takt-Sperre');
  const fl = lies('backend/src/services/immometricaFlow.js');
  ok(/takt\('immometricaFlow'/.test(fl) && /kontenMitRegel\(\)/.test(fl) && /nurWaechter/.test(fl), 'Takt bleibt unter takt(immometricaFlow), Wächter-Konten kommen dazu');
  ok(/if \(!eingeschaltet\(\)\)/.test(fl), 'Takt weiter nur mit FLOW_IMMOMETRICA_JOB=an');

  /* ── F ── v6150b · Hub 0.43.0: keine Doppel-Aufgabe bei Preissenkung, pipeline_id im Ereignis */
  console.log('F  Preis-Ereignisse: pipeline_id statt eigener Aufgabe (Hub 0.43.0)');
  WA._setzeDeps({ query: WQ, pipeline: PIPE, token: async () => 'pruefer-schluessel', imo: IMO, taktAn: () => TAKT });
  leeren();
  const it601 = items().find((x) => x.raw.id === 601);
  const pf1 = await WA.fallFuerEreignis(U1, 's-a', it601, { art: 'preis_gesenkt', preis_alt: 160000, preis_neu: 150000, senkung_pct: 6.25 }, null);
  const fa = FAELLE.find((f) => f.immometrica_id === '601');
  ok(pf1 && fa && pf1 === fa.id && fa.status === 'treffer' && fa.quelle === 'immometrica' && fa.kaufpreis === 150000 && fa.kaufpreis_vorher === 160000 && fa.inserat_link, 'preis_gesenkt ohne Fall: Fall angelegt (Treffer, Suchauftrag, Preis vorher), pipeline_id zurück');
  ok(AUFGABEN.length === 0, 'dabei keine Aufgabe (die legt der Hub aus dem Ereignis an)');
  AENDERUNGEN = [];
  const pf2 = await WA.fallFuerEreignis(U1, 's-a', it601, { art: 'preis_gesenkt', preis_alt: 150000, preis_neu: 145000, senkung_pct: 3.33 }, null);
  ok(pf2 === pf1 && FAELLE.length === 1 && AENDERUNGEN.length === 1 && AENDERUNGEN[0].felder.kaufpreis === 145000 && AENDERUNGEN[0].felder.kaufpreis_vorher === 150000 && AENDERUNGEN[0].ev.art === 'preis_gesenkt', 'weitere Senkung: derselbe Fall, Preis und Verlauf nachgezogen');
  const pf3 = await WA.fallFuerEreignis(U1, 's-a', it601, { art: 'unter_zielpreis', preis_alt: 150000, preis_neu: 145000, zielpreis: 146000 }, null);
  ok(pf3 === pf1, 'unter_zielpreis: pipeline_id desselben Falls');
  const it602 = items().find((x) => x.raw.id === 602);
  ok(await WA.fallFuerEreignis(U1, 's-a', it602, { art: 'preis_gesenkt', preis_alt: 500000, preis_neu: 480000, senkung_pct: 4 }, 'obj-9') === null && FAELLE.length === 1, 'Angebot ist schon ein DealPilot-Objekt, kein Fall: kein neuer Akquise-Fall, pipeline_id null');
  ok(await WA.fallFuerEreignis(U1, 's-a', it602, { art: 'neu', preis_neu: 480000 }, null) === null && FAELLE.length === 1, '„neu“ ohne Fall: nichts angelegt (der Wächter legt Treffer mit eigener Aufgabe an)');
  ok(await WA.fallFuerEreignis(U1, 's-a', it601, { art: 'offline', preis_neu: 145000 }, null) === pf1, 'andere Art mit vorhandenem Fall: pipeline_id mitgegeben');

  /* ganzer Takt: Preissenkung bei 601, neues Angebot 602, Webhook an den Hub nachgebaut */
  leeren();
  REGELN.push({ user_id: U1, suche_id: 's-a', aktiv: true, max_preis: 500000, min_rendite: 4 });
  const HUBEV = [];
  const MH = require(B('services/maklerHubService.js'));
  const mhAlt = MH.ereignis;
  MH.ereignis = (uid, art, daten) => { HUBEV.push({ art, daten }); };
  const raw601 = ANGEBOTE[0], raw602 = ANGEBOTE[1];
  IMO.getAenderungen = async (t, sid, art) => { API.aufrufe.push(['aenderung', sid, art]);
    const it = art === 'neu' ? [raw602] : (art === 'geaendert' ? [raw601] : []);
    return { art: art, items: it.map((raw) => ({ raw: raw, dp: MAP.mapToDp(raw) })), kontingent: API.kontingent }; };
  POOL_ROH.fn = async (sql, w) => {
    if (/FROM immometrica_abruf WHERE user_id=\$1 AND suche_id=\$2/.test(sql)) return { rows: [{ letzter_lauf_at: new Date(Date.now() - 3600000), hoechste_offer_id: '600' }], rowCount: 1 };
    if (/SELECT preis, online, objekt_id FROM immometrica_staende/.test(sql)) return w[2] === '601' ? { rows: [{ preis: 160000, online: true }], rowCount: 1 } : { rows: [], rowCount: 0 };
    if (/INSERT INTO immometrica_ereignisse/.test(sql)) return { rows: [{ id: 900 + HUBEV.length, at: new Date() }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };
  const rF = await FLOW.lauf(U1, { nurWaechter: true });
  MH.ereignis = mhAlt;
  const evP = HUBEV.find((x) => x.art === 'immometrica.preis_gesenkt');
  const f601b = FAELLE.find((f) => f.immometrica_id === '601'), f602b = FAELLE.find((f) => f.immometrica_id === '602');
  ok(rF.ok && evP && f601b && evP.daten.pipeline_id === f601b.id, 'Webhook immometrica.preis_gesenkt trägt pipeline_id (Fall vor dem Senden angelegt)');
  ok('pipeline_id' in (HUBEV.find((x) => x.art === 'immometrica.neu') || { daten: {} }).daten, 'auch andere Ereignisse führen das Feld pipeline_id (hier null)');
  ok(!AUFGABEN.some((a) => a.fall === f601b.id), 'KEINE Doppel-Aufgabe: zur Preissenkung legt DealPilot keine Aufgabe an (Hub legt „Preis gesenkt …“ an)');
  ok(f602b && AUFGABEN.filter((a) => a.fall === f602b.id).length === 1 && /^Anbieter anschreiben: /.test(AUFGABEN.find((a) => a.fall === f602b.id).titel)
    && AUFGABEN.find((a) => a.fall === f602b.id).status_bei_erledigt === 'angeschrieben' && AUFGABEN.find((a) => a.fall === f602b.id).link, 'neuer Treffer: genau eine Aufgabe „Anbieter anschreiben“ mit Link und status_bei_erledigt angeschrieben');
  ok(AUFGABEN.length === 1, 'im ganzen Lauf genau eine Aufgabe von DealPilot');

  /* Ereignisliste GET /immometrica/ereignisse */
  let listSql = '';
  POOL_ROH.fn = async (sql) => { listSql = sql; return { rows: [{ id: 5, art: 'preis_gesenkt', suche_id: 's-a', offer_id: '601', preis_alt: '160000', preis_neu: '150000', senkung_pct: '6.25', at: new Date(), pipeline_id: 'fall-1' },
    { id: 6, art: 'offline', suche_id: 's-a', offer_id: '777', at: new Date(), pipeline_id: null }], rowCount: 2 }; };
  const liste = await FLOW.ereignisse(U1, '4');
  ok(/LEFT JOIN akquise_pipeline p ON p\.user_id = e\.user_id AND p\.immometrica_id = e\.offer_id/.test(listSql) && /e\.id > \$2/.test(listSql), 'Ereignisliste: pipeline_id über den Akquise-Fall desselben Angebots (eigenes Konto)');
  ok(liste[0].pipeline_id === 'fall-1' && liste[1].pipeline_id === null && liste[0].senkung_pct === 6.25, 'Ereignisliste: Feld pipeline_id je Ereignis (null ohne Fall)');
  const P2 = require(B('services/mcp/pipeline.js'));
  ok(P2._beiErledigt({ status_bei_erledigt: 'angeschrieben' }).status_bei_erledigt === 'angeschrieben' && !Object.keys(P2._beiErledigt({ status_bei_erledigt: 'entschieden' })).length
    && !Object.keys(P2._beiErledigt({ status_bei_erledigt: 'quatsch' })).length && P2.BEI_ERLEDIGT.wie_weiter === null && P2.BEI_ERLEDIGT.angaben === null, 'status_bei_erledigt: nur gültige Status, entschieden nie ohne Entscheidung, „Wie weiter“ und „Angaben ergänzen“ ohne');

  console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.log('ROT Abbruch: ' + (e && e.stack || e)); process.exit(1); });
