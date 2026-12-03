/* ═════════════════════════════════════════════════════════════════
   DealPilot · tools/vivi-belege-fuehrung-pruefen.mjs · v5920
   „Belege führt ViVi“ (Marcel 03.12.2026, „die ViVi-Punkte so umsetzen“).
   Gemessen: die ViVi-API liest Belege nur (GET /receipts, GET /tax-overview),
   Anlegen oder Hochladen gibt es nicht. Führt ViVi die Belege eines verknüpften
   Objekts (Vorgabe an), bucht der Beleg-Import nicht in die Steuerjahre, sondern
   merkt den Beleg in einer Abgleichsliste. Alle Daten hier sind ERFUNDEN.

   Lädt die ECHTEN Dateien:
     frontend/js/vivi-steuer-abgleich.js   Kern belegeAbgleich, viviBelege, dpBelege, offeneTeile, jahrAbgleich
                                           und im Browser-Nachbau belegeFuehrt, belegeMerken, belegeHtml
     frontend/js/beleg-import.js           _applyWk: ViVi führt = Abgleichsliste, sonst dpWkUebernehmen
     frontend/js/unterlagen-eingang.js     DpEingang (Verlauf, _dok_eingang)
     backend/src/services/vivi/viviSteuer.js  Einstellung je Objekt, Belegliste aus /receipts
     backend/src/services/vivi/viviDienst.js  Einstellung speichern, Schalter je Objekt, werte()

   A  Abgleich: gleich, fehlt links, fehlt rechts, Datum ±3 (4 Tage nicht), Rechnungsnummer
      (Datum egal), abweichende Rechnungsnummer nie gleich, der nähere Tag gewinnt
   B  ViVi-Seite: Rechnungsnummer aus der Belegliste, aufgeteilter Beleg, Beleg ohne Zeile
   C  DealPilot-Seite: Abgleichsliste und gebuchte Belege, ViVi-Buchungen zählen nicht
   D  Steuerjahr: ViVi-Posten schon gebucht (±3), jahrAbgleich mit Toleranz, ohne wie bisher
   E  Backend: Vorgabe an, je Objekt aus, Einstellung „aus“, Karte überschreibt die Liste nicht,
      Schalter nur für verknüpfte Objekte, werte() meldet belege_fuehrung, /receipts zur Liste
   F  Browser: ViVi führt = kein dpWkUebernehmen, Beleg in der Abgleichsliste (mit Rechnungsnummer,
      nicht doppelt), Hinweis ohne Gedankenstrich und Semikolon, drei Gruppen.
      Einstellung aus = alter Weg (dpWkUebernehmen, keine Liste)

   Aufruf aus dem Repo-Wurzelverzeichnis:  node tools/vivi-belege-fuehrung-pruefen.mjs [--laut]
   RC=0 ist sauber.
   ═════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (rel) => path.join(WURZEL, rel);
let fehler = 0, geprueft = 0;
const LAUT = process.argv.includes('--laut');
const melde = (ok, text, ist) => {
  geprueft++;
  if (!ok) fehler++;
  if (!ok || LAUT) console.log('  ' + (ok ? 'ok  ' : 'FEHL') + ' ' + text + (ok ? '' : '  -> ist: ' + JSON.stringify(ist)));
};
const kopf = (t) => { if (LAUT) console.log('\n' + t); };

/* ── A · Abgleich ─────────────────────────────────────────────────── */
kopf('A · Abgleich');
const K = require(P('frontend/js/vivi-steuer-abgleich.js'));
melde(K && typeof K.belegeAbgleich === 'function' && K.VERSION === 'v5920a', 'A0 Kern v5920a mit belegeAbgleich geladen', K && K.VERSION);
const dpA = [
  { id: 'd1', betrag: 385.00, datum: '2025-06-12', absender: 'Heizung Muster' },          /* gleich, gleiches Datum */
  { id: 'd2', betrag: 119.00, datum: '2025-03-01' },                                          /* gleich, 3 Tage */
  { id: 'd3', betrag: 59.50, datum: '2025-04-10' },                                           /* 4 Tage: fehlt in ViVi */
  { id: 'd4', betrag: 1200.00, datum: '2025-01-05', rechnungsnr: 'RE-2025-0042' },            /* Rechnungsnummer, Datum 40 Tage */
  { id: 'd5', betrag: 250.00, datum: '2025-07-01', rechnungsnr: 'A-1' },                      /* andere Rechnungsnummer: nie gleich */
  { id: 'd6', betrag: 77.77, datum: '2025-09-09' }                                            /* nur in DealPilot */
];
const viA = [
  { id: 'v1', betrag: 385.00, datum: '2025-06-12' },
  { id: 'v2', betrag: 119.00, datum: '2025-03-04' },
  { id: 'v3', betrag: 59.50, datum: '2025-04-14' },
  { id: 'v4', betrag: 1200.00, datum: '2025-02-14', rechnungsnr: 're 2025/0042' },
  { id: 'v5', betrag: 250.00, datum: '2025-07-01', rechnungsnr: 'A-2' },
  { id: 'v6', betrag: 18.40, datum: '2025-11-30' }                                            /* nur in ViVi */
];
const A = K.belegeAbgleich(dpA, viA);
const paar = (d) => A.gleich.find((g) => g.dp.id === d);
melde(paar('d1') && paar('d1').vivi.id === 'v1' && paar('d1').stufe === 'datum' && paar('d1').tage === 0, 'A1 gleich: Betrag und Datum gleich', paar('d1'));
melde(paar('d2') && paar('d2').vivi.id === 'v2' && paar('d2').tage === 3, 'A2 Datum 3 Tage auseinander: gleich', paar('d2'));
melde(!paar('d3') && A.nurDp.some((x) => x.id === 'd3') && A.nurVivi.some((x) => x.id === 'v3'), 'A3 Datum 4 Tage auseinander: nicht gleich, je eine Seite fehlt', A);
melde(paar('d4') && paar('d4').vivi.id === 'v4' && paar('d4').stufe === 'rechnungsnr', 'A4 Rechnungsnummer gleich (Schreibweise egal), Datum 40 Tage: gleich über die Nummer', paar('d4'));
melde(!paar('d5') && A.nurDp.some((x) => x.id === 'd5') && A.nurVivi.some((x) => x.id === 'v5'), 'A5 andere Rechnungsnummer bei gleichem Betrag und Datum: nie gleich', A.nurDp.map((x) => x.id));
melde(A.nurDp.map((x) => x.id).sort().join() === 'd3,d5,d6', 'A6 fehlt in ViVi: genau d3, d5, d6', A.nurDp.map((x) => x.id));
melde(A.nurVivi.map((x) => x.id).sort().join() === 'v3,v5,v6', 'A7 fehlt in DealPilot: genau v3, v5, v6', A.nurVivi.map((x) => x.id));
const naeher = K.belegeAbgleich([{ id: 'd', betrag: 100, datum: '2025-05-10' }], [{ id: 'weit', betrag: 100, datum: '2025-05-13' }, { id: 'nah', betrag: 100, datum: '2025-05-11' }]);
melde(naeher.gleich.length === 1 && naeher.gleich[0].vivi.id === 'nah', 'A8 zwei Kandidaten: der nähere Tag gewinnt', naeher);
const zwei = K.belegeAbgleich([{ id: 'a', betrag: 50, datum: '2025-02-01' }, { id: 'b', betrag: 50, datum: '2025-02-01' }], [{ id: 'x', betrag: 50, datum: '2025-02-02' }]);
melde(zwei.gleich.length === 1 && zwei.nurDp.length === 1, 'A9 zwei gleiche Belege in DealPilot, einer in ViVi: nur einer ist gleich', zwei);
const datum2 = K.belegeAbgleich([{ id: 'z', betrag: 300, datum: '2025-01-02', datum2: '2025-02-20' }], [{ id: 'v', betrag: 300, datum: '2025-02-21' }]);
melde(datum2.gleich.length === 1, 'A10 Zahlungsdatum des Belegs zählt mit (Rechnung 02.01., bezahlt 20.02., ViVi bucht 21.02.)', datum2);
melde(K.tageZwischen('01.03.2025', '2025-03-04') === 3 && K.iso('7.3.2025') === '2025-03-07', 'A11 Datum in beiden Schreibweisen', null);

