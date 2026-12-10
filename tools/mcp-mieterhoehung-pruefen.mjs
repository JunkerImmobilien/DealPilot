#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-mieterhoehung-pruefen.mjs — v6240 · Mietpotenzial und Mieterhöhung über den Connector (services/mcp/mieterhoehung.js)
   Ohne Datenbank und ohne Netz. ECHT sind: der Rechenkern (js/mietpotenzial-kern.js über rechenkerne.qcKerne(), mit den gespiegelten
   Landesverordnungen kappungsgrenzen.json), QcAuswertung.vglAusMs, das Tor (mcpWerkzeuge.aufrufen, bestaetigung.js), die Ansicht
   (services/mcp/eingabe.js, ui/eingabe.html). Ersetzt sind Datenbank (Objekte im Speicher) und die Mietspiegel-Route (feste Antwort).
   A  Werkzeuge   B  Objekt (ETW): zulässig = Kern zulaessig (Kappung 15 % Bielefeld, Vergleichsmiete), Sperrfrist, Ziel
   C  Ziel: eigene Zielmiete nie unter Ist (v6210), Vorschlag nie unter zulässig, Neuvermietung mit Bremse
   D  MFH: je Wohnung, leer, Staffel, Summen   E  Eintragen: Grenzen, Rückfrage mit Token, genau einmal, Form der App-Liste, Version
   F  Kundentexte ohne „–“ und „;“   G  Ansicht und Text   H  Gegenproben
   L  --live NUR Staging (tools/mcp-eingabe-pruefen.live.cjs im Container), --imo-live zusätzlich ImmoMetrica echt (höchstens 3 Abrufe)
   Aufruf: node tools/mcp-mieterhoehung-pruefen.mjs [--live [--imo-live]]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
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
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const M = require(B('services/mcp/mieterhoehung.js'));
const EG = require(B('services/mcp/eingabe.js'));
const V = require(B('services/mcp/visuell.js'));
const KANAL = require(B('services/mcpKanal.js'));
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
const K = require(B('services/rechenkerne.js')).qcKerne();
const Km = K.DpMietpotenzial;

/* ── erfundene Objekte (Musterwerte, keine echten Anschriften) ── */
const U1 = '11111111-1111-4111-8111-111111111111';
const ETW = 'aaaaaaaa-1111-4111-8111-111111111111', MFH = 'aaaaaaaa-2222-4222-8222-222222222222';
const DB = {
  [ETW]: { version: 4, seq_no: '2026-0007', data: { str: 'Musterweg', hnr: '3', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '75', baujahr: '1985', nkm: '600',
    mv_letzte_erhoehung: '2026-03-01', mv_letzte_erhoehung_betrag: '40' } },
  [MFH]: { version: 9, seq_no: '2026-0008', data: { str: 'Testallee', hnr: '5', plz: '33602', ort: 'Bielefeld', objart: 'MFH', wfl: '200', baujahr: '1965', einheiten: '3', nkm: '1500',
    _mfh: JSON.stringify({ einheiten: [
      { nr: '1', lage: 'EG links', wfl: '60', ist: '420', status: 'vermietet', mv_letzte_erhoehung: '2024-01-01' },
      { nr: '2', lage: 'EG rechts', wfl: '70', ist: '', status: 'leer' },
      { nr: '3', lage: 'OG', wfl: '70', ist: '600', status: 'vermietet', mv_art: 'staffel', erhoehungen: [{ id: 'erh-alt', datum: '2025-01-01', art: 'staffel', von: 580, auf: 600 }] }] }) } }
};
const SCHREIB = [];
const query = async (sql, p) => {
  if (/SELECT id, seq_no, version, data FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && p[1] === U1 ? { rows: [{ id: p[0], seq_no: o.seq_no, version: o.version, data: o.data }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^UPDATE objects SET data/.test(sql)) {
    const o = DB[p[0]]; if (!o || p[1] !== U1 || o.version !== p[3]) return { rows: [], rowCount: 0 };
    o.data = JSON.parse(p[2]); o.version++; SCHREIB.push(p[0]); return { rows: [{ version: o.version }], rowCount: 1 };
  }
  return { rows: [], rowCount: 0 };
};
/* Mietspiegel-Route: feste Antwort (oben 9,10, Mittel 8,20 €/m²), AGS Bielefeld */
/* v6510d · die Route wird mit DERSELBEN Abfrage wie die App gefragt (Kern msMerkmalPaare/msFlaechePaare), hier mitgeschrieben */
const MS = { aufrufe: 0, ziel: null, abfragen: [] };
const qc = { _deps: () => ({ faktorOhne: async () => null }) };
let KERNE = () => K;
M._setzeDeps({ query: query, qc: () => qc, ags: async () => '05711000',
  msRoute: async (uid, paare) => { MS.aufrufe++; MS.abfragen.push(paare); return { werte: { oben: 9.1, mittel: 8.2 }, ziel_maximum: MS.ziel }; }, kerne: () => KERNE(), heute: () => '2026-12-06', appLink: (c, w) => 'https://app.staging.dealpilot.immo/?obj=' + w.obj });
const BASIS = 'https://app.staging.dealpilot.immo';
const ctx = () => ({ userId: U1, zugangId: 7, kanal: 'mcp', basis: BASIS, merkeObjekt() {} });
const z = { user_id: U1, zugang_id: 7, kanal: 'mcp', zustand: {} };
const STRICH = /[–—;]/;
function texte(o, aus) { aus = aus || []; if (typeof o === 'string') aus.push(o); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'link' && k !== 'url') texte(o[k], aus); }); return aus; }

