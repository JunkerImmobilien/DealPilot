#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-gefuehrt-pruefen.mjs — v6080 · geführte Eingabe über den Connector (services/mcp/gefuehrt.js)
   Ohne Datenbank. Die Führung selbst ist ECHT (services/fuehrungService.js mit generated/frontend-konstanten.json, also die
   Blöcke, Fragen, Felder und Auswahlwerte der App), das Tor ist ECHT (mcpWerkzeuge.aufrufen, bestaetigung.js). Ersetzt sind nur
   Datenbank, Vorgaben und Rechenkern sowie die Ausführung schreibender Werkzeuge (Prüfer-Haken), gezählt wird, ob geschrieben wird.
   A  Werkzeug und Prompt   B  Spiegel der App (Reihenfolge, Fragen, Auswahlwerte, Einheiten)   C  Antworten prüfen
   D  neues Objekt: sammeln, EINE Rückfrage am Ende mit allen Werten   E  vorhandenes Objekt: Rückfrage je Block über felder_aendern
   F  Überspringen, Pflicht, Kennzahlen   G  Hub: Token nicht im Text   H  Gegenproben   I  v6240 Ansicht (eingabe.js, ui/eingabe.html)
   Aufruf: node tools/mcp-gefuehrt-pruefen.mjs [--live]     RC=0 sauber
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
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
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
const G = require(B('services/mcp/gefuehrt.js'));
const F = require(B('services/fuehrungService.js'));
const PR = require(B('services/mcp/prompts.js'));
const KANAL = require(B('services/mcpKanal.js'));
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
KANAL._setzePlanLeser(async () => ({ plan_id: 'pro', plan_features: ALLE }));

const U1 = '11111111-1111-4111-8111-111111111111', ID1 = 'aaaaaaaa-1111-4111-8111-111111111111';
const OBJ = { [ID1]: { str: 'Musterweg', hnr: '3', plz: '12345', ort: 'Beispielstadt', objart: 'ETW', wfl: '68', kp: '189000' } };
const RECHNUNGEN = [];
let ZINS_FEHLT = false;
G._setzeDeps({
  query: async (sql, p) => (/FROM objects WHERE id = \$1 AND user_id = \$2/.test(sql) && OBJ[p[0]] && p[1] === U1 ? { rows: [{ id: p[0], seq_no: '2026-0007', data: OBJ[p[0]] }], rowCount: 1 } : { rows: [], rowCount: 0 }),
  vorgaben: { ergaenzung: async () => ({ vom_nutzer: { d1z: 3.8, d1t: 2 }, vorschlag: { gest_p: { wert: 6.5, einheit: '% vom Kaufpreis', herkunft: 'Grunderwerbsteuer (gesetzlicher Satz)' } }, fehlt: [] }) },
  flow: { profilLesen: async () => ({}), ergMitProfil: (e) => e,
    ergebnisBauen: (d) => { RECHNUNGEN.push(Object.assign({}, d));
      if (!d.kp || !d.nkm) return { ok: false, status: 422, fehlt: ['Kaufpreis', 'Miete'].filter((x, i) => !(i ? d.nkm : d.kp)) };
      const fehlt = [].concat(ZINS_FEHLT && !d.d1z ? ['Zinssatz und Tilgung'] : [], d.hg_nul ? [] : ['Hausgeld bzw. Bewirtschaftungskosten']);
      const sc = fehlt.length ? null : 63;
      return { ok: true, ergebnis: { kennzahlen: { bruttorendite: 5.33, cashflow_vor_steuer_monat: -40 }, quickcheck: { score: sc, stufe: sc ? 'SOLIDE' : null, fehlt: fehlt } } }; } }
});
/* schreibende Ausführung: gezählt; Vorschau: das Tor rechnet keine eigene (Prüfer-Haken liefert null) */
const AUS = [];
W._setzeAusfuehrer(async (ctx, name, a, modus) => { if (W.finde(name).stufe === 'lesen') return W.finde(name).fn(ctx, a); if (modus === 'vorschau') return null; AUS.push({ name, a: JSON.parse(JSON.stringify(a)) }); return { ok: true, id: 'neu-1' }; });
const BASIS = 'https://app.staging.dealpilot.immo';
const ctx = () => ({ userId: U1, zugangId: 7, kanal: 'mcp', basis: BASIS, merkeObjekt() {} });

