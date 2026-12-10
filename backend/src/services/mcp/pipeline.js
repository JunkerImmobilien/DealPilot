'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/pipeline.js — v6150 · Akquise-Pipeline über den Connector (Claude, Hub, Alexa)
 *
 * Marcel 04.12.2026: „Dass wir das alles fremd steuern können“. Ein Akquise-Fall läuft
 *     treffer → angeschrieben → expose_erhalten → geprueft → entschieden (anlegen | verwerfen)
 * Quelle: ImmoMetrica-Angebot (Wächter, services/mcp/waechter.js), Exposé aus dem Postfach (akquise_expose) oder manuell.
 * Tabelle akquise_pipeline (Migration 144). Gespeichert: Eckdaten, Verknüpfungen, Ereignisse. Keine Kontaktdaten, keine Dateien.
 *
 *   akquise_pipeline        (lesen)     Spalten-Board je Status, Ansicht ui://dealpilot/pipeline-v6150.html, Fall im Detail
 *   akquise_status_setzen   (schreiben) Statusübergang mit Einmal-Token (services/mcp/bestaetigung.js, VORSCHAU 'fn')
 *   akquise_verwerfen       (schreiben) Fall verwerfen (entschieden, verwerfen), mit Grund
 *   akquise_fall_anlegen    (schreiben) Fall von Hand (Quelle manuell), z. B. ein Inserat, das der Nutzer selbst gefunden hat
 *
 * Aufgaben: Ist das Konto mit dem Makler-Hub verknüpft (services/mcpHub.js) und bietet er aufgabe_anlegen an, legt DealPilot
 * die Aufgabe dort an (ref = pipeline_id, Hub 0.40.0). Sonst ist der offene Fall selbst die Aufgabe in DealPilot
 * (naechster_schritt, in akquise_pipeline und aufgaben-Hinweis). DealPilot versendet nie eine Mail.
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');
const fs = require('fs');

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  hub: () => require('../mcpHub'),
  postfachFrei: (uid) => require('../akquisePostfach').frei(uid),   /* v7150 */
  jetzt: () => Date.now(),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

const STATUS = ['treffer', 'angeschrieben', 'expose_erhalten', 'geprueft', 'entschieden'];
/* v7120 · Marcel 08.12.2026: angezeigt „Angefragt“, intern bleibt der Status angeschrieben (Hub, Prüfer, Datenbank) */
const STATUS_WORT = { treffer: 'Treffer', angeschrieben: 'Angefragt', expose_erhalten: 'Exposé erhalten', geprueft: 'Geprüft', entschieden: 'Entschieden' };
const NAECHSTER = {
  treffer: 'Beim Anbieter anfragen und ein Exposé anfordern',
  angeschrieben: 'Auf das Exposé warten. Kommt es im Postfach an, ordnet DealPilot es diesem Fall zu',
  expose_erhalten: 'Fehlende Angaben ergänzen, dann rechnet der Quick-Check',
  geprueft: 'Wie weiter? Als Objekt anlegen oder verwerfen',
  entschieden: null
};
const QUELLE_WORT = { immometrica: 'Suchauftrag', expose: 'Exposé', manuell: 'von Hand' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function _z(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function _t(v, n) { return v == null ? null : String(v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 200) || null; }
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w || null; }
function euro(n) { return n == null ? null : Math.round(n).toLocaleString('de-DE') + ' Euro'; }
/** Anschrift als Vergleichsschlüssel (Straße, Hausnummer, PLZ), wie akquise.js _schl */
function schl(v) {
  return String(v == null ? '' : v).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/stra(ss|s)e\b/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9]/g, '');
}
function adressSchluessel(str, hnr, plz) {
  const s = schl([str, hnr].filter(Boolean).join(' ')), p = String(plz || '').replace(/\D/g, '');
  return s && /\d/.test(s) && p.length === 5 ? s + '|' + p : null;
}

/* ── Zeile → Karte ─────────────────────────────────────────────────────── */
function karte(r, ctx, voll) {
  const d = _json(r.daten) || {};
  const ev = Array.isArray(_json(r.ereignisse)) ? _json(r.ereignisse) : [];
  const kp = _z(r.kaufpreis), kv = _z(r.kaufpreis_vorher);
  const k = { pipeline_id: r.id, status: r.status, status_wort: STATUS_WORT[r.status] || r.status,
    entscheidung: r.entscheidung || undefined, quelle: r.quelle, quelle_wort: QUELLE_WORT[r.quelle] || r.quelle,
    titel: r.titel || r.adresse || 'Akquise-Fall', adresse: r.adresse || undefined,
    kaufpreis_eur: kp, kaufpreis_vorher_eur: kv != null && kv !== kp ? kv : undefined,
    preis_aenderung_pct: kv > 0 && kp > 0 && kv !== kp ? Math.round((kp / kv - 1) * 10000) / 100 : undefined,
    kaltmiete_monat_eur: _z(r.kaltmiete_monat), wohnflaeche_m2: _z(r.wohnflaeche), bruttorendite_pct: _z(r.bruttorendite),
    score: _z(r.score), stufe: r.stufe || undefined, urteil: r.urteil || undefined,
    link_inserat: r.inserat_link || undefined, immometrica_id: r.immometrica_id || undefined, suche_id: r.suche_id || undefined,
    expose_vorgang: r.expose_vorgang || undefined, objekt_id: r.objekt_id || undefined,
    aufgabe: r.hub_aufgabe_id ? { ort: 'hub', id: r.hub_aufgabe_id } : (d.aufgabe ? { ort: 'dealpilot', titel: d.aufgabe.titel } : undefined),
    entwurf_id: r.hub_entwurf_id || undefined,
    kennung: kennung(r.id) || undefined,   /* v7140 · steht in der Anfrage, ordnet die Antwort zu */
    ziel: d.ziel || undefined,
    naechster_schritt: (r.status === 'treffer' && d.anfrage && d.anfrage.freigegeben_am && !d.anfrage.gesendet_am)
      ? 'Anfrage freigegeben, noch nicht gesendet. Nach dem Senden steht der Fall auf Angefragt' : (NAECHSTER[r.status] || undefined),
    anfrage_offen: (r.status === 'treffer' && d.anfrage && d.anfrage.freigegeben_am && !d.anfrage.gesendet_am) ? true : undefined,   /* v7170 */
    aktualisiert: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
    ereignisse: (voll ? ev : ev.slice(-3)).map((e) => ({ am: e.am, art: e.art, text: e.text })) };
  if (ctx && r.objekt_id) k.link_objekt = deps().appLink(ctx, { zu: '1', obj: r.objekt_id, reiter: 'objekt' });
  if (voll) {
    k.gesamturteil = d.gesamturteil || undefined;
    k.offerte = d.offerte || undefined;
    k.verhandlungsspanne = d.verhandlungsspanne || undefined;
    k.marktspanne = d.marktspanne || undefined;
    k.fehlende_angaben = d.fehlende_angaben || undefined;
    k.verworfen_grund = d.verworfen_grund || undefined;
  }
  Object.keys(k).forEach((x) => { if (k[x] === undefined || k[x] === null) delete k[x]; });
  k.knoepfe = knoepfe(r);
  return k;
}
/** Was die Ansicht und Claude als nächsten Aufruf anbieten (nie ausgeführt, nur vorgeschlagen) */
function knoepfe(r) {
  const id = r.id, b = [];
  const s = (status, wort) => b.push({ wort: wort, name: 'akquise_status_setzen', arguments: { pipeline_id: id, status: status } });
  if (r.status === 'treffer') { if (r.inserat_link) b.push({ wort: 'Inserat öffnen', link: r.inserat_link }); s('angeschrieben', 'Angefragt'); }
  if (r.status === 'angeschrieben') s('expose_erhalten', 'Exposé ist da');
  /* v7120 · Unterlagen über den Hochlade-Link (Schwärzen auf dem Server wie bei allen Dokumenten), dann akquise_expose mit dem Vorgang */
  if (r.status === 'angeschrieben' || r.status === 'expose_erhalten') b.push({ wort: 'Unterlagen hochladen', nachricht: 'Ich habe Unterlagen zum Akquise-Fall ' + id + '. Gib mir den Link zum Hochladen (unterlagen_hochladen mit neu true) und lies sie danach mit akquise_expose (einlesen_vorgang, pipeline_id ' + id + ') aus.' });
  if (_json(r.daten) && _json(r.daten).gegenpruefung) b.push({ wort: 'Gegenprüfung', name: 'akquise_gegenpruefung', arguments: { pipeline_id: id } });
  if (r.status === 'expose_erhalten' && r.expose_vorgang) b.push({ wort: 'Quick-Check', name: 'quickcheck_auswertung', arguments: { akquise_vorgang: r.expose_vorgang } });
  if (r.status === 'geprueft' && r.expose_vorgang && !r.objekt_id) b.push({ wort: 'Als Objekt anlegen', name: 'akquise_anlegen', arguments: { vorgang: r.expose_vorgang } });
  if (r.status === 'geprueft' && !r.expose_vorgang && r.immometrica_id && r.suche_id && !r.objekt_id) b.push({ wort: 'Als Objekt anlegen', name: 'immometrica_uebernehmen', arguments: { suche_id: r.suche_id, angebot_id: r.immometrica_id } });
  if (r.status !== 'entschieden') b.push({ wort: 'Verwerfen', name: 'akquise_verwerfen', arguments: { pipeline_id: id } });
  if (r.status === 'entschieden') s('geprueft', 'Wieder öffnen');
  return b;
}

