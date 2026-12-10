// srt.mjs (10.12.2026) · Untertitel des Videos „Quick-Check mit Unterlagen in Claude“ als .srt, gleiche Teilung und Zeiten wie die
// eingebrannten (film/src/teile.tsx Untertitel, Zeitplan film/src/chat.tsx LANG/KURZ). Bei Änderungen am Zeitplan beide Stellen nachziehen.
//   node srt.mjs <lang|kurz> <ausgabe.srt>
import fs from 'fs';
const quelle = fs.readFileSync(new URL('./film/src/chat.tsx', import.meta.url), 'utf8');
const T = {}; for (const m of quelle.matchAll(/^\s+(b\d+): \{ d: ([\d.]+), text: '([^']*)' \}/gm)) T[m[1]] = [+m[2], m[3]];
// [Szenendauer s, Take, Einsatz s], wie in chat.tsx (Vorspann und Abspann ohne Untertitel, Kurz-Abspann mit)
const PLAN = {
  lang: [[6.5, null], [10.5, 'b1', 0.8], [12.8, 'b2', 0.8], [18.6, 'b3', 0.8], [14.0, 'b4', 0.8], [12.4, 'b5', 0.8], [11.8, 'b6', 0.8], [20.8, 'b7', 0.8], [12.6, 'b8', 0.8], [7.2, null]],
  kurz: [[5.4, 'b9', 0.5], [18.4, 'b3', 0.6], [12.0, 'b5', 0.6], [8.6, 'b10', 0.6]],
};
const teile = (text) => {
  const r = [];
  for (const satz of text.split(/(?<=[.?!])\s+/)) {
    if (satz.length <= 44) { r.push(satz); continue; }
    let akt = ''; for (const s of satz.split(/(?<=,)\s+/)) { if ((akt + ' ' + s).trim().length > 44 && akt) { r.push(akt); akt = s; } else akt = (akt + ' ' + s).trim(); }
    if (akt) r.push(akt);
  }
  return r;
};
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, se = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(se).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const [fassung, aus] = process.argv.slice(2); let t0 = 0, n = 1; const out = [];
for (const [dauer, id, ab] of PLAN[fassung]) {
  if (id) {
    const [d, text] = T[id]; const st = teile(text); const g = st.reduce((s, x) => s + x.length, 0); let acc = 0;
    for (const s of st) { const dd = d * s.length / g; out.push(`${n++}\n${ts(t0 + ab + acc)} --> ${ts(t0 + ab + acc + dd)}\n${s}\n`); acc += dd; }
  }
  t0 += Math.round(dauer * 30) / 30;
}
fs.writeFileSync(aus, out.join('\n'), 'utf8'); console.log(aus, n - 1, 'Zeilen');
