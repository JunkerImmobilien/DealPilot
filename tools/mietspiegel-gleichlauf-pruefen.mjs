#!/usr/bin/env node
/* mietspiegel-gleichlauf-pruefen.mjs · v6510d — App und Connector fragen die Mietspiegel-Route GLEICH und rechnen je Wohnung gleich
   ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
   Anlass (gemessen 07.12.2026, Demokonto 2026-032 Wohnung 1, 72 m²): die Rückfrage des Connectors (mieterhoehung_schreiben,
   Backend) nannte oben 654,00 € und Mittel 8,01 €/m², der Brief der App 604,80 € und 6,95 €/m². Ursache: das Backend fragte die
   Route über den Weg des Quick-Checks OHNE die Merkmale der Wohnung (Ausstattung, Lage, Straße, Zu-/Abschläge) und mit der
   Wohnungsfläche als Fläche des GANZEN Objekts (wfl_objekt + einheiten). Seit v6510d bildet EIN Kern die Abfrage
   (frontend/js/mietpotenzial-kern.js msMerkmalPaare, msFlaechePaare, msEinheitenZahl), potenzial.js und
   backend/src/services/mcp/mietspiegel.js routeAnfrage rufen ihn.

   Geprüft, je Fall mit erfundenen Objekten in echten Mietspiegel-Gemeinden mit Merkmalen (Lage, Ausstattung, Zu-/Abschläge):
     A  Abfrage: jede Abfrage der App (potenzial.js im vm, Auth.apiCall mitgeschrieben) = die des Connectors (mieterhoehung.rechnen,
        msRoute mitgeschrieben), Parameter für Parameter, ohne die Teile, die nur die App kennt (markt_qm aus der Marktbewertung)
     B  je Wohnung: Vergleichsmiete oben und Mittel, zulässige Miete (oben und vorsichtig mit dem Mittelwert) App = Connector
     C  Einzelobjekt ohne Einheiten (ganzes Objekt, wfl_objekt) ebenso
     K  Gegenproben: ohne Merkmale bzw. mit der Wohnung als ganzem Objekt (der Weg bis v6510) wäre es anders, der Prüfer sähe es
     M  v7375 · Marktdurchschnitt nach Abschlag (markt_qm, Maximum der Neuvermietung ohne Bremse): App (potenzial.js msMarktQuery mit
        den echten Zahlen aus config.js) und Connector (routeAnfrage, Stufen aus frontend-konstanten.json) schicken je Wohnung
        dieselbe Zahl, Lindenallee-ähnlich (erfunden: Herford, Musterweg, Marktmiete 8,26 → mittel 10 % → 7,43 €/m²), Punkt
        als Dezimalzeichen, ohne Marktmiete keiner. Gegenprobe: der Weg bis v7375 (Connector ohne markt_qm) ist rot.
        Seit v7375 zählt markt_qm auch in A mit (bis dahin herausgefiltert, weil nur die App ihn kannte).
     N  v7400 · Adresse ohne Objekt mit Angebotsmieten am Ort (Bad Oeynhausen, 8,77): der Connector gibt die gemessene Angebotsmiete
        an die Stelle der Marktmiete, derselbe Kern rechnet 7,89 €/m² wie die App mit Marktmiete 8,77. Das ganze Werkzeug mietspiegel
        ohne Objekt mit nachgebautem mb-Backend: Satz „bis rund 7,89 €/m² (Marktdurchschnitt nach Abschlag)“, kein „120 %“.
        Gegenproben: ohne Angebote Faktor 1,2 (8,98) mit Grund, eigene Marktmiete am Objekt geht vor, entspannt unter 20.000 Einwohnern.
     Q  v7400b · Quick-Check ohne Objekt mit Angebotsmiete aus der Marktpreisindikation: qc-auswertung.js der App und der Backend-Spiegel
        des Connectors rechnen 7,89 €/m² wie das Werkzeug mietspiegel ohne Objekt, Satz Zeichen für Zeichen gleich. Mietleiter je Wohnung
        (Mieterliste mit leerer Wohnung) fragt die Route mit markt_qm. Gegenproben: ohne Angebotsmiete Faktor mit Grund, kein markt_qm.
   Echte Dateien: potenzial.js, mietpotenzial-kern.js (Frontend und Backend-Spiegel), mcp/mieterhoehung.js, mcp/mietspiegel.js,
   Route = die echten Funktionen des mb-Backends (verzeichnis.js, werte.js, naeherung.js wohnungQuery), ohne Datenbank und Netz.
   RC=0 sauber. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = (d) => path.join(WURZEL, 'frontend/js', d);
const require = createRequire(import.meta.url);
process.env.JWT_SECRET = process.env.JWT_SECRET || 'pruefer';

let fehler = 0, n = 0;
function ok(b, t) { n++; if (!b) fehler++; console.log((b ? '  ok  ' : '  ROT ') + t); }
const r2 = (x) => (x == null ? null : Math.round(Number(x) * 100) / 100);
const de = (x) => (x == null ? '–' : Number(x).toFixed(2).replace('.', ','));

/* ── Route: die echten Funktionen des mb-Backends (= GET /mietspiegel, routes/api.js) ── */
const imp = (d) => import(new URL('file:///' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietspiegel', d).replace(/\\/g, '/')).href);
const { mietspiegelFuer } = await imp('verzeichnis.js');
const { mietspiegelMitWerten } = await imp('werte.js');
const { wohnungQuery } = await imp('naeherung.js');
const route = (q) => { q = wohnungQuery(Object.assign({}, q)); return JSON.parse(JSON.stringify(mietspiegelMitWerten(mietspiegelFuer(q.ags), q))); };

/* ── App: potenzial.js im vm, Uhr fest 28.10.2026 (wie mietpotenzial-pruefen) ── */
const ECHT = Date;
class FestDate extends ECHT {
  constructor(...a) { if (a.length) super(...a); else super(2026, 9, 28, 12, 0, 0); }
  static now() { return new ECHT(2026, 9, 28, 12, 0, 0).getTime(); }
}
const KAPP = JSON.parse(fs.readFileSync(JS('data/kappungsgrenzen.json'), 'utf8'));
/* v7375 · die echten Zahlen aus config.js (DealPilotConfig.mieteAngebotAbschlag), wie im Browser. config.js färbt beim Laden das
   Dokument: eigener, nachgiebiger Kontext wie tools/frontend-konstanten.mjs */
const CFG = (() => {
  const nachgiebig = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : nachgiebig()), apply: () => nachgiebig() });
  const w = { console, document: nachgiebig(), navigator: { userAgent: '' }, location: { hostname: '', search: '', href: '' },
    localStorage: { getItem: () => null, setItem: () => {} }, setTimeout: () => 0, addEventListener: () => {} };
  w.window = w; const c = vm.createContext(w);
  vm.runInContext(fs.readFileSync(JS('config.js'), 'utf8'), c, { filename: 'config.js' });
  const C = c.DealPilotConfig || w.DealPilotConfig;
  if (!C || !C.mieteAngebotAbschlag || !C.mieteAngebotAbschlag.stufen) throw new Error('config.js mieteAngebotAbschlag nicht erreichbar');
  return { mieteAngebotAbschlag: JSON.parse(JSON.stringify(C.mieteAngebotAbschlag)) };
})();
function fenster(F) {
  const f = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, localStorage: { getItem() { return null; }, setItem() {} },
    setTimeout() {}, clearTimeout() {}, innerWidth: 1280, CustomEvent: function () {},
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(JSON.stringify(KAPP))) }) };
  f.window = f; f.self = f;
  const EL = {};
  f.document = { readyState: 'complete', addEventListener() {}, querySelector: () => null, querySelectorAll() { return []; },
    getElementById: (id) => (id in F ? (EL[id] = EL[id] || { value: F[id], innerHTML: '', addEventListener() {}, dispatchEvent() {} }) : null),
    createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; }, head: { appendChild() {} }, body: { appendChild() {} } };
  return vm.createContext(Object.assign(f, { Date: FestDate, console, Math, JSON, Number, String, Object, Array, isFinite, parseFloat, parseInt, RegExp, Promise, encodeURIComponent, decodeURIComponent }));
}
const warte = () => new Promise((r) => setImmediate(r));
async function appRechnung(fall) {
  const c = fenster(fall.felder);
  const rufe = [];
  c._dpMarktdaten = { mietspiegel_register: { ags: fall.ags, satz: mietspiegelMitWerten(mietspiegelFuer(fall.ags), {}) } };
  c.Auth = { apiCall(url) { rufe.push(url); const q = Object.fromEntries(new URL('http://x' + url).searchParams); return Promise.resolve(route(q)); } };
  if (fall.einheiten) { c._dpMfh = { einheiten: fall.einheiten }; c.DpMfhEinheiten = { artMitEinheiten: () => true }; }
  c._dpPotenzial = { ags: fall.ags, plz: fall.felder.plz };
  c.DealPilotConfig = CFG;   /* v7375 */
  for (const f of ['mietpotenzial-kern.js', 'potenzial.js']) vm.runInContext(fs.readFileSync(JS(f), 'utf8'), c, { filename: f });
  const P = c.DpPotenzial;
  await P.kappungLaden();
  const opt = fall.einheiten ? { einheiten: fall.einheiten } : undefined;
  P.modell(opt); for (let i = 0; i < 6; i++) await warte();
  const m = P.modell(opt);
  const K = c.DpMietpotenzial;
  const kapp = m.kappung || {};
  const zeilen = (m.wohnungen || []).map((w) => {
    if (w.art === 'gewerbe') return { nr: String(w.nr || ''), gewerbe: true };
    const ms = P.mietspiegelObjekt(fall.einheiten ? w.wfl : undefined);
    const ist = Number(w.ist) || 0, wfl = Number(w.wfl) || 0;
    const roh = fall.einheiten ? fall.einheiten.find((e) => String(e.nr) === String(w.nr)) : fall.felder;
    const zul = (vq) => K.zulaessig({ ist, wfl, vgl_qm: vq, kappung_pct: kapp.pct, letzte: roh.mv_letzte_erhoehung || null, mv_art: '', heute: '2026-10-28' }).miete_monat;
    const oben = w.soll && w.soll.vgl_qm, mittel = ms && ms.mittel;
    return { nr: String(w.nr || ''), oben: r2(oben), mittel: r2(mittel), zul_oben: r2(zul(oben)), zul_mittel: mittel > 0 ? r2(zul(mittel)) : null, quelle: w.soll && w.soll.vgl_quelle_art };
  });
  return { rufe, zeilen, kapp: kapp.pct };
}

