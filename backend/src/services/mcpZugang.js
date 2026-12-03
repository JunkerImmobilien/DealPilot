'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpZugang.js — v5860 · DealPilot für Claude: Anmeldung (OAuth 2.1) und Zustand
 *
 * Marcel 03.12.2026: „einen MCP-Server … direkt auf Aktionen und Fragen von Claude zugreifen … Objekte anlegen
 * und Schnellbewertungen … mit allem, was geht: auch PDF“. Vorbild der Makler-Hub-Connector
 * (makler-hub.junker-immobilien.io/mcp): claude.ai › Einstellungen › Connectors › eigener Connector, „Verbinden“,
 * Anmeldung, Zugriff erlauben.
 *
 *   · Dynamic Client Registration (RFC 7591), öffentliche Clients ohne Geheimnis, PKCE S256 Pflicht.
 *   · Jedes Geheimnis nur als SHA-256 (Code, Zugangs-Token 1 h, Erneuerungs-Token 60 Tage, rotierend).
 *   · Ein Zugang (mcp_zugaenge) je Nutzer und Client, in den Einstellungen unter „Verbundene Apps“ trennbar.
 *   · Die Zustimmung gibt der Nutzer in der App (frontend/mcp-verbinden.html) mit seiner Sitzung:
 *     /api/v1/mcp-zugaenge (routes/mcpZugaenge.js) - dort sitzt die Vorschau-Sperre 'mcp'.
 *   · Die SQL-Arbeit steht nur hier (die Vorschau-Erkennung sucht die Tabellennamen in den Routen).
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const { query } = require('../db/pool');

const ANFRAGE_MIN = 10, CODE_MIN = 5, ACCESS_S = 3600, REFRESH_TAGE = 60;
const SCOPE = 'dealpilot';

