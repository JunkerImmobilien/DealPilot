#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-hub-assistent-pruefen.mjs — v6570 · Makler-Hub 0.49.0 im DealPilot-Connector (services/mcp/hubAssistent.js, ui/hub.html)

   Ohne Datenbank, an den ECHTEN Dateien (mcpRpc.js, mcpHub.js, mcpSchwaerzen.js, mcp/bestaetigung.js, mcp/makler.js, mcp/hubAssistent.js),
   gegen einen NACHGEBAUTEN Hub 0.49.0 auf 127.0.0.1 (HMAC wie der echte Vertrag). Die Strukturen von structuredContent sind aus der Quelle
   des Hubs abgeschrieben (server/vorschlaege.js vorschlagOut, nachrichten, entwurfDaten; server/einrichtungwerkzeuge.js start, auswahl,
   weiter, zugangLink, umstellen), annotations wie server/mcp.js beschreiben(): readOnlyHint = lesend, destructiveHint = sendet.
   Kein echter Hub, keine echte WhatsApp, keine echte Mail. Alle Namen und Nummern erfunden.
     A  Liste: 16 neue Werkzeuge als hub_*, keine Kollision mit DealPilots einrichtung_*, Schreibende mit Token-Feld, Ansichten über _meta.ui,
        Mitarbeiter ohne Admin bekommt keine Einrichtung (entscheidet der Hub), Anleitung
     B  Schwärzung: Vorschläge und Nachrichten ohne Kundennamen, Nummern, Mailadressen (Text, structuredContent, Ansicht), Anbieter bleiben
        lesbar (Google Workspace, Dropbox Sign), Gegenprobe ohne personenAusDaten → Nummer im Klartext
     C  vorschlag_annehmen: erste Antwort ist EINE Rückfrage (Hub nicht gerufen), mit Token einmal ausgeführt, Entwurf mit Token für
        hub_entwurf_senden, ohne Token nichts gesendet, mit Token genau einmal. Gegenproben: ohne TOR_IMMER läuft annehmen sofort durch,
        Senden ohne Tor-Pflicht ginge ohne Token hinaus
     D  nachricht_antworten: Entwurf, Platzhalter im Text kommen beim Hub als Klartext an, Antwort wieder pseudonymisiert
     E  Einrichtung: Auswahlliste mit unbekanntem Feld (läuft durch), Werkzeugnamen mit hub_, Auswahl mit Rückfrage, umstellen über Vorhaben,
        eintragen mit Passwort abgewiesen vor dem Hub, sicherer Link Zeichen für Zeichen durchgereicht
     F  Ansicht statisch: keine externen Quellen, eine innerHTML-Stelle, Kundentext ohne – und ;, nur feste Schlüssel, resources/read
     G  Ansicht im echten Chrome (eigenes Profil, Host nachgebaut): vier Darstellungen, Auswahl übernehmen und Annehmen gehen nur als
        Nachricht in den Chat, keine waagrechte Rolle bei 390 px. Bilder nach Dateien/MCP/v6570/
     L  --live NUR Staging: echter Code im Container, echtes Konto nur lesend, nachgebauter Hub (tools/mcp-hub-assistent-pruefen.live.cjs)
   Aufruf:  node tools/mcp-hub-assistent-pruefen.mjs [--ohne-browser] [--live]     RC=0 sauber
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
const HUB = require(B('services/mcpHub.js'));
const MK = require(B('services/mcp/makler.js'));
const HA = require(B('services/mcp/hubAssistent.js'));
RPC._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true } }));
MK._setzeDeps({ zusatz: { flowLinienHerkunft: async () => ({ linien: ['privat'] }) } });

/* ── Nachgebauter Hub 0.49.0 ──────────────────────────────────────────── */
const KLAR = ['Paula Muster', 'paula@muster.example', '+49 171 2345678', 'Erik Beispiel', '+491605551234', 'Greta Probe'];
const LINK = 'https://hub.beispiel.example/#/zugang/eyJmIjoiZmlybWEtMSIsInUiOiJ1LTEyMzQ1Njc4OTAiLCJiIjoibWFpbCJ9.0491605551234a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2';
const plus = (tage, std) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + tage); d.setUTCHours(std - 1, 0, 0, 0); return d.toISOString(); };
let ST;
function neuerStand() {
  return {
    vorschlaege: [
      { id: 'vs_1', art: 'termin', titel: 'Besichtigung mit Paula Muster', kontakt: { name: 'Paula Muster', telefon: '+49 171 2345678', email: 'paula@muster.example' }, kanal: 'whatsapp', at: plus(0, 9),
        auszug: 'Hallo, hier ist Paula Muster. Ginge Dienstag 15 Uhr oder Mittwoch 10 Uhr?', zusammenfassung: 'Paula Muster möchte das Haus besichtigen.', status: 'offen', msgId: 'm_1',
        termin: { zweck: 'Besichtigung', dauer_min: 60, gewuenscht: [{ start: plus(2, 15), frei: false, konflikt: 'Zahnarzt' }, { start: plus(3, 10), frei: true, konflikt: '' }], alternativen: [plus(2, 17)] } },
      { id: 'vs_2', art: 'aufgabe', titel: 'Rückruf: Erik Beispiel', kontakt: { name: 'Erik Beispiel', telefon: '+491605551234', email: '' }, kanal: 'whatsapp', at: plus(0, 8),
        auszug: 'Bitte rufen Sie mich zurück, Erik', zusammenfassung: 'Rückruf gewünscht.', status: 'offen', msgId: 'm_2', termin: null }
    ],
    nachrichten: [
      { id: 'm_1', von: 'Paula Muster', nummer: '+49 171 2345678', at: plus(0, 9), text: 'Hallo, hier ist Paula Muster. Ginge Dienstag 15 Uhr oder Mittwoch 10 Uhr?', vorschlaege: ['vs_1'] },
      { id: 'm_2', von: 'Erik Beispiel', nummer: '+491605551234', at: plus(0, 8), text: 'Bitte rufen Sie mich zurück, Erik', vorschlaege: ['vs_2'] }
    ],
    entwuerfe: {}, eingetragen: [], aufgaben: [], auswahl: {}, offen: null, live: {}, eintraege: {}
  };
}
ST = neuerStand();
const HUBLOG = [], GESENDET = [];
/* wie server/mcp.js beschreiben(): readOnlyHint = lesend, destructiveHint = openWorldHint = sendet */
const wz = (name, props, lesend, sendet) => ({ name, description: 'Werkzeug ' + name, inputSchema: { type: 'object', properties: props || {}, additionalProperties: false },
  annotations: { readOnlyHint: !!lesend, destructiveHint: !!sendet, openWorldHint: !!sendet } });
