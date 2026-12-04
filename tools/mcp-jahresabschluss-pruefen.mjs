#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-jahresabschluss-pruefen.mjs — v6030 · Claude-Connector: Steuerverlauf, Objekt-Cockpit, Jahresabschluss,
   Jahr festschreiben, Hochladen im Chat-Fenster
   A  ohne Datenbank, an den ECHTEN Dateien (services/mcp/jahr.js, visuell.js, dokumente.js, mcpRpc.js, mcpWerkzeuge.js):
      tools/list (Ansicht, Schreibwerkzeug nicht readOnly, Wann nehmen), Ressource ui://dealpilot/hochladen-… mit connectDomains
      nur des eigenen Ursprungs, steuer_verlauf == gespeicherte tax_records (Gruppen, Werbungskosten = Einnahmen − Ergebnis,
      Wendepunkt, Ereignisse), objekt_cockpit Plan gegen Ist == _ankauf.plan / _jahre, jahresabschluss (Schritte, fehlende
      Unterlagen, Hochlade-Weg je Objekt), jahresabschluss_festschreiben nur mit Einmal-Bestätigung, laufendes Jahr abgewiesen,
      unterlagen_hochladen mit jahr: Fenster-Schlüssel NUR in _meta (nicht im Text, nicht im structuredContent), Herkunftsprüfung
      der Fenster-Route, Prompt „jahresabschluss“. Gegenproben.
   B  --live  NUR Staging, im Container (tools/mcp-jahresabschluss-pruefen.live.cjs per stdin), eigenes Testkonto
      @mcp-jahr-pruefer.dealpilot.test über die echte Anmeldung (OAuth + PKCE): Werkzeuge gegen die echte DB, Festschreiben,
      Fenster-Route über die öffentliche Adresse (CORS, Schlüsselpflicht, Größe, Typ, einmal, Ablage im Objekt mit Jahr). Räumt ab.
   Aufruf:  node tools/mcp-jahresabschluss-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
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
const RPC = require(B('services/mcpRpc.js'));
const V = require(B('services/mcp/visuell.js'));
const J = require(B('services/mcp/jahr.js'));
const DOK = require(B('services/mcp/dokumente.js'));
const PR = require(B('services/mcp/prompts.js'));
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true, deal_score_v2: true };
RPC._setzePlanLeser(async () => ({ plan_id: 'investor', plan_features: ALLE }));
V._setzePlanLeser(async () => ({ plan_id: 'investor', plan_features: ALLE }));
V._setzeProfilLeser(async () => ({ ds: { ds2: {} } }));
const BASIS = 'https://app.staging.dealpilot.immo';
const Z = { user_id: 'u1', zugang_id: 61, role: 'user', zustand: {}, dokumente_lesen: true };
let rid = 0;
const rpc = (method, params) => RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, Z, BASIS);
const ruf = async (name, args) => (await rpc('tools/call', { name, arguments: args || {} })).result;
const HEUTE = new Date().getFullYear(), VJ = HEUTE - 1;

/* ── Testobjekt (erfundene Daten) ── */
const OID = '44444444-2222-4333-8444-555555555555';
const DATEN = { str: 'Jahresweg', hnr: '5', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '80', kp: '200.000', nkm: '700', d1: '160.000', d1z: '3,5', d1t: '2',
  d1_bindj: '10', kaufdat: (HEUTE - 4) + '-03-15', halter: 'privat', _deal_won: true, geb_ant: '80', afa_satz: '2', hg_ul: '180', hg_nul: '70',
  _dealpilot_score: 64, _ds2_score: 58, _ds2_computed: false, _kpis_dscr: 1.1, _kpis_rs_bindung: 120000, _kpis_bindung_ende: (HEUTE + 6) + '-03',
  _ankauf: { kurz: { _kpis_bmy: 4.2 }, plan: [{ cal: HEUTE - 3, nkm_y: 8400, cfop_y: 900, rs: 156000 }, { cal: VJ, nkm_y: 8568, cfop_y: 1100, rs: 148000 }] },
  _jahre: { [String(VJ)]: { nkm_j: '8.400', rs_ist: 147500, steuer_status: 'erklaert' }, [String(HEUTE - 3)]: { nkm_j_vivi: 8350 } },
  _dok_auswertung: { dokumente: [{ typ: 'hausgeld', art: 'Wirtschaftsplan', jahr: VJ }] } };
