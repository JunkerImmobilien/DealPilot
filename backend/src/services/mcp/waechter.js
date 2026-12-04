'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/waechter.js — v6150 · ImmoMetrica-Wächter je Suchauftrag
 *
 * Marcel 04.12.2026: „ImmoMetrica … Meldungen bei Preissenkung; ein- und ausschaltbar; Ziel je Suche angeben (z. B. Zielpreis/
 * Zielrendite); trifft es zu → Aufgabe ‚anschreiben‘“.
 *
 *   immometrica_regeln       (lesen)     Suchaufträge mit Wächter-Regel (an/aus, Ziel), Kontingent, Stand des Takts
 *   immometrica_regel_setzen (schreiben) Regel je Suche: aktiv, max_preis, min_rendite, preissenkung_pct (Einmal-Token)
 *   auswerten(userId, sucheId, items, ereignisse)  im vorhandenen Takt (services/immometricaFlow.js lauf, takt('immometricaFlow')):
 *       Ziel erreicht (Preis ≤ max_preis und/oder Bruttorendite ≥ min_rendite) bzw. Preis gesenkt um ≥ preissenkung_pct
 *       → neuer Akquise-Fall „treffer“ (services/mcp/pipeline.js) + Aufgabe „Anbieter anschreiben“ mit Link zum Inserat
 *         (Hub aufgabe_anlegen mit status_bei_erledigt 'angeschrieben', sonst DealPilot). Mail-Entwurf geht nicht: ImmoMetrica liefert
 *         keine Kontaktdaten (Support 04.11.2026).
 *
 * v6150b · Hub 0.43.0: Die Hub-Aufgaben „Preis gesenkt um x % auf y €“ legt der HUB aus unseren Ereignissen an (Webhook
 *   immometrica.preis_gesenkt / unter_zielpreis, Nachholen per GET /immometrica/ereignisse). Gegen Doppelungen legt der Wächter dafür
 *   KEINE eigene Aufgabe an. Stattdessen trägt jedes solche Ereignis die pipeline_id: fallFuerEreignis() findet bzw. legt den Fall an,
 *   BEVOR das Ereignis gespeichert und gesendet wird (immometricaFlow._ereignisSpeichern). Nur für neue Treffer (Ziel erreicht, ohne
 *   Preis-Ereignis) legt DealPilot selbst „Anbieter anschreiben“ an.
 *
 * KEIN eigener Abruf bei ImmoMetrica: der Wächter liest nur, was der Takt ohnehin geholt hat. Kontingent (Tarif 600 neu gesehene
 * Angebote je Monat): der Takt fragt für Konten, die nur den Wächter nutzen, nur Suchen mit aktiver Regel ab und hört bei 95 Prozent
 * des Monatskontingents auf (immometricaFlow.js). Höchstens 25 neue Fälle je Suche und Lauf.
 * ═══════════════════════════════════════════════════════════════════════════ */
const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  token: async (uid) => {
    if (String(process.env.IMMOMETRICA_MODE || '').toLowerCase() === 'stub') return 'stub-token';
    return require('../providerCredentialsService').getSecret(uid, 'immometrica');
  },
  get imo() { return require('../immometricaService'); },
  get mapping() { return require('../immometricaMapping'); },
  get pipeline() { return require('./pipeline'); },
  taktAn: () => require('../immometricaFlow').eingeschaltet()
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}
const MAX_NEU_JE_LAUF = 25;
/** v6150b · Ereignisarten, aus denen der Hub selbst die Aufgabe macht (ref = pipeline_id des Ereignisses) */
const HUB_ARTEN = ['preis_gesenkt', 'unter_zielpreis'];
const KONTINGENT_STOPP = 0.95;

function _z(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function _de(n, st) { return n == null ? '' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: st == null ? 0 : st }); }

