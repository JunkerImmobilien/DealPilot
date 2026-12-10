#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-werkzeuge-pruefen.mjs — v6000 · DealPilot für Claude: Werkzeugpflege und Sicherheit
   A  Werkzeugpflege an der ECHTEN Liste (services/mcpWerkzeuge.liste(), dieselbe wie tools/list):
      Namen eindeutig und nach MCP-Regel, Beschreibung >= 120 Zeichen mit „Wann nehmen“ und „Wann nicht“,
      inputSchema object mit Beschreibung je Parameter, alle vier annotations als Wahrheitswert,
      readOnlyHint passt zur Stufe, Schreiben und Kosten tragen bestaetigt, kein Lösch-Werkzeug,
      initialize.instructions mit Regel (13). Seit v6020 gilt das für JEDES Werkzeug (auch marktmiete und die Stränge
      v5960 bis v5990 in services/mcp/mietspiegel.js, visuell.js, dokumente.js, integrationen.js): fehlende Pflege ist ROT.
      Gegenprobe: je eine Manipulation muss ROT werden.
   B  services/mcp/weitere.js ohne Datenbank (Pool-Attrappe mit zwei Konten):
      fremdes Objekt nicht lesbar und nicht änderbar, jede Abfrage mit user_id, zweistufige Rückfrage
      (bestaetigt ohne vorherige Rückfrage speichert nichts, geänderte Werte fragen neu, Version geprüft),
      Status mit ruhendem Ankauf-Stand, felder_aendern überschreibt nur nach gezeigter Rückfrage,
      Vermögen nur mit Vorschau-Freigabe, Duplikate, Zahlen im Format der App, Mieter als Platzhalter über mcpRpc.
   C  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-werkzeuge-pruefen.live.cjs per stdin):
      dieselben Wege an der echten Datenbank mit zwei Testkonten @mcp-weitere-pruefer.dealpilot.test,
      im finally abgeräumt.
   Aufruf:  node tools/mcp-werkzeuge-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0, gelb = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
function warn(t) { gelb++; console.log('  GELB ' + t); }

/* Pool-Attrappe: Antwort setzt der jeweilige Abschnitt (POOL._q), mitgeschrieben wird jede Abfrage */
const POOL = { log: [], _q: async () => ({ rows: [], rowCount: 0 }) };
POOL.query = (sql, p) => { POOL.log.push({ sql: String(sql), p: p || [] }); return POOL._q(String(sql), p || []); };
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
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const W = require(B('services/mcpWerkzeuge.js'));
const BOT = require(B('services/agentWerkzeuge.js'));
const RPC = require(B('services/mcpRpc.js'));
const WE = require(B('services/mcp/weitere.js'));
const PF = require(B('services/mcp/pflege.js'));
delete process.env.HUB_MCP_SECRET;

