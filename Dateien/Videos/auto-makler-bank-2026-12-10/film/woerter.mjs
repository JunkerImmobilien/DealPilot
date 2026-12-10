// woerter.mjs (Werbefilm „Vom Auto bis zur Bank“, 10.12.2026, aus v3 übernommen) · Wortzeiten je Sprechtake für die Untertitel im Creator-Stil.
// node woerter.mjs <public-ordner>  → schreibt src/woerter.json { take: [{ w, s, e }] } (Sekunden ab Take-Beginn)
// whisper-1 mit timestamp_granularities=word. Die Untertitel zeigen den GESCHRIEBENEN Text (src/Film.tsx), die Zeiten
// kommen von hier: passt die Wortzahl, je Wort, sonst gleichmäßig nach Zeichen zwischen erstem und letztem Wort.
import fs from 'node:fs';
import path from 'node:path';

const ordner = process.argv[2];
const env = fs.readFileSync('E:/DealPilot/repo/.env', 'utf8');
const KEY = (env.match(/^OPENAI_API_KEY=(.*)$/m) || [])[1].trim().replace(/^["']|["']$/g, '');
const TAKES = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'm1', 'v8', 'v9', 'b1', 'v11', 'a1', 't8'];
const aus = {};
for (const t of TAKES) {
  const p = path.join(ordner, t + '.mp3');
  const fd = new FormData();
  fd.append('model', 'whisper-1'); fd.append('language', 'de'); fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'word');
  fd.append('file', new Blob([fs.readFileSync(p)], { type: 'audio/mpeg' }), t + '.mp3');
  const j = await (await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd })).json();
  aus[t] = (j.words || []).map((x) => ({ w: x.word, s: +x.start.toFixed(2), e: +x.end.toFixed(2) }));
  console.log(t, aus[t].length, 'Wörter', j.text);
}
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), 'src', 'woerter.json'), JSON.stringify(aus, null, 1));
