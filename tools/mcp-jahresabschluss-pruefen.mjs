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
   C  v6210 ohne Datenbank: jahresabschluss mit objekt_id und für das Portfolio (Wasserfall, Ist gegen Plan, Cashflow, Fortschritt,
      fehlende Anlage V als Hinweis, veraltete Posten), eigene Ansicht und Alias, Durchführen über jahresabgleich_gefuehrt (Anlage V,
      Werte aus Unterlagen, Abschluss mit Zusammenfassung), Absprung sprung.js &jahr=.
   K  v6210 Ansicht im Sandbox-Rahmen (Chrome, CSP aus _meta.ui.csp), 1280/800/700/600/390 hell und dunkel, Gegenproben. --ohne-browser
   S  --staging-objekte: echte Staging-Objekte NUR LESEND, Werkzeug == tax_records und == App (DpJahresbuch.zeile), mindestens drei
   Aufruf:  node tools/mcp-jahresabschluss-pruefen.mjs [--live] [--staging-objekte] [--ohne-browser] [--bilder=<ordner>]     RC=0 sauber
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
  if (/SELECT data->>'str'/.test(sql)) return { rowCount: 1, rows: [{ str: 'Jahresweg', hnr: '5' }] };   /* v6530: vor dem Objekt-Zweig, die Anschriftenabfrage (eigeneObjekte.js) traegt jetzt auch den Ausschluss */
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
ok(['steuer_verlauf', 'objekt_cockpit'].every((x) => T[x]._meta.ui.resourceUri === V.UI_URI) && T.jahresabschluss._meta.ui.resourceUri === J.JA_URI
  && ['steuer_verlauf', 'objekt_cockpit', 'jahresabschluss'].every((x) => T[x].outputSchema && T[x].annotations.readOnlyHint === true), 'drei Lesewerkzeuge mit Ansicht und outputSchema, readOnly (jahresabschluss seit v6210 mit eigener Ansicht ' + J.JA_URI + ')');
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

