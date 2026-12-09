// ocr-lauf.mjs (09.12.2026) · Texterkennung über die Rohclips: 1 Bild je Sekunde, 1,5-fach, Windows-OCR.
// Ergebnis ocr/<clip>.json (Zeilen mit Wortkästen im Rohbild-Maß) und ocr/<clip>.txt (Zeitleiste zum Schneiden).
//   node ocr-lauf.mjs [clip.mp4 …]
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const HIER = 'E:/DealPilot/repo/Dateien/Videos/akquise-gesamt-2026-12-09';
const Q = 'E:/DealPilot/repo/Dateien/Social-Media/2026-12-06-runde3b/quelle';
const K = 1.5, FPS = 1;
const clips = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(HIER + '/roh').filter((f) => f.endsWith('.mp4'));
fs.mkdirSync(HIER + '/ocr', { recursive: true });
for (const c of clips) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-'));
  execFileSync('ffmpeg', ['-v', 'error', '-i', HIER + '/roh/' + c, '-vf', `fps=${FPS},scale=iw*${K}:ih*${K}:flags=lanczos`, path.join(tmp, 'b%05d.png')]);
  const js = path.join(tmp, 'o.json');
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', Q + '/ocr-woerter.ps1', '-Ordner', tmp, '-Aus', js]);
  let z = JSON.parse(fs.readFileSync(js, 'utf8').replace(/^\uFEFF/, '')); if (!Array.isArray(z)) z = [z];
  const zeilen = z.map((l) => {
    const w = (Array.isArray(l.words) ? l.words : [l.words]).map((q) => ({ t: q.t, x: Math.round(q.x / K), y: Math.round(q.y / K), w: Math.round(q.w / K), h: Math.round(q.h / K) }));
    return { s: (+l.f.match(/\d+/)[0] - 1) / FPS, text: l.text, words: w };
  });
  fs.writeFileSync(HIER + '/ocr/' + c.replace('.mp4', '.json'), JSON.stringify(zeilen));
  // Zeitleiste: je Sekunde die Zeilen der Bildmitte (x 400–1520), gekürzt
  const je = {}; for (const l of zeilen) { const x = l.words[0]?.x ?? 0; if (x < 400 || x > 1500) continue; (je[l.s] = je[l.s] || []).push(l.text); }
  fs.writeFileSync(HIER + '/ocr/' + c.replace('.mp4', '.txt'), Object.entries(je).map(([s, t]) => s.padStart(5) + ' | ' + t.join(' / ').slice(0, 260)).join('\n'));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(c, zeilen.length, 'Zeilen');
}
