'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/immometrica.js — v6080 · ImmoMetrica über den Connector (Claude, Hub, Alexa)
 *
 * Marcel 04.12.2026: „Mit ImmoMetrica interessante Objekte direkt öffnen, im MCP gleich den Link für eine Anfrage bekommen,
 * Ergebnisse in den Akquise-Ordner.“ KEINE neue Schnittstelle: nur, was die vorhandene Integration hergibt
 * (services/immometricaService.js, immometricaMapping.js, immometricaFlow.js, gemessen 04.12.2026):
 *
 *   Suchaufträge          getSearches            ja (Suchliste kostet kein ImmoMetrica-Kontingent)
 *   Treffer je Suche      getResults (Seite, 50) ja (ImmoMetrica zählt jedes EINDEUTIGE Objekt je Monat, Tarif 600)
 *   neue seit Id          getResults offer_id_gt ja
 *   Ereignisse            immometrica_ereignisse (Flow, Job meist aus) ja, aus der Datenbank, ohne Abruf
 *   Link zum Angebot      platforms[].url        ja (Inserat beim Portal; Portalnamen gehen NICHT nach außen)
 *   Anfrage-Link          –                      NEIN: die API liefert keine Kontaktdaten und keinen eigenen Anfrage-Link
 *                                                (Support 04.11.2026). Angefragt wird über das Inserat, deshalb ist
 *                                                link_anfrage = link_angebot, ausdrücklich so benannt.
 *   Übernahme nach DP     mapToDp                ja, dieselbe Abbildung wie der Import der App (immometrica-import.js),
 *                                                Meta _immometrica_id, damit der Flow das Objekt wiederfindet
 *
 *   immometrica_treffer      (lesen)     ohne suche_id: Suchaufträge und die letzten Ereignisse (ohne Abruf beim Anbieter),
 *                                        mit suche_id: Treffer einer Seite mit Link, Rendite, „schon in DealPilot“
 *   immometrica_uebernehmen  (schreiben) ein Angebot als Objekt im Status In Prüfung anlegen, mit kostenlosem Quick-Check in
 *                                        der Vorschau. Tor: services/mcp/bestaetigung.js (Einmal-Token).
 * Ohne gespeicherten ImmoMetrica-Zugang: Hinweis auf integration_einrichten mit art immometrica.
 * ═══════════════════════════════════════════════════════════════════════════ */
const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  token: async (uid) => {
    if (String(process.env.IMMOMETRICA_MODE || '').toLowerCase() === 'stub') return 'stub-token';
    return require('../providerCredentialsService').getSecret(uid, 'immometrica');
  },
  get imo() { return require('../immometricaService'); },
  get mapping() { return require('../immometricaMapping'); },
  get fuehrung() { return require('../fuehrungService'); },
  anlegen: (uid, data) => require('../objectService').create(uid, { data: data, aiAnalysis: null, photos: [] }),
  plan: (uid) => require('../subscriptionService').getEffectivePlan(uid),
  werkzeuge: () => require('../mcpWerkzeuge'),
  get kontingent() { return require('../immometricaKontingent'); },   /* v6240 */
  auto: async (uid) => (await require('./steuerung').schluesselLesen(uid, AUTO_SCHLUESSEL)) === '1',   /* v6240 · Schalter am Konto */
  autoSetzen: (uid, ein) => require('./steuerung').schluesselSetzen(uid, AUTO_SCHLUESSEL, ein),
  jetzt: () => Date.now()
};
/* v6240 · Abrufe ohne Rückfrage (innerhalb der Deckel), am Konto wie die Marktpreisindikation (user_settings browser_vorgaben keys) */
const AUTO_SCHLUESSEL = 'dp_imo_mcp_auto';
const CACHE_MS = 24 * 3600 * 1000;
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

const OHNE_ZUGANG = { ok: false, nicht_ausgefuehrt: true, kein_zugang: true,
  hinweis: 'Für dieses Konto ist kein ImmoMetrica-Zugang hinterlegt. Einrichten: integration_einrichten mit art immometrica '
    + '(der Nutzer trägt seinen Schlüssel selbst in DealPilot ein, nie im Chat).',
  naechster_aufruf_vorschlag: { name: 'integration_einrichten', arguments: { art: 'immometrica' } } };
const META = ['_immometrica_id', '_quelle', '_expose', '_immometrica_online_since', '_immometrica_reaktiviert', '_immometrica_portals'];

