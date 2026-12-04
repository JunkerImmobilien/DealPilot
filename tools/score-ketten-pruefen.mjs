/* ══════════════════════════════════════════════════════════════════════
   score-ketten-pruefen.mjs   (v1950)

   WOZU: CLAUDE.md sagt „Die Kette steht an EINER Stelle: js/score-tiers.js".
   Tatsaechlich gibt es FUENF Stellen - eine davon ist eine woertliche
   SPIEGELUNG, die anderen sind echte Kopien:

     frontend/js/score-tiers.js            die Quelle (Haupt-App, Quick-Check)
     frontend/marktbericht-app/app.js      eigenes Dokument, Rueckfall fuers PDF
     backend/src/generated/
       rechenkerne/score-tiers.js          WOERTLICHE Spiegelung (v1899),
                                           erzeugt von
                                           tools/rechenkerne-spiegeln.mjs
     backend/src/services/
       telegramDialogService.js            Rueckfall, falls die Spiegelung fehlt
     frontend/landing/dealcheck-glanz.js   Freigabe-Stempel der Deal-Check-Karte
                                           (dc-kompakt-1), Text je Stufe
     marktbericht/frontend/app.js          statische Wurzel des mb-Backends;
                                           heute von aussen NICHT erreichbar,
                                           aber im Image und hinter
                                           express.static - sie wird live,
                                           sobald jemand dorthin routet

   Das Backend-Image kopiert `frontend/` NICHT (backend/Dockerfile holt nur
   src, templates, migrations, seed-data, scripts). Ein gemeinsames Modul zur
   Laufzeit gibt es ohne Bauschritt also nicht. **Kopien sind erlaubt,
   solange sie nachweisbar gleich sind** - und das ist der Zweck hier.

   WIE: jede Kette wird aus ihrer ECHTEN Datei geholt, nicht nachgebaut.
   - score-tiers.js wird geladen (es exportiert seit v1950 auch nach node)
   - die drei anderen Funktionen werden als QUELLTEXT ausgeschnitten und
     ausgefuehrt; der Schnitt wird gezaehlt, ein Fehlschnitt bricht ab.
     Gemessen wird jeweils der RUECKFALL, also der Pfad ohne
     window.ScoreTier - der Pfad MIT der Kette ist trivial richtig, der
     ohne sie ist der, der im PDF auch ohne das Blatt drucken muss.

   Der Lauf nennt seine DECKUNG. Ein Pruefer, der nicht sagt, wie viel er
   gemessen hat, kann gruen werden, ohne etwas angesehen zu haben - so hat
   der Gold-Audit einmal 6 statt 181 Dateien gelesen.
   ══════════════════════════════════════════════════════════════════════ */
import fs from 'fs';
import vm from 'vm';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const rot = (t) => '\x1b[31m' + t + '\x1b[0m';
const gruen = (t) => '\x1b[32m' + t + '\x1b[0m';

/* ── Quelle 1 · score-tiers.js, echt geladen ─────────────────────────── */
const ScoreTier = require('../frontend/js/score-tiers.js');
if (typeof ScoreTier.stufe !== 'function') {
  console.error(rot('ABBRUCH: score-tiers.js exportiert kein stufe().'));
  process.exit(1);
}

/* ── Quelle 2 · _scoreTier aus der Marktbericht-App ──────────────────── */
/* Ausgeschnitten statt nachgebaut. Gemessen wird der RUECKFALL (ohne
   window.ScoreTier) - der Pfad MIT der Kette ist trivial richtig, der ohne
   sie ist der, der im PDF auch ohne das Blatt drucken muss. */
const mbQuelle = fs.readFileSync(new URL('../frontend/marktbericht-app/app.js', import.meta.url), 'utf8');
const mbTreffer = mbQuelle.match(/function _scoreTier\(s\)\s*\{[\s\S]*?\n\}/g) || [];
if (mbTreffer.length !== 1) {
  console.error(rot('ABBRUCH: _scoreTier ' + mbTreffer.length + 'x gefunden, erwartet 1x.'));
  process.exit(1);
}
const mbCtx = { window: {} };              /* kein ScoreTier -> Rueckfall */
vm.createContext(mbCtx);
vm.runInContext(mbTreffer[0] + '; this.__f = _scoreTier;', mbCtx);
const mbStufe = mbCtx.__f;

