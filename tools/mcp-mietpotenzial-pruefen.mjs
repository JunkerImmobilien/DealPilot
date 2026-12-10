#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-mietpotenzial-pruefen.mjs — v6460 · Mietpotenzial je Einheit und im Portfolio (services/mcp/mietpotenzial.js, ui/mietpotenzial.html)
   Ohne Datenbank und ohne Netz. ECHT sind: der Rechenkern (js/mietpotenzial-kern.js über rechenkerne.qcKerne(), Landesverordnungen
   kappungsgrenzen.json), mieterhoehung.js rechnen/leiter, das Bestätigungstor (mcpWerkzeuge.aufrufen, bestaetigung.js), Ansicht und Text.
   Ersetzt: Datenbank (Objekte im Speicher) und die Mietspiegel-Route (oben 9,10, Mittel 8,20 €/m²).
   A  Werkzeuge, Rechte, Ansicht in tools/list   B  Einheiten (MFH): Karte je Wohnung = Kern, Potenzial, Farbe, Summe
   C  Kappungsgrenze 15 % und 20 %   D  Sperrfrist und Termin   E  Investorensicht und Mittelwert
   F  Portfolio: nur Bestand, Sortierung, Filter jetzt möglich   G  Setzen nur über das Tor, nie über der zulässigen Miete
   H  keine Mieternamen   I  Kundentexte   J  Ansicht (headless im vm)   K  Gegenproben
   L  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): hell und dunkel bei 720 und 390 px, kein Überlauf, Logo, Übernehmen
      nur mit Rückfrage und „Ja, vormerken“ (Host antwortet wie das Tor), Sortierung und Filter im Portfolio
   M  --live NUR Staging (tools/mcp-mietpotenzial-pruefen.live.cjs im Container): Demokonto, MFH 2026-039, Schreibtest mit Zurücksetzen
   Aufruf: node tools/mcp-mietpotenzial-pruefen.mjs [--ohne-browser] [--live] [--bilder=Dateien/MCP/ansichten-v6460]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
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
const MP = require(B('services/mcp/mietpotenzial.js'));
const V = require(B('services/mcp/visuell.js'));
const KANAL = require(B('services/mcpKanal.js'));
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
const K = require(B('services/rechenkerne.js')).qcKerne();
const Km = K.DpMietpotenzial;
const HEUTE = '2026-12-07';
const r2 = (x) => Math.round(x * 100) / 100;

