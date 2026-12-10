'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/eingabe.js — v6240 · Ansicht und Text für geführte Eingabe, Mietleiter und ImmoMetrica
 *
 * Marcel 06.12.2026: „Haben wir die geführte Eingabe auch über den MCP abgebildet? Gerne auch visuell. Auch Mietpotenzial und
 * Mieterhöhung muss rein. Wichtig ist auch, dass wir ImmoMetrica abfragen können …“
 *
 * Eine Ansicht ui://dealpilot/eingabe-v6240.html (ui/eingabe.html) für drei Arten, jede auch als Text (Markdown) für Clients ohne
 * Ansicht:
 *   art 'gefuehrt'     objekt_gefuehrt (services/mcp/gefuehrt.js): Fortschritt je Schritt, fehlende Pflichtschritte, aktuelle Fragen,
 *                      Kennzahlen mit Score-Stufe nach dem Rechnen, Rückfrage zum Speichern
 *   art 'mietleiter'   mieterhoehung_berechnen (services/mcp/mieterhoehung.js): Ist → zulässig → Ziel je Wohnung
 *   art 'immometrica'  immometrica_angebote, immometrica_kontingent (services/mcp/immometrica.js): Angebote, Kontingent, Rückfrage
 * Keine eigene Rechnung. Texte für den Nutzer ohne Gedankenstrich und Semikolon.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/eingabe-v7430.html';   /* v7430 · Weiter als Knopf statt Absenden (Sandbox ohne allow-forms) */   /* v7140 · Alle grob einschätzen */
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'eingabe.html');
const WERKZEUGE_MIT_ANSICHT = ['objekt_gefuehrt', 'mieterhoehung_berechnen', 'immometrica_angebote', 'immometrica_kontingent'];
const ARTEN = { gefuehrt: true, mietleiter: true, immometrica: true };

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-eingabe', title: 'DealPilot Eingabe, Mietleiter, ImmoMetrica', mimeType: UI_MIME,
  description: 'Geführte Objekterfassung mit Fortschritt, Mietleiter (Ist, zulässig, Ziel) und ImmoMetrica-Angebote mit Kontingent (MCP App).' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/** Gehört das Ergebnis (auch eine Rückfrage des Tors mit vorschau.ergebnis) zu dieser Ansicht? */
function art(e) {
  if (!e || typeof e !== 'object') return null;
  if (ARTEN[e.art]) return e.art;
  const v = e.vorschau && e.vorschau.ergebnis;
  return v && ARTEN[v.art] ? v.art : null;
}

const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(kopf, zeilen) { return '| ' + kopf.map(zelle).join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function eur(x) { return x == null || !Number.isFinite(Number(x)) ? 'nicht hinterlegt' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'; }
function de(x, st) { return x == null || !Number.isFinite(Number(x)) ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: st || 0, maximumFractionDigits: st == null ? 2 : st }); }
function mmjj(ym) { return /^\d{4}-\d{2}/.test(ym || '') ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : ''; }
const STAND = { fertig: 'erledigt', offen: 'offen', uebersprungen: 'übersprungen' };

