/* tools/mcp-objektfragen-pruefen.mjs — v6410 · Verkauf und Exit, Termine und Fristen, Versicherungen, Energie je Objekt im Connector.

   Marcel 07.12.2026: „Dass man für jedes Objekt alle Fragen stellen kann.“ Geprüft ohne DB und ohne Server, nur mit erfundenen Daten:
      A  Anbindung: vier Lesewerkzeuge in tools/list mit Ansicht ui://dealpilot/objektfragen-v6410.html, readOnly, „Wann nehmen“ und
         „Wann nicht“, Ansicht mit gemeinsamem Stil, Rechte wie jedes Lesewerkzeug (ohne mcp_lesen gesperrt), Kern gespiegelt
      B  objekt_verkauf: Handrechnung eines Falls (Kaufnebenkosten, AfA linear monatsgenau, Gewinn § 23, Steuer mit Grenzsatz und Soli),
         Frist abgelaufen, Gesellschaft, ohne Wert (nie der Kaufpreis als Wert), eigene Preisangabe, Anlage V statt linear, ohne AfA,
         Vorfälligkeit nur als Hinweis (§ 490 Abs. 2, § 489 Abs. 1 Nr. 2 BGB)
      C  objekt_termine: Zinsbindung aus dem gespeicherten Ende, Mieterhöhung aus _soll_einheiten, Zehnjahresfrist, Abgabefristen § 149 AO,
         v6420 Ablauf des Energieausweises (Feld ea_gueltig_bis, Rückfall Kernfakten der Unterlagen, abgelaufen, fehlt), Kette Einlesen → Feld
         (dokument-import.js ZIEL/NUR_AUS, mcp/dokumente.js, index.html, storage.js FIELDS und Reset)
         mit Wochenende, Grundsteuer § 28 GrStG, Nebenkostenabrechnung § 556 Abs. 3 BGB, Bestand ohne id, Erinnerung an/aus
      D  objekt_versicherungen: Belege je Jahr (nur Summe und Anzahl), keine Namen und Dateinamen, ETW über die Gemeinschaft, fehlt mit Weg
      E  objekt_energie: Nachrüstpflicht wie haus-check-pdf.js h7 (Regel im Quelltext gegengelesen), § 72 nie als geltende Pflicht,
         Frist zwei Jahre bei bis zu zwei Wohnungen, fehlt mit Sprung
      F  Kundentext: kein Gedankenstrich, kein Semikolon, keine Datenquellen-Namen, Steuer-Hinweis wörtlich
      G  tools/call über mcpRpc: Text (Markdown) für Clients ohne Ansicht und structuredContent für die Ansicht
      H  Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): alle vier Ansichten hell und dunkel bei 720 und 390 px, kein
         Überlauf, kein Skriptfehler, Logo, Knopf schickt ui/message als Liste, Gegenprobe. --bilder=<ordner> legt Bildschirmfotos ab.
   Aufruf: node tools/mcp-objektfragen-pruefen.mjs [--ohne-browser] [--bilder=Dateien/MCP/ansichten-v6410]     RC=0 sauber */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const nah = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= (tol == null ? 0.02 : tol);

/* ── erfundene Daten ── */
const U = 'u-objektfragen';
const ID = (i) => '0000000' + i + '-2222-4333-8444-' + String(555500000000 + i);
const HEUTE = new Date(Date.UTC(2026, 11, 7));
const OBJ = {
  [ID(1)]: { id: ID(1), seq_no: '2026-901', name: 'Musterweg 3', data: { str: 'Musterweg', hnr: '3', plz: '12345', ort: 'Musterstadt', objart: 'MFH', baujahr: '1975', einheiten: '6',
    kp: '400.000', nkm: '2.400', gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', makler_p: '3,57', kaufdat: '2020-04-01', wirtschaftlicher_uebergang: '2020-04-01',
    _kpis_afa_geb_basis: 300000, _kpis_afa_satz: 2, _kpis_afa_methode: 'linear', svwert: '520.000', svw_herkunft: 'gutachten', grenz: '42',
    d1: '320.000', d1_bindj: '10', d1_auszahl: '2020-04', _kpis_bindung_ende: '2030-04', _kpis_rs_bindung: 230000, halter: 'privat', _deal_won: true, exitstr: 'Langfristig halten',
    eq_heating: 'ZENTRALHEIZUNG', mod_heizung: '10 - 20 Jahre', ausst_heizung: '3', ds2_energie: 'E', nhk_dach: '2', nhk_geschosse: '1', grundsteuer: '840',
    ea_gueltig_bis: '2029-03-11', ea_bj_waermeerzeuger: '2015', ea_energietraeger: 'Erdgas',   /* v6420 · aus dem Einlesen des Energieausweises */
    _soll_einheiten: { stand: '2026-11-11', einheiten: [{ nr: '1', status: 'vermietet', ist_monat: 600, soll_monat: 660, verlangbar_ab: '2027-03', wirksam_ab: '2027-06' },
      { nr: '2', status: 'vermietet', ist_monat: 500, soll_monat: 540, verlangbar_ab: '2026-10', wirksam_ab: '2027-01' }, { nr: '3', status: 'leer', verlangbar_ab: '2027-01' }] },
    _jahre: { 2025: { steuer_status: 'erklaert' } },
    _dok_eingang: { buchungen: [{ jahr: 2025, kategorie: 'Versicherung', position: 'Wohngebäudeversicherung 2025', betrag: 1240.5, datei: 'Police Erika Beispielfrau.pdf', aussteller: 'Beispiel Versicherung AG' },
      { jahr: 2025, kategorie: 'Versicherung', position: 'Haftpflicht', betrag: 180, datei: 'hp.pdf' }, { jahr: 2026, kategorie: 'Versicherung', position: 'Wohngebäude', betrag: 1290, datei: 'x.pdf' },
      { jahr: 2025, kategorie: 'Grundsteuer', betrag: 840 }] },
    _dok_auswertung: { dokumente: [{ typ: 'energieausweis', label: 'Energieausweis', datei: 'ea.pdf', datum: '12.03.2019' }] } } },
  [ID(2)]: { id: ID(2), seq_no: '2026-902', name: 'Am Markt 7', data: { str: 'Am Markt', hnr: '7', plz: '12345', ort: 'Musterstadt', objart: 'ETW', baujahr: '1998',
    kp: '189.000', nkm: '690', kaufdat: '2015-01-10', halter: 'privat', _deal_won: true, svwert: '230.000', svw_herkunft: 'bank', d1: '150.000', _kpis_bindung_ende: '2025-01', ds2_energie: 'C' } },
  [ID(3)]: { id: ID(3), seq_no: '2026-903', name: 'Lindenallee 21', data: { str: 'Lindenallee', hnr: '21', plz: '12347', ort: 'Musterstadt', objart: 'EFH', baujahr: '2005', einheiten: '1',
    kp: '310.000', nkm: '1.100', kaufdat: '2024-06-01', halter: 'gmbh1', _deal_won: true, _wert_anker: { wert: 350000, art: 'ertragswert', datum: '2026-05-01' } } },
  [ID(4)]: { id: ID(4), seq_no: '2026-904', name: 'Feldweg 11', data: { str: 'Feldweg', hnr: '11', plz: '32052', ort: 'Beispielstadt', objart: 'ZFH', baujahr: '1964', einheiten: '2',
    kp: '250.000', nkm: '1.300', kaufdat: '2025-09-15', halter: 'privat', _deal_won: true, d1: '200.000', nhk_dach: '1', nhk_geschosse: '3' } }
};
const SPIEGEL = { objekte: [{ id: ID(1), restschuld_eur: 270000 }, { id: ID(2), restschuld_eur: 98000 }, { id: ID(4), restschuld_eur: 195000 }] };
const STEUER = { [ID(4)]: [{ year: 2025, afa: 1200, afa_sonder_7b: null, marginal_tax_rate: 0.38 }, { year: 2026, afa: 4000, afa_sonder_7b: null, marginal_tax_rate: 0.38 }] };
const MANDANTEN = { list: [{ id: 'gmbh1', name: 'Muster Immobilien GmbH', rechtsform: 'gmbh', regime: { kst: 15.825 } }] };

