/* ═══════════════════════════════════════════════════════════════════════
   lib/mietspiegel/naeherung.js · v3266 — DealPilot-Näherung der ortsüblichen
   Vergleichsmiete (Stufe N, nie amtlich)

   WOZU. Viele Mietspiegel verbieten, ihre Werte zu speichern („Speicherung in
   elektronische Systeme nur mit Genehmigung“), andere stehen unter
   Rechtevorbehalt (Wertedatei freigabe: 'gesperrt'), viele Gemeinden haben gar
   keinen. Marcel 09.11.2026: KEINE Formel, die diese Tabellen nachbildet.
   Stattdessen eine Näherung aus einer Größe, die DealPilot für JEDE Gemeinde
   hat — der Zensus-2022-Bestandsmiete der Gemeinde (mb.zensus_werte, nach
   Baujahr und Wohnungsgröße) —, kalibriert NUR an den FREIEN Wertedateien.

   WIE. Mittelwert ≈ Faktor × Zensus(Baujahresklasse) × Zensus(Größenklasse) /
   Zensus(gesamt). Den Faktor (und welche Form gilt) leitet
   tools/mietspiegel-naeherung-ableiten.mjs ab, mit Leave-one-Stadt-out-Güte,
   und schreibt ihn nach naeherung.json. Fehlt eine Klasse (kleine Gemeinde,
   Zensus-Geheimhaltung), steht dort die Gemeindemiete aller Wohnungen — mit
   Hinweis. Ohne Zensuswert der Gemeinde: kein Wert (nie Kreis, nie Land).

   Doktrin wie die LZS-Formel (lib/lzs_naeherung.js): im Bericht immer
   „DealPilot-Näherung“, nie amtlich, nie der Mietspiegel; gilt nur, wo
   keine verwendbaren Mietspiegel-Werte vorliegen (die Route entscheidet,
   routes/api.js GET /mietspiegel) und nie gegen eine eigene Eingabe
   (frontend/js/potenzial.js objektVgl()).

   Kern ohne Einstellung, Uhr, Datei oder Datenbank: Parameter, Zensuszeilen
   und Objekt kommen herein. Laden (naeherungParameter) ist davon getrennt.
   ═══════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hausAnsatzAufNaeherung } from './werte.js';   /* D8 · Hausansatz der Näherung an EINER Stelle */

export const NAEHERUNG_DATEI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'naeherung.json');
/* M3 · 30.11.2026 · DealPilot-Mietmodell, regionale Kalibrierung (Marcel: „ja setz das alles um auch mit der interpolation.
   durchziehen“). Ausnahme von „nie Kreis, nie Land“ (Kopf oben) NUR für den Kalibrierfaktor: Median der Quotienten der FREIEN
   Mietspiegel aus Kreis → Region (je mindestens 2 Herausgeber-Familien, zum Bundesfaktor geschrumpft), sonst Bund. Keine
   Landesstufe (gemessen schlechter als der Bund). Die Zensusmiete bleibt die der Gemeinde. Abgeleitet von
   tools/mietmodell-regional-ableiten.mjs (Leave-one-Familie-out: Median-Fehler 4,6 % statt 5,3 % mit dem Bundesfaktor). */
export const REGIONAL_DATEI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'naeherung-regional.json');
export const FORM_DATEI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'naeherung-form.json');   /* M7 */
const EBENE_TXT = { kreis: 'dem Kreis', region: 'der Region', land: 'dem Land' };
/** regionaler Faktor für eine AGS → { f, stufe, n, text } oder null (dann Bundesfaktor). Nach außen nie Stadt- oder
    Herausgebernamen; die Herkunft steht nur intern in naeherung-regional.json (Marcel 30.11.2026). */
export function regionalFuer(reg, ags) {
  const a = String(ags == null ? '' : ags);
  if (!reg || !/^\d{8}$/.test(a)) return null;
  /* gesperrter Gemeinde-Mietspiegel: eigener Faktor (nur die aggregierte Zahl, nie eine Tabellenzelle), Text regional */
  const gm = reg.gemeinde && reg.gemeinde[a];
  if (gm && num(gm.f) > 0) return { f: num(gm.f), stufe: 'gemeinde', n: num(gm.text_n) || null,
    text: num(gm.text_n) > 1 ? 'abgeglichen an ' + num(gm.text_n) + ' Mietspiegeln aus ' + (EBENE_TXT[gm.text_ebene] || 'der Region') : 'abgeglichen an Mietspiegeln aus der Region' };
  for (const [eb, len] of [['kreis', 5], ['region', 3], ['land', 2]]) {
    const z = reg[eb] && reg[eb][a.slice(0, len)];
    if (z && num(z.f) > 0 && (num(z.n) || 0) >= (num(reg.min_n) || 2))
      return { f: num(z.f), stufe: eb, n: num(z.n), text: 'abgeglichen an ' + num(z.n) + ' Mietspiegeln aus ' + EBENE_TXT[eb] };
  }
  return null;
}
export const ZENSUS_LIZENZ = '© Statistische Ämter des Bundes und der Länder, Zensus 2022, Datenlizenz Deutschland – Namensnennung – 2.0';

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function runden(x, n) { const f = Math.pow(10, n); return Math.round(x * f + 1e-9) / f; }
/** v5110a · Kundentext ohne Gedankenstrich: Zensus-Klasse „1960 - 1969“ → „1960 bis 1969“ */
function klTxt(k) { return String(k == null ? '' : k).replace(/\s*[-–]\s*/g, ' bis '); }
function dez(x, n) { return x == null ? '–' : x.toFixed(n == null ? 2 : n).replace('.', ','); }

