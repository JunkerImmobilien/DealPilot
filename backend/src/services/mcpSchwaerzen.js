'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpSchwaerzen.js — v5900 · DealPilot für Claude: Pseudonymisierung mit Rücktausch
 *
 * Marcel 03.12.2026: „Wenn was durchsucht wird, dass die Dokumente erst personenbezogene Daten geschwärzt werden,
 * damit wir kein Datenschutzthema bekommen.“ Abstimmung mit dem Hub am selben Tag: eine Einbahn-Schwärzung bricht
 * die schreibenden Werkzeuge (Claude entwirft „Hallo [Name]“, entwurf_senden schickt genau das). Deshalb:
 *
 *   · UMKEHRBAR. Personenbezogenes wird durch nummerierte Platzhalter ersetzt: [Name 1], [Mieter 1], [E-Mail 2],
 *     [Telefon 1], [IBAN 1], [BIC 1], [Konto 1], [Steuer-ID 1], [Steuernummer 1], [Anschrift 1], [Geburtsdatum 1].
 *     Gleicher Klartext = gleicher Platzhalter (innerhalb einer Zuordnung).
 *   · Die ZUORDNUNG liegt je Nutzer und Connector-Zugang NUR im Speicher dieses Prozesses, 2 Stunden nach dem
 *     letzten Zugriff verfällt sie. Nie in die Datenbank, nie ins Protokoll, nie an Claude.
 *   · RÜCKTAUSCH: vor jedem Werkzeugaufruf werden Platzhalter in den Argumenten durch den Klartext ersetzt
 *     („Stand [Name 1]“ kommt als „Stand Muster“ an, der Entwurf „Hallo [Name 1]“ als „Hallo Paula Muster“).
 *   · SPERRE: steht danach noch ein Platzhalter in den Argumenten (unbekannt, abgelaufen oder ein Einbahn-
 *     Platzhalter wie „[Name]“ aus der Unterlagen-Auswertung), wird der Aufruf abgewiesen. Nichts geht hinaus.
 *
 * Die Regeln für Fließtext kommen aus services/schwaerzen.js (v2210, Dokument-Import, Exposé, Support) - hier
 * werden sie nur nummeriert und umkehrbar gemacht und um das ergänzt, was in Mails und Kontaktdaten vorkommt
 * (Grußzeile, „Hallo Vorname“, Name vor einer Mailadresse, Telefon ohne „Tel.“, BIC, Konto, Steuernummer,
 * Straßenanschrift). Dazu Feldnamen: mv_mieter, mieter → [Mieter n]; eigentuemer, absender, empfaenger, von, an,
 * teilnehmer … → [Name n]; email, telefon, iban, geburtsdatum → ihr Typ.
 *
 * BLEIBT, mit Absicht: Beträge, Flächen, Baujahre, Vertragsdaten, PLZ allein, Ortsnamen allein, die Anschriften der
 * EIGENEN Objekte des Nutzers (sein Objekt, kein Dritter), Kennungen (UUID, n_…, Links) - die Zeile
 * „Entwurf-ID für entwurf_senden: n_…“ des Hubs bleibt Zeichen für Zeichen.
 *
 * GRENZE, ehrlich: Regeln finden Muster, keine Menschen. Ein Name ohne Signal (Anrede, Rolle, Grußzeile, Feldname,
 * Mailadresse) bleibt stehen, auch in einem Dateinamen.
 *
 * Stufe MCP_SCHWAERZEN (Umgebung, Vorgabe „alles“):
 *   alles      jede Ausgabe: DealPilot-Werkzeuge (Mieternamen, Unterlagen, Ablage, ViVi) und alle hub_-Werkzeuge
 *              (Mails, Entwürfe, Termine, Aufgaben, Ablage, Briefing)
 *   dokumente  nur Datei-, Ablage-, Beleg- und Unterlagen-Inhalte; Mails, Termine und Mieternamen im Klartext
 * Der Rücktausch und die Sperre gelten in beiden Stufen.
 * ═══════════════════════════════════════════════════════════════════════════ */
const basis = require('./schwaerzen');

