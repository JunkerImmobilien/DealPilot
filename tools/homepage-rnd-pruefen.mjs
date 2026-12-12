// tools/homepage-rnd-pruefen.mjs · hp-rnd-1 (v7490, 11.12.2026), v7510 (12.12.2026): Bauteilanalyse Standard, Daemmung (A2)
// Prueft POST /api/v1/rechenkerne/rnd/homepage (services/homepageRnd.js) ohne Netz und ohne DB:
//   A Rechnung: Mittelwert-Regel, Spanne, AfA-Saetze, Punkte aus Zeitraum und Umfang, Kernsanierung, „unbekannt“
//   B Eingabepruefung: unbekannte Objektart, Bauteil, Zeitraum, Stufe, Baujahr nach Stichtag -> 400, nie eine Zahl
//   C Schutz: Unterschrift, Zeitfenster, Adresse, Schluessel fehlt -> 401/503, Tagesgrenze -> 429
//   D Gegenproben: dieselbe Eingabe mit leitwertRegel 'niedriger' im Kern ergibt das Niedrigere
// RC 0 = sauber.
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);

process.env.HOMEPAGE_EVALION_KEY_ID = 'pruefer-key';
process.env.HOMEPAGE_EVALION_SECRET = 'p'.repeat(40);
process.env.HOMEPAGE_EVALION_IPS = '2.28.64.219,2a01:4f8:1c0c:6314::1';
process.env.HOMEPAGE_RND_JE_TAG = '1000';

const S = require('../backend/src/services/homepageRnd.js');
const kerne = require('../backend/src/services/rechenkerne.js');
const ev = require('../backend/src/services/evalionClient.js');

let rot = 0, gruen = 0;
const pruef = (name, ok, ist) => { if (ok) gruen++; else rot++; console.log((ok ? '  ok    ' : '  ROT   ') + name + (ist !== undefined ? '  [' + ist + ']' : '')); };
const G9 = ['dach', 'fenster', 'leitungen', 'heizung', 'aussenwand', 'baeder', 'decken', 'grundriss', 'technik'];
const alle = (v) => Object.fromEntries(G9.map((g) => [g, v]));

/* v7510 · Seit Kern 3.4.0 rechnet die Technik standardmaessig die Bauteilanalyse aus den Zeitraeumen (Marcel
   12.12.2026: „ich finde schon, dass wir unseren Kern auf diese Methode umstellen sollten“). Der Loehne-Fall bekommt
   deshalb seine Zeitraeume (alle Gewerke ca. 1996 = ueber 20 J., Gutachten S. 36/37) statt nur der Gewerke-Stufen. */