function _z(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function _de(v) { return typeof v === 'number' ? String(v).replace('.', ',') : v; }
function _fehler(e) {
  const s = e && e.status;
  return { ok: false, nicht_ausgefuehrt: true, hinweis: s === 401 || s === 403 ? 'ImmoMetrica lehnt den hinterlegten Zugang ab. Den Schlüssel in DealPilot neu eintragen (integration_einrichten, art immometrica).'
    : 'ImmoMetrica antwortet gerade nicht (' + String((e && e.message) || e).slice(0, 120) + '). Später erneut.' };
}

/** Link des Inserats (ohne Portalnamen nach außen) */
function link(raw) {
  const pl = Array.isArray(raw && raw.platforms) ? raw.platforms : [];
  return (pl.find((p) => p && p.url && p.active !== false) || pl.find((p) => p && p.url) || {}).url || null;
}
/** Ein Treffer in der Form für Claude und den Hub */
function treffer(it, inDp) {
  const raw = it.raw || it, dp = it.dp || deps().mapping.mapToDp(raw);
  const kp = _z(raw.buying_price), nkm = _z(raw.rent_cold);
  const l = link(raw);
  const x = { angebot_id: raw.id != null ? String(raw.id) : null, titel: raw.title ? String(raw.title).slice(0, 160) : null,
    adresse: [[dp.str, dp.hnr].filter(Boolean).join(' '), [dp.plz, dp.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null,
    objektart: dp.objart || null, kaufpreis_eur: kp, wohnflaeche_m2: _z(raw.living_space), zimmer: _z(raw.rooms), baujahr: _z(raw.construction_year),
    kaltmiete_monat_eur: nkm, kaufpreis_je_m2_eur: _z(raw.buying_price_per_sqm) != null ? Math.round(_z(raw.buying_price_per_sqm)) : null,
    bruttorendite_pct: kp > 0 && nkm > 0 ? Math.round(nkm * 12 / kp * 10000) / 100 : null,
    vermietet: raw.rented_out === true ? true : (raw.rented_out === false ? false : null),
    online_seit: raw.online_since ? String(raw.online_since).slice(0, 10) : null, online: !raw.offline_since,
    link_angebot: l, link_anfrage: l,
    in_dealpilot: inDp || undefined };
  Object.keys(x).forEach((k) => { if (x[k] == null) delete x[k]; });
  return x;
}
const { NUR_EIGENE } = require('../eigeneObjekte');   /* v6530 */
async function _inDealpilot(userId, ids) {
  if (!ids.length) return {};
  /* v6530 · ohne Kundenstände: die Kopie eines Kundenobjekts traegt dessen _immometrica_id mit (Staging 07.12.: 6 von 10) */
  const r = await deps().query("SELECT id, seq_no, data->>'_immometrica_id' AS imo FROM objects WHERE user_id = $1 AND " + NUR_EIGENE + " AND data->>'_immometrica_id' = ANY($2::text[])", [userId, ids]);
  const m = {}; r.rows.forEach((z) => { m[String(z.imo)] = { id: z.id, objektnummer: z.seq_no || null }; });
  return m;
}

/* ── immometrica_treffer ─────────────────────────────────────────────── */
async function immometrica_treffer(ctx, a) {
  a = a || {};
  const d = deps();
  const token = await d.token(ctx.userId);
  if (!token) return OHNE_ZUGANG;
  if (!a.suche_id) {
    let suchen;
    try { suchen = await suchenHolen(ctx.userId, token); } catch (e) { return _fehler(e); }
    let ereignisse = [];
    try {
      const r = await d.query("SELECT art, suche_id, offer_id, titel, link, preis_alt, preis_neu, senkung_pct, at FROM immometrica_ereignisse WHERE user_id = $1 "
        + "AND at > NOW() - INTERVAL '14 days' ORDER BY id DESC LIMIT 20", [ctx.userId]);
      ereignisse = r.rows.map((z) => ({ art: z.art, suche_id: z.suche_id, angebot_id: z.offer_id, titel: z.titel, link_angebot: z.link,
        preis_alt_eur: _z(z.preis_alt), preis_neu_eur: _z(z.preis_neu), senkung_pct: _z(z.senkung_pct), am: z.at ? new Date(z.at).toISOString() : null }));
    } catch (e) { ereignisse = []; }
    return { ok: true, anzahl: suchen.length, suchauftraege: suchen.map((s) => ({ suche_id: String(s.id), name: s.name, treffer: s.count })),
      ereignisse: ereignisse, ereignisse_hinweis: ereignisse.length ? undefined : 'In den letzten 14 Tagen keine gemeldeten Ereignisse (neu, Preis gesenkt). Der regelmäßige Abgleich läuft nur, wenn er eingeschaltet ist.',
      hinweis: 'Die Suchaufträge des ImmoMetrica-Kontos. Für die Angebote einer Suche immometrica_treffer mit suche_id. Die Liste selbst verbraucht nichts.' };
  }
  /* v6240 · Angebote einer Suche kosten Kontingent: derselbe geschützte Weg wie immometrica_angebote (Cache, Deckel, Rückfrage).
     Ohne Schalter am Konto kommt hier keine Liste, sondern der Hinweis auf immometrica_angebote (dort die Rückfrage mit Token). */
  const r = await angeboteHolen(ctx, a, false);
  if (r && r.vorschau) {
    return { ok: false, nicht_ausgefuehrt: true, art: 'immometrica', ansicht: 'rueckfrage', suche_id: String(a.suche_id), suche_name: r.suche_name, kontingent: r.kontingent,
      kontingent_text: r.kontingent_text,
      hinweis: 'Dieser Abruf zählt auf das ImmoMetrica-Kontingent und wurde NICHT ausgeführt. Rufe immometrica_angebote mit denselben Angaben auf: '
        + 'es nennt dem Nutzer den Verbrauch und fragt nach seinem Ja.',
      naechster_aufruf_vorschlag: { name: 'immometrica_angebote', arguments: _argsOhne(a) } };
  }
  if (r && typeof r === 'object') delete r.nur_lesen;
  return r;
}

/* ══ v6240 · Angebote mit Kontingent-Deckel, Cache und Rückfrage ═════════════════════════════════════════════════════════
   Marcel 06.12.2026: „ImmoMetrica abfragen können, aber auf die 600 Abrufe der Schnittstelle achten.“
   Reihenfolge je Abruf einer Ergebnisseite:
     1. Cache: gleiche Suche, Seite und neuer_als_id in den letzten 24 Stunden → aus der eigenen Datenbank, kostet nichts
     2. Deckel (services/immometricaKontingent.js): nie über 95 Prozent gesamt, Connector höchstens 20 Prozent, geprüft mit dem
        schlechtesten Fall der Seite (bis zu 50 neue Angebote, weniger, wenn die Suche weniger Treffer hat)
     3. Rückfrage mit Verbrauch („kann bis zu 50 zählen, Stand 158 von 600“), außer der Schalter am Konto ist an
     4. Abruf, Buchung mit dem Kopf X-Limit-Used (gezählt = nachher minus vorher), Cache schreiben */
function _argsOhne(a) { const x = {}; ['suche_id', 'seite', 'neuer_als_id', 'sortieren', 'max'].forEach((k) => { if (a[k] != null) x[k] = a[k]; }); return x; }
function cacheSchluessel(a) { return [String(a.suche_id), Number.isInteger(a.seite) && a.seite > 1 ? a.seite : 1, a.neuer_als_id ? String(a.neuer_als_id) : ''].join('|'); }
async function cacheLesen(userId, schl) {
  try {
    const r = await deps().query('SELECT antwort, abgerufen_at FROM mcp_immometrica_cache WHERE user_id = $1 AND schluessel = $2', [userId, schl]);
    if (!r.rowCount) return null;
    const am = new Date(r.rows[0].abgerufen_at).getTime();
    if (!(deps().jetzt() - am < CACHE_MS)) return null;
    let x = r.rows[0].antwort; if (typeof x === 'string') { try { x = JSON.parse(x); } catch (e) { x = null; } }
    return x ? Object.assign({}, x, { abgerufen_at: new Date(am).toISOString() }) : null;
  } catch (e) { return null; }
}
async function cacheSchreiben(userId, schl, sucheId, antwort) {
  try {
    await deps().query('INSERT INTO mcp_immometrica_cache (user_id, schluessel, suche_id, antwort, abgerufen_at) VALUES ($1,$2,$3,$4::jsonb,NOW()) '
      + 'ON CONFLICT (user_id, schluessel) DO UPDATE SET antwort = EXCLUDED.antwort, abgerufen_at = NOW()', [userId, schl, String(sucheId), JSON.stringify(antwort)]);
    await deps().query("DELETE FROM mcp_immometrica_cache WHERE user_id = $1 AND abgerufen_at < NOW() - INTERVAL '7 days'", [userId]);
  } catch (e) { /* Cache ist Komfort */ }
}
/** Ein Angebot aus den gecachten Seiten einer Suche (24 Stunden), ohne Abruf → { raw } | null */
async function cacheAngebot(userId, sucheId, angebotId) {
  try {
    const r = await deps().query('SELECT antwort, abgerufen_at FROM mcp_immometrica_cache WHERE user_id = $1 AND suche_id = $2 ORDER BY abgerufen_at DESC LIMIT 40', [userId, String(sucheId)]);
    for (const z of r.rows) {
      if (!(deps().jetzt() - new Date(z.abgerufen_at).getTime() < CACHE_MS)) continue;
      let x = z.antwort; if (typeof x === 'string') { try { x = JSON.parse(x); } catch (e) { x = null; } }
      const t = x && Array.isArray(x.roh) ? x.roh.find((it) => it && String(it.id) === String(angebotId)) : null;
      if (t) return { raw: t, abgerufen_at: new Date(z.abgerufen_at).toISOString() };
    }
  } catch (e) { /* ohne Cache */ }
  return null;
}
/* v6240 · Suchliste je Konto 15 Minuten im Speicher: sie kostet kein Kontingent, aber zwei Anfragen (Wurzel und searches/). Rückfrage und
   Abruf danach brauchen sie nicht erneut. */
const _suchen = new Map();
async function suchenHolen(userId, token) {
  const m = _suchen.get(userId), jetzt = deps().jetzt();
  if (m && jetzt - m.zeit < 15 * 60 * 1000) return m.liste;
  const l = await deps().imo.getSearches(token);
  _suchen.set(userId, { zeit: jetzt, liste: l });
  if (_suchen.size > 2000) _suchen.clear();
  return l;
}
async function _sucheZu(userId, token, sucheId) {
  try { const l = await suchenHolen(userId, token); return (l || []).find((s) => String(s.id) === String(sucheId)) || null; } catch (e) { return null; }
}
/** Schlechtester Fall der Seite: bis zu 50, weniger, wenn die Suche weniger Treffer hat (count aus der kostenlosen Suchliste) */
function moeglichAuf(suche, a) {
  const S = deps().kontingent.SEITE_MAX;
  if (a.neuer_als_id || !suche || suche.count == null || !Number.isFinite(Number(suche.count))) return S;
  const seite = Number.isInteger(a.seite) && a.seite > 1 ? a.seite : 1;
  return Math.max(0, Math.min(S, Number(suche.count) - (seite - 1) * S));
}
async function _liste(ctx, roh, a) {
  const items = roh.map((raw) => ({ raw: raw, dp: deps().mapping.mapToDp(raw) }));
  const ids = items.map((it) => String(it.raw.id)).filter(Boolean);
  const dp = await _inDealpilot(ctx.userId, ids);
  let liste = items.map((it) => treffer(it, dp[String(it.raw.id)]));
  if (a.sortieren === 'rendite') liste = liste.slice().sort((x, y) => (y.bruttorendite_pct || 0) - (x.bruttorendite_pct || 0));
  return liste;
}
async function _kontingentJetzt(ctx, moeglich) {
  const K = deps().kontingent;
  const s = await K.stand(ctx.userId), c = await K.connector(ctx.userId);
  const p = K.pruefen(s, c, moeglich);
  p.stand_am = s.am || null; p.stand_quelle = s.quelle || null;
  return p;
}
const HINWEIS_ANGEBOTE = 'Angebote der Suche. link_angebot öffnet das Inserat, eine Anfrage an den Anbieter stellt der Nutzer dort (ImmoMetrica liefert '
  + 'keine Kontaktdaten und keinen eigenen Anfrage-Link). Übernehmen nach DealPilot: immometrica_uebernehmen mit suche_id und angebot_id '
  + '(Vorschau mit kostenlosem Quick-Check, angelegt erst nach dem Ja). Dieselbe Seite kommt 24 Stunden lang aus DealPilot, ohne neuen Abruf. '
  + 'Mehrere auf einmal einschätzen: grob_aufruf (akquise_grobeinschaetzung mit suche_id und angebot_ids, kostenlos, kein neuer Abruf). '
  + 'Keine Portalnamen nennen.';

/* v7140 · Demo Akquise Schritt 1 „Alle grob einschätzen“: die Angebote dieser Seite, die noch nicht in DealPilot sind (höchstens 10),
   gehen an akquise_grobeinschaetzung. Die liest nur den 24-Stunden-Speicher dieser Suche, also kein Abruf und nichts gezählt. */
const GROB_MAX = 10;
function grobAufruf(sucheId, liste) {
  const ids = (liste || []).filter((x) => x && x.angebot_id && !x.in_dealpilot).map((x) => x.angebot_id).slice(0, GROB_MAX);
  if (!ids.length) return undefined;
  return { name: 'akquise_grobeinschaetzung', arguments: { suche_id: String(sucheId), angebot_ids: ids },
    wort: ids.length === 1 ? 'Grob einschätzen' : 'Alle ' + ids.length + ' grob einschätzen' };
}

/** Kern für immometrica_angebote und immometrica_treffer mit suche_id. bestaetigt: der Nutzer hat die Rückfrage bejaht (Einmal-Token). */
async function angeboteHolen(ctx, a, bestaetigt) {
  a = a || {};
  const d = deps(), K = d.kontingent;
  const token = await d.token(ctx.userId);
  if (!token) return OHNE_ZUGANG;
  const max = Number.isInteger(a.max) && a.max > 0 ? Math.min(a.max, 50) : 20;
  const seite = Number.isInteger(a.seite) && a.seite > 1 ? a.seite : null;
  const schl = cacheSchluessel(a);
  /* 1 · Cache */
  const c = await cacheLesen(ctx.userId, schl);
  if (c && Array.isArray(c.roh)) {
    const liste = await _liste(ctx, c.roh, a);
    return { ok: true, nur_lesen: bestaetigt ? undefined : true, art: 'immometrica', ansicht: 'angebote', suche_id: String(a.suche_id), suche_name: c.suche_name || undefined,
      anzahl: liste.length, insgesamt: c.count != null ? c.count : undefined, weitere_seite: c.next ? (seite || 1) + 1 : undefined,
      treffer: liste.slice(0, max), treffer_weitere: liste.length > max ? liste.length - max : undefined,
      aus_cache: true, abgerufen_at: c.abgerufen_at, gezaehlt: 0, grob_aufruf: grobAufruf(a.suche_id, liste.slice(0, max)),
      kontingent: await _kontingentJetzt(ctx, 0),
      kontingent_text: 'Aus DealPilot (abgerufen am ' + _zeit(c.abgerufen_at) + '), kein neuer Abruf, nichts gezählt.', hinweis: HINWEIS_ANGEBOTE };
  }
  /* 2 · Deckel */
  const suche = await _sucheZu(ctx.userId, token, a.suche_id);
  const p = await _kontingentJetzt(ctx, moeglichAuf(suche, a));
  if (!p.erlaubt) {
    return { ok: false, nicht_ausgefuehrt: true, art: 'immometrica', ansicht: 'gesperrt', suche_id: String(a.suche_id), suche_name: suche ? suche.name : undefined,
      kontingent_gesperrt: p.grund, kontingent: p, kontingent_text: K.text(p), hinweis: K.GRUND_TEXT[p.grund] };
  }
  /* 3 · Rückfrage */
  let auto = false;
  if (!bestaetigt) { try { auto = await d.auto(ctx.userId); } catch (e) { auto = false; } }
  if (!bestaetigt && !auto) {
    return { ok: false, vorschau: true, art: 'immometrica', ansicht: 'rueckfrage', suche_id: String(a.suche_id), suche_name: suche ? suche.name : undefined,
      seite: seite || 1, kontingent: p, kontingent_text: K.text(p),
      bestaetigungsfrage: K.text(p) + ' Soll DealPilot die Angebote' + (suche && suche.name ? ' der Suche „' + String(suche.name).slice(0, 80) + '“' : '') + ' jetzt bei ImmoMetrica abrufen?',
      schalter: 'Ohne diese Rückfrage (innerhalb der Deckel): immometrica_abruf_automatik mit an true.' };
  }
  /* 4 · Abruf und Buchung */
  const vorher = await K.stand(ctx.userId);
  let r;
  try { r = await d.imo.getResults(token, String(a.suche_id), seite, a.neuer_als_id ? { offer_id_gt: String(a.neuer_als_id) } : null); }
  catch (e) { return Object.assign(_fehler(e), { art: 'immometrica', ansicht: 'gesperrt' }); }
  const roh = (r.items || []).map((it) => (it && (it.raw || it))).filter(Boolean);
  const b = await K.buchen(ctx.userId, vorher, r.kontingent, roh.length);
  const antwort = { roh: roh, count: r.count != null ? r.count : null, next: !!r.next, suche_name: suche ? suche.name : null };
  await cacheSchreiben(ctx.userId, schl, a.suche_id, antwort);
  const liste = await _liste(ctx, roh, a);
  const nachher = await _kontingentJetzt(ctx, 0);
  return { ok: true, nur_lesen: bestaetigt ? undefined : true, art: 'immometrica', ansicht: 'angebote', suche_id: String(a.suche_id), suche_name: suche ? suche.name : undefined,
    anzahl: liste.length, insgesamt: r.count != null ? r.count : undefined, weitere_seite: r.next ? (seite || 1) + 1 : undefined,
    treffer: liste.slice(0, max), treffer_weitere: liste.length > max ? liste.length - max : undefined,
    aus_cache: false, grob_aufruf: grobAufruf(a.suche_id, liste.slice(0, max)), gezaehlt: b.gezaehlt, gezaehlt_aus_kopf: b.aus_kopf, ohne_rueckfrage: !bestaetigt ? true : undefined,
    kontingent: nachher,
    kontingent_text: 'Abgerufen. ImmoMetrica hat ' + b.gezaehlt + (b.gezaehlt === 1 ? ' neues Angebot' : ' neue Angebote') + ' gezählt'
      + (b.aus_kopf ? '' : ' (ohne Zählerkopf als Obergrenze gebucht)') + '. '
      + (nachher.genutzt != null ? 'Stand ' + nachher.genutzt + ' von ' + nachher.limit + '.' : ''),
    hinweis: HINWEIS_ANGEBOTE };
}
function _zeit(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] + ' ' + m[4] + ':' + m[5] + ' UTC' : String(iso || ''); }

/** immometrica_angebote (Stufe schreiben wegen der Rückfrage mit Einmal-Token, liest aber nur; Recht: mcp_lesen, mcpRechte.LESEN_MIT_RUECKFRAGE) */
async function immometrica_angebote(ctx, a) {
  a = a || {};
  if (a.angebot_id) {
    /* Einzelinserat: nur aus dem Cache der letzten 24 Stunden (die Search API kennt keinen Abruf eines einzelnen Angebots) */
    const token = await deps().token(ctx.userId);
    if (!token) return OHNE_ZUGANG;
    const c = await cacheAngebot(ctx.userId, a.suche_id, a.angebot_id);
    if (!c) return { ok: false, nicht_ausgefuehrt: true, art: 'immometrica', ansicht: 'gesperrt', suche_id: String(a.suche_id),
      hinweis: 'Dieses Angebot ist in den letzten 24 Stunden nicht abgerufen worden. Erst immometrica_angebote mit suche_id (ohne angebot_id) aufrufen. Nichts abgerufen.' };
    const dp = await _inDealpilot(ctx.userId, [String(c.raw.id)]);
    const t = treffer({ raw: c.raw }, dp[String(c.raw.id)]);
    const m = deps().mapping.mapToDp(c.raw);
    const zusatz = { zustand: c.raw.condition || undefined, energieklasse: c.raw.energy_efficiency_class || undefined, hausgeld_monat_eur: _z(c.raw.maintenance) || undefined,
      grundstueck_m2: _z(c.raw.property_area) || undefined, einheiten: _z(c.raw.number_of_apartments) || undefined, provision: c.raw.commission_text ? String(c.raw.commission_text).slice(0, 80) : undefined,
      privat: c.raw.is_private === true ? true : undefined, felder_fuer_dealpilot: nachAussen(_felder(m)) };
    return { ok: true, nur_lesen: a.bestaetigt ? undefined : true, art: 'immometrica', ansicht: 'angebot', suche_id: String(a.suche_id), angebot: Object.assign(t, zusatz),
      aus_cache: true, abgerufen_at: c.abgerufen_at, gezaehlt: 0,
      hinweis: 'Ein Angebot aus der Liste der letzten 24 Stunden, ohne neuen Abruf. Übernehmen: immometrica_uebernehmen. Keine Portalnamen nennen.' };
  }
  return angeboteHolen(ctx, a, a.bestaetigt === true);
}

/** immometrica_kontingent (lesen): Stand, Deckel, Schalter, Cache, ohne Abruf */
async function immometrica_kontingent(ctx) {
  const d = deps(), K = d.kontingent;
  const token = await d.token(ctx.userId);
  const s = await K.stand(ctx.userId), c = await K.connector(ctx.userId);
  const p = K.pruefen(s, c, K.SEITE_MAX);
  let auto = false; try { auto = await d.auto(ctx.userId); } catch (e) { auto = false; }
  let cache = 0;
  try { const r = await d.query("SELECT COUNT(*) AS n FROM mcp_immometrica_cache WHERE user_id = $1 AND abgerufen_at > NOW() - INTERVAL '24 hours'", [ctx.userId]); cache = r.rowCount ? Number(r.rows[0].n) || 0 : 0; } catch (e) { cache = 0; }
  return { ok: true, art: 'immometrica', ansicht: 'kontingent', zugang: !!token, monat: K.monat(),
    kontingent: Object.assign(p, { stand_am: s.am || null, stand_quelle: s.quelle || null, stand_grund: s.grund || undefined, connector_abrufe: c.abrufe }),
    regel: { gesamt_grenze_pct: Math.round(K.GESAMT_GRENZE * 100), connector_anteil_pct: Math.round(K.CONNECTOR_ANTEIL * 100), seite_bis: K.SEITE_MAX, cache_stunden: 24 },
    ohne_rueckfrage: auto, seiten_im_cache: cache,
    kontingent_text: (s.bekannt ? 'Stand ' + s.genutzt + ' von ' + (s.limit || K.LIMIT_VORGABE) + ' genutzt' : 'Stand in diesem Monat noch unbekannt')
      + '. Über DealPilot für Claude und ChatGPT in diesem Monat ' + c.genutzt + ' von höchstens ' + p.deckel_connector + '.',
    hinweis: 'ImmoMetrica zählt jedes neu gesehene Angebot je Monat (Suchliste und schon gesehene Angebote kosten nichts). DealPilot für Claude und ChatGPT ruft '
      + 'höchstens ' + Math.round(K.CONNECTOR_ANTEIL * 100) + ' Prozent des Monatskontingents ab und nie, wenn das Konto damit über ' + Math.round(K.GESAMT_GRENZE * 100)
      + ' Prozent kommen könnte. Dieselbe Seite kommt 24 Stunden aus DealPilot. ' + (auto ? 'Abrufe ohne Rückfrage sind an.' : 'Vor jedem Abruf kommt eine Rückfrage mit dem Verbrauch.')
      + (token ? '' : ' Für dieses Konto ist kein ImmoMetrica-Zugang hinterlegt (integration_einrichten, art immometrica).') };
}

/** immometrica_abruf_automatik (schreiben): Schalter am Konto */
async function immometrica_abruf_automatik(ctx, a) {
  a = a || {};
  const an = a.an === true;
  const K = deps().kontingent;
  const vorher = await deps().auto(ctx.userId).catch(() => false);
  if (a.bestaetigt !== true) {
    if (vorher === an) return { ok: true, nur_lesen: true, art: 'immometrica', ansicht: 'kontingent', ohne_rueckfrage: an, unveraendert: true,
      hinweis: an ? 'Abrufe ohne Rückfrage sind schon an.' : 'Vor jedem Abruf kommt schon eine Rückfrage.' };
    return { ok: false, vorschau: true, alt: vorher ? 'ohne Rückfrage' : 'mit Rückfrage', neu: an ? 'ohne Rückfrage' : 'mit Rückfrage',
      bestaetigungsfrage: an
        ? 'Soll DealPilot ImmoMetrica-Angebote künftig ohne Rückfrage abrufen? Die Deckel bleiben: höchstens ' + Math.round(K.CONNECTOR_ANTEIL * 100)
          + ' Prozent des Monatskontingents über Claude und ChatGPT und nie über ' + Math.round(K.GESAMT_GRENZE * 100) + ' Prozent gesamt. Jeder Abruf kann bis zu 50 neue Angebote zählen.'
        : 'Soll DealPilot vor jedem ImmoMetrica-Abruf wieder nach deinem Ja fragen?' };
  }
  await deps().autoSetzen(ctx.userId, an);
  return { ok: true, art: 'immometrica', ansicht: 'kontingent', ohne_rueckfrage: an, gespeichert: true,
    hinweis: an ? 'Gespeichert: Abrufe ohne Rückfrage, innerhalb der Deckel.' : 'Gespeichert: vor jedem Abruf kommt eine Rückfrage mit dem Verbrauch.' };
}

/* ── immometrica_uebernehmen ─────────────────────────────────────────── */
/* v6240 · nach außen (Claude, ChatGPT, Hub) keine Portalnamen: die Zeile „Quelle: <Portal> … <Link>“ der Notiz (immometricaMapping.buildSummary)
   wird zu „Inserat: <Link>“. Am Objekt bleibt die Notiz wie beim Import der App. */
function nachAussen(felder) {
  const x = Object.assign({}, felder);
  if (typeof x.notizen === 'string') {
    x.notizen = x.notizen.split('\n').map((z) => {
      if (/^Quelle: /.test(z)) { const m = z.match(/(https?:\/\/\S+)/); return m ? 'Inserat: ' + m[1] : 'Inserat'; }
      return /^Auf \d+ Portalen gelistet$/.test(z) ? 'Auf mehreren Seiten inseriert' : z;
    }).join('\n');
  }
  return x;
}
function _felder(dp) {
  const f = deps().fuehrung, felder = {};
  Object.keys(dp).forEach((k) => {
    const v = dp[k];
    if (v == null || v === '' || META.indexOf(k) >= 0) return;
    let fd = null; try { fd = f.feld(k); } catch (e) { fd = null; }
    if (!fd) return;
    felder[k] = _de(v);
  });
  return felder;
}
async function immometrica_uebernehmen(ctx, a) {
  a = a || {};
  const d = deps();
  const token = await d.token(ctx.userId);
  if (!token) return OHNE_ZUGANG;
  /* v6240 · nur aus den Angeboten der letzten 24 Stunden (Cache), nie ein eigener Abruf: bis v6230 suchte _finden bis zu
     vier Seiten bei ImmoMetrica, an der Kontingent-Rückfrage vorbei. */
  const c = await cacheAngebot(ctx.userId, a.suche_id, a.angebot_id);
  const it = c ? { raw: c.raw } : null;
  if (!it) return { ok: false, nicht_ausgefuehrt: true, hinweis: 'Dieses Angebot ist in den letzten 24 Stunden nicht abgerufen worden. Erst immometrica_angebote mit suche_id aufrufen '
    + '(mit Rückfrage zum Kontingent), dann übernehmen. Nichts angelegt, nichts abgerufen.' };
  const raw = it.raw || it, dp = it.dp || d.mapping.mapToDp(raw);
  const felder = _felder(dp);
  const meta = {}; META.forEach((k) => { if (dp[k] != null && dp[k] !== '') meta[k] = dp[k]; });
  const schon = (await _inDealpilot(ctx.userId, [String(raw.id)]))[String(raw.id)];
  const dub = schon ? [] : await require('./akquise').dubletten(ctx.userId, felder);
  const t = treffer(it, schon);
  /* kostenloser Quick-Check der Vorschau: dasselbe Werkzeug wie schnellcheck */
  let qc = null;
  const qa = require('./akquise').schnellcheckArgs(felder);
  if (qa.kaufpreis > 0 && qa.nettokaltmiete_monat > 0) {
    try { qc = require('./akquise').kennzahlenAus(await d.werkzeuge().finde('schnellcheck').fn(ctx, qa)); } catch (e) { qc = null; }
  }
  if (schon) return { ok: false, nicht_ausgefuehrt: true, bestaetigbar: false, schon_in_dealpilot: schon, angebot: t,
    hinweis: 'Dieses Angebot ist schon als Objekt ' + (schon.objektnummer || schon.id) + ' in DealPilot. Nichts angelegt.' };
  if (dub.length && a.gleiche_anschrift_ok !== true) return { ok: false, nicht_ausgefuehrt: true, bestaetigbar: false, dublette: dub, angebot: t,
    hinweis: 'Unter dieser Anschrift gibt es schon ' + dub.map((x) => 'Objekt ' + (x.objektnummer || x.id) + ' (' + x.status + ')').join(' und ')
      + '. Nichts angelegt. Nur wenn der Nutzer ausdrücklich ein zweites Objekt will: gleiche_anschrift_ok true.' };
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, angebot: t, wuerde_anlegen: nachAussen(felder), status_neu: 'In Prüfung',
      quickcheck: qc || { gerechnet: false, grund: 'Kaufpreis oder Kaltmiete fehlen im Angebot' },
      bestaetigungsfrage: 'Soll DealPilot das Angebot ' + (t.adresse || t.titel || t.angebot_id) + ' als Objekt im Status In Prüfung anlegen?' };
  }
  const plan = await d.plan(ctx.userId);
  if (plan && plan.max_objects != null && plan.max_objects >= 0) {
    const n = await d.query('SELECT COUNT(*) AS cnt FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL', [ctx.userId]);
    if (parseInt(n.rows[0].cnt, 10) >= plan.max_objects) return { ok: false, grenze_erreicht: true, hinweis: 'Die Objektgrenze des Pakets ist erreicht. Nichts angelegt.' };
  }
  const o = await d.anlegen(ctx.userId, Object.assign({}, felder, meta));
  if (ctx.merkeObjekt) ctx.merkeObjekt(o.id);
  let kennzahlen = null;
  try { const b = await require('../flowBerechnung').berechnen(ctx.userId, o.id, { speichern: false }); kennzahlen = { score: b.quickcheck ? b.quickcheck.score : null, stufe: b.quickcheck ? b.quickcheck.stufe : null }; }
  catch (e) { kennzahlen = null; }
  return { ok: true, objekt_id: o.id, objektnummer: o.seq_no || o.objektnummer || undefined, status: 'In Prüfung', uebernommen: felder, angebot: t,
    kennzahlen_neu: kennzahlen || undefined, link: require('./integrationen').appLink(ctx, { zu: '1', obj: o.id, reiter: 'objekt' }),
    hinweis: 'Angelegt im Status In Prüfung. Das Angebot bleibt mit ImmoMetrica verknüpft (Preisänderungen meldet der Abgleich, wenn er läuft). '
      + 'Bewirtschaftung, Finanzierung und Lage ergänzt der Nutzer in DealPilot oder über objekt_gefuehrt.' };
}

