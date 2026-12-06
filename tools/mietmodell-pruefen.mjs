#!/usr/bin/env node
/* tools/mietmodell-pruefen.mjs · M3 (30.11.2026) — DealPilot-Mietmodell, regionale Kalibrierung der Näherung
   Prüft an den echten Dateien und Funktionen:
   A  naeherung-regional.json = Ableitung (tools/mietmodell-regional-ableiten.mjs)
   B  Leave-one-Familie-out: regional (b) genauer als der Bundesfaktor (a), Landesstufe (d) nicht besser als b
   C  jede Stufe mit mindestens min_n Familien, keine Landesstufe, Faktoren plausibel
   D  Verbands-Mietspiegel (Gruppe b) nie in der Kalibrierung, gesperrte nur Gemeinde-Gruppen a und c,
      gesperrte in den Gruppen nur, wenn mit_gesperrten
   E  naeherungFuer: Kreis Herford → Stufe kreis, Bad Bocklet → bund, gesperrte Gemeinde → eigener Faktor,
      ohne p.regional unverändert
   G  nach außen weder Stadt- noch Herausgebername eines gesperrten Mietspiegels, kein Tabellenwert:
      Ausgabe = Zensus-Modell × Faktor (Gegenprobe gegen die Zellen der gesperrten Datei)
   H  M4 · naeherung-speicherverbot.json: nur erlaubte Felder (Quotient, n, Link, Stand, Gruppe, Vermerk), keine
      Tabellenwerte (Gegenprobe: ein Feld mittel bzw. tabelle wird rot), nur Gemeinde-Gruppen a und c, eigener
      Faktor = Quotient, nach außen kein Stadt- oder Herausgebername
   F  Kennzeichnung bis zur Oberfläche: Haus-Check (vglAus kalibrierung_text), Wertkern-Etikett, Landing-Texte
   K  M7 · Kalibrier-Raster gesperrter Gemeinde-Mietspiegel (nur lokal in Dateien/Mietspiegel-Kalibrierung/raster, nie in git,
      nur Kalibrierung, nie Ausgabe, kein Laufzeit-Code
      liest sie) und Formkorrektur (naeherung-form.json: nur übernommen, wenn dichtes UND Standardraster besser; Gegenprobe
      neutrale Form = ohne Form; Wirkung wie abgeleitet)
   M  M8 · 01.12.2026 · Ausreißer aus der Kalibrierung (Zirndorf, Leipzig ziehen keine Nachbarn, Cuxhaven/Otterndorf/Bremen
      mit typischer Ausstattung) und Mietspiegelwert der eigenen Stadt bei gesperrten Gemeinde-Mietspiegeln (a, c): Wert =
      Rasterwert, ohne Raster Näherung, nie Gruppe b, nie mehr als ein Wert (Raster-Route, Zuschlagsliste), Wertkern gleich
   RC 0 = sauber. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const R = await import(pathToFileURL(path.join(WURZEL, 'tools/mietmodell-regional-ableiten.mjs')).href);
const N = await import(pathToFileURL(path.join(MS, 'naeherung.js')).href);
const W = await import(pathToFileURL(path.join(MS, 'werte.js')).href);
const require = createRequire(import.meta.url);
const { vglAus } = require(path.join(WURZEL, 'backend/src/services/hausCheckMiete.js'));

let rot = 0;
const wahr = (name, ok, info) => { console.log((ok ? 'ok   ' : 'ROT  ') + name + (ok || !info ? '' : ' · ' + info)); if (!ok) rot++; };

const nae = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung.json'), 'utf8'));
const reg = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-regional.json'), 'utf8'));
const alle = R.staedte();
const neu = R.ableiten(nae, alle);

/* A */
wahr('A Datei = Ableitung', JSON.stringify(neu) === JSON.stringify(reg));
/* B */
const g = reg.guete_leave_one_out || {};
wahr('B regional (b) genauer als Bundesfaktor (a), Feld-Median', g.a && g.b && g.b.felder.median_pct < g.a.felder.median_pct, JSON.stringify({ a: g.a && g.a.felder, b: g.b && g.b.felder }));
wahr('B regional (b) genauer als Bundesfaktor (a), Normwohnung', g.a && g.b && g.b.normwohnung.median_pct < g.a.normwohnung.median_pct);
wahr('B Landesstufe (d) nicht besser als b (deshalb nicht verdrahtet)', g.d && g.d.felder.median_pct >= g.b.felder.median_pct);
/* C */
const stufen = ['kreis', 'region'].flatMap((eb) => Object.entries(reg[eb] || {}).map(([k, z]) => ({ eb, k, z })));
wahr('C mindestens ' + reg.min_n + ' Familien je Stufe', stufen.length > 0 && stufen.every((s) => s.z.n >= reg.min_n), stufen.filter((s) => s.z.n < reg.min_n).map((s) => s.k).join(','));
wahr('C keine Landesstufe', !reg.land);
wahr('C Faktoren plausibel 0,8 bis 1,5', stufen.every((s) => s.z.f > 0.8 && s.z.f < 1.5) && Object.values(reg.gemeinde || {}).every((z) => z.f > 0.7 && z.f < 1.7));
/* D */
const gruppe = R.rechteGruppen();
const werte = Object.fromEntries(fs.readdirSync(path.join(MS, 'werte')).filter((f) => /^\d{8}\.json$/.test(f)).map((f) => { const w = JSON.parse(fs.readFileSync(path.join(MS, 'werte', f), 'utf8')); return [w.ags, w]; }));
const istGesperrt = (a) => !!werte[a] && JSON.stringify(werte[a].freigabe || '').includes('gesperrt');
const herkunft = stufen.flatMap((s) => s.z.herkunft || []);
const verband = (a) => istGesperrt(a) && !/^[ac]$/.test(werte[a].rechte_gruppe || gruppe[R.normName(werte[a].gemeinde)] || '');
wahr('D kein Verbands-Mietspiegel in den Gruppen', herkunft.every((h) => !verband(h.ags)), herkunft.filter((h) => verband(h.ags)).map((h) => h.ags).join(','));
wahr('D kein Verbands-Mietspiegel als eigener Faktor', Object.keys(reg.gemeinde || {}).every((a) => !verband(a)));
wahr('D gesperrte in den Gruppen nur bei mit_gesperrten', reg.mit_gesperrten || herkunft.every((h) => !istGesperrt(h.ags)));
const svG = R.svGemeinden();
wahr('D eigene Faktoren nur für gesperrte Gemeinde-Mietspiegel (a, c), auch mit Speicherverbot', Object.entries(reg.gemeinde || {}).every(([a, z]) => (z.speicherverbot ? (!!svG[a] || fs.existsSync(path.join(R.KAL_ORDNER, a + '.json'))) : istGesperrt(a)) && /^[ac]$/.test(z.gruppe)));
wahr('D Gegenprobe: Verbands-Mietspiegel stehen im Register, fallen aber heraus', Object.keys(werte).some((a) => verband(a)) && !alle.some((s) => verband(s.ags)));
/* E */
const p = N.naeherungParameter();
wahr('E naeherungParameter lädt die regionale Kalibrierung', !!(p && p.regional && p.regional.kreis));
const zz = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus.json'), 'utf8')).gemeinden;
const zgs = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus-gesperrt.json'), 'utf8')).gemeinden;
const zl = (g2) => g2.zeilen.map((r) => ({ dimension: r.d, auspraegung: r.a, text: r.t, wert: r.w }));
const zeilen = zl(zz['05758012']);
const her = N.naeherungFuer(p, zeilen, { ags: '05758012', baujahr: 1975, wfl: 70 });
wahr('E Kreis Herford: Stufe kreis, Text gekennzeichnet', her.kalibrierung && her.kalibrierung.stufe === 'kreis' && /abgeglichen an \d+ Mietspiegeln aus dem Kreis/.test(her.text || '') && /DealPilot-Mietmodell/.test(her.text_detail || ''), JSON.stringify(her.kalibrierung) + ' ' + her.text);
const ohne = N.naeherungFuer({ ...p, regional: null }, zeilen, { ags: '05758012', baujahr: 1975, wfl: 70 });
wahr('E Kreis Herford: Faktor regional statt bund', her.faktor === reg.kreis['05758'].f && ohne.faktor === nae.faktor, her.faktor + ' / ' + ohne.faktor);
/* Runde 5 · 05.12.2026: Biberbach (09772121) liegt seit Sonthofen in einer Region mit 4 Mietspiegeln (Schwaben 097), deshalb Bad Bocklet (Unterfranken, keine Gruppe) */
const bib = N.naeherungFuer(p, zeilen, { ags: '09672112', baujahr: 1966, wfl: 100 });
wahr('E Bad Bocklet (keine Gruppe): bundesweit, Text unverändert', bib.kalibrierung && bib.kalibrierung.stufe === 'bund' && bib.text === 'DealPilot-Näherung' && bib.faktor === nae.faktor);
/* G · gesperrte Gemeinde: eigener Faktor, kein Name, kein Tabellenwert */
const gAgs = Object.keys(reg.gemeinde || {});
let gFehl = [];
for (const a of gAgs) {
  if (!zgs[a]) continue;
  /* M7 · gesperrte Gemeinde aus werte/ oder aus kalibrierung/ (Speicherverbot mit Raster) */
  const wq = werte[a] || (fs.existsSync(path.join(R.KAL_ORDNER, a + '.json')) ? JSON.parse(fs.readFileSync(path.join(R.KAL_ORDNER, a + '.json'), 'utf8')) : null);
  if (!wq) continue;
  const z = zl(zgs[a]), name = wq.gemeinde, ersteller = String((wq.quelle && wq.quelle.dokument) || '');
  for (const [bj, wfl] of [[1965, 50], [1975, 70], [1995, 90]]) {
    const r = N.naeherungFuer(p, z, { ags: a, baujahr: bj, wfl });
    const basis = N.naeherungFuer({ modell: 'klassen_faktor', faktor: 1, form: p.form }, z, { baujahr: bj, wfl }).qm;   /* M7 · Modell samt Formkorrektur */
    const aussen = JSON.stringify({ text: r.text, rechnung: r.rechnung, text_detail: r.text_detail, kalibrierung: r.kalibrierung, hinweise: r.hinweise });
    const zelle = W.mietspiegelWerteFuer(wq, { baujahr: bj, wfl });
    const istModell = Math.abs(r.qm - Math.round(basis * reg.gemeinde[a].f * 100) / 100) <= 0.011;
    const kopie = zelle && zelle.mittel > 0 && Math.abs(r.qm - zelle.mittel) < 0.005 && !istModell;
    /* M7 · ganze Wörter wie in H (Essen steckt sonst in „gemessene“) */
    const nmG = R.normName(name), woerterG = aussen.toLowerCase().split(/[^a-zäöüß0-9-]+/);
    const nameDrin = name && (nmG.includes(' ') ? aussen.toLowerCase().includes(nmG) : woerterG.includes(nmG)) || (ersteller && aussen.includes(ersteller));
    if (!r.kalibrierung || r.kalibrierung.stufe !== 'gemeinde' || nameDrin || kopie || !istModell) gFehl.push(a + '@' + bj + '/' + wfl);
  }
}
wahr('G gesperrte Gemeinden: Stufe gemeinde, Ausgabe = Zensus-Modell × Faktor, kein Name nach außen (' + gAgs.length + ' Gemeinden)', gAgs.length > 0 && gFehl.length === 0, gFehl.slice(0, 5).join(','));
/* H · M4 Speicherverbot */
const svRoh = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-speicherverbot.json'), 'utf8'));
const ERLAUBT = new Set(svRoh.felder_erlaubt || []);
const VERBOTEN = /^(mittel|tabelle|tabellen|werte|zellen|spanne|spannen|unten|oben|basis|basismiete|zeilen|punkte)$/i;
const svSauber = (obj) => Object.values(obj.gemeinden || {}).every((g) => Object.keys(g).every((k) => ERLAUBT.has(k) && !VERBOTEN.test(k))
  && Object.values(g).every((v) => !Array.isArray(v) && (typeof v !== 'object' || v === null)));
