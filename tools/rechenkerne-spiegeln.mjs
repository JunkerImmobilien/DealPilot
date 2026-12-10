#!/usr/bin/env node
/* tools/rechenkerne-spiegeln.mjs — v1899, erweitert in v1925
 *
 * Macht die Rechenkerne der App fuer das BACKEND lauffaehig, ohne sie zu
 * duplizieren. Seit v1925 sind es FUENF: Dscr, DealKpis, ScoreTier,
 * DealScore und QcHeuristik — also auch der Deal-Score und die Heuristik
 * des Quick-Checks. Wo unten „die beiden Kerne" steht, war v1899 gemeint;
 * die Begruendung gilt unveraendert fuer alle fuenf.
 *
 * ── WARUM ES DIESES WERKZEUG GIBT ────────────────────────────────────────
 *
 * Marcel am 06.10.2026 zum Telegram-Bot:
 *
 *   „den Telegram-Bot, der soll auch nicht seine eigenen so bilden. Also
 *    wenn, dann soll das schon Hand und Fuss haben, was wir da machen."
 *
 * GEMESSEN am selben Tag: `agentWerkzeuge.js objekt_schnellblick` rechnete
 * Bruttomietrendite, Kaufpreisfaktor und Kapitaldienst mit eigenen Formeln.
 * Sie trafen zufaellig dieselben Zahlen wie `DealKpis.compute()` — aber
 * „zufaellig dieselben" ist kein Zustand, den man pflegen kann. CLAUDE.md
 * sagt dazu:
 *
 *   > DSCR  -> window.Dscr.compute()
 *   > KPI   -> DealKpis.compute()
 *   > Rechenkerne — nie duplizieren
 *
 * Das Problem: `frontend/` liegt NICHT im Backend-Image. Der Build-Kontext
 * ist `./backend` (docker-compose.prod.yml), und der Dockerfile kopiert
 * `src`, `templates`, `migrations`, `seed-data` und `scripts` — kein
 * Frontend. Ein `require('../../frontend/js/deal-kpis.js')` laeuft lokal
 * und stirbt im Container.
 *
 * ── WIE ES ARBEITET ──────────────────────────────────────────────────────
 *
 * Derselbe Weg, den `tools/frontend-konstanten.mjs` seit v1794 fuer die
 * DATEN geht — hier fuer den CODE:
 *
 *   1. Die beiden Kerne werden WOERTLICH nach
 *      `backend/src/generated/rechenkerne/` gespiegelt. Kein Umschreiben,
 *      keine Portierung, kein zweiter Dialekt: es ist Byte fuer Byte
 *      dieselbe Datei. `COPY src ./src` nimmt sie damit ins Image mit.
 *   2. Daneben entsteht `_pruefsummen.json` mit einer SHA-256 je Quelle.
 *      `--pruefen` vergleicht sie gegen das Frontend und gibt RC=1 zurueck,
 *      wenn jemand einen Kern geaendert hat, ohne zu spiegeln.
 *
 *   > Eine Kopie von Hand ist eine zweite Quelle, die beim ersten
 *   > Nachpflegen auseinanderlaeuft. Eine gespiegelte Datei mit Pruefsumme
 *   > ist eine ABLEITUNG: sie ist entweder aktuell oder sie meldet sich.
 *
 * Geladen wird die Spiegelung von `backend/src/services/rechenkerne.js` —
 * in einem vm-Kontext mit einem `window`, weil die Kerne Browser-Module
 * sind (`window.Dscr = (function(){...})()`). Beide fassen kein DOM an;
 * nachgemessen, nicht angenommen.
 *
 * Aufruf:  node tools/rechenkerne-spiegeln.mjs [--pruefen]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, '..');
const FE = path.join(WURZEL, 'frontend', 'js');
const ZIEL = path.join(WURZEL, 'backend', 'src', 'generated', 'rechenkerne');
const LADER = path.join(WURZEL, 'backend', 'src', 'services', 'rechenkerne.js');

/* ── Die Ladereihenfolge, und warum sie so ist ───────────────────────────
 *   dscr-engine   zuerst — deal-kpis.js ruft `window.Dscr`
 *   score-tiers   vor dealscore — computeFromKpis() liest `window.ScoreTier`
 *   qc-heuristik  zuletzt, sie haengt an nichts
 *
 * v1925: dazugekommen sind score-tiers.js, dealscore.js und
 * qc-heuristik.js. `dealscore.js` ist dabei der Sonderfall — sie fuehrt
 * unter dem Rechenkern noch 600 Zeilen Anzeigecode, und deren letzter
 * Block liest beim Laden `document.readyState`. Der Stub dafuer steht in
 * `backend/src/services/rechenkerne.js` und NUR dort. */
