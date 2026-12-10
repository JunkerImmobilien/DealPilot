'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/postfach.js — v6160 · Postfach des Hubs als DealPilot-Ansicht im Connector
 *
 *   postfach {stunden?, nur_unbeantwortet?, postfach?, ordner?}   lesen. Ruft im Hub hub_mails (Makler-Hub 0.41.0: höchstens 10,
 *                      neueste zuerst, ohne stunden 24 h, höchstens 336) über denselben signierten Weg wie jedes hub_-Werkzeug,
 *                      pseudonymisiert wie alle hub_-Ergebnisse (mcpRpc) und bereitet die Liste auf: Absender, Betreff, Datum,
 *                      Vorschau, Anhänge, Art (Exposé, Rechnung, Werbung …), ungelesen, unbeantwortet. Dazu so_sagen, Markdown-Tabelle
 *                      mit nr (Rückfall ohne Ansicht) und die Ansicht ui://dealpilot/postfach-v6160.html.
 *
 * Die Ansicht bekommt NUR die pseudonymisierte Fassung (sie läuft im Kontext von Claude). Namen und Mailadressen stehen dort als
 * [Name n] bzw. [E-Mail n], DealPilot setzt den Klartext beim nächsten Aufruf wieder ein (mcpSchwaerzen.zuruecktauschen).
 *
 * Knöpfe der Ansicht (nur, was der Hub für das Konto listet), jeweils erst postfach neu, Mail per id suchen, deren nr nehmen:
 *   Mail öffnen        hub_mail_lesen {nr}                  (setzt gelesen, danach Liste neu)
 *   Antwort entwerfen  hub_antwort_entwerfen {nr, text}     (Entwurf wird gezeigt)
 *   Senden             hub_entwurf_senden {<id-Feld>, bestaetigt:true} → Einmal-Token-Tor von DealPilot (mcpRpc._hubTor)
 *   Exposé an DealPilot hub_expose_an_dealpilot {nr}        (Hub 0.41.1: erster Anhang bzw. Mailtext → akquise_expose)
 *
 * Gelistet nur mit verknüpftem Hub, der mails anbietet. Schreibt nichts, hält keinen Zustand, liest keine Datenbank.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const NAME = 'postfach';
const HUB_LISTE = 'mails';
const UI_URI = 'ui://dealpilot/postfach-v7430.html';   /* v7430 · Fenster-Knopf statt Absenden (Sandbox ohne allow-forms) */   /* v7140 · Mail eines angefragten Akquise-Falls markiert */   /* v6140c · Mail-Datum in Berliner Zeit, neuer Name */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'postfach.html');
const MAX_STUNDEN = 336;

/* Aktionen der Ansicht → Werkzeug des Hubs (ohne Vorsilbe). Angeboten wird nur, was der Hub listet. */
const AKTIONEN = { mail_lesen: 'mail_lesen', antwort_entwerfen: 'antwort_entwerfen', entwurf_senden: 'entwurf_senden',
  entwurf_aendern: 'entwurf_aendern', expose_an_dealpilot: 'expose_an_dealpilot' };

const ART_TEXT = { expose: 'Exposé', rechnung: 'Rechnung', werbung: 'Werbung', anfrage: 'Anfrage', termin: 'Termin', newsletter: 'Newsletter',
  behoerde: 'Behörde', vertrag: 'Vertrag', mieter: 'Mieter', bank: 'Bank', privat: 'Privat', sonstiges: 'Sonstiges' };

const BESCHREIBUNG = 'Postfach aus dem verknüpften Hub: die neuesten Mails (höchstens 10, ohne Angabe der letzten 24 Stunden) mit Absender, '
  + 'Betreff, Datum, Vorschau, Anhängen und Art (z. B. Exposé, Rechnung), ungelesen und unbeantwortet, mit Ansicht zum Öffnen, '
  + 'Antwort entwerfen, Senden nach Rückfrage und Exposé an DealPilot. '
  + 'Wann nehmen: „Was ist an Mails gekommen?“, „Zeig mein Postfach“, „Unbeantwortete Mails der letzten drei Tage“, „Kam ein Exposé?“. '
  + 'Wann nicht: eine bestimmte Mail lesen, deren nr schon bekannt ist (dann hub_mail_lesen), Objektdaten (objekte_liste). '
  + 'Die nr (1, 2, …) gelten für hub_mail_lesen, hub_antwort_entwerfen und hub_expose_an_dealpilot, solange keine andere Mailliste geholt wurde. '
  + 'Senden nur nach dem ausdrücklichen Ja des Nutzers.';

