/* ═══════════════════════════════════════════════════════════════════════
   lib/mietanker.js · v3343 — VERGLEICHSMIETE DER WOHNUNG, ANKER DER
   MARKTÜBLICHKEIT UND ZIELBILD-MAXIMUM (Marcel 12.11.2026)

   Marcel: „Im Zielbild sollten wir natürlich immer das Maximum nehmen, was
   wir können … aber nur wenn es wirklich so passt, wir machen keine
   Falschaussage." und (abends) „die Denkweise ist immer erst das Maximum,
   damit sich das Objekt am besten rechnet."

   EINE Rechenstelle für drei Dinge, je WOHNUNG (Fläche!):
     1 vergleichsmieteWohnung()  Vergleichsmiete der Wohnung: Mietspiegel-Werte
       der Gemeinde (lib/mietspiegel/werte.js), sonst die DealPilot-Näherung
       (lib/mietspiegel/naeherung.js) – dieselbe Regel wie die Route
       GET /mietspiegel: Näherung nie neben einer freien Wertedatei.
       Einordnung in die Spanne nach den eingegebenen Merkmalen (einordnung()).
     2 bandWohnung()  Anker der Marktüblichkeit für den Ertragswert (§ 31
       Abs. 2 ImmoWertV, ImmoWertA 5.(3).2 „insbesondere die ortsübliche
       Vergleichsmiete aus geeigneten Mietspiegeln"). NEUTRAL: Anker ist die
       eingeordnete Vergleichsmiete (Mittelwert, Oberwert nur mit Merkmalen).
       Band = Mietspiegel-Spanne, mindestens ± MIETBAND (20 %) um den Anker.
     3 zielMaximum()  Zielbild je Wohnung, rechtlich vertretbares MAXIMUM:
         Bestandsmieter  bis zum Oberwert (§ 558 BGB; Einordnung oben nur, wenn
                         Ausstattung/Lage/Zustand sie tragen – BGH VIII ZR 82/18,
                         VIII ZR 346/10), Kappung und Sperrfrist als Zeitpfad
         Neuvermietung   mit Mietpreisbremse 110 % (§ 556d Abs. 1 BGB),
                         ohne 120 % (Einstellung, seit M1 Warnung statt „Grenze“: § 5 WiStG nur bei
                         Ausnutzung eines geringen Angebots) – je auf den Oberwert
       daneben konservativ (Mittelwert) und die Risikozone darüber.

   ENTSCHEIDUNG BAND (dokumentiert, v3343): die Mietspiegel-Spanne bildet in
   der Regel zwei Drittel der Bestandsmieten ab (Bestand, § 558 Abs. 2 BGB) und
   ist meist ENGER als ±20 % (gemessen 12.11.2026 über 477 Rasterpunkte der
   freien Mietspiegel: Oberwert/Mittel Median 1,14). Für die Marktüblichkeit
   nach ImmoWertA 31 (Bandbreite marktüblich erzielbarer Erträge, auch
   Neuvermietung) wäre sie zu eng. Deshalb: Band = Vereinigung aus Spanne und
   ±20 % (DealPilot-Setzung E11) – wo ein Mietspiegel weiter streut, gilt
   seine Spanne. Nie enger als bisher.

   NÄHERUNG OHNE SPANNE: Oberwert ca. = Mittel × NAEHERUNG_OBEN (1,14),
   Unterwert ca. = Mittel × NAEHERUNG_UNTEN (0,86) – Median der freien
   Mietspiegel, gemessen 12.11.2026 (tools/mietanker-pruefen.mjs, Abschnitt Q).
   Immer „ca." und „DealPilot-Näherung".

   Kern ohne Einstellung, Uhr, Datei oder Datenbank: alles kommt als Parameter.
   Prüfer: tools/mietanker-pruefen.mjs.
   ═══════════════════════════════════════════════════════════════════════ */
import { mietspiegelWerteFuer, hausAnwenden, hausWerteAnwenden, hausAnsatzAufNaeherung, endeText, einzelwertErlaubt } from './mietspiegel/werte.js';
import { naeherungFuer, marktmieteFuer, marktmieteParameter } from './mietspiegel/naeherung.js';

export const MIETBAND_PCT = 20;                 /* = CrossCheckService MIETBAND.pct (E11) */
export const NAEHERUNG_OBEN = 1.14;             /* Median Oberwert/Mittel, 477 Rasterpunkte, 12.11.2026 */
export const NAEHERUNG_UNTEN = 0.86;            /* Median Unterwert/Mittel, 12.11.2026 */
export const FAKTOR_BREMSE = 1.10;              /* § 556d Abs. 1 BGB */
export const FAKTOR_WISTG = 1.20;               /* § 5 Abs. 2 WiStG, „nicht unerheblich" ab mehr als 20 % */
/* v3845 · Marcel 19.11.2026: ohne Mietpreisbremse wählt der Nutzer in den Einstellungen 110 / 115 / 120 %
   (Vorgabe 120 %, ab mehr als 20 % warnt die App nach § 5 WiStG). Der Kern liest KEINE Einstellung: der Faktor kommt als
   Parameter, ohne Parameter oder mit unbekanntem Wert gilt FAKTOR_WISTG. Mit Bremse bleibt 110 % fest. */