/* ── Connector: mcp/mieterhoehung.js rechnen() mit Stub-Datenbank, Route mitgeschrieben ── */
const B = (p) => path.join(WURZEL, 'backend', 'src', p);
const MH = require(B('services/mcp/mieterhoehung.js'));
const KB = require(B('services/rechenkerne.js')).qcKerne();
async function connectorRechnung(fall, opt) {
  opt = opt || {};
  const OID = '11111111-2222-4333-8444-' + String(Math.abs(fall.name.length * 7919)).padStart(12, '0').slice(-12);
  const data = Object.assign({}, fall.felder, fall.einheiten ? { _mfh: { einheiten: fall.einheiten } } : {});
  const rufe = [];
  MH._setzeDeps({
    query: async (sql, p) => (/FROM objects/.test(sql) && p[0] === OID ? { rowCount: 1, rows: [{ id: OID, seq_no: '2099-001', version: 1, data }] } : { rowCount: 0, rows: [] }),
    qc: () => ({ _deps: () => ({ faktorOhne: async () => null }) }),
    kerne: () => KB, heute: () => '2026-10-28', ags: async () => fall.ags,
    msRoute: async (uid, paare) => { const q = opt.umbau ? opt.umbau(paare) : paare; rufe.push(q); return route(Object.fromEntries(q)); }
  });
  const r = await MH.rechnen({ userId: 'u-gleichlauf' }, OID);
  MH._setzeDeps(null);
  const zeilen = r.zeilen.map((z) => (z.art === 'gewerbe' ? { nr: String(z.nr || ''), gewerbe: true } : {
    nr: String(z.nr || ''), oben: r2(z.vergleichsmiete.oben != null ? z.vergleichsmiete.oben : z.vergleichsmiete.qm), mittel: r2(z.vergleichsmiete.mittel),
    zul_oben: r2(z.zulaessig && z.zulaessig.monat), zul_mittel: z.zulaessig_mittel ? r2(z.zulaessig_mittel.monat) : (z.vergleichsmiete.mittel > 0 && z.vergleichsmiete.mittel >= z.vergleichsmiete.qm - 0.004 ? r2(z.zulaessig.monat) : null),
    quelle: z.vergleichsmiete.quelle_art }));
  return { rufe, zeilen, kapp: r.zeilen[0] && r.zeilen[0].kappung && r.zeilen[0].kappung.pct };
}

