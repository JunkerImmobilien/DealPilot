#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
   DealPilot · tools/beleihungswert-pruefen.mjs · v2630, v6850, v7070, v7100

   v7100 · Block 17 auf die neuen Sollwerte (Aussenanlagen x 0,9, Erbbaurecht nach der Auslegung der Aufsicht zu
   § 21 BelWertV), Block 18 Habighorst je Variante des Erbbauzinses mit Gegenproben am Quelltext, Block 19
   Baunebenkosten 20 %, Anlage 2, § 13 Abs. 1 abgezinst, § 4 Abs. 2 Satz 2, Instandhaltung Gewerbe.

   v6850 · Teil 1b: vollstaendiges Rechenbeispiel nach dem Wortlaut der BelWertV (MFH, 6 WE), Sollwerte
   von Hand mit Paragraf, Rechenweg je Verfahren, Kundentext ohne – und ;, Gegenproben G1 bis G7
   (Zins nur nach oben, BWK auf 15 %, Marktwertdeckel, Instandhaltung ohne Baunebenkosten, Aussenanlagen 5 %).

   Prueft den indikativen Beleihungswert-Check (marktbericht/backend/src/lib/
   beleihungswert.js) an der ECHTEN Datei:

     Teil 1  Regelfaelle der BelWertV mit HANDGERECHNETEN Sollwerten
             (Overrent, Underrent, BWK-Mindestquote, Mindestzins, Sachwert
             > 20 % darunter, Gewerbeanteil, Leerstand, Mindestzins-Herkunft,
             Auslauf/Kleindarlehen, Marktwertdeckel, § 4 Abs. 2, Vervielfaeltiger).
     Teil 2  Kette: die eingefrorenen Demo-Objekte aus tools/wertermittlung-
             faelle.json laufen durch den ECHTEN CrossCheckService.compute
             (offline, feste Uhr, pg gestellt), dann durch eingabenAusBericht()
             und beleihungswert() - kommt der Rechenweg des Berichts an?

   Parameter wie in frontend/js/config.js (BaFin 5,5 / 6,5 %).
   Aufruf: node tools/beleihungswert-pruefen.mjs [--alle]   RC=0 sauber, 1 rot, 2 kaputt
   ══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as nodeModule from 'node:module';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(WURZEL, 'marktbericht/backend/src');
const ALLE = process.argv.includes('--alle');
/* --src=<dir>: CrossCheckService aus einem anderen Stand (z. B. git archive HEAD),
   wenn im Arbeitsverzeichnis gerade jemand anderes am Kern baut. Der Check
   selbst kommt immer aus dem Repo. */
const SRC_CC = ((process.argv.find((a) => a.startsWith('--src=')) || '').slice(6)) || SRC;

const FEST = Date.parse('2026-10-21T12:00:00Z');
const _Date = Date;
class FesteUhr extends _Date { constructor(...a) { if (a.length) super(...a); else super(FEST); } static now() { return FEST; } }
globalThis.Date = FesteUhr;
if (typeof nodeModule.registerHooks === 'function') {
  nodeModule.registerHooks({ resolve(spec, ctx, next) {
    if (spec === 'pg') return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(
      'class Pool { constructor() {} query() { return Promise.reject(new Error("offline")); } on() {} end() {} }\nexport default { Pool };') };
    return next(spec, ctx);
  } });
}

let K, CCS;
try {
  K = await import(pathToFileURL(path.join(SRC, 'lib/beleihungswert.js')).href);
} catch (e) { console.log('PRUEFER KAPUTT: ' + e.message); process.exit(2); }
try { CCS = (await import(pathToFileURL(path.join(SRC_CC, 'services/CrossCheckService.js')).href)).CrossCheckService; }
catch (e) { CCS = null; console.log('  Hinweis: CrossCheckService nicht ladbar (' + e.message.slice(0, 60) + ') - Teil 2 entfaellt'); }

const P = { mindestzins: { wohnen_pct: 5.5, gewerbe_pct: 6.5, gueltig_ab: '01.01.2024' }, rendite_30j: { pct: 3.86, datum: '21.10.2026' } };
let n = 0, rot = 0; const zeilen = [];
const ok = (id, was, ist, soll, tol = 0) => {
  n++;
  const gut = (soll === null || typeof soll === 'boolean' || typeof soll === 'string') ? ist === soll : (typeof ist === 'number' && Math.abs(ist - soll) <= tol + 1e-9);
  if (!gut) rot++;
  zeilen.push((gut ? '  ok   ' : '  ROT  ') + id + ' ' + was + ': ist ' + ist + ', soll ' + soll + (tol ? ' ±' + tol : ''));
};
const basis = (f = {}) => Object.assign({
  objektart: 'mfh',
  wohnen: { einheiten: [{ nr: 'WE 1', wfl: 100, leer: false, vertrag_jahr: 9600 }], markt_qm: 8 },
  bwk: { verwaltung: 400, instandhaltung: 1400, mietausfall: 192, summe: 1992, rohertrag: 9600 },
  bodenwert: 50000, rnd_jahre: 40, gnd_jahre: 80, lzs_pct: 2.5, lzs_stufe: 'A', verkehrswert: 1e9,
}, f);

/* ── Teil 1 ─────────────────────────────────────────────────────────── */
ok('V', 'Vervielfaeltiger 5 % / 20 J (Tabellenwert 12,4622)', Math.round(K.vervielfaeltiger(5, 20) * 10000) / 10000, 12.4622);

