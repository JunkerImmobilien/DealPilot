'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/immometricaFlow.js — v3298 · Flow Investor, Punkt 4
 * ImmoMetrica-Staende speichern, Preissenkungen und Zielpreise melden.
 *
 *   · stand(raw) / erkennen(alt, neu, opt)  rein - die Erkennung (neu, preis_gesenkt,
 *     unter_zielpreis, offline, wieder_online), geprueft von tools/immometrica-flow-pruefen.mjs
 *   · lauf(userId)  ein Abruf je Suche des Nutzers: beim ersten Mal nur Grundstand (keine
 *     Ereignisse, sonst waere jeder Treffer „neu"), danach inkrementell ueber die Filter, die
 *     der Support empfiehlt (offer_id_gt, last_modified_after, offline_date_after, reactivated_after).
 *     Kontingent: gezaehlt wird jedes EINDEUTIGE Objekt je Monat und Land; erneut abgerufene kosten
 *     nichts (immometricaService.js v3168).
 *   · Ereignisse -> Tabelle immometrica_ereignisse und Webhook an den Hub (maklerHubService.ereignis,
 *     HMAC wie verbindung.getrennt); GET /immometrica/ereignisse?seit= zum Nachholen.
 *   · Ist der Treffer ein DealPilot-Objekt (data._immometrica_id), wird verknuepft (objekt_id) und der
 *     Preis am Objekt bekommt eine Preishistorie (data._preishistorie).
 *
 * DER REGELMAESSIGE JOB IST AUS: starten() tut nur etwas mit FLOW_IMMOMETRICA_JOB=an
 * (Auftrag 11.11.2026: erst Kontingentbelastung messen, dann freigeben).
 * Keine Kontaktdaten: gespeichert werden Id, Preis, Flaeche, Titel, Link, Online-Status.
 * ═══════════════════════════════════════════════════════════════════════════ */
const { query } = require('../db/pool');

function _zahl(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }

/** Der Stand eines Treffers - nur die Felder, die gemeldet werden. */
function stand(raw) {
  const r = raw || {};
  const pl = Array.isArray(r.platforms) ? r.platforms : [];
  const link = (pl.find((p) => p && p.url && p.active !== false) || pl.find((p) => p && p.url) || {}).url || null;
  const online = !r.offline_since && (pl.length ? pl.some((p) => p && p.active !== false) : true);
  return {
    offer_id: r.id != null ? String(r.id) : null,
    preis: _zahl(r.buying_price), flaeche: _zahl(r.living_space),
    titel: r.title ? String(r.title).slice(0, 200) : null, link: link, online: online
  };
}

/**
 * erkennen(alt, neu, opt) — rein. alt: gespeicherter Stand oder null, neu: stand(raw).
 * opt.alarme { preissenkung_pct, unter_zielpreis }, opt.zielpreis (Zahl oder null), opt.grundstand (erster Lauf)
 * -> [{ art, preis_alt, preis_neu, senkung_pct, zielpreis }]
 */
function erkennen(alt, neu, opt) {
  opt = opt || {};
  const a = opt.alarme || {};
  const aus = [];
  if (!neu || !neu.offer_id) return aus;
  if (!alt) {
    if (opt.grundstand) return aus;
    aus.push({ art: 'neu', preis_alt: null, preis_neu: neu.preis });
  } else {
    if (alt.online && !neu.online) aus.push({ art: 'offline', preis_alt: alt.preis, preis_neu: neu.preis });
    if (!alt.online && neu.online) aus.push({ art: 'wieder_online', preis_alt: alt.preis, preis_neu: neu.preis });
    if (alt.preis > 0 && neu.preis > 0 && neu.preis < alt.preis) {
      const pct = Math.round((1 - neu.preis / alt.preis) * 10000) / 100;
      const schwelle = _zahl(a.preissenkung_pct);
      if (schwelle == null || pct >= schwelle) aus.push({ art: 'preis_gesenkt', preis_alt: alt.preis, preis_neu: neu.preis, senkung_pct: pct });
    }
  }
  const z = _zahl(opt.zielpreis);
  if (a.unter_zielpreis === true && z > 0 && neu.preis > 0 && neu.preis <= z && !(alt && alt.preis > 0 && alt.preis <= z)) {
    aus.push({ art: 'unter_zielpreis', preis_alt: alt ? alt.preis : null, preis_neu: neu.preis, zielpreis: z });
  }
  return aus;
}

/* ── Datenbank und Lauf ─────────────────────────────────────────────── */
async function _zielpreisFuer(userId, offerId, profil) {
  const r = await query("SELECT id, data->'_flow_berechnung'->'quickcheck'->>'zielpreis' AS zp FROM objects WHERE user_id=$1 AND data->>'_immometrica_id' = $2 LIMIT 1", [userId, String(offerId)]);
  const objektId = r.rowCount ? r.rows[0].id : null;
  let zp = r.rowCount ? _zahl(r.rows[0].zp) : null;
  if (zp == null && profil && profil.ziele && profil.ziele.max_kaufpreis > 0) zp = profil.ziele.max_kaufpreis;
  return { objektId, zielpreis: zp };
}

async function _preishistorie(userId, objektId, preis, alt) {
  if (!objektId || !(preis > 0)) return;
  const eintrag = JSON.stringify([{ am: new Date().toISOString(), preis: preis, vorher: alt || null, quelle: 'immometrica' }]);
  await query(
    `UPDATE objects SET data = jsonb_set(COALESCE(data,'{}'::jsonb), '{_preishistorie}', COALESCE(data->'_preishistorie','[]'::jsonb) || $3::jsonb, true),
            version = version + 1, updated_at = NOW()
      WHERE id = $1 AND user_id = $2`, [objektId, userId, eintrag]);
}

async function _ereignisSpeichern(userId, sucheId, s, e, objektId, it) {
  /* v6150b · Hub 0.43.0: Aus preis_gesenkt / unter_zielpreis legt der HUB die Aufgabe an (ref = pipeline_id). Deshalb den Akquise-Fall
     finden bzw. anlegen, BEVOR das Ereignis gespeichert und gesendet wird. Der Wächter legt dafür keine eigene Aufgabe an. */
  let pipelineId = null;
  try { pipelineId = await require('./mcp/waechter').fallFuerEreignis(userId, sucheId, it || { raw: { id: s.offer_id, title: s.titel, buying_price: s.preis, living_space: s.flaeche } }, e, objektId); }
  catch (x) { console.warn('[immometrica-flow] Fall zum Ereignis ' + e.art + ' ' + s.offer_id + ': ' + x.message); pipelineId = null; }
  const r = await query(
    `INSERT INTO immometrica_ereignisse (user_id, art, suche_id, offer_id, objekt_id, titel, link, preis_alt, preis_neu, senkung_pct, zielpreis)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, at`,
    [userId, e.art, sucheId, s.offer_id, objektId, s.titel, s.link, e.preis_alt, e.preis_neu, e.senkung_pct || null, e.zielpreis || null]);
  const daten = { art: e.art, suche_id: sucheId, offer_id: s.offer_id, objekt_id: objektId, titel: s.titel, link: s.link,
    preis_alt: e.preis_alt, preis_neu: e.preis_neu, senkung_pct: e.senkung_pct || null, zielpreis: e.zielpreis || null,
    at: new Date(r.rows[0].at).toISOString(), ereignis_id: r.rows[0].id, pipeline_id: pipelineId || null };
  try { require('./maklerHubService').ereignis(userId, 'immometrica.' + e.art, daten); } catch (x) {}
  return daten;
}

/** Verarbeitet eine Liste roher Treffer einer Suche (rein bis auf die DB). */
async function verarbeiten(userId, sucheId, items, opt) {
  opt = opt || {};
  const ereignisse = [];
  for (const it of items) {
    const s = stand(it.raw || it);
    if (!s.offer_id) continue;
    const r = await query('SELECT preis, online, objekt_id FROM immometrica_staende WHERE user_id=$1 AND suche_id=$2 AND offer_id=$3', [userId, sucheId, s.offer_id]);
    const alt = r.rowCount ? { preis: _zahl(r.rows[0].preis), online: r.rows[0].online } : null;
    const zp = await _zielpreisFuer(userId, s.offer_id, opt.profil);
    /* ohne Stand nur dann „neu“, wenn der Treffer aus dem Filter neu (offer_id_gt) kommt - sonst still nachtragen */
    const ev = erkennen(alt, s, { alarme: opt.profil && opt.profil.alarme, zielpreis: zp.zielpreis,
      grundstand: opt.grundstand || (!alt && opt.nurNeuMelden && !it._echtNeu) });
    await query(
      `INSERT INTO immometrica_staende (user_id, suche_id, offer_id, preis, flaeche, titel, link, online, objekt_id, preis_geaendert_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, NULL)
       ON CONFLICT (user_id, suche_id, offer_id) DO UPDATE SET
         preis_geaendert_at = CASE WHEN immometrica_staende.preis IS DISTINCT FROM EXCLUDED.preis THEN NOW() ELSE immometrica_staende.preis_geaendert_at END,
         preis = EXCLUDED.preis, flaeche = EXCLUDED.flaeche, titel = EXCLUDED.titel, link = EXCLUDED.link,
         online = EXCLUDED.online, objekt_id = COALESCE(EXCLUDED.objekt_id, immometrica_staende.objekt_id), zuletzt_at = NOW()`,
      [userId, sucheId, s.offer_id, s.preis, s.flaeche, s.titel, s.link, s.online, zp.objektId]);
    if (alt && alt.preis !== s.preis && zp.objektId) { try { await _preishistorie(userId, zp.objektId, s.preis, alt.preis); } catch (x) {} }
    for (const e of ev) ereignisse.push(await _ereignisSpeichern(userId, sucheId, s, e, zp.objektId, it));
  }
  return ereignisse;
}

/** Ein Lauf fuer einen Nutzer. Gibt Zahlen und das Kontingent (Header X-Limit) zurueck. */
async function lauf(userId, opt) {
  opt = opt || {};
  const imo = require('./immometricaService');
  const creds = require('./providerCredentialsService');
  const token = await creds.getSecret(userId, 'immometrica');
  if (!token) return { ok: false, grund: 'kein ImmoMetrica-Zugang' };
  const profil = await require('./flowProfil').lesen(userId);
  let suchen = await imo.getSearches(token);
  /* v6150 · Konten, die nur den Wächter nutzen (keine Flow-Linie): nur Suchen mit aktiver Regel abfragen (Kontingent) */
  const W = require('./mcp/waechter');
  if (opt.nurWaechter) { const aktiv = await W.aktiveSuchen(userId); suchen = suchen.filter((su) => aktiv.has(String(su.id))); }
  const bericht = { ok: true, suchen: suchen.length, treffer: 0, ereignisse: 0, kontingent: null };
  for (const su of suchen) {
    const sid = String(su.id);
    /* v6150 · Monatskontingent (Tarif 600): bei 95 Prozent anhalten, keine weitere Suche abfragen */
    if (W.kontingentErschoepft(bericht.kontingent)) { bericht.angehalten = 'kontingent'; break; }
    const zust = await query('SELECT letzter_lauf_at, hoechste_offer_id FROM immometrica_abruf WHERE user_id=$1 AND suche_id=$2', [userId, sid]);
    const start = new Date().toISOString();
    let items = [], hoechste = zust.rowCount ? zust.rows[0].hoechste_offer_id : null, grundstand = !zust.rowCount;
    if (grundstand) {
      /* v3298a · GEMESSEN 11.11.2026 auf Staging (ein Abruf, Demo-Konto): Kontingent 600 je Monat, 158 genutzt, eine
         Suche hat 1.495 Treffer. Ein voller Grundstand (alle Seiten) haette das Monatskontingent allein gesprengt.
         Deshalb nur die ersten Seiten (FLOW_IMMOMETRICA_GRUNDSTAND_SEITEN, Vorgabe 1 = 50 Treffer); was spaeter ueber
         die Aenderungs-Filter auftaucht und noch keinen Stand hat, wird still nachgetragen (kein Ereignis). */
      const maxSeiten = Math.max(1, Math.min(20, Number(process.env.FLOW_IMMOMETRICA_GRUNDSTAND_SEITEN) || 1));
      let seite = 1, mehr = true;
      while (mehr && seite <= maxSeiten) { const r = await imo.getResults(token, sid, seite > 1 ? seite : null); bericht.kontingent = r.kontingent || bericht.kontingent; items = items.concat(r.items || []); mehr = !!r.next; seite++; }
    } else {
      const seit = zust.rows[0].letzter_lauf_at ? new Date(zust.rows[0].letzter_lauf_at).toISOString() : null;
      const teile = [];
      if (hoechste) teile.push(await imo.getAenderungen(token, sid, 'neu', hoechste));
      if (seit) for (const art of ['geaendert', 'offline', 'wieder_online']) teile.push(await imo.getAenderungen(token, sid, art, seit));
      const gesehen = new Set();
      teile.forEach((t) => { bericht.kontingent = t.kontingent || bericht.kontingent; (t.items || []).forEach((it) => { const id = it.raw && it.raw.id; if (id != null && gesehen.has(id)) return; if (id != null) gesehen.add(id); it._echtNeu = t.art === 'neu'; items.push(it); }); });
    }
    items.forEach((it) => { const id = it.raw && it.raw.id; if (id != null && (hoechste == null || Number(id) > Number(hoechste))) hoechste = String(id); });
    const ev = await verarbeiten(userId, sid, items, { profil: profil, grundstand: grundstand, nurNeuMelden: !grundstand });
    /* v6150 · Wächter je Suche: Ziel erreicht bzw. Preis gesenkt → Akquise-Fall mit Aufgabe (services/mcp/waechter.js) */
    try { const w = await W.auswerten(userId, sid, items, ev); if (w.faelle_neu || w.preis_meldungen) { bericht.waechter = bericht.waechter || { faelle_neu: 0, preis_meldungen: 0, aufgaben: 0 }; ['faelle_neu', 'preis_meldungen', 'aufgaben'].forEach((k) => { bericht.waechter[k] += w[k]; }); } }
    catch (eW) { console.warn('[immometrica-flow] Wächter ' + sid + ': ' + eW.message); }
    await query(
      `INSERT INTO immometrica_abruf (user_id, suche_id, letzter_lauf_at, hoechste_offer_id, kontingent) VALUES ($1,$2,$3,$4,$5::jsonb)
       ON CONFLICT (user_id, suche_id) DO UPDATE SET letzter_lauf_at=EXCLUDED.letzter_lauf_at, hoechste_offer_id=EXCLUDED.hoechste_offer_id, kontingent=EXCLUDED.kontingent`,
      [userId, sid, start, hoechste, JSON.stringify(bericht.kontingent || null)]);
    bericht.treffer += items.length; bericht.ereignisse += ev.length;
  }
  return bericht;
}

/** GET /immometrica/ereignisse?seit= (ISO-Zeit oder Ereignis-Id) */
async function ereignisse(userId, seit) {
  let r;
  /* v6150b · pipeline_id je Ereignis (Hub 0.43.0: ref der Aufgabe „Preis gesenkt …“): der Akquise-Fall desselben Angebots, eindeutig je Konto
     (Index akquise_pipeline_angebot). Der Fall entsteht in fallFuerEreignis vor dem Speichern des Ereignisses. */
  const SEL = 'SELECT e.*, p.id AS pipeline_id FROM immometrica_ereignisse e LEFT JOIN akquise_pipeline p ON p.user_id = e.user_id AND p.immometrica_id = e.offer_id ';
  if (seit != null && /^\d+$/.test(String(seit))) {
    r = await query(SEL + 'WHERE e.user_id=$1 AND e.id > $2 ORDER BY e.id LIMIT 500', [userId, Number(seit)]);
  } else {
    const t = seit ? new Date(seit) : new Date(Date.now() - 7 * 86400000);
    if (isNaN(t)) { const e = new Error('seit ungueltig (ISO-Zeit oder Ereignis-Id)'); e.statusCode = 400; throw e; }
    r = await query(SEL + 'WHERE e.user_id=$1 AND e.at > $2 ORDER BY e.id LIMIT 500', [userId, t.toISOString()]);
  }
  return r.rows.map((z) => ({ id: Number(z.id), art: z.art, suche_id: z.suche_id, offer_id: z.offer_id, objekt_id: z.objekt_id,
    titel: z.titel, link: z.link, preis_alt: _zahl(z.preis_alt), preis_neu: _zahl(z.preis_neu), senkung_pct: _zahl(z.senkung_pct),
    zielpreis: _zahl(z.zielpreis), at: new Date(z.at).toISOString(), pipeline_id: z.pipeline_id || null }));
}

/** Der regelmaessige Job - AUS, solange FLOW_IMMOMETRICA_JOB nicht „an" ist. */
function eingeschaltet() { return String(process.env.FLOW_IMMOMETRICA_JOB || '').toLowerCase() === 'an'; }

/* takt-1 (04.12.2026) · TAKT AM LETZTEN ECHTEN LAUF AUSRICHTEN
 * Bis hier lief der Abgleich per setInterval erstmals ein Intervall NACH dem Containerstart. Jeder Backend-Neustart
 * setzte die Uhr zurueck; an Tagen mit mehreren Prod-Builds lief er praktisch nie. Jetzt:
 *   · erster Lauf nach max(1 min, letzter Lauf + Intervall - jetzt), danach je ein Intervall nach dem letzten Lauf
 *     (Kette aus setTimeout, nach jedem Lauf neu geplant);
 *   · „letzter Lauf" = max(immometrica_abruf.letzter_lauf_at) ueber alle Konten (auch Waechter-Konten und
 *     Handlaeufe, sie kosten dasselbe Kontingent), dazu der letzte Versuch DIESES Prozesses (ein Lauf, der
 *     scheitert, schreibt nichts in die Tabelle - ohne den Merker liefe er sonst jede Minute erneut);
 *   · Streuung 0 bis 5 min, damit nicht zwei Container gleichzeitig ansetzen;
 *   · unter der Sperre (takt 'immometricaFlow') wird vor dem Lauf noch einmal gelesen: liegt der letzte Lauf
 *     weniger als Intervall - 10 min zurueck (anderer Container war schneller), setzt die Runde aus.
 * Ein Neustart fuehrt damit NIE zu einem zusaetzlichen Lauf innerhalb eines Intervalls.
 * Geprueft mit nachgebauter Uhr: tools/immometrica-flow-pruefen.mjs I5. */
const TAKT_MIN_MS = 60 * 1000;          // fruehestens 1 min nach dem Start
const TAKT_STREUUNG_MS = 5 * 60 * 1000; // + 0..5 min Streuung
const TAKT_TOLERANZ_MS = 10 * 60 * 1000;

function intervallMs() { return Math.max(1, Number(process.env.FLOW_IMMOMETRICA_STUNDEN) || 6) * 3600 * 1000; }

/** rein: Wartezeit bis zum naechsten Lauf. letzterMs null = noch nie gelaufen. zufall in [0,1). */
function planen(letzterMs, jetztMs, intervall, zufall) {
  const z = (zufall == null || !Number.isFinite(zufall)) ? Math.random() : Math.min(Math.max(zufall, 0), 0.999999);
  const bis = letzterMs == null ? 0 : letzterMs + intervall - jetztMs;
  return Math.max(TAKT_MIN_MS, bis) + Math.floor(z * TAKT_STREUUNG_MS);
}
/** rein: darf jetzt gelaufen werden? (Sicherung unter der Sperre) */
function faellig(letzterMs, jetztMs, intervall) { return letzterMs == null || jetztMs - letzterMs >= intervall - TAKT_TOLERANZ_MS; }

/** letzter echter Lauf aus der Datenbank (ms) oder null */
async function letzterLaufMs() {
  const r = await query('SELECT max(letzter_lauf_at) AS a FROM immometrica_abruf');
  const a = r.rows[0] && r.rows[0].a;
  return a ? new Date(a).getTime() : null;
}

/** Fuer den Container-Nachweis: was waere geplant? (liest nur) */
async function planung(opt) {
  const o = opt || {};
  const jetzt = o.jetzt != null ? o.jetzt : Date.now(), iv = intervallMs();
  const l = await letzterLaufMs();
  const ohneStreuung = planen(l, jetzt, iv, 0);
  return { job_an: eingeschaltet(), intervall_h: iv / 3600000, letzter_lauf: l ? new Date(l).toISOString() : null,
    naechster_lauf_ab: new Date(jetzt + ohneStreuung).toISOString(), naechster_lauf_bis: new Date(jetzt + ohneStreuung + TAKT_STREUUNG_MS).toISOString(),
    faellig_jetzt: faellig(l, jetzt, iv) };
}

/** Die Kette. Alles austauschbar fuer die nachgebaute Uhr im Pruefer. */
function takten(o) {
  const iv = o.intervallMs, log = o.log || ((t) => console.log('[immometrica-flow] ' + t));
  const iso = (ms) => (ms == null ? 'nie' : new Date(ms).toISOString());
  let lokal = null;   // letzter Versuch in diesem Prozess
  const runde = o.sperre(async () => {
    let l = null;
    try { l = await o.letzter(); } catch (e) { log('letzter Lauf nicht lesbar (' + e.message + ') - Runde ausgesetzt'); return 'nicht_lesbar'; }
    if (lokal != null && (l == null || lokal > l)) l = lokal;
    if (!faellig(l, o.jetzt(), iv)) { log('Runde ausgesetzt: letzter Lauf ' + iso(l) + ' liegt weniger als ein Intervall zurueck'); return 'nicht_faellig'; }
    lokal = o.jetzt();
    await o.alle();
    return 'gelaufen';
  });
  async function planeNaechsten(anlass) {
    let l = null, fehler = null;
    try { l = await o.letzter(); } catch (e) { fehler = e; }
    if (lokal != null && (l == null || lokal > l)) l = lokal;
    const jetzt = o.jetzt();
    /* Datenbank nicht lesbar und kein eigener Lauf: lieber ein volles Intervall warten als Kontingent riskieren */
    const ms = (fehler && lokal == null) ? iv : planen(l, jetzt, iv, o.zufall ? o.zufall() : undefined);
    log((anlass === 'start' ? 'Job AN, alle ' + (iv / 3600000) + ' h · ' : '') + 'letzter Lauf ' + iso(l) + (fehler ? ' (nicht lesbar: ' + fehler.message + ')' : '') +
      ' · naechster Lauf ' + iso(jetzt + ms) + ' (in ' + Math.round(ms / 60000) + ' min)');
    o.setTimeout(async () => {
      try { await runde(); } catch (e) { log('Runde: ' + (e && e.message)); }
      planeNaechsten('nach');
    }, ms);
  }
  return planeNaechsten('start');
}

function starten() {
  if (!eingeschaltet()) { console.log('[immometrica-flow] Job AUS (FLOW_IMMOMETRICA_JOB != an)'); return false; }
  const alle = async () => {
    try {
      const r = await query("SELECT DISTINCT z.user_id FROM user_zusaetze z JOIN user_provider_credentials c ON c.user_id = z.user_id AND c.provider = 'immometrica' WHERE z.zusatz='flow' AND z.aktiv AND z.linien ? 'investor'");
      const flow = new Set(r.rows.map((u) => String(u.user_id)));
      /* v6150 · dazu Konten mit aktivem Wächter (akquise_waechter), die nur ihre überwachten Suchen abfragen */
      let waechter = []; try { waechter = await require('./mcp/waechter').kontenMitRegel(); } catch (eW) { waechter = []; }
      const alleKonten = r.rows.map((u) => ({ id: u.user_id, nurWaechter: false })).concat(waechter.filter((id) => !flow.has(String(id))).map((id) => ({ id: id, nurWaechter: true })));
      for (const u of alleKonten) { try { const b = await lauf(u.id, { nurWaechter: u.nurWaechter }); console.log('[immometrica-flow] ' + u.id + ' ' + JSON.stringify(b)); } catch (e) { console.warn('[immometrica-flow] ' + u.id + ': ' + e.message); } }
    } catch (e) { console.warn('[immometrica-flow] Runde: ' + e.message); }
  };
  const ts = require('../utils/taktSperre');
  /* v3311 · Sperre gegen Doppellauf bleibt: takt('immometricaFlow', …) */
  takten({ intervallMs: intervallMs(), jetzt: () => Date.now(), setTimeout: (fn, ms) => setTimeout(fn, ms), letzter: letzterLaufMs,
    sperre: (fn) => async () => { const r = await ts.takt('immometricaFlow', fn)(); return r && r.ergebnis; }, alle: alle })
    .catch((e) => console.warn('[immometrica-flow] Planung: ' + e.message));
  return true;
}

module.exports = { stand, erkennen, verarbeiten, lauf, ereignisse, starten, eingeschaltet, planen, faellig, planung, takten,
  TAKT_MIN_MS, TAKT_STREUUNG_MS, TAKT_TOLERANZ_MS };
