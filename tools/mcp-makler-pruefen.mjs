#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-makler-pruefen.mjs — v6360 · Makler-Werkzeuge des Hubs im Connector (services/mcp/makler.js, ui/makler.html)

   Ohne Datenbank, an den ECHTEN Dateien (mcpRpc.js, mcpHub.js, mcpSchwaerzen.js, mcp/bestaetigung.js, mcp/makler.js), gegen einen
   NACHGEBAUTEN Makler-Hub 0.46.0 auf 127.0.0.1 (HMAC wie der echte Vertrag, Vorhaben wie server/vorhaben.js: eines offen, 30 Minuten,
   nur mit bestaetigt:true). Der echte Hub, Dropbox Sign und echte Mails werden nie gerufen. Alle Namen und Adressen erfunden.
     A  Liste: mit Linie Makler alle Makler-Werkzeuge, Ansichten über _meta.ui, vorhaben_bestaetigen destruktiv mit Token-Feld.
        OHNE Linie (v6360b, Unterschrift für alle Linien): genau unterschrift_anfordern, unterschrift_status, vorhaben_bestaetigen,
        die übrigen 11 fehlen
     B  Aufruf ohne Linie: die 11 abgewiesen (Hub nicht gerufen), Unterschrift mit Vorhaben, Token und Matrix-Ansicht geht
     C  Vorhaben: der erste Aufruf führt nichts aus, EINE Rückfrage (Token direkt am Vorhaben), ohne Token nichts, Token einmal,
        andere id nichts, Rückfrage zeigt den Text des Vorhabens
     D  unterschrift_anfordern mit 4 Dokumenten: alle 4 kommen beim Hub an (vorbereiten und ausführen), Unterzeichner im Klartext
     E  Ansichten: Vorgangsliste, Vorgang (Dokumente mit Unterschrift-Stand, Interessenten nach Spalte), Unterschrift-Matrix,
        „vollständig“ nur, wenn alle unterschrieben haben (auch gegen ein falsches vollstaendig des Hubs)
     F  Schwärzung: keine Klarnamen, Mailadressen, Telefonnummern in Text, structuredContent und Rückfragen, Rücktausch beim Schreiben
     G  dokumente_entwerfen → Entwurf mit Token für hub_entwurf_senden, ohne Token nichts gesendet
     H  Ansicht statisch: keine externen Quellen, eine innerHTML-Stelle, Kundentext ohne – und ;
     I  Ansicht im echten Chrome (eigenes Profil, Host nachgebaut, CDP): drei Darstellungen, Klicks, keine waagrechte Rolle bei 390 px,
        Aktion geht nur als Nachricht in den Chat. Bilder nach Dateien/MCP/v6360/
     L  --live NUR Staging: im Container echte Konten mit und ohne Linie makler, nachgebauter Hub im Prozess (tools/mcp-makler-pruefen.live.cjs)
   Aufruf:  node tools/mcp-makler-pruefen.mjs [--ohne-browser] [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

const POOL = { query: async () => { throw new Error('keine Datenbank'); } };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === './pool') return POOL;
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
const RPC = require(B('services/mcpRpc.js'));
const MK = require(B('services/mcp/makler.js'));
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
/* Linien je Konto (statt zusatzService/Datenbank) */
const LINIEN = { 'u-mk': ['makler', 'investor'], 'u-ohne': ['investor'], 'u-privat': ['privat'] };
MK._setzeDeps({ zusatz: { flowLinienHerkunft: async (uid) => ({ linien: LINIEN[uid] || [] }) } });

/* ── Nachgebauter Hub 0.46.0 ──────────────────────────────────────────── */
const KLAR = ['Paula Muster', 'paula.muster@example.test', '0521 1234567', 'Erik Beispiel', 'erik@beispiel.example', 'Müllerhans', 'mh@kunde.example',
  'Greta Probe', 'greta@probe.example', 'Notar Neu', 'nn@notar.example'];
const iso = (h) => new Date(Date.now() - h * 3600000).toISOString();
function neuerBestand() {
  return {
    cases: [
      { id: 'case_1', nr: 3, titel: 'EFH Musterstadt', eigentuemer: 'Paula Muster', email: 'paula.muster@example.test', telefon: '0521 1234567', objekt: 'Lindenallee 5, Musterstadt',
        objektart: 'EFH', status: 'aktiv', schritt: '2.4', schritt_titel: 'Exposé freigeben', liveAt: true },
      { id: 'case_2', nr: 2, titel: 'ETW Beispielort', eigentuemer: 'Erik Beispiel', email: 'erik@beispiel.example', telefon: '', objekt: 'Beispielort', objektart: 'ETW',
        status: 'abgeschlossen', schritt: '9.1', schritt_titel: 'Abgeschlossen', liveAt: true }
    ],
    leads: [
      { id: 'lead_11', caseId: 'case_1', name: 'Müllerhans', email: 'mh@kunde.example', telefon: '', spalte: 'angefragt', spalte_name: 'Angefragt', notizen: [{ at: iso(5), text: 'Rückruf am Montag' }] },
      { id: 'lead_12', caseId: 'case_1', name: 'Greta Probe', email: 'greta@probe.example', telefon: '0171 2345678', spalte: 'besichtigt', spalte_name: 'Besichtigt', notizen: [] },
      { id: 'lead_13', caseId: 'case_1', name: 'Notar Neu', email: 'nn@notar.example', telefon: '', spalte: 'besichtigt', spalte_name: 'Besichtigt', notizen: [] }
    ],
    docs: [
      { id: 'doc_1', caseId: 'case_1', name: 'Maklervertrag.pdf', ordner: 'Vertrag', unterschrieben: true, at: iso(200) },
      { id: 'doc_2', caseId: 'case_1', name: 'Widerrufsbelehrung.pdf', ordner: 'Vertrag', unterschrieben: false, at: iso(199) },
      { id: 'doc_3', caseId: 'case_1', name: 'Energieausweis.pdf', ordner: 'Objekt', unterschrieben: false, at: iso(150) },
      { id: 'doc_4', caseId: 'case_1', name: 'Grundriss.pdf', ordner: 'Objekt', unterschrieben: false, at: iso(149) },
      { id: 'doc_5', caseId: 'case_1', name: 'Exposé.pdf', ordner: 'Exposé', unterschrieben: false, at: iso(20) }
    ],
    anfragen: [], entwuerfe: {}, offen: null, notizen: []
  };
}
let DB = neuerBestand();
const HUBLOG = [], AUSGEFUEHRT = [], GESENDET = [];
const ro = (name, props) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: props || {} }, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } });
const wr = (name, props, sendet) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: props || {} }, annotations: { readOnlyHint: false, destructiveHint: !!sendet, openWorldHint: !!sendet } });
const V2 = { type: 'string' };
const ALLGEMEIN = [ro('termine'), ro('aufgaben'), wr('entwurf_senden', { id: { type: 'string' }, bestaetigt: { type: 'boolean' } }, true)];
const MAKLER = [ro('vorgaenge', { suche: { type: 'string' }, nur_aktiv: { type: 'boolean' } }), ro('vorgang', { vorgang: V2 }), ro('interessenten', { vorgang: V2, spalte: V2, suche: V2 }),
  ro('bewertungen', { vorgang: V2 }), wr('notiz_speichern', { vorgang: V2, interessent: V2, text: V2 }),
  wr('vorgang_anlegen', { vorname: V2, nachname: V2, email: V2, telefon: V2, strasse: V2, ort: V2 }), wr('interessent_erfassen', { vorgang: V2, name: V2, email: V2, telefon: V2 }),
  wr('interessent_verschieben', { interessent: V2, spalte: V2 }), wr('vorgang_aktion', { vorgang: V2, aktion: V2, daten: { type: 'object' } }),
  wr('bewertung_anstossen', { vorgang: V2, art: { type: 'string', enum: ['rechnen', 'marktbericht'] }, stufe: { type: 'integer' } }),
  wr('dokumente_entwerfen', { vorgang: V2, dokumente: { type: 'array', items: { type: 'string' } }, an: V2, betreff: V2, text: V2 })];