function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function zufall(n) { return crypto.randomBytes(n || 32).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function s256(verifier) {
  return crypto.createHash('sha256').update(String(verifier)).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* ── Rückleitungsadressen ─────────────────────────────────────────────────
   Nur https, und http ausschließlich für localhost/127.0.0.1 (MCP-Inspector, eigene Tests).
   Kein Fragment, keine Zugangsdaten in der Adresse. */
function rueckleitungOk(u) {
  let x;
  try { x = new URL(String(u)); } catch (e) { return false; }
  if (x.hash || x.username || x.password) return false;
  if (x.protocol === 'https:') return true;
  return x.protocol === 'http:' && (x.hostname === 'localhost' || x.hostname === '127.0.0.1' || x.hostname === '[::1]');
}

async function clientRegistrieren(b) {
  b = b || {};
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
  if (!uris.length || uris.length > 5 || uris.some((u) => u.length > 500 || !rueckleitungOk(u))) {
    return { ok: false, fehler: 'invalid_redirect_uri', text: 'redirect_uris: 1 bis 5 Adressen, https (http nur localhost).' };
  }
  const name = String(b.client_name || 'MCP-Client').replace(/[<>]/g, '').slice(0, 80);
  const id = 'dpc_' + zufall(18);
  await query('INSERT INTO mcp_clients (client_id, name, redirect_uris) VALUES ($1,$2,$3::jsonb)', [id, name, JSON.stringify(uris)]);
  return { ok: true, client: { client_id: id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name,
    redirect_uris: uris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
    token_endpoint_auth_method: 'none', scope: SCOPE } };
}

async function client(id) {
  const r = await query('SELECT client_id, name, redirect_uris FROM mcp_clients WHERE client_id = $1', [String(id || '')]);
  return r.rowCount ? r.rows[0] : null;
}

/** /oauth2/authorize: die Anfrage festhalten, bis der Nutzer zustimmt. */
async function anfrageAnlegen(p) {
  const id = zufall(24);
  await query(
    "INSERT INTO mcp_anfragen (id, client_id, redirect_uri, code_challenge, state, scope, resource, expires_at) "
    + "VALUES ($1,$2,$3,$4,$5,$6,$7, NOW() + ($8 || ' minutes')::interval)",
    [id, p.client_id, p.redirect_uri, p.code_challenge, p.state || null, p.scope || null, p.resource || null, String(ANFRAGE_MIN)]);
  return id;
}

async function anfrageLesen(id) {
  const r = await query(
    "SELECT a.*, c.name AS client_name FROM mcp_anfragen a JOIN mcp_clients c ON c.client_id = a.client_id "
    + "WHERE a.id = $1 AND a.status = 'offen' AND a.expires_at > NOW()", [String(id || '')]);
  return r.rowCount ? r.rows[0] : null;
}

function _weiter(uri, werte) {
  const u = new URL(uri);
  Object.keys(werte).forEach((k) => { if (werte[k] != null) u.searchParams.set(k, werte[k]); });
  return u.toString();
}

/** Zustimmung: Zugang (je Nutzer und Client einer), Code, Rückleitung. */
async function erlauben(userId, anfrageId, opt) {
  opt = opt || {};
  /* v5930 · Marcel 03.12.2026: Pflicht-Häkchen „Ich habe die Details und Bestimmungen gelesen und erlaube den Zugriff.“ - auch hier geprüft */
  if (opt.bestimmungen !== true) return { ok: false, status: 400, fehler: 'Bitte bestätige zuerst, dass du die Details und Bestimmungen gelesen hast.' };
  const a = await anfrageLesen(anfrageId);
  if (!a) return { ok: false, status: 404, fehler: 'Die Anmeldung ist abgelaufen oder schon erledigt. Bitte in Claude erneut „Verbinden“ wählen.' };
  const u = await query("UPDATE mcp_anfragen SET status = 'erlaubt' WHERE id = $1 AND status = 'offen' RETURNING id", [a.id]);
  if (!u.rowCount) return { ok: false, status: 409, fehler: 'Diese Anmeldung wurde schon beantwortet.' };
  let z = await query('SELECT id FROM mcp_zugaenge WHERE user_id = $1 AND client_id = $2 AND revoked_at IS NULL ORDER BY id DESC LIMIT 1', [userId, a.client_id]);
  let zugangId;
  if (z.rowCount) zugangId = z.rows[0].id;
  else {
    z = await query('INSERT INTO mcp_zugaenge (user_id, client_id, client_name) VALUES ($1,$2,$3) RETURNING id', [userId, a.client_id, a.client_name]);
    zugangId = z.rows[0].id;
  }
  /* v5930 · eigenes Häkchen „Inhalte meiner Belege und Unterlagen“, Vorgabe aus, gilt je Zugang und wird bei jeder Zustimmung neu gesetzt */
  await query('UPDATE mcp_zugaenge SET dokumente_lesen = $2, bestimmungen_am = NOW() WHERE id = $1', [zugangId, opt.dokumenteLesen === true]);
  const code = 'dpcode_' + zufall(32);
  await query(
    "INSERT INTO mcp_codes (code_hash, zugang_id, client_id, redirect_uri, code_challenge, expires_at) "
    + "VALUES ($1,$2,$3,$4,$5, NOW() + ($6 || ' minutes')::interval)",
    [sha256(code), zugangId, a.client_id, a.redirect_uri, a.code_challenge, String(CODE_MIN)]);
  return { ok: true, weiter: _weiter(a.redirect_uri, { code: code, state: a.state }) };
}

async function ablehnen(anfrageId) {
  const a = await anfrageLesen(anfrageId);
  if (!a) return { ok: false, status: 404, fehler: 'Die Anmeldung ist abgelaufen oder schon erledigt.' };
  await query("UPDATE mcp_anfragen SET status = 'abgelehnt' WHERE id = $1", [a.id]);
  return { ok: true, weiter: _weiter(a.redirect_uri, { error: 'access_denied', state: a.state }) };
}

async function _tokenPaar(zugangId) {
  const access = 'dpm_' + zufall(32), refresh = 'dpmr_' + zufall(32);
  await query("INSERT INTO mcp_tokens (token_hash, zugang_id, art, expires_at) VALUES ($1,$2,'access', NOW() + ($3 || ' seconds')::interval)",
    [sha256(access), zugangId, String(ACCESS_S)]);
  await query("INSERT INTO mcp_tokens (token_hash, zugang_id, art, expires_at) VALUES ($1,$2,'refresh', NOW() + ($3 || ' days')::interval)",
    [sha256(refresh), zugangId, String(REFRESH_TAGE)]);
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_S, refresh_token: refresh, scope: SCOPE };
}

/** /oauth2/token, grant_type=authorization_code */
async function codeEinloesen(p) {
  const r = await query(
    "UPDATE mcp_codes SET used_at = NOW() WHERE code_hash = $1 AND used_at IS NULL AND expires_at > NOW() "
    + "RETURNING zugang_id, client_id, redirect_uri, code_challenge", [sha256(p.code || '')]);
  if (!r.rowCount) return { ok: false, fehler: 'invalid_grant', text: 'Code unbekannt, abgelaufen oder schon benutzt.' };
  const c = r.rows[0];
  if (p.client_id && String(p.client_id) !== c.client_id) return { ok: false, fehler: 'invalid_grant', text: 'Code gehört zu einem anderen Client.' };
  if (p.redirect_uri && String(p.redirect_uri) !== c.redirect_uri) return { ok: false, fehler: 'invalid_grant', text: 'redirect_uri stimmt nicht.' };
  if (!p.code_verifier || s256(p.code_verifier) !== c.code_challenge) return { ok: false, fehler: 'invalid_grant', text: 'PKCE: code_verifier passt nicht.' };
  const z = await query('SELECT id FROM mcp_zugaenge WHERE id = $1 AND revoked_at IS NULL', [c.zugang_id]);
  if (!z.rowCount) return { ok: false, fehler: 'invalid_grant', text: 'Die Verbindung wurde getrennt.' };
  await query('UPDATE mcp_clients SET zuletzt_at = NOW() WHERE client_id = $1', [c.client_id]);
  return Object.assign({ ok: true }, await _tokenPaar(c.zugang_id));
}

/** /oauth2/token, grant_type=refresh_token - rotierend: das alte Paar gilt danach nicht mehr. */
async function erneuern(p) {
  const r = await query(
    "UPDATE mcp_tokens t SET revoked_at = NOW() FROM mcp_zugaenge z "
    + "WHERE t.token_hash = $1 AND t.art = 'refresh' AND t.revoked_at IS NULL AND t.expires_at > NOW() "
    + "AND z.id = t.zugang_id AND z.revoked_at IS NULL RETURNING t.zugang_id, z.client_id", [sha256(p.refresh_token || '')]);
  if (!r.rowCount) return { ok: false, fehler: 'invalid_grant', text: 'Erneuerungs-Token unbekannt, abgelaufen oder widerrufen.' };
  if (p.client_id && String(p.client_id) !== r.rows[0].client_id) return { ok: false, fehler: 'invalid_grant', text: 'Token gehört zu einem anderen Client.' };
  await query("UPDATE mcp_tokens SET revoked_at = NOW() WHERE zugang_id = $1 AND art = 'access' AND revoked_at IS NULL", [r.rows[0].zugang_id]);
  return Object.assign({ ok: true }, await _tokenPaar(r.rows[0].zugang_id));
}

async function widerrufenToken(token) {
  await query('UPDATE mcp_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL', [sha256(token || '')]);
}

/** Zugangs-Token prüfen: liefert Nutzer und Zugang oder null. */
async function pruefen(token) {
  const t = String(token || '');
  if (!/^dpm_[A-Za-z0-9_-]{20,}$/.test(t)) return null;
  const r = await query(
    "SELECT z.id AS zugang_id, z.client_id, z.client_name, z.zustand, z.dokumente_lesen, u.id AS user_id, u.email, u.name, u.role, u.is_active, "
    + "u.email_verified_at FROM mcp_tokens t JOIN mcp_zugaenge z ON z.id = t.zugang_id JOIN users u ON u.id = z.user_id "
    + "WHERE t.token_hash = $1 AND t.art = 'access' AND t.revoked_at IS NULL AND t.expires_at > NOW() AND z.revoked_at IS NULL",
    [sha256(t)]);
  if (!r.rowCount) return null;
  const x = r.rows[0];
  query('UPDATE mcp_zugaenge SET zuletzt_at = NOW() WHERE id = $1', [x.zugang_id]).catch(() => {});
  return x;
}

async function zustandSpeichern(zugangId, zustand) {
  await query('UPDATE mcp_zugaenge SET zustand = $2::jsonb WHERE id = $1', [zugangId, JSON.stringify(zustand || {}).slice(0, 20000)]);
}

/* ── Einstellungen › Verbundene Apps ───────────────────────────────────── */
async function liste(userId) {
  const r = await query(
    "SELECT z.id, z.client_name, z.created_at, z.zuletzt_at, z.dokumente_lesen, "
    + "(SELECT count(*)::int FROM mcp_protokoll p WHERE p.zugang_id = z.id) AS aufrufe "
    + "FROM mcp_zugaenge z WHERE z.user_id = $1 AND z.revoked_at IS NULL ORDER BY z.created_at DESC", [userId]);
  return r.rows;
}

/** v5930 · Häkchen „Inhalte meiner Belege und Unterlagen“ nachträglich ändern (nur eigener, nicht getrennter Zugang). */
async function dokumenteSetzen(userId, zugangId, wert) {
  const r = await query('UPDATE mcp_zugaenge SET dokumente_lesen = $3 WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL RETURNING id, dokumente_lesen',
    [zugangId, userId, wert === true]);
  return { ok: r.rowCount > 0, dokumente_lesen: r.rowCount ? r.rows[0].dokumente_lesen : null };
}

async function trennen(userId, zugangId) {
  const r = await query('UPDATE mcp_zugaenge SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL RETURNING id', [zugangId, userId]);
  if (r.rowCount) await query('UPDATE mcp_tokens SET revoked_at = NOW() WHERE zugang_id = $1 AND revoked_at IS NULL', [zugangId]);
  return { ok: r.rowCount > 0 };
}

/* ── Protokoll: wer, welches Werkzeug, wann - ohne Inhalte ─────────────── */
function protokoll(userId, zugangId, werkzeug, ok, ms) {
  query('INSERT INTO mcp_protokoll (user_id, zugang_id, werkzeug, ok, ms) VALUES ($1,$2,$3,$4,$5)',
    [userId, zugangId || null, String(werkzeug || '?').slice(0, 80), ok !== false, ms == null ? null : Math.round(ms)]).catch(() => {});
}

module.exports = { dokumenteSetzen, SCOPE, ACCESS_S, REFRESH_TAGE, sha256, s256, zufall, rueckleitungOk, clientRegistrieren, client, anfrageAnlegen,
  anfrageLesen, erlauben, ablehnen, codeEinloesen, erneuern, widerrufenToken, pruefen, zustandSpeichern, liste, trennen, protokoll };