/* ── B · ViVi-Seite ───────────────────────────────────────────────── */
kopf('B · ViVi-Seite');
const sj = {
  erhaltungsaufwand: { summe: 1850, art: 'belege', kat: 'erhaltung', zeile: '55-72', posten: [{ datum: '2025-06-12', betrag: 385, text: 'Wartung Heizung' }, { datum: '2025-08-01', betrag: 600, text: 'Malerarbeiten' }] },
  nk_umlf: { summe: 400, art: 'belege', kat: 'betriebskosten', zeile: '73-75', posten: [{ datum: '2025-08-01', betrag: 400, text: 'Malerarbeiten Anteil' }] },
  schuldzinsen: { summe: 4000, art: 'summe', kat: 'zinsen', posten: null },
  belege_liste: { art: 'liste', liste: [
    { id: 'rcp_1', datum: '2025-06-11', betrag: 385, rechnungsnr: 'RE-77', absender: 'Heizung Muster' },
    { id: 'rcp_2', datum: '2025-08-01', betrag: 1000, rechnungsnr: 'M-5', absender: 'Maler Muster' },          /* aufgeteilt auf zwei Zeilen */
    { id: 'rcp_3', datum: '2025-10-01', betrag: 45, absender: 'Schornsteinfeger Muster' }                       /* keiner Zeile zugeordnet */
  ] }
};
const VB = K.viviBelege(sj);
const vb = (id) => VB.find((x) => x.beleg_id === id);
melde(vb('rcp_1') && vb('rcp_1').rechnungsnr === 'RE-77' && vb('rcp_1').teile.length === 1 && vb('rcp_1').teile[0].spalte === 'erhaltungsaufwand', 'B1 Posten der Anlage V bekommt Rechnungsnummer und Absender aus der Belegliste (1 Tag Abstand)', vb('rcp_1'));
melde(vb('rcp_2') && vb('rcp_2').betrag === 1000 && vb('rcp_2').teile.length === 2 && vb('rcp_2').teile.map((t) => t.spalte).sort().join() === 'erhaltungsaufwand,nk_umlf', 'B2 aufgeteilter Beleg 1.000 € = 600 Erhaltung + 400 Betriebskosten, ein Beleg mit zwei Teilen', vb('rcp_2'));
melde(vb('rcp_3') && vb('rcp_3').ohneZeile === true && vb('rcp_3').teile.length === 0, 'B3 Beleg ohne Zeile der Anlage V steht da, ohne Teile', vb('rcp_3'));
melde(VB.length === 3 && !VB.some((x) => x.teile.some((t) => t.spalte === 'schuldzinsen')), 'B4 drei ViVi-Belege, Summenzeilen (Zinsen) sind keine Belege', VB.length);
melde(K.viviBelege(null).length === 0 && K.viviBelege({ erhaltungsaufwand: { art: 'belege', posten: null, summe: 5 } }).length === 0, 'B5 ohne Stand oder ohne Posten: keine ViVi-Belege', null);

