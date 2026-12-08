'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcpHub.js — v5900 · DealPilot für Claude: die Werkzeuge des Hubs im selben Connector
 *
 * Marcel 03.12.2026: „einen MCP Hub für beides [DealPilot und Makler-Hub]“, dazu am selben Tag: „prüfen, wer welches
 * Paket gekauft hat … es kann sein, dass man nur den DealPiloten hat oder nur den Maklerhub, oder beides … den
 * Maklerhub wollen wir vielleicht umbenennen … Makler, Privat, Sachverständige … mit unterschiedlichen Funktionen.“
 *
 * Deshalb entscheidet über die Hub-Werkzeuge ALLEIN der Hub: er liefert je Firma bzw. Produktlinie die passende
 * Werkzeugliste (oder eine leere) und den Anzeigenamen (produkt: {schluessel, name}). DealPilot filtert nicht nach
 * dem DealPilot-Plan - außer der abschaltbare Schalter MCP_HUB_MIN_PLAN ist gesetzt (Vorgabe leer = aus).
 *
 * Vertrag (Hub 0.33.3/0.33.4):
 *   POST {MAKLERHUB_MCP_URL}   Rumpf {dealpilotUserId, method:'tools/list'|'tools/call', params}
 *   X-DP-Zeit (Unix-Sekunden), X-DP-Signatur = hex(HMAC-SHA256(HUB_MCP_SECRET, `${zeit}.${rohRumpf}`)), ±300 s
 *   200 tools/list → {tools:[…], produkt?:{schluessel,name}} · tools/call → {content:[{type:'text',text}], isError}
 *   401 Signatur · 404 Konto nicht verknüpft · 503 Secret fehlt beim Hub · 400 kaputt
 *
 * Ohne HUB_MCP_SECRET: keine hub_-Werkzeuge, kein Fehler. Das Secret wird nur gelesen, um zu signieren - nie
 * ausgegeben, nie protokolliert. Liste je Nutzer 5 Minuten im Speicher (auch „nicht verknüpft“), ein Ausfall
 * 60 Sekunden; Zeitüberschreitung 8 Sekunden. Fällt der Hub aus, bleiben die DealPilot-Werkzeuge unverändert.
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');

const VORGABE_URL = 'https://makler-hub.junker-immobilien.io/api/v1/dealpilot/mcp';
const LISTE_MS = 5 * 60 * 1000, AUSFALL_MS = 60 * 1000, ZEIT_MS = 8000;
let _zeitMs = ZEIT_MS;   /* nur der Prüfer verkürzt sie (_setzeZeit) */
const VORSILBE = 'hub_';
/* nur für den abschaltbaren Schalter MCP_HUB_MIN_PLAN - die Hub-Werkzeuge selbst hängen an keinem Plannamen */
const PLAN_RANG = ['free', 'starter', 'investor', 'pro', 'partner'];
/* v6160 · Hub-Werkzeuge, die unabhängig von destructiveHint durch das Einmal-Token-Tor gehen (eine gesendete Mail lässt sich nicht zurückholen) */
/* v6360 · vorhaben_bestaetigen (Makler-Hub 0.46.0) führt ein Vorhaben mit Außenwirkung aus: immer durchs Tor, auch wenn der Hub das sendet-Kennzeichen verliert */
const TOR_IMMER = { entwurf_senden: true, vorhaben_bestaetigen: true };
/* v6570 · Hub 0.49.0: diese schreiben, ohne dass der Hub sie lesend oder sendend markiert (vorschlag_annehmen trägt einen Termin ein, einrichtung_auswahl
   wählt Anbieter). Jedes Schreiben über den Connector nur mit EINER Rückfrage und Einmal-Token (services/mcp/hubAssistent.js) */
['vorschlag_annehmen', 'vorschlag_ablehnen', 'einrichtung_auswahl', 'einrichtung_eintragen', 'einrichtung_abhaken'].forEach((n) => { TOR_IMMER[n] = true; });
/* v6160 · längere Zeit je Werkzeug: expose_an_dealpilot ruft im Hub unser akquise_expose (Auslesen des Exposés) und wartet darauf */
const ZEIT_JE_WERKZEUG = { expose_an_dealpilot: 120000 };
function torPflicht(w) { return !!(w && ((w.annotations && w.annotations.destructiveHint === true) || TOR_IMMER[w.name] === true)); }