console.log('A  Werkzeuge');
const L = W.liste();
const t1 = L.find((x) => x.name === 'mieterhoehung_berechnen'), t2 = L.find((x) => x.name === 'mieterhoehung_eintragen');
ok(t1 && W.finde('mieterhoehung_berechnen').stufe === 'lesen' && t1.annotations.readOnlyHint === true, 'mieterhoehung_berechnen: lesen');
ok(t2 && W.finde('mieterhoehung_eintragen').stufe === 'schreiben' && typeof require(B('services/mcp/bestaetigung.js')).VORSCHAU.mieterhoehung_eintragen === 'function' && t2.inputSchema.properties.bestaetigung, 'mieterhoehung_eintragen: schreiben, Vorschau ist das Werkzeug ohne bestaetigt (mit Versionsbindung), Einmal-Token');
ok([t1, t2].every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description)), 'Wann nehmen / Wann nicht');
const R = require(B('services/mcpRechte.js'));
ok(R.gruppe('mieterhoehung_berechnen', 'lesen') === 'lesen' && R.gruppe('mieterhoehung_eintragen', 'schreiben') === 'schreiben', 'Rechte: berechnen mit mcp_lesen, eintragen mit mcp_schreiben');

console.log('B  Objekt (ETW): Kern, Kappung, Vergleichsmiete, Sperrfrist');
let r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
const w = r.wohnungen[0];
const soll = Km.zulaessig({ ist: 600, wfl: 75, vgl_qm: 9.1, kappung_pct: 15, letzte: '2026-03-01', letzte_betrag: '40', mv_art: '', heute: '2026-12-06' });
ok(r.ok && r.art === 'mietleiter' && w.kappung.pct === 15 && /Bielefeld|Mieterschutzverordnung/.test(w.kappung.text), 'Kappungsgrenze 15 % aus der Landesverordnung (Bielefeld)');
ok(w.vergleichsmiete.qm === 9.1 && /oberer/.test(w.vergleichsmiete.herkunft), 'Vergleichsmiete aus dem Mietspiegel, oberer Spannenwert (Vorgabe ms_wahl oben)');
ok(w.zulaessig.monat === Math.round(soll.miete_monat * 100) / 100 && w.zulaessig.monat === 682.5 && w.zulaessig.grund === 'vergleichsmiete', 'zulässig = Kern zulaessig: 9,10 × 75 = 682,50 € (Kappung 690 € läge höher)');
ok(w.zulaessig.verlangbar_ab === soll.termine.verlangbar_ab && w.zulaessig.verlangbar_ab === '2027-03' && w.zulaessig.wirksam_ab === '2027-06' && w.zulaessig.sperrfrist === true,
  'Sperrfrist aus der letzten Erhöhung (03/2026): verlangbar ab 03/2027, wirksam ab 06/2027 (§ 558 Abs. 1, § 558b)');
