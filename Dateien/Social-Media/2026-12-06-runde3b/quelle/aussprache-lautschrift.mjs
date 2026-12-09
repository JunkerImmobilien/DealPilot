// aussprache-lautschrift.mjs (08.12.2026) · Lautschätzung per gpt-audio-1.5 (Frage als erstes Argument). Antwortet nicht immer, nur als Zusatz zur Transkription.
// node lautschrift.mjs <frage> <datei...> : gpt-audio-1.5 hört die Datei und antwortet auf die Frage (Lautschrift)
import fs from 'fs'; import path from 'path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const [frage, ...dateien] = process.argv.slice(2);
for (const p of dateien) {
  const body = { model: 'gpt-audio-1.5', modalities: ['text'], temperature: 0, messages: [{ role: 'user', content: [
    { type: 'text', text: frage }, { type: 'input_audio', input_audio: { data: fs.readFileSync(p).toString('base64'), format: 'mp3' } }] }] };
  const j = await (await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  console.log(path.basename(p) + ' | ' + (j.choices ? j.choices[0].message.content.replace(/\n/g, ' ') : JSON.stringify(j.error)));
}
