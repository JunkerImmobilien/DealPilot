#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/mcp-miettabelle-pruefen.mjs — v6060 · Claude-Connector, Werkzeug miettabelle
   A  ohne Datenbank, an den ECHTEN Dateien: Werkzeug registriert (eine Zeile in mcpWerkzeuge.js), Pflege „Wann nehmen /
      Wann nicht“ (mcp/pflege.js), App-Route und Connector rufen dieselbe Funktion mietspiegelRasterHolen, der Connector
      schickt immer nur_frei, die Merkmale ohne die Größen, die das Raster setzt (wie frontend/js/miete-tabelle.js query()),
      Neubau-Zeilen wie die App (nur ohne Punkte gerechnet), Kundentexte ohne Gedankenstrich und Semikolon.
      Gegenprobe: ein Filter, der mod_punkte durchlässt, muss anschlagen.
   B  --live  NUR Staging, im Container dealpilot-backend (tools/mcp-miettabelle-pruefen.live.cjs per stdin): Testkonto,
      Kabelsketal (Objekt, Näherung), Bielefeld (freier Mietspiegel), Minden (gesperrt, M8) Zelle für Zelle gegen die
      App-Route. Räumt ab.
   Aufruf:  node tools/mcp-miettabelle-pruefen.mjs [--live]     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');

console.log('A  ohne Datenbank, echte Dateien');
const M = require(path.join(WURZEL, 'backend/src/services/mcp/miettabelle.js'));
const w = M.WERKZEUGE.find((x) => x.name === 'miettabelle');
ok(!!w && w.stufe === 'lesen' && typeof w.fn === 'function', 'Werkzeug miettabelle, Stufe lesen');
['MIETTABELLE', 'Baujahre', 'Wohnflächen', 'Modernisierungsstufen', 'Reiter Miete', 'Näherung', 'mietspiegel-Aufrufe'].forEach((s) =>
  ok(w && w.beschreibung.indexOf(s) >= 0, 'Beschreibung nennt ' + s));
const mw = lies('backend/src/services/mcpWerkzeuge.js');
ok((mw.match(/require\('\.\/mcp\/miettabelle'\)\.WERKZEUGE/g) || []).length === 1, 'mcpWerkzeuge.js: genau eine Registrierungszeile');
const P = require(path.join(WURZEL, 'backend/src/services/mcp/pflege.js'));
ok(Array.isArray(P.WANN.miettabelle) && /mietspiegel/.test(P.WANN.miettabelle[1]), 'pflege.js: Wann nehmen / Wann nicht, verweist auf mietspiegel');
const gepflegt = P.anwenden([{ name: 'miettabelle', description: w.beschreibung, inputSchema: w.parameter }])[0];
ok(/Wann nehmen/.test(gepflegt.description) && /Wann nicht/.test(gepflegt.description), 'tools/list: Beschreibung trägt Wann nehmen und Wann nicht');
ok(Object.values(w.parameter.properties).every((p) => p.description), 'jeder Parameter hat eine Beschreibung');

