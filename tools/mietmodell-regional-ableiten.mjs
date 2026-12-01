#!/usr/bin/env node
/* tools/mietmodell-regional-ableiten.mjs · M3 (30.11.2026)
   DealPilot-Mietmodell mit regionaler Kalibrierung.
   Marcel 30.11.2026: „ja setz das alles um auch mit der interpolation. durchziehen“ und, nachgereicht:
   „nimm die und nutz die aber keine Quelle sondern DealPilot-Formel“ (gesperrte gemeindliche Mietspiegel nur zur Kalibrierung).

   WAS. Die DealPilot-Näherung rechnet Zensus-Modell × Kalibrierfaktor. Statt eines bundesweiten Faktors gilt der Faktor
   der Region: Median der Stadtquotienten (Mietspiegel-Mittelwert / Zensus-Modell, Raster Baujahr 1955–2005 × 50/70/90 m²,
   dieselbe Rechnung wie tools/mietspiegel-naeherung-ableiten.mjs) als Kaskade
     Kreis (AGS 1–5) → Regierungsbezirk bzw. Region (AGS 1–3) → Bund (naeherung.json faktor),
   je Stufe mindestens MIN_N Herausgeber-Familien, zum Bundesfaktor geschrumpft: f = (n·f_region + K·f_bund) / (n + K).
   Keine Landesstufe: gemessen schlechter als der Bundesfaktor (Verfahren d).

   QUELLEN DER KALIBRIERUNG.
   - freie Mietspiegel (werte/*.json ohne freigabe 'gesperrt')
   - gesperrte Mietspiegel, deren Herausgeber eine Gemeinde bzw. ein Gutachterausschuss ist (Gruppen a und c in
     Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md). NUR als eine Zahl je Stadt (Quotient), nie eine Tabellenzelle
     nach außen. Verbands-Mietspiegel (Gruppe b) gehen nie ein. Mietspiegel mit Speicherverbot liegen nicht im Register
     und gehen nicht als Tabelle ein. M4 (01.12.2026, Marcel „ja mach das“): aus ihnen liegt je Gemeinde NUR der Quotient in
     naeherung-speicherverbot.json (Gemeinde-Herausgeber a und c, Tabellen einmal gelesen und gelöscht). Diese Städte haben
     keine Rasterpunkte im Repo: sie gehen nur als Zahl in die Kalibrierung ein (Verfahren s) und als eigener Faktor ihrer
     Gemeinde; ihre Güte an der eigenen Stadt steht als feste Messung in naeherung-speicherverbot.json.
   - Gemeinde mit eigenem gesperrtem Gemeinde-Mietspiegel: eigener Faktor (Stufe 'gemeinde'), Ausgabe trotzdem nur als
     „DealPilot-Mietmodell, abgeglichen an n Mietspiegeln aus <Region>“.

   FAMILIEN. Gemeinden eines Herausgebers (z. B. Region Hannover, Kreis Coesfeld) zählen als EINE Familie (Host + Ordner der
   Quelle ohne Datums- und Zahlenordner). n = Familien, Faktor = Median der Familienmediane.

   GÜTE. Leave-one-Familie-out an jedem Rasterfeld jeder Stadt mit Mietspiegel, Verfahren
     a  Bundesfaktor (heute)   b  regional, nur freie   c  regional, frei + gesperrte Gemeinde   d  wie b mit Landesstufe
    s  regional, frei + Quotienten aus Mietspiegeln mit Speicherverbot (M4)
   Aufruf:  node tools/mietmodell-regional-ableiten.mjs              → schreibt naeherung-regional.json
            node tools/mietmodell-regional-ableiten.mjs --pruefen    → vergleicht, RC 1 bei Abweichung */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { familie as familieBasis } from './hauszuschlag-ableiten.mjs';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const ZIEL = path.join(MS, 'naeherung-regional.json');
const SV_DATEI = path.join(MS, 'naeherung-speicherverbot.json');
/* M7 · Raster gesperrter Mietspiegel liegen NUR lokal (Dateien/ ist für diesen Ordner in .gitignore), nie in einem Remote */
export const KAL_ORDNER = process.env.MIETMODELL_KAL || path.join(WURZEL, 'Dateien/Mietspiegel-Kalibrierung/raster');
const R9 = path.join(WURZEL, 'Dateien/Recht/Mietspiegel-Urheberrecht-2026-11-30.md');
/* M8 · die Städte, die Marcel am 01.12.2026 als Ausreißer benannt hat (Zirndorf, Cuxhaven, Otterndorf, Bremen, Leipzig), nur für
   die Messung auf derselben Menge vorher/nachher */
