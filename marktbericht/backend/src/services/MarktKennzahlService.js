// MarktKennzahlService.js — v5310g1 · Marktkennzahlen je Kreis aus den eigenen Messungen je Abruf (30.11.2026)
//
// Marcel 30.11.2026: „Bei den Quadratmeterpreisen und den ortsüblichen Mieten … bei jedem Kundenabruf dann
// auswerten, was wir dort machen wollten, und in die Datenbank schreiben“.
//
// Quelle sind NUR die Tabellen, die je Kundenabruf ohnehin gefüllt werden (kein Abruf, kein Netz):
//   mb.angebot_miete_messung   (v5090)    Angebotsmiete je m², Median und n je Abruf
//   mb.angebot_kauf_messung    (v5310g1)  Angebotskaufpreis je m², Median und n je Abruf
//   mb.angebot_abschlag_messung (v3021)   Abschlag Angebot gegen amtlichen Kaufpreis
// Dazu für den Faktor Neuvermietung die Vergleichsmiete der Wohnung aus Mietspiegel bzw. DealPilot-Näherung
// (lib/mietanker.js vergleichsmieteWohnung, dieselbe Rechnung wie die App; Dateien und mb.zensus_werte).
//
// Ergebnis: mb.markt_kennzahl_kreis je Kreis (AGS 5-stellig), Objektart und Größenklasse ('alle' + je Klasse).
// Gleiche Abrufe (gleicher Ort, Monat, Klasse, Median, n, Radius) zählen einmal. Fenster: die letzten 12 Monate.
// Belastbar seit v5320g2 ab 30 Angeboten aus 5 verschiedenen Abrufen (Begründung unten), darunter wird der Wert nur geführt.
// NOCH NICHT IN DER RECHNUNG. Wo die Werte einmal wirken (Miete, Wert, Abschlag), entscheidet Marcel.
// Abrufe auf Vorrat gibt es hier ausdrücklich nicht (Marcel 30.11.2026: „nein das lassen wir erstmal“).
import { takt as _taktSperre } from '../lib/taktSperre.js';

/* v5320g2 · BELASTBAR NACH ANGEBOTEN, NICHT NACH ABRUFEN (Marcel 30.11.2026: „zu jedem Abruf gleich mehrere
   Werte, schneller einen Wert bilden“). Jede Messzeile steht für n Angebote (Staging: Miete Median 62, Kauf 46).
   Bis v5310g1 zählte nur die Zahl der Abrufe (20), die Angebote dahinter nicht.
   Überlappung: Abrufe in derselben Gemeinde enthalten großenteils dieselben Angebote. Gemessen 30.11.2026 an
   562 Staging-Berichten (14.578 Paare derselben Gemeinde mit verschiedener Kennzahl): von den Vergleichsobjekten
   sind im Median 22 % gemeinsam, im oberen Viertel 50 % und mehr. Die Liste zeigt nur die 10 neuesten Angebote,
   die Kennzahl darunter überlappt eher noch stärker (gleicher Radius um nahe Punkte).
   Darum OHNE Kennungen entdoppelt: je Gemeinde (AGS), Größenklasse und Quartal bilden alle Abrufe EINEN
   Marktausschnitt. Er zählt mit der GRÖSSTEN Angebotszahl seiner Abrufe (nicht der Summe), sein Wert ist das nach
   Angeboten gewichtete Mittel seiner Abrufe. Über die Ausschnitte des Kreises wird der nach Angeboten gewichtete
   Median gebildet. Eine Entdopplung über Angebotskennungen (auch gehasht) ist NICHT gebaut: lizenzrechtlich offen,
   Marcel entscheidet nach der schriftlichen Bestätigung von GeoMap im Dezember 2026.
   Schwellen: belastbar ab MIN_ANGEBOTE = 30 Angeboten (nach dem Entdoppeln) aus MIN_ABRUFE = 5 verschiedenen
   Abrufen. 30: der Median aus n Angeboten streut relativ um etwa 1,25 × Variationskoeffizient / √n. Bei der in den
   Quartilen gemessenen Streuung von €/m² (etwa 20 bis 30 %) sind das bei 30 Angeboten rund 5 bis 7 %, genau genug
   für eine Kreiskennzahl, die nur Richtung gibt. 5 Abrufe: kein einzelner Abruf (ein Ort, ein Tag, ein Filter)
   trägt den Wert allein. */
