'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/ankaufSparring.js — v7620 · Sparringspartner für den Ankauf (Claude, ChatGPT, Hub)
 *
 * Marcel 12.12.2026: „auch beim ankauf vorschläge machen wenn was fehlt. ein sparring partner für den ankauf.“
 *
 * Baut auf dem auf, was es gibt (nichts doppelt):
 *   · Rechnung: flowBerechnung.ergebnisBauen über objektRechnung.rechnen() (dieselben Kerne wie App, Quick-Check, Flow-API und
 *     was_waere_wenn), immer in Ankaufsicht (bestand: false), nichts gespeichert.
 *   · Fehlende Felder und belegte Ableitungen: mcp/vorschlaege.js (felder_fehlend, feld_vorschlag, nur bgf, garagen_bgf_qm).
 *   · Unterlagen-Auswertung (Baulasten, WEG, Rücklage, Grundbuch Abt. II): objektWissen.unterlagen().
 *   · Weg zum Amt: unterlagenService.aemterFuer(plz, ort) (hinterlegte Ämter je Gemeinde, nur was die Ernte hält) und
 *     unterlagenService.ARTEN (Zuständigkeitsregel je Unterlage), sonst nichts erfunden.
 *   · Unterlagen für die Bank: dieselbe Liste wie die Bankfassung der App (frontend/js/dp-dokumente.js, „Unterlagen für die Bank“).
 *
 * WIRKUNG = EMPFINDLICHKEIT AM KERN, KEINE SCHÄTZUNG
 *   Für jede Eingabe, die der Kern rechnet, wird das Objekt ein zweites Mal gerechnet, mit genau EINER Eingabe um einen
 *   festen, genannten Prüfschritt verschoben (Hebel unten, z. B. Zins +1 Prozentpunkt, Miete −10 %). Gemessen wird die
 *   Änderung von Cashflow vor Steuer je Monat, Nettorendite und Deal-Score. Der Prüfschritt ist KEIN Wert für das Objekt,
 *   sondern das Maß der Empfindlichkeit, und so steht er im Ergebnis (test).
 *   Fehlt eine Eingabe, ohne die der Kern keinen Score rechnet (Zins/Tilgung, Bewirtschaftung), ist ihre Wirkung
 *   „blockiert den Score“ und steht oben. Danach nach gemessener Wirkung (Betrag des Score-Unterschieds, dann des
 *   Cashflow-Unterschieds). Zuletzt Lücken, die der Kern nicht rechnet (Baulast, Energieausweis, Rücklage, Grundbuch):
 *   sie tragen keine Zahl, sondern ihr Risiko in Worten.
 *
 * Sparringsfragen stützen sich NUR auf Zahlen der Rechnung (Zielpreis, Cashflow, DSCR, gemessene Wirkung). Kein Kontingent:
 * der Marktbericht wird nur genannt (erst marktbericht_preis, Preis, Ja). Im Bestand nicht (halten und optimieren, E1).
 * Übernommen wird nur über naechster_aufruf (felder_aendern, alt und neu, Ja) bzw. feld_vorschlag.
 * Kundentext ohne „–“ und „;“, keine Datenquellen- oder Portalnamen.
 * ═══════════════════════════════════════════════════════════════════════════ */

