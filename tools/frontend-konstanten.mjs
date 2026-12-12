#!/usr/bin/env node
/* tools/frontend-konstanten.mjs — v1794
 *
 * Macht die Frontend-Konstanten fuer das Backend lesbar, OHNE sie zu
 * duplizieren.
 *
 * ── WARUM ES DIESES WERKZEUG GIBT ────────────────────────────────────────
 *
 * Der Telegram-Bot soll Objekte anlegen und dabei Schritt fuer Schritt
 * fuehren ("mir fehlen noch die und die Eckdaten"). Diese Fuehrung ist
 * gebaut — aber im Browser:
 *
 *   voice-import.js:2682   ETAPPEN      8 Etappen
 *   voice-import.js:2718   RFRAGEN      18 Frageblöcke, nach Rang sortiert
 *   objektart-felder.js:51 ARTEN        welches Feld zu welcher Objektart passt
 *   storage.js:54          FIELDS       221 Feld-Ids
 *   index.html             label/kind/options je Feld
 *
 * Marcel am 02.10.2026: "du sollst das auch nicht doppelt bauen."
 *
 * Gemessen am selben Tag: ETAPPEN, RFRAGEN, ARTEN und FIELDS enthalten
 * ZUSAMMEN NULL FUNKTIONEN. Es sind reine Daten — und reine Daten lassen
 * sich extrahieren statt abschreiben.
 *
 *   > Eine Kopie von Hand ist eine zweite Quelle, die beim ersten
 *   > Nachpflegen auseinanderlaeuft. Ein Extraktor ist eine Ableitung: er
 *   > ist immer falsch ODER immer richtig, nie halb.
 *
 * Es gab bereits zwei handgepflegte Duplikate mit Kommentar-Vertrag
 * ("MUSS MIT frontend/js/config.js ZUSAMMENPASSEN" in aiCreditsService.js,
 * "grep <option> in frontend/index.html" in immometricaMapping.js). Genau
 * diese Bauart soll hier nicht noch einmal entstehen.
 *
 * ── WIE ES ARBEITET ──────────────────────────────────────────────────────
 *
 * 1. Die IIFE-Module werden in Node AUSGEFUEHRT, mit einem winzigen
 *    DOM-Stub. Dann stehen die Konstanten als echte Objekte bereit — kein
 *    Regex-Schneiden, keine halb geparsten Literale.
 * 2. `index.html` wird als Text gelesen: Typ, Optionen und Beschriftung je
 *    Feld stehen dort literal.
 * 3. Herausgeschrieben wird EINE JSON-Datei mit einer PRUEFSUMME je
 *    Quelldatei. Aendert sich eine Quelle, ohne dass der Extraktor lief,
 *    meldet der Waechter das — statt still mit alten Daten zu arbeiten.
 *
 * Aufruf:  node tools/frontend-konstanten.mjs [--pruefen]
 *          --pruefen schreibt nichts, sondern meldet nur, ob die Datei
 *          noch zu den Quellen passt (RC=1, wenn nicht).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, '..');
const FE = path.join(WURZEL, 'frontend');
const ZIEL = path.join(WURZEL, 'backend', 'src', 'generated', 'frontend-konstanten.json');
/* v6440 · Dieselben Hilfe-Daten für den Piloten im Browser (window.DpPilotHilfeDaten): Atlas-Stationen, Glossar, Videothek und Fragen
   der Website, im selben Lauf wie daten.hilfe_gesamt. Die Suche darüber ist EIN Kern (js/hilfe-suche-kern.js) für Pilot und Connector. */
const ZIEL_PILOT = path.join(FE, 'js', 'pilot-hilfe-daten.js');
function pilotHilfeDatenText(d) {
  const g = d.hilfe_gesamt;
  const daten = { stand: inhaltSumme({ atlas: g.atlas, glossar: g.glossar, videothek: g.videothek, fragen: d.landing_fragen }),
    pilot_stand: inhaltSumme(g.pilot), atlas: g.atlas, glossar: g.glossar, videothek: g.videothek, fragen: d.landing_fragen };
  return '/* pilot-hilfe-daten.js · ERZEUGT von tools/frontend-konstanten.mjs (v6440), nicht von Hand ändern.\n'
    + ' * Atlas-Stationen, Glossar und Fragen der Website, Videothek mit Kapiteln: dieselben Daten wie generated/frontend-konstanten.json\n'
    + ' * daten.hilfe_gesamt und daten.landing_fragen (Connector). Gesucht wird darin mit js/hilfe-suche-kern.js (Pilot auf F1). */\n'
    + 'window.DpPilotHilfeDaten = ' + JSON.stringify(daten) + ';\n';
}

const QUELLEN = {
  'voice-import': path.join(FE, 'js', 'voice-import.js'),
  'objektart-felder': path.join(FE, 'js', 'objektart-felder.js'),
  'storage': path.join(FE, 'js', 'storage.js'),
  'index-html': path.join(FE, 'index.html'),
  /* ── v1823 · DIE GRUNDERWERBSTEUER ──────────────────────────────────
   *
   * Marcel am 04.10.2026 zum Bot: „dass wir da vielleicht einfach gucken,
   * einmal den Ort abfragen, was haben wir denn da, und dann koennen wir
   * ja grob das hochrechnen, was die Kaufnebenkosten waeren."
   *
   * Die Tabelle gibt es seit V226: PLZ-Bereich -> Bundesland -> Satz,
   * sechzehn Laender, von 3,5 % (Bayern) bis 6,5 %. Sie ist reine Daten.
   *
   *   > Eine zweite Steuertabelle im Backend waere die Stelle, an der ein
   *   > Satz nach der naechsten Gesetzesaenderung an EINEM Ort stimmt. */
  'grest': path.join(FE, 'js', 'grest-plz-lookup.js'),
  /* v6090 · Vorgaben des Investmentprofils (config.js investmentProfileDefaults) und Abschlag der Angebotsmiete
     (mieteAngebotAbschlag): DealPilotInvestmentProfile.get() nimmt die Vorgabe, wo der Nutzer nichts gesetzt hat.
     Der Claude-Connector rechnet den Quick-Check mit denselben Werten (services/mcp/quickcheck.js). */
  'config': path.join(FE, 'js', 'config.js')
};

