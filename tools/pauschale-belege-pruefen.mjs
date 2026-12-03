#!/usr/bin/env node
/* ═══ pauschale-belege-pruefen.mjs · v5800 ══════════════════════════════════════════════════════════════════
 * Marcel 03.12.2026 zum Funktionscheck Teil 2 (Punkte 13 und 14):
 *   „wenn pauschal und Belege doppelt drin sind, da musst du eine Lösung finden, dass es passt. Genauso wie bei
 *    den umlagefähigen Belegen, dass die als Einnahme abgezogen werden."
 *
 * Geprueft am ECHTEN tax.js und bwk-profil.js (vm, nachgebautes Formular), mit den Zahlen des Prueobjekts
 * 2026-1291 (Staging, MFH 16 WE, 1.048 m², Kauf 15.01.2026, Belege 2026 aus dem Funktionscheck):
 *   A  Pauschale nk_n_umlf wird je Kostenart durch Belege ersetzt (Verwaltung Anlage-3-Teil, Erhaltung ueber
 *      dem Plan gegen den Rest), Leerstand bleibt; Summe der Gruppe = Belege + nicht ersetzbarer Rest.
 *   B  ohne Belege bitgleich zu vorher (Pauschale voll).
 *   C  ETW: Hausgeld ganz durch Verwaltungs-/Hausgeldbelege ersetzbar, Erhaltung (Sondereigentum) nie.
 *   D  Override nk_n_umlf schlaegt alles.
 *   E  Umlage: einnahmen_nk folgt nk_umlf (Beleg), Ergebnis neutral; mit Vorauszahlung ersetzt der Beleg die
 *      Pauschale nur bis zu ihrer Hoehe (dpWkBelegNeu).
 *   F  beleg-import.js: Grundsteuer/Versicherung nach nk_umlf, wenn das Objekt umlegt, sonst betr_sonst.
 *   G  Gegenprobe: ohne den v5800-Block in tax.js wird A rot.
 *   H  v5890: ein Beleg „nicht umlagefähig“ wird kein eigener Jahreswert, er steht neben dem Rest der Pauschale
 *      (vorher schlug ein Beleg von 640 € die ganze Pauschale), mit Gegenprobe.
 * RC=0 sauber.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = (f) => fs.readFileSync(path.join(ROOT, 'frontend', 'js', f), 'utf8');
let gruen = 0, rot = 0;
const ok = (b, t) => { if (b) gruen++; else { rot++; console.log('  ROT  ' + t); } };
const nah = (a, b, tol = 1) => Math.abs(a - b) <= tol;

const BUCHUNGEN_2026 = [
  { feld: 'hausverwaltung', jahr: 2026, betrag: 5331.2 }, { feld: 'hausverwaltung', jahr: 2026, betrag: 380.8 },
  { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 821.1 }, { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 249.9 },
  { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 714 }, { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 53.55 },
  { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 14922.6 }, { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 257.04 },
  { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 103.53 },
];

function lade(felder, state, taxQuelle) {
  felder = felder || {};
  const el = (id) => (id in felder)
    ? { value: String(felder[id]), checked: felder[id] === true, options: [], addEventListener() {}, style: {} } : null;
  const ctx = {
    console: { log() {}, warn() {}, info() {}, error() {} }, Date, Math, JSON, parseFloat, parseInt, isFinite, isNaN,
    Number, String, Object, Array, Promise, setTimeout() {}, clearTimeout() {},
    document: { getElementById: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {} }), readyState: 'loading' },
    addEventListener() {}, localStorage: { getItem: () => null, setItem() {} },
  };
  ctx.window = ctx;
  ctx.parseDe = (s) => { const n = parseFloat(String(s == null ? '' : s).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  ctx.State = state || {};
  vm.createContext(ctx);
  for (const f of ['anteilig.js', 'afa-engine.js', 'deal-kpis.js', 'bwk-profil.js']) vm.runInContext(js(f), ctx);
  vm.runInContext((taxQuelle || js('tax.js')) + ';window._cay=_computeAutoForYear;window._cyt=_computeYearTotal;window._ev=_getEffectiveValue;window._ov=_setYearOverride;', ctx);
  ctx._taxYearlyOverrides = {};
  return ctx;
}
function objekt(extra) {
  return Object.assign({ kp: '1400000', nkm: '6390', ze: '0', umlagef: '0', hg_ul: '31442', objart: 'MFH', wfl: '1048', einheiten: '16',
    kaufdat: '2026-01-15', wirtschaftlicher_uebergang: '2026-01-15', halter: 'privat', afa_satz: '2.0', san: '0' }, extra || {});
}
/* Bewirtschaftung 2026-1291: hg_nul 20.962, Leerstand 2 % von 76.680 = 1.533,60, nul_st = 22.495,60;
   Pauschale im Kaufjahr 18.808 (gemessen im Funktionscheck) */
