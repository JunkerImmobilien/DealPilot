// ReportGenerationService.js — erzeugt den Bericht-Text.
// mode 'stub'  -> deterministisches Markdown-Template aus dem Payload (kein API-Call)
// mode 'openai'-> echter Chat-Completion-Call mit report_prompt.txt als System-Prompt
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cfg, aiEnabled } from '../lib/config.js';
import { httpJson } from '../lib/http.js';
import { AsyncLocalStorage } from 'async_hooks';
/* v3318 · KI-VERBRAUCH AN DAS HAUPT-BACKEND MELDEN. Jeder rawCompletion-Aufruf legt Modell und
   usage in den laufenden Sammler; generate() und generateVerlaufText() geben ihn als ki_posten
   zurueck. Das Haupt-Backend (routes/marktbericht.js) rechnet daraus mit SEINER Preisliste
   (services/kiVerbrauch.js) die Euro, schreibt ki_verbrauch und marktbericht_cost_log.openai_eur.
   Hier steht bewusst KEIN Preis - eine zweite Preisliste liefe auseinander. */
const _kiSammler = new AsyncLocalStorage();
import { textFakten, faktenAnweisung, pruefeUndRepariere, ohneScore } from '../lib/ki_text_pruefung.js';
import { ohneIntern } from '../lib/zwei_verfahren.js';   /* v6120 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SYSTEM_PROMPT = fs.readFileSync(path.join(__dirname, 'report_prompt.txt'), 'utf8');

function fmt(n, suffix = '') {
  if (n == null || isNaN(n)) return 'keine Daten';
  return new Intl.NumberFormat('de-DE').format(n) + suffix;
}

function stubReport(p) {
  const a = p.address || {};
  const v = p.valuation || {};
  const mv = v.market_value || {};
  const y = v.yield || {};
  const sale = p.sale || {};
  const rent = p.rent || {};
  const ds = p.deal_score || {};
  const micro = p.micro || {};
  const macro = p.macro || {};

  return `# Immobilien-Marktbericht

## A) Executive Summary
Objekt in **${a.city || 'unbekannt'}** (${a.postcode || ''}), ${p.ref.property_type || 'Objekt'},
${fmt(p.ref.living_area, ' m²')}. Geschätzter Marktwert: **${fmt(mv.estimated, ' €')}**
(Spanne ${fmt(mv.low, ' €')} – ${fmt(mv.high, ' €')}, Konfidenz ${mv.confidence ?? 'n/a'}).
${mv.confidence_pct != null ? `Aussagekraft der Indikation: **${mv.confidence_label} · ${mv.confidence_pct} %**${mv.input_filled != null ? ` (${mv.input_filled}/${mv.input_total} wertrelevante Objektangaben)` : ''}.${mv.input_missing && mv.input_missing.length ? ` Genauer wird die Bewertung mit: ${mv.input_missing.join(', ')}.` : ''}
` : ''}Deal-Score: **${ds.score ?? 'n/a'}/100 (${ds.rating || 'n/a'})**.

## B) Standortübersicht
Adresse: ${a.formatted || p.ref.address || 'n/a'}. Koordinaten: ${p.ref.lat?.toFixed?.(5)}, ${p.ref.lon?.toFixed?.(5)}.

## C) Makrolage
Makro-Score: ${macro.score != null ? '**' + macro.score + '/100**' : 'kein Wert (keine Kennzahl gemessen)'}.
${macro.note || ''}
${((p.makro_kennzahlen && p.makro_kennzahlen.werte) || []).map((w) => '- ' + w.label + ' (Ebene Kreis' + (w.von_jahr ? ', ' + w.von_jahr + '-' + w.jahr : (w.jahr ? ', Stand ' + w.jahr : '')) + '): '
  + (w.vorzeichen && w.wert > 0 ? '+' : '') + Number(w.wert).toFixed(w.nachkomma).replace('.', ',') + ' ' + w.einheit).join('\n')}

## D) Mikrolage
Mikro-Score: ${micro.score != null ? '**' + micro.score + '/100**' : 'kein Wert (keine Infrastrukturdaten abrufbar)'}${micro.poi_gesamt != null ? ' (' + micro.poi_gesamt + ' Orte im Umkreis erfasst)' : ''}.
${micro.categories ? Object.entries(micro.categories).map(([k, c]) =>
  `- ${k}: nächste ${c.nearest_m != null ? c.nearest_m + ' m' : 'keine'} (${c.count} im Umkreis)`).join('\n') : ''}
${p.assessment ? `
## D2) Lage- und Potenzialbewertung
${[
  ['Mikrolage', p.assessment.mikrolage],
  ['Makrolage', p.assessment.makrolage],
  ['Bevölkerungsentwicklung', p.assessment.bevoelkerung],
  ['Nachfrage', p.assessment.nachfrage],
  ['Entwicklungsmöglichkeiten', p.assessment.entwicklung],
  ['Wertsteigerungspotenzial', p.assessment.wertsteigerung],
  ['Mietausfallrisiko', p.assessment.mietausfallrisiko],
].filter(([, v]) => v != null && v !== '').map(([k, v]) => `- **${k}:** ${v}`).join('\n')}
${p.assessment.marktmiete_eur_qm != null ? `\nEingeschätzte Marktmiete: **${p.assessment.marktmiete_eur_qm} €/m²**` : ''}${p.assessment.marktfaktor != null ? `, Marktfaktor: **${p.assessment.marktfaktor}**` : ''}
` : ''}
${p.marktkontext ? `
## D3) Marktkontext (Angebotsdaten, 12 Monate, Radius ${p.marktkontext.radiusKm} km)
${p.marktkontext.segment === 'gewerbe' ? [
  `Segment: **Gewerbe / ${p.marktkontext.klasse}**`,
  p.marktkontext.kauf ? `- Kauf eigene Klasse: **${fmt(p.marktkontext.kauf.klasse_median_sqm, ' €/m²')}** (n=${p.marktkontext.kauf.klasse_n ?? 0}), gesamter Gewerbemarkt: ${fmt(p.marktkontext.kauf.markt_median_sqm, ' €/m²')} (n=${p.marktkontext.kauf.markt_n ?? 0})${p.marktkontext.kauf.abstand_pct != null ? ` — Abstand ${p.marktkontext.kauf.abstand_pct.toFixed(1)} %` : ''}` : null,
  p.marktkontext.miete ? `- Miete eigene Klasse: **${fmt(p.marktkontext.miete.klasse_median_sqm, ' €/m²')}** (n=${p.marktkontext.miete.klasse_n ?? 0}), gesamter Gewerbemarkt: ${fmt(p.marktkontext.miete.markt_median_sqm, ' €/m²')} (n=${p.marktkontext.miete.markt_n ?? 0})` : null,
  p.marktkontext.rendite ? `- Angebotsrendite im Segment: **${p.marktkontext.rendite.median_pct} %** (Q25 ${p.marktkontext.rendite.q25_pct} / Q75 ${p.marktkontext.rendite.q75_pct}, n=${p.marktkontext.rendite.n})` : null,
].filter(Boolean).join('\n') : [
  p.marktkontext.basis_median_sqm != null ? `Vergleichsbasis Kaufpreisniveau (Kauf-Angebotspreise je m² Wohnfläche, keine Miete): ${fmt(p.marktkontext.basis_median_sqm, ' €/m²')} (n=${p.marktkontext.basis_n})` : null,
  p.marktkontext.vermietung ? `- **Kaufpreisniveau vermietet gegen frei (Kauf-Angebotspreise je m², keine Miete):** vermietete Wohnungen ${fmt(p.marktkontext.vermietung.vermietet_median_sqm, ' €/m²')} (n=${p.marktkontext.vermietung.vermietet_n}), frei ${fmt(p.marktkontext.vermietung.frei_median_sqm, ' €/m²')} (n=${p.marktkontext.vermietung.frei_n}) — Unterschied **${p.marktkontext.vermietung.abschlag_pct.toFixed(1)} %**. Für einen Kapitalanleger ist die vermietete Gruppe die passende Vergleichsbasis.` : null,
  p.marktkontext.energie ? `- **Kaufpreisniveau nach Energieklassen am Ort (Kauf-Angebotspreise je m²):** A–C ${fmt(p.marktkontext.energie.gut_median_sqm, ' €/m²')} (n=${p.marktkontext.energie.gut_n})${p.marktkontext.energie.mittel_median_sqm != null ? `, D–E ${fmt(p.marktkontext.energie.mittel_median_sqm, ' €/m²')} (n=${p.marktkontext.energie.mittel_n})` : ''}, F–H ${fmt(p.marktkontext.energie.schlecht_median_sqm, ' €/m²')} (n=${p.marktkontext.energie.schlecht_n}) — Spreizung **${p.marktkontext.energie.spreizung_pct.toFixed(1)} %**. Das ist der lokal gemessene Abschlag für einen schlechten Energieausweis, nicht ein Studienwert.` : null,
  p.marktkontext.rendite ? `- **Angebotsrendite am Ort:** Median **${p.marktkontext.rendite.median_pct} %** (Q25 ${p.marktkontext.rendite.q25_pct} / Q75 ${p.marktkontext.rendite.q75_pct}, n=${p.marktkontext.rendite.n}). Vergleiche die Bruttorendite des Objekts damit.` : null,
  p.marktkontext.erbbau_markt ? `- **Erbbaurecht am Markt:** ${fmt(p.marktkontext.erbbau_markt.median_sqm, ' €/m²')} (n=${p.marktkontext.erbbau_markt.n}, Anteil ${p.marktkontext.erbbau_markt.anteil_pct.toFixed(1)} % der Angebote), Abstand zur Basis **${p.marktkontext.erbbau_markt.abstand_pct.toFixed(1)} %**. ACHTUNG: Volltextsuche, kein Filter — ein Angebot mit „kein Erbbaurecht" wird mitgezählt. Signal, kein Beleg.` : null,
].filter(Boolean).join('\n')}
` : ''}${p.erbbaurecht && p.erbbaurecht.ok && p.erbbaurecht.vorlaeufig ? `
## D4) Erbbaurecht, vorläufig ohne Bodenwert
Das Objekt steht auf einem Erbbaurechtsgrundstück. Erbbauzins und Restlaufzeit sind nicht bekannt.
- Wert des fiktiven Volleigentums (${p.erbbaurecht.basis || 'Marktpreisindikation'}): ${fmt(p.erbbaurecht.volleigentum_eur, ' €')}
- Bodenwert (gehört dem Erbbaurechtsgeber, nicht enthalten): ${fmt(p.erbbaurecht.teile.bodenwert, ' €')}
- **Vorläufiger Wert des Erbbaurechts ohne Bodenwertanteil: ${fmt(p.erbbaurecht.erbbaurechtswert, ' €')}**
${(p.erbbaurecht.hinweise || []).map((h) => `- ${h}`).join('\n')}
SCHREIBE im Text genau diesen Sinn: Grundstück im Erbbaurecht, Bodenwert nicht enthalten, mit Erbbauzins und Restlaufzeit genauer bestimmbar.
` : ''}${p.erbbaurecht && p.erbbaurecht.ok && !p.erbbaurecht.vorlaeufig ? `
## D4) Erbbaurecht (§ 50 ImmoWertV)
Das Objekt steht auf einem Erbbaurechtsgrundstück. Der Marktwert oben ist ein
**Volleigentumswert** — kein Bewertungspartner nimmt den Parameter entgegen.
- Bodenwert (gehört dem Erbbaurechtsgeber): ${fmt(p.erbbaurecht.teile.bodenwert, ' €')}
- ${p.erbbaurecht.teile.zinsvorteil >= 0 ? 'Vorteil' : 'Nachteil'} aus dem Vertragszins: ${fmt(Math.abs(p.erbbaurecht.teile.zinsvorteil), ' €')} (angemessen ${p.erbbaurecht.annahmen.zinssatzAngemessen != null ? p.erbbaurecht.annahmen.zinssatzAngemessen + ' %' : 'nicht nötig, Vertrag marktgerecht angenommen'}${p.erbbaurecht.annahmen.zinsQuelle ? (p.erbbaurecht.annahmen.zinsQuelle === 'eigene Angabe' ? ', eigene Angabe' : `, örtlich erhoben: ${p.erbbaurecht.annahmen.zinsQuelle}`) : ''})
- Nicht entschädigter Gebäudeanteil bei Zeitablauf: ${fmt(p.erbbaurecht.teile.heimfallabschlag, ' €')}
- **Erbbaurechtswert: ${fmt(p.erbbaurecht.erbbaurechtswert, ' €')} — Abschlag ${fmt(p.erbbaurecht.abschlag, ' €')} · ${p.erbbaurecht.abschlagPct.toFixed(1)} %**
${p.erbbaurecht.markt ? `Am Markt beobachtet bei ${p.erbbaurecht.markt.text}: ${p.erbbaurecht.markt.von}–${p.erbbaurecht.markt.bis} % — die Rechnung liegt ${p.erbbaurecht.markt.imRahmen ? 'darin' : 'daneben'}.` : ''}
${(p.erbbaurecht.hinweise || []).map((h) => `- ${h}`).join('\n')}
` : ''}
## E) Kaufpreisanalyse
Vergleichs-Kaufpreis Median: **${fmt(sale.median_per_sqm, ' €/m²')}**
(Q25 ${fmt(sale.q25_per_sqm)} / Q75 ${fmt(sale.q75_per_sqm)} €/m²).
Stichprobe: ${sale.sample_size ?? 0} Objekte, Radius ${sale.used_radius_m ?? '?'} m,
${sale.outliers_removed ?? 0} Ausreißer entfernt. Konfidenz: ${sale.confidence ?? 'n/a'}.
Objekt-Kaufpreis/m²: ${fmt(v.inputs?.price_per_sqm, ' €/m²')}.

## F) Mietanalyse
Vergleichsmiete Median: **${fmt(rent.median_per_sqm, ' €/m²')}**
(Q25 ${fmt(rent.q25_per_sqm)} / Q75 ${fmt(rent.q75_per_sqm)} €/m²).
Stichprobe: ${rent.sample_size ?? 0} Objekte. Konfidenz: ${rent.confidence ?? 'n/a'}.

## G) Mietentwicklung
${p.rent_trend_pct != null ? `Indikative Mietentwicklung: ${p.rent_trend_pct} %/Jahr.` :
  'Keine Zeitreihe verfügbar – Mietindex-Quelle (z. B. Mietspiegel oder Angebotsdaten) erforderlich.'}

## H) Kaufpreisentwicklung
${p.price_trend_pct != null ? `Indikative Kaufpreisentwicklung: ${p.price_trend_pct} %/Jahr.` :
  'Keine Zeitreihe verfügbar – Preisindex-Quelle erforderlich.'}

## I) Bodenrichtwertanalyse
${p.land_value && p.land_value.available
  ? (p.land_value.source === 'dealpilot-eingabe'
      ? `Bodenrichtwert (Angabe aus DealPilot): **${fmt(p.land_value.value_sqm, ' €/m²')}**. `
        + `Für diesen Standort liegt aktuell kein automatischer Amtsabruf vor; der Wert stammt aus der manuellen Eingabe. `
      : `Amtlicher Bodenrichtwert (${p.land_value.source}): **${fmt(p.land_value.value_sqm, ' €/m²')}**`
        + `${p.land_value.stichtag ? ` (Stichtag ${p.land_value.stichtag}${p.land_value.stichtag_veraltet ? ' – älter als ein Jahr, ein neuerer Bodenrichtwert kann vorliegen' : ''})` : ''}`
        + `${p.land_value.nutzung ? `, Nutzung: ${p.land_value.nutzung}` : ''}`
        + `${p.land_value.zone ? `, Zone ${p.land_value.zone}` : ''}.`
        + ` Quelle: Gutachterausschüsse${p.land_value.license ? ', ' + p.land_value.license : ''}. `)
    + `Der Bodenrichtwert bezieht sich auf unbebaute Grundstücke und ist kein Verkehrswert.`
  : `Kein Bodenrichtwert verfügbar${p.land_value && p.land_value.reason === 'zone_passt_nicht' ? ' (' + String(p.land_value.note || '').replace(/\.\s*$/, '') + ')' : p.land_value && p.land_value.dienst_ausfall ? ' (' + String(p.land_value.note || 'der Bodenrichtwert-Dienst des Landes ist derzeit nicht erreichbar').replace(/\.\s*$/, '') + ')' : p.land_value && p.land_value.claimed_land ? ' (Land ' + p.land_value.claimed_land + ' noch nicht automatisch angebunden – manuelle Eingabe möglich)' : p.land_value && p.land_value.reason === 'land_nicht_unterstuetzt' ? ' (Bundesland noch nicht angebunden – manuelle Eingabe möglich)' : ''}.`}


## J) Vergleichsobjekte
${(sale.comparables || []).slice(0, 8).map((c) =>
  `- ${c.living_area} m², Bj. ${c.build_year}, ${c.condition}: ${fmt(c.price, ' €')} (${fmt(c.price_per_sqm, ' €/m²')}), ${c.distance_m} m`).join('\n') || 'Keine Vergleichsobjekte gefunden.'}

## K) Marktpreisindikation (aus Angebotspreisen, kein Verkehrswert)
Geschätzte Marktpreisindikation: **${fmt(mv.estimated, ' €')}** (Spanne ${fmt(mv.low)} – ${fmt(mv.high)} €).
Basis: Median ${fmt(mv.basis_median_sqm, ' €/m²')} × Fläche × Faktoren
(${v.factors ? Object.entries(v.factors).map(([k, val]) => `${k}=${val}`).join(', ') : 'n/a'}).
${mv.discount_to_market_pct != null ? `Abweichung Kaufpreis ggü. der Marktpreisindikation (Durchschnitt der Gegend, kein Verkehrswert): ${mv.discount_to_market_pct} % ${mv.discount_to_market_pct > 0 ? '(unter dem Durchschnitt der Gegend)' : '(über dem Durchschnitt der Gegend)'}.` : ''}

## L) Renditeanalyse
Jahresnettokaltmiete: ${fmt(y.annual_net_rent, ' €')}.
Bruttomietrendite: **${y.gross_yield_pct ?? 'n/a'} %**. Kaufpreisfaktor: ${y.rent_multiplier ?? 'n/a'}.

## M) Chancen und Risiken
- Chance: ${mv.discount_to_market_pct > 0 ? 'Kaufpreis unter dem Durchschnitt der Gegend.' : 'Lagequalität laut Mikro-Score.'}
- Risiko: ${sale.confidence != null && sale.confidence < 0.5 ? 'Geringe Datenkonfidenz – Werte mit Vorsicht.' : 'Marktzins-/Mietausfallrisiko allgemein.'}

## N) Prognose 3–5 Jahre
Ohne angebundene Zeitreihen (Destatis/Mietspiegel/Preisindex) nur qualitativ:
abhängig von Makrolage-Score (${macro.score ?? 'n/a'}) und Mikrolage (${micro.score ?? 'n/a'}).

## O) Fazit und Empfehlung
Deal-Score **${ds.score ?? 'n/a'}/100 (${ds.rating || 'n/a'})**.
Empfehlung: ${ds.score >= 60 ? '**Kaufen / näher prüfen**' : ds.score >= 45 ? '**Beobachten**' : '**Eher meiden**'}.
_Hinweis: Stub-Modus (kein KI-Text). Für narrativen Bericht REPORT_AI_MODE=openai setzen._
`;
}

export const ReportGenerationService = {
  async generate(payload, opts = {}) {
    if (aiEnabled()) {
      const _posten = [];
      try {
        const r = await _kiSammler.run(_posten, () => callOpenAI(payload, opts));
        return { mode: 'openai', report_md: r.text, ki_text_pruefung: r.ki_text_pruefung, ki_posten: _posten };
      } catch (e) {
        // Fallback auf Stub bei API-Fehler, Bericht crasht nicht
        return { mode: 'stub_fallback', report_md: stubReport(payload),
                 error: `OpenAI-Fehler: ${e.message}`, ki_posten: _posten };   /* v3318: bezahlt ist bezahlt */
      }
    }
    return { mode: 'stub', report_md: stubReport(payload) };
  },
};