{ // 1 Overrent: Vertrag 12.000 > nachhaltig 8 x 100 x 12 = 9.600
  const r = K.beleihungswert(basis({ wohnen: { einheiten: [{ nr: 'WE 1', wfl: 100, leer: false, vertrag_jahr: 12000 }], markt_qm: 8 },
    bwk: { verwaltung: 400, instandhaltung: 1400, mietausfall: 240, summe: 2040, rohertrag: 12000 } }), P);
  ok('1', 'Overrent: Rohertrag gedeckelt', r.ertragswert.rohertrag, 9600);
  ok('1', 'Overrent: Mietausfall 2 % vom gedeckelten Rohertrag', r.ertragswert.bwk.mietausfall, 192);
  ok('1', 'Overrent: BWK', r.ertragswert.bwk.summe, 1992);
  ok('1', 'Overrent: Ertragswert (4.858 x V(5,5 %/40) + 50.000)', r.ertragswert.wert, 127952, 1);
  ok('1', 'Overrent: gezaehlt', r.ertragswert.overrent_n, 1);
}
{ // 2 Underrent: Vertrag 7.200 < nachhaltig 9.600 -> Vertrag
  const r = K.beleihungswert(basis({ wohnen: { einheiten: [{ nr: 'WE 1', wfl: 100, leer: false, vertrag_jahr: 7200 }], markt_qm: 8 } }), P);
  ok('2', 'Underrent: Vertragsmiete zaehlt', r.ertragswert.rohertrag, 7200);
  ok('2', 'Underrent: BWK 400 + 1.400 + 144', r.ertragswert.bwk.summe, 1944);
  ok('2', 'Underrent: Ertragswert', r.ertragswert.wert, 90212, 1);
}
{ // 3 BWK 992 < 15 % von 9.600 = 1.440
  const r = K.beleihungswert(basis({ bwk: { verwaltung: 300, instandhaltung: 500, mietausfall: 192, summe: 992, rohertrag: 9600 } }), P);
  ok('3', 'BWK auf 15 % angehoben', r.ertragswert.bwk.summe, 1440);
  ok('3', 'Weg mindestquote_15', r.ertragswert.bwk.weg, 'mindestquote_15');
  ok('3', 'Ertragswert', r.ertragswert.wert, 136810, 1);
}
{ // 4 Zins: LZS 2,5 -> 5,5 angehoben; LZS 6,0 bleibt
  const a = K.beleihungswert(basis(), P);
  ok('4', 'LZS 2,5 % -> Mindestzins 5,5 %', a.ertragswert.zins_wohnen_pct, 5.5);
  ok('4', 'angehoben', a.ertragswert.zins_angehoben, true);
  const b = K.beleihungswert(basis({ lzs_pct: 6.0 }), P);
  ok('4', 'LZS 6,0 % ueber dem Mindestzins bleibt', b.ertragswert.zins_wohnen_pct, 6.0);
  ok('4', 'Ertragswert bei 6,0 %', b.ertragswert.wert, 119333, 1);
}
{ // 5 Sachwert > 20 % unter dem Ertragswert
  const r = K.beleihungswert(basis({ sachwert: { hk_gebaeude: 100000, alterswertminderung: -50000, aussenanlagen: 2000, gebaeude_sachwert: 52000, bodenwert: 50000, wert_bericht: 102000 } }), P);
  ok('5', 'Sachwert: 100.000 x 0,9 x 0,5 + 2.000 x 0,9 + 50.000 (v7100 Außenanlagen gekürzt)', r.sachwert.wert, 96800);
  ok('5', 'Sicherheitsabschlag 10 %', r.sachwert.sicherheitsabschlag, 10000);
  ok('5', 'Abweichung zum Ertragswert', r.kontrolle.abweichung_pct, -24.35, 0.01);
  ok('5', 'besondere Pruefung', r.kontrolle.besondere_pruefung, true);
  ok('5', 'Ergebnis bleibt Ertragswert (Deckel)', r.beleihungswert, 127000);
}
{ // 6 Gewerbeanteil: Wohnen 9.600, Gewerbe 6.000, je Nutzung eigener Zins
  const r = K.beleihungswert(basis({ gewerbe: { ansatz_jahr: 6000, vertrag_jahr: null },
    bwk: { verwaltung: 580, instandhaltung: 2100, mietausfall: 432, summe: 3112, rohertrag: 15600 } }), P);
  ok('6', 'Gewerbeanteil %', r.ertragswert.gewerbeanteil_pct, 38.46, 0.01);
  ok('6', 'Zins Gewerbe 6,5 %', r.ertragswert.zins_gewerbe_pct, 6.5);
  ok('6', 'Mietausfall 2 % / 4 %', r.ertragswert.bwk.mietausfall, 432);
  ok('6', 'Ertragswert (Wohnen 96.158 + Gewerbe 50.260 + Boden)', r.ertragswert.wert, 196418, 1);
}
{ // 7 Leerstand: leere Einheit mit nachhaltiger Miete
  const r = K.beleihungswert(basis({ wohnen: { einheiten: [{ nr: 'WE 1', wfl: 100, leer: false, vertrag_jahr: 9600 }, { nr: 'WE 2', wfl: 50, leer: true, vertrag_jahr: null }], markt_qm: 8 },
    bwk: { verwaltung: 800, instandhaltung: 2100, mietausfall: 288, summe: 3188, rohertrag: 14400 } }), P);
  ok('7', 'Leerstand: 9.600 + 50 x 8 x 12', r.ertragswert.rohertrag, 14400);
  ok('7', 'Hinweis Leerstand', r.hinweise.some((h) => /leere Einheit/.test(h)), true);
}
{ // 8 Mindestzins-Herkunft
  ok('8', 'BaFin-Satz Wohnen', K.mindestzins(P, 'wohnen').pct, 5.5);
  ok('8', 'aus Rendite 3,86 -> 3,9 + 3 = 6,9 -> Korridor 5,5', K.mindestzins({ rendite_30j: { pct: 3.86 } }, 'wohnen').pct, 5.5);
  ok('8', 'aus Rendite 1,2 -> 1,2 + 3 = 4,2', K.mindestzins({ rendite_30j: { pct: 1.2 } }, 'wohnen').pct, 4.2);
  ok('8', 'aus Rendite 0,3 Gewerbe -> 4,3 -> Untergrenze 4,5', K.mindestzins({ rendite_30j: { pct: 0.3 } }, 'gewerbe').pct, 4.5);
  const u = K.mindestzins({}, 'wohnen');
  ok('8', 'ohne Wert: Untergrenze 3,5', u.pct, 3.5);
  ok('8', 'ohne Wert: gekennzeichnet', u.herkunft, 'untergrenze');
}
{ // 9 Auslauf + Kleindarlehen
  const r = K.beleihungswert(basis({ darlehen: 100000 }), P);
  ok('9', 'Auslauf 100.000 / 127.000', r.auslauf.auslauf_pct, 78.74, 0.01);
  ok('9', '60-%-Grenze', r.auslauf.grenze_60_eur, 76200);
  ok('9', 'ueber 60 %', r.auslauf.ueber_60, true);
  ok('9', 'Kleindarlehen moeglich', r.kleindarlehen.moeglich, true);
  const g = K.beleihungswert(basis({ darlehen: 700000 }), P);
  ok('9', 'ueber 600.000: kein Kleindarlehen', g.kleindarlehen.moeglich, false);
}
{ // 10 Marktwertdeckel (§ 16 Abs. 2 PfandBG)
  const r = K.beleihungswert(basis({ lzs_pct: 1.0, verkehrswert: 100000 }), P);
  ok('10', 'auf Verkehrswert gedeckelt', r.beleihungswert, 100000);
  ok('10', 'basis', r.basis, 'marktwert_deckel');
}
{ // 11 § 4 Abs. 2: ETW ohne Ertragswert, Sachwert vorhanden
  const r = K.beleihungswert({ objektart: 'etw', wohnen: { einheiten: [] }, bodenwert: 20000, rnd_jahre: 30,
    sachwert: { hk_gebaeude: 200000, alterswertminderung: -100000, aussenanlagen: 0, gebaeude_sachwert: 100000, bodenwert: 20000 }, verkehrswert: 1e9 }, P);
  ok('11', 'ETW ohne Ertragswert: Sachwert 90.000 + 20.000', r.beleihungswert, 110000);
  ok('11', 'basis sachwert_4_2', r.basis, 'sachwert_4_2');
  const m = K.beleihungswert({ objektart: 'mfh', wohnen: { einheiten: [] }, rnd_jahre: 30 }, P);
  ok('11', 'MFH ohne Ertragswert: kein Check', m.verfuegbar, false);
}

{ // 13 v5130 KK6 · § 4 Abs. 2 bei Eigennutzung: Haus -> Sachwert fuehrt, ETW -> Vergleichswert fuehrt, MFH nie
  const sw = { hk_gebaeude: 200000, alterswertminderung: -100000, aussenanlagen: 0, gebaeude_sachwert: 100000, bodenwert: 20000 };
  const haus = basis({ objektart: 'haus', eigennutzung: true, sachwert: sw, vergleichswert: { wert: 150000, amtlich: true }, darlehen: 66000 });
  const r = K.beleihungswert(haus, P);
  ok('13', 'Haus selbst genutzt: Sachwert 90.000 + 20.000 statt Ertragsweg', r.beleihungswert, 110000);
  ok('13', 'Haus: basis sachwert_4_2', r.basis, 'sachwert_4_2');
  ok('13', 'Haus: Vergleichswert als Kontrollwert', r.kontrolle && r.kontrolle.art, 'vergleichswert');
  ok('13', 'Haus: Auslauf 66.000 / 110.000 = 60 %', r.auslauf && r.auslauf.auslauf_pct, 60);
  const vermietet = K.beleihungswert(basis({ objektart: 'haus', sachwert: sw }), P);
  ok('13', 'Haus ohne Eigennutzung: Ertragsweg bleibt', vermietet.basis, 'ertragswert');
  const etw = K.beleihungswert(basis({ objektart: 'etw', eigennutzung: true, sachwert: sw, vergleichswert: { wert: 150000, amtlich: true } }), P);
  ok('13', 'ETW selbst genutzt: Vergleichswert fuehrt', etw.basis, 'vergleichswert_4_2');
  ok('13', 'ETW: Wert unter dem Vergleichswert (Abschlag)', etw.beleihungswert < 150000, true);
  const etwOhneVg = K.beleihungswert(basis({ objektart: 'etw', eigennutzung: true, sachwert: sw }), P);
  ok('13', 'ETW ohne Vergleichswert: Sachwert', etwOhneVg.basis, 'sachwert_4_2');
  const mfh = K.beleihungswert(basis({ objektart: 'mfh', eigennutzung: true, sachwert: sw }), P);
  ok('13', 'MFH mit Eigennutzung: Ertragsweg', mfh.basis, 'ertragswert');
  const deckel = K.beleihungswert(basis({ objektart: 'efh', eigennutzung: true, sachwert: sw, verkehrswert: 100000 }), P);
  ok('13', 'Eigennutzung auf Verkehrswert gedeckelt', deckel.beleihungswert, 100000);
  const ein = K.eingabenAusBericht({ sachwert: { available: true, value_eur: 1 } }, { objektart: 'efh', eigennutzung: true });
  ok('13', 'eingabenAusBericht reicht eigennutzung durch', ein.eigennutzung, true);
}