/** Klasse aus der Zensus-Ausprägung: 'BAU1970B1979' → { von 1970, bis 1979 }, 'BAU2016BXXXX' → bis offen,
    'WFL060B079' → 60 bis 79,999 m² (Zensus zählt ganze m²). */
export function zensusKlasse(auspraegung) {
  const m = /^(BAU|WFL)(\d+)B(\d+|X+)$/.exec(String(auspraegung || ''));
  if (!m) return null;
  const von = Number(m[2]), bis = /^X+$/.test(m[3]) ? null : Number(m[3]);
  return { art: m[1] === 'BAU' ? 'baujahr' : 'flaeche', von, bis: bis === null ? null : (m[1] === 'WFL' ? bis + 0.999 : bis) };
}

/**
 * Zeilen aus mb.zensus_werte (ebene 'gemeinde', kennzahl 'nettokaltmiete_qm') → Block der Gemeinde für das Objekt.
 * zeilen: [{ dimension: 'gesamt'|'baujahr'|'flaeche', auspraegung, auspraegung_text, wert, gebiet_name }]
 * → { name, gesamt, baujahr: { klasse, wert } | null, flaeche: { klasse, wert } | null }
 */
/** D3 · Ab dieser Wohnfläche rechnet ein Haus als eine Wohnung mit der Zensus-Größenklasse unter 180 m² */
export const HAUS_GROSS_AB_QM = 180;
/** MT1 · ab dieser Zensus-Baujahresklasse gilt: jünger ist nie günstiger als älter (laufendes Maximum) */
export const BJ_MONOTON_AB = 1980;

/** D3 · Objektart eines Hauses (EFH, ZFH, DHH, RH, auch als Wort) — für die Ersatzklasse ab 180 m² */
export function istHausArt(art) {
  const s = String(art || '').toLowerCase().trim();
  if (!s) return false;
  /* D4 · „Einfamilienhaus mit Einliegerwohnung" ist ein Haus, obwohl „wohnung" im Wort steht */
  const haus = /^(efh|zfh|dhh|rh|reh|rmh|haus|house|villa|bungalow)$/.test(s)
    || /einfamilien|zweifamilien|doppelhaus|reihenhaus|reihenend|reihenmittel|einlieger|villa|bungalow/.test(s);
  if (haus) return true;
  return false;
}

/** D4 · 30.11.2026 · EINE Regel für die Zahl der Wohnungen eines Objekts (Route, Wertkern, Quick-Check, Deal-Check):
    Reihenhaus und Wohnung haben nie Einheiten. Ein ZFH ohne Angabe hat zwei Wohnungen (Begriff). MFH, DHH, EFH und
    Häuser mit Einliegerwohnung zählen die angegebenen Einheiten, ohne Angabe eine (bzw. zwei bei Einliegerwohnung). */
export function wohnungszahl(art, einheiten) {
  const s = String(art || '').toLowerCase().trim();
  /* D5 · auch „wohnung"/„whg" (Mapper-Wert der ETW) ist nie geteilt — „Einliegerwohnung" bleibt ein Haus */
  if (/^(rh|reh|rmh|etw|whg|wohnung)$/.test(s) || /reihen|eigentumswohnung/.test(s)) return 1;
  if (/wohnung/.test(s) && !/einlieger|haus/.test(s)) return 1;
  const n = num(einheiten);
  /* D5 · ein Haus (EFH, ZFH, DHH) mit mehr als 3 Wohnungen ist eine Fehleingabe: wie der Deal-Check (weWert) wird die Angabe
     verworfen, es gilt der Begriff (ZFH 2, sonst 1). Wer mehr Wohnungen hat, waehlt MFH. */
  if (n !== null && n >= 1 && !(istHausArt(s) && !/^mfh$/.test(s) && n > 3)) return Math.round(n);
  if (/^zfh$/.test(s) || /zweifamilien|einlieger/.test(s)) return 2;
  return 1;
}

/** D4 · Haus, das als EINE Wohnung vermietet wird (nur dann gilt die Ersatzklasse ab 180 m²) */
export function hausAlsEineWohnung(art, einheiten) { return istHausArt(art) && wohnungszahl(art, einheiten) <= 1; }

/** D4 · Abfrage der Route normalisieren: mit wfl_objekt (Fläche des ganzen Objekts) teilt die Route selbst durch die
    Wohnungszahl. Ohne wfl_objekt ist wfl schon die Wohnungsgröße (App mit erfassten Einheiten). */