/* ── Quelle 3 · _scoreTier aus der statischen mb-Wurzel ──────────────── */
/* Dieselbe Funktion, andere Datei. Sie wird heute von aussen nicht
   ausgeliefert (gemessen: jeder Pfad faellt auf die index.html durch),
   steht aber im mb-Backend-Image hinter express.static. Deshalb wird sie
   mitgeprueft statt mitgeschleppt. */
const mbAltQuelle = fs.readFileSync(new URL('../marktbericht/frontend/app.js', import.meta.url), 'utf8');
const mbAltTreffer = mbAltQuelle.match(/function _scoreTier\(s\)\s*\{[\s\S]*?\n\}/g) || [];
if (mbAltTreffer.length !== 1) {
  console.error(rot('ABBRUCH: _scoreTier in marktbericht/frontend/app.js ' + mbAltTreffer.length + 'x gefunden, erwartet 1x.'));
  process.exit(1);
}
const mbAltCtx = { window: undefined };
vm.createContext(mbAltCtx);
vm.runInContext(mbAltTreffer[0] + '; this.__f = _scoreTier;', mbAltCtx);
const mbAltStufe = mbAltCtx.__f;

/* ── Quelle 4 · die WOERTLICHE Spiegelung ins Backend-Image ──────────── */
/* v1955: Sie fehlte hier - und war genau deshalb seit v1950 veraltet
   (2781 statt 4962 Bytes). Ein Pruefer, der die Spiegelung nicht kennt,
   wird gruen, waehrend das Image mit einem alten Kern laeuft. */
let spiegelStufe = null, spiegelHinweis = '';
try {
  const sp = require('../backend/src/generated/rechenkerne/score-tiers.js');
  if (sp && typeof sp.stufe === 'function') spiegelStufe = sp.stufe;
  else spiegelHinweis = 'Spiegelung exportiert kein stufe()';
} catch (e) { spiegelHinweis = 'Spiegelung nicht ladbar: ' + e.message; }
if (!spiegelStufe) {
  console.error(rot('ABBRUCH: ' + spiegelHinweis + '  ->  node tools/rechenkerne-spiegeln.mjs'));
  process.exit(1);
}

/* ── Quelle 5 · stufeZu aus dem Telegram-Dienst ──────────────────────── */
/* Die Datei verlangt ../db/pool und ./openaiService - ein require wuerde
   eine Datenbankverbindung aufbauen. Deshalb nur die Funktion, ebenfalls
   ausgeschnitten und gezaehlt. */
const botQuelle = fs.readFileSync(new URL('../backend/src/services/telegramDialogService.js', import.meta.url), 'utf8');
const botTreffer = botQuelle.match(/function stufeZu\(score\)\s*\{[\s\S]*?\n\}/g) || [];
if (botTreffer.length !== 1) {
  console.error(rot('ABBRUCH: stufeZu ' + botTreffer.length + 'x gefunden, erwartet 1x.'));
  process.exit(1);
}
const botCtx = {};
vm.createContext(botCtx);
vm.runInContext(botTreffer[0] + '; this.__f = stufeZu;', botCtx);
const botStufe = botCtx.__f;

/* ── Vergleich ───────────────────────────────────────────────────────── */
let gemessen = 0, fehler = 0;
const abw = [];

for (let s = 0; s <= 100; s++) {
  const soll = ScoreTier.stufe(s);
  const mb = mbStufe(s);
  const mbAlt = mbAltStufe(s);
  const bot = botStufe(s);
  gemessen++;
  if (mb !== soll.wort) { fehler++; abw.push('  Score ' + s + ': Marktbericht "' + mb + '" statt "' + soll.wort + '"'); }
  if (mbAlt !== soll.wort) { fehler++; abw.push('  Score ' + s + ': mb-Wurzel "' + mbAlt + '" statt "' + soll.wort + '"'); }
  if (bot !== soll.versal) { fehler++; abw.push('  Score ' + s + ': Bot "' + bot + '" statt "' + soll.versal + '"'); }
  /* v1955: die Spiegelung muss WORT UND VERSAL treffen - sie ist dieselbe
     Datei, nicht nur dieselbe Kette. Weicht sie ab, ist sie veraltet. */
  const sp = spiegelStufe(s);
  if (sp.wort !== soll.wort || sp.versal !== soll.versal) {
    fehler++; abw.push('  Score ' + s + ': Spiegelung "' + sp.wort + '/' + sp.versal
      + '" statt "' + soll.wort + '/' + soll.versal + '" - rechenkerne-spiegeln.mjs laufen lassen');
  }
}

