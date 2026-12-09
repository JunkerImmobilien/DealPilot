// aussprache-transkribieren.mjs (08.12.2026) · Gegenprobe der Klonstimme: je Datei whisper-1 und gpt-4o-transcribe (de), AUTO=1 zusätzlich ohne Sprachvorgabe
// node transkribiere.mjs <datei...> : whisper-1 und gpt-4o-transcribe (de), Text je Datei
import fs from 'fs'; import path from 'path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
async function tr(p, model, lang) {
  const fd = new FormData(); fd.append('model', model); if (lang) fd.append('language', lang);
  fd.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), path.basename(p));
  const j = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd })).json();
  return j.text ?? JSON.stringify(j);
}
const auto = process.env.AUTO === '1';
for (const p of process.argv.slice(2)) {
  const r = await Promise.all([tr(p, 'whisper-1', 'de'), tr(p, 'gpt-4o-transcribe', 'de'), ...(auto ? [tr(p, 'gpt-4o-transcribe', null)] : [])]);
  console.log(path.basename(p) + ' | W: ' + r[0] + ' | 4o: ' + r[1] + (auto ? ' | 4o-auto: ' + r[2] : ''));
}