/* ── erfundene Objekte (Musterwerte, keine echten Anschriften, erfundener Mietername nur für die Probe H) ── */
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const MFH = 'aaaaaaaa-2222-4222-8222-222222222222', ETW = 'aaaaaaaa-1111-4111-8111-111111111111', DORF = 'aaaaaaaa-5555-4555-8555-555555555555';
const ANKAUF = 'aaaaaaaa-6666-4666-8666-666666666666', VERLOREN = 'aaaaaaaa-7777-4777-8777-777777777777', FREMD = 'aaaaaaaa-8888-4888-8888-888888888888';
const MIETER = 'Erika Beispielmieterin';
const DB = {
  [MFH]: { user: U1, version: 3, seq_no: '2026-0039', data: { str: 'Musterweg', hnr: '3', plz: '33602', ort: 'Bielefeld', objart: 'MFH', wfl: '250', baujahr: '1965', einheiten: '4', _deal_won: true,
    _mfh: JSON.stringify({ einheiten: [
      { nr: '1', lage: 'EG links', wfl: '60', ist: '420', status: 'vermietet', mv_letzte_erhoehung: '2024-01-01', mieter: MIETER },
      { nr: '2', lage: 'EG rechts', wfl: '70', ist: '', status: 'leer' },
      { nr: '3', lage: 'OG', wfl: '70', ist: '600', status: 'vermietet', mv_art: 'staffel', erhoehungen: [{ id: 'erh-alt', datum: '2025-01-01', art: 'staffel', von: 580, auf: 600 }] },
      { nr: '4', lage: 'DG', wfl: '50', ist: '400', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01', mieter_name: MIETER }] }) } },
  [ETW]: { user: U1, version: 4, seq_no: '2026-0007', data: { str: 'Musterweg', hnr: '5', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '75', baujahr: '1985', nkm: '600', _deal_won: 'true',
    mv_letzte_erhoehung: '2026-03-01', mv_letzte_erhoehung_betrag: '40' } },
  [DORF]: { user: U1, version: 1, seq_no: '2026-0011', data: { str: 'Feldweg', hnr: '1', plz: '32609', ort: 'Musterdorf', objart: 'EFH', wfl: '100', baujahr: '1975', nkm: '600', _deal_won: true,
    mv_letzte_erhoehung: '2022-01-01' } },
  [ANKAUF]: { user: U1, version: 1, seq_no: '2026-0012', data: { str: 'Kaufweg', hnr: '9', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '60', baujahr: '1990', nkm: '400' } },
  [VERLOREN]: { user: U1, version: 1, seq_no: '2026-0013', data: { str: 'Altweg', hnr: '2', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '60', baujahr: '1990', nkm: '400', _deal_won: true, _deal_lost: true } },
  [FREMD]: { user: U2, version: 1, seq_no: '2026-0001', data: { str: 'Fremdweg', hnr: '1', plz: '33602', ort: 'Bielefeld', objart: 'ETW', wfl: '60', baujahr: '1990', nkm: '400', _deal_won: true } }
};
const SCHREIB = [];
const query = async (sql, p) => {
  if (/SELECT id, seq_no, version, data FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && p[1] === o.user ? { rows: [{ id: p[0], seq_no: o.seq_no, version: o.version, data: o.data }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/SELECT id, seq_no, data FROM objects WHERE user_id = \$1/.test(sql)) {
    const l = Object.keys(DB).filter((id) => DB[id].user === p[0]).map((id) => ({ id: id, seq_no: DB[id].seq_no, data: JSON.stringify(DB[id].data) }));
    return { rows: l, rowCount: l.length };
  }
  if (/^UPDATE objects SET data/.test(sql)) {
    const o = DB[p[0]]; if (!o || p[1] !== o.user || o.version !== p[3]) return { rows: [], rowCount: 0 };
    o.data = JSON.parse(p[2]); o.version++; SCHREIB.push(p[0]); return { rows: [{ version: o.version }], rowCount: 1 };
  }
  return { rows: [], rowCount: 0 };
};
/* Mietspiegel-Route: feste Antwort, AGS nach PLZ (33602 Bielefeld 15 %, 32609 Hüllhorst 20 %) */
/* v6510d · Route über msRoute (Abfrage wie die App, Kern msMerkmalPaare/msFlaechePaare) */
const qc = { _deps: () => ({ faktorOhne: async () => null }) };
let KERNE = () => K;
M._setzeDeps({ query: query, qc: () => qc, ags: async (d) => (String(d.plz) === '32609' ? '05770016' : '05711000'),
  msRoute: async () => ({ werte: { oben: 9.1, mittel: 8.2 } }), kerne: () => KERNE(), heute: () => HEUTE, appLink: (c, w) => 'https://app.staging.dealpilot.immo/?obj=' + w.obj });
/* v7290 · Ort und Vergleich fest (die echte Zusammenstellung prüft L), Download wie im Werkzeug */
const OV = { ort: { kappungsgrenze: { pct: 15 }, mietpreisbremse: { gilt: false, bis: null }, mietspiegel: { art: 'einfach', text: 'einfacher Mietspiegel (§ 558c BGB)' } },
  karten: [{ art: 'zensus', titel: 'Zensus 2022, fortgeschrieben', eur_qm: 6.9, wert_text: '6,9 €/m²', herkunft: 'Bestandsmieten laut Zensus 2022' }] };
const DLS = [];
MP._setzeDeps({ query: query, appLink: (c, w) => 'https://app.staging.dealpilot.immo/?obj=' + w.obj, ortsvergleich: async () => OV,
  download: (u, puf, name, mime) => { DLS.push({ u, puf, name, mime }); return { token: 'tok' + DLS.length, gueltig_bis: '2026-12-10T12:00:00Z' }; } });
const BASIS = 'https://app.staging.dealpilot.immo';
const ctx = (u) => ({ userId: u || U1, zugangId: 7, kanal: 'mcp', basis: BASIS, merkeObjekt() {} });
const z = { user_id: U1, zugang_id: 7, kanal: 'mcp', zustand: {} };
const STRICH = /[–—;]/;
function texte(o, aus) { aus = aus || []; if (typeof o === 'string') aus.push(o); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'link' && k !== 'url') texte(o[k], aus); }); return aus; }

console.log('A  Werkzeuge');
const L = W.liste();
const t1 = L.find((x) => x.name === 'mietpotenzial_objekt'), t2 = L.find((x) => x.name === 'mietpotenzial_portfolio');
ok(t1 && t2 && W.finde('mietpotenzial_objekt').stufe === 'lesen' && W.finde('mietpotenzial_portfolio').stufe === 'lesen', 'beide Werkzeuge gelistet, Stufe lesen');
ok([t1, t2].every((t) => t.annotations && t.annotations.readOnlyHint === true && t.annotations.destructiveHint === false), 'annotations: nur lesend');
ok([t1, t2].every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description)), 'Wann nehmen / Wann nicht');
ok(Object.values(t1.inputSchema.properties).every((p) => p.description) && Object.values(t2.inputSchema.properties).every((p) => p.description), 'jeder Parameter beschrieben');
const R = require(B('services/mcpRechte.js'));
ok(R.gruppe('mietpotenzial_objekt', 'lesen') === 'lesen' && R.gruppe('mietpotenzial_portfolio', 'lesen') === 'lesen', 'Rechte: mcp_lesen');
const LE = V.listeErgaenzen(L);
ok(['mietpotenzial_objekt', 'mietpotenzial_portfolio'].every((nm) => { const t = LE.find((x) => x.name === nm); return t._meta.ui.resourceUri === MP.UI_URI && t._meta['openai/outputTemplate'] === MP.UI_URI; }), 'tools/list: Ansicht ' + MP.UI_URI);
const res = V.ressourceLesen(MP.UI_URI, BASIS);
ok(res && /<title>DealPilot Mietpotenzial<\/title>/.test(res.contents[0].text) && /id="dp-stil"/.test(res.contents[0].text) && res.contents[0].mimeType === 'text/html;profile=mcp-app', 'Ressource lesbar, mit DealPilot-Stil und Brücke (ansichtStil)');
ok(V.RESSOURCEN.some((x) => x.uri === MP.UI_URI), 'Ressource in resources/list');

console.log('B  Einheiten (MFH): Karte je Wohnung');
let r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
const [k1, k2, k3, k4] = r.einheiten;
ok(r.ok && r.art === 'mietpotenzial' && r.mfh === true && r.einheiten.length === 4 && k1.titel === 'Wohnung 1' && k1.lage === 'EG links' && k1.wfl_m2 === 60, 'vier Karten, je Wohnung Nummer, Lage, Fläche');
const s1 = Km.zulaessig({ ist: 420, wfl: 60, vgl_qm: 9.1, kappung_pct: 15, letzte: '2024-01-01', heute: HEUTE });
ok(k1.zulaessig_monat === r2(s1.miete_monat) && k1.zulaessig_monat === 483 && k1.potenzial_monat === 63 && k1.potenzial_jahr === 756, 'Wohnung 1: zulässig = Kern (Kappung 420 → 483 €), Potenzial 63 € im Monat, 756 € im Jahr');
ok(k1.ist_qm === 7 && k1.vergleichsmiete.oberwert_qm === 9.1 && k1.vergleichsmiete.mittel_qm === 8.2 && /oberer/.test(k1.vergleichsmiete.herkunft), 'Ist 7,00 €/m², Vergleichsmiete Mittel 8,20 und oben 9,10 mit Herkunft');
const s4 = Km.zulaessig({ ist: 400, wfl: 50, vgl_qm: 9.1, kappung_pct: 15, letzte: '2023-01-01', heute: HEUTE });
ok(k4.zulaessig_monat === r2(s4.miete_monat) && k4.zulaessig_monat === 455 && k4.grund === 'vergleichsmiete', 'Wohnung 4: Vergleichsmiete bindet (9,10 × 50 = 455 €, Kappung läge bei 460 €)');
ok(k2.farbe === 'leer' && k2.setzen === null && k2.potenzial_monat === 0 && k2.neuvermietung && k2.neuvermietung.gilt === 'ab der Neuvermietung', 'Wohnung 2 leer: kein Potenzial nach § 558, kein Übernehmen, Neuvermietung');
ok(k3.grund === 'vertrag' && k3.setzen === null && k3.potenzial_monat === 0 && k3.farbe === 'keins', 'Wohnung 3 Staffel: kein § 558, kein Übernehmen');
ok(k1.farbe === 'hoch' && k4.farbe === 'hoch' && MP.farbe({ status: 'vermietet', art: 'wohnen', ist_monat: 1000, potenzial_monat: 50 }) === 'mittel' && MP.farbe({ status: 'vermietet', art: 'wohnen', ist_monat: 1000, potenzial_monat: 10 }) === 'gering',
  'Farbe nach Potenzial: hoch ab 10 %, mittel ab 3 %, gering darunter');
ok(r.summe.potenzial_monat === 118 && r.summe.potenzial_jahr === 1416 && r.summe.ist_monat === 1420 && r.summe.mit_potenzial === 2 && r.summe.einheiten === 4, 'Summe oben: +118 € im Monat, +1.416 € im Jahr, 2 von 4 Einheiten');
const mh = await M.mieterhoehung_berechnen(ctx(), { id: MFH });
ok(r.summe.zulaessig_monat === mh.summe.zulaessig_monat && r.summe.ist_monat === mh.summe.ist_monat, 'Summe gleich der Mietleiter (mieterhoehung_berechnen), keine zweite Rechnung');
r = await MP.mietpotenzial_objekt(ctx(), { id: ETW });
ok(r.mfh === false && r.einheiten.length === 1 && r.einheiten[0].titel === 'Objekt' && r.einheiten[0].setzen && r.einheiten[0].setzen.einheit === undefined, 'ETW: eine Einheit, Übernehmen ohne Wohnungsnummer');
r = await MP.mietpotenzial_objekt(ctx(), { id: FREMD });
ok(r.ok === false && r.gefunden === false, 'fremdes Objekt: nichts');
r = await MP.mietpotenzial_objekt(ctx(), { id: 'kein-uuid' });
ok(r.ok === false && /objekte_liste/.test(r.hinweis), 'falsche id: Hinweis');

console.log('C  Kappungsgrenze 15 % und 20 %');
r = await MP.mietpotenzial_objekt(ctx(), { id: DORF });
const d1 = r.einheiten[0];
const sD = Km.zulaessig({ ist: 600, wfl: 100, vgl_qm: 9.1, kappung_pct: 20, letzte: '2022-01-01', heute: HEUTE });
ok(d1.kappung_pct === 20 && /20 %/.test(d1.kappung_text), 'Gemeinde ohne Verordnung: 20 % (§ 558 Abs. 3 Satz 1)');
ok(d1.zulaessig_monat === r2(sD.miete_monat) && d1.zulaessig_monat === 720 && d1.grund === 'kappung', 'zulässig = Kern: 600 × 1,20 = 720 € (Vergleichsmiete 910 € läge höher)');
ok((await MP.mietpotenzial_objekt(ctx(), { id: MFH })).einheiten[0].kappung_pct === 15, 'Bielefeld: 15 % aus der Landesverordnung');

console.log('D  Sperrfrist und Termin');
r = await MP.mietpotenzial_objekt(ctx(), { id: ETW });
const e1 = r.einheiten[0];
ok(e1.jetzt_moeglich === false && e1.verlangbar_ab === '2027-03' && e1.wirksam_ab === '2027-06' && e1.sperrfrist === true, 'letzte Erhöhung 03/2026: verlangbar ab 03/2027, wirksam ab 06/2027, nicht jetzt');
ok(e1.setzen.datum === '2027-06' && e1.setzen.auf === e1.zulaessig_monat && e1.setzen.werkzeug === 'mieterhoehung_eintragen', 'Übernehmen: zulässige Miete zum frühesten Termin');
ok(/verlangbar ab 03\/2027, wirksam ab 06\/2027/.test(e1.termin_text) && r.summe.jetzt_monat === 0, 'Termintext, jetzt möglich 0 €');
ok(k1.jetzt_moeglich === true && /jetzt verlangbar/.test(k1.termin_text), 'Wohnung 1: Sperrfrist vorbei, jetzt verlangbar');

console.log('E  Investorensicht und Mittelwert');
const v4 = Km.zulaessig({ ist: 400, wfl: 50, vgl_qm: 8.2, kappung_pct: 15, letzte: '2023-01-01', heute: HEUTE });
ok(k4.mit_mittelwert && k4.mit_mittelwert.monat === r2(v4.miete_monat) && k4.mit_mittelwert.monat === 410 && k4.mit_mittelwert.plus_monat === 10 && /Keine Aussage, was rechtlich durchsetzbar ist/.test(k4.mit_mittelwert.einordnung) && !('vorsichtig' in k4), 'v7400 mit_mittelwert (hieß vorsichtig), mit Einordnung ohne Urteil: derselbe Kern mit dem Mittelwert (8,20 × 50 = 410 €), +10 €');
ok(k4.zulaessig_monat > k4.mit_mittelwert.monat, 'Grenze bleibt der Oberwert mit Kappungspfad, der Mittelwert steht nur daneben');
ok(k4.neuvermietung && k4.neuvermietung.monat === r2(9.1 * 1.1 * 50) && /plus 10 %/.test(k4.neuvermietung.herkunft), 'Neuvermietung: Oberwert × 1,10 bei Mietpreisbremse (' + k4.neuvermietung.monat + ' €)');
r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
ok(/Investoren-Hochrechnung/.test(r.kennzeichnung) && /Mittelwert/.test(r.kennzeichnung) && r.rechtlich === 'Allgemeine Information, keine Rechtsberatung.', 'gekennzeichnet als Investoren-Hochrechnung, Hinweis keine Rechtsberatung');
ok(/§ 558a/.test(r.offen) && /Schreiben erstellen/.test(r.offen) && /bestätigung/i.test(r.offen) && !/keinen Brief/.test(r.offen), 'v6510: das Mieterhöhungsverlangen erstellt DealPilot als PDF (mieterhoehung_schreiben, nach Bestätigung)');
DB[ETW].data.zb_vgl_qm = '8,5';
r = await MP.mietpotenzial_objekt(ctx(), { id: ETW });
ok(r.einheiten[0].vergleichsmiete.eigene_angabe === true && r.einheiten[0].mit_mittelwert === null, 'eigene Vergleichsmiete: kein Mittelwert-Zusatz');
delete DB[ETW].data.zb_vgl_qm;

console.log('F  Portfolio');
let p = await MP.mietpotenzial_portfolio(ctx(), {});
ok(p.ok && p.ansicht === 'portfolio' && p.objekte_im_bestand === 3 && p.objekte_gerechnet === 3, 'nur Bestand (gewonnen, nicht verloren), nur eigene Objekte: 3');
ok(!p.einheiten.some((k) => k.objekt_id === ANKAUF || k.objekt_id === VERLOREN || k.objekt_id === FREMD), 'Ankauf, verloren und fremd nicht in der Liste');
ok(p.einheiten.length === 4 && p.einheiten.every((k) => k.potenzial_monat > 0.01), 'nur Einheiten mit Potenzial (4)');
ok(p.einheiten.every((k, i, a) => i === 0 || a[i - 1].potenzial_monat >= k.potenzial_monat) && p.einheiten[0].objekt_id === DORF, 'sortiert nach Potenzial, größtes zuerst (Dorf +120 €)');
ok(p.summe.potenzial_monat === r2(120 + 63 + 55 + p.einheiten.find((k) => k.objekt_id === ETW).potenzial_monat), 'Summe über alle Einheiten');
p = await MP.mietpotenzial_portfolio(ctx(), { sortieren: 'termin' });
ok(p.einheiten[p.einheiten.length - 1].objekt_id === ETW && p.einheiten.slice(0, 3).every((k) => k.jetzt_moeglich), 'nach Termin: jetzt möglich zuerst, ETW (06/2027) zuletzt');
p = await MP.mietpotenzial_portfolio(ctx(), { nur_jetzt: true });
ok(p.einheiten.length === 3 && p.einheiten.every((k) => k.jetzt_moeglich) && p.summe.einheiten_mit_potenzial === 4, 'Filter jetzt möglich: 3 von 4, Summe bleibt über alle');
ok(p.objekte.length === 3 && p.objekte[0].summe.potenzial_monat >= p.objekte[1].summe.potenzial_monat, 'je Objekt die Summe, sortiert');
p = await MP.mietpotenzial_portfolio(ctx(U2), {});
ok(p.ok && p.objekte_im_bestand === 1 && p.einheiten.every((k) => k.objekt_id === FREMD), 'anderes Konto sieht nur sein Objekt');

console.log('G  Setzen nur über das Bestätigungstor');
r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
const s = r.einheiten[3].setzen;
const args = { id: MFH, einheit: s.einheit, auf: s.auf };
if (s.datum) args.datum = s.datum;
let e = (await W.aufrufen(z, 'mieterhoehung_eintragen', args, BASIS)).ergebnis;
ok(e.bestaetigung_noetig && e.naechster_aufruf && /^dpb[a-z]{40}$/.test(e.naechster_aufruf.arguments.bestaetigung) && !SCHREIB.length, 'Übernehmen: erst die Rückfrage mit Einmal-Token, nichts geschrieben');
ok(/Wohnung 4/.test(e.frage) && /400 €/.test(e.frage) && /455 €/.test(e.frage), 'Rückfrage nennt Wohnung, alt und neu: ' + e.frage);
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', Object.assign({}, args, { bestaetigt: true }), BASIS)).ergebnis;
ok(!SCHREIB.length && e.bestaetigung_noetig, 'bestaetigt:true ohne Token: kein Schreiben (wie ein erster Aufruf)');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', Object.assign({}, args, { auf: s.auf + 1 }), BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && !e.naechster_aufruf && /höchstens/.test(e.hinweis) && !SCHREIB.length, 'nie über der zulässigen Miete: abgewiesen, kein Token');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', { id: ETW, auf: r2(600 + 10), datum: '01.01.2027' }, BASIS)).ergebnis;
ok(e.nicht_ausgefuehrt && !e.naechster_aufruf && /Frühestens wirksam/.test(e.hinweis) && !SCHREIB.length, 'nie vor dem Termin der Sperrfrist: abgewiesen');
e = (await W.aufrufen(z, 'mieterhoehung_eintragen', args, BASIS)).ergebnis;
const ja = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
const nach = JSON.parse(DB[MFH].data._mfh).einheiten;
ok(ja.ok === true && SCHREIB.length === 1 && nach[3].erhoehungen && nach[3].erhoehungen.length === 1 && nach[3].erhoehungen[0].auf === 455 && nach[3].erhoehungen[0].von === 400, 'nach dem Ja: genau einmal an Wohnung 4 eingetragen (400 → 455 €)');
ok(nach[0].erhoehungen === undefined && nach[3].ist === '400', 'andere Wohnungen und die Ist-Miete unverändert');
const nochmal = (await W.aufrufen(z, 'mieterhoehung_eintragen', e.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(nochmal.ok !== true && SCHREIB.length === 1, 'derselbe Token zweimal: nichts geschrieben');
r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
ok(r.einheiten[3].setzen === null && r.einheiten[3].jetzt_moeglich === false && r.einheiten[3].vorgemerkt && r.einheiten[3].vorgemerkt.auf === 455 && /eingetragen/.test(r.einheiten[3].vorgemerkt.text),
  'nach dem Eintrag: Wohnung 4 vorgemerkt (455 € ab ' + (r.einheiten[3].vorgemerkt && r.einheiten[3].vorgemerkt.ab) + '), kein zweites Übernehmen, nicht mehr jetzt möglich');

console.log('H  Keine Mieternamen');
const roh = JSON.stringify(await MP.mietpotenzial_objekt(ctx(), { id: MFH })) + JSON.stringify(await MP.mietpotenzial_portfolio(ctx(), {}));
ok(roh.indexOf(MIETER) < 0 && !/"mieter(_name)?"/.test(roh), 'kein Mietername und kein Feld mieter in Objekt und Portfolio');
ok(MP.markdown(await MP.mietpotenzial_objekt(ctx(), { id: MFH })).indexOf(MIETER) < 0, 'auch nicht im Text');

console.log('I  Kundentexte');
r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
p = await MP.mietpotenzial_portfolio(ctx(), {});
const tx = texte(r).concat(texte(p)).filter((t) => STRICH.test(t));
ok(!tx.length, 'ohne „–“, „—“ und „;“' + (tx.length ? ': ' + tx[0].slice(0, 120) : ''));
ok(!STRICH.test(MP.markdown(r)) && !STRICH.test(MP.markdown(p)), 'Text ohne „–“ und „;“');
ok(!STRICH.test(t1.description) && !STRICH.test(t2.description), 'Beschreibungen ohne „–“ und „;“');
/* v7290 · Zensus 2022 fortgeschrieben ist amtliche Statistik und wird als Herkunft genannt (Marcel 10.12.2026, Nachtrag B.1), Anbieter nie */
const QUELLEN = /ImmobilienScout|Immowelt|Sprengnetter|PriceHubble|ImmoMetrica|Destatis/i;
const html = fs.readFileSync(B('services/mcp/ui/mietpotenzial.html'), 'utf8');
ok(!QUELLEN.test(JSON.stringify(r) + JSON.stringify(p) + MP.markdown(r) + html.replace(/<!--[\s\S]*?-->/g, '')), 'keine Datenquellen-Namen');
ok(!/\d+,\d\d\s*€\s*(im|pro|\/)\s*Monat.{0,20}(Paket|Abo)|Kontingent kostet/i.test(html + t1.description + t2.description), 'keine Produktpreise');

console.log('J  Ansicht (im vm, ohne Host)');
const sk = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
function dom() {
  const el = () => ({ innerHTML: '', textContent: '', className: '', style: {}, children: [], appendChild(c) { this.children.push(c); return c; }, remove() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return el(); }, querySelectorAll() { return []; }, closest() { return null; } });
  const app = el();
  const doc = { getElementById: (id) => (id === 'app' ? app : null), createElement: el, addEventListener() {}, removeEventListener() {}, body: el(), documentElement: { scrollHeight: 100, scrollWidth: 100, setAttribute() {} } };
  const win = { addEventListener() {}, parent: { postMessage() {} } };
  const c = { window: win, document: doc, setTimeout: () => 0, Promise, Number, String, Math, JSON, Object, Array, isFinite };
  win.window = win;
  vm.runInNewContext(sk, c);
  return { app, win };
}
const d = dom();
d.win.__mietpotenzialZeigen(r);
const hO = d.app.innerHTML;
ok(/Wohnung 1/.test(hO) && /Wohnung 4/.test(hO) && /einheit hoch/.test(hO) && /einheit leer/.test(hO) && /Übernehmen: 483,00 €/.test(hO), 'Objekt: Karte je Wohnung, farbig, Übernehmen mit Betrag');
ok(/Potenzial im Monat/.test(hO) && /\+118 €/.test(hO) && /INVESTOR/.test(hO) && /keine Rechtsberatung/.test(hO), 'Summe oben, Kennzeichnung Investor, keine Rechtsberatung');
ok(/Kappungsgrenze/.test(hO) && /Frühester Termin/.test(hO) && /Vergleichsmiete/.test(hO) && /Mittel 8,20/.test(hO), 'je Karte Kappung, Termin, Vergleichsmiete Mittel und oben');
ok(hO.indexOf(MIETER) < 0, 'kein Mietername in der Ansicht');
d.win.__mietpotenzialZeigen(p);
const hP = d.app.innerHTML;
ok(/Mietpotenzial im Portfolio/.test(hP) && /nach Termin/.test(hP) && /nur jetzt möglich/.test(hP) && /Einheiten ansehen/.test(hP), 'Portfolio: Liste, Sortierung, Filter, Sprung zu den Einheiten');
ok(/mieterhoehung_eintragen/.test(sk) && /bestaetigung_noetig/.test(sk) && /naechster_aufruf/.test(sk) && /Ja, vormerken/.test(sk), 'Übernehmen ruft mieterhoehung_eintragen, schreibt erst mit naechster_aufruf nach „Ja, vormerken“');
ok(!/bestaetigt\s*:\s*true/.test(sk), 'die Ansicht setzt nie selbst bestaetigt:true');
const ant = V.antwort('mietpotenzial_objekt', r, {});
ok(ant.structuredContent.art === 'mietpotenzial' && /## Mietpotenzial/.test(ant.content[0].text), 'tools/call: Text (Markdown) zuerst, structuredContent für die Ansicht');
ok(/\| Einheit \| Fläche \| Heute \| Vergleichsmiete \| Kappung \| Zulässig \| Potenzial \| Termin \|/.test(MP.markdown(r)) && /\| Objekt \| Einheit \|/.test(MP.markdown(p)), 'Text ohne Ansicht: Tabelle je Einheit bzw. Portfolio');
/* Übernehmen in der Ansicht: der erste Aufruf kommt ohne bestaetigt, der zweite ist genau naechster_aufruf */
{
  const auf = [];
  const d2 = dom();
  d2.win.openai = { callTool: async (nm, a) => { auf.push({ nm, a }); return auf.length === 1 ? { bestaetigung_noetig: true, frage: 'Soll?', naechster_aufruf: { name: nm, arguments: Object.assign({}, a, { bestaetigt: true, bestaetigung: 'dpbtoken' }) } } : { ok: true, hinweis: 'Eingetragen.' }; } };
  d2.win.__mietpotenzialSetzen(MFH, r.einheiten[0], 'Musterweg 3', null);
  await new Promise((x) => setImmediate(x));
  ok(auf.length === 1 && auf[0].nm === 'mieterhoehung_eintragen' && auf[0].a.auf === 483 && auf[0].a.einheit === '1' && !('bestaetigt' in auf[0].a), 'Übernehmen: erster Aufruf ohne bestaetigt, nur Rückfrage (Dialog wartet auf Ja)');
}

/* ── L · Browser (vor K: dort schreibt die Gegenprobe direkt) ── */
const BSP = { objekt: await MP.mietpotenzial_objekt(ctx(), { id: MFH }), portfolio: await MP.mietpotenzial_portfolio(ctx(), {}), etw: await MP.mietpotenzial_objekt(ctx(), { id: ETW }) };
const bilderArg = (process.argv.find((a) => a.startsWith('--bilder=')) || '').slice(9);
async function browser() {
  console.log('L  Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = V.ressourceLesen(MP.UI_URI, BASIS).contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  /* Der Host antwortet auf tools/call mieterhoehung_eintragen wie das Tor: erst Rückfrage, mit Token dann ausgeführt */
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];window.__aufrufe=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'},hostCapabilities:{}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='tools/call'){const a=m.params.arguments||{};window.__aufrufe.push(m.params);let r;
 if(m.params.name==='mieterhoehung_eintragen'&&!a.bestaetigung)r={bestaetigung_noetig:true,frage:'Soll DealPilot für Wohnung 1 die Mieterhöhung von 420 € auf 483 € eintragen?',naechster_aufruf:{name:'mieterhoehung_eintragen',arguments:Object.assign({},a,{bestaetigt:true,bestaetigung:'dpbprobe'})}};
 else if(m.params.name==='mieterhoehung_eintragen')r={ok:true,hinweis:'Eingetragen in die Liste der Mieterhöhungen.'};
 else r={structuredContent:${JSON.stringify(sc)}};
 return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r.structuredContent?r:{content:[{type:'text',text:JSON.stringify(r)}]}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc)}}},'*');});