/* ── Fälle: erfundene Objekte (Straßen „Musterweg“, „Beispielstraße“), echte Mietspiegel-Gemeinden mit Merkmalen ── */
const E = (nr, wfl, ist, x) => Object.assign({ nr: String(nr), wfl: String(wfl), ist: String(ist), status: 'vermietet', art: 'wohnen', mv_letzte_erhoehung: '2023-01-01' }, x || {});
const FAELLE = [
  { name: 'Minden MFH, Zu-/Abschläge Balkon + Gegensprechanlage', ags: '05770024',
    felder: { plz: '32423', ort: 'Minden', baujahr: '1965', objart: 'MFH', einheiten: '3', str: 'Musterweg', hnr: '3', ms_merk: 'balkon,gegensprechanlage' },
    einheiten: [E(1, 35, 230), E(2, 72, 420), E(3, 95, 560)] },
  { name: 'Neumünster MFH, Lage beste, Ausstattung modernisiert', ags: '01004000',
    felder: { plz: '24534', ort: 'Neumünster', baujahr: '1970', objart: 'MFH', einheiten: '2', str: 'Beispielstraße', hnr: '7', ms_lage: 'beste', ms_ausst: 'modernisiert' },
    einheiten: [E(1, 55, 380), E(2, 80, 520)] },
  { name: 'Velbert MFH, Lage gut, Ausstattung e, gleiche Größen und Gewerbe', ags: '05158032',
    felder: { plz: '42551', ort: 'Velbert', baujahr: '1960', objart: 'MFH', einheiten: '4', str: 'Musterweg', hnr: '12', ms_lage: 'gut', ms_ausst: 'e' },
    einheiten: [E(1, 60, 300), E(2, 60, 310), E(3, 75, 360), E('G', 90, 700, { art: 'gewerbe' })] },
  { name: 'Alsdorf ZFH, Lage gut, Ausstattung B, mit Modernisierungspunkten (Dezimalkomma)', ags: '05334004',
    felder: { plz: '52477', ort: 'Alsdorf', baujahr: '1980', objart: 'ZFH', einheiten: '2', str: 'Beispielstraße', hnr: '2', ms_lage: 'gut', ms_ausst: 'B', mod_punkte: '4,5' },
    einheiten: [E(1, 90, 520), E(2, 45, 260)] },
  { name: 'Alsdorf ZFH, Lage einfach, Ausstattung A: Tabellenfeld leer, in beiden kein Wert', ags: '05334004', leer: true,
    felder: { plz: '52477', ort: 'Alsdorf', baujahr: '1980', objart: 'ZFH', einheiten: '2', str: 'Beispielstraße', hnr: '2', ms_lage: 'einfach', ms_ausst: 'A' },
    einheiten: [E(1, 90, 520), E(2, 45, 260)] },
  { name: 'Detmold MFH, Lage 2', ags: '05766020',
    felder: { plz: '32756', ort: 'Detmold', baujahr: '1972', objart: 'MFH', einheiten: '2', str: 'Musterweg', hnr: '9', ms_lage: '2' },
    einheiten: [E(1, 50, 280), E(2, 70, 380)] },
  { name: 'Bielefeld ETW ohne Einheiten (ganzes Objekt), Lage gut', ags: '05711000',
    felder: { plz: '33602', ort: 'Bielefeld', baujahr: '1965', objart: 'ETW', wfl: '72', nkm: '450', str: 'Beispielstraße', hnr: '4', ms_lage: 'gut', mv_letzte_erhoehung: '2023-01-01' },
    einheiten: null }
];

/* Bis v7375 ohne markt_qm (Angebotsmiete der Marktbewertung nach Abschlag, Maximum bei Neuvermietung), weil nur die App ihn kannte.
   Seit v7375 bildet ihn der Connector über denselben Kern (marktQmObjekt): er zählt mit. */
const norm = (q) => q.map(([k, v]) => k + '=' + v).join('&');
const ausUrl = (u) => [...new URL('http://x' + u).searchParams.entries()];

console.log('A/B/C  App = Connector je Fall (Abfrage, Vergleichsmiete oben/Mittel, zulässige Miete oben/Mittel)');
const tabelle = [];
let mitMerkmal = 0;
for (const fall of FAELLE) {
  const a = await appRechnung(fall);
  const c = await connectorRechnung(fall);
  /* Je Wohnung (bzw. ganzes Objekt) fragt die App wie der Connector. Die App fragt daneben einmal mit der MITTLEREN Wohnungsgröße für die
     Objektzeile und den Hinweis (msObjektWfl), das gibt es im Connector nicht: diese Abfrage zählt hier nicht. */
  const groessen = fall.einheiten ? fall.einheiten.filter((e) => e.art !== 'gewerbe').map((e) => String(Math.round(Number(e.wfl) * 100) / 100)) : null;
  const qa = [...new Set(a.rufe.map(ausUrl).filter((q) => !groessen || groessen.indexOf((q.find(([k]) => k === 'wfl') || [])[1]) >= 0).map(norm))].sort();
  const qc = [...new Set(c.rufe.map(norm))].sort();
  ok(qa.length > 0 && JSON.stringify(qa) === JSON.stringify(qc), fall.name + ': Abfragen gleich (' + qc.length + ')' + (JSON.stringify(qa) === JSON.stringify(qc) ? '' : '\n        App: ' + qa.join(' | ') + '\n        Con: ' + qc.join(' | ')));
  if (qc.some((q) => /(&|^)(lage|ausstattung|merkmale)=/.test(q))) mitMerkmal++;
  ok(a.kapp === c.kapp, fall.name + ': Kappungsgrenze gleich (' + a.kapp + ' %)');
  for (const za of a.zeilen) {
    const zc = c.zeilen.find((z) => z.nr === za.nr) || {};
    if (za.gewerbe) { ok(!!zc.gewerbe, fall.name + ' Einheit ' + za.nr + ': Gewerbe in beiden ohne Mietspiegel'); continue; }
    const gl = ['oben', 'mittel', 'zul_oben', 'zul_mittel'].every((k) => za[k] === zc[k]);
    ok(gl && (fall.leer ? za.oben == null && za.mittel == null : za.oben > 0), fall.name + ' Wohnung ' + za.nr + ': oben ' + de(za.oben) + ' / Mittel ' + de(za.mittel) + ' €/m², zulässig ' + de(za.zul_oben) + ' / vorsichtig ' + de(za.zul_mittel) + ' €'
      + (gl ? '' : '  ≠ Connector ' + JSON.stringify(zc)));
    tabelle.push([fall.ags, za.nr, za.oben, za.mittel, za.zul_oben, za.zul_mittel]);
  }
}
ok(mitMerkmal >= 5, 'mindestens fünf Fälle fragen mit Merkmalen der Wohnung (Lage, Ausstattung oder Zu-/Abschläge): ' + mitMerkmal);

