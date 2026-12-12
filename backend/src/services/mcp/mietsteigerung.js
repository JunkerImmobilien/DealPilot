'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/mietsteigerung.js — v7620 · Mietsteigerung über den Connector (Claude, ChatGPT, Hub)
 *
 * Marcel 12.12.2026: „der mcp muss auch mietsteigerungen können.“
 *
 * GEMESSEN, BEVOR GEBAUT WURDE (12.12.2026):
 *   · Annahme „Mietsteigerung p.a.“ = Feld `mietstg` (Prozent, Text wie im Formular). Sie steht im Feldkatalog
 *     (fuehrungService.katalog, Label „Mietsteigerung p.a.“) und war schon über felder_aendern setzbar, aber nirgends lesbar
 *     mit ihrer Wirkung. Daneben `kostenstg` (Kosten) und `wertstg` (Wert).
 *   · Wirkung in der App (frontend/js/calc.js, mietentwicklung.js): MietEntwicklung.factor(y) je Modus `me_modus`:
 *       prog      (Vorgabe, leer)  Jahresmiete × (1 + mietstg)^y
 *       detail    Treppe aus me_anz (Anzahl Erhöhungen), me_int (Intervall), me_pct (angestrebte Entwicklung), mietstg wirkt NICHT
 *       einheiten Summe der Wohnungen (_mfh.einheiten): Staffel je Wohnung (mv_erhoehung_*), Soll-Miete ab Termin, danach mietstg
 *     Diese Projektion (Miete, Cashflow der Folgejahre, Exit, Vermögenszuwachs) rechnet NUR der Browser. Auf dem Server gibt es
 *     keinen Kern dafür (backend/src/generated/rechenkerne: deal-kpis, dscr-engine, dealscore … rechnen Jahr 1).
 *   · Auf dem Server wirkt mietstg im Deal-Score: objektRechnung.rechnen() gibt `mstg` an DealScore.computeFromKpis (Teilnote
 *     „Potenzial (Wertpuffer + Miete)“, ohne Angabe 1,5 %). Cashflow, Rendite, DSCR des ersten Jahres hängen nicht daran.
 *     Deshalb zeigt dieses Werkzeug die Wirkung, die der Kern wirklich rechnet (Score und Teilnote, vorher und nachher), sagt
 *     ausdrücklich, dass Jahr 1 gleich bleibt, und verweist für die Folgejahre auf die Projektion der App. Keine eigene Rechnung.
 *   · Staffel- und Indexmiete kennt das Objektmodell: am Einzelobjekt (Felder mv_art, mv_naechste_anpassung, mv_erhoehung_art,
 *     mv_erhoehung_wert, mv_rhythmus_jahre, mv_stufen_offen, mv_index_basis, mv_index_aktuell, mv_index_aktuell_monat,
 *     mietvertrag-objekt.js) und je Wohnung im Mehrfamilienhaus (dieselben Schlüssel in _mfh.einheiten, mfh-einheiten.js
 *     MV_FELDER, dazu mv_in_mietentwicklung = „in die Mietentwicklung einrechnen“). Je Wohnung war das über den Connector
 *     NICHT setzbar (felder_aendern schreibt nur Objektfelder, die Mietaufstellung beim Einlesen nur die Vertragsart).
 *     Neu: mietvertrag_staffel_setzen (Objekt oder Wohnung, Rückfrage alt und neu, Einmal-Token, Versionsprüfung).
 *     Wie die App (staffelHaken v5260f3): wer Staffel oder Index wählt und den Haken nie angefasst hat, bekommt ihn gesetzt.
 *   · Mieterhöhung im Bestand je Wohnung (§ 558, Kappungsgrenze, Sperrfrist): gibt es schon (mieterhoehung_berechnen,
 *     mieterhoehung_eintragen, mieterhoehung_schreiben, Kern mietpotenzial-kern.js). Hier nur der Verweis.
 *
 *   mietsteigerung_lesen        (lesen)      Annahme, Modus, Treppe, Staffel/Index am Objekt und je Wohnung, Wirkung am Kern
 *                                            (mit neu_pct vorher und nachher), naechster_schritt felder_aendern { mietstg }
 *   mietvertrag_staffel_setzen  (schreiben)  Staffel- oder Indexmiete am Objekt bzw. an einer Wohnung erfassen
 * Kundentext ohne „–“ und „;“, keine Datenquellen.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  /* Rechnung auf den Kernen OHNE zu speichern, dieselbe Abbildung wie was_waere_wenn und die Flow-API (flowBerechnung.ergebnisBauen) */
  rechnen: async (userId, d, opt) => {
    opt = opt || {};
    const flow = require('../flowBerechnung');
    const vorgaben = require('../botVorgabenService');
    const profil = await flow.profilLesen(userId);
    const erg = flow.ergMitProfil(await vorgaben.ergaenzung(userId, d), profil, d);
    const b = flow.ergebnisBauen(d, erg, profil, { markt: opt.markt || null, bestand: opt.bestand });
    if (!b.ok) return { ok: false, fehlt: b.fehlt, hinweis: b.status === 422 ? 'Ohne ' + b.fehlt.join(' und ') + ' lässt sich nichts rechnen.' : 'Der Rechenkern ist gerade nicht ladbar.' };
    return Object.assign({ ok: true, _R: b.R }, b.ergebnis);
  },
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VORGABE_PCT = 1.5;   /* objektRechnung.js: ohne mietstg rechnet der Score mit 1,5 % (dealscore.js K.mstg || 1.5) */

