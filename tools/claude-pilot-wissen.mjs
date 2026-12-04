#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/claude-pilot-wissen.mjs — claude-pilot-1 · Wissensbasis des Claude-Piloten aus dem echten Werkzeugbestand

   Liest aus dem Code (ohne Datenbank, ohne Netz, Pool-Attrappe wie tools/mcp-werkzeuge-pruefen.mjs):
     · services/mcpWerkzeuge.liste() mit visuell.listeErgaenzen()   = DealPilot-Werkzeuge wie in tools/list
     · services/mcpRechte.gruppe()                                   = immer | lesen | schreiben | pdf | kostet
     · _meta.ui.resourceUri                                          = Ansicht (ui://dealpilot/…)
     · services/mcp/*.js mit eintrag() und NAME (nur git-getrackt)  = Werkzeuge, die der Hub freischaltet (tagesplan)
       und deren AKTIONEN als hub_<aktion>
     · services/mcp/prompts.js liste()                               = geführte Abläufe
   und die Kundentexte aus tools/claude-pilot-tabelle.mjs. Schreibt frontend/js/claude-pilot-wissen.js.

   Aufruf:  node tools/claude-pilot-wissen.mjs            schreiben
            node tools/claude-pilot-wissen.mjs --pruefen  nur prüfen (Abdeckung, Datei aktuell), RC=1 bei ROT
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ZIEL = path.join(WURZEL, 'frontend', 'js', 'claude-pilot-wissen.js');
const require = createRequire(import.meta.url);

let _code = null;
/** Werkzeugbestand aus dem Code: [{name, gruppe, ansicht, hub, titel}], prompts: [name] */
export function werkzeugeAusCode() {
  if (_code) return _code;
  const POOL = { query: async () => ({ rows: [], rowCount: 0 }) };
  const origLoad = Module._load;
  Module._load = function (req) {
    if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === './pool') return POOL;
    if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
      try { return origLoad.apply(this, arguments); } catch (e) {
        if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
        const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
        return leer;
      }
    }
    return origLoad.apply(this, arguments);
  };
  const stumm = console.warn, stumm2 = console.log;
  console.warn = () => {}; console.log = () => {};
  delete process.env.HUB_MCP_SECRET;
  try {
    const S = (p) => path.join(WURZEL, 'backend', 'src', 'services', p);
    const W = require(S('mcpWerkzeuge.js'));
    const V = require(S('mcp/visuell.js'));
    const R = require(S('mcpRechte.js'));
    const P = require(S('mcp/prompts.js'));
    const liste = V.listeErgaenzen(W.liste());
    const out = liste.map((w) => {
      const f = W.finde(w.name);
      const ui = w._meta && w._meta.ui && w._meta.ui.resourceUri;
      return { name: w.name, gruppe: R.gruppe(w.name, f && f.stufe), ansicht: !!ui, hub: false, titel: w.title || w.name };
    });
    /* Werkzeuge, die nur mit verknüpftem Hub gelistet werden (eintrag(s) in mcpRpc), nur getrackte Dateien = auf staging */
    const getrackt = new Set(spawnSync('git', ['ls-files', 'backend/src/services/mcp/'], { cwd: WURZEL, encoding: 'utf8' }).stdout
      .split(/\r?\n/).filter(Boolean).map((z) => path.basename(z)));
    const dir = S('mcp');
    for (const d of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
      if (!getrackt.has(d)) continue;
      const quelle = fs.readFileSync(path.join(dir, d), 'utf8');
      if (!/function eintrag\s*\(/.test(quelle)) continue;
      const M = require(path.join(dir, d));
      if (!M || typeof M.eintrag !== 'function' || !M.NAME) continue;
      out.push({ name: M.NAME, gruppe: 'lesen', ansicht: !!M.UI_URI, hub: true, titel: M.NAME });
      if (M.AKTIONEN && typeof M.AKTIONEN === 'object') {
        Object.values(M.AKTIONEN).forEach((a) => { if (!out.some((x) => x.name === 'hub_' + a)) out.push({ name: 'hub_' + a, gruppe: 'hub', ansicht: false, hub: true, titel: 'hub_' + a }); });
      }
    }
    _code = { werkzeuge: out, prompts: P.liste().map((p) => p.name) };
    return _code;
  } finally {
    Module._load = origLoad; console.warn = stumm; console.log = stumm2;
  }
}

export async function tabelle() { return import(pathToFileURL(path.join(WURZEL, 'tools', 'claude-pilot-tabelle.mjs')).href); }

