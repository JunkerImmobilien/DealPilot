'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpRechte.js — v5900 · DealPilot für Claude: wer welche DealPilot-Werkzeuge bekommt
 *
 * Marcel 03.12.2026: „prüfen, wer welches Paket gekauft hat … es kann sein, dass man nur den DealPiloten hat oder
 * nur den Maklerhub, oder beides.“ Zwei getrennte Berechtigungen, jede aus ihrer eigenen Quelle:
 *
 *   · DealPilot-Werkzeuge: Plan-Merkmale des DealPilot-Plans (plans.features, Migration 140), nie Plannamen.
 *       mcp_lesen      Objekte, Kennzahlen, Portfolio, Steuer, Ablage, Schnellcheck, Was-wäre-wenn, Co-Pilot;
 *                      dazu die kostenpflichtigen Abrufe (die laufen weiter über das Kontingent)
 *       mcp_schreiben  Objekt anlegen, Felder ändern, Vorgaben setzen
 *       mcp_pdf        pdf_erstellen
 *     Hilfe und Pakete (hilfe_suchen, pakete_und_preise) gibt es immer, auch einem Konto nur mit Hub.
 *     Admin: alles. Ein unbekanntes Merkmal ist false (wie überall in DealPilot).
 *   · Hub-Werkzeuge: entscheidet allein der Hub (services/mcpHub.js).
 *
 * Beide Prüfungen laufen bei tools/list UND bei jedem tools/call (services/mcpRpc.js). Der Plan wird je Aufruf frisch
 * gelesen (subscriptionService.getEffectivePlan, ohne eigenen Zwischenspeicher).
 * ═══════════════════════════════════════════════════════════════════════════ */
const MERKMALE = { lesen: 'mcp_lesen', schreiben: 'mcp_schreiben', pdf: 'mcp_pdf', kostet: 'mcp_lesen' };
/* v5990 · Integrationen lesen und einrichten (nur Stand und Links, keine Objektdaten) auch ohne mcp_lesen: ein Konto nur mit
   Hub soll „Richte mir den Makler-Hub ein“ fragen können. integration_trennen (schreiben) bleibt bei mcp_schreiben. */
/* v6180 · hub_linien und hub_linien_setzen ebenso: sie betreffen das Hub-Paket des Kontos, keine Objektdaten, und ein Konto nur mit Hub
   (Free ohne mcp_schreiben) muss eine Linie abwählen können. Der Schreibweg bleibt hinter dem Einmal-Token (stufe schreiben). */
const IMMER = { hilfe_suchen: true, pakete_und_preise: true, integrationen_status: true, integration_einrichten: true, hub_linien: true, hub_linien_setzen: true };

/* v6240 · Werkzeuge mit Stufe schreiben NUR wegen der Rückfrage mit Einmal-Token, die nichts in DealPilot schreiben: Recht mcp_lesen.
   immometrica_angebote liest Angebote bei ImmoMetrica und fragt vorher nach dem Verbrauch des Kontingents (services/mcp/immometrica.js). */
const LESEN_MIT_RUECKFRAGE = { immometrica_angebote: true };

/** Gruppe eines DealPilot-Werkzeugs: immer | lesen | schreiben | pdf | kostet */
function gruppe(name, stufe) {
  if (IMMER[name]) return 'immer';
  if (LESEN_MIT_RUECKFRAGE[name]) return 'lesen';
  if (name === 'pdf_erstellen') return 'pdf';
  if (stufe === 'schreiben') return 'schreiben';
  if (stufe === 'kostet') return 'kostet';
  return 'lesen';
}

/** Bereiche des Kontos aus Rolle und Plan-Merkmalen. */
function bereiche(role, features) {
  const f = features || {};
  if (role === 'admin') return { lesen: true, schreiben: true, pdf: true };
  return { lesen: f.mcp_lesen === true, schreiben: f.mcp_schreiben === true, pdf: f.mcp_pdf === true };
}

/** Darf das Konto dieses DealPilot-Werkzeug? */
function darf(name, stufe, b) {
  const g = gruppe(name, stufe);
  if (g === 'immer') return true;
  return !!(b && b[g === 'kostet' ? 'lesen' : g]);
}

/* mcp-investor-1 (Marcel 04.12.2026: „erst ab investor“) · DealPilot für Claude gibt es ab dem Paket Investor (Migration 146).
   Eine bestehende Verbindung eines Starter-Kontos bleibt, jeder DealPilot-Aufruf bekommt diesen Hinweis statt eines Fehlers. */
const PAKET_AB = 'Investor';
const TEXT_GESPERRT = 'DealPilot für Claude gibt es ab dem Paket ' + PAKET_AB + ' (auch in Pro und Partner). Dein Konto hat dieses Paket gerade nicht, deshalb wurde nichts ausgeführt. '
  + 'Hilfe und Pakete gehen weiter. Welche Pakete es gibt, zeigt pakete_und_preise, gebucht wird in DealPilot oder auf dealpilot.immo/preise.html.';

module.exports = { MERKMALE, IMMER, LESEN_MIT_RUECKFRAGE, gruppe, bereiche, darf, TEXT_GESPERRT, PAKET_AB };
