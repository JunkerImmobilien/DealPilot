/* tools/mcp-upload-pruefen.mjs — v6400 · Belege nachreichen aus der Ansicht: kommen personenbezogene Daten je ungeschwärzt zurück?

   Marcel 07.12.2026: „Wenn wir Belege nachreichen wollen, so ein Reinziehfenster, oder auswählen, dann auf den Server hochladen und dort
   erst personenbezogene Daten rausnehmen.“ Der Weg (services/mcp/dokumente.js, v6030, seit v6400 auch in der Jahresabschluss-Strecke):
     Ansicht → POST /api/v1/mcp-einlesen/fenster/dateien (Schlüssel aus _meta, 30 Minuten, einmal) → DealPilot liest, schwärzt VOR der KI
     (schwaerzen.js), legt die Originale in die Ablage → an den Chat geht nur einlesen_stand, pseudonymisiert (mcpSchwaerzen) und nur mit
     dem Häkchen „Unterlagen lesen“ der Verbindung.
   Geprüft ohne DB und Netz, am echten mcpRpc (derselbe Weg wie ein tools/call aus Claude oder ChatGPT), mit erfundenen Daten:
     A  einlesen_stand über tools/call: Name, Mailadresse, Telefon und IBAN aus Dateinamen und Werten kommen nur als Platzhalter an,
        im Text UND im structuredContent; Rücktausch nur für dieselbe Verbindung
     B  Häkchen aus: nichts gelesen, Hinweis mit Weg; Paket ohne Lesen: gesperrt
     C  Fenster-Endpunkt: nur Ursprünge der Chats (claudemcpcontent.com, oaiusercontent.com), keine Anmeldedaten, Schlüssel nur als
        SHA-256, Größe und Typen wie die Ablage; die Antwort an die Ansicht enthält keine gelesenen Werte
     D  Unterlagen hochladen gibt Adresse und Schlüssel nur in _meta (an die Ansicht), nie im Text an das Modell
     G  Gegenproben: ohne Pseudonymisierung (Modul abgeschaltet) würde der Name durchgehen und die Prüfung wird ROT
   Aufruf: node tools/mcp-upload-pruefen.mjs     RC=0 sauber */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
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
const SW = require(B('services/mcpSchwaerzen.js'));
const D = require(B('services/mcp/dokumente.js'));
const ZUGANG = require(B('services/mcpZugang.js'));

/* erfundene Personen und Daten */
const NAME = 'Erika Beispielfrau', MAIL = 'erika.beispielfrau@beispiel-mail.test', TEL = '0171 2345678', IBAN = 'DE02 1203 0000 0000 2020 51';
const UID = '11111111-1111-4111-8111-111111111111', OID = '22222222-2222-4222-8222-222222222222', VID = '33333333-3333-4333-8333-333333333333';
const felder = D.zusammenfuehren([{ name: 'Rechnung Hausmeister ' + NAME + '.pdf', art: 'Rechnung', vorschlaege: [{ feld: 'kp', wort: 'Kaufpreis', format: 'eur', neu: '289000', seite: 1 }] }]);
const vorgang = { id: VID, user_id: UID, status: 'fertig', ziel_objekt: OID, neu: false, ergebnis: { quelle: 'hochladen', felder: felder, dateien: [
  { nr: 1, name: 'Rechnung Hausmeister ' + NAME + '.pdf', art: 'Rechnung', gelesen: true, ablage: 'abgelegt', ordner: 'Belege/2025',
    weitere: ['Rechnungssteller ' + NAME + ', ' + MAIL + ', Tel. ' + TEL, 'Bankverbindung ' + IBAN], risiken: ['Zahlung an Handwerker ' + NAME + ' offen'] }] } };
