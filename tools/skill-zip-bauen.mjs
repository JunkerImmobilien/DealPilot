#!/usr/bin/env node
/* tools/skill-zip-bauen.mjs · v6270 · baut aus Dateien/MCP/skills/<name>/ das ZIP zum Hochladen in Claude
 * (Einstellungen › Fähigkeiten bzw. Skills › Skill hochladen) nach frontend/downloads/<name>-skill.zip.
 *
 * Das ZIP ist bitgenau reproduzierbar (Methode „store“, feste Zeit 01.01.2026, Dateien sortiert), damit
 * tools/mcp-integrationen-pruefen.mjs ein veraltetes ZIP erkennt: es baut es im Speicher neu und vergleicht.
 * Aufruf: node tools/skill-zip-bauen.mjs [dealpilot-vivi] [--pruefen]   (--pruefen schreibt nichts, RC=1 wenn veraltet)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function dateien(ordner, rel) {
  const aus = [];
  for (const n of fs.readdirSync(path.join(ordner, rel)).sort()) {
    const r = rel ? rel + '/' + n : n;
    const voll = path.join(ordner, r);
    if (fs.statSync(voll).isDirectory()) aus.push(...dateien(ordner, r));
    else aus.push(r);
  }
  return aus;
}

export function bauen(name) {
  const ordner = path.join(WURZEL, 'Dateien', 'MCP', 'skills', name);
  const lokal = []; const zentral = []; let pos = 0;
  const ZEIT = 0, DATUM = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const r of dateien(ordner, '')) {
    const daten = Buffer.from(fs.readFileSync(path.join(ordner, r), 'utf8').replace(/\r\n/g, '\n'), 'utf8');
    const nm = Buffer.from(name + '/' + r, 'utf8');
    const crc = zlib.crc32(daten) >>> 0;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8);
    h.writeUInt16LE(ZEIT, 10); h.writeUInt16LE(DATUM, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(daten.length, 18);
    h.writeUInt32LE(daten.length, 22); h.writeUInt16LE(nm.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10);
    c.writeUInt16LE(ZEIT, 12); c.writeUInt16LE(DATUM, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(daten.length, 20); c.writeUInt32LE(daten.length, 24);
    c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(pos, 42);
    lokal.push(h, nm, daten); zentral.push(c, nm);
    pos += 30 + nm.length + daten.length;
  }
  const zb = Buffer.concat(zentral);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(zentral.length / 2, 8); ende.writeUInt16LE(zentral.length / 2, 10);
  ende.writeUInt32LE(zb.length, 12); ende.writeUInt32LE(pos, 16);
  return Buffer.concat([...lokal, zb, ende]);
}

export function ziel(name) { return path.join(WURZEL, 'frontend', 'downloads', name + '-skill.zip'); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const name = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'dealpilot-vivi';
  const neu = bauen(name);
  const z = ziel(name);
  const alt = fs.existsSync(z) ? fs.readFileSync(z) : null;
  if (process.argv.includes('--pruefen')) {
    const gleich = !!alt && alt.equals(neu);
    console.log(gleich ? 'sauber (RC=0): ' + path.relative(WURZEL, z) + ' passt zu Dateien/MCP/skills/' + name : 'ROT: ' + path.relative(WURZEL, z) + ' fehlt oder ist veraltet, node tools/skill-zip-bauen.mjs ' + name);
    process.exit(gleich ? 0 : 1);
  }
  fs.mkdirSync(path.dirname(z), { recursive: true });
  fs.writeFileSync(z, neu);
  console.log((alt && alt.equals(neu) ? 'unverändert: ' : 'geschrieben: ') + path.relative(WURZEL, z) + ' (' + neu.length + ' Bytes)');
}
