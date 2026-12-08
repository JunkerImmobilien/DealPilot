#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════════
   tools/mcp-partner-portal-pruefen.mjs — v6560 · Partner-Portal im Connector (services/mcp/partnerPortal.js)

   Marcel 08.12.2026: „das Partner Portal sollte auch im mcp abgebildet werden“.

   A  Einbau: 13 Portal-Werkzeuge in mcpWerkzeuge.liste(), fünf lesen mit Ansicht ui://dealpilot/partner-v6560.html, acht schreiben
      mit Vorschau 'fn', Wann nehmen/Wann nicht, jeder Parameter beschrieben, annotations, Anleitung (19) nennt das Portal,
      SERVER_VERSION ≥ 6560, Ressource lesbar, Bericht Dateien/MCP/BERICHT-partner-portal-mcp-2026-12-08.md vorhanden.
      Bewusst NICHT im Connector: kein Werkzeug zum Kaufen, Kündigen, Entziehen, Entfernen, Trennen, Marke ändern, Team einladen.
   B  Rechte: ohne Partner-Paket keine Portal-Werkzeuge in tools/list (mcpRpc und Hub-Kanal), Aufruf abgewiesen, schreibend ohne Rückfrage
   C  Lesen über mcpRpc (mit Pseudonymisierung): Einladungen nur maskiert, Kunden „Kunde n“, Team „Berater n“, Plätze und Abrechnung,
      Marke ohne Logo-Bytes, Aufgaben und Meldungen ohne Namen, Markdown je Art
   D  Bestätigungstor: jede der acht schreibenden Aktionen erst nach dem Ja mit Einmal-Token, der Service der App wird mit den richtigen
      Werten gerufen. Testadresse: einladen OHNE Mailweg (basis null). Kein freier Platz, eigener Plan, fremder Kunde, Berater ohne Recht,
      unbekannte Kennung, Übergabe schon übernommen, geänderte Zahl der Meldungen: keine Rückfrage, nichts ausgeführt.
   E  Kundentext: kein Gedankenstrich, kein Semikolon, kein undefined/NaN, keine Euro-Beträge in allen Ergebnissen
   G  Gegenproben: ohne Maske stünde die Adresse im Text, ohne Testadressen-Weiche ginge die basis mit, ohne Berater-Sperre käme ein
      fremder Kunde in die Aufgabe, ohne Rechteprüfung sähe ein Starter die Plätze
   I  Ansicht (Chrome headless, eigenes Profil, CSP wie _meta.ui.csp): alle fünf Portal-Ansichten hell und dunkel, 720 und 390 px, ohne
      Überlauf, Namen, Gedankenstrich. Knöpfe: Cockpit → „Plätze und Team“ ruft partner_plaetze, „Platz geben“ und „Einladung senden“
      rufen das Werkzeug ohne Bestätigung und zeigen die Rückfrage, erst „Ja“ schickt den naechster_aufruf.
   Aufruf: node tools/mcp-partner-portal-pruefen.mjs [--leise] [--ohne-browser] [--bilder=Dateien/MCP/ansichten-partner-portal]   RC=0 sauber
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

/* Module umlenken wie tools/mcp-partner-pruefen.mjs: keine Datenbank, fehlende Pakete als Attrappe */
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
const PP = require(B('services/mcp/partnerPortal.js'));
const W = require(B('services/mcpWerkzeuge.js'));
const V = require(B('services/mcp/visuell.js'));
const RPC = require(B('services/mcpRpc.js'));
const KANAL = require(B('services/mcpKanal.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
console.warn = _w;

/* ── Testdaten (erfunden, .test-Adressen) ── */
const P = '11111111-1111-4111-8111-111111111111', BER = '22222222-2222-4222-8222-222222222222', STARTER = '33333333-3333-4333-8333-333333333333';
const C1 = 'c1c1c1c1-1111-4111-8111-111111111111', C2 = 'c2c2c2c2-2222-4222-8222-222222222222', C3 = 'c3c3c3c3-3333-4333-8333-333333333333', C4 = 'c4c4c4c4-4444-4444-8444-444444444444';
const CF = 'cfcfcfcf-ffff-4fff-8fff-ffffffffffff';
const INV1 = 'e1e1e1e1-1111-4111-8111-111111111111', ANF1 = 'e2e2e2e2-2222-4222-8222-222222222222';
const AU1 = 'a1a1a1a1-1111-4111-8111-111111111111', AU2 = 'a2a2a2a2-2222-4222-8222-222222222222', AUX = 'a9a9a9a9-9999-4999-8999-999999999999';
const UE1 = 'b1b1b1b1-1111-4111-8111-111111111111', UE2 = 'b2b2b2b2-2222-4222-8222-222222222222';
const NAMEN_VERBOTEN = ['Anna', 'Testkundin', 'Bernd', 'Testkunde', 'Carla', 'Dora', 'Wartemuster', 'Getrennt-Muster', 'anna@kunde.test', 'bernd@kunde.test', 'carla@kunde.test',
  'dora@kunde.test', 'K-2026-001', 'neu@person.test', 'eingeladen@person.test', 'Erna Eingeladen', 'Ben Beratermuster', 'ben@team.test', 'Lindenweg', 'data:image'];
const verboten = (t) => NAMEN_VERBOTEN.filter((x) => String(t).toLowerCase().indexOf(x.toLowerCase()) >= 0);
const PLAN = { [P]: { plan_id: 'partner', plan_features: { reseller: true, mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } },
  [BER]: { plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } },
  [STARTER]: { plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } } };
