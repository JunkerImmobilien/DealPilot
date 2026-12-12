'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/gefuehrt.js — v6080 · Die geführte Eingabe der App über den Connector (Claude, Hub, Alexa)
 *
 * Marcel 04.12.2026: „Können wir die geführte Eingabe auch über den MCP abbilden?“
 *
 * GEMESSEN, nicht neu gebaut: die geführte Eingabe der App (Datenaufnahme › Kachel „Geführte Eingabe“, voice-import.js
 * _gefuehrt mit ETAPPEN und RFRAGEN) ist für den Server schon abgeleitet: services/fuehrungService.js liest die Blöcke,
 * Reihenfolge, Fragen, Felder, Auswahlwerte und Objektarten aus generated/frontend-konstanten.json (erzeugt aus den
 * Frontend-Dateien von tools/frontend-konstanten.mjs) und sagt, welcher Block offen ist (luecken, modus anlegen = die
 * Reihenfolge der App, Adresse zuerst). Der Telegram-Bot nutzt dieselbe Führung (anlage_luecken, objekt_anlegen).
 * Hier kommt nur die Verkettung für einen Kanal ohne Formular dazu:
 *
 *   objekt_gefuehrt { id?, antworten?, ueberspringen?, schritt? }   (lesen, schreibt NIE selbst)
 *     · nächster offener Block mit Fragen: Feld, Bezeichnung, Einheit, erlaubte Werte, Hilfe, was schon steht, die Vorgabe
 *       aus dem Profil bzw. ein Vorschlag mit Herkunft (Grunderwerbsteuer aus der PLZ), Hinweis auf feld_vorschlag
 *     · antworten werden geprüft (Auswahlwerte, Zahlen, Datum). Gespeichert wird über die geschützten Wege:
 *         mit id    → die Rückfrage von felder_aendern (alt → neu) kommt je Block gleich mit (Einmal-Token, Tor bestaetigung.js)
 *         ohne id   → gesammelt (der Aufrufer schickt alle bisherigen antworten wieder mit), sind die Pflichtblöcke erfasst,
 *                     kommt EINE Rückfrage von objekt_anlegen mit der Vorschau aller Werte
 *     · Pflicht: die Blöcke der Etappe 1 (Adresse, Art und Größe, Baujahr und Kaufpreis, Miete) und die Bewirtschaftung,
 *       solange die Rechnung ohne sie keinen Deal-Score hat. Überspringen geht (ueberspringen), dann zählt der Block als
 *       beantwortet mit „weiß ich nicht“, es wird nichts angenommen.
 *     · danach die Kennzahlen aus denselben Kernen wie die App (flowBerechnung, ohne Speichern), mit den Antworten.
 * ═══════════════════════════════════════════════════════════════════════════ */
/* v7700 · Marcel 12.12.2026: „im MCP bei der geführten Eingabe sind keine Hilfen und ich möchte vlt auch währenddessen Sachen
   fragen … auch eine Adressprüfung wäre gut“.
   · Hilfe je Feld: die Erklärung der App (frontend/js/data/feld-erklaerungen.js, geerntet nach generated/frontend-konstanten.json
     daten.feld_erklaerungen), HILFE unten bleibt als Vorrang für die Kurztexte der Führung.
   · Zwischenfragen: der Hinweis sagt Claude, Fragen zwischendurch zu beantworten (Feldhilfe, hilfe_suchen) und danach mit
     demselben Schritt weiterzumachen. Die Ansicht hat je Feld „Was heißt das?“ und den Satz, dass man jederzeit fragen kann.
   · Adressprüfung: kommen Straße, PLZ oder Ort neu, sucht DealPilot die Anschrift (derselbe Geocoder wie Marktbericht und
     wohnung_bewerten). gefunden, abweichend (mit Vorschlag) oder nicht gefunden. Übernommen wird nichts von selbst. */