const TYPEN = ['Name', 'Mieter', 'E-Mail', 'Telefon', 'IBAN', 'BIC', 'Konto', 'Steuer-ID', 'Steuernummer', 'Anschrift', 'Geburtsdatum'];
/* jedes Platzhalter-Muster, nummeriert oder nicht, auch die Einbahn-Platzhalter aus schwaerzen.js ([Datum], [Nummer]) */
const PLATZHALTER_ALLE = /\[(?:Name|Mieter|E-Mail|Telefon|IBAN|BIC|Konto|Steuer-ID|Steuernummer|Anschrift|Geburtsdatum|Datum|Nummer)(?: \d+)?\]/g;
const PLATZHALTER_NR = /\[(Name|Mieter|E-Mail|Telefon|IBAN|BIC|Konto|Steuer-ID|Steuernummer|Anschrift|Geburtsdatum) (\d+)\]/g;

const RUHE_MS = 2 * 60 * 60 * 1000;     /* 2 Stunden nach dem letzten Zugriff */
const MAX_EINTRAEGE = 5000;

function stufe() {
  const s = String(process.env.MCP_SCHWAERZEN || 'alles').trim().toLowerCase();
  return s === 'dokumente' ? 'dokumente' : 'alles';
}

/* ── Zuordnung (nur Speicher) ─────────────────────────────────────────── */
const _zuordnungen = new Map();
function _norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
function _aufraeumen(jetzt) {
  for (const [k, v] of _zuordnungen) if (jetzt - v.zuletzt > RUHE_MS) _zuordnungen.delete(k);
}
function _schluessel(userId, zugangId) { return String(userId) + '|' + String(zugangId == null ? '-' : zugangId); }

class Zuordnung {
  constructor() { this.vor = new Map(); this.rueck = new Map(); this.n = {}; this.zuletzt = Date.now(); this.eigene = []; this.eigeneBis = 0; this.eigeneMails = new Set(); this.eigeneNamen = new Set(); }
  platzhalter(typ, klar) {
    const k = _norm(klar);
    if (!k) return klar;
    /* v7150 · Marcel 09.12.2026: die EIGENE Mailadresse des Kontos bleibt stehen (sie muss ins Anfrageformular), nie die eines Dritten */
    if (typ === 'E-Mail' && this.eigeneMails.size && this.eigeneMails.has(k.toLowerCase())) return klar;
    /* v7170 · Marcel 09.12.2026: auch der EIGENE Name bleibt (Anfrageformular), nie der eines Dritten */
    if (typ === 'Name' && this.eigeneNamen.size && this.eigeneNamen.has(_namNorm(k))) return klar;
    const da = this.vor.get(k);
    if (da) return da;
    if (this.vor.size >= MAX_EINTRAEGE) return '[' + typ + ']';   /* Notbremse: Einbahn, Rücktausch weist dann ab */
    this.n[typ] = (this.n[typ] || 0) + 1;
    const p = '[' + typ + ' ' + this.n[typ] + ']';
    this.vor.set(k, p); this.rueck.set(p, k);
    return p;
  }
}

/** Zuordnung je Nutzer und Zugang holen (neu, wenn keine oder abgelaufen). */
function zuordnung(userId, zugangId) {
  const jetzt = Date.now();
  _aufraeumen(jetzt);
  const k = _schluessel(userId, zugangId);
  let z = _zuordnungen.get(k);
  if (!z) { z = new Zuordnung(); _zuordnungen.set(k, z); }
  z.zuletzt = jetzt;
  return z;
}
/** nur lesen, ohne anzulegen (Rücktausch) */
function _vorhanden(userId, zugangId) {
  const jetzt = Date.now();
  _aufraeumen(jetzt);
  const z = _zuordnungen.get(_schluessel(userId, zugangId));
  if (z) z.zuletzt = jetzt;
  return z || null;
}
/* nur für tools/mcp-schwaerzen-pruefen.mjs: Ablauf vorspulen */
function _altern(userId, zugangId, ms) { const z = _zuordnungen.get(_schluessel(userId, zugangId)); if (z) z.zuletzt -= ms; }