{ // 16 v6950 · Erbbaurecht und Eigennutzung aus dem Bericht (gemessen 08.12.2026 an Habighorst 17, Bericht 704:
  //    selbst genutztes EFH im Erbbaurecht, Profi-Bericht zeigte 150.000 € über den Ertragsweg; Sollwerte von Hand)
  //    Sachwert BelWertV (Kern, Bericht 704): 461.700 − 10 % = 415.530 × 61/80 = 316.841, Garage 11.931 − 10 % = 10.738,
  //    Außenanlagen 17.602 (Grenze § 16 Abs. 1 Satz 4, Bericht 29.118), Bodenwert 89.155 = 434.337
  //    → Deckel Volleigentum 431.614 bzw. Erbbaurecht 413.168 → abgerundet 431.000 bzw. 413.000.
  const sw = { hk_gebaeude: 461700, alterswertminderung: -109654, aussenanlagen: 29118, gebaeude_sachwert: 393095, bodenwert: 89155, wert_bericht: 431614 };
  const E0 = basis({ objektart: 'haus', eigennutzung: true, sachwert: sw, bodenwert: 89155, rnd_jahre: 61, gnd_jahre: 80, verkehrswert: 431614,
    verkehrswert_verfahren: 'sachwert', vergleichswert: { wert: 382381, amtlich: true, art: 'immobilienrichtwert' } });
  const ohne = K.beleihungswert(E0, P);
  ok('16', 'Volleigentum, selbst genutzt: Sachwert BelWertV 434.337 auf den Verkehrswert gedeckelt = 431.000', ohne.beleihungswert, 431000);
  const mit = K.beleihungswert(Object.assign({}, E0, { erbbaurecht: { wert: 413168.17, volleigentum: 431614 } }), P);
  ok('16', 'Erbbaurecht: auf den Wert des Erbbaurechts 413.168 gedeckelt = 413.000', mit.beleihungswert, 413000);
  ok('16', 'Erbbaurecht: basis bleibt sachwert_4_2', mit.basis, 'sachwert_4_2');
  ok('16', 'Erbbaurecht: Anzeige-Verkehrswert bleibt der des Berichts', mit.verkehrswert, 431614);
  ok('16', 'Erbbaurecht: 413.000 / 431.614 = 95,69 %', mit.verhaeltnis_zum_verkehrswert_pct, 95.69);
  ok('16', 'Erbbaurecht: Rechenweg nennt die Begrenzung auf das Erbbaurecht', (mit.rechenweg.ergebnis.zeilen || []).some((z) => /Wert des Erbbaurechts/.test(z.pos)), true);
  ok('16', 'Erbbaurecht: Hinweis nennt Beleihungsobjekt und PfandBG', (mit.hinweise || []).some((h) => /Beleihungsobjekt ist das Erbbaurecht/.test(h) && /PfandBG/.test(h)), true);
  ok('16', 'Erbbaurecht: Kundentext ohne – und ;', JSON.stringify(mit.hinweise).includes('–') || JSON.stringify(mit.hinweise).includes(';'), false);
  const hoeher = K.beleihungswert(Object.assign({}, E0, { erbbaurecht: { wert: 450000 } }), P);
  ok('16', 'Erbbaurechtswert über dem Verkehrswert: kein zweiter Deckel (431.000)', hoeher.beleihungswert, 431000);
  const ertrag = K.beleihungswert(Object.assign({}, E0, { eigennutzung: false, erbbaurecht: { wert: 413168 } }), P);
  ok('16', 'Ertragsweg unter dem Erbbaurechtswert bleibt unberührt', ertrag.basis, 'ertragswert');
  const ccE = { sachwert: { available: true, value_eur: 431614 }, erbbaurecht: { ok: true, erbbaurechtswert: 413168.17, volleigentum_eur: 431614 } };
  ok('16', 'eingabenAusBericht liest den Erbbaurechtswert', (K.eingabenAusBericht(ccE, { objektart: 'haus' }).erbbaurecht || {}).wert, 413168.17, 0.01);
  ok('16', 'eingabenAusBericht: nicht gerechnetes Erbbaurecht (ok false) = kein Deckel',
    K.eingabenAusBericht({ sachwert: { available: true, value_eur: 1 }, erbbaurecht: { ok: false, erbbaurechtswert: 5 } }, { objektart: 'haus' }).erbbaurecht, null);
  /* Route: Profi-Bericht (report_id) und Bank-Export (refs) geben die Eigennutzung des Berichts mit */
  const api = fs.readFileSync(path.join(SRC, 'routes/api.js'), 'utf8');
  const blk = api.slice(api.indexOf("router.post('/beleihungswert'"), api.indexOf("router.post('/hauscheck-objekt'"));
  ok('16', 'Route report_id: eigennutzung aus ref.usage_type', /eigennutzung:\s*!!\(data\.ref && data\.ref\.usage_type === 'eigennutzung'\)/.test(blk), true);
  ok('16', 'Route refs: usage_type gelesen und durchgereicht', /AS usage_type/.test(blk) && /eigennutzung:\s*r\.usage_type === 'eigennutzung'/.test(blk), true);
  /* Gegenprobe: derselbe Kern ohne den Erbbaurecht-Eingang (erbbauAusBericht -> null) liefert wieder den Volleigentums-Deckel */
  const src = fs.readFileSync(path.join(SRC, 'lib/beleihungswert.js'), 'utf8');
  const kaputt = src.replace('erbbaurecht: erbbauAusBericht(cc),', 'erbbaurecht: null,');
  const tmp = path.join(SRC, 'lib', '._gegenprobe-belw-' + process.pid + '.mjs');
  if (kaputt === src) ok('16G', 'Gegenprobe: Anker gefunden', false, true);
  else {
    fs.writeFileSync(tmp, kaputt);
    try {
      const KG = await import(pathToFileURL(tmp).href);
      const eG = KG.eingabenAusBericht(Object.assign({}, ccE, { sachwert: { available: true, value_eur: 431614, staffel: [
        { pos: '= Herstellungskosten Gebäude', wert: 461700 }, { pos: '− Alterswertminderung', wert: -109654 }, { pos: '+ Außenanlagen', wert: 29118 }],
        gebaeude_sachwert_eur: 393095, bodenwert_eur: 89155, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 } }), { objektart: 'haus', eigennutzung: true });
      const eR = K.eingabenAusBericht(Object.assign({}, ccE, { sachwert: { available: true, value_eur: 431614, staffel: [
        { pos: '= Herstellungskosten Gebäude', wert: 461700 }, { pos: '− Alterswertminderung', wert: -109654 }, { pos: '+ Außenanlagen', wert: 29118 }],
        gebaeude_sachwert_eur: 393095, bodenwert_eur: 89155, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 } }), { objektart: 'haus', eigennutzung: true });
      const gR = K.beleihungswert(eR, P).beleihungswert, gG = KG.beleihungswert(eG, P).beleihungswert;
      ok('16G', 'Kette aus dem Bericht: echter Kern deckelt auf das Erbbaurecht (413.000)', gR, 413000);
      ok('16G', 'Gegenprobe ohne Erbbaurecht-Eingang: wieder 431.000 (Prüfer würde rot)', gG, 431000);
    } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
  }
}