</script></body></html>`;
  const ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && BSP[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(BSP[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((x) => web.listen(0, '127.0.0.1', x));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((x) => setTimeout(x, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((x) => ws.addEventListener('open', x));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((x) => { const id = ++cid; warten[id] = x; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const r=d.documentElement;
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',karten:d.querySelectorAll('.einheit').length,hoch:d.querySelectorAll('.einheit.hoch').length,zeilen:d.querySelectorAll('.zeile').length,
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),
logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,b=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&b.width>=60&&b.height>=12})(),
rand:(function(){var e=d.querySelector('.einheit.hoch');return e?getComputedStyle(e).borderLeftColor:''})(),
text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((x) => setTimeout(x, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf') && !!${D}.querySelector('h1')}catch(e){return false}})()`)) break; }
    await new Promise((x) => setTimeout(x, 300));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m;
  }
  async function foto(name, hoehe, breite) {
    if (!bilderArg) return;
    const ziel = path.resolve(WURZEL, bilderArg); fs.mkdirSync(ziel, { recursive: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 5000), deviceScaleFactor: 1, mobile: false });
    await new Promise((x) => setTimeout(x, 250));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/[–;]/.test(m.text)) f.push('Gedankenstrich oder Semikolon im Text'); if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); if (m.text.indexOf(MIETER) >= 0) f.push('Mietername'); return f; };
  const ERW = { objekt: (m) => m.karten === 4 && m.hoch >= 1 && /Musterweg 3/.test(m.h1) && /INVESTOR/.test(m.text) && /keine Rechtsberatung/.test(m.text) && /VORGEMERKT/.test(m.text),
    portfolio: (m) => m.zeilen === 4 && /Mietpotenzial im Portfolio/.test(m.text), etw: (m) => m.karten === 1 && /wirksam ab 06\/2027/.test(m.text) };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(BSP)) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt'));
      await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    const hell = await messen('objekt', 'light', 720), dunkel = await messen('objekt', 'dark', 720);
    ok(hell.bg !== dunkel.bg && /rgb\(63, 165, 108\)/.test(hell.rand), 'Host-Thema wirkt (' + hell.bg + ' / ' + dunkel.bg + '), Karte mit hohem Potenzial grün gerandet (' + hell.rand + ')');
    /* Übernehmen: erst Rückfrage, Fenster, nichts geschrieben. Abbrechen = kein zweiter Aufruf. „Ja, vormerken“ = genau naechster_aufruf */
    await js(`${D}.querySelector('button[data-i="0"]').click()`); await new Promise((x) => setTimeout(x, 400));
    let a = await js('window.__aufrufe');
    const dlg = await js(`(()=>{const x=${D}.querySelector('.dlg');return x?x.innerText:''})()`);
    ok(a.length === 1 && a[0].name === 'mieterhoehung_eintragen' && a[0].arguments.auf === 483 && a[0].arguments.einheit === '1' && !a[0].arguments.bestaetigt && /Soll DealPilot/.test(dlg) && /Ja, vormerken/.test(dlg),
      'Übernehmen: ein Aufruf ohne Bestätigung, Rückfrage im Fenster mit „Ja, vormerken“');
    await foto('uebernehmen-rueckfrage-hell-720', 900, 720);
    await js(`[...${D}.querySelectorAll('.dlg button')].find(b=>b.textContent==='Abbrechen').click()`); await new Promise((x) => setTimeout(x, 300));
    a = await js('window.__aufrufe');
    ok(a.length === 1 && !(await js(`!!${D}.querySelector('.dlg')`)), 'Abbrechen: Fenster zu, kein zweiter Aufruf, nichts geschrieben');
    await js(`${D}.querySelector('button[data-i="0"]').click()`); await new Promise((x) => setTimeout(x, 400));
    await js(`[...${D}.querySelectorAll('.dlg button')].find(b=>b.textContent==='Ja, vormerken').click()`); await new Promise((x) => setTimeout(x, 400));
    a = await js('window.__aufrufe');
    ok(a.length >= 3 && a[2].name === 'mieterhoehung_eintragen' && a[2].arguments.bestaetigung === 'dpbprobe' && a[2].arguments.auf === 483, 'Ja, vormerken: genau der naechster_aufruf mit dem Token des Tors');
    await messen('portfolio', 'light', 720);
    await js(`${D}.querySelector('button[data-s="termin"]').click()`); await new Promise((x) => setTimeout(x, 150));
    const st = await js(`[...${D}.querySelectorAll('.zeile .t')].map(x=>x.textContent)`);
    ok(st && /Musterweg 5/.test(st[st.length - 1]), 'Portfolio nach Termin: ETW (06/2027) zuletzt');
    await js(`(()=>{const c=${D}.getElementById('jetzt');c.checked=true;c.dispatchEvent(new Event('change'))})()`); await new Promise((x) => setTimeout(x, 150));
    const nj = await js(`${D}.querySelectorAll('.zeile').length`);
    ok(nj === 2, 'Filter „nur jetzt möglich“: ' + nj + ' Zeilen (Wohnung 4 vorgemerkt, ETW in der Sperrfrist)');
  } finally { ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log('K  Gegenproben');
KERNE = () => Object.assign({}, K, { DpMietpotenzial: Object.assign({}, Km, { zulaessig: (q) => Object.assign(Km.zulaessig(q), { miete_monat: 999 }) }) });
r = await MP.mietpotenzial_objekt(ctx(), { id: DORF });
ok(r.einheiten[0].zulaessig_monat === 999 && r.einheiten[0].potenzial_monat === 399, 'Gegenprobe: ein anderer Kern ändert Karte und Potenzial (gerechnet wird im Kern)');
KERNE = () => K;
ok(MP.farbe({ status: 'vermietet', art: 'wohnen', ist_monat: 1000, potenzial_monat: 0 }) === 'keins', 'Gegenprobe Farbe: ohne Luft keins');
{
  const vorher = SCHREIB.length;
  const direkt = await M.mieterhoehung_eintragen(ctx(), { id: DORF, auf: 720, bestaetigt: true });
  ok(direkt.ok === true && SCHREIB.length === vorher + 1, 'Gegenprobe: das Werkzeug selbst schreibt mit bestaetigt:true, geschützt wird es allein vom Tor in aufrufen() (G oben)');
}

console.log('L  v7290: Ort, Vergleich mit Herkunft, Stufen je Wohnung, Leerstand, CSV, Knopf');
{
  const OVm = require(B('services/mcp/ortsvergleich.js'));
  r = await MP.mietpotenzial_objekt(ctx(), { id: MFH });
  ok(r.ort && r.ort.kappungsgrenze.pct === 15 && r.ort.mietpreisbremse.gilt === false && r.ort.mietspiegel.art === 'einfach' && r.vergleich.length === 1, 'Ergebnis trägt was am Ort gilt und die Vergleichskarten');
  const w1 = r.einheiten[0];
  ok(w1.stufen && w1.stufen.ist_qm === 7 && w1.stufen.mittel_qm === 8.2 && w1.stufen.oberwert_qm === 9.1 && w1.stufen.maximum_qm > 0 && /Kappungsgrenze/.test(w1.grund_text), 'Stufen je Wohnung fertig: Ist, Mittel, Oberwert, Maximum, Grund in Worten');
  const w2 = r.einheiten[1];
  ok(w2.leerstand && /ist leer/.test(w2.leerstand.text) && /neu rechnen\?$/.test(w2.leerstand.frage) && r.leerstand && r.leerstand.length === 1 && r.leerstand[0].einheit === w2.nr, 'Leerstand erkannt, Hinweis und Frage zum Neurechnen');
  ok(r.einheiten.filter((k) => k.status !== 'leer').every((k) => !k.leerstand), 'Gegenprobe: vermietete Wohnungen ohne Leerstandshinweis');
  ok(r.download && /\/mcp\/datei\/tok\d+$/.test(r.download.link) && DLS.length && /text\/csv/.test(DLS[DLS.length - 1].mime), 'CSV je Wohnung als Download-Link (15 Minuten)');
  const csv = DLS[DLS.length - 1].puf.toString('utf8');
  ok(csv.charCodeAt(0) === 0xFEFF && /"Einheit";"Lage";"Wohnfläche m²"/.test(csv) && /"Wohnung 1";"EG links";60;/.test(csv) && csv.indexOf(MIETER) < 0, 'CSV: Kopf, eine Zeile je Wohnung, deutsches Format, kein Mietername');
  ok(/Was am Ort gilt/.test(MP.markdown(r)) && /\| Einheit \| Ist €\/m² \| Mittel \| Oberwert \| Maximum \| Grund \|/.test(MP.markdown(r)) && /Tabelle je Wohnung als CSV/.test(MP.markdown(r)), 'Text: Ort, Stufen-Tabelle, CSV-Link');
  const d3 = dom(); d3.win.__mietpotenzialZeigen(r); const h3 = d3.app.innerHTML;
  ok(/Was am Ort gilt/.test(h3) && /Kappung 15 %/.test(h3) && /keine Mietpreisbremse/.test(h3) && /einfacher Mietspiegel/.test(h3) && /Zensus 2022, fortgeschrieben/.test(h3), 'Ansicht: Ortskopf oben, Vergleichskarten darunter');
  ok(/Oberwert 9,10/.test(h3) && /Maximum/.test(h3) && /b-max/.test(h3) && /Neu rechnen mit/.test(h3) && /Tabelle als CSV herunterladen/.test(h3), 'Ansicht: Balken je Wohnung, Leerstand mit Knopf, CSV-Knopf');
  ok(/data-l="https:\/\/app\.staging/.test(h3) && !/<a href="https:\/\/app\.staging/.test(h3), 'App-Sprung als Knopf über die Brücke, kein Anker');
  const ohne = Object.assign({}, r, { id: null }); const d4 = dom(); d4.win.__mietpotenzialZeigen(ohne);
  ok(!/Reiter Miete in DealPilot öffnen/.test(d4.app.innerHTML), 'Gegenprobe: ohne Objekt-ID kein Knopf in die App');
  const alles = texte(r).join(' ') + ' ' + MP.markdown(r) + ' ' + h3;
  /* v7400 · erlaubt ist nur die Verneinung „Keine Aussage, was rechtlich durchsetzbar ist“ (Einordnung beim Mittelwert), nie ein Urteil */
  const ohneVerneinung = alles.split('Keine Aussage, was rechtlich durchsetzbar ist').join(' ');
  ok(!/durchsetzbar|eher der Mittelwert|vorsichtige? Wert|realistisch/i.test(ohneVerneinung), 'kein Urteil über Durchsetzbarkeit, nur wie DealPilot rechnet');
  ok(/durchsetzbar|eher der Mittelwert/i.test('Durchsetzbar ist meist eher der Mittelwert'.split('Keine Aussage, was rechtlich durchsetzbar ist').join(' ')), 'Gegenprobe: ein Urteil zur Durchsetzbarkeit würde rot');
  /* echte Zusammenstellung mit festen Antworten */
  const rufe = [];
  OVm._setzeDeps({ ags: async () => ({ ags: '05758012' }), mbJson: async (pfad, q) => { rufe.push(pfad);
    if (pfad === '/schnell/ort') return { mietpreisbremse: { gilt: false }, kappung: { pct: 20 }, einwohner: { gebiet: 'Herford' } };
    if (pfad === '/zensus/fortgeschrieben') return { available: true, qm: 6.71, etikett: 'Gemeinde' };
    if (pfad === '/geocode') return { lat: 52.11, lon: 8.67 };
    if (pfad === '/markt/angebotsmiete') return { verfuegbar: true, median_eur_qm: 7.31, q25_eur_qm: 6.5, q75_eur_qm: 8.2, anzahl: 69, umkreis_m: 2000 };
    return null; }, mietspiegelKopf: async () => ({ art: 'einfach', art_text: 'einfacher Mietspiegel (§ 558c BGB)', stand: '01.01.2025', gueltig_bis: '31.12.2026' }) });
  const ov = await OVm.ortsvergleich({ userId: U1, plz: '32052', ort: 'Herford', str: 'Musterallee', hnr: '1', objart: 'MFH', baujahr: 1965 }, r.einheiten);
  const art = ov.karten.map((k) => k.art).join(',');
  ok(ov.ort.kappungsgrenze.pct === 20 && ov.ort.mietpreisbremse.gilt === false && /frei vereinbar/.test(ov.ort.mietpreisbremse.text) && ov.ort.gemeinde === 'Herford', 'Ort: Kappung 20 %, keine Bremse, frei vereinbar');
  ok(ov.ort.mietspiegel.art === 'einfach' && /einfacher Mietspiegel \(§ 558c BGB\), Stand 01\.01\.2025, gültig bis 31\.12\.2026/.test(ov.ort.mietspiegel.text), 'Art des Mietspiegels mit Stand und Gültigkeit aus der Mietspiegel-Route');
  ok(art === 'vergleichsmiete,zensus,markt,erlaubt', 'Karten: Vergleichsmiete, Zensus, Marktdurchschnitt, was du nehmen darfst (' + art + ')');
  ok(ov.karten.every((k) => k.herkunft && k.herkunft.length > 8), 'jede Karte trägt ihre Herkunft');
  const kt = JSON.stringify(ov);
  ok(!/scout|immowelt|geomap|immometrica|pricehubble|sprengnetter|realestatepilot/i.test(kt) && !STRICH.test(kt.replace(/\\u[0-9a-f]{4}/g, '')), 'keine Anbieter, kein Gedankenstrich, kein Semikolon');
  ok(/Aktueller Marktdurchschnitt/.test(kt) && /69 Angeboten/.test(kt) && /Mittlere Hälfte|mittlere Hälfte/.test(kt), 'Angebotsmarkt als aktueller Marktdurchschnitt mit Anzahl');
  ok(OVm.mietspiegelArt('qualifizierter Mietspiegel 2025').art === 'qualifiziert' && OVm.mietspiegelArt('DealPilot-Näherung (Stufe N)').art === 'keiner', 'Art des Mietspiegels aus der Herkunft');
  OVm._setzeDeps({ ags: async () => ({ ags: '05758012' }), mbJson: async (pfad) => (pfad === '/markt/angebotsmiete' ? { verfuegbar: false } : (pfad === '/geocode' ? { lat: 1, lon: 1 } : null)) });
  const ov2 = await OVm.ortsvergleich({ plz: '32052', ort: 'Herford' }, r.einheiten);
  ok(ov2.karten.find((k) => k.art === 'markt').eur_qm === null && !ov2.karten.some((k) => k.art === 'zensus'), 'Gegenprobe: ohne Angebote kein Marktwert, ohne Zensus keine Zensuskarte');
}

/* ── N · v7310 · Annahme ohne Datum, Mieten aus dem Einlese-Vorgang ohne Objekt, Leerstand im Quick-Check ── */
{
  console.log('N  v7310: Annahme ohne Datum der letzten Erhöhung, Vorgang ohne Objekt, Leerstand im Quick-Check');
  const QM = require(B('services/mcp/qcMieten.js'));
  const VG = '99999999-1111-4111-8111-999999999999', VG_ALT = '99999999-2222-4222-8222-999999999999', VG_FREMD = '99999999-3333-4333-8333-999999999999';
  const liste = [
    { nr: '1', lage: 'EG links', nutzung: 'wohnen', wfl_m2: 60, kaltmiete_eur: 420, status: 'vermietet', vertragsart: 'unbefristet', mieter: MIETER },
    { nr: '2', lage: 'EG rechts', nutzung: 'wohnen', wfl_m2: 70, kaltmiete_eur: 0, status: 'leer' },
    { nr: '3', lage: 'OG', nutzung: 'wohnen', wfl_m2: 70, kaltmiete_eur: 600, status: 'vermietet', vertragsart: 'staffel', letzte_erhoehung: '01.01.2025' },
    { nr: '4', lage: 'DG', nutzung: 'wohnen', wfl_m2: 50, kaltmiete_eur: 400, status: 'vermietet', letzte_erhoehung: '01.01.2023' },
    { nr: 'G1', lage: 'Hof', nutzung: 'garage', wfl_m2: 18, kaltmiete_eur: 50, status: 'vermietet' }];
  const gehalten = liste.map(QM.zeileHalten).filter(Boolean);
  ok(gehalten.length === 5 && !JSON.stringify(gehalten).includes(MIETER) && Object.keys(gehalten[0]).every((k) => QM.FELDER.includes(k)), 'Mieterliste am Vorgang: nur Wohnungsfelder, kein Mietername');
  const felder = [['str', 'Musterweg'], ['hnr', '3'], ['plz', '33602'], ['ort', 'Bielefeld'], ['baujahr', '1965'], ['objart', 'MFH']].map(([f, w]) => ({ feld: f, werte: [{ wert: w }] }));
  const VGDB = { [VG]: { user: U1, ergebnis: { felder, dateien: [{ nr: 2, typ: 'mietaufstellung', einheiten_liste: gehalten }] } },
    [VG_ALT]: { user: U1, ergebnis: { felder, dateien: [{ nr: 1, typ: 'mietaufstellung' }] } },
    [VG_FREMD]: { user: U2, ergebnis: { felder, dateien: [{ nr: 1, typ: 'mietaufstellung', einheiten_liste: gehalten }] } } };
  QM._setzeDeps({ query: async (sql, p) => { const v = VGDB[p[0]]; return /FROM mcp_einlesen/.test(sql) && v && v.user === p[1] ? { rows: [{ id: p[0], status: 'fertig', ergebnis: JSON.stringify(v.ergebnis) }], rowCount: 1 } : { rows: [], rowCount: 0 }; } });
  const vor = SCHREIB.length;
  const rv = await MP.mietpotenzial_objekt(ctx(), { einlesen_vorgang: VG });
  ok(rv.ok !== false && rv.ohne_objekt === true && rv.einheiten.length === 4 && SCHREIB.length === vor, 'ohne Objekt: vier Wohnungen aus der Mieterliste (Garage nicht), nichts gespeichert');
  const w1 = rv.einheiten.find((k) => String(k.nr) === '1'), w2 = rv.einheiten.find((k) => String(k.nr) === '2'), w4 = rv.einheiten.find((k) => String(k.nr) === '4');
  ok(w1.annahme && w1.annahme.letzte_erhoehung_fehlt === true && /Annahme/.test(w1.annahme.text) && !w4.annahme && !w2.annahme, 'Annahme nur bei Wohnung 1 (Datum fehlt), nicht bei Wohnung 4 (Datum da) und nicht bei leer');
  ok(rv.summe.annahmen === 1 && /Annahme/.test(MP.markdown(rv)) && /, Annahme/.test(MP.markdown(rv)), 'Summe zählt die Annahme, Text weist sie aus');
  ok(w2.leerstand && w2.leerstand.satz_qm > 0 && /Soll ich/.test(w2.leerstand.frage || w2.leerstand.text), 'leere Wohnung mit Satz aus dem Kern und Frage');
  ok(rv.einheiten.every((k) => !k.setzen && !k.schreiben) && !rv.link && rv.als_objekt && rv.als_objekt.werkzeug === 'quickcheck_uebernehmen' && /Frag mich vorher/.test(rv.als_objekt.bitte), 'ohne Objekt: kein Setzen, kein App-Link, Knopf „Als Objekt übernehmen“ über quickcheck_uebernehmen mit Ja');
  ok(/Ist im Schnitt 7,89 €\/m² über 3 vermietete Wohnungen, 1 leer/.test(rv.schnitt_text || ''), 'Schnitt nur über die vermieteten Wohnungen: 1.420 € / 180 m² = 7,89 €/m² (' + rv.schnitt_text + ')');
  const d5 = dom(); d5.win.__mietpotenzialZeigen(rv); const h5 = d5.app.innerHTML;
  ok(/ANNAHME/.test(h5) && /id="alsObjekt"/.test(h5) && !/Reiter Miete in DealPilot öffnen/.test(h5) && /Quick-Check/.test(h5), 'Ansicht: Annahme-Pille, Knopf „Als Objekt übernehmen“, kein App-Knopf');
  const ra = await MP.mietpotenzial_objekt(ctx(), { einlesen_vorgang: VG_ALT });
  ok(ra.ok === false && /vor v7310/.test(ra.hinweis), 'Gegenprobe: Mieterliste ohne gehaltene Wohnungen → Hinweis zum neuen Hochladen, keine Zahl');
  const rf = await MP.mietpotenzial_objekt(ctx(), { einlesen_vorgang: VG_FREMD });
  ok(rf.ok === false && /nicht gefunden/.test(rf.hinweis), 'Gegenprobe: fremder Vorgang nicht lesbar');
  const qv = await QM.fuerQuickcheck(ctx(), VG, { nettokaltmiete_monat: 1420, args: { kaufpreis: 300000, nettokaltmiete_monat: 1420, wohnflaeche: 250 } });
  ok(qv.gelesen && qv.leer === 1 && qv.leerstand.length === 1 && qv.neu_rechnen && qv.neu_rechnen.name === 'quickcheck_auswertung' && qv.neu_rechnen.arguments.kaufpreis === 300000
    && Math.abs(qv.neu_rechnen.arguments.nettokaltmiete_monat - (1420 + qv.leerstand[0].monat)) < 0.02, 'Quick-Check: Leerstand erkannt, Neu rechnen = Miete + Satz der leeren Wohnung, übrige Angaben unverändert');
  const qv2 = await QM.fuerQuickcheck(ctx(), VG, { nettokaltmiete_monat: 1420 + qv.leerstand[0].monat, args: {} });
  ok(qv2.gelesen && !qv2.neu_rechnen, 'Gegenprobe: enthält die Miete die leere Wohnung schon, kein Neu-Rechnen-Angebot');
  const QC = require(B('services/mcp/quickcheck.js'));
  const qt = fs.readFileSync(B('services/mcp/ui/quickcheck.html'), 'utf8');
  ok(/quickcheck-v7(?:3[12347]0a?|420)\.html/.test(QC.UI_URI) && /function leerKarte\(e\)/.test(qt) && /data-leer="neu"/.test(qt) && /data-leer="mieten"/.test(qt), 'Quick-Check-Ansicht: Leerstandskarte mit „Ja, neu rechnen“ und „Mieten je Wohnung“, neue Ressource v7310 (heute v7370)');
  const qsrc = fs.readFileSync(B('services/mcp/quickcheck.js'), 'utf8');
  ok(/einlesen_vorgang: \{ type: 'string'/.test(qsrc) && /mietenVorgang/.test(qsrc), 'quickcheck_auswertung nimmt einlesen_vorgang');
  QM._setzeDeps({});
}

/* ── M · --live NUR Staging, im Container (tools/mcp-mietpotenzial-pruefen.live.cjs per stdin), Demokonto videoreihe, Objekt 2026-039 ── */
if (process.argv.includes('--live')) {
  const { spawnSync } = await import('node:child_process');
  console.log('M  Staging: Demokonto, MFH 2026-039, Liste, Ansicht, Objekt, Portfolio, Schreibtest mit Rückfrage und Zurücksetzen');
  const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-mietpotenzial-pruefen.live.cjs'), 'utf8');
  const lauf = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 900000 });
  const zeilen = String(lauf.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(lauf.stderr || lauf.stdout).trim().slice(0, 400));
  for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
  if (!/^ENDE/m.test(String(lauf.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(lauf.stderr || '').trim().slice(0, 400));
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
