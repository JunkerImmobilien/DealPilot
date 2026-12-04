#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * geheimnis-ausgabe-pruefen.mjs — v6180 · keine Geheimnisse in den Startausgaben
 *
 * Befund 04.12.2026: backend/src/db/migrate.js schrieb bei jedem Start DATABASE_URL samt Passwort ins Protokoll
 * (docker logs dealpilot-backend). Seit v6180 nur noch postgres://user:***@host/db (utils/adresseMaskieren.js).
 *
 *   A  adresseMaskieren: Passwort nie im Ergebnis, Abfrageteil fällt weg, Adresse ohne Schema, ohne Passwort, leer.
 *   B  echter Lauf: node backend/src/db/migrate.js mit einer Prüf-DATABASE_URL (Passwort = Prüfwort), Datenbank-Pool als
 *      Attrappe (Verbindung scheitert wie ohne Server). Ausgabe (stdout + stderr) enthält das Prüfwort NICHT und die
 *      Adresse maskiert (':***@').
 *   C  Quelltext der Startwege (Backend: index.js, config.js, db/migrate.js, db/pool.js · mb-Backend: server.js, lib/migrate.js,
 *      lib/db.js, lib/seed.js): kein console.* gibt connectionString, DATABASE_URL oder process.env.*SECRET|KEY|TOKEN|PASSWORD aus.
 *   G  Gegenprobe: die alte Zeile (unmaskiert) und ein Maskierer, der nichts tut, müssen ROT werden.
 *
 * Aufruf: node tools/geheimnis-ausgabe-pruefen.mjs     RC 0 = sauber
 * ══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }
const PRUEFWORT = 'PruefGeheimnis7x';

/* ── A ── */
console.log('A  adresseMaskieren');
const { adresseMaskieren } = require(path.join(WURZEL, 'backend/src/utils/adresseMaskieren.js'));
function maskiertSauber(m) {
  const faelle = [
    ['postgres://dealpilot:' + PRUEFWORT + '@dealpilot-postgres:5432/dealpilot_db', 'postgres://dealpilot:***@dealpilot-postgres:5432/dealpilot_db'],
    ['postgresql://mb:' + PRUEFWORT + '@dealpilot-mb-db/marktbericht?sslmode=require&password=' + PRUEFWORT, 'postgresql://mb:***@dealpilot-mb-db/marktbericht'],
    ['postgres://nutzer:p%40' + PRUEFWORT + '@h:5432/db', 'postgres://nutzer:***@h:5432/db'],
    ['nutzer:' + PRUEFWORT + '@h/db', 'nutzer:***@h/db'],
    ['postgres://nutzer@h:5432/db', 'postgres://nutzer@h:5432/db'],
    ['', '']
  ];
  return faelle.map(([ein, soll]) => ({ ein: ein.split(PRUEFWORT).join('…'), ist: m(ein), soll, gut: m(ein) === soll && m(ein).indexOf(PRUEFWORT) < 0 }));
}
maskiertSauber(adresseMaskieren).forEach((f) => ok(f.gut, (f.ein || '(leer)') + ' → ' + (f.gut ? f.ist : f.ist.replace(PRUEFWORT, '[PRÜFWORT]') + ' statt ' + f.soll)));