{ // 17 v7070 · Erbbaurecht im Sachwert, Vergleichswert und Ertragswert (§ 21 BelWertV), Marktabschlag § 4 Abs. 2 Satz 4.
  //    Zahlen eines Staging-Berichts vom 08.12.2026 (EFH Bj 2007, selbst genutzt, Erbbaurecht 80 J., 1.000 €/J.), Sollwerte von Hand:
  //    v7100: Herstellungswert 446.880 − 10 % = 402.192 × 61/80 = 306.671, Garage 11.931 − 10 % = 10.738, Außenanlagen 5 % × 446.880 × 0,7625
  //    = 17.037 − 10 % = 15.334 (§ 16 Abs. 2, Recherche 6.2), Bodenwert 89.643 = 422.386 × 0,882 = 372.544 → Volleigentum 372.000.
  //    Erbbaurecht (Auslegung der Aufsicht zu § 21): − 89.643 × 1,018^−80 = 21.513, − Gebäude bei Ablauf 0 (RND 61 < 80),
  //    − 10 % Bodenwert 8.964 = 342.067, Erbbauzins unbekannt → vorsichtig − 1.000 × V(5 %, 80) 19.596 = 322.471 → 322.000.
  //    Vergleichswert 382.381 − 10 % = 344.143 − 21.513 − 8.964 = 313.666. (v7070: 357.000 über den Bodenwertanteil § 50.)
  const sw = { hk_gebaeude: 446880, alterswertminderung: -106134, aussenanlagen: 28214, gebaeude_sachwert: 380891, bodenwert: 89643, wert_bericht: 415011, sachwertfaktor: 0.882 };
  const et = { bodenwert: 89643, zinsvorteil: 71327.31, heimfall: 0, zins_angemessen_jahr: 2689.29, zins_vertrag_jahr: 1000, barwertfaktor: 42.2233, restlaufzeit: 80, kapitalzins_pct: 1.8 };
  const E1 = basis({ objektart: 'haus', eigennutzung: true, sachwert: sw, bodenwert: 89643, rnd_jahre: 61, gnd_jahre: 80, verkehrswert: 415011,
    verkehrswert_verfahren: 'sachwert', vergleichswert: { wert: 382381, amtlich: true, art: 'immobilienrichtwert' } });
  const voll = K.beleihungswert(E1, P);
  ok('17', 'Volleigentum: Sachwert BelWertV vor Marktabschlag 422.386 (Außenanlagen gekürzt)', voll.sachwert.wert_vor_marktabschlag, 422386);
  ok('17', 'Volleigentum: × Sachwertfaktor 0,882 = 372.544 (§ 4 Abs. 2 Satz 4)', voll.sachwert.wert, 372544);
  ok('17', 'Volleigentum: Beleihungswert 372.000', voll.beleihungswert, 372000);
  ok('17', 'Volleigentum: Rechenweg Zeile Marktlage mit § 4 Abs. 2 Satz 4', voll.rechenweg.sach.fundstellen.includes('§ 4 Abs. 2 Satz 4 BelWertV'), true);
  ok('17', 'Volleigentum: Hinweis „Warum der Sachwert nach BelWertV …“', (voll.hinweise || []).some((h) => /^Warum der Sachwert nach BelWertV/.test(h) && /422\.386/.test(h) && /über dem Sachwert des Berichts/.test(h)), true);
  const mit = K.beleihungswert(Object.assign({}, E1, { erbbaurecht: { wert: 396695.31, volleigentum: 415011, teile: et } }), P);
  ok('17', 'Erbbaurecht: Sachwert vor Marktabschlag 422.386 (Volleigentum mit Boden)', mit.sachwert.wert_vor_marktabschlag, 422386);
  ok('17', 'Erbbaurecht: Sachwert des Erbbaurechts nach BelWertV 342.067 (ohne Erbbauzins)', mit.sachwert.wert, 342067);
  ok('17', 'Erbbaurecht: Beleihungswert 322.000 (Erbbauzins unbekannt, vorsichtig abgezogen)', mit.beleihungswert, 322000);
  ok('17', 'Erbbaurecht: 322.000 / 415.011 = 77,59 %', mit.verhaeltnis_zum_verkehrswert_pct, 77.59);
  ok('17', 'Erbbaurecht: Rechenweg kein Bodenwertanteil § 50 mehr', mit.rechenweg.sach.zeilen.some((z) => /Bodenwertanteil des Erbbaurechts/.test(z.pos)), false);
  ok('17', 'Erbbaurecht: Rechenweg Abschlag 1 = 21.513', (mit.rechenweg.sach.zeilen.find((z) => /^− Abschlag 1/.test(z.pos)) || {}).wert, 21513);
  ok('17', 'Erbbaurecht: Vergleichswert nach BelWertV 313.666', mit.vergleichswert.wert, 313666);
  ok('17', 'Erbbaurecht: Vergleichswert Abschläge für das Erbbaurecht 30.477', mit.vergleichswert.erbbau_abschlag, 30477);
  ok('17', 'Erbbaurecht: Hinweis § 13 Abs. 2 PfandBG mit beiden Grenzen (höchstens 61 Jahre)', (mit.hinweise || []).some((h) => /§ 13 Abs\. 2 PfandBG/.test(h) && /höchstens 61 Jahren/.test(h) && /Abschreibung/.test(h)), true);
  ok('17', 'Erbbaurecht: Erster Rechenweg-Posten heißt nicht mehr nur „Herstellungswert der baulichen Anlage“', mit.rechenweg.sach.zeilen[0].pos, 'Herstellungswert des Gebäudes, neu');
  ok('17', 'Erbbaurecht: Kundentext ohne – und ;', /[–;]/.test(JSON.stringify(mit.hinweise) + JSON.stringify(mit.rechenweg.sach.zeilen.map((z) => z.detail))), false);
  /* Gegenproben: ohne Sachwertfaktor kein Marktabschlag (alter Weg mit Deckel), Faktor über 1 nie ein Zuschlag */
  const ohneF = K.beleihungswert(Object.assign({}, E1, { sachwert: Object.assign({}, sw, { sachwertfaktor: null }), erbbaurecht: { wert: 396695.31, volleigentum: 415011, teile: et } }), P);
  ok('17G', 'ohne Sachwertfaktor: 422.386 − 21.513 − 8.964 − 19.596 = 372.313 → 372.000 (unter dem Erbbaurechtswert)', ohneF.beleihungswert, 372000);
  const ueber = K.beleihungswert(Object.assign({}, E1, { sachwert: Object.assign({}, sw, { sachwertfaktor: 1.12 }) }), P);
  ok('17G', 'Sachwertfaktor 1,12: kein Zuschlag, Deckel Verkehrswert 415.000', ueber.beleihungswert, 415000);
  /* v7100 · Ertragsweg im Erbbaurecht (vermietet), Restlaufzeit 40 < RND 61: Volleigentum (7.608 − 2.750) × V(5,5 %, 61) + 50.000
     = 134.957, − 50.000 × 1,055^−40 = 5.873, − Gebäude nach Ablauf 4.858 × (V61 − V40) = 7.005, − 10 % Boden 5.000 = 117.079,
     Erbbauzins bleibt (ja): − 1.000 × V(5 %, 40) 17.159 = 99.920 → 99.000 */
  const etK = Object.assign({}, et, { restlaufzeit: 40 });
  const ew = K.beleihungswert(basis({ objektart: 'efh', rnd_jahre: 61, erbbaurecht: { wert: 1e9, teile: etK }, erbbauzins_bestehen_bleibt: 'ja' }), P);
  ok('17', 'Ertragsweg Erbbaurecht: Volleigentum 134.957', ew.ertragswert.wert_volleigentum, 134957, 1);
  ok('17', 'Ertragsweg Erbbaurecht: nach Abschlägen 1 bis 3 = 117.079', ew.ertragswert.wert, 117079, 1);
  ok('17', 'Ertragsweg Erbbaurecht: Abschlag 2 Gebäude nach Ablauf 7.005', ew.ertragswert.erbbau.abschlag2, 7005, 1);
  ok('17', 'Ertragsweg Erbbaurecht: Erbbauzins bleibt, 99.000', ew.beleihungswert, 99000);
  ok('17', 'Ertragsweg Erbbaurecht: Ergebniszeile Erbbauzins kapitalisiert 17.159', (ew.rechenweg.ergebnis.zeilen.find((z) => /Erbbauzins, kapitalisiert/.test(z.pos)) || {}).wert, 17159);
  ok('17', 'Ertragsweg Erbbaurecht: Kontroll-Sachwert ohne Marktabschlag', K.beleihungswert(basis({ objektart: 'efh', rnd_jahre: 61, sachwert: sw, erbbaurecht: { wert: 1e9, teile: etK } }), P).sachwert.marktabschlag, 0);
  /* Kette: eingabenAusBericht liest Teile und Sachwertfaktor aus dem gespeicherten Bericht */
  const ccK = { sachwert: { available: true, value_eur: 415011, marktangepasst: true, sachwertfaktor: { wert: 0.882, stufe: 'A' }, staffel: [
    { pos: '= Herstellungskosten Gebäude', wert: 446880 }, { pos: '− Alterswertminderung', wert: -106134 }, { pos: '+ Außenanlagen', wert: 28214 }],
    gebaeude_sachwert_eur: 380891, bodenwert_eur: 89643, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 },
    erbbaurecht: { ok: true, erbbaurechtswert: 396695.31, volleigentum_eur: 415011, annahmen: { restlaufzeit: 80, kapitalzins: 1.8 },
      teile: { bodenwert: 89643, zinsvorteil: 71327.31, heimfallabschlag: 0, zinsAngemessenEur: 2689.29, zinsVertragEur: 1000, barwertfaktor: 42.2233 } } };
  const eK = K.eingabenAusBericht(ccK, { objektart: 'haus', eigennutzung: true });
  ok('17', 'eingabenAusBericht: Sachwertfaktor 0,882 gelesen', eK.sachwert.sachwertfaktor, 0.882);
  ok('17', 'eingabenAusBericht: Bodenwertanteil des Erbbaurechts gelesen', eK.erbbaurecht.teile && eK.erbbaurecht.teile.zinsvorteil, 71327.31, 0.01);
  ok('17', 'Kette aus dem Bericht: 322.000 (Erbbauzins unbekannt)', K.beleihungswert(eK, P).beleihungswert, 322000);
  ok('17', 'eingabenAusBericht: vorläufiges Erbbaurecht ohne Teile', K.eingabenAusBericht({ sachwert: { available: true, value_eur: 1 }, erbbaurecht: { ok: true, vorlaeufig: true, erbbaurechtswert: 5, teile: { bodenwert: 1 } } }, { objektart: 'haus' }).erbbaurecht.teile, null);
  /* Gegenprobe am Quelltext: ohne den Marktabschlag und ohne die Erbbau-Teile käme ein anderer Wert (Prüfer würde rot) */
  const src = fs.readFileSync(path.join(SRC, 'lib/beleihungswert.js'), 'utf8');
  const kaputt = src.split("{ erbbau: et, marktabschlag: true, objektart: E.objektart, rnd: E.rnd_jahre, erbbau_zins: ezS }").join('{}');
  const tmp = path.join(SRC, 'lib', '._gegenprobe-belw17-' + process.pid + '.mjs');
  if (kaputt === src) ok('17G', 'Gegenprobe: Anker gefunden', false, true);
  else {
    fs.writeFileSync(tmp, kaputt);
    try {
      const KG = await import(pathToFileURL(tmp).href);
      ok('17G', 'Gegenprobe ohne § 21 und § 4 Abs. 2 Satz 4: 396.000 statt 322.000 (Prüfer würde rot)', KG.beleihungswert(KG.eingabenAusBericht(ccK, { objektart: 'haus', eigennutzung: true }), P).beleihungswert, 396000);
    } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
  }
}

