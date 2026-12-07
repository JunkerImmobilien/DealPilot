#!/usr/bin/env node
/**
 * tools/ablage-ordner-pruefen.mjs · v6470 — EINE Ablage: Objekt › Ordner › Dateien
 *
 * Marcel 07.12.2026: „Ich hätte gern, wenn ich auf ‚Ablage mit Ordnern‘ klicke, dass ich in der Ablage die
 * Ordnerstruktur habe, wo auch die Objekte angelegt sind, mit Unterordnern. Jetzt ist bei Mietverträge, Belege,
 * Rechnungen, Finanzierung, Steuer überhaupt gar nichts drin … Und wenn ich dann in Dokumente reingehe, sollte das
 * passen und stimmig sein.“
 *
 *   A  Modell am echten Code (frontend/js/dokumente-explorer.js im vm, erfundene Dateien): jede Datei liegt genau
 *      einmal im Baum, unter IHREM Objekt und IHREM Ordner, nie bei einem anderen Objekt. Liste = Ordner: die Dateien
 *      im Baum sind genau die Dateien von GET /dateien, je Objekt dieselbe Zahl. Standardordner je Objekt, Allgemein
 *      zuerst, Bestand/Ankauf/Verloren, Objekt ohne Eintrag in der Objektliste bekommt einen eigenen Knoten.
 *   B  Wege: Einstellungen › Dokumente, die alte Liste (DpAblage.verwaltung) und das Fenster „Ablage“ am Objekt
 *      zeigen denselben Explorer (keine zweite Logik), Buster in index.html.
 *   C  Server am echten Code (services/ablageOrdner.js, Mini-Datenbank): Ordner gehören zu einem Objekt;
 *      Umbenennen und Löschen treffen nur dieses Objekt, fremdes Objekt 404, ohne Objekt-Angabe wie bisher.
 *   G  Gegenproben: ein Modell ohne Objektbezug macht A rot, ein Dienst ohne Objektfilter macht C rot.
 *
 * v6490 (Marcel 07.12.2026 „1–4 ja so machen“, Objekte im Explorer direkt im Modal): Reihe Bestand › Ankauf › Verloren
 * je nach Nummer, Allgemein am Ende, leere Standardordner am Ende des Objekts (eingeklappt), Vorschaubild nur geprüft,
 * Explorer im Einstellungs-Modal ohne Knopf in ein zweites Fenster, Fenster am Objekt ohne großes Ablagefeld.
 *
 * Ohne Datenbank, ohne Netz. RC 0 = grün.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import crypto from 'crypto';
import Module, { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (p) => path.join(WURZEL, p);
let fehler = 0, gut = 0;
function pruef(name, bed, info) { if (bed) { gut++; console.log('  ok   ' + name); } else { fehler++; console.log('  ROT  ' + name + (info ? '  · ' + info : '')); } }

/* ── erfundene Daten ── */
const OA = crypto.randomUUID(), OB = crypto.randomUUID(), OC = crypto.randomUUID(), OX = crypto.randomUUID(), OD = crypto.randomUUID();
const BILD = 'data:image/png;base64,iVBORw0KGgo=';
const OBJEKTE = [
  { id: OD, name: 'Ahornring 7', seq_no: '2026-004', deal_won: true, thumbnail: BILD },
  { id: OB, name: 'Probeweg 2', seq_no: '2026-002', deal_won: false },
  { id: OA, name: 'Musterallee 12', seq_no: '2026-001', deal_won: true },
  { id: OC, name: 'Beispielstraße 3', seq_no: '2026-003', deal_lost: true, thumbnail: "javascript:x') url(boese" }
];
let nr = 0;
const D = (object_id, ordner, jahr) => ({ id: 'd' + (++nr), object_id, ordner, name: 'Datei ' + nr + '.pdf', jahr, groesse: 1000, objekt_name: object_id === OX ? 'Kundenobjekt' : null });
const LISTE = [
  D(OA, 'Mietverträge', 2025), D(OA, 'Mietverträge', 2024), D(OA, 'Mietverträge/Whg 3', 2026), D(OA, 'Belege', 2025), D(OA, 'Finanzierung', 2023), D(OA, 'Steuer', 2026),
  D(OB, 'Mietverträge', 2025), D(OB, 'Protokolle', 2026),
  D(null, 'Eingang', 2026), D(null, 'Sonstiges', null),
  D(OX, 'Exposé', 2026), D(OA, '', 2026)
];

