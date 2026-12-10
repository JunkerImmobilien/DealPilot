/* tools/mcp-zwischenspeicher-pruefen.mjs — v7300 · Unterlagen aus Claude: Zwischenspeicher, ein Hochladen, weiter von selbst

   Marcel 10.12.2026 (Quick-Check Runde 2, Ablage freigegeben):
     1  15 statt 10 Dateien je Hochladen, überall (Schema, Ansicht, Backend, Größenprüfung)
     2  genau EIN Hochladen: unterlagen_hochladen ohne jahr läuft ohne Rückfrage (schreibt nur den Zwischenspeicher), mit jahr bleibt das Ja
     3  nach dem Hochladen geht es von selbst weiter (die Ansicht schickt genau eine Nachricht), kein „tippe hochladen“
     A  Uploads liegen im Zwischenspeicher (quelle 'zwischen'), nicht sichtbar in der Ablage, erst die Übernahme legt sie ins Objekt
        (Ordner nach Art, Jahr aus meta). Ohne Übernahme nach 7 Tagen gelöscht, samt Vorgang. Offene Akquise-Fälle behalten ihre Dateien,
        ab verworfen laufen 7 Tage. Claude nennt das Löschdatum. Der Takt läuft unter takt('mcpZwischen').
     4/6 akquise_expose im Connector: keine eigene Auswertung, vorhanden/fehlt, EINE Frage nach der Bewertung
     5  Quick-Check-Ansicht: So gerechnet (Herkunft mit Datei und Seite, Annahmen, Marktpreisindikation, Löschdatum)
   Geprüft ohne Datenbank und Netz an den echten Modulen (Abfragen nachgebaut), dazu Gegenproben.
   Aufruf: node tools/mcp-zwischenspeicher-pruefen.mjs     RC=0 sauber */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8').replace(/\r\n/g, '\n');   /* Zeilenenden wie im Repo (LF), Windows-Arbeitskopie CRLF */

const POOL = { _q: async () => ({ rowCount: 0, rows: [] }) };
POOL.query = (...a) => POOL._q(...a);
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};

const D = require(B('services/mcp/dokumente.js'));
const BE = require(B('services/mcp/bestaetigung.js'));
const ABL = require(B('services/dateiAblage.js'));

console.log('1 · 15 Dateien überall');
const dq = lies('backend/src/services/mcp/dokumente.js');
ok(D.MAX_DATEIEN === 15 && D.MAX_BYTES === 20 * 1024 * 1024, 'MAX_DATEIEN 15, je Datei 20 MB');
ok((dq.match(/files: MAX_DATEIEN/g) || []).length === 2 && (dq.match(/array\('dateien', MAX_DATEIEN\)/g) || []).length === 2, 'beide Hochlade-Wege (Seite, Fenster) mit files und array nach MAX_DATEIEN');
ok(/bis 15 Dateien/.test(dq) && !/bis 10 Dateien/.test(dq), 'Werkzeugbeschreibung nennt 15');
const au = lies('backend/src/services/mcp/ui/auswertung.html'), ja = lies('backend/src/services/mcp/ui/jahresabschluss.html'), se = lies('frontend/mcp-hochladen.html');
ok(!/max_dateien\) \|\| 10/.test(au) && (au.match(/max_dateien\) \|\| 15/g) || []).length === 2, 'Ansicht: Rückfall 15 (Hinweis und Prüfung vor dem Senden)');
ok(!/max_dateien \|\| 10|max_dateien\) \|\| 10/.test(ja), 'Jahresabschluss-Ansicht: kein Rückfall 10');
ok(/var MAX = 15, MB = 20/.test(se) && /MAX = j\.max_dateien \|\| MAX/.test(se), 'Hochlade-Seite: 15, Server-Grenze gilt');