const S_ = { type: 'string' }, I_ = { type: 'integer' };
let SENDEN_DESTRUKTIV = true;   /* nur die Gegenprobe schaltet es ab */
const ALLGEMEIN = () => [wz('termine', {}, true), wz('entwurf_senden', { id: S_, bestaetigt: { type: 'boolean' } }, false, SENDEN_DESTRUKTIV), wz('vorhaben_bestaetigen', { id: S_, bestaetigt: { type: 'boolean' } }, false, true)];
const VORSCHLAG = [wz('vorschlaege', { alle: { type: 'boolean' } }, true), wz('vorschlag_annehmen', { nr: I_, wann: S_, dauer_min: I_, titel: S_, ort: S_, antworten: { type: 'boolean' }, text: S_, trotzdem: { type: 'boolean' } }),
  wz('vorschlag_ablehnen', { nr: I_ }), wz('nachrichten', { stunden: I_, nur_unbeantwortet: { type: 'boolean' } }, true), wz('nachricht_antworten', { nr: I_, text: S_ })];
const BER = { type: 'string', description: 'Bereich' };
const EINRICHTUNG = [wz('einrichtung_start', {}, true), wz('einrichtung_auswahl', { auswahl: { type: 'object', additionalProperties: S_ } }), wz('einrichtung_weiter', {}, true),
  wz('einrichtung_stand', {}, true), wz('einrichtung_schritt', { schritt: S_ }, true), wz('einrichtung_bereich', { bereich: BER }, true),
  wz('einrichtung_eintragen', { bereich: BER, werte: { type: 'object', additionalProperties: S_ } }), wz('einrichtung_zugang', { bereich: BER, anbieter: S_ }),
  wz('einrichtung_pruefen', { bereich: BER }), wz('einrichtung_umstellen', { bereich: BER, anbieter: S_, modus: { type: 'string', enum: ['live', 'simulation'] } }),
  wz('einrichtung_abhaken', { schritt: S_, stand: { type: 'string', enum: ['erledigt', 'uebersprungen', 'offen'] } })];
const LISTE = () => ({ 'u-admin': ALLGEMEIN().concat(VORSCHLAG, EINRICHTUNG), 'u-mitarbeiter': ALLGEMEIN().concat(VORSCHLAG) });
const antw = (text, daten, isError) => ({ content: [{ type: 'text', text: String(text) }], ...(daten ? { structuredContent: daten } : {}), isError: !!isError });
const fehlerA = (t) => antw(t, null, true);
const vorschlagOut = (v, nr) => ({ nr, id: v.id, art: v.art, titel: v.titel, von: v.kontakt, kanal: v.kanal, datum: v.at, auszug: v.auszug, zusammenfassung: v.zusammenfassung,
  termin: v.termin, vorgang: null, status: v.status });
const FRAGEN = () => [
  { bereich: 'mail', name: 'Postfach', frage: 'Welches Postfach nutzt du für Kunden und Anfragen?', empfohlen: true, laeuft: null, gewaehlt: ST.auswahl.mail || null,
    optionen: [{ id: 'google', name: 'Google Workspace', anmeldung: 'Anmeldung beim Anbieter' }, { id: 'imap', name: 'IMAP', anmeldung: 'Passwort oder Schlüssel über sicheren Link' }, { id: 'keins', name: 'Brauche ich nicht' }] },
  { bereich: 'kalender', name: 'Kalender', frage: 'Welchen Kalender nutzt du?', empfohlen: true, laeuft: 'Google Kalender', gewaehlt: null,
    optionen: [{ id: 'google', name: 'Google Kalender', anmeldung: 'Anmeldung beim Anbieter' }, { id: 'icloud', name: 'Apple iCloud', anmeldung: 'Passwort oder Schlüssel über sicheren Link' }, { id: 'keins', name: 'Brauche ich nicht' }] },
  { bereich: 'signatur', name: 'Unterschrift', frage: 'Wie sollen Kunden unterschreiben?', empfohlen: false, laeuft: null, gewaehlt: null,
    optionen: [{ id: 'dropboxsign', name: 'Dropbox Sign', anmeldung: 'Passwort oder Schlüssel über sicheren Link' }, { id: 'keins', name: 'Brauche ich nicht' }] }];
