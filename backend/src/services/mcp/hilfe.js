'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/hilfe.js — v6430 · hilfe_suchen im Connector: die ganze Hilfe, mit Ansicht „Hilfe“
 *
 * Marcel 07.12.2026: „Wenn du Fragen rund um die Immobilien hast, dass du ihn dann auch fragen kannst. Also dass auch die gesamte
 * Hilfe da mit drin ist und dass du auch von außerhalb noch Daten dazuholen kannst, wenn du das möchtest.“
 *
 * Ersetzt im Connector das hilfe_suchen des Bots (agentWerkzeuge.js, dort bleibt es für Telegram unverändert, mcpWerkzeuge.js
 * AUSGELASSEN). Gesucht wird in services/hilfeSuche.js: Hilfe, Fähigkeiten in Claude, Feld-Erklärungen, Schnellzugriffe,
 * Prozess-Atlas, Glossar und Fragen der Website, Videothek. Das Ergebnis trägt die Antwort mit Quelle, weitere Treffer, Videos
 * mit Kapitel, Abläufe, Sprünge in die App (zu=hilfe, zu=1&reiter, zu=atlas, js/sprung.js) und das Werkzeug, das die Zahl zum
 * eigenen Objekt liefert. Fragen nach aktuellen Daten von außen (Bauzinsen, Nachrichten) bekommen den Hinweis, dass Claude die
 * eigene Websuche ergänzen darf, gekennzeichnet als externe Quelle.
 *
 * Ansicht ui://dealpilot/hilfe-v6430.html (ui/hilfe.html, Kopf und Logo aus ansichtStil.js), Rückfall Markdown. Kostet nichts,
 * Stufe lesen, für jedes Konto (mcpRechte.js IMMER). Vorschau-Inhalte (Claude-Einträge, Ablauf „DealPilot für Claude“) nur mit
 * Freigabe, wie im Piloten. Kundentext ohne Gedankenstrich und Semikolon, keine Datenquellen-Namen.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');
const S = require('../hilfeSuche');

const UI_URI = 'ui://dealpilot/hilfe-v6430.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'hilfe.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-hilfe', title: 'DealPilot Hilfe', mimeType: UI_MIME,
  description: 'Antwort aus der Hilfe von DealPilot mit Quelle, Videos, Abläufen und Sprung in die App, im DealPilot-Design (MCP App).' };
const WERKZEUGE_MIT_ANSICHT = ['hilfe_suchen'];

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

const STANDARD = {
  frei: async (userId, schluessel) => {
    const s = new Set();
    for (const k of schluessel) { try { if (await require('../vorschau').darf({ id: userId }, k)) s.add(k); } catch (e) { /* gesperrt */ } }
    return s;
  },
  link: (ctx, werte) => require('./integrationen').appLink(ctx, werte)
};
let D = Object.assign({}, STANDARD);
function _setzeDeps(x) { D = Object.assign({}, STANDARD, x || {}); }

const HINWEIS = 'Antworte aus dieser Antwort und den weiteren Treffern, knapp und in eigenen Worten, und nenne die Quelle (Feld wo). '
  + 'Steht dort nichts Passendes, sag das ehrlich, nichts erfinden. Zeigt die Ansicht die Antwort, wiederhole sie nicht wörtlich. '
  + 'Für Zahlen zum eigenen Objekt nimm das Werkzeug unter werkzeug. Preise nur über pakete_und_preise.';
const HINWEIS_LEER = 'Dazu steht nichts in der Hilfe von DealPilot. Sag das ehrlich und erfinde keine Bedienung. Bei einer allgemeinen Fachfrage '
  + 'darfst du aus deinem Wissen antworten und sagst dazu, dass es nicht aus DealPilot stammt. Sonst nenne den Weg: in DealPilot F1 drücken (der Pilot).';

async function hilfe_suchen(ctx, args) {
  const frage = String((args && args.frage) || '').trim();
  if (!frage) return { ok: false, art: 'hilfe', frage: '', treffer: 0, hinweis: 'Welche Frage soll ich in der Hilfe suchen?' };
  const frei = await D.frei(ctx.userId, S.vorschauSchluessel());
  const e = S.suchen(frage, { frei: frei, link: (w) => D.link(ctx, w) });
  if (!e.ok) return e;
  if (!e.treffer) {
    return Object.assign(e, { hinweis: HINWEIS_LEER + (e.extern ? ' ' + e.extern.hinweis : ''),
      knoepfe: (e.knoepfe || []).concat([{ titel: 'Pilot in DealPilot öffnen', link: D.link(ctx, { zu: 'hilfe' }) }]) });
  }
  e.hinweis = HINWEIS + (e.extern ? ' ' + e.extern.hinweis : '');
  return e;
}

