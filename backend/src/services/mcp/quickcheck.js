'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/quickcheck.js — v6090 · Quick-Check im Claude-Connector mit der kompletten Auswertung der App
 *
 * Marcel 04.12.2026: „Mir fehlt im MCP, wenn wir einen Quick-Check machen, die komplette Auswertung, wie wir sie im
 * Quick-Check haben. Also wirklich die Bewertung mit Ersteinschätzung, dem Score, Preis in der Marktspanne, dem Zustand der
 * Modernisierung, Rendite, ‚Finanzierung trägt sich‘, auch Zielkaufpreis, angesetzte Miete und was dafür und dagegen
 * spricht.“ Dazu (Rückmeldung zur Ansicht): volle Breite, „Annahmen ändern“ als Eingabemaske mit allen Feldern,
 * Diagramme und Kacheln vergrößerbar, das Urteil als Abschlusskarte.
 *
 * KEINE ZWEITE RECHNUNG. Gerechnet wird mit js/qc-auswertung.js, das der Quick-Check der App seit v6090 selbst aufruft
 * (aus quickcheck-app.html herausgelöst), gespiegelt nach backend/src/generated/rechenkerne/ (tools/rechenkerne-spiegeln.mjs):
 *   Kaufnebenkosten       QcAuswertung.knkSaetze (Grunderwerbsteuer aus der PLZ, Notar und Grundbuch nach GNotKG)
 *   Eigenkapital          QcAuswertung.ekAuto (Beleihungsknopf, Vorgabe 100 % wie im Quick-Check)
 *   Mietkette             QcAuswertung.mietpotenzial (DpMietpotenzial, Landesverordnungen, Mietspiegel-Route wie die App)
 *   Score                 QcAuswertung.score → DpQcScore → DealKpis, DealScore.computeFromKpis (Gewichte des Kontos)
 *   Cashflow-null-Preis   QcAuswertung.kpCf0 (Suche über die echte Rechnung)
 *   Dafür/Dagegen         QcAuswertung.prosCons, Urteil QcAuswertung.urteil (QcHeuristik.empfehlung)
 *   Bewertungskarte       QcAuswertung.bewertung (Prüfsteine, Zielkaufpreis, angesetzte Miete, Mietpotenzial)
 * Einstellungen kommen als Parameter: Investmentprofil (flowProfil, Vorgaben aus config.js über frontend-konstanten.json),
 * Lageprofil, Score-Gewichte, Ampel-Schwellen (schwellen.js), Marktzins nach Beleihung (bauzinsService, dieselben Bausteine
 * wie indicative-zins.js der App).
 *
 * Fehlt eine Pflichtangabe des Quick-Checks, gibt es eine Rückfrage, keine Annahme. Zustand „keine Angabe“: die Zeile
 * Zustand und Modernisierung entfällt (qc-fix-1). Nichts wird gespeichert.
 * ═══════════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const UI_URI = 'ui://dealpilot/quickcheck-v7420.html';   /* v7420 · Neu rechnen als Knopf statt Absenden (Sandbox ohne allow-forms), Vorgang geht mit, Score-Kreis in Hex · v7370 · Karte Szenarien (Ist, Bestand möglich, Neuvermietung denkbar) und Ist beim Übernehmen · v7340 · So gerechnet nennt die Zielrendite und ihre Herkunft · v7330 · Mietpotenzial bei Leerstand getrennt (Bestand, Neuvermietung leer, zusammen) · v7320a · So gerechnet ohne Doppelung bei den eigenen Angaben · v7320 · beides zusammen · v7300 · So gerechnet (Herkunft, Annahmen, Marktpreisindikation, Löschdatum) · v7310 · Leerstand aus der Mieterliste, Neu rechnen, Mieten je Wohnung · v7140 · Unterlagen dazu hochladen · v7130 · Ja/Nein-Karte zur Marktpreisindikation · v6170 · Ansicht kennzeichnet die angenommene Miete */
const UI_DATEI = path.join(__dirname, 'ui', 'quickcheck.html');

const rk = () => require('../rechenkerne');
function mb() { return require('../../routes/marktbericht'); }
let _konst = null;
function konst() { return _konst || (_konst = (require('../../generated/frontend-konstanten.json').daten || {})); }

/* ── Zugänge nach außen, im Prüfer ersetzbar ── */
const STANDARD = {
  profil: (uid) => require('../flowProfil').lesen(uid),
  bauzins: () => require('../bauzinsService').getBauzins(),
  ags: async (plz) => { const r = await mb().mbHolen('/ags', { plz }); const g = r && r.data && r.data.gemeinde_ags; return g ? String(g) : null; },
  mietspiegel: async (uid, q) => { const r = await mb().mietspiegelHolen(uid, q, { nurFrei: true }); return r && r.status === 200 && r.data && !r.data.error ? r.data : null; },
  /* v6130 · Marktbewertung, die akquise_expose am Vorgang gespeichert hat (nur eigener Vorgang) */
  akquiseKarte: async (uid, id) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
    const r = await require('../../db/pool').query("SELECT ergebnis->'akquise'->'mpi'->'karte' AS karte FROM mcp_einlesen WHERE id = $1 AND user_id = $2", [id, uid]);
    let k = r.rowCount ? r.rows[0].karte : null; if (typeof k === 'string') k = JSON.parse(k);
    return k && k.mw ? k : null;
  },
  /* v6170 · Mietannahme, die akquise_expose am Vorgang gespeichert hat (nur eigener Vorgang) */
  /* v7310 · Mieterliste eines Einlese-Vorgangs → Leerstand und Mieten je Wohnung (mcp/qcMieten.js, Kern wie mietpotenzial_objekt) */
  mietenVorgang: (ctx, id, e) => require('./qcMieten').fuerQuickcheck(ctx, id, e),
  /* v7350 · Baulasten des Einlese-Vorgangs (Baulastenauskunft), als Hinweis bzw. Risiko vor der Übernahme */
  baulastenVorgang: (ctx, id) => require('./dokumente').baulastenVorgang(ctx.userId, id),
  /* v7330 · Mieterliste eines eigenen gespeicherten Objekts (objekt_id) → Bestand und Neuvermietung getrennt, nur bei Leerstand */
  mietenObjekt: async (ctx, id) => {
    const r = await require('./mieterhoehung').rechnen(ctx, id);
    if (!r || !r.mfh || !r.zeilen.length) return null;
    const MP = require('./mietpotenzial');
    return require('./qcMieten').teileAus(r.zeilen.map((z) => MP.karte(z, r.mfh)));
  },
  akquiseMiete: async (uid, id) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
    const r = await require('../../db/pool').query("SELECT ergebnis->'akquise'->'miete_annahme' AS m FROM mcp_einlesen WHERE id = $1 AND user_id = $2", [id, uid]);
    let m = r.rowCount ? r.rows[0].m : null; if (typeof m === 'string') m = JSON.parse(m);
    return m && m.angenommen ? m : null;
  },
  /* marktvergleich-2 · gespeicherter Verkehrswert eines eigenen Objekts (Gutachten, Bank, Stufe 3) fürs Urteil, nur lesend */
  objektVerkehrswert: async (uid, id) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ''))) return { gefunden: false };
    const r = await require('../../db/pool').query('SELECT seq_no, data FROM objects WHERE id = $1 AND user_id = $2', [id, uid]);
    if (!r.rowCount) return { gefunden: false };
    let d = r.rows[0].data; if (typeof d === 'string') d = JSON.parse(d);
    return { gefunden: true, objektnummer: r.rows[0].seq_no || null, vw: require('../objektRechnung').verkehrswertAus(d || {}),
      lageklasse: d && d.lageklasse ? String(d.lageklasse).toUpperCase().charAt(0) : null,   /* v7340 · wie OBJ2QC lageklasse → qc_lageklasse */
      potenzial: potenzialGespeichert(d) };   /* v7370 · Ertragswert je Stufe aus der gespeicherten Potenzialanalyse (Stufe 3) */
  },
  faktorOhne: async (uid) => {
    try {
      const r = await require('../../db/pool').query("SELECT wert FROM user_settings WHERE user_id = $1 AND schluessel = 'browser_vorgaben'", [uid]);
      let w = r.rowCount ? r.rows[0].wert : null; if (typeof w === 'string') w = JSON.parse(w);
      const v = parseFloat(w && w.keys ? w.keys.dp_miete_neu_faktor : NaN);
      return [1.1, 1.15, 1.2].find((o) => Math.abs(o - v) < 0.001) || null;
    } catch (e) { return null; }
  }
};
let _deps = STANDARD;
function _setzeDeps(d) { _deps = d ? Object.assign({}, STANDARD, d) : STANDARD; }

/* ── Hilfen ── */
function zahl(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/\s|€|%/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const de = (x) => String(x).replace('.', ',');
const eur = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x)).toLocaleString('de-DE') + ' €');
const r2 = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);

/** Text aus den HTML-Stücken der Karte: <strong>, <b>, <a> und Entitäten raus, Links getrennt. */
function text(h, links) {
  let s = String(h == null ? '' : h);
  s = s.replace(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (m, url, t) => { if (links && url) links.push({ text: t.replace(/<[^>]+>/g, ''), url: url.replace(/&amp;/g, '&') }); return t; });
  s = s.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, '');
  return s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

/** DealPilotInvestmentProfile.get() der App: gesetzter Wert, sonst Vorgabe aus config.js (v3087/v2261-Regeln wie dort). */
function ipGet(ip, key) {
  const p = ip || {}, d = konst().investment_vorgaben || {};
  if (!p.nk_stand && ((key === 'notar_pct' && Number(p[key]) === 1.7) || (key === 'sonstige_nk_pct' && Number(p[key]) === 1.5))) return d[key];
  if (p[key] !== undefined && p[key] !== null && p[key] !== '') return p[key];
  if (key === 'notar_pct' && p.notar_grundbuch != null && p.notar_grundbuch !== '') {
    let gb = parseFloat(ipGet(p, 'grundbuch_pct')); if (!Number.isFinite(gb)) gb = 0.5;
    const alt = parseFloat(p.notar_grundbuch);
    if (Number.isFinite(alt)) return Math.max(0, Math.round((alt - gb) * 100) / 100);
  }
  return d[key];
}

/* Marktzins nach Beleihung: dieselbe Formel und dieselben Bausteine wie dpGetIndicativeZins(bindung, null, ltv) der App
   (Bund + Aufschlag + K + Zuschlag je Beleihungsauslauf, bauzinsService.matrix), Bindung wie IP.getZins (Vorgabe 10 J). */
function zinsAusMarkt(bz, bindung, ltv) {
  if (!bz || !(ltv > 0)) return null;
  const B = require('../bauzinsService');
  const ks = Object.keys((bz.formel && bz.formel.bund) || {}).map((k) => parseInt(k, 10)).filter(Number.isFinite).sort((a, b) => a - b);
  if (!ks.length) return null;
  let best = ks[0]; ks.forEach((k) => { if (Math.abs(k - bindung) < Math.abs(best - bindung)) best = k; });
  const m = B.matrix({ formel: bz.formel, maturities: [best] }, [ltv]);
  const z = m && m.saetze && m.saetze[best] ? m.saetze[best][ltv] : null;
  return Number.isFinite(z) && z > 0 ? z : null;
}

/* ── Eingaben (dieselben Felder wie der Quick-Check der App) ── */
const ARTEN = ['ETW', 'EFH', 'ZFH', 'MFH', 'DHH', 'RH', 'Gewerbe'];
const ZUSTAENDE = { gut: 'gut', normal: 'normal', mittel: 'normal', stark_sanierungsbeduerftig: 'stark_sanierungsbeduerftig', sanierungsbeduerftig: 'stark_sanierungsbeduerftig', keine_angabe: '' };
const BELEIHUNG = ['voll', '100', '95', '90', '85', '80'];