const PARAMETER = { type: 'object', additionalProperties: false, properties: {
  stunden: { type: 'integer', minimum: 1, maximum: MAX_STUNDEN, description: 'Zeitraum in Stunden rückwärts ab jetzt. Ohne Angabe 24, höchstens 336 (14 Tage).' },
  nur_unbeantwortet: { type: 'boolean', description: 'Nur Mails, die noch nicht beantwortet sind.' },
  postfach: { type: 'string', maxLength: 200, description: 'Nur dieses Empfangspostfach (Adresse oder Name wie im Hub).' },
  ordner: { type: 'string', maxLength: 120, description: 'Nur dieser Ordner (z. B. Posteingang).' } } };

const AUSGABE = { type: 'object', properties: {
  ok: { type: 'boolean' }, art: { type: 'string' }, so_sagen: { type: 'string' }, mails: { type: 'array', items: { type: 'object' } },
  anzahl: { type: 'object' }, filter: { type: 'object' }, hinweis: { type: 'string' } } };

/** Eintrag für tools/list, nur mit verknüpftem Hub, der mails anbietet. s = mcpHub.stand(). */
function eintrag(s) {
  if (!s || s.stand !== 'ok' || !Array.isArray(s.tools) || !s.tools.some((w) => w && w.name === HUB_LISTE)) return null;
  const produkt = (s.produkt && s.produkt.name) || 'Hub';
  return { name: NAME, title: 'Postfach (' + produkt + ')', description: BESCHREIBUNG, inputSchema: PARAMETER, outputSchema: AUSGABE,
    annotations: { title: 'Postfach (' + produkt + ')', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': UI_URI } };
}

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-postfach', title: 'DealPilot Postfach', mimeType: UI_MIME,
  description: 'Mails des verknüpften Hubs im DealPilot-Design (MCP App): Liste, Mail lesen, Antwort entwerfen und senden, Exposé an DealPilot.' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
function ressourceLesen(uri) {
  if (uri !== UI_URI) return null;
  return { contents: [{ uri: UI_URI, mimeType: UI_MIME, text: uiHtml(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } } } }] };
}

/** Argumente prüfen → { ok, hubArgs, filter } oder { ok:false, text } */
function argumente(a) {
  a = a && typeof a === 'object' ? a : {};
  const h = {}, f = { stunden: 24, nur_unbeantwortet: false, postfach: null, ordner: null };
  if (a.stunden != null && a.stunden !== '') {
    const n = Number(String(a.stunden).replace(',', '.'));
    if (!Number.isInteger(n) || n < 1 || n > MAX_STUNDEN) return { ok: false, text: 'stunden bitte als ganze Zahl von 1 bis 336 angeben. Nichts abgerufen.' };
    h.stunden = n; f.stunden = n;
  }
  if (a.nur_unbeantwortet === true) { h.nur_unbeantwortet = true; f.nur_unbeantwortet = true; }
  if (typeof a.postfach === 'string' && a.postfach.trim()) { h.postfach = a.postfach.trim().slice(0, 200); f.postfach = h.postfach; }
  if (typeof a.ordner === 'string' && a.ordner.trim()) { h.ordner = a.ordner.trim().slice(0, 120); f.ordner = h.ordner; }
  return { ok: true, hubArgs: h, filter: f };
}

/* ── Aufbereitung ────────────────────────────────────────────────────── */
function _txt(v, max) { return v == null ? null : String(v).slice(0, max || 300); }
/* v6140c · Zeitpunkte mit Zone (UTC des Hubs) in Europe/Berlin, ohne Zone wie geschrieben (tagesplan.berlin) */
function datumText(x) {
  const b = require('./tagesplan').berlin(x);
  if (b) return b.tag.slice(8, 10) + '.' + b.tag.slice(5, 7) + '.' + b.tag.slice(0, 4) + ' ' + b.zeit;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(x || ''));
  if (!m) return x ? String(x).slice(0, 40) : null;
  return m[3] + '.' + m[2] + '.' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '');
}
function groesseText(b) {
  if (b == null || !Number.isFinite(Number(b))) return null;
  const n = Number(b);
  if (n >= 1048576) return (Math.round(n / 104857.6) / 10).toString().replace('.', ',') + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}
function absenderText(v) {
  if (!v) return 'unbekannt';
  if (typeof v === 'string') return v.slice(0, 200);
  return String(v.name || v.email || 'unbekannt').slice(0, 200);
}
function artText(a) { if (!a) return null; const k = String(a).toLowerCase(); return ART_TEXT[k] || (k.charAt(0).toUpperCase() + k.slice(1)).slice(0, 40); }