export const MIN_ANGEBOTE = 30;
export const MIN_ABRUFE = 5;
export const MIN_N = MIN_ABRUFE;                    /* Altname (Admin, Prüfer): Zahl der verschiedenen Abrufe */
export const FENSTER_MONATE = 12;
export const TAKT_MS = 24 * 3600 * 1000;          /* täglich prüfen, gerechnet wird einmal je Monat */
export const KENNZAHLEN = Object.freeze(['kauf_median_qm', 'miete_median_qm', 'faktor_neuvermietung', 'angebot_abschlag_pct']);
const SEGMENT_ART = { etw: 'wohnung', haus: 'haus', mfh: 'mfh' };

const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
export function quantil(a, p) {
  const b = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!b.length) return null;
  const i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return b[lo] + (b[hi] - b[lo]) * (i - lo);
}
/** Gewichtetes Quantil (Mittelpunkt-Regel, linear interpoliert). Gleiche Gewichte = gewöhnliches Quantil. */
export function gewQuantil(paare, p) {
  const b = paare.filter((x) => Number.isFinite(x.v) && x.w > 0).sort((x, y) => x.v - y.v);
  if (!b.length) return null;
  if (b.length === 1) return b[0].v;
  const W = b.reduce((s, x) => s + x.w, 0);
  let kum = 0;
  const pos = b.map((x) => { const m = (kum + x.w / 2) / W; kum += x.w; return m; });
  /* p liegt auf der Achse der Mittelpunkte: gleiche Gewichte ergeben beim Median das gewöhnliche Mittel der
     beiden mittleren Werte, ungleiche ziehen zum schweren Ausschnitt hin. Außerhalb der Mittelpunkte der Randwert. */
  const t = p;
  if (t <= pos[0]) return b[0].v;
  for (let i = 1; i < b.length; i++) {
    if (t <= pos[i] + 1e-12) { const f = (t - pos[i - 1]) / ((pos[i] - pos[i - 1]) || 1); return b[i - 1].v + f * (b[i].v - b[i - 1].v); }
  }
  return b[b.length - 1].v;
}
const kreisAus = (ags) => { const s = String(ags || '').replace(/\D/g, ''); return s.length >= 5 ? s.slice(0, 5) : null; };
const signatur = (z) => [z.jahr, z.monat, z.ags, z.objektart, z.wfl_klasse, z.bj_klasse, z.median, z.n, z.radius_m, z.gruppe || ''].join('|');
const quartal = (d, z) => {
  if (z && z.jahr && z.monat) return z.jahr + '-Q' + Math.ceil(Number(z.monat) / 3);
  const x = d ? new Date(d) : null;
  return x && Number.isFinite(x.getTime()) ? x.getUTCFullYear() + '-Q' + (Math.floor(x.getUTCMonth() / 3) + 1) : '?';
};

/** Mitte einer Zensus-Klasse („60 - 79 m²“ → 70, „Vor 1919“ → 1910, „2016 und später“ → 2018). */
export function klassenMitte(kl, art) {
  const s = String(kl || '');
  const m = s.match(/(\d{2,4})\D+(\d{2,4})/);
  if (m) return Math.round((Number(m[1]) + Number(m[2])) / 2);
  const e = s.match(/\d{2,4}/);
  if (!e) return null;
  const v = Number(e[0]);
  if (/vor|unter/i.test(s)) return art === 'bj' ? v - 9 : Math.max(25, v - 10);
  if (/später|mehr/i.test(s)) return art === 'bj' ? v + 2 : v + 20;
  return v;
}

