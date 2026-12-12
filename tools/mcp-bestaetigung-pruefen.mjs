#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-bestaetigung-pruefen.mjs — v6020 · Bestätigung an die gezeigte Rückfrage, Schema-Prüfung am Server
   Prüft services/mcp/bestaetigung.js und services/mcp/schemaPruefen.js über den ECHTEN Weg mcpWerkzeuge.aufrufen (Claude
   /mcp über mcpRpc, Hub und Alexa über mcpKanal), ohne Datenbank (Pool-Attrappe). Die Ausführung der Werkzeuge ersetzt in
   Abschnitt B ein Haken (mcpWerkzeuge._setzeAusfuehrer): Schema, Tor und Token laufen echt, gezählt wird, ob ausgeführt wird.
   A  Abdeckung: jedes Werkzeug mit stufe schreiben bzw. kostet hat einen Vorschau-Eintrag und Prüfargumente, im Schema
      bestaetigt und bestaetigung, tools/list nennt naechster_aufruf. Neues schreibendes Werkzeug ohne Eintrag = ROT.
   B  je schreibendem und kostenpflichtigem Werkzeug: erster Aufruf nicht ausgeführt · bestaetigt:true ohne Token nicht ·
      mit Token ausgeführt · Token zweimal nicht · Token mit geänderten Argumenten nicht · abgelaufen nicht · anderer Nutzer
      nicht · anderer Kanal nicht · Hub-Kanal mit unverändertem naechster_aufruf ausgeführt. Kosten: Token nur aus der
      Preisansage, an genau diese gebunden (neue Preisansage macht den alten Token ungültig).
   C  echte Vorschau ohne Schreiben (Pool zählt INSERT/UPDATE/DELETE): objekt_anlegen, finanzierung_aendern,
      objekt_status_aendern, vorgaben_setzen; nach dem Ja genau die Felder der Vorschau.
   D  Schema: Typ, Pflicht, enum, unbekannter Parameter, Zahl als Text, ganze Zahl, null bei freiwilligem Parameter,
      Grenzen; isError über /mcp und Hub, nichts ausgeführt.
   E  /mcp mit Schwärzung „alles“: Platzhalter in naechster_aufruf, Rücktausch vor dem Hash, Token übersteht die Schwärzung.
   F  Gegenproben: ein Tor, das jeden Token annimmt, bzw. ein Hash ohne Argumente muss ROT werden.
   G  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-bestaetigung-pruefen.live.cjs per stdin): echte
      Werkzeuge an der echten Datenbank mit zwei Testkonten @mcp-bestaetigung-pruefer.dealpilot.test, im finally abgeräumt.
   Aufruf:  node tools/mcp-bestaetigung-pruefen.mjs [--live]     RC=0 sauber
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

/* Pool-Attrappe: Antwort je Abschnitt (POOL._q), Schreibzugriffe werden gezählt */
const POOL = { log: [], _q: async () => ({ rows: [], rowCount: 0 }) };
POOL.query = (sql, p) => { POOL.log.push({ sql: String(sql), p: p || [] }); return POOL._q(String(sql), p || []); };
const schreibt = () => POOL.log.filter((x) => /^\s*(INSERT|UPDATE|DELETE)/i.test(x.sql) && !/mcp_protokoll|mcp_zugaenge|ki_verbrauch/i.test(x.sql));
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
delete process.env.HUB_MCP_SECRET;
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const SP = require(B('services/mcp/schemaPruefen.js'));
const RPC = require(B('services/mcpRpc.js'));
const KANAL = require(B('services/mcpKanal.js'));
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: ALLE }));
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: ALLE }));
const BASIS = 'https://app.staging.dealpilot.immo';
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const ID1 = 'aaaaaaaa-1111-4111-8111-111111111111';