const STANDARD = {
  query: (...a) => require('../../db/pool').query(...a),
  rechnen: (userId, d, opt) => require('./mietsteigerung')._rechnenStandard(userId, d, opt),
  aemter: (plz, ort) => require('../unterlagenService').aemterFuer(plz, ort),
  artRegel: (id) => { const A = require('../unterlagenService').ARTEN_MAP || {}; return A[id] ? A[id].regel : null; },
  unterlagen: (d) => require('../objektWissen').unterlagen(d),
  bestand: (d) => require('../objektEinordnung').istBestand(d),
  appLink: (ctx, w) => require('./integrationen').appLink(ctx, w)
};
let _deps = null;
function deps() { return _deps || STANDARD; }
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : null; }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function _json(w) { if (typeof w === 'string') { try { return JSON.parse(w); } catch (e) { return null; } } return w; }
/* Beträge wie objektRechnung.z(): der Punkt ist ein Tausender */
function betrag(v) { if (v == null || String(v).trim() === '') return null; const n = Number(String(v).replace(/\s|€/g, '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; }
/* Prozentsätze wie objektRechnung.dez() */
function dez(v) { if (v == null || String(v).trim() === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; }
const r0 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x));
const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
function fw(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }
function eur(x) { return x == null ? 'nicht berechnet' : Math.round(x).toLocaleString('de-DE') + ' €'; }
function zahlDe(x, st) { return Number(x).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: st == null ? 2 : st }); }
function ohneStrich(t) { return String(t == null ? '' : t).replace(/\s*[–—]\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/,\s*,/g, ','); }
function gefuellt(d, k) { const v = d[k]; return !(v == null || (typeof v === 'string' && v.trim() === '')); }
function _adresse(d) { return [[d.str, d.hnr].filter(Boolean).join(' '), [d.plz, d.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'ohne Anschrift'; }
function _einheiten(d) { const m = _json(d._mfh); const l = m && Array.isArray(m.einheiten) ? m.einheiten : []; return l.filter((e) => e && (betrag(e.wfl) > 0 || betrag(e.ist) > 0)); }
function gruppe(d) {
  const t = String(d.objart || '').toUpperCase();
  if (t === 'ETW') return 'etw';
  if (t === 'MFH') return 'mfh';
  if (/^(EFH|ZFH|DHH|RH)$/.test(t)) return 'haus';
  return t ? 'anderes' : null;
}

async function _objekt(userId, id) {
  if (!UUID.test(String(id || ''))) return null;
  const r = await deps().query('SELECT id, seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!r || !r.rowCount) return null;
  return { id: r.rows[0].id, nummer: r.rows[0].seq_no || null, d: _json(r.rows[0].data) || {} };
}

/** Kennzahlen einer Rechnung, die wir vergleichen */
function messwerte(r) {
  if (!r || !r.ok) return null;
  const k = r.kennzahlen || {}, q = r.quickcheck || {};
  return { score: q.score != null ? q.score : null, stufe: q.stufe || null, cashflow_monat: k.cashflow_vor_steuer_monat, nettorendite: k.nettorendite,
    dscr: k.dscr, ltv: k.ltv, ek_bedarf: k.ek_bedarf, fehlt: q.fehlt || null };
}
function delta(v, n) {
  if (!v || !n) return null;
  const d = (a, b) => (a == null || b == null ? null : b - a);
  return { score: r1(d(v.score, n.score)), cashflow_monat: r0(d(v.cashflow_monat, n.cashflow_monat)), nettorendite: r2(d(v.nettorendite, n.nettorendite)) };
}

/* ── Die Hebel: Eingaben, die der Kern rechnet ──────────────────────────
   luecke(d, R, ctx) → null (keine Lücke) oder { was_fehlt, blockiert? }
   stoeren(d, R)     → Kopie von d mit genau einer verschobenen Eingabe (der Prüfschritt) oder null */
const HEBEL = [
  { id: 'bewirtschaftung', thema: 'Hausgeld bzw. Bewirtschaftungskosten',
    luecke: (d, R) => {
      if (!R.bwk || !R.bwk.da) return { was_fehlt: 'Keine Bewirtschaftungskosten am Objekt (Hausgeld, Grundsteuer, Verwaltung, Instandhaltung).', blockiert: true };
      if (R.bwk.art === 'nkm' || R.bwk.art === 'kp') return { was_fehlt: 'Bewirtschaftung nur pauschal in Prozent angesetzt, keine Abrechnung.' };
      if (gruppe(d) === 'etw' && !gefuellt(d, 'hg_ul') && !gefuellt(d, 'hg_nul')) return { was_fehlt: 'Hausgeld der Wohnung nicht aufgeteilt in umlagefähig und nicht umlagefähig.' };
      return null;
    },
    test: 'nicht umlagefähige Kosten 20 % höher',
    stoeren: (d, R) => {
      if (!R.bwk || !R.bwk.da) return null;
      const x = Object.assign({}, d);
      if (R.bwk.art === 'nkm') { x.bwk_nul_pct = fw((dez(d.bwk_nul_pct) || 0) * 1.2); return x; }
      if (R.bwk.art === 'kp') { x.bwk_kp_pct = fw((dez(d.bwk_kp_pct) || 0) * 1.2); return x; }
      x.nul_sonst = fw((betrag(d.nul_sonst) || 0) + 0.2 * (R.bwk.nul || 0)); return x;
    },
    dokument: (g) => g === 'etw' ? 'Hausgeldabrechnung des Vorjahres und aktueller Wirtschaftsplan' : 'Nebenkostenabrechnung, Grundsteuerbescheid, Versicherungsschein',
    wer: 'makler', feld: (g) => g === 'etw' ? ['hg_ul', 'hg_nul'] : ['nul_sonst', 'grundsteuer'] },
  { id: 'zins', thema: 'Zins und Tilgung der Finanzierung',
    luecke: (d, R) => {
      if (!R.zins || !R.tilg) return { was_fehlt: 'Kein Zinssatz bzw. keine Tilgung am Objekt und keine Vorgabe im Konto.', blockiert: true };
      if (R.zins.quelle !== 'am Objekt' || R.tilg.quelle !== 'am Objekt') return { was_fehlt: 'Zins bzw. Tilgung nicht vom Angebot der Bank, sondern aus ' + (R.zins.quelle !== 'am Objekt' ? R.zins.quelle : R.tilg.quelle) + '.' };
      return null;
    },
    test: 'Zins 1 Prozentpunkt höher',
    stoeren: (d, R) => (R.zins ? Object.assign({}, d, { d1z: fw(R.zins.wert + 1), d1t: fw(R.tilg.wert) }) : null),
    dokument: () => 'Finanzierungsangebot der Bank (Zins, Tilgung, Zinsbindung, Auszahlungskurs)', wer: 'nutzer', feld: () => ['d1z', 'd1t', 'd1_bindj'],
    werkzeug: 'marktzinsen' },
  { id: 'darlehen', thema: 'Darlehen und Eigenkapital',
    luecke: (d, R) => (R.darlehenAbgeleitet ? { was_fehlt: 'Darlehen nicht eingetragen, abgeleitet aus Gesamtinvestition minus Eigenkapital.' } : null),
    test: 'Darlehen 10 % höher',
    stoeren: (d, R) => (R.darlehenGesamt > 0 ? Object.assign({}, d, { d1: fw((R.darlehen || R.darlehenGesamt) * 1.1) }) : null),
    dokument: () => 'Finanzierungsangebot der Bank und Eigenkapitalnachweis', wer: 'nutzer', feld: () => ['d1', 'ek'] },
  { id: 'miete', thema: 'Miete und Mietverträge',
    luecke: (d) => {
      const E = _einheiten(d);
      const mitVertrag = E.length ? E.filter((e) => e.mv_art || e.mv_beginn).length : (gefuellt(d, 'mv_art') || gefuellt(d, 'mv_beginn') ? 1 : 0);
      const soll = E.length || 1;
      /* Herkunft der Miete am Objekt (_dp_herkunft.nkm, z. B. aus der Mietannahme der Akquise: „Miete angenommen: …“) */
      const hk = _json(d._dp_herkunft);
      if (hk && typeof hk === 'object' && /angenommen/i.test(String(hk.nkm || '')))
        return { was_fehlt: 'Kaltmiete nur angenommen, nicht aus Mietverträgen.' };
      if (mitVertrag < soll) return { was_fehlt: 'Mietverträge fehlen (' + mitVertrag + ' von ' + soll + (E.length ? ' Wohnungen' : ' Einheit') + ' mit Vertragsangaben), die Miete ist nicht belegt.' };
      return null;
    },
    test: 'Kaltmiete 10 % niedriger',
    stoeren: (d, R) => (R.nkm > 0 ? Object.assign({}, d, { nkm: fw(R.nkm * 0.9) }) : null),
    dokument: () => 'Mietverträge mit Nachträgen, Mieterliste mit Zahlungsstand, letzte Mieterhöhungen', wer: 'makler', feld: () => ['nkm'],
    werkzeug: 'mietspiegel' },
  { id: 'wert', thema: 'Verkehrswert (Wertpuffer)',
    luecke: (d, R) => (R.wpAngenommen ? { was_fehlt: 'Kein Verkehrswert aus Gutachten, Bank oder Marktbericht. Der Kern nimmt 5 % Wertpuffer an.' } : null),
    test: 'Wertpuffer 0 statt 5 % (Verkehrswert gleich Kaufpreis)',
    stoeren: (d, R) => (R.wpAngenommen ? Object.assign({}, d, { svwert: fw(R.kp), svw_herkunft: 'eigene', bankval: '' }) : null),
    dokument: () => 'Verkehrswert: Marktbericht Stufe 3 (braucht Bodenrichtwert, bei Häusern die Bruttogrundfläche) oder Gutachten', wer: 'dealpilot', feld: () => ['svwert', 'svw_herkunft'],
    werkzeug: 'marktbericht_preis' },
  { id: 'sanierung', thema: 'Sanierungsbedarf',
    luecke: (d) => {
      const bj = parseInt(d.baujahr, 10);
      if (gefuellt(d, 'san') || d.fesh_f === true || d.fesh_f === 'true') return null;
      if (!(bj > 1000)) return { was_fehlt: 'Weder Baujahr noch Sanierungskosten am Objekt.' };
      return (new Date().getFullYear() - bj) >= 25 ? { was_fehlt: 'Baujahr ' + bj + ', aber keine Sanierungskosten eingetragen (auch keine Null).' } : null;
    },
    test: 'je 10.000 € Sanierung',
    stoeren: (d) => Object.assign({}, d, { san: fw((betrag(d.san) || 0) + 10000) }),
    dokument: () => 'Einschätzung eines Fachmanns, Bauakte, Nachweise der Modernisierungen, Energieausweis', wer: 'besichtigung', feld: () => ['san'],
    werkzeug: 'sanierung_lesen' },
  { id: 'mietsteigerung', thema: 'Mietsteigerung p.a.',
    luecke: (d) => (gefuellt(d, 'mietstg') ? null : { was_fehlt: 'Keine Mietsteigerung am Objekt. Der Score rechnet mit 1,5 % p.a., die Projektion der App mit 0 %.' }),
    test: 'Mietsteigerung 0 statt 1,5 % p.a.',
    stoeren: (d) => (gefuellt(d, 'mietstg') ? null : Object.assign({}, d, { mietstg: '0' })),
    dokument: () => 'Mietverträge (Staffel, Index), Mietspiegel der Gemeinde', wer: 'nutzer', feld: () => ['mietstg'],
    werkzeug: 'mietsteigerung_lesen' }
];

/* ── Lücken, die der Kern nicht rechnet ─────────────────────────────── */
function risikoLuecken(d, u) {
  const g = gruppe(d), L = [];
  const bl = u && u.baulasten;
  if (!bl || typeof bl === 'string' && /^Keine Baulastenauskunft/.test(bl)) {
    L.push({ id: 'baulasten', thema: 'Baulasten', was_fehlt: 'Keine Auskunft aus dem Baulastenverzeichnis in den Unterlagen.',
      risiko: 'Eine Baulast steht nicht im Grundbuch. Sie kann Bebauung, Stellplätze oder Abstandsflächen binden und den Wert mindern.',
      dokument: 'Auskunft aus dem Baulastenverzeichnis', wer: 'amt', amt_art: 'baulasten' });
  }
  if (!(u && Array.isArray(u.abt2_lasten) && u.abt2_lasten.length) && !(u && u.grundschulden)) {
    L.push({ id: 'grundbuch', thema: 'Grundbuch', was_fehlt: 'Kein ausgewerteter Grundbuchauszug (Abteilung II Lasten und Beschränkungen).',
      risiko: 'Wegerechte, Wohnrechte, Vorkaufsrechte oder Nießbrauch in Abteilung II gehen mit dem Kauf über.',
      dokument: 'Aktueller Grundbuchauszug (Bank verlangt ihn nicht älter als drei Monate)', wer: 'makler', amt_art: 'grundbuch' });
  }
  if (!gefuellt(d, 'ds2_energie') && !(u && Array.isArray(u.fakten) && u.fakten.some((f) => /Energie/i.test(f)))) {
    L.push({ id: 'energieausweis', thema: 'Energieausweis', was_fehlt: 'Keine Energieklasse am Objekt und kein ausgewerteter Energieausweis.',
      risiko: 'Ohne Energieausweis bleiben Heizungs- und Dämmpflichten nach dem Gebäudeenergiegesetz und der Sanierungsbedarf offen.',
      dokument: 'Energieausweis (der Verkäufer muss ihn spätestens bei der Besichtigung vorlegen)', wer: 'makler', feld: ['ds2_energie'], werkzeug: 'objekt_energie' });
  }
  if (g === 'etw') {
    if (!gefuellt(d, 'weg_r') && !(u && u.weg && u.weg.ruecklage)) {
      L.push({ id: 'ruecklage', thema: 'Erhaltungsrücklage der Gemeinschaft', was_fehlt: 'Kein Stand der Erhaltungsrücklage und kein Rücklagenanteil im Hausgeld.',
        risiko: 'Eine dünne Rücklage bei anstehenden Maßnahmen führt zu Sonderumlagen, die der Käufer ab dem Übergang trägt.',
        dokument: 'Jahresabrechnung mit Stand der Erhaltungsrücklage, Wirtschaftsplan', wer: 'makler', feld: ['weg_r'] });
    }
    if (!(u && u.weg)) {
      L.push({ id: 'weg_protokolle', thema: 'Protokolle der Eigentümerversammlung', was_fehlt: 'Keine ausgewerteten Protokolle der letzten Jahre.',
        risiko: 'Beschlossene oder geplante Maßnahmen und Streit in der Gemeinschaft stehen nur in den Protokollen.',
        dokument: 'Protokolle der Eigentümerversammlungen der letzten drei Jahre, Teilungserklärung mit Nachträgen', wer: 'makler' });
    }
  }
  if (g === 'haus' || g === 'mfh' || g === 'anderes') {
    if (!gefuellt(d, 'brw') && !gefuellt(d, 'brw_manuell')) {
      L.push({ id: 'brw', thema: 'Bodenrichtwert', was_fehlt: 'Kein Bodenrichtwert am Objekt.', risiko: 'Ohne Bodenwert rechnen Sach- und Ertragswert nicht, der Verkehrswert bleibt offen.',
        dokument: 'Bodenrichtwertauskunft des Gutachterausschusses', wer: 'amt', amt_art: 'gutachterausschuss', feld: ['brw_manuell'], werkzeug: 'wohnung_bewerten' });
    }
    if (!gefuellt(d, 'bgf')) {
      L.push({ id: 'bgf', thema: 'Bruttogrundfläche', was_fehlt: 'Keine Bruttogrundfläche am Objekt.', risiko: 'Ohne Bruttogrundfläche rechnet der Sachwert nicht.',
        dokument: 'Flächenberechnung aus der Bauakte (DIN 277)', wer: 'dealpilot', feld: ['bgf'], ableitung: 'bgf', amt_art: 'bauakte' });
    }
  }
  return L;
}

const WER = { makler: 'Frage an Makler bzw. Verkäufer', nutzer: 'Frage an dich (bzw. deine Bank)', amt: 'Anfrage beim Amt', besichtigung: 'bei der Besichtigung klären', dealpilot: 'DealPilot kann es ableiten oder ermitteln' };

/* Unterlagen für die Bank: dieselbe Liste wie die Bankfassung der App (dp-dokumente.js), bei Wohnungseigentum ergänzt */
function bankUnterlagen(d) {
  const eb = d._erbpacht === true || d._erbpacht === 'true';
  const l = ['Aktueller Grundbuchauszug (nicht älter als drei Monate)', 'Flurkarte bzw. Lageplan',
    eb ? 'Erbbaurechtsvertrag mit allen Nachträgen, Erbbaugrundbuchauszug, Zustimmung des Grundstückseigentümers zur Belastung' : null,
    'Wohnflächenberechnung und Berechnung des umbauten Raums bzw. der Bruttogrundfläche', 'Bauzeichnungen (Grundrisse, Schnitte, Ansichten) und Baubeschreibung', 'Energieausweis',
    'Aktuelle Fotos innen und außen', 'Nachweise zu Modernisierungen seit dem Baujahr', 'Darlehensverträge und aktuelle Jahreskontoauszüge aller Darlehen',
    'Nachweis der Gebäudeversicherung', 'Einkommensnachweise und Selbstauskunft'];
  if (gruppe(d) === 'etw') l.push('Bei Wohnungseigentum zusätzlich: Teilungserklärung mit Aufteilungsplan, Wirtschaftsplan, Protokolle der letzten Versammlungen');
  return l.filter(Boolean);
}

/** Amt je Art aus der Ernte der Gemeinde, sonst nur die Zuständigkeitsregel (nie ein erfundener Name) */
function amtAus(liste, art) {
  const a = (liste || []).find((x) => x && x.art === art);
  if (a) {
    return { art: art, behoerde: a.behoerde || null, abteilung: a.abteilung || undefined, kanal: a.kanal || null,
      online: a.antrag_url || undefined, telefon: a.telefon || undefined, gebuehr: a.gebuehr || 'nicht angegeben', fuer_ganze_gemeinde: a.gemeindeweit ? true : undefined };
  }
  const regel = deps().artRegel(art);
  return regel ? { art: art, behoerde: null, zustaendig: ohneStrich(regel), hinweis: 'Für diese Gemeinde ist noch keine Stelle hinterlegt.' } : null;
}

/* ── ankauf_sparring ─────────────────────────────────────────────────── */
async function ankauf_sparring(ctx, a) {
  a = a || {};
  const o = await _objekt(ctx.userId, a.id);
  if (!o) return { ok: false, gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste (nur eigene Objekte).' };
  if (ctx.merkeObjekt) ctx.merkeObjekt(o.id);
  const d = o.d, g = gruppe(d);
  if (deps().bestand(d)) {
    return { ok: false, bestand: true, objekt_id: o.id,
      hinweis: 'Das Objekt ist im Bestand (gewonnen). Das Sparring ist für den Ankauf. Im Bestand gilt halten und optimieren: objekt_cockpit, cashflow_hebel, mieterhoehung_berechnen.' };
  }
  const basis = await deps().rechnen(ctx.userId, d, { bestand: false });
  if (!basis || !basis.ok) {
    return { ok: false, objekt_id: o.id, fehlt: basis && basis.fehlt,
      hinweis: ohneStrich((basis && basis.hinweis) || 'Keine Rechnung möglich.') + ' Ohne Kaufpreis und Kaltmiete kein Sparring. Frag danach und trage sie mit felder_aendern ein (Rückfrage, Ja).' };
  }
  const R = basis._R || {};
  const v = messwerte(basis);

  /* 1 · Lücken mit gemessener Wirkung */
  const luecken = [];
  for (const h of HEBEL) {
    let l = null;
    try { l = h.luecke(d, R); } catch (e) { l = null; }
    if (!l) continue;
    const e = { id: h.id, thema: h.thema, was_fehlt: l.was_fehlt, wer: h.wer, wer_text: WER[h.wer], dokument: h.dokument(g), felder: h.feld(g), werkzeug: h.werkzeug || undefined };
    if (l.blockiert) {
      e.wirkung = { art: 'blockiert', text: 'Ohne diese Angabe rechnet DealPilot keinen Deal-Score.' };
    } else {
      let x = null;
      try { x = h.stoeren(d, R); } catch (err) { x = null; }
      const n = x ? messwerte(await deps().rechnen(ctx.userId, x, { bestand: false })) : null;
      const dl = delta(v, n);
      e.wirkung = dl ? { art: 'gemessen', test: h.test, score: dl.score, cashflow_monat: dl.cashflow_monat, nettorendite: dl.nettorendite,
        text: 'Prüfschritt ' + h.test + ': Score ' + (dl.score == null ? 'ohne Score' : (dl.score > 0 ? '+' : '') + zahlDe(dl.score, 1)) + ', Cashflow '
          + (dl.cashflow_monat == null ? 'nicht berechnet' : (dl.cashflow_monat > 0 ? '+' : '') + eur(dl.cashflow_monat) + ' im Monat') + '. Der Prüfschritt ist ein Maß, kein Wert für das Objekt.' }
        : { art: 'nicht_messbar', text: 'Am Kern nicht messbar.' };
    }
    luecken.push(e);
  }
  /* 2 · Lücken, die der Kern nicht rechnet */
  let u = null; try { u = deps().unterlagen(d); } catch (e) { u = null; }
  risikoLuecken(d, u).forEach((l) => luecken.push(Object.assign({}, l, { wer_text: WER[l.wer], wirkung: { art: 'nicht_im_kern', text: l.risiko } })));
  luecken.forEach((l) => { delete l.risiko; });
  /* Sortierung: blockiert, dann gemessen nach |Score|, dann |Cashflow|, dann Risiken */
  const rang = (l) => (l.wirkung.art === 'blockiert' ? 0 : l.wirkung.art === 'gemessen' ? 1 : 2);
  luecken.sort((x, y) => rang(x) - rang(y)
    || (Math.abs((y.wirkung.score) || 0) - Math.abs((x.wirkung.score) || 0))
    || (Math.abs((y.wirkung.cashflow_monat) || 0) - Math.abs((x.wirkung.cashflow_monat) || 0)));

  /* 3 · Vorschlag und Weg je Lücke */
  let aemter = [];
  if (luecken.some((l) => l.amt_art)) { try { aemter = await deps().aemter(d.plz, d.ort); } catch (e) { aemter = []; } }
  luecken.forEach((l, i) => {
    l.rang = i + 1;
    if (l.ableitung) l.vorschlag = { art: 'ableitung', naechster_vorschlag: { name: 'feld_vorschlag', arguments: { id: o.id, feld: l.ableitung } },
      text: 'DealPilot leitet einen gekennzeichneten Vorschlag ab (feld_vorschlag), Rückfragen an den Nutzer stellen, übernehmen nur über naechster_aufruf.' };
    else if (l.werkzeug === 'marktbericht_preis') l.vorschlag = { art: 'werkzeug', werkzeug: 'marktbericht_preis',
      text: 'Kostenlos zuerst wohnung_bewerten. Der Marktbericht kostet Kontingent: erst marktbericht_preis, Preis nennen, Ja abwarten.' };
    else if (l.werkzeug) l.vorschlag = { art: 'werkzeug', werkzeug: l.werkzeug, text: 'Zur Einordnung ' + l.werkzeug + ' aufrufen, die Zahl kommt von dort.' };
    if (l.felder && l.felder.length && !l.ableitung) {
      l.uebernehmen = { werkzeug: 'felder_aendern', felder: l.felder,
        hinweis: 'Nur mit dem Wert, den der Nutzer nennt oder der im Dokument steht. felder_aendern zeigt alt und neu, gespeichert erst nach dem Ja.' };
    }
    if (l.amt_art) { const am = amtAus(aemter, l.amt_art); if (am) l.amt = am; }
    delete l.amt_art; delete l.ableitung;
  });

  /* 4 · Sparringsfragen, nur aus den Zahlen */
  const q = basis.quickcheck || {}, k = basis.kennzahlen || {};
  const S = { verhandlung: [], risiken: [], vor_besichtigung: [], bank: { will_sehen: bankUnterlagen(d), kennzahlen: {} } };
  if (q.zielpreis != null && R.kp > 0 && q.zielpreis < R.kp) {
    S.verhandlung.push('Der Quick-Check sieht den Zielpreis bei ' + eur(q.zielpreis) + ', ' + zahlDe(q.noetige_preissenkung_pct, 1) + ' % unter dem Angebot von ' + eur(R.kp)
      + '. Grundlage: ' + ohneStrich(q.zielpreis_grund || 'Quick-Check') + '. Mit welchem ersten Angebot gehst du rein, und was ist deine Obergrenze?');
  } else if (q.zielpreis != null) {
    S.verhandlung.push('Der Kaufpreis erfüllt laut Quick-Check alle Grenzen. Willst du trotzdem verhandeln, und womit?');
  }
  luecken.filter((l) => l.wirkung.art === 'gemessen' && l.wirkung.cashflow_monat != null && Math.abs(l.wirkung.cashflow_monat) >= 1).slice(0, 2).forEach((l) => {
    S.verhandlung.push(l.thema + ' ist ein Hebel. Prüfschritt ' + l.wirkung.test + ': der Cashflow ändert sich um ' + eur(Math.abs(l.wirkung.cashflow_monat)) + ' im Monat. Was sagt '
      + (l.wer === 'makler' ? 'der Makler' : 'die Unterlage') + ' dazu (' + l.dokument + ')?');
  });
  if (k.cashflow_vor_steuer_monat != null && k.cashflow_vor_steuer_monat < 0) S.risiken.push('Der Cashflow vor Steuer liegt bei ' + eur(k.cashflow_vor_steuer_monat) + ' im Monat. Wie trägst du den Fehlbetrag, und wie lange?');
  /* Ampeln des Kerns (mit den Schwellen des Profils), keine eigene Grenze */
  const amp = (id) => (q.kennzahlen_ampel || []).find((x) => x && x.id === id);
  const aD = amp('dscr'), aL = amp('ltv');
  if (aD && aD.ampel && aD.ampel !== 'gruen') S.risiken.push('Der Schuldendienstdeckungsgrad (DSCR) liegt bei ' + aD.wert + ', Ampel ' + aD.ampel + ' (' + aD.skala + '). Rechnet die Bank mit mehr Eigenkapital oder einer längeren Tilgung?');
  if (aL && aL.ampel && aL.ampel !== 'gruen') S.risiken.push('Der Beleihungsauslauf (LTV) liegt bei ' + aL.wert + ', Ampel ' + aL.ampel + ' (' + aL.skala + '). Wie viel Eigenkapital legst du nach, wenn die Bank niedriger bewertet?');
  luecken.filter((l) => l.wirkung.art === 'blockiert').forEach((l) => S.risiken.push(l.thema + ' fehlt, deshalb gibt es noch keinen Deal-Score. Ohne das ist jede Entscheidung offen.'));
  luecken.filter((l) => l.wirkung.art === 'nicht_im_kern').slice(0, 3).forEach((l) => S.risiken.push(l.thema + ': ' + l.wirkung.text));
  luecken.filter((l) => l.wer === 'makler' || l.wer === 'besichtigung').forEach((l) => S.vor_besichtigung.push((l.wer === 'besichtigung' ? 'Vor bzw. bei der Besichtigung klären: ' : 'Beim Makler anfordern: ') + l.dokument + '.'));
  ['dscr', 'ltv', 'ek_bedarf', 'cashflow_vor_steuer_monat', 'nettorendite'].forEach((x) => { if (k[x] != null) S.bank.kennzahlen[x] = k[x]; });
  S.bank.frage = 'Die Bank prüft Beleihungsauslauf und Kapitaldienst' + (k.ek_bedarf != null ? ', dein Eigenkapitalbedarf liegt laut Rechnung bei ' + eur(k.ek_bedarf) : '') + '. Liegen die Unterlagen oben vollständig vor?';
  ['verhandlung', 'risiken', 'vor_besichtigung'].forEach((x) => { S[x] = S[x].map(ohneStrich); });

  return { ok: true, objekt: { id: o.id, nummer: o.nummer || undefined, adresse: _adresse(d), objektart: d.objart || null },
    stand: { kaufpreis: R.kp, score: v.score, stufe: v.stufe, ampel: q.ampel || null, empfehlung: q.empfehlung || null, zielpreis: q.zielpreis,
      cashflow_vor_steuer_monat: k.cashflow_vor_steuer_monat, nettorendite: k.nettorendite, dscr: k.dscr, fehlt: q.fehlt || undefined },
    annahmen: basis.annahmen || [],
    luecken: luecken,
    anzahl: { luecken: luecken.length, blockiert: luecken.filter((l) => l.wirkung.art === 'blockiert').length,
      gemessen: luecken.filter((l) => l.wirkung.art === 'gemessen').length, risiken: luecken.filter((l) => l.wirkung.art === 'nicht_im_kern').length },
    sparring: S,
    link: deps().appLink(ctx, { zu: '1', obj: o.id }),
    hinweis: 'Zahlen aus den Rechenkernen der App, nichts gespeichert, kein Kontingent. Die Wirkung je Lücke ist eine Empfindlichkeit mit festem Prüfschritt '
      + '(test), kein Wert für das Objekt. Reihenfolge: was den Score blockiert, dann nach gemessener Wirkung, dann Risiken ohne Zahl. Je Lücke: Dokument, '
      + 'wer es hat, Weg zum Amt (amt, nur hinterlegte Stellen), Vorschlag (feld_vorschlag) oder Frage. Übernehmen nur über felder_aendern bzw. naechster_aufruf '
      + 'mit dem Ja des Nutzers, nie Platzhalterwerte senden. Sparringsfragen dem Nutzer stellen, Zahlen wörtlich übernehmen, keine eigenen schätzen.' };
}

const WERKZEUGE = [
  { name: 'ankauf_sparring', stufe: 'lesen', fn: ankauf_sparring, titel: 'Sparring für den Ankauf',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    beschreibung: 'Sparringspartner für ein Objekt im Ankauf: listet, was für eine belastbare Entscheidung fehlt (Hausgeld, Rücklage, Mietverträge, '
      + 'Finanzierung, Sanierung, Energieausweis, Baulasten, Grundbuch, Bodenrichtwert, Bruttogrundfläche), sortiert nach der Wirkung, die DealPilot am '
      + 'Rechenkern misst (Empfindlichkeit mit festem Prüfschritt). Je Lücke das Dokument, wer es hat, der Weg zum Amt, ein Vorschlag (feld_vorschlag) '
      + 'oder die Frage. Dazu Sparringsfragen zu Verhandlung, Risiken, Besichtigung und Bank, nur aus den gerechneten Zahlen. Schreibt nichts, kostet nichts. '
      + 'Wann nehmen: „was fehlt mir noch für die Entscheidung?“, „sei mein Sparringspartner für Objekt 7“, „worauf muss ich vor der Besichtigung achten?“, '
      + '„was will die Bank sehen?“. Wann nicht: Objekt im Bestand (objekt_cockpit, cashflow_hebel), nur die fehlenden Felder für die Wertermittlung '
      + '(felder_fehlend), nur die Kennzahlen (quickcheck_auswertung).',
    parameter: { type: 'object', properties: { id: { type: 'string', description: 'Objekt-UUID (36 Zeichen) aus objekte_liste. Nie erfinden.' } },
      required: ['id'], additionalProperties: false } }
];

function registrieren(eigene) { WERKZEUGE.forEach((w) => { if (!eigene.some((x) => x.name === w.name)) eigene.push(w); }); }

module.exports = { WERKZEUGE, registrieren, ankauf_sparring, HEBEL, risikoLuecken, bankUnterlagen, _setzeDeps };
