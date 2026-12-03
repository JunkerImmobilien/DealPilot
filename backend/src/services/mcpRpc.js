'use strict';
/* services/mcpRpc.js — v5860 · DealPilot für Claude: JSON-RPC 2.0 des MCP-Servers (ohne Express, damit
   tools/mcp-pruefen.mjs es ohne Server prüfen kann). Gerufen von routes/mcpServer.js POST /mcp. */
const zugang = require('./mcpZugang');
const werkzeuge = require('./mcpWerkzeuge');

const VERSIONEN = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_VERSION = '5860';

const ANLEITUNG = 'DealPilot ist die Software für Immobilieninvestoren (Kennzahlen, Deal-Score, Steuer, Marktbericht). '
  + 'Regeln: (1) Zahlen nur aus den Werkzeugen, nie schätzen. Score-Stufen wörtlich (Sehr gut, Gut, Solide, Schwach, Kritisch). '
  + '(2) Objekte zuerst mit objekte_liste finden, danach mit der id arbeiten. '
  + '(3) Schreibende Werkzeuge nur auf ausdrücklichen Wunsch des Nutzers. Löschen gibt es hier nicht. '
  + '(4) Marktbericht und Marktpreisindikation kosten Kontingent: erst marktbericht_preis bzw. marktpreis_ohne_objekt, '
  + 'Preis nennen, Ja des Nutzers abwarten, dann das Abruf-Werkzeug mit bestaetigt:true. '
  + '(5) PDFs mit pdf_erstellen, der Link gilt 15 Minuten. (6) Keine Steuer- oder Rechtsberatung. Annahmen nennen. '
  + '(7) Keine Datenquellen oder Anbieter nach außen nennen, die ein Werkzeug nicht ausdrücklich zum Nennen liefert.';

function fehler(id, code, text) { return { jsonrpc: '2.0', id: id == null ? null : id, error: { code: code, message: text } }; }

/** Eine Nachricht bearbeiten. z = Zugang (mcpZugang.pruefen), b = öffentliche Basisadresse. null = keine Antwort (Hinweis). */
async function bearbeiten(msg, z, b) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fehler(msg && msg.id, -32600, 'Invalid Request');
  const id = msg.id;
  const istHinweis = id === undefined;
  const p = msg.params || {};
  switch (msg.method) {
    case 'initialize': {
      const v = VERSIONEN.indexOf(p.protocolVersion) >= 0 ? p.protocolVersion : VERSIONEN[0];
      return { jsonrpc: '2.0', id: id, result: { protocolVersion: v, capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'dealpilot', title: 'DealPilot', version: SERVER_VERSION }, instructions: ANLEITUNG } };
    }
    case 'ping': return istHinweis ? null : { jsonrpc: '2.0', id: id, result: {} };
    case 'tools/list': return { jsonrpc: '2.0', id: id, result: { tools: werkzeuge.liste() } };
    case 'resources/list': return { jsonrpc: '2.0', id: id, result: { resources: [] } };
    case 'resources/templates/list': return { jsonrpc: '2.0', id: id, result: { resourceTemplates: [] } };
    case 'prompts/list': return { jsonrpc: '2.0', id: id, result: { prompts: [] } };
    case 'tools/call': {
      const name = String(p.name || '');
      const t0 = Date.now();
      const ki = require('./kiVerbrauch');
      let r;
      try {
        r = await ki.mitKontext({ userId: z.user_id, endpunkt: 'mcp' }, () => werkzeuge.aufrufen(z, name, p.arguments || {}, b));
      } catch (e) {
        r = { fehler: true, ergebnis: { fehler: String((e && e.message) || e).slice(0, 300) } };
      }
      zugang.protokoll(z.user_id, z.zugang_id, name, !r.fehler && !(r.ergebnis && r.ergebnis.ok === false), Date.now() - t0);
      if (r.ctx) { try { await zugang.zustandSpeichern(z.zugang_id, werkzeuge.zustandAus(r.ctx)); } catch (e) { /* Zustand ist Komfort */ } }
      let text;
      try { text = JSON.stringify(r.ergebnis == null ? {} : r.ergebnis, null, 1); } catch (e) { text = String(r.ergebnis); }
      if (text.length > 90000) text = text.slice(0, 90000) + '\n… (gekürzt)';
      return { jsonrpc: '2.0', id: id, result: { content: [{ type: 'text', text: text }], isError: !!r.fehler } };
    }
    default:
      if (istHinweis || msg.method.indexOf('notifications/') === 0) return null;
      return fehler(id, -32601, 'Method not found: ' + msg.method);
  }
}

module.exports = { bearbeiten, fehler, VERSIONEN, SERVER_VERSION, ANLEITUNG };
