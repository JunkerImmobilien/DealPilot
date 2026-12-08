// node woerter.mjs <ordner> : je A..Z.mp3 Transkript mit Wortzeiten (whisper-1, verbose_json) -> <X>.woerter.json; dazu gpt-4o-transcribe-Text zur Gegenprobe
import fs from 'fs'; import path from 'path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter((x) => /^[A-Z]\.(mp3|wav)$/.test(x)).sort()) {
  const p = path.join(dir, f), ziel = path.join(dir, f[0] + '.woerter.json');
  if (fs.existsSync(ziel)) continue;
  const fd = new FormData(); fd.append('model', 'whisper-1'); fd.append('language', 'de'); fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word');
  fd.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), f);
  const j = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd })).json();
  const fd2 = new FormData(); fd2.append('model', 'gpt-4o-transcribe'); fd2.append('language', 'de'); fd2.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), f);
  const j2 = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd2 })).json();
  fs.writeFileSync(ziel, JSON.stringify({ text: j.text, text_4o: j2.text, words: j.words }, null, 1));
  console.log(f, (j.words || []).length, 'Wörter');
}
