#!/usr/bin/env node
/* tools/lzs-rnd-anpassung-ableiten.mjs · v7440 — RND-Anpassung des Liegenschaftszinses (Stufe N) lernen und pruefen

   Marcel 10.12.2026 („recherchier das mal ob das richtig ist wenn wir das machen. wenn das so ist ja"),
   Recherche Dateien/Konzepte/LZS-Anpassung-Modellabweichung-2026-12-10.md: § 33 ImmoWertV verlangt die
   Pruefung und Anpassung des Liegenschaftszinses an das Objekt, Weg § 9 Abs. 1 Satz 3 („in anderer geeigneter
   Weise", ImmoWertA 9.(1) „geeignete statistische Methoden"), Dokumentation § 9 Abs. 3.

   WAS GELERNT WIRD
     Eine Steigung s in Prozentpunkten je Jahr Restnutzungsdauer fuer Mehrfamilienhaeuser (Zweige mfh*, dreifh*):
       LZS_angepasst = LZS_amtlich + s * (RND_Objekt - RND_Ø Satz)
     aus dem Querschnitt aller amtlichen MFH-Saetze mit Ø RND (form konstante, Wert, unterhalb der Landesebene),
     INNERHALB von Land x Berichtsjahr x Teilmarkt (Gruppenmittel abgezogen): so traegt die Steigung den Unterschied der RND
     im selben Land und Jahrgang, nicht den Unterschied zwischen Laendern oder Jahren.
     Lernbereich = kleinste bis groesste Ø RND der Lernsaetze. Ausserhalb wird nicht extrapoliert: die RND des
     Objekts wird fuer die Anpassung auf den Rand gekappt (der Kern nennt das).

   GEGENPROBE (massgeblich fuer das Einschalten) — Leave-one-Ausschuss-out
     Fuer jeden Satz X (Ø-Objekt seiner Stichprobe) und jeden Satz Y desselben Landes, Jahrgangs und Zweigs eines
     ANDEREN Ausschusses mit |RND_X - RND_Y| > Ausloeser: Y ist „der Satz", X „das Objekt". Die Steigung wird
     ohne den Ausschuss von X gelernt. Verglichen werden
       unangepasst  LZS_Y
       angepasst    LZS_Y + s * (RND_X' - RND_Y), gedeckelt, RND_X' im Lernbereich
     an zwei Massstaeben:
       (1) Vergleichswert der Kauffaelle: Ø Kaufpreis €/m² von X (= Rohertragsfaktor bei gleicher Miete), gerechnet
           als Ertragswert mit Miete, BWK, RND von X und dem Bodenwertanteil, der X mit seinem eigenen Zins genau
           trifft (Modellkonformitaet: mit LZS_X kommt exakt der Ø Kaufpreis heraus). Fehler |KP / KP_X - 1|.
       (2) Stichprobe: |Zins - LZS_X| in Prozentpunkten (fuer Saetze ohne Ø Kaufpreis).
     Getrennt nach Richtung (Objekt laenger / kuerzer als die Stichprobe). Eine Richtung wird nur eingeschaltet,
     wenn die Anpassung dort am Vergleichswert im Median UND im Mittel genauer ist (und am Zins nicht schlechter).
     Sonst Variante B: der Wert bleibt amtlich, der Bericht zeigt Spanne und Hinweis.

   Aufruf: node tools/lzs-rnd-anpassung-ableiten.mjs [--trocken]
   Schreibt marktbericht/backend/src/lib/data/lzs-rnd-anpassung.json (auch bei Variante B, dann eingeschaltet:false).
   Nach jeder Ernte ueber tools/formeln-nachlernen.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(WURZEL, 'marktbericht/backend/src/lib');
const ZIEL = path.join(LIB, 'data/lzs-rnd-anpassung.json');
const imp = (d) => import(pathToFileURL(path.join(LIB, d)).href);
const { SAATDATEIEN } = await imp('ausschuss_register.js');
const { dekodiere } = await imp('zweigwahl.js');
const TROCKEN = process.argv.includes('--trocken');

/* Vorgaben Marcel/Auftrag v7440 (nicht gelernt) */
const AUSLOESER_JAHRE = 20;        /* wie K7 und lib/modellpruefung.js SCHWELLEN.rnd_jahre */
const DECKEL_PP = 0.5;             /* hoechstens ±0,5 Prozentpunkte ... */
const DECKEL_STREUUNG_ANTEIL = 0.5; /* ... bzw. die halbe Standardabweichung des Satzes, wenn kleiner */

