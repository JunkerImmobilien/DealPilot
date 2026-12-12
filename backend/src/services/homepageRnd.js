'use strict';
/* ═════════════════════════════════════════════════════════════════════
   services/homepageRnd.js · hp-rnd-1 (v7490, 11.12.2026)
   RESTNUTZUNGSDAUER FUER DIE HOMEPAGE, GERECHNET VON DEALPILOT

   Marcel 11.12.2026 (Homepage-Sitzung): „DealPilot-Kern komplett … auf der junker immobilien seite kommt
   der kern dann raus und der triggert unsere schnittstelle an“. In dieser Sitzung auf die drei Fragen
   „ja top“: Zugang ohne Kontingent mit Tagesobergrenze 2.000, Abzinsung 3 %, Mittelwert aus Technik und
   Modell (Kern v7490).

   POST /api/v1/rechenkerne/rnd/homepage, nur Server zu Server (PHP der Homepage, nie der Browser).
   Schutz wie die Evalion-Durchreiche (services/homepageEvalion.js): derselbe Schluessel je Umgebung
   (HOMEPAGE_EVALION_KEY_ID / _SECRET), dieselbe Unterschrift ueber die Rohbytes, 300 s Zeitfenster,
   dieselbe Adressliste (HOMEPAGE_EVALION_IPS). Keine Wiederholsperre: eine Rechnung hat keine
   Nebenwirkung, derselbe Aufruf zweimal gibt zweimal dasselbe.
   Kein Kontingent (zusatzService.darfRechnen gilt hier nicht). Tagesobergrenze HOMEPAGE_RND_JE_TAG
   (Vorgabe 2.000) gegen Missbrauch, gezaehlt je Container, Aufrufe ins Protokoll.

   Rechnet:
     Punkte    aus Zeitraum und Umfang je Bauteil (lib/homepageRnd/rnd-massnahmen.js, die gemessenen
               Teilpunkte der Homepage), Summe gerundet
     Zustand   die neun Gewerke, wenn mitgeschickt (vier Stufen v2943), sonst abgeleitet aus den
               Bauteilen (rnd-spanne.js zustandAus) und in die vier Stufen uebersetzt
     Kern      frontend/js/rnd-calc.js (gespiegelt), DERSELBE wie in der App
     Technik   v7510 (Kern 3.4.0): die Bauteilanalyse (Verfahren der Partner-Gutachten) aus den Zeitraeumen
               je Bauteil, Marcel 12.12.2026 („ich finde schon, dass wir unseren Kern auf diese Methode
               umstellen sollten“). Daemmung: optional daemmung { aussenwand, dach } (true/false); ohne
               Angabe ist sie nur im erneuerten Teil des Bauteils vorhanden, sonst fehlt sie (0 Jahre, Marcel:
               „Ansonsten gehen wir davon aus, dass keine Dämmung vorhanden ist“). Die Gewerke-Stufen rechnen
               nur noch mit technik_verfahren: 'gewerke' (Vergleich, alte Aufrufe).
     Spanne    leitwertAn + spanneAus (lib/homepageRnd/rnd-spanne.js)
     AfA       auf Wunsch je Kante der Spanne, Abzinsung Vorgabe 3 %
   ═════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const kerne = require('./rechenkerne');
const hpe = require('./homepageEvalion');

const PFAD = '/api/v1/rechenkerne/rnd/homepage';
const ABZINSUNG = 0.03;   /* Marcel 11.12.2026 */
function tagesDeckel() { return Number(process.env.HOMEPAGE_RND_JE_TAG) > 0 ? Number(process.env.HOMEPAGE_RND_JE_TAG) : 2000; }

const ZEITEN = ['keine', 'ueber20', '15bis20', '10bis15', '5bis10', 'unter5', 'kern', 'unbekannt'];
const UMFANG = ['ganz', 'ueberwiegend', 'teilweise', 'einzeln'];
const STUFEN = ['veraltet', 'standard', 'erneuert', 'gehoben'];
/* Gewerk -> Bauteil, aus dem sich sein Zustand ableitet (wie rnd-spanne.js HERKUNFT) */
const HERKUNFT = { dach: 'dach', fenster: 'fenster', leitungen: 'leitungen', heizung: 'heizung',
  aussenwand: 'aussenwand', baeder: 'baeder', decken: 'innenausbau', grundriss: 'grundriss', technik: 'heizung' };