/* ── C · DealPilot-Seite ──────────────────────────────────────────── */
kopf('C · DealPilot-Seite');
const ein = {
  vivi_belege: [
    { id: 'vb1', jahr: 2025, datum: '2025-06-12', betrag: 385, absender: 'Heizung Muster', datei: 'heizung.pdf' },
    { id: 'vb2', jahr: 2024, datum: '2024-06-12', betrag: 99, datei: 'alt.pdf' }
  ],
  buchungen: [
    { jahr: 2025, feld: 'sonst_kosten', betrag: 30, datum: '2025-02-02', datei: 'porto.pdf', position: 'Porto', eid: 'e1' },
    { jahr: 2025, feld: 'sonst_kosten', betrag: 12.5, datum: '2025-02-02', datei: 'porto.pdf', position: 'Porto 2', eid: 'e1' },
    { jahr: 2025, feld: 'erhaltungsaufwand', betrag: 600, datum: '2025-08-02', datei: 'ViVi', quelle: 'ViVi' }
  ]
};
const DB = K.dpBelege(ein, 2025);
melde(DB.length === 2 && DB.some((x) => x.quelle === 'liste' && x.id === 'vb1') && DB.some((x) => x.quelle === 'gebucht' && x.betrag === 42.5), 'C1 Jahr 2025: ein gemerkter Beleg und ein gebuchter (zwei Positionen derselben Datei = 42,50 €), die ViVi-Buchung zählt nicht', DB);

/* ── D · Steuerjahr ───────────────────────────────────────────────── */
kopf('D · Steuerjahr');
const J = K.belegeJahr(sj, ein, 2025);
const g1 = J.gleich.find((g) => g.dp.id === 'vb1');
melde(g1 && g1.vivi.beleg_id === 'rcp_1' && g1.vivi.imJahr === false && g1.vivi.offen.length === 1, 'D1 gemerkter Beleg = ViVi-Beleg, aber noch nicht im Steuerjahr: einmal übernehmbar', g1 && g1.vivi);
const v2 = J.nurVivi.find((v) => v.beleg_id === 'rcp_2');
melde(v2 && v2.offen.length === 1 && v2.offen[0].spalte === 'nk_umlf' && v2.imJahr === false, 'D2 aufgeteilter Beleg: die Erhaltung 600 € steht schon im Jahr (ViVi-Buchung 1 Tag daneben), offen bleibt nur der Teil Betriebskosten', v2 && v2.offen);
melde(J.nurDp.some((x) => x.quelle === 'gebucht'), 'D3 gebuchter Beleg ohne Gegenstück steht unter „fehlt in ViVi“', J.nurDp);
/* jahrAbgleich: eine vor dem Einschalten gebuchte Rechnung mit 2 Tagen Abstand */
const ctx = (tol) => ({ jahr: 2025, heuteJahr: 2026, einstellung: { modus: 'vorschlag', kategorien: {} }, dp: () => ({ wert: 385, eigen: true }),
  buchungen: [{ jahr: 2025, feld: 'erhaltungsaufwand', betrag: 385, datum: '2025-06-10', datei: 'heizung.pdf' }], status: 'geplant', toleranzTage: tol });