/* ── Datenbank ─────────────────────────────────────────────────────────── */
async function holen(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await deps().query('SELECT * FROM akquise_pipeline WHERE id = $1 AND user_id = $2', [String(id), userId]);
  return r.rowCount ? r.rows[0] : null;
}
function _ereignis(art, text, extra) {
  return Object.assign({ am: new Date(deps().jetzt()).toISOString(), art: art, text: _t(text, 300) }, extra || {});
}
/** Ereignis anhängen (höchstens 60 je Fall), optional Felder setzen. → neue Zeile */
async function aendern(userId, id, felder, ev) {
  const erlaubt = ['status', 'entscheidung', 'titel', 'adresse', 'adresse_schluessel', 'kaufpreis', 'kaufpreis_vorher', 'kaltmiete_monat', 'wohnflaeche',
    'bruttorendite', 'score', 'stufe', 'urteil', 'inserat_link', 'expose_vorgang', 'vorgang_ref', 'objekt_id', 'hub_aufgabe_id', 'hub_entwurf_id'];
  const sets = [], werte = [id, userId];
  Object.keys(felder || {}).forEach((k) => {
    if (k === 'daten') { werte.push(JSON.stringify(felder.daten)); sets.push('daten = daten || $' + werte.length + '::jsonb'); return; }
    if (erlaubt.indexOf(k) < 0) return;
    werte.push(felder[k]); sets.push(k + ' = $' + werte.length);
  });
  if (ev) {
    werte.push(JSON.stringify([ev]));
    sets.push("ereignisse = (CASE WHEN jsonb_array_length(ereignisse) >= 60 THEN ereignisse - 0 ELSE ereignisse END) || $" + werte.length + '::jsonb');
  }
  sets.push('updated_at = NOW()');
  const r = await deps().query('UPDATE akquise_pipeline SET ' + sets.join(', ') + ' WHERE id = $1 AND user_id = $2 RETURNING *', werte);
  return r.rowCount ? r.rows[0] : null;
}
/**
 * Fall anlegen. f = { quelle, status?, titel, adresse, adresse_schluessel?, kaufpreis, kaltmiete_monat, wohnflaeche, bruttorendite,
 *   immometrica_id?, suche_id?, inserat_link?, expose_vorgang?, vorgang_ref?, daten?, ereignis: {art, text} }
 * Gleiches ImmoMetrica-Angebot: kein zweiter Fall (→ { neu: false, zeile }).
 */
async function fallAnlegen(userId, f) {
  const q = deps().query;
  if (f.immometrica_id) {
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = $2', [userId, String(f.immometrica_id)]);
    if (x.rowCount) return { neu: false, zeile: x.rows[0] };
  }
  const kp = _z(f.kaufpreis), nkm = _z(f.kaltmiete_monat);
  const br = _z(f.bruttorendite) != null ? _z(f.bruttorendite) : (kp > 0 && nkm > 0 ? Math.round(nkm * 12 / kp * 10000) / 100 : null);
  const ev = _ereignis((f.ereignis && f.ereignis.art) || 'angelegt', (f.ereignis && f.ereignis.text) || 'Fall angelegt');
  /* v7150 · Sammelanfrage: die id steht schon in der bestätigten Rückfrage (Kennung im Anfragetext), nur eine UUID wird angenommen */
  const mitId = typeof f.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(f.id);
  const r = await q('INSERT INTO akquise_pipeline (' + (mitId ? 'id, ' : '') + 'user_id, status, quelle, titel, adresse, adresse_schluessel, kaufpreis, kaltmiete_monat, wohnflaeche, bruttorendite, '
    + 'immometrica_id, suche_id, inserat_link, expose_vorgang, vorgang_ref, ereignisse, daten) VALUES (' + (mitId ? '$18, ' : '') + '$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17::jsonb) '
    + 'ON CONFLICT DO NOTHING RETURNING *',
  [userId, f.status || 'treffer', f.quelle || 'manuell', _t(f.titel, 160), _t(f.adresse, 200), f.adresse_schluessel || null, kp, nkm, _z(f.wohnflaeche), br,
    f.immometrica_id ? String(f.immometrica_id) : null, f.suche_id ? String(f.suche_id) : null, f.inserat_link ? String(f.inserat_link).slice(0, 1000) : null,
    f.expose_vorgang || null, _t(f.vorgang_ref, 120), JSON.stringify([ev]), JSON.stringify(f.daten || {})].concat(mitId ? [f.id.toLowerCase()] : []));
  if (!r.rowCount && f.immometrica_id) {   /* gleichzeitig angelegt: den vorhandenen nehmen */
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = $2', [userId, String(f.immometrica_id)]);
    return { neu: false, zeile: x.rows[0] };
  }
  return { neu: true, zeile: r.rows[0] };
}

