'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/tagesplan.js — v6140 · Tagesplan des Hubs als DealPilot-Ansicht im Connector
 *
 * Marcel 04.12.2026: Aufgaben und Termine im Connector als Visualisierung, abhaken, verschieben mit Grund, löschen, Notizen.
 *
 *   tagesplan {tag?}   lesen. Ruft im Hub hub_tagesliste (über services/mcpHub.js, derselbe signierte Weg wie jedes hub_-Werkzeug,
 *                      Pseudonymisierung wie alle hub_-Ergebnisse in mcpRpc) und bereitet die Liste auf: Termine als Zeitleiste mit
 *                      Überschneidungen, Aufgaben nach überfällig, heute, morgen, später, erledigt. Dazu so_sagen, Markdown-Tabellen
 *                      mit nr (Rückfall ohne Ansicht) und die Ansicht ui://dealpilot/tagesplan-v6140.html.
 *
 * Gelistet nur, wenn der Hub für das Konto verknüpft ist und tagesliste anbietet (wie die hub_-Werkzeuge entscheidet allein der
 * Hub). Die Knöpfe der Ansicht rufen über die Host-Brücke (tools/call) die hub_-Werkzeuge selbst auf, mit deren Annotations und dem
 * Einmal-Token-Tor für destruktive Hub-Werkzeuge (mcpRpc.hubAufruf). Vor jeder Aktion holt die Ansicht die Liste neu und nimmt die
 * nr aus dieser Liste (die nr des Hubs gilt immer für die LETZTE Liste des Benutzers), nach jeder Aktion lädt sie neu.
 *
 * Schreibt nichts, hält keinen Zustand, liest keine Datenbank.
 * v6160 · Termine des Hubs (hub:true) mit neuer Uhrzeit verschieben: hub_termin_verschieben {nr, start, ende?, grund?, trotzdem?}.
 *         Bei Überschneidung verschiebt der Hub nicht und liefert {termin, konflikte}, erst trotzdem:true nach dem Ja verschiebt.
 *         Termine aus fremden Kalendern (hub:false) nur „verschoben vermerken“ (hub_termin_status).
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const NAME = 'tagesplan';
const HUB_LISTE = 'tagesliste';
const UI_URI = 'ui://dealpilot/tagesplan-v6160.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'tagesplan.html');

/* Aktionen der Ansicht → Werkzeug des Hubs (ohne Vorsilbe). Angeboten wird nur, was der Hub für das Konto listet. */
const AKTIONEN = {
  aufgabe_erledigt: 'aufgabe_erledigt', aufgabe_verschieben: 'aufgabe_verschieben', aufgabe_aendern: 'aufgabe_aendern',
  termin_status: 'termin_status', termin_verschieben: 'termin_verschieben', termin_notiz: 'termin_notiz', loeschen: 'loeschen', loeschen_bestaetigen: 'loeschen_bestaetigen'
};

const BESCHREIBUNG = 'Tagesplan aus dem verknüpften Hub: Termine des Tages als Zeitleiste (Kalender, Bereich, Ort, Überschneidungen) und '
  + 'Aufgaben nach überfällig, heute, morgen und später, mit Ansicht zum Abhaken, Verschieben mit Grund, Notiz, Ändern und Löschen. '
  + 'Wann nehmen: „Was steht heute an?“, „Meine Termine und Aufgaben“, „Zeig mir meinen Tag“, „Was ist überfällig?“. '
  + 'Termine mit hub true lassen sich mit hub_termin_verschieben auf eine neue Uhrzeit legen (bei Überschneidung erst nach dem Ja mit trotzdem true), '
  + 'Termine aus anderen Kalendern (hub false) nur mit hub_termin_status als verschoben vermerken. '
  + 'Wann nicht: einzelne Änderungen ohne Übersicht (dann direkt hub_aufgabe_erledigt, hub_aufgabe_verschieben, hub_termin_status usw.), '
  + 'Objektdaten (objekte_liste). Die nr in der Antwort (T1, A1) gelten für die hub_-Werkzeuge, solange keine andere Liste geholt wurde. '
  + 'Löschen nur über hub_loeschen und danach hub_loeschen_bestaetigen nach dem Ja des Nutzers.';