/* Prüfargumente je Werkzeug: [erster Satz, geänderter Satz] */
const ARGS = {
  vorgaben_setzen: [{ felder: { d1z: 3.5 } }, { felder: { d1z: 3.6 } }],
  objekt_anlegen: [{ beschreibung: 'ETW in Bielefeld, 68 m², 189.000 €' }, { beschreibung: 'ETW in Herford, 68 m², 189.000 €' }],
  integration_trennen: [{ art: 'telegram' }, { art: 'makler_hub' }],
  unterlagen_hochladen: [{ neu: true }, { id: ID1 }],
  einlesen_uebernehmen: [{ vorgang: 'bbbbbbbb-1111-4111-8111-111111111111' }, { vorgang: 'bbbbbbbb-1111-4111-8111-111111111111', ziel: 'neu' }],
  finanzierung_aendern: [{ id: ID1, aenderungen: { zins_pct: 4.1 } }, { id: ID1, aenderungen: { zins_pct: 4.2 } }],
  objekt_status_aendern: [{ id: ID1, status: 'verloren' }, { id: ID1, status: 'bestand' }],
  felder_aendern: [{ id: ID1, felder: { wfl: '430' } }, { id: ID1, felder: { wfl: '431' } }],
  quickcheck_uebernehmen: [{ kaufpreis: 480000, nettokaltmiete_monat: 3150 }, { kaufpreis: 480001, nettokaltmiete_monat: 3150 }],
  quickcheck_zuordnen: [{ id: ID1, kaufpreis: 480000 }, { id: ID1, kaufpreis: 1 }],
  jahresabschluss_festschreiben: [{ id: ID1, jahr: 2025 }, { id: ID1, jahr: 2025, schritte: ['steuer'] }],   /* v6030 */
  akquise_anlegen: [{ vorgang: 'bbbbbbbb-2222-4222-8222-222222222222' }, { vorgang: 'bbbbbbbb-2222-4222-8222-222222222222', ziel: ID1 }],   /* v6080 */
  immometrica_uebernehmen: [{ suche_id: '110695', angebot_id: '501' }, { suche_id: '110695', angebot_id: '502' }],   /* v6080 */
  akquise_status_setzen: [{ pipeline_id: ID1, status: 'angeschrieben' }, { pipeline_id: ID1, status: 'geprueft' }],   /* v6150 */
  akquise_verwerfen: [{ pipeline_id: ID1, grund: 'Preis' }, { pipeline_id: ID1, grund: 'Lage' }],   /* v6150 */
  akquise_fall_anlegen: [{ titel: 'Inserat A' }, { titel: 'Inserat B' }],   /* v6150 */
  akquise_anfragen: [{ anzeigen: [{ anzeige: { titel: 'Anzeige A', kaufpreis: 200000 } }] }, { anzeigen: [{ anzeige: { titel: 'Anzeige B', kaufpreis: 210000 } }] }],   /* v7150 */
  akquise_vormerken: [{ wahl: 'anfragen', anzeige: { titel: 'Anzeige A', kaufpreis: 200000 } }, { wahl: 'anfragen', anzeige: { titel: 'Anzeige B', kaufpreis: 210000 } }],   /* v7120 */
  immometrica_regel_setzen: [{ suche_id: '110695', max_preis: 200000 }, { suche_id: '110695', max_preis: 210000 }],   /* v6150 */
  einstellung_mpi_automatik: [{ bereich: 'akquise', an: true }, { bereich: 'quickcheck', an: true }],   /* v6150 */
  hub_linien_setzen: [{ linien: ['privat', 'investor'] }, { linien: ['privat'] }],   /* v6180 */
  immometrica_angebote: [{ suche_id: '110695' }, { suche_id: '110695', seite: 2 }],   /* v6240 */
  immometrica_abruf_automatik: [{ an: true }, { an: false }],   /* v6240 */
  mieterhoehung_eintragen: [{ id: ID1, auf: 650 }, { id: ID1, auf: 660 }],   /* v6240 */
  mietvertrag_staffel_setzen: [{ id: ID1, art: 'index' }, { id: ID1, art: 'index', vpi_letzte_anpassung: 118 }],   /* v7620 */
  mieterhoehung_schreiben: [{ id: ID1, einheit: '1' }, { id: ID1, einheit: '2' }],   /* v6510 */
  zielbild_festlegen: [{ id: ID1 }, { id: ID1, wohnungen: [{ nr: '1', ziel_qm: 11 }] }],   /* v7370 */
  einrichtung_speichern: [{ antworten: { anlegerprofil: 'vor' } }, { antworten: { anlegerprofil: 'ren' } }],   /* v6370 */
  jahresabgleich_gefuehrt: [{ id: ID1, jahr: 2025, schritt: 'miete', antworten: { miete_ist_jahr: 9000 } }, { id: ID1, jahr: 2025, schritt: 'miete', antworten: { miete_ist_jahr: 9100 } }],   /* v6050c */
  partner_anmerkung_schreiben: [{ stand_id: ID1, text: 'Bitte den Kaufvertrag nachreichen' }, { stand_id: ID1, text: 'Bitte den Mietvertrag nachreichen' }],   /* v6520 */
  partner_rueckmeldung_senden: [{ stand_id: ID1 }, { stand_id: ID1, text: 'Danke dir' }],   /* v6520 */
  partner_objekt_uebergeben: [{ objekt_id: ID1, kunde_nr: 1 }, { objekt_id: ID1, kunde_nr: 2 }],   /* v6520 */
  /* v6560 · Partner-Portal (services/mcp/partnerPortal.js) */
  partner_kunde_einladen: [{ name: 'Muster Person', email: 'neu@person.test' }, { name: 'Muster Person', email: 'neu2@person.test' }],
  partner_einladung_widerrufen: [{ einladung_id: ID1 }, { einladung_id: 'bbbbbbbb-2222-4222-8222-222222222222' }],
  partner_platz_zuweisen: [{ kunde_nr: 1 }, { kunde_nr: 2 }],
  partner_aufgabe_anlegen: [{ titel: 'Steuerjahr 2025', alle: true }, { titel: 'Steuerjahr 2024', alle: true }],
  partner_aufgabe_erinnern: [{ aufgabe_id: ID1 }, { aufgabe_id: ID1, kunde_nr: 2 }],
  partner_aufgabe_abschliessen: [{ aufgabe_id: ID1 }, { aufgabe_id: 'bbbbbbbb-2222-4222-8222-222222222222' }],
  partner_uebergabe_widerrufen: [{ uebergabe_id: ID1 }, { uebergabe_id: 'bbbbbbbb-2222-4222-8222-222222222222' }],
  partner_meldungen_gelesen: [{ anzahl: 2 }, { anzahl: 3 }]
};
/* Kosten: Preisansage → Abruf */
const PREIS = { marktbericht_abrufen: ['marktbericht_preis', { id: ID1, stufe: 1 }, { id: ID1, stufe: 2 }], marktpreis_ohne_objekt_abrufen: ['marktpreis_ohne_objekt',
  { strasse: 'Musterweg 1', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 68, baujahr: 1970 },
  { strasse: 'Musterweg 2', plz: '33602', ort: 'Bielefeld', objektart: 'ETW', wohnflaeche: 68, baujahr: 1970 }] };