export function wohnungQuery(query) {
  const q = Object.assign({}, query || {});
  const n = wohnungszahl(q.objektart, q.einheiten);
  const wo = num(q.wfl_objekt);
  if (wo !== null && wo > 0) q.wfl = String(Math.round(wo / n * 100) / 100);
  q.wohnungen = n;
  q.haus = hausAlsEineWohnung(q.objektart, q.einheiten);
  return q;
}

export function zensusBlock(zeilen, baujahr, wfl, opts) {
  const alle = Array.isArray(zeilen) ? zeilen : [];
  /* R7 · 30.11.2026 · die Zeilen tragen auch die Größenklassen des KREISES (ebene 'kreis', nur dimension 'flaeche'), nur für
     das Größenverhältnis der Ersatzregel unten. Gerechnet wird sonst nur mit der Gemeinde. Zeilen ohne ebene = Gemeinde. */
  const z = alle.filter((r) => r && (!r.ebene || r.ebene === 'gemeinde'));
  const kreis = alle.filter((r) => r && r.ebene === 'kreis' && r.dimension === 'flaeche' && num(r.wert) > 0);
  const g = z.find((r) => r && r.dimension === 'gesamt');
  const bj = num(baujahr), fl = num(wfl);
  const finde = (dim, x) => {
    if (x === null) return null;
    const r = z.find((r) => {
      if (!r || r.dimension !== dim) return false;
      const k = zensusKlasse(r.auspraegung);
      return k && x >= k.von && (k.bis === null || x <= k.bis);
    });
    /* D3 · 30.11.2026 (Marcel: „fängt die nächstkleinere Größenklasse die schwache Zensus-Klasse ab 180 m² ab"):
       Ein HAUS, das als eine Wohnung vermietet wird, landet mit 180 m² und mehr in der obersten, nach oben offenen
       Größenklasse. Gemessen ist nur Bückeburg, wie stark sie belegt ist, ist je Gemeinde nicht gemessen (D4). (Bückeburg: 4,10 gegen 5,95 €/m²
       eine Klasse darunter). Für Häuser zählt dann die nächstkleinere Klasse, ausgewiesen als Ersatz. Wohnungen
       im MFH bleiben unberührt, dort kommt die Wohnungsgröße aus den Einheiten. */
    /* Gemessen 30.11.2026 an Bückeburg: der Zensus teilt dort in „180 bis 199" (3,98) und „200 und mehr" (3,85),
       160 bis 179 liegt bei 5,04 €/m². Die Grenze ist deshalb 180 m², nicht nur die offene Klasse. */
    /* R7 · 30.11.2026 (Marcel: „recherchier das und setz es so um, dass es richtig ist"; Dateien/Konzepte/Fachfragen-DHH-2026-11-30.md
       Nr. 2). Die D3-Regel (Klasse 160 bis 179 statt der eigenen) strich den echten Größeneffekt. Gemessen an mb.zensus_werte
       (4000W-0009): in 400 Kreisen liegt 180-199 zu 160-179 im Median bei 0,956, 200+ zu 160-179 bei 0,881, stabil; je Gemeinde
       streut die Abweichung davon in BEIDE Richtungen (5./95. Perzentil -0,34/+0,52), das Bild kleiner Fallzahlen.
       Jetzt: Mietniveau aus der Klasse 160 bis 179 der GEMEINDE × Größenverhältnis des KREISES (Klasse der Fläche zu 160-179,
       höchstens 1,0). Der Kreis ist die übergeordnete Ebene derselben Quelle und liefert nur das Verhältnis, nie den Wert.
       Fehlt eine Zelle, gilt die eigene Klasse der Gemeinde (ohne Ersatz). Wohnungen im MFH bleiben unberührt.
       D7 · 30.11.2026 (Prüfbericht R7 Befund 7): genau gesagt nimmt die Regel die NÄCHSTKLEINERE KLASSE MIT WERT unter
       180 m² - meist 160 bis 179, fehlt sie (4.097 von 10.713 Gemeinden mit Zensusmiete), 140 bis 159 oder kleiner, jeweils
       mit dem Kreisverhältnis genau dieser Klasse. Der Hinweis nennt die verwendete Klasse. Prüffall: dhh-pruefen Abschnitt L. */
    if (r && dim === 'flaeche' && opts && opts.haus && x >= HAUS_GROSS_AB_QM) {
      const k = zensusKlasse(r.auspraegung);
      if (k && k.von >= HAUS_GROSS_AB_QM) {
        const darunter = z.filter((q) => q && q.dimension === 'flaeche' && num(q.wert) > 0)
          .map((q) => ({ q, k: zensusKlasse(q.auspraegung) }))
          .filter((x) => x.k && x.k.bis !== null && x.k.bis < HAUS_GROSS_AB_QM)
          .sort((a, b) => b.k.von - a.k.von)[0];
        const kKl = (kz) => kreis.find((q) => { const kk = zensusKlasse(q.auspraegung); return kk && kz && kk.von === kz.von; });
        const kreisX = kreis.find((q) => { const kk = zensusKlasse(q.auspraegung); return kk && x >= kk.von && (kk.bis === null || x <= kk.bis); });
        const kreisBasis = darunter ? kKl(darunter.k) : null;
        if (darunter && kreisX && kreisBasis) {
          const v = Math.min(1, num(kreisX.wert) / num(kreisBasis.wert));
          return { klasse: r.auspraegung_text || r.auspraegung, code: r.auspraegung, wert: Math.round(num(darunter.q.wert) * v * 10000) / 10000,
            ersatz_fuer: r.auspraegung_text || r.auspraegung,
            ersatz: { niveau_klasse: darunter.q.auspraegung_text || darunter.q.auspraegung, niveau_wert: num(darunter.q.wert),
              kreis_verhaeltnis: Math.round(v * 1000) / 1000, kreis_klasse: kreisX.auspraegung_text || kreisX.auspraegung,
              gemeinde_eigen: num(r.wert) > 0 ? num(r.wert) : null } };
        }
      }
    }
    /* MT1 · 01.12.2026 (Marcel zur Mietaufstellung: Kirchlengern Neubau 2015 6,57 €/m² unter Baujahr 2000 6,66 €/m²): ab der
       Zensus-Klasse BJ_MONOTON_AB aufwärts ist eine jüngere Baujahresklasse nie günstiger als eine ältere derselben Gemeinde
       (laufendes Maximum). Darunter bleibt der Zensus, wie er ist: dort kann Altbau am Markt teurer sein. */
    if (r && dim === 'baujahr' && num(r.wert) > 0) {
      const k = zensusKlasse(r.auspraegung);
      if (k && k.von >= BJ_MONOTON_AB) {
        const aelter = z.filter((q) => q && q.dimension === 'baujahr' && num(q.wert) > 0)
          .map((q) => ({ q, k: zensusKlasse(q.auspraegung) }))
          .filter((x) => x.k && x.k.von >= BJ_MONOTON_AB && x.k.von < k.von)
          .sort((a, b) => num(b.q.wert) - num(a.q.wert))[0];
        if (aelter && num(aelter.q.wert) > num(r.wert)) {
          return { klasse: r.auspraegung_text || r.auspraegung, code: r.auspraegung, wert: num(aelter.q.wert),
            angehoben: { eigen: num(r.wert), von_klasse: aelter.q.auspraegung_text || aelter.q.auspraegung } };
        }
      }
    }
    return r && num(r.wert) > 0 ? { klasse: r.auspraegung_text || r.auspraegung, code: r.auspraegung, wert: num(r.wert) } : null;
  };
  return {
    name: (g && g.gebiet_name) || (z[0] && z[0].gebiet_name) || null,
    gesamt: g && num(g.wert) > 0 ? num(g.wert) : null,
    baujahr: finde('baujahr', bj !== null && bj > 1000 ? Math.round(bj) : null),
    flaeche: finde('flaeche', fl !== null && fl > 0 ? fl : null)
  };
}