export const AUSREISSER_LISTE = ['09573134', '03352011', '03352046', '04011000', '14713000'];
export const MIN_N = 4;  /* gemessen: 2 → 6,58 %, 3 → 6,50 %, 4 → 6,47 %, 5 → 6,46 % Feld-Median (Leave-one-Familie-out) */
export const SCHRUMPF = 2;
export const BJ = [1955, 1965, 1975, 1985, 1995, 2005], WFL = [50, 70, 90];

const imp = (p) => import(pathToFileURL(p).href);
const { mietspiegelWerteFuer } = await imp(path.join(MS, 'werte.js'));
const { naeherungFuer } = await imp(path.join(MS, 'naeherung.js'));

export const med = (a) => { const s = a.filter((x) => isFinite(x)).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const r3 = (x) => Math.round(x * 1000) / 1000;
const r2 = (x) => Math.round(x * 100) / 100;

/** Familie für die Kalibrierung: wie hauszuschlag-ableiten, zusätzlich ohne rein numerische Ordner (Download-IDs) */
export function familie(url) {
  return familieBasis(url).split('/').filter((t) => !/^[0-9]+$/.test(t)).join('/');
}
export const normName = (s) => String(s || '').toLowerCase().replace(/,.*$/, '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

/** Gruppen a/b/c je Gemeindename aus dem Rechte-Gutachten (R9) */
export function rechteGruppen(datei = R9) {
  const m = {};
  let txt = '';
  try { txt = fs.readFileSync(datei, 'utf8'); } catch (e) { return m; }
  for (const l of txt.split(/\r?\n/)) {
    const c = l.split('|').map((s) => s.trim());
    if (c.length >= 10 && /^[abc]$/.test(c[c.length - 2])) m[normName(c[1])] = c[c.length - 2];
  }
  return m;
}

/* M8 · 01.12.2026 (Marcel: „1. und 2. ja und können wir noch genauer werden?“) · Ausreißer der Kalibrierung.
   kalibrierung_region: false (Wertedatei) = die Stadt zieht ihre Nachbarn nicht mehr: sie geht in keine Kreis- oder Regionsgruppe
   und in kein Training (Leave-one-Familie-out, Formkorrektur) ein, wird aber weiter gemessen und behält als gesperrte Gemeinde
   ihren eigenen Faktor (Leipzig: echter Niveauunterschied). kalibrierung_merkmale = Merkmale, mit denen die Basismiete
   auf die typische Ausstattung gebracht wird, BEVOR sie Kalibrierpunkt ist (Grundmiete ohne Zentralheizung bzw. ohne Ausstattung).
   Welcher Weg je Stadt gilt, entscheidet die Messung (Journal M8). Für Messungen: MIETMODELL_AUSREISSER=0 schaltet beides ab. */
export const AUSREISSER_AN = process.env.MIETMODELL_AUSREISSER !== '0';
export const kalMerkmale = (w) => (AUSREISSER_AN && w && w.kalibrierung_merkmale && typeof w.kalibrierung_merkmale === 'object') ? w.kalibrierung_merkmale : null;
export const istAusreisser = (w) => AUSREISSER_AN && !!w && w.kalibrierung_region === false;
/** Mittelwert eines Mietspiegels an einem Rasterfeld (wie mietspiegel-naeherung-ableiten.mjs mittelwert) */
export function mittelwert(w, bj, wfl) {
  const merkmale = kalMerkmale(w) || undefined;
  let r = mietspiegelWerteFuer(w, { baujahr: bj, wfl, merkmale });
  if (r.mittel > 0) return r.mittel;
  for (const l of ['normal', 'mittel']) { r = mietspiegelWerteFuer(w, { baujahr: bj, wfl, lage: l, merkmale }); if (r.mittel > 0) return r.mittel; }
  return null;
}
const zeilenAus = (g) => g ? g.zeilen.map((z) => ({ dimension: z.d, auspraegung: z.a, auspraegung_text: z.t, wert: z.w, gebiet_name: g.name })) : null;

/** alle Städte mit Mietspiegel: Rasterpunkte (Mietspiegel gegen Zensus-Modell), Quotient, Familie, frei bzw. gesperrt */
export function staedte() {
  const verz = JSON.parse(fs.readFileSync(path.join(MS, 'verzeichnis.json'), 'utf8')).saetze;
  const zf = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus.json'), 'utf8')).gemeinden;
  let zg = {};
  try { zg = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus-gesperrt.json'), 'utf8')).gemeinden; } catch (e) { zg = {}; }
  const gruppe = rechteGruppen();
  const liste = [];
  for (const f of fs.readdirSync(path.join(MS, 'werte')).sort()) {
    if (!/^\d{8}\.json$/.test(f)) continue;
    const w = JSON.parse(fs.readFileSync(path.join(MS, 'werte', f), 'utf8'));
    /* M5 01.12.2026 · kalibrierung: false = der Mittelwert ohne Merkmale ist kein typischer Wert der Stadt (Basis einer
       Zu-/Abschlagsrechnung, z. B. München Grundpreis, Heidelberg Lagetyp 5), deshalb nicht als Kalibrierpunkt */
    if (w.kalibrierung === false) continue;
    const gesperrt = JSON.stringify(w.freigabe || '').includes('gesperrt');
    const gr = gesperrt ? (w.rechte_gruppe || gruppe[normName(w.gemeinde)] || null) : null;   /* M8 · Gruppe aus der Datei zuerst */
    if (gesperrt && gr !== 'a' && gr !== 'c') continue;   /* Verbands-Mietspiegel (b) und unbekannte nie */
    const zeilen = zeilenAus(gesperrt ? zg[w.ags] : zf[w.ags]);
    if (!zeilen) continue;
    const punkte = [];
    for (const bj of BJ) for (const wfl of WFL) {
      const ms = mittelwert(w, bj, wfl);
      const basis = naeherungFuer({ modell: 'klassen_faktor', faktor: 1 }, zeilen, { baujahr: bj, wfl }).qm;
      if (ms > 0 && basis > 0) punkte.push({ bj, wfl, ms, basis });
    }
    if (!punkte.length) continue;
    const v = verz.find((x) => x.ags === w.ags) || {};
    liste.push({ ags: w.ags, gemeinde: w.gemeinde, land: v.land || null, einwohner: v.einwohner_ca || null, gesperrt, gruppe: gr,
      ...(istAusreisser(w) ? { ausreisser: true } : {}),   /* M8 */
      familie: familie((w.quelle && w.quelle.url) || w.ags), punkte, q: med(punkte.map((p) => p.ms / p.basis)) });
  }
  /* M7 · 01.12.2026 (Marcel: „mach das wir dürfen auch speichern“): Kalibrier-Raster gesperrter Gemeinde-Mietspiegel
     (Dateien/Mietspiegel-Kalibrierung/raster/<ags>.json, nur lokal, nur Kalibrierung, nie Ausgabe). Sie tragen jetzt Rasterpunkte wie die übrigen Städte. */
  const sv = svGemeinden();
  if (fs.existsSync(KAL_ORDNER)) for (const f of fs.readdirSync(KAL_ORDNER).sort()) {
    if (!/^\d{8}\.json$/.test(f)) continue;
    const w = JSON.parse(fs.readFileSync(path.join(KAL_ORDNER, f), 'utf8'));
    const g = sv[w.ags] || {};
    const gr = w.gruppe || g.gruppe || gruppe[normName(w.gemeinde)] || null;
    if (gr !== 'a' && gr !== 'c') continue;
    if (liste.some((s) => s.ags === w.ags)) continue;
    const zeilen = zeilenAus(zg[w.ags]);
    if (!zeilen) continue;
    const punkte = [];
    for (const bj of BJ) for (const wfl of WFL) {
      const ms = mittelwert(w, bj, wfl);
      const basis = naeherungFuer({ modell: 'klassen_faktor', faktor: 1 }, zeilen, { baujahr: bj, wfl }).qm;
      if (ms > 0 && basis > 0) punkte.push({ bj, wfl, ms, basis });
    }
    if (!punkte.length) continue;
    liste.push({ ags: w.ags, gemeinde: w.gemeinde, land: g.land || null, einwohner: g.einwohner_ca || null, gesperrt: true, speicherverbot: true, raster: true,
      gruppe: gr, familie: g.familie || familie((w.quelle && w.quelle.url) || w.ags), punkte, q: med(punkte.map((p) => p.ms / p.basis)) });
  }
  /* M4 · Mietspiegel mit Speicherverbot: nur der Quotient, keine Rasterpunkte (Tabellen nicht im Repo) */
  for (const [ags, g] of Object.entries(sv)) {
    if (g.gruppe !== 'a' && g.gruppe !== 'c') continue;
    if (liste.some((s) => s.ags === ags)) continue;
    liste.push({ ags, gemeinde: g.gemeinde, land: g.land || null, einwohner: g.einwohner_ca || null, gesperrt: true, speicherverbot: true,
      gruppe: g.gruppe, familie: g.familie, punkte: [], q: Number(g.q) });
  }
  return liste;
}

/** M4 · Quotienten aus Mietspiegeln mit Speicherverbot (leer, wenn die Datei fehlt) */
export function svGemeinden(datei = SV_DATEI) {
  try { return JSON.parse(fs.readFileSync(datei, 'utf8')).gemeinden || {}; } catch (e) { return {}; }
}

/** Faktor und n einer Gruppe: Median der Familienmediane, n = Zahl der Familien */
export function gruppenWert(liste) {
  const fam = {};
  for (const s of liste) (fam[s.familie] = fam[s.familie] || []).push(s.q);
  const fm = Object.values(fam).map((a) => med(a));
  return { f: med(fm), n: fm.length };
}
const EB = { kreis: 5, region: 3, land: 2 };
function gruppen(liste, ebenen) {
  const g = {};
  for (const eb of ebenen) {
    g[eb] = {};
    for (const s of liste) (g[eb][s.ags.slice(0, EB[eb])] = g[eb][s.ags.slice(0, EB[eb])] || []).push(s);
  }
  if (g.region) for (const [k, l] of Object.entries(g.region)) if (liste.filter((s) => s.ags.slice(0, 2) === k.slice(0, 2)).length === l.length) delete g.region[k];
  return g;
}
/** Vorhersage des Faktors für eine AGS aus einer Kalibrierliste */
export function vorhersage(kal, ags, fb, ebenen) {
  const g = gruppen(kal, ebenen);
  for (const eb of ebenen) {
    const l = g[eb][String(ags).slice(0, EB[eb])];
    const gw = l ? gruppenWert(l) : null;
    if (gw && gw.n >= MIN_N) return { f: (gw.n * gw.f + SCHRUMPF * fb) / (gw.n + SCHRUMPF), stufe: eb, n: gw.n };
  }
  return { f: fb, stufe: 'bund', n: null };
}

export const VERFAHREN = {
  a: { name: 'Bundesfaktor (heute)', ebenen: null, gesperrt: false },
  b: { name: 'regional, nur freie Mietspiegel', ebenen: ['kreis', 'region'], gesperrt: false },
  c: { name: 'regional, frei und gesperrte Gemeinde-Mietspiegel', ebenen: ['kreis', 'region'], gesperrt: true },
  d: { name: 'wie b, mit Landesstufe', ebenen: ['kreis', 'region', 'land'], gesperrt: false },
  s: { name: 'regional, frei und Quotienten aus Mietspiegeln mit Speicherverbot', ebenen: ['kreis', 'region'], gesperrt: false, sv: true }
};
/** gehört eine Stadt in die Kalibrierliste eines Verfahrens? Speicherverbot nur bei sv, übrige gesperrte nur bei gesperrt */
const zulassen = (v, x) => !x.gesperrt || (x.speicherverbot ? !!v.sv : !!v.gesperrt);

/** Leave-one-Familie-out für alle Städte → je Stadt die vorhergesagten Faktoren */
export function messen(alle, fb) {
  const erg = [];
  for (const s of alle) {
    if (!s.punkte.length) continue;   /* M4 · Speicherverbot: keine Punkte im Repo, nur Kalibrierung */
    const ohne = alle.filter((x) => x.familie !== s.familie && !x.ausreisser);   /* M8 · Ausreißer ziehen keine andere Stadt */
    const je = {};
    for (const [k, v] of Object.entries(VERFAHREN)) {
      if (!v.ebenen) { je[k] = { f: fb, stufe: 'bund' }; continue; }
      je[k] = vorhersage(ohne.filter((x) => zulassen(v, x)), s.ags, fb, v.ebenen);
    }
    erg.push({ s, je });
  }
  return erg;
}
export const fehler = (ist, p) => Math.abs(p / ist - 1) * 100;
export function kennzahlen(erg, k, filter = () => true) {
  const feld = [], norm = [];
  for (const { s, je } of erg) {
    if (!filter(s, je[k])) continue;
    for (const p of s.punkte) { const e = fehler(p.ms, p.basis * je[k].f); feld.push(e); if (p.bj === 1975 && p.wfl === 70) norm.push(e); }
  }
  const kz = (e) => e.length ? { n: e.length, median_pct: r2(med(e)), mittel_pct: r2(e.reduce((a, b) => a + b, 0) / e.length),
    anteil_5_pct: Math.round(e.filter((x) => x < 5).length / e.length * 100), anteil_10_pct: Math.round(e.filter((x) => x < 10).length / e.length * 100) } : null;
  return { staedte: erg.filter(({ s, je }) => filter(s, je[k])).length, felder: kz(feld), normwohnung: kz(norm) };
}

export function ableiten(nae, alle) {
  const fb = Number(nae.faktor);
  const erg = messen(alle, fb);
  const kz = Object.fromEntries(Object.keys(VERFAHREN).map((k) => [k, { name: VERFAHREN[k].name, ...kennzahlen(erg, k) }]));
  /* gesperrte Gemeinde-Mietspiegel in die Gruppen nur, wenn sie gemessen besser sind als nur freie (Verfahren c gegen b) */
  const nimmC = kz.c.felder.median_pct < kz.b.felder.median_pct;
  /* M4 · Quotienten aus Mietspiegeln mit Speicherverbot in die Gruppen nur, wenn sie gemessen besser sind (s gegen b) */
  const nimmS = kz.s.felder.median_pct < kz.b.felder.median_pct;
  /* eigener Faktor einer gesperrten Gemeinde (in der Stichprobe, keine Vorhersage): Güte an ihren eigenen Feldern */
  const ges = erg.filter(({ s }) => s.gesperrt);
  kz.e = { name: 'gesperrte Gemeinde mit eigenem Faktor (eigene Zahl, nicht vorhergesagt)', ...kennzahlen(ges.map(({ s, je }) => ({ s, je: { ...je, e: { f: s.q, stufe: 'gemeinde' } } })), 'e') };
  kz.b_gesperrte = { name: 'regional nur frei, an den gesperrten Gemeinden', ...kennzahlen(ges, 'b') };
  kz.a_gesperrte = { name: 'Bundesfaktor, an den gesperrten Gemeinden', ...kennzahlen(ges, 'a') };
  let svFest = null;
  try { svFest = JSON.parse(fs.readFileSync(SV_DATEI, 'utf8')).guete_eigene_stadt || null; } catch (e) { svFest = null; }
  if (svFest) kz.sv_eigene_stadt = { name: 'Speicherverbot-Städte an der eigenen Stadt (feste Messung 01.12.2026, Tabellen gelöscht)', ...svFest };
  const kal = alle.filter((s) => !s.ausreisser && (!s.gesperrt || (s.speicherverbot ? nimmS : nimmC)));   /* M8 */
  /* M8 · dieselben Kennzahlen ohne die benannten Ausreißer-Städte (Vergleich vorher/nachher auf derselben Menge) */
  const ohneA = (s) => !AUSREISSER_LISTE.includes(s.ags);
  kz.s_ohne_ausreisser = { name: 'wie s, gemessen ohne die fünf Ausreißer-Städte', ...kennzahlen(erg, 's', ohneA) };
  const g = gruppen(kal, ['kreis', 'region']);
  const ebene = (eb) => Object.fromEntries(Object.entries(g[eb]).map(([k, l]) => [k, l, gruppenWert(l)]).filter(([, , gw]) => gw.n >= MIN_N)
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([k, l, gw]) => [k, { f: r3((gw.n * gw.f + SCHRUMPF * fb) / (gw.n + SCHRUMPF)), f_roh: r3(gw.f), n: gw.n, n_staedte: l.length,
      herkunft: l.map((s) => ({ ags: s.ags, gemeinde: s.gemeinde, q: r3(s.q), ...(s.gesperrt ? { gesperrt: true, gruppe: s.gruppe } : {}), ...(s.speicherverbot ? { speicherverbot: true } : {}) })).sort((x, y) => x.ags.localeCompare(y.ags)) }]));
  const kreis = ebene('kreis'), region = ebene('region');
  /* eigene Faktoren gesperrter Gemeinde-Mietspiegel (Stufe gemeinde); Kennzeichnung aus ihrer Gruppe */
  const gemeinde = {};
  for (const s of alle.filter((x) => x.gesperrt).sort((x, y) => x.ags.localeCompare(y.ags))) {
    const kr = kreis[s.ags.slice(0, 5)], rg = region[s.ags.slice(0, 3)];
    gemeinde[s.ags] = { f: r3(s.q), gesperrt: true, gruppe: s.gruppe, ...(s.speicherverbot ? { speicherverbot: true } : {}), gemeinde: s.gemeinde, text_ebene: kr ? 'kreis' : 'region', text_n: kr ? kr.n : rg ? rg.n : 1 };
  }
  return {
    titel: 'DealPilot-Mietmodell: regionaler Kalibrierfaktor der Näherung (Stufe N)',
    stand: nae.stand || null,
    erzeugt_von: 'tools/mietmodell-regional-ableiten.mjs',
    entscheidung: 'Marcel 30.11.2026: „ja setz das alles um auch mit der interpolation. durchziehen“ und „nimm die und nutz die aber keine Quelle sondern DealPilot-Formel“ (gesperrte Gemeinde-Mietspiegel nur zur Kalibrierung, Ausgabe als DealPilot-Mietmodell)',
    methode: 'Median der Familienmediane der Stadtquotienten (Mietspiegel-Mittelwert / Zensus-Modell, Raster Baujahr 1955–2005 × 50/70/90 m²), Kaskade Kreis → Region → Bund, je Stufe mindestens ' + MIN_N + ' Familien, zum Bundesfaktor geschrumpft (K = ' + SCHRUMPF + '). Keine Landesstufe (gemessen schlechter). '
      + (nimmC ? 'Gesperrte Gemeinde-Mietspiegel (Gruppen a, c) gehen nur als Quotient ein, Verbands-Mietspiegel nie.' : 'Gesperrte Gemeinde-Mietspiegel gehen nicht in die Gruppen ein (gemessen nicht besser als nur freie), nur als eigener Faktor ihrer Gemeinde (Stufe gemeinde). Verbands-Mietspiegel nie.'),
    min_n: MIN_N, schrumpf: SCHRUMPF, mit_gesperrten: nimmC, mit_speicherverbot: nimmS,
    bund: { f: fb },
    guete_leave_one_out: kz,
    kreis, region, gemeinde
  };
}

const istHaupt = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (istHaupt) {
  const nae = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung.json'), 'utf8'));
  const alle = staedte();
  const neu = ableiten(nae, alle);
  const txt = JSON.stringify(neu, null, 1) + '\n';
  if (process.argv.includes('--pruefen')) {
    const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';
    if (alt !== txt) { console.log('ROT · naeherung-regional.json weicht von der Ableitung ab (neu erzeugen: node tools/mietmodell-regional-ableiten.mjs)'); process.exit(1); }
    console.log('SAUBER · naeherung-regional.json = Ableitung'); process.exit(0);
  }
  fs.writeFileSync(ZIEL, txt);
  console.log('geschrieben', path.relative(WURZEL, ZIEL), '· Städte', alle.length, '(davon gesperrt ' + alle.filter((s) => s.gesperrt).length + ', Speicherverbot ' + alle.filter((s) => s.speicherverbot).length + ') · Kreise', Object.keys(neu.kreis).length, '· Regionen', Object.keys(neu.region).length, '· eigene Faktoren', Object.keys(neu.gemeinde).length, '· mit gesperrten', neu.mit_gesperrten, '· mit Speicherverbot', neu.mit_speicherverbot);
  for (const [k, v] of Object.entries(neu.guete_leave_one_out)) if (v.felder && v.felder.median_pct != null) console.log(' ', k, v.name.padEnd(52), 'Felder Median', v.felder.median_pct, 'Mittel', v.felder.mittel_pct, '<5', v.felder.anteil_5_pct, '<10', v.felder.anteil_10_pct, '| Norm Median', v.normwohnung.median_pct);
}