function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
/** Zahl wie in der App gespeichert („1,5“, „1.5“, „1.234“) */
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\s|€|%/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
const r1 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 10) / 10);
function pct(x) { return String(r2(x)).replace('.', ',') + ' %'; }
function eur(x) { return x == null ? 'nicht berechnet' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'; }
function feldWert(x) { return String(r2(x)).replace('.', ','); }
function ohneStrich(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/,\s*,/g, ','); }
function datumIso(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = s.match(/^(\d{1,2})\/(\d{4})$/); if (m) return m[2] + '-' + ('0' + m[1]).slice(-2) + '-01';
  m = s.match(/^(\d{4})-(\d{2})$/); if (m) return s + '-01';
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s)) ? s : null;
}
function datumDe(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : null; }
function _adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }

async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await deps().query('SELECT id, seq_no, version, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r || !r.rowCount) return null;
  const z = r.rows[0];
  return { id: z.id, objektnummer: z.seq_no || null, version: z.version, data: _json(z.data) || {} };
}
function _mfh(d) { const m = _json(d._mfh); return m && typeof m === 'object' && !Array.isArray(m) ? m : null; }
/** Wohnungen mit Fläche oder Miete, wie mieterhoehung.js _einheiten (Index = Position in dieser Liste) */
function _einheiten(d) {
  const m = _mfh(d);
  const l = m && Array.isArray(m.einheiten) ? m.einheiten : [];
  return l.filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0));
}

const ART_WORT = { staffel: 'Staffelmiete (§ 557a BGB)', index: 'Indexmiete (§ 557b BGB)' };
const MODUS = {
  prog: 'gleichmäßige Steigerung: die Jahresmiete wächst jedes Jahr um die Mietsteigerung p.a.',
  detail: 'Treppe: eine feste Zahl Erhöhungen im festen Abstand. Die Mietsteigerung p.a. wirkt in diesem Modus nicht auf die Projektion',
  einheiten: 'aus den Wohnungen: Staffeln je Wohnung und Soll-Miete ab ihrem Termin, danach wächst die Wohnung mit der Mietsteigerung p.a.'
};