/* Hub 0.46.0: diese drei listet der Hub immer (assistent.js Z. 616 bis 618), unabhängig von der Linie */
const IMMER = [wr('unterschrift_anfordern', { dokumente: { type: 'array', items: { type: 'string' } }, unterzeichner: { type: 'array' }, titel: V2, nachricht: V2, vorgang: V2 }),
  ro('unterschrift_status', { id: V2, vorgang: V2 }), wr('vorhaben_bestaetigen', { id: V2, bestaetigt: { type: 'boolean' } }, true)];
const HUB_LISTE = () => ({ 'u-mk': ALLGEMEIN.concat(MAKLER, IMMER), 'u-ohne': ALLGEMEIN.concat(IMMER), 'u-privat': ALLGEMEIN.concat(MAKLER, IMMER) });
function hubAntwort(text, sc, isError) { return { content: [{ type: 'text', text: String(text) }], structuredContent: sc, isError: !!isError }; }
const vorgangZu = (v) => { const w = String(v || '').toLowerCase(); return DB.cases.find((c) => c.id === w || String(c.nr) === w.replace(/^nr\.?\s*/, '') || c.eigentuemer.toLowerCase().includes(w)); };
const kurz = (c) => ({ id: c.id, nr: c.nr, titel: c.titel, eigentuemer: c.eigentuemer, email: c.email, telefon: c.telefon, objekt: c.objekt, objektart: c.objektart, status: c.status,
  schritt: c.schritt, schritt_titel: c.schritt_titel, interessenten: DB.leads.filter((l) => l.caseId === c.id).length });
const leadK = (l) => ({ id: l.id, name: l.name, email: l.email, telefon: l.telefon, spalte: l.spalte, spalte_name: l.spalte_name, vorgang: l.caseId, notizen: l.notizen });
const anfrageOut = (q) => ({ id: q.id, titel: q.titel, status: q.status, vollstaendig: q.status === 'unterschrieben', test: true, vorgang: q.caseId, at: q.at,
  dokumente: q.dokumente, unterzeichner: q.unterzeichner, grund: null });
