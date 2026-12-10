#!/usr/bin/env node
/* tools/mietpotenzial-pruefen.mjs · v3075 — Prüfstrecke „zulässige Miete nach 3 Jahren"

   Marcel 02.11.2026 (P1.1–P1.3): der Quick-Check zeigt die rechtlich zulässige
   Bestandsmiete nach drei Jahren und einen zweistufigen Zielkaufpreis. Die Regeln
   liegen seit v3075 in frontend/js/mietpotenzial-kern.js; potenzial.js ruft sie auf.

   Geprüft an den ECHTEN Dateien (vm, Uhr fest auf 28.10.2026 wie
   tools/mieterhoehung-termine-pruefen.mjs):
     A  Marcels Beispiel: 180.000 €, NKM 10.800 €/J., Ziel 8 %
        -> heute 135.000 €, mit zulässiger Miete 162.000 € (Kappung 20 %) / 155.250 € (15 %)
     B  zulaessig(): Kappung, Vergleichsmiete, an der Vergleichsmiete, ohne Vergleichsmiete,
        Staffel, Sperrfrist; Angebotsmiete geht nie ein
     C  neuvermietung(): eigene Zeile, Mietpreisbremse 110 %
     D  kappungAus()/mietpreisbremseAus(): AGS und Ortsname
     E  potenzial.js = Kern: sollFuer, kappung, mietpreisbremse, mhTermine über ein Raster
        (Prüfsumme eingefroren; mit --alt=<alte potenzial.js> Fall für Fall gegen den alten Stand)
     F  dealscore.js: Mietpotenzial-Bonus (statt nie erreichbarem mstg 1,5), Zustand-Grenze,
        Haupt-App unverändert; Benchmark Fall D nicht mehr „Sehr gut"
     G  qc-heuristik.js kategorien(): der Rechenweg nennt die Kurven, die die Punkte vergeben
     K  v3246 · Mietspiegel (Eingabe/Register, oberer Spannenwert, Schalter ms_wahl), veraltet/einfach/qualifiziert,
        Schätzung Angebotsmiete minus Abschlag nach Marktlage (22/10/5 %, Berlin-Warnung), eigene Soll gekappt
     J  v3244 · § 558 nur, wo § 558 gilt: Staffel/Index/Gewerbe -> § 558-Anteil = Ist, die eigene Soll-Angabe
        ist ein eigener Posten (teil558/teilVertrag); Vergleichsmiete eigene -> amtliche (qualifizierter
        Mietspiegel geht jeder Marktmiete vor) -> Marktmiete markiert; me_soll zählt nicht mehr
     L  v3250 · Mietspiegel-Verzeichnis: Route-Funktion mietspiegelFuer() (Detmold qualifiziert, ohne Satz der Weg),
        Anzeige mietspiegelRegister() (qualifiziert/veraltet/keiner/unklar/fehlt), Register füllt Art/Stand/Link,
        Eingabe schlägt Register, keiner/ohne Werte -> keine Mietspiegel-Rechnung, fremde Gemeinde ignoriert
     N  v3266 · DealPilot-Näherung (Zensus-Bestandsmiete, kalibriert an freien Mietspiegeln): Route nur ohne verwendbare
        Werte; Rangfolge nach amtlicher Mietpreisübersicht, vor der Schätzung aus Angebotsmieten; nie gegen eigene Eingabe;
        Hinweis bei Speicherverbot/Rechtevorbehalt (#ms-hinweis, Platzhalter der ms_*-Felder)
   RC=0 sauber, RC=1 Abweichung. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = (d) => path.join(WURZEL, 'frontend/js', d);
const ARG = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true]; }));

let fehler = 0, n = 0;
function gleich(name, ist, soll) {
  n++;
  const ok = JSON.stringify(ist) === JSON.stringify(soll);
  if (!ok) { fehler++; console.log('  FEHLER ' + name + ': ist ' + JSON.stringify(ist) + ', soll ' + JSON.stringify(soll)); }
}
function wahr(name, b) { gleich(name, !!b, true); }
const rund = (x) => Math.round(x);

/* ── vm-Fenster, Uhr fest 28.10.2026 ─────────────────────────────────── */
const ECHT = Date;
class FestDate extends ECHT {
  constructor(...a) { if (a.length) super(...a); else super(2026, 9, 28, 12, 0, 0); }
  static now() { return new ECHT(2026, 9, 28, 12, 0, 0).getTime(); }
}
const KAPP = JSON.parse(fs.readFileSync(JS('data/kappungsgrenzen.json'), 'utf8'));
function fenster(feld) {
  const F = feld || {};
  const el = (id) => (id in F ? { value: F[id] } : null);
  const f = {
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    localStorage: { getItem() { return null; }, setItem() {} },
    setTimeout() {}, clearTimeout() {}, innerWidth: 1280,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(JSON.stringify(KAPP))) })
  };
  f.window = f; f.self = f;
  f.document = { readyState: 'complete', addEventListener() {}, getElementById: el, querySelector: () => null,
    querySelectorAll() { return []; }, createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; },
    head: { appendChild() {} }, body: { appendChild() {} } };
  return vm.createContext(Object.assign(f, { Date: FestDate, console, Math, JSON, Number, String, Object, Array, isFinite, parseFloat, parseInt, RegExp, Promise }));
}
function lade(ctx, datei, name) { vm.runInContext(fs.readFileSync(datei, 'utf8'), ctx, { filename: name || path.basename(datei) }); }

const cK = fenster(); lade(cK, JS('mietpotenzial-kern.js'));
const K = cK.DpMietpotenzial;
if (!K || !K.zulaessig) { console.log('ABBRUCH: DpMietpotenzial fehlt'); process.exit(2); }
const cH = fenster(); lade(cH, JS('dscr-engine.js')); lade(cH, JS('deal-kpis.js')); lade(cH, JS('score-tiers.js')); lade(cH, JS('qc-heuristik.js')); lade(cH, JS('dealscore.js'));
const H = cH.QcHeuristik, DS = cH.DealScore, DK = cH.DealKpis, ST = cH.ScoreTier;
const HEUTE = '2026-10';

/* ── A · Marcels Beispiel ────────────────────────────────────────────── */
for (const [k, soll3] of [[20, 162000], [15, 155250]]) {
  const z = K.zulaessig({ ist: 900, wfl: 0, kappung_pct: k, heute: HEUTE });
  gleich('A zulässige Miete ' + k + ' % (Monat)', z.miete_monat, 900 * (1 + k / 100));
  gleich('A Grenze ' + k + ' %', z.grund, 'kappung');
  const zk = H.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, nkmZul: z.miete_monat, zielBmr: 8, cfMon: 132 });
  gleich('A Zielkaufpreis heute (8 %)', rund(zk.heute), 135000);
  gleich('A Zielkaufpreis mit zulässiger Miete (' + k + ' %)', rund(zk.nach3), soll3);
  gleich('A Nachlass heute', rund(zk.nachlass_heute), 45000);
  gleich('A Nachlass nach 3 J. (' + k + ' %)', rund(zk.nachlass_3j), 180000 - soll3);
  gleich('A Bruttorendite heute 6,0 %', Math.round(zk.bmr_heute * 10) / 10, 6);
  gleich('A Bruttorendite nach 3 J. (' + k + ' %)', Math.round(zk.bmr_3j * 10) / 10, k === 20 ? 7.2 : 6.9);
}
/* Marcels ursprüngliche 168.750 € (13.500 € NKM) sind mit der Kappung NICHT erreichbar */
gleich('A 13.500 € NKM übersteigt jede Kappung', K.zulaessig({ ist: 900, wfl: 0, kappung_pct: 20, heute: HEUTE }).miete_jahr < 13500, true);
/* Sanierung zählt zur Gesamtinvestition */
gleich('A mit 20.000 € Sanierung: heute 115.000 €', rund(H.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, zielBmr: 8, cfMon: 132, san: 20000 }).heute), 115000);
/* der Marktwert deckelt auch die zweite Stufe */
gleich('A Marktwert 150.000 deckelt die zweite Stufe', rund(H.zielKaufpreisZweistufig({ kp: 180000, nkm: 900, nkmZul: 1080, zielBmr: 8, cfMon: 132, marktwert: 150000 }).nach3), 150000);
/* bisherige Aufrufer ohne san: zielKaufpreis unverändert */
gleich('A zielKaufpreis ohne san unverändert', rund(H.zielKaufpreis({ kp: 180000, nkm: 900, zielBmr: 8, cfMon: 132 })), 135000);

/* ── B · zulaessig() ─────────────────────────────────────────────────── */
let z = K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 10, kappung_pct: 15, heute: HEUTE });
gleich('B1 Kappung bindet (575 < 600)', [z.miete_monat, z.grund], [575, 'kappung']);
z = K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 9, kappung_pct: 20, heute: HEUTE });
gleich('B2 Vergleichsmiete bindet (540 < 600)', [z.miete_monat, z.grund], [540, 'vergleichsmiete']);
z = K.zulaessig({ ist: 650, wfl: 60, vgl_qm: 10, kappung_pct: 20, heute: HEUTE });
gleich('B3 schon über der Vergleichsmiete: bleibt bei Ist', [z.miete_monat, z.grund, z.plus_pct], [650, 'vergleichsmiete_erreicht', 0]);
z = K.zulaessig({ ist: 500, wfl: 60, kappung_pct: 20, heute: HEUTE });
gleich('B4 ohne Vergleichsmiete: Kappung mit Hinweis', [z.miete_monat, z.grund, z.vgl_fehlt], [600, 'kappung', true]);
z = K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 12, kappung_pct: 20, mv_art: 'staffel', heute: HEUTE });
gleich('B5 Staffelmiete: kein § 558', [z.miete_monat, z.grund], [500, 'vertrag']);
z = K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 12, kappung_pct: 20, letzte: '2026-01', heute: HEUTE });
gleich('B6 Sperrfrist: verlangbar 01/2027, wirksam 04/2027, Höhe unverändert', [z.miete_monat, z.sperrfrist, z.termine.verlangbar_ab, z.termine.wirksam_ab], [600, true, '2027-01', '2027-04']);
wahr('B6 Termintext nennt die Sperrfrist', /Sperrfrist/.test(z.termin_text));
z = K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 12, kappung_pct: 20, heute: HEUTE });
gleich('B7 ohne letzte Erhöhung: Hinweis Sperrfrist ungeprüft', z.hinweise.length, 1);
gleich('B8 nächste Erhöhung = sollFuer', [z.naechste.miete, z.naechste.ab], [600, '2027-01']);
gleich('B9 Kappung außerhalb 15/20 -> Gesetz 20 %', K.zulaessig({ ist: 500, wfl: 60, kappung_pct: 30, heute: HEUTE }).kappung_pct, 20);
/* Angebotsmiete ist kein Parameter von zulaessig(): ein Feld `markt_qm` ändert nichts */
gleich('B10 Angebotsmiete wird ignoriert', K.zulaessig({ ist: 500, wfl: 60, vgl_qm: 9, kappung_pct: 20, markt_qm: 14, heute: HEUTE }).miete_monat, 540);

/* ── C · neuvermietung() ─────────────────────────────────────────────── */
let nv = K.neuvermietung({ markt_qm: 14, wfl: 60, vgl_qm: 10, bremse: { gilt: true } });
gleich('C1 Bremse: höchstens 11,00 €/m²', [nv.qm, nv.gedeckelt, nv.monat], [11, true, 660]);
nv = K.neuvermietung({ markt_qm: 14, wfl: 60, vgl_qm: 10, bremse: { gilt: false } });
gleich('C2 ohne Bremse: Marktmiete', [nv.qm, nv.gedeckelt], [14, false]);
nv = K.neuvermietung({ markt_qm: 14, wfl: 60, bremse: { gilt: true } });
gleich('C3 Bremse ohne Vergleichsmiete: ungeprüft gekennzeichnet', [nv.qm, nv.ungeprueft], [14, true]);
gleich('C4 ohne Marktmiete: keine Zeile', K.neuvermietung({ wfl: 60 }), null);

/* ── C5–C10 · v3130 · N115 · zielmieteVorschlag(): Vorschlag je Wohnung, Deckel aus neuvermietung() ── */
let zv = K.zielmieteVorschlag({ wfl: 60, basis_qm: 12.4, vgl_qm: 10, bremse: { gilt: true }, vermietet: true });
gleich('C5 Bremse deckelt den Vorschlag auf 11,00 €/m²', [zv.qm, zv.monat, zv.gedeckelt, zv.basis_qm], [11, 660, true, 12.4]);
wahr('C5 laufender Vertrag: Hinweis Kappung und § 559', /§ 558/.test(zv.bestand) && /§ 559/.test(zv.bestand));
zv = K.zielmieteVorschlag({ wfl: 72.5, basis_qm: 9.87, bremse: { gilt: false }, vermietet: false });
gleich('C6 ohne Bremse: Marktmiete, leer = ab Neuvermietung', [zv.qm, zv.monat, zv.gedeckelt, /Neuvermietung/.test(zv.bestand)], [9.87, 715.58, false, true]);
gleich('C7 ohne Marktmiete: fehlt', K.zielmieteVorschlag({ wfl: 60, bremse: { gilt: true } }), { fehlt: 'marktmiete' });
gleich('C8 Gewerbe: kein Vorschlag', K.zielmieteVorschlag({ wfl: 60, basis_qm: 12, art: 'gewerbe' }), null);
zv = K.zielmieteVorschlag({ wfl: 60, basis_qm: 12, bremse: { gilt: true } });
gleich('C9 Bremse ohne Vergleichsmiete: ungeprüft, nicht gedeckelt', [zv.qm, zv.ungeprueft], [12, true]);
gleich('C10 ohne Fläche: kein Vorschlag', K.zielmieteVorschlag({ basis_qm: 12 }), null);

/* ── D · Kappung und Bremse aus der Liste ────────────────────────────── */
const OPT = { heute: '2026-10-28' };
gleich('D1 Aachen per AGS: 15 %', [K.kappungAus(KAPP, { ags: '05334002' }, OPT).pct, K.kappungAus(KAPP, { ags: '05334002' }, OPT).herkunft], [15, 'verordnung']);
gleich('D2 Aachen per Ortsname: 15 %', [K.kappungAus(KAPP, { land: 'NW', ort: 'Aachen' }, OPT).pct, K.kappungAus(KAPP, { land: 'NW', ort: 'Aachen' }, OPT).zuordnung], [15, 'ortsname']);
wahr('D2 Text nennt die Zuordnung über den Ortsnamen', /Ortsnamen/.test(K.kappungAus(KAPP, { land: 'NW', ort: 'Aachen' }, OPT).text));
gleich('D3 Hüllhorst (nicht gelistet): 20 % Gesetz', [K.kappungAus(KAPP, { land: 'NW', ort: 'Hüllhorst' }, OPT).pct, K.kappungAus(KAPP, { land: 'NW', ort: 'Hüllhorst' }, OPT).herkunft], [20, 'gesetz']);
gleich('D4 eigene Angabe 15 % geht vor', K.kappungAus(KAPP, { land: 'NW', ort: 'Hüllhorst' }, { eigen_pct: 15 }).herkunft, 'eigen');
gleich('D5 ohne Liste: Auffang 20 %, prüfen', [K.kappungAus(null, { land: 'NW', ort: 'Aachen' }).pct, K.kappungAus(null, {}).pruefen], [20, true]);
gleich('D6 ohne Ort: Gemeinde nicht ermittelt', /Gemeinde noch nicht ermittelt/.test(K.kappungAus(KAPP, { land: 'NW' }).text), true);
gleich('D7 Bremse Aachen per Ortsname', K.mietpreisbremseAus(KAPP, { land: 'NW', ort: 'Aachen' }, OPT).gilt, true);
gleich('D8 Bremse Hüllhorst', K.mietpreisbremseAus(KAPP, { land: 'NW', ort: 'Hüllhorst' }, OPT).gilt, false);
const koeln = K.kappungAus(KAPP, { land: 'NW', ort: 'Köln' }, OPT);
gleich('D9 Köln (Umlaut) per Ortsname', koeln.pct, 15);

/* ── E · potenzial.js rechnet mit dem Kern - dieselben Ergebnisse wie vorher ── */
async function potenzialLaden(datei, mitKern) {
  const c = fenster();
  if (typeof mitKern === 'string') lade(c, path.resolve(mitKern), 'mietpotenzial-kern.js');   /* v3244 · --alt-kern */
  else if (mitKern) lade(c, JS('mietpotenzial-kern.js'));
  lade(c, datei, 'potenzial.js');
  await c.DpPotenzial.kappungLaden();
  return c.DpPotenzial;
}
const AGS = ['05334002', '05758016', '09162000', '11000000', '06412000', '99999999', '', '0533'];
function raster(P, mitListe) {
  const aus = [];
  const MASSN = [null, [{ id: 'bad', t: 'Bad', k: 12000, bewohnt: true }], [{ id: 'sonst', t: 'Fenster und Heizung', k: 10000, bewohnt: true, erh: 20 }], [{ id: 'renovierung', t: 'Renovierung', k: 3000, bewohnt: true }]];
  for (const ist of [0, 500, 820]) for (const vgl of [0, 8, 10, 14]) for (const kp of [15, 20]) for (const letzte of ['', '2024-01-01', '2025-03-01', '2026-01-01', '2026-09-01'])
    for (const betrag of ['', '50']) for (const soll of ['', '640']) for (const art of ['', 'staffel', 'index']) for (let mi = 0; mi < MASSN.length; mi++) {
      const e = { ist, wfl: 60, status: ist ? 'vermietet' : 'leer', vgl_qm: '', soll, soll_ab: soll ? '2027-05' : '', mv_art: art, mv_letzte_erhoehung: letzte, mv_letzte_erhoehung_betrag: betrag };
      if (MASSN[mi]) e.massnahmen = MASSN[mi];
      aus.push(P.sollFuer(e, { kapp: { pct: kp }, vgl_qm: vgl }));
    }
  /* Kappung und Bremse haengen an der Liste (kappungsgrenzen.json, eigener Erntestrang) - in der
     Pruefsumme nie (die Liste wird nachgeerntet), mit --alt Fall fuer Fall, sonst unten direkt gegen den Kern */
  if (mitListe) for (const ags of AGS) { aus.push(P.kappung(ags)); aus.push(P.mietpreisbremse(ags)); }
  for (const art of ['558', '559', '557b']) for (const letzte of [null, '2025-03', '2026-01', '2026-08']) for (const eig of [null, '2026-11', '2027-06'])
    aus.push(P.mhTermine({ art, letzte, wirksam_eigen: eig, heute: HEUTE }));
  return aus;
}
const P = await potenzialLaden(JS('potenzial.js'), true);
const neu = raster(P, false);
const SUMME = crypto.createHash('sha256').update(JSON.stringify(neu)).digest('hex');
/* Eingefroren am 02.11.2026 gegen den Stand VOR v3075 (git HEAD f376887a, potenzial.js ohne Kern):
   node tools/mietpotenzial-pruefen.mjs --alt=<alte potenzial.js> meldete alle Fälle gleich.
   v3244 (09.11.2026) · GEWOLLT GEÄNDERT: sollFuer() trägt bei Staffel-/Index-/Gewerbevertrag mit eigener
   Soll-Angabe zwei Felder mehr (vertrag_monat, vertrag_text) und die Herkunft „eigene Angabe (Staffelmiete,
   § 557a BGB)" statt „eigene Angabe". Gemessen mit --alt=<potenzial.js v3241> --alt-kern=<Kern v3241>: 1.280 von
   5.812 Fällen (mit Liste) anders = Ist 500/820 × Staffel/Index × Soll 640 × alle übrigen Achsen (2·2·320), JEDER
   nur in genau diesen drei Feldern.
   Die alte Summe bleibt als Gegenprobe E0: das Raster, um genau diese drei Felder zurückgebaut, muss sie
   weiter treffen - so ist bewiesen, dass sich sonst nichts bewegt hat.
   v3246 (09.11.2026) · GEWOLLT GEÄNDERT (Marcel: eigene Soll-Miete bei normalem Vertrag als § 558-Wert auf die
   Kappungsgrenze begrenzen): gemessen mit --alt=<potenzial.js v3245> --alt-kern=<Kern v3245>: 208 von 5.812 Fällen
   anders = Ist 500 × normaler Vertrag × Soll 640 über der Kappungsgrenze, JEDER nur in miete, herkunft, grenze,
   hinweise, eigen_soll, ueber_kappung (208) und umlage559 (48, wo Maßnahmen bewohnt umgelegt werden).
   E0 baut v3244 und v3246 zurück und trifft weiter die Summe v3075-v3241. */
const SUMME_V3075 = '852a5a0654d9af4af90892e410605866cf92a32fcd135ea2cea455d2c7496a1f';   /* 5796 Fälle, ohne Liste, Stand v3075-v3241 */
/* v7380 (10.12.2026) · GEWOLLT GEÄNDERT (Marcel: „Weniger kann es nicht werden“, Soll nie unter Ist): eine eigene Soll-Angabe unter der
   heutigen Miete zählt als heutige Miete. Gemessen mit --alt=<potenzial.js v7375> --alt-kern=<Kern v7375>: 960 von 5.812 Fällen anders =
   Ist 820 × eigene Soll 640 × alle übrigen Achsen (4 Vergleichsmieten · 2 Kappungen · 5 letzte · 2 Beträge · 3 Vertragsarten · 4 Maßnahmen),
   JEDER nur in miete, herkunft, hinweise, eigen_soll, unter_ist und (640 Fälle Staffel/Index) vertrag_monat. Ist 500 × Soll 640 liegt über
   Ist und bleibt unverändert. zurueck7380 baut genau das zurück, E0 trifft danach weiter die Summe v3075-v3241. */
const SUMME_SOLL = 'c0b5418ef3c7aaf12cdcad406970db4385aad8a0132c9afc12a61792cf6fc1ac';   /* 5796 Fälle, ohne Liste, seit v7380 (v3246-v7375: 6895c24a…, v3244-v3245: a9db170e…) */
gleich('E Raster ' + neu.length + ' Fälle: Prüfsumme seit v7380 (bei Abweichung: --alt=<alte potenzial.js> --alt-kern=<alter Kern>)', SUMME, SUMME_SOLL);
/* v3246 · eigene Soll über der Kappungsgrenze wird begrenzt: miete = Kappungsgrenze, dazu eigen_soll, ueber_kappung,
   grenze, (umlage559) und ein neuer Hinweistext. zurueck3246 baut genau das auf den Stand v3245 zurück. */
