'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/weitere.js — v6000 · DealPilot für Claude: die Lücken der Funktionsmatrix
 *
 * Marcel 03.12.2026, großer Auftrag zum Ausbau des Claude-Connectors, Abschnitt 14 bis 16. Die Funktionsmatrix
 * (Dateien/MCP/FUNKTIONSMATRIX.md) zeigte Bereiche der App ohne eigenes Werkzeug. Hier stehen sie, jedes auf einem
 * VORHANDENEN Lese- bzw. Schreibweg, nichts neu gerechnet:
 *
 *   finanzierung_lesen      Darlehen I und II (Felder d1…, d2…) plus Restschuld, Rate, Zinsbindung aus dem Portfolio-Spiegel
 *   finanzierung_aendern    Darlehensfelder ändern, zweistufig: Vorschau alt → neu, danach bestaetigt:true (schreiben)
 *   bewirtschaftung_lesen   Hausgeld, Grundsteuer, Mietausfall, Verwaltung, Prozentmodus, Rücklage, Leerstand
 *   einheiten_lesen         Mieterliste je Wohnung (_mfh.einheiten) bzw. die eine Einheit am Objekt
 *   sanierung_lesen         Sanierung (san, san_plan je Jahr), 15-%-Grenze, Modernisierung Anlage 2
 *   steuerzeitraeume_lesen  Steuerzeiträume (tax_periods: zvE, Splitting, Kirchensteuer, gültig von bis)
 *   track_record_lesen      gewonnene Objekte (wie die Track-Record-Ansicht, storage.js showTrackRecordView)
 *   vermoegen_lesen         Vermögen & Haushalt (user_settings 'vermoegen'), NUR hinter der Vorschau-Freigabe 'vermoegen'
 *   aufgaben_lesen          Aufgaben des Partners an den Kunden (partnerKunden.meinPartner), Erinnerung Mieterhöhung
 *   duplikate_finden        doppelt angelegte Objekte (gleiche Anschrift), mit Steckbrief und unterscheidet_sich_in
 *   objekt_status_aendern   In Prüfung (Ankauf) / Gewonnen · im Bestand / Verloren, zweistufig wie oben (schreiben)
 *   felder_aendern          ERSETZT das Bot-Werkzeug im Kanal Claude: ein belegtes Feld wird nur nach einer vorher
 *                           gezeigten Rückfrage mit denselben alten und neuen Werten überschrieben (Abschnitt 16)
 *
 * Löschen gibt es nicht. Kein Werkzeug hier kostet Kontingent. Jede Abfrage filtert auf ctx.userId.
 * Die Rückfragen merkt sich DIESES Modul im Speicher (30 Minuten je Nutzer, Objekt und Werkzeug). Nach einem Neustart
 * fragt das Werkzeug eben noch einmal - die sichere Richtung.
 * Registriert über EINE Zeile in services/mcpWerkzeuge.js (registrieren(EIGENE, AUSGELASSEN)).
 * ═══════════════════════════════════════════════════════════════════════════ */
const crypto = require('crypto');
const { query } = require('../../db/pool');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OBJEKT_ID = { type: 'string', description: 'Objekt-UUID (36 Zeichen) aus objekte_liste. Nie erfinden.' };
const RUECKFRAGE_MS = 30 * 60 * 1000;

