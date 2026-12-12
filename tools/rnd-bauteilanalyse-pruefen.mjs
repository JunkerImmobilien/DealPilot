// tools/rnd-bauteilanalyse-pruefen.mjs · v7500 (12.12.2026), v7510: Standardverfahren, Daemmung
// Prueft die technische Bauteilanalyse im RND-Kern (frontend/js/rnd-calc.js, calcBauteilanalyse,
// calcAll mit technikVerfahren: 'bauteilanalyse') gegen die beiden Partner-Gutachten:
//   26HOE05072 Weihestrasse, Loehne (ETW, Bj 1920, kernsaniert 1994, fiktiv 1978, Stichtag 15.10.2026)
//   26HOE03330 Fliederstrasse, Minden (MFH, Bj 1980, Stichtag 16.10.2026, 4 Punkte)
// Sollwerte NUR aus den PDFs (Kap. 4.2.1 bis 4.2.3, Kap. 5, Anlage 3). Eingaben je Bauteil wie im
// Gutachten (Bauart -> Katalognummer, Jahr der letzten Erneuerung, Anteil G).
//   A Katalog (Anlage 3) gegen die RefLD-Spalten der Gutachten
//   B Loehne   C Minden   D Gegenproben   E grobe Eingabe (Homepage)   F Wahl des Verfahrens (v7510: Standard)
//   H Daemmung (v7510)   I Abbildung des Objekts (mapDealPilotObject, v7510)
//   G Vergleichstabelle (nur INFO): Gutachten, Kern heute, Bauteilanalyse
// RC 0 = sauber.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __hier = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__hier, '..');
const g = globalThis;
for (const f of ['frontend/js/rnd-gnd-table.js', 'frontend/js/rnd-calc.js'])
  new Function('window', fs.readFileSync(path.join(ROOT, f), 'utf8'))(g);
const K = g.DealPilotRND;

let rot = 0, gruen = 0;
const pruef = (name, ok, ist) => {
  if (ok) gruen++; else rot++;
  console.log((ok ? '  ok    ' : '  ROT   ') + name + (ist !== undefined ? '  [' + ist + ']' : ''));
};
const info = (t) => console.log('  INFO  ' + t);

/* ---- Eingaben aus den Gutachten: seit v7510 in rnd-pruefung/gutachten-bauteile.mjs (auch fuer rnd-gutachten-test.mjs) */
import { LOEHNE, MINDEN, L_EIN, M_EIN } from './rnd-pruefung/gutachten-bauteile.mjs';
const mit = (basis, ba, extra) => Object.assign({}, basis, { technikVerfahren: 'bauteilanalyse', bauteilanalyse: ba }, extra || {});
const rd = (x) => Math.round(x);

console.log('\nA · Katalog (Anlage 3, beide Gutachten wortgleich)');
{
  const n = Object.keys(K.BAUTEIL_KATALOG).length;
  pruef('252 Katalogzeilen', n === 252, n);
  const mw = (id) => K.BAUTEIL_KATALOG[id].mw, bis = (id) => K.BAUTEIL_KATALOG[id].bis;
  /* RefLD-Spalten der Gutachten, Kap. 4.2.2 (Mittelwerte) */
  const soll = [
    ['Fassade Putz 50', mw('B1.1'), 50], ['WDVS 40', mw('B2.1'), 40], ['Satteldach Tonziegel 60', mw('C1.1'), 60],
    ['Zwischensparrendaemmung 40', mw('C3.1'), 40], ['Fenster Kunststoff 40', mw('D1.1'), 40], ['Aussentueren Aluminium 50', mw('D3.5'), 50],
    ['Massiv gemauert und Trockenbau 60', (mw('E1.1') + mw('E1.2')) / 2, 60], ['Fliesen, Vinyl 38 (37,5)', rd((mw('E6.5') + mw('E6.9')) / 2), 38],
    ['Sanitaerobjekte 25', (mw('F1') + mw('F2')) / 2, 25], ['Bad-Oberflaechen 40', mw('F8'), 40], ['Gas-Zentral 20', mw('G1.4'), 20],
    ['Trinkwasser Stahl 35', mw('H1.1'), 35], ['Abwasser Gusseisen 60', mw('H2.1'), 60], ['Elektrische Leitungen 30', mw('H4.1'), 30],
    ['Minden Verblendklinker 90', mw('B1.3'), 90], ['Minden Kerndaemmung 40', mw('B2.2'), 40], ['Minden Fenster Weichholz 40', mw('D1.2'), 40],
    ['Minden Aussentueren Weichholz 40', mw('D3.2'), 40], ['Minden Laminat, Fliesen 35', (mw('E6.4') + mw('E6.5')) / 2, 35],
    ['Minden Trinkwasser Kupfer 45', mw('H1.2'), 45], ['Minden Abwasser Kunststoff HT/KG 50', mw('H2.3'), 50],
    /* Kap. 4.2.1, obere Werte */
    ['Tragwerk Betonfundament 150', bis('A1.2'), 150], ['Tragwerk Massivbau 140', bis('A2.1'), 140],
    ['Tragwerk Stahlbeton- und Holzbalkendecke 135', (bis('A3.1') + bis('A3.4')) / 2, 135], ['Tragwerk Holzbalkendecke 120', bis('A3.4'), 120],
    ['Tragwerk Holzdachstuhl 100', bis('A4.1'), 100]
  ];
  soll.forEach(([name, ist, s]) => pruef('RefLD ' + name, ist === s, ist));
  pruef('jede Zeile mit Quelle und Seite', Object.values(K.BAUTEIL_KATALOG).every((e) => /26HOE05072 S\. \d+ \/ 26HOE03330 S\. \d+/.test(e.quelle)));
  pruef('von <= MW <= bis in jeder Zeile', Object.values(K.BAUTEIL_KATALOG).every((e) => e.von <= e.mw && e.mw <= e.bis));
  pruef('Gruppengewichte 20/20/15/10/5/15/15', K.BAUTEILGRUPPEN.map((x) => x.gewicht).join('/') === '20/20/15/10/5/15/15');
}

