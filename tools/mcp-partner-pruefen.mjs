#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   tools/mcp-partner-pruefen.mjs — v6520 · Partner-Cockpit im Connector (services/mcp/partner.js)

   Marcel 07.12.2026: „Du darfst das Partner-Cockpit auch im MCP abbilden, auch alles, was Sinn macht, visuell.“

   A  Werkzeuge und Einbau: fünf Werkzeuge in tools/list, Stufen, annotations, Wann nehmen, Ansicht für Cockpit und Kunde,
      Vorschau 'fn' für die drei schreibenden, Anleitung (18), Sprung zu=partner in der App mit Buster
   B  Rechte: Partner-Plan ja, Berater eines Partners ja, sonst nein. tools/list ohne Partner-Werkzeuge, Aufruf abgewiesen (mcpRpc
      und im Werkzeug selbst), Kanal Hub filtert ebenso
   C  Cockpit über den ganzen Weg (mcpRpc tools/call mit Pseudonymisierung): Kennzahlen, Kunde 1 bis 3 in fester Reihenfolge, keine
      Namen, E-Mails, Kundennummern oder Straßen der Kunden, Was ansteht, Übergaben ohne Adresse des Empfängers
   D  Kundenansicht: eigene Kunden, fremde 404, Namen in Freitexten ersetzt, Aufgaben ohne Anschrift, Freigabe und Bereiche
   E  Bestätigungstor: Anmerkung, Rückmeldung, Übergabe schreiben erst nach dem Ja mit Einmal-Token, fremder Stand oder fremdes
      Objekt 404 ohne Rückfrage, fremder Berater 403, kein Entwurf = nichts zu senden, kein freier Platz = nichts zu senden,
      die E-Mail eines bestehenden Kunden geht nie an den Chat, das Token der Übergabe nie
   F  Kundentext: kein Gedankenstrich, kein Semikolon, kein undefined oder NaN, keine Produktpreise
   G  Gegenproben: ohne Namensersatz taucht der Name auf, ohne Rechteprüfung sieht ein Starter das Cockpit, fremder Kunde wäre sichtbar
   I  Ansicht im Browser (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): Cockpit und Kunde hell und dunkel, 720 und 390 px,
      Logo und Kopf, kein Überlauf, Knopf „Kunde ansehen“ ruft partner_kunde, Anmerkung über die Rückfrage, Bilder mit --bilder=
   Aufruf: node tools/mcp-partner-pruefen.mjs [--leise] [--ohne-browser] [--bilder=Dateien/MCP/ansichten-partner]   RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const LEISE = process.argv.includes('--leise');
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; if (!b || !LEISE) console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