/* ── M · v7375 · Marktdurchschnitt nach Abschlag, App = Connector ── */
console.log('M  Marktdurchschnitt (markt_qm, seit v7410 ohne Abschlag, nur Einordnung), App = Connector');
const LINDE = { name: 'Herford MFH wie Lindenallee (erfunden), Marktmiete 8,26, Kappung 20 %, keine Bremse', ags: '05758012',
  felder: { plz: '32052', ort: 'Herford', baujahr: '1972', objart: 'MFH', einheiten: '4', str: 'Musterweg', hnr: '14', ds2_marktmiete: '8,26' },
  einheiten: [E(1, 62, 380), E(2, 62, 390), E(3, 78, 470), E(4, 78, 0, { status: 'leer' })] };
const mqAus = (rufe) => [...new Set(rufe.map((q) => (q.find(([k]) => k === 'markt_qm') || [])[1] || '-'))];
const MSM = require(B('services/mcp/mietspiegel.js'));
{
  const a = await appRechnung(LINDE), c = await connectorRechnung(LINDE);
  const ma = mqAus(a.rufe.map(ausUrl)), mc = mqAus(c.rufe);
  const ab = KB.DpMietpotenzial.abschlagObjekt((f) => LINDE.felder[f], { cfg: CFG.mieteAngebotAbschlag, kapp_daten: KAPP, ags: LINDE.ags });
  ok(ma.length === 1 && JSON.stringify(ma) === JSON.stringify(mc), LINDE.name + ': markt_qm App ' + ma.join(',') + ' = Connector ' + mc.join(',') + ' (Stufe ' + (ab && ab.stufe) + ', ' + (ab && ab.pct) + ' %)');
  ok(ma[0] === '8.26', 'v7410 · Lindenallee-Zahl: 8,26 €/m² ohne Abschlag (Schnitt der Angebote, nur Einordnung): ' + ma[0]);
  const qa = [...new Set(a.rufe.map(ausUrl).filter((q) => ['62', '78'].indexOf((q.find(([k]) => k === 'wfl') || [])[1]) >= 0).map(norm))].sort();
  const qc = [...new Set(c.rufe.map(norm))].sort();
  ok(qa.length > 0 && JSON.stringify(qa) === JSON.stringify(qc), LINDE.name + ': ganze Abfragen je Wohnung gleich, mit markt_qm (' + qc.length + ')');
  /* Punkt als Dezimalzeichen: der Backend-Kern hat kein parseDe, „8.26“ darf nicht 826 werden */
  const pkt = MSM._marktQm({ ds2_marktmiete: '8.26', baujahr: '1972' }, LINDE.ags, KB.DpMietpotenzial);
  ok(pkt === 8.26, 'Connector: Marktmiete „8.26“ (Punkt) ergibt 8,26, nicht 826: ' + pkt);
  const num = MSM._marktQm({ ds2_marktmiete: 8.26, baujahr: '1972' }, LINDE.ags, KB.DpMietpotenzial);
  ok(num === 8.26, 'Connector: Marktmiete als Zahl 8.26 ergibt 8,26: ' + num);
  /* ohne Marktmiete: keiner von beiden */
  const ohne = Object.assign({}, LINDE, { name: LINDE.name + ' ohne Marktmiete', felder: Object.assign({}, LINDE.felder, { ds2_marktmiete: '' }) });
  const a0 = await appRechnung(ohne), c0 = await connectorRechnung(ohne);
  ok(mqAus(a0.rufe.map(ausUrl)).join() === '-' && mqAus(c0.rufe).join() === '-', 'ohne Marktmiete am Objekt schicken App und Connector kein markt_qm');
  /* Bremse: Neubau ab 2015 hebt sie auf (§ 556f) - im Kern, für beide. Köln (Bremse, Kappung 15 %) → angespannt 22 % */
  const koeln = KB.DpMietpotenzial.abschlagObjekt((f) => ({ baujahr: '1960' })[f], { cfg: CFG.mieteAngebotAbschlag, kapp_daten: KAPP, ags: '05315000' });
  ok(koeln && koeln.stufe === 'angespannt' && koeln.pct === CFG.mieteAngebotAbschlag.stufen.angespannt, 'Köln: angespannt (' + (koeln && koeln.grund) + ')');
  /* Gegenprobe: der Weg bis v7375 (Connector ohne markt_qm) wäre rot */
  const cAlt = await connectorRechnung(LINDE, { umbau: (q) => q.filter(([k]) => k !== 'markt_qm') });
  const qcAlt = [...new Set(cAlt.rufe.map(norm))].sort();
  ok(JSON.stringify(qa) !== JSON.stringify(qcAlt) && mqAus(cAlt.rufe).join() === '-', 'Gegenprobe: Connector ohne markt_qm (Weg bis v7375) weicht von der App ab, der Prüfer sähe es');
  ok(MSM.routeAnfrage(LINDE.felder, { ags: LINDE.ags, wfl: 62, markt_qm: false }).every(([k]) => k !== 'markt_qm'), 'Gegenprobe: routeAnfrage mit markt_qm: false schickt keinen');
  /* zielbild_festlegen schreibt, was die App aus dem Feld rechnet (zielmieteBremse mit Maximum bei Neuvermietung und heutiger Miete):
     Lindenallee Whg. 1 (72 m², Ist 545, Soll 604,80, Vorschlag 8,40) → geschrieben 7,43, Zielbild 545 wie die App; leer → 7,43 / 534,96 */
  const ZB = require(B('services/mcp/zielbild.js'));
  const Kz = KB.DpMietpotenzial;
  const par = (ist, wfl) => ({ vgl_qm: 7.0, bremse: { gilt: false }, ausnahme: '', faktor_ohne: 1.2, neu_max_qm: 7.43, neu_grundlage: 'marktmiete', ist_qm: ist > 0 ? ist / wfl : null });
  const zeile = (nr, i, wfl, ist, soll, zq) => { const z = { index: i, nr, status: ist ? 'vermietet' : 'leer', art: 'wohnen', wfl_m2: wfl, ist_monat: ist,
    zulaessig: ist ? { monat: soll, wirksam_ab: '2027-03', grund: 'kappung' } : {}, ziel: { qm: zq, herkunft: 'Vorschlag' } }; Object.defineProperty(z, '_zielParam', { value: par(ist, wfl), enumerable: false }); return z; };
  const OIDz = 'bbbbbbbb-1111-4111-8111-111111111111';
  const DATAz = { str: 'Musterweg', objart: 'MFH', _mfh: { einheiten: [{ nr: '1', wfl: '72', ist: '545' }, { nr: '5', wfl: '72', status: 'leer' }] } };
  ZB._setzeDeps({ rechnen: async () => ({ o: { id: OIDz, version: 1, data: DATAz }, mfh: true, zeilen: [zeile('1', 0, 72, 545, 604.8, 8.4), zeile('5', 1, 72, 0, null, 7.43)] }), kern: () => Kz });
  const zv = await ZB.zielbild_festlegen({ userId: 'u' }, { id: OIDz });
  const w1 = zv.vorschau.wohnungen[0].neu, w5 = zv.vorschau.wohnungen[1].neu;
  /* v7380 · gewollt geändert (Marcel 10.12.2026, Ist ≤ Soll ≤ Zielbild): die App rechnet aus Feld und Soll das Zielbild = max(Soll, Neuvermietung),
     Whg. 1 also 604,80 statt 545 (geschrieben bleibt der Satz bei Neuvermietung 7,43). Dieselbe Kette wie potenzial.js modell. */
  const appW1 = Kz.zielbildReihe({ ist: 545, soll: w1.soll_monat, neu: Kz.zielmieteBremse(Object.assign(par(545, 72), { ziel_qm: w1.ziel_qm })).qm * 72 }).ziel;
  ok(w1.ziel_qm === 7.43 && w1.ziel_monat === 604.8 && Math.abs(appW1 - 604.8) < 0.005 && w5.ziel_qm === 7.43 && w5.ziel_monat === 534.96,
    'zielbild_festlegen: Whg. 1 geschrieben ' + w1.ziel_qm + ' €/m², Zielbild ' + w1.ziel_monat + ' = App ' + appW1.toFixed(2) + ', leere Whg. ' + w5.ziel_qm + ' / ' + w5.ziel_monat);
  ZB._setzeDeps({ rechnen: async () => ({ o: { id: OIDz, version: 1, data: DATAz }, mfh: true, zeilen: [zeile('1', 0, 72, 545, 604.8, 8.4)] }), kern: null });
  const zv0 = await ZB.zielbild_festlegen({ userId: 'u' }, { id: OIDz });
  ok(zv0.vorschau.wohnungen[0].neu.ziel_monat === 604.8, 'Gegenprobe: ohne die Begrenzung der App (Weg bis v7375) stünde 604,80 in der Rückfrage, die App zeigte 545');
  ZB._setzeDeps(null);
}