/** Eine Mail (schon pseudonymisiert) → einheitliche Form. Auch für hub_mail_lesen nutzbar (dann mit text). */
function mailForm(m) {
  const von = m.von && typeof m.von === 'object' ? { name: _txt(m.von.name, 200), email: _txt(m.von.email, 200) } : (m.von ? { name: _txt(m.von, 200), email: null } : null);
  const anhaenge = (Array.isArray(m.anhaenge) ? m.anhaenge : []).filter((x) => x).slice(0, 30)
    .map((x) => (typeof x === 'string' ? { name: x.slice(0, 200), groesse: null, groesse_text: null } : { name: _txt(x.name, 200) || 'Anhang', groesse: x.groesse == null ? null : Number(x.groesse), groesse_text: groesseText(x.groesse) }));
  const art = _txt(m.art, 40);
  const e = { nr: m.nr == null ? null : String(m.nr).slice(0, 12), id: m.id != null ? String(m.id).slice(0, 160) : null,
    von: von, von_text: absenderText(m.von), an: m.an == null ? null : (typeof m.an === 'object' ? m.an : _txt(m.an, 200)),
    betreff: _txt(m.betreff, 300) || '(ohne Betreff)', datum: _txt(m.datum, 40), datum_text: datumText(m.datum),
    vorschau: _txt(m.vorschau, 400), gelesen: m.gelesen === true, unbeantwortet: m.unbeantwortet === true,
    anhaenge: anhaenge, vorgang: m.vorgang == null ? null : (typeof m.vorgang === 'object' ? m.vorgang : _txt(m.vorgang, 200)),
    ordner: _txt(m.ordner, 120), bereich: _txt(m.bereich, 80), art: art, art_text: artText(art), ist_expose: art === 'expose' };
  if (m.text != null) e.text = String(m.text).slice(0, 60000);
  return e;
}

function zeitraumText(st) {
  if (st % 24 === 0 && st > 24) return 'in den letzten ' + (st / 24) + ' Tagen';
  if (st === 24) return 'in den letzten 24 Stunden';
  if (st === 1) return 'in der letzten Stunde';
  return 'in den letzten ' + st + ' Stunden';
}

/** Mails der Hub-Liste in der Reihenfolge, die aufbereiten zeigt (Klartext und pseudonymisiert gleich gezählt) */
function rohMails(r) { return (r && Array.isArray(r.mails) ? r.mails : []).filter((m) => m && typeof m === 'object').slice(0, 50); }

/** Hub-Liste (schon pseudonymisiert) → Ergebnis für Text, structuredContent und Ansicht. */
function aufbereiten(roh, opt) {
  opt = opt || {};
  const r = roh && typeof roh === 'object' ? roh : {};
  const filter = opt.filter || { stunden: 24, nur_unbeantwortet: false, postfach: null, ordner: null };
  const verfuegbar = Array.isArray(opt.werkzeuge) ? opt.werkzeuge : [];
  const mails = rohMails(r).map(mailForm);
  /* v7140 · Zuordnung zu wartenden Akquise-Fällen (pipeline.mailsZuFaellen, gleiche Reihenfolge wie rohMails) */
  const faelle = Array.isArray(opt.faelle) ? opt.faelle : [];
  mails.forEach((m, i) => { if (faelle[i] && faelle[i].pipeline_id) m.akquise_fall = faelle[i]; });
  const anzahl = { mails: mails.length, ungelesen: mails.filter((m) => !m.gelesen).length, unbeantwortet: mails.filter((m) => m.unbeantwortet).length,
    mit_anhang: mails.filter((m) => m.anhaenge.length).length, exposes: mails.filter((m) => m.ist_expose).length,
    zu_faellen: mails.filter((m) => m.akquise_fall).length };
  const aktionen = {};
  Object.keys(AKTIONEN).forEach((k) => { if (verfuegbar.indexOf(AKTIONEN[k]) >= 0) aktionen[k] = 'hub_' + AKTIONEN[k]; });
  /* Feldnamen von entwurf_senden bzw. entwurf_aendern aus dem Schema des Hubs (die Ansicht kennt keine Schemata) */
  const felder = {};
  const schemas = opt.schemas || {};
  ['entwurf_senden', 'entwurf_aendern'].forEach((k) => {
    const p = schemas[k] && schemas[k].properties ? Object.keys(schemas[k].properties) : [];
    if (!p.length) return;
    const idFeld = ['entwurf_id', 'entwurf', 'id', 'nr'].find((x) => p.indexOf(x) >= 0) || p.find((x) => /entwurf|id$/.test(x)) || null;
    felder[k] = { id: idFeld, bestaetigt: p.indexOf('bestaetigt') >= 0, text: p.indexOf('text') >= 0 };
  });
  const erg = { ok: true, art: 'postfach', produkt: opt.produkt || 'Hub', filter: filter, zeitraum_text: zeitraumText(filter.stunden),
    mails: mails, anzahl: anzahl, aktionen: aktionen, felder: felder, hoechstens: 10 };
  erg.so_sagen = soSagen(erg);
  erg.hinweis = 'Postfach aus dem Hub, neueste zuerst, höchstens 10. Die nr gelten für hub_mail_lesen, hub_antwort_entwerfen und hub_expose_an_dealpilot, '
    + 'solange keine andere Mailliste geholt wurde, sonst zuerst postfach neu aufrufen. Senden (hub_entwurf_senden) nur nach dem ausdrücklichen Ja des Nutzers, '
    + 'danach genau den naechster_aufruf. Platzhalter wie [Name 1] oder [E-Mail 1] unverändert weiterverwenden, auch im Antworttext.';
  return erg;
}