const PARAMETER = { type: 'object', additionalProperties: false, properties: {
  tag: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Tag im Format JJJJ-MM-TT. Ohne Angabe heute.' } } };

const AUSGABE = { type: 'object', properties: {
  ok: { type: 'boolean' }, art: { type: 'string' }, tag: { type: ['string', 'null'] }, so_sagen: { type: 'string' },
  termine: { type: 'array', items: { type: 'object' } }, aufgaben: { type: 'array', items: { type: 'object' } },
  anzahl: { type: 'object' }, hinweis: { type: 'string' } } };

/** Eintrag für tools/list, nur mit verknüpftem Hub, der tagesliste anbietet. s = mcpHub.stand(). */
function eintrag(s) {
  if (!s || s.stand !== 'ok' || !Array.isArray(s.tools) || !s.tools.some((w) => w && w.name === HUB_LISTE)) return null;
  const produkt = (s.produkt && s.produkt.name) || 'Hub';
  return { name: NAME, title: 'Tagesplan (' + produkt + ')', description: BESCHREIBUNG, inputSchema: PARAMETER, outputSchema: AUSGABE,
    annotations: { title: 'Tagesplan (' + produkt + ')', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': UI_URI } };
}

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-tagesplan', title: 'DealPilot Tagesplan', mimeType: UI_MIME,
  description: 'Termine und Aufgaben des verknüpften Hubs im DealPilot-Design (MCP App): Zeitleiste, Aufgaben nach Fälligkeit, abhaken, verschieben, Notiz, löschen.' };
let _html = null;
function uiHtml() { return _html || (_html = fs.readFileSync(UI_DATEI, 'utf8')); }
function ressourceLesen(uri) {
  if (uri !== UI_URI) return null;
  return { contents: [{ uri: UI_URI, mimeType: UI_MIME, text: uiHtml(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } } } }] };
}

/* ── Datum ───────────────────────────────────────────────────────────── */
function heuteBerlin(jetzt) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(jetzt || new Date()); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
function plusTage(tag, n) {
  const d = new Date(tag + 'T12:00:00Z');
  if (!Number.isFinite(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function tagText(tag) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tag || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(tag || ''); }
function tagVon(x) { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(x || '')); return m ? m[1] : null; }
function uhrzeit(x) { const m = /[T ](\d{2}):(\d{2})/.exec(String(x || '')); return m ? m[1] + ':' + m[2] : null; }
/* Minuten seit Mitternacht des Tages, aus dem Text (ohne Zeitzonen-Umrechnung: der Hub liefert Ortszeit) */
function minuten(x, tag) {
  const t = tagVon(x), u = uhrzeit(x);
  if (!u) return null;
  const m = parseInt(u.slice(0, 2), 10) * 60 + parseInt(u.slice(3), 10);
  if (t && tag && t < tag) return 0;
  if (t && tag && t > tag) return 24 * 60;
  return m;
}

/* ── Aufbereitung ────────────────────────────────────────────────────── */
function _txt(v, max) { return v == null ? null : String(v).slice(0, max || 300); }

/** Hub-Liste (schon pseudonymisiert) → Ergebnis für Text, structuredContent und Ansicht. */
function aufbereiten(roh, opt) {
  opt = opt || {};
  const r = roh && typeof roh === 'object' ? roh : {};
  const heute = opt.heute || heuteBerlin();
  const tag = tagVon(r.tag) || opt.tag || heute;
  const morgen = plusTage(tag, 1);
  const verfuegbar = Array.isArray(opt.werkzeuge) ? opt.werkzeuge : [];

  const termine = (Array.isArray(r.termine) ? r.termine : []).filter((t) => t && typeof t === 'object').slice(0, 200).map((t) => ({
    nr: _txt(t.nr, 12), id: t.id != null ? String(t.id).slice(0, 120) : null, titel: _txt(t.titel, 300) || '(ohne Titel)',
    start: _txt(t.start, 40), ende: _txt(t.ende, 40), ganztag: t.ganztag === true, kalender: _txt(t.kalender, 80), bereich: _txt(t.bereich, 80),
    ort: _txt(t.ort, 200), hub: t.hub == null ? null : t.hub, verschiebbar: t.hub === true, status: _txt(t.status, 30), grund: _txt(t.grund, 300), notiz: _txt(t.notiz, 2000),
    zeit_text: t.ganztag === true ? 'ganztägig' : [uhrzeit(t.start), uhrzeit(t.ende)].filter(Boolean).join(' bis ') || null,
    ueberschneidung: false, ueberschneidet: [] }));
  /* Überschneidungen: nur Termine mit Uhrzeit, die nicht abgesagt sind (status nicht oder verschoben) */
  const zeitlich = termine.filter((t) => !t.ganztag && t.status !== 'nicht' && t.status !== 'verschoben')
    .map((t) => ({ t: t, a: minuten(t.start, tag), b: minuten(t.ende, tag) })).filter((x) => x.a != null);
  zeitlich.forEach((x) => { if (x.b == null || x.b <= x.a) x.b = x.a + 1; });
  for (let i = 0; i < zeitlich.length; i++) {
    for (let j = i + 1; j < zeitlich.length; j++) {
      const x = zeitlich[i], y = zeitlich[j];
      if (x.a < y.b && y.a < x.b) {
        x.t.ueberschneidung = true; y.t.ueberschneidung = true;
        if (y.t.nr && x.t.ueberschneidet.indexOf(y.t.nr) < 0) x.t.ueberschneidet.push(y.t.nr);
        if (x.t.nr && y.t.ueberschneidet.indexOf(x.t.nr) < 0) y.t.ueberschneidet.push(x.t.nr);
      }
    }
  }
  termine.sort((x, y) => (x.ganztag === y.ganztag ? (minuten(x.start, tag) || 0) - (minuten(y.start, tag) || 0) : (x.ganztag ? -1 : 1)));

  const aufgaben = (Array.isArray(r.aufgaben) ? r.aufgaben : []).filter((a) => a && typeof a === 'object').slice(0, 300).map((a) => {
    const f = tagVon(a.faellig);
    const erledigt = a.status === 'erledigt';
    let gruppe;
    if (erledigt) gruppe = 'erledigt';
    else if (a.ueberfaellig === true || (f && f < tag)) gruppe = 'ueberfaellig';
    else if (f === tag) gruppe = 'heute';
    else if (f === morgen) gruppe = 'morgen';
    else gruppe = 'spaeter';
    return { nr: _txt(a.nr, 12), id: a.id != null ? String(a.id).slice(0, 120) : null, titel: _txt(a.titel, 300) || '(ohne Titel)',
      faellig: _txt(a.faellig, 40), faellig_text: f ? tagText(f) : null, status: _txt(a.status, 30), bereich: _txt(a.bereich, 80),
      notiz: _txt(a.notiz, 2000), vorgang: a.vorgang == null ? null : (typeof a.vorgang === 'object' ? a.vorgang : _txt(a.vorgang, 200)),
      ueberfaellig: gruppe === 'ueberfaellig', gruppe: gruppe };
  });
  const RANG = { ueberfaellig: 0, heute: 1, morgen: 2, spaeter: 3, erledigt: 4 };
  aufgaben.sort((x, y) => (RANG[x.gruppe] - RANG[y.gruppe]) || String(x.faellig || '9999').localeCompare(String(y.faellig || '9999')));

  const gruppen = { ueberfaellig: 0, heute: 0, morgen: 0, spaeter: 0, erledigt: 0 };
  aufgaben.forEach((a) => { gruppen[a.gruppe]++; });
  const offen = aufgaben.length - gruppen.erledigt;
  const aktiveTermine = termine.filter((t) => t.status !== 'nicht' && t.status !== 'verschoben' && t.status !== 'abgesagt');
  const anzahl = { termine: termine.length, termine_aktiv: aktiveTermine.length, aufgaben: aufgaben.length, aufgaben_offen: offen,
    ueberfaellig: gruppen.ueberfaellig, ueberschneidungen: termine.filter((t) => t.ueberschneidung).length };

  const aktionen = {};
  Object.keys(AKTIONEN).forEach((k) => { if (verfuegbar.indexOf(AKTIONEN[k]) >= 0) aktionen[k] = 'hub_' + AKTIONEN[k]; });

  const erg = { ok: true, art: 'tagesplan', tag: tag, tag_text: tagText(tag), ist_heute: tag === heute, heute: heute, morgen: morgen,
    spaeter_ab: plusTage(tag, 7), produkt: opt.produkt || 'Hub', termine: termine, aufgaben: aufgaben, gruppen: gruppen, anzahl: anzahl, aktionen: aktionen };
  erg.so_sagen = soSagen(erg);
  erg.hinweis = 'Tagesplan aus dem Hub. Die nr (T1, A1) gelten für die hub_-Werkzeuge, solange keine andere Liste des Hubs geholt wurde, '
    + 'sonst zuerst tagesplan neu aufrufen. Ändern nur auf Wunsch des Nutzers. Neue Uhrzeit nur für Termine mit verschiebbar true (hub_termin_verschieben), '
    + 'meldet der Hub konflikte, erst den Nutzer fragen und dann mit trotzdem true senden. Löschen in zwei Schritten: hub_loeschen, dann nach dem Ja '
    + 'hub_loeschen_bestaetigen und danach genau den naechster_aufruf. Platzhalter wie [Name 1] unverändert weiterverwenden.';
  return erg;
}

/* ── so_sagen (sprechbar, ohne Gedankenstrich und Semikolon) ───────────── */
function _anzahlWort(n, eins, viele) { return n === 1 ? eins : n + ' ' + viele; }
function soSagen(e) {
  const wann = e.ist_heute ? 'Heute' : (e.tag === plusTage(e.heute, 1) ? 'Morgen' : 'Am ' + e.tag_text);
  const t = e.anzahl.termine_aktiv, a = e.anzahl.aufgaben_offen, u = e.anzahl.ueberfaellig;
  if (!t && !a) return wann + ' hast du keine Termine und keine offenen Aufgaben.';
  const teile = [];
  teile.push(t ? _anzahlWort(t, 'einen Termin', 'Termine') : 'keine Termine');
  teile.push(a ? _anzahlWort(a, 'eine Aufgabe', 'Aufgaben') : 'keine offenen Aufgaben');
  let s = wann + ' hast du ' + teile.join(' und ');
  if (u) s += ', ' + (u === 1 ? 'eine' : String(u)) + ' überfällig';
  s += '.';
  const erster = e.termine.find((x) => !x.ganztag && x.status !== 'nicht' && x.status !== 'verschoben' && uhrzeit(x.start));
  if (erster) s += ' Der erste Termin beginnt um ' + uhrzeit(erster.start) + ' Uhr.';
  if (e.anzahl.ueberschneidungen) s += ' ' + (e.anzahl.ueberschneidungen === 2 ? 'Zwei Termine überschneiden sich.' : e.anzahl.ueberschneidungen + ' Termine überschneiden sich.');
  return s;
}

/* ── Markdown (Rückfall ohne Ansicht) ─────────────────────────────────── */
function _zelle(v) { return v == null || v === '' ? '' : String(v).replace(/\|/g, '/').replace(/\s*\n+\s*/g, ' ').slice(0, 160); }
const STATUS_TEXT = { erledigt: 'erledigt', nicht: 'nicht stattgefunden', verschoben: 'verschoben', offen: 'offen' };
const GRUPPE_TEXT = { ueberfaellig: 'überfällig', heute: 'heute', morgen: 'morgen', spaeter: 'später', erledigt: 'erledigt' };
function markdown(e) {
  if (!e || e.art !== 'tagesplan' || !e.ok) return (e && e.hinweis) || '';
  let s = '**Tagesplan ' + e.tag_text + '** (' + e.produkt + ')\n\n' + e.so_sagen + '\n\n';
  s += '**Termine**\n\n';
  if (e.termine.length) {
    s += '| Nr | Zeit | Titel | Kalender | Ort | Status |\n|---|---|---|---|---|---|\n'
      + e.termine.map((t) => '| ' + [t.nr, t.zeit_text, t.titel + (t.ueberschneidung ? ' (Überschneidung mit ' + t.ueberschneidet.join(', ') + ')' : ''),
        t.kalender || t.bereich, t.ort, (STATUS_TEXT[t.status] || t.status || '') + (t.grund ? ', Grund: ' + t.grund : '')].map(_zelle).join(' | ') + ' |').join('\n') + '\n\n';
  } else s += 'Keine Termine.\n\n';
  s += '**Aufgaben**\n\n';
  if (e.aufgaben.length) {
    s += '| Nr | Fällig | Titel | Bereich | Stand |\n|---|---|---|---|---|\n'
      + e.aufgaben.map((a) => '| ' + [a.nr, a.faellig_text, a.titel + (a.notiz ? ' (Notiz: ' + a.notiz + ')' : ''), a.bereich, GRUPPE_TEXT[a.gruppe]].map(_zelle).join(' | ') + ' |').join('\n') + '\n\n';
  } else s += 'Keine Aufgaben.\n\n';
  const akt = Object.keys(e.aktionen || {}).map((k) => e.aktionen[k]);
  if (akt.length) s += 'Aktionen mit der nr aus dieser Liste: ' + akt.join(', ') + '.';
  return s.trim();
}

/** Antwort für tools/call (Markdown + JSON, structuredContent). */
function antwort(e) {
  let json;
  try { json = JSON.stringify(e); } catch (x) { json = '{}'; }
  if (json.length > 60000) json = json.slice(0, 60000) + ' … (gekürzt)';
  return { content: [{ type: 'text', text: markdown(e) || e.hinweis || '' }, { type: 'text', text: json }], structuredContent: e, isError: false };
}

/** Hinweis ohne Hub (nicht verknüpft, ausgefallen, kein tagesliste) – als Ergebnis, das auch die Ansicht zeigt. */
function hinweisErgebnis(grund, text) {
  const e = { ok: false, art: 'tagesplan', grund: grund, hinweis: text, so_sagen: text,
    naechster_schritt: grund === 'nicht_verknuepft' || grund === 'aus' ? { werkzeug: 'integration_einrichten', arguments: { art: 'makler_hub' } } : undefined };
  return { content: [{ type: 'text', text: text }, { type: 'text', text: JSON.stringify(e) }], structuredContent: e, isError: false };
}

const TEXT = {
  aus: 'Der Tagesplan kommt aus dem Hub, und die Anbindung an den Hub ist auf diesem Server nicht eingerichtet. Wie der Hub verbunden wird, zeigt integration_einrichten (art makler_hub).',
  nicht_verknuepft: 'Dein DealPilot-Konto ist mit keinem Hub verknüpft, deshalb gibt es keinen Tagesplan. Verbinden geht mit integration_einrichten (art makler_hub): '
    + 'im Hub „Mit DealPilot anmelden“ mit dem Inhaberkonto, danach Claude neu laden.',
  plan: 'Die Hub-Werkzeuge und damit der Tagesplan sind für dieses DealPilot-Paket hier nicht freigeschaltet.',
  fehler: 'Der Hub antwortet gerade nicht, der Tagesplan fehlt deshalb vorübergehend. Bitte gleich noch einmal versuchen.',
  ohne_liste: 'Dein Hub bietet für dein Konto keine Tagesliste an. Termine und Aufgaben gibt es dort über die hub_-Werkzeuge, soweit dein Abo sie enthält.',
  kaputt: 'Der Hub hat keine lesbare Tagesliste geliefert. Nichts wurde geändert.'
};

/** Strukturierte Daten aus einer Hub-Antwort: structuredContent, sonst das erste JSON im Text. */
function hubDaten(r) {
  if (r && r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent;
  const t = r && Array.isArray(r.content) ? r.content.filter((c) => c && c.type === 'text' && typeof c.text === 'string') : [];
  for (const c of t) { const s = c.text.trim(); if (s[0] === '{') { try { return JSON.parse(s); } catch (e) { /* weiter */ } } }
  return null;
}

module.exports = { NAME, HUB_LISTE, UI_URI, UI_MIME, AKTIONEN, PARAMETER, AUSGABE, RESSOURCE, TEXT, eintrag, uiHtml, ressourceLesen,
  aufbereiten, soSagen, markdown, antwort, hinweisErgebnis, hubDaten, heuteBerlin, plusTage, tagText };