/* ══ C · v6210 · Jahresabschluss mit Zahlen, Portfolio, eigener Ansicht, Durchführen (ohne Datenbank) ══════════════════════
   Marcel 05.12.2026: „Kann der MCP-Connector auch den Jahresabschluss von Objekten, und auch von den Objekten des ganzen Jahres,
   und auch visualisiert?“ und „ja, aber über den MCP“. Werte nur aus Gespeichertem, nie eine eigene Steuerrechnung. */
{
console.log('C · v6210 Jahresabschluss je Objekt und Portfolio, Durchführen');
zeile = Object.assign({}, zeile, { data: Object.assign({}, zeile.data, { _jahre: JSON.parse(JSON.stringify(jahreVorher)) }), version: zeile.version + 1 });
const T6 = {}; (await rpc('tools/list')).result.tools.forEach((t) => { T6[t.name] = t; });
ok(T6.jahresabschluss._meta.ui.resourceUri === 'ui://dealpilot/jahresabschluss-v6400.html' && T6.jahresabschluss.inputSchema.properties.objekt_id && T6.jahresabschluss.annotations.readOnlyHint === true,
  'tools/list: jahresabschluss mit eigener Ansicht jahresabschluss-v6210 und Parameter objekt_id, nur lesend');
ok((await rpc('resources/list')).result.resources.some((r) => r.uri === J.JA_URI), 'resources/list führt die Ansicht');
const rj = (await rpc('resources/read', { uri: J.JA_URI })).result.contents[0];
ok(rj.mimeType === 'text/html;profile=mcp-app' && JSON.stringify(rj._meta.ui.csp.connectDomains) === JSON.stringify([BASIS]) && rj._meta.ui.csp.resourceDomains.length === 0, 'Ansicht: MCP-App, CSP nur eigener Ursprung');
const ra = (await rpc('resources/read', { uri: 'ui://dealpilot/jahresabschluss-v6030.html' })).result;
ok(ra && ra.contents[0].text === rj.text && ra.contents[0].uri === 'ui://dealpilot/jahresabschluss-v6030.html', 'Alias: älterer Name jahresabschluss-v6030 liefert die neue Fassung');
const JAH = rj.text;
ok(!/https?:\/\/(?!www\.w3\.org)/i.test(JAH.replace(/<!--[\s\S]*?-->/g, '')) && !/<link\b|@import|<img\b[^>]*src="http/i.test(JAH), 'Ansicht ohne externe Ressourcen');
ok(!/(fill|stroke)="var\(/.test(JAH), 'SVG ohne var() in Präsentationsattributen');
ok(/prefers-color-scheme: dark/.test(JAH) && /data-theme="dark"/.test(JAH) && /@container/.test(JAH), 'hell und dunkel, Breite nach der Ansicht (Container-Abfragen)');

const e1 = (await ruf('jahresabschluss', { jahr: VJ, objekt_id: OID })).structuredContent;
const x1 = e1.objekte[0].abschluss, t1 = TR.find((t) => t.year === VJ);
ok(e1.ok && e1.einzeln === true && !e1.portfolio && x1, 'mit objekt_id: Abschluss dieses Objekts, ohne Portfolio');
ok(x1.steuer.einnahmen === t1.einnahmen_vv && x1.steuer.ergebnis_vv === t1.immo_result && x1.steuer.steuerwirkung === t1.refund && x1.steuer.schuldzinsen === t1.schuldzinsen && x1.steuer.afa === t1.afa,
  'Einnahmen, Ergebnis, Steuerwirkung, Schuldzinsen, AfA == gespeicherte Anlage V (tax_records)');
const wf = x1.wasserfall, wfSumme = wf.filter((w) => w.art === 'minus').reduce((s, w) => s + w.betrag, 0);
ok(wf[0].art === 'start' && wf[0].betrag === t1.einnahmen_vv && wf[wf.length - 1].art === 'ende' && wf[wf.length - 1].betrag === t1.immo_result && Math.abs(wf[0].betrag - wfSumme - t1.immo_result) < 1,
  'Wasserfall: Einnahmen minus Gruppen = Ergebnis der Anlage V (' + wf.length + ' Stufen)');
ok(x1.ist_plan.miete_plan === 8568 && x1.ist_plan.miete_ist === 8400 && x1.ist_plan.miete_abweichung === -168 && x1.ist_plan.restschuld_ist === 147500 && x1.ist_plan.restschuld_abweichung === -500,
  'Ist gegen Plan == _ankauf.plan und _jahre (wie jahresbuch.js zeile)');
ok(x1.ist_plan.tilgung_plan === null && x1.ist_plan.tilgung_ist === null, 'Tilgung nur, wenn Restschuld beider Jahre gespeichert ist (Plan hat kein Vorjahr ' + (VJ - 1) + ')');
ok(x1.cashflow.plan_vor_steuer === 1100 && x1.cashflow.stand_vor_steuer === null && /nur DealPilot/.test(x1.cashflow.hinweis), 'Cashflow: Plan aus dem Ankauf, kein Jahresstand gespeichert, ehrlicher Hinweis');
ok(x1.belege.anzahl === 0 && x1.fortschritt.erledigt === 1 && x1.fortschritt.von === 4 && !x1.fortschritt.abgeschlossen && !x1.zusammenfassung, 'Belege-Zahl und Fortschritt (1 von 4), keine Zusammenfassung');
ok(x1.durchfuehren.length >= 3 && x1.durchfuehren.every((d) => d.in_claude && d.grund && d.sprung && /&jahr=/.test(d.sprung)) && x1.durchfuehren.find((d) => d.schritt === 'steuer').werkzeug === 'jahresabgleich_gefuehrt'
  && x1.durchfuehren.find((d) => d.schritt === 'fest').werkzeug === 'jahresabschluss_festschreiben', 'je offenem Schritt: in Claude ja/teilweise, Grund, Werkzeug und Absprung mit Jahr');
ok(x1.pdf && x1.pdf.argumente.art === 'werbungskosten_anlage_v' && x1.pdf.jahre.indexOf(VJ) >= 0, 'PDF: Werbungskosten mit Anlage V, weil ' + VJ + ' in den ersten drei Jahren der Zeitleiste liegt');
ok(!(await ruf('jahresabschluss', { jahr: HEUTE, objekt_id: OID })).structuredContent.objekte[0].abschluss.pdf, 'Gegenprobe PDF: ' + HEUTE + ' liegt nicht in der Aufstellung, kein PDF-Knopf');
ok(/reiter=pilot&jahr=/.test(x1.sprung.jahresabgleich) && /fenster=jahresabschluss/.test(x1.sprung.assistent) && /reiter=steuer/.test(x1.sprung.anlage_v), 'Absprünge: Jahresabgleich mit Jahr, Assistent, Reiter Steuer');
/* fehlende Anlage V */
const jFehlt = HEUTE - 4;
const e2 = (await ruf('jahresabschluss', { jahr: jFehlt, objekt_id: OID })).structuredContent;
const x2 = e2.objekte && e2.objekte[0] && e2.objekte[0].abschluss;
ok(x2 && x2.steuer === null && x2.wasserfall === null && /In der App noch nicht abgeschlossen/.test(x2.steuer_hinweis) && !/\d{3}\.\d{3}|\d+ €/.test(x2.steuer_hinweis),
  'fehlende Anlage V ' + jFehlt + ': Hinweis „in der App noch nicht abgeschlossen“ statt einer Zahl');
/* Portfolio */
const e3 = (await ruf('jahresabschluss', { jahr: VJ })).structuredContent;
ok(e3.portfolio && e3.portfolio.summe.ergebnis_vv === t1.immo_result && e3.portfolio.summe.einnahmen === t1.einnahmen_vv && e3.portfolio.kennzahlen.dscr.mittel === 1.1 && e3.portfolio.fortschritt.je_objekt.length === 1,
  'Portfolio: Summen == Objekte, Ø DSCR, Fortschritt je Objekt');
ok(/\*\*Portfolio /.test((await ruf('jahresabschluss', { jahr: VJ })).content[0].text), 'Markdown-Rückfall mit Portfolio-Tabelle');
/* veraltet: Posten nach dem Speichern geändert */
const mitOv = Object.assign({}, zeile.data, { _tax_overrides: { ['y' + VJ]: { schuldzinsen: 6000 } } });
const zAlt = zeile; zeile = Object.assign({}, zeile, { data: mitOv });
const e4 = (await ruf('jahresabschluss', { jahr: VJ, objekt_id: OID })).structuredContent.objekte[0].abschluss;
ok(e4.steuer.veraltet && e4.steuer.veraltet[0].feld === 'schuldzinsen' && e4.steuer.ergebnis_vv === t1.immo_result && /noch nicht eingerechnet/.test(e4.steuer_hinweis), 'geänderter Posten: als „noch nicht eingerechnet“ gekennzeichnet, Ergebnis bleibt der gespeicherte Wert (keine eigene Rechnung)');
zeile = zAlt;

/* Durchführen: Anlage V über den geführten Abgleich */
geschrieben = [];
const d1 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer' }));
ok(d1.felder.some((f) => f.antwort === 'schuldzinsen' && f.aktuell === '5200') && d1.sprung && /reiter=steuer/.test(d1.sprung) && geschrieben.length === 0, 'Schritt Steuer zeigt die Posten der Anlage V (Schuldzinsen 5200) und den Absprung');
const d2 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer', antworten: { schuldzinsen: '5.410,40', nebenkosten_nicht_umlagefaehig: 900 } }));
ok(d2.bestaetigung_noetig === true && geschrieben.length === 0 && d2.vorschau.ergebnis.aenderungen.length === 2 && /neu, sobald du das Objekt öffnest/.test(d2.vorschau.ergebnis.folge), 'Anlage V: erst Rückfrage mit alt und neu, Hinweis auf die Neuberechnung in der App');
await ruf(d2.naechster_aufruf.name, d2.naechster_aufruf.arguments);
const ov1 = zeile.data._tax_overrides && zeile.data._tax_overrides['y' + VJ];
ok(geschrieben.length === 1 && ov1 && ov1.schuldzinsen === 5410 && ov1.nk_n_umlf === 900 && !geschrieben.some((g) => /tax_records/i.test(g.sql)), 'nach dem Ja: _tax_overrides wie dpSteuerSetzen (gerundet), tax_records unberührt (keine Steuerrechnung im Backend)');
const d3 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: jFehlt + 0, schritt: 'steuer', antworten: { schuldzinsen: 100 } }));
ok(d3.ok === false && geschrieben.length === 1, 'Jahr ohne gespeicherte Anlage V: Posten abgewiesen (' + String(d3.hinweis || '').slice(0, 60) + ')');
/* Werte aus Unterlagen übernehmen */
zeile = Object.assign({}, zeile, { data: Object.assign({}, zeile.data, { _dok_eingang: JSON.stringify({ herkunft: {} }), _dok_auswertung: { dokumente: [{ typ: 'hausgeld', art: 'Wirtschaftsplan', jahr: VJ, label: 'Abrechnung ' + VJ, steuer: [{ jahr: VJ, feld: 'hausverwaltung', wort: 'Verwaltung', betrag: 420 }] }] } }) });
const d4 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer' }));
ok(d4.vorschlaege && d4.vorschlaege[0].feld === 'hausverwaltung' && d4.vorschlaege[0].betrag === 420, 'Vorschläge der Unterlagen, die in der Anlage V fehlen (wie unterlagenOffen der App)');
const d5 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer', antworten: { unterlagen_uebernehmen: true } }));
await ruf(d5.naechster_aufruf.name, d5.naechster_aufruf.arguments);
const ein5 = JSON.parse(zeile.data._dok_eingang);
ok(zeile.data._tax_overrides['y' + VJ].hausverwaltung === 420 && typeof zeile.data._dok_eingang === 'string' && ein5.herkunft['y' + VJ].hausverwaltung.quelle === 'Unterlage' && ein5.herkunft['y' + VJ].hausverwaltung.betrag === 420,
  'übernommen: Wert und Herkunft „Unterlage“ wie herkunftSetzen, _dok_eingang bleibt Text');