/** Regel als Ausgabe */
function regelAus(r) {
  return { suche_id: r.suche_id, name: r.name || undefined, aktiv: !!r.aktiv,
    ziel: { max_preis_eur: _z(r.max_preis), min_bruttorendite_pct: _z(r.min_rendite), preissenkung_ab_pct: _z(r.preissenkung_pct) },
    geaendert: r.geaendert_at ? new Date(r.geaendert_at).toISOString() : undefined,
    letzte_auswertung: r.letzte_auswertung_at ? new Date(r.letzte_auswertung_at).toISOString() : undefined };
}
async function regeln(userId) {
  const r = await deps().query('SELECT * FROM akquise_waechter WHERE user_id = $1 ORDER BY suche_id', [userId]);
  return r.rows;
}
async function aktiveRegel(userId, sucheId) {
  const r = await deps().query('SELECT * FROM akquise_waechter WHERE user_id = $1 AND suche_id = $2 AND aktiv', [userId, String(sucheId)]);
  return r.rowCount ? r.rows[0] : null;
}

/**
 * pruefen(regel, t, ev) — rein. t = Treffer { kaufpreis, kaltmiete, rendite }, ev = Ereignisse dieses Laufs zum Angebot.
 * → [{ art: 'ziel_erreicht'|'preis_gesenkt', text }]
 */
function pruefen(regel, t, ev) {
  const aus = [];
  if (!regel || !regel.aktiv || !t) return aus;
  const max = _z(regel.max_preis), minR = _z(regel.min_rendite), senk = _z(regel.preissenkung_pct);
  if (max != null || minR != null) {
    const preisOk = max == null || (t.kaufpreis > 0 && t.kaufpreis <= max);
    const rendOk = minR == null || (t.rendite != null && t.rendite >= minR);
    if (preisOk && rendOk) {
      const teile = [];
      if (max != null) teile.push('Preis ' + _de(t.kaufpreis) + ' Euro höchstens ' + _de(max) + ' Euro');
      if (minR != null) teile.push('Bruttorendite ' + _de(t.rendite, 2) + ' Prozent mindestens ' + _de(minR, 2) + ' Prozent');
      aus.push({ art: 'ziel_erreicht', text: 'Ziel erreicht: ' + teile.join(', ') });
    }
  }
  (ev || []).filter((e) => e.art === 'preis_gesenkt').forEach((e) => {
    const p = _z(e.senkung_pct);
    if (senk == null || (p != null && p >= senk)) aus.push({ art: 'preis_gesenkt', text: 'Preis gesenkt um ' + _de(p, 2) + ' Prozent auf ' + _de(e.preis_neu) + ' Euro (vorher ' + _de(e.preis_alt) + ' Euro)', preis_alt: _z(e.preis_alt) });
  });
  return aus;
}

