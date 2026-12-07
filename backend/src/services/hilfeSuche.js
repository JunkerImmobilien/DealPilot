'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/hilfeSuche.js — v6430 · Die GANZE Hilfe für den Connector (hilfe_suchen in Claude und ChatGPT)
 *
 * Marcel 07.12.2026: „Wenn du Fragen rund um die Immobilien hast, dass du ihn dann auch fragen kannst. Also dass auch die gesamte
 * Hilfe da mit drin ist und dass du auch von außerhalb noch Daten dazuholen kannst.“
 *
 * GEMESSEN vorher (20 typische Fragen, tools/mcp-hilfe-pruefen.mjs Teil A): hilfe_suchen las nur die 199 Abschnitte des
 * Hilfe-Fensters (services/hilfeWissen.js). Es fehlten die Feld-Erklärungen (112, z. B. Erbbaurecht, Spekulationsfrist), die
 * Fähigkeiten in Claude (82, z. B. Jahresabschluss), der Prozess-Atlas, das Glossar und die Fragen der Website, die Videothek und
 * jeder Sprung in die App. „Wie funktioniert die Spekulationsfrist?“ fand nichts, „Was kostet DealPilot?“ fand Zinsrisiko.
 *
 * DIE TEXTE WERDEN NICHT ABGESCHRIEBEN. tools/frontend-konstanten.mjs legt in generated/frontend-konstanten.json ab:
 *   daten.hilfe_gesamt.pilot      window.DpPilotWissen (tools/pilot-wissen.mjs): Hilfe, Claude, Feld-Erklärungen, Schnellzugriffe,
 *                                 Synonyme, je Rubrik Videos, Atlas-Ablauf und Ziel in der App. Dieselbe Basis wie der Pilot (F1).
 *   daten.hilfe_gesamt.atlas      Stationen des Prozess-Atlas
 *   daten.hilfe_gesamt.glossar    Glossar der Website (Begriff, Erklärung, Adresse)
 *   daten.hilfe_gesamt.videothek  Lernvideos mit Kapiteln
 *   daten.landing_fragen          Fragen der Website (fragen.html)
 *
 * DIE SUCHE IST DIE DES PILOTEN. norm, woerter, gleich, formen und die Punkte sind aus frontend/js/pilot-eins.js (suche)
 * übernommen, damit Claude dieselben Antworten findet wie F1 in der App. tools/mcp-hilfe-pruefen.mjs lässt beide über die 30
 * Prüffragen des Piloten (tools/pilot-tabelle.mjs TESTFRAGEN) laufen und verlangt im Modus „wie der Pilot“ denselben ersten
 * Treffer. Wer pilot-eins.js suche() ändert, ändert hier mit, sonst wird der Prüfer rot.
 *
 * Für den Connector (Modus gesamt) kommen drei Dinge dazu, alle im Prüfer belegt:
 *   · Claude-Einträge stehen nicht hinten (die Frage kommt ja aus Claude)
 *   · Zusammensetzungen zählen nur halb, wenn das Fragewort das LÄNGERE ist („Kappungsgrenze“ ist nicht „15%-Grenze“)
 *   · ein Fachwort, das wörtlich im Text steht, zählt mehr, und fachliche Synonyme (Spekulationsfrist und Zehnjahresfrist)
 * Ohne Treffer über der Schwelle kommt ein Treffer im Text mit dem Vermerk „im Text erwähnt“, nie ein erfundener.
 * Kundentexte hier ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen.
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');

let _k = null;
function konstanten() {
  if (_k) return _k;
  try { _k = require(path.join(__dirname, '..', 'generated', 'frontend-konstanten.json')); } catch (e) { _k = { daten: {} }; }
  return _k;
}
function _setzeKonstanten(k) { _k = k; _idx = null; _idxG = null; }
function gesamtDaten() { const d = konstanten().daten || {}; return d.hilfe_gesamt || null; }

const SITE = 'https://dealpilot.immo';

