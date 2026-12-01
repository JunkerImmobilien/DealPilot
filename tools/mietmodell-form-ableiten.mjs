#!/usr/bin/env node
/* tools/mietmodell-form-ableiten.mjs · M7 (01.12.2026) — Formkorrektur der DealPilot-Mietnäherung
   Marcel 01.12.2026: „können wir noch genauer werden? mach das wir dürfen auch speichern“ und „mach das mit den mieten ganz
   genau das ist mega wichtig“.

   WAS. Die Näherung rechnet Zensus(Baujahresklasse) × Zensus(Größenklasse) / Zensus(gesamt) × Kalibrierfaktor. Die FORM
   (wie stark Baujahr und Größe wirken) stammt allein aus dem Zensus-Bestand; die Mietspiegel zeigen gemessen eine andere:
   der Größeneffekt des Zensus ist zu steil, und je Klassenpaar bleibt ein systematischer Rest. Die Korrektur:
       basis_neu = basis × (Zensus(Größe) / Zensus(gesamt))^(beta − 1) × c[Baujahresklasse|Größenklasse] / k
   beta, c und k sind bundesweit EINE Zahl bzw. eine Tabelle über die Zensus-Klassen (keine Stadt, keine Region; regional
   gemessen schlechter). Der Kalibrierfaktor (Bund, Region, eigene Gemeinde) bleibt, wie er ist.

   MASSSTAB. Leave-one-Familie-out auf einem DICHTEN Raster (Baujahr 1950–2018 je 2 Jahre, 35–120 m² je 5 m²), weil die
   Objekte überall liegen: eine Korrektur, die nur an den Gitterpunkten 1955–2005 × 50/70/90 gelernt ist, hilft zwischen den
   Punkten nicht (gemessen 6,95 → 6,95 %). Vorhersage je Stadt = basis × regionaler Faktor ohne die eigene Familie
   (Verfahren s aus mietmodell-regional-ableiten.mjs) × Formkorrektur ohne die eigene Familie. Übernommen wird nur, was den
   Median des dichten Rasters UND den des Standardrasters senkt; sonst schreibt das Werkzeug keine Korrektur (form: null).

   Quellen der Kalibrierung: alle Städte mit Rasterpunkten aus staedte() (freie Mietspiegel, gesperrte Gemeinde-Mietspiegel,
   Kalibrier-Raster mit Speicherverbot). Nach außen nie eine Zahl einer Stadt: c ist der Median der Familienmediane.

   Aufruf:  node tools/mietmodell-form-ableiten.mjs            → schreibt naeherung-form.json
            node tools/mietmodell-form-ableiten.mjs --pruefen  → vergleicht, RC 1 bei Abweichung */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { staedte, messen, med, KAL_ORDNER, mittelwert, AUSREISSER_LISTE } from './mietmodell-regional-ableiten.mjs';   /* M8 · mittelwert mit kalibrierung_merkmale */

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const ZIEL = path.join(MS, 'naeherung-form.json');
const imp = (p) => import(pathToFileURL(p).href);
const { mietspiegelWerteFuer } = await imp(path.join(MS, 'werte.js'));
const { zensusBlock } = await imp(path.join(MS, 'naeherung.js'));
export const BETAS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4];
export const MIN_FAM = 8;   /* Klassenpaar nur mit mindestens 8 Herausgeber-Familien, sonst 1 */
const r4 = (x) => Math.round(x * 10000) / 10000;
const r2 = (x) => Math.round(x * 100) / 100;