/* ── A · Modell ── */
function ladeExplorer(quelle) {
  const ctx = { window: {}, document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } }, console };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext('var window = this.window, document = this.document;' + quelle, ctx);
  return ctx.window.DpDokExplorer;
}
function pruefeModell(E, etikett) {
  const r = {};
  if (!E || typeof E.modell !== 'function') return { fehlt: true };
  const m = E.modell(LISTE, OBJEKTE, [{ objekt: OA, pfad: 'Handwerker' }, { objekt: null, pfad: 'Privat' }], {});
  const ort = {};   /* Datei → [Knoten|Ordner] */
  m.forEach((n) => n.ordner.forEach((o) => o.direkt.forEach((d) => { (ort[d.id] = ort[d.id] || []).push(n.k + '|' + o.p); })));
  r.einmal = LISTE.every((d) => (ort[d.id] || []).length === 1);
  r.richtig = LISTE.every((d) => ort[d.id] && ort[d.id][0] === (d.object_id || '-') + '|' + (d.ordner || 'Sonstiges'));
  const imBaum = Object.keys(ort).sort().join(',');
  r.listeGleich = imBaum === LISTE.map((d) => d.id).sort().join(',');
  r.jeObjekt = m.every((n) => n.dateien.length === LISTE.filter((d) => (d.object_id || '-') === n.k).length);
  const a = m.find((n) => n.k === OA), b = m.find((n) => n.k === OB);
  const mv = (n) => n && n.ordner.find((o) => o.p === 'Mietverträge');
  r.mvA = mv(a) && mv(a).direkt.length === 2 && mv(a).alle === 3;
  r.mvB = mv(b) && mv(b).direkt.length === 1 && mv(b).alle === 1;
  r.nichtGemischt = !(mv(b) || { direkt: [] }).direkt.some((d) => d.object_id === OA);
  r.standard = [a, b].every((n) => n && ['Belege', 'Mietverträge', 'Finanzierung', 'Steuer', 'Exposé', 'Kauf & Objekt'].every((p) => n.ordner.some((o) => o.p === p)));
  r.unterordner = !!(a && a.ordner.some((o) => o.p === 'Mietverträge/Whg 3'));
  r.eigene = !!(a && a.ordner.some((o) => o.p === 'Handwerker' && o.eigen)) && !(b && b.ordner.some((o) => o.p === 'Handwerker')) && m.find((n) => n.k === '-').ordner.some((o) => o.p === 'Privat');
  const al = m[m.length - 1];
  r.allgemeinAmEnde = al.k === '-' && al.ordner.some((o) => o.p === 'Eingang') && al.dateien.length === 2;
  r.reiheIst = m.map((n) => n.nr || n.name).join(',');
  r.reihe = r.reiheIst === '2026-001,2026-004,2026-002,2026-003,Kundenobjekt,Allgemein';
  /* leere Ordner am Ende: in jedem Knoten erst Ordner mit Dateien, dann leere eigene, dann leere Standardordner (std) */
  const rang = (o) => (o.leer ? (o.std ? 2 : 1) : 0);
  r.leerAmEnde = m.every((n) => n.ordner.every((o, i) => i === 0 || rang(n.ordner[i - 1]) <= rang(o)));
  const oa = (p) => a && a.ordner.find((o) => o.p === p);
  r.leerFlag = !!(oa('Protokolle') && oa('Protokolle').std && oa('Belege') && !oa('Belege').leer && oa('Mietverträge/Whg 3') && !oa('Mietverträge/Whg 3').leer
    && oa('Handwerker') && oa('Handwerker').leer && !oa('Handwerker').std && a.ordner.indexOf(oa('Handwerker')) < a.ordner.indexOf(oa('Protokolle'))
    && a.ordner.indexOf(oa('Steuer')) < a.ordner.indexOf(oa('Handwerker')));
  const d = m.find((n) => n.k === OD), c = m.find((n) => n.k === OC);
  r.bild = !!d && d.bild === BILD && !!c && c.bild === '';
  r.status = a.status === 'bestand' && b.status === 'ankauf' && m.find((n) => n.k === OC).status === 'verloren';
  r.unbekannt = m.some((n) => n.k === OX && n.name === 'Kundenobjekt' && n.dateien.length === 1);
  r.leerOrdner = LISTE.filter((d) => !d.ordner).every((d) => ort[d.id] && /\|Sonstiges$/.test(ort[d.id][0]));
  return r;
}
const QUELLE = fs.readFileSync(P('frontend/js/dokumente-explorer.js'), 'utf8');
console.log('\nA  Modell: Objekt › Ordner › Dateien (frontend/js/dokumente-explorer.js)');
const RA = pruefeModell(ladeExplorer(QUELLE));
pruef('A1 jede Datei liegt genau einmal im Baum', RA.einmal);
pruef('A2 jede Datei liegt unter IHREM Objekt und IHREM Ordner', RA.richtig);
pruef('A3 Liste = Ordner: die Dateien im Baum sind genau die Dateien von GET /dateien', RA.listeGleich);
pruef('A4 je Objekt dieselbe Zahl wie in der Liste', RA.jeObjekt);
pruef('A5 Mietverträge von Objekt A: 2 direkt, 3 mit Unterordner Whg 3', RA.mvA);
pruef('A6 Mietverträge von Objekt B: nur seine eine Datei', RA.mvB);
pruef('A7 kein Ordner zeigt Dateien eines anderen Objekts', RA.nichtGemischt);
pruef('A8 jedes Objekt hat die Standardordner (Belege, Mietverträge, Finanzierung, Steuer, Exposé, Kauf & Objekt)', RA.standard);
pruef('A9 Unterordner aus den Dateien (Mietverträge/Whg 3)', RA.unterordner);
pruef('A10 eigene leere Ordner gehören zu IHREM Objekt bzw. zu Allgemein', RA.eigene);
pruef('A11 Allgemein (ohne Objekt) steht am Ende, mit Eingang und seinen 2 Dateien (v6490)', RA.allgemeinAmEnde);
pruef('A12 erst Bestand, dann Ankauf, dann Verloren, je nach Nummer, Kundenobjekt danach (v6490)', RA.reihe, RA.reiheIst);
pruef('A13 Bestand, Ankauf, Verloren', RA.status);
pruef('A14 Datei eines Objekts außerhalb der Objektliste verschwindet nicht (eigener Knoten)', RA.unbekannt);
pruef('A15 Datei ohne Ordner liegt in Sonstiges', RA.leerOrdner);
pruef('A16 leere Ordner am Ende jedes Objekts: mit Dateien › leere eigene › leere Standardordner (v6490)', RA.leerAmEnde);
pruef('A17 leer/std richtig: Protokolle leer und eingeklappt, Whg 3 voll, eigener leerer Ordner nicht eingeklappt (v6490)', RA.leerFlag);
pruef('A18 Vorschaubild nur als Bilddaten, „javascript:“ und Ausbruch aus url() fallen weg (v6490)', RA.bild);