const RS = { id: 'rs-1', owner_user_id: P, name: 'Muster Finanzberatung (Test)', stripe_subscription_id: 'sub_test' };
let FREI = 2, UNGELESEN = 2, K4_DARF = true;
const kunden = () => [
  { id: C1, display_name: 'Anna Testkundin', email: 'anna@kunde.test', kundennummer: 'K-2026-001', platz_art: 'platz', hat_platz: true, darf: true, created_at: '2026-11-10T10:00:00Z', freigabe: { zustand: 'dauer', bereiche: {} } },
  { id: C2, display_name: 'Bernd Testkunde', email: 'bernd@kunde.test', platz_art: 'eigen', hat_platz: false, darf: true, created_at: '2026-11-12T10:00:00Z', freigabe: { zustand: 'einmal', bereiche: {} } },
  { id: C3, display_name: 'Carla Getrennt-Muster', email: 'carla@kunde.test', platz_art: 'platz', hat_platz: false, darf: true, created_at: '2026-11-01T10:00:00Z', getrennt_am: '2026-11-20T10:00:00Z', freigabe: { zustand: 'widerrufen', bereiche: {} } },
  { id: C4, display_name: 'Dora Wartemuster', email: 'dora@kunde.test', platz_art: 'platz', hat_platz: false, darf: K4_DARF, created_at: '2026-11-15T10:00:00Z', freigabe: { zustand: 'ohne', bereiche: {} } }];
const TEAM = () => ({ mitglieder: [{ user_id: P, rolle: 'owner', name: 'Muster Inhaber', email: 'inhaber@team.test', kunden: 2 }, { user_id: BER, rolle: 'berater', name: 'Ben Beratermuster', email: 'ben@team.test', kunden: 1 }],
  einladungen: [{ id: 't1', email: 'neu-berater@team.test' }], plaetze: 3, kostenlos: 1, bezahlt: 2, belegt: 2, frei: 1, ueberbelegt: 0 });
const AUFGABEN = () => [
  { id: AU1, titel: 'Steuerjahr 2025 für Anna Testkundin', text: 'Bitte bis Ende Januar, Anna Testkundin', art: 'steuerjahr', steuerjahr: 2025, status: 'offen', erstellt_am: '2026-12-01T10:00:00Z', faellig_am: '2027-01-31',
    kunden: [{ client_id: C1, status: 'offen', letzte_erinnerung_am: null }, { client_id: C4, status: 'erledigt' }] },
  { id: AU2, titel: 'Bestand senden', art: 'bestand_senden', status: 'abgeschlossen', erstellt_am: '2026-11-20T10:00:00Z', kunden: [{ client_id: C1, status: 'erledigt' }] }];
const UEBERGABEN = () => [
  { id: UE1, object_id: 'o1', email: 'bernd@kunde.test', status: 'gesendet', adresse: 'Musterweg 3, 33602 Bielefeld', score: 70, created_at: '2026-12-04T10:00:00Z', platz_reserviert: false },
  { id: UE2, object_id: 'o1', email: 'neu@person.test', status: 'uebernommen', adresse: 'Musterweg 3, 33602 Bielefeld', score: 70, created_at: '2026-12-02T10:00:00Z', platz_reserviert: true }];
const AUFRUFE = [];
const DEPS_PA = {
  plan: async (uid) => PLAN[uid] || { plan_id: 'free', plan_features: {} },
  beraterInhaber: async (uid) => (uid === BER ? P : null),
  reseller: async (uid) => (uid === P || uid === BER ? RS : null),
  resellerAnlegen: async () => RS,
  rolle: async (rs, uid) => (uid === P ? 'owner' : uid === BER ? 'berater' : null),
  cockpit: async (rs) => ({ partner: { id: rs.id, name: 'Muster Finanzberatung (Test)', whitelabel: true }, pool: { gekauft: 5, zugewiesen: 1, frei: FREI, reserviert: 5 - 1 - FREI },
    kunden: kunden(), anfragen: [{ id: ANF1, quelle: 'code', platz_mitgeben: true, anzeige_name: 'Erna Eingeladen', email: 'eingeladen@person.test', erstellt_am: '2026-12-03T10:00:00Z' }],
    einladungen: [{ id: INV1, email: 'neu@person.test', display_name: 'Erna Eingeladen', status: 'pending', invited_at: '2026-12-01T10:00:00Z', expires_at: '2026-12-15T10:00:00Z' }],
    meldungen_ungelesen: UNGELESEN, team: TEAM() }),
  kundenstaende: async () => [{ share_id: '5a5a5a5a-1111-4111-8111-111111111111', client_id: C1, objart: 'ETW', plz: '32052', ort: 'Herford', str: 'Lindenweg', hnr: '12', score: 62 }],
  aufgaben: async () => AUFGABEN(),
  zuordnungen: async () => [],
  uebergaben: async () => UEBERGABEN(),
  link: (ctx, w) => 'https://app.dealpilot.immo/?' + new URLSearchParams(w).toString(),
  basis: () => 'https://app.dealpilot.immo'
};
const DEPS_PP = {
  branding: async () => ({ brand_name: 'Muster Finanzberatung (Test)', whitelabel_enabled: true, brand_accent: '#1f6feb', brand_accent_hi: '#5a9bff', brand_accent_lo: '#14468f', brand_obsidian: null,
    brand_mail_accent: '#1f6feb', logo_hell: true, logo_dunkel: false, brand_logo_darstellung: 'logo_name', brand_logo_groesse: 120, brand_pdf_light: true,
    brand_company: 'Muster Finanzberatung GmbH (Test)', brand_tagline: 'Beratung für Anleger', brand_address: 'Musterweg 1', brand_plz: '33602', brand_city: 'Bielefeld',
    brand_phone: null, brand_email: null, brand_website: 'muster-finanz.test' }),
  abrechnung: async () => ({ zyklus: 'jaehrlich', bis: '2027-03-01T00:00:00Z' }),
  meldungen: async (rs, o) => { AUFRUFE.push({ w: 'meldungen_lesen', o }); return { meldungen: [
    { id: 'm1', art: 'verbindung_angenommen', text: 'Anna Testkundin hat die Verbindung angenommen', client_id: C1, kunde: 'Anna Testkundin', erstellt_am: '2026-12-06T10:00:00Z', gelesen_am: null },
    { id: 'm2', art: 'anmerkung_antwort', text: 'Antwort von Dora Wartemuster zu Lindenweg 12', client_id: C4, kunde: 'Dora Wartemuster', erstellt_am: '2026-12-05T10:00:00Z', gelesen_am: null },
    { id: 'm3', art: 'kunde_entfernt', text: 'Zora Altkundin entfernt', client_id: 'weg', kunde: 'Zora Altkundin', erstellt_am: '2026-11-05T10:00:00Z', gelesen_am: '2026-11-06T10:00:00Z' }], gesamt: 3 }; },
  meldungenGelesen: async () => { AUFRUFE.push({ w: 'gelesen' }); return { ok: true }; },
  einladen: async (rs, uid, b, basis) => { AUFRUFE.push({ w: 'einladen', b, basis }); return { ok: true, art: 'einladung', invite: { id: 'inv-neu', token: 'TOKEN-GEHEIM' }, mail_gesendet: !!basis }; },
  anfrageZurueckziehen: async (rs, id) => { AUFRUFE.push({ w: 'anfrage_zurueck', id }); return { ok: true }; },
  einladungWiderrufen: async (rsId, id) => { AUFRUFE.push({ w: 'einladung_zurueck', id }); return true; },
  kundeEinstellen: async (rs, id) => { AUFRUFE.push({ w: 'kunde_einstellen', id }); return {}; },
  platzGeben: async (rsId, id) => { AUFRUFE.push({ w: 'platz', id }); return { id: 'l1' }; },
  aufgabeAnlegen: async (rs, uid, b) => { AUFRUFE.push({ w: 'aufgabe', b, uid }); return { id: 'neu-a', kunden_anzahl: b.kunden.length, ohne_freigabe: 0 }; },
  aufgabeErinnern: async (rs, id, cid) => { AUFRUFE.push({ w: 'erinnern', id, cid }); return { ok: true, erinnert: cid ? 1 : 1 }; },
  aufgabeAbschliessen: async (rs, id) => { AUFRUFE.push({ w: 'abschliessen', id }); return { ok: true }; },
  uebergabeWiderrufen: async (rsId, id) => { AUFRUFE.push({ w: 'ueb_widerrufen', id }); return true; },
  istTestadresse: (e) => /\.(test|invalid|example|localhost)$/.test(String(e).split('@')[1] || '')
};
PA._setzeDeps(DEPS_PA);
PP._setzeDeps(DEPS_PP);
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
const ALLE_TEXTE = [];
const DBG = (x) => (process.env.DBG ? ' ' + JSON.stringify(x).slice(0, 900) : '');
const merke = (x) => { ALLE_TEXTE.push(typeof x === 'string' ? x : JSON.stringify(x)); return x; };