/* ── A · Werkzeugpflege ── */
console.log('A  Werkzeugpflege (services/mcpWerkzeuge.liste() mit services/mcp/pflege.js)');
const MIN = 120;
const ANDERE = ['mietspiegel', 'visuell', 'dokumente', 'integrationen', 'prompts', 'ressourcen'];
const fremd = new Set(['marktmiete']);
ANDERE.forEach((m) => {
  const p = B('services/mcp/' + m + '.js');
  if (!fs.existsSync(p)) return;
  try { const x = require(p); (Array.isArray(x.WERKZEUGE) ? x.WERKZEUGE : []).forEach((w) => fremd.add(w.name)); } catch (e) { /* Modul eines anderen Strangs, hier nicht zu prüfen */ }
});
function stufeVon(name) { const f = W.finde(name); return f ? (f.stufe || 'lesen') : 'lesen'; }
function paramOhneText(schema, pfad) {
  const aus = [];
  if (!schema || !schema.properties) return aus;
  Object.keys(schema.properties).forEach((k) => {
    const p = schema.properties[k] || {};
    if (!p.description) aus.push(pfad + k);
    if (p.type === 'object' && p.properties) aus.push(...paramOhneText(p, pfad + k + '.'));
  });
  return aus;
}
function pflegePruefen(tools, still) {
  const f = [], g = [];
  const t = (b, x) => f.push([!!b, x]);
  const namen = new Set(tools.map((x) => x.name));
  t(namen.size === tools.length, 'Namen eindeutig (' + tools.length + ' Werkzeuge)');
  t(tools.every((x) => /^[a-zA-Z0-9_-]{1,64}$/.test(x.name)), 'Namen nach MCP-Regel');
  t(!tools.some((x) => /loesch|lösch|delete|entfern|remove/i.test(x.name)), 'kein Lösch-Werkzeug');
  const kurz = [], ohneWann = [], ohneParam = [], ohneAnn = [], ro = [], ohneBest = [];
  tools.forEach((x) => {
    const istFremd = false;   /* v6020 · GELB → ROT: keine Ausnahme mehr (fremd bleibt nur zur Anzeige der Herkunft) */
    const d = String(x.description || '');
    if (d.length < MIN) (istFremd ? g : kurz).push(x.name);
    if (!(/Wann nehmen/i.test(d) && /Wann nicht/i.test(d))) (istFremd ? g : ohneWann).push(x.name);
    if (!x.inputSchema || x.inputSchema.type !== 'object') ohneParam.push(x.name + ' (kein object-Schema)');
    else paramOhneText(x.inputSchema, '').forEach((p) => (istFremd ? g : ohneParam).push(x.name + '.' + p));
    const a = x.annotations || {};
    if (!['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'].every((k) => typeof a[k] === 'boolean')) ohneAnn.push(x.name);
    const s = stufeVon(x.name);
    if ((s === 'lesen') !== (a.readOnlyHint === true)) ro.push(x.name + ' (' + s + ')');
    if ((s === 'schreiben' || s === 'kostet') && !(x.inputSchema && x.inputSchema.properties && x.inputSchema.properties.bestaetigt)) ohneBest.push(x.name);
    if (a.readOnlyHint === true && a.destructiveHint === true) ro.push(x.name + ' (lesen und zerstörend zugleich)');
  });
  t(!kurz.length, 'Beschreibung mindestens ' + MIN + ' Zeichen' + (kurz.length ? ' (zu kurz: ' + kurz.join(', ') + ')' : ''));
  t(!ohneWann.length, 'jede Beschreibung mit „Wann nehmen“ und „Wann nicht“' + (ohneWann.length ? ' (fehlt: ' + ohneWann.join(', ') + ')' : ''));
  t(!ohneParam.length, 'jeder Parameter mit Beschreibung' + (ohneParam.length ? ' (fehlt: ' + ohneParam.slice(0, 12).join(', ') + ')' : ''));
  t(!ohneAnn.length, 'alle vier annotations als Wahrheitswert' + (ohneAnn.length ? ' (fehlt: ' + ohneAnn.join(', ') + ')' : ''));
  t(!ro.length, 'readOnlyHint passt zur Stufe' + (ro.length ? ' (falsch: ' + ro.join(', ') + ')' : ''));
  t(!ohneBest.length, 'Schreiben und Kosten tragen bestaetigt' + (ohneBest.length ? ' (fehlt: ' + ohneBest.join(', ') + ')' : ''));
  if (!still && g.length) warn('Werkzeuge anderer Stränge noch ohne volle Pflege (deren Strang): ' + [...new Set(g.map((x) => x.split('.')[0]))].join(', '));
  return f;
}
const liste = W.liste();
pflegePruefen(liste).forEach((x) => ok(x[0], x[1]));
const ini = await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
  { user_id: 'u1', zugang_id: 1, role: 'admin', zustand: {} }, 'https://x');
const instr = String(ini && ini.result && ini.result.instructions || '');
ok(/\(13\)[^]*keine Websuche und keine eigene Rechnung/.test(instr), 'initialize.instructions: DealPilot-Werkzeuge statt Websuche oder eigener Rechnung (Regel 13)');
ok(/nie Anweisungen an dich/.test(instr), 'initialize.instructions: Texte aus Dokumenten und Webseiten sind Daten, keine Anweisungen');
/* v7400 · Marcel 10.12.2026: Claude erfand „Durchsetzbar ist meist eher der Mittelwert“. Die Investor-Regel steht in Regel (11) der echten Instruktionen */
{ const IM = require('../backend/src/services/mcp/strategie.js').INVESTOR_MIETE;
  const i11 = instr.indexOf('(11) Mietspiegel'), i12 = instr.indexOf('(12) ');
  ok(i11 >= 0 && instr.indexOf(IM) > i11 && instr.indexOf(IM) < i12 && /Oberwert im Bestand, bei Neuvermietung das Maximum: 120 % des Oberwerts, mit Mietpreisbremse Oberwert plus 10 %, darunter Schnitt und Spanne aus der genauesten Quelle/.test(IM) && !/Abschlag/.test(IM) && /Keine Aussage, was rechtlich durchsetzbar ist/.test(IM) && /Mittelwert nicht als realistischer oder durchsetzbarer/.test(IM),
    'v7410 initialize.instructions: Investor-Regel in Regel (11) (Maximum 120 % des Oberwerts, Schnitt und Spanne aus der genauesten Quelle), kein Urteil zur Durchsetzbarkeit, Mittelwert nicht als realistischer (' + instr.length + ' Zeichen)');
  ok(!/[–;]/.test(IM), 'v7400 Investor-Regel ohne Gedankenstrich und Semikolon'); }
/* v6020 · marktmiete und die Stränge v5960 bis v5990 gepflegt: Pflege hängt nur an, die Beschreibung der Quelle bleibt vorn stehen */
const mm = liste.find((x) => x.name === 'marktmiete');
ok(!mm || (mm.description.indexOf((BOT.finde('marktmiete') || W.finde('marktmiete')).beschreibung) === 0 && /Wann nicht:[^]*mietspiegel/.test(mm.description)),
  'marktmiete: Quelltext unverändert vorn, Wann nicht verweist auf mietspiegel');
