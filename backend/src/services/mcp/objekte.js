'use strict';
/* services/mcp/objekte.js — v6390 · Objekte, Rangliste und Portfolio als Ansicht (MCP App).

   Marcel 07.12.2026: „Wäre auch cool, wenn wir bei der MCP-Geschichte viel visuell darstellen, auch das hier: ‚Welche Objekte
   habe ich in Musterstadt?‘ dann als Karten oder so.“

   Bis v6370 lieferten objekte_liste, objekte_rangliste und portfolio_lesen nur JSON als Text, Claude baute daraus eine Tabelle.
   Jetzt hängt an allen drei die Ansicht ui://dealpilot/objekte-v6390.html:
     · objekte_liste      → Karten je Objekt (Nummer, Anschrift, Art, Status, Kaufpreis, Fläche, Baujahr, Deal Score und
                            Investor Deal Score als Ring in den Stufenfarben, Foto nur wenn vorhanden), Suchwort aus der Frage
                            (Argument suche, agentWerkzeuge.objekte_liste) steht im Kopf, ab 9 Objekten kompaktes Raster
     · objekte_rangliste  → Rangliste mit Platz, Hauptwert groß, Nebenwerte klein
     · portfolio_lesen    → Vermögensbilanz als Kacheln, Portfolio-Score, Projektion 1/5/10 Jahre, Objekte im Bestand
   Der Text für Clients ohne Ansicht bleibt Zeichen für Zeichen derselbe (das JSON des Werkzeugs, wie bisher _textErgebnis).
   Die Ansicht bekommt eine Kopie mit art und fertig gerechneten Stufen (score-tiers über visuell.stufeZu, keine eigene Kette).
   Fotos (data._thumb der Objektliste) gehen nur in _meta, nie in structuredContent oder Text, und nur in Grenzen. */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/objekte-v6400.html';
const UI_MIME = 'text/html;profile=mcp-app';
const UI_DATEI = path.join(__dirname, 'ui', 'objekte.html');
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-objekte', title: 'DealPilot Objekte', mimeType: UI_MIME,
  description: 'Objekte als Karten, Rangliste und Portfolio-Übersicht im DealPilot-Design (MCP App).' };
const ART = { objekte_liste: 'objekte', objekte_rangliste: 'rangliste', portfolio_lesen: 'portfolio' };

const FOTO_MAX_OBJEKTE = 24, FOTO_MAX_EINZELN = 80 * 1024, FOTO_MAX_GESAMT = 900 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
function mitAnsicht(name) { return !!ART[name]; }
function ressourceLesen(uri) {
  if (uri !== UI_URI) return null;
  return { contents: [{ uri: UI_URI, mimeType: UI_MIME, text: uiHtml(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } } } }] };
}
/** tools/list: die Ansicht an die drei Werkzeuge hängen (Beschreibung, Schema und Hinweise bleiben). */
function listeErgaenzen(tools) {
  return (tools || []).map((t) => (ART[t.name]
    ? Object.assign({}, t, { _meta: Object.assign({}, t._meta || {}, { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] }, 'openai/outputTemplate': UI_URI }) })
    : t));
}

/* Stufe aus der einen Kette (score-tiers, gespiegelt): über visuell.stufeZu, sonst ohne Farbe */
let _stufe = null;
function stufe(score) {
  const n = zahl(score);
  if (n == null) return null;
  try { return (_stufe || (_stufe = require('./visuell').stufeZu))(n); } catch (e) { return null; }
}
function _setzeStufe(fn) { _stufe = fn; }
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const t = String(v).trim().replace(/\s|€|EUR/gi, '');
  if (!t) return null;
  /* Beträge der App: Punkt = Tausender, Komma = Dezimal */
  const n = Number(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t));
  return Number.isFinite(n) ? n : null;
}
function deepLink(basis, id) {
  if (!basis || !UUID.test(String(id || ''))) return null;
  return String(basis).replace(/\/+$/, '') + '/?zu=1&obj=' + encodeURIComponent(id) + '&reiter=objekt';
}

/** Kopie des Ergebnisses für die Ansicht: art, Stufen, Links. Das Original (Text) bleibt unberührt. */
function aufbereiten(name, erg, basis) {
  const e = JSON.parse(JSON.stringify(erg && typeof erg === 'object' ? erg : {}));
  e.art = ART[name] || 'objekte';
  if (typeof e.ok !== 'boolean') e.ok = !(e.fehler || e.vorhanden === false);
  if (e.art === 'objekte' && Array.isArray(e.objekte)) {
    e.objekte.forEach((o) => {
      o.kaufpreis = zahl(o.kaufpreis_eur);
      o.ds = stufe(o.dealscore);
      o.ids = stufe(o.investor_deal_score);
      o.link = deepLink(basis, o.id);
    });
  }
  if (e.art === 'rangliste' && Array.isArray(e.rangliste)) {
    e.rangliste.forEach((z) => {
      const ids = zahl(z['Investor Deal Score'] != null ? z['Investor Deal Score'] : (e.sortiert_nach === 'Investor Deal Score' ? z[e.sortiert_nach] : null));
      z._ids = ids; z._ids_stufe = stufe(ids);
      z.link = deepLink(basis, z.id);
    });
  }
  if (e.art === 'portfolio') {
    const d = e.daten || {};
    e.portfolio_stufe = stufe(d.portfolio_score);
    (Array.isArray(d.objekte) ? d.objekte : []).forEach((o) => { o._ids_stufe = stufe(o.investor_deal_score); o._ds_stufe = stufe(o.dealpilot_score); o.link = deepLink(basis, o.id); });
    e.dashboard = dashboard(d, heute);
  }
  return e;
}