/* Abschluss: alle vier Schritte festgeschrieben */
zeile = Object.assign({}, zeile, { data: Object.assign({}, zeile.data, { _tax_overrides: {}, _jahre: Object.assign({}, zeile.data._jahre, { [String(VJ)]: Object.assign({}, zeile.data._jahre[String(VJ)], { fest: { miete: '2026-12-05', wert: '2026-12-05', haus: '2026-12-05', steuer: '2026-12-05' } }) }) }) });
const d6 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'steuer', antworten: { schuldzinsen: 1 } }));
ok(d6.ok === false && /festgeschrieben/.test(JSON.stringify(d6)), 'festgeschriebene Steuer: Posten der Anlage V gesperrt');
const e5 = (await ruf('jahresabschluss', { jahr: VJ })).structuredContent;
ok(e5.objekte[0].abschluss.fortschritt.abgeschlossen && e5.objekte[0].abschluss.zusammenfassung.indexOf('Jahr ' + VJ + ' abgeschlossen für Objekt Jahresweg 5.') === 0 && e5.portfolio.fortschritt.abgeschlossen === 1 && e5.objekte[0].abschluss.durchfuehren.length === 0,
  'alle Schritte fest: „Jahr ' + VJ + ' abgeschlossen für Objekt …“, im Portfolio 1 von 1 abgeschlossen');