const KERNE = [
  { datei: 'dscr-engine.js', global: 'Dscr' },
  /* v3215 · W-17: weitere Darlehen - deal-kpis.js liest window.DpDarlehenWeitere */
  { datei: 'darlehen-weitere.js', global: 'DpDarlehenWeitere' },
  { datei: 'deal-kpis.js', global: 'DealKpis' },
  { datei: 'score-tiers.js', global: 'ScoreTier' },
  { datei: 'dealscore.js', global: 'DealScore' },
  { datei: 'qc-heuristik.js', global: 'QcHeuristik' },
  /* v6030 · Investor Deal Score in zwei Teilen (Investment, Finanzierung) fuer den Claude-Connector:
     DealScore2._zweiScores() teilt die am Objekt gespeicherten Kategorien (_ds2_categories) auf, wie
     Seitenleiste, Portfolio-Cockpit (dashboard.js _zweiJeObjekt) und Investment-Case-PDF. Nach score-tiers.js
     (dscrDeckel, stufe). Die Konfiguration bekommt der Kern als Parameter (services/rechenkerne.js ds2Konfig). */
  { datei: 'dealscore2.js', global: 'DealScore2' },
  /* ═══ v2071 · DER RND-KERN GEHT MIT INS IMAGE ═══════════════════════
     Marcel, 10.10.2026: „wir haben ja den Rechenkern fuer
     Restnutzungsdauergutachten … dass wir dort Sachen reingeben koennen
     und Sachen wieder zurueckbekommen, dass wir dafuer auch zwei
     Schnittstellen machen."

     Ohne Spiegelung geht das nicht: `frontend/` liegt nicht im
     Backend-Image, und eine Schnittstelle, die den Kern nicht erreicht,
     muesste ihn nachbauen - genau die Dopplung, vor der der Kopf dieser
     Datei warnt. Am 07.10.2026 urteilte der Telegram-Bot deshalb anders
     als die App, und zwar lautlos.

     Die Reihenfolge zaehlt: `rnd-gnd-table.js` stellt
     `DealPilotRND_GND` und wird von `calcAll` fuer die
     Gesamtnutzungsdauer gelesen - erst die Tabelle, dann der Rechner. */
  /* v3660 · Rangfolge der Modernisierungspunkte (eigene Angabe, Exposé/Bilder,
     Rueckfall nach Alter/Energieklasse) - VOR rnd-calc.js, dessen
     mapDealPilotObject() sie fragt. Zusaetzlich ins mb-Backend (MB_SPIEGEL). */
  { datei: 'modernisierung-herkunft.js', global: 'DpModernisierung' },
  { datei: 'rnd-gnd-table.js', global: 'DealPilotRND_GND' },
  { datei: 'rnd-calc.js', global: 'DealPilotRND' },
  /* v5130 · KK6 · Eigennutzer-Check (Marcel 26.11.2026): Notar/Grundbuch-Tabelle zuerst, dann der Kern,
     der sie als DealPilotGnotkg liest. Der Kern liest keine Einstellungen. */
  { datei: 'gnotkg.js', global: 'DealPilotGnotkg' },
  { datei: 'eigennutzer-kern.js', global: 'DpEigennutzerKern' },
  /* v6090 · Quick-Check-Auswertung fuer den Claude-Connector (services/mcp/quickcheck.js), Marcel 04.12.2026: „die komplette
     Auswertung, wie wir sie im Quick-Check haben“. Ampel-Schwellen (schwellen.js get() mit dem Profil als Parameter des
     Fensters), Vorgabe der Lageklassen (lage-profil.js VORGABE), Score-Weg (qc-score-weg.js), Mietregeln
     (mietpotenzial-kern.js) und die aus quickcheck-app.html herausgeloeste Auswertung (qc-auswertung.js), zuletzt. */
  { datei: 'schwellen.js', global: 'DealPilotSchwellen' },
  { datei: 'lage-profil.js', global: 'DealPilotLageProfil' },
  { datei: 'qc-score-weg.js', global: 'DpQcScore' },
  { datei: 'mietpotenzial-kern.js', global: 'DpMietpotenzial' },
  { datei: 'qc-auswertung.js', global: 'QcAuswertung' },
  /* v6200 · Datenaufbereitung des Profi-Marktberichts (aus marktbericht-profi.js herausgeloest) fuer die Ansicht
     marktbericht_anzeigen im Claude-Connector: dieselben Zahlen und Texte wie das PDF. Haengt an nichts. */
  { datei: 'marktbericht-profi-daten.js', global: 'DpProfiDaten' },
  /* v6410 · Verkauf und Exit im Claude-Connector (services/mcp/objektfragen.js), Marcel 07.12.2026: „Dass man für jedes Objekt alle
     Fragen stellen kann.“ Zehnjahresfrist und privates Veräußerungsgeschäft (§ 23 EStG) aus DEM Kern, den calc.js für den Exit
     und der Überführungsrechner nutzen: frist23, afaBisStichtag, paragraph23, steuer23. Reine Funktionen, hängt an nichts. */
  { datei: 'ueberfuehrung-kern.js', global: 'DealPilotUeberfuehrungKern' },
  /* v6440 · Die Suche der Hilfe (Pilot auf F1 und hilfe_suchen im Connector), Marcel 07.12.2026: „ja, auch den Pilot anpassen“.
     EIN Kern für beide, die Daten bekommt er als Parameter (services/hilfeSuche.js bzw. pilot-eins.js). Hängt an nichts. */
  { datei: 'hilfe-suche-kern.js', global: 'DpHilfeSuche' },
  /* v7120 · Grobeinschätzung mehrerer Anzeigen im Connector (services/mcp/grob.js), Marcel 08.12.2026: „Gerechnet mit den Angaben
     der Anzeige und deinen Vorgaben“. Fehlt der Anzeige das Hausgeld bzw. die Bewirtschaftung, schätzt der Quick-Check der App sie
     (quickcheck-app.html autoHg und nulSetzen): Hausgeld der Wohnung nach Baujahr (hausgeld-engine.js), Bewirtschaftung eines Hauses
     und Anteil nicht umlagefähig nach ImmoWertV Anlage 3 (bwk-profil.js). Dieselben Dateien, das Profil des Kontos kommt als
     Parameter des Fensters (services/rechenkerne.js bewirtschaftungWieQuickCheck). */
  { datei: 'hausgeld-engine.js', global: 'Hausgeld' },
  { datei: 'bwk-profil.js', global: 'DealPilotBwkProfil' }
];