wahr('H Speicherverbot-Datei: nur erlaubte Felder, keine Tabellenwerte (' + Object.keys(svRoh.gemeinden || {}).length + ' Gemeinden)', svSauber(svRoh));
const svA = Object.keys(svRoh.gemeinden || {})[0];
const gp1 = JSON.parse(JSON.stringify(svRoh)); if (svA) gp1.gemeinden[svA].mittel = 7.5;
const gp2 = JSON.parse(JSON.stringify(svRoh)); if (svA) gp2.gemeinden[svA].tabelle = [[7.5, 7.1]];
wahr('H Gegenprobe: Feld mittel bzw. tabelle wird erkannt', !!svA && !svSauber(gp1) && !svSauber(gp2));
wahr('H nur Gemeinde-Gruppen a und c, nie Verband', Object.values(svRoh.gemeinden || {}).every((g) => /^[ac]$/.test(g.gruppe) && g.speicherverbot === true));
wahr('H eigener Faktor = Quotient der Datei', Object.entries(svRoh.gemeinden || {}).every(([a, g]) => reg.gemeinde[a] && Math.abs(reg.gemeinde[a].f - g.q) < 0.0005 && reg.gemeinde[a].speicherverbot === true));
let hFehl = [];
for (const [a, g] of Object.entries(svRoh.gemeinden || {})) {
  const r = N.naeherungFuer(p, zeilen, { ags: a, baujahr: 1975, wfl: 70 });
  const aussen = JSON.stringify({ text: r.text, rechnung: r.rechnung, text_detail: r.text_detail, kalibrierung: r.kalibrierung, hinweise: r.hinweise }).toLowerCase();
  const nm = R.normName(g.gemeinde);
  const woerter = aussen.split(/[^a-zäöüß0-9-]+/);
  const nameDrin = nm.includes(' ') ? aussen.includes(nm) : woerter.includes(nm);
  if (!r.kalibrierung || r.kalibrierung.stufe !== 'gemeinde' || nameDrin || aussen.includes('speicherverbot')) hFehl.push(a);
}
wahr('H Speicherverbot-Gemeinden: Stufe gemeinde, kein Name nach außen', hFehl.length === 0, hFehl.slice(0, 5).join(','));
/* F */
const vg = vglAus({ naeherung: her }, 1975, 70, null, false);
wahr('F Haus-Check vglAus trägt kalibrierung_text', vg && /abgeglichen an/.test(vg.kalibrierung_text || ''));
const vgB = vglAus({ naeherung: bib }, 1966, 100, null, false);
wahr('F Haus-Check vglAus: bundesweit ohne kalibrierung_text', vgB && vgB.kalibrierung_text === null);
const src = (f) => fs.readFileSync(path.join(WURZEL, f), 'utf8');
wahr('F Wertkern-Etikett nennt die Kalibrierung', /n\.kalibrierung\.text/.test(src('marktbericht/backend/src/lib/mietanker.js')));
wahr('F Landing Deal-Check zeigt kalibrierung_text', /vg\.kalibrierung_text/.test(src('frontend/landing/dp2-dealcheck.js')));
wahr('F Haus-Check-Kern übernimmt kalibrierung_text', /vergleichsmiete\.kalibrierung_text/.test(src('frontend/js/eigennutzer-kern.js')));
wahr('F keine Städteliste im Kern-Ergebnis', !/staedte\s*:\s*rg\./.test(src('marktbericht/backend/src/lib/mietspiegel/naeherung.js')));