const PARAMETER = { type: 'object', additionalProperties: false, properties: {   /* Pflicht prüft das Werkzeug selbst: Rückfrage statt Schemafehler */
  kaufpreis: { type: 'number', description: 'Kaufpreis in Euro' },
  nettokaltmiete_monat: { type: 'number', description: 'Nettokaltmiete im Monat in Euro, gesamt (Ist oder erwartet)' },
  wohnflaeche: { type: 'number', description: 'Wohnfläche in m² (Pflicht im Quick-Check)' },
  plz: { type: 'string', description: 'Postleitzahl (Pflicht)' }, ort: { type: 'string', description: 'Ort (Pflicht)' },
  strasse: { type: 'string', description: 'Straße (für das Anlegen als Objekt)' }, hausnummer: { type: 'string', description: 'Hausnummer' },
  objektart: { type: 'string', enum: ARTEN },
  baujahr: { type: 'integer' },
  einheiten: { type: 'integer', description: 'Wohnungen (nur MFH, ZFH, DHH, EFH)' },
  zustand: { type: 'string', enum: ['gut', 'normal', 'stark_sanierungsbeduerftig', 'keine_angabe'], description: 'keine_angabe: Zustand und Modernisierung entfallen' },
  hausgeld_monat: { type: 'number', description: 'Hausgeld bzw. Bewirtschaftungskosten im Monat in Euro (Pflicht)' },
  nicht_umlagefaehig_prozent: { type: 'number', description: 'nicht umlagefähiger Anteil in % vom Hausgeld (Pflicht, sonst nicht_umlagefaehig_jahr)' },
  nicht_umlagefaehig_jahr: { type: 'number', description: 'alternativ: nicht umlagefähige Kosten in Euro im Jahr' },
  eigenkapital: { type: 'number', description: 'Eigenkapital in Euro (sonst nach der Beleihung)' },
  beleihung: { type: 'string', enum: BELEIHUNG, description: 'Darlehen in % vom Kaufpreis wie die Knöpfe im Quick-Check, voll = Kaufpreis und Nebenkosten (Vorgabe 100)' },
  zins: { type: 'number', description: 'Sollzins in % p.a. (sonst eigener Zins aus den Einstellungen bzw. Marktzins für die Beleihung)' },
  tilgung: { type: 'number', description: 'Anfangstilgung in % p.a. (sonst aus den Einstellungen)' },
  kaufnebenkosten_prozent: { type: 'number', description: 'Kaufnebenkosten in % (sonst Grunderwerbsteuer nach PLZ, Notar und Grundbuch, Makler wie im Quick-Check)' },
  makler_prozent: { type: 'number', description: 'Käuferprovision in % (ersetzt die Vorgabe aus den Einstellungen, 0 = provisionsfrei)' },
  sanierung: { type: 'number', description: 'Sanierungskosten in Euro (gehören zur Gesamtinvestition)' },
  leerstand_prozent: { type: 'number', description: 'Leerstand in % der Jahresmiete (sonst aus den Einstellungen)' },
  lageklasse: { type: 'string', enum: ['A', 'B', 'C'], description: 'Lageklasse, misst die Bruttorendite am Ziel der Klasse aus dem Lageprofil (ohne Angabe wie die App: Lageklasse des Objekts bei objekt_id, sonst Standard des Lageprofils, sonst B)' },
  miete_stellplatz_monat: { type: 'number', description: 'davon Stellplatz oder Garage im Monat in Euro (Mietvergleich nur mit der Wohnungsmiete)' },
  miete_kueche_monat: { type: 'number', description: 'davon Küche im Monat in Euro' },
  miete_sonstiges_monat: { type: 'number', description: 'davon Sonstiges im Monat in Euro' },
  ...require('./qcZusatz').PARAMETER_ZUSATZ,
  akquise_vorgang: { type: 'string', description: 'v6130 · vorgang aus akquise_expose: nimmt die dort gespeicherte Marktpreisindikation (Marktspanne) mit, kostet nichts' },
  marktbericht_report_id: { type: ['integer', 'string'], description: 'v7130 · report_id einer eigenen Marktpreisindikation (aus marktpreis_ohne_objekt_abrufen nach dem Ja des Nutzers): die Marktspanne kommt in die Auswertung, nichts wird erneut verbraucht' },
  cashflow_ziel_monat: { type: 'number', description: 'v7230 · gewünschter Cashflow vor Steuern im Monat in Euro (z. B. 0 oder 200): DealPilot sucht den Kaufpreis, bei dem er erreicht wird, mit derselben Rechnung wie der Kaufpreis für Cashflow null' },
  einlesen_vorgang: { type: 'string', maxLength: 40, description: 'v7310 · vorgang aus unterlagen_hochladen mit gelesener Mieterliste: DealPilot erkennt leere Wohnungen, nennt den Satz für die Neuvermietung und bietet das Neurechnen an (Mieten je Wohnung: mietpotenzial_objekt mit einlesen_vorgang). Nichts wird gespeichert' },
  objekt_id: { type: 'string', maxLength: 40, description: 'Objekt-UUID aus objekte_liste, wenn ein bestehendes Objekt geprüft wird: das Urteil (Preis über Markt, also verhandeln) misst den Kaufpreis dann an dessen gespeichertem Verkehrswert (Gutachten, Bank oder DealPilot-Bewertung), sonst am Durchschnitt der Gegend. Nichts wird gespeichert' }
} };

/* Was der Quick-Check als Pflicht führt (QcEngine FIELDS required): Rückfrage statt Annahme */
function pflichtPruefen(a) {
  const f = [];
  if (!(zahl(a.kaufpreis) > 0)) f.push({ feld: 'kaufpreis', frage: 'Wie hoch ist der Kaufpreis?' });
  if (!(zahl(a.nettokaltmiete_monat) > 0)) f.push({ feld: 'nettokaltmiete_monat', frage: 'Wie hoch ist die Nettokaltmiete im Monat?' });
  if (!(zahl(a.wohnflaeche) > 0)) f.push({ feld: 'wohnflaeche', frage: 'Wie groß ist die Wohnfläche in m²?' });
  if (!/^\d{5}$/.test(String(a.plz || '').trim())) f.push({ feld: 'plz', frage: 'Welche Postleitzahl hat das Objekt?' });
  if (!String(a.ort || '').trim()) f.push({ feld: 'ort', frage: 'In welchem Ort liegt das Objekt?' });
  if (!(zahl(a.hausgeld_monat) > 0)) f.push({ feld: 'hausgeld_monat', frage: 'Wie hoch ist das Hausgeld bzw. sind die Bewirtschaftungskosten im Monat?' });
  const p = zahl(a.nicht_umlagefaehig_prozent), j = zahl(a.nicht_umlagefaehig_jahr);
  if (!(p != null && p >= 0 && p <= 100) && !(j != null && j >= 0)) f.push({ feld: 'nicht_umlagefaehig_prozent', frage: 'Welcher Anteil davon ist nicht umlagefähig (in Prozent vom Hausgeld oder in Euro im Jahr)?' });
  return f;
}

const AMPEL = { ok: 'gruen', mid: 'gelb', bad: 'rot', '': 'neutral' };

/* v6130 · Schnappschuss der DealPilot-Marktbewertung (Stufe 1) wie die Karte des Quick-Checks (_mb_state.card). Nur die Teile, die
   QcAuswertung liest: mw (Spanne), abschlag (Angebotsabschlag des Berichts, v2367), mm (Marktmiete), rnd, zensus, macroRaw,
   makroGemessen. Wörtlich dieselbe Zuordnung wie mapCard() in frontend/js/dealpilot-mb-qc.js (Z. 195 bis 256), das selbst ein
   DOM-Modul ist und deshalb nicht gespiegelt werden kann. Fehlt der Abschlag im Bericht, setzt die App den Satz aus den Einstellungen
   (DealPilotAbschlag.anwenden), hier gilt dann der Satz des Kerns (QcHeuristik.marktwertBereinigt ohne Satz). */
function karteAusBericht(d, wflEingabe) {
  d = d || {};
  const mv = (d.valuation && d.valuation.market_value) || {};
  const rent = d.rent || {}, vin = (d.valuation && d.valuation.inputs) || {};
  const area = (d.ref && d.ref.living_area) || wflEingabe || 0;
  const out = { area: area };
  out.macroRaw = (d.macro && d.macro.score != null) ? d.macro.score : null;
  const z = d.zensus || {}, zg = z.gemeinde && z.gemeinde.leerstandsquote != null ? z.gemeinde : null, zk = z.kreis || null, zz = zg || zk;
  out.zensus = (zz && zz.leerstandsquote != null) ? { ebene: zg ? 'Gemeinde' : 'Kreis', name: zz.name || '', leer: zz.leerstandsquote } : null;
  out.makroGemessen = (d.macro && d.macro.gemessen != null) ? d.macro.gemessen : null;
  try { const rh = d.cross_check && d.cross_check.sachwert && d.cross_check.sachwert.restnutzungsdauer_herkunft;
    if (rh && rh.rnd_jahre != null) out.rnd = { jahre: rh.rnd_jahre, modernisierung: rh.modernisierung || null }; } catch (e) { /* ohne */ }
  if (mv.estimated != null) out.mw = { low: mv.low != null ? mv.low : Math.round(mv.estimated * 0.9), med: mv.estimated, high: mv.high != null ? mv.high : Math.round(mv.estimated * 1.1) };
  const rsqm = rent.median_per_sqm != null ? rent.median_per_sqm : (vin.market_rent_sqm != null ? vin.market_rent_sqm : null);
  if (rsqm != null && area) {
    const lo = rent.q25_per_sqm != null ? rent.q25_per_sqm : rsqm * 0.9, hi = rent.q75_per_sqm != null ? rent.q75_per_sqm : rsqm * 1.1;
    out.mm = { low: Math.round(lo * area), med: Math.round(rsqm * area), high: Math.round(hi * area), qm: Math.round(rsqm * 100) / 100 };   /* v6170 · qm für die Mietannahme */
  }
  const ab = mv && mv.angebot_abschlag;
  if (ab && ab.pct != null) out.abschlag = { pct: ab.pct, roh: { low: ab.roh && ab.roh.low, med: ab.roh && ab.roh.estimated, high: ab.roh && ab.roh.high },
    quelle: /eigene/.test(ab.herkunft || '') ? 'dein Wert' : (/rtlich/.test(ab.herkunft || '') ? 'örtliche Kauffälle' : 'Marktdurchschnitt') };
  return out.mw ? out : null;
}
/* Marktwert für das Urteil wie _qcUrteil der App (quickcheck-app.html, „mwRoh … marktwertBereinigt“, Mitte der Spanne) */
function marktwertAusKarte(Q, card) {
  if (!card || !card.mw) return { mw: null, mwGrund: null };
  const roh = (card.abschlag && card.abschlag.roh && card.abschlag.roh.med) || card.mw.med || 0;
  if (!(roh > 0) || !Q || !Q.marktwertBereinigt) return { mw: null, mwGrund: null };
  const kAb = card.abschlag && card.abschlag.pct != null ? card.abschlag : null;
  const herkunft = kAb ? (/dein/i.test(kAb.quelle || '') ? 'dein Wert aus den Einstellungen' : /rtlich/i.test(kAb.quelle || '') ? 'örtlich gemessen an den Kauffällen des Gutachterausschusses' : 'aktueller Marktdurchschnitt') : null;
  const b = Q.marktwertBereinigt(roh, 'angebot', kAb ? kAb.pct : null, herkunft);
  if (!b) return { mw: null, mwGrund: null };
  let mw = b.bereinigt;
  if (kAb && card.mw.med > 0) mw = card.mw.med;
  return { mw: mw, mwGrund: b.abschlag_pct > 0 ? b.grund : null };
}

/** Gemeinde und Mietspiegel-Anfrage wie die App (QcAuswertung.mietspiegelAnfrage, nur freie Werte). i im Format des Quick-Checks.
 *  v6130 eigene Funktion, damit akquise.js für die (abgeschaltete) Mietannahme genau dieselbe Anfrage stellt. */
async function mietspiegelZu(ctx, i, zustand) {
  const K = rk().qcKerne(), QA = K.QcAuswertung, DM = K.DpModernisierung;
  let ags = null, msRoh = null, fo = null;
  try { ags = await _deps.ags(i.plz); } catch (e) { ags = null; }
  const anf = ags ? QA.mietspiegelAnfrage(i, { ags: ags, modP: QA.modPunkte(DM.bestimmen({ zustand: zustand || null, zustand_quelle: 'eigene', ableitung: null, baujahr: i.bj, energieklasse: '' })), einheiten: i.einheiten }) : null;
  try { fo = await _deps.faktorOhne(ctx.userId); } catch (e) { fo = null; }
  if (anf) {
    const q = { ags: anf.ags, baujahr: String(anf.bj), wfl_objekt: String(anf.wfl) };
    if (anf.einheiten > 0) q.einheiten = String(anf.einheiten);
    if (anf.objart) q.objektart = anf.objart;
    if (anf.mod_punkte > 0) q.mod_punkte = String(anf.mod_punkte);
    if (fo && Math.abs(fo - 1.2) >= 0.001) q.faktor_ohne = String(fo);
    try { msRoh = await _deps.mietspiegel(ctx.userId, q); } catch (e) { msRoh = null; }
  }
  return { ags, msRoh, fo };
}
/** v6130 · Ortsübliche Vergleichsmiete für eine Mietannahme (nur akquise.js, Schalter akquise_miete_annehmen, Vorgabe aus):
 *  Mitte der Spanne aus QcAuswertung.vglAusMs, sonst ihr Wert. → { qm, monat, herkunft, quelle_art, wert_art } oder null */