/* ── B ── */
console.log('B  echter Lauf von backend/src/db/migrate.js (Pool als Attrappe, ohne Datenbank)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'geheimnis-'));
const harness = path.join(tmp, 'attrappe.cjs');
fs.writeFileSync(harness, `
const Module = require('module'); const path = require('path');
const orig = Module._load;
const fehlt = () => { const e = new Error('connect ECONNREFUSED 127.0.0.1:1'); e.code = 'ECONNREFUSED'; throw e; };
const POOL = { pool: { end: async () => {} }, query: async () => fehlt(), transaction: async () => fehlt() };
Module._load = function (req) {
  if (/[\\\\/]db[\\\\/]pool(\\.js)?$/.test(req) || req === './pool') return POOL;
  if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
  if (!req.startsWith('.') && !path.isAbsolute(req) && !Module.isBuiltin(req)) {
    try { return orig.apply(this, arguments); } catch (e) { const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer }); return leer; }
  }
  return orig.apply(this, arguments);
};
`);
function lauf(datei) {
  const r = spawnSync(process.execPath, ['-r', harness, datei], { cwd: path.join(WURZEL, 'backend'), encoding: 'utf8', timeout: 30000,
    env: Object.assign({}, process.env, { DATABASE_URL: 'postgres://dealpilot:' + PRUEFWORT + '@dealpilot-postgres:5432/dealpilot_db', NODE_ENV: 'development' }) });
  return String(r.stdout || '') + String(r.stderr || '');
}
function ausgabeSauber(aus) { return aus.indexOf(PRUEFWORT) < 0 && /Database: postgres:\/\/dealpilot:\*\*\*@dealpilot-postgres:5432\/dealpilot_db/.test(aus); }
const aus = lauf(path.join(WURZEL, 'backend/src/db/migrate.js'));
ok(/Junker Backend Migration/.test(aus), 'migrate.js ist gelaufen (Kopfzeile in der Ausgabe)');
ok(ausgabeSauber(aus), 'Ausgabe ohne Passwort, Adresse maskiert (Database: postgres://dealpilot:***@…)' + (aus.indexOf(PRUEFWORT) >= 0 ? ' · PRÜFWORT GEFUNDEN' : ''));

/* ── C ── */
console.log('C  Quelltext der Startwege');
const STARTWEGE = ['backend/src/index.js', 'backend/src/config.js', 'backend/src/db/migrate.js', 'backend/src/db/pool.js',
  'marktbericht/backend/src/server.js', 'marktbericht/backend/src/lib/migrate.js', 'marktbericht/backend/src/lib/db.js', 'marktbericht/backend/src/lib/seed.js'];
const VERBOTEN = /console\.(log|info|warn|error)\([^\n]*(connectionString|DATABASE_URL|process\.env\.[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD|PASS)\b)/;
function quelltextSauber(lesen) {
  return STARTWEGE.map((f) => {
    const zeilen = lesen(f).split('\n');
    const treffer = zeilen.map((z, i) => ({ z, i })).filter((x) => VERBOTEN.test(x.z) && !/adresseMaskieren\(/.test(x.z));
    return { f, treffer };
  });
}
const lies = (f) => fs.readFileSync(path.join(WURZEL, f), 'utf8');
quelltextSauber(lies).forEach((x) => ok(!x.treffer.length, x.f + (x.treffer.length ? ': Zeile ' + x.treffer.map((t) => t.i + 1).join(', ') : ' ohne ungemaskierte Geheimnis-Ausgabe')));

/* ── G ── */
console.log('G  Gegenprobe (je eine Manipulation muss ROT werden)');
const alteZeile = "  console.log(`  Database: ${config.db.connectionString || `${config.db.host}:${config.db.port}/${config.db.database}`}`);";
const mitAlt = (f) => (f === 'backend/src/db/migrate.js' ? lies(f) + '\n' + alteZeile + '\n' : lies(f));
ok(quelltextSauber(mitAlt).some((x) => x.treffer.length), 'Gegenprobe rot: die alte Zeile (connectionString unmaskiert) im Quelltext');
ok(maskiertSauber((x) => String(x || '')).some((f) => !f.gut), 'Gegenprobe rot: ein Maskierer, der nichts tut');
const kopie = path.join(tmp, 'migrate-alt.js');
fs.writeFileSync(kopie, lies('backend/src/db/migrate.js')
  .replace(/console\.log\('  Database: ' \+ [^\n]*\n/, alteZeile + '\n')
  .replace("require('./pool')", "require('" + path.join(WURZEL, 'backend/src/db/pool.js').replace(/\\/g, '/') + "')")
  .replace("require('../config')", "require('" + path.join(WURZEL, 'backend/src/config.js').replace(/\\/g, '/') + "')")
  .replace("require('../utils/adresseMaskieren')", "require('" + path.join(WURZEL, 'backend/src/utils/adresseMaskieren.js').replace(/\\/g, '/') + "')"));
const ausAlt = lauf(kopie);
ok(/Junker Backend Migration/.test(ausAlt) && !ausgabeSauber(ausAlt), 'Gegenprobe rot: echter Lauf mit der alten Zeile zeigt das Prüfwort');
fs.rmSync(tmp, { recursive: true, force: true });

console.log(fehler ? '\nROT: ' + fehler + ' von ' + n : '\nsauber (RC=0), ' + n + ' Punkte');
process.exit(fehler ? 1 : 0);