/**
 * Reine Rechnung ohne DB (prüfbar): Zeilen → Kennzahlzeilen.
 * miete/kauf: [{ jahr, monat, ags, objektart, wfl_klasse, bj_klasse, median, n, radius_m, gruppe, erfasst_am }]
 * abschlag:   [{ ags, segment, abschlag_pct, angebotsmedian, angebote_n, gemessen_am }]
 * faktoren:   Map signatur(miete-Zeile) → Angebotsmiete / Vergleichsmiete oben (vom Aufrufer gerechnet)
 */
export function berechne({ miete = [], kauf = [], abschlag = [], faktoren = new Map() }, minAngebote = MIN_ANGEBOTE, minAbrufe = MIN_ABRUFE) {
  const gruppen = new Map();
  /* ausschnitt: Gemeinde|Klasse der Zeile|Quartal. gewicht: Angebote hinter der Zeile. */
  const add = (kreis, objektart, klasse, kennzahl, wert, gewicht, sig, datum, ausschnitt, ags) => {
    if (!kreis || !objektart || !Number.isFinite(wert)) return;
    const w = Number(gewicht) > 0 ? Number(gewicht) : 1;
    for (const kl of klasse ? ['alle', klasse] : ['alle']) {
      const k = [kreis, objektart, kl, kennzahl].join('|');
      const g = gruppen.get(k) || { kreis, land: kreis.slice(0, 2), objektart, wfl_klasse: kl, kennzahl, aus: new Map(), sig: new Set(), zeilen: 0, von: null, bis: null };
      g.zeilen++;
      if (!g.sig.has(sig)) {
        g.sig.add(sig);
        const a = g.aus.get(ausschnitt) || { nMax: 0, sw: 0, swv: 0, ags };
        a.nMax = Math.max(a.nMax, w); a.sw += w; a.swv += w * wert;
        g.aus.set(ausschnitt, a);
      }
      const d = datum ? new Date(datum) : null;
      if (d && Number.isFinite(d.getTime())) {
        if (!g.von || d < g.von) g.von = d;
        if (!g.bis || d > g.bis) g.bis = d;
      }
      gruppen.set(k, g);
    }
  };
  const aussch = (z) => [String(z.ags || ''), z.wfl_klasse || '', quartal(z.erfasst_am, z)].join('|');
  for (const z of kauf) add(kreisAus(z.ags), z.objektart, z.wfl_klasse, 'kauf_median_qm', Number(z.median), z.n, signatur(z), z.erfasst_am, aussch(z), z.ags);
  for (const z of miete) {
    add(kreisAus(z.ags), z.objektart, z.wfl_klasse, 'miete_median_qm', Number(z.median), z.n, signatur(z), z.erfasst_am, aussch(z), z.ags);
    const f = faktoren.get(signatur(z));
    if (Number.isFinite(f)) add(kreisAus(z.ags), z.objektart, z.wfl_klasse, 'faktor_neuvermietung', f, z.n, signatur(z), z.erfasst_am, aussch(z), z.ags);
  }
  for (const z of abschlag) {
    const art = SEGMENT_ART[z.segment];
    const sig = [z.ags, z.segment, z.angebotsmedian, z.angebote_n, z.abschlag_pct].join('|');
    add(kreisAus(z.ags), art, null, 'angebot_abschlag_pct', Number(z.abschlag_pct), z.angebote_n, sig, z.gemessen_am,
      [String(z.ags || ''), z.segment, quartal(z.gemessen_am)].join('|'), z.ags);
  }
  const iso = (d) => (d ? d.toISOString().slice(0, 10) : null);
  return [...gruppen.values()].map((g) => {
    const paare = [...g.aus.values()].map((a) => ({ v: a.swv / a.sw, w: a.nMax }));
    const nAngebote = paare.reduce((s, x) => s + x.w, 0);
    const abrufe = g.sig.size;
    return {
      kreis: g.kreis, land: g.land, objektart: g.objektart, wfl_klasse: g.wfl_klasse, kennzahl: g.kennzahl,
      wert: r3(gewQuantil(paare, 0.5)), q25: r3(gewQuantil(paare, 0.25)), q75: r3(gewQuantil(paare, 0.75)),
      n: abrufe, n_zeilen: g.zeilen, n_angebote: Math.round(nAngebote), abrufe,
      gemeinden: new Set([...g.aus.values()].map((a) => a.ags)).size,
      von: iso(g.von), bis: iso(g.bis), belastbar: nAngebote >= minAngebote && abrufe >= minAbrufe,
      methode: (g.kennzahl === 'faktor_neuvermietung'
        ? 'Angebotsmiete durch Vergleichsmiete oben (Mietspiegel bzw. DealPilot-Näherung) je Abruf. '
        : 'Median je Abruf. ')
        + 'Abrufe derselben Gemeinde, Größenklasse und desselben Quartals zählen als ein Ausschnitt mit seiner größten Angebotszahl, '
        + 'über die Ausschnitte der nach Angeboten gewichtete Median der letzten ' + FENSTER_MONATE + ' Monate.',
    };
  }).sort((a, b) => (a.kreis + a.objektart + a.wfl_klasse + a.kennzahl).localeCompare(b.kreis + b.objektart + b.wfl_klasse + b.kennzahl));
}

