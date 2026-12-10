// woerter.mjs (Werbefilm „Vom Auto bis zur Bank“ v2, 10.12.2026) · Wortzeiten je Sprechtake für die Untertitel.
// node woerter.mjs <public-ordner> <take...>  → ergänzt src/woerter.json { take: [{ w, s, e }] } (Sekunden ab Take-Beginn), whisper-1 word timestamps.
// Fehlt die Liste, nur die neuen Takes von v2 (mist, sprach). m1, v11, t8 stammen aus v1 (dort gemessen, Datei kopiert).
import fs from 'node:fs';
import path from 'node:path';

const ordner = process.argv[2];
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const TAKES = process.argv.length > 3 ? process.argv.slice(3) : ['mist', 'sprach'];
const ziel = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), 'src', 'woerter.json');
const aus = fs.existsSync(ziel) ? JSON.parse(fs.readFileSync(ziel, 'utf8')) : {};
for (const t of TAKES) {
  const fd = new FormData();
  fd.append('model', 'whisper-1'); fd.append('language', 'de'); fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'word');
  fd.append('file', new Blob([fs.readFileSync(path.join(ordner, t + '.mp3'))], { type: 'audio/mpeg' }), t + '.mp3');
  const j = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd })).json();
  aus[t] = (j.words || []).map((x) => ({ w: x.word, s: +x.start.toFixed(2), e: +x.end.toFixed(2) }));
  console.log(t, aus[t].length, 'Wörter', j.text);
}
fs.writeFileSync(ziel, JSON.stringify(aus, null, 1));
