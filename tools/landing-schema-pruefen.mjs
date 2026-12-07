#!/usr/bin/env node
/* tools/landing-schema-pruefen.mjs · landing-seo-7 (01.12.2026)
 *
 * Prüft jede Adresse der sitemap.xml (lokal die Datei, mit --basis=<url> die ausgelieferte Seite):
 *   A  HTTP 200 (nur mit --basis), genau ein <title>, eine Description, Canonical auf genau diese Adresse
 *   B  jedes JSON-LD ist mit JSON.parse lesbar
 *   C  eine Entität: jede Organization trägt @id https://dealpilot.immo/#organisation und heißt "Junker Solution",
 *      jede SoftwareApplication namens DealPilot trägt @id …/#software (Befund KI-Sichtbarkeits-Check 01.12.2026:
 *      "mehrere Anbieterprofile", bis hier hieß der Publisher auf neun Artikeln "DealPilot")
 *   D  Kundentext der neuen Seiten (landing-seo-7) ohne Gedankenstrich "–" und ohne Semikolon
 *   E  Gegenprobe: eine Organization ohne @id wird rot
 * Aufruf: node tools/landing-schema-pruefen.mjs [--basis=https://dealpilot.immo]   RC 0 = sauber
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const REPO = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BASIS = (process.argv.find((a) => a.startsWith('--basis=')) || '').slice(8).replace(/\/$/, '');
const ORG = 'https://dealpilot.immo/#organisation', SW = 'https://dealpilot.immo/#software';
const NEU = ['mietrendite-berechnen.html', 'afa-rechner-immobilie.html', 'immobilienfinanzierung-berechnen.html',
  'excel-oder-software-immobilienkalkulation.html', 'immobilie-als-kapitalanlage.html', 'immobilien-portfolio-software.html', 'glossar.html',
  /* landing-connector-1 (07.12.2026) */ 'claude-chatgpt.html'];
const RECHT = new Set(['agb.html', 'impressum.html', 'datenschutz.html']);
let fehler = 0, punkte = 0;
const ok = (b, t) => { punkte++; if (!b) { fehler++; console.error('ROT  ' + t); } };

function entitaet(j, wo) {
  const fehl = [];
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (o['@type'] === 'Organization' && (o['@id'] !== ORG || o.name !== 'Junker Solution')) fehl.push(wo + ': Organization ' + (o.name || '?') + ' ohne #organisation');
    if (o['@type'] === 'SoftwareApplication' && o.name === 'DealPilot' && o['@id'] !== SW) fehl.push(wo + ': SoftwareApplication ohne #software');
    Object.values(o).forEach(walk);
  })(j);
  return fehl;
}
function sichtbar(h) {
  return h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
}

const sitemap = fs.readFileSync(path.join(REPO, 'frontend/landing/sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of locs) {
  const p = new URL(loc).pathname.replace(/^\//, '') || 'index.html';
  let html;
  if (BASIS) {
    const r = await fetch(BASIS + new URL(loc).pathname, { redirect: 'manual' });
    ok(r.status === 200, 'A ' + loc + ' HTTP ' + r.status);
    html = await r.text();
  } else {
    html = fs.readFileSync(path.join(REPO, RECHT.has(p) ? 'frontend' : 'frontend/landing', p), 'utf8');
  }
  ok((html.match(/<title>/g) || []).length === 1, 'A ' + p + ' genau ein title');
  ok(/<meta name="description" content="[^"]{20,}"/.test(html), 'A ' + p + ' Description');
  const can = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  ok(can === loc || (loc.endsWith('/') && can === loc), 'A ' + p + ' canonical ' + can);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j = null;
    try { j = JSON.parse(m[1]); } catch (e) { ok(false, 'B ' + p + ' JSON-LD nicht lesbar: ' + e.message); continue; }
    ok(true, 'B');
    for (const f of entitaet(j, p)) ok(false, 'C ' + f);
  }
  if (NEU.includes(p)) {
    const t = sichtbar(html.slice(html.indexOf('<main>'), html.indexOf('</main>')));
    ok(!t.includes('–'), 'D ' + p + ' Gedankenstrich im Kundentext');
    ok(!t.includes(';'), 'D ' + p + ' Semikolon im Kundentext');
  }
}
/* E · Gegenprobe */
ok(entitaet({ '@type': 'BlogPosting', publisher: { '@type': 'Organization', name: 'DealPilot' } }, 'probe').length === 1, 'E Gegenprobe Organization ohne @id wird erkannt');
console.log((BASIS || 'lokal') + ': ' + locs.length + ' Adressen, ' + punkte + ' Punkte, ' + (fehler ? fehler + ' ROT' : 'sauber'));
process.exit(fehler ? 1 : 0);
