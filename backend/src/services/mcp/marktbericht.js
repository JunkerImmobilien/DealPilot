'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
 * services/mcp/marktbericht.js — v6050 · DealPilot für Claude: Marktberichte im Steckbrief und als eigene Ansicht
 *
 * Marcel 04.12.2026: „Wenn es dazu Marktberichte gibt, sollen die im Steckbrief angezeigt werden, was es gibt, und dass man
 * sie sich anzeigen lassen kann, auch mit Auszügen, Bildern, Statistiken, Verläufen.“
 *
 * KEINE NEUE RECHNUNG. Gelesen wird der GESPEICHERTE Bericht über denselben Weg wie Profi-Bericht und App
 * (/marktbericht/objects/history, /marktbericht/reports/one, telegramMarktService.berichte/bericht, kostet nichts).
 * Welche Zahl „Verkehrswert“, „Marktpreisindikation“ oder „Wertindikation aus dem …“ heißt und welches Verfahren führt, ist
 * die Regel von frontend/js/marktbericht-profi.js (verfahren(), ergName, bb6b), hier wörtlich übertragen: dieselben Felder,
 * dieselbe Reihenfolge, nur ausgewählt, nie verändert. Einzige Teilung: Euro je m² Wohnfläche (wie der Profi-Bericht).
 *
 * Nach außen: keine Anbieternamen (Sprengnetter, PriceHubble, Angebotsportale), Angebotsdaten heißen „aktueller
 * Marktdurchschnitt“. Pflichtnennungen stehen nur im Quellenblock (wie im Profi-PDF). Kundentext ohne Gedankenstrich und
 * Semikolon (satz(), dieselbe Regel wie der Profi-Bericht v3219). Personenbezogenes: das Ergebnis läuft in mcpRpc.js wie
 * jedes Werkzeug durch mcpSchwaerzen.struktur, Text und structuredContent entstehen erst danach.
 * Bilder: Karten liegen NICHT im Bericht (der Profi-Bericht holt sie beim Drucken neu). Gezeigt wird nur, was gespeichert
 * ist: das Titelbild des Objekts (in DealPilot gespeichert), und nur über _meta an die Ansicht, nicht ans Modell.
 * ═══════════════════════════════════════════════════════════════════════════ */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const THUMB_MAX = 200 * 1024;
let _leser = null;
function leser() { return _leser || require('../telegramMarktService'); }
/** Prüfer: Lese-Wege ersetzen ({ berichte(uid, oid), bericht(uid, rid) }) */
function _setzeLeser(l) { _leser = l || null; }

const istZahl = (v) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
const num = (v) => (istZahl(v) ? Number(v) : null);
const STUFE_NAME = { 1: 'Marktpreisindikation', 2: 'Erweiterte Marktpreisindikation', 3: 'Wertermittlung nach ImmoWertV' };

/* ── Text nach außen ─────────────────────────────────────────────────── */
const ANBIETER = [
  [/sprengnetter/gi, 'unabhängiger Bewertungspartner'], [/price\s*hubble/gi, 'unabhängiger Bewertungspartner'],
  [/geo\s*map/gi, 'aktueller Marktdurchschnitt'], [/immobilien\s*scout(\s*24)?/gi, 'aktueller Marktdurchschnitt'],
  [/immowelt|immonet|kleinanzeigen/gi, 'aktueller Marktdurchschnitt'], [/real\s*estate\s*pilot/gi, 'aktueller Marktdurchschnitt']
];
function ohneAnbieter(t) { let s = String(t == null ? '' : t); ANBIETER.forEach(([re, w]) => { s = s.replace(re, w); }); return s; }
/* wie marktbericht-profi.js satz() (v3219): keine Gedankenstriche, keine Semikolons, „bis“ zwischen Zahlen */
function satz(t) {
  return String(t == null ? '' : t)
    .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 bis $2')
    .replace(/(\d\s?(?:€|%|€\/m²|T€|m²))\s*[–—]\s*(\d)/g, '$1 bis $2')
    .replace(/\s+[–—]\s+/g, ', ').replace(/[–—]/g, ', ')
    .replace(/\s+-\s+/g, ', ')
    .replace(/;\s*/g, ', ')
    .replace(/,\s*,/g, ',').replace(/,\s*\./g, '.');
}
function txt(t, max) {
  if (t == null || t === '') return null;
  let s = satz(ohneAnbieter(t)).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  if (max && s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, '') + ' …';
  return s || null;
}
/** Pflichtnennung im Quellenblock: Anbieternamen bleiben draußen, „© by RealEstatePilot“ ist der vereinbarte Vermerk (v5090). */
function quelleTxt(t) {
  const s = String(t == null ? '' : t);
  if (/^Angebotspreise und Angebotsmieten am Markt: © by RealEstatePilot$/.test(s)) return s;
  return satz(ohneAnbieter(s)).replace(/\s+/g, ' ').trim();
}
function datumIso(s) {
  if (!s) return null;
  if (typeof s === 'object' && s.datum) s = s.datum;
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s));
  if (m) return m[3] + '-' + m[2] + '-' + m[1];
  const d = new Date(s);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

/* ── Verfahren und Ergebnis: v6200 aus DER Datenaufbereitung des Profi-PDFs (frontend/js/marktbericht-profi-daten.js,
   gespiegelt nach backend/src/generated/rechenkerne/, services/rechenkerne.js profiDaten()). Bis v6200 stand hier eine
   wörtliche Übertragung von verfahren() und ergName, gemessen mit kleinen Abweichungen („amtlich, Stufe“ statt
   „amtlich · Stufe“, eigene Mietzeilen und Quellenzeilen). Jetzt dieselbe Funktion wie im PDF. ── */
let _pd = null;
function PD() { return _pd || (_pd = require('../rechenkerne').profiDaten()); }
function verfahren(p) {
  const v = PD().verfahren(p);
  /* dieselben Objekte, nur Zahlen als Zahl und Kundentext ohne Gedankenstrich (wie satz() im PDF) */
  v.liste.forEach((x) => Object.assign(x, { wert: num(x.wert), recht: satz(x.recht), tag: satz(x.tag), von: num(x.low), bis: num(x.high),
    abweichung_pct: x.abw != null ? x.abw : null }));
  return v;
}
function stufeVon(p) {
  const c = p.cross_check || {}, r = p.ref || {};
  const st = Number(r.wert_stufe);
  if (st === 1 || st === 2 || st === 3) return st;
  return c.available && !c.nicht_im_umfang ? 3 : 2;
}
function ergebnis(p, v) {
  const e = PD().ergebnis(p, v, null);
  return { name: e.name, wert: num(e.wert), volleigentum: num(e.volleigentum), verfahren_id: e.fuehrendId };
}
function belastbarkeit(p, v) {
  const c = p.cross_check || {}, mv = (p.valuation && p.valuation.market_value) || {};
  const fid = v.fuehrend ? v.fuehrend.id : null;
  const b = fid === 'ertragswert' ? (c.ertragswert || {}).belastbarkeit : fid === 'vergleichswert' && c.comparison ? c.comparison.belastbarkeit : null;
  if (b && istZahl(b.pct)) return { art: fid === 'ertragswert' ? 'Belastbarkeit des Ertragswerts' : 'Belastbarkeit des Vergleichswerts', pct: num(b.pct), label: b.label || null,
    abzuege: Array.isArray(b.abzuege) ? b.abzuege.slice(0, 6).map((x) => txt(x, 160)) : [] };
  if (istZahl(mv.confidence_pct)) return { art: 'Aussagekraft der Indikation', pct: num(mv.confidence_pct), label: mv.confidence_label || null, abzuege: [] };
  return null;
}

