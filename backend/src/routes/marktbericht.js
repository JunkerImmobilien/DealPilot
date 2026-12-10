'use strict';
/**
 * v539: Marktbericht-Proxy
 * ────────────────────────────────────────────────────────────────────────────
 * Leitet /api/v1/marktbericht/* an den internen Microservice mb-backend:4000
 * weiter (Geschwister-Container im selben dealpilot-net). Von aussen unsichtbar:
 * Caddy routet /api/* -> Haupt-Backend, dieses spricht mb-backend intern.
 *
 * KEROSIN (Muster avm.js runProvider):
 *   - Abruf-Endpoints (Bericht erzeugen): Pre-Check via aiCreditsService.getStatus()
 *     -> 402 needs_credits wenn Tank zu klein; consume() NACH Erfolg (best effort).
 *     Tarif: fast=2 L (schlanker Karten-Abruf, nur Quartile), full=4 L (voller Bericht).
 *   - Read-Endpoints (replay/objects/history/fixtures): nur durchgereicht, 0 L.
 *   - health: public (Frontend nutzt es zum Aktivieren der UI).
 *
 * HISTORIE (2a): external_ref wird durchgereicht -> mb schreibt object_key='dp:<id>'
 *   in mb.object_snapshots (= Source of Truth fuer den Verlauf). Der schlanke
 *   Letzt-Snapshot fuer Objekt-JSONB/Pilot-Analyse folgt im Frontend (M3).
 */

const express = require('express');
const { authenticate, requireVerified } = require('../middleware/auth');   /* v2138 */
const aiCreditsService = require('../services/aiCreditsService');
const creditAlert = require('../services/creditAlert'); // v554
const _kosten = require('../services/kostenFreigabe');   /* v3296 · Flow Punkt 6 */
const kiVerbrauch = require('../services/kiVerbrauch');   /* v3318 */

const router = express.Router();

// Interner mb-backend (Service-Name im dealpilot-net). Per ENV ueberschreibbar.
const MB_BASE = (process.env.MB_BACKEND_URL || 'http://mb-backend:4000/api/v1/marktbericht').replace(/\/+$/, '');

/* v1183: die Meldung nennt die Leistung beim Namen. „Nicht genug Kerosin im
   Tank" sagte weder, WAS fehlt, noch WIE VIEL — und wer drei getrennte
   Kontingente hat, braucht genau diese Auskunft. */
const _KEIN_KONTINGENT = {
  mpi:      'Keine Marktpreisindikation mehr frei.',
  mpi_plus: 'Keine erweiterte Marktpreisindikation mehr frei.',
  wev:      'Keine Wertermittlung nach ImmoWertV mehr frei.'
};

// STILLGELEGT v1183 — alte Kerosin-Tarife in Litern.
/* WKERO-1 · Kerosin nach Stufe. Die Stufe kommt aus der Zielfrage im
 * Formular (wert_stufe 1..3) und steht im Berichts-Payload. */
const COST = { fast: 2, full: 5, wertermittlung: 12 }; // v554: Vollbericht 4->5 L

/* ─── v1125-stufenpreis ───────────────────────────────────────────────────
   BEFUND (2026-08-11, an beiden Enden gemessen): die Oberflaeche bewarb
   Stufe 1 mit 2 L, abgebucht wurden 5 L. Grund: der 2-L-Zweig hing am
   Kennzeichen `fast`, und das kam nie an — `fastMode` existiert im ganzen
   Frontend nur in der Zeile, die es abfragt. `COST.fast` war toter Code.

   Marcels Entscheidung: DREI ECHTE PREISE (Weg 3), plus "spaeter vertiefen
   kostet nur die Differenz".

   `fast`/`schnell` bleiben als Altlast gueltig und bedeuten Stufe 1 — sonst
   wuerde ein alter Aufruf ohne wert_stufe teurer. */
const STUFENPREIS = { 1: COST.fast, 2: COST.full, 3: COST.wertermittlung };

function _stufeAus(body) {
  var st = parseInt((body && body.wert_stufe) || 0, 10);
  if (!(st >= 1 && st <= 3)) st = (body && (body.fast || body.schnell)) ? 1 : 2;
  if (body && (body.fast || body.schnell)) st = Math.min(st, 1);
  return st;
}

/* ── v1154-EINEQUELLE · Der Aufpreis, an EINER Stelle gerechnet ──────────
   Die Differenz-Formel stand zweimal im Haus: hier in `_kerosinKosten()`
   (was ABGEBUCHT wird) und in `GET /stufenpreis` (was ANGEKUENDIGT wird).
   Beide rechneten dasselbe — nachgeprueft am 12.08. Zeile fuer Zeile.

   Genau das ist die Gefahr: laufen sie auseinander, wird 3 L angekuendigt
   und 5 L gebucht. Das ist im Haus schon passiert (Marcels GELD-Befund
   „Stufe 1 bewirbt 2 L, abgebucht werden 5 L", behoben in v1125), und die
   Doppelliste ist im Marktbericht dreimal aufgetreten: FEHLT_TEXT gegen
   BEDARF (v1126d), BEDARF gegen VERFAHREN[].pflicht (v1152) und hier.

   Deshalb: eine Funktion, zwei Aufrufer. Das Verhalten ist unveraendert —
   `STUFENPREIS[st] || COST.full` ist der alte Rueckfall aus dieser Datei
   fuer eine unbekannte Stufe; fuer 1..3 greift er nie. */
function _aufpreis(stufe, bezahlt) {
  var voll = STUFENPREIS[stufe] || COST.full;
  if (bezahlt >= stufe) return 0;                    /* diese Tiefe ist bezahlt */
  if (bezahlt >= 1) return Math.max(0, voll - (STUFENPREIS[bezahlt] || 0));
  return voll;
}

/* ─── v1183 · Dieselbe Regel, nur ohne Liter ────────────────────────────
   Gezaehlt wird jetzt je Leistungsart, nicht in einem gemeinsamen Tank.
   Marcels Regel bleibt Wort fuer Wort dieselbe — „man darf spaeter
   vertiefen und es kostet nur die Differenz" —, sie wird nur einfacher:

     schon bezahlt >= Zielstufe  ->  nichts faellig
     sonst                       ->  EINE Bewertung der Zielstufe

   Wer Stufe 2 bezahlt hat und auf 3 vertieft, zahlt genau eine
   Wertermittlung — und nicht noch einmal die Marktpreisindikation, die er
   schon hat. Ein Differenzbetrag entsteht gar nicht erst, weil es keine
   gemeinsame Einheit mehr gibt, in der man ihn ausdruecken muesste.

   Rueckgabe: 0 = nichts faellig, sonst die zu buchende Stufe (1..3). */
function _faelligeStufe(stufe, bezahlt) {
  var st = parseInt(stufe, 10);
  if (!(st >= 1 && st <= 3)) return 0;
  return (bezahlt >= st) ? 0 : st;
}

/* Der Preis. Die schon bezahlte Stufe kommt aus dem eigenen Kerosin-Log,
   NIEMALS aus dem Body — sonst behauptet der Client einfach, er habe
   bezahlt. Rueckgabe 0 heisst: nichts nachzufordern. */
async function _kerosinKosten(userId, body, externalRef) {
  var bezahlt = 0;
  try { bezahlt = await aiCreditsService.bezahlteStufeMarktbericht(userId, externalRef); } catch (e) { bezahlt = 0; }
  return _aufpreis(_stufeAus(body), bezahlt);
}

/* v1183: dieselbe Quelle, dieselbe Regel — die schon bezahlte Stufe kommt
   aus dem eigenen Log, NIEMALS aus dem Body. Eine vom Browser
   mitgeschickte „ich habe schon bezahlt" waere ein Freifahrtschein. */