/* ── Hilfen ───────────────────────────────────────────────────────────── */
function _json(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') return v;
  try { return JSON.parse(v); } catch (e) { return null; }
}
/** Betrag wie in der App gespeichert („180000“, „1599,46“, auch „480.000“). */
function betrag(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[\s€]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/** Prozent („3,5“ oder „3.5“): der Punkt ist hier KEIN Tausender (Falle „Punkt ist kein Tausender“). */
function prozent(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/\s|%/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function _de(n) { return String(n).replace('.', ','); }
function _wahr(v) { return v === true || v === 'true'; }

async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await query('SELECT id, seq_no, created_at, updated_at, data, version FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return null;
  const z = r.rows[0];
  const d = _json(z.data) || {};
  return { id: z.id, seq_no: z.seq_no, created_at: z.created_at, updated_at: z.updated_at, d: d, version: z.version };
}
function _nichtGefunden() { return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste (nur eigene Objekte).' }; }
function _adresse(d) {
  return [d.str, d.hnr].filter(Boolean).join(' ') + (d.plz || d.ort ? ', ' + [d.plz, d.ort].filter(Boolean).join(' ') : '');
}
function _steckbrief(o) {
  try { return require('../telegramDialogService').objektSteckbrief({ id: o.id, seq_no: o.seq_no, created_at: o.created_at, updated_at: o.updated_at, data: o.d }); }
  catch (e) { return { id: o.id, adresse: _adresse(o.d) }; }
}
async function _spiegel(userId) {
  try {
    const sp = await require('../telegramDialogService').portfolioKontext(userId);
    const m = {};
    if (sp && sp.payload && Array.isArray(sp.payload.objekte)) sp.payload.objekte.forEach((o) => { if (o && o.id) m[String(o.id)] = o; });
    return { je: m, stand: sp ? (sp.stand || sp.erfasst_am || null) : null };
  } catch (e) { return { je: {}, stand: null }; }
}
function _nimm(d, felder) {
  const o = {};
  felder.forEach((k) => { const v = d[k]; if (v !== undefined && v !== null && v !== '') o[k] = v; });
  return o;
}

/* Rückfragen (Vorschau → Bestätigung), im Speicher */
const _rueckfragen = new Map();
function _rfSchluessel(userId, werkzeug, id) { return String(userId) + '|' + werkzeug + '|' + String(id || ''); }
function _hash(x) { return crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 32); }
function rueckfrageMerken(userId, werkzeug, id, inhalt) {
  const jetzt = Date.now();
  for (const [k, v] of _rueckfragen) if (jetzt - v.t > RUECKFRAGE_MS) _rueckfragen.delete(k);
  if (_rueckfragen.size > 5000) _rueckfragen.clear();
  _rueckfragen.set(_rfSchluessel(userId, werkzeug, id), { h: _hash(inhalt), t: jetzt });
}
function rueckfragePasst(userId, werkzeug, id, inhalt) {
  const k = _rfSchluessel(userId, werkzeug, id);
  const v = _rueckfragen.get(k);
  if (!v || Date.now() - v.t > RUECKFRAGE_MS) return false;
  return v.h === _hash(inhalt);
}
function rueckfrageVerbrauchen(userId, werkzeug, id) { _rueckfragen.delete(_rfSchluessel(userId, werkzeug, id)); }
/* nur für Prüfer */
function _rueckfrageAltern(ms) { for (const v of _rueckfragen.values()) v.t -= ms; }

/** Schreibt Felder in objects.data, nur wenn die Version noch die der Vorschau ist (sonst nichts). */
async function _schreiben(userId, o, setzen, entfernen) {
  const neu = Object.assign({}, o.d, setzen);
  (entfernen || []).forEach((k) => { delete neu[k]; });
  const r = await query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
    + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version',
    [o.id, userId, JSON.stringify(neu), o.version]);
  return r.rowCount > 0;
}

/* ══ FINANZIERUNG ══════════════════════════════════════════════════════════ */
const DARLEHEN_FELDER = {
  summe_eur: { s: '', art: 'betrag', min: 0, max: 100000000, label: 'Darlehenssumme' },
  zins_pct: { s: 'z', art: 'prozent', min: 0, max: 15, label: 'Sollzins' },
  tilgung_pct: { s: 't', art: 'prozent', min: 0, max: 20, label: 'Anfangstilgung' },
  bindung_jahre: { s: '_bindj', art: 'prozent', min: 0, max: 40, label: 'Zinsbindung (Jahre)' },
  bank: { s: '_inst', art: 'text', label: 'Bank' },
  vertragsnummer: { s: '_vertrag', art: 'text', label: 'Vertragsnummer' },
  vertragsdatum: { s: '_vertragsdatum', art: 'datum', label: 'Vertragsdatum' },
  auszahlung: { s: '_auszahl', art: 'datum', label: 'Auszahlungsdatum' },
  sondertilgung_pct: { s: '_st_pct', art: 'prozent', min: 0, max: 100, label: 'Sondertilgungsrecht' },
  restschuld_laut_bank_eur: { s: '_bank_rs', art: 'betrag', min: 0, max: 100000000, label: 'Restschuld laut Bank' },
  restschuld_stand_am: { s: '_bank_am', art: 'datum', label: 'Stand laut Bank am' },
  rate_laut_bank_eur: { s: '_bank_rate', art: 'betrag', min: 0, max: 1000000, label: 'Rate laut Bank' }
};
/* Bank von Darlehen I heißt bank_inst, bei Darlehen II d2_inst */
function _feldId(nr, key) { if (key === 'bank') return nr === 1 ? 'bank_inst' : 'd2_inst'; return 'd' + nr + DARLEHEN_FELDER[key].s; }

function _darlehen(d, nr) {
  const k = 'd' + nr;
  const summe = betrag(d[k]);
  if (!(summe > 0)) return null;
  return { darlehen: nr === 1 ? 'I' : 'II', art: d[k + '_type'] === 'tilgungsaussetzung' ? 'Tilgungsaussetzungsdarlehen' : 'Annuitätendarlehen',
    verwendung: d[k + '_verwendung'] || null, bank: d[nr === 1 ? 'bank_inst' : 'd2_inst'] || null,
    summe_eur: summe, zins_pct: prozent(d[k + 'z']), tilgung_pct: prozent(d[k + 't']), bindung_jahre: prozent(d[k + '_bindj']),
    anschlusszins_pct: prozent(d[k + '_az']), anschlusstilgung_pct: prozent(d[k + '_at']),
    vertragsnummer: d[k + '_vertrag'] || null, vertragsdatum: d[k + '_vertragsdatum'] || null, auszahlung: d[k + '_auszahl'] || null,
    auszahlungskurs_pct: prozent(d[k + '_kurs']), sondertilgung_pct: prozent(d[k + '_st_pct']), tilgungsfrei_monate: prozent(d[k + '_tf_mon']),
    bereitstellungszins_pct: prozent(d[k + '_bz_satz']), bausparvertrag: d[k + '_bspar'] || undefined,
    laut_bank: (d[k + '_bank_rs'] || d[k + '_bank_rate']) ? { restschuld_eur: betrag(d[k + '_bank_rs']), rate_eur: betrag(d[k + '_bank_rate']),
      stand_am: d[k + '_bank_am'] || null, zinsbindung_bis: d[k + '_bind_bis'] || null } : undefined };
}

async function finanzierung_lesen(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const d = o.d;
  const liste = [_darlehen(d, 1), _darlehen(d, 2)].filter(Boolean);
  const weitere = _json(d._darlehen_weitere) || _json(d.darlehen_weitere);
  const sp = await _spiegel(ctx.userId);
  const s = sp.je[String(o.id)] || null;
  const kp = betrag(d.kp), ek = betrag(d.ek);
  return { ok: true, objekt: _steckbrief(o), kaufpreis_eur: kp, eigenkapital_eur: ek,
    darlehen: liste, anzahl_darlehen: liste.length,
    weitere_darlehen: Array.isArray(weitere) && weitere.length ? weitere.slice(0, 10) : undefined,
    gerechnet: s ? { restschuld_eur: s.restschuld_eur != null ? Number(s.restschuld_eur) : null,
      zins_eur_jahr: s.zins_eur_jahr != null ? Number(s.zins_eur_jahr) : null, tilgung_eur_jahr: s.tilgung_eur_jahr != null ? Number(s.tilgung_eur_jahr) : null,
      zinsbindung_bis: s.zinsbindung_bis || null, dscr: s.dscr != null ? Number(s.dscr) : null, stand: sp.stand } : null,
    hinweis: 'Darlehen so, wie sie am Objekt eingetragen sind. "gerechnet" stammt aus dem letzten Portfolio-Stand der App (Stand nennen), '
      + 'fehlt er, die Restschuld nicht selbst rechnen, sondern portfolio_lesen bzw. bank_uebersicht nehmen. '
      + 'Ändern mit finanzierung_aendern (zeigt alt und neu, speichert erst nach Bestätigung). Keine Finanzierungsberatung.'
      + (liste.length ? '' : ' Am Objekt ist kein Darlehen eingetragen.') };
}

function _wertPruefen(def, roh) {
  if (def.art === 'text') { const t = String(roh == null ? '' : roh).trim(); return t.length <= 120 ? { ok: true, w: t } : { ok: false, grund: 'höchstens 120 Zeichen' }; }
  if (def.art === 'datum') {
    const t = String(roh == null ? '' : roh).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) || /^\d{2}\.\d{2}\.\d{4}$/.test(t)) return { ok: true, w: t };
    return { ok: false, grund: 'Datum als JJJJ-MM-TT oder TT.MM.JJJJ' };
  }
  const n = def.art === 'betrag' ? betrag(roh) : prozent(roh);
  if (n == null) return { ok: false, grund: 'keine Zahl' };
  if (n < def.min || n > def.max) return { ok: false, grund: 'außerhalb ' + def.min + ' bis ' + def.max };
  return { ok: true, w: _de(Math.round(n * 10000) / 10000) };
}

