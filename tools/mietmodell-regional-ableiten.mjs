#!/usr/bin/env node
/* tools/mietmodell-regional-ableiten.mjs · M3 (30.11.2026)
   DealPilot-Mietmodell mit regionaler Kalibrierung (Marcel 30.11.2026: „ja setz das alles um auch mit der interpolation.
   durchziehen“; Konzept Dateien/Konzepte/Mietwerte-ausbauen-2026-11-30.md).

   Statt des bundesweiten Kalibrierfaktors (naeherung.json faktor) nimmt die Näherung den Median der Stadtquotienten
   (Mietspiegel-Mittelwert / Zensus-Modell, naeherung.json kalibrierung[].quotient_median) aus der Region, als Kaskade:
     Kreis (AGS 1–5) mit mindestens MIN_N Familien freier Mietspiegel → Regierungsbezirk bzw. Region (AGS 1–3) → Bund
     (naeherung.json faktor). Der regionale Median wird zum Bundesfaktor hin geschrumpft: f = (n·f_region + K·f_bund)/(n + K),
     K = SCHRUMPF. KEINE Landesstufe: gemessen (Leave-one-Familie-out) schlechter als der Bundesfaktor (Median 5,9 % gegen 4,9 %).
   Kalibriert wird NUR an freien Mietspiegeln (naeherung.json kalibrierung enthält nur freie Wertedateien; geprüft gegen
   werte/*.json freigabe). Gesperrte Mietspiegel und solche mit Speicherverbot gehen nie ein.

   Familien: Mehrere Gemeinden eines Herausgebers (z. B. ein Mietspiegel der Region Hannover für 21 Gemeinden) zählen als EINE
   Familie (Host und Ordner der Quelle, tools/hauszuschlag-ableiten.mjs familie). n = Familien, Faktor = Median der Familienmediane.
   Prüfmaß: Leave-one-Familie-out. Die ganze Familie der Kalibrierstadt wird herausgenommen und die Stadt vorhergesagt;
   Fehler = |Quotient / Vorhersage − 1|. Der Median-Fehler regional muss kleiner sein als bundesweit (Median aller übrigen).

   Aufruf:  node tools/mietmodell-regional-ableiten.mjs            → schreibt naeherung-regional.json
            node tools/mietmodell-regional-ableiten.mjs --pruefen  → vergleicht, RC 1 bei Abweichung */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { familie as familieBasis } from './hauszuschlag-ableiten.mjs';
/** Familie für die Kalibrierung: wie hauszuschlag-ableiten (Host + Ordner ohne Datumsordner), zusätzlich ohne rein numerische
    Ordner (Download-IDs: hannover.de/content/download/957295/file → ein Herausgeber). Eigene Funktion, damit der Hauszuschlag gleich bleibt. */
export function familie(url) {
  const f = familieBasis(url);
  return f.split('/').filter((t) => !/^[0-9]+$/.test(t)).join('/');
}

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const ZIEL = path.join(MS, 'naeherung-regional.json');
export const MIN_N = 2;
export const SCHRUMPF = 2;
export const EBENEN = [['kreis', 5], ['region', 3]];

const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const r3 = (x) => Math.round(x * 1000) / 1000;
const r2 = (x) => Math.round(x * 100) / 100;

export function freieKalibrierung(naeherung, werteDir) {
  const k = Array.isArray(naeherung.kalibrierung) ? naeherung.kalibrierung : [];
  return k.filter((s) => {
    if (!(Number(s.quotient_median) > 0) || !/^\d{8}$/.test(String(s.ags))) return false;
    const f = path.join(werteDir, s.ags + '.json');
    if (!fs.existsSync(f)) return false;
    try { const w = JSON.parse(fs.readFileSync(f, 'utf8')); s._familie = familie((w.quelle && w.quelle.url) || s.ags); return !JSON.stringify(w.freigabe || '').includes('gesperrt'); } catch (e) { return false; }
  }).map((s) => ({ ags: s.ags, gemeinde: s.gemeinde, quotient_median: s.quotient_median, familie: s._familie || s.ags }));
}

/** Faktor und n einer Gruppe: Median der Familienmediane, n = Zahl der Familien */
export function gruppenWert(liste) {
  const fam = {};
  for (const s of liste) (fam[s.familie] = fam[s.familie] || []).push(Number(s.quotient_median));
  const fm = Object.values(fam).map((a) => med(a));
  return { f: med(fm), n: fm.length };
}

/** Gruppen je Ebene; region nur, wenn sie nicht das ganze Land ist */
export function gruppen(staedte) {
  const g = { kreis: {}, region: {}, land: {} };
  for (const s of staedte) {
    const a = String(s.ags);
    for (const [eb, len] of [['kreis', 5], ['region', 3], ['land', 2]]) (g[eb][a.slice(0, len)] = g[eb][a.slice(0, len)] || []).push(s);
  }
  for (const [k, liste] of Object.entries(g.region)) {
    const land = g.land[k.slice(0, 2)] || [];
    if (land.length === liste.length) delete g.region[k];
  }
  return g;
}