ok(w.mietpreisbremse.gilt === true && w.ziel && w.ziel.monat === Math.round(9.1 * 1.1 * 75 * 100) / 100, 'Ziel bei Neuvermietung: Bremse gilt, Vergleichsmiete plus 10 % = ' + w.ziel.monat + ' €');
ok(r.summe.ist_monat === 600 && r.summe.zulaessig_monat === 682.5 && r.summe.plus_zulaessig_jahr === 990, 'Summen: +82,50 € im Monat, +990 € im Jahr');
ok(r.spaeter_verlangbar.length === 1 && !r.jetzt_verlangbar.length, 'jetzt nicht verlangbar, später ja');

console.log('C  Ziel: eigene Zielmiete und Vorschlag');
DB[ETW].data.zb_ziel_qm = '7';
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
/* v7380 · gewollt geändert (Marcel 10.12.2026, Ist ≤ Soll ≤ Zielbild): die eigene Zielmiete hebt der Kern nicht nur auf die heutige Miete
   (zielmieteBremse, v6210), sondern das Zielbild auf das Soll (zielbildReihe): 682,50 € statt 600 €, der Satz bei Neuvermietung bleibt 600 €. */
ok(r.wohnungen[0].ziel.herkunft === 'eigene Zielmiete' && r.wohnungen[0].ziel.monat === 682.5 && r.wohnungen[0].ziel.neu_monat === 600 && r.wohnungen[0].ziel.unter_ist === true
  && r.wohnungen[0].ziel.angehoben === true && /Mieterhöhung im Bestand bringt mehr/.test(r.wohnungen[0].ziel.text) && !/[;–]/.test(r.wohnungen[0].ziel.text),
  'eigene Zielmiete 7 €/m² unter Ist (8 €/m²): Neuvermietung zählt mit der heutigen Miete (v6210), das Zielbild nie unter dem Soll 682,50 € (v7380)');
DB[ETW].data.zb_ziel_qm = '12';
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
ok(r.wohnungen[0].ziel.herkunft === 'eigene Zielmiete' && r.wohnungen[0].ziel.qm === 10.01 && r.wohnungen[0].ziel.gekappt === true, 'eigene Zielmiete 12 €/m² über der Bremse: auf 10,01 €/m² begrenzt (Vergleichsmiete × 1,10)');
delete DB[ETW].data.zb_ziel_qm;
MS.ziel = { neu_max_qm: 8.4, bremse_gilt: true, texte: ['zulässig', 'Maximum bei Neuvermietung'] };
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
ok(r.wohnungen[0].ziel.angehoben === true && r.wohnungen[0].ziel.monat === 682.5, 'Vorschlag 8,40 €/m² läge unter der zulässigen Miete: angehoben, das Ziel liegt nie darunter (potenzial.js v3750)');
MS.ziel = null;

console.log('D  MFH: je Wohnung');
r = await M.mieterhoehung_berechnen(ctx(), { id: MFH });
const [w1, w2, w3] = r.wohnungen;
ok(r.wohnungen.length === 3 && w1.nr === '1' && w2.status === 'leer' && w3.zulaessig.grund === 'vertrag', 'drei Wohnungen: vermietet, leer, Staffel');
const s1 = Km.zulaessig({ ist: 420, wfl: 60, vgl_qm: 9.1, kappung_pct: 15, letzte: '2024-01-01', heute: '2026-12-06' });
ok(w1.zulaessig.monat === Math.round(s1.miete_monat * 100) / 100 && w1.zulaessig.monat === 483 && w1.zulaessig.grund === 'kappung' && w1.zulaessig.verlangbar_sofort === true,
  'Wohnung 1: Kappung 15 % (420 → 483 €) unter der Vergleichsmiete (546 €), verlangbar sofort');