/** Staffel- und Indexangaben einer Wohnung bzw. des Objekts (nur was steht) */
function vertragAus(q) {
  const art = String(q.mv_art || '');
  const v = { vertragsart: art || null };
  if (art === 'staffel' || q.mv_erhoehung_wert || q.mv_naechste_anpassung) {
    v.staffel = { naechste_stufe: datumDe(q.mv_naechste_anpassung) || q.mv_naechste_anpassung || null,
      erhoehung: zahl(q.mv_erhoehung_wert), erhoehung_als: q.mv_erhoehung_art || null,
      abstand_jahre: zahl(q.mv_rhythmus_jahre), offene_stufen: zahl(q.mv_stufen_offen) };
  }
  if (art === 'index' || q.mv_index_basis) {
    v.index = { vpi_letzte_anpassung: zahl(q.mv_index_basis), vpi_aktuell: zahl(q.mv_index_aktuell), vpi_monat: q.mv_index_aktuell_monat || null,
      naechste_anpassung: datumDe(q.mv_naechste_anpassung) || null };
  }
  if (q.mv_letzte_erhoehung) v.letzte_erhoehung = datumDe(q.mv_letzte_erhoehung) || q.mv_letzte_erhoehung;
  return v;
}

/* Modus wie MietEntwicklung.getMode(): leer = prog, einheiten nur mit Wohnungen */
function modusVon(d) {
  const m = String(d.me_modus || '').trim();
  if (m === 'detail') return 'detail';
  if (m === 'einheiten') return _einheiten(d).length ? 'einheiten' : 'prog';
  return 'prog';
}