/* ── die Suche des Piloten (frontend/js/pilot-eins.js), unverändert ── */
const STOP = ' claude claudes dealpilot ich du mir mich mein meine meinen meiner meinem dein deine das der die den dem des ein eine einen '
  + 'einem einer und oder wie was wo wann warum wer ist sind bin auch geht gehts es mit von zu zum zur im in an am auf fuer bei aus ob wenn '
  + 'dann dass noch bitte gibt habe hat haben etwas alles mal so da hier wird werden kann kannst koennen konnte darf denn eigentlich '
  + 'welche welches welcher dafuer damit dir dich sich man uns unsere ja eigene eigenen machen macht mache tun geben gib gibst bedeutet '
  + 'heisst ueber einen sehe sieht zeigt zeigen funktioniert ';
function norm(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/<[^>]+>/g, ' ')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é/g, 'e')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function woerter(s) { return norm(s).split(' ').filter((w) => w.length >= 2 && STOP.indexOf(' ' + w + ' ') < 0); }
/** wie pilot-eins.js gleich(), dazu die Art: 'voll' oder 'teil' (Zusammensetzung, das Fragewort a ist das längere) */
function gleichArt(a, b) {
  if (a === b) return 'voll';
  const k = a.length < b.length ? a : b, l = a.length < b.length ? b : a;
  let i = 0;
  while (i < k.length && k.charAt(i) === l.charAt(i)) i++;
  if (i === k.length) return ((k.length >= 4 && (l.length - k.length <= 3 || k.length >= 6)) || (k.length === 3 && l.length - k.length <= 2)) ? 'voll' : null;
  if (i >= 5 && i >= k.length - 3) return 'voll';
  if (k.length >= 4) {
    const e = l.length - k.length;
    for (let n = 0; n <= 2; n++) {
      if (l.slice(e - n, l.length - n) === k && (n === 0 || /^(n|en|e)$/.test(l.slice(l.length - n)))) return e - n >= 2 ? (l === a ? 'teil' : 'voll') : null;
    }
  }
  return null;
}
function gleich(a, b) { return !!gleichArt(a, b); }
/** bester Treffer einer Wortform-Liste in einer Wortliste: 'voll' | 'teil' | null */
function trifftArt(liste, formen) {
  let best = null;
  for (let i = 0; i < formen.length; i++) {
    for (let j = 0; j < liste.length; j++) {
      const g = gleichArt(formen[i], liste[j]);
      if (g === 'voll') return 'voll';
      if (g) best = 'teil';
    }
  }
  return best;
}
function formen(w, syn) {
  const f = [w];
  syn.forEach((g) => { if (g.some((x) => gleich(x, w))) g.forEach((x) => { if (f.indexOf(x) < 0) f.push(x); }); });
  return f;
}

/* Fachliche Synonyme NUR für den Connector (Modus gesamt). Keine Inhalte, nur Wortformen, die in den Quellen vorkommen. */
const FACH_SYN = [
  ['spekulationsfrist', 'zehnjahresfrist', 'veraeusserungsgeschaeft', 'spekulationssteuer'],
  ['liegenschaftszins', 'liegenschaftszinssatz'],
  ['kappungsgrenze', 'kappung'],
  ['mietpreisbremse', 'mietbremse'],
  ['jahresabschluss', 'jahresabgleich', 'festschreiben'],
  ['beleg', 'belege', 'rechnung', 'rechnungen', 'quittung'],
  ['hochladen', 'einlesen', 'upload'],
  ['afa', 'abschreibung', 'absetzung'],
  ['dscr', 'schuldendienstdeckung', 'kapitaldienstdeckung'],
  ['ltv', 'beleihungsauslauf'],
  ['restnutzungsdauer', 'rnd'],
  ['verkehrswert', 'marktwert'],
  ['bodenrichtwert', 'brw'],
  ['15', 'fuenfzehn']
];

/* Felder-Gruppe der Feld-Erklärung → Reiter für den Sprung (sprung.js REITER) und Rubrik für Videos */
const FELD_REITER = { tab1: 's0', tab2: 's1', tab3: 's2', tab4: 's3-tax', tab5: 's3', tab6: 's4', tab7: 's5', tab8: 's6', rnd: 's0', pa: 's5' };
const FELD_RUBRIK = { tab1: 'reiter', tab2: 'reiter', tab3: 'zielbild', tab4: 'steuer_tief', tab5: 'finanzierung', tab6: 'reiter', tab7: 'ki',
  tab8: 'kennzahlen', rnd: 'zielbild', pa: 'bestand', profil: 'einstellungen' };
