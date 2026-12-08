#!/usr/bin/env node
/* hinterland-pruefen.mjs · v6670 hinterland-1 (08.12.2026)
 *
 * Prueft den Wertansatz Hinterland (marktbericht/backend/src/lib/hinterland.js + lib/data/hinterland-ansaetze.json):
 *   D  Datenliste: jeder Eintrag mit Ausschuss, Land, Form, Fundstelle, Jahrgang und Link (oder Modul), Prozentsatz
 *      0 < x <= 100, Spanne aufsteigend, AGS 5- oder 8-stellig, keine AGS doppelt mit verschiedenen Ausschuessen.
 *   K  Kern: Herford 20 % (Gutachten Loehner Str.: 150 €/m² → 30 €/m²), Minden-Luebbecke 5 €/m², Punktwert, Tabelle nach
 *      BRW (Havelland, linear, ab 200 € 8 %), Spanne (Mitte, so benannt), Deckel Olpe, Gemeinde vor Kreis (Lippstadt,
 *      Guetersloh), Regel ohne Zahl → Naeherung MIT Hinweis auf den Ausschuss, Teilflaeche → Bodenrichtwert,
 *      ohne BRW kein Wert, Naeherung immer „DealPilot-Naeherung, eigene Angabe genauer“ mit Rechnung und Quellenzahl.
 *   N  Naeherung: Median, Quartile, n >= N_MIN, Leave-one-Ausschuss-out besser als „ohne Ansatz“ und „voller BRW“.
 *   B  BMF-Arbeitshilfe: Flaeche 2 / Wert 2 im Backend (bmfPipelineService.hinterlandFlaeche2) und im Frontend
 *      (hinterland-vorschlag.js bmfFlaeche2) gleich, ueber 8 Faelle; 25 % BRW nach Anleitung Ziffern 13/14.
 *   S  Stellen: der Bericht setzt nur Stufe A still ein (ReportOrchestrator), der Knopf traegt nur per Klick ein.
 *   G  Gegenprobe: je eine Sicherung im Kern entfernt → K/N muessen rot werden.
 * RC=0 sauber.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(WURZEL, 'marktbericht/backend/src/lib');
const KERN = path.join(LIB, 'hinterland.js');
const require = createRequire(import.meta.url);

let rotGesamt = 0;
const zeile = (s) => console.log(s);

async function kernSuite(H, log) {
  let rot = 0, gruen = 0;
  const ok = (was, b, ist) => { if (b) gruen++; else { rot++; log('  ROT ' + was + (ist !== undefined ? ' | ist: ' + ist : '')); } };
  const v = (ags, brw, art) => H.vorschlag({ ags, brw_eur_qm: brw, art });
  let r = v('05758004', 150);
  ok('Herford 20 % × 150 = 30 €/m², Stufe A', r.verfuegbar && r.stufe === 'A' && r.eur_qm === 30, r.eur_qm);
  r = v('05770024', 90);
  ok('Minden-Lübbecke 5 €/m² pauschal', r.stufe === 'A' && r.eur_qm === 5, r.eur_qm);
  r = v('05913000', 300);
  ok('Dortmund 20 % × 300 = 60 €/m² mit Quelle und Fundstelle', r.stufe === 'A' && r.eur_qm === 60 && r.quelle && r.quelle.url && r.quelle.fundstelle, r.eur_qm);
  r = v('12063000', 50);
  ok('Havelland: 50 €/m² linear zwischen 30 (16 %) und 100 (10 %) = 14,29 % → 7,14 €/m²', r.stufe === 'A' && Math.abs(r.eur_qm - 7.14) < 0.01, r.eur_qm);
  r = v('12063000', 250);
  ok('Havelland ab 200 €/m²: 8 % → 20 €/m²', r.eur_qm === 20, r.eur_qm);
  r = v('12063000', 5);
  ok('Havelland unter dem Tabellenanfang: kein Tabellenwert, Näherung mit Hinweis', r.stufe === 'N' && /Havelland/.test(r.hinweis || ''), r.stufe);
  r = v('08231000', 400);
  ok('Pforzheim Spanne 10–40 %: Mitte 25 % → 100 €/m², als Mitte der Spanne benannt', r.stufe === 'S' && r.eur_qm === 100 && /Mitte der Spanne/.test(r.kennzeichnung), r.eur_qm);
  r = v('05966000', 30);
  ok('Olpe 4–12 €/m², höchstens 25 % BRW: bei 30 €/m² gedeckelt auf 7,50', r.eur_qm === 7.5 && /gedeckelt/.test(r.rechnung), r.eur_qm);
  r = v('05754008', 200);
  ok('Stadt Gütersloh (Gemeinde vor Kreis) 30 %', r.pct === 30 && r.eur_qm === 60, r.pct);
  r = v('05754012', 200);
  ok('Kreis Gütersloh 35 %', r.pct === 35, r.pct);
  r = v('05974028', 100);
  ok('Lippstadt (eigener Ausschuss, keine Zahl): NICHT der Soester Wert, Näherung mit Weg', r.stufe === 'N' && /Lippstadt/.test(r.hinweis || ''), r.stufe + ' ' + r.pct);
  r = v('05974040', 100);
  ok('Kreis Soest 30 %', r.stufe === 'A' && r.pct === 30, r.pct);
  r = v('09999000', 100);
  ok('ohne amtlichen Ansatz: Stufe N, gekennzeichnet', r.stufe === 'N' && r.kennzeichnung === 'DealPilot-Näherung, eigene Angabe genauer', r.kennzeichnung);
  ok('Näherung nennt Rechnung, Quellenzahl und Länder', /Median der amtlichen Ansätze von \d+ Gutachterausschüssen/.test(r.rechnung || '') && r.n_quellen >= H.N_MIN, r.rechnung);
  ok('Näherung trägt Herkunft mit Betrag', /^naeherung\|N\|[\d.]+\|\d+\|[\d.]+\|/.test(r.herkunft || ''), r.herkunft);
  r = v('09999000', null);
  ok('ohne Bodenrichtwert kein Wert, Weg zum Ausschuss', !r.verfuegbar && r.grund === 'brw_fehlt' && /Gutachterausschuss/.test(r.hinweis), r.grund);
  r = v('05913000', 300, 'teilflaeche');
  ok('selbständig nutzbare Teilfläche → Bodenrichtwert (§ 41), kein Gartenlandwert', r.stufe === 'BRW' && r.eur_qm === 300, r.eur_qm);
  r = v('05913000', 300, 'verpachtet');
  ok('verpachtet → derselbe Wertansatz wie Garten (Ertrag kommt über die Pacht)', r.stufe === 'A' && r.eur_qm === 60, r.eur_qm);
  const n = H.naeherung();
  ok('Näherung: n ≥ N_MIN', n.verfuegbar && n.n >= H.N_MIN, n.n);
  const wenige = H.punktwerte().slice(0, H.N_MIN - 1);
  ok('Gegenprobe: mit ' + (H.N_MIN - 1) + ' Ausschüssen keine Näherung', H.naeherung(wenige).verfuegbar === false, H.naeherung(wenige).verfuegbar);
  ok('Näherung: Median zwischen den Quartilen', n.p25 <= n.pct && n.pct <= n.p75, [n.p25, n.pct, n.p75].join('/'));
  const kv = H.kreuzvalidierung();
  ok('Leave-one-Ausschuss-out: Fehler kleiner als ohne Ansatz (0 €) und als voller BRW', kv.mae_pp < kv.mae_ohne_ansatz_pp && kv.mae_pp < kv.mae_voller_brw_pp, JSON.stringify(kv));
  return { rot, gruen, n, kv };
}

/* ── D · Datenliste ─────────────────────────────────────────────────────── */
const D = JSON.parse(fs.readFileSync(path.join(LIB, 'data/hinterland-ansaetze.json'), 'utf8'));
{
  let rot = 0, gruen = 0;
  const ok = (was, b) => { if (b) gruen++; else { rot++; zeile('  ROT D ' + was); } };
  const formen = ['pct', 'pct_spanne', 'eur', 'eur_spanne', 'tabelle_brw', 'hinweis'];
  const agsAusschuss = new Map();
  for (const e of D.ansaetze) {
    const id = e.ausschuss_id || e.ausschuss;
    ok(id + ': Ausschuss, Land, Form', !!e.ausschuss && /^[A-Z]{2}$/.test(e.land) && formen.includes(e.form));
    ok(id + ': Fundstelle und Jahrgang', !!e.fundstelle && Number(e.jahrgang) >= 2020);
    ok(id + ': Link oder Modul', !!(e.quelle_url || e.modul));
    if (e.form === 'pct') ok(id + ': Prozentsatz 0–100', e.pct > 0 && e.pct <= 100);
    if (/spanne/.test(e.form)) ok(id + ': Spanne aufsteigend', Array.isArray(e.spanne) && e.spanne[0] < e.spanne[1]);
    if (e.naeherung_pct != null) ok(id + ': Näherungswert 0–100', e.naeherung_pct > 0 && e.naeherung_pct <= 100);
    for (const a of e.ags || []) {
      ok(id + ': AGS ' + a + ' 5- oder 8-stellig', /^\d{5}(\d{3})?$/.test(a));
      if (agsAusschuss.has(a)) ok('AGS ' + a + ' doppelt bei verschiedenen Ausschüssen', agsAusschuss.get(a) === id);
      agsAusschuss.set(a, id);
    }
  }
  zeile('D Datenliste: ' + D.ansaetze.length + ' Einträge, ' + gruen + ' grün, ' + rot + ' rot');
  rotGesamt += rot;
}

