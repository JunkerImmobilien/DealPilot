'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * rechenkerne.js — v1899, erweitert in v1925
 *
 * DIE RECHENKERNE DER APP, IM BACKEND NUTZBAR. Kein zweiter Rechenkern.
 *
 * Seit v1925 sind es FUENF (siehe den Block weiter unten). Der Abschnitt
 * „WARUM" darunter stammt von v1899 und sprach noch von zwei — die
 * Begruendung gilt unveraendert, die Zahl nicht mehr.
 *
 * ── WARUM ──────────────────────────────────────────────────────────────────
 *
 * Marcel am 06.10.2026: „den Telegram-Bot, der soll auch nicht seine eigenen
 * so bilden. Also wenn, dann soll das schon Hand und Fuss haben, was wir da
 * machen."
 *
 * CLAUDE.md fuehrt vier Kerne und einen Satz dazu: „Rechenkerne — nie
 * duplizieren." Davon leben hier zwei:
 *
 *     DSCR  ->  Dscr.compute()        (frontend/js/dscr-engine.js)
 *     KPI   ->  DealKpis.compute()    (frontend/js/deal-kpis.js)
 *
 * Beide sind reine Funktionen ohne DOM-Zugriff — nachgemessen, nicht
 * angenommen: der Ladevorgang setzt `window.Dscr` bzw. `window.DealKpis`
 * und fasst sonst nichts an.
 *
 * ── WARUM NICHT DIREKT AUS frontend/ ──────────────────────────────────────
 *
 * Weil `frontend/` nicht im Backend-Image liegt. Der Build-Kontext ist
 * `./backend`, der Dockerfile kopiert `src`, `templates`, `migrations`,
 * `seed-data`, `scripts` — kein Frontend. Ein Pfad nach `../../frontend`
 * laeuft auf dem Entwicklerrechner und stirbt im Container; genau die
 * Sorte Fehler, die erst in Produktion auffaellt.
 *
 * Deshalb liegen die beiden Dateien WOERTLICH gespiegelt unter
 * `src/generated/rechenkerne/` — erzeugt von
 * `tools/rechenkerne-spiegeln.mjs`, mit einer SHA-256 je Quelle. Wer einen
 * Kern aendert und nicht spiegelt, bekommt von
 * `node tools/rechenkerne-spiegeln.mjs --pruefen` RC=1.
 *
 *   > Die gespiegelten Dateien werden NICHT bearbeitet. Wer dort etwas
 *   > aendert, baut genau das zweite Gehirn, das dieses Modul verhindern
 *   > soll — und die Pruefsumme sagt es beim naechsten Lauf.
 *
 * ── v1925 · HIER STAND „ES RECHNET KEINEN SCORE" ──────────────────────────
 *
 * Das war richtig beschrieben und falsch begruendet. Der Satz lautete:
 *
 *   > Es rechnet keinen Score. DealPilot-Score und Investor Deal Score
 *   > entstehen im Browser (`dealscore.js`, `dealscore2.js`) und werden am
 *   > Objekt gespeichert; das Backend liest sie.
 *
 * Marcel am 06.10.2026:
 *
 *   „ich moechte mit meinem Telegram-Bot, dass wir auch, wenn wir den
 *    Quick-Check machen, dass dann natuerlich der Deal-Score berechnet
 *    wird und dann auch die Bewertung der Heuristik mit angegeben wird."
 *
 * Der Grund, den der alte Satz nannte, war „eine zweite Rechnung waere
 * eine zweite Meinung" — und das stimmt. Nur folgt daraus nicht, dass das
 * Backend keinen Score rechnen darf, sondern dass es ihn nicht ANDERS
 * rechnen darf. Genau dafuer ist die Spiegelung da. Sie fuehrt jetzt:
 *
 *     DSCR       ->  Dscr.compute()                  (dscr-engine.js)
 *     KPI        ->  DealKpis.compute()              (deal-kpis.js)
 *     Stufe      ->  ScoreTier.stufe()               (score-tiers.js)
 *     Score      ->  DealScore.computeFromKpis()     (dealscore.js)
 *     Heuristik  ->  QcHeuristik.bewerten()          (qc-heuristik.js)
 *
 * Das sind alle vier Kerne, die CLAUDE.md unter „Rechenkerne — nie
 * duplizieren" fuehrt, bis auf den Sachwertfaktor (der hat einen eigenen
 * Weg ueber `lib/gutachterausschuss.js`). Der Investor Deal Score (DS2)
 * bleibt aussen vor: sein Datenmodell ist ein eigenes (Lage, Zustand,
 * Energieklasse), und er wird am Objekt gespeichert — der Bot liest ihn.
 *
 * ── WAS `dealscore.js` BEIM LADEN ANFASST (gemessen, nicht angenommen) ────
 *
 * `dscr-engine.js`, `deal-kpis.js`, `score-tiers.js` und `qc-heuristik.js`
 * sind reine Module: sie setzen ihr Global und fassen sonst nichts an.
 * `dealscore.js` ist es NICHT — in derselben Datei steht unter dem
 * Rechenkern die UI der Score-Karte, und ihr letzter Block liest beim
 * Laden `document.readyState` und ruft `setTimeout`. Ohne Stub stirbt die
 * Datei mit einer ReferenceError, bevor `DealScore` existiert.
 *
 *   > Die Aufteilung von `dealscore.js` in Kern und UI waere die saubere
 *   > Antwort. Sie ist hier aber nicht die vorsichtige: die Datei haengt
 *   > an 900 Zeilen Anzeigecode, und ein Schnitt daran ist ein eigenes
 *   > Paket. Ein kleiner, BENANNTER Stub ist ehrlicher als ein Umbau, den
 *   > niemand bestellt hat.
 *
 * Der Stub kann genau so viel, wie gemessen gebraucht wird, und keinen
 * Deut mehr — `getElementById` gibt immer `null`, `setTimeout` tut nichts.
 * Damit laeuft der Anzeigecode ins Leere, statt irgendetwas zu tun.
 * `localStorage` fehlt bewusst: `_getActivePreset()` faengt den Zugriff ab
 * und faellt auf `balanced` zurueck — also auf dieselben Gewichte, die
 * jeder Browser ohne gespeicherte Wahl benutzt.
 * ═══════════════════════════════════════════════════════════════════════════ */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DIR = path.join(__dirname, '..', 'generated', 'rechenkerne');