const REITER_NAME = { s0: 'Objekt', s1: 'Investition', s2: 'Miete', s3: 'Finanzierung', 's3-tax': 'Steuer', s4: 'Bewirtschaftung', s5: 'Pilot-Analyse', s6: 'Bewertung', s8: 'Deal-Aktion' };

/* Fachfrage: nach einem Begriff, nicht nach einer Bedienung */
const FACHFRAGE = /^(was (ist|sind|bedeutet|bedeuten|heisst|meint|versteht man)|wie funktioniert|wie funktionieren|wie berechnet|wie rechnet|erklaer|wofuer steht|definition)\b/;
function istFachfrage(q) { return FACHFRAGE.test(norm(q)); }
const DEFINITION_RUBRIK = { glossar: true, kennzahlen: true, felder: true };

let _idx = null, _idxG = null;
function _index(gesamt) {
  if (gesamt ? _idxG : _idx) return gesamt ? _idxG : _idx;
  const G = gesamtDaten();
  if (!G) return null;
  const W = G.pilot;
  const syn = (W.synonyme || []).map((g) => g.map(norm)).concat(gesamt ? FACH_SYN : []);
  const rub = {}; (W.rubriken || []).forEach((r) => { rub[r.id] = r; });
  const L = (W.eintraege || []).map((e) => ({ e: e, f: woerter(e.frage), w: woerter((e.worte || '') + ' ' + (e.tip ? e.tip.replace(/^[a-z0-9]+\./, '').replace(/[_.]/g, ' ') : '')),
    t: woerter(String(e.a || '') + ' ' + (e.sagen || '') + ' ' + (e.bsp || '') + ' ' + (rub[e.r] ? rub[e.r].titel : '')) }));
  (W.aktionen || []).forEach((a) => {
    L.push({ e: { id: a.id, r: '', frage: a.t, a: a.b, q: 'aktion', ziel: a.ziel }, f: woerter(a.t), w: woerter(a.w), t: woerter(a.b) });
  });
  L.forEach((z) => { z.tn = gesamt ? new Set(z.t) : null; });
  const I = { syn: syn, L: L, R: rub, gesamt: !!gesamt };
  if (gesamt) _idxG = I; else _idx = I;
  return I;
}

/**
 * Die Suche des Piloten. → [{e, p}] absteigend, ab der Schwelle 6.
 * opts.frei(schluessel) → bool (Vorschau), opts.gesamt: Modus des Connectors, opts.rubrik: nur diese Rubrik, opts.text: Schwelle 4
 */