const sjEins = { erhaltungsaufwand: { summe: 385, art: 'belege', kat: 'erhaltung', zeile: '55-72', posten: [{ datum: '2025-06-12', betrag: 385, text: 'Wartung' }] } };
const mit = K.jahrAbgleich(sjEins, ctx(3)).zeilen[0], ohne = K.jahrAbgleich(sjEins, ctx(0)).zeilen[0];
melde(mit.erfasst.length === 1 && mit.neu.length === 0 && mit.aktion !== 'uebernehmen', 'D4 Belege führt ViVi: frühere Buchung 2 Tage daneben gilt als erfasst, nichts doppelt', mit);
melde(ohne.neu.length === 1 && ohne.aktion === 'uebernehmen', 'D5 ohne Toleranz (Einstellung aus) wie bisher: nur gleiches Datum zählt', ohne);

/* ── E · Backend ──────────────────────────────────────────────────── */
kopf('E · Backend');
const st = require(P('backend/src/services/vivi/viviSteuer.js'));
const dienst = require(P('backend/src/services/vivi/viviDienst.js'));
const OID = '0b0b0b0b-0000-4000-8000-00000000a001', OID2 = '0b0b0b0b-0000-4000-8000-00000000a002', USER = '11111111-1111-4111-8111-111111111111';
const n0 = st.einstellungNormal({ modus: 'vorschlag', belege_vivi: { [OID]: false, [OID2]: true, 'kein-uuid': false } });
melde(JSON.stringify(n0.belege_vivi) === JSON.stringify({ [OID]: false }), 'E1 Einstellung führt nur ausgeschaltete Objekte mit gültiger Kennung', n0.belege_vivi);
melde(st.belegeFuehrtViVi(n0, OID) === false && st.belegeFuehrtViVi(n0, OID2) === true && st.belegeFuehrtViVi(st.einstellungNormal(null), OID) === true, 'E2 Vorgabe an, je Objekt aus', null);
melde(st.belegeFuehrtViVi(st.einstellungNormal({ modus: 'aus' }), OID2) === false, 'E3 Steuer aus ViVi „aus“: ViVi führt keine Belege (alter Weg)', null);
const BL = st.belegListeAus({ data: [
  { id: 'rcp_a', amount: 297.5, date: '2025-11-12', sender: 'Beratung Muster', invoice_number: 'B-12', direction: 'expense', payments: [{ purpose: 'Beratung' }] },
  { id: 'rcp_b', amount: 500, date: '2025-11-13', direction: 'income' },
  { id: 'rcp_c', amount: -57.12, date: null, direction: 'expense', payments: [{ booking_date: '2025-11-10', purpose: 'Wartung' }] }
], meta: { last_page: 2, total: 120 } });
melde(BL.art === 'liste' && BL.liste.length === 2 && BL.liste[0].rechnungsnr === 'B-12' && BL.liste[0].absender === 'Beratung Muster' && BL.liste[1].betrag === 57.12 && BL.liste[1].datum === '2025-11-10' && BL.gekuerzt > 0,
  'E4 /receipts zur Liste: Einnahmen fallen weg, Betrag positiv, Datum aus der Zahlung, Rechnungsnummer, gekürzt gemerkt', BL);