/* ── mietsteigerung_lesen ───────────────────────────────────────────── */
async function mietsteigerung_lesen(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste (nur eigene Objekte).' };
  if (ctx.merkeObjekt) ctx.merkeObjekt(o.id);
  const d = o.data;
  const steht = zahl(d.mietstg);
  const modus = modusVon(d);
  const annahme = {
    mietsteigerung_pct: steht,
    am_objekt: steht != null,
    im_score_gerechnet_mit_pct: steht != null ? steht : VORGABE_PCT,
    kostensteigerung_pct: zahl(d.kostenstg), wertsteigerung_pct: zahl(d.wertstg),
    modus: modus, modus_text: MODUS[modus]
  };
  if (modus === 'detail') annahme.treppe = { erhoehungen: zahl(d.me_anz), abstand_jahre: zahl(d.me_int), entwicklung_gesamt_pct: zahl(d.me_pct) };
  if (steht == null) annahme.hinweis = 'Am Objekt steht keine Mietsteigerung. Der Deal-Score rechnet dann mit ' + pct(VORGABE_PCT) + ', die Projektion der App mit 0 %.';

  /* Staffel und Index: Objekt und Wohnungen */
  const E = _einheiten(d);
  const objektVertrag = vertragAus(d);
  const wohnungen = E.map((e, i) => Object.assign({ wohnung: String(e.nr || (i + 1)), status: e.status === 'leer' ? 'leer' : 'vermietet',
    in_mietentwicklung: e.mv_in_mietentwicklung === true || e.mv_in_mietentwicklung === 'true' }, vertragAus(e)))
    .filter((w) => w.vertragsart === 'staffel' || w.vertragsart === 'index' || w.staffel || w.index);

  /* Wirkung am Kern: vorher (wie gespeichert) und nachher (mit neu_pct). Nur der Kern, nichts selbst gerechnet. */
  let wirkung;
  const neu = a.neu_pct != null ? zahl(a.neu_pct) : null;
  if (a.neu_pct != null && (neu == null || neu < -5 || neu > 10)) {
    return { ok: false, objekt_id: o.id, hinweis: 'neu_pct bitte als Prozent p.a. zwischen -5 und 10 (z. B. 2 oder 1,5). Nichts gerechnet.' };
  }
  const vorher = await deps().rechnen(ctx.userId, d, {});
  const kurz = (r) => (r && r.ok ? {
    score: r.quickcheck ? r.quickcheck.score : null, stufe: r.quickcheck ? r.quickcheck.stufe : null,
    teilnote_potenzial: ((r.quickcheck && r.quickcheck.teilnoten) || []).filter((t) => t.key === 'potenzial').map((t) => t.punkte)[0] ?? null,
    cashflow_vor_steuer_monat: r.kennzahlen ? r.kennzahlen.cashflow_vor_steuer_monat : null,
    nettorendite: r.kennzahlen ? r.kennzahlen.nettorendite : null, bruttorendite: r.kennzahlen ? r.kennzahlen.bruttorendite : null,
    dscr: r.kennzahlen ? r.kennzahlen.dscr : null, fehlt: r.quickcheck && r.quickcheck.fehlt ? r.quickcheck.fehlt : undefined
  } : { fehlt: r && r.fehlt, hinweis: r && r.hinweis });
  if (neu != null) {
    const d2 = Object.assign({}, d, { mietstg: feldWert(neu) });
    const nachher = await deps().rechnen(ctx.userId, d2, {});
    const v = kurz(vorher), n = kurz(nachher);
    const jahr1Gleich = v.cashflow_vor_steuer_monat === n.cashflow_vor_steuer_monat && v.nettorendite === n.nettorendite;
    wirkung = { mit_pct: { vorher: annahme.im_score_gerechnet_mit_pct, nachher: neu }, vorher: v, nachher: n,
      score_delta: v.score != null && n.score != null ? r1(n.score - v.score) : null,
      jahr_1_unveraendert: jahr1Gleich,
      erklaerung: 'Gerechnet mit den Rechenkernen der App, nichts gespeichert. Die Mietsteigerung wirkt im Deal-Score (Teilnote Potenzial). '
        + (jahr1Gleich ? 'Cashflow, Rendite und DSCR des ersten Jahres bleiben gleich, weil sie die heutige Miete messen. ' : '')
        + 'Im Score zählt nur, ob sie über 1,5 % p.a. liegt (Teilnote Potenzial +10). '
        + 'Miete und Cashflow der Folgejahre, Exit und Vermögenszuwachs rechnet die Projektion der App (Reiter Kennzahlen und Miete).'
        + (modus === 'detail' ? ' Achtung: das Objekt steht auf der Treppe, dort wirkt die Mietsteigerung p.a. nicht auf die Projektion.' : '') };
  } else {
    wirkung = { aktuell: kurz(vorher), erklaerung: 'Mit neu_pct rechnet das Werkzeug denselben Stand mit einer anderen Mietsteigerung (vorher und nachher, nichts gespeichert).' };
  }

  const naechster = neu != null ? { name: 'felder_aendern', arguments: { id: o.id, felder: { mietstg: feldWert(neu) },
    herkunft: { mietstg: 'Annahme des Nutzers im Gespräch mit Claude, ' + feldWert(neu) + ' % p.a.' } } } : null;
  return { ok: true, objekt: { id: o.id, nummer: o.objektnummer || undefined, adresse: _adresse(d), objektart: d.objart || null },
    annahme: annahme, wirkung: wirkung,
    vertrag_objekt: (objektVertrag.vertragsart || objektVertrag.staffel || objektVertrag.index) ? objektVertrag : null,
    wohnungen_staffel_index: wohnungen.length ? wohnungen : undefined,
    staffel_index_in_projektion: wohnungen.length
      ? (modus === 'einheiten' ? 'Die Projektion rechnet die Staffeln der Wohnungen (Modus aus den Wohnungen).'
        : 'Die Staffeln der Wohnungen gehen erst in die Projektion, wenn im Reiter Miete der Modus „aus den Wohnungen“ gewählt ist.')
      : undefined,
    naechster_schritt: naechster || undefined,
    link: deps().appLink(ctx, { zu: '1', obj: o.id, reiter: 'miete' }),
    hinweis: ohneStrich((naechster ? 'Übernehmen nur mit felder_aendern aus naechster_schritt: die Rückfrage zeigt alt und neu, gespeichert erst nach dem Ja. '
      : 'Ändern: mit neu_pct die Wirkung zeigen, dann felder_aendern { mietstg } mit Rückfrage. ')
      + 'Staffel- oder Indexmiete erfassen: mietvertrag_staffel_setzen. Mieterhöhung im Bestand je Wohnung (Kappungsgrenze, Sperrfrist): '
      + 'mieterhoehung_berechnen. Zahlen wörtlich übernehmen, nicht selbst hochrechnen.') };
}