const zurueck3246 = (x) => {
  if (!x || typeof x !== 'object' || !('eigen_soll' in x)) return x;
  const y = Object.assign({}, x);
  y.miete = y.eigen_soll; y.herkunft = 'eigene Angabe'; y.grenze = null;
  delete y.eigen_soll; delete y.ueber_kappung; delete y.umlage559;
  y.hinweise = (y.hinweise || []).map((h) => { const m = /^eigene Soll-Miete .* liegt über der Kappungsgrenze \((\d+) % in 3 Jahren\)/.exec(h); return m ? 'liegt über der Kappungsgrenze (' + m[1] + ' % in 3 Jahren)' : h; });
  return y;
};
const zurueck3244 = (x) => {
  if (!x || typeof x !== 'object' || !('vertrag_monat' in x || 'vertrag_text' in x)) return x;
  const y = Object.assign({}, x); delete y.vertrag_monat; delete y.vertrag_text;
  if (/^eigene Angabe \(/.test(y.herkunft || '')) y.herkunft = 'eigene Angabe';
  return y;
};
/* v7380 · eigene Soll unter Ist → heutige Miete: miete = Ist, eigen_soll, unter_ist, Herkunft-Zusatz und ein Hinweis mehr. Rückbau auf v7375. */
const zurueck7380 = (x) => {
  if (!x || typeof x !== 'object' || x.unter_ist !== true) return x;
  const y = Object.assign({}, x);
  y.miete = y.eigen_soll; if (y.vertrag_monat != null) y.vertrag_monat = y.eigen_soll;
  y.herkunft = String(y.herkunft || '').replace(/, unter der heutigen Miete, gerechnet mit der heutigen Miete$/, '');
  y.hinweise = (y.hinweise || []).filter((h) => !/^eigene Soll-Miete .* liegt unter der heutigen Miete/.test(h));
  delete y.eigen_soll; delete y.unter_ist;
  return y;
};
const zurueck = (x) => zurueck3244(zurueck3246(zurueck7380(x)));
const SUMME_ZURUECK = crypto.createHash('sha256').update(JSON.stringify(neu.map(zurueck))).digest('hex');
gleich('E0 Gegenprobe: ohne die v3244- und v3246-Felder (zurückgebaut) dieselbe Summe wie v3075-v3241 (sonst hat sich mehr bewegt)', SUMME_ZURUECK, SUMME_V3075);
if (ARG.summe) console.log('Prüfsumme Raster: ' + SUMME + ' (' + neu.length + ' Fälle), zurückgebaut ' + SUMME_ZURUECK);
if (typeof ARG.alt === 'string') {
  const A = await potenzialLaden(path.resolve(ARG.alt), typeof ARG['alt-kern'] === 'string' ? ARG['alt-kern'] : false);
  const alt = raster(A, true), neuL = raster(P, true);
  let ab = 0;
  /* v3244 · Abweichungen nach Feldern zählen; erlaubt sind nur die v3244-Felder (vertrag_monat, vertrag_text, herkunft) und die v3246-Felder (miete, herkunft, grenze, hinweise, eigen_soll, ueber_kappung, umlage559 bei eigener Soll über der Kappung) */
  const felder = {}; let fremd = 0;
  alt.forEach((x, i) => {
    if (JSON.stringify(x) === JSON.stringify(neuL[i])) return;
    ab++;
    const y = neuL[i] || {}, ks = new Set(Object.keys(x || {}).concat(Object.keys(y)));
    ks.forEach((k) => { if (JSON.stringify((x || {})[k]) !== JSON.stringify(y[k])) felder[k] = (felder[k] || 0) + 1; });
    if (JSON.stringify(zurueck(x)) !== JSON.stringify(zurueck(y))) { fremd++; if (fremd <= 5) console.log('  ABWEICHUNG Fall ' + i + ':\n    alt ' + JSON.stringify(x) + '\n    neu ' + JSON.stringify(y)); }
  });
  console.log('  --alt: ' + ab + ' von ' + alt.length + ' Fällen anders, Felder: ' + JSON.stringify(felder));
  gleich('E --alt: ' + alt.length + ' Fälle gleich bis auf die v3244-, v3246- und v7380-Felder', fremd, 0);
}
for (const ags of AGS) {
  gleich('E kappung(' + (ags || 'leer') + ') = Kern', P.kappung(ags), JSON.parse(JSON.stringify(K.kappungAus(KAPP, { ags }))));
  gleich('E mietpreisbremse(' + (ags || 'leer') + ') = Kern', P.mietpreisbremse(ags), JSON.parse(JSON.stringify(K.mietpreisbremseAus(KAPP, { ags }))));
}
gleich('E sollFuer im Kern = potenzial.js (ohne Maßnahmen)', JSON.stringify(K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_letzte_erhoehung: '2025-03-01' }, { kapp: { pct: 20 }, vgl_qm: 10 })),
  JSON.stringify(P.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_letzte_erhoehung: '2025-03-01' }, { kapp: { pct: 20 }, vgl_qm: 10 })));

/* ── F · dealscore.js ────────────────────────────────────────────────── */
const basis = { kp: 200000, cf_m: 50, nmy: 3.5, ltv: 80, dscr: 1.3, wp_kpi: 0, darlehen: 160000 };
const pot = (K2) => DS.computeFromKpis(K2).breakdown.find((b) => b.key === 'potenzial').score;
gleich('F1 Quick-Check bisher (mstg 1,5): kein Bonus', pot(Object.assign({}, basis, { mstg: 1.5 })), 30);
gleich('F2 zulässig +20 %: +10', pot(Object.assign({}, basis, { miet_potenzial_pct: 20 })), 40);
gleich('F3 zulässig +15 %: +7,5', pot(Object.assign({}, basis, { miet_potenzial_pct: 15 })), 37.5);
gleich('F4 an der Vergleichsmiete (0 %): kein Bonus', pot(Object.assign({}, basis, { miet_potenzial_pct: 0 })), 30);
gleich('F5 Haupt-App unverändert: mstg 3 -> +10', pot(Object.assign({}, basis, { mstg: 3 })), 40);
gleich('F6 Haupt-App unverändert: mstg 1,5 -> 0', pot(Object.assign({}, basis, { mstg: 1.5 })), 30);
const gut = Object.assign({}, basis, { cf_m: 400, nmy: 6, ltv: 70, dscr: 1.8, wp_kpi: 20000 });
gleich('F7 ohne Zustand: Sehr gut bleibt', DS.computeFromKpis(gut).score >= 85, true);
gleich('F8 sanierungsbedürftig: höchstens 69', DS.computeFromKpis(Object.assign({}, gut, { zustand: 'stark_sanierungsbeduerftig' })).score, 69);
gleich('F9 Sanierung 30 % des KP: höchstens 69', DS.computeFromKpis(Object.assign({}, gut, { san: 60000 })).score, 69);
gleich('F10 Sanierung 12 % des KP: höchstens 84', DS.computeFromKpis(Object.assign({}, gut, { san: 24000 })).score, 84);
gleich('F11 Zustand normal/gut: keine Grenze', DS.computeFromKpis(Object.assign({}, gut, { zustand: 'normal' })).score, DS.computeFromKpis(gut).score);
wahr('F12 Grund steht in der Interpretation', /sanierungsbedürftig/.test(DS.computeFromKpis(Object.assign({}, gut, { zustand: 'stark_sanierungsbeduerftig' })).interpretation));
/* DSCR-Grenze (v3070) unverändert: niedrigere Grenze gewinnt */
gleich('F13 DSCR 0,85 + sanierungsbedürftig: 69 (beide)', DS.computeFromKpis(Object.assign({}, gut, { dscr: 0.85, zustand: 'stark_sanierungsbeduerftig' })).score <= 69, true);
gleich('F14 DSCR 0,7: 49 bleibt (DSCR-Grenze strenger)', DS.computeFromKpis(Object.assign({}, gut, { dscr: 0.7, zustand: 'stark_sanierungsbeduerftig' })).score <= 49, true);

/* Benchmark Fall D (design/Vorschläge/score-benchmark-p1.md): MFH Pirmasens, KP 300.000, NKM 2.600,
   400 m², stark sanierungsbedürftig, Sanierung 140.000 €, EK NK + 20 %, Marktwert 290.000, Vergleichsmiete
   6,30 €/m², Kappung 20 %. So, wie der Quick-Check rechnet (_dpPilotScore): Sanierung in der
   Gesamtinvestition, das Eigenkapital trägt sie nicht -> Darlehen. */
function fallD(mitP1, ekPlus) {
  const kp = 300000, knk = 0.105, san = mitP1 ? 140000 : 0, ek = 91500 + (ekPlus || 0), nkm = 2600;
  const gesamt = kp * (1 + knk) + san, d1 = Math.max(0, gesamt - ek);
  const k = DK.compute({ kp, nk: kp * knk, san, nkm, ze: 0, bwk_ul: 0, bwk_nul: 7800, d1, d1z: 3.8, d1t: 2, ek, svw: 0, afa: 0, grenz: 0, ekInklNkLtv: false });
  const zul = K.zulaessig({ ist: nkm, wfl: 400, vgl_qm: 6.3, kappung_pct: 20, heute: HEUTE });
  const r = DS.computeFromKpis(Object.assign({ kp, cf_m: k.cf_m, nmy: k.nmy, ltv: k.ltv, dscr: k.dscr, wp_kpi: 0, darlehen: d1 },
    mitP1 ? { miet_potenzial_pct: zul.plus_pct, zustand: 'stark_sanierungsbeduerftig', san } : { mstg: 1.5 }));
  return { score: r.score, stufe: ST.stufe(r.score).wort, ohne: r.score_ohne_deckel, deckel: r.deckel, nmy: k.nmy, dscr: k.dscr, cf: k.cf_m, ltv: k.ltv, zul };
}
const d0 = fallD(false), d1 = fallD(true);
gleich('F15 Fall D vor v3075: 86 Sehr gut (wie im Benchmark)', [d0.score, d0.stufe], [86, 'Sehr gut']);
wahr('F16 Fall D mit Zustand und Sanierung: nicht mehr „Sehr gut", höchstens Solide', d1.score <= 69);
/* Gegenprobe: traegt das Eigenkapital die Sanierung, bleiben Cashflow und DSCR stark - dann greift die Zustand-Grenze */
const d2 = fallD(true, 140000);
gleich('F17 Fall D, Sanierung aus Eigenkapital: Grenze 69 greift', [d2.score, d2.ohne > 69, /sanierungsbedürftig/.test(d2.deckel || '')], [69, true, true]);
if (ARG.v || ARG.fallD) {
  console.log('Fall D vorher: ' + d0.score + ' ' + d0.stufe + ' | nachher: ' + d1.score + ' ' + d1.stufe + ' (ohne Grenze ' + d1.ohne + ', Grenze: ' + d1.deckel + ')');
  console.log('  Sanierung aus Eigenkapital: ' + d2.score + ' (ohne Grenze ' + d2.ohne + ')');
  console.log('  NMR ' + d1.nmy.toFixed(2) + ' %, DSCR ' + d1.dscr.toFixed(2) + ', CF ' + Math.round(d1.cf) + ' €/Mon, LTV ' + d1.ltv.toFixed(1) + ' %, zulässige Miete +' + d1.zul.plus_pct.toFixed(1) + ' % (' + d1.zul.grund + ')');
}

/* ── G · Rechenwege der Kategorien ───────────────────────────────────── */
const kat = H.kategorien({ bmr: 6, nmr: 4, ekr: 5, cfMon: 100, dscr: 1.3, ltv: 85, bewirtPctNkm: 20, kp: 200000, wp: 10000, mietPotPct: 15 },
  { rendite: 67, cashflow: 75, risiko: 87, ltv: 62, potenzial: 52 });
const rw = Object.fromEntries(kat.map((k) => [k.id, k.rechenweg]));
wahr('G1 Rendite: NMR-Kurve 2 / 3,5 / 5 %', /2 % = 0 Pkt, 3,5 % = 50 Pkt, 5 % = 100 Pkt/.test(rw.rendite));
wahr('G1 Rendite: keine alte BMR/EKR-Gewichtung', !/Gewicht 40 %|Eigenkapitalrendite/.test(rw.rendite));
wahr('G2 Cashflow: −200 / 0 / +200', /−200 €\/Mon = 0 Pkt, 0 € = 50 Pkt, \+200 €\/Mon = 100 Pkt/.test(rw.cashflow));
wahr('G3 DSCR: 0,9 / 1,0 / 1,2 / 1,5', /0,9 und darunter = 0 Pkt, 1,0 = 60 Pkt, 1,2 = 80 Pkt, 1,5 und mehr = 100 Pkt/.test(rw.sicherheit));
wahr('G4 LTV linear, keine Stufen 30/60/80/90', /\(110 − LTV\) × 2,5/.test(rw.finanzierung) && !/ab 100 % → 30 Pkt/.test(rw.finanzierung));
wahr('G5 Potenzial statt Effizienz', kat.find((k) => k.id === 'bewirt').was === 'Potenzial' && /Wertpuffer/.test(rw.bewirt) && /\+7,50 Pkt/.test(rw.bewirt));
/* Gegenprobe: der Text nennt die Kurve, die die Punkte wirklich vergibt */
const pr = DS.computeFromKpis({ kp: 200000, cf_m: 0, nmy: 3.5, ltv: 90, dscr: 1.2, wp_kpi: 20000, miet_potenzial_pct: 20, darlehen: 1 }).breakdown;
const pb = Object.fromEntries(pr.map((b) => [b.key, Math.round(b.score)]));
gleich('G6 Stützstellen aus dem Text = Punkte des Kerns (CF 0 € = 50, NMR 3,5 % = 50, LTV 90 % = 50, DSCR 1,2 = 80, Puffer 10 % + 20 % Miete = 70)',
  [pb.cashflow, pb.rendite, pb.ltv, pb.risiko, pb.potenzial], [50, 50, 50, 80, 70]);

/* ── H · v3130 · N115 · Zielmiete-Vorschlag je Wohnung in potenzial.js (echte Datei, Kern darunter) ── */
async function vorschlagLauf(feld, extra) {
  const c = fenster(feld);
  if (extra) Object.assign(c, extra);   /* v3244 · z. B. _dpMarktdaten */
  const F = feld || {};
  c.document.getElementById = (id) => (id in F ? { value: F[id], addEventListener() {}, dispatchEvent() {} } : null);
  c._dpPotenzial = { ags: '05334002', plz: '52062' };   /* Aachen: Mietpreisbremse gilt (Liste) */
  lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
  await c.DpPotenzial.kappungLaden();
  return c.DpPotenzial;
}
const KARTE = (mm) => JSON.stringify({ card: Object.assign({ area: 300, bericht_datum: '01.11.2026' }, { mm }), fuer: { key: null } });
const EINH = [{ nr: '1', wfl: '60', ist: '480', status: 'vermietet' }, { nr: '2', wfl: '90', ist: '', status: 'leer' }, { nr: 'G', art: 'gewerbe', wfl: '80', ist: '900' }];
{
  /* Marktmiete Mitte 10,00, obere Spanne 12,00; Vergleichsmiete (Tab Miete) 10,00 -> Bremse 11,00 */
  const P = await vorschlagLauf({ plz: '52062', ds2_marktmiete: '10', _mb_state: KARTE({ med: 3000, high: 3600, qm: 10, q75_qm: 12 }) });
  const r = P.zielVorschlaege({ einheiten: EINH });
  gleich('H1 Grundlage obere Spanne 12,00, Mitte 10,00', [r.markt.qm, r.markt.mitte, r.markt.art], [12, 10, 'oben']);
  gleich('H2 Wohnung 1: gedeckelt auf 11,00 (Bremse), 660 €/Monat', [r.zeilen[0].v.qm, r.zeilen[0].v.monat, r.zeilen[0].v.gedeckelt], [11, 660, true]);
  gleich('H3 Gewerbe: kein Vorschlag', r.zeilen[2].v, null);
  wahr('H4 Herkunft ohne Quellennamen, mit Wohnungsgröße und Datum', /aktueller Marktdurchschnitt für Wohnungen um 75 m²/.test(r.markt.herkunft) && /01\.11\.2026/.test(r.markt.herkunft) && !/GeoMap|Scout|PriceHubble|Sprengnetter/i.test(r.markt.herkunft));
  const h = P.zielVorschlagHtml(r);
  wahr('H5 HTML: je Wohnung ein „übernehmen", dazu „alle 2 übernehmen"', (h.match(/data-zv="/g) || []).length === 2 && /alle 2 übernehmen/.test(h));
  wahr('H6 HTML: Hinweis Kappung § 558 und Umlage § 559, § 556d/§ 556f', /§ 558/.test(h) && /§ 559/.test(h) && /§ 556d/.test(h) && /§ 556f/.test(h));
  const r2 = P.zielVorschlaege({ einheiten: EINH.map((e, i) => i === 0 ? Object.assign({}, e, { ziel_qm: '11,00' }) : e) });
  wahr('H7 übernommene Wohnung zeigt „übernommen" statt Knopf', /übernommen<\/span>/.test(P.zielVorschlagHtml(r2)) && (P.zielVorschlagHtml(r2).match(/data-zv="/g) || []).length === 1);
}
{
  const P = await vorschlagLauf({ plz: '52062', _mb_state: '' });
  const r = P.zielVorschlaege({ einheiten: EINH });
  wahr('H8 ohne Marktbewertung: kein Vorschlag, Weg „Marktbewertung abrufen"', r.markt === null && /Marktbewertung abrufen/.test(P.zielVorschlagHtml(r)) && !/data-zv=/.test(P.zielVorschlagHtml(r)));
}
{
  /* ältere Karte ohne q75: high = Mitte × 1,1 ist keine gemessene Spanne -> Mitte */
  const P = await vorschlagLauf({ plz: '52062', _mb_state: KARTE({ med: 3000, high: 3300 }) });
  gleich('H9 alte Karte mit Ersatzspanne × 1,1: Mitte', [P.zielVorschlaege({ einheiten: EINH }).markt.qm, P.zielVorschlaege({ einheiten: EINH }).markt.art], [10, 'mitte']);
  const P2 = await vorschlagLauf({ plz: '52062', zb_markt_qm: '13,5', _mb_state: KARTE({ med: 3000, high: 3600, qm: 10, q75_qm: 12 }) });
  gleich('H10 eigene marktübliche Miete nach Modernisierung geht vor', [P2.zielVorschlaege({ einheiten: EINH }).markt.qm, P2.zielVorschlaege({ einheiten: EINH }).markt.art], [13.5, 'eigen']);
}

/* ── I · v3213 · W-6 · Ziel-Bruttomietrendite in Stufen (potenzial.js, Stufen als Parameter) ── */
{
  const P = await vorschlagLauf({ plz: '52062' });
  const ST = [{ jahr: 1, pct: 5 }, { jahr: 3, pct: 6 }];
  gleich('I1 vor der ersten Stufe (Jahr 0): kein Ziel', P.zielBmrAn(ST, 0), null);
  gleich('I2 Jahr 1 und 2: 5 %', [P.zielBmrAn(ST, 1).pct, P.zielBmrAn(ST, 2).pct], [5, 5]);
  gleich('I3 ab Jahr 3: 6 %', [P.zielBmrAn(ST, 3).pct, P.zielBmrAn(ST, 10).pct], [6, 6]);
  const r = JSON.parse(JSON.stringify(P.zielBmrPruefen(ST, 2024, [
    { k: 'ankauf', jahr: 2024, bmy: 4.5 }, { k: 'bestand', jahr: 2026, bmy: 5.2 }, { k: 'zielbild', jahr: 2027, bmy: 5.9 }, { k: 'mieterhoehung', jahr: null, bmy: 5.5 }])));
  gleich('I4 Ankauf 2024: keine Stufe, kein Urteil', [r.ankauf.ziel, r.ankauf.erreicht], [null, null]);
  gleich('I5 Bestand 2026 (Jahr 2): Ziel 5 %, 5,2 % erreicht', [r.bestand.ziel, r.bestand.erreicht], [5, true]);
  gleich('I6 Zielbild 2027 (Jahr 3): Ziel 6 %, 5,9 % nicht erreicht', [r.zielbild.ziel, r.zielbild.ziel_ab, r.zielbild.erreicht], [6, 3, false]);
  gleich('I7 Spalte ohne Jahr: keine Auswertung', r.mieterhoehung, undefined);
  gleich('I8 ohne Stufen oder ohne Kaufjahr: leer', [JSON.stringify(P.zielBmrPruefen([], 2024, [{ k: 'bestand', jahr: 2026, bmy: 5 }])), JSON.stringify(P.zielBmrPruefen(ST, null, [{ k: 'bestand', jahr: 2026, bmy: 5 }]))], ['{}', '{}']);
}

/* ── J · v3244 · § 558 nur, wo § 558 gilt; Vergleichsmiete ohne Angebotsniveau ─────────────────── */
{
  const ctx = { kapp: { pct: 20 }, vgl_qm: 12, heute: HEUTE };
  for (const [art, norm] of [['staffel', '557a'], ['index', '557b']]) {
    const s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 640, mv_art: art }, ctx);
    const v = K.teilVertrag(s, 500);
    gleich('J1 ' + art + ' mit eigener Soll 640: § 558-Anteil = Ist 500', K.teil558(s, 500), 500);
    gleich('J1 ' + art + ': Vertragsposten 640 (+140), Gesamt-Soll bleibt 640', [v.art, v.monat, v.plus, s.miete], [art, 640, 140, 640]);
    wahr('J1 ' + art + ': Norm ' + norm + ', Text nennt den Ausschluss', new RegExp(norm).test(v.norm) && /ausgeschlossen|keine Erhöhung bis zur Vergleichsmiete/.test(v.text));
    const o = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_art: art }, ctx);
    gleich('J2 ' + art + ' ohne eigene Soll: kein Posten-Betrag, § 558 = Ist', [K.teil558(o, 500), K.teilVertrag(o, 500).monat, o.miete], [500, null, null]);
  }
  const sg = K.sollFuer({ ist: 900, wfl: 80, status: 'vermietet', art: 'gewerbe', soll: 1000 }, ctx);
  gleich('J3 Gewerbe: § 558 = Ist, Posten 1.000', [K.teil558(sg, 900), K.teilVertrag(sg, 900).monat, K.teilVertrag(sg, 900).art], [900, 1000, 'gewerbe']);
  /* normale Wohnung: bis zur Vergleichsmiete bzw. Kappung, mit Umlage § 559 getrennt */
  let sw = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 9, heute: HEUTE });
  gleich('J4 Wohnung, Vergleichsmiete 9,00: § 558 bis 540', [K.teil558(sw, 500), K.teilVertrag(sw, 500), sw.grenze], [540, null, 'Vergleichsmiete']);
  sw = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 15 }, vgl_qm: 10, heute: HEUTE });
  gleich('J5 Wohnung, Kappung 15 %: § 558 bis 575', [K.teil558(sw, 500), sw.grenze], [575, 'Kappungsgrenze 15 %']);
  sw = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', mv_letzte_erhoehung: '2023-01-01', massnahmen: [{ id: 'bad', t: 'Bad', k: 12000, bewohnt: true }] }, { kapp: { pct: 20 }, vgl_qm: 9, heute: HEUTE });
  gleich('J6 mit Umlage § 559 80 €: § 558-Anteil ohne Umlage 540, Gesamt 620', [K.teil558(sw, 500), sw.miete], [540, 620]);

  /* potenzial.js: Rangfolge der Vergleichsmiete und die Stufe Mieterhöhung */
  const EIN = [{ nr: '1', wfl: '60', ist: '500', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' },
               { nr: '2', wfl: '60', ist: '500', status: 'vermietet', soll: '640', mv_art: 'staffel' }];
  const MS_Q = { vergleichsmiete: { qm: 9, art: 'mietspiegel_qualifiziert', quelle: 'Mietspiegel Musterstadt 2025' } };
  const MS_A = { vergleichsmiete: { qm: 9, art: 'mietpreisuebersicht', quelle: 'Gutachterausschuss Muster', datum: '2026-10-01' } };
  let P = await vorschlagLauf({ plz: '52062', me_soll: '20' }, { _dpMarktdaten: MS_Q });
  let m = P.modell({ einheiten: EIN });
  wahr('J7 qualifizierter Mietspiegel: Vergleichsmiete 9,00, Herkunft sagt es', m.vgl.qm === 9 && m.vgl.qualifiziert === true && /qualifizierter Mietspiegel/.test(m.vgl.herkunft));
  const k = m.kappung.pct, z1 = Math.min(540, 500 * (1 + k / 100));
  gleich('J8 Wohnung 1: § 558 bis Mietspiegel/Kappung (' + z1 + '), me_soll 20,00 wirkt nicht', P.soll558(m.wohnungen[0]), z1);
  gleich('J9 Staffelwohnung: § 558 = Ist, Posten 640', [P.soll558(m.wohnungen[1]), P.sollVertrag(m.wohnungen[1]).monat], [500, 640]);
  gleich('J10 Stufe Mieterhöhung: § 558 plus Vertrag, getrennt ausgewiesen',
    [m.stufen.mieterhoehung.miete_m, m.stufen.mieterhoehung.plus558_m, m.stufen.mieterhoehung.vertrag_m], [z1 + 640, z1 - 500, 140]);
  wahr('J11 Zielbild behält die Staffel (Gesamt-Soll nicht still kleiner)', m.stufen.zielbild == null || m.stufen.zielbild.miete_m >= z1 + 640 - 0.01);
  P = await vorschlagLauf({ plz: '52062', ds2_marktmiete: '14' }, { _dpMarktdaten: MS_Q });
  m = P.modell({ einheiten: EIN });
  gleich('J12 qualifizierter Mietspiegel + Marktmiete 14,00: es gilt der Mietspiegel, kein Angebotswert', [m.vgl.qm, !!m.vgl.marktmiete], [9, false]);
  P = await vorschlagLauf({ plz: '52062', ds2_marktmiete: '14' }, { _dpMarktdaten: MS_A });
  m = P.modell({ einheiten: EIN });
  wahr('J13 amtliche Mietpreisübersicht geht der Marktmiete vor, mit Stand', m.vgl.qm === 9 && /Mietpreisübersicht/.test(m.vgl.herkunft) && /01\.10\.2026/.test(m.vgl.herkunft));
  P = await vorschlagLauf({ plz: '52062', me_soll: '20' });
  m = P.modell({ einheiten: EIN });
  gleich('J14 nur me_soll (Einheiten-Soll im Tab Miete): keine Vergleichsmiete, § 558 = Ist', [m.vgl.qm, P.soll558(m.wohnungen[0])], [0, 500]);
  P = await vorschlagLauf({ plz: '52062', me_soll: '20', ds2_marktmiete: '10' });
  m = P.modell({ einheiten: EIN });
  wahr('J15 ohne amtliche Quelle: Marktmiete nur als markierte Schätzung (v3246: ohne Abschlagsatz im Fenster unverändert 10,00, „Abschlag nicht bekannt“)', m.vgl.qm === 10 && m.vgl.marktmiete === true && /Schätzung aus Angebotsmieten, Abschlag nicht bekannt/.test(m.vgl.herkunft));
  P = await vorschlagLauf({ plz: '52062', zb_vgl_qm: '8' }, { _dpMarktdaten: MS_Q });
  m = P.modell({ einheiten: EIN });
  gleich('J16 eigene Vergleichsmiete geht vor', [m.vgl.qm, m.vgl.art], [8, 'eigen']);
  P = await vorschlagLauf({ plz: '52062' }, { _dpMarktdaten: Object.assign({ fuer: 'a' }, MS_Q), _currentObjKey: 'b' });
  gleich('J17 Marktdaten eines anderen Objekts zählen nicht', P.modell({ einheiten: EIN }).vgl.qm, 0);
}