/* ── A · Abdeckung ── */
console.log('A  Abdeckung');
const liste = W.liste();
const pflichtig = liste.filter((t) => { const f = W.finde(t.name); return f && (f.stufe === 'schreiben' || f.stufe === 'kostet'); });
const schreibend = pflichtig.filter((t) => W.finde(t.name).stufe === 'schreiben').map((t) => t.name);
const kostend = pflichtig.filter((t) => W.finde(t.name).stufe === 'kostet').map((t) => t.name);
ok(schreibend.length >= 10 && kostend.length >= 2, 'schreibende (' + schreibend.length + ': ' + schreibend.join(', ') + ') und kostenpflichtige Werkzeuge (' + kostend.join(', ') + ')');
const ohneVorschau = schreibend.filter((x) => !BE.VORSCHAU[x]);
ok(!ohneVorschau.length, 'jedes schreibende Werkzeug hat einen Vorschau-Eintrag in services/mcp/bestaetigung.js' + (ohneVorschau.length ? ' (fehlt: ' + ohneVorschau.join(', ') + ')' : ''));
const ohneArgs = schreibend.filter((x) => !ARGS[x]).concat(kostend.filter((x) => !PREIS[x]));
ok(!ohneArgs.length, 'jedes Werkzeug hat Prüfargumente in diesem Prüfer' + (ohneArgs.length ? ' (fehlt: ' + ohneArgs.join(', ') + ')' : ''));
ok(pflichtig.every((t) => t.inputSchema.properties.bestaetigt && t.inputSchema.properties.bestaetigung && t.inputSchema.properties.bestaetigung.description),
  'Schema: bestaetigt und bestaetigung (mit Beschreibung) bei allen ' + pflichtig.length);
ok(Object.keys(BE.ABRUF_NACH).every((p) => kostend.indexOf(BE.ABRUF_NACH[p]) >= 0) && kostend.every((k) => Object.values(BE.ABRUF_NACH).indexOf(k) >= 0),
  'jede Preisansage zeigt auf ein Kosten-Werkzeug und umgekehrt');
const quellcode = fs.readFileSync(B('services/mcpWerkzeuge.js'), 'utf8');
ok(/const pflichtig = \(w\.stufe === 'schreiben' \|\| w\.stufe === 'kostet'\) && opt\.intern !== true;/.test(quellcode)
  && quellcode.indexOf('sp.pruefen(_schema(w), a)') > 0 && quellcode.indexOf('sp.pruefen(_schema(w), a)') < quellcode.indexOf('B.einloesen('),
  'mcpWerkzeuge.aufrufen: Schema vor Bestätigung, Tor für schreiben und kostet');