/* ── Aufgaben im Hub bzw. in DealPilot ─────────────────────────────────── */
/** Ist das Konto mit dem Hub verknüpft und bietet er das Werkzeug an? */
async function hubKann(userId, werkzeug) {
  const H = deps().hub();
  if (!H.bereit()) return false;
  try { const s = await H.stand(userId); return s.stand === 'ok' && s.tools.some((t) => t.name === werkzeug); } catch (e) { return false; }
}
function _hubErgebnis(r) {
  if (!r || r.fehler || r.isError) return null;
  if (r.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent;
  try { const t = (r.content || []).find((c) => c && c.type === 'text'); return t ? JSON.parse(t.text) : null; } catch (e) { return null; }
}
/**
 * v6150b · Hub 0.43.0: Was der Hub beim Abhaken an akquise_status_setzen schickt. Der Hub rät nie, er sendet genau diesen Wert.
 * Nur gültige Status (entschieden nur mit entscheidung verwerfen, anlegen braucht ein Objekt und kommt deshalb nie vom Abhaken).
 * Kein Wert = Feld weglassen (der Hub setzt beim Abhaken dann keinen Status).
 */
const BEI_ERLEDIGT = {
  anschreiben: { status_bei_erledigt: 'angeschrieben' },   /* „Anbieter anschreiben: …“ */
  angaben: null,                                           /* „Exposé prüfen: Angaben ergänzen für …“: der Fall rückt erst mit den Angaben vor (akquise_expose bzw. quickcheck_auswertung) */
  wie_weiter: null                                         /* „Wie weiter mit …?“: anlegen oder verwerfen trifft Marcel bewusst (akquise_anlegen bzw. akquise_verwerfen), das Abhaken allein ist keine Entscheidung */
};
function _beiErledigt(a) {
  const aus = {};
  if (a && STATUS.indexOf(a.status_bei_erledigt) >= 0 && a.status_bei_erledigt !== 'treffer') aus.status_bei_erledigt = a.status_bei_erledigt;
  if (a && a.entscheidung_bei_erledigt === 'verwerfen' && aus.status_bei_erledigt === 'entschieden') aus.entscheidung_bei_erledigt = 'verwerfen';
  if (aus.status_bei_erledigt === 'entschieden' && !aus.entscheidung_bei_erledigt) delete aus.status_bei_erledigt;
  return aus;
}
/**
 * Aufgabe zum Fall: im Hub (aufgabe_anlegen { titel, faellig?, notiz?, link?, ref, status_bei_erledigt?, entscheidung_bei_erledigt? }) oder
 * als offener Fall in DealPilot. → { ort: 'hub'|'dealpilot', id?, titel, status_bei_erledigt?, fehler? }
 */
async function aufgabe(userId, zeile, a) {
  const titel = _t(a.titel, 140), notiz = _t(a.notiz, 1800);
  const be = _beiErledigt(a);
  if (await hubKann(userId, 'aufgabe_anlegen')) {
    const args = Object.assign({ titel: titel, ref: zeile.id }, be);
    if (notiz) args.notiz = notiz;
    if (a.link) args.link = String(a.link).slice(0, 1000);
    if (a.faellig) args.faellig = a.faellig;
    let r = null;
    try { r = await deps().hub().aufrufen(userId, 'aufgabe_anlegen', args); } catch (e) { r = { fehler: String(e && e.message || e) }; }
    const sc = _hubErgebnis(r);
    const id = sc && sc.aufgabe && sc.aufgabe.id != null ? String(sc.aufgabe.id).slice(0, 80) : null;
    if (id) {
      await aendern(userId, zeile.id, { hub_aufgabe_id: id }, _ereignis('aufgabe', 'Aufgabe im Hub angelegt: ' + titel));
      return Object.assign({ ort: 'hub', id: id, titel: titel }, be);
    }
    /* Hub-Fehler: nicht still, die Aufgabe bleibt in DealPilot */
    await aendern(userId, zeile.id, { daten: { aufgabe: { titel: titel, am: new Date(deps().jetzt()).toISOString() } } },
      _ereignis('aufgabe', 'Aufgabe im Hub ließ sich nicht anlegen (' + _t((r && r.fehler) || 'Antwort ohne Aufgabe', 120) + '), sie steht in DealPilot: ' + titel));
    return { ort: 'dealpilot', titel: titel, fehler: _t((r && r.fehler) || 'Hub ohne Aufgabe in der Antwort', 160) };
  }
  await aendern(userId, zeile.id, { daten: { aufgabe: { titel: titel, am: new Date(deps().jetzt()).toISOString() } } }, _ereignis('aufgabe', 'Aufgabe in DealPilot: ' + titel));
  return { ort: 'dealpilot', titel: titel };
}
/**
 * Mail-Entwurf im Hub (mail_entwerfen { an, betreff, text, ref }). Nur mit Empfänger, nur Entwurf, gesendet wird im Hub nach dem Ja.
 * v6150b · ref = pipeline_id (Hub 0.43.0): ein späteres Exposé ordnet der Hub über ref der letzten ausgehenden Mail an diese Adresse zu
 * und schickt pipeline_id und absender an akquise_expose.
 */
async function mailEntwurf(userId, zeile, m) {
  if (!m || !m.an || !m.text) return null;
  if (!(await hubKann(userId, 'mail_entwerfen'))) return null;
  let r = null;
  try { r = await deps().hub().aufrufen(userId, 'mail_entwerfen', { an: String(m.an).slice(0, 200), betreff: _t(m.betreff, 200) || undefined, text: String(m.text).slice(0, 8000), ref: zeile.id }); }
  catch (e) { r = null; }
  const sc = _hubErgebnis(r);
  const id = sc && (sc.entwurf && sc.entwurf.id != null ? sc.entwurf.id : sc.id);
  if (id == null) return { ort: 'hub', angelegt: false };
  await aendern(userId, zeile.id, { hub_entwurf_id: String(id).slice(0, 80) }, _ereignis('entwurf', 'Mail-Entwurf im Hub angelegt (nicht gesendet)'));
  return { ort: 'hub', angelegt: true, id: String(id) };
}

/* ── Werkzeug akquise_pipeline ─────────────────────────────────────────── */
async function akquise_pipeline(ctx, a) {
  a = a || {};
  if (a.pipeline_id) {
    const r = await holen(ctx.userId, a.pipeline_id);
    if (!r) return { ok: false, hinweis: 'Akquise-Fall nicht gefunden (nur eigene Fälle). Liste: akquise_pipeline ohne pipeline_id.' };
    return { ok: true, art: 'pipeline', version: 'v6150', ansicht: 'fall', fall: karte(r, ctx, true),
      hinweis: 'Ein Akquise-Fall mit Verlauf. Statuswechsel nur über akquise_status_setzen bzw. akquise_verwerfen (Rückfrage mit Einmal-Bestätigung).' };
  }
  const where = ['user_id = $1'], w = [ctx.userId];
  if (a.status) { w.push(a.status); where.push('status = $' + w.length); }
  if (!a.status && a.entschiedene !== true) where.push("(status <> 'entschieden' OR updated_at > NOW() - INTERVAL '14 days')");
  const max = Number.isInteger(a.max) && a.max > 0 ? Math.min(a.max, 200) : 100;
  const r = await deps().query('SELECT * FROM akquise_pipeline WHERE ' + where.join(' AND ') + ' ORDER BY updated_at DESC LIMIT ' + (max + 1), w);
  const zeilen = r.rows.slice(0, max);
  const spalten = STATUS.map((s) => ({ status: s, wort: STATUS_WORT[s], naechster_schritt: NAECHSTER[s] || undefined,
    faelle: zeilen.filter((z) => z.status === s).map((z) => karte(z, ctx, false)) }));
  spalten.forEach((s) => { s.anzahl = s.faelle.length; });
  const offen = zeilen.filter((z) => z.status !== 'entschieden').length;
  let hub = false; try { hub = await hubKann(ctx.userId, 'aufgabe_anlegen'); } catch (e) { hub = false; }
  return { ok: true, art: 'pipeline', version: 'v6150', ansicht: 'board', anzahl: zeilen.length, offen: offen, weitere: r.rows.length > max || undefined,
    spalten: spalten, aufgaben_im_hub: hub,
    hinweis: (zeilen.length ? 'Akquise-Fälle nach Status. ' : 'Noch keine Akquise-Fälle. Sie entstehen aus dem ImmoMetrica-Wächter (immometrica_regel_setzen), aus Exposés (akquise_expose) oder von Hand (akquise_fall_anlegen). ')
      + 'Je offenem Fall steht der nächste Schritt dabei. ' + (hub ? 'Aufgaben legt DealPilot im verknüpften Hub an.' : 'Ohne verknüpften Hub ist der offene Fall selbst die Aufgabe.')
      + ' Statuswechsel nur über akquise_status_setzen bzw. akquise_verwerfen nach dem Ja des Nutzers.' };
}

/* ── akquise_status_setzen ─────────────────────────────────────────────── */
async function akquise_status_setzen(ctx, a) {
  a = a || {};
  const r = await holen(ctx.userId, a.pipeline_id);
  if (!r) return { ok: false, bestaetigbar: false, hinweis: 'Akquise-Fall nicht gefunden (nur eigene Fälle).' };
  const neu = String(a.status || '');
  if (STATUS.indexOf(neu) < 0) return { ok: false, bestaetigbar: false, hinweis: 'status muss einer von ' + STATUS.join(', ') + ' sein.' };
  if (neu === r.status && !(neu === 'entschieden' && a.entscheidung && a.entscheidung !== r.entscheidung)) {
    return { ok: true, nur_lesen: true, unveraendert: true, fall: karte(r, ctx, false), hinweis: 'Der Fall steht schon auf ' + STATUS_WORT[neu] + '. Nichts geändert.' };
  }
  let entscheidung = null, objektId = null;
  if (neu === 'entschieden') {
    entscheidung = a.entscheidung || null;
    if (entscheidung !== 'anlegen' && entscheidung !== 'verwerfen') return { ok: false, bestaetigbar: false, hinweis: 'Für entschieden: entscheidung anlegen oder verwerfen angeben (verwerfen auch über akquise_verwerfen).' };
    if (entscheidung === 'anlegen') {
      objektId = a.objekt_id || r.objekt_id || null;
      if (!objektId) {
        const vor = r.expose_vorgang ? { name: 'akquise_anlegen', arguments: { vorgang: r.expose_vorgang } }
          : (r.immometrica_id && r.suche_id ? { name: 'immometrica_uebernehmen', arguments: { suche_id: r.suche_id, angebot_id: r.immometrica_id } } : null);
        return { ok: false, bestaetigbar: false, hinweis: 'Anlegen heißt: es gibt ein DealPilot-Objekt. ' + (vor ? 'Erst ' + vor.name + ' aufrufen (eigene Rückfrage), danach steht der Fall von selbst auf entschieden.'
          : 'objekt_id eines eigenen Objekts angeben.'), naechster_aufruf_vorschlag: vor || undefined };
      }
      const o = await deps().query('SELECT id FROM objects WHERE id = $1 AND user_id = $2', [String(objektId), ctx.userId]).catch(() => ({ rowCount: 0 }));
      if (!UUID.test(String(objektId)) || !o.rowCount) return { ok: false, bestaetigbar: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
    }
  }
  const grund = _t(a.grund, 300);
  const text = 'Status ' + STATUS_WORT[r.status] + ' → ' + STATUS_WORT[neu] + (entscheidung ? ' (' + entscheidung + ')' : '') + (grund ? ': ' + grund : '');
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, fall: karte(r, ctx, false), status_alt: r.status, status_neu: neu, entscheidung: entscheidung || undefined,
      bestaetigungsfrage: 'Soll der Akquise-Fall ' + (r.titel || r.adresse || '') + ' von ' + STATUS_WORT[r.status] + ' auf ' + STATUS_WORT[neu] + (entscheidung ? ' (' + entscheidung + ')' : '') + ' gesetzt werden?' };
  }
  const felder = { status: neu, entscheidung: neu === 'entschieden' ? entscheidung : null };
  if (objektId) felder.objekt_id = objektId;
  if (entscheidung === 'verwerfen' && grund) felder.daten = { verworfen_grund: grund };
  const z = await aendern(ctx.userId, r.id, felder, _ereignis('status', text, { kanal: ctx.kanal || undefined }));
  return { ok: true, fall: karte(z, ctx, false), hinweis: 'Gespeichert: ' + text + '. ' + (NAECHSTER[neu] ? 'Nächster Schritt: ' + NAECHSTER[neu] + '.' : '') };
}

async function akquise_verwerfen(ctx, a) {
  a = a || {};
  return akquise_status_setzen(ctx, { pipeline_id: a.pipeline_id, status: 'entschieden', entscheidung: 'verwerfen', grund: a.grund, bestaetigt: a.bestaetigt });
}

async function akquise_fall_anlegen(ctx, a) {
  a = a || {};
  const kp = _z(a.kaufpreis), nkm = _z(a.kaltmiete_monat);
  if (!a.titel && !a.adresse) return { ok: false, bestaetigbar: false, hinweis: 'titel oder adresse angeben.' };
  if (a.link && !/^https:\/\//.test(String(a.link))) return { ok: false, bestaetigbar: false, hinweis: 'link nur mit https.' };
  const f = { quelle: 'manuell', status: 'treffer', titel: a.titel || a.adresse, adresse: a.adresse || null, kaufpreis: kp, kaltmiete_monat: nkm,
    wohnflaeche: _z(a.wohnflaeche), inserat_link: a.link || null, daten: a.notiz ? { notiz: _t(a.notiz, 600) } : {},
    ereignis: { art: 'angelegt', text: 'Von Hand angelegt' + (a.notiz ? ': ' + _t(a.notiz, 200) : '') } };
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, wuerde_anlegen: { titel: f.titel, adresse: f.adresse || undefined, kaufpreis_eur: kp, kaltmiete_monat_eur: nkm, link: f.inserat_link || undefined },
      bestaetigungsfrage: 'Soll der Akquise-Fall ' + f.titel + ' im Status Treffer angelegt werden' + (a.aufgabe !== false ? ', mit der Aufgabe „Anbieter anschreiben“' : '') + '?' };
  }
  const x = await fallAnlegen(ctx.userId, f);
  let auf = null;
  if (a.aufgabe !== false) auf = await aufgabe(ctx.userId, x.zeile, { titel: 'Anbieter anschreiben: ' + f.titel, link: f.inserat_link, notiz: 'Exposé anfordern. Akquise-Fall ' + x.zeile.id,
    status_bei_erledigt: BEI_ERLEDIGT.anschreiben.status_bei_erledigt });
  const z = await holen(ctx.userId, x.zeile.id);
  return { ok: true, pipeline_id: z.id, fall: karte(z, ctx, false), aufgabe: auf || undefined, hinweis: 'Akquise-Fall angelegt (Status Treffer).' };
}