const TR = [
  { year: HEUTE - 3, einnahmen_vv: 8400, einnahmen_km: 8400, einnahmen_nk: 0, immo_result: -4200, refund: 1764, marginal_tax_rate: 0.42, schuldzinsen: 5600, afa: 3200, nk_n_umlf: 800, erhaltungsaufwand: 3000 },
  { year: HEUTE - 2, einnahmen_vv: 8500, einnahmen_km: 8500, einnahmen_nk: 0, immo_result: -1000, refund: 420, marginal_tax_rate: 0.42, schuldzinsen: 5400, afa: 3200, nk_n_umlf: 900 },
  { year: VJ, einnahmen_vv: 8568, einnahmen_km: 8568, einnahmen_nk: 0, immo_result: 300, refund: -126, marginal_tax_rate: 0.42, schuldzinsen: 5200, afa: 3200, nk_n_umlf: 800, hausverwaltung: 68 - 1000 + 1000 },
  { year: HEUTE, einnahmen_vv: 8700, einnahmen_km: 8700, einnahmen_nk: 0, immo_result: 650, refund: -273, marginal_tax_rate: 0.42, schuldzinsen: 5000, afa: 3200, nk_n_umlf: 800, sonst_kosten: 50 }
];
let zeile = { id: OID, name: 'Jahresweg 5', seq_no: (HEUTE - 4) + '-005', created_at: '2022-01-01', updated_at: '2026-11-01', data: DATEN, ai_analysis: null, version: 7 };
let geschrieben = [], einlesen = [];
const FHASH = {};
POOL._q = async (sql, args) => {
  args = args || [];
  if (/^\s*UPDATE objects SET data/i.test(sql)) { geschrieben.push({ sql, args }); if (args[3] !== zeile.version) return { rowCount: 0, rows: [] }; zeile = Object.assign({}, zeile, { data: JSON.parse(args[2]), version: zeile.version + 1 }); return { rowCount: 1, rows: [{ version: zeile.version }] }; }
  if (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) return args[0] === OID && args[1] === 'u1' ? { rowCount: 1, rows: [Object.assign({}, zeile)] } : { rowCount: 0, rows: [] };
  if (/FROM objects WHERE user_id = \$1 AND kunden_freigabe_id IS NULL/.test(sql)) return { rowCount: 1, rows: [Object.assign({}, zeile)] };
  if (/FROM tax_records t JOIN objects o/.test(sql)) return { rowCount: TR.length, rows: TR.map((t) => Object.assign({}, t)) };
  if (/FROM tax_records WHERE user_id = \$1 AND year = \$2/.test(sql)) { const t = TR.find((x) => x.year === args[1]); return t ? { rowCount: 1, rows: [Object.assign({ object_id: OID }, t)] } : { rowCount: 0, rows: [] }; }
  if (/count\(\*\)::int AS n FROM mcp_einlesen/.test(sql)) return { rowCount: 1, rows: [{ n: 0 }] };
  if (/INSERT INTO mcp_einlesen/.test(sql)) { einlesen.push(args); return { rowCount: 1, rows: [{ id: 'vvvvvvvv-1111-4111-8111-111111111111' }] }; }
  if (/UPDATE mcp_einlesen SET fenster_hash/.test(sql)) { FHASH.hash = args[1]; FHASH.jahr = args[2]; return { rowCount: 1, rows: [] }; }
  if (/WHERE e\.fenster_hash = \$1/.test(sql)) return args[0] === FHASH.hash ? { rowCount: 1, rows: [{ id: 'v1', user_id: 'u1', link_benutzt_am: FHASH.benutzt || null, link_bis: new Date(Date.now() + 60000), status: 'wartet', ergebnis: {}, jahr: FHASH.jahr, ziel_objekt: OID }] } : { rowCount: 0, rows: [] };
  if (/WHERE fenster_hash = \$1 AND link_benutzt_am IS NULL/.test(sql)) { if (args[0] !== FHASH.hash || FHASH.benutzt) return { rowCount: 0, rows: [] }; FHASH.benutzt = new Date(); return { rowCount: 1, rows: [{ id: 'v1', user_id: 'u1' }] }; }
  if (/SELECT data->>'str'/.test(sql)) return { rowCount: 1, rows: [{ str: 'Jahresweg', hnr: '5' }] };
  return { rowCount: 0, rows: [] };
};