// V-PERF: Bericht in MEHREREN KURZEN Calls PARALLEL erzeugen (nicht 1 langer Call).
// 3 gleichmaessig balancierte Kapitelgruppen (5/5/6) -> 1 Anfrage weniger als zuvor (war 4),
// weiterhin parallel -> Wall-Clock = langsamste Gruppe. Reihenfolge A..P bleibt fix.
const CHAPTER_GROUPS = [
  { id: 'g1', titel: 'Zusammenfassung & Empfehlung', kapitel: ['A) Zusammenfassung & Empfehlung'] },
  { id: 'g2', titel: 'Objekt, Lage & Markt', kapitel: ['B) Objekt, Lage & Markt'] },
  { id: 'g3', titel: 'Bewertung, Rendite & Ausblick', kapitel: ['C) Bewertung, Rendite & Ausblick'] },
  /* v2196 · N62.14 · Marcel 13.10.2026: „die Marktberichte bewerten und die
     Entwicklung beschreiben und die Ableitung sowie Prognose." Ein eigenes
     Kapitel mit drei Teilen; die Prognose-Zahlen rechnet der Code (kapitelD),
     das Modell schreibt sie nur aus. */
  { id: 'g4', titel: 'Entwicklung, Ableitung & Prognose', kapitel: ['D) Entwicklung, Ableitung & Prognose'] },
];