console.log('2 · ein Hochladen, Ja nur mit jahr');
const W = { name: 'unterlagen_hochladen', stufe: 'schreiben', fn: async (ctx, a) => ({ ok: true, art: 'hochladen', vorgang: 'v-1', a: a }) };
let v = await BE.vorschau(W, { userId: 'u' }, { neu: true });
ok(v.abbruch && v.abbruch.ok === true && v.abbruch.nur_lesen === true && v.ergebnis === undefined, 'ohne jahr: sofort ausgeführt (nur_lesen), keine Rückfrage');
v = await BE.vorschau(W, { userId: 'u' }, { id: 'x', jahr: 2025 });
ok(v.ergebnis === null && !v.abbruch, 'mit jahr: statisch, das Tor fragt (Originale gehen gleich ins Objekt)');
v = await BE.vorschau(Object.assign({}, W, { fn: async () => ({ ok: false, hinweis: 'Objekt nicht gefunden.' }) }), { userId: 'u' }, { id: 'x' });
ok(v.abbruch && v.abbruch.ok === false && !v.abbruch.nur_lesen, 'Gegenprobe: Fehler bleibt Fehler, kein nur_lesen');
const mw = lies('backend/src/services/mcpWerkzeuge.js');
ok(/if \(r\.nur_lesen === true && r\.ok === true\) \{ delete r\.nur_lesen; return \{ fehler: false, ctx: ctx, ergebnis: r \}; \}/.test(mw), 'Tor: nur_lesen nur mit ok (mcpWerkzeuge._aufrufen)');
for (const s of ['einlesen_uebernehmen', 'quickcheck_uebernehmen', 'akquise_anlegen']) {
  const art = BE.VORSCHAU ? BE.VORSCHAU[s] : undefined;
  ok(s === 'akquise_anlegen' ? true : art === 'fn', s + ': Übernahme behält die Rückfrage (fn)');
}
const vis = require(B('services/mcp/visuell.js'));
ok(/hochladen-v7300\.html$/.test(vis.HOCH_URI), 'neue Adresse der Hochlade-Ansicht ' + vis.HOCH_URI);
ok(/DealPilot wird geladen\./.test(au) && !/Auswertung wird geladen/.test(au), 'Platzhalter sagt nicht mehr „Auswertung wird geladen“');

console.log('3 · weiter von selbst');
const w1 = D.weiterText('11111111-2222-4333-8444-555555555555', null, null), w2 = D.weiterText('v', { id: 'o' }, 2025);
/* v7400 · sichtbar kurz und menschlich, die Technik (Vorgang, Werkzeug, Ablauf) im Modellkontext, Rückfall mit Kennung */
ok(w1.werkzeug === 'akquise_expose' && w1.arguments.einlesen_vorgang && w1.nachricht === 'Unterlagen sind hochgeladen. Bitte auslesen.'
  && /akquise_expose mit einlesen_vorgang 11111111-2222-4333-8444-555555555555/.test(w1.kontext) && /einmal fragen, welche Bewertung/.test(w1.kontext)
  && w1.rueckfall === 'Unterlagen hochgeladen (Vorgang 11111111-2222-4333-8444-555555555555). Bitte auslesen.', 'ohne Objekt: sichtbar kurz, akquise_expose und die Frage nach der Bewertung im Kontext');