const zf = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus.json'), 'utf8')).gemeinden;
let zg = {}; try { zg = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus-gesperrt.json'), 'utf8')).gemeinden; } catch (e) { zg = {}; }
const zeilenAus = (g) => g ? g.zeilen.map((z) => ({ dimension: z.d, auspraegung: z.a, auspraegung_text: z.t, wert: z.w, gebiet_name: g.name })) : null;
function werteDatei(ags) {
  for (const d of [path.join(MS, 'werte'), KAL_ORDNER]) { const f = path.join(d, ags + '.json'); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')); }
  return null;
}
const STD_BJ = [1955, 1965, 1975, 1985, 1995, 2005], STD_WFL = [50, 70, 90];
/** Punkte je Stadt: dichtes Raster plus Standardraster (std: true) */
export function punkteAlle(erg) {
  const P = [];
  for (const { s, je } of erg) {
    const w = werteDatei(s.ags), z = zeilenAus(zf[s.ags] || zg[s.ags]);
    if (!w || !z) continue;
    const add = (bj, wfl, std) => {
      const ms = mittelwert(w, bj, wfl); if (!(ms > 0)) return;
      const b = zensusBlock(z, bj, wfl, {}); if (!(b.gesamt > 0)) return;
      const zb = b.baujahr ? b.baujahr.wert : b.gesamt, zfl = b.flaeche ? b.flaeche.wert : b.gesamt;
      P.push({ fam: s.familie, ags: s.ags, std, aus: !!s.ausreisser,   /* M8 */ bj, wfl, ms, g: b.gesamt, zfl, basis: zb * zfl / b.gesamt,
        kl: (b.baujahr ? b.baujahr.code : '-') + '|' + (b.flaeche ? b.flaeche.code : '-'), f: je.s.f, q: s.q });
    };
    for (let bj = 1950; bj <= 2018; bj += 2) for (let wfl = 35; wfl <= 120; wfl += 5) add(bj, wfl, false);
    for (const bj of STD_BJ) for (const wfl of STD_WFL) add(bj, wfl, true);
  }
  return P;
}
/** Formparameter aus Trainingspunkten (alle außer einer Familie) */
function lernen(P, beta, mitKlasse, ohne) {
  const tr = (ohne == null ? P : P.filter((p) => p.fam !== ohne)).filter((p) => !p.aus);   /* M8 · Ausreißer lernen nicht mit */
  const pw = (p) => Math.pow(p.zfl / p.g, beta - 1);
  const c = {};
  if (mitKlasse) {
    const by = {};
    for (const p of tr) { if (p.std) continue; ((by[p.kl] = by[p.kl] || {})[p.fam] = by[p.kl][p.fam] || []).push(p.ms / (p.basis * p.q * pw(p))); }
    for (const [k, o] of Object.entries(by)) { const fm = Object.values(o).map(med); if (fm.length >= MIN_FAM) c[k] = med(fm); }
  }
  const k = med(tr.filter((p) => !p.std).map((p) => p.basis * p.f * pw(p) * (c[p.kl] || 1) / p.ms));
  return { beta, c, k };
}
const anwenden = (m, p) => p.basis * p.f * Math.pow(p.zfl / p.g, m.beta - 1) * (m.c[p.kl] || 1) / m.k;
function guete(P, pred) {
  const kz = (flt) => { const e = P.filter(flt).map((p) => Math.abs(pred(p) / p.ms - 1) * 100); return { n: e.length, median_pct: r2(med(e)), mittel_pct: r2(e.reduce((a, b) => a + b, 0) / e.length), anteil_5_pct: Math.round(e.filter((x) => x < 5).length / e.length * 100) }; };
  const oa = (p) => !AUSREISSER_LISTE.includes(p.ags);   /* M8 · dieselbe Menge vorher/nachher */
  return { dicht: kz((p) => !p.std), standard: kz((p) => p.std), normwohnung: kz((p) => p.std && p.bj === 1975 && p.wfl === 70),
    ohne_ausreisser: { dicht: kz((p) => !p.std && oa(p)), standard: kz((p) => p.std && oa(p)), normwohnung: kz((p) => p.std && p.bj === 1975 && p.wfl === 70 && oa(p)) } };
}
export function ableiten(alle, fb) {
  const erg = messen(alle, fb);
  const P = punkteAlle(erg);
  const fams = [...new Set(P.map((p) => p.fam))];
  const heute = guete(P, (p) => p.basis * p.f);
  const varianten = [];
  for (const beta of BETAS) for (const mitKlasse of [false, true]) {
    if (beta === 1 && !mitKlasse) continue;
    const je = new Map(fams.map((f) => [f, lernen(P, beta, mitKlasse, f)]));
    varianten.push({ beta, mitKlasse, ...guete(P, (p) => anwenden(je.get(p.fam), p)) });
  }
  const besser = varianten.filter((v) => v.dicht.median_pct < heute.dicht.median_pct && v.standard.median_pct < heute.standard.median_pct);
  const best = besser.sort((a, b) => a.dicht.median_pct - b.dicht.median_pct)[0] || null;
  const m = best ? lernen(P, best.beta, best.mitKlasse, null) : null;
  return {
    titel: 'DealPilot-Mietmodell: Formkorrektur der Näherung (Baujahr × Größe, bundesweit, Stufe N)',
    erzeugt_von: 'tools/mietmodell-form-ableiten.mjs',
    entscheidung: 'Marcel 01.12.2026: „können wir noch genauer werden? mach das wir dürfen auch speichern“, „mach das mit den mieten ganz genau“',
    methode: 'basis × (Zensus Größe / Zensus gesamt)^(beta − 1) × c[Baujahresklasse|Größenklasse] / k; c = Median der Familienmediane (mind. ' + MIN_FAM + ' Familien), dichtes Raster Baujahr 1950–2018 × 35–120 m², Leave-one-Familie-out. Nur übernommen, wenn dichtes UND Standardraster besser.',
    staedte: new Set(P.map((p) => p.ags)).size, familien: fams.length, punkte: P.filter((p) => !p.std).length,
    form: m ? { beta: best.beta, k: r4(m.k), klassen: Object.fromEntries(Object.entries(m.c).sort(([a], [b]) => a.localeCompare(b)).map(([a, v]) => [a, r4(v)])) } : null,
    guete_leave_one_out: { heute, varianten }
  };
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const nae = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung.json'), 'utf8'));
  const neu = ableiten(staedte(), Number(nae.faktor));
  const txt = JSON.stringify(neu, null, 1) + '\n';
  if (process.argv.includes('--pruefen')) {
    const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
    if (alt !== txt) { console.log('ROT · naeherung-form.json weicht von der Ableitung ab (neu erzeugen: node tools/mietmodell-form-ableiten.mjs)'); process.exit(1); }
    console.log('SAUBER · naeherung-form.json = Ableitung'); process.exit(0);
  }
  fs.writeFileSync(ZIEL, txt);
  const g = neu.guete_leave_one_out;
  const z = (x) => 'dicht ' + x.dicht.median_pct + '/' + x.dicht.mittel_pct + ' <5 ' + x.dicht.anteil_5_pct + ' | std ' + x.standard.median_pct + '/' + x.standard.mittel_pct + ' <5 ' + x.standard.anteil_5_pct + ' | Norm ' + x.normwohnung.median_pct;
  console.log('Städte', neu.staedte, 'Familien', neu.familien, 'Punkte', neu.punkte);
  console.log('heute                ', z(g.heute));
  for (const v of g.varianten) console.log(('beta ' + v.beta + (v.mitKlasse ? ' + Klasse' : '')).padEnd(21), z(v));
  console.log('übernommen:', neu.form ? 'beta ' + neu.form.beta + ', ' + Object.keys(neu.form.klassen).length + ' Klassenpaare, k ' + neu.form.k : 'keine Korrektur');
}