/** v5110 · amtliche Marktmiete (Gutachterausschuss) für eine Gemeinde: zuerst der Gemeindewert, sonst der Kreis.
    mm: Inhalt von marktmiete-amtlich.json → { qm, ebene: 'gemeinde'|'kreis', jahr, n } | null */
export function marktmieteFuer(mm, ags) {
  const a = String(ags == null ? '' : ags);
  if (!mm || a.length < 5) return null;
  const g = mm.gemeinde && mm.gemeinde[a];
  if (g && num(g.qm) > 0) return { qm: num(g.qm), ebene: 'gemeinde', jahr: g.jahr || null, n: g.n || null };
  const k = mm.kreis && mm.kreis[a.slice(0, 5)];
  if (k && num(k.qm) > 0) return { qm: num(k.qm), ebene: 'kreis', jahr: k.jahr || null, n: k.n || null };
  return null;
}

/** Faktor des Modells; marktlage ('angespannt'|'mittel'|'entspannt') nur, wenn das Modell ihn je Marktlage führt */
function faktorFuer(param, marktlage) {
  const je = param.faktoren_marktlage;
  if (je && typeof je === 'object') {
    const f = num(je[marktlage]);
    if (f !== null) return { f, je: marktlage };
    return { f: num(param.faktor), je: null };
  }
  return { f: num(param.faktor), je: null };
}

/** Genauigkeit für eine Gemeinde (v5080, Marcel 26.11.2026 „die genaue Abweichung … immer kurz und knapp“):
    eigener Wert der Stadt aus dem Leave-one-Stadt-out (guete_stadt, nur eine Prozentzahl), sonst der Region, sonst
    gesamt. → { pct, ebene: 'stadt' | 'region' | 'gesamt' } */
export const REGION_JE_LAND = { '01': 'Nord', '02': 'Nord', '03': 'Nord', '04': 'Nord', '13': 'Nord', '05': 'West', '06': 'Mitte', '07': 'Mitte',
  '10': 'Mitte', '08': 'Süd', '09': 'Süd', '11': 'Ost', '12': 'Ost', '14': 'Ost', '15': 'Ost', '16': 'Ost' };
