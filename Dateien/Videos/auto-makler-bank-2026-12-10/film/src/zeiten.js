// zeiten.js · Wortzeiten und Gruppen der Untertitel, EINE Stelle für Film (teile.tsx) und .srt (srt-v3.mjs)
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9äöüß]/g, '');

// geschriebene Wörter auf die Whisper-Wörter legen: je geschriebenem Wort so viele Whisper-Wörter, bis die Länge passt
export const zeitenFuer = (text, ww) => {
  const tok = text.split(/\s+/).filter(Boolean);
  const aus = []; let j = 0;
  for (let i = 0; i < tok.length; i++) {
    const ziel = Math.max(1, norm(tok[i]).length);
    if (j >= ww.length) { const l = aus[aus.length - 1]; aus.push({ w: tok[i], s: l ? l.e : 0, e: (l ? l.e : 0) + 0.3 }); continue; }
    const s = ww[j].s; let e = ww[j].e; let len = norm(ww[j].w).length; j++;
    const rest = tok.length - i - 1;
    while (len < ziel * 0.8 && j < ww.length - rest) { len += norm(ww[j].w).length; e = ww[j].e; j++; }
    aus.push({ w: tok[i], s, e });
  }
  return aus;
};

// Gruppen von höchstens vier Wörtern, Schnitt nach Satzzeichen
export const gruppen = (w) => {
  const g = []; let akt = [];
  for (const x of w) {
    akt.push(x);
    const satzEnde = /[.?!:,]$/.test(x.w);
    if (akt.length >= 4 || satzEnde || akt.map((y) => y.w).join(' ').length > 22) { g.push(akt); akt = []; }
  }
  if (akt.length) g.push(akt);
  return g;
};