{ // 12 aelterer Bericht: BWK nur als Quote, keine Miete je m2 (gemessen an Bericht 74, Loehner Str.)
  const cc = { ertragswert: { value_eur: 300000, rohertrag_pa_eur: 20000, bwk_pa_eur: 4800, bodenwert_eur: 100000, restnutzungsdauer_jahre: 18, liegenschaftszins_pct: 1.7,
    staffel: [{ pos: 'Rohertrag Wohnen (marktüblich erzielbar)', wert: 20000 }, { pos: '= Rohertrag', wert: 20000 }, { pos: 'Bewirtschaftungskosten (24 % · Angabe des Gutachterausschusses)', wert: 4800 }] } };
  const ein = K.eingabenAusBericht(cc, { objektart: 'zfh' });
  const r = K.beleihungswert(ein, P);
  ok('12', 'Quote-Bericht: Rohertrag aus dem Bericht', r.ertragswert.rohertrag, 20000);
  ok('12', 'Quote-Bericht: BWK 24 %', r.ertragswert.bwk.summe, 4800);
  /* v5621 · RND 18 < 30: § 13 Abs. 2 BelWertV - Bodenwertverzinsung (5.500) nur ueber die RND statt Bodenwert auf Dauer */
  ok('12', 'Quote-Bericht: Ertragswert § 13 Abs. 2 ((9.700 + 5.500) x V(5,5 %/18))', r.ertragswert.wert, 170962, 2);
  ok('12b', 'Quote-Bericht: ohne § 13 Abs. 2 (9.700 x V + 100.000)', r.ertragswert.ertragswert_ohne_13_2, 209087, 1);
  ok('12', 'Quote-Bericht: basis ertragswert (nicht § 4 Abs. 2)', r.basis, 'ertragswert');
  // 13 Vergleichswert aus Angebotspreisen ist kein Verkehrswert (Baeckerstr. 7)
  const cc2 = Object.assign({}, cc, { comparison: { vergleichswert_eur: 150000 }, verfahrenswahl: { verfahren: 'vergleichswert' }, amtlicher_vergleichsfaktor: { verfuegbar: false } });
  const e2 = K.eingabenAusBericht(cc2, { objektart: 'efh' });
  ok('13', 'Angebots-Vergleichswert nicht als Verkehrswert', e2.verkehrswert, 300000);
  ok('13', 'Verfahren dann Ertragswert', e2.verkehrswert_verfahren, 'ertragswert');
  ok('13', 'kein Vergleichswert im Check', e2.vergleichswert, null);
  /* 14 · v2660 · E7: der Vergleichswert aus dem Immobilienrichtwert ist amtlich und kommt durch */
  const cc3 = Object.assign({}, cc, { comparison: { vergleichswert_eur: 329932, basis: 'kaufpreise', basis_art: 'immobilienrichtwert',
    amtlicher_vergleich: { wert_eur: 329932, art: 'immobilienrichtwert' }, angebotswert_eur: 389000 },
    verfahrenswahl: { verfahren: 'vergleichswert' }, amtlicher_vergleichsfaktor: null });
  const e3 = K.eingabenAusBericht(cc3, { objektart: 'zfh' });
  ok('14', 'IRW-Vergleichswert als Verkehrswert', e3.verkehrswert, 329932);
  ok('14', 'Verfahren Vergleichswert', e3.verkehrswert_verfahren, 'vergleichswert');
  ok('14', 'im Check als amtlich (Immobilienrichtwert)', e3.vergleichswert && e3.vergleichswert.art, 'immobilienrichtwert');
  /* 15 · Vergleichsfaktor vorhanden, Objekt AUSSERHALB seines Bereichs: Zahl ist der Angebotswert -> nicht amtlich */
  const cc4 = Object.assign({}, cc, { comparison: { vergleichswert_eur: 281000, basis: 'angebote', amtlicher_vergleich: null },
    verfahrenswahl: { verfahren: 'vergleichswert' }, amtlicher_vergleichsfaktor: { verfuegbar: true, fuehrend: false } });
  const e4 = K.eingabenAusBericht(cc4, { objektart: 'etw' });
  ok('15', 'Angebotswert neben Vergleichsfaktor außerhalb des Bereichs: nicht als Verkehrswert', e4.verkehrswert, 300000);
  ok('15', 'kein Vergleichswert im Check', e4.vergleichswert, null);
}
{ // 13 v5621 · je Wohnung ihre nachhaltige Miete, 15 % nur auf Verwaltung+Instandhaltung+Mietausfall, Vergleichswert-Kontrolle nicht beim MFH
  const E = { objektart: 'mfh', rnd_jahre: 40, bodenwert: 50000, lzs_pct: 3, vergleichswert: { wert: 300000 },
    wohnen: { markt_qm: 6, einheiten: [{ nr: '1', wfl: 50, vertrag_jahr: 4800, markt_jahr: 4200 }, { nr: '2', wfl: 50, vertrag_jahr: 3600, markt_jahr: 4200 }] },
    bwk: { verwaltung: 700, instandhaltung: 300, mietausfall: 168, summe: 2168, rohertrag: 8400 } };
  const r = K.beleihungswert(E, P);
  ok('13', 'je Wohnung eigene nachhaltige Miete (4.200 gedeckelt + 3.600 Vertrag)', r.ertragswert.rohertrag, 7800);
  ok('13', '15 % nur auf V+I+M (1.170), sonstige 1.000 obendrauf', r.ertragswert.bwk.summe, 2170);
  ok('13', 'kein Vergleichswert als Kontrolle beim MFH (§ 4 Abs. 1)', r.vergleichswert == null ? 1 : 0, 1);
  ok('13', 'RND 40: § 13 Abs. 2 greift nicht', r.ertragswert.paragraf_13_2 == null ? 1 : 0, 1);
}