const MANIFEST = path.join(DIR, '_pruefsummen.json');

/* ── Wer wird gebraucht, und wie heisst er im Fenster ────────────────────
 * Die Reihenfolge steht im Manifest (score-tiers VOR dealscore, dscr VOR
 * deal-kpis); diese Liste sagt nur, was danach erreichbar sein MUSS. Eine
 * Spiegelung, die einen Kern nicht liefert, ist kaputt und sagt es. */
const GEBRAUCHT = [
  ['Dscr', 'compute'],
  ['DpDarlehenWeitere', 'anfang'],   /* v3215 · W-17, vor deal-kpis */
  ['DealKpis', 'compute'],
  ['ScoreTier', 'stufe'],
  ['DealScore', 'computeFromKpis'],
  ['QcHeuristik', 'bewerten'],
  ['DealScore2', '_zweiScores'],   /* v6030 · Investment- und Finanzierungs-Score */
  ['DpQcScore', 'rechne'], ['DpMietpotenzial', 'zulaessig'], ['DealPilotSchwellen', 'get'], ['QcAuswertung', 'bewertung'],   /* v6090 · Quick-Check-Auswertung */
  ['DpProfiDaten', 'bericht'],   /* v6200 · Datenaufbereitung des Profi-Marktberichts */
  ['DealPilotUeberfuehrungKern', 'paragraph23'],   /* v6410 · § 23 EStG für Verkauf und Exit im Connector */
  ['DpHilfeSuche', 'erstelle'],   /* v6440 · die Suche der Hilfe, dieselbe wie im Piloten (services/hilfeSuche.js) */
  ['Hausgeld', 'estimate'], ['DealPilotBwkProfil', 'vorschlag'],   /* v7120 · Bewirtschaftung wie der Quick-Check der App (services/mcp/grob.js) */
  /* v2071 — der RND-Kern. `DealPilotRND_GND` stellt die
     Gesamtnutzungsdauer-Tabelle und muss VOR `DealPilotRND` stehen. */
  ['DpModernisierung', 'bestimmen'],   /* v3660 · vor rnd-calc.js */
  ['DealPilotRND_GND', 'getDefault'],
  ['DealPilotRND', 'calcAll'],
];