async function finanzierung_aendern(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const nr = Number(a.darlehen || 1);
  if (nr !== 1 && nr !== 2) return { ok: false, hinweis: 'darlehen ist 1 (Darlehen I) oder 2 (Darlehen II).' };
  const aend = a.aenderungen && typeof a.aenderungen === 'object' ? a.aenderungen : {};
  const setzen = {}, plan = [], abgewiesen = [];
  Object.keys(aend).forEach((key) => {
    const def = DARLEHEN_FELDER[key];
    if (!def) { abgewiesen.push({ feld: key, grund: 'unbekannt. Möglich: ' + Object.keys(DARLEHEN_FELDER).join(', ') }); return; }
    const p = _wertPruefen(def, aend[key]);
    if (!p.ok) { abgewiesen.push({ feld: key, grund: p.grund }); return; }
    const fid = _feldId(nr, key);
    const alt = o.d[fid] == null || o.d[fid] === '' ? null : o.d[fid];
    if (String(alt) === String(p.w)) return;
    setzen[fid] = p.w;
    plan.push({ feld: key, bezeichnung: def.label + (nr === 1 ? ' (Darlehen I)' : ' (Darlehen II)'), steht_auf: alt, soll_werden: p.w });
  });
  if (abgewiesen.length) return { ok: false, abgewiesen: abgewiesen, hinweis: 'Nichts gespeichert. Frag den Nutzer nach gültigen Werten.' };
  if (!plan.length) return { ok: false, hinweis: 'Keine Änderung: die Werte stehen schon so am Objekt. Nichts gespeichert.' };
  const inhalt = { setzen: setzen, version: o.version };
  if (!(a.bestaetigt === true && rueckfragePasst(ctx.userId, 'finanzierung_aendern', o.id, inhalt))) {
    rueckfrageMerken(ctx.userId, 'finanzierung_aendern', o.id, inhalt);
    return { ok: false, rueckfrage: true, vorschau: plan, objekt: _steckbrief(o),
      hinweis: 'NICHTS gespeichert. Zeige dem Nutzer je Feld den alten und den neuen Wert (vorschau) und frage, ob so geändert werden soll. '
        + 'Erst nach seinem ausdrücklichen Ja dasselbe Werkzeug mit denselben Angaben und bestaetigt:true aufrufen (gilt 30 Minuten).' };
  }
  const ok = await _schreiben(ctx.userId, o, setzen);
  rueckfrageVerbrauchen(ctx.userId, 'finanzierung_aendern', o.id);
  if (!ok) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts gespeichert. Neu lesen und noch einmal fragen.' };
  return { ok: true, geaendert: plan, hinweis: 'Gespeichert. Kennzahlen und Score rechnet DealPilot beim nächsten Öffnen des Objekts neu.' };
}

/* ══ BEWIRTSCHAFTUNG ═══════════════════════════════════════════════════════ */
const BWK = [['hg_ul', 'Hausgeld umlagefähig / Jahr', 'betrag'], ['hg_nul', 'Hausgeld nicht umlagefähig / Jahr', 'betrag'],
  ['weg_r', 'WEG-Rücklage / Jahr', 'betrag'], ['grundsteuer', 'Grundsteuer / Jahr', 'betrag'], ['mietausfall', 'Kalkulatorischer Mietausfall / Jahr', 'betrag'],
  ['nul_sonst', 'Sonderverwaltung bzw. sonstige nicht umlagefähige Kosten / Jahr', 'betrag'], ['umlagef', 'Umlagefähige Kosten / Monat', 'betrag'],
  ['nk_vorauszahlung', 'Nebenkosten-Vorauszahlung / Monat', 'betrag'], ['bwk_ul_pct', 'Umlagefähig (% der Nettokaltmiete)', 'prozent'],
  ['bwk_nul_pct', 'Nicht umlagefähig (% der Nettokaltmiete)', 'prozent'], ['bwk_kp_pct', 'Bewirtschaftung gesamt (% vom Kaufpreis)', 'prozent'],
  ['leerstand', 'Leerstand p.a.', 'prozent']];
async function bewirtschaftung_lesen(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const d = o.d;
  const posten = [];
  BWK.forEach(([k, label, art]) => { const v = art === 'betrag' ? betrag(d[k]) : prozent(d[k]); if (v != null) posten.push({ feld: k, bezeichnung: label, wert: v, einheit: art === 'betrag' ? 'EUR' : '%' }); });
  const hgPos = _json(d._hg_positionen) || _json(d.hg_positionen);
  return { ok: true, objekt: _steckbrief(o), modus: d._bwk_mode === 'percent' ? 'Prozent der Kaltmiete' : 'Einzelposten',
    nettokaltmiete_monat_eur: betrag(d.nkm), posten: posten,
    hausgeld_positionen: Array.isArray(hgPos) && hgPos.length ? hgPos.slice(0, 60) : undefined,
    fehlt: posten.length ? undefined : 'Am Objekt ist keine Bewirtschaftung eingetragen. Ohne nicht umlagefähige Kosten gibt es keinen Deal-Score.',
    hinweis: 'Bewirtschaftung, wie sie am Objekt eingetragen ist (Reiter Bewirtschaftung). Die Wirkung auf Cashflow und Score liefert objekt_kennzahlen. '
      + 'Ändern mit felder_aendern (Feld-Ids aus "feld").' };
}

/* ══ EINHEITEN / MIETERLISTE ═══════════════════════════════════════════════ */
async function einheiten_lesen(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const d = o.d;
  const mfh = _json(d._mfh);
  const E = mfh && Array.isArray(mfh.einheiten) ? mfh.einheiten.filter(Boolean) : [];
  let einheiten;
  if (E.length) {
    einheiten = E.slice(0, 200).map((e, i) => Object.assign({ einheit: (e.art === 'gewerbe' ? 'Gewerbe ' : 'Whg. ') + (e.nr || (i + 1)),
      art: e.art || 'wohnung', lage: e.lage || null, wohnflaeche_m2: betrag(e.wfl), zimmer: betrag(e.zimmer),
      status: e.status === 'leer' ? 'leer' : 'vermietet', kaltmiete_ist_eur: betrag(e.ist), soll_miete_eur: betrag(e.soll), soll_ab: e.soll_ab || null,
      stellplatz_miete_eur: betrag(e.stellplatz_miete), kueche_miete_eur: betrag(e.kueche_miete) },
      _nimm(e, ['mv_mieter', 'mv_art', 'mv_beginn', 'mv_befristet_bis', 'mv_kuendigungsverzicht_bis', 'mv_letzte_erhoehung', 'mv_naechste_anpassung', 'nk_vorauszahlung'])));
  } else {
    einheiten = [Object.assign({ einheit: 'Objekt', art: d.objart || null, wohnflaeche_m2: betrag(d.wfl), zimmer: betrag(d.zimmer),
      kaltmiete_ist_eur: betrag(d.nkm), stellplatz_miete_eur: betrag(d.stellplatz_miete_monat) },
      _nimm(d, ['mv_mieter', 'mv_art', 'mv_beginn', 'mv_befristet_bis', 'mv_kuendigungsverzicht_bis', 'mv_letzte_erhoehung', 'mv_naechste_anpassung', 'nk_vorauszahlung']))];
  }
  const summe = (k) => Math.round(einheiten.reduce((s, x) => s + (x[k] || 0), 0) * 100) / 100;
  return { ok: true, objekt: _steckbrief(o), anzahl: einheiten.length,
    leer: einheiten.filter((x) => x.status === 'leer').length || undefined,
    summen: { wohnflaeche_m2: summe('wohnflaeche_m2'), kaltmiete_ist_eur_monat: summe('kaltmiete_ist_eur') },
    einheiten: einheiten,
    hinweis: 'Mieterliste aus dem Reiter Miete. Mieternamen stehen als Platzhalter. Mietverlauf und Mieterhöhungen aus ViVi liefert vivi_einheiten, '
      + 'Spielraum für Erhöhungen portfolio_potenzial bzw. potenzial_lesen, Vertragsdetails mit Freigabe dokument_lesen.' };
}