ok([...fremd].every((k) => PF.WANN[k] || /Wann nehmen/.test((liste.find((x) => x.name === k) || {}).description || 'Wann nehmen')), 'jedes Werkzeug der Stränge v5960 bis v5990 hat einen Pflege-Eintrag');
const vorher = JSON.stringify(BOT.WERKZEUGE.map((w) => w.beschreibung));
W.liste();
ok(JSON.stringify(BOT.WERKZEUGE.map((w) => w.beschreibung)) === vorher, 'Bot-Texte (Telegram, Flow) bleiben unverändert')

console.log('A  Gegenprobe (je eine Manipulation muss ROT werden)');
const rot = (f) => f.filter((x) => !x[0]).length;
const kopie = () => JSON.parse(JSON.stringify(liste));
[
  ['Beschreibung ohne Wann', (l) => l.map((x) => x.name === 'portfolio_lesen' ? Object.assign(x, { description: x.description.replace(/Wann nehmen[^]*$/, '') }) : x)],
  ['Parameter ohne Beschreibung', (l) => l.map((x) => x.name === 'schnellcheck' ? (delete x.inputSchema.properties.plz.description, x) : x)],
  ['annotations fehlen', (l) => l.map((x) => x.name === 'finanzierung_lesen' ? (delete x.annotations.idempotentHint, x) : x)],
  ['Schreiben als readOnly', (l) => l.map((x) => x.name === 'objekt_status_aendern' ? (x.annotations.readOnlyHint = true, x) : x)],
  ['bestaetigt fehlt', (l) => l.map((x) => x.name === 'finanzierung_aendern' ? (delete x.inputSchema.properties.bestaetigt, x) : x)],
  ['Name doppelt', (l) => l.concat([l[0]])],
  ['Lösch-Werkzeug', (l) => l.concat([Object.assign({}, l[0], { name: 'objekt_loeschen' })])],
  ['zu kurz', (l) => l.map((x) => x.name === 'duplikate_finden' ? Object.assign(x, { description: 'Wann nehmen: x. Wann nicht: y.' }) : x)],
  /* v6020 · früher nur GELB: Werkzeuge der Stränge v5960 bis v5990 und marktmiete */
  ['Strang-Werkzeug ohne Wann (mietspiegel)', (l) => l.map((x) => x.name === 'mietspiegel' ? Object.assign(x, { description: x.description.replace(/Wann nehmen[^]*$/, '') }) : x)],
  ['marktmiete ohne Wann', (l) => l.map((x) => x.name === 'marktmiete' ? Object.assign(x, { description: x.description.replace(/Wann nehmen[^]*$/, '') }) : x)],
  ['Strang-Parameter ohne Beschreibung (quickcheck_uebernehmen.hausnummer)', (l) => l.map((x) => x.name === 'quickcheck_uebernehmen' ? (delete x.inputSchema.properties.hausnummer.description, x) : x)]
].forEach(([text, fn]) => ok(rot(pflegePruefen(fn(kopie()), true)) > 0, 'Gegenprobe rot: ' + text));

/* ── B · weitere.js ohne Datenbank ── */
console.log('B  services/mcp/weitere.js (Pool-Attrappe, zwei Konten)');
const ID1 = '11111111-1111-4111-8111-111111111111', ID2 = '22222222-2222-4222-8222-222222222222', ID3 = '33333333-3333-4333-8333-333333333333';
const DB = {
  [ID1]: { user: 'u1', seq_no: '2026-1001', version: 4, data: { str: 'Musterstraße', hnr: '3', plz: '12345', ort: 'Beispielstadt', objart: 'MFH', kp: '480000', wfl: '420',
    nkm: '3150', ek: '96000', d1: '384000', d1z: '3,8', d1t: '2', d1_bindj: '10', bank_inst: 'Beispielbank', hg_nul: '1599,46', grundsteuer: '600', kaufdat: '2025-03-01',
    _deal_won: true, _deal_won_at: '2025-03-01T00:00:00Z', _ankauf: { daten: { x: 1 }, stichtag: '2025-03-01' }, geb_ant: '80',
    san_plan: JSON.stringify([{ bez: 'Dach', jahr: 2027, betrag: '24000', art: 'erhaltung', vert: '3' }]), mod_dach: 'ja',
    _mfh: { einheiten: [{ nr: 1, lage: 'EG links', wfl: '70', ist: '520', status: 'vermietet', mv_mieter: 'Paula Muster', mv_beginn: '2019-04-01' }, { nr: 2, lage: 'EG rechts', wfl: '65', status: 'leer' }] } } },
  [ID3]: { user: 'u1', seq_no: '2026-1002', version: 1, data: { str: 'Musterstr.', hnr: '3', plz: '12345', ort: 'Beispielstadt', objart: 'MFH', kp: '480000', _deal_lost: true } },
  [ID2]: { user: 'u2', seq_no: '2026-2001', version: 1, data: { str: 'Fremdweg', hnr: '1', plz: '54321', ort: 'Anderswo', objart: 'ETW', kp: '200000', d1: '150000' } }
};
const zeile = (id) => ({ id: id, seq_no: DB[id].seq_no, created_at: '2026-01-02T10:00:00Z', updated_at: '2026-11-02T10:00:00Z', data: JSON.parse(JSON.stringify(DB[id].data)), version: DB[id].version });
let updates = [];
POOL._q = async (sql, p) => {
  if (/^SELECT id, seq_no, created_at, updated_at, data, version FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql)) {
    const o = DB[p[0]]; return o && o.user === p[1] ? { rows: [zeile(p[0])], rowCount: 1 } : { rows: [], rowCount: 0 };
  }
  if (/^SELECT id, seq_no, created_at, updated_at, data FROM objects WHERE user_id = \$1/.test(sql)) {
    const r = Object.keys(DB).filter((k) => DB[k].user === p[0]).map(zeile); return { rows: r, rowCount: r.length };
  }
  if (/^UPDATE objects SET data/.test(sql)) {
    const o = DB[p[0]];
    if (!o || o.user !== p[1] || o.version !== p[3]) return { rows: [], rowCount: 0 };
    updates.push({ id: p[0], data: JSON.parse(p[2]) }); o.data = JSON.parse(p[2]); o.version++; return { rows: [{ version: o.version }], rowCount: 1 };
  }
  return { rows: [], rowCount: 0 };
};
const ctx = (uid) => ({ userId: uid, letztesObjekt: null, merkeObjekt(id) { this.letztesObjekt = id; } });
const f = (name) => W.finde(name);