/* ── Der Stub, und zwar nur hier ─────────────────────────────────────────
 * `tools/rechenkerne-spiegeln.mjs` prueft ueber DIESES Modul, damit es den
 * Stub nicht ein zweites Mal gibt. Ein Pruefwerkzeug mit eigener
 * Verdrahtung misst sich selbst, nicht die Maschine. */
function fensterStub() {
  const fenster = { console };
  fenster.window = fenster;
  fenster.self = fenster;
  fenster.globalThis = fenster;
  /* Gemessen gebraucht von dealscore.js beim Laden — und keinen Deut mehr. */
  fenster.document = {
    readyState: 'complete',
    getElementById: function () { return null; },
    querySelector: function () { return null; },
    addEventListener: function () {},
    body: null,
  };
  fenster.setTimeout = function () { return 0; };
  fenster.clearTimeout = function () {};
  return fenster;
}

let _kerne = null;
let _fehler = null;

function _laden() {
  if (_kerne || _fehler) return;
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
    const reihe = Array.isArray(manifest.reihenfolge) ? manifest.reihenfolge : [];
    if (!reihe.length) throw new Error('_pruefsummen.json fuehrt keine reihenfolge');

    const ctx = vm.createContext(fensterStub());
    ctx.global = ctx;

    for (const datei of reihe) {
      const quelle = fs.readFileSync(path.join(DIR, datei), 'utf8');
      new vm.Script(quelle, { filename: 'rechenkerne/' + datei }).runInContext(ctx);
    }
    for (const [name, fn] of GEBRAUCHT) {
      if (!ctx[name] || typeof ctx[name][fn] !== 'function') {
        throw new Error(name + '.' + fn + '() nicht erreichbar');
      }
    }
    _kerne = {
      Dscr: ctx.Dscr, DealKpis: ctx.DealKpis, DpDarlehenWeitere: ctx.DpDarlehenWeitere /* v3215 */, ScoreTier: ctx.ScoreTier,
      DealScore: ctx.DealScore, QcHeuristik: ctx.QcHeuristik,
      /* v2071 - der RND-Kern. Die Dateien wurden ueber `reihenfolge` schon
         geladen und `GEBRAUCHT` hat sie geprueft; hier fehlten sie nur in
         der Weitergabe. Eine Liste, die an zwei Stellen gefuehrt wird,
         laeuft genau so auseinander. */
      DealPilotRND: ctx.DealPilotRND, DealPilotRND_GND: ctx.DealPilotRND_GND,
      DpModernisierung: ctx.DpModernisierung,   /* v3660 */
      DealScore2: ctx.DealScore2, _ctx: ctx,   /* v6030 */
      QcAuswertung: ctx.QcAuswertung, DpMietpotenzial: ctx.DpMietpotenzial, DealPilotSchwellen: ctx.DealPilotSchwellen,   /* v6090 */
      DealPilotLageProfil: ctx.DealPilotLageProfil, DpQcScore: ctx.DpQcScore,
      DpProfiDaten: ctx.DpProfiDaten,   /* v6200 */
      manifest: manifest
    };
  } catch (e) {
    /* KEIN stiller Rueckfall auf eigene Formeln. Wer hier scheitert, soll
       es merken — eine zweite Rechnung waere schlimmer als keine. */
    _fehler = new Error('Rechenkerne nicht ladbar (' + e.message
      + ') — node tools/rechenkerne-spiegeln.mjs');
  }
}