function weiterDaten() {
  const gew = Object.keys(ST.auswahl).filter((k) => ST.auswahl[k] !== 'keins');
  if (!gew.length) return { weiter: null };
  const id = gew.find((k) => !ST.live[k]);
  if (!id) return { weiter: { fertig: gew.length, gesamt: gew.length, bereich: null } };
  return { weiter: { fertig: gew.filter((k) => ST.live[k]).length, gesamt: gew.length, bereich: id, name: id === 'mail' ? 'Postfach' : 'Unterschrift', anbieter: id === 'mail' ? 'IMAP' : 'Dropbox Sign',
    tun: ['Den Benutzer nach Server fragen und mit einrichtung_eintragen eintragen (IMAP_SERVER).', 'Passwort: einrichtung_zugang aufrufen und den sicheren Link schicken. Nie im Chat eintippen lassen.'],
    anleitung: ['Postfach-Anbieter öffnen', 'IMAP einschalten'], brauchst: ['Serveradresse', 'Benutzername'], link: 'https://hub.beispiel.example/#/admin/schnittstellen/' + id } };
}
function hubFuehren(u, name, a) {
  a = a || {};
  HUBLOG.push({ u, werkzeug: name, args: JSON.parse(JSON.stringify(a)) });
  if (name === 'vorschlaege') {
    const l = ST.vorschlaege.filter((v) => a.alle || v.status === 'offen');
    ST.liste = l.map((v) => v.id);
    return antw(l.length + ' Vorschläge aus Nachrichten:\n' + l.map((v, i) => (i + 1) + '. ' + v.titel + '. Nachricht: „' + v.auszug + '“ (' + v.kontakt.telefon + ')').join('\n') + '\n\nAnnehmen mit vorschlag_annehmen, ablehnen mit vorschlag_ablehnen.',
      { vorschlaege: l.map((v, i) => vorschlagOut(v, i + 1)) });
  }
  if (name === 'nachrichten') {
    ST.waListe = ST.nachrichten.map((m) => m.id);
    const d = { nachrichten: ST.nachrichten.map((m, i) => ({ nr: i + 1, id: m.id, von: m.von, nummer: m.nummer, datum: m.at, text: m.text, beantwortet: false, vorgang: null,
      vorschlaege: m.vorschlaege.map((id) => ST.vorschlaege.find((v) => v.id === id)).map((v) => ({ id: v.id, art: v.art, titel: v.titel, status: v.status })) })) };
    return antw(ST.nachrichten.length + ' WhatsApp-Nachrichten:\n' + ST.nachrichten.map((m, i) => (i + 1) + '. ' + m.von + ' (' + m.nummer + '): „' + m.text + '“').join('\n') + '\n\nAntworten mit nachricht_antworten (Nummer und Text).', d);
  }
  const entwurf = (ein, text) => {
    const id = 'n_' + crypto.randomBytes(4).toString('hex');
    const m = { id, kanal: 'whatsapp', an: ein.nummer, an_name: ein.von, betreff: '', text, antwort_auf: ein.id };
    ST.entwuerfe[id] = m;
    return m;
  };
  const entwurfText = (m) => 'Entwurf an ' + m.an_name + ' (' + m.an + ') per WhatsApp:\n\n' + m.text + '\n\nSenden, ändern oder verwerfen?';
  if (name === 'vorschlag_annehmen') {
    const v = ST.vorschlaege.find((x) => x.id === (ST.liste || [])[Number(a.nr) - 1]);
    if (!v) return fehlerA('Welcher Vorschlag? Erst vorschlaege aufrufen, dann die Nummer nennen.');
    if (v.status !== 'offen') return fehlerA('Dieser Vorschlag ist schon ' + v.status + '.');
    v.status = 'angenommen';
    const z = [];
    let m = null;
    if (v.art === 'termin') {
      const start = a.wann || v.termin.gewuenscht.find((g) => g.frei).start;
      ST.eingetragen.push({ titel: v.titel, start });
      z.push('Termin eingetragen: ' + v.titel + ', ' + start + '.');
      if (a.antworten !== false) { m = entwurf(ST.nachrichten.find((x) => x.id === v.msgId), a.text || 'Guten Tag ' + v.kontakt.name + ',\n\ngern bestätige ich die Besichtigung.'); z.push('', entwurfText(m)); }
    } else { ST.aufgaben.push(v.titel); z.push('Aufgabe angelegt: ' + v.titel + '.'); }
    return antw(z.join('\n'), Object.assign({ vorschlag: vorschlagOut(v, Number(a.nr)) }, m ? { entwurf: m } : {}));
  }
  if (name === 'vorschlag_ablehnen') {
    const v = ST.vorschlaege.find((x) => x.id === (ST.liste || [])[Number(a.nr) - 1]);
    if (!v) return fehlerA('Welcher Vorschlag?');
    v.status = 'abgelehnt';
    return antw('Verworfen: ' + v.titel + '.');
  }
  if (name === 'nachricht_antworten') {
    const ein = ST.nachrichten.find((x) => x.id === (ST.waListe || [])[Number(a.nr) - 1]);
    if (!ein) return fehlerA('Welche Nachricht? Erst nachrichten aufrufen, dann die Nummer nennen.');
    const m = entwurf(ein, String(a.text || ''));
    return antw(entwurfText(m), { entwurf: m });
  }
  if (name === 'entwurf_senden') {
    const m = ST.entwuerfe[a.id];
    if (!m || a.bestaetigt !== true) return fehlerA('Diesen Entwurf gibt es nicht oder er ist schon gesendet.');
    delete ST.entwuerfe[a.id]; GESENDET.push(m);
    return antw('Gesendet per WhatsApp an ' + m.an_name + '.', { gesendet: true });
  }
  if (name === 'einrichtung_start') {
    return antw('Das macht der Hub für dich:\n- Privat: alle Postfächer und Kalender an einem Ort.\n\nFragen zur Einrichtung (als Auswahl stellen):\n1. Welches Postfach?\n   Google Workspace [google] · IMAP [imap] · Brauche ich nicht [keins]\n\nDanach einrichtung_auswahl mit den Antworten aufrufen.',
      { leistung: ['Privat: alle Postfächer und Kalender an einem Ort, Termine mit Überschneidungen, Aufgaben.', 'Eingehende WhatsApp-Nachrichten liest der Hub und schlägt Termine vor.'],
        fragen: FRAGEN(), hinweis: 'Frage als Auswahlliste, je Bereich eine Antwort. Danach einrichtung_auswahl mit allen Antworten, dann einrichtung_weiter.', zukunft_feld: { neu: 'kommt erst mit 0.50' } });
  }
  if (name === 'einrichtung_auswahl') {
    Object.assign(ST.auswahl, a.auswahl || {});
    return antw('Gemerkt:\n' + Object.keys(a.auswahl || {}).map((k) => k + ': ' + a.auswahl[k]).join('\n'), Object.assign({ auswahl: ST.auswahl }, weiterDaten()));
  }
  if (name === 'einrichtung_weiter') return antw('Weiter.', weiterDaten());
  if (name === 'einrichtung_stand') return antw('Einrichtung: 1 von 9 Schritten erledigt.', { fertig: 1, gesamt: 9, schritte: [{ nr: 1, id: 'firma', titel: 'Firma', stand: 'erledigt', text: 'ok', link: null }] });
  if (name === 'einrichtung_eintragen') {
    if (Object.keys(a.werte || {}).some((k) => /PASS/.test(k))) return fehlerA('IMAP_PASS ist geheim und geht nicht über den Chat.');
    Object.assign(ST.eintraege, a.werte || {});
    return antw('Postfach: IMAP, Simulation.', { bereich: { id: a.bereich, name: 'Postfach', modus: 'simulation', aktiv: 'imap', fehlt: ['Passwort'], geprueft: null, link: 'https://hub.beispiel.example/#/admin/schnittstellen/mail', anbieter: [] } });
  }
  if (name === 'einrichtung_zugang') {
    return antw('Sicherer Link für IMAP (Postfach), 30 Minuten gültig, nur einmal: ' + LINK + '\nDort das Feld Passwort eintragen. Die Angaben gehen direkt an den Hub, nicht durch den Chat. Danach prüfe ich die Verbindung.',
      { zugang: { bereich: 'mail', anbieter: 'imap', link: LINK, gueltig_bis: plus(0, 23), felder: [{ name: 'IMAP_PASS', label: 'Passwort', eingetragen: false }] } });
  }
  if (name === 'einrichtung_pruefen') return antw('Postfach: Verbindung steht.', { pruefung: { bereich: 'mail', ok: true, text: 'Anmeldung erfolgreich' } });
  if (name === 'einrichtung_umstellen') {
    const id = 'vh:' + crypto.randomBytes(6).toString('hex');
    ST.offen = { id, args: a };
    const text = 'Postfach mit IMAP auf Echt stellen. Ab dann gehen Aufrufe wirklich an IMAP.';
    return antw(text + '\n\nSoll ich das so machen? (ja oder nein)', { vorhaben: { id, typ: 'einrichtung', text, gueltig_bis: plus(0, 23), bestaetigen_mit: 'vorhaben_bestaetigen' } });
  }
  if (name === 'vorhaben_bestaetigen') {
    if (a.bestaetigt !== true || !ST.offen || ST.offen.id !== a.id) return fehlerA('Dieses Vorhaben gibt es nicht mehr.');
    ST.live[ST.offen.args.bereich] = true; ST.offen = null;
    return antw('Postfach: IMAP, läuft echt.', { bereich: { id: 'mail', modus: 'live' } });
  }
  if (name === 'einrichtung_abhaken') return antw('Abgehakt.', { fertig: 2, gesamt: 9, schritte: [] });
  if (name === 'termine') return antw('Keine Termine.', { termine: [] });
  return fehlerA('unbekannt ' + name);
}
const GEHEIM = 'pruefer-nur-lokal-' + crypto.randomBytes(8).toString('hex');
const hubSrv = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const soll = crypto.createHmac('sha256', GEHEIM).update(req.headers['x-dp-zeit'] + '.' + b).digest('hex');
    const send = (st, x) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(x)); };
    if (req.headers['x-dp-signatur'] !== soll) return send(401, {});
    const j = JSON.parse(b), u = j.dealpilotUserId, liste = LISTE()[u];
    if (!liste) return send(404, {});
    /* über den DealPilot-Weg ohne _meta.ui (Hub 0.49.0: MIT_ANSICHT nur am direkten Connector) */
    if (j.method === 'tools/list') return send(200, { tools: liste, produkt: { schluessel: 'makler-hub', name: 'Makler-Hub', linien: [{ id: 'privat', name: 'Privat' }] } });
    send(200, hubFuehren(u, j.params.name, j.params.arguments));
  });
});
await new Promise((r) => hubSrv.listen(0, '127.0.0.1', r));
process.env.MAKLERHUB_MCP_URL = 'http://127.0.0.1:' + hubSrv.address().port + '/api/v1/dealpilot/mcp';
process.env.HUB_MCP_SECRET = GEHEIM;
delete process.env.MCP_SCHWAERZEN;
delete process.env.MCP_HUB_MIN_PLAN;

