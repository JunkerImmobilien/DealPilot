#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════════
 * tools/landing-startbahn-daten.mjs · landing-start-2 (10.12.2026)
 *
 * Marcel 10.12.2026 (freigegeben): der Abschnitt „Leg alles hin. DealPilot liest jede Seite“ auf der Startseite zeigt
 * dasselbe Beispiel wie das Investment-PDF darunter (Westerallee 146, Bielefeld, Score 72 Gut, +844 €, DSCR 1,52).
 *
 * Erzeugt frontend/landing/landing-startbahn-beispiel.js aus dem Beispielobjekt des Staging-Beispielkontos
 * (beispiel@landing-beispiel.dealpilot.test, angelegt mit tools/landing-beispiel-konto.js). NUR LESEND:
 *   - data._ds2_categories   die beim Speichern gerechnete Score-Aufschlüsselung (24 Kennzahlen mit Wert)
 *   - data._ds2_score        der gespeicherte Investor Deal Score
 *   - user_settings.browser_vorgaben.keys.dp_dealscore2_preset   das Score-Profil des Kontos („lage“)
 *   - die Objektfelder, aus denen die Zettel ihre Zahlen nehmen (kp, wfl, nkm, d1 …)
 *
 * Die Kennzahlwerte gehen unverändert als deal in DealScore2.compute() mit dem Profil des Kontos. Bevor die Datei
 * geschrieben wird, rechnet dieses Werkzeug genau das mit dem echten Kern (frontend/js/dealscore2.js im vm) und
 * vergleicht jede der 24 Kennzahlen (Wert und Punkte), jede Kategorie und den Score mit dem Gespeicherten.
 * Eine Abweichung bricht ab, es wird nichts geschrieben.
 *
 * Aufruf:  node tools/landing-startbahn-daten.mjs            schreibt die Datei (RC 0)
 *          node tools/landing-startbahn-daten.mjs --pruefen  schreibt nichts, RC 1 wenn die Datei veraltet ist
 * ══════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ZIEL = path.join(ROOT, 'frontend', 'landing', 'landing-startbahn-beispiel.js');
const STAGING = 'root@116.203.214.11';
const EMAIL = 'beispiel@landing-beispiel.dealpilot.test';
const PRUEFEN = process.argv.includes('--pruefen');

/* ── 1 · Lesen (Staging, nur SELECT) ─────────────────────────────────── */
const SQL = "SELECT json_build_object('id', o.id, 'data', o.data, 'preset', "
  + "(SELECT wert->'keys'->>'dp_dealscore2_preset' FROM user_settings s WHERE s.user_id = u.id AND s.schluessel = 'browser_vorgaben')) "
  + "FROM objects o JOIN users u ON u.id = o.user_id WHERE u.email = '" + EMAIL + "' AND o.data->>'kuerzel' = 'BEISPIEL' "
  + 'ORDER BY o.created_at LIMIT 1';
