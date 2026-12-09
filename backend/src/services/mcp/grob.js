'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * v7120 · Akquise-Ablauf im Connector: Grobeinschätzung mehrerer Anzeigen, Vormerken, Gegenprüfung Anzeige gegen Exposé
 *
 * Marcel 08.12.2026 (Demo Dateien/Demos/akquise-ablauf-2026-12-08, „ja ist cool … dann umsetzen“), nachgeschärft am selben Tag:
 *   · Grobeinschätzung: je Anzeige Score, Stufe, Urteil und Zielkaufpreis. KEINE Offerte („Offerte ERST nach dem Exposé“).
 *   · „Spannend, anfragen“ merkt den Fall in der Pipeline vor. Angefragt (Status angeschrieben) heißt er erst, wenn die Anfrage
 *     wirklich raus ist: der Nutzer schickt sie selbst, oder Claude mit der Chrome-Erweiterung nach seinem ausdrücklichen Ja.
 *     „Nicht spannend“ verwirft (entschieden, verwerfen), nichts wird gelöscht.
 *   · Gegenprüfung, sobald das Exposé da ist: Tabelle Anzeige gegen Exposé (neu, geändert), Score vorher und nachher, die
 *     Kaufpreisofferte aus offerte.js auf den Werten des Exposés.
 *   · Ohne Straße: Lage wie die App (v1999) am Ortskern der Gemeinde, sichtbar mit dem Satz „Lage angenommen: Ortskern von <Ort>.
 *     Grobeinschätzung, genauer mit der Anschrift.“ Gemessen 08.12.: der Score des Quick-Checks rechnet ohne Koordinaten, die Lage
 *     geht nur über die Lageklasse ein, und die nimmt die App ohne Angabe aus dem Lageprofil (Standard, sonst B, v3081). Genau so hier.
 *
 * Rechnung: derselbe Weg wie quickcheck_auswertung (js/qc-auswertung.js, gespiegelt). Fehlt der Anzeige das Hausgeld bzw. die
 * Bewirtschaftung, schätzt sie dieselbe Reihenfolge wie der Quick-Check der App (rechenkerne.bewirtschaftungWieQuickCheck: bwk-profil.js,
 * hausgeld-engine.js, mit den Vorgaben des Kontos). Fehlt die Miete, nimmt sie mietannahme.js an (wie akquise_expose). Beides steht
 * als Annahme an der Karte. Was dann noch fehlt, steht als fehlend da, ohne Score.
 *
 * Quellen der Anzeigen: Treffer der Suchaufträge (pipeline_ids), Angebote einer Suche aus den letzten 24 Stunden (suche_id und
 * angebot_ids, ohne neuen Abruf) und Angaben, die Claude aus einem Link oder Text des Nutzers liest (angebote). Kein Portal wird von
 * DealPilot abgerufen oder angeschrieben.
 * ═══════════════════════════════════════════════════════════════════════════ */
const path = require('path');
const fs = require('fs');

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  qc: () => require('./quickcheck'),
  profil: (uid) => require('../flowProfil').lesen(uid),
  bwkProfil: async (uid) => {
    const r = await require('../../db/pool').query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'bwk_profil'", [uid]);
    let w = r.rowCount ? r.rows[0].wert : null; if (typeof w === 'string') { try { w = JSON.parse(w); } catch (e) { w = null; } }
    return w && typeof w === 'object' ? w : null;
  },
  bewirtschaftung: (o, p) => require('../rechenkerne').bewirtschaftungWieQuickCheck(o, p),
  mieteAnnehmen: () => require('./mietannahme').eingeschaltet(),
  mieteBestimmen: (ctx, qa, QCM) => require('./mietannahme').bestimmen(ctx, qa, null, QCM),
  cacheAngebot: (uid, s, a) => require('./immometrica').cacheAngebot(uid, s, a),
  mapToDp: (raw) => require('../immometricaMapping').mapToDp(raw),
  pipeline: () => require('./pipeline'),
  jetzt: () => Date.now()
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) {
  if (!d) { _deps = null; return; }
  const o = Object.create(STANDARD);
  Object.keys(d).forEach((k) => Object.defineProperty(o, k, { value: d[k], enumerable: true }));
  _deps = o;
}

const MAX_ANZEIGEN = 10;
const ARTEN = ['ETW', 'EFH', 'ZFH', 'MFH', 'DHH', 'RH', 'WGH', 'GRUNDSTUECK'];
const GEMEINSAM = ['eigenkapital', 'beleihung', 'zins', 'tilgung', 'lageklasse', 'zustand', 'leerstand_prozent', 'kaufnebenkosten_prozent', 'makler_prozent',
  'nicht_umlagefaehig_prozent'];
function _z(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[^\d,.-]/g, '');
  const n = Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s));
  return Number.isFinite(n) ? n : null;
}
function _t(v, n) { return v == null ? null : String(v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 200) || null; }
/** Kundentext ohne Gedankenstrich und Semikolon (Marcel, Kundentext-Regel) */
function sauber(s) { return s == null ? s : String(s).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, ', ').replace(/,\s*,/g, ','); }
function eu(n) { return n == null ? null : Math.round(n).toLocaleString('de-DE') + ' €'; }
function art(v) { const s = String(v || '').toUpperCase().trim(); return ARTEN.indexOf(s) >= 0 ? s : null; }

/** Ortskern-Satz (Entscheidung 4): nur ohne Straße, nur mit Ort */
function ortskernSatz(a) {
  if (a && String(a.strasse || '').trim()) return null;
  const wo = String((a && a.ort) || '').trim();
  if (!wo) return null;
  /* v7140 · Marcel 09.12.2026: nennt die Anzeige ein Stadtgebiet („32049 Herford (Innenstadt)“), gilt das Stadtgebiet, sonst der Ortskern */
  const teil = String((a && a.ortsteil) || '').trim();
  return (teil ? 'Lage angenommen: Stadtgebiet ' + teil + ' in ' + wo : 'Lage angenommen: Ortskern von ' + wo) + '. Grobeinschätzung, genauer mit der Anschrift.';
}