/* v6090 · Reine DATEN neben den Kernen: die Landesverordnungen zu Kappungsgrenze und Mietpreisbremse, die der Quick-Check
   aus js/data/kappungsgrenzen.json laedt (DpMietpotenzial.kappungAus/mietpreisbremseAus bekommen sie als Parameter).
   Woertlich kopiert, mit Pruefsumme im Manifest (daten). */
const DATEN = [{ datei: 'data/kappungsgrenzen.json', ziel: 'kappungsgrenzen.json' },
  /* v7260 · Sonderumlagen-Kette für den Connector (services/mcp/sonderumlageKette.js): dieselben Module wie im Objekt-Import
     (DokumentImport.sonderumlagenAus → DpSonderumlage.uebernehmen → #weg_su), wörtlich, in einer Sandbox wie tools/sonderumlage-pruefen.mjs */
  { datei: 'dokument-import.js', ziel: 'dokument-import.js' }, { datei: 'sonderumlage.js', ziel: 'sonderumlage.js' }];

const nurPruefen = process.argv.includes('--pruefen');

/* v3660 · Das mb-Backend-Image enthaelt weder frontend/ noch backend/ - es bekommt die
   Rangfolge der Modernisierungspunkte als woertliche .cjs-Kopie (ESM-Paket, require ueber
   createRequire in lib/rnd-einheitlich.js). Dieselbe Pruefsumme wie die Quelle. */
const MB_SPIEGEL = [
  { datei: 'modernisierung-herkunft.js',
    ziel: path.join(WURZEL, 'marktbericht', 'backend', 'src', 'lib', 'generated', 'modernisierung-herkunft.cjs') }
];

function summe(datei) {
  return crypto.createHash('sha256').update(fs.readFileSync(datei)).digest('hex');
}