/* ══ SANIERUNG ═════════════════════════════════════════════════════════════ */
const MOD = [['mod_dach', 'Dach'], ['mod_fenster', 'Fenster / Außentüren'], ['mod_leitungen', 'Technik / Leitungen'], ['mod_heizung', 'Heizung'],
  ['mod_aussenwand', 'Außenwände'], ['mod_baeder', 'Bad / Sanitär'], ['mod_innenausbau', 'Innenwände'], ['mod_grundriss', 'Grundriss']];
async function sanierung_lesen(ctx, a) {
  const o = await _objekt(ctx.userId, (a || {}).id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const d = o.d;
  const plan = (_json(d.san_plan) || []).filter((x) => x && typeof x === 'object').slice(0, 100).map((x) => ({
    bezeichnung: x.bez || null, jahr: x.jahr || null, monat: x.monat || undefined, betrag_eur: betrag(x.betrag),
    art: x.art === 'herstellung' ? 'Herstellung' : (x.art === 'wirtschaftsgut' ? 'eigenes Wirtschaftsgut' : 'Erhaltung'),
    verteilung_jahre: x.vert && x.vert !== 'auto' ? Number(x.vert) : undefined, nutzungsdauer_jahre: x.nd || undefined }));
  const kp = betrag(d.kp), geb = prozent(d.geb_ant), san = betrag(d.san);
  const mod = MOD.map(([k, l]) => ({ gewerk: l, stand: d[k] || null })).filter((x) => x.stand);
  return { ok: true, objekt: _steckbrief(o),
    sanierung_beim_kauf_eur: san, ausgefuehrt_am: d.san_ausgefuehrt || null, ausweis: d.san_ust || null,
    steuerlich_verteilt: _wahr(d.san_tax_active) ? (d.san_tax_years || 'ja') : undefined,
    wert_nach_sanierung_eur: betrag(d.wert_soll),
    spaetere_massnahmen: plan.length ? plan : undefined,
    grenze_15_prozent: kp && geb ? { gebaeudeanteil_eur: Math.round(kp * geb / 100), grenze_eur_netto: Math.round(kp * geb / 100 * 0.15),
      hinweis: '15 % der Gebäude-Anschaffungskosten netto in den ersten drei Jahren (§ 6 Abs. 1 Nr. 1a EStG). Die genaue Prüfung macht der Reiter Steuer.' } : undefined,
    modernisierung: { jahr: d.modernis || null, punkte: d.mod_punkte || null, gewerke: mod },
    hinweis: 'Sanierung aus den Reitern Investition und Objekt. Beträge wie eingetragen (Ausweis siehe "ausweis"). Steuerliche Wirkung liefert steuer_je_jahr. '
      + 'Keine Steuerberatung.' };
}

/* ══ STEUERZEITRÄUME ═══════════════════════════════════════════════════════ */
async function steuerzeitraeume_lesen(ctx) {
  const r = await query('SELECT valid_from, valid_to, zve, reason, note, splitting, kirchensteuer, updated_at FROM tax_periods WHERE user_id = $1 ORDER BY valid_from DESC LIMIT 50', [ctx.userId]);
  const datum = (t) => (t ? new Date(t).toISOString().slice(0, 10) : null);
  return { ok: true, anzahl: r.rowCount,
    zeitraeume: r.rows.map((z) => ({ gueltig_von: datum(z.valid_from), gueltig_bis: datum(z.valid_to), zve_eur: betrag(z.zve),
      splitting: z.splitting === true, kirchensteuer: z.kirchensteuer === true, grund: z.reason || null, notiz: z.note || null, geaendert_am: datum(z.updated_at) })),
    hinweis: r.rowCount ? 'Steuerzeiträume des Nutzers (zu versteuerndes Einkommen ohne die Immobilien, Splitting, Kirchensteuer). Sie bestimmen den Grenzsteuersatz '
      + 'der Steuerrechnung. Geändert werden sie in DealPilot im Reiter Steuer. Keine Steuerberatung.'
      : 'Es ist kein Steuerzeitraum hinterlegt. Die Steuerrechnung nimmt dann die Angaben aus den Einstellungen. Anlegen in DealPilot, Reiter Steuer.' };
}

/* ══ TRACK RECORD ══════════════════════════════════════════════════════════ */
async function track_record_lesen(ctx) {
  const r = await query('SELECT id, seq_no, created_at, updated_at, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY seq_no NULLS LAST, created_at', [ctx.userId]);
  const sp = await _spiegel(ctx.userId);
  const liste = [];
  r.rows.forEach((z) => {
    const d = _json(z.data) || {};
    if (!_wahr(d._deal_won) || _wahr(d._deal_lost)) return;
    const s = sp.je[String(z.id)] || {};
    const o = { id: z.id, seq_no: z.seq_no, created_at: z.created_at, updated_at: z.updated_at, d: d };
    liste.push(Object.assign(_steckbrief(o), { kaufdatum: d.kaufdat || null, gewonnen_am: d._deal_won_at ? String(d._deal_won_at).slice(0, 10) : null,
      einheiten: betrag(d.einheiten), miete_kalt_eur_jahr: s.miete_kalt_eur_jahr != null ? Number(s.miete_kalt_eur_jahr) : (betrag(d.nkm) ? betrag(d.nkm) * 12 : null),
      darlehen_eur: s.darlehen_eur != null ? Number(s.darlehen_eur) : null, restschuld_eur: s.restschuld_eur != null ? Number(s.restschuld_eur) : null }));
  });
  const sum = (k) => liste.reduce((x, o) => x + (Number(o[k]) || 0), 0);
  return { ok: true, anzahl: liste.length,
    summen: { kaufpreis_eur: sum('kaufpreis_eur'), wohnflaeche_m2: sum('wohnflaeche_m2'), miete_kalt_eur_jahr: Math.round(sum('miete_kalt_eur_jahr')) },
    objekte: liste, stand_spiegel: sp.stand,
    hinweis: liste.length ? 'Track Record: alle gewonnenen Objekte (wie die Ansicht Track Record der App). Als PDF: pdf_erstellen mit art "trackrecord".'
      : 'Noch kein Objekt als gewonnen markiert. Der Track Record zeigt nur gewonnene Objekte.' };
}

/* ══ VERMÖGEN & HAUSHALT (Vorschau-Funktion) ═══════════════════════════════ */
async function vermoegen_lesen(ctx) {
  let frei = false;
  try { frei = await require('../vorschau').darf({ id: ctx.userId }, 'vermoegen'); } catch (e) { frei = false; }
  if (!frei) return { ok: false, gesperrt: 'vorschau', hinweis: 'Vermögen & Haushalt ist für dieses Konto noch nicht freigegeben (Vorschau). Sag das so, ohne Details, und nenne keine Zahlen.' };
  const r = await query('SELECT wert, updated_at FROM user_settings WHERE user_id = $1 AND schluessel = $2', [ctx.userId, 'vermoegen']);
  const v = r.rowCount ? (_json(r.rows[0].wert) || {}) : {};
  const posten = (Array.isArray(v.posten) ? v.posten : []).filter((p) => p && typeof p === 'object');
  const haushalt = (Array.isArray(v.haushalt) ? v.haushalt : []).filter((p) => p && typeof p === 'object');
  if (!posten.length && !haushalt.length) return { ok: true, leer: true, hinweis: 'Es ist noch keine Vermögensaufstellung angelegt (Seitenleiste › Vermögen & Haushalt).' };
  const S = { bank: 0, depot: 0, sonstiges: 0, schulden: 0, einnahmen: 0, ausgaben: 0 };
  posten.forEach((p) => { const b = betrag(p.betrag) || 0; if (p.art === 'schuld') S.schulden += b; else if (S[p.kat] != null) S[p.kat] += b; else S.sonstiges += b; });
  haushalt.forEach((p) => { const b = betrag(p.betrag) || 0; if (p.art === 'aus') S.ausgaben += b; else S.einnahmen += b; });
  const r2 = (n) => Math.round(n * 100) / 100;
  return { ok: true, stand: r.rows[0].updated_at,
    vermoegen: posten.filter((p) => p.art !== 'schuld').map((p) => ({ kategorie: p.kat || null, bezeichnung: p.name || null, betrag_eur: betrag(p.betrag) })),
    verbindlichkeiten_ausser_immobilien: posten.filter((p) => p.art === 'schuld').map((p) => ({ kategorie: p.kat || null, bezeichnung: p.name || null, betrag_eur: betrag(p.betrag) })),
    haushalt_monat: haushalt.map((p) => ({ art: p.art === 'aus' ? 'Ausgabe' : 'Einnahme', kategorie: p.kat || null, bezeichnung: p.name || null, betrag_eur: betrag(p.betrag) })),
    summen: { liquide_eur: r2(S.bank + S.depot), sonstiges_eur: r2(S.sonstiges), schulden_ohne_immobilien_eur: r2(S.schulden),
      einnahmen_monat_eur: r2(S.einnahmen), ausgaben_monat_eur: r2(S.ausgaben), ueberschuss_monat_eur: r2(S.einnahmen - S.ausgaben) },
    gespeicherte_staende: Array.isArray(v.staende) ? v.staende.length : 0,
    hinweis: 'Vermögen & Haushalt, wie der Nutzer es eingetragen hat. Immobilienwerte und Restschulden stehen NICHT hier, sondern in portfolio_lesen. '
      + 'Nichts schätzen oder ergänzen. Keine Anlage- oder Steuerberatung.' };
}

/* ══ AUFGABEN ══════════════════════════════════════════════════════════════ */
async function aufgaben_lesen(ctx) {
  let mp = null;
  try { mp = await require('../partnerKunden').meinPartner(ctx.userId); } catch (e) { mp = null; }
  let erinnerung = null;
  try { erinnerung = await require('../mieterhoehungErinnerung').stand(ctx.userId); } catch (e) { erinnerung = null; }
  const datum = (t) => (t ? new Date(t).toISOString().slice(0, 10) : null);
  const aufg = mp && Array.isArray(mp.aufgaben) ? mp.aufgaben : [];
  return { ok: true,
    partner: mp && mp.verbunden ? { name: mp.verbunden.partner_name || null, verbunden_am: datum(mp.verbunden.verbunden_am) } : null,
    aufgaben_vom_partner: aufg.slice(0, 60).map((x) => ({ titel: x.titel, text: x.text || null, art: x.art, steuerjahr: x.steuerjahr || null,
      faellig_am: datum(x.faellig_am), status: x.status, anmerkungen_offen: x.anmerkungen_offen || 0 })),
    offene_anfragen_von_partnern: mp && Array.isArray(mp.anfragen) ? mp.anfragen.length : 0,
    erinnerung_mieterhoehung: erinnerung ? !!erinnerung.mieterhoehung : null,
    hinweis: 'Aufgaben, die ein verbundener Partner (z. B. Steuerberater, Makler) dem Nutzer gestellt hat, und offene Verbindungsanfragen. '
      + 'Bearbeitet werden sie in DealPilot unter Mein Partner. Eigene To-dos je Objekt (Zinsbindung, Mieterhöhung, WEG, Fristen) liefert portfolio_todos.' };
}

/* ══ DUPLIKATE ═════════════════════════════════════════════════════════════ */
function _norm(s) {
  return String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/str(\.|asse|aße)?\b/g, 'str').replace(/[^a-z0-9]/g, '');
}
async function duplikate_finden(ctx) {
  const r = await query('SELECT id, seq_no, created_at, updated_at, data FROM objects WHERE user_id = $1 AND kunden_freigabe_id IS NULL ORDER BY created_at', [ctx.userId]);
  const gruppen = new Map();
  r.rows.forEach((z) => {
    const d = _json(z.data) || {};
    if (!d.str) return;
    const k = _norm(d.str) + '|' + _norm(d.hnr) + '|' + _norm(d.plz || d.ort);
    if (!gruppen.has(k)) gruppen.set(k, []);
    gruppen.get(k).push({ id: z.id, seq_no: z.seq_no, created_at: z.created_at, updated_at: z.updated_at, d: d });
  });
  const dlg = require('../telegramDialogService');
  const aus = [];
  for (const g of gruppen.values()) {
    if (g.length < 2) continue;
    const liste = g.map(_steckbrief);
    try { dlg.unterschiedeSetzen(liste); } catch (e) { /* ohne Unterschiede */ }
    aus.push({ adresse: liste[0].adresse, anzahl: liste.length, objekte: liste });
  }
  return { ok: true, geprueft: r.rowCount, gruppen: aus.length, doppelte: aus,
    hinweis: aus.length ? 'Objekte mit gleicher Anschrift. Je Objekt Objektnummer, Status, angelegt am und unterscheidet_sich_in nennen. '
      + 'Gelöscht wird hier nichts: wer eines nicht mehr braucht, setzt es mit objekt_status_aendern auf Verloren oder löscht es selbst in DealPilot.'
      : 'Keine doppelt angelegten Objekte gefunden (gleiche Straße, Hausnummer und PLZ).' };
}