/* ── Exposé zum Fall (C) ───────────────────────────────────────────────── */
/**
 * Ordnet ein Ergebnis von akquise_expose einem offenen Fall zu (pipeline_id aus dem Aufruf, Inserats-Id bzw. Link im Exposé-Text,
 * Anschrift, sonst PLZ + Preis bzw. Fläche bei offenen Treffern), sonst neuer Fall (Quelle Exposé). Setzt expose_erhalten bzw.
 * geprueft (Quick-Check gerechnet) und legt die Aufgabe „Wie weiter mit …?“ an (im Hub-Kanal nur als Vorschlag, der Hub legt
 * seine Aufgabe „Exposé prüfen“ mit ref = pipeline_id selbst an).
 * → { pipeline_id, zugeordnet_ueber, neu, status, aufgabe?, aufgabe_vorschlag }
 */
const ART_NAME = { ETW: 'Eigentumswohnung', MFH: 'Mehrfamilienhaus', EFH: 'Einfamilienhaus', ZFH: 'Zweifamilienhaus', DHH: 'Doppelhaushälfte', RH: 'Reihenhaus', WGH: 'Wohn- und Geschäftshaus' };
async function exposeZuordnen(ctx, args, erg) {
  const userId = ctx.userId, q = deps().query;
  args = args || {};
  const eck = erg.eckdaten || {};
  const str = eck.strasse || eck.str || null, hnr = eck.hausnummer || eck.hnr || null;
  const adresseText = eck.adresse || [[str, hnr].filter(Boolean).join(' '), [eck.plz, eck.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
  const plz = eck.plz || (adresseText && (/\b(\d{5})\b/.exec(adresseText) || [])[1]) || null;
  const aSchl = adressSchluessel(str, hnr, plz) || (adresseText ? (() => { const m = /^(.*?\d+\s*[a-z]?)\s*,\s*(\d{5})/i.exec(adresseText); return m ? adressSchluessel(m[1], '', m[2]) : null; })() : null);
  const kp = _z(eck.kaufpreis_eur != null ? eck.kaufpreis_eur : eck.kaufpreis), wfl = _z(eck.wohnflaeche_m2 != null ? eck.wohnflaeche_m2 : eck.wohnflaeche);
  const offen = "status IN ('treffer','angeschrieben','expose_erhalten')";
  let r = null, ueber = null;
  if (args.pipeline_id) { const x = await holen(userId, args.pipeline_id); if (x && x.status !== 'entschieden') { r = x; ueber = 'pipeline_id'; } }
  if (!r && erg.vorgang) {   /* dasselbe Exposé noch einmal */
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND expose_vorgang = $2 LIMIT 1', [userId, erg.vorgang]);
    if (x.rowCount) { r = x.rows[0]; ueber = 'vorgang'; }
  }
  if (!r && args.vorgang_ref && !args.neuer_fall) {   /* v7210c · dieselbe Mail noch einmal eingelesen (neuer Einlese-Vorgang, gleiche Hub-Mail):
       gemessen im Dreh 09.12.2026, das zweite Einlesen legte einen doppelten Fall an, weil der erste schon auf „Exposé erhalten“ stand */
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND ' + offen + ' AND vorgang_ref = $2 ORDER BY updated_at DESC LIMIT 2', [userId, _t(args.vorgang_ref, 120)]);
    if (x.rowCount === 1) { r = x.rows[0]; ueber = 'vorgang'; }
  }
  if (!r) {   /* v7140 · Kennung der Anfrage (DP-xxxxxx) in Betreff, Text oder vorgang_ref der Antwort */
    const ken = _kennungenIn([args.text, args.vorgang_ref, args.betreff, args.inserat].filter(Boolean).join(' '));
    for (const k of ken) {
      const x = await q("SELECT * FROM akquise_pipeline WHERE user_id = $1 AND " + offen + " AND replace(id::text, '-', '') LIKE $2 ORDER BY updated_at DESC LIMIT 2",
        [userId, k.slice(3).toLowerCase() + '%']);
      if (x.rowCount === 1) { r = x.rows[0]; ueber = 'kennung'; break; }
    }
  }
  if (!r) {   /* Inserats-Id oder Link im Text (Hub reicht text bzw. vorgang_ref durch) */
    const hay = [args.text, args.vorgang_ref, args.inserat].filter(Boolean).join(' ');
    if (hay) {
      const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND ' + offen + ' AND (immometrica_id IS NOT NULL OR inserat_link IS NOT NULL) ORDER BY updated_at DESC LIMIT 200', [userId]);
      r = x.rows.find((z) => (z.inserat_link && hay.indexOf(z.inserat_link) >= 0) || (z.immometrica_id && new RegExp('(^|\\D)' + z.immometrica_id + '(\\D|$)').test(hay))) || null;
      if (r) ueber = 'inserat';
    }
  }
  if (!r && aSchl) {
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND ' + offen + ' AND adresse_schluessel = $2 ORDER BY updated_at DESC LIMIT 1', [userId, aSchl]);
    if (x.rowCount) { r = x.rows[0]; ueber = 'anschrift'; }
  }
  const domain = args.absender ? String(args.absender).toLowerCase().replace(/^.*@/, '').replace(/[^a-z0-9.-]/g, '').slice(0, 120) : null;
  if (!r && domain && !FREEMAIL.test(domain)) {   /* derselbe Anbieter hat schon ein Exposé geschickt, und genau ein Fall von ihm wartet */
    /* v7210 · gemessen im Dreh 09.12.2026: ein Einfamilienhaus-Exposé ohne PLZ (141 m²) hing danach am Leipziger Wohnungsfall (60 m²),
       nur weil beide von derselben gmx-Adresse kamen. Freemail-Domains sagen nichts über den Anbieter, und widersprechen sich Objektart,
       Fläche oder Kaufpreis, ist es ein anderes Objekt. */
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND ' + offen + " AND daten->>'absender_domain' = $2 ORDER BY updated_at DESC LIMIT 2", [userId, domain]);
    const y = x.rows[0];
    if (x.rowCount === 1 && (!plz || String(y.adresse || '').indexOf(plz) >= 0) && (!aSchl || !y.adresse_schluessel || y.adresse_schluessel === aSchl)
      && !widersprichtFall(y, { objektart: eck.objektart, kaufpreis: kp, wohnflaeche: wfl })) { r = y; ueber = 'absender'; }
  }
  if (!r && plz && (kp > 0 || wfl > 0)) {   /* ImmoMetrica nennt oft keine Hausnummer: PLZ und Preis (±3 %) oder Fläche (±2 m²) */
    const x = await q('SELECT * FROM akquise_pipeline WHERE user_id = $1 AND ' + offen + " AND (adresse LIKE '%' || $2 || '%') ORDER BY updated_at DESC LIMIT 50", [userId, String(plz)]);
    const k = x.rows.filter((z) => (kp > 0 && _z(z.kaufpreis) > 0 && Math.abs(_z(z.kaufpreis) / kp - 1) <= 0.03) || (wfl > 0 && _z(z.wohnflaeche) > 0 && Math.abs(_z(z.wohnflaeche) - wfl) <= 2));
    if (k.length === 1) { r = k[0]; ueber = 'plz_und_preis'; }
  }
  /* v7150 · Exposé aus dem Hub-Postfach: Zuordnung über die Zahlen wie im Postfach (v7140), nur zu ANGEFRAGTEN Fällen. Sicher bzw. Güte hoch
     ordnet zu, sonst KEIN neuer Fall, sondern die Rückfrage mit den Kandidaten (Hub legt daraus seine Aufgabe „Exposé zuordnen“ an). */
  let unklar = null;
  if (!r && args.neuer_fall !== true) {
    let frei = false;
    try { frei = await deps().postfachFrei(userId); } catch (e) { frei = false; }
    if (frei) {
      let wart = [];
      try {
        const x = await q('SELECT id, status, titel, adresse, immometrica_id, inserat_link, kaufpreis, wohnflaeche, daten, ereignisse FROM akquise_pipeline WHERE user_id = $1 AND status = ANY($2) ORDER BY updated_at DESC LIMIT 100', [userId, WARTEND]);
        wart = x.rows || [];
      } catch (e) { wart = []; }
      const zahlen = [kp > 0 ? 'Kaufpreis ' + kp + ' €' : '', wfl > 0 ? 'Wohnfläche ' + wfl + ' m²' : '', _z(eck.zimmer) > 0 ? _z(eck.zimmer) + ' Zimmer' : '',
        plz || '', eck.ort || '', ART_NAME[eck.objektart] || eck.objektart || ''].filter(Boolean).join(', ');
      const mf = wart.length ? mailFall({ betreff: args.betreff || '', vorschau: zahlen, text: args.text ? String(args.text).slice(0, 4000) : '', art: 'expose' }, wart) : null;
      if (mf && mf.fall && (mf.sicher || mf.guete === 'hoch')) { r = await holen(userId, mf.fall.id); ueber = r ? (mf.ueber === 'kennung' ? 'kennung' : 'zahlen') : null; }
      else if (mf) unklar = mailFallForm(mf);
    }
  }
  if (!r && unklar) {
    const kand = unklar.rueckfrage ? (unklar.kandidaten || []) : [{ pipeline_id: unklar.pipeline_id, titel: unklar.titel + (unklar.ort ? ' in ' + unklar.ort : ''), kennung: unklar.kennung, treffer: unklar.treffer }];
    const naechste = kand.map((k) => ({ zweck: 'gehört zu ' + k.titel, name: 'akquise_expose', arguments: { einlesen_vorgang: erg.vorgang, pipeline_id: k.pipeline_id } }))
      .concat([{ zweck: 'neuer Fall', name: 'akquise_expose', arguments: { einlesen_vorgang: erg.vorgang, neuer_fall: true } }]);
    const text = kand.length === 1 ? 'Gehört das Exposé zu ' + kand[0].titel + '? Übereinstimmung nur bei ' + ((kand[0].treffer || []).join(', ') || 'wenigen Angaben') + '.'
      : 'Das Exposé passt zu ' + kand.length + ' angefragten Fällen (' + kand.map((k) => k.titel).join(', ') + ').';
    return { pipeline_id: null, zugeordnet_ueber: null, neu: false, zuordnung_unklar: { text: text + ' DealPilot ordnet nicht von selbst zu.', kandidaten: kand },
      naechste_aufrufe: naechste,
      aufgabe_vorschlag: { titel: 'Exposé zuordnen: ' + (adresseText || (erg.datei && erg.datei.name) || 'Exposé'), notiz: text + ' Einlese-Vorgang ' + erg.vorgang + '.', ref: erg.vorgang },
      so_sagen: text + ' Sag mir, zu welchem Fall es gehört, oder ob es ein neuer Fall ist.' };
  }
  const qc = erg.quickcheck || {};
  const gerechnet = qc.gerechnet === true;
  const g = erg.gesamturteil || null;
  /* v7190 · gemessen im Dreh 09.12.: der Exposé-Quick-Check liefert die Stufe in Versalien (Pille), Fall und Verlauf führen sie
     in Kamelschrift wie die Grobeinschätzung („Kritisch“ statt „KRITISCH“) */
  const stufeWort = !qc.stufe ? null : String(qc.stufe).toUpperCase() === 'SEHR GUT' ? 'Sehr gut' : String(qc.stufe).charAt(0).toUpperCase() + String(qc.stufe).slice(1).toLowerCase();
  const felder = { expose_vorgang: erg.vorgang || null, vorgang_ref: args.vorgang_ref ? _t(args.vorgang_ref, 120) : undefined,
    status: gerechnet ? 'geprueft' : 'expose_erhalten',
    score: gerechnet && qc.score != null ? Math.round(qc.score * 10) / 10 : null, stufe: gerechnet ? stufeWort : null,
    urteil: g && g.urteil ? _t(g.urteil, 120) : null,
    daten: { gesamturteil: g || null, offerte: erg.offerte ? { preis: erg.offerte.preis, betreff: erg.offerte.betreff } : null,
      verhandlungsspanne: erg.verhandlungsspanne || null,
      marktspanne: erg.marktpreisindikation && erg.marktpreisindikation.spanne ? erg.marktpreisindikation.spanne : null,
      fehlende_angaben: Array.isArray(erg.fehlende_angaben) ? erg.fehlende_angaben.slice(0, 12).map((f) => f.wort || f.feld) : null,
      expose_datei_id: erg.datei && erg.datei.datei_id ? erg.datei.datei_id : null,
      absender_domain: args.absender ? String(args.absender).toLowerCase().replace(/^.*@/, '').replace(/[^a-z0-9.-]/g, '').slice(0, 120) || null : null } };
  if (felder.vorgang_ref === undefined) delete felder.vorgang_ref;
  if (kp > 0) felder.kaufpreis = kp;
  if (wfl > 0) felder.wohnflaeche = wfl;
  const nkm = _z(eck.nettokaltmiete_monat_eur != null ? eck.nettokaltmiete_monat_eur : eck.nkm);
  if (nkm > 0) felder.kaltmiete_monat = nkm;
  if (gerechnet && qc.bruttorendite_pct != null) felder.bruttorendite = qc.bruttorendite_pct;
  else if (kp > 0 && nkm > 0) felder.bruttorendite = Math.round(nkm * 12 / kp * 10000) / 100;
  if (adresseText) { felder.adresse = adresseText; if (aSchl) felder.adresse_schluessel = aSchl; }
  const text = (gerechnet ? 'Exposé erhalten und geprüft: Score ' + Math.round(qc.score) + (stufeWort ? ' ' + stufeWort : '') + (g && g.urteil ? ', ' + g.urteil : '')
    : 'Exposé erhalten, für den Quick-Check fehlen Angaben') + (erg.offerte ? ', Offerte ' + euro(erg.offerte.preis) + ' vorbereitet' : '');
  let neu = false, gegen = null;
  /* v7120 · Fall aus der Grobeinschätzung: Gegenprüfung Anzeige gegen Exposé mit Score vorher und nachher und Offerte (services/mcp/grob.js) */
  if (r && (_json(r.daten) || {}).grob) {
    try { gegen = await require('./grob').gegenpruefungRechnen(ctx, r, erg); } catch (e) { gegen = null; }
    if (gegen) felder.daten.gegenpruefung = gegen;
  }
  if (r) {
    if (r.kaufpreis != null && kp > 0 && _z(r.kaufpreis) !== kp) felder.kaufpreis_vorher = _z(r.kaufpreis);
    r = await aendern(userId, r.id, felder, _ereignis('expose', text, { zugeordnet_ueber: ueber }));
  } else {
    const x = await fallAnlegen(userId, { quelle: 'expose', status: felder.status, titel: adresseText || erg.datei && erg.datei.name || 'Exposé', adresse: adresseText,
      adresse_schluessel: aSchl, kaufpreis: kp, kaltmiete_monat: nkm, wohnflaeche: wfl, bruttorendite: felder.bruttorendite, expose_vorgang: erg.vorgang || null,
      vorgang_ref: args.vorgang_ref, daten: felder.daten, ereignis: { art: 'expose', text: text } });
    r = await aendern(userId, x.zeile.id, { score: felder.score, stufe: felder.stufe, urteil: felder.urteil }, null);
    neu = true; ueber = 'neu';
  }
  /* Aufgabe „Wie weiter mit …?“ */
  const name = r.adresse || r.titel || 'dem Objekt';
  const saetze = g && Array.isArray(g.saetze) ? g.saetze : [];
  const notiz = [saetze.join(' '), erg.offerte ? 'Offerte: ' + euro(erg.offerte.preis) + ' (Entwurf, nicht gesendet).' : '',
    /* v7210 · gemessen im Dreh 09.12.2026: fehlende_angaben sind Wörter („Kaufpreis“), keine Objekte, die Hub-Notiz las „Es fehlen: , .“.
       Steht es schon im Gesamturteil („fehlen Kaufpreis, PLZ“), entfällt der Satz ganz. */
    !gerechnet && Array.isArray(erg.fehlende_angaben) && erg.fehlende_angaben.length && !/fehlen/.test(saetze.join(' '))
      ? 'Es fehlen: ' + erg.fehlende_angaben.map((f) => (typeof f === 'string' ? f : f && (f.wort || f.feld)) || '').filter(Boolean).slice(0, 6).join(', ') + '.' : '',
    'Akquise-Fall ' + r.id + '.'].filter(Boolean).join(' ');
  /* v6150b · Hub 0.43.0: status_bei_erledigt / entscheidung_bei_erledigt bewusst WEGGELASSEN (BEI_ERLEDIGT.wie_weiter, .angaben):
     „Wie weiter mit …?“ ist die Entscheidung anlegen oder verwerfen, die trifft Marcel ausdrücklich (anlegen braucht ein Objekt mit eigener
     Rückfrage, verwerfen beim bloßen Abhaken würde einen guten Fall still schließen). „Angaben ergänzen“ rückt erst mit den Angaben vor. */
  const vorschlag = { titel: gerechnet ? 'Wie weiter mit ' + name + '?' : 'Exposé prüfen: Angaben ergänzen für ' + name, notiz: notiz,
    link: erg.link || (erg.links && erg.links.app) || undefined, ref: r.id };
  Object.assign(vorschlag, _beiErledigt(gerechnet ? BEI_ERLEDIGT.wie_weiter : BEI_ERLEDIGT.angaben));
  let auf = null;
  if (ctx.kanal === 'hub') auf = { ort: 'hub', vom_hub: true, hinweis: 'Im Hub-Kanal legt der Hub seine Aufgabe selbst an (ref = pipeline_id). Titel und Notiz: aufgabe_vorschlag.' };
  else auf = await aufgabe(userId, r, vorschlag);
  return { pipeline_id: r.id, zugeordnet_ueber: ueber, neu: neu, status: (await holen(userId, r.id) || r).status, status_wort: STATUS_WORT[gerechnet ? 'geprueft' : 'expose_erhalten'],
    aufgabe: auf, aufgabe_vorschlag: vorschlag,
    gegenpruefung: gegen ? { saetze: gegen.saetze, offerte: gegen.offerte ? { preis: gegen.offerte.preis } : null, score_vorher: gegen.vorher ? gegen.vorher.score : null,
      score_nachher: gegen.nachher.score, neu: gegen.zeilen.filter((x) => x.neu).length, geaendert: gegen.zeilen.filter((x) => x.geaendert).length,
      ansicht: { name: 'akquise_gegenpruefung', arguments: { pipeline_id: r.id } } } : undefined };
}

/** Nach akquise_anlegen bzw. immometrica_uebernehmen: Fall auf entschieden (anlegen) mit Objekt. → pipeline_id oder null */
async function objektAngelegt(userId, wo, objektId) {
  const q = deps().query;
  let x;
  if (wo.vorgang) x = await q("SELECT * FROM akquise_pipeline WHERE user_id = $1 AND expose_vorgang = $2 AND status <> 'entschieden' LIMIT 1", [userId, wo.vorgang]);
  else if (wo.angebot_id) x = await q("SELECT * FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = $2 AND status <> 'entschieden' LIMIT 1", [userId, String(wo.angebot_id)]);
  if (!x || !x.rowCount) return null;
  await aendern(userId, x.rows[0].id, { status: 'entschieden', entscheidung: 'anlegen', objekt_id: objektId }, _ereignis('angelegt', 'Als DealPilot-Objekt angelegt'));
  return x.rows[0].id;
}
/** Treffer einer Suche: welche schon in der Pipeline stehen (für immometrica_treffer). */
async function stattFuerAngebote(userId, ids) {
  if (!ids || !ids.length) return {};
  const r = await deps().query('SELECT id, status, immometrica_id FROM akquise_pipeline WHERE user_id = $1 AND immometrica_id = ANY($2::text[])', [userId, ids]);
  const m = {}; r.rows.forEach((z) => { m[z.immometrica_id] = { pipeline_id: z.id, status: z.status }; });
  return m;
}
/** Offene Fälle je Status, für Hinweise (tagesplan, aufgaben). */
async function offeneZahl(userId) {
  const r = await deps().query("SELECT status, COUNT(*)::int AS n FROM akquise_pipeline WHERE user_id = $1 AND status <> 'entschieden' GROUP BY status", [userId]);
  const o = {}; r.rows.forEach((z) => { o[z.status] = z.n; });
  return o;
}

/* ── Text-Rückfall ─────────────────────────────────────────────────────── */
function _zeileMd(f) {
  return '- **' + f.titel + '**' + (f.kaufpreis_eur != null ? ', ' + euro(f.kaufpreis_eur) : '') + (f.preis_aenderung_pct != null ? ' (' + String(f.preis_aenderung_pct).replace('.', ',') + ' %)' : '')
    + (f.bruttorendite_pct != null ? ', ' + String(f.bruttorendite_pct).replace('.', ',') + ' % brutto' : '') + (f.score != null ? ', Score ' + Math.round(f.score) + (f.stufe ? ' ' + f.stufe : '') : '')
    + (f.urteil ? ', ' + f.urteil : '') + (f.naechster_schritt ? '. Nächster Schritt: ' + f.naechster_schritt : '') + (f.link_inserat ? ' ([Inserat](' + f.link_inserat + '))' : '');
}
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Akquise-Fälle.';
  if (e.ansicht === 'fall') {
    const f = e.fall;
    return '## Akquise-Fall ' + f.titel + '\nStatus ' + f.status_wort + (f.entscheidung ? ' (' + f.entscheidung + ')' : '') + ', Quelle ' + f.quelle_wort + '\n\n' + _zeileMd(f) + '\n\n'
      + (f.gesamturteil && f.gesamturteil.saetze ? f.gesamturteil.saetze.join(' ') + '\n\n' : '')
      + '**Verlauf**\n' + (f.ereignisse || []).map((x) => '- ' + String(x.am || '').slice(0, 10) + ' ' + x.text).join('\n');
  }
  return '## Akquise-Pipeline\n' + e.offen + ' offene Fälle\n\n' + e.spalten.map((s) => '### ' + s.wort + ' (' + s.anzahl + ')\n' + (s.faelle.length ? s.faelle.map(_zeileMd).join('\n') : 'keine')).join('\n\n');
}

/* ── Katalog ───────────────────────────────────────────────────────────── */
const PID = { type: 'string', maxLength: 40, description: 'pipeline_id aus akquise_pipeline' };
const UI_URI = 'ui://dealpilot/pipeline-v7430.html';   /* v7430 · Score-Kreis in Hex statt var() im SVG-Attribut */   /* v7120 · Angefragt, alle Spalten sichtbar, Knopf Unterlagen hochladen */
const UI_DATEI = path.join(__dirname, 'ui', 'pipeline.html');
const LESEN = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const SCHREIBT = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const FALL_SCHEMA = { type: 'object' };
const AUSGABE = { type: 'object', properties: { ok: { type: 'boolean' }, art: { type: 'string' }, ansicht: { type: 'string' }, spalten: { type: 'array' }, fall: FALL_SCHEMA, hinweis: { type: 'string' } } };

const WERKZEUG_PIPELINE = { name: 'akquise_pipeline', stufe: 'lesen', fn: akquise_pipeline, titel: 'Akquise-Pipeline', uri: UI_URI, ausgabe: AUSGABE, annotations: LESEN,
  beschreibung: 'Zeigt die Akquise-Fälle des Nutzers als Board nach Status: Treffer, Angefragt (intern angeschrieben), Exposé erhalten, Geprüft, Entschieden. Je Fall Preis, '
    + 'Preisänderung, Bruttorendite, Score und Urteil, Link zum Inserat, Verlauf und der nächste Schritt (anschreiben, auf das Exposé warten, Quick-Check, '
    + 'anlegen oder verwerfen). Mit pipeline_id ein Fall im Detail mit Gesamturteil und Offerte. Wann nehmen: „was ist in der Akquise offen?“, '
    + '„wie steht es um das Objekt aus dem Suchauftrag?“, Aufgaben zur Akquise. Wann nicht: eigene Objekte im Bestand (objekte_liste), Angebote einer Suche '
    + '(immometrica_treffer), ein Exposé einlesen (akquise_expose).',
  parameter: { type: 'object', additionalProperties: false, properties: {
    pipeline_id: PID,
    status: { type: 'string', enum: STATUS, description: 'nur Fälle in diesem Status' },
    entschiedene: { type: 'boolean', description: 'true: auch ältere entschiedene Fälle (sonst nur die der letzten 14 Tage)' },
    max: { type: 'integer', minimum: 1, maximum: 200, description: 'höchstens so viele Fälle (Vorgabe 100)' } } } };

const WERKZEUGE = [
  { name: 'akquise_status_setzen', stufe: 'schreiben', fn: akquise_status_setzen, titel: 'Akquise-Fall: Status setzen', annotations: SCHREIBT,
    beschreibung: 'Setzt den Status eines Akquise-Falls (treffer, angeschrieben, expose_erhalten, geprueft, entschieden mit entscheidung anlegen oder verwerfen) '
      + 'und schreibt den Schritt in den Verlauf. Erster Aufruf nur Rückfrage, gespeichert erst mit naechster_aufruf nach dem Ja. Anlegen setzt ein DealPilot-Objekt '
      + 'voraus (akquise_anlegen bzw. immometrica_uebernehmen stellen den Fall dann selbst um). Wann nehmen: „das Objekt habe ich angeschrieben“, eine abgehakte '
      + 'Aufgabe im Hub, Fall wieder öffnen. Wann nicht: verwerfen mit Grund (akquise_verwerfen), Objekt anlegen (akquise_anlegen).',
    parameter: { type: 'object', additionalProperties: false, required: ['pipeline_id', 'status'], properties: {
      pipeline_id: PID, status: { type: 'string', enum: STATUS, description: 'neuer Status' },
      entscheidung: { type: 'string', enum: ['anlegen', 'verwerfen'], description: 'nur bei status entschieden' },
      objekt_id: { type: 'string', maxLength: 40, description: 'bei entscheidung anlegen: id des eigenen DealPilot-Objekts, falls nicht schon verknüpft' },
      grund: { type: 'string', maxLength: 300, description: 'kurzer Vermerk für den Verlauf' } } } },
  { name: 'akquise_verwerfen', stufe: 'schreiben', fn: akquise_verwerfen, titel: 'Akquise-Fall verwerfen', annotations: SCHREIBT,
    beschreibung: 'Verwirft einen Akquise-Fall (Status entschieden, Entscheidung verwerfen) mit Grund im Verlauf. Nichts wird gelöscht, mit akquise_status_setzen '
      + 'lässt er sich wieder öffnen. Erster Aufruf nur Rückfrage. Wann nehmen: „das Objekt interessiert mich nicht“, Urteil Finger weg. Wann nicht: Statuswechsel '
      + 'ohne Verwerfen (akquise_status_setzen).',
    parameter: { type: 'object', additionalProperties: false, required: ['pipeline_id'], properties: { pipeline_id: PID,
      grund: { type: 'string', maxLength: 300, description: 'warum verworfen (z. B. Preis zu hoch, Lage)' } } } },
  { name: 'akquise_fall_anlegen', stufe: 'schreiben', fn: akquise_fall_anlegen, titel: 'Akquise-Fall anlegen', annotations: SCHREIBT,
    beschreibung: 'Legt einen Akquise-Fall von Hand an (Status Treffer), etwa für ein Inserat, das der Nutzer selbst gefunden hat, und legt die Aufgabe „Anbieter '
      + 'anschreiben“ an (im verknüpften Hub, sonst in DealPilot). Erster Aufruf nur Rückfrage. Wann nehmen: „merk dir dieses Inserat für die Akquise“. '
      + 'Wann nicht: Angebote aus dem Suchauftrag (der Wächter legt sie an), ein Exposé (akquise_expose), ein Objekt in DealPilot (objekt_anlegen).',
    parameter: { type: 'object', additionalProperties: false, properties: {
      titel: { type: 'string', maxLength: 160, description: 'kurze Bezeichnung' }, adresse: { type: 'string', maxLength: 200, description: 'Anschrift, soweit bekannt' },
      kaufpreis: { type: 'number', minimum: 0, description: 'Angebotspreis in Euro' }, kaltmiete_monat: { type: 'number', minimum: 0, description: 'Kaltmiete im Monat in Euro' },
      wohnflaeche: { type: 'number', minimum: 0, description: 'Wohnfläche in m²' }, link: { type: 'string', maxLength: 1000, description: 'Link zum Inserat (https)' },
      notiz: { type: 'string', maxLength: 600, description: 'Notiz zum Fall' }, aufgabe: { type: 'boolean', description: 'false: keine Aufgabe anlegen' } } } }
];

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-pipeline', title: 'DealPilot Akquise-Pipeline', mimeType: 'text/html;profile=mcp-app',
  description: 'Akquise-Fälle als Board nach Status im DealPilot-Design (MCP App), Karten mit Preis, Rendite, Score und Knöpfen.' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

/** EINE Zeile in mcpWerkzeuge.js (die drei schreibenden). akquise_pipeline mit Ansicht registriert visuell.js. */
function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  const V = require('./bestaetigung').VORSCHAU;
  V.akquise_status_setzen = 'fn'; V.akquise_verwerfen = 'fn'; V.akquise_fall_anlegen = 'fn';
}