/* ── Stubs: DB-Pool nach SQL, fremde Pakete leer ── */
const POOL = { _q: async (sql, p) => {
  const s = String(sql);
  if (/portfolio_spiegel/.test(s)) return { rows: [{ payload: SPIEGEL, erfasst_am: '2026-12-06T08:00:00Z' }] };
  if (/FROM tax_records/.test(s)) return { rows: STEUER[p[0]] || [] };
  if (/FROM objects WHERE id = \$1 AND user_id/.test(s)) { const o = OBJ[p[0]]; return o && p[1] === U ? { rowCount: 1, rows: [JSON.parse(JSON.stringify(o))] } : { rowCount: 0, rows: [] }; }
  if (/FROM objects WHERE user_id = \$1 AND kunden_freigabe_id IS NULL ORDER BY/.test(s)) return { rows: Object.values(OBJ).map((o) => JSON.parse(JSON.stringify(o))) };
  if (/FROM objects/i.test(s) && /data->>'str'/.test(s)) return { rows: Object.values(OBJ).map((o) => ({ str: o.data.str, hnr: o.data.hnr })) };
  return { rowCount: 0, rows: [] };
} };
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
const RPC = require(B('services/mcpRpc.js'));
const OF = require(B('services/mcp/objektfragen.js'));
const STIL = require(B('services/mcp/ansichtStil.js'));
const RK = require(B('services/rechenkerne.js'));
let ERIN = { mieterhoehung: false };
const DATEIEN = { [ID(1)]: [{ ordner: 'Belege', name: 'Police Erika Beispielfrau.pdf', jahr: 2025 }, { ordner: 'Energieausweis', name: 'Energieausweis 2019.pdf', jahr: 2019 }], [ID(2)]: [] };
OF._setzeDeps({ heute: () => HEUTE, ablage: async (u, oid) => DATEIEN[oid] || [], mandanten: async () => MANDANTEN, erinnerung: async () => ERIN });
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
let PLAN = ALLE;
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: PLAN }));
const Z = () => ({ user_id: U, zugang_id: 77, role: 'user', zustand: {}, dokumente_lesen: false });
let rid = 0;
const BASIS = 'https://app.staging.dealpilot.immo';
const rpc = (method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, Z(), BASIS);
const ruf = async (name, args) => (await rpc('tools/call', { name, arguments: args || {} })).result;
const ctx = () => ({ userId: U, basis: BASIS, merkeObjekt() {} });
const NAMEN = ['objekt_verkauf', 'objekt_termine', 'objekt_versicherungen', 'objekt_energie'];
const QUELLEN = /immobilienscout|immowelt|sprengnetter|pricehubble|destatis|genesis|regionaldatenbank|zensus|boris/i;
function kundentextFehler(t) {
  const f = [];
  if (/[–—]/.test(t)) f.push('Gedankenstrich');
  if (/;/.test(t)) f.push('Semikolon');
  if (QUELLEN.test(t)) f.push('Datenquelle ' + (t.match(QUELLEN) || [])[0]);
  return f;
}
/* alle Zeichenketten eines Ergebnisses, die beim Kunden ankommen (hinweis ist für das Modell) */
function texte(o, aus) { aus = aus || []; if (typeof o === 'string') aus.push(o); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (k !== 'hinweis' && k !== 'link' && k !== 'nachricht') texte(o[k], aus); }); return aus; }

/* ── A · Anbindung ── */
console.log('A · Anbindung, Ansicht, Rechte, Kern');
const liste = (await rpc('tools/list')).result.tools;
for (const nm of NAMEN) {
  const t = liste.find((x) => x.name === nm);
  ok(t && t._meta && t._meta.ui && t._meta.ui.resourceUri === OF.UI_URI && t._meta['openai/outputTemplate'] === OF.UI_URI && t.annotations.readOnlyHint === true
    && /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description) && !t.inputSchema.properties.bestaetigt,
    nm + ': in tools/list mit Ansicht ' + OF.UI_URI + ', nur lesend, Wann nehmen und Wann nicht, ohne Bestätigung');
}
{
  const r = (await rpc('resources/read', { uri: OF.UI_URI })).result;
  const t = r && r.contents && r.contents[0] && r.contents[0].text || '';
  ok(t.split(STIL.MARKER).length === 2 && t.indexOf('id="dp-stil-js"') >= 0 && /class="marke"/.test(t) && !/<script[^>]+src=|https?:\/\/(?!www\.w3\.org)/.test(t) && !/[–—]/.test(t.replace(/<script[\s\S]*?<\/script>/g, '')),
    'Ansicht: gemeinsamer Stil genau einmal, Marke, keine fremde Adresse, kein Gedankenstrich');
  ok((await rpc('resources/list')).result.resources.some((x) => x.uri === OF.UI_URI), 'resources/list führt ' + OF.UI_URI);
  const alt = (await rpc('resources/read', { uri: 'ui://dealpilot/objektfragen-v6400.html' })).result;
  ok(alt && alt.contents && /dp-stil/.test(alt.contents[0].text), 'älterer Name der Ansicht liefert die aktuelle (Alias)');
  PLAN = { mcp_lesen: false };
  const g = await ruf('objekt_verkauf', { id: ID(1) });
  ok(g.isError && /Investor/.test(g.content[0].text), 'ohne Lesen im Paket gesperrt wie jedes Lesewerkzeug');
  PLAN = ALLE;
  const ausListe = (await rpc('tools/list')).result.tools.map((x) => x.name);
  ok(NAMEN.every((x) => ausListe.includes(x)), 'mit Lesen im Paket gelistet');
  const kern = RK.ueberfuehrungKern();
  const spiegel = fs.readFileSync(B('generated/rechenkerne/ueberfuehrung-kern.js'), 'utf8'), quelle = fs.readFileSync(path.join(WURZEL, 'frontend/js/ueberfuehrung-kern.js'), 'utf8');
  ok(typeof kern.frist23 === 'function' && spiegel === quelle, 'Kern § 23 kommt Byte für Byte aus frontend/js/ueberfuehrung-kern.js (gespiegelt, keine zweite Rechnung)');
  const src = fs.readFileSync(B('services/mcp/objektfragen.js'), 'utf8');
  ok(!/Math\.pow|\* 0\.055|plusJahre\(kaufdat, 10\)/.test(src.replace(/plusJahre\(ausz, 10\)/, '')), 'objektfragen.js rechnet Frist und Steuer nicht selbst (kein eigenes Soli, keine eigene Zehnjahresfrist)');
}

