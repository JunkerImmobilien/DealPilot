#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/pilot-wissen.mjs — pilot-eins-1 · EINE Wissensbasis für den EINEN Piloten

   Führt zusammen, ohne einen Text zu kürzen oder umzuschreiben:
     · frontend/js/help.js            HELP_TOPICS (alle Themen und Abschnitte, auch Vorschau-Themen mit Feld vorschau)
     · frontend/js/claude-pilot-wissen.js   Fähigkeiten von DealPilot für Claude (erzeugt von tools/claude-pilot-wissen.mjs)
     · frontend/js/tooltip-content.js       Feld-Erklärungen (dieselben Texte wie das Fragezeichen am Feld)
     · tools/pilot-tabelle.mjs              Atlas-Ablauf, Videos und App-Ziel je Thema, Schnellzugriffe
   und schreibt frontend/js/pilot-wissen.js (window.DpPilotWissen). Nie von Hand ändern.

   Aufruf:  node tools/pilot-wissen.mjs            schreiben
            node tools/pilot-wissen.mjs --pruefen  nur prüfen (Datei aktuell, Zuordnungen gültig), RC=1 bei ROT
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ZIEL = path.join(WURZEL, 'frontend', 'js', 'pilot-wissen.js');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

export async function tabelle() { return import(pathToFileURL(path.join(WURZEL, 'tools', 'pilot-tabelle.mjs')).href); }

/** help.js wie im Browser laden (ohne DOM) → HELP_TOPICS */
export function hilfeThemen(quelle) {
  const doc = { readyState: 'complete', getElementById: () => null, addEventListener() {}, createElement: () => ({ style: {} }), querySelectorAll: () => [], head: { appendChild() {} }, body: { classList: { add() {}, remove() {} } } };
  const ctx = { document: doc, localStorage: { getItem: () => null, setItem() {} }, console: { log() {}, warn() {} }, setTimeout() {} };
  ctx.window = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(quelle || lies('frontend/js/help.js'), ctx, { filename: 'help.js' });
  return JSON.parse(JSON.stringify(ctx.DealPilotHilfe.alleThemen()));
}
function fensterWert(datei, name) {
  const ctx = { console: { log() {}, warn() {} } }; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(lies(datei), ctx, { filename: datei });
  return JSON.parse(JSON.stringify(ctx[name]));
}
export function atlasAblaeufe() {
  const ctx = { window: {}, document: { readyState: 'complete' }, console: { log() {}, warn() {} } };
  ctx.window.matchMedia = () => ({ matches: false });
  vm.createContext(ctx);
  const q = lies('frontend/js/prozess-atlas.js');
  vm.runInContext(q, ctx);
  const ids = {};
  ctx.window.DealPilotAtlas.PROZESSE.forEach((P) => { ids[P.id] = P.name; });
  /* der Ablauf „DealPilot für Claude“ kommt erst mit der Vorschau mcp dazu (vorschauAblaeufe) */
  const m = q.match(/id: 'claude', vorschau: 'mcp', name: '([^']+)'/);
  if (m) ids.claude = m[1];
  return ids;
}