/** Vorhersage für eine AGS; ohne = AGS, die nicht mitzählt (Leave-one-out) */
export function vorhersage(staedte, ags, ohne, bundFaktor, minN = MIN_N) {
  /* bundFaktor: Laufzeit-Bundesfaktor (naeherung.json faktor) */
  const fo = ohne ? (staedte.find((s) => s.ags === ohne) || {}).familie : null;
  const a = String(ags), mit = staedte.filter((s) => s.ags !== ohne && (!fo || s.familie !== fo));
  const g = gruppen(mit);
  for (const [eb, len] of EBENEN) {
    const liste = g[eb][a.slice(0, len)];
    const gw = liste ? gruppenWert(liste) : null;
    if (gw && gw.n >= minN) return { f: (gw.n * gw.f + SCHRUMPF * bundFaktor) / (gw.n + SCHRUMPF), roh: gw.f, stufe: eb, n: gw.n };
  }
  return { f: bundFaktor, stufe: 'bund', n: gruppenWert(mit).n };
}

export function leaveOneOut(staedte, bundFaktor, minN = MIN_N) {
  const eR = [], eB = [], stufen = {};
  for (const s of staedte) {
    const q = Number(s.quotient_median);
    const p = vorhersage(staedte, s.ags, s.ags, bundFaktor, minN);
    stufen[p.stufe] = (stufen[p.stufe] || 0) + 1;
    eR.push(Math.abs(q / p.f - 1) * 100);
    eB.push(Math.abs(q / bundFaktor - 1) * 100);
  }
  const kz = (e) => ({ median_pct: r2(med(e)), mittel_pct: r2(e.reduce((a, b) => a + b, 0) / e.length),
    anteil_5_pct: Math.round(e.filter((x) => x < 5).length / e.length * 100), anteil_10_pct: Math.round(e.filter((x) => x < 10).length / e.length * 100) });
  return { n: staedte.length, regional: kz(eR), bund: kz(eB), stufen_im_test: stufen };
}

export function ableiten(naeherung, werteDir) {
  const st = freieKalibrierung(naeherung, werteDir);
  const g = gruppen(st);
  const fb = Number(naeherung.faktor);
  const ebene = (eb) => Object.fromEntries(Object.entries(g[eb]).map(([k, l]) => [k, l, gruppenWert(l)]).filter(([, , gw]) => gw.n >= MIN_N).sort(([a], [b]) => a.localeCompare(b))
    .map(([k, l, gw]) => [k, { f: r3((gw.n * gw.f + SCHRUMPF * fb) / (gw.n + SCHRUMPF)), f_roh: r3(gw.f), n: gw.n, n_staedte: l.length, staedte: l.map((s) => s.gemeinde).sort() }]));
  return {
    titel: 'DealPilot-Mietmodell: regionaler Kalibrierfaktor der Näherung (Stufe N)',
    stand: naeherung.stand || null,
    erzeugt_von: 'tools/mietmodell-regional-ableiten.mjs',
    entscheidung: 'Marcel 30.11.2026: „ja setz das alles um auch mit der interpolation. durchziehen“ (Ausnahme von „nie Nachbarkreis“ für Mieten, wie beim Liegenschaftszins)',
    methode: 'Median der Familienmediane der Stadtquotienten (Mietspiegel-Mittelwert / Zensus-Modell) der freien Mietspiegel, Kaskade Kreis → Region → Bund, je Stufe mindestens ' + MIN_N + ' Familien (Herausgeber), geschrumpft zum Bundesfaktor mit K = ' + SCHRUMPF + '. Keine Landesstufe (gemessen schlechter). Gesperrte Mietspiegel gehen nie ein. Güte: Leave-one-Familie-out gegen den Bundesfaktor.',
    min_n: MIN_N, schrumpf: SCHRUMPF,
    bund: { f: Number(naeherung.faktor), n: Number(naeherung.n_staedte) || st.length },
    guete_leave_one_out: leaveOneOut(st, fb),
    kreis: ebene('kreis'), region: ebene('region')
  };
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const nae = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung.json'), 'utf8'));
  const neu = ableiten(nae, path.join(MS, 'werte'));
  const txt = JSON.stringify(neu, null, 1) + '\n';
  if (process.argv.includes('--pruefen')) {
    const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8') : '';
    if (alt.replace(/\r\n/g, '\n') !== txt) { console.log('ROT · naeherung-regional.json weicht von der Ableitung ab (neu erzeugen: node tools/mietmodell-regional-ableiten.mjs)'); process.exit(1); }
    console.log('SAUBER · naeherung-regional.json = Ableitung'); process.exit(0);
  }
  fs.writeFileSync(ZIEL, txt);
  const g = neu.guete_leave_one_out;
  console.log('geschrieben', path.relative(WURZEL, ZIEL), '· Kreise', Object.keys(neu.kreis).length, '· Regionen', Object.keys(neu.region).length);
  console.log('Leave-one-out n', g.n, '· regional Median', g.regional.median_pct, '% · bund Median', g.bund.median_pct, '% · Stufen', JSON.stringify(g.stufen_im_test));
}