export function genauigkeit(param, ags) {
  const p = param || {}, a = String(ags == null ? '' : ags);
  const st = p.guete_stadt && p.guete_stadt[a];
  if (num(st) > 0) return { pct: num(st), ebene: 'stadt' };
  const r = REGION_JE_LAND[a.slice(0, 2)], gr = r && p.guete_region && p.guete_region[r];
  if (gr && num(gr.mape_pct) > 0 && (num(gr.staedte) || 0) >= 5) return { pct: num(gr.mape_pct), ebene: 'region', region: r };
  return { pct: num((p.guete || {}).mape_pct), ebene: 'gesamt' };
}
/** Kundentext (v5080, Marcel 26.11.2026): sichtbar nur „DealPilot-Näherung“. Die Genauigkeit steht im Tooltip (ⓘ) bzw. im PDF
    klein auf der Rechenweg- oder Quellenseite: genauigkeitText(). Die Herleitung in textDetail. */
export function naeherungText() { return 'DealPilot-Näherung'; }
export function genauigkeitText(param, ags) {
  const g = genauigkeit(param, ags);
  return num(g.pct) > 0 ? 'im Mittel ±' + dez(g.pct, 1) + ' % zum Mietspiegel' + (g.ebene === 'stadt' ? ' der Stadt' : '') : null;
}
export function naeherungTextDetail(param, ags) {
  const p = param || {}, g = genauigkeit(param, ags);
  return 'Aus der Zensus-Bestandsmiete der Gemeinde nach Baujahr und Wohnungsgröße, kalibriert an ' + (p.n_staedte || '–')
    + ' Mietspiegeln' + (p.marktmiete ? ', wo vorhanden mit der amtlichen Marktmiete der Gemeinde oder des Kreises' : '') + '. Gemessene mittlere Abweichung ' + dez(g.pct, 1) + ' %'
    + (g.ebene === 'stadt' ? ' zum Mietspiegel dieser Stadt' : g.ebene === 'region' ? ' in der Region ' + g.region : '')
    + ', jeweils ohne den eigenen Mietspiegel gerechnet. Kein Mietspiegel und nicht amtlich. Für ein Erhöhungsverlangen mit dem Mietspiegel, drei Vergleichswohnungen oder einem Gutachten belegen.';
}

/**
 * Näherung für ein Objekt.
 * param:  Inhalt von naeherung.json
 * zeilen: Zensuszeilen der Gemeinde (siehe zensusBlock)
 * objekt: { baujahr, wfl, marktlage? }
 * → { qm, quelle_art: 'dealpilot_naeherung', text, rechnung, hinweise[], faktor, basis, zensus{...}, n_staedte, mape_pct, stand, lizenz }
 *   ohne Wert: qm null und der Grund in hinweise.
 */
