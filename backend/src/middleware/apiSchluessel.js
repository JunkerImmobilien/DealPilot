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

/* ── api-auf-anfrage-1 · Schnittstellen „auf Anfrage“ ────────────────────
   Marcel 07.12.2026: „Die Schnittstellen ohne Freigabe kannst du auflisten,
   aber unter ‚auf Anfrage‘ setzen.“

   NUR DOKU, KEINE FREIGABE. Diese Liste oeffnet nichts: istApiRoute() liest
   sie nicht, ein Schluessel bekommt auf jede dieser Routen weiter 403. Sie
   speist den Abschnitt „Auf Anfrage“ in frontend/landing/api.html und den
   Hinweis in sperre(). Wer eine davon wirklich freigibt, verschiebt sie
   nach API_ROUTEN (und in api.html von „Auf Anfrage“ nach „Endpunkte“).

   Nie hierher: Admin, Anmeldung, Zahlung/Abo/Kontingentkauf, Verwaltung der
   API-Schluessel, Telegram und Hub, Webhooks, Selbsttests, Zugangsdaten,
   Partner- und Mandantenverwaltung. Der Pruefer
   tools/api-schluessel-zugang-pruefen.mjs (A7) haelt das fest: jede Route
   existiert, keine steht in API_ROUTEN, keine aus diesen Bereichen, und
   api.html zeigt genau diese Liste.
   Texte sind Kundentext: ohne Gedankenstrich und Semikolon. */
const API_AUF_ANFRAGE = [
  { id: 'steuer', titel: 'Steuer und Anlage V',
    text: 'Steuerwerte je Objekt und Jahr, Werbungskosten, Zeiträume des Einkommens und die Kaufpreisaufteilung. Für die Anbindung an Steuerberater und Buchhaltung.',
    routen: [
      ['GET',  '/tax-records',                 'Steuerwerte aller Objekte je Jahr'],
      ['GET',  '/tax-records/object/:id',      'Steuerwerte eines Objekts je Jahr'],
      ['POST', '/tax-records/object/:id',      'Jahreswert eines Objekts speichern'],
      ['GET',  '/tax-snapshots',               'Werbungskosten je Objekt und Jahr, wie die App sie gerechnet hat'],
      ['GET',  '/tax-periods',                 'Zeiträume des zu versteuernden Einkommens'],
      ['POST', '/bmf/aufteilung',              'Kaufpreisaufteilung nach der Arbeitshilfe des BMF']
    ] },
  { id: 'portfolio', titel: 'Portfolio und Bankübersicht',
    text: 'Kennzahlen über den ganzen Bestand, so wie sie im Cockpit stehen, und das Ergebnis aus Vermietung je Jahr. Die Bankübersicht als PDF gibt es schon heute über /rechenkerne/dok-pdf.',
    routen: [
      ['GET',  '/portfolio-spiegel',           'Portfolio-Kennzahlen, zuletzt in der App gerechnet'],
      ['GET',  '/objects/wk-aggregate',        'Überschuss oder Verlust aus Vermietung aller gekauften Objekte je Jahr']
    ] },
  { id: 'bewertung', titel: 'Marktbericht und Bewertung',
    text: 'Marktbericht auf Zuruf und die amtlichen Bausteine der Wertermittlung einzeln, mit Herkunft je Zahl.',
    routen: [
      ['POST', '/marktbericht/reports/generate',       'Marktbericht zu einem Objekt erzeugen, zählt gegen das Kontingent'],
      ['POST', '/marktbericht/beleihungswert',         'Indikativer Beleihungswert'],
      ['POST', '/marktbericht/wertparameter/zinssatz', 'Liegenschaftszinssatz für ein Objekt mit Stufe und Herkunft'],
      ['GET',  '/marktbericht/boris',                  'Bodenrichtwert zu einer Lage'],
      ['GET',  '/marktbericht/zensus/objekt',          'Zensusdaten zur Lage eines Objekts'],
      ['GET',  '/marktbericht/lage/gemessen',          'Gemessene Lage: Wege, Versorgung, Umfeld']
    ] },
  { id: 'miete', titel: 'Miete und Mieterhöhung',
    text: 'Vergleichsmiete, Mietpotenzial und der zulässige Weg zur Erhöhung. Für Verwalter und Vermieter-Software.',
    routen: [
      ['GET',  '/marktbericht/mietspiegel',             'Mietspiegelwert zu Wohnung und Lage'],
      ['POST', '/marktbericht/potenzial',               'Mietpotenzial und zulässige Erhöhung nach Kappung und Sperrfrist'],
      ['POST', '/marktbericht/potenzial/markt',         'Marktmiete zu Wohnung und Lage'],
      ['GET',  '/marktbericht/potenzial/markt/verlauf', 'Verlauf der Marktmiete']
    ] },
  { id: 'unterlagen', titel: 'Unterlagen-Auswertung',
    text: 'Exposé, Teilungserklärung, Protokolle und Belege lesen lassen. Die Werte kommen als Vorschlag zurück und werden erst nach Bestätigung übernommen.',
    routen: [
      ['GET',  '/ai/dokument-arten',           'Welche Unterlagen ausgewertet werden'],
      ['POST', '/ai/dokumente-auswerten',      'Mehrere Unterlagen eines Objekts auswerten'],
      ['POST', '/ai/extract-dokument',         'Eine Unterlage lesen'],
      ['POST', '/ai/extract-expose',           'Exposé lesen und Objektdaten vorschlagen'],
      ['POST', '/ai/extract-beleg',            'Beleg lesen (Betrag, Datum, Kostenart)'],
      ['POST', '/dateien/:id/vorschlag',       'Vorschlag zu einer Datei der Ablage erzeugen']
    ] },
  { id: 'aemter', titel: 'Unterlagen bei Ämtern anfordern',
    text: 'Zuständiges Amt finden und das Anschreiben für Grundbuch, Bauakte, Flurkarte oder Baulasten vorbereiten. Versendet wird nichts.',
    routen: [
      ['GET',  '/unterlagen/arten',            'Welche Unterlagen angefordert werden können'],
      ['POST', '/unterlagen/amt',              'Zuständiges Amt zu einem Objekt ermitteln'],
      ['POST', '/unterlagen/entwurf',          'Anschreiben erzeugen'],
      ['GET',  '/unterlagen/objekt/:id',       'Laufende Anfragen zu einem Objekt'],
      ['PUT',  '/unterlagen/anfrage/:id',      'Stand einer Anfrage setzen (gesendet, erledigt)']
    ] },
  { id: 'copilot', titel: 'KI-Co-Pilot und Analyse',
    text: 'Fragen an den Co-Piloten und die KI-Auswertungen der App, gegen das KI-Kontingent des Kontos.',
    routen: [
      ['POST', '/ai/copilot',                  'Frage an den Co-Piloten zu einem Objekt'],
      ['POST', '/ai/analyze',                  'KI-Analyse eines Objekts'],
      ['POST', '/ai/lage',                     'Lageeinschätzung'],
      ['POST', '/ai/quickcheck-analyse',       'Auswertung eines Quick-Checks'],
      ['GET',  '/ai/kontingent',               'Verbleibendes KI-Kontingent']
    ] },
  { id: 'erinnerungen', titel: 'Erinnerungen',
    text: 'Erinnerung vor einer möglichen Mieterhöhung lesen und setzen. Jede Änderung wird mit Wortlaut und Zeitpunkt nachgewiesen.',
    routen: [
      ['GET',  '/erinnerungen',                'Stand der Erinnerung vor Mieterhöhung'],
      ['PUT',  '/erinnerungen',                'Erinnerung ein- oder ausschalten']
    ] },
  { id: 'suche', titel: 'Suchaufträge (ImmoMetrica)',
    text: 'Suchaufträge anlegen und ihre Treffer lesen. Die Ereignisse der Suchaufträge sind schon heute freigegeben.',
    routen: [
      ['GET',  '/immometrica/searches',                 'Suchaufträge des Kontos'],
      ['POST', '/immometrica/searches',                 'Suchauftrag anlegen'],
      ['GET',  '/immometrica/searches/:id/results',     'Treffer eines Suchauftrags'],
      ['GET',  '/immometrica/searches/:id/aenderungen', 'Änderungen an den Treffern']
    ] }
];

