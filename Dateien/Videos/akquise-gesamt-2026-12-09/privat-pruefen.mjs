// privat-pruefen.mjs (09.12.2026, Akquise-Gesamtvideo) · Endprüfung am FERTIGEN Film, Erweiterung der Werbung-v3c-Prüfer:
// Einzelbilder (Standard 2 je Sekunde, doppelt vergrößert), Windows-OCR (ocr-woerter.ps1), dann
//  1. echte Anschriften (Straße + Hausnummer) über adressen-muster.mjs aus der Werbung v3c
//  2. Marcels private Mail und ihre Bruchstücke (Marcel 09.12.2026: nirgends lesbar): „majunker“, „gmx“, auch OCR-Lesarten
//  3. weitere persönliche Angaben: eigene Firmen-Mail, eigene Anschrift, Anbieter-Namen aus den Inseraten (Liste unten)
//   node privat-pruefen.mjs <film.mp4> [--fps=2]     RC 1 bei jedem Fund, mit Zeit und Zeile
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const Q = 'E:/DealPilot/repo/Dateien/Social-Media/2026-12-06-runde3b/quelle';
const { anschriften } = await import('file:///' + Q + '/adressen-muster.mjs');
const film = process.argv[2]; const FPS = +((process.argv.find((a) => a.startsWith('--fps=')) || '--fps=2').slice(6));
const MUSTER = [
  [/m[a@]?\s?j\s?u\s?n\s?k\s?e\s?r/i, 'majunker'], [/\bg\s?m\s?x\b|gmx\.|@gmx|grnx|gmх/i, 'gmx'],
  [/junker-immobilien\.io|info@junker/i, 'eigene Firmen-Mail'], [/hermannstr/i, 'eigene Straße'], [/32609/, 'eigene PLZ'],
  [/schlegelstr/i, 'Straße aus Inserat L2'],
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'priv-'));
execFileSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `fps=${FPS},scale=iw*2:ih*2:flags=lanczos`, path.join(tmp, 'b%05d.png')]);
const js = path.join(tmp, 'ocr.json');
execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', Q + '/ocr-woerter.ps1', '-Ordner', tmp, '-Aus', js]);
let z = JSON.parse(fs.readFileSync(js, 'utf8').replace(/^\uFEFF/, '')); if (!Array.isArray(z)) z = [z];
const bilder = fs.readdirSync(tmp).filter((f) => f.endsWith('.png')).length;
const treffer = [];
for (const l of z) {
  const w = Array.isArray(l.words) ? l.words : [l.words]; const n = +l.f.match(/\d+/)[0]; const t = ((n - 1) / FPS).toFixed(1).padStart(7);
  for (const [s, e] of anschriften(w)) treffer.push(`${t} s  Anschrift: ${w.slice(s, e + 1).map((q) => q.t).join(' ')}   (${l.text})`);
  for (const [re, was] of MUSTER) if (re.test(l.text)) treffer.push(`${t} s  ${was}: ${l.text}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(path.basename(film), '·', bilder, 'Bilder geprüft ·', treffer.length ? treffer.length + ' Fund(e):' : 'nichts Privates lesbar');
treffer.slice(0, 60).forEach((t) => console.log(t));
process.exit(treffer.length ? 1 : 0);