console.log('\nB · Loehne 26HOE05072');
{
  const r = K.calcAll(mit(L_EIN, LOEHNE));
  const b = r.methods.bauteilanalyse;
  pruef('Bauteilanalyse gueltig', b && b.valid === true, b && b.fehler);
  pruef('Tragwerk: 118 / 108 / 102, Dach 64 (S. 34)',
    b.tragwerk.bauteile.map((z) => rd(z.rld)).join('/') === '118/108/102' && rd(b.tragwerk.dach.rld) === 64,
    b.tragwerk.bauteile.map((z) => z.rld).join('/') + ' Dach ' + b.tragwerk.dach.rld);
  pruef('Tragwerks-Obergrenze rund 102 (schwaechstes Glied)', b.tragwerk.obergrenze_gerundet === 102, b.tragwerk.obergrenze);
  const rldSoll = [20, 10, 30, 10, 10, 20, 30, 8, 2.5, 10, 2, 5, 30, 3];
  const rldIst = b.gruppen.flatMap((x) => x.bauteile.map((z) => z.rld));
  pruef('Bauteil-RLD wie S. 36/37 (20,10,30,10,10,20,30,8,2,5,10,2,5,30,3)',
    rldIst.every((v, i) => Math.abs(v - rldSoll[i]) <= 0.5), rldIst.join(','));
  pruef('Gruppen 17/24/11/19/6/2/13 (S. 38)', b.gruppen.map((x) => x.rld_gerundet).join('/') === '17/24/11/19/6/2/13',
    b.gruppen.map((x) => x.rld).join('/'));
  pruef('gewichtete RND 14 = min(14 ; 102)', b.restnutzungsdauer === 14, b.rnd_gewichtet + ' / genau ' + b.rnd_gewichtet_genau);
  pruef('Alterswertminderung 82,50 %', b.alterswertminderung_pct === 82.5, b.alterswertminderung_pct);
  pruef('Anlage 2 = 32 (S. 45)', rd(r.methods.punktraster.restnutzungsdauer) === 32, r.methods.punktraster.restnutzungsdauer);
  pruef('Ergebnis 23 = Mittel aus 14 und 32 (Kap. 5)', r.verfahren === 'mittelwert' && r.final_rnd === 23, r.verfahren + ' ' + r.final_rnd);
  pruef('Herkunftstext nennt die Bauteilanalyse', /technischer Bauteilanalyse/.test(r.final_source), r.final_source);
  pruef('technik_verfahren steht im Ergebnis', r.technik_verfahren === 'bauteilanalyse');
  const n = K.calcAll(mit(L_EIN, LOEHNE, { leitwertRegel: 'niedriger' }));
  pruef('mit leitwertRegel niedriger: 14 (technisch)', n.verfahren === 'technisch' && n.final_rnd === 14, n.verfahren + ' ' + n.final_rnd);
  /* v7510 · Standardweg: ohne technikVerfahren, nur mit den Bauteildaten */
  const s = K.calcAll(Object.assign({}, L_EIN, { bauteilanalyse: LOEHNE }));
  pruef('v7510 Standardweg (ohne Option): 23, technik_verfahren bauteilanalyse', s.final_rnd === 23 && s.technik_verfahren === 'bauteilanalyse'
    && JSON.stringify(s) === JSON.stringify(r), s.final_rnd);
}

console.log('\nC · Minden 26HOE03330');
{
  const r = K.calcAll(mit(M_EIN, MINDEN));
  const b = r.methods.bauteilanalyse;
  pruef('Bauteilanalyse gueltig', b && b.valid === true, b && b.fehler);
  pruef('Tragwerk: 120 / 109 / 88, Dach 66 (S. 34)',
    b.tragwerk.bauteile.map((z) => rd(z.rld)).join('/') === '120/109/88' && rd(b.tragwerk.dach.rld) === 66,
    b.tragwerk.bauteile.map((z) => z.rld).join('/') + ' Dach ' + b.tragwerk.dach.rld);
  pruef('Tragwerks-Obergrenze rund 88', b.tragwerk.obergrenze_gerundet === 88, b.tragwerk.obergrenze);
  const rldSoll = [44, 4, 40, 20, 4, 4, 45, 20, 10, 25, 2, 30, 35, 15];
  const rldIst = b.gruppen.flatMap((x) => x.bauteile.map((z) => z.rld));
  pruef('Bauteil-RLD wie S. 36/37 (44,4,40,20,4,4,45,20,10,25,2,30,35,15)',
    rldIst.every((v, i) => Math.abs(v - rldSoll[i]) < 0.01), rldIst.join(','));
  pruef('„Keine / Nie“ rechnet mit dem Baujahr', b.gruppen[0].bauteile[0].alter_herkunft === 'baujahr' && b.gruppen[0].bauteile[0].alter === 46);
  pruef('10-%-Restansatz bei Kerndaemmung, Fenster, Heizung', ['B1', 'B3', 'B6'].every((id) =>
    b.gruppen.find((x) => x.id === id).bauteile.some((z) => z.ansatz === 'restansatz_10_prozent')));
  pruef('Gruppen 32/34/4/33/16/2/27 (S. 38)', b.gruppen.map((x) => x.rld_gerundet).join('/') === '32/34/4/33/16/2/27',
    b.gruppen.map((x) => x.rld).join('/'));
  pruef('gewichtete RND 22 = min(22 ; 88)', b.restnutzungsdauer === 22, b.rnd_gewichtet + ' / genau ' + b.rnd_gewichtet_genau);
  pruef('Alterswertminderung 72,50 %', b.alterswertminderung_pct === 72.5, b.alterswertminderung_pct);
  pruef('Anlage 2 gerundet 36 (Gutachten rechnet mit gerundeten Koeffizienten)', rd(r.methods.punktraster.restnutzungsdauer) === 36,
    r.methods.punktraster.restnutzungsdauer);
  pruef('Ergebnis gerundet 29 = Mittel aus 22 und 36 (Kap. 5)', r.verfahren === 'mittelwert' && rd(r.final_rnd) === 29, r.final_rnd);
  pruef('mit Rundung des Gutachtens: (22 + 36) / 2 = 29', rd((b.restnutzungsdauer + rd(r.methods.punktraster.restnutzungsdauer)) / 2) === 29);
  const s = K.calcAll(Object.assign({}, M_EIN, { bauteilanalyse: MINDEN }));
  pruef('v7510 Standardweg (ohne Option): gerundet 29, Technik 22', rd(s.final_rnd) === 29 && s.methods.bauteilanalyse.restnutzungsdauer === 22
    && JSON.stringify(s) === JSON.stringify(r), s.final_rnd);
}