/* ── Der Funktionslauf geht durch das ECHTE Lademodul ────────────────────
 *
 * Hier stand bis v1922 ein eigener vm-Kontext mit eigenem window-Stub.
 * Das war eine zweite Verdrahtung: der Pruefer konnte gruen werden, waehrend
 * `services/rechenkerne.js` an einem fehlenden `document` scheiterte — er
 * hat sich selbst gemessen, nicht die Maschine.
 *
 * Jetzt wird die Spiegelung geschrieben und DANACH ueber dasselbe Modul
 * geladen, das der Backend-Prozess benutzt. Faellt dabei etwas aus, bricht
 * das Werkzeug mit RC=1 ab und sagt es — die Quelle aendern und erneut
 * laufen lassen.
 *
 * Die Sollwerte sind von Hand nachrechenbar. */
function ladenUndPruefen() {
  const require = createRequire(import.meta.url);
  delete require.cache[require.resolve(LADER)];
  const rk = require(LADER);

  if (!rk.vorhanden()) {
    throw new Error(rk.herkunft().fehler || 'rechenkerne.js meldet die Kerne als nicht vorhanden');
  }

  /* DSCR: Miete 12.000, Zins 6.500, Tilgung 3.500 -> Kapitaldienst 10.000,
     brutto 12.000/10.000 = 1,2. */
  const d = rk.dscr({ nkm_j: 12000, ze_j: 0, zins_j: 6500, tilg_j: 3500, bwk_cf: 1800 });
  if (d.kd !== 10000) throw new Error('Dscr.compute: Kapitaldienst ' + d.kd + ', erwartet 10000');
  if (Math.abs(d.brutto - 1.2) > 1e-9) throw new Error('Dscr.compute: brutto ' + d.brutto);

  /* KPI: 200.000 Kaufpreis, 1.000 Miete -> bmy 6 %; 180.000 zu 4+2 % -> 10.800. */
  const k = rk.kpis({ kp: 200000, nkm: 1000, d1: 180000, d1z: 4, d1t: 2 });
  if (Math.abs(k.bmy - 6) > 1e-9) throw new Error('DealKpis.compute: bmy ' + k.bmy);
  if (Math.abs(k.rate_j - 10800) > 1e-9) throw new Error('DealKpis.compute: rate_j ' + k.rate_j);

  /* v3215 · W-17: ein weiteres Darlehen 50.000 zu 3+2 % -> Rate +2.500, Summe 230.000. */
  const k3 = rk.kpis({ kp: 200000, nkm: 1000, d1: 180000, d1z: 4, d1t: 2, darlehen_weitere: [{ betrag: 50000, zins: 3, tilg: 2 }] });
  if (Math.abs(k3.rate_j - 13300) > 1e-9) throw new Error('DealKpis.compute mit weiteren Darlehen: rate_j ' + k3.rate_j);
  if (k3.d_total !== 230000) throw new Error('DealKpis.compute mit weiteren Darlehen: d_total ' + k3.d_total);

  /* STUFE: die Kette aus CLAUDE.md, an jeder Schwelle einmal angefasst. */
  [[85, 'Sehr gut'], [84.9, 'Gut'], [70, 'Gut'], [69.9, 'Solide'], [50, 'Solide'],
   [49.9, 'Schwach'], [35, 'Schwach'], [34.9, 'Kritisch'], [0, 'Kritisch']]
    .forEach(([s, wort]) => {
      const g = rk.stufe(s);
      if (g.wort !== wort) throw new Error('ScoreTier.stufe(' + s + '): ' + g.wort + ', erwartet ' + wort);
    });

  /* SCORE: von Hand nachgerechnet mit den Default-Gewichten (balanced,
     30/25/15/15/15) — das ist auch die Lage ohne localStorage.
       cashflow   50 + 200/4            = 100
       rendite    (5 - 2) * 33,33       = 99,99
       ltv        (110 - 80) * 2,5      = 75
       risiko     DSCR 1,5              = 100
       potenzial  30 + min(60, 10 * 3)  = 60   (mstg 1,5 gibt keinen Zuschlag)
       Summe      30 + 24,9975 + 11,25 + 15 + 9 = 90,2475 -> 90 */
  const s = rk.score({ kp: 200000, cf_m: 200, nmy: 5, ltv: 80, dscr: 1.5, wp_kpi: 20000, mstg: 1.5 });
  if (s.score !== 90) throw new Error('DealScore.computeFromKpis: score ' + s.score + ', erwartet 90');
  if (s.label !== 'Sehr gut') throw new Error('DealScore.computeFromKpis: label ' + s.label);
  if (!Array.isArray(s.breakdown) || s.breakdown.length !== 5) {
    throw new Error('DealScore.computeFromKpis: breakdown hat ' + (s.breakdown || []).length + ' Teile, erwartet 5');
  }

  /* HEURISTIK: derselbe Deal. Score 90 liegt ueber 75 -> KAUFEN, und die
     Einschaetzung meldet bei diesen Zahlen nichts Auffaelliges. */
  const h = rk.heuristik({ score: 90, kp: 200000, nkm: 1000, bmr: 6, nmr: 5,
    cfMon: 200, dscr: 1.5, ltv: 80, ekr: 5, bewirtPctNkm: 20 });
  if (!h.empfehlung || h.empfehlung.verdict !== 'KAUFEN') {
    throw new Error('QcHeuristik: verdict ' + (h.empfehlung && h.empfehlung.verdict) + ', erwartet KAUFEN');
  }
  if (h.empfehlung.text.indexOf('<strong>') >= 0) {
    throw new Error('QcHeuristik: der Text traegt ohne Betonungsfunktion HTML');
  }
  if (!Array.isArray(h.einschaetzung) || !h.einschaetzung.length) {
    throw new Error('QcHeuristik: keine Einschaetzung');
  }

  /* Und die Gegenprobe, dass die Heuristik ueberhaupt umschaltet. */
  const h2 = rk.heuristik({ score: 30, kp: 200000, nkm: 500, bmr: 3, nmr: 1.5,
    cfMon: -400, dscr: 0.8, ltv: 100, ekr: 0, bewirtPctNkm: 40 });
  if (!h2.empfehlung || h2.empfehlung.verdict !== 'PASS') {
    throw new Error('QcHeuristik: verdict ' + (h2.empfehlung && h2.empfehlung.verdict) + ', erwartet PASS');
  }

  /* v7375 · Marktdurchschnitt nach Abschlag (DpMietpotenzial.marktQmObjekt), mit dem der Connector markt_qm bildet wie die
     App: 8,26 €/m², Stufe mittel 10 % (keine Bremse, keine Kappung 15 %) -> 7,43. Ohne Stufen null, nie die volle Marktmiete. */
  const Km = rk.qcKerne().DpMietpotenzial;
  if (!Km || typeof Km.marktQmObjekt !== 'function') throw new Error('DpMietpotenzial.marktQmObjekt fehlt im Backend-Spiegel');
  const cfgT = { stufen: { angespannt: 22, mittel: 10, entspannt: 5 } };
  const mq = Km.marktQmObjekt((f) => ({ ds2_marktmiete: 8.26, baujahr: 1972 })[f], { cfg: cfgT, kapp_daten: null, ags: '05758012' });
  if (mq !== 7.43) throw new Error('DpMietpotenzial.marktQmObjekt: ' + mq + ', erwartet 7.43');
  if (Km.marktQmObjekt((f) => ({ ds2_marktmiete: 8.26 })[f], { cfg: null }) !== null) throw new Error('DpMietpotenzial.marktQmObjekt: ohne Stufen erwartet null');
}