/* ── B · Verkauf ── */
console.log('B · objekt_verkauf');
{
  const v = await OF.objekt_verkauf(ctx(), { id: ID(1) });
  /* Handrechnung: AK = 400.000 × (1 + 6,5 % + 1,5 % + 0,5 % + 3,57 %) = 448.280. AfA 6.000 im Jahr ab 04/2020: 2020 9/12 = 4.500, 2021 bis 2025 = 30.000,
     2026 bis zum Stichtag 07.12.: 11 private Monate = 5.500, zusammen 40.000. Gewinn 520.000 − 408.280 = 111.720. Steuer 111.720 × 42 % × 1,055 = 49.503,13. */
  ok(v.ok && v.wert.betrag === 520000 && /Verkehrswertgutachten/.test(v.wert.herkunft), 'Wert aus dem Gutachten (Rangfolge der App), 520.000 €');
  ok(v.anschaffungskosten && nah(v.anschaffungskosten.summe, 448280), 'Anschaffungskosten mit Nebenkosten 448.280 € (' + (v.anschaffungskosten && v.anschaffungskosten.summe) + ')');
  ok(v.afa_bisher && nah(v.afa_bisher.betrag, 40000) && /linear/.test(v.afa_bisher.herkunft), 'AfA bisher 40.000 € monatsgenau aus Grundlage und Satz der App (' + (v.afa_bisher && v.afa_bisher.betrag) + ')');
  ok(v.gewinn_23 && nah(v.gewinn_23.gewinn, 111720) && v.gewinn_23.steuerpflichtig, 'Gewinn § 23 EStG 111.720 € (' + (v.gewinn_23 && v.gewinn_23.gewinn) + ')');
  ok(v.steuer && nah(v.steuer.betrag, 49503.13, 0.05) && /Grenzsteuersatz 42/.test(v.steuer.methode), 'Steuer 49.503,13 € mit Grenzsatz und Soli aus dem Kern (' + (v.steuer && v.steuer.betrag) + ')');
  ok(v.restschuld.betrag === 270000 && v.erloes_vor_steuer === 250000 && nah(v.erloes_nach_steuer, 200496.87, 0.05), 'Erlös vor Steuer 250.000 €, nach Steuer 200.496,87 €');
  ok(v.spekulationsfrist.frist_ende === '01.04.2030' && v.spekulationsfrist.steuerfrei_ab === '02.04.2030' && v.spekulationsfrist.art === 'steuerpflichtig', 'Zehnjahresfrist endet 01.04.2030, steuerfrei ab 02.04.2030');
  ok(v.finanzierung_hinweise.some((t) => /§ 490 Abs\. 2 BGB/.test(t) && /schätzt sie nicht/.test(t)) && !texte(v).some((t) => /Vorfälligkeitsentschädigung (von|in Höhe|beträgt) \d/.test(t)), 'Vorfälligkeit nur als Hinweis mit § 490 Abs. 2 BGB, nie beziffert');
  const spaet = await OF.objekt_verkauf(ctx(), { id: ID(1), verkaufsdatum: '2030-04-02' });
  ok(spaet.steuer && spaet.steuer.betrag === 0 && spaet.spekulationsfrist.art === 'frei' && spaet.erloes_nach_steuer === spaet.erloes_vor_steuer, 'Verkauf am 02.04.2030: steuerfrei, Erlös nach = vor Steuer');
  const amEnde = await OF.objekt_verkauf(ctx(), { id: ID(1), verkaufsdatum: '2030-04-01' });
  ok(amEnde.spekulationsfrist.art === 'steuerpflichtig', 'Gegenprobe: am letzten Tag der Frist (01.04.2030) noch steuerpflichtig');
  ok(spaet.finanzierung_hinweise.some((t) => /§ 489 Abs\. 1 Nr\. 2 BGB/.test(t)) === false && spaet.finanzierung_hinweise.some((t) => /endet vor dem Verkauf/.test(t)), 'Verkauf nach Bindungsende: Hinweis ohne Entschädigung, kein § 489');
  const preis = await OF.objekt_verkauf(ctx(), { id: ID(1), verkaufspreis: 450000 });
  ok(preis.wert.betrag === 450000 && preis.wert.art === 'annahme' && nah(preis.gewinn_23.gewinn, 41720), 'eigene Preisangabe 450.000 €: Gewinn 41.720 €');
  const frei = await OF.objekt_verkauf(ctx(), { id: ID(2) });
  ok(frei.spekulationsfrist.art === 'frei' && frei.steuer.betrag === 0 && frei.erloes_vor_steuer === 132000 && frei.erloes_nach_steuer === 132000 && /Bankbewertung/.test(frei.wert.herkunft),
    'ETW von 2015: Frist abgelaufen, steuerfrei, Erlös 230.000 − 98.000 = 132.000 €');
  const ges = await OF.objekt_verkauf(ctx(), { id: ID(3) });
  ok(ges.halter === 'gesellschaft' && ges.steuer == null && /§ 8 Abs\. 2 KStG/.test(ges.spekulationsfrist.text) && ges.erloes_nach_steuer == null && ges.erloes_vor_steuer === 350000,
    'GmbH: keine Zehnjahresfrist (§ 8 Abs. 2 KStG), keine geschätzte Steuer, Erlös vor Steuer aus dem maßgebenden Wert');
  OBJ[ID(4)].data.svwert = undefined;
  const ohne = await OF.objekt_verkauf(ctx(), { id: ID(4) });
  ok(ohne.wert === null && ohne.erloes_vor_steuer == null && ohne.fehlt.some((f) => /Verkaufspreis/.test(f.was) && /svwert/.test(f.link)), 'ohne Wert: fehlt mit Sprung ins Feld, kein Erlös');
  ok(!texte(ohne).some((t) => /250\.000 €/.test(t) && /Verkaufspreis/.test(t)) && ohne.kaufpreis === 250000 && ohne.wert === null, 'Gegenprobe: der Kaufpreis wird nie still als Verkaufspreis genommen');
  const oh = OF.verkaufRechnen({ id: ID(9), data: { kp: '100.000', svwert: '150.000', kaufdat: '2022-01-01' } }, { heute: HEUTE, halter: 'privat' });
  ok(oh.wert === null && oh.fehlt.some((f) => /Herkunft wählen/.test(f.wo)), 'Wertangabe ohne Herkunft wird nie genommen (Regel der App v4900), fehlt mit Weg zur Herkunft');
  const ei = OF.verkaufRechnen({ id: ID(9), data: { kp: '100.000', svwert: '150.000', svw_herkunft: 'eigene', kaufdat: '2022-01-01' } }, { heute: HEUTE, halter: 'privat' });
  ok(ei.wert && ei.wert.betrag === 150000 && ei.wert.herkunft === 'eigene Schätzung' && ei.wert.ist_verkehrswert === false, 'eigene Schätzung wird als solche beschriftet, kein Verkehrswert');
  const av = await OF.objekt_verkauf(ctx(), { id: ID(4), verkaufspreis: 300000 });
  ok(av.afa_bisher && /Anlage V/.test(av.afa_bisher.herkunft) && nah(av.afa_bisher.betrag, 1200 + 4000 * 11 / 12), 'Anlage V je Jahr vorrangig (1.200 + 4.000 × 11/12)');
  const mitNk = OF.verkaufRechnen({ id: ID(4), seq_no: 'x', data: Object.assign({}, OBJ[ID(4)].data, { gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', makler_p: '0' }) },
    { heute: HEUTE, halter: 'privat', steuerZeilen: STEUER[ID(4)], verkaufspreis: 300000, spiegel: SPIEGEL.objekte[2] });
  ok(mitNk.steuer && /2026/.test(mitNk.steuer.quelle) && /38/.test(mitNk.steuer.methode), 'Grenzsteuersatz aus der Steuerrechnung des Verkaufsjahres, wenn am Objekt keiner steht ' + JSON.stringify(mitNk.steuer));
  ok(av.fehlt.some((f) => /Kaufnebenkosten/.test(f.was)) && av.gewinn_23 == null, 'Kaufnebenkosten fehlen: kein Gewinn, sondern fehlt');
  const ohneAfa = OF.verkaufRechnen({ id: ID(9), data: { kp: '100.000', nkm: '500', gest_p: '6,5', notar_p: '1,5', gba_p: '0,5', makler_p: '0', kaufdat: '2022-01-01', svwert: '150.000', svw_herkunft: 'gutachten' } }, { heute: HEUTE, halter: 'privat', steuerZeilen: [] });
  ok(ohneAfa.gewinn_23 == null && ohneAfa.fehlt.some((f) => /AfA/.test(f.was)), 'ohne AfA-Grundlage und ohne Anlage V: AfA fehlt, kein Gewinn (nie mit 0 AfA gerechnet)');
  const kaputt = await OF.objekt_verkauf(ctx(), { id: ID(1), verkaufsdatum: '1.1.27' });
  ok(kaputt.ok === false, 'unlesbares Verkaufsdatum wird abgewiesen');
  const fremd = await OF.objekt_verkauf({ userId: 'jemand', basis: BASIS, merkeObjekt() {} }, { id: ID(1) });
  ok(fremd.ok === false && fremd.gefunden === false, 'fremdes Objekt: nicht gefunden');
}

/* ── C · Termine ── */
console.log('C · objekt_termine');
{
  const f25 = OF.abgabefrist(2025), f26 = OF.abgabefrist(2026), f24 = OF.abgabefrist(2024);
  ok(f25.ohne === '2026-07-31' && f25.mit === '2027-03-01' && f26.ohne === '2027-08-02' && f26.mit === '2028-02-29' && f24.mit === '2026-04-30',
    'Abgabefristen: 2025 → 31.07.2026 bzw. 01.03.2027 (Sonntag verschoben), 2026 → 02.08.2027 (Samstag) bzw. 29.02.2028, 2024 mit Beratung 30.04.2026');
  ok(OF.grundsteuerNaechste(HEUTE) === '2027-02-15' && OF.grundsteuerNaechste(new Date(Date.UTC(2026, 4, 15))) === '2026-05-15', 'Grundsteuer: nächster Termin 15.02.2027, am 15.05. der Tag selbst');
  const t = await OF.objekt_termine(ctx(), { id: ID(1) });
  const such = (re) => t.termine.find((x) => re.test(x.was));
  const zb = such(/Darlehen I: Zinsbindung/);
  ok(zb && zb.datum === '2030-04-01' && zb.datum_text === '04/2030' && /230\.000 €/.test(zb.was), 'Zinsbindung Darlehen I 04/2030 aus dem gespeicherten Ende, Restschuld 230.000 €');
  const mh = t.termine.filter((x) => /Mieterhöhung verlangen/.test(x.was));
  ok(mh.length === 2 && mh.some((x) => x.lage === 'jetzt' && /Whg 2/.test(x.was) && /plus 40 €/.test(x.was)) && mh.some((x) => x.datum === '2027-03-01' && /§ 558 BGB/.test(x.was)) && !mh.some((x) => /Whg 3/.test(x.was)),
    'Mieterhöhung: Whg 2 jetzt möglich (+40 €), Whg 1 ab 03/2027, leere Wohnung ohne Termin');
  const sp = such(/§ 23 EStG/);
  ok(sp && sp.datum === '2030-04-02', 'Zehnjahresfrist: steuerfrei ab 02.04.2030');
  const st = t.termine.filter((x) => /Steuererklärung/.test(x.was));
  ok(st.length === 2 && st.some((x) => /2025/.test(x.was) && x.lage === 'erledigt') && st.some((x) => /2026/.test(x.was) && x.datum === '2027-08-02' && /§ 149 Abs\. 2 AO/.test(x.was)), 'Steuererklärung 2025 erledigt (Stand aus DealPilot), 2026 bis 02.08.2027');
  ok(such(/§ 556 Abs\. 3 BGB/) && such(/§ 556 Abs\. 3 BGB/).datum === '2026-12-31' && such(/§ 28 Abs\. 1 GrStG/) && /840 €/.test(such(/§ 28 Abs\. 1 GrStG/).was), 'Nebenkostenabrechnung 2025 bis 31.12.2026, Grundsteuer mit 840 € im Jahr');
  ok(such(/anschaffungsnahe/) == null, '15-%-Frist nur in den ersten drei Jahren (Kauf 2020: keine)');
  const t4 = await OF.objekt_termine(ctx(), { id: ID(4) });
  ok(t4.termine.some((x) => /anschaffungsnahe Herstellungskosten/.test(x.was) && x.datum === '2028-09-15'), 'Kauf 2025: 15-%-Frist bis 15.09.2028 (objektWissen.todos, dieselbe Liste wie portfolio_todos)');
  ok(t4.fehlt.some((x) => /Zinsbindung Darlehen I/.test(x.was)) && t4.fehlt.some((x) => /Grundsteuer/.test(x.was)), 'fehlende Zinsbindung und Grundsteuer stehen unter fehlt, nichts geschätzt');
  ok(t4.termine.some((x) => /Nebenkostenabrechnung 2025/.test(x.was)), 'Kauf 09/2025: Nebenkostenabrechnung 2025 steht an (vermietet seit Übergang)');
  const t3 = OF.termineAus({ id: ID(8), seq_no: 'x', data: { kp: '1', nkm: '500', kaufdat: '2026-05-01', _deal_won: true } }, { heute: HEUTE, halter: 'privat' });
  ok(!t3.termine.some((x) => /Nebenkostenabrechnung/.test(x.was)) && t3.termine.filter((x) => /Steuererklärung/.test(x.was)).length === 1, 'Gegenprobe Kauf 2026: keine Abrechnung 2025, nur Steuererklärung 2026');
  ok(/aus/.test(t.erinnerung.text) && t.erinnerung.mieterhoehung === false, 'Erinnerung aus: Weg zum Einschalten');
  ERIN = { mieterhoehung: true };
  const alle = await OF.objekt_termine(ctx(), {});
  ok(alle.portfolio && alle.anzahl_objekte === 4 && alle.termine.some((x) => x.objekt_id === ID(2)) && alle.erinnerung.mieterhoehung === true, 'ohne id: der ganze Bestand (4 Objekte), Erinnerung an');
  ok(!alle.termine.some((x) => x.objekt_id === ID(3) && /§ 23 EStG/.test(x.was)), 'GmbH ohne Zehnjahresfrist im Kalender');
  const reihe = alle.termine.map((x) => x.lage);
  ok(reihe.indexOf('jetzt') <= reihe.indexOf('spaeter') && (reihe.indexOf('erledigt') < 0 || reihe.lastIndexOf('spaeter') < reihe.indexOf('erledigt')), 'Reihenfolge: jetzt und bald zuerst, Erledigtes zuletzt');
  /* v6420 · Energieausweis läuft ab: aus dem Feld des Einlesens, Rückfall auf die Kernfakten der Unterlagen, abgelaufen, fehlt */
  const ea = such(/Energieausweis läuft ab am/);
  ok(ea && ea.datum === '2029-03-11' && ea.art === 'Energie' && /11\.03\.2029/.test(ea.was) && /§ 80 Abs\. 3 bis 5 GModG/.test(ea.was) && /§ 79 Abs\. 3 GModG/.test(ea.was) && ea.quelle === 'eingelesener Energieausweis',
    'Energieausweis läuft ab am 11.03.2029 (Feld ea_gueltig_bis), mit § 79 Abs. 3 und § 80 Abs. 3 bis 5 GModG');
  ok(alle.termine.some((x) => x.objekt_id === ID(1) && /Energieausweis läuft ab/.test(x.was)), 'auch im Bestand ohne id');
  const fk = OF.termineAus({ id: ID(8), seq_no: 'x', data: { kp: '1', _dok_auswertung: JSON.stringify({ dokumente: [
    { typ: 'energieausweis', label: 'Energieausweis', datei: 'alt.pdf', fakten: ['Effizienzklasse D', 'gültig bis 01.02.2020', 'Wärmeerzeuger Baujahr 1990'] },
    { typ: 'energieausweis', label: 'Energieausweis', datei: 'neu.pdf', fakten: ['Effizienzklasse C', 'Energieträger Heizöl', 'Wärmeerzeuger Baujahr 1994', 'gültig bis 14.03.2027'] }] }) } }, { heute: HEUTE, halter: 'privat' });
  const fkT = fk.termine.find((x) => /Energieausweis/.test(x.was));
  ok(fkT && fkT.datum === '2027-03-14' && fkT.quelle === 'Unterlagen, Energieausweis' && fkT.lage === 'spaeter', 'Rückfall: ältere Objekte aus den Kernfakten der Unterlagen, der zuletzt gelesene Ausweis gilt (14.03.2027)');
  const aa = OF.ausweisAus({ _dok_auswertung: { dokumente: [{ typ: 'energieausweis', fakten: ['Wärmeerzeuger Baujahr 1994', 'Energieträger Heizöl'] }] } });
  ok(aa.baujahr_waermeerzeuger === 1994 && aa.energietraeger === 'Heizöl' && aa.gueltig_bis === null, 'Rückfall liest Wärmeerzeuger und Energieträger, ohne Datum kein Datum');
  const ab = OF.termineAus({ id: ID(8), seq_no: 'x', data: { kp: '1', ea_gueltig_bis: '2026-06-30' } }, { heute: HEUTE, halter: 'privat' }).termine.find((x) => /Energieausweis/.test(x.was));
  ok(ab && /ist abgelaufen am 30\.06\.2026/.test(ab.was) && ab.lage === 'vorbei', 'Gegenprobe abgelaufen: „ist abgelaufen am 30.06.2026“, Lage vorbei');
  const of = OF.termineAus({ id: ID(8), seq_no: 'x', data: { kp: '1', _dok_auswertung: { dokumente: [{ typ: 'energieausweis', label: 'Energieausweis', datei: 'x.pdf' }] } } }, { heute: HEUTE, halter: 'privat' });
  ok(!of.termine.some((x) => /Energieausweis/.test(x.was)) && of.fehlt.some((f) => /Energieausweis gültig bis/.test(f.was) && f.werkzeug === 'unterlagen_hochladen'), 'Ausweis ohne Datum: kein Termin, unter fehlt mit Weg zum erneuten Einlesen');
  const oh = OF.termineAus({ id: ID(8), seq_no: 'x', data: { kp: '1' } }, { heute: HEUTE, halter: 'privat' });
  ok(!oh.termine.some((x) => /Energieausweis/.test(x.was)) && !oh.fehlt.some((f) => /Energieausweis/.test(f.was)), 'Gegenprobe ohne Ausweis: weder Termin noch fehlt');
  /* Kette Einlesen → Feld: dieselben drei Felder in dokument-import.js, im Spiegel mcp/dokumente.js, als Feld in index.html, in storage.js FIELDS und Reset */
  const di = fs.readFileSync(path.join(WURZEL, 'frontend/js/dokument-import.js'), 'utf8'), md = fs.readFileSync(path.join(WURZEL, 'backend/src/services/mcp/dokumente.js'), 'utf8');
  const ix = fs.readFileSync(path.join(WURZEL, 'frontend/index.html'), 'utf8'), stg = fs.readFileSync(path.join(WURZEL, 'frontend/js/storage.js'), 'utf8');
  const KETTE = [['gueltig_bis', 'ea_gueltig_bis', 'datum'], ['baujahr_waermeerzeuger', 'ea_bj_waermeerzeuger', 'jahr'], ['wesentlicher_energietraeger', 'ea_energietraeger', 'text']];
  ok(KETTE.every(([k, f, a]) => [di, md].every((q) => new RegExp(k + ": \\['" + f + "', '[^']+', '" + a + "'\\]").test(q) && new RegExp(k + ': \\{ energieausweis: 1 \\}').test(q))),
    'ZIEL und NUR_AUS: gültig bis, Wärmeerzeuger, Energieträger nur aus dem Energieausweis (dokument-import.js und Spiegel mcp/dokumente.js)');
  ok(KETTE.every(([, f]) => new RegExp('<input type="hidden" id="' + f + '"').test(ix) && stg.split("'" + f + "'").length === 3), 'Felder in index.html, in storage.js FIELDS und im Reset beim Objektwechsel');
  const schema = fs.readFileSync(path.join(WURZEL, 'backend/src/services/dokumentSchemas.js'), 'utf8');
  ok(/"gueltig_bis": string DD\.MM\.JJJJ/.test(schema) && /"baujahr_waermeerzeuger": number/.test(schema) && /"wesentlicher_energietraeger": string/.test(schema), 'die Auslese des Energieausweises liefert die drei Schlüssel (dokumentSchemas.js)');
}

/* ── D · Versicherungen ── */
console.log('D · objekt_versicherungen');
{
  const v = await OF.objekt_versicherungen(ctx(), { id: ID(1) });
  const b25 = v.belege.find((x) => x.jahr === 2025);
  ok(v.erfasst && b25 && b25.anzahl === 2 && nah(b25.summe, 1420.5) && v.belege[0].jahr === 2026, 'Belege je Jahr: 2025 zwei Belege 1.420,50 €, 2026 zuerst');
  const j = JSON.stringify(v);
  ok(!/Erika|Beispielfrau|Police Erika|Beispiel Versicherung AG|hp\.pdf/.test(j), 'keine Namen, Aussteller oder Dateinamen in der Ausgabe');
  ok(v.ablage.length === 1 && v.ablage[0].ordner === 'Belege' && v.ablage[0].anzahl === 1, 'Ablage nur als Ordner, Jahr und Anzahl');
  ok(v.checkliste.length === 2 && v.checkliste.find((c) => c.jahr === 2025).stand === 'erledigt', 'Stand aus der Steuer-Checkliste (mcpWerkzeuge.checklistePunkte), 2025 erledigt ' + JSON.stringify(v.checkliste));
  ok(/§ 2 Nr\. 13 BetrKV/.test(v.umlage) && v.ueblich.some((u) => /Wohngebäude/.test(u.police) && /Eigentümer/.test(u.wer) && /Darlehen/.test(u.pflicht || '')), 'Umlage § 2 Nr. 13 BetrKV, Wohngebäude beim Haus selbst, Bankhinweis mit Darlehen');
  const e = await OF.objekt_versicherungen(ctx(), { id: ID(2) });
  ok(!e.erfasst && e.fehlt.length === 1 && e.fehlt[0].werkzeug === 'unterlagen_hochladen' && e.ueblich[0].wer.indexOf('Eigentümergemeinschaft') >= 0, 'ETW ohne Nachweis: fehlt mit Weg zum Hochladen, Gebäudeversicherung über die Gemeinschaft');
  ok(!texte(e).some((t) => /Allianz|HUK|Ergo|AXA|Generali|R\+V/i.test(t)), 'keine Versicherer genannt');
}

/* ── E · Energie ── */
console.log('E · objekt_energie');
{
  const e = await OF.objekt_energie(ctx(), { id: ID(1) });
  const nr = e.pflichten.find((p) => p.thema === 'Nachrüstpflichten');
  ok(e.energieklasse === 'E' && e.heizung.art === 'Zentralheizung' && e.heizung.modernisiert === '10 - 20 Jahre' && e.energieausweis.vorhanden, 'Klasse E, Zentralheizung, modernisiert vor 10 bis 20 Jahren, Energieausweis in Unterlagen und Ablage');
  ok(nr && /§ 35, § 69/.test(nr.paragraf) && /oberste Geschossdecke zum unbeheizten Dachboden/.test(nr.text) && /im Keller, falls er unbeheizt ist/.test(nr.text) && !nr.frist, 'MFH 1975, Dach nicht ausgebaut, Keller: Nachrüsten nach § 35 und § 69, ohne Zwei-Jahres-Frist (6 Wohnungen)');
  const hz = e.pflichten.find((p) => p.thema === 'Heizung');
  ok(/aufgehoben/.test(hz.paragraf) && /§ 43/.test(hz.paragraf) && !texte(e).some((t) => /§ 72 GEG|Austauschpflicht gilt|musst .* austauschen/.test(t)), '§ 72 nie als geltende Pflicht, §§ 71 bis 73 als aufgehoben, § 43 bei neuer Öl- oder Gasheizung');
  ok(e.pflichten.some((p) => /§ 80 Abs\. 3 bis 5, § 79 Abs\. 3 GModG/.test(p.paragraf) && /zehn Jahre/.test(p.text)) && e.pflichten.some((p) => /§ 87 GModG/.test(p.paragraf)), 'Energieausweis § 79 Abs. 3, § 80 Abs. 3 bis 5, Anzeige § 87 GModG');
  /* v6420 · Ausweis mit Gültigkeit, Wärmeerzeuger und Energieträger aus dem Einlesen */
  ok(e.energieausweis.gueltig_bis === '11.03.2029' && e.energieausweis.abgelaufen === false && e.heizung.baujahr_waermeerzeuger === 2015 && e.heizung.energietraeger === 'Erdgas'
    && /gültig bis 11\.03\.2029/.test(e.pflichten.find((p) => p.thema === 'Energieausweis').stand) && /Wärmeerzeuger von 2015 laut Energieausweis, Erdgas/.test(hz.stand), 'Energieausweis gültig bis 11.03.2029, Wärmeerzeuger 2015 (Erdgas) im Stand der Heizung');
  ok(/Wärmeerzeuger \| Baujahr 2015, Erdgas/.test(OF.markdown(e)) && /gültig bis 11\.03\.2029/.test(OF.markdown(e)), 'Text ohne Ansicht nennt Wärmeerzeuger und Gültigkeit');
  const z = await OF.objekt_energie(ctx(), { id: ID(4) });
  const nz = z.pflichten.find((p) => p.thema === 'Nachrüstpflichten');
  ok(nz.frist === '15.09.2027' && /§ 35 Abs\. 3/.test(nz.text) && /oberste Geschossdecke oder das Dach darüber/.test(nz.text) && /Garage oder Dachboden/.test(nz.text), 'ZFH 1964, Kauf 15.09.2025: Frist bis 15.09.2027 (§ 35 Abs. 3), Dach ausgebaut, ohne Keller');
  ok(z.fehlt.some((f) => /Energieeffizienzklasse/.test(f.was) && /ds2_energie/.test(f.link)) && z.fehlt.some((f) => f.werkzeug === 'unterlagen_hochladen') && z.fehlt.some((f) => /Heizung/.test(f.was)), 'ohne Klasse, Ausweis und Heizung: fehlt mit Sprung bzw. Hochladen');
  const neu = await OF.objekt_energie(ctx(), { id: ID(3) });
  ok(/Keine Nachrüstpflicht: Baujahr 2005/.test(neu.pflichten.find((p) => p.thema === 'Nachrüstpflichten').text), 'Baujahr 2005: keine Nachrüstpflicht');
  const etw = await OF.objekt_energie(ctx(), { id: ID(2) });
  ok(/Eigentümergemeinschaft/.test(etw.pflichten.find((p) => p.thema === 'Nachrüstpflichten').text), 'ETW: Nachrüsten betrifft die Gemeinschaft');
  /* dieselbe Regel wie der Haus-Bericht der App (haus-check-pdf.js h7), am Quelltext gegengelesen */
  const hc = fs.readFileSync(path.join(WURZEL, 'frontend/js/haus-check-pdf.js'), 'utf8');
  const satz = ['die oberste Geschossdecke zum unbeheizten Dachboden', 'die oberste Geschossdecke oder das Dach darüber', 'die oberste Geschossdecke, falls darüber ein unbeheizter Dachboden liegt',
    'ungedämmte Heizungs- und Warmwasserleitungen im Keller, falls er unbeheizt ist', 'ungedämmte Heizungs- und Warmwasserleitungen in unbeheizten Räumen wie Garage oder Dachboden',
    'ungedämmte Heizungs- und Warmwasserleitungen in unbeheizten Räumen, etwa einem unbeheizten Keller'];
  ok(/BJ >= 2002/.test(hc) && satz.every((s) => hc.indexOf(s) >= 0) && /§ 35/.test(hc) && /§ 69/.test(hc), 'Regel und Wortlaut stimmen mit haus-check-pdf.js h7 überein (Baujahr 2002, § 35, § 69, sechs Sätze)');
  ok(OF.nachruesten({ objart: 'EFH', baujahr: 2001 }).keine === false && OF.nachruesten({ objart: 'EFH', baujahr: 2002 }).keine === true, 'Gegenprobe Grenze: 2001 Pflicht, 2002 keine');
}

/* ── F · Kundentext ── */
console.log('F · Kundentext ohne Gedankenstrich, Semikolon und Datenquellen');
{
  const faelle = [];
  for (const id of [ID(1), ID(2), ID(3), ID(4)]) for (const fn of ['objekt_verkauf', 'objekt_termine', 'objekt_versicherungen', 'objekt_energie']) faelle.push([fn + ' ' + OBJ[id].seq_no, await OF[fn](ctx(), { id })]);
  faelle.push(['objekt_termine Bestand', await OF.objekt_termine(ctx(), {})]);
  const schlecht = [];
  faelle.forEach(([nm, e]) => { const f = kundentextFehler(texte(e).join('\n') + '\n' + OF.markdown(e)); if (f.length) schlecht.push(nm + ': ' + f.join(', ')); });
  ok(!schlecht.length, faelle.length + ' Ergebnisse und ihr Text: kein „–“, kein „;“, keine Datenquelle' + (schlecht.length ? ' · ' + schlecht.join(' | ') : ''));
  ok(kundentextFehler('a – b; c ImmobilienScout').length === 3, 'Gegenprobe: Gedankenstrich, Semikolon und Quelle werden erkannt');
  ok(faelle.filter(([nm]) => /verkauf|termine/.test(nm)).every(([, e]) => e.hinweis_text.indexOf('Allgemeine Information, keine Steuerberatung.') >= 0), 'Verkauf und Termine tragen „Allgemeine Information, keine Steuerberatung.“');
  ok(faelle.filter(([nm]) => /energie/.test(nm)).every(([, e]) => /keine Rechtsberatung/.test(e.hinweis_text)), 'Energie trägt „keine Rechtsberatung“');
  ok(faelle.every(([, e]) => !texte(e).some((t) => /\bNaN\b|undefined|\[object/.test(t))), 'kein NaN, undefined oder [object …] im Text');
}

/* ── G · tools/call ── */
console.log('G · tools/call über mcpRpc');
for (const nm of NAMEN) {
  const r = await ruf(nm, nm === 'objekt_termine' ? {} : { id: ID(1) });
  const sc = r && r.structuredContent;
  ok(r && !r.isError && sc && sc.ok === true && OF.art(sc) && /^## /.test(r.content[0].text) && r.content[1] && JSON.parse(r.content[1].text).art === sc.art,
    nm + ': Markdown für Clients ohne Ansicht, JSON und structuredContent (art ' + (sc && sc.art) + ')');
}
{
  const r = await ruf('objekt_verkauf', { id: ID(1) });
  const md = r.content[0].text;
  ok(/\| Erlös nach Steuer \| 200\.497 €/.test(md) && /Zehnjahresfrist/.test(md) && /keine Steuerberatung/.test(md), 'Text-Rückfall Verkauf: Tabelle mit Erlös, Frist und Steuer-Hinweis');
  const f = await ruf('objekt_energie', { id: ID(4) });
  ok(/Fehlt, in DealPilot eintragen/.test(f.content[0].text) && /\[öffnen\]\(https:\/\/app\.staging\.dealpilot\.immo\/\?zu=1&obj=/.test(f.content[0].text), 'Text-Rückfall: fehlt mit Sprung in die App');
  const x = await ruf('objekt_verkauf', { id: ID(1), zusatz: 1 });
  ok(x.isError, 'Schema: unbekanntes Argument wird abgewiesen');
}

/* ── H · Browser ── */
const bilderArg = (process.argv.find((a) => a.startsWith('--bilder=')) || '').slice(9);
async function browser() {
  console.log('H · Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const res = (await rpc('resources/read', { uri: OF.UI_URI })).result.contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  ERIN = { mieterhoehung: false };
  const BSP = { verkauf: (await ruf('objekt_verkauf', { id: ID(1) })).structuredContent, verkauf_fehlt: (await ruf('objekt_verkauf', { id: ID(4) })).structuredContent,
    termine: (await ruf('objekt_termine', { id: ID(1) })).structuredContent, termine_bestand: (await ruf('objekt_termine', {})).structuredContent,
    versicherung: (await ruf('objekt_versicherungen', { id: ID(1) })).structuredContent, versicherung_leer: (await ruf('objekt_versicherungen', { id: ID(2) })).structuredContent,
    energie: (await ruf('objekt_energie', { id: ID(1) })).structuredContent, energie_fehlt: (await ruf('objekt_energie', { id: ID(4) })).structuredContent };
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc)}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z_]+)\/(light|dark)$/.exec(req.url);
    if (m && BSP[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(BSP[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'of-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const D = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${D};const m=d.querySelector('.marke');const r=d.documentElement;
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',kpis:d.querySelectorAll('.kpi').length,termine:d.querySelectorAll('.termin').length,
pfl:d.querySelectorAll('.pfl').length,fall:d.querySelectorAll('.fall .bahn').length,skala:d.querySelectorAll('.skala span.an').length,fz:d.querySelectorAll('.fehlt .z').length,knoepfe:d.querySelectorAll('[data-k]').length,
wm:!!(m&&m.querySelector('.dp-wm b')),kopf:!!(m&&m.classList.contains('dp-kopf')),logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,b=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&b.width>=60&&b.height>=12})(),
text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
  async function messen(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.marke.dp-kopf') && !${D}.querySelector('.leer:only-child')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m;
  }
  async function foto(name, hoehe, breite) {
    if (!bilderArg) return;
    const ziel = path.resolve(WURZEL, bilderArg); fs.mkdirSync(ziel, { recursive: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 4000), deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 250));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/[–;]/.test(m.text)) f.push('Gedankenstrich oder Semikolon im Text'); if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); return f; };
  const ERW = { verkauf: (m) => m.kpis === 4 && m.fall === 4 && /Musterweg 3/.test(m.h1) && /200\.497 €/.test(m.text) && /02\.04\.2030/.test(m.text),
    verkauf_fehlt: (m) => m.fz >= 1 && /fehlt, in DealPilot eintragen/.test(m.text), termine: (m) => m.termine >= 8 && /Zinsbindung/.test(m.text),
    termine_bestand: (m) => m.termine >= 15 && /Bestand/i.test(m.text), versicherung: (m) => m.kpis >= 3 && /1\.420 €|1\.421 €/.test(m.text) && !/Erika/.test(m.text),
    versicherung_leer: (m) => m.fz === 1 && /nein/.test(m.text), energie: (m) => m.pfl === 4 && m.skala === 1 && /§ 35/.test(m.text), energie_fehlt: (m) => m.fz === 3 && m.skala === 0 };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(BSP)) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt'));
      if (['verkauf', 'termine', 'versicherung', 'energie', 'termine_bestand', 'energie_fehlt'].includes(fall)) await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    const hell = await messen('verkauf', 'light', 720), dunkel = await messen('verkauf', 'dark', 720);
    ok(hell.bg !== dunkel.bg, 'Host-Thema wirkt: hell ' + hell.bg + ', dunkel ' + dunkel.bg);
    await js(`${D}.querySelector('[data-k="0"]').click()`); await new Promise((r) => setTimeout(r, 250));
    const nachr = await js('window.__nachrichten');
    ok(nachr && nachr.length === 1 && Array.isArray(nachr[0].content) && nachr[0].content[0].type === 'text' && /objekt_verkauf, id [0-9a-f-]{36}/.test(nachr[0].content[0].text),
      'Knopf „Mit anderem Preis rechnen“: ui/message mit content als Liste und id');
    await messen('termine', 'light', 720);
    await js(`${D}.querySelector('[data-filter="Steuer"]').click()`); await new Promise((r) => setTimeout(r, 150));
    const fl = await js(`(()=>{const d=${D};return {n:d.querySelectorAll('.termin').length,alle:[...d.querySelectorAll('.termin .chip.gold')].every(c=>c.textContent==='Steuer')}})()`);
    ok(fl && fl.n >= 3 && fl.alle, 'Filter Steuer zeigt nur Steuertermine (' + (fl && fl.n) + ')');
    await messen('energie_fehlt', 'light', 720);
    await js(`${D}.querySelector('[data-f]').click()`); await new Promise((r) => setTimeout(r, 250));
    const n2 = await js('window.__nachrichten');
    ok(n2 && n2.length === 1 && /unterlagen_hochladen/.test(n2[0].content[0].text), 'Knopf „Hochladen“ bei fehlendem Energieausweis: Bitte an den Chat mit unterlagen_hochladen');
    /* Gegenprobe: ohne gemeinsamen Stil fehlt das Logo, und die Messung sieht es */
    ansicht = fs.readFileSync(B('services/mcp/ui/objektfragen.html'), 'utf8');
    const g = maengel(await messen('verkauf', 'light', 720));
    ok(g.some((x) => /Logo fehlt/.test(x)), 'Gegenprobe: Ansicht ohne ansichtStil wird ROT (' + g.join('; ') + ')');
    ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    const g2 = maengel(await messen('verkauf', 'light', 720));
    ok(g2.some((x) => /^CSP/.test(x)), 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