console.log('\nD · Gegenproben');
{
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const ein = (ba) => Object.assign({ stichtag: '2026-10-15', baujahr: 1978, gnd: 80 }, ba);
  const basis = K.calcBauteilanalyse(ein(LOEHNE));
  /* abgaengig -> 0 */
  const ab = clone(LOEHNE); ab.gruppen.B7[1].abgaengig = true;   /* Abwasser Gusseisen */
  const rAb = K.calcBauteilanalyse(ein(ab));
  const b7 = rAb.gruppen.find((x) => x.id === 'B7');
  pruef('abgaengig -> RLD 0, Gruppe Leitungen faellt 13 -> 3', b7.bauteile[1].rld === 0 && b7.bauteile[1].ansatz === 'abgaengig' && b7.rld_gerundet === 3,
    b7.rld + ' gesamt ' + rAb.restnutzungsdauer);
  pruef('abgaengig senkt das Ergebnis', rAb.restnutzungsdauer < basis.restnutzungsdauer, basis.restnutzungsdauer + ' -> ' + rAb.restnutzungsdauer);
  /* fehlendes Standardbauteil -> 0 */
  const fe = clone(LOEHNE); fe.gruppen.B1[1].fehlt = true;
  const rFe = K.calcBauteilanalyse(ein(fe));
  pruef('fehlende Daemmung -> RLD 0, Fassade 17 -> 14', rFe.gruppen[0].bauteile[1].rld === 0 && rFe.gruppen[0].rld_gerundet === 14, rFe.gruppen[0].rld);
  /* 10 %-Boden */
  const h = basis.gruppen.find((x) => x.id === 'B6').bauteile[0];
  pruef('10-%-Boden: Heizung 20 J., Alter 30 -> 2 (nicht -10)', h.rld === 2 && h.ansatz === 'restansatz_10_prozent', h.rld);
  const neu = clone(LOEHNE); neu.gruppen.B6[0].jahr = 2026;
  pruef('ohne Alter voller Wert: Heizung neu -> 20', K.calcBauteilanalyse(ein(neu)).gruppen[5].bauteile[0].rld === 20);
  /* Tragwerks-Obergrenze: Altbau 1850, Holzbalkendecke, Bauteil neu */
  const alt = clone(LOEHNE);
  alt.tragwerk = { bauteile: [{ katalog: 'A1.2' }, { katalog: 'A2.1' }, { katalog: 'A3.4' }] };
  Object.values(alt.gruppen).forEach((l) => l.forEach((z) => { z.jahr = 2026; }));
  const rAlt = K.calcBauteilanalyse(Object.assign(ein(alt), { baujahr: 1850 }));
  pruef('Tragwerk Holzbalkendecke 176 J.: Restwert-Untergrenze 0,20 x 120 = 24', rAlt.tragwerk.obergrenze === 24, rAlt.tragwerk.obergrenze);
  pruef('Bauteile ueber der Obergrenze werden auf 24 gekappt', rAlt.gruppen[0].bauteile[1].rld === 24 && rAlt.gruppen[0].bauteile[1].ansatz === 'tragwerk',
    rAlt.gruppen[0].bauteile.map((z) => z.rld).join('/'));
  pruef('Ergebnis nie ueber der Tragwerks-Obergrenze', rAlt.restnutzungsdauer <= 24, rAlt.restnutzungsdauer);
  pruef('Ross-Formel: Alter 0 -> volle RefLD, Alter = RefLD -> Untergrenze', K.rossTragwerk(150, 0) === 150 && K.rossTragwerk(100, 100) === 20);
  /* unbekannte Bauart -> Fehler, kein stiller Rueckfall */
  const un = clone(LOEHNE); un.gruppen.B3[0].katalog = 'D1.99';
  const rUn = K.calcBauteilanalyse(ein(un));
  pruef('unbekannte Katalognummer -> valid false mit Meldung', rUn.valid === false && rUn.fehler.some((t) => /D1\.99 steht nicht in Anlage 3/.test(t)), rUn.fehler);
  const rUnAll = K.calcAll(mit(L_EIN, un));
  pruef('… und calcAll gibt KEINE Zahl (verfahren keines), kein Rueckfall auf die Gewerke-Stufen',
    rUnAll.verfahren === 'keines' && rUnAll.final_rnd === 0 && rUnAll.grenzen[0].art === 'bauteilanalyse_ungueltig', rUnAll.verfahren + ' ' + rUnAll.final_rnd);
  const anteil = clone(LOEHNE); anteil.gruppen.B1[0].anteil = 60;
  pruef('Anteile einer Gruppe != 100 % -> Fehler', K.calcBauteilanalyse(ein(anteil)).valid === false);
  const ohneGr = clone(LOEHNE); delete ohneGr.gruppen.B5;
  pruef('fehlende Gruppe -> Fehler', K.calcBauteilanalyse(ein(ohneGr)).fehler.some((t) => /B5/.test(t)));
  const fremd = clone(LOEHNE); fremd.gruppen.B8 = [];
  pruef('unbekannte Gruppe -> Fehler', K.calcBauteilanalyse(ein(fremd)).valid === false);
  pruef('Gewichte != 100 -> Fehler', K.calcBauteilanalyse(Object.assign(ein(LOEHNE), { gewichte: { B1: 30 } })).valid === false);
  pruef('Option ohne Eingabe -> Fehler, keine Zahl', K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'bauteilanalyse' })).verfahren === 'keines');
  pruef('eigene RefLD ohne Katalog wird genommen und benannt', (() => {
    const e = clone(LOEHNE); e.gruppen.B6 = [{ refld: 25, anteil: 100, jahr: 2016, name: 'Waermepumpe' }];
    const z = K.calcBauteilanalyse(ein(e)).gruppen[5].bauteile[0];
    return z.rld === 15 && z.katalog[0] === 'eigene Angabe';
  })());
  /* Technik ueber dem Modell: Modell fuehrt weiter (Regel v2976 unveraendert) */
  const gut = clone(LOEHNE); Object.values(gut.gruppen).forEach((l) => l.forEach((z) => { z.jahr = 2024; }));
  const rGut = K.calcAll(mit(L_EIN, gut));
  pruef('Bauteilanalyse ueber Anlage 2 -> Modell fuehrt, Abweichung wird gemeldet',
    rGut.verfahren === 'punktraster' && rGut.final_rnd === 32 && rGut.grenzen.some((x) => x.art === 'technik_weicht_ab'),
    rGut.methods.bauteilanalyse.restnutzungsdauer + ' -> ' + rGut.verfahren + ' ' + rGut.final_rnd);
}

