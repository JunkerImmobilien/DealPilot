'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/ressourcen.js — v5990 · DealPilot für Claude: Hilfe als MCP-Resources
 *
 * Marcels Auftrag zum Ausbau des Claude-Connectors, Abschnitt 12 („Hilfe“). Gerufen von services/mcpRpc.js bei
 * resources/list und resources/read. NICHTS ist hier abgeschrieben, alles kommt aus den vorhandenen Quellen:
 *
 *   dealpilot://hilfe/<thema>           jedes Thema des Hilfe-Fensters (help.js alleThemen, gespiegelt in
 *                                       generated/frontend-konstanten.json daten.hilfe). Themen mit vorschau nur für
 *                                       Konten, die die Vorschau-Funktion frei haben (wie hilfe_suchen und das
 *                                       Hilfe-Fenster), bei list UND bei read neu entschieden.
 *   dealpilot://kennzahlen/<abschnitt>  jede Erklärung im Thema „Kennzahlen verstehen“ einzeln (Rendite, DSCR, LTV,
 *                                       Cashflow, Score …), damit Claude genau die eine Erklärung lesen kann.
 *   dealpilot://kennzahlen/score-stufen die Score-Stufen aus dem Rechenkern (generated/rechenkerne/score-tiers.js,
 *                                       derselbe Kern wie die App, Grenzen 85/70/50/35).
 *   dealpilot://fragen/website          die sichtbaren Fragen der Landing (frontend/landing/fragen.html, gespiegelt
 *                                       in daten.landing_fragen von tools/frontend-konstanten.mjs).
 *
 * Jede Ressource trägt den Link auf die passende Stelle in DealPilot (?zu=hilfe&thema=…, js/sprung.js) bzw. auf die
 * Seite der Website. Lesen ist kostenlos und braucht kein Paket (wie hilfe_suchen).
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');

