// transkribieren.mjs <datei...> · Werbefilm „Vom Auto bis zur Bank“ (10.12.2026)
// Prüft jeden Sprechtake mit zwei Modellen (gpt-4o-transcribe und whisper-1), gibt den gehörten Text aus.
// Schlüssel aus E:/DealPilot/repo/.env (OPENAI_API_KEY), wird nie ausgegeben.
import fs from 'node:fs';
import path from 'node:path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
for (const p of process.argv.slice(2)) {
  const aus = [];
  for (const model of ['gpt-4o-transcribe', 'whisper-1']) {
    const fd = new FormData();
    fd.append('model', model); fd.append('language', 'de');
    fd.append('file', new Blob([fs.readFileSync(p)]), path.basename(p));
    const j = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd })).json();
    aus.push(model.slice(0, 6) + ': ' + (j.text || JSON.stringify(j.error)));
  }
  console.log(path.basename(p), '\n  ' + aus.join('\n  '));
}