function pilotSuche(q, n, opts) {
  opts = opts || {};
  const I = _index(!!opts.gesamt);
  if (!I) return [];
  const frei = typeof opts.frei === 'function' ? opts.frei : () => false;
  const w = woerter(q), nq = norm(q);
  if (!w.length) return I.L.filter((z) => norm(z.e.frage) === nq && (!z.e.vorschau || frei(z.e.vorschau))).slice(0, n || 8).map((z) => ({ e: z.e, p: 20 }));
  const F = w.map((x) => formen(x, I.syn));
  const mitClaude = / claude /.test(' ' + nq + ' ');
  const fach = istFachfrage(q);
  const res = [];
  I.L.forEach((z) => {
    if (opts.rubrik && z.e.r !== opts.rubrik) return;
    if (z.e.vorschau && !frei(z.e.vorschau)) return;
    let p = 0, treffer = 0, inF = 0;
    F.forEach((fo) => {
      let b;
      if (I.gesamt) {
        const wert = (formen) => {
          const af = trifftArt(z.f, formen), aw = af === 'voll' ? null : trifftArt(z.w, formen), at = af || aw ? null : trifftArt(z.t, formen);
          return af === 'voll' ? 6 : (aw === 'voll' ? 5 : (af === 'teil' || aw === 'teil' ? 3 : (at === 'voll' ? 2 : (at === 'teil' ? 1 : 0))));
        };
        /* ein Synonym zählt weniger als das Wort selbst („abschreiben“ einer Aufnahme ist keine AfA) */
        const b0 = wert([fo[0]]);
        b = fo.length > 1 ? Math.max(b0, wert(fo) - 2) : b0;
        /* Fachwort wörtlich im Text (ab sechs Buchstaben): zählt mehr als eine Zusammensetzung im Titel */
        if (fo[0].length >= 6 && z.tn.has(fo[0])) b += 2;
      } else {
        b = trifftArt(z.f, fo) ? 6 : (trifftArt(z.w, fo) ? 5 : (trifftArt(z.t, fo) ? 2 : 0));
      }
      if (b) treffer++;
      if (b >= 6) inF++;
      if (b >= 5 && (z.f.indexOf(fo[0]) >= 0 || z.w.indexOf(fo[0]) >= 0)) b += 1;
      p += b;
    });
    if (!p) return;
    if (treffer === F.length) p += 3;
    if (norm(z.e.frage) === nq) p += 6;
    else if (z.e.q === 'aktion') p -= 1;
    /* im Connector: Claude-Einträge gleichauf, nur bei Fachfragen („was ist“, „wie funktioniert“) hinten wie im Piloten */
    if (z.e.r === 'claude' && !opts.rubrik) p += mitClaude ? 6 : (I.gesamt && !fach ? 0 : -6);
    if (I.gesamt && fach && DEFINITION_RUBRIK[z.e.r]) p += 2;
    if (I.gesamt && fach && z.e.q === 'aktion') p -= 3;   /* „Wie funktioniert der Quick-Check?“ will die Erklärung, nicht den Startknopf */
    p += inF / (z.f.length + 1);
    res.push({ e: z.e, p: p });
  });
  res.sort((a, b) => b.p - a.p);
  return res.filter((r) => r.p >= (opts.text ? 4 : 6)).slice(0, n || 8);
}

/* ── weitere Quellen: Glossar, Fragen der Website, Videothek, Prozess-Atlas ── */
/* Für Glossar, Website, Videos und Atlas strenger als der Pilot: gleiches Wort oder gleicher Anfang ab fünf Buchstaben
   (höchstens drei Zeichen Unterschied), keine Zusammensetzung. Gemessen: „Jahresabschluss“ traf sonst „Jahren“, „Liegenschaftszins“
   traf „Zins und Tilgung“. */