async function _faelligeStufeFuer(userId, body, externalRef) {
  var bezahlt = 0;
  try { bezahlt = await aiCreditsService.bezahlteStufeMarktbericht(userId, externalRef); } catch (e) { bezahlt = 0; }
  return _faelligeStufe(_stufeAus(body), bezahlt);
}

// Generischer Forward an den mb-backend. Nutzt globalen fetch (Node >=18).
async function forward(method, path, opts) {
  opts = opts || {};
  const url = MB_BASE + path + (opts.query ? ('?' + opts.query) : '');
  const init = { method: method, headers: {} };
  if (opts.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  const r = await fetch(url, init);
  const text = await r.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text }; }
  return { status: r.status, data: data };
}

function qstr(req) {
  const s = new URLSearchParams(req.query || {}).toString();
  return s || null;
}

/* v942-userbind
 * ──────────────────────────────────────────────────────────────────────────
 * Bis v941 reichte der Proxy die Query BLIND weiter -> das mb-Backend kannte
 * ueberhaupt keine Benutzer (grep user_id = 0 Treffer in api.js). Jeder
 * eingeloggte Nutzer konnte /objects und /reports/one?id=N von JEDEM lesen.
 * Ab jetzt: user_id kommt IMMER aus req.user.id, NIE aus der Browser-Query.
 * Ein mitgeschickter user_id-Parameter wird bewusst ueberschrieben.
 */
function qstrUser(req) {
  const p = new URLSearchParams(req.query || {});
  p.set('user_id', String(req.user.id));
  return p.toString();
}

/* Kuerzel-Auffrischung: die mb-DB (dealpilot-mb-db) kann nicht auf
 * dealpilot-postgres.objects joinen. object_label ist im Snapshot eingefroren;
 * hier holen wir den aktuellen Stand, solange das Objekt noch existiert.
 * Geloeschtes Objekt -> der eingefrorene Wert bleibt lesbar. */
async function labelMap(req, refs) {
  const out = {};
  const ids = [...new Set((refs || []).filter(function (r) {
    return typeof r === 'string' && /^[0-9a-f-]{8,}$/i.test(r);
  }))];
  if (!ids.length) return out;
  try {
    const db = req.app.get('db');
    if (!db) return out;
    const r = await db.query(
      'SELECT id, kuerzel, name, seq_no FROM objects WHERE user_id = $1 AND id = ANY($2::uuid[])',
      [req.user.id, ids]
    );
    (r.rows || []).forEach(function (o) {
      out[String(o.id)] = o.kuerzel || o.seq_no || o.name || null;
    });
  } catch (e) { console.warn('[marktbericht] labelMap:', e.message); }
  return out;
}

function readGetLabelled(path, pick) {
  return async function (req, res) {
    try {
      const out = await forward('GET', path, { query: qstrUser(req) });
      if (out.status === 200 && out.data) {
        const list = pick(out.data) || [];
        const map = await labelMap(req, list.map(function (h) { return h && h.external_ref; }));
        list.forEach(function (h) {
          if (h && h.external_ref && map[String(h.external_ref)]) h.object_label = map[String(h.external_ref)];
        });
      }
      res.status(out.status).json(out.data);
    } catch (e) {
      res.status(502).json({ error: 'mb_unreachable', message: e.message });
    }
  };
}

// ── Health (public, 0 L) ─────────────────────────────────────────────────────
router.get('/health', async function (req, res) {
  try {
    const out = await forward('GET', '/health');
    res.status(out.status).json(out.data);
  } catch (e) {
    res.status(502).json({ error: 'mb_unreachable', available: false, message: e.message });
  }
});

// ── Read-Endpoints (auth, 0 L) ───────────────────────────────────────────────
function readGet(path) {
  return async function (req, res) {
    try {
      const out = await forward('GET', path, { query: qstrUser(req) }); /* v942 */
      res.status(out.status).json(out.data);
    } catch (e) {
      res.status(502).json({ error: 'mb_unreachable', message: e.message });
    }
  };
}
router.get('/reports/replay', authenticate, readGet('/reports/replay'));
router.get('/reports/fixtures', authenticate, readGet('/reports/fixtures'));
router.get('/objects', authenticate, readGetLabelled('/objects', function (d) { return d.objects; }));           /* v942 */
router.get('/objects/history', authenticate, readGetLabelled('/objects/history', function (d) { return d.history; })); /* v942 */
/* v6640 · Marcel 08.12.2026 (Habighorst 17): Berichte ohne Objektbezug (alte Marktbericht-App, object_key geo:…) an
   derselben Anschrift als VORSCHLAG in der Berichtsliste am Objekt, zugeordnet nur auf Klick. Die Anschrift kommt aus der
   Objekt-Tabelle des angemeldeten Nutzers, nie aus dem Browser; das mb-Backend prüft sie genau (lib/bericht_zuordnung.js). */