/* Die Grenzen ausdruecklich, beide Seiten - ein Vergleich ueber 0..100 in
   Einerschritten trifft 85 und 84, aber nicht 84.9 */
const grenzen = [-1, 0, 34, 34.9, 35, 49.9, 50, 69.9, 70, 84.9, 85, 100, 101];
for (const s of grenzen) {
  const soll = ScoreTier.stufe(s);
  const mb = mbStufe(s), mbAlt = mbAltStufe(s), bot = botStufe(s);
  gemessen++;
  if (s >= 0 && mb !== soll.wort) { fehler++; abw.push('  Grenze ' + s + ': Marktbericht "' + mb + '" statt "' + soll.wort + '"'); }
  if (s >= 0 && mbAlt !== soll.wort) { fehler++; abw.push('  Grenze ' + s + ': mb-Wurzel "' + mbAlt + '" statt "' + soll.wort + '"'); }
  if (s >= 0 && bot !== soll.versal) { fehler++; abw.push('  Grenze ' + s + ': Bot "' + bot + '" statt "' + soll.versal + '"'); }
}

/* Abwesenheit: null/undefined darf nicht als 0 durchrutschen */
const leerSoll = ScoreTier.stufe(null).wort;
gemessen++;
if (leerSoll !== '–') { fehler++; abw.push('  score-tiers.js: stufe(null) ergibt "' + leerSoll + '", erwartet einen Gedankenstrich'); }
if (botStufe(null) !== null) { fehler++; abw.push('  Bot: stufeZu(null) ergibt "' + botStufe(null) + '", erwartet null'); }

console.log('');
console.log('Quellen: 5 (score-tiers.js, die Spiegelung ins Backend-Image, zwei Marktbericht-Fassungen, telegramDialogService.js)');
console.log('DECKUNG: ' + gemessen + ' Vergleichspunkte (0..100 plus 13 Grenzen plus Abwesenheit)');
console.log('');
console.log('Die Kette aus score-tiers.js:');
for (const s of [92, 78, 60, 40, 12]) {
  const t = ScoreTier.stufe(s);
  console.log('  ' + String(s).padStart(3) + '  ' + t.wort.padEnd(10) + t.versal.padEnd(10) + t.farbe);
}
console.log('');

/* ── v2232 · Urteil (qc-heuristik) gegen Stufe (score-tiers) ─────────────
   Marcel 14.10.2026: „Urteil und Stufe … das muss passen." Der ECHTE Kern
   wird geladen und für jeden Score 0..100 gefragt; erwartet wird je Stufe
   das Urteil, das zu ihr gehört. */
{
  const hq = fs.readFileSync(new URL('../frontend/js/qc-heuristik.js', import.meta.url), 'utf8');
  const ctx = { window: {}, console };
  vm.createContext(ctx); vm.runInContext(hq, ctx);
  const H = ctx.window.QcHeuristik || ctx.QcHeuristik;
  const ERLAUBT = { 'Sehr gut': ['KAUFEN'], 'Gut': ['KAUFEN'], 'Solide': ['VERHANDELN', 'PRUEFEN'], 'Schwach': ['KRITISCH'], 'Kritisch': ['PASS'] };
  let urteile = 0;
  for (let s = 0; s <= 100; s++) {
    const st = ScoreTier.stufe(s).wort;
    const e = H.empfehlung({ score: s, kp: 200000, nkm: 900, bmr: 5.4, cfMon: 50, dscr: 1.2 }, (x) => x);
    urteile++; gemessen++;
    if ((ERLAUBT[st] || []).indexOf(e.verdict) < 0) { fehler++; abw.push('  Urteil ' + s + ': Stufe ' + st + ' aber ' + e.verdict); }
  }
  console.log('  Urteil gegen Stufe: ' + urteile + ' Scores geprüft');
}