async function vergleichsmiete(ctx, a) {
  const QA = rk().qcKerne().QcAuswertung;
  const wfl = zahl(a.wohnflaeche), bj = zahl(a.baujahr);
  if (!(wfl > 0) || !(bj > 1700) || !/^\d{5}$/.test(String(a.plz || ''))) return null;
  const art = ARTEN.find((x) => x.toUpperCase() === String(a.objektart || '').toUpperCase()) || '';
  const i = { plz: String(a.plz), ort: String(a.ort || ''), objektart: art, wfl: de(wfl), bj: String(Math.round(bj)), einheiten: zahl(a.einheiten) > 0 ? String(Math.round(zahl(a.einheiten))) : '' };
  const z = a.zustand != null ? (ZUSTAENDE[String(a.zustand)] != null ? ZUSTAENDE[String(a.zustand)] : '') : '';
  const { msRoh } = await mietspiegelZu(ctx, i, z);
  const v = QA.vglAusMs(msRoh);
  if (!v || !(v.qm > 0)) return null;
  const qm = v.mittel > 0 ? Math.round(v.mittel * 100) / 100 : v.qm;
  /* v6170 · Stand und Fortschreibung des Mietspiegels (Verzeichnis und Wertekopf), für die Kennzeichnung der Mietannahme */
  const w = (msRoh && msRoh.werte) || {};
  const stand = v.quelle_art === 'mietspiegel' ? (w.stand || w.gueltig_ab || (msRoh && (msRoh.stand || msRoh.gueltig_ab)) || null) : null;
  const fortTxt = v.quelle_art === 'mietspiegel' ? [w.art, w.stand, w.dokument, msRoh && msRoh.art, msRoh && msRoh.hinweis, msRoh && msRoh.titel, msRoh && msRoh.beleg]
    .concat(Array.isArray(w.hinweise) ? w.hinweise : []).filter(Boolean).map(String).join(' . ').replace(/\b(wird|werden|soll)\b[^.]*fortgeschrieben[^.]*/gi, '') : '';   /* künftige Fortschreibung zählt nicht */
  const fortgeschrieben = /fortgeschriebene[rnms]?\b|Fortschreibung (19|20)\d\d|(wurde|ist|per (VPI|Verbraucherpreisindex))\b[^.]{0,80}fortgeschrieben|(19|20)\d\d[^.]{0,40}fortgeschrieben/i.test(fortTxt);
  return { qm: qm, monat: Math.round(qm * wfl), herkunft: v.herkunft.replace(/, oberer (Spannenwert|Wert)/, ''), quelle_art: v.quelle_art, wert_art: v.mittel > 0 ? 'Mitte der Spanne' : 'Wert der Rechnung',
    stand: stand ? String(stand) : null, fortgeschrieben: fortgeschrieben };
}

/** Die Auswertung, wie sie der Quick-Check zeigt. opt.markt (nur intern, v6130): Schnappschuss karteAusBericht() einer
 *  Marktpreisindikation, dann wie in der App mit Marktspanne, Marktwert im Urteil und Marktmiete in der Mietkette. */