function _treffer(it) {
  const raw = (it && (it.raw || it)) || {};
  let dp = it && it.dp; if (!dp) { try { dp = deps().mapping.mapToDp(raw); } catch (e) { dp = {}; } }
  const kp = _z(raw.buying_price), nkm = _z(raw.rent_cold);
  const pl = Array.isArray(raw.platforms) ? raw.platforms : [];
  const link = (pl.find((p) => p && p.url && p.active !== false) || pl.find((p) => p && p.url) || {}).url || null;
  const adresse = [[dp.str, dp.hnr].filter(Boolean).join(' '), [dp.plz, dp.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
  return { id: raw.id != null ? String(raw.id) : null, titel: raw.title ? String(raw.title).slice(0, 160) : null, adresse: adresse,
    schluessel: deps().pipeline.adressSchluessel(dp.str, dp.hnr, dp.plz),
    kaufpreis: kp, kaltmiete: nkm, wohnflaeche: _z(raw.living_space), rendite: kp > 0 && nkm > 0 ? Math.round(nkm * 12 / kp * 10000) / 100 : null, link: link };
}

/**
 * Im Takt nach immometricaFlow.verarbeiten. items: [{ raw, dp }] dieses Laufs, ereignisse: Rückgabe von verarbeiten.
 * → { faelle_neu, preis_meldungen, aufgaben }
 */
async function auswerten(userId, sucheId, items, ereignisse) {
  const bericht = { faelle_neu: 0, preis_meldungen: 0, aufgaben: 0 };
  const regel = await aktiveRegel(userId, sucheId);
  if (!regel) return bericht;
  const P = deps().pipeline;
  const evNach = {};
  (ereignisse || []).forEach((e) => { const k = String(e.offer_id); (evNach[k] = evNach[k] || []).push(e); });
  for (const it of items || []) {
    const t = _treffer(it);
    if (!t.id) continue;
    const treffer = pruefen(regel, t, evNach[t.id]);
    if (!treffer.length) continue;
    /* v6150b · Preis-Ereignis an diesem Angebot: die Aufgabe legt der Hub aus dem Ereignis an (ref = pipeline_id), nicht der Wächter */
    const hubEreignis = (evNach[t.id] || []).some((e) => HUB_ARTEN.indexOf(e.art) >= 0);
    const schon = await deps().query('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = $2', [userId, t.id]);
    if (schon.rowCount) {
      const z = schon.rows[0];
      const senk = treffer.find((x) => x.art === 'preis_gesenkt');
      if (senk && z.status !== 'entschieden') {
        /* Preis am Fall zieht fallFuerEreignis schon nach. Hier nur, falls das dort nicht ging. KEINE Aufgabe (Hub 0.43.0) */
        if (t.kaufpreis > 0 && _z(z.kaufpreis) !== t.kaufpreis) await P.aendern(userId, z.id, { kaufpreis: t.kaufpreis, kaufpreis_vorher: _z(z.kaufpreis), bruttorendite: t.rendite }, P._ereignis('preis_gesenkt', senk.text));
        bericht.preis_meldungen++;
      }
      continue;
    }
    if (bericht.faelle_neu >= MAX_NEU_JE_LAUF) continue;
    const text = treffer.map((x) => x.text).join('. ');
    const x = await P.fallAnlegen(userId, { quelle: 'immometrica', status: 'treffer', titel: t.titel || t.adresse, adresse: t.adresse, adresse_schluessel: t.schluessel,
      kaufpreis: t.kaufpreis, kaltmiete_monat: t.kaltmiete, wohnflaeche: t.wohnflaeche, bruttorendite: t.rendite, immometrica_id: t.id, suche_id: String(sucheId),
      inserat_link: t.link, daten: { ziel: regelAus(regel).ziel, ausloeser: treffer.map((y) => y.art) }, ereignis: { art: treffer[0].art, text: text } });
    if (!x.neu) continue;
    bericht.faelle_neu++;
    if (hubEreignis) { bericht.aufgabe_im_hub_aus_ereignis = (bericht.aufgabe_im_hub_aus_ereignis || 0) + 1; continue; }
    const a = await P.aufgabe(userId, x.zeile, { titel: 'Anbieter anschreiben: ' + (t.titel || t.adresse || 'Angebot ' + t.id),
      link: t.link, notiz: text + '. Exposé über das Inserat anfordern (ImmoMetrica liefert keine Kontaktdaten). Akquise-Fall ' + x.zeile.id + '.',
      status_bei_erledigt: 'angeschrieben' });
    if (a) bericht.aufgaben++;
  }
  await deps().query('UPDATE akquise_waechter SET letzte_auswertung_at = NOW() WHERE user_id = $1 AND suche_id = $2', [userId, String(sucheId)]);
  return bericht;
}

/**
 * v6150b · Vor dem Speichern und Senden eines ImmoMetrica-Ereignisses (immometricaFlow._ereignisSpeichern): der Akquise-Fall zum Angebot.
 * preis_gesenkt / unter_zielpreis: Fall finden, sonst anlegen (Status Treffer, Quelle Suchauftrag), Preis vorher und Verlauf nachziehen.
 * Ist das Angebot schon ein DealPilot-Objekt (objektId) und gibt es keinen Fall, wird keiner angelegt (kein Akquise-Fall mehr).
 * Andere Arten: nur finden. Keine Aufgabe, die legt der Hub aus dem Ereignis an. → pipeline_id oder null
 */
async function fallFuerEreignis(userId, sucheId, it, e, objektId) {
  if (!e || !it) return null;
  const P = deps().pipeline;
  const t = _treffer(it);
  if (!t.id) return null;
  const schon = await deps().query('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = $2', [userId, t.id]);
  const preis = HUB_ARTEN.indexOf(e.art) >= 0;
  const neuP = _z(e.preis_neu);
  const text = e.art === 'preis_gesenkt'
    ? 'Preis gesenkt um ' + _de(_z(e.senkung_pct), 2) + ' Prozent auf ' + _de(neuP) + ' Euro (vorher ' + _de(_z(e.preis_alt)) + ' Euro)'
    : 'Preis ' + _de(neuP) + ' Euro, unter dem Zielpreis ' + _de(_z(e.zielpreis)) + ' Euro';
  if (schon.rowCount) {
    const z = schon.rows[0];
    if (preis && z.status !== 'entschieden') {
      const felder = {};
      if (neuP > 0 && _z(z.kaufpreis) !== neuP) {
        felder.kaufpreis = neuP;
        felder.kaufpreis_vorher = _z(z.kaufpreis) != null ? _z(z.kaufpreis) : _z(e.preis_alt);
        if (t.kaltmiete > 0) felder.bruttorendite = Math.round(t.kaltmiete * 12 / neuP * 10000) / 100;
      }
      await P.aendern(userId, z.id, felder, P._ereignis(e.art, text));
    }
    return z.id;
  }
  if (!preis || objektId) return null;
  const x = await P.fallAnlegen(userId, { quelle: 'immometrica', status: 'treffer', titel: t.titel || t.adresse, adresse: t.adresse, adresse_schluessel: t.schluessel,
    kaufpreis: neuP || t.kaufpreis, kaltmiete_monat: t.kaltmiete, wohnflaeche: t.wohnflaeche, bruttorendite: t.rendite, immometrica_id: t.id,
    suche_id: String(sucheId), inserat_link: t.link, daten: { ausloeser: [e.art], aufgabe: { ort: 'hub_aus_ereignis', titel: text } }, ereignis: { art: e.art, text: text } });
  if (!x || !x.zeile) return null;
  if (x.neu && e.art === 'preis_gesenkt' && _z(e.preis_alt) > 0) await P.aendern(userId, x.zeile.id, { kaufpreis_vorher: _z(e.preis_alt) }, null);
  return x.zeile.id;
}

/** Für den Takt: Konten mit mindestens einer aktiven Regel und hinterlegtem Zugang (zusätzlich zu den Flow-Konten). */
async function kontenMitRegel() {
  const r = await deps().query("SELECT DISTINCT w.user_id FROM akquise_waechter w JOIN user_provider_credentials c ON c.user_id = w.user_id AND c.provider = 'immometrica' WHERE w.aktiv");
  return r.rows.map((z) => z.user_id);
}
/** Für den Takt: Suchen mit aktiver Regel (Konten ohne Flow-Linie fragen nur diese ab). */
async function aktiveSuchen(userId) {
  const r = await deps().query('SELECT suche_id FROM akquise_waechter WHERE user_id = $1 AND aktiv', [userId]);
  return new Set(r.rows.map((z) => String(z.suche_id)));
}
/** Kontingent erreicht? k = { limit, genutzt } aus dem Kopf der ImmoMetrica-Antwort */
function kontingentErschoepft(k) {
  const l = _z(k && k.limit), g = _z(k && (k.genutzt != null ? k.genutzt : k.used));
  return l > 0 && g != null && g >= l * KONTINGENT_STOPP;
}

/* ── Werkzeuge ─────────────────────────────────────────────────────────── */
const OHNE_ZUGANG = { ok: false, nicht_ausgefuehrt: true, kein_zugang: true,
  hinweis: 'Für dieses Konto ist kein ImmoMetrica-Zugang hinterlegt. Einrichten: integration_einrichten mit art immometrica.',
  naechster_aufruf_vorschlag: { name: 'integration_einrichten', arguments: { art: 'immometrica' } } };

async function immometrica_regeln(ctx) {
  const d = deps();
  const token = await d.token(ctx.userId);
  if (!token) return OHNE_ZUGANG;
  let suchen = [];
  try { suchen = await d.imo.getSearches(token); } catch (e) { suchen = null; }
  const rs = await regeln(ctx.userId);
  const nach = {}; rs.forEach((r) => { nach[String(r.suche_id)] = r; });
  const liste = (suchen || []).map((s) => {
    const r = nach[String(s.id)];
    return Object.assign({ suche_id: String(s.id), name: s.name, treffer: s.count }, r ? regelAus(r) : { aktiv: false, ziel: null });
  });
  rs.filter((r) => !(suchen || []).some((s) => String(s.id) === String(r.suche_id))).forEach((r) => liste.push(Object.assign({ nicht_mehr_bei_immometrica: true }, regelAus(r))));
  let kont = null;
  try { const k = await d.query('SELECT kontingent FROM immometrica_abruf WHERE user_id = $1 AND kontingent IS NOT NULL ORDER BY letzter_lauf_at DESC NULLS LAST LIMIT 1', [ctx.userId]); kont = k.rowCount ? k.rows[0].kontingent : null; if (typeof kont === 'string') kont = JSON.parse(kont); } catch (e) { kont = null; }
  const takt = !!d.taktAn();
  return { ok: true, anzahl: liste.length, suchauftraege: liste, aktive_regeln: liste.filter((x) => x.aktiv).length,
    kontingent: kont ? { limit: kont.limit, genutzt: kont.genutzt != null ? kont.genutzt : kont.used } : undefined,
    abgleich_laeuft: takt,
    hinweis: 'Wächter je Suchauftrag: trifft ein Angebot das Ziel (höchster Preis, Mindestrendite) oder sinkt der Preis um mindestens den Satz, entsteht ein '
      + 'Akquise-Fall mit der Aufgabe „Anbieter anschreiben“ (akquise_pipeline). Ändern: immometrica_regel_setzen. Der Wächter ruft selbst nichts ab, er wertet den '
      + 'regelmäßigen Abgleich aus' + (takt ? '.' : '. Der Abgleich ist auf diesem Server gerade ausgeschaltet, deshalb entstehen noch keine Fälle (Marcel schaltet ihn frei).')
      + ' ImmoMetrica zählt jedes neu gesehene Angebot auf das Monatskontingent, bei 95 Prozent hält der Abgleich an.' };
}

async function immometrica_regel_setzen(ctx, a) {
  a = a || {};
  const d = deps();
  const token = await d.token(ctx.userId);
  if (!token) return OHNE_ZUGANG;
  const sid = String(a.suche_id || '');
  let suchen = null;
  try { suchen = await d.imo.getSearches(token); } catch (e) { suchen = null; }
  const s = suchen ? suchen.find((x) => String(x.id) === sid) : null;
  if (suchen && !s) return { ok: false, bestaetigbar: false, hinweis: 'Diesen Suchauftrag gibt es im ImmoMetrica-Konto nicht. Liste: immometrica_regeln.' };
  const altR = (await d.query('SELECT * FROM akquise_waechter WHERE user_id = $1 AND suche_id = $2', [ctx.userId, sid])).rows[0] || null;
  const neu = { aktiv: a.aktiv != null ? !!a.aktiv : (altR ? !!altR.aktiv : true),
    max_preis: a.max_preis !== undefined ? _z(a.max_preis) : (altR ? _z(altR.max_preis) : null),
    min_rendite: a.min_rendite !== undefined ? _z(a.min_rendite) : (altR ? _z(altR.min_rendite) : null),
    preissenkung_pct: a.preissenkung_pct !== undefined ? _z(a.preissenkung_pct) : (altR ? _z(altR.preissenkung_pct) : null) };
  if (neu.aktiv && neu.max_preis == null && neu.min_rendite == null && neu.preissenkung_pct == null) {
    return { ok: false, bestaetigbar: false, hinweis: 'Für einen aktiven Wächter mindestens ein Ziel angeben: max_preis, min_rendite oder preissenkung_pct.' };
  }
  const alt = altR ? regelAus(altR) : { aktiv: false, ziel: null };
  const ziel = { max_preis_eur: neu.max_preis, min_bruttorendite_pct: neu.min_rendite, preissenkung_ab_pct: neu.preissenkung_pct };
  const name = (s && s.name) || (altR && altR.name) || sid;
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, suche: { suche_id: sid, name: name }, alt: alt, neu: { aktiv: neu.aktiv, ziel: ziel },
      bestaetigungsfrage: 'Soll der Wächter für den Suchauftrag „' + name + '“ ' + (neu.aktiv ? 'eingeschaltet werden (' + [neu.max_preis != null ? 'höchstens ' + _de(neu.max_preis) + ' Euro' : '',
        neu.min_rendite != null ? 'mindestens ' + _de(neu.min_rendite, 2) + ' Prozent Bruttorendite' : '', neu.preissenkung_pct != null ? 'Meldung ab ' + _de(neu.preissenkung_pct, 2) + ' Prozent Preissenkung' : '']
        .filter(Boolean).join(', ') + ')' : 'ausgeschaltet werden') + '?' };
  }
  await d.query('INSERT INTO akquise_waechter (user_id, suche_id, name, aktiv, max_preis, min_rendite, preissenkung_pct, geaendert_at) VALUES ($1,$2,$3,$4,$5,$6,$7,NOW()) '
    + 'ON CONFLICT (user_id, suche_id) DO UPDATE SET name = EXCLUDED.name, aktiv = EXCLUDED.aktiv, max_preis = EXCLUDED.max_preis, min_rendite = EXCLUDED.min_rendite, '
    + 'preissenkung_pct = EXCLUDED.preissenkung_pct, geaendert_at = NOW()',
  [ctx.userId, sid, String(name).slice(0, 160), neu.aktiv, neu.max_preis, neu.min_rendite, neu.preissenkung_pct]);
  const takt = !!d.taktAn();
  return { ok: true, suche_id: sid, name: name, aktiv: neu.aktiv, ziel: ziel, abgleich_laeuft: takt,
    hinweis: (neu.aktiv ? 'Wächter eingeschaltet. ' : 'Wächter ausgeschaltet. ') + (neu.aktiv && !takt ? 'Der regelmäßige Abgleich ist auf diesem Server noch aus, Fälle entstehen erst, wenn er läuft.' : '') };
}