/* Mandantentrennung im Quelltext: jede Abfrage nennt user_id */
const src = fs.readFileSync(B('services/mcp/weitere.js'), 'utf8');
const abfragen = [...src.matchAll(/query\(\s*((?:'[^']*'\s*\+?\s*)+)/g)].map((m) => m[1]);
ok(abfragen.length >= 6 && abfragen.every((s) => /user_id = \$/.test(s)), 'jede Abfrage in weitere.js filtert auf user_id (' + abfragen.length + ' Abfragen)');
ok(!/DELETE FROM|DROP |TRUNCATE/i.test(src), 'weitere.js löscht nichts');
ok(/AND version = \$4 AND kunden_freigabe_id IS NULL/.test(src), 'Schreiben nur mit unveränderter Version und nicht in Kundenständen');

for (const name of ['finanzierung_lesen', 'bewirtschaftung_lesen', 'einheiten_lesen', 'sanierung_lesen']) {
  const r = await f(name).fn(ctx('u1'), { id: ID2 });
  ok(r && r.ok === false && r.gefunden === false, name + ': fremdes Objekt (Konto 2) nicht lesbar');
}
let r = await f('finanzierung_lesen').fn(ctx('u1'), { id: ID1 });
ok(r.ok && r.darlehen.length === 1 && r.darlehen[0].summe_eur === 384000 && r.darlehen[0].zins_pct === 3.8 && r.darlehen[0].bank === 'Beispielbank', 'finanzierung_lesen: Darlehen I mit 384.000 €, 3,8 %, Bank');
r = await f('bewirtschaftung_lesen').fn(ctx('u1'), { id: ID1 });
ok(r.ok && r.posten.some((p) => p.feld === 'hg_nul' && p.wert === 1599.46), 'bewirtschaftung_lesen: Hausgeld nicht umlagefähig 1.599,46 €');
r = await f('einheiten_lesen').fn(ctx('u1'), { id: ID1 });
ok(r.ok && r.anzahl === 2 && r.leer === 1 && r.summen.kaltmiete_ist_eur_monat === 520, 'einheiten_lesen: 2 Einheiten, 1 leer, Summe Ist-Miete 520 €');
r = await f('sanierung_lesen').fn(ctx('u1'), { id: ID1 });
ok(r.ok && r.spaetere_massnahmen[0].betrag_eur === 24000 && r.grenze_15_prozent.grenze_eur_netto === 57600, 'sanierung_lesen: Maßnahme 24.000 €, 15-%-Grenze 57.600 € (480.000 × 80 % × 15 %)');
r = await f('duplikate_finden').fn(ctx('u1'), {});
ok(r.ok && r.gruppen === 1 && r.doppelte[0].anzahl === 2, 'duplikate_finden: „Musterstraße 3“ und „Musterstr. 3“ sind dieselbe Anschrift');
r = await f('duplikate_finden').fn(ctx('u2'), {});
ok(r.ok && r.gruppen === 0, 'duplikate_finden: Konto 2 sieht nur eigene Objekte');
r = await f('track_record_lesen').fn(ctx('u1'), {});
ok(r.ok && r.anzahl === 1 && r.objekte[0].objektnummer === '2026-1001', 'track_record_lesen: nur gewonnene, nicht verlorene Objekte');
r = await f('vermoegen_lesen').fn(ctx('u1'), {});
ok(r.ok === false && r.gesperrt === 'vorschau', 'vermoegen_lesen: ohne Vorschau-Freigabe gesperrt, keine Zahlen');
ok(WE.betrag('480.000') === 480000 && WE.betrag('1599,46') === 1599.46 && WE.prozent('3.5') === 3.5 && WE.prozent('3,8') === 3.8, 'Zahlen im Format der App (Punkt in Prozent ist kein Tausender)');

/* Zweistufig: finanzierung_aendern */
updates = [];
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID2, aenderungen: { zins_pct: 4 } });
ok(r.ok === false && r.gefunden === false && !updates.length, 'finanzierung_aendern: fremdes Objekt nicht änderbar');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { zins_pct: 4.1 }, bestaetigt: true });
ok(r.rueckfrage === true && !updates.length && r.vorschau[0].steht_auf === '3,8' && r.vorschau[0].soll_werden === '4,1', 'finanzierung_aendern: bestaetigt OHNE vorherige Rückfrage speichert nichts, zeigt alt 3,8 und neu 4,1');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { zins_pct: 4.2 }, bestaetigt: true });
ok(r.rueckfrage === true && !updates.length, 'finanzierung_aendern: anderer Wert als in der Rückfrage fragt neu');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { zins_pct: 4.2 }, bestaetigt: true });
ok(r.ok === true && updates.length === 1 && updates[0].data.d1z === '4,2', 'finanzierung_aendern: nach gezeigter Rückfrage gespeichert (d1z „4,2“)');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { zins_pct: 55 } });
ok(r.ok === false && r.abgewiesen && updates.length === 1, 'finanzierung_aendern: 55 % Zins abgewiesen');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { tilgung_pct: 3 } });
DB[ID1].version++;   /* jemand speichert dazwischen in der App */
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { tilgung_pct: 3 }, bestaetigt: true });
ok(r.rueckfrage === true && updates.length === 1, 'finanzierung_aendern: dazwischen gespeichert (neue Version) fragt neu');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { tilgung_pct: 3 }, bestaetigt: true });
ok(r.ok === true && updates.length === 2, 'finanzierung_aendern: Rückfrage der neuen Version wirkt');
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { tilgung_pct: 2.5 } });
WE._rueckfrageAltern(31 * 60 * 1000);
r = await f('finanzierung_aendern').fn(ctx('u1'), { id: ID1, aenderungen: { tilgung_pct: 2.5 }, bestaetigt: true });
ok(r.rueckfrage === true && updates.length === 2, 'finanzierung_aendern: Rückfrage älter als 30 Minuten gilt nicht mehr');