/* ── so_sagen (sprechbar, ohne Gedankenstrich und Semikolon, Platzhalter wie geliefert) ── */
const ZAHLWORT = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
function _zahl(n) { return ZAHLWORT[n] || String(n); }
function _liste(l) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
function soSagen(e) {
  const n = e.anzahl.mails, z = e.zeitraum_text, nurU = e.filter && e.filter.nur_unbeantwortet;
  const was = nurU ? 'unbeantwortete Mails' : 'Mails';
  if (!n) return (z.charAt(0).toUpperCase() + z.slice(1)) + ' sind keine ' + (nurU ? 'unbeantworteten ' : 'neuen ') + 'Mails gekommen.';
  let s = (z.charAt(0).toUpperCase() + z.slice(1)) + ' ' + (n === 1 ? 'kam eine ' + (nurU ? 'unbeantwortete Mail' : 'Mail') : 'kamen ' + n + ' ' + was);
  const zusatz = [];
  if (e.anzahl.ungelesen) zusatz.push(e.anzahl.ungelesen === n ? (n === 1 ? 'noch ungelesen' : 'alle ungelesen') : _zahl(e.anzahl.ungelesen) + ' davon ungelesen');
  if (!nurU && e.anzahl.unbeantwortet) zusatz.push(_zahl(e.anzahl.unbeantwortet) + ' unbeantwortet');
  if (zusatz.length) s += ', ' + zusatz.join(' und ');
  s += '.';
  const ex = e.mails.filter((m) => m.ist_expose);
  if (ex.length) {
    const von = []; ex.forEach((m) => { if (von.indexOf(m.von_text) < 0) von.push(m.von_text); });
    s += ' ' + (ex.length === 1 ? 'Eine' : (_zahl(ex.length).charAt(0).toUpperCase() + _zahl(ex.length).slice(1))) + ' mit Exposé von ' + _liste(von.slice(0, 3)) + (von.length > 3 ? ' und weiteren' : '') + '.';
  }
  const zf = e.mails.filter((m) => m.akquise_fall && !m.akquise_fall.rueckfrage);
  const rf = e.mails.filter((m) => m.akquise_fall && m.akquise_fall.rueckfrage);
  if (rf.length) s += ' Bei ' + (rf.length === 1 ? 'einer Mail' : _zahl(rf.length) + ' Mails') + ' ist unklar, zu welchem angefragten Fall sie gehört, bitte nachfragen.';
  if (zf.length) {
    s += ' ' + (zf.length === 1 ? 'Eine Mail gehört' : (_zahl(zf.length).charAt(0).toUpperCase() + _zahl(zf.length).slice(1)) + ' Mails gehören')
      + (zf.every((m) => m.akquise_fall.sicher) ? '' : ' vermutlich') + ' zu ' + (zf.length === 1 ? 'einem angefragten Akquise-Fall' : 'angefragten Akquise-Fällen') + ': '
      + _liste(zf.slice(0, 3).map((m) => m.akquise_fall.titel + (m.akquise_fall.ort && m.akquise_fall.titel.indexOf(m.akquise_fall.ort) < 0 ? ' in ' + m.akquise_fall.ort : ''))) + '.';
  }
  if (n >= e.hoechstens) s += ' Gezeigt werden die neuesten ' + e.hoechstens + '.';
  return s;
}