/* Bereiche, die NIE unter „Auf Anfrage“ stehen (Pruefer A7). */
const AUSGESCHLOSSEN = /^\/(admin[\w-]*|auth|subscription|credits|plans|passes|stripe[\w-]*|webhooks?|api-keys|telegram[\w-]*|hub|debug|reseller[\w-]*|partner[\w-]*|mein-partner|users|ki-schluessel|mcp-zugaenge|mcp|oauth2|consent|export|public|objekt-uebergabe|gutachterpartner|wuensche|vivi)(\/|$)|\/(credentials|selftest|pipeline-selftest|health|webhook|token|reveal|checkout|demo-purchase|credits)(\/|$)/;

function _aufAnfrageMuster(doku) {
  return new RegExp(V + doku.replace(/:id/g, '[^/]+') + '/?$');
}
const _AUF_ANFRAGE_RX = [];
API_AUF_ANFRAGE.forEach((g) => g.routen.forEach(([m, d]) => _AUF_ANFRAGE_RX.push([m, _aufAnfrageMuster(d)])));

/** true, wenn die Route unter „Auf Anfrage“ steht. Oeffnet nichts. */
function istAufAnfrage(methode, url) {
  const pfad = String(url || '').split('?')[0];
  const m = String(methode || '').toUpperCase();
  return _AUF_ANFRAGE_RX.some(([mm, rx]) => (mm === m || (mm === 'GET' && m === 'HEAD')) && rx.test(pfad));
}

const DOKU = 'https://dealpilot.immo/api.html';
const KONTAKT = 'info@dealpilot.immo';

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
  const aufAnfrage = istAufAnfrage(methode, url);
  return {
    error: 'Dieser Endpunkt ist für API-Schlüssel nicht freigegeben. Freigegeben sind die Endpunkte '
      + 'der API-Dokumentation unter ' + DOKU + '. In der App angemeldet bleibt alles erreichbar.'
      + (aufAnfrage ? ' Diesen Endpunkt schalten wir auf Anfrage für deinen Schlüssel frei: ' + KONTAKT + '.' : ''),
    code: 'API_ROUTE_NICHT_FREIGEGEBEN',
    methode: String(methode || '').toUpperCase(),
    pfad: String(url || '').split('?')[0],
    doku: DOKU,
    auf_anfrage: aufAnfrage
  };
}

module.exports = { API_ROUTEN, API_AUF_ANFRAGE, AUSGESCHLOSSEN, istApiRoute, istAufAnfrage, bereichVon, zahlenJeBereich, sperre, DOKU, KONTAKT };
