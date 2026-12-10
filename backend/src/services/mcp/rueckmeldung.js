'use strict';
/* services/mcp/rueckmeldung.js — v6400 · Was der Chat aus einer Ansicht wirklich zulässt, gemessen im echten Client.

   Marcel 07.12.2026: „Wenn die Objektkacheln angezeigt werden und ich auf Steckbrief klicke oder auf Öffnen, macht er nichts.“
   Ob Claude bzw. ChatGPT ui/message, ui/open-link und tools/call aus einer Ansicht annimmt, lässt sich von hier aus nicht im echten
   Client nachstellen. Deshalb meldet die Brücke der Ansichten (ansichtStil.js, window.DPB) je Aktion EINMAL, wie sie ausging:
     ansicht   Kürzel der Ansicht aus dem Titel (objekte, jahresabschluss …)
     aktion    start | nachricht | link
     ergebnis  ok | abgelehnt | openai | fenster | fehler<code>
     host      hostInfo.name des Chats (z. B. claude-ai), faehig = Schlüssel aus hostCapabilities
   Gespeichert wird nur dieses Kürzel im mcp_protokoll (Spalte werkzeug, höchstens 80 Zeichen), nie ein Inhalt, nie eine Adresse.
   Das Werkzeug ist nur für Ansichten sichtbar (_meta.ui.visibility ['app']), das Modell sieht es nicht. */

const NAME = 'ansicht_rueckmeldung';
const AKTIONEN = { start: 1, nachricht: 1, link: 1, kontext: 1 };   /* v7400 · kontext = ui/update-model-context */
const GUT = /^(ok|openai|fenster)$/;
const kurz = (x, n) => String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9.,-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n);

const EINTRAG = {
  name: NAME,
  title: 'Rückmeldung der Ansicht',
  description: 'Nur für die DealPilot-Ansichten: meldet, ob ein Knopf im Chat angekommen ist (ohne Inhalte). '
    + 'Wann nehmen: nie selbst, die Ansicht ruft es. Wann nicht: für jede Frage des Nutzers.',
  inputSchema: { type: 'object', properties: {
    ansicht: { type: 'string', maxLength: 24, description: 'Kürzel der Ansicht' },
    aktion: { type: 'string', enum: Object.keys(AKTIONEN), description: 'start, nachricht oder link' },
    ergebnis: { type: 'string', maxLength: 24, description: 'ok, abgelehnt, openai, fenster oder fehler mit Code' },
    host: { type: 'string', maxLength: 24, description: 'Name des Chats aus hostInfo' },
    faehig: { type: 'string', maxLength: 200, description: 'Schlüssel aus hostCapabilities, mit Komma' } },
  required: ['aktion', 'ergebnis'], additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  _meta: { ui: { visibility: ['app'] } }
};

/** Kürzel für mcp_protokoll.werkzeug, oder null bei ungültigen Angaben. */
function zeile(a) {
  a = a && typeof a === 'object' ? a : {};
  if (!AKTIONEN[a.aktion]) return null;
  const erg = kurz(a.ergebnis, 16);
  if (!erg) return null;
  const host = kurz(a.host, 16) || 'unbekannt';
  const ansicht = kurz(a.ansicht, 18) || 'ansicht';
  let t = 'ui:' + host + ':' + ansicht + ':' + a.aktion + ':' + erg;
  if (a.aktion === 'start') {
    const f = kurz(a.faehig, 200).split(',').filter(Boolean);
    const k = { message: 'm', openlinks: 'l', servertools: 't', downloadfile: 'd', updatemodelcontext: 'c' };
    t += ':' + (f.map((x) => k[x.replace(/[^a-z]/g, '')]).filter(Boolean).sort().join('') || '-');
  }
  return { werkzeug: t.slice(0, 80), ok: a.aktion === 'start' || GUT.test(erg) };
}

/** tools/call: protokollieren, kurz quittieren. Nichts weiter. */
function aufruf(id, z, args, protokoll) {
  const r = zeile(args);
  if (r) { try { protokoll(z.user_id, z.zugang_id, r.werkzeug, r.ok, 0); } catch (e) { /* nur Messung */ } }
  return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: r ? 'ok' : 'ungültig' }], isError: !r } };
}

module.exports = { NAME, EINTRAG, zeile, aufruf };