export function naeherungFuer(param, zeilen, objekt) {
  const p = param || {}, o = objekt || {};
  const hinweise = [];
  const leer = (h) => ({ qm: null, quelle_art: 'dealpilot_naeherung', hinweise: hinweise.concat(h), stand: p.stand || null });
  if (!p.modell || !(num(p.faktor) > 0)) return leer('DealPilot-Näherung nicht kalibriert');
  const b = zensusBlock(zeilen, o.baujahr, o.wfl, { haus: !!o.haus });   /* D3 */
  /* D4 · Hinweistext ohne ungemessene Behauptung (keine Fallzahl je Gemeinde gemessen) */
  /* R7 · Niveau der Gemeinde, Größeneffekt des Kreises */
  if (b.flaeche && b.flaeche.ersatz) hinweise.push('Haus mit ' + String(Math.round(num(o.wfl))) + ' m² als eine Wohnung: Mietniveau aus der Zensus-Größenklasse '
    + klTxt(b.flaeche.ersatz.niveau_klasse) + ' der Gemeinde (' + dez(b.flaeche.ersatz.niveau_wert) + ' €/m²), Größeneffekt aus dem Kreis (Klasse '
    + klTxt(b.flaeche.ersatz.kreis_klasse) + ', Faktor ' + dez(b.flaeche.ersatz.kreis_verhaeltnis, 3) + '), Zensus 2022. Größenklasse ersetzt (nächstkleinere Klasse mit Wert), weil sie in der Gemeinde auf wenigen Wohnungen beruhen kann');
  if (!(b.gesamt > 0)) return leer('keine Zensus-Bestandsmiete für die Gemeinde, keine Näherung');
  let ff = faktorFuer(p, o.marktlage);
  /* M3 · regionaler Faktor, wenn naeherungParameter ihn mitgeladen hat (p.regional); Kerne/Prüfer ohne p.regional rechnen wie bisher */
  const rg = regionalFuer(p.regional, o.ags);
  if (rg) ff = { f: rg.f, je: null };
  if (!(ff.f > 0)) return leer('DealPilot-Näherung ohne Faktor');
  let basis = b.gesamt;
  let formTeil = null;   /* M7 */
  const teile = ['Zensus 2022 Bestandsmiete der Gemeinde ' + dez(b.gesamt) + ' €/m²'];
  if (p.modell === 'klassen_faktor') {
    const bj = b.baujahr ? b.baujahr.wert : b.gesamt, fl = b.flaeche ? b.flaeche.wert : b.gesamt;
    if (b.baujahr) teile.push('Baujahr ' + klTxt(b.baujahr.klasse) + ': ' + dez(b.baujahr.wert)
      + (b.baujahr.angehoben ? ' (Zensus ' + dez(b.baujahr.angehoben.eigen) + ', angehoben auf die ältere Klasse ' + klTxt(b.baujahr.angehoben.von_klasse) + ', jüngere Gebäude nie günstiger)' : ''));   /* MT1 */
    else hinweise.push(num(o.baujahr) > 1000 ? 'Zensus führt für die Baujahresklasse keinen Wert, Miete aller Baujahre' : 'Baujahr fehlt, Zensus-Miete aller Baujahre');
    if (b.flaeche) teile.push(klTxt(b.flaeche.klasse) + ': ' + dez(b.flaeche.wert));
    else hinweise.push(num(o.wfl) > 0 ? 'Zensus führt für die Größenklasse keinen Wert, Miete aller Größen' : 'Wohnfläche fehlt, Zensus-Miete aller Größen');
    basis = bj * fl / b.gesamt;
    /* M7 · 01.12.2026 (Marcel: „mach das mit den mieten ganz genau“) · Formkorrektur des DealPilot-Mietmodells: der Größeneffekt
       des Zensus ist gegen die Mietspiegel zu steil (Exponent beta) und je Klassenpaar bleibt ein bundesweiter Rest (c), abgeleitet
       von tools/mietmodell-form-ableiten.mjs (Leave-one-Familie-out, dichtes Raster). Nur mit p.form (naeherungParameter); Kerne und
       Prüfer ohne p.form rechnen wie bisher. Nie je Stadt, nie regional. */
    const fm = p.form && num(p.form.beta) > 0 && num(p.form.k) > 0 ? p.form : null;
    if (fm) {
      const pw = b.flaeche ? Math.pow(b.flaeche.wert / b.gesamt, num(fm.beta) - 1) : 1;
      const kl = (b.baujahr ? b.baujahr.code : '-') + '|' + (b.flaeche ? b.flaeche.code : '-');
      const fk = pw * (num((fm.klassen || {})[kl]) || 1) / num(fm.k);
      basis = basis * fk;
      teile.push('Formkorrektur DealPilot-Mietmodell × ' + dez(fk, 3));
      formTeil = { faktor: runden(fk, 4), beta: num(fm.beta), klasse: kl };
    }
  } else if (p.modell !== 'gesamt_faktor') return leer('Modell ' + p.modell + ' unbekannt');
  let qm = runden(basis * ff.f, 2);
  let rechnung = teile.join(' · ') + (p.modell === 'klassen_faktor' ? ' → ' + dez(basis) + ' €/m²' : '')
    + ' × Kalibrierfaktor ' + dez(ff.f, 3) + (rg ? ' (DealPilot-Mietmodell, ' + rg.text + ')' : ff.je ? ' (Marktlage ' + ff.je + ')' : ' (bundesweit)') + ' = ' + dez(qm) + ' €/m²';
  /* v5110 · amtliche Marktmiete als örtliches Niveau (Gewicht je Ebene aus dem Leave-one-Stadt-out, naeherung.json marktmiete) */
  const pm = p.marktmiete, mmo = o.marktmiete;
  let mmTeil = null;
  if (pm && mmo && num(mmo.qm) > 0 && b.gesamt > 0) {
    const a = mmo.ebene === 'gemeinde' ? num(pm.gewicht_gemeinde) : num(pm.gewicht_kreis);
    if (a > 0 && num(pm.g) > 0) {
      /* M7 · die Formkorrektur geht als FORM in die Struktur ein (Exponent, Klassenfaktor), ihre Niveaukonstante k nicht: das
         Niveau kommt hier aus der amtlichen Marktmiete und deren eigenem Faktor g */
      const strukt = (p.modell === 'klassen_faktor' ? basis * (formTeil ? num(p.form.k) : 1) : b.gesamt) / b.gesamt;
      const ausMm = strukt * mmo.qm * num(pm.g);
      const neu = runden((1 - a) * qm + a * ausMm, 2);
      rechnung += ' · amtliche Marktmiete ' + (mmo.ebene === 'gemeinde' ? 'der Gemeinde' : 'des Kreises') + ' ' + dez(mmo.qm) + ' €/m² zu '
        + Math.round(a * 100) + ' % eingerechnet = ' + dez(neu) + ' €/m²';
      mmTeil = { qm: mmo.qm, ebene: mmo.ebene, jahr: mmo.jahr || null, gewicht: a, aus_marktmiete: runden(ausMm, 2) };
      qm = neu;
    }
  }
  /* MM6 · Modernisierung (Anlage-2-Punkte, Feld mod_punkte): gemessener Zuschlag der freien Mietspiegel je Stufe (naeherung.json
     modernisierung, tools/mietspiegel-naeherung-ableiten.mjs). Nur mit Angabe, ohne Punkte bleibt alles wie bisher. */
  let modTeil = null;
  const mpkt = num(o.mod_punkte), msAlle = (p.modernisierung && Array.isArray(p.modernisierung.stufen)) ? p.modernisierung.stufen : [];
  /* MT2 · 01.12.2026 (Marcel zur Mietaufstellung: „Modernisierung wirkt nur in Kirchlengern“): dieselbe Regel wie im Mietspiegel
     der Region. Führt das Register Modernisierungszuschläge von Mietspiegeln DIESES Kreises (stufen[].register), gelten nur
     diese Stufen mit dem Satz des Kreises (Kreis Herford: nur „umfassend“, 17 %, wie die energetische Vollmodernisierung der
     Mietspiegel Herford, Bünde, Hiddenhausen). Ohne Kreiseintrag die bundesweiten Stufen wie bisher (MM6). */
  const kreisAgs = String(o.ags == null ? '' : o.ags).slice(0, 5);
  const msKreis = kreisAgs.length === 5 ? msAlle.map((x) => { const e = (Array.isArray(x.register) ? x.register : []).find((r) => String(r.kreis) === kreisAgs);
    return e && num(e.pct) > 0 ? Object.assign({}, x, { pct: num(e.pct), kreis: kreisAgs }) : null; }).filter(Boolean) : [];
  const ms = msKreis.length ? msKreis : msAlle;
  if (mpkt != null && mpkt > 0 && ms.length) {
    const st = ms.filter((x) => num(x.ab_punkte) != null && mpkt >= num(x.ab_punkte) && num(x.pct) > 0)
      .sort((x, y) => num(y.ab_punkte) - num(x.ab_punkte))[0];
    if (st) {
      const neu = runden(qm * (1 + num(st.pct) / 100), 2);
      rechnung += ' · modernisiert (' + String(mpkt).replace('.', ',') + ' Punkte nach Anlage 2 ImmoWertV, ' + st.name + (st.kreis ? ', Satz der Mietspiegel im Kreis' : '') + ') + '
        + String(st.pct).replace('.', ',') + ' % = ' + dez(neu) + ' €/m²';
      modTeil = { punkte: mpkt, pct: num(st.pct), ab_punkte: num(st.ab_punkte), stufe: st.name, kreis: st.kreis || null };   /* MT2 */
      qm = neu;
    }
  }
  /* D8 · Kalibrierbereich der Genauigkeit */
  const gb = (p.guete && p.guete.bereich) || null, owfl = num(o.wfl), obj = num(o.baujahr);
  const imBereich = !gb || ((owfl === null || ((num(gb.wfl_von) === null || owfl >= num(gb.wfl_von)) && (num(gb.wfl_bis) === null || owfl <= num(gb.wfl_bis))))
    && (obj === null || ((num(gb.baujahr_von) === null || obj >= num(gb.baujahr_von)) && (num(gb.baujahr_bis) === null || obj <= num(gb.baujahr_bis)))));
  const bereichText = gb ? (gb.wfl_von + ' bis ' + gb.wfl_bis + ' m² und Baujahr ' + gb.baujahr_von + ' bis ' + gb.baujahr_bis) : '';
  /* v5110 · Spanne wie beim Mietspiegel (Marcel 26.11.2026 „nicht zu niedrig"): die App rechnet mit dem OBEREN Wert (potenzial.js msWahl) */
  const sp = p.spanne || {};
  const oben = num(sp.oben) > 1 ? runden(qm * num(sp.oben), 2) : null;
  const unten = num(sp.unten) > 0 && num(sp.unten) < 1 ? runden(qm * num(sp.unten), 2) : null;
  return {
    qm, oben, unten, marktmiete: mmTeil, modernisierung: modTeil, quelle_art: 'dealpilot_naeherung', form: formTeil,
    /* M3 · Kennzeichnung der regionalen Kalibrierung im sichtbaren Text (kurz, v5080), Städte in rechnung bzw. kalibrierung */
    text: naeherungText() + (rg ? ', ' + rg.text : ''),
    kalibrierung: rg ? { stufe: rg.stufe, n: rg.n, faktor: rg.f, text: rg.text, modell: 'DealPilot-Mietmodell (Stufe N)' }
      : { stufe: 'bund', n: num(p.n_staedte) || null, faktor: ff.f, text: 'abgeglichen an ' + (p.n_staedte || '–') + ' Mietspiegeln bundesweit', modell: 'DealPilot-Mietmodell (Stufe N)' },
    /* D8 · Prüfbericht D7 Befund 11: die Genauigkeit ist an Wohnungen im Kalibrierbereich gemessen (naeherung.json guete.bereich),
       außerhalb (z. B. Haus mit 200 m²) wird keine Zahl ausgewiesen */
    genauigkeit_text: imBereich ? genauigkeitText(p, o.ags) : 'Genauigkeit für dieses Objekt nicht gemessen',
    text_detail: naeherungTextDetail(p, o.ags) + (rg ? ' DealPilot-Mietmodell (Stufe N): Kalibrierfaktor ' + rg.text + ', nicht bundesweit.' : '')
      + (imBereich ? '' : ' Die Abweichung ist an Wohnungen von ' + bereichText + ' gemessen, für dieses Objekt nicht.'),
    rechnung, hinweise,
    faktor: ff.f, basis: runden(basis, 2), marktlage: ff.je,
    zensus: { gemeinde: b.name, gesamt: b.gesamt, baujahr: b.baujahr, flaeche: b.flaeche, stichtag: '2022-05-15' },
    n_staedte: p.n_staedte || null, mape_pct: imBereich ? (genauigkeit(p, o.ags).pct || null) : null, genauigkeit_ebene: genauigkeit(p, o.ags).ebene, stand: p.stand || null,
    lizenz: ZENSUS_LIZENZ
  };
}