console.log('A · ohne Datenbank');
const tools = (await rpc('tools/list')).result.tools;
const T = {}; tools.forEach((t) => { T[t.name] = t; });
ok(['steuer_verlauf', 'objekt_cockpit', 'jahresabschluss', 'jahresabschluss_festschreiben'].every((x) => T[x]), 'tools/list: steuer_verlauf, objekt_cockpit, jahresabschluss, jahresabschluss_festschreiben');
ok(['steuer_verlauf', 'objekt_cockpit', 'jahresabschluss'].every((x) => T[x]._meta.ui.resourceUri === V.UI_URI && T[x].outputSchema && T[x].annotations.readOnlyHint === true), 'drei Lesewerkzeuge mit Ansicht und outputSchema, readOnly');
ok(T.jahresabschluss_festschreiben.annotations.readOnlyHint === false && T.jahresabschluss_festschreiben.inputSchema.properties.bestaetigung, 'Festschreiben: schreibend, mit Einmal-Bestätigung im Schema');
ok(['steuer_verlauf', 'objekt_cockpit', 'jahresabschluss', 'jahresabschluss_festschreiben'].every((x) => /Wann nehmen/.test(T[x].description) && /Wann nicht/.test(T[x].description)), 'Werkzeugpflege: Wann nehmen und Wann nicht');
ok(T.unterlagen_hochladen._meta && T.unterlagen_hochladen._meta.ui.resourceUri === V.HOCH_URI && T.unterlagen_hochladen.inputSchema.properties.jahr, 'unterlagen_hochladen: Ansicht ui://dealpilot/hochladen-… und Parameter jahr');
const rr = (await rpc('resources/read', { uri: V.HOCH_URI })).result;
ok(rr && rr.contents[0].mimeType === 'text/html;profile=mcp-app' && JSON.stringify(rr.contents[0]._meta.ui.csp.connectDomains) === JSON.stringify([BASIS]) && rr.contents[0]._meta.ui.csp.resourceDomains.length === 0,
  'Hochlade-Ansicht: connectDomains nur der eigene Ursprung (' + JSON.stringify(rr && rr.contents[0]._meta.ui.csp.connectDomains) + ')');
ok((await rpc('resources/list')).result.resources.some((r) => r.uri === V.HOCH_URI), 'resources/list führt die Hochlade-Ansicht');
const html = rr.contents[0].text;
ok(/X-DP-Fenster/.test(html) && /credentials: 'omit'/.test(html) && /type="file"/.test(html) && !/https?:\/\/(?!www\.w3\.org)/i.test(html) && !/claude|anthropic/i.test(html),
  'Ansicht: Datei-Wahl, Schlüssel im Kopf, ohne Anmeldedaten, keine fremde Adresse, keine Fremdmarke');

/* ── steuer_verlauf ── */
const sv = await ruf('steuer_verlauf', { id: OID });
const S = sv.structuredContent;
ok(sv.isError === false && S.ok && S.art === 'steuerverlauf' && S.jahre.length === 4, 'steuer_verlauf: vier gespeicherte Jahre');
ok(S.jahre.every((r, i) => r.einnahmen === TR[i].einnahmen_vv && r.ergebnis_vv === TR[i].immo_result && r.steuerwirkung === TR[i].refund), 'Einnahmen, Ergebnis V+V, Steuerwirkung == tax_records');
ok(S.jahre.every((r, i) => r.werbungskosten === Math.round((TR[i].einnahmen_vv - TR[i].immo_result) * 100) / 100), 'Werbungskosten = Einnahmen − Ergebnis (gespeichert)');
const r0 = S.jahre[0];
ok(r0.gruppen.finanzierung === 5600 && r0.gruppen.afa === 3200 && r0.gruppen.bewirtschaftung === 800 && r0.gruppen.erhaltung === 3000 && r0.gruppen.anlage_v_weitere === undefined, 'Gruppen = Summen der gespeicherten Posten, ohne Rest');
ok(S.jahre[2].gruppen.anlage_v_weitere === 8268 - 5200 - 3200 - 800 - 68, 'Rest ohne Posten steht als „weitere Angaben der Anlage V“ (' + S.jahre[2].gruppen.anlage_v_weitere + ')');
ok(S.wendepunkt === VJ, 'Wendepunkt = ab hier dauerhaft positiv (' + S.wendepunkt + ')');
ok(S.summen.steuerwirkung === Math.round(TR.reduce((s, t) => s + t.refund, 0) * 100) / 100 && S.verlustjahre === 2, 'Summen und Verlustjahre');
ok(S.jahre[2].stand === 'erklaert' && S.nicht_enthalten.some((x) => /Cashflow nach Steuern/.test(x)), 'Steuerstand aus _jahre, ehrlich: Cashflow nach Steuern nicht enthalten');
ok(/Steuerverlauf/.test(sv.content[0].text) && /\| Jahr \| Einnahmen/.test(sv.content[0].text) && S.link.indexOf('reiter=steuer') > 0, 'Markdown-Rückfall und Link auf Reiter Steuer');
ok(J.wendepunkt([{ jahr: 1, ergebnis_vv: -1 }, { jahr: 2, ergebnis_vv: 1 }, { jahr: 3, ergebnis_vv: -1 }, { jahr: 4, ergebnis_vv: 2 }]) === 4, 'Gegenprobe Wendepunkt: Rückfall ins Minus verschiebt ihn (4)');