/* v2196 · Fakten fuer Kapitel D - fertig gerechnet, damit das Modell keine
   Zahl erfindet. Die Prognose ist eine MODELLFORTSCHREIBUNG des gemessenen
   Preistrends (Zinseszins ueber 3 und 5 Jahre), kein Gutachten und keine
   Vorhersage; ohne Trend gibt es keine Prognosezahl. */
export function kapitelD(p) {
  p = p || {};
  const mv = (p.valuation && p.valuation.market_value) || {};
  const est = Number(mv.estimated);
  const pt = p.price_trend_pct != null ? Number(p.price_trend_pct) : null;
  const rt = p.rent_trend_pct != null ? Number(p.rent_trend_pct) : null;
  const bt = p.bevoelkerung_trend_pct != null ? Number(p.bevoelkerung_trend_pct) : null;
  const r0 = (x) => Math.round(x / 1000) * 1000;
  const prog = (Number.isFinite(est) && est > 0 && Number.isFinite(pt))
    ? { j3: r0(est * Math.pow(1 + pt / 100, 3)), j5: r0(est * Math.pow(1 + pt / 100, 5)), trend_pct: pt, basis: est }
    : null;
  const cc = p.cross_check || {};
  const ew = cc.ertragswert && cc.ertragswert.available ? cc.ertragswert : null;
  const sw = cc.sachwert && cc.sachwert.available ? cc.sachwert : null;
  return {
    entwicklung: { preis_trend_pct_jahr: pt, miete_trend_pct_jahr: rt, bevoelkerung_trend_pct: bt,
                   berichte_im_verlauf: Array.isArray(p.market_history) ? p.market_history.length : null },
    ableitung: { marktwert: Number.isFinite(est) ? est : null, spanne: [mv.low ?? null, mv.high ?? null],
                 median_qm: mv.basis_median_sqm ?? null, abweichung_kaufpreis_pct: mv.discount_to_market_pct ?? null,
                 /* v2670: das Feld heisst value_eur - mit .wert kam null an, und der Text schrieb
                    „Ertragswert in dieser Berichtsstufe nicht enthalten" (Bericht 330). */
                 ertragswert: ew ? (ew.value_eur ?? ew.wert ?? ew.ertragswert_eur ?? null) : null, liegenschaftszins_pct: ew ? ew.liegenschaftszins_pct ?? null : null,
                 sachwert: sw ? (sw.value_eur ?? sw.wert ?? sw.sachwert_eur ?? null) : null },
    prognose: prog,
  };
}

/* v960-chapterguard
 * ────────────────────────────────────────────────────────────────────────────
 * Die Kapitelgrenze stand bisher NUR im Prompt ("ERZEUGE JETZT AUSSCHLIESSLICH
 * DIESE KAPITEL ... Keine weiteren Kapitel"). Geprueft hat sie niemand.
 * Im Prod-Bericht vom 17.7. hatten sich zwei von drei Gruppen nicht daran
 * gehalten und je den GANZEN Bericht geschrieben:
 *     g1 -> A B C ·  g2 -> B ·  g3 -> A B C
 * merged = A B C B A B C  -> der Mandant bekommt den Bericht dreifach
 * verschraenkt, mit sich widersprechenden Aussagen ("niedrige Aussagekraft"
 * auf Seite 6, "umfassend und zuverlaessig" auf Seite 7).
 *
 * Ein Prompt ist eine Bitte, keine Zusicherung. Was zaehlt, entscheidet der Code.
 *
 * Konservativ: findet der Filter das erwartete Kapitel nicht, bleibt die
 * Antwort unveraendert. Der Filter kann Doppelungen entfernen — nie ein
 * Kapitel verlieren.
 */
function keepOnlyChapters(md, kapitel) {
  const want = new Set(
    (kapitel || [])
      .map((k) => (String(k).match(/^\s*([A-Z])\)/) || [])[1])
      .filter(Boolean),
  );
  if (!want.size) return md;

  const HD = /^\s{0,3}#{1,6}\s*([A-Z])\)/;
  const lines = String(md).split(/\r?\n/);
  const out = [];
  let keep = false, sawWanted = false;

  for (const ln of lines) {
    const m = ln.match(HD);
    if (m) keep = want.has(m[1]);
    if (keep) { out.push(ln); if (m) sawWanted = true; }
  }

  if (!sawWanted) return md; // Modell hat das Kapitel nicht als Ueberschrift gesetzt -> nichts anfassen
  return out.join('\n').trim();
}

