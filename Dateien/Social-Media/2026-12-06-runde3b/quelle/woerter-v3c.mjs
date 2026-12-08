// woerter-v3c.mjs (08.12.2026) · Wortzeiten je Szenen-Take: node woerter-v3c.mjs <ordner> → <name>.woerter.json für jede <name>.mp3 (whisper-1 verbose_json + gpt-4o-transcribe als Gegenprobe)
import fs from 'fs'; import path from 'path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter((x) => /^[a-z0-9]+\.mp3$/.test(x)).sort()) {
  const p = path.join(dir, f), ziel = path.join(dir, f.replace(/\.mp3$/, '.woerter.json'));
  if (fs.existsSync(ziel)) continue;
  const fd = new FormData(); fd.append('model', 'whisper-1'); fd.append('language', 'de'); fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word');
  fd.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), f);
  const fd2 = new FormData(); fd2.append('model', 'gpt-4o-transcribe'); fd2.append('language', 'de'); fd2.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), f);
  const [j, j2] = await Promise.all([fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd }).then(r => r.json()), fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd2 }).then(r => r.json())]);
  fs.writeFileSync(ziel, JSON.stringify({ text: j.text, text_4o: j2.text, words: j.words }, null, 1));
  console.log(f, (j.words || []).length, 'Wörter');
}