const pb = st.lesePfadBelege('prj_x', 2025);
melde(pb.pfad === '/receipts' && pb.abfrage.date_from === '2025-01-01' && pb.abfrage.date_to === '2025-12-31', 'E5 Lesepfad nur GET /receipts mit Jahresgrenzen', pb);
let gespeichert = { modus: 'automatisch', kategorien: { zinsen: false }, belege_vivi: { [OID]: false } }, verkn = { [OID]: true, [OID2]: true };
dienst._setzeDeps({ speicher: {
  einstellungLesen: async () => gespeichert, einstellungSchreiben: async (u, w) => { gespeichert = JSON.parse(JSON.stringify(w)); },
  verknuepfung: async (u, o) => (verkn[o] ? { anlage_status: 'fertig', vivi_ids: {} } : null), werteLesen: async () => []
}, testbetrieb: async () => false });
await dienst.steuerEinstellungSpeichern(USER, { modus: 'vorschlag', kategorien: { zinsen: true } });
melde(gespeichert.modus === 'vorschlag' && gespeichert.belege_vivi[OID] === false, 'E6 Karte in den Einstellungen (nur modus, kategorien) lässt die Liste je Objekt stehen', gespeichert);
let r = await dienst.belegeFuehrungSetzen(USER, OID, true);
melde(r.belege_fuehrung === true && !gespeichert.belege_vivi[OID], 'E7 Schalter an: Objekt fällt aus der Liste, ViVi führt', [r, gespeichert]);
r = await dienst.belegeFuehrungSetzen(USER, OID2, false);
melde(r.belege_fuehrung === false && gespeichert.belege_vivi[OID2] === false, 'E8 Schalter aus: DealPilot führt', gespeichert);
let fe = null; try { await dienst.belegeFuehrungSetzen(USER, '0b0b0b0b-0000-4000-8000-00000000a0ff', false); } catch (e) { fe = e; }
melde(fe && fe.status === 404, 'E9 nicht verknüpftes Objekt: 404, nichts gespeichert', fe && fe.status);
fe = null; try { await dienst.belegeFuehrungSetzen(USER, OID, 'ja'); } catch (e) { fe = e; }
melde(fe && fe.status === 400, 'E10 Schalter ohne an/aus: 400', fe && fe.status);
const w1 = await dienst.werte(USER, OID), w2 = await dienst.werte(USER, OID2);
melde(w1.belege_fuehrung === true && w2.belege_fuehrung === false, 'E11 werte() meldet belege_fuehrung je Objekt', [w1.belege_fuehrung, w2.belege_fuehrung]);
const rt = fs.readFileSync(P('backend/src/routes/vivi.js'), 'utf8');
melde(/router\.put\('\/objekt\/:id\/belege-fuehrung'/.test(rt) && rt.indexOf("router.use(viviZugang.sperre())") >= 0 && rt.indexOf("router.use(viviZugang.sperre())") < rt.indexOf("router.put('/objekt/:id/belege-fuehrung'"), 'E12 Route PUT /vivi/objekt/:id/belege-fuehrung hinter der Plansperre (ab Investor)', null);
const dsrc = fs.readFileSync(P('backend/src/services/vivi/viviDienst.js'), 'utf8');
const fn = dsrc.slice(dsrc.indexOf('async function belegeFuehrungSetzen'), dsrc.indexOf('/** Liest die Steuerjahre'));
melde(fn.length > 50 && !/objects|UPDATE|INSERT/.test(fn), 'E13 Schalter schreibt nur die Einstellung, nie objects.data (Regel 3)', fn.length);

/* ── F · Browser ──────────────────────────────────────────────────── */
kopf('F · Browser');
const felder = {};
const feld = (id) => (felder[id] = felder[id] || { id, value: '', dispatchEvent() {} });
feld('_dok_eingang');
const hoerer = {};
let ov = {}, wkAufrufe = [];
const sandbox = {
  console,
  document: {
    getElementById: (id) => felder[id] || null, querySelector: () => null, querySelectorAll: () => [], readyState: 'complete',
    addEventListener: () => {}, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), body: { appendChild() {} }, head: { appendChild() {} }
  },
  Event: function () {}, CustomEvent: function (t) { this.type = t; },
  Auth: { apiCall: async () => ({}) },
  addEventListener: (t, f) => { (hoerer[t] = hoerer[t] || []).push(f); },
  dispatchEvent: () => true,
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, location: { search: '', href: '' }, localStorage: { getItem: () => null, setItem() {} },
  DpViviZugang: { frei: async () => true },
  dpWkJahre: () => [2025],
  dpWkStand: (j, f) => ({ override: ov[j] && typeof ov[j][f] === 'number' ? ov[j][f] : null, auto: null }),
  dpWkUebernehmen: (j, p) => { wkAufrufe.push([j, p]); Object.keys(p).forEach((f) => { ov[j] = ov[j] || {}; ov[j][f] = (ov[j][f] || 0) + p[f]; }); return { ok: true, anzahl: Object.keys(p).length }; },
  DpJahresbuch: { aenderungErlaubt: () => true, status: () => 'geplant', fest: () => ({}) },
  DpAblage: { oeffnen() {} },
  _currentObjKey: OID
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const datei of ['frontend/js/unterlagen-eingang.js', 'frontend/js/vivi-steuer-abgleich.js', 'frontend/js/beleg-import.js']) {
  try { vm.runInContext(fs.readFileSync(P(datei), 'utf8'), sandbox, { filename: datei }); }
  catch (e) { console.log('FEHL  ' + datei + ' laedt nicht: ' + e.message); process.exit(1); }
}
const VS = sandbox.DpViviSteuer, BI = sandbox.DealPilotBelegImport, EIN = sandbox.DpEingang;
melde(!!VS && typeof VS.belegeFuehrt === 'function' && !!BI && typeof BI._pruefstandViVi === 'function' && !!EIN, 'F0 echte Module im Browser-Nachbau geladen', null);
const standMelden = (fuehrung, modus) => (hoerer['dp:vivi-stand'] || []).forEach((f) => f({ detail: { key: OID, stand: { verknuepft: true, steuer: { 2025: sj }, steuer_stand: '2026-12-03T08:00:00Z',
  steuer_einstellung: { modus: modus || 'vorschlag', kategorien: {} }, belege_fuehrung: fuehrung } } }));