/* ── dc-kompakt-1 · Freigabe-Stempel der Landing (dealcheck-glanz.js) ──────
   Marcel 04.12.2026: bei 53 Punkten stand „Freigabe erteilt“ auf der Karte
   (score >= 50). Der Stempel folgt jetzt der Stufe. Geschnitten werden die
   Tabelle FREIGABE und freigabe() aus der ECHTEN Datei, gemessen beide Pfade:
   mit window.ScoreTier (so läuft die Seite) und ohne (Rückfall). Erwartet je
   Stufe genau ein Text und eine Farbe der Farbkette (gut = top/green,
   gold = gold, pruef = rot). „Freigabe erteilt“ nur bei Sehr gut. */
const SOLL_FREIGABE = {
  'Sehr gut': ['Freigabe erteilt', 'gut'], 'Gut': ['Freigabe mit Hinweisen', 'gut'],
  'Solide': ['Prüfen und verhandeln', 'gold'], 'Schwach': ['Nur mit Nachbesserung', 'pruef'], 'Kritisch': ['Keine Freigabe', 'pruef']
};
let freigabePunkte = 0;
{
  const gq = fs.readFileSync(new URL('../frontend/landing/dealcheck-glanz.js', import.meta.url), 'utf8');
  const tab = gq.match(/var FREIGABE = \{[\s\S]*?\n  \};/g) || [];
  const fn = gq.match(/function freigabe\(score\) \{[\s\S]*?\n  \}/g) || [];
  if (tab.length !== 1 || fn.length !== 1) {
    console.error(rot('ABBRUCH: dealcheck-glanz.js FREIGABE ' + tab.length + 'x, freigabe() ' + fn.length + 'x gefunden, erwartet je 1x.'));
    process.exit(1);
  }
  const pfade = [['mit ScoreTier', { window: { ScoreTier } }], ['Rückfall', { window: {} }]];
  for (const [name, ctx] of pfade) {
    vm.createContext(ctx);
    vm.runInContext(tab[0] + '\n' + fn[0] + '; this.__f = freigabe;', ctx);
    const f = ctx.__f;
    for (const s of [...Array.from({ length: 101 }, (_, i) => i), ...grenzen.filter((g) => g >= 0 && g <= 100)]) {
      const soll = ScoreTier.stufe(s), erw = SOLL_FREIGABE[soll.wort], ist = f(s);
      freigabePunkte++; gemessen++;
      if (!ist || ist.wort !== soll.wort || ist.text !== erw[0] || ist.ton !== erw[1]) {
        fehler++; abw.push('  Stempel (' + name + ') ' + s + ': ' + (ist ? ist.wort + ' / ' + ist.text + ' / ' + ist.ton : 'nichts') + ' statt ' + soll.wort + ' / ' + erw[0] + ' / ' + erw[1]);
      }
      if (ist && ist.text === 'Freigabe erteilt' && soll.wort !== 'Sehr gut') { fehler++; abw.push('  Stempel (' + name + ') ' + s + ': „Freigabe erteilt“ bei ' + soll.wort); }
    }
    freigabePunkte++; gemessen++;
    if (f(null) !== null) { fehler++; abw.push('  Stempel (' + name + '): freigabe(null) ergibt einen Stempel, erwartet keinen'); }
  }
  console.log('  Freigabe-Stempel (landing/dealcheck-glanz.js): ' + freigabePunkte + ' Punkte geprüft, beide Pfade');
}

if (fehler) {
  console.log(rot(fehler + ' ABWEICHUNGEN:'));
  console.log(abw.slice(0, 20).join('\n'));
  if (abw.length > 20) console.log('  … und ' + (abw.length - 20) + ' weitere');
  process.exit(1);
}
console.log(gruen('ALLE FUENF STELLEN GLEICH, URTEIL UND FREIGABE-STEMPEL PASSEN (' + gemessen + ' Punkte)'));