function _erklaerung(id) {
  try {
    const k = require('../../generated/frontend-konstanten.json');
    const t = k && k.daten && k.daten.feld_erklaerungen && k.daten.feld_erklaerungen.texte;
    return (t && t[id]) || null;
  } catch (e) { return null; }
}
function _norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ß/g, 'ss').replace(/str\.?(\s|$)/g, 'strasse$1').replace(/[^a-z0-9äöü]/g, ''); }
function _aehnlich(a, b) {   /* 1 − Levenshtein / längere Länge */
  if (!a || !b) return 0; if (a === b) return 1;
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const w = [i]; for (let j = 1; j <= b.length; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = w; }
  return 1 - v[b.length] / Math.max(a.length, b.length);
}
async function adressePruefen(d) {
  const str = String(d.str || '').trim(), hnr = String(d.hnr || '').trim(), plz = String(d.plz || '').trim(), ort = String(d.ort || '').trim();
  if (!str || !(plz || ort)) return null;
  let g = null;
  try { g = await deps().mbJson('/geocode', { address: [str + (hnr ? ' ' + hnr : ''), [plz, ort].filter(Boolean).join(' ')].join(', ') }); } catch (e) { g = null; }
  const eing = { str, hnr: hnr || undefined, plz: plz || undefined, ort: ort || undefined };
  if (!g || !g.components) return { status: 'nicht_gefunden', eingabe: eing, hinweis: 'Die Anschrift wurde nicht gefunden. Bitte Straße, Hausnummer, PLZ und Ort prüfen. Ohne gefundene Anschrift fehlen später Bodenrichtwert und Lage.' };
  const c = g.components || {};
  const gef = { str: c.street || undefined, hnr: c.house_number || undefined, plz: c.postcode || undefined, ort: c.city || undefined };
  /* Gemessen auf Staging 12.12.2026: der Geocoder nennt als Ort oft den Ortsteil (Hüllhorst → Ahlsen-Reineberg), der Zwischenspeicher
     führt keine Hausnummer, und bei einer unbekannten Straße liefert er irgendeine Straße der PLZ (Hermanstr. → Heckenweg).
     Deshalb: Ort nur bei anderer PLZ, Hausnummer nie, eine andere Straße nur als Vorschlag, wenn sie der Eingabe ähnlich ist. */
  const abw = [];
  if (gef.plz && plz && String(gef.plz) !== plz) abw.push('plz');
  if (abw.indexOf('plz') >= 0 && gef.ort && ort && _norm(gef.ort) !== _norm(ort)) abw.push('ort');
  const strGleich = gef.str && _norm(gef.str) === _norm(str);
  const strAehnlich = gef.str && _aehnlich(_norm(gef.str), _norm(str)) >= 0.75;
  if (!strGleich && !strAehnlich) return { status: 'nicht_gefunden', eingabe: eing,
    hinweis: 'Die Straße „' + str + '“ wurde in ' + [plz, ort].filter(Boolean).join(' ') + ' nicht gefunden. Bitte die Schreibweise prüfen. Ohne gefundene Anschrift fehlen später Bodenrichtwert und Lage.' };
  if (!strGleich) abw.push('str');
  gef.ort = ort || gef.ort; if (!gef.hnr) gef.hnr = hnr || undefined;
  if (!abw.length) return { status: 'gefunden', eingabe: eing, gefunden: gef, hinweis: 'Anschrift gefunden.' };
  return { status: 'abweichend', eingabe: eing, gefunden: gef, abweichend: abw,
    vorschlag: { str: gef.str, hnr: hnr || gef.hnr || undefined, plz: gef.plz || plz || undefined, ort: ort || gef.ort || undefined },
    hinweis: 'Die gefundene Anschrift weicht ab (' + abw.map((x) => ({ str: 'Straße', hnr: 'Hausnummer', plz: 'PLZ', ort: 'Ort' })[x]).join(', ') + '). Frag den Nutzer, ob der Vorschlag stimmt. Übernehmen nur nach seinem Ja, als Antworten in objekt_gefuehrt.' };
}