function vorhaben(typ, args, text) {
  const id = 'vh:' + crypto.randomBytes(6).toString('hex');
  DB.offen = { id, typ, args, text, bis: Date.now() + 30 * 60000 };
  return hubAntwort(text + '\n\nSoll ich das so machen? (ja oder nein)', { vorhaben: { id, typ, text, gueltig_bis: new Date(DB.offen.bis).toISOString(), bestaetigen_mit: 'vorhaben_bestaetigen' } });
}
function hubFuehren(u, name, a) {
  a = a || {};
  HUBLOG.push({ u, werkzeug: name, args: JSON.parse(JSON.stringify(a)) });
  if (name === 'vorgaenge') {
    const l = DB.cases.filter((c) => (a.nur_aktiv === false || c.status === 'aktiv') && (!a.suche || (c.titel + c.eigentuemer).toLowerCase().includes(String(a.suche).toLowerCase())));
    return hubAntwort(l.map((c) => 'Nr. ' + c.nr + ' ' + c.titel + ', ' + c.eigentuemer + ', Schritt ' + c.schritt + ' ' + c.schritt_titel).join('\n') || 'Keine passenden Vorgänge.', { vorgaenge: l.map(kurz) });
  }
  if (name === 'vorgang') {
    const c = vorgangZu(a.vorgang); if (!c) return hubAntwort('Ich finde keinen Vorgang zu „' + a.vorgang + '“.', undefined, true);
    const leads = DB.leads.filter((l) => l.caseId === c.id);
    return hubAntwort('Nr. ' + c.nr + ' ' + c.titel + ', Eigentümer ' + c.eigentuemer + ' (' + c.email + ').\nSchritt ' + c.schritt + '.', { vorgang: Object.assign(kurz(c), { text: 'Exposé liegt zur Freigabe bereit. Rückfragen an ' + c.eigentuemer + '.',
      aktionen: [{ id: 'expose_freigeben', name: 'Exposé freigeben', haupt: true, felder: [] }, { id: 'expose_neu', name: 'Exposé neu erstellen', haupt: false, felder: [] }],
      dokumente: DB.docs.filter((d) => d.caseId === c.id).map((d) => ({ id: d.id, name: d.name, datei: d.name, ordner: d.ordner, art: '', unterschrieben: d.unterschrieben, at: d.at })),
      interessenten: leads.map(leadK), notizen: [{ at: iso(3), text: 'Telefonat mit ' + c.eigentuemer + ', Preis besprochen.' }], entwuerfe: [] }) });
  }
  if (name === 'interessenten') {
    const l = DB.leads.filter((x) => !a.vorgang || x.caseId === (vorgangZu(a.vorgang) || {}).id);
    return hubAntwort(l.map((x) => x.name + ': ' + x.spalte_name + ', ' + x.email + ' (' + x.id + ')').join('\n'), { interessenten: l.map(leadK) });
  }
  if (name === 'bewertungen') return hubAntwort('Keine Bewertungen in den Akten.', { bewertungen: [], anfragen: [{ aufgabe: 'task_4', titel: 'Bewertungsanfrage von Paula Muster', at: iso(2), notiz: 'Rückruf 0521 1234567' }] });
  if (name === 'unterschrift_status') {
    let l = DB.anfragen;
    if (a.id) l = l.filter((q) => q.id === a.id); else if (a.vorgang) { const c = vorgangZu(a.vorgang); l = l.filter((q) => c && q.caseId === c.id); }
    return hubAntwort(l.length ? l.map((q) => q.titel + ': ' + q.status).join('\n') : 'Keine Unterschriftsanfragen gefunden.', { unterschriften: l.map(anfrageOut) });
  }
  if (name === 'notiz_speichern') { DB.notizen.push(a); return hubAntwort('Notiz gespeichert.', { ok: true }); }
  if (name === 'vorgang_anlegen') return vorhaben('makler', { aktion: 'vorgang_anlegen', daten: a }, 'Neuen Vorgang anlegen für ' + [a.vorname, a.nachname].filter(Boolean).join(' ') + (a.email ? ' (' + a.email + ')' : '') + '. Der Ablauf startet und schreibt dem Eigentümer je nach Einstellung automatisch.');
  if (name === 'interessent_erfassen') { const c = vorgangZu(a.vorgang); return vorhaben('makler', { aktion: 'interessent_erfassen', caseId: c && c.id, daten: a }, 'Interessent ' + a.name + (a.email ? ' (' + a.email + ')' : '') + ' zum Vorgang Nr. ' + (c && c.nr) + ' erfassen.'); }
  if (name === 'interessent_verschieben') {
    const l = DB.leads.find((x) => x.id === a.interessent || x.name === a.interessent);
    if (!l) return hubAntwort('Ich finde keinen Interessenten zu „' + a.interessent + '“.', undefined, true);
    return vorhaben('makler', { aktion: 'interessent_spalte', leadId: l.id, stage: a.spalte }, l.name + ' von „' + l.spalte_name + '“ nach „' + a.spalte + '“ verschieben.');
  }
  if (name === 'vorgang_aktion') { const c = vorgangZu(a.vorgang); return vorhaben('makler', { aktion: 'vorgang_aktion', caseId: c && c.id, schritt_aktion: a.aktion }, 'Im Vorgang Nr. ' + (c && c.nr) + ' „' + a.aktion + '“ ausführen. Das kann Mails an den Eigentümer oder Interessenten auslösen.'); }
  if (name === 'bewertung_anstossen') { const c = vorgangZu(a.vorgang); return vorhaben('makler', { aktion: 'bewertung', caseId: c && c.id, art: a.art }, a.art === 'marktbericht' ? 'Marktbericht Stufe 1 bei DealPilot für Nr. ' + (c && c.nr) + ' abrufen. Das kostet Kontingent bzw. Geld bei DealPilot.' : 'Bewertung für Nr. ' + (c && c.nr) + ' rechnen.'); }
  if (name === 'unterschrift_anfordern') {
    const ids = Array.isArray(a.dokumente) ? a.dokumente.map(String) : [];
    const docs = ids.map((id) => DB.docs.find((d) => d.id === id));
    if (!ids.length || docs.some((d) => !d)) return hubAntwort('Ein Dokument gibt es nicht.', undefined, true);
    const u = (a.unterzeichner || []).map((x) => ({ name: x.name, email: String(x.email || '').toLowerCase() }));
    if (!u.length || u.length > 6 || u.some((x) => !x.name || !/^\S+@\S+\.\S+$/.test(x.email))) return hubAntwort('Für die Unterschrift fehlt Name oder E-Mail-Adresse.', undefined, true);
    const t = a.titel || ids.length + ' Dokumente zur Unterschrift';
    return vorhaben('unterschrift', { dokumente: ids, unterzeichner: u, titel: t, caseId: docs[0].caseId },
      'Unterschrift anfordern: „' + t + '“ an ' + u.map((x) => x.name + ' (' + x.email + ')').join(', ') + '. Dokumente: ' + docs.map((d) => d.name).join(', ') + '. Auf jedem Dokument steht ein Feld je Unterzeichner. (Simulation)');
  }
  if (name === 'vorhaben_bestaetigen') {
    if (a.bestaetigt !== true) return hubAntwort('Erst das Vorhaben zeigen und die ausdrückliche Zustimmung abwarten, dann mit bestaetigt: true.', undefined, true);
    const o = DB.offen;
    if (!o || o.id !== a.id) return hubAntwort('Dieses Vorhaben gibt es nicht mehr. Bitte neu vorbereiten.', undefined, true);
    DB.offen = null; AUSGEFUEHRT.push(JSON.parse(JSON.stringify(o)));
    if (o.typ === 'unterschrift') {
      const q = { id: 'env' + crypto.randomBytes(5).toString('hex'), titel: o.args.titel, caseId: o.args.caseId, status: 'offen', at: new Date().toISOString(),
        dokumente: o.args.dokumente.map((id) => ({ id, name: DB.docs.find((d) => d.id === id).name, status: 'offen' })), unterzeichner: o.args.unterzeichner.map((x) => Object.assign({}, x, { status: 'offen' })) };
      DB.anfragen.unshift(q);
      return hubAntwort('Unterschrift angefordert: ' + q.titel + '. ' + q.dokumente.length + ' Dokumente in einer Anfrage an ' + q.unterzeichner.map((x) => x.name).join(', ') + ' (Testmodus, nicht verbindlich).', { unterschrift: anfrageOut(q) });
    }
    if (o.args.aktion === 'vorgang_anlegen') return hubAntwort('Vorgang Nr. 4 angelegt: EFH ' + (o.args.daten.ort || ''), { vorgang: { id: 'case_4', nr: 4, titel: 'EFH', eigentuemer: [o.args.daten.vorname, o.args.daten.nachname].filter(Boolean).join(' '), email: o.args.daten.email || '' } });
    return hubAntwort('Erledigt.', { ok: true });
  }
  if (name === 'dokumente_entwerfen') {
    const c = vorgangZu(a.vorgang); const eid = 'm_' + (100 + Object.keys(DB.entwuerfe).length);
    const an = /^eigent/i.test(a.an || 'eigentuemer') ? { name: c.eigentuemer, adresse: c.email } : { name: a.an, adresse: a.an };
    DB.entwuerfe[eid] = { id: eid, an, betreff: a.betreff || 'Unterlagen zu ' + c.titel, text: a.text, anhaenge: a.dokumente };
    return hubAntwort('Entwurf an ' + an.name + ' (' + an.adresse + '), Betreff: ' + DB.entwuerfe[eid].betreff + '.\n\n' + a.text + '\n\nSenden, ändern oder verwerfen?',
      { entwurf: { id: eid, an: an.adresse, an_name: an.name, betreff: DB.entwuerfe[eid].betreff, text: a.text, antwort_auf: null, postfach: null } });
  }
  if (name === 'entwurf_senden') {
    const e = DB.entwuerfe[a.id];
    if (!e || a.bestaetigt !== true) return hubAntwort('Diesen Entwurf gibt es nicht oder er ist schon gesendet.', undefined, true);
    delete DB.entwuerfe[a.id]; GESENDET.push(e);
    return hubAntwort('Gesendet an ' + e.an.name + '.', { gesendet: true });
  }
  if (name === 'termine' || name === 'aufgaben') return hubAntwort('Nichts.', { [name]: [] });
  return hubAntwort('unbekannt ' + name, undefined, true);
}
const GEHEIM = 'pruefer-nur-lokal-' + crypto.randomBytes(8).toString('hex');
const hubSrv = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const zeit = req.headers['x-dp-zeit'], sig = req.headers['x-dp-signatur'];
    const soll = crypto.createHmac('sha256', GEHEIM).update(zeit + '.' + b).digest('hex');
    const send = (st, x) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(x)); };
    if (sig !== soll) return send(401, {});
    const j = JSON.parse(b), u = j.dealpilotUserId, liste = HUB_LISTE()[u];
    if (!liste) return send(404, {});
    if (j.method === 'tools/list') return send(200, { tools: liste, produkt: { schluessel: 'makler-hub', name: 'Makler-Hub', linien: [{ id: 'makler', name: 'Makler' }] } });
    send(200, hubFuehren(u, j.params.name, j.params.arguments));
  });
});
await new Promise((r) => hubSrv.listen(0, '127.0.0.1', r));
process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + hubSrv.address().port + '/api/v1/dealpilot/mcp';
process.env.HUB_MCP_SECRET = GEHEIM;
delete process.env.MCP_SCHWAERZEN;
delete process.env.MCP_HUB_MIN_PLAN;

const zz = (uid, zid) => ({ user_id: uid, zugang_id: zid || 51, role: 'user', zustand: {} });
let rid = 0;
const rpc = async (uid, method, params, zid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, zz(uid, zid), 'https://app.staging.dealpilot.immo')).result;
const ruf = (uid, name, args, zid) => rpc(uid, 'tools/call', { name, arguments: args || {} }, zid);
const sc = (r) => (r && r.structuredContent) || {};
const alles = (r) => JSON.stringify(r);
const klar = (x) => { const s = typeof x === 'string' ? x : JSON.stringify(x); return KLAR.filter((k) => s.indexOf(k) >= 0); };
const hubSeit = (i) => HUBLOG.slice(i).map((x) => x.werkzeug);
const KUNDE_VERBOTEN = /[–;]/;