async function callOpenAI(payload, opts = {}) {
  const onStep = (typeof opts.onStep === 'function') ? opts.onStep : () => {};
  /* v5320e3 · Das Feld der App heisst „Balkon / Terrasse (m²)", im Bericht kam es als balcony_area an, und die KI
     schrieb bei Habighorst 17 aus 40 m² Terrasse einen „Balkon" (H2, 30.11.2026). Neutral benannt. */
  /* v6120 · das nicht ausgewiesene dritte Verfahren (cross_check.intern_verfahren) geht nicht in den Prompt */
  const userJson = ('STRUKTURIERTE DATEN (JSON):\n\n' + JSON.stringify(payload, ohneIntern, 2))
    .replace(/"balcony_area":/g, '"balkon_oder_terrasse_qm":');
  console.log(`[openai] split-call model=${cfg.ai.model} groups=${CHAPTER_GROUPS.length}`);
  onStep(`report: ${CHAPTER_GROUPS.length} Kapitelgruppen werden parallel geschrieben…`);
  const tStart = Date.now();
  /* v2670 · Pruefzahlen einmal je Bericht: jedes Verhaeltnis in beiden Richtungen, jede Zaehlung. */
  const _F = textFakten(payload);
  const _pruefAnw = faktenAnweisung(_F);
  const _pruefProt = [];

  /* ═══ v1329 · Prompt-Caching: ein kurzer Versatz statt Gleichstart ═══
     Der grosse, GEMEINSAME Teil (userJson) steht schon vorn und der
     variable Kapitelauftrag hinten - das ist die Bedingung fuers
     Caching, und sie war erfuellt. Was fehlte: alle drei Gruppen
     starteten im selben Augenblick und sahen deshalb ALLE einen kalten
     Cache. Drei volle Eingaben statt einer vollen und zwei zu 10 Prozent.

     Ein Versatz von anderthalb Sekunden reicht: der Cache-Eintrag
     entsteht beim Verarbeiten des Prompts, nicht erst bei der Antwort.
     Bei einem Bericht, der 40 Sekunden laeuft, ist das nicht spuerbar.

     ZU MESSEN BLEIBT, wie viel davon wirklich ankommt - OpenAI nennt
     cached_tokens in der usage. Wer das prueft, sieht es dort, nicht an
     der Rechnung. */
  const VERSATZ_MS = Number(process.env.REPORT_CACHE_VERSATZ_MS || 1500);
  const settled = await Promise.allSettled(CHAPTER_GROUPS.map(async (g, gi) => {
    if (gi > 0 && VERSATZ_MS > 0) await new Promise((res) => setTimeout(res, VERSATZ_MS));
    const headings = g.kapitel.map((k) => '# ' + k).join('\n');
    // Der Zusammenfassungs-Gruppe (Kapitel A) gezielt die Aussagekraft/Konfidenz mitgeben,
    // damit der Bericht damit eroeffnet und fehlende Angaben als Empfehlung nennt.
    let extra = '';
    if (g.id === 'g1') {
      const mvc = (payload.valuation && payload.valuation.market_value) || {};
      const ns = (payload.sale && payload.sale.sample_size) || null;
      extra = `\n\nWICHTIG fuer "A) Executive Summary": Beginne mit einem Satz zur AUSSAGEKRAFT der `
        + `Marktpreisindikation (Konfidenz ${mvc.confidence_pct ?? '?'} % – ${mvc.confidence_label ?? 'n/a'}`
        + `${ns ? ', gestuetzt auf ' + ns + ' Vergleichsangebote' : ''}`
        + `${mvc.input_filled != null ? ' und ' + mvc.input_filled + '/' + mvc.input_total + ' wertrelevante Objektangaben' : ''}). `
        + ((mvc.input_missing && mvc.input_missing.length)
          ? `Schliesse die Zusammenfassung mit einer kurzen Empfehlung: Folgende Angaben wuerden die Bewertung weiter praezisieren: ${mvc.input_missing.join(', ')}.`
          : `Alle wertrelevanten Objektangaben liegen vor – betone die hohe Belastbarkeit der Indikation.`);
    }
    /* ═══ v1323b · Der Marktkontext muss BENANNT werden ══════════════════
       Der ganze Payload geht ohnehin als JSON an das Modell — `marktkontext`
       und `erbbaurecht` sind also da. Nur: ein Feld im JSON ist noch keine
       Anweisung. Gemessen am Bericht vom 12.09.2026 — die Zahlen standen
       drin und kamen im Text nicht vor.

       Die Gruppen g2 (Objekt, Lage & Markt) und g3 (Bewertung, Rendite &
       Ausblick) sind die Orte, an denen sie hingehören: g2 ordnet den Ort
       ein, g3 die Zahlen. */
    if ((g.id === 'g2' || g.id === 'g3') && payload.marktkontext) {
      const mk = payload.marktkontext;
      const teile = [];
      if (mk.segment === 'gewerbe') {
        if (mk.kauf && mk.kauf.klasse_median_sqm != null) {
          teile.push(`Kaufpreisniveau der eigenen Gewerbeklasse (${mk.klasse}): ${fmt(mk.kauf.klasse_median_sqm, ' EUR/m2')} bei ${mk.kauf.klasse_n} Angeboten`
            + (mk.kauf.markt_median_sqm != null ? `, gesamter Gewerbemarkt ${fmt(mk.kauf.markt_median_sqm, ' EUR/m2')}` : ''));
        }
        if (mk.miete && mk.miete.klasse_median_sqm != null) {
          teile.push(`Mietniveau der eigenen Klasse: ${fmt(mk.miete.klasse_median_sqm, ' EUR/m2')} bei ${mk.miete.klasse_n} Angeboten`);
        }
      } else {
        if (mk.vermietung) {
          /* v5950 · KAUF-Angebotspreise je m2, keine Miete (Bericht 90: das Modell schrieb daraus „Mietniveau“) */
          teile.push(`Kaufpreisniveau (Kauf-Angebotspreise je m2 Wohnflaeche, KEINE Miete): vermietete Wohnungen ${fmt(mk.vermietung.vermietet_median_sqm, ' EUR/m2')} (${mk.vermietung.vermietet_n} Kaufangebote), freie ${fmt(mk.vermietung.frei_median_sqm, ' EUR/m2')} (${mk.vermietung.frei_n}) — Unterschied ${mk.vermietung.abschlag_pct.toFixed(1)} %`);
        }
        if (mk.energie) {
          teile.push(`Kaufpreisniveau nach Energieklassen (Kauf-Angebotspreise, keine Miete): A-C ${fmt(mk.energie.gut_median_sqm, ' EUR/m2')} gegen F-H ${fmt(mk.energie.schlecht_median_sqm, ' EUR/m2')} — Spreizung ${mk.energie.spreizung_pct.toFixed(1)} % (oertlich GEMESSEN, kein Studienwert)`);
        }
      }
      if (mk.rendite) {
        teile.push(`Angebotsrendite am Ort: Median ${mk.rendite.median_pct} % (Q25 ${mk.rendite.q25_pct}, Q75 ${mk.rendite.q75_pct}, ${mk.rendite.n} Angebote)`);
      }
      if (teile.length) {
        /* v1323c: Die erste Fassung sagte "nenne mindestens einen dieser
           Werte" - und das Modell tat es mal, mal nicht. Zwei Laeufe an
           derselben Adresse: einmal mit Marktkontext-Satz, einmal ohne.
           Die Erbbau-Anweisung daneben sagt "DAS MUSS IM TEXT VORKOMMEN"
           und wurde in jedem Lauf befolgt. Also dieselbe Tonlage. */
        extra += '\n\nPFLICHT - MARKTKONTEXT: Das JSON-Feld "marktkontext" enthaelt Aggregate '
          + `ECHTER Angebote im Umkreis von ${mk.radiusKm} km ueber 12 Monate, keine Schaetzung und keine `
          + `Selbsteinschaetzung des Investors. Konkret: ${teile.join('; ')}. `
          + `DU MUSST MINDESTENS EINEN DIESER WERTE MIT SEINER STICHPROBENGROESSE IM TEXT NENNEN `
          + `und das Objekt dagegen einordnen. Schreibe die Zahl aus, etwa "2.750 Euro je `
          + `Quadratmeter bei 135 Angeboten". `
          + `Erfinde keine Zahl dazu.`;
      }
    }
    /* ══ v2384 · FESTE AUSSAGEN, FERTIG FORMULIERT ═════════════════════════
       Gemessen an den Pruefberichten 221/222 (19.10.2026):
         - discount_to_market_pct = -76,8 wurde zu „Kaufpreis deutlich UNTERHALB
           der Spanne, Abschlag 77 %" - der Kaufpreis lag 77 % DARUEBER. Das
           Vorzeichen eines Abschlags ist fuer ein Modell keine Richtung.
         - „Median 1.971 €/m²" - die Zahl steht nirgends im JSON (richtig: 1.570).
         - In Stufe 1/2 hiess es „keine belastbaren Angaben zu Ertrag/Sachwert/
           Liegenschaftszins" - die Verfahren gehoeren nur nicht zum Umfang.
       Deshalb bekommt jede Gruppe die Richtung als WORT, den Median als fertige
       Zahl und den Umfang als Satz. */
    {
      const _mv = (payload.valuation && payload.valuation.market_value) || {};
      const _kp = Number(payload.ref && payload.ref.purchase_price);
      const _est = Number(_mv.estimated);
      const _fest = [];
      if (_kp > 0 && _est > 0) {
        const _abw = Math.round((_kp / _est - 1) * 1000) / 10;
        _fest.push('Der Kaufpreis (' + fmt(_kp, ' €') + ') liegt '
          + (Math.abs(_abw) < 0.5 ? 'auf Höhe der' : (Math.abs(_abw).toLocaleString('de-DE') + ' % '
            + (_abw > 0 ? 'ÜBER der' : 'UNTER der')))
          + ' Marktpreisindikation (' + fmt(_est, ' €') + ')'
          + (_mv.low != null && _mv.high != null
            ? (_kp > _mv.high ? ' und damit OBERHALB ihrer Spanne' : (_kp < _mv.low ? ' und damit UNTERHALB ihrer Spanne' : ' und damit innerhalb ihrer Spanne'))
            : '') + '. Wenn du die Abweichung nennst, dann genau mit dieser Richtung; das Feld discount_to_market_pct ist ein Vorzeichen, keine Richtung.');
      }
      if (_mv.basis_median_sqm != null) {
        _fest.push('Der Median der Vergleichsangebote beträgt ' + fmt(_mv.basis_median_sqm, ' €/m²')
          + ((payload.sale && payload.sale.sample_size) ? ' bei ' + payload.sale.sample_size + ' Angeboten' : '')
          + '. Wenn du einen Median nennst, dann diesen.');
      }
      if (payload.cross_check && payload.cross_check.nicht_im_umfang) {
        _fest.push(g.id !== 'g1'
          ? 'Ertragswert, Sachwert, Bodenwert und Liegenschaftszinssatz gehören nicht zu dieser Berichtsstufe (Stufe 3) und '
            + 'werden in diesem Kapitel NICHT erwähnt — auch nicht als fehlend.'
          : 'Ertragswert, Sachwert, Bodenwert und Liegenschaftszinssatz sind in dieser Berichtsstufe '
          + 'NICHT ENTHALTEN (sie gehören zur Wertermittlung, Stufe 3). Schreibe dazu ausschließlich '
          + '„in dieser Berichtsstufe nicht enthalten (Stufe 3)" — NIE „liegen nicht vor", „wurden nicht '
          + 'ermittelt" oder „keine belastbaren Angaben".');
      }
      /* v2600 · Mietanker (E1), Modellpruefung des Zinses und Mietabweichung/Leerstand als boG (E2/E3)
         als fertige Saetze - der Text nennt sie, ohne eine Zahl zu erfinden. */
      if (payload.cross_check && !payload.cross_check.nicht_im_umfang) wertermittlungFakten(payload.cross_check).forEach((x) => _fest.push(x));
      if (_fest.length) extra += '\n\nFESTE AUSSAGEN (verbindlich, Zahlen und Richtung exakt so): ' + _fest.join(' ');
      extra += _pruefAnw;
    }
    if (g.id === 'g4') {
      const D = kapitelD(payload);
      extra += '\n\nKAPITEL D - DREI TEILE, JE EIN ABSATZ, IN DIESER REIHENFOLGE. Nutze NUR diese fertig '
        + 'gerechneten Werte (null = liegt nicht vor, dann sag das in einem Halbsatz und erfinde nichts): '
        + JSON.stringify(D) + '. '
        + '(1) ENTWICKLUNG: Preis- und Mietentwicklung je Jahr und Bevoelkerungstrend mit den Zahlen; '
        + 'gibt es mehrere Berichte im Verlauf, sag es. '
        + '(2) ABLEITUNG: wie der Marktwert zustande kommt - Vergleichsmedian je m2 mal Flaeche mal '
        + 'Faktoren, die Spanne, der Abstand des Kaufpreises; liegen Ertrags- oder Sachwert vor, deren '
        + 'Abstand zum Marktwert und der Liegenschaftszins. '
        + '(3) PROGNOSE: nur wenn "prognose" nicht null ist - nenne die Werte j3 und j5 und schreibe '
        + 'ausdruecklich, dass es eine MODELLFORTSCHREIBUNG des bisherigen Preistrends ist, keine Vorhersage '
        + 'und kein Gutachten. Ist "prognose" null, schreibe, dass ohne Preistrend keine Fortschreibung moeglich ist.';
    }
    if (payload.erbbaurecht && payload.erbbaurecht.ok && payload.erbbaurecht.vorlaeufig && (g.id === 'g1' || g.id === 'g3')) {
      /* v5300h2 · vorlaeufig ohne Bodenwert (lib/erbbaurecht.js vorlaeufigOhneBodenwert) */
      const eb = payload.erbbaurecht;
      extra += `\n\nERBBAURECHT: Das Objekt steht auf einem Erbbaurechtsgrundstueck, Erbbauzins und Restlaufzeit `
        + `sind nicht bekannt. Der Bodenwert von ${fmt(eb.teile.bodenwert, ' EUR')} gehoert dem Erbbaurechtsgeber und `
        + `ist nicht enthalten. Vorlaeufiger Wert des Erbbaurechts ohne Bodenwertanteil: ${fmt(eb.erbbaurechtswert, ' EUR')}. `
        + `DAS MUSS IM TEXT VORKOMMEN, mit dem Satz, dass er sich mit Erbbauzins und Restlaufzeit genauer bestimmen laesst.`;
    } else if (payload.erbbaurecht && payload.erbbaurecht.ok && (g.id === 'g1' || g.id === 'g3')) {
      const eb = payload.erbbaurecht;
      extra += `\n\nERBBAURECHT: Das Objekt steht auf einem Erbbaurechtsgrundstueck. Der ermittelte `
        + `Marktwert ist ein VOLLEIGENTUMSWERT — kein Bewertungspartner nimmt den Parameter entgegen. `
        + `Nach § 50 ImmoWertV betraegt der Abschlag ${fmt(eb.abschlag, ' EUR')} = ${eb.abschlagPct.toFixed(1)} %, `
        + `der Erbbaurechtswert also ${fmt(eb.erbbaurechtswert, ' EUR')} `
        + `(Bodenwert ${fmt(eb.teile.bodenwert, ' EUR')}, Restlaufzeit ${eb.annahmen.restlaufzeit} Jahre, `
        + (eb.annahmen.zinssatzAngemessen != null ? `angemessener Erbbauzins ${eb.annahmen.zinssatzAngemessen} %` : 'Vertrag als marktgerecht angenommen')
        + `${eb.annahmen.zinsQuelle ? (eb.annahmen.zinsQuelle === 'eigene Angabe' ? ' (eigene Angabe des Nutzers)' : ' (oertlich erhoben)') : ''}). `
        + `DAS MUSS IM TEXT VORKOMMEN — es ist fuer Finanzierung und Wiederverkauf der wichtigste `
        + `Einzelfaktor an diesem Objekt.`
        + (eb.annahmen.restlaufzeit < 30 ? ` Unter 30 Jahren Restlaufzeit finanzieren die meisten Banken nicht mehr voll.` : '');
    }
    const userMsg =
      userJson +
      '\n\n---\nERZEUGE JETZT AUSSCHLIESSLICH DIESE KAPITEL – in genau dieser Reihenfolge und ' +
      'mit exakt diesen Markdown-Ueberschriften. Keine weiteren Kapitel, keine Vorrede, ' +
      'kein Codeblock drumherum. Schreibe jedes Kapitel als zusammenhaengenden Fliesstext ' +
      /* v895f-kurz */
      'DEUTLICH KUERZER als ueblich \u2014 hoechstens 4-6 Saetze pro Kapitel, insgesamt etwa halb so lang. ' +
      'Jede Aussage nur EINMAL (keine Wiederholungen; jede Ueberschrift nur einmal verwenden). KEINE Stichpunkte, ' +
      'KEINE Score-Zahlen wie "85/100" im Text, Zahlen in den Text einweben. '
      /* v3219 · Marcel 08.11.2026: normale Saetze mit Punkt und Komma */
      + 'Normale Saetze mit Punkt und Komma: KEINE Semikolons, KEINE Gedanken- oder Bindestriche als Satzzeichen, '
      + 'Spannen als "von X bis Y"):\n' + headings + extra;
    const raw = await callOneGroup(userMsg);
    /* v960-chapterguard: die Gruppe liefert, was sie liefert — der Code
     * entscheidet, was davon uebernommen wird. Fremde Kapitel fliegen raus. */
    const md0 = keepOnlyChapters(raw, g.kapitel);
    if (md0 !== raw) {
      console.warn(`[openai] Gruppe ${g.id} lieferte fremde Kapitel mit `
        + `(${raw.length} -> ${md0.length} Zeichen) — verworfen.`);
    }
    /* v2670 · deterministische Nachpruefung: Prozent mit Richtung, Zaehlungen, Umfang.
       Bei Befund EINMAL neu schreiben lassen; was danach falsch bleibt, wird entfernt. */
    const { md, prot } = await pruefeUndRepariere(md0, _F,
      async (hinweis) => keepOnlyChapters(await callOneGroup(userMsg + hinweis), g.kapitel));
    if (prot.befunde_erst.length) {
      console.warn(`[ki-pruefung] Gruppe ${g.id}: ${prot.befunde_erst.length} Befund(e) `
        + prot.befunde_erst.map((x) => x.art + ' "' + x.ist + '" soll ' + x.soll).join('; ')
        + ` | neu erzeugt: ${prot.neu_erzeugt} | danach: ${prot.befunde_danach.length} | entfernt: ${prot.entfernt.length}`);
      onStep('report: "' + g.titel + '" Zahlenpruefung - ' + prot.befunde_erst.length + ' Befund(e) korrigiert');
    }
    _pruefProt.push({ gruppe: g.id, befunde: prot.befunde_erst.map((x) => ({ art: x.art, ist: x.ist, soll: x.soll, satz: x.satz })),
      neu_erzeugt: prot.neu_erzeugt, befunde_danach: prot.befunde_danach.length, entfernt: prot.entfernt });
    onStep(`report: "${g.titel}" fertig`);
    return { id: g.id, md };
  }));

  // Robust: einzelne fehlgeschlagene/leere Gruppe darf NICHT den ganzen Bericht kippen.
  const okById = {};
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled' && s.value && s.value.md) okById[s.value.id] = s.value.md;
    else { console.warn(`[openai] Gruppe ${CHAPTER_GROUPS[i].id} leer/fehler`); onStep(`report: "${CHAPTER_GROUPS[i].titel}" fehlgeschlagen`); }
  });

  const merged = CHAPTER_GROUPS
    .map((g) => okById[g.id] || '')
    .map((s) => String(s).trim())
    .filter(Boolean)
    .join('\n\n');

  console.log(`[openai] ${Object.keys(okById).length}/${CHAPTER_GROUPS.length} Gruppen ok nach ${Date.now() - tStart}ms`);
  if (!merged) throw new Error('Leere OpenAI-Antwort (alle Gruppen)');
  return { text: zeichenGlaetten(erbbauSatzSichern(merged, payload.erbbaurecht)) /* v5300h2 */, ki_text_pruefung: { version: 'v2670', basis: _F.werte, zaehl: _F.zaehl, gruppen: _pruefProt } };
}