const zahl = (v) => { if (v == null || v === '' || typeof v === 'boolean') return null; if (typeof v === 'object') return zahl(v.mittel ?? v.wert); const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const r4 = (x) => (x == null ? null : Math.round(x * 10000) / 10000);
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
const bwf = (i, n) => { const q = 1 + i / 100; return i <= 0 ? n : (Math.pow(q, n) - 1) / (Math.pow(q, n) * (q - 1)); };

/* Teilmarkt MFH: Mehrfamilien- und Dreifamilienhaeuser (Wohnhaus mit mindestens 3 Einheiten) */
export const istMfhZweig = (zweig) => /^(dreifh|mfh)/.test(String(dekodiere(zweig).art || ''));

/* ── 1 · Einlesen ─────────────────────────────────────────────────────── */
const roh = [];
for (const d of SAATDATEIEN) {
  const arr = JSON.parse(fs.readFileSync(path.join(LIB, 'register', d), 'utf8'));
  for (const s of arr) {
    if (s.kennzahl !== 'liegenschaftszinssatz' || s.vollstaendig === false || !s.formel || s.formel.form !== 'konstante') continue;
    if (String(s.ags || '').length <= 2) continue;   /* Landeswerte sind kein Lernstoff */
    const w = zahl(s.formel.wert); if (w == null) continue;
    const dz = dekodiere(s.zweig);
    if (!/^(dreifh|mfh)/.test(String(dz.art || ''))) continue;
    if (dz.rnd_von != null || dz.rnd_bis != null) continue;   /* RND-Baender: der Ausschuss hat selbst gestaffelt */
    if (Array.isArray(s.korrekturen) && s.korrekturen.length) continue;
    const ma = s.modellansaetze || {};
    const rnd = zahl(ma.restnutzungsdauer_mittel) ?? zahl(ma.rnd_jahre);
    if (rnd == null || rnd <= 0) continue;
    const streu = zahl(s.streuung) ?? zahl(s.belege && s.belege[0] && s.belege[0].standardabweichung);
    roh.push({ gaa: s.gaa_name || String(s.ags).slice(0, 5), land: s.land_code, jahr: Number(s.berichtsjahr) || 0, zweig: s.zweig,
      art: String(dz.art), w, rnd, streu,
      kp: zahl(ma.kaufpreis_eur_qm), miete: zahl(ma.marktmiete_eur_qm) ?? zahl(ma.nettokaltmiete_eur_qm),
      bwk: zahl(ma.bewirtschaftungskosten_quote) });
  }
}
/* je Ausschuss, Zweig, Jahrgang ein Satz (mehrere AGS desselben Ausschusses tragen denselben Satz) */
const einzig = new Map();
for (const r of roh) { const k = r.gaa + '|' + r.zweig + '|' + r.jahr; if (!einzig.has(k)) einzig.set(k, r); }
const rows = [...einzig.values()];
const fam = (r) => (r.art.startsWith('dreifh') ? 'dreifh' : 'mfh');
const grp = (r) => r.land + '|' + r.jahr + '|' + fam(r);   /* Land x Jahrgang x Teilmarkt: Drei- und Mehrfamilienhaus haben verschiedene Niveaus */

/* ── 2 · Steigung innerhalb Land x Jahrgang ──────────────────────────── */
function lerne(daten) {
  const G = new Map();
  for (const r of daten) { const k = grp(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); }
  let sxy = 0, sxx = 0, n = 0, res = [];
  const gm = new Map();
  for (const [k, a] of G) { if (a.length < 3) continue; gm.set(k, { x: mittel(a.map((r) => r.rnd)), y: mittel(a.map((r) => r.w)) }); }
  for (const r of daten) { const m = gm.get(grp(r)); if (!m) continue; sxy += (r.rnd - m.x) * (r.w - m.y); sxx += (r.rnd - m.x) ** 2; n++; }
  const s = sxx > 0 ? sxy / sxx : null;
  for (const r of daten) { const m = gm.get(grp(r)); if (!m || s == null) continue; res.push((r.w - m.y) - s * (r.rnd - m.x)); }
  const sig2 = res.length > gm.size + 1 ? res.reduce((a, e) => a + e * e, 0) / (res.length - gm.size - 1) : null;
  const lern = daten.filter((r) => gm.has(grp(r)));
  return { s, se: (sig2 != null && sxx > 0) ? Math.sqrt(sig2 / sxx) : null, n, gruppen: gm.size,
    rnd_min: lern.length ? Math.min(...lern.map((r) => r.rnd)) : null, rnd_max: lern.length ? Math.max(...lern.map((r) => r.rnd)) : null };
}
const alle = lerne(rows);
const jeArt = { mfh: lerne(rows.filter((r) => r.art.startsWith('mfh'))), dreifh: lerne(rows.filter((r) => r.art.startsWith('dreifh'))) };
const jeLand = {}; for (const L of [...new Set(rows.map((r) => r.land))]) { const x = lerne(rows.filter((r) => r.land === L)); if (x.s != null) jeLand[L] = { s: r4(x.s), n: x.n }; }

/* ── 3 · Gegenprobe Leave-one-Ausschuss-out ─────────────────────────── */
function deckel(streu) { return (streu != null && streu > 0) ? Math.min(DECKEL_PP, DECKEL_STREUUNG_ANTEIL * streu) : DECKEL_PP; }
function anpassen(Y, rndObj, m) {
  const rx = Math.min(m.rnd_max, Math.max(m.rnd_min, rndObj));
  const roh2 = m.s * (rx - Y.rnd); const d = deckel(Y.streu);
  return Y.w + Math.max(-d, Math.min(d, roh2));
}
function kpAus(X, zins) {   /* Ertragswert je m² des Ø-Objekts von X mit dem Zins `zins` */
  const RE = X.miete * 12 * (1 - X.bwk / 100);
  const Vx = bwf(X.w, X.rnd), qx = Math.pow(1 + X.w / 100, -X.rnd);
  const BW = (X.kp - RE * Vx) / qx;   /* Bodenwertanteil, mit dem X sich selbst trifft */
  if (!(BW >= 0)) return null;
  return RE * bwf(zins, X.rnd) + BW * Math.pow(1 + zins / 100, -X.rnd);
}
const gremien = [...new Set(rows.map((r) => r.gaa))];
const ohne = new Map(gremien.map((g) => [g, lerne(rows.filter((r) => r.gaa !== g))]));
const E = { oben: { zU: [], zA: [], kU: [], kA: [], paare: 0, kp_paare: 0 }, unten: { zU: [], zA: [], kU: [], kA: [], paare: 0, kp_paare: 0 } };
for (const X of rows) {
  const m = ohne.get(X.gaa); if (!m || m.s == null) continue;
  for (const Y of rows) {
    if (Y.gaa === X.gaa || Y.land !== X.land || Y.jahr !== X.jahr || Y.zweig !== X.zweig) continue;
    const dr = X.rnd - Y.rnd; if (Math.abs(dr) <= AUSLOESER_JAHRE) continue;
    const e = dr > 0 ? E.oben : E.unten; e.paare++;
    const za = anpassen(Y, X.rnd, m);
    e.zU.push(Math.abs(Y.w - X.w)); e.zA.push(Math.abs(za - X.w));
    if (X.kp && X.miete && X.bwk != null) {
      const kU = kpAus(X, Y.w), kA = kpAus(X, za);
      if (kU != null && kA != null) { e.kp_paare++; e.kU.push(Math.abs(kU / X.kp - 1) * 100); e.kA.push(Math.abs(kA / X.kp - 1) * 100); }
    }
  }
}
const kennz = (e) => ({ paare: e.paare, paare_mit_kaufpreis: e.kp_paare,
  vergleichswert: { unangepasst_median_pct: r2(median(e.kU)), angepasst_median_pct: r2(median(e.kA)), unangepasst_mittel_pct: r2(mittel(e.kU)), angepasst_mittel_pct: r2(mittel(e.kA)),
    anteil_besser_pct: e.kU.length ? Math.round(1000 * e.kA.filter((v, i) => v < e.kU[i] - 1e-9).length / e.kU.length) / 10 : null },
  zins: { unangepasst_median_pp: r4(median(e.zU)), angepasst_median_pp: r4(median(e.zA)), unangepasst_mittel_pp: r4(mittel(e.zU)), angepasst_mittel_pp: r4(mittel(e.zA)) } });
const P = { oben: kennz(E.oben), unten: kennz(E.unten) };
const traegt = (k) => k.paare_mit_kaufpreis >= 20
  && k.vergleichswert.angepasst_median_pct < k.vergleichswert.unangepasst_median_pct
  && k.vergleichswert.angepasst_mittel_pct < k.vergleichswert.unangepasst_mittel_pct
  && !(k.zins.angepasst_median_pp > k.zins.unangepasst_median_pp + 1e-9);
const oben = alle.s > 0 && traegt(P.oben);
const unten = oben && traegt(P.unten);
const eingeschaltet = oben;

/* Kontrolle: Funktionen der Ausschuesse fuer MFH (nur Bericht) */
const amtlich = [
  'NI-Landesmodell MFH: Median Faktor 1,094 fuer 31 -> 52,6 Jahre (≈ +0,012 pp/Jahr bei 2,8 %)',
  'Wiesbaden MFH: 20-29 J. 2,5 %, ab 30 J. 3,0 %', 'Dresden offene Bauweise: 21-35 J. 1,39 %, 36-55 J. 2,78 %',
  'Leipzig Altbau: 25-34 J. 1,4 %, ab 35 J. 2,4 %', 'Sachsen-Anhalt MFH (Regression 1/RND): 2,77 % bei 31 J., 4,37 % bei 49 J.',
];

console.log('LZS-RND-ANPASSUNG MFH ' + new Date().toISOString().slice(0, 10));
console.log('Lernstoff: ' + rows.length + ' Saetze, ' + gremien.length + ' Ausschuesse, ' + alle.gruppen + ' Gruppen Land x Jahr x Teilmarkt, n im Fit ' + alle.n);
console.log('Steigung je Jahr: ' + r4(alle.s) + ' pp (SE ' + r4(alle.se) + ') · mfh ' + r4(jeArt.mfh.s) + ' (n ' + jeArt.mfh.n + ') · dreifh ' + r4(jeArt.dreifh.s) + ' (n ' + jeArt.dreifh.n + ')');
console.log('je Land: ' + Object.entries(jeLand).map(([L, x]) => L + ' ' + x.s + ' (n ' + x.n + ')').join(' · '));
console.log('Lernbereich Ø RND: ' + alle.rnd_min + ' bis ' + alle.rnd_max + ' Jahre');
for (const k of ['oben', 'unten']) {
  const p = P[k];
  console.log('LOAO ' + (k === 'oben' ? 'Objekt LAENGER (>+' : 'Objekt KUERZER (<-') + AUSLOESER_JAHRE + ' J.): Paare ' + p.paare + ', mit Kaufpreis ' + p.paare_mit_kaufpreis
    + ' · Vergleichswert Median ' + p.vergleichswert.unangepasst_median_pct + ' -> ' + p.vergleichswert.angepasst_median_pct + ' %, Mittel '
    + p.vergleichswert.unangepasst_mittel_pct + ' -> ' + p.vergleichswert.angepasst_mittel_pct + ' %, besser in ' + p.vergleichswert.anteil_besser_pct + ' %'
    + ' · Zins Median ' + p.zins.unangepasst_median_pp + ' -> ' + p.zins.angepasst_median_pp + ' pp');
}
console.log('ERGEBNIS: ' + (eingeschaltet ? 'Variante A eingeschaltet, Richtung ' + (unten ? 'beide (symmetrisch)' : 'nur nach oben (laengere RND -> hoeherer Zins)')
  : 'Variante B (Anpassung gemessen nicht besser, Wert bleibt amtlich, Bericht zeigt Spanne)'));

const aus = {
  stand: new Date().toISOString().slice(0, 10),
  version: 'v7440',
  bezeichnung: 'RND-Anpassung des Liegenschaftszinses',
  stufe: 'N',
  kennzeichnung: 'DealPilot-Anpassung an die Restnutzungsdauer (nie amtlich), § 33 ImmoWertV',
  form: 'LZS_angepasst = LZS_amtlich + s * (RND_Objekt (im Lernbereich) - RND_Ø Satz), gedeckelt',
  rechtsgrundlage: '§ 33 ImmoWertV i. V. m. § 9 Abs. 1 Satz 3 („in anderer geeigneter Weise") und Abs. 3 (Dokumentation), ImmoWertA 9.(1) geeignete statistische Methoden, keine Doppelberuecksichtigung (Miete nur Hinweis)',
  eingeschaltet, variante: eingeschaltet ? 'A' : 'B',
  richtung: { nach_oben: oben, nach_unten: unten },
  steigung_pp_je_jahr: r4(alle.s), steigung_se: r4(alle.se),
  steigung_je_teilmarkt: { mfh: r4(jeArt.mfh.s), dreifh: r4(jeArt.dreifh.s) }, steigung_je_land: jeLand,
  lernbereich: { rnd_min: alle.rnd_min, rnd_max: alle.rnd_max },
  ausloeser_jahre: AUSLOESER_JAHRE, deckel_pp: DECKEL_PP, deckel_streuung_anteil: DECKEL_STREUUNG_ANTEIL,
  gilt_fuer: 'Mehrfamilienhaeuser (Zweige mfh*, dreifh*; Objekt mit mindestens 3 Wohneinheiten), Satz form konstante ohne Korrekturen und ohne RND-Band, mit Ø RND der Stichprobe',
  daten: { saetze: rows.length, ausschuesse: gremien.length, gruppen_land_jahr_teilmarkt: alle.gruppen, n_fit: alle.n,
    methode: 'kleinste Quadrate innerhalb Land x Berichtsjahr x Teilmarkt (Drei-, Mehrfamilienhaus; Gruppen mit mindestens 3 Saetzen), je Ausschuss, Zweig, Jahrgang ein Satz' },
  pruefung: { methode: 'Leave-one-Ausschuss-out, Paare desselben Landes, Jahrgangs und Zweigs mit |ΔRND| > Ausloeser; Massstab Vergleichswert (Ø Kaufpreis der Kauffaelle, modellkonform mit Bodenwertanteil des Satzes) und Zins der Stichprobe',
    oben: P.oben, unten: P.unten, regel: 'eingeschaltet je Richtung nur, wenn am Vergleichswert Median UND Mittel besser und am Zins nicht schlechter (mindestens 20 Paare)' },
  amtliche_funktionen_kontrolle: amtlich,
};
if (!TROCKEN) { fs.mkdirSync(path.dirname(ZIEL), { recursive: true }); fs.writeFileSync(ZIEL, JSON.stringify(aus, null, 2) + '\n'); console.log('geschrieben: ' + path.relative(WURZEL, ZIEL)); }