function streng(a, b) {
  if (a === b) return true;
  const k = a.length < b.length ? a : b, l = a.length < b.length ? b : a;
  return k.length >= 5 && l.startsWith(k) && l.length - k.length <= 3;
}
function strengIn(liste, formen) { return formen.some((x) => liste.some((y) => streng(x, y))); }
/** → { p, titel } p: Punkte, titel: mindestens ein Fragewort im Titel */
function _punkte(q, f, t, syn) {
  const w = woerter(q);
  if (!w.length) return { p: 0, titel: false };
  let p = 0, tr = 0, titel = false, nt = 0;
  w.forEach((x) => {
    /* Synonyme nur, wenn das Fragewort streng zur Gruppe gehört (sonst zog „Liegenschaftszins“ über „zins“ die Finanzierung heran) */
    const fo = [x]; syn.forEach((g) => { if (g.some((y) => streng(y, x))) g.forEach((y) => { if (fo.indexOf(y) < 0) fo.push(y); }); });
    let b = 0;
    if (strengIn(f, [x])) { b = 6; titel = true; nt++; } else if (strengIn(f, fo)) { b = 4; titel = true; nt++; } else if (strengIn(t, [x])) b = 2; else if (strengIn(t, fo)) b = 1;
    if (b) tr++;
    p += b;
  });
  if (tr === w.length) p += 3;
  return { p: p, titel: titel, alle: tr === w.length, nt: nt };
}
function glossarSuche(q, n) {
  const G = gesamtDaten(); if (!G) return [];
  const syn = _index(true).syn;
  /* Begriff im Titel, oder alle Fragewörter wörtlich in der Erklärung („Mietpreisbremse“ steht beim Mietpotenzial) */
  return (G.glossar || []).map((g) => Object.assign({ g: g }, _punkte(q, woerter(g.begriff), woerter(g.text), syn)))
    .filter((x) => (x.titel && x.p >= 6) || (x.alle && x.p >= 5 && woerter(q).every((w) => w.length >= 8)))   /* nur Fachwörter im Text, nicht „kostet“ */.sort((a, b) => b.p - a.p).slice(0, n || 3)
    .map((x) => ({ begriff: x.g.begriff, text: x.g.text, url: x.g.url, punkte: x.p, im_titel: x.titel }));
}
function websiteSuche(q, n) {
  const syn = _index(true).syn;
  const L = (konstanten().daten || {}).landing_fragen || [];
  return L.map((f) => Object.assign({ f: f }, _punkte(q, woerter(f.frage), woerter(f.antwort), syn)))
    .filter((x) => x.titel && x.alle && x.p >= 9).sort((a, b) => b.p - a.p).slice(0, n || 2)
    .map((x) => ({ frage: x.f.frage, antwort: x.f.antwort, url: SITE + '/fragen.html', punkte: x.p }));
}
function videoUrl(id, t) { return SITE + '/videothek.html?v=' + encodeURIComponent(id) + (t ? '&t=' + Math.round(t) : ''); }
function videoSuche(q, n) {
  const G = gesamtDaten(); if (!G) return [];
  const syn = _index(true).syn;
  const out = [];
  (G.videothek || []).forEach((v) => {
    const pv = _punkte(q, woerter(v.titel), woerter(v.unterzeile + ' ' + v.nutzen), syn);
    let p = pv.titel && (pv.alle || pv.nt >= 2) ? Math.max(pv.p + 1, 8) : 0, kap = null;   /* Titel trägt alle Fragewörter (auch als Synonym) oder zwei davon („Das Bank-PDF“) */
    (v.kapitel || []).forEach((k) => {
      const pk = _punkte(q, woerter(k.titel + ' ' + k.stichworte), [], syn);
      if (pk.alle && pk.p >= 9 && (!kap || pk.p > kap.p)) kap = { titel: k.titel, t: k.t, p: pk.p };
    });
    if (kap) p = Math.max(p, kap.p - 1);
    if (p >= 8) out.push({ id: v.id, titel: v.titel, unterzeile: v.unterzeile, kapitel: kap ? { titel: kap.titel, t: kap.t } : null, url: videoUrl(v.id, kap && kap.t), punkte: p });
  });
  return out.sort((a, b) => b.punkte - a.punkte).slice(0, n || 3);
}
function atlasSuche(q, n, frei) {
  const G = gesamtDaten(); if (!G) return [];
  const w = woerter(q); if (!w.length) return [];
  const r = [];
  (G.atlas || []).forEach((s) => {
    if (s.vorschau && !frei(s.vorschau)) return;
    const tt = woerter(s.t + ' ' + s.k), dd = woerter(s.d);
    let p = 0, m = 0;
    w.forEach((x) => { if (strengIn(tt, [x])) { p += 3; m++; } else if (strengIn(dd, [x])) { p += 1; m++; } });
    if (p >= 3 && m === w.length) r.push({ s: s, p: p });
  });
  r.sort((a, b) => b.p - a.p);
  return r.slice(0, n || 3).map((x) => ({ ablauf: x.s.prozess, ablauf_id: x.s.pid, station: x.s.t, kurz: x.s.k, text: x.s.d, station_id: x.s.id }));
}

