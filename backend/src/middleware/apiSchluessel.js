'use strict';
/* ═══════════════════════════════════════════════════════════════════════
   middleware/apiSchluessel.js — api-liste-1 · Freigabeliste der REST-API

   Auftrag: Dateien/API-Export/API-Vollstaendigkeit-2026-12-07.md, Vorschlag 1
   (Marcel 07.12.2026: „ja“).

   BEFUND DAVOR: Ein Schluessel mit Bereich crud, read oder write erreichte
   JEDE Route hinter `authenticate`, auch die app-internen (Admin-Zweige mit
   eigener Rollenpruefung, KI, Proxy-Routen des Marktberichts, Einstellungen,
   Steuer, Reseller). Begrenzt war nur der Bereich flow (flow.js FLOW_ROUTEN).
   Interne Routen aendern sich ohne Ruecksicht auf Anbindungen, und ein
   Kunde darf sich nicht auf sie stuetzen.

   JETZT: Ein API-Schluessel (X-API-Key) darf genau die Endpunkte, die
   frontend/landing/api.html oeffentlich dokumentiert. Alles andere -> 403
   API_ROUTE_NICHT_FREIGEGEBEN. Die Anmeldung per Sitzung (JWT) in der App,
   der MCP-Connector (eigene OAuth-Tokens, routes/mcpServer.js) und der Hub
   (hub_token) laufen NICHT ueber diesen Weg und bleiben unveraendert. Der
   Bereich flow behaelt seine eigene, engere Liste (flow.js).

   BEREICH je Eintrag ergibt sich aus der Methode, wie die Pruefung in
   auth.js seit v1796: GET/HEAD = read · POST/PUT/PATCH = write (oder crud)
   · DELETE = crud (oder delete). Diese Liste sagt, WAS erreichbar ist; der
   Bereich sagt weiter, WIE (lesen, schreiben, loeschen).

   > Eine Liste, die erlaubt, gehoert an EINE Stelle. auth.js liest sie,
   > die Routen muessen nichts davon wissen. Wer einen Endpunkt fuer die
   > API freigibt, traegt ihn HIER und in api.html ein - der Pruefer
   > tools/api-schluessel-zugang-pruefen.mjs haelt beide gleich.
   ═══════════════════════════════════════════════════════════════════════ */

const UUID = '[0-9a-fA-F-]{36}';
const V = '^/api/v1';
function re(pfad) { return new RegExp(V + pfad + '/?$'); }