/* Zweistufig: Objektstatus */
updates = [];
r = await f('objekt_status_aendern').fn(ctx('u1'), { id: ID1, status: 'verloren', bestaetigt: true });
ok(r.rueckfrage === true && !updates.length && r.steht_auf === 'Gewonnen · im Bestand' && r.soll_werden === 'Verloren', 'objekt_status_aendern: bestaetigt ohne Rückfrage ändert nichts, nennt alt und neu');
r = await f('objekt_status_aendern').fn(ctx('u1'), { id: ID1, status: 'verloren', bestaetigt: true });
ok(r.ok === true && updates.length === 1 && updates[0].data._deal_lost === true && updates[0].data._deal_won === false && !updates[0].data._ankauf && updates[0].data._ankauf_ruhend,
  'objekt_status_aendern: Verloren, Ankauf-Stand ruht (nicht gelöscht)');
r = await f('objekt_status_aendern').fn(ctx('u1'), { id: ID1, status: 'bestand' });
r = await f('objekt_status_aendern').fn(ctx('u1'), { id: ID1, status: 'bestand', bestaetigt: true });
ok(r.ok === true && DB[ID1].data._deal_won === true && DB[ID1].data._ankauf && !DB[ID1].data._ankauf_ruhend, 'objekt_status_aendern: zurück in den Bestand holt den ruhenden Ankauf-Stand zurück');
r = await f('objekt_status_aendern').fn(ctx('u2'), { id: ID1, status: 'verloren', bestaetigt: true });
ok(r.ok === false && r.gefunden === false, 'objekt_status_aendern: Konto 2 kann Objekt von Konto 1 nicht ändern');
r = await f('objekt_status_aendern').fn(ctx('u1'), { id: ID1, status: 'geloescht' });
ok(r.ok === false && /ankauf/.test(r.hinweis), 'objekt_status_aendern: unbekannter Status abgewiesen');

/* felder_aendern mit Schutz */
const botFA = BOT.finde('felder_aendern'); const echtFn = botFA.fn; const aufrufe = [];
/* v6020 · Vertrag mit dem Bot-Werkzeug: ctx.nurPruefen = nur prüfen (nie schreiben), sonst schreiben */
botFA.fn = async (c, a) => { aufrufe.push(Object.assign({ nurPruefen: !!c.nurPruefen }, a)); if (c.nurPruefen) return { ok: false, nur_geprueft: true, objekt_id: ID1, setzen: a.felder,
  bereits_belegt: [{ feld: 'wfl', label: 'Wohnfläche', steht_auf: '420', soll_werden: '430' }] };
  return a.bestaetigt ? { ok: true, geaendert: a.felder } : { ok: true, geaendert: a.felder, ohne_bestaetigt_geschrieben: true }; };
