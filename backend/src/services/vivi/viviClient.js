'use strict';
/* services/vivi/viviClient.js — v3950 · HTTP gegen die ViVi-API v1 (Spezifikation v1.5.0)
 *
 * Quelle der Pfade und Felder: Dateien/Architektur/vivi/vivi-openapi-v1.json (aus dem eingeloggten Konto
 * gesichert am 22.11.2026). Basis https://app.vivi-immo.de/api/v1, Anmeldung Bearer.
 *
 * ── MARCELS REGEL, TECHNISCH ──────────────────────────────────────────────
 * Ein Objekt wird genau EINMAL angelegt, danach wird nur gelesen. Dieser Client kennt deshalb genau zwei
 * Methoden: get() und post(). post() nimmt nur Pfade, die auf ANLEGEN_PFADE passen. PUT und DELETE gibt es
 * hier nicht, auch nicht als Parameter: die Methode steht fest im Code der Funktionen.
 *
 * v3965 · EINE Ausnahme, Marcel 22.11.2026: einheitBeimAnlegen() schickt genau ein PATCH an die Einheit, die ViVi
 * mit dem Objekt von selbst anlegt (units, Minimum 1). Name und Flaeche bekommt diese Einheit sonst nur ueber ein
 * Mietverhaeltnis, ohne vermietete Einheit blieb sie „Einheit 1“ ohne Flaeche (gemessen an 2026-1006). Das gehoert
 * zum Anlegen: viviDienst.anlegen() ruft es hoechstens einmal je Objekt (vivi_ids.auto_angepasst), sonst niemand.
 * tools/vivi-pruefen.mjs wird rot, sobald in services/vivi/ oder routes/vivi.js eine andere Methode auftaucht.
 *
 * v4037 · ZWEITE Ausnahme, Marcel 23.11.2026: „Mieterhoehung in ViVi anlegen“ aus DealPilot. mietaenderungVorschau() und
 * mietaenderungAnlegen() schicken je ein POST an genau /projects/{p}/rental-units/{r}/rent-changes(/preview), nur mit den
 * Feldern aus MIETAENDERUNG_FELDER. Jede Mietaenderung bestaetigt der Nutzer einzeln (viviDienst.mieterhoehung). Der
 * allgemeine post() bleibt fuer diese Pfade gesperrt. Andern oder loeschen kann DealPilot eine Mietaenderung nicht.
 *
 * ── ANFRAGEBREMSE ─────────────────────────────────────────────────────────
 * ViVi erlaubt 60 Anfragen je Minute. Wir bleiben bei hoechstens 50 je Token (gleitendes Fenster von 60 s,
 * im Arbeitsspeicher, Schluessel ist ein Hash des Tokens, nie der Token selbst). Ist das Fenster voll, wartet
 * der Client bis zu opt.maxWarten ms auf einen freien Platz, sonst bricht er mit code 'bremse_lokal' ab.
 * Antwortet ViVi mit 429, bricht er SOFORT ab (code 'bremse_429'), ohne Wiederholung. Der Aufrufer beendet
 * dann die Runde.
 *
 * Der Token erscheint in keiner Fehlermeldung und in keinem Protokoll.
 */
const crypto = require('crypto');

const BASIS = 'https://app.vivi-immo.de/api/v1';
const MAX_JE_MINUTE = 50;
const FENSTER_MS = 60 * 1000;
const ZEIT_MS = 20 * 1000;

/* Die einzigen Pfade, an die DealPilot etwas schickt: Anlegen von Objekt, Einheit, Mietverhaeltnis, Darlehen. */
const ANLEGEN_PFADE = Object.freeze([
  /^\/projects$/,
  /^\/projects\/[A-Za-z0-9_-]+\/units$/,
  /^\/projects\/[A-Za-z0-9_-]+\/rental-units$/,
  /^\/projects\/[A-Za-z0-9_-]+\/financings$/
]);

/* v3965 · der einzige PATCH-Pfad: die automatisch angelegte Einheit, nur beim Anlegen */
const EINHEIT_PFAD = /^\/projects\/[A-Za-z0-9_-]+\/units\/[A-Za-z0-9_-]+$/;

/* v4037 · Mietaenderung: Vorschau und Anlegen, sonst nichts */
const MIETAENDERUNG_PFAD = /^\/projects\/[A-Za-z0-9_-]+\/rental-units\/[A-Za-z0-9_-]+\/rent-changes(\/preview)?$/;
const MIETAENDERUNG_FELDER = Object.freeze(['effective_date', 'adjustment_type', 'new_rent', 'new_utility_costs', 'adjustment_reason', 'legal_basis', 'amenity_changes']);