console.log('\nE · Grobe Eingabe (Homepage: je Gruppe nur der Zeitraum, oberes Bandende)');
const grobL = { bauteile: { aussenwand: 'ueber20', dach: 'ueber20', fenster: 'ueber20', innenausbau: 'ueber20',
  baeder: 'ueber20', heizung: 'ueber20', leitungen: 'ueber20' } };
const grobM = { bauteile: { aussenwand: 'keine', dach: '15bis20', fenster: 'keine', innenausbau: '10bis15',
  baeder: '10bis15', heizung: 'ueber20', leitungen: '10bis15' } };
/* dieselben Zeitraeume, dazu die Bauart der Fassade und der Fenster aus dem Gutachten */
const grobMBauart = Object.assign({}, grobM, { bauarten: {
  B1: [{ katalog: 'B1.3', anteil: 70 }, { katalog: 'B2.2', anteil: 30 }],
  B3: [{ katalog: 'D1.2', anteil: 90 }, { katalog: 'D3.2', anteil: 10 }] } });
{
  const gl = K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grobL }));
  const gm = K.calcAll(Object.assign({}, M_EIN, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grobM }));
  const bl = gl.methods.bauteilanalyse, bm = gm.methods.bauteilanalyse;
  pruef('Loehne grob rechnet', bl.valid === true, bl.fehler);
  pruef('Minden grob rechnet', bm.valid === true, bm.fehler);
  info('Loehne grob (alles „ueber 20 J.“ = 28 J.): Technik ' + bl.restnutzungsdauer + ' (GA 14), Gruppen '
    + bl.gruppen.map((x) => x.rld_gerundet).join('/') + ', Ergebnis ' + gl.final_rnd + ' (GA 23)');
  info('Minden grob: Technik ' + bm.restnutzungsdauer + ' (GA 22), Gruppen ' + bm.gruppen.map((x) => x.rld_gerundet).join('/')
    + ', Ergebnis ' + gm.final_rnd + ' (GA 29)');
  pruef('grob Loehne: Technik hoechstens 4 J. neben dem Gutachten (14)', Math.abs(bl.restnutzungsdauer - 14) <= 4, bl.restnutzungsdauer);
  /* Minden mit Vorgabe-Bauarten: die Putzfassade (MW 50) statt des Verblendklinkers (MW 90) kostet die
     Gruppe B1 27 Jahre (5 statt 32) und das Ergebnis 5 Jahre. Mit angegebener Bauart trifft es. */
  pruef('grob Minden mit Vorgabe-Bauarten liegt UNTER dem Gutachten (Putz statt Klinker)', bm.restnutzungsdauer < 22, bm.restnutzungsdauer);
  const gmb = K.calcAll(Object.assign({}, M_EIN, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grobMBauart }));
  info('Minden grob mit Bauart Klinker/Weichholz: Technik ' + gmb.methods.bauteilanalyse.restnutzungsdauer + ', Gruppen '
    + gmb.methods.bauteilanalyse.gruppen.map((x) => x.rld_gerundet).join('/') + ', Ergebnis ' + gmb.final_rnd);
  pruef('grob Minden mit Bauart: Technik hoechstens 1 J. neben dem Gutachten (22)', Math.abs(gmb.methods.bauteilanalyse.restnutzungsdauer - 22) <= 1,
    gmb.methods.bauteilanalyse.restnutzungsdauer);
  pruef('bauarten mit unbekannter Gruppe -> Fehler', K.bauteileAusZeitraeumen({ bauarten: { B9: [{ katalog: 'B1.1', anteil: 100 }] } }, 1980, '2026-10-16').fehler.length === 1);
  pruef('grob: Ergebnisse innerhalb 0 bis GND', [gl, gm].every((x) => x.final_rnd > 0 && x.final_rnd <= 80));
  pruef('grob: Herkunft je Gruppe steht im Ergebnis', bm.grob && bm.grob.herkunft.B2.zeitraum === '15bis20' && bm.grob.herkunft.B2.alter_jahre === 20);
  /* Monotonie: jede Gruppe juenger erneuert -> nie weniger */
  const stufen = ['keine', 'ueber20', '15bis20', '10bis15', '5bis10', 'unter5'];
  let mono = true, wo = '';
  Object.keys(grobL.bauteile).forEach((bt) => {
    let vor = -1;
    stufen.forEach((s) => {
      const x = K.calcBauteilanalyse(Object.assign({ stichtag: '2026-10-15', baujahr: 1960, gnd: 80 },
        { gruppen: K.bauteileAusZeitraeumen({ bauteile: { [bt]: s } }, 1960, '2026-10-15').gruppen }));
      if (x.rnd_gewichtet_genau < vor - 1e-9) { mono = false; wo = bt + ' ' + s; }
      vor = x.rnd_gewichtet_genau;
    });
  });
  pruef('grob: juenger erneuert ergibt nie weniger (7 Bauteile x 6 Zeitraeume)', mono, wo);
  const t = K.bauteileAusZeitraeumen({ bauteile: { dach: { zeitraum: 'unter5', umfang: 'teilweise' } } }, 1960, '2026-10-15');
  pruef('Umfang teilweise teilt die Bauteile 50/50 (erneuert/alt)', t.gruppen.B2.length === 4 && t.gruppen.B2[0].anteil === 35 && t.gruppen.B2[2].alter === 66);
  pruef('Leitungen bauzeittypisch: vor 1970 Stahl/Guss, sonst Kupfer/Kunststoff',
    K.bauteileAusZeitraeumen({}, 1960, '2026-10-15').gruppen.B7[0].katalog === 'H1.1'
    && K.bauteileAusZeitraeumen({ bauteile: { leitungen: 'unter5' } }, 1960, '2026-10-15').gruppen.B7[0].katalog === 'H1.2');
  pruef('unbekannter Zeitraum -> Fehler, keine Zahl', K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'bauteilanalyse',
    bauteilanalyseGrob: { bauteile: { dach: 'gestern' } } })).verfahren === 'keines');
  pruef('Kernsanierung mit Jahr: Alter = Stichtag - Jahr', K.bauteileAusZeitraeumen({ bauteile: { dach: 'kern' }, kernJahr: 2012 }, 1960, '2026-12-12').herkunft.B2.alter_jahre === 14);
}