/* ── K/N · Kern ─────────────────────────────────────────────────────────── */
const H = await import(pathToFileURL(KERN).href);
const ks = await kernSuite(H, zeile);
zeile('K/N Kern: ' + ks.gruen + ' grün, ' + ks.rot + ' rot · Näherung ' + ks.n.pct + ' % (mittlere Hälfte ' + ks.n.p25 + '–' + ks.n.p75
  + ' %, n = ' + ks.n.n + ', ' + ks.n.laender.join(' ') + ') · LOO-Fehler ' + ks.kv.mae_pp + ' Pp (ohne Ansatz ' + ks.kv.mae_ohne_ansatz_pp
  + ', voller BRW ' + ks.kv.mae_voller_brw_pp + ')');
rotGesamt += ks.rot;

/* ── B · BMF-Arbeitshilfe, Backend gegen Frontend ───────────────────────── */
{
  let rot = 0, gruen = 0;
  const ok = (was, b, ist) => { if (b) gruen++; else { rot++; zeile('  ROT B ' + was + (ist !== undefined ? ' | ist: ' + ist : '')); } };
  const BP = require(path.join(WURZEL, 'backend/src/services/bmfPipelineService.js'));
  const quelle = fs.readFileSync(path.join(WURZEL, 'frontend/js/hinterland-vorschlag.js'), 'utf8');
  const faelle = [
    { qm: 828, eur: '5', art: '', rent: '', brw: 90, soll: [828, 5] },
    { qm: 828, eur: '', art: '', rent: '', brw: 90, soll: [828, 22.5] },
    { qm: 400, eur: '', art: 'teilflaeche', rent: '', brw: 120, soll: [400, 120] },
    { qm: 400, eur: '', art: 'verpachtet', rent: 'ja', brw: 120, soll: [400, 30] },
    { qm: 300, eur: '7,5', art: 'garten', rent: '', brw: 200, soll: [300, 7.5] },
    { qm: 0, eur: '5', art: '', rent: '', brw: 90, soll: null },
    { qm: 250, eur: '', art: '', rent: '', brw: 0, soll: null },
    { qm: 250, eur: '', art: '', rent: 'ja', brw: 333, soll: [250, 83.25] },
  ];
  for (const f of faelle) {
    const b = BP.hinterlandFlaeche2({ hinterland_qm: f.qm, hinterland_eur_qm: f.eur, hinterland_art: f.art, hinterland_rentierlich: f.rent }, f.brw);
    const felder = { hinterland_qm: String(f.qm), hinterland_eur_qm: f.eur, hinterland_art: f.art, hinterland_rentierlich: f.rent, brw: String(f.brw), brw_manuell: '' };
    const doc = { getElementById: (id) => (id in felder ? { value: felder[id], addEventListener() {} } : null), readyState: 'complete',
      querySelector: () => null, addEventListener() {} };
    const ctx = { window: {}, document: doc, setInterval: () => 0, localStorage: { getItem: () => '' }, Event: function () {}, console };
    ctx.window.parseDe = (s) => parseFloat(String(s).replace(/\./g, '').replace(',', '.'));
    vm.createContext(ctx); vm.runInContext(quelle, ctx);
    const fr = ctx.window.DpHinterland.bmfFlaeche2(f.brw);
    const bs = b.grundstuecksgroesse2 ? [b.grundstuecksgroesse2, b.bodenrichtwert2] : null;
    const fs2 = fr ? [fr.qm, fr.eur_qm] : null;
    ok('Fall ' + JSON.stringify(f.soll) + ' Backend', JSON.stringify(bs) === JSON.stringify(f.soll), JSON.stringify(bs));
    ok('Fall ' + JSON.stringify(f.soll) + ' Frontend gleich', JSON.stringify(fs2) === JSON.stringify(f.soll), JSON.stringify(fs2));
  }
  const bmfSvc = fs.readFileSync(path.join(WURZEL, 'backend/src/services/bmfService.js'), 'utf8');
  ok('Arbeitshilfe kennt Fläche 2 / Wert 2 (KPA G20/K20)', /grundstuecksgroesse2:\s*\{ sheet: 'KPA', cell: 'G20' \}/.test(bmfSvc) && /bodenrichtwert2:\s*\{ sheet: 'KPA', cell: 'K20' \}/.test(bmfSvc));
  const modal = fs.readFileSync(path.join(WURZEL, 'frontend/js/bmf-modal.js'), 'utf8');
  ok('bmf-modal.js schickt Fläche 2 in beiden Wegen', (modal.match(/grundstuecksgroesse2:/g) || []).length >= 2);
  const v292 = fs.readFileSync(path.join(WURZEL, 'frontend/js/bmf-modal-v292.js'), 'utf8');
  ok('Pipeline-Objekt (bmf-modal-v292.js) trägt hinterland_qm', /hinterland_qm:/.test(v292));
  zeile('B BMF-Arbeitshilfe: ' + gruen + ' grün, ' + rot + ' rot');
  rotGesamt += rot;
}