function stand(extra) {
  const rows = []; for (let i = 0; i < 40; i++) rows.push({ cal: 2026 + i, zy: 0, bwk_st_y: i === 0 ? 18808 : 22495.6 });
  return Object.assign({ cfRows: rows, _afaSeriesNormal: rows.map(() => 0), _afaSeriesSonder: rows.map(() => 0), _ahk: { sanLimit: 1e9, nkInvQuote: 0 },
    nulSteuer: 22495.6, leerstandJ: 1533.6, erbZinsJ: 0 }, extra || {});
}
const eingang = (b) => JSON.stringify({ buchungen: b });

/* ── A · Pauschale je Kostenart ── */
{
  const c = lade(objekt({ _dok_eingang: eingang(BUCHUNGEN_2026) }), stand());
  const a = c._cay(0, 2026, true);
  const ersetzbar = 18808 * (1 - 1533.6 / 22495.6);
  const tV = 367 * 16 * (ersetzbar / (22495.6 * (1 - 1533.6 / 22495.6)));
  ok(nah(a._nulPauschale, 18808), 'A Pauschale 18.808 gemerkt (ist ' + a._nulPauschale + ')');
  ok(nah(a._nulBelegTeile.verwaltung, Math.min(tV, 5712)), 'A Verwaltung ersetzt bis zum Anlage-3-Teil ' + Math.round(tV) + ' (ist ' + Math.round(a._nulBelegTeile.verwaltung) + ')');
  ok(nah(a._nulBelegTeile.erhaltung, Math.min(ersetzbar - tV, 17121.72)), 'A Erhaltung ersetzt den Rest der Pauschale (ist ' + Math.round(a._nulBelegTeile.erhaltung) + ')');
  ok(nah(a.nk_n_umlf, 18808 - ersetzbar), 'A Rest = Leerstandsanteil ' + Math.round(18808 - ersetzbar) + ' (ist ' + Math.round(a.nk_n_umlf) + ')');
  c._ov(2026, 'hausverwaltung', 5712); c._ov(2026, 'erhaltungsaufwand', 17121.72);
  const t = c._cyt(2026, 0);
  const gruppe = t.values.nk_n_umlf + t.values.hausverwaltung + t.values.erhaltungsaufwand;
  ok(nah(gruppe, 5712 + 17121.72 + (18808 - ersetzbar)), 'A Gruppe Verwaltung/Erhaltung/Pauschale = Belege + Rest: ' + Math.round(gruppe) + ' statt vorher ' + Math.round(18808 + 5712 + 17121.72));
}
/* ── B · ohne Belege unveraendert ── */
{
  const c = lade(objekt(), stand());
  const a = c._cay(0, 2026, true);
  ok(a.nk_n_umlf === 18808 && a._nulBelegErsatz === undefined, 'B ohne Belege: Pauschale voll 18.808 (ist ' + a.nk_n_umlf + ')');
  const c2 = lade(objekt({ _dok_eingang: eingang([{ feld: 'hausverwaltung', jahr: 2027, betrag: 6000 }]) }), stand());
  ok(c2._cay(0, 2026, true).nk_n_umlf === 18808, 'B Beleg eines anderen Jahres aendert 2026 nicht');
}
/* ── C · ETW ── */
{
  const st = stand({ nulSteuer: 3000, leerstandJ: 0 }); st.cfRows[0].bwk_st_y = 3000;
  const c = lade(objekt({ objart: 'ETW', wfl: '70', einheiten: '1', _dok_eingang: eingang([{ feld: 'hausverwaltung', jahr: 2026, betrag: 400 }, { feld: 'nk_n_umlf', jahr: 2026, betrag: 2200 }, { feld: 'erhaltungsaufwand', jahr: 2026, betrag: 5000 }]) }), st);
  const a = c._cay(0, 2026, true);
  ok(nah(a._nulBelegTeile.verwaltung, 2600) && a._nulBelegTeile.erhaltung === 0, 'C ETW: Hausgeldbelege ersetzen 2.600, Erhaltung im Sondereigentum ersetzt nichts (ist ' + JSON.stringify(a._nulBelegTeile) + ')');
  /* v5890 · der Hausgeldbeleg 2.200 steht selbst in der Zeile (vorher nur über einen Override, der den Rest von 400 verlor) */
  ok(nah(a.nk_n_umlf, 400 + 2200), 'C ETW: Rest des Hausgelds 400 pauschal plus Hausgeldbeleg 2.200 (ist ' + a.nk_n_umlf + ')');
  ok(nah(a.nk_n_umlf + 400, 3000), 'C ETW: Zeile plus Hausverwaltung 400 = ganzes Hausgeld 3.000');
}
/* ── H · v5890: ein kleiner Beleg „nicht umlagefähig“ schlägt die Pauschale nicht (Testreihe B Rest, Dresden) ── */
{
  const c = lade(objekt({ _dok_eingang: eingang([{ feld: 'nk_n_umlf', jahr: 2026, betrag: 640 }]) }), stand());
  const a = c._cay(0, 2026, true);
  const ersetzbar = 18808 * (1 - 1533.6 / 22495.6), tV = 367 * 16 * (ersetzbar / (22495.6 * (1 - 1533.6 / 22495.6)));
  ok(nah(a.nk_n_umlf, 18808 - Math.min(tV, 640) + 640), 'H Beleg 640 € ersetzt seinen Teil und steht selbst drin: Zeile ' + Math.round(a.nk_n_umlf) + ' (Pauschale 18.808)');
  const r = c.dpWkUebernehmen(2026, { nk_n_umlf: 640 }, 'add');
  ok(r && r.ok && c._ev(2026, 'nk_n_umlf', 'auto') === 'auto', 'H dpWkUebernehmen setzt fuer nk_n_umlf keinen Jahreswert (Pauschale bleibt wirksam)');
  c._ov(2026, 'nk_n_umlf', 1000);
  c.dpWkUebernehmen(2026, { nk_n_umlf: 640 }, 'add');
  ok(c._ev(2026, 'nk_n_umlf', 'auto') === 1640, 'H steht ein eigener Wert, wird der Beleg addiert (ist ' + c._ev(2026, 'nk_n_umlf', 'auto') + ')');
  const t = js('tax.js');
  const ohne = t.replace(/if \(!ersetzen && feld === 'nk_n_umlf'[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\n\s*\}/, '');
  ok(ohne !== t, 'H Gegenprobe: Block in dpWkUebernehmen gefunden');
  const c2 = lade(objekt({ _dok_eingang: eingang([]) }), stand(), ohne);
  c2.dpWkUebernehmen(2026, { nk_n_umlf: 640 }, 'add');
  ok(c2._ev(2026, 'nk_n_umlf', 'auto') === 640, 'H ohne den v5890-Block setzt der Beleg die Zeile auf 640 (Pruefer erkennt den Rueckbau)');
}
/* ── D · Override ── */
{
  const c = lade(objekt({ _dok_eingang: eingang(BUCHUNGEN_2026) }), stand());
  c._ov(2026, 'nk_n_umlf', 9999);
  ok(c._cyt(2026, 0).values.nk_n_umlf === 9999, 'D eingetragenes nk_n_umlf schlaegt Pauschale und Belege');
}
/* ── E · Umlage ── */
{
  const c = lade(objekt(), stand());
  c._ov(2026, 'nk_umlf', 6162.5);
  const t = c._cyt(2026, 0);
  ok(t.values.einnahmen_nk === 6162.5 && t.values.nk_umlf === 6162.5, 'E umlagefaehige Belege 6.162,50: Umlage als Einnahme folgt (ist ' + t.values.einnahmen_nk + ')');
  c._ov(2026, 'einnahmen_nk', 5000);
  ok(c._cyt(2026, 0).values.einnahmen_nk === 5000, 'E eingetragene Umlage schlaegt die Folge');
  const c2 = lade(objekt({ umlagef: '3830', _dok_eingang: eingang([]) }), stand());
  const auto = c2._cay(0, 2026, true).nk_umlf;
  const bn = c2.dpWkBelegNeu(2026, 'nk_umlf', 2722.5);
  ok(bn.ersetzt && nah(bn.neu, auto), 'E mit Vorauszahlung ' + Math.round(auto) + ' €: Grundsteuerbescheid ersetzt die Pauschale nur bis zu ihrer Hoehe (neu ' + Math.round(bn.neu) + ')');
  const t2 = c2._cyt(2026, 0);
  ok(nah(t2.values.einnahmen_nk, t2.values.nk_umlf, 0.01), 'E ohne Belege: Umlage = umgelegte Kosten (neutral)');
}
/* ── F · beleg-import.js Zuordnung ── */
{
  const src = js('beleg-import.js');
  ok(/function _legtUm\(\)/.test(src) && /_legtUm\(\) \? 'nk_umlf' : 'betr_sonst'/.test(src), 'F Grundsteuer/Versicherung: nk_umlf bei Umlage, sonst betr_sonst');
  ok(/\['Grundsteuer', 'Versicherung'\]\.forEach/.test(src), 'F Getter fuer beide Kategorien');
}
/* ── G · Gegenprobe ── */
{
  const t = js('tax.js');
  const ohne = t.replace(/if \(_ers > 0\) \{[\s\S]*?_autoOut\.nk_n_umlf = _autoOut\.nk_n_umlf - _ers;\s*\}/, '');
  ok(ohne !== t, 'G Gegenprobe: Block gefunden');
  const c = lade(objekt({ _dok_eingang: eingang(BUCHUNGEN_2026) }), stand(), ohne);
  ok(c._cay(0, 2026, true).nk_n_umlf === 18808, 'G ohne den v5800-Block bleibt die Pauschale voll (Pruefer erkennt den Rueckbau)');
}

console.log('pauschale-belege-pruefen: ' + gruen + ' gruen, ' + rot + ' rot');
process.exit(rot ? 1 : 0);