const STANDARD = {
  mbJson: async (pfad, q) => { const r = await require('../../routes/marktbericht').mbHolen(pfad, q); return r && r.status === 200 ? r.data : null; },
  query: (...a) => require('../../db/pool').query(...a),
  get fuehrung() { return require('../fuehrungService'); },
  get vorgaben() { return require('../botVorgabenService'); },
  get flow() { return require('../flowBerechnung'); },
  werkzeuge: () => require('../mcpWerkzeuge')
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* Einheit je Feld der Führung. Fehlt ein Feld hier, wird sie aus der Bezeichnung gelesen (Monat, Jahr, %, m²). */
const EINHEIT = {
  wfl: 'm²', gsfl: 'm²', zimmer: 'Anzahl', einheiten: 'Anzahl', etagen_ges: 'Anzahl', baujahr: 'Jahr', kp: 'Euro', nkm: 'Euro im Monat',
  ze: 'Euro im Monat', ek: 'Euro', d1z: 'Prozent im Jahr', d1t: 'Prozent im Jahr', d1_bindj: 'Jahre', makler_p: 'Prozent vom Kaufpreis',
  notar_p: 'Prozent vom Kaufpreis', gba_p: 'Prozent vom Kaufpreis', gest_p: 'Prozent vom Kaufpreis', san: 'Euro', moebl: 'Euro',
  brw: 'Euro je m²', mea: 'Prozent', erbbauzins: 'Euro im Jahr', erb_restlz: 'Jahre', hg_ul: 'Euro im Jahr', hg_nul: 'Euro im Jahr',
  mietstg: 'Prozent im Jahr', wertstg: 'Prozent im Jahr', leerstand: 'Prozent', zb_soll_qm: 'Euro je m²', zb_ziel_qm: 'Euro je m²',
  zb_ziel_wann: 'Text', kaufdat: 'Datum', wirtschaftlicher_uebergang: 'Datum', geb_ant: 'Prozent', grenz: 'Prozent',
  zve: 'Euro im Jahr', plz: 'Text', ort: 'Text', str: 'Text', hnr: 'Text', thesis: 'Text', risiken: 'Text', notizen: 'Text'
};
const ZAHL = /Euro|Prozent|m²|Anzahl|Jahre|^Jahr$/;
const HILFE = {
  hg_ul: 'Der auf den Mieter umlegbare Teil des Hausgelds bzw. der Betriebskosten im Jahr.',
  hg_nul: 'Was du selbst trägst und nicht umlegen kannst (Verwaltung, Instandhaltungsrücklage, nicht umlegbares Hausgeld), im Jahr. Ohne diesen Wert gibt es keinen Deal-Score.',
  mea: 'Bei Wohnungseigentum der Miteigentumsanteil in Prozent (z. B. 85/1000 = 8,5).',
  gest_p: 'Steht im Landesgesetz, DealPilot kennt ihn aus der PLZ.',
  lageklasse: 'A sehr gute, B mittlere, C einfache Lage.',
  brw: 'Den amtlichen Bodenrichtwert holt DealPilot in der App selbst (BORIS), hier nur, wenn du ihn kennst.'
};
const PFLICHT_ETAPPE = 1;

function einheit(f) {
  if (EINHEIT[f.id]) return EINHEIT[f.id];
  const l = String(f.label || '');
  if (f.kind === 'select') return 'Auswahl';
  if (/%/.test(l)) return 'Prozent';
  if (/m²|qm/.test(l)) return 'm²';
  if (/\/\s*Monat/.test(l)) return 'Euro im Monat';
  if (/\/\s*Jahr/.test(l)) return 'Euro im Jahr';
  return 'Text';
}
function _zahl(v) {
  if (v == null || v === '' || typeof v === 'boolean') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/\s|€|%|m²|Euro|Prozent/gi, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function _datum(v) {
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}
function _option(wert, optionen) {
  const w = String(wert == null ? '' : wert).trim().toLowerCase();
  if (!w) return null;
  const ohne = (t) => String(t || '').toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim();
  const t = optionen.filter((o) => String(o.wert).toLowerCase() === w || String(o.text || '').toLowerCase() === w || ohne(o.text) === w);
  if (t.length === 1) return t[0].wert;
  const teil = optionen.filter((o) => ohne(o.text).indexOf(w) >= 0 || w.indexOf(ohne(o.text)) >= 0 && ohne(o.text).length >= 3);
  return teil.length === 1 ? teil[0].wert : null;
}

/** Eine Antwort prüfen → { wert } | { fehler, erlaubte_werte? } */
function pruefeAntwort(feldId, wert) {
  const f = deps().fuehrung.feld(feldId);
  if (!f) return { fehler: 'unbekanntes Feld (nur Felder aus den Fragen der geführten Eingabe)' };
  if (f.kind === 'select' && Array.isArray(f.optionen) && f.optionen.length) {
    const o = _option(wert, f.optionen);
    return o == null ? { fehler: 'passt zu keinem erlaubten Wert', erlaubte_werte: f.optionen.map((x) => x.text || x.wert) } : { wert: o };
  }
  if (f.kind === 'checkbox' || f.kind === 'bool') {
    const s = String(wert).trim().toLowerCase();
    if (wert === true || /^(ja|true|1|x)$/.test(s)) return { wert: true };
    if (wert === false || /^(nein|false|0)$/.test(s)) return { wert: false };
    return { fehler: 'ja oder nein' };
  }
  const e = einheit(f);
  if (e === 'Datum') { const d = _datum(wert); return d ? { wert: d } : { fehler: 'Datum als TT.MM.JJJJ' }; }
  if (ZAHL.test(e)) {
    const n = _zahl(wert);
    if (n == null || n < 0) return { fehler: 'eine Zahl in ' + e };
    if (/Prozent/.test(e) && n > 100) return { fehler: 'Prozent zwischen 0 und 100' };
    if (e === 'Jahr' && !(n >= 1500 && n <= 2200)) return { fehler: 'vierstellige Jahreszahl' };
    return { wert: n % 1 === 0 ? String(n) : String(n).replace('.', ',') };
  }
  const t = String(wert == null ? '' : wert).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000);
  return t ? { wert: t } : { fehler: 'leer' };
}

function _schluessel(b) { return b.ids[0]; }
/* Kernfelder der Pflichtschritte: ohne sie rechnet bzw. findet DealPilot nichts. Die übrigen Felder eines Blocks (Zimmer, Etagen,
   Zusatzeinnahmen) sind freiwillig: ein Block gilt als beantwortet, sobald sein Kern steht bzw. (freiwillige Blöcke) ein Feld
   beantwortet ist. Sonst käme derselbe Block immer wieder, solange ein freiwilliges Feld leer ist. */
const KERN = { plz: ['plz', 'ort', 'str'], objart: ['objart', 'wfl'], baujahr: ['kp'], nkm: ['nkm'], hg_ul: ['hg_nul'], ek: ['d1z', 'd1t'] };
/* Weitere Pflichtschritte, solange der Kern für den Deal-Score genau das vermisst (quickcheck.fehlt, gemessen 04.12.2026 auf Staging:
   ohne Vorgaben im Profil „Zinssatz und Tilgung“, ohne Bewirtschaftung „Hausgeld bzw. Bewirtschaftungskosten“). */
function _extraPflicht(kz) {
  if (kz && kz.gerechnet && kz.score != null) return [];
  const f = (kz && kz.fehlt_fuer_score) || [];
  const x = [];
  if (!kz || !kz.gerechnet || f.some((t) => /hausgeld|bewirtschaft/i.test(t))) x.push('hg_ul');
  if (f.some((t) => /zins|tilgung/i.test(t))) x.push('ek');
  return x;
}
function beantwortet(b, d) {
  const F = deps().fuehrung;
  const kern = KERN[_schluessel(b)];
  if (kern) return kern.every((id) => F.gefuellt(d, id));
  return b.ids.some((id) => F.gefuellt(d, id));
}

async function _rechnen(userId, d) {
  const f = deps().flow;
  try {
    const profil = await f.profilLesen(userId);
    const erg = f.ergMitProfil(await deps().vorgaben.ergaenzung(userId, d), profil, d);
    const b = f.ergebnisBauen(d, erg, profil, {});
    if (!b.ok) return { gerechnet: false, fehlt: b.fehlt || [] };
    return Object.assign({ gerechnet: true, gespeichert: false }, require('./akquise').kennzahlenAus(b.ergebnis || {}));
  } catch (e) { return { gerechnet: false, grund: 'Rechenkern nicht ladbar' }; }
}

async function _daten(userId, id) {
  const r = await deps().query('SELECT id, seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  let d = r.rows[0].data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = {}; } }
  return { id: r.rows[0].id, objektnummer: r.rows[0].seq_no || null, d: d || {} };
}

/** Fragen eines Blocks */
function _fragen(b, d, erg, mitVorschlag, objektId) {
  const F = deps().fuehrung;
  const vom = (erg && erg.vom_nutzer) || {}, vor = (erg && erg.vorschlag) || {};
  const ohneFeld = [];
  const fragen = b.ids.map((id) => {
    const f = F.feld(id);
    if (!f) { ohneFeld.push(id); return null; }
    const x = { feld: id, bezeichnung: f.label || id, einheit: einheit(f) };
    if (f.kind === 'select' && f.optionen) x.erlaubte_werte = f.optionen.map((o) => ({ wert: o.wert, text: o.text || o.wert }));
    if (f.kind === 'checkbox' || f.kind === 'bool') x.erlaubte_werte = [{ wert: true, text: 'ja' }, { wert: false, text: 'nein' }];
    const erk = _erklaerung(id);
    if (HILFE[id] || erk) x.hilfe = HILFE[id] || erk.text;
    if (erk && erk.par) x.rechtsgrundlage = erk.par;
    if (F.gefuellt(d, id)) x.steht_auf = d[id];
    if (vom[id] != null) x.vorgabe_aus_profil = vom[id];
    if (vor[id]) x.vorschlag = vor[id];
    if (b.eins && b.eins.indexOf(id) >= 0) x.alternative_zu = b.eins.filter((y) => y !== id);
    if (mitVorschlag && objektId && !F.gefuellt(d, id) && x.einheit !== 'Text') x.schaetzvorschlag = { name: 'feld_vorschlag', arguments: { id: objektId, feld: id } };
    return x;
  }).filter(Boolean);
  return { fragen: fragen, ohne_feld: ohneFeld };
}

async function objekt_gefuehrt(ctx, a) {
  a = a || {};
  const d0 = deps(), F = d0.fuehrung;
  let obj = null;
  if (a.id) {
    if (!UUID.test(String(a.id))) return { ok: false, hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste oder lass sie weg für ein neues Objekt.' };
    obj = await _daten(ctx.userId, a.id);
    if (!obj) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
    if (ctx.merkeObjekt) ctx.merkeObjekt(obj.id);
  }
  const daten = obj ? obj.d : {};
  /* Antworten prüfen */
  const gueltig = {}, abgewiesen = [];
  const ant = a.antworten && typeof a.antworten === 'object' && !Array.isArray(a.antworten) ? a.antworten : {};
  Object.keys(ant).slice(0, 80).forEach((k) => {
    if (ant[k] == null || ant[k] === '') return;
    const p = pruefeAntwort(k, ant[k]);
    if (p.fehler) abgewiesen.push({ feld: k, gesagt: ant[k], grund: p.fehler, erlaubte_werte: p.erlaubte_werte });
    else gueltig[k] = p.wert;
  });
  const d = Object.assign({}, daten, gueltig);
  const ueber = new Set(Array.isArray(a.ueberspringen) ? a.ueberspringen.map(String) : []);
  const offen = F.luecken(d, { modus: 'anlegen' }).filter((b) => !ueber.has(_schluessel(b)) && !beantwortet(b, d));
  const fo = F.fortschritt(d);
  let erg = null;
  try { erg = await d0.vorgaben.ergaenzung(ctx.userId, d); } catch (e) { erg = null; }
  const kz = await _rechnen(ctx.userId, d);
  /* Pflicht: Etappe 1 und die Bewirtschaftung, solange der Score ohne sie fehlt */
  const extra = _extraPflicht(kz);
  const pflicht = (b) => (b.et || 1) === PFLICHT_ETAPPE || extra.indexOf(_schluessel(b)) >= 0;
  const pflichtOffen = offen.filter(pflicht);
  const pflichtErfasst = !pflichtOffen.length;
  let block = null;
  if (a.schritt) block = F.luecken(d, { modus: 'anlegen' }).find((b) => _schluessel(b) === String(a.schritt)) || null;
  if (!block) block = pflichtOffen[0] || offen[0] || null;
  const mitVorschlag = !!d0.werkzeuge().finde('feld_vorschlag');
  const etappen = (() => { try { return F.etappen(); } catch (e) { return []; } })();

  const aus = { ok: true, objekt_id: obj ? obj.id : undefined, objektnummer: obj ? obj.objektnummer || undefined : undefined, neu: !obj || undefined,
    fortschritt: { bloecke: fo.bloecke, fertig: fo.fertig, offen: fo.offen, uebersprungen: ueber.size || undefined },
    pflicht_erfasst: pflichtErfasst,
    abgewiesen: abgewiesen.length ? abgewiesen : undefined,
    angenommen: Object.keys(gueltig).length ? gueltig : undefined };
  if (block) {
    const et = etappen.find((e) => e.nr === (block.et || 1)) || {};
    const fr = _fragen(block, d, erg, mitVorschlag, obj && obj.id);
    aus.schritt = { schritt: _schluessel(block), etappe: block.et || 1, etappe_name: et.name || undefined, pflicht: pflicht(block),
      frage: block.frage, fragen: fr.fragen,
      vorbelegt: block.vorbelegt ? 'Ohne Antwort rechnet DealPilot mit deiner Vorgabe aus dem Profil bzw. dem genannten Vorschlag. Am Objekt gespeichert wird nur, was du beantwortest.' : undefined,
      nur_in_der_app: fr.ohne_feld.length ? 'Die Angaben je Wohnung erfasst du in DealPilot unter Einheiten erfassen.' : undefined,
      ueberspringen_mit: _schluessel(block) };
  }
  /* Speichern: nur über die geschützten Wege, die Rückfrage kommt gleich mit (nichts geschrieben) */
  const W = d0.werkzeuge();
  const z = { user_id: ctx.userId, zugang_id: ctx.zugangId || null, kanal: ctx.kanal || 'mcp', zustand: {} };
  const rueck = async (name, args) => {
    const r = await W.aufrufen(z, name, args, ctx.basis);
    const x = (r && r.ergebnis) || {};
    return x.bestaetigung_noetig ? { werkzeug: name, bestaetigung_noetig: true, frage: x.frage, vorschau: x.vorschau, naechster_aufruf: x.naechster_aufruf, gueltig_bis: x.gueltig_bis }
      : { werkzeug: name, moeglich: false, hinweis: x.hinweis || 'So nicht speicherbar.', bereits_vorhanden: x.bereits_vorhanden || undefined, auswahl_unklar: x.auswahl_unklar || undefined };
  };
  if (obj && Object.keys(gueltig).length) {
    aus.speichern = await rueck('felder_aendern', { id: obj.id, felder: gueltig });
  } else if (!obj) {
    aus.gesammelt = Object.keys(gueltig).length ? gueltig : undefined;
    /* v6370 · Selbst nutzen (objekt_neu, Start der App): objekt_anlegen setzt _nutzung = 'eigen' nur mit der Vorschau-Funktion eigennutzer */
    if (Object.keys(gueltig).length && (pflichtErfasst || a.jetzt_anlegen === true)) aus.speichern = await rueck('objekt_anlegen', Object.assign({ felder: gueltig }, a.nutzung === 'eigen' ? { nutzung: 'eigen' } : {}));
  }
  if (aus.speichern && aus.speichern.bestaetigung_noetig) {
    aus.bestaetigung_noetig = true; aus.frage = aus.speichern.frage; aus.naechster_aufruf = aus.speichern.naechster_aufruf; aus.gueltig_bis = aus.speichern.gueltig_bis;
  }
  if (pflichtErfasst || kz.gerechnet) aus.kennzahlen = Object.assign({ mit_antworten_dieser_runde: Object.keys(gueltig).length ? true : undefined }, kz);
  /* v6240 · Ansicht (ui://dealpilot/eingabe-…): alle Schritte der App-Reihenfolge mit Stand, fehlende Pflichtschritte, Stufe des Scores
     aus ScoreTier (gespiegelt, dieselbe Kette wie die Objektkarte). Nichts Neues gerechnet. */
  aus.art = 'gefuehrt';
  /* v7700 · Adressprüfung, sobald Straße, Hausnummer, PLZ oder Ort in dieser Runde kommen */
  if (['str', 'hnr', 'plz', 'ort'].some((k) => gueltig[k] != null) || a.adresse_pruefen === true) {
    try { const ap = await adressePruefen(d); if (ap) aus.adresse_pruefung = ap; } catch (e) { /* ohne Prüfung */ }
  }
  aus.zwischenfragen = 'Du kannst jederzeit dazwischen fragen, auch per Diktat: was ein Feld bedeutet, wo du eine Zahl findest oder wie DealPilot damit rechnet. Danach geht es an derselben Stelle weiter.';
  if (!obj && a.nutzung === 'eigen') aus.nutzung = 'eigen';   /* v6370 */
  try {
    const alle = F.luecken({ objart: d.objart }, { modus: 'anlegen' });
    const aktuell = block ? _schluessel(block) : null;
    aus.schritte = alle.map((b) => {
      const k = _schluessel(b), et = etappen.find((e) => e.nr === (b.et || 1)) || {};
      return { schritt: k, etappe: b.et || 1, etappe_name: et.name || undefined, frage: String(b.frage || k).slice(0, 120), pflicht: pflicht(b),
        stand: beantwortet(b, d) ? 'fertig' : (ueber.has(k) ? 'uebersprungen' : 'offen'), aktuell: k === aktuell || undefined };
    });
  } catch (e) { aus.schritte = undefined; }
  aus.fehlende_pflicht = pflichtOffen.map((b) => ({ schritt: _schluessel(b), frage: String(b.frage || '').slice(0, 120) }));
  if (aus.kennzahlen && aus.kennzahlen.score != null) {
    try { const s = require('../rechenkerne').stufe(aus.kennzahlen.score); aus.kennzahlen.stufe_wort = s.wort; aus.kennzahlen.stufe_farbe = s.farbe; } catch (e) { /* ohne Stufe */ }
  }
  if (obj) aus.link = (() => { try { return require('./integrationen').appLink(ctx, { zu: '1', obj: obj.id, reiter: 'objekt' }); } catch (e) { return undefined; } })();
  aus.hinweis = (block ? 'Stell dem Nutzer die frage des Schritts (die Felder in fragen, mit Einheit und erlaubten Werten), eine Frage nach der anderen ist auch gut. '
      + 'Mit seinen Antworten objekt_gefuehrt erneut aufrufen' + (obj ? ' (id ' + obj.id + ')' : ', ohne id und mit ALLEN bisherigen antworten (gesammelt)') + '. '
      + 'Weiß er etwas nicht, den Schritt in ueberspringen aufnehmen, nie selbst einen Wert annehmen. ' : 'Alle Schritte sind beantwortet. ')
    + (aus.speichern && aus.speichern.bestaetigung_noetig ? 'Speichern erst nach dem Ja des Nutzers mit naechster_aufruf (zeigt vorher alt und neu). ' : '')
    + (mitVorschlag && obj ? 'Für Schätzvorschläge gibt es feld_vorschlag (nur belegte Ableitungen). ' : '')
    + (!obj && aus.speichern && aus.speichern.bestaetigung_noetig ? 'Nach dem Anlegen objekt_gefuehrt mit der neuen id aufrufen: dann stehen die gespeicherten Kennzahlen da und die restlichen Schritte. ' : '')
    + (!obj && a.nutzung === 'eigen' ? 'Das Objekt wird als selbst genutzt angelegt, nutzung eigen bei jedem Aufruf mitschicken. ' : '')
    + 'Fragt der Nutzer zwischendurch etwas (was ein Feld bedeutet, wo er eine Zahl findet, wie DealPilot rechnet), beantworte es mit der hilfe des Feldes '
    + 'bzw. mit hilfe_suchen und mach danach mit demselben Schritt weiter, die bisherigen Antworten bleiben. '
    + (aus.adresse_pruefung && aus.adresse_pruefung.status !== 'gefunden' ? 'Adressprüfung: ' + aus.adresse_pruefung.hinweis + ' ' : '')
    + 'Score-Stufe wörtlich übernehmen.';
  return aus;
}

const WERKZEUGE = [
  { name: 'objekt_gefuehrt', stufe: 'lesen', fn: objekt_gefuehrt, titel: 'Objekt geführt erfassen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Die geführte Eingabe der App Schritt für Schritt: liefert den nächsten offenen Block der Datenaufnahme mit den Fragen (Feld, '
      + 'Bezeichnung, Einheit, erlaubte Werte, Hilfe, Vorgabe aus dem Profil), prüft die Antworten und bringt die Rückfrage zum Speichern gleich mit '
      + '(bestehendes Objekt je Block über felder_aendern, neues Objekt am Ende einmal über objekt_anlegen mit Vorschau aller Werte). Schreibt selbst '
      + 'nie. Nach den Pflichtblöcken (Adresse, Art und Größe, Baujahr und Kaufpreis, Miete, Bewirtschaftung) die Kennzahlen mit Deal-Score. '
      + 'Wann nehmen: „lass uns das Objekt zusammen erfassen“, „frag mich durch“, ein neues Objekt Frage für Frage anlegen oder Lücken eines Objekts '
      + 'schließen. Wann nicht: der Nutzer nennt schon alle Werte in einem Satz (objekt_anlegen, felder_aendern) oder will nur rechnen (schnellcheck).',
    parameter: { type: 'object', properties: {
      id: { type: 'string', description: 'Objekt-UUID aus objekte_liste; ohne id wird ein neues Objekt erfasst' },
      antworten: { type: 'object', description: 'Feld zu Antwort, z. B. {"kp": "189000", "nkm": "720", "objart": "ETW"}. Ohne id ALLE bisherigen Antworten mitschicken' },
      ueberspringen: { type: 'array', items: { type: 'string', maxLength: 40 }, maxItems: 30, description: 'Schritte (schritt aus der Antwort), die der Nutzer nicht beantworten kann' },
      schritt: { type: 'string', maxLength: 40, description: 'einen bestimmten Schritt zeigen statt des nächsten offenen' },
      adresse_pruefen: { type: 'boolean', description: 'v7700 · die Anschrift (Straße, Hausnummer, PLZ, Ort) auch ohne neue Antwort prüfen' },
      jetzt_anlegen: { type: 'boolean', description: 'ohne id: das Objekt schon vor dem Ende der Pflichtblöcke anlegen (Rückfrage kommt mit)' },
      nutzung: { type: 'string', enum: ['vermieten', 'eigen'], description: 'v6370 · ohne id: eigen legt das Objekt als selbst genutzt an (wie die Wahl im Start der App, nur mit Freigabe des Eigennutzer-Modus)' } },
      additionalProperties: false } }
];

/** EINE Zeile in mcpWerkzeuge.js */
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { WERKZEUGE, registrieren, objekt_gefuehrt, pruefeAntwort, einheit, EINHEIT, _setzeDeps };
