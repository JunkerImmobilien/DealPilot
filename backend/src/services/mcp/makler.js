'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/makler.js — v6360 · Makler-Werkzeuge des Hubs (Linie Makler) im DealPilot-Connector
 *
 * Makler-Hub 0.46.0 (05.12.2026) liefert über denselben signierten Weg wie alle hub_-Werkzeuge (services/mcpHub.js) die Werkzeuge
 * der Linie Makler: lesen (vorgaenge, vorgang, interessenten, bewertungen, unterschrift_status), schreiben ohne Außenwirkung
 * (notiz_speichern), Vorhaben mit Bestätigung (vorgang_anlegen, interessent_erfassen, interessent_verschieben, vorgang_aktion,
 * bewertung_anstossen, unterschrift_anfordern → vorhaben_bestaetigen) und einen Mail-Entwurf (dokumente_entwerfen → entwurf_senden).
 *
 * Marcel 06.12.2026: Makler-Werkzeuge im Connector NUR für die Linie Makler, wenn sie freigeschaltet ist. Unterschrift über
 * Dropbox Sign für beliebig viele Dokumente, ein Feld je Unterzeichner auf jedem Dokument, vollständig erst, wenn alle unterschrieben haben.
 *
 *   Freischaltung  (v6360b: unterschrift_anfordern, unterschrift_status, vorhaben_bestaetigen für alle Linien, siehe LINIENFREI)
 *                  Linie makler aus dem Paket (zusatzService.flowLinienHerkunft: Plan-Merkmal flow_linien bzw. makler_hub, Zusatz
 *                  'flow', ohne Abwahl des Kunden). Gemessen am Hub 0.46.0: unterschrift_anfordern, unterschrift_status und
 *                  vorhaben_bestaetigen listet der Hub OHNE Linienprüfung. DealPilot nimmt deshalb ALLE Namen aus NAMEN aus tools/list
 *                  und weist jeden Aufruf ab, solange die Linie fehlt (mcpRpc._hubPruefen), unabhängig davon, was der Hub liefert.
 *   Bestätigung    EINE Rückfrage: das Vorhaben des Hubs ist die Rückfrage. Sobald ein Hub-Ergebnis ein Vorhaben (vh:…) trägt, stellt
 *                  DealPilot das Einmal-Token für hub_vorhaben_bestaetigen {id} aus und hängt naechster_aufruf an. Nach dem Ja des
 *                  Nutzers geht genau dieser Aufruf ohne zweite Rückfrage durch. Ohne Token (oder mit anderer id) fragt das Tor erneut
 *                  und zeigt den Text des Vorhabens. Ebenso dokumente_entwerfen → Token für hub_entwurf_senden {id}.
 *   Schwärzung     wie bei allen hub_-Werkzeugen (mcpSchwaerzen, Stufe alles): Eigentümer, Interessenten, Unterzeichner, E-Mail und
 *                  Telefon als Platzhalter. Zusätzlich hier: Personen aus den Argumenten schreibender Aufrufe werden vorher eingetragen,
 *                  und jeder in dieser Zuordnung bekannte Klartext wird auch im Fließtext des Hubs ersetzt (bekannteErsetzen), denn der
 *                  Hub schreibt Namen ohne Signal („Nr. 3 EFH, Paula Muster, Schritt 1.2“). Die Ansichten bekommen nur die Platzhalter.
 *   Ansichten      ui://dealpilot/makler-v6360.html für hub_vorgaenge (Liste mit Schritt und Status), hub_vorgang (Schritt, Aktionen,
 *                  Dokumente mit Unterschrift-Stand, Interessenten nach Spalte) und hub_unterschrift_status (Dokumente × Unterzeichner).
 * Hält keinen Zustand außer der Merkliste offener Vorhaben (Text für die Rückfrage, 30 Minuten, nur Speicher).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const STANDARD = {
  get zusatz() { return require('../zusatzService'); }
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

const LINIE = 'makler';
/* Werkzeuge des Hubs (ohne Vorsilbe), die zur Linie Makler gehören */
const LESEN = ['vorgaenge', 'vorgang', 'interessenten', 'bewertungen', 'unterschrift_status'];
const VORHABEN = ['vorgang_anlegen', 'interessent_erfassen', 'interessent_verschieben', 'vorgang_aktion', 'bewertung_anstossen', 'unterschrift_anfordern'];
const NAMEN = LESEN.concat(['notiz_speichern'], VORHABEN, ['dokumente_entwerfen', 'vorhaben_bestaetigen']);
const _istMakler = {}; NAMEN.forEach((n) => { _istMakler[n] = true; });
function istMakler(nameOhne) { return _istMakler[String(nameOhne || '')] === true; }
/* v6360b · Marcel 06.12.2026 (Abstimmung mit dem Hub): die Unterschrift gilt für ALLE Linien (Privat und Investor brauchen ebenso
   unterschriebene Kaufangebote und Amtspapiere). Diese drei erscheinen für jedes Konto mit Hub, ohne Prüfung der Linie Makler.
   Token, Tor und destructiveHint bleiben. Die übrigen 11 Makler-Werkzeuge bleiben hinter der Linie Makler. */
const LINIENFREI = ['unterschrift_anfordern', 'unterschrift_status', 'vorhaben_bestaetigen'];
function brauchtLinie(nameOhne) { return istMakler(nameOhne) && LINIENFREI.indexOf(String(nameOhne)) < 0; }

const UI_URI = 'ui://dealpilot/makler-v6400.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'makler.html');
const ANSICHT = { vorgaenge: 'makler_vorgaenge', vorgang: 'makler_vorgang', unterschrift_status: 'makler_unterschrift' };
function mitAnsicht(nameOhne) { return !!ANSICHT[nameOhne]; }

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-makler', title: 'DealPilot Makler', mimeType: UI_MIME,
  description: 'Vorgänge, ein Vorgang mit Dokumenten und Interessenten und der Stand der Unterschriften aus dem Hub (Linie Makler), im DealPilot-Design (MCP App).' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
function ressourceLesen(uri) {
  if (uri !== UI_URI) return null;
  return { contents: [{ uri: UI_URI, mimeType: UI_MIME, text: uiHtml(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } } } }] };
}