/* ── S · Stellen: nie still eintragen ───────────────────────────────────── */
{
  let rot = 0, gruen = 0;
  const ok = (was, b) => { if (b) gruen++; else { rot++; zeile('  ROT S ' + was); } };
  const orch = fs.readFileSync(path.join(WURZEL, 'marktbericht/backend/src/services/ReportOrchestrator.js'), 'utf8');
  ok('Bericht setzt still nur Stufe A ein', /_hv\.verfuegbar && _hv\.stufe === 'A'\)/.test(orch));
  const fe = fs.readFileSync(path.join(WURZEL, 'frontend/js/hinterland-vorschlag.js'), 'utf8');
  const setzt = (fe.match(/setzen\('hinterland_eur_qm'/g) || []).length;
  ok('Knopf trägt den Betrag an genau EINER Stelle ein (übernehmen)', setzt === 1 && /function uebernehmen[\s\S]{0,200}setzen\('hinterland_eur_qm'/.test(fe));
  const html = fs.readFileSync(path.join(WURZEL, 'frontend/index.html'), 'utf8');
  ok('Reiter Objekt: Knopf, Art-Auswahl, versteckte Felder', /id="hinterland-btn"/.test(html) && /id="hinterland_art"/.test(html)
    && /type="hidden" id="hinterland_herkunft"/.test(html) && /type="hidden" id="hinterland_rentierlich"/.test(html));
  const st = fs.readFileSync(path.join(WURZEL, 'frontend/js/storage.js'), 'utf8');
  ok('WM_FIELDS führen hinterland_art und hinterland_herkunft', /'hinterland_art','hinterland_herkunft'/.test(st));
  zeile('S Stellen: ' + gruen + ' grün, ' + rot + ' rot');
  rotGesamt += rot;
}

/* ── G · Gegenprobe ─────────────────────────────────────────────────────── */
{
  const quelle = fs.readFileSync(KERN, 'utf8');
  const proben = [
    ['Gemeinde vor Kreis (längster Schlüssel)', 'kk.length > bestLen', '!best'],
    ['Näherung nur mit N_MIN Quellen', 's.length < N_MIN', 's.length < 0'],
    ['Teilfläche → Bodenrichtwert', "if (art === 'teilflaeche') {", "if (false) {"],
    ['ohne BRW kein Wert (Näherung)', 'if (!hatBrw) {   /* ohne Bodenrichtwert keine Naeherung */', 'if (false) {'],
    ['Kennzeichnung der Näherung', "kennzeichnung: 'DealPilot-Näherung, eigene Angabe genauer'", "kennzeichnung: 'Näherung'"],
  ];
  let gefangen = 0;
  for (let i = 0; i < proben.length; i++) {
    const [name, alt, neu] = proben[i];
    if (quelle.split(alt).length !== 2) { zeile('  ROT G Anker fehlt: ' + name); rotGesamt++; continue; }
    const datei = path.join(LIB, '.hinterland-gegenprobe-' + i + '.js');
    fs.writeFileSync(datei, quelle.replace(alt, neu));
    try {
      const M = await import(pathToFileURL(datei).href + '?g=' + i);
      const r = await kernSuite(M, () => {});
      if (r.rot > 0) gefangen++; else { zeile('  ROT G nicht gefangen: ' + name); rotGesamt++; }
    } catch (e) { gefangen++; }
    finally { try { fs.unlinkSync(datei); } catch (e) {} }
  }
  zeile('G Gegenprobe: ' + gefangen + ' von ' + proben.length + ' Eingriffen rot');
}

zeile(rotGesamt === 0 ? 'RC=0 sauber' : 'RC=1 · ' + rotGesamt + ' rot');
process.exit(rotGesamt === 0 ? 0 : 1);