/* ══ OBJEKTSTATUS ══════════════════════════════════════════════════════════ */
const STATUS = { ankauf: 'In Prüfung (Ankauf)', bestand: 'Gewonnen · im Bestand', verloren: 'Verloren' };
function _statusVon(d) { return _wahr(d._deal_lost) ? 'verloren' : (_wahr(d._deal_won) ? 'bestand' : 'ankauf'); }
async function objekt_status_aendern(ctx, a) {
  a = a || {};
  const ziel = String(a.status || '').toLowerCase();
  if (!STATUS[ziel]) return { ok: false, hinweis: 'status ist ankauf (In Prüfung), bestand (Gewonnen · im Bestand) oder verloren.' };
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return _nichtGefunden();
  ctx.merkeObjekt(o.id);
  const ist = _statusVon(o.d);
  if (ist === ziel) return { ok: false, hinweis: 'Das Objekt steht schon auf ' + STATUS[ziel] + '. Nichts geändert.' };
  const inhalt = { ziel: ziel, version: o.version };
  if (!(a.bestaetigt === true && rueckfragePasst(ctx.userId, 'objekt_status_aendern', o.id, inhalt))) {
    rueckfrageMerken(ctx.userId, 'objekt_status_aendern', o.id, inhalt);
    return { ok: false, rueckfrage: true, objekt: _steckbrief(o), steht_auf: STATUS[ist], soll_werden: STATUS[ziel],
      folgen: ziel === 'bestand' ? 'Das Objekt erscheint im Track Record, im Bankexport und in der Steuer-Checkliste.'
        : (ist === 'bestand' ? 'Das Objekt fällt aus Track Record und Bestand heraus. Ein festgeschriebener Ankauf-Stand bleibt erhalten und ruht.' : undefined),
      hinweis: 'NICHTS geändert. Nenne Objektnummer, Adresse, alten und neuen Status und frage den Nutzer. Erst nach seinem ausdrücklichen Ja '
        + 'dasselbe Werkzeug mit bestaetigt:true aufrufen (gilt 30 Minuten).' };
  }
  const setzen = { _deal_won: ziel === 'bestand', _deal_lost: ziel === 'verloren' };
  const entfernen = [];
  if (ziel === 'bestand') {
    setzen._deal_won_at = new Date().toISOString();
    if (!(o.d._ankauf && o.d._ankauf.daten) && o.d._ankauf_ruhend && o.d._ankauf_ruhend.daten) { setzen._ankauf = o.d._ankauf_ruhend; entfernen.push('_ankauf_ruhend'); }
  } else {
    setzen._deal_won_at = '';
    /* wie storage.js (v2164): der Ankauf-Stand ruht, gelöscht wird nichts */
    if (o.d._ankauf && o.d._ankauf.daten) { setzen._ankauf_ruhend = o.d._ankauf; entfernen.push('_ankauf'); }
  }
  const ok = await _schreiben(ctx.userId, o, setzen, entfernen);
  rueckfrageVerbrauchen(ctx.userId, 'objekt_status_aendern', o.id);
  if (!ok) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts geändert. Neu lesen und noch einmal fragen.' };
  return { ok: true, objekt_id: o.id, vorher: STATUS[ist], nachher: STATUS[ziel],
    hinweis: 'Status geändert.' + (ziel === 'bestand' && !(o.d._ankauf && o.d._ankauf.daten) && !(o.d._ankauf_ruhend && o.d._ankauf_ruhend.daten)
      ? ' Den Ankauf-Stand für Soll und Ist schreibt der Nutzer in DealPilot beim Nutzen- und Lastenwechsel fest.' : '') };
}