/* ── A · Einbau ── */
console.log('A  Einbau');
const LESEN = ['partner_einladungen', 'partner_plaetze', 'partner_marke', 'partner_aufgaben', 'partner_meldungen'];
const SCHREIBEN = ['partner_kunde_einladen', 'partner_einladung_widerrufen', 'partner_platz_zuweisen', 'partner_aufgabe_anlegen', 'partner_aufgabe_erinnern',
  'partner_aufgabe_abschliessen', 'partner_uebergabe_widerrufen', 'partner_meldungen_gelesen'];
const liste = W.liste();
const pw = liste.filter((t) => PP.NAMEN.indexOf(t.name) >= 0);
ok(pw.length === 13 && LESEN.concat(SCHREIBEN).every((x) => pw.some((t) => t.name === x)), '13 Portal-Werkzeuge in mcpWerkzeuge.liste()');
ok(LESEN.every((x) => W.finde(x).stufe === 'lesen') && SCHREIBEN.every((x) => W.finde(x).stufe === 'schreiben'), 'Stufen: fünf lesen, acht schreiben');
ok(pw.every((t) => /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description) && t.description.length >= 120), 'jede Beschreibung mit Wann nehmen und Wann nicht');
ok(pw.every((t) => Object.values(t.inputSchema.properties || {}).every((p) => p.description)), 'jeder Parameter mit Beschreibung');
ok(pw.every((t) => ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'].every((k) => typeof t.annotations[k] === 'boolean'))
  && LESEN.every((x) => pw.find((t) => t.name === x).annotations.readOnlyHint === true) && pw.find((t) => t.name === 'partner_kunde_einladen').annotations.openWorldHint === true,
  'annotations: alle vier, lesen readOnly, Einladen nach außen (E-Mail)');
ok(SCHREIBEN.every((x) => BE.VORSCHAU[x] === 'fn'), 'Vorschau fn für die acht schreibenden (Rückfrage aus dem Werkzeug, schreibt nie)');
const mitAnsicht = V.listeErgaenzen(liste).filter((t) => PP.NAMEN.indexOf(t.name) >= 0 && t._meta && t._meta.ui && t._meta.ui.resourceUri === PA.UI_URI).map((t) => t.name);
ok(mitAnsicht.join() === LESEN.join() && /partner-v6560\.html$/.test(PA.UI_URI), 'Ansicht ' + PA.UI_URI + ' für ' + mitAnsicht.join(', '));
const res = V.ressourceLesen(PA.UI_URI, BASIS);
ok(res && /function plaetze\(e\)/.test(res.contents[0].text) && /partner_platz_zuweisen/.test(res.contents[0].text) && /id="dp-stil"/.test(res.contents[0].text), 'Ressource lesbar, mit den Portal-Ansichten und gemeinsamem Stil');
ok(/partner_einladungen/.test(RPC.ANLEITUNG || '') && /partner_plaetze/.test(RPC.ANLEITUNG || '') && Number(RPC.SERVER_VERSION) >= 6560, 'Anleitung (19) nennt das Portal, SERVER_VERSION ' + RPC.SERVER_VERSION);
ok(fs.existsSync(path.join(WURZEL, 'Dateien/MCP/BERICHT-partner-portal-mcp-2026-12-08.md')), 'Bestandsbericht Dateien/MCP/BERICHT-partner-portal-mcp-2026-12-08.md');
{
  const verbot = /kauf|kuendig|kündig|entzieh|entfern|trenn|stripe|checkout|marke_aendern|logo_setzen|team_einladen/i;
  ok(!pw.some((t) => verbot.test(t.name)), 'kein Werkzeug zum Kaufen, Kündigen, Entziehen, Entfernen, Trennen, Marke ändern oder Team einladen');
  const quelle = lies('backend/src/services/mcp/partnerPortal.js');
  ok(!/stripe|seats\/checkout|plaetzeAendern|teamplaetzeAendern|syncPoolQuantity|platzEntziehen|kundeEntfernen|brand_logo_b64\s*=/.test(quelle.replace(/\/\*[\s\S]*?\*\//g, '').replace(/stripe_subscription_id/g, '')),
    'partnerPortal.js ruft weder Stripe noch Kauf, Platzentzug, Entfernen oder ein Schreiben an der Marke');
}

/* ── B · Rechte ── */
console.log('B  Rechte');
const tl = async (uid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, zug(uid, 1), BASIS)).result.tools.map((t) => t.name);
const lP = await tl(P), lB = await tl(BER), lS = await tl(STARTER);
ok(PP.NAMEN.every((x) => lP.indexOf(x) >= 0) && PP.NAMEN.every((x) => lB.indexOf(x) >= 0) && !lS.some((x) => PP.NAMEN.indexOf(x) >= 0), 'tools/list: Partner und Berater mit Portal, Konto ohne Partner-Paket ohne');
{
  const r = await rpc(STARTER, 'partner_plaetze', {});
  ok(r.res.isError === true && r.j.gesperrt === 'partner', 'Aufruf ohne Partner-Paket über mcpRpc abgewiesen');
  AUFRUFE.length = 0;
  const r2 = await werk(STARTER, 'partner_kunde_einladen', { name: 'X', email: 'x@person.test' });
  ok(r2.nicht_ausgefuehrt && !r2.naechster_aufruf && !AUFRUFE.length, 'schreibend ohne Partner-Paket: keine Rückfrage, kein Token, nichts ausgeführt');
  const kp = await KANAL.fuehreAus({ userId: STARTER, role: 'user', quelle: 'hub', dokumenteLesen: true, basis: BASIS, mitHub: false }, 'tools/list', {});
  ok(!kp.tools.some((t) => PP.NAMEN.indexOf(t.name) >= 0), 'Kanal Hub: ohne Partner-Paket ebenso ohne Portal');
}

/* ── C · Lesen ── */
console.log('C  Lesen (mcpRpc, Pseudonymisierung)');
{
  const E = await rpc(P, 'partner_einladungen', {}); merke(E.text);
  const e = E.j;
  ok(e.ok === true && e.einladungen.length === 2 && e.einladungen[0].bezeichnung === 'Einladung 1' && e.einladungen[0].einladung_id === INV1 && e.einladungen[1].art === 'anfrage_code',
    'Einladungen: zwei, fest nummeriert (Datum), Art Einladung bzw. Verbindungscode');
  ok(e.einladungen[0].adresse === 'n…@p….test' && !verboten(E.text).length, 'Adresse nur maskiert (' + e.einladungen[0].adresse + '), kein Name im Ergebnis' + (verboten(E.text).length ? ' · ' + verboten(E.text) : ''));
  ok(e.kennzahlen.offen === 2 && e.kennzahlen.neue_adressen === 1 && e.kennzahlen.bestehende_konten === 1 && e.einladungen.every((x) => x.zurueckziehbar), 'Kennzahlen und Inhaber darf beide zurückziehen');
  const EB = await werk(BER, 'partner_einladungen', {});
  ok(EB.einladungen[0].zurueckziehbar === false && EB.einladungen[1].zurueckziehbar === true, 'Berater: Einladung an neue Adresse nicht zurückziehbar, Anfrage schon (wie die App)');
  ok(/## Einladungen/.test(E.text) && /Einladung 1/.test(E.text), 'Markdown Einladungen');
}
{
  const Pl = await rpc(P, 'partner_plaetze', {}); merke(Pl.text);
  const p = Pl.j;
  ok(p.ok && p.kundenplaetze.gekauft === 5 && p.kundenplaetze.frei === 2 && p.kundenplaetze.abrechnung === 'jährlich' && /^2027-03-01/.test(p.kundenplaetze.laeuft_bis), 'Kundenplätze: gekauft, frei, jährlich, läuft bis');
  ok(p.kunden_mit_platz.map((x) => x.bezeichnung).join() === 'Kunde 2' && p.kunden_warten.map((x) => x.bezeichnung).join() === 'Kunde 4' && p.kunden_eigener_plan === 1,
    'Mit Platz Kunde 2, wartet Kunde 4 (getrennte zählen nicht), eigener Plan 1');
  ok(p.team.map((x) => x.bezeichnung).join() === 'Inhaber,Berater 1' && p.team[0].ich === true && p.teamplaetze.plaetze === 3 && p.teamplaetze.einladungen_offen === 1, 'Team: Inhaber (du), Berater 1, Teamplätze 3');
  ok(!verboten(Pl.text).length && !/€|EUR/.test(Pl.text), 'keine Namen, keine Preise' + (verboten(Pl.text).length ? ' · ' + verboten(Pl.text) : ''));
  ok(/Teamplätze/.test(Pl.text) && /Warten auf einen Platz: Kunde 4/.test(Pl.text), 'Markdown Plätze und Team');
}
{
  const M = await rpc(P, 'partner_marke', {}); merke(M.text);
  const m = M.j;
  ok(m.ok && m.marke.whitelabel === true && m.logo.hell === true && m.logo.dunkel === false && m.logo.darstellung === 'Logo und Name' && m.farben.akzent === '#1F6FEB' && m.farben.grund === null && m.dokumente.pdf_hell === true,
    'Marke: Whitelabel an, Logo hell ja, dunkel nein, Darstellung, Farben, Dokumente hell');
  ok(!/data:image|base64/i.test(M.text) && m.kontakt.firma && m.kontakt.website === 'muster-finanz.test', 'keine Logo-Bytes im Ergebnis, Kontakt vorhanden');
  ok(/## Marke/.test(M.text) && /Whitelabel \| an/.test(M.text), 'Markdown Marke');
}
{
  const A = await rpc(P, 'partner_aufgaben', {}); merke(A.text);
  const a = A.j;
  ok(a.ok && a.aufgaben.length === 2 && a.aufgaben[0].aufgabe_id === AU1 && a.aufgaben[0].abgeschlossen === false && a.aufgaben[1].abgeschlossen === true, 'Aufgaben: laufende zuerst, dann abgeschlossene');
  ok(a.aufgaben[0].titel === 'Steuerjahr 2025 für Kunde 2' && /Kunde 2/.test(a.aufgaben[0].text) && a.aufgaben[0].kunden.map((x) => x.bezeichnung + ':' + x.status).join() === 'Kunde 2:offen,Kunde 4:erledigt',
    'Titel und Text mit Platzhalter, Stand je Kunde');
  ok(!verboten(A.text).length && a.kennzahlen.laufend === 1 && a.kennzahlen.offen_bei_kunden === 1, 'keine Namen, Kennzahlen' + (verboten(A.text).length ? ' · ' + verboten(A.text) : ''));
  const A2 = await werk(P, 'partner_aufgaben', { nur_offen: true });
  ok(A2.aufgaben.length === 1, 'nur_offen: nur laufende');
}
{
  AUFRUFE.length = 0;
  const Me = await rpc(P, 'partner_meldungen', {}); merke(Me.text);
  const m = Me.j;
  ok(m.ok && m.meldungen.length === 3 && m.meldungen[0].art_text === 'Anfrage angenommen' && m.meldungen[0].kunde_bezeichnung === 'Kunde 2' && m.meldungen[1].kunde_bezeichnung === 'Kunde 4' && m.meldungen[2].kunde_bezeichnung === 'ehemaliger Kunde',
    'Meldungen: Art als Text, Kunde als Platzhalter, entfernter Kunde als ehemaliger Kunde' + DBG(m.meldungen));
  ok(!verboten(Me.text).length && !/Zora|Altkundin/.test(Me.text) && /Kunde 2 hat die Verbindung/.test(m.meldungen[0].text), 'Freitext ohne Namen, auch nicht der eines entfernten Kunden');
  ok(AUFRUFE[0] && AUFRUFE[0].o.filter === 'alle', 'Lesen ruft partnerKunden.meldungen');
  const Mu = await werk(P, 'partner_meldungen', { nur_ungelesen: true });
  ok(AUFRUFE[AUFRUFE.length - 1].o.filter === 'ungelesen' && Mu.filter === 'ungelesen', 'nur_ungelesen geht als Filter an den Service');
}

/* ── D · Bestätigungstor ── */
console.log('D  Bestätigungstor');
async function zweiSchritte(uid, name, args, zid, pruef) {
  const vorher = AUFRUFE.length;
  let r = merke(await werk(uid, name, args, zid));
  const erst = r.bestaetigung_noetig === true && r.naechster_aufruf && AUFRUFE.length === vorher;
  const frage = r.frage || '';
  r = merke(await werk(uid, r.naechster_aufruf ? r.naechster_aufruf.name : name, r.naechster_aufruf ? r.naechster_aufruf.arguments : args, zid));
  const neu = AUFRUFE.slice(vorher);
  return { erst, frage, r, neu, ok: erst && r.ok === true && pruef(neu, r, frage) };
}
async function ohneTor(uid, name, args, zid) { const vorher = AUFRUFE.length; const r = merke(await werk(uid, name, args, zid)); return { r, nichts: !r.naechster_aufruf && !r.bestaetigung_noetig && AUFRUFE.length === vorher }; }
{
  const t = await zweiSchritte(P, 'partner_kunde_einladen', { name: 'Neue Musterperson', email: 'neue.person@person.test' }, 21,
    (neu, r) => neu.length === 1 && neu[0].w === 'einladen' && neu[0].basis === null && neu[0].b.platz_mitgeben === true && r.mail === 'testadresse' && !/TOKEN/.test(JSON.stringify(r)));
  ok(t.ok && /n…@p…\.test/.test(t.frage) && /Testadresse/.test(t.frage), 'Einladen an Testadresse: Rückfrage, danach OHNE Mailweg (basis null), Token nie im Ergebnis' + DBG([t.frage, t.neu, t.r]));
  const t2 = await zweiSchritte(P, 'partner_kunde_einladen', { name: 'Neue Musterperson', email: 'kontakt@muster-kanzlei.de', platz_mitgeben: false }, 22,
    (neu, r) => neu.length === 1 && neu[0].basis === 'https://app.dealpilot.immo' && neu[0].b.platz_mitgeben === false && r.mail === 'gesendet');
  ok(t2.ok && /Ohne Kundenplatz/.test(t2.frage), 'Einladen an echte Adresse (Service-Attrappe): mit basis, ohne Kundenplatz');
  let x = await ohneTor(P, 'partner_kunde_einladen', { name: 'B', email: 'bernd@kunde.test' }, 23);
  ok(x.nichts && /schon dein Kunde/.test(x.r.hinweis), 'schon verbundener Kunde: keine Rückfrage, nichts');
  x = await ohneTor(P, 'partner_kunde_einladen', { name: 'E', email: 'neu@person.test' }, 23);
  ok(x.nichts && /läuft schon eine Einladung/.test(x.r.hinweis), 'laufende Einladung an dieselbe Adresse: nichts');
  x = await ohneTor(P, 'partner_kunde_einladen', { name: 'E', email: 'keine-adresse' }, 23);
  ok(x.nichts, 'ungültige Adresse: nichts');
}
{
  const t = await zweiSchritte(P, 'partner_einladung_widerrufen', { einladung_id: INV1 }, 24, (neu) => neu.length === 1 && neu[0].w === 'einladung_zurueck' && neu[0].id === INV1);
  ok(t.ok && /Einladung 1/.test(t.frage) && /Link/.test(t.frage), 'Einladung zurückziehen (Inhaber): Rückfrage, dann resellerService.revokeInvite');
  const t2 = await zweiSchritte(BER, 'partner_einladung_widerrufen', { einladung_id: ANF1 }, 25, (neu) => neu.length === 1 && neu[0].w === 'anfrage_zurueck' && neu[0].id === ANF1);
  ok(t2.ok, 'Anfrage zurückziehen als Berater: partnerKunden.anfrageZurueckziehen');
  let x = await ohneTor(BER, 'partner_einladung_widerrufen', { einladung_id: INV1 }, 25);
  ok(x.nichts && x.r.status === 403, 'Berater an Einladung einer neuen Adresse: 403, nichts');
  x = await ohneTor(P, 'partner_einladung_widerrufen', { einladung_id: CF }, 25);
  ok(x.nichts && x.r.status === 404, 'unbekannte Einladung: 404, nichts');
}
{
  const t = await zweiSchritte(P, 'partner_platz_zuweisen', { kunde_nr: 4 }, 26, (neu) => neu.length === 2 && neu[0].w === 'kunde_einstellen' && neu[1].w === 'platz' && neu[1].id === C4);
  ok(t.ok && /Kunde 4/.test(t.frage) && /noch 1 Platz frei/.test(t.frage) && /Gekauft wird dabei nichts/.test(t.frage), 'Platz geben: Rückfrage mit Restplätzen, dann kundeEinstellen und assignSeat');
  let x = await ohneTor(P, 'partner_platz_zuweisen', { kunden_id: C2 }, 26);
  ok(x.nichts && x.r.grund === 'eigener_plan', 'eigener Plan: nichts');
  x = await ohneTor(P, 'partner_platz_zuweisen', { kunden_id: C1 }, 26);
  ok(x.nichts && x.r.grund === 'hat_platz', 'hat schon einen Platz: nichts');
  x = await ohneTor(P, 'partner_platz_zuweisen', { kunden_id: C3 }, 26);
  ok(x.nichts && x.r.grund === 'kunde_getrennt', 'getrennter Kunde: nichts');
  x = await ohneTor(P, 'partner_platz_zuweisen', { kunden_id: CF }, 26);
  ok(x.nichts && x.r.status === 404, 'fremder Kunde: 404');
  FREI = 0;
  x = await ohneTor(P, 'partner_platz_zuweisen', { kunden_id: C4 }, 26);
  ok(x.nichts && x.r.grund === 'kein_freier_platz' && /zu=partner&tab=verwaltung/.test(x.r.link), 'kein freier Platz: nichts gekauft, nur der Weg in DealPilot');
  FREI = 2; K4_DARF = false;
  x = await ohneTor(BER, 'partner_platz_zuweisen', { kunden_id: C4 }, 27);
  ok(x.nichts && x.r.status === 403, 'Berater am Kunden eines anderen Beraters: 403');
  K4_DARF = true;
}
{
  const t = await zweiSchritte(P, 'partner_aufgabe_anlegen', { titel: 'Steuerjahr 2025', art: 'steuerjahr', steuerjahr: 2025, alle: true, faellig_am: '2027-02-28' }, 28,
    (neu) => neu.length === 1 && neu[0].w === 'aufgabe' && neu[0].b.kunden.slice().sort().join() === [C1, C2, C4].sort().join() && neu[0].b.art === 'steuerjahr' && neu[0].b.steuerjahr === 2025 && neu[0].b.faellig_am === '2027-02-28');
  ok(t.ok && /Kunde 2, Kunde 3 und Kunde 4/.test(t.frage) && /28\.02\.2027/.test(t.frage), 'Aufgabe an alle: nur verbundene Kunden (ohne getrennten), Rückfrage nennt sie und die Fälligkeit');
  K4_DARF = false;
  const t2 = await zweiSchritte(BER, 'partner_aufgabe_anlegen', { titel: 'Bestand senden', art: 'bestand_senden', kunde_nrs: [2, 4] }, 29, (neu) => neu.length === 1 && neu[0].b.kunden.join() === C1);
  ok(t2.ok && /1 genannte Kunden lasse ich aus/.test(t2.frage), 'Berater: Kunde eines anderen Beraters wird ausgelassen und genannt');
  K4_DARF = true;
  let x = await ohneTor(P, 'partner_aufgabe_anlegen', { titel: 'Ohne Ziel' }, 29);
  ok(x.nichts && /An welche Kunden/.test(x.r.hinweis), 'ohne Kunden und ohne alle: nichts, Frage nach den Kunden');
  x = await ohneTor(P, 'partner_aufgabe_anlegen', { titel: 'Fremd', kunden_ids: [CF, C3] }, 29);
  ok(x.nichts && x.r.grund === 'keine_kunden', 'nur fremde oder getrennte Kunden: nichts');
}
{
  const t = await zweiSchritte(P, 'partner_aufgabe_erinnern', { aufgabe_id: AU1 }, 30, (neu) => neu.length === 1 && neu[0].w === 'erinnern' && neu[0].id === AU1 && neu[0].cid === null);
  ok(t.ok && /Kunde 2 an „Steuerjahr 2025 für Kunde 2“ erinnern/.test(t.frage), 'Erinnern: nur Kunden mit offenem Stand, Rückfrage mit Titel ohne Namen');
  const t2 = await zweiSchritte(P, 'partner_aufgabe_erinnern', { aufgabe_id: AU1, kunde_nr: 2 }, 31, (neu) => neu.length === 1 && neu[0].cid === C1);
  ok(t2.ok, 'Erinnern an einen Kunden: client_id geht mit');
  let x = await ohneTor(P, 'partner_aufgabe_erinnern', { aufgabe_id: AU1, kunde_nr: 4 }, 31);
  ok(x.nichts, 'Kunde hat die Aufgabe schon erledigt: nichts');
  x = await ohneTor(P, 'partner_aufgabe_erinnern', { aufgabe_id: AU2 }, 31);
  ok(x.nichts && /abgeschlossen/.test(x.r.hinweis), 'abgeschlossene Aufgabe: nichts');
  const t3 = await zweiSchritte(P, 'partner_aufgabe_abschliessen', { aufgabe_id: AU1 }, 32, (neu) => neu.length === 1 && neu[0].w === 'abschliessen' && neu[0].id === AU1);
  ok(t3.ok && /1 Kunde hat sie noch offen/.test(t3.frage) && /Löschfrist/.test(t3.frage), 'Abschließen: Rückfrage mit offenen Kunden und Löschfrist');
  x = await ohneTor(P, 'partner_aufgabe_abschliessen', { aufgabe_id: AUX }, 32);
  ok(x.nichts && x.r.status === 404, 'unbekannte Aufgabe: 404');
}
{
  const t = await zweiSchritte(P, 'partner_uebergabe_widerrufen', { uebergabe_id: UE1 }, 33, (neu) => neu.length === 1 && neu[0].w === 'ueb_widerrufen' && neu[0].id === UE1);
  ok(t.ok && /Musterweg 3/.test(t.frage), 'Übergabe widerrufen: Rückfrage, dann objektUebergabe.widerrufen');
  const x = await ohneTor(P, 'partner_uebergabe_widerrufen', { uebergabe_id: UE2 }, 33);
  ok(x.nichts && /übernommen/.test(x.r.hinweis), 'schon übernommen: nichts');
}
{
  const t = await zweiSchritte(P, 'partner_meldungen_gelesen', { anzahl: 2 }, 34, (neu) => neu.length === 1 && neu[0].w === 'gelesen');
  ok(t.ok && /alle 2 ungelesenen/.test(t.frage), 'Meldungen gelesen: Rückfrage mit Zahl, dann meldungenGelesen');
  let x = await ohneTor(P, 'partner_meldungen_gelesen', { anzahl: 5 }, 34);
  ok(x.nichts && x.r.grund === 'anzahl_geaendert', 'Zahl weicht ab: nichts markiert');
  UNGELESEN = 0;
  x = await ohneTor(P, 'partner_meldungen_gelesen', {}, 34);
  ok(x.nichts, 'keine ungelesenen: nichts zu tun');
  UNGELESEN = 2;
}

/* ── E · Kundentext ── */
console.log('E  Kundentext');
{
  const alle = ALLE_TEXTE.join('\n');
  const texte = [];
  ALLE_TEXTE.forEach((t) => { try { const j = JSON.parse(t); JSON.stringify(j, (k, v) => { if (typeof v === 'string' && /^(hinweis|frage|bestaetigungsfrage|text|titel|art_text|status_text|wirkung)$/.test(k)) texte.push(v); return v; }); } catch (e) { texte.push(t); } });
  ok(!texte.some((t) => /[–—;]/.test(t)), 'kein Gedankenstrich, kein Semikolon in Hinweisen, Fragen und Texten' + (texte.filter((t) => /[–—;]/.test(t)).slice(0, 2).join(' | ')));
  ok(!/undefined|NaN|\[object/.test(alle), 'kein undefined, NaN oder [object]');
  ok(!/\d\s?€/.test(alle.replace(/Preis/g, '')), 'keine Euro-Beträge (Preise nur in DealPilot)');
  ok(!verboten(alle).filter((x) => x !== 'data:image').length, 'kein Kundenname, keine Kundenadresse in allen Ergebnissen' + (verboten(alle).length ? ' · ' + verboten(alle) : ''));
}

/* ── G · Gegenproben ── */
console.log('G  Gegenproben');
{
  ok(PP.maske('neu@person.test') !== 'neu@person.test' && verboten('neu@person.test').length > 0, 'ohne Maske stünde die Adresse im Text (Prüfung greift)');
  PP._setzeDeps(Object.assign({}, DEPS_PP, { istTestadresse: () => false }));
  const t = await zweiSchritte(P, 'partner_kunde_einladen', { name: 'G', email: 'gegen@person.test' }, 41, (neu) => neu[0].basis === 'https://app.dealpilot.immo');
  ok(t.ok, 'ohne Testadressen-Weiche ginge die basis mit, also der Mailweg (Prüfung greift)');
  PP._setzeDeps(DEPS_PP);
  PA._setzeDeps(Object.assign({}, DEPS_PA, { plan: async () => ({ plan_features: { reseller: true } }) }));
  const r = await werk(STARTER, 'partner_plaetze', {});
  ok(r.ok === true, 'ohne Rechteprüfung (jeder Plan zählt als Partner) sähe ein Starter die Plätze (Prüfung greift)');
  PA._setzeDeps(DEPS_PA);
  K4_DARF = false;
  const roh = kunden().filter((x) => !x.getrennt_am).map((x) => x.id);
  ok(roh.indexOf(C4) >= 0, 'ohne Berater-Sperre stünde Kunde 4 in der Aufgabe des Beraters (Prüfung greift, siehe D)');
  K4_DARF = true;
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
  const BSP = { cockpit: await werk(P, 'partner_cockpit', {}, 51) };
  for (const x of LESEN) BSP[x.replace('partner_', '')] = await werk(P, x, {}, 51);
  const ANTW = { partner_plaetze: BSP.plaetze,
    partner_platz_zuweisen: { ok: false, bestaetigung_noetig: true, frage: 'Soll ich Kunde 4 einen freien Kundenplatz geben?', naechster_aufruf: { name: 'partner_platz_zuweisen', arguments: { kunden_id: C4, bestaetigt: true, bestaetigung: 'dpbx' } } },
    partner_kunde_einladen: { ok: false, bestaetigung_noetig: true, frage: 'Soll ich t…@p….test als Kunde einladen?', naechster_aufruf: { name: 'partner_kunde_einladen', arguments: { name: 'T', email: 't@person.test', bestaetigt: true, bestaetigung: 'dpbx' } } } };
  const HOST = (sc, thema) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:${thema === 'dark' ? '#0b0b0a' : '#fff'}}iframe{display:block;width:100%;border:0;height:300px}</style></head><body>
<iframe id="f" sandbox="allow-scripts allow-same-origin" src="/view.html"></iframe><script>
const f=document.getElementById('f');window.__csp=[];window.__fehler=[];window.__aufrufe=[];window.__links=[];const ANTW=${JSON.stringify(ANTW).replace(/</g, '\\u003c')};
f.addEventListener('load',()=>{f.contentWindow.addEventListener('securitypolicyviolation',(e)=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));f.contentWindow.addEventListener('error',(e)=>window.__fehler.push(String(e.message)));});
window.addEventListener('message',(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
if(m.method==='ui/initialize')return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2026-01-26',hostInfo:{name:'pruefer'},hostCapabilities:{},hostContext:{theme:'${thema}',displayMode:'inline'}}},'*');
if(m.method==='tools/call'){window.__aufrufe.push(m.params);const j=m.params.arguments&&m.params.arguments.bestaetigung?{ok:true,hinweis:'Erledigt.'}:(ANTW[m.params.name]||{ok:false});return f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:{content:[{type:'text',text:JSON.stringify(j)}],structuredContent:j}},'*');}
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
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'partner-portal-chrome-'));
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
return {vw:r.clientWidth,sw:r.scrollWidth,h1:(d.querySelector('h1')||{}).textContent||'',kacheln:d.querySelectorAll('.kachel').length,farben:d.querySelectorAll('.farbe i').length,
nav:d.querySelectorAll('.nav button').length,form:!!d.querySelector('.form'),kopf:!!(m&&m.classList.contains('dp-kopf')),wm:!!(m&&m.querySelector('.dp-wm b')),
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
    if (m.sw > m.vw) f.push('Überlauf ' + m.sw + '>' + m.vw); if (!m.wm) f.push('Wortmarke fehlt'); if (!m.kopf) f.push('Kopfleiste fehlt');
    if (/undefined|NaN|\[object/.test(m.text)) f.push('undefined/NaN'); if (verboten(m.text).length) f.push('Name sichtbar: ' + verboten(m.text).join(',')); if (/[–;]/.test(m.text)) f.push('Gedankenstrich oder Semikolon'); return f; };
  const ERW = { cockpit: (m) => m.nav === 5 && /Plätze und Team/.test(m.text),
    einladungen: (m) => /Einladung 1/.test(m.text) && /n…@p…\.test/.test(m.text) && m.form && /Zurückziehen/.test(m.text),
    plaetze: (m) => /Kunde 4/.test(m.text) && /Platz geben/.test(m.text) && /Berater 1/.test(m.text) && m.kacheln === 4,
    marke: (m) => /Whitelabel an/.test(m.text) && m.farben === 4 && /Logo hinterlegt/.test(m.text),
    aufgaben: (m) => /Steuerjahr 2025 für Kunde 2/.test(m.text) && /Erinnern/.test(m.text) && /Abschließen/.test(m.text) && m.form,
    meldungen: (m) => /Anfrage angenommen/i.test(m.text) && /Alle als gelesen markieren/.test(m.text) && /ehemaliger Kunde/i.test(m.text) };
  try {
    for (const thema of ['light', 'dark']) for (const b of [720, 390]) for (const fall of Object.keys(BSP)) {
      const t = thema === 'dark' ? 'dunkel' : 'hell';
      const m = await messen(fall, thema, b), f = maengel(m);
      ok(!f.length && ERW[fall](m), fall + ' ' + t + ' ' + b + ' px' + (f.length ? ' · ' + f.join('; ') : '') + (ERW[fall](m) ? '' : ' · Inhalt fehlt' + DBG(m.text)));
      await foto(fall + '-' + t + '-' + b, m.hoehe, b);
    }
    await laden('cockpit', 'light', 720);
    await js(`[...${DOC}.querySelectorAll('.nav button')].find(b=>/Plätze und Team/.test(b.textContent)).click()`); await new Promise((r) => setTimeout(r, 500));
    let auf = await js('window.__aufrufe'); const nach = await js(MESS);
    ok(auf && auf.length === 1 && auf[0].name === 'partner_plaetze' && /Warten auf einen Platz/.test(nach.text) && /Zurück zum Cockpit/.test(nach.text), 'Cockpit › Plätze und Team: tools/call partner_plaetze, Ansicht im selben Fenster mit Zurück');
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>b.textContent==='Platz geben').click()`); await new Promise((r) => setTimeout(r, 500));
    auf = await js('window.__aufrufe');
    const dlg = await js(`!!${DOC}.querySelector('.dlg') && /Rückfrage von DealPilot/.test(${DOC}.querySelector('.dlg').innerText)`);
    ok(dlg && auf.length === 2 && auf[1].name === 'partner_platz_zuweisen' && auf[1].arguments.kunden_id === C4 && !auf[1].arguments.bestaetigung, '„Platz geben“: erster Aufruf ohne Bestätigung, Rückfrage im Fenster');
    await js(`${DOC}.querySelector('.dlg button[data-x="ja"]').click()`); await new Promise((r) => setTimeout(r, 600));
    auf = await js('window.__aufrufe');
    ok(auf.length >= 3 && auf[2].arguments.bestaetigung === 'dpbx' && auf[2].arguments.bestaetigt === true, 'erst nach „Ja“ der naechster_aufruf mit Bestätigung');
    await laden('einladungen', 'light', 390);
    await js(`(()=>{const d=${DOC};const f=d.querySelector('.form[data-form="einladen"]');f.querySelector('[name="name"]').value='Test Person';f.querySelector('[name="email"]').value='t@person.test';f.querySelector('[name="platz"]').checked=false;f.querySelector('button[data-einladen]').click()})()`);
    await new Promise((r) => setTimeout(r, 500));
    auf = await js('window.__aufrufe');
    ok(auf && auf.length === 1 && auf[0].name === 'partner_kunde_einladen' && auf[0].arguments.email === 't@person.test' && auf[0].arguments.platz_mitgeben === false && !auf[0].arguments.bestaetigung
      && await js(`!!${DOC}.querySelector('.dlg')`), '„Einladung senden“: Werkzeug ohne Bestätigung, ohne Platz, Rückfrage im Fenster (390 px)');
    await laden('meldungen', 'light', 720);
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>/Alle als gelesen/.test(b.textContent)).click()`); await new Promise((r) => setTimeout(r, 400));
    auf = await js('window.__aufrufe');
    ok(auf && auf[0] && auf[0].name === 'partner_meldungen_gelesen' && auf[0].arguments.anzahl === 2, '„Alle als gelesen markieren“ schickt die gezeigte Zahl mit');
    await laden('marke', 'light', 720);
    await js(`[...${DOC}.querySelectorAll('button')].find(b=>b.textContent==='In DealPilot öffnen').click()`); await new Promise((r) => setTimeout(r, 300));
    const links = await js('window.__links');
    ok(links && links.length === 1 && /zu=partner&tab=verwaltung/.test(links[0]), 'Marke: In DealPilot öffnen führt in die Verwaltung (' + (links && links[0] || '') + ')');
  } finally { ws.close(); ch.kill(); web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browser();

console.log('\n' + (fehler ? 'ROT  ' + fehler + ' von ' + n + ' Punkten' : 'sauber  ' + n + ' Punkte'));
process.exit(fehler ? 1 : 0);
