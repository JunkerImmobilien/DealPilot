'use strict';
/* ══ v6220 · EIGENER KI-SCHLUESSEL DES KUNDEN ═══════════════════════════════════
 *
 * Marcel 06.12.2026: Kunden sollen unter Einstellungen ihren eigenen KI-Anbieter anbinden
 * koennen, damit Pilot, Co-Pilot, Analysen usw. ueber ihren Schluessel laufen und nicht unsere
 * Kosten erzeugen.
 *
 * BEFUND VORHER: `config.openai.apiKey || opts.userApiKey` - der Server-Schluessel stand ZUERST.
 * Ein Kundenschluessel (aus dem Browser, V26) griff deshalb nie, solange unserer gesetzt war.
 *
 * EINE STELLE fuer die Frage „mit welchem Schluessel wird dieser Aufruf bezahlt?“:
 *   aufloesen({ vorschlag, browserKey, userId })  ->  { apiKey, eigener, quelle }
 * Jede OpenAI-Aufrufstelle (tools/ki-deckel-pruefen.mjs, Abschnitt E) ruft sie direkt vor dem
 * Aufruf. Reihenfolge:
 *   1. gespeicherter Schluessel des Nutzers (Tabelle ki_eigene_schluessel, Migration 147), nur wenn
 *      die Vorschau-Funktion ki_eigener_schluessel fuer ihn frei ist  -> quelle 'kunde', eigener
 *   2. der vorgeschlagene bzw. unser Server-Schluessel                -> quelle 'server'
 *   3. ein im Browser gehaltener Schluessel (Altweg V26, Feld nicht mehr sichtbar) -> 'browser'
 *
 * KEIN STILLER RUECKFALL: ist der Kundenschluessel als ungueltig oder ohne Guthaben markiert,
 * nicht lesbar, oder antwortet OpenAI mit 401/403/429/402, dann wirft der Aufruf
 * KI_EIGENER_SCHLUESSEL (424) mit einer klaren Meldung. Unser Schluessel springt NICHT ein -
 * sonst zahlen wir wieder, ohne dass es jemand merkt. (Entscheidungsfrage an Marcel im Bericht
 * Dateien/Konzepte/KI-eigener-Schluessel-2026-12-06.md.)
 *
 * GEHEIMNIS: AES-256-GCM, Schluessel aus KI_SCHLUESSEL_GEHEIMNIS (.env, mind. 32 Zeichen).
 * Ohne Geheimnis wird nichts gespeichert (503 „noch nicht eingerichtet“), es gibt bewusst KEINEN
 * Ersatz aus JWT_SECRET: ein Wechsel des Anmelde-Geheimnisses wuerde sonst alle Kundenschluessel
 * unlesbar machen. Der Klartext verlaesst den Server nie, der Browser sieht nur „••••1234“, und
 * kein Log nennt ihn (auch nicht in Fehlermeldungen von OpenAI: die werden nicht durchgereicht).
 * ════════════════════════════════════════════════════════════════════════════ */

const crypto = require('crypto');
const config = require('../config');

const VORSCHAU = 'ki_eigener_schluessel';
const ANBIETER = ['openai'];            /* anthropic: Folgeschritt, s. Bericht */
const MODELLE_URL = 'https://api.openai.com/v1/models';   /* kostenloser Pruefaufruf */

let _query = null;
function query(text, params) {
  if (!_query) _query = require('../db/pool').query;
  return _query(text, params);
}
let _darf = null;
function darf(uid) {
  if (_darf) return _darf(uid);
  /* Freischaltung: zunaechst Vorschau (Admin, Freigabeliste). Spaeter kann hier ein Plan-Merkmal
     (z. B. features.ki_eigener_schluessel) stehen - die Entscheidung je Plan trifft Marcel. */
  const vorschau = require('./vorschau');
  return vorschau.darf({ id: uid }, 'ki_eigener_schluessel');
}
/* nur fuer tools/ki-deckel-pruefen.mjs */
function _setzeQuery(fn) { _query = fn; _cache.clear(); }
function _setzeDarf(fn) { _darf = fn; _cache.clear(); }

