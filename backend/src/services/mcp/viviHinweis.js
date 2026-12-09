'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/viviHinweis.js — v6580 · Hinweis „ViVi verknüpfen“ im DealPilot-Connector
 *
 * Marcel 08.12.2026: „dann könnten wir in unserem mcp den vivi verweis mitnehmen und sagen das man vivi verknüpfen soll um
 * halt weitere funktionen zu haben“.
 *
 * EINE Stelle für den Satz. Er geht an zwei Orte:
 *   1. die instructions beim initialize (mcpRpc._anleitung). Die kommen genau einmal je Verbindung bzw. Gespräch, das ist das
 *      „einmal, nicht bei jedem Aufruf“: Claude soll ihn einmal an passender Stelle nennen und dann nicht wiederholen.
 *   2. die Antwort der vivi_*-Werkzeuge, wenn der Token fehlt (viviAuskunft.fehlerAntwort, nicht_verbunden): dort fragt der
 *      Nutzer gerade nach ViVi, also gehört der Weg mit Link dazu.
 *
 * Stand ViVi im Konto (wie integrationen.js _vivi, ohne Verbindungstest):
 *   frei     Plan-Merkmal vivi (ab Investor) bzw. admin, viviZugang.entscheiden
 *   token    providerCredentialsService.getMeta(uid, 'vivi').exists (nur gesetzt oder fehlt, nie der Wert)
 * Kein Hinweis, wenn der Token gesetzt ist. Ohne Paket: nur der Satz, dass ViVi ab dem Paket Investor dabei ist, keine Preise.
 * Link wie integrationen.js: Einstellungen › Konto › ViVi (feld pk-vivi-host), an das Konto gebunden (appLink).
 * Prüfer: tools/mcp-integrationen-pruefen.mjs Abschnitt „v6580 ViVi-Hinweis“.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  geheimnis: async (uid) => {
    const m = await require('../providerCredentialsService').getMeta(uid, 'vivi');
    return !!(m && m.exists);
  },
  entscheiden: (role, features) => require('../vivi/viviZugang').entscheiden(role, features),
  appLink: (ctx, werte) => require('./integrationen').appLink(ctx, werte)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

const MEHR = 'Abgleich der Mieten und Belege mit ViVi, Nebenkosten und Anlage V mit den Buchungen aus ViVi, Darlehen laut Tilgungsplan, '
  + 'offene Vorgänge und Handwerkerrechnungen je Objekt';
const VIVI_MCP = 'https://mcp.vivi-immo.de/mcp';

/** Link in die App auf das ViVi-Feld der Einstellungen. */
function link(ctx) { return deps().appLink(ctx, { zu: 'einstellungen', tab: 'account', feld: 'pk-vivi-host' }); }

/** Stand ohne Netz: { frei, token }. Fehler = kein Hinweis (lieber still als falsch). */
async function stand(userId, role, planFeatures) {
  let frei = false;
  try { frei = !!deps().entscheiden(role, planFeatures || {}).frei; } catch (e) { return null; }
  if (!frei) return { frei: false, token: false };
  let token = false;
  try { token = await deps().geheimnis(userId); } catch (e) { return null; }
  return { frei: true, token: !!token };
}

/** Satz für die instructions (einmal je Gespräch) oder '' wenn ViVi verbunden bzw. Stand unbekannt. */
function anleitungSatz(s, ctx) {
  if (!s || s.token) return '';
  if (!s.frei) return ' ViVi (Objektverwaltung) ist in diesem Paket nicht enthalten. Fragt der Nutzer nach ViVi, sag einmal, dass die Anbindung in einem größeren DealPilot-Paket dabei ist (welches, zeigt pakete_und_preise, keine Preise nennen).';
  return ' ViVi (Objektverwaltung) ist in diesem Konto nicht verbunden. Sag das EINMAL im Gespräch, an passender Stelle (Miete, Belege, '
    + 'Nebenkosten, Anlage V, Jahresabschluss) und nicht bei jeder Antwort: mit ViVi verknüpft kommen dazu ' + MEHR + '. Verbinden: in ViVi '
    + 'unter Einstellungen, Integrationen, API-Zugang den Token beantragen und ihn in DealPilot hier eintragen: ' + link(ctx)
    + ' (nie in den Chat). Danach je Objekt im Reiter Objekt über die ViVi-Leiste verknüpfen. Buchen und Ändern in ViVi geht nur über den '
    + 'eigenen Connector von ViVi (' + VIVI_MCP + '), nach dem Ja des Nutzers. Prüfen mit integration_einrichten (art vivi). '
    + 'Lehnt der Nutzer ab, nicht wieder ansprechen.';
}

/** Zusatz für die Antwort eines vivi_*-Werkzeugs, wenn der Token fehlt. */
function werkzeugZusatz(ctx) {
  return { link: link(ctx), mehr_mit_vivi: 'Mit ViVi verbunden kommen dazu ' + MEHR + '.',
    naechster_schritt: 'Token in ViVi unter Einstellungen, Integrationen, API-Zugang beantragen und in DealPilot unter dem Link eintragen, '
      + 'nie in den Chat. Danach das Objekt im Reiter Objekt über die ViVi-Leiste verknüpfen. Prüfen mit integration_einrichten (art vivi).' };
}

module.exports = { stand, anleitungSatz, werkzeugZusatz, link, MEHR, VIVI_MCP, _setzeDeps };