const BT7 = ['aussenwand', 'dach', 'fenster', 'innenausbau', 'baeder', 'heizung', 'leitungen'];
const baender = (z) => Object.fromEntries(BT7.map((k) => [k, { zeitraum: z }]));
console.log('\nA · Rechnung');
{
  const r = S.rechnen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', bauteile: baender('ueber20') });
  const b = r.body, e = b.ergebnis;
  pruef('Loehne-Fall rechnet (200)', r.status === 200, r.status);
  pruef('kuerzende Technik -> Mittelwert (Marcel 11.12.)', e.verfahren === 'mittelwert', e.verfahren);
  pruef('Leitwert = Mittel aus Technik und Anlage 2', Math.abs(e.final_rnd - (e.verfahren_einzeln.technisch + e.verfahren_einzeln.anlage2) / 2) < 0.02, e.final_rnd);
  pruef('Leitwert hoechstens 3 J. neben dem Gutachten (23)', Math.abs(e.final_rnd - 23) <= 3, e.final_rnd);
  pruef('Spanne umfasst ihren Leitwert', b.spanne.von <= Math.round(e.final_rnd) && Math.round(e.final_rnd) <= b.spanne.bis, b.spanne.von + '-' + b.spanne.bis);
  pruef('afa_von_pct = 100/bis, afa_bis_pct = 100/von', Math.abs(b.spanne.afa_von_pct - 100 / b.spanne.bis) < 0.01 && Math.abs(b.spanne.afa_bis_pct - 100 / b.spanne.von) < 0.01);
  pruef('Kern-Version und Regel stehen in der Antwort', b.kern.version && b.kern.leitwert_regel === 'mittel', b.kern.version + '/' + b.kern.leitwert_regel);
  pruef('v7510: Kern 3.4.0, Technik = Bauteilanalyse (Standard)', b.kern.version === '3.4.0' && e.verfahren_einzeln.technik_verfahren === 'bauteilanalyse'
    && e.bauteilanalyse && e.bauteilanalyse.valid === true && e.bauteilanalyse.restnutzungsdauer === e.verfahren_einzeln.technisch,
    b.kern.version + ' ' + e.verfahren_einzeln.technik_verfahren + ' ' + e.verfahren_einzeln.technisch);
  pruef('Loehne grob: Bauteilanalyse hoechstens 4 J. neben dem Gutachten (14)', Math.abs(e.verfahren_einzeln.technisch - 14) <= 4, e.verfahren_einzeln.technisch);
  const gw = S.rechnen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', gewerke: alle('veraltet'), technik_verfahren: 'gewerke' }).body.ergebnis;
  pruef('technik_verfahren gewerke: alte Rechnung, Mittelwert hoechstens 3 J. neben dem Gutachten (23)',
    gw.verfahren_einzeln.technik_verfahren === 'gewerke' && gw.verfahren === 'mittelwert' && Math.abs(gw.final_rnd - 23) <= 3, gw.final_rnd);

  const ohne = S.rechnen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw' }).body;
  pruef('ohne Gewerke wird der Zustand abgeleitet', ohne.zustand_herkunft === 'abgeleitet', ohne.zustand_herkunft);
  pruef('abgeleitete Stufen nur aus den vier v2943-Stufen, nie gehoben',
    Object.values(ohne.eingabe_verwendet.gewerkeBewertung).every((v) => ['veraltet', 'standard', 'erneuert'].includes(v)));

  const p1 = S.rechnen({ baujahr: 1980, stichtag: '2026-10-15', objektart: 'mfh', bauteile: { dach: { zeitraum: 'unter5', umfang: 'ganz' } } }).body.modernisierungspunkte;
  const p2 = S.rechnen({ baujahr: 1980, stichtag: '2026-10-15', objektart: 'mfh', bauteile: { dach: { zeitraum: 'unter5', umfang: 'teilweise' } }, technik_verfahren: 'gewerke' }).body.modernisierungspunkte; /* v7550: Umfang in den Punkten nur noch mit Gewerke-Stufen (Marcel 12.12.2026), Teil F */
  pruef('Dach ganz unter 5 J. = 4 Punkte', p1.gesamt === 4, p1.gesamt);
  pruef('Umfang teilweise halbiert (2)', p2.gesamt === 2 && p2.je_bauteil.dach.punkte === 2, p2.gesamt);
  const pu = S.rechnen({ baujahr: 1980, stichtag: '2026-10-15', objektart: 'mfh', bauteile: { dach: { zeitraum: 'unbekannt' }, aussenwand: { zeitraum: 'unbekannt' } } }).body.modernisierungspunkte;
  const pa = S.rechnen({ baujahr: 1980, stichtag: '2026-10-15', objektart: 'mfh', bauteile: { dach: { zeitraum: 'ueber20' }, aussenwand: { zeitraum: 'ueber20' } } }).body.modernisierungspunkte;
  pruef('„unbekannt“ rechnet wie ueber 20 J., bleibt aber sichtbar', pu.roh === pa.roh && pu.je_bauteil.dach.zeitraum === 'unbekannt', pu.roh + '/' + pa.roh);
  const k = S.rechnen({ baujahr: 1960, stichtag: '2026-12-11', objektart: 'etw', kernsanierung: { ja: true, jahr: 2012 } }).body;
  pruef('Kernsanierung = alle Bauteile kern, 20 Punkte', k.modernisierungspunkte.gesamt === 20 && k.kernsanierung.jahr === 2012, k.modernisierungspunkte.gesamt);
  pruef('Kernsanierung rechnet mit Deckel 0,90 (kernsaniert)', k.eingabe_verwendet.kernsaniert === true);

  const a = S.rechnen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', gewerke: alle('veraltet'),
    afa: { gebaeudeanteil: 200000, grenzsteuersatz: 0.42, gutachterkosten: 1500 } }).body.afa_vergleich;
  pruef('AfA-Vergleich je Kante, Abzinsung Vorgabe 3 %', a && a.ok && a.annahmen.abzinsung === 0.03 && a.bei_bis.input.rnd > 0, a && a.annahmen.abzinsung);
  const a0 = S.rechnen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', gewerke: alle('veraltet'),
    afa: { gebaeudeanteil: 200000, abzinsung: 0 } }).body.afa_vergleich;
  pruef('ausdrueckliche Abzinsung 0 wird genommen, nicht 3 %', a0.annahmen.abzinsung === 0, a0.annahmen.abzinsung);
  const vor1925 = S.rechnen({ baujahr: 1910, stichtag: '2026-10-15', objektart: 'mfh', afa: { gebaeudeanteil: 100000 } }).body;
  pruef('vor 1925: Vergleich gegen 2,5 %', vor1925.afa_vergleich.annahmen.standardAfaSatz === 0.025 && vor1925.spanne.vergleichssatz_pct === 2.5);
}