ok(!/\.aufrufen\([^)]*\{\s*intern:\s*true/.test(fs.readFileSync(B('services/mcpRpc.js'), 'utf8') + fs.readFileSync(B('services/mcpKanal.js'), 'utf8'))
  && !/intern/.test(JSON.stringify(liste.map((t) => t.inputSchema))), 'intern nur aus Werkzeugen heraus (nicht aus mcpRpc/mcpKanal, nicht im Schema)');
const vis = fs.readFileSync(B('services/mcp/visuell.js'), 'utf8');
ok((vis.match(/\{ intern: true \}/g) || []).length === 2, 'visuell.js: genau die zwei inneren Aufrufe (quickcheck_uebernehmen, quickcheck_zuordnen) mit intern');

/* ── B · Matrix ── */
console.log('B  je Werkzeug: Tor mit Einmal-Token (Ausführung durch Haken ersetzt)');
const AUS = [];
W._setzeAusfuehrer(async (ctx, name, a, modus) => {
  if (modus === 'vorschau') return null;
  AUS.push({ name, a: JSON.parse(JSON.stringify(a)), user: ctx.userId, kanal: ctx.kanal });
  if (name === 'marktbericht_preis' || name === 'marktpreis_ohne_objekt') {
    await ctx.merkeAngebot(a.id || null, a.strasse || 'Objekt', a.stufe || 1, a.strasse ? { str: a.strasse } : null);
    ctx.bestaetigung = 'Bestätigung: *Marktpreisindikation* für *' + (a.strasse || 'Objekt') + '*. Das verbraucht 1 Abruf aus deinem Kontingent.\nSoll ich sie abrufen? Antworte *Ja* oder *Nein*.';
    return { ok: true, abrufbar: true, stufe: a.stufe || 1 };
  }
  return { ok: true, ausgefuehrt: name };
});
/* Zugänge mit eigenem Zustand (wie mcp_zugaenge.zustand) */
const ZUG = {};
const zug = (uid, zid) => { const k = uid + '|' + zid; return ZUG[k] || (ZUG[k] = { user_id: uid, zugang_id: zid, role: 'user', zustand: {} }); };
async function ruf(z, name, args) {
  const r = await W.aufrufen(z, name, args, BASIS);
  if (r.ctx) z.zustand = W.zustandAus(r.ctx);
  return r.ergebnis || {};
}
const NA = (r) => r && r.naechster_aufruf;
for (const name of schreibend) {
  const [a1, a2] = ARGS[name] || [{}, {}];
  const z1 = zug(U1, 11), z2 = zug(U2, 21), z1b = zug(U1, 12);
  AUS.length = 0;
  let r = await ruf(z1, name, a1);
  const ok1 = r.bestaetigung_noetig === true && r.nicht_ausgefuehrt === true && !AUS.length && NA(r) && NA(r).name === name && /^dpb[a-z]{40}$/.test(NA(r).arguments.bestaetigung || '')
    && typeof r.frage === 'string' && r.vorschau && r.vorschau.werkzeug === name && r.gueltig_bis;
  r = await ruf(z1, name, Object.assign({ bestaetigt: true }, a1));
  const ok2 = r.bestaetigung_noetig === true && !AUS.length;
  const tok = NA(r);
  r = await ruf(z1, tok.name, tok.arguments);
  const ok3 = r.ok === true && AUS.length === 1 && AUS[0].a.bestaetigt === true && AUS[0].a.bestaetigung === undefined;
  r = await ruf(z1, tok.name, tok.arguments);
  const ok4 = r.bestaetigung_noetig === true && AUS.length === 1;
  let t2 = NA(await ruf(z1, name, a1));
  r = await ruf(z1, name, Object.assign({}, a2, { bestaetigt: true, bestaetigung: t2.arguments.bestaetigung }));
  const ok5 = r.bestaetigung_noetig === true && r.grund === 'argumente_geaendert' && AUS.length === 1;
  t2 = NA(await ruf(z1, name, a1)); BE._altern(31 * 60 * 1000);
  r = await ruf(z1, t2.name, t2.arguments);
  const ok6 = r.bestaetigung_noetig === true && AUS.length === 1;
  t2 = NA(await ruf(z1, name, a1));
  r = await ruf(z2, t2.name, t2.arguments);
  const ok7 = r.bestaetigung_noetig === true && r.grund === 'anderer_nutzer' && AUS.length === 1;
  t2 = NA(await ruf(z1, name, a1));
  r = await ruf(z1b, t2.name, t2.arguments);
  const ok8 = r.bestaetigung_noetig === true && r.grund === 'anderer_kanal' && AUS.length === 1;
  t2 = NA(await ruf(z1, name, a1));
  r = await ruf(z1, t2.name, Object.assign({}, t2.arguments, { bestaetigt: false }));
  const ok8b = r.bestaetigung_noetig === true && AUS.length === 1;
  r = await ruf(z1, t2.name, t2.arguments);
  const ok8c = r.bestaetigung_noetig === true && AUS.length === 1;   /* mit bestaetigt:false vorgezeigt = verbraucht */
  /* Hub: naechster_aufruf unverändert zurück */
  const K = { userId: U1, role: 'user', quelle: 'hub', dokumenteLesen: true, basis: BASIS, mitHub: false };
  /* v6180 · hub_linien_setzen gibt es im Hub-Kanal nicht (der Hub wählt sich seine Linien nicht selbst ab): dort abgewiesen, nichts ausgeführt */
  let ok9;
  if (require(B('services/mcpHub.js')).EIGENE_MIT_VORSILBE[name]) {
    const hx = await KANAL.fuehreAus(K, 'tools/call', { name: name, arguments: a1 });
    ok9 = hx.isError === true && /Unbekanntes Werkzeug/.test(JSON.stringify(hx.structuredContent || {})) && AUS.length === 1;
  } else {
    const h1 = (await KANAL.fuehreAus(K, 'tools/call', { name: name, arguments: a1 })).structuredContent;
    const h2 = await KANAL.fuehreAus(K, 'tools/call', JSON.parse(JSON.stringify(h1.naechster_aufruf)));
    ok9 = h1.bestaetigung_noetig === true && !h2.isError && AUS.length === 2 && AUS[1].kanal === 'hub';
  }
  ok(ok1 && ok2 && ok3 && ok4 && ok5 && ok6 && ok7 && ok8 && ok8b && ok8c && ok9, name + ': ' + [['erster Aufruf nicht', ok1], ['bestaetigt ohne Token nicht', ok2],
    ['mit Token ausgeführt', ok3], ['Token zweimal nicht', ok4], ['geänderte Argumente nicht', ok5], ['abgelaufen nicht', ok6], ['anderer Nutzer nicht', ok7],
    ['anderer Zugang nicht', ok8], ['Token ohne bestaetigt verbraucht', ok8b && ok8c], ['Hub unverändert ausgeführt', ok9]].map((x) => (x[1] ? '' : 'ROT ') + x[0]).join(' · '));
}
console.log('B  Kosten: Token nur aus der Preisansage');
for (const name of kostend) {
  const [preis, pa, pb] = PREIS[name];
  const z1 = zug(U1, 31), z2 = zug(U2, 41);
  AUS.length = 0;
  let r = await ruf(z1, name, { bestaetigt: true });
  const k1 = r.nicht_ausgefuehrt === true && !AUS.length && /Preisansage/.test(r.hinweis || '');
  const p = await ruf(z1, preis, pa);
  const k2 = p.bestaetigung_noetig === true && NA(p) && NA(p).name === name && /^dpb[a-z]{40}$/.test(NA(p).arguments.bestaetigung) && /Kontingent/.test(p.frage) && !/\*/.test(p.frage) && AUS.length === 1;
  r = await ruf(z1, name, { bestaetigt: true });
  const k3 = r.nicht_ausgefuehrt === true && AUS.length === 1;
  r = await ruf(z1, name, Object.assign(name === 'marktbericht_abrufen' ? { stufe: 3 } : {}, NA(p).arguments, name === 'marktbericht_abrufen' ? {} : { bestaetigt: 'ja' }));
  const k4 = r.nicht_ausgefuehrt === true && AUS.length === 1;
  const p2 = await ruf(z1, preis, pa);
  r = await ruf(z2, NA(p2).name, NA(p2).arguments);
  const k5 = r.nicht_ausgefuehrt === true && AUS.length === 2;
  const p3 = await ruf(z1, preis, pa);
  r = await ruf(z1, NA(p3).name, NA(p3).arguments);
  const k6 = r.ok === true && AUS.length === 4 && AUS[3].name === name;
  r = await ruf(z1, NA(p3).name, NA(p3).arguments);
  const k7 = r.nicht_ausgefuehrt === true && AUS.length === 4;
  const p4 = await ruf(z1, preis, pa); const p5 = await ruf(z1, preis, pb);
  r = await ruf(z1, NA(p4).name, NA(p4).arguments);
  const k8 = r.nicht_ausgefuehrt === true && r.grund === 'andere_preisansage' && AUS.length === 6;
  r = await ruf(z1, NA(p5).name, NA(p5).arguments);
  const k9 = r.ok === true && AUS.length === 7;
  const p6 = await ruf(z1, preis, pa); BE._altern(31 * 60 * 1000); z1.zustand.angebot.zeit -= 31 * 60 * 1000;
  r = await ruf(z1, NA(p6).name, NA(p6).arguments);
  const k10 = r.nicht_ausgefuehrt === true && AUS.length === 8;
  const K = { userId: U1, role: 'user', quelle: 'hub', dokumenteLesen: true, basis: BASIS, mitHub: false };
  KANAL._zustandLeeren();
  const hp = (await KANAL.fuehreAus(K, 'tools/call', { name: preis, arguments: pa })).structuredContent;
  const ha = await KANAL.fuehreAus(K, 'tools/call', JSON.parse(JSON.stringify(hp.naechster_aufruf)));
  const k11 = !ha.isError && AUS.length === 10 && AUS[9].name === name && AUS[9].kanal === 'hub';
  ok(k1 && k2 && k3 && k4 && k5 && k6 && k7 && k8 && k9 && k10 && k11, name + ': ' + [['ohne Preisansage nicht', k1], ['Preisansage stellt Token aus', k2], ['bestaetigt ohne Token nicht', k3],
    ['geänderte Argumente nicht', k4], ['anderer Nutzer nicht', k5], ['mit Token ausgeführt', k6], ['zweimal nicht', k7], ['neue Preisansage macht alten Token ungültig', k8],
    ['neuer Token gilt', k9], ['abgelaufen nicht', k10], ['Hub unverändert ausgeführt', k11]].map((x) => (x[1] ? '' : 'ROT ') + x[0]).join(' · '));
}
/* Lesen bleibt ohne Rückfrage */
AUS.length = 0;
let rl = await ruf(zug(U1, 11), 'objekte_liste', {});
ok(rl.ok === true && AUS.length === 1, 'lesendes Werkzeug läuft ohne Rückfrage');
rl = await ruf(zug(U1, 11), 'objekte_liste', { bestaetigung: 'dpbxyz' });
ok(rl.nicht_ausgefuehrt === true && Array.isArray(rl.ungueltige_argumente), 'lesendes Werkzeug: bestaetigung ist kein Parameter (Schema)');
W._setzeAusfuehrer(null);

/* ── C · echte Vorschau ohne Schreiben ── */
console.log('C  echte Vorschau schreibt nichts, nach dem Ja genau die Felder der Vorschau');
const OBJ = { str: 'Prüferweg', hnr: '5', plz: '32052', ort: 'Herford', objart: 'MFH', wfl: '420', kp: '480000', d1: '384000', d1z: '3,8', d1t: '2', _deal_won: true };
let version = 3;
POOL._q = async (sql, p) => {
  if (/FROM objects WHERE id = \$1 AND user_id = \$2/i.test(sql) && /SELECT/i.test(sql)) return p[1] === U1 && p[0] === ID1 ? { rowCount: 1, rows: [{ id: ID1, data: OBJ, version: version, seq_no: 1 }] } : { rowCount: 0, rows: [] };
  if (/FROM objects WHERE user_id = \$1 AND id = \$2/i.test(sql)) return p[0] === U1 && p[1] === ID1 ? { rowCount: 1, rows: [{ id: ID1, data: OBJ, updated_at: new Date() }] } : { rowCount: 0, rows: [] };
  if (/^\s*UPDATE objects/i.test(sql)) { version++; return { rowCount: 1, rows: [{ version: version }] }; }
  if (/COUNT\(\*\)/i.test(sql)) return { rowCount: 1, rows: [{ cnt: '1' }] };
  if (/AS n\s/i.test(sql)) return { rowCount: 1, rows: [{ n: 4 }] };
  if (/^\s*INSERT INTO objects/i.test(sql)) return { rowCount: 1, rows: [{ id: 'cccccccc-1111-4111-8111-111111111111', seq_no: 9, data: {}, created_at: new Date(), updated_at: new Date(), version: 1 }] };
  if (/FROM user_settings/i.test(sql)) return { rowCount: 1, rows: [{ wert: { d1z: 3.2 } }] };
  return { rowCount: 0, rows: [] };
};
const zc = { user_id: U1, zugang_id: 61, zustand: {} };
require(B('services/subscriptionService.js')).getEffectivePlan = async () => ({ plan_id: 'pro', max_objects: 25, plan_features: ALLE });
for (const [name, args] of [['finanzierung_aendern', { id: ID1, aenderungen: { zins_pct: 4.1 } }], ['objekt_status_aendern', { id: ID1, status: 'verloren' }],
  ['vorgaben_setzen', { felder: { d1z: 3.9, ek_quote: 20 } }], ['felder_aendern', { id: ID1, felder: { wfl: '430' } }]]) {
  POOL.log.length = 0;
  const r = await ruf(zc, name, Object.assign({ bestaetigt: true }, args));
  const vorher = schreibt().length;
  const zeigt = name === 'vorgaben_setzen' ? r.vorschau && r.vorschau.ergebnis && r.vorschau.ergebnis.wuerde_setzen.some((x) => x.feld === 'd1z' && x.alt === 3.2 && x.neu === 3.9)
    : r.vorschau && r.vorschau.ergebnis && r.vorschau.ergebnis.rueckfrage === true;
  const e = await ruf(zc, NA(r).name, NA(r).arguments);
  ok(r.bestaetigung_noetig && vorher === 0 && zeigt && e.ok === true && schreibt().length >= 1, name + ': Vorschau ohne Schreibzugriff (alt und neu gezeigt), nach dem Ja geschrieben');
}
/* objekt_anlegen ohne Freitext: Vorschau = wuerde_anlegen, angelegt wird genau das */
POOL.log.length = 0;
const oa = await ruf(zc, 'objekt_anlegen', { felder: { str: 'Neuweg', hnr: '1', plz: '32052', ort: 'Herford', objart: 'ETW', wfl: '68' } });
const oaV = schreibt().length;
ok(oa.bestaetigung_noetig && oaV === 0 && oa.vorschau.ergebnis && oa.vorschau.ergebnis.wuerde_anlegen && oa.vorschau.ergebnis.wuerde_anlegen.str === 'Neuweg',
  'objekt_anlegen: Vorschau zeigt wuerde_anlegen, kein INSERT');
const oaE = await ruf(zc, NA(oa).name, NA(oa).arguments);
const ins = schreibt().filter((x) => /INSERT INTO objects/i.test(x.sql));
ok(oaE.ok === true && ins.length === 1 && JSON.stringify(ins[0].p).indexOf('Neuweg') > 0, 'objekt_anlegen: nach dem Ja genau ein Objekt mit den Feldern der Vorschau');
POOL._q = async () => ({ rows: [], rowCount: 0 });

/* ── D · Schema ── */
console.log('D  Schema-Prüfung am Server');
const S1 = { type: 'object', properties: { a: { type: 'number', minimum: 0, maximum: 15 }, b: { type: 'integer', enum: [1, 2] }, c: { type: 'string' },
  d: { type: 'object', properties: { x: { type: ['number', 'string'] } }, additionalProperties: false }, e: { type: 'array', items: { type: 'string' }, maxItems: 2 } },
  required: ['c'], additionalProperties: false };
const fall = (args, erwartet, text) => { const f = SP.pruefen(S1, args); ok(erwartet ? f.length === 0 : f.length > 0, text + (f.length ? ' (' + f.join(' / ') + ')' : '')); };
fall({ c: 'x', a: 3.8, b: 2 }, true, 'gültig');
fall({ a: 3 }, false, 'Pflichtangabe fehlt');
fall({ c: 5 }, false, 'Typ falsch (Zahl statt Text)');
fall({ c: 'x', a: 'drei' }, false, 'Text statt Zahl');
fall({ c: 'x', a: '3,8' }, true, 'Zahl als Text mit Komma geduldet');
fall({ c: 'x', a: '1.000' }, true, 'Zahl als Text „1.000“ ist 1 (kein Tausenderpunkt), im Rahmen');
fall({ c: 'x', a: 16 }, false, 'über maximum');
fall({ c: 'x', a: -1 }, false, 'unter minimum');
fall({ c: 'x', b: 3 }, false, 'nicht im enum');
fall({ c: 'x', b: 1.5 }, false, 'keine ganze Zahl');
fall({ c: 'x', z: 1 }, false, 'unbekannter Parameter');
fall({ c: 'x', d: { y: 1 } }, false, 'unbekannter Parameter verschachtelt');
fall({ c: 'x', d: { x: 'frei' } }, true, 'Typliste number|string');
fall({ c: 'x', a: null }, true, 'null bei freiwilligem Parameter = nicht angegeben');
fall({ c: null }, false, 'null bei Pflichtangabe');
fall({ c: 'x', e: ['a', 'b', 'c'] }, false, 'maxItems');
fall({ c: 'x', e: ['a', 3] }, false, 'Typ in der Liste');
W._setzeAusfuehrer(async () => { AUS.push(1); return { ok: true }; });
AUS.length = 0;
for (const [name, args, text] of [['pdf_erstellen', { art: 'gibtsnicht' }, 'enum (pdf_erstellen art)'], ['objekt_status_aendern', { id: ID1 }, 'Pflichtangabe (status)'],
  ['schnellcheck', { kaufpreis: 'teuer', nettokaltmiete_monat: 900 }, 'Typ (kaufpreis)'], ['finanzierung_aendern', { id: ID1, darlehen: 3, aenderungen: {} }, 'enum Zahl (darlehen)'],
  ['finanzierung_aendern', { id: ID1, aenderungen: { gibtsnicht: 1 } }, 'unbekanntes Feld in aenderungen'], ['objekte_liste', { foo: 1 }, 'unbekannter Parameter']]) {
  const r = await W.aufrufen(zug(U1, 11), name, args, BASIS);
  ok(r.fehler === true && r.ergebnis.nicht_ausgefuehrt === true && r.ergebnis.ungueltige_argumente.length > 0 && /nichts ausgeführt/.test(r.ergebnis.hinweis), name + ': ' + text + ' → isError, nichts ausgeführt (' + r.ergebnis.ungueltige_argumente[0] + ')');
}
ok(AUS.length === 0, 'kein Werkzeug mit ungültigen Argumenten ausgeführt');
const sr = await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'pdf_erstellen', arguments: { art: 'gibtsnicht' } } }, zug(U1, 11), BASIS);
ok(sr.result.isError === true && /erlaubt/.test(sr.result.content[0].text), '/mcp: isError mit verständlicher Meldung');
const sk = await KANAL.fuehreAus({ userId: U1, role: 'user', quelle: 'hub', dokumenteLesen: false, basis: BASIS, mitHub: false }, 'tools/call', { name: 'objekt_status_aendern', arguments: { id: ID1, status: 'weg' } });
ok(sk.isError === true && sk.structuredContent.ungueltige_argumente && AUS.length === 0, 'Hub: isError, nichts ausgeführt');
const ok120 = await W.aufrufen(zug(U1, 11), 'schnellcheck', { kaufpreis: '480000', nettokaltmiete_monat: '3150' }, BASIS);
ok(!ok120.fehler && AUS.length === 1, 'Zahl als Text wird angenommen (Werkzeuge lesen sie selbst)');