/* ── v6400 · Portfolio als Dashboard ─────────────────────────────────────
   Marcel 07.12.2026: „Das Portfolio-Cockpit visuell als Dashboard.“ Nur aus dem Portfolio-Stand der App (portfolio_spiegel, dieselben
   Zahlen wie das Dashboard der App), nichts neu gerechnet: Cashflow je Objekt (wie gespeichert), Darlehen und Zinsbindung je Objekt
   (Ende der Zinsbindung gelesen, nur die Monate bis dahin werden gezählt), Verteilung der Investor Deal Scores über die eine Kette
   (score-tiers). Fehlt ein Wert, bleibt er leer. */
let heute = () => new Date();
function _setzeHeute(fn) { heute = fn; }
function bindungLesen(v) {
  if (v == null || v === '') return null;
  const t = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/.exec(t);
  if (m) return { j: +m[1], m: +m[2] };
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t); if (m) return { j: +m[3], m: +m[2] };
  m = /^(\d{1,2})[./](\d{4})$/.exec(t); if (m) return { j: +m[2], m: +m[1] };
  m = /^(\d{4})$/.exec(t); if (m) return { j: +m[1], m: 12 };
  return null;
}
function dashboard(d, jetztFn) {
  const O = Array.isArray(d.objekte) ? d.objekte : [];
  const jetzt = (jetztFn || heute)(), j0 = jetzt.getFullYear(), m0 = jetzt.getMonth() + 1;
  const cashflow = O.filter((o) => zahl(o.cashflow_nach_steuer_eur_jahr) != null || zahl(o.cashflow_vor_steuer_eur_jahr) != null)
    .map((o) => ({ id: o.id, name: o.name || 'Objekt', nach_steuer: zahl(o.cashflow_nach_steuer_eur_jahr), vor_steuer: zahl(o.cashflow_vor_steuer_eur_jahr) }));
  const darlehen = O.filter((o) => zahl(o.darlehen_eur) != null || zahl(o.restschuld_eur) != null).map((o) => {
    const b = bindungLesen(o.zinsbindung_bis);
    const monate = b ? (b.j - j0) * 12 + (b.m - m0) : null;
    return { id: o.id, name: o.name || 'Objekt', darlehen: zahl(o.darlehen_eur), restschuld: zahl(o.restschuld_eur), zins_prozent: zahl(o.zins_prozent),
      ltv_prozent: zahl(o.ltv_prozent), bindung_bis: b ? String(b.m).padStart(2, '0') + '/' + b.j : null, monate_bis_ende: monate,
      lage: monate == null ? 'offen' : (monate < 0 ? 'abgelaufen' : (monate <= 24 ? 'bald' : 'ok')) };
  }).sort((a, b) => (a.monate_bis_ende == null ? 1e9 : a.monate_bis_ende) - (b.monate_bis_ende == null ? 1e9 : b.monate_bis_ende));
  const je = {};
  O.forEach((o) => { const s = stufe(o.investor_deal_score); const k = s ? s.versal : 'OFFEN'; je[k] = je[k] || { versal: k, wort: s ? s.wort : 'offen', farbe: s ? s.farbe : 'na', anzahl: 0 }; je[k].anzahl++; });
  const REIHE = ['SEHR GUT', 'GUT', 'SOLIDE', 'SCHWACH', 'KRITISCH', 'OFFEN'];
  const verteilung = Object.keys(je).sort((a, b) => (REIHE.indexOf(a) < 0 ? 9 : REIHE.indexOf(a)) - (REIHE.indexOf(b) < 0 ? 9 : REIHE.indexOf(b))).map((k) => je[k]);
  return { cashflow: cashflow, darlehen: darlehen, verteilung: verteilung, bald_ende: darlehen.filter((x) => x.lage === 'bald' || x.lage === 'abgelaufen').length };
}

/* Fotos: nur für die Karten der Objektliste, aus data._thumb, nur in _meta */
let _abfrage = (sql, p) => require('../../db/pool').query(sql, p);
function _setzeAbfrage(fn) { _abfrage = fn; }
async function fotos(userId, e) {
  if (!e || e.art !== 'objekte' || !Array.isArray(e.objekte) || !e.objekte.length) return null;
  const ids = e.objekte.map((o) => o.id).filter((id) => UUID.test(String(id || ''))).slice(0, FOTO_MAX_OBJEKTE);
  if (!ids.length) return null;
  let r;
  try { r = await _abfrage("SELECT id, data->>'_thumb' AS t FROM objects WHERE user_id = $1 AND id = ANY($2::uuid[])", [userId, ids]); } catch (x) { return null; }
  const aus = {}; let summe = 0;
  (r && r.rows || []).forEach((z) => {
    const t = z.t;
    if (typeof t !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(t) || t.length > FOTO_MAX_EINZELN || summe + t.length > FOTO_MAX_GESAMT) return;
    aus[z.id] = t; summe += t.length;
  });
  return Object.keys(aus).length ? aus : null;
}

/** tools/call-Ergebnis: Text wie bisher (text), structuredContent für die Ansicht, Fotos in _meta. */
function antwort(name, erg, basis, text, fotoMap) {
  const sc = aufbereiten(name, erg, basis);
  const res = { content: [{ type: 'text', text: text }], structuredContent: sc };
  if (fotoMap) res._meta = { 'dealpilot/fotos': fotoMap };
  return res;
}

module.exports = { dashboard, bindungLesen, _setzeHeute, UI_URI, UI_MIME, RESSOURCE, ART, uiHtml, mitAnsicht, ressourceLesen, listeErgaenzen, aufbereiten, antwort, fotos, zahl, stufe,
  _setzeStufe, _setzeAbfrage, FOTO_MAX_OBJEKTE, FOTO_MAX_EINZELN, FOTO_MAX_GESAMT };