/* Die zwei Homepage-Module in einem eigenen Behaelter, mit dem Kern des Backends darin. */
let _G = null;
function module_() {
  if (_G) return _G;
  const G = {};
  const k = kerne.rndKern ? kerne.rndKern() : null;
  G.DealPilotRND = k;
  for (const f of ['rnd-massnahmen.js', 'rnd-spanne.js']) {
    new Function('window', fs.readFileSync(path.join(__dirname, '..', 'lib', 'homepageRnd', f), 'utf8'))(G);
  }
  _G = G;
  return G;
}

let _zaehler = { tag: '', n: 0 };
function zaehlen() {
  const tag = new Date().toISOString().slice(0, 10);
  if (_zaehler.tag !== tag) _zaehler = { tag, n: 0 };
  _zaehler.n++;
  return _zaehler.n;
}

function fehler(status, code, message, errors) {
  const body = { status: 'error', code, message };
  if (errors && errors.length) body.errors = errors;
  return { status, body };
}

/** Eingabe pruefen und in die Kern-Eingabe uebersetzen. Rein, ohne Netz. Ergebnis { fehler } oder { eingabe, … }. */
function uebersetzen(d) {
  const errs = [];
  const K = kerne.rndKern();
  const GND = kerne.rndGndTabelle();
  const ids = K.MOD_ELEMENTS.map((m) => m.id);

  const baujahr = Number(d.baujahr);
  if (!Number.isInteger(baujahr) || baujahr < 1700 || baujahr > 2100) errs.push({ feld: 'baujahr', meldung: 'Baujahr als ganze Zahl fehlt.' });
  const stichtag = d.stichtag == null ? new Date().toISOString().slice(0, 10) : String(d.stichtag);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(stichtag)) errs.push({ feld: 'stichtag', meldung: 'Stichtag als JJJJ-MM-TT.' });
  if (Number.isInteger(baujahr) && /^\d{4}/.test(stichtag) && baujahr > Number(stichtag.slice(0, 4))) {
    errs.push({ feld: 'baujahr', meldung: 'Baujahr liegt nach dem Stichtag.' });
  }

  /* Objektart: unbekannt = keine Zahl (Homepage FALLEN B3, die ETW wurde einmal still zum MFH). */
  const art = d.objektart == null ? '' : String(d.objektart).trim().toLowerCase();
  const eintrag = art ? GND.getEntry(art) : null;
  if (!eintrag) errs.push({ feld: 'objektart', meldung: 'Objektart unbekannt. Erlaubt: ' + GND.list().map((x) => x.id).join(', ') + '.' });
  let gnd = eintrag ? eintrag.gnd_default : null;
  if (d.gnd != null) {
    const g = Number(d.gnd);
    if (!(g > 0) || (eintrag && !GND.isValidGND(g, art))) errs.push({ feld: 'gnd', meldung: 'Gesamtnutzungsdauer ausserhalb der Spanne dieser Objektart.' });
    else gnd = g;
  }

  /* Bauteile: Zeitraum und Umfang. Fehlt ein Bauteil, gilt „keine“ (die Homepage-Regel). */
  const kern = !!(d.kernsanierung && d.kernsanierung.ja === true);
  const kernJahr = kern && d.kernsanierung.jahr != null ? Number(d.kernsanierung.jahr) : null;
  if (kern && kernJahr != null && (!Number.isInteger(kernJahr) || kernJahr < baujahr || kernJahr > Number(stichtag.slice(0, 4)))) {
    errs.push({ feld: 'kernsanierung.jahr', meldung: 'Jahr der Kernsanierung zwischen Baujahr und Stichtag.' });
  }
  const mod = {}, anteil = {};
  const bt = d.bauteile && typeof d.bauteile === 'object' ? d.bauteile : {};
  Object.keys(bt).forEach((id) => { if (ids.indexOf(id) < 0) errs.push({ feld: 'bauteile.' + id, meldung: 'Bauteil unbekannt. Erlaubt: ' + ids.join(', ') + '.' }); });
  ids.forEach((id) => {
    const b = bt[id] || {};
    const z = kern ? 'kern' : (b.zeitraum == null ? 'keine' : String(b.zeitraum));
    const u = b.umfang == null ? 'ganz' : String(b.umfang);
    if (ZEITEN.indexOf(z) < 0) errs.push({ feld: 'bauteile.' + id + '.zeitraum', meldung: 'Erlaubt: ' + ZEITEN.join(', ') + '.' });
    if (UMFANG.indexOf(u) < 0) errs.push({ feld: 'bauteile.' + id + '.umfang', meldung: 'Erlaubt: ' + UMFANG.join(', ') + '.' });
    mod[id] = z; anteil[id] = u;
  });

  /* v7510 · Technik-Verfahren und Daemmung */
  const tv = d.technik_verfahren == null ? 'bauteilanalyse' : String(d.technik_verfahren);
  if (['bauteilanalyse', 'gewerke'].indexOf(tv) < 0) errs.push({ feld: 'technik_verfahren', meldung: 'Erlaubt: bauteilanalyse, gewerke.' });
  let daemmung = null;
  if (d.daemmung != null) {
    if (typeof d.daemmung !== 'object' || Array.isArray(d.daemmung)) errs.push({ feld: 'daemmung', meldung: 'Objekt { aussenwand, dach } mit true oder false.' });
    else {
      daemmung = {};
      Object.keys(d.daemmung).forEach((k) => {
        const v = d.daemmung[k];
        if (k !== 'aussenwand' && k !== 'dach') errs.push({ feld: 'daemmung.' + k, meldung: 'Erlaubt: aussenwand, dach.' });
        else if (v !== true && v !== false && v != null) errs.push({ feld: 'daemmung.' + k, meldung: 'true oder false.' });
        else if (v === true || v === false) daemmung[k] = v;
      });
    }
  }

  let gewerke = null;
  if (d.gewerke != null) {
    gewerke = {};
    Object.keys(d.gewerke).forEach((g) => {
      if (!HERKUNFT[g]) errs.push({ feld: 'gewerke.' + g, meldung: 'Gewerk unbekannt. Erlaubt: ' + Object.keys(HERKUNFT).join(', ') + '.' });
      else if (STUFEN.indexOf(d.gewerke[g]) < 0) errs.push({ feld: 'gewerke.' + g, meldung: 'Erlaubt: ' + STUFEN.join(', ') + '.' });
      else gewerke[g] = d.gewerke[g];
    });
  }
  if (errs.length) return { fehler: errs };

  const G = module_();
  const MM = G.JunkerRND_Massnahmen;
  /* v7550 · Marcel 12.12.2026 („ja machen wir so“): mit der Bauteilanalyse zaehlt der Umfang
     („teilweise“ usw.) nur noch EINMAL, bei den Bauteilen. Die Punkte nach Anlage 2 richten sich
     dann nur nach dem Zeitraum (Umfang „ganz“), ausser beim Grundriss, der in der Bauteilanalyse
     nicht vorkommt. Gemessen an Testanfrage 26R0052 (EFH 1968, alles „teilweise“): doppelt
     abgezogen 19,1 J., einmal 23,5 J., Partner-Ersteinschaetzung 22–26. Mit 'gewerke' wie bisher. */
  const anteilPunkte = {};
  Object.keys(anteil).forEach((id) => { anteilPunkte[id] = (tv === 'bauteilanalyse' && id !== 'grundriss') ? 'ganz' : anteil[id]; });
  const roh = MM.roh(mod, anteilPunkte, K.MOD_ELEMENTS);
  const punkte = MM.punkte(mod, anteilPunkte, K.MOD_ELEMENTS);
  const teil = {};
  K.MOD_ELEMENTS.forEach((m) => {
    teil[m.id] = { zeitraum: mod[m.id], umfang: anteil[m.id], umfang_in_punkten: anteilPunkte[m.id], hoechst: m.max,
      punkte: Math.round(m.max * MM.zeitFaktor(mod[m.id]) * MM.anteilFaktor(anteilPunkte[m.id]) * 100) / 100 };
  });

  /* Zustand ableiten, wenn nicht mitgeschickt. Die Homepage-Ableitung kennt drei Stufen; uebersetzt in
     die vier von v2943: veraltet bleibt veraltet; nicht veraltet UND erneuert -> erneuert; nie erneuert
     -> standard (zeitgemaess, urspruenglich). „gehoben“ nur, wenn der Aufrufer es ausdruecklich schickt. */
  let zustandHerkunft = 'mitgeschickt';
  if (!gewerke) {
    zustandHerkunft = 'abgeleitet';
    const alter = Number(stichtag.slice(0, 4)) - baujahr;
    const drei = G.JunkerRND_Zustand.zustandAus(mod, alter, gnd, anteil);
    gewerke = {};
    Object.keys(HERKUNFT).forEach((g) => {
      const erneuert = MM.zeitFuerZustand(mod[HERKUNFT[g]], anteil[HERKUNFT[g]]) !== 'keine';
      gewerke[g] = drei[g] === 'veraltet' ? 'veraltet' : (erneuert ? 'erneuert' : 'standard');
    });
  }

  /* v7510 · grobe Eingabe der Bauteilanalyse: dieselben Zeitraeume und Umfaenge wie die Punkte */
  const eingabe = { baujahr, stichtag, gnd, modPoints: punkte, gewerkeBewertung: gewerke, schaeden: [],
    applySchadensAbschlag: false, kernsaniert: kern, technikVerfahren: tv };
  if (tv === 'bauteilanalyse') {
    const grobBt = {};
    ids.forEach((id) => { if (id !== 'grundriss') grobBt[id] = { zeitraum: mod[id], umfang: anteil[id] }; });
    eingabe.bauteilanalyseGrob = { bauteile: grobBt };
    if (kern && kernJahr != null) eingabe.bauteilanalyseGrob.kernJahr = kernJahr;
    if (daemmung && Object.keys(daemmung).length) eingabe.bauteilanalyseGrob.daemmung = daemmung;
  }

  return {
    eingabe,
    punkte: { gesamt: punkte, roh: Math.round(roh * 100) / 100, je_bauteil: teil },
    objektart: { schluessel: art, bezeichnung: eintrag.label, gnd },
    kernsanierung: kern ? { ja: true, jahr: kernJahr } : { ja: false },
    zustand_herkunft: zustandHerkunft
  };
}

