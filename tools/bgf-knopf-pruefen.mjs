#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   tools/bgf-knopf-pruefen.mjs — bgf-1 · Knopf „aus Wohnfläche schätzen“ im Reiter Objekt

   Marcel 04.12.2026: „Ja, stell den Knopf auf die amtlichen Werte um.“ Der Knopf rechnet nicht selbst, er ruft
   POST /objects/bgf-vorschlag → services/mcp/vorschlaege.js bgfVorschlagReiter → _bgfVorschlag → nhk2010.bgf() (Spiegel).

   A  Rechnung: bgfVorschlagReiter == nhk2010.bgf() der ECHTEN Marktbericht-Datei, dieselben Fälle wie
      mcp-vorschlaege-pruefen B (12 Haustypen × 3 Hausformen × 3 Wohnflächen, MFH 4.1/4.2/4.3 × Stufe 3 bis 5),
      140 m² Typ 1.01 = 322 m².
   B  Kein Wert ohne Ableitung: ETW, Haus ohne Gebäudeart (fehlende Angaben genannt), DHH ohne Geschosse/Dach,
      MFH ohne Standardstufe, MFH Stufe 2, Büro, ohne Objektart, ohne Wohnfläche. Gegenprobe: nie 1,35 und nie 1,55.
   C  Frontend: der ECHTE Block aus objekt-reiter.js im vm mit Formular-Attrappe, api() an die echte Backend-Funktion:
      Vorschlag zeigt Wert, Rechenweg und Kennzeichnung, schreibt aber NICHTS; „übernehmen“ schreibt bgf und
      _dp_herkunft.bgf (andere Herkunftseinträge bleiben); geänderte Angaben → kein Übernehmen; ETW/fehlende Gebäudeart
      → Hinweis ohne Wert. Feldliste Frontend == Backend. Kundentext ohne „–“ und „;“. Keine 1,35 mehr im Knopf.
   D  Verdrahtung: Route in routes/objects.js, Aufruf im Reiter, Cache-Buster in index.html.
   Aufruf:  node tools/bgf-knopf-pruefen.mjs     RC=0 sauber
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import Module, { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let n = 0, fehler = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); return b; }

/* Pool-Attrappe: bgfVorschlagReiter darf die Datenbank gar nicht anfassen */
const POOL = { log: [] };
POOL.query = async (sql) => { POOL.log.push(String(sql)); return { rows: [], rowCount: 0 }; };
const origLoad = Module._load;
Module._load = function (req) {
  if (/[\\/]db[\\/]pool(\.js)?$/.test(req) || req === '../db/pool' || req === '../../db/pool' || req === './pool') return POOL;
  if (!req.startsWith('.') && !req.startsWith('node:') && !Module.isBuiltin(req) && !path.isAbsolute(req)) {
    try { return origLoad.apply(this, arguments); } catch (e) {
      if (req === 'dotenv') return { config: () => ({ parsed: {} }) };
      const leer = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : leer), apply: () => leer, construct: () => leer });
      return leer;
    }
  }
  return origLoad.apply(this, arguments);
};
const V = require(path.join(WURZEL, 'backend', 'src', 'services', 'mcp', 'vorschlaege.js'));
const KERN = await import(pathToFileURL(path.join(WURZEL, 'marktbericht', 'backend', 'src', 'lib', 'nhk2010.js')).href);
const R = (d) => V.bgfVorschlagReiter(d);