export const FAKTOREN_OHNE_BREMSE = [1.10, 1.15, 1.20];
export function faktorOhneBremse(x) {
  const n = num(x);
  if (n == null) return FAKTOR_WISTG;
  const f = n > 3 ? n / 100 : n;   /* 110 oder 1.1 */
  const t = FAKTOREN_OHNE_BREMSE.filter((k) => Math.abs(k - f) < 0.001)[0];
  return t || FAKTOR_WISTG;
}
const pctDe = (f) => String(Math.round(f * 100));
export const HINWEIS_RECHT = 'Orientierung, keine Rechtsberatung.';

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const r2 = (x) => (x == null ? null : Math.round(x * 100 + 1e-9) / 100);
export const qmDe = (x) => (x == null ? '–' : r2(x).toFixed(2).replace('.', ','));

/* ── Einordnung in die Spanne ─────────────────────────────────────────────
   signale: { standardstufe, mikrolage, mod_punkte, baujahr, zustand, jahr }
   Drei Merkmalgruppen wie in den Orientierungshilfen der Mietspiegel:
     Ausstattung  Standardstufe ≥ 4 positiv, ≤ 2 negativ (Anlage 4 ImmoWertV)
     Lage         Mikrolage „gut"/„sehr gut" positiv, „einfach"/„schlecht" negativ
     Zustand      ≥ 11 Modernisierungspunkte (überwiegend modernisiert, Anlage 2)
                  oder Gebäude ≤ 10 Jahre positiv, „sanierungsbedürftig"/„schlecht" negativ
   Oben nur, wenn mindestens ZWEI Gruppen positiv und keine negativ ist; unten
   spiegelbildlich; sonst Mittelwert. Was der Mietspiegel schon selbst
   unterscheidet (Lage- oder Ausstattungsachse), zählt nicht noch einmal. */
export function einordnung(signale, ohne) {
  const s = signale || {}, o = ohne || {};
  const pos = [], neg = [];
  if (!o.ausstattung) {
    const st = num(s.standardstufe);
    if (st != null && st >= 4) pos.push('Ausstattung gehoben (Standardstufe ' + String(st).replace('.', ',') + ')');
    else if (st != null && st > 0 && st <= 2) neg.push('Ausstattung einfach (Standardstufe ' + String(st).replace('.', ',') + ')');
  }
  if (!o.lage) {
    const l = String(s.mikrolage || '').toLowerCase();
    if (/sehr gut|^gut|bevorzugt|beste/.test(l)) pos.push('Lage ' + s.mikrolage);
    else if (/einfach|schlecht|unterdurch|mäßig|maessig/.test(l)) neg.push('Lage ' + s.mikrolage);
  }
  const mp = num(s.mod_punkte), bj = num(s.baujahr), jahr = num(s.jahr);
  const z = String(s.zustand || '').toLowerCase();
  if (/sanierungsbed|renovierungsbed|schlecht|mangelhaft/.test(z)) neg.push('Zustand ' + s.zustand);
  else if ((!o.modernisierung && mp != null && mp >= 11) || (bj > 1000 && jahr > 1000 && jahr - bj <= 10))
    pos.push(!o.modernisierung && mp != null && mp >= 11 ? 'überwiegend modernisiert (' + String(mp).replace('.', ',') + ' Punkte)' : 'neuwertiges Gebäude (Baujahr ' + bj + ')');
  const wahl = (pos.length >= 2 && !neg.length) ? 'oben' : (neg.length >= 2 && !pos.length) ? 'unten' : 'mittel';
  return { wahl, positiv: pos, negativ: neg, belegt_oben: wahl === 'oben',
    text: wahl === 'oben' ? 'Einordnung am Oberwert: ' + pos.join(', ')
      : wahl === 'unten' ? 'Einordnung am Unterwert: ' + neg.join(', ')
      : 'Einordnung am Mittelwert' + (pos.length || neg.length ? ' (' + pos.concat(neg).join(', ') + '. Für eine Einordnung oben oder unten braucht es zwei Merkmalgruppen in derselben Richtung)' : ' (keine Merkmale eingetragen, die eine Einordnung oben oder unten tragen)') };
}

/* D8 · Prüfbericht D7 Befund 5: die Auswahl der Mietspiegel-Werte für den Wertkern als reine Funktion (ohne Datenbank), damit
   der Prüfer (dhh-pruefen L) sie echt laufen lässt. Gesperrte Datei (Rechtevorbehalt) nur ohne nurFrei; schließt die
   Haus-Regel diese Bauform aus, keine Werte (dann rechnet die Näherung). → { werte, haus_ausgeschlossen } */
export function kontextWerte(werte, objektart, nurFrei) {
  let w = werte || null, hausAus = null;
  /* M8 · 01.12.2026 · gesperrte Gemeinde-Mietspiegel (Gruppen a, c): der eine Wert der Anfrage gilt auch im Wertkern */
  if (w && w.freigabe === 'gesperrt' && nurFrei !== false && !einzelwertErlaubt(w)) w = null;
  if (w && objektart) { const h = hausAnwenden(w, objektart, {}); if (h && h.regel === 'ausgeschlossen') { hausAus = h.hinweis; w = null; } }
  return { werte: w, haus_ausgeschlossen: hausAus };
}