async function quickcheck_auswertung(ctx, args, opt) {
  const a = Object.assign({}, args || {});
  let card = opt && opt.markt && opt.markt.mw ? opt.markt : null;
  if (!card && a.akquise_vorgang) { try { card = await _deps.akquiseKarte(ctx.userId, a.akquise_vorgang); } catch (e) { card = null; } }
  /* v6170 · Mietannahme des Akquise-Vorgangs: in der Ansicht gekennzeichnet, solange die Miete die angenommene ist */
  let mieteVorgang = null;
  if (!(opt && opt.mieteAngenommen) && a.akquise_vorgang && _deps.akquiseMiete) {
    try { const g = await _deps.akquiseMiete(ctx.userId, a.akquise_vorgang); if (require('./mietannahme').gilt(g, a.nettokaltmiete_monat)) mieteVorgang = g; } catch (e) { mieteVorgang = null; }
  }
  const akqVorgang = /^[0-9a-f-]{36}$/i.test(String(a.akquise_vorgang || '')) ? String(a.akquise_vorgang) : null;   /* v7250 · geht an quickcheck_uebernehmen weiter */
  /* v7310 · Mieterliste des Vorgangs (Einlese- oder Akquise-Vorgang) für Leerstand und Mieten je Wohnung */
  const argsRoh = Object.assign({}, args || {});
  const mietVorgang = /^[0-9a-f-]{36}$/i.test(String(a.einlesen_vorgang || '')) ? String(a.einlesen_vorgang) : akqVorgang;
  delete a.einlesen_vorgang;
  delete a.akquise_vorgang;
  delete a.marktbericht_report_id;   /* v7130 · nur die Hülle (steuerung.js) liest ihn */
  /* marktvergleich-2 · Marcel 07.12.2026: ein Quick-Check zu einem bestehenden Objekt bekommt dessen gespeicherten Verkehrswert
     mit, das Urteil misst den Kaufpreis daran. Ohne objekt_id (oder ohne Verkehrswert am Objekt) alles wie bisher. */
  const objektId = a.objekt_id ? String(a.objekt_id) : null;
  delete a.objekt_id;
  let vwObj = null;
  if (objektId && _deps.objektVerkehrswert) { try { vwObj = await _deps.objektVerkehrswert(ctx.userId, objektId); } catch (e) { vwObj = { gefunden: false, fehler: true }; } }
  const fehlt = pflichtPruefen(a);
  if (fehlt.length) {
    return { ok: false, art: 'quickcheck', rueckfrage: true, fehlt: fehlt.map((x) => x.feld), fragen: fehlt.map((x) => x.frage), eingaben: a,
      hinweis: 'Noch nichts gerechnet. Für die Auswertung wie im Quick-Check fehlen: ' + fehlt.map((x) => x.feld).join(', ')
        + '. Frag den Nutzer danach, nimm nichts an, und rufe quickcheck_auswertung dann mit allen Angaben erneut auf.' };
  }
  const K = rk().qcKerne();
  const QA = K.QcAuswertung;
  const profil = await _deps.profil(ctx.userId);
  const ip = (profil && profil.investment) || {};
  const annahmen = [];
  const kp = zahl(a.kaufpreis), nkm = zahl(a.nettokaltmiete_monat), wfl = zahl(a.wohnflaeche), hg = zahl(a.hausgeld_monat);
  const plz = String(a.plz).trim(), ort = String(a.ort).trim().slice(0, 80);
  const art = ARTEN.indexOf(String(a.objektart || '')) >= 0 ? String(a.objektart) : (ARTEN.find((x) => x.toUpperCase() === String(a.objektart || '').toUpperCase()) || '');
  const zustand = a.zustand != null ? (ZUSTAENDE[String(a.zustand)] != null ? ZUSTAENDE[String(a.zustand)] : '') : '';
  const bj = zahl(a.baujahr) > 1700 ? Math.round(zahl(a.baujahr)) : null;

  /* Kaufnebenkosten */
  const kv = konst().grest || {};
  const gp = require('../botVorgabenService').grestFuerPlz(plz);
  const grestPlz = gp ? { rate: gp.satz, name: gp.name, bundesland: gp.bundesland } : null;
  const beleihung = BELEIHUNG.indexOf(String(a.beleihung || '')) >= 0 ? String(a.beleihung) : '100';
  const knkEigen = zahl(a.kaufnebenkosten_prozent);
  const knkAus = (x) => QA.knkSaetze({ grestPlz: grestPlz, grestRates: kv.saetze, grestNames: kv.namen, profil: (k) => ipGet(ip, k), GN: K.DealPilotGnotkg,
    kp: x, ltv: beleihung, maklerImport: a.makler_prozent != null ? String(a.makler_prozent) : '', aus: {} });
  const knkT = knkEigen != null && knkEigen >= 0 ? null : knkAus(kp);
  const knkPct = knkT ? knkT.summe : knkEigen;
  if (knkT) annahmen.push('Kaufnebenkosten ' + de(knkPct) + ' %: Grunderwerbsteuer ' + de(knkT.grest) + ' %'
    + (knkT.grestQuelle === 'plz' ? ' (' + knkT.bundesland + ', aus der PLZ)' : knkT.grestQuelle === 'profil' ? ' (' + knkT.bundesland + ', aus deinen Einstellungen)' : ' (Vorgabe ohne PLZ)')
    + ', Notar ' + de(Math.round(knkT.notar * 100) / 100) + ' %, Grundbuch ' + de(Math.round(knkT.gb * 100) / 100) + ' %' + (knkT.gnotkg ? ' (nach GNotKG)' : '')
    + ', Makler ' + de(knkT.makler) + ' %' + (knkT.maklerQuelle === 'expose' ? ' (deine Angabe)' : ' (aus deinen Einstellungen)') + (knkT.sonst ? ', Sonstige ' + de(knkT.sonst) + ' %' : ''));

  /* Eigenkapital: Angabe, sonst Beleihungsknopf (Vorgabe 100 % vom Kaufpreis wie im Quick-Check) */
  const ekEigen = zahl(a.eigenkapital);
  const ek = ekEigen != null && ekEigen >= 0 ? Math.round(ekEigen) : QA.ekAuto(kp, knkPct, beleihung);
  if (ekEigen == null) annahmen.push('Eigenkapital ' + eur(ek) + ': Darlehen ' + (beleihung === 'voll' ? '= Kaufpreis und Nebenkosten' : beleihung + ' % vom Kaufpreis')
    + (a.beleihung ? '' : ' (Vorgabe im Quick-Check)') + ', die Nebenkosten aus Eigenkapital' + (beleihung === 'voll' ? ' entfallen' : ''));

  /* Zins: Angabe, sonst eigener Zins aus den Einstellungen, sonst Marktzins für die Beleihung (wie der Quick-Check) */
  const ltvJetzt = Math.max(0, kp * (1 + knkPct / 100) - ek) / kp * 100;
  const bindung = zahl(ipGet(ip, 'zinsbindung_default')) || 10;
  let bz = null;
  let zins = zahl(a.zins), zinsAuto = false;
  if (zins == null) {
    const ov = zahl(ipGet(ip, 'zins_override'));
    if (ov != null && ov > 0) { zins = ov; annahmen.push('Zins ' + de(ov) + ' % (dein eigener Zinssatz aus den Einstellungen)'); }
    else {
      try { bz = await _deps.bauzins(); } catch (e) { bz = null; }
      const z = zinsAusMarkt(bz, bindung, ltvJetzt);
      if (z == null) {
        return { ok: false, art: 'quickcheck', rueckfrage: true, fehlt: ['zins'], fragen: ['Mit welchem Zins soll gerechnet werden?'], eingaben: a,
          hinweis: 'Der Marktzins ist gerade nicht abrufbar. Frag nach dem Zins und rufe quickcheck_auswertung erneut auf.' };
      }
      zins = Math.round(z * 100) / 100; zinsAuto = true;
      annahmen.push('Zins ' + de(zins.toFixed(2)) + ' %: Marktzins für ' + de(Math.round(ltvJetzt)) + ' % Beleihung und ' + bindung + ' Jahre Zinsbindung (wie im Quick-Check)');
    }
  }
  let tilg = zahl(a.tilgung);
  if (tilg == null) { tilg = zahl(ipGet(ip, 'tilgung_default')); annahmen.push('Tilgung ' + de(tilg) + ' % (aus deinen Einstellungen)'); }
  if (tilg == null) return { ok: false, art: 'quickcheck', rueckfrage: true, fehlt: ['tilgung'], fragen: ['Mit welcher Tilgung soll gerechnet werden?'], eingaben: a, hinweis: 'Frag nach der Tilgung.' };

  /* Nicht umlagefähiger Anteil */
  let split = zahl(a.nicht_umlagefaehig_prozent);
  if (split == null) split = Math.round(zahl(a.nicht_umlagefaehig_jahr) / (hg * 12) * 1000) / 10;
  const leerEigen = zahl(a.leerstand_prozent);
  let leerPct = leerEigen != null ? leerEigen : parseFloat(ipGet(ip, 'leerstand_pct'));
  leerPct = Number.isFinite(leerPct) && leerPct > 0 ? leerPct : 0;
  if (leerEigen == null && leerPct > 0) annahmen.push('Leerstand ' + de(leerPct) + ' % der Jahresmiete (aus deinen Einstellungen, wie ein neues Objekt)');

  /* v7340 · Zielrendite wie im Quick-Check der App (Marcel 10.12.2026: „Das Ergebnis aus dem Quick-Check muss so sein wie in
     der App.“). Bis v7330 galt ohne Argument lageklasse keine Klasse, der Kern rechnete mit seinem Rückfall 6 %, die App aber
     belegt die Lageklasse immer vor: am geladenen Objekt dessen Lageklasse (OBJ2QC), sonst der Standard des Lageprofils, sonst B
     (quickcheck-app.html vorbelegen, v3081). Das Ziel der Klasse liest sie wie lage-profil.js (fehlende Klasse = Vorgabe 3,5/5/7).
     Gelesen wird hier, der Kern bekommt nur die Zahl (CLAUDE.md: ein Kern liest nie Einstellungen). */
  const KL = ['A', 'B', 'C'];
  const lkArg = String(a.lageklasse || '').toUpperCase().charAt(0);
  const lkObj = vwObj && vwObj.lageklasse ? String(vwObj.lageklasse).toUpperCase().charAt(0) : '';
  const lkStd = profil && profil.lage && profil.lage.standard ? String(profil.lage.standard).toUpperCase().charAt(0) : '';
  let lk, lkQuelle;
  if (KL.indexOf(lkArg) >= 0) { lk = lkArg; lkQuelle = 'angabe'; }
  else if (KL.indexOf(lkObj) >= 0) { lk = lkObj; lkQuelle = 'objekt'; }
  else if (KL.indexOf(lkStd) >= 0) { lk = lkStd; lkQuelle = 'profil_standard'; }
  else { lk = 'B'; lkQuelle = 'vorgabe'; }
  const zr = require('../objektRechnung').zielBmrWieApp(profil && profil.lage, lk, K.lageVorgabe);
  const zielBmr = zr.pct;
  const zielrendite = zielrenditeHerkunft(lk, lkQuelle, zr, vwObj);
  if (lkQuelle !== 'angabe') annahmen.push(zielrendite.text);

  /* Eingaben im Format des Quick-Checks (QcEngine.getInputs), Beträge ohne Tausenderpunkt */
  const i = { plz: plz, ort: ort, str: a.strasse ? String(a.strasse).slice(0, 120) : '', hnr: a.hausnummer ? String(a.hausnummer).slice(0, 12) : '',
    objektart: art, wfl: de(wfl), bj: bj ? String(bj) : '', kp: String(Math.round(kp)), nkm: de(nkm), hg: de(hg), hg_split: de(split),
    ek: String(ek), zins: zinsAuto ? de(zins.toFixed(2)) : de(zins), tilg: de(tilg), lageklasse: lk, zustand: zustand,
    san: zahl(a.sanierung) > 0 ? String(Math.round(zahl(a.sanierung))) : '', einheiten: zahl(a.einheiten) > 0 ? String(Math.round(zahl(a.einheiten))) : '',
    knk_teile: knkT ? [knkT.grest, knkT.notar, knkT.gb, knkT.makler, knkT.sonst].join(';') : '' };
  const teile = { nkm_grund: '', nkm_stp: a.miete_stellplatz_monat != null ? de(zahl(a.miete_stellplatz_monat)) : '',
    nkm_garage: '', nkm_kueche: a.miete_kueche_monat != null ? de(zahl(a.miete_kueche_monat)) : '', nkm_sonst: a.miete_sonstiges_monat != null ? de(zahl(a.miete_sonstiges_monat)) : '' };

  /* Modernisierung: nur mit Zustand (qc-fix-1) */
  const DM = K.DpModernisierung;
  const modern = zustand ? DM.bestimmen({ zustand: zustand, zustand_quelle: 'eigene', ableitung: null, baujahr: i.bj, energieklasse: '' }) : null;

  /* Mietkette wie die App: Gemeinde, Mietspiegel-Route (nur freie Werte, die Ausgabe verlässt DealPilot), Landesverordnungen */
  const { ags, msRoh, fo } = await mietspiegelZu(ctx, i, zustand);
  /* v7330 · Leerstand aus der Mieterliste (Vorgang bzw. eigenes Objekt): Bestand je Wohnung und Neuvermietung der leeren Einheiten
     kommen aus der Mietleiter (mieterhoehung.rechnenDaten) in QcAuswertung.mietpotenzial. Ohne leere Wohnung bleibt alles wie bisher. */
  let mv = null, wohnungen = null;
  if (mietVorgang && _deps.mietenVorgang) {
    try { mv = await _deps.mietenVorgang(ctx, mietVorgang, { nettokaltmiete_monat: zahl(a.nettokaltmiete_monat), args: argsRoh,
      angebot_qm: QA.angebotQm ? QA.angebotQm({ card: card, avm: null }, zahl(wfl)) : null }); } catch (e) { mv = null; }   /* v7400b */
    if (mv && mv.gelesen && mv.teile) wohnungen = mv.teile;
  }
  if (!wohnungen && objektId && _deps.mietenObjekt) { try { wohnungen = await _deps.mietenObjekt(ctx, objektId); } catch (e) { wohnungen = null; } }
  const mp = QA.mietpotenzial(i, { Km: K.DpMietpotenzial, kappDaten: K.kappDaten, ort: ags ? { ags: ags } : { land: gp ? gp.bundesland : null, ort: ort },
    teile: teile, card: card, avm: null, abStufen: (konst().miete_angebot_abschlag || {}).stufen, msRoh: msRoh, faktorOhne: fo || 1.2, wohnungen: wohnungen });

  /* Score über denselben Weg, mit den Gewichten des Kontos */
  const gewichte = rk().scoreGewichte(profil && profil.ds);
  const scoreBei = (j, knkP) => QA.score(j, { knkPct: knkP, leerPct: leerPct, mp: mp, marktwert: card ? card.mw.med : 0, gewichte: gewichte });
  const sc = scoreBei(i, knkPct);
  if (!sc || sc.score == null) return { ok: false, art: 'quickcheck', hinweis: 'Der Rechenkern ist gerade nicht ladbar.' };

  /* Kaufpreis für Cashflow null: dieselbe Suche, mit dem, was beim Eintragen passiert (EK nach Knopf, Zins nach Beleihung).
     v7370 · die Optionen an einer Stelle, auch für die Szenarien (dieselbe Suche mit der Miete des Szenarios) */
  const cf0Opt = (scoreFn) => ({
    score: scoreFn,
    knkBei: (x) => (knkEigen != null && knkEigen >= 0 ? knkEigen / 100 : knkAus(x).summe / 100),
    ekBei: ekEigen == null ? (x, knk) => (beleihung === 'voll' ? 0 : Math.max(0, Math.round(x * (1 + knk) - x * Number(beleihung) / 100))) : null,
    zinsBei: zinsAuto ? (x, j, knk) => { const e = zahl(String(j.ek)), dl = Math.max(0, x * (1 + knk) + Math.max(0, zahl(j.san) || 0) - e); const z = zinsAusMarkt(bz, bindung, dl / x * 100);
      return z != null ? de((Math.round(z * 100) / 100).toFixed(2)) : null; } : null });
  const kpCf0 = QA.kpCf0(i, cf0Opt((j) => scoreBei(j, knkPct)));

  /* v7230 · Marcel 09.12.2026: „Wie hoch darf der Kaufpreis sein für Cashflow 0 oder einen Zielwert?“ Dieselbe Suche wie
     kpCf0 (QcAuswertung.kpCf0, echte Rechnung mit EK nach Knopf und Zins nach Beleihung), nur gegen den Zielwert verschoben:
     gesucht ist der höchste Preis, bei dem cfMon − Ziel ≥ 0. Keine zweite Rechnung. */
  const cfZiel = zahl(a.cashflow_ziel_monat);
  let kpZiel = null;
  if (cfZiel != null && cfZiel >= -5000 && cfZiel <= 20000) {
    const verschoben = (j) => { const r = scoreBei(j, knkPct); return r && r.kpi ? Object.assign({}, r, { kpi: Object.assign({}, r.kpi, { cfMon: r.kpi.cfMon - cfZiel }) }) : r; };
    const heute = sc.kpi && sc.kpi.cfMon;
    const kpZ = cfZiel === 0 ? kpCf0 : QA.kpCf0(i, cf0Opt(verschoben));
    kpZiel = { ziel_cashflow_monat: cfZiel, cashflow_heute_monat: heute != null ? Math.round(heute) : null,
      kaufpreis: kpZ != null ? kpZ : null,
      erreicht_schon: heute != null && heute >= cfZiel,
      text: heute != null && heute >= cfZiel ? 'Mit dem genannten Kaufpreis wird der Zielwert schon erreicht (' + Math.round(heute) + ' € im Monat).'
        : (kpZ != null ? 'Für ' + Math.round(cfZiel) + ' € Cashflow vor Steuern im Monat darf der Kaufpreis höchstens ' + Math.round(kpZ).toLocaleString('de-DE') + ' € betragen, mit denselben Annahmen (Miete, Hausgeld, Finanzierung, Nebenkosten).'
          : 'Mit diesen Annahmen wird der Zielwert bei keinem Kaufpreis erreicht. Miete, Hausgeld oder Finanzierung müssten sich ändern.'),
      weg: 'dieselbe Suche wie der Kaufpreis für Cashflow null im Quick-Check der App (QcAuswertung.kpCf0)' };
  }
  const S = rk().schwellenAus({ min_dscr: ipGet(ip, 'min_dscr'), max_ltv: ipGet(ip, 'max_ltv'), min_cashflow_vor_st: ipGet(ip, 'min_cashflow_vor_st') });
  const pc = QA.prosCons(sc.kpi, { S: S, zielBmr: zielBmr, lageklasse: lk, mitte: null, card: card });
  const mwK = marktwertAusKarte(K.QcHeuristik, card);
  const vwO = vwObj && vwObj.vw && vwObj.vw.wert > 0 ? vwObj.vw : null;
  if (objektId) annahmen.push(vwO ? (vwO.art === 'gutachten' ? 'Verkehrswert laut Gutachten' : vwO.art === 'bank' ? 'Verkehrswert laut Bankbewertung' : 'Verkehrswert (indikativ, DealPilot-Bewertung)')
      + ' ' + eur(vwO.wert) + ' aus dem gespeicherten Objekt' + (vwObj.objektnummer ? ' ' + vwObj.objektnummer : '') + ': das Urteil misst den Kaufpreis daran'
    : (vwObj && vwObj.gefunden ? 'Am Objekt ist kein Verkehrswert gespeichert (kein Gutachten, keine Bankbewertung, keine DealPilot-Bewertung): das Urteil misst den Kaufpreis am Durchschnitt der Gegend'
      : 'Das Objekt wurde nicht gefunden: das Urteil misst den Kaufpreis am Durchschnitt der Gegend'));
  const D = QA.urteilDaten(sc, i, sc.kpi, { mw: mwK.mw, mwGrund: mwK.mwGrund, zielBmr: zielBmr, kpCf0: kpCf0,
    vw: vwO ? vwO.wert : null, vwArt: vwO ? vwO.art : null });   /* marktvergleich-2 */
  const u = QA.urteil(D, pc.cons);
  const B = QA.bewertung(sc, i, u, pc.pros, pc.cons, { D: D, span: card ? card.mw : null, modernisierung: modern, rnd: card ? card.rnd || null : null, zielBmr: zielBmr, S: S, mp: mp });

  const mieteAngenommen = opt && opt.mieteAngenommen ? opt.mieteAngenommen : mieteVorgang;   /* v6130/v6170 · akquise.js bzw. gespeichert am Akquise-Vorgang */
  if (mieteAngenommen) annahmen.unshift(mieteAngenommen.text);
  const erg0 = ergebnisBauen({ akqVorgang, a, i, sc, u, B, S, mp, knkT, knkPct, ek, zins, tilg, split, leerPct, lk, zielBmr, zielrendite, kpCf0, annahmen, ags, msRoh, zustand, beleihung, K, card, mwK,
    bestand: !!(opt && opt.bestand), mieteAngenommen, mietVorgang, istUebernahme: mv && mv.gelesen ? mv.ist_uebernahme : null });
  /* v7730 · Überblick „kaufen oder nicht“: Finanzierung, warum der Zielkaufpreis, Vermietung, Küche und Stellplatz (mcp/qcZusatz.js) */
  if (!(opt && opt.bestand)) { try { erg0.ueberblick = await require('./qcZusatz').zusatz(ctx, Object.assign({}, argsRoh, { plz: i.plz, ort: i.ort, strasse: i.str || undefined, hausnummer: i.hnr || undefined, objektart: i.objektart, baujahr: i.bj }), erg0); } catch (e) { erg0.ueberblick = null; } }
  /* v7420 · was die Ansicht beim Neurechnen („Annahmen ändern“, Lageklasse) wieder mitschickt: Angaben, die kein Feld der Maske sind.
     Vorher fielen sie weg, und mit dem Akquise-Vorgang verschwand die Marktspanne aus dem Ergebnis. */
  erg0.weiter_argumente = {};
  [['akquise_vorgang', akqVorgang], ['einlesen_vorgang', mietVorgang && mietVorgang !== akqVorgang ? mietVorgang : null], ['objekt_id', objektId],
    ['cashflow_ziel_monat', zahl(argsRoh.cashflow_ziel_monat)], ['nicht_umlagefaehig_jahr', zahl(argsRoh.nicht_umlagefaehig_jahr)]]
    .forEach(([k, v]) => { if (v != null && v !== '') erg0.weiter_argumente[k] = v; });
  /* v7370 · zwei Szenarien neben dem Ist (Bestand möglich, Neuvermietung denkbar), dieselben Kerne mit der Miete des Szenarios */
  erg0.szenarien = szenarienAus({ QA, Q: K.QcHeuristik, i, mp, D, kp, san: zahl(a.sanierung) || 0, sc, knkPct, scoreBei, cf0Opt,
    pot: vwObj && vwObj.potenzial ? vwObj.potenzial : null, objektId: objektId, bestandObjekt: !!(opt && opt.bestand) });
  /* marktvergleich-2 · woran das Urteil den Preis misst, mit dem fertigen Satz (wörtlich übernehmen) */
  if (objektId) {
    erg0.eingaben.objekt_id = objektId;
    const vgl = vwO ? K.QcHeuristik.vergleichAussage(kp, { verkehrswert: vwO.wert, verkehrswert_art: vwO.art, durchschnitt: mwK.mw || null,
      durchschnitt_qm: mwK.mw && wfl > 0 ? Math.round(mwK.mw / wfl) : null }) : null;
    erg0.verkehrswert_objekt = { objekt_id: objektId, gefunden: !!(vwObj && vwObj.gefunden), wert: vwO ? vwO.wert : null, art: vwO ? vwO.art : null,
      urteil_gegen: u.kern && u.kern.urteil_basis ? u.kern.urteil_basis : null, kaufpreis_zum_verkehrswert: vgl ? vgl.satz : null };
  }
  if (kpZiel) erg0.kaufpreis_fuer_cashflow = kpZiel;   /* v7230 */
  if (mv && mv.gelesen && mv.ist_uebernahme && mv.ist_uebernahme.korrigiert) erg0.ist_beim_uebernehmen = mv.ist_uebernahme;   /* v7370 */
  /* v7310 · Leerstand im Quick-Check selbst erkennen (Mieterliste des Vorgangs, Satz aus dem Kern wie mietpotenzial_objekt) */
  if (mietVorgang && _deps.mietenVorgang) {
    if (mv && mv.gelesen) {
      erg0.mieten_je_wohnung = mv;
      if (mv.leerstand.length) {
        erg0.leerstand = mv.leerstand;
        mv.leerstand.forEach((x) => erg0.annahmen.push(x.text + (mv.neu_rechnen ? '' : ' Die leere Einheit ist in der Nettokaltmiete schon enthalten.')));
      }
      erg0.eingaben.einlesen_vorgang = mietVorgang;
      erg0.hinweis += ' Leerstand: nenne leerstand[].text und stelle leerstand[].frage. Sagt der Nutzer ja, rufe genau mieten_je_wohnung.neu_rechnen auf (lesend, nichts gespeichert). '
        + 'Auf „Welche Mieten habe ich im Schnitt?“ mietpotenzial_objekt mit einlesen_vorgang (Tabelle, Balken, CSV).';
    } else if (mv && mv.hinweis) erg0.mieten_je_wohnung = { gelesen: false, hinweis: mv.hinweis };
  }
  /* v7350 · Baulasten aus der Baulastenauskunft des Vorgangs: rechnen nicht mit (Dafür/Dagegen bleiben die der App), stehen als Hinweis
     bzw. Risiko daneben, schwere zuerst. Herkunft je Eintrag „aus der Baulastenauskunft“. */
  if (mietVorgang && _deps.baulastenVorgang) {
    let bl = null;
    try { bl = await _deps.baulastenVorgang(ctx, mietVorgang); } catch (e) { bl = null; }
    if (bl && bl.liste && bl.liste.length) {
      const rang = { hoch: 0, mittel: 1, niedrig: 2 };
      erg0.baulasten = bl.liste.slice().sort((p, q) => (rang[p.schwere] != null ? rang[p.schwere] : 1) - (rang[q.schwere] != null ? rang[q.schwere] : 1)).map((b) => ({ art: b.art, blatt: b.blatt, rolle: b.rolle,
        schwere: b.schwere, schwer: !!b.schwer, flurstueck_belastet: b.flurstueck_belastet, flurstueck_beguenstigt: b.flurstueck_beguenstigt, inhalt: b.inhalt,
        herkunft: 'aus der Baulastenauskunft, ' + b.datei }));
      erg0.hinweis += ' Baulasten: nenne baulasten[] (schwere zuerst, „Baulast schwer“ wörtlich) mit Herkunft. Sie rechnen nicht mit.';
    } else if (bl && bl.hinweis) erg0.baulasten_hinweis = bl.hinweis;
  }
  return erg0;
}

