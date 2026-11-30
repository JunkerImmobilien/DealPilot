#!/usr/bin/env node
/* v3362 · Mieterhöhungsliste (frontend/js/mieterhoehungen.js) und ab v3363 das Jahresbuch
 * (frontend/js/jahresbuch.js) an den ECHTEN Dateien, ohne Browser.
 *
 *  E  Erhöhungen: ableiten (jüngste § 558/Staffel/Index setzt „Letzte Erhöhung", § 559 und Neuvermietung
 *     nicht; Betrag = jüngste § 558; Drei-Jahres-Summe nur als Hinweis), mieteAm, imJahr, eintragAus
 *     (Pflichtfelder), ausVertrag (Vorbelegung nur aus vorhandenen Feldern).
 *  K  Der Kern bleibt: mietpotenzial-kern.js liest die Liste NICHT (Paket 7 wartet auf E5).
 *  J  Jahresbuch (ab v3363, siehe unten).
 *
 * Aufruf: node tools/jahresbuch-pruefen.mjs   (RC=0 sauber) */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lies = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let gruen = 0, rot = 0;
const ok = (b, t) => { if (b) gruen++; else { rot++; console.log('  ROT  ' + t); } };

function kontext(extra = {}) {
  const ctx = Object.assign({ console, Date, Math, JSON, parseInt, parseFloat, isFinite, String, Number, Object, Array, setTimeout: () => 0,
    CustomEvent: function () {}, document: { getElementById: () => null, addEventListener() {}, head: null, createElement: () => ({}) },
    addEventListener() {}, dispatchEvent() {} }, extra);
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  return ctx;
}