/* ── K · M7 01.12.2026 · Kalibrier-Raster (Marcel: „mach das wir dürfen auch speichern“) und Formkorrektur ── */
{
  const KD = R.KAL_ORDNER;   /* nur lokal, nie im Remote */
  const kal = fs.existsSync(KD) ? fs.readdirSync(KD).filter((f) => /^\d{8}\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(KD, f), 'utf8'))) : [];
  wahr('K Kalibrier-Raster vorhanden (' + kal.length + ', nur lokal unter Dateien/Mietspiegel-Kalibrierung, sonst laufen A und K nur dort)', kal.length > 0);
  const getrackt = (() => { try { return require('node:child_process').execFileSync('git', ['ls-files', '--', 'Dateien/Mietspiegel-Kalibrierung', 'marktbericht/backend/src/lib/mietspiegel/kalibrierung', 'marktbericht/backend/daten-lokal'], { cwd: WURZEL, encoding: 'utf8' }).trim(); } catch (e) { return 'git-fehler'; } })();
  wahr('K kein Raster in git (nie in ein Remote, Speicherverbot der Herausgeber)', getrackt === '' && /Dateien\/Mietspiegel-Kalibrierung\//.test(fs.readFileSync(path.join(WURZEL, '.gitignore'), 'utf8'))
    && /marktbericht\/backend\/daten-lokal\//.test(fs.readFileSync(path.join(WURZEL, '.gitignore'), 'utf8')), getrackt);
  /* M8 · 01.12.2026: Kalibrierung UND der eine Wert der eigenen Stadt (hier stand „nur Kalibrierung, nie Ausgabe“) */
  wahr('K jedes Raster trägt den Vermerk „Kalibrierung und Einzelwert, nie eine Tabelle“', kal.every((w) => /EINZELWERT der eigenen Stadt/.test(w.nutzung || '') && /nie eine Tabelle/.test(w.nutzung || '')));
  wahr('K nur Gemeinde-Gruppen a und c, nie Verband', kal.every((w) => /^[ac]$/.test(w.gruppe || '')));
  wahr('K kein Raster zugleich in werte/ (sonst läge es in der Route)', kal.every((w) => !fs.existsSync(path.join(MS, 'werte', w.ags + '.json'))));
  const quellen = ['routes', 'services', 'lib'].flatMap((d) => { const out = []; const lauf = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name); if (e.isDirectory()) lauf(q); else if (/\.(m?js)$/.test(e.name)) out.push(q); } }; lauf(path.join(WURZEL, 'marktbericht/backend/src', d)); return out; });
  const leser = quellen.filter((q) => /['"`/]kalibrierung['"`/]/.test(fs.readFileSync(q, 'utf8')));
  wahr('K kein Laufzeit-Code liest kalibrierung/ (nur tools/)', leser.length === 0, leser.map((q) => path.relative(WURZEL, q)).join(','));
  const kalQ = alle.filter((s) => s.raster);
  wahr('K Raster gehen mit Rasterpunkten in die Kalibrierung ein', kalQ.length === kal.length && kalQ.every((s) => s.punkte.length >= 6), kalQ.length + '/' + kal.length);
  /* Formkorrektur */
  const fd = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-form.json'), 'utf8'));
  const fm = fd.form;
  const gl = fd.guete_leave_one_out || {};
  const gew = fm && (gl.varianten || []).find((v) => v.beta === fm.beta && v.mitKlasse === (Object.keys(fm.klassen || {}).length > 0));
  wahr('K Formkorrektur nur, wenn dichtes UND Standardraster besser (Leave-one-Familie-out)', !fm || (gew && gew.dicht.median_pct < gl.heute.dicht.median_pct && gew.standard.median_pct < gl.heute.standard.median_pct), JSON.stringify({ heute: gl.heute && gl.heute.dicht, gew: gew && gew.dicht }));
  wahr('K Formparameter plausibel (beta 0,4–1, k 0,8–1,25, Klassen 0,8–1,25)', !fm || (fm.beta >= 0.4 && fm.beta <= 1 && fm.k > 0.8 && fm.k < 1.25 && Object.values(fm.klassen).every((v) => v > 0.8 && v < 1.25)));
  wahr('K Formdatei ohne Stadt- oder Herausgebernamen', !kal.some((w) => JSON.stringify(fd).toLowerCase().includes(R.normName(w.gemeinde))) && !/"ags"|gemeinde"/.test(JSON.stringify(fd.form || {})));
  const zl = [{ dimension: 'gesamt', auspraegung: 'INSGESAMT', wert: 7 }, { dimension: 'baujahr', auspraegung: 'BAU1970B1979', wert: 6.6 }, { dimension: 'flaeche', auspraegung: 'WFL060B079', wert: 6.8 }];
  const pOhne = { modell: 'klassen_faktor', faktor: 1.1 };
  const r0 = N.naeherungFuer(pOhne, zl, { baujahr: 1975, wfl: 70 });
  const rNeutral = N.naeherungFuer({ ...pOhne, form: { beta: 1, k: 1, klassen: {} } }, zl, { baujahr: 1975, wfl: 70 });
  wahr('K Gegenprobe: neutrale Form (beta 1, k 1, keine Klasse) rechnet wie ohne Form', r0.qm === rNeutral.qm, r0.qm + ' / ' + rNeutral.qm);
  const rK = N.naeherungFuer({ ...pOhne, form: { beta: 0.6, k: 1, klassen: { 'BAU1970B1979|WFL060B079': 1.05 } } }, zl, { baujahr: 1975, wfl: 70 });
  const soll = Math.round(6.6 * 6.8 / 7 * Math.pow(6.8 / 7, -0.4) * 1.05 * 1.1 * 100) / 100;
  wahr('K Formkorrektur wirkt wie abgeleitet (Exponent und Klassenfaktor)', rK.qm === soll && rK.form && /Formkorrektur/.test(rK.rechnung), rK.qm + ' / ' + soll);
  const pStd = N.naeherungParameter();
  wahr('K naeherungParameter lädt die Formkorrektur', JSON.stringify(pStd.form) === JSON.stringify(fm));
}

/* ── MT1/MT2 · 01.12.2026 (Marcel zur Mietaufstellung der fünf Orte) ── */
{
  const zl = [{ dimension: 'gesamt', auspraegung: 'INSGESAMT', wert: 6 },
    { dimension: 'baujahr', auspraegung: 'BAU1970B1979', wert: 5.5 }, { dimension: 'baujahr', auspraegung: 'BAU2000B2009', wert: 6.66 },
    { dimension: 'baujahr', auspraegung: 'BAU2010B2015', wert: 6.4 }, { dimension: 'baujahr', auspraegung: 'BAU1919B1949', wert: 7 }];
  const b15 = N.zensusBlock(zl, 2012, null).baujahr, b72 = N.zensusBlock(zl, 1972, null).baujahr;
  wahr('MT1 jüngere Klasse ab 1980 nie unter älterer (2010-2015 6,40 → 6,66)', b15 && b15.wert === 6.66 && b15.angehoben && b15.angehoben.eigen === 6.4, JSON.stringify(b15));
  wahr('MT1 vor 1980 bleibt der Zensus (1970-1979 nicht auf 1919-1949 angehoben)', b72 && b72.wert === 5.5 && !b72.angehoben, JSON.stringify(b72));
}
{
  const pm = { modell: 'gesamt_faktor', faktor: 1, modernisierung: { stufen: [
    { ab_punkte: 18, pct: 14, name: 'umfassend', register: [{ kreis: '05758', pct: 17 }] }, { ab_punkte: 6, pct: 5.5, name: 'mittel', register: [] }] } };
  const zl = [{ dimension: 'gesamt', auspraegung: 'INSGESAMT', wert: 6 }];
  const k8 = N.naeherungFuer(pm, zl, { ags: '05758020', mod_punkte: 8 }), k19 = N.naeherungFuer(pm, zl, { ags: '05758020', mod_punkte: 19 });
  const b8 = N.naeherungFuer(pm, zl, { ags: '03241001', mod_punkte: 8 });
  wahr('MT2 Näherung im Kreis mit Register: 8 Punkte ohne Zuschlag (die Mietspiegel der Region kennen keinen)', k8.qm === 6, String(k8.qm));
  wahr('MT2 Näherung im Kreis: 19 Punkte mit dem Satz des Kreises (17 %)', k19.qm === 7.02 && k19.modernisierung && k19.modernisierung.kreis === '05758', String(k19.qm));
  wahr('MT2 Gegenprobe: Kreis ohne Register behält die bundesweiten Stufen (8 Punkte +5,5 %)', b8.qm === 6.33, String(b8.qm));
}
{
  const wh = JSON.parse(fs.readFileSync(path.join(MS, 'werte/05758012.json'), 'utf8'));
  const r14 = W.mietspiegelWerteFuer(wh, { baujahr: 1970, wfl: 70, mod_punkte: 14, merkmale: {} });
  const r19 = W.mietspiegelWerteFuer(wh, { baujahr: 1970, wfl: 70, mod_punkte: 19, merkmale: {} });
  const rAb = W.mietspiegelWerteFuer(wh, { baujahr: 1970, wfl: 70, mod_punkte: 19, merkmale: { energetische_vollmodernisierung: false } });
  wahr('MT2 Mietspiegel Herford 1970/70 m²: ab 18 Punkten Zuschlag Vollmodernisierung (+1,10 €/m²)', r19.mod_aus_punkten && Math.abs(r19.mittel - r14.mittel - 1.1) < 0.011, r14.mittel + ' / ' + r19.mittel);
  wahr('MT2 Gegenprobe: abgewähltes Merkmal bleibt abgewählt', rAb.mittel === r14.mittel && !rAb.mod_aus_punkten, String(rAb.mittel));
}

/* ── M · M8 01.12.2026 (Marcel: „1. und 2. ja und können wir noch genauer werden?“) ── */
{
  const M8 = await import(pathToFileURL(path.join(WURZEL, 'marktbericht/backend/src/lib/mietanker.js')).href);
  const V = await import(pathToFileURL(path.join(MS, 'verzeichnis.js')).href);
  const KD = R.KAL_ORDNER;
  /* Ausreißer */
  const aus = ['09573134', '14713000'];
  const inGruppe = (a) => ['kreis', 'region'].some((eb) => Object.values(reg[eb] || {}).some((z) => (z.herkunft || []).some((h) => h.ags === a)));
  wahr('M Ausreißer Zirndorf und Leipzig in keiner Kreis- oder Regionsgruppe', aus.every((a) => !inGruppe(a)), aus.filter(inGruppe).join(','));
  wahr('M Ausreißer in der Ableitung markiert (kalibrierung_region false)', aus.every((a) => alle.some((s) => s.ags === a && s.ausreisser)));
  wahr('M Leipzig behält den eigenen Faktor (gesperrter Gemeinde-Mietspiegel)', !!(reg.gemeinde && reg.gemeinde['14713000'] && reg.gemeinde['14713000'].f > 0));
  const cux = werte['03352011'];
  wahr('M Cuxhaven als Kalibrierpunkt mit typischer Ausstattung (Zentralheizung, Warmwasser)', !!(cux && cux.kalibrierung_merkmale && cux.kalibrierung_merkmale.zentralheizung)
    && R.mittelwert(cux, 1975, 70) > W.mietspiegelWerteFuer(cux, { baujahr: 1975, wfl: 70 }).mittel);
  /* ms-ernte-1206 · Marcel 06.12.2026 („alles ja“): Magdeburg (Raster, Zuschlagsbasis) als Kalibrierpunkt mit typischer
     Ausstattung (Balkon, Kellerraum). Die Merkmale stehen im lokalen Raster (es ist Magdeburgs Wertedatei), q in
     naeherung-speicherverbot.json muss aus dem Raster MIT diesen Merkmalen gerechnet sein. Ohne Raster (Server, fremder Rechner) entfällt der Punkt. */
  const fmag = path.join(KD, '15003000.json');
  if (fs.existsSync(fmag)) {
    const mag = JSON.parse(fs.readFileSync(fmag, 'utf8'));
    const smag = alle.find((s) => s.ags === '15003000');
    wahr('M Magdeburg als Kalibrierpunkt mit typischer Ausstattung (Balkon, Kellerraum)', !!(mag.kalibrierung_merkmale && mag.kalibrierung_merkmale.balkon && mag.kalibrierung_merkmale.kellerraum)
      && R.mittelwert(mag, 1975, 70) > W.mietspiegelWerteFuer(mag, { baujahr: 1975, wfl: 70 }).mittel);
    wahr('M Magdeburg: q in naeherung-speicherverbot.json = Raster mit Merkmalen', !!(smag && svG['15003000'] && Math.abs(svG['15003000'].q - Math.round(smag.q * 1000) / 1000) < 0.0005),
      (svG['15003000'] && svG['15003000'].q) + ' / ' + (smag && smag.q));
  }
  /* Einzelwert gesperrter Gemeinde-Mietspiegel */
  const flen = path.join(KD, '01001000.json');
  if (fs.existsSync(flen)) {
    const roh = JSON.parse(fs.readFileSync(flen, 'utf8'));
    const soll = W.mietspiegelWerteFuer(roh, { baujahr: 1975, wfl: 70 }).mittel;
    const s1 = W.mietspiegelMitWerten(V.mietspiegelFuer('01001000'), { baujahr: '1975', wfl: '70', nur_frei: '1' }, undefined, { gesperrtOrdner: KD });
    wahr('M Flensburg (Speicherverbot, a) 1975/70: Ausgabe = Rasterwert', s1.werte_verfuegbar && s1.werte && s1.werte.mittel === soll && soll > 0, (s1.werte && s1.werte.mittel) + ' / ' + soll);
    wahr('M Kennzeichnung wie ein freier Mietspiegel (Dokument, Stand), App-Hinweis „nicht speichern“ entfällt', s1.werte && /Mietspiegel/.test(s1.werte.dokument || '') && !!s1.werte.stand && s1.werte_nutzung === 'einzelwert' && s1.werte_einzelwert === true);
    wahr('M kein Arbeitsvermerk der Ernte in der Antwort', s1.werte && s1.werte.hinweis_quelle == null && !/KALIBRIERUNG/.test(JSON.stringify(s1)));
    const s2 = W.mietspiegelMitWerten(V.mietspiegelFuer('01001000'), { baujahr: '1975', wfl: '70' }, undefined, { gesperrtOrdner: path.join(WURZEL, 'gibt-es-nicht') });
    wahr('M ohne Raster-Ordner: keine Werte, die Näherung rechnet (kein Fehler)', !s2.werte_verfuegbar && !s2.werte && !s2.werte_einzelwert);
    const sT = W.mietspiegelMitWerten(V.mietspiegelFuer('01001000'), { baujahr: '1975', wfl: '70' }, undefined, { gesperrtOrdner: KD, tabelle: true });
    wahr('M Raster-Route (tabelle): aus gesperrtem Mietspiegel nie ein Wert', !sT.werte_verfuegbar && !sT.werte);
    /* Gruppe b nie, auch nicht im Raster-Ordner (Gegenprobe mit einer Kopie als Gruppe b) */
    const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'm8-'));
    fs.writeFileSync(path.join(tmp, '01001000.json'), JSON.stringify(Object.assign({}, roh, { gruppe: 'b' })));
    const sB = W.mietspiegelMitWerten(V.mietspiegelFuer('01001000'), { baujahr: '1975', wfl: '70' }, undefined, { gesperrtOrdner: tmp });
    wahr('M Gegenprobe: Raster der Gruppe b wird nie ausgegeben', !sB.werte_verfuegbar && !sB.werte);
    fs.rmSync(tmp, { recursive: true, force: true });
    wahr('M Wertkern nimmt den Einzelwert (kontextWerte, nurFrei)', M8.kontextWerte(W.gesperrtLaden(KD).jeAgs.get('01001000'), 'etw', true).werte != null);
  } else wahr('M Raster Flensburg vorhanden (nur lokal)', false);
  const neuss = W.mietspiegelMitWerten(V.mietspiegelFuer('05162024'), { baujahr: '1975', wfl: '70', nur_frei: '1' });
  wahr('M Verbands-Mietspiegel (b, Neuss) auf Prod nie', !neuss.werte && neuss.werte_gesperrt === true);
  wahr('M Wertkern: Verbands-Mietspiegel (b) nie', M8.kontextWerte(werte['05162024'], 'etw', true).werte === null);
  const lz = W.mietspiegelMitWerten(V.mietspiegelFuer('14713000'), { baujahr: '1975', wfl: '70', nur_frei: '1' });
  wahr('M Leipzig (Rechtevorbehalt, a) auf Prod: der eine Wert, Zuschlagsliste ohne Zahlen', lz.werte && lz.werte.mittel > 0 && lz.werte_einzelwert
    && (!lz.auswahl || (lz.auswahl.merkmale || []).every((m) => m.wert == null)));
  const api = fs.readFileSync(path.join(WURZEL, 'marktbericht/backend/src/routes/api.js'), 'utf8');
  wahr('M Raster-Route ruft mietspiegelAntwort mit tabelle: true', /mietspiegelAntwort\([^;]*\{ tabelle: true \}\)/.test(api));
  wahr('M jede gesperrte Wertedatei trägt rechte_gruppe', Object.values(werte).filter((w) => w.freigabe === 'gesperrt').every((w) => /^[abc]$/.test(w.rechte_gruppe || '')));
}

console.log(rot ? '\nROT · ' + rot + ' Befund(e)' : '\nSAUBER · DealPilot-Mietmodell regional');
process.exit(rot ? 1 : 0);