/* ── A · Liste ── */
console.log('A  Liste und Freischaltung');
const lMk = (await rpc('u-mk', 'tools/list')).tools;
const lOhne = (await rpc('u-ohne', 'tools/list')).tools;
const namenMk = lMk.map((t) => t.name);
ok(MK.NAMEN.length === 14 && MK.NAMEN.every((x) => namenMk.indexOf('hub_' + x) >= 0), 'mit Linie Makler: alle 14 Makler-Werkzeuge in tools/list (' + MK.NAMEN.join(', ') + ')');
{
  const ohneMk = lOhne.map((t) => t.name.replace(/^hub_/, '')).filter((x) => MK.istMakler(x)).sort();
  ok(JSON.stringify(ohneMk) === JSON.stringify(MK.LINIENFREI.slice().sort()), 'OHNE Linie Makler: genau die 3 Unterschrift-Werkzeuge (' + ohneMk.join(', ') + '), die 11 übrigen fehlen');
  const lPriv = (await rpc('u-privat', 'tools/list')).tools.map((t) => t.name.replace(/^hub_/, '')).filter((x) => MK.istMakler(x)).sort();
  ok(JSON.stringify(lPriv) === JSON.stringify(MK.LINIENFREI.slice().sort()), 'Linie Privat ohne Makler: auch wenn der Hub alle 14 liefert, nur die 3 Unterschrift-Werkzeuge');
  ok(MK.NAMEN.filter((x) => MK.brauchtLinie(x)).length === 11 && MK.LINIENFREI.every((x) => !MK.brauchtLinie(x)), '11 Werkzeuge hängen an der Linie Makler, 3 nicht');
  const vbO = lOhne.find((t) => t.name === 'hub_vorhaben_bestaetigen'), usO = lOhne.find((t) => t.name === 'hub_unterschrift_status');
  ok(vbO && vbO.annotations.destructiveHint === true && vbO.inputSchema.properties.bestaetigung && usO && usO._meta && usO._meta.ui.resourceUri === MK.UI_URI,
    'ohne Linie: vorhaben_bestaetigen destruktiv mit Token-Feld, unterschrift_status mit Ansicht');
}
ok(lOhne.some((t) => t.name === 'hub_termine') && lOhne.some((t) => t.name === 'hub_entwurf_senden'), 'ohne Linie bleiben die allgemeinen Hub-Werkzeuge (termine, entwurf_senden)');
{
  /* v6570 · Hub 0.49.0: die neuen Werkzeuge (Vorschläge, Nachrichten, Hub-Einrichtung) gehören zu keiner Linie und berühren die Makler-Regeln nicht */
  const HA = require(B('services/mcp/hubAssistent.js'));
  ok(HA.NAMEN.every((x) => !MK.istMakler(x) && !MK.brauchtLinie(x)) && MK.NAMEN.every((x) => !HA.ist(x)), 'Makler-Werkzeuge und Hub-0.49-Werkzeuge getrennt, keine Linienpflicht für Vorschläge und Einrichtung');
  ok(MK.bestaetigungErgaenzen({ sc: { entwurf: { id: 'n_1' } }, nameOhne: 'vorschlag_annehmen', kann: ['entwurf_senden'], userId: 'x', kanal: 'k', B: { ausstellen: () => ({ token: 't', gueltig_bis: 'z' }) } }) === null
    && MK.bestaetigungErgaenzen({ sc: { entwurf: { id: 'n_1' } }, nameOhne: 'vorschlag_annehmen', entwurf: true, kann: ['entwurf_senden'], userId: 'x', kanal: 'k', B: { ausstellen: () => ({ token: 't', gueltig_bis: 'z' }) } }).sc.naechster_aufruf.name === 'hub_entwurf_senden',
    'Entwurf-Token nur, wenn der Aufrufer es verlangt (entwurf: true, v6570), dokumente_entwerfen unverändert');
}
const vb = lMk.find((t) => t.name === 'hub_vorhaben_bestaetigen');
ok(vb && vb.annotations.destructiveHint === true && vb.annotations.readOnlyHint === false && vb.inputSchema.properties.bestaetigung, 'hub_vorhaben_bestaetigen: destructiveHint, Token-Feld bestaetigung im Schema');
ok(require(B('services/mcpHub.js')).torPflicht({ name: 'vorhaben_bestaetigen', annotations: {} }), 'vorhaben_bestaetigen geht auch ohne destructiveHint des Hubs durchs Tor (TOR_IMMER)');
for (const x of ['vorgaenge', 'vorgang', 'unterschrift_status']) {
  const t = lMk.find((w) => w.name === 'hub_' + x);
  ok(t && t._meta && t._meta.ui && t._meta.ui.resourceUri === MK.UI_URI && t._meta['openai/outputTemplate'] === MK.UI_URI && t.annotations.readOnlyHint === true, 'hub_' + x + ': lesend, Ansicht ' + MK.UI_URI + ' (Claude und ChatGPT)');
}
ok(['vorgang_anlegen', 'unterschrift_anfordern'].every((x) => /Vorhaben/.test(lMk.find((t) => t.name === 'hub_' + x).description)) && /Dropbox Sign/.test(lMk.find((t) => t.name === 'hub_unterschrift_anfordern').description),
  'Beschreibungen: Vorhaben führt nichts aus, Unterschrift über Dropbox Sign mit einem Feld je Unterzeichner');
ok(!lMk.find((t) => t.name === 'hub_vorgang_anlegen').inputSchema.properties.bestaetigung, 'hub_vorgang_anlegen ohne Token-Feld (die Rückfrage ist das Vorhaben)');
{
  const rl = (await rpc('u-mk', 'resources/list')).resources;
  ok(rl.some((r) => r.uri === MK.UI_URI && r.mimeType === 'text/html;profile=mcp-app'), 'resources/list führt die Makler-Ansicht');
  const rd = (await rpc('u-mk', 'resources/read', { uri: MK.UI_URI })).contents[0];
  ok(rd && rd.mimeType === 'text/html;profile=mcp-app' && rd._meta.ui.csp && rd._meta['openai/widgetDomain'] === 'https://app.staging.dealpilot.immo' && /<!doctype html>/i.test(rd.text),
    'resources/read: HTML mit csp und openai/widgetDomain (ChatGPT)');
  const ini = (await rpc('u-mk', 'initialize', { protocolVersion: '2025-06-18' })).instructions;
  const iniOhne = (await rpc('u-ohne', 'initialize', { protocolVersion: '2025-06-18' })).instructions;
  ok(/Linie Makler/.test(ini) && /hub_vorhaben_bestaetigen/.test(ini) && !/Linie Makler/.test(iniOhne) && /Dropbox Sign/.test(iniOhne) && /hub_vorhaben_bestaetigen/.test(iniOhne), 'Anleitung: Linie Makler nur mit Linie, Unterschrift auch ohne');
}