const lesen = () => JSON.parse(felder._dok_eingang.value || '{}');
const zeile = (name, betrag, datum, kat) => ({ name, beschreibung: 'Wartung Heizung', brutto: betrag, netto: betrag, ust: 0, jahr: 2025, datum, zahlungsdatum: null, aussteller: 'Heizung Muster', kategorie: kat || 'Erhaltungsaufwand / Reparatur', keep: true, pruefen: [] });

/* F1 bis F7: ViVi führt */
felder._dok_eingang.value = JSON.stringify({ herkunft: {}, verlauf: [], buchungen: [] });
standMelden(true);
melde(VS.belegeFuehrt() === true, 'F1 verknüpft, Schalter an: ViVi führt die Belege', null);
let pr = BI._pruefstandViVi([zeile('heizung.pdf', 385, '12.06.2025')], { 'heizung.pdf': 'RE-77' });
melde(pr.fuehrt === true && pr.liste.length === 1 && pr.liste[0].rechnungsnr === 'RE-77' && pr.liste[0].betrag === 385, 'F2 Beleg-Import erkennt „ViVi führt“, ein Beleg mit Rechnungsnummer für die Liste', pr.liste);
wkAufrufe = []; ov = {};
BI._pruefstandApply();
let o = lesen();
melde(wkAufrufe.length === 0 && !ov[2025], 'F3 kein dpWkUebernehmen: das Steuerjahr bleibt unberührt', wkAufrufe);
melde(Array.isArray(o.vivi_belege) && o.vivi_belege.length === 1 && o.vivi_belege[0].datum === '2025-06-12' && o.vivi_belege[0].rechnungsnr === 'RE-77' && o.vivi_belege[0].datei === 'heizung.pdf' && !(o.buchungen || []).length,
  'F4 Beleg in der Abgleichsliste (Datum ISO, Rechnungsnummer, Datei), keine Buchung', o.vivi_belege);
melde(o.verlauf.length === 1 && o.verlauf[0].quelle === 'Belege, ViVi führt' && o.verlauf[0].dokumente[0].name === 'heizung.pdf', 'F5 Verlauf „Eingelesen“ nennt den Beleg', o.verlauf);
BI._pruefstandViVi([zeile('heizung.pdf', 385, '12.06.2025')], {}); BI._pruefstandApply();
melde((lesen().vivi_belege || []).length === 1, 'F6 derselbe Beleg ein zweites Mal: steht nur einmal in der Liste', lesen().vivi_belege.length);
VS.belegeDateien({ 'heizung.pdf': 'datei-123' });
melde(((lesen().vivi_belege || [])[0] || {}).datei_id === 'datei-123', 'F7 Kennung der Datei in der Ablage hängt am Beleg (Link „Datei öffnen“)', lesen().vivi_belege[0]);
const hin = VS.belegeHinweis(), h = VS.belegeHtml(2025);
melde(/führt ViVi die Belege/.test(hin) && !/[–;]/.test(hin.replace(/&[a-z]+;/g, '')), 'F8 Hinweis im Einlese-Fenster, ohne Gedankenstrich und Semikolon', hin);
melde(/In DealPilot, fehlt in ViVi/.test(h) && /In ViVi, fehlt in DealPilot/.test(h) && /Gleich \(1\)/.test(h) && /Datei öffnen/.test(h) && /data-vbf="nehmen/.test(h), 'F9 drei Gruppen, der gemerkte Beleg ist gleich (über die Rechnungsnummer) und übernehmbar, Datei verlinkt', h.length);
const satz = h.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, '');
melde(!/[–;]/.test(satz), 'F10 Kundentext des Abgleichs ohne Gedankenstrich und Semikolon', satz.match(/.{0,40}[–;].{0,40}/));