/** Baut Inhalt und Befunde. → { text, rot: [..], zahlen } */
export async function bauen(ueber) {
  const T = ueber || await tabelle();   /* ueber: geänderte Tabelle für die Gegenprobe des Prüfers */
  const C = werkzeugeAusCode();
  const rot = [];
  const imCode = new Map(C.werkzeuge.map((w) => [w.name, w]));
  const rubrikIds = new Set(T.RUBRIKEN.map((r) => r.id));
  const ids = new Set();
  const abgedeckt = new Set(Object.keys(T.INTERN));
  const promptsAbgedeckt = new Set();
  Object.keys(T.INTERN).forEach((n) => { if (!imCode.has(n)) rot.push('INTERN nennt ' + n + ', das es im Code nicht gibt'); if (!String(T.INTERN[n] || '').trim()) rot.push('INTERN ' + n + ' ohne Grund'); });
  const eintraege = T.EINTRAEGE.map((e) => {
    if (ids.has(e.id)) rot.push('Eintrag doppelt: ' + e.id);
    ids.add(e.id);
    (e.rubriken || []).forEach((r) => { if (!rubrikIds.has(r)) rot.push(e.id + ': unbekannte Rubrik ' + r); });
    if (!(e.rubriken || []).length) rot.push(e.id + ': ohne Rubrik');
    const ws = (e.werkzeuge || []).map((n) => {
      const w = imCode.get(n);
      if (!w) { rot.push(e.id + ': Werkzeug ' + n + ' steht nicht im Code (staging)'); return null; }
      abgedeckt.add(n); return w;
    }).filter(Boolean);
    (e.prompts || []).forEach((p) => { if (C.prompts.indexOf(p) < 0) rot.push(e.id + ': Ablauf ' + p + ' steht nicht im Code'); else promptsAbgedeckt.add(p); });
    const hub = !!e.hub || (ws.length > 0 && ws.every((w) => w.hub));
    const fragt = ws.some((w) => w.gruppe === 'schreiben' || w.gruppe === 'kostet');
    const kostet = ws.some((w) => w.gruppe === 'kostet');
    return { id: e.id, rubriken: e.rubriken, frage: e.frage, antwort: e.antwort, sagen: e.sagen || '', kosten: e.kosten || '',
      hub: hub, fragtVorher: fragt, kostet: kostet, ansicht: ws.some((w) => w.ansicht), pdf: ws.some((w) => w.gruppe === 'pdf'),
      werkzeuge: ws.map((w) => w.name), worte: e.worte || '' };
  });
  C.werkzeuge.forEach((w) => { if (!abgedeckt.has(w.name)) rot.push('Werkzeug ohne Eintrag in der Wissensbasis: ' + w.name + ' (' + w.gruppe + (w.hub ? ', Hub' : '') + ')'); });
  C.prompts.forEach((p) => { if (!promptsAbgedeckt.has(p)) rot.push('Geführter Ablauf ohne Eintrag: ' + p); });
  T.RUBRIKEN.forEach((r) => { if (!eintraege.some((e) => e.rubriken.indexOf(r.id) >= 0)) rot.push('Rubrik ohne Eintrag: ' + r.id); });
  const daten = {
    werkzeuge: C.werkzeuge.length, eintraege: eintraege.length,
    rubriken: T.RUBRIKEN, liste: eintraege, synonyme: T.SYNONYME, datenschutz: T.DATENSCHUTZ
  };
  const text = '/* claude-pilot-wissen.js · claude-pilot-1 · ERZEUGT von tools/claude-pilot-wissen.mjs aus dem Werkzeugbestand\n'
    + '   (services/mcpWerkzeuge.liste(), services/mcp/*.js) und den Texten in tools/claude-pilot-tabelle.mjs. Nicht von Hand ändern,\n'
    + '   neu erzeugen mit: node tools/claude-pilot-wissen.mjs */\n'
    + 'window.DpClaudePilotWissen = ' + JSON.stringify(daten, null, 1) + ';\n';
  return { text, rot, zahlen: { werkzeuge: C.werkzeuge.length, eintraege: eintraege.length, rubriken: T.RUBRIKEN.length, prompts: C.prompts.length,
    intern: Object.keys(T.INTERN).length } };
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const nurPruefen = process.argv.includes('--pruefen');
  const r = await bauen();
  r.rot.forEach((t) => console.log('  ROT  ' + t));
  const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
  if (nurPruefen) {
    if (alt !== r.text) { console.log('  ROT  frontend/js/claude-pilot-wissen.js ist nicht aktuell (node tools/claude-pilot-wissen.mjs)'); r.rot.push('veraltet'); }
  } else if (!r.rot.length) {
    if (alt !== r.text) fs.writeFileSync(ZIEL, r.text);
    console.log('  geschrieben: frontend/js/claude-pilot-wissen.js');
  }
  console.log('  Werkzeuge im Code ' + r.zahlen.werkzeuge + ', Einträge ' + r.zahlen.eintraege + ', Rubriken ' + r.zahlen.rubriken
    + ', Abläufe ' + r.zahlen.prompts + ', intern ' + r.zahlen.intern + (r.rot.length ? ', ROT ' + r.rot.length : ', sauber'));
  process.exit(r.rot.length ? 1 : 0);
}
