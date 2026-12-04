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
  werkzeuge: () => require('../mcpWerkzeuge')
};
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
async function _inDealpilot(userId, ids) {
  if (!ids.length) return {};
  const r = await deps().query("SELECT id, seq_no, data->>'_immometrica_id' AS imo FROM objects WHERE user_id = $1 AND data->>'_immometrica_id' = ANY($2::text[])", [userId, ids]);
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
    try { suchen = await d.imo.getSearches(token); } catch (e) { return _fehler(e); }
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
  const seite = Number.isInteger(a.seite) && a.seite > 1 ? a.seite : null;
  let r;
  try { r = await d.imo.getResults(token, String(a.suche_id), seite, a.neuer_als_id ? { offer_id_gt: String(a.neuer_als_id) } : null); }
  catch (e) { return _fehler(e); }
  const items = (r.items || []).filter((it) => it && (it.raw || it));
  const ids = items.map((it) => String((it.raw || it).id)).filter(Boolean);
  const dp = await _inDealpilot(ctx.userId, ids);
  let liste = items.map((it) => treffer(it, dp[String((it.raw || it).id)]));
  const max = Number.isInteger(a.max) && a.max > 0 ? Math.min(a.max, 50) : 20;
  if (a.sortieren === 'rendite') liste = liste.slice().sort((x, y) => (y.bruttorendite_pct || 0) - (x.bruttorendite_pct || 0));
  return { ok: true, suche_id: String(a.suche_id), anzahl: liste.length, insgesamt: r.count != null ? r.count : undefined, weitere_seite: r.next ? (seite || 1) + 1 : undefined,
    treffer: liste.slice(0, max), treffer_weitere: liste.length > max ? liste.length - max : undefined,
    kontingent: r.kontingent ? { limit: r.kontingent.limit, genutzt: r.kontingent.genutzt } : undefined,
    hinweis: 'Angebote der Suche. link_angebot öffnet das Inserat, eine Anfrage an den Anbieter stellt der Nutzer dort (ImmoMetrica liefert '
      + 'keine Kontaktdaten und keinen eigenen Anfrage-Link). Übernehmen nach DealPilot: immometrica_uebernehmen mit suche_id und angebot_id '
      + '(Vorschau mit kostenlosem Quick-Check, angelegt erst nach dem Ja). ImmoMetrica zählt neu gesehene Angebote auf das Monatskontingent des Kontos. '
      + 'Keine Portalnamen nennen.' };
}

/* ── immometrica_uebernehmen ─────────────────────────────────────────── */
async function _finden(token, sucheId, angebotId) {
  const imo = deps().imo;
  const id = String(angebotId);
  if (/^\d+$/.test(id)) {
    const r = await imo.getResults(token, sucheId, null, { offer_id_gt: String(BigInt(id) - 1n) });
    const t = (r.items || []).find((it) => String((it.raw || it).id) === id);
    if (t) return t;
  }
  for (let s = 1; s <= 3; s++) {
    const r = await imo.getResults(token, sucheId, s > 1 ? s : null);
    const t = (r.items || []).find((it) => String((it.raw || it).id) === id);
    if (t) return t;
    if (!r.next) break;
  }
  return null;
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
  let it;
  try { it = await _finden(token, String(a.suche_id), String(a.angebot_id)); } catch (e) { return _fehler(e); }
  if (!it) return { ok: false, nicht_ausgefuehrt: true, hinweis: 'Dieses Angebot steht in der Suche nicht (mehr). Erst immometrica_treffer mit suche_id aufrufen.' };
  const raw = it.raw || it, dp = it.dp || d.mapping.mapToDp(raw);
  const felder = _felder(dp);
  const meta = {}; META.forEach((k) => { if (dp[k] != null && dp[k] !== '') meta[k] = dp[k]; });
  const schon = (await _inDealpilot(ctx.userId, [String(raw.id)]))[String(raw.id)];
  const dub = schon ? [] : await require('./akquise').dubletten(ctx.userId, felder);
  const t = treffer(it, schon);
  /* kostenloser Quick-Check der Vorschau: dasselbe Werkzeug wie schnellcheck */
  let qc = null;
  const qa = require('./akquise').quickcheckArgs(felder);
  if (qa.kaufpreis > 0 && qa.nettokaltmiete_monat > 0) {
    try { const r = await d.werkzeuge().finde('schnellcheck').fn(ctx, qa); qc = r && r.ok !== false ? { score: r.quickcheck ? r.quickcheck.score : null, stufe: r.quickcheck ? r.quickcheck.stufe : null,
      bruttomietrendite_pct: r.bruttomietrendite_pct, cashflow_vor_steuer_monat: r.cashflow_vor_steuer_monat, fehlt_fuer_score: r.quickcheck && r.quickcheck.fehlt && r.quickcheck.fehlt.length ? r.quickcheck.fehlt : undefined } : null; } catch (e) { qc = null; }
  }
  if (schon) return { ok: false, nicht_ausgefuehrt: true, bestaetigbar: false, schon_in_dealpilot: schon, angebot: t,
    hinweis: 'Dieses Angebot ist schon als Objekt ' + (schon.objektnummer || schon.id) + ' in DealPilot. Nichts angelegt.' };
  if (dub.length && a.gleiche_anschrift_ok !== true) return { ok: false, nicht_ausgefuehrt: true, bestaetigbar: false, dublette: dub, angebot: t,
    hinweis: 'Unter dieser Anschrift gibt es schon ' + dub.map((x) => 'Objekt ' + (x.objektnummer || x.id) + ' (' + x.status + ')').join(' und ')
      + '. Nichts angelegt. Nur wenn der Nutzer ausdrücklich ein zweites Objekt will: gleiche_anschrift_ok true.' };
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, angebot: t, wuerde_anlegen: felder, status_neu: 'In Prüfung',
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
      + 'unter Zielpreis), mit suche_id die Angebote einer Seite mit Kaufpreis, Fläche, Miete, Bruttorendite, Link zum Inserat (link_angebot, dort '
      + 'stellt der Nutzer die Anfrage) und ob das Angebot schon in DealPilot ist. Wann nehmen: „was gibt es Neues bei ImmoMetrica?“, „zeig mir die '
      + 'Treffer meiner Suche“, interessante Angebote öffnen. Wann nicht: Marktmiete oder Marktwert (marktmiete, marktpreis_ohne_objekt) und eigene '
      + 'Objekte (objekte_liste). Ohne hinterlegten Zugang: integration_einrichten mit art immometrica.',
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
      required: ['suche_id', 'angebot_id'], additionalProperties: false } }
];

/** EINE Zeile in mcpWerkzeuge.js */
function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  require('./bestaetigung').VORSCHAU.immometrica_uebernehmen = 'fn';
}

module.exports = { WERKZEUGE, registrieren, immometrica_treffer, immometrica_uebernehmen, treffer, link, OHNE_ZUGANG, _setzeDeps };