/* === v5300h2 · DAS ERBBAURECHT MUSS IM TEXT STEHEN (Habighorst 17, Bericht 625) ===
   Der Prompt verlangt es (g1/g3 „DAS MUSS IM TEXT VORKOMMEN"), gpt-4.1-mini liess es trotzdem weg.
   Fehlt das Wort, setzt diese Stelle einen festen Absatz ans Ende von Kapitel A, mit den gerechneten
   Zahlen und ohne KI. Gedankenstriche und Semikolons kommen darin nicht vor. */
/* v5300h2 · Kundentextregel (keine Semikolons, keine Gedankenstriche) auch fuer den KI-Fliesstext: Bericht 627/628
   trugen beide Semikolons. Semikolon wird Satzende, Gedankenstrich zwischen Woertern ein Komma. Spannen wie
   „114.000 bis 162.000" schreibt die KI ohnehin aus, ein Strich zwischen Zahlen bleibt unangetastet. */
function zeichenGlaetten(md) {
  if (!md) return md;
  return String(md)
    .replace(/\s*;\s+([a-zäöüß])/g, function (_, c) { return '. ' + c.toUpperCase(); })
    .replace(/\s*;\s+/g, '. ')
    .replace(/([A-Za-zÄÖÜäöüß)])\s+[\u2013\u2014]\s+(?=[A-Za-zÄÖÜäöüß„])/g, '$1, ');
}

