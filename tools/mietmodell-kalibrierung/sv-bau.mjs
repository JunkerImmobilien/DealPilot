// Baut aus Kurz-Specs (specs/<ags>.json) die Kalibrierdateien und vergleicht den Quotienten mit dem alten (M4/M6).
// node sv-bau.mjs [--schreiben] [ags...]
import { basisLesen, basisEinzeln, matrixZeilen, basisGemischt } from './lesen.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const R = 'E:/DealPilot/repo', MS = path.join(R, 'marktbericht/backend/src/lib/mietspiegel');
const HIER = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const imp = (p) => import(pathToFileURL(p).href);
const { mietspiegelWerteFuer } = await imp(path.join(MS, 'werte.js'));
const { naeherungFuer } = await imp(path.join(MS, 'naeherung.js'));
const SV = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-speicherverbot.json'), 'utf8')).gemeinden;
const VZ = JSON.parse(fs.readFileSync(path.join(MS, 'verzeichnis.json'), 'utf8')).saetze;
// Zensus aus dem Dump
const Z = {};
for (const l of fs.readFileSync(path.join(HIER, 'zensus-gem.psv'), 'utf8').split(/\r?\n/)) {
  const [ags, name, d, a, t, w] = l.split('|'); if (!ags) continue;
  (Z[ags] = Z[ags] || { name, zeilen: [] }).zeilen.push({ dimension: d, auspraegung: a, auspraegung_text: t, wert: Number(w), gebiet_name: name });
}
export const zensusZeilen = (ags) => Z[ags] ? Z[ags].zeilen : null;
const BJ = [1955, 1965, 1975, 1985, 1995, 2005], WFL = [50, 70, 90];
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const kl = ([von, bis, bisInkl]) => ({ von: von ?? null, bis: bis ?? null, ...(bisInkl === false ? { bis_inkl: false } : {}), label: (von == null ? 'bis ' + bis : bis == null ? 'ab ' + von : von + (bisInkl === false ? ' bis unter ' : ' bis ') + bis) });

