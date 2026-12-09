// ton-bauen.mjs (09.12.2026) · Sprecherspur des Deal-Check-Reels aus den gewählten Takes (Klonstimme Marcel, Higgsfield)
// Takes liegen getrimmt in ton/k/*.wav. Tempo 1,1 (atempo), Einsätze fest wie im Reel (dc.html liest ton/plan.js).
// Schreibt ton/sprecher.wav (30 s, 48 kHz stereo), ton/plan.js (Einsätze + Untertitel), ../C-reel-deal-check-v2.srt
import fs from 'fs'; import {execFileSync} from 'child_process';
const TEMPO = 1.1, D = 30;
// [take, einsatz_s, schnitt_ende_s|null, [[untertitel, bis_s_im_take|null], ...]]
const Z = [
 ['z01', 0.25, null, [['Rechnet sich die Wohnung?', 1.53], ['Prüf es, bevor du anrufst.', null]]],
 ['z02', 3.40, null, [['DealPilot ist die Plattform für Immobilieninvestoren.', 3.27], ['Vom Exposé bis in den Bestand.', null]]],
 ['z03', 8.60, 2.65, [['Kaufpreis, Miete, Postleitzahl.', null]]],
 ['z04b', 11.15, null, [['Baujahr und Finanzierung nur, wenn du willst.', null]]],
 ['z06c', 13.80, null, [['Dann ein Klick auf Deal prüfen.', null]]],
 ['z07', 16.80, null, [['Score 63. Solide.', null]]],
 ['z08', 18.70, null, [['Solide heißt: Prüfen und verhandeln.', null]]],
 ['z09b', 21.25, null, [['7 Euro Cashflow.', 1.58], ['Die Miete trägt die Rate, nur knapp.', null]]],
 ['z10b', 25.05, null, [['Deal-Check kostenlos prüfen.', 1.95], ['www.dealpilot.immo', null]]],
];
const dur = (f) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
const args = ['-v', 'error', '-y'], filt = [], cues = [];
Z.forEach(([z, a, cut, subs], i) => {
  const f = 'ton/k/' + z + '.wav'; const len = (cut ?? dur(f)) / TEMPO;
  args.push('-i', f);
  filt.push(`[${i}]${cut ? `atrim=0:${cut},` : ''}atempo=${TEMPO},adelay=${Math.round(a * 1000)}|${Math.round(a * 1000)}[a${i}]`);
  let von = a;
  subs.forEach(([t, bis]) => { const b = bis == null ? a + len : a + bis / TEMPO; cues.push({von: +von.toFixed(2), bis: +b.toFixed(2), t}); von = b; });
  if (i < Z.length - 1 && a + len > Z[i + 1][1] - 0.1) throw new Error('Überlappung nach ' + z + ': endet ' + (a + len).toFixed(2));
  if (a + len > D - 0.3) throw new Error('zu lang: ' + z + ' endet ' + (a + len).toFixed(2));
  console.log(z, 'von', a.toFixed(2), 'bis', (a + len).toFixed(2));
});
filt.push(Z.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${Z.length}:normalize=0,apad,atrim=0:${D},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[out]`);
args.push('-filter_complex', filt.join(';'), '-map', '[out]', '-ac', '2', '-ar', '48000', 'ton/sprecher.wav');
execFileSync('ffmpeg', args);
fs.writeFileSync('ton/plan.js', 'window.UNTERTITEL=' + JSON.stringify(cues) + ';\n');
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync('../C-reel-deal-check-v2.srt', cues.map((c, i) => `${i + 1}\n${ts(c.von)} --> ${ts(c.bis)}\n${c.t}\n`).join('\n'));
console.log('sprecher.wav', dur('ton/sprecher.wav').toFixed(2), 's,', cues.length, 'Untertitel');