/* ── KI-Text: Auszüge (Abschnitt A als Einschätzung, B bis D je der Anfang), wie Profi zusammenfassung()/ausfuehrlich() ── */
function _absaetze(t) {
  return String(t || '').split(/\n\s*\n/).map((a) => a.replace(/\*\*/g, '').replace(/^[-*•]\s+/gm, '').trim()).filter((a) => a && !/^#/.test(a));
}
function kernaussage(md) {
  if (!md) return null;
  const a = String(md).replace(/\r/g, '').split(/\n#\s/)[0].replace(/^#[^\n]*\n/, '');
  const abs = _absaetze(a);
  return abs.length ? txt(abs[0], 360) : null;
}
function auszuege(md) {
  if (!md) return [];
  const s = String(md).replace(/\r/g, '');
  const aus = [];
  const a = _absaetze(s.split(/\n#\s/)[0].replace(/^#[^\n]*\n/, '')).slice(0, 3);
  if (a.length) aus.push({ titel: 'Einschätzung', absaetze: a.map((x) => txt(x, 900)) });
  s.split(/\n(?=#\s)/).slice(1).slice(0, 6).forEach((blk) => {
    const z = blk.split('\n'); const kopf = String(z.shift() || '').replace(/^#+\s*/, '').replace(/^[A-Z]\)\s*/, '');
    const abs = _absaetze(z.join('\n').replace(/^#{2,}\s.*$/gm, '')).slice(0, 2);
    if (kopf && abs.length) aus.push({ titel: txt(kopf, 90), absaetze: abs.map((x) => txt(x, 700)) });
  });
  return aus;
}

/* ── Kurzfassung eines Berichts (Steckbrief-Liste) ───────────────────── */
function kurz(p, md, meta) {
  meta = meta || {};
  const r = p.ref || {}, mv = (p.valuation && p.valuation.market_value) || {};
  const v = verfahren(p), e = ergebnis(p, v), st = stufeVon(p);
  const wfl = num(r.living_area) > 0 ? num(r.living_area) : null;
  return {
    report_id: meta.report_id != null ? meta.report_id : null, stufe: st, stufe_name: STUFE_NAME[st],
    erstellt: datumIso(meta.erstellt || (p.meta && p.meta.generated_at)), stichtag: datumIso(p.wertermittlungsstichtag || r.wertermittlungsstichtag || meta.erstellt),
    adresse: r.address || null, lesbar: true,
    ergebnis: e.wert != null ? { name: e.name, wert: e.wert, je_m2: wfl ? Math.round(e.wert / wfl) : null, verfahren: v.fuehrend ? v.fuehrend.name : null,
      volleigentum: e.volleigentum } : null,
    marktpreisindikation: istZahl(mv.estimated) ? { wert: num(mv.estimated), von: num(mv.low), bis: num(mv.high) } : null,
    belastbarkeit: belastbarkeit(p, v),
    kernaussage: kernaussage(md)
  };
}

/* ── Vollansicht eines Berichts (marktbericht_anzeigen) ──────────────── */
const KAT = { verkehr: 'Verkehr', bildung: 'Bildung', einkaufen: 'Einkaufen', gesundheit: 'Gesundheit', freizeit: 'Freizeit', gastronomie: 'Gastronomie', natur: 'Natur', kultur: 'Kultur' };
const BEW = [['mikrolage', 'Mikrolage'], ['makrolage', 'Makrolage'], ['nachfrage', 'Nachfrage'], ['entwicklung', 'Entwicklung'], ['bevoelkerung', 'Bevölkerung'],
  ['wertsteigerung', 'Wertsteigerungspotenzial'], ['mietentwicklung', 'Mietentwicklung'], ['mietausfallrisiko', 'Mietausfallrisiko']];
const OBJART = { haus: 'Ein- oder Zweifamilienhaus', efh: 'Einfamilienhaus', zfh: 'Zweifamilienhaus', etw: 'Eigentumswohnung', wohnung: 'Eigentumswohnung',
  mfh: 'Mehrfamilienhaus', gewerbe: 'Gewerbeobjekt', dhh: 'Doppelhaushälfte', rh: 'Reihenhaus', wgh: 'Wohn- und Geschäftshaus' };
const gross = (s) => { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };

function reihe(a) {
  return (Array.isArray(a) ? a : []).filter((x) => x && istZahl(x.median) && istZahl(x.year))
    .map((x) => ({ jahr: Number(x.year), median: num(x.median), anzahl: istZahl(x.count) ? Number(x.count) : null }));
}
function quellen(p) {
  const c = p.cross_check || {}, lv = p.land_value || {}, sw = c.sachwert || {}, irw = c.vergleichswert_irw || {}, z = p.zensus || {};
  const q = [];
  if (lv.source) q.push('Bodenrichtwert: ' + lv.source + (lv.stichtag ? ', Stichtag ' + lv.stichtag : '') + (lv.quellenvermerk ? '. ' + lv.quellenvermerk : (lv.license ? ', ' + lv.license : '')));
  (Array.isArray(c.quellen_nachweis) ? c.quellen_nachweis : []).forEach((x) => { if (x && (x.vermerk || x.url)) q.push((Array.isArray(x.kennzahlen) && x.kennzahlen.length ? x.kennzahlen.join(', ') + ': ' : '') + (x.vermerk || '') + (x.url ? ' (' + x.url + ')' : '')); });
  if (sw.sachwertfaktor && sw.sachwertfaktor.quelle) q.push('Sachwertfaktor: ' + sw.sachwertfaktor.quelle);
  if (irw.quellennachweis) q.push('Immobilienrichtwert: ' + irw.quellennachweis);
  (Array.isArray(p.quellen_nachweis_markt) ? p.quellen_nachweis_markt : []).forEach((x) => { if (x && x.vermerk === '© by RealEstatePilot') q.push('Angebotspreise und Angebotsmieten am Markt: ' + x.vermerk); });
  const mq = p.makro_kennzahlen && p.makro_kennzahlen.quellennachweis;
  if (mq) q.push('Regionaldaten: ' + (typeof mq === 'object' ? [mq.vermerk, mq.lizenz].filter(Boolean).join('. ') : mq));
  if (z.available) q.push('Zensus 2022: Statistische Ämter des Bundes und der Länder' + (z.license ? ', ' + z.license : ''));
  if (c.available && !c.nicht_im_umfang) q.push('Normalherstellungskosten: Anlage 4 ImmoWertV (NHK 2010). Baupreisindex: Statistisches Bundesamt.');
  q.push('Angebotsdaten: aktueller Marktdurchschnitt vergleichbarer Angebote.');
  const uniq = [];
  q.map(quelleTxt).forEach((x) => { if (x && uniq.indexOf(x) < 0) uniq.push(x); });
  return uniq;
}

function voll(p, md, meta) {
  meta = meta || {};
  const r = p.ref || {}, c = p.cross_check || {}, mv = (p.valuation && p.valuation.market_value) || {};
  const v = verfahren(p), e = ergebnis(p, v), st = stufeVon(p), k = kurz(p, md, meta);
  const wfl = num(r.living_area) > 0 ? num(r.living_area) : null;
  const ew = c.ertragswert || {}, band = ew.miete_band || {}, rm = p.rent || {}, zm = p.zensus || {}, s = p.sale || {}, lv = p.land_value || {}, bw = c.bodenwert || {};
  const werteV = v.liste.map((x) => x.wert).filter((x) => x != null && x > 0);
  const mieten = [
    ['Ist-Miete laut Objekt', ew.miete_ist_qm != null ? ew.miete_ist_qm : band.ist_qm, 'eigene Angabe'],
    ['Im Ertragswert angesetzt', ew.miete_qm, ew.miete_modellkonform_grund || 'marktüblich erzielbar'],
    ['Vergleichsmiete', ew.miete_vergleich_qm, 'im Ertragswert zum Vergleich herangezogen'],
    ['Band der Marktüblichkeit', null, istZahl(band.unten_qm) && istZahl(band.oben_qm) ? String(band.unten_qm).replace('.', ',') + ' bis ' + String(band.oben_qm).replace('.', ',') + ' €/m²' + (istZahl(band.band_pct) ? ' (plus minus ' + band.band_pct + ' %)' : '') : ''],
    ['Marktmiete, Angebotsmieten (Median)', rm.median_per_sqm, istZahl(rm.q25_per_sqm) ? 'Quartile ' + String(rm.q25_per_sqm).replace('.', ',') + ' bis ' + String(rm.q75_per_sqm).replace('.', ',') + ' €/m², ' + (rm.sample_size || 0) + ' Angebote' : ''],
    ['Bestandsmiete Zensus 2022', zm.nettokaltmiete_qm, zm.available ? 'Gemeinde bzw. Kreis, Stichtag Zensus' : ''],
    ['Mietspiegel', null, c.mietspiegel_ende || band.mietspiegel_ende || ew.mietspiegel_ende || '']
  ].filter((x) => istZahl(x[1]) || (x[1] === null && x[2])).map((x) => ({ art: x[0], eur_qm: num(x[1]), hinweis: txt(x[2], 220) }));
  const micro = p.micro || {};
  const teilnoten = micro.categories ? Object.keys(micro.categories).map((kk) => {
    const cc = micro.categories[kk] || {}, n = micro.groups && micro.groups[kk] && micro.groups[kk].items && micro.groups[kk].items[0];
    return { bereich: KAT[kk] || kk, punkte: num(cc.subscore), naechster: n ? String(n.name || '').split(',')[0].slice(0, 80) : null, entfernung_m: n ? num(n.distance_m) : num(cc.nearest_m) };
  }) : [];
  const as = p.assessment || {};
  const makro = ((p.makro_kennzahlen && p.makro_kennzahlen.werte) || []).slice(0, 10).map((w) => ({ kennzahl: w.label, gebiet: w.gebiet || null, wert: num(w.wert),
    nachkomma: istZahl(w.nachkomma) ? Number(w.nachkomma) : 1, vorzeichen: !!w.vorzeichen, einheit: w.einheit || '', jahr: w.jahr || null, von_jahr: w.von_jahr || null }));
  const mh = p.market_history || {};
  const y = (p.valuation && p.valuation.yield) || {};
  const ab = mv.angebot_abschlag || null;
  return {
    ok: true, art: 'marktbericht', report_id: k.report_id, stufe: st, stufe_name: STUFE_NAME[st], erstellt: k.erstellt, stichtag: k.stichtag,
    kopf: { adresse: r.address || null, objektart: OBJART[String(r.property_type || '').toLowerCase()] || r.property_type || null, wohnflaeche_m2: num(r.living_area),
      grundstueck_m2: num(r.plot_area), baujahr: istZahl(r.build_year) ? String(Math.round(Number(r.build_year))) : null, kaufpreis: num(r.purchase_price),
      ortsteil: r.ortsteil || null, gemeinde: r.gemeinde || r.city || null },
    ergebnis: e.wert != null ? { name: e.name, wert: e.wert, je_m2: wfl ? Math.round(e.wert / wfl) : null, volleigentum: e.volleigentum,
      kaufpreis_abweichung_pct: num(r.purchase_price) != null && e.wert > 0 ? Math.round((num(r.purchase_price) / e.wert - 1) * 1000) / 10 : null } : null,
    verfahren: v.liste.map((x) => ({ id: x.id, name: x.name, wert: x.wert, je_m2: wfl ? Math.round(x.wert / wfl) : null, recht: x.recht, tag: x.tag, fuehrend: !!x.fuehrend,
      stuetzend: !!x.stuetzend, abweichung_zum_fuehrenden_pct: x.stuetzend ? x.abweichung_pct : undefined, von: x.von, bis: x.bis })),
    verfahrenswahl: v.fuehrend ? { verfahren: v.fuehrend.name, grund: txt(v.grund, 400), quelle: v.grundQuelle || null,
      stuetzend: v.stuetzend ? v.stuetzend.name : null, abweichung_pct: v.stuetzend ? v.stuetzend.abweichung_pct : null,
      ohne_stuetzendes: !v.stuetzend && v.stuetzendGrund ? txt(v.stuetzendGrund, 300) : null } : null,
    spanne_verfahren: werteV.length > 1 ? { von: Math.min.apply(null, werteV), bis: Math.max.apply(null, werteV), anzahl: werteV.length } : null,
    marktpreisindikation: istZahl(mv.estimated) ? { wert: num(mv.estimated), von: num(mv.low), bis: num(mv.high), je_m2_median: num(mv.basis_median_sqm),
      abschlag_pct: ab && istZahl(ab.pct) ? num(ab.pct) : null, vor_abschlag: ab && ab.roh ? num(ab.roh.estimated) : null,
      aussagekraft_pct: num(mv.confidence_pct), aussagekraft: mv.confidence_label || null, angebote: istZahl(s.sample_size) ? Number(s.sample_size) : null } : null,
    belastbarkeit: k.belastbarkeit,
    bodenwert: (istZahl(lv.value_sqm) || istZahl(bw.wert)) ? { bodenrichtwert_qm: num(lv.value_sqm), stichtag: lv.stichtag || null, nutzung: lv.nutzung || null,
      bodenwert: num(bw.wert), quelle: lv.source || null } : null,
    liegenschaftszins: istZahl(ew.liegenschaftszins_pct) ? { pct: num(ew.liegenschaftszins_pct), stufe: ew.liegenschaftszins_stufe || null,
      herkunft: p.wertermittlung_herkunft ? txt(p.wertermittlung_herkunft.kurz, 160) : null,
      /* v7440 · RND-Anpassung (Stufe N): amtlicher Satz bleibt sichtbar, Text wie Web und Profi-Bericht */
      ...(ew.liegenschaftszins_anpassung && ew.liegenschaftszins_anpassung.angepasst && ew.liegenschaftszins_anpassung.art === 'rnd_dealpilot'
        ? { amtlich_pct: num(ew.liegenschaftszins_anpassung.basis_pct), anpassung: txt(ew.liegenschaftszins_anpassung.kurz, 400) } : {}) } : null,
    mieten: mieten,
    lage: { mikro_punkte: num(micro.score), mikrolage: as.mikrolage ? gross(as.mikrolage) : null, makrolage: as.makrolage ? gross(as.makrolage) : null,
      teilnoten: teilnoten, bewertung: BEW.filter((b) => as[b[0]]).map((b) => ({ name: b[1], wert: gross(as[b[0]]) })) },
    region: { kennzahlen: makro,
      zensus: zm.available ? { gebiet: (zm.gemeinde && zm.gemeinde.name) || zm.kreis_name || null, leerstandsquote_pct: num(zm.leerstandsquote), eigentuemerquote_pct: num(zm.eigentuemerquote),
        nettokaltmiete_qm: num(zm.nettokaltmiete_qm) } : null,
      bevoelkerung_trend_pct: num(p.bevoelkerung_trend_pct) },
    markt: { kauf: istZahl(s.median_per_sqm) ? { q25: num(s.q25_per_sqm), median: num(s.median_per_sqm), q75: num(s.q75_per_sqm), angebote: num(s.sample_size) } : null,
      miete: istZahl(rm.median_per_sqm) ? { q25: num(rm.q25_per_sqm), median: num(rm.median_per_sqm), q75: num(rm.q75_per_sqm), angebote: num(rm.sample_size) } : null,
      umkreis_km: istZahl(s.used_radius_m) ? Math.round(Number(s.used_radius_m) / 1000) : null,
      preisentwicklung_pct: num(p.price_trend_pct), mietentwicklung_pct: num(p.rent_trend_pct),
      vermarktungsdauer_tage: p.market_dynamics && istZahl(p.market_dynamics.days_on_market) ? Number(p.market_dynamics.days_on_market) : num(p.days_on_market) },
    verlaeufe: { kaufpreise: reihe(mh.price), mieten: reihe(mh.rent), von: mh.start_year || null, bis: mh.end_year || null },
    rendite: { kaufpreis: num(r.purchase_price), jahresnettokaltmiete: num(y.annual_net_rent), bruttorendite_pct: num(y.gross_yield_pct), faktor: num(y.rent_multiplier) },
    auszuege: auszuege(md),
    pruefen: Array.isArray(p.plausibilitaet) ? p.plausibilitaet.filter(Boolean).slice(0, 8).map((x) => txt(x, 240)) : [],
    hinweise_rechnung: Array.isArray(c.notes) ? c.notes.slice(0, 6).map((x) => txt(x, 300)).filter(Boolean) : [],
    quellen: quellen(p),
    bilder: { karten_im_bericht: false, hinweis: 'Karten und weitere Fotos stehen im Profi-Bericht (Als PDF). Der gespeicherte Bericht enthält keine Kartenbilder.' }
  };
}

/* ── Berichte eines Objekts ─────────────────────────────────────────── */
function _sortiert(l) { return (l || []).slice().sort((a, b) => new Date(b.erstellt) - new Date(a.erstellt)); }
/** Wahl wie Profi-Bericht und pdf_erstellen (berichtFuer, v5840): neuester Stufe 3, sonst neuester ab Stufe 2, sonst der neueste. */
function standardBericht(l, kurzListe) {
  const st = (x) => { const k = (kurzListe || []).find((y) => String(y.report_id) === String(x.report_id)); return x.stufe != null ? x.stufe : (k ? k.stufe : null); };
  const s = _sortiert(l);
  const x = s.filter((b) => st(b) === 3)[0] || s.filter((b) => Number(st(b) || 0) >= 2)[0] || s[0] || null;
  return x ? x.report_id : null;
}
async function fuerObjekt(userId, objektId, max) {
  const L = leser();
  let b;
  try { b = await L.berichte(userId, objektId); } catch (e) { return { ok: false, grund: String((e && e.message) || e).slice(0, 200) }; }
  if (!b || !b.ok) return { ok: false, grund: (b && b.grund) || 'nicht lesbar' };
  const alle = _sortiert(b.berichte);
  const zeig = alle.slice(0, max || 6);
  const kurzL = await Promise.all(zeig.map(async (x) => {
    let one = null;
    try { one = await L.bericht(userId, x.report_id); } catch (e) { one = null; }
    if (one && one.ok && one.data && typeof one.data === 'object') return kurz(one.data, one.report_md, { report_id: x.report_id, erstellt: x.erstellt });
    return { report_id: x.report_id, erstellt: datumIso(x.erstellt), stufe: x.stufe || null, stufe_name: STUFE_NAME[x.stufe] || 'Marktbericht', lesbar: false };
  }));
  return { ok: true, anzahl: alle.length, berichte: kurzL, weitere: Math.max(0, alle.length - zeig.length), standard_pdf: standardBericht(alle, kurzL), alle: alle };
}

/* ── v6200 · Die Ansicht im Aufbau des Profi-PDFs ──────────────────────
   Marcel 06.12.2026: „Kann der Marktbericht auch visualisiert werden im MCP, dass er so dargestellt wird wie das PDF, nur
   in Claude?“ Die Ansicht ui://dealpilot/marktbericht-v6200.html zeichnet `profi`: DpProfiDaten.bericht() mit genau den
   Optionen, die das PDF hat, außer Karten, Zonen und Fotos (holt das PDF beim Drucken, sie liegen nicht im Bericht).
   Texte wie im PDF: satz() der Aufbereitung (ein einzelnes „–“ als „kein Wert“ bleibt, wie im PDF), Anbieternamen draußen,
   die Pflichtnennung „© by RealEstatePilot“ nur in den Quellen. Der gespeicherte KI-Text bleibt, wie er ist (Marcel
   04.12.2026: alter Text mit drittem Verfahren bleibt wie gespeichert). */
function _tief(x, f) {
  if (typeof x === 'string') return /^data:/.test(x) ? x : f(x);
  if (Array.isArray(x)) return x.map((y) => _tief(y, f));
  if (x && typeof x === 'object') { const o = {}; Object.keys(x).forEach((k) => { o[k] = _tief(x[k], f); }); return o; }
  return x;
}
function ansichtDaten(p, md, opt) {
  opt = opt || {};
  const D = PD();
  const B = D.bericht(p, md, { id: opt.report_id, erstellt: opt.erstellt || null, od: opt.od || {}, score: opt.score || null, zonen: false, karten: false });
  const rw = B.rechenwege || {};
  if (rw.sachwert) {
    if (rw.sachwert.boden) rw.sachwert.boden = { zeilen: D.staffelZeilen(rw.sachwert.boden.zeilen, rw.sachwert.boden.fundstellen) };
    if (rw.sachwert.sach) { rw.sachwert.sach.zeilen = D.staffelZeilen(rw.sachwert.sach.zeilen, rw.sachwert.sach.fundstellen); delete rw.sachwert.sach.fundstellen; }
  }
  if (rw.ertrag) { rw.ertrag.zeilen = D.staffelZeilen(rw.ertrag.zeilen, rw.ertrag.fundstellen); delete rw.ertrag.fundstellen; }
  if (rw.erbbau && rw.erbbau.art === 'rechenweg') rw.erbbau.zeilen = D.staffelZeilen(rw.erbbau.zeilen);
  const v = B.verfahren;
  B.verfahren = { fuehrend: v.fuehrend ? v.fuehrend.id : null, stuetzend: v.stuetzend ? v.stuetzend.id : null, plausibilisierung: !!v.plausibilisierung };
  const e = B.ergebnis;
  B.ergebnis = { name: e.name, wert: num(e.wert), volleigentum: num(e.volleigentum), stufe: e.stufe, wfl: e.wfl, fuehrend: e.fuehrendId };
  const quellenRoh = B.quellen;
  const aus = _tief(B, (t) => D.satz(ohneAnbieter(t)));
  aus.quellen = quellenRoh.map((q) => (/^Angebotspreise und Angebotsmieten am Markt: © by RealEstatePilot$/.test(q) ? q : D.satz(ohneAnbieter(q))));
  return aus;
}
/** Score der App wie das PDF (appScore): Investor Deal Score nur mit Merkmal deal_score_v2, sonst der DealPilot-Score, nie p.deal_score */
async function appScore(userId, od) {
  od = od || {};
  let sc = null;
  let hat = false;
  try { hat = await require('./visuell')._investorPlan(userId); } catch (e) { hat = false; }
  if (hat && istZahl(od._ds2_score)) sc = { score: Math.round(Number(od._ds2_score)), name: 'Investor Deal Score' };
  else if (istZahl(od._dealpilot_score)) sc = { score: Math.round(Number(od._dealpilot_score)), name: 'DealPilot Score' };
  if (sc) { sc.wort = ''; try { sc.wort = require('../rechenkerne').stufe(sc.score).wort; } catch (e) { /* ohne Wort */ } }
  return sc;
}
function soSagen(aus) {
  const e = aus.ergebnis, s = [];
  const euro = (x) => Math.round(Number(x)).toLocaleString('de-DE') + ' Euro';
  s.push('Der Marktbericht ' + (aus.kopf && aus.kopf.adresse ? 'für ' + aus.kopf.adresse + ' ' : '') + 'ist als Ansicht eingeblendet');
  if (e && e.wert != null) s.push(e.name + ' ' + euro(e.wert) + (aus.verfahren && aus.verfahren.length ? ', führend ' + (aus.verfahren.find((x) => x.fuehrend) || {}).name : ''));
  const st = (aus.verfahren || []).find((x) => x.stuetzend);
  if (st) s.push('Stützend ' + st.name + ' ' + euro(st.wert) + (st.abweichung_zum_fuehrenden_pct != null ? ', ' + String(Math.abs(st.abweichung_zum_fuehrenden_pct)).replace('.', ',') + ' Prozent ' + (st.abweichung_zum_fuehrenden_pct >= 0 ? 'darüber' : 'darunter') : ''));
  const m = aus.marktpreisindikation;
  if (m && m.von != null && m.bis != null) s.push('Spanne der Marktpreisindikation ' + euro(m.von) + ' bis ' + euro(m.bis));
  let t = s.map((x) => x.replace(/\s+\(.*?\)/g, '') + '.').join(' ');
  try { t = require('./soSagen').sprechbar(t); } catch (x) { /* so lassen */ }
  return t;
}

/* ── Werkzeug marktbericht_anzeigen (mit Objekt per id, ohne Objekt per report_id, nur Berichte dieses Kontos) ── */
function appLink(basis, rid) { return String(basis || '').replace(/\/+$/, '') + '/marktbericht-app/index.html?report=' + encodeURIComponent(rid); }
async function marktbericht_anzeigen(ctx, a) {
  a = a || {};
  const V = require('./visuell');
  const L = leser();
  const mitRid = a.report_id != null && a.report_id !== '';
  let z = null, alle = [], rid = null, ohneObjekt = false;
  if (a.id != null && a.id !== '') {
    z = await V._zeile(ctx.userId, a.id);
    if (!z) return { ok: false, art: 'marktbericht', gefunden: false, hinweis: 'Objekt nicht gefunden. Nimm die id aus objekte_liste, oder für einen Bericht ohne Objekt nur die report_id (marktberichte_liste).' };
    ctx.merkeObjekt(z.id);
    let b;
    try { b = await L.berichte(ctx.userId, z.id); } catch (e) { b = { ok: false, grund: String((e && e.message) || e).slice(0, 200) }; }
    if (!b || !b.ok) return { ok: false, art: 'marktbericht', id: z.id, hinweis: 'Die Marktberichte ließen sich gerade nicht lesen: ' + ((b && b.grund) || 'unbekannt') + '. Nichts wurde abgerufen.' };
    alle = _sortiert(b.berichte);
    if (!alle.length) return { ok: false, art: 'marktbericht', id: z.id, kein_bericht: true, preis_werkzeug: 'marktbericht_preis',
      hinweis: 'Für dieses Objekt gibt es noch keinen Marktbericht. Biete marktbericht_preis an (nennt Stufe, Inhalt und Kosten). Keinen Bericht erfinden.' };
    if (mitRid) {
      const x = alle.find((y) => String(y.report_id) === String(a.report_id));
      if (!x) return { ok: false, art: 'marktbericht', id: z.id, nicht_gefunden: true, berichte: alle.map((y) => ({ report_id: y.report_id, erstellt: datumIso(y.erstellt), stufe: y.stufe })),
        hinweis: 'Diesen Bericht gibt es zu diesem Objekt nicht. Nimm eine report_id aus berichte.' };
      rid = x.report_id;
    } else rid = standardBericht(alle);
  } else {
    /* v6200 · ohne Objekt: Marktpreisindikation ohne Objekt, Berichte aus der Liste des Kontos. Nur eigene Berichte: die Liste
       liest nur das eigene Konto, und /reports/one bindet den Nutzer (fremder Bericht = 404). */
    if (!mitRid) return { ok: false, art: 'marktbericht', hinweis: 'Nenne die id des Objekts oder die report_id des Berichts. Alle Berichte des Kontos nennt marktberichte_liste.' };
    let b;
    try { b = await L.berichte(ctx.userId, ''); } catch (e) { b = { ok: false, grund: String((e && e.message) || e).slice(0, 200) }; }
    if (!b || !b.ok) return { ok: false, art: 'marktbericht', hinweis: 'Die Marktberichte ließen sich gerade nicht lesen: ' + ((b && b.grund) || 'unbekannt') + '. Nichts wurde abgerufen.' };
    const x = (b.berichte || []).find((y) => String(y.report_id) === String(a.report_id));
    if (!x) return { ok: false, art: 'marktbericht', nicht_gefunden: true, hinweis: 'Diesen Marktbericht gibt es in diesem Konto nicht. Die Nummern nennt marktberichte_liste.' };
    rid = x.report_id; alle = [x];
    if (x.objekt_ref && UUID.test(String(x.objekt_ref))) z = await V._zeile(ctx.userId, x.objekt_ref);
    ohneObjekt = !z;
  }
  const meta = alle.find((y) => String(y.report_id) === String(rid)) || {};
  let one;
  try { one = await L.bericht(ctx.userId, rid); } catch (e) { one = { ok: false, grund: String((e && e.message) || e).slice(0, 200) }; }
  if (!one || !one.ok || !one.data) return { ok: false, art: 'marktbericht', id: z ? z.id : null, report_id: rid, hinweis: 'Der Bericht ließ sich nicht lesen: ' + ((one && one.grund) || 'unbekannt') + '.' };
  const aus = voll(one.data, one.report_md, { report_id: rid, erstellt: meta.erstellt });
  const d = (z && z.data) || {};
  aus.profi = ansichtDaten(one.data, one.report_md, { report_id: rid, erstellt: meta.erstellt, od: d, score: z ? await appScore(ctx.userId, d) : null });
  aus.quellen = aus.profi.quellen.slice();   /* v6200 · dieselben Quellenzeilen wie das PDF */
  const foto = typeof d._thumb === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(d._thumb) && d._thumb.length <= THUMB_MAX ? d._thumb : null;
  if (foto) ctx.uiMeta = { foto: foto };
  aus.id = z ? z.id : null;
  aus.ohne_objekt = ohneObjekt;
  aus.objekt = { bezeichnung: z ? (z.name || aus.kopf.adresse) : aus.kopf.adresse, titelbild: !!foto, angelegt: !!z };
  aus.andere_berichte = z ? alle.filter((y) => String(y.report_id) !== String(rid)).slice(0, 8).map((y) => ({ report_id: y.report_id, erstellt: datumIso(y.erstellt), stufe: y.stufe || null,
    stufe_name: STUFE_NAME[y.stufe] || 'Marktbericht' })) : [];
  aus.link = appLink(ctx.basis, rid);
  aus.pdf = { werkzeug: 'pdf_erstellen', argumente: z ? { art: 'marktbericht', id: z.id, report_id: rid } : { art: 'marktbericht', report_id: rid } };
  aus.hinweis = 'Gespeicherter Marktbericht, als Ansicht im Aufbau des Profi-PDFs eingeblendet (Zahlen und Texte aus derselben Aufbereitung wie das PDF, nichts nachgerechnet). '
    + 'Das gilt auch für Berichte ohne Objekt. Indikation, kein Gutachten nach § 194 BauGB. Anbieter nie beim Namen nennen. Für ein PDF pdf_erstellen mit art marktbericht und dieser report_id.';
  aus.so_sagen = soSagen(aus);
  return aus;
}

/* ── v6200 · Werkzeug marktberichte_liste: alle Berichte des Kontos, mit und ohne Objekt; Klick öffnet die Ansicht ── */
async function marktberichte_liste(ctx, a) {
  a = a || {};
  const L = leser();
  let b;
  try { b = await L.berichte(ctx.userId, ''); } catch (e) { b = { ok: false, grund: String((e && e.message) || e).slice(0, 200) }; }
  if (!b || !b.ok) return { ok: false, art: 'marktberichte', hinweis: 'Die Marktberichte ließen sich gerade nicht lesen: ' + ((b && b.grund) || 'unbekannt') + '. Nichts wurde abgerufen.' };
  const max = Math.max(1, Math.min(60, parseInt(a.max, 10) || 30));
  const alle = _sortiert(b.berichte);
  const zeig = alle.slice(0, max).map((x) => ({ report_id: x.report_id, erstellt: datumIso(x.erstellt), stufe: x.stufe || null, stufe_name: STUFE_NAME[x.stufe] || 'Marktbericht',
    adresse: x.adresse || null, objekt_id: x.objekt_ref && UUID.test(String(x.objekt_ref)) ? x.objekt_ref : null, mit_objekt: !!(x.objekt_ref && UUID.test(String(x.objekt_ref))),
    marktwert: x.wert != null && Number.isFinite(Number(x.wert)) ? Number(x.wert) : null }));
  const ohne = zeig.filter((x) => !x.mit_objekt).length;
  return { ok: true, art: 'marktberichte', anzahl: alle.length, gezeigt: zeig.length, ohne_objekt: ohne, berichte: zeig,
    so_sagen: alle.length ? 'Du hast ' + alle.length + (alle.length === 1 ? ' Marktbericht' : ' Marktberichte') + ' in DealPilot' + (ohne ? ', davon ' + ohne + ' ohne Objekt' : '') + '. Tippe einen an, dann blende ich ihn ein.' : 'Du hast noch keinen Marktbericht in DealPilot.',
    hinweis: 'Liste der gespeicherten Marktberichte dieses Kontos (mit und ohne Objekt). Einen Bericht zeigt marktbericht_anzeigen mit report_id (bei Berichten mit Objekt dazu die id).' };
}

/* ── Text (Markdown) ─────────────────────────────────────────────────── */
const zelle = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n+/g, ' ');
function tab(kopf, zeilen) { return '| ' + kopf.map(zelle).join(' | ') + ' |\n|' + kopf.map(() => '---').join('|') + '|\n' + zeilen.map((z) => '| ' + z.map(zelle).join(' | ') + ' |').join('\n'); }
function eur(x) { return x == null || !Number.isFinite(Number(x)) ? 'nicht im Bericht' : Math.round(Number(x)).toLocaleString('de-DE') + ' €'; }
function zk(x, n) { return x == null || !Number.isFinite(Number(x)) ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 }); }
function datumDe(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : (s || ''); }
/** Steckbrief-Abschnitt Marktberichte */
function listeMd(mb) {
  if (!mb) return '';
  if (mb.ok === false) return '**Marktberichte:** ' + (mb.hinweis || 'gerade nicht lesbar');
  if (!mb.anzahl) return '**Marktberichte:** noch keiner. Preis und Inhalt nennt marktbericht_preis.';
  return '**Marktberichte (' + mb.anzahl + ')**\n\n' + tab(['Bericht', 'Stufe', 'Datum', 'Ergebnis', 'Spanne', 'Belastbarkeit'], mb.berichte.map((x) => [
    x.report_id, x.stufe_name || '', datumDe(x.stichtag || x.erstellt),
    x.ergebnis ? x.ergebnis.name + ' ' + eur(x.ergebnis.wert) : (x.lesbar === false ? 'nicht lesbar' : 'kein Wert'),
    x.marktpreisindikation && x.marktpreisindikation.von != null ? eur(x.marktpreisindikation.von) + ' bis ' + eur(x.marktpreisindikation.bis) : '',
    x.belastbarkeit ? (x.belastbarkeit.label || '') + (x.belastbarkeit.pct != null ? ' ' + zk(x.belastbarkeit.pct) + ' %' : '') : ''])) + '\n\n'
    + (mb.weitere ? mb.weitere + ' ältere Berichte nicht aufgeführt. ' : '') + 'Anzeigen mit marktbericht_anzeigen {id, report_id}, PDF mit pdf_erstellen {art: marktbericht, id, report_id}.';
}
function markdown(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Kein Marktbericht.';
  const k = e.kopf || {}, t = [];
  t.push('## Marktbericht ' + (k.adresse || '') + '\n' + [e.stufe_name, 'Stichtag ' + datumDe(e.stichtag), 'Bericht ' + e.report_id].filter(Boolean).join(' · '));
  if (e.ergebnis) t.push('**' + e.ergebnis.name + ': ' + eur(e.ergebnis.wert) + '**' + (e.ergebnis.je_m2 ? ' (' + zk(e.ergebnis.je_m2) + ' €/m²)' : '')
    + (e.ergebnis.volleigentum != null ? ', bei Volleigentum ' + eur(e.ergebnis.volleigentum) : ''));
  if (e.verfahren.length) t.push(tab(['Verfahren', 'Wert', '€/m²', 'Grundlage', ''], e.verfahren.map((v) => [v.name, eur(v.wert), v.je_m2 != null ? zk(v.je_m2) : '', v.recht, v.fuehrend ? 'führend' : (v.stuetzend ? 'stützend' + (v.abweichung_zum_fuehrenden_pct != null ? ' ' + (v.abweichung_zum_fuehrenden_pct > 0 ? '+' : (v.abweichung_zum_fuehrenden_pct < 0 ? '−' : '')) + zk(Math.abs(v.abweichung_zum_fuehrenden_pct), 1) + ' %' : '') : '')])));
  if (e.verfahrenswahl && e.verfahrenswahl.grund) t.push('Führend: ' + e.verfahrenswahl.verfahren + '. ' + e.verfahrenswahl.grund + (e.verfahrenswahl.quelle ? ' (' + e.verfahrenswahl.quelle + ')' : ''));
  if (e.verfahrenswahl && e.verfahrenswahl.ohne_stuetzendes) t.push('Kein stützendes Verfahren. ' + e.verfahrenswahl.ohne_stuetzendes);   /* v6120 */
  const m = e.marktpreisindikation;
  const z = [];
  if (m) z.push(['Marktpreisindikation', eur(m.wert) + (m.von != null ? ', Spanne ' + eur(m.von) + ' bis ' + eur(m.bis) : '')]);
  if (e.belastbarkeit) z.push([e.belastbarkeit.art, (e.belastbarkeit.label || '') + (e.belastbarkeit.pct != null ? ' ' + zk(e.belastbarkeit.pct) + ' %' : '')]);
  if (e.bodenwert) z.push(['Bodenrichtwert', e.bodenwert.bodenrichtwert_qm != null ? zk(e.bodenwert.bodenrichtwert_qm) + ' €/m²' + (e.bodenwert.stichtag ? ', Stichtag ' + e.bodenwert.stichtag : '') : 'nicht im Bericht']);
  if (e.bodenwert && e.bodenwert.bodenwert != null) z.push(['Bodenwert', eur(e.bodenwert.bodenwert)]);
  if (e.liegenschaftszins) z.push(['Liegenschaftszins', zk(e.liegenschaftszins.pct, 2) + ' %' + (e.liegenschaftszins.herkunft ? ', ' + e.liegenschaftszins.herkunft : '')]);
  if (z.length) t.push(tab(['Kennzahl', 'Wert'], z));
  if (e.mieten.length) t.push('**Mieten je m²**\n\n' + tab(['Art', '€/m²', 'Hinweis'], e.mieten.map((x) => [x.art, x.eur_qm != null ? zk(x.eur_qm, 2) : '', x.hinweis || ''])));
  const mk = e.markt, mz = [];
  if (mk.kauf) mz.push(['Kaufpreise €/m²', zk(mk.kauf.q25), zk(mk.kauf.median), zk(mk.kauf.q75), zk(mk.kauf.angebote)]);
  if (mk.miete) mz.push(['Mieten €/m²', zk(mk.miete.q25, 2), zk(mk.miete.median, 2), zk(mk.miete.q75, 2), zk(mk.miete.angebote)]);
  if (mz.length) t.push('**Markt** (aktueller Marktdurchschnitt' + (mk.umkreis_km ? ', Umkreis ' + mk.umkreis_km + ' km' : '') + ')\n\n' + tab(['', 'Unteres Quartil', 'Median', 'Oberes Quartil', 'Angebote'], mz));
  const tr = [];
  if (mk.preisentwicklung_pct != null) tr.push(['Preisentwicklung', zk(mk.preisentwicklung_pct, 1) + ' % p. a.']);
  if (mk.mietentwicklung_pct != null) tr.push(['Mietentwicklung', zk(mk.mietentwicklung_pct, 1) + ' % p. a.']);
  if (mk.vermarktungsdauer_tage != null) tr.push(['Vermarktungsdauer', zk(mk.vermarktungsdauer_tage) + ' Tage']);
  if (e.region.bevoelkerung_trend_pct != null) tr.push(['Bevölkerungsentwicklung', zk(e.region.bevoelkerung_trend_pct, 2) + ' % p. a.']);
  if (tr.length) t.push(tab(['Entwicklung', 'Wert'], tr));
  const vl = e.verlaeufe;
  if (vl.kaufpreise.length > 1 || vl.mieten.length > 1) {
    const jahre = Array.from(new Set(vl.kaufpreise.concat(vl.mieten).map((x) => x.jahr))).sort();
    t.push('**Verlauf (Median der Angebote)**\n\n' + tab(['Jahr', 'Kaufpreis €/m²', 'Miete €/m²'], jahre.map((j) => {
      const a = vl.kaufpreise.find((x) => x.jahr === j), b = vl.mieten.find((x) => x.jahr === j);
      return [j, a ? zk(a.median) : '', b ? zk(b.median, 2) : ''];
    })));
  }
  if (e.lage.teilnoten.length) t.push('**Lage**' + (e.lage.mikro_punkte != null ? ' (Mikrolage ' + zk(e.lage.mikro_punkte) + ' von 100)' : '') + '\n\n'
    + tab(['Bereich', 'Punkte', 'Nächster Ort'], e.lage.teilnoten.map((x) => [x.bereich, x.punkte != null ? zk(x.punkte) : '', (x.naechster || '') + (x.entfernung_m != null ? ' ' + zk(x.entfernung_m) + ' m' : '')])));
  if (e.region.kennzahlen.length) t.push('**Region**\n\n' + tab(['Kennzahl', 'Gebiet', 'Wert', 'Stand'], e.region.kennzahlen.map((x) => [x.kennzahl, x.gebiet || '',
    x.wert != null ? (x.vorzeichen && x.wert > 0 ? '+' : '') + zk(x.wert, x.nachkomma) + ' ' + x.einheit : '', x.jahr || ''])));
  e.auszuege.forEach((a) => t.push('**' + a.titel + '**\n\n' + a.absaetze.join('\n\n')));
  if (e.pruefen.length) t.push('**Angaben, die geprüft gehören**\n' + e.pruefen.map((x) => '- ' + x).join('\n'));
  t.push('**Quellen**\n' + e.quellen.map((x, i) => (i + 1) + '. ' + x).join('\n'));
  t.push('Indikation, kein Gutachten nach § 194 BauGB. [In DealPilot öffnen](' + e.link + ')');
  return t.join('\n\n');
}

const N = { type: ['number', 'null'] }, S = { type: ['string', 'null'] };
const UI_URI = 'ui://dealpilot/marktbericht-v6400.html';   /* v6200 · Ansicht im Aufbau des Profi-PDFs */
const UI_DATEI = require('path').join(__dirname, 'ui', 'marktbericht.html');
let _html = null;
function uiHtml() { return _html || (_html = require('./ansichtStil').einbetten(require('fs').readFileSync(UI_DATEI, 'utf8'))); }
const RESSOURCE = { uri: UI_URI, name: 'dealpilot-marktbericht', title: 'DealPilot Marktbericht', mimeType: 'text/html;profile=mcp-app',
  description: 'Marktbericht im Aufbau und in der Optik des Profi-PDFs: Deckblatt, Wertspanne, Verfahren, Lage, Miete, Rechenwege, Markt, Quellen, KI-Text (MCP App).' };
const WERKZEUG = {
  name: 'marktbericht_anzeigen', stufe: 'lesen', fn: marktbericht_anzeigen, titel: 'Marktbericht anzeigen', ansicht: true, uri: UI_URI,
  beschreibung: 'Zeigt einen VORHANDENEN Marktbericht als Ansicht im Aufbau und in der Optik des Profi-PDFs, ohne Kosten und ohne neuen Abruf, für Berichte MIT '
    + 'Objekt (id) und OHNE Objekt (nur report_id, z. B. eine Marktpreisindikation ohne Objekt): Deckblatt mit Adresse, Verkehrswert bzw. Wertindikation, '
    + 'führendem und stützendem Verfahren, Wertspanne und Verfahrensbalken, Lage mit Teilnoten, Miete mit Band, Ertrags- und Sachwert-Rechenweg, Markt mit '
    + 'Quartilen und Verläufen, Quellennachweis und KI-Text. Dieselben Zahlen und Texte wie das PDF. Ohne report_id der neueste Bericht des Objekts der Stufe 3, '
    + 'sonst der neueste ab Stufe 2. Wann nehmen: bei „zeig mir den Marktbericht“, „was steht im Bericht?“, nach einer Marktpreisindikation ohne Objekt (mit '
    + 'deren report_id), für die Knöpfe „Anzeigen“ im Steckbrief und in marktberichte_liste. Wann nicht: um einen NEUEN Bericht zu rechnen (marktbericht_preis bzw. '
    + 'marktpreis_ohne_objekt, kostet) oder für die PDF-Datei (pdf_erstellen mit art marktbericht und report_id).',
  parameter: { type: 'object', properties: { id: { type: 'string', description: 'Objekt-UUID aus objekte_liste. Bei einem Bericht ohne Objekt weglassen' },
    report_id: { type: ['integer', 'string'], description: 'Nummer des Berichts (marktberichte_liste, objekt_steckbrief, andere_berichte, Ergebnis der Marktpreisindikation). Ohne id Pflicht' } },
  additionalProperties: false },
  ausgabe: { type: 'object', required: ['ok', 'art'], properties: { ok: { type: 'boolean' }, art: { type: 'string' }, hinweis: S, report_id: { type: ['integer', 'string', 'null'] },
    stufe: N, stichtag: S, ergebnis: { type: ['object', 'null'], properties: { name: { type: 'string' }, wert: N } }, verfahren: { type: 'array' },
    marktpreisindikation: { type: ['object', 'null'] }, mieten: { type: 'array' }, markt: { type: 'object' }, verlaeufe: { type: 'object' }, auszuege: { type: 'array' },
    quellen: { type: 'array', items: { type: 'string' } }, link: S, profi: { type: 'object' }, so_sagen: S } }
};
const WERKZEUG_LISTE = {
  name: 'marktberichte_liste', stufe: 'lesen', fn: marktberichte_liste, titel: 'Marktberichte des Kontos', ansicht: true, uri: UI_URI,
  beschreibung: 'Listet die gespeicherten Marktberichte dieses Kontos, mit und ohne Objekt (Nummer, Datum, Stufe, Anschrift, Marktwert), ohne Kosten. Ein Klick '
    + 'in der Ansicht öffnet den Bericht im Aufbau des Profi-PDFs (marktbericht_anzeigen). Wann nehmen: bei „welche Marktberichte habe ich?“, „zeig meine '
    + 'Marktpreisindikationen“, wenn der Nutzer einen Bericht ohne Objekt sucht. Wann nicht: um einen neuen Bericht zu rechnen (marktbericht_preis bzw. marktpreis_ohne_objekt).',
  parameter: { type: 'object', properties: { max: { type: 'integer', description: 'höchstens so viele Berichte (Vorgabe 30, höchstens 60)' } }, additionalProperties: false },
  ausgabe: { type: 'object', required: ['ok', 'art'], properties: { ok: { type: 'boolean' }, art: { type: 'string' }, anzahl: N, berichte: { type: 'array' }, so_sagen: S, hinweis: S } }
};
const NL = String.fromCharCode(10);
function listeKontoMd(e) {
  if (!e || e.ok === false) return (e && e.hinweis) || 'Keine Marktberichte.';
  if (!e.anzahl) return 'Noch kein Marktbericht in diesem Konto. Preis und Inhalt nennt marktbericht_preis bzw. marktpreis_ohne_objekt.';
  return '**Marktberichte (' + e.anzahl + ')**' + NL + NL + tab(['Bericht', 'Datum', 'Stufe', 'Anschrift', 'Marktwert', 'Objekt'], e.berichte.map((x) => [x.report_id, datumDe(x.erstellt), x.stufe_name,
    x.adresse || '', x.marktwert != null ? eur(x.marktwert) : '', x.mit_objekt ? 'ja' : 'ohne Objekt'])) + NL + NL + 'Anzeigen mit marktbericht_anzeigen {report_id} (mit Objekt zusätzlich id).';
}

module.exports = { WERKZEUG, WERKZEUG_LISTE, RESSOURCE, UI_URI, uiHtml, listeKontoMd, ansichtDaten, appScore, marktberichte_liste, marktbericht_anzeigen, fuerObjekt, kurz, voll, verfahren, ergebnis, standardBericht, markdown, listeMd, satz, ohneAnbieter, quellen, _setzeLeser, STUFE_NAME };
