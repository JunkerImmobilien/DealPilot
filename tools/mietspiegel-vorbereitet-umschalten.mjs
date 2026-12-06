#!/usr/bin/env node
// Schaltet vorbereitete Mietspiegel-Ausgaben scharf, sobald ihr gueltig_ab erreicht ist.
//
// Vorbereitet liegt eine neue Ausgabe in Dateien/Register/Mietspiegel-vorbereitet/ als
//   <ags>-ab-JJJJ-MM-TT.json              (fertige Wertedatei, Prüfer grün)
//   <ags>-ab-JJJJ-MM-TT.verzeichnis.json  (Felder für den Verzeichnis-Satz)
// Der Kern kennt keinen Stichtag je Datei: was in werte/ liegt, gilt sofort. Deshalb liegt eine
// Ausgabe, die erst später in Kraft tritt, hier und wird am Stichtag umgeschaltet (Dresden 2027).
//
//   node tools/mietspiegel-vorbereitet-umschalten.mjs                 Trockenlauf, Stichtag heute
//   node tools/mietspiegel-vorbereitet-umschalten.mjs --heute=2027-01-01
//   node tools/mietspiegel-vorbereitet-umschalten.mjs --ausfuehren    kopiert nach werte/, setzt die
//        Verzeichnisfelder und verschiebt die Vorlage nach .../Mietspiegel-vorbereitet/umgeschaltet/
// Danach: mietspiegel-werte-pruefen, mietspiegel-verzeichnis-pruefen, regionale und Form-Ableitung,
// mietmodell-pruefen, committen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VORB = path.join(WURZEL, 'Dateien/Register/Mietspiegel-vorbereitet');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const arg = (n) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1];
const heute = arg('heute') || new Date().toISOString().slice(0, 10);
const ausfuehren = process.argv.includes('--ausfuehren');

if (!fs.existsSync(VORB)) { console.log('kein Ordner ' + VORB); process.exit(0); }
const dateien = fs.readdirSync(VORB).filter((f) => /^\d{8}-ab-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
let fehler = 0, faellig = 0;
const vzPfad = path.join(MS, 'verzeichnis.json');
const vzText = fs.readFileSync(vzPfad, 'utf8');
const vz = JSON.parse(vzText);

for (const f of dateien) {
  const [, ags, ab] = f.match(/^(\d{8})-ab-(\d{4}-\d{2}-\d{2})\.json$/);
  const w = JSON.parse(fs.readFileSync(path.join(VORB, f), 'utf8'));
  const vzf = path.join(VORB, f.replace(/\.json$/, '.verzeichnis.json'));
  const felder = fs.existsSync(vzf) ? JSON.parse(fs.readFileSync(vzf, 'utf8'))[ags] : null;
  const satz = vz.saetze.find((s) => s.ags === ags);
  const probleme = [];
  if (w.ags !== ags) probleme.push('ags in der Datei ' + w.ags);
  if (w.gueltig_ab !== ab) probleme.push('gueltig_ab der Datei ' + w.gueltig_ab + ' ≠ Dateiname ' + ab);
  if (!felder) probleme.push('Verzeichnisfelder fehlen (' + path.basename(vzf) + ')');
  if (!satz) probleme.push('kein Verzeichnis-Satz ' + ags);
  const ist = ab <= heute;
  console.log((ist ? 'FÄLLIG ' : 'wartet ') + ags + ' ' + (w.gemeinde || '') + ' ab ' + ab + (probleme.length ? '  ROT: ' + probleme.join('; ') : ''));
  if (probleme.length) { fehler++; continue; }
  if (!ist) continue;
  faellig++;
  if (!ausfuehren) continue;
  fs.copyFileSync(path.join(VORB, f), path.join(MS, 'werte', ags + '.json'));
  Object.assign(satz, felder);
  const ziel = path.join(VORB, 'umgeschaltet');
  fs.mkdirSync(ziel, { recursive: true });
  fs.renameSync(path.join(VORB, f), path.join(ziel, f));
  fs.renameSync(vzf, path.join(ziel, path.basename(vzf)));
  console.log('  → werte/' + ags + '.json ersetzt, Verzeichnis-Satz gesetzt');
}
if (ausfuehren && faellig) {
  const nl = vzText.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(vzPfad, JSON.stringify(vz, null, 1).replace(/\n/g, nl) + nl);
}
console.log(`\nStichtag ${heute}: ${dateien.length} vorbereitet, ${faellig} fällig` + (ausfuehren ? ', umgeschaltet' : ' (Trockenlauf, --ausfuehren schaltet um)'));
process.exit(fehler ? 1 : 0);