/* v7510 · Hier stand bis v7500 „F · Ohne Option unveraendert“ mit der Pruefung „Daten ohne Option aendern nichts“.
   Marcel 12.12.2026 („ich finde schon, dass wir unseren Kern auf diese Methode umstellen sollten“): Bauteildaten
   OHNE Option waehlen jetzt die Bauteilanalyse. Unveraendert bleibt, wer KEINE Bauteildaten schickt, und wer
   ausdruecklich 'gewerke' verlangt - das pruefen die Punkte unten, Byte fuer Byte. */
console.log('\nF · Wahl des Verfahrens (v7510: Bauteilanalyse Standard, sobald Bauteildaten da sind)');
{
  const ohne = K.calcAll(Object.assign({}, L_EIN));
  const mitDaten = K.calcAll(Object.assign({}, L_EIN, { bauteilanalyse: LOEHNE, bauteilanalyseGrob: grobL }));
  pruef('ohne Bauteildaten: kein Feld bauteilanalyse, kein technik_verfahren (alte Aufrufer unveraendert)', !('bauteilanalyse' in ohne.methods) && !('technik_verfahren' in ohne));
  pruef('Bauteildaten ohne Option -> Bauteilanalyse (ausfuehrlich vor grob)', mitDaten.technik_verfahren === 'bauteilanalyse'
    && JSON.stringify(mitDaten) === JSON.stringify(K.calcAll(mit(L_EIN, LOEHNE))), mitDaten.final_rnd);
  const gw = K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'gewerke', bauteilanalyse: LOEHNE, bauteilanalyseGrob: grobL }));
  pruef('technikVerfahren gewerke mit Bauteildaten = ohne Bauteildaten (JSON gleich)', JSON.stringify(gw) === JSON.stringify(ohne));
  pruef('technikVerfahren gewerke ohne Daten = ohne Option (JSON gleich)', JSON.stringify(K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'gewerke' }))) === JSON.stringify(ohne));
  pruef('unbekannter Wert der Option ohne Daten wird ignoriert', JSON.stringify(K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'evalion' }))) === JSON.stringify(ohne));
  pruef('unbekannter Wert der Option mit Daten -> Standard (Bauteilanalyse)', K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'evalion', bauteilanalyse: LOEHNE })).technik_verfahren === 'bauteilanalyse');
  pruef('Kern-Version 3.4.0', K.VERSION === '3.4.0', K.VERSION);
}