/** Faktor Neuvermietung je Mietzeile: Angebotsmiete / Vergleichsmiete oben derselben Gemeinde, Klasse und Baujahr. */
async function faktorenFuer(miete) {
  const { vergleichsmieteKontext } = await import('../lib/mietanker_kontext.js');
  const { vergleichsmieteWohnung } = await import('../lib/mietanker.js');
  const f = new Map(), kontexte = new Map();
  for (const z of miete) {
    if (z.objektart !== 'wohnung' && z.objektart !== 'mfh') continue;   /* Häuser: kein Wohnungs-Mietspiegel */
    const ags = String(z.ags || '').replace(/\D/g, '');
    const bj = klassenMitte(z.bj_klasse, 'bj'), wfl = klassenMitte(z.wfl_klasse, 'wfl');
    if (ags.length !== 8 || !(bj > 1000) || !(wfl > 0) || !(Number(z.median) > 0)) continue;
    try {
      const kk = ags + '|' + bj;
      if (!kontexte.has(kk)) kontexte.set(kk, await vergleichsmieteKontext({ ags, build_year: bj }));
      const v = vergleichsmieteWohnung(kontexte.get(kk), wfl);
      const oben = v && Number(v.oben);
      if (oben > 0) f.set(signatur(z), Number(z.median) / oben);
    } catch (e) { /* einzelne Zeile ohne Vergleichsmiete */ }
  }
  return f;
}