/** → { daten, text, rot[], zahlen } */
export async function bauen(ueber) {
  const T = ueber || await tabelle();
  const rot = [];
  const themen = hilfeThemen();
  const C = fensterWert('frontend/js/claude-pilot-wissen.js', 'DpClaudePilotWissen');
  const tips = fensterWert('frontend/js/tooltip-content.js', 'DpTooltips').content;
  const vj = JSON.parse(lies('frontend/landing/assets/videothek/videos.json'));
  const videoListe = [];
  (vj.videos || []).forEach((v) => videoListe.push(v));
  const videoTitel = {}; videoListe.forEach((v) => { videoTitel[v.id] = v.titel; });
  const atlas = atlasAblaeufe();

  const rubriken = [], eintraege = [];
  let nHilfe = 0;
  themen.forEach((t) => {
    const z = T.RUBRIK_ZUSATZ[t.id];
    if (!z) rot.push('Hilfe-Thema ohne Zeile in RUBRIK_ZUSATZ: ' + t.id);
    const zz = z || {};
    if (zz.atlas && !atlas[zz.atlas]) rot.push('Thema ' + t.id + ': Atlas-Ablauf ' + zz.atlas + ' gibt es nicht');
    (zz.videos || []).forEach((v) => { if (!videoTitel[v]) rot.push('Thema ' + t.id + ': Video ' + v + ' gibt es nicht'); });
    const r = { id: t.id, titel: t.title, satz: t.desc || '', gruppen: [] };
    if (t.vorschau) r.vorschau = t.vorschau;
    if (zz.atlas) r.atlas = zz.atlas;
    if (zz.videos && zz.videos.length) r.videos = zz.videos;
    if (zz.app) r.app = zz.app;
    const ids = [];
    t.sections.forEach((s, i) => {
      const e = { id: 'h-' + t.id + '-' + i, r: t.id, frage: s.h, a: s.body, q: 'hilfe' };
      if (t.vorschau) e.vorschau = t.vorschau;
      eintraege.push(e); ids.push(e.id); nHilfe++;
    });
    if (t.id === 'claude') {
      r.gruppen.push({ id: 'grund', titel: 'Einrichten und Grundlagen', e: ids });
      C.rubriken.forEach((cr) => {
        r.gruppen.push({ id: cr.id, titel: cr.titel, satz: cr.satz, e: C.liste.filter((x) => x.rubriken.indexOf(cr.id) >= 0).map((x) => 'c-' + x.id) });
      });
      C.liste.forEach((x) => {
        const e = { id: 'c-' + x.id, r: 'claude', frage: x.frage, a: x.antwort, q: 'claude', vorschau: 'mcp', worte: x.worte };
        if (x.sagen) e.sagen = x.sagen;
        if (x.kosten) e.kosten = x.kosten;
        const m = [];
        if (x.ansicht) m.push('ansicht'); if (x.pdf) m.push('pdf'); if (x.fragtVorher) m.push('fragt'); if (x.kostet) m.push('kostet'); if (x.hub) m.push('hub');
        if (m.length) e.m = m;
        eintraege.push(e);
      });
    } else r.gruppen.push({ id: 'alle', titel: '', e: ids });
    rubriken.push(r);
  });
  Object.keys(T.RUBRIK_ZUSATZ).forEach((k) => { if (!themen.some((t) => t.id === k)) rot.push('RUBRIK_ZUSATZ nennt ein Thema, das es in help.js nicht gibt: ' + k); });

  /* Feld-Erklärungen */
  const fr = { id: 'felder', titel: 'Felder erklärt', satz: 'Jedes Feld mit seiner Erklärung, wie beim Fragezeichen am Feld.', gruppen: [] };
  const gruppen = {};
  Object.keys(tips).forEach((k) => {
    const c = tips[k]; if (!c || !c.title) return;
    const p = k.split('.')[0];
    if (!T.FELD_GRUPPEN[p]) rot.push('Feld-Erklärung ohne Gruppe in FELD_GRUPPEN: ' + k);
    const e = { id: 'f-' + k, r: 'felder', frage: c.title, a: c.body || '', q: 'feld', tip: k };
    if (c.example) e.bsp = c.example;
    if (c.paragraph) e.par = c.paragraph;
    eintraege.push(e);
    (gruppen[p] = gruppen[p] || []).push(e.id);
  });
  Object.keys(T.FELD_GRUPPEN).forEach((p) => { if (gruppen[p]) fr.gruppen.push({ id: p, titel: T.FELD_GRUPPEN[p], e: gruppen[p] }); });
  rubriken.push(fr);

  const videos = {};
  rubriken.forEach((r) => (r.videos || []).forEach((v) => { videos[v] = videoTitel[v]; }));
  const daten = {
    stand: { hilfeThemen: themen.length, hilfeAbschnitte: nHilfe, claude: C.liste.length, felder: Object.keys(tips).length, aktionen: T.AKTIONEN.length, eintraege: eintraege.length, rubriken: rubriken.length },
    rubriken, eintraege,
    aktionen: T.AKTIONEN,
    synonyme: C.synonyme,
    datenschutz: C.datenschutz,
    videos,
    atlas
  };
  const text = '/* pilot-wissen.js · pilot-eins-1 · ERZEUGT von tools/pilot-wissen.mjs aus help.js (HELP_TOPICS), claude-pilot-wissen.js,\n'
    + '   tooltip-content.js und tools/pilot-tabelle.mjs. Nicht von Hand ändern, neu erzeugen mit: node tools/pilot-wissen.mjs */\n'
    + 'window.DpPilotWissen = ' + JSON.stringify(daten, null, 0) + ';\n';
  return { daten, text, rot, zahlen: daten.stand, themen };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await bauen();
  const z = r.zahlen;
  console.log('Hilfe ' + z.hilfeThemen + ' Themen / ' + z.hilfeAbschnitte + ' Abschnitte, Claude ' + z.claude + ', Felder ' + z.felder + ', Aktionen ' + z.aktionen
    + ' → ' + z.eintraege + ' Einträge in ' + z.rubriken + ' Rubriken');
  r.rot.forEach((t) => console.log('  ROT ' + t));
  const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
  if (process.argv.includes('--pruefen')) {
    const aktuell = alt === r.text;
    console.log(aktuell ? 'Datei aktuell' : 'Datei NICHT aktuell (node tools/pilot-wissen.mjs)');
    process.exit(r.rot.length || !aktuell ? 1 : 0);
  }
  if (alt !== r.text) { fs.writeFileSync(ZIEL, r.text); console.log('geschrieben ' + path.relative(WURZEL, ZIEL) + ' (' + r.text.length + ' Zeichen)'); }
  else console.log('unverändert');
  process.exit(r.rot.length ? 1 : 0);
}