/* ── objekt_cockpit ── */
const oc = (await ruf('objekt_cockpit', { id: OID })).structuredContent;
const jv = oc.jahre.find((x) => x.jahr === VJ), j3 = oc.jahre.find((x) => x.jahr === HEUTE - 3);
ok(oc.ok && oc.art === 'cockpit' && jv && jv.miete_plan === 8568 && jv.miete_ist === 8400 && jv.miete_abweichung === -168 && jv.restschuld_ist === 147500 && jv.restschuld_abweichung === -500,
  'Cockpit: Plan gegen Ist == _ankauf.plan und _jahre (Miete −168, Restschuld −500)');
ok(j3 && j3.miete_quelle === 'ViVi' && j3.miete_ist === 8350, 'Ist-Miete aus ViVi, wenn keine eigene da ist');
ok(oc.hausgeld && oc.hausgeld.plan_monat.gesamt === 250 && oc.hausgeld.unterlagen[0].art === 'Wirtschaftsplan', 'Hausgeld im Plan (hg_ul + hg_nul) und Hausgeld-Unterlagen je Jahr');
ok(oc.finanzierung.restschuld_bindungsende === 120000 && oc.steuer.length === 4 && oc.nicht_enthalten.length === 2 && oc.link.indexOf('reiter=pilot') > 0, 'Restschuld Ende Zinsbindung, Steuer je Jahr, ehrlich Weggelassenes, Link Cockpit');
ok(oc.scores.anzeige === 'dealpilot' && oc.scores.dealscore.punkte === 64, 'Cockpit-Score: Investor-Plan, aber Investor-Score nicht gerechnet → DealPilot-Score');

/* ── jahresabschluss ── */
const ja = (await ruf('jahresabschluss', { jahr: VJ })).structuredContent;
const o1 = ja.objekte && ja.objekte[0];
ok(ja.ok && ja.art === 'jahresabschluss' && ja.jahr === VJ && ja.anzahl === 1 && o1.id === OID, 'jahresabschluss (Portfolio): ein Bestandsobjekt');
ok(o1.schritte.map((s) => s.schritt).join(',') === 'miete,wert,haus,steuer,fest' && o1.schritte[0].stand === 'erledigt' && o1.schritte[3].stand === 'teilweise', 'Fünf Schritte wie der Assistent (Miete erledigt, Steuer erklärt = teilweise)');
ok(o1.unterlagen_fehlen.some((u) => /Zinsbescheinigung/.test(u.unterlage)) && o1.unterlagen_fehlen.some((u) => /Hausgeld-Jahresabrechnung/.test(u.unterlage)), 'fehlende Unterlagen aus der Steuer-Checkliste (Zinsbescheinigung, Hausgeldabrechnung …)');
ok(o1.hochladen.werkzeug === 'unterlagen_hochladen' && o1.hochladen.argumente.id === OID && o1.hochladen.argumente.jahr === VJ && o1.festschreiben, 'je Objekt der Hochlade-Weg mit Objekt und Jahr, Festschreiben angeboten');
ok(o1.steuer && o1.steuer.ergebnis_vv === 300 && o1.jahresbuch.miete_plan === 8568 && ja.summe.ergebnis_vv === 300, 'Jahreszahlen == Steuerverlauf und Jahresbuch');
ok((await ruf('jahresabschluss', { jahr: HEUTE + 1 })).structuredContent.ok === false, 'Zukunftsjahr: abgewiesen');