console.log('\nA2 · Daemmung (v7510, Marcel 12.12.2026: „Ansonsten gehen wir davon aus, dass keine Dämmung vorhanden ist“)');
{
  const R = (x) => S.rechnen(Object.assign({ baujahr: 1970, stichtag: '2026-12-12', objektart: 'efh' }, x)).body.ergebnis;
  const nie = R({}), ja = R({ daemmung: { aussenwand: true, dach: true } }), nein = R({ daemmung: { aussenwand: false, dach: false } });
  const b12 = (r) => r.bauteilanalyse.gruppen.slice(0, 2).map((x) => x.rld).join('/');
  pruef('nie erneuert, ohne Angabe: keine Daemmung (Herkunft sagt es)', nie.bauteilanalyse.herkunft.B1.daemmung.vorhanden === 'nein'
    && nie.bauteilanalyse.herkunft.B2.daemmung.vorhanden === 'nein', nie.bauteilanalyse.herkunft.B1.daemmung.grund);
  pruef('ohne Angabe = ausdruecklich keine Daemmung (gleiche Gruppen)', b12(nie) === b12(nein), b12(nie) + ' / ' + b12(nein));
  pruef('Daemmung angegeben zaehlt (alt, 10-%-Restansatz) -> Gruppen B1/B2 hoeher', ja.bauteilanalyse.gruppen[0].rld > nie.bauteilanalyse.gruppen[0].rld
    && ja.bauteilanalyse.gruppen[1].rld > nie.bauteilanalyse.gruppen[1].rld, b12(ja) + ' > ' + b12(nie));
  const wd = R({ bauteile: { aussenwand: { zeitraum: '5bis10' } } }), wdNein = R({ bauteile: { aussenwand: { zeitraum: '5bis10' } }, daemmung: { aussenwand: false } });
  pruef('Aussenwand erneuert (outsideInsulation): Daemmung vorhanden ohne Angabe', wd.bauteilanalyse.herkunft.B1.daemmung.vorhanden === 'ja', wd.bauteilanalyse.herkunft.B1.daemmung.grund);
  pruef('Gegenprobe: erneuert, aber daemmung.aussenwand false -> 0 J. fuer die Daemmung, Gruppe niedriger',
    wdNein.bauteilanalyse.gruppen[0].rld < wd.bauteilanalyse.gruppen[0].rld, wdNein.bauteilanalyse.gruppen[0].rld + ' < ' + wd.bauteilanalyse.gruppen[0].rld);
  for (const [t, x, feld] of [['daemmung kein Objekt', { daemmung: 'ja' }, 'daemmung'], ['daemmung.keller unbekannt', { daemmung: { keller: true } }, 'daemmung.keller'],
    ['daemmung.dach kein Wahrheitswert', { daemmung: { dach: 'ja' } }, 'daemmung.dach'], ['technik_verfahren unbekannt', { technik_verfahren: 'evalion' }, 'technik_verfahren']]) {
    const r = S.rechnen(Object.assign({ baujahr: 1970, objektart: 'efh' }, x));
    pruef(t + ' -> 400 mit Feld ' + feld, r.status === 400 && (r.body.errors || []).some((y) => y.feld === feld), r.status);
  }
}