/* ── B · Wege ── */
console.log('\nB  Wege: dieselbe Ansicht überall');
{
  const st = fs.readFileSync(P('frontend/js/settings.js'), 'utf8');
  const da = fs.readFileSync(P('frontend/js/dateiablage.js'), 'utf8');
  const ax = fs.readFileSync(P('frontend/js/ablage-explorer.js'), 'utf8');
  const idx = fs.readFileSync(P('frontend/index.html'), 'utf8');
  pruef('B1 Einstellungen › Dokumente baut den Explorer ein', /window\.DpDokExplorer\.einbauen\(_dh\)/.test(st));
  pruef('B2 alte Liste (DpAblage.verwaltung) gibt an den Explorer ab', /function verwaltung\(host\) \{\s*\/\*[\s\S]*?\*\/\s*if \(window\.DpDokExplorer[^\n]*DpDokExplorer\.einbauen\(_vHost\)/.test(da));
  pruef('B3 Fenster „Ablage“ am Objekt zeigt denselben Explorer, Objekt vorgewählt', /w === 'ablage' && window\.DpDokExplorer\) \{[^\n]*DpDokExplorer\.einbauen\(p\.firstChild, \{ objekt: obj\(\), fenster: true \}\)/.test(ax));
  pruef('B4 im eingebauten Explorer handelt nur er (keine Doppelklicks des alten Fensters)', /var inDok = function/.test(ax) && /p\.addEventListener\('click', function \(e\) \{ if \(!inDok\(e\)\) klick\(e\); \}\)/.test(ax));
  pruef('B5 Ordner-Aktionen tragen das Objekt mit', /objekt: objBody\(k\)/.test(QUELLE) && /&objekt=' \+ encodeURIComponent\(objBody\(k\)\)/.test(QUELLE) && /objekt: objBody\(k2\)/.test(QUELLE));
  pruef('B6 Jahresfilter, Hochladen, Ansehen, Löschen, Verschieben, KI-Vorschlag bleiben', /id="dpdx-jahr"/.test(QUELLE) && /data-dpdx-hoch/.test(QUELLE) && ['ansehen', 'loeschen', 'schieben', 'ki', 'umbenennen'].every((x) => QUELLE.includes('data-dpx-an="' + x + '"')));
  pruef('B7 Rückfragen über DpAblage.bestaetigen, kein confirm()', /A\(\)\.bestaetigen\(/.test(QUELLE) && !/\bconfirm\(|\bprompt\(|\balert\(/.test(QUELLE));
  pruef('B8 Whitelabel: Gold nur als var(--wl-…)', !/[^-]#(C9A84C|E8CC7A|b8932f)\b/i.test(QUELLE.replace(/var\(--wl-[0-9a-f]{6},\s*#[0-9a-f]{6}\)/gi, '')));
  const schlecht = (QUELLE.match(/'[^'\n]{12,}'/g) || []).filter((t) => !/[{}]/.test(t)).map((t) => t.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;|&#\d+;/g, ' ')).filter((t) => /[A-Za-zÄÖÜäöü]{3,} [a-zäöü]{3,}/.test(t) && /–|;/.test(t));
  pruef('B9 kein „–“ und kein „;“ im Kundentext', !schlecht.length, schlecht.slice(0, 2).join(' | '));
  pruef('B10 Buster ab v6470 für dateiablage, ablage-explorer, dokumente-explorer v6490', ['dateiablage', 'ablage-explorer'].every((f) => new RegExp('js/' + f + '\\.js\\?v=v64[7-9]0').test(idx)) && /js\/dokumente-explorer\.js\?v=v6490/.test(idx));
  pruef('B11 390 px: Baum einklappbar', /dpx-baum\.offen/.test(QUELLE) && /data-dpdx-baum/.test(QUELLE));
  pruef('B12 Einstellungen › Dokumente: der Explorer steht IM Modal (st-dokumente-host), kein Knopf in ein zweites Fenster', /id="st-dokumente-host"/.test(st) && /getElementById\('st-dokumente-host'\)[^\n]*DpDokExplorer\.einbauen\(_dh\)/.test(st) && !/Ablage mit Ordnern öffnen/.test(st) && !/Ablage mit Ordnern öffnen/.test(QUELLE));
  pruef('B13 Objekte als Ordner mit Vorschaubild: Baum (dpdx-th) und Übersicht als Kacheln, thumbnail aus /objects', /function thHtml\(n\)/.test(QUELLE) && /function kachelHtml\(n\)/.test(QUELLE) && /dpdx-kacheln/.test(QUELLE) && /thumbnail: x\.thumbnail/.test(QUELLE));
  pruef('B14 leere Standardordner eingeklappt (Schalter „leere Ordner“), rechts klein am Ende', /data-dpdx-leer/.test(QUELLE) && /_leerAuf\[/.test(QUELLE) && /dpdx-chips/.test(QUELLE));
  pruef('B15 Fenster am Objekt: kein großes Ablagefeld (opt.fenster), 390 px Baum statt doppelter Liste', /darf && !_opt\.fenster/.test(QUELLE) && /baum-auf/.test(QUELLE));
}

/* ── C · Server ── */
function neueDb() {
  const db = { dateien: [], objekte: [], ordner: [] };
  const rows = (r) => ({ rows: r, rowCount: r.length });
  const aktiv = (d) => !d.deleted_at && d.quelle !== 'objektfoto';
  db.query = async (sql, a = []) => {
    const s = sql.replace(/\s+/g, ' ');
    if (/SELECT 1 FROM objects WHERE id = \$1 AND user_id = \$2/.test(s)) return rows(db.objekte.filter((o) => o.id === a[0] && o.user_id === a[1]));
    if (/SELECT pfad, object_id FROM ablage_ordner WHERE user_id = \$1/.test(s)) return rows(db.ordner.filter((o) => o.user_id === a[0]).map((o) => ({ pfad: o.pfad, object_id: o.object_id })));
    if (/^INSERT INTO ablage_ordner \(user_id, pfad, object_id\)/.test(s)) { const oid = a[2] || null; if (!db.ordner.some((o) => o.user_id === a[0] && o.pfad === a[1] && o.object_id === oid)) db.ordner.push({ user_id: a[0], pfad: a[1], object_id: oid }); return rows([]); }
    if (/^DELETE FROM ablage_ordner WHERE user_id = \$1 AND pfad = \$2 AND object_id IS NOT DISTINCT FROM \$3/.test(s)) { db.ordner = db.ordner.filter((o) => !(o.user_id === a[0] && o.pfad === a[1] && o.object_id === (a[2] || null))); return rows([]); }
    if (/SELECT DISTINCT ordner FROM dateien/.test(s)) return rows([...new Set(db.dateien.filter((d) => d.user_id === a[0] && aktiv(d)).map((d) => d.ordner))].map((o) => ({ ordner: o })));
    if (/SELECT id, ordner, object_id FROM dateien/.test(s)) return rows(db.dateien.filter((d) => d.user_id === a[0] && aktiv(d)).map((d) => ({ id: d.id, ordner: d.ordner, object_id: d.object_id })));
    if (/SELECT d\.id, d\.name, d\.ordner, d\.object_id/.test(s)) return rows(db.dateien.filter((d) => d.user_id === a[0] && aktiv(d)).map((d) => ({ id: d.id, name: d.name, ordner: d.ordner, object_id: d.object_id, objekt_name: null })));
    throw new Error('Mini-DB kennt die Abfrage nicht: ' + s.slice(0, 120));
  };
  return db;
}
function ladeDienst(db, mutieren) {
  const datei = P('backend/src/services/ablageOrdner.js');
  let src = fs.readFileSync(datei, 'utf8');
  if (mutieren) src = mutieren(src);
  const m = new Module(datei); m.filename = datei; m.paths = Module._nodeModulePaths(path.dirname(datei));
  m._compile(src, datei);
  const O = m.exports;
  O._setzeQuery(db.query);
  /* dateiAblage nur als Stub: aendern/loeschen/ordnerSauber, Besitzprüfung je Datei wie im echten Dienst */
  const stubPfad = P('backend/src/services/dateiAblage.js');
  const sauber = (o) => String(o || '').replace(/\\/g, '/').split('/').map((t) => t.trim()).filter((t) => t && t !== '.' && t !== '..').slice(0, 8).join('/');
  require.cache[stubPfad] = { id: stubPfad, filename: stubPfad, loaded: true, exports: {
    ordnerSauber: sauber,
    aendern: async (u, id, b) => { const d = db.dateien.find((x) => x.id === id && x.user_id === u && !x.deleted_at); if (!d) return null; if (b.ordner != null) d.ordner = b.ordner; return d; },
    loeschen: async (u, id) => { const d = db.dateien.find((x) => x.id === id && x.user_id === u && !x.deleted_at); if (!d) return false; d.deleted_at = new Date(); return true; }
  } };
  return O;
}
async function serverLauf(mutieren) {
  const db = neueDb(), O = ladeDienst(db, mutieren);
  const u1 = crypto.randomUUID(), u2 = crypto.randomUUID(), a = crypto.randomUUID(), b = crypto.randomUUID(), f = crypto.randomUUID();
  db.objekte.push({ id: a, user_id: u1 }, { id: b, user_id: u1 }, { id: f, user_id: u2 });
  const dat = (oid, ordner) => { const z = { id: crypto.randomUUID(), user_id: u1, object_id: oid, ordner, name: 'x.pdf', quelle: 'upload', deleted_at: null }; db.dateien.push(z); return z; };
  const aM = dat(a, 'Mietverträge/Alt'), bM = dat(b, 'Mietverträge/Alt'), oM = dat(null, 'Mietverträge/Alt');
  const r = {};
  await O.anlegen(u1, 'Handwerker/2026', a);
  await O.anlegen(u1, 'Privat', null);
  const l = await O.liste(u1);
  r.anlegen = l.eigene_objekt.some((x) => x.objekt === a && x.pfad === 'Handwerker/2026') && l.eigene_objekt.some((x) => x.objekt === a && x.pfad === 'Handwerker') && l.eigene.join() === 'Privat';
  let x404 = false; try { await O.anlegen(u1, 'Fremd', f); } catch (e) { x404 = e.status === 404; }
  r.fremd = x404 && !db.ordner.some((o) => o.pfad === 'Fremd');
  const u = await O.umbenennen(u1, 'Mietverträge/Alt', 'Mietverträge/Neu', a);
  r.umbNurA = u.dateien === 1 && aM.ordner === 'Mietverträge/Neu' && bM.ordner === 'Mietverträge/Alt' && oM.ordner === 'Mietverträge/Alt';
  const v = await O.loeschen(u1, 'Mietverträge/Alt', { objekt: b });
  r.rueckfrage = v.geloescht === false && v.dateien.length === 1 && !bM.deleted_at;
  const w = await O.loeschen(u1, 'Mietverträge/Alt', { objekt: b, mitDateien: true });
  r.loeschenNurB = w.dateien_geloescht === 1 && !!bM.deleted_at && !oM.deleted_at && !aM.deleted_at;
  const alt = await O.umbenennen(u1, 'Mietverträge', 'Verträge');
  r.ohneObjektWieBisher = alt.dateien === 2 && aM.ordner === 'Verträge/Neu' && oM.ordner === 'Verträge/Alt';
  const umbA = await O.umbenennen(u1, 'Handwerker', 'Firmen', a);
  r.ordnerzeilenA = umbA.pfad === 'Firmen' && db.ordner.some((o) => o.object_id === a && o.pfad === 'Firmen/2026') && !db.ordner.some((o) => o.object_id === a && o.pfad === 'Handwerker/2026');
  return r;
}
console.log('\nC  Server: Ordner je Objekt (services/ablageOrdner.js)');
const RC = await serverLauf();
pruef('C1 Ordner wird im Objekt angelegt (mit Elternordner), Allgemein bleibt in „eigene“', RC.anlegen);
pruef('C2 Ordner in einem fremden Objekt: 404, nichts angelegt', RC.fremd);
pruef('C3 Umbenennen in Objekt A trifft nur A (B und Allgemein bleiben)', RC.umbNurA);
pruef('C4 Ordner mit Dateien: erst Rückfrage mit Liste, nichts gelöscht', RC.rueckfrage);
pruef('C5 Löschen in Objekt B trifft nur B', RC.loeschenNurB);
pruef('C6 ohne Objekt-Angabe wie bisher (alle Objekte des Kontos)', RC.ohneObjektWieBisher);
pruef('C7 eigene Ordnerzeilen ziehen im Objekt mit', RC.ordnerzeilenA);
{
  const rt = fs.readFileSync(P('backend/src/routes/dateien.js'), 'utf8');
  pruef('C8 Routen geben das Objekt weiter (ohne = Allgemein, UUID, sonst 400)', /function objektAus\(v\)/.test(rt) && /ordnerDienst\.anlegen\(req\.user\.id, b\.pfad, objektAus\(b\.objekt\) \|\| null\)/.test(rt) && /umbenennen\(req\.user\.id, b\.von, b\.nach, objektAus\(b\.objekt\)\)/.test(rt) && /objekt: objektAus\(req\.query\.objekt\)/.test(rt));
  const mg = fs.existsSync(P('backend/migrations/152_ablage_ordner_objekt.sql')) ? fs.readFileSync(P('backend/migrations/152_ablage_ordner_objekt.sql'), 'utf8') : '';
  pruef('C9 Migration 152: object_id mit ON DELETE CASCADE, eindeutig je Konto/Objekt/Pfad', /ADD COLUMN IF NOT EXISTS object_id UUID NULL REFERENCES objects\(id\) ON DELETE CASCADE/.test(mg) && /CREATE UNIQUE INDEX IF NOT EXISTS ablage_ordner_eindeutig/.test(mg) && /DROP CONSTRAINT IF EXISTS ablage_ordner_pkey/.test(mg));
}

/* ── G · Gegenproben ── */
console.log('\nG  Gegenproben');
{
  const ohneObjekt = QUELLE.replace('function okey(d) { return d.object_id || OHNE; }', 'function okey(d) { return OHNE; }');
  const g1 = pruefeModell(ladeExplorer(ohneObjekt));
  pruef('G1 Modell ohne Objektbezug (alle Dateien in einem Topf): A2 und A7 werden rot', ohneObjekt !== QUELLE && g1.richtig === false && g1.jeObjekt === false);
  const g2 = await serverLauf((s) => s.replace("function trifft(objekt, oid) { return objekt === undefined ||", 'function trifft(objekt, oid) { return true ||'));
  pruef('G2 Dienst ohne Objektfilter: C3 und C5 werden rot', g2.umbNurA === false && g2.loeschenNurB === false);
  const g3 = pruefeModell(ladeExplorer(QUELLE.replace("(k === OHNE ? ALLGEMEIN : std).concat(eig)", "(k === OHNE ? ALLGEMEIN : []).concat(eig)")));
  pruef('G3 ohne Standardordner je Objekt: A8 wird rot', g3.standard === false);
  const q4 = QUELLE.replace('knoten = rest.concat([allgemein]);', 'knoten = [allgemein].concat(rest);');
  const g4 = pruefeModell(ladeExplorer(q4));
  pruef('G4 Allgemein wieder vorn: A11 und A12 werden rot', q4 !== QUELLE && g4.allgemeinAmEnde === false && g4.reihe === false);
  const q5 = QUELLE.replace('return gruppe(a) - gruppe(b) ||', 'return');
  const g5 = pruefeModell(ladeExplorer(q5));
  pruef('G5 ohne Gruppe Bestand/Ankauf/Verloren: A12 wird rot', q5 !== QUELLE && g5.reihe === false);
  const q6 = QUELLE.replace('return rang(a.o) - rang(b.o) || a.i - b.i;', 'return a.i - b.i;');
  const g6 = pruefeModell(ladeExplorer(q6));
  pruef('G6 leere Ordner nicht ans Ende: A16 wird rot', q6 !== QUELLE && g6.leerAmEnde === false);
}

console.log('\n' + (fehler ? 'ROT: ' + fehler + ' von ' + (gut + fehler) : 'Alles grün: ' + gut + ' Punkte'));
process.exit(fehler ? 1 : 0);