/* ── A ── */
console.log('A  Knopf-Rechnung gegen nhk2010.bgf() (echte Datei des Marktberichts)');
let gleich = 0, alle = 0, abw = [];
for (const haus of ['1', '2', '3']) for (const gs of ['0', '1', '2', '3']) for (const dach of ['1', '2', '3']) for (const wfl of [68, 140, 233.5]) {
  const r = await R({ objart: haus === '1' ? 'EFH' : (haus === '2' ? 'DHH' : 'RH'), wfl: String(wfl).replace('.', ','), nhk_haus: haus, nhk_geschosse: gs, nhk_dach: dach });
  const k = KERN.bgf({ wohnflaeche_qm: wfl, nhk_typ: haus + '.' + gs + dach });
  alle++;
  if (r.ok && r.vorschlag === k.wert && /DealPilot-Ableitung/.test(r.herkunft)) gleich++; else abw.push(haus + '.' + gs + dach + '/' + wfl + ': ' + r.vorschlag + ' gegen ' + k.wert);
}
ok(gleich === alle && alle === 108, 'Haus: ' + gleich + ' von ' + alle + ' gleich nhk2010.bgf()' + (abw.length ? ' ' + abw.slice(0, 3).join(' | ') : ''));
gleich = 0; alle = 0; abw = [];
for (const we of [4, 12, 30]) for (const st of [3, 4, 5]) {
  const r = await R({ objart: 'MFH', wfl: '420', einheiten: String(we), standardstufe: String(st) });
  const k = KERN.bgf({ wohnflaeche_qm: 420, nhk_typ: we > 20 ? '4.3' : (we > 6 ? '4.2' : '4.1'), standardstufe: st, objektart: 'mfh' });
  alle++; if (r.ok && r.vorschlag === k.wert) gleich++; else abw.push(we + '/' + st + ': ' + r.vorschlag + ' gegen ' + k.wert);
}
ok(gleich === alle && alle === 9, 'MFH: ' + gleich + ' von ' + alle + ' gleich nhk2010.bgf()' + (abw.length ? ' ' + abw.join(' | ') : ''));
const r101 = await R({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' });
ok(r101.ok && r101.vorschlag === 322 && /140 m² Wohnfläche × 2,3/.test(r101.rechenweg) && r101.kennzeichnung === 'Vorschlag (DealPilot-Ableitung), eigene Angabe genauer',
  '140 m² EFH Typ 1.01 = 322 m² (vorher × 1,35 = 189 m²), Rechenweg „' + r101.rechenweg + '“');
const r102 = await R({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '2' });
ok(r102.ok && Array.isArray(r102.spanne) && /ausgebaut/.test(r102.spanne_hinweis || ''), 'Dach nicht ausgebaut: Vergleich mit ausgebautem Dach wie im Connector');

/* ── B ── */
console.log('B  Kein Wert ohne belegte Ableitung');
const kein = async (t, d, pruef) => { const r = await R(d); ok(!r.ok && r.vorschlag == null && (!pruef || pruef(r)), t + ' → ' + r.grund + (r.fehlende_angaben.length ? ' [' + r.fehlende_angaben.join(', ') + ']' : '')); return r; };
await kein('ETW', { objart: 'ETW', wfl: '80' }, (r) => r.grund === 'etw_ohne_naeherung');
await kein('EFH ohne Gebäudeart', { objart: 'EFH', wfl: '140' }, (r) => ['hausform', 'keller', 'vollgeschosse', 'dach'].every((k) => r.fehlende_angaben.includes(k)));
await kein('EFH nur ohne Dach', { objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0' }, (r) => r.fehlende_angaben.join() === 'dach');
await kein('DHH ohne Geschosse und Dach (Hausform 2 aus der Objektart)', { objart: 'DHH', wfl: '120' }, (r) => !r.fehlende_angaben.includes('hausform') && r.fehlende_angaben.includes('dach'));
await kein('EFH ohne Wohnfläche', { objart: 'EFH', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' }, (r) => r.fehlende_angaben.join() === 'wohnflaeche');
await kein('MFH ohne Standardstufe', { objart: 'MFH', wfl: '420', einheiten: '8' }, (r) => r.fehlende_angaben.join() === 'standardstufe');
await kein('MFH Stufe 2', { objart: 'MFH', wfl: '420', einheiten: '8', standardstufe: '2' }, (r) => r.grund === 'standardstufe_ausserhalb');
await kein('Büro', { objart: 'BUERO', wfl: '300' }, (r) => r.grund === 'objektart' && r.objektart === 'BUERO');
await kein('ohne Objektart', { wfl: '140' }, (r) => r.grund === 'objektart' && !r.objektart);
/* Gegenprobe Pauschalfaktor: der Kern selbst gäbe ohne Typ 1,55 */
const pausch = KERN.bgf({ wohnflaeche_qm: 140, objektart: 'EFH' });
const ohneTyp = await R({ objart: 'EFH', wfl: '140' });
ok(pausch.wert === 217 && ohneTyp.vorschlag !== 217 && ohneTyp.vorschlag !== 189, 'Gegenprobe: Kern gäbe ohne Typ 217 (1,55), der Knopf gibt keinen Wert (auch nicht 189 = 1,35)');
ok(POOL.log.length === 0, 'keine Datenbankabfrage (' + POOL.log.length + ')');

/* ── C · echter Frontend-Block ── */
console.log('C  Frontend-Block aus objekt-reiter.js im vm');
const REITER = fs.readFileSync(path.join(WURZEL, 'frontend', 'js', 'objekt-reiter.js'), 'utf8');
const a = REITER.indexOf('  /* ── bgf-1 · BGF-Vorschlag'), b = REITER.indexOf('  var _tt = {};', a);
ok(a > 0 && b > a, 'Block gefunden');
const block = REITER.slice(a, b);
function welt(werte) {
  const el = {}, ev = [];
  const mk = (id, v) => (el[id] = { id, value: v == null ? '' : String(v), textContent: '', innerHTML: '', dispatchEvent(e) { ev.push(id + ':' + e.type); } });
  ['objart', 'wfl', 'nhk_haus', 'nhk_geschosse', 'nhk_dach', 'einheiten', 'standardstufe', 'bgf', '_dp_herkunft', 'oe-bgf-hint'].forEach((k) => mk(k, werte[k]));
  const ctx = { el, ev, Event: class { constructor(t) { this.type = t; } }, JSON, String, Math, Number, Intl,
    $: (id) => el[id] || null, api: async (p, body) => (p === '/objects/bgf-vorschlag' ? JSON.parse(JSON.stringify(await R(body.daten))) : null) };
  ctx._v = (id) => (el[id] ? String(el[id].value || '').trim() : '');
  ctx.esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  ctx.deNum = (x, d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(x);
  vm.createContext(ctx);
  vm.runInContext(block + '\nthis.holen = bgfVorschlagHolen; this.uebernehmen = bgfVorschlagUebernehmen; this.FELDER = BGF_REITER_FELDER; this.hinweis = bgfHinweisOhneWert;', ctx);
  return ctx;
}
const texte = [];
let w = welt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1', _dp_herkunft: '{"wfl":"aus Exposé"}' });
ok(JSON.stringify(w.FELDER) === JSON.stringify(V.REITER_FELDER), 'Feldliste Frontend == Backend');
await w.holen();
const h1 = w.el['oe-bgf-hint'].innerHTML; texte.push(h1);
ok(/322 m² BGF/.test(h1) && /× 2,3/.test(h1) && /Vorschlag \(DealPilot-Ableitung\), eigene Angabe genauer/.test(h1) && /oe-bgf-uebernehmen/.test(h1), 'Vorschlag zeigt 322 m², Rechenweg, Kennzeichnung und „übernehmen“');
ok(w.el.bgf.value === '' && w.el._dp_herkunft.value === '{"wfl":"aus Exposé"}' && w.ev.length === 0, 'Vorschlag allein schreibt nichts (kein Feld, keine Herkunft, kein Ereignis)');
w.uebernehmen();
const hk = JSON.parse(w.el._dp_herkunft.value); texte.push(w.el['oe-bgf-hint'].textContent, hk.bgf);
ok(w.el.bgf.value === '322' && /^Vorschlag DealPilot-Ableitung: 140 m² Wohnfläche × 2,3 .*SW-RL Anl\. 1, im Reiter Objekt übernommen$/.test(hk.bgf) && hk.wfl === 'aus Exposé',
  '„übernehmen“ schreibt bgf 322 und _dp_herkunft.bgf, andere Herkunft bleibt');
ok(w.ev.includes('bgf:change') && w.ev.includes('_dp_herkunft:change'), 'change-Ereignisse für Speichern');
w = welt({ objart: 'EFH', wfl: '140', nhk_haus: '1', nhk_geschosse: '0', nhk_dach: '1' });
await w.holen(); w.el.wfl.value = '150'; w.uebernehmen(); texte.push(w.el['oe-bgf-hint'].textContent);
ok(w.el.bgf.value === '' && /geändert/.test(w.el['oe-bgf-hint'].textContent), 'Angaben nach dem Vorschlag geändert → nichts übernommen');
w = welt({ objart: 'ETW', wfl: '80', bgf: '' }); await w.holen(); texte.push(w.el['oe-bgf-hint'].textContent);
ok(w.el.bgf.value === '' && /Eigentumswohnung/.test(w.el['oe-bgf-hint'].textContent) && !/oe-bgf-uebernehmen/.test(w.el['oe-bgf-hint'].innerHTML), 'ETW: Hinweis, kein Wert');
w = welt({ objart: 'EFH', wfl: '140', nhk_haus: '1' }); await w.holen(); const hf = w.el['oe-bgf-hint'].textContent; texte.push(hf);
ok(w.el.bgf.value === '' && /fehlt: Geschosse und Unterkellerung, Dachausbildung\./.test(hf), 'fehlende Gebäudeart: „' + hf.slice(0, 90) + '…“');
['standardstufe_ausserhalb', 'objektart', 'kein_faktor'].forEach((g) => texte.push(w.hinweis({ grund: g, objektart: 'X', fehlende_angaben: [] })));
texte.push(w.hinweis(null), w.hinweis({ grund: 'objektart', fehlende_angaben: [] }));
ok(texte.every((t) => !/[–;]/.test(String(t).replace(/&[a-z]+;/g, ''))), 'Kundentext ohne „–“ und „;“');
ok(!/1[.,]35/.test(block) && !/wfl \* 1/.test(REITER) && REITER.indexOf('Wohnfläche × 1,35, EFH-Faustwert') < 0, 'keine 1,35 mehr im Knopf');

/* ── D · Verdrahtung ── */
console.log('D  Verdrahtung');
const OBJ = fs.readFileSync(path.join(WURZEL, 'backend', 'src', 'routes', 'objects.js'), 'utf8');
ok(/router\.post\('\/bgf-vorschlag'[\s\S]{0,200}bgfVorschlagReiter/.test(OBJ), 'Route POST /objects/bgf-vorschlag ruft bgfVorschlagReiter');
ok(/closest\('#oe-bgf-schaetzen'\)\) \{ bgfVorschlagHolen\(\)/.test(REITER) && /closest\('#oe-bgf-uebernehmen'\)\) \{ bgfVorschlagUebernehmen\(\)/.test(REITER), 'Klick-Zweige im Reiter');
const IDX = fs.readFileSync(path.join(WURZEL, 'frontend', 'index.html'), 'utf8');
/* v6120 · ein spaeterer Buster (v6xxx) traegt bgf-1 mit */
ok(/js\/objekt-reiter\.js\?v=(bgf-1|v6\d{3}[a-z0-9]*)"/.test(IDX) && !/× 1,35 — der Faustwert/.test(IDX), 'index.html: Buster bgf-1, Knopf-Titel ohne 1,35');

console.log((fehler ? 'ROT' : 'sauber') + ': ' + (n - fehler) + ' von ' + n + ' Punkten');
process.exit(fehler ? 1 : 0);