function einstellungen() {
  return { url: String(process.env.MAKLERHUB_MCP_URL || VORGABE_URL).trim(), secret: process.env.HUB_MCP_SECRET || '',
    minPlan: String(process.env.MCP_HUB_MIN_PLAN || '').trim().toLowerCase() };
}
function bereit() { const e = einstellungen(); return !!(e.secret && e.url); }

function signatur(secret, zeit, roh) { return crypto.createHmac('sha256', secret).update(String(zeit) + '.' + roh).digest('hex'); }

/** Ein Aufruf an den Hub. → { status, json } ; status 0 = nicht erreichbar / Zeit abgelaufen */
async function _rufen(userId, method, params, zeitMs) {
  const e = einstellungen();
  const roh = JSON.stringify({ dealpilotUserId: String(userId), method: method, params: params || {} });
  const zeit = Math.floor(Date.now() / 1000);
  const ab = new AbortController();
  const t = setTimeout(() => ab.abort(), zeitMs || _zeitMs);
  try {
    const r = await fetch(e.url, { method: 'POST', signal: ab.signal,
      headers: { 'Content-Type': 'application/json', 'X-DP-Zeit': String(zeit), 'X-DP-Signatur': signatur(e.secret, zeit, roh) }, body: roh });
    let j = null; try { j = await r.json(); } catch (x) { j = null; }
    return { status: r.status, json: j };
  } catch (x) {
    return { status: 0, json: null };
  } finally { clearTimeout(t); }
}

/** Schalter MCP_HUB_MIN_PLAN (Vorgabe aus). planLeser(userId) → {plan_id}. Admin immer. */
async function planErlaubt(userId, role, planLeser) {
  const min = einstellungen().minPlan;
  if (!min || role === 'admin') return true;
  const soll = PLAN_RANG.indexOf(min);
  if (soll < 0) return true;
  try {
    const p = await planLeser(userId);
    return PLAN_RANG.indexOf(String((p && p.plan_id) || 'free')) >= soll;
  } catch (x) { return false; }
}

/* ── Werkzeugliste je Nutzer ──────────────────────────────────────────── */
const _cache = new Map();   /* userId -> { t, ms, stand, tools, produkt } */

function _produkt(j) {
  const p = j && j.produkt;
  const name = p && typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : 'Hub';
  const linien = p && Array.isArray(p.linien) ? p.linien.filter((l) => l && l.name).slice(0, 10)
    .map((l) => ({ id: String(l.id || '').slice(0, 40), name: String(l.name).slice(0, 60) })) : [];
  return { schluessel: p && p.schluessel ? String(p.schluessel).slice(0, 40) : null, name: name, linien: linien };
}

/**
 * Stand des Hubs für einen Nutzer: { stand: 'aus'|'ok'|'nicht_verknuepft'|'fehler', tools: [roh], produkt }
 * 'aus' = kein Secret. Zwischengespeichert (5 min, Ausfall 60 s).
 */
async function stand(userId, opt) {
  opt = opt || {};
  if (!bereit()) return { stand: 'aus', tools: [], produkt: null };
  const jetzt = Date.now();
  const c = _cache.get(String(userId));
  if (c && !opt.frisch && jetzt - c.t < c.ms) return c;
  const r = await _rufen(userId, 'tools/list', {}, opt.zeitMs);
  let e;
  if (r.status === 200 && r.json && Array.isArray(r.json.tools)) {
    const tools = r.json.tools.filter((w) => w && typeof w.name === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(w.name));
    e = { t: jetzt, ms: LISTE_MS, stand: 'ok', tools: tools, produkt: _produkt(r.json) };
  } else if (r.status === 404) {
    e = { t: jetzt, ms: LISTE_MS, stand: 'nicht_verknuepft', tools: [], produkt: null };
  } else {
    e = { t: jetzt, ms: AUSFALL_MS, stand: 'fehler', tools: [], produkt: null, status: r.status };
  }
  _cache.set(String(userId), e);
  if (_cache.size > 5000) { for (const [k, v] of _cache) if (jetzt - v.t > v.ms) _cache.delete(k); }
  return e;
}

/** Hub-Werkzeuge für tools/list, mit Vorsilbe hub_ und dem Produktnamen vor der Beschreibung. */
function fuerListe(s) {
  if (!s || s.stand !== 'ok') return [];
  const name = (s.produkt && s.produkt.name) || 'Hub';
  return s.tools.filter((w) => !EIGENE_MIT_VORSILBE[VORSILBE + w.name]).map((w) => {
    const a = w.annotations || {};
    const ro = a.readOnlyHint === true;
    return { name: VORSILBE + w.name, title: name + ': ' + (w.title || w.name.replace(/_/g, ' ')),
      description: name + ': ' + String(w.description || '').slice(0, 2000),
      inputSchema: _schemaMitToken(w.inputSchema && w.inputSchema.type === 'object' ? w.inputSchema : { type: 'object', properties: {} }, torPflicht(w)),
      annotations: { title: name + ': ' + (w.title || w.name), readOnlyHint: ro && !torPflicht(w), destructiveHint: a.destructiveHint === true || TOR_IMMER[w.name] === true,
        openWorldHint: a.openWorldHint === true } };
  });
}