/* ── v7140 · Postfach: Mail einem wartenden Fall zuordnen (Demo Akquise Schritt 5) ──────────────────────────
 * „Exposé zu angefragtem Fall eingegangen“: schon in der Mailliste steht, zu welchem Fall eine Mail vermutlich gehört. Nur ein Hinweis,
 * zugeordnet wird erst mit „Exposé an DealPilot“ (exposeZuordnen, eigene Regeln). Gelesen wird der Klartext der Mail auf dem Server,
 * vor der Pseudonymisierung, zurück geht nur der eigene Fall (Titel, Ort, angefragt am), nie Text der Mail.
 * Wartend = treffer (vorgemerkt) oder angeschrieben (angefragt). Marcel 09.12.2026: zuerst über die KENNUNG der Anfrage (DP-xxxxxx),
 * sonst über die Zahlen (Preis, Fläche, Zimmer, PLZ, Ort, Objektart) mit Treffergüte, bei Unsicherheit Rückfrage statt Zuordnung.
 *   sicher:     Kennung, Inseratslink, Inserats-Id oder Straße der Anschrift
 *   vermutlich: Punkte aus den Zahlen, mindestens 2 und klar vor dem nächsten Fall (güte hoch ab 3 mit Preis oder Fläche, sonst mittel)
 *   rueckfrage: ein einzelner Punkt oder mehrere Fälle gleichauf, die Kandidaten werden genannt, zugeordnet wird nichts
 * Kein Prozentwert: eine erfundene Wahrscheinlichkeit sähe aus wie eine Messung. Genannt wird, WAS übereinstimmt. */