/** Anzeige in eine einheitliche Form (Angaben aus Claude, Pipeline-Zeile oder ImmoMetrica-Angebot) */
/** Vorgaben (GEMEINSAM) aus einer gespeicherten Grobeinschätzung: nur bekannte Schlüssel, nur Zahlen bzw. kurze Wörter */
function _angaben(x) {
  if (!x || typeof x !== 'object') return null;
  const o = {};
  GEMEINSAM.forEach((k) => { const v = x[k]; if (typeof v === 'number' && isFinite(v)) o[k] = v; else if (typeof v === 'string' && v.length <= 20) o[k] = v; });
  return Object.keys(o).length ? o : null;
}
function anzeigeAus(x) {
  x = x || {};
  const a = {
    titel: _t(x.titel, 160), link: /^https:\/\//.test(String(x.link || '')) ? String(x.link).slice(0, 1000) : null,
    kaufpreis: _z(x.kaufpreis), wohnflaeche: _z(x.wohnflaeche), nettokaltmiete_monat: _z(x.nettokaltmiete_monat),
    plz: /^\d{5}$/.test(String(x.plz || '').trim()) ? String(x.plz).trim() : null, ort: _t(String(x.ort || '').replace(/\s*\([^)]*\)\s*$/, ''), 80),
    zimmer: _z(x.zimmer),
    ortsteil: _t(x.ortsteil, 80) || ((/\(([^)]+)\)\s*$/.exec(String(x.ort || '')) || [])[1] ? _t(/\(([^)]+)\)\s*$/.exec(String(x.ort))[1], 80) : null),
    strasse: _t(x.strasse, 120), hausnummer: _t(x.hausnummer, 12), objektart: art(x.objektart),
    baujahr: _z(x.baujahr) > 1700 ? Math.round(_z(x.baujahr)) : null, einheiten: _z(x.einheiten) > 0 ? Math.round(_z(x.einheiten)) : null,
    hausgeld_monat: _z(x.hausgeld_monat) > 0 ? _z(x.hausgeld_monat) : null,
    makler_prozent: _z(x.makler_prozent) != null && _z(x.makler_prozent) >= 0 && _z(x.makler_prozent) < 15 ? _z(x.makler_prozent) : null,
    energieklasse: _t(x.energieklasse, 4), grundstueck_m2: _z(x.grundstueck_m2) > 0 ? _z(x.grundstueck_m2) : null,
    immometrica_id: x.immometrica_id ? String(x.immometrica_id).slice(0, 40) : null, suche_id: x.suche_id ? String(x.suche_id).slice(0, 40) : null,
    pipeline_id: x.pipeline_id ? String(x.pipeline_id).slice(0, 40) : null
  };
  Object.keys(a).forEach((k) => { if (a[k] == null || a[k] === '') delete a[k]; });
  return a;
}
/** Anschrift einer Pipeline-Zeile „Straße 1, 32052 Herford“ bzw. „32052 Herford“ → { strasse, hausnummer, plz, ort } */
function adresseZerlegen(s) {
  const o = {}; s = String(s || '').trim();
  const m = /(\d{5})\s+([^,]+)$/.exec(s);
  if (m) { o.plz = m[1]; o.ort = m[2].trim(); }
  const vor = m ? s.slice(0, m.index).replace(/,\s*$/, '').trim() : '';
  const h = /^(.*?)\s+(\d+\s*[a-zA-Z]?)$/.exec(vor);
  if (h) { o.strasse = h[1].trim(); o.hausnummer = h[2].replace(/\s+/g, ''); } else if (vor && /\D/.test(vor)) o.strasse = vor;
  return o;
}
function _ausDp(dp, raw) {
  return { kaufpreis: dp.kp, wohnflaeche: dp.wfl, nettokaltmiete_monat: dp.nkm, plz: dp.plz, ort: dp.ort, ortsteil: dp._ortsteil, zimmer: dp.zimmer, strasse: dp.str, hausnummer: dp.hnr, objektart: dp.objart,
    baujahr: dp.baujahr, einheiten: dp.einheiten, grundstueck_m2: dp.gsfl,
    hausgeld_monat: raw && raw.maintenance != null ? raw.maintenance : undefined };
}

/* ── Rechnung je Anzeige ───────────────────────────────────────────────── */
/**
 * Eine Anzeige einschätzen. g = gemeinsame Angaben, kontext = { profil, bwk }. opt.mitOfferte (Gegenprüfung) nimmt die Offerte mit.
 * → { gerechnet, score, stufe{wort,versal,farbe}, urteil{wort,verdict}, zielkaufpreis{betrag,grenze,nachlass_eur,nachlass_pct}, annahmen[], fehlt[], ortskern,
 *     eingaben (die gerechneten Werte), offerte? }
 */
async function einschaetzen(ctx, an, g, kontext, opt) {
  const d = deps(), QCM = d.qc();
  const annahmen = [], qa = {};
  ['kaufpreis', 'nettokaltmiete_monat', 'wohnflaeche', 'plz', 'ort', 'strasse', 'hausnummer', 'objektart', 'baujahr', 'einheiten', 'hausgeld_monat', 'makler_prozent']
    .forEach((k) => { if (an[k] != null) qa[k] = an[k]; });
  if (qa.objektart) { const t = (QCM.ARTEN || []).find((x) => x.toUpperCase() === qa.objektart); if (t) qa.objektart = t; else delete qa.objektart; }
  GEMEINSAM.forEach((k) => { if (g && g[k] != null && g[k] !== '') qa[k] = g[k]; });
  /* Lageklasse: eigene Angabe, sonst Standard des Lageprofils, sonst B (wie der Quick-Check der App, v3081) */
  if (!qa.lageklasse) {
    const lp = kontext.profil && kontext.profil.lage;
    const s = lp && lp.standard ? String(lp.standard).toUpperCase().charAt(0) : '';
    qa.lageklasse = ['A', 'B', 'C'].indexOf(s) >= 0 ? s : 'B';
    annahmen.push('Lageklasse ' + qa.lageklasse + (s ? ' aus deinem Lageprofil' : ' (Vorgabe ohne eigenes Lageprofil)'));
  }
  const ok = ortskernSatz(Object.assign({}, qa, { ortsteil: an.ortsteil }));   /* v7140 · Stadtgebiet aus der Anzeige */
  /* Bewirtschaftung bzw. Hausgeld und Anteil nicht umlagefähig wie die App */
  let hgGeschaetzt = false;
  if (!(qa.hausgeld_monat > 0) || qa.nicht_umlagefaehig_prozent == null) {
    let b = null;
    try { b = qa.wohnflaeche > 0 ? d.bewirtschaftung({ objart: qa.objektart || '', wfl: qa.wohnflaeche, baujahr: qa.baujahr, einheiten: qa.einheiten, hg_monat: qa.hausgeld_monat }, kontext.bwk) : null; }
    catch (e) { b = null; }
    if (b && !(qa.hausgeld_monat > 0) && b.hg_monat > 0) { qa.hausgeld_monat = b.hg_monat; hgGeschaetzt = true; if (b.hg_text) annahmen.push(sauber(b.hg_text)); }
    if (b && qa.nicht_umlagefaehig_prozent == null && b.nul_pct != null) {
      qa.nicht_umlagefaehig_prozent = b.nul_pct;
      annahmen.push('nicht umlagefähig ' + String(b.nul_pct).replace('.', ',') + ' %' + (b.nul_text ? ': ' + sauber(b.nul_text) : ''));
    }
  }
  /* Miete: Annahme wie akquise_expose (mietannahme.js), immer gekennzeichnet */
  let mieteA = null;
  if (!(qa.nettokaltmiete_monat > 0) && d.mieteAnnehmen()) {
    let r = null;
    try { r = await d.mieteBestimmen(ctx, qa, QCM); } catch (e) { r = null; }
    if (r && r.angenommen && r.eur_monat > 0) { mieteA = r; qa.nettokaltmiete_monat = r.eur_monat; if (r.hinweis) annahmen.push(sauber(r.hinweis)); }
  }
  const aus = { gerechnet: false, annahmen: annahmen, ortskern: ok || undefined, hausgeld_geschaetzt: hgGeschaetzt || undefined,
    miete_angenommen: mieteA ? true : undefined, eingaben: qa };
  const fehlt = QCM.pflichtPruefen(qa);
  if (fehlt.length) { aus.fehlt = fehlt.map((f) => f.feld); aus.fragen = fehlt.map((f) => f.frage); return aus; }
  let qc = null;
  try { qc = await QCM.quickcheck_auswertung(ctx, qa, { mieteAngenommen: mieteA || undefined }); } catch (e) { qc = { ok: false, hinweis: 'Der Quick-Check ließ sich gerade nicht rechnen.' }; }
  if (!qc || qc.ok !== true) {
    aus.fehlt = qc && qc.fehlt ? qc.fehlt : []; aus.fragen = qc && qc.fragen ? qc.fragen : []; aus.hinweis = qc && qc.hinweis ? sauber(qc.hinweis) : undefined;
    return aus;
  }
  const s = qc.ersteinschaetzung || {}, v = qc.verhandlung || {}, z = v.zielkaufpreis && v.zielkaufpreis.stufe1;
  aus.gerechnet = true;
  aus.score = s.score != null ? Math.round(s.score) : null;
  aus.stufe = s.stufe || null;
  aus.urteil = v.urteil ? { wort: sauber(v.urteil.wort), verdict: v.urteil.verdict, ampel: v.urteil.ampel || s.ampel } : { wort: sauber(s.ueberschrift), verdict: s.urteil, ampel: s.ampel };
  if (z && z.betrag > 0) {
    const n = qa.kaufpreis - z.betrag;
    aus.zielkaufpreis = { betrag: Math.round(z.betrag), grenze: sauber(z.grenze || ''), nachlass_eur: n > 0 ? Math.round(n) : 0,
      nachlass_pct: n > 0 && qa.kaufpreis > 0 ? Math.round(n / qa.kaufpreis * 1000) / 10 : 0 };
  }
  const k = qc.kennzahlen || {};
  aus.kennzahlen = { bruttorendite_pct: k.bruttorendite_pct, cashflow_monat: k.cashflow_monat, dscr: k.dscr, kaufpreisfaktor: k.kaufpreisfaktor };
  if (opt && opt.mitOfferte) {
    aus.offerte = v.offerte ? { preis: Math.round(v.offerte.preis), nachlass_eur: v.offerte.nachlass_eur != null ? Math.round(v.offerte.nachlass_eur) : undefined,
      begruendung: (v.offerte.begruendung || []).map(sauber), betreff: v.offerte.betreff, text: v.offerte.text } : null;
    aus.offerte_grund = v.offerte ? undefined : sauber(v.offerte_grund || (v.preis_passt ? 'Der Preis passt, keine Offerte nötig.' : 'Keine Offerte.'));
  }
  return aus;
}