/* ── B · Aufruf ohne Linie ── */
console.log('B  Aufruf ohne Linie');
for (const [w, a] of [['hub_vorgaenge', {}], ['hub_vorgang', { vorgang: '3' }], ['hub_vorgang_anlegen', { nachname: 'Erfunden', email: 'x@erfunden.example' }], ['hub_dokumente_entwerfen', { vorgang: '3', dokumente: ['doc_2'], text: 'x' }]]) {
  const i = HUBLOG.length;
  const r = await ruf('u-ohne', w, a);
  ok(r.isError === true && /Linie Makler/.test(r.content[0].text) && HUBLOG.length === i, w + ' ohne Linie: abgewiesen, Hub nicht gerufen');
}
{
  /* v6360b · Unterschrift ohne Linie Makler: Vorhaben, EIN Token, Ausführung, Matrix-Ansicht (danach Bestand zurück) */
  let i = HUBLOG.length;
  const ru = await ruf('u-ohne', 'hub_unterschrift_anfordern', { dokumente: ['doc_2', 'doc_3'], unterzeichner: [{ name: 'Greta Probe', email: 'greta@probe.example' }], titel: 'Kaufangebot' });
  ok(HUBLOG.slice(i).map((x) => x.werkzeug).join() === 'unterschrift_anfordern' && AUSGEFUEHRT.length === 0 && sc(ru).naechster_aufruf && sc(ru).naechster_aufruf.name === 'hub_vorhaben_bestaetigen' && klar(ru).length === 0,
    'ohne Linie: unterschrift_anfordern legt das Vorhaben an, Token dran, nichts ausgeführt, pseudonymisiert');
  i = HUBLOG.length;
  await ruf('u-ohne', 'hub_vorhaben_bestaetigen', { id: sc(ru).naechster_aufruf.arguments.id, bestaetigt: true });
  ok(HUBLOG.length === i && AUSGEFUEHRT.length === 0, 'ohne Linie: vorhaben_bestaetigen ohne Token führt nichts aus');
  const ru2 = await ruf('u-ohne', 'hub_unterschrift_anfordern', { dokumente: ['doc_2', 'doc_3'], unterzeichner: [{ name: 'Greta Probe', email: 'greta@probe.example' }], titel: 'Kaufangebot' });
  await ruf('u-ohne', sc(ru2).naechster_aufruf.name, sc(ru2).naechster_aufruf.arguments);
  ok(AUSGEFUEHRT.length === 1 && AUSGEFUEHRT[0].args.dokumente.length === 2, 'ohne Linie: mit Token genau einmal ausgeführt, beide Dokumente');
  const eu = sc(await ruf('u-ohne', 'hub_unterschrift_status', {}));
  ok(eu.art === 'makler_unterschrift' && eu.unterschriften[0].matrix.length === 2 && eu.unterschriften[0].vollstaendig === false && !eu.aktionen.vorgang && klar(eu).length === 0,
    'ohne Linie: Matrix-Ansicht der Unterschrift, ohne Absprung in Vorgänge, pseudonymisiert');
  AUSGEFUEHRT.length = 0; DB = neuerBestand();
}
{
  /* Gegenprobe: wer die Linie wieder für alle 14 verlangt, macht diesen Abschnitt ROT */
  const echt = MK.LINIENFREI.splice(0);
  require(B('services/mcpHub.js'))._leeren();
  const lG = (await rpc('u-ohne', 'tools/list')).tools.map((t) => t.name);
  ok(!lG.includes('hub_unterschrift_anfordern'), 'Gegenprobe: ohne LINIENFREI fehlte die Unterschrift ohne Linie (würde ROT)');
  MK.LINIENFREI.push(...echt);
}

/* ── C · Vorhaben mit EINER Rückfrage ── */
console.log('C  Vorhaben');
let i0 = HUBLOG.length;
const rA = await ruf('u-mk', 'hub_vorgang_anlegen', { vorname: 'Lena', nachname: 'Erfunden', email: 'lena@erfunden.example', strasse: 'Birkenweg 2', ort: 'Musterstadt' });
const sA = sc(rA);
ok(hubSeit(i0).join(',') === 'vorgang_anlegen' && AUSGEFUEHRT.length === 0, 'hub_vorgang_anlegen: beim Hub nur vorbereitet, nichts ausgeführt');
ok(sA.bestaetigung_noetig === true && sA.nicht_ausgefuehrt === true && sA.vorhaben && /^vh:/.test(sA.vorhaben.id) && sA.naechster_aufruf
  && sA.naechster_aufruf.name === 'hub_vorhaben_bestaetigen' && sA.naechster_aufruf.arguments.id === sA.vorhaben.id && sA.naechster_aufruf.arguments.bestaetigt === true && /^dpb[a-z]{20,}$/.test(sA.naechster_aufruf.arguments.bestaetigung),
  'Antwort: Vorhaben mit naechster_aufruf hub_vorhaben_bestaetigen {id, bestaetigt, Einmal-Token}');
ok(rA.content.some((c) => /naechster_aufruf/.test(c.text)) && /ausdrückliches Ja/.test(sA.hinweis), 'naechster_aufruf auch im Text (Claude liest content), Hinweis auf das Ja des Nutzers');
ok(klar(rA).length === 0 && /\[Name \d+\]/.test(alles(rA)) && !/Lena Erfunden|lena@erfunden/.test(alles(rA)), 'Vorhaben-Text pseudonymisiert (Name und Mail aus den Argumenten als Platzhalter)');
/* ohne Token: nichts */
i0 = HUBLOG.length;
let r = await ruf('u-mk', 'hub_vorhaben_bestaetigen', { id: sA.vorhaben.id, bestaetigt: true });
ok(hubSeit(i0).length === 0 && AUSGEFUEHRT.length === 0 && sc(r).bestaetigung_noetig === true && /Vorhaben/.test(sc(r).frage) && /\[Name \d+\]/.test(sc(r).frage), 'vorhaben_bestaetigen ohne Token: nichts ausgeführt, Rückfrage zeigt den Text des Vorhabens (pseudonymisiert)');
r = await ruf('u-mk', 'hub_vorhaben_bestaetigen', { id: sA.vorhaben.id });
ok(hubSeit(i0).length === 0 && AUSGEFUEHRT.length === 0, 'vorhaben_bestaetigen ohne bestaetigt: nichts ausgeführt');
/* fremde id mit dem Token: nichts (Token verbraucht), dann neues Vorhaben */
r = await ruf('u-mk', 'hub_vorhaben_bestaetigen', Object.assign({}, sA.naechster_aufruf.arguments, { id: 'vh:000000000000' }));
ok(hubSeit(i0).length === 0 && AUSGEFUEHRT.length === 0 && sc(r).bestaetigung_noetig === true, 'Token mit anderer id: nichts ausgeführt (Argumente geändert)');
r = await ruf('u-mk', 'hub_vorhaben_bestaetigen', sA.naechster_aufruf.arguments);
ok(hubSeit(i0).length === 0 && AUSGEFUEHRT.length === 0, 'Token nach Fehlversuch verbraucht: nichts ausgeführt');
/* neu vorbereiten, dann genau naechster_aufruf: EINE Rückfrage, sofort ausgeführt */
const rA2 = await ruf('u-mk', 'hub_vorgang_anlegen', { vorname: 'Lena', nachname: 'Erfunden', email: 'lena@erfunden.example' });
i0 = HUBLOG.length;
const na = sc(rA2).naechster_aufruf;
r = await ruf('u-mk', na.name, na.arguments);
ok(hubSeit(i0).join(',') === 'vorhaben_bestaetigen' && AUSGEFUEHRT.length === 1 && AUSGEFUEHRT[0].args.daten.nachname === 'Erfunden' && !sc(r).bestaetigung_noetig,
  'genau naechster_aufruf nach dem Ja: ohne zweite Rückfrage ausgeführt, beim Hub mit Klartext');