const TEXT = {
  linie: 'Die Makler-Werkzeuge gehören zur Linie Makler des Hubs, und die ist für dein Konto nicht freigeschaltet. Nichts wurde ausgeführt. '
    + 'Welche Linien dein Paket hat, zeigt hub_linien. Freischalten kann nur DealPilot über dein Paket bzw. den Zusatz DealPilot Flow.',
  vorhaben: 'Nichts ist ausgeführt. Zeig dem Nutzer das Vorhaben und warte auf sein ausdrückliches Ja. Erst dann genau den naechster_aufruf senden, '
    + 'unverändert, ohne weitere Rückfrage. Bei Nein nichts aufrufen. Das Vorhaben gilt 30 Minuten und nur, solange kein anderes vorbereitet wird.',
  entwurf: 'Nichts ist gesendet. Zeig dem Nutzer den Entwurf (Empfänger, Betreff, Text, Anhänge) und warte auf sein ausdrückliches Ja. Erst dann genau den '
    + 'naechster_aufruf senden. Ändern geht mit dokumente_entwerfen neu.'
};

/* ── Freischaltung ───────────────────────────────────────────────────── */
/** Hat das Konto die Linie Makler (Paket ohne Abwahl)? Fehler = nein. plan optional (spart eine Abfrage). */
async function linieAktiv(userId, plan) {
  try {
    const h = await deps().zusatz.flowLinienHerkunft(userId, plan || undefined);
    return !!(h && Array.isArray(h.linien) && h.linien.indexOf(LINIE) >= 0);
  } catch (e) { return false; }
}
/** Liefert der Hub für dieses Konto überhaupt Makler-Werkzeuge? s = mcpHub.stand() */
function hubHatMakler(s) { return !!(s && s.stand === 'ok' && Array.isArray(s.tools) && s.tools.some((w) => w && brauchtLinie(w.name))); }

