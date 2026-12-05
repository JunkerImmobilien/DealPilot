/* tools/hausansatz-naeherung-messen.mjs · D8 (30.11.2026) — Hausansatz der DealPilot-Näherung messen.
   Prüfbericht D7 Befund 1: Die Näherung (lib/mietspiegel/naeherung.js) ist an Mietspiegel-WOHNUNGEN kalibriert, die
   Zensustabellen tragen keine Gebäudeart. Für ein Haus als eine Wohnung liegt sie unter dem Hauswert. Gemessen wird an den
   Mietspiegeln mit eigenem Hausansatz (Regel 'zuschlag' bzw. 'oberer_spannenwert', freie Dateien):
     Hauswert des Mietspiegels (mit seiner Haus-Regel) / Näherung (haus = true) - 1
   je Datei an Baujahr 1975 und 1985 × 110, 130, 150 m² (unter 180 m²), je Dokument Median der Dateien, je Familie
   (Host und Ordner der Quelle, wie tools/hauszuschlag-ableiten.mjs) Median der Dokumente, Ergebnis Median der Familien.
   Gesondert gemessen (nur zur Information, nicht angewandt, zu wenige Familien): ab 180 m² mit Ersatzklasse.
   Schreibt den Block `naeherung` in marktbericht/backend/src/lib/mietspiegel/haus-zuschlag.json.
   Aufruf mit den Zensuszeilen (mb.zensus_werte, kennzahl nettokaltmiete_qm) als Datei ags|ebene|dimension|auspraegung|wert:
     ssh root@116.203.214.11 "docker exec dealpilot-mb-db psql -U mb -d marktbericht -At -F'|' -c \"SELECT ags, ebene, dimension, auspraegung, wert FROM mb.zensus_werte WHERE kennzahl='nettokaltmiete_qm'\"" > zensus.txt
     node tools/hausansatz-naeherung-messen.mjs zensus.txt
   Nach jeder Ernte von Mietspiegeln und nach jeder neuen Kalibrierung der Näherung laufen lassen. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = (p) => import(pathToFileURL(path.join(ROOT, 'marktbericht/backend/src/lib/mietspiegel', p)).href);
const W = await L('werte.js'), N = await L('naeherung.js');
const { familie, familieDatei, ZIEL } = await import(pathToFileURL(path.join(ROOT, 'tools/hauszuschlag-ableiten.mjs')).href);
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const med = (a) => q(a, 0.5);
const r1 = (x) => Math.round(x * 1000) / 10;
const MIN_N = 10;

export function messen(zeilenDatei) {
  const rows = fs.readFileSync(zeilenDatei, 'utf8').trim().split(/\r?\n/).map((l) => { const [ags, ebene, dimension, auspraegung, wert] = l.split('|'); return { ags, ebene, dimension, auspraegung, wert: wert === '' ? null : Number(wert) }; });
  const byG = new Map();
  for (const r of rows) { const k = r.ebene === 'kreis' ? 'k' + r.ags : r.ags; if (!byG.has(k)) byG.set(k, []); byG.get(k).push(r); }
  const zeilen = (ags) => (byG.get(ags) || []).concat(byG.get('k' + ags.slice(0, 5)) || []);
  const P = N.naeherungParameter();
  const zellen = (bjs, wfls) => { const z = []; for (const bj of bjs) for (const wfl of wfls) z.push({ bj, wfl }); return z; };
  const lauf = (cells) => {
    const out = {};
    for (const ht of ['efh', 'dhh', 'rh']) {
      const fm = new Map();
      for (const w of W.werteLaden().jeAgs.values()) {
        if (w.freigabe === 'gesperrt' || !w.haus || ['zuschlag', 'oberer_spannenwert'].indexOf(w.haus.regel) < 0) continue;
        const u = (w.quelle && w.quelle.url) || w.ags, F = familieDatei(w);   /* MS4 · Vorlage = eine Familie */
        for (const c of cells) {
          const base = W.mietspiegelWerteFuer(w, { baujahr: c.bj, wfl: c.wfl, merkmale: {} });
          if (!(base && base.mittel > 0)) continue;
          const m = {}; const r = W.hausAnwenden(w, ht, m);
          if (!r || r.regel === 'gilt') continue;
          const v = r.regel === 'oberer_spannenwert' ? base.oben : W.mietspiegelWerteFuer(w, { baujahr: c.bj, wfl: c.wfl, merkmale: m }).mittel;
          if (!(v > 0)) continue;
          const n = N.naeherungFuer(P, zeilen(w.ags), { baujahr: c.bj, wfl: c.wfl, haus: true, ags: w.ags });
          if (!(n && n.qm > 0)) continue;
          if (!fm.has(F)) fm.set(F, new Map());
          const dm = fm.get(F);
          if (!dm.has(u)) dm.set(u, []);
          dm.get(u).push(v / n.qm - 1);
        }
      }
      const a = [...fm.values()].map((dm) => med([...dm.values()].map((x) => med(x))));
      out[ht] = a.length ? { pct: r1(med(a)), n: a.length, p25_pct: r1(q(a, 0.25)), p75_pct: r1(q(a, 0.75)) } : { pct: null, n: 0 };
    }
    return out;
  };
  const unter = lauf(zellen([1975, 1985], [110, 130, 150]));
  const ab180 = lauf(zellen([1975, 1985], [185, 200]));
  const bauform = {};
  for (const ht of Object.keys(unter)) {
    const u = unter[ht];
    bauform[ht] = u.n >= MIN_N && u.pct > 0 ? Object.assign({}, u, { herkunft: 'gemessen' }) : { pct: null, n: u.n, herkunft: 'zu wenige Familien, kein Hausansatz' };
  }
  return { stand: '2026-11-30',
    methode: 'Hauswert der Mietspiegel mit eigenem Hausansatz / DealPilot-Näherung (haus) - 1; Baujahr 1975 und 1985 × 110, 130, 150 m²; Median je Dokument, je Familie, über die Familien (tools/hausansatz-naeherung-messen.mjs)',
    gilt: 'Nur zur Information (D9, Prüfbericht D8 Befund 3): angesetzt wird EINE Zahl, der Hauszuschlag (bauform). Diese Messung zerlegt sich in den Hauseffekt plus die Ortsabweichung einer Teilmenge.',
    bauform,
    ab_180_nur_info: { werte: ab180, hinweis: 'ab 180 m² (Ersatzklasse) gemessen, nicht angewandt: zu wenige Familien; dort liegt die Näherung noch weiter unter dem Hauswert' } };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const f = process.argv[2];
  if (!f) { console.error('Aufruf: node tools/hausansatz-naeherung-messen.mjs zensus.txt'); process.exit(2); }
  const m = messen(f);
  const z = JSON.parse(fs.readFileSync(ZIEL, 'utf8'));
  z.naeherung = m;
  fs.writeFileSync(ZIEL, JSON.stringify(z, null, 1) + '\n');
  console.log(JSON.stringify(m.bauform), JSON.stringify(m.ab_180_nur_info.werte));
}