/* ── K · v3246 · Mietspiegel mit Spanne, Schätzung aus Angebotsmieten nach Marktlage, eigene Soll gekappt ── */
{
  /* der Abschlag kommt aus der ECHTEN config.js (Objektliteral mieteAngebotAbschlag, ohne den Rest der Datei) */
  const cfgText = fs.readFileSync(JS('config.js'), 'utf8').replace(/\r\n/g, '\n');
  const cm = /\n    mieteAngebotAbschlag: (\{[\s\S]*?\n    \}),/.exec(cfgText);
  wahr('K0 config.js führt mieteAngebotAbschlag', !!cm);
  const ABS = cm ? vm.runInNewContext('(' + cm[1] + ')') : { stufen: {} };
  gleich('K0 Stufen 22 / 10 / 5 (Recherche 09.11.2026)', [ABS.stufen.angespannt, ABS.stufen.mittel, ABS.stufen.entspannt], [22, 10, 5]);
  const CFG = { DealPilotConfig: { mieteAngebotAbschlag: ABS } };
  async function lauf(feld, extra, ags) {
    const c = fenster(feld);
    Object.assign(c, CFG, extra || {});
    const F = feld || {};
    c.document.getElementById = (id) => (id in F ? { value: F[id], addEventListener() {}, dispatchEvent() {} } : null);
    c._dpPotenzial = { ags: ags || '05334002', plz: F.plz || '52062' };   /* agsJetzt() verlangt dieselbe PLZ */
    lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    return c.DpPotenzial;
  }
  const H26 = '2026-10';
  /* Kern: Struktur und Wert */
  const MSQ = { art: 'qualifiziert', unten: '6,80', mittel: '7,60', oben: '8,40', stand: '2025-03' };
  const msq = K.mietspiegelAus(null, MSQ);
  gleich('K1 Struktur aus der Eingabe', [msq.art, msq.unten, msq.mittel, msq.oben, msq.stand, msq.gueltig_bis, msq.quelle], ['qualifiziert', 6.8, 7.6, 8.4, '2025-03', '2027-03', 'eingabe']);
  wahr('K1 Herkunft „Mietspiegel (eigene Eingabe aus dem Mietspiegel der Stadt)“', msq.herkunft === 'Mietspiegel (eigene Eingabe aus dem Mietspiegel der Stadt)');
  let w = K.mietspiegelWert(msq, 'oben', H26);
  gleich('K2 Standard oben: 8,40, qualifiziert gültig', [w.qm, w.genutzt, w.qualifiziert, w.veraltet], [8.4, 'oben', true, false]);
  wahr('K2 Hinweis oberer Spannenwert + § 558a Abs. 3', w.hinweise.some((h) => /obere Spannenwert trägt nur, wenn Ausstattung und Merkmale/.test(h) && /sonst Mittelwert/.test(h)) && w.hinweise.some((h) => /§ 558a Abs\. 3/.test(h) && /Gutachten oder Vergleichswohnungen/.test(h)));
  w = K.mietspiegelWert(msq, 'mittel', H26);
  gleich('K3 Schalter Mittelwert: 7,60, kein Oben-Hinweis', [w.qm, w.hinweise.some((h) => /oberer Spannenwert/.test(h))], [7.6, false]);
  gleich('K3 Schalter Unterwert: 6,80', K.mietspiegelWert(msq, 'unten', H26).qm, 6.8);
  gleich('K3 Mittelwert fehlt: nächster Wert unten, gesagt', [K.mietspiegelWert(K.mietspiegelAus(null, { art: 'einfach', unten: 7, oben: 9 }), 'mittel', H26).qm,
    K.mietspiegelWert(K.mietspiegelAus(null, { art: 'einfach', unten: 7, oben: 9 }), 'mittel', H26).hinweise.some((h) => /eingetragen nur der unterer Spannenwert/.test(h))], [7, true]);
  w = K.mietspiegelWert(K.mietspiegelAus(null, Object.assign({}, MSQ, { stand: '2024-05' })), 'oben', H26);
  gleich('K4 qualifiziert, Stand 05/2024 (älter als 2 Jahre): veraltet, keine Vermutung', [w.veraltet, w.qualifiziert, w.qm], [true, false, 8.4]);
  wahr('K4 Hinweis „veraltet, nur noch Indiz“ mit § 558d', w.hinweise.some((h) => /veraltet, nur noch Indiz/.test(h) && /§ 558d Abs\. 2 und 3/.test(h)) && /veraltet/.test(w.herkunft));
  w = K.mietspiegelWert(K.mietspiegelAus(null, Object.assign({}, MSQ, { stand: '' })), 'oben', H26);
  wahr('K4 qualifiziert ohne Stand: Hinweis Stand fehlt', w.hinweise.some((h) => /Stand des Mietspiegels fehlt/.test(h)) && w.qualifiziert === false);
  w = K.mietspiegelWert(K.mietspiegelAus(null, { art: 'einfach', unten: 7, mittel: 7.5, oben: 8, stand: '05/2026' }), 'oben', H26);
  wahr('K5 einfacher Mietspiegel: Hinweis drei Vergleichswohnungen § 558a Abs. 2 Nr. 4', w.hinweise.some((h) => /mit drei Vergleichswohnungen absichern \(§ 558a Abs\. 2 Nr\. 4 BGB\)/.test(h)) && w.qualifiziert === false && w.stand === '2026-05');
  /* Register füllt dieselbe Struktur; die Eingabe geht vor, die Vermutungsfrist des Registers gilt nur für denselben Stand */
  const REG = { art: 'qualifiziert', stand: '2025-03', vermutung_bis: '2026-12-31', url: 'https://example.org/ms' };
  gleich('K6 Register ohne Werte + Eingabe: Werte der Eingabe, Frist und Link vom Register', [K.mietspiegelAus(REG, { unten: 6, oben: 8 }).gueltig_bis, K.mietspiegelAus(REG, { unten: 6, oben: 8 }).url, K.mietspiegelAus(REG, { unten: 6, oben: 8 }).art], ['2026-12', 'https://example.org/ms', 'qualifiziert']);
  gleich('K6 Register ohne Werte allein: kein Mietspiegelwert', K.mietspiegelAus(REG, {}), null);
  gleich('K6 Register mit Werten: Herkunft Register', K.mietspiegelAus(Object.assign({ unten: 6, mittel: 7, oben: 8 }, REG), {}).quelle, 'register');
  gleich('K6 Register „keiner“: null', K.mietspiegelAus({ art: 'keiner', unten: 6 }, {}), null);

  /* Abschlag nach Marktlage (Kern, Zahlen aus config.js) */
  gleich('K7 angespannt: Mietpreisbremse -> 22 %', [K.abschlagStufe(ABS, { bremse_gilt: true, kapp_pct: 20 }).pct, K.abschlagStufe(ABS, { bremse_gilt: true }).stufe], [22, 'angespannt']);
  gleich('K7 angespannt: Kappung 15 % ohne Bremse -> 22 %', K.abschlagStufe(ABS, { bremse_gilt: false, kapp_pct: 15 }).pct, 22);
  gleich('K7 mittel: weder Bremse noch 15 % -> 10 %', K.abschlagStufe(ABS, { bremse_gilt: false, kapp_pct: 20 }).pct, 10);
  gleich('K7 entspannt nur mit bekannter Einwohnerzahl < 20.000 -> 5 %', [K.abschlagStufe(ABS, { bremse_gilt: false, kapp_pct: 20, einwohner: 15000 }).pct, K.abschlagStufe(ABS, { bremse_gilt: false, kapp_pct: 20, einwohner: null }).pct, K.abschlagStufe(ABS, { bremse_gilt: false, kapp_pct: 20, einwohner: 25000 }).pct], [5, 10, 10]);
  gleich('K7 Bremse schlägt kleine Gemeinde', K.abschlagStufe(ABS, { bremse_gilt: true, einwohner: 15000 }).pct, 22);
  wahr('K7 Berlin: Warnung', /über 40 % über der Vergleichsmiete, Schätzung nicht belastbar, Mietspiegel eintragen/.test(K.abschlagStufe(ABS, { bremse_gilt: true, ags: '11000000' }).warnung || '') && K.abschlagStufe(ABS, { bremse_gilt: true, ags: '09162000' }).warnung === null);
  const s22 = K.vglAusAngebot(10, { pct: 22, stufe: 'angespannt' });
  gleich('K8 Schätzung 10,00 − 22 % = 7,80', [s22.qm, s22.pct], [7.8, 22]);
  wahr('K8 Kennzeichnung im Wortlaut, ohne Quellennamen', /^Schätzung aus Angebotsmieten abzüglich 22 % \(DealPilot-Ansatz nach Marktlage, nicht amtlich\) — für das Erhöhungsverlangen mit Mietspiegel, drei Vergleichswohnungen oder Gutachten belegen$/.test(s22.text)
    && !/BBSR|Scout|Immowelt|PriceHubble|Sprengnetter|Wohngeld/i.test(s22.text));

  /* potenzial.js: Rangfolge und Wirkung am Modell (Aachen: Kappung 15 %, Bremse gilt) */
  const EIN1 = [{ nr: '1', wfl: '60', ist: '450', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }];
  const MSF = { ms_art: 'qualifiziert', ms_unten: '6,80', ms_mittel: '7,60', ms_oben: '8,40', ms_stand: '2025-03' };
  let P = await lauf(Object.assign({ plz: '52062', ds2_marktmiete: '14' }, MSF));
  let m = P.modell({ einheiten: EIN1 });
  gleich('K9 Mietspiegel-Eingabe (Standard oben, v3347) vor der Marktmiete: 8,40, § 558 bis 504', [m.vgl.qm, m.vgl.quelle_art, !!m.vgl.marktmiete, P.soll558(m.wohnungen[0])], [8.4, 'mietspiegel_qualifiziert', false, 504]);
  gleich('K9 an der Einheit: Quelle, Mietspiegel und Hinweise', [m.wohnungen[0].soll.vgl_quelle_art, m.wohnungen[0].soll.ms.genutzt, m.wohnungen[0].soll.vgl_hinweise.length > 0], ['mietspiegel_qualifiziert', 'oben', true]);
  let zv = P.mietrechtDaten(m, 0).zeilen.find((z) => z.k === 'Vergleichsmiete');
  wahr('K9 Mietrecht-Zeile „Vergleichsmiete“: 8,40 €/m² · oberer Spannenwert, Quelle und § 558a Abs. 3', zv && /8,40/.test(zv.v) && /oberer Spannenwert/.test(zv.v) && /eigene Eingabe aus dem Mietspiegel der Stadt/.test(zv.u) && /§ 558a Abs\. 3/.test(zv.u));
  P = await lauf(Object.assign({ plz: '52062', ms_wahl: 'mittel' }, MSF));
  m = P.modell({ einheiten: EIN1 });
  gleich('K10 Schalter ms_wahl = mittel: 7,60, § 558 bis 456', [m.vgl.qm, P.soll558(m.wohnungen[0])], [7.6, 456]);
  P = await lauf(Object.assign({ plz: '52062', ms_wahl: 'unten' }, MSF));
  m = P.modell({ einheiten: EIN1 });
  gleich('K10 Schalter ms_wahl = unten: 6,80 unter Ist 7,50 - kein Spielraum, § 558 = Ist', [m.vgl.qm, P.soll558(m.wohnungen[0])], [6.8, 450]);
  P = await lauf(Object.assign({ plz: '52062', zb_vgl_qm: '8' }, MSF));
  m = P.modell({ einheiten: EIN1 });
  gleich('K11 eigene belegte Vergleichsmiete schlägt den Mietspiegel', [m.vgl.qm, m.vgl.quelle_art, m.wohnungen[0].soll.ms === undefined], [8, 'eigen', true]);
  P = await lauf(Object.assign({ plz: '52062' }, MSF), { _dpMarktdaten: { vergleichsmiete: { qm: 9.5, art: 'mietpreisuebersicht', quelle: 'Gutachterausschuss Muster' } } });
  gleich('K12 Mietspiegel-Eingabe vor der amtlichen Mietpreisübersicht', [P.modell({ einheiten: EIN1 }).vgl.qm, P.modell({ einheiten: EIN1 }).vgl.quelle_art], [8.4, 'mietspiegel_qualifiziert']);
  P = await lauf(Object.assign({ plz: '52062', ds2_marktmiete: '14', ms_wahl: 'oben' }, MSF));
  gleich('K12b eigene Wahl „oben“ schlägt die Einordnung (v3343): 8,40, § 558 bis 504', [P.modell({ einheiten: EIN1 }).vgl.qm, P.soll558(P.modell({ einheiten: EIN1 }).wohnungen[0])], [8.4, 504]);
  P = await lauf(Object.assign({ plz: '52062', ms_art: 'qualifiziert', ms_oben: '8,40', ms_unten: '6,80', ms_stand: '2024-05' }));
  zv = P.mietrechtDaten(P.modell({ einheiten: EIN1 }), 0).zeilen.find((z) => z.k === 'Vergleichsmiete');
  wahr('K13 veralteter qualifizierter Mietspiegel: Zeile warnt „veraltet, nur noch Indiz“', zv && zv.warn && /veraltet, nur noch Indiz/.test(zv.u));
  P = await lauf(Object.assign({ plz: '52062', ms_art: 'einfach', ms_oben: '8,40', ms_stand: '2026-01' }));
  zv = P.mietrechtDaten(P.modell({ einheiten: EIN1 }), 0).zeilen.find((z) => z.k === 'Vergleichsmiete');
  wahr('K13 einfacher Mietspiegel: Zeile nennt drei Vergleichswohnungen', zv && /drei Vergleichswohnungen/.test(zv.u));

  /* kein Mietspiegel, keine eigene Vergleichsmiete: Marktmiete minus Abschlag nach Marktlage */
  P = await lauf({ plz: '52062', ds2_marktmiete: '10' }, null, '05334002');   /* Aachen: Bremse -> angespannt */
  m = P.modell({ einheiten: EIN1 });
  gleich('K14 angespannt (Aachen): 10,00 − 22 % = 7,80, markiert', [m.vgl.qm, m.vgl.marktmiete, m.vgl.quelle_art, m.vgl.angebot.stufe], [7.8, true, 'angebot_abschlag', 'angespannt']);
  wahr('K14 Herkunft „abzüglich 22 % (DealPilot-Ansatz nach Marktlage, nicht amtlich)“', /abzüglich 22 % \(DealPilot-Ansatz nach Marktlage, nicht amtlich\)/.test(m.vgl.herkunft) && /Gutachten belegen/.test(m.vgl.herkunft));
  zv = P.mietrechtDaten(m, 0).zeilen.find((z) => z.k === 'Vergleichsmiete');
  wahr('K14 Mietrecht-Zeile warnt bei Schätzung', zv && zv.warn && zv.quelle_art === 'angebot_abschlag');
  /* v3286 · Begründung des Abschlags und Rechenweg der Höchstmiete (Marcel 11.11.2026: „DealPilot-Ansatz ohne Begründung") */
  wahr('K14b Vergleichsmiete begründet: Marktmiete 10,00 − 22 % = 7,80, weil Mietpreisbremse gilt, § 558 Abs. 2, Herkunft nur einmal',
    zv && /gerechnet: Marktmiete 10,00 €\/m² \(aktueller Marktdurchschnitt der Angebotsmieten/.test(zv.u) && /− 22 % = 7,80 €\/m²/.test(zv.u)
      && /Abschlag 22 %, weil Mietpreisbremse gilt \(Marktlage angespannt\)/.test(zv.u) && /§ 558 Abs\. 2 BGB/.test(zv.u)
      && zv.u.split('DealPilot-Ansatz nach Marktlage').length === 2 && !/BBSR|Scout|Immowelt|PriceHubble|Sprengnetter|Wohngeld/i.test(zv.u), zv && zv.u);
  let rw = P.mietrechtDaten(m, 0).zeilen.find((z) => z.k === 'Rechenweg');
  wahr('K14c Rechenweg (Aachen 15 %): 450 × 1,15 = 518 · 7,80 × 60 = 468 → höchstens 468, Neuvermietung 7,80 × 1,10 = 8,58',
    rw && rw.v === 'höchstens 468 €/Monat' && /Kappungsgrenze: 450 € × 1,15 = 518 €/.test(rw.u) && /Vergleichsmiete: 7,80 € \/m² × 60 m² = 468 €|Vergleichsmiete: 7,80 €\/m² × 60 m² = 468 €/.test(rw.u)
      && /Neuvermietung: 7,80 €\/m² × 1,10 = 8,58 €\/m²/.test(rw.u), rw && (rw.v + ' | ' + rw.u));
  gleich('K14c Rechenweg = Kern (teil558)', P.soll558(m.wohnungen[0]), 468);
  P = await lauf({ plz: '32609', ds2_marktmiete: '10' }, null, '05758016');   /* weder Bremse noch 15 % -> mittel */
  m = P.modell({ einheiten: EIN1 });
  gleich('K15 mittel (Gemeinde ermittelt: 20 % Gesetz, keine Bremse): 10,00 − 10 % = 9,00', [m.vgl.qm, m.vgl.angebot.stufe, m.kappung.herkunft], [9, 'mittel', 'gesetz']);
  P = await lauf({ plz: '32609', ds2_marktmiete: '10' }, { _dpMarktdaten: { zensus: { einwohner: 13000 } } }, '05758016');
  gleich('K16 entspannt nur mit bekannter Einwohnerzahl (13.000): 10,00 − 5 % = 9,50', [P.modell({ einheiten: EIN1 }).vgl.qm, P.modell({ einheiten: EIN1 }).vgl.angebot.stufe], [9.5, 'entspannt']);
  P = await lauf({ plz: '10115', ds2_marktmiete: '10' }, null, '11000000');
  m = P.modell({ einheiten: EIN1 });
  wahr('K17 Berlin: gerechnet (7,80) mit Warnung in Hinweisen und an der Einheit', m.vgl.qm === 7.8 && m.vgl.hinweise.some((h) => /über 40 %/.test(h)) && m.wohnungen[0].soll.vgl_hinweise.some((h) => /Mietspiegel eintragen/.test(h)));

  /* eigene Soll-Miete über der Kappungsgrenze (normaler Vertrag): als § 558-Wert gekappt */
  let s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 640, mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 12, heute: HEUTE });
  gleich('K18 eigene Soll 640 über Kappung 20 % (600): gekappt auf 600, Rest 40', [s.miete, s.eigen_soll, s.ueber_kappung, K.teil558(s, 500), s.grenze], [600, 640, 40, 600, 'Kappungsgrenze 20 %']);
  wahr('K18 Hinweis: der Teil darüber ist keine Erhöhung nach § 558', s.hinweise.some((h) => /eigene Soll-Miete 640,00 € liegt über der Kappungsgrenze \(20 % in 3 Jahren\)/.test(h) && /keine Erhöhung nach § 558/.test(h)) && /^eigene Angabe/.test(s.herkunft));
  s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 590, mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 12, heute: HEUTE });
  gleich('K19 eigene Soll 590 unter der Kappung: unverändert', [s.miete, s.eigen_soll, s.herkunft], [590, undefined, 'eigene Angabe']);
  s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 640, mv_art: 'staffel' }, { kapp: { pct: 20 }, vgl_qm: 12, heute: HEUTE });
  gleich('K20 Staffel bleibt wie v3244 (nicht gekappt)', [s.miete, s.eigen_soll], [640, undefined]);
  P = await lauf({ plz: '52062' });
  m = P.modell({ einheiten: [{ nr: '1', wfl: '60', ist: '500', status: 'vermietet', soll: '640', mv_letzte_erhoehung: '2023-01-01' }] });
  gleich('K21 Stufe Mieterhöhung (Aachen 15 %): 575 statt 640', [P.soll558(m.wohnungen[0]), m.stufen.mieterhoehung.miete_m, m.wohnungen[0].soll.ueber_kappung], [575, 575, 65]);
  /* v3249 · eigene Soll über einer BELEGTEN Vergleichsmiete: auf Vergleichsmiete × Fläche begrenzt; bei Schätzung nur Hinweis */
  s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 580, mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 9, vgl_art: 'mietspiegel_qualifiziert', heute: HEUTE });
  gleich('K22 Mietspiegel 9 €/m² × 60 = 540: eigene Soll 580 → 540', [s.miete, s.eigen_soll, s.ueber_vergleichsmiete, s.grenze], [540, 580, 40, 'Vergleichsmiete']);
  s = K.sollFuer({ ist: 500, wfl: 60, status: 'vermietet', soll: 580, mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 9, vgl_art: 'angebot_abschlag', heute: HEUTE });
  gleich('K23 Schätzung aus Angebot: eigene Soll bleibt 580, mit Hinweis', [s.miete, s.hinweise.some((h) => /geschätzten Vergleichsmiete/.test(h))], [580, true]);
  s = K.sollFuer({ ist: 600, wfl: 60, status: 'vermietet', soll: 650, mv_letzte_erhoehung: '2023-01-01' }, { kapp: { pct: 20 }, vgl_qm: 9, vgl_art: 'mietspiegel_einfach', heute: HEUTE });
  gleich('K24 Ist schon über Vergleichsmiete: § 558 bleibt Ist 600', [s.miete], [600]);
}