export const MARKTMIETE_DATEI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'marktmiete-amtlich.json');
let _mmCache = null;
export function marktmieteParameter(datei = MARKTMIETE_DATEI) {
  if (_mmCache && _mmCache.datei === datei) return _mmCache.mm;
  let mm = null;
  try { mm = JSON.parse(fs.readFileSync(datei, 'utf8')); } catch (e) { mm = null; }
  _mmCache = { datei, mm };
  return mm;
}

/* ── Laden ─────────────────────────────────────────────────────────────── */
let _cache = null;
export function naeherungParameter(datei = NAEHERUNG_DATEI) {
  if (_cache && _cache.datei === datei) return _cache.param;
  let param = null;
  try { param = JSON.parse(fs.readFileSync(datei, 'utf8')); } catch (e) { param = null; }
  /* M3 · regionale Kalibrierung dazuladen (nur für die Standarddatei) */
  if (param && datei === NAEHERUNG_DATEI) { try { param.regional = JSON.parse(fs.readFileSync(REGIONAL_DATEI, 'utf8')); } catch (e) { param.regional = null; } }
  /* M7 · Formkorrektur dazuladen (nur Standarddatei); ohne Datei oder mit form: null bleibt alles wie bisher */
  if (param && datei === NAEHERUNG_DATEI) { try { param.form = (JSON.parse(fs.readFileSync(FORM_DATEI, 'utf8')) || {}).form || null; } catch (e) { param.form = null; } }
  _cache = { datei, param };
  return param;
}