export function baue(sp) {
  const v = VZ.find((x) => x.ags === sp.ags) || {};
  const s = SV[sp.ags] || {};
  if (sp.matrix) {
    let r;
    if (sp.matrix.teile) {
      const t = sp.matrix.teile.map((x) => matrixZeilen(sp.ags, x.seiten, x.k, { ...sp.matrix, ...x }));
      if (t.some((x) => JSON.stringify(x.wfl) !== JSON.stringify(t[0].wfl))) throw new Error(sp.ags + ' Teiltabellen mit verschiedenen Zeilen');
      r = { ...t[0], m: t[0].m.map((row, i) => [].concat(...t.map((x) => x.m[i]))) };
    } else r = matrixZeilen(sp.ags, sp.matrix.seiten, sp.bj.length, sp.matrix);
    const d = sp.matrix.runden ? 0.5 : 0;
    sp.wfl = r.wfl.map((n, i) => [n - d, (r.ex[i] || r.wfl[i + 1] === r.bis[i]) ? r.bis[i] : r.bis[i] + 1 - d, false]);   /* „30-35, 35-40“: Obergrenze = nächste Untergrenze */
    if (sp.matrix.erste_offen) sp.wfl[0][0] = null;
    if (sp.matrix.letzte_offen) sp.wfl[sp.wfl.length - 1][1] = null;
    sp.m = r.m; sp.zeilen = 'wfl';
    if (sp.matrix.zuschlag) sp.m = sp.m.map((row) => row.map((v, i) => v == null ? null : Math.round((v + (sp.matrix.zuschlag[i] || 0)) * 100) / 100));
    sp.matrix_gelesen = r.wfl.length + ' Zeilen';
  }
  const bj = (sp.bj || []).map(kl), wfl = (sp.wfl || []).map(kl);
  if (sp.regression && sp.regression.basis && sp.regression.basis.lesen) sp.regression.basis = { typ: 'wfl_tabelle', werte: basisLesen(sp.ags, sp.regression.basis.lesen, sp.regression.basis.bis_exklusiv, { layout: false }) };   /* Tabellenmodus: -layout verschiebt Zeilen (Flensburg, Schwabach) */
  if (sp.regression && sp.regression.basis && sp.regression.basis.einzeln) { const e = sp.regression.basis.einzeln; sp.regression.basis = { typ: 'wfl_tabelle', werte: [].concat(...[].concat(e.seite).map((s, j) => basisEinzeln(sp.ags, s, [].concat(e.von)[j], [].concat(e.bis)[j], { layout: false }))).map((x) => e.runden ? { ...x, von: x.von - 0.5, bis: x.bis - 0.5 } : x) }; }
  if (sp.regression && sp.regression.basis && sp.regression.basis.gemischt) { const e = sp.regression.basis.gemischt; sp.regression.basis = { typ: 'wfl_tabelle', werte: basisGemischt(sp.ags, e.seite, e.von, e.bis).map((x) => e.runden ? { ...x, von: x.von - 0.5, bis: x.bis - 0.5 } : x) }; }
  if (sp.regression && sp.regression.basis && sp.regression.basis.kompakt) { const k = sp.regression.basis.kompakt; sp.regression.basis = { typ: 'wfl_tabelle', werte: k.werte.map((v, i) => ({ von: k.ab + i * k.schritt, bis: k.ab + (i + 1) * k.schritt, bis_inkl: false, eur_qm: v })) }; if (k.letzte_offen) delete sp.regression.basis.werte[sp.regression.basis.werte.length - 1].bis; }
  if (sp.regression) for (const f of sp.regression.faktoren || []) if (f.kompakt) { f.werte = f.kompakt.map(([von, bis, wert]) => ({ von: von ?? null, bis: bis ?? null, wert })); delete f.kompakt; }
  const zellen = [];
  for (let i = 0; i < bj.length; i++) for (let j = 0; j < wfl.length; j++) {
    const m = sp.zeilen === 'wfl' ? sp.m[j][i] : sp.m[i][j];
    if (m != null) zellen.push({ baujahr: i, wfl: j, mittel: m });
  }
  return {
    ags: sp.ags, gemeinde: sp.gemeinde || s.gemeinde || v.gemeinde,
    nutzung: 'NUR KALIBRIERUNG des DealPilot-Mietmodells, nie Ausgabe (Marcel 01.12.2026: „mach das wir dürfen auch speichern“). Keine Tabellenzelle nach außen, nicht in werte/ und nicht in der Route GET /mietspiegel.',
    gruppe: s.gruppe || sp.gruppe || null, art: s.art || v.art || null, stand: sp.stand || null,
    quelle: { url: sp.url || s.link || null, dokument: sp.dokument || null, seite: sp.seite, vermerk: s.vermerk || sp.vermerk || null, gelesen_am: '2026-12-01' },
    einheit: 'eur_qm_nettokalt', form: sp.regression ? 'regression' : sp.formel ? 'formel' : 'tabelle', rundung: 2,
    basis: sp.basis,
    hinweis: sp.hinweis || null,
    ...(sp.regression ? { regression: sp.regression } : sp.formel ? { formel: sp.formel } : { tabelle: { achsen: { baujahr: bj, wfl }, zellen } })
  };
}
export function quotient(w, ags) {
  const z = zensusZeilen(ags); if (!z) return { q: null };
  const r = [];
  for (const b of BJ) for (const f of WFL) {
    const ms = mietspiegelWerteFuer(w, { baujahr: b, wfl: f }).mittel;
    const basis = naeherungFuer({ modell: 'klassen_faktor', faktor: 1 }, z, { baujahr: b, wfl: f }).qm;
    if (ms > 0 && basis > 0) r.push(ms / basis);
  }
  return { q: med(r), n: r.length, min: Math.min(...r), max: Math.max(...r) };
}
const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
if (istHaupt) {
  const dir = 'E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/specs';
  const nur = process.argv.slice(2).filter((a) => /^\d{8}$/.test(a));
  for (const f of fs.readdirSync(dir).filter((x) => /\.json$/.test(x)).sort()) {
    const sp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (nur.length && !nur.includes(sp.ags)) continue;
    const w = baue(sp);
    const q = quotient(w, sp.ags);
    const alt = SV[sp.ags] ? SV[sp.ags].q : null;
    const d = alt && q.q ? (q.q / alt - 1) * 100 : null;
    console.log(sp.ags, String(w.gemeinde).padEnd(22), 'q', q.q && q.q.toFixed(3), 'n', q.n, 'alt', alt, 'Abw', d == null ? '–' : d.toFixed(1) + ' %', Math.abs(d) > 2 ? '  <<< PRÜFEN' : '');
    if (process.argv.includes('--schreiben')) fs.writeFileSync(path.join('E:/DealPilot/repo/Dateien/Mietspiegel-Kalibrierung/raster', sp.ags + '.json'), JSON.stringify(w, null, 1) + '\n');
  }
}