/* ── Markdown (Rückfall ohne Ansicht) ─────────────────────────────────── */
function _zelle(v) { return v == null || v === '' ? '' : String(v).replace(/\|/g, '/').replace(/\s*\n+\s*/g, ' ').slice(0, 160); }
function markdown(e) {
  if (!e || e.art !== 'postfach' || !e.ok) return (e && e.hinweis) || '';
  let s = '**Postfach** (' + e.produkt + ', ' + e.zeitraum_text + ')\n\n' + e.so_sagen + '\n\n';
  if (e.mails.length) {
    s += '| Nr | Datum | Von | Betreff | Art | Anhänge | Stand |\n|---|---|---|---|---|---|---|\n'
      + e.mails.map((m) => '| ' + [m.nr, m.datum_text, m.von_text, m.betreff, [m.art_text, m.akquise_fall ? m.akquise_fall.text : null].filter(Boolean).join(', '), m.anhaenge.length ? m.anhaenge.map((a) => a.name).join(', ') : '',
        [m.gelesen ? 'gelesen' : 'ungelesen', m.unbeantwortet ? 'unbeantwortet' : null].filter(Boolean).join(', ')].map(_zelle).join(' | ') + ' |').join('\n') + '\n\n';
  } else s += 'Keine Mails.\n\n';
  const akt = Object.keys(e.aktionen || {}).map((k) => e.aktionen[k]);
  if (akt.length) s += 'Aktionen mit der nr aus dieser Liste: ' + akt.join(', ') + '.';
  return s.trim();
}

function antwort(e) {
  let json;
  try { json = JSON.stringify(e); } catch (x) { json = '{}'; }
  if (json.length > 60000) json = json.slice(0, 60000) + ' … (gekürzt)';
  return { content: [{ type: 'text', text: markdown(e) || e.hinweis || '' }, { type: 'text', text: json }], structuredContent: e, isError: false };
}

function hinweisErgebnis(grund, text) {
  const e = { ok: false, art: 'postfach', grund: grund, hinweis: text, so_sagen: text,
    naechster_schritt: grund === 'nicht_verknuepft' || grund === 'aus' ? { werkzeug: 'integration_einrichten', arguments: { art: 'makler_hub' } } : undefined };
  return { content: [{ type: 'text', text: text }, { type: 'text', text: JSON.stringify(e) }], structuredContent: e, isError: false };
}

const TEXT = {
  aus: 'Das Postfach kommt aus dem Hub, und die Anbindung an den Hub ist auf diesem Server nicht eingerichtet. Wie der Hub verbunden wird, zeigt integration_einrichten (art makler_hub).',
  nicht_verknuepft: 'Dein DealPilot-Konto ist mit keinem Hub verknüpft, deshalb gibt es hier kein Postfach. Verbinden geht mit integration_einrichten (art makler_hub): '
    + 'im Hub „Mit DealPilot anmelden“ mit dem Inhaberkonto, danach Claude neu laden.',
  plan: 'Die Hub-Werkzeuge und damit das Postfach sind für dieses DealPilot-Paket hier nicht freigeschaltet.',
  fehler: 'Der Hub antwortet gerade nicht, das Postfach fehlt deshalb vorübergehend. Bitte gleich noch einmal versuchen.',
  ohne_liste: 'Dein Hub bietet für dein Konto keine Mailliste an. Mails gibt es dort über die hub_-Werkzeuge, soweit dein Abo sie enthält.',
  kaputt: 'Der Hub hat keine lesbare Mailliste geliefert. Nichts wurde geändert.'
};

function hubDaten(r) {
  if (r && r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent;
  const t = r && Array.isArray(r.content) ? r.content.filter((c) => c && c.type === 'text' && typeof c.text === 'string') : [];
  for (const c of t) { const s = c.text.trim(); if (s[0] === '{') { try { return JSON.parse(s); } catch (e) { /* weiter */ } } }
  return null;
}

module.exports = { NAME, HUB_LISTE, UI_URI, UI_MIME, AKTIONEN, ART_TEXT, PARAMETER, AUSGABE, RESSOURCE, TEXT, MAX_STUNDEN, eintrag, uiHtml,
  ressourceLesen, argumente, aufbereiten, rohMails, mailForm, soSagen, markdown, antwort, hinweisErgebnis, hubDaten, datumText, zeitraumText };