const zz = (uid, zid) => ({ user_id: uid, zugang_id: zid || 61, role: 'user', zustand: {} });
let rid = 0;
const rpc = async (uid, method, params, zid) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: ++rid, method, params: params || {} }, zz(uid, zid), 'https://app.staging.dealpilot.immo')).result;
const ruf = (uid, name, args, zid) => rpc(uid, 'tools/call', { name, arguments: args || {} }, zid);
const sc = (r) => (r && r.structuredContent) || {};
const alles = (r) => JSON.stringify(r);
const klar = (x) => { const s = typeof x === 'string' ? x : JSON.stringify(x); return KLAR.filter((k) => s.indexOf(k) >= 0); };
const hubSeit = (i) => HUBLOG.slice(i).map((x) => x.werkzeug);
const KUNDE_VERBOTEN = /[–;]/;

/* ── A · Liste ── */
console.log('A  Liste, Namen, Freigabe');
const lA = (await rpc('u-admin', 'tools/list')).tools;
const lM = (await rpc('u-mitarbeiter', 'tools/list')).tools;
const nA = lA.map((t) => t.name);
ok(HA.NAMEN.length === 16 && HA.NAMEN.every((x) => nA.indexOf('hub_' + x) >= 0), 'Admin: alle 16 Werkzeuge aus Hub 0.49.0 als hub_* in tools/list');
ok(['einrichtung_gefuehrt', 'einrichtung_speichern'].every((x) => nA.indexOf(x) >= 0) && !HA.NAMEN.some((x) => nA.indexOf(x) >= 0),
  'keine Namenskollision: DealPilots eigene einrichtung_gefuehrt/_speichern bleiben, kein Hub-Werkzeug ohne Vorsilbe');
ok(nA.length === new Set(nA).size, 'jeder Name nur einmal in tools/list (' + nA.length + ')');
ok(!lM.some((t) => /^hub_einrichtung_/.test(t.name)) && ['vorschlaege', 'nachrichten', 'vorschlag_annehmen'].every((x) => lM.some((t) => t.name === 'hub_' + x)),
  'Mitarbeiter ohne Admin: keine Einrichtung (entscheidet der Hub), Vorschläge und Nachrichten ja');
ok(HA.NAMEN.every((x) => !MK.brauchtLinie(x) && !MK.istMakler(x)), 'die neuen Werkzeuge hängen an keiner Linie und sind keine Makler-Werkzeuge (für jede Linie)');
for (const x of HA.TOR) {
  const t = lA.find((w) => w.name === 'hub_' + x);
  ok(t && t.annotations.destructiveHint === true && t.annotations.readOnlyHint === false && t.inputSchema.properties.bestaetigung && /Rückfrage/.test(t.description), 'hub_' + x + ': schreibend, durchs Tor (Token-Feld), Beschreibung nennt die Rückfrage');
}
for (const x of Object.keys(HA.ANSICHT)) {
  const t = lA.find((w) => w.name === 'hub_' + x);
  ok(t && t._meta && t._meta.ui && t._meta.ui.resourceUri === HA.UI_URI && t._meta['openai/outputTemplate'] === HA.UI_URI, 'hub_' + x + ': eigene Ansicht ' + HA.UI_URI);
}
ok(/nie Zugangsdaten im Chat/.test(lA.find((w) => w.name === 'hub_einrichtung_zugang').description) && /nicht die Einrichtung des DealPilot-Kontos/.test(lA.find((w) => w.name === 'hub_einrichtung_start').description),
  'Beschreibungen: Zugang nie im Chat, Hub-Einrichtung ist nicht die DealPilot-Einrichtung');
{
  const ini = (await rpc('u-admin', 'initialize', { protocolVersion: '2025-06-18' })).instructions;
  const iniM = (await rpc('u-mitarbeiter', 'initialize', { protocolVersion: '2025-06-18' })).instructions;
  ok(/hub_vorschlaege/.test(ini) && /hub_einrichtung_start/.test(ini) && /hub_einrichtung_zugang/.test(ini) && /hub_vorschlaege/.test(iniM) && !/hub_einrichtung_start/.test(iniM), 'Anleitung: Vorschläge für alle, Einrichtung nur, wo der Hub sie liefert');
  const rl = (await rpc('u-admin', 'resources/list')).resources;
  const rd = (await rpc('u-admin', 'resources/read', { uri: HA.UI_URI })).contents[0];
  ok(rl.some((r) => r.uri === HA.UI_URI) && rd && rd.mimeType === 'text/html;profile=mcp-app' && rd._meta['openai/widgetDomain'] && /<!doctype html>/i.test(rd.text), 'resources/list und resources/read der Hub-Ansicht');
  const alt = (await rpc('u-admin', 'resources/read', { uri: 'ui://dealpilot/hub-v6500.html' }));
  ok(alt && alt.contents && alt.contents[0].text === rd.text, 'älterer Name der Ansicht liefert die aktuelle Fassung (ansichtAlias)');
}

/* ── B · Schwärzung ── */
console.log('B  Schwärzung');
const rV = await ruf('u-admin', 'hub_vorschlaege', {});
const eV = sc(rV);
ok(eV.art === 'hub_vorschlaege' && eV.vorschlaege.length === 2 && eV.vorschlaege[0].termin.gewuenscht.length === 2 && /Zwei Vorschläge/.test(eV.so_sagen), 'Vorschläge: Ansicht hub_vorschlaege mit Termin (frei/belegt) und so_sagen');
ok(klar(rV).length === 0, 'Vorschläge: keine Kundennamen, Nummern, Mailadressen in Text und structuredContent' + (klar(rV).length ? ' (' + klar(rV).join(', ') + ')' : ''));
ok(/^\[Name \d+\]$/.test(eV.vorschlaege[0].von.name) && /^\[Telefon \d+\]$/.test(eV.vorschlaege[0].von.telefon) && /^\[E-Mail \d+\]$/.test(eV.vorschlaege[0].von.email),
  'von: Name, Telefon, E-Mail als Platzhalter');