/** v7370 · gespeicherte Potenzialanalyse eines Objekts (potenzial.js zusammenfassung, mit Stufe 3): nur die Werte, die die Szenarien
 *  als Potenzialwert zeigen. Rein. */
function potenzialGespeichert(d) {
  let p = d && d._potenzial; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
  const z = p && p.zusammenfassung;
  if (!z || !z.stufen) return null;
  const w = (k) => (z.stufen[k] && z.stufen[k].ertragswert != null && Number(z.stufen[k].ertragswert) > 0 ? Math.round(Number(z.stufen[k].ertragswert)) : null);
  const nv = z.neuvermietung && Number(z.neuvermietung.wert) > 0 ? Math.round(Number(z.neuvermietung.wert)) : null;
  if (z.ertragswert_gesperrt || (w('bestand') == null && w('mieterhoehung') == null && nv == null)) return { stand: z.stand || null, gesperrt: !!z.ertragswert_gesperrt };
  return { stand: z.stand || null, ist: w('bestand'), bestand: w('mieterhoehung'), neuvermietung: nv };
}

/** v7370 · Marcel 10.12.2026: „das man es bewerten kann dann auch mit dem bestand was möglich ist und was bei neuvermietung möglich ist“.
 *  KEINE eigene Rechnung: je Szenario dieselben Kerne wie das Ist, nur mit der Miete des Szenarios.
 *    Bestand (möglich)       = mp.nkm_3j aus QcAuswertung.mietpotenzial (die Miete von Zielkaufpreis Stufe 2)
 *    Neuvermietung (denkbar) = teile.alle_neu_monat bzw. mp.neu.monat, jeweils plus Stellplatz, Küche, Sonstiges
 *  Kennzahlen aus QcAuswertung.score, Rendite-Zielpreis aus QcHeuristik.zielKaufpreisZweistufig (gedeckelt am Marktwert wie Stufe 2),
 *  Kaufpreis für Cashflow null aus QcAuswertung.kpCf0. Score, Urteil und Verkehrswert bleiben beim Ist (Regel 19.10.2026). */
function szenarienAus(o) {
  const { QA, Q, i, mp, D, kp, san, sc } = o;
  if (!mp || !(mp.nkm_heute > 0) || !sc || !sc.kpi) return null;
  const e0 = (x) => Math.round(x).toLocaleString('de-DE') + ' €';
  const zus = mp.zusatz > 0 ? mp.zusatz : 0;
  const kenn = (miete) => {
    const iS = Object.assign({}, i, { nkm: de(r2(miete)) });
    const r = o.scoreBei(iS, o.knkPct);
    const k = r && r.kpi ? r.kpi : {};
    let zk = null;
    try { zk = Q.zielKaufpreisZweistufig({ kp: kp, nkm: mp.nkm_heute, nkmZul: miete, san: san, zielBmr: D.zielBmr, marktwert: D.marktwert,
      cfMon: D.cfMon, dscr: D.dscr, darlehen: D.darlehen, annuitaetPct: D.annuitaetPct, kpCf0: D.kpCf0 }); } catch (e) { zk = null; }
    let cf0 = null;
    try { cf0 = QA.kpCf0(iS, o.cf0Opt((j) => o.scoreBei(j, o.knkPct))); } catch (e) { cf0 = null; }
    const rz = zk && zk.nach3 != null ? (zk.nach3 >= kp ? kp : Math.floor(zk.nach3 / 1000) * 1000) : null;
    return { miete_monat: r2(miete), miete_jahr: Math.round(miete * 12), plus_monat: r2(miete - mp.nkm_heute),
      plus_pct: mp.nkm_heute > 0 ? Math.round((miete / mp.nkm_heute - 1) * 1000) / 10 : null,
      cashflow_monat: k.cfMon != null ? Math.round(k.cfMon) : null, bruttorendite_pct: k.bmr != null ? r2(k.bmr) : null,
      nettorendite_pct: k.nmr != null ? r2(k.nmr) : null, dscr: k.dscr != null ? r2(k.dscr) : null,
      zielkaufpreis: { rendite_ziel: rz, rendite_ziel_text: rz == null ? null : (rz >= kp ? 'kein Nachlass nötig' : 'Nachlass ' + e0(kp - rz) + ' (' + Math.round((1 - rz / kp) * 100) + ' %)'),
        cashflow_null: cf0 != null ? cf0 : null } };
  };
  const ist = { titel: 'Ist heute', art: 'ist', miete_monat: r2(mp.nkm_heute), miete_jahr: Math.round(mp.nkm_heute * 12),
    cashflow_monat: sc.kpi.cfMon != null ? Math.round(sc.kpi.cfMon) : null, bruttorendite_pct: sc.kpi.bmr != null ? r2(sc.kpi.bmr) : null,
    nettorendite_pct: sc.kpi.nmr != null ? r2(sc.kpi.nmr) : null, dscr: sc.kpi.dscr != null ? r2(sc.kpi.dscr) : null,
    herkunft: 'deine Nettokaltmiete, damit rechnen Score, Urteil und Prüfsteine' };
  const bM = mp.nkm_3j > 0 ? mp.nkm_3j : mp.nkm_heute;
  const bestand = Object.assign({ titel: 'Bestand, möglich mit den heutigen Mietern', art: 'bestand', zeitpunkt: 'in drei Jahren' }, kenn(bM), {
    herkunft: mp.teile ? (mp.teile.bestand && mp.teile.bestand.quelle === 'wohnungen' ? 'je Wohnung aus der Mieterliste (Kappungsgrenze, Sperrfrist, Staffel und Index), ' : 'vermietete Fläche nach Kappungsgrenze und Vergleichsmiete, ')
        + 'die leere Wohnung mit Neuvermietung'
      : (mp.leer ? 'die Miete im Feld ist schon die Marktmiete, keine Erhöhung im Bestand gerechnet'
        : (mp.zul && mp.zul.miete_monat > 0 ? 'zulässig nach § 558 BGB, Kappungsgrenze' + (mp.kapp && mp.kapp.pct != null ? ' ' + mp.kapp.pct + ' %' : '') + ' und Vergleichsmiete' : 'keine Vergleichsmiete, Bestand wie heute')),
    nutzt: 'dieselbe Miete wie Zielkaufpreis Stufe 2' });
  let nM = null, nHer = null;
  if (mp.teile && mp.teile.alle_neu_monat > 0) { nM = mp.teile.alle_neu_monat + zus; nHer = 'jede Wohnung mit dem Satz bei Neuvermietung aus der Mietleiter'; }
  else if (mp.neu && mp.neu.monat > 0) { nM = mp.neu.monat + zus; nHer = (mp.neu.text || 'Satz bei Neuvermietung') + (mp.neu.qm ? ', ' + String(mp.neu.qm).replace('.', ',') + ' €/m²' : ''); }
  let neu;
  if (nM == null) neu = { titel: 'Neuvermietung aller Einheiten', art: 'neuvermietung', entfaellt: true, grund: 'Ohne Vergleichsmiete bzw. Marktmiete kennt DealPilot keinen Satz bei Neuvermietung.' };
  else if (nM <= bM + 0.5) neu = { titel: 'Neuvermietung aller Einheiten', art: 'neuvermietung', entfaellt: true, miete_monat: r2(nM), grund: 'Bei Neuvermietung läge die Miete nicht über dem Bestand.' };
  else neu = Object.assign({ titel: 'Neuvermietung aller Einheiten', art: 'neuvermietung', zeitpunkt: 'bei Mieterwechsel' }, kenn(nM),
    { herkunft: nHer + (zus > 0 ? ', plus Stellplatz, Küche und Sonstiges' : ''), hochrechnung: true });
  const p = o.pot;
  let ew;
  if (p && (p.ist != null || p.bestand != null || p.neuvermietung != null)) {
    ist.ertragswert = p.ist; bestand.ertragswert = p.bestand; if (!neu.entfaellt) neu.ertragswert = p.neuvermietung;
    ew = { enthalten: true, stand: p.stand, text: 'Ertragswert als Potenzialwert aus der gespeicherten Potenzialanalyse des Objekts' + (p.stand ? ' vom ' + String(p.stand).split('-').reverse().join('.') : '')
      + ' (Stufe Bestand, Mieterhöhung und Neuvermietung). Indikativ, kein Verkehrswert.' };
  } else ew = { enthalten: false, text: o.objektId ? (p && p.gesperrt ? 'Der Ertragswert ist am Objekt gesperrt (Potenzialanalyse ohne amtliche Grundlage).'
      : 'Am Objekt liegt keine Potenzialanalyse mit Marktbericht Stufe 3, deshalb kein Ertragswert je Szenario. In DealPilot im Reiter Miete rechnen.')
    : 'Ohne gespeichertes Objekt kein Ertragswert je Szenario (dafür braucht es den Marktbericht Stufe 3 am Objekt).' };
  return { version: 'v7370', ist: ist, bestand: bestand, neuvermietung: neu, ertragswert: ew,
    score_bleibt: 'Score, Urteil und Prüfsteine bleiben beim Ist. Die Szenarien zeigen, was mit der Miete möglich bzw. denkbar ist.',
    hochrechnung: neu.entfaellt ? null : require('./strategie').HOCHRECHNUNG,
    uebernehmen: 'Übernommen wird immer das Ist. Bestand und Neuvermietung lassen sich danach als Soll und Zielbild festlegen (zielbild_festlegen).' };
}