function erbbauSatzSichern(md, eb) {
  if (!md || !eb || !eb.ok || /erbbau/i.test(md)) return md;
  const e = (n) => Math.round(Number(n)).toLocaleString('de-DE') + ' €';
  const BN = { sachwert: 'Sachwert', ertragswert: 'Ertragswert', vergleichswert: 'Vergleichswert', marktpreisindikation: 'Marktpreisindikation' };
  const basis = BN[eb.basis] || 'Marktwert';
  const satz = eb.vorlaeufig
    ? 'Das Grundstück steht im Erbbaurecht. Der Bodenwert von ' + e(eb.teile.bodenwert) + ' gehört dem '
      + 'Erbbaurechtsgeber und ist nicht enthalten. Vorläufig ergibt sich ohne Bodenwertanteil ein Wert des '
      + 'Erbbaurechts von ' + e(eb.erbbaurechtswert) + '. Mit Erbbauzins und Restlaufzeit lässt er sich genauer bestimmen.'
    : 'Das Grundstück steht im Erbbaurecht. Aus dem ' + basis + ' bei Volleigentum von ' + e(eb.volleigentum_eur)
      + ' ergibt sich nach § 50 ImmoWertV ein Wert des Erbbaurechts von ' + e(eb.erbbaurechtswert) + ', das sind '
      + String(Math.round(eb.abschlagPct * 10) / 10).replace('.', ',') + ' % weniger. '
      + (eb.teile && eb.teile.zinsVertragEur != null ? 'Vereinbart sind ' + e(eb.teile.zinsVertragEur) + ' Erbbauzins im Jahr'
        + (eb.annahmen && eb.annahmen.restlaufzeit ? ' bei rund ' + Math.round(eb.annahmen.restlaufzeit) + ' Jahren Restlaufzeit' : '') + '. ' : '')
      + 'Für Finanzierung und Wiederverkauf ist das Erbbaurecht ein wesentlicher Punkt.';
  const i = md.search(/\n#+\s*B\)/);
  return i > 0 ? md.slice(0, i).replace(/\s+$/, '') + '\n\n' + satz + '\n' + md.slice(i) : md + '\n\n' + satz + '\n';
}

async function callOneGroup(userMsg) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userMsg },
  ];
  const isNewModel = /^(gpt-5|o\d|gpt-4\.1)/.test(cfg.ai.model || '');
  const isReasoningModel = /^(gpt-5|o\d)/.test(cfg.ai.model || ''); // 4.1-Familie kennt KEIN reasoning_effort
  const maxTok = parseInt(process.env.OPENAI_MAX_TOKENS_PER_GROUP || '1800', 10); /* v895f-kurz */
  // 'low' ist bei gpt-5.5 gueltig ('minimal' NICHT -> 400). Erlaubt: none|low|medium|high|xhigh.
  const effortEnv = (process.env.OPENAI_REASONING_EFFORT || 'low').trim().toLowerCase();

  // 1. Versuch: mit reasoning_effort (nur Reasoning-Modelle)
  let r = null, firstErr = null;
  try {
    r = await rawCompletion(messages, { maxTok, effort: isReasoningModel ? effortEnv : null, isNewModel });
  } catch (e) { firstErr = e; }

  // Selbstheilung: bei FEHLER (z.B. 400 'unsupported reasoning_effort') ODER leerem content
  // -> Retry OHNE effort + grosszuegigeres Budget.
  if ((firstErr || !r || !r.content) && isReasoningModel && effortEnv && effortEnv !== 'off') {
    console.warn(`[openai] 1. Versuch ${firstErr ? 'Fehler: ' + firstErr.message : 'leer (finish=' + r.finish + ')'} -> Retry ohne reasoning_effort`);
    r = await rawCompletion(messages, { maxTok: Math.max(maxTok, 8000), effort: null, isNewModel });
  }
  if (!r || !r.content) {
    if (firstErr) throw firstErr;
    throw new Error(`Leere OpenAI-Antwort (finish=${r ? r.finish : '?'}, usage=${JSON.stringify(r ? r.usage : {})})`);
  }
  return r.content;
}

// Ein einzelner Completion-Call. Gibt {content, finish, usage, error} zurueck (wirft nur bei Netz/HTTP).
async function rawCompletion(messages, { maxTok, effort, isNewModel } = {}) {
  const body = { model: cfg.ai.model, messages };
  if (isNewModel) {
    body.max_completion_tokens = maxTok;
    if (effort && effort !== 'off') body.reasoning_effort = effort; // minimal|low|medium|high
  } else {
    body.max_tokens = maxTok;
  }
  const data = await httpJson(`${cfg.ai.base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.ai.openaiKey}` },
    body,
    timeoutMs: parseInt(process.env.OPENAI_TIMEOUT_MS || '120000', 10),
    retries: 0,
  });
  try { const _s = _kiSammler.getStore(); if (_s) _s.push({ modell: cfg.ai.model, usage: data?.usage || null, finish: data?.choices?.[0]?.finish_reason || null }); } catch (e) {}   /* v3318 */
  const choice = data?.choices?.[0];
  return { content: choice?.message?.content || '', finish: choice?.finish_reason || '?', usage: data?.usage || null };
}

// Diagnose: ein minimaler Completion-Call mit den aktuellen Settings -> zeigt finish_reason etc.
export async function openaiSelfCheck() {
  if (!aiEnabled()) return { configured: false, hinweis: 'REPORT_AI_MODE!=openai oder kein API-Key.' };
  const isNewModel = /^(gpt-5|o\d|gpt-4\.1)/.test(cfg.ai.model || '');
  const effort = (process.env.OPENAI_REASONING_EFFORT || 'low').trim().toLowerCase();
  const messages = [{ role: 'user', content: 'Antworte mit genau einem Satz: Warum ist eine gute Lage bei Immobilien wichtig?' }];
  try {
    const r = await rawCompletion(messages, { maxTok: parseInt(process.env.OPENAI_MAX_TOKENS_PER_GROUP || '6000', 10), effort: isNewModel ? effort : null, isNewModel });
    return { configured: true, model: cfg.ai.model, reasoning_effort: isNewModel ? (effort || '(keiner)') : '(n/a)',
             finish_reason: r.finish, content_len: (r.content || '').length, content_preview: (r.content || '').slice(0, 200), usage: r.usage,
             diagnose: r.content ? 'OK – Modell liefert Text.' : 'LEER trotz HTTP 200. finish_reason/usage beachten (oft reasoning_effort oder Token-Budget).' };
  } catch (e) {
    return { configured: true, model: cfg.ai.model, error: e.message,
             diagnose: 'HTTP-/Netzfehler. Wenn 400 zu reasoning_effort: OPENAI_REASONING_EFFORT=off setzen.' };
  }
}

/* v972b: EHRLICHER Trend-Text aus den Verlaufsdaten. Reused rawCompletion().
   v2171: ausfuehrlich statt drei bis fuenf Saetze, und von selbst statt
   per Knopf. Marcel am 13.10.2026: „das sollte schon neu erstellt werden
   und auch ausfuehrlich". Mitgeliefert werden jetzt alle Felder je Bericht
   (felder) und die heutigen Objektdaten (objekt). Ohne Wohnflaeche und
   Baujahr JE BERICHT kann der Text nicht unterscheiden, ob sich der Markt
   bewegt hat oder nur die Eingabe - genau das soll er aber sagen. */
const VTXT_NAMEN = {
  market_value: 'Marktwert (EUR)', market_value_low: 'Marktwert untere Spanne (EUR)',
  market_value_high: 'Marktwert obere Spanne (EUR)', median_sqm: 'Vergleichsmedian (EUR/m2)',
  /* v3326 · deal_score (Score laut Marktbericht) faellt: kein Score in Wert & Verlauf (Marcel 12.11.2026) */
  micro_score: 'Mikrolage (Punkte von 100)', macro_score: 'Makrolage (Punkte von 100)',
  price_cagr_pct: 'Wertentwicklung Markt (% p.a.)', gross_yield_pct: 'Bruttorendite (%)',
  rent_multiplier: 'Kaufpreisfaktor', confidence: 'Konfidenz', comparable_group: 'Vergleichsgruppe',
  living_area: 'Wohnflaeche im Bericht (m2)', build_year: 'Baujahr im Bericht',
  sachwert_eur: 'Sachwert ImmoWertV (EUR)', ertragswert_eur: 'Ertragswert ImmoWertV (EUR)',
  lzs_pct: 'Liegenschaftszins (%)', lzs_stufe: 'Herkunftsstufe Zins', fuehrend: 'fuehrendes Verfahren',
  bevoelkerung_trend_pct: 'Bevoelkerungstrend (% p.a.)',
  mpi_ohne_abschlag: 'Marktwert ohne Angebotsabschlag (EUR)', abschlag_pct: 'Angebotsabschlag (%)'   /* v3323 */
};
/* v2401 · Die KI bekommt die Herkunftsstufe des Zinses im Klartext, nicht nur
   den Buchstaben - sonst liest sie „N" als nichts oder als „amtlich". */