const d7 = SC(await ruf('jahresabgleich_gefuehrt', { id: OID, jahr: VJ, schritt: 'fest' }));
ok(d7.zusammenfassung && /abgeschlossen/.test(d7.zusammenfassung) && d7.fortschritt.abgeschlossen, 'geführter Abgleich nennt am Ende die Zusammenfassung');
/* Kundentexte, E1 */
const texte = JSON.stringify([x1.durchfuehren.map((d) => d.grund), x1.cashflow.hinweis, x2.steuer_hinweis, e4.steuer_hinweis, e3.hinweis, e3.portfolio.kennzahlen.hinweis, d2.vorschau.ergebnis.folge, d1.frage, d1.nur_in_der_app,
  T6.jahresabschluss.description, T6.jahresabgleich_gefuehrt.description, PR.holen('jahresabschluss', { jahr: String(VJ) }).messages[0].content.text]);
ok(!/[–;]/.test(texte), 'Kundentexte ohne Gedankenstrich und Semikolon');
ok(!/kaufempfehlung|kaufen sie|jetzt kaufen/i.test((JSON.stringify(e3) + JAH).replace(/keine Kaufempfehlung/g, '')), 'Bestand ohne Kaufempfehlung (E1)');
zeile = Object.assign({}, zeile, { data: Object.assign({}, zeile.data, { _jahre: JSON.parse(JSON.stringify(jahreVorher)) }) });
/* Frontend: Absprung mit Jahr */
const sp = fs.readFileSync(path.join(WURZEL, 'frontend/js/sprung.js'), 'utf8'), jag = fs.readFileSync(path.join(WURZEL, 'frontend/js/jahresabgleich.js'), 'utf8'), ixh = fs.readFileSync(path.join(WURZEL, 'frontend/index.html'), 'utf8');
ok(/'datei', 'jahr'(\]|, 'station'\])/.test(sp) && /DpJahresabgleich\.jahrWaehlen\(J\)/.test(sp) && /DpJahresabschluss\.oeffnen\(J\)/.test(sp) && /jahrWaehlen: jahrWaehlen/.test(jag), 'sprung.js: &jahr= wählt das Jahr im Jahresabgleich, &fenster=jahresabschluss öffnet den Assistenten')
/* release-1207 · jahresabgleich.js trägt seit v6310 (Mieterhöhung) einen neueren Buster: ab v6210 genügt, die Frische prüft buster-ebenen-pruefen */
ok(/js\/sprung\.js\?v=v6(2[1-9]|[3-9]\d)\d[a-z]?"/.test(ixh) && /js\/jahresabgleich\.js\?v=v6(2[1-9]|[3-9]\d)\d[a-z]?"/.test(ixh), 'Cache-Buster sprung.js und jahresabgleich.js ab v6210');

/* Fälle für die Ansicht (erfundene Daten): ein Objekt, Portfolio mit drei Objekten, fehlende Anlage V */
const pfFall = JSON.parse(JSON.stringify(e3));
['Lindenweg 3', 'Am Bach 12'].forEach((n, i) => { const k = JSON.parse(JSON.stringify(e3.objekte[0])); k.id = '55555555-2222-4333-8444-55555555555' + i; k.bezeichnung = n; k.adresse = n + ', 32052 Herford';
  k.abschluss.steuer.ergebnis_vv = i ? -2400 : 1800; k.abschluss.steuer.steuerwirkung = i ? 1008 : -756; k.abschluss.steuer.einnahmen = 9000 + i * 3000; k.abschluss.fortschritt = { erledigt: i + 2, von: 4, abgeschlossen: false }; pfFall.objekte.push(k); });
pfFall.anzahl = pfFall.objekte.length;
pfFall.portfolio = J.portfolioBlock(pfFall.objekte, VJ);
globalThis.__jaFaelle = { objekt: e1, portfolio: pfFall, fehlt: e2, fertig: e5 };
}

