// srt.mjs (10.12.2026) · Untertitel als .srt, gleiche Teilung und Zeiten wie die eingebrannten (film/src/teile.tsx Untertitel,
// Zeitplan film/src/Film.tsx). Bei Änderungen am Zeitplan beide Stellen nachziehen.
//   node srt.mjs <lang|anzeige> <ausgabe.srt>
import fs from 'fs';
const T = {
  t0: [1.92, 'Wir revolutionieren den Ankauf.'],
  t1: [4.24, 'Claude verbindest du in einer Minute mit DealPilot. ChatGPT genauso.'],
  t2: [6.88, 'Du bist unterwegs, öffnest die App und sprichst die Adresse ein. Sekunden später sagt dir der Quick-Check, ob sich das Objekt trägt.'],
  t3: [4.96, 'Eine Adresse reicht für die Schnelleinschätzung. Auf Wunsch kommt die Marktpreisindikation dazu.'],
  t4: [6.64, 'Hast du das Exposé und weitere Unterlagen, lädst du sie einfach hoch. Die Bewertung rechnet dann direkt mit deinen Unterlagen.'],
  t5: [6.80, 'Du siehst, was am Ort üblich ist. Die ortsübliche Miete und dein Mietpotenzial, im Bestand und bei Neuvermietung.'],
  t6: [6.56, 'So bewertest du schon vor der Besichtigung. Und verhandelst direkt mit dem Zielkaufpreis, den du gleich mitbekommst.'],
  t7: [4.08, 'Du sprichst es einfach ein und bekommst direkt eine Bewertung. Mit amtlichen Zahlen.'],
  t8: [5.04, 'Erst prüfen, dann boarden. Mehr auf www.dealpilot.immo.'],
  t9: [5.28, 'Trägt sich das Haus? Sprich die Adresse ein, und du weißt es in Sekunden.'],
  t10: [3.68, 'Mit Zielkaufpreis, Mietpotenzial und amtlichen Zahlen.'],
};
// [Szenendauer s, Take, Einsatz s]
const PLAN = {
  lang: [[5.6, 't0', 2.0], [5.4, 't1', 0.3], [10.6, 't2', 0.4], [5.8, 't3', 0.3], [7.4, 't4', 0.3], [7.8, 't5', 0.4], [7.6, 't6', 0.4], [4.8, 't7', 0.3], [7.2, 't8', 1.3]],
  anzeige: [[5.9, 't9', 0.3], [9.6, 't2', 0.3], [5.6, 't10', 0.4], [6.6, 't8', 1.3]],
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
  const [d, text] = T[id]; const st = teile(text); const g = st.reduce((s, x) => s + x.length, 0); let acc = 0;
  for (const s of st) { const dd = d * s.length / g; out.push(`${n++}\n${ts(t0 + ab + acc)} --> ${ts(t0 + ab + acc + dd)}\n${s}\n`); acc += dd; }
  t0 += Math.round(dauer * 30) / 30;
}
fs.writeFileSync(aus, out.join('\n'), 'utf8'); console.log(aus, n - 1, 'Zeilen');