/* ── N · v7400 · Adresse ohne Objekt mit Angebotsmieten: Neuvermietung = Marktdurchschnitt nach Abschlag, gleich App ── */
console.log('N  v7400 Adresse ohne Objekt, Angebotsmieten am Ort: Neuvermietung wie die App');
{
  /* Anlass 10.12.2026: ETW Bad Oeynhausen (73,31 m², Bj. 1983), das Werkzeug nannte „120 % der Vergleichsmiete, 8,98 €/m²“, obwohl die
     Angebotsmieten am Ort im Mittel 8,77 €/m² lagen. Erfundene Anschrift, echte Gemeinde (05770004, Kappung 20 %, keine Bremse). */
  const BO = { name: 'Bad Oeynhausen ETW (erfunden), Angebotsmiete 8,77', ags: '05770004',
    felder: { plz: '32545', ort: 'Bad Oeynhausen', baujahr: '1983', objart: 'ETW', str: 'Musterweg', hnr: '1', wfl: '73.31', ds2_marktmiete: '8,77' } };
  const a = await appRechnung(BO);
  const ma = mqAus(a.rufe.map(ausUrl));
  const ohneFeld = Object.assign({}, BO.felder, { ds2_marktmiete: '' });
  const qc = MSM.routeAnfrage(ohneFeld, { ags: BO.ags, wfl: 73.31, ganz: true, angebot: { qm: 8.77 } });
  const mc = (qc.find(([k]) => k === 'markt_qm') || [])[1] || '-';
  ok(ma.length === 1 && ma[0] === mc, 'App (Objekt mit Marktmiete 8,77) markt_qm ' + ma.join(',') + ' = Connector ohne Objekt mit Angebotsmiete 8,77: ' + mc);
  ok(mc === '8.77', 'v7410 · Bad Oeynhausen: 8,77 €/m² ohne Abschlag: ' + mc);
  ok(MSM.routeAnfrage(ohneFeld, { ags: BO.ags, wfl: 73.31, ganz: true }).every(([k]) => k !== 'markt_qm'), 'Gegenprobe: ohne Angebotsmiete kein markt_qm (Route rechnet dann mit dem Faktor)');
  const eigen = MSM.routeAnfrage(Object.assign({}, BO.felder, { ds2_marktmiete: '8,43' }), { ags: BO.ags, wfl: 73.31, ganz: true, angebot: { qm: 8.77 } });
  ok(((eigen.find(([k]) => k === 'markt_qm') || [])[1]) === '8.43', 'Marktmiete am Objekt (8,43) geht vor der gemessenen Angebotsmiete: 8,43');
  { const sq = MSM.routeAnfrage(ohneFeld, { ags: BO.ags, wfl: 73.31, ganz: true, angebot: { qm: 8.77, q25_eur_qm: 8.1, q75_eur_qm: 9.4, anzahl: 31, umkreis_m: 2000 } });
    const g = (k) => (sq.find(([x]) => x === k) || [])[1];
    ok(g('markt_von') === '8.1' && g('markt_bis') === '9.4' && g('markt_anzahl') === '31' && g('markt_umkreis_km') === '2', 'v7410 · Connector schickt Spanne, Anzahl und Umkreis der Angebote mit: ' + [g('markt_von'), g('markt_bis'), g('markt_anzahl'), g('markt_umkreis_km')].join(' / ')); }
  const klein = MSM._marktQm({ baujahr: '1983' }, BO.ags, KB.DpMietpotenzial, { qm: 8.77, einwohner: 12000 });
  ok(klein === 8.77, 'v7410 · Gemeinde unter 20.000 Einwohnern: auch dort kein Abschlag mehr bei der Neuvermietung (8,77): ' + klein);

  /* das ganze Werkzeug mietspiegel ohne Objekt: mb-Backend nachgebaut, Route mit dem echten zielMaximum (mietanker.js) */
  const { zielMaximum } = await import(new URL('file:///' + path.join(WURZEL, 'marktbericht/backend/src/lib/mietanker.js').replace(/\\/g, '/')).href);
  const mbPfad = require.resolve(B('routes/marktbericht.js'));
  const altMb = require.cache[mbPfad];
  const abrufe = [];
  const baue = (mitAngebot) => {
    require.cache[mbPfad] = { id: mbPfad, filename: mbPfad, loaded: true, exports: {
      mbHolen: async (pfad, q) => {
        abrufe.push(pfad);
        if (pfad === '/ags') return { status: 200, data: { gemeinde_ags: BO.ags } };
        if (pfad === '/schnell/ort') return { status: 200, data: { mietpreisbremse: { gilt: false }, kappung: { pct: 20 }, einwohner: { wert: 48000, ebene: 'gemeinde' } } };
        if (pfad === '/geocode') return { status: 200, data: { lat: 52.2, lon: 8.8 } };
        if (pfad === '/markt/angebotsmiete') return { status: 200, data: mitAngebot ? { verfuegbar: true, median_eur_qm: 8.77, q25_eur_qm: 8.1, q75_eur_qm: 9.4, anzahl: 31, umkreis_m: 2000 } : { verfuegbar: false } };
        return { status: 404, data: null };
      },
      mietspiegelHolen: async (uid, q) => {
        const v = { quelle: 'naeherung', unten: 6.4, mittel: 7.48, oben: 8.2, qm: 7.48, ca: false, herkunft: 'DealPilot-Näherung (Stufe N)' };
        const mq = Number(q.markt_qm);
        return { status: 200, data: { gefunden: false, art: 'keiner', ags: q.ags, wfl_wohnung: Number(q.wfl_objekt || q.wfl) || null, vergleich_wohnung: v,
          ziel_maximum: zielMaximum(v, { gilt: false }, '', q.faktor_ohne, mq > 0 ? { qm: mq, von: Number(q.markt_von) || null, bis: Number(q.markt_bis) || null, anzahl: Number(q.markt_anzahl) || null, umkreis_km: Number(q.markt_umkreis_km) || null } : null) } };
      } } };
  };
  try {
    baue(true);
    const e = await MSM.mietspiegel({ userId: 'pruefer' }, { strasse: 'Musterweg', hnr: '1', plz: '32545', ort: 'Bad Oeynhausen', baujahr: 1983, wohnflaeche: 73.31, objektart: 'ETW' });
    const md = e._darstellung.markdown;
    const nv = e.neuvermietung || {};
    /* v7410 · Marcel 10.12.2026: Maximum = Oberwert × 1,2 (hier Näherung 8,20 → 9,84), Schnitt und Spanne aus derselben Quelle wie die
       Vergleichsmiete (DealPilot-Näherung), die Angebote nachrangig als zweite Zeile */
    ok(e.ok && nv.grundlage === 'oberwert_mal_faktor' && nv.max_qm === 9.84 && nv.schnitt_qm === 7.48 && nv.spanne && nv.spanne.von === 6.4 && nv.spanne.bis === 8.2 && nv.herkunft === 'DealPilot-Näherung',
      'Werkzeug ohne Objekt: Maximum ' + nv.max_qm + ' €/m², Schnitt ' + nv.schnitt_qm + ', Spanne ' + JSON.stringify(nv.spanne) + ', ' + nv.herkunft);
    ok(nv.satz === 'Neuvermietung: 9,84 €/m² (120 % des Oberwerts).', 'Satz: „' + nv.satz + '“');
    ok(nv.angebote && nv.angebote.schnitt_qm === 8.77 && nv.angebote.anzahl === 31 && nv.angebote_satz === 'Angebote im Umkreis: Schnitt 8,77 €/m², Spanne 8,10 bis 9,40 €/m² (31 Angebote, 2 km).',
      'Angebote nachrangig: ' + nv.angebote_satz);
    ok(!/Abschlag|Scout|GeoMap|wucher/i.test(md + JSON.stringify(nv)) && !/[–;]/.test(nv.satz + nv.einordnung + nv.angebote_satz), 'kein Abschlag, keine Quellennamen, kein „–“ oder „;“ in Text und Antwort');
    ok(md.indexOf(nv.einordnung) > md.indexOf('9,84') && md.indexOf(nv.angebote_satz) > md.indexOf(nv.einordnung), 'Text-Rückfall: Maximum, darunter Schnitt/Spanne, darunter die Angebote');
    ok(abrufe.indexOf('/markt/angebotsmiete') >= 0 && /Keine Aussage, was rechtlich durchsetzbar ist/.test(e.hinweis) && /neuvermietung\.satz/.test(e.hinweis), 'Angebotsmiete abgerufen, Hinweis mit Investor-Regel und Satz');
    baue(false);
    const e0 = await MSM.mietspiegel({ userId: 'pruefer' }, { strasse: 'Musterweg', hnr: '1', plz: '32545', ort: 'Bad Oeynhausen', baujahr: 1983, wohnflaeche: 73.31, objektart: 'ETW' });
    ok(e0.neuvermietung && e0.neuvermietung.max_qm === 9.84 && !e0.neuvermietung.angebote && e0.neuvermietung.angebote_satz === 'Angebote im Umkreis liegen nicht vor.',
      'Gegenprobe: ohne Angebote am Ort dasselbe Maximum 9,84 und der Satz „Angebote im Umkreis liegen nicht vor.“');
  } finally { if (altMb) require.cache[mbPfad] = altMb; else delete require.cache[mbPfad]; }
}