/* v6140 · destruktive Hub-Werkzeuge laufen zusätzlich durch das Einmal-Token-Tor (mcpRpc.hubAufruf): das Feld bestaetigung muss im Schema stehen */
function _schemaMitToken(schema, destruktiv) {
  if (!destruktiv) return schema;
  const p = JSON.parse(JSON.stringify(schema)); p.properties = p.properties || {};
  if (!p.properties.bestaetigung) p.properties.bestaetigung = { type: 'string', description: 'Einmal-Bestätigung aus naechster_aufruf der Rückfrage von DealPilot, unverändert übernehmen. Nie selbst erzeugen, nie ohne das Ja des Nutzers senden.' };
  return p;
}

/* v6180 · eigene DealPilot-Werkzeuge mit der Vorsilbe hub_ (services/mcp/linien.js): nie an den Hub, gleichnamige Hub-Werkzeuge fallen aus der Liste */
const EIGENE_MIT_VORSILBE = { hub_linien: true, hub_linien_setzen: true };
function istHub(name) { const n = String(name || ''); return n.indexOf(VORSILBE) === 0 && !EIGENE_MIT_VORSILBE[n]; }
function ohneVorsilbe(name) { return String(name).slice(VORSILBE.length); }

/** Rohes Werkzeug des Hubs (aus dem Zwischenspeicher bzw. frisch). → {werkzeug, stand} */
async function werkzeug(userId, nameOhne) {
  let s = await stand(userId);
  let w = s.stand === 'ok' ? s.tools.find((x) => x.name === nameOhne) : null;
  if (!w && s.stand === 'ok') { s = await stand(userId, { frisch: true }); w = s.stand === 'ok' ? s.tools.find((x) => x.name === nameOhne) : null; }
  return { werkzeug: w || null, stand: s };
}

/** Werkzeug im Hub ausführen. → { content, isError } (Hub-Antwort) oder { fehler: 'text' } */
async function aufrufen(userId, nameOhne, args) {
  const r = await _rufen(userId, 'tools/call', { name: nameOhne, arguments: args || {} }, ZEIT_JE_WERKZEUG[nameOhne]);
  /* v6140 · structuredContent des Hubs (0.38.0) mitnehmen, mcpRpc pseudonymisiert ihn wie den Text */
  if (r.status === 200 && r.json && Array.isArray(r.json.content)) return { content: r.json.content, isError: !!r.json.isError,
    structuredContent: r.json.structuredContent && typeof r.json.structuredContent === 'object' && !Array.isArray(r.json.structuredContent) ? r.json.structuredContent : undefined };
  if (r.status === 404) { _cache.delete(String(userId)); return { fehler: 'Dein Konto ist mit keinem Hub mehr verknüpft.' }; }
  if (r.status === 0) return { fehler: 'Der Hub antwortet gerade nicht (' + Math.round((ZEIT_JE_WERKZEUG[nameOhne] || _zeitMs) / 1000) + ' Sekunden). Bitte gleich noch einmal versuchen.' };
  return { fehler: 'Der Hub hat den Aufruf abgelehnt (Status ' + r.status + ').' };
}

/** v6180 · Werkzeugliste eines Kontos vergessen (nach einer Änderung der Linien), beim nächsten Aufruf frisch vom Hub */
function vergessen(userId) { _cache.delete(String(userId)); }
function _leeren() { _cache.clear(); }
function _setzeZeit(ms) { _zeitMs = ms || ZEIT_MS; }
function _altern(userId, ms) { const c = _cache.get(String(userId)); if (c) c.t -= ms; }

module.exports = { VORGABE_URL, LISTE_MS, ZEIT_MS, VORSILBE, PLAN_RANG, einstellungen, bereit, signatur, planErlaubt, stand,
  fuerListe, istHub, ohneVorsilbe, werkzeug, aufrufen, torPflicht, TOR_IMMER, ZEIT_JE_WERKZEUG, EIGENE_MIT_VORSILBE, vergessen, _leeren, _altern, _setzeZeit };