/** true, wenn die Kerne bereitstehen. Ruft keine Ausnahme hervor. */
function vorhanden() {
  _laden();
  return !!_kerne;
}

/** Wirft, wenn die Spiegelung fehlt oder kaputt ist. */
function _oder_wirf() {
  _laden();
  if (_fehler) throw _fehler;
  return _kerne;
}

/** DealKpis.compute() der App — dieselbe Datei, dieselben Zahlen. */
function kpis(eingabe) {
  return _oder_wirf().DealKpis.compute(eingabe || {});
}

/** v3006b · DealKpis.gebaeudeAhk() der App - Gebaeude-AHK mit anteiligen Nebenkosten, ohne Inventar. */
function gebaeudeAhk(eingabe) {
  return _oder_wirf().DealKpis.gebaeudeAhk(eingabe || {});
}

/** v3006c · DealKpis.grestBasis() der App - Kaufpreis ohne ausgewiesenes Inventar. */
function grestBasis(kp, inventar) {
  return _oder_wirf().DealKpis.grestBasis(kp, inventar);
}

/** v3215 · W-17 · DpDarlehenWeitere der App: die weiteren Darlehen eines
 *  gespeicherten Objekts. ausObjekt(d) = Summen ab Kauf { n, betrag, rate_m,
 *  zins_j, tilg_j, liste }, lesen(raw) = bereinigte Liste. Keine eigene Formel. */
function weitereDarlehen(daten) {
  return _oder_wirf().DpDarlehenWeitere.ausObjekt(daten || {});
}
function weitereDarlehenListe(raw) {
  return _oder_wirf().DpDarlehenWeitere.lesen(raw);
}
function weitereDarlehenRate(e) {
  return _oder_wirf().DpDarlehenWeitere.rateM(e);
}

/* ═══ v6030 · INVESTOR DEAL SCORE IN ZWEI TEILEN ═══════════════════════
 * DealScore2._zweiScores(cats, cfg, deal) der App teilt die GESPEICHERTEN Kategorien
 * (_ds2_categories) in Investment- und Finanzierungs-Score, wie dashboard.js _zweiJeObjekt
 * (Portfolio-Cockpit) und calc.js (Seitenleiste, v5730). Der Kern liest keine Einstellungen:
 * die Konfiguration baut ds2Konfig() aus den Vorgaben des Kontos (user_settings
 * browser_vorgaben, dieselben Schluessel wie localStorage im Browser), mit genau der
 * loadConfig() der App, der dafuer fuer DIESEN einen Aufruf ein Speicher aus diesen
 * Schluesseln gereicht wird (synchron, danach entfernt). */
function ds2Konfig(keys) {
  const k = _oder_wirf();
  const ctx = k._ctx, map = keys && typeof keys === 'object' ? keys : {};
  const alt = Object.prototype.hasOwnProperty.call(ctx, 'localStorage') ? ctx.localStorage : undefined;
  ctx.localStorage = { getItem: (x) => (map[x] == null ? null : String(map[x])), setItem() {}, removeItem() {} };
  try { return k.DealScore2.loadConfig(); }
  finally { if (alt === undefined) delete ctx.localStorage; else ctx.localStorage = alt; }
}
function zweiScores(cats, cfg, deal, gesamtOhne) {
  return _oder_wirf().DealScore2._zweiScores(cats, cfg, deal || {}, gesamtOhne);
}
function dscrAusGespeichert(daten) {
  const D = _oder_wirf().Dscr;
  return typeof D.ausGespeichert === 'function' ? D.ausGespeichert(daten || {}) : null;
}

/** Dscr.compute() der App. */
function dscr(eingabe) {
  return _oder_wirf().Dscr.compute(eingabe || {});
}