ok(w2.zulaessig.monat === null && w2.ziel && w2.ziel.gilt === 'ab der Neuvermietung', 'Wohnung 2 leer: keine Erhöhung, Ziel ab der Neuvermietung');
ok(/Staffel/.test(w3.zulaessig.text) && w3.zulaessig.monat === 600, 'Wohnung 3 Staffel: keine Erhöhung nach § 558 (Text des Kerns)');
ok(r.summe.ist_monat === 1020 && r.summe.zulaessig_monat === 1083, 'Summen über die Wohnungen (heute 1.020 €, zulässig 1.083 €)');
ok(MS.aufrufe > 0, 'Vergleichsmiete je Wohnungsgröße über die Mietspiegel-Route (Abfrage wie die App)');
{ /* v6510d · je Wohnung wfl = Wohnungsgröße mit Zahl der erfassten Wohnungen, nie wfl_objekt daneben (bis v6510 ging die Wohnung als ganzes Objekt) */
  const mfh = MS.abfragen.filter((q) => q.some(([k]) => k === 'wfl'));
  ok(mfh.length > 0 && MS.abfragen.every((q) => !(q.some(([k]) => k === 'wfl') && q.some(([k]) => k === 'wfl_objekt'))), 'Abfrage je Wohnung: wfl und einheiten wie die App, kein wfl_objekt daneben (v6510d)');
}
r = await M.mieterhoehung_berechnen(ctx(), { id: MFH, einheit: '1' });
ok(r.wohnungen.length === 1 && r.wohnungen[0].nr === '1', 'einheit: nur diese Wohnung');
r = await M.mieterhoehung_berechnen(ctx(), { id: 'bbbbbbbb-1111-4111-8111-111111111111' });
ok(r.ok === false && r.gefunden === false, 'fremdes bzw. unbekanntes Objekt: nichts');

/* v6310 · Stand der nächsten Erhöhung je Vertragsart (Kern erhoehungStand, dieselbe Regel wie der Jahresabgleich), „ohne Erhöhung weiter“ */
console.log('V  Nächste Erhöhung: § 558, Staffel, Index, ohne Erhöhung weiter (v6310)');
ok(w3.naechste_erhoehung && w3.naechste_erhoehung.art === 'staffel' && w3.naechste_erhoehung.stand === 'fehlt', 'Staffel ohne Termin: Stand fehlt (' + (w3.naechste_erhoehung && w3.naechste_erhoehung.text) + ')');
ok(w1.naechste_erhoehung && w1.naechste_erhoehung.art === '558' && w1.naechste_erhoehung.stand === 'offen' && w1.naechste_erhoehung.neue_miete === 483, '§ 558 mit Luft: offen, neue Miete 483 € wie zulässig');
const MFH2 = 'aaaaaaaa-3333-4333-8333-333333333333', ETW2 = 'aaaaaaaa-4444-4444-8444-444444444444';
DB[MFH2] = { version: 1, seq_no: '2026-0009', data: Object.assign({}, DB[MFH].data, { _mh_verzicht: { '1': { am: '2026-12-06', bis: '2027-12-06', grund: 'langjähriger Mieter' } },
  _mfh: JSON.stringify({ einheiten: [
    { nr: '1', lage: 'EG links', wfl: '60', ist: '420', status: 'vermietet', mv_letzte_erhoehung: '2024-01-01' },
    { nr: '3', lage: 'OG', wfl: '70', ist: '600', status: 'vermietet', mv_art: 'staffel', mv_naechste_anpassung: '2026-05-01', mv_erhoehung_wert: '20', mv_erhoehung_art: 'betrag', mv_rhythmus_jahre: '1',
      erhoehungen: [{ id: 'erh-alt', datum: '2025-01-01', art: 'staffel', von: 580, auf: 600 }] }] }) }) };
DB[ETW2] = { version: 1, seq_no: '2026-0010', data: Object.assign({}, DB[ETW].data, { mv_art: 'index', mv_letzte_erhoehung: '2026-03-01' }) };
r = await M.mieterhoehung_berechnen(ctx(), { id: MFH2 });
const v1 = r.wohnungen[0].naechste_erhoehung, v3 = r.wohnungen[1].naechste_erhoehung;
ok(v1.stand === 'verzichtet' && v1.erledigt === true && v1.ohne_erhoehung_bis === '2027-12-06' && /langjähriger Mieter/.test(v1.text), 'ohne Erhöhung weiter bis 06.12.2027: erledigt, Grund im Text');
ok(r.ohne_erhoehung_weiter.length === 1 && r.ohne_erhoehung_weiter[0].nr === '1', 'Liste ohne_erhoehung_weiter nennt Wohnung 1');
ok(v3.art === 'staffel' && v3.stand === 'offen' && v3.neue_miete === 620 && v3.termin === '2026-05-01', 'Staffel fällig seit 01.05.2026: offen, neue Miete 600 + 20 = 620 €');
ok(r.wohnungen[1].zulaessig.grund === 'vertrag', 'Staffel: § 558 bleibt ausgeschlossen (§ 557a Abs. 2)');
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW2 });
const vi = r.wohnungen[0].naechste_erhoehung;
ok(vi.art === 'index' && vi.stand === 'kommt' && vi.termin === '2027-01-01' && vi.neue_miete === null && r.wohnungen[0].zulaessig.grund === 'vertrag',
  'Index, letzte Anpassung 03/2026: Erklärung frühestens 01/2027 (§ 557b), Höhe nicht erfunden, § 558 ausgeschlossen');