/* ── Verschluesselung ─────────────────────────────────────────────────────── */
function _geheimnis() {
  const g = process.env.KI_SCHLUESSEL_GEHEIMNIS || '';
  return g.length >= 32 ? crypto.createHash('sha256').update(g).digest() : null;
}
function eingerichtet() { return !!_geheimnis(); }
function verschluesseln(klar) {
  const k = _geheimnis();
  if (!k) { const e = new Error('Der Speicher für eigene Schlüssel ist auf diesem Server noch nicht eingerichtet.'); e.code = 'KI_SCHLUESSEL_SPEICHER'; e.statusCode = 503; throw e; }
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  const ct = Buffer.concat([c.update(String(klar), 'utf8'), c.final()]);
  return 'v1:' + [iv, c.getAuthTag(), ct].map((b) => b.toString('base64')).join(':');
}
function entschluesseln(blob) {
  const k = _geheimnis();
  if (!k) throw new Error('kein Geheimnis');
  const t = String(blob || '').split(':');
  if (t.length !== 4 || t[0] !== 'v1') throw new Error('unbekanntes Format');
  const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(t[1], 'base64'));
  d.setAuthTag(Buffer.from(t[2], 'base64'));
  return Buffer.concat([d.update(Buffer.from(t[3], 'base64')), d.final()]).toString('utf8');
}

/* ── Eingabe ──────────────────────────────────────────────────────────────── */
function endung(s) { return '••••' + String(s || '').slice(-4); }
function formFehler(anbieter, s) {
  if (ANBIETER.indexOf(anbieter) < 0) return 'Dieser Anbieter wird noch nicht unterstützt.';
  const k = String(s || '').trim();
  if (!k) return 'Bitte einen Schlüssel eintragen.';
  if (/^sk-ant-/.test(k)) return 'Das ist ein Schlüssel von Anthropic. Bitte einen Schlüssel von OpenAI eintragen.';
  if (!/^sk-[A-Za-z0-9_\-]{8,300}$/.test(k)) return 'Das sieht nicht wie ein OpenAI-Schlüssel aus. Er beginnt mit sk- und enthält keine Leerzeichen.';
  return null;
}

/* ── Fehlerbilder ─────────────────────────────────────────────────────────── */
const TEXTE = {
  ungueltig: 'Dein eigener OpenAI-Schlüssel wurde abgelehnt. Bitte unter Einstellungen › KI-Anbieter prüfen, neu eintragen oder entfernen.',
  guthaben: 'Bei deinem eigenen OpenAI-Konto ist kein Guthaben mehr frei. Bitte bei OpenAI aufladen oder den Schlüssel unter Einstellungen › KI-Anbieter entfernen.',
  grenze: 'Dein eigener OpenAI-Schlüssel hat gerade zu viele Anfragen auf einmal. Bitte in einer Minute noch einmal versuchen.',
  unlesbar: 'Dein gespeicherter Schlüssel kann nicht mehr gelesen werden. Bitte unter Einstellungen › KI-Anbieter neu eintragen.',
  fehler: 'OpenAI hat mit deinem eigenen Schlüssel nicht geantwortet. Bitte später noch einmal versuchen.'
};
function fehler(art) {
  const e = new Error(TEXTE[art] || TEXTE.fehler);
  e.code = 'KI_EIGENER_SCHLUESSEL';
  e.status = 424; e.statusCode = 424;
  e.keySource = 'kunde';
  e.kiSchluesselArt = art;
  return e;
}
/* OpenAI-Antwort -> Art. 401/403 = abgelehnt, 429 insufficient_quota bzw. 402 = Guthaben, 429 sonst = Ratengrenze */
function artAus(status, text) {
  if (status === 401 || status === 403) return 'ungueltig';
  if (status === 402 || (status === 429 && /insufficient_quota|billing|quota/i.test(String(text || '')))) return 'guthaben';
  if (status === 429) return 'grenze';
  return null;
}

/* ── Speicher, 60 s im Arbeitsspeicher ────────────────────────────────────── */
const _cache = new Map();   /* uid -> { t, e: null | { blob, status, endung, anbieter } , frei } */
function cacheLeeren(uid) { if (uid) _cache.delete(uid); else _cache.clear(); }
async function _eintrag(uid) {
  const c = _cache.get(uid);
  if (c && Date.now() - c.t < 60000) return c;
  let e = null, frei = false;
  const r = await query('SELECT anbieter, schluessel_enc, endung, status FROM ki_eigene_schluessel WHERE user_id = $1', [uid]);
  if (r && r.rows && r.rows[0]) {
    const z = r.rows[0];
    e = { anbieter: z.anbieter, blob: z.schluessel_enc, endung: z.endung, status: z.status };
    try { frei = !!(await darf(uid)); } catch (x) { frei = false; }
  }
  const neu = { t: Date.now(), e: e, frei: frei };
  _cache.set(uid, neu);
  return neu;
}