/* ── v6050c · jahresabgleich_gefuehrt: Schritt für Schritt, Schreiben nur nach Rückfrage, dieselben Felder wie das Jahresbuch ── */
const SC = (r) => r.structuredContent || JSON.parse(r.content[r.content.length - 1].text);
const jahreVorher = JSON.parse(JSON.stringify(zeile.data._jahre));
geschrieben = [];
const tl6 = (await rpc('tools/list')).result.tools.find((t) => t.name === 'jahresabgleich_gefuehrt');
ok(tl6 && tl6._meta.ui.resourceUri === V.UI_URI && tl6.annotations.readOnlyHint === false && tl6.inputSchema.properties.bestaetigung && /Wann nehmen/.test(tl6.description), 'jahresabgleich_gefuehrt: in tools/list, schreibend, mit Einmal-Bestätigung und Ansicht');
const g1 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ }));
ok(g1.ok && g1.art === 'jahresabgleich' && g1.schritte.length === 5 && g1.schritt && geschrieben.length === 0 && !g1.bestaetigung_noetig, 'ohne antworten: liest den ersten offenen Schritt (' + g1.schritt + '), keine Rückfrage, nichts geschrieben' + (g1.ok ? ' ' + JSON.stringify({ n: g1.schritte && g1.schritte.length, gs: geschrieben.length, b: g1.bestaetigung_noetig }) : ''));
const g2 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'miete' }));
ok(g2.felder.find((f) => f.antwort === 'miete_ist_jahr').aktuell === '8.400' && g2.zahlen.miete_plan === 8568 && g2.naechster_schritt.schritt === 'wert', 'Schritt Miete: gespeicherte Kaltmiete 8.400, Plan 8.568 aus dem Ankauf, nächster Schritt Wert');
const g3 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'miete', antworten: { miete_ist_jahr: 9000, leer_monate: 1 } }));
ok(g3.bestaetigung_noetig === true && geschrieben.length === 0 && g3.vorschau.ergebnis.aenderungen.length === 2 && g3.vorschau.ergebnis.aenderungen[0].alt === '8.400' && g3.vorschau.ergebnis.aenderungen[0].neu === '9000',
  'mit antworten: Rückfrage mit alt 8.400 und neu 9000, nichts geschrieben');
const g4 = SC(await ruf(g3.naechster_aufruf.name, g3.naechster_aufruf.arguments));
const j4 = zeile.data._jahre[String(VJ)];
ok(g4.ok && g4.gespeichert && geschrieben.length === 1 && j4.nkm_j === '9000' && j4.leer_monate === '1' && j4.steuer_status === 'erklaert' && j4.rs_ist === 147500 && j4.geaendert_am, 'nach dem Ja: _jahre.nkm_j und leer_monate geschrieben (wie jahresbuch.js setzen), übrige Felder unverändert');
const g5 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'miete', antworten: { leer_monate: 15 } }));
ok(g5.ok === false && /keine gültige Zahl/.test(g5.hinweis) && geschrieben.length === 1, 'ungültige Antwort (15 Monate): abgewiesen, nichts geschrieben');
const g6 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: HEUTE }));
ok(g6.ok === false && /abgeschlossene Jahre/.test(g6.hinweis), 'laufendes Jahr: abgewiesen');
const g7 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer' }));
ok(g7.felder[0].antwort === 'steuerstand' && g7.felder[0].aktuell === 'erklärt' && g7.zahlen && g7.zahlen.ergebnis_vv === 300, 'Schritt Steuer: Stand erklärt und Ergebnis V+V aus tax_records');
const g8 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'fest' }));
ok(g8.aktion && g8.aktion.werkzeug === 'jahresabschluss_festschreiben', 'Schritt Festschreiben: bietet jahresabschluss_festschreiben an (eigene Rückfrage)');
if (process.env.MCP_DUMP) fs.writeFileSync(path.join(process.env.MCP_DUMP, 'jahresabgleich-v6050.json'), JSON.stringify({ e: g2, meta: null }));
zeile = Object.assign({}, zeile, { data: Object.assign({}, zeile.data, { _jahre: jahreVorher }) });   /* für die Festschreiben-Prüfung unten wieder der Ausgangsstand */