/** Ein Lauf: lesen, rechnen, schreiben (Upsert je Kreis/Objektart/Klasse/Kennzahl). */
export async function rechne() {
  const { q } = await import('../lib/db.js');
  const seit = `now() - interval '${FENSTER_MONATE} months'`;
  const lese = (t) => q(`SELECT jahr, monat, ags, objektart, wfl_klasse, bj_klasse, median_eur_qm::float AS median, n, radius_m, gruppe, erfasst_am
                           FROM ${t} WHERE ags IS NOT NULL AND erfasst_am > ${seit}`);
  const miete = await lese('mb.angebot_miete_messung');
  const kauf = await lese('mb.angebot_kauf_messung');
  const abschlag = await q(`SELECT ags, segment, abschlag_pct::float AS abschlag_pct, angebotsmedian_eur_qm::float AS angebotsmedian,
                                   angebote_n, gemessen_am FROM mb.angebot_abschlag_messung WHERE ags IS NOT NULL AND gemessen_am > ${seit}`);
  const faktoren = await faktorenFuer(miete);
  const zeilen = berechne({ miete, kauf, abschlag, faktoren });
  for (const z of zeilen) {
    await q(`INSERT INTO mb.markt_kennzahl_kreis (kreis, land, objektart, wfl_klasse, kennzahl, wert, q25, q75, n, n_zeilen, von, bis, belastbar, methode,
                                                  n_angebote, abrufe, gemeinden, stand)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17, now())
             ON CONFLICT (kreis, objektart, wfl_klasse, kennzahl) DO UPDATE SET land=EXCLUDED.land, wert=EXCLUDED.wert,
               q25=EXCLUDED.q25, q75=EXCLUDED.q75, n=EXCLUDED.n, n_zeilen=EXCLUDED.n_zeilen, von=EXCLUDED.von, bis=EXCLUDED.bis,
               belastbar=EXCLUDED.belastbar, methode=EXCLUDED.methode, n_angebote=EXCLUDED.n_angebote, abrufe=EXCLUDED.abrufe,
               gemeinden=EXCLUDED.gemeinden, stand=now()`,
    [z.kreis, z.land, z.objektart, z.wfl_klasse, z.kennzahl, z.wert, z.q25, z.q75, z.n, z.n_zeilen, z.von, z.bis, z.belastbar, z.methode,
     z.n_angebote, z.abrufe, z.gemeinden]);
  }
  const erg = { zeilen: zeilen.length, belastbar: zeilen.filter((z) => z.belastbar).length,
    kreise: new Set(zeilen.map((z) => z.kreis)).size, gelesen: { miete: miete.length, kauf: kauf.length, abschlag: abschlag.length },
    faktoren: faktoren.size };
  try { await q('INSERT INTO mb.jahreswerte_lauf (art, ok, ergebnis) VALUES ($1,$2,$3)', ['markt_kennzahl', true, JSON.stringify(erg)]); } catch (e) { /* Protokoll egal */ }
  return erg;
}

/** Einmal je Kalendermonat (täglich geprüft). */
async function faellig() {
  const { q } = await import('../lib/db.js');
  const r = await q(`SELECT 1 FROM mb.jahreswerte_lauf WHERE art = 'markt_kennzahl' AND ok
                      AND date_trunc('month', gelaufen_am) = date_trunc('month', now()) LIMIT 1`);
  return !r.length;
}

export function starteMarktKennzahlTakt() {
  if (String(process.env.MARKT_KENNZAHL_TAKT || '1') !== '1') { console.log('[markt-kennzahl] Takt aus (MARKT_KENNZAHL_TAKT=0)'); return; }
  const _dg = _taktSperre('marktkennzahl', async () => {
    if (!(await faellig())) return { uebersprungen: 'diesen Monat schon gerechnet' };
    const e = await rechne();
    console.log('[markt-kennzahl] ' + JSON.stringify(e));
    return e;
  });
  setTimeout(_dg, 25 * 60 * 1000);
  setInterval(_dg, TAKT_MS);
  console.log('[markt-kennzahl] Takt an: täglich prüfen, einmal je Monat rechnen, belastbar ab ' + MIN_ANGEBOTE + ' Angeboten aus ' + MIN_ABRUFE + ' Abrufen');
}

/** Admin-Überblick: je Kreis die Kennzahlen über alle Größen. */
export async function ueberblick() {
  const { q } = await import('../lib/db.js');
  const o = { min_n: MIN_N, min_angebote: MIN_ANGEBOTE, min_abrufe: MIN_ABRUFE, fenster_monate: FENSTER_MONATE, kreise: [] };
  try {
    o.kreise = await q(`SELECT kreis, land, objektart, kennzahl, wert::float AS wert, n, n_zeilen, n_angebote, abrufe, gemeinden, von, bis, belastbar, stand
                          FROM mb.markt_kennzahl_kreis WHERE wfl_klasse = 'alle' ORDER BY kreis, objektart, kennzahl`);
    const l = await q(`SELECT gelaufen_am, ergebnis FROM mb.jahreswerte_lauf WHERE art = 'markt_kennzahl' ORDER BY gelaufen_am DESC LIMIT 1`);
    o.letzter_lauf = l[0] || null;
  } catch (e) { o.fehler = e.message; }
  return o;
}