const SUCHE = { type: 'string', maxLength: 60, description: 'suche_id aus immometrica_treffer (ohne Angabe: Liste der Suchaufträge)' };
const WERKZEUGE = [
  { name: 'immometrica_treffer', stufe: 'lesen', fn: immometrica_treffer, titel: 'ImmoMetrica: Suchaufträge und Treffer',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    beschreibung: 'Liest das ImmoMetrica-Konto des Nutzers: ohne suche_id die Suchaufträge und die zuletzt gemeldeten Ereignisse (neu, Preis gesenkt, '
      + 'unter Zielpreis), ohne Abruf und ohne Kontingent. Mit suche_id kommen die Angebote nur aus den letzten 24 Stunden oder mit eingeschaltetem '
      + 'Schalter (immometrica_abruf_automatik), sonst der Hinweis auf immometrica_angebote (Rückfrage zum Kontingent). Wann nehmen: „was gibt es Neues '
      + 'bei ImmoMetrica?“, „welche Suchaufträge habe ich?“. Wann nicht: die Angebote einer Suche abrufen (immometrica_angebote), Marktmiete oder '
      + 'Marktwert (marktmiete, marktpreis_ohne_objekt), eigene Objekte (objekte_liste). Ohne hinterlegten Zugang: integration_einrichten mit art immometrica.',
    parameter: { type: 'object', properties: { suche_id: SUCHE,
      seite: { type: 'integer', minimum: 1, maximum: 200, description: 'Seite der Treffer (50 je Seite)' },
      neuer_als_id: { type: 'string', maxLength: 30, description: 'nur Angebote mit höherer Id (neu seit dem letzten Blick)' },
      sortieren: { type: 'string', enum: ['rendite', 'eingang'], description: 'rendite: höchste Bruttorendite zuerst' },
      max: { type: 'integer', minimum: 1, maximum: 50, description: 'höchstens so viele Angebote (Vorgabe 20)' } },
      additionalProperties: false } },
  { name: 'immometrica_uebernehmen', stufe: 'schreiben', fn: immometrica_uebernehmen, titel: 'ImmoMetrica: Angebot übernehmen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    beschreibung: 'Legt ein ImmoMetrica-Angebot als Objekt im Status In Prüfung an, mit derselben Feldzuordnung wie der Import der App und der '
      + 'Verknüpfung zum Angebot. Der erste Aufruf zeigt nur die Vorschau mit den Feldern und einem kostenlosen Quick-Check, angelegt wird erst mit '
      + 'naechster_aufruf nach dem Ja des Nutzers. Schon übernommene Angebote und gleiche Anschriften werden nicht doppelt angelegt. '
      + 'Wann nehmen: der Nutzer will ein Angebot aus immometrica_treffer in DealPilot prüfen. Wann nicht: Exposé als Datei oder Text (akquise_expose).',
    parameter: { type: 'object', properties: { suche_id: { type: 'string', maxLength: 60, description: 'suche_id aus immometrica_treffer' },
      angebot_id: { type: 'string', maxLength: 30, description: 'angebot_id aus immometrica_treffer' },
      gleiche_anschrift_ok: { type: 'boolean', description: 'true nur, wenn der Nutzer ausdrücklich ein zweites Objekt an derselben Anschrift will' } },
      required: ['suche_id', 'angebot_id'], additionalProperties: false } },
  /* v6240 · Angebote mit Kontingent-Deckel, Cache und Rückfrage (Stufe schreiben nur wegen des Einmal-Tokens, Recht mcp_lesen) */
  { name: 'immometrica_angebote', stufe: 'schreiben', fn: immometrica_angebote, titel: 'ImmoMetrica: Angebote einer Suche abrufen', ansicht: true,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    beschreibung: 'Ruft die Angebote eines ImmoMetrica-Suchauftrags ab (Kaufpreis, Fläche, Miete, Bruttorendite, Link zum Inserat, schon in DealPilot) '
      + 'und achtet auf das Monatskontingent: dieselbe Seite kommt 24 Stunden aus DealPilot ohne neuen Abruf. Sonst nennt der erste Aufruf den Verbrauch '
      + '(„kann bis zu 50 neue Angebote zählen, Stand 158 von 600“) und fragt nach dem Ja, abgerufen wird erst mit naechster_aufruf. Über Claude und '
      + 'ChatGPT höchstens 20 Prozent des Monatskontingents und nie über 95 Prozent gesamt. Mit angebot_id ein einzelnes Angebot aus den letzten 24 Stunden '
      + '(ohne Abruf). Wann nehmen: „zeig mir die Treffer meiner Suche“, „was ist neu in meiner Suche?“, ein Angebot im Detail. Wann nicht: Liste der '
      + 'Suchaufträge (immometrica_treffer ohne suche_id), Stand des Kontingents (immometrica_kontingent).',
    parameter: { type: 'object', properties: { suche_id: { type: 'string', maxLength: 60, description: 'suche_id aus immometrica_treffer' },
      seite: { type: 'integer', minimum: 1, maximum: 200, description: 'Seite der Treffer (50 je Seite)' },
      neuer_als_id: { type: 'string', maxLength: 30, description: 'nur Angebote mit höherer Id (neu seit dem letzten Blick)' },
      sortieren: { type: 'string', enum: ['rendite', 'eingang'], description: 'rendite: höchste Bruttorendite zuerst' },
      max: { type: 'integer', minimum: 1, maximum: 50, description: 'höchstens so viele Angebote zeigen (Vorgabe 20)' },
      angebot_id: { type: 'string', maxLength: 30, description: 'ein Angebot aus der Liste im Detail (nur aus den letzten 24 Stunden, ohne Abruf)' } },
      required: ['suche_id'], additionalProperties: false } },
  { name: 'immometrica_kontingent', stufe: 'lesen', fn: immometrica_kontingent, titel: 'ImmoMetrica: Kontingent', ansicht: true,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Zeigt das ImmoMetrica-Monatskontingent des Kontos ohne Abruf: genutzt von Limit (aus dem Zählerkopf der letzten Antwort), den Anteil '
      + 'über Claude und ChatGPT mit Deckel (20 Prozent), die Grenze von 95 Prozent, ob vor jedem Abruf gefragt wird und wie viele Seiten im 24-Stunden-Speicher '
      + 'liegen. Wann nehmen: „wie viel ImmoMetrica-Kontingent habe ich noch?“, vor größeren Abrufen. Wann nicht: Angebote abrufen (immometrica_angebote), Kontingent für Marktberichte (marktbericht_preis).',
    parameter: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'immometrica_abruf_automatik', stufe: 'schreiben', fn: immometrica_abruf_automatik, titel: 'ImmoMetrica: Abruf ohne Rückfrage',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Schalter am Konto: ImmoMetrica-Angebote über Claude und ChatGPT ohne Rückfrage abrufen (an true) oder wieder vor jedem Abruf fragen (an false). '
      + 'Die Deckel (20 Prozent über den Connector, nie über 95 Prozent gesamt) gelten immer. Mit Rückfrage und Einmal-Token. Wann nehmen: der Nutzer sagt '
      + '„frag nicht jedes Mal“ bzw. „frag wieder vorher“. Wann nicht: einen einzelnen Abruf bestätigen (dafür naechster_aufruf der Rückfrage).',
    parameter: { type: 'object', properties: { an: { type: 'boolean', description: 'true: ohne Rückfrage, false: vor jedem Abruf fragen' } }, required: ['an'], additionalProperties: false } }
];

/** EINE Zeile in mcpWerkzeuge.js */
function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  const V = require('./bestaetigung').VORSCHAU;
  V.immometrica_uebernehmen = 'fn';
  V.immometrica_angebote = 'fn';   /* v6240 · erster Aufruf: Cache, Deckel oder Rückfrage mit Verbrauch (schreibt nie) */
  V.immometrica_abruf_automatik = 'fn';
}

module.exports = { WERKZEUGE, registrieren, immometrica_treffer, immometrica_uebernehmen, immometrica_angebote, immometrica_kontingent, immometrica_abruf_automatik,
  angeboteHolen, cacheSchluessel, cacheAngebot, moeglichAuf, grobAufruf, GROB_MAX, suchenHolen, treffer, link, OHNE_ZUGANG, AUTO_SCHLUESSEL, _setzeDeps, _suchenLeeren: () => _suchen.clear() };