ok(eV.vorschlaege[0].titel.indexOf(eV.vorschlaege[0].von.name) > 0 && eV.vorschlaege[0].auszug.indexOf(eV.vorschlaege[0].von.name) > 0, 'Name ohne Signal in titel und auszug durch denselben Platzhalter ersetzt (bekannteErsetzen)');
ok(/hub_vorschlag_annehmen/.test(rV.content[0].text) && !/(?<!hub_)vorschlag_annehmen/.test(rV.content[0].text), 'Text des Hubs nennt die Werkzeuge mit hub_ (Claude ruft den richtigen Namen)');
const rN = await ruf('u-admin', 'hub_nachrichten', {});
const eN = sc(rN);
ok(eN.art === 'hub_nachrichten' && eN.nachrichten.length === 2 && klar(rN).length === 0 && /^\[Telefon \d+\]$/.test(eN.nachrichten[1].nummer) && /^\[Name \d+\]$/.test(eN.nachrichten[1].von),
  'Nachrichten: von und nummer als Platzhalter, kein Klartext');
ok(!/\bErik\b|\bPaula\b/.test(alles(rN)) && !/\bErik\b|\bPaula\b/.test(alles(rV)), 'Vorname allein („mich zurück, Erik“) ebenfalls ersetzt');
{
  /* Gegenprobe: ohne bekannteErsetzen stünde der Name ohne Signal („Besichtigung mit Paula Muster“) im Klartext */
  const S = require(B('services/mcpSchwaerzen.js'));
  const echt = S.bekannteErsetzen;
  S.bekannteErsetzen = (z, s) => s;
  const r = await ruf('u-admin', 'hub_vorschlaege', {}, 991);
  S.bekannteErsetzen = echt;
  ok(klar(r).indexOf('Paula Muster') >= 0, 'Gegenprobe: ohne bekannteErsetzen leckt Klartext (' + klar(r).join(', ') + ') → der Schritt trägt die Schwärzung');
  const p = HA.personenAusDaten('nachrichten', { nachrichten: [{ von: '+491605551234', nummer: '+491605551234' }, { von: 'Greta Probe', nummer: '0171/2345678' }] });
  ok(p.filter((x) => x.typ === 'Telefon').length === 3 && p.some((x) => x.typ === 'Name' && x.wert === 'Greta Probe') && HA.personenAusDaten('einrichtung_start', { vorschlaege: [{ von: { name: 'X Y' } }] }).length === 0,
    'personenAusDaten: Nummer statt Name als Telefon, Name, Einrichtung ohne Personen');
}
const rS = await ruf('u-admin', 'hub_einrichtung_start', {});
ok(/Google Workspace/.test(alles(rS)) && /Dropbox Sign/.test(alles(rS)) && !/\[Name \d+\]/.test(alles(sc(rS).fragen)), 'Einrichtung: Anbieter (Google Workspace, Dropbox Sign) bleiben lesbar, keine Namens-Platzhalter');

/* ── C · vorschlag_annehmen ── */
console.log('C  Vorschlag annehmen, Entwurf, Senden');
let i0 = HUBLOG.length;
const r1 = await ruf('u-admin', 'hub_vorschlag_annehmen', { nr: 1 });
const s1 = sc(r1);
ok(hubSeit(i0).length === 0 && s1.bestaetigung_noetig === true && s1.nicht_ausgefuehrt === true && s1.naechster_aufruf && s1.naechster_aufruf.name === 'hub_vorschlag_annehmen' && /Kalender/.test(s1.frage) && /Entwurf/.test(s1.frage),
  'erster Aufruf: Hub NICHT gerufen, EINE Rückfrage (Kalender, Antwort nur als Entwurf), naechster_aufruf mit Token');
ok(ST.eingetragen.length === 0, 'nichts eingetragen');
i0 = HUBLOG.length;
await ruf('u-admin', 'hub_vorschlag_annehmen', { nr: 1, bestaetigt: true });
ok(hubSeit(i0).length === 0 && ST.eingetragen.length === 0, 'bestaetigt ohne Token: nichts');
const r1b = await ruf('u-admin', 'hub_vorschlag_annehmen', { nr: 1 });
i0 = HUBLOG.length;
const r2 = await ruf('u-admin', sc(r1b).naechster_aufruf.name, sc(r1b).naechster_aufruf.arguments);
const s2 = sc(r2);
ok(hubSeit(i0).join() === 'vorschlag_annehmen' && ST.eingetragen.length === 1, 'mit Token: genau einmal beim Hub, Termin eingetragen (nachgebauter Kalender)');
ok(s2.entwurf && s2.naechster_aufruf && s2.naechster_aufruf.name === 'hub_entwurf_senden' && s2.naechster_aufruf.arguments.id === s2.entwurf.id && GESENDET.length === 0,
  'Ergebnis: WhatsApp-Entwurf mit naechster_aufruf hub_entwurf_senden, nichts gesendet');
ok(klar(r2).length === 0 && /^\[Telefon \d+\]$/.test(s2.entwurf.an) && /^\[Name \d+\]$/.test(s2.entwurf.an_name) && !/Paula/.test(s2.entwurf.text), 'Entwurf pseudonymisiert (an, an_name, Anrede im Text)');
i0 = HUBLOG.length;
const r3 = await ruf('u-admin', 'hub_entwurf_senden', { id: s2.entwurf.id, bestaetigt: true });
ok(hubSeit(i0).length === 0 && GESENDET.length === 0 && sc(r3).bestaetigung_noetig === true, 'entwurf_senden ohne Token: nichts gesendet, Rückfrage');
await ruf('u-admin', s2.naechster_aufruf.name, s2.naechster_aufruf.arguments);
ok(GESENDET.length === 1 && GESENDET[0].an === '+49 171 2345678' && /Paula Muster/.test(GESENDET[0].text), 'mit Token aus dem Entwurf: genau einmal gesendet, beim Hub im Klartext (nachgebaut, keine echte WhatsApp)');
await ruf('u-admin', s2.naechster_aufruf.name, s2.naechster_aufruf.arguments);
ok(GESENDET.length === 1, 'derselbe Token ein zweites Mal: nichts');
{
  /* Gegenprobe 1: ohne TOR_IMMER für vorschlag_annehmen ginge der Aufruf ohne Rückfrage durch */
  await ruf('u-admin', 'hub_vorschlaege', {});
  delete HUB.TOR_IMMER.vorschlag_annehmen;
  const vorher = ST.aufgaben.length;
  await ruf('u-admin', 'hub_vorschlag_annehmen', { nr: 1 });
  HUB.TOR_IMMER.vorschlag_annehmen = true;
  ok(ST.aufgaben.length === vorher + 1, 'Gegenprobe: ohne TOR_IMMER legt vorschlag_annehmen sofort an (würde ROT), TOR_IMMER trägt die Rückfrage');
  /* Gegenprobe 2: entwurf_senden ohne Tor-Pflicht (weder TOR_IMMER noch destructiveHint) ginge ohne Token hinaus */
  const rA = await ruf('u-admin', 'hub_nachrichten', {});
  const e = sc(await ruf('u-admin', 'hub_nachricht_antworten', { nr: 2, text: 'Guten Tag ' + sc(rA).nachrichten[1].von + ', ich rufe gleich an.' }));
  delete HUB.TOR_IMMER.entwurf_senden; SENDEN_DESTRUKTIV = false; HUB._leeren();
  const g = GESENDET.length;
  await ruf('u-admin', 'hub_entwurf_senden', { id: e.entwurf.id, bestaetigt: true });
  ok(GESENDET.length === g + 1, 'Gegenprobe: ohne Tor-Pflicht ginge entwurf_senden ohne Token hinaus (würde ROT), TOR_IMMER schützt auch, wenn der Hub sendet nicht markiert');
  HUB.TOR_IMMER.entwurf_senden = true; SENDEN_DESTRUKTIV = true; HUB._leeren();
}
i0 = HUBLOG.length;
await ruf('u-admin', 'hub_vorschlaege', {});
const rAb = await ruf('u-admin', 'hub_vorschlag_ablehnen', { nr: 1 });
ok(hubSeit(i0).join() === 'vorschlaege' && /verwerfen/.test(sc(rAb).frage) && /nichts geschickt/.test(sc(rAb).frage), 'vorschlag_ablehnen: erst Rückfrage, Hub nicht gerufen');

