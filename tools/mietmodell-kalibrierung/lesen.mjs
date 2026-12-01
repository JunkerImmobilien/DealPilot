import fs from 'node:fs'; import path from 'node:path';
const HIER = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const seitenText = (ags, layout) => fs.readFileSync(path.join(HIER, '../svpdf', ags + (layout ? '.txt' : '.tbl')), 'latin1').split('\f');

/** Basistabelle "a - b  x,yy" aus einer PDF-Textseite → werte-Liste */
export function basisLesen(ags, seite, exklusiv, opts = {}) {
  const t = seitenText(ags, opts.layout !== false)[seite - 1] || '';
  const re = /(\d{2,3})(?:,\d{1,2})?\s*(?:-|–|\x96|bis)\s*(?:unter\s*)?(\d{2,3})(?:,\d{1,2})?\s+(?:m\S*\s+)?(\d{1,2},\d{1,2})(?!\d)/g;
  const r = []; let m;
  while ((m = re.exec(t))) r.push([+m[1], +m[2], +m[3].replace(',', '.')]);
  r.sort((a, b) => a[0] - b[0]);
  return r.map(([v, b, e], i) => ({ von: v, bis: exklusiv ? (i < r.length - 1 ? r[i + 1][0] : b + 1) : b, ...(exklusiv ? { bis_inkl: false } : {}), eur_qm: e }));
}

/** Basistabelle mit einzelnen m²-Zeilen "n  x,yy" → Klassen [n, n+1) */
export function basisEinzeln(ags, seite, von, bis, opts = {}) {
  const t = seitenText(ags, opts.layout !== false)[seite - 1] || '';
  const re = /(?:^|\s)(\d{2,3})\s+(\d{1,2},\d{2})(?=\s|$)/g;
  const r = new Map(); let m;
  while ((m = re.exec(t))) { const n = +m[1]; if (n >= von && n <= bis && !r.has(n)) r.set(n, +m[2].replace(',', '.')); }
  const fehlt = []; for (let n = von; n <= bis; n++) if (!r.has(n)) fehlt.push(n);
  if (fehlt.length) throw new Error(ags + ' fehlende m²-Zeilen: ' + fehlt.join(','));
  return [...r.keys()].sort((a, b) => a - b).map((n) => ({ von: n, bis: n + 1, bis_inkl: false, eur_qm: r.get(n) }));
}

/** Matrix-Zeilen "n [m²]  v1 … vk" über mehrere Seiten (Tabellenmodus) → { wfl: [n…], m: [[…]] } */
export function matrixZeilen(ags, seiten, k, opts = {}) {
  const txt = seitenText(opts.datei || ags, !!opts.layout);
  const rows = new Map();
  const zahl = opts.zahl || String.raw`\d{1,2},\d{2}`;
  const leer = String.raw`-|–|\x96`;
  const re = new RegExp(String.raw`^\s*(?:[A-ZÄÖÜ]{4,}\s+)?(?:(?:bis|unter|ab|über)\s*)?(\d{2,3})(?:,\d{1,2})?(?:\s*m\S*)?(?:\s*(?:-|–|\x96|bis)\s*(?:unter\s*|<=?\s*)?(\d{2,3})(?:,\d{1,2})?)?(?:\s*m\S*)?\**\s+((?:(?:${zahl}|${leer})\s+){${k - 1}}(?:${zahl}|${leer}))\s*$`);
  for (const s of seiten) { let an = !opts.ab; for (const l of (txt[s - 1] || '').split(/\r?\n/)) {
    if (!an) { if (l.includes(opts.ab)) an = true; continue; }
    if (opts.bis_text && l.includes(opts.bis_text)) break;
    const m = re.exec(l); if (!m) continue;
    const vorn = /^\s*(bis|unter)\b/.test(l);   /* „bis 40“ = Klasse unter 40, Schlüssel 0 */
    if (vorn && !m[2] && rows.size) { const hoch = Math.max(...[...rows.values()].map((x) => x.bis)); if (!rows.has(hoch)) rows.set(hoch, { ex: false, bis: +m[1], v: m[3].trim().split(/\s+/).map((v) => /\d/.test(v) ? +v.replace(',', '.') : null) }); continue; }   /* „bis 160“ als letzte Zeile = von der letzten Obergrenze bis 160 */
    if (vorn && !m[2]) { if (!rows.has(0)) rows.set(0, { ex: true, bis: +m[1], v: m[3].trim().split(/\s+/).map((v) => /\d/.test(v) ? +v.replace(',', '.') : null) }); continue; }
    const n = +m[1]; if (rows.has(n)) continue;
    rows.set(n, { ex: /<|unter/.test(l.slice(0, l.indexOf(m[3]))) && !/<=/.test(l.slice(0, l.indexOf(m[3]))), bis: m[2] ? +m[2] : n, v: m[3].trim().split(/\s+/).map((v) => /\d/.test(v) ? +v.replace(',', '.') : null) });
  } }
  const w = [...rows.keys()].sort((a, b) => a - b);
  return { wfl: w, bis: w.map((n) => rows.get(n).bis), ex: w.map((n) => rows.get(n).ex), m: w.map((n) => rows.get(n).v) };
}

/** gemischte Basistabelle: Zeilen "n  x,yy" und "a - b  x,yy", Klassen [von, nächstes von), lückenlos geprüft */
export function basisGemischt(ags, seite, von, bis, opts = {}) {
  const t = seitenText(ags, !!opts.layout)[seite - 1] || '';
  const re = /(?:^|\s)(\d{2,3})(?:\s*(?:-|–|\x96)\s*(\d{2,3}))?\s+(\d{1,2},\d{1,2})(?=\s|$)/g;
  const r = new Map(); let m;
  while ((m = re.exec(t))) { const a = +m[1], b = m[2] ? +m[2] : a; if (a >= von && b <= bis && !r.has(a)) r.set(a, [b, +m[3].replace(',', '.')]); }
  const k = [...r.keys()].sort((x, y) => x - y);
  const fehl = []; for (let i = 1; i < k.length; i++) if (k[i] !== r.get(k[i - 1])[0] + 1) fehl.push(k[i]);
  if (k[0] !== von || r.get(k.at(-1))[0] !== bis || fehl.length) throw new Error(ags + ' Basis nicht lückenlos: Start ' + k[0] + ' Ende ' + r.get(k.at(-1))[0] + ' Brüche ' + fehl.join(','));
  return k.map((a) => ({ von: a, bis: r.get(a)[0] + 1, bis_inkl: false, eur_qm: r.get(a)[1] }));
}