/* ── mietvertrag_staffel_setzen ─────────────────────────────────────── */
async function mietvertrag_staffel_setzen(ctx, a) {
  a = a || {};
  if (!UUID.test(String(a.id || ''))) return { ok: false, bestaetigbar: false, hinweis: 'id ist keine Objekt-Kennung. Nimm die id aus objekte_liste.' };
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, bestaetigbar: false, hinweis: 'Objekt nicht gefunden (nur eigene Objekte).' };
  if (a._version != null && Number(a._version) !== Number(o.version)) return { ok: false, hinweis: 'Das Objekt wurde seit der Rückfrage geändert. Nichts gespeichert. Bitte noch einmal fragen.' };
  const d = o.data, E = _einheiten(d);
  const art = a.art;
  if (art !== 'staffel' && art !== 'index') return { ok: false, bestaetigbar: false, hinweis: 'art bitte staffel oder index.' };
  /* Ziel: Wohnung oder Objekt */
  let ziel = null, idx = -1, wo = 'Objekt';
  if (a.einheit != null && a.einheit !== '') {
    if (!E.length) return { ok: false, bestaetigbar: false, hinweis: 'Am Objekt sind keine Wohnungen erfasst. Ohne einheit gilt die Angabe für das ganze Objekt.' };
    idx = E.findIndex((e, i) => String(e.nr || (i + 1)) === String(a.einheit).trim());
    if (idx < 0) return { ok: false, bestaetigbar: false, wohnungen: E.map((e, i) => String(e.nr || (i + 1))), hinweis: 'Keine Wohnung mit der Nummer ' + a.einheit + '.' };
    ziel = E[idx]; wo = 'Wohnung ' + String(ziel.nr || (idx + 1));
  } else if (E.length > 1) {
    return { ok: false, bestaetigbar: false, wohnungen: E.map((e, i) => String(e.nr || (i + 1))),
      hinweis: 'Das Objekt hat mehrere Wohnungen. Staffel und Index stehen je Wohnung: bitte einheit (Nummer) angeben.' };
  } else if (E.length === 1) { ziel = E[0]; idx = 0; wo = 'Wohnung ' + String(ziel.nr || 1); }
  const quelle = ziel || d;

  const neu = { mv_art: art };
  const fehler = [];
  const nae = a.naechste_anpassung != null && a.naechste_anpassung !== '' ? datumIso(a.naechste_anpassung) : null;
  if (a.naechste_anpassung != null && a.naechste_anpassung !== '' && !nae) fehler.push('naechste_anpassung als TT.MM.JJJJ');
  if (a.letzte_erhoehung != null && a.letzte_erhoehung !== '') {
    const le = datumIso(a.letzte_erhoehung);
    if (!le) fehler.push('letzte_erhoehung als TT.MM.JJJJ'); else neu.mv_letzte_erhoehung = le;
  }
  if (art === 'staffel') {
    const w = zahl(a.erhoehung_wert);
    const ea = a.erhoehung_als;
    if (!nae) fehler.push('Datum der nächsten Staffel (naechste_anpassung)');
    if (ea !== 'prozent' && ea !== 'betrag') fehler.push('erhoehung_als prozent oder betrag');
    if (w == null || !(w > 0)) fehler.push('Erhöhung je Staffel (erhoehung_wert über 0)');
    else if (ea === 'prozent' && w > 20) fehler.push('Erhöhung je Staffel höchstens 20 Prozent');
    else if (ea === 'betrag' && w > 3000) fehler.push('Erhöhung je Staffel höchstens 3.000 Euro im Monat');
    const rh = a.abstand_jahre != null ? zahl(a.abstand_jahre) : null;
    if (a.abstand_jahre != null && !(rh >= 1 && rh <= 10 && Math.round(rh) === rh)) fehler.push('abstand_jahre als ganze Zahl von 1 bis 10');
    const of = a.offene_stufen != null ? zahl(a.offene_stufen) : null;
    if (a.offene_stufen != null && !(of >= 1 && of <= 30 && Math.round(of) === of)) fehler.push('offene_stufen als ganze Zahl von 1 bis 30');
    if (!fehler.length) {
      neu.mv_naechste_anpassung = nae; neu.mv_erhoehung_art = ea; neu.mv_erhoehung_wert = feldWert(w);
      if (rh != null) neu.mv_rhythmus_jahre = String(rh);
      if (of != null) neu.mv_stufen_offen = String(of);
    }
  } else {
    const vb = a.vpi_letzte_anpassung != null ? zahl(a.vpi_letzte_anpassung) : null;
    if (a.vpi_letzte_anpassung != null && !(vb >= 50 && vb <= 300)) fehler.push('vpi_letzte_anpassung als Indexstand (2020 = 100), zwischen 50 und 300');
    if ((a.erhoehung_wert != null && a.erhoehung_wert !== '') || a.erhoehung_als) fehler.push('bei Indexmiete keine feste Erhöhung (die folgt dem Verbraucherpreisindex)');
    if (!fehler.length) {
      if (vb != null) neu.mv_index_basis = feldWert(vb);
      if (nae) neu.mv_naechste_anpassung = nae;
    }
  }
  if (fehler.length) return { ok: false, bestaetigbar: false, fehlt: fehler, hinweis: 'Für ' + ART_WORT[art] + ' fehlt oder passt nicht: ' + fehler.join(', ') + '. Nur Angaben aus dem Mietvertrag, nichts schätzen. Nichts gespeichert.' };
  /* Haken wie die App (staffelHaken): nur an einer Wohnung, nur wenn nie angefasst, oder ausdrücklich angegeben */
  if (ziel) {
    if (a.in_mietentwicklung === true || a.in_mietentwicklung === false) neu.mv_in_mietentwicklung = a.in_mietentwicklung;
    else if (ziel.mv_in_mietentwicklung == null || ziel.mv_in_mietentwicklung === '') neu.mv_in_mietentwicklung = true;
  }
  const aenderung = Object.keys(neu).map((k) => ({ feld: k, alt: quelle[k] == null || quelle[k] === '' ? null : quelle[k], neu: neu[k] }))
    .filter((x) => String(x.alt) !== String(x.neu));
  if (!aenderung.length) return { ok: false, bestaetigbar: false, hinweis: 'Diese Angaben stehen schon so am ' + wo + '. Nichts zu ändern.' };
  const vorschau = { version: o.version, objekt: _adresse(d), objektnummer: o.objektnummer || undefined, wo: wo, vertragsart: ART_WORT[art], aenderung: aenderung,
    projektion: ziel ? 'Die Staffel geht in die Projektion, wenn im Reiter Miete der Modus „aus den Wohnungen“ gewählt ist und der Haken „in die Mietentwicklung einrechnen“ steht.'
      : 'Am Einzelobjekt steht der Vertrag für Mietpotenzial und Mieterhöhungen. Die Projektion der Folgejahre rechnet weiter mit der Mietsteigerung p.a.' };
  if (a.bestaetigt !== true) {
    return { ok: false, nicht_ausgefuehrt: true, vorschau: vorschau,
      bestaetigungsfrage: 'Soll DealPilot für ' + wo + ' (' + vorschau.objekt + ') ' + ART_WORT[art] + ' eintragen: '
        + aenderung.map((x) => x.feld + ' ' + (x.alt == null ? 'leer' : x.alt) + ' auf ' + x.neu).join(', ') + '?' };
  }
  const daten = Object.assign({}, d);
  if (ziel) {
    const roh = daten._mfh, warString = typeof roh === 'string';
    const m = JSON.parse(JSON.stringify(_json(roh) || {}));
    const alle = Array.isArray(m.einheiten) ? m.einheiten : [];
    const t = alle.filter((e) => e && (zahl(e.wfl) > 0 || zahl(e.ist) > 0))[idx];
    if (!t) return { ok: false, hinweis: 'Die Wohnung ließ sich nicht eindeutig finden. Nichts gespeichert.' };
    Object.assign(t, neu);
    daten._mfh = warString ? JSON.stringify(m) : m;
  } else {
    Object.assign(daten, neu);
  }
  const w = await deps().query('UPDATE objects SET data = $3::jsonb, updated_at = now(), version = version + 1 '
    + 'WHERE id = $1 AND user_id = $2 AND version = $4 AND kunden_freigabe_id IS NULL RETURNING version', [o.id, ctx.userId, JSON.stringify(daten), o.version]);
  if (!w || !w.rowCount) return { ok: false, hinweis: 'Das Objekt wurde inzwischen geändert (oder ist ein schreibgeschützter Kundenstand). Nichts gespeichert.' };
  return { ok: true, id: o.id, wo: wo, vertragsart: ART_WORT[art], gespeichert: aenderung, projektion: vorschau.projektion,
    link: deps().appLink(ctx, { zu: '1', obj: o.id, reiter: 'miete' }),
    hinweis: 'Eingetragen. Wirkung zeigen: mietsteigerung_lesen bzw. mieterhoehung_berechnen. In der App ist der Stand nach dem Neuladen des Objekts sichtbar.' };
}