/* ── Eigene Objektanschriften (bleiben stehen) ────────────────────────── */
function _adrNorm(s) {
  return String(s || '').toLowerCase().replace(/stra(ß|ss)e|str\./g, 'str').replace(/[^a-z0-9äöü]/g, '');
}
function eigeneAnschriftenSetzen(z, liste) {
  z.eigene = (liste || []).map(_adrNorm).filter((x) => x.length >= 4);
}
/* v7150 · eigene Mailadresse(n) des Kontos (Anmeldeadresse), bleiben im Klartext. Nur gültige Adressen, klein geschrieben. */
/* v7170 · eigener Name des Kontos: ganz und ohne Anrede verglichen, klein, Leerraum vereinheitlicht. Nur Namen aus mindestens
   zwei Wörtern (ein Vorname allein ist zu oft auch der eines Dritten). */
function _namNorm(s) { return String(s || '').replace(/^(?:(?:Herr|Frau|Herrn|Dr\.|Prof\.)\s+)+/i, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function eigeneNamenSetzen(z, liste) {
  z.eigeneNamen = new Set((liste || []).map(_namNorm).filter((x) => x.split(' ').length >= 2 && x.length >= 5 && !/[@\d]/.test(x)));
}
function eigeneMailsSetzen(z, liste) {
  z.eigeneMails = new Set((liste || []).map((x) => String(x || '').trim().toLowerCase()).filter((x) => /^[^\s@<>\[\]]+@[^\s@<>\[\]]+\.[a-z]{2,}$/.test(x)));
}
function _istEigene(z, adr) {
  const m = String(adr).match(/^(.*?\d{1,4}\s?[a-zA-Z]?)(?![\d])/);
  const kopf = _adrNorm(m ? m[1] : adr);
  return !!(z && z.eigene && z.eigene.some((e) => e === kopf || (kopf.length >= 6 && (e.indexOf(kopf) === 0 || kopf.indexOf(e) === 0))));
}

/* ── Fließtext ────────────────────────────────────────────────────────── */
const BASIS_TYP = { Name: 'Name', Datum: 'Geburtsdatum', Anschrift: 'Anschrift', 'E-Mail': 'E-Mail', IBAN: 'IBAN' };
const NUMMER_TYP = { telefon: 'Telefon', steuer_id: 'Steuer-ID' };
const PH_BASIS = /\[(Name|Datum|Anschrift|E-Mail|IBAN|Nummer)\]/;

/* die Regeln aus schwaerzen.js, die auf ein schon gesetztes „[Name]“ aufbauen, sollen auch „[Name 3]“ finden */
const BASIS_REGELN = basis.REGELN.map((r) => ({
  name: r.name, ersatz: r.ersatz,
  re: new RegExp(r.re.source.split('\\[Name\\]').join('\\[(?:Name|Mieter)(?: \\d+)?\\]'), r.re.flags)
}));

function _gemeinsamVorn(a, b) { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }
function _gemeinsamHinten(a, b, vorn) {
  let i = 0;
  while (i < a.length - vorn && i < b.length - vorn && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

/* Treffer m, Ersatz r aus schwaerzen.js („Herr Muster“ → „Herr [Name]“): das Geheimnis ist der Teil von m, der in r
   durch Platzhalter ersetzt wurde. Mehrere Platzhalter („[Name], geb. [Datum]“) werden am Bindetext getrennt. */
function _nummerieren(z, regel, m, r) {
  let vorn = _gemeinsamVorn(m, r);
  /* nie in einen Platzhalter hinein: der gemeinsame Anfang endet spätestens vor dem ersten „[“ des Ersatzes */
  const erstes = r.search(PH_BASIS);
  if (erstes >= 0 && vorn > erstes) vorn = erstes;
  const hinten = _gemeinsamHinten(m, r, vorn);
  let mo = m.slice(vorn, m.length - hinten), mr = r.slice(vorn, r.length - hinten);
  /* endet der Ersatz-Mittelteil mitten in einem Platzhalter, die Grenze zurückschieben */
  const teile = mr.split(new RegExp('(' + PH_BASIS.source + ')'));
  /* teile: [glue0, '[X]', 'X', glue1, '[Y]', 'Y', glue2 …] */
  const typen = [], klebe = [];
  for (let i = 0; i < teile.length; i += 3) { klebe.push(teile[i]); if (i + 2 < teile.length) typen.push(teile[i + 2]); }
  const typVon = (t) => (t === 'Nummer' ? (NUMMER_TYP[regel] || 'Telefon') : (BASIS_TYP[t] || 'Name'));
  if (!typen.length) return m;
  /* Segmente im Original suchen: klebe[0] am Anfang, klebe[k] zwischen den Geheimnissen, klebe[last] am Ende */
  let pos = 0, ok = true;
  const geheim = [];
  if (klebe[0] && mo.indexOf(klebe[0]) === 0) pos = klebe[0].length; else if (klebe[0]) ok = false;
  for (let k = 0; ok && k < typen.length; k++) {
    const naechste = klebe[k + 1] || '';
    let ende;
    if (k === typen.length - 1) {
      ende = naechste ? mo.lastIndexOf(naechste) : mo.length;
      if (naechste && (ende < pos || ende + naechste.length !== mo.length)) { ok = false; break; }
    } else {
      ende = naechste ? mo.indexOf(naechste, pos + 1) : -1;
      if (ende < 0) { ok = false; break; }
    }
    geheim.push(mo.slice(pos, ende));
    pos = ende + naechste.length;
  }
  const ph = (typ, g) => { const vor = g.match(/^[\s.:,;]*/)[0], nach = g.match(/[\s,;]*$/)[0];
    const kern = g.slice(vor.length, g.length - nach.length); return kern ? vor + z.platzhalter(typ, kern) + nach : g; };
  let neu;
  if (ok && geheim.every((g) => g.trim())) {
    neu = klebe[0] || '';
    for (let k = 0; k < typen.length; k++) neu += ph(typVon(typen[k]), geheim[k]) + (klebe[k + 1] || '');
  } else {
    neu = ph(typVon(typen[0]), mo);
  }
  return m.slice(0, vorn) + neu + m.slice(m.length - hinten);
}

const NW = "(?:Dr\\.\\s?|Prof\\.\\s?)?[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?";
const NICHT_NAME = '(?!(?:Ihr|Ihre|Dein|Deine|Euer|Eure|Team|Die|Der|Das|Grüße|Grüsse|Gruesse|Gruß|Und|Sowie|Herr|Frau|Herrn)\\b)';
const STRASSE = "(?!(?:Stell|Park|Spiel|Arbeits|Abstell|Lager|Sitz|Stand|Kinder|Tief)(?:platz|garage))"
  + "[A-ZÄÖÜ][a-zäöüß\\-]*(?:straße|strasse|str\\.|weg|allee|gasse|platz|ring|damm|ufer|chaussee|pfad|steig|stieg)";

/* Eigene Regeln: Gruppe 1 = bleibt davor, Gruppe 2 = Geheimnis, Gruppe 3 = bleibt danach */
const EIGENE_REGELN = [
  { name: 'steuernummer', typ: 'Steuernummer',
    re: /(\b(?:Steuernummer|Steuer-Nr\.?|St\.?-?Nr\.?)\s*:?\s*)(\d{2,3}\s?\/\s?\d{3,4}\s?\/\s?\d{4,5})()/gi },
  { name: 'steuernummer_frei', typ: 'Steuernummer', re: /()(\b\d{2,3}\/\d{3,4}\/\d{4,5}\b)()/g },
  { name: 'bic', typ: 'BIC', re: /(\b(?:BIC|SWIFT(?:-Code)?)\s*:?\s*)([A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)(?![A-Za-z0-9])()/g },
  { name: 'konto', typ: 'Konto', re: /(\b(?:Kontonummer|Konto-Nr\.?|Kontonr\.?|Kto\.?-?Nr\.?|Konto)\s*:?\s*)(\d[\d ]{4,12}\d)(?!\d|[.,]\d)()/gi },
  { name: 'geburtsdatum_feld', typ: 'Geburtsdatum',
    re: /(\b(?:Geburtsdatum|Geb\.-Datum|Geburtstag)\s*:?\s*)(\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4})()/gi },
  /* Telefon ohne „Tel.“: +49 …, 0049 …, 0521 123456, 0171-2345678 - immer mit Trenner oder Ländervorwahl, mindestens 8 Ziffern */
  { name: 'telefon_frei', typ: 'Telefon', mindestZiffern: 8,
    re: /()((?<![\w\/.,+\-\]])(?:(?:\+|00)\d{2}[\s\-]?(?:\(0\)[\s\-]?)?[1-9]\d{1,4}(?:[\s\/\-]?\d{2,}){1,3}|0[1-9]\d{1,4}(?:[\s\/\-]\d{2,}){1,3}))(?![\w]|[.,]\d)()/g },
  /* Grußzeile: „Viele Grüße\nPaula Muster“ */
  { name: 'grusszeile', typ: 'Name',
    re: new RegExp('((?:(?:Mit\\s+)?(?:freundlichen|besten|herzlichen|vielen|liebe|beste|viele|herzliche|sonnige|schöne|Freundliche|Beste|Viele|Liebe|Herzliche)\\s+Gr(?:ü|ue)(?:ß|ss)en?|MfG|LG|VG|Gruß|Grüße|Gruss)[,!.]?[ \\t]*\\r?\\n+[ \\t]*)'
      + NICHT_NAME + '(' + NW + '(?:[ \\t]+' + NW + '){0,2})(?![a-zäöüß])()', 'g') },
  /* Anrede im Mailstil: „Hallo Paula,“ „Liebe Paula Muster!“ */
  { name: 'hallo', typ: 'Name',
    re: new RegExp('(\\b(?:Hallo|Hi|Hey|Moin|Servus|Liebe|Lieber|Guten\\s+(?:Morgen|Tag|Abend))[ \\t]+)'
      + '(?!(?:zusammen|alle|allerseits|Team|Kolleg\\w*|Leute|Damen|Herren|Herr|Frau|Herrn)\\b)' + NICHT_NAME
      + '(' + NW + '(?:[ \\t]+' + NW + ')?)([ \\t]*[,!\\n])', 'g') },
  /* Name vor einer (schon ersetzten) Mailadresse: „Paula Muster <[E-Mail 1]>“ */
  { name: 'name_vor_mail', typ: 'Name',
    re: new RegExp('("?)' + NICHT_NAME + '(' + NW + '(?:[ \\t]+' + NW + '){1,2})("?[ \\t]*[<(][ \\t]*\\[E-Mail \\d+\\][ \\t]*[>)])', 'g') },
  /* Straßenanschrift mit Hausnummer (und PLZ Ort); die eigenen Objektanschriften bleiben */
  { name: 'anschrift', typ: 'Anschrift', eigeneBleiben: true,
    re: new RegExp('()(' + STRASSE + '[ \\t]+\\d{1,4}[ \\t]?[a-zA-Z]?(?![\\w])(?:[ \\t]*-[ \\t]*\\d{1,4})?(?:,?[ \\t]+\\d{5}[ \\t]+[A-ZÄÖÜ][\\wäöüß.\\-]+(?:[ \\t][A-ZÄÖÜ][\\wäöüß.\\-]+)?)?)()', 'g') }
];

/* Kennungen schützen (UUID, n_…/dpm_…, Links), damit keine Regel sie als Telefon, IBAN o. ä. liest */
const SCHUTZ = /https?:\/\/[^\s"'<>]+|\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b|\b[a-z][a-z0-9]{0,7}_[A-Za-z0-9_\-]{3,}/g;

/** Fließtext pseudonymisieren. z = Zuordnung. */
function text(z, s) {
  if (typeof s !== 'string' || !s) return s;
  const geschuetzt = [];
  let t = s.replace(SCHUTZ, (m) => { geschuetzt.push(m); return '\uE000' + (geschuetzt.length - 1) + '\uE001'; });
  for (const r of BASIS_REGELN) {
    t = t.replace(r.re, function () {
      const m = arguments[0];
      const ersatz = r.ersatz.apply(null, arguments);
      if (ersatz === m) return m;
      return _nummerieren(z, r.name, m, ersatz);
    });
  }
  for (const r of EIGENE_REGELN) {
    t = t.replace(r.re, function (m, vor, geheim, nach) {
      if (!geheim || /\uE000/.test(geheim)) return m;
      if (r.mindestZiffern && geheim.replace(/\D/g, '').length < r.mindestZiffern) return m;
      if (r.eigeneBleiben && _istEigene(z, geheim)) return m;
      return (vor || '') + z.platzhalter(r.typ, geheim) + (nach || '');
    });
  }
  return t.replace(/\uE000(\d+)\uE001/g, (m, i) => geschuetzt[+i]);
}

/* ── Strukturen (Werkzeug-Ergebnisse) ─────────────────────────────────── */
const MIETER_FELD = /^(?:mv_)?mieter(?:_?name|in|_\d+)?$|^mietername$/i;
/* v6140c · Makler-Hub 0.42.0 liefert im Entwurf an (E-Mail) und an_name (Name): von_name und an_name zählen als Person */
const PERSON_FELD = /^(?:eigent(?:ue|ü)mer(?:_?name)?|verk(?:ae|ä)ufer(?:_?name)?|k(?:ae|ä)ufer(?:_?name)?|ansprechpartner(?:in)?|kontakt(?:person|_?name)?|absender(?:_?name)?|empf(?:ae|ä)nger(?:_?name)?|von(?:_?name)?|an(?:_?name)?|from|to|cc|bcc|teilnehmer(?:innen)?|person|kunde(?:_?name|nname)?|vorname|nachname|verwalter_?name|makler_?name|interessent(?:_?name|en)?|bewerber|antragsteller|unterzeichner|ersteller|zugewiesen_an|verantwortlich)$/i;
const MAIL_FELD = /^(?:e-?mail|mail|email_?adresse|absender_?mail|empf(?:ae|ä)nger_?mail|reply_to)$/i;
const TEL_FELD = /^(?:telefon(?:nummer)?|tel|mobil(?:nummer)?|handy|fax|phone)$/i;
const IBAN_FELD = /^iban$/i;
const GEB_FELD = /^(?:geburtsdatum|geb_?datum|geboren)$/i;
/* v5930 · Aussteller einer Rechnung: eine Firma oder Behörde bleibt lesbar („Stadtwerke Musterstadt GmbH“), ein Mensch
   (Handwerker als Einzelperson, privater Vermieter) wird [Name n]. Firma heißt: Rechtsform oder ein Wort einer Einrichtung. */
const AUSSTELLER_FELD = /^(?:aussteller(?:_?name)?|rechnungssteller|lieferant|leistungserbringer)$/i;
/* Rechtsform (juristische Person) oder Einrichtung. Gewerke (Maler, Dachdecker …) zählen NICHT: das sind oft Einzelunternehmer mit
   ihrem eigenen Namen, die werden [Name n]. */
const FIRMA = /(?<![A-Za-zÄÖÜäöüß])(?:GmbH|gGmbH|mbH|AG|KG|KGaA|OHG|GbR|PartG|UG|eG|SE|Ltd|Inc|e\.\s?V\.?)(?![A-Za-zÄÖÜäöüß])|(?<![A-Za-zÄÖÜäöüß])(?:Stadtwerke|Stadt|Gemeinde|Landkreis|Kreis|Amt|Finanzamt|Kasse|Sparkasse|Bank|Volksbank|Versicherung|Versorgung|Energie|Wasserverband|Abwasser|Entsorgung|Verband|Kammer|Wohnungseigentümergemeinschaft|WEG|Telekom|Vodafone|Deutsche Post|Bahn)(?![a-zäöüß])/;
const AUSLASSEN = /^(?:id|ids|.*_id|link|url|token|werkzeug|art|typ|status|ordner|mime|stufe|plan|produkt)$/i;

function _personAehnlich(v) {
  const s = String(v).trim();
  if (!s || s.length > 80 || /\d|@|\.[a-z]{2,4}$|\[/.test(s)) return false;
  return /^(?:(?:Herr|Frau|Dr\.|Prof\.)\s+)*[A-ZÄÖÜ][a-zäöüß'\-]+(?:\s+(?:von|van|de|zu)?\s*[A-ZÄÖÜ][a-zäöüß'\-]+){1,3}$/.test(s);
}

function _feldWert(z, typ, v) {
  if (typeof v !== 'string') return v;
  if (!v.trim()) return v;
  if (typ === 'Name' || typ === 'Mieter') {
    if (/@|</.test(v)) return text(z, v);
    if (/\d/.test(v) || v.length > 120) return text(z, v);
    if (/\[(?:Name|Mieter)/.test(v)) return v;
    return z.platzhalter(typ, v);
  }
  return z.platzhalter(typ, v);
}

/**
 * Ein Ergebnis (Objekt, Liste, Text) pseudonymisieren, ohne das Original zu ändern.
 * opt.namenFelder: auch „name“ als Person lesen, wenn der Wert wie ein Personenname aussieht (Hub-Ergebnisse).
 * opt.mieter: Mieter-Felder ersetzen (Stufe „alles“).
 */
function struktur(z, x, opt, kontext) {
  opt = opt || {};
  if (x == null) return x;
  if (typeof x === 'string') return text(z, x);
  if (typeof x !== 'object') return x;
  if (Array.isArray(x)) return x.map((e) => struktur(z, e, opt, kontext));
  const aus = {};
  /* Feldlisten der Form { feld: 'mv_mieter', wert: 'Paula Muster' } */
  const feldName = typeof x.feld === 'string' ? x.feld : (typeof x.schluessel === 'string' ? x.schluessel : null);
  for (const k of Object.keys(x)) {
    const v = x[k];
    if (AUSLASSEN.test(k) && typeof v !== 'object') { aus[k] = v; continue; }
    let typ = null;
    if (MIETER_FELD.test(k)) typ = opt.mieter === false ? null : 'Mieter';
    else if (PERSON_FELD.test(k)) typ = 'Name';
    else if (MAIL_FELD.test(k)) typ = 'E-Mail';
    else if (TEL_FELD.test(k)) typ = 'Telefon';
    else if (IBAN_FELD.test(k)) typ = 'IBAN';
    else if (GEB_FELD.test(k)) typ = 'Geburtsdatum';
    else if (AUSSTELLER_FELD.test(k)) {
      if (typeof v === 'string' && v.trim() && !FIRMA.test(v)) { aus[k] = _feldWert(z, 'Name', v); continue; }
      aus[k] = typeof v === 'string' ? text(z, v) : struktur(z, v, opt, kontext); continue;
    }
    else if (feldName && /^(?:wert|value|neu|alt)$/i.test(k) && MIETER_FELD.test(feldName)) typ = opt.mieter === false ? null : 'Mieter';
    else if (k === 'name' && (opt.namenFelder || kontext === 'person') && _personAehnlich(v)) typ = 'Name';
    /* v6360 · in einer Personenliste (interessenten, unterzeichner, teilnehmer …) ist name immer ein Mensch, auch ein einzelnes Wort („Müller“) */
    else if (k === 'name' && kontext === 'person' && typeof v === 'string' && v.trim() && v.length <= 80 && !/\d|@|\[/.test(v) && !FIRMA.test(v)) typ = 'Name';
    if (MIETER_FELD.test(k) && opt.mieter === false) { aus[k] = v; continue; }
    if (typ && typeof v === 'string') aus[k] = _feldWert(z, typ, v);
    else if (typ && Array.isArray(v)) aus[k] = v.map((e) => (typeof e === 'string' ? _feldWert(z, typ, e) : struktur(z, e, opt, 'person')));
    else if (typ && v && typeof v === 'object') aus[k] = struktur(z, v, opt, 'person');
    else aus[k] = struktur(z, v, opt, kontext);
  }
  return aus;
}

/**
 * v6360 · Jeden in dieser Zuordnung schon bekannten Klartext (Name, E-Mail, Telefon …) auch in Fließtext ersetzen. Der Makler-Hub
 * schreibt Namen ohne Signal („Nr. 3 EFH, Paula Muster, Schritt 1.2“), die keine Regel findet, die aber im selben Ergebnis als Feld
 * (eigentuemer, name) stehen und dort schon ersetzt wurden. Ganze Wörter, längste zuerst, mindestens 3 Zeichen.
 */
function bekannteErsetzen(z, s) {
  if (typeof s !== 'string' || !s || !z || !z.vor || !z.vor.size) return s;
  const l = [...z.vor.entries()].filter((e) => e[0].length >= 3 && !/^\[/.test(e[0])).sort((a, b) => b[0].length - a[0].length);
  let t = s;
  for (const [klar, ph] of l) {
    if (t.indexOf(klar) < 0) continue;
    const muster = klar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    t = t.replace(new RegExp('(?<![\\p{L}\\p{N}@._\\-])' + muster + '(?![\\p{L}\\p{N}@\\-])', 'gu'), (m) => ph);
  }
  return t;
}

/** Text, der JSON sein kann (Hub-Antworten): als Struktur bearbeiten, sonst als Fließtext. */
function textOderJson(z, s, opt) {
  if (typeof s !== 'string') return s;
  const t = s.trim();
  if ((t[0] === '{' || t[0] === '[')) {
    try {
      const j = JSON.parse(t);
      const neu = struktur(z, j, opt);
      return JSON.stringify(neu) === JSON.stringify(j) ? s : JSON.stringify(neu, null, 1);
    } catch (e) { /* kein JSON */ }
  }
  return text(z, s);
}

/* ── Rücktausch ───────────────────────────────────────────────────────── */
/**
 * Argumente zurücktauschen. → { ok, args } oder { ok:false, platzhalter:'[Name 3]', text }
 * Ohne Zuordnung (abgelaufen) bleibt jeder Platzhalter stehen und wird abgewiesen.
 */
function zuruecktauschen(userId, zugangId, args) {
  const z = _vorhanden(userId, zugangId);
  const offen = [];
  function tausch(s) {
    let r = s.replace(PLATZHALTER_NR, (m) => (z && z.rueck.has(m) ? z.rueck.get(m) : m));
    const rest = r.match(PLATZHALTER_ALLE);
    if (rest) rest.forEach((p) => { if (offen.indexOf(p) < 0) offen.push(p); });
    return r;
  }
  function geh(x) {
    if (typeof x === 'string') return tausch(x);
    if (Array.isArray(x)) return x.map(geh);
    if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) o[tausch(k)] = geh(x[k]); return o; }
    return x;
  }
  const neu = geh(args == null ? {} : args);
  if (offen.length) {
    return { ok: false, platzhalter: offen,
      text: 'Platzhalter ' + offen.slice(0, 5).join(', ') + ' ist nicht mehr zuzuordnen, bitte die Mail bzw. den Vorgang neu abrufen. '
        + 'Nichts wurde ausgeführt. Personenbezogene Angaben stehen in Claude nur als Platzhalter und werden beim Ausführen eingesetzt. '
        + 'Die Zuordnung gilt zwei Stunden nach dem letzten Abruf.' };
  }
  return { ok: true, args: neu };
}

/* ── Was wird pseudonymisiert ─────────────────────────────────────────── */
/* DealPilot-Werkzeuge mit Datei-, Beleg- oder Unterlageninhalt (gelten auch in Stufe „dokumente“) */
const DOKUMENT_WERKZEUGE = { objekt_unterlagen: true, ablage_liste: true, ablage_datei_link: true, steuer_je_jahr: true,
  vivi_belege: true, vivi_vorgaenge: true, anlage_luecken: true, dealpilot_copilot: true,
  dokument_lesen: true, belege_liste: true, steuer_checkliste: true /* v5930 */ };
/* v6200 · Hub 0.45.0: Aufnahmen und Besprechungsprotokolle (Transkripte) wie Dokumente, also auch in Stufe „dokumente“ */
const HUB_DOKUMENT = /datei|ablage|dokument|beleg|anhang|unterlage|akte|aufnahme|protokoll|transkript/i;

/** Soll die Ausgabe dieses Werkzeugs pseudonymisiert werden? hub = Werkzeug des Hubs (ohne Vorsilbe). */
function betroffen(name, hub) {
  if (stufe() === 'alles') return true;
  return hub ? HUB_DOKUMENT.test(name) : !!DOKUMENT_WERKZEUGE[name];
}

module.exports = { bekannteErsetzen, FIRMA, TYPEN, PLATZHALTER_ALLE, PLATZHALTER_NR, RUHE_MS, stufe, zuordnung, text, struktur, textOderJson,
  zuruecktauschen, betroffen, eigeneAnschriftenSetzen, eigeneMailsSetzen, eigeneNamenSetzen, _altern, _zuordnungen, DOKUMENT_WERKZEUGE };