/* ── E · /mcp mit Schwärzung ── */
console.log('E  /mcp mit Schwärzung „alles“');
process.env.MCP_SCHWAERZEN = 'alles';
AUS.length = 0;
W._setzeAusfuehrer(async (ctx, name, a, modus) => { if (modus === 'vorschau') return null; AUS.push({ name, a }); return { ok: true }; });
const ze = zug(U1, 71);
const r1 = await RPC.bearbeiten({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'objekt_anlegen', arguments: { beschreibung: 'ETW, Verwalter max.mustermann@beispiel.de, Telefon 0171 1234567' } } }, ze, BASIS);
const j1 = JSON.parse(r1.result.content[0].text);
const na = j1.naechster_aufruf;
ok(j1.bestaetigung_noetig && na && /\[E-Mail \d+\]/.test(na.arguments.beschreibung) && na.arguments.beschreibung.indexOf('max.mustermann') < 0 && /^dpb[a-z]{40}$/.test(na.arguments.bestaetigung),
  'Rückfrage: E-Mail als Platzhalter in naechster_aufruf, Token unverändert (' + na.arguments.beschreibung + ')');
const r2 = await RPC.bearbeiten({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: na }, ze, BASIS);
ok(!r2.result.isError && AUS.length === 1 && AUS[0].a.beschreibung.indexOf('max.mustermann@beispiel.de') > 0, 'Platzhalter zurückgeschickt: Rücktausch vor dem Hash, ausgeführt mit Klartext');
const r3 = await RPC.bearbeiten({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'objekt_anlegen', arguments: { beschreibung: 'ETW, Verwalter max.mustermann@beispiel.de, Telefon 0171 1234567' } } }, ze, BASIS);
const na3 = JSON.parse(r3.result.content[0].text).naechster_aufruf;
const klar = Object.assign({}, na3.arguments, { beschreibung: 'ETW, Verwalter max.mustermann@beispiel.de, Telefon 0171 1234567' });
await RPC.bearbeiten({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'objekt_anlegen', arguments: klar } }, ze, BASIS);
ok(AUS.length === 2, 'Klartext statt Platzhalter zurückgeschickt: derselbe Hash, ausgeführt');