/* ── Katalog ─────────────────────────────────────────────────────────── */
const ID = { type: 'string', description: 'Objekt-UUID (36 Zeichen) aus objekte_liste. Nie erfinden.' };
const WERKZEUGE = [
  { name: 'mietsteigerung_lesen', stufe: 'lesen', fn: mietsteigerung_lesen, titel: 'Mietsteigerung lesen',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Liest die Annahme Mietsteigerung p.a. eines Objekts (dazu Kosten- und Wertsteigerung, Modus der Mietentwicklung: gleichmäßig, Treppe '
      + 'oder aus den Wohnungen) sowie Staffel- und Indexmieten am Objekt und je Wohnung. Mit neu_pct rechnet es denselben Stand mit einer anderen '
      + 'Mietsteigerung auf den Rechenkernen der App, vorher und nachher (Deal-Score, Teilnote Potenzial, Cashflow, Rendite), und liefert '
      + 'naechster_schritt (felder_aendern mietstg) zum Übernehmen mit Rückfrage. Schreibt nichts, kostet nichts. '
      + 'Wann nehmen: „mit wie viel Mietsteigerung rechnet Objekt 3?“, „was passiert, wenn ich 2 % statt 1,5 % annehme?“, „setz die Mietsteigerung auf 2 %“ '
      + '(erst hier die Wirkung zeigen, dann felder_aendern). Wann nicht: Mieterhöhung einer Wohnung nach Mietspiegel (mieterhoehung_berechnen), '
      + 'Staffel- oder Indexmiete erfassen (mietvertrag_staffel_setzen), Soll und Zielbild (objekt_zielbild).',
    parameter: { type: 'object', properties: { id: ID,
      neu_pct: { type: ['number', 'string'], description: 'andere Mietsteigerung in Prozent p.a. zum Vergleich (zwischen -5 und 10), nur was der Nutzer genannt hat' } },
      required: ['id'], additionalProperties: false } },
  { name: 'mietvertrag_staffel_setzen', stufe: 'schreiben', fn: mietvertrag_staffel_setzen, titel: 'Staffel- oder Indexmiete erfassen',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    beschreibung: 'Erfasst eine Staffelmiete (§ 557a BGB: nächste Stufe, Erhöhung in Prozent oder Euro, Abstand, offene Stufen) oder eine Indexmiete '
      + '(§ 557b BGB: Indexstand der letzten Anpassung, nächste Anpassung) am Objekt bzw. an einer Wohnung im Mehrfamilienhaus, in genau den Feldern '
      + 'der App. Erster Aufruf nur Rückfrage mit alt und neu, gespeichert erst mit naechster_aufruf nach dem Ja. Nur Angaben aus dem Mietvertrag. '
      + 'Wann nehmen: „Wohnung 2 hat eine Staffel, plus 3 % alle 2 Jahre ab April 2027“, „der Vertrag ist eine Indexmiete“. '
      + 'Wann nicht: die allgemeine Mietsteigerung p.a. (mietsteigerung_lesen, dann felder_aendern), eine Mieterhöhung eintragen (mieterhoehung_eintragen).',
    parameter: { type: 'object', properties: { id: ID,
      einheit: { type: 'string', maxLength: 20, description: 'Nummer der Wohnung (bei mehreren Wohnungen Pflicht), ohne Angabe das Objekt' },
      art: { type: 'string', enum: ['staffel', 'index'], description: 'staffel (Staffelmiete) oder index (Indexmiete)' },
      naechste_anpassung: { type: 'string', maxLength: 10, description: 'Datum der nächsten Staffel bzw. Anpassung (TT.MM.JJJJ), bei Staffel Pflicht' },
      erhoehung_als: { type: 'string', enum: ['prozent', 'betrag'], description: 'nur Staffel: Erhöhung je Stufe in Prozent oder in Euro je Monat' },
      erhoehung_wert: { type: ['number', 'string'], description: 'nur Staffel: Erhöhung je Stufe (Prozent bzw. Euro je Monat)' },
      abstand_jahre: { type: ['integer', 'string'], description: 'nur Staffel: Abstand der Stufen in Jahren (ohne Angabe rechnet die App jährlich)' },
      offene_stufen: { type: ['integer', 'string'], description: 'nur Staffel: noch offene Stufen laut Vertrag' },
      vpi_letzte_anpassung: { type: ['number', 'string'], description: 'nur Index: Verbraucherpreisindex bei der letzten Anpassung (2020 = 100)' },
      letzte_erhoehung: { type: 'string', maxLength: 10, description: 'Datum der letzten Erhöhung (TT.MM.JJJJ), wenn bekannt' },
      in_mietentwicklung: { type: 'boolean', description: 'nur Wohnung: in die Mietentwicklung einrechnen (ohne Angabe wie die App: an, wenn nie gesetzt)' } },
      required: ['id', 'art'], additionalProperties: false } }
];

function registrieren(eigene) {
  WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); });
  /* Vorschau = das Werkzeug ohne bestaetigt (schreibt nie), die Ausführung bekommt den Stand der Rückfrage (_version) mit */
  require('./bestaetigung').VORSCHAU.mietvertrag_staffel_setzen = async (ctx, a, w) => {
    const x = Object.assign({}, a); delete x.bestaetigt; delete x.bestaetigung; delete x._version;
    const r = await w.fn(ctx, x);
    if (r && r.vorschau && r.bestaetigbar !== false && r.ok !== true) return { ergebnis: r, ausfuehren: Object.assign({}, x, { _version: r.vorschau.version }) };
    return { abbruch: r };
  };
}

module.exports = { _rechnenStandard: (...x) => STANDARD.rechnen(...x), WERKZEUGE, registrieren, mietsteigerung_lesen, mietvertrag_staffel_setzen, modusVon, vertragAus, VORGABE_PCT, _setzeDeps, _intern: { zahl, datumIso, feldWert } };