/* ── L · v3250 · Mietspiegel-Verzeichnis: Route (echte Funktion, ohne DB), Anzeige (Kern), Wirkung (potenzial.js) ── */
{
  const { mietspiegelFuer } = await import(new URL('file:///' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel/verzeichnis.js').replace(/\\/g, '/')).href);
  const det = mietspiegelFuer('05766020');
  gleich('L1 Route Detmold (05766020): qualifiziert, gefunden, Stand, Vermutung, Link', [det.art, det.gefunden, det.stand, det.vermutung_bis, /^https:\/\//.test(det.url)], ['qualifiziert', true, '2025-04-04', '2027-04-03', true]);
  const ohne = mietspiegelFuer('01001999');
  wahr('L1 Route Gemeinde ohne Satz: art null mit Weg (§ 558c Abs. 4, 50.000 Einwohner)', ohne.art === null && ohne.gefunden === false && /50\.000 Einwohnern/.test(ohne.hinweis) && /§ 558c Abs\. 4/.test(ohne.hinweis));
  gleich('L1 Route ohne gültigen AGS: null (Route antwortet 400)', [mietspiegelFuer('abc'), mietspiegelFuer('')], [null, null]);
  wahr('L1 Route ohne Portal- oder Quellennamen im Weg', !/Scout|Immowelt|immonet|PriceHubble|Sprengnetter|BBSR/i.test(ohne.hinweis));
  const loer = mietspiegelFuer('08336050'), unkl = mietspiegelFuer('08317065');
  gleich('L1 Verzeichnis: Lörrach „keiner“, Lahr „unklar“', [loer.art, unkl.art], ['keiner', 'unklar']);

  /* Anzeige: Kern mietspiegelRegister(satz, heute) */
  let z = K.mietspiegelRegister(det, '2026-11-09');
  gleich('L2 qualifiziert: Status, vorhanden, nicht veraltet', [z.status, z.vorhanden, z.veraltet, z.url === det.url], ['qualifiziert', true, false, true]);
  gleich('L2 Wortlaut', z.text, 'Mietspiegel der Gemeinde: qualifiziert (§ 558d BGB) · Stand 04.04.2025 · gilt bis voraussichtlich 03.04.2027');
  gleich('L2 Hinweis ohne Werte', z.werte_hinweis, 'Werte aus dem Mietspiegel eintragen, sonst rechnet DealPilot mit der Schätzung aus Angebotsmieten');
  z = K.mietspiegelRegister(det, '2027-05-01');
  wahr('L3 Register veraltet (vermutung_bis < heute): „veraltet seit 03.04.2027“, § 558d', z.status === 'veraltet' && z.veraltet && z.vorhanden && /veraltet seit 03\.04\.2027, Vermutungswirkung \(§ 558d Abs\. 2 und 3 BGB\) entfällt, nur noch Indiz/.test(z.text));
  z = K.mietspiegelRegister(loer, '2026-11-09');
  wahr('L4 keiner: „kein Mietspiegel“, nicht vorhanden', z.status === 'keiner' && !z.vorhanden && /^Mietspiegel der Gemeinde: kein Mietspiegel/.test(z.text));
  z = K.mietspiegelRegister(unkl, '2026-11-09');
  wahr('L5 unklar: „nicht belegt, ob ein Mietspiegel gilt. Bei der Stadt nachfragen“', z.status === 'unklar' && !z.vorhanden && /nicht belegt, ob ein Mietspiegel gilt\. Bei der Stadt nachfragen/.test(z.text));
  z = K.mietspiegelRegister(ohne, '2026-11-09');
  wahr('L6 nicht im Verzeichnis: Weg mit 50.000 Einwohnern', z.status === 'fehlt' && /nicht im Verzeichnis/.test(z.text) && /50\.000 Einwohnern/.test(z.text));
  z = K.mietspiegelRegister({ art: 'einfach', stand: '2023', gueltig_bis: '2025-12-31', url: 'https://example.org/e' }, '2026-11-09');
  wahr('L6 einfach, gültig_bis vorbei: „abgelaufen am 31.12.2025“, Stand als Jahr', z.status === 'veraltet' && /einfach \(§ 558c BGB\) · Stand 2023 · abgelaufen am 31\.12\.2025/.test(z.text));
  gleich('L6 ohne Satz: null', K.mietspiegelRegister(null), null);

  /* Wirkung in potenzial.js: _dpMarktdaten.mietspiegel_register = { ags, satz } (dpMarktdatenMerken) */
  const cfgText = fs.readFileSync(JS('config.js'), 'utf8').replace(/\r\n/g, '\n');
  const cm = /\n    mieteAngebotAbschlag: (\{[\s\S]*?\n    \}),/.exec(cfgText);
  const CFG = { DealPilotConfig: { mieteAngebotAbschlag: cm ? vm.runInNewContext('(' + cm[1] + ')') : { stufen: {} } } };
  async function lauf(feld, satz, ags, regAgs) {
    const c = fenster(feld);
    Object.assign(c, CFG, satz ? { _dpMarktdaten: { mietspiegel_register: { ags: regAgs || ags, satz } } } : {});
    const F = feld || {};
    c.document.getElementById = (id) => (id in F ? { value: F[id], addEventListener() {}, dispatchEvent() {} } : null);
    c._dpPotenzial = { ags, plz: F.plz };
    lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    return c.DpPotenzial;
  }
  const EIN1 = [{ nr: '1', wfl: '60', ist: '420', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }];
  let P = await lauf({ plz: '32756', ms_unten: '6,20', ms_oben: '8,10', ms_wahl: 'oben', ds2_marktmiete: '10' }, det, '05766020');   /* v3343: Wahl oben ausdrücklich */
  let m = P.modell({ einheiten: EIN1 });
  gleich('L7 Register qualifiziert füllt Art, Stand, Frist und Link (Werte aus der Eingabe)', [m.vgl.qm, m.vgl.quelle_art, m.vgl.ms.stand, m.vgl.ms.gueltig_bis, m.vgl.ms.url === det.url, m.vgl.ms.qualifiziert],
    [8.1, 'mietspiegel_qualifiziert', '2025-04', '2027-04', true, true]);
  P = await lauf({ plz: '32756', ms_art: 'einfach', ms_stand: '2026-01', ms_url: 'https://example.org/eigen', ms_oben: '8,10', ds2_marktmiete: '10' }, det, '05766020');
  m = P.modell({ einheiten: EIN1 });
  gleich('L8 Eingabe schlägt Register (Art, Stand, Link)', [m.vgl.quelle_art, m.vgl.ms.stand, m.vgl.ms.url, m.vgl.ms.gueltig_bis], ['mietspiegel_einfach', '2026-01', 'https://example.org/eigen', null]);
  P = await lauf({ plz: '32756', ds2_marktmiete: '10' }, det, '05766020');
  m = P.modell({ einheiten: EIN1 });
  wahr('L9 Register ohne Werte: keine Mietspiegel-Rechnung, Schätzung bleibt; Satz am Objekt lesbar', m.vgl.quelle_art === 'angebot_abschlag' && P.msRegister() && P.msRegister().art === 'qualifiziert');
  P = await lauf({ plz: '79539', ms_oben: '8,10', ds2_marktmiete: '10' }, loer, '08336050');
  m = P.modell({ einheiten: EIN1 });
  gleich('L10 Register „keiner“, Wert eingetragen: die Eingabe trägt, Art fehlt (wie einfach, mit Hinweis)', [m.vgl.quelle_art, m.vgl.hinweise.some((h) => /Art des Mietspiegels nicht angegeben/.test(h))], ['mietspiegel_einfach', true]);
  P = await lauf({ plz: '79539', ds2_marktmiete: '10' }, loer, '08336050');
  gleich('L10 Register „keiner“ ohne Eingabe: keine Mietspiegel-Rechnung', P.modell({ einheiten: EIN1 }).vgl.quelle_art, 'angebot_abschlag');
  P = await lauf({ plz: '32756', ms_oben: '8,10', ds2_marktmiete: '10' }, det, '05766020', '05758016');
  m = P.modell({ einheiten: EIN1 });
  gleich('L11 Satz einer anderen Gemeinde wird nicht gelesen', [P.msRegister(), m.vgl.quelle_art, m.vgl.ms.url, m.vgl.ms.gueltig_bis], [null, 'mietspiegel_einfach', null, null]);
}

/* ── M · v3255 · Mietspiegel-WERTE: Route (echte Funktionen, ohne DB), Wirkung in potenzial.js, MFH je Wohnung ── */
{
  const imp = (d) => import(new URL('file:///' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel', d).replace(/\\/g, '/')).href);
  const { mietspiegelFuer } = await imp('verzeichnis.js');
  const { mietspiegelMitWerten, mietspiegelWerteFuer, werteFuer } = await imp('werte.js');
  const { wohnungQuery: wqM } = await imp('naeherung.js');   /* D4 · die Route normalisiert die Abfrage (wfl_objekt, einheiten) */
  const route = (q) => { q = wqM(q); return mietspiegelMitWerten(mietspiegelFuer(q.ags), q); };   /* = GET /mietspiegel (routes/api.js) */
  let a = route({ ags: '05770024', baujahr: '1972', wfl: '50.3' });
  gleich('M1 Tabelle Minden 1972, 50,3 m² (gerundet 50): 6,55 / 7,70 / 8,93, Zelle genannt', [a.werte_verfuegbar, a.werte.unten, a.werte.mittel, a.werte.oben, a.werte.zelle],
    [true, 6.55, 7.7, 8.93, 'Baujahr 1961 bis 1977 · 50 m²']);
  a = route({ ags: '05770024', baujahr: '1972', wfl: '50.3', merkmale: 'balkon,gegensprechanlage' });
  gleich('M1 Anwendungsbeispiel Minden S. 15 (Balkon + Gegensprechanlage): 7,12 / 8,38 / 9,72', [a.werte.unten, a.werte.mittel, a.werte.oben], [7.12, 8.38, 9.72]);
  a = route({ ags: '14713000', baujahr: '1965', wfl: '70' });
  gleich('M2 Regression Leipzig 1965, 70 m²: 5,98 × 0,869 = 5,20; −0,60 / +0,52', [a.werte.unten, a.werte.mittel, a.werte.oben], [4.6, 5.2, 5.72]);
  wahr('M2 Rechenweg nennt Basis und Faktor, Lage-Annahme als Hinweis', /Basis 5,98/.test(a.werte.rechnung) && /0,869/.test(a.werte.rechnung) && a.werte.hinweise.some((h) => /Lage nicht angegeben/.test(h)));
  a = route({ ags: '05766020', baujahr: '1965', wfl: '70', lage: '1', merkmale: 'gefangener_raum,hochwertiger_boden,strassenlaerm' });
  gleich('M2 Detmold ohne Sanitär-Auswahl (Query kennt nur Schalter): 6,12 + 0,57 − 0,32 + 0,44 − 0,27 = 6,54', a.werte.mittel, 6.54);
  a = route({ ags: '05770024', baujahr: '1972', wfl: '170' });
  wahr('M3 außerhalb (Minden 170 m², Geltung bis 160): null mit Hinweis, keine Verlängerung', a.werte.mittel === null && a.werte.unten === null && a.werte.hinweise.some((h) => /außerhalb/.test(h)));
  a = route({ ags: '05758016', baujahr: '2024', wfl: '70' });
  wahr('M3 außerhalb (Hiddenhausen Baujahr 2024, Tabelle bis 2022): null', a.werte.mittel === null && /Baujahr 2024/.test(a.werte.hinweise.join(' ')));
  a = route({ ags: '05770016' });
  gleich('M3 Gemeinde ohne Werte (Hüllhorst): werte_verfuegbar false, keine Werte', [a.werte_verfuegbar, a.werte], [false, undefined]);
  a = route({ ags: '05766020' });
  gleich('M3 ohne Baujahr/Fläche: nur werte_verfuegbar', [a.werte_verfuegbar, a.werte], [true, undefined]);
  gleich('M3 Kern ohne Fläche: null mit Grund', mietspiegelWerteFuer(werteFuer('05770024'), { baujahr: 1972 }).hinweise, ['Wohnfläche fehlt, der Mietspiegel ordnet nach Wohnungsgröße']);

  /* Wirkung: potenzial.js holt die Werte über Auth.apiCall (hier: dieselbe Routenfunktion) */
  const cfgText = fs.readFileSync(JS('config.js'), 'utf8').replace(/\r\n/g, '\n');
  const cm = /\n    mieteAngebotAbschlag: (\{[\s\S]*?\n    \}),/.exec(cfgText);
  const CFG = { DealPilotConfig: { mieteAngebotAbschlag: cm ? vm.runInNewContext('(' + cm[1] + ')') : { stufen: {} } } };
  const rufe = [];
  async function lauf(feld, ags, mfh) {
    const c = fenster(feld);
    const satz = mietspiegelMitWerten(mietspiegelFuer(ags), {});
    Object.assign(c, CFG, { _dpMarktdaten: { mietspiegel_register: { ags, satz } } });
    c.Auth = { apiCall(url) { rufe.push(url); const q = Object.fromEntries(new URL('http://x' + url).searchParams); return Promise.resolve(JSON.parse(JSON.stringify(route(Object.assign(q, { ags: q.ags }))))); } };
    if (mfh) { c._dpMfh = { einheiten: mfh }; c.DpMfhEinheiten = { artMitEinheiten: () => true }; }
    const F = feld || {}, EL = {};
    c.document.getElementById = (id) => (id in F ? (EL[id] = EL[id] || { value: F[id], innerHTML: '', addEventListener() {}, dispatchEvent() {} }) : null);
    c._dpPotenzial = { ags, plz: F.plz };
    lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    c.DpPotenzial._el = EL;
    return c.DpPotenzial;
  }
  const warte = () => new Promise((r) => setImmediate(r));
  let P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  let m = P.modell();
  gleich('M4 Einzelobjekt Minden: Register-Werte rechnen, oberer Wert 8,93 (Standard, v3347), qualifiziert, Quelle Register',
    [m.vgl.qm, m.vgl.quelle_art, m.vgl.ms.quelle, m.vgl.ms.unten, m.vgl.ms.mittel, m.vgl.werte && m.vgl.werte.zelle], [8.93, 'mietspiegel_qualifiziert', 'register', 6.55, 7.7, 'Baujahr 1961 bis 1977 · 50 m²']);
  /* M1a · 30.11.2026: mit Marktbewertung reist die Angebotsmiete nach Abschlag mit (Maximum ohne Bremse) */
  wahr('M4 Abruf mit Baujahr und Fläche über den Proxy', rufe.some((u) => /^\/marktbericht\/mietspiegel\?ags=05770024&baujahr=1972&wfl_objekt=50&markt_qm=\d+(\.\d+)?$/.test(u)));
  /* v7410 · der Marktdurchschnitt reist OHNE Abschlag mit, er ist nur noch Einordnung (Schnitt der Angebote) */
  wahr('M1a Angebotsmiete 12 € geht ohne Abschlag als markt_qm mit', rufe.some((u) => { const x = /&markt_qm=([\d.]+)$/.exec(u); return x && Number(x[1]) === 12; }));
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ds2_marktmiete: '12', 'ms-hinweis': '' }, '05770024');
  P.modell(); await warte(); await warte();
  P.msHinweis && P.msHinweis();
  const txt = String((P._el['ms-hinweis'] || {}).innerHTML || '').replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ');
  wahr('M7 Anzeige #ms-hinweis: „Mietspiegel der Gemeinde Minden · Werte für Baujahr 1972, 50 m²: 6,55 / 7,70 / 8,93 €/m² · gerechnet mit oberem Wert“',
    /Mietspiegel der Gemeinde Minden\. Werte für Baujahr 1972, 50 m²: 6,55 \/ 7,70 \/ 8,93 €\/m²\. Gerechnet mit oberem Wert/.test(txt));
  wahr('M7 kein „Werte eintragen“, wenn das Register sie führt', !/Werte aus dem Mietspiegel eintragen/.test(txt));
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ms_wahl: 'mittel', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  gleich('M4 Wahl Mittelwert: 7,70', P.modell().vgl.qm, 7.7);
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ms_wahl: 'oben', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  gleich('M4 eigene Wahl oben: 8,93', P.modell().vgl.qm, 8.93);
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ms_oben: '9,50', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  m = P.modell();
  gleich('M5 Eingabe am Objekt schlägt Register-Werte', [m.vgl.qm, m.vgl.ms.quelle], [9.5, 'eingabe']);
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', zb_vgl_qm: '7,10', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  gleich('M5 eigene Vergleichsmiete schlägt Register-Werte', [P.modell().vgl.qm, P.modell().vgl.quelle_art], [7.1, 'eigen']);
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '170', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  m = P.modell();
  gleich('M3 außerhalb der Tabelle: kein Mietspiegelwert, Schätzung bleibt', m.vgl.quelle_art, 'angebot_abschlag');
  /* MFH: je Wohnung die eigene Zelle (Wohnungsgröße) */
  const W = werteFuer('05770024');
  const soll = (fl) => mietspiegelWerteFuer(W, { baujahr: 1972, wfl: fl }).oben;   /* v3347 · Standard oberer Wert (Marcel 13.11.) */
  const EIN = [{ nr: '1', wfl: '35', ist: '250', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' },
    { nr: '2', wfl: '95', ist: '500', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }];
  P = await lauf({ plz: '32423', baujahr: '1972', ds2_marktmiete: '12' }, '05770024', EIN);
  P.modell({ einheiten: EIN }); await warte(); await warte();
  m = P.modell({ einheiten: EIN });
  const vq = m.wohnungen.map((w) => w.soll && w.soll.vgl_qm);
  gleich('M6 MFH: je Wohnung eigene Zelle — 35 m² und 95 m² (oberer Wert)', vq, [soll(35), soll(95)]);
  wahr('M6 die beiden Zellen unterscheiden sich (Wohnungsgröße zählt)', vq[0] > vq[1]);
  gleich('M6 Quelle je Wohnung: qualifizierter Mietspiegel', m.wohnungen.map((w) => w.soll && w.soll.vgl_quelle_art), ['mietspiegel_qualifiziert', 'mietspiegel_qualifiziert']);
}

/* ── N · v3266 · DealPilot-Näherung der Vergleichsmiete (Zensus, kalibriert an freien Mietspiegeln) und Hinweis bei Speicherverbot ── */
{
  const imp = (d) => import(new URL('file:///' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel', d).replace(/\\/g, '/')).href);
  const { mietspiegelFuer } = await imp('verzeichnis.js');
  const { mietspiegelMitWerten, werteLaden } = await imp('werte.js');
  const { mietspiegelMitNaeherung, naeherungFuer, naeherungParameter, naeherungText, regionalFuer } = await imp('naeherung.js');
  const P0 = naeherungParameter();
  wahr('N0 naeherung.json kalibriert (Modell, Faktor, n, Güte)', P0 && P0.modell && P0.faktor > 0 && P0.n_staedte >= 20 && P0.guete && P0.guete.mape_pct > 0);
  /* Kalibrierung NUR aus freien Wertedateien: keine gesperrte, keine mit Speicherverbot */
  const W = werteLaden().jeAgs;
  const VZ = JSON.parse(fs.readFileSync(path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel/verzeichnis.json'), 'utf8')).saetze;
  const verboten = new Set(VZ.filter((s) => s.werte_nutzung === 'verboten').map((s) => s.ags));
  wahr('N0 Kalibrierung nur freie Mietspiegel (keine gesperrte Datei, kein Speicherverbot)', P0.kalibrierung.every((k) => W.get(k.ags) && W.get(k.ags).freigabe !== 'gesperrt' && !verboten.has(k.ags)));
  /* fester Zensus-Ausschnitt (erfunden): gesamt 10,00, Baujahr 1970-1979 9,00, 60-79 m² 11,00 -> Basis 9,90 */
  const ZEILEN = [{ dimension: 'gesamt', auspraegung: 'INSGESAMT', wert: 10, gebiet_name: 'Prüfstadt' },
    { dimension: 'baujahr', auspraegung: 'BAU1970B1979', auspraegung_text: '1970 - 1979', wert: 9 },
    { dimension: 'baujahr', auspraegung: 'BAU2016BXXXX', auspraegung_text: '2016 und später', wert: 14 },
    { dimension: 'flaeche', auspraegung: 'WFL060B079', auspraegung_text: '60 - 79 m²', wert: 11 }];
  /* M7 · Formkorrektur des Mietmodells (naeherung-form.json): Exponent auf Größe/gesamt, Klassenfaktor, Niveau k */
  const formF = (kl, zfl, g) => { const fo = P0.form; if (!fo) return 1; return Math.pow(zfl / g, fo.beta - 1) * ((fo.klassen || {})[kl] || 1) / fo.k; };
  const soll = Math.round(9 * 11 / 10 * formF('BAU1970B1979|WFL060B079', 11, 10) * P0.faktor * 100) / 100;
  const holen = async () => ZEILEN;
  const { wohnungQuery: wqN } = await imp('naeherung.js');   /* D4 */
  const route = async (q) => { q = wqN(q); return mietspiegelMitNaeherung(mietspiegelMitWerten(mietspiegelFuer(q.ags), q), q, holen); };   /* = GET /mietspiegel */
  /* Greifswald, Speicherverbot, keine Wertedatei.
     Hier stand bis 07.12.2026 „Speicherverbot ohne eigenen und ohne regionalen Faktor“ mit Soll = Bundesfaktor und Wortlaut
     nur „DealPilot-Näherung“. Seit der Mietspiegel-Ernte Runde 7 (43c6c1256, Kalibrier-Raster aus der Beschlussvorlage)
     führt Greifswald wie gewollt EINEN eigenen Quotienten in naeherung-regional.json (gemeinde, gesperrt, speicherverbot,
     M4/M7: „nur EIN Quotient je Gemeinde, eigener Faktor der Gemeinde“, nach außen „DealPilot-Näherung, abgeglichen an …“).
     Das Produkt rechnet richtig, die Vorbedingung des Prüfers galt nicht mehr. Eine Speicherverbot-Stadt mit Bundesfaktor gibt es
     im Verzeichnis nicht mehr (07.12.2026 gemessen: alle 130 haben einen Gemeinde-, Kreis- oder Regionsfaktor, davor schon
     Passau M8, Stuttgart M4, Konstanz M6). Der Bundesfaktor-Weg ohne AGS bleibt in N4 geprüft. */
  const rgG = regionalFuer(P0.regional, '13075039');
  wahr('N1 Greifswald hat einen eigenen Gemeindefaktor aus EINEM Quotienten (M4/M7), gesperrt mit Speicherverbot', !!rgG && rgG.stufe === 'gemeinde'
    && P0.regional.gemeinde['13075039'].speicherverbot === true && P0.regional.gemeinde['13075039'].gesperrt === true);
  const sollG = rgG ? Math.round(9 * 11 / 10 * formF('BAU1970B1979|WFL060B079', 11, 10) * rgG.f * 100) / 100 : null;
  let a = await route({ ags: '13075039', baujahr: '1975', wfl: '70' });
  gleich('N1 Route Speicherverbot (Greifswald): keine Werte, Näherung = eigener Faktor × 9 × 11 / 10', [a.werte_verfuegbar, a.naeherung_verfuegbar, a.werte_nutzung, a.naeherung.qm, a.naeherung.quelle_art],
    [false, true, 'verboten', sollG, 'dealpilot_naeherung']);
  wahr('N1 Rechenweg nennt Zensus, Klassen und Faktor', /Zensus 2022 Bestandsmiete der Gemeinde 10,00/.test(a.naeherung.rechnung) && /1970 bis 1979: 9,00/.test(a.naeherung.rechnung) && !/\d - \d/.test(a.naeherung.rechnung) && /Kalibrierfaktor/.test(a.naeherung.rechnung));
  gleich('N1 Wortlaut der Herkunft (M3/M4: „DealPilot-Näherung, abgeglichen an …“, ohne Stadtnamen)', a.naeherung.text, naeherungText() + ', ' + (rgG && rgG.text));
  wahr('N1 Wortlaut „DealPilot-Näherung, abgeglichen an Mietspiegeln aus …“ ohne Stadt, Genauigkeit nur im Tooltip-Feld, ohne Gedankenstrich und Semikolon', /^DealPilot-Näherung, abgeglichen an (\d+ )?Mietspiegeln aus (dem Kreis|der Region|dem Land)$/.test(a.naeherung.text || '')
    && !/Greifswald/i.test(a.naeherung.text + ' ' + (a.naeherung.text_detail || '') + ' ' + JSON.stringify(a.naeherung.kalibrierung || {}))
    && /^im Mittel ±\d+,\d % zum Mietspiegel( der Stadt)?$/.test(a.naeherung.genauigkeit_text || '') && !/—|;/.test(a.naeherung.text_detail || ''));
  wahr('N1 ohne Portal- oder Anbieternamen', !/Scout|Immowelt|immonet|PriceHubble|Sprengnetter|BBSR/i.test(JSON.stringify(a.naeherung)));
  a = await route({ ags: '05711000', baujahr: '2030', wfl: '70' });   /* Bielefeld: freie Werte, Baujahr außerhalb */
  gleich('N2 freie Werte (Bielefeld), auch außerhalb der Tabelle: nie Näherung', [a.werte_verfuegbar, a.naeherung_verfuegbar, a.naeherung], [true, false, undefined]);
  a = await route({ ags: '05770024', baujahr: '1972', wfl: '50' });
  gleich('N3 gesperrt auf Staging (Werte ausgeliefert): keine Näherung', [a.werte_verfuegbar, a.naeherung_verfuegbar, a.naeherung], [true, false, undefined]);
  a = await route({ ags: '05770024', baujahr: '1972', wfl: '50', nur_frei: '1' });
  /* M8 · 01.12.2026 (Marcel: „1. und 2. ja“): Gemeinde-Mietspiegel (Gruppe a, Minden) auch auf Prod mit dem einen Wert der Anfrage.
     Hier stand „gesperrt auf Prod (nur_frei): Näherung, Werte zurückgehalten“ - das gilt jetzt nur noch für Verbands-Mietspiegel (b). */
  gleich('N3 gesperrter Gemeinde-Mietspiegel (a) auf Prod (nur_frei): der eine Wert, keine Näherung', [a.werte_verfuegbar, !!a.werte_gesperrt, a.werte_einzelwert, a.naeherung_verfuegbar, a.naeherung], [true, false, true, false, undefined]);
  a = await route({ ags: '05162024', baujahr: '1972', wfl: '50', nur_frei: '1' });   /* Neuss: Verbands-Mietspiegel (b) */
  gleich('N3 Verbands-Mietspiegel (b) auf Prod (nur_frei): Näherung, Werte zurückgehalten', [a.werte_verfuegbar, a.werte_gesperrt, a.naeherung_verfuegbar, a.naeherung && a.naeherung.qm > 0], [false, true, true, true]);
  a = await route({ ags: '13075039' });
  gleich('N3 ohne Baujahr/Fläche: nur naeherung_verfuegbar', [a.naeherung_verfuegbar, a.naeherung], [true, undefined]);
  gleich('N4 ohne Gemeinde-, Kreis- und Regionsfaktor: Bundesfaktor × 9 × 11 / 10, Wortlaut nur „DealPilot-Näherung“ (v5080)',
    (({ qm, text }) => [qm, text])(naeherungFuer(P0, ZEILEN, { baujahr: 1975, wfl: 70 })), [soll, naeherungText()]);   /* Bundesweg, seit 07.12.2026 ohne echte Speicherverbot-Stadt (N1) */
  let r = naeherungFuer(P0, [], { baujahr: 1975, wfl: 70 });
  wahr('N4 ohne Zensuswert: kein Wert (nie Kreis, nie Land)', r.qm === null && /keine Zensus-Bestandsmiete/.test(r.hinweise.join(' ')));
  r = naeherungFuer(P0, ZEILEN, { baujahr: 1955, wfl: 70 });
  gleich('N4 Baujahresklasse ohne Zensuswert: Miete aller Baujahre, mit Hinweis', [r.qm, r.hinweise.some((h) => /Baujahresklasse keinen Wert/.test(h))], [Math.round(10 * 11 / 10 * formF('-|WFL060B079', 11, 10) * P0.faktor * 100) / 100, true]);
  gleich('N4 Baujahr 2020 in der offenen Klasse „2016 und später“', naeherungFuer(P0, ZEILEN, { baujahr: 2020, wfl: 70 }).qm, Math.round(14 * 11 / 10 * formF('BAU2016BXXXX|WFL060B079', 11, 10) * P0.faktor * 100) / 100);
  gleich('N4 Text-Funktion = Route', naeherungText(P0), naeherungFuer(P0, ZEILEN, { baujahr: 1975, wfl: 70 }).text);

  /* Wirkung in potenzial.js (Rangfolge objektVgl) */
  const cfgText = fs.readFileSync(JS('config.js'), 'utf8').replace(/\r\n/g, '\n');
  const cm = /\n    mieteAngebotAbschlag: (\{[\s\S]*?\n    \}),/.exec(cfgText);
  const CFG = { DealPilotConfig: { mieteAngebotAbschlag: cm ? vm.runInNewContext('(' + cm[1] + ')') : { stufen: {} } } };
  const rufe = [];
  async function lauf(feld, ags, q0) {
    const c = fenster(feld);
    const satz = await mietspiegelMitNaeherung(mietspiegelMitWerten(mietspiegelFuer(ags), q0 || {}), q0 || {}, holen);
    Object.assign(c, CFG, { _dpMarktdaten: { mietspiegel_register: { ags, satz } } });
    c.Auth = { apiCall(url) { rufe.push(url); const q = Object.assign({}, q0 || {}, Object.fromEntries(new URL('http://x' + url).searchParams)); return route(q).then((x) => JSON.parse(JSON.stringify(x))); } };
    const F = feld || {}, EL = {};
    c.document.getElementById = (id) => (id in F ? (EL[id] = EL[id] || { value: F[id], innerHTML: '', placeholder: '', title: '', addEventListener() {}, dispatchEvent() {} }) : null);
    c._dpPotenzial = { ags, plz: F.plz };
    lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    c.DpPotenzial._el = EL;
    return c.DpPotenzial;
  }
  const warte = () => new Promise((res) => setTimeout(res, 0));
  const EIN1 = [{ nr: '1', wfl: '70', ist: '420', status: 'vermietet', mv_letzte_erhoehung: '2023-01-01' }];
  let P = await lauf({ plz: '17489', baujahr: '1975', wfl: '70', ds2_marktmiete: '14', 'ms-hinweis': '', ms_unten: '', ms_mittel: '', ms_oben: '' }, '13075039');
  P.modell(); await warte(); await warte();
  let m = P.modell({ einheiten: EIN1 });
  gleich('N5 Rangfolge: ohne Mietspiegel-Werte rechnet die Näherung (vor der Schätzung aus Angebotsmieten)', [m.vgl.qm, m.vgl.quelle_art, m.vgl.marktmiete, P.vglKurz(m.vgl)], [sollG, 'dealpilot_naeherung', undefined, 'DealPilot-Näherung']);
  wahr('N5 Herkunft = Wortlaut der Route', /^DealPilot-Näherung/.test(m.vgl.herkunft));
  wahr('N5 Abruf mit Baujahr und Fläche über den Proxy', rufe.some((u) => /^\/marktbericht\/mietspiegel\?ags=13075039&baujahr=1975&wfl_objekt=70&markt_qm=\d+(\.\d+)?$/.test(u)));   /* M1a */
  P.msHinweis();
  const txt = String((P._el['ms-hinweis'] || {}).innerHTML || '').replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ');
  wahr('N6 #ms-hinweis bei Speicherverbot (v5080): amtlicher Mietspiegel, Link, Näherung, § 558a Abs. 3, ohne Werte „laut Mietspiegel“',
    /^Mietspiegel der Gemeinde: qualifiziert \(§ 558d BGB\)\. Stand (?:\d{2}\.\d{2}\.\d{4}|[^.]+)\.( Gilt bis (?:voraussichtlich )?\d{2}\.\d{2}\.\d{4}\.)? Mietspiegel öffnen Für diese Gemeinde gibt es einen amtlichen Mietspiegel\. Seine Werte darf DealPilot nicht speichern \(Speicherung nur mit Genehmigung des Herausgebers\)\. Gerechnet wird mit der DealPilot-Näherung\. Die genaue Spanne steht im Mietspiegel der Stadt und kann eingetragen werden\. Ein Erhöhungsverlangen muss die Werte des qualifizierten Mietspiegels nennen \(§ 558a Abs\. 3 BGB\)\./.test(txt) && !/—|;/.test(txt.split('Mietspiegel öffnen')[1] || ''));
  /* v3840 · Kundentext nur Punkt und Komma: „Gerechnet wird mit X/m². Quelle: DealPilot-Näherung …“ */
  wahr('N6 darunter: „Gerechnet wird mit …. Quelle: DealPilot-Näherung …“', /Gerechnet wird mit .*\/m²\. Quelle: DealPilot-Näherung/.test(txt) && !/Quelle: DealPilot-Näherung[^ⓘ]*±/.test(txt));   /* v5080: Genauigkeit nur im ⓘ */
  gleich('N6 Felder unten/mittel/oben: Platzhalter und Fokus-Hinweis', [P._el.ms_oben.placeholder, /^Für diese Gemeinde gibt es einen amtlichen Mietspiegel\. Seine Werte darf DealPilot nicht speichern/.test(P._el.ms_oben.title || '')], ['bitte aus dem Mietspiegel eintragen', true]);
  P = await lauf({ plz: '17489', baujahr: '1975', wfl: '70', ds2_marktmiete: '14', ms_oben: '9,80' }, '13075039');
  P.modell(); await warte(); await warte();
  m = P.modell({ einheiten: EIN1 });
  gleich('N7 eigene Mietspiegel-Eingabe schlägt die Näherung', [m.vgl.qm, m.vgl.quelle_art], [9.8, 'mietspiegel_qualifiziert']);
  P = await lauf({ plz: '17489', baujahr: '1975', wfl: '70', ds2_marktmiete: '14', zb_vgl_qm: '8,20' }, '13075039');
  P.modell(); await warte(); await warte();
  m = P.modell({ einheiten: EIN1 });
  gleich('N7 eigene Vergleichsmiete schlägt die Näherung', [m.vgl.qm, m.vgl.quelle_art], [8.2, 'eigen']);
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ds2_marktmiete: '12' }, '05770024');
  P.modell(); await warte(); await warte();
  m = P.modell();
  gleich('N8 freie (bzw. auf Staging ausgelieferte) Werte: Mietspiegel, nie Näherung', [m.vgl.quelle_art, m.vgl.qm], ['mietspiegel_qualifiziert', 8.93]);
  /* M8 · 01.12.2026: Gemeinde-Mietspiegel (a, Minden) auch auf Prod mit dem Wert der Anfrage, kein Nutzungshinweis */
  P = await lauf({ plz: '32423', baujahr: '1972', wfl: '50', ds2_marktmiete: '12', 'ms-hinweis': '' }, '05770024', { nur_frei: '1' });
  P.modell(); await warte(); await warte();
  m = P.modell();
  gleich('N9 Gemeinde-Mietspiegel (a) auf Prod (Minden, nur_frei): Mietspiegel, keine Näherung', [m.vgl.quelle_art, m.vgl.qm], ['mietspiegel_qualifiziert', 8.93]);
  /* Verbands-Mietspiegel (b, Neuss): weiter zurückgehalten, Näherung mit Hinweis (hier stand bis M8 Minden) */
  P = await lauf({ plz: '41460', baujahr: '1972', wfl: '50', ds2_marktmiete: '12', 'ms-hinweis': '' }, '05162024', { nur_frei: '1' });
  P.modell(); await warte(); await warte();
  m = P.modell();
  P.msHinweis();
  const t2 = String((P._el['ms-hinweis'] || {}).innerHTML || '').replace(/<[^>]+>/g, '');
  gleich('N9 Vorbehalt auf Prod (Neuss, Verband, nur_frei): Näherung rechnet', m.vgl.quelle_art, 'dealpilot_naeherung');
  wahr('N9 Hinweis Vorbehalt: „Die Werte darf DealPilot derzeit nicht ausliefern (Rechtevorbehalt …) … DealPilot-Näherung.“',
    /Mietspiegel öffnen Für diese Gemeinde gibt es einen amtlichen Mietspiegel\. Seine Werte darf DealPilot derzeit nicht ausliefern \(Rechtevorbehalt des Herausgebers, die Nutzung wird geklärt\)\. Gerechnet wird mit der DealPilot-Näherung\./.test(t2));
  /* Kern: ohne Näherung (Route bietet sie nicht an) bleibt der Rückfall im Text */
  const z = K.mietspiegelRegister(Object.assign({}, mietspiegelFuer('08111000'), { naeherung_verfuegbar: false }), '2026-11-09');
  wahr('N10 Speicherverbot ohne Näherung: „Gerechnet wird mit der Schätzung aus Angebotsmieten.“', z.nutzung === 'verboten' && /Gerechnet wird mit der Schätzung aus Angebotsmieten\./.test(z.werte_hinweis));
  const z2 = K.mietspiegelRegister(Object.assign({}, mietspiegelFuer('05770024'), { werte_verfuegbar: true }), '2026-11-09');
  wahr('N10 Vorbehalt mit ausgelieferten Werten (Staging): kein Nutzungshinweis', !z2.nutzung && z2.werte_hinweis === K.MS_REG.werte);
}

/* ── O · v3312 · eingetragene Zielmiete über der Mietpreisbremse: auf die Obergrenze umgetragen ──
   Marcel 11.11.2026 (Westerfeldstr., 9,50 bei 8,43 × 1,1 = 9,27): „einfach das Maximum übernehmen … an den Stellen
   umgetragen“. Kern zielmieteBremse(); potenzial.js rechnet im Modell immer mit der zulässigen Zielmiete und trägt
   sie ins Feld um (Einzelobjekt zb_ziel_qm + Merker zb_ziel_bremse, MFH je Wohnung ziel_qm + ziel_bremse). */
{
  const BR = { gilt: true };
  let r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: BR });
  gleich('O1 über der Obergrenze: auf 9,27 begrenzt', [r.qm, r.eingetragen_qm, r.obergrenze_qm, r.gekappt, r.ueber], [9.27, 9.5, 9.27, true, false]);
  wahr('O1 Hinweis „eingetragen 9,50 → 9,27 €/m²“ mit § 556e/§ 556f', /^Zielmiete auf die Mietpreisbremse begrenzt: eingetragen 9,50 → 9,27 €\/m²/.test(r.text) && /§ 556e/.test(r.text) && /§ 556f/.test(r.text));
  r = K.zielmieteBremse({ ziel_qm: 9.27, vgl_qm: 8.43, bremse: BR });
  gleich('O2 gleich der Obergrenze: unverändert', [r.qm, r.gekappt, r.text], [9.27, false, '']);
  r = K.zielmieteBremse({ ziel_qm: 9, vgl_qm: 8.43, bremse: BR });
  gleich('O3 unter der Obergrenze: unverändert', [r.qm, r.gekappt], [9, false]);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: { gilt: false } });
  gleich('O4 Bremse gilt nicht: unverändert, keine Obergrenze', [r.qm, r.gekappt, r.obergrenze_qm], [9.5, false, null]);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: { gilt: null } });
  gleich('O5 Bremse „bitte prüfen“: unverändert', [r.qm, r.gekappt, r.obergrenze_qm], [9.5, false, null]);
  /* v4220 · B13 (Musterhof 8 Whg. 5): ohne Bremse mit faktor_ohne auf 120 % der Vergleichsmiete begrenzt */
  r = K.zielmieteBremse({ ziel_qm: 9, vgl_qm: 7.4, bremse: { gilt: false }, faktor_ohne: 1.2 });
  gleich('O4b ohne Bremse, faktor_ohne 1,2: 9,00 auf 8,88 begrenzt', [r.qm, r.gekappt, r.obergrenze_qm, r.grenze], [8.88, true, 8.88, 'wistg']);
  wahr('O4b Hinweis nennt § 5 WiStG und 120 %', /Höchstmiete bei Neuvermietung/.test(r.text) && /120 %/.test(r.text) && /§ 5 WiStG/.test(r.text) && !/[—;]/.test(r.text));
  r = K.zielmieteBremse({ ziel_qm: 8.8, vgl_qm: 7.4, bremse: { gilt: false }, faktor_ohne: 1.2 });
  gleich('O4c ohne Bremse unter 120 %: unverändert', [r.qm, r.gekappt], [8.8, false]);
  /* v5260f3 · M1-Rest: ohne Bremse begrenzt das Maximum aus zielMaximum (Lindenallee 14: Markt 8,25 - 10 % = 7,43) */
  r = K.zielmieteBremse({ ziel_qm: 9, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, neu_max_qm: 7.43, neu_grundlage: 'marktmiete' });
  gleich('O4e ohne Bremse, Maximum Markt 7,43: 9,00 auf 7,43 begrenzt (grenze markt)', [r.qm, r.gekappt, r.obergrenze_qm, r.grenze], [7.43, true, 7.43, 'markt']);
  wahr('O4e Hinweis nennt Marktdurchschnitt (v7410 ohne Abschlag), keine Höchstmiete, ohne Semikolon/Gedankenstrich', /aktueller Marktdurchschnitt/.test(r.text) && !/Abschlag/.test(r.text) && !/Höchstmiete/.test(r.text) && !/[—–;]/.test(r.text));
  r = K.zielmieteBremse({ ziel_qm: 7.4, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, neu_max_qm: 7.43, neu_grundlage: 'marktmiete' });
  gleich('O4f unter dem Maximum: unverändert', [r.qm, r.gekappt], [7.4, false]);
  r = K.zielmieteBremse({ ziel_qm: 9, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, neu_max_qm: 7.76, neu_grundlage: 'faktor' });
  gleich('O4g Maximum aus Faktor (ohne Marktbewertung): grenze wistg', [r.qm, r.grenze], [7.76, 'wistg']);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: { gilt: true }, faktor_ohne: 1.2, neu_max_qm: 7.43, neu_grundlage: 'marktmiete' });
  gleich('O4h Bremse gilt: neu_max_qm ohne Wirkung, 110 %', [r.qm, r.obergrenze_qm], [9.27, 9.27]);
  /* v6210 · Marcel 06.12.2026: die Zielmiete zählt nie unter der heutigen Miete, auch die eigene (ist_qm vom Aufrufer) */
  r = K.zielmieteBremse({ ziel_qm: 6.0, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, ist_qm: 7.1 });
  gleich('O4i eigene Zielmiete 6,00 unter Ist 7,10: gerechnet 7,10, Eingabe bleibt 6,00', [r.qm, r.unter_ist, r.eingetragen_qm, r.gekappt], [7.1, true, 6, false]);
  wahr('O4i Hinweis: unter der heutigen Miete, ohne Semikolon/Gedankenstrich', /Eigene Zielmiete liegt unter der heutigen Miete, gerechnet wird mit der heutigen Miete/.test(r.text) && !/[—–;]/.test(r.text));
  r = K.zielmieteBremse({ ziel_qm: 7.4, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, ist_qm: 7.1 });
  gleich('O4j eigene Zielmiete über Ist: unverändert', [r.qm, !!r.unter_ist], [7.4, false]);
  r = K.zielmieteBremse({ ziel_qm: 6.0, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2 });
  gleich('O4k ohne ist_qm (Leerstand, Einzel-Check): unverändert', [r.qm, !!r.unter_ist], [6, false]);
  r = K.zielmieteBremse({ ziel_qm: 9, vgl_qm: 6.47, bremse: { gilt: false }, faktor_ohne: 1.2, neu_max_qm: 7.43, neu_grundlage: 'marktmiete', ist_qm: 8 });
  gleich('O4l Maximum 7,43 unter Ist 8,00: gerechnet 8,00 (gekappt bleibt)', [r.qm, r.unter_ist, r.gekappt], [8, true, true]);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: { gilt: true }, faktor_ohne: 1.2 });
  gleich('O4d Bremse gilt: weiter 110 % (faktor_ohne ohne Wirkung)', [r.qm, r.obergrenze_qm], [9.27, 9.27]);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 0, bremse: BR });
  gleich('O6 ohne Vergleichsmiete: unverändert', [r.qm, r.gekappt, r.obergrenze_qm], [9.5, false, null]);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: BR, ausnahme: '556f' });
  gleich('O7 Ausnahme § 556f: Eintrag gilt, als „über“ markiert', [r.qm, r.gekappt, r.ueber, r.ausnahme], [9.5, false, true, '556f']);
  r = K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: BR, ausnahme: '556e' });
  wahr('O7 Ausnahme § 556e: höchstens bis zur Vormiete', r.qm === 9.5 && /Vormiete/.test(r.text));
  gleich('O7 unbekannte Ausnahme zählt nicht', K.zielmieteBremse({ ziel_qm: 9.5, vgl_qm: 8.43, bremse: BR, ausnahme: 'x' }).qm, 9.27);
  gleich('O8 dieselbe Obergrenze wie neuvermietung() (Vorschlag nach Sanierung)', K.neuvermietung({ markt_qm: 9.5, wfl: 1, vgl_qm: 8.43, bremse: BR }).obergrenze_qm, 9.27);
}
async function bremseLauf(feld, mfh) {
  const c = fenster();
  const E = {};
  for (const [k, v] of Object.entries(feld)) E[k] = { id: k, value: v, addEventListener() {}, dispatchEvent() {}, closest() { return null; } };
  c.document.getElementById = (id) => E[id] || null;
  c.document.activeElement = null;
  c._dpPotenzial = { ags: '05334002', plz: '52062' };   /* Aachen: Mietpreisbremse gilt (Liste) */
  if (mfh) { c._dpMfh = { einheiten: mfh, gebaeude: {} }; c.DpMfhEinheiten = { artMitEinheiten: () => true, maxPunkte: () => 2 }; }
  lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('potenzial.js'));
  await c.DpPotenzial.kappungLaden();
  return { P: c.DpPotenzial, E, c };
}
{
  /* Einzelobjekt: 70 m², Ist 500 €, belegte Vergleichsmiete 8,43 -> Obergrenze 9,27, Zielmiete 9,50 */
  const { P, E, c } = await bremseLauf({ plz: '52062', wfl: '70', nkm: '500', zb_vgl_qm: '8,43', zb_ziel_qm: '9,50', zb_ziel_bremse: '', zb_bremse_ausnahme: '' });
  let m = P.modell(), w = m.wohnungen[0];
  gleich('O9 Modell rechnet mit 9,27 (vor dem Umtragen): ziel_qm, ziel/Monat, Zielbild-Stufe', [w.ziel_qm, Math.round(w.ziel * 100) / 100, Math.round(m.stufen.zielbild.miete_m * 100) / 100, w.ziel_bremse.gekappt], [9.27, 648.9, 648.9, true]);
  const z = P.leiterZeilen(m, 0, { ziel_qm: E.zb_ziel_qm.value });
  const zr = z.filter((x) => x.t === 'Zielbild')[0], zbk = z._balken.filter((x) => x.c === 'ziel')[0];
  wahr('O10 Leiter: Zielbild 9,27 €/m², Hinweis „begrenzt“, nicht rot; Balken 648,90 €', /^9,27 €\/m²/.test(zr.v) && zr.tag === 'auf die Mietpreisbremse begrenzt' && !zr.bad && /eingetragen 9,50 → 9,27/.test(zr.u) && Math.round(zbk.v * 100) === 64890 && !zbk.bad);
  const mr = P.mietrechtDaten(m, 0).zeilen.filter((x) => x.k === 'Zielmiete')[0];
  wahr('O11 Mietrecht-Zeile: „auf 9,27 €/m² begrenzt“ statt rot', mr && mr.gekappt && !mr.bad && /auf 9,27 €\/m² begrenzt/.test(mr.v));
  let meld = P.zielBremseUmtragen(m);
  gleich('O12 Umtragen: Feld 9,27, Merker 9.5|9.27', [E.zb_ziel_qm.value, E.zb_ziel_bremse.value, meld.length], ['9,27', '9.5|9.27', 1]);
  meld = P.zielBremseUmtragen(P.modell());
  gleich('O12 zweites Zeichnen ändert nichts (kein Speichern bei jedem Laden)', [E.zb_ziel_qm.value, E.zb_ziel_bremse.value, meld.length], ['9,27', '9.5|9.27', 0]);
  w = P.modell().wohnungen[0];
  gleich('O13 nach dem Umtragen: 9,27, Eintrag 9,50 bleibt im Hinweis', [w.ziel_qm, w.ziel_bremse.eingetragen_qm, w.ziel_bremse.gekappt], [9.27, 9.5, true]);
  E.zb_bremse_ausnahme.value = '556f';
  P.zielBremseUmtragen(P.modell(), { jetzt: true });
  w = P.modell().wohnungen[0];
  gleich('O14 Ausnahme § 556f eingetragen: Eintrag 9,50 zurück, Merker weg', [E.zb_ziel_qm.value, E.zb_ziel_bremse.value, w.ziel_qm, w.ziel_bremse.ueber], ['9,50', '', 9.5, true]);
  E.zb_bremse_ausnahme.value = '';
  E.zb_ziel_qm.value = '9,00';
  P.zielBremseUmtragen(P.modell());
  gleich('O15 unter der Obergrenze: nichts umgetragen', [E.zb_ziel_qm.value, E.zb_ziel_bremse.value, P.modell().wohnungen[0].ziel_qm], ['9,00', '', 9]);
  /* fokussiertes Feld wird nicht angefasst (Tippen), erst auf change */
  E.zb_ziel_qm.value = '12';
  c.document.activeElement = E.zb_ziel_qm;
  P.zielBremseUmtragen(P.modell());
  gleich('O16 Eingabe 12 während des Tippens: Modell 9,27, das fokussierte Feld bleibt', [P.modell().wohnungen[0].ziel_qm, E.zb_ziel_qm.value], [9.27, '12']);
  P.zielBremseUmtragen(P.modell(), { jetzt: true });
  gleich('O16 auf change umgetragen: 9,27, Merker 12|9.27', [E.zb_ziel_qm.value, E.zb_ziel_bremse.value], ['9,27', '12|9.27']);
}
{
  const U = (feld, stash, zb) => JSON.stringify(P0._bremseUmtragenNeu(feld, stash, zb));
  const { P: P0 } = await bremseLauf({ plz: '52062' });
  gleich('O17 Bremse gilt nicht: Eintrag zurück', U('9,27', '9.5|9.27', { bremse_gilt: false, eingetragen_qm: 9.5, gekappt: false }), JSON.stringify({ feld: '9,50', stash: null }));
  gleich('O17 „bitte prüfen“: nichts anfassen', U('9,27', '9.5|9.27', { bremse_gilt: null, eingetragen_qm: 9.5, obergrenze_qm: null, gekappt: false }), 'null');
  gleich('O17 Obergrenze gestiegen (Mietspiegel-Zelle kam später): vom Eintrag aus neu', U('9,00', '9.5|9', { bremse_gilt: true, eingetragen_qm: 9.5, obergrenze_qm: 9.27, gekappt: true }), JSON.stringify({ feld: '9,27', stash: { ein: 9.5, auf: 9.27 } }));
  gleich('O17 Feld selbst geändert (8,80 unter der Grenze): nur der Merker fällt', U('8,80', '9.5|9.27', { bremse_gilt: true, eingetragen_qm: 8.8, obergrenze_qm: 9.27, gekappt: false }), JSON.stringify({ feld: null, stash: null }));
}
{
  /* MFH: Wohnung 1 und 2 mit 9,50, Wohnung 3 mit Ausnahme § 556e, Gewerbe (keine Bremse) */
  const EIN = [
    { nr: '1', wfl: '60', ist: '420', status: 'vermietet', ziel_qm: '9,50' },
    { nr: '2', wfl: '70', ist: '', status: 'leer', ziel_qm: '9,50' },
    { nr: '3', wfl: '50', ist: '350', status: 'vermietet', ziel_qm: '9,50', bremse_ausnahme: '556e' },
    { nr: 'G', art: 'gewerbe', wfl: '80', ist: '900', ziel_qm: '15' }
  ];
  const { P } = await bremseLauf({ plz: '52062', zb_vgl_qm: '8,43' }, EIN);
  let m = P.modell();
  gleich('O18 MFH-Modell: 9,27 / 9,27 / 9,50 (Ausnahme) / Gewerbe 15', m.wohnungen.map((w) => w.ziel_qm), [9.27, 9.27, 9.5, 15]);
  gleich('O18 Zielbild-Summe mit den zulässigen Mieten', Math.round(m.stufen.zielbild.miete_m * 100) / 100, Math.round((9.27 * 60 + 9.27 * 70 + 9.5 * 50 + 15 * 80) * 100) / 100);
  const meld = P.zielBremseUmtragen(m);
  gleich('O19 MFH umgetragen: Felder und Merker je Wohnung, Ausnahme und Gewerbe unverändert',
    [EIN.map((e) => e.ziel_qm), EIN.map((e) => e.ziel_bremse || null), meld.map((x) => x.nr)],
    [['9,27', '9,27', '9,50', '15'], [{ ein: 9.5, auf: 9.27 }, { ein: 9.5, auf: 9.27 }, null, null], ['1', '2']]);
  gleich('O19 zweites Zeichnen ändert nichts', P.zielBremseUmtragen(P.modell()).length, 0);
  /* Fenster „Einheiten erfassen“ (Arbeitsstand): Eingabe 10,00 -> 9,27, Merker 10 */
  const A = EIN.map((e) => Object.assign({}, e)); A[0].ziel_qm = '10,00';
  const neuF = P.zielBremseKappen(A[0], P.modell({ einheiten: A }), 0);
  gleich('O20 MFH-Fenster: Eingabe 10,00 auf 9,27 umgetragen', [neuF, A[0].ziel_bremse], ['9,27', { ein: 10, auf: 9.27 }]);
  const mr = P.mietrechtDaten(m, 0).zeilen.filter((x) => x.k === 'Zielmiete')[0];
  wahr('O21 Mietrecht je Wohnung: begrenzt mit Eintrag 9,50', mr && mr.gekappt && mr.ein === 9.5);
}