const WARTEND = ['treffer', 'angeschrieben'];
function _ortVon(adresse) { const m = /\b(\d{5})\s+([^,]+)$/.exec(String(adresse || '').trim()); return m ? { plz: m[1], ort: m[2].trim() } : { plz: null, ort: null }; }
function _strasseVon(adresse) {
  const teil = String(adresse || '').split(',')[0];
  if (/^\s*\d{5}\b/.test(teil)) return null;
  const s = schl(teil.replace(/\d+\s*[a-z]?\s*$/i, ''));
  return s.length >= 5 ? s : null;
}
function _angefragtAm(ev) {
  const l = Array.isArray(ev) ? ev : [];
  for (let i = l.length - 1; i >= 0; i--) {
    const e = l[i];
    if (e && e.am && (/^Beim Anbieter angefragt/.test(e.text || '') || /→ Angefragt/.test(e.text || ''))) return e.am;
  }
  return null;
}
/** Kennung der Anfrage aus der pipeline_id: DP- und die ersten 6 Hex-Zeichen, groß. Steht in Anfrage und Antwort, ordnet zu. */
function kennung(id) { const h = String(id || '').replace(/[^0-9a-f]/gi, '').slice(0, 6).toUpperCase(); return h.length === 6 ? 'DP-' + h : null; }
/**
 * v7140 · Marcel 09.12.2026: Anfrage nach dem Exposé mit Kennung, damit die Antwort zugeordnet werden kann. Claude füllt das Formular der Anzeige
 * mit der Chrome-Erweiterung aus und sendet erst nach dem ausdrücklichen Ja des Nutzers (Regel 08.12.). Die Mailadresse gibt DealPilot hier
 * NICHT heraus: der Connector schwärzt sie ([E-Mail 1]), ins Formular gehört aber der Klartext. Angemeldet beim Anbieter steht sie meist schon dort,
 * sonst nennt der Nutzer sie selbst.
 */