const roh = execFileSync('ssh', ['-o', 'BatchMode=yes', STAGING,
  'docker exec -i dealpilot-postgres psql -U dealpilot -d dealpilot_db -At'], { input: SQL, encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
if (!roh) { console.error('Beispielobjekt nicht gefunden (Konto ' + EMAIL + ')'); process.exit(2); }
const Q = JSON.parse(roh);
const d = Q.data || {};
const cats = d._ds2_categories;
const profil = Q.preset || 'standard';
if (!cats) { console.error('_ds2_categories fehlt am Beispielobjekt'); process.exit(2); }

const zahl = (v) => { if (v == null || v === '') return null; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const kz = {};
for (const k of Object.keys(cats)) for (const b of cats[k].breakdown || []) kz[b.key] = b;
const wert = (k) => { if (!kz[k] || !kz[k].applied) { console.error('Kennzahl ' + k + ' fehlt in _ds2_categories'); process.exit(2); } return kz[k].value; };

/* ── 2 · deal aus den gespeicherten Werten ───────────────────────────────
   Direkt: alle Kennzahlen, die der Kern unverändert übernimmt. Abgeleitet (der Kern bildet sie aus zwei Feldern):
   Ist-/Marktmiete und Mietsteigerung aus Ist- und Marktmiete je m², Faktor vs. Markt aus eigenem und Marktfaktor.
   Ist-Miete und eigener Faktor wie die App (dealscore2-ui.js: nkm / wfl, kp / (nkm × 12)), die Gegenstücke so, dass
   der gespeicherte Quotient herauskommt. */
const kp = zahl(d.kp), nkm = zahl(d.nkm), wfl = zahl(d.wfl), d1 = zahl(d.d1);
const ist = nkm / wfl, eigF = kp / (nkm * 12);
const deal = {
  bruttorendite: wert('bruttorendite'), nettorendite: wert('nettorendite'), cashflowMonatlich: wert('cashflow'), cashOnCash: wert('cashOnCash'),
  darlehen: d1, dscr: wert('dscr'), ltv: wert('ltv'), zinsSatz: wert('zins'), tilgung: wert('tilgung'), eigenkapitalQuote: wert('eigenkapitalbedarf'),
  leerstandPct: wert('leerstand'), instandhaltungPctNkm: wert('instandhaltung'), zustand: wert('baujahr'), energieKlasse: wert('energie'),
  mietausfallRisiko: wert('mietausfall'), qualitaetSterne: wert('qualitaet'),
  istMieteEurQm: ist, marktmieteEurQm: ist * 100 / wert('marktVsIst'), mietwachstumPct: wert('mietwachstum'),
  bevoelkerung: wert('bevoelkerung'), nachfrage: wert('nachfrage'), mikrolage: wert('mikrolage'),
  eigenerFaktor: eigF, marktFaktor: eigF / wert('kaufpreisFaktor'), wertsteigerung: wert('wertsteigerung'), entwicklungsmoeglichkeiten: wert('entwicklungs')
};

/* ── 3 · Gegenrechnung mit dem echten Kern ──────────────────────────── */
const JS = path.join(ROOT, 'frontend', 'js');
const f = { console }; f.window = f; f.self = f; f.globalThis = f;
f.document = { readyState: 'complete', getElementById: () => null, querySelector: () => null, addEventListener() {}, body: null };
f.setTimeout = () => 0; f.clearTimeout = () => {};
const ctx = vm.createContext(f); ctx.global = ctx;
for (const n of ['score-tiers.js', 'dealscore2.js']) new vm.Script(fs.readFileSync(path.join(JS, n), 'utf8'), { filename: n }).runInContext(ctx);
const DS2 = ctx.DealScore2;
const cfg = DS2.getPresetConfig(profil);
const r = DS2.compute(JSON.parse(JSON.stringify(deal)), cfg);
const fehler = [];
const nah = (a, b) => (typeof a === 'number' && typeof b === 'number') ? Math.abs(a - b) < 1e-6 : a === b;
let n = 0;
for (const k of Object.keys(cats)) {
  const neu = r.categories[k];
  if (!nah(neu.score, cats[k].score)) fehler.push('Kategorie ' + k + ': ' + neu.score + ' statt ' + cats[k].score);
  for (const b of cats[k].breakdown) {
    const x = neu.breakdown.find((y) => y.key === b.key);
    n++;
    if (!x || !nah(x.value, b.value) || !nah(x.points, b.points)) fehler.push(k + '.' + b.key + ': ' + (x && x.value) + '/' + (x && x.points) + ' statt ' + b.value + '/' + b.points);
  }
}
const gespeichert = zahl(d._ds2_score);
if (r.score !== gespeichert) fehler.push('Score ' + r.score + ' statt gespeichert ' + gespeichert);
if (n !== 24 || r.availableKpis !== 24) fehler.push('Kennzahlen ' + n + ' / ' + r.availableKpis + ' statt 24');
const stufe = ctx.ScoreTier.stufe(r.score);
console.log('Profil ' + profil + ' · Gewichte ' + JSON.stringify(cfg.weights));
console.log('Kern: Score ' + r.score + ' ' + stufe.wort + ' · ' + r.availableKpis + '/' + r.totalKpis + ' Kennzahlen · gespeichert ' + gespeichert
  + ' · Cashflow ' + deal.cashflowMonatlich.toFixed(2) + ' € · DSCR ' + deal.dscr.toFixed(4));
if (fehler.length) { console.error('ABWEICHUNG, nichts geschrieben:\n  ' + fehler.join('\n  ')); process.exit(1); }

/* ── 4 · Zettel-Zahlen aus denselben Objektfeldern ──────────────────── */
const ze = zahl(d.ze) || 0, d1z = zahl(d.d1z), d1t = zahl(d.d1t);
const objekt = {
  anschrift: [d.str, d.hnr].filter(Boolean).join(' ') + ', ' + [d.plz, d.ort].filter(Boolean).join(' '),
  objektart: d.objart, einheiten: zahl(d.einheiten), wfl, baujahr: d.baujahr, kp, nkm, ze, garagen: zahl(d.garagen),
  mikrolage: d.mikrolage, leerstand: zahl(d.leerstand), mietausfall_eur: zahl(d.mietausfall),
  d1, d1z, d1t, d1_bindj: zahl(d.d1_bindj), rate_m: Math.round(d1 * (d1z + d1t) / 100 / 12 * 100) / 100,
  hg_ul: zahl(d.hg_ul), hg_nul: zahl(d.hg_nul), weg_r: zahl(d.weg_r), mietstg: zahl(d.mietstg),
  marktmiete_qm: deal.marktmieteEurQm, marktfaktor: deal.marktFaktor
};

const kopf = '/* landing-startbahn-beispiel.js · ERZEUGT von tools/landing-startbahn-daten.mjs, nicht von Hand ändern.\n'
  + '   Herkunft: Staging-Beispielkonto ' + EMAIL + ', Objekt ' + Q.id + ' (Kürzel BEISPIEL, ' + objekt.anschrift + '),\n'
  + '   gespeicherte Score-Aufschlüsselung _ds2_categories (24 Kennzahlen) und Score-Profil „' + profil + '“ des Kontos.\n'
  + '   Gegengerechnet mit dem echten Kern (dealscore2.js): Score ' + r.score + ' ' + stufe.wort + ', jede Kennzahl gleich.\n'
  + '   Dasselbe Objekt wie das Investment-PDF medien/beispiele/beispiel-investment-case.pdf. */\n';
const B = {
  profil, profilName: ((DS2.getPresets() || []).find((x) => x.key === profil) || {}).label || profil, score: r.score, wort: stufe.wort, gewichte: cfg.weights,
  kategorien: Object.fromEntries(Object.keys(cats).map((k) => [k, Math.round(cats[k].score)])),
  deal, objekt
};
const inhalt = kopf + 'window.DP_STARTBAHN_BEISPIEL = ' + JSON.stringify(B, null, 1) + ';\n';
const alt = fs.existsSync(ZIEL) ? fs.readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n') : '';   /* git unter Windows checkt mit CRLF aus */
if (PRUEFEN) {
  if (alt !== inhalt) { console.error('landing-startbahn-beispiel.js ist veraltet: node tools/landing-startbahn-daten.mjs'); process.exit(1); }
  console.log('aktuell'); process.exit(0);
}
fs.writeFileSync(ZIEL, inhalt);
console.log((alt === inhalt ? 'unverändert ' : 'geschrieben ') + path.relative(ROOT, ZIEL));
