#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-immometrica-pruefen.mjs — v6080 · ImmoMetrica über den Connector (services/mcp/immometrica.js)
   Mit NACHGEBAUTER Schnittstelle (erfundene Angebote in der Form der Search API, wie immometricaService sie liefert), ohne
   Datenbank. Die Feldzuordnung (immometricaMapping.mapToDp) und die Führung (fuehrungService) sind ECHT, das Tor ist ECHT.
   A  Werkzeuge   B  ohne Zugang: Hinweis integration_einrichten   C  Suchaufträge und Ereignisse   D  Treffer: Felder, Link,
   Rendite, schon in DealPilot, keine Portalnamen   E  Übernahme: Vorschau mit Quick-Check, nichts geschrieben, mit Token genau
   einmal, Meta-Verknüpfung, keine Doppel   F  Fehler der Schnittstelle
   Aufruf: node tools/mcp-immometrica-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import path from 'node:path';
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
delete process.env.IMMOMETRICA_MODE;
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const IM = require(B('services/mcp/immometrica.js'));
const AK = require(B('services/mcp/akquise.js'));
const MAP = require(B('services/immometricaMapping.js'));

/* ── nachgebaute Search API (erfundene Angebote) ── */
const pl = (platform, url) => ({ platform: platform, url: url, active: true });
const ANGEBOTE = [
  { id: 501, title: 'Vermietete 2-Zimmer-Wohnung', real_estate_type: 'flatbuy', appartement_type: 'Etagenwohnung', address_raw: 'Musterweg 3, 12345 Beispielstadt',
    address_zipcode: '12345', buying_price: 150000, buying_price_per_sqm: 2500, rent_cold: 600, living_space: 60, construction_year: 1990, rooms: 2, rented_out: true,
    energy_efficiency_class: 'C', online_since: '2026-11-20', platforms: [pl('IS24', 'https://portal.beispiel.test/expose/501')] },
  { id: 502, title: 'Mehrfamilienhaus mit 4 Einheiten', real_estate_type: 'housebuy', house_type: 'Mehrfamilienhaus', address_raw: 'Testallee 5, 12345 Beispielstadt',
    address_zipcode: '12345', buying_price: 480000, rent_cold: 2400, living_space: 300, construction_year: 1965, number_of_apartments: 4, rented_out: true,
    online_since: '2026-11-28', platforms: [pl('immowelt', 'https://portal2.beispiel.test/expose/502')] },
  { id: 503, title: 'Wohnung ohne Miete', real_estate_type: 'flatbuy', address_raw: 'Andere Gasse 1, 12345 Beispielstadt', address_zipcode: '12345',
    buying_price: 200000, living_space: 70, construction_year: 2001, rented_out: false, platforms: [pl('ebayKA', 'https://portal3.beispiel.test/s/503')] }
];
const API = { aufrufe: [], fehler: null };
const imo = {
  getSearches: async (t) => { API.aufrufe.push(['suchen', t]); if (API.fehler) throw API.fehler; return [{ id: 110695, name: 'Kapitalanlage Beispielstadt', count: 3, results: 'x' }]; },
  getResults: async (t, sid, seite, filter) => {
    API.aufrufe.push(['treffer', sid, seite, filter]); if (API.fehler) throw API.fehler;
    let l = ANGEBOTE.slice();
    if (filter && filter.offer_id_gt) l = l.filter((a) => a.id > Number(filter.offer_id_gt));
    return { count: l.length, next: null, kontingent: { limit: 600, genutzt: 158 }, items: l.map((raw) => ({ raw: raw, dp: MAP.mapToDp(raw) })) };
  }
};
const U1 = '11111111-1111-4111-8111-111111111111';
const DB = { objekte: [], ereignisse: [{ art: 'preis_gesenkt', suche_id: '110695', offer_id: '501', titel: 'Vermietete 2-Zimmer-Wohnung', link: 'https://portal.beispiel.test/expose/501',
  preis_alt: 159000, preis_neu: 150000, senkung_pct: 5.66, at: new Date().toISOString() }] };