/* ═══ v2071 · DER RND-KERN ALS DIENST ═══════════════════════════════════
 * `DealPilotRND.calcAll()` der App - derselbe Kern, der im RND-Wizard
 * laeuft. Er rechnet sechs Verfahren (linear, Vogels, Ross, Parabel,
 * Punktraster nach Anlage 2, technisch) und gibt `final_rnd` plus die
 * Einzelergebnisse zurueck.
 *
 *   > Er wird hier NICHT nachgebaut. Eine zweite Rechnung waere genau
 *   > der Fehler vom 07.10.2026: der Bot urteilte anders als die App,
 *   > und niemand sah es.
 */
function rnd(eingabe) {
  return _oder_wirf().DealPilotRND.calcAll(eingabe || {});
}

/** Ein DealPilot-Datensatz wird zur RND-Eingabe. Dieselbe Abbildung,
 *  die der Wizard benutzt - so kommt aus `objekte[].daten` des Exports
 *  direkt eine gueltige Eingabe. */
function rndAusObjekt(daten) {
  return _oder_wirf().DealPilotRND.mapDealPilotObject(daten || {});
}

/** Der AfA-Vergleich: was eine kuerzere Restnutzungsdauer steuerlich
 *  bringt. Erwartet { gebaeudeanteil, rnd, grenzsteuersatz,
 *  standardAfaSatz, gutachterkosten, abzinsung }. */
/* hp-rnd-1 (v7490) · der Kern selbst und die GND-Tabelle, fuer services/homepageRnd.js (Spanne und
   Punkte der Homepage rechnen mit DIESEM Kern, keinem zweiten). */
function rndKern() { return _oder_wirf().DealPilotRND; }
function rndGndTabelle() { return _oder_wirf().DealPilotRND_GND; }

function rndAfaVergleich(eingabe) {
  return _oder_wirf().DealPilotRND.calcAfaVergleich(eingabe || {});
}

/** DealScore.computeFromKpis() der App — der DealPilot-Score, 0 bis 100.
 *  Erwartet { kp, cf_m, nmy, ltv, dscr, wp_kpi, mstg } und gibt
 *  { score, color, label, breakdown[], interpretation, weights }. */
function score(kennzahlen) {
  return _oder_wirf().DealScore.computeFromKpis(kennzahlen || {});
}

/** v3289 · DealScore.gewichteAus() der App - die fuenf Score-Gewichte aus den
 *  Vorgaben eines Kontos ({ preset, eigen, weights } wie in browser_vorgaben).
 *  Das Ergebnis geht als `gewichte` an score(); der Kern liest nie Einstellungen. */
function scoreGewichte(vorgaben) {
  return _oder_wirf().DealScore.gewichteAus(vorgaben || {});
}

/** ScoreTier.stufe() der App — { wort, versal, farbe } zu einem Score.
 *  Die Kette aus CLAUDE.md: 85 / 70 / 50 / 35. */
function stufe(wert) {
  return _oder_wirf().ScoreTier.stufe(wert);
}

/** QcHeuristik.bewerten() der App — Einschaetzung und Kaufempfehlung des
 *  Quick-Checks. Ohne Betonungsfunktion kommt nackter Text, also das, was
 *  in einen Chat gehoert. */
function heuristik(eingabe) {
  return _oder_wirf().QcHeuristik.bewerten(eingabe || {});
}

/** v1936 · Ein einzelner Teil der Heuristik — `stufensatz`,
 *  `kennzahlenAmpel`, `kategorien`, `zielKaufpreis`.
 *
 *  Marcel am 07.10.2026: „beim Quickcheck geben wir doch immer diese
 *  Heuristik aus … Das muss doch da vollumfaenglich stehen."
 *
 *  Ein eigener Export je Teil waere die vierte, fuenfte, sechste
 *  Durchreichung derselben Sorte — und jede neue Funktion in
 *  `qc-heuristik.js` braeuchte hier wieder eine. Deshalb EIN Zugang mit
 *  Namen, und eine Liste, die sagt, was erlaubt ist: ein freier
 *  Namenszugriff waere eine Tuer in jedes Modulinnere. */
