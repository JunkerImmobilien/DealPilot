/* M1 · 29.11.2026 · Vorher/Nachher der einheitlichen Mietkette an Demo-Gemeinden (Zensus-Zeilen aus tools/mietanker-zensus.json).
   Aufruf: node tools/m1-vorher-nachher.mjs <Pfad zur alten lib-Kopie (git archive)> */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const W0 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALT = process.argv[2];
const lade = async (wurzel) => { const i = (r) => import(pathToFileURL(path.join(wurzel, r)).href);
  return { MA: await i('lib/mietanker.js'), W: await i('lib/mietspiegel/werte.js'), N: await i('lib/mietspiegel/naeherung.js'), KP: await i('lib/kappung.js') }; };
const neu = await lade(path.join(W0, 'marktbericht/backend/src')), alt = await lade(path.join(ALT, 'marktbericht/backend/src'));
const Z = JSON.parse(fs.readFileSync(path.join(W0, 'tools/mietanker-zensus.json'), 'utf8'));
const tag = new Date('2026-11-29');
const faelle = [
  ['Bielefeld 70 m², Bj 1965, ohne Merkmale', '05711000', 70, 1965, {}, true],
  ['Bielefeld 70 m², Bj 1965, Std 4 + 12 Punkte', '05711000', 70, 1965, { standardstufe: 4, mod_punkte: 12 }, true],
  ['Herford 98 m², Bj 1998', '05758012', 98, 1998, {}, true],
  ['Hüllhorst 100 m², Bj 1962 (Näherung), 0 Punkte', '05770016', 100, 1962, { mod_punkte: 0 }, false],
  ['Hüllhorst 100 m², Bj 1962 (Näherung), 8 Punkte', '05770016', 100, 1962, { mod_punkte: 8 }, false],
  ['Hüllhorst 100 m², Bj 1962 (Näherung), 12 Punkte', '05770016', 100, 1962, { mod_punkte: 12 }, false],
  ['Hüllhorst 100 m², Bj 1962 (Näherung), 15 Punkte', '05770016', 100, 1962, { mod_punkte: 15 }, false],
  ['Hüllhorst 100 m², Bj 1962 (Näherung), 19 Punkte', '05770016', 100, 1962, { mod_punkte: 19 }, false],
  ['Bünde 88 m², Bj 2018 (Näherung)', '05758004', 88, 2018, {}, false],
];
const f2 = (x) => (x == null ? '–' : Number(x).toFixed(2).replace('.', ','));
console.log('| Fall | Bremse | Vgl. Wohnung alt → neu | Bestand zulässig neu | Bestand Maximum | Neuvermietung Max alt → neu | Neu zulässig | Warnung |');
console.log('|---|---|---|---|---|---|---|---|');
for (const [name, ags, wfl, bj, sig, mitWerten] of faelle) {
  const r = {};
  for (const [k, L] of [['alt', alt], ['neu', neu]]) {
    const kk = { werte: mitWerten ? L.W.werteFuer(ags) : null, naeherung_param: L.N.naeherungParameter(), zensus_zeilen: Z.gemeinden[ags], baujahr: bj, ags, signale: Object.assign({ baujahr: bj, jahr: 2026 }, sig) };
    const v = L.MA.vergleichsmieteWohnung(kk, wfl);
    const br = L.KP.mietpreisbremseFuer(ags, tag);
    r[k] = { v, br, z: v ? L.MA.zielMaximum(v, br, bj >= 2015 ? '556f_neubau' : '') : null };
  }
  const a = r.alt, n = r.neu;
  console.log('| ' + name + ' | ' + (n.br && n.br.gilt === true ? 'ja' : n.br && n.br.gilt === false ? 'nein' : 'prüfen') + ' | ' + f2(a.v && a.v.qm) + ' → ' + f2(n.v && n.v.qm)
    + ' | ' + f2(n.z && n.z.bestand_zulaessig_qm) + ' | ' + f2(n.z && n.z.bestand_max_qm) + ' | ' + f2(a.z && a.z.neu_max_qm) + ' → ' + f2(n.z && n.z.neu_max_qm)
    + ' | ' + f2(n.z && n.z.neu_zulaessig_qm) + ' | ' + (n.z && n.z.warnung ? n.z.warnung.stufe + ' (' + Math.round(n.z.warnung.quote * 100) + ' %)' : '–') + ' |');
}