{
  /* v4060 · KETTENPROBE „maximale Miete“: EINE Stelle (js/miete-max.js, DpMieteMax), alle Anzeigen lesen daraus.
     Marcel 23.11.2026: „Heute steht in jedem Reiter etwas anderes.“ Gemessen an der Demostraße 5 (ETW 68 m², 620 €,
     Vergleichsmiete bis 7,40 €/m², keine Mietpreisbremse): der Reiter Miete zeigte 9,12 / 8,88 / 620 € und „mehr bei
     Neuvermietung“ zugleich. Hier laufen die ECHTEN Dateien (Kern, potenzial.js, miete-max.js, miete-demo.js,
     vivi-mieterhoehung.js) in einem Fenster und müssen dieselbe Zahl liefern. */
  async function maxLauf(feld, mfh, ags) {
    const c = fenster();
    const E = {};
    for (const [k, v] of Object.entries(feld)) E[k] = { id: k, value: v, addEventListener() {}, dispatchEvent() {}, closest() { return null; } };
    c.document.getElementById = (id) => E[id] || null;
    c.document.activeElement = null;
    c._dpPotenzial = { ags: ags || '05758012', plz: feld.plz || '32052' };
    if (mfh) { c._dpMfh = { einheiten: mfh, gebaeude: {} }; c.DpMfhEinheiten = { artMitEinheiten: () => true, maxPunkte: () => 2 }; }
    lade(c, JS('mietpotenzial-kern.js')); lade(c, JS('miete-regel.js')); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    lade(c, JS('miete-max.js')); lade(c, JS('miete-demo.js')); lade(c, JS('vivi-mieterhoehung.js'));
    return c;
  }
  const eurZ = (x) => Math.round(x * 100) / 100;

  /* K1 · Demostraße: über der Vergleichsmiete, Neuvermietung (120 %) unter heute */
  const c1 = await maxLauf({ plz: '32052', wfl: '68', nkm: '620', zb_vgl_qm: '7,40' }, null, '05758012');
  const M1 = c1.DpMieteMax.einheit(null);
  gleich('K1 Demostraße: heute, Vergleichsmiete, Bestand, Neuvermietung, Maximum',
    [M1.heute, M1.vgl.qm, M1.bestand.mehr, M1.neu && M1.neu.qm, M1.neu && M1.neu.mehr, M1.max],
    [620, 7.4, false, 8.88, false, 620]);
  wahr('K1 ein Satz: über der Vergleichsmiete, keine Erhöhung, auch Neuvermietung nicht mehr',
    /bereits über der ortsüblichen Vergleichsmiete \(bis 7,40 €\/m²\)/.test(M1.satz) && /nicht möglich/.test(M1.satz) && /Auch bei Neuvermietung nicht mehr/.test(M1.satz) && !/–|;/.test(M1.satz));
  const D1 = c1.DpMieteDemo.daten();
  gleich('K2 Reiter Miete liest dieselben Zahlen (soll, Neuvermietung, Spielraum-Wort)',
    [D1.W[0].soll, D1.W[0].neuM, D1.W[0].neuMehr, D1.W[0].st, D1.W[0].satz], [M1.bestand.monat, M1.neu.monat, false, 'ueb', M1.satz]);
  gleich('K3 ViVi-Knopf: kein Spielraum, wie die zentrale Stelle', c1.DpViviMieterhoehung.spielraum(null), M1.bestand.mehr);

  /* K4 · Haus mit drei Wohnungen: unter der Vergleichsmiete (Potenzial), darüber, leer */
  const EIN = [
    { nr: '1', wfl: '60', ist: '420', status: 'vermietet', lage: 'EG' },
    { nr: '2', wfl: '50', ist: '450', status: 'vermietet', lage: 'OG' },
    { nr: '3', wfl: '70', ist: '', status: 'leer', lage: 'DG' }
  ];
  const c2 = await maxLauf({ plz: '32052', zb_vgl_qm: '8,00' }, EIN, '05758012');
  const A2 = c2.DpMieteMax.alle();
  const D2 = c2.DpMieteDemo.daten();
  gleich('K4 Haus: je Wohnung Bestand mehr / Neuvermietung mehr / leer', A2.W.map((x) => [x.bestand.mehr, !!(x.neu && x.neu.mehr), x.leer]),
    [[true, true, false], [false, true, false], [false, true, true]]);
  gleich('K5 Haus: Reiter Miete = zentrale Stelle, Wohnung für Wohnung (soll, Neuvermietung, Satz)',
    D2.W.map((x) => [eurZ(x.soll), eurZ(x.neuM), x.satz]), A2.W.map((x) => [eurZ(x.bestand.monat), eurZ(x.neu ? x.neu.monat : 0), x.satz]));
  gleich('K6 Haus: ViVi-Knopf je Wohnung = Bestand mit Spielraum', A2.W.map((x) => c2.DpViviMieterhoehung.spielraum(x.i)), A2.W.map((x) => !x.leer && x.bestand.mehr));
  wahr('K7 Wohnung 1: Kappung 20 % (420 → 504), Satz nennt die Erhöhung', eurZ(A2.W[0].bestand.monat) === 480 || eurZ(A2.W[0].bestand.monat) === 504 ? /Mieterhöhung auf/.test(A2.W[0].satz) : false);
  wahr('K8 Leer: Satz nennt die Neuvermietung mit Regel', /^Leer\. Bei Neuvermietung bis/.test(A2.W[2].satz));

  /* v4290 · Marcel 23.11.2026: Ist-Miete nie setzen, nur Hinweis. Geplante Miete über dem Maximum: Feld = Rechnung,
     mit Meldung, bis weggeklickt. */
  gleich('AA1 Demostraße: Ist 9,12 über der Höchstmiete 8,88, heute bleibt 620 €, Markierung am Ergebnis',
    [M1.heute, M1.ueber_hoechst && M1.ueber_hoechst.ist_qm, M1.ueber_hoechst && M1.ueber_hoechst.max_qm], [620, 9.12, 8.88]);
  wahr('AA2 Satz nennt die Höchstmiete und das Risiko, ohne Gedankenstrich und Semikolon',
    /* M1a · ohne Bremse keine „zulässige Höchstmiete“, sondern der Hinweis auf § 5 WiStG über 120 % der Vergleichsmiete */
    /mehr als 20 % über der Vergleichsmiete \(120 % sind 8,88 €\/m²\)/.test(M1.satz) && /§ 5 WiStG/.test(M1.satz) && /ändert sie nicht/.test(M1.satz) && /Herabsetzung oder Rückzahlung/.test(M1.satz) && !/–|—|;/.test(M1.satz), M1.satz);
  const mr1 = c1.DpPotenzial.mietrechtDaten(c1.DpPotenzial.modell(), 0).zeilen.filter((x) => x.ist_ueber)[0];
  wahr('AA3 Rechtsbox: Zeile „Heutige Miete“ über der Höchstmiete 8,88, Feld nkm unverändert', mr1 && mr1.bad && mr1.hoechst_qm === 8.88 && c1.document.getElementById('nkm').value === '620', mr1 && mr1.u);
  const mrU = c2.DpPotenzial.mietrechtDaten(c2.DpPotenzial.modell(), 0).zeilen.filter((x) => x.ist_ueber)[0];
  wahr('AA4 Gegenprobe: Wohnung unter der Vergleichsmiete hat keinen Hinweis', !mrU);
  const c3 = await maxLauf({ plz: '32052', wfl: '68', nkm: '500', zb_vgl_qm: '7,40', zb_ziel_qm: '9,00', zb_ziel_bremse: '', zb_bremse_ausnahme: '' }, null, '05758012');
  const P3 = c3.DpPotenzial, E3 = (id) => c3.document.getElementById(id);
  P3.zielBremseUmtragen(P3.modell(), { jetzt: true });
  const w3 = P3.modell().wohnungen[0];
  gleich('AA5 Zielmiete 9,00 ohne Bremse: Feld und Rechnung beide 8,88, Merker 9|8.88', [E3('zb_ziel_qm').value, w3.ziel_qm, E3('zb_ziel_bremse').value], ['8,88', 8.88, '9|8.88']);
  const t3 = P3.zielDeckelText(w3.ziel_bremse, E3('zb_ziel_bremse').value);
  gleich('AA6 Meldung an der Wohnung', t3, 'Eingegeben 9,00 €/m², gesetzt auf die zulässige Höchstmiete 8,88 €/m² (120 % des Oberwerts).');   /* v7410 Wortlaut */
  E3('zb_ziel_bremse').value = '9|8.88|q';
  gleich('AA7 weggeklickt: keine Meldung mehr, Wert bleibt gesetzt', [P3.zielDeckelText(P3.modell().wohnungen[0].ziel_bremse, E3('zb_ziel_bremse').value), P3.modell().wohnungen[0].ziel_qm], ['', 8.88]);
  P3.zielBremseUmtragen(P3.modell(), { jetzt: true });
  gleich('AA8 zweites Zeichnen hält die Quittung (idempotent)', E3('zb_ziel_bremse').value, '9|8.88|q');
  E3('zb_ziel_qm').value = '8,50';
  P3.zielBremseUmtragen(P3.modell(), { jetzt: true });
  gleich('AA9 Wert selbst unter das Maximum geändert: Merker und Meldung weg, Feld = Rechnung', [E3('zb_ziel_qm').value, E3('zb_ziel_bremse').value, P3.modell().wohnungen[0].ziel_qm], ['8,50', '', 8.5]);

  /* K9 · alle Anzeigen lesen nur aus DpMieteMax (Quelltext) */
  const md = fs.readFileSync(JS('miete-demo.js'), 'utf8'), vmh = fs.readFileSync(JS('vivi-mieterhoehung.js'), 'utf8'), kim = fs.readFileSync(JS('ki-miete.js'), 'utf8'), ix = fs.readFileSync(path.join(path.dirname(JS('x')), '..', 'index.html'), 'utf8');
  wahr('K9 Reiter Miete, ViVi-Knopf und Mietpreis-Analyse lesen DpMieteMax; keine eigene 120-%-Rechnung mehr im Reiter Miete',
    /DpMieteMax\.alle\(\)/.test(md) && !/vgl \* fo/.test(md) && /M\.einheit\(/.test(vmh) && /DpMieteMax\.alle\(\)/.test(kim) && /DpMieteMax\.wieHtml\(\)/.test(kim) && /js\/miete-max\.js\?v=/.test(ix) && ix.indexOf('js/miete-max.js') < ix.indexOf('js/miete-demo.js'));
}

/* ── V · v6310 · Stand der nächsten Erhöhung je Vertragsart, „ohne Mieterhöhung weiter“, Felder im App-Standard ─────────────
   Marcel 06.12.2026: „… ohne Mieterhöhung weitermacht. Dann wird es grün. Geht das auch für Index- und Staffelmieten?“ */
{
  const H6 = '2026-12-06', ES = (o) => K.erhoehungStand(Object.assign({ heute: H6 }, o));
  let e = ES({ mv_art: '', s558: { luft: true, auf: 700, wirksam_ab: '2027-03' } });
  gleich('V1 § 558 mit Luft: offen, Termin, neue Miete', [e.art, e.stand, e.erledigt, e.termin, e.auf], ['558', 'offen', false, '2027-03-01', 700]);
  e = ES({ mv_art: '', s558: { luft: true, auf: 700 }, verzicht: { am: H6, bis: '2027-12-06', grund: 'Mieter; langjährig' } });
  gleich('V2 ohne Erhöhung weiter: erledigt bis zum Datum, Grund ohne „;“', [e.stand, e.erledigt, e.termin, /;/.test(e.text)], ['verzichtet', true, '2027-12-06', false]);
  e = ES({ mv_art: '', s558: { luft: true, auf: 700 }, verzicht: { am: '2025-12-01', bis: '2026-12-01' } });
  gleich('V3 Entscheidung abgelaufen: der Punkt erscheint wieder (offen)', e.stand, 'offen');
  e = ES({ mv_art: '', s558: { luft: true, auf: 700 }, liste: [{ datum: '2027-02-01', art: '558', auf: 690 }] });
  gleich('V4 künftige Erhöhung eingetragen: erledigt (eingetragen)', [e.stand, e.erledigt, e.auf], ['eingetragen', true, 690]);
  e = ES({ mv_art: '', s558: { luft: false }, liste: [{ datum: '2026-04-01', art: '558', auf: 690 }] });
  gleich('V5 Erhöhung im Jahr umgesetzt, keine Luft mehr: erledigt', [e.stand, e.erledigt], ['umgesetzt', true]);
  e = ES({ mv_art: '', s558: { luft: false } });
  gleich('V6 nichts offen, nichts umgesetzt: nicht grün (wie bisher „läuft“)', [e.stand, e.erledigt], ['nichts', false]);
  e = ES({ mv_art: 'staffel', ist: 800, staffel: { naechste: '2026-05-01', wert: '20', art: 'betrag', rhythmus: '1' } });
  gleich('V7 Staffel fällig: offen, 800 + 20 = 820 €', [e.art, e.stand, e.auf, e.termin], ['staffel', 'offen', 820, '2026-05-01']);
  e = ES({ mv_art: 'staffel', ist: 800, staffel: { naechste: '2027-05-01', wert: '2,5', art: 'prozent' }, liste: [{ datum: '2026-05-01', art: 'staffel', auf: 800 }] });
  gleich('V8 Staffel im Jahr umgesetzt, nächste 2027: erledigt, 800 × 1,025 = 820 €', [e.stand, e.erledigt, e.auf], ['umgesetzt', true, 820]);
  e = ES({ mv_art: 'staffel', ist: 800, staffel: { naechste: '2027-05-01', wert: '20', art: '' } });
  gleich('V9 Staffel ohne Einheit: keine erfundene Miete, fehlt genannt', [e.stand, e.auf, e.fehlt.length], ['kommt', null, 1]);
  e = ES({ mv_art: 'staffel', ist: 800, staffel: {} });
  gleich('V10 Staffel ohne Termin: fehlt', [e.stand, e.fehlt[0]], ['fehlt', 'Termin der nächsten Staffel']);
  e = ES({ mv_art: 'index', letzte: '2025-11-01' });
  gleich('V11 Index ohne VPI-Ergebnis, letzte Anpassung 11/2025: offen ab sofort, wirksam 02/2027, Höhe offen', [e.stand, e.termin, e.wirksam_ab, e.auf], ['offen', '2026-12-01', '2027-02', null]);
  e = ES({ mv_art: 'index', letzte: '2026-06-01' });
  gleich('V12 Index, letzte Anpassung 06/2026: Erklärung frühestens 04/2027 (§ 557b Abs. 2 und 3)', [e.stand, e.termin, e.wirksam_ab], ['kommt', '2027-04-01', '2027-06']);
  e = ES({ mv_art: 'index', letzte: '2025-06-01', index: { ok: true, naechste: { erklaerung: '2026-12', wirksam: '2027-02', miete_neu: 712.4, plus_monat: 12.4 } } });
  gleich('V13 Index mit VPI-Ergebnis: neue Miete aus DpIndexmiete', [e.stand, e.auf], ['offen', 712.4]);
  e = ES({ mv_art: 'index', letzte: '2025-06-01', index: { ok: true, naechste: { erklaerung: '2026-12', wirksam: '2027-02', miete_neu: 700, plus_monat: 0 } } });
  gleich('V14 Index ohne Anstieg: nicht offen', e.stand, 'nichts');
  e = ES({ mv_art: 'index', letzte: '2025-11-01', s558: { luft: true, auf: 900 } });
  gleich('V15 Index: § 558-Luft zählt nie (§ 557b Abs. 2 Satz 3)', [e.art, e.auf], ['index', null]);
  gleich('V16 Gewerbe: kein Schritt', ES({ mv_art: 'gewerbe' }).stand, 'nichts');
  gleich('V17 Vorschlag „ohne Erhöhung bis“: Staffel die nächste, sonst in einem Jahr', [K.verzichtVorschlag({ mv_art: 'staffel', heute: H6, staffel: { naechste: '2026-05-01', rhythmus: 1 } }), K.verzichtVorschlag({ mv_art: 'staffel', heute: H6, staffel: { naechste: '2027-03-01', rhythmus: 2 } }), K.verzichtVorschlag({ heute: H6 })], ['2027-05-01', '2029-03-01', '2027-12-06']);
  wahr('V18 alle Texte ohne „–“ und „;“', [ES({ mv_art: 'staffel', ist: 800, staffel: { naechste: '2026-05-01', wert: '20', art: 'betrag' } }), ES({ mv_art: 'index', letzte: '2025-11-01' }), ES({ mv_art: '', s558: { luft: true, auf: 700 } }), ES({ mv_art: 'staffel', staffel: {} })].every((x) => !/[–—;]/.test(x.text)));
  /* mieterhoehungen.js (echt im vm): Prüfung der Entscheidung, Staffel-Termin, Felder im App-Standard */
  const cM = fenster(); lade(cM, JS('mieterhoehungen.js'));
  const E6 = cM.DpErhoehungen;
  gleich('V19 Entscheidung: Datum Pflicht, nach heute, höchstens 5 Jahre', [!!E6.verzichtAus({}, H6).fehler, !!E6.verzichtAus({ bis: H6 }, H6).fehler, !!E6.verzichtAus({ bis: '2032-12-07' }, H6).fehler, E6.verzichtAus({ bis: '2027-12-06', grund: ' x ' }, H6).verzicht.bis], [true, true, true, '2027-12-06']);
  gleich('V20 Staffel eingetragen: nächster Termin rückt um den Rhythmus, offene Staffeln zählen herunter', E6.staffelWeiter({ mv_art: 'staffel', mv_naechste_anpassung: '2026-05-01', mv_rhythmus_jahre: '1', mv_stufen_offen: '3' }, { art: 'staffel', datum: '2026-05-01' }), { mv_naechste_anpassung: '2027-05-01', mv_stufen_offen: '2' });
  gleich('V21 letzte Staffel eingetragen: kein weiterer Termin', E6.staffelWeiter({ mv_art: 'staffel', mv_naechste_anpassung: '2026-05-01', mv_rhythmus_jahre: '1', mv_stufen_offen: '1' }, { art: 'staffel', datum: '2026-05-01' }), { mv_naechste_anpassung: '', mv_stufen_offen: '0' });
  const fh = E6.felderHtml({ art: 'index', von: 650 }, { miete_zuletzt: 650 });
  wahr('V22 Felder im App-Standard: .f/.iw, type="text" mit €-Präfix, kein eigener Feldstil, keine harte Grauzahl', /class="f dp-erh-breit"><label>Art<\/label><div class="iw"><select/.test(fh) && (fh.match(/type="text" inputmode="decimal" class="trl"/g) || []).length === 2
    && /<option value="index" selected>/.test(fh) && !/\.dp-erh-f input/.test(fs.readFileSync(JS('mieterhoehungen.js'), 'utf8')) && !/#6B645A/i.test(fs.readFileSync(JS('mieterhoehungen.js'), 'utf8')));
  const vh = E6.verzichtHtml('2027-12-06');
  wahr('V23 „Ohne Mieterhöhung weiter“: Datum vorbelegt, Grund freiwillig, Knopf', /data-erh-verz="bis" value="2027-12-06"/.test(vh) && /data-erh-verz="grund"/.test(vh) && /data-erh-verzicht="1">Ohne Mieterhöhung weiter</.test(vh) && !/[–;]/.test(vh.replace(/<[^>]+>/g, '')));
  const ja = fs.readFileSync(JS('jahresabgleich.js'), 'utf8');
  wahr('V24 Jahresabgleich: Stand aus dem Kern (erhoehungStand), grün im laufenden Jahr, Knopf „Ohne Erhöhung weiter“ und „Rückgängig“',
    /K\.erhoehungStand\(/.test(ja) && /if \(mz && mz\.gruen\) s\.miete = 'ok'/.test(ja) && /knopf\('mh-verzicht', 'Ohne Erhöhung weiter'/.test(ja) && /knopf\('mh-verzicht-weg', 'Rückgängig'/.test(ja) && /a === 'mh-verzicht'/.test(ja));
  const mc = fs.readFileSync(path.join(WURZEL, 'backend/src/services/mcp/mieterhoehung.js'), 'utf8');
  wahr('V25 Connector rechnet mit derselben Regel (Km.erhoehungStand, _mh_verzicht)', /Km\.erhoehungStand\(/.test(mc) && /_mh_verzicht/.test(mc));
}

/* ── W · v7330 · Mietpotenzial bei Leerstand getrennt (Marcel 10.12.2026: „ja, aber gerne auch zusammen“) ─────────────
   Testobjekt Lindenallee 14 (Herford, 518 m², Ist 3.660 €, Whg. 5 mit 72 m² leer, Oberwert 8,40 €/m², Kappung 20 %, keine Bremse).
   Vorher: in drei Jahren 4.351 € (8,40 × 518, auch die leere Fläche). Jetzt Bestand und Neuvermietung getrennt, Summe für Stufe 2 und Score.
   Ohne Leerstand: Ergebnis Byte für Byte wie qc-auswertung.js aus git HEAD bzw. --alt=<Datei> (Gegenprobe gegen die alte Datei). */
{
  const QA_NEU = JS('qc-auswertung.js');
  const ALT = typeof ARG.alt === 'string' ? ARG.alt : null;
  let altQuelle = null;
  /* Stand vor v7330: Commit 62fc2f97f (Staging 10.12.2026), sonst --alt=<Datei> */
  try { altQuelle = ALT ? fs.readFileSync(ALT, 'utf8') : (await import('node:child_process')).execSync('git show 62fc2f97f:frontend/js/qc-auswertung.js', { cwd: WURZEL, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { altQuelle = null; }
  const kontext = (quelle) => {
    const c = fenster();
    ['mietpotenzial-kern.js', 'dscr-engine.js', 'deal-kpis.js', 'score-tiers.js', 'qc-heuristik.js', 'dealscore.js', 'qc-score-weg.js'].forEach((d) => lade(c, JS(d)));
    vm.runInContext(quelle, c, { filename: 'qc-auswertung.js' });
    return c;
  };
  const cN = kontext(fs.readFileSync(QA_NEU, 'utf8'));
  const QN = cN.QcAuswertung, KmN = cN.DpMietpotenzial;
  const ms = (oben, mittel) => ({ werte: { oben: oben, mittel: mittel } });
  const basisI = { nkm: '3660', wfl: '518', bj: '1996', kp: '1090000', hg: '600', hg_split: '22', ek: '200000', zins: '3,8', tilg: '1,5', plz: '32049', ort: 'Herford' };
  const ortNW = { land: 'Nordrhein-Westfalen', ort: 'Herford' };
  const opt = (Q, Km, x) => Object.assign({ Km: Km, kappDaten: KAPP, ort: ortNW, teile: {}, card: { mm: { low: 3900, med: 4280, high: 4700 } }, avm: null,
    abStufen: { angespannt: 10, mittel: 15 }, msRoh: ms(8.40, 6.95), faktorOhne: 1.2 }, x || {});
  const voll = (Q, Km, i, x) => {
    const mp = Q.mietpotenzial(i, opt(Q, Km, x));
    const sc = Q.score(i, { knkPct: 10, leerPct: 0, mp: mp, marktwert: 1000000 });
    const D = Q.urteilDaten ? Q.urteilDaten(sc, i, sc.kpi, { mw: 1000000, zielBmr: 5 }) : {};
    const B = Q.bewertung(sc, i, null, [], [], { D: D, mp: mp });
    return { mp: mp, sc: sc, B: B, html: Q.bewertungHtml(B) };
  };
  /* W1–W6 · ohne Leerstand gleich der alten Datei (sechs Fälle: Kappung greift, Oberwert greift, Miete am Oberwert, ohne Mietspiegel, mit Zusatzmieten, ETW) */
  const faelle = [
    [basisI, {}], [Object.assign({}, basisI, { nkm: '2800' }), {}], [Object.assign({}, basisI, { nkm: '4400' }), {}],
    [basisI, { msRoh: null }], [Object.assign({}, basisI, { nkm: '3870', nkm_stp: '210' }), {}],
    [Object.assign({}, basisI, { nkm: '520', wfl: '64', kp: '149000', hg: '250' }), { card: { mm: { low: 480, med: 540, high: 600 } } }]
  ];
  if (altQuelle) {
    const cA = kontext(altQuelle);
    faelle.forEach(([i, x], j) => {
      const a = voll(cA.QcAuswertung, cA.DpMietpotenzial, i, x), b = voll(QN, KmN, i, x);
      /* v7400b · Satz bei Neuvermietung (neu, grenze_monat) und seine Texte (Karte Mietpotenzial, Satz zur Miete, HTML) ändern sich
         gewollt (Abschnitt X). Alles andere bleibt Byte für Byte, der Score ohne Leerstand auch. */
      const ohneNeu = (r) => JSON.stringify([r.mp, r.sc, Object.assign({}, r.B, { potenzial: null, miete: r.B.miete ? Object.assign({}, r.B.miete, { pot: null }) : null })],
        (k, v) => (k === 'neu' || k === 'grenze_monat' ? null : v));   /* auch sc.kpi.mietpot trägt die Mietkette */
      gleich('W' + (j + 1) + ' ohne Leerstand Byte für Byte wie vorher (Mietkette ohne Neuvermietung, Score, Karte ohne Mietpotenzial)', ohneNeu(b), ohneNeu(a));
    });
    /* W7 · auch eine Mieterliste OHNE leere Wohnung ändert nichts (der Aufrufer gibt dann keine wohnungen, teileAus liefert null) */
    const a7 = voll(cA.QcAuswertung, cA.DpMietpotenzial, basisI, {}), b7 = voll(QN, KmN, basisI, { wohnungen: null, leerFlaeche: null });
    const scOhneNeu = (x) => JSON.stringify(x, (k, v) => (k === 'neu' || k === 'grenze_monat' ? null : v));
    gleich('W7 wohnungen null und leerFlaeche null: Score wie vorher', scOhneNeu(b7.sc), scOhneNeu(a7.sc));
  } else { n++; fehler++; console.log('  FEHLER W1: alte qc-auswertung.js nicht lesbar (--alt=<Datei>)'); }

  /* W8–W14 · Lindenallee mit Mieterliste (Werte der Mietleiter, B.5): Bestand +63 €, Whg. 5 8,34 €/m² = 600,48 € */
  const W = { quelle: 'mietleiter', bestand: { ist_monat: 3660, zulaessig_monat: 3723, flaeche_m2: 446, wohnungen: 7 },
    leer: [{ nr: '5', wfl_m2: 72, satz_qm: 8.34, monat: 600.48 }], bremse_gilt: false, alle_neu_monat: 4500 };
  const v0 = voll(QN, KmN, basisI, {}), v1 = voll(QN, KmN, basisI, { wohnungen: W });
  gleich('W8 vorher (ohne Leerstandsangabe): in drei Jahren 4.351 € = 8,40 × 518', Math.round(v0.mp.zul.miete_monat), 4351);
  const T = v1.mp.teile;
  gleich('W9 Bestand je Wohnung: 3.660 → 3.723 (+63)', [T.bestand.quelle, T.bestand.ist_monat, T.bestand.zulaessig_monat, T.bestand.plus_monat], ['wohnungen', 3660, 3723, 63]);
  gleich('W10 Neuvermietung leer: 72 m² × 8,34 = 600,48 €', [T.leer.flaeche_m2, T.leer.satz_qm, T.leer.ziel_monat, T.leer.plus_monat], [72, 8.34, 600.48, 600.48]);
  gleich('W11 zusammen 4.323,48 € (+663,48, +18,13 %)', [T.gesamt.ziel_monat, T.gesamt.plus_monat, T.gesamt.plus_pct], [4323.48, 663.48, 18.13]);
  gleich('W12 Zielkaufpreis Stufe 2 rechnet mit der Summe (nkm_3j)', v1.mp.nkm_3j, 4323.48);
  const pctW = v1.sc.breakdown.filter((c) => c.key === 'potenzial')[0];
  wahr('W13 Teilscore Potenzial nimmt die Summe (+18,1 % in 3 J.)', /\+18,1 %/.test(pctW.input));
  wahr('W14 Balken und Text: Bestand, Neuvermietung leer, zusammen, kein „;“ und kein „–“',
    v1.B.potenzial && v1.B.potenzial.balken.map((b) => b.t).join('|') === 'Ist heute|Bestand in 3 Jahren|mit Neuvermietung leer|Neuvermietung aller Einheiten'
    && /Bestand \(7 vermietete Einheiten/.test(v1.B.potenzial.text) && /Leer \(Wohnung 5/.test(v1.B.potenzial.text) && /Zusammen: <b>4\.323 €/.test(v1.B.potenzial.text)
    && !/[;–]/.test(v1.B.potenzial.text + v1.B.potenzial.fuss));
  wahr('W15 zweite Stufe sagt „Bestand plus Neuvermietung leer“', v1.B.ziel && v1.B.ziel.zweite && /Bestand plus Neuvermietung leer/.test(v1.B.ziel.zweite.unter));
  /* W16 · leere Wohnung schon in der Miete (Neu rechnen mit 4.260,48 €): Neuvermietung plus 0, nichts doppelt */
  const v2 = voll(QN, KmN, Object.assign({}, basisI, { nkm: '4260,48' }), { wohnungen: W });
  gleich('W16 leere Wohnung schon in der Nettokaltmiete: kein doppeltes Plus', [v2.mp.teile.leer.heute_monat, v2.mp.teile.leer.plus_monat, v2.mp.teile.gesamt.ziel_monat], [600.48, 0, 4323.48]);
  /* W17 · ohne Mieterliste, leere Fläche bekannt: Hausebene nur über 446 m² (8,40 × 446 = 3.746,40), leer mit dem Neuvermietungssatz der Kette */
  const v3 = voll(QN, KmN, basisI, { leerFlaeche: 72 });
  gleich('W17 Hausebene: Bestand auf 446 m² (+86,40), leer mit Satz der Kette', [v3.mp.teile.bestand.quelle, v3.mp.teile.bestand.flaeche_m2, v3.mp.teile.bestand.plus_monat, v3.mp.teile.leer.satz_qm === v3.mp.neu.qm],
    ['haus', 446, 86.4, true]);
  /* W18 · Gegenproben: ohne Leerstand kein teile, mit Leerstand anderes Ergebnis als vorher (die Prüfung fängt eine fehlende Trennung) */
  wahr('W18 Gegenprobe: ohne Leerstand kein teile, mit Leerstand andere Stufe 2 als vorher', !v0.mp.teile && v1.mp.nkm_3j !== v0.mp.nkm_3j && v3.mp.nkm_3j !== v0.mp.nkm_3j);
  /* W19 · Gegenprobe gegen die alte Datei: sie kennt wohnungen nicht, rechnet weiter 4.351 € */
  if (altQuelle) { const cA = kontext(altQuelle); const a = voll(cA.QcAuswertung, cA.DpMietpotenzial, basisI, { wohnungen: W }); gleich('W19 Gegenprobe: alte Datei ignoriert die Mieterliste (4.351 €)', Math.round(a.mp.nkm_3j), 4351); }
  /* W21 · v7350 · Befund beim Dreh: nach „Neu rechnen“ (Miete heute 4.260,48 mit der leeren Wohnung) zeigte „Bestand in 3 Jahren“ 4.323 statt
     3.723 €, weil die Zeile Miete heute plus Erhöhung rechnete. Jetzt Bestand heute plus Erhöhung, vor und nach dem Neurechnen gleich. */
  const bB = (v) => v.B.potenzial.balken.filter((b) => b.t === 'Bestand in 3 Jahren')[0];
  gleich('W21 v7350 Bestand in 3 Jahren vor und nach „Neu rechnen“ 3.723 €, mit leer 4.323 €', [Math.round(bB(v1).v), Math.round(bB(v2).v), Math.round(v2.mp.teile.gesamt.ziel_monat), Math.round(v2.mp.teile.leer.ziel_monat)],
    [3723, 3723, 4323, 600]);
  wahr('W22 v7350 Text nach „Neu rechnen“: Bestand bis 3.723 €, zusammen 4.323 €, Plus des Balkens gegen den Bestand (+2 %)',
    /Bestand \(7 vermietete Einheiten[^)]*\): bis <b>3\.723 €<\/b>/.test(v2.B.potenzial.text) && /Zusammen: <b>4\.323 €/.test(v2.B.potenzial.text) && bB(v2).plus === '+2 %');
  wahr('W23 v7350 Gegenprobe: die alte Zeile (Miete heute plus Erhöhung) ergäbe nach dem Neurechnen 4.323 €, also ein anderes Ergebnis',
    Math.round(4260.48 + v2.mp.teile.bestand.plus_monat) === 4323 && Math.round(bB(v2).v) !== 4323);
  /* W20 · der gespiegelte Kern im Backend ist dieselbe Datei */
  const sp = path.join(WURZEL, 'backend/src/generated/rechenkerne/qc-auswertung.js');
  wahr('W20 Backend-Spiegel enthält teileLeerstand (rechenkerne-spiegeln gelaufen)', fs.existsSync(sp) && /function teileLeerstand/.test(fs.readFileSync(sp, 'utf8')));

  /* ── X · v7400b · Neuvermietung im Quick-Check nach Marcels Investor-Regel (Marktdurchschnitt nach Abschlag, sobald eine
     Angebotsmiete vorliegt, Faktor nur als Rückfall mit Satz). EIN Kern: dieselbe Zahl wie DpMietpotenzial.marktQmObjekt am Objekt
     und im Connector (mcp/mietspiegel.js routeAnfrage). ── */
  {
    const ST = { angespannt: 22, mittel: 10, entspannt: 5 };
    const cfgX = { stufen: ST, entspannt_unter_einwohner: 20000 };
    const iX = Object.assign({}, basisI, { nkm: '3000' });
    const mpX = (Q, Km, ort, x) => Q.mietpotenzial(Object.assign({}, iX, (x && x.i) || {}), Object.assign({ Km: Km, kappDaten: KAPP, ort: ort, teile: {}, card: { mm: { low: 3900, med: 4280, high: 4700 } },
      avm: null, abStufen: ST, msRoh: null, faktorOhne: 1.2 }, x || {}));
    const objQm = (Km, ags, bj) => Km.marktQmObjekt((f) => ({ ds2_marktmiete: 4280 / 518, baujahr: bj || '1996' })[f], { cfg: cfgX, kapp_daten: KAPP, ags: ags });
    /* v7410 · Marcel 10.12.2026: Maximum = Oberwert × Faktor (mit Bremse + 10 %), Schnitt und Spanne aus der genauesten Quelle
       (Mietspiegel, sonst Näherung), Angebote im Umkreis nachrangig. Der Abschlag zählt bei der Neuvermietung nicht mehr. */
    /* X1 ohne Mietspiegel, mit Angebotsmiete: der Schnitt der Angebote selbst, ohne Abschlag */
    const x1 = mpX(QN, KmN, { ags: '05758012' });
    gleich('X1 ohne Mietspiegel, mit Angebotsmiete: Schnitt der Angebote ohne Abschlag (8,26 €/m²)', [x1.neu.basis, x1.neu.qm, x1.neu.herkunft, x1.neu.qm === KmN.marktQmNeu((f) => ({ ds2_marktmiete: 4280 / 518 })[f])],
      ['markt', 8.26, 'Angebote im Umkreis', true]);
    /* X2 mit Mietspiegel: Oberwert 8,40 × 1,2, der Markt deckelt nicht */
    const x2 = mpX(QN, KmN, { ags: '05758012' }, { msRoh: ms(8.40, 6.95) });
    gleich('X2 mit Mietspiegel: Maximum 8,40 × 1,2 = 10,08, Schnitt 6,95 laut Mietspiegel, Angebote 8,26 nachrangig', [x2.neu.basis, x2.neu.qm, x2.neu.schnitt_qm, x2.neu.herkunft, x2.neu.angebote_satz],
      ['faktor', 10.08, 6.95, 'laut Mietspiegel', 'Angebote im Umkreis: Schnitt 8,26 €/m².']);
    /* X3 Kappung 15 % ohne Bremse (Ahrensburg): der Abschlag ändert die Neuvermietung nicht mehr (bis v7410 22 %) */
    const x3 = mpX(QN, KmN, { ags: '01062001' }, { msRoh: ms(8.40, 6.95) });
    gleich('X3 Ahrensburg: dieselbe Neuvermietung wie Herford, kein Abschlag', [x3.neu.basis, x3.neu.qm], ['faktor', 10.08]);
    /* X4 ohne Angebotsmiete: Maximum bleibt, Satz „Angebote im Umkreis liegen nicht vor“ */
    const x4 = mpX(QN, KmN, { ags: '05758012' }, { msRoh: ms(8.40, 6.95), card: null });
    wahr('X4 ohne Angebotsmiete: Maximum 10,08, Satz „Angebote im Umkreis liegen nicht vor“', x4.neu.basis === 'faktor' && x4.neu.qm === 10.08 && /Angebote im Umkreis liegen nicht vor/.test(x4.neu.text) && !x4.neu.angebote);
    /* X5 Mietpreisbremse (Köln): Oberwert plus 10 % */
    const x5 = mpX(QN, KmN, { ags: '05315000' }, { msRoh: ms(8.40, 6.95) });
    gleich('X5 Mietpreisbremse: Oberwert plus 10 % (9,24 €/m²)', [x5.neu.basis, x5.neu.qm], ['bremse', 9.24]);
    /* X6 Satz zur Miete über dem Markt ohne Mietspiegel: Schnitt der Angebote, kein Abschlag, kein „–“ oder „;“ */
    const iU = Object.assign({}, iX, { nkm: '5200' });
    const mU = QN.mietpotenzial(iU, { Km: KmN, kappDaten: KAPP, ort: { ags: '05758012' }, teile: {}, card: { mm: { low: 3900, med: 4280, high: 4700 } }, avm: null, abStufen: ST, msRoh: null, faktorOhne: 1.2 });
    const scU = QN.score(iU, { knkPct: 10, leerPct: 0, mp: mU, marktwert: 1000000 });
    const BU = QN.bewertung(scU, iU, null, [], [], { D: QN.urteilDaten(scU, iU, scU.kpi, { mw: 1000000, zielBmr: 5 }), mp: mU });
    wahr('X6 Satz zur Miete: „aktuellen Marktdurchschnitt der Angebote, also etwa 4.279 €“, kein Abschlag, kein „–“ oder „;“',
      /aktuellen Marktdurchschnitt der Angebote, also etwa 4\.279 €/.test(BU.miete.pot) && !/Abschlag/.test(BU.miete.pot) && !/[–;]/.test(BU.miete.pot));
    /* X7 Karte: Balken „Neuvermietung“, mit Mietspiegel der Text mit „das Maximum mit 120 % des Oberwerts“ und der Zeile Schnitt/Spanne */
    const vK = voll(QN, KmN, Object.assign({}, basisI, { nkm: '3300' }), { ort: { ags: '05758012' }, abStufen: ST });
    const tK = vK.B.potenzial ? vK.B.potenzial.balken.map((b) => b.t).join('|') : '';
    wahr('X7 Karte: Balken „Neuvermietung“ 5.221 € (10,08 × 518), Text mit Maximum und Zeile „Schnitt … laut Mietspiegel. Angebote im Umkreis …“',
      /\|Neuvermietung$/.test(tK) && Math.round(vK.B.potenzial.balken[2].v) === 5221 && /das Maximum mit 120 % des Oberwerts/.test(vK.B.potenzial.text)
      && /<span class="qc-nv-markt">Schnitt 6,95 €\/m² laut Mietspiegel\. Angebote im Umkreis: Schnitt 8,26 €\/m²\.<\/span>/.test(vK.B.potenzial.text) && !/[–;]/.test(vK.B.potenzial.fuss));
    /* XH · Hölderlinstr. 1 (einfacher Mietspiegel 7,13 / 7,48 / 7,93, Angebote 8,88 mit Spanne 7,62 bis 10,00, gemessen) */
    const xH = mpX(QN, KmN, { ags: '05758012' }, { msRoh: { werte: { unten: 7.13, mittel: 7.48, oben: 7.93 } }, card: { mm: { low: 7.62 * 518, med: 8.88 * 518, high: 10 * 518 } } });
    gleich('XH Hölderlinstr. 1: Maximum 9,52, Schnitt 7,48 und Spanne 7,13 bis 7,93 laut Mietspiegel, darunter Angebote 8,88 (7,62 bis 10,00)',
      [xH.neu.qm, xH.neu.einordnung, xH.neu.angebote_satz], [9.52, 'Schnitt 7,48 €/m², Spanne 7,13 bis 7,93 €/m² laut Mietspiegel.', 'Angebote im Umkreis: Schnitt 8,88 €/m², Spanne 7,62 bis 10,00 €/m².']);
    /* XH2 Gegenprobe: Angebote über dem Maximum heben es nicht, darunter deckeln sie es nicht */
    const xHo = mpX(QN, KmN, { ags: '05758012' }, { msRoh: { werte: { unten: 7.13, mittel: 7.48, oben: 7.93 } }, card: { mm: { low: 11 * 518, med: 12 * 518, high: 14 * 518 } } });
    const xHu = mpX(QN, KmN, { ags: '05758012' }, { msRoh: { werte: { unten: 7.13, mittel: 7.48, oben: 7.93 } }, card: { mm: { low: 4 * 518, med: 5 * 518, high: 6 * 518 } } });
    gleich('XH2 Gegenprobe: Angebote 12,00 bzw. 5,00 ändern das Maximum 9,52 nicht', [xHo.neu.qm, xHu.neu.qm], [9.52, 9.52]);
    /* X8 Score ohne Leerstand: unverändert gegen die Datei vor v7400b (Neuvermietung fließt dort nicht ein) */
    let altX = null; try { altX = (await import('node:child_process')).execSync('git show d0e3cc0e2:frontend/js/qc-auswertung.js', { cwd: WURZEL, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { altX = null; }
    if (altX) {
      const cA = kontext(altX);
      const sc = (Q, Km, x) => { const i = Object.assign({}, iX, x.i || {}); const m = Q.mietpotenzial(i, Object.assign({ Km: Km, kappDaten: KAPP, ort: { ags: '01062001' }, teile: {}, card: { mm: { low: 3900, med: 4280, high: 4700 } }, avm: null, abStufen: ST, msRoh: ms(8.40, 6.95), faktorOhne: 1.2 }, x));
        return [Q.score(i, { knkPct: 10, leerPct: 0, mp: m, marktwert: 1000000 }), m]; };
      const [sA] = sc(cA.QcAuswertung, cA.DpMietpotenzial, {}), [sN] = sc(QN, KmN, {});
      gleich('X8 ohne Leerstand: Score und Teilscores wie vor v7400b (Ahrensburg, Abschlag 10 → 22 %)', JSON.stringify([sN.score, sN.sub]), JSON.stringify([sA.score, sA.sub]));
      /* X9 mit leerer Fläche (Hausebene): nur der Teilscore Potenzial darf sich ändern, und er tut es (Gegenprobe) */
      const [lA, mA] = sc(cA.QcAuswertung, cA.DpMietpotenzial, { leerFlaeche: 72 }), [lN, mN] = sc(QN, KmN, { leerFlaeche: 72 });
      const ohneP = (s) => JSON.stringify(Object.assign({}, s.sub, { potenzial: null }));
      wahr('X9 mit Leerstand: Satz der leeren Fläche 7,44 → 10,08 €/m² (Oberwert × 1,2), nur Teilscore Potenzial anders, übrige Teilscores gleich',
        mA.teile.leer.satz_qm === 7.44 && mN.teile.leer.satz_qm === 10.08 && ohneP(lA) === ohneP(lN) && mA.teile.gesamt.plus_pct !== mN.teile.gesamt.plus_pct);
    } else { n++; fehler++; console.log('  FEHLER X8: Datei vor v7400b nicht lesbar'); }
    /* X10 v7410 · die Abschlagsstufen ändern die Neuvermietung nicht mehr, ohne Mietspiegel und ohne Angebote gibt es keine */
    const x10 = mpX(QN, KmN, { ags: '05758012' }, { abStufen: null });
    const x10b = mpX(QN, KmN, { ags: '05758012' }, { msRoh: null, card: null });
    wahr('X10 ohne Abschlagsstufen dieselbe Neuvermietung (8,26), ohne Mietspiegel und Angebote keine', x10.neu && x10.neu.qm === 8.26 && !x10b.neu);
    /* X11 App und Connector: angebotQm ist dieselbe Zahl, die mietpotenzial nimmt (Monat / Wohnfläche) */
    gleich('X11 angebotQm = Marktmiete / Wohnfläche (App und Connector geben sie an die Mietleiter)', Math.round(QN.angebotQm({ card: { mm: { med: 4280 } } }, 518) * 10000), Math.round(4280 / 518 * 10000));
  }
}

/* ── R · v7380 · Ist ≤ Soll ≤ Zielbild je Wohnung, Zeitpunkt des Soll, Sanierungshinweis (Marcel 10.12.2026) ───────────────────── */
{
  const KS = fs.readFileSync(JS('mietpotenzial-kern.js'), 'utf8');
  /* R1 · Kern über ein Raster: Soll nie unter Ist, Zielbild nie unter Soll, Zielbild nie unter der Neuvermietung */
  let r1 = 0, r1f = 0;
  for (const leer of [false, true]) for (const ist of [0, 300, 545, 820]) for (const soll of [null, 0, 300, 360, 458.2, 604.8, 640]) for (const nv of [null, 0, 300, 455, 545, 582, 700, 900]) {
    const r = K.zielbildReihe({ ist, leer, soll, neu: nv }); r1++;
    const istE = leer ? 0 : ist;
    const ok = r.soll >= istE - 1e-9 && (r.ziel == null ? !(nv > 0) : (r.ziel >= r.soll - 1e-9 && r.ziel >= nv - 1e-9 && (r.ziel === r.soll || r.ziel === nv)));
    if (!ok) { r1f++; if (r1f <= 3) console.log('  R1 ' + JSON.stringify({ ist, leer, soll, nv, r })); }
  }
  gleich('R1 Kern zielbildReihe über ' + r1 + ' Fälle: Ist ≤ Soll ≤ Zielbild, Zielbild = max(Soll, Neuvermietung)', r1f, 0);
  /* R2 · Marcels Beispiel: 5 €/m², +20 % in 3 Jahren = 6 €, Neuvermietung 9,70 → Zielbild 9,70 */
  const zl = K.zulaessig({ ist: 300, wfl: 60, vgl_qm: 9.7, kappung_pct: 20, letzte: '', heute: HEUTE });
  const nvM = K.neuvermietung({ markt_qm: 9.7, wfl: 60, vgl_qm: 9.7, bremse: { gilt: false } });
  const r2 = K.zielbildReihe({ ist: 300, soll: zl.miete_monat, neu: nvM.monat });
  gleich('R2 Marcel: Ist 5,00 €/m², Soll 6,00 €/m² (+20 % in 3 J.), Zielbild 9,70 €/m²', [zl.miete_monat / 60, r2.soll / 60, r2.ziel / 60, r2.quelle], [5 * 1.2, 6, 9.7, 'neuvermietung']);
  /* R3 · Befund v7375 Lindenallee: Whg. 1 Zielmiete 545 € unter Soll 604,80 €, Whg. 4 455 € unter 458,20 € → Zielbild = Soll */
  const l1 = K.zielbildReihe({ ist: 504, soll: 604.8, neu: 545 }), l4 = K.zielbildReihe({ ist: 410, soll: 458.2, neu: 455 });
  gleich('R3 Lindenallee Whg. 1 und 4: Zielbild = Soll, mit Hinweis', [l1.ziel, l1.ziel_angehoben, l4.ziel, l4.ziel_angehoben, /Mieterhöhung im Bestand bringt mehr/.test(l1.hinweise[0])], [604.8, true, 458.2, true, true]);
  /* R4 · Übervermietet setzen wir nicht an: eigene Soll unter Ist = Ist, mit Hinweis (Kern sollFuer und zielbildReihe) */
  const sU = K.sollFuer({ ist: 820, wfl: 60, status: 'vermietet', soll: 640 }, { kapp: { pct: 20 }, vgl_qm: 10, heute: HEUTE });
  const sV = K.sollFuer({ ist: 820, wfl: 60, status: 'vermietet', soll: 640, mv_art: 'staffel' }, { kapp: { pct: 20 }, vgl_qm: 10, heute: HEUTE });
  gleich('R4 eigene Soll 640 unter Ist 820: Soll = 820 (auch Staffel), Hinweis', [sU.miete, sU.unter_ist, sV.miete, sV.vertrag_monat, /unter der heutigen Miete/.test(sU.hinweise.join(' '))], [820, true, 820, 820, true]);
  /* R5 · Zeitpunkt: Datum bekannt und Sperrfrist um = ab sofort, Sperrfrist läuft = ab MM/JJJJ, ohne Datum = nach 3 Jahren */
  const zp = (letzte) => K.sollZeitpunkt(K.zulaessig({ ist: 300, wfl: 60, vgl_qm: 9.7, kappung_pct: 20, letzte, heute: '2026-12' }).termine, '2026-12');
  gleich('R5 Zeitpunkt des Soll', [zp('2024-06').text, zp('2026-06').text, zp('').text, zp('').art, zp('').bis], ['ab sofort', 'ab 06/2027', 'nach 3 Jahren, Datum der letzten Erhöhung fehlt', 'drei_jahre', '2029-12']);
  /* R6 · Sanierungshinweis nur aus Objekt und Unterlagen, keine Kosten, keine Miete */
  const sh = K.sanierungsHinweis({ baujahr: 1962, energieklasse: 'F', weg_sanierungen: [{ massnahme: 'Fassade dämmen', status: 'beschlossen', jahr: 2027 }, { massnahme: 'Dach', status: 'erledigt' }] });
  const shN = K.sanierungsHinweis({ baujahr: 2016, energieklasse: 'B', weg_sanierungen: [{ massnahme: 'Dach', status: 'abgeschlossen' }] });
  gleich('R6 Sanierungshinweis: drei Gründe mit Herkunft, Erledigtes nicht, neues Haus ohne Hinweis, keine Zahl in Euro',
    [sh.moeglich, sh.gruende.map((g) => g.art), sh.gruende.every((g) => g.herkunft), shN.moeglich, /€/.test(JSON.stringify(sh)), /[;–]/.test(JSON.stringify(sh))],
    [true, ['energie', 'baujahr', 'weg'], true, false, false, false]);
  /* R7 · App (potenzial.js modell) über alle Wohnungen eines Rasters: Ist ≤ Soll ≤ Zielbild, mit eingetragener Zielmiete und mit Vorschlag */
  const appLauf = async (kernQuelle) => {
    const c = fenster({ plz: '52062' });
    c.document.getElementById = (id) => (id === 'plz' ? { value: '52062', addEventListener() {}, dispatchEvent() {} } : null);
    c._dpPotenzial = { ags: '05334002', plz: '52062' };
    vm.runInContext(kernQuelle, c, { filename: 'mietpotenzial-kern.js' }); lade(c, JS('potenzial.js'));
    await c.DpPotenzial.kappungLaden();
    const E = [];
    for (const ist of ['', '300', '500', '820']) for (const soll of ['', '360', '600', '640']) for (const zq of ['', '6', '7', '9', '12']) for (const letzte of ['', '2024-01-01'])
      E.push({ nr: String(E.length + 1), wfl: '60', ist, status: ist ? 'vermietet' : 'leer', soll: ist ? soll : '', ziel_qm: zq, mv_letzte_erhoehung: letzte, vgl_qm: '9' });
    const m = c.DpPotenzial.modell({ einheiten: E });
    let bad = 0, mitZiel = 0, gehoben = 0;
    m.wohnungen.forEach((w) => {
      const ist = w.ist || 0, so = w.soll && w.soll.miete != null ? Math.max(ist, w.soll.miete) : ist;
      if (w.ziel != null) { mitZiel++; if (w.ziel < so - 0.005 || w.ziel < ist - 0.005) bad++; }
      if (w.ziel_reihe && w.ziel_reihe.ziel_angehoben) gehoben++;
    });
    return { n: m.wohnungen.length, bad, mitZiel, gehoben, summe: m.stufen };
  };
  const a7 = await appLauf(KS);
  gleich('R7 App modell: ' + a7.n + ' Wohnungen, ' + a7.mitZiel + ' mit Zielbild, keine unter Soll bzw. Ist (' + a7.gehoben + ' angehoben)', [a7.bad, a7.mitZiel > 50, a7.gehoben > 0], [0, true, true]);
  wahr('R8 App Summen: Ist ≤ Mieterhöhung ≤ Zielbild', a7.summe.bestand.miete_m <= (a7.summe.mieterhoehung ? a7.summe.mieterhoehung.miete_m : a7.summe.bestand.miete_m) + 0.005
    && (a7.summe.mieterhoehung ? a7.summe.mieterhoehung.miete_m : a7.summe.bestand.miete_m) <= a7.summe.zielbild.miete_m + 0.005);
  /* R9 · Gegenprobe: Regel aus dem Kern genommen (Zielbild = Neuvermietung) → das Raster findet Wohnungen unter dem Soll */
  const KSaus = KS.replace('if (nE < r.soll - 0.004) {', 'if (false) {');
  wahr('R9 Gegenprobe: Regel im Kern entfernt', KSaus !== KS);
  const a9 = await appLauf(KSaus);
  wahr('R9 Gegenprobe: ohne Regel liegen ' + a9.bad + ' Zielbilder unter dem Soll (rot)', a9.bad > 0);
  /* R10 · Connector (mieterhoehung.js leiter) mit demselben Kern: Zielbild nie unter der zulässigen Miete, eigene Zielmiete eingeschlossen */
  const req = (await import('node:module')).createRequire(import.meta.url);
  const MH = req(path.join(WURZEL, 'backend/src/services/mcp/mieterhoehung.js'));
  const KK = { DpMietpotenzial: K, kappDaten: KAPP };
  let r10 = 0, r10n = 0;
  for (const ist of [300, 500, 820]) for (const zq of [null, 6, 7, 9]) for (const soll of [null, 600]) {
    const x = MH.leiter(KK, { nr: '1', art: 'wohnen', wfl: 60, ist, status: 'vermietet', ziel_qm: zq, soll, letzte: '' },
      { vgl: { qm: 9, herkunft: 'Prüfer' }, ort: { ags: '05334002' }, heute: HEUTE, baujahr: 1960, faktorOhne: 1.2 });
    if (!x.ziel) continue; r10n++;
    const so = Math.max(ist, soll || 0, x.zulaessig && x.zulaessig.monat || 0);
    if (x.ziel.monat < so - 0.005) { r10++; if (r10 <= 3) console.log('  R10 ' + JSON.stringify({ ist, zq, soll, ziel: x.ziel, zul: x.zulaessig.monat })); }
  }
  gleich('R10 Connector leiter: ' + r10n + ' Zielbilder, keins unter dem Soll', r10, 0);
  const xz = MH.leiter(KK, { nr: '1', art: 'wohnen', wfl: 60, ist: 300, status: 'vermietet', letzte: '' }, { vgl: { qm: 9, herkunft: 'Prüfer' }, ort: { ags: '05334002' }, heute: HEUTE, baujahr: 1960, faktorOhne: 1.2 });
  gleich('R11 Connector: Zeitpunkt des Soll ohne Datum der letzten Erhöhung', xz.zulaessig.zeitpunkt && xz.zulaessig.zeitpunkt.text, 'nach 3 Jahren, Datum der letzten Erhöhung fehlt');
  /* R12 · der gespiegelte Kern im Backend ist dieselbe Datei */
  const spK = path.join(WURZEL, 'backend/src/generated/rechenkerne/mietpotenzial-kern.js');
  wahr('R12 Backend-Spiegel enthält zielbildReihe (rechenkerne-spiegeln gelaufen)', fs.existsSync(spK) && /function zielbildReihe/.test(fs.readFileSync(spK, 'utf8')));
}

/* ── NV · v7410 · Neuvermietung: EIN Kern (mietpotenzial-kern.js neuMaximum) und sein Spiegel im mb-Backend (mietanker.js neuMaximum)
   Marcel 10.12.2026: „es muss hervorgehen was max geht und was der schnitt und die spanne ist“, „wo wir ortsübliche vergleichsmieten
   haben die genauer sind … die sollten wir dann nehmen“. Quelltext gleich, Raster gleich, Regeln je Punkt, Gegenproben. ── */
{
  const fnText = (src, kopf) => { const i = src.indexOf(kopf); if (i < 0) return null; const j = src.indexOf('\n  }\n', i); return src.slice(i + kopf.length, j); };
  const kSrc = fs.readFileSync(JS('mietpotenzial-kern.js'), 'utf8'), aSrc = fs.readFileSync(path.join(WURZEL, 'marktbericht/backend/src/lib/mietanker.js'), 'utf8');
  const kT = fnText(kSrc, '  function neuMaximum(p) {'), aT = fnText(aSrc, 'export function neuMaximum(p) {');
  gleich('NV1 Quelltext neuMaximum: Kern und mietanker.js gleich', !!kT && kT === aT, true);
  const cK = fenster(); lade(cK, JS('mietpotenzial-kern.js')); const KK = cK.DpMietpotenzial;
  const MA = await import('file://' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietanker.js').replace(/\\/g, '/'));
  let nR = 0, nAb = 0, regel = 0;
  for (const oben of [null, 6, 7.93, 12.345]) for (const mittel of [null, 7.48]) for (const unten of [null, 7.13]) for (const quelle of [null, 'mietspiegel', 'naeherung'])
  for (const br of [true, false, null]) for (const fo of [null, 1.1, '115', 1.3]) for (const mq of [null, 5, 8.88, 14]) for (const sp of [null, [7.62, 10]]) {
    const p = { oben_qm: oben, mittel_qm: mittel, unten_qm: unten, quelle: quelle, bremse_gilt: br, faktor_ohne: fo, markt_qm: mq, markt_von: sp && sp[0], markt_bis: sp && sp[1], anzahl: sp ? 20 : null, umkreis_km: sp ? 3 : null, ca: quelle === 'naeherung' };
    const a = KK.neuMaximum(p), b = MA.neuMaximum(p); nR++;
    if (JSON.stringify(a) !== JSON.stringify(b)) nAb++;
    const o = oben || mittel;
    /* Regeln: mit Oberwert ist das Maximum Oberwert × Faktor (Bremse 1,10), unabhängig vom Markt. Ohne Oberwert nur ohne Bremse der Markt. */
    const soll = o ? Math.round(o * (br !== false ? 1.1 : ({ 1.1: 1.1, '115': 1.15 }[String(fo)] || 1.2)) * 100 + 1e-9) / 100 : (mq && br === false ? mq : null);
    const ist = a ? a.qm : null;
    if (ist !== soll || (a && /[–;]/.test(a.satz + a.markt_satz)) || (a && /Abschlag|wucher|Scout|GeoMap/i.test(a.satz + a.markt_satz))) regel++;
  }
  gleich('NV2 Raster ' + nR + ' Fälle: Kern und mietanker.js Feld für Feld gleich', nAb, 0);
  gleich('NV3 Raster: Maximum = Oberwert × Faktor (Bremse 1,10), Markt deckelt nicht und hebt nicht, ohne Oberwert nur ohne Bremse der Markt, Texte ohne „–“ „;“ Abschlag Quellennamen', regel, 0);
  const h = KK.neuMaximum({ oben_qm: 7.93, mittel_qm: 7.48, unten_qm: 7.13, quelle: 'mietspiegel', bremse_gilt: false, faktor_ohne: 1.2, markt_qm: 8.88, markt_von: 7.62, markt_bis: 10, anzahl: 20, umkreis_km: 3 });
  gleich('NV4 Hölderlinstr. 1: Satz, Einordnung laut Mietspiegel, Angebote nachrangig', [h.qm, h.satz, h.einordnung, h.angebote_satz],
    [9.52, 'Neuvermietung: 9,52 €/m² (120 % des Oberwerts).', 'Schnitt 7,48 €/m², Spanne 7,13 bis 7,93 €/m² laut Mietspiegel.', 'Angebote im Umkreis: Schnitt 8,88 €/m², Spanne 7,62 bis 10,00 €/m² (20 Angebote, 3 km).']);
  const hn = KK.neuMaximum({ oben_qm: 6.86, mittel_qm: 6.04, quelle: 'naeherung', ca: true, bremse_gilt: false });
  wahr('NV5 Näherung: „ca.“, Herkunft „DealPilot-Näherung“, ohne Angebote der Satz „liegen nicht vor“', /ca\. 8,23/.test(hn.satz) && hn.herkunft === 'DealPilot-Näherung' && /Angebote im Umkreis liegen nicht vor/.test(hn.markt_satz));
  const hb = KK.neuMaximum({ oben_qm: 7.93, mittel_qm: 7.48, quelle: 'mietspiegel', bremse_gilt: null, markt_qm: 8.88 });
  wahr('NV6 Bremse „bitte prüfen“: Oberwert plus 10 % (8,72) mit Hinweis', hb.qm === 8.72 && /ob sie gilt, bitte prüfen/.test(hb.satz));
  /* Gegenproben: ein Kern, der am Markt deckelt, oder ein Spiegel, der abweicht, würde rot */
  const gD = (p) => { const r = KK.neuMaximum(p); return r && p.markt_qm ? Math.min(r.qm, p.markt_qm) : r && r.qm; };
  wahr('NV7 Gegenprobe: eine Deckelung am Markt (5,00) ergäbe ein anderes Maximum, die Regelprüfung fängt sie', gD({ oben_qm: 7.93, bremse_gilt: false, markt_qm: 5 }) !== 9.52);
  wahr('NV8 Gegenprobe: ein veränderter Spiegeltext (Faktor 1,25) fällt beim Quelltextvergleich auf', aT !== null && aT.replace('1.20]', '1.25]') !== kT);
}

console.log('mietpotenzial-pruefen (v3075, v3244, v3246, v3250, v3255, v3266, v3286, v3312, v4060, v6310, v7330, v7380, v7400b, v7410): ' + (n - fehler) + ' von ' + n + ' ok');
process.exit(fehler ? 1 : 0);