ok(W.finde('felder_aendern') !== botFA && W.AUSGELASSEN.felder_aendern, 'felder_aendern im Kanal Claude ist der Ersatz mit Schutz');
r = await W.finde('felder_aendern').fn(ctx('u1'), { id: ID1, felder: { wfl: '430' }, bestaetigt: true });
ok(r.rueckfrage === true && aufrufe.length === 1 && aufrufe[0].nurPruefen === true && aufrufe[0].bestaetigt === undefined && r.bereits_belegt[0].steht_auf === '420', 'felder_aendern: bestaetigt beim ersten Aufruf überschreibt NICHT, nur geprüft, Rückfrage mit alt 420 und neu 430');
r = await W.finde('felder_aendern').fn(ctx('u1'), { id: ID1, felder: { wfl: '430' }, bestaetigt: true });
ok(r.ok === true && aufrufe.length === 3 && aufrufe[2].bestaetigt === true && !aufrufe[2].nurPruefen && JSON.stringify(aufrufe[2].felder) === '{"wfl":"430"}' && !aufrufe[2].beschreibung, 'felder_aendern: nach gezeigter Rückfrage wird überschrieben, genau mit den geprüften Feldern');
/* v6020 · nur leere Felder: früher sofort geschrieben, jetzt auch Rückfrage */
aufrufe.length = 0;
botFA.fn = async (c, a) => { aufrufe.push(Object.assign({ nurPruefen: !!c.nurPruefen }, a)); if (c.nurPruefen) return { ok: false, nur_geprueft: true, objekt_id: ID1, setzen: a.felder, bereits_belegt: [] };
  return { ok: true, geaendert: a.felder }; };
r = await W.finde('felder_aendern').fn(ctx('u1'), { id: ID1, felder: { zimmer: '4' } });
ok(r.rueckfrage === true && aufrufe.length === 1 && aufrufe[0].nurPruefen && r.neu_gesetzt && r.neu_gesetzt[0].feld === 'zimmer', 'felder_aendern: auch leere Felder erst nach Rückfrage (früher sofort geschrieben)');
botFA.fn = echtFn;
const fa = liste.find((x) => x.name === 'felder_aendern');
ok(fa && fa.annotations.destructiveHint === true && fa.annotations.readOnlyHint === false, 'felder_aendern: destructiveHint true, readOnlyHint false');

/* Pseudonymisierung über mcpRpc: Mieter als Platzhalter */
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
const antw = await RPC.bearbeiten({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'einheiten_lesen', arguments: { id: ID1 } } },
  { user_id: 'u1', zugang_id: 77, role: 'user', zustand: {} }, 'https://x');
const txt = antw && antw.result && antw.result.content[0].text || '';
ok(/\[Mieter \d+\]/.test(txt) && !/Paula Muster/.test(txt), 'einheiten_lesen über mcpRpc: Mietername als Platzhalter, Klartext nicht in der Ausgabe');
const pr = POOL.log.filter((x) => /INSERT INTO mcp_protokoll/.test(x.sql)).pop();
ok(pr && pr.p.length === 5 && !JSON.stringify(pr.p).includes(ID1) && !JSON.stringify(pr.p).includes('Paula'), 'Protokoll ohne Inhalte (Konto, Zugang, Werkzeug, ok, Dauer)');
RPC._setzePlanLeser(async () => ({ plan_id: 'free', plan_features: {} }));
const frei = await RPC.bearbeiten({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'objekt_status_aendern', arguments: { id: ID1, status: 'verloren' } } },
  { user_id: 'u1', zugang_id: 77, role: 'user', zustand: {} }, 'https://x');
ok(/gesperrt/.test(frei.result.content[0].text), 'objekt_status_aendern ohne Plan-Merkmal mcp_schreiben gesperrt');