/* ── E2 · v6040 so_sagen an jeder Rückfrage (alle Kanäle), Token nie im Satz ── */
console.log('E2 v6040 so_sagen an jeder Rückfrage');
{
  const fehl = [];
  for (const name of schreibend) {
    const [a1] = ARGS[name] || [{}];
    const r = await ruf(zug(U1, 91), name, a1);
    const tok = NA(r) && NA(r).arguments.bestaetigung;
    if (!(r.bestaetigung_noetig && typeof r.so_sagen === 'string' && r.so_sagen.length > 5 && !/[–;*]/.test(r.so_sagen) && tok && r.so_sagen.indexOf(tok) < 0)) fehl.push(name);
  }
  ok(!fehl.length, 'jede schreibende Rückfrage trägt so_sagen (sprechbar, ohne Token) (' + schreibend.length + ' Werkzeuge' + (fehl.length ? ', ROT: ' + fehl.join(', ') : '') + ')');
  W._setzeAusfuehrer(async (ctx, name, a, modus) => {
    if (modus === 'vorschau') return null;
    if (name !== 'marktbericht_preis') { AUS.push({ name, a }); return { ok: true }; }
    await ctx.merkeAngebot(a.id, 'Musterweg 3, 12345 Beispielstadt', 1, null);
    ctx.bestaetigung = 'Bestätigung: *Marktpreisindikation* für *Musterweg 3, 12345 Beispielstadt*. Das verbraucht 1 Abruf aus deinem Kontingent (noch 4 frei).\nSoll ich sie abrufen? Antworte *Ja* oder *Nein*.';
    return { ok: true, abrufbar: true, stufe: 1, name: 'Marktpreisindikation', gilt_fuer: 'Musterweg 3, 12345 Beispielstadt' };
  });
  const p = await ruf(zug(U1, 92), 'marktbericht_preis', { id: ID1, stufe: 1 });
  W._setzeAusfuehrer(async (ctx, name, a, modus) => { if (modus === 'vorschau') return null; AUS.push({ name, a }); return { ok: true }; });
  ok(p.bestaetigung_noetig && /Kontingent/.test(p.so_sagen || '') && !/Antworte|\*/.test(p.so_sagen || ''), 'Preisansage: so_sagen nennt das Kontingent, ohne „Antworte Ja oder Nein“ (' + (p.so_sagen || '') + ')');
}

