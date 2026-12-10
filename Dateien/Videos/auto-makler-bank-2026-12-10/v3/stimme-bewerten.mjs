// stimme-bewerten.mjs <datei.mp3...> · Werbefilm v3 (10.12.2026): Hörprobe einer KI-Stimme von einem Audio-Modell bewerten lassen
// (deutsch ohne Akzent, natürlich, ruhig, nicht roboterhaft). Hilfsurteil für die Vorauswahl, ersetzt nicht Marcels Ohr.
// Schlüssel aus E:/DealPilot/repo/.env (OPENAI_API_KEY), wird nie ausgegeben.
import fs from 'node:fs';
import path from 'node:path';
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const FRAGE = 'Du bist Sprecher-Casting fuer einen deutschen Werbefilm. Bewerte diese Sprachaufnahme. Antworte NUR als JSON: '
  + '{"akzent":"keiner|leicht|deutlich","akzent_art":"z.B. englisch","muttersprachlich":1-10,"natuerlich":1-10,"ruhig":1-10,"roboterhaft":1-10,"geschlecht":"m|w","alter":"ca.","kurz":"ein Satz"}';
for (const p of process.argv.slice(2)) {
  const b64 = fs.readFileSync(p).toString('base64');
  const body = { model: 'gpt-audio-1.5', modalities: ['text'], messages: [{ role: 'user', content: [
    { type: 'text', text: FRAGE }, { type: 'input_audio', input_audio: { data: b64, format: path.extname(p).slice(1) === 'wav' ? 'wav' : 'mp3' } }] }] };
  const j = await (await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  console.log(path.basename(p), (j.choices && j.choices[0].message.content || JSON.stringify(j.error)).replace(/\s+/g, ' '));
}