/**
 * Route GET /mietspiegel: Näherung NUR, wenn keine verwendbaren Mietspiegel-Werte vorliegen
 * (keine Wertedatei, Datei gesperrt und nicht ausgeliefert, Speicherverbot, kein/unklarer Mietspiegel, Ausschluss der Bauform).
 * D8 · 30.11.2026 · Hier stand „Liegt eine freie Wertedatei vor, nie — auch nicht außerhalb ihrer Tabelle“. Endet der
 * Mietspiegel vor der Wohnfläche des Objekts (werte.js satz.werte_ende; ein Baujahr außerhalb bleibt ohne Wert), gibt es für DIESES Objekt keine
 * verwendbaren Werte. Die Näherung ist dann ein Treffer der Stufe N, keine Extrapolation der Quelle; vorher fiel der
 * Haus-Check auf eine feste Zahl (Prüfbericht D7 Befund 2). Die Antwort sagt „Mietspiegel endet bei X m², DealPilot-Näherung“.
 * Setzt satz.naeherung_verfuegbar immer; mit baujahr oder wfl und Zensuszeilen zusätzlich satz.naeherung.
 * holeZeilen: async (ags) → Zensuszeilen (die Route liest mb.zensus_werte; der Prüfer reicht sie herein).
 */
export async function mietspiegelMitNaeherung(satz, q, holeZeilen, param) {
  if (!satz) return satz;
  const p = param === undefined ? naeherungParameter() : param;
  satz.naeherung_verfuegbar = !satz.werte_verfuegbar && !!(p && p.modell);   /* D9 · nie neben einem Mietspiegel, auch nicht an seinem Ende (Option B) */
  q = q || {};
  if (!satz.naeherung_verfuegbar || !(q.baujahr || q.wfl) || typeof holeZeilen !== 'function') return satz;
  let zeilen = null;
  try { zeilen = await holeZeilen(satz.ags); } catch (e) { zeilen = null; }
  satz.naeherung = naeherungFuer(p, zeilen, { baujahr: q.baujahr, wfl: q.wfl, marktlage: q.marktlage || null, ags: satz.ags, mod_punkte: q.mod_punkte,   /* MM6 */
    haus: q.haus != null ? !!q.haus : hausAlsEineWohnung(q.objektart, q.einheiten),   /* D3, D4 · nie bei mehreren Wohnungen */
    marktmiete: marktmieteFuer(marktmieteParameter(), satz.ags) });   /* v5110 */
  /* D8 · Hausansatz für EFH, DHH und RH als eine Wohnung (werte.js hausAnsatzAufNaeherung), Hinweis zum Ende des Mietspiegels */
  hausAnsatzAufNaeherung(satz.naeherung, q.objektart, q.haus != null ? !!q.haus : hausAlsEineWohnung(q.objektart, q.einheiten), q.wfl_objekt || q.wfl, wohnungszahl(q.objektart, q.einheiten));   /* D9 · Fläche für den Hinweis ab 180 m² */
  return satz;
}