/* ══ felder_aendern MIT SCHUTZ VOR ÜBERSCHREIBEN (Abschnitt 16) ═════════════
   Das Bot-Werkzeug überschreibt ein belegtes Feld, sobald bestaetigt:true kommt - auch beim ERSTEN Aufruf. In Claude
   kann das Modell bestaetigt:true sofort setzen, ohne dass der Nutzer alt und neu gesehen hat. Hier gilt: bestaetigt
   wirkt nur, wenn vorher genau diese Rückfrage (dieselben Felder, alten und neuen Werte, dasselbe Objekt) gezeigt wurde. */
async function felder_aendern(ctx, a) {
  /* v6020 · Die Bot-Fassung schrieb LEERE Felder schon beim ersten Aufruf (ohne Rückfrage). Jetzt: ohne bestaetigt wird nur
     geprüft (ctx.nurPruefen, agentWerkzeuge.felder_aendern), nie geschrieben, und die Rückfrage nennt ALLE Felder: die neu
     gesetzten und die belegten mit altem und neuem Wert. Geschrieben wird nur, wenn genau diese Rückfrage (dieselben Felder,
     Werte und alten Werte, 30 Minuten) gezeigt wurde, und dann mit genau den geprüften Feldern (keine zweite Freitext-Auslese).
     Das Tor davor (services/mcp/bestaetigung.js, Einmal-Token) ruft dieses Werkzeug für die Vorschau ohne bestaetigt. */
  const bot = require('../agentWerkzeuge').finde('felder_aendern');
  a = Object.assign({}, a || {});
  const wollte = a.bestaetigt === true;
  delete a.bestaetigt; delete a.bestaetigung;
  /* v6070 · Herkunftsvermerk je Feld (aus feld_vorschlag, services/mcp/vorschlaege.js), gespeichert in _dp_herkunft */
  const herkunftRoh = a.herkunft && typeof a.herkunft === 'object' && !Array.isArray(a.herkunft) ? a.herkunft : null;
  delete a.herkunft;
  ctx.nurPruefen = true;
  let probe;
  try { probe = await bot.fn(ctx, a); } finally { delete ctx.nurPruefen; }
  if (!(probe && probe.nur_geprueft)) return probe;   /* Objekt fehlt, Auswahl unklar, keine bekannten Felder */
  const schl = String(probe.objekt_id);
  const herkunft = herkunftAus(herkunftRoh, probe.setzen);
  const inhalt = { setzen: Object.keys(probe.setzen).sort().map((k) => [k, String(probe.setzen[k])]),
    belegt: probe.bereits_belegt.map((x) => [x.feld, String(x.steht_auf), String(x.soll_werden)]),
    herkunft: herkunft ? Object.keys(herkunft).sort().map((k) => [k, herkunft[k]]) : [] };
  if (wollte && rueckfragePasst(ctx.userId, 'felder_aendern', schl, inhalt)) {
    rueckfrageVerbrauchen(ctx.userId, 'felder_aendern', schl);
    const r = await bot.fn(ctx, { id: probe.objekt_id, felder: probe.setzen, bestaetigt: true });
    if (r && r.ok === true && herkunft) {
      try { r.herkunft_gespeichert = await herkunftSchreiben(ctx.userId, probe.objekt_id, herkunft); } catch (e) { r.herkunft_gespeichert = false; }
    }
    return r;
  }
  rueckfrageMerken(ctx.userId, 'felder_aendern', schl, inhalt);
  const belegtSet = new Set(probe.bereits_belegt.map((x) => x.feld));
  return { ok: false, rueckfrage: true, nicht_ausgefuehrt: true, objekt_id: probe.objekt_id, setzen: probe.setzen,
    neu_gesetzt: Object.keys(probe.setzen).filter((k) => !belegtSet.has(k)).map((k) => ({ feld: k, soll_werden: probe.setzen[k],
      herkunft: herkunft && herkunft[k] ? herkunft[k] : undefined })),
    bereits_belegt: probe.bereits_belegt.length ? probe.bereits_belegt.map((x) => herkunft && herkunft[x.feld] ? Object.assign({}, x, { herkunft: herkunft[x.feld] }) : x) : undefined,
    herkunft: herkunft || undefined,
    unbekannte_felder: probe.unbekannte_felder,
    aufteilung_hinweis: probe.aufteilung_hinweis,   /* v7570 */
    hinweis: 'NICHTS gespeichert. Nenne dem Nutzer die Felder, die gesetzt werden (neu_gesetzt), und bei belegten je Feld den ALTEN (steht_auf) '
      + 'und den NEUEN Wert (soll_werden), und frage, ob gespeichert werden soll. Erst nach seinem ausdrücklichen Ja speichern (gilt 30 Minuten).' };
}