const quellen = {};
const summen = {};
for (const k of KERNE) {
  const p = path.join(FE, k.datei);
  if (!fs.existsSync(p)) {
    console.error('Quelle fehlt: ' + path.relative(WURZEL, p));
    process.exit(1);
  }
  quellen[k.datei] = fs.readFileSync(p, 'utf8');
  summen[k.datei] = summe(p);
}

const MANIFEST = path.join(ZIEL, '_pruefsummen.json');

/* ── v1925 · DIE PRUEFUNG LIEF VORHER AUF DEM FRONTEND, NICHT AUF DEM BILD
 *
 * Hier stand `ladenUndPruefen(quellen)` VOR dem Schreiben — gepruefft
 * wurden also die Frontend-Dateien im Speicher, nie die Datei, die
 * nachher im Image liegt. Solange woertlich gespiegelt wird, ist das
 * dasselbe; sobald beim Schreiben etwas schiefgeht (Kodierung, halber
 * Lauf), ist es das nicht mehr.
 *
 *   > Ein Pruefer, der eine andere Datei liest als die Maschine, misst
 *   > sich selbst.
 *
 * Jetzt wird erst geschrieben, dann ueber `services/rechenkerne.js`
 * geladen und gerechnet. */
function pruefenOderAbbrechen() {
  try {
    ladenUndPruefen();
  } catch (e) {
    console.error('Die Kerne laufen im Backend nicht: ' + e.message);
    process.exit(1);
  }
}