console.log('\nH · Daemmung in der groben Eingabe (v7510, Marcel 12.12.2026: „fehlt eine Dämmung, wir sollten das schon angeben. Ansonsten gehen wir davon aus, dass keine Dämmung vorhanden ist“)');
{
  const ZA = (grob, bj = 1970) => K.bauteileAusZeitraeumen(grob, bj, '2026-12-12');
  const BA = (grob, bj = 1970) => K.calcBauteilanalyse({ stichtag: '2026-12-12', baujahr: bj, gnd: 80, gruppen: ZA(grob, bj).gruppen });
  const daem = (z, gid) => z.gruppen[gid].filter((b) => /^(B2|C3)\./.test(String(b.katalog)));
  const nie = ZA({});
  pruef('nie erneuert, ohne Angabe: WDVS und Dachdaemmung fehlen (0 J.)', daem(nie, 'B1').every((b) => b.fehlt === true) && daem(nie, 'B2').every((b) => b.fehlt === true));
  pruef('… Herkunft nennt es', nie.herkunft.B1.daemmung.vorhanden === 'nein' && /keine Dämmung angenommen/.test(nie.herkunft.B1.daemmung.grund), nie.herkunft.B1.daemmung.grund);
  const rNie = BA({}), rJa = BA({ daemmung: { aussenwand: true, dach: true } });
  const wdvs = rNie.gruppen[0].bauteile[1], dd = rNie.gruppen[1].bauteile[1];
  pruef('fehlende Daemmung rechnet mit 0 J. (Ansatz fehlt)', wdvs.rld === 0 && wdvs.ansatz === 'fehlt' && dd.rld === 0 && dd.ansatz === 'fehlt', wdvs.rld + '/' + dd.rld);
  pruef('angegebene alte Daemmung zaehlt mit 10-%-Restansatz (WDVS 4, Dach 4)', rJa.gruppen[0].bauteile[1].rld === 4 && rJa.gruppen[1].bauteile[1].rld === 4,
    rJa.gruppen[0].bauteile[1].rld + '/' + rJa.gruppen[1].bauteile[1].rld);
  pruef('Gegenprobe: angegeben -> Gruppen B1/B2 hoeher als ohne Angabe', rJa.gruppen[0].rld > rNie.gruppen[0].rld && rJa.gruppen[1].rld > rNie.gruppen[1].rld,
    rJa.gruppen.slice(0, 2).map((g) => g.rld).join('/') + ' > ' + rNie.gruppen.slice(0, 2).map((g) => g.rld).join('/'));
  pruef('ausdruecklich false = ohne Angabe (nie erneuert)', JSON.stringify(BA({ daemmung: { aussenwand: false, dach: false } }).gruppen) === JSON.stringify(rNie.gruppen));
  const er = ZA({ bauteile: { aussenwand: '5bis10', dach: '5bis10' } });
  pruef('Bauteil erneuert ohne Angabe: Daemmung vorhanden mit dem Alter der Erneuerung (Anlage 2: eine Massnahme)',
    daem(er, 'B1').every((b) => !b.fehlt && b.alter === 10) && daem(er, 'B2').every((b) => !b.fehlt && b.alter === 10) && er.herkunft.B2.daemmung.vorhanden === 'ja');
  const erNein = ZA({ bauteile: { dach: '5bis10' }, daemmung: { dach: false } });
  pruef('Dach neu gedeckt, daemmung.dach false: Daemmung fehlt, Deckung zaehlt', daem(erNein, 'B2').every((b) => b.fehlt === true)
    && erNein.gruppen.B2.some((b) => b.katalog === 'C1.1' && !b.fehlt && b.alter === 10));
  const teil = ZA({ bauteile: { aussenwand: { zeitraum: 'unter5', umfang: 'teilweise' } } });
  const tD = daem(teil, 'B1');
  pruef('teilweise erneuert: Daemmung im erneuerten Teil (15 %), im alten Teil fehlt sie (15 %)', tD.length === 2 && !tD[0].fehlt && tD[0].anteil === 15 && tD[1].fehlt === true && tD[1].anteil === 15
    && teil.herkunft.B1.daemmung.vorhanden === 'teilweise', JSON.stringify(tD));
  const teilJa = ZA({ bauteile: { aussenwand: { zeitraum: 'unter5', umfang: 'teilweise' } }, daemmung: { aussenwand: true } });
  pruef('… mit daemmung.aussenwand true zaehlt auch der alte Teil', daem(teilJa, 'B1').every((b) => !b.fehlt));
  const eig = ZA({ bauarten: { B1: [{ katalog: 'B1.3', anteil: 70 }, { katalog: 'B2.2', anteil: 30 }] } });
  pruef('eigene Bauarten: Regel greift nicht (Kerndaemmung wie angegeben, alt)', daem(eig, 'B1').every((b) => !b.fehlt) && !eig.herkunft.B1.daemmung);
  const eigF = ZA({ bauarten: { B1: [{ katalog: 'B1.3', anteil: 70 }, { katalog: 'B2.2', anteil: 30, fehlt: true }] } });
  pruef('eigene Bauarten reichen fehlt: true durch', daem(eigF, 'B1').every((b) => b.fehlt === true));
  pruef('nur Fassade und Dach kennen die Regel (Fenster ohne fehlt)', nie.gruppen.B3.every((b) => !b.fehlt));
  pruef('daemmung mit unbekanntem Bauteil -> Fehler', ZA({ daemmung: { fenster: true } }).fehler.length === 1);
  pruef('daemmung mit Text statt true/false -> Fehler', ZA({ daemmung: { dach: 'ja' } }).fehler.length === 1);
  pruef('daemmung kein Objekt -> Fehler', ZA({ daemmung: 'ja' }).fehler.length === 1);
  /* Monotonie mit Daemmung: juenger erneuert nie weniger, auch von „keine“ (Daemmung 0) zu „ueber20“ */
  const stufen = ['keine', 'ueber20', '15bis20', '10bis15', '5bis10', 'unter5'];
  let mono = true, wo = '';
  for (const dm of [undefined, { aussenwand: true, dach: true }, { aussenwand: false, dach: false }]) {
    ['aussenwand', 'dach'].forEach((bt) => {
      let vor = -1;
      stufen.forEach((st) => {
        const x = BA({ bauteile: { [bt]: st }, daemmung: dm }, 1960);
        if (x.rnd_gewichtet_genau < vor - 1e-9) { mono = false; wo = bt + ' ' + st + ' ' + JSON.stringify(dm); }
        vor = x.rnd_gewichtet_genau;
      });
    });
  }
  pruef('Monotonie: juenger erneuert nie weniger, mit und ohne Daemmungsangabe', mono, wo);
  const wirkung = rJa.restnutzungsdauer - rNie.restnutzungsdauer;
  info('Wirkung der Daemmungsregel allein, EFH Bj 1970 nie erneuert: Technik ' + rJa.restnutzungsdauer + ' (Daemmung alt vorhanden) -> ' + rNie.restnutzungsdauer + ' (fehlt), ' + wirkung + ' J.; ungerundet '
    + rJa.rnd_gewichtet_genau + ' -> ' + rNie.rnd_gewichtet_genau + ' (Gruppen B1/B2 je 1 J. weniger x 20 %)');
}