/* Module umlenken wie tools/mcp-pruefen.mjs: keine Datenbank, fehlende Pakete als Attrappe */
const POOL = { query: async () => { throw new Error('keine Datenbank im Prüfer'); } };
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
delete process.env.HUB_MCP_SECRET; delete process.env.MCP_HUB_MIN_PLAN;
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const _w = console.warn; console.warn = () => {};
const PA = require(B('services/mcp/partner.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const V = require(B('services/mcp/visuell.js'));
const RPC = require(B('services/mcpRpc.js'));
const KANAL = require(B('services/mcpKanal.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const SW = require(B('services/mcpSchwaerzen.js'));
console.warn = _w;

/* ── Testdaten (erfunden) ── */
const P = '11111111-1111-4111-8111-111111111111', BER = '22222222-2222-4222-8222-222222222222', STARTER = '33333333-3333-4333-8333-333333333333', FREMD = '44444444-4444-4444-8444-444444444444';
const C1 = 'c1c1c1c1-1111-4111-8111-111111111111', C2 = 'c2c2c2c2-2222-4222-8222-222222222222', C3 = 'c3c3c3c3-3333-4333-8333-333333333333', CF = 'cfcfcfcf-ffff-4fff-8fff-ffffffffffff';
const SH1 = '5a5a5a5a-1111-4111-8111-111111111111', SH2 = '5b5b5b5b-2222-4222-8222-222222222222', SHF = '5f5f5f5f-ffff-4fff-8fff-ffffffffffff';
const OB1 = '0b0b0b0b-1111-4111-8111-111111111111', OBF = '0f0f0f0f-ffff-4fff-8fff-ffffffffffff';
const NAMEN_VERBOTEN = ['Anna', 'Testkundin', 'Bernd', 'Testkunde', 'Carla', 'Getrennt-Muster', 'anna@kunde.test', 'bernd@kunde.test', 'carla@kunde.test', 'K-2026-001', 'Lindenweg', 'Bergstraße', 'neu@person.test', 'TOKEN-GEHEIM'];
const PLAN = { [P]: { plan_id: 'partner', plan_features: { reseller: true, mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } },
  [BER]: { plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } },
  [STARTER]: { plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } } };
const RS = { id: 'rs-1', owner_user_id: P, name: 'Muster Finanzberatung (Test)' };
let K2_DARF = true;
const kunden = () => [
  { id: C1, user_id: 'u-a', display_name: 'Anna Testkundin', email: 'anna@kunde.test', kundennummer: 'K-2026-001', platz_art: 'platz', hat_platz: true, stufe_text: 'Experte',
    freigabe: { zustand: 'dauer', bereiche: { objekt: true, steuer: true, steuerdaten: false, finanzierung: true } }, darf: true, created_at: '2026-11-10T10:00:00Z', verbunden_am: '2026-11-10T10:00:00Z',
    letzte_sendung: '2026-12-05T09:00:00Z', mail_rueckmeldung: true, objekte_zugeordnet: 1 },
  { id: C2, user_id: 'u-b', display_name: 'Bernd Testkunde', email: 'bernd@kunde.test', kundennummer: 'K-2026-002', platz_art: 'eigen', hat_platz: false, stufe_text: null,
    freigabe: { zustand: 'einmal', bereiche: { objekt: true } }, darf: K2_DARF, created_at: '2026-11-12T10:00:00Z', mail_rueckmeldung: false },
  { id: C3, user_id: 'u-c', display_name: 'Carla Getrennt-Muster', email: 'carla@kunde.test', kundennummer: null, platz_art: 'platz', hat_platz: false,
    freigabe: { zustand: 'widerrufen', bereiche: {} }, darf: true, created_at: '2026-11-01T10:00:00Z', getrennt_am: '2026-11-20T10:00:00Z' }
];
const STAENDE = () => [
  { share_id: SH1, client_id: C1, stand_nr: 2, stand_am: '2026-12-05T09:00:00Z', gelesen_am: null, ueber_bestand: false, objart: 'ETW', plz: '32052', ort: 'Herford', str: 'Lindenweg', hnr: '12',
    kaufpreis: 245000, dscr: 1.21, cf_ns: -1200, bmy: 4.8, score: 62, anm_entwurf: 1, anm_offen: 1, anm_rueckfrage: 1, anm_erledigt: 0, kunde: 'Anna Testkundin', kunde_email: 'anna@kunde.test' },
  { share_id: SH2, client_id: C2, stand_nr: 1, stand_am: '2026-12-01T09:00:00Z', gelesen_am: '2026-12-02T09:00:00Z', ueber_bestand: true, objart: 'EFH', plz: '32120', ort: 'Hiddenhausen', str: 'Bergstraße', hnr: '7a',
    kaufpreis: 310000, dscr: 1.45, cf_ns: 2400, bmy: 5.6, score: 78, anm_entwurf: 0, anm_offen: 0, anm_rueckfrage: 0, anm_erledigt: 2, deal_won: true }
];
const ANM = { [SH1]: [
  { nr: 1, art: 'nachreichen', text: 'Frau Testkundin, bitte den Kaufvertrag nachreichen', vorschlag: 'Lindenweg 12', status: 'entwurf', feld_label: 'Kaufpreis', created_at: '2026-12-06T09:00:00Z' },
  { nr: 2, art: 'pruefen', text: 'Bitte die Miete prüfen', status: 'offen', antwort: 'Anna Testkundin: passt so, Rückfragen an anna@kunde.test', created_at: '2026-12-06T09:00:00Z' }], [SH2]: [] };
const AUFGABEN = () => [
  { id: 'a1', titel: 'Steuerjahr 2025 für Anna Testkundin', art: 'steuerjahr', steuerjahr: 2025, status: 'offen', erstellt_am: '2026-12-01', faellig_am: '2027-01-31', kunden: [{ client_id: C1, status: 'offen' }, { client_id: C2, status: 'erledigt' }] },
  { id: 'a2', titel: 'Rückmeldung zu Lindenweg 12, Herford', art: 'rueckmeldung', share_id: SH1, status: 'offen', erstellt_am: '2026-12-03', kunden: [{ client_id: C1, status: 'gesehen', grund: null }] }];
const UEBERGABEN = () => [
  { id: 'ue1', object_id: OB1, email: 'bernd@kunde.test', status: 'gesendet', adresse: 'Musterweg 3, 33602 Bielefeld', score: 70, created_at: '2026-12-04T10:00:00Z', expires_at: '2027-01-03T10:00:00Z', platz_reserviert: false, seq_no: '2026-004' },
  { id: 'ue2', object_id: OB1, email: 'neu@person.test', status: 'geoeffnet', adresse: 'Musterweg 3, 33602 Bielefeld', score: 70, created_at: '2026-12-05T10:00:00Z', expires_at: '2027-01-04T10:00:00Z', platz_reserviert: true, seq_no: '2026-004' }];
const AUFRUFE = [];
let FREI = 3;
const DEPS = {
  plan: async (uid) => PLAN[uid] || { plan_id: 'free', plan_features: {} },
  beraterInhaber: async (uid) => (uid === BER ? P : null),
  reseller: async (uid) => (uid === P || uid === BER ? RS : null),
  resellerAnlegen: async () => RS,
  rolle: async (rs, uid) => (uid === P ? 'owner' : uid === BER ? 'berater' : null),
  cockpit: async (rs) => ({ partner: { id: rs.id, name: 'Muster Finanzberatung (Test)', whitelabel: true }, pool: { gekauft: 5, zugewiesen: 1, frei: FREI, reserviert: 1 },
    kunden: kunden(), anfragen: [{ id: 'q1', email: 'neu@person.test' }], einladungen: [], meldungen_ungelesen: 2 }),
  kundenstaende: async () => STAENDE(),
  aufgaben: async () => AUFGABEN(),
  zuordnungen: async () => [{ object_id: OB1, client_id: C1, kunde: 'Anna Testkundin', kunde_nr: 'K-2026-001' }],
  uebergaben: async () => UEBERGABEN(),
  anmerkungen: async (rs, sh) => { if (!ANM[sh]) { const e = new Error('kundenstand_nicht_gefunden'); e.status = 404; throw e; } return ANM[sh]; },
  anmerkungAnlegen: async (rs, uid, sh, b) => { AUFRUFE.push({ w: 'anlegen', sh, b, uid }); return { nr: 3, status: 'entwurf' }; },
  zurueckgeben: async (rs, uid, sh, b) => { AUFRUFE.push({ w: 'zurueck', sh, b }); return { ok: true, aufgabe_id: 'a9', anzahl: 1, mail: { status: 'testadresse' } }; },
  vorpruefung: async (rsId, email) => { const best = /@kunde\.test$/.test(email); return { bestehender_mandant: best, frei: FREI, reserviert: 1, braucht_platz: !best, kann_senden: best || FREI > 0, platz_moeglich: !best && FREI > 0 }; },
  uebergabeAnlegen: async (o) => { AUFRUFE.push({ w: 'uebergabe', o }); return { uebergabe: { id: 'ue9', lizenz_id: o.platzMitschicken ? 'l1' : null, expires_at: '2027-01-06T10:00:00Z' }, token: 'TOKEN-GEHEIM', mail: { status: 'testadresse', subject: 'x' } }; },
  eigenesObjekt: async (uid, id) => (uid === P && id === OB1 ? { id: OB1, seq_no: '2026-004', data: { str: 'Musterweg', hnr: '3', plz: '33602', ort: 'Bielefeld', objart: 'ETW', _dealpilot_score: 70 } } : null),
  kundeEmail: async (rsId, cid) => ({ [C1]: 'anna@kunde.test', [C2]: 'bernd@kunde.test' }[cid] || null),
  link: (ctx, w) => 'https://app.dealpilot.immo/?' + new URLSearchParams(w).toString(),
  basis: () => 'https://app.dealpilot.immo'
};
PA._setzeDeps(DEPS);
RPC._setzePlanLeser(async (uid) => PLAN[uid] || { plan_id: 'free', plan_features: {} });
KANAL._setzePlanLeser(async (uid) => PLAN[uid] || { plan_id: 'free', plan_features: {} });
const BASIS = 'https://app.dealpilot.immo';
const zug = (uid, zid) => ({ user_id: uid, zugang_id: zid, role: 'user', zustand: {}, kanal: 'mcp', dokumente_lesen: true });
async function rpc(uid, name, args, zid) {
  const r = await RPC.bearbeiten({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args || {} } }, zug(uid, zid || 1), BASIS);
  const res = r.result || {};
  let j = res.structuredContent;
  if (!j) { try { j = JSON.parse(res.content[res.content.length - 1].text); } catch (e) { j = null; } }
  return { res, j: j || {}, text: (res.content || []).map((c) => c.text).join('\n') };
}
async function werk(uid, name, args, zid) { const r = await W.aufrufen(zug(uid, zid || 1), name, args, BASIS); return r.ergebnis || {}; }
const verboten = (t) => NAMEN_VERBOTEN.filter((x) => String(t).toLowerCase().indexOf(x.toLowerCase()) >= 0);

/* ── A · Werkzeuge und Einbau ── */
console.log('A  Werkzeuge und Einbau');
const liste = W.liste();
const pw = liste.filter((t) => PA.NAMEN.indexOf(t.name) >= 0);   /* v6560 · die Portal-Werkzeuge prüft tools/mcp-partner-portal-pruefen.mjs */
ok(liste.filter((t) => PA.istPartnerWerkzeug(t.name)).length === PA.NAMEN.length + PA.PP.NAMEN.length, 'v6560: istPartnerWerkzeug umfasst Cockpit und Portal (' + (PA.NAMEN.length + PA.PP.NAMEN.length) + ')');
ok(pw.length === 5 && PA.NAMEN.every((x) => pw.some((t) => t.name === x)), 'fünf Partner-Werkzeuge in mcpWerkzeuge.liste(): ' + pw.map((t) => t.name).join(', '));
ok(pw.every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description) && t.description.length >= 120), 'jede Beschreibung mit Wann nehmen und Wann nicht');
ok(pw.every((t) => Object.values(t.inputSchema.properties || {}).every((p) => p.description)), 'jeder Parameter mit Beschreibung');
const stufe = (x) => W.finde(x).stufe;
ok(stufe('partner_cockpit') === 'lesen' && stufe('partner_kunde') === 'lesen' && ['partner_anmerkung_schreiben', 'partner_rueckmeldung_senden', 'partner_objekt_uebergeben'].every((x) => stufe(x) === 'schreiben'), 'Stufen: zwei lesen, drei schreiben');
ok(pw.every((t) => ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'].every((k) => typeof t.annotations[k] === 'boolean'))
  && pw.find((t) => t.name === 'partner_objekt_uebergeben').annotations.openWorldHint === true && pw.find((t) => t.name === 'partner_cockpit').annotations.readOnlyHint === true, 'annotations: alle vier, Übergabe nach außen (E-Mail)');
ok(['partner_anmerkung_schreiben', 'partner_rueckmeldung_senden', 'partner_objekt_uebergeben'].every((x) => BE.VORSCHAU[x] === 'fn'), 'Vorschau fn für die drei schreibenden (Rückfrage aus dem Werkzeug, schreibt nie)');
const mitAnsicht = V.listeErgaenzen(liste).filter((t) => PA.NAMEN.indexOf(t.name) >= 0 && t._meta && t._meta.ui && t._meta.ui.resourceUri === PA.UI_URI).map((t) => t.name);
ok(mitAnsicht.join() === 'partner_cockpit,partner_kunde', 'Ansicht ' + PA.UI_URI + ' für ' + mitAnsicht.join(', '));
const res = V.ressourceLesen(PA.UI_URI, BASIS);
ok(res && /DealPilot · Partner-Cockpit/.test(res.contents[0].text) && /id="dp-stil"/.test(res.contents[0].text) && V.RESSOURCEN.some((r) => r.uri === PA.UI_URI), 'Ressource lesbar, mit gemeinsamem Stil (ansichtStil), in resources/list');
ok(/\(19\) Partner/.test(RPC.ANLEITUNG || lies('backend/src/services/mcpRpc.js')) && Number(RPC.SERVER_VERSION) >= 6520, 'Anleitung (19) Partner, SERVER_VERSION ' + RPC.SERVER_VERSION);
{
  const sj = lies('frontend/js/sprung.js'), ix = lies('frontend/index.html');
  const m = /js\/sprung\.js\?v=v(\d+)/.exec(ix);
  ok(/s\.zu === 'partner'/.test(sj) && /DpPartnerKunden\.reiterWahl\(s\.tab/.test(sj) && m && Number(m[1]) >= 6520, 'App: sprung.js ?zu=partner&tab= öffnet das Partner-Cockpit am Reiter, Buster v' + (m && m[1]));
  ok(/reiterWahl: function \(k\)/.test(lies('frontend/js/partner-kunden.js')), 'partner-kunden.js bietet DpPartnerKunden.reiterWahl');
}

/* ── B · Rechte ── */
console.log('B  Rechte');
ok(await PA.zugang(P) === 'plan' && await PA.zugang(BER) === 'berater' && await PA.zugang(STARTER) === null && await PA.zugang('fremd') === null, 'Zugang: Partner-Plan, Berater eines Partners, sonst keiner');
const tl = async (uid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zug(uid, 1), BASIS)).result.tools.map((t) => t.name);
const lP = await tl(P), lB = await tl(BER), lS = await tl(STARTER);
ok(PA.NAMEN.every((x) => lP.indexOf(x) >= 0) && PA.NAMEN.every((x) => lB.indexOf(x) >= 0) && !lS.some((x) => PA.istPartnerWerkzeug(x)), 'tools/list: Partner und Berater mit, Konto ohne Partner-Paket ohne (' + lS.length + ' Werkzeuge)');
{
  const r = await rpc(STARTER, 'partner_cockpit', {});
  ok(r.res.isError === true && r.j.gesperrt === 'partner' && /Paket Partner/.test(r.j.hinweis), 'Aufruf ohne Partner-Paket über mcpRpc abgewiesen');
  const r2 = await werk(STARTER, 'partner_kunde', { kunde_nr: 1 });
  ok(r2.gesperrt === 'partner' && r2.ok === false, 'auch am Werkzeugkern vorbei (W.aufrufen) weist das Werkzeug selbst ab');
  const r3 = await werk(STARTER, 'partner_objekt_uebergeben', { objekt_id: OB1, kunde_nr: 1 });
  ok(r3.nicht_ausgefuehrt && !r3.naechster_aufruf && !AUFRUFE.length, 'schreibend ohne Partner-Paket: keine Rückfrage, kein Token, nichts ausgeführt');
  const k = await KANAL.fuehreAus({ userId: STARTER, role: 'user', quelle: 'hub', dokumenteLesen: true, basis: BASIS, mitHub: false }, 'tools/list', {});
  const kp = await KANAL.fuehreAus({ userId: P, role: 'user', quelle: 'hub', dokumenteLesen: true, basis: BASIS, mitHub: false }, 'tools/list', {});
  ok(!k.tools.some((t) => PA.istPartnerWerkzeug(t.name)) && PA.NAMEN.every((x) => kp.tools.some((t) => t.name === x)), 'Kanal Hub: Liste ebenso nach Partner-Paket');
}

/* ── C · Cockpit über den ganzen Weg ── */
console.log('C  Cockpit (mcpRpc, Pseudonymisierung)');
const C = await rpc(P, 'partner_cockpit', {});
const cj = C.j;
ok(C.res.isError === false && cj.ok === true && cj.art === 'partner_cockpit', 'partner_cockpit ok, Ansicht-Daten in structuredContent');
ok(cj.kennzahlen.plaetze.gekauft === 5 && cj.kennzahlen.plaetze.belegt === 2 && cj.kennzahlen.plaetze.frei === 3 && cj.kennzahlen.plaetze.reserviert === 1, 'Plätze: 5 gekauft, 2 belegt (1 zugewiesen und 1 reserviert), 3 frei');
ok(cj.kennzahlen.kunden_verbunden === 2 && cj.kennzahlen.kunden_gesamt === 3 && cj.kennzahlen.neue_staende === 1 && cj.kennzahlen.anmerkungen.entwurf === 1 && cj.kennzahlen.anmerkungen.rueckfrage === 1
  && cj.kennzahlen.aufgaben_offen === 2 && cj.kennzahlen.meldungen_ungelesen === 2 && cj.kennzahlen.uebergaben_laufend === 2 && cj.kennzahlen.anfragen_offen === 1, 'Kennzahlen: Kunden, neue Stände, Anmerkungen, Aufgaben, Meldungen, Übergaben, Anfragen');
const kNr = Object.fromEntries(cj.kunden.map((k) => [k.kunden_id, k.bezeichnung]));
ok(kNr[C3] === 'Kunde 1' && kNr[C1] === 'Kunde 2' && kNr[C2] === 'Kunde 3' && cj.kunden.every((k) => /^Kunde \d$/.test(k.bezeichnung)), 'Kunden als Kunde 1 bis 3 nach Datum der Verbindung');
const k1 = cj.kunden.find((k) => k.kunden_id === C1);
ok(k1.objekte.length === 1 && k1.objekte[0].score === 62 && k1.objekte[0].stufe && k1.objekte[0].stufe.wort === 'Solide' && k1.objekte[0].titel === 'Eigentumswohnung, 32052 Herford' && k1.objekte[0].cashflow_monat === -100,
  'Objekte je Kunde mit Score und Stufe (62 Solide), Titel ohne Straße, Cashflow im Monat aus dem Jahr');
ok(k1.freigabe.text === 'dauerhaft freigegeben' && k1.freigabe.bereiche.join() === 'Objekt,Steuer,Finanzierung' && cj.kunden.find((k) => k.kunden_id === C3).verbunden === false, 'Freigabe mit Bereichen, getrennter Kunde erkennbar');
ok(cj.ansteht.some((x) => /Kunde 2: 1 neuer Stand/.test(x.text) && x.werkzeug === 'partner_kunde') && cj.ansteht.some((x) => /noch nicht zurückgegeben/.test(x.text)) && cj.ansteht.some((x) => /ungelesene Meldungen/.test(x.text) && /zu=partner/.test(x.link)), 'Was ansteht: neue Stände, Entwürfe, Meldungen mit Werkzeug bzw. Sprung');
ok(cj.uebergaben.length === 2 && cj.uebergaben[0].ziel === 'Kunde 3' && cj.uebergaben[1].ziel === 'neue Adresse' && cj.uebergaben[1].platz_reserviert === true, 'Übergaben: an Kunde 3 bzw. neue Adresse, Platz reserviert');
ok(!verboten(C.text).length, 'keine Namen, E-Mails, Kundennummern, Straßen der Kunden im Ergebnis (Text und JSON)' + (verboten(C.text).length ? ': ' + verboten(C.text).join(', ') : ''));
ok(/zu=partner&tab=uebersicht/.test(cj.link) && /## Partner-Cockpit/.test(C.text), 'Link ins Partner-Cockpit der App, Markdown für Clients ohne Ansicht');

/* ── D · Kundenansicht ── */
console.log('D  Kundenansicht');
const D = await rpc(P, 'partner_kunde', { kunden_id: C1 });
const dj = D.j;
ok(dj.ok === true && dj.kunde.bezeichnung === 'Kunde 2' && dj.staende.length === 1 && dj.staende[0].liste.length === 2, 'Kunde 2: ein Stand mit zwei Anmerkungen');
ok(/^Kunde 2, bitte den Kaufvertrag/.test(dj.staende[0].liste[0].text.replace(/^Frau /, '')) && /Kunde 2: passt so/.test(dj.staende[0].liste[1].antwort) && !verboten(D.text).length,
  'Namen in Anmerkung und Antwort durch „Kunde 2“ ersetzt, keine E-Mail' + (verboten(D.text).length ? ' (' + verboten(D.text).join(', ') + ')' : ''));
ok(dj.staende[0].liste[0].vorschlag === 'die Anschrift', 'Straße des Kundenobjekts im Vorschlag einer Anmerkung ersetzt (Befund Staging 07.12.)');
ok(dj.staende[0].liste[1].status === 'rueckfrage' && dj.staende[0].liste[0].status === 'entwurf' && dj.staende[0].liste[0].feld === 'Kaufpreis', 'Status: Entwurf und Antwort des Kunden, Feld');
ok(dj.aufgaben.length === 2 && dj.aufgaben.some((a) => a.titel === 'Rückmeldung zu Eigentumswohnung, 32052 Herford') && dj.aufgaben.some((a) => /Steuerjahr 2025 für Kunde 2/.test(a.titel)), 'Aufgaben: Rückmeldung ohne Anschrift, Name im Titel ersetzt');
ok(dj.darf_schreiben === true && dj.kennzahlen.entwuerfe === 1 && dj.kennzahlen.rueckfragen === 1, 'darf schreiben, Kennzahlen des Kunden');
const D3 = await rpc(P, 'partner_kunde', { kunde_nr: 3 });
ok(D3.j.ok && D3.j.kunde.kunden_id === C2 && D3.j.uebergaben.length === 1, 'kunde_nr 3 = derselbe Kunde wie in der Liste, mit Übergabe an ihn');
const DF = await rpc(P, 'partner_kunde', { kunden_id: CF });
const DN = await rpc(P, 'partner_kunde', { kunde_nr: 9 });
ok(DF.j.ok === false && DF.j.status === 404 && DN.j.status === 404, 'fremder Kunde und unbekannte Nummer: 404');
ok(/## Kunde 2/.test(D.text) && /Gesendete Stände/.test(D.text), 'Markdown der Kundenansicht');

/* ── E · Bestätigungstor ── */
console.log('E  Bestätigungstor');
AUFRUFE.length = 0;
{
  const a1 = { stand_id: SH1, text: 'Bitte den Mietvertrag nachreichen', art: 'nachreichen', feld: 'Nettokaltmiete' };
  let r = await werk(P, 'partner_anmerkung_schreiben', a1, 11);
  ok(r.bestaetigung_noetig === true && r.naechster_aufruf && !AUFRUFE.length && /als Entwurf an Kunde 2, Eigentumswohnung, 32052 Herford/.test(r.frage), 'Anmerkung: erster Aufruf nur Rückfrage mit Kunde und Stand (' + (r.frage || '').slice(0, 60) + ')');
  const t = r.naechster_aufruf;
  r = await werk(P, t.name, Object.assign({}, a1, { bestaetigt: true }), 11);
  ok(r.bestaetigung_noetig === true && !AUFRUFE.length, 'Anmerkung: bestaetigt ohne Token nicht');
  r = await werk(P, t.name, t.arguments, 11);
  ok(r.ok === true && AUFRUFE.length === 1 && AUFRUFE[0].sh === SH1 && AUFRUFE[0].b.art === 'nachreichen' && AUFRUFE[0].b.feld_label === 'Nettokaltmiete' && r.naechster_schritt.werkzeug === 'partner_rueckmeldung_senden', 'Anmerkung: nach dem Ja angelegt, nächster Schritt Rückmeldung');
  r = await werk(P, t.name, t.arguments, 11);
  ok(r.bestaetigung_noetig === true && AUFRUFE.length === 1, 'Anmerkung: Token gilt einmal');
  r = await werk(P, 'partner_anmerkung_schreiben', { stand_id: SHF, text: 'x' }, 11);
  ok(r.status === 404 && !r.naechster_aufruf && AUFRUFE.length === 1, 'fremder Stand: 404 ohne Rückfrage');
  K2_DARF = false;
  r = await werk(BER, 'partner_anmerkung_schreiben', { stand_id: SH2, text: 'x' }, 12);
  ok(r.status === 403 && !r.naechster_aufruf && AUFRUFE.length === 1, 'Berater am Kunden eines anderen Beraters: 403, nichts');
  const rb = await rpc(BER, 'partner_kunde', { kunden_id: C2 }, 12);
  ok(rb.j.ok === true && rb.j.darf_schreiben === false && /nur ansehen/.test(rb.j.hinweis), 'Berater sieht den fremden Kunden nur lesend (wie in der App)');
  K2_DARF = true;
}
{
  let r = await werk(P, 'partner_rueckmeldung_senden', { stand_id: SH2 }, 13);
  ok(r.grund === 'keine_anmerkungen' && !r.naechster_aufruf, 'Rückmeldung ohne Entwurf: nichts zu senden');
  r = await werk(P, 'partner_rueckmeldung_senden', { stand_id: SH1, text: 'Danke dir' }, 13);
  ok(r.bestaetigung_noetig && /1 Anmerkung zu Eigentumswohnung, 32052 Herford an Kunde 2/.test(r.frage) && /E-Mail/.test(r.frage) && AUFRUFE.length === 1, 'Rückmeldung: Rückfrage mit Zahl, Stand, Kunde und E-Mail-Hinweis');
  r = await werk(P, r.naechster_aufruf.name, r.naechster_aufruf.arguments, 13);
  ok(r.ok === true && AUFRUFE.length === 2 && AUFRUFE[1].w === 'zurueck' && AUFRUFE[1].b.text === 'Danke dir' && /Testadresse/.test(r.hinweis), 'Rückmeldung: nach dem Ja zurückgegeben, Mailstatus genannt');
}
{
  let r = await werk(P, 'partner_objekt_uebergeben', { objekt_id: OB1, kunde_nr: 3, nachricht: 'Schau mal rein' }, 14);
  ok(r.bestaetigung_noetig && /an Kunde 3 übergeben/.test(r.frage) && /30 Tage/.test(r.frage) && AUFRUFE.length === 2 && !verboten(JSON.stringify(r)).length, 'Übergabe an Kunde 3: Rückfrage, E-Mail des Kunden nicht im Ergebnis');
  const na = r.naechster_aufruf;
  ok(na.arguments.kunde_nr === 3 && !na.arguments.email, 'naechster_aufruf trägt kunde_nr, keine Adresse');
  r = await werk(P, na.name, na.arguments, 14);
  const u = AUFRUFE[2];
  ok(r.ok === true && u && u.w === 'uebergabe' && u.o.email === 'bernd@kunde.test' && u.o.anzeigeName === 'Bernd Testkunde' && u.o.objectId === OB1 && u.o.platzMitschicken === false && !verboten(JSON.stringify(r)).length,
    'Übergabe: nach dem Ja mit der Adresse aus DealPilot gesendet, Token und Adresse nicht im Ergebnis');
  r = await werk(P, 'partner_objekt_uebergeben', { objekt_id: OBF, kunde_nr: 3 }, 14);
  ok(r.status === 404 && !r.naechster_aufruf, 'fremdes Objekt: 404 ohne Rückfrage');
  r = await werk(P, 'partner_objekt_uebergeben', { objekt_id: OB1, kunden_id: CF }, 14);
  ok(r.status === 404 && !r.naechster_aufruf, 'fremder Kunde: 404 ohne Rückfrage');
  FREI = 0;
  r = await werk(P, 'partner_objekt_uebergeben', { objekt_id: OB1, email: 'neu@person.test' }, 14);
  ok(r.grund === 'kein_freier_platz' && !r.naechster_aufruf && AUFRUFE.length === 3, 'neue Adresse ohne freien Platz: nichts zu senden');
  FREI = 3;
  const viaRpc = await rpc(P, 'partner_objekt_uebergeben', { objekt_id: OB1, email: 'neu@person.test', empfaenger_name: 'Paula Muster', platz_mitschicken: true }, 15);
  const vt = viaRpc.text;
  ok(viaRpc.j.bestaetigung_noetig && /Kundenplatz wird dafür reserviert/.test(viaRpc.j.frage) && !/neu@person\.test|Paula Muster/.test(vt) && /\[E-Mail \d+\]/.test(vt), 'neue Adresse über mcpRpc: Adresse und Name als Platzhalter, Platz wird reserviert');
  const na2 = viaRpc.j.naechster_aufruf;
  const r2 = await rpc(P, na2.name, na2.arguments, 15);
  const u2 = AUFRUFE[3];
  ok(r2.j.ok === true && u2 && u2.o.email === 'neu@person.test' && u2.o.anzeigeName === 'Paula Muster' && u2.o.platzMitschicken === true, 'nach dem Ja: Platzhalter zurückgetauscht, Klartext nur beim Senden, Platz mitgeschickt');
}

/* ── F · Kundentext ── */
console.log('F  Kundentext');
{
  const texte = [C.text, D.text, JSON.stringify(PA.WERKZEUGE.map((w) => w.beschreibung)), PA.TEXT_GESPERRT, lies('backend/src/services/mcp/ui/partner.html').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')];
  const eigen = texte.join('\n').replace(/"(link|stand_id|kunden_id|uebergabe_id|objekt_id|aufgabe_id)":"[^"]*"/g, '');
  ok(!/[–;]/.test(eigen.replace(/&[a-z]+;|&#\d+;/g, '')), 'kein Gedankenstrich und kein Semikolon in Ergebnissen, Beschreibungen und Ansichtstext');
  ok(!/undefined|NaN|\[object/.test(C.text + D.text), 'kein undefined, NaN oder [object]');
  ok(!/\d+[,.]\d{2}\s?€\s*(im Monat|monatlich|je Monat|\/ ?Monat)|9,99|99 €|19 €|Preis(e)? (des|der) (Pakets|Kundenplatz)/i.test(eigen), 'keine Produktpreise');
}

/* ── G · Gegenproben ── */
console.log('G  Gegenproben');
{
  const roh = PA.ohneNamen('Frau Testkundin hat geschrieben', []);
  ok(/Testkundin/.test(roh) && verboten(roh).length > 0, 'ohne Namensersatz steht der Name im Text (Prüfung greift)');
  PA._setzeDeps(Object.assign({}, DEPS, { plan: async () => ({ plan_features: { reseller: true } }) }));
  const r = await werk(STARTER, 'partner_cockpit', {});
  ok(r.ok === true, 'ohne Rechteprüfung (jeder Plan zählt als Partner) bekäme ein Starter das Cockpit (Prüfung greift)');
  PA._setzeDeps(Object.assign({}, DEPS, { kundenstaende: async () => STAENDE().concat([{ share_id: SHF, client_id: CF, objart: 'MFH', plz: '1', ort: 'X', score: 1 }]) }));
  const r2 = await werk(P, 'partner_anmerkung_schreiben', { stand_id: SHF, text: 'x' }, 21);
  ok(r2.status === 404, 'Stand eines nicht eigenen Kunden bleibt 404, auch wenn er in der Liste stünde');
  PA._setzeDeps(DEPS);
  const nm = PA.nummerieren([{ id: 'b', created_at: '2026-01-02' }, { id: 'a', created_at: '2026-01-02' }, { id: 'c', created_at: '2025-12-31' }]);
  ok(nm.je.c.nr === 1 && nm.je.a.nr === 2 && nm.je.b.nr === 3, 'Nummern fest: Datum, dann Kennung');
}

/* ── I · Ansicht im Browser ── */
const bilderArg = (process.argv.find((x) => x.startsWith('--bilder=')) || '').slice(9);
async function browser() {
  console.log('I  Ansicht im Sandbox-Rahmen (Chrome headless, eigenes Profil)');
  const os = await import('node:os'), http = await import('node:http'), { spawn } = await import('node:child_process');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const r0 = V.ressourceLesen(PA.UI_URI, BASIS).contents[0], csp = r0._meta.ui.csp;
  const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: " + csp.resourceDomains.join(' ')
    + "; font-src 'self'; connect-src 'self' " + csp.connectDomains.join(' ') + "; frame-src 'none'; object-src 'none'; base-uri 'self'";
  const BSP = { cockpit: await werk(P, 'partner_cockpit', {}, 31), kunde: await werk(P, 'partner_kunde', { kunden_id: C1 }, 31) };
  const ANTW = { partner_kunde: BSP.kunde, partner_cockpit: BSP.cockpit,
    partner_anmerkung_schreiben: { ok: false, bestaetigung_noetig: true, frage: 'Soll ich diese Anmerkung als Entwurf anlegen?', naechster_aufruf: { name: 'partner_anmerkung_schreiben', arguments: { stand_id: SH1, text: 'T', bestaetigt: true, bestaetigung: 'dpbx' } } } };
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__aufrufe=[];window.__links=[];const ANTW=${JSON.stringify(ANTW).replace(/</g, '\\u003c')};
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'pruefer'},hostCapabilities:{},hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='tools/call'){window.__aufrufe.push(m.params);const j=m.params.arguments&&m.params.arguments.bestaetigung?{ok:true,hinweis:'Angelegt.'}:(ANTW[m.params.name]||{ok:false});return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[{type:'text',text:JSON.stringify(j)}],structuredContent:j}},'*');}
if(m.method==='ui/open-link'){window.__links.push(m.params.url);return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{}},'*');}
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='ui/notifications/initialized')f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{content:[],structuredContent:${JSON.stringify(sc).replace(/</g, '\\u003c')}}},'*');});
</script></body></html>`;
  const ansicht = r0.text;
  const web = http.createServer((req, rs) => {
    if (req.url === '/view.html') { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP }); return rs.end(ansicht); }
    const m = /^\/host\/([a-z]+)\/(light|dark)$/.exec(req.url);
    if (m && BSP[m[1]]) { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return rs.end(HOST(BSP[m[1]], m[2])); }
    rs.writeHead(404); rs.end();
  });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'partner-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); web.close(); return ok(false, 'Chrome startet nicht (DevToolsActivePort)'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let cid = 0; const warten = {}, ausnahmen = [], cspLog = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) cspLog.push(m.params.entry.text.slice(0, 90)); });
  const cdp = (method, params) => new Promise((r) => { const id = ++cid; warten[id] = r; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const DOC = "document.getElementById('f').contentDocument";
  const MESS = `(()=>{const d=${DOC};const m=d.querySelector('.marke');const r=d.documentElement;
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',kunden:d.querySelectorAll('.kk').length,ringe:d.querySelectorAll('svg.ring').length,staende:d.querySelectorAll('.st').length,
kacheln:d.querySelectorAll('.kachel').length,form:!!d.querySelector('.neu[data-stand]'),kopf:!!(m&&m.classList.contains('dp-kopf')),wm:!!(m&&m.querySelector('.dp-wm b')),
logo:(function(){var w=m&&m.querySelector('.dp-wm');if(!w)return false;var bg=getComputedStyle(w).backgroundImage,b=w.getBoundingClientRect();return bg.indexOf('data:image/svg+xml')>=0&&b.width>=60&&b.height>=12})(),
text:d.body.innerText,bg:getComputedStyle(d.body).backgroundColor,hoehe:Math.ceil(r.scrollHeight),csp:window.__csp,fehler:window.__fehler}})()`;
  async function laden(fall, thema, breite) {
    ausnahmen.length = 0; cspLog.length = 0;
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: basis + '/host/' + fall + '/' + thema });
    for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 100)); if (await js(`(()=>{try{return !!${DOC}.querySelector('.marke.dp-kopf') && !!${DOC}.querySelector('h1')}catch(e){return false}})()`)) break; }
    await new Promise((r) => setTimeout(r, 300));
  }
  async function messen(fall, thema, breite) { await laden(fall, thema, breite); const m = await js(MESS) || { fehlt: true, csp: [] }; m.csp = (m.csp || []).concat(cspLog); m.ausnahmen = ausnahmen.slice(); return m; }
  async function foto(name, hoehe, breite) {
    if (!bilderArg) return;
    const ziel = path.resolve(WURZEL, bilderArg); fs.mkdirSync(ziel, { recursive: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.min(Math.max(hoehe + 8, 400), 4000), deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 300));
    const b = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(ziel, name + '.png'), Buffer.from(b.result.data, 'base64'));
  }
  const maengel = (m) => { const f = []; if (!m || m.fehlt) return ['fehlt']; if (m.csp.length) f.push('CSP ' + m.csp.join(',')); if (m.fehler.length || m.ausnahmen.length) f.push('Skriptfehler ' + m.fehler.concat(m.ausnahmen).join(','));
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.logo) f.push('Logo fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); if (verboten(m.text).length) f.push('Name sichtbar: ' + verboten(m.text).join(',')); if (/[–;]/.test(m.text)) f.push('Gedankenstrich oder Semikolon'); return f; };
  const ERW = { cockpit: (m) => m.kunden === 3 && m.kacheln === 8 && m.ringe >= 2 && /Kunde 2/.test(m.text) && /Was ansteht/.test(m.text) && /Übergaben/.test(m.text),
    kunde: (m) => m.staende === 1 && m.form && /Kunde 2/.test(m.h1) && /Antwort: Kunde 2/.test(m.text) && /Aufgaben/.test(m.text) };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(BSP)) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt'));
      await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    const hell = await messen('cockpit', 'light', 720), dunkel = await messen('cockpit', 'dark', 720);
    ok(hell.bg !== dunkel.bg, 'Host-Thema wirkt: hell ' + hell.bg + ', dunkel ' + dunkel.bg);
    await laden('cockpit', 'light', 720);
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>b.textContent==='Kunde ansehen').click()`); await new Promise((r) => setTimeout(r, 500));
    const auf = await js('window.__aufrufe');
    const nachKlick = await js(MESS);
    ok(auf && auf.length === 1 && auf[0].name === 'partner_kunde' && auf[0].arguments.kunden_id && nachKlick.staende === 1 && /Zurück zum Cockpit/.test(nachKlick.text), 'Knopf „Kunde ansehen“: tools/call partner_kunde, Kundenansicht im selben Fenster, Zurück zum Cockpit');
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>/Zurück zum Cockpit/.test(b.textContent)).click()`); await new Promise((r) => setTimeout(r, 300));
    ok((await js(MESS)).kunden === 3, 'Zurück zum Cockpit ohne neuen Aufruf');
    await laden('kunde', 'light', 720);
    await js(`(()=>{const d=${DOC};const f=d.querySelector('.neu[data-stand]');f.querySelector('textarea').value='Bitte Energieausweis nachreichen';f.querySelector('select').value='nachreichen';f.querySelector('button[data-anm]').click()})()`);
    await new Promise((r) => setTimeout(r, 500));
    const dlg = await js(`!!${DOC}.querySelector('.dlg') && /Rückfrage von DealPilot/.test(${DOC}.querySelector('.dlg').innerText)`);
    const a1 = await js('window.__aufrufe');
    ok(dlg && a1.length === 1 && a1[0].name === 'partner_anmerkung_schreiben' && a1[0].arguments.text === 'Bitte Energieausweis nachreichen' && a1[0].arguments.art === 'nachreichen' && !a1[0].arguments.bestaetigung, 'Anmerkung aus der Ansicht: erster Aufruf ohne Bestätigung, Rückfrage im Fenster');
    await js(`${DOC}.querySelector('.dlg button[data-x="ja"]').click()`); await new Promise((r) => setTimeout(r, 600));
    const a2 = await js('window.__aufrufe');
    ok(a2.length >= 2 && a2[1].arguments.bestaetigung === 'dpbx' && a2[1].arguments.bestaetigt === true, 'erst nach „Ja“ der naechster_aufruf mit Bestätigung');
    await laden('kunde', 'light', 720);
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>b.textContent==='In DealPilot öffnen').click()`); await new Promise((r) => setTimeout(r, 300));
    const links = await js('window.__links');
    ok(links && links.length === 1 && /zu=partner&tab=staende/.test(links[0]), 'In DealPilot öffnen: ui/open-link auf das Partner-Cockpit (' + (links && links[0] || '') + ')');
  } finally { ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n + ' Punkten' : 'sauber  ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