/* [Methode, Muster, Doku-Pfad (so wie er in api.html steht)] */
const API_ROUTEN = [
  /* Objekte */
  ['GET',    re('/objects'),                          '/objects'],
  ['POST',   re('/objects'),                          '/objects'],
  ['GET',    re('/objects/portfolio-export'),         '/objects/portfolio-export'],
  ['GET',    re('/objects/voll'),                     '/objects/voll'],
  ['GET',    re('/objects/felder'),                   '/objects/felder'],
  ['GET',    re('/objects/' + UUID),                  '/objects/:id'],
  ['PUT',    re('/objects/' + UUID),                  '/objects/:id'],
  ['DELETE', re('/objects/' + UUID),                  '/objects/:id'],
  ['GET',    re('/objects/' + UUID + '/wissen'),      '/objects/:id/wissen'],
  /* Unterlagen-Ablage */
  ['GET',    re('/dateien'),                          '/dateien'],
  ['POST',   re('/dateien'),                          '/dateien'],
  ['GET',    re('/dateien/speicher'),                 '/dateien/speicher'],
  ['GET',    re('/dateien/ordner'),                   '/dateien/ordner'],
  ['GET',    re('/dateien/' + UUID),                  '/dateien/:id'],
  ['PATCH',  re('/dateien/' + UUID),                  '/dateien/:id'],
  ['DELETE', re('/dateien/' + UUID),                  '/dateien/:id'],
  /* PDF wie in der App, Rechenkerne */
  ['POST',   re('/rechenkerne/dok-pdf'),              '/rechenkerne/dok-pdf'],
  ['GET',    re('/rechenkerne/profi-pdf'),            '/rechenkerne/profi-pdf'],
  ['GET',    re('/rechenkerne/kontingent'),           '/rechenkerne/kontingent'],
  ['POST',   re('/rechenkerne/rnd'),                  '/rechenkerne/rnd'],
  ['POST',   re('/rechenkerne/verkehrswert'),         '/rechenkerne/verkehrswert'],
  ['GET',    re('/rechenkerne'),                      '/rechenkerne/'],
  /* Marktbericht */
  ['GET',    re('/marktbericht/objects'),             '/marktbericht/objects'],
  ['GET',    re('/marktbericht/reports/one'),         '/marktbericht/reports/one'],
  ['GET',    re('/marktbericht/objects/history'),     '/marktbericht/objects/history'],
  ['GET',    re('/marktbericht/stufenpreis'),         '/marktbericht/stufenpreis'],
  /* DealPilot Flow (Linie Investor), laut api.html auch mit vollem Schluessel */
  ['POST',   re('/objects/' + UUID + '/berechnen'),   '/objects/:id/berechnen'],
  ['POST',   re('/objects/' + UUID + '/offerte'),     '/objects/:id/offerte'],
  ['POST',   re('/agent/frage'),                      '/agent/frage'],
  ['POST',   re('/agent/bestaetigen'),                '/agent/bestaetigen'],
  ['POST',   re('/agent/verwerfen'),                  '/agent/verwerfen'],
  ['POST',   re('/kosten/anfrage'),                   '/kosten/anfrage'],
  ['POST',   re('/kosten/freigeben'),                 '/kosten/freigeben'],
  ['POST',   re('/kosten/ablehnen'),                  '/kosten/ablehnen'],
  ['POST',   re('/marktbericht/reports/from-dealpilot'), '/marktbericht/reports/from-dealpilot'],
  ['GET',    re('/flow/profil'),                      '/flow/profil'],
  ['PUT',    re('/flow/profil'),                      '/flow/profil'],
  ['GET',    re('/immometrica/ereignisse'),           '/immometrica/ereignisse']
];

const DOKU = 'https://dealpilot.immo/api.html';

function bereichVon(methode) {
  const m = String(methode || '').toUpperCase();
  if (m === 'GET' || m === 'HEAD') return 'read';
  if (m === 'DELETE') return 'crud';
  return 'write';
}

function istApiRoute(methode, url) {
  const pfad = String(url || '').split('?')[0];
  const m = String(methode || '').toUpperCase();
  return API_ROUTEN.some(([mm, rx]) => (mm === m || (mm === 'GET' && m === 'HEAD')) && rx.test(pfad));
}

/** Zahl der Eintraege, die ein Schluessel je Bereich erreicht (read ⊂ write ⊂ crud). */
function zahlenJeBereich() {
  const nur = { read: 0, write: 0, crud: 0 };
  API_ROUTEN.forEach(([m]) => { nur[bereichVon(m)]++; });
  return { read: nur.read, write: nur.read + nur.write, crud: nur.read + nur.write + nur.crud, gesamt: API_ROUTEN.length };
}

/** Antwort fuer eine nicht freigegebene Route. Kundentext ohne Gedankenstrich und Semikolon. */
function sperre(methode, url) {
  return {
    error: 'Dieser Endpunkt ist für API-Schlüssel nicht freigegeben. Freigegeben sind die Endpunkte '
      + 'der API-Dokumentation unter ' + DOKU + '. In der App angemeldet bleibt alles erreichbar.',
    code: 'API_ROUTE_NICHT_FREIGEGEBEN',
    methode: String(methode || '').toUpperCase(),
    pfad: String(url || '').split('?')[0],
    doku: DOKU
  };
}

module.exports = { API_ROUTEN, istApiRoute, bereichVon, zahlenJeBereich, sperre, DOKU };