const STANDARD = {
  konstanten: () => require(path.join(__dirname, '..', '..', 'generated', 'frontend-konstanten.json')),
  scoreTiers: () => require(path.join(__dirname, '..', '..', 'generated', 'rechenkerne', 'score-tiers.js')),
  /** Set der Vorschau-Schlüssel, die dieses Konto frei hat (nur die, an denen ein Hilfethema hängt) */
  frei: async (userId, schluessel) => {
    const s = new Set();
    for (const k of schluessel) { try { if (await require('../vorschau').darf({ id: userId }, k)) s.add(k); } catch (e) { /* gesperrt */ } }
    return s;
  }
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

const FRAGEN_SEITE = 'https://dealpilot.immo/fragen.html';
const MIME = 'text/markdown';

function slug(s) {
  return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x';
}
function _themen() { const k = deps().konstanten(); return (k && k.daten && Array.isArray(k.daten.hilfe)) ? k.daten.hilfe : []; }
function _fragen() { const k = deps().konstanten(); return (k && k.daten && Array.isArray(k.daten.landing_fragen)) ? k.daten.landing_fragen : []; }

function _link(ctx, werte) {
  return require('./integrationen').appLink(ctx, werte);
}

/** Alle Ressourcen dieses Kontos: [{ uri, name, title, description, mimeType, _text(), _link }] */
async function _alle(ctx) {
  const themen = _themen();
  const schl = [...new Set(themen.map((t) => t.vorschau).filter(Boolean))];
  const frei = await deps().frei(ctx.userId, schl);
  const out = [];
  for (const t of themen) {
    if (t.vorschau && !frei.has(t.vorschau)) continue;
    const link = _link(ctx, { zu: 'hilfe', thema: t.id });
    out.push({ uri: 'dealpilot://hilfe/' + t.id, name: 'hilfe-' + t.id, title: 'Hilfe: ' + t.titel,
      description: (t.beschreibung || t.titel) + ' (' + (t.abschnitte || []).length + ' Abschnitte aus dem Hilfe-Fenster der App)',
      link: link,
      text: () => '# ' + t.titel + '\n\n' + (t.beschreibung ? t.beschreibung + '\n\n' : '')
        + (t.abschnitte || []).map((a) => '## ' + a.h + '\n\n' + a.text).join('\n\n')
        + '\n\n---\nIn DealPilot: Hilfe › ' + t.titel + ' (' + link + ')' });
  }
  const kz = themen.find((t) => t.id === 'kennzahlen');
  if (kz) {
    const gesehen = new Set();
    for (const a of kz.abschnitte || []) {
      let s = slug(String(a.h).split(/[,(]/)[0]);
      while (gesehen.has(s)) s += '-2';
      gesehen.add(s);
      const link = _link(ctx, { zu: 'hilfe', thema: 'kennzahlen', abschnitt: a.h });
      out.push({ uri: 'dealpilot://kennzahlen/' + s, name: 'kennzahl-' + s, title: 'Kennzahl: ' + a.h,
        description: 'Erklärung aus der Hilfe der App, Thema Kennzahlen verstehen', link: link,
        text: () => '# ' + a.h + '\n\n' + a.text + '\n\n---\nIn DealPilot: Hilfe › ' + kz.titel + ' › ' + a.h + ' (' + link + ')' });
    }
  }
  let st = null; try { st = deps().scoreTiers(); } catch (e) { st = null; }
  if (st && typeof st.stufe === 'function') {
    const link = _link(ctx, { zu: 'hilfe', thema: 'kennzahlen' });
    out.push({ uri: 'dealpilot://kennzahlen/score-stufen', name: 'score-stufen', title: 'Score-Stufen',
      description: 'Die fünf Stufen des Deal-Scores mit ihren Grenzen, aus dem Rechenkern der App', link: link,
      text: () => {
        const g = [[st.TOP, 100], [st.GREEN, st.TOP - 1], [st.GOLD, st.GREEN - 1], [st.SCHWACH, st.GOLD - 1], [0, st.SCHWACH - 1]];
        return '# Score-Stufen des Deal-Scores (0 bis 100)\n\n| Score | Stufe |\n|---|---|\n'
          + g.map(([von, bis]) => '| ' + von + ' bis ' + bis + ' | ' + st.stufe(von).wort + ' |').join('\n')
          + '\n\nDie Wörter wörtlich übernehmen. Auf der Objektkarte in Versalien (' + g.map(([von]) => st.stufe(von).versal).join(', ') + ').'
          + '\n\n---\nQuelle: Rechenkern score-tiers.js der App. Erklärung in DealPilot: Hilfe › Kennzahlen verstehen (' + link + ')';
      } });
  }
  const fr = _fragen();
  if (fr.length) {
    out.push({ uri: 'dealpilot://fragen/website', name: 'fragen-website', title: 'Häufige Fragen (Website)',
      description: fr.length + ' Fragen und Antworten von dealpilot.immo/fragen.html (Preise, Testphase, Datenschutz, Bedienung)', link: FRAGEN_SEITE,
      text: () => '# Häufige Fragen zu DealPilot\n\n' + fr.map((q) => '## ' + q.frage + '\n\n' + q.antwort).join('\n\n')
        + '\n\n---\nAuf der Website: ' + FRAGEN_SEITE + '. Preise immer mit pakete_und_preise prüfen, die Website kann älter sein.' });
  }
  return out;
}

/** resources/list */
async function liste(ctx) {
  return (await _alle(ctx)).map((r) => ({ uri: r.uri, name: r.name, title: r.title, description: r.description, mimeType: MIME,
    _meta: { 'dealpilot/link': r.link } }));
}

/** resources/read → { contents } oder null (unbekannt bzw. für dieses Konto gesperrt) */
async function lesen(ctx, uri) {
  const r = (await _alle(ctx)).find((x) => x.uri === String(uri || ''));
  if (!r) return null;
  return { contents: [{ uri: r.uri, mimeType: MIME, text: r.text(), _meta: { 'dealpilot/link': r.link } }] };
}

module.exports = { liste, lesen, slug, FRAGEN_SEITE, _setzeDeps };