ok(texte([v1, v3, vi]).every((t) => !STRICH.test(t)), 'Texte der nächsten Erhöhung ohne „–“ und „;“');
delete DB[MFH2]; delete DB[ETW2];

console.log('E  Eintragen');
let e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: ETW, auf: 700 }, BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && !e.naechster_aufruf && /höchstens 682,5 €/.test(e.hinweis) && !SCHREIB.length, 'über der zulässigen Miete: abgewiesen, kein Token, nichts geschrieben');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: ETW, auf: 680, datum: '01.01.2027' }, BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && !e.naechster_aufruf && /Frühestens wirksam ab 01\.06\.2027/.test(e.hinweis), 'vor dem frühesten Termin: abgewiesen mit Termin');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: MFH, auf: 480 }, BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && /mehrere Wohnungen/.test(e.hinweis), 'MFH ohne einheit: Rückfrage nach der Wohnung');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: MFH, einheit: '3', auf: 650 }, BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && /Staffel/.test(e.hinweis), 'Staffel mit § 558: abgewiesen');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: ETW, auf: 680 }, BASIS)).ergebnis;
ok(e.bestaetigung_noetig && /^dpb[a-z]{40}$/.test(e.naechster_aufruf.arguments.bestaetigung) && !SCHREIB.length, 'gültig: Rückfrage mit Einmal-Token, nichts geschrieben');
ok(/von 600 € auf 680 €/.test(e.frage) && /01\.06\.2027/.test(e.frage) && /geplant/.test(e.frage), 'Rückfrage nennt alt, neu und den frühesten Termin (als geplant): ' + e.frage);
const e2 = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
const eintr = DB[ETW].data._erhoehungen;
ok(e2.ok && SCHREIB.length === 1 && Array.isArray(eintr) && eintr.length === 1, 'mit Token: genau einmal geschrieben');
ok(eintr[0].datum === '2027-06-01' && eintr[0].art === '558' && eintr[0].von === 600 && eintr[0].auf === 680 && /^erh-20270601-/.test(eintr[0].id) && eintr[0].am && /geplant/.test(eintr[0].beleg),
  'Eintrag in der Form der App-Liste (mieterhoehungen.js eintragAus): Datum, Art, von, auf, Beleg');
ok(!('_erhoehungen_geplant' in DB[ETW].data) && DB[ETW].data.nkm === '600', 'nie in _erhoehungen_geplant (gehört ViVi), Ist-Miete unverändert');
const e3 = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(e3.ok !== true && SCHREIB.length === 1, 'derselbe Token zweimal: nichts geschrieben');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: MFH, einheit: '1', auf: 480, beleg: 'Verlangen vom 05.12.2026' }, BASIS)).ergebnis;
DB[MFH].version++;   /* jemand speichert dazwischen in der App */
const e4 = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(e4.ok !== true && SCHREIB.length === 1 && /seit der Rückfrage geändert/.test(e4.hinweis), 'Objekt zwischen Rückfrage und Ja geändert (Version): nichts geschrieben');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: MFH, einheit: '1', auf: 480, beleg: 'Verlangen vom 05.12.2026' }, BASIS)).ergebnis;
const e5 = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
const mfh = JSON.parse(DB[MFH].data._mfh);
ok(e5.ok && typeof DB[MFH].data._mfh === 'string' && mfh.einheiten[0].erhoehungen.length === 1 && mfh.einheiten[0].erhoehungen[0].auf === 480 && mfh.einheiten[0].erhoehungen[0].beleg === 'Verlangen vom 05.12.2026',
  'MFH: an der Wohnung (erhoehungen), _mfh bleibt Text wie gespeichert');
ok(mfh.einheiten[2].erhoehungen.length === 1 && mfh.einheiten[2].erhoehungen[0].id === 'erh-alt', 'andere Wohnungen unverändert');