/* ── Teil 1b · v6850 · Rechenbeispiel nach der Verordnung (Marcel 08.12.2026) ──────────────────────
   Selbst nach dem Wortlaut aufgebaut, jede Sollzahl von Hand mit Paragraf. MFH, 6 Wohnungen je 70 m²:
   § 10 Abs. 1  WE 1-5 Vertrag 7,50 €/m² = 6.300 €/J (unter der nachhaltigen 8,00, Vertrag zaehlt),
                WE 6 Vertrag 9,50 €/m² = 7.980 €/J, nachhaltig 8,00 × 70 × 12 = 6.720 (gedeckelt)
                Rohertrag 5 × 6.300 + 6.720 = 38.220 €
   § 11, Anl. 1 Verwaltung 2.154 (Modellansatz, Anlage 3 ImmoWertV), Instandhaltung 5.880 (14 €/m²),
                Mindest-Instandhaltung 0,5 % × 840.000 / 1,19 (ohne Baunebenkosten MFH) = 3.529 < 5.880,
                Mietausfall 2 % × 38.220 = 764,40 -> zusammen 8.798,40 = 23,02 % > 15 % -> BWK 8.798
   § 9 Abs. 1   Reinertrag 38.220 - 8.798 = 29.422
   § 12 Abs. 4  LZS 3,0 % < Mindestsatz 5,5 % (BaFin seit 01.01.2024) -> 5,5 %
   § 9 Abs. 2   Bodenwertverzinsung 120.000 × 5,5 % = 6.600 -> 22.822
   § 12 Abs. 1  V(5,5 %, 45 J.) = 16,5477 (Tabellenwert 16,55) -> 377.652 + Bodenwert 120.000 = 497.652
   § 16, § 17   Sachwert: 840.000 × 0,9 = 756.000 × (45/80 = 0,5625) = 425.250, Aussenanlagen 30.000
                > 5 % × 840.000 × 0,5625 = 23.625 (§ 16 Abs. 1 Satz 4) -> 23.625, v7100 × 0,9 (§ 16 Abs. 2) = 21.262,50,
                + 120.000 = 566.513 (bis v7099 ungekürzt 568.875)
   § 4 Abs. 1   Ertragswert maßgeblich 497.652, Sachwert 13,84 % darueber (keine besondere Pruefung)
   PfandBG § 16 Abs. 2 Satz 3  Verkehrswert 600.000 > 497.652 -> kein Deckel, abgerundet 497.000 */
{
  const BSP = () => ({ objektart: 'mfh', rnd_jahre: 45, gnd_jahre: 80, bodenwert: 120000, lzs_pct: 3.0, lzs_stufe: 'A', verkehrswert: 600000,
    wohnen: { markt_qm: 8, einheiten: [1, 2, 3, 4, 5].map((i) => ({ nr: 'WE ' + i, wfl: 70, leer: false, vertrag_jahr: 6300 }))
      .concat([{ nr: 'WE 6', wfl: 70, leer: false, vertrag_jahr: 7980 }]) },
    bwk: { verwaltung: 2154, instandhaltung: 5880, mietausfall: 806, summe: 8840, rohertrag: 40320 },
    sachwert: { hk_gebaeude: 840000, alterswertminderung: -367500, aussenanlagen: 30000, gebaeude_sachwert: 502500, bodenwert: 120000 } });
  const r = K.beleihungswert(BSP(), P);
  const e = r.ertragswert;
  ok('B', '§ 10 Rohertrag 5 × 6.300 + 6.720', e.rohertrag, 38220);
  ok('B', '§ 10 eine Wohnung gedeckelt', e.overrent_n, 1);
  ok('B', '§ 10 fuenf Wohnungen mit Vertragsmiete unter der nachhaltigen', e.underrent_n, 5);
  ok('B', 'Anlage 1 Mietausfallwagnis 2 %', e.bwk.mietausfall, 764);
  ok('B', '§ 11 BWK 2.154 + 5.880 + 764,40', e.bwk.summe, 8798);
  ok('B', '§ 11 Quote 23,02 %', e.bwk.quote_pct, 23.02, 0.01);
  ok('B', '§ 9 Abs. 1 Reinertrag', e.reinertrag, 29422);
  ok('B', '§ 12 Abs. 4 Zins auf 5,5 % angehoben', e.zins_wohnen_pct, 5.5);
  ok('B', '§ 9 Abs. 2 Bodenwertverzinsung 6.600', e.teile[0].bodenwertverzinsung, 6600);
  ok('B', '§ 12 Abs. 1 Vervielfaeltiger 16,55', e.teile[0].vervielfaeltiger, 16.55);
  ok('B', '§ 8 Ertragswert 22.822 × 16,5477 + 120.000', e.wert, 497652, 1);
  ok('B', '§ 16 Abs. 2 Sicherheitsabschlag 84.000', r.sachwert.sicherheitsabschlag, 84000);
  ok('B', '§ 16 Abs. 1 Satz 4 Aussenanlagen auf 23.625 begrenzt', r.sachwert.aussenanlagen_gedeckelt, 23625);
  ok('B', '§ 16 Abs. 2 danach um 10 % gekürzt (v7100) 21.263', r.sachwert.aussenanlagen, 21263);
  ok('B', '§ 14 Sachwert 425.250 + 21.262,50 + 120.000', r.sachwert.wert, 566513);
  ok('B', '§ 4 Abs. 1 Kontrolle +13,84 %', r.kontrolle.abweichung_pct, 13.84, 0.01);
  ok('B', '§ 4 Abs. 1 keine besondere Pruefung', r.kontrolle.besondere_pruefung, false);
  ok('B', 'Beleihungswert 497.000 (Ertragswert, abgerundet)', r.beleihungswert, 497000);
  ok('B', 'basis ertragswert', r.basis, 'ertragswert');
  /* Rechenweg: jede Staffel endet auf ihrer Zahl */
  const letzte = (w) => w && w.zeilen[w.zeilen.length - 1].wert;
  ok('B', 'Rechenweg Ertrag endet auf dem Ertragswert', letzte(r.rechenweg.ertrag), e.wert);
  ok('B', 'Rechenweg Sachwert endet auf dem Sachwert', letzte(r.rechenweg.sach), r.sachwert.wert);
  ok('B', 'Rechenweg Ergebnis endet auf dem Beleihungswert', letzte(r.rechenweg.ergebnis), r.beleihungswert);
  ok('B', 'jede Zeile hat eine Fundstelle (ausser Rundung)', r.rechenweg.ertrag.fundstellen.every(Boolean) && r.rechenweg.sach.fundstellen.every(Boolean), true);
  ok('B', 'Zinstext nennt den Mindestsatz und § 12 Abs. 5', /5,5 %/.test(r.zins_text) && /§ 12 Abs\. 5/.test(r.zins_text), true);
  ok('B', 'Kennzeichnung indikativ, keine Festsetzung durch die Bank', /Festsetzung durch die Bank/.test(r.kennzeichnung) && r.indikativ === true, true);
  /* Kundentext: kein Gedankenstrich, kein Semikolon, kein „ - “ in irgendeinem Text */
  const texte = []; (function lauf(x) { if (typeof x === 'string') texte.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(lauf); })(r);
  const boese = texte.filter((t) => /[–—;]| - /.test(t));
  ok('B', 'Kundentext ohne – und ; (' + (boese[0] || '').slice(0, 50) + ')', boese.length, 0);
  /* Gegenproben */
  const g1 = K.beleihungswert(Object.assign(BSP(), { lzs_pct: 6.0 }), P);
  ok('G1', 'eigener Zins 6,0 % ueber dem Mindestsatz bleibt (nur nach oben)', g1.ertragswert.zins_wohnen_pct, 6.0);
  ok('G1', 'Ertragswert sinkt mit dem hoeheren Zins', g1.ertragswert.wert < e.wert, true);
  const g1b = K.beleihungswert(Object.assign(BSP(), { lzs_pct: 1.0 }), P);
  ok('G1', 'Zins 1,0 % unter dem Mindestsatz wird angehoben', g1b.ertragswert.zins_wohnen_pct, 5.5);
  ok('G1', 'gleicher Wert wie mit 3,0 %', g1b.ertragswert.wert, e.wert);
  const g2 = K.beleihungswert(Object.assign(BSP(), { bwk: { verwaltung: 1000, instandhaltung: 3600, mietausfall: 806, summe: 5406, rohertrag: 40320 } }), P);
  ok('G2', 'BWK 1.000 + 3.600 + 764 = 13,4 % -> auf 15 % = 5.733 angehoben', g2.ertragswert.bwk.summe, 5733);
  ok('G2', 'Weg mindestquote_15', g2.ertragswert.bwk.weg, 'mindestquote_15');
  const g3 = K.beleihungswert(Object.assign(BSP(), { verkehrswert: 450000 }), P);
  ok('G3', 'Ertragswert 497.652 > Verkehrswert 450.000 -> gedeckelt', g3.beleihungswert, 450000);
  ok('G3', 'basis marktwert_deckel', g3.basis, 'marktwert_deckel');
  ok('G3', 'Rechenweg zeigt die Begrenzung (PfandBG)', g3.rechenweg.ergebnis.fundstellen.includes('§ 16 Abs. 2 Satz 3 PfandBG'), true);
  const g4 = K.beleihungswert(Object.assign(BSP(), { bwk: { verwaltung: 2154, instandhaltung: 500, mietausfall: 806, summe: 3460, rohertrag: 40320 } }), P);
  ok('G4', 'Instandhaltung 500 -> 0,5 % × 840.000 / 1,19 = 3.529 (Anlage 1, ohne Baunebenkosten)', g4.ertragswert.bwk.instandhaltung, 3529);
  const g5 = K.beleihungswert(Object.assign(BSP(), { sachwert: Object.assign(BSP().sachwert, { aussenanlagen: 20000, gebaeude_sachwert: 492500 }) }), P);
  ok('G5', 'Aussenanlagen 20.000 unter der Grenze 23.625 bleiben, gekürzt 18.000', g5.sachwert.aussenanlagen_gedeckelt + '/' + g5.sachwert.aussenanlagen, '20000/18000');
  ok('G6', 'Mindestzins ohne BaFin-Satz aus der Rendite 3,76 -> 3,8 + 3 = 6,8 -> Obergrenze 5,5 (§ 12 Abs. 4 Satz 3)', K.mindestzins({ rendite_30j: { pct: 3.76 } }, 'wohnen').pct, 5.5);
  ok('G6', 'Gewerbe: 3,8 + 4 = 7,8 -> Obergrenze 6,5', K.mindestzins({ rendite_30j: { pct: 3.76 } }, 'gewerbe').pct, 6.5);
  ok('G7', 'Baunebenkosten NHK: EFH 17 %, MFH 19 %, WGH 18 %', [K.baunebenkostenNhk('efh'), K.baunebenkostenNhk('mfh'), K.baunebenkostenNhk('wgh')].join('/'), '0.17/0.19/0.18');
}