async function _kontext(ctx) {
  const d = deps();
  let profil = null, bwk = null;
  try { profil = await d.profil(ctx.userId); } catch (e) { profil = null; }
  try { bwk = await d.bwkProfil(ctx.userId); } catch (e) { bwk = null; }
  return { profil: profil, bwk: bwk };
}

/* ── Werkzeug akquise_grobeinschaetzung ────────────────────────────────── */
async function akquise_grobeinschaetzung(ctx, a) {
  a = a || {};
  const d = deps(), P = d.pipeline();
  const liste = [];
  (Array.isArray(a.angebote) ? a.angebote : []).forEach((x) => liste.push({ quelle: 'angabe', an: anzeigeAus(x) }));
  const pids = Array.isArray(a.pipeline_ids) ? a.pipeline_ids.slice(0, MAX_ANZEIGEN) : [];
  for (const id of pids) {
    const r = await P.holen(ctx.userId, id);
    if (!r) { liste.push({ quelle: 'pipeline', fehler: 'Akquise-Fall ' + String(id).slice(0, 40) + ' nicht gefunden (nur eigene Fälle).' }); continue; }
    let roh = Object.assign({ titel: r.titel, link: r.inserat_link, kaufpreis: r.kaufpreis, wohnflaeche: r.wohnflaeche, nettokaltmiete_monat: r.kaltmiete_monat,
      immometrica_id: r.immometrica_id, suche_id: r.suche_id, pipeline_id: r.id }, adresseZerlegen(r.adresse));
    if (r.immometrica_id && r.suche_id) {
      try { const c = await d.cacheAngebot(ctx.userId, r.suche_id, r.immometrica_id); if (c && c.raw) roh = Object.assign({}, _ausDp(d.mapToDp(c.raw), c.raw), roh, { kaufpreis: r.kaufpreis || undefined }); }
      catch (e) { /* ohne Cache nur die Zeile */ }
    }
    liste.push({ quelle: 'pipeline', an: anzeigeAus(roh), status: r.status });
  }
  if (a.suche_id && Array.isArray(a.angebot_ids)) {
    for (const aid of a.angebot_ids.slice(0, MAX_ANZEIGEN)) {
      let c = null;
      try { c = await d.cacheAngebot(ctx.userId, a.suche_id, aid); } catch (e) { c = null; }
      if (!c || !c.raw) { liste.push({ quelle: 'suche', fehler: 'Angebot ' + String(aid).slice(0, 40) + ' ist in den letzten 24 Stunden nicht abgerufen worden. Erst immometrica_angebote mit Rückfrage zum Kontingent.' }); continue; }
      const dp = d.mapToDp(c.raw);
      liste.push({ quelle: 'suche', an: anzeigeAus(Object.assign(_ausDp(dp, c.raw), { titel: c.raw.title || null, link: dp._expose || null, immometrica_id: c.raw.id, suche_id: a.suche_id })) });
    }
  }
  if (!liste.length) return { ok: false, art: 'grob', hinweis: 'Keine Anzeige angegeben. angebote (Angaben aus Links oder Texten), pipeline_ids (Treffer der Suchaufträge) oder suche_id mit angebot_ids angeben.' };
  if (liste.length > MAX_ANZEIGEN) return { ok: false, art: 'grob', hinweis: 'Höchstens ' + MAX_ANZEIGEN + ' Anzeigen auf einmal. Bitte aufteilen.' };

  /* schon in der Pipeline? (Inserat oder ImmoMetrica-Angebot) */
  const kontext = await _kontext(ctx);
  const karten = [];
  let n = 0;
  for (const x of liste) {
    n++;
    if (x.fehler) { karten.push({ nr: n, quelle: x.quelle, gerechnet: false, fehler: x.fehler }); continue; }
    const an = x.an;
    if (!an.pipeline_id && (an.immometrica_id || an.link)) {
      try {
        const q = await d.query('SELECT id, status FROM akquise_pipeline WHERE user_id = $1 AND ((immometrica_id IS NOT NULL AND immometrica_id = $2) OR (inserat_link IS NOT NULL AND inserat_link = $3)) LIMIT 1',
          [ctx.userId, an.immometrica_id || '', an.link || '']);
        if (q.rowCount) { an.pipeline_id = q.rows[0].id; x.status = q.rows[0].status; }
      } catch (e) { /* ohne Abgleich */ }
    }
    const e = await einschaetzen(ctx, an, a.angaben || {}, kontext, { mitOfferte: false });
    const adresse = [[an.strasse, an.hausnummer].filter(Boolean).join(' '), [an.plz, an.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const k = { nr: n, quelle: x.quelle, titel: an.titel || adresse || 'Anzeige ' + n, adresse: adresse || undefined, link: an.link || undefined,
      kaufpreis_eur: an.kaufpreis, wohnflaeche_m2: an.wohnflaeche, nettokaltmiete_monat_eur: e.eingaben.nettokaltmiete_monat,
      objektart: an.objektart, baujahr: an.baujahr,
      gerechnet: e.gerechnet, score: e.score, stufe: e.stufe || undefined, urteil: e.urteil || undefined, zielkaufpreis: e.zielkaufpreis || undefined,
      kennzahlen: e.kennzahlen || undefined, ortskern: e.ortskern, annahmen: e.annahmen.length ? e.annahmen : undefined,
      hausgeld_geschaetzt: e.hausgeld_geschaetzt || undefined, miete_angenommen: e.miete_angenommen || undefined,
      fehlt: e.fehlt && e.fehlt.length ? e.fehlt : undefined, fragen: e.fragen && e.fragen.length ? e.fragen : undefined,
      pipeline_id: an.pipeline_id, pipeline_status: x.status || undefined,
      pipeline_wort: x.status ? (P.STATUS_WORT[x.status] || x.status) : undefined };
    /* Vormerken: die Anzeige geht unverändert mit (akquise_vormerken speichert sie als Stand der Anzeige für die Gegenprüfung) */
    const grob = { score: e.score, stufe: e.stufe ? e.stufe.wort : null, urteil: e.urteil ? e.urteil.wort : null, zielkaufpreis: e.zielkaufpreis ? e.zielkaufpreis.betrag : null,
      ortskern: !!e.ortskern, hausgeld_geschaetzt: !!e.hausgeld_geschaetzt, miete_angenommen: !!e.miete_angenommen };
    /* Vorgaben des Nutzers (Zins, Tilgung, Eigenkapital …) gehen mit, damit die Gegenprüfung auf derselben Grundlage rechnet */
    const ang = {}; GEMEINSAM.forEach((y) => { const v = (a.angaben || {})[y]; if (v != null && v !== '') ang[y] = v; });
    if (Object.keys(ang).length) grob.angaben = ang;
    const basis = Object.assign({}, an); delete basis.pipeline_id;
    k.vormerken = {
      anfragen: { name: 'akquise_vormerken', arguments: an.pipeline_id ? { wahl: 'anfragen', pipeline_id: an.pipeline_id, grob: grob, anzeige: basis } : { wahl: 'anfragen', anzeige: basis, grob: grob } },
      verwerfen: { name: 'akquise_vormerken', arguments: an.pipeline_id ? { wahl: 'verwerfen', pipeline_id: an.pipeline_id, grob: grob } : { wahl: 'verwerfen', anzeige: basis, grob: grob } } };
    if (x.status === 'entschieden') delete k.vormerken;
    Object.keys(k).forEach((y) => { if (k[y] === undefined || k[y] === null) delete k[y]; });
    karten.push(k);
  }
  const gerechnet = karten.filter((k) => k.gerechnet);
  return { ok: true, art: 'grob', version: 'v7120', anzahl: karten.length, gerechnet: gerechnet.length, karten: karten,
    hinweis: 'Grobeinschätzung mit den Angaben der Anzeigen und den Vorgaben des Nutzers, kostenlos, nichts gespeichert. Je Karte Score, Stufe, Urteil und '
      + 'Zielkaufpreis, keine Offerte (die kommt erst mit dem Exposé in der Gegenprüfung). Annahmen und Ortskern stehen an der Karte. '
      + 'Zum Vormerken je Karte vormerken.anfragen bzw. vormerken.verwerfen (akquise_vormerken, mit Rückfrage). Die Anfrage beim Anbieter schickt der Nutzer selbst, '
      + 'oder du mit der Chrome-Erweiterung: Nachricht zeigen, ausdrückliches Ja abwarten, senden, danach akquise_vormerken mit angefragt true.' };
}

/* ── Werkzeug akquise_vormerken (schreibt, Rückfrage) ─────────────────── */
async function akquise_vormerken(ctx, a) {
  a = a || {};
  const d = deps(), P = d.pipeline();
  const wahl = a.wahl === 'verwerfen' ? 'verwerfen' : (a.wahl === 'anfragen' ? 'anfragen' : null);
  if (!wahl) return { ok: false, bestaetigbar: false, hinweis: 'wahl anfragen oder verwerfen angeben.' };
  const an = anzeigeAus(a.anzeige || {});
  const grob = a.grob && typeof a.grob === 'object' ? {
    score: _z(a.grob.score), stufe: _t(a.grob.stufe, 30), urteil: _t(a.grob.urteil, 160), zielkaufpreis: _z(a.grob.zielkaufpreis),
    ortskern: a.grob.ortskern === true, hausgeld_geschaetzt: a.grob.hausgeld_geschaetzt === true, miete_angenommen: a.grob.miete_angenommen === true,
    angaben: _angaben(a.grob.angaben) } : null;
  if (grob && !grob.angaben) delete grob.angaben;
  const angefragt = a.angefragt === true && wahl === 'anfragen';
  let r = null;
  if (a.pipeline_id) {
    r = await P.holen(ctx.userId, a.pipeline_id);
    if (!r) return { ok: false, bestaetigbar: false, hinweis: 'Akquise-Fall nicht gefunden (nur eigene Fälle).' };
    if (r.status === 'entschieden' && wahl === 'anfragen') return { ok: false, bestaetigbar: false, hinweis: 'Der Fall ist schon entschieden. Wieder öffnen mit akquise_status_setzen (Status geprueft).' };
  } else if (!an.kaufpreis && !an.titel && !an.link) return { ok: false, bestaetigbar: false, hinweis: 'anzeige mit mindestens Titel, Link oder Kaufpreis angeben (aus akquise_grobeinschaetzung).' };
  const adresse = [[an.strasse, an.hausnummer].filter(Boolean).join(' '), [an.plz, an.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const name = (r && (r.titel || r.adresse)) || an.titel || adresse || 'Anzeige';
  const ziel = wahl === 'verwerfen' ? 'entschieden' : (angefragt ? 'angeschrieben' : (r ? r.status : 'treffer'));
  const frage = wahl === 'verwerfen' ? 'Soll ' + name + ' als nicht spannend verworfen werden? Nichts wird gelöscht.'
    : angefragt ? 'Soll ' + name + ' in der Pipeline auf Angefragt gesetzt werden?' : 'Soll ' + name + ' in der Pipeline vorgemerkt werden (Anfrage beim Anbieter noch offen)?';
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: true, wahl: wahl, fall: r ? P.karte(r, ctx, false) : undefined,
      wuerde: { titel: name, status: P.STATUS_WORT[ziel] === 'Angeschrieben' ? 'Angefragt' : (P.STATUS_WORT[ziel] || ziel), kaufpreis_eur: an.kaufpreis || (r ? _z(r.kaufpreis) : null) },
      bestaetigungsfrage: frage };
  }
  const daten = {};
  if (grob) daten.grob = Object.assign({ am: new Date(d.jetzt()).toISOString() }, grob);
  if (a.anzeige) daten.anzeige = an;
  if (wahl === 'verwerfen') daten.verworfen_grund = 'Nicht spannend (Grobeinschätzung)';
  const evText = wahl === 'verwerfen' ? 'Nicht spannend, verworfen' + (grob && grob.score != null ? ' (Grobeinschätzung Score ' + grob.score + ')' : '')
    : (angefragt ? 'Beim Anbieter angefragt, Exposé erbeten' : 'Spannend, vorgemerkt') + (grob && grob.score != null ? ' (Grobeinschätzung Score ' + grob.score + (grob.stufe ? ' ' + grob.stufe : '') + ')' : '');
  let z;
  if (r) {
    const felder = { daten: daten };
    if (wahl === 'verwerfen') { felder.status = 'entschieden'; felder.entscheidung = 'verwerfen'; }
    else if (angefragt && (r.status === 'treffer')) felder.status = 'angeschrieben';
    if (grob && r.score == null && grob.score != null) { felder.score = grob.score; felder.stufe = grob.stufe; felder.urteil = grob.urteil; }
    z = await P.aendern(ctx.userId, r.id, felder, P._ereignis(wahl === 'verwerfen' ? 'status' : 'vorgemerkt', evText, { kanal: ctx.kanal || undefined }));
  } else {
    const kp = an.kaufpreis, nkm = an.nettokaltmiete_monat;
    const x = await P.fallAnlegen(ctx.userId, { quelle: an.immometrica_id ? 'immometrica' : 'manuell', status: wahl === 'verwerfen' ? 'treffer' : (angefragt ? 'angeschrieben' : 'treffer'),
      titel: an.titel || adresse || 'Anzeige', adresse: adresse || null, adresse_schluessel: P.adressSchluessel(an.strasse, an.hausnummer, an.plz),
      kaufpreis: kp, kaltmiete_monat: nkm, wohnflaeche: an.wohnflaeche, immometrica_id: an.immometrica_id || null, suche_id: an.suche_id || null,
      inserat_link: an.link || null, daten: daten, ereignis: { art: 'vorgemerkt', text: evText } });
    const felder = {};
    if (wahl === 'verwerfen') { felder.status = 'entschieden'; felder.entscheidung = 'verwerfen'; felder.daten = daten; }
    if (grob && grob.score != null) { felder.score = grob.score; felder.stufe = grob.stufe; felder.urteil = grob.urteil; }
    if (!x.neu) felder.daten = daten;
    z = Object.keys(felder).length ? await P.aendern(ctx.userId, x.zeile.id, felder, null) : x.zeile;
    if (x.neu && wahl === 'anfragen' && !angefragt) {
      try { await P.aufgabe(ctx.userId, z, { titel: 'Anbieter anfragen: ' + (an.titel || adresse || 'Anzeige'), link: an.link, notiz: 'Exposé anfordern. Akquise-Fall ' + z.id,
        status_bei_erledigt: P.BEI_ERLEDIGT.anschreiben.status_bei_erledigt }); } catch (e) { /* die Aufgabe ist Komfort, der Fall steht */ }
      z = (await P.holen(ctx.userId, z.id)) || z;
    }
  }
  const neuStatus = z.status;
  /* v7140 · Marcel 09.12.2026: Anfrage mit Kennung (DP-xxxxxx), die Antwort wird darüber zugeordnet */
  const anfrage = wahl === 'anfragen' ? P.anfrageEntwurf(z) : null;
  return { ok: true, art: 'vorgemerkt', wahl: wahl, pipeline_id: z.id, kennung: anfrage ? anfrage.kennung : undefined, status: neuStatus, status_wort: P.STATUS_WORT[neuStatus] || neuStatus, fall: P.karte(z, ctx, false),
    anfrage: anfrage && !angefragt ? anfrage : undefined,
    hinweis: wahl === 'verwerfen' ? 'Verworfen und gemerkt, die Anzeige kommt nicht wieder als neu.'
      : angefragt ? 'Steht auf Angefragt (Kennung ' + (anfrage && anfrage.kennung) + '). Kommt das Exposé, ordnet DealPilot es über die Kennung bzw. die Zahlen diesem Fall zu, dann folgt die Gegenprüfung.'
        : 'Vorgemerkt. Die Anfrage beim Anbieter ist noch offen: der Nutzer schickt sie selbst, oder du mit der Chrome-Erweiterung: Anzeige öffnen (anfrage.link), '
          + 'Formular mit anfrage.text ausfüllen (Kennung ' + (anfrage && anfrage.kennung) + ' muss drinstehen), dem Nutzer zeigen, erst nach seinem ausdrücklichen Ja senden. '
          + 'Danach akquise_vormerken mit angefragt true und derselben pipeline_id.' };
}

/* ── Gegenprüfung Anzeige gegen Exposé ─────────────────────────────────── */
const VERGLEICH = [
  ['kaufpreis', 'Kaufpreis', 'eur'], ['wohnflaeche', 'Wohnfläche', 'm2'], ['nettokaltmiete_monat', 'Kaltmiete im Monat', 'eur'], ['einheiten', 'Wohnungen', 'zahl'],
  ['baujahr', 'Baujahr', 'jahr'], ['objektart', 'Objektart', 'text'], ['anschrift', 'Anschrift', 'text'], ['hausgeld_monat', 'Hausgeld bzw. Bewirtschaftung im Monat', 'eur'],
  ['grundstueck_m2', 'Grundstück', 'm2'], ['energieklasse', 'Energieklasse', 'text'], ['makler_prozent', 'Käuferprovision', 'pct']];
function _fmt(v, typ) {
  if (v == null || v === '') return null;
  if (typ === 'eur') return eu(v);
  if (typ === 'm2') return Number(v).toLocaleString('de-DE') + ' m²';
  if (typ === 'pct') return String(v).replace('.', ',') + ' %';
  return String(v);
}
/** Werte des Exposés (Ergebnis von akquise_expose) in der Form der Anzeige */
function exposeWerte(erg) {
  const e = (erg && erg.eckdaten) || {};
  const felder = Array.isArray(erg && erg.felder) ? erg.felder : [];
  const wert = (f) => { const x = felder.find((y) => y && y.feld === f); const w = x && (x.aus_dokument || [])[0]; return w ? w.wert : null; };
  return anzeigeAus({ kaufpreis: e.kaufpreis_eur, wohnflaeche: e.wohnflaeche_m2, nettokaltmiete_monat: e.nettokaltmiete_monat_eur, einheiten: e.einheiten, baujahr: e.baujahr,
    objektart: e.objektart, grundstueck_m2: e.grundstueck_m2, energieklasse: e.energieklasse, makler_prozent: e.maklerprovision_pct,
    hausgeld_monat: e.hausgeld_monat_laut_expose, strasse: wert('str'), hausnummer: wert('hnr'), plz: wert('plz'), ort: wert('ort') });
}
function _anschrift(x) { return [[x.strasse, x.hausnummer].filter(Boolean).join(' '), [x.plz, x.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null; }
/** Tabelle alt/neu: neu = die Anzeige hatte den Wert nicht, geaendert = andere Zahl */
function vergleichZeilen(anzeige, expose, grob) {
  const A = Object.assign({}, anzeige, { anschrift: _anschrift(anzeige) }), E = Object.assign({}, expose, { anschrift: _anschrift(expose) });
  if (grob && grob.hausgeld_geschaetzt) delete A.hausgeld_monat;
  if (grob && grob.miete_angenommen) delete A.nettokaltmiete_monat;
  const z = [];
  VERGLEICH.forEach(([k, wort, typ]) => {
    const a = A[k], e = E[k];
    if (a == null && e == null) return;
    const gleich = a != null && e != null && (typeof a === 'number' ? Math.abs(a - e) < 0.5 : String(a).toLowerCase().replace(/\s+/g, '') === String(e).toLowerCase().replace(/\s+/g, ''));
    z.push({ feld: k, wort: wort, anzeige: _fmt(a, typ), expose: _fmt(e, typ), neu: a == null && e != null, geaendert: a != null && e != null && !gleich,
      nur_anzeige: a != null && e == null ? true : undefined });
  });
  return z.map((x) => { Object.keys(x).forEach((y) => { if (x[y] === undefined || x[y] === null) delete x[y]; }); return x; });
}
/**
 * Nach akquise_expose (pipeline.exposeZuordnen): hat der Fall eine Grobeinschätzung, die Gegenprüfung rechnen. Gerechnet wird auf den
 * Werten der Anzeige, überschrieben mit denen des Exposés, auf demselben Weg wie die Grobeinschätzung (sonst wäre vorher und nachher
 * nicht vergleichbar), diesmal mit Offerte. → gegenpruefung | null
 */
async function gegenpruefungRechnen(ctx, zeile, erg) {
  const dat = (typeof zeile.daten === 'string' ? JSON.parse(zeile.daten) : zeile.daten) || {};
  const grob = dat.grob || null;
  const an = anzeigeAus(dat.anzeige || Object.assign({ titel: zeile.titel, kaufpreis: zeile.kaufpreis, wohnflaeche: zeile.wohnflaeche, nettokaltmiete_monat: zeile.kaltmiete_monat },
    adresseZerlegen(zeile.adresse)));
  const ex = exposeWerte(erg);
  const zusammen = Object.assign({}, an, ex);
  const kontext = await _kontext(ctx);
  const nach = await einschaetzen(ctx, zusammen, (grob && grob.angaben) || {}, kontext, { mitOfferte: true });   /* dieselben Vorgaben wie vorher */
  const g = { am: new Date(deps().jetzt()).toISOString(), zeilen: vergleichZeilen(an, ex, grob),
    vorher: grob ? { score: grob.score, stufe: grob.stufe, urteil: grob.urteil, zielkaufpreis: grob.zielkaufpreis, ortskern: grob.ortskern || undefined } : null,
    nachher: { gerechnet: nach.gerechnet, score: nach.score, stufe: nach.stufe ? nach.stufe.wort : null, stufe_farbe: nach.stufe ? nach.stufe.farbe : null,
      urteil: nach.urteil ? nach.urteil.wort : null, zielkaufpreis: nach.zielkaufpreis ? nach.zielkaufpreis.betrag : null, ortskern: nach.ortskern ? true : undefined,
      annahmen: nach.annahmen.length ? nach.annahmen : undefined, fehlt: nach.fehlt && nach.fehlt.length ? nach.fehlt : undefined },
    offerte: nach.offerte || null, offerte_grund: nach.offerte_grund || undefined,
    expose_vorgang: erg && erg.vorgang ? erg.vorgang : undefined };
  const sa = [];
  if (g.vorher && g.vorher.score != null && nach.score != null) {
    sa.push(nach.score === g.vorher.score ? 'Score bleibt bei ' + nach.score + ', ' + (g.nachher.stufe || '') + '.'
      : 'Score ' + (nach.score > g.vorher.score ? 'steigt' : 'fällt') + ' von ' + g.vorher.score + ' auf ' + nach.score + ', ' + (g.nachher.stufe || '') + '.');
  } else if (nach.score != null) sa.push('Score mit dem Exposé ' + nach.score + ', ' + (g.nachher.stufe || '') + '.');
  const neuN = g.zeilen.filter((x) => x.neu).length, geN = g.zeilen.filter((x) => x.geaendert).length;
  if (neuN || geN) sa.push((neuN ? neuN + (neuN === 1 ? ' Angabe neu' : ' Angaben neu') : '') + (neuN && geN ? ', ' : '') + (geN ? geN + (geN === 1 ? ' geändert' : ' geändert') : '') + ' gegenüber der Anzeige.');
  if (g.offerte) sa.push('Kaufpreisofferte ' + eu(g.offerte.preis) + '.');
  else if (g.offerte_grund) sa.push(g.offerte_grund);
  g.saetze = sa.map(sauber);
  return g;
}

/* ── Werkzeug akquise_gegenpruefung (lesen, Ansicht) ───────────────────── */
async function akquise_gegenpruefung(ctx, a) {
  a = a || {};
  const P = deps().pipeline();
  const r = await P.holen(ctx.userId, a.pipeline_id);
  if (!r) return { ok: false, art: 'gegenpruefung', hinweis: 'Akquise-Fall nicht gefunden (nur eigene Fälle).' };
  const dat = (typeof r.daten === 'string' ? JSON.parse(r.daten) : r.daten) || {};
  if (!dat.gegenpruefung) {
    return { ok: false, art: 'gegenpruefung', pipeline_id: r.id, fall: P.karte(r, ctx, false),
      hinweis: r.expose_vorgang ? 'Zu diesem Fall gibt es ein Exposé, aber keine Grobeinschätzung der Anzeige, also nichts zu vergleichen. Der Quick-Check des Exposés steht im Fall (akquise_pipeline mit pipeline_id).'
        : 'Noch kein Exposé zu diesem Fall. Kommt es per Mail, ordnet DealPilot es zu. Sonst: unterlagen_hochladen (neu true), danach akquise_expose mit einlesen_vorgang und pipeline_id.' };
  }
  const g = dat.gegenpruefung;
  const knoepfe = [];
  if (g.offerte && g.offerte.text) knoepfe.push({ wort: 'Offerte als Mail-Entwurf', nachricht: 'Bereite die Kaufpreisofferte über ' + eu(g.offerte.preis) + ' zum Akquise-Fall ' + r.id + ' als Mail an den Anbieter vor (Entwurf, nichts senden).' });
  if (r.expose_vorgang && !r.objekt_id && r.status !== 'entschieden') knoepfe.push({ wort: 'Als Objekt anlegen', name: 'akquise_anlegen', arguments: { vorgang: r.expose_vorgang } });
  if (r.status !== 'entschieden') knoepfe.push({ wort: 'Verwerfen', name: 'akquise_verwerfen', arguments: { pipeline_id: r.id } });
  return { ok: true, art: 'gegenpruefung', version: 'v7120', pipeline_id: r.id, titel: r.titel || r.adresse || 'Akquise-Fall', adresse: r.adresse || undefined,
    status: r.status, status_wort: P.STATUS_WORT[r.status] || r.status, gegenpruefung: g, knoepfe: knoepfe,
    hinweis: 'Gegenprüfung: Anzeige gegen Exposé (neu heißt, die Anzeige hatte den Wert nicht). Score vorher und nachher, Offerte aus der Rechnung mit den Werten des Exposés. '
      + 'Die Offerte ist ein Entwurf, gesendet wird nichts ohne Ja des Nutzers.' };
}

/* ── Text-Rückfall ─────────────────────────────────────────────────────── */
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || '';
  if (e.art === 'grob') {
    return '## Grobeinschätzung (' + e.anzahl + ' Anzeigen)\n\n' + e.karten.map((k) => {
      if (k.fehler) return '- **Anzeige ' + k.nr + '**: ' + k.fehler;
      return '- **' + k.titel + '**' + (k.kaufpreis_eur ? ', ' + eu(k.kaufpreis_eur) : '')
        + (k.gerechnet ? ', Score ' + k.score + ' ' + (k.stufe ? k.stufe.wort : '') + ', ' + (k.urteil ? k.urteil.wort : '')
          + (k.zielkaufpreis ? '. Zielkaufpreis ' + eu(k.zielkaufpreis.betrag) : '') : '. Nicht gerechnet, es fehlen: ' + (k.fehlt || []).join(', '))
        + (k.ortskern ? '. ' + k.ortskern : '') + (k.pipeline_wort ? ' (in der Pipeline: ' + (k.pipeline_status === 'angeschrieben' ? 'Angefragt' : k.pipeline_wort) + ')' : '');
    }).join('\n');
  }
  if (e.art === 'gegenpruefung') {
    const g = e.gegenpruefung;
    return '## Gegenprüfung ' + e.titel + '\n\n| Angabe | Anzeige | Exposé |\n|---|---|---|\n'
      + g.zeilen.map((z) => '| ' + z.wort + ' | ' + (z.anzeige || 'fehlte') + ' | ' + (z.expose || 'nicht genannt') + (z.neu ? ' (neu)' : z.geaendert ? ' (geändert)' : '') + ' |').join('\n')
      + '\n\n' + (g.saetze || []).join(' ');
  }
  if (e.art === 'vorgemerkt') return e.hinweis || '';
  return e.hinweis || '';
}
function art_(e) { return e && typeof e === 'object' && (e.art === 'grob' || e.art === 'gegenpruefung' || e.art === 'vorgemerkt') ? e.art : null; }

/* ── Katalog ───────────────────────────────────────────────────────────── */
const UI_URI = 'ui://dealpilot/akquise-v7140.html';   /* v7140 · Abschluss der Grobeinschätzung */
const UI_DATEI = path.join(__dirname, 'ui', 'akquise.html');
const UI_MIME = 'text/html;profile=mcp-app';
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-akquise', title: 'DealPilot Akquise', mimeType: UI_MIME,
  description: 'Grobeinschätzung mehrerer Anzeigen als Karten und Gegenprüfung Anzeige gegen Exposé im DealPilot-Design (MCP App).' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }
const PID = { type: 'string', maxLength: 40, description: 'pipeline_id aus akquise_pipeline' };
const ANZEIGE = { type: 'object', additionalProperties: false, description: 'Angaben einer Anzeige, nur was dort steht', properties: {
  titel: { type: 'string', maxLength: 160, description: 'Titel der Anzeige' }, link: { type: 'string', maxLength: 1000, description: 'Link zur Anzeige (https)' },
  kaufpreis: { type: 'number', minimum: 0, description: 'Angebotspreis in Euro' }, wohnflaeche: { type: 'number', minimum: 0, description: 'Wohnfläche in m²' }, nettokaltmiete_monat: { type: 'number', minimum: 0, description: 'nur wenn die Anzeige sie nennt' },
  plz: { type: 'string', maxLength: 5, description: 'Postleitzahl' }, ort: { type: 'string', maxLength: 80, description: 'Ort' },
  zimmer: { type: 'number', minimum: 0, maximum: 200, description: 'Zimmer laut Anzeige (hilft, das Exposé später zuzuordnen)' },
  ortsteil: { type: 'string', maxLength: 80, description: 'Stadtgebiet bzw. Ortsteil, wenn die Anzeige nur ihn nennt (z. B. Innenstadt), sonst weglassen' }, strasse: { type: 'string', maxLength: 120, description: 'nur wenn die Anzeige sie nennt, sonst weglassen (dann Ortskern)' },
  hausnummer: { type: 'string', maxLength: 12, description: 'Hausnummer' }, objektart: { type: 'string', enum: ARTEN, description: 'Objektart' },
  baujahr: { type: 'integer', description: 'Baujahr' }, einheiten: { type: 'integer', minimum: 0, description: 'Wohnungen im Haus' },
  hausgeld_monat: { type: 'number', minimum: 0, description: 'nur wenn die Anzeige es nennt (bei Häusern: Bewirtschaftung)' },
  makler_prozent: { type: 'number', minimum: 0, maximum: 15, description: 'Käuferprovision in %' }, energieklasse: { type: 'string', maxLength: 4, description: 'Energieeffizienzklasse' },
  grundstueck_m2: { type: 'number', minimum: 0, description: 'Grundstücksfläche in m²' },
  immometrica_id: { type: 'string', maxLength: 40, description: 'Angebot aus dem Suchauftrag' }, suche_id: { type: 'string', maxLength: 40, description: 'Suchauftrag des Angebots' } } };
const GROB = { type: 'object', additionalProperties: false, description: 'grob aus der Karte von akquise_grobeinschaetzung, unverändert', properties: {
  score: { type: ['number', 'null'], description: 'Score' }, stufe: { type: ['string', 'null'], description: 'Stufe' }, urteil: { type: ['string', 'null'], description: 'Urteil' },
  zielkaufpreis: { type: ['number', 'null'], description: 'Zielkaufpreis in Euro' }, ortskern: { type: 'boolean', description: 'Lage am Ortskern angenommen' },
  hausgeld_geschaetzt: { type: 'boolean', description: 'Hausgeld bzw. Bewirtschaftung geschätzt' }, miete_angenommen: { type: 'boolean', description: 'Miete angenommen' },
  angaben: { type: 'object', description: 'Vorgaben der Grobeinschätzung (Zins, Tilgung, Eigenkapital …), unverändert' } } };
const LESEN = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const SCHREIBT = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

const WERKZEUGE = [
  { name: 'akquise_grobeinschaetzung', stufe: 'lesen', fn: akquise_grobeinschaetzung, titel: 'Akquise: Grobeinschätzung mehrerer Anzeigen', annotations: LESEN, ansicht: true,
    beschreibung: 'Schätzt bis zu 10 Kaufangebote auf einmal grob ein, kostenlos und ohne zu speichern: je Anzeige Score und Stufe, Urteil und Zielkaufpreis '
      + 'aus demselben Quick-Check wie die App. Keine Offerte, die kommt erst mit dem Exposé (akquise_gegenpruefung). Fehlt der Anzeige das Hausgeld bzw. die '
      + 'Bewirtschaftung, schätzt DealPilot es wie der Quick-Check der App mit den Vorgaben des Nutzers, fehlt die Miete, nimmt es sie gekennzeichnet an. Ohne '
      + 'Straße gilt der Ortskern der Gemeinde und steht an der Karte. Quellen: angebote (was du aus Links, Texten oder mit der Chrome-Erweiterung aus Anzeigen '
      + 'liest, nur Angaben, die dort stehen), pipeline_ids (Treffer der Suchaufträge) oder suche_id mit angebot_ids (Angebote der letzten 24 Stunden, ohne neuen Abruf). '
      + 'Je Karte stehen die Aufrufe für „Spannend, anfragen“ und „Nicht spannend“ (akquise_vormerken). '
      + 'Wann nehmen: „schau dir diese Anzeigen an“, „welche lohnen sich?“, mehrere Links oder Treffer auf einmal. '
      + 'Wann nicht: ein einzelnes Objekt mit allen Angaben (quickcheck_auswertung), ein Exposé (akquise_expose), der Stand der Fälle (akquise_pipeline).',
    parameter: { type: 'object', additionalProperties: false, properties: {
      angebote: { type: 'array', maxItems: MAX_ANZEIGEN, items: ANZEIGE, description: 'Angaben je Anzeige, nur was dort steht' },
      pipeline_ids: { type: 'array', maxItems: MAX_ANZEIGEN, items: { type: 'string', maxLength: 40 }, description: 'Akquise-Fälle (Treffer) aus akquise_pipeline' },
      suche_id: { type: 'string', maxLength: 40, description: 'Suchauftrag, zusammen mit angebot_ids' },
      angebot_ids: { type: 'array', maxItems: MAX_ANZEIGEN, items: { type: 'string', maxLength: 40 }, description: 'Angebote dieser Suche aus den letzten 24 Stunden (immometrica_angebote)' },
      angaben: { type: 'object', additionalProperties: false, description: 'gemeinsam für alle Anzeigen, sonst die Vorgaben des Nutzers', properties: {
        eigenkapital: { type: 'number', description: 'Eigenkapital in Euro' },
        beleihung: { type: 'string', enum: (require('./quickcheck').PARAMETER.properties.beleihung || {}).enum || undefined, description: 'Darlehen in % vom Kaufpreis wie im Quick-Check' },
        zins: { type: 'number', description: 'Sollzins in % p.a.' }, tilgung: { type: 'number', description: 'Anfangstilgung in % p.a.' },
        lageklasse: { type: 'string', enum: ['A', 'B', 'C'], description: 'Lageklasse für alle Anzeigen (sonst Lageprofil, sonst B)' },
        zustand: { type: 'string', enum: ['gut', 'normal', 'stark_sanierungsbeduerftig', 'keine_angabe'], description: 'Zustand' },
        leerstand_prozent: { type: 'number', description: 'Leerstand in % der Jahresmiete' }, kaufnebenkosten_prozent: { type: 'number', description: 'Kaufnebenkosten in %' },
        makler_prozent: { type: 'number', description: 'Käuferprovision in %' }, nicht_umlagefaehig_prozent: { type: 'number', description: 'nicht umlagefähiger Anteil in %' } } } } } },
  { name: 'akquise_vormerken', stufe: 'schreiben', fn: akquise_vormerken, titel: 'Akquise: Anzeige vormerken oder verwerfen', annotations: SCHREIBT,
    beschreibung: 'Merkt eine Anzeige aus der Grobeinschätzung in der Akquise-Pipeline vor (wahl anfragen) oder verwirft sie als nicht spannend (wahl verwerfen, '
      + 'nichts wird gelöscht, die Anzeige kommt nicht wieder als neu). Speichert die Werte der Anzeige und die Grobeinschätzung für die spätere Gegenprüfung. '
      + 'angefragt true erst, wenn die Anfrage beim Anbieter wirklich gesendet ist (vom Nutzer selbst oder von dir mit der Chrome-Erweiterung nach seinem '
      + 'ausdrücklichen Ja): dann steht der Fall auf Angefragt. Erster Aufruf nur Rückfrage, gespeichert erst mit naechster_aufruf nach dem Ja. '
      + 'Wann nehmen: Knopf „Spannend, anfragen“ bzw. „Nicht spannend“ einer Karte, „die Anfrage ist raus“. Wann nicht: Status eines Falls ohne '
      + 'Grobeinschätzung (akquise_status_setzen), ein Exposé (akquise_expose).',
    parameter: { type: 'object', additionalProperties: false, required: ['wahl'], properties: {
      wahl: { type: 'string', enum: ['anfragen', 'verwerfen'], description: 'anfragen: in der Pipeline vormerken, verwerfen: nicht spannend' }, pipeline_id: PID, anzeige: ANZEIGE, grob: GROB,
      angefragt: { type: 'boolean', description: 'true: die Anfrage beim Anbieter ist gesendet, Status Angefragt' } } } },
  { name: 'akquise_gegenpruefung', stufe: 'lesen', fn: akquise_gegenpruefung, titel: 'Akquise: Gegenprüfung Anzeige gegen Exposé', annotations: LESEN, ansicht: true,
    beschreibung: 'Zeigt zu einem Akquise-Fall, was das Exposé gegenüber der Anzeige bringt: Tabelle Anzeige gegen Exposé (neu, geändert), Score vorher und nachher '
      + 'und die Kaufpreisofferte mit Begründung (Entwurf, versendet nichts). Entsteht von selbst, wenn akquise_expose einem vorgemerkten Fall zugeordnet wird. '
      + 'Wann nehmen: „was steht im Exposé?“, „lohnt es sich noch?“, nach akquise_expose zu einem Fall aus der Grobeinschätzung. '
      + 'Wann nicht: Fälle ohne Grobeinschätzung (akquise_pipeline mit pipeline_id), ein Exposé einlesen (akquise_expose).',
    parameter: { type: 'object', additionalProperties: false, required: ['pipeline_id'], properties: { pipeline_id: PID } } }
];
const WERKZEUGE_MIT_ANSICHT = ['akquise_grobeinschaetzung', 'akquise_gegenpruefung'];

/** EINE Zeile in mcpWerkzeuge.js. Ansicht registriert visuell.js (ANSICHT_FUER). */
function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  require('./bestaetigung').VORSCHAU.akquise_vormerken = 'fn';
}

module.exports = { WERKZEUGE, WERKZEUGE_MIT_ANSICHT, UI_URI, UI_MIME, RESSOURCE, uiHtml, registrieren, markdown, art: art_,
  akquise_grobeinschaetzung, akquise_vormerken, akquise_gegenpruefung, einschaetzen, gegenpruefungRechnen, vergleichZeilen, exposeWerte, anzeigeAus,
  adresseZerlegen, ortskernSatz, sauber, MAX_ANZEIGEN, _setzeDeps };