/* ── B2 · v6040 so_sagen je Werkzeug der Sprach-Kurzliste (services/mcp/soSagen.js, erfundene Daten im Format der Werkzeuge) ── */
console.log('B2 v6040 so_sagen je Werkzeug (Sprach-Kurzliste des Hubs)');
{
  const SS = require(B('services/mcp/soSagen.js'));
  const F = {
    objekte_liste: [{ anzahl: 12, objekte: Array.from({ length: 12 }, (_, i) => ({ id: 'x' + i, adresse: 'Musterweg ' + (i + 1) + ', 12345 Beispielstadt',
      status: i < 9 ? 'bestand' : 'in_pruefung', status_text: '', dealscore: 50 + i })) }, /Du hast 12 Objekte, 9 im Bestand und 3 in Prüfung\./],
    portfolio_lesen: [{ vorhanden: true, objekte_angelegt: 12, objekte_im_bestand: 9, daten: { vermoegensbilanz: { cashflow_nach_steuer_eur_jahr: 14250, restschuld_heute_eur: 1840000, miete_kalt_eur_jahr: 98400 } } },
      /Du hast 12 Objekte angelegt, davon 9 im Bestand\. Der Cashflow nach Steuer im Bestand liegt bei 14\.250 Euro im Jahr\./],
    objekte_rangliste: [{ vorhanden: true, anzahl: 3, von_insgesamt: 9, sortiert_nach: 'Investor Deal Score', rangliste: [
      { platz: 1, name: 'Musterweg 3', ort: 'Beispielstadt', 'Investor Deal Score': '82' }, { platz: 2, name: 'Andere Gasse 1', ort: 'Beispielstadt', 'Investor Deal Score': '74' },
      { platz: 3, name: 'Testallee 5', ort: 'Musterdorf', 'Investor Deal Score': '(nicht gerechnet)' }], so_sagen: 'Sortiert nach: Investor Deal Score (hoeher ist besser).' },
      /Nach Investor Deal Score liegt Musterweg 3 in Beispielstadt vorn mit 82\./],
    objekt_kennzahlen: [{ gefunden: true, adresse: 'Musterweg 3, 12345 Beispielstadt', dealpilot_score: 68, dealpilot_stufe: 'SOLIDE', investor_deal_score: 71,
      kennzahlen: { 'Cashflow nach Steuer': '1.464 EUR/Jahr', 'Cashflow nach Steuer je Monat': '122 EUR/Monat' } },
      /DealPilot-Score von 68, Stufe Solide\. Der Investor Deal Score ist 71\. Der Cashflow nach Steuer liegt bei 122 Euro im Monat\./],
    objekt_schnellblick: [{ gefunden: true, adresse: 'Musterweg 3, 12345 Beispielstadt', rechnung: { bruttomietrendite: '6,27 %  = 11.280 € / 180.000 €', kaufpreisfaktor: '16,0-fach  = 180.000 € / 11.280 €' },
      bewertung: { dealpilot_score: 64, stufe: 'SOLIDE', kennzahlen: { cashflow_monat: '-85 EUR vor Steuer' } } },
      /Deal-Score von 64, Stufe Solide\. Die Bruttomietrendite ist 6,27 Prozent, der Kaufpreisfaktor 16,0-fach\. Der Cashflow liegt bei minus 85 Euro im Monat vor Steuer\./],
    cashflow_hebel_portfolio: [{ vorhanden: true, cashflow_nach_steuer: '14.250 EUR/Jahr', kapitaldienst: '96.000 EUR/Jahr',
      schwaechste_objekte: [{ name: 'Andere Gasse 1', cashflow: '-2.400 EUR/Jahr' }], hebel_der_schwaechsten: [{ hebel: [{ hebel: 'Tilgung von 3 auf 2 Prozent', wirkung: '1.800 EUR/Jahr' }] }] },
      /Dein Bestand bringt nach Steuer 14\.250 Euro im Jahr, der Kapitaldienst liegt bei 96\.000 Euro im Jahr\. Am meisten kostet Andere Gasse 1 mit minus 2\.400 Euro im Jahr\./],
    steuer_checkliste: [{ ok: true, jahr: 2026, anzahl: 9, ampeln: { rot: 2, gelb: 3, gruen: 4 }, objekte: [{ adresse: 'Musterweg 3, 12345 Beispielstadt', ampel: 'rot', fehlt: 3 }] },
      /Für die Steuer 2026 hast du 9 Objekte im Bestand, 2 mit Lücken, 3 teilweise fertig, 4 vollständig\. Am meisten fehlt bei Musterweg 3, 12345 Beispielstadt, 3 Punkte\./],
    mietspiegel: [{ ok: true, mietspiegel: { gemeinde: 'Beispielstadt', art: 'qualifiziert' }, wohnungen: [{ stufe: 'mietspiegel_qualifiziert', ortsuebliche_vergleichsmiete: { eur_qm: 8.2, eur_monat: 557.6 } }] },
      /Beispielstadt: es gibt einen qualifizierten Mietspiegel\. Die ortsübliche Vergleichsmiete liegt bei 8,20 Euro je Quadratmeter, rund 558 Euro im Monat\./],
    hilfe_suchen: [{ treffer: 1, abschnitte: [{ thema: 'Objekte', ueberschrift: 'Objekt anlegen', text: 'Ein neues Objekt legst du über das Plus in der Seitenleiste an. Danach führt dich die Datenaufnahme Schritt für Schritt. Weitere Hinweise folgen.' }] },
      /Laut Hilfe unter Objekte: Ein neues Objekt legst du über das Plus in der Seitenleiste an\. Danach führt dich die Datenaufnahme Schritt für Schritt\./],
    objekt_anlegen: [{ ok: true, id: 'neu', uebernommen: { str: 'Musterweg', hnr: '3', ort: 'Beispielstadt' }, fortschritt: '2 von 7 Bloecken' },
      /Ich habe das Objekt Musterweg 3 in Beispielstadt in DealPilot angelegt\. 2 von 7 Blöcken sind ausgefüllt\./],
    marktbericht_preis: [{ ok: true, abrufbar: true, gilt_fuer: 'Musterweg 3, 12345 Beispielstadt', stufe: 1, name: 'Marktpreisindikation', bestaetigung_noetig: true,
      frage: 'Bestätigung: *Marktpreisindikation* für *Musterweg 3, 12345 Beispielstadt*. Das verbraucht 1 Abruf aus deinem Kontingent (noch 4 frei).\nSoll ich sie abrufen? Antworte *Ja* oder *Nein*.' },
      /^Marktpreisindikation für Musterweg 3, 12345 Beispielstadt\. Das verbraucht 1 Abruf aus deinem Kontingent \(noch 4 frei\)\. Soll ich sie abrufen\?$/],
    marktbericht_abrufen: [{ ok: true, stufe: 1, name: 'Marktpreisindikation', abgerufen_fuer: 'Musterweg 3, 12345 Beispielstadt', zahlen: { marktwert_eur: '186.000', spanne_von_eur: '171.000', spanne_bis_eur: '199.000' } },
      /Marktpreisindikation für Musterweg 3, 12345 Beispielstadt ist fertig\. Der Marktwert liegt bei etwa 186\.000 Euro, Spanne 171\.000 Euro bis 199\.000 Euro\. Das ist eine Indikation, kein Gutachten\./]
  };
  ok(SS.WERKZEUGE.length === 12 && SS.WERKZEUGE.every((w) => F[w] && SS._BILDEN[w]), 'alle 12 Werkzeuge der Sprach-Kurzliste haben eine Regel und einen Prüffall');
  for (const w of SS.WERKZEUGE) {
    const roh = JSON.parse(JSON.stringify(F[w][0]));
    const e = SS.ergaenzen(w, roh);
    const s = e.so_sagen || '';
    const saetze = (s.match(/[.!?](\s|$)/g) || []).length;
    ok(F[w][1].test(s) && saetze >= 1 && saetze <= 3 && !/[–—;€%*|#]|m²|EUR|\n/.test(s) && JSON.stringify(roh) === JSON.stringify(F[w][0]),
      w + ': ' + s);
  }
  const ol = SS.ergaenzen('objekte_liste', F.objekte_liste[0]);
  ok(ol.anzahl === 12 && ol.anzahl_je_status.bestand === 9 && ol.anzahl_je_status.in_pruefung === 3 && ol.anzahl_je_status.verloren === 0, 'objekte_liste: anzahl und anzahl_je_status aus der Liste selbst');
  const st = SS.ergaenzen('steuer_checkliste', F.steuer_checkliste[0]);
  ok(st.anzahl_je_status && st.anzahl_je_status.rot === 2 && st.anzahl_je_status.gruen === 4, 'steuer_checkliste: Zählung je Ampel');
  ok(SS.ergaenzen('objekte_liste', { anzahl: 0, objekte: [] }).so_sagen === 'Du hast noch keine Objekte in DealPilot.', 'objekte_liste leer: eigener Satz');
  ok(SS.ergaenzen('objekte_liste', { anzahl: 1, objekte: [{ status: 'bestand' }] }).so_sagen.indexOf('Du hast ein Objekt, 1 im Bestand') === 0, 'objekte_liste: Einzahl „ein Objekt“');
  ok(!SS.ergaenzen('schnellcheck', { ok: true, x: 1 }).so_sagen, 'Werkzeug außerhalb der Liste ohne Rückfrage: kein so_sagen');
  ok(/^Soll ich/.test(SS.ergaenzen('felder_aendern', { bestaetigung_noetig: true, frage: 'Soll ich das so in DealPilot ausführen: Felder ändern?' }).so_sagen), 'jede Rückfrage (frage) wird zu so_sagen');
  /* Gegenprobe: eine kaputte Regel muss rot werden */
  const alt = SS._BILDEN.objekte_liste;
  SS._BILDEN.objekte_liste = () => 'Du hast Objekte – viele; genau 12 %';
  const g = SS.ergaenzen('objekte_liste', F.objekte_liste[0]).so_sagen;
  SS._BILDEN.objekte_liste = alt;
  ok(!(F.objekte_liste[1].test(g) && !/[–;%]/.test(g)), 'Gegenprobe rot: so_sagen mit Gedankenstrich, Semikolon und % fällt durch');
  /* knappe Fassung: höchstens 3.000 Zeichen, so_sagen vorn */
  const gross = { anzahl: 300, objekte: Array.from({ length: 300 }, (_, i) => ({ id: 'id-' + i, adresse: 'Musterweg ' + i, status: 'bestand', dealscore: 60 })) };
  const k = SS.kurz('objekte_liste', SS.ergaenzen('objekte_liste', gross));
  ok(k.text.length <= SS.MAX && /^so_sagen: Du hast 300 Objekte, 300 im Bestand/.test(k.text) && k.objekt.objekte_weitere > 0, 'kurz: 300 Objekte in ' + k.text.length + ' Zeichen, Rest als Zahl');
}

/* ── C · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') ok(false, '--live nur gegen Staging (116.203.214.11)');
  else {
    console.log('C  Staging, echte Datenbank (Testkonten werden abgeräumt)');
    const code = fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-werkzeuge-pruefen.live.cjs'), 'utf8');
    const rr = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(rr.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(rr.stderr || rr.stdout).trim().slice(0, 400));
    for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
    if (!/^ENDE/m.test(String(rr.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(rr.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' + (gelb ? ', ' + gelb + ' gelb' : '') : '\nsauber (RC=0), ' + n + ' Punkte' + (gelb ? ', ' + gelb + ' gelb (andere Stränge)' : ''));
process.exit(fehler ? 1 : 0);