if (nurPruefen) {
  if (!fs.existsSync(MANIFEST)) {
    console.error('Es gibt noch keine Spiegelung — einmal ohne --pruefen laufen lassen.');
    process.exit(1);
  }
  const alt = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  let abweichung = 0;
  for (const k of KERNE) {
    const a = (alt.quellen || {})[k.datei];
    if (a !== summen[k.datei]) {
      console.error('ABWEICHUNG ' + k.datei + ': Frontend ' + summen[k.datei].slice(0, 16)
        + ', Spiegel ' + String(a).slice(0, 16));
      abweichung++;
    }
    const sp = path.join(ZIEL, k.datei);
    if (!fs.existsSync(sp) || summe(sp) !== summen[k.datei]) {
      console.error('ABWEICHUNG ' + k.datei + ': die gespiegelte Datei passt nicht zur Quelle');
      abweichung++;
    }
  }
  for (const d of DATEN) {
    const z = path.join(ZIEL, d.ziel);
    if (!fs.existsSync(z) || summe(z) !== summe(path.join(FE, d.datei)) || (alt.daten || {})[d.datei] !== summe(path.join(FE, d.datei))) {
      console.error('ABWEICHUNG Daten ' + d.datei + ': der Spiegel passt nicht zur Quelle');
      abweichung++;
    }
  }
  for (const m of MB_SPIEGEL) {
    if (!fs.existsSync(m.ziel) || summe(m.ziel) !== summe(path.join(FE, m.datei))) {
      console.error('ABWEICHUNG mb-Backend ' + path.relative(WURZEL, m.ziel) + ': passt nicht zu frontend/js/' + m.datei);
      abweichung++;
    }
  }
  /* Eine Datei im Manifest, die gar kein Kern mehr ist, waere eine Leiche
     im Image — und eine, die FEHLT, ist der eigentliche Fall: wer einen
     Kern dazunimmt und nicht spiegelt, soll es hier erfahren. */
  const reihe = Array.isArray(alt.reihenfolge) ? alt.reihenfolge : [];
  const soll = KERNE.map((k) => k.datei).join(',');
  if (reihe.join(',') !== soll) {
    console.error('ABWEICHUNG Reihenfolge: Spiegel [' + reihe.join(', ') + '], erwartet ['
      + KERNE.map((k) => k.datei).join(', ') + ']');
    abweichung++;
  }
  if (abweichung) {
    console.error('\n' + abweichung + ' Abweichung(en) — node tools/rechenkerne-spiegeln.mjs');
    process.exit(1);
  }
  pruefenOderAbbrechen();
  console.log('Spiegelung aktuell (' + KERNE.length + ' Kerne): '
    + KERNE.map((k) => k.global).join(', '));
  process.exit(0);
}

fs.mkdirSync(ZIEL, { recursive: true });
for (const k of KERNE) fs.writeFileSync(path.join(ZIEL, k.datei), quellen[k.datei], 'utf8');
const datenSummen = {};
for (const d of DATEN) { fs.copyFileSync(path.join(FE, d.datei), path.join(ZIEL, d.ziel)); datenSummen[d.datei] = summe(path.join(FE, d.datei)); }
for (const m of MB_SPIEGEL) {
  fs.mkdirSync(path.dirname(m.ziel), { recursive: true });
  fs.writeFileSync(m.ziel, quellen[m.datei], 'utf8');
  console.log('Gespiegelt ins mb-Backend: ' + path.relative(WURZEL, m.ziel));
}
fs.writeFileSync(MANIFEST, JSON.stringify({
  erzeugt_am: new Date().toISOString(),
  hinweis: 'Woertliche Spiegelung von frontend/js/ — NICHT hier bearbeiten. '
         + 'Quelle aendern, dann: node tools/rechenkerne-spiegeln.mjs',
  reihenfolge: KERNE.map((k) => k.datei),
  quellen: summen,
  daten: datenSummen
}, null, 1) + '\n', 'utf8');
pruefenOderAbbrechen();
console.log('Gespiegelt nach ' + path.relative(WURZEL, ZIEL) + ': '
  + KERNE.map((k) => k.datei).join(', '));
console.log('Durch services/rechenkerne.js geladen und nachgerechnet: '
  + KERNE.map((k) => k.global).join(', '));