/* ── Markdown für Clients ohne Ansicht ── */
function art(e) { return e && typeof e === 'object' && e.art === 'hilfe' ? 'hilfe' : null; }
function kurz(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' …' : t; }
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Hilfe gefunden.';
  const t = ['## Hilfe: ' + e.frage];
  const a = e.antwort;
  if (a) {
    t.push('**' + a.titel + '** (' + a.quelle + (a.thema && a.thema !== a.quelle ? ', ' + a.thema : '') + ')\n\n' + kurz(a.text, 2500)
      + '\n\n' + a.wo + (a.link ? ' · [öffnen](' + a.link + ')' : '') + (a.app ? ' · [' + a.app.titel + '](' + a.app.link + ')' : ''));
    if (a.so_fragen) t.push('So fragen: „' + a.so_fragen + '“');
  } else {
    t.push('Dazu steht nichts in der Hilfe von DealPilot.');
  }
  if (e.weitere && e.weitere.length) t.push('**Weitere Treffer**\n' + e.weitere.map((x) => '- ' + x.titel + ' (' + x.quelle + (x.thema ? ', ' + x.thema : '') + '): ' + kurz(x.text, 220) + (x.link ? ' [öffnen](' + x.link + ')' : '')).join('\n'));
  if (e.glossar && e.glossar.length && !(a && a.id === 'glossar' && e.glossar.length === 1)) t.push('**Glossar**\n' + e.glossar.map((g) => '- [' + g.begriff + '](' + g.url + '): ' + kurz(g.text, 260)).join('\n'));
  if (e.website && e.website.length) t.push('**Fragen der Website**\n' + e.website.map((f) => '- [' + f.frage + '](' + f.url + '): ' + kurz(f.antwort, 260)).join('\n'));
  if (e.videos && e.videos.length) t.push('**Videos**\n' + e.videos.map((v) => '- [' + v.titel + (v.kapitel ? ', Kapitel ' + v.kapitel.titel : '') + '](' + v.url + ')').join('\n'));
  if (e.ablaeufe && e.ablaeufe.length) t.push('**Im Prozess-Atlas**\n' + e.ablaeufe.map((x) => '- ' + x.ablauf + ' › ' + x.station + ': ' + kurz(x.text, 200) + (x.link ? ' [zeigen](' + x.link + ')' : '')).join('\n'));
  if (e.werkzeug) t.push('**Für dein Objekt:** ' + e.werkzeug.name + ' liefert ' + e.werkzeug.wofuer + '.');
  if (e.extern) t.push('**Aktuelle Daten von außen:** ' + e.extern.hinweis);
  return t.join('\n\n');
}

const WERKZEUG = { name: 'hilfe_suchen', stufe: 'lesen', fn: hilfe_suchen, titel: 'Hilfe und Fachfragen',
  beschreibung: 'Durchsucht die ganze Hilfe von DealPilot: Hilfe-Themen, FAQ, Glossar und Kennzahlen der App, jede Feld-Erklärung, was in Claude geht, '
    + 'den Prozess-Atlas, das Glossar und die Fragen der Website und die Videothek. Gibt die passende Antwort mit Quelle, weitere Treffer, Lernvideos mit '
    + 'Kapitel, Abläufe und Sprünge an die Stelle in der App zurück, dazu das Werkzeug, das die Zahl zum eigenen Objekt liefert. Mit Ansicht. Kostet nichts. '
    + 'Wann nehmen: IMMER, BEVOR du eine Bedienfrage beantwortest („wie mache ich“, „wo finde ich“, „wo trage ich … ein“, „warum zeigt DealPilot …“), '
    + 'und bei Fachfragen rund um die Immobilie („Was ist der Liegenschaftszins?“, „Was bedeutet DSCR?“, „Wie funktioniert die Kappungsgrenze?“, '
    + 'AfA, Spekulationsfrist, 15-Prozent-Grenze, Restnutzungsdauer). Nie Menüs, Knöpfe oder Abläufe aus dem Gedächtnis beschreiben, die App ändert sich laufend. '
    + 'Wann nicht: für Zahlen eines Objekts (die Objekt-Werkzeuge, siehe werkzeug im Ergebnis), Preise (pakete_und_preise), Dienste verbinden (integration_einrichten). '
    + 'Bauzinsen führt DealPilot selbst (marktzinsen), das Netz nur zum Abgleich. Aktuelle Daten von außen, die DealPilot nicht führt (Leitzins, Nachrichten, neue Gesetze), '
    + 'darfst du mit deiner eigenen Websuche ergänzen, gekennzeichnet als externe Quelle mit Stand. Zahlen aus DealPilot bleiben maßgeblich.',   /* v6450 */
  parameter: { type: 'object', properties: { frage: { type: 'string', description: 'Die Frage des Nutzers, wörtlich' } },
    required: ['frage'], additionalProperties: false } };
const WERKZEUGE = [WERKZEUG];
function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { UI_URI, UI_MIME, RESSOURCE, WERKZEUGE_MIT_ANSICHT, WERKZEUG, WERKZEUGE, registrieren, uiHtml, art, markdown, hilfe_suchen, _setzeDeps };