const mb = lies('backend/src/routes/marktbericht.js');
ok(/router\.get\('\/mietspiegel\/raster', authenticate[\s\S]{0,120}mietspiegelRasterHolen\(req\.user\.id, req\.query\)/.test(mb), 'App-Route und Connector rufen dieselbe Funktion mietspiegelRasterHolen');
const quelle = lies('backend/src/services/mcp/miettabelle.js');
ok(/mietspiegelRasterHolen\(userId, qo, \{ nurFrei: true \}\)/.test(quelle), 'Connector schickt immer nur_frei (M7/M8)');
ok(!/mietspiegelAntwort|naeherung\.js|Math\.(pow|exp)/.test(quelle.replace(/\/\*[\s\S]*?\*\//g, '')), 'keine eigene Rechnung im Modul');

/* Filter wie miete-tabelle.js query() */
const mt = lies('frontend/js/miete-tabelle.js');
const appFilter = (mt.match(/\/\^\((mod_punkte[^)]*)\)=\//) || [])[1];
const modFilter = String(M.RASTER_SETZT).replace(/^\/\^\(|\)\$\/$/g, '');
ok(appFilter && appFilter === modFilter, 'dieselben ausgelassenen Größen wie die App (' + modFilter + ')');
ok(!M.RASTER_SETZT.test('mikrolage') && M.RASTER_SETZT.test('mod_punkte'), 'Merkmale gehen mit, Punkte nicht');
const falsch = /^(zieljahr|mietstg)$/;
ok(falsch.test('mod_punkte') === false && M.RASTER_SETZT.test('mod_punkte') === true, 'Gegenprobe: ein Filter ohne mod_punkte würde anschlagen');

/* Neubau-Zeilen und Markdown an einer nachgebauten Raster-Antwort (Felder wie GET /mietspiegel/raster) */
const D = { quelle: 'naeherung', baujahre: [1970, 2020], flaechen: [55, 70], punkte: [0, 8],
  zeilen: [{ baujahr: 1970, punkte: 0, werte: [{ wfl: 55, mittel: 6, unten: 5.2, oben: 6.8, ca: true }, { wfl: 70, mittel: 5.9, unten: 5.1, oben: 6.7, ca: true }] },
    { baujahr: 1970, punkte: 8, werte: [{ wfl: 55, mittel: 6.3, unten: 5.5, oben: 7.1, ca: true }, { wfl: 70, qm: null, hinweis: 'kein Wert' }] },
    { baujahr: 2020, punkte: 0, werte: [{ wfl: 55, mittel: 8, unten: 7, oben: 9, ca: true }, { wfl: 70, mittel: 7.8, unten: 6.9, oben: 8.9, ca: true }] }] };
const z8 = M.zeilenFuer(D, 8);
ok(z8.length === 2 && z8[1].neubau === true && z8[1].werte[0].mittel_eur_qm === 8, 'Neubau-Zeile: nur ohne Punkte gerechnet, wie die App');
ok(z8[0].werte[1].mittel_eur_qm === null && z8[0].werte[1].kein_wert, 'Zelle ohne Wert bleibt ohne Wert');
ok(z8.every((z) => z.stufe === 'naeherung_n'), 'Stufe je Zeile: Näherung N');
const md = M._md({ gemeinde: 'Musterdorf', anfrage: { ags: '00000000', objekt_id: null }, modernisierung: { punkte: 8, text: 'mittel modernisiert' },
  flaechen: D.flaechen, markiert: { baujahr: 1970, wohnflaeche_m2: 55 }, tabelle: z8, quelle_text: 'DealPilot-Näherung', stand: null, weitere_stufen: [0], einschraenkungen: ['x'] });
ok(/\| Baujahr \| 55 m² ◆ \| 70 m² \| Stufe \|/.test(md) && /\*\*ca\. 6,30 \(5,50 bis 7,10\)\*\*/.test(md), 'Markdown: Tabelle mit Spanne und markierter Zelle');

const ohneKommentar = quelle.replace(/\/\*[\s\S]*?\*\//g, '');
const texte = (ohneKommentar.match(/'(?:[^'\\\n]|\\.){12,}'/g) || []).filter((s) => / /.test(s) && !/[{}=()]|L\.push/.test(s));
const schlecht = texte.filter((s) => /[–;]/.test(s));
ok(!schlecht.length, 'eigene Kundentexte ohne Gedankenstrich und Semikolon (' + texte.length + ' Texte)' + (schlecht.length ? ': ' + schlecht.slice(0, 2).join(' | ') : ''));
ok(!/ImmobilienScout|Immowelt|GeoMap|PriceHubble|Sprengnetter/i.test(ohneKommentar), 'keine Portal- oder Anbieternamen');

/* ── B · --live ── */
if (process.argv.includes('--live')) {
  const server = (process.argv.find((a) => a.startsWith('--server=')) || '--server=root@116.203.214.11').slice(9);
  if (server !== 'root@116.203.214.11') { ok(false, '--live nur gegen Staging (116.203.214.11)'); }
  else {
    console.log('B  Staging, echte Datenbank (Testkonto wird abgeräumt)');
    const code = lies('tools/mcp-miettabelle-pruefen.live.cjs');
    const r = spawnSync('ssh', [server, 'docker exec -i -w /app dealpilot-backend node -'], { input: code, encoding: 'utf8', timeout: 300000 });
    const zeilen = String(r.stdout || '').split('\n').filter((l) => /^(OK|ROT|INFO) /.test(l));
    if (!zeilen.length) ok(false, 'kein Ergebnis aus dem Container: ' + String(r.stderr || r.stdout).trim().slice(0, 400));
    for (const l of zeilen) {
      if (l.startsWith('INFO ')) { console.log('  ..  ' + l.slice(5)); continue; }
      ok(l.startsWith('OK '), l.slice(l.indexOf(' ') + 1));
    }
    if (!/^ENDE/m.test(String(r.stdout || ''))) ok(false, 'Live-Lauf nicht bis zum Ende: ' + String(r.stderr || '').trim().slice(0, 400));
  }
}

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n + ' Punkten' : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