/** Was der Mietspiegel schon selbst unterscheidet (dann zählt das Merkmal nicht doppelt). */
function eigeneAchsen(werte) {
  const w = werte || {}, T = w.tabelle || {}, A = T.achsen || {}, R = w.regression || {};
  const lage = (Array.isArray(A.lage) && A.lage.length > 0) || (T.zuschlaege || []).some((z) => /^lage:/.test(z.merkmal || ''))
    || (R.faktoren || []).some((f) => f.typ === 'lage');
  const ausstattung = (Array.isArray(A.ausstattung) && A.ausstattung.length > 0)
    || (R.faktoren || []).some((f) => /ausstatt/i.test(String(f.merkmal || f.label || '')));
  return { lage, ausstattung };
}

/**
 * Vergleichsmiete EINER Wohnung.
 * k: { werte (Inhalt werte/<ags>.json | null, gesperrte schon ausgefiltert), naeherung_param, zensus_zeilen,
 *      baujahr, lage, ausstattung, merkmale, signale, marktlage }
 * → null | { quelle: 'mietspiegel'|'naeherung', unten, mittel, oben, ca, einordnung, qm (eingeordnet), etikett, herkunft, rechnung, hinweise }
 */
export function vergleichsmieteWohnung(k, wfl) {
  if (!k) return null;
  const fl = num(wfl);
  if (!(fl > 0)) return null;
  if (k.werte) {
    /* D7 · 30.11.2026 · Haus-Regel des Mietspiegels an derselben Stelle wie die Route (werte.js hausWerteAnwenden):
       Zuschlag-Merkmal, oberer Spannenwert bzw. abgeleiteter Hauszuschlag bei Orientierung. Vorher las der Wertkern die
       Haus-Regel gar nicht (Prüfbericht R7 Befund 1). Ausgeschlossen filtert mietanker_kontext.js vorher heraus. */
    const merk = Object.assign({}, k.merkmale || {});
    const haus = k.objektart ? hausAnwenden(k.werte, k.objektart, merk) : null;
    const r = mietspiegelWerteFuer(k.werte, { objektart: k.objektart || null /* ms-emden-aurich-1207 */, baujahr: k.baujahr, wfl: fl, lage: k.lage || null, ausstattung: k.ausstattung || null, merkmale: merk, mod_punkte: k.signale ? k.signale.mod_punkte : null /* MT2 */ });
    /* D8 · Prüfbericht D7 Befund 2: endet der Mietspiegel vor DIESEM Objekt (Wohnfläche außerhalb, r.ende), rechnet
       die Näherung wie in der Route (Hinweis „Mietspiegel endet bei X m²“). Leeres Tabellenfeld oder fehlendes Merkmal: kein Wert. */
    if (!(r && r.mittel > 0)) {
      return null;   /* D9 · Option B: am Ende des Mietspiegels kein Wert (mietspiegelEndeHinweis sagt den Weg dorthin) */
    }
    if (haus && haus.regel !== 'ausgeschlossen') hausWerteAnwenden(r, haus, k.objektart, k.werte.rundung != null ? Number(k.werte.rundung) : 2, k.wohnungen);   /* D10 */
    /* MT2 · ist die Modernisierung schon als Zuschlag des Mietspiegels eingerechnet, zählt sie in der Einordnung nicht noch einmal */
    const e = einordnung(k.signale, Object.assign(eigeneAchsen(k.werte), r.mod_aus_punkten ? { modernisierung: true } : {}));
    const unten = r.unten > 0 ? r.unten : r.mittel, oben = r.oben > 0 ? r.oben : r.mittel;
    const qm = e.wahl === 'oben' ? oben : e.wahl === 'unten' ? unten : r.mittel;
    const art = r.art === 'qualifiziert' ? 'qualifizierter Mietspiegel' : 'Mietspiegel';
    return { quelle: 'mietspiegel', unten, mittel: r.mittel, oben, ca: false, einordnung: e, qm,
      etikett: 'Vergleichsmiete der Wohnung (' + art + (r.gemeinde ? ' ' + r.gemeinde : '') + (r.haus_zuschlag_pct ? ', mit Hauszuschlag' : '') + ')',
      herkunft: (r.dokument || ('Mietspiegel ' + (r.gemeinde || ''))) + (r.seite ? ', S. ' + r.seite : '') + (r.zelle ? ', ' + r.zelle : '')
        + (k.lage_wahl && k.lage_wahl.text ? '. ' + k.lage_wahl.text + (k.lage_wahl.vermerk ? ', ' + k.lage_wahl.vermerk : '') : ''),   /* v5910 */
      lage: k.lage_wahl || null,
      rechnung: r.rechnung || null, hinweise: r.hinweise || [], url: r.url || null, haus: r.haus || null, haus_zuschlag_pct: r.haus_zuschlag_pct || null,
      mittel_herkunft: r.mittel_herkunft || null };   /* MS4 · Marcel 05.12.2026: Mitte der Spanne laut Mietspiegel */
  }
  if (k.naeherung_param && Array.isArray(k.zensus_zeilen) && k.zensus_zeilen.length) {
    const n = naeherungFuer(k.naeherung_param, k.zensus_zeilen, { baujahr: k.baujahr, wfl: fl, haus: !!k.haus /* D3 */, marktlage: k.marktlage || null, ags: k.ags || null, mod_punkte: k.signale ? k.signale.mod_punkte : null,   /* MM6 */
      marktmiete: k.ags ? marktmieteFuer(marktmieteParameter(), k.ags) : null });   /* v5110 · amtliche Marktmiete wie in der Route */
    if (!(n && n.qm > 0)) return null;
    /* D8 · Hausansatz für EFH, DHH und RH als eine Wohnung, dieselbe Stelle wie die Route (werte.js hausAnsatzAufNaeherung) */
    hausAnsatzAufNaeherung(n, k.objektart, !!k.haus, fl, k.wohnungen);   /* D9, D10 · Wohnungszahl */
    if (k.werte_ende_text) n.hinweise = [k.werte_ende_text].concat(n.hinweise || []);
    /* MM6 · ist die Modernisierung schon als Zuschlag in der Näherung, zählt sie in der Einordnung nicht noch einmal */
    const e = einordnung(k.signale, n.modernisierung ? { modernisierung: true } : {});
    /* v5110 · Spanne aus naeherung.json (dieselbe wie die Route /mietspiegel), sonst die Konstanten */
    const unten = n.unten > 0 ? n.unten : r2(n.qm * NAEHERUNG_UNTEN), oben = n.oben > 0 ? n.oben : r2(n.qm * NAEHERUNG_OBEN);
    const qm = e.wahl === 'oben' ? oben : e.wahl === 'unten' ? unten : n.qm;
    /* D4 · R2 · der Ersatz der Zensus-Größenklasse ab 180 m² steht im Etikett, in der Herkunft und im Rechenweg */
    const ersatz = n.zensus && n.zensus.flaeche && n.zensus.flaeche.ersatz_fuer
      ? (n.hinweise || []).filter((h) => /als eine Wohnung/.test(String(h)))[0] || null : null;
    return { quelle: 'naeherung', unten, mittel: n.qm, oben, ca: true, einordnung: e, qm,
      etikett: 'Vergleichsmiete der Wohnung (DealPilot-Näherung' + (n.kalibrierung && n.kalibrierung.stufe && n.kalibrierung.stufe !== 'bund' ? ', ' + n.kalibrierung.text : '') + (ersatz ? ', Größenklasse ersetzt' : '') + (n.hausansatz ? ', mit Hausansatz' : '') + ')',
      herkunft: n.text + (k.werte_ende_text ? '. ' + k.werte_ende_text : '') + (ersatz ? '. ' + ersatz : ''), genauigkeit: n.genauigkeit_text || null,
      rechnung: (n.rechnung || '') + (ersatz ? (n.rechnung ? ' · ' : '') + ersatz : ''), hinweise: n.hinweise || [], ersatz,
      haus_zuschlag_pct: n.haus_zuschlag_pct || null, werte_ende: k.werte_ende_text || null };   /* D8 */
  }
  return null;
}