POOL._q = async (sql, p) => {
  if (/FROM mcp_einlesen WHERE id/.test(sql)) return p[0] === VID && p[1] === UID ? { rowCount: 1, rows: [vorgang] } : { rowCount: 0, rows: [] };
  if (/FROM objects WHERE id/.test(sql)) return { rowCount: 1, rows: [{ id: OID, name: 'Musterweg 3', data: { kp: '300000', objart: 'MFH', str: 'Musterweg', hnr: '3' } }] };
  if (/FROM objects WHERE user_id/.test(sql)) return { rowCount: 1, rows: [{ str: 'Musterweg', hnr: '3' }] };
  return { rowCount: 0, rows: [] };
};
const ALLE = { mcp_lesen: true, mcp_schreiben: true, mcp_pdf: true };
RPC._setzePlanLeser(async (uid) => (uid === UID ? { plan_id: 'investor', plan_features: ALLE } : { plan_id: 'free', plan_features: {} }));
const Z = (lesen, zid) => ({ user_id: UID, zugang_id: zid || 51, role: 'user', zustand: {}, dokumente_lesen: lesen });
const ruf = async (z, name, args) => (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, z, 'https://app.staging.dealpilot.immo')).result;
const roh = (r) => JSON.stringify(r);
const frei = (t) => [NAME, 'Beispielfrau', MAIL, TEL.replace(/\s/g, ''), TEL, IBAN, IBAN.replace(/\s/g, '')].every((x) => t.indexOf(x) < 0);

console.log('A  einlesen_stand über tools/call (derselbe Weg wie aus dem Chat)');
const r = await ruf(Z(true), 'einlesen_stand', { vorgang: VID });
const text = (r.content || []).map((c) => c.text).join('\n'), sc = JSON.stringify(r.structuredContent || {});
ok(!r.isError && /Rechnung/.test(text), 'einlesen_stand liefert die Übersicht (' + text.length + ' Zeichen)');
ok(frei(text), 'Text an das Modell: kein Name, keine Mail, kein Telefon, keine IBAN im Klartext');
ok(frei(sc), 'structuredContent: ebenso frei');
ok(/\[Name \d+\]/.test(text) && /\[(E-Mail|Mail) \d+\]/.test(text) && /\[IBAN \d+\]/.test(text), 'stattdessen Platzhalter [Name n], [E-Mail n], [IBAN n]');
ok(/Musterweg 3/.test(text), 'eigene Objektanschrift bleibt stehen (kein Personenbezug Dritter)');
{
  const platz = (text.match(/\[Name \d+\]/) || [''])[0];
  const zurueck = SW.zuruecktauschen(UID, 51, { text: 'Schreib an ' + platz });
  const fremd = SW.zuruecktauschen(UID, 52, { text: 'Schreib an ' + platz });
  ok(zurueck.ok && zurueck.args.text.indexOf(NAME) >= 0 && !(fremd.ok && fremd.args.text.indexOf(NAME) >= 0), 'Rücktausch nur in derselben Verbindung (andere Verbindung bekommt den Namen nicht)');
}

console.log('B  Häkchen und Paket');
const aus = await ruf(Z(false), 'einlesen_stand', { vorgang: VID });
ok(aus.isError && /ausgeschaltet/.test(aus.content[0].text) && frei(roh(aus)) && /Einstellungen › Konto/.test(aus.content[0].text), 'Häkchen „Unterlagen lesen“ aus: nichts gelesen, Weg genannt');
const fremdPlan = (await RPC.bearbeiten({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'einlesen_stand', arguments: { vorgang: VID } } },
  { user_id: 'u-free', zugang_id: 9, role: 'user', zustand: {}, dokumente_lesen: true }, 'https://x')).result;
ok(fremdPlan.isError && /Paket/.test(fremdPlan.content[0].text) && frei(roh(fremdPlan)), 'Paket ohne Lesen (unter Investor): gesperrt');

console.log('C  Fenster-Endpunkt');
ok(D.herkunftErlaubt('https://abc123.claudemcpcontent.com') && D.herkunftErlaubt('https://x.web-sandbox.oaiusercontent.com') && !D.herkunftErlaubt('https://boese.example') && !D.herkunftErlaubt('https://claudemcpcontent.com.boese.example'),
  'nur die Ursprünge der Chats, keine fremde Seite');