/* v6070 · Herkunft nur für Felder, die auch gesetzt werden, als kurzer Text (wie voice-import.js _herkunftMerken, 120 Zeichen) */
function herkunftAus(h, setzen) {
  if (!h || !setzen) return null;
  const o = {};
  Object.keys(h).forEach((k) => {
    if (k.charAt(0) === '_' || !Object.prototype.hasOwnProperty.call(setzen, k)) return;
    const t = String(h[k] == null ? '' : h[k]).replace(/\s+/g, ' ').trim().slice(0, 160);
    if (t) o[k] = t;
  });
  return Object.keys(o).length ? o : null;
}
/** Ergänzt _dp_herkunft am Objekt (JSON-Text wie im Formular, vorhandene Einträge anderer Felder bleiben). */
async function herkunftSchreiben(userId, id, herkunft) {
  const r = await query('SELECT data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r.rowCount) return false;
  const d = _json(r.rows[0].data) || {};
  const alt = _json(d._dp_herkunft);
  const neu = Object.assign({}, alt && typeof alt === 'object' && !Array.isArray(alt) ? alt : {}, herkunft);
  const u = await query("UPDATE objects SET data = jsonb_set(data, '{_dp_herkunft}', to_jsonb($3::text)), updated_at = now() "
    + 'WHERE id = $1 AND user_id = $2 AND kunden_freigabe_id IS NULL', [id, userId, JSON.stringify(neu)]);
  return u.rowCount > 0;
}

/* ── Katalog ─────────────────────────────────────────────────────────── */
const NUR_ID = { type: 'object', properties: { id: OBJEKT_ID }, required: ['id'], additionalProperties: false };
const LEER = { type: 'object', properties: {}, additionalProperties: false };
const LESEN = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const SCHREIBT = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };
const WERKZEUGE = [
  { name: 'finanzierung_lesen', stufe: 'lesen', fn: finanzierung_lesen, titel: 'Finanzierung lesen', annotations: LESEN,
    beschreibung: 'Die Darlehen EINES Objekts (Darlehen I und II): Bank, Art, Summe, Sollzins, Tilgung, Zinsbindung, Anschlusszins, Vertragsnummer, '
      + 'Auszahlung, Sondertilgung, Stand laut Bank, dazu Kaufpreis, Eigenkapital und die gerechnete Restschuld, Zins und Tilgung im Jahr. '
      + 'Wann nehmen: „wie ist Objekt X finanziert?“, „welcher Zins, welche Bindung?“. Wann nicht: Darlehen ALLER Objekte (bank_uebersicht), '
      + 'Summen über den Bestand (portfolio_lesen), Darlehen laut ViVi (vivi_darlehen). Kostet nichts.',
    parameter: NUR_ID },
  { name: 'finanzierung_aendern', stufe: 'schreiben', fn: finanzierung_aendern, titel: 'Finanzierung ändern', annotations: SCHREIBT,
    beschreibung: 'Ändert die Darlehensangaben EINES Objekts (Summe, Zins, Tilgung, Bindung, Bank, Vertragsnummer, Vertragsdatum, Auszahlung, '
      + 'Sondertilgung, Restschuld und Rate laut Bank). Zweistufig: der erste Aufruf speichert NICHTS und liefert je Feld alt und neu, erst nach dem Ja '
      + 'des Nutzers derselbe Aufruf mit bestaetigt:true. Wann nehmen: der Nutzer nennt neue Darlehenswerte und will sie speichern. '
      + 'Wann nicht: nur durchrechnen ohne Speichern (was_waere_wenn), Vorgaben für künftige Objekte (vorgaben_setzen).',
    parameter: { type: 'object', properties: { id: OBJEKT_ID,
      darlehen: { type: 'integer', enum: [1, 2], description: '1 = Darlehen I (Vorgabe), 2 = Darlehen II' },
      aenderungen: { type: 'object', description: 'Nur die Werte, die der Nutzer genannt hat. Prozent als Zahl (3.8), Beträge in Euro, Datum JJJJ-MM-TT.',
        properties: Object.fromEntries(Object.keys(DARLEHEN_FELDER).map((k) => [k, { type: ['number', 'string'], description: DARLEHEN_FELDER[k].label }])),
        additionalProperties: false } },
      required: ['id', 'aenderungen'], additionalProperties: false } },
  { name: 'bewirtschaftung_lesen', stufe: 'lesen', fn: bewirtschaftung_lesen, titel: 'Bewirtschaftung lesen', annotations: LESEN,
    beschreibung: 'Die Bewirtschaftungskosten EINES Objekts aus dem Reiter Bewirtschaftung: Hausgeld umlagefähig und nicht umlagefähig, WEG-Rücklage, '
      + 'Grundsteuer, Mietausfall, Sonderverwaltung, Nebenkosten-Vorauszahlung, Prozentmodus, Leerstand, Hausgeld-Positionen. '
      + 'Wann nehmen: „wie hoch ist das Hausgeld?“, „welche Kosten trage ich selbst?“. Wann nicht: Wirkung auf Cashflow und Score (objekt_kennzahlen), '
      + 'Rücklage und Beschlüsse der WEG aus Unterlagen (objekt_unterlagen). Kostet nichts.',
    parameter: NUR_ID },
  { name: 'einheiten_lesen', stufe: 'lesen', fn: einheiten_lesen, titel: 'Mieterliste und Einheiten', annotations: LESEN,
    beschreibung: 'Die Mieterliste EINES Objekts aus dem Reiter Miete: je Wohnung bzw. Gewerbe Lage, Fläche, Zimmer, vermietet oder leer, Ist-Kaltmiete, '
      + 'Soll-Miete, Stellplatz, Küche, Mietbeginn, Vertragsart, Befristung, letzte Erhöhung, dazu Summen. Mieter als Platzhalter. '
      + 'Wann nehmen: „welche Wohnung steht leer?“, „zeig mir die Mieterliste“, „wie viel Miete bringt Wohnung 3?“. Wann nicht: Daten aus ViVi '
      + '(vivi_einheiten), Erhöhungsspielraum (portfolio_potenzial). Kostet nichts.',
    parameter: NUR_ID },
  { name: 'sanierung_lesen', stufe: 'lesen', fn: sanierung_lesen, titel: 'Sanierung lesen', annotations: LESEN,
    beschreibung: 'Sanierung und Modernisierung EINES Objekts: Sanierungskosten beim Kauf, spätere Maßnahmen je Jahr mit Art (Erhaltung, Herstellung, '
      + 'eigenes Wirtschaftsgut), die 15-%-Grenze der anschaffungsnahen Kosten als Betrag, Modernisierungsjahr und Gewerke nach Anlage 2. '
      + 'Wann nehmen: „was ist an Sanierung geplant?“, „wie viel darf ich in drei Jahren ausgeben?“. Wann nicht: Steuerwirkung je Jahr '
      + '(steuer_je_jahr), Wertzuwachs durch Maßnahmen (potenzial_lesen). Keine Steuerberatung. Kostet nichts.',
    parameter: NUR_ID },
  { name: 'steuerzeitraeume_lesen', stufe: 'lesen', fn: steuerzeitraeume_lesen, titel: 'Steuerzeiträume lesen', annotations: LESEN,
    beschreibung: 'Die Steuerzeiträume des Nutzers (zu versteuerndes Einkommen ohne Immobilien, Splitting, Kirchensteuer, gültig von bis), mit denen '
      + 'DealPilot den Grenzsteuersatz rechnet. Wann nehmen: „mit welchem Einkommen rechnet DealPilot?“, „warum ist die Steuer so hoch?“. '
      + 'Wann nicht: Steuerwerte eines Objekts (steuer_je_jahr), fehlende Unterlagen für die Erklärung (steuer_checkliste). Kostet nichts.',
    parameter: LEER },
  { name: 'track_record_lesen', stufe: 'lesen', fn: track_record_lesen, titel: 'Track Record lesen', annotations: LESEN,
    beschreibung: 'Der Track Record: alle gewonnenen Objekte mit Objektnummer, Adresse, Kaufdatum, Kaufpreis, Fläche, Einheiten, Miete, Darlehen und '
      + 'Restschuld, dazu Summen. Wann nehmen: „was habe ich bisher gekauft?“, „Track Record für die Bank“. Wann nicht: als PDF (pdf_erstellen '
      + 'art trackrecord), Kennzahlen des ganzen Bestands (portfolio_lesen). Kostet nichts.',
    parameter: LEER },
  { name: 'vermoegen_lesen', stufe: 'lesen', fn: vermoegen_lesen, titel: 'Vermögen und Haushalt lesen', annotations: LESEN,
    beschreibung: 'Vermögen & Haushalt des Nutzers (Konten, Depot, Sonstiges, Verbindlichkeiten außer Immobilien, Einnahmen und Ausgaben im Monat), nur '
      + 'wenn die Funktion für das Konto freigegeben ist. Wann nehmen: „wie viel liquides Vermögen habe ich eingetragen?“, „was bleibt im Monat übrig?“. '
      + 'Wann nicht: Immobilienwerte und Restschulden (portfolio_lesen). Kostet nichts.',
    parameter: LEER },
  { name: 'aufgaben_lesen', stufe: 'lesen', fn: aufgaben_lesen, titel: 'Aufgaben lesen', annotations: LESEN,
    beschreibung: 'Aufgaben, die ein verbundener Partner (Steuerberater, Makler, Berater) dem Nutzer in DealPilot gestellt hat, mit Fälligkeit und Status, '
      + 'offene Verbindungsanfragen und ob die Erinnerung vor Mieterhöhungen an ist. Wann nehmen: „was will mein Steuerberater noch von mir?“, '
      + '„habe ich offene Aufgaben?“. Wann nicht: eigene To-dos je Objekt wie Zinsbindung, Mieterhöhung, WEG (portfolio_todos). Kostet nichts.',
    parameter: LEER },
  { name: 'duplikate_finden', stufe: 'lesen', fn: duplikate_finden, titel: 'Doppelte Objekte finden', annotations: LESEN,
    beschreibung: 'Findet Objekte, die mit gleicher Anschrift mehrfach angelegt sind, je mit Objektnummer, Status, angelegt am und worin sie sich unterscheiden. '
      + 'Wann nehmen: „habe ich Objekte doppelt?“, vor dem Anlegen eines Objekts mit bekannter Adresse, bei einer Rückfrage wegen gleicher Adresse. '
      + 'Wann nicht: um ein Objekt zu löschen (gibt es hier nicht) oder für die Objektliste (objekte_liste). Löscht nichts. Kostet nichts.',
    parameter: LEER },
  { name: 'objekt_status_aendern', stufe: 'schreiben', fn: objekt_status_aendern, titel: 'Objektstatus ändern', annotations: SCHREIBT,
    beschreibung: 'Setzt den Status EINES Objekts: ankauf (In Prüfung), bestand (Gewonnen · im Bestand) oder verloren. Zweistufig: der erste Aufruf ändert '
      + 'NICHTS und nennt alten und neuen Status mit den Folgen, erst nach dem Ja des Nutzers derselbe Aufruf mit bestaetigt:true. '
      + 'Wann nehmen: „ich habe den Zuschlag bekommen“, „das Objekt ist raus, setz es auf verloren“. Wann nicht: Löschen (gibt es hier nicht).',
    parameter: { type: 'object', properties: { id: OBJEKT_ID,
      status: { type: 'string', enum: ['ankauf', 'bestand', 'verloren'], description: 'Neuer Status, nur wie vom Nutzer gesagt' } },
      required: ['id', 'status'], additionalProperties: false } }
];