/** tools/list: Makler-Werkzeuge ohne Linie heraus, mit Linie Ansichten und Bestätigungshinweise ergänzen. liste = mcpHub.fuerListe() */
function filtern(liste, aktiv, vorsilbe) {
  const v = vorsilbe || 'hub_';
  return (liste || []).filter((w) => !(brauchtLinie(String(w.name).slice(v.length)) && !aktiv)).map((w) => {
    const n = String(w.name).slice(v.length);
    if (!istMakler(n)) return w;
    const t = Object.assign({}, w, { annotations: Object.assign({}, w.annotations) });
    if (n === 'vorhaben_bestaetigen') {
      t.annotations.destructiveHint = true; t.annotations.readOnlyHint = false; t.annotations.openWorldHint = true;
      t.description = String(w.description || '') + ' DealPilot: den naechster_aufruf aus der Antwort mit dem Vorhaben unverändert senden, erst nach dem ausdrücklichen Ja des Nutzers.';
    } else if (VORHABEN.indexOf(n) >= 0) {
      t.description = String(w.description || '') + ' Führt nichts aus: die Antwort ist ein Vorhaben mit naechster_aufruf (hub_vorhaben_bestaetigen), der erst nach dem Ja des Nutzers gesendet wird.';
    }
    if (n === 'unterschrift_anfordern') t.description += ' Alle genannten Dokumente gehen in EINE Anfrage über Dropbox Sign, auf jedem Dokument ein Feld je Unterzeichner. Vollständig erst, wenn alle unterschrieben haben.';
    if (ANSICHT[n]) {
      t.outputSchema = { type: 'object', properties: { ok: { type: 'boolean' }, art: { type: 'string' }, so_sagen: { type: 'string' }, hinweis: { type: 'string' } } };
      t._meta = Object.assign({}, w._meta || {}, { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': UI_URI });
    }
    return t;
  });
}

/* ── Personen aus den Argumenten (vor dem Aufruf in die Zuordnung) ──── */
/** → [{typ, wert}] Klartext aus schreibenden Argumenten, damit derselbe Name in der Antwort des Hubs als Platzhalter erscheint. */
function personenAusArgs(nameOhne, a) {
  a = a && typeof a === 'object' ? a : {};
  const l = [];
  const s = (x) => (typeof x === 'string' && x.trim() && !/\[(?:Name|E-Mail|Telefon)/.test(x) ? x.trim() : null);
  const name = (x) => { const w = s(x); if (w && !/\d|@/.test(w) && w.length <= 80) l.push({ typ: 'Name', wert: w }); };
  const mail = (x) => { const w = s(x); if (w && /^\S+@\S+\.\S+$/.test(w)) l.push({ typ: 'E-Mail', wert: w }); };
  const tel = (x) => { const w = s(x); if (w && (w.replace(/\D/g, '').length >= 6)) l.push({ typ: 'Telefon', wert: w }); };
  if (nameOhne === 'vorgang_anlegen') {
    const voll = [s(a.vorname), s(a.nachname)].filter(Boolean).join(' ');
    if (voll) name(voll);
    name(a.nachname); mail(a.email); tel(a.telefon);
  } else if (nameOhne === 'interessent_erfassen') { name(a.name); mail(a.email); tel(a.telefon); }
  else if (nameOhne === 'unterschrift_anfordern') (Array.isArray(a.unterzeichner) ? a.unterzeichner : []).forEach((u) => { if (u) { name(u.name); mail(u.email); } });
  else if (nameOhne === 'dokumente_entwerfen') { if (/@/.test(String(a.an || ''))) mail(a.an); }
  return l;
}

/** → [{typ, wert}] Namen, die der Hub nur in Titeln führt (bewertungen: „Bewertungsanfrage von Paula Muster“). Eingang: Rohdaten. */
function personenAusDaten(nameOhne, roh) {
  const l = [];
  if (nameOhne !== 'bewertungen' || !roh || !Array.isArray(roh.anfragen)) return l;
  roh.anfragen.forEach((a) => {
    const m = /\b(?:anfrage|Anfrage)\s+(?:von|vom|durch)\s+([^,(\n]{3,80}?)\s*(?:[,(]|$)/.exec(String((a && a.titel) || ''));
    if (m && !/\d|@/.test(m[1])) l.push({ typ: 'Name', wert: m[1].trim() });
  });
  return l;
}

/* ── Vorhaben → Einmal-Token (eine Rückfrage) ────────────────────────── */
const _vorhaben = new Map();   /* userId|id → { text, typ, bis } */
const GUELTIG_MS = 30 * 60 * 1000;
function _merken(userId, id, text, typ, bisIso) {
  const jetzt = Date.now();
  for (const [k, v] of _vorhaben) if (v.bis < jetzt) _vorhaben.delete(k);
  if (_vorhaben.size > 5000) _vorhaben.clear();
  const bisHub = Date.parse(bisIso || '');
  _vorhaben.set(String(userId) + '|' + id, { text: String(text || '').slice(0, 2000), typ: typ || null, bis: Math.min(jetzt + GUELTIG_MS, Number.isFinite(bisHub) ? bisHub : Infinity) });
}
function vorhabenText(userId, id) { const v = _vorhaben.get(String(userId) + '|' + String(id || '')); return v && v.bis >= Date.now() ? v.text : null; }

/** Vorhaben im (schon pseudonymisierten) Ergebnis? → {id, typ, text, gueltig_bis} */
function vorhabenAus(sc) {
  const v = sc && typeof sc === 'object' ? sc.vorhaben : null;
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !/^vh:[A-Za-z0-9_\-]{4,64}$/.test(v.id)) return null;
  return { id: v.id, typ: v.typ ? String(v.typ).slice(0, 40) : null, text: v.text ? String(v.text).slice(0, 2000) : '', gueltig_bis: v.gueltig_bis || null };
}
/** Entwurf aus dokumente_entwerfen → id */
function entwurfAus(sc) {
  const e = sc && typeof sc === 'object' ? sc.entwurf : null;
  return e && typeof e === 'object' && typeof e.id === 'string' && /^[A-Za-z0-9_\-:.]{1,80}$/.test(e.id) ? e : null;
}

/**
 * Nach dem Hub-Aufruf: Vorhaben bzw. Entwurf mit Einmal-Token ergänzen. kann = Werkzeugnamen des Hubs (ohne Vorsilbe) für das Konto.
 * B = mcp/bestaetigung, kanal = B.kanalSchluessel(z). → { sc, zusatzText } oder null (nichts zu ergänzen)
 */
function bestaetigungErgaenzen(o) {
  const sc = o.sc, kann = o.kann || [], B = o.B;
  const vh = vorhabenAus(sc);
  if (vh && kann.indexOf('vorhaben_bestaetigen') >= 0) {
    const name = 'hub_vorhaben_bestaetigen';
    const t = B.ausstellen({ userId: o.userId, kanal: o.kanal, name: name, args: { id: vh.id }, bisMs: Date.parse(vh.gueltig_bis || '') || undefined });
    _merken(o.userId, vh.id, vh.text, vh.typ, t.gueltig_bis);
    const naechster = { name: name, arguments: { id: vh.id, bestaetigt: true, bestaetigung: t.token } };
    const zusatz = { bestaetigung_noetig: true, nicht_ausgefuehrt: true, frage: vh.text, naechster_aufruf: naechster, gueltig_bis: t.gueltig_bis, hinweis: TEXT.vorhaben };
    if (o.nameOhne === 'unterschrift_anfordern' && o.args && Array.isArray(o.args.dokumente)) {
      zusatz.vorschau = { dokumente: o.args.dokumente.length, unterzeichner: Array.isArray(o.args.unterzeichner) ? o.args.unterzeichner.length : 0,
        felder_je_dokument: Array.isArray(o.args.unterzeichner) ? o.args.unterzeichner.length : 0, dienst: 'Dropbox Sign' };
    }
    return { sc: Object.assign({}, sc, zusatz), zusatzText: JSON.stringify(Object.assign({ vorhaben: vh.id }, zusatz)) };
  }
  const en = o.nameOhne === 'dokumente_entwerfen' || o.entwurf === true ? entwurfAus(sc) : null;   /* v6570 · auch WhatsApp-Entwürfe (hubAssistent.ENTWURF) */
  if (en && kann.indexOf('entwurf_senden') >= 0) {
    const name = 'hub_entwurf_senden';
    const t = B.ausstellen({ userId: o.userId, kanal: o.kanal, name: name, args: { id: en.id } });
    const naechster = { name: name, arguments: { id: en.id, bestaetigt: true, bestaetigung: t.token } };
    const zusatz = { bestaetigung_noetig: true, nicht_ausgefuehrt: true, naechster_aufruf: naechster, gueltig_bis: t.gueltig_bis, hinweis: TEXT.entwurf };
    return { sc: Object.assign({}, sc, zusatz), zusatzText: JSON.stringify(Object.assign({ entwurf: en.id }, zusatz)) };
  }
  return null;
}

/** Rückfrage des Tors für hub_vorhaben_bestaetigen ohne gültiges Token: Text des Vorhabens statt des Werkzeugnamens. */
function torFrage(userId, name, args) {
  if (name !== 'hub_vorhaben_bestaetigen') return null;
  const t = vorhabenText(userId, args && args.id);
  return t ? 'Soll DealPilot dieses Vorhaben jetzt ausführen? ' + t : 'Soll DealPilot das Vorhaben ' + String((args && args.id) || '') + ' jetzt ausführen? Den Text des Vorhabens bitte vorher mit dem Werkzeug zeigen, das es vorbereitet hat.';
}

/* ── Aufbereitung für die Ansichten (Eingang: schon pseudonymisiert) ─── */
const SPALTEN = [['angefragt', 'Angefragt'], ['moechte_termin', 'Möchte Termin'], ['terminiert', 'Terminiert'], ['besichtigt', 'Besichtigt'],
  ['zugesagt', 'Zugesagt'], ['unterlagen', 'Unterlagen da'], ['vereinbarung', 'Vereinbarung'], ['notar', 'Notar'], ['abgesagt', 'Abgesagt']];
const STATUS_TEXT = { aktiv: 'aktiv', pausiert: 'pausiert', abgeschlossen: 'abgeschlossen', archiviert: 'archiviert', storniert: 'storniert' };
function _t(v, max) { return v == null ? '' : String(v).slice(0, max || 300); }
function _n(v) { const x = Number(v); return Number.isFinite(x) ? x : null; }
function datumText(x) {
  try { const b = require('./tagesplan').berlin(x); if (b) return b.tag.slice(8, 10) + '.' + b.tag.slice(5, 7) + '.' + b.tag.slice(0, 4); } catch (e) { /* weiter */ }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x || ''));
  return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
}
const ZAHLWORT = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
function _zahl(n) { return ZAHLWORT[n] || String(n); }
function _liste(l) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
function _schritt(v) { return [_t(v.schritt, 12), _t(v.schritt_titel, 120)].filter(Boolean).join(' '); }

function vorgangKurz(v) {
  v = v && typeof v === 'object' ? v : {};
  return { id: _t(v.id, 80), nr: _n(v.nr), titel: _t(v.titel, 200), eigentuemer: _t(v.eigentuemer, 120), email: _t(v.email, 120), telefon: _t(v.telefon, 60),
    objekt: _t(v.objekt, 200), objektart: _t(v.objektart, 60), status: _t(v.status, 30), status_text: STATUS_TEXT[v.status] || _t(v.status, 30),
    schritt: _t(v.schritt, 12), schritt_titel: _t(v.schritt_titel, 120), schritt_text: _schritt(v),
    interessenten: Array.isArray(v.interessenten) ? v.interessenten.length : (_n(v.interessenten) || 0) };
}
function leadForm(l) {
  l = l && typeof l === 'object' ? l : {};
  const sp = _t(l.spalte, 40);
  const bekannt = SPALTEN.find((s) => s[0] === sp);
  return { id: _t(l.id, 80), name: _t(l.name, 120), email: _t(l.email, 120), telefon: _t(l.telefon, 60), spalte: sp,
    spalte_name: _t(l.spalte_name, 60) || (bekannt ? bekannt[1] : sp), notizen: (Array.isArray(l.notizen) ? l.notizen : []).slice(-3).map((n) => ({ at: _t(n && n.at, 40), datum_text: datumText(n && n.at), text: _t(n && n.text, 500) })) };
}
function _spalten(leads) {
  const gruppen = [];
  SPALTEN.forEach((s) => { const l = leads.filter((x) => x.spalte === s[0]); if (l.length) gruppen.push({ spalte: s[0], spalte_name: s[1], interessenten: l }); });
  const rest = leads.filter((x) => !SPALTEN.some((s) => s[0] === x.spalte));
  const namen = []; rest.forEach((x) => { if (namen.indexOf(x.spalte) < 0) namen.push(x.spalte); });
  namen.forEach((sp) => { const l = rest.filter((x) => x.spalte === sp); gruppen.push({ spalte: sp, spalte_name: (l[0] && l[0].spalte_name) || sp || 'ohne Spalte', interessenten: l }); });
  return gruppen;
}

/** Eine Unterschriftsanfrage → mit Matrix Dokumente × Unterzeichner. „vollständig“ nur, wenn ALLE unterschrieben haben. */
function anfrageForm(q) {
  q = q && typeof q === 'object' ? q : {};
  const unterzeichner = (Array.isArray(q.unterzeichner) ? q.unterzeichner : []).slice(0, 12).map((u) => ({ name: _t(u && u.name, 120), email: _t(u && u.email, 120),
    status: ['unterschrieben', 'abgelehnt'].indexOf(u && u.status) >= 0 ? u.status : 'offen' }));
  const dokumente = (Array.isArray(q.dokumente) ? q.dokumente : []).slice(0, 40).map((d) => ({ id: _t(d && d.id, 80), name: _t(d && d.name, 200) || 'Dokument',
    status: _t(d && d.status, 30) || 'offen' }));
  const zelle = (u) => u.status;   /* Dropbox Sign: ein Unterzeichner unterschreibt alle Dokumente der Anfrage in einem Gang */
  const matrix = dokumente.map((d) => ({ dokument: d.id, name: d.name, zellen: unterzeichner.map((u) => zelle(u)),
    vollstaendig: unterzeichner.length > 0 && unterzeichner.every((u) => u.status === 'unterschrieben') }));
  const fertig = unterzeichner.filter((u) => u.status === 'unterschrieben').length;
  const abgelehnt = q.status === 'abgelehnt' || unterzeichner.some((u) => u.status === 'abgelehnt');
  const alle = unterzeichner.length > 0 && fertig === unterzeichner.length;
  const hubSagt = q.vollstaendig === true || q.status === 'unterschrieben';
  const vollstaendig = alle && hubSagt && !abgelehnt;
  let stand_text;
  if (abgelehnt) stand_text = 'abgelehnt' + (q.grund ? ' (' + _t(q.grund, 200) + ')' : '');
  else if (vollstaendig) stand_text = 'vollständig unterschrieben';
  else stand_text = 'offen, ' + fertig + ' von ' + unterzeichner.length + ' haben unterschrieben';
  const e = { id: _t(q.id, 120), titel: _t(q.titel, 200) || 'Unterschriftsanfrage', status: abgelehnt ? 'abgelehnt' : (vollstaendig ? 'vollstaendig' : 'offen'),
    vollstaendig: vollstaendig, test: q.test === true, vorgang: _t(q.vorgang, 80), at: _t(q.at, 40), datum_text: datumText(q.at), dokumente: dokumente,
    unterzeichner: unterzeichner, matrix: matrix, unterschrieben: fertig, gesamt: unterzeichner.length, stand_text: stand_text, grund: q.grund ? _t(q.grund, 300) : null };
  if (hubSagt && !alle) e.hinweis = 'Der Hub meldet die Anfrage als unterschrieben, es fehlt aber noch die Unterschrift von ' + (unterzeichner.length - fertig) + ' Unterzeichnern. DealPilot zeigt sie deshalb als offen.';
  return e;
}

/** Hub-Daten (pseudonymisiert) → Ergebnis der Ansicht. opt: {produkt, filter, unterschriften (für den Vorgang), kann} */
function aufbereiten(nameOhne, roh, opt) {
  opt = opt || {};
  const r = roh && typeof roh === 'object' ? roh : {};
  const produkt = opt.produkt || 'Hub';
  const kann = opt.kann || [];
  const aktionen = {};
  ['vorgang', 'vorgaenge', 'unterschrift_status', 'interessenten'].forEach((k) => { if (kann.indexOf(k) >= 0) aktionen[k] = 'hub_' + k; });
  let e;
  if (nameOhne === 'vorgaenge') {
    const l = (Array.isArray(r.vorgaenge) ? r.vorgaenge : []).filter((x) => x && typeof x === 'object').slice(0, 50).map(vorgangKurz);
    e = { ok: true, art: ANSICHT.vorgaenge, produkt: produkt, filter: opt.filter || {}, vorgaenge: l,
      anzahl: { vorgaenge: l.length, aktiv: l.filter((v) => v.status === 'aktiv').length, interessenten: l.reduce((s, v) => s + (v.interessenten || 0), 0) } };
  } else if (nameOhne === 'vorgang') {
    const v = r.vorgang && typeof r.vorgang === 'object' ? r.vorgang : {};
    const leads = (Array.isArray(v.interessenten) ? v.interessenten : []).slice(0, 200).map(leadForm);
    const anfr = (Array.isArray(opt.unterschriften) ? opt.unterschriften : []).map(anfrageForm);
    const dokumente = (Array.isArray(v.dokumente) ? v.dokumente : []).slice(0, 60).map((d) => {
      const id = _t(d && d.id, 80);
      const q = anfr.find((a) => a.dokumente.some((x) => x.id === id));
      let st = 'keine';
      if (d && d.unterschrieben === true) st = 'unterschrieben';
      else if (q) st = q.status === 'vollstaendig' ? 'unterschrieben' : (q.status === 'abgelehnt' ? 'abgelehnt' : 'angefordert');
      return { id: id, name: _t(d && d.name, 200) || 'Dokument', ordner: _t(d && d.ordner, 120), art: _t(d && d.art, 60), at: _t(d && d.at, 40), datum_text: datumText(d && d.at),
        unterschrift: st, unterschrift_text: st === 'keine' ? 'nicht angefordert' : (st === 'angefordert' ? 'angefordert, ' + q.unterschrieben + ' von ' + q.gesamt : st),
        anfrage: q ? q.id : null };
    });
    e = { ok: true, art: ANSICHT.vorgang, produkt: produkt,
      vorgang: Object.assign(vorgangKurz(v), { text: _t(v.text, 1500),
        aktionen: (Array.isArray(v.aktionen) ? v.aktionen : []).slice(0, 20).map((a) => ({ id: _t(a && a.id, 80), name: _t(a && a.name, 120), haupt: !!(a && a.haupt) })),
        dokumente: dokumente, interessenten: leads, spalten: _spalten(leads),
        notizen: (Array.isArray(v.notizen) ? v.notizen : []).slice(-5).map((n) => ({ at: _t(n && n.at, 40), datum_text: datumText(n && n.at), text: _t(n && n.text, 800) })),
        entwuerfe: (Array.isArray(v.entwuerfe) ? v.entwuerfe : []).slice(0, 10).map((m) => ({ id: _t(m && m.id, 80), an: _t(m && m.an, 120), betreff: _t(m && m.betreff, 200) })) }),
      unterschriften: anfr };
    e.vorgang.interessenten_anzahl = leads.length;
  } else if (nameOhne === 'unterschrift_status') {
    const l = (Array.isArray(r.unterschriften) ? r.unterschriften : (r.unterschrift ? [r.unterschrift] : [])).filter((x) => x && typeof x === 'object').slice(0, 20).map(anfrageForm);
    e = { ok: true, art: ANSICHT.unterschrift_status, produkt: produkt, filter: opt.filter || {}, unterschriften: l,
      anzahl: { anfragen: l.length, vollstaendig: l.filter((q) => q.vollstaendig).length, offen: l.filter((q) => q.status === 'offen').length, abgelehnt: l.filter((q) => q.status === 'abgelehnt').length } };
  } else return null;
  e.aktionen = aktionen;
  e.so_sagen = soSagen(e);
  e.hinweis = 'Daten aus dem Hub, Linie Makler. Personen stehen als Platzhalter wie [Name 1] oder [E-Mail 1], DealPilot setzt den Klartext beim nächsten Aufruf ein. '
    + 'Platzhalter unverändert weiterverwenden. Schreibende Makler-Werkzeuge legen nur ein Vorhaben an, ausgeführt wird erst nach dem Ja des Nutzers.';
  return e;
}

function soSagen(e) {
  if (e.art === ANSICHT.vorgaenge) {
    const n = e.anzahl.vorgaenge;
    if (!n) return 'Keine passenden Vorgänge.';
    const s = n === 1 ? 'Ein Vorgang' : (_zahl(n).charAt(0).toUpperCase() + _zahl(n).slice(1)) + ' Vorgänge';
    return s + ', ' + (e.anzahl.aktiv === n ? (n === 1 ? 'aktiv' : 'alle aktiv') : _zahl(e.anzahl.aktiv) + ' davon aktiv') + ', zusammen ' + e.anzahl.interessenten + ' Interessenten.';
  }
  if (e.art === ANSICHT.vorgang) {
    const v = e.vorgang;
    const t = ['Nr. ' + (v.nr == null ? '?' : v.nr) + ' ' + v.titel + (v.eigentuemer ? ', Eigentümer ' + v.eigentuemer : '') + '.'];
    if (v.schritt_text) t.push('Schritt ' + v.schritt_text + '.');
    const offen = v.dokumente.filter((d) => d.unterschrift === 'angefordert').length, fertig = v.dokumente.filter((d) => d.unterschrift === 'unterschrieben').length;
    t.push(v.dokumente.length + ' Dokumente' + (fertig ? ', ' + fertig + ' unterschrieben' : '') + (offen ? ', ' + offen + ' warten auf Unterschrift' : '') + '.');
    if (v.interessenten.length) t.push(v.interessenten.length + ' Interessenten: ' + _liste(v.spalten.map((g) => g.interessenten.length + ' ' + g.spalte_name)) + '.');
    else t.push('Noch keine Interessenten.');
    return t.join(' ');
  }
  if (e.art === ANSICHT.unterschrift_status) {
    const n = e.anzahl.anfragen;
    if (!n) return 'Keine Unterschriftsanfragen gefunden.';
    if (n === 1) { const q = e.unterschriften[0]; return '„' + q.titel + '“ mit ' + q.dokumente.length + ' Dokumenten: ' + q.stand_text + '.'; }
    return n + ' Unterschriftsanfragen, ' + e.anzahl.vollstaendig + ' vollständig, ' + e.anzahl.offen + ' offen' + (e.anzahl.abgelehnt ? ', ' + e.anzahl.abgelehnt + ' abgelehnt' : '') + '.';
  }
  return '';
}

/* ── Markdown (Rückfall ohne Ansicht) ─────────────────────────────────── */
function _zelle(v) { return v == null || v === '' ? '' : String(v).replace(/\|/g, '/').replace(/\s*\n+\s*/g, ' ').slice(0, 160); }
const ZELLE_TEXT = { unterschrieben: 'unterschrieben', offen: 'offen', abgelehnt: 'abgelehnt' };
function markdown(e) {
  if (!e || !e.ok) return (e && e.hinweis) || '';
  let s = '';
  if (e.art === ANSICHT.vorgaenge) {
    s = '**Vorgänge** (' + e.produkt + ')\n\n' + e.so_sagen + '\n\n';
    if (e.vorgaenge.length) s += '| Nr | Vorgang | Eigentümer | Objekt | Schritt | Status | Interessenten |\n|---|---|---|---|---|---|---|\n'
      + e.vorgaenge.map((v) => '| ' + [v.nr, v.titel, v.eigentuemer, v.objekt, v.schritt_text, v.status_text, v.interessenten].map(_zelle).join(' | ') + ' |').join('\n');
  } else if (e.art === ANSICHT.vorgang) {
    const v = e.vorgang;
    s = '**Vorgang Nr. ' + v.nr + '** ' + v.titel + '\n\n' + e.so_sagen + '\n\n';
    if (v.aktionen.length) s += 'Mögliche Aktionen (hub_vorgang_aktion): ' + v.aktionen.map((a) => a.name + ' (' + a.id + ')').join(', ') + '.\n\n';
    if (v.dokumente.length) s += '| Dokument | ID | Ordner | Unterschrift |\n|---|---|---|---|\n' + v.dokumente.map((d) => '| ' + [d.name, d.id, d.ordner, d.unterschrift_text].map(_zelle).join(' | ') + ' |').join('\n') + '\n\n';
    if (v.spalten.length) s += v.spalten.map((g) => '**' + g.spalte_name + '**: ' + g.interessenten.map((l) => l.name + ' (' + l.id + ')').join(', ')).join('\n') + '\n';
  } else if (e.art === ANSICHT.unterschrift_status) {
    s = '**Unterschriften** (' + e.produkt + ')\n\n' + e.so_sagen + '\n\n';
    e.unterschriften.forEach((q) => {
      s += '**' + q.titel + '** (' + q.stand_text + (q.test ? ', Test' : '') + ', ID ' + q.id + ')\n\n';
      if (q.dokumente.length && q.unterzeichner.length) {
        s += '| Dokument | ' + q.unterzeichner.map((u) => _zelle(u.name)).join(' | ') + ' |\n|---|' + q.unterzeichner.map(() => '---').join('|') + '|\n'
          + q.matrix.map((m) => '| ' + _zelle(m.name) + ' | ' + m.zellen.map((z) => ZELLE_TEXT[z] || z).join(' | ') + ' |').join('\n') + '\n\n';
      }
    });
  }
  return s.trim();
}

function antwort(e) {
  let json;
  try { json = JSON.stringify(e); } catch (x) { json = '{}'; }
  if (json.length > 60000) json = json.slice(0, 60000) + ' … (gekürzt)';
  return { content: [{ type: 'text', text: markdown(e) || e.hinweis || '' }, { type: 'text', text: json }], structuredContent: e, isError: false };
}

/** Hub-Ergebnis → Daten (structuredContent oder JSON im Text) */
function hubDaten(r) {
  if (r && r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent;
  const t = r && Array.isArray(r.content) ? r.content.filter((c) => c && c.type === 'text' && typeof c.text === 'string') : [];
  for (const c of t) { const s = c.text.trim(); if (s[0] === '{') { try { return JSON.parse(s); } catch (e) { /* weiter */ } } }
  return null;
}

module.exports = { LINIENFREI, brauchtLinie, LINIE, NAMEN, LESEN, VORHABEN, ANSICHT, UI_URI, UI_MIME, RESSOURCE, TEXT, SPALTEN, istMakler, mitAnsicht, linieAktiv, hubHatMakler,
  filtern, personenAusArgs, personenAusDaten, vorhabenAus, entwurfAus, bestaetigungErgaenzen, torFrage, vorhabenText, anfrageForm, aufbereiten, soSagen, markdown,
  antwort, hubDaten, ressourceLesen, uiHtml, datumText, _setzeDeps };