/* ── welches DealPilot-Werkzeug die Zahl zum eigenen Objekt liefert ── */
const WERKZEUG_FUER = [
  [/\b(kostet|kosten|preis|preise|paket|pakete|abo|kontingent|tarif)\b/, 'pakete_und_preise', 'Preise, Pakete und dein Kontingent'],
  [/kappungsgrenze|mietpreisbremse|vergleichsmiete|mietspiegel|mieterhoehung|miete erhoehen/, 'mietspiegel', 'die zulässige Miete und die Kappungsgrenze an der Adresse deines Objekts'],
  [/spekulationsfrist|zehnjahresfrist|veraeusserung|verkauf|verkaufen|exit/, 'objekt_verkauf', 'Frist, Gewinn und Erlös beim Verkauf deines Objekts'],
  [/jahresabschluss|jahresabgleich|festschreiben/, 'jahresabschluss', 'den Jahresabschluss deines Objekts Schritt für Schritt'],
  [/(beleg|unterlage|rechnung|dokument).*(hochlad|einles|upload|\bhoch\b)|(hochlad|einles|upload).*(beleg|unterlage|rechnung|dokument)/, 'unterlagen_hochladen', 'das Hochladen von Belegen und Unterlagen direkt aus dem Chat'],
  [/(verbind|einricht|verknuepf|koppel).*(vivi|telegram|hub|makler|immometrica|api)|(vivi|telegram|hub|immometrica).*(verbind|einricht|verknuepf|koppel)/, 'integration_einrichten', 'das Verbinden des Dienstes mit deinem Konto'],
  [/liegenschaftszins|sachwertfaktor|bodenrichtwert|verkehrswert|marktwert|wertermittlung|ertragswert|sachwert/, 'marktbericht_preis', 'den Wert deines Objekts nach den Verfahren der Gutachterausschüsse'],
  [/energieausweis|heizung|gebaeudemodernisierung|\bgeg\b|energieklasse/, 'objekt_energie', 'Energieausweis, Heizung und Pflichten deines Objekts'],
  [/\b(frist|fristen|termin|termine|zinsbindung)\b/, 'objekt_termine', 'die Termine und Fristen deiner Objekte'],
  [/\b(afa|abschreibung|anlage v|werbungskosten|steuer)\b/, 'steuer_je_jahr', 'die Steuerwerte deines Objekts je Jahr'],
  [/\b(dscr|ltv|cashflow|rendite|score|beleihungsauslauf)\b/, 'objekt_kennzahlen', 'diese Kennzahl für dein Objekt']
];
function werkzeugFuer(q) {
  const n = norm(q);
  for (const [re, name, wofuer] of WERKZEUG_FUER) if (re.test(n)) return { name: name, wofuer: wofuer };
  return null;
}
/* aktuelle Daten von außen, die DealPilot nicht führt: hier darf Claude die eigene Websuche ergänzen */
const EXTERN = /\b(aktuell|aktuelle|aktuellen|heute|derzeit|momentan|gerade|neueste|neuesten)\b.*\b(zins|zinsen|bauzins|bauzinsen|leitzins|inflation|nachrichten|news|gesetz|reform|markt)\b|\b(bauzins|bauzinsen|leitzins|ezb|inflation|nachrichten|news|gesetzesaenderung|reform)\b/;
const EXTERN_TEXT = 'Aktuelle Daten von außerhalb (zum Beispiel Bauzinsen, Leitzins, Nachrichten, neue Gesetze) führt DealPilot hier nicht. '
  + 'Du darfst sie mit deiner eigenen Websuche ergänzen. Kennzeichne sie dann als externe Quelle mit Stand und Fundstelle. '
  + 'Zahlen zu Objekten, Miete, Steuer, Bewertung und Markt kommen weiter aus den DealPilot-Werkzeugen, sie bleiben maßgeblich.';

