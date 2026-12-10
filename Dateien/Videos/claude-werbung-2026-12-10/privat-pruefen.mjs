// privat-pruefen.mjs (10.12.2026, Werbefilm „DealPilot in Claude und ChatGPT“) · Endprüfung am FERTIGEN Film, dicht abgetastet.
// Nach dem Prüfer des Akquise-Videos (09.12.), mit zwei Änderungen: Standard 5 Bilder je Sekunde (1/s reichte am 09.12. nicht),
// und eine Erlaubtliste für die Demo-Anschrift der Testunterlagen (Lindenallee 14, 32049 Herford).
// Jede andere Anschrift (Straße + Hausnummer), jede Mailadresse, Marcels Name und Mail-Bruchstücke, die Firmenmail,
// die eigene Anschrift und die (erfundenen) Anbieternamen der Testunterlagen sind ein Fund.
//   node privat-pruefen.mjs <film.mp4> [--fps=5]     RC 1 bei jedem Fund, mit Zeit und Zeile
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const Q = 'E:/DealPilot/repo/Dateien/Social-Media/2026-12-06-runde3b/quelle';
const { anschriften } = await import('file:///' + Q + '/adressen-muster.mjs');
const film = process.argv[2]; const FPS = +((process.argv.find((a) => a.startsWith('--fps=')) || '--fps=5').slice(6));
const MUSTER = [
  [/m[a@]?\s?j\s?u\s?n\s?k\s?e\s?r/i, 'majunker'], [/\bg\s?m\s?x\b|gmx\.|@gmx|grnx|gmх/i, 'gmx'],
  [/junker-immobilien|info@junker/i, 'Firmen-Mail'], [/hermannstr/i, 'eigene Straße'], [/32609/, 'eigene PLZ'], [/h[üu]llhorst/i, 'eigener Ort'],
  [/\bMarcel\b/i, 'Vorname'], [/\bJunker\b/i, 'Nachname'], [/[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}/i, 'Mailadresse'],
  [/herforder\s?wohnwerte|\bHWW\b|weserbogen|bergertor/i, 'Anbieter der Testunterlagen'], [/telefon|\btel\.|\+49\s?\d{2,}|\b0\d{3,4}[\s/-]?\d{4,}/i, 'Telefon'],
];
const ERLAUBT = [/lindenallee\s*2?14/i]; // OCR liest „14,“ teils als „214,“
// --erlaubt=<regex> erlaubt eine weitere Beispielanschrift (Werbefilm v2: Westerallee 146, das Beispielhaus der Landing)
const EXTRA = process.argv.find((x) => x.startsWith('--erlaubt=')); if (EXTRA) ERLAUBT.push(new RegExp(EXTRA.slice(10), 'i'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'priv-'));
execFileSync('ffmpeg', ['-v', 'error', '-threads', '2', '-i', film, '-vf', `fps=${FPS},scale=iw*2:ih*2:flags=lanczos`, path.join(tmp, 'b%05d.png')]);
const js = path.join(tmp, 'ocr.json');
execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', Q + '/ocr-woerter.ps1', '-Ordner', tmp, '-Aus', js]);
let z = JSON.parse(fs.readFileSync(js, 'utf8').replace(/^\uFEFF/, '')); if (!Array.isArray(z)) z = [z];
const bilder = fs.readdirSync(tmp).filter((f) => f.endsWith('.png')).length;
const treffer = []; const texte = new Set();
for (const l of z) {
  const w = Array.isArray(l.words) ? l.words : [l.words]; const n = +l.f.match(/\d+/)[0]; const t = ((n - 1) / FPS).toFixed(1).padStart(7);
  texte.add(l.text);
  for (const [s, e] of anschriften(w)) {
    const a = w.slice(s, e + 1).map((q) => q.t).join(' ');
    if (!ERLAUBT.some((re) => re.test(a))) treffer.push(`${t} s  Anschrift: ${a}   (${l.text})`);
  }
  for (const [re, was] of MUSTER) if (re.test(l.text)) treffer.push(`${t} s  ${was}: ${l.text}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(film.replace(/\.mp4$/, '.ocr-zeilen.txt'), [...texte].sort().join('\n'), 'utf8');
console.log(path.basename(film), '·', bilder, 'Bilder geprüft ·', treffer.length ? treffer.length + ' Fund(e):' : 'nichts Privates lesbar');
treffer.slice(0, 80).forEach((t) => console.log(t));
process.exit(treffer.length ? 1 : 0);