const HEURISTIK_TEILE = ['stufensatz', 'kennzahlenAmpel', 'kategorien', 'zielKaufpreis',
  /* v1939 · Der Angebotsabschlag und die schwaechste Groesse. Die Sperre
     hat beim ersten Lauf gegriffen und `marktwertBereinigt` abgewiesen —
     so soll sie sich verhalten: eine Freigabeliste, die man vergisst zu
     pflegen, faellt beim Pruefer auf und nicht beim Kunden. */
  'marktwertBereinigt', 'schwaechstePunkte', 'abschlagFuer'];
function heuristikTeil(name, ...argumente) {
  if (HEURISTIK_TEILE.indexOf(name) < 0) {
    throw new Error('QcHeuristik.' + name + '() ist nicht freigegeben — '
      + 'erlaubt sind: ' + HEURISTIK_TEILE.join(', '));
  }
  const q = _oder_wirf().QcHeuristik;
  if (typeof q[name] !== 'function') {
    throw new Error('QcHeuristik.' + name + '() fehlt in der Spiegelung — '
      + 'node tools/rechenkerne-spiegeln.mjs');
  }
  return q[name].apply(q, argumente);
}

/** v6090 · Die Kerne der Quick-Check-Auswertung (services/mcp/quickcheck.js): QcAuswertung mit DpQcScore, DpMietpotenzial,
 *  QcHeuristik, DpModernisierung und die Landesverordnungen (kappungsgrenzen.json, wörtlich gespiegelt). */
let _kappD = null;
function qcKerne() {
  const k = _oder_wirf();
  if (!_kappD) _kappD = JSON.parse(fs.readFileSync(path.join(DIR, 'kappungsgrenzen.json'), 'utf8'));
  return { QcAuswertung: k.QcAuswertung, DpMietpotenzial: k.DpMietpotenzial, QcHeuristik: k.QcHeuristik, DpModernisierung: k.DpModernisierung,
    ScoreTier: k.ScoreTier, DealScore: k.DealScore, DealPilotGnotkg: k._ctx.DealPilotGnotkg, kappDaten: _kappD, lageVorgabe: (k.DealPilotLageProfil && k.DealPilotLageProfil.VORGABE) || null };
}
/** v6090 · DealPilotSchwellen.get() der App mit dem Investmentprofil des Kontos als Parameter des Fensters. Synchron,
 *  das Profil haengt nur für diesen einen Aufruf am Fenster (der Kern liest nie selbst eine Einstellung). */
function schwellenAus(investment) {
  const k = _oder_wirf(), ctx = k._ctx, ip = investment || {};
  ctx.DealPilotInvestmentProfile = { get: function (key) { return ip[key]; } };
  try { return k.DealPilotSchwellen.get(); } finally { delete ctx.DealPilotInvestmentProfile; }
}

/** v6200 · Die Datenaufbereitung des Profi-Marktberichts (js/marktbericht-profi-daten.js, gespiegelt): DpProfiDaten.bericht(p, md, opt)
 *  liefert dieselben Zahlen und Texte, aus denen marktbericht-profi.js das PDF baut. Für services/mcp/marktbericht.js. */
function profiDaten() { return _oder_wirf().DpProfiDaten; }

/** v7120 · Hausgeld bzw. Bewirtschaftung und Anteil nicht umlagefähig, wie der Quick-Check der App sie vorbelegt, wenn die Angabe fehlt
 *  (quickcheck-app.html autoHg und apply/nulSetzen): Haus (MFH, EFH, ZFH, DHH, RH) über DealPilotBwkProfil.vorschlag (ImmoWertV Anlage 3),
 *  Wohnung über den eigenen Standard je m² aus den Einstellungen, sonst Hausgeld.estimate (DealPilot-Richtwert nach Baujahr). Anteil
 *  über DealPilotBwkProfil.nulAnteil, bei Wohnungen mit eigenem Anteil aus den Einstellungen dieser, sonst der ETW-Anteil des Profils.
 *  Keine eigene Formel: nur die Reihenfolge der App. Das Profil (user_settings bwk_profil) kommt als PARAMETER, es hängt nur für
 *  diesen Aufruf als localStorage am Fenster (der Kern liest nie selbst eine Einstellung).
 *  o = { objart, wfl, baujahr, energieklasse, einheiten, hg_monat? } → { hg_monat, hg_geschaetzt, hg_text, nul_pct, nul_text } | null */