/* ── A ── */
console.log('A  Werkzeug und Prompt');
const t = W.liste().find((x) => x.name === 'objekt_gefuehrt');
ok(t && W.finde('objekt_gefuehrt').stufe === 'lesen' && t.annotations.readOnlyHint === true && /Wann nehmen/.test(t.description) && /Wann nicht/.test(t.description), 'objekt_gefuehrt: lesen, schreibt selbst nie, Wann nehmen / Wann nicht');
const pg = PR.holen('objekt_gefuehrt_erfassen', {});
ok(pg && /objekt_gefuehrt/.test(pg.messages[0].content.text) && /ueberspringen/.test(pg.messages[0].content.text) && /erst nach meinem Ja/.test(pg.messages[0].content.text), 'Prompt „Objekt geführt erfassen“ mit Ablauf');
ok(PR.liste().some((p) => p.name === 'objekt_gefuehrt_erfassen' && p.title === 'Objekt geführt erfassen'), 'Prompt in prompts/list');
PR._setzeFinde(() => null); const ohneFV = PR.holen('objekt_gefuehrt_erfassen', {}).messages[0].content.text; PR._setzeFinde((x) => x === 'feld_vorschlag' ? {} : W.finde(x));
const mitFV = PR.holen('objekt_gefuehrt_erfassen', {}).messages[0].content.text; PR._setzeFinde(null);
ok(PR.ERWAEHNT.indexOf('objekt_gefuehrt') >= 0 && ohneFV.indexOf('feld_vorschlag') < 0 && mitFV.indexOf('feld_vorschlag') >= 0, 'feld_vorschlag nur erwähnt, wenn es das Werkzeug gibt (anderer Strang v6070)');

/* ── B ── */
console.log('B  Spiegel der App');
let r = await G.objekt_gefuehrt(ctx(), {});
const erst = F.luecken({}, { modus: 'anlegen' })[0];
ok(r.ok && r.schritt && r.schritt.schritt === erst.ids[0] && r.schritt.frage === erst.frage && r.schritt.pflicht === true, 'erster Schritt wie in der App: ' + r.schritt.frage);
ok(r.schritt.fragen.map((f) => f.feld).join(',') === 'plz,ort,str,hnr' && r.schritt.fragen.every((f) => f.bezeichnung && f.einheit), 'Felder mit Bezeichnung und Einheit: ' + r.schritt.fragen.map((f) => f.bezeichnung).join(', '));
r = await G.objekt_gefuehrt(ctx(), { antworten: { plz: '12345', ort: 'Beispielstadt', str: 'Musterweg', hnr: '3' } });
const objart = r.schritt.fragen.find((f) => f.feld === 'objart');
ok(r.schritt.schritt === 'objart' && objart && objart.erlaubte_werte.length === F.feld('objart').optionen.length && objart.erlaubte_werte.some((o) => o.wert === 'ETW' && /Eigentumswohnung/.test(o.text)),
  'zweiter Schritt Art und Größe, Objektart mit den ' + objart.erlaubte_werte.length + ' Auswahlwerten der App');
ok(r.schritt.fragen.find((f) => f.feld === 'wfl').einheit === 'm²', 'Wohnfläche in m²');
const k = JSON.parse(lies('backend/src/generated/frontend-konstanten.json'));
ok(k.daten.fragen.length >= 20 && k.daten.etappen.length >= 6, 'Quelle: frontend-konstanten.json aus den Frontend-Dateien (' + k.daten.fragen.length + ' Blöcke, ' + k.daten.etappen.length + ' Etappen)');