/** v7340 · Zielrendite mit Herkunft (Lageklasse und Ziel), für die Annahmen und die Karte „So gerechnet“ */
function zielrenditeHerkunft(lk, lkQuelle, zr, vwObj) {
  const lkT = lkQuelle === 'angabe' ? 'deine Angabe' : lkQuelle === 'objekt' ? 'aus dem gespeicherten Objekt' + (vwObj && vwObj.objektnummer ? ' ' + vwObj.objektnummer : '')
    : lkQuelle === 'profil_standard' ? 'Standard deines Lageprofils' : 'Vorgabe des Quick-Checks ohne eigenen Standard';
  const zT = zr.quelle === 'profil' ? 'Ziel aus deinem Lageprofil' : zr.quelle === 'vorgabe' ? 'Vorgabe für die ' + lk + '-Lage, im Lageprofil änderbar'
    : 'im Lageprofil ist für die ' + lk + '-Lage kein Ziel eingetragen, deshalb der Rückfall 6 %';
  const pct = zr.pct != null ? zr.pct : 6;
  return { pct: pct, lageklasse: lk, lageklasse_herkunft: lkQuelle, ziel_herkunft: zr.quelle || 'rueckfall',
    text: 'Zielrendite ' + de(pct) + ' % brutto: ' + lk + '-Lage (' + lkT + '), ' + zT + '. Damit rechnen Zielkaufpreis und Urteil wie im Quick-Check der App.' };
}

/** Ausgabe: Struktur der Karte als Text (ohne HTML), Kennzahlen, Teilscores, Annahmen, Übernahme-Argumente. */
/** v7330 · teile der Bewertungskarte (QcAuswertung.potenzialTeile) für Ausgabe und Ansicht, Beträge wörtlich aus dem Kern */
function _eu(x) { return x == null ? '' : Math.round(x).toLocaleString('de-DE') + ' €'; }
function potTeile(T) {
  const B = T.bestand, L = T.leer, G = T.gesamt;
  return {
    bestand: { gerechnet: B.quelle === 'wohnungen' ? 'je Wohnung aus der Mieterliste (Mietleiter)' : 'Hausebene, nur die vermietete Fläche',
      /* v7350 · Bestand heute plus Erhöhung (vorher Miete heute plus Erhöhung: nach „Neu rechnen“ mit der leeren Wohnung 4.323 statt 3.723 €) */
      ist_monat: B.ist_monat, in_drei_jahren_monat: Math.round((B.ist_monat + B.plus_monat) * 100) / 100, plus_monat: B.plus_monat,
      flaeche_m2: B.flaeche_m2, einheiten: B.wohnungen || undefined },
    neuvermietung_leer: { einheiten: L.einheiten.length ? L.einheiten : undefined, flaeche_m2: L.flaeche_m2, satz_qm: L.satz_qm, monat: L.ziel_monat,
      schon_in_der_miete_monat: L.heute_monat > 0 ? L.heute_monat : undefined, plus_monat: L.plus_monat, mietpreisbremse: L.bremse_gilt },
    gesamt: { heute_monat: G.heute_monat, in_drei_jahren_monat: G.ziel_monat, plus_monat: G.plus_monat, plus_jahr: G.plus_jahr, plus_pct: G.plus_pct },
    neuvermietung_alle_monat: T.alle_neu_monat != null ? T.alle_neu_monat : undefined,
    nutzt: 'Zielkaufpreis Stufe 2 und Teilscore Potenzial rechnen mit gesamt'
  };
}

function ergebnisBauen(x) {
  const { a, i, sc, B, mp, knkT, knkPct, ek, zins, tilg, split, leerPct, lk, zielBmr, annahmen, zustand, beleihung, K, akqVorgang } = x;
  const links = [];
  const k = sc.kpi || {}, kern = sc.kern || {};
  const stufe = K.ScoreTier.stufe(sc.score);
  const kp = zahl(a.kaufpreis);
  const pruefsteine = B.pruefsteine.map((p) => Object.assign({ art: p.art, ampel: AMPEL[p.ton] || 'neutral', titel: text(p.titel), text: text(p.text, links),
    wert: text(p.wert), unter: text(p.unter) }, p.mehr ? { mehr: text(p.mehr) } : {}, p.spanne ? { spanne: p.spanne } : {}, p.punkte != null ? { punkte: p.punkte, grad: p.grad } : {}));
  const entfaellt = [];
  if (!pruefsteine.find((p) => p.art === 'zustand')) entfaellt.push('Zustand und Modernisierung: kein Zustand angegeben, die Zeile entfällt wie im Quick-Check.');
  if (!pruefsteine.find((p) => p.art === 'preis' && p.spanne)) entfaellt.push('Preis in der Marktspanne: dafür braucht es die DealPilot-Marktbewertung (kostet Kontingent, im Quick-Check der App abrufbar). Ohne sie steht „Preis ohne Marktvergleich“.');
  entfaellt.push('Cashflow je Jahr als Verlauf: der Quick-Check rechnet nur das erste Jahr (keine Jahresprojektion), deshalb kein Verlaufsdiagramm.');
  const teilscores = (sc.breakdown || []).map((b) => ({ key: b.key, name: b.label, punkte: b.score == null ? null : Math.round(b.score), gewicht: b.weight, grundlage: b.input || null }));
  const erg = {
    ok: true, art: 'quickcheck', gespeichert: false, version: 'v6090',
    ersteinschaetzung: { score: sc.score, stufe: stufe, label: sc.label, ueberschrift: text(B.ueberschrift), begruendung: text(B.rat), ampel: B.ton === 'bad' ? 'rot' : B.ton === 'warn' ? 'gelb' : 'gruen',
      urteil: B.verdict, lageklasse: lk || null, ziel_text: B.zielT || (lk ? null : 'keine Lageklasse'), deckel: sc.deckel ? String(sc.deckel).replace(/ [—–] /g, ', ') : null, interpretation: sc.interpretation ? String(sc.interpretation).replace(/ [—–] /g, ', ') : null },
    pruefsteine: pruefsteine,
    zielkaufpreis: B.ziel ? { titel: B.ziel.titel, greift: B.ziel.greift, karten: B.ziel.karten.map((c) => ({ art: c.art, titel: text(c.lbl), betrag: c.betrag, wert: text(c.wert), unter: text(c.unter), greift: c.greift })),
      zweite_stufe: B.ziel.zweite ? { titel: B.ziel.zweite.titel, betrag: B.ziel.zweite.betrag, wert: text(B.ziel.zweite.wert), unter: text(B.ziel.zweite.unter) } : null, hinweis: text(B.ziel.fuss) } : null,
    miete: B.miete ? { titel: B.miete.titel, text: text(B.miete.kopf), monat: B.miete.monat, wohnung_monat: B.miete.wohnung, zusatz_monat: B.miete.zusatz, wert: text(B.miete.wert),
      zeilen: B.miete.zeilen.map((z) => text(z)), potenzial_text: text(B.miete.pot), recht: B.miete.quellen.map((q) => text(q, links)),
      vergleichsmiete_qm: mp && mp.vgl_qm != null ? mp.vgl_qm : null, vergleichsmiete_herkunft: mp ? (mp.vgl_herkunft || null) : null,
      kappung_pct: mp && mp.kapp ? mp.kapp.pct : null, mietpreisbremse: mp && mp.bremse ? mp.bremse.gilt : null,
      /* v7410 · Maximum bei Neuvermietung, darunter Schnitt und Spanne aus der genauesten Quelle (Kern neuMaximum, wie die Karte der App) */
      neuvermietung: mp && mp.neu && mp.neu.qm > 0 ? { max_qm: mp.neu.qm, monat: mp.neu.monat, grundlage: mp.neu.basis || null, faktor: mp.neu.faktor || null,
        schnitt_qm: mp.neu.schnitt_qm != null ? Math.round(mp.neu.schnitt_qm * 100) / 100 : null, spanne: mp.neu.spanne || null, herkunft: mp.neu.herkunft || null,
        angebote: mp.neu.angebote || null, satz: mp.neu.satz || null, einordnung: mp.neu.einordnung || null, angebote_satz: mp.neu.angebote_satz || null } : null } : null,
    mietpotenzial: B.potenzial ? { titel: B.potenzial.titel, balken: B.potenzial.balken.map((b) => ({ art: b.c, titel: b.t, betrag: Math.round(b.v), wert: text(b.wert), plus: b.plus, hoehe: b.hoehe })),
      text: text(B.potenzial.text), hinweis: text(B.potenzial.fuss, links),
      teile: B.potenzial.teile ? potTeile(B.potenzial.teile) : undefined } : null,   /* v7330 */
    dafuer: B.dafuer.map((t) => text(t)), dagegen: B.dagegen.map((t) => text(t)),
    kennzahlen: { kaufpreis: kp, kaufnebenkosten_pct: knkPct, kaufnebenkosten_eur: r2(kern.nk), sanierung: zahl(a.sanierung) || 0, gesamtinvestition: k.gesamt, eigenkapital: k.ekValue, darlehen: k.darlehen,
      bruttorendite_pct: k.bmr, nettorendite_pct: k.nmr, eigenkapitalrendite_pct: k.ekr, kaufpreisfaktor: kern.fak != null ? Math.round(kern.fak * 10) / 10 : null,
      cashflow_monat: k.cfMon, cashflow_jahr: kern.cf_m != null ? Math.round(kern.cf_m * 12) : null, kapitaldienst_jahr: r2(kern.rate_j), zins_jahr: r2(kern.zins_j), tilgung_jahr: r2(kern.tilg_j),
      jahreskaltmiete: r2(kern.nkm_j), bewirtschaftung_jahr: k.hgY, nicht_umlagefaehig_jahr: k.nulY, leerstand_jahr: k.leerY, dscr: k.dscr, ltv_pct: k.ltvPct, bewirtschaftung_pct_der_miete: k.bwkPctOfNkm,
      cashflow_teile_jahr: kern.nkm_j != null ? { miete: r2(kern.nkm_j), leerstand: k.leerY != null ? -k.leerY : null, nicht_umlagefaehig: k.nulY != null ? -k.nulY : null,
        kapitaldienst: kern.rate_j != null ? -r2(kern.rate_j) : null, cashflow: kern.cf_m != null ? Math.round(kern.cf_m * 12) : null } : null },
    teilscores: teilscores,
    zielrendite: x.zielrendite || null,   /* v7340 · verwendete Zielrendite mit Herkunft */
    schwellen: { dscr_gruen: x.S.dscrGruen, ltv_gruen: x.S.ltvGruen, cashflow_min: x.S.cfGruen },
    eingaben: { kaufpreis: kp, nettokaltmiete_monat: zahl(a.nettokaltmiete_monat), wohnflaeche: zahl(a.wohnflaeche), plz: i.plz, ort: i.ort, strasse: i.str || null, hausnummer: i.hnr || null,
      objektart: i.objektart || null, baujahr: i.bj ? Number(i.bj) : null, einheiten: i.einheiten ? Number(i.einheiten) : null, zustand: zustand || 'keine_angabe',
      hausgeld_monat: zahl(a.hausgeld_monat), nicht_umlagefaehig_prozent: split, eigenkapital: ek, beleihung: a.eigenkapital != null ? null : beleihung, zins: zins, tilgung: tilg,
      kaufnebenkosten_prozent: knkPct, makler_prozent: knkT ? knkT.makler : null, sanierung: zahl(a.sanierung) || 0, leerstand_prozent: leerPct, lageklasse: lk || null, ziel_bruttorendite: zielBmr,
      miete_stellplatz_monat: zahl(a.miete_stellplatz_monat), miete_kueche_monat: zahl(a.miete_kueche_monat), miete_sonstiges_monat: zahl(a.miete_sonstiges_monat) },
    /* welche Felder der Aufrufer selbst gesetzt hat: die Eingabemaske zeigt die übrigen als „automatisch“ (wie der Quick-Check) */
    eigene: Object.keys(PARAMETER.properties).filter((n) => a[n] != null && a[n] !== ''),
    annahmen: annahmen,
    entfaellt: entfaellt,
    links: links.filter((l, n) => links.findIndex((m) => m.url === l.url) === n),
    /* Für quickcheck_uebernehmen / quickcheck_zuordnen (Parameter von schnellcheck) */
    /* v7370 · übernommen wird das Ist, nie die Miete mit Neuvermietung der leeren Wohnung (qcMieten.istAus) */
    uebernehmen_argumente: { kaufpreis: kp, nettokaltmiete_monat: x.istUebernahme && x.istUebernahme.korrigiert ? x.istUebernahme.monat : zahl(a.nettokaltmiete_monat), wohnflaeche: zahl(a.wohnflaeche), plz: i.plz, ort: i.ort,
      objektart: i.objektart || undefined, baujahr: i.bj ? Number(i.bj) : undefined, zins: zins, tilgung: tilg,
      bewirtschaftung_nicht_umlagefaehig_jahr: k.nulY != null ? k.nulY : undefined, lageklasse: lk || undefined, akquise_vorgang: akqVorgang || undefined,
      strasse: i.str || undefined, hausnummer: i.hnr || undefined, einlesen_vorgang: x.mietVorgang && x.mietVorgang !== akqVorgang ? x.mietVorgang : undefined },
    folgeaktionen: [
      { werkzeug: 'quickcheck_auswertung', text: 'Annahmen ändern und neu rechnen (alle Eingaben wie im Quick-Check)' },
      { werkzeug: 'quickcheck_uebernehmen', text: 'Als neues Objekt anlegen (schreibend, mit Bestätigung)' },
      { werkzeug: 'quickcheck_zuordnen', text: 'Einem bestehenden Objekt zuordnen (schreibend, mit Rückfrage)' }],
    hinweis: 'Quick-Check wie in der App (dieselben Kerne: js/qc-auswertung.js mit Score, Mietkette, Urteil). Nichts gespeichert. '
      + 'Stufe und Urteil wörtlich übernehmen, die Annahmen nennen. Fehlt etwas (entfaellt), sag es so.'
  };
  /* v6130 · Zielkaufpreis (Stufe 1 und 2), Verhandlungsspanne, Urteil und Offerte aus genau dieser Auswertung (mcp/offerte.js) */
  erg.verhandlung = require('./offerte').verhandlung({ kp: kp, u: x.u, B: B, kpi: k, i: i, zielBmr: zielBmr, lk: lk, zustand: zustand,
    sanierung: zahl(a.sanierung) || 0, bestand: x.bestand, mieteAngenommen: x.mieteAngenommen || null, mpi: x.card ? { unten: x.card.mw.low, mitte: x.card.mw.med, oben: x.card.mw.high } : null });
  /* v6170 · angenommene Miete bei der Miete kennzeichnen („angenommen, Quelle …“) */
  if (x.mieteAngenommen) {
    const mA = x.mieteAngenommen;
    const kz = { quelle: mA.quelle || null, eur_qm: mA.eur_qm != null ? mA.eur_qm : null, eur_monat: mA.eur_monat != null ? mA.eur_monat : null, stand: mA.stand || null,
      hinweis: mA.kennzeichen || 'angenommen, im Exposé stand keine Kaltmiete' };
    if (erg.miete) erg.miete.angenommen = kz;
    else erg.miete = { titel: 'Angesetzte Miete', text: mA.hinweis || '', monat: mA.eur_monat, wert: mA.eur_monat != null ? Math.round(mA.eur_monat).toLocaleString('de-DE') + ' €' : '', zeilen: [], recht: [], angenommen: kz };
    erg.miete_annahme = mA;
  }
  if (x.card) erg.marktpreisindikation = { spanne: { unten: x.card.mw.low, mitte: x.card.mw.med, oben: x.card.mw.high },
    angebotsabschlag_pct: x.card.abschlag ? x.card.abschlag.pct : null, marktwert_im_urteil: x.mwK ? x.mwK.mw : null, abschlag_grund: x.mwK ? x.mwK.mwGrund : null,
    marktmiete_monat: x.card.mm ? x.card.mm.med : null,
    /* marktvergleich-1 · Marcel 07.12.2026: der Quick-Check kennt keinen Verkehrswert (keine Stufe 3), der Vergleich heißt deshalb
       ausdrücklich „Durchschnitt der Gegend“, nie „Marktwert“. Wörtlich übernehmen. */
    kaufpreis_zum_durchschnitt: (x.mwK && x.mwK.mw && K.QcHeuristik.vergleichAussage)
      ? (K.QcHeuristik.vergleichAussage(kp, { durchschnitt: x.mwK.mw, durchschnitt_qm: zahl(a.wohnflaeche) > 0 ? Math.round(x.mwK.mw / zahl(a.wohnflaeche)) : null }) || {}).kurz || null : null };
  erg.so_sagen = soSagen(erg);
  return erg;
}