/* ── v2960 · HILFE UND BEWERTUNG FUER DEN TELEGRAM-BOT ─────────────────
 *
 * Marcel am 26.10.2026: „Kann der Telegram Bot auch Fragen beantworten in
 * Bezug auf die Hilfe? … alle 3 Stufen der Bewertung?"
 *
 * Drei Dinge, die der Bot braucht und die nur im Frontend stehen:
 *
 *   help.js           HELP_TOPICS   18 Themen, 161 Abschnitte (Hilfe-Fenster)
 *   objekt-reiter.js  pflichtFuer() was jede Bewertungsstufe zwingend braucht
 *   dealpilot-mb.js   ZUSATZ        welche Objektfelder der Browser an den
 *                                   Bericht schickt (88 Felder)
 *
 * GEMESSEN am 26.10.2026: der Bot schickte dem Bericht ZWOELF Felder, der
 * Browser 88. Eine „erweiterte Marktpreisindikation" aus dem Bot kannte
 * damit weder Zustand noch Ausstattung — genau das, wofuer Stufe 2 bezahlt
 * wird. Eine handgeschriebene Liste im Backend waere die naechste Kopie.
 *
 * ANDERS ALS OBEN wird hier nicht die ganze Datei gehasht, sondern der
 * GEERNTETE INHALT. Diese drei Dateien aendern sich oft an Stellen, die
 * den Bot nichts angehen (Layout, Texte daneben). Der Waechter soll
 * anschlagen, wenn sich die HILFE oder die PFLICHT aendert — nicht, wenn
 * jemand einen Abstand im Hilfe-Fenster korrigiert. */
const INHALT_QUELLEN = {
  'hilfe': path.join(FE, 'js', 'help.js'),
  'objekt-reiter': path.join(FE, 'js', 'objekt-reiter.js'),
  'dealpilot-mb': path.join(FE, 'js', 'dealpilot-mb.js'),
  'landing-fragen': path.join(FE, 'landing', 'fragen.html'),   /* v5990 · FAQ der Landing für den Claude-Connector */
  /* v6370 · Anlegerprofile (Ausgewogen, Vorsichtig, Renditeorientiert) mit ihren Werten, wie Einstellungen › Standardwerte und das
     Einrichtungsfenster (onboarding.js _setKarten) sie setzen. Für die geführte Einrichtung im Connector (services/mcp/einrichtung.js). */
  'standardwerte-karten': path.join(FE, 'js', 'standardwerte-karten.js'),
  /* v6370 · Finanzierungsgrenzen und Risikotext je Bewertungsprofil (onboarding.js GRENZEN): das Einrichtungsfenster schreibt
     beim Profil den Risikotext (ai_risk) ins Investmentprofil, die Zahlen sind Orientierung auf der Kachel. */
  'onboarding': path.join(FE, 'js', 'onboarding.js'),
  /* v6430 · die GANZE Hilfe für hilfe_suchen im Connector (services/hilfeSuche.js): die Wissensbasis des Piloten (Hilfe, Claude,
     Feld-Erklärungen, Schnellzugriffe, Synonyme, Videos und Atlas je Rubrik), die Stationen des Prozess-Atlas, das Glossar und die
     Videothek der Website. Gelesen, nie abgeschrieben. */
  'pilot-wissen': path.join(FE, 'js', 'pilot-wissen.js'),
  'prozess-atlas': path.join(FE, 'js', 'prozess-atlas.js'),
  'landing-glossar': path.join(FE, 'landing', 'glossar.html'),
  'videothek': path.join(FE, 'landing', 'assets', 'videothek', 'videos.json'),
  /* v7600 · die fertigen Fragen für Claude und ChatGPT (Start › „Mit Claude oder ChatGPT prüfen“), EINE Quelle für App und Connector
     (services/mcp/fragenAuswahl.js, Werkzeug fragen_auswahl). Geerntet werden nur die Daten, die Füllfunktion hat das Backend selbst. */
  'prompt-fragen': path.join(FE, 'js', 'prompt-fragen.js'),
  /* v7700 · Erklärung je Eingabefeld (Hover der App) auch für die geführte Eingabe im Connector (services/mcp/gefuehrt.js) */
  'feld-erklaerungen': path.join(FE, 'js', 'data', 'feld-erklaerungen.js')
};

function inhaltSumme(wert) {
  return crypto.createHash('sha256').update(JSON.stringify(wert)).digest('hex').slice(0, 16);
}