/* ── C ── */
console.log('C  Antworten prüfen');
ok(G.pruefeAntwort('objart', 'Eigentumswohnung').wert === 'ETW' && G.pruefeAntwort('objart', 'mfh').wert === 'MFH', 'Auswahl: Klartext und Kürzel werden zum Wert');
const sch = G.pruefeAntwort('objart', 'Schloss');
ok(sch.fehler && sch.erlaubte_werte && sch.erlaubte_werte.length > 5, 'unbekannte Auswahl abgewiesen, mit erlaubten Werten');
ok(G.pruefeAntwort('kp', '189.000 €').wert === '189000' && G.pruefeAntwort('d1z', '3,8').wert === '3,8' && G.pruefeAntwort('kp', 'viel').fehler, 'Zahlen: deutsch gelesen, Text abgewiesen');
ok(G.pruefeAntwort('baujahr', '85').fehler && G.pruefeAntwort('baujahr', '1985').wert === '1985', 'Baujahr nur vierstellig');
ok(G.pruefeAntwort('kaufdat', '01.03.2027').wert === '2027-03-01' && G.pruefeAntwort('kaufdat', 'März').fehler, 'Datum TT.MM.JJJJ');
ok(G.pruefeAntwort('gibtsnicht', '1').fehler && G.pruefeAntwort('d1z', '150').fehler, 'unbekanntes Feld und Prozent über 100 abgewiesen');
r = await G.objekt_gefuehrt(ctx(), { antworten: { objart: 'Burg' } });
ok(r.abgewiesen && r.abgewiesen[0].feld === 'objart' && !r.angenommen, 'ungültige Antwort steht unter abgewiesen, nichts angenommen');

/* ── D ── */
console.log('D  neues Objekt: sammeln, am Ende eine Rückfrage');
const SAMMEL = { plz: '12345', ort: 'Beispielstadt', str: 'Musterweg', hnr: '3', objart: 'ETW', wfl: '68', zimmer: '2', baujahr: '1985', kp: '189000', nkm: '720' };
AUS.length = 0;
r = await G.objekt_gefuehrt(ctx(), { antworten: SAMMEL });
ok(r.gesammelt && r.gesammelt.kp === '189000' && !r.speichern && !r.pflicht_erfasst && r.schritt.schritt === 'hg_ul', 'Etappe 1 erfasst, ohne Score fehlt die Bewirtschaftung: nächster Pflichtschritt ' + r.schritt.schritt + ', noch keine Rückfrage');
ok(r.kennzahlen && r.kennzahlen.gerechnet && r.kennzahlen.score === null && r.kennzahlen.fehlt_fuer_score, 'Kennzahlen schon da, Score fehlt (nichts angenommen)');
r = await G.objekt_gefuehrt(ctx(), { antworten: Object.assign({}, SAMMEL, { hg_ul: '900', hg_nul: '600' }) });
ok(r.pflicht_erfasst && r.kennzahlen.score === 63 && r.kennzahlen.stufe === 'SOLIDE', 'Pflicht erfasst: Kennzahlen mit Deal-Score');
ok(r.speichern && r.speichern.werkzeug === 'objekt_anlegen' && r.bestaetigung_noetig && /^dpb[a-z]{40}$/.test(r.naechster_aufruf.arguments.bestaetigung) && AUS.length === 0,
  'EINE Rückfrage über objekt_anlegen mit Einmal-Token, nichts angelegt');