ok(klar(r).length === 0 && !/Erfunden/.test(alles(r)), 'Ergebnis der Ausführung pseudonymisiert');
i0 = HUBLOG.length;
r = await ruf('u-mk', na.name, na.arguments);
ok(hubSeit(i0).length === 0 && AUSGEFUEHRT.length === 1, 'derselbe Token ein zweites Mal: nichts');
/* Platzhalter-Rücktausch beim Schreiben */
const rL = await ruf('u-mk', 'hub_interessenten', { vorgang: '3' });
const muellerPh = (sc(rL).interessenten || []).find((x) => x.id === 'lead_11');
i0 = HUBLOG.length;
const rV = await ruf('u-mk', 'hub_interessent_verschieben', { interessent: muellerPh && muellerPh.name, spalte: 'Möchte Termin' });
ok(muellerPh && /^\[Name \d+\]$/.test(muellerPh.name) && HUBLOG[i0] && HUBLOG[i0].args.interessent === 'Müllerhans' && sc(rV).naechster_aufruf && klar(rV).length === 0,
  'interessent_verschieben mit Platzhalter: beim Hub kommt der Klartext an, Vorhaben zurück pseudonymisiert');
/* bewertung_anstossen marktbericht: Text sagt, dass es kostet */
const rB = await ruf('u-mk', 'hub_bewertung_anstossen', { vorgang: '3', art: 'marktbericht' });
ok(/kostet/.test(sc(rB).frage || '') && sc(rB).naechster_aufruf && AUSGEFUEHRT.length === 1, 'bewertung_anstossen marktbericht: Vorhaben nennt die Kosten, nichts ausgeführt');
/* ein neues Vorhaben ersetzt das alte beim Hub: das alte Token führt nichts aus */
const altNa = sc(rV).naechster_aufruf;
i0 = HUBLOG.length;
r = await ruf('u-mk', altNa.name, altNa.arguments);
ok(AUSGEFUEHRT.length === 1 && r.isError === true, 'älteres Vorhaben nach einem neueren: der Hub lehnt ab, nichts ausgeführt');

/* ── D · Unterschrift mit 4 Dokumenten ── */
console.log('D  Unterschrift mit vier Dokumenten');
const VIER = ['doc_2', 'doc_3', 'doc_4', 'doc_5'];
const rV2 = await ruf('u-mk', 'hub_vorgang', { vorgang: '3' });
const greta = sc(rV2).vorgang.interessenten.find((x) => x.id === 'lead_12');
i0 = HUBLOG.length;
const rU = await ruf('u-mk', 'hub_unterschrift_anfordern', { dokumente: VIER, unterzeichner: [{ name: greta.name, email: greta.email }, { name: 'Paul Ausgedacht', email: 'paul@ausgedacht.example' }], titel: 'Unterlagen Nr. 3', vorgang: '3' });
const hU = HUBLOG[i0];
ok(hU && hU.werkzeug === 'unterschrift_anfordern' && JSON.stringify(hU.args.dokumente) === JSON.stringify(VIER), 'unterschrift_anfordern: alle 4 Dokument-IDs kommen beim Hub an, in derselben Reihenfolge');
ok(hU && hU.args.unterzeichner[0].name === 'Greta Probe' && hU.args.unterzeichner[0].email === 'greta@probe.example', 'Unterzeichner aus Platzhaltern kommen beim Hub im Klartext an');
const sU = sc(rU);
ok(sU.naechster_aufruf && sU.vorschau && sU.vorschau.dokumente === 4 && sU.vorschau.unterzeichner === 2 && sU.vorschau.dienst === 'Dropbox Sign' && AUSGEFUEHRT.length === 1,
  'Vorhaben mit Vorschau 4 Dokumente, 2 Unterzeichner, Dropbox Sign, noch nichts gesendet');
ok(klar(rU).length === 0 && !/Ausgedacht|paul@ausgedacht/.test(alles(rU)), 'Unterschrift-Vorhaben pseudonymisiert (auch der neue Unterzeichner)');
r = await ruf('u-mk', sU.naechster_aufruf.name, sU.naechster_aufruf.arguments);
const aU = AUSGEFUEHRT[AUSGEFUEHRT.length - 1];
ok(AUSGEFUEHRT.length === 2 && aU.typ === 'unterschrift' && aU.args.dokumente.length === 4 && JSON.stringify(aU.args.dokumente) === JSON.stringify(VIER), 'nach dem Ja: EINE Anfrage mit allen 4 Dokumenten ausgeführt');
ok(DB.anfragen.length === 1 && DB.anfragen[0].dokumente.length === 4 && DB.anfragen[0].unterzeichner.length === 2, 'Hub hält eine Anfrage, 4 Dokumente, 2 Unterzeichner (Simulation, kein Dropbox Sign)');

/* ── E · Ansichten ── */
console.log('E  Ansichten');
const rL2 = await ruf('u-mk', 'hub_vorgaenge', {});
const eL = sc(rL2);
ok(eL.art === 'makler_vorgaenge' && eL.vorgaenge.length === 1 && eL.vorgaenge[0].schritt_text === '2.4 Exposé freigeben' && eL.vorgaenge[0].interessenten === 3 && eL.anzahl.aktiv === 1, 'Vorgangsliste: nur aktive, Schritt, Status, Zahl der Interessenten');
ok(/\| Nr \| Vorgang \|/.test(rL2.content[0].text) && /Ein Vorgang, aktiv/.test(eL.so_sagen), 'Rückfall-Tabelle und so_sagen');
ok(sc(await ruf('u-mk', 'hub_vorgaenge', { nur_aktiv: false })).vorgaenge.length === 2, 'nur_aktiv false: auch abgeschlossene');
const eV = sc(await ruf('u-mk', 'hub_vorgang', { vorgang: '3' }));
const dok = (id) => eV.vorgang.dokumente.find((d) => d.id === id);
ok(eV.art === 'makler_vorgang' && dok('doc_1').unterschrift === 'unterschrieben' && dok('doc_2').unterschrift === 'angefordert' && /0 von 2/.test(dok('doc_2').unterschrift_text) && dok('doc_5').unterschrift === 'angefordert',
  'Vorgang: Dokumente mit Unterschrift-Stand (unterschrieben, angefordert 0 von 2)');
ok(eV.vorgang.spalten.map((g) => g.spalte_name + ':' + g.interessenten.length).join(',') === 'Angefragt:1,Besichtigt:2' && eV.vorgang.aktionen.length === 2 && eV.unterschriften.length === 1,
  'Vorgang: Interessenten nach Spalte in Board-Reihenfolge, Aktionen, Unterschriftsanfrage');
/* Unterschrift-Matrix */
let eU = sc(await ruf('u-mk', 'hub_unterschrift_status', { vorgang: '3' }));
let q = eU.unterschriften[0];
ok(eU.art === 'makler_unterschrift' && q.matrix.length === 4 && q.matrix.every((m) => m.zellen.length === 2) && q.vollstaendig === false && q.status === 'offen', 'Matrix 4 Dokumente × 2 Unterzeichner, offen');
DB.anfragen[0].unterzeichner[0].status = 'unterschrieben';
eU = sc(await ruf('u-mk', 'hub_unterschrift_status', { vorgang: '3' })); q = eU.unterschriften[0];
ok(q.vollstaendig === false && q.unterschrieben === 1 && q.matrix.every((m) => m.zellen[0] === 'unterschrieben' && m.zellen[1] === 'offen' && m.vollstaendig === false) && /1 von 2/.test(q.stand_text),
  'einer von zwei hat unterschrieben: NICHT vollständig, Spalte 1 unterschrieben, Spalte 2 offen');