/* ── E3 · v6360 · Vorhaben des Makler-Hubs: hub_vorhaben_bestaetigen immer durchs Tor, die Rückfrage ist das Vorhaben (eine Frage) ── */
console.log('E3 v6360 Vorhaben des Hubs');
{
  const MH = require(B('services/mcpHub.js')), MKL = require(B('services/mcp/makler.js'));
  ok(MH.torPflicht({ name: 'vorhaben_bestaetigen', annotations: {} }) && MH.torPflicht({ name: 'entwurf_senden', annotations: {} }) && !MH.torPflicht({ name: 'vorgang_anlegen', annotations: {} }),
    'vorhaben_bestaetigen und entwurf_senden immer durchs Tor, vorgang_anlegen nicht (legt nur ein Vorhaben an)');
  const sc0 = { vorhaben: { id: 'vh:a1b2c3d4e5f6', typ: 'makler', text: 'Vorgang anlegen.', gueltig_bis: new Date(Date.now() + 600000).toISOString() } };
  const e = MKL.bestaetigungErgaenzen({ sc: sc0, userId: U1, kanal: 'mcp:7', nameOhne: 'vorgang_anlegen', args: {}, B: BE, kann: ['vorhaben_bestaetigen'] });
  const t = e && e.sc.naechster_aufruf && e.sc.naechster_aufruf.arguments.bestaetigung;
  ok(e && e.sc.naechster_aufruf.name === 'hub_vorhaben_bestaetigen' && BE.einloesen({ userId: U1, kanal: 'mcp:7', name: 'hub_vorhaben_bestaetigen', args: { id: 'vh:a1b2c3d4e5f6', bestaetigt: true }, token: t }).ok === true,
    'Token am Vorhaben gilt genau für hub_vorhaben_bestaetigen {id} (bestaetigt zählt nicht zum Hash)');
  const e2 = MKL.bestaetigungErgaenzen({ sc: sc0, userId: U1, kanal: 'mcp:7', nameOhne: 'vorgang_anlegen', args: {}, B: BE, kann: [] });
  ok(e2 === null, 'ohne vorhaben_bestaetigen im Hub: kein Token');
}