async function _objektAnschrift(req, ref) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(ref || ''))) return null;
  const { query } = require('../db/pool');
  const r = await query("SELECT data::jsonb->>'str' AS str, data::jsonb->>'hnr' AS hnr, data::jsonb->>'plz' AS plz FROM objects WHERE id = $1 AND user_id = $2", [ref, req.user.id]);
  return r.rows[0] || null;
}
router.get('/objects/ohne-bezug', authenticate, async function (req, res) {
  try {
    const o = await _objektAnschrift(req, req.query && req.query.ref);
    if (!o) return res.status(404).json({ error: 'objekt_nicht_gefunden' });
    const p = new URLSearchParams({ user_id: String(req.user.id), str: o.str || '', hnr: o.hnr || '', plz: o.plz || '' });
    const out = await forward('GET', '/objects/ohne-bezug', { query: p.toString() });
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
router.post('/objects/zuordnen', authenticate, async function (req, res) {
  try {
    const b = req.body || {};
    const o = await _objektAnschrift(req, b.ref);
    if (!o) return res.status(404).json({ error: 'objekt_nicht_gefunden' });
    const out = await forward('POST', '/objects/zuordnen', { body: { user_id: String(req.user.id), report_id: b.report_id, ref: String(b.ref), str: o.str, hnr: o.hnr, plz: o.plz } });
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
/* v2630 · indikativer Beleihungswert-Check aus den gespeicherten Berichten (kein Abruf, keine Kosten) */
router.post('/beleihungswert', authenticate, async function (req, res) {
  try {
    const body = Object.assign({}, req.body || {}, { user_id: req.user && req.user.id });
    const out = await forward('POST', '/beleihungswert', { body: body });
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});

/* v5130 KK6, v5180e1 wieder eingesetzt · Haus-Check aus dem gespeicherten Marktbericht des Objekts (Eigennutzer-Modus, hinter der Vorschau
   eigennutzer). Wert ueber die Weissliste des Einzel-Checks, Beleihungswert nach § 4 Abs. 2, Umfeld. */
router.post('/hauscheck-objekt', authenticate, async function (req, res) {
  try {
    const vorschau = require('../services/vorschau');
    if (!(await vorschau.darf(req.user, 'eigennutzer'))) return res.status(403).json({ error: 'nicht_freigeschaltet' });
    const body = Object.assign({}, req.body || {}, { user_id: req.user && req.user.id });
    const out = await forward('POST', '/hauscheck-objekt', { body: body });
    const j = out.data || {};
    if (out.status !== 200 || !j.verfuegbar) return res.status(out.status === 200 ? 200 : out.status).json({ verfuegbar: false, grund: j.grund || j.error || 'dienst' });
    const ec = require('../services/einzelcheck'), hc = require('../services/hausCheck');
    const ref = Object.assign({}, j.data.ref || {}, { wert_stufe: (j.data.ref && j.data.ref.wert_stufe) || 3 });
    const m = ec.marktAus({ data: Object.assign({}, j.data, { ref: ref }) });
    /* v5180e1 · der volle gespeicherte Bericht (GET /reports/one, nur eigener Nutzer) fuer Markt am Ort, Region und Karte,
       genauso aufbereitet wie beim bezahlten Haus-Check (hausCheck.marktAmOrt, regionAus, einzelcheck.karteHolen). Faellt still
       weg, wenn der Bericht nicht lesbar ist. */
    let voll = null, karte = null;
    try {
      const r1 = await forward('GET', '/reports/one', { query: 'id=' + encodeURIComponent(j.report_id) + '&user_id=' + encodeURIComponent(req.user.id) });
      if (r1.status === 200 && r1.data && r1.data.data) voll = { data: Object.assign({}, r1.data.data, { ref: ref }) };
    } catch (e) { voll = null; }
    const mv = voll ? ec.marktAus(voll) : m;
    try { const kt = await ec.karteHolen((voll && voll.data.address) || j.data.address); if (kt) karte = kt.bild; } catch (e) { karte = null; }
    /* v5300h2 · Erbbaurecht (Habighorst 17): der Wert des Hauses ist der Wert des Erbbaurechts, gerechnet im
       Marktbericht am fuehrenden Verfahren (cross_check.erbbaurecht). Nur wenn dieselbe Volleigentumszahl zugrunde
       liegt, sonst bleibt der Wert wie er ist. */
    /* v5340e4 · eine Stelle fuer beide Wege (bezahlter Haus-Check und Eigennutzer-Modus), mit Rechenweg aus dem Bericht */
    const _hw = hc.mitErbbaurecht(hc.hausWert(m.wert), (voll && voll.data && voll.data.cross_check) || (j.data && j.data.cross_check));
    res.json({ verfuegbar: true, report_id: j.report_id, stand: j.created_at, wert: _hw, belw: hc.belwAus(j.beleihungswert), umfeld: hc.umfeldAus(j.umfeld),
      lage: mv.lage || null, vergleichsmiete: mv.vergleichsmiete || null, markt: mv.markt ? { qm: mv.markt.qm, miete_qm: mv.markt.miete_qm } : null, stichtag: mv.stichtag || null, karte,
      am_ort: voll ? (function () { try { return hc.marktAmOrt(voll, mv); } catch (e) { return null; } })() : null,
      region: voll ? (function () { try { return hc.regionAus(voll); } catch (e) { return null; } })() : null });
  } catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});


/* v972b: KI-Trend-Text. v1183: im Plan enthalten — er ist ein Begleittext
   zu einem Verlauf, keine Bewertung, und passt in keines der drei
   Kontingente. Der Aufruf wird weiter protokolliert, damit die Nutzung
   sichtbar bleibt, aber nichts mehr abgezogen. */
router.post('/verlauf-text', authenticate, async function (req, res) {
  try {
    /* v3318 · der Verlaufstext zaehlt in den Monatsdeckel (im Plan, kein Kontingent) */
    try { await kiVerbrauch.vorAufruf({ userId: req.user.id, endpunkt: 'marktbericht/verlauf-text' }); }
    catch (e) { if (kiVerbrauch.antwortBeiSperre(res, e)) return; }
    const out = await forward('POST', '/verlauf-text', { query: qstrUser(req), body: req.body || {} });
    try { kiVerbrauch.erfasseFremdPosten(out.data && out.data.ki_posten, { userId: req.user.id, endpunkt: 'marktbericht/verlauf-text', funktion: 'marktbericht-verlauf-text' }); if (out.data) delete out.data.ki_posten; } catch (e) {}
    if (out.status >= 400) return res.status(out.status).json(out.data);
    const gotText = !!(out.data && out.data.text);
    if (gotText) { try { await aiCreditsService.logExtract(req.user.id, 'marktbericht:verlauf-text'); } catch (e) {} }
    res.status(200).json(Object.assign({}, out.data, { _kontingent: { charged: 0 } }));
  } catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
router.get('/reports/one', authenticate, readGet('/reports/one')); /* v895g-reportbyid */
/* v966-delete: Marktbericht endgueltig loeschen. Durchgereicht an das
 * mb-backend (dort Transaktion + Besitz-Nachweis am Snapshot). user_id haengt
 * qstrUser() an — aus dem Token, nie aus dem Browser (v942-userbind). 0 L. */
router.delete('/reports/:id', authenticate, async function (req, res) {
  try {
    const rid = parseInt(req.params.id, 10);
    if (!rid) return res.status(400).json({ error: 'report_id erforderlich' });
    const out = await forward('DELETE', '/reports/' + rid, { query: qstrUser(req) });
    res.status(out.status).json(out.data);
  } catch (e) {
    res.status(502).json({ error: 'mb_unreachable', message: e.message });
  }
});

/* ─── v1126-stufenpreis-lesen ──────────────────────────────────────────────
   Was kostet der naechste Bericht fuer dieses Objekt WIRKLICH?

   Die Oberflaeche soll den faelligen Betrag am Knopf zeigen ("noch 10 L"),
   statt die Ermaessigung nur zu behaupten. Dafuer muss sie die bezahlte
   Stufe kennen — und die steht nur im Kerosin-Log.

   REIN LESEND, und der Browser erfaehrt nichts, was er nicht ohnehin gleich
   bezahlt. Die Objektkennung kommt aus der Query, die Benutzerkennung
   IMMER aus req.user.id — nie aus dem Browser (dieselbe Regel wie
   qstrUser, v942-userbind). Ein fremdes ref liefert damit hoechstens die
   eigene Historie, nie die eines anderen Nutzers. */
router.get('/stufenpreis', authenticate, async function (req, res) {
  try {
    const ref = (req.query && (req.query.ref || req.query.external_ref)) || null;
    const bezahlt = await aiCreditsService.bezahlteStufeMarktbericht(req.user.id, ref);
    /* v1154-EINEQUELLE · Dieselbe Funktion, die auch abbucht. Was hier
       angekuendigt wird, KANN damit nicht mehr von der Abbuchung abweichen. */
    const faellig = {};
    for (var s = 1; s <= 3; s++) faellig[s] = _aufpreis(s, bezahlt);
    /* v1183: was WIRKLICH faellig ist, steht jetzt in `kosten` — je Stufe
       entweder nichts oder genau eine Bewertung der zugehoerigen Art.
       `preise`/`faellig` bleiben als Liter-Felder stehen, bis der letzte
       alte Aufrufer weg ist; sie duerfen nichts mehr steuern. */
    const kosten = {};
    for (var t = 1; t <= 3; t++) {
      const st = _faelligeStufe(t, bezahlt);
      kosten[t] = st ? { anzahl: 1, art: aiCreditsService.STUFE_ART[st] } : { anzahl: 0, art: null };
    }
    res.json({ bezahlte_stufe: bezahlt, kosten: kosten, preise: STUFENPREIS, faellig: faellig });
  } catch (e) {
    /* Im Fehlerfall den vollen Preis melden — lieber zu viel angekuendigt
       als eine Ermaessigung versprochen, die es nicht gibt. */
    const kosten = { 1: { anzahl: 1, art: 'mpi' }, 2: { anzahl: 1, art: 'mpi_plus' }, 3: { anzahl: 1, art: 'wev' } };
    res.json({ bezahlte_stufe: 0, kosten: kosten, preise: STUFENPREIS, faellig: Object.assign({}, STUFENPREIS), _hinweis: 'fallback' });
  }
});

// ── Abruf-Endpoints (auth + Kerosin) ─────────────────────────────────────────
async function runReport(req, res) {
  try {
    const body = req.body || {};
    const fast = !!(body.fast || body.schnell);

    // v557-rich-body: zwei Eingabeformen.
    // (1) Rich-Body (eingebettetes Marktbericht-Frontend): {address, living_area, ...} -> mb /reports/generate
    // (2) DealPilot-Objekt (Karten/QC): {object|dealpilot} -> mb /reports/from-dealpilot
    const isRich = (body.address != null || body.living_area != null || body.property_type != null) && !body.object && !body.dealpilot;
    const obj = body.object || body.dealpilot || body;
    const externalRef = body.external_ref || body.objId ||
                        (obj && (obj.id || obj.objId)) || null;

    /* v1125-stufenpreis: externalRef muss VOR dem Preis stehen — die schon
       bezahlte Stufe haengt daran. Deshalb ist der Block hierher gewandert. */
    /* v1183: faellig ist eine STUFE, kein Literbetrag. 0 = schon bezahlt. */
    const stufe = await _faelligeStufeFuer(req.user.id, body, externalRef);   /* WKERO-2 */

  /* v1251 · Die Schranke steht VOR der Leistung.
     Bis hierher wurde erst geliefert und dann gebucht — und die Buchung
     durfte scheitern, ohne dass jemand hinsah. Ein Starter-Konto bekam
     damit die erweiterte Marktpreisindikation und die Wertermittlung,
     obwohl sein Kontingent dort 0 ist.
     Stufe 0 heisst „diese Tiefe ist schon bezahlt" und wird
     durchgelassen. */
  if (stufe > 0) {
    /* v3357 · Partnerplatz: Recht und Monatskontingent, das der Partner gesetzt hat */
    try { const _pr = await require('../services/partnerKunden').marktberichtErlaubt(req.user.id);
      if (!_pr.ok) return res.status(403).json({ error: 'partner_recht', message: _pr.message }); } catch (e) {}
    const darf = await aiCreditsService.pruefeStufe(req.user.id, stufe);
    if (!darf.ok) {
      const WAS = { mpi: 'Marktpreisindikation',
                    mpi_plus: 'erweiterte Marktpreisindikation',
                    wev: 'Wertermittlung nach ImmoWertV' };
      const AB = { mpi: 'starter', mpi_plus: 'investor', wev: 'pro' };
      return res.status(402).json({
        error: 'kein_kontingent',
        art: darf.art || null,
        stufe: stufe,
        message: 'Fuer die ' + (WAS[darf.art] || 'Bewertung') +
                 ' ist dein Kontingent aufgebraucht.',
        upgrade_to: AB[darf.art] || 'investor'
      });
    }
  }

    /* Vorabpruefung: hat der Nutzer diese Bewertungsart ueberhaupt noch?
       Geprueft wird genau die Art, die faellig ist — wer keine
       Wertermittlung mehr hat, darf trotzdem eine Marktpreisindikation
       ziehen. Ein gemeinsamer Tank konnte das nicht unterscheiden. */
    const status = await aiCreditsService.getStatus(req.user.id);
    if (stufe > 0) {
      const art = aiCreditsService.STUFE_ART[stufe];
      const k = status.arten && status.arten[art];
      if (!k || k.rest < 1) {
        return res.status(402).json({
          error: _KEIN_KONTINGENT[art] || 'Kontingent aufgebraucht.',
          needs_credits: true,
          art: art,
          required: 1,
          credits: status
        });
      }
    }
    /* v942-userbind: Besitzer + Kuerzel wandern mit in den Snapshot. */
    /* v3296 · Flow Investor Punkt 6: kostet der Abruf etwas, braucht ein Schluessel mit Bereich flow (Makler-Hub)
       einen eingeloesten kosten_token - sonst 402 mit Weg. Der Telegram-Bot schickt seinen Token selbst mit.
       Der Browser (Sitzung) bestaetigt in der Oberflaeche und bleibt wie bisher. */
    const _kt = body.kosten_token || req.headers['x-kosten-token'] || null;
    delete body.kosten_token;
    if (stufe > 0 && _kosten.tokenPflicht(req, _kt)) {
      const _ein = await _kosten.einloesen(req.user.id, _kt, { stufe: stufe, objekt_ref: externalRef });
      if (!_ein.ok) {
        return res.status(402).json({ error: 'kosten_freigabe_fehlt', code: _ein.code, message: _ein.meldung,
          stufe: stufe, art: aiCreditsService.STUFE_ART[stufe], objekt_id: externalRef || null });
      }
      req._kostenFreigabeId = _ein.id;
    }
    const _lm = await labelMap(req, [externalRef]);
    const objectLabel = (externalRef && _lm[String(externalRef)]) || null;
    let out;
    if (isRich) {
      /* v1435 · Backlog v22 Punkt 7: der Bericht bekommt die Stufe, die hier
         abgerechnet wurde (_stufeAus: fast deckelt auf 1) - nicht die rohe
         Angabe aus dem Body. Der Rechenkern gibt danach nur aus, was zur
         Stufe gehoert. */
      out = await forward('POST', '/reports/generate', {
        body: Object.assign({}, body, { user_id: req.user.id, object_label: objectLabel, wert_stufe: _stufeAus(body) })
      });
    } else {
      out = await forward('POST', '/reports/from-dealpilot', {
        body: {
          object: obj,
          overrides: Object.assign({}, body.overrides || {}, {
            external_ref: externalRef,
            fast: fast,
            user_id: req.user.id,
            object_label: objectLabel,
            /* v1435: bisher fehlte die Stufe hier ganz - abgerechnet wurde
               Stufe 2, der Bericht hielt sich fuer Stufe 1. */
            wert_stufe: _stufeAus(body)
          })
        }
      });
    }

    if (out.status >= 400) {
      if (req._kostenFreigabeId) await _kosten.zurueck(req._kostenFreigabeId);   /* v3296: nichts abgebucht -> Token wieder frei */
      return res.status(out.status).json(out.data);
    }

    // v554: no-data-Gate -> wenn GeoMap keine Bewertung lieferte (z.B. Guthaben 0),
    // KEIN Kerosin abbuchen und dem Frontend no_data signalisieren.
    var _d = out.data || {};
    var _dd = _d.data || _d;
    var _val = _dd.valuation && _dd.valuation.market_value;
    var _hasValue = !!(_val && (_val.estimated || _val.estimated === 0) && _val.estimated > 0);
    var _c = _d.cost || {};
    var _bal = (typeof _c.geomap_balance_eur === 'number') ? _c.geomap_balance_eur : null;
    /* v3318 · KI-Kosten des Berichts: der mb-Dienst meldet Modell + usage, gerechnet wird hier
       (services/kiVerbrauch.js). Bis v3317 blieb openai_eur in jeder Zeile leer. */
    var _kiEur = kiVerbrauch.erfasseFremdPosten(_c.openai_posten, { userId: req.user.id, endpunkt: 'marktbericht/' + (fast ? 'fast' : 'full'), funktion: 'marktbericht' });
    try { if (_d.cost) delete _d.cost.openai_posten; } catch (e) {}

    if (!_hasValue) {
      if (req._kostenFreigabeId) await _kosten.zurueck(req._kostenFreigabeId);   /* v3296: keine Daten, nichts abgebucht */
      // Kosten-Log (ohne Kerosin), ok=false
      try {
        const db = req.app.get('db');
        if (db) await db.query(
          'INSERT INTO marktbericht_cost_log (user_id, kind, liters, geomap_eur, geomap_balance_eur, address, ok, openai_eur) VALUES ($1,$2,$3,$4,$5,$6,false,$7)',
          [req.user.id, (fast ? 'qc' : 'voll'), 0,
           (typeof _c.geomap_eur === 'number' ? _c.geomap_eur : null), _bal,
           ((obj && ((obj.plz || '') + ' ' + (obj.ort || ''))) || body.address || '').trim() || null, _kiEur]
        );
      } catch (e) { console.warn('[marktbericht] cost-log no-data failed:', e.message); }
      return res.status(200).json(Object.assign({}, out.data, { no_data: true, _kerosin: { charged: 0, mode: (fast ? 'fast' : 'full') } }));
    }

    // Erfolg -> Kerosin abziehen (best effort; blockt Bericht nicht).
    /* v1125-stufenpreis: Bei cost === 0 GAR NICHT buchen. consume() zieht
       intern `Math.max(1, cost)` — ein Aufruf mit 0 wuerde 1 L kosten und
       aus "schon bezahlt" ein "kostet doch was" machen.
       wert_stufe wandert in die meta, damit die naechste Vertiefung die
       bezahlte Tiefe kennt, ohne sie aus dem Preis zu erraten. */
    if (stufe > 0) {
      try {
        await aiCreditsService.consumeStufe(
          req.user.id, stufe,
          'marktbericht:' + (fast ? 'fast' : 'full'),
          { fast: fast, external_ref: externalRef }
        );
      } catch (e) {
        console.warn('[marktbericht] Kontingent-Buchung fehlgeschlagen:', e.message);
      }
    }

    // v554-cost-log: Kostentracking + Schwellen-Check
    try {
      const db = req.app.get('db');
      if (db) {
        await db.query(
          'INSERT INTO marktbericht_cost_log (user_id, kind, liters, geomap_eur, geomap_balance_eur, address, ok, openai_eur) VALUES ($1,$2,$3,$4,$5,$6,true,$7)',
          [req.user.id, (fast ? 'qc' : 'voll'), stufe,
           (typeof _c.geomap_eur === 'number' ? _c.geomap_eur : null), _bal,
           ((obj && ((obj.plz || '') + ' ' + (obj.ort || ''))) || body.address || '').trim() || null, _kiEur]
        );
        // Schwellen-Mail bei niedrigem GeoMap-Guthaben (best effort)
        if (_bal != null) { try { await creditAlert.checkAndAlert(db, _bal); } catch (e) {} }
      }
    } catch (e) { console.warn('[marktbericht] cost-log failed:', e.message); }

    // v559: mb-Antwort UNVERAENDERT durchreichen, Kerosin als Zusatzfeld.
    var _resp = Object.assign({}, out.data, { _kontingent: { charged: stufe ? 1 : 0, art: stufe ? aiCreditsService.STUFE_ART[stufe] : null, mode: (fast ? 'fast' : 'full') } });
    res.status(200).json(_resp);
  } catch (e) {
    if (req._kostenFreigabeId) await _kosten.zurueck(req._kostenFreigabeId);   /* v3296 */
    res.status(502).json({ error: 'mb_unreachable', message: e.message });
  }
}
// v557: Read-Hilfen fuer das eingebettete Marktbericht-Frontend (auth, 0 L)
/* v3176 · Bilder BINAER durchreichen. readGet las das JPEG mit r.text() und schickte es als
   JSON {"raw": "..."} - jede Karte, die durch diesen Proxy ging, kam kaputt an (gemessen am
   Marktbericht Profi: 168 kB JSON statt image/jpeg). Kein JSON-Fehlertext nach aussen ausser
   beim Fehlschlag. */
function readBild(path) {
  return async function (req, res) {
    try {
      const r = await fetch(MB_BASE + path + '?' + qstrUser(req));
      const typ = r.headers.get('content-type') || '';
      if (!r.ok || !/^image\//.test(typ)) {
        const t = await r.text().catch(function () { return ''; });
        let d; try { d = JSON.parse(t); } catch (e) { d = { error: 'kein_bild' }; }
        return res.status(r.ok ? 502 : r.status).json(d);
      }
      const buf = Buffer.from(await r.arrayBuffer());
      res.set('Content-Type', typ);
      res.set('Cache-Control', 'private, max-age=86400');
      res.status(200).send(buf);
    } catch (e) {
      res.status(502).json({ error: 'mb_unreachable', message: e.message });
    }
  };
}
router.get('/static-map', authenticate, readBild('/static-map'));
router.get('/streetview', authenticate, readBild('/streetview'));
router.get('/isoline', authenticate, readGet('/isoline'));
router.get('/geocode/autocomplete', authenticate, readGet('/geocode/autocomplete'));
router.get('/location-finder/meta', authenticate, readGet('/location-finder/meta'));
router.get('/zensus/objekt', authenticate, readGet('/zensus/objekt'));
router.get('/lage/gemessen', authenticate, readGet('/lage/gemessen'));   /* v2175 · Lage gemessen */
router.get('/jahreswerte/angebotsabschlag', authenticate, readGet('/jahreswerte/angebotsabschlag'));   /* v3021 · eine Quelle fuer den Marktdurchschnitt */
/* v3260 · ausserhalb von Staging nur freigegebene Mietspiegel-Werte (Datei-Feld freigabe: 'gesperrt' = Rechtevorbehalt,
   Marcel 09.11.2026: bis zur Klaerung nicht auf Prod). Erkannt an APP_URL/APP_DOMAIN des Haupt-Backends. */
/* v5960 · der Rumpf als Funktion: der Claude-Connector (services/mcp/mietspiegel.js) ruft GENAU diese Stelle, keine zweite
   Rechnung. opts.nurFrei: immer nur freigegebene Werte (die Ausgabe an Claude verlaesst DealPilot, das gilt auch auf Staging). */
async function mietspiegelHolen(userId, query, opts) {
  const p = new URLSearchParams(query || {});
  p.set('user_id', String(userId));
  p.delete('nur_frei');
  const staging = /staging|localhost|127\.0\.0\.1/i.test(String(process.env.APP_URL || '') + ' ' + String(process.env.APP_DOMAIN || ''));
  if (!staging || (opts && opts.nurFrei)) p.set('nur_frei', '1');
  return forward('GET', '/mietspiegel', { query: p.toString() });
}
router.mietspiegelHolen = mietspiegelHolen;
router.mbHolen = (pfad, query) => forward('GET', pfad, { query: new URLSearchParams(query || {}).toString() });   /* v5960 · /ags, /schnell/ort */
router.get('/mietspiegel', authenticate, async function (req, res) {
  try {
    const out = await mietspiegelHolen(req.user.id, req.query);
    res.status(out.status).json(out.data);
  } catch (e) {
    res.status(502).json({ error: 'mb_unreachable', message: e.message });
  }
});   /* v3250 · Mietspiegel-Verzeichnis je AGS (Datei im mb-Image, 0 Kontingent) */
/* v7330 · Quick-Check der App mit Mieterliste aus dem Import: Leerstand getrennt (Bestand je Wohnung, Neuvermietung der leeren Einheiten).
   Rechnet DIESELBE Mietleiter wie der Connector (mcp/qcMieten.teileFuerDaten → mieterhoehung.rechnenDaten), nichts gespeichert, kein
   Kontingent. Antwort { ok, teile } (teile null ohne leere Wohnung). Nur die Felder, die die Mietleiter liest. */
router.post('/mieten-je-wohnung', authenticate, async function (req, res) {
  try {
    const b = req.body || {};
    const t = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
    const FELD = ['nr', 'lage', 'art', 'wfl', 'ist', 'status', 'mv_art', 'mv_beginn', 'mv_letzte_erhoehung', 'mv_letzte_erhoehung_betrag', 'mv_naechste_anpassung', 'vgl_qm'];
    const einh = (Array.isArray(b.einheiten) ? b.einheiten : []).slice(0, 200).map((e) => {
      const o = {}; if (!e || typeof e !== 'object') return null;
      FELD.forEach((k) => { if (e[k] != null && e[k] !== '') o[k] = t(e[k], 40); });
      return o;
    }).filter(Boolean);
    if (!einh.length) return res.status(400).json({ ok: false, error: 'einheiten_fehlen' });
    const data = { str: t(b.str, 120), hnr: t(b.hnr, 12), plz: t(b.plz, 5), ort: t(b.ort, 80), baujahr: t(b.baujahr, 4), objart: t(b.objart, 10) || 'MFH', _mfh: { einheiten: einh } };
    /* v7400b · Angebotsmiete des Quick-Checks (QcAuswertung.angebotQm aus der Marktpreisindikation), dieselbe wie im Connector */
    const aq = Number(b.angebot_qm);
    const r = await require('../services/mcp/qcMieten').teileFuerDaten({ userId: req.user.id }, { id: null, objektnummer: null, data: data,
      angebot: aq > 0 && aq < 200 ? { qm: aq } : undefined });
    res.json({ ok: true, teile: r ? r.teile : null, einheiten: r ? r.karten.length : 0 });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'mieten_je_wohnung', message: e.message });
  }
});
/* MT3 · 01.12.2026 · Raster der Vergleichsmiete (Knopf „Tabelle“ am Objekt), dieselbe Freigabe-Regel wie /mietspiegel */
/* v6060 · der Rumpf als Funktion wie mietspiegelHolen: das Werkzeug miettabelle des Claude-Connectors
   (services/mcp/miettabelle.js) ruft GENAU diese Stelle. opts.nurFrei: immer nur freigegebene Werte (auch auf Staging). */
async function mietspiegelRasterHolen(userId, query, opts) {
  const p = new URLSearchParams(query || {});
  p.set('user_id', String(userId));
  p.delete('nur_frei');
  const staging = /staging|localhost|127\.0\.0\.1/i.test(String(process.env.APP_URL || '') + ' ' + String(process.env.APP_DOMAIN || ''));
  if (!staging || (opts && opts.nurFrei)) p.set('nur_frei', '1');
  return forward('GET', '/mietspiegel/raster', { query: p.toString() });
}
router.mietspiegelRasterHolen = mietspiegelRasterHolen;
router.get('/mietspiegel/raster', authenticate, async function (req, res) {
  try {
    const out = await mietspiegelRasterHolen(req.user.id, req.query);
    res.status(out.status).json(out.data);
  } catch (e) {
    res.status(502).json({ error: 'mb_unreachable', message: e.message });
  }
});
/* v3026 · Indexreihen (VPI, Nettokaltmieten, Baupreis) fuer die Indexmiete und die Fortschreibung.
   Viele Nutzer, wenig Aenderung (woechentlich): dieser Prozess haelt die Antwort 10 Minuten im
   Speicher und beantwortet If-None-Match mit 304 - ein Nutzerabruf erreicht weder GENESIS noch
   (in 10 Minuten mehr als einmal) das Marktbericht-Backend. Faellt das mb-Backend aus, bleibt
   der letzte Stand bis zu 7 Tage im Speicher; danach 502, und der Browser rechnet mit seinem
   localStorage-Stand. */
const _ir = { data: null, etag: null, geholt: 0 };
router.get('/indexreihen', authenticate, async function (req, res) {
  const alter = Date.now() - _ir.geholt;
  if (!_ir.data || alter > 10 * 60 * 1000) {
    try {
      const out = await forward('GET', '/indexreihen');
      if (out.status === 200 && out.data && out.data.reihen) { _ir.data = out.data; _ir.etag = out.data.etag || null; _ir.geholt = Date.now(); }
    } catch (e) { /* letzter Stand bleibt */ }
  }
  if (!_ir.data || Date.now() - _ir.geholt > 7 * 86400000) return res.status(502).json({ error: 'mb_unreachable' });
  if (_ir.etag) res.set('ETag', _ir.etag);
  res.set('Cache-Control', 'private, max-age=3600');
  if (_ir.etag && req.headers['if-none-match'] === _ir.etag) return res.status(304).end();
  res.json(_ir.data);
});
router.get('/bwk/ansaetze', authenticate, readGet('/bwk/ansaetze'));     /* v2186 · Anlage 3 zum Stichtag */   /* v2162 · Zensus je Objekt */
router.get('/geomap/balance', authenticate, readGet('/geomap/balance'));
router.get('/geomap/timeseries', authenticate, readGet('/geomap/timeseries'));
// v785-boris-proxy: Bodenrichtwert (Open Data, 0 Kerosin) + Geocoding fuer das Objekt-Tab.
router.get('/boris', authenticate, readGet('/boris'));
router.get('/boris/coverage', authenticate, readGet('/boris/coverage'));
router.get('/geocode', authenticate, readGet('/geocode'));
router.get('/flurstueck', authenticate, readGet('/flurstueck'));   /* flurstueck-1 · Gemarkung/Flur/Flurstück, amtliches Liegenschaftskataster */
router.get('/hinterland/vorschlag', authenticate, readGet('/hinterland/vorschlag'));   /* hinterland-1 · Wertansatz Hinterland (Knopf „berechnen“) */
/* v1344c: Die Auskunft "wo bekomme ich diese Werte her" (v1343).
   Dieser Proxy fuehrt eine AUSDRUECKLICHE Pfadliste - wer hier fehlt,
   bekommt 404, auch wenn der Endpunkt im mb-backend laeuft. Gemessen:
   /health gab 200, /quellen 404, und im Container antwortete /quellen
   einwandfrei. Dasselbe Muster wie dealpilot_marktbewertung: die eine
   Seite schickt, die andere hoert nicht zu. */
router.get('/quellen', authenticate, readGet('/quellen'));
/* v1615 · Die zwei Diagnosewege des Registers. Sie liefen im mb-backend
   seit v1083 und waren von aussen NIE erreichbar - dieselbe Positivliste
   wie eine Zeile darueber, dieselbe 404.

   Aufgefallen beim Prod-Rollout am 26.09.2026: ich habe den Registerstand
   ueber die oeffentliche Schnittstelle geprueft, 404 bekommen und daraus
   geschlossen, die Route haenge "unter einem anderen Praefix". Das war
   falsch geraten - der Mount stimmte, die Liste war es. Der Kommentar
   direkt darueber sagt das seit v1344c ausdruecklich; ich habe ihn nicht
   gelesen.

   Beide geben nur das zurueck, was ohnehin im Bericht steht (Zaehlungen
   und amtliche Registersaetze), und beide liegen wie alles hier hinter
   `authenticate`. Sie machen die Abnahme nach einem Rollout ohne
   Container-Zugang moeglich - genau das hat gestern gefehlt. */
router.get('/register/stand', authenticate, readGet('/register/stand'));
router.get('/register/probe', authenticate, readGet('/register/probe'));
router.get('/tiefe-vorab', authenticate, readGet('/tiefe-vorab'));   /* v4630 · welche amtlichen Daten der Ort hat, vor dem Abruf */
router.post('/location-finder', authenticate, async function (req, res) {
  try { const out = await forward('POST', '/location-finder', { body: req.body || {} }); res.status(out.status).json(out.data); }
  catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
/* v1851 · Zwei LESENDE Wege fuer die Automatik-Leiste im Reiter Objekt (N4):
   der amtliche Zins samt GND/RND (seit v1846 im MB-Dienst, bisher nur vom
   Jacoby-Rechner serverseitig gerufen) und der Standardstufen-Vorschlag aus
   den Ausstattungsangaben. Kein Kontingent, kein Bericht, kein Schreiben. */
router.post('/wertparameter/zinssatz', authenticate, async function (req, res) {
  try { const out = await forward('POST', '/wertparameter/zinssatz', { body: req.body || {} }); res.status(out.status).json(out.data); }
  catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
/* vollgeschosse-feld · 07.12.2026 · LESEND: braucht das Modell des Ausschusses (Immobilienrichtwert) beim Haus
   die Geschosszahl? Daran haengt die Zeile unter „Anzahl Etagen“ im Reiter Objekt (js/vollgeschosse-feld.js). */
router.post('/irw/geschosse', authenticate, async function (req, res) {
  try { const out = await forward('POST', '/irw/geschosse', { body: req.body || {} }); res.status(out.status).json(out.data); }
  catch (e) { res.status(502).json({ noetig: false, error: 'mb_unreachable', message: e.message }); }
});
/* stufe3-vorschau-1 · 08.12.2026 · Welche Qualitaetsstufe erreicht ein Bericht Stufe 3 fuer dieses Objekt?
   LESEND, kein Kontingent, keine KI, keine Werte in der Antwort (nur Stufen A, B, N, M, D …). Der Nutzer
   reist fuer die Protokollzeile mit, nie aus dem Browser. js/stufe3-vorschau.js im Reiter Objekt. */
router.post('/stufe3-vorschau', authenticate, async function (req, res) {
  try {
    const b0 = req.body || {};
    const body = { object: b0.object || null, user_id: req.user && req.user.id };
    const out = await forward('POST', '/reports/stufe3-vorschau', { body: body });
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ verfuegbar: false, error: 'mb_unreachable', grund: 'Die Vorschau ist gerade nicht verfügbar.' }); }
});
/* v2430 · Zielbild/Potenzial: Ertragswert je Stufe (Bestand, Mieterhoehung, Zielbild).
   LESEND wie /wertparameter/zinssatz: kein Bericht, kein Kontingent, keine KI. Der
   Nutzer reist mit (fuer die Protokollzeile im MB-Dienst), nie aus dem Browser. */
/* v2431 · Marcel 19.10.2026 (Geld): der Ertragswert gehoert zu Stufe 3. Gerechnet
   wird nur mit Tarif Stufe 3 oder einem Bericht Stufe 3 fuer DIESES Objekt
   (services/ertragswertFreigabe.js). Sonst fragt der Proxy den Dienst gar nicht
   erst und meldet `ertragswert_gesperrt` - Mieten, Zielbild, Kosten und Rendite
   rechnet das Frontend ohnehin selbst. Die Kennung kommt aus dem Body
   (external_ref), gilt aber nur, wenn die Adresse des Berichts zum Objekt passt. */
const ertragswertFreigabe = require('../services/ertragswertFreigabe');
router.post('/potenzial', authenticate, async function (req, res) {
  try {
    const b0 = req.body || {};
    const obj = b0.object || b0.dealpilot || null;
    const ref = b0.external_ref || (obj && (obj.id || obj.objId)) || null;
    const fg = await ertragswertFreigabe.fuerObjekt(req.user.id, ref, obj);
    if (!fg.ok) {
      return res.json({ verfuegbar: false, ertragswert_gesperrt: true, freigabe: { ok: false, grund: fg.grund || null },
        grund: ertragswertFreigabe.HINWEIS_KURZ, hinweis: ertragswertFreigabe.HINWEIS_LANG,
        kennzeichnung: 'Die Ertragswerte nach Mieterhöhung und im Zielbild sind ein Ausblick: Sie unterstellen, dass die höhere Miete erzielt bzw. die Maßnahmen umgesetzt sind. Sie sind kein Verkehrswert nach § 194 BauGB zum heutigen Stichtag. Maßgeblich für den heutigen Wert ist der Ertragswert im Bestand.',   /* v2870 */
        stand: new Date().toISOString().slice(0, 10) });
    }
    const body = Object.assign({}, b0, { user_id: req.user && req.user.id });
    const out = await forward('POST', '/potenzial', { body: body });
    if (out.data && typeof out.data === 'object') out.data.freigabe = { ok: true, weg: fg.weg, report_id: fg.report_id || null };
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ verfuegbar: false, error: 'mb_unreachable', message: e.message }); }
});
/* ══ v2542 · ABRUF „MARKTPREISE" AUS DER PILOT-ANALYSE ═════════════════════
   Marcel 20.10.2026: kostet Guthaben - 1 × erweiterte Marktpreisindikation
   (mpi_plus) je Abruf. Die Schranke steht VOR der Leistung (wie v1251), gebucht
   wird erst nach dem gespeicherten Ergebnis. Ohne Freigabe Stufe 3 bleibt der
   Abruf möglich, aber ohne Ertragswerte (der Dienst lässt sie weg). */
router.post('/potenzial/markt', authenticate, requireVerified, async function (req, res) {
  try {
    const b0 = req.body || {};
    const obj = b0.object || b0.dealpilot || null;
    const ref = b0.external_ref || (obj && (obj.id || obj.objId)) || null;
    const darf = await aiCreditsService.pruefeArt(req.user.id, 'mpi_plus');
    if (!darf.ok) {
      return res.status(402).json({ error: 'kein_kontingent', art: 'mpi_plus',
        message: 'Für den Abruf „Marktpreise" (erweiterte Marktpreisindikation) ist dein Kontingent aufgebraucht.', upgrade_to: 'investor' });
    }
    const fg = await ertragswertFreigabe.fuerObjekt(req.user.id, ref, obj);
    const body = Object.assign({}, b0, { user_id: req.user.id, external_ref: ref, ohne_ertragswert: !fg.ok });
    const out = await forward('POST', '/potenzial/markt', { body: body });
    let charged = 0;
    if (out.status === 200 && out.data && out.data.abruf && out.data.abruf.id) {
      try {
        await aiCreditsService.consumeArt(req.user.id, 'mpi_plus', 'marktbericht:potenzial-markt', { external_ref: ref, abruf_id: out.data.abruf.id });
        charged = 1;
      } catch (e) { console.warn('[marktbericht] Kontingent-Buchung potenzial/markt fehlgeschlagen:', e.message); }
    }
    if (out.data && typeof out.data === 'object') {
      out.data.freigabe = { ok: !!fg.ok, weg: fg.weg || null };
      out.data._kontingent = { charged: charged, art: 'mpi_plus' };
    }
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ verfuegbar: false, error: 'mb_unreachable', message: e.message }); }
});
router.get('/potenzial/markt/verlauf', authenticate, async function (req, res) {
  try {
    const ref = req.query.external_ref ? String(req.query.external_ref) : '';
    const out = await forward('GET', '/potenzial/markt/verlauf',
      { query: 'user_id=' + encodeURIComponent(req.user.id) + (ref ? '&external_ref=' + encodeURIComponent(ref) : '') });
    res.status(out.status).json(out.data);
  } catch (e) { res.status(502).json({ abrufe: [], error: 'mb_unreachable', message: e.message }); }
});
router.post('/ausstattung/vorschlag', authenticate, async function (req, res) {
  try { const out = await forward('POST', '/ausstattung/vorschlag', { body: req.body || {} }); res.status(out.status).json(out.data); }
  catch (e) { res.status(502).json({ error: 'mb_unreachable', message: e.message }); }
});
// v560-stream: echtes NDJSON-Streaming durch den Proxy (Auth + 5L), Lade-Fortschritt bleibt erhalten.
/* v2138: verbraucht Kontingent (consumeStufe) -> Bestaetigung noetig. */
router.post('/reports/generate-stream', authenticate, requireVerified, async function (req, res) {
  const body = req.body || {};
  const fast = !!(body.fast || body.schnell);

  /* v1125-stufenpreis: die Objektkennung zuerst — an ihr haengt die schon
     bezahlte Stufe und damit der Preis. */
  const isRich = (body.address != null || body.living_area != null || body.property_type != null) && !body.object && !body.dealpilot;
  const obj = body.object || body.dealpilot || body;
  const externalRef = body.external_ref || body.objId || (obj && (obj.id || obj.objId)) || null;

  const stufe = await _faelligeStufeFuer(req.user.id, body, externalRef);   /* WKERO-3 */

  /* v1251 · Die Schranke steht VOR der Leistung.
     Bis hierher wurde erst geliefert und dann gebucht — und die Buchung
     durfte scheitern, ohne dass jemand hinsah. Ein Starter-Konto bekam
     damit die erweiterte Marktpreisindikation und die Wertermittlung,
     obwohl sein Kontingent dort 0 ist.
     Stufe 0 heisst „diese Tiefe ist schon bezahlt" und wird
     durchgelassen. */
  if (stufe > 0) {
    /* v3357 · Partnerplatz: Recht und Monatskontingent, das der Partner gesetzt hat */
    try { const _pr = await require('../services/partnerKunden').marktberichtErlaubt(req.user.id);
      if (!_pr.ok) return res.status(403).json({ error: 'partner_recht', message: _pr.message }); } catch (e) {}
    const darf = await aiCreditsService.pruefeStufe(req.user.id, stufe);
    if (!darf.ok) {
      const WAS = { mpi: 'Marktpreisindikation',
                    mpi_plus: 'erweiterte Marktpreisindikation',
                    wev: 'Wertermittlung nach ImmoWertV' };
      const AB = { mpi: 'starter', mpi_plus: 'investor', wev: 'pro' };
      return res.status(402).json({
        error: 'kein_kontingent',
        art: darf.art || null,
        stufe: stufe,
        message: 'Fuer die ' + (WAS[darf.art] || 'Bewertung') +
                 ' ist dein Kontingent aufgebraucht.',
        upgrade_to: AB[darf.art] || 'investor'
      });
    }
  }
  // v1183: Vorab-Check auf die faellige Bewertungsart
  let status;
  try {
    status = await aiCreditsService.getStatus(req.user.id);
    if (stufe > 0) {
      const art = aiCreditsService.STUFE_ART[stufe];
      const k = status.arten && status.arten[art];
      if (!k || k.rest < 1) {
        return res.status(402).json({
          error: _KEIN_KONTINGENT[art] || 'Kontingent aufgebraucht.',
          needs_credits: true, art: art, required: 1, credits: status
        });
      }
    }
  } catch (e) { /* fail-open auf Status, aber weiter */ }
  const _lm2 = await labelMap(req, [externalRef]);                      /* v942 */
  const objectLabel = (externalRef && _lm2[String(externalRef)]) || null; /* v942 */
  const mbBody = isRich
    ? Object.assign({}, body, { user_id: req.user.id, object_label: objectLabel, wert_stufe: _stufeAus(body) })   /* v1435 */
    : { dealpilot: obj, external_ref: externalRef, fast: fast, user_id: req.user.id, object_label: objectLabel, wert_stufe: _stufeAus(body) };
  const mbPath = isRich ? '/reports/generate-stream' : '/reports/generate-stream';

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
    Connection: 'keep-alive'
  });

  let upstream;
  try {
    upstream = await fetch(MB_BASE + mbPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mbBody)
    });
  } catch (e) {
    try { res.write(JSON.stringify({ type: 'error', error: 'mb_unreachable: ' + e.message }) + '\n'); } catch (x) {}
    return res.end();
  }
  if (!upstream.ok || !upstream.body) {
    try { res.write(JSON.stringify({ type: 'error', error: 'mb_stream_status_' + upstream.status }) + '\n'); } catch (x) {}
    return res.end();
  }

  // Stream durchpipen + 'done'-Zeile mitlesen (fuer Abrechnung)
  const reader = upstream.body.getReader();
  const dec = new TextDecoder();
  let buf = '', doneResult = null;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = dec.decode(value, { stream: true });
      res.write(chunk); // 1:1 an Client
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try { const ev = JSON.parse(line); if (ev.type === 'done') doneResult = ev.result; } catch (e) {}
      }
    }
  } catch (e) {
    try { res.write(JSON.stringify({ type: 'error', error: 'stream_relay: ' + e.message }) + '\n'); } catch (x) {}
    return res.end();
  }
  res.end();

  // Nach dem Stream: Abrechnung anhand doneResult (best effort, blockt nichts)
  try {
    const _dd = doneResult ? (doneResult.data || doneResult) : null;
    const _val = _dd && _dd.valuation && _dd.valuation.market_value;
    const _hasValue = !!(_val && _val.estimated > 0);
    const _c = (doneResult && doneResult.cost) || {};
    const _bal = (typeof _c.geomap_balance_eur === 'number') ? _c.geomap_balance_eur : null;
    const _kiEur = kiVerbrauch.erfasseFremdPosten(_c.openai_posten, { userId: req.user.id, endpunkt: 'marktbericht/' + (fast ? 'fast' : 'full') + '-stream', funktion: 'marktbericht' });   /* v3318 */
    const _addr = ((obj && ((obj.plz || '') + ' ' + (obj.ort || ''))) || body.address || '').trim() || null;
    const db = req.app.get('db');
    if (!_hasValue) {
      if (db) await db.query(
        'INSERT INTO marktbericht_cost_log (user_id, kind, liters, geomap_eur, geomap_balance_eur, address, ok, openai_eur) VALUES ($1,$2,$3,$4,$5,$6,false,$7)',
        [req.user.id, (fast ? 'qc' : 'voll'), 0, (typeof _c.geomap_eur === 'number' ? _c.geomap_eur : null), _bal, _addr, _kiEur]
      );
    } else {
      /* v1125-stufenpreis: bei 0 nicht buchen — consume() macht daraus sonst
         1 L. wert_stufe wandert mit, damit die naechste Vertiefung die
         bezahlte Tiefe kennt. */
      if (stufe > 0) {
        try { await aiCreditsService.consumeStufe(req.user.id, stufe, 'marktbericht:' + (fast ? 'fast' : 'full'), { fast: fast, external_ref: externalRef, stream: true }); } catch (e) {}
      }
      if (db) {
        await db.query(
          'INSERT INTO marktbericht_cost_log (user_id, kind, liters, geomap_eur, geomap_balance_eur, address, ok, openai_eur) VALUES ($1,$2,$3,$4,$5,$6,true,$7)',
          [req.user.id, (fast ? 'qc' : 'voll'), stufe, (typeof _c.geomap_eur === 'number' ? _c.geomap_eur : null), _bal, _addr, _kiEur]
        );
        if (_bal != null) { try { await creditAlert.checkAndAlert(db, _bal); } catch (e) {} }
      }
    }
  } catch (e) { console.warn('[marktbericht] stream-Abrechnung failed:', e.message); }
});

/* v2138: beide laufen durch runReport und damit durch consumeStufe. */
router.post('/reports/from-dealpilot', authenticate, requireVerified, runReport);
router.post('/reports/generate', authenticate, requireVerified, runReport);

module.exports = router;