/* Ersatz für das Bot-Werkzeug felder_aendern (Schema und Beschreibung wie dort, plus Schutz) */
function _felderAendernEintrag() {
  const b = require('../agentWerkzeuge').finde('felder_aendern');
  return { name: 'felder_aendern', stufe: 'schreiben', fn: felder_aendern, titel: 'Felder ändern', annotations: SCHREIBT,
    beschreibung: 'Ändert Felder an EINEM Objekt (Feld-Ids aus feld_katalog oder der Satz des Nutzers in beschreibung). Prüft Auswahlwerte. Leere Felder '
      + 'werden gesetzt, BELEGTE nie still überschrieben: dann kommt eine Rückfrage mit altem und neuem Wert, und erst nach dem Ja des Nutzers wirkt '
      + 'derselbe Aufruf mit bestaetigt:true. Auch den Haken „In Wohnungseigentum aufgeteilt“ beim Mehrfamilienhaus mit erfassten Einheiten '
      + '(mfh_aufgeteilt true/false) und die Kosten der Aufteilung (mfh_aufteilungskosten in Euro, leer = Vorbelegung 1.800 € je Wohnung), '
      + 'danach den Wert nach Aufteilung mit potenzial_lesen. Wann nehmen: der Nutzer will Daten am Objekt speichern. Wann nicht: nur durchrechnen (was_waere_wenn), '
      + 'Darlehen (finanzierung_aendern), Status (objekt_status_aendern).',
    parameter: (function () {
      const p = JSON.parse(JSON.stringify(b.parameter));
      p.properties = p.properties || {};
      /* v6070 · Herkunftsvermerk je Feld, nur aus naechster_aufruf von feld_vorschlag (services/mcp/vorschlaege.js) */
      p.properties.herkunft = { type: 'object', description: 'Nur aus naechster_aufruf von feld_vorschlag übernehmen: Feld-Id zu Herkunftsvermerk '
        + '(wird am Objekt als Herkunft des Werts gespeichert). Nie selbst erfinden.', additionalProperties: { type: 'string', maxLength: 160 } };
      return p;
    })() };
}

/** EINE Zeile in mcpWerkzeuge.js: hängt die Werkzeuge an und ersetzt felder_aendern. */
function registrieren(EIGENE, AUSGELASSEN) {
  WERKZEUGE.forEach((w) => { if (!EIGENE.some((e) => e.name === w.name)) EIGENE.push(w); });
  if (!EIGENE.some((e) => e.name === 'felder_aendern')) EIGENE.push(_felderAendernEintrag());
  AUSGELASSEN.felder_aendern = 'mcp/weitere.js: felder_aendern mit Schutz vor Überschreiben (Rückfrage alt und neu vor bestaetigt)';
}

module.exports = { WERKZEUGE, registrieren, betrag, prozent, STATUS, DARLEHEN_FELDER, rueckfragePasst, rueckfrageMerken, _rueckfrageAltern, _norm, herkunftAus, herkunftSchreiben };