DB.anfragen[0].status = 'unterschrieben';
eU = sc(await ruf('u-mk', 'hub_unterschrift_status', {})); q = eU.unterschriften[0];
ok(q.vollstaendig === false && q.status === 'offen' && /fehlt aber noch/.test(q.hinweis || ''), 'Hub meldet vollständig, ein Unterzeichner fehlt: DealPilot zeigt offen mit Hinweis');
DB.anfragen[0].unterzeichner[1].status = 'unterschrieben';
eU = sc(await ruf('u-mk', 'hub_unterschrift_status', {})); q = eU.unterschriften[0];
ok(q.vollstaendig === true && q.matrix.every((m) => m.vollstaendig) && eU.anzahl.vollstaendig === 1 && /vollständig unterschrieben/.test(q.stand_text), 'alle haben unterschrieben: vollständig');
ok(MK.anfrageForm({ unterzeichner: [], dokumente: [{ id: 'd', name: 'x' }], status: 'unterschrieben', vollstaendig: true }).vollstaendig === false, 'ohne Unterzeichner nie vollständig');
ok(MK.anfrageForm({ unterzeichner: [{ name: 'a', email: 'a@b.c', status: 'abgelehnt' }, { name: 'b', email: 'b@b.c', status: 'unterschrieben' }], dokumente: [{ id: 'd' }], status: 'abgelehnt' }).status === 'abgelehnt', 'abgelehnt bleibt abgelehnt');

/* ── F · Schwärzung ── */
console.log('F  Schwärzung');
const proben = {};
for (const [w, a] of [['hub_vorgaenge', { nur_aktiv: false }], ['hub_vorgang', { vorgang: '3' }], ['hub_interessenten', {}], ['hub_bewertungen', {}], ['hub_unterschrift_status', {}],
  ['hub_interessent_erfassen', { vorgang: '3', name: 'Otto Ersonnen', email: 'otto@ersonnen.example', telefon: '0521 7654321' }], ['hub_notiz_speichern', { vorgang: '3', text: 'Rückruf' }]]) {
  proben[w] = await ruf('u-mk', w, a);
}
const lecks = Object.keys(proben).filter((w) => klar(proben[w]).length || /Otto Ersonnen|otto@ersonnen|7654321/.test(alles(proben[w])));
ok(!lecks.length, 'keine Klarnamen, Mailadressen, Telefonnummern in Text und structuredContent' + (lecks.length ? ': ' + lecks.map((w) => w + ' ' + klar(proben[w]).join('/')).join(', ') : ''));
ok(/\[Name \d+\]/.test(alles(proben.hub_vorgaenge)) && /\[E-Mail \d+\]/.test(alles(proben.hub_vorgang)) && /\[Telefon \d+\]/.test(alles(proben.hub_vorgang)), 'Platzhalter für Name, E-Mail, Telefon');
ok(sc(proben.hub_vorgang).vorgang.interessenten.find((x) => x.id === 'lead_11').name !== 'Müllerhans', 'Interessent mit einem einzigen Namenswort (ohne Signal) wird trotzdem ersetzt');
ok(/Maklervertrag\.pdf/.test(alles(proben.hub_vorgang)) && /Exposé freigeben/.test(alles(proben.hub_vorgang)), 'Dokumentnamen und Schritte bleiben lesbar');
{
  const S = require(B('services/mcpSchwaerzen.js'));
  const zo = S.zuordnung('probe', 1); zo.platzhalter('Name', 'Muster');
  ok(S.bekannteErsetzen(zo, 'Herr Muster wohnt im Musterweg 3 in Mustermannstadt.') === 'Herr [Name 1] wohnt im Musterweg 3 in Mustermannstadt.', 'bekannteErsetzen: nur ganze Wörter (Musterweg bleibt)');
}

/* ── G · dokumente_entwerfen ── */
console.log('G  Dokumente per Mail-Entwurf');
i0 = HUBLOG.length;
const rE = await ruf('u-mk', 'hub_dokumente_entwerfen', { vorgang: '3', dokumente: ['doc_3', 'doc_4'], an: 'eigentuemer', text: 'anbei die Unterlagen.' });
const sE = sc(rE);
ok(sE.entwurf && sE.naechster_aufruf && sE.naechster_aufruf.name === 'hub_entwurf_senden' && sE.naechster_aufruf.arguments.id === sE.entwurf.id && GESENDET.length === 0, 'Entwurf mit naechster_aufruf hub_entwurf_senden, nichts gesendet');
ok(klar(rE).length === 0, 'Entwurf pseudonymisiert');
r = await ruf('u-mk', 'hub_entwurf_senden', { id: sE.entwurf.id, bestaetigt: true });
ok(GESENDET.length === 0 && sc(r).bestaetigung_noetig === true, 'entwurf_senden ohne Token: nichts gesendet');
const rE2 = await ruf('u-mk', 'hub_dokumente_entwerfen', { vorgang: '3', dokumente: ['doc_3'], an: 'eigentuemer', text: 'anbei.' });
r = await ruf('u-mk', sc(rE2).naechster_aufruf.name, sc(rE2).naechster_aufruf.arguments);
ok(GESENDET.length === 1 && GESENDET[0].anhaenge.length === 1, 'mit Token aus dem Entwurf: genau einmal gesendet (nachgebauter Hub, keine echte Mail)');