/* ── Q · v7400b · Quick-Check ohne Objekt mit Angebotsmiete: Neuvermietung = Marktdurchschnitt nach Abschlag, App = Connector ── */
console.log('Q  v7400b/v7410 Quick-Check ohne Objekt mit Angebotsmiete (Marktpreisindikation): Maximum, Schnitt, Spanne, App = Connector');
{
  /* Dieselbe erfundene ETW in Bad Oeynhausen. Die Marktpreisindikation liefert die Marktmiete als Monat (card.mm.med), der
     Quick-Check teilt durch die Wohnfläche: 8,77 €/m² × 73,31 m². */
  const AGS = '05770004', WFL = 73.31, MQ = 8.77;
  const card = { mm: { low: Math.round(8.1 * WFL), med: MQ * WFL, high: Math.round(9.4 * WFL) } };
  const i = { plz: '32545', ort: 'Bad Oeynhausen', objektart: 'ETW', wfl: '73,31', bj: '1983', kp: '160000', nkm: '560', hg: '250', hg_split: '22', ek: '20000', zins: '3,8', tilg: '1,5' };
  const msQ = { werte: { oben: 8.2, mittel: 7.48 } };
  const konst = JSON.parse(fs.readFileSync(B('generated/frontend-konstanten.json'), 'utf8')).daten.miete_angebot_abschlag;
  ok(JSON.stringify(konst.stufen) === JSON.stringify(CFG.mieteAngebotAbschlag.stufen), 'Abschlagsstufen App (config.js) = Connector (frontend-konstanten.json): ' + JSON.stringify(konst.stufen));
  /* App: qc-auswertung.js aus frontend/js im vm, Stufen aus config.js. Connector: der gespiegelte Kern im Backend, Stufen aus den Konstanten. */
  const cA = fenster({});
  for (const f of ['mietpotenzial-kern.js', 'qc-auswertung.js']) vm.runInContext(fs.readFileSync(JS(f), 'utf8'), cA, { filename: f });
  const optQ = (Km, st, x) => Object.assign({ Km, kappDaten: KAPP, ort: { ags: AGS }, teile: {}, card, avm: null, abStufen: st, msRoh: msQ, faktorOhne: 1.2 }, x || {});
  const app = cA.QcAuswertung.mietpotenzial(i, optQ(cA.DpMietpotenzial, CFG.mieteAngebotAbschlag.stufen));
  const con = KB.QcAuswertung.mietpotenzial(i, optQ(KB.DpMietpotenzial, konst.stufen));
  const werkzeug = MSM._marktQm({ baujahr: '1983' }, AGS, KB.DpMietpotenzial, { qm: MQ });
  ok(app.neu && con.neu && app.neu.basis === 'faktor' && app.neu.qm === 9.84 && con.neu.qm === 9.84 && werkzeug === 8.77,
    'v7410 · Quick-Check App ' + (app.neu && app.neu.qm) + ' = Connector ' + (con.neu && con.neu.qm) + ' €/m² (8,20 × 1,2), Werkzeug-Markt ' + werkzeug + ' ohne Abschlag');
  ok(JSON.stringify(app.neu) === JSON.stringify(con.neu) && /Schnitt 7,48 €\/m² laut Mietspiegel/.test(app.neu.text) && /Angebote im Umkreis: Schnitt 8,77 €\/m², Spanne 8,10 bis 9,40 €\/m²/.test(app.neu.text),
    'App und Connector: Satz bei Neuvermietung Zeichen für Zeichen gleich, mit Schnitt und Spanne: ' + app.neu.text);
  const ohne = KB.QcAuswertung.mietpotenzial(i, optQ(KB.DpMietpotenzial, konst.stufen, { card: null }));
  ok(ohne.neu && ohne.neu.basis === 'faktor' && ohne.neu.qm === 9.84 && /Angebote im Umkreis liegen nicht vor/.test(ohne.neu.text),
    'Gegenprobe: ohne Angebotsmiete dasselbe Maximum 9,84 und „Angebote im Umkreis liegen nicht vor“');
  /* Mietleiter je Wohnung (Mieterliste mit leerer Wohnung): App (/marktbericht/mieten-je-wohnung) und Connector (qcMieten) geben
     QcAuswertung.angebotQm an mieterhoehung.rechnenDaten, das schickt markt_qm wie am Objekt */
  const aq = KB.QcAuswertung.angebotQm({ card }, WFL);
  ok(Math.abs(aq - MQ) < 1e-9 && cA.QcAuswertung.angebotQm({ card }, WFL) === aq, 'angebotQm App = Connector = 8,77 €/m²');
  const leiter = async (angebot) => {
    const rufe = [];
    MH._setzeDeps({ query: async () => ({ rowCount: 0, rows: [] }), qc: () => ({ _deps: () => ({ faktorOhne: async () => null }) }),
      kerne: () => KB, heute: () => '2026-10-28', ags: async () => AGS,
      msRoute: async (uid, paare) => { rufe.push(paare); return route(Object.fromEntries(paare)); } });
    try {
      await MH.rechnenDaten({ userId: 'u-q' }, { id: null, objektnummer: null, angebot: angebot,
        data: { str: 'Musterweg', hnr: '1', plz: '32545', ort: 'Bad Oeynhausen', baujahr: '1983', objart: 'MFH',
          _mfh: { einheiten: [{ nr: '1', wfl: '73,31', ist: '560', status: 'vermietet' }, { nr: '2', wfl: '68,5', status: 'leer' }] } } });
    } finally { MH._setzeDeps(null); }
    return rufe.map((p) => (p.find(([k]) => k === 'markt_qm') || [])[1] || null);
  };
  const mit = await leiter({ qm: aq }), ohneA = await leiter(undefined);
  ok(mit.length === 2 && mit.every((x) => x === '8.77'), 'Mietleiter mit Angebotsmiete: jede Wohnung fragt die Route mit markt_qm 8.77 ohne Abschlag (wie mietspiegel ohne Objekt): ' + mit.join(','));
  ok(ohneA.length === 2 && ohneA.every((x) => x === null), 'Gegenprobe Mietleiter ohne Angebotsmiete: kein markt_qm (dann rechnet die Route mit dem Faktor)');
  const qcHtml = fs.readFileSync(path.join(WURZEL, 'frontend', 'quickcheck-app.html'), 'utf8');
  const mbR = fs.readFileSync(B('routes/marktbericht.js'), 'utf8'), qcB = fs.readFileSync(B('services/mcp/quickcheck.js'), 'utf8'), qmB = fs.readFileSync(B('services/mcp/qcMieten.js'), 'utf8');
  ok(/_qcWohnungen\(i, QcAuswertung\.angebotQm \? QcAuswertung\.angebotQm\(\{ card:card, avm:avm \}/.test(qcHtml) && /body\.angebot_qm = angebotQm/.test(qcHtml)
    && /angebot: aq > 0 && aq < 200 \? \{ qm: aq \}/.test(mbR) && /angebot_qm: QA\.angebotQm \? QA\.angebotQm\(\{ card: card, avm: null \}/.test(qcB) && /eingaben\.angebot_qm > 0/.test(qmB),
    'Wege: App schickt angebot_qm an /marktbericht/mieten-je-wohnung, Connector an qcMieten.fuerQuickcheck, beide aus QcAuswertung.angebotQm');
}

/* ── EINE Quelle: keine abgeschriebene Merkmal-Liste mehr ── */
console.log('E  EINE Abbildung (Kern), keine Kopie');
const POT = fs.readFileSync(JS('potenzial.js'), 'utf8'), MSB = fs.readFileSync(B('services/mcp/mietspiegel.js'), 'utf8'), MHB = fs.readFileSync(B('services/mcp/mieterhoehung.js'), 'utf8');
ok(/K\.msMerkmalPaare\(/.test(POT) && /K\.msFlaechePaare\(/.test(POT) && !/\['ausstattung', wert\('ms_ausst'\)\]/.test(POT), 'potenzial.js bildet die Abfrage über den Kern, keine eigene Liste');
ok(/msMerkmalPaare\(/.test(MSB) && /msFlaechePaare\(/.test(MSB) && !/const MERKMAL_FELDER/.test(MSB), 'mcp/mietspiegel.js über den Kern, keine Kopie der Liste');
ok(/routeAnfrage\(/.test(MHB) && !/mietspiegelZu\(/.test(MHB), 'mcp/mieterhoehung.js fragt über routeAnfrage, nicht mehr über den Weg des Quick-Checks');
ok(/K\.marktQmNeu\(/.test(POT) && /K\.abschlagObjekt\(/.test(POT) && !/K\.abschlagStufe\(cfg/.test(POT), 'v7410 · potenzial.js bildet markt_qm über den Kern (marktQmNeu), den Abschlag der Vergleichsmiete über abschlagObjekt');
ok(/Km\.marktQmNeu\(/.test(MSB), 'v7410 · mcp/mietspiegel.js bildet markt_qm über denselben Kern (marktQmNeu)');
ok(typeof KB.DpMietpotenzial.marktQmObjekt === 'function', 'v7375 · marktQmObjekt im Backend-Spiegel (rechenkerne-spiegeln)');
const KF = require(JS('mietpotenzial-kern.js'));
ok(JSON.stringify(KF.MS_MERKMAL_FELDER) === JSON.stringify(KB.DpMietpotenzial.MS_MERKMAL_FELDER), 'Kern im Backend gespiegelt (rechenkerne-spiegeln)');

/* ── K · Gegenproben: der Weg bis v6510 wäre rot ── */
console.log('K  Gegenproben');
{
  const fall = FAELLE[0];
  const a = await appRechnung(fall);
  const ohneMerkmale = (q) => q.filter(([k]) => !/^(lage|ausstattung|merkmale|strasse|hnr)$/.test(k));
  const altWeg = (q) => { const wfl = q.find(([k]) => k === 'wfl'); return ohneMerkmale(q).filter(([k]) => k !== 'wfl' && k !== 'einheiten').concat(wfl ? [['wfl_objekt', wfl[1]], ['einheiten', '3']] : []); };
  const c1 = await connectorRechnung(fall, { umbau: ohneMerkmale });
  ok(c1.zeilen.some((z, i) => z.oben !== a.zeilen[i].oben || z.mittel !== a.zeilen[i].mittel), 'ohne Merkmale (Balkon, Gegensprechanlage) rechnet der Connector anders: der Prüfer sähe es');
  const c2 = await connectorRechnung(fall, { umbau: altWeg });
  ok(c2.zeilen.some((z, i) => z.oben !== a.zeilen[i].oben || z.mittel !== a.zeilen[i].mittel), 'Weg bis v6510 (ohne Merkmale, Wohnung als ganzes Objekt) wäre anders: der Prüfer sähe es');
}

console.log('\n  Gemessen (AGS, Wohnung, oben, Mittel €/m², zulässig oben, vorsichtig €):');
for (const z of tabelle) console.log('   ' + z[0] + '  ' + String(z[1]).padEnd(3) + ' ' + de(z[2]).padStart(6) + ' ' + de(z[3]).padStart(6) + ' ' + de(z[4]).padStart(9) + ' ' + de(z[5]).padStart(9));
console.log((fehler ? 'ROT: ' + fehler + ' von ' : 'SAUBER: ') + n + ' Punkte');
process.exit(fehler ? 1 : 0);