/* F11 bis F14: Einstellung aus = alter Weg */
felder._dok_eingang.value = JSON.stringify({ herkunft: {}, verlauf: [], buchungen: [] });
standMelden(false);
melde(VS.belegeFuehrt() === false && VS.belegeHinweis() === '', 'F11 Schalter aus: DealPilot führt, kein Hinweis', null);
pr = BI._pruefstandViVi([zeile('heizung.pdf', 385, '12.06.2025')], {});
wkAufrufe = []; ov = {};
BI._pruefstandApply();
o = lesen();
melde(pr.fuehrt === false && wkAufrufe.length === 1 && wkAufrufe[0][1].erhaltungsaufwand === 385 && ov[2025].erhaltungsaufwand === 385, 'F12 alter Weg: dpWkUebernehmen bucht 385 € in Erhaltung 2025', wkAufrufe);
melde(!(o.vivi_belege || []).length && (o.buchungen || []).length === 1 && o.buchungen[0].feld === 'erhaltungsaufwand', 'F13 alter Weg: Buchung statt Abgleichsliste', o);
standMelden(true, 'aus');
melde(VS.belegeFuehrt() === false, 'F14 Steuer aus ViVi „aus“: auch mit Schalter an führt DealPilot', null);
(hoerer['dp:vivi-stand'] || []).forEach((f) => f({ detail: { key: 'anderes', stand: { verknuepft: true, steuer: {}, steuer_einstellung: { modus: 'vorschlag', kategorien: {} }, belege_fuehrung: true } } }));
melde(VS.belegeFuehrt() === false, 'F16 Stand gehört zu einem anderen Objekt als dem offenen: DealPilot führt', null);

/* ── H · v5920a Hausgeld nur aus ViVi (Marcel 03.12.2026) ─────────────────────────────────────────────────
   Wirtschaftsplan/Abrechnung über den Unterlagen-Weg: bei „ViVi führt“ keine Steuerzahlen in die Steuerjahre
   (Übernahme über steuerVorschlaegeWirksam, Jahresabschluss über unterlagenOffen), ohne ViVi wie bisher.
   Jahresabgleich (Objekt-Cockpit): Ist laut ViVi auch neben einer Abrechnung, Plan gegen ViVi ab 5 % und 50 €. */