/* ── E ──────────────────────────────────────────────────────── */
const ctx = kontext();
vm.runInContext(lies('frontend/js/mieterhoehungen.js'), ctx);
const E = ctx.DpErhoehungen;
{
  const L = [
    { id: 'a', datum: '2022-04-01', art: '558', von: 600, auf: 640 },
    { id: 'b', datum: '2024-07-01', art: '558', von: 640, auf: 690 },
    { id: 'c', datum: '2025-03-01', art: '559', von: 690, auf: 740 },
    { id: 'd', datum: '2025-10-01', art: '558', von: 740, auf: 770 }
  ];
  const a = E.ableiten(L, '2026-11-14');
  ok(a.letzte === '2025-10-01', 'E letzte = jüngste § 558 (' + a.letzte + ')');
  ok(a.betrag === 30, 'E Betrag = jüngste § 558 (' + a.betrag + ')');
  ok(a.n558_3j === 2 && a.summe558_3j === 80, 'E Drei-Jahres-Summe nur § 558 nach dem 14.11.2023 (' + a.n558_3j + ', ' + a.summe558_3j + ')');
  const b = E.ableiten([{ datum: '2025-03-01', art: '559', von: 690, auf: 740 }], '2026-11-14');
  ok(b.letzte === null && b.betrag === null, 'E nur § 559: setzt die Jahressperre nicht (§ 558 Abs. 1 Satz 3)');
  const c = E.ableiten([{ datum: '2024-01-01', art: '558', von: 500, auf: 540 }, { datum: '2025-06-01', art: 'neuvermietung', von: 540, auf: 700 }], '2026-11-14');
  ok(c.letzte === '2024-01-01' && c.miete_zuletzt === 700, 'E Neuvermietung zählt nicht als Erhöhung, Miete zuletzt 700');
  const d = E.ableiten([{ datum: '2025-01-01', art: 'index', von: 800, auf: 824 }], '2026-11-14');
  ok(d.letzte === '2025-01-01' && d.betrag === null, 'E Indexmiete setzt die Frist, keinen § 558-Betrag');
  ok(E.ableiten([], '2026-11-14').letzte === null, 'E leere Liste: nichts abgeleitet (Felder bleiben)');
  /* v5350t3 · T3 Musterpark 21 WE 2: Eintrag ohne „von“ rechnet gegen die Miete des vorigen Eintrags, statt keinen Betrag zu haben */
  const t3 = E.ableiten([{ datum: '2022-09-01', art: '558', von: 635, auf: 670 }, { datum: '2026-11-01', art: '558', von: null, auf: 679 }], '2026-11-30');
  ok(t3.letzte === '2026-11-01' && t3.betrag === 9, 'E Eintrag ohne bisherige Miete: Betrag gegen den vorigen Eintrag 670 → 679 = 9 (' + t3.betrag + ')');
  const t3b = E.ableiten([{ datum: '2026-11-01', art: '558', von: null, auf: 679 }], '2026-11-30');
  ok(t3b.letzte === '2026-11-01' && t3b.betrag === null, 'E Gegenprobe: einziger Eintrag ohne bisherige Miete bleibt ohne Betrag');
  ok(E.mieteAm(L, '2024-12-31') === 690 && E.mieteAm(L, '2022-01-01') === null && E.mieteAm(L, '2026-01-01') === 770, 'E mieteAm');
  ok(E.imJahr(L, 2025).length === 2 && E.imJahr(L, 2023).length === 0, 'E imJahr');
  ok(!!E.eintragAus({ datum: '', auf: '700' }).fehler, 'E ohne Datum abgewiesen');
  ok(!!E.eintragAus({ datum: '2026-01-01', auf: '' }).fehler, 'E ohne neue Miete abgewiesen');
  const n = E.eintragAus({ datum: '2026-01-01', art: 'xyz', von: '650,50', auf: '1.050' });
  ok(n.eintrag && n.eintrag.art === '558' && n.eintrag.von === 650.5 && n.eintrag.auf === 1050, 'E Zahlen deutsch gelesen, unbekannte Art = § 558');
  const v = E.ausVertrag('2024-04-01', '35', '735');
  ok(v && v.von === 700 && v.auf === 735 && v.art === '558', 'E Vorbelegung aus Vertragsfeldern');
  ok(E.ausVertrag('', '35', '735') === null, 'E ohne Datum keine Vorbelegung');
  /* v5370f6 · fällige Staffelstufen (Musterpark 21 WE 4: +20 € jährlich, nächste 01.05.2026, 3 offen, Ist 790) */
  const st = { mv_art: 'staffel', status: 'vermietet', ist: '790', mv_erhoehung_art: 'betrag', mv_erhoehung_wert: '20', mv_rhythmus_jahre: '1', mv_stufen_offen: '3', mv_naechste_anpassung: '2026-05-01', erhoehungen: [] };
  ok(E.staffelFaelligUebernehmen(st, '2026-11-30') === 1 && st.ist === '810' && st.mv_naechste_anpassung === '2027-05-01' && st.mv_stufen_offen === '2' && st.mv_letzte_erhoehung === '2026-05-01'
    && st.erhoehungen.length === 1 && st.erhoehungen[0].art === 'staffel' && st.erhoehungen[0].von === 790 && st.erhoehungen[0].auf === 810, 'S fällige Staffelstufe: Ist 810, nächste 01.05.2027, 2 offen');
  ok(E.staffelFaelligUebernehmen(st, '2026-11-30') === 0 && st.ist === '810' && st.erhoehungen.length === 1, 'S Doppellauf ändert nichts');
  const st2 = { mv_art: 'staffel', ist: '1000', mv_erhoehung_art: 'prozent', mv_erhoehung_wert: '2', mv_stufen_offen: '2', mv_naechste_anpassung: '2023-01-01', erhoehungen: [] };
  ok(E.staffelFaelligUebernehmen(st2, '2026-11-30') === 2 && st2.ist === '1040,4' && st2.mv_naechste_anpassung === '' && st2.mv_stufen_offen === '0', 'S Prozent, nur so viele Stufen wie offen (2), danach kein Termin');
  const ix = { mv_art: 'index', ist: '640', mv_erhoehung_wert: '2', mv_naechste_anpassung: '2026-01-01', erhoehungen: [] };
  ok(E.staffelFaelligUebernehmen(ix, '2026-11-30') === 0 && ix.ist === '640', 'S Gegenprobe Indexmiete: nichts automatisch (§ 557b Abs. 3)');
  const fu = { mv_art: 'staffel', ist: '700', mv_erhoehung_art: 'betrag', mv_erhoehung_wert: '20', mv_naechste_anpassung: '2027-01-01', erhoehungen: [] };
  ok(E.staffelFaelligUebernehmen(fu, '2026-11-30') === 0 && fu.ist === '700', 'S Gegenprobe künftiger Termin: nichts');
}