const _fenster = new Map();   // tokenHash -> [Zeitpunkte]

function _hash(token) { return crypto.createHash('sha256').update(String(token)).digest('hex').slice(0, 16); }
function _schlafen(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function fehler(code, text, extra) {
  const e = new Error(text);
  e.code = code;
  if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
  return e;
}

/**
 * Ein Client je Token und Lauf. opt (nur zum Pruefen): fetch, basis, jetzt, schlafen, maxWarten.
 * zaehler.anfragen zaehlt jede Anfrage dieses Clients, zaehler.bremse429 wird bei 429 gesetzt.
 */
function erzeugen(token, opt) {
  if (!token || typeof token !== 'string') throw fehler('kein_token', 'Kein ViVi-Token hinterlegt');
  opt = opt || {};
  const holen = opt.fetch || (typeof fetch === 'function' ? fetch : null);
  if (!holen) throw fehler('kein_fetch', 'fetch fehlt in dieser Laufzeit');
  const basis = opt.basis || BASIS;
  const jetzt = opt.jetzt || Date.now;
  const schlafen = opt.schlafen || _schlafen;
  const maxWarten = opt.maxWarten == null ? 15000 : opt.maxWarten;
  const schluessel = _hash(token);
  const zaehler = { anfragen: 0, bremse429: false };

  async function platz() {
    let gewartet = 0;
    for (;;) {
      const t = jetzt();
      const liste = (_fenster.get(schluessel) || []).filter(function (x) { return t - x < FENSTER_MS; });
      if (liste.length < MAX_JE_MINUTE) { liste.push(t); _fenster.set(schluessel, liste); return; }
      const warte = FENSTER_MS - (t - liste[0]) + 5;
      if (gewartet + warte > maxWarten) {
        _fenster.set(schluessel, liste);
        throw fehler('bremse_lokal', 'Anfragebremse: mehr als ' + MAX_JE_MINUTE + ' Anfragen je Minute. Bitte kurz warten.');
      }
      gewartet += warte;
      await schlafen(warte);
    }
  }

  function url(pfad, abfrage) {
    let u = basis + pfad;
    const q = [];
    Object.keys(abfrage || {}).forEach(function (k) {
      const v = abfrage[k];
      if (v !== undefined && v !== null && v !== '') q.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
    });
    if (q.length) u += (u.indexOf('?') >= 0 ? '&' : '?') + q.join('&');
    return u;
  }

  async function senden(methode, pfad, abfrage, rumpf) {
    if (zaehler.bremse429) throw fehler('bremse_429', 'ViVi hat die Anfragebremse gemeldet (429). Diese Runde ist beendet.');
    await platz();
    zaehler.anfragen++;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const uhr = ctl ? setTimeout(function () { ctl.abort(); }, ZEIT_MS) : null;
    let r;
    try {
      r = await holen(url(pfad, abfrage), {
        method: methode,
        headers: Object.assign({ Authorization: 'Bearer ' + token, Accept: 'application/json' },
          rumpf ? { 'Content-Type': 'application/json' } : {}),
        body: rumpf ? JSON.stringify(rumpf) : undefined,
        signal: ctl ? ctl.signal : undefined
      });
    } catch (e) {
      throw fehler('netz', 'ViVi nicht erreichbar (' + (e && e.name === 'AbortError' ? 'Zeitüberschreitung' : 'Netzwerk') + ')');
    } finally { if (uhr) clearTimeout(uhr); }
    let daten = null;
    try { daten = await r.json(); } catch (e) { daten = null; }
    if (r.status === 429) { zaehler.bremse429 = true; throw fehler('bremse_429', 'ViVi hat die Anfragebremse gemeldet (429). Diese Runde ist beendet.', { status: 429 }); }
    /* v5350t3 · 30.11.2026: der Abruf (nur GET) meldete 29./30.11. bei 403 „Schreibrecht zum Anlegen bei ViVi anfragen“, obwohl nur
       gelesen wurde (vivi_protokoll 70 Fehler, danach wieder frei). Der Text richtet sich jetzt nach der Methode. */
    if (r.status === 401 || r.status === 403) throw fehler('nicht_berechtigt', r.status === 401 ? 'ViVi lehnt den Token ab (401).'
      : (methode === 'GET' ? 'ViVi verweigert das Lesen (403). Bitte in ViVi prüfen, ob der Token noch Zugriff auf dieses Objekt hat.'
        : 'Der Token darf das nicht (403). Schreibrecht zum Anlegen bei ViVi anfragen.'), { status: r.status });
    if (r.status === 404) throw fehler('nicht_gefunden', 'ViVi kennt diesen Eintrag nicht (404).', { status: 404 });
    /* v5350t3 · die Begründung von ViVi geht mit in den Text (bisher nur „(422)“ in letzter_fehler), das Abo-Limit mit klarem Weg */
    if (r.status === 422) {
      const det = daten && (daten.errors || daten.message) || null;
      const grund = typeof det === 'string' ? det : (det && typeof det === 'object' ? Object.keys(det).map(function (k) { return [].concat(det[k]).join(' '); }).join(' ') : '');
      const limit = /limit/i.test(grund) && /abo|upgrad/i.test(grund);
      throw fehler('ungueltig', limit ? 'ViVi nimmt keine weitere Einheit an, das Einheiten-Limit des ViVi-Abos ist erreicht. Bitte in ViVi das Abo erweitern oder alte Objekte dort löschen, dann die Übertragung fortsetzen.'
        : 'ViVi hat die Angaben abgelehnt (422)' + (grund ? ': ' + String(grund).slice(0, 300) : '.'), { status: 422, details: det, limit: limit });
    }
    if (r.status < 200 || r.status >= 300) throw fehler('vivi_fehler', 'ViVi antwortet mit ' + r.status + '.', { status: r.status });
    return daten;
  }

  /** Nur lesen. pfad z. B. '/projects', abfrage z. B. { account_id }. */
  function get(pfad, abfrage) { return senden('GET', pfad, abfrage, null); }

  /** Nur anlegen, nur an die Pfade aus ANLEGEN_PFADE. */
  function post(pfad, rumpf, abfrage) {
    if (!ANLEGEN_PFADE.some(function (re) { return re.test(pfad); })) {
      return Promise.reject(fehler('pfad_gesperrt', 'Dieser ViVi-Pfad ist zum Senden nicht freigegeben: ' + pfad));
    }
    return senden('POST', pfad, abfrage, rumpf || {});
  }

  /** v3965 · nur beim Anlegen: die automatisch angelegte Einheit benennen (identifier, unit_type, square_meters, floor). */
  function einheitBeimAnlegen(pfad, rumpf) {
    if (!EINHEIT_PFAD.test(pfad)) return Promise.reject(fehler('pfad_gesperrt', 'Dieser ViVi-Pfad ist zum Ändern nicht freigegeben: ' + pfad));
    const r = {};
    ['identifier', 'unit_type', 'square_meters', 'floor'].forEach(function (k) { if (rumpf && rumpf[k] !== undefined) r[k] = rumpf[k]; });
    return senden('PATCH', pfad, null, r);
  }

  /** v4037 · eine Mietaenderung: vorschau=true an …/rent-changes/preview, sonst an …/rent-changes. Nur erlaubte Felder. */
  function mietaenderung(pfad, rumpf, abfrage, vorschau) {
    const m = MIETAENDERUNG_PFAD.exec(pfad);
    if (!m || (!!m[1]) !== !!vorschau) return Promise.reject(fehler('pfad_gesperrt', 'Dieser ViVi-Pfad ist für Mietänderungen nicht freigegeben: ' + pfad));
    const r = {};
    MIETAENDERUNG_FELDER.forEach(function (k) { if (rumpf && rumpf[k] !== undefined && rumpf[k] !== null) r[k] = rumpf[k]; });
    if (!r.effective_date || !r.adjustment_type) return Promise.reject(fehler('ungueltig', 'Datum und Art der Mietänderung fehlen.'));
    return senden('POST', pfad, abfrage, r);
  }
  function mietaenderungVorschau(pfad, rumpf, abfrage) { return mietaenderung(pfad, rumpf, abfrage, true); }
  function mietaenderungAnlegen(pfad, rumpf, abfrage) { return mietaenderung(pfad, rumpf, abfrage, false); }

  return { get: get, post: post, einheitBeimAnlegen: einheitBeimAnlegen, mietaenderungVorschau: mietaenderungVorschau, mietaenderungAnlegen: mietaenderungAnlegen, zaehler: zaehler };
}

/** nur fuer tools/vivi-pruefen.mjs */
function _fensterLeeren() { _fenster.clear(); }

module.exports = { erzeugen, fehler, ANLEGEN_PFADE, EINHEIT_PFAD, MIETAENDERUNG_PFAD, MIETAENDERUNG_FELDER, BASIS, MAX_JE_MINUTE, FENSTER_MS, _fensterLeeren };
