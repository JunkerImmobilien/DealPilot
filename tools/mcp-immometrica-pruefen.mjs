#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-immometrica-pruefen.mjs — v6080 · ImmoMetrica über den Connector (services/mcp/immometrica.js)
   Mit NACHGEBAUTER Schnittstelle (erfundene Angebote in der Form der Search API, wie immometricaService sie liefert), ohne
   Datenbank. Die Feldzuordnung (immometricaMapping.mapToDp) und die Führung (fuehrungService) sind ECHT, das Tor ist ECHT.
   A  Werkzeuge   B  ohne Zugang: Hinweis integration_einrichten   C  Suchaufträge und Ereignisse   D  Treffer: Felder, Link,
   Rendite, schon in DealPilot, keine Portalnamen   E  Übernahme: Vorschau mit Quick-Check, nichts geschrieben, mit Token genau
   einmal, Meta-Verknüpfung, keine Doppel   F  Fehler der Schnittstelle
   G  v6240 · Kontingent: Deckel rein (knapp unter, genau an der Grenze, 20 Prozent Connector), Rückfrage mit Verbrauch und Token,
      Cache-Treffer zählt nicht (24 Stunden), Buchung aus dem Zählerkopf, Sperre ohne Abruf, Übernahme nur aus dem Cache, Schalter, Recht mcp_lesen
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
/* v6240 · Cache, Kontingent und Connector-Verbrauch im Speicher (dieselben Tabellen wie Migration 148) */
const KDB = { cache: new Map(), kont: null, abruf: null, verbrauch: new Map(), auto: false, autoGesetzt: [] };
const UHR = { jetzt: Date.now() };
const query = async (sql, p) => {
  if (/INSERT INTO mcp_immometrica_cache/.test(sql)) { KDB.cache.set(p[0] + '|' + p[1], { suche_id: p[2], antwort: JSON.parse(p[3]), abgerufen_at: new Date(UHR.jetzt).toISOString() }); return { rows: [], rowCount: 1 }; }
  if (/DELETE FROM mcp_immometrica_cache/.test(sql)) return { rows: [], rowCount: 0 };
  if (/COUNT\(\*\) AS n FROM mcp_immometrica_cache/.test(sql)) return { rows: [{ n: String(KDB.cache.size) }], rowCount: 1 };
  if (/FROM mcp_immometrica_cache WHERE user_id = \$1 AND schluessel/.test(sql)) { const c = KDB.cache.get(p[0] + '|' + p[1]); return c ? { rows: [c], rowCount: 1 } : { rows: [], rowCount: 0 }; }
  if (/FROM mcp_immometrica_cache WHERE user_id = \$1 AND suche_id/.test(sql)) { const r = [...KDB.cache.entries()].filter(([k, v]) => k.indexOf(p[0] + '|') === 0 && v.suche_id === p[1]).map(([, v]) => v); return { rows: r, rowCount: r.length }; }
  if (/INSERT INTO immometrica_kontingent/.test(sql)) { KDB.kont = { kontingent: JSON.parse(p[1]), quelle: p[2], am: new Date(UHR.jetzt).toISOString() }; return { rows: [], rowCount: 1 }; }
  if (/FROM immometrica_kontingent/.test(sql)) return KDB.kont ? { rows: [KDB.kont], rowCount: 1 } : { rows: [], rowCount: 0 };
  if (/FROM immometrica_abruf/.test(sql)) return KDB.abruf ? { rows: [KDB.abruf], rowCount: 1 } : { rows: [], rowCount: 0 };
  if (/INSERT INTO mcp_immometrica_verbrauch/.test(sql)) { const k = p[0] + '|' + p[1], v = KDB.verbrauch.get(k) || { genutzt: 0, abrufe: 0 }; KDB.verbrauch.set(k, { genutzt: v.genutzt + p[2], abrufe: v.abrufe + 1 }); return { rows: [], rowCount: 1 }; }
  if (/FROM mcp_immometrica_verbrauch/.test(sql)) { const v = KDB.verbrauch.get(p[0] + '|' + p[1]); return v ? { rows: [v], rowCount: 1 } : { rows: [], rowCount: 0 }; }
  if (/FROM immometrica_ereignisse/.test(sql)) return { rows: DB.ereignisse, rowCount: DB.ereignisse.length };
  if (/_immometrica_id' = ANY/.test(sql)) { const r = DB.objekte.filter((o) => o.user_id === p[0] && p[1].indexOf(String(o.data._immometrica_id)) >= 0).map((o) => ({ id: o.id, seq_no: o.seq_no, imo: String(o.data._immometrica_id) })); return { rows: r, rowCount: r.length }; }
  if (/data->>'str' AS str/.test(sql)) { const r = DB.objekte.filter((o) => o.user_id === p[0]).map((o) => ({ id: o.id, seq_no: o.seq_no, str: o.data.str, hnr: o.data.hnr, plz: o.data.plz, ort: o.data.ort })); return { rows: r, rowCount: r.length }; }
  if (/COUNT\(\*\) AS cnt/.test(sql)) return { rows: [{ cnt: String(DB.objekte.length) }], rowCount: 1 };
  return { rows: [], rowCount: 0 };
};
const SC = [];
const WW = { finde: (nm) => nm === 'schnellcheck' ? { fn: async (c, a) => { SC.push(a); return { ok: true, kennzahlen: { bruttorendite: 4.8, cashflow_vor_steuer_monat: -20 }, quickcheck: { score: null, stufe: null, fehlt: ['Hausgeld bzw. Bewirtschaftungskosten'] } }; } } : W.finde(nm) };
const KON = require(B('services/immometricaKontingent.js'));
KON._setzeDeps({ query: query, jetzt: () => UHR.jetzt });
IM._setzeDeps({ query: query, token: async () => TOKEN, imo: imo, werkzeuge: () => WW, plan: async () => ({ max_objects: null }), jetzt: () => UHR.jetzt,
  auto: async () => KDB.auto, autoSetzen: async (uid, ein) => { KDB.autoGesetzt.push(ein); KDB.auto = ein; },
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
ok(r.ok === false && r.nicht_ausgefuehrt && r.naechster_aufruf_vorschlag.name === 'immometrica_angebote' && !API.aufrufe.some((x) => x[0] === 'treffer'),
  'v6240 · Treffer einer Suche ohne Schalter: kein Abruf, Hinweis auf immometrica_angebote (Rückfrage zum Kontingent)');
KDB.auto = true;   /* Schalter am Konto an: Abruf ohne Rückfrage, innerhalb der Deckel */
r = await IM.immometrica_treffer(ctx(), { suche_id: '110695', sortieren: 'rendite' });
const a501 = r.treffer.find((x) => x.angebot_id === '501');
ok(r.ok && r.anzahl === 3 && a501 && a501.kaufpreis_eur === 150000 && a501.kaltmiete_monat_eur === 600 && a501.bruttorendite_pct === 4.8 && a501.wohnflaeche_m2 === 60, 'Treffer mit Preis, Miete, Fläche und Bruttorendite (600 × 12 / 150.000 = 4,8 Prozent)');
ok(a501.link_angebot === 'https://portal.beispiel.test/expose/501' && a501.link_anfrage === a501.link_angebot && /keine Kontaktdaten/.test(r.hinweis), 'Link zum Inserat, Anfrage über das Inserat (ImmoMetrica liefert keinen eigenen Anfrage-Link)');
ok(a501.adresse === 'Musterweg 3, 12345 Beispielstadt' && a501.objektart === 'ETW', 'Anschrift und Objektart über die Feldzuordnung der App');
ok(r.treffer.find((x) => x.angebot_id === '502').in_dealpilot.objektnummer === '2026-0099', 'schon in DealPilot: mit Objektnummer');
ok(r.treffer[0].bruttorendite_pct >= r.treffer[1].bruttorendite_pct, 'sortieren nach Rendite');
ok(!PORTAL.test(JSON.stringify(r)), 'keine Portalnamen in der Antwort');
ok(r.kontingent && r.kontingent.limit === 600 && r.kontingent.genutzt === 158 && r.nur_lesen === undefined, 'Kontingent aus dem Zählerkopf mitgeliefert (Stand 158 von 600)');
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
ok(!PORTAL.test(JSON.stringify(v)), 'v6240 · Vorschau der Übernahme ohne Portalnamen (Notiz: Inserat mit Link)');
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
ok(e6.nicht_ausgefuehrt && /nicht abgerufen worden/.test(e6.hinweis) && !e6.naechster_aufruf, 'unbekanntes Angebot (nicht im Cache): Hinweis, nichts angelegt, nichts abgerufen');

console.log('F  Fehler der Schnittstelle');
IM._suchenLeeren();   /* v6240 · Suchliste liegt 15 Minuten im Speicher */
API.fehler = Object.assign(new Error('ImmoMetrica 401'), { status: 401 });
r = await IM.immometrica_treffer(ctx(), {});
ok(r.ok === false && /Zugang ab/.test(r.hinweis), '401: Hinweis, den Schlüssel neu einzutragen');
API.fehler = Object.assign(new Error('ImmoMetrica: zu viele Anfragen'), { status: 429 });
r = await IM.immometrica_treffer(ctx(), { suche_id: '110695', seite: 4 });
ok(r.ok === false && /antwortet gerade nicht/.test(r.hinweis), '429: Hinweis, später erneut');
API.fehler = null;

console.log('G  v6240 · Kontingent, Deckel, Cache, Rückfrage');
/* G1 · Deckel rein (Limit 600: Grenze 570 = 95 Prozent, Connector 120 = 20 Prozent, Seite bis 50) */
const S = (g) => ({ bekannt: true, limit: 600, genutzt: g });
const C = (g) => ({ genutzt: g });
let p = KON.pruefen(S(519), C(0), 50);
ok(p.erlaubt && p.grenze_gesamt === 570 && p.deckel_connector === 120, 'knapp unter: 519 genutzt + bis zu 50 = 569 von 570 → erlaubt');
p = KON.pruefen(S(520), C(0), 50);
ok(p.erlaubt, 'genau bis an die Grenze: 520 + 50 = 570 → erlaubt (nie darüber)');
p = KON.pruefen(S(521), C(0), 50);
ok(!p.erlaubt && p.grund === 'gesamt_moeglich', 'einer zu viel: 521 + 50 = 571 → gesperrt (könnte über 95 Prozent)');
p = KON.pruefen(S(570), C(0), 0);
ok(!p.erlaubt && p.grund === 'gesamt', 'genau an der Grenze (570 von 600) → gesperrt, auch ohne mögliche neue Angebote');
p = KON.pruefen(S(569), C(0), 1);
ok(p.erlaubt, '569 + 1 = 570 → erlaubt');
p = KON.pruefen(S(100), C(70), 50);
ok(p.erlaubt, 'Connector knapp unter: 70 + 50 = 120 von 120 → erlaubt');
p = KON.pruefen(S(100), C(71), 50);
ok(!p.erlaubt && p.grund === 'connector_moeglich', 'Connector 71 + 50 = 121 → gesperrt');
p = KON.pruefen(S(100), C(120), 0);
ok(!p.erlaubt && p.grund === 'connector', 'Connector genau am Deckel (120) → gesperrt');
p = KON.pruefen({ bekannt: false, limit: null }, C(0), 50);
ok(p.erlaubt && p.genutzt === null && p.limit === 600 && p.limit_angenommen === true, 'Stand unbekannt (neuer Monat): erlaubt, Limit 600 angenommen und so gekennzeichnet');
ok(!/[–;]/.test(KON.text(KON.pruefen(S(158), C(12), 50))) && /bis zu 50 neue Angebote/.test(KON.text(KON.pruefen(S(158), C(12), 50))) && /Stand 158 von 600/.test(KON.text(KON.pruefen(S(158), C(12), 50))),
  'Text: ' + KON.text(KON.pruefen(S(158), C(12), 50)));
ok(Object.values(KON.GRUND_TEXT).every((t) => !/[–;]/.test(t)), 'Sperrtexte ohne „–“ und „;“');

/* G2 · Cache-Treffer zählt nicht */
const verbrauch = () => { const v = KDB.verbrauch.get(U1 + '|' + KON.monat(UHR.jetzt)); return v ? v.genutzt : 0; };
const abrufe = () => API.aufrufe.filter((x) => x[0] === 'treffer').length;
const vorV = verbrauch(), vorA = abrufe();
r = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695' }, BASIS)).ergebnis;
ok(r.ok && r.aus_cache === true && r.gezaehlt === 0 && abrufe() === vorA && verbrauch() === vorV && r.treffer.length === 3,
  'gleiche Abfrage innerhalb 24 Stunden: aus DealPilot, kein Abruf, nichts gebucht (Cache-Treffer zählt nicht)');
ok(!r.naechster_aufruf && !r.bestaetigung_noetig, 'Cache-Treffer braucht keine Rückfrage');

/* G3 · Rückfrage mit Verbrauch und Token, Abruf erst nach dem Ja, Buchung aus dem Zählerkopf */
KDB.auto = false;
KDB.kont = { kontingent: { limit: 600, genutzt: 158 }, quelle: 'app', am: new Date(UHR.jetzt).toISOString() };
const a0 = abrufe();
let q = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', neuer_als_id: '502' }, BASIS)).ergebnis;
ok(q.bestaetigung_noetig && q.naechster_aufruf && /^dpb[a-z]{40}$/.test(q.naechster_aufruf.arguments.bestaetigung) && abrufe() === a0,
  'neue Abfrage ohne Schalter: Rückfrage mit Einmal-Token, NICHTS abgerufen');
ok(/bis zu 50 neue Angebote/.test(q.frage) && /Stand 158 von 600/.test(q.frage) && /von höchstens 120/.test(q.frage), 'Rückfrage nennt den Verbrauch: ' + q.frage.slice(0, 160));
ok(q.vorschau && q.vorschau.ergebnis && q.vorschau.ergebnis.art === 'immometrica' && q.vorschau.ergebnis.kontingent.deckel_connector === 120, 'Rückfrage trägt den Kontingent-Stand für die Ansicht');
const md = require(B('services/mcp/eingabe.js')).markdown(Object.assign({ art: 'aktion' }, q));
ok(/Rückfrage zum Kontingent/.test(md) && /NICHTS abgerufen/.test(md), 'Text ohne Ansicht: Rückfrage mit Kontingent');
const vor3 = verbrauch();
imo.getResults = ((alt) => async (t, sid, seite, filter) => { const x = await alt(t, sid, seite, filter); x.kontingent = { limit: 600, genutzt: 159 }; return x; })(imo.getResults);
let q2 = (await W.aufrufen(z, 'immometrica_angebote', q.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(q2.ok && q2.aus_cache === false && abrufe() === a0 + 1, 'mit Token: genau ein Abruf');
ok(q2.gezaehlt === 1 && q2.gezaehlt_aus_kopf === true && verbrauch() === vor3 + 1, 'gebucht wird, was ImmoMetrica zählt: 159 minus 158 = 1 (Zählerkopf)');
ok(KDB.kont.kontingent.genutzt === 159 && KDB.kont.quelle === 'connector', 'neuer Stand je Konto gemerkt (dieselbe Zählung wie App und Abgleich)');
const q3 = (await W.aufrufen(z, 'immometrica_angebote', q.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(abrufe() === a0 + 1 && (q3.ok !== true || q3.aus_cache === true), 'derselbe Token zweimal: kein zweiter Abruf (höchstens die Seite aus dem Cache)');
const q4 = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', neuer_als_id: '502' }, BASIS)).ergebnis;
ok(q4.ok && q4.aus_cache && abrufe() === a0 + 1, 'danach dieselbe Abfrage: aus dem Cache');

/* G4 · Sperren ohne Abruf */
KDB.kont = { kontingent: { limit: 600, genutzt: 570 }, quelle: 'abgleich', am: new Date(UHR.jetzt).toISOString() };
KDB.auto = true;
const a5 = abrufe();
let g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', seite: 2 }, BASIS)).ergebnis;
ok(g.ok === false && g.nicht_ausgefuehrt && g.kontingent_gesperrt === 'gesamt' && !g.naechster_aufruf && abrufe() === a5 && /95 Prozent/.test(g.hinweis), '95 Prozent erreicht: gesperrt, auch mit Schalter, kein Abruf, kein Token');
KDB.kont = { kontingent: { limit: 600, genutzt: 200 }, quelle: 'app', am: new Date(UHR.jetzt).toISOString() };
KDB.verbrauch.set(U1 + '|' + KON.monat(UHR.jetzt), { genutzt: 120, abrufe: 9 });
g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', seite: 2 }, BASIS)).ergebnis;
ok(g.ok === false && g.kontingent_gesperrt === 'connector' && abrufe() === a5 && /20 Prozent/.test(g.hinweis), 'Connector-Deckel erreicht (120 von 120): gesperrt, kein Abruf');
g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695' }, BASIS)).ergebnis;
ok(g.ok && g.aus_cache && abrufe() === a5, 'auch am Deckel: Cache der letzten 24 Stunden geht weiter');
KDB.verbrauch.set(U1 + '|' + KON.monat(UHR.jetzt), { genutzt: 71, abrufe: 5 });
g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', neuer_als_id: '1' }, BASIS)).ergebnis;
ok(g.ok === false && g.kontingent_gesperrt === 'connector_moeglich' && abrufe() === a5, 'Connector 71 + bis zu 50: gesperrt');
g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', seite: 2 }, BASIS)).ergebnis;
ok(g.ok && abrufe() === a5 + 1, 'Seite 2 einer Suche mit 3 Treffern kann nichts Neues zählen (moeglich 0): mit Schalter abgerufen');
KDB.verbrauch.set(U1 + '|' + KON.monat(UHR.jetzt), { genutzt: 0, abrufe: 0 });

/* G5 · Cache läuft nach 24 Stunden ab */
UHR.jetzt += 25 * 3600 * 1000;
KDB.auto = false;
g = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695' }, BASIS)).ergebnis;
ok(g.bestaetigung_noetig && abrufe() === a5 + 1, 'nach 25 Stunden: neue Rückfrage statt Cache');
const u = (await W.aufrufen(z, 'immometrica_uebernehmen', { suche_id: '110695', angebot_id: '502' }, BASIS)).ergebnis;
ok(u.nicht_ausgefuehrt && /nicht abgerufen worden/.test(u.hinweis) && abrufe() === a5 + 1, 'Übernahme nach Ablauf: Hinweis auf immometrica_angebote, kein eigener Abruf');
UHR.jetzt -= 25 * 3600 * 1000;

/* G6 · Einzelinserat, Kontingent, Schalter, Recht */
const a7 = abrufe();
const ein = (await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', angebot_id: '501' }, BASIS)).ergebnis;
ok(ein.ok && ein.ansicht === 'angebot' && ein.angebot.angebot_id === '501' && ein.angebot.energieklasse === 'C' && abrufe() === a7 && !PORTAL.test(JSON.stringify(ein)), 'Einzelinserat aus dem Cache, ohne Abruf, ohne Portalnamen');
const kt = (await W.aufrufen(z, 'immometrica_kontingent', {}, BASIS)).ergebnis;
ok(kt.ok && kt.kontingent.grenze_gesamt === 570 && kt.kontingent.deckel_connector === 120 && kt.regel.cache_stunden === 24 && abrufe() === a7, 'immometrica_kontingent: Stand, Grenze, Deckel, ohne Abruf');
const s1 = (await W.aufrufen(z, 'immometrica_abruf_automatik', { an: true }, BASIS)).ergebnis;
ok(s1.bestaetigung_noetig && s1.naechster_aufruf && !KDB.autoGesetzt.length && /Deckel|20 Prozent/.test(s1.frage), 'Schalter: Rückfrage mit den Deckeln, nichts gesetzt');
const s2 = (await W.aufrufen(z, 'immometrica_abruf_automatik', s1.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(s2.ok && KDB.autoGesetzt.length === 1 && KDB.autoGesetzt[0] === true, 'Schalter: mit Token gesetzt (dp_imo_mcp_auto am Konto)');
const R = require(B('services/mcpRechte.js'));
ok(R.gruppe('immometrica_angebote', 'schreiben') === 'lesen' && R.darf('immometrica_angebote', 'schreiben', { lesen: true, schreiben: false }) && !R.darf('immometrica_abruf_automatik', 'schreiben', { lesen: true, schreiben: false }),
  'Recht: Angebote abrufen mit mcp_lesen (Rückfrage nur wegen des Kontingents), Schalter mit mcp_schreiben');
const SRC = require('node:fs').readFileSync(B('services/mcp/immometrica.js'), 'utf8');
ok(!/_finden\(/.test(SRC) && (SRC.match(/getResults\(/g) || []).length === 1, 'genau EINE Abrufstelle für Ergebnisseiten im Connector (hinter Cache, Deckel und Rückfrage)');
/* Gegenprobe: ohne Deckel würde 570 abgerufen */
const echt = KON.pruefen;
KON.pruefen = () => ({ erlaubt: true, limit: 600, genutzt: 570, grenze_gesamt: 570, deckel_connector: 120, connector_genutzt: 0, moeglich: 50 });
KDB.kont = { kontingent: { limit: 600, genutzt: 570 }, quelle: 'abgleich', am: new Date(UHR.jetzt).toISOString() };
KDB.auto = true;
const a8 = abrufe();
await W.aufrufen(z, 'immometrica_angebote', { suche_id: '110695', seite: 3 }, BASIS);
ok(abrufe() === a8 + 1, 'Gegenprobe: mit ausgeschaltetem Deckel wird abgerufen (der Deckel ist es, der oben sperrt)');
KON.pruefen = echt;


console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
