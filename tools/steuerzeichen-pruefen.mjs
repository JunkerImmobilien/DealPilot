#!/usr/bin/env node
// Steuerzeichen-Pruefer (F7, 30.11.2026).
// Findet unsichtbare Steuerzeichen in Quelltexten (js/mjs/cjs/html/json/css).
// Anlass: Zweimal stand seit Oktober 0x08 (Backspace) dort, wo im Regex \b
// (Wortgrenze) gemeint war: object-actions.js nt() und tax.js /^hint\b/.
// Ursache: \b in einem Heredoc bzw. node -e wurde zum Backspace-Zeichen.
// Der Regex sah im Editor richtig aus und griff nie.
//
// Geprueft: 0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F. Erlaubt: Tab, LF, CR.
// RC 0 = sauber, RC 1 = Fund. Aufruf: node tools/steuerzeichen-pruefen.mjs [--wurzel=PFAD]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const arg = process.argv.find(a => a.startsWith('--wurzel='));
const WURZEL = arg ? arg.slice(9) : process.cwd();
const ORDNER = ['frontend', 'backend', 'marktbericht', 'tools'];
const ENDUNG = /\.(js|mjs|cjs|html|json|css)$/i;
const AUSLASSEN = /(^|[\\/])(node_modules|\.git|vendor|dist|patchesold)([\\/]|$)|\.min\.(js|css)$|\.pre-/;

function istSteuer(c) { return c <= 8 || c === 11 || c === 12 || (c >= 14 && c <= 31); }

const funde = [];
let dateien = 0;
function lauf(pfad) {
  let st;
  try { st = statSync(pfad); } catch { return; }
  if (st.isDirectory()) {
    if (AUSLASSEN.test(pfad)) return;
    for (const n of readdirSync(pfad)) lauf(join(pfad, n));
    return;
  }
  if (!ENDUNG.test(pfad) || AUSLASSEN.test(pfad)) return;
  dateien++;
  const b = readFileSync(pfad);
  let zeile = 1;
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c === 10) { zeile++; continue; }
    if (istSteuer(c)) funde.push(`${relative(WURZEL, pfad)}:${zeile} 0x${c.toString(16).padStart(2, '0')}`);
  }
}
for (const o of ORDNER) lauf(join(WURZEL, o));

if (dateien < 100) { console.log(`ROT: nur ${dateien} Dateien gelesen, Wurzel falsch? (${WURZEL})`); process.exit(1); }
if (funde.length) {
  console.log(`ROT: ${funde.length} Steuerzeichen in Quelltexten (${dateien} Dateien gelesen)`);
  for (const f of funde.slice(0, 50)) console.log('  ' + f);
  console.log('Hinweis: 0x08 ist meist ein \\b, das in Heredoc oder node -e zum Backspace wurde.');
  process.exit(1);
}
console.log(`SAUBER: keine Steuerzeichen in ${dateien} Quelltext-Dateien.`);