/** Rechnen ab der fertigen Eingabe. Rein. */
function rechnen(d) {
  const u = uebersetzen(d || {});
  if (u.fehler) return fehler(400, 'validation_failed', 'Eingabe unvollstaendig oder ungueltig.', u.fehler);
  const K = kerne.rndKern();
  const G = module_();
  const roh = K.calcAll(u.eingabe);
  const r = G.JunkerRND_Spanne.leitwertAn(roh, u.eingabe.kernsaniert);
  const s = G.JunkerRND_Spanne.spanneAus(r);

  const body = {
    status: 'ok',
    kern: { name: 'restnutzungsdauer', version: K.VERSION || null, leitwert_regel: roh.leitwert_regel || null,
      herkunft: (kerne.herkunft && kerne.herkunft().version) || null },
    eingabe_verwendet: u.eingabe,
    objektart: u.objektart,
    kernsanierung: u.kernsanierung,
    modernisierungspunkte: u.punkte,
    zustand_herkunft: u.zustand_herkunft,
    spanne: s,
    ergebnis: {
      final_rnd: r.final_rnd, verfahren: r.verfahren, final_source: r.final_source,
      obergrenze: r.__obergrenze != null ? r.__obergrenze : null,
      verfahren_einzeln: {
        linear: roh.methods.linear && roh.methods.linear.restnutzungsdauer,
        anlage2: roh.methods.punktraster && roh.methods.punktraster.restnutzungsdauer,
        technisch: roh.technik_verfahren === 'bauteilanalyse'
          ? (roh.methods.bauteilanalyse && roh.methods.bauteilanalyse.restnutzungsdauer)
          : (roh.methods.technisch && roh.methods.technisch.restnutzungsdauer),
        /* v7510 · welches technische Verfahren rechnete, und die Gewerke-Stufen zum Vergleich */
        technik_verfahren: roh.technik_verfahren || 'gewerke',
        technisch_gewerke: roh.methods.technisch && roh.methods.technisch.restnutzungsdauer
      },
      bauteilanalyse: roh.methods.bauteilanalyse ? {
        valid: roh.methods.bauteilanalyse.valid, restnutzungsdauer: roh.methods.bauteilanalyse.restnutzungsdauer,
        fehler: roh.methods.bauteilanalyse.fehler || null,
        gruppen: (roh.methods.bauteilanalyse.gruppen || []).map((x) => ({ id: x.id, label: x.label, gewicht_pct: x.gewicht_pct, rld: x.rld_gerundet })),
        tragwerk_obergrenze: roh.methods.bauteilanalyse.tragwerk ? roh.methods.bauteilanalyse.tragwerk.obergrenze_gerundet : null,
        herkunft: roh.methods.bauteilanalyse.grob ? roh.methods.bauteilanalyse.grob.herkunft : null,
        hinweis: roh.methods.bauteilanalyse.grob ? roh.methods.bauteilanalyse.grob.hinweis : null
      } : null,
      grenzen: r.grenzen, plausibilitaet: r.plausibilitaet, pruefung: r.pruefung || null
    },
    gutachtendaten: null,
    hinweis_gutachtendaten: 'Gutachtendaten (rnd-gutachtendaten.js) liefert diese Schnittstelle noch nicht, getrennt klaeren.'
  };

  if (d.afa && s && s.ok) {
    const a = d.afa;
    const geb = Number(a.gebaeudeanteil);
    if (!(geb > 0)) body.afa_vergleich = { ok: false, fehler: 'gebaeudeanteil fehlt oder ist nicht positiv' };
    else {
      const opt = {
        gebaeudeanteil: geb,
        grenzsteuersatz: Number(a.grenzsteuersatz) > 0 ? Number(a.grenzsteuersatz) : 0.42,
        standardAfaSatz: (Number(u.eingabe.baujahr) < 1925) ? 0.025 : 0.02,
        gutachterkosten: Number(a.gutachterkosten) >= 0 && a.gutachterkosten != null ? Number(a.gutachterkosten) : 1500,
        abzinsung: a.abzinsung != null && Number(a.abzinsung) >= 0 ? Number(a.abzinsung) : ABZINSUNG
      };
      const vorsichtig = K.calcAfaVergleich(Object.assign({}, opt, { rnd: s.bis }));
      const guenstig = K.calcAfaVergleich(Object.assign({}, opt, { rnd: s.von }));
      body.afa_vergleich = { ok: !!(vorsichtig.valid && guenstig.valid), annahmen: opt,
        bei_bis: vorsichtig, bei_von: guenstig };
    }
  }
  return { status: 200, body };
}