console.log('\nB · Eingabepruefung (keine Zahl bei Fehlern)');
for (const [t, d, feld] of [
  ['Objektart unbekannt', { baujahr: 1990, objektart: 'villa' }, 'objektart'],
  ['Objektart fehlt', { baujahr: 1990 }, 'objektart'],
  ['Baujahr fehlt', { objektart: 'etw' }, 'baujahr'],
  ['Baujahr nach Stichtag', { baujahr: 2030, stichtag: '2026-01-01', objektart: 'etw' }, 'baujahr'],
  ['Bauteil unbekannt', { baujahr: 1990, objektart: 'etw', bauteile: { keller: { zeitraum: 'unter5' } } }, 'bauteile.keller'],
  ['Zeitraum unbekannt', { baujahr: 1990, objektart: 'etw', bauteile: { dach: { zeitraum: '10bis20' } } }, 'bauteile.dach.zeitraum'],
  ['Umfang unbekannt', { baujahr: 1990, objektart: 'etw', bauteile: { dach: { zeitraum: 'unter5', umfang: 'halb' } } }, 'bauteile.dach.umfang'],
  ['Gewerke-Stufe unbekannt', { baujahr: 1990, objektart: 'etw', gewerke: { dach: 'top' } }, 'gewerke.dach'],
  ['GND ausserhalb der Spanne', { baujahr: 1990, objektart: 'etw', gnd: 200 }, 'gnd'],
  ['Kernsanierung vor Baujahr', { baujahr: 1990, objektart: 'etw', kernsanierung: { ja: true, jahr: 1980 } }, 'kernsanierung.jahr'],
]) {
  const r = S.rechnen(d);
  pruef(t + ' -> 400 mit Feld ' + feld, r.status === 400 && !r.body.ergebnis && (r.body.errors || []).some((x) => x.feld === feld), r.status);
}