const ZINSSTUFE_KLARTEXT = {
  A: 'A (amtlich, Satz des zustaendigen Gutachterausschusses)',
  B: 'B (amtlich, grosse Streuung oder regional)',
  C: 'C (indikativ: amtlich mit geringer Datenbasis oder Nachbarwert desselben Ausschusses)',
  N: 'N (abgeleitet aus der DealPilot-Formel oder DealPilot-Landesmittel, nicht amtlich)',
  D: 'D (gesetzlicher Auffangwert nach Paragraf 256 BewG)',
  E: 'E (eigene Angabe des Nutzers)',
};
/* ══ v2600 · DIE WERTERMITTLUNG IN FESTEN SAETZEN FUER DEN KI-TEXT ══════════════
   Bis v2595 stand die Modellpruefung nur im JSON, und der Text erwaehnte sie nie.
   Jeder Satz hier ist aus Feldern des Kerns gebaut (cross_check.ertragswert), nie geschaetzt. */
const _wEu = (x) => (x > 0 ? '+' : (x < 0 ? '−' : '')) + Math.abs(Math.round(Number(x))).toLocaleString('de-DE') + ' €';
const _wQm = (x) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €/m²';
/* v2660 · E7 · Vergleichswert aus dem Immobilienrichtwert als feste Aussage - nur aus Kernfeldern.
   Die Marktpreisindikation aus Angeboten bleibt ein eigener Begriff. */
function vergleichswertFakten(cc) {
  const v = cc && cc.vergleichswert_irw;
  const wahl = (cc && cc.verfahrenswahl) || {};
  /* v3242 · Stufe M: ETW ohne amtliche Grundlage - der Vergleichswert aus Angebotspreisen fuehrt (Marcel 09.11.2026) */
  if (wahl.verfahren === 'vergleichswert' && wahl.basis === 'angebote' && cc.comparison && Number(cc.comparison.vergleichswert_eur) > 0) {
    return ['Führendes Verfahren ist das Vergleichswertverfahren, indikativ aus Angebotspreisen abgeleitet (Stufe M): '
      + Math.round(cc.comparison.vergleichswert_eur).toLocaleString('de-DE') + ' €. Für diese Eigentumswohnung liegt kein anwendbarer amtlicher '
      + 'Vergleichsfaktor und kein Immobilienrichtwert vor; die Zahl stammt aus Angebotspreisen vergleichbarer Wohnungen abzüglich des Abschlags '
      + 'zwischen Angebots- und Kaufpreisen. Nenne sie „Vergleichswert (indikativ, aus Angebotspreisen abgeleitet)", nie amtlich und nie „aus Kaufpreisen", '
      + 'und sage, dass es mit einem amtlichen Vergleichsfaktor des zuständigen Gutachterausschusses genauer geht. Nenne keine Datenquelle und kein Portal, '
      + 'sondern „Angebotspreise vergleichbarer Wohnungen" bzw. „aktueller Marktdurchschnitt".'];
  }
  if (!v) return [];
  if (v.verfuegbar) {
    const rolle = wahl.verfahren === 'vergleichswert' ? 'Er ist das führende Verfahren.'
      : (wahl.stuetzend === 'vergleichswert' ? 'Er ist das stützende Verfahren zur Plausibilisierung des führenden.' : '');   /* v6120 */
    return ['Vergleichswert nach § 24 ImmoWertV aus dem Immobilienrichtwert des Gutachterausschusses ('
      + ((v.quelle && v.quelle.ausschuss) || 'Gutachterausschuss') + '): ' + Math.round(v.vergleichswert_eur).toLocaleString('de-DE')
      + ' € (' + Math.round(v.wert_qm).toLocaleString('de-DE') + ' €/m²), mit den Umrechnungskoeffizienten des Ausschusses auf das Objekt angepasst, amtlich (Stufe A). '
      + rolle + ' Nenne ihn „Vergleichswert" und die Zahl aus Angebotspreisen weiter „Marktpreisindikation"; verwechsle die beiden nicht.'];
  }
  const ft = (v.fehlt_text || []).map((t) => String(t).split(' — ')[0]);
  return ['Ein Vergleichswert aus dem Immobilienrichtwert wird NICHT ausgewiesen'
    + (ft.length ? ': für die Umrechnung fehlt ' + ft.join(', ') + '.' : '. ' + String(v.hinweis || '').slice(0, 220))
    + ' Nenne keinen Vergleichswert; die Zahl aus Angebotspreisen heißt Marktpreisindikation.'];
}
/* v2990 · Bodenwert ohne Groessenanpassung ist eine OFFENE Pruefung, kein vorsichtiger Ansatz.
   Bericht Am Markt 9 (Kabelsketal, 27.10.2026): „die umfangreiche Grundstuecksflaeche wurde hierbei
   nicht angepasst, sodass der Bodenwert konservativ angesetzt wurde" - die Richtung einer Anpassung
   ist offen (groessere Flaeche: je m² weniger; hoehere Ausnutzung: mehr). Geprueft wird der Satz in
   lib/ki_text_pruefung.js (art 'bodenwert_wertung'). */
export function bodenwertFakten(cc) {
  const fl = cc && cc.flaeche;
  if (!fl || !fl.erheblich || !fl.bodenwert_nicht_angepasst) return [];
  return ['Der Bodenwert ist NICHT an die Grundstücksgröße angepasst (' + fl.objekt_qm + ' m² gegen '
    + fl.richtwertgrundstueck_qm + ' m² Bezugsgröße der Zone'
    + (fl.etw_anteil_qm ? '; Wohnungseigentum, Anteil dieser Wohnung ' + String(fl.etw_anteil_qm).replace('.', ',') + ' m²' : '')
    + '). Das ist eine offene Prüfung, kein vorsichtiger Ansatz: ob eine Anpassung den Bodenwert senken oder heben würde, ist offen. '
    + 'Nenne den Bodenwert deshalb NIE „konservativ", „vorsichtig", „zurückhaltend" oder „auf der sicheren Seite", sondern „nicht an die Grundstücksgröße angepasst, insoweit vorläufig".'];
}
/* v6120 · Marcel 04.12.2026: der Bericht nennt nur das fuehrende und das stuetzende Verfahren. Der Satz sagt
   der KI, welche zwei es sind, wie weit sie auseinanderliegen und dass ein drittes nicht vorkommt. */