function gefuehrtMd(e) {
  const t = ['## Objekt geführt erfassen' + (e.objektnummer ? ' (Nr. ' + e.objektnummer + ')' : (e.neu ? ' (neues Objekt' + (e.nutzung === 'eigen' ? ', selbst genutzt' : '') + ')' : ''))];   /* v6370 · nutzung */
  const f = e.fortschritt || {};
  t.push('**Fortschritt:** ' + (f.fertig || 0) + ' von ' + (f.bloecke || 0) + ' Schritten' + (f.uebersprungen ? ', ' + f.uebersprungen + ' übersprungen' : '')
    + (e.pflicht_erfasst ? '. Alle Pflichtschritte sind erfasst.' : '. Es fehlen noch Pflichtschritte.'));
  if (e.fehlende_pflicht && e.fehlende_pflicht.length) t.push('**Fehlt noch (Pflicht):** ' + e.fehlende_pflicht.map((x) => x.frage || x.schritt).join(', '));
  if (e.abgewiesen && e.abgewiesen.length) t.push('**Nicht übernommen:**\n' + e.abgewiesen.map((x) => '- ' + x.feld + ' („' + x.gesagt + '“): ' + x.grund + (x.erlaubte_werte ? ' (erlaubt: ' + x.erlaubte_werte.join(', ') + ')' : '')).join('\n'));
  if (e.schritt) {
    const s = e.schritt;
    t.push('### Nächster Schritt' + (s.pflicht ? ' (Pflicht)' : '') + ': ' + (s.frage || s.schritt));
    t.push(tab(['Feld', 'Angabe', 'Einheit', 'steht auf', 'Vorgabe bzw. Vorschlag'], (s.fragen || []).map((q) => [q.feld, q.bezeichnung, q.einheit + (q.erlaubte_werte ? ': ' + q.erlaubte_werte.map((w) => w.text || w.wert).join(', ') : ''),
      q.steht_auf != null ? q.steht_auf : '', q.vorgabe_aus_profil != null ? q.vorgabe_aus_profil + ' (Profil)' : (q.vorschlag ? (q.vorschlag.wert != null ? q.vorschlag.wert : JSON.stringify(q.vorschlag)) : '')])));
    if (s.vorbelegt) t.push(s.vorbelegt);
    if (s.nur_in_der_app) t.push(s.nur_in_der_app);
  }
  const k = e.kennzahlen;
  if (k && k.gerechnet) {
    t.push('### Kennzahlen' + (k.gespeichert === false ? ' (Vorschau, noch nicht gespeichert)' : ''));
    t.push(tab(['Kennzahl', 'Wert'], [['Deal-Score', k.score != null ? Math.round(k.score) + (k.stufe_wort ? ' ' + k.stufe_wort : '') : 'nicht gerechnet'],
      ['Bruttorendite', k.bruttorendite_pct != null ? de(k.bruttorendite_pct) + ' %' : ''], ['Nettorendite', k.nettorendite_pct != null ? de(k.nettorendite_pct) + ' %' : ''],
      ['Cashflow vor Steuer', k.cashflow_vor_steuer_monat != null ? eur(k.cashflow_vor_steuer_monat) + ' im Monat' : ''], ['DSCR', k.dscr != null ? de(k.dscr) : ''],
      ['Gesamtinvestition', k.gesamtinvest_eur != null ? eur(k.gesamtinvest_eur) : '']]));
    if (k.fehlt_fuer_score) t.push('Für den Score fehlt: ' + k.fehlt_fuer_score.join(', '));
  }
  if (e.bestaetigung_noetig && e.frage) t.push('**Rückfrage zum Speichern:** ' + e.frage);
  if (e.link) t.push('[In DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}

function mietleiterMd(e) {
  const t = ['## Mietleiter ' + (e.adresse || '') + (e.objektnummer ? ' (Nr. ' + e.objektnummer + ')' : '')];
  t.push(tab(['Wohnung', 'heute', 'zulässig (§ 558)', 'Termin', 'Ziel', 'Grundlage'], (e.wohnungen || []).map((w) => [
    w.nr ? 'Whg ' + w.nr + (w.lage ? ' (' + w.lage + ')' : '') : 'Objekt',
    w.status === 'leer' ? 'leer' : eur(w.ist_monat),
    w.zulaessig && w.zulaessig.monat != null ? eur(w.zulaessig.monat) + (w.zulaessig.plus_monat > 0 ? ' (+' + eur(w.zulaessig.plus_monat) + ')' : '') : '',
    w.zulaessig && w.zulaessig.termin_text ? w.zulaessig.termin_text : '',
    w.ziel ? eur(w.ziel.monat) : '',
    (w.zulaessig && w.zulaessig.text ? w.zulaessig.text : '')])));
  const s = e.summe || {};
  t.push('**Summe im Monat:** heute ' + eur(s.ist_monat) + ', zulässig ' + eur(s.zulaessig_monat) + ' (+' + eur(s.plus_zulaessig_monat) + ', im Jahr +' + eur(s.plus_zulaessig_jahr) + '), Ziel ' + eur(s.ziel_monat) + '.');
  const w0 = (e.wohnungen || [])[0];
  if (w0) t.push('Vergleichsmiete: ' + (w0.vergleichsmiete && w0.vergleichsmiete.qm ? de(w0.vergleichsmiete.qm) + ' €/m² (' + w0.vergleichsmiete.herkunft + ')' : 'nicht ermittelt')
    + '. ' + (w0.kappung ? w0.kappung.text : '') + ' ' + (w0.mietpreisbremse && w0.mietpreisbremse.text ? w0.mietpreisbremse.text + '.' : ''));
  if (e.hochrechnung) t.push('_' + e.hochrechnung + '_');   /* v6450 */
  if (e.app_stand && e.app_stand.stand) t.push('In der App gespeichert (Stand ' + e.app_stand.stand + '): ' + e.app_stand.wohnungen.map((w) => (w.nr ? 'Whg ' + w.nr + ' ' : '') + 'Soll ' + eur(w.soll)).join(', ') + '.');
  t.push('Orientierung, keine Rechtsberatung. Das Erhöhungsverlangen schreibt der Nutzer selbst (Textform, Begründung z. B. Mietspiegel).');
  if (e.link) t.push('[Reiter Miete öffnen](' + e.link + ')');
  return t.join('\n\n');
}

function kontingentZeile(k) {
  if (!k) return '';
  return 'ImmoMetrica-Kontingent: ' + (k.genutzt != null ? de(k.genutzt) + ' von ' + de(k.limit) + ' genutzt' : 'Stand in diesem Monat unbekannt')
    + ', Grenze ' + de(k.grenze_gesamt) + ' (95 %). Über Claude und ChatGPT ' + de(k.connector_genutzt) + ' von höchstens ' + de(k.deckel_connector) + '.';
}
function immometricaMd(e0) {
  const v = e0.vorschau && e0.vorschau.ergebnis && e0.vorschau.ergebnis.art === 'immometrica' ? e0.vorschau.ergebnis : null;
  const e = v || e0;
  if (v || e.ansicht === 'rueckfrage') {
    return '## ImmoMetrica: Rückfrage zum Kontingent\n\n' + (e0.frage || e.bestaetigungsfrage || e.kontingent_text || '') + '\n\n' + kontingentZeile(e.kontingent)
      + (e0.naechster_aufruf ? '\n\nNICHTS abgerufen. Erst nach dem Ja des Nutzers genau naechster_aufruf senden.' : (e.hinweis ? '\n\n' + e.hinweis : ''));
  }
  if (e.ansicht === 'gesperrt') return '## ImmoMetrica\n\n' + (e.hinweis || '') + (e.kontingent ? '\n\n' + kontingentZeile(e.kontingent) : '');
  if (e.ansicht === 'kontingent') return '## ImmoMetrica-Kontingent\n\n' + (e.kontingent_text || '') + '\n\n' + (e.kontingent ? kontingentZeile(e.kontingent) : '') + '\n\n' + (e.hinweis || '');
  if (e.ansicht === 'angebot' && e.angebot) {
    const a = e.angebot;
    return '## ' + (a.titel || 'Angebot ' + a.angebot_id) + '\n\n' + tab(['Angabe', 'Wert'], [['Anschrift', a.adresse || ''], ['Objektart', a.objektart || ''], ['Kaufpreis', eur(a.kaufpreis_eur)],
      ['Wohnfläche', a.wohnflaeche_m2 ? de(a.wohnflaeche_m2) + ' m²' : ''], ['Kaltmiete', a.kaltmiete_monat_eur ? eur(a.kaltmiete_monat_eur) + ' im Monat' : ''],
      ['Bruttorendite', a.bruttorendite_pct != null ? de(a.bruttorendite_pct) + ' %' : ''], ['Baujahr', a.baujahr || ''], ['Zustand', a.zustand || ''], ['Energieklasse', a.energieklasse || ''],
      ['in DealPilot', a.in_dealpilot ? 'ja, Objekt ' + (a.in_dealpilot.objektnummer || a.in_dealpilot.id) : 'nein']])
      + (a.link_angebot ? '\n\n[Inserat öffnen](' + a.link_angebot + ')' : '') + '\n\nAus DealPilot (24 Stunden), kein neuer Abruf.';
  }
  const t = ['## ImmoMetrica: ' + (e.suche_name || 'Suche ' + e.suche_id) + (e.insgesamt != null ? ' (' + de(e.insgesamt) + ' Treffer)' : '')];
  t.push(tab(['Id', 'Angebot', 'Kaufpreis', 'm²', 'Miete', 'Rendite', 'in DP', 'Link'], (e.treffer || []).map((x) => [x.angebot_id, (x.titel || '') + (x.adresse ? ', ' + x.adresse : ''),
    eur(x.kaufpreis_eur), x.wohnflaeche_m2 ? de(x.wohnflaeche_m2) : '', x.kaltmiete_monat_eur ? eur(x.kaltmiete_monat_eur) : '', x.bruttorendite_pct != null ? de(x.bruttorendite_pct) + ' %' : '',
    x.in_dealpilot ? 'ja' : '', x.link_angebot ? '[Inserat](' + x.link_angebot + ')' : ''])));
  if (e.treffer_weitere) t.push('Weitere ' + e.treffer_weitere + ' Angebote auf dieser Seite (max erhöhen).');
  t.push(e.kontingent_text || '');
  if (e.kontingent) t.push(kontingentZeile(e.kontingent));
  return t.filter(Boolean).join('\n\n');
}

function markdown(e) {
  const a = art(e);
  if (a === 'gefuehrt') return gefuehrtMd(e);
  if (a === 'mietleiter') return e.ok === false ? (e.hinweis || '') : mietleiterMd(e);
  if (a === 'immometrica') return immometricaMd(e);
  return (e && e.hinweis) || '';
}

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, uiHtml, art, markdown, gefuehrtMd, mietleiterMd, immometricaMd };