/* ══ K · v6210 · Ansicht im Sandbox-Rahmen wie in Claude (CSP aus _meta.ui.csp), wie mcp-visuell Block K/K2 ══════════════════
   Objekt, Portfolio (drei Objekte), fehlende Anlage V, abgeschlossenes Jahr. 1280/800/700/600/390, hell und dunkel. Je Fall: keine
   CSP-Sperre, kein Skriptfehler, kein waagrechter Überlauf, Zahlen im DOM == structuredContent (Ergebnis-Karte, Wasserfall-Stufen,
   Tabellenzeilen), Knöpfe „Mit Claude durchführen“ je offenem Schritt, PDF-Knopf nur mit pdf. Sortieren in der Tabelle. Gegenproben:
   Fremdquelle gesperrt, zu breites Element erkannt, falscher Wert in der Ergebnis-Karte erkannt. --bilder=<ordner> legt Bilder ab. */
async function jahresabschlussImBrowser(faelle, praefix) {
  console.log('K · v6210 Jahresabschluss-Ansicht im Sandbox-Rahmen (Chrome, CSP wie _meta.ui.csp)');
  const http = await import('node:http'), os = await import('node:os'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const bilderArg = process.argv.find((x) => x.indexOf('--bilder=') === 0), bilder = bilderArg ? bilderArg.slice(9) : null;
  if (bilder) fs.mkdirSync(bilder, { recursive: true });
  const res = V.ressourceLesen(J.JA_URI, 'https://app.staging.dealpilot.immo').contents[0], csp = res._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self' " + csp.resourceDomains.join(' ') + "; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const HOST = (fx, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__nachrichten=[];
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='ui/message'){window.__nachrichten.push(m.params);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(fx)},_meta:{}}},'*');});
</script></body></html>`;
  let ansicht = res.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z]+)\/(light|dark)$/.exec(req.url);
    if (m && faelle[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(faelle[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-chrome-'));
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
  const MESS = `(()=>{const d=${D};const t=(s)=>{const e=d.querySelector(s);return e?e.textContent.replace(/\\s+/g,' ').trim():null};
const vw=d.documentElement.clientWidth;let breit=[];d.querySelectorAll('body *').forEach((e)=>{const b=e.getBoundingClientRect();if(b.width>0&&(b.right>vw+1||b.left<-1)&&!e.closest('.tw'))breit.push(e.tagName+'.'+String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).slice(0,20)+' '+Math.round(b.right))});
return {vw:vw,sw:d.documentElement.scrollWidth,breit:breit.slice(0,4),csp:window.__csp,fehler:window.__fehler,titel:t('[data-titel]'),
ergebnis:t('[data-kpi="ergebnis"] .kw'),steuerwirkung:t('[data-kpi="steuerwirkung"] .kw'),wf:Array.from(d.querySelectorAll('.wf rect')).map((r)=>Number(r.getAttribute('data-wert'))),
zeilen:Array.from(d.querySelectorAll('table.pf tr[data-oid]')).map((r)=>r.getAttribute('data-oid')),fuehren:d.querySelectorAll('[data-a="fuehren"]').length,pdf:!!d.querySelector('[data-a="pdf"]'),
hinweis:!!d.querySelector('[data-steuer-hinweis]'),fertig:t('[data-fertig]'),h:Math.ceil(d.documentElement.scrollHeight)}})()`;
  async function laden(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${D}.querySelector('.seite')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
  }
  async function messen(fall, thema, breite, bild) {
    await laden(fall, thema, breite);
    const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice();
    if (bild && bilder) {
      await new Promise((r) => setTimeout(r, 250));
      const hoch = await js("document.getElementById('f').getBoundingClientRect().height");
      const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: breite, height: Math.min(16000, Math.ceil(hoch || 900)), scale: 1 } });
      if (s.result && s.result.data) fs.writeFileSync(path.join(bilder, bild + '.png'), Buffer.from(s.result.data, 'base64'));
    }
    return m;
  }
  const eurVz = (v) => (v == null ? 'n. v.' : (v > 0 ? '+' : (v < 0 ? '−' : '')) + Math.abs(Math.round(v)).toLocaleString('de-DE') + ' €');
  function maengel(m, fall) {
    if (!m || m.fehlt) return ['Ansicht fehlt'];
    const f = [], e = faelle[fall];
    if (m.csp.length) f.push('CSP sperrt ' + m.csp.join(', '));
    if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(', '));
    if (m.sw > m.vw) f.push('waagrechter Überlauf ' + m.sw + ' > ' + m.vw);
    if (m.breit.length) f.push('ragt hinaus: ' + m.breit.join(', '));
    if (!e) return f;
    if (e.portfolio && !e.einzeln && e.objekte.length !== 1) {
      if (m.ergebnis !== eurVz(e.portfolio.summe.ergebnis_vv)) f.push('Ergebnis-Karte „' + m.ergebnis + '“ statt ' + eurVz(e.portfolio.summe.ergebnis_vv));
      if (m.zeilen.length !== e.objekte.length) f.push('Tabelle zeigt ' + m.zeilen.length + ' Zeilen');
    } else {
      const x = e.objekte[0].abschluss;
      if (m.ergebnis !== (x.steuer ? eurVz(x.steuer.ergebnis_vv) : 'n. v.')) f.push('Ergebnis-Karte „' + m.ergebnis + '“ statt ' + (x.steuer ? eurVz(x.steuer.ergebnis_vv) : 'n. v.'));
      const soll = (x.wasserfall || []).map((w) => Math.round(w.art === 'minus' ? -w.betrag : w.betrag));
      if (JSON.stringify(m.wf) !== JSON.stringify(soll)) f.push('Wasserfall ' + JSON.stringify(m.wf) + ' statt ' + JSON.stringify(soll));
      /* v6400 · die Strecke ersetzt die Liste der Schritte: EIN Knopf für den gewählten (aktiven) Schritt, sonst keiner */
      const S = e.objekte[0].strecke, ak = S && S.schritte.find((s) => s.schritt === (S.aktiv || 'fest'));
      const offen = S ? (ak && ak.naechster ? 1 : 0) : x.durchfuehren.filter((d) => d.in_claude !== 'nein').length + ((e.objekte[0].unterlagen_fehlen || []).length ? 1 : 0);
      if (m.fuehren !== offen) f.push(m.fuehren + ' Knöpfe „Im Chat“ statt ' + offen);
      if (m.pdf !== !!x.pdf) f.push('PDF-Knopf ' + (m.pdf ? 'da, obwohl die App kein PDF hat' : 'fehlt'));
      if (m.hinweis !== !!x.steuer_hinweis) f.push('Hinweis zur Anlage V ' + (m.hinweis ? 'zu viel' : 'fehlt'));
      if (!!m.fertig !== !!x.zusammenfassung) f.push('Zusammenfassung ' + (m.fertig ? 'zu viel' : 'fehlt'));
    }
    return f;
  }
  try {
    for (const fall of Object.keys(faelle)) for (const thema of ['light', 'dark']) for (const b of [1280, 800, 700, 600, 390]) {
      const bild = (fall === 'fehlt' || fall === 'fertig') && b !== 700 ? null : (praefix || 'jahresabschluss-') + fall + '-' + b + (thema === 'dark' ? '-dunkel' : '');
      const m = await messen(fall, thema, b, bild), f = maengel(m, fall);
      ok(!f.length, 'Ansicht ' + fall + ', ' + (thema === 'dark' ? 'dunkel' : 'hell') + ', ' + b + ' px: ' + (f.length ? f.join('; ') : 'Zahlen wie structuredContent (' + m.ergebnis + '), ohne Überlauf und CSP-Sperre, ' + m.h + ' px hoch'));
    }
    if (faelle.portfolio) {
      await laden('portfolio', 'light', 1280);
      const vor = await js(MESS);
      await js(`${D}.querySelector('th[data-sort="ergebnis"]').click()`); await new Promise((r) => setTimeout(r, 150));
      const nach = await js(MESS);
      const P = faelle.portfolio.objekte.slice().sort((a, b) => b.abschluss.steuer.ergebnis_vv - a.abschluss.steuer.ergebnis_vv).map((o) => o.id);
      ok(JSON.stringify(nach.zeilen) === JSON.stringify(P) && JSON.stringify(vor.zeilen) !== JSON.stringify(nach.zeilen), 'Tabelle sortiert nach Ergebnis (absteigend) beim Antippen des Spaltenkopfs');
      await js(`${D}.querySelector('tr[data-oid]').click()`); await new Promise((r) => setTimeout(r, 150));
      const einzel = await js(MESS);
      ok(einzel.titel && einzel.wf.length > 0 && !!(await js(`!!${D}.querySelector('[data-a="zurueck"]')`)), 'Zeile antippen zeigt den Abschluss des Objekts mit „Zurück zum Portfolio“');
    }
    if (faelle.objekt) {
      await laden('objekt', 'light', 1280);
      await js(`${D}.querySelector('[data-a="fuehren"]').click()`); await new Promise((r) => setTimeout(r, 200));
      const n = await js('window.__nachrichten');
      ok(n && n.length === 1 && Array.isArray(n[0].content) && /Führ mich durch den Schritt|Zeig mir|nachreichen|festschreiben|Was fehlt/.test(JSON.stringify(n[0])), 'Knopf der Strecke schickt dem Chat die Bitte (ui/message, content als Liste)');
    }
    const fx = faelle.objekt ? 'objekt' : Object.keys(faelle)[0];
    ansicht = res.text.replace('</head>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>');
    ok((await messen(fx, 'light', 1280)).csp.length > 0, 'Gegenprobe: Fremdquelle wird von der CSP gesperrt und erkannt');
    ansicht = res.text.replace('</body>', '<div style="width:2000px;height:4px"></div></body>');
    ok(maengel(await messen(fx, 'light', 700), null).some((x) => /Überlauf|ragt hinaus/.test(x)), 'Gegenprobe: ein zu breites Element bei 700 px wird als Überlauf erkannt');
    ansicht = res.text.replace("kpi('ergebnis', 'Ergebnis Anlage V', st ? eurVz(st.ergebnis_vv)", "kpi('ergebnis', 'Ergebnis Anlage V', st ? eurVz(st.ergebnis_vv + 1000)");
    ok(maengel(await messen(fx, 'light', 1280), fx).some((x) => /Ergebnis-Karte/.test(x)), 'Gegenprobe: ein anderer Wert in der Ergebnis-Karte wird erkannt');
  } finally { ansicht = res.text; ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser') && globalThis.__jaFaelle) await jahresabschlussImBrowser(globalThis.__jaFaelle);

/* ══ S · v6210 · --staging-objekte: echte Staging-Objekte NUR LESEND (tools/mcp-jahresabschluss-pruefen.staging.cjs im Container) ══
   Je Objekt mit gespeichertem Jahr: Werkzeug jahresabschluss im Container == gespeicherte Anlage V (tax_records) und == der App:
   DpJahresbuch.zeile() aus frontend/js/jahresbuch.js (echte Datei im vm-Fenster) mit denselben gespeicherten Daten (Plan, Ist,
   Abweichung, Restschuld, Cashflow-Plan). Ohne Anlage V des Jahres: Hinweis statt Zahl. Mindestens drei Objekte. Mit --bilder auch die
   Ansicht mit diesen Daten (Anschriften ersetzt, Bilder nicht committen). */
if (process.argv.includes('--staging-objekte')) {
  console.log('S · v6210 echte Staging-Objekte (nur lesend)');
  const server = process.env.STAGING || 'root@116.203.214.11';
  if (server !== 'root@116.203.214.11') ok(false, '--staging-objekte nur gegen Staging (116.203.214.11)');
  else {
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-jahresabschluss-pruefen.staging.cjs'), 'utf8');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024 });
    const aus = String(r.stdout || '') + String(r.stderr || '');
    const daten = [], pfs = [];
    aus.split('\n').forEach((z) => {
      const lies = (t) => { try { return JSON.parse(t); } catch (e) { ok(false, 'Ausgabe des Staging-Laufs nicht lesbar (' + t.length + ' Zeichen)'); return null; } };
      if (/^DATEN /.test(z)) { const x = lies(z.slice(6)); if (x) daten.push(x); }
      else if (/^PORTFOLIO /.test(z)) { const x = lies(z.slice(10)); if (x) pfs.push(x); }
      else if (/^ROT /.test(z)) ok(false, z.slice(4)); else if (/^INFO /.test(z)) console.log('  ..  ' + z.slice(5));
    });
    ok(/^ENDE/m.test(aus), 'Staging-Lauf vollständig');
    /* die App: jahresbuch.js im vm-Fenster, nur die reine Funktion zeile() */
    const vm = await import('node:vm');
    const fenster = { console: console, Date: Date, JSON: JSON, Math: Math, isFinite: isFinite, parseFloat: parseFloat, parseInt: parseInt, String: String, Number: Number, Object: Object, Array: Array };
    fenster.window = fenster; fenster.global = fenster;
    vm.createContext(fenster);
    vm.runInContext(fs.readFileSync(path.join(WURZEL, 'frontend/js/jahresbuch.js'), 'utf8'), fenster);
    const JB = fenster.DpJahresbuch;
    ok(JB && typeof JB.zeile === 'function', 'App-Funktion DpJahresbuch.zeile aus frontend/js/jahresbuch.js geladen');
    const jn = (v) => (typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch (e) { return null; } })() : v);
    const zahlA = (v) => { if (v == null || v === '') return null; if (typeof v === 'number') return v; let s = String(v).trim(); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s); return isFinite(n) ? n : null; };
    const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
    const gleich = (a, b) => (a == null && b == null) || (a != null && b != null && Math.abs(a - b) < 0.01);
    let mitN = 0;
    daten.forEach((f) => {
      const kurz = f.id.slice(0, 8), o = f.ergebnis.objekte && f.ergebnis.objekte[0], x = o && o.abschluss;
      if (!x) return ok(false, kurz + ': kein Abschluss (' + String(f.ergebnis.hinweis || '').slice(0, 80) + ')');
      const t = f.roh.tax.find((y) => Number(y.year) === f.jahr);
      if (f.art === 'ohne') {
        return ok(!t && x.steuer === null && x.wasserfall === null && /In der App noch nicht abgeschlossen/.test(x.steuer_hinweis) && /reiter=steuer/.test(x.sprung.anlage_v),
          kurz + ' (ohne Anlage V ' + f.jahr + '): Hinweis „in der App noch nicht abgeschlossen“ mit Absprung, keine Zahl');
      }
      mitN++;
      const num = (v) => (v == null ? null : Number(v));
      ok(t && gleich(x.steuer.einnahmen, num(t.einnahmen_vv)) && gleich(x.steuer.ergebnis_vv, num(t.immo_result)) && gleich(x.steuer.steuerwirkung, num(t.refund)) && gleich(x.steuer.schuldzinsen, num(t.schuldzinsen)) && gleich(x.steuer.afa, num(t.afa))
        && gleich(x.steuer.werbungskosten, r2(num(t.einnahmen_vv) - num(t.immo_result))),
        kurz + ': Einnahmen ' + x.steuer.einnahmen + ', Werbungskosten ' + x.steuer.werbungskosten + ', Ergebnis ' + x.steuer.ergebnis_vv + ', Steuerwirkung ' + x.steuer.steuerwirkung + ' == gespeicherte Anlage V');
      const wf = x.wasserfall || [];
      ok(wf.length >= 2 && Math.abs(wf[0].betrag - wf.filter((w) => w.art === 'minus').reduce((s, w) => s + w.betrag, 0) - wf[wf.length - 1].betrag) < 1, kurz + ': Wasserfall geht auf (' + wf.length + ' Stufen)');
      /* App: zeile() mit denselben gespeicherten Daten, ohne Projektion (die rechnet nur der Browser) */
      const jahre = jn(f.roh._jahre) || {}, plan = Array.isArray(f.roh.plan) ? f.roh.plan : [];
      const p = plan.find((y) => y && Number(y.cal) === f.jahr) || null;
      const z = JB.zeile({ jahr: f.jahr, plan: p, proj: null, ist: jahre[String(f.jahr)] || null, av: null, steuer: null, ziel_nkm: null, stand: null, erhoehungen: [], mb: null });
      const ip = x.ist_plan;
      const appIst = z.miete_eigen || z.miete_vivi ? z.miete_ist : null;
      ok(gleich(ip.miete_plan, z.miete_plan) && gleich(ip.miete_ist, appIst) && gleich(ip.restschuld_plan, z.rs_plan) && gleich(ip.restschuld_ist, z.rs_ist)
        && (appIst == null || z.miete_plan == null || gleich(ip.miete_abweichung, z.miete_abw)) && gleich(x.cashflow.plan_vor_steuer, z.cf_plan),
        kurz + ': Ist gegen Plan == App (jahresbuch.js zeile): Miete Plan ' + ip.miete_plan + ', Ist ' + ip.miete_ist + ' (' + (ip.miete_quelle || 'ohne Eintrag') + '), Restschuld Ist ' + ip.restschuld_ist + ', Cashflow Plan ' + x.cashflow.plan_vor_steuer);
      if (z.miete_eigen || z.miete_vivi) {} else ok(ip.miete_ist === null, kurz + ': ohne eingetragene Ist-Miete bleibt sie leer (die App zeigt dort die Projektion des Browsers)');
      const st = (jn(f.roh._jahresstaende) || []).filter((s) => s && Number(s.jahr) === f.jahr).pop();
      ok(st ? gleich(x.cashflow.stand_nach_steuer, st.kz && st.kz._kpis_cf_ns != null ? r2(Number(st.kz._kpis_cf_ns)) : null) : x.cashflow.stand_nach_steuer === null,
        kurz + ': Cashflow nach Steuer ' + (st ? '== Jahresstand ' + String(st.am).slice(0, 10) : 'ohne Jahresstand leer'));
    });
    ok(mitN >= 3, mitN + ' Staging-Objekte mit gespeichertem Jahr geprüft (mindestens 3)');
    const pf = pfs[0];
    if (pf && pf.portfolio) {
      const s = (f) => { const v = pf.objekte.map((o) => o.abschluss && o.abschluss.steuer ? o.abschluss.steuer[f] : null).filter((y) => y != null); return v.length ? r2(v.reduce((a, b) => a + b, 0)) : null; };
      ok(gleich(pf.portfolio.summe.ergebnis_vv, s('ergebnis_vv')) && gleich(pf.portfolio.summe.einnahmen, s('einnahmen')) && pf.portfolio.fortschritt.je_objekt.length === pf.objekte.length,
        'Portfolio eines Staging-Kontos (' + pf.anzahl + ' Objekte): Summen == Summe der Objekte, Fortschritt je Objekt');
    }
    /* Ansicht mit echten Staging-Daten (Anschriften ersetzt), nur Bilder */
    if (!process.argv.includes('--ohne-browser') && daten.length) {
      const echt = {};
      const a = daten.find((f) => f.art === 'mit'); if (a) { a.ergebnis.objekte[0].bezeichnung = 'Staging-Objekt'; echt.echtobjekt = a.ergebnis; }
      const o = daten.find((f) => f.art === 'ohne'); if (o) echt.echtfehlt = o.ergebnis;
      if (pf) { pf.objekte.forEach((x, i) => { x.bezeichnung = 'Objekt ' + (i + 1); }); echt.echtportfolio = pf; }
      if (Object.keys(echt).length) await jahresabschlussImBrowser(echt, 'echt-');
    }
  }
}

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
