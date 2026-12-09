'use strict';
/* sonderumlageKette.js · v7260 (Koordinator für Marcel, 09.12.2026)
 *
 * Sonderumlagen aus einem WEG-Protokoll bzw. Wirtschaftsplan über die BESTEHENDE Kette des Objekt-Imports:
 *   DokumentImport.sonderumlagenAus(ext, typ, ktx)  (frontend/js/dokument-import.js)
 *   → DpSonderumlage.uebernehmen(s)                 (frontend/js/sonderumlage.js, schreibt das versteckte Feld #weg_su)
 * Beide Module liegen wörtlich gespiegelt in generated/rechenkerne (tools/rechenkerne-spiegeln.mjs, DATEN mit Prüfsumme)
 * und laufen hier in derselben Sandbox wie tools/sonderumlage-pruefen.mjs. Nichts wird hier nachgebaut: Anteil (Betrag
 * der Wohnung bzw. Gemeinschaft × MEA), Raten, „nur angekündigt“ und Dubletten entscheidet der Code der App.
 *
 * vorschlag({ext, typ, objart, mea, weg_su_alt, kaufdat, uebergang, quelle}) → { weg_su_neu (JSON-Text oder null),
 *   neu: [Einträge], hinweise: [Text], alt: [Einträge] }. Rein rechnend, schreibt nichts.
 *
 * hausgeldVorschlag({ext, objart, mea, ist:{hg_ul,hg_nul,weg_r}}) → { zeilen: [{feld, wort, neu, anzeige, ist, status}], hinweise }
 *   über DokumentImport.abgleich(ext, 'hausgeld', ktx) - dieselbe Regel wie im Import der App (Wohnung: Einzelplan oder
 *   Gesamtplan × MEA, ganzes Haus: Gesamtplan, hg_nul MIT Rücklagenzuführung, weg_r nur Info). Nur Wirtschaftsplan/Abrechnung.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..', '..', 'generated', 'rechenkerne');
let _quellen = null;
function quellen() {
  if (!_quellen) _quellen = ['dokument-import.js', 'sonderumlage.js'].map((d) => [d, fs.readFileSync(path.join(DIR, d), 'utf8')]);
  return _quellen;
}

function sandbox(werte) {
  const felder = {};
  const feld = (id) => (felder[id] = felder[id] || { id, value: '', dispatchEvent() {} });
  ['weg_su', 'wirtschaftlicher_uebergang', 'kaufdat', 'objart', 'mea', 'hg_ul', 'hg_nul', 'weg_r'].forEach(feld);
  Object.keys(werte || {}).forEach((k) => { feld(k).value = werte[k] == null ? '' : String(werte[k]); });
  const sb = {
    console: { log() {}, warn() {}, error() {} },
    document: { getElementById: (id) => felder[id] || null, querySelector: () => null, querySelectorAll: () => [],
      addEventListener: () => {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
    Event: function () {}, Auth: { apiCall: async () => ({}) }, setTimeout: () => 0, clearTimeout: () => {}
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  quellen().forEach(([d, q]) => vm.runInContext(q, sb, { filename: d, timeout: 2000 }));
  return { sb, felder };
}

function _liste(t) { try { const l = JSON.parse(t || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }

function vorschlag(o) {
  o = o || {};
  const typ = o.typ === 'hausgeld' ? 'hausgeld' : 'weg_protokoll';
  const { sb, felder } = sandbox({ objart: o.objart || '', mea: o.mea != null ? String(o.mea).replace('.', ',') : '', weg_su: o.weg_su_alt || '',
    kaufdat: o.kaufdat || '', wirtschaftlicher_uebergang: o.uebergang || '' });
  const DI = sb.DokumentImport || (sb.window && sb.window.DokumentImport), SU = sb.DpSonderumlage || (sb.window && sb.window.DpSonderumlage);
  if (!DI || typeof DI.sonderumlagenAus !== 'function' || !SU || typeof SU.uebernehmen !== 'function') return { fehler: 'Sonderumlagen-Kette nicht geladen' };
  const mea = Number(String(o.mea == null ? '' : o.mea).replace(',', '.'));
  const roh = DI.sonderumlagenAus(o.ext || {}, typ, { art: o.objart || '', mea: mea > 0 ? mea : 0 }) || [];
  const alt = _liste(o.weg_su_alt);
  const hinweise = [], neu = [];
  roh.forEach((s) => {
    if (s.hinweis && !(s.betrag > 0)) { hinweise.push(s.hinweis); return; }
    const vorher = _liste(felder.weg_su.value).length;
    if (SU.uebernehmen(s) && _liste(felder.weg_su.value).length > vorher) neu.push(Object.assign({}, _liste(felder.weg_su.value).slice(-1)[0], { fundstelle: o.quelle || null }));
  });
  const nachher = felder.weg_su.value;
  return { alt, neu, hinweise, weg_su_neu: neu.length ? nachher : null };
}

function hausgeldVorschlag(o) {
  o = o || {};
  const ist = o.ist || {};
  const { sb } = sandbox({ objart: o.objart || '', mea: o.mea != null ? String(o.mea).replace('.', ',') : '',
    hg_ul: ist.hg_ul || '', hg_nul: ist.hg_nul || '', weg_r: ist.weg_r || '' });
  const DI = sb.DokumentImport;
  if (!DI || typeof DI.abgleich !== 'function') return { fehler: 'Hausgeld-Abgleich nicht geladen' };
  const mea = Number(String(o.mea == null ? '' : o.mea).replace(',', '.'));
  const roh = DI.abgleich(o.ext || {}, 'hausgeld', { objart: o.objart || '', mea: mea > 0 ? mea : 0 }) || [];
  const zeilen = [], hinweise = [];
  roh.forEach((z) => {
    if (z && z.hinweis && !z.feld) { hinweise.push(z.hinweis); return; }
    if (z && z.feld && ['hg_ul', 'hg_nul', 'weg_r'].includes(z.feld)) zeilen.push({ feld: z.feld, wort: z.wort, neu: z.neu, anzeige: z.anzeige, ist: z.ist, status: z.status });
  });
  return { zeilen, hinweise };
}

module.exports = { vorschlag, hausgeldVorschlag, _sandbox: sandbox };