function bewirtschaftungWieQuickCheck(o, bwkProfil) {
  const k = _oder_wirf(), ctx = k._ctx;
  const H = ctx.Hausgeld, BP = ctx.DealPilotBwkProfil;
  o = o || {};
  ctx.localStorage = { getItem: function () { return bwkProfil && typeof bwkProfil === 'object' ? JSON.stringify(bwkProfil) : null; }, setItem: function () {} };
  try {
    const art = String(o.objart || '').toUpperCase(), wfl = Number(o.wfl) || 0;
    const haus = /^(MFH|EFH|ZFH|DHH|RH)$/.test(art);
    const de2 = (x) => (Math.round(x * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const p = BP.lesen(), S = BP.STANDARD;
    let hg = Number(o.hg_monat) > 0 ? Number(o.hg_monat) : null, hgText = null, geschaetzt = false;
    if (hg == null && wfl > 0) {
      if (haus) {
        const vs = BP.vorschlag({ objart: art, wfl: wfl, einheiten: Number(o.einheiten) || 0 });
        if (vs) { hg = Math.round((vs.hg_ul + vs.hg_nul + vs.eigen_r) / 12); geschaetzt = true;
          hgText = 'Bewirtschaftung geschätzt ' + hg.toLocaleString('de-DE') + ' € im Monat: ' + vs.text; }
      } else {
        const eig = p && p.etw && S.etw && isFinite(p.etw.hg_qm) && p.etw.hg_qm > 0 && Math.abs(p.etw.hg_qm - S.etw.hg_qm) > 1e-9 ? p.etw.hg_qm : null;
        if (eig != null) { hg = Math.round(wfl * eig); geschaetzt = true;
          hgText = 'Hausgeld geschätzt aus deinem Standard: ' + wfl.toLocaleString('de-DE') + ' m² × ' + de2(eig) + ' €/m² = ' + hg.toLocaleString('de-DE') + ' € im Monat'; }
        else {
          const est = H.estimate({ wohnflaeche: wfl, baujahr: o.baujahr || '', energieklasse: o.energieklasse || '' });
          if (est && isFinite(est.monatlich) && est.monatlich > 0) { hg = Math.round(est.monatlich); geschaetzt = true;
            hgText = 'Hausgeld geschätzt mit dem DealPilot-Richtwert nach Baujahr: ' + wfl.toLocaleString('de-DE') + ' m² × ' + de2(est.faktor) + ' €/m² = ' + hg.toLocaleString('de-DE') + ' € im Monat'; }
        }
      }
    }
    if (hg == null) return null;
    let nul = null, nulText = null;
    if (art === 'ETW' && p && p.etw && S.etw && isFinite(p.etw.nul_pct) && Math.abs(p.etw.nul_pct - S.etw.nul_pct) > 1e-9) { nul = p.etw.nul_pct; nulText = 'dein Anteil aus den Einstellungen'; }
    else {
      const r = BP.nulAnteil({ objart: art, wfl: wfl, hg_monat: hg, einheiten: o.einheiten });
      if (r) { nul = r.pct; nulText = r.text; }
    }
    if (nul == null && p && p.etw && isFinite(p.etw.nul_pct)) { nul = p.etw.nul_pct; nulText = 'Vorgabe aus Einstellungen › Bewirtschaftung'; }
    return { hg_monat: hg, hg_geschaetzt: geschaetzt, hg_text: hgText, nul_pct: nul, nul_text: nulText };
  } finally { delete ctx.localStorage; }
}

/** v6370 · Eigennutzer-Kern (js/eigennutzer-kern.js, gespiegelt, im selben Fenster wie ScoreTier und DealPilotGnotkg):
 *  DpEigennutzerKern.rechneDemo(e, d) / .kern(e). Für den Haus-Check im Connector (services/mcp/einrichtung.js). */
function eigennutzerKern() {
  const k = _oder_wirf(), E = k._ctx.DpEigennutzerKern;
  if (!E || typeof E.rechneDemo !== 'function') throw new Error('DpEigennutzerKern fehlt in der Spiegelung (node tools/rechenkerne-spiegeln.mjs)');
  return E;
}
/** v6370 · Die Bewertungsprofile des Investor Deal Score (dealscore2.js getPresets: key, label, description), wie das
 *  Einrichtungsfenster der App sie liest (onboarding.js _profile). Eine Liste, keine Kopie. */
function ds2Presets() {
  const k = _oder_wirf();
  return (k.DealScore2.getPresets() || []).map((p) => ({ key: p.key, label: p.label, description: p.description || '' }));
}

/** v6410 · Zehnjahresfrist und privates Veräußerungsgeschäft (js/ueberfuehrung-kern.js, gespiegelt): frist23, afaBisStichtag,
 *  paragraph23, steuer23, HINWEIS_VERKAUF_GES. Derselbe Kern wie der Exit in calc.js. Für services/mcp/objektfragen.js. */
function ueberfuehrungKern() {
  const k = _oder_wirf(), U = k._ctx.DealPilotUeberfuehrungKern;
  if (!U || typeof U.paragraph23 !== 'function') throw new Error('DealPilotUeberfuehrungKern fehlt in der Spiegelung (node tools/rechenkerne-spiegeln.mjs)');
  return U;
}

/** v6440 · Die Suche der Hilfe (js/hilfe-suche-kern.js, gespiegelt): derselbe Kern wie der Pilot auf F1. Für services/hilfeSuche.js. */
function hilfeSucheKern() {
  const k = _oder_wirf(), H = k._ctx.DpHilfeSuche;
  if (!H || typeof H.erstelle !== 'function') throw new Error('DpHilfeSuche fehlt in der Spiegelung (node tools/rechenkerne-spiegeln.mjs)');
  return H;
}

/** Welche Quellen gespiegelt sind und wann — fuer Auskunft und Pruefung. */
function herkunft() {
  _laden();
  if (!_kerne) return { ok: false, fehler: _fehler ? _fehler.message : 'unbekannt' };
  return {
    ok: true,
    erzeugt_am: _kerne.manifest.erzeugt_am,
    quellen: Object.keys(_kerne.manifest.quellen || {})
  };
}

module.exports = {
  ds2Konfig, zweiScores, dscrAusGespeichert,   /* v6030 */
  qcKerne, schwellenAus,   /* v6090 */
  profiDaten,   /* v6200 */
  bewirtschaftungWieQuickCheck,   /* v7120 */
  ueberfuehrungKern,   /* v6410 · Verkauf und Exit im Connector */
  hilfeSucheKern,   /* v6440 · Suche der Hilfe, Pilot und Connector */
  eigennutzerKern, ds2Presets,   /* v6370 · Einrichtung, Haus-Check im Connector */
  kpis, dscr, score, stufe, heuristik,
  scoreGewichte,               /* v3289 · Flow Investor */
  gebaeudeAhk,                 /* v3006b */
  grestBasis,                  /* v3006c */
  weitereDarlehen, weitereDarlehenListe, weitereDarlehenRate,   /* v3215 · W-17 */
  heuristikTeil,               /* v1936 — stufensatz / kennzahlenAmpel / kategorien */
  rnd, rndAusObjekt, rndAfaVergleich, rndKern, rndGndTabelle,   /* rndKern/rndGndTabelle: hp-rnd-1 */   /* v2071 — Restnutzungsdauer */
  vorhanden, herkunft,
  /* nur fuer tools/rechenkerne-spiegeln.mjs — damit der Stub einmal da ist */
  _fensterStub: fensterStub, _GEBRAUCHT: GEBRAUCHT
};