/* ── K ──────────────────────────────────────────────────────── */
{
  const kern = lies('frontend/js/mietpotenzial-kern.js');
  ok(!/erhoehungen/.test(kern), 'K mietpotenzial-kern.js liest die Liste nicht (Paket 7 offen)');
  const mfh = lies('frontend/js/mfh-einheiten.js');
  ok(/DpErhoehungen\.einheitBinden/.test(mfh) && /mfh-we-erh-liste/.test(mfh), 'K Wohnungsfenster bindet die Liste');
  const html = lies('frontend/index.html');
  ok(/js\/mieterhoehungen\.js\?v=/.test(html), 'K index.html lädt mieterhoehungen.js');
}

/* ── J ── (Jahresbuch, ab v3363) */
{
  let fragen = [];
  const c2 = kontext({ _currentObjData: { _jahre: { '2024': { steuer_status: 'bescheid' }, '2025': { steuer_status: 'erklaert' } } },
    confirm: (t) => { fragen.push(t); return false; } });
  vm.runInContext(lies('frontend/js/jahresbuch.js'), c2);
  const B = c2.DpJahresbuch;
  ok(JSON.stringify(B.jahreVon(2023, 2026)) === '[2026,2025,2024,2023]', 'J Jahre vom Kauf bis heute, jüngstes zuerst');
  ok(B.jahreVon(null, 2026).length === 0 && B.jahreVon(2027, 2026).length === 0, 'J ohne Kaufjahr oder Kauf in der Zukunft: keine Jahre');
  ok(B.summeEinheiten({ '0': { miete_m: 500 }, '1': { miete_m: 600, leer_monate: 3 } }) === 500 * 12 + 600 * 9, 'J Summe der Wohnungen mit Leerstand');
  ok(B.summeEinheiten({}) === null, 'J ohne Wohnungsangaben kein Vorschlag');
  /* v4220 · B8 Kaufjahr ab Übergang, B11 Erhöhung im Jahr (Musterhof 8: 5 Wohnungen, Übergang 01.02.2021) */
  ok(B.jahresMiete(444, null, 11, 0) === 444 * 11, 'J B8 Kaufjahr mit Übergang 01.02.: 11 Monate statt 12');
  ok(B.jahresMiete(470, { ab: 4, auf: 520 }, 12, 0) === 3 * 470 + 9 * 520, 'J B11 Erhöhung ab April: 3 × 470 + 9 × 520');
  ok(B.jahresMiete(470, { ab: 4, auf: 520 }, 11, 0) === 2 * 470 + 9 * 520, 'J B8+B11 Kaufjahr ab Februar mit Erhöhung ab April');
  ok(B.jahresMiete(500, null, 12, 3) === 500 * 9, 'J Leerstand wie bisher (12 Monate, 3 leer)');
  ok(B.jahresMiete(500, null, 0, 0) === 0, 'J vor dem Kauf: keine Miete');
  ok(B.summeEinheiten({ '0': { miete_m: 470, erh_ab: 4, erh_auf: 520 } }) === 3 * 470 + 9 * 520, 'J eigene Erhöhung im Jahr zählt in der Summe');
  ok(B.summeEinheiten({ '0': { miete_m: 470, erh_ab: 13, erh_auf: 520 } }) === 470 * 12, 'J Erhöhung mit Monat 13 wird nicht gezählt');
  const z1 = B.zeile({ jahr: 2025, plan: { nkm_y: 12000, cfop_y: 1500, rs: 180000 }, ist: { nkm_j: '11.400', rs_ist: 178000 }, av: { wert: 12000, eigen: false } });
  ok(z1.miete_ist === 11400 && z1.miete_abw === -600 && z1.rs_abw === -2000, 'J Abweichung Miete und Restschuld gegen den Plan');
  ok(z1.abgleich && z1.abgleich.art === 'vorschlag', 'J Anlage V nur Vorschlag: Ist-Miete wird angeboten, nicht übernommen (E7)');
  const z2 = B.zeile({ jahr: 2025, ist: { nkm_j: 11400 }, av: { wert: 11000, eigen: true } });
  ok(z2.abgleich.art === 'abweichung' && /maßgeblich/.test(z2.abgleich.text), 'J eigene Anlage V weicht ab: Hinweis, keine Angleichung');
  const z3 = B.zeile({ jahr: 2025, ist: { nkm_j: 11400 }, av: { wert: 11400.4, eigen: true } });
  ok(z3.abgleich.art === 'gleich', 'J gleich bis 1 €');
  ok(B.zeile({ jahr: 2025, ist: {}, av: { wert: 1, eigen: true } }).abgleich === null, 'J ohne Ist-Miete kein Abgleich');
  ok(B.zeile({ jahr: 2025, ist: { nkm_j: 13800 }, ziel_nkm: 1150 }).ziel_erreicht === true && B.zeile({ jahr: 2025, ist: { nkm_j: 13000 }, ziel_nkm: 1150 }).ziel_erreicht === false, 'J Ziel erreicht nur als Vorschlag ab Ist ≥ Ziel');
  const s1 = B.setzen({}, 2025, 'nkm_j', 11400);
  ok(s1['2025'].nkm_j === 11400 && !!s1['2025'].geaendert_am, 'J setzen');
  ok(!('2025' in B.setzen(s1, 2025, 'nkm_j', '')), 'J leerer Wert räumt das Jahr ab');
  ok(B.status(2024) === 'bescheid' && B.status(2023) === 'geplant', 'J Status je Jahr, fehlt = geplant');
  ok(B.aenderungErlaubt(2024) === false && fragen.length === 1 && /Bescheid/.test(fragen[0]), 'J Bescheid: Nachfrage, Nein lässt die Zelle stehen (E6)');
  ok(B.aenderungErlaubt(2023) === true && fragen.length === 1, 'J geplant: keine Nachfrage');
  const tax = lies('frontend/js/tax.js');
  const iU = tax.indexOf('function updateTaxOverride'), iA = tax.indexOf('DpJahresbuch.aenderungErlaubt(year)', iU), iS = tax.indexOf('_setYearOverride(year, field, val)', iU);
  ok(iU > 0 && iA > iU && iS > iA, 'J tax.js fragt vor dem Ändern einer Zelle');
  ok(/add\('jahr', 'Jahresabgleich'.*o\.jahre/.test(lies('frontend/js/pilot-analyse-v4.js')), 'J Jahresbuch im Unterreiter Jahresabgleich (seit v3420, vorher „Jahre“)');
  ok(/k === '_jahre'/.test(lies('frontend/js/ankauf.js')) || /'_jahre'\) continue/.test(lies('frontend/js/ankauf.js')), 'J ankauf.js friert _jahre nicht ein');
  ok(!/(^|[^a-z])_jahre\b|DpJahresbuch/.test(lies('frontend/js/calc.js')), 'J calc.js liest das Jahresbuch nicht (Paket 5 wartet auf E4)');
  ok(/js\/jahresbuch\.js\?v=/.test(lies('frontend/index.html')), 'J index.html lädt jahresbuch.js');
}