const quelle = fs.readFileSync(B('services/mcp/dokumente.js'), 'utf8');
const fr = quelle.slice(quelle.indexOf('function fensterRouter'), quelle.indexOf('module.exports'));
ok(!/Allow-Credentials/.test(fr.replace(/Access-Control-Allow-Credentials fehlt bewusst/g, '')) && /X-DP-Fenster/.test(fr) && /fileSize: MAX_BYTES, files: MAX_DATEIEN/.test(fr), 'keine Anmeldedaten (ohne Allow-Credentials), Schlüssel im Kopf, Grenzen wie die Ablage');
ok(/fenster_hash = \$1/.test(quelle) && /sha\(ft\)/.test(quelle) && !/fenster = \$/.test(quelle), 'Schlüssel nur als SHA-256 gespeichert');
const getAntwort = fr.slice(fr.indexOf("r.get('/'"), fr.indexOf("r.post('/dateien'"));
ok(!/vorschlaege\b(?!\s*\|\|\s*\[\]\)\.length)/.test(getAntwort.replace(/\(x\.vorschlaege \|\| \[\]\)\.length/g, '')) && !/felder:\s*e\.felder|weitere|risiken/.test(getAntwort), 'Stand an die Ansicht: nur Name, Art, Ordner, Zahl der Felder, keine gelesenen Werte');
ok(D.MAX_BYTES === 20 * 1024 * 1024 && D.MAX_DATEIEN === 15, 'Größe 20 MB je Datei, 15 Dateien (v7300, Marcel 10.12.2026)');

console.log('D  unterlagen_hochladen: Adresse und Schlüssel nur in _meta');
{
  D._setzeDeps({ query: async (sql) => {
    if (/count\(\*\)/.test(sql)) return { rows: [{ n: 0 }] };
    if (/FROM objects WHERE id/.test(sql)) return { rowCount: 1, rows: [{ id: OID, name: 'Musterweg 3', data: {} }] };
    if (/INSERT INTO mcp_einlesen/.test(sql)) return { rows: [{ id: VID }] };
    return { rowCount: 1, rows: [] };
  } });
  const h0 = await ruf(Z(true), 'unterlagen_hochladen', { id: OID, jahr: 2025 });
  const na = JSON.parse(h0.content[h0.content.length - 1].text).naechster_aufruf;
  ok(na && na.name === 'unterlagen_hochladen' && !(h0._meta && h0._meta['dealpilot/hochladen']), 'erst die Rückfrage (Bestätigungstor), noch kein Schlüssel');
  const h = await ruf(Z(true), na.name, na.arguments);
  const m = h._meta && h._meta['dealpilot/hochladen'];
  ok(m && /\/api\/v1\/mcp-einlesen\/fenster$/.test(m.url) && /^[A-Za-z0-9_-]{40,}$/.test(m.schluessel), 'Adresse und Schlüssel in _meta (nur die Ansicht bekommt sie)');
  ok(m && (h.content || []).every((c) => String(c.text).indexOf(m.schluessel) < 0) && JSON.stringify(h.structuredContent || {}).indexOf(m.schluessel) < 0, 'der Fenster-Schlüssel steht weder im Text noch im structuredContent (das Modell sieht ihn nicht)');
  D._setzeDeps(null);
}

console.log('G  Gegenprobe: ohne Pseudonymisierung würde der Name durchgehen');
{
  const alt = SW.DOKUMENT_WERKZEUGE.einlesen_stand, altStufe = process.env.MCP_SCHWAERZEN;
  delete SW.DOKUMENT_WERKZEUGE.einlesen_stand; process.env.MCP_SCHWAERZEN = 'dokumente';
  const g = await ruf(Z(true), 'einlesen_stand', { vorgang: VID });
  SW.DOKUMENT_WERKZEUGE.einlesen_stand = alt; if (altStufe === undefined) delete process.env.MCP_SCHWAERZEN; else process.env.MCP_SCHWAERZEN = altStufe;
  const gt = (g.content || []).map((c) => c.text).join('\n');
  ok(!frei(gt), 'Gegenprobe: Werkzeug aus der Schwärzliste genommen, der Klarname steht im Text, die Prüfung „frei“ erkennt es');
  ok(frei((await ruf(Z(true), 'einlesen_stand', { vorgang: VID })).content.map((c) => c.text).join('\n')), 'danach wieder frei');
}
void ZUGANG;
console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
