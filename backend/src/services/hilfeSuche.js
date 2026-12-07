'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/hilfeSuche.js — v6430, seit v6440 nur noch Anschluss · Die GANZE Hilfe für den Connector (hilfe_suchen)
 *
 * Marcel 07.12.2026: „Wenn du Fragen rund um die Immobilien hast, dass du ihn dann auch fragen kannst. Also dass auch die gesamte
 * Hilfe da mit drin ist …“ (v6430), danach: „ja, auch den Pilot anpassen“ (v6440).
 *
 * DIE SUCHLOGIK STEHT NICHT MEHR HIER. Sie liegt in frontend/js/hilfe-suche-kern.js (window.DpHilfeSuche), denselben Kern ruft der
 * Pilot auf F1 (pilot-eins.js). Im Backend-Image liegt er wörtlich gespiegelt (tools/rechenkerne-spiegeln.mjs, Prüfsumme) und wird
 * über services/rechenkerne.js geladen. Wer die Suche ändert, ändert den Kern und spiegelt, sonst wird rechenkerne-spiegeln rot.
 *
 * Diese Datei gibt dem Kern nur die Daten (generated/frontend-konstanten.json, erzeugt von tools/frontend-konstanten.mjs):
 *   daten.hilfe_gesamt   pilot (window.DpPilotWissen), atlas, glossar, videothek
 *   daten.landing_fragen Fragen der Website
 * Der Pilot bekommt dieselben Daten aus frontend/js/pilot-wissen.js und frontend/js/pilot-hilfe-daten.js (selber Lauf).
 * Die Schnittstelle (suchen, pilotSuche, …) ist dieselbe wie v6430, services/mcp/hilfe.js bleibt unverändert.
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');

let _k = null;
function konstanten() {
  if (_k) return _k;
  try { _k = require(path.join(__dirname, '..', 'generated', 'frontend-konstanten.json')); } catch (e) { _k = { daten: {} }; }
  return _k;
}
function _setzeKonstanten(k) { _k = k; }

let _kern = null, _sucher = null;
function kern() {
  if (!_kern) _kern = require('./rechenkerne').hilfeSucheKern();
  return _kern;
}
function sucher() {
  if (!_sucher) {
    _sucher = kern().erstelle(() => {
      const d = konstanten().daten || {};
      return { gesamt: d.hilfe_gesamt || null, fragen: d.landing_fragen || [] };
    });
  }
  return _sucher;
}

/* Vorschau-Freigabe: Set, Liste oder Funktion. Ein Set aus diesem Prozess wird hier zur Funktion (der Kern läuft in einem vm-Kontext). */
function freiAus(f) {
  if (typeof f === 'function') return f;
  if (f instanceof Set) return (k) => f.has(k);
  if (Array.isArray(f)) return (k) => f.indexOf(k) >= 0;
  return () => false;
}
/* Ergebnisse aus dem vm-Kontext als gewöhnliche Objekte dieses Prozesses (JSON-fest, wie bisher) */
const roh = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

function suchen(frage, opt) {
  opt = opt || {};
  return roh(sucher().suchen(frage, { frei: freiAus(opt.frei), link: typeof opt.link === 'function' ? opt.link : null }));
}
/** opts.gesamt wird seit v6440 nicht mehr gebraucht: Pilot und Connector suchen gleich */
function pilotSuche(q, n, opts) {
  opts = opts || {};
  return sucher().pilotSuche(q, n, { frei: freiAus(opts.frei), rubrik: opts.rubrik || null, text: !!opts.text })
    .map((x) => ({ e: x.e, p: x.p }));
}
const glossarSuche = (q, n) => roh(sucher().glossarSuche(q, n));
const websiteSuche = (q, n) => roh(sucher().websiteSuche(q, n));
const videoSuche = (q, n) => roh(sucher().videoSuche(q, n));
const atlasSuche = (q, n, frei) => roh(sucher().atlasSuche(q, n, freiAus(frei)));
const werkzeugFuer = (q) => roh(kern().werkzeugFuer(q));
const vorschauSchluessel = () => roh(sucher().vorschauSchluessel());
const videoUrl = (id, t) => kern().videoUrl(id, t);
const norm = (s) => kern().norm(s);
const woerter = (s) => roh(kern().woerter(s));
const gleich = (a, b) => kern().gleich(a, b);
const gleichArt = (a, b) => kern().gleichArt(a, b);

module.exports = {
  suchen, pilotSuche, glossarSuche, websiteSuche, videoSuche, atlasSuche, werkzeugFuer, vorschauSchluessel, videoUrl,
  norm, woerter, gleich, gleichArt, _setzeKonstanten,
  get EXTERN_TEXT() { return kern().EXTERN_TEXT; },
  get FACH_SYN() { return roh(kern().FACH_SYN); },
  kern
};