function soSagen(e) {
  const s = e.ersteinschaetzung, z = e.zielkaufpreis, k = e.kennzahlen;
  const greift = z && z.karten.find((c) => c.greift);
  let t = 'Quick-Check: Score ' + Math.round(s.score) + ', ' + (s.stufe ? s.stufe.wort : s.label) + '. ' + s.ueberschrift + '. '
    + 'Bruttorendite ' + String(k.bruttorendite_pct).replace('.', ',') + ' Prozent, Cashflow ' + (k.cashflow_monat < 0 ? 'minus ' : '') + Math.abs(k.cashflow_monat).toLocaleString('de-DE') + ' Euro im Monat.';
  if (greift && greift.betrag < k.kaufpreis) t += ' Zielkaufpreis ' + Math.round(greift.betrag).toLocaleString('de-DE') + ' Euro.';
  if (e.verhandlung && e.verhandlung.offerte) t += ' Ich schlage eine Offerte über ' + Math.round(e.verhandlung.offerte.preis).toLocaleString('de-DE') + ' Euro vor.';   /* v6130 */
  try { return require('./soSagen').sprechbar(t); } catch (e2) { return t; }
}

/* ── Text-Rückfall (Markdown mit Tabellen) ── */
function _tab(kopf, zeilen) {
  const z = (x) => String(x == null ? '' : x).replace(/\|/g, '/').replace(/\n+/g, ' ');
  return '| ' + kopf.map(z).join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((r) => '| ' + r.map(z).join(' | ') + ' |').join('\n');
}
/** v7370 · Szenarien als Tabelle: Ist, Bestand (möglich), Neuvermietung (denkbar) */
function szenarienMd(z, eu, pc) {
  const sp = [z.ist, z.bestand, z.neuvermietung].filter((x) => x && !x.entfaellt);
  const f = (x, k) => (x[k] == null ? '' : k === 'dscr' ? String(x[k]).replace('.', ',') : /pct$/.test(k) ? pc(x[k]) : eu(x[k]));
  const zk = (x, k) => (x.zielkaufpreis && x.zielkaufpreis[k] != null ? eu(x.zielkaufpreis[k]) : '');
  const zeilen = [['Miete im Monat'].concat(sp.map((x) => f(x, 'miete_monat'))), ['Cashflow im Monat'].concat(sp.map((x) => f(x, 'cashflow_monat'))),
    ['Bruttorendite'].concat(sp.map((x) => f(x, 'bruttorendite_pct'))), ['DSCR'].concat(sp.map((x) => f(x, 'dscr'))),
    ['Zielkaufpreis Rendite-Ziel'].concat(sp.map((x) => (x.art === 'ist' ? '' : zk(x, 'rendite_ziel')))), ['Kaufpreis für Cashflow null'].concat(sp.map((x) => (x.art === 'ist' ? '' : zk(x, 'cashflow_null'))))];
  if (z.ertragswert && z.ertragswert.enthalten) zeilen.push(['Ertragswert (Potenzial)'].concat(sp.map((x) => f(x, 'ertragswert'))));
  let t = '**Szenarien: was mit der Miete möglich ist**\n\n' + _tab(['', ].concat(sp.map((x) => x.titel + (x.zeitpunkt ? ' (' + x.zeitpunkt + ')' : ''))), zeilen) + '\n\n'
    + sp.filter((x) => x.herkunft).map((x) => '- ' + x.titel + ': ' + x.herkunft).join('\n');
  if (z.neuvermietung && z.neuvermietung.entfaellt) t += '\n- ' + z.neuvermietung.titel + ' entfällt: ' + z.neuvermietung.grund;
  t += '\n\n' + z.ertragswert.text + ' ' + z.score_bleibt + (z.hochrechnung ? ' ' + z.hochrechnung : '') + ' ' + z.uebernehmen;
  return t;
}
function markdown(e) {
  if (!e || e.ok === false) {
    if (e && e.rueckfrage) return '## Quick-Check: Angaben fehlen\n\n' + (e.fragen || []).map((f) => '- ' + f).join('\n') + '\n\n' + (e.hinweis || '');
    return (e && e.hinweis) || 'Keine Auswertung.';
  }
  const s = e.ersteinschaetzung, k = e.kennzahlen;
  const eu = (x) => (x == null ? 'nicht gerechnet' : Math.round(x).toLocaleString('de-DE') + ' €');
  const pc = (x) => (x == null ? 'nicht gerechnet' : String(x).replace('.', ',') + ' %');
  let t = '## Quick-Check · Ersteinschätzung ' + (s.stufe ? s.stufe.wort : s.label) + '\n\n**Score ' + Math.round(s.score) + '** · ' + s.ueberschrift + '\n\n' + s.begruendung
    + (s.lageklasse ? '\n\nLageklasse ' + s.lageklasse + (s.ziel_text ? ' · ' + s.ziel_text : '') : '') + '\n\n';
  t += _tab(['Prüfstein', 'Ampel', 'Wert', 'Erläuterung'], e.pruefsteine.map((p) => [p.titel, p.ampel, p.wert + (p.unter ? ' (' + p.unter + ')' : ''), p.text])) + '\n\n';
  if (e.zielkaufpreis) t += '**' + e.zielkaufpreis.titel + '**\n\n' + _tab(['Grenze', 'Preis', ''], e.zielkaufpreis.karten.map((c) => [c.titel + (c.greift ? ' (greift)' : ''), c.wert, c.unter])
    .concat(e.zielkaufpreis.zweite_stufe ? [[e.zielkaufpreis.zweite_stufe.titel, e.zielkaufpreis.zweite_stufe.wert, e.zielkaufpreis.zweite_stufe.unter]] : [])) + '\n\n' + e.zielkaufpreis.hinweis + '\n\n';
  if (e.ueberblick) {   /* v7730 */
    const u = e.ueberblick, vm = u.vermietung || {};
    t += '**Kaufen oder nicht:** ' + ((u.urteil && u.urteil.wort) || '') + (u.urteil && u.urteil.wohin ? '. ' + u.urteil.wohin : '') + '\n\n'
      + '**Finanzierung:** ' + ((u.finanzierung && u.finanzierung.satz) || '') + '\n\n**Vermietung:** ' + (vm.text || '') + '\n\n'
      + (u.zusatzmiete ? u.zusatzmiete.map((x) => '- ' + x.titel + ': ' + (x.eur_monat != null ? eu(x.eur_monat) + ' im Monat' : 'Betrag offen') + ' (' + x.herkunft + ')').join('\n') + '\n\n' : '')
      + (u.wirkung ? u.wirkung.satz + '\n\n' : '') + (u.fragen ? '**Noch offen:**\n' + u.fragen.map((q) => '- ' + q).join('\n') + '\n\n' : '');
  }
  if (e.miete) t += '**Angesetzte Miete:** ' + e.miete.wert + (e.miete.angenommen ? ' (' + e.miete.angenommen.hinweis + ')' : '') + (e.miete.zeilen.length ? ' (' + e.miete.zeilen.join(', ') + ')' : '') + '. ' + e.miete.text + (e.miete.potenzial_text ? ' ' + e.miete.potenzial_text : '')
    + (e.miete.recht.length ? '\n\n' + e.miete.recht.join(' · ') + '.' : '') + '\n\n';
  if (e.mietpotenzial) t += '**Mietpotenzial:** ' + e.mietpotenzial.balken.map((b) => b.titel + ' ' + b.wert + (b.plus ? ' (' + b.plus + ')' : '')).join(' · ') + '. ' + e.mietpotenzial.text + '\n\n'
    + (e.mietpotenzial.teile ? _tab(['Teil', 'heute', 'in 3 Jahren', 'plus'], [   /* v7330 */
      ['Bestand', _eu(e.mietpotenzial.teile.bestand.ist_monat), _eu(e.mietpotenzial.teile.bestand.in_drei_jahren_monat), '+' + _eu(e.mietpotenzial.teile.bestand.plus_monat)],
      ['Neuvermietung leer', _eu(e.mietpotenzial.teile.neuvermietung_leer.schon_in_der_miete_monat || 0), _eu(e.mietpotenzial.teile.neuvermietung_leer.monat), '+' + _eu(e.mietpotenzial.teile.neuvermietung_leer.plus_monat)],
      ['Zusammen', _eu(e.mietpotenzial.teile.gesamt.heute_monat), _eu(e.mietpotenzial.teile.gesamt.in_drei_jahren_monat), '+' + _eu(e.mietpotenzial.teile.gesamt.plus_monat)]]) + '\n\n' : '');
  t += '**Dafür**\n' + (e.dafuer.length ? e.dafuer.map((x) => '- ' + x).join('\n') : '- keine') + '\n\n**Dagegen**\n' + (e.dagegen.length ? e.dagegen.map((x) => '- ' + x).join('\n') : '- Keine kritischen Punkte') + '\n\n';
  t += _tab(['Kennzahl', 'Wert'], [['Kaufpreis', eu(k.kaufpreis)], ['Kaufnebenkosten', pc(k.kaufnebenkosten_pct) + ' (' + eu(k.kaufnebenkosten_eur) + ')'], ['Gesamtinvestition', eu(k.gesamtinvestition)],
    ['Eigenkapital', eu(k.eigenkapital)], ['Darlehen', eu(k.darlehen)], ['Bruttorendite', pc(k.bruttorendite_pct)], ['Nettorendite', pc(k.nettorendite_pct)],
    ['Cashflow vor Steuern', eu(k.cashflow_monat) + ' im Monat, ' + eu(k.cashflow_jahr) + ' im Jahr'], ['Kapitaldienst', eu(k.kapitaldienst_jahr) + ' im Jahr'],
    ['DSCR', k.dscr == null ? 'entfällt' : String(k.dscr).replace('.', ',')], ['Beleihung (LTV)', pc(k.ltv_pct)]]) + '\n\n';
  t += _tab(['Teilscore', 'Punkte', 'Gewicht'], e.teilscores.map((x) => [x.name, x.punkte == null ? 'entfällt' : x.punkte, x.gewicht + ' %'])) + '\n\n';
  const v = e.verhandlung;   /* v6130 */
  if (v && v.offerte) t += '**Kaufpreisofferte: ' + eu(v.offerte.preis) + '** (' + eu(v.offerte.nachlass_eur) + ' unter dem Angebot)\n'
    + v.offerte.begruendung.map((x) => '- ' + x).join('\n') + '\n\n**Schreiben an den Makler (Entwurf, unverbindlich)**\n\n' + v.offerte.text + '\n\n';
  else if (v && v.offerte_grund) t += '**Offerte:** ' + v.offerte_grund + '\n\n';
  if (e.szenarien) t += szenarienMd(e.szenarien, eu, pc) + '\n\n';   /* v7370 */
  if (e.ist_beim_uebernehmen && e.ist_beim_uebernehmen.text) t += '**Beim Übernehmen:** ' + e.ist_beim_uebernehmen.text + '\n\n';
  if (e.kaufpreis_fuer_cashflow) t += '**Kaufpreis für ' + e.kaufpreis_fuer_cashflow.ziel_cashflow_monat + ' € Cashflow im Monat:** ' + e.kaufpreis_fuer_cashflow.text + '\n\n';   /* v7230 */
  if (e.leerstand && e.leerstand.length) t += '**Leerstand**\n' + e.leerstand.map((x) => '- ' + x.text + (x.frage ? ' ' + x.frage : '')).join('\n') + '\n\n';   /* v7310 */
  if (e.mieten_je_wohnung && e.mieten_je_wohnung.schnitt_text) t += '**Mieten je Wohnung:** ' + e.mieten_je_wohnung.schnitt_text + ' Tabelle, Balken und CSV: mietpotenzial_objekt mit einlesen_vorgang.\n\n';
  if (e.baulasten && e.baulasten.length) t += '**Baulasten (aus der Baulastenauskunft)**\n' + e.baulasten.map((b) => '- ' + (b.schwer ? 'Baulast schwer: ' : 'Baulast: ') + b.art
    + (b.blatt ? ' (Blatt ' + b.blatt + ')' : '') + (b.rolle === 'beguenstigt' ? ', zugunsten dieses Grundstücks' : b.rolle === 'belastet' ? ', belastet dieses Grundstück' : '')
    + (b.inhalt ? '. ' + b.inhalt : '') + ' (' + b.herkunft + ')').join('\n') + '\n\n';   /* v7350 */
  if (e.annahmen.length) t += '**Annahmen**\n' + e.annahmen.map((x) => '- ' + x).join('\n') + '\n\n';
  if (e.entfaellt.length) t += '**Nicht in dieser Auswertung**\n' + e.entfaellt.map((x) => '- ' + x).join('\n');
  return t.trim();
}