/** v5910 · Fehlt die Lage, die der Mietspiegel je Adresse verlangt, der Text mit dem Weg dorthin (sonst null). Für den Bericht. */
export function mietspiegelLageHinweis(k) {
  return k && k.werte && k.lage_fehlt && !k.lage ? k.lage_fehlt : null;
}

/** D9 · Endet der Mietspiegel vor DIESER Wohnung, der Text mit dem Weg dorthin (sonst null). Für den Bericht. */
export function mietspiegelEndeHinweis(k, wfl) {
  if (!k || !k.werte) return null;
  const fl = num(wfl);
  if (!(fl > 0)) return null;
  const r = mietspiegelWerteFuer(k.werte, { baujahr: k.baujahr, wfl: fl, merkmale: Object.assign({}, k.merkmale || {}) });
  return r && !(r.mittel > 0) && r.ende ? endeText(r.ende, fl) : null;
}

/** Band der Marktüblichkeit um die eingeordnete Vergleichsmiete (Anker). */
export function bandWohnung(v) {
  if (!v || !(v.qm > 0)) return null;
  const a = v.qm;
  return { anker_qm: r2(a), anker_stufe: v.quelle, anker_etikett: v.etikett, anker_quelle: v.herkunft, anker_genauigkeit: v.genauigkeit || null,   /* v5080 */
    unten_qm: r2(Math.min(v.unten > 0 ? v.unten : a, a * (1 - MIETBAND_PCT / 100))),
    oben_qm: r2(Math.max(v.oben > 0 ? v.oben : a, a * (1 + MIETBAND_PCT / 100))),
    band_pct: MIETBAND_PCT, spanne: { unten: v.unten, mittel: v.mittel, oben: v.oben, ca: !!v.ca },
    einordnung: v.einordnung ? v.einordnung.wahl : 'mittel' };
}

/**
 * Zielbild je Wohnung: konservativ · Maximum · Risikozone.
 * bremse: Ergebnis mietpreisbremseFuer() ({ gilt: true|false|null }); ausnahme: '' | '556e' | '556f'
 * → { bestand_max_qm, neu_max_qm, konservativ_qm, risiko_ab_qm, faktor, bremse_gilt, bedingung, texte[] }
 */