let TOKEN = 'tok-erfunden';
const ANGELEGT = [];
const query = async (sql, p) => {
  if (/FROM immometrica_ereignisse/.test(sql)) return { rows: DB.ereignisse, rowCount: DB.ereignisse.length };
  if (/_immometrica_id' = ANY/.test(sql)) { const r = DB.objekte.filter((o) => o.user_id === p[0] && p[1].indexOf(String(o.data._immometrica_id)) >= 0).map((o) => ({ id: o.id, seq_no: o.seq_no, imo: String(o.data._immometrica_id) })); return { rows: r, rowCount: r.length }; }
  if (/data->>'str' AS str/.test(sql)) { const r = DB.objekte.filter((o) => o.user_id === p[0]).map((o) => ({ id: o.id, seq_no: o.seq_no, str: o.data.str, hnr: o.data.hnr, plz: o.data.plz, ort: o.data.ort })); return { rows: r, rowCount: r.length }; }
  if (/COUNT\(\*\) AS cnt/.test(sql)) return { rows: [{ cnt: String(DB.objekte.length) }], rowCount: 1 };
  return { rows: [], rowCount: 0 };
};
const SC = [];
const WW = { finde: (nm) => nm === 'schnellcheck' ? { fn: async (c, a) => { SC.push(a); return { ok: true, kennzahlen: { bruttorendite: 4.8, cashflow_vor_steuer_monat: -20 }, quickcheck: { score: null, stufe: null, fehlt: ['Hausgeld bzw. Bewirtschaftungskosten'] } }; } } : W.finde(nm) };
IM._setzeDeps({ query: query, token: async () => TOKEN, imo: imo, werkzeuge: () => WW, plan: async () => ({ max_objects: null }),
  anlegen: async (uid, data) => { const o = { id: 'ffffffff-0000-4000-8000-00000000000' + (ANGELEGT.length + 1), user_id: uid, seq_no: '2026-01' + (ANGELEGT.length + 1), data: data };
    ANGELEGT.push(o); DB.objekte.push(o); return o; } });
AK._setzeDeps({ query: query });
const BASIS = 'https://app.staging.dealpilot.immo';
const ctx = () => ({ userId: U1, zugangId: 7, kanal: 'mcp', basis: BASIS, merkeObjekt() {} });
const z = { user_id: U1, zugang_id: 7, kanal: 'mcp', zustand: {} };
const PORTAL = /IS24|ImmobilienScout|immowelt|Immowelt|immonet|Kleinanzeigen|ebayKA/;

console.log('A  Werkzeuge');
const L = W.liste();
const t1 = L.find((x) => x.name === 'immometrica_treffer'), t2 = L.find((x) => x.name === 'immometrica_uebernehmen');
ok(t1 && W.finde('immometrica_treffer').stufe === 'lesen' && t1.annotations.readOnlyHint === true, 'immometrica_treffer: lesen');
ok(t2 && W.finde('immometrica_uebernehmen').stufe === 'schreiben' && BE.VORSCHAU.immometrica_uebernehmen === 'fn' && t2.inputSchema.properties.bestaetigung, 'immometrica_uebernehmen: schreiben, Vorschau ist das Werkzeug ohne bestaetigt');
ok([t1, t2].every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description) && !PORTAL.test(t.description)), 'Wann nehmen / Wann nicht, keine Portalnamen in den Beschreibungen');

console.log('B  ohne Zugang');
TOKEN = null;
let r = await IM.immometrica_treffer(ctx(), {});
ok(r.ok === false && r.kein_zugang && /integration_einrichten/.test(r.hinweis) && r.naechster_aufruf_vorschlag.arguments.art === 'immometrica' && !API.aufrufe.length, 'kein Zugang: Hinweis auf integration_einrichten (art immometrica), kein Abruf');
r = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '501' }, BASIS)).ergebnis;
ok(r.nicht_ausgefuehrt && r.kein_zugang && !r.naechster_aufruf, 'Übernahme ohne Zugang: kein Token, Hinweis');
TOKEN = 'tok-erfunden';

console.log('C  Suchaufträge und Ereignisse');
r = await IM.immometrica_treffer(ctx(), {});
ok(r.ok && r.suchauftraege.length === 1 && r.suchauftraege[0].suche_id === '110695' && r.suchauftraege[0].treffer === 3, 'Suchaufträge des Kontos');
ok(r.ereignisse.length === 1 && r.ereignisse[0].art === 'preis_gesenkt' && r.ereignisse[0].preis_neu_eur === 150000 && API.aufrufe.filter((x) => x[0] === 'treffer').length === 0,
  'Ereignisse aus der Datenbank, ohne Treffer-Abruf (kostet kein Kontingent)');
ok(API.aufrufe.every((x) => x[1] === 'tok-erfunden' || x[0] !== 'suchen'), 'Zugang des Kontos verwendet, nie ausgegeben');
ok(JSON.stringify(r).indexOf('tok-erfunden') < 0, 'Schlüssel steht in keiner Antwort');