console.log('\nC · Schutz');
const PFAD = S.PFAD;
const signiert = (body, o = {}) => {
  const roh = Buffer.from(JSON.stringify(body));
  const ts = String(o.ts != null ? o.ts : Math.floor(Date.now() / 1000));
  const sha = ev.sha256Hex(roh);
  const sig = ev.signieren(o.secret || process.env.HOMEPAGE_EVALION_SECRET, ev.kanonisch('POST', o.pfad || PFAD, ts, sha));
  return { body: roh, ip: o.ip || '2.28.64.219', headers: { 'x-evalion-key-id': o.key || 'pruefer-key', 'x-evalion-timestamp': ts,
    'x-evalion-content-sha256': sha, 'x-evalion-signature': sig } };
};
const fall = { baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw' };
pruef('richtig unterschrieben -> 200', (await S.bearbeiten(signiert(fall))).status === 200);
pruef('IPv6 der Liste -> 200', (await S.bearbeiten(signiert(fall, { ip: '2a01:4f8:1c0c:6314::1' }))).status === 200);
pruef('fremde Adresse -> 401', (await S.bearbeiten(signiert(fall, { ip: '1.2.3.4' }))).status === 401);
pruef('falsches Geheimnis -> 401', (await S.bearbeiten(signiert(fall, { secret: 'x'.repeat(40) }))).status === 401);
pruef('falscher Schluessel -> 401', (await S.bearbeiten(signiert(fall, { key: 'anders' }))).status === 401);
pruef('Zeitstempel 10 Min. alt -> 401', (await S.bearbeiten(signiert(fall, { ts: Math.floor(Date.now() / 1000) - 600 }))).status === 401);
pruef('Unterschrift fuer den Evalion-Pfad gilt hier nicht -> 401',
  (await S.bearbeiten(signiert(fall, { pfad: '/api/v1/remaining-useful-life/initial-assessment-requests' }))).status === 401);
{ const q = signiert(fall); q.body = Buffer.from(JSON.stringify(Object.assign({}, fall, { baujahr: 1900 })));
  pruef('Rumpf nach dem Unterschreiben veraendert -> 401', (await S.bearbeiten(q)).status === 401); }
{ const alt = process.env.HOMEPAGE_EVALION_SECRET; delete process.env.HOMEPAGE_EVALION_SECRET;
  pruef('ohne eingerichteten Schluessel -> 503', (await S.bearbeiten(signiert(fall, { secret: alt }))).status === 503);
  process.env.HOMEPAGE_EVALION_SECRET = alt; }
{ process.env.HOMEPAGE_RND_JE_TAG = String(S._zaehler().n + 1);
  const a = await S.bearbeiten(signiert(fall)); const b = await S.bearbeiten(signiert(fall));
  pruef('Tagesgrenze: der Aufruf ueber der Grenze -> 429', a.status === 200 && b.status === 429, a.status + '/' + b.status);
  process.env.HOMEPAGE_RND_JE_TAG = '1000'; }

console.log('\nD · Gegenproben');
{
  const K = kerne.rndKern();
  /* v7510 · diese drei Gegenproben pruefen die Leitwert-Regel an den Gewerke-Stufen, deshalb ausdruecklich 'gewerke' */
  const ein = S.uebersetzen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', gewerke: alle('veraltet'), technik_verfahren: 'gewerke' }).eingabe;
  const m = K.calcAll(ein), n = K.calcAll(Object.assign({}, ein, { leitwertRegel: 'niedriger' }));
  pruef('alte Regel liefert das Niedrigere (technisch)', n.verfahren === 'technisch' && n.final_rnd < m.final_rnd, n.final_rnd + ' < ' + m.final_rnd);
  const ohneT = K.calcAll(Object.assign({}, ein, { gewerkeBewertung: {} }));
  pruef('ohne Gewerke aendert die neue Regel nichts (Modell)', ohneT.verfahren === 'punktraster' && ohneT.leitwert_regel === null, ohneT.verfahren);
  const gut = K.calcAll(Object.assign({}, ein, { gewerkeBewertung: alle('gehoben') }));
  pruef('Technik ueber dem Modell kuerzt nicht, keine Mittelung nach oben', gut.verfahren === 'punktraster', gut.verfahren + ' ' + gut.final_rnd);
  /* v7510 · dieselben Gegenproben mit der Bauteilanalyse */
  const bz = S.uebersetzen({ baujahr: 1978, stichtag: '2026-10-15', objektart: 'etw', bauteile: baender('ueber20') }).eingabe;
  const bm = K.calcAll(bz), bn = K.calcAll(Object.assign({}, bz, { leitwertRegel: 'niedriger' }));
  pruef('Bauteilanalyse: alte Regel liefert das Niedrigere', bn.verfahren === 'technisch' && bn.final_rnd < bm.final_rnd && bm.verfahren === 'mittelwert', bn.final_rnd + ' < ' + bm.final_rnd);
  /* Ueber dem Modell liegt die Bauteilanalyse nur bei sehr altem Bestand mit wenig Punkten (Referenz-Lebensdauern
     um 40 J. deckeln sie): Bj 1900, alles unter 5 J. erneuert, aber 0 Punkte im Kern -> Modell fuehrt. */
  const neuE = S.uebersetzen({ baujahr: 1900, stichtag: '2026-10-15', objektart: 'etw', bauteile: baender('unter5') }).eingabe;
  const neu = K.calcAll(Object.assign({}, neuE, { modPoints: 0, kernsaniert: false }));
  pruef('Bauteilanalyse ueber dem Modell kuerzt nicht, keine Mittelung nach oben', neu.verfahren === 'punktraster' && neu.methods.bauteilanalyse.restnutzungsdauer > neu.methods.punktraster.restnutzungsdauer,
    neu.methods.bauteilanalyse.restnutzungsdauer + ' > ' + neu.methods.punktraster.restnutzungsdauer);
}

/* v7520 · Kernsanierung beim Mittelwert (Marcel 12.12.2026 „kannst du übernehmen“): die Regel „Anlage 2 fuehrt,
   wenn hoeher“ (rnd-spanne.js leitwertAn) gilt nicht mehr fuer den Mittelwert der Bauteilmethode. Fall wie
   Testanfrage 26R0050 (ETW 1962, kernsaniert 2012, Partner-Ersteinschaetzung 42–46). */
console.log('\nE · Kernsanierung beim Mittelwert (v7520)');
{
  const BT8 = BT7.concat(['grundriss']);
  const ein = { baujahr: 1962, stichtag: '2026-12-11', objektart: 'etw', kernsanierung: { ja: true, jahr: 2012 },
    bauteile: Object.fromEntries(BT8.map((k) => [k, { zeitraum: 'kern', umfang: 'ganz' }])) };
  const r = S.rechnen(ein), e = r.body && r.body.ergebnis;
  pruef('Kernsanierung rechnet (200)', r.status === 200, r.status);
  pruef('Mittelwert bleibt Leitwert, Anlage 2 hebt nicht an', e && e.verfahren === 'mittelwert', e && e.verfahren);
  pruef('Leitwert in der Partner-Spanne 42–46', e && e.final_rnd >= 42 && e.final_rnd <= 46, e && e.final_rnd);
  const g = S.rechnen(Object.assign({}, ein, { technik_verfahren: 'gewerke' })), ge = g.body && g.body.ergebnis;
  pruef('Gegenprobe: ohne Mittelwert fuehrt bei Kernsanierung weiter Anlage 2', ge && ge.verfahren === 'punktraster' && ge.final_rnd > 50, ge && (ge.verfahren + ' ' + ge.final_rnd));
}

/* v7550 · Umfang zaehlt mit der Bauteilanalyse nur einmal, bei den Bauteilen (Marcel 12.12.2026 „ja machen wir so“).
   Fall wie Testanfrage 26R0052 (EFH 1968, alles „teilweise“, Partner 22–26). */
console.log('\nF · Umfang nur bei den Bauteilen (v7550)');
{
  const z = { dach: '10bis15', aussenwand: 'keine', fenster: '5bis10', heizung: '5bis10', innenausbau: 'ueber20', baeder: '15bis20', leitungen: 'ueber20', grundriss: 'keine' };
  const bt = (u) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, { zeitraum: v, umfang: u }]));
  const ein = (u, extra) => Object.assign({ baujahr: 1968, stichtag: '2026-12-11', objektart: 'efh', bauteile: bt(u) }, extra || {});
  const T = S.uebersetzen(ein('teilweise')), G = S.uebersetzen(ein('ganz'));
  pruef('Punkte bei „teilweise“ = Punkte bei „ganz“ (Umfang nicht in Anlage 2)', T.punkte.gesamt === G.punkte.gesamt, T.punkte.gesamt + ' = ' + G.punkte.gesamt);
  const rt = S.rechnen(ein('teilweise')).body, rg = S.rechnen(ein('ganz')).body;
  pruef('Bauteile ziehen den Umfang weiter ab (Technik teilweise < ganz)', rt.ergebnis.verfahren_einzeln.technisch < rg.ergebnis.verfahren_einzeln.technisch, rt.ergebnis.verfahren_einzeln.technisch + ' < ' + rg.ergebnis.verfahren_einzeln.technisch);
  pruef('Leitwert in der Partner-Spanne 22–26', rt.ergebnis.final_rnd >= 22 && rt.ergebnis.final_rnd <= 26, rt.ergebnis.final_rnd);
  const tw = S.uebersetzen(ein('teilweise', { technik_verfahren: 'gewerke' })), gw = S.uebersetzen(ein('ganz', { technik_verfahren: 'gewerke' }));
  pruef('Gegenprobe: mit Gewerke-Stufen zaehlt der Umfang in den Punkten wie bisher', tw.punkte.gesamt < gw.punkte.gesamt, tw.punkte.gesamt + ' < ' + gw.punkte.gesamt);
  const gr = S.uebersetzen(Object.assign(ein('ganz'), { bauteile: Object.assign(bt('ganz'), { grundriss: { zeitraum: '5bis10', umfang: 'teilweise' } }) }));
  const gg = S.uebersetzen(Object.assign(ein('ganz'), { bauteile: Object.assign(bt('ganz'), { grundriss: { zeitraum: '5bis10', umfang: 'ganz' } }) }));
  pruef('Grundriss behaelt seinen Umfang in den Punkten', gr.punkte.gesamt < gg.punkte.gesamt, gr.punkte.gesamt + ' < ' + gg.punkte.gesamt);
}

console.log('\n' + (rot ? 'ROT: ' + rot + ' von ' + (rot + gruen) : 'RC=0 · ' + gruen + ' Punkte gruen'));
process.exit(rot ? 1 : 0);