console.log('F  Kundentexte');
r = await M.mieterhoehung_berechnen(ctx(), { id: MFH });
const tx = texte(r).filter((t) => STRICH.test(t));
ok(!tx.length, 'Mietleiter ohne „–“, „—“ und „;“' + (tx.length ? ': ' + tx[0].slice(0, 120) : ''));
ok(!STRICH.test(EG.markdown(r)), 'Text der Mietleiter ohne „–“ und „;“');
ok(!STRICH.test(W.finde('mieterhoehung_berechnen').beschreibung.replace(/§§/g, '')) && !STRICH.test(W.finde('mieterhoehung_eintragen').beschreibung), 'Beschreibungen ohne „–“ und „;“');

console.log('G  Ansicht und Text');
const md = EG.markdown(r);
ok(/## Mietleiter/.test(md) && /\| Wohnung \| heute \| zulässig/.test(md) && /Summe im Monat/.test(md) && /keine Rechtsberatung/.test(md), 'Text ohne Ansicht: Tabelle Wohnung, heute, zulässig, Termin, Ziel')
const lt = V.listeErgaenzen(W.liste()).find((x) => x.name === 'mieterhoehung_berechnen');
ok(lt._meta.ui.resourceUri === EG.UI_URI, 'tools/list: Ansicht ' + EG.UI_URI);
const ant = V.antwort('mieterhoehung_berechnen', r, {});
ok(ant.structuredContent.art === 'mietleiter' && ant.content[0].text === md, 'tools/call: Text zuerst, structuredContent für die Ansicht');
const html = fs.readFileSync(B('services/mcp/ui/eingabe.html'), 'utf8');
ok(/function mietleiter\(/.test(html) && /mieterhoehung_eintragen/.test(html) && /b-zul/.test(html), 'Ansicht: Mietleiter mit Balken heute, zulässig, Ziel, Eintragen über die Rückfrage');

console.log('H  Gegenproben');
KERNE = () => Object.assign({}, K, { DpMietpotenzial: Object.assign({}, Km, { zulaessig: (p) => Object.assign(Km.zulaessig(p), { miete_monat: 999 }) }) });
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
ok(r.wohnungen[0].zulaessig.monat === 999, 'Gegenprobe: ein anderer Kern ändert das Ergebnis (gerechnet wird im Kern, nicht hier)');
KERNE = () => K;
const kAlt = Km.zielmieteBremse;
DB[ETW].data.zb_ziel_qm = '7';
const ohneReihe = (p) => ({ ziel: p.neu > 0 ? p.neu : null, soll: p.soll, ziel_angehoben: false, hinweise: [] });   /* v7380 · Regel aus */
KERNE = () => Object.assign({}, K, { DpMietpotenzial: Object.assign({}, Km, { zielmieteBremse: (p) => kAlt(Object.assign({}, p, { ist_qm: null })), zielbildReihe: ohneReihe }) });
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
ok(r.wohnungen[0].ziel.monat < 600, 'Gegenprobe: ohne ist_qm (vor v6210) und ohne zielbildReihe läge die eigene Zielmiete unter der heutigen Miete');
KERNE = () => Object.assign({}, K, { DpMietpotenzial: Object.assign({}, Km, { zielbildReihe: ohneReihe }) });
r = await M.mieterhoehung_berechnen(ctx(), { id: ETW });
ok(r.wohnungen[0].ziel.monat === 600 && r.wohnungen[0].ziel.monat < r.wohnungen[0].zulaessig.monat, 'Gegenprobe v7380: ohne zielbildReihe läge das Zielbild (600 €) unter dem Soll (682,50 €)');
KERNE = () => K; delete DB[ETW].data.zb_ziel_qm;

/* ── L · --live NUR Staging, im Container (tools/mcp-eingabe-pruefen.live.cjs per stdin), --imo-live: ImmoMetrica echt, höchstens 3 Abrufe ── */
if (process.argv.includes('--live')) {
  const { spawnSync } = await import('node:child_process');
  console.log('L  Staging: Liste, Ansicht, geführte Eingabe, Mietleiter, Eintrag, ImmoMetrica' + (process.argv.includes('--imo-live') ? ' (echt, höchstens 3 Abrufe)' : ''));
  const code = 'globalThis.IMO_LIVE = ' + (process.argv.includes('--imo-live') ? 'true' : 'false') + ';\n' + fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-eingabe-pruefen.live.cjs'), 'utf8');
  const r = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 900000 });
  const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
  for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
  if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