/** Hat der Nutzer einen wirksamen eigenen Schluessel? (fuer den Monatsdeckel: dann nie gesperrt) */
async function aktiv(uid) {
  if (!uid) return false;
  try { const c = await _eintrag(uid); return !!(c.e && c.frei); } catch (e) { return false; }
}

function _uidAusKontext() {
  try { const v = require('./kiVerbrauch').vorgangAktuell(); return v && v.userId; } catch (e) { return null; }
}

/** Der Schluessel fuer DIESEN Aufruf. Wirft KI_EIGENER_SCHLUESSEL (424), nie ein stiller Rueckfall. */
async function aufloesen(opts) {
  const o = opts || {};
  const uid = o.userId || _uidAusKontext();
  if (uid) {
    let c = null;
    try { c = await _eintrag(uid); } catch (e) { c = null; }   /* DB weg: wie ohne eigenen Schluessel */
    if (c && c.e && c.frei) {
      if (c.e.status === 'ungueltig' || c.e.status === 'guthaben') throw fehler(c.e.status);
      let klar = null;
      try { klar = entschluesseln(c.e.blob); } catch (e) { throw fehler('unlesbar'); }
      return { apiKey: klar, eigener: true, quelle: 'kunde', userId: uid };
    }
  }
  const server = o.vorschlag !== undefined ? o.vorschlag : (config.openai && config.openai.apiKey);
  if (server) return { apiKey: server, eigener: !!(config.openai && server !== config.openai.apiKey), quelle: 'server', userId: uid || null };
  if (o.browserKey) return { apiKey: o.browserKey, eigener: true, quelle: 'browser', userId: uid || null };
  return { apiKey: null, eigener: false, quelle: 'none', userId: uid || null };
}

/** Nach einer Fehlantwort: beim Kundenschluessel Status merken und den Kundenfehler liefern,
 *  sonst null (dann bleibt die bisherige Fehlerbehandlung der Aufrufstelle). */
function fehlerNachAntwort(k, status, text) {
  if (!k || k.quelle !== 'kunde') return null;
  const art = artAus(status, text);
  if (!art) return status >= 500 ? fehler('fehler') : null;
  if (art === 'ungueltig' || art === 'guthaben') statusSetzen(k.userId, art).catch(function () {});
  return fehler(art);
}

async function statusSetzen(uid, status, text) {
  if (!uid) return;
  await query('UPDATE ki_eigene_schluessel SET status = $2, status_text = $3, geprueft_am = now() WHERE user_id = $1',
    [uid, status, text || null]);
  cacheLeeren(uid);
}

/* ── Pruefaufruf (kostet nichts: Modell-Liste) ────────────────────────────── */
async function testen(anbieter, schluessel) {
  const ff = formFehler(anbieter, schluessel);
  if (ff) return { ok: false, status: 'form', text: ff };
  let r;
  try {
    r = await fetch(MODELLE_URL, { headers: { Authorization: 'Bearer ' + String(schluessel).trim() } });
  } catch (e) {
    return { ok: false, status: 'fehler', text: 'OpenAI ist gerade nicht erreichbar. Bitte später noch einmal testen.' };
  }
  if (r.ok) return { ok: true, status: 'ok', text: 'Verbindung steht. Der Schlüssel wird von OpenAI angenommen.' };
  let body = '';
  try { body = await r.text(); } catch (e) {}
  const art = artAus(r.status, body);
  if (art === 'ungueltig') return { ok: false, status: 'ungueltig', text: 'OpenAI lehnt diesen Schlüssel ab. Bitte prüfen, ob er vollständig kopiert ist und noch gilt.' };
  if (art === 'guthaben') return { ok: false, status: 'guthaben', text: 'Der Schlüssel ist gültig, aber bei OpenAI ist kein Guthaben frei.' };
  if (art === 'grenze') return { ok: false, status: 'fehler', text: 'OpenAI meldet zu viele Anfragen. Bitte in einer Minute noch einmal testen.' };
  return { ok: false, status: 'fehler', text: 'OpenAI antwortet mit Fehler ' + r.status + '. Bitte später noch einmal testen.' };
}

