// tts-openai.mjs <ziel-ordner> <praefix> <text> <stimme...> · Werbefilm v4 (10.12.2026): Stimmproben der Maklerin mit gpt-4o-mini-tts
// (Anweisung: deutsche Muttersprachlerin, Hochdeutsch). Nur Probe zum Vergleich mit Higgsfield. Schlüssel aus E:/DealPilot/repo/.env, nie ausgegeben.
import fs from 'node:fs';
import path from 'node:path';
const [, , ziel, praefix, text, ...stimmen] = process.argv;
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const ANW = 'Du bist eine deutsche Immobilienmaklerin um die 50 aus Norddeutschland. Sprich reines Hochdeutsch als Muttersprachlerin, ohne jeden englischen Akzent. Ruhig, freundlich, sachlich, natürliches Tempo.';
for (const v of stimmen) {
  const r = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: v, input: text, instructions: ANW, response_format: 'mp3' }) });
  if (!r.ok) { console.log(v, 'Fehler', r.status, (await r.text()).slice(0, 200)); continue; }
  const f = path.join(ziel, praefix + '-' + v + '.mp3');
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  console.log(f);
}
