#!/usr/bin/env node
/* tools/bankfassung-pruefen.mjs · v7080 (bank-pdf-1, 08.12.2026)

   Investment-PDF Bankfassung (DpDokumente.dokument('bank'), PDF-Dienst dok_bank). Marcel 08.12.2026:
     · unter „Sicherheiten“ ALLE Darlehen mit Restschuld, Grundschuld (falls bekannt) und Auslauf je Darlehen und gesamt
       (gemessen bis v7060: nur Darlehen I mit dem Ursprungsbetrag)
     · selbst genutzte Objekte (_nutzung = 'eigen') bekommen eine eigene Bankfassung ohne Miete, Rendite, Cashflow,
       Steuer, DSCR und ohne „Kaufpreis x % unter …“, dafür Verkehrswert mit Herkunft, Beleihungswert indikativ nach
       § 4 Abs. 2 BelWertV, Erbbaurecht, Darlehen mit Restschuld und Zinsbindungsende, Auslauf, Reserve 60/80 %, Unterlagen
     · die Restschuld rechnet IMMER der Tilgungsplan aus den Finanzierungsparametern, nie der „Stand laut Bank“

   Am ECHTEN Code (dp-dokument.js, dp-dokumente.js, darlehen-weitere.js im vm), ohne Netz, nur erfundene Daten:
     A  Restschuld je Darlehen = Kern DpDarlehenWeitere.verlauf, Stand laut Bank ändert nichts
     B  Sicherheiten-Tabelle: jedes Darlehen, Summe, Grundschuld-Spalte, Auslauf je Darlehen und gesamt
     C  Bankfassung selbst genutzt: Inhalt da, Kapitalanlage-Inhalt weg
     D  Verdrahtung: Weiche in investmentNeuInnen, Sicherheiten der Kapitalanlage über sicherheitenTabelle
   Gegenproben (je eine Regel aus dem Code genommen → muss rot werden). RC 0 = sauber. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (p) => fs.readFileSync(path.join(W, p), 'utf8');
let rot = 0;
const ok = (b, t) => { if (!b) rot++; console.log((b ? 'OK  ' : 'ROT ') + t); };
const QDOK = lies('frontend/js/dp-dokument.js'), QDOKE = lies('frontend/js/dp-dokumente.js'), QDW = lies('frontend/js/darlehen-weitere.js');

/* erfundenes Objekt: EFH, selbst genutzt, Erbbaurecht, zwei Darlehen, dazu ein Stand laut Bank (darf nicht wirken) */
const FELDER = {
  _nutzung: 'eigen', objart: 'EFH', str: 'Musterweg', hnr: '1', plz: '12345', ort: 'Musterstadt', wfl: '150', baujahr: '2005', gsfl: '600',
  kp: '300000', d1: '100000', d1z: '1,50', d1t: '3', d1_bindj: '10', d1_auszahl: '01.2020', d1_type: 'annuitaet',
  d2_enable: true, d2: '50000', d2z: '2,00', d2t: '2', d2_bindj: '12', d2_type: 'annuitaet',
  d1_bank_rs: '12345', d1_bank_am: '11.2026', d1_bank_rate: '400', d1_bind_bis: '12.2029',
  d2_bank_rs: '9999', d2_bank_am: '11.2026', d2_bank_rate: '200', erbbauzins: '900'
};
const PAYLOAD = {
  ref: { usage_type: 'eigennutzung', property_type: 'efh' }, wertermittlungsstichtag: { datum: '2026-11-01' },
  cross_check: { available: true, verfahrenswahl: { verfahren: 'sachwert', stuetzend: 'vergleichswert', stuetzend_abweichung_pct: -4.2 },
    sachwert: { value_eur: 400000, sachwertfaktor: { wert: 0.9, stufe: 'A', quelle: 'Gutachterausschuss' } },
    erbbaurecht: { ok: true, erbbaurechtswert: 380000, teile: { zinsVertragEur: 900 } }, quellen_nachweis: [] }
};
const BELW = { verfuegbar: true, eigennutzung: true, beleihungswert: 360000, verhaeltnis_zum_verkehrswert_pct: 90, hinweise: ['Selbst genutzt: § 4 Abs. 2 BelWertV.'],
  rechenweg: { ergebnis: { zeilen: [{ pos: 'Sachwert nach BelWertV', wert: 365000 }, { pos: '− Abrundung', wert: 5000 }], fundstellen: ['§ 4 Abs. 2 BelWertV', ''] } } };