{ // 18 v7100 · Habighorst 17, Bericht 705 (Staging), Erbbaurecht nach der Auslegung der Aufsicht zu § 21 BelWertV, je Variante
  //    des Erbbauzinses. Sollwerte von Hand (Recherche 6.7 mit Außenanlagen × 0,9 aus 6.2):
  //    Volleigentum 422.386 × 0,882 = 372.544, − 89.643 × 1,018^−80 (0,2400) = 21.513, − 0, − 8.964 = 342.067
  //    Erbbauzins 1.000 × V(5 %, 80) 19,5965 = 19.596
  //    ja:        342.067 − 19.596 = 322.471 → 322.000
  //    nein:      342.000, Vorlast: 60 % = 205.200 − 19.596 = 185.604 pfandbrieffähig
  //    unbekannt: 322.000 angesetzt, Spanne 322.000 bis 342.000
  //    Recherche 6.7 nennt 323.000 / 343.000 / 186.204: dort ohne die Kürzung der Außenanlagen (6.2, −1.503 € nach
  //    Sachwertfaktor). Die Gegenprobe G18b rechnet genau das nach und trifft die Zahlen der Recherche.
  const ccH = { sachwert: { available: true, value_eur: 415011, marktangepasst: true, sachwertfaktor: { wert: 0.882, stufe: 'A' }, staffel: [
    { pos: '= Herstellungskosten Gebäude', wert: 446880 }, { pos: '− Alterswertminderung', wert: -106134 }, { pos: '+ Außenanlagen', wert: 28214 }],
    gebaeude_sachwert_eur: 380891, bodenwert_eur: 89643, restnutzungsdauer_jahre: 61, gesamtnutzungsdauer_jahre: 80 },
    erbbaurecht: { ok: true, erbbaurechtswert: 396695.31, volleigentum_eur: 415011, annahmen: { restlaufzeit: 80, kapitalzins: 1.8 },
      teile: { bodenwert: 89643, zinsvorteil: 71327.31, heimfallabschlag: 0, zinsAngemessenEur: 2689.29, zinsVertragEur: 1000, barwertfaktor: 42.2233 } } };
  const lauf = (m, KK) => (KK || K).beleihungswert((KK || K).eingabenAusBericht(ccH, { objektart: 'haus', eigennutzung: true, erbbauzins_bestehen_bleibt: m, darlehen: 200000 }), P);
  const ja = lauf('ja'), nein = lauf('nein'), unb = lauf(null);
  ok('18', 'Volleigentum nach Marktabschlag 372.544', ja.sachwert.wert_volleigentum, 372544);
  ok('18', 'Abschlag 1 Boden fällt zurück 21.513 (1,018^−80)', ja.sachwert.erbbau.abschlag1, 21513);
  ok('18', 'Abschlag 2 Gebäude bei Ablauf 0 (RND 61 < Restlaufzeit 80)', ja.sachwert.erbbau.abschlag2, 0);
  ok('18', 'Abschlag 3 allgemeine Nachteile 10 % des Bodenwerts 8.964', ja.sachwert.erbbau.abschlag3, 8964);
  ok('18', 'Erbbaurecht ohne Erbbauzins 342.067', ja.sachwert.wert, 342067);
  ok('18', 'Bodenteil nicht großzügiger als der Zeitwert der Bodennutzung (89.643 − 21.513 = 68.130 < 71.327 aus § 50)', 89643 - ja.sachwert.erbbau.abschlag1 <= 68130, true);
  ok('18', 'Erbbauzins kapitalisiert mit 5 % über 80 Jahre 19.596', ja.erbbauzins.kapitalisiert, 19596);
  ok('18', 'ja: Beleihungswert 322.000', ja.beleihungswert, 322000);
  ok('18', 'ja: keine Vorlast gegen die 60 % (Grenze 193.200)', ja.auslauf.grenze_60_eur, 193200);
  ok('18', 'nein: Beleihungswert 342.000', nein.beleihungswert, 342000);
  ok('18', 'nein: deckungsfähig 205.200 − 19.596 = 185.604', nein.erbbauzins.deckungsfaehig_vorlast, 185604);
  ok('18', 'nein: Auslauf rechnet die Vorlast gegen die 60 % (185.604)', nein.auslauf.grenze_60_eur + '/' + nein.auslauf.vorlast, '185604/19596');
  ok('18', 'nein: keine Zeile Erbbauzins im Ergebnis', nein.rechenweg.ergebnis.zeilen.some((z) => /Erbbauzins/.test(z.pos)), false);
  ok('18', 'unbekannt: vorsichtiger Wert 322.000', unb.beleihungswert, 322000);
  ok('18', 'unbekannt: Spanne 322.000 bis 342.000', (unb.erbbauzins.spanne || []).join('/'), '322000/342000');
  ok('18', 'unbekannt: Hinweis „steht im Erbbaurechtsvertrag“ mit beiden Werten', unb.hinweise.some((h) => /steht im Erbbaurechtsvertrag/.test(h) && /322\.000/.test(h) && /342\.000/.test(h) && /185\.604/.test(h)), true);
  ok('18', 'Hinweis § 13 Abs. 2 PfandBG: höchstens 61 Jahre (nicht 70)', unb.hinweise.some((h) => /höchstens 61 Jahren/.test(h)), true);
  ok('18', 'jede Rechenweg-Zeile Sach und Ergebnis hat eine Fundstelle (außer Rundung)', unb.rechenweg.sach.fundstellen.every(Boolean)
    && unb.rechenweg.ergebnis.zeilen.every((z, i) => /Abrundung/.test(z.pos) || !!unb.rechenweg.ergebnis.fundstellen[i]), true);
  const txt = JSON.stringify([unb.hinweise, unb.rechenweg]);
  ok('18', 'Kundentext ohne – und ; und ohne Behörden-/Quellennamen (BaFin, Rundschreiben)', /[–;]|BaFin|Rundschreiben|Münchner/.test(txt), false);
  /* Gegenproben am Quelltext: jede Regel einzeln entfernt → anderer Wert (Prüfer würde rot) */
  const srcB = fs.readFileSync(path.join(SRC, 'lib/beleihungswert.js'), 'utf8');
  const gegen = async (id, was, von, nach, soll, f) => {
    const k = srcB.split(von).join(nach);
    if (k === srcB) { ok(id, was + ': Anker gefunden', false, true); return; }
    const tmp = path.join(SRC, 'lib', '._gegenprobe-belw18-' + id + '-' + process.pid + '.mjs');
    fs.writeFileSync(tmp, k);
    try { const KG = await import(pathToFileURL(tmp).href); ok(id, was, f(KG), soll); } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
  };
  await gegen('G18a', 'ohne Abschlag 3: 331.000 statt 322.000', 'erbbau_abschlag3_bodenwert_min: 0.10,', 'erbbau_abschlag3_bodenwert_min: 0,', 331000, (KG) => lauf('ja', KG).beleihungswert);
  await gegen('G18b', 'ohne Kürzung der Außenanlagen: 323.000 wie die Recherche 6.7', 'const aussen = aussenGedeckelt * (1 - BELWERTV.sicherheitsabschlag_hk);', 'const aussen = aussenGedeckelt;', '323000/343000/186204',
    (KG) => [lauf('ja', KG).beleihungswert, lauf('nein', KG).beleihungswert, lauf('nein', KG).erbbauzins.deckungsfaehig_vorlast].join('/'));
  await gegen('G18c', 'Erbbauzins mit 1,8 % statt höchstens 5 %: Abzug größer, Wert kleiner', 'erbbauzins_kapzins_max_pct: 5,', 'erbbauzins_kapzins_max_pct: 1.8,', true, (KG) => lauf('ja', KG).beleihungswert < 322000);
}