/* ── D · nachricht_antworten ── */
console.log('D  Antwort auf eine WhatsApp');
{
  const rN2 = await ruf('u-admin', 'hub_nachrichten', {});
  const erik = sc(rN2).nachrichten[1].von;
  i0 = HUBLOG.length;
  const r = await ruf('u-admin', 'hub_nachricht_antworten', { nr: 2, text: 'Guten Tag ' + erik + ', ich rufe Sie heute um 16 Uhr an.' });
  const h = HUBLOG[i0];
  ok(h && h.werkzeug === 'nachricht_antworten' && h.args.text === 'Guten Tag Erik Beispiel, ich rufe Sie heute um 16 Uhr an.', 'Platzhalter im Text kommen beim Hub im Klartext an');
  ok(sc(r).entwurf && sc(r).naechster_aufruf.name === 'hub_entwurf_senden' && klar(r).length === 0 && sc(r).entwurf.text.indexOf(erik) >= 0, 'Entwurf mit Token für hub_entwurf_senden, zurück pseudonymisiert');
  const g = GESENDET.length;
  await ruf('u-admin', 'hub_entwurf_senden', { id: sc(r).entwurf.id, bestaetigt: true });
  ok(GESENDET.length === g, 'ohne Token nicht gesendet');
}

/* ── E · Einrichtung ── */
console.log('E  Einrichtung');
{
  const e = sc(rS);
  ok(e.art === 'hub_einrichtung' && e.fragen.length === 3 && e.leistung.length === 2 && e.zukunft_feld && e.zukunft_feld.neu === 'kommt erst mit 0.50', 'start: Auswahlliste, Leistung, unbekanntes Feld läuft still durch');
  ok(/hub_einrichtung_auswahl/.test(e.hinweis_hub) && /hub_einrichtung_auswahl/.test(rS.content[0].text) && e.fragen[0].bereich === 'mail' && e.fragen[0].optionen[0].id === 'google',
    'Werkzeugnamen im Text mit hub_, Kennungen (bereich, id) unverändert');
  i0 = HUBLOG.length;
  const ra = await ruf('u-admin', 'hub_einrichtung_auswahl', { auswahl: { mail: 'imap', kalender: 'keins', signatur: 'dropboxsign' } });
  ok(hubSeit(i0).length === 0 && /Postfach: imap/.test(sc(ra).frage) && /Kalender: brauche ich nicht/.test(sc(ra).frage) && /Simulation/.test(sc(ra).frage), 'auswahl: erst EINE Rückfrage mit der Auswahl je Bereich, Hub nicht gerufen');
  const rb = await ruf('u-admin', sc(ra).naechster_aufruf.name, sc(ra).naechster_aufruf.arguments);
  const eb = sc(rb);
  ok(hubSeit(i0).join() === 'einrichtung_auswahl' && ST.auswahl.mail === 'imap' && eb.art === 'hub_einrichtung' && eb.weiter.bereich === 'mail' && eb.auswahl.signatur === 'dropboxsign',
    'mit Token: Auswahl beim Hub, Ansicht mit Auswahl und nächstem Schritt');
  ok(eb.auswahl.mail === 'imap' && sc(ra).vorschau.argumente.auswahl.mail === 'imap' && !/\[E-Mail/.test(alles(rb)) && !/\[E-Mail/.test(alles(ra)),
    'Bereich „mail“ ist keine Mailadresse: imap bleibt imap (Rückfrage und Ergebnis), kein [E-Mail n]');
  {
    const g = HA.auswahlSichern({ auswahl: { mail: 'imap' }, vorschau: { argumente: { auswahl: { mail: 'imap' } } }, email: 'x@y.example', andere: { auswahl: { mail: 'kunde@x.example' } } });
    ok(g.x.auswahl !== undefined && typeof g.x.auswahl === 'string' && g.x.email === 'x@y.example' && typeof g.x.andere.auswahl === 'object' && g.zurueck(g.x).vorschau.argumente.auswahl.mail === 'imap',
      'auswahlSichern: nur Kennungen gesichert, eine echte Mailadresse unter auswahl geht weiter in die Schwärzung');
  }
  ok(eb.weiter.tun.every((t) => !/(?<!hub_)einrichtung_(eintragen|zugang)/.test(t)) && /hub_einrichtung_zugang/.test(eb.weiter.tun.join(' ')) && /schnittstellen\/mail$/.test(eb.weiter.link), 'weiter.tun mit hub_-Namen, Link unverändert');
  /* Passwort nie über den Chat */
  i0 = HUBLOG.length;
  const rp = await ruf('u-admin', 'hub_einrichtung_eintragen', { bereich: 'mail', werte: { IMAP_SERVER: 'imap.beispiel.example', IMAP_PASSWORT: 'Geheim123!' } });
  ok(rp.isError === true && hubSeit(i0).length === 0 && /nie über den Chat/.test(alles(rp)) && /hub_einrichtung_zugang/.test(alles(rp)) && !/Geheim123/.test(alles(rp)), 'eintragen mit Passwort: vor Tor und Hub abgewiesen, Wert nicht zurückgegeben, Weg über den sicheren Link');
  ok(['smtp_pass', 'API_KEY', 'client_secret', 'Schluessel', 'PIN', 'token'].every((k) => HA.argsSperre('einrichtung_eintragen', { werte: { [k]: 'x' } })) && HA.argsSperre('einrichtung_eintragen', { werte: { IMAP_SERVER: '-----BEGIN PRIVATE KEY-----' } })
    && !HA.argsSperre('einrichtung_eintragen', { werte: { IMAP_SERVER: 'imap.x', IMAP_USER: 'info', IMAP_PORT: '993' } }), 'argsSperre: geheime Feldnamen und Schlüssel-Werte gesperrt, Server/Benutzer/Port frei');
  const rq = await ruf('u-admin', 'hub_einrichtung_eintragen', { bereich: 'mail', werte: { IMAP_SERVER: 'imap.beispiel.example' } });
  ok(hubSeit(i0).length === 0 && sc(rq).bestaetigung_noetig === true && /IMAP_SERVER = imap\.beispiel\.example/.test(sc(rq).frage), 'eintragen ohne Geheimnis: erst Rückfrage mit den Angaben');
  await ruf('u-admin', sc(rq).naechster_aufruf.name, sc(rq).naechster_aufruf.arguments);
  ok(ST.eintraege.IMAP_SERVER === 'imap.beispiel.example', 'mit Token eingetragen');
  /* sicherer Link */
  const rz = await ruf('u-admin', 'hub_einrichtung_zugang', { bereich: 'mail' });
  const ez = sc(rz);
  ok(ez.art === 'hub_zugang' && ez.zugang.link === LINK && rz.content[0].text.indexOf(LINK) >= 0, 'zugang: signierter Link Zeichen für Zeichen durchgereicht (structuredContent und Text)');
  ok(/nie in den Chat/.test(ez.hinweis) && !('wert' in ez.zugang.felder[0]) && ez.zugang.felder[0].label === 'Passwort', 'zugang: Hinweis, Feld nur mit Bezeichnung, kein Wert');
  /* umstellen über Vorhaben des Hubs */
  i0 = HUBLOG.length;
  const ru = await ruf('u-admin', 'hub_einrichtung_umstellen', { bereich: 'mail', modus: 'live' });
  ok(hubSeit(i0).join() === 'einrichtung_umstellen' && !ST.live.mail && sc(ru).naechster_aufruf && sc(ru).naechster_aufruf.name === 'hub_vorhaben_bestaetigen' && /Echt/.test(sc(ru).frage),
    'umstellen: Vorhaben des Hubs, Token für hub_vorhaben_bestaetigen, noch nichts live');
  await ruf('u-admin', 'hub_vorhaben_bestaetigen', { id: sc(ru).naechster_aufruf.arguments.id, bestaetigt: true });
  ok(!ST.live.mail, 'vorhaben_bestaetigen ohne Token: nichts');
  const ru2 = await ruf('u-admin', 'hub_einrichtung_umstellen', { bereich: 'mail', modus: 'live' });
  await ruf('u-admin', sc(ru2).naechster_aufruf.name, sc(ru2).naechster_aufruf.arguments);
  ok(ST.live.mail === true, 'mit Token: live (nachgebaut)');
  const rw = sc(await ruf('u-admin', 'hub_einrichtung_weiter', {}));
  ok(rw.art === 'hub_einrichtung' && rw.weiter.bereich === 'signatur' && rw.weiter.fertig === 1 && /1 von 2/.test(rw.so_sagen), 'weiter: nächster Bereich, Fortschritt im so_sagen');
}

/* ── F · Ansicht statisch ── */
console.log('F  Ansicht statisch');
const html = HA.uiHtml();
const roh = fs.readFileSync(B('services/mcp/ui/hub.html'), 'utf8');
ok(!/<script[^>]+src=|<link[^>]+href=|@import|url\(\s*['"]?https?:|src="https?:/.test(html), 'keine externen Skripte, Schriften, Bilder');
ok((roh.match(/innerHTML\s*=/g) || []).length === 1 && /function setzen\(el, h\) \{ if \(el\) el\.innerHTML = h; \}/.test(roh), 'eine innerHTML-Stelle in setzen()');
{
  const skript = roh.slice(roh.indexOf('<script>'));
  const kunde = (skript.match(/'[^'\n]*'/g) || []).join(' ').replace(/'(?:&amp;|&lt;|&gt;|&quot;|&#39;)'/g, '');
  ok(!KUNDE_VERBOTEN.test(kunde), 'Kundentext der Ansicht ohne – und ;');
  const texte = Object.values(HA.TEXT).join(' ') + ' ' + lA.filter((t) => HA.ist(t.name.replace(/^hub_/, ''))).map((t) => t.description.replace(/^Makler-Hub: Werkzeug \S+/, '')).join(' ')
    + ' ' + HA.TOR.map((x) => HA.torFrage('hub_' + x, { nr: 2, auswahl: { mail: 'imap' }, werte: { A: 'b' }, schritt: 'mail', bereich: 'mail' })).join(' ');
  ok(!KUNDE_VERBOTEN.test(texte), 'Texte aus hubAssistent.js (TEXT, Beschreibungen, Rückfragen) ohne – und ;');
  const schluessel = ['fragen', 'leistung', 'auswahl', 'weiter', 'zugang', 'vorschlaege', 'nachrichten'];
  ok(schluessel.every((k) => new RegExp('e\\.' + k + '\\b').test(skript)), 'Ansicht liest die festen Schlüssel (' + schluessel.join(', ') + ')');
  ok(!/tools\/call[^\n]*(annehmen|ablehnen|auswahl|antworten|senden)/.test(skript) && /function laden\(k\)/.test(skript) && /werkzeug\(name, \{\}\)/.test(skript), 'Ansicht ruft nur lesende Werkzeuge ohne Argumente, Schreibendes nur über nachricht()');
}

/* ── G · Ansicht im Browser ── */
async function browserTeil() {
  console.log('G  Ansicht im echten Chrome (eigenes Profil, nachgebauter Host)');
  const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  if (!CHROME) return ok(false, 'Chrome nicht gefunden (mit --ohne-browser überspringen)');
  ST = neuerStand();
  await ruf('u-admin', 'hub_vorschlaege', {});
  const HOST = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#e8e4da}iframe{display:block;width:100%;border:0;height:600px}</style></head><body>
<iframe id="f" src="/view.html"></iframe><script>
const q=new URLSearchParams(location.search);const f=document.getElementById('f');window.__aufrufe=[];window.__chat=[];window.__links=[];
const start=JSON.parse(q.get('start'));
window.addEventListener('message',async(ev)=>{const m=ev.data;if(!m||m.jsonrpc!=='2.0'||ev.source!==f.contentWindow)return;
const antw=(r)=>f.contentWindow.postMessage({jsonrpc:'2.0',id:m.id,result:r},'*');
if(m.method==='ui/initialize')return antw({protocolVersion:'2026-01-26',hostContext:{theme:q.get('thema')||'light'},hostInfo:{name:'pruefer'},hostCapabilities:{}});
if(m.method==='ui/notifications/size-changed'){f.style.height=m.params.height+'px';return;}
if(m.method==='tools/call'){window.__aufrufe.push(m.params);if(m.params.name==='ansicht_rueckmeldung')return antw({content:[{type:'text',text:'ok'}]});const r=await fetch('/rpc',{method:'POST',body:JSON.stringify(m.params)}).then((x)=>x.json());return antw(r);}
if(m.method==='ui/open-link'){window.__links.push(m.params.url);return antw({});}
if(m.method==='ui/message'){window.__chat.push(m.params);return antw({});}});
f.addEventListener('load',async()=>{const r=await fetch('/rpc',{method:'POST',body:JSON.stringify(start)}).then((x)=>x.json());
setTimeout(()=>f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:r},'*'),80);});
</script></body></html>`;
  const web = http.createServer((req, res) => {
    if (req.url.startsWith('/host.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HOST); }
    if (req.url === '/view.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HA.uiHtml()); }
    if (req.url.startsWith('/rpc')) {
      let b = ''; req.on('data', (c) => { b += c; }); req.on('end', async () => {
        const p = JSON.parse(b); const rr = await ruf('u-admin', p.name, p.arguments);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(rr));
      }); return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((rs) => web.listen(0, '127.0.0.1', rs));
  const basis = 'http://127.0.0.1:' + web.address().port;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-chrome-'));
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
  const titel = () => js(`(()=>{try{const h=${V}.querySelector('h1');return h?h.textContent:''}catch(e){return ''}})()`);
  async function laden(breite, start, thema) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: breite, height: 900, deviceScaleFactor: 1, mobile: breite < 500 });
    await cdp('Page.navigate', { url: basis + '/host.html?start=' + encodeURIComponent(JSON.stringify(start)) + (thema ? '&thema=' + thema : '') });
    return bis(async () => /Vorschläge|WhatsApp|einrichten|Sicherer Link/.test(await titel() || ''));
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
  const ordner = path.join(WURZEL, 'Dateien', 'MCP', 'v6570');
  fs.mkdirSync(ordner, { recursive: true });
  const STARTS = { vorschlaege: { name: 'hub_vorschlaege', arguments: {} }, nachrichten: { name: 'hub_nachrichten', arguments: {} }, einrichtung: { name: 'hub_einrichtung_start', arguments: {} },
    zugang: { name: 'hub_einrichtung_zugang', arguments: { bereich: 'mail' } } };
  try {
    for (const [k, st] of Object.entries(STARTS)) {
      ok(await laden(1280, st), 'Ansicht ' + k + ' lädt im nachgebauten Host');
      const t = await text();
      ok(klar(t).length === 0, k + ': keine Klarnamen, Nummern oder Mailadressen sichtbar');
      ok(!KUNDE_VERBOTEN.test(t), k + ': sichtbarer Text ohne – und ;');
      for (const b of [1280, 390]) { if (b !== 1280) await laden(b, st); ok(await breiteOk(), k + ' ' + b + ' px: keine waagrechte Rolle der Seite'); ok((await bild(path.join(ordner, 'hub-' + k + '-' + b + '.png'), b)) > 8000, 'Bild ' + k + ' ' + b + ' px'); }
      await laden(390, st, 'dark'); ok((await bild(path.join(ordner, 'hub-' + k + '-390-dunkel.png'), 390)) > 8000, 'Bild ' + k + ' 390 px dunkel');
    }
    await laden(1280, STARTS.vorschlaege);
    ok(/\[Name \d+\]/.test(await text()) && /belegt \(Zahnarzt\)/.test(await text()) && await js(`${V}.querySelectorAll('button.zeit.frei').length`) === 1, 'Vorschläge: Platzhalter, belegte Zeit mit Grund, freie Zeit als Knopf');
    let vor = JSON.parse(await js('JSON.stringify(window.__aufrufe)')).filter((x) => x.name !== 'ansicht_rueckmeldung').length;
    await klick('button.zeit.frei');
    await schlaf(300);
    let chat = JSON.parse(await js('JSON.stringify(window.__chat)'));
    let auf = JSON.parse(await js('JSON.stringify(window.__aufrufe)')).filter((x) => x.name !== 'ansicht_rueckmeldung');
    const msg = (c) => (Array.isArray(c.content) ? c.content[0] : c.content).text;
    ok(chat.length === 1 && /Vorschlag Nr\. 1/.test(msg(chat[0])) && /hub_vorschlag_annehmen mit nr 1 und wann \d{4}-\d\d-\d\dT\d\d:\d\d/.test(msg(chat[0])) && auf.length === vor,
      'Klick auf freie Zeit: Auftrag mit nr und wann als Nachricht in den Chat, kein Werkzeugaufruf');
    await laden(1280, STARTS.einrichtung);
    ok(await js(`${V}.querySelectorAll('.frage').length`) === 3 && await js(`${V}.querySelector('button[data-uebernehmen]').disabled`) === true && /Google Workspace/.test(await text()), 'Einrichtung: drei Fragen als Auswahl, Übernehmen erst nach einer Wahl');
    await js(`(()=>{const d=${V};const a=d.querySelector('input[data-bereich="mail"][value="imap"]');a.click();const b=d.querySelector('input[data-bereich="signatur"][value="keins"]');b.click();return true})()`);
    await schlaf(100);
    const knopfT = await js(`${V}.querySelector('button[data-uebernehmen]').textContent+' / '+${V}.querySelectorAll('input:checked').length`);
    ok(/\(2\)/.test(knopfT), 'zwei Bereiche gewählt, Knopf zählt mit (' + knopfT + ')');
    vor = JSON.parse(await js('JSON.stringify(window.__aufrufe)')).filter((x) => x.name !== 'ansicht_rueckmeldung').length;
    await klick('button[data-uebernehmen]');
    await schlaf(300);
    chat = JSON.parse(await js('JSON.stringify(window.__chat)'));
    auf = JSON.parse(await js('JSON.stringify(window.__aufrufe)')).filter((x) => x.name !== 'ansicht_rueckmeldung');
    ok(chat.length === 1 && /hub_einrichtung_auswahl/.test(msg(chat[0])) && /"mail":"imap"/.test(msg(chat[0])) && /"signatur":"keins"/.test(msg(chat[0])) && auf.length === vor && !ST.auswahl.signatur,
      'Auswahl übernehmen: nur als Nachricht in den Chat ({auswahl}), kein Werkzeugaufruf, beim Hub nichts gewählt');
    await laden(1280, STARTS.zugang);
    await klick('button[data-link]');
    await schlaf(300);
    const links = JSON.parse(await js('JSON.stringify(window.__links)'));
    ok(links.length === 1 && links[0] === LINK && /nie durch den Chat/.test(await text()), 'Zugang: Knopf öffnet genau den sicheren Link (ui/open-link), Hinweis auf Eingabe nur im Hub');
  } finally { try { ch.kill(); } catch (e) { /* weg */ } web.close(); }
}
if (!process.argv.includes('--ohne-browser')) await browserTeil();

/* ── L · --live NUR Staging: echter Code im Image, echtes Konto (nur lesend), nachgebauter Hub im Container-Prozess ── */
if (process.argv.includes('--live')) {
  console.log('L  Staging im Container (echtes Konto, nachgebauter Hub, nichts geschrieben)');
  const { spawnSync } = await import('node:child_process');
  const rr = spawnSync('ssh', ['root@116.203.214.11', 'docker exec -i -w /app dealpilot-backend node -'], { input: fs.readFileSync(path.join(WURZEL, 'tools', 'mcp-hub-assistent-pruefen.live.cjs'), 'utf8'), encoding: 'utf8', timeout: 180000 });
  const zeilen = String(rr.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
  if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(rr.stderr || rr.stdout).trim().slice(0, 400));
  for (const l of zeilen) { if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; } ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1)); }
  if (!/^ENDE/m.test(String(rr.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende');
}

hubSrv.close();
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