function anfrageEntwurf(r, opt) {
  if (!r || !r.id) return null;
  opt = opt || {};
  const k = kennung(r.id), o = _ortVon(r.adresse);
  const was = (r.titel ? '„' + _t(r.titel, 120) + '“' : 'Ihrem Angebot') + (o.ort && !String(r.titel || '').includes(o.ort) ? ' in ' + o.ort : '');
  return { kennung: k, link: r.inserat_link || undefined,
    betreff: 'Anfrage Exposé ' + (r.titel ? _t(r.titel, 80) : 'Ihr Angebot') + ' (' + k + ')',
    text: 'Guten Tag,\n\nbitte lassen Sie mir das Exposé zu ' + was + ' zukommen, gern mit Mieterliste und Energieausweis, soweit vorhanden. '
      + 'Bitte nennen Sie in Ihrer Antwort die Kennung ' + k + ', dann kann ich sie dem Objekt zuordnen.\n\nVielen Dank und freundliche Grüße'
      + (opt.name ? '\n' + _t(opt.name, 80) : ''),   /* v7170 · eigener Name unter dem Gruß */
    absender: opt.mail || opt.name ? 'Name aus absender_name und Mailadresse aus absender_mail (die eigenen Angaben des Kontos, nicht geschwärzt).'
      + (opt.name ? '' : ' Den Namen trägt der Nutzer ein oder er steht schon im Formular.') + (opt.mail ? '' : ' Die Mailadresse trägt der Nutzer ein.')
      : 'Name und Mailadresse des Nutzers. Ist er beim Anbieter angemeldet, stehen sie meist schon im Formular. Sonst fragt Claude ihn danach.',
    absender_mail: opt.mail || undefined,   /* v7150 · Marcel 09.12.2026: die eigene Adresse ist von der Schwärzung ausgenommen */
    absender_name: opt.name || undefined,   /* v7170 · Marcel 09.12.2026: auch der eigene Name */
    senden: 'Erst nach dem ausdrücklichen Ja des Nutzers zu genau diesem Text, danach akquise_vormerken mit angefragt true und dieser pipeline_id.' };
}
const KENNUNG_RE = /\bDP-([0-9A-F]{6})\b/gi;
function _kennungenIn(text) { const aus = []; let m; KENNUNG_RE.lastIndex = 0; while ((m = KENNUNG_RE.exec(String(text || '')))) aus.push('DP-' + m[1].toUpperCase()); return aus; }
function _num(s) { const x = Number(String(s).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; }
/** Zahlen einer Mail: Preise (mit € oder „Kaufpreis“), Flächen (m², qm), Zimmer, PLZ */
function zahlenAus(roh) {
  const t = String(roh || ''), z = { preise: [], flaechen: [], zimmer: [], plz: [] };
  let m;
  const rp = /(\d{1,3}(?:\.\d{3})+|\d{5,7})(?:,\d{1,2})?\s*(?:€|EUR\b|Euro\b)|Kaufpreis[:\s]*(?:von\s*)?(\d{1,3}(?:\.\d{3})+|\d{5,7})/gi;
  while ((m = rp.exec(t))) { const n = _num(m[1] || m[2]); if (n >= 10000) z.preise.push(n); }
  const rf = /(\d{2,4}(?:,\d{1,2})?)\s*(?:m²|m2\b|qm\b|Quadratmeter)/gi;
  while ((m = rf.exec(t))) { const n = _num(m[1]); if (n >= 15 && n <= 5000) z.flaechen.push(n); }
  const rz = /(\d{1,2}(?:,5)?)\s*-?\s*(?:Zimmer|Zi\.?)(?![a-zäöü])/gi;
  while ((m = rz.exec(t))) { const n = _num(m[1]); if (n >= 1 && n <= 30) z.zimmer.push(n); }
  const rplz = /(?:^|\D)(\d{5})(?!\d|\s*(?:€|EUR|Euro|m²|qm))/g;
  while ((m = rplz.exec(t))) z.plz.push(m[1]);
  return z;
}
const ART_WORT = { ETW: /eigentumswohnung|wohnung\b/i, MFH: /mehrfamilienhaus|zinshaus|wohn- und geschäftshaus/i, EFH: /einfamilienhaus/i, ZFH: /zweifamilienhaus/i,
  DHH: /doppelhaush/i, RH: /reihenhaus/i };
const FREEMAIL = /(^|\.)(gmx\.(net|de|at|ch)|web\.de|gmail\.com|googlemail\.com|t-online\.de|outlook\.[a-z]+|hotmail\.[a-z]+|live\.[a-z]+|yahoo\.[a-z.]+|icloud\.com|me\.com|aol\.[a-z]+|freenet\.de|posteo\.(de|net)|mailbox\.org|online\.de|arcor\.de|1und1\.de|email\.de)$/i;
/** v7210 · Widersprechen die Eckdaten des Exposés dem Fall? Objektart verschieden, Fläche > 10 % oder Kaufpreis > 10 % daneben. Fehlt eine Seite, kein Widerspruch. */
function widersprichtFall(f, e) {
  const art = _artVon(f), ea = e && e.objektart ? String(e.objektart).toUpperCase() : null;
  if (art && ea && ART_NAME[ea] && art !== ea) return true;
  const wf = _z(f.wohnflaeche), we = _z(e && e.wohnflaeche);
  if (wf > 0 && we > 0 && Math.abs(we / wf - 1) > 0.1) return true;
  const kf = _z(f.kaufpreis), ke = _z(e && e.kaufpreis);
  if (kf > 0 && ke > 0 && Math.abs(ke / kf - 1) > 0.1) return true;
  return false;
}
function _artVon(f) {
  const d = _json(f.daten) || {}, a = d.anzeige || {};
  if (a.objektart) return a.objektart;
  const tt = String(f.titel || '');
  return Object.keys(ART_WORT).find((k) => ART_WORT[k].test(tt)) || null;
}
function _punkte(f, z, roh) {
  const tr = [], d = _json(f.daten) || {}, a = d.anzeige || {};
  const o = _ortVon(f.adresse);
  const kp = _z(f.kaufpreis), wfl = _z(f.wohnflaeche), zi = _z(a.zimmer);
  if (kp && z.preise.some((p) => Math.abs(p / kp - 1) <= 0.015)) tr.push('Kaufpreis');
  if (wfl && z.flaechen.some((x) => Math.abs(x / wfl - 1) <= 0.03)) tr.push('Wohnfläche');
  if (zi && z.zimmer.some((x) => x === zi)) tr.push('Zimmer');
  if (o.plz && z.plz.indexOf(o.plz) >= 0) tr.push('PLZ');
  else if (o.ort && o.ort.length >= 3 && new RegExp('(^|[^\\p{L}])' + o.ort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'iu').test(roh)) tr.push('Ort');
  const art = _artVon(f);
  if (art && ART_WORT[art] && ART_WORT[art].test(roh)) tr.push('Objektart');
  return tr;
}
/** Eine Mail (Klartext: betreff, vorschau, text, anhaenge) gegen die wartenden Fälle → { fall, ueber, sicher, treffer, guete } | { rueckfrage, kandidaten } | null. Rein, ohne DB. */
function mailFall(m, faelle) {
  if (!m || !Array.isArray(faelle) || !faelle.length) return null;
  const anh = (Array.isArray(m.anhaenge) ? m.anhaenge : []).map((x) => (typeof x === 'string' ? x : (x && x.name) || '')).join(' ');
  const roh = [m.betreff, m.vorschau, m.text, anh].filter(Boolean).join(' ');
  if (!roh) return null;
  const s = schl(roh);
  const art = String(m.art || '').toLowerCase();
  if (['newsletter', 'werbung', 'rechnung', 'bank', 'mieter', 'behoerde'].indexOf(art) >= 0) return null;
  /* 1 · Kennung (auch ohne Exposé-Merkmal: die Kennung steht nur in Antworten auf unsere Anfrage).
     v7190 · gemessen 09.12.2026 im Dreh: der Hub ordnet das Exposé sofort zu, der Fall steht dann auf Geprüft und fehlte unter den
     wartenden. Die Mail wurde danach über die Zahlen einem ANDEREN Fall zugeschrieben. Die Kennung gilt deshalb für jeden offenen Fall,
     Inserat, Anschrift und Zahlen nur für die wartenden (treffer, angeschrieben). */
  const ken = _kennungenIn(roh);
  if (ken.length) { const f = faelle.find((x) => ken.indexOf(kennung(x.id)) >= 0); if (f) return { fall: f, ueber: 'kennung', sicher: true }; }
  faelle = faelle.filter((x) => !x.status || WARTEND.indexOf(x.status) >= 0);
  if (!faelle.length) return null;
  const passtArt = art === 'expose' || anh.length > 0 || /expos|anfrage|unterlagen|objekt|wohnung|haus|immobilie/i.test(roh);
  if (!passtArt) return null;
  /* 2 · Inserat, Anschrift */
  for (const f of faelle) {
    if (f.inserat_link && roh.indexOf(f.inserat_link) >= 0) return { fall: f, ueber: 'inserat', sicher: true };
    if (f.immometrica_id && String(f.immometrica_id).length >= 5 && new RegExp('(^|\\D)' + String(f.immometrica_id).replace(/\D/g, '') + '(\\D|$)').test(roh)) return { fall: f, ueber: 'inserat', sicher: true };
  }
  const str = faelle.filter((f) => { const x = _strasseVon(f.adresse); return x && s.indexOf(x) >= 0; });
  if (str.length === 1) return { fall: str[0], ueber: 'anschrift', sicher: true };
  /* 3 · Zahlen mit Treffergüte */
  const z = zahlenAus(roh);
  /* v7200 · gemessen im Dreh 09.12.2026: das Eching-Exposé (85386) hing danach am Leipziger Fall (04275), gleich waren nur Fläche,
     Zimmer, Objektart. Nennt die Mail eine Postleitzahl und keine davon ist die des Falls, scheidet der Fall für die Zahlen aus */
  const plzFremd = (f) => { const o = _ortVon(f.adresse); return !!(o.plz && z.plz.length && z.plz.indexOf(o.plz) < 0); };
  const wert = faelle.filter((f) => !plzFremd(f)).map((f) => ({ f: f, tr: _punkte(f, z, roh) })).filter((x) => x.tr.length).sort((a, b) => b.tr.length - a.tr.length);
  if (!wert.length) return null;
  const b = wert[0], zweit = wert[1] ? wert[1].tr.length : 0;
  if (b.tr.length >= 2 && b.tr.length > zweit) {
    const zahl = b.tr.indexOf('Kaufpreis') >= 0 || b.tr.indexOf('Wohnfläche') >= 0;
    return { fall: b.f, ueber: 'zahlen', sicher: false, treffer: b.tr, guete: b.tr.length >= 3 && zahl ? 'hoch' : 'mittel' };
  }
  const gleich = wert.filter((x) => x.tr.length === b.tr.length).slice(0, 3);
  return { rueckfrage: true, kandidaten: gleich.map((x) => ({ fall: x.f, treffer: x.tr })) };
}
/** Kurzform des Falls für die Mailliste: nur eigene Angaben, kein Mailtext */
function _fallName(f) { const o = _ortVon(f.adresse); return _t(f.titel || f.adresse || 'Akquise-Fall', 120) + (o.ort && !String(f.titel || '').includes(o.ort) ? ' in ' + o.ort : ''); }
function mailFallForm(t) {
  if (!t) return undefined;
  if (t.rueckfrage) {
    const k = (t.kandidaten || []).map((x) => ({ pipeline_id: x.fall.id, titel: _fallName(x.fall), kennung: kennung(x.fall.id) || undefined, treffer: x.treffer }));
    if (!k.length) return undefined;
    return { rueckfrage: true, kandidaten: k, sicher: false,
      text: (k.length === 1 ? 'Gehört das zu ' + k[0].titel + '? Übereinstimmung nur bei ' + k[0].treffer.join(', ')
        : 'Passt zu ' + k.length + ' Fällen (' + k.map((x) => x.titel).join(' oder ') + ')') + '. Bitte sag, zu welchem Fall, DealPilot ordnet nicht von selbst zu' };
  }
  const f = t.fall, o = _ortVon(f.adresse);
  const am = _angefragtAm(_json(f.ereignisse));
  return { pipeline_id: f.id, titel: _t(f.titel || f.adresse || 'Akquise-Fall', 120), ort: o.ort || undefined, status: f.status,
    status_wort: STATUS_WORT[f.status] || f.status, angefragt_am: am || undefined, zugeordnet_ueber: t.ueber, sicher: t.sicher,
    kennung: kennung(f.id) || undefined, treffer: t.treffer || undefined, guete: t.guete || undefined,
    text: (t.sicher ? 'Gehört zu ' : 'Gehört vermutlich zu ') + _fallName(f)
      + (am ? ', angefragt am ' + String(am).slice(8, 10) + '.' + String(am).slice(5, 7) + '.' : '')
      + (t.ueber === 'kennung' ? ' (Kennung ' + kennung(f.id) + ')' : t.treffer ? ' (gleich: ' + t.treffer.join(', ') + ')' : '') };
}
/** Alle Mails einer Liste (Klartext, gleiche Reihenfolge wie die pseudonymisierte) → Liste der Zuordnungen (oder undefined) */
async function mailsZuFaellen(userId, mails) {
  if (!userId || !Array.isArray(mails) || !mails.length) return [];
  let faelle = [];
  try {
    /* v7190 · auch expose_erhalten und geprueft: die Kennung ordnet eine schon zugeordnete Mail ihrem Fall zu (mailFall filtert für die Zahlen) */
    const x = await deps().query('SELECT id, status, titel, adresse, immometrica_id, inserat_link, kaufpreis, wohnflaeche, daten, ereignisse FROM akquise_pipeline WHERE user_id = $1 AND status = ANY($2) ORDER BY updated_at DESC LIMIT 300', [userId, WARTEND.concat(['expose_erhalten', 'geprueft'])]);
    faelle = x.rows || [];
  } catch (e) { return []; }
  if (!faelle.length) return [];
  return mails.map((m) => mailFallForm(mailFall(m, faelle)));
}

module.exports = { widersprichtFall, FREEMAIL, STATUS, STATUS_WORT, NAECHSTER, WERKZEUG_PIPELINE, WERKZEUGE, RESSOURCE, UI_URI, uiHtml, registrieren, markdown, karte, holen, aendern,
  mailFall, mailFallForm, mailsZuFaellen, WARTEND, kennung, zahlenAus, anfrageEntwurf,
  fallAnlegen, aufgabe, mailEntwurf, hubKann, BEI_ERLEDIGT, _beiErledigt, exposeZuordnen, objektAngelegt, stattFuerAngebote, offeneZahl, adressSchluessel, schl,
  akquise_pipeline, akquise_status_setzen, akquise_verwerfen, akquise_fall_anlegen, _ereignis, _setzeDeps };