/* ── G ── Verlaufsgrafik (v3364, jahresbuch-grafik.js) */
{
  const c3 = kontext();
  vm.runInContext(lies('frontend/js/jahresbuch-grafik.js'), c3);
  const Gr = c3.DpJahresbuchGrafik;
  const d = { heute: 2026, ereignisse: [{ jahr: 2023, monat: 7, art: 'erhoehung', text: 'Mieterhöhung' }, { jahr: 2024, monat: 3, art: 'zielbild', kurz: 'neues Zielbild', text: 'Wechsel' }], jahre: [] };
  for (let y = 2021; y <= 2029; y++) d.jahre.push({ jahr: y, miete_plan: 9600 + (y - 2021) * 200, miete_ist: y <= 2025 ? 9600 + (y - 2021) * 250 : null, miete_proj: y >= 2026 ? 10800 : null, ziel_j: y < 2024 ? 12000 : 13200, cf_plan: 1500, cf_ist: y <= 2025 ? (y === 2022 ? -350 : 1200) : null });
  const svg = Gr.svg(d);
  ok(/Kaltmiete je Jahr/.test(svg) && /Cashflow vor Steuer je Jahr/.test(svg), 'G zwei Bilder über derselben Jahresachse');
  ok((svg.match(/stroke:var\(--jbg-flaeche/g) || []).length === 5, 'G fünf gefüllte Ist-Punkte (2021-2025)');
  ok((svg.match(/fill:var\(--jbg-flaeche, #FDFCFA\);stroke:var\(--wl-c9a84c/g) || []).length === 4, 'G vier hohle Punkte der Projektion (2026-2029)');
  ok((svg.match(/data-jbg-i=/g) || []).length === 9, 'G Trefferflächen je Jahr für das Kästchen');
  const ohneToken = (lies('frontend/js/jahresbuch-grafik.js') + lies('frontend/js/jahresbuch.js') + lies('frontend/js/zielbild-fassungen.js') + lies('frontend/js/mieterhoehungen.js')).replace(/var\(--wl-c9a84c, ?#C9A84C\)/g, '').replace(/var\(--wl-b8932f, ?#b8932f\)/g, '');
  ok(!/#C9A84C|#E8CC7A|#b8932f/i.test(ohneToken), 'G Gold nur über var(--wl-c9a84c) (gold-audit)');
  ok(Gr.svg({ jahre: [d.jahre[0]] }) === '', 'G mit einem Jahr kein Bild');
  ok(/data-dp-jb-grafik/.test(lies('frontend/js/jahresbuch.js')) && /js\/jahresbuch-grafik\.js\?v=/.test(lies('frontend/index.html')), 'G eingebaut im Unterreiter Jahre');
}

/* ── V · v3366 (E4): vergangene Jahre mit der echten Miete, ab heute fortgeschrieben ── */
{
  const q = [{ liste: [{ datum: '2025-04-01', art: '558', von: 850, auf: 900 }], heute: 900 }];
  const j = (y) => Math.round(900 * 12 * E.jahresFaktor(q, y));
  ok(j(2023) === 10200, 'V Kauf 2023 mit 850 €: 2023 = 10.200 € (' + j(2023) + ')');
  ok(j(2025) === 10650, 'V 2025: drei Monate 850, neun Monate 900 = 10.650 € (' + j(2025) + ')');
  ok(j(2026) === 10800, 'V 2026 = heutige Miete 10.800 €');
  const ohne = [{ liste: [], heute: 900, letzte: '2025-04-01', betrag: 50 }];
  ok(Math.round(900 * 12 * E.jahresFaktor(ohne, 2024)) === 10200, 'V ohne Liste: Letzte Erhöhung und um aus dem Reiter Miete');
  ok(E.jahresFaktor([{ liste: [], heute: 900 }], 2023) === 1, 'V ohne jede Angabe: heutige Miete, nichts erfunden');
  ok(E.jahresFaktor([{ liste: [{ datum: '2025-04-01', art: '558', auf: 900 }], heute: 900 }], 2024) === 1, 'V Eintrag ohne bisherige Miete: davor die heutige');
  const zwei = [{ liste: [], heute: 500 }, { liste: [{ datum: '2025-01-01', art: '558', von: 400, auf: 500 }], heute: 500 }];
  ok(Math.abs(E.jahresFaktor(zwei, 2024) - 0.9) < 1e-9, 'V zwei Wohnungen: Faktor auf die Summe (900/1000)');
  const me = lies('frontend/js/mietentwicklung.js');
  ok(/function bestandVersatz/.test(me) && /_istJahrFaktor\(y\)/.test(me) && /return _planFaktor\(by \+ y\)/.test(me) && /factorRoh\(y\) \/ f0/.test(me), 'V factor(): vor heute Ist (v4037 Ist-Miete oder Mieterhöhungen), ab heute fortgeschrieben');
  ok(/DealPilotAnkaufAnsicht/.test(me.slice(me.indexOf('function bestandVersatz'), me.indexOf('function bestandVersatz') + 600)), 'V Ankauf-Ansicht rechnet unverändert');
  const tx = lies('frontend/js/tax.js'), ca = lies('frontend/js/calc.js');
  ok(/MietEntwicklung\.factor\(y\)/.test(tx) && /MietEntwicklung\.factor\(y\)/.test(ca), 'V Projektion und Steuer lesen dieselbe Kurve');
}

console.log(`jahresbuch-pruefen (v3362, v3363, v3364, v3366): ${gruen} von ${gruen + rot} ok`);
process.exit(rot ? 1 : 0);