/** Ganzer Ablauf mit Schutz. req.body sind die Rohbytes (express.raw). */
async function bearbeiten(req) {
  const k = hpe.konfig();
  if (!k) return fehler(503, 'processing_failed', 'Not configured.');
  const rumpf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
  const kopf = {};
  Object.keys(req.headers || {}).forEach((h) => { kopf[h.toLowerCase()] = req.headers[h]; });
  const ip = req.ip || (req.socket && req.socket.remoteAddress);
  const nein = hpe.pruefeUnterschrift(k, 'POST', PFAD, kopf, rumpf, Math.floor(Date.now() / 1000), ip);
  if (nein) {
    console.warn('[homepage-rnd] abgewiesen: ' + nein.warum);
    return { status: nein.status, body: nein.body };
  }
  const n = zaehlen();
  if (n > tagesDeckel()) return fehler(429, 'rate_limited', 'Daily limit reached.');
  let d;
  try { d = JSON.parse(rumpf.toString('utf8')); } catch (e) { return fehler(400, 'validation_failed', 'Body is not JSON.'); }
  const t0 = Date.now();
  const r = rechnen(d);
  console.log('[homepage-rnd] status=' + r.status + ' ms=' + (Date.now() - t0) + ' heute=' + n
    + (d && d.external_ref ? ' ref=' + String(d.external_ref).slice(0, 60) : ''));
  return r;
}

module.exports = { PFAD, ABZINSUNG, uebersetzen, rechnen, bearbeiten, _zaehler: () => _zaehler };