{ // 19 v7100 · Recherche 6.3 bis 6.6
  const sw = { hk_gebaeude: 1000000, alterswertminderung: -500000, aussenanlagen: 0, gebaeude_sachwert: 500000, bodenwert: 100000 };
  const gew = (art, f) => K.beleihungswert(basis(Object.assign({ objektart: art, wohnen: { einheiten: [] }, gewerbe: { ansatz_jahr: 60000, vertrag_jahr: null },
    bwk: { verwaltung: 600, instandhaltung: 5000, mietausfall: 2400, summe: 8000, rohertrag: 60000 }, sachwert: sw, rnd_jahre: 70 }, f || {})), P);
  ok('19', '§ 16 Abs. 3 Baunebenkosten NHK: Geschäftshaus 22 %, Büro 18 %, WGH 18 %', [K.baunebenkostenNhk('geschaeftshaus'), K.baunebenkostenNhk('buero'), K.baunebenkostenNhk('Wohn- und Geschäftshaus')].join('/'), '0.22/0.18/0.18');
  const g = gew('geschaeftshaus');
  ok('19', '§ 16 Abs. 3 Geschäftshaus: 1.000.000 × 0,9 × 1,20/1,22 × 0,5 + 100.000 = 542.623', g.sachwert.wert, 542623);
  ok('19', '§ 16 Abs. 3 Rechenweg-Zeile Baunebenkosten über 20 %', g.rechenweg.sach.zeilen.some((z) => /Baunebenkosten über 20 %/.test(z.pos)) && g.rechenweg.sach.fundstellen.includes('§ 16 Abs. 3 BelWertV'), true);
  ok('19', '§ 16 Abs. 3 Wohnen unverändert (EFH, keine Kappung)', K.baunebenkostenFaktor('efh'), 1);
  ok('19', 'Anlage 2 Geschäftshaus 60 Jahre', g.ertragswert.teile.find((t) => t.nutzung === 'gewerbe').rnd_jahre, 60);
  ok('19', 'Anlage 2 Hotel 40, Fachmarkt 30 (bis v7099 pauschal 60)', [gew('hotel').ertragswert.teile.find((t) => t.nutzung === 'gewerbe').rnd_jahre, gew('fachmarkt').ertragswert.teile.find((t) => t.nutzung === 'gewerbe').rnd_jahre].join('/'), '40/30');
  ok('19', 'Anlage 1 Instandhaltung Geschäftshaus 0,5 % × 1.000.000 / 1,22 = 4.098', gew('geschaeftshaus', { bwk: { verwaltung: 600, instandhaltung: 100, mietausfall: 2400, summe: 3100, rohertrag: 60000 } }).ertragswert.bwk.instandhaltung, 4098);
  ok('19', 'Anlage 1 Instandhaltung Halle 0,8 % × 1.000.000 / 1,17 = 6.838', gew('lagerhalle', { bwk: { verwaltung: 600, instandhaltung: 100, mietausfall: 2400, summe: 3100, rohertrag: 60000 } }).ertragswert.bwk.instandhaltung, 6838);
  /* § 13 Abs. 1: Reinertrag 7.608 < Bodenverzinsung 200.000 × 5,5 % = 11.000, RND 40: Bodenwert 200.000 × 1,055^−40 = 23.493 */
  const p = K.beleihungswert(basis({ bodenwert: 200000 }), P);
  ok('19', '§ 13 Abs. 1 Gebäude ohne Ertrag: Bodenwert abgezinst über die RND 23.493', p.ertragswert.wert, 23493);
  ok('19', '§ 13 Abs. 1 Rechenweg-Zeile Bodenwert abgezinst', p.rechenweg.ertrag.zeilen.some((z) => z.pos === '+ Bodenwert, abgezinst') && p.rechenweg.ertrag.fundstellen.includes('§ 13 Abs. 1 BelWertV'), true);
  ok('19', '§ 13 Abs. 1 Hinweis Abbruchkosten', p.hinweise.some((h) => /Abbruchkosten gehen davon noch ab/.test(h)), true);
  ok('19', '§ 13 Abs. 1 greift nicht, wenn das Gebäude trägt (Fall 1 bleibt 127.952)', K.beleihungswert(basis({ wohnen: { einheiten: [{ nr: 'WE 1', wfl: 100, leer: false, vertrag_jahr: 12000 }], markt_qm: 8 }, bwk: { verwaltung: 400, instandhaltung: 1400, mietausfall: 240, summe: 2040, rohertrag: 12000 } }), P).ertragswert.paragraf_13_1, null);
  /* § 4 Abs. 2 Satz 2: ohne Ertragswert und ohne Angabe der Eigennutzung vorläufig, ohne Abzug für die Vermietung; Haus: Sachwert zuerst */
  const o = K.beleihungswert({ objektart: 'efh', wohnen: { einheiten: [] }, bodenwert: 20000, rnd_jahre: 30, verkehrswert: 1e9, vergleichswert: { wert: 150000, amtlich: true },
    sachwert: { hk_gebaeude: 200000, alterswertminderung: -100000, aussenanlagen: 0, gebaeude_sachwert: 100000, bodenwert: 20000 } }, P);
  ok('19', '§ 4 Abs. 2 ohne Ertragswert, Haus: Sachwert zuerst (110.000)', o.basis + '/' + o.beleihungswert, 'sachwert_4_2/110000');
  ok('19', '§ 4 Abs. 2 Satz 2 vorläufig ohne Abzug für die Vermietung', o.vorlaeufig_vermietung === true && /vorläufig ohne Abzug für die Vermietung/.test(o.rechenweg.ergebnis.zeilen[0].pos) && o.hinweise.some((h) => /§ 4 Abs\. 2 Satz 2/.test(h)), true);
  const oE = K.beleihungswert({ objektart: 'efh', eigennutzung: true, wohnen: { einheiten: [] }, bodenwert: 20000, rnd_jahre: 30, verkehrswert: 1e9,
    sachwert: { hk_gebaeude: 200000, alterswertminderung: -100000, aussenanlagen: 0, gebaeude_sachwert: 100000, bodenwert: 20000 } }, P);
  ok('19', 'selbst genutzt: kein Vermerk zur Vermietung', !!oE.vorlaeufig_vermietung, false);
}

/* ── Teil 2 · Kette ueber den echten CrossCheckService ─────────────── */
const kette = [];
if (CCS) {
  const F = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tools/wertermittlung-faelle.json'), 'utf8'));
  const faelle = (F.ebene_c && F.ebene_c.faelle) || {};
  /* Sollwerte = die Zahlen DESSELBEN Berichtslaufs (kommt der Rechenweg an?).
     Eingefroren am Stand 06d11137 (21.10.2026): siehe Journal v2630. */
  const soll = { demo: 1, ueber: 1, westerfeld_body: 1 };
  for (const name of Object.keys(soll)) {
    const f = faelle[name];
    if (!f) { ok('K-' + name, 'Fall vorhanden', false, true); continue; }
    const cc = CCS.compute(...JSON.parse(JSON.stringify(f.argumente)));
    const ein = K.eingabenAusBericht(cc, { objektart: f.argumente[0].property_type, darlehen: name === 'westerfeld_body' ? 600000 : 400000 });
    const r = K.beleihungswert(ein, P);
    const ew = cc.ertragswert || {};
    const s = { re: ew.rohertrag_pa_eur };
    ok('K-' + name, 'Bericht: Rohertrag kommt an', ein.bwk.rohertrag, ew.rohertrag_pa_eur);
    ok('K-' + name, 'Bericht: BWK kommt an', ein.bwk.summe, ew.bwk_pa_eur);
    ok('K-' + name, 'Bericht: BWK-Einzelansaetze = Summe', ein.bwk.verwaltung + ein.bwk.instandhaltung + ein.bwk.mietausfall, ew.bwk_pa_eur, 1);
    ok('K-' + name, 'Bericht: LZS kommt an', ein.lzs_pct, ew.liegenschaftszins_pct);
    ok('K-' + name, 'Bericht: RND kommt an', ein.rnd_jahre, ew.restnutzungsdauer_jahre);
    ok('K-' + name, 'Bericht: Bodenwert kommt an', ein.bodenwert, ew.bodenwert_eur);
    ok('K-' + name, 'Einheiten: Summe Ansatz = Rohertrag Wohnen', ein.wohnen.einheiten.reduce((a, e) => a + (e.ansatz_bericht_jahr || 0), 0), ein.wohnen.rohertrag_bericht_jahr, 2);
    ok('K-' + name, 'Einheiten gelesen', ein.wohnen.einheiten.length > 0, true);
    ok('K-' + name, 'Check verfuegbar', r.verfuegbar, true);
    ok('K-' + name, 'Beleihungswert <= Ertragswert des Berichts', r.beleihungswert <= cc.ertragswert.value_eur, true);
    ok('K-' + name, 'Zins = Mindestzins 5,5', r.ertragswert.zins_wohnen_pct, 5.5);
    ok('K-' + name, 'BWK >= 15 %', r.ertragswert.bwk.quote_pct >= 15, true);
    if (name === 'ueber') ok('K-ueber', 'Overrent nie ueber dem Bericht (Rohertrag Bel <= Bericht)', r.ertragswert.rohertrag <= s.re, true);
    kette.push({ name, ew_bericht: cc.ertragswert.value_eur, sw_bericht: cc.sachwert && cc.sachwert.value_eur, r });
  }
}

/* ── Ausgabe ────────────────────────────────────────────────────────── */
const eur = (x) => (x == null ? '–' : Math.round(x).toLocaleString('de-DE'));
console.log('beleihungswert-pruefen · ' + K.VERSION + ' · ' + n + ' Werte, ' + rot + ' rot');
for (const k of kette) {
  const e = k.r.ertragswert;
  console.log('  ' + k.name.padEnd(16) + 'EW Bericht ' + eur(k.ew_bericht) + ' → Beleihungswert ' + eur(k.r.beleihungswert)
    + ' (' + String(k.r.verhaeltnis_zum_verkehrswert_pct).replace('.', ',') + ' %) · RE ' + eur(e.rohertrag) + ' · BWK ' + eur(e.bwk.summe)
    + ' (' + String(e.bwk.quote_pct).replace('.', ',') + ' %) · Zins ' + e.zins_wohnen_pct + ' · RND ' + e.rnd_jahre
    + (k.r.sachwert ? ' · SW ' + eur(k.r.sachwert.wert) + ' (' + k.r.kontrolle.abweichung_pct + ' %)' : '')
    + (k.r.auslauf ? ' · Auslauf ' + k.r.auslauf.auslauf_pct + ' %' : ''));
}
(ALLE ? zeilen : zeilen.filter((z) => z.startsWith('  ROT'))).forEach((z) => console.log(z));
console.log(rot ? 'RC=1 rot' : 'RC=0 sauber');
process.exit(rot ? 1 : 0);