/* ── jahresabschluss_festschreiben ── */
geschrieben = [];
const f0 = (await ruf('jahresabschluss_festschreiben', { id: OID, jahr: VJ })).structuredContent || JSON.parse((await ruf('jahresabschluss_festschreiben', { id: OID, jahr: VJ })).content[1].text);
ok(f0.bestaetigung_noetig === true && geschrieben.length === 0 && f0.vorschau.ergebnis.festschreiben.length === 4, 'Festschreiben ohne Bestätigung: Rückfrage mit vier Schritten, nichts geschrieben');
const f1 = await ruf('jahresabschluss_festschreiben', { id: OID, jahr: VJ, bestaetigt: true });
const f1e = f1.structuredContent || JSON.parse(f1.content[f1.content.length - 1].text);
ok(f1e.bestaetigung_noetig === true && geschrieben.length === 0, 'bestaetigt:true ohne Token: wieder nur Rückfrage (v6020)');
const f2 = await ruf(f0.naechster_aufruf.name, f0.naechster_aufruf.arguments);
const f2e = f2.structuredContent || JSON.parse(f2.content[f2.content.length - 1].text);
const fest = zeile.data._jahre[String(VJ)];
ok(f2e.ok === true && geschrieben.length === 1 && fest.fest && fest.fest.miete && fest.fest.steuer && fest.fest.wert && fest.fest.haus && fest.fest_protokoll[0].wer === 'DealPilot für Claude'
  && fest.nkm_j === '8.400' && fest.steuer_status === 'erklaert', 'mit naechster_aufruf: _jahre.fest und Protokoll geschrieben, übrige Jahresfelder unverändert');
const f3 = await ruf(f0.naechster_aufruf.name, f0.naechster_aufruf.arguments);
ok(geschrieben.length === 1 && /bestaetigung_noetig|Nichts zu tun/.test(JSON.stringify(f3)), 'derselbe Token ein zweites Mal: nichts geschrieben');
const fh = await ruf('jahresabschluss_festschreiben', { id: OID, jahr: HEUTE });
ok(/vergangene Jahre/.test(JSON.stringify(fh)) && geschrieben.length === 1, 'laufendes Jahr: abgewiesen');
const fs1 = await ruf('jahresabschluss_festschreiben', { id: OID, jahr: VJ, steuerstand: 'bescheid' });
ok(/festgeschrieben/.test(JSON.stringify(fs1)) && geschrieben.length === 1, 'Steuerstand ändern bei festgeschriebener Steuer: abgewiesen');
const g9 = (await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'miete', antworten: { miete_ist_jahr: 9100, restschuld_ist: 140000 } })).structuredContent;
ok(g9 && g9.ok === false && /festgeschrieben/.test(g9.hinweis) && geschrieben.length === 1, 'v6050c · festgeschriebenes Jahr: Miete und Restschuld im geführten Abgleich gesperrt (wie feldGesperrt der App)');

/* ── unterlagen_hochladen mit jahr: Fenster-Schlüssel nur in _meta ── */
const h0 = await ruf('unterlagen_hochladen', { id: OID, jahr: VJ });
const h0e = h0.structuredContent;
ok(h0e && h0e.bestaetigung_noetig === true && einlesen.length === 0, 'unterlagen_hochladen: erst Rückfrage, kein Link');
const h1 = await ruf(h0e.naechster_aufruf.name, h0e.naechster_aufruf.arguments);
const H = h1.structuredContent, M = h1._meta && h1._meta['dealpilot/hochladen'];
ok(H && H.ok && H.art === 'hochladen' && H.im_fenster === true && H.jahr === VJ && einlesen.length === 1 && FHASH.jahr === VJ, 'mit Bestätigung: Vorgang mit Jahr, Hochladen im Fenster möglich');
ok(M && M.url === BASIS + '/api/v1/mcp-einlesen/fenster' && /^[A-Za-z0-9_-]{40,60}$/.test(M.schluessel) && M.max_dateien === 10 && M.max_mb === 20, 'Fenster-Adresse, Schlüssel, Grenzen (10 Dateien, 20 MB) in _meta');
const sichtbar = JSON.stringify(H) + h1.content.map((c) => c.text).join('');
ok(M && sichtbar.indexOf(M.schluessel) < 0 && /Hochlade-Seite öffnen/.test(h1.content[0].text), 'Schlüssel weder im Text noch im structuredContent, Link als Rückfall im Text');
ok(/landen|Ablage/.test(H.ablage) && /Jahr/.test(H.ablage), 'Hinweis: Originale in der Ablage des Objekts mit Jahr');
const fl = await DOK.fensterLesen(M.schluessel), fx = await DOK.fensterLesen('A'.repeat(43));
ok(fl && fl.jahr === VJ && !fx, 'Fenster-Schlüssel findet nur seinen Vorgang (nur SHA-256 gespeichert)');
ok(FHASH.hash !== M.schluessel && FHASH.hash.length === 64, 'gespeichert ist nur der Hash');
const e1 = await DOK.fensterEinloesen(M.schluessel), e2 = await DOK.fensterEinloesen(M.schluessel);
ok(e1 && !e2, 'einmal nutzbar: zweites Einlösen abgewiesen');
ok(DOK.herkunftErlaubt('https://abcdef0123456789abcdef0123456789.claudemcpcontent.com') && DOK.herkunftErlaubt('https://x.web-sandbox.oaiusercontent.com')
  && !DOK.herkunftErlaubt('https://claudemcpcontent.com.boese.de') && !DOK.herkunftErlaubt('https://boese.de') && !DOK.herkunftErlaubt(undefined) && !DOK.herkunftErlaubt('http://a.claudemcpcontent.com'),
  'Herkunft: nur Sandbox-Ursprünge der Hosts (https), keine Nachahmung, keine fehlende Herkunft');