/* M1 · 29.11.2026 · einheitliche Mietkette, „die App muss als Investor denken" (Marcel), geprüft gegen BGH und Gesetz
   (Recherche A/B 29.11.2026, Dateien/Register/Pruefung-Vergleichsmiete-2026-11-29.md):
     ZULÄSSIG (Rechtslage) und MAXIMUM (Investor) stehen getrennt nebeneinander, das Zielbild bleibt das Maximum.
     bestand_zulaessig_qm  Einzelvergleichsmiete der Wohnung (v.qm, eingeordnet nach Merkmalen, sonst Mittelwert,
                           BGH VIII ZR 346/10, 62/18, 22/20). Kappung und Sperrfrist rechnet kappungsPfad().
     neu_zulaessig_qm      mit Bremse Einzelvergleichsmiete × 1,10 (§ 556d Abs. 1), ohne Bremse frei (null)
     warnung               Neuvermietung zur Einzelvergleichsmiete: über 1,20 § 5 WiStG prüfen (Vergleich der letzten
                           6 Jahre, nur bei Ausnutzung eines geringen Angebots), über 1,50 Mietwucher prüfen.
     markt (optional)      { qm, von, bis, anzahl, umkreis_km } Marktdurchschnitt der Angebote OHNE Abschlag (v7410). Nur
                           Einordnung unter dem Maximum (Oberwert × Faktor bzw. + 10 %), er deckelt nicht (Marcel 10.12.2026).
                           Bis v7410 war er ohne Bremse nach Abschlag das Maximum (M1a). Gedeckelt wird nie, nur gewarnt. */
/* ── v7410 · MIETE BEI NEUVERMIETUNG, EINE REGEL (Marcel 10.12.2026) ──────────────────────────────────────────────
   Spiegel von frontend/js/mietpotenzial-kern.js neuMaximum() (das mb-Image hat kein frontend/). Beide hält
   tools/mietpotenzial-pruefen.mjs Abschnitt NV über ein Raster gleich: wer eine ändert, ändert beide.
   „wir rechnen wie ein investor und nehmen das maximum“, „den oberen wert … und darauf dann die 120“, „oberwert aber
   dadrunter auch beschreiben“, „es muss hervorgehen was max geht und was der schnitt und die spanne ist“:
     ohne Mietpreisbremse  Oberwert × Faktor des Kontos (Vorgabe 120 %), der Marktdurchschnitt deckelt NICHT
     mit Mietpreisbremse   Oberwert plus 10 % (§ 556d BGB), „bitte prüfen“ rechnet wie mit Bremse
     ohne Vergleichsmiete  Marktdurchschnitt der Angebote ohne Abschlag (nur ohne Bremse)
   Schnitt und Spanne der Angebote (ohne Abschlag) stehen nur als Einordnung darunter (markt_satz). */