ok(r.naechster_aufruf.arguments.felder && Object.keys(r.naechster_aufruf.arguments.felder).length === 12 && r.naechster_aufruf.arguments.felder.hg_nul === '600', 'Vorschau aller 12 Werte im naechster_aufruf');
const z = { user_id: U1, zugang_id: 7, kanal: 'mcp', zustand: {} };
const a1 = (await W.aufrufen(z, r.naechster_aufruf.name, r.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(a1.ok === true && AUS.length === 1 && AUS[0].name === 'objekt_anlegen' && AUS[0].a.felder.kp === '189000', 'nach dem Ja: genau einmal angelegt mit den gezeigten Werten');
const a2 = (await W.aufrufen(z, r.naechster_aufruf.name, r.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(a2.ok !== true && AUS.length === 1, 'derselbe Token zweimal: nicht ausgeführt');
const geaendert = JSON.parse(JSON.stringify(r.naechster_aufruf.arguments)); geaendert.felder.kp = '1';
const a3 = (await W.aufrufen(z, 'objekt_anlegen', geaendert, BASIS)).ergebnis;
ok(a3.ok !== true && AUS.length === 1, 'Token mit geänderten Werten: nicht ausgeführt');

/* ── E ── */
console.log('E  vorhandenes Objekt: Rückfrage je Block');
AUS.length = 0;
r = await G.objekt_gefuehrt(ctx(), { id: ID1 });
ok(r.objekt_id === ID1 && r.objektnummer === '2026-0007' && r.schritt && r.schritt.fragen.every((f) => f.feld !== 'kp'), 'offene Schritte des Objekts, Kaufpreis steht schon (' + r.schritt.schritt + ')');
r = await G.objekt_gefuehrt(ctx(), { id: ID1, antworten: { baujahr: '1985', nkm: '720' } });
ok(r.speichern && r.speichern.werkzeug === 'felder_aendern' && r.naechster_aufruf.arguments.id === ID1 && JSON.stringify(r.naechster_aufruf.arguments.felder) === JSON.stringify({ baujahr: '1985', nkm: '720' }) && AUS.length === 0,
  'Rückfrage über felder_aendern nur mit den neuen Antworten, nichts geschrieben');
const b1 = (await W.aufrufen(z, r.naechster_aufruf.name, r.naechster_aufruf.arguments, BASIS)).ergebnis;
ok(b1.ok === true && AUS.length === 1 && AUS[0].name === 'felder_aendern', 'nach dem Ja: felder_aendern genau einmal');
r = await G.objekt_gefuehrt(ctx(), { id: 'bbbbbbbb-1111-4111-8111-111111111111' });
ok(r.ok === false && r.gefunden === false, 'fremdes oder unbekanntes Objekt: nicht gefunden');

/* ── F ── */
console.log('F  Überspringen, Vorgaben');
r = await G.objekt_gefuehrt(ctx(), { antworten: SAMMEL, ueberspringen: ['hg_ul'] });
ok(r.pflicht_erfasst && r.schritt && r.schritt.schritt !== 'hg_ul' && r.speichern && r.kennzahlen.score === null, 'Bewirtschaftung übersprungen: Pflicht gilt als beantwortet, Score bleibt leer (nichts angenommen)');
r = await G.objekt_gefuehrt(ctx(), { antworten: SAMMEL, schritt: 'ek' });
const d1z = r.schritt.fragen.find((f) => f.feld === 'd1z');
ok(r.schritt.schritt === 'ek' && d1z && d1z.vorgabe_aus_profil === 3.8 && /Vorgabe/.test(r.schritt.vorbelegt || ''), 'vorbelegter Schritt Finanzierung: Vorgabe aus dem Profil (3,8) genannt, nicht gespeichert');
r = await G.objekt_gefuehrt(ctx(), { antworten: SAMMEL, schritt: 'makler_p' });
ok(r.schritt.fragen.find((f) => f.feld === 'gest_p').vorschlag.herkunft, 'Grunderwerbsteuer als Vorschlag mit Herkunft');

/* ── G ── */
ZINS_FEHLT = true;
r = await G.objekt_gefuehrt(ctx(), { antworten: Object.assign({}, SAMMEL, { hg_ul: '900', hg_nul: '600' }) });
ok(!r.pflicht_erfasst && r.schritt.schritt === 'ek' && r.schritt.pflicht && !r.speichern, 'ohne Zins-Vorgabe meldet der Kern „Zinssatz und Tilgung“: Finanzierung wird Pflichtschritt');
r = await G.objekt_gefuehrt(ctx(), { antworten: Object.assign({}, SAMMEL, { hg_ul: '900', hg_nul: '600', d1z: '3,8', d1t: '2' }) });
ok(r.pflicht_erfasst && r.kennzahlen.score === 63, 'mit Zins und Tilgung: Pflicht erfasst, Deal-Score');
ZINS_FEHLT = false;
console.log('G  Hub-Kanal');
const K = { userId: U1, role: 'user', quelle: 'hub', dokumenteLesen: false, basis: BASIS, mitHub: false };
const h = await KANAL.fuehreAus(K, 'tools/call', { name: 'objekt_gefuehrt', arguments: { antworten: Object.assign({}, SAMMEL, { hg_ul: '900', hg_nul: '600' }) } });
const tok = h.structuredContent.naechster_aufruf && h.structuredContent.naechster_aufruf.arguments.bestaetigung;
ok(!h.isError && tok && h.content[0].text.indexOf(tok) < 0 && /^so_sagen: /.test(h.content[0].text), 'Hub: Token nur in structuredContent, so_sagen: ' + h.structuredContent.so_sagen);

/* ── H ── */
console.log('H  Gegenproben');
const q = lies('backend/src/services/mcp/gefuehrt.js');
ok(!/\.query\([^)]*(INSERT|UPDATE|DELETE)/i.test(q) && !/objectService/.test(q), 'gefuehrt.js schreibt nirgends selbst (kein INSERT, UPDATE, DELETE, objectService)');
ok(!/fragen:\s*\[\s*\{\s*et:/.test(q) && /fuehrung\.luecken|F\.luecken/.test(q), 'keine eigene Blockliste, die Blöcke kommen aus fuehrungService');
AUS.length = 1;
const ohneTor = (await W.aufrufen(z, 'objekt_anlegen', { felder: { kp: '1' }, bestaetigt: true, bestaetigung: 'dpb' + 'a'.repeat(40) }, BASIS)).ergebnis;
ok(ohneTor.ok !== true && AUS.length === 1, 'erfundener Token: nicht ausgeführt');


/* ── I · v6240 Ansicht ── */
console.log('I  v6240 · Ansicht (Fortschritt, fehlende Pflicht, Kennzahlen, Text ohne Ansicht)');
const EG = require(B('services/mcp/eingabe.js'));
const V = require(B('services/mcp/visuell.js'));
r = await G.objekt_gefuehrt(ctx(), { antworten: { plz: '12345', ort: 'Beispielstadt', str: 'Musterweg', hnr: '3' } });
ok(r.art === 'gefuehrt' && Array.isArray(r.schritte) && r.schritte.length >= 10 && r.schritte[0].stand === 'fertig' && r.schritte.some((s) => s.aktuell && s.schritt === 'objart'),
  'Schritte in der Reihenfolge der App mit Stand (Adresse erledigt, aktuell Art und Größe): ' + r.schritte.length + ' Schritte');
ok(r.fehlende_pflicht.length >= 3 && r.fehlende_pflicht.some((x) => x.schritt === 'nkm') && !r.fehlende_pflicht.some((x) => x.schritt === 'plz'), 'fehlende Pflichtschritte ohne die erledigte Adresse');
ok(r.schritte.filter((s) => s.pflicht).length >= 4, 'Pflichtschritte gekennzeichnet');
r = await G.objekt_gefuehrt(ctx(), { antworten: Object.assign({}, SAMMEL, { hg_ul: '900', hg_nul: '600' }) });
ok(r.kennzahlen.score === 63 && r.kennzahlen.stufe_wort === 'Solide' && r.kennzahlen.stufe_farbe, 'Score-Stufe aus ScoreTier (gespiegelte Kette): ' + r.kennzahlen.stufe_wort);
ok(!r.fehlende_pflicht.length && r.schritte.filter((s) => s.pflicht).every((s) => s.stand === 'fertig'), 'nach der Pflicht: keine fehlende Pflicht mehr');
const md = EG.markdown(r);
ok(/Objekt geführt erfassen/.test(md) && /Fortschritt/.test(md) && /Deal-Score \| 63 Solide/.test(md) && /Rückfrage zum Speichern/.test(md), 'Text ohne Ansicht: Fortschritt, Kennzahlen, Rückfrage');
const vm = V.markdown(r);
ok(vm === md, 'visuell.markdown nimmt die Darstellung der Eingabe');
const lt = V.listeErgaenzen(W.liste()).find((x) => x.name === 'objekt_gefuehrt');
ok(lt._meta && lt._meta.ui && lt._meta.ui.resourceUri === EG.UI_URI && lt._meta['openai/outputTemplate'] === EG.UI_URI, 'tools/list: Ansicht ' + EG.UI_URI);
ok(V.RESSOURCEN.some((x) => x.uri === EG.UI_URI) && /DealPilot Eingabe/.test(V.ressourceLesen(EG.UI_URI, BASIS).contents[0].text), 'resources/list und resources/read liefern die Ansicht');
const html = lies('backend/src/services/mcp/ui/eingabe.html');
ok(!/<script[^>]+src=|<link[^>]+href=|@import|https?:\/\/(?!www\.w3)/.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'Ansicht ohne externe Skripte, Schriften oder Adressen');
ok(/ui\/initialize/.test(html) && /tools\/call/.test(html) && /naechster_aufruf/.test(html) && /function esc\(/.test(html), 'Ansicht: Host-Brücke, Speichern nur mit naechster_aufruf nach dem Klick, Texte escaped');
const ant = V.antwort('objekt_gefuehrt', r, {});
ok(ant.structuredContent && ant.structuredContent.art === 'gefuehrt' && ant.content[0].text === md, 'tools/call: Text zuerst, structuredContent für die Ansicht');

if (process.argv.includes('--live')) console.log('  ..  live: Teil von tools/mcp-akquise-pruefen.mjs --live (gemeinsamer Container-Lauf)');
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