const SUCHE = { type: 'string', maxLength: 60, description: 'suche_id aus immometrica_regeln bzw. immometrica_treffer' };
const WERKZEUGE = [
  { name: 'immometrica_regeln', stufe: 'lesen', fn: immometrica_regeln, titel: 'ImmoMetrica-Wächter: Regeln',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    beschreibung: 'Liest je ImmoMetrica-Suchauftrag den Wächter: an oder aus, Ziel (höchster Kaufpreis, Mindest-Bruttorendite, Meldung ab einer Preissenkung in '
      + 'Prozent), letzte Auswertung, dazu das Monatskontingent und ob der regelmäßige Abgleich läuft. Die Suchliste kostet kein Kontingent. Wann nehmen: „welche '
      + 'Suchen überwachst du?“, „wann meldest du dich bei Preissenkungen?“. Wann nicht: Angebote einer Suche (immometrica_treffer), Akquise-Fälle (akquise_pipeline).',
    parameter: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'immometrica_regel_setzen', stufe: 'schreiben', fn: immometrica_regel_setzen, titel: 'ImmoMetrica-Wächter: Regel setzen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    beschreibung: 'Schaltet den Wächter eines ImmoMetrica-Suchauftrags an oder aus und setzt sein Ziel: max_preis (Euro), min_rendite (Bruttorendite in Prozent), '
      + 'preissenkung_pct (Meldung ab dieser Senkung). Trifft ein Angebot das Ziel, entsteht im Abgleich ein Akquise-Fall mit der Aufgabe „Anbieter anschreiben“. '
      + 'Erster Aufruf nur Rückfrage mit alt und neu. Nicht genannte Ziele bleiben, null löscht ein Ziel. Wann nehmen: „melde dich, wenn eine Wohnung unter '
      + '200.000 Euro mit 5 Prozent kommt“, „Wächter für Suche X aus“. Wann nicht: Suchauftrag selbst ändern (in ImmoMetrica).',
    parameter: { type: 'object', additionalProperties: false, required: ['suche_id'], properties: { suche_id: SUCHE,
      aktiv: { type: 'boolean', description: 'true an, false aus (ohne Angabe: an bzw. wie bisher)' },
      max_preis: { type: ['number', 'null'], minimum: 1000, maximum: 1000000000, description: 'höchster Kaufpreis in Euro, null löscht' },
      min_rendite: { type: ['number', 'null'], minimum: 0.1, maximum: 30, description: 'Mindest-Bruttorendite in Prozent, null löscht' },
      preissenkung_pct: { type: ['number', 'null'], minimum: 0.1, maximum: 90, description: 'Meldung ab dieser Preissenkung in Prozent, null löscht' } } } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  require('./bestaetigung').VORSCHAU.immometrica_regel_setzen = 'fn';
}

module.exports = { WERKZEUGE, registrieren, immometrica_regeln, immometrica_regel_setzen, auswerten, pruefen, fallFuerEreignis, HUB_ARTEN, kontenMitRegel, aktiveSuchen, kontingentErschoepft,
  regelAus, MAX_NEU_JE_LAUF, KONTINGENT_STOPP, _treffer, _setzeDeps };