function lauf(qDokE, felder, opt) {
  opt = opt || {};
  const el = {};
  Object.keys(felder).forEach((k) => { const v = felder[k]; el[k] = typeof v === 'boolean' ? { type: 'checkbox', checked: v, value: 'on' } : { type: 'text', value: v }; });
  const aufrufe = [];
  const api = (p, o) => {
    aufrufe.push(p);
    if (/^\/objects\//.test(p)) return Promise.resolve({ photos: [], data: { _obj_seq: '2026-999' } });
    if (/history/.test(p)) return Promise.resolve({ history: [{ report_id: 77, wert_stufe: '3', created_at: '2026-12-01T10:00:00Z' }] });
    if (/reports\/one/.test(p)) return Promise.resolve({ data: JSON.parse(JSON.stringify(PAYLOAD)) });
    if (/beleihungswert/.test(p)) { opt.belwBody = o && o.body; return Promise.resolve({ bericht: opt.belw === undefined ? BELW : opt.belw }); }
    return Promise.reject(new Error('kein Netz: ' + p));
  };
  const document = { getElementById: (id) => el[id] || null, querySelectorAll: () => [], readyState: 'complete', addEventListener() {} };
  const ctx = { console, document, Promise, Date, Math, JSON, Intl, setTimeout, clearTimeout, isFinite, parseFloat, Number, String, Object, Array, RegExp, Error,
    localStorage: { getItem: () => null, setItem() {} }, location: { origin: 'https://test.invalid', hostname: 'test.invalid', search: '' } };
  ctx.window = ctx; ctx.self = ctx;
  ctx.Auth = { apiCall: api }; ctx._currentObjKey = 'obj-test';
  ctx.State = { kpis: { kp: 300000, nmy: 4.1, bmy: 5.0, cf_m: 120, dscr: 1.19, ltv: 50 } };
  vm.createContext(ctx);
  vm.runInContext(QDW, ctx); vm.runInContext(QDOK, ctx); vm.runInContext(qDokE, ctx);
  return { ctx, aufrufe };
}

/* ── A · Restschuld je Darlehen = Kern, Bankstand wirkt nicht ── */
{
  const { ctx } = lauf(QDOKE, FELDER);
  const dv = ctx.DpDokumente._bank.darlehenVerlauf();
  ok(dv.length === 2 && dv[0].bez === 'Darlehen I' && dv[1].bez === 'Darlehen II', 'A1 zwei Darlehen erkannt');
  const K = ctx.DpDarlehenWeitere, j = new Date(), heute = { y: j.getFullYear(), m: j.getMonth() + 1 };
  const k1 = K.verlauf({ bez: 'Darlehen I', betrag: 100000, zins: 1.5, tilg: 3, art: 'annuitaet', bindj: 10, start: { y: 2020, m: 1 } }, { heute });
  const k2 = K.verlauf({ bez: 'Darlehen II', betrag: 50000, zins: 2, tilg: 2, art: 'annuitaet', bindj: 12, start: { y: 2020, m: 1 } }, { heute });
  ok(Math.abs(dv[0].rs_bindung - k1.rs_bindung) < 0.01 && Math.abs(dv[1].rs_bindung - k2.rs_bindung) < 0.01, 'A2 Restschuld zum Ende der Zinsbindung = Kern (' + Math.round(k1.rs_bindung) + ' / ' + Math.round(k2.rs_bindung) + ')');
  ok(Math.abs(dv[0].rs_heute - k1.rs_heute) < 0.01, 'A3 Restschuld heute = Kern (' + Math.round(k1.rs_heute) + ')');
  ok(dv[0].bindung_bis.y === 2029 && dv[0].bindung_bis.m === 12 && dv[1].bindung_bis.y === 2031, 'A4 Zinsbindung bis aus Start + Bindung (12/2029, 12/2031)');
  /* Gegenprobe: mit Bankstand rechnet der Kern anders, die Bankfassung darf ihm nicht folgen */
  const kb = K.verlauf({ bez: 'Darlehen I', betrag: 100000, zins: 1.5, tilg: 3, art: 'annuitaet', bindj: 10, start: { y: 2020, m: 1 }, bank: { rs: 12345, am: { y: 2026, m: 11 }, rate: 400 } }, { heute });
  ok(Math.abs(kb.rs_bindung - dv[0].rs_bindung) > 1000, 'A5 Gegenprobe: Stand laut Bank (12.345 €) wirkt NICHT (Kern mit Bank ' + Math.round(kb.rs_bindung) + ', Bankfassung ' + Math.round(dv[0].rs_bindung) + ')');
  const ohne = Object.assign({}, FELDER); ['d1_bank_rs', 'd1_bank_am', 'd1_bank_rate', 'd1_bind_bis', 'd2_bank_rs', 'd2_bank_am', 'd2_bank_rate'].forEach((k) => delete ohne[k]);
  const dv0 = lauf(QDOKE, ohne).ctx.DpDokumente._bank.darlehenVerlauf();
  ok(Math.abs(dv0[0].rs_heute - dv[0].rs_heute) < 0.01 && Math.abs(dv0[1].rs_bindung - dv[1].rs_bindung) < 0.01, 'A6 mit und ohne Stand laut Bank gleich');
  const d2aus = lauf(QDOKE, Object.assign({}, FELDER, { d2_enable: false })).ctx.DpDokumente._bank.darlehenVerlauf();
  ok(d2aus.length === 1, 'A7 Darlehen II abgewählt → nur Darlehen I');
}

/* ── B · Sicherheiten-Tabelle ── */
function sicherheiten(q) {
  const { ctx } = lauf(q, FELDER);
  const dv = ctx.DpDokumente._bank.darlehenVerlauf();
  return { html: ctx.DpDokumente._bank.sicherheitenTabelle(ctx.DpDokument, dv, { wert: 400000, name: 'Objektwert' }), dv, B: ctx.DpDokument };
}
{
  const { html, dv, B } = sicherheiten(QDOKE);
  ok(/Darlehen I</.test(html) && /Darlehen II</.test(html), 'B1 beide Darlehen in der Tabelle');
  ok(/>Summe</.test(html), 'B2 Summenzeile');
  ok(/Grundschuld/.test(html) && /nicht erfasst/.test(html), 'B3 Spalte Grundschuld (nicht erfasst, laut Grundbuch nachreichen)');
  const sum = dv[0].rs_heute + dv[1].rs_heute;
  ok(html.indexOf(B.pct(dv[1].rs_heute / 400000 * 100, 1)) >= 0 && html.indexOf(B.pct(sum / 400000 * 100, 1)) >= 0, 'B4 Auslauf je Darlehen und gesamt (' + B.pct(sum / 400000 * 100, 1) + ')');
  ok(html.indexOf(B.eur(dv[1].rs_bindung)) >= 0 && /12\/2031/.test(html), 'B5 Restschuld zum Ende der Zinsbindung je Darlehen mit Monat');
  /* Gegenprobe: Tabelle nur mit dem ersten Darlehen */
  const kaputt = QDOKE.replace('var zeilen = dv.map(', 'dv = dv.slice(0, 1); var zeilen = dv.map(');
  ok(kaputt !== QDOKE && !/Darlehen II</.test(sicherheiten(kaputt).html), 'B6 Gegenprobe: nur Darlehen I → Prüfer sieht es');
}

/* ── C · Bankfassung selbst genutzt ── */
async function bank(q, felder, opt) {
  const { ctx, aufrufe } = lauf(q, felder, opt);
  const html = await ctx.DpDokumente.dokument('bank');
  return { html: String(html), aufrufe };
}
{
  const o = {};
  const { html, aufrufe } = await bank(QDOKE, FELDER, o);
  const B = lauf(QDOKE, FELDER).ctx.DpDokument;
  ok(/Finanzierungsunterlage · selbst genutzt/.test(html), 'C1 eigene Fassung „selbst genutzt“');
  ok(html.indexOf(B.eur(400000)) >= 0 && /Sachwertverfahren führend/.test(html) && /Sachwertfaktor 0,900 Stufe A/.test(html), 'C2 Verkehrswert mit Herkunft (Verfahren, Sachwertfaktor-Stufe)');
  ok(/Wert des Erbbaurechts/.test(html) && html.indexOf(B.eur(380000)) >= 0, 'C3 Erbbaurecht mit Wert');
  ok(/Beleihungswert, indikativ/.test(html) && html.indexOf(B.eur(360000)) >= 0 && /§ 4 Abs\. 2 BelWertV/.test(html) && /keine Beleihungswertermittlung der Bank/.test(html), 'C4 Beleihungswert indikativ § 4 Abs. 2 mit Hinweis');
  ok(aufrufe.some((p) => /beleihungswert/.test(p)) && o.belwBody && o.belwBody.report_id === 77, 'C5 Beleihungswert zu genau dem Bericht (report_id)');
  ok(/Darlehen II/.test(html) && /Restschuld dann/.test(html) && /Zinsbindung bis/.test(html), 'C6 alle Darlehen mit Restschuld und Zinsbindungsende');
  ok(/Freie Beleihungsreserve bis 60 %/.test(html) && /Freie Beleihungsreserve bis 80 %/.test(html) && /keine Finanzierungszusage/.test(html), 'C7 Reserve 60/80 % als Rechnung, keine Zusage');
  ok(/Unterlagen für die Bank/.test(html) && /Erbbaurechtsvertrag/.test(html), 'C8 Unterlagenliste (mit Erbbaurechtsvertrag)');
  const verboten = [/Kaltmiete/, />DSCR</, /Cashflow vor Steuern/, /Bruttomietrendite/, /Nettomietrendite/, /EK-Rendite/, /unter dem [A-Z]/, /Steuer im Überblick/, /Investor Deal Score/, /Mietpotenzial/];
  const treffer = verboten.filter((r) => r.test(html)).map(String);
  ok(!treffer.length, 'C9 keine Miete, Rendite, Cashflow, Steuer, DSCR, kein „Kaufpreis unter …“' + (treffer.length ? ' (gefunden: ' + treffer.join(' ') + ')' : ''));
  const ohneBel = await bank(QDOKE, FELDER, { belw: { verfuegbar: true, eigennutzung: false, beleihungswert: 123000 } });
  ok(ohneBel.html.indexOf(B.eur(123000)) < 0 && /kennt die Eigennutzung nicht/.test(ohneBel.html), 'C10 Bericht ohne Eigennutzung: kein Beleihungswert über die fiktive Miete');
  /* Gegenprobe: ohne Weiche rechnet die Bankfassung das Haus wie eine Kapitalanlage */
  const ohneWeiche = QDOKE.replace("if (bankF && feld('_nutzung') === 'eigen') return bankEigen();", '');
  let gp = ''; try { gp = (await bank(ohneWeiche, FELDER)).html; } catch (e) { gp = 'FEHLER ' + e.message; }
  ok(ohneWeiche !== QDOKE && !/Finanzierungsunterlage · selbst genutzt/.test(gp), 'C11 Gegenprobe: ohne Weiche keine Eigennutzer-Fassung');
  /* Gegenprobe: Vermietet → nicht die Eigennutzer-Fassung */
  let vm2 = ''; try { vm2 = (await bank(QDOKE, Object.assign({}, FELDER, { _nutzung: '' }))).html; } catch (e) { vm2 = 'FEHLER ' + e.message; }
  ok(!/Finanzierungsunterlage · selbst genutzt/.test(vm2), 'C12 vermietet → Kapitalanlage-Fassung');
}

/* ── D · Verdrahtung ── */
ok(/if \(bankF && feld\('_nutzung'\) === 'eigen'\) return bankEigen\(\);/.test(QDOKE), 'D1 Weiche in investmentNeuInnen');
ok(/sicherheitenTabelle\(B, dvS,/.test(QDOKE) && /dvS = darlehenVerlauf\(\)/.test(QDOKE), 'D2 Kapitalanlage: Sicherheiten über alle Darlehen');
ok(!/_bank_rs/.test(QDOKE.slice(QDOKE.indexOf('function darlehenVerlauf'), QDOKE.indexOf('function monatText'))), 'D3 darlehenVerlauf liest keinen Stand laut Bank');
const html = fs.readFileSync(path.join(W, 'frontend/index.html'), 'utf8');
ok(Number(((html.match(/js\/dp-dokumente\.js\?v=v(\d+)/) || [])[1]) || 0) >= 7080, 'D4 Buster dp-dokumente.js ab v7080 (v7100: Erbbauzins-Angabe)');

console.log(rot ? '\n' + rot + ' ROT' : '\nalles grün');
process.exit(rot ? 1 : 0);