kopf('H · Hausgeld nur aus ViVi');
const anlageV = {};
sandbox.dpSteuerWert = (j, f) => ({ wert: (anlageV[j] && anlageV[j][f]) || 0, eigen: false });
sandbox.dpSteuerSetzen = (j, f, w) => { anlageV[j] = anlageV[j] || {}; anlageV[j][f] = Number(w); return true; };
felder.objart = { id: 'objart', value: 'ETW', dispatchEvent() {} };
for (const datei of ['frontend/js/dokument-import.js', 'frontend/js/jahresabgleich.js', 'frontend/js/jahresabschluss.js']) {
  try { vm.runInContext(fs.readFileSync(P(datei), 'utf8'), sandbox, { filename: datei }); }
  catch (e) { console.log('FEHL  ' + datei + ' laedt nicht: ' + e.message); process.exit(1); }
}
const DI = sandbox.DokumentImport, JA = sandbox.DpJahresabgleich, JAB = sandbox.DpJahresabschluss;
/* erfundene Einzelabrechnung einer Wohnung 2025: Verwaltung 420 €, nicht umlagefähig 900 €, umlagefähig 1.800 € */
const abr = { art: 'Einzelabrechnung', jahr: 2025, umfang: 'einzel', einzel: { umlagefaehig_jahr_eur: 1800, nicht_umlagefaehig_jahr_eur: 900, verwaltung_jahr_eur: 420, ruecklage_zufuehrung_jahr_eur: 600 } };
const ktx = { objart: 'ETW', mea: 10 };
const roh = DI.steuerVorschlaege(abr, 'hausgeld', ktx);
melde(roh.length >= 2 && roh.some((s) => s.feld === 'hausverwaltung' && s.betrag === 420), 'H0 Abrechnung liefert Steuer-Vorschläge (Verwaltung 420 €, nicht umlagefähig)', roh);
standMelden(true);
melde(DI.hausgeldNurViVi() === true && DI.steuerVorschlaegeWirksam(abr, 'hausgeld', ktx).length === 0, 'H1 ViVi führt: Abrechnung bucht keine Steuerzahlen (Übernahme)', DI.steuerVorschlaegeWirksam(abr, 'hausgeld', ktx));
melde(DI.steuerVorschlaege(abr, 'hausgeld', ktx).length === roh.length, 'H2 die gelesenen Zahlen bleiben (steuerVorschlaege rein, am Dokument gemerkt)', null);
melde(!/[–;]/.test(DI.hgViviHinweis) && /ViVi/.test(DI.hgViviHinweis), 'H3 Hinweis bei der Übernahme ohne Gedankenstrich und Semikolon', DI.hgViviHinweis);
sandbox.DpUnterlagen = { laden: () => ({ dokumente: [{ typ: 'hausgeld', label: 'Abrechnung 2025', steuer: roh.map((s) => ({ jahr: s.jahr, feld: s.feld, wort: s.wort, betrag: s.betrag })) }] }) };
let uo = JAB.unterlagenOffen(2025);
melde(uo.steuer.length === 0, 'H4 ViVi führt: Jahresabschluss bietet die Beträge der Abrechnung nicht an', uo.steuer);
standMelden(false);
melde(DI.hausgeldNurViVi() === false && DI.steuerVorschlaegeWirksam(abr, 'hausgeld', ktx).length === roh.length, 'H5 nicht ViVi-geführt: Abrechnung bucht wie bisher', null);
uo = JAB.unterlagenOffen(2025);
melde(uo.steuer.length === roh.filter((s) => s.betrag > 0).length && uo.steuer.some((s) => s.feld === 'hausverwaltung'), 'H6 nicht ViVi-geführt: Jahresabschluss bietet die Beträge wie bisher an', uo.steuer);
/* Jahresabgleich: Plan 250 €/Monat = 3.000 €, Abrechnung 3.300 €, ViVi 3.240 € */
const hJ = () => ({ hg_plan_m: 250, hg_ist_j: 3300, abrechnung: true });
let hv = JA.hausMitViviRein(hJ(), 3240, false, true);
melde(hv.hg_quelle === 'vivi' && hv.hg_ist_j === 3240 && hv.hg_abr_j === 3300, 'H7 ViVi führt: Ist laut ViVi auch neben der Abrechnung, Abrechnung bleibt daneben', hv);
let vg = JA.hgPlanVergleichRein(hv);
melde(vg && vg.quelle === 'vivi' && vg.diff === 240 && /Hausgeld laut Wirtschaftsplan 3\.000 €, laut ViVi 3\.240 €, Abweichung \+240 €/.test(vg.text) && !/[–;]/.test(vg.text), 'H8 Zeile „Hausgeld laut Wirtschaftsplan X €, laut ViVi Y €, Abweichung Z €“', vg);
melde(JA.hgPlanVergleichRein({ hg_plan_m: 250, hg_ist_j: 3120, hg_quelle: 'vivi' }) === null, 'H9 unter 5 % (4 %, 120 €): keine Zeile', null);
melde(JA.hgPlanVergleichRein({ hg_plan_m: 50, hg_ist_j: 640, hg_quelle: 'vivi' }) === null, 'H10 unter 50 € (40 €, 6,7 %): keine Zeile', null);
melde(JA.hgPlanVergleichRein({ hg_plan_m: 250, hg_ist_j: null, hg_quelle: 'vivi' }) === null && JA.hgPlanVergleichRein({ hg_plan_m: null, hg_ist_j: 3240, hg_quelle: 'vivi' }) === null, 'H11 nur ein Wert da: keine Zeile', null);
hv = JA.hausMitViviRein(hJ(), 3240, false, false);
melde(hv.hg_quelle === 'eigen' && hv.hg_ist_j === 3300 && JA.hgPlanVergleichRein(hv) === null, 'H12 nicht ViVi-geführt: Abrechnung zählt, 10 % Plausibilität wie bisher (hier 10 %, keine Zeile)', hv);
melde(/maßgeblich ist die Abrechnung/.test((JA.hgPlanVergleichRein({ hg_plan_m: 250, hg_ist_j: 3600 }) || {}).text || ''), 'H13 nicht ViVi-geführt: über 10 % der bisherige Satz zur Abrechnung', null);
hv = JA.hausMitViviRein(hJ(), 3240, true, true);
melde(hv.hg_ist_j === 3300 && hv.hg_quelle !== 'vivi', 'H14 festgeschriebener Haus-Schritt bleibt, wie er ist', hv);
/* Gegenprobe: ohne Weiche bucht die Abrechnung auch bei „ViVi führt“ */
standMelden(true);
melde(DI.steuerVorschlaege(abr, 'hausgeld', ktx).length > 0 && DI.steuerVorschlaegeWirksam(abr, 'hausgeld', ktx).length === 0, 'H15 Gegenprobe: die Weiche macht den Unterschied (sonst prüft H1 nichts)', null);

/* ── Gegenprobe: ohne Toleranz würde der Abgleich die frühere Buchung doppelt zählen (D4/D5), ohne Schalter bucht der Import (F3/F12) ── */
melde(mit.erfasst.length !== ohne.erfasst.length, 'G1 Gegenprobe: Toleranz macht den Unterschied (sonst prüft D4 nichts)', [mit.erfasst.length, ohne.erfasst.length]);

console.log((fehler ? 'ROT' : 'GRÜN') + ' · vivi-belege-fuehrung-pruefen: ' + (geprueft - fehler) + ' von ' + geprueft + ' Punkten');
process.exit(fehler ? 1 : 0);
