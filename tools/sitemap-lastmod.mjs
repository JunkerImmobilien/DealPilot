#!/usr/bin/env node
/* tools/sitemap-lastmod.mjs · landing-seo-7 (01.12.2026)
 *
 * Setzt <lastmod> jeder Adresse in frontend/landing/sitemap.xml auf das Datum des letzten git-Commits
 * der Datei, die dort ausgeliefert wird. Hat die Datei ungesicherte Änderungen (git status), gilt das
 * heutige Datum, denn sie geht mit dem nächsten Commit raus. Bis hierher wurde lastmod von Hand
 * gepflegt und blieb bei Textänderungen stehen.
 *
 * Zuordnung: /  → frontend/landing/index.html
 *            /agb.html, /impressum.html, /datenschutz.html → frontend/<datei> (eigene handle-Blöcke im Caddyfile)
 *            sonst /<datei> → frontend/landing/<datei>
 * Eine Adresse ohne Datei ist rot (RC 1), damit keine tote Adresse in der Sitemap steht.
 *
 * Aufruf: node tools/sitemap-lastmod.mjs            schreibt die Sitemap
 *         node tools/sitemap-lastmod.mjs --pruefen  schreibt nichts, RC 1 wenn ein lastmod abweicht
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { execFileSync } from 'node:child_process';

const REPO = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const SITEMAP = path.join(REPO, 'frontend/landing/sitemap.xml');
const RECHT = new Set(['agb.html', 'impressum.html', 'datenschutz.html']);
const pruefen = process.argv.includes('--pruefen');
const heute = new Date().toISOString().slice(0, 10);

function datei(loc) {
  const p = new URL(loc).pathname.replace(/^\//, '');
  if (p === '') return 'frontend/landing/index.html';
  if (RECHT.has(p)) return 'frontend/' + p;
  return 'frontend/landing/' + p;
}
function git(args) { return execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim(); }

let xml = fs.readFileSync(SITEMAP, 'utf8');
let rc = 0, geaendert = 0, n = 0;
xml = xml.replace(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]*)<\/lastmod>)?/g, (all, loc, alt) => {
  n++;
  const rel = datei(loc);
  if (!fs.existsSync(path.join(REPO, rel))) { console.error('ROT  keine Datei zu ' + loc + ' (' + rel + ')'); rc = 1; return all; }
  const offen = git(['status', '--porcelain', '--', rel]);
  const neu = offen ? heute : (git(['log', '-1', '--format=%cs', '--', rel]) || heute);
  if (neu !== alt) {
    geaendert++;
    if (pruefen) { console.error('ALT  ' + loc + ' lastmod ' + (alt || 'fehlt') + ', git sagt ' + neu); rc = 1; }
  }
  return all.replace(/\s*<lastmod>[^<]*<\/lastmod>/, '').replace('</loc>', '</loc><lastmod>' + neu + '</lastmod>');
});
if (!pruefen && geaendert) fs.writeFileSync(SITEMAP, xml);
console.log((pruefen ? 'geprüft' : 'geschrieben') + ': ' + n + ' Adressen, ' + geaendert + ' lastmod ' + (pruefen ? 'abweichend' : 'neu gesetzt'));
process.exit(rc);