/* HTML der Hilfe → Text (wie tools/frontend-konstanten.mjs hilfeText) */
function text(s) {
  return String(s == null ? '' : s).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const QUELLE = { hilfe: 'Hilfe', claude: 'DealPilot für Claude', feld: 'Feld-Erklärung', aktion: 'Schnellzugriff' };

/** Vorschau-Schlüssel aller Quellen (für die Freigabe je Konto) */
function vorschauSchluessel() {
  const G = gesamtDaten(); if (!G) return [];
  const s = new Set();
  (G.pilot.eintraege || []).forEach((e) => { if (e.vorschau) s.add(e.vorschau); });
  (G.pilot.rubriken || []).forEach((r) => { if (r.vorschau) s.add(r.vorschau); });
  (G.atlas || []).forEach((a) => { if (a.vorschau) s.add(a.vorschau); });
  return [...s];
}

/**
 * suchen(frage, { frei: Set|fn, link: (werte) → url }) → Ergebnis der Ansicht „Hilfe“ (art 'hilfe')
 * link: Sprung in die App (services/mcp/integrationen.js appLink), ohne link keine App-Links.
 */
function suchen(frage, opt) {
  opt = opt || {};
  const fs = opt.frei instanceof Set ? opt.frei : new Set(Array.isArray(opt.frei) ? opt.frei : []);
  const frei = typeof opt.frei === 'function' ? opt.frei : (k) => fs.has(k);
  const link = typeof opt.link === 'function' ? opt.link : null;
  const G = gesamtDaten();
  const q = String(frage || '').trim().slice(0, 400);
  if (!G) return { ok: false, art: 'hilfe', frage: q, treffer: 0, hinweis: 'Die Hilfe ist gerade nicht geladen. Nenne den Weg: in DealPilot F1 drücken (der Pilot).' };
  let haupt = pilotSuche(q, 8, { gesamt: true, frei: frei }), imText = false;
  if (!haupt.length) { haupt = pilotSuche(q, 4, { gesamt: true, frei: frei, text: true }); imText = haupt.length > 0; }
  const R = {}; (G.pilot.rubriken || []).forEach((r) => { R[r.id] = r; });
  const eintrag = (x) => {
    const e = x.e, r = R[e.r] || null;
    const grp = e.tip ? e.tip.split('.')[0] : null;
    const reiter = (r && r.app && r.app.tab) || (grp && FELD_REITER[grp]) || null;
    const thema = r ? r.titel : (e.q === 'aktion' ? 'Schnellzugriff' : '');
    const out = { id: e.id, quelle: QUELLE[e.q] || 'Hilfe', thema: thema, titel: text(e.frage), text: text(e.a),
      wo: e.q === 'aktion' ? 'In DealPilot: ' + text(e.frage) : 'Pilot (F1) › ' + (thema ? thema + ' › ' : '') + text(e.frage) };
    if (e.sagen) out.so_fragen = e.sagen;
    if (link && e.q !== 'aktion' && e.r) out.link = link({ zu: 'hilfe', thema: e.r, abschnitt: text(e.frage) });
    if (link && reiter) out.app = { titel: 'Reiter ' + (REITER_NAME[reiter] || reiter) + ' öffnen', link: link({ zu: '1', reiter: reiter }) };
    else if (link && e.ziel && e.ziel.aktion === 'settings') out.app = { titel: 'Einstellungen öffnen', link: link({ zu: 'einstellungen' }) };
    const ra = r && r.atlas && (!r.vorschau || frei(r.vorschau)) ? r.atlas : null;
    if (link && ra && G.pilot.atlas && G.pilot.atlas[ra]) out.atlas = { titel: 'Ablauf im Prozess-Atlas', ablauf: G.pilot.atlas[ra], link: link({ zu: 'atlas', thema: ra }) };
    out._rubrik = e.r || (grp && FELD_RUBRIK[grp]) || null;
    return out;
  };
  const treffer = haupt.map(eintrag);
  /* Videos: zuerst die direkt passenden, dann die der Rubrik des besten Treffers */
  const werkzeug = werkzeugFuer(q);
  /* Preisfragen gehören an pakete_und_preise, dort kein Lernvideo aus einem Kapitel „Kosten“ */
  const videos = werkzeug && werkzeug.name === 'pakete_und_preise' ? [] : videoSuche(q, 3);
  const vt = {}; (G.videothek || []).forEach((v) => { vt[v.id] = v; });
  const rubVideos = [];
  treffer.slice(0, 2).forEach((t) => { const rr = R[t._rubrik] || R[FELD_RUBRIK[t._rubrik]]; ((rr && rr.videos) || []).forEach((id) => { if (rubVideos.indexOf(id) < 0) rubVideos.push(id); }); });
  if (!(werkzeug && werkzeug.name === 'pakete_und_preise')) rubVideos.forEach((id) => { if (videos.length < 3 && vt[id] && !videos.some((v) => v.id === id)) videos.push({ id: id, titel: vt[id].titel, unterzeile: vt[id].unterzeile, kapitel: null, url: videoUrl(id) }); });
  const ablaeufe = atlasSuche(q, 3, frei).map((a) => Object.assign(a, link ? { link: link({ zu: 'atlas', thema: a.ablauf_id, station: a.station_id }) } : {}));
  const glossar = glossarSuche(q, 3);
  const website = websiteSuche(q, 2);
  const extern = EXTERN.test(norm(q)) ? { erlaubt: true, hinweis: EXTERN_TEXT } : null;
  const r0 = treffer[0] ? treffer[0]._rubrik : null;
  treffer.forEach((t) => { delete t._rubrik; });

  let antwort = treffer[0] || null, weitere = treffer.slice(1, 6);
  /* Fachfrage („Was ist der Liegenschaftszins?“): die Erklärung des Begriffs vor der Bedienung. Hat die App selbst eine Erklärung
     (Glossar, Kennzahlen, Feld) mit dem Begriff im Titel, bleibt sie vorn, sonst das Glossar der Website: mit dem Begriff im Titel,
     oder mit dem Begriff wörtlich in der Erklärung, wenn auch der Treffer der App ihn nicht im Titel trägt („Kappungsgrenze“ steht
     beim Mietpotenzial, die App hatte nur „Zulässig nach § 558 BGB“). */
  const qw = woerter(q);
  const titelHat = (t) => { const tw = woerter(t); return qw.every((x) => strengIn(tw, formen(x, _index(true).syn))); };
  const appBleibt = antwort && titelHat(antwort.titel) && (DEFINITION_RUBRIK[r0] || !(glossar[0] && glossar[0].im_titel));
  if (istFachfrage(q) && glossar[0] && !appBleibt && (glossar[0].im_titel || !(antwort && titelHat(antwort.titel)))) {
    antwort = { id: 'glossar', quelle: 'Glossar', thema: 'Glossar', titel: glossar[0].begriff, text: glossar[0].text, wo: 'Glossar der Website', link: glossar[0].url };
    weitere = treffer.slice(0, 5);
  }
  if (!antwort && glossar[0]) antwort = { id: 'glossar', quelle: 'Glossar', thema: 'Glossar', titel: glossar[0].begriff, text: glossar[0].text, wo: 'Glossar der Website', link: glossar[0].url };
  if (!antwort && website[0]) antwort = { id: 'website', quelle: 'Fragen der Website', thema: 'Fragen', titel: website[0].frage, text: website[0].antwort, wo: 'Fragen der Website', link: website[0].url };
  const anzahl = treffer.length + glossar.length + website.length + ablaeufe.length + videos.length;
  const knoepfe = [];
  if (antwort && antwort.app) knoepfe.push({ titel: antwort.app.titel, link: antwort.app.link });
  if (antwort && antwort.link) knoepfe.push({ titel: antwort.id === 'glossar' ? 'Im Glossar lesen' : (antwort.id === 'website' ? 'Auf der Website lesen' : 'Im Piloten öffnen'), link: antwort.link });
  if (videos[0]) knoepfe.push({ titel: 'Video ansehen', link: videos[0].url });
  if (antwort && antwort.atlas && !ablaeufe.length) knoepfe.push({ titel: 'Im Prozess-Atlas zeigen', link: antwort.atlas.link });
  /* das Werkzeug für die eigene Zahl steht als eigener Block (Ansicht) bzw. eigene Zeile (Text), mit der fertigen Bitte an den Chat */
  if (werkzeug) werkzeug.nachricht = 'Bitte nimm ' + werkzeug.name + ' für ' + werkzeug.wofuer + '. Meine Frage war: ' + q;
  return {
    ok: true, art: 'hilfe', version: 'v6430', frage: q,
    treffer: anzahl,
    im_text: imText || undefined,
    antwort: antwort,
    weitere: weitere.map((t) => Object.assign({}, t, { text: t.text.length > 600 ? t.text.slice(0, 600).replace(/\s+\S*$/, '') + ' …' : t.text })),
    glossar: glossar, website: website, videos: videos, ablaeufe: ablaeufe,
    werkzeug: werkzeug, extern: extern, knoepfe: knoepfe,
    /* wie bisher (services/mcp/soSagen.js, ältere Auswertungen): die besten Abschnitte als thema, ueberschrift, text */
    abschnitte: treffer.slice(0, 4).map((t) => ({ thema: t.thema, ueberschrift: t.titel, text: t.text.slice(0, 2500) }))
  };
}

module.exports = { suchen, pilotSuche, glossarSuche, websiteSuche, videoSuche, atlasSuche, werkzeugFuer, vorschauSchluessel, videoUrl,
  norm, woerter, gleich, gleichArt, EXTERN_TEXT, FACH_SYN, _setzeKonstanten };