const ix = fs.readFileSync(B('index.js'), 'utf8');
ok(ix.indexOf("'/api/v1/mcp-einlesen/fenster'") > 0 && ix.indexOf("'/api/v1/mcp-einlesen/fenster'") < ix.indexOf('app.use(cors('), 'Fenster-Route VOR dem allgemeinen cors() eingehängt');
const dq = fs.readFileSync(B('services/mcp/dokumente.js'), 'utf8');
ok(!/setHeader\('Access-Control-Allow-Credentials/.test(dq) && /fileSize: MAX_BYTES, files: MAX_DATEIEN/.test(dq.slice(dq.indexOf('function fensterRouter'))) && /vorschau'\)\.darf/.test(dq), 'Fenster-Route: keine Anmeldedaten, Größen wie die Seite, Vorschau-Sperre mcp');
ok(fs.existsSync(path.join(WURZEL, 'backend/migrations/143_mcp_einlesen_fenster.sql')), 'Migration 143 (fenster_hash, jahr)');

/* ── Prompt ── */
const pg = PR.holen('jahresabschluss', { jahr: String(VJ) });
ok(pg && /jahresabschluss mit jahr/.test(pg.messages[0].content.text) && /unterlagen_hochladen mit id und jahr/.test(pg.messages[0].content.text) && /jahresabschluss_festschreiben/.test(pg.messages[0].content.text), 'Prompt „Jahresabschluss“ mit Ablauf');
ok(!/[–;]/.test(J.WERKZEUGE.map((w) => w.beschreibung).join(' ') + pg.messages[0].content.text), 'Kundentexte ohne Gedankenstrich und Semikolon');

/* Muster für Bildschirmfotos der Ansicht (--dump=<Ordner>): structuredContent und _meta, erfundene Daten */
const dumpArg = process.argv.find((x) => x.indexOf("--dump=") === 0);
if (dumpArg) { const d = dumpArg.slice(7); fs.mkdirSync(d, { recursive: true }); [["steuerverlauf", S, null], ["cockpit", oc, null], ["jahresabschluss", ja, null], ["hochladen", H, h1._meta]].forEach(([k, e, m]) => fs.writeFileSync(path.join(d, k + ".json"), JSON.stringify({ e: e, meta: m }))); }

/* ── B · live ── */
if (process.argv.includes('--live')) {
  console.log('B · live gegen Staging');
  const server = process.env.STAGING || 'root@116.203.214.11';
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-jahresabschluss-pruefen.live.cjs'), 'utf8');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 400000 });
    const aus = String(r.stdout || '') + String(r.stderr || '');
    aus.split('\n').forEach((z) => {
      if (/^OK /.test(z)) ok(true, z.slice(3)); else if (/^ROT /.test(z)) ok(false, z.slice(4)); else if (/^INFO /.test(z)) console.log('  ..  ' + z.slice(5));
    });
    ok(/^ENDE/m.test(aus), 'Live-Lauf vollständig');
  }
}
console.log('\n' + (n - fehler) + ' von ' + n + ' Punkten grün' + (fehler ? ', ' + fehler + ' ROT' : ''));
process.exit(fehler ? 1 : 0);