/* ── H · Ansicht statisch ── */
console.log('H  Ansicht statisch');
const html = MK.uiHtml();
ok(!/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:|src="https?:/.test(html), 'keine externen Skripte, Schriften, Bilder');
ok((html.match(/innerHTML\s*=/g) || []).length === 1 && /function setzen\(el, h\) \{ if \(el\) el\.innerHTML = h; \}/.test(html), 'eine innerHTML-Stelle in setzen()');
{
  const skript = html.slice(html.indexOf('<script>'));
  const kunde = (skript.match(/'[^'\n]*'/g) || []).join(' ').replace(/'(?:&amp;|&lt;|&gt;|&quot;|&#39;)'/g, '');
  ok(!KUNDE_VERBOTEN.test(kunde), 'Kundentext der Ansicht ohne – und ;');
  const texte = Object.values(MK.TEXT).join(' ') + ' ' + lMk.filter((t) => MK.istMakler(t.name.replace(/^hub_/, ''))).map((t) => t.description).join(' ');
  ok(!KUNDE_VERBOTEN.test(texte), 'Texte aus makler.js (TEXT, ergänzte Beschreibungen) ohne – und ;');
  const ausgaben = Object.values(proben).concat([rA, rU, rE, rL2]).map((x) => (sc(x).so_sagen || '') + ' ' + (sc(x).frage || '') + ' ' + (sc(x).hinweis || '')).join(' ');
  ok(!KUNDE_VERBOTEN.test(ausgaben), 'so_sagen, frage und hinweis der Ergebnisse ohne – und ;');
}

/* ── I · Ansicht im Browser ── */
async function browserTeil() {
  console.log('I  Ansicht im echten Chrome (eigenes Profil, nachgebauter Host)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  const HOST = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#e8e4da}iframe{display:block;width:100%;border:0;height:600px}</style></head><body>
<iframe id="f" src="/view.html"></iframe><script>
const q=new URLSearchParams(location.search);const f=document.getElementById('f');window.__aufrufe=[];window.__chat=[];window.__thema=q.get('thema')||'light';
const start=JSON.parse(q.get('start')||'{"name":"hub_vorgaenge","arguments":{}}');
window.addEventListener('message',async(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostContext:{theme:window.__thema}});
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call'){window.__aufrufe.push(m.params);const r=await fetch('/rpc',{method:'POST',body:JSON.stringify(m.params)}).then((x)=>x.json());return antw(r);}
if(m.method==='ui/message'){window.__chat.push(m.params);return antw({});}});
f.addEventListener('load',async()=>{const r=await fetch('/rpc',{method:'POST',body:JSON.stringify(start)}).then((x)=>x.json());
setTimeout(()=>f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*'),80);});
</script></body></html>`;
  const web = http.createServer((req, res) => {
    if (req.url.startsWith('/host.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HOST); }
    if (req.url === '/view.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(MK.uiHtml()); }
    if (req.url.startsWith('/rpc')) {
      let b = ''; req.on('data', (c) => { b += c; }); req.on('end', async () => {
        const p = JSON.parse(b); const rr = await ruf('u-mk', p.name, p.arguments);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(rr));
      }); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((rs) => web.listen(0, '127.0.0.1', rs));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-chrome-'));
  const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let k = 0; k < 100 && !port; k++) { await new Promise((rs) => setTimeout(rs, 100)); try { port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht */ } }
  if (!port) { ch.kill(); return ok(false, 'Chrome startet nicht'); }
  const seiten = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((rs) => ws.addEventListener('open', rs));
  let cid = 0; const warten = {};
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && warten[m.id]) { warten[m.id](m); delete warten[m.id]; } });
  const cdp = (method, params) => new Promise((rs) => { const id = ++cid; warten[id] = rs; ws.send(JSON.stringify({ id, method, params: params || {} })); });
  const js = async (a) => { const x = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); return x.result && x.result.result ? x.result.result.value : undefined; };
  const V = "document.getElementById('f').contentDocument";
  const schlaf = (ms) => new Promise((rs) => setTimeout(rs, ms));
  async function bis(fn, ms) { for (let k = 0; k < (ms || 8000) / 100; k++) { if (await fn()) return true; await schlaf(100); } return false; }
  const klick = (sel) => js(`(()=>{const e=${V}.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
  const text = () => js(`${V}.body.innerText`);
  const art = () => js(`(()=>{try{return ${V}.querySelector('h1')?${V}.querySelector('h1').textContent:''}catch(e){return ''}})()`);
  async function laden(breite, start, thema) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 500 });
    await cdp('Page.navigate', { url: basis + '/host.html?start=' + encodeURIComponent(JSON.stringify(start)) + (thema ? '&thema=' + thema : '') });
    return bis(async () => /Vorgänge|Nr\.|Unterschriften/.test(await art() || ''));
  }
  async function bild(datei, breite) {
    await schlaf(300);
    const h = await js('Math.ceil(document.documentElement.scrollHeight)');
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: Math.max(400, h), deviceScaleFactor: 1, mobile: breite < 500 });
    await schlaf(150);
    const x = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(datei, Buffer.from(x.result.data, 'base64'));
    return fs.statSync(datei).size;
  }
  const breiteOk = () => js(`(()=>{const d=${V}.documentElement;return d.scrollWidth<=d.clientWidth+1})()`);
  const ordner = path.join(WURZEL, 'Dateien', 'MCP', 'v6360');
  fs.mkdirSync(ordner, { recursive: true });
  const STARTS = { liste: { name: 'hub_vorgaenge', arguments: {} }, vorgang: { name: 'hub_vorgang', arguments: { vorgang: '3' } }, unterschrift: { name: 'hub_unterschrift_status', arguments: { vorgang: '3' } } };
  try {
    /* noch offene Anfrage für die Matrix-Bilder: Unterzeichner 2 wieder offen */
    DB.anfragen[0].status = 'offen'; DB.anfragen[0].unterzeichner[1].status = 'offen';
    for (const [k, st] of Object.entries(STARTS)) {
      ok(await laden(1280, st), 'Ansicht ' + k + ' lädt im nachgebauten Host');
      const t = await text();
      ok(klar(t).length === 0 && /\[Name \d+\]/.test(t), k + ': nur Platzhalter, keine Klarnamen');
      ok(!KUNDE_VERBOTEN.test(t), k + ': sichtbarer Text ohne – und ;');
      for (const b of [1280, 390]) { if (b !== 1280) await laden(b, st); ok(await breiteOk(), k + ' ' + b + ' px: keine waagrechte Rolle der Seite'); ok((await bild(path.join(ordner, 'makler-' + k + '-' + b + '.png'), b)) > 12000, 'Bild ' + k + ' ' + b + ' px'); }
      await laden(390, st, 'dark'); ok((await bild(path.join(ordner, 'makler-' + k + '-390-dunkel.png'), 390)) > 12000, 'Bild ' + k + ' 390 px dunkel');
    }
    await laden(1280, STARTS.liste);
    ok(await js(`${V}.querySelectorAll('.vg').length`) === 1 && /2\.4/.test(await text()) && /Exposé freigeben/.test(await text()), 'Liste: ein aktiver Vorgang mit Schritt 2.4 Exposé freigeben');
    await klick('.vg[data-vorgang]');
    ok(await bis(async () => /Nr\. 3/.test(await art())), 'Klick auf den Vorgang öffnet ihn (hub_vorgang über die Host-Brücke)');
    const t2 = await text();
    ok(/angefordert, 0 von 2|angefordert, 1 von 2/.test(t2) && /unterschrieben/.test(t2) && /Angefragt/.test(t2) && /Besichtigt/.test(t2), 'Vorgang: Unterschrift-Stand je Dokument, Interessenten in Spalten');
    const vorher = JSON.parse(await js('JSON.stringify(window.__aufrufe)')).length;
    await klick('button[data-aktion="expose_freigeben"]');
    await schlaf(300);
    const chat = JSON.parse(await js('JSON.stringify(window.__chat)'));
    const nachher = JSON.parse(await js('JSON.stringify(window.__aufrufe)'));
    ok(chat.length === 1 && /Exposé freigeben/.test((Array.isArray(chat[0].content) ? chat[0].content[0] : chat[0].content).text) && nachher.length === vorher && !nachher.some((x) => /vorgang_aktion|vorhaben/.test(x.name)), 'Aktion geht nur als Nachricht in den Chat, kein Werkzeugaufruf aus der Ansicht');
    await klick('button[data-unterschriften]');
    ok(await bis(async () => /Unterschriften/.test(await art())), 'Knopf Unterschriften öffnet die Matrix');
    ok(await js(`${V}.querySelectorAll('tbody tr').length`) === 4 && await js(`${V}.querySelectorAll('th.u').length`) === 2 && /Offen, 1 von 2/.test(await text()) && !/Vollständig/.test(await text()),
      'Matrix 4 × 2, „Offen, 1 von 2“, nicht vollständig');
    DB.anfragen[0].status = 'unterschrieben'; DB.anfragen[0].unterzeichner[1].status = 'unterschrieben';
    await laden(1280, STARTS.unterschrift);
    ok(/Vollständig/.test(await text()) && await js(`${V}.querySelectorAll('.st.unterschrieben').length`) === 8, 'alle unterschrieben: „Vollständig“, alle 8 Felder grün');
  } finally { try { ch.kill(); } catch (e) { /* weg */ } web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browserTeil();

/* ── L · --live NUR Staging: echte Datenbank (nur lesend), nachgebauter Hub im Container-Prozess, Secret nur im Prozess ── */
if (process.argv.includes('--live')) {
  console.log('L  Staging im Container (echte Konten mit und ohne Linie makler, nichts geschrieben)');
  const { spawnSync } = await import('node:child_process');
  const rr = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-makler-pruefen.live.cjs'), 'utf8'), encoding: 'utf8', timeout: 180000 });
  const zeilen = String(rr.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(rr.stderr || rr.stdout).trim().slice(0, 400));
  for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
  if (!/^ENDE/m.test(String(rr.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende');
}

hubSrv.close();
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