/* ── Schema der Ausgabe ── */
const N = { type: ['number', 'null'] }, S = { type: ['string', 'null'] };
const AUSGABE = { type: 'object', required: ['ok', 'art'], properties: {
  ok: { type: 'boolean' }, art: { type: 'string' }, hinweis: S, rueckfrage: { type: 'boolean' }, fehlt: { type: 'array', items: { type: 'string' } }, fragen: { type: 'array', items: { type: 'string' } },
  ersteinschaetzung: { type: 'object', properties: { score: N, stufe: { type: ['object', 'null'] }, label: S, ueberschrift: S, begruendung: S, ampel: S, urteil: S, lageklasse: S, ziel_text: S } },
  pruefsteine: { type: 'array', items: { type: 'object', properties: { art: { type: 'string' }, ampel: { type: 'string' }, titel: { type: 'string' }, text: { type: 'string' }, wert: { type: 'string' }, unter: { type: 'string' } } } },
  zielkaufpreis: { type: ['object', 'null'] }, miete: { type: ['object', 'null'] }, mietpotenzial: { type: ['object', 'null'] },
  dafuer: { type: 'array', items: { type: 'string' } }, dagegen: { type: 'array', items: { type: 'string' } },
  kennzahlen: { type: 'object' }, teilscores: { type: 'array' }, eingaben: { type: 'object' }, annahmen: { type: 'array', items: { type: 'string' } },
  entfaellt: { type: 'array', items: { type: 'string' } }, so_sagen: S,
  verhandlung: { type: ['object', 'null'] }, marktpreisindikation: { type: ['object', 'null'] },   /* v6130 */
  miete_annahme: { type: ['object', 'null'] },   /* v6170 */
  mpi_frage: { type: ['object', 'null'] },   /* v7130 · Ja/Nein-Karte zur Marktpreisindikation (steuerung.js mpiFrage) */
  verkehrswert_objekt: { type: ['object', 'null'] },   /* marktvergleich-2 */
  zielrendite: { type: ['object', 'null'], properties: { pct: N, lageklasse: S, lageklasse_herkunft: S, ziel_herkunft: S, text: S } },   /* v7340 */
  kaufpreis_fuer_cashflow: { type: ['object', 'null'] },   /* v7230 */
  leerstand: { type: ['array', 'null'] }, mieten_je_wohnung: { type: ['object', 'null'] },   /* v7310 */
  baulasten: { type: ['array', 'null'] }, baulasten_hinweis: S,   /* v7350 */
  /* v7370 · Ist, Bestand (möglich), Neuvermietung (denkbar), Ist beim Übernehmen */
  szenarien: { type: ['object', 'null'], properties: { version: S, ist: { type: 'object', properties: { titel: S, art: S, miete_monat: N, cashflow_monat: N, bruttorendite_pct: N, nettorendite_pct: N, dscr: N, ertragswert: N, herkunft: S, entfaellt: { type: 'boolean' }, grund: S } }, bestand: { type: 'object', properties: { titel: S, art: S, miete_monat: N, cashflow_monat: N, bruttorendite_pct: N, nettorendite_pct: N, dscr: N, ertragswert: N, herkunft: S, entfaellt: { type: 'boolean' }, grund: S } }, neuvermietung: { type: 'object', properties: { titel: S, art: S, miete_monat: N, cashflow_monat: N, bruttorendite_pct: N, nettorendite_pct: N, dscr: N, ertragswert: N, herkunft: S, entfaellt: { type: 'boolean' }, grund: S } },
    ertragswert: { type: 'object', properties: { enthalten: { type: 'boolean' }, stand: S, text: S } }, score_bleibt: S, hochrechnung: S, uebernehmen: S } },
  ist_beim_uebernehmen: { type: ['object', 'null'], properties: { monat: N, korrigiert: { type: 'boolean' }, text: S } }
} };

const WERKZEUG = { name: 'quickcheck_auswertung', stufe: 'lesen', fn: quickcheck_auswertung, titel: 'Quick-Check mit Gesamtauswertung', uri: UI_URI,
  beschreibung: 'Quick-Check aus Eckdaten mit derselben Auswertung wie im Quick-Check der App: Ersteinschätzung mit Score und Stufe, Prüfsteine '
    + '(Preis gegen Marktspanne, Zustand und Modernisierung, Rendite gegen das Ziel der Lageklasse, Finanzierung trägt sich), Zielkaufpreis mit der '
    + 'Grenze, die greift, angesetzte Miete mit Mietspiegel, Kappung und Mietpreisbremse, Mietpotenzial, Dafür und Dagegen, Kennzahlen, Teilscores, '
    + 'Annahmen, dazu ein Überblick „Kaufen oder nicht“ (v7730): Finanzierung, warum der Zielkaufpreis mit allen Grenzen, vermietet ja oder nein (vermietet), '
    + 'Küche und Stellplatz als Zusatzmiete (einbaukueche: Zuschlag laut Mietspiegel des Orts, sonst Frage, stellplaetze: Miete nur aus der Anzeige, sonst Frage, nie geschätzt; '
    + 'eingerechnet erst nach Bestätigung, Score unverändert). Bilder der Anzeige siehst du dir selbst an (offener Tab oder eingefügt), übernimm nur, was zu sehen ist. '
    + 'Dieselben Kerne wie die App. Pflicht wie im Quick-Check: Kaufpreis, Nettokaltmiete, Wohnfläche, PLZ, Ort, Hausgeld und nicht umlagefähiger '
    + 'Anteil, fehlt etwas, kommt eine Rückfrage. Zustand keine_angabe: Zustand und Modernisierung entfallen. Nichts wird gespeichert, mit geänderten Annahmen erneut aufrufen. '
    + 'verhandlung trägt Urteil, Zielkaufpreis (Stufe 1 und 2), Verhandlungsspanne und, wenn der Kern verhandeln lässt, eine Kaufpreisofferte mit Schreiben an den Makler. '
    + 'szenarien (v7370): Ist heute, Bestand (möglich mit den heutigen Mietern, zulässig in drei Jahren) und Neuvermietung (denkbar, bei Mieterwechsel) je mit Miete, Cashflow, Rendite, DSCR, '
    + 'Zielkaufpreis und, wenn am Objekt gespeichert, Ertragswert. Score und Urteil bleiben beim Ist. quickcheck_uebernehmen übernimmt immer das Ist, danach zielbild_festlegen.',
  parameter: PARAMETER, ausgabe: AUSGABE };

const RESSOURCE = { uri: UI_URI, name: 'dealpilot-quickcheck', title: 'DealPilot Quick-Check', mimeType: 'text/html;profile=mcp-app',
  description: 'Ansicht der Quick-Check-Auswertung im DealPilot-Design (MCP App): Ersteinschätzung, Prüfsteine, Zielkaufpreis, Miete, Dafür/Dagegen, Annahmen ändern.' };
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(fs.readFileSync(UI_DATEI, 'utf8'))); }

module.exports = { WERKZEUG, RESSOURCE, UI_URI, uiHtml, markdown, quickcheck_auswertung, _potenzialGespeichert: potenzialGespeichert, szenarienAus, mietspiegelZu, _deps: () => _deps, pflichtPruefen, ipGet, zinsAusMarkt, text, _setzeDeps, PARAMETER,
  karteAusBericht, marktwertAusKarte, ARTEN, vergleichsmiete };