const _VN = { ertragswert: 'Ertragswertverfahren', sachwert: 'Sachwertverfahren', vergleichswert: 'Vergleichswertverfahren' };
export function verfahrenFakten(cc) {
  const z = cc && cc.zwei_verfahren;
  if (!z) return [];
  const ab = z.abweichung_pct;
  const abT = ab == null ? '' : ' Der Wert des stützenden Verfahrens liegt ' + (Math.abs(ab) < 0.05 ? 'gleichauf mit dem führenden'
    : String(Math.abs(ab)).replace('.', ',') + ' % ' + (ab > 0 ? 'über' : 'unter') + ' dem führenden') + '.';
  if (z.fuehrend && z.stuetzend) {
    return ['Der Bericht weist genau zwei Verfahren aus: führend das ' + _VN[z.fuehrend] + ', stützend zur Plausibilisierung das '
      + _VN[z.stuetzend] + '.' + abT + ' Nenne kein weiteres Wertermittlungsverfahren und keinen weiteren Verfahrenswert.'];
  }
  if (z.fuehrend) {
    return ['Der Bericht weist nur das führende ' + _VN[z.fuehrend] + ' aus, ein stützendes Verfahren gibt es nicht'
      + (z.grund_ohne_stuetzend ? ' (' + String(z.grund_ohne_stuetzend).replace(/\.$/, '') + ')' : '') + '. Nenne kein weiteres Wertermittlungsverfahren.'];
  }
  if (z.stuetzend) {
    return ['Ein führendes Verfahren ist nicht ausgewiesen. Zur Plausibilisierung steht nur das ' + _VN[z.stuetzend]
      + ' da. Nenne kein weiteres Wertermittlungsverfahren.'];
  }
  return [];
}
export function wertermittlungFakten(cc) {
  const e = cc && cc.ertragswert && cc.ertragswert.available ? cc.ertragswert : null;
  if (!e) return verfahrenFakten(cc).concat(vergleichswertFakten(cc), bodenwertFakten(cc));
  const f = verfahrenFakten(cc).concat(vergleichswertFakten(cc), bodenwertFakten(cc));
  const ms = e.miete_stufe, mh = e.miete_herkunft || {};
  if (ms && ms.qm) {
    const nAus = (mh.n_oben || 0) + (mh.n_unten || 0);
    f.push('Maßstab der Miete im Ertragswert: ' + ms.etikett + ' (' + _wQm(ms.qm) + '). Ist-Mieten innerhalb von ± ' + (ms.band_pct || 20)
      + ' % gelten als marktüblich und werden angesetzt, außerhalb wird die marktüblich erzielbare Miete von ' + _wQm(ms.qm) + ' angesetzt'
      + (nAus ? ' (' + nAus + ' Mietverhältnis' + (nAus === 1 ? '' : 'se') + ' außerhalb)' : '')
      + '. Die ± ' + (ms.band_pct || 20) + ' % sind ein Analyseparameter von DealPilot, keine gesetzliche Grenze.');
  }
  const mp = e.modellpruefung;
  if (mp && mp.geprueft && mp.kurz) f.push('Modellprüfung des Liegenschaftszinses: ' + (mp.abweichend && mp.abweichend.length ? mp.text : mp.kurz + '.'));
  const b = e.miete_bog;
  if (e.bog_doppelt_vermieden) f.push('Die Mietabweichung ist bereits in den eingegebenen besonderen objektspezifischen Merkmalen enthalten und wird nicht zusätzlich angesetzt.');
  else if (b) {
    if (b.n_angesetzt && b.angesetzt_eur) f.push('Die Mietabweichung ist als besonderes objektspezifisches Grundstücksmerkmal mit ' + _wEu(b.angesetzt_eur) + ' im Ertragswert angesetzt (Barwert über die Restlaufzeit).');
    if (b.n_offen && Array.isArray(b.szenarien) && b.szenarien.length) {
      const s0 = b.szenarien[0], s2 = b.szenarien[b.szenarien.length - 1];
      f.push('Für ' + b.n_offen + ' Mietverhältnis' + (b.n_offen === 1 ? '' : 'se') + ' ist keine Restlaufzeit bekannt: die Abweichung ist nicht angesetzt und macht je nach Dauer '
        + _wEu(s0.barwert_eur) + ' (' + s0.jahre + ' Jahre) bis ' + _wEu(s2.barwert_eur) + ' (' + s2.jahre + ' Jahre) aus. Das sind Szenarien, keine gesetzliche Annahme.');
    }
  }
  if (e.leerstand_bog && e.leerstand_bog.summe_eur > 0 && !e.bog_doppelt_vermieden) f.push('Für den Leerstand sind Mietausfall und Herrichtung mit ' + _wEu(-e.leerstand_bog.summe_eur) + ' abgezogen.');
  if (e.vorlaeufig_vor_bog) f.push('Der ausgewiesene Wert ist der ' + e.bezeichnung + '; nenne ihn so.');
  if (e.lzs_spanne && e.lzs_spanne.text) f.push(e.lzs_spanne.text);
  return f;
}
export function zinsstufeKlartext(st) {
  const s = String(st == null ? '' : st).trim().toUpperCase();
  return ZINSSTUFE_KLARTEXT[s] || (s || null);
}
export async function generateVerlaufText(payload) {
  if (!aiEnabled()) return { text: '', error: 'KI im mb-Backend nicht aktiv.' };
  const p = payload || {};
  const labels = p.labels || {};
  const series = Array.isArray(p.series) ? p.series : [];
  const metrics = Array.isArray(p.metrics) ? p.metrics : [];
  /* v3326 · kein Score in die Einordnung, auch wenn ein alter Browser ihn noch mitschickt */
  const felder = ((Array.isArray(p.felder) && p.felder.length) ? p.felder : metrics).filter((k) => !/score/i.test(k) || k === 'micro_score' || k === 'macro_score');
  if (series.length < 2) return { text: '', error: 'Zu wenig Berichte.' };
  const lines = series.map((row, i) => {
    const parts = felder.filter((k) => row[k] != null && row[k] !== '')
      .map((k) => (VTXT_NAMEN[k] || labels[k] || k) + '=' + (k === 'lzs_stufe' ? zinsstufeKlartext(row[k]) : row[k]));
    return 'Bericht ' + (i + 1) + ' (' + (row.date || '?') + '): ' + parts.join(', ');
  }).join('\n');
  const o = p.objekt || {};
  const objekt = [
    o.adresse ? 'Adresse: ' + o.adresse : null,
    o.objektart ? 'Objektart: ' + o.objektart : null,
    o.wohnflaeche_heute != null ? 'Wohnflaeche heute laut Objekt: ' + o.wohnflaeche_heute + ' m2' : null,
    o.baujahr_heute != null ? 'Baujahr heute laut Objekt: ' + o.baujahr_heute : null,
    o.kaufpreis_heute != null ? 'Kaufpreis heute laut Objekt: ' + o.kaufpreis_heute + ' EUR' : null
  ].filter(Boolean).join('\n');
  /* v3323 · Marcel 12.11.2026: „die KI-Einordnung des Verlaufs … könnte besser zusammengeschrieben werden".
     Gemessen an Westerfeldstr. 140 (12.11.2026): 7 Abschnitte, rund 600 Woerter, der Wert „sinkt konjunkturell"
     (ohne jeden Beleg - die Berichte wechselten den Angebotsabschlag), und die eigene Bewertung des Berichts hiess
     „DealPilot-Score". Jetzt: zuerst „Kurz gesagt" (die App zeigt im Modus Einfach nur diesen Abschnitt), dann
     drei kurze Abschnitte, 180-300 Woerter, und Ursachen nur aus den gelieferten Feldern. */
  const sys = 'Du bist ein nuechterner Immobilien-Analyst und ordnest die Marktberichte EINES Objekts im Zeitverlauf ein. '
    + 'Schreibe klar und verstaendlich fuer einen Privatinvestor, sachlich, auf Deutsch, insgesamt 180 bis 300 Woerter, in ganzen Saetzen, '
    + 'gegliedert mit Zwischenueberschriften, die jeweils in einer eigenen Zeile mit "## " beginnen. Gliederung, genau in dieser Reihenfolge: '
    + '## Kurz gesagt (zwei bis drei Saetze: wohin sich der Wert ueber alle Berichte bewegt hat, mit erster und letzter Zahl, und der wichtigste Grund); '
    + '## Wert (Marktwert erster gegen letzter Bericht in EUR und Prozent, Breite der Spanne, Sach- und Ertragswert und fuehrendes Verfahren nur wenn geliefert, Abstand des heutigen Kaufpreises zum letzten Marktwert); '
    + '## Lage und Rendite (Mikro- und Makrolage, Bruttorendite und Faktor - nur, was sich bewegt hat, sonst ein Satz, dass es stabil ist); '
    + '## Woher die Bewegung kommt (aendern sich zwischen den Berichten Wohnflaeche, Baujahr, Vergleichsgruppe oder der Angebotsabschlag, liegt die Bewegung an der EINGABE oder an der METHODE, nicht am Markt - das klar sagen; sonst: an den Marktdaten). '
    + 'Regeln: Sage klar, ob Kennzahlen STEIGEN, FALLEN, SCHWANKEN oder STABIL sind - erfinde keinen Trend, wenn die Werte nur schwanken. '
    + 'Nenne nur Ursachen, die in den Feldern stehen; Woerter wie konjunkturell, Zinsumfeld oder Marktschwaeche nur, wenn ein geliefertes Feld sie belegt. '
    + 'Ein Bericht mit Angebotsabschlag und einer ohne sind nicht direkt vergleichbar: vergleiche dann die Werte ohne Abschlag oder nenne den Unterschied. '
    + 'Nenne konkrete Zahlen mit Datum, runde Euro auf Tausend. Verwende NUR die gelieferten Werte; fehlt ein Wert, lass ihn weg - '
    + 'nie schaetzen, nie einen Wert aus anderer Quelle ergaenzen. Keine Anlageberatung, keine Kaufempfehlung, keine Aufzaehlung jedes einzelnen Berichts. '
    /* v3326 · Marcel 12.11.2026: in Wert & Verlauf wird kein Score angezeigt - auch nicht im Text */
    + 'Nenne KEINEN Score: weder einen Score des Marktberichts noch DealPilot-Score noch Investor Deal Score, und verwende das Wort Score nicht. '
    + 'Mikro- und Makrolage heissen Mikrolage und Makrolage (Punkte von 100).';
  const messages = [{ role: 'system', content: sys },
    { role: 'user', content: (objekt ? 'Objekt:\n' + objekt + '\n\n' : '') + 'Verlaufsdaten (aelteste zuerst):\n' + lines }];
  const isNewModel = /^(gpt-5|o\d|gpt-4\.1)/.test(cfg.ai.model || '');
  const isReasoning = /^(gpt-5|o\d)/.test(cfg.ai.model || '');
  const effort = (process.env.OPENAI_REASONING_EFFORT || 'low').trim().toLowerCase();
  const _posten = [];
  try {
    return await _kiSammler.run(_posten, async () => {
      let r = await rawCompletion(messages, { maxTok: parseInt(process.env.OPENAI_MAX_TOKENS_PER_GROUP || '2000', 10), effort: isReasoning ? effort : null, isNewModel });
      if (!r.content) r = await rawCompletion(messages, { maxTok: 3000, effort: null, isNewModel });
      const _os = ohneScore((r.content || '').trim());   /* v3326 · Saetze mit Score fallen */
      return { text: _os.text, score_saetze_entfernt: _os.entfernt.length, ki_posten: _posten };   /* v3318 */
    });
  } catch (e) { return { text: '', error: e.message, ki_posten: _posten }; }
}