console.log('\nI · Abbildung des Objekts (mapDealPilotObject, v7510)');
{
  const leer = K.mapDealPilotObject({ baujahr: 1970, objart: 'EFH' }, { stichtag: '2026-12-12' });
  pruef('ohne mod_*-Angaben: keine Bauteildaten, kein technikVerfahren', !('bauteilanalyseGrob' in leer) && !('technikVerfahren' in leer));
  const nurGr = K.mapDealPilotObject({ baujahr: 1970, objart: 'EFH', mod_grundriss: '< 5 Jahre' }, { stichtag: '2026-12-12' });
  pruef('nur Grundriss (keine Gruppe): keine Bauteildaten', !('bauteilanalyseGrob' in nurGr));
  const m = K.mapDealPilotObject({ baujahr: 1970, objart: 'EFH', mod_dach: '10 - 20 Jahre', mod_fenster: '< 5 Jahre', mod_heizung: '5 - 10 Jahre',
    mod_aussenwand: 'Keine/Nie', mod_baeder: '> 20 Jahre', mod_innenausbau: 'Kernsanierung', eq_walls: 'AUSSENWAENDE_GEDAEMMT' }, { stichtag: '2026-12-12' });
  const bt = m.bauteilanalyseGrob && m.bauteilanalyseGrob.bauteile;
  pruef('Stufen -> Zeitraeume (oberes Bandende; leer = keine)', bt && bt.dach === '15bis20' && bt.fenster === 'unter5' && bt.heizung === '5bis10' && bt.aussenwand === 'keine'
    && bt.baeder === 'ueber20' && bt.innenausbau === 'kern' && bt.leitungen === 'keine', JSON.stringify(bt));
  pruef('eq_walls Gedaemmt -> daemmung.aussenwand true, technikVerfahren bauteilanalyse', m.bauteilanalyseGrob.daemmung && m.bauteilanalyseGrob.daemmung.aussenwand === true
    && m.technikVerfahren === 'bauteilanalyse');
  const mn = K.mapDealPilotObject({ baujahr: 1970, objart: 'EFH', mod_aussenwand: '< 5 Jahre', eq_walls: 'AUSSENWAENDE_NICHT_GEDAEMMT' }, { stichtag: '2026-12-12' });
  pruef('eq_walls Nicht gedaemmt -> daemmung.aussenwand false', mn.bauteilanalyseGrob.daemmung.aussenwand === false);
  const r = K.calcAll(m);
  pruef('calcAll(mapDealPilotObject(…)) rechnet die Bauteilanalyse', r.technik_verfahren === 'bauteilanalyse' && r.methods.bauteilanalyse.valid === true
    && r.methods.bauteilanalyse.grob.herkunft.B1.daemmung.vorhanden === 'ja', r.final_rnd);
  pruef('acht Mal Keine/Nie ist eine Zeitangabe (Bauteilanalyse, alles Baujahr)', K.mapDealPilotObject({ baujahr: 1970, objart: 'EFH',
    mod_dach: 'Keine/Nie', mod_fenster: 'Keine/Nie', mod_leitungen: 'Keine/Nie', mod_heizung: 'Keine/Nie', mod_aussenwand: 'Keine/Nie',
    mod_baeder: 'Keine/Nie', mod_innenausbau: 'Keine/Nie', mod_grundriss: 'Keine/Nie', mod_punkte: '0' }).technikVerfahren === 'bauteilanalyse');
}