console.log('D  Treffer');
API.aufrufe.length = 0;
DB.objekte.push({ id: 'eeeeeeee-0000-4000-8000-000000000009', user_id: U1, seq_no: '2026-0099', data: { _immometrica_id: 502, str: 'Testallee', hnr: '5', plz: '12345', ort: 'Beispielstadt' } });
r = await IM.immometrica_treffer(ctx(), { suche_id: '110695', sortieren: 'rendite' });
const a501 = r.treffer.find((x) => x.angebot_id === '501');
ok(r.ok && r.anzahl === 3 && a501 && a501.kaufpreis_eur === 150000 && a501.kaltmiete_monat_eur === 600 && a501.bruttorendite_pct === 4.8 && a501.wohnflaeche_m2 === 60, 'Treffer mit Preis, Miete, Fläche und Bruttorendite (600 × 12 / 150.000 = 4,8 Prozent)');
ok(a501.link_angebot === 'https://portal.beispiel.test/expose/501' && a501.link_anfrage === a501.link_angebot && /keine Kontaktdaten/.test(r.hinweis), 'Link zum Inserat, Anfrage über das Inserat (ImmoMetrica liefert keinen eigenen Anfrage-Link)');
ok(a501.adresse === 'Musterweg 3, 12345 Beispielstadt' && a501.objektart === 'ETW', 'Anschrift und Objektart über die Feldzuordnung der App');
ok(r.treffer.find((x) => x.angebot_id === '502').in_dealpilot.objektnummer === '2026-0099', 'schon in DealPilot: mit Objektnummer');
ok(r.treffer[0].bruttorendite_pct >= r.treffer[1].bruttorendite_pct, 'sortieren nach Rendite');
ok(!PORTAL.test(JSON.stringify(r)), 'keine Portalnamen in der Antwort');
ok(r.kontingent && r.kontingent.limit === 600, 'Kontingent der Schnittstelle mitgeliefert');
const so = require(B('services/mcp/soSagen.js')).ergaenzen('immometrica_treffer', r).so_sagen;
ok(so && /3 Angebote/.test(so) && !/[–;]/.test(so), 'so_sagen: ' + so);
r = await IM.immometrica_treffer(ctx(), { suche_id: '110695', neuer_als_id: '501' });
ok(r.anzahl === 2 && API.aufrufe.some((x) => x[3] && x[3].offer_id_gt === '501'), 'neuer_als_id: nur neuere Angebote (offer_id_gt)');

console.log('E  Übernahme');
SC.length = 0; ANGELEGT.length = 0;
let e = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '501' }, BASIS)).ergebnis;
ok(e.bestaetigung_noetig && e.naechster_aufruf && /^dpb[a-z]{40}$/.test(e.naechster_aufruf.arguments.bestaetigung) && !ANGELEGT.length, 'erster Aufruf: Rückfrage mit Token, nichts angelegt');
const v = e.vorschau.ergebnis;
ok(v.wuerde_anlegen.kp === '150000' && v.wuerde_anlegen.nkm === '600' && v.wuerde_anlegen.objart === 'ETW' && v.status_neu === 'In Prüfung', 'Vorschau: Felder wie der Import der App (Kaufpreis, Miete, ETW), Status In Prüfung');
ok(v.quickcheck && v.quickcheck.bruttorendite_pct === 4.8 && SC.length === 1 && SC[0].kaufpreis === 150000 && SC[0].nettokaltmiete_monat === 600, 'kostenloser Quick-Check in der Vorschau (schnellcheck mit den Angebotsdaten)');
ok(!Object.keys(v.wuerde_anlegen).some((k) => /^_/.test(k)), 'Vorschau ohne interne Meta-Felder');
const e2 = (await W.aufrufen(z, 'immometrica_uebernehmen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(e2.ok && ANGELEGT.length === 1 && ANGELEGT[0].data._immometrica_id === 501 && ANGELEGT[0].data._expose === 'https://portal.beispiel.test/expose/501' && e2.status === 'In Prüfung',
  'mit Token: genau einmal angelegt, mit Verknüpfung zum Angebot (_immometrica_id, _expose)');
ok(ANGELEGT[0].data.kp === '150000' && !('fake' in ANGELEGT[0].data), 'Werte als deutsche Zeichenkette wie im Formular');
const e3 = (await W.aufrufen(z, 'immometrica_uebernehmen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(e3.ok !== true && ANGELEGT.length === 1, 'derselbe Token zweimal: nicht ausgeführt');
const e4 = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '501' }, BASIS)).ergebnis;
ok(e4.nicht_ausgefuehrt && e4.schon_in_dealpilot && !e4.naechster_aufruf, 'schon übernommen: kein zweites Objekt, kein Token');
DB.objekte.push({ id: 'eeeeeeee-0000-4000-8000-000000000010', user_id: U1, seq_no: '2026-0100', data: { str: 'Andere Gasse', hnr: '1', plz: '12345', ort: 'Beispielstadt' } });
const e5 = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '503' }, BASIS)).ergebnis;
ok(e5.nicht_ausgefuehrt && e5.dublette && e5.dublette[0].objektnummer === '2026-0100' && !e5.naechster_aufruf, 'gleiche Anschrift: Hinweis mit Objektnummer, kein Token');
const e6 = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '999' }, BASIS)).ergebnis;
ok(e6.nicht_ausgefuehrt && /nicht \(mehr\)/.test(e6.hinweis), 'unbekanntes Angebot: Hinweis, nichts angelegt');

console.log('F  Fehler der Schnittstelle');
API.fehler = Object.assign(new Error('ImmoMetrica 401'), { status: 401 });
r = await IM.immometrica_treffer(ctx(), {});
ok(r.ok === false && /Zugang ab/.test(r.hinweis), '401: Hinweis, den Schlüssel neu einzutragen');
API.fehler = Object.assign(new Error('ImmoMetrica: zu viele Anfragen'), { status: 429 });
r = await IM.immometrica_treffer(ctx(), { suche_id: '110695' });
ok(r.ok === false && /antwortet gerade nicht/.test(r.hinweis), '429: Hinweis, später erneut');
API.fehler = null;

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