/* GLEICHER TEXT wie frontend/js/mietpotenzial-kern.js neuMaximum (Prüfer mietpotenzial-pruefen NV vergleicht den Quelltext) */
export function neuMaximum(p) {
    p = p || {};
    var r2n = function (x) { return Math.round(x * 100 + 1e-9) / 100; };
    var de = function (x) { return r2n(x).toFixed(2).replace('.', ','); };
    var num = function (v) { if (v == null || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
    var fakt = function (x) {
      var n = num(x); if (n == null) return 1.2;
      var f = n > 3 ? n / 100 : n, L = [1.10, 1.15, 1.20];
      for (var i = 0; i < L.length; i++) if (Math.abs(L[i] - f) < 0.001) return L[i];
      return 1.2;
    };
    var WORT = { mietspiegel: 'laut Mietspiegel', gutachterausschuss: 'laut Gutachterausschuss', naeherung: 'DealPilot-Näherung' };
    var oben = num(p.oben_qm) || num(p.mittel_qm), mittel = num(p.mittel_qm), unten = num(p.unten_qm), ca = p.ca ? 'ca. ' : '';
    var mq = num(p.markt_qm), mv = num(p.markt_von), mb = num(p.markt_bis), an = num(p.anzahl), uk = num(p.umkreis_km);
    var mSp = mq && mv && mb && mb >= mv ? { von: r2n(mv), bis: r2n(mb) } : null;
    var angebote = mq ? { schnitt_qm: r2n(mq), spanne: mSp, anzahl: an ? Math.round(an) : null, umkreis_km: uk ? r2n(uk) : null } : null;
    var angSatz = function (pre) {
      return pre + 'Schnitt ' + de(mq) + ' €/m²' + (mSp ? ', Spanne ' + de(mSp.von) + ' bis ' + de(mSp.bis) + ' €/m²' : '')
        + (an ? ' (' + Math.round(an) + ' Angebote' + (uk ? ', ' + String(Math.round(uk * 10) / 10).replace('.', ',') + ' km' : '') + ')' : '') + '.';
    };
    var mit = p.bremse_gilt !== false;
    var r;
    if (oben) {
      var f = mit ? 1.1 : fakt(p.faktor_ohne), qm = r2n(oben * f);
      var wort = WORT[p.quelle] || 'laut Vergleichsmiete';
      var sp = unten && oben && unten < oben ? { von: r2n(unten), bis: r2n(oben) } : null;
      r = { qm: qm, max_qm: qm, grundlage: mit ? 'bremse' : 'faktor', faktor: f, oben_qm: r2n(oben),
        schnitt_qm: mittel ? r2n(mittel) : null, spanne: sp, herkunft: wort, angebote: angebote,
        satz: mit ? 'Neuvermietung: ' + ca + de(qm) + ' €/m² (Oberwert plus 10 %, Mietpreisbremse § 556d BGB' + (p.bremse_gilt == null ? ', ob sie gilt, bitte prüfen' : '') + ').'
          : 'Neuvermietung: ' + ca + de(qm) + ' €/m² (' + Math.round(f * 100) + ' % des Oberwerts).' };
      r.einordnung = (mittel ? 'Schnitt ' + ca + de(mittel) + ' €/m²' : 'Oberwert ' + ca + de(oben) + ' €/m²') + (sp ? ', Spanne ' + ca + de(sp.von) + ' bis ' + de(sp.bis) + ' €/m²' : '') + ' ' + wort + '.';
      r.angebote_satz = mq ? angSatz('Angebote im Umkreis: ') : null;
    } else if (mq && !mit) {
      r = { qm: r2n(mq), max_qm: r2n(mq), grundlage: 'marktmiete', faktor: null, oben_qm: null, schnitt_qm: r2n(mq), spanne: mSp, herkunft: 'Angebote im Umkreis', angebote: angebote,
        satz: 'Neuvermietung: ' + de(mq) + ' €/m² (Schnitt der Angebote im Umkreis, eine Vergleichsmiete liegt nicht vor).',
        einordnung: angSatz('Angebote im Umkreis: '), angebote_satz: null };
    } else return null;
    r.markt_satz = r.einordnung + (r.angebote_satz ? ' ' + r.angebote_satz : (r.grundlage !== 'marktmiete' ? ' Angebote im Umkreis liegen nicht vor.' : ''));
    return r;
  }
export const HINWEIS_STAND = 'Rechtsstand 11/2026. Keine Rechtsberatung, kein Begründungsmittel für ein Mieterhöhungsverlangen.';
export function warnstufe(neuQm, evmQm) {
  const n = num(neuQm), e = num(evmQm);
  if (!(n > 0) || !(e > 0)) return null;
  const q = n / e;
  /* M1a · auf den Cent gerundet vergleichen: Vergleichsmiete × 1,20 aufgerundet (6,98 × 1,2 = 8,38) ist keine Warnung */
  if (n > r2(e * 1.5) + 0.004) return { stufe: 'wucher', quote: Math.round(q * 1000) / 1000,
    text: 'Mehr als 50 % über der Vergleichsmiete. Hier kann Mietwucher vorliegen (§ 291 StGB, § 138 BGB). Bitte rechtlich prüfen lassen.' };
  if (n > r2(e * 1.2) + 0.004) return { stufe: 'wistg', quote: Math.round(q * 1000) / 1000,
    text: 'Mehr als 20 % über der Vergleichsmiete. Wird dabei ein geringes Angebot an Wohnungen ausgenutzt, kann eine Mietpreisüberhöhung nach § 5 WiStG vorliegen. Bitte rechtlich prüfen lassen.' };
  return null;
}
export function zielMaximum(v, bremse, ausnahme, faktorOhne, markt) {
  if (!v || !(v.mittel > 0)) return null;
  /* v3356 · Prüfung 13.11.2026 B1: § 556f Satz 1 BGB, Erstbezug nach dem 01.10.2014 - die Bremse gilt dauerhaft nicht */
  const neubau = ausnahme === '556f_neubau';
  const gilt = neubau ? false : (bremse ? bremse.gilt : null);
  const mitBremse = gilt !== false;           /* „bitte prüfen" rechnet vorsichtig wie mit Bremse */
  const fOhne = faktorOhneBremse(faktorOhne);
  const f = mitBremse ? FAKTOR_BREMSE : fOhne;
  const oben = v.oben > 0 ? v.oben : v.mittel;
  const evm = v.qm > 0 ? v.qm : v.mittel;     /* M1 · Einzelvergleichsmiete der Wohnung */
  const ca = v.ca ? 'ca. ' : '';
  const bed = (v.einordnung && v.einordnung.belegt_oben) ? null
    : 'gilt, wenn Ausstattung, Lage und Zustand der Wohnung die Einordnung am Oberwert der Spanne tragen (BGH VIII ZR 82/18). Sonst gilt die Vergleichsmiete der Wohnung ' + ca + qmDe(evm) + ' €/m²';
  const mq = markt && num(markt.qm) > 0 ? num(markt.qm) : null;
  /* v7410 · Marcel 10.12.2026: Neuvermietung = Oberwert × Faktor (ohne Bremse) bzw. Oberwert + 10 % (mit Bremse), EINE Regel
     (neuMaximum). Der Marktdurchschnitt der Angebote (ohne Abschlag, markt = { qm, von, bis, anzahl, umkreis_km }) deckelt
     nicht mehr, er steht als Einordnung darunter. Bis v7410 war er ohne Bremse das Maximum (M1a, nach Abschlag), sonst die
     Vergleichsmiete DER WOHNUNG × Faktor. */
  /* v7410 · Schnitt und Spanne aus derselben, genauesten Quelle wie die Vergleichsmiete (Mietspiegel, sonst Näherung), die
     Angebote im Umkreis nur als zweite, nachrangige Zeile (Marcel 10.12.2026) */
  const nm = neuMaximum({ oben_qm: oben, mittel_qm: v.mittel, unten_qm: v.unten, quelle: v.quelle, bremse_gilt: mitBremse ? (gilt == null ? null : true) : false, faktor_ohne: fOhne, markt_qm: mq, ca: !!v.ca,
    markt_von: markt && markt.von, markt_bis: markt && markt.bis, anzahl: markt && markt.anzahl, umkreis_km: markt && markt.umkreis_km });
  const neuMax = nm.qm, kons = r2(v.mittel);
  const ausn = mitBremse && (ausnahme === '556e' || ausnahme === '556f');
  /* v3347 · Marcel 13.11.2026: Maximum mit Bedingung UND der sichere Wert, seit M1 von der Vergleichsmiete der Wohnung */
  const neuSicher = r2(evm * f);
  const neuZul = mitBremse ? r2(evm * FAKTOR_BREMSE) : null;
  const sicher = (mitBremse && oben > evm) ? ' Ohne Einordnung am Oberwert ' + ca + qmDe(neuSicher) + ' €/m².' : '';
  /* v7410 · gewarnt wird gegen den Oberwert (mit und ohne Bremse): das Maximum ist Oberwert × Faktor, kein Urteil zur
     Durchsetzbarkeit darüber hinaus */
  const warnung = warnstufe(neuMax, oben);
  const texte = [
    'Bestandsmieter: zulässig ist die Vergleichsmiete der Wohnung, ' + ca + qmDe(evm) + ' €/m² (§ 558 BGB)' + (oben > evm ? ', bis zum Oberwert ' + ca + qmDe(oben) + ' €/m², wenn die Wohnung ihn trägt' : '') + '. In Schritten der Kappungsgrenze, frühestens 15 Monate nach der letzten Erhöhung.',
    mitBremse
      ? 'Neuvermietung: höchstens 110 % der Vergleichsmiete, ' + ca + qmDe(neuMax) + ' €/m² (Mietpreisbremse § 556d BGB' + (gilt == null ? ', ob sie gilt, bitte prüfen' : '') + ')'
        + (ausn ? '. Eingetragene Ausnahme (' + (ausnahme === '556e' ? 'höhere Vormiete § 556e' : 'umfassende Modernisierung § 556f') + ') erlaubt mehr.' : '. Mehr nur mit Vormiete (§ 556e) oder nach umfassender Modernisierung (§ 556f).') + sicher
      : 'Neuvermietung: ' + (neubau ? 'Mietpreisbremse gilt nicht (Erstbezug nach dem 01.10.2014, § 556f BGB), ' : 'ohne Mietpreisbremse ') + 'frei vereinbar. '
        + 'DealPilot rechnet bei Neuvermietung mit dem Maximum: ' + pctDe(fOhne) + ' % des Oberwerts, ' + ca + qmDe(neuMax) + ' €/m².',
  ];
  texte.push(nm.einordnung);
  if (nm.angebote_satz) texte.push(nm.angebote_satz);
  if (warnung) texte.push(warnung.text);
  return { bestand_max_qm: r2(oben), bestand_zulaessig_qm: r2(evm), neu_max_qm: neuMax, neu_zulaessig_qm: neuZul, neu_sicher_qm: neuSicher,
    konservativ_qm: kons, risiko_ab_qm: neuMax, faktor: f, grundlage_neu: 'faktor', warnung,   /* v7410 · nie mehr 'marktmiete' (der Markt deckelt nicht) */
    neuvermietung: { max_qm: neuMax, schnitt_qm: nm.schnitt_qm, spanne: nm.spanne, herkunft: nm.herkunft, angebote: nm.angebote, satz: nm.satz,
      einordnung: nm.einordnung, angebote_satz: nm.angebote_satz, markt_satz: nm.markt_satz },   /* v7410 */
    bremse_gilt: gilt, neubau: neubau, ausnahme: ausn ? ausnahme : (neubau ? '556f_neubau' : null), ca: !!v.ca, bedingung: bed, texte, hinweis: HINWEIS_RECHT, stand: HINWEIS_STAND };
}

/** Kontext aus Objektangaben (Wertkern und Route nutzen denselben Weg). */
export function signaleAus(o, jahr) {
  const x = o || {};
  return { standardstufe: num(x.standardstufe), mikrolage: x.mikrolage || null, mod_punkte: num(x.mod_punkte),
    baujahr: num(x.baujahr != null ? x.baujahr : x.build_year), zustand: x.zustand || x.condition || null, jahr: num(jahr) };
}

/* ══ v3343 · FORTSCHREIBUNG BIS ZUM ZIELBILD-JAHR (Marcel 12.11.2026 abends) ══════════════════════
   „Das Zielbild ist z. B. 2030, abgerufen wird 2026 – die Miete wächst ja bis dahin noch."
   Rate in dieser Rangfolge:
     1 eigene Mietsteigerung des Nutzers (Feld der Projektion, Tab Bewertung) – dieselbe Zahl, mit der die
       App den Cashflow fortschreibt (calc.js projectAll), damit kein zweiter Wert widerspricht. Die
       Formularvorgabe 3,0 % zählt NICHT als eigene Angabe (sie ist keine Aussage über den Ort).
     2 zwei Stände des Mietspiegels derselben Gemeinde – das Register führt je Gemeinde nur EINEN Stand
       (gemessen 12.11.2026: 79 Dateien, je ein Stand), deshalb heute nie erfüllt; vorgesehen.
     3 Index der Nettokaltmieten (Destatis, VPI-Sondergliederung, 2020 = 100), bundesweit: geometrisches Mittel
       der letzten fünf vollen Jahre (zehn, sobald die Reihe sie führt). Länder- oder Kreiswerte sind nicht frei.
     Angebotsmieten-Verläufe sind kostenpflichtig und gehen nicht ein. */
import { NKM_INDEX } from './zensus_miete.js';
export const MIETSTG_FORMULAR_VORGABE = 3.0;
export function mietsteigerungRate(eigenPct, index = NKM_INDEX) {
  const e = num(eigenPct);
  if (e != null && e >= -5 && e <= 15 && Math.abs(e - MIETSTG_FORMULAR_VORGABE) > 1e-9)
    return { pct: e, quelle: 'eigen', text: 'eigene Mietsteigerung ' + String(e).replace('.', ',') + ' % je Jahr (Projektion im Tab Bewertung)' };
  const J = Object.assign({ 2020: 100 }, (index && index.jahre) || {});   /* 2020 = 100 ist die Basis der Reihe */
  const jahre = Object.keys(J).map(Number).filter((j) => num(J[j]) > 0).sort((a, b) => a - b);
  const bis = jahre[jahre.length - 1];
  const von = jahre.includes(bis - 10) ? bis - 10 : (jahre.includes(bis - 5) ? bis - 5 : jahre[0]);
  if (!(bis > von)) return null;
  const pct = Math.round((Math.pow(J[bis] / J[von], 1 / (bis - von)) - 1) * 10000) / 100;
  return { pct, quelle: 'nkm_index', von, bis,
    text: String(pct).replace('.', ',') + ' % je Jahr (Durchschnitt ' + von + ' bis ' + bis + ', Index der Nettokaltmieten des Statistischen Bundesamts, bundesweit)' };
}
/** Faktor der Fortschreibung über n Jahre (ganze und gebrochene Jahre) */
export function fortschreibung(pct, jahre) {
  const p = num(pct), n = num(jahre);
  if (p == null || n == null || n <= 0) return 1;
  return Math.pow(1 + p / 100, n);
}
/** Spanne und Grenzen auf das Zieljahr fortgeschrieben */
export function spanneFortschreiben(v, faktor) {
  if (!v) return null;
  const f = num(faktor) || 1;
  return Object.assign({}, v, { unten: r2(v.unten * f), mittel: r2(v.mittel * f), oben: r2(v.oben * f), qm: r2(v.qm * f), fortgeschrieben: f });
}
/**
 * Höchster Pfad nach § 558 BGB für einen Bestandsmieter, Monat für Monat:
 * jede Erhöhung frühestens 15 Monate nach der letzten Wirksamkeit (12 Monate Sperrfrist § 558 Abs. 1 + Zustimmungsfrist
 * § 558b), in jedem Drei-Jahres-Fenster höchstens + kappung_pct (§ 558 Abs. 3), nie über der Vergleichsmiete ZUM
 * jeweiligen Zeitpunkt (vgl_qm × (1 + rate)^t).
 * p: { ist_qm, vgl_qm, rate_pct, kappung_pct, monate, erste_ab_monat (0 = sofort wirksam möglich) }
 * → { schritte: [{ monat, qm }], ende_qm }
 */
export function kappungsPfad(p) {
  const ist = num(p.ist_qm), vgl = num(p.vgl_qm), k = (num(p.kappung_pct) || 20) / 100;
  const rate = (num(p.rate_pct) || 0) / 100, M = Math.max(0, Math.round(num(p.monate) || 0));
  if (!(ist > 0) || !(vgl > 0)) return { schritte: [], ende_qm: ist || null };
  let m = Math.max(0, Math.round(num(p.erste_ab_monat) || 0));
  let qm = ist; const schritte = []; const verlauf = [{ monat: 0, qm: ist }];
  while (m <= M) {
    const vT = vgl * Math.pow(1 + rate, m / 12);
    /* Basis der Kappung: die Miete drei Jahre vor der Wirksamkeit */
    const vor = verlauf.filter((x) => x.monat <= m - 36).pop() || verlauf[0];
    const grenze = Math.min(vT, vor.qm * (1 + k));
    /* v3356 · Prüfung 13.11.2026 B2: eine Stufe ist mindestens 1 € im Monat (mit Fläche) bzw. 2 Cent je m² -
       bei Westerfeld Whg. 1 lief der Pfad sonst in 1-Cent-Schritten alle 15 Monate */
    const minStufe = num(p.wfl) > 0 ? 1 / num(p.wfl) : 0.02;
    if (grenze >= qm + minStufe) { qm = r2(grenze); schritte.push({ monat: m, qm }); verlauf.push({ monat: m, qm }); m += 15; }
    else m += 1;
  }
  return { schritte, ende_qm: qm };
}