/* HTML der Hilfe -> lesbarer Text. Absaetze bleiben, Auszeichnung faellt. */
function hilfeText(s) {
  return String(s == null ? '' : s)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* Eine Liste '...'-Strings aus einem Array-Literal, Kommentare entfernt. */
function stringListe(literal) {
  return (String(literal).replace(/\/\*[\s\S]*?\*\//g, '').match(/'[^']+'/g) || [])
    .map((s) => s.slice(1, -1));
}

const nurPruefen = process.argv.includes('--pruefen');

function summe(datei) {
  /* v3039 · Zeilenenden vor dem Hashen vereinheitlichen. Gemessen 29.10.2026: nach dem
     Zweigwechsel in rollout-prod.ps1 (checkout main und zurueck) schrieb git die Datei mit CRLF
     (autocrlf), der Inhalt war gleich, die Summe nicht - und deploy-staging brach mit
     „Frontend-Konstanten veraltet“ ab. */
  const s = fs.readFileSync(datei).toString('utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
}

/* ── Ein DOM, das gerade genug kann ──────────────────────────────────────
 *
 * GEMESSEN, was die Module beim Laden wirklich anfassen:
 *   voice-import.js:11221   injectCss() -> getElementById, createElement,
 *                           head.appendChild
 *   objektart-felder.js:193 boot() -> addEventListener, readyState,
 *                           setTimeout
 * Mehr nicht. Alles Weitere laeuft erst, wenn jemand das Modul bedient. */
function domStub() {
  const el = () => ({
    id: '', textContent: '', style: {}, className: '', value: '',
    options: [], children: [], classList: { add() {}, remove() {}, contains() { return false; } },
    appendChild() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    addEventListener() {}, closest() { return null; }, parentElement: null
  });
  const document = {
    readyState: 'complete',
    head: el(), body: el(), documentElement: el(),
    getElementById() { return null; },
    createElement() { return el(); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {}, createTextNode() { return el(); }
  };
  const window = {
    document,
    addEventListener() {}, removeEventListener() {},
    setTimeout() { return 0; }, clearTimeout() {},
    setInterval() { return 0; }, clearInterval() {},
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { userAgent: 'node', language: 'de' },
    location: { href: '', search: '' },
    console
  };
  window.window = window;
  window.self = window;
  window.globalThis = window;
  return window;
}

function ladeModul(datei, kontext) {
  const quelle = fs.readFileSync(datei, 'utf8');
  const script = new vm.Script(quelle, { filename: path.basename(datei) });
  script.runInContext(kontext);
}

function ernte() {
  const win = domStub();
  const kontext = vm.createContext(win);
  /* damit `var X = ...` auf oberster Ebene am Kontext landet */
  kontext.global = kontext;

  const ergebnis = { erzeugt_am: new Date().toISOString(), quellen: {}, daten: {} };
  for (const [name, datei] of Object.entries(QUELLEN)) ergebnis.quellen[name] = summe(datei);

  /* ── 1 · Objektart-Tabelle ─────────────────────────────────────────── */
  ladeModul(QUELLEN['objektart-felder'], kontext);
  const OA = kontext.DealPilotObjektart;
  if (!OA || !OA._arten) throw new Error('DealPilotObjektart._arten nicht erreichbar');
  ergebnis.daten.objektarten = OA._arten;

  /* ── 2 · Etappen und Fragen ────────────────────────────────────────── */
  ladeModul(QUELLEN['voice-import'], kontext);
  const VI = kontext.VoiceImport;
  if (!VI) throw new Error('window.VoiceImport nicht erreichbar');
  if (!VI._etappen || !VI._fragen) {
    throw new Error('VoiceImport._etappen/._fragen fehlen — die Pruefhaken sind weg');
  }
  ergebnis.daten.etappen = VI._etappen;
  ergebnis.daten.fragen = VI._fragen;

  /* ── 3 · Feld-Ids ──────────────────────────────────────────────────── */
  ladeModul(QUELLEN['storage'], kontext);
  const F = kontext.FIELDS || win.FIELDS;
  if (!Array.isArray(F) || !F.length) throw new Error('FIELDS nicht erreichbar');
  ergebnis.daten.feld_ids = F;

  /* ── 4 · Beschriftung, Art und Optionen aus dem HTML ───────────────── */
  ergebnis.daten.felder = felderAusHtml(fs.readFileSync(QUELLEN['index-html'], 'utf8'), F);

  /* ── 5 · Grunderwerbsteuer je Bundesland, PLZ-Bereiche ─────────────── */
  ladeModul(QUELLEN['grest'], kontext);
  const G = kontext.DealPilotGrest || win.DealPilotGrest;
  if (!G || !G.rates || !G._ranges) {
    throw new Error('DealPilotGrest.rates/._ranges nicht erreichbar — der Pruefhaken ist weg');
  }
  if (Object.keys(G.rates).length !== 16) {
    throw new Error('GREST_RATES hat ' + Object.keys(G.rates).length
      + ' Laender, nicht 16 — da fehlt eines');
  }
  ergebnis.daten.grest = {
    saetze: G.rates,
    namen: G.names,
    plz_bereiche: G._ranges,
    hinweis: 'Saetze je Bundesland in Prozent. plz_bereiche ist [von, bis, '
           + 'Landeskuerzel] und wird der Reihe nach geprueft — der erste '
           + 'Treffer gilt, wie im Frontend.'
  };

  /* ── 5b · v6090 · Vorgaben des Investmentprofils und Abschlag der Angebotsmiete ── */
  /* config.js faerbt beim Laden das Dokument (style.setProperty) - eigener, nachgiebiger Kontext: jedes DOM-Glied ist
     ein leerer Proxy, der sich aufrufen laesst. Gelesen werden danach nur die zwei Datenbloecke. */
  const nachgiebig = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : nachgiebig()), apply: () => nachgiebig() });
  const cfgWin = { console, document: nachgiebig(), navigator: { userAgent: '' }, location: { hostname: '', search: '', href: '' },
    localStorage: { getItem: () => null, setItem: () => {} }, setTimeout: () => 0, addEventListener: () => {} };
  cfgWin.window = cfgWin;
  const cfgKontext = vm.createContext(cfgWin);
  ladeModul(QUELLEN['config'], cfgKontext);
  const C = cfgKontext.DealPilotConfig || cfgWin.DealPilotConfig;
  if (!C || !C.investmentProfileDefaults || !C.mieteAngebotAbschlag || !C.mieteAngebotAbschlag.stufen) {
    throw new Error('DealPilotConfig.investmentProfileDefaults/.mieteAngebotAbschlag nicht erreichbar');
  }
  ergebnis.daten.investment_vorgaben = JSON.parse(JSON.stringify(C.investmentProfileDefaults));
  /* v7375 · der ganze Block ausser der internen Herkunft: den braucht DpMietpotenzial.abschlagObjekt (Schwelle entspannt, Berlin),
     mit dem der Connector den Marktdurchschnitt nach Abschlag bildet wie die App (mcp/mietspiegel.js routeAnfrage) */
  const MA = C.mieteAngebotAbschlag;
  ergebnis.daten.miete_angebot_abschlag = { stufen: MA.stufen, entspannt_unter_einwohner: MA.entspannt_unter_einwohner, berlin_ags: MA.berlin_ags,
    berlin_warnung: MA.berlin_warnung, stand: MA.stand, herkunft: MA.herkunft };

  /* ── 6 · v2960 · Die Hilfe, wie sie im Hilfe-Fenster steht ─────────── */
  ladeModul(INHALT_QUELLEN['hilfe'], kontext);
  const H = kontext.DealPilotHilfe;
  if (!H || typeof H.themen !== 'function') throw new Error('DealPilotHilfe.themen() nicht erreichbar');
  /* v5870 · alleThemen() traegt auch Vorschau-Themen (vorschau: '<schluessel>'); themen() filtert im
     Browser nach DpVorschau und waere hier ohne Freigabe leer. Gefiltert wird im Backend je Konto
     (services/hilfeWissen.js suchen, agentWerkzeuge.js hilfe_suchen). */
  ergebnis.daten.hilfe = (typeof H.alleThemen === 'function' ? H.alleThemen() : H.themen()).map((t) => ({
    id: t.id,
    ...(t.vorschau ? { vorschau: String(t.vorschau) } : {}),
    titel: hilfeText(t.title),
    beschreibung: hilfeText(t.desc || ''),
    abschnitte: (t.sections || []).map((s) => ({ h: hilfeText(s.h), text: hilfeText(s.body) }))
  }));

  /* ── 6b · v5990 · Die sichtbaren Fragen der Landing (fragen.html), für services/mcp/ressourcen.js
     (Ressource dealpilot://fragen/website). Dasselbe Muster wie tools/faq-schema.mjs: nur
     <details class="fq"><summary>…</summary><div class="ant">…</div></details>. */
  {
    const html = fs.readFileSync(INHALT_QUELLEN['landing-fragen'], 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const re = /<details class="fq"[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="ant">([\s\S]*?)<\/div>\s*<\/details>/g;
    const fragen = [];
    let m;
    const flach = (h) => hilfeText(String(h).replace(/\s+/g, ' ')).split('\n').map((z) => z.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    while ((m = re.exec(html))) fragen.push({ frage: flach(m[1]), antwort: flach(m[2]) });
    ergebnis.daten.landing_fragen = fragen;
  }

  /* ── 7 · v2960 · Was jede Bewertungsstufe braucht, und was mitreist ── */
  ladeModul(INHALT_QUELLEN['objekt-reiter'], kontext);
  const OR = kontext.DealPilotObjektReiter;
  if (!OR || typeof OR.pflichtFuer !== 'function') throw new Error('DealPilotObjektReiter.pflichtFuer() nicht erreichbar');
  /* pflichtFuer(stufe, art, garagen) liest ohne die beiden letzten
     Angaben das FORMULAR. Mit ihnen ist sie rein — die Tabelle unten ist
     also genau ihr Ergebnis, Zelle fuer Zelle, nicht eine Nachbildung. */
  const pflicht = {};
  for (const art of [''].concat(Object.keys(OA._arten))) {
    pflicht[art] = {};
    for (const s of [1, 2, 3]) pflicht[art][s] = OR.pflichtFuer(s, art || '-', '0');
    pflicht[art]['3_mit_garage'] = OR.pflichtFuer(3, art || '-', '1');
  }
  const mbQuelle = fs.readFileSync(INHALT_QUELLEN['dealpilot-mb'], 'utf8');
  const z = /var ZUSATZ = \[([\s\S]*?)\];/.exec(mbQuelle);
  if (!z) throw new Error('dealpilot-mb.js: var ZUSATZ nicht gefunden');
  const mfh = /o\._mfh_einheiten = m\.einheiten\.map\(function \(e\) \{([\s\S]*?)\}\);/.exec(mbQuelle);
  if (!mfh) throw new Error('dealpilot-mb.js: _mfh_einheiten-Abbildung nicht gefunden');
  const oaQuelle = fs.readFileSync(QUELLEN['objektart-felder'], 'utf8');
  const alle = /var ALLE = \[([\s\S]*?)\];/.exec(oaQuelle);
  if (!alle) throw new Error('objektart-felder.js: var ALLE nicht gefunden');
  ergebnis.daten.bewertung = {
    pflicht: pflicht,
    grundfelder: ['plz', 'ort', 'str', 'hnr', 'objektart', 'objart', 'wfl', 'baujahr', 'kp'],
    zusatz: stringListe(z[1]),
    mfh_einheit_felder: [...mfh[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(\w+):\s*e\./g)].map((x) => x[1]),
    objektart_typfelder: stringListe(alle[1]),
    hinweis: 'pflicht[art][stufe] ist das Ergebnis von DealPilotObjektReiter.pflichtFuer(stufe, art, garagen) '
           + '(objekt-reiter.js). zusatz ist die Feldliste, mit der dealpilot-mb.js inputs() den Bericht '
           + 'fuettert; grundfelder steht dort literal in der ersten Zeile von inputs().'
  };

  /* ── 8 · v6370 · Anlegerprofile (DpStandardKarten.SETS): id, Name, Satz, Bewertungsprofil (dealscore2-Schlüssel) und die fünf
     Set-Werte (ip_tilgung_default, ip_ek_quote_default, ip_mietausfall_pct, ip_min_dscr, ip_angebot_abschlag_pct). Das Modul legt beim
     Laden nur window.DpStandardKarten an (der Rest läuft erst mit dem Einstellungsfenster), ein nachgiebiger Kontext genügt. */
  {
    const nachg = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : nachg()), apply: () => nachg() });
    const sw = { console, document: nachg(), localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, setTimeout: () => 0, addEventListener: () => {} };
    sw.window = sw;
    const swK = vm.createContext(sw);
    ladeModul(INHALT_QUELLEN['standardwerte-karten'], swK);
    const SK = swK.DpStandardKarten || sw.DpStandardKarten;
    if (!SK || !Array.isArray(SK.SETS) || SK.SETS.length < 3) throw new Error('DpStandardKarten.SETS nicht erreichbar');
    ergebnis.daten.anlegerprofile = JSON.parse(JSON.stringify(SK.SETS)).map((x) => ({ id: x.id, name: x.name, txt: x.txt, ds: x.ds, werte: x.werte }));
  }
  {
    /* GRENZEN ist ein reines Objektliteral in der IIFE (keine Funktion), deshalb ausgeschnitten und für sich ausgewertet */
    const ob = fs.readFileSync(INHALT_QUELLEN['onboarding'], 'utf8');
    const g = /var GRENZEN = (\{[\s\S]*?\n  \});/.exec(ob);
    if (!g) throw new Error('onboarding.js: var GRENZEN nicht gefunden');
    const GR = vm.runInNewContext('(' + g[1] + ')', {});
    if (!GR || !GR.balanced || !GR.conservative || !GR.optimistic) throw new Error('onboarding.js GRENZEN ohne die drei Hauptprofile');
    ergebnis.daten.profil_grenzen = JSON.parse(JSON.stringify(GR));
    /* v6550 · die drei Stufen des Detailgrads mit den Texten des Einrichtungsfensters (onboarding.js DETAILGRAD), für den
       Schritt Detailgrad der geführten Einrichtung im Connector (services/mcp/einrichtung.js) */
    const d = /var DETAILGRAD = (\[[\s\S]*?\n  \]);/.exec(ob);
    if (!d) throw new Error('onboarding.js: var DETAILGRAD nicht gefunden');
    const DG = vm.runInNewContext('(' + d[1] + ')', {});
    if (!Array.isArray(DG) || DG.length !== 3 || DG.map((x) => x.n).join() !== '1,2,3') throw new Error('onboarding.js DETAILGRAD ohne die drei Stufen 1, 2, 3');
    ergebnis.daten.detailgrad = DG.map((x) => ({ n: x.n, name: x.name, unter: x.unter, fuer: x.fuer }));
  }

  /* ── 9 · v6430 · Die ganze Hilfe für den Connector (hilfe_suchen, services/hilfeSuche.js) ─────────────────────────────────
     Marcel 07.12.2026: „dass auch die gesamte Hilfe da mit drin ist“. Bis v6420 suchte hilfe_suchen nur die 199 Abschnitte des
     Hilfe-Fensters. Hier kommen dazu, jeweils unverändert aus ihrer Quelle:
       pilot      window.DpPilotWissen (tools/pilot-wissen.mjs): Einträge aus Hilfe, Claude und Feld-Erklärungen, Schnellzugriffe,
                  Synonyme, je Rubrik Atlas-Ablauf, Videos und Ziel in der App. Dieselbe Basis wie der Pilot auf F1.
       atlas      die Stationen des Prozess-Atlas (DealPilotAtlas.stationen(), mit dem Vorschau-Ablauf „DealPilot für Claude“)
       glossar    das Glossar der Website (glossar.html, DefinedTermSet im JSON-LD: Begriff, Erklärung, Adresse)
       videothek  die Lernvideos (videos.json: Titel, Unterzeile, Nutzen, Kapitel mit Stichworten) */
  {
    const pw = { console: { log() {}, warn() {} } }; pw.window = pw;
    ladeModul(INHALT_QUELLEN['pilot-wissen'], vm.createContext(pw));
    const PW = pw.DpPilotWissen;
    if (!PW || !Array.isArray(PW.eintraege) || PW.eintraege.length < 300) throw new Error('DpPilotWissen nicht erreichbar oder zu dünn');
    const at = domStub();
    at.matchMedia = () => ({ matches: false });
    at.DpVorschau = { frei: () => ({ then: (f) => f(true) }), istFrei: () => true };   /* Vorschau-Abläufe mit ernten, gefiltert wird je Konto */
    const atK = vm.createContext(at); atK.global = atK;
    ladeModul(INHALT_QUELLEN['prozess-atlas'], atK);
    const A = atK.DealPilotAtlas || at.DealPilotAtlas;
    if (!A || typeof A.stationen !== 'function') throw new Error('DealPilotAtlas.stationen() nicht erreichbar');
    const vorschauVon = {}; (A.PROZESSE || []).forEach((P) => { if (P.vorschau) vorschauVon[P.id] = String(P.vorschau); });
    const atlas = A.stationen().map((s) => ({ pid: s.pid, prozess: s.prozess, id: s.id, t: hilfeText(s.t), k: hilfeText(s.k || ''), d: hilfeText(s.d || ''),
      ...(vorschauVon[s.pid] ? { vorschau: vorschauVon[s.pid] } : {}) }));
    const gl = fs.readFileSync(INHALT_QUELLEN['landing-glossar'], 'utf8');
    const ld = [...gl.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch (e) { return null; } })
      .find((j) => j && j['@type'] === 'DefinedTermSet');
    if (!ld || !Array.isArray(ld.hasDefinedTerm)) throw new Error('glossar.html: DefinedTermSet nicht gefunden');
    const vt = JSON.parse(fs.readFileSync(INHALT_QUELLEN['videothek'], 'utf8'));
    ergebnis.daten.hilfe_gesamt = {
      pilot: { stand: PW.stand, rubriken: PW.rubriken, eintraege: PW.eintraege, aktionen: PW.aktionen, synonyme: PW.synonyme, videos: PW.videos, atlas: PW.atlas },
      atlas: atlas,
      glossar: ld.hasDefinedTerm.map((t) => ({ begriff: t.name, text: t.description, url: t.url })),
      videothek: (vt.videos || []).map((v) => ({ id: v.id, kategorie: v.kategorie, titel: v.titel, unterzeile: v.unterzeile || '', nutzen: v.nutzen || '',
        dauer: v.dauer || null, kapitel: (v.kapitel || []).map((k) => ({ t: k.t, titel: k.titel, stichworte: k.stichworte || '' })) }))
    };
  }

  /* ── 10 · v7600 · Fragen für Claude und ChatGPT (prompt-fragen.js) ── */
  {
    const pf = { console: { log() {}, warn() {} } }; pf.window = pf;
    ladeModul(INHALT_QUELLEN['prompt-fragen'], vm.createContext(pf));
    const PF = pf.DpPromptFragen;
    if (!PF || !Array.isArray(PF.FRAGEN) || PF.FRAGEN.length < 6 || !PF.OBJEKT) throw new Error('DpPromptFragen nicht erreichbar oder zu dünn');
    ergebnis.daten.prompt_fragen = JSON.parse(JSON.stringify({ version: PF.VERSION, ziel_rueckfall: PF.ZIEL_RUECKFALL, start: PF.START, aufteilung: PF.AUFTEILUNG,
      jahre: PF.JAHRE, jahrzeile: PF.JAHRZEILE, wer: PF.WER, fragen: PF.FRAGEN, objekt: PF.OBJEKT,
      gruppen: PF.GRUPPEN, start_karte: PF.START_KARTE, sprache: PF.SPRACHE }));   /* v7670 */
  }

  /* ── 11 · v7700 · Feld-Erklärungen (feld-erklaerungen.js) ── */
  {
    const fe = { console: { log() {}, warn() {} } }; fe.window = fe;
    ladeModul(INHALT_QUELLEN['feld-erklaerungen'], vm.createContext(fe));
    const FE2 = fe.DpFeldErklaerungen;
    if (!FE2 || !FE2.texte || Object.keys(FE2.texte).length < 100) throw new Error('DpFeldErklaerungen nicht erreichbar oder zu dünn');
    const tx = {}; Object.keys(FE2.texte).forEach((k) => { const v = FE2.texte[k]; if (v && v.text) tx[k] = v.par ? { text: v.text, par: v.par } : { text: v.text }; });
    ergebnis.daten.feld_erklaerungen = { stand: FE2.stand, texte: tx };
  }

  ergebnis.inhalt = {
    feld_erklaerungen: inhaltSumme(ergebnis.daten.feld_erklaerungen),
    prompt_fragen: inhaltSumme(ergebnis.daten.prompt_fragen),
    hilfe_gesamt: inhaltSumme(ergebnis.daten.hilfe_gesamt),
    anlegerprofile: inhaltSumme(ergebnis.daten.anlegerprofile),
    profil_grenzen: inhaltSumme(ergebnis.daten.profil_grenzen),
    detailgrad: inhaltSumme(ergebnis.daten.detailgrad),
    hilfe: inhaltSumme(ergebnis.daten.hilfe),
    bewertung: inhaltSumme(ergebnis.daten.bewertung),
    landing_fragen: inhaltSumme(ergebnis.daten.landing_fragen)
  };

  return ergebnis;
}

/* Liest je Feld-Id Typ, Optionen und Beschriftung aus dem statischen HTML.
 *
 * GEMESSEN: von 221 Feldern hat KEIN EINZIGES ein `label[for=...]` — in der
 * ganzen index.html gibt es zwei davon. Die Beschriftung haengt an der
 * Struktur `.f > label`, also wird sie so gesucht: vom Element aus
 * rueckwaerts zum naechsten <label> innerhalb desselben `<div class="f">`. */
function felderAusHtml(html, ids) {
  const raus = [];
  for (const id of ids) {
    if (/^_/.test(id) || /^ai_/.test(id)) continue;
    const m = new RegExp('<(input|select|textarea)\\b[^>]*\\bid="' + id + '"[^>]*>', 'i').exec(html);
    if (!m) continue;
    const tag = m[1].toLowerCase();
    const attr = m[0];
    if (/\btype="hidden"/i.test(attr)) continue;

    let kind = 'text';
    if (/\btype="checkbox"/i.test(attr)) kind = 'bool';
    else if (tag === 'select') kind = 'select';

    const eintrag = { id, kind };

    if (kind === 'select') {
      const ende = html.indexOf('</select>', m.index);
      const block = ende > 0 ? html.slice(m.index, ende) : '';
      const opts = [];
      const re = /<option\b[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi;
      let o;
      while ((o = re.exec(block))) {
        if (o[1] === '') continue;
        opts.push({ wert: o[1], text: o[2].replace(/<[^>]+>/g, '').trim() });
      }
      if (opts.length) eintrag.optionen = opts;
    }

    /* Beschriftung: rueckwaerts zum naechsten <label>, aber nur innerhalb
       der letzten 1200 Zeichen — sonst greift man das Label des Feldes
       darueber ab. */
    /* v1794b · HIER STAND EIN LOOKAHEAD, UND ER HAT LABELS VERSCHMOLZEN.
       Der Ausdruck `<label[^>]*>([\s\S]*?)<\/label>(?![\s\S]*<label)`
       sollte "das letzte Label davor" treffen. Tatsaechlich beginnt er beim
       ERSTEN Label, und weil der Lookahead nach dessen `</label>` noch ein
       weiteres `<label` sieht, dehnt er sich ueber alle hinweg.

       GEMESSEN: `objart` bekam das Label "PLZ Ort Strasse Hausnummer
       Objektart" — vier Beschriftungen in einer. Der Bot haette dem Nutzer
       diesen Satz als Feldnamen vorgelesen.

       > Ein Extraktor, der etwas Plausibles liefert, wird nicht
       > nachgemessen. Gerade deshalb muss man ihn nachmessen.

       Jetzt alle Labels im Fenster einsammeln und das LETZTE nehmen —
       eine Schleife sagt, was sie meint, ein Lookahead nicht. */
    const vor = html.slice(Math.max(0, m.index - 1200), m.index);
    const re2 = /<label[^>]*>([\s\S]*?)<\/label>/gi;
    let lab = null, treffer, labEnde = -1;
    while ((treffer = re2.exec(vor))) { lab = treffer[1]; labEnde = treffer.index + treffer[0].length; }
    /* v3710 · steht NAEHER am Feld eine Zeile .ass-l (Prognose-Annahmen), gilt sie - sonst griff wertstg/kostenstg
       das Label einer Karte darueber ab (gemessen: kostenstg hiess nach dem Umzug der Zielbild-Karte „Zielbild ab wann“). */
    {
      const re4 = /<span[^>]*class="[^"]*\bass-l\b[^"]*"[^>]*>/gi; let t4, spAnf = -1;
      while ((t4 = re4.exec(vor))) spAnf = t4.index;
      if (spAnf > labEnde && vor.length - spAnf <= 400) lab = null;
    }
    if (lab) {
      const txt = lab.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (txt) eintrag.label = txt;
    }

    /* v1813c · DREI FELDER HATTEN KEIN LABEL — UND DER BOT ZEIGTE DEN
       FELDNAMEN. Gemessen am 03.10.2026: `leerstand`, `btj` und `exit_bmy`
       kamen ohne Beschriftung durch, weil ihre Zeile keinen <label> fuehrt,
       sondern ein <span class="ass-l">. Der Agent las dem Nutzer daraufhin
       "leerstand: 0" vor.

         > Die Beschriftung ist das einzige, was ein Feld fuer einen
         > Menschen lesbar macht. Fehlt sie, zeigt die Maschine ihre
         > Innereien — und das sieht aus wie ein Datenfehler.

       Der Ausdruck greift nur, wenn KEIN <label> gefunden wurde, und nur in
       den letzten 400 Zeichen: so weit reicht eine Zeile, nicht weiter.
       Dass der Zaehler unten "mit Beschriftung" mitfuehrt, hat diesen
       Befund ueberhaupt erst sichtbar gemacht. */
    if (!eintrag.label) {
      const nah = html.slice(Math.max(0, m.index - 400), m.index);
      const re3 = /<span[^>]*class="[^"]*\bass-l\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi;
      let sp = null, t3;
      while ((t3 = re3.exec(nah))) sp = t3[1];
      if (sp) {
        const txt = sp.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (txt) eintrag.label = txt;
      }
    }
    raus.push(eintrag);
  }
  return raus;
}

/* ── Lauf ────────────────────────────────────────────────────────────── */
let neu;
try {
  neu = ernte();
} catch (e) {
  console.error('FEHLGESCHLAGEN: ' + e.message);
  process.exit(2);
}

const d = neu.daten;
const bericht = [
  'Objektarten : ' + Object.keys(d.objektarten).length,
  'Etappen     : ' + d.etappen.length,
  'Frageblöcke : ' + d.fragen.length,
  'Feld-Ids    : ' + d.feld_ids.length,
  'Felder mit Form aus dem HTML: ' + d.felder.length
    + '  (davon select ' + d.felder.filter((f) => f.kind === 'select').length
    + ', bool ' + d.felder.filter((f) => f.kind === 'bool').length
    + ', mit Beschriftung ' + d.felder.filter((f) => f.label).length + ')',
  'Hilfe       : ' + d.hilfe.length + ' Themen, '
    + d.hilfe.reduce((a, t) => a + t.abschnitte.length, 0) + ' Abschnitte',
  'Hilfe ganz  : ' + d.hilfe_gesamt.pilot.eintraege.length + ' Pilot-Einträge, ' + d.hilfe_gesamt.atlas.length + ' Atlas-Stationen, '
    + d.hilfe_gesamt.glossar.length + ' Glossar-Begriffe, ' + d.hilfe_gesamt.videothek.length + ' Videos',
  'Bewertung   : ' + Object.keys(d.bewertung.pflicht).length + ' Objektarten, '
    + d.bewertung.zusatz.length + ' Zusatzfelder, '
    + d.bewertung.mfh_einheit_felder.length + ' Einheitenfelder'
].join('\n  ');

if (nurPruefen) {
  if (!fs.existsSync(ZIEL)) {
    console.error('Es gibt noch keine ' + path.relative(WURZEL, ZIEL) + ' — einmal ohne --pruefen laufen lassen.');
    process.exit(1);
  }
  const alt = JSON.parse(fs.readFileSync(ZIEL, 'utf8'));
  const abweichung = Object.keys(neu.quellen).filter((k) => alt.quellen[k] !== neu.quellen[k]);
  /* v2960 · Hilfe und Bewertung werden am geernteten INHALT gemessen. */
  Object.keys(neu.inhalt || {}).forEach((k) => {
    if (!alt.inhalt || alt.inhalt[k] !== neu.inhalt[k]) {
      neu.quellen['inhalt:' + k] = neu.inhalt[k];
      alt.quellen['inhalt:' + k] = (alt.inhalt && alt.inhalt[k]) || '(fehlt)';
      abweichung.push('inhalt:' + k);
    }
  });
  {
    const ist = fs.existsSync(ZIEL_PILOT) ? fs.readFileSync(ZIEL_PILOT, 'utf8').replace(/\r\n/g, '\n') : '';
    if (ist !== pilotHilfeDatenText(neu.daten)) {
      neu.quellen['frontend/js/pilot-hilfe-daten.js'] = 'neu';
      alt.quellen['frontend/js/pilot-hilfe-daten.js'] = ist ? 'veraltet' : '(fehlt)';
      abweichung.push('frontend/js/pilot-hilfe-daten.js');
    }
  }
  if (abweichung.length) {
    console.error('VERALTET. Diese Quellen haben sich geaendert, seit die Datei erzeugt wurde:');
    abweichung.forEach((k) => console.error('  ' + k + '  ' + alt.quellen[k] + ' -> ' + neu.quellen[k]));
    console.error('\n  node tools/frontend-konstanten.mjs');
    process.exit(1);
  }
  console.log('AKTUELL — alle ' + Object.keys(neu.quellen).length + ' Quellen unveraendert.');
  console.log('  ' + bericht);
  process.exit(0);
}

/* Mindestmengen: ein Extraktor, der still NICHTS findet, ist schlimmer als
   einer, der abbricht. Die Zahlen stammen aus der Messung vom 02.10.2026. */
const mindest = { etappen: 6, fragen: 12, feld_ids: 150, felder: 120, hilfe: 12 };
/* v2960 · gemessen 26.10.2026: 161 Abschnitte, 88 Zusatzfelder, 16 Einheitenfelder */
if (d.hilfe.reduce((a, t) => a + t.abschnitte.length, 0) < 100 || (d.landing_fragen || []).length < 10
    || d.bewertung.zusatz.length < 60 || d.bewertung.mfh_einheit_felder.length < 10
    || d.bewertung.zusatz.indexOf('ds2_zustand') < 0 || d.bewertung.zusatz.indexOf('baustatus') < 0
    /* v6430 · gemessen 07.12.2026: 393 Einträge, 81 Stationen, 24 Glossar-Begriffe, 49 Videos */
    || !d.hilfe_gesamt || d.hilfe_gesamt.pilot.eintraege.length < 300 || d.hilfe_gesamt.atlas.length < 50
    || d.hilfe_gesamt.glossar.length < 15 || d.hilfe_gesamt.videothek.length < 30) {
  console.error('ABBRUCH — Hilfe oder Bewertungsfelder zu duenn geerntet, das ist ein Ausfall.');
  process.exit(2);
}
const zuwenig = Object.entries(mindest).filter(([k, n]) =>
  (k === 'objektarten' ? Object.keys(d[k]).length : d[k].length) < n);
if (zuwenig.length) {
  console.error('ABBRUCH — zu wenig geerntet, das ist ein Ausfall und kein Befund:');
  zuwenig.forEach(([k, n]) => console.error('  ' + k + ': ' + d[k].length + ' < ' + n));
  process.exit(2);
}

fs.mkdirSync(path.dirname(ZIEL), { recursive: true });
fs.writeFileSync(ZIEL, JSON.stringify(neu, null, 1) + '\n', 'utf8');
console.log('Geschrieben: ' + path.relative(WURZEL, ZIEL));
fs.writeFileSync(ZIEL_PILOT, pilotHilfeDatenText(d), 'utf8');
console.log('Geschrieben: ' + path.relative(WURZEL, ZIEL_PILOT));
console.log('  ' + bericht);