console.log('\nG · Vergleich (nur INFO): Gutachten, Kern heute (Mittelwert-Regel v7490), Bauteilanalyse');
{
  const zeilen = [];
  const zeile = (fall, ga, heute, ba, annahme) => zeilen.push([fall, ga, heute, ba, annahme]);
  const A9 = ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand', 'baeder', 'decken', 'technik', 'grundriss'];
  const gew = (v, o) => Object.assign(Object.fromEntries(A9.map((k) => [k, v])), o || {});
  const V = (x) => K.calcAll(Object.assign({ gewerkeWeights: K.GEWERKE_VORLAGE }, x));
  {
    const heute = V(Object.assign({}, L_EIN, { gewerkeBewertung: gew('veraltet') }));
    const ba = K.calcAll(mit(L_EIN, LOEHNE));
    const gr = K.calcAll(Object.assign({}, L_EIN, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grobL }));
    zeile('Loehne ETW (26HOE05072)', '23 (Technik 14, Anl. 2 32)', heute.final_rnd + ' (Technik ' + heute.recommended_rnd + ')',
      ba.final_rnd + ' (Technik ' + ba.methods.bauteilanalyse.restnutzungsdauer + '); grob ' + gr.final_rnd + ' (' + gr.methods.bauteilanalyse.restnutzungsdauer + ')',
      'Bauteile wie GA; grob alles ueber 20 J.');
  }
  {
    const heute = V(Object.assign({}, M_EIN, { gewerkeBewertung: gew('veraltet', { dach: 'standard', leitungen: 'standard', decken: 'standard' }) }));
    const ba = K.calcAll(mit(M_EIN, MINDEN));
    const gr = K.calcAll(Object.assign({}, M_EIN, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grobM }));
    zeile('Minden MFH (26HOE03330)', '29 (Technik 22, Anl. 2 36)', heute.final_rnd + ' (Technik ' + heute.recommended_rnd + ')',
      ba.final_rnd + ' (Technik ' + ba.methods.bauteilanalyse.restnutzungsdauer + '); grob ' + gr.final_rnd + ' (' + gr.methods.bauteilanalyse.restnutzungsdauer + ')',
      'Bauteile wie GA; grob Baender nach GA');
  }
  {
    const e = { baujahr: 1994, stichtag: '2024-05-06', gnd: 70, modPoints: 0 };
    const heute = V(Object.assign({}, e, { gewerkeBewertung: gew('veraltet', { technik: 'erneuert' }) }));
    const ba = K.calcAll(Object.assign({}, e, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: { bauteile: {} } }));
    zeile('Am Markt 18 ETW (25DG02661)', '26 (Technik fuehrt)', heute.final_rnd + ' (Technik ' + heute.recommended_rnd + ')',
      ba.final_rnd + ' (Technik ' + ba.methods.bauteilanalyse.restnutzungsdauer + ')', 'grob: alle Gruppen nie erneuert, Technik 5-10 J. ohne Gruppe');
  }
  {
    const e = { baujahr: 1998, stichtag: '2024-07-31', gnd: 70, modPoints: 0 };
    const heute = V(Object.assign({}, e, { gewerkeBewertung: gew('veraltet') }));
    const ba = K.calcAll(Object.assign({}, e, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: { bauteile: { heizung: '10bis15' } } }));
    zeile('Am Markt 9 ETW (25DG06644)', '22 (Technik fuehrt; reell 26)', heute.final_rnd + ' (Technik ' + heute.recommended_rnd + ')',
      ba.final_rnd + ' (Technik ' + ba.methods.bauteilanalyse.restnutzungsdauer + ')', 'grob: Heizung 10-15 J., sonst nie');
  }
  /* Homepage-Faelle: nur Baujahr und Objektart bekannt; Stichtag 12.12.2026, keine Massnahmen. */
  let S = null;
  try {
    process.env.HOMEPAGE_EVALION_KEY_ID = process.env.HOMEPAGE_EVALION_KEY_ID || 'pruefer-key';
    process.env.HOMEPAGE_EVALION_SECRET = process.env.HOMEPAGE_EVALION_SECRET || 'p'.repeat(40);
    S = createRequire(import.meta.url)('../backend/src/services/homepageRnd.js');
  } catch (e) { info('Homepage-Dienst nicht ladbar (' + e.message + '), Homepage-Faelle uebersprungen'); }
  if (S) {
    const faelle = [
      ['EFH 1968', { baujahr: 1968, objektart: 'efh' }, '22-26', {}],
      ['EFH 1975', { baujahr: 1975, objektart: 'efh' }, '18-22', {}],
      ['MFH 1973', { baujahr: 1973, objektart: 'mfh' }, '16-20', {}],
      ['ETW kernsaniert 2012 (Bj 1960 angenommen)', { baujahr: 1960, objektart: 'etw', kernsanierung: { ja: true, jahr: 2012 } }, '42-46',
        { bauteile: Object.fromEntries(['aussenwand', 'dach', 'fenster', 'innenausbau', 'baeder', 'heizung', 'leitungen'].map((k) => [k, 'kern'])), kernJahr: 2012 }]
    ];
    faelle.forEach(([name, d, ev, grob]) => {
      const res = S.rechnen(Object.assign({ stichtag: '2026-12-12' }, d));
      if (res.status !== 200) { info(name + ': Homepage-Dienst ' + res.status); return; }
      const b = res.body;
      const ba = K.calcAll(Object.assign({}, b.eingabe_verwendet, { technikVerfahren: 'bauteilanalyse', bauteilanalyseGrob: grob }));
      zeile('Homepage ' + name, 'Evalion ' + ev, b.ergebnis.final_rnd + ' (' + b.ergebnis.verfahren + ', Spanne ' + b.spanne.von + '-' + b.spanne.bis + ')',
        ba.final_rnd + ' (Technik ' + (ba.methods.bauteilanalyse.restnutzungsdauer) + ', Anl. 2 ' + ba.methods.punktraster.restnutzungsdauer + ', ' + ba.verfahren + ')',
        grob.kernJahr ? 'alle Gruppen kern 2012, Tragwerk Bj 1960' : 'keine Massnahmen, Vorgabe-Bauarten, GND ' + b.eingabe_verwendet.gnd);
    });
  }
  console.log('');
  console.log('  ' + ['Fall', 'Gutachten', 'Kern heute', 'Bauteilanalyse', 'Annahme'].join(' | '));
  zeilen.forEach((z) => console.log('  ' + z.join(' | ')));
}

console.log('\n' + (rot ? 'ROT: ' + rot + ' von ' + (rot + gruen) : 'GRUEN: ' + gruen + ' von ' + gruen) + ' Punkte');
process.exit(rot ? 1 : 0);