/* ── F · Gegenproben ── */
console.log('F  Gegenproben');
{
  const echt = BE.einloesen;
  BE.einloesen = () => ({ ok: true, daten: null });
  AUS.length = 0;
  const g = await W.aufrufen(zug(U1, 81), 'objekt_status_aendern', { id: ID1, status: 'verloren', bestaetigt: true, bestaetigung: 'dpbgefaelscht' }, BASIS);
  ok(AUS.length === 1 && g.ergebnis.ok === true, 'Gegenprobe: ein Tor, das jeden Token annimmt, führt einen gefälschten Token aus (Abschnitt B würde ROT)');
  BE.einloesen = echt;
  AUS.length = 0;
  const g2 = await W.aufrufen(zug(U1, 81), 'objekt_status_aendern', { id: ID1, status: 'verloren', bestaetigt: true, bestaetigung: 'dpbgefaelscht' }, BASIS);
  ok(AUS.length === 0 && g2.ergebnis.bestaetigung_noetig === true && g2.ergebnis.grund === 'unbekannt_oder_abgelaufen', 'echtes Tor: gefälschter Token nicht ausgeführt');
  ok(BE.argsHash('x', { a: 1, b: 2 }) === BE.argsHash('x', { b: 2, a: 1, bestaetigt: true, bestaetigung: 't' }) && BE.argsHash('x', { a: 1 }) !== BE.argsHash('x', { a: 2 })
    && BE.argsHash('x', { a: 1 }) !== BE.argsHash('y', { a: 1 }) && BE.argsHash('x', { d: { a: 1, b: 2 } }) === BE.argsHash('x', { d: { b: 2, a: 1 } }),
    'Hash: Reihenfolge egal, bestaetigt/bestaetigung ausgenommen, Wert und Werkzeug zählen');
}
W._setzeAusfuehrer(null);

/* ── G · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    console.log('G  Staging, echte Datenbank (Testkonten werden abgeräumt)');
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-bestaetigung-pruefen.live.cjs'), 'utf8');
    const rr = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(rr.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(rr.stderr || rr.stdout).trim().slice(0, 400));
    for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
    if (!/^ENDE/m.test(String(rr.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(rr.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