/* ── Anzeige, Speichern, Entfernen (routes/kiSchluessel.js) ───────────────── */
async function anzeige(uid) {
  const r = await query('SELECT anbieter, endung, status, status_text, geprueft_am, geaendert_am FROM ki_eigene_schluessel WHERE user_id = $1', [uid]);
  const z = r.rows[0];
  return { eingerichtet: eingerichtet(), anbieter: ANBIETER,
    schluessel: z ? { anbieter: z.anbieter, endung: z.endung, status: z.status, status_text: z.status_text, geprueft_am: z.geprueft_am, geaendert_am: z.geaendert_am } : null };
}
async function speichern(uid, anbieter, schluessel) {
  const t = await testen(anbieter, schluessel);
  if (!t.ok && t.status !== 'guthaben') { const e = new Error(t.text + ' Der Schlüssel wurde nicht gespeichert.'); e.statusCode = 422; e.code = 'KI_SCHLUESSEL_PRUEFUNG'; throw e; }
  const klar = String(schluessel).trim();
  const blob = verschluesseln(klar);
  await query(
    'INSERT INTO ki_eigene_schluessel (user_id, anbieter, schluessel_enc, endung, status, status_text, geprueft_am, erstellt_am, geaendert_am)' +
    ' VALUES ($1,$2,$3,$4,$5,$6,now(),now(),now())' +
    ' ON CONFLICT (user_id) DO UPDATE SET anbieter = EXCLUDED.anbieter, schluessel_enc = EXCLUDED.schluessel_enc, endung = EXCLUDED.endung,' +
    ' status = EXCLUDED.status, status_text = EXCLUDED.status_text, geprueft_am = now(), geaendert_am = now()',
    [uid, anbieter, blob, endung(klar), t.ok ? 'ok' : t.status, t.text]);
  cacheLeeren(uid);
  return t;
}
async function gespeichertTesten(uid) {
  const r = await query('SELECT anbieter, schluessel_enc FROM ki_eigene_schluessel WHERE user_id = $1', [uid]);
  const z = r.rows[0];
  if (!z) return { ok: false, status: 'form', text: 'Es ist kein Schlüssel gespeichert.' };
  let klar;
  try { klar = entschluesseln(z.schluessel_enc); } catch (e) { return { ok: false, status: 'unlesbar', text: TEXTE.unlesbar }; }
  const t = await testen(z.anbieter, klar);
  /* nur eindeutige Befunde merken; ein voruebergehender Fehler aendert den Stand nicht */
  if (t.ok || t.status === 'ungueltig' || t.status === 'guthaben') await statusSetzen(uid, t.ok ? 'ok' : t.status, t.text);
  return t;
}
async function entfernen(uid) {
  const r = await query('DELETE FROM ki_eigene_schluessel WHERE user_id = $1', [uid]);
  cacheLeeren(uid);
  return (r && r.rowCount) || 0;
}

/* v7110 · EU-Datenresidenz (Marcel 08.12.2026). OPENAI_BASE_URL (z. B. https://eu.api.openai.com/v1) gilt NUR fuer
   unseren Server-Schluessel aus dem Projekt mit Region Europe. Ein eigener Schluessel des Kunden gehoert zu SEINEM
   Projekt und bleibt auf der Standardadresse, sonst lehnt OpenAI ihn ab. Ohne Einstellung aendert sich nichts. */
const OPENAI_STANDARD = 'https://api.openai.com/v1';
function openaiBasis(eigener) {
  const eu = String(process.env.OPENAI_BASE_URL || '').trim().replace(/\/+$/, '');
  return (eu && !eigener) ? eu : OPENAI_STANDARD;
}
function openaiUrl(pfad, eigener) { return openaiBasis(eigener) + pfad; }

module.exports = {
  openaiBasis, openaiUrl, OPENAI_STANDARD,
  VORSCHAU, ANBIETER, eingerichtet, verschluesseln, entschluesseln, endung, formFehler, artAus, fehler, TEXTE,
  aktiv, aufloesen, fehlerNachAntwort, statusSetzen, testen, anzeige, speichern, gespeichertTesten, entfernen,
  cacheLeeren, _setzeQuery, _setzeDarf
};