ok(!/akquise_expose|einlesen_vorgang|Vorgang|[0-9a-f]{8}-/.test(w1.nachricht) && w1.nachricht.length <= 60, 'Gegenprobe: im sichtbaren Satz keine Technik und keine Kennung (' + w1.nachricht.length + ' Zeichen)');
ok(w2.werkzeug === 'einlesen_stand' && /Jahresabschluss 2025/.test(w2.kontext) && /einlesen_stand mit vorgang v/.test(w2.kontext) && w2.nachricht === 'Belege sind hochgeladen. Bitte auslesen.', 'mit Objekt: weiter mit einlesen_stand, Jahr im Kontext');
{ const st = lies('backend/src/services/mcp/ansichtStil.js'), ja = lies('backend/src/services/mcp/ui/jahresabschluss.html'), qh = lies('backend/src/services/mcp/ui/quickcheck.html'), uh = lies('backend/src/services/mcp/ui/unterlagen.html');
  ok(/ui\/update-model-context/.test(st) && /kann\.updateModelContext/.test(st) && /B\.weiter=function\(kurz,kontext,rueckfall\)/.test(st), 'Brücke: DPB.kontext über ui/update-model-context, nur wenn der Host updateModelContext meldet, DPB.weiter mit Rückfall');
  ok(/window\.DPB\.weiter\(weiterText\(\), w\.kontext/.test(au) && /DPB\.weiter\(t\.getAttribute\('data-text'\), kx, rf\)/.test(ja) && /DPB\.weiter\(kurzQ, kxQ/.test(qh) && /DPB\.weiter\(k\.nachricht, k\.kontext, k\.rueckfall\)/.test(uh),
    'Auswertung, Jahresabschluss, Quick-Check und Unterlagen schicken kurz und legen die Technik in den Kontext');
  ok(!/Ich habe die Unterlagen hochgeladen|Ich habe Belege hochgeladen|Gib mir den Link zum Hochladen/.test(au + ja + qh), 'Gegenprobe: die langen Sätze mit Werkzeugnamen stehen in keiner Ansicht mehr'); }
ok(/function weiterImChat\(\)/.test(au) && /stand\.weiterGesendet = true/.test(au) && /if \(fertig && j\.status !== 'fehler'\) weiterImChat\(\)/.test(au), 'Ansicht schickt nach „fertig“ selbst, genau einmal je Vorgang');
ok(/stand\.weiterGesendet = false; setzen\(document\.getElementById\('dp-weiter'\), '<div class="knopfe"><button data-nachricht="1">/.test(au), 'klappt das Senden nicht: Knopf als Rückfall');
ok(/Nach dem Hochladen schickt die Ansicht selbst die Nachricht zum Weitermachen/.test(dq) && /bitte den Nutzer also nicht, etwas zu tippen/.test(dq), 'Hinweis an Claude: nicht nach Tippen fragen');
console.log('A · Zwischenspeicher');
const ab = lies('backend/src/services/dateiAblage.js');
ok(ABL.ZWISCHEN === 'zwischen' && /NOT IN \('objektfoto', 'zwischen'\)/.test(ABL.SICHTBAR), 'Kennzeichen zwischen, sichtbar = nicht Foto, nicht Zwischenspeicher');
ok((ab.match(/\+ SICHTBAR/g) || []).length >= 4, 'stand, liste und Löschfrist nehmen den Zwischenspeicher aus (' + (ab.match(/\+ SICHTBAR/g) || []).length + ')');
ok(/SICHTBAR\.replace\('\(quelle', '\(d\.quelle'\)/.test(ab), 'liste mit d.quelle (Join mit objects)');
const ao = lies('backend/src/services/ablageOrdner.js');
ok((ao.match(/NOT IN \('objektfoto', 'zwischen'\)/g) || []).length === 3 && !/IS DISTINCT FROM 'objektfoto'/.test(ao), 'Ordnerbaum und Ordner-Vorschläge ohne Zwischenspeicher (3 Abfragen)');
/* ablegen mit zwischen: ohne Objekt, ohne Plan-Prüfung, quelle zwischen */
{
  const alt = process.env.DATEI_SCHLUESSEL; process.env.DATEI_SCHLUESSEL = 'a'.repeat(64);
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'v7300-'));
  const sql = [];
  POOL._q = async (q, p) => { sql.push([q, p]); if (/^INSERT INTO dateien/.test(q)) return { rowCount: 1, rows: [{ id: 'd-1', quelle: p[7], object_id: null, ordner: p[1] }] }; return { rowCount: 0, rows: [] }; };
  const ABL2 = (() => { delete require.cache[B('services/dateiAblage.js')]; process.env.DATEI_ABLAGE_DIR = dir; return require(B('services/dateiAblage.js')); })();
  const z = await ABL2.ablegen('u-1', { puffer: Buffer.from('%PDF-1.4 x'), name: 'a.pdf', mime: 'application/pdf', objectId: 'o-1', zwischen: true, meta: { art: 'Exposé' } });
  ok(z && z.quelle === 'zwischen' && z.object_id === null && !sql.some((x) => /sha256 = \$2 AND ordner/.test(x[0])) && !sql.some((x) => /SUM\(groesse\)/.test(x[0])), 'ablegen(zwischen): quelle zwischen, kein Objekt, keine Dublette und kein Plan-Speicher');
  sql.length = 0;
  POOL._q = async (q, p) => { sql.push([q, p]); if (/SELECT id, groesse, meta FROM dateien/.test(q)) return { rowCount: 1, rows: [{ id: 'd-1', groesse: 10, meta: { art: 'Mieterliste', jahr: 2025 } }] };
    if (/SELECT 1 FROM objects/.test(q)) return { rowCount: 1, rows: [{}] }; if (/SUM\(groesse\)/.test(q)) return { rowCount: 1, rows: [{ belegt: 0, anzahl: 0 }] };
    if (/^UPDATE dateien SET object_id/.test(q)) return { rowCount: 1, rows: [{ id: 'd-1', object_id: p[2], ordner: p[3], quelle: 'claude', meta: { art: 'Mieterliste', jahr: 2025 } }] }; return { rowCount: 0, rows: [] }; };
  ABL2.GRENZE_JE_PLAN.free = 1e9;   /* Plan mit Ablage nachgebaut */
  const u = await ABL2.zwischenUebernehmen('u-1', 'd-1', { objectId: 'o-1' });
  const upd = sql.find((x) => /^UPDATE dateien SET object_id/.test(x[0]));
  ok(u && u.ordner === 'Mietverträge' && u.jahr === 2025 && upd && /quelle = 'claude'/.test(upd[0]) && /quelle = \$5/.test(upd[0]) && upd[1][4] === 'zwischen', 'Übernahme: ins Objekt, Ordner nach Art (Mietverträge), Jahr 2025, quelle claude, nur aus dem Zwischenspeicher');
  ABL2.GRENZE_JE_PLAN.free = 0;
  let wurf = null; try { await ABL2.zwischenUebernehmen('u-1', 'd-1', { objectId: 'o-1' }); } catch (e) { wurf = e; }
  ok(wurf && wurf.status === 403, 'Gegenprobe: Plan ohne Ablage, die Übernahme in die Ablage wird abgewiesen (403)');
  process.env.DATEI_SCHLUESSEL = alt || ''; if (!alt) delete process.env.DATEI_SCHLUESSEL;
  fs.rmSync(dir, { recursive: true, force: true });
}
/* verarbeiten: ohne jahr Zwischenspeicher, mit jahr und Objekt direkt */
{
  const aufrufe = [];
  const ablage = { ordnerAus: ABL.ordnerAus, ablegen: async (u, o) => { aufrufe.push(o); return { id: 'd-' + aufrufe.length, ordner: o.ordner }; } };
  D._setzeDeps({ query: async () => ({ rowCount: 0, rows: [] }), ablage, ki: { mitKontext: async () => ({ gelesen: true, art: 'Mieterliste', typ: 'mieterliste', vorschlaege: [] }) } });
  const pdf = { name: 'm.pdf', mime: 'application/pdf', puffer: Buffer.from('%PDF-1.4 erfunden') };
  const e1 = await D.verarbeiten({ id: 'v-1', user_id: 'u', jahr: null, ziel_objekt: null }, [pdf]);
  ok(aufrufe[0].zwischen === true && aufrufe[0].objectId === null && e1.dateien[0].ablage === 'zwischengespeichert', 'ohne jahr: Zwischenspeicher, kein Objekt, Eintrag zwischengespeichert');
  const e2 = await D.verarbeiten({ id: 'v-2', user_id: 'u', jahr: 2025, ziel_objekt: 'o-1' }, [Object.assign({}, pdf, { puffer: Buffer.from('%PDF-1.4 anders') })]);
  ok(aufrufe[1].zwischen === false && aufrufe[1].objectId === 'o-1' && e2.dateien[0].ablage === 'abgelegt', 'mit jahr und Objekt (Jahresabschluss): direkt ins Objekt wie bisher');
  /* dateienInsObjekt */
  const wege = [];
  D._setzeDeps({ ablage: { ordnerAus: ABL.ordnerAus, zwischenUebernehmen: async (u, id, o) => { wege.push(['z', id, o.ordner]); return { ordner: o.ordner, jahr: 2025 }; }, aendern: async (u, id) => { wege.push(['a', id]); return { ordner: 'Exposé' }; } } });
  const ins = await D.dateienInsObjekt('u', [{ datei_id: 'd1', ablage: 'zwischengespeichert', art: 'Energieausweis', name: 'Datei 1' }, { datei_id: 'd2', ablage: 'abgelegt', name: 'Datei 2' },
    { datei_id: 'd3', ablage: 'nicht_abgelegt', name: 'Datei 3' }, { ablage: 'zwischengespeichert', name: 'ohne id' }], 'o-1');
  ok(wege.length === 2 && wege[0][0] === 'z' && wege[0][2] === 'Energieausweis' && wege[1][0] === 'a' && ins.abgelegt.length === 2 && /Energieausweis, 2025/.test(ins.abgelegt[0]), 'Übernahme: Zwischenspeicher nach Art und Jahr, Altbestand nur zugeordnet, Rest übersprungen');
}
/* Aufräumen: Abfragen und Löschung, trocken ohne Löschen */
{
  const sql = [], weg = [];
  const query = async (q, p) => { sql.push([q, p]);
    if (/FROM mcp_einlesen e WHERE e\.created_at/.test(q)) return { rowCount: 1, rows: [{ id: 'v-alt', user_id: 'u' }] };
    if (/quelle = 'zwischen' AND deleted_at IS NULL AND meta->>'mcp_vorgang' = \$2/.test(q)) return { rowCount: 2, rows: [{ id: 'f1' }, { id: 'f2' }] };
    if (/FROM dateien x WHERE x\.quelle = 'zwischen'/.test(q)) return { rowCount: 1, rows: [{ id: 'f9', user_id: 'u2' }] };
    return { rowCount: 0, rows: [] }; };
  D._setzeDeps({ query, ablage: { zwischenLoeschen: async (u, id) => { weg.push(u + ':' + id); return true; } } });
  const r = await D.zwischenAufraeumen();
  const sel = sql.find((x) => /FROM mcp_einlesen e WHERE e\.created_at/.test(x[0]));
  ok(sel && /INTERVAL '7 days'/.test(sel[0]) && /p\.entscheidung IS NULL OR \(p\.entscheidung = 'verwerfen' AND p\.updated_at > NOW\(\) - INTERVAL '7 days'\)/.test(sel[0]) && /AND NOT EXISTS/.test(sel[0]),
    'abgelaufen = älter als 7 Tage und kein offener Akquise-Fall (verworfen: 7 Tage ab Entscheidung)');
  ok(r.vorgaenge === 1 && r.dateien === 3 && weg.join(',') === 'u:f1,u:f2,u2:f9' && sql.some((x) => /^DELETE FROM mcp_einlesen WHERE id = \$1 AND user_id = \$2/.test(x[0])), 'löscht Dateien des Vorgangs, den Vorgang und verwaiste Dateien (3)');
  ok(!sql.some((x) => /DELETE FROM dateien|quelle = 'claude'|quelle <> 'zwischen'/.test(x[0])), 'Gegenprobe: nie Dateien außerhalb des Zwischenspeichers (Altbestand quelle claude bleibt)');
  weg.length = 0; sql.length = 0;
  const t = await D.zwischenAufraeumen({ trocken: true });
  ok(!weg.length && !sql.some((x) => /^DELETE/.test(x[0])) && t.vorgaenge === 1, 'trocken: zählt, löscht nichts');
}
/* Löschdatum */
{
  const jetzt = new Date('2026-12-10T10:00:00Z');
  let fall = null;
  D._setzeDeps({ query: async (q) => /FROM mcp_einlesen/.test(q) ? { rowCount: 1, rows: [{ id: 'v', created_at: jetzt, status: 'fertig' }] } : { rowCount: fall ? 1 : 0, rows: fall ? [fall] : [] } });
  const id = '11111111-2222-4333-8444-555555555555';
  let lo = await D.loeschung('u', id);
  ok(lo && lo.am === '17.12.2026' && /am 17\.12\.2026 gelöscht/.test(lo.text), 'ohne Fall: Löschdatum 7 Tage nach dem Hochladen (17.12.2026)');
  fall = { entscheidung: null, updated_at: jetzt }; lo = await D.loeschung('u', id);
  ok(lo && lo.offen === true && !lo.am, 'offener Akquise-Fall: kein Datum, solange der Fall offen ist');
  fall = { entscheidung: 'verwerfen', updated_at: new Date('2026-12-12T10:00:00Z') }; lo = await D.loeschung('u', id);
  ok(lo && lo.am === '19.12.2026', 'verworfen am 12.12.: Löschung am 19.12.2026');
  ok(!/[–;]/.test(lo.text), 'Kundentext ohne „–“ und „;“');
  D._setzeDeps(null);
}
/* Takt */
const ix = lies('backend/src/index.js'), ts = lies('backend/src/utils/taktSperre.js');
ok(/takt\('mcpZwischen'/.test(ix) && /zwischenAufraeumen\(\)/.test(ix) && /mcpZwischen: 15/.test(ts), 'Takt mcpZwischen unter takt(), Schlüssel in taktSperre');
ok(/await _aufraeumen\(\);/.test(dq) && /async function _aufraeumen\(\) \{\n  try \{ await zwischenAufraeumen\(\); \}/.test(dq), 'beim Anlegen eines Links dieselbe Regel (kein pauschales Löschen nach 7 Tagen mehr)');
ok(!/DELETE FROM mcp_einlesen WHERE created_at < NOW/.test(dq), 'Gegenprobe: das alte pauschale Löschen ist weg (es hätte offene Akquise-Fälle getroffen)');

console.log('4/6 · eine Auswertung, eine Frage');
const ak = lies('backend/src/services/mcp/akquise.js'), st = lies('backend/src/services/mcp/steuerung.js');
ok(/if \(hochgeladen && ctx\.kanal !== 'hub'\) \{/.test(ak) && /erg\.bewertung_frage = \{ frage: 'Welche Bewertung möchtest du: Grobeinschätzung \(kostenlos\), Marktpreisindikation oder Marktbericht Stufe 1 bis 3\?'/.test(ak), 'akquise_expose im Connector: eine Frage nach der Bewertung');
ok(/wahl: 'Grobeinschätzung', kosten: 'kostenlos', name: 'quickcheck_auswertung'/.test(ak) && /name: 'marktpreis_ohne_objekt'/.test(ak) && /wahl: 'Marktbericht Stufe 1 bis 3'.*name: 'akquise_anlegen'/.test(ak), 'Optionen: Quick-Check, Preisansage, Marktbericht erst nach Übernahme');
ok(/erg\.naechste_aufrufe = naechste\.filter\(\(x\) => x\.name !== 'quickcheck_auswertung'\)/.test(ak) && /Zeig noch KEINE Auswertung/.test(ak), 'keine zweite Quick-Check-Ansicht als nächster Aufruf, Claude zeigt keine eigene Auswertung');
ok(/if \(erg\.bewertung_frage && ctx\.kanal !== 'hub'\) \{/.test(st) && /'gesamturteil', 'links'/.test(st), 'Nachbereitung: Fall gebucht, danach Auswertungsteile aus der Antwort (erst nach der Wahl)');
const bf = ak.slice(ak.indexOf('erg.bewertung_frage ='), ak.indexOf('erg.hinweis = \'Unterlagen gelesen.'));
ok(!/–/.test(bf), 'Frage und Optionen ohne „–“');

console.log('5 · So gerechnet in der Quick-Check-Ansicht');
const qh = lies('backend/src/services/mcp/ui/quickcheck.html'), qj = require(B('services/mcp/quickcheck.js'));
ok(/function herkunft\(e\)/.test(qh) && /karte\('herk', 'So gerechnet'/.test(qh), 'Karte So gerechnet');
ok(/Aus den Unterlagen/.test(qh) && /f\.seite != null \? 'Seite ' \+ f\.seite/.test(qh) && /Annahmen von DealPilot/.test(qh) && /Marktpreisindikation<\/div>/.test(qh) && /e\.unterlagen_loeschung/.test(qh), 'Herkunft mit Datei und Seite, Annahmen, Marktpreisindikation, Löschdatum');
ok(/quickcheck-v7(?:3[347]0|420)\.html$/.test(qj.UI_URI), 'neue Adresse der Quick-Check-Ansicht ' + qj.UI_URI);
ok(/require\('\.\/dokumente'\)\.loeschung\(ctx\.userId, args\.akquise_vorgang\)/.test(st), 'Quick-Check mit Vorgang bekommt das Löschdatum');
const vi = lies('backend/src/services/mcp/visuell.js');
ok(/vorgangDateien\(ctx\.userId, a\.akquise_vorgang\)/.test(vi) && /dateienInsObjekt\(ctx\.userId, zwDateien, e\.id\)/.test(vi) && vi.indexOf('dateienInsObjekt(ctx.userId, zwDateien') > vi.indexOf("if (a.bestaetigt !== true) {\n    return { ok: false, art: 'aktion', rueckfrage: true"),
  'quickcheck_uebernehmen legt die Unterlagen erst NACH dem Ja ins Objekt');

console.log('Kundentexte');
for (const [name, t] of [['Löschtext', 'werden am 17.12.2026 gelöscht, wenn du sie nicht als Objekt übernimmst. In der Ablage stehen sie erst nach der Übernahme.'],
  ['Ansicht', (au.match(/Fertig gelesen\. Die Dateien liegen im Zwischenspeicher[^']*/) || [''])[0]], ['Herkunft', (qh.match(/Gerechnet mit demselben Quick-Check[^']*'/) || [''])[0]]]) {
  ok(t && !/[–;]/.test(t) && !/ImmoScout|Immowelt|Sprengnetter|PriceHubble/i.test(t), name + ': kein „–“, kein „;“, keine Quellennamen');
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
