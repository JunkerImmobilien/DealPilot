#!/usr/bin/env node
/* tools/mietmodell-pruefen.mjs · M3 (30.11.2026) — DealPilot-Mietmodell, regionale Kalibrierung der Näherung
   Prüft an den echten Dateien und Funktionen:
   A  naeherung-regional.json = Ableitung (tools/mietmodell-regional-ableiten.mjs)
   B  Leave-one-Familie-out: Median-Fehler regional < bundesweit
   C  jede Stufe mit mindestens min_n Familien, keine Landesstufe, Faktor zwischen 0,8 und 1,5
   D  kein gesperrter Mietspiegel in der Kalibrierung (auch als Gegenprobe: eine Stadt gesperrt → fällt heraus)
   E  naeherungFuer: Kreis Herford → Stufe kreis mit Kennzeichnung, Biberbach (Bayern, keine Gruppe) → bund, ohne p.regional unverändert
   F  Kennzeichnung bis zur Oberfläche: Haus-Check (vglAus kalibrierung_text), Wertkern-Etikett, Landing-Texte
   RC 0 = sauber. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MS = path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel');
const R = await import(pathToFileURL(path.join(WURZEL, 'tools/mietmodell-regional-ableiten.mjs')).href);
const N = await import(pathToFileURL(path.join(MS, 'naeherung.js')).href);
const require = createRequire(import.meta.url);
const { vglAus } = require(path.join(WURZEL, 'backend/src/services/hausCheckMiete.js'));

let rot = 0;
const wahr = (name, ok, info) => { console.log((ok ? 'ok   ' : 'ROT  ') + name + (ok || !info ? '' : ' · ' + info)); if (!ok) rot++; };

const nae = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung.json'), 'utf8'));
const reg = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-regional.json'), 'utf8'));
const neu = R.ableiten(nae, path.join(MS, 'werte'));

/* A */
wahr('A Datei = Ableitung', JSON.stringify(neu) === JSON.stringify(reg));
/* B */
const g = reg.guete_leave_one_out || {};
wahr('B Leave-one-Familie-out regional < bund (Median)', g.regional && g.bund && g.regional.median_pct < g.bund.median_pct,
  JSON.stringify({ regional: g.regional, bund: g.bund }));
/* C */
const stufen = ['kreis', 'region'].flatMap((eb) => Object.entries(reg[eb] || {}).map(([k, z]) => ({ eb, k, z })));
wahr('C mindestens ' + reg.min_n + ' Familien je Stufe', stufen.length > 0 && stufen.every((s) => s.z.n >= reg.min_n), stufen.filter((s) => s.z.n < reg.min_n).map((s) => s.k).join(','));
wahr('C keine Landesstufe (gemessen schlechter)', !reg.land);
wahr('C Faktoren plausibel 0,8 bis 1,5', stufen.every((s) => s.z.f > 0.8 && s.z.f < 1.5));
/* D */
const frei = R.freieKalibrierung(nae, path.join(MS, 'werte'));
const gesperrt = new Set(fs.readdirSync(path.join(MS, 'werte')).filter((f) => JSON.stringify(JSON.parse(fs.readFileSync(path.join(MS, 'werte', f), 'utf8')).freigabe || '').includes('gesperrt')).map((f) => f.slice(0, 8)));
wahr('D keine gesperrte Stadt in der Kalibrierung', frei.every((s) => !gesperrt.has(s.ags)), frei.filter((s) => gesperrt.has(s.ags)).map((s) => s.ags).join(','));
{ /* Gegenprobe: eine freie Stadt im Kreis Herford in einer Kopie sperren → sie muss herausfallen */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm3w-'));
  for (const f of fs.readdirSync(path.join(MS, 'werte'))) fs.copyFileSync(path.join(MS, 'werte', f), path.join(tmp, f));
  const ziel = frei.find((s) => s.ags.startsWith('05758'));
  const w = JSON.parse(fs.readFileSync(path.join(tmp, ziel.ags + '.json'), 'utf8')); w.freigabe = 'gesperrt';
  fs.writeFileSync(path.join(tmp, ziel.ags + '.json'), JSON.stringify(w));
  const neu2 = R.freieKalibrierung(nae, tmp);
  wahr('D Gegenprobe: gesperrte Stadt fällt heraus (' + ziel.gemeinde + ')', !neu2.some((s) => s.ags === ziel.ags));
  fs.rmSync(tmp, { recursive: true, force: true });
}
/* E */
const p = N.naeherungParameter();
wahr('E naeherungParameter lädt die regionale Kalibrierung', !!(p && p.regional && p.regional.kreis));
const zz = JSON.parse(fs.readFileSync(path.join(MS, 'naeherung-zensus.json'), 'utf8')).gemeinden;
const zeilen = (zz['05758012'] || Object.values(zz)[0]).zeilen.map((r) => ({ dimension: r.d, auspraegung: r.a, text: r.t, wert: r.w }));   /* echte Zensuszeilen (Herford); die Kalibrierung hängt nur an der AGS */
const her = N.naeherungFuer(p, zeilen, { ags: '05758012', baujahr: 1975, wfl: 70 });
wahr('E Kreis Herford: Stufe kreis, Text gekennzeichnet', her.kalibrierung && her.kalibrierung.stufe === 'kreis' && /abgeglichen an \d+ Mietspiegeln aus dem Kreis/.test(her.text || '') && /DealPilot-Mietmodell/.test(her.text_detail || ''), JSON.stringify(her.kalibrierung) + ' ' + her.text);
const ohne = N.naeherungFuer({ ...p, regional: null }, zeilen, { ags: '05758012', baujahr: 1975, wfl: 70 });
wahr('E Kreis Herford: Faktor regional statt bund', her.faktor === reg.kreis['05758'].f && ohne.faktor === nae.faktor, her.faktor + ' / ' + ohne.faktor);
const bib = N.naeherungFuer(p, zeilen, { ags: '09772121', baujahr: 1966, wfl: 100 });
wahr('E Biberbach (keine Gruppe): bundesweit, Text unverändert', bib.kalibrierung && bib.kalibrierung.stufe === 'bund' && bib.text === 'DealPilot-Näherung' && bib.faktor === nae.faktor);
/* F */
const vg = vglAus({ naeherung: her }, 1975, 70, null, false);
wahr('F Haus-Check vglAus trägt kalibrierung_text', vg && /abgeglichen an/.test(vg.kalibrierung_text || ''));
const vgB = vglAus({ naeherung: bib }, 1966, 100, null, false);
wahr('F Haus-Check vglAus: bundesweit ohne kalibrierung_text', vgB && vgB.kalibrierung_text === null);
const src = (f) => fs.readFileSync(path.join(WURZEL, f), 'utf8');
wahr('F Wertkern-Etikett nennt die Kalibrierung', /n\.kalibrierung\.text/.test(src('marktbericht/backend/src/lib/mietanker.js')));
wahr('F Landing Deal-Check zeigt kalibrierung_text', /vg\.kalibrierung_text/.test(src('frontend/landing/dp2-dealcheck.js')));
wahr('F Haus-Check-Kern übernimmt kalibrierung_text', /vergleichsmiete\.kalibrierung_text/.test(src('frontend/js/eigennutzer-kern.js')));

console.log(rot ? '\nROT · ' + rot + ' Befund(e)' : '\nSAUBER · DealPilot-Mietmodell regional');
process.exit(rot ? 1 : 0);
